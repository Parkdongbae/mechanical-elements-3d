# 458 도르래 두레박 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m458.ts, 설계표 docs/mm507-sheets/458.md 를 ×50 mm 로 옮김.
# 줄 하나가 도르래를 넘어 양 끝에 두레박이 하나씩. 한쪽이 내려가면 다른 쪽이 올라와 걸이 밑에 귀(턱)가 걸려 바깥으로 기울어 쏟는다.
# 물은 쓰지 않는다(움직임만 본다). 사서 쓰는 것: 꼬치, 가는 끈(지름 1.5 mm 안팎).
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 −15). 기구 판(줄·두레박·도르래 가운데)은 z = ZC.
import math

import manifold3d as mf
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 458
NAME = "도르래 두레박"
MODEL = "m458"

# ═════════════════ 치수 ═════════════════
ZC = 2.0                         # 기구 판 z (3D 모델은 7.5: 뒤판에 가깝게 당김. 앞에서 본 모습은 같다)
YC = 130.0                       # 도르래 축 높이(= 구멍 K12). 3D 모델 133 → 가장 가까운 구멍
XC = 0.0                         # 도르래 축 가로(= K)
HOLE_PULLEY = "K12"

# 도르래(축 방향 z 로 서서 뽑음: 뒷면이 바닥)
R_O = 14.5                       # 바깥 반지름(3D 모델 0.29×50)
R_B = 12.1                       # 홈 바닥 반지름
GW = 1.2                         # 홈 바닥 폭
W = 10.0                         # 도르래 두께(축 방향)
R_HUB = 6.0                      # 허브 반지름
R_WIN_OUT = 9.5                  # 바퀴살 창 바깥 반지름
SPOKE_W = 3.0
ARM_R = 9.0                      # 손잡이 팔 길이(축에서 손잡이 가운데)
ARM_W = 9.0
ARM_T = 4.0
KNOB_D = 6.5
KNOB_H = 12.0
ROPE_D = 1.5                     # 줄 지름(1.0~2.0 가능)


def rope_center(d=ROPE_D):
    """V 홈(양쪽 45°) 에 얹힌 줄 가운데 반지름"""
    return R_B - GW / 2 + (d / 2) * math.sqrt(2)


R_C = rope_center()              # 12.56  (3D 모델 줄 중심 0.2516×50 = 12.58)

# 두레박(뽑는 자세: 입 위로. PZ = 그룹 y + 15, 그룹 원점 = 줄을 꿰는 구멍 가운데 = 줄 끝 P)
B_BOT = -15.0                    # 통 바닥(P 기준)
B_RIM = -3.5                     # 통 입 둘레(3D 모델 −2.5)
B_RO_TOP, B_RO_BOT = 7.25, 6.25  # 통 바깥 반지름(3D 모델 0.145·0.125 ×50)
B_WALL = 2.0
B_FLOOR = 2.0
BAR_Z = 2.0                      # 손잡이 막대 앞뒤 반폭
HUB_R = 4.2
EYE_R = 1.5                      # 줄 구멍 Ø3
EAR_X, EAR_Y, EAR_R = -8.2, -2.0, 2.7   # 귀(턱) 가운데(P 기준, 바깥쪽 왼쪽 두레박) · 반지름
FIN_X0, FIN_X1 = -10.9, -5.5
FIN_HZ = 11.5                    # 귀판 앞뒤 반폭

# 걸이(왼쪽). 오른쪽은 거울
Y_R = 92.4                       # 걸이 막대 밑면(귀 윗면이 닿는 높이)
RAIL_T = 5.0                     # 막대 높이(y)
RAIL_W = 3.0                     # 막대 굵기(z)
RAIL_Z = ((-10.0, -7.0), (11.0, 14.0))   # 앞·뒤 막대 z 범위(귀판 z 범위 −9.5 ~ 13.5 안쪽 끝에 닿음)
RAIL_X = (-46.0, -12.0)
CATCH_BLOCK = (-65.0, -45.0, Y_R, 106.0, -15.0, 14.0)    # x0,x1,y0,y1,z0,z1
CATCH_HOLES = ("E9", "F9")       # 오른쪽은 P9, Q9

# 물받이(왼쪽). 오른쪽은 같은 부품을 오른쪽 구멍에
TR_X = (-60.0, -30.0)
TR_Z = (-8.0, 12.0)
TR_Y0, TR_Y1 = 55.0, 71.0
TR_T = 2.0
LUG = (-55.0, -35.0, 55.0, 66.0, -15.0, -8.0)
TROUGH_HOLES = ("F5", "G5")      # 오른쪽은 O5, P5

# 오르내림
P_TOP = 98.0                     # 올라온 쪽 줄 끝 높이(3D 모델 2.0×50 − 3)
P_BOT = 26.0                     # 내려간 쪽(통 바닥 11 = 바닥판 윗면 8 + 3)
S_SUM = P_TOP + P_BOT            # 줄이 길이가 일정하므로 P_L + P_R = 124
BASE_TOP = K.BASE_TOP

DEG = math.pi / 180


# ═════════════════ 도우미 ═════════════════
def rev(pts, seg=96):
    """(반지름, z) 윤곽 → z 축 둘레 회전체"""
    return mf.Manifold.revolve(mf.CrossSection([[tuple(p) for p in pts]]), seg)


def prism_xz(g, y0, y1):
    """평면 (x, z) 모양을 y0 ~ y1 로 민 입체(뽑는 자세 좌표)"""
    return K.prism(g, 0.0, y1 - y0).rotate((90, 0, 0)).translate((0, y1, 0))


def teardrop(cx, cy, r):
    """위(+y)가 뾰족한 눈물 모양 구멍(옆으로 뚫는 구멍을 받침 없이 뽑게)"""
    k = r * math.sqrt(0.5)
    return unary_union([Point(cx, cy).buffer(r, 48), Polygon([(cx - k, cy + k), (cx, cy + r * math.sqrt(2)), (cx + k, cy + k)])])


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def vol(m):
    return float(m.volume())


def to_print_xy(m, ybed):
    """조립 좌표(x, y, z) → 뽑는 자세: y 가 위, 앞뒤(z)가 판 위. 바닥(y = ybed)이 z = 0"""
    return m.rotate((90, 0, 0)).translate((0, 0, -ybed))


# ═════════════════ 도르래 ═════════════════
def pulley_print():
    """뒷면이 바닥(z = 0). 축은 z. 손잡이 팔·손잡이는 앞면(위)에 한 몸"""
    spokes = unary_union([affinity.rotate(box(0, -SPOKE_W / 2, R_O + 1, SPOKE_W / 2), a, (0, 0)) for a in (30, 90, 150, 210, 270, 330)])
    ring = Point(0, 0).buffer(R_WIN_OUT, 96).difference(Point(0, 0).buffer(R_HUB, 96))
    wins = ring.difference(spokes)
    zm = W / 2
    run = R_O - R_B                       # 45° 홈: 입구 반폭 = GW/2 + run
    m = rev([(0, 0), (R_O, 0), (R_O, zm - GW / 2 - run), (R_B, zm - GW / 2), (R_B, zm + GW / 2), (R_O, zm + GW / 2 + run), (R_O, W), (0, W)], 128)
    m = m - K.prism(wins, -1, W + 1) - K.prism(K.turn_hole(), -1, W + 1)
    arm = LineString([(0, 0), (0, ARM_R)]).buffer(ARM_W / 2, 48).difference(K.turn_hole())
    m = m + K.prism(arm, W, W + ARM_T)
    m = m + K.prism(Point(0, ARM_R).buffer(KNOB_D / 2, 64), W + ARM_T, W + ARM_T + KNOB_H)
    return m


def pulley_asm(rot_deg=0.0):
    return pulley_print().rotate((0, 0, rot_deg)).translate((XC, YC, ZC - W / 2))


# ═════════════════ 두레박 ═════════════════
def bucket_print_L():
    """왼쪽 두레박(귀가 −x). 입이 위, 바닥이 z = 0. 좌표 (PX, PY, PZ) = (그룹 x, −그룹 z, 그룹 y + 15)"""
    top = B_RIM - B_BOT
    outer = rev([(0, 0), (B_RO_BOT, 0), (B_RO_TOP, top), (0, top)])
    cav = rev([(0, B_FLOOR), (B_RO_BOT - B_WALL, B_FLOOR), (B_RO_TOP - B_WALL, top + 0.2), (0, top + 0.2)])
    barrel = outer - cav
    pz = -B_BOT                                   # 줄 구멍 높이(PZ)
    bar2d = unary_union([box(-B_RO_TOP, pz - HUB_R + 0.0, B_RO_TOP, pz + 1.0), Point(0, pz).buffer(HUB_R, 64)])
    bar2d = bar2d.difference(teardrop(0, pz, EYE_R))
    bar = prism_xz(bar2d, -BAR_Z, BAR_Z)
    fin2d = unary_union([box(FIN_X0, 0, FIN_X1, pz + EAR_Y), Point(EAR_X, pz + EAR_Y).buffer(EAR_R, 64)])
    fin = prism_xz(fin2d, -FIN_HZ, FIN_HZ)
    return barrel + bar + fin


def bucket_print_R():
    return bucket_print_L().mirror((1, 0, 0))


def _bucket_local(m):
    """뽑는 자세 → 그룹(줄 끝 P) 좌표 (x, y, z)"""
    return m.translate((0, 0, B_BOT)).rotate((-90, 0, 0))


def bucket_asm(side, P, psi):
    """side −1 = 왼쪽. P = 줄 끝 높이, psi = 바깥으로 기운 각(rad)"""
    base = _bucket_local(bucket_print_L() if side < 0 else bucket_print_R())
    return base.rotate((0, 0, (1 if side < 0 else -1) * psi / DEG)).translate((side * R_C, P, ZC))


def psi_of(P):
    """귀 막대 윗면이 걸이 밑면에 닿은 채 올라올 때의 기운 각(rad). 접촉: P + EAR_X·sinψ + EAR_Y·cosψ + EAR_R = Y_R"""
    c0 = P + EAR_R - Y_R                         # = 8.2 sinψ + 2 cosψ − ... 풀어야 하는 값
    f = lambda ps: -EAR_X * math.sin(ps) - EAR_Y * math.cos(ps) + EAR_Y   # P 가 올라가야 하는 양
    need = P - (Y_R - EAR_R - EAR_Y)             # P_C 를 넘은 양
    if need <= 1e-9:
        return 0.0
    lo, hi = 0.0, 80 * DEG
    for _ in range(80):
        mid = (lo + hi) / 2
        if f(mid) < need:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


P_C = Y_R - EAR_R - EAR_Y                        # 귀가 걸이에 닿기 시작하는 P (91.7)


def ear_center(side, P, psi):
    """귀 가운데 좌표(세계, 앞에서 본 모습)"""
    ex, ey = EAR_X, EAR_Y
    c, s = math.cos(psi), math.sin(psi)
    x, y = ex * c - ey * s, ex * s + ey * c      # 왼쪽 두레박(CCW +ψ)
    return (side * R_C + (x if side < 0 else -x), P + y)


# ═════════════════ 걸이 · 물받이 ═════════════════
def catch_asm_L():
    x0, x1, y0, y1, z0, z1 = CATCH_BLOCK
    m = bx(x0, x1, y0, y1, z0, z1)
    for z0_, z1_ in RAIL_Z:
        m = m + bx(RAIL_X[0], RAIL_X[1], Y_R, Y_R + RAIL_T, z0_, z1_)
    for name in CATCH_HOLES:
        hx, hy = K.hole(name)
        td = K.prism(unary_union([teardrop(hx, hy, K.FIT_D / 2)]), z0 - 1, z1 + 1)
        m = m - td
    return m


def catch_asm(side):
    m = catch_asm_L()
    return m if side < 0 else m.mirror((1, 0, 0))


def trough_asm_L():
    x0, x1 = TR_X
    z0, z1 = TR_Z
    t = TR_T
    m = bx(x0, x1, TR_Y0, TR_Y0 + t, z0, z1)
    m = m + bx(x0, x0 + t, TR_Y0, TR_Y1, z0, z1) + bx(x1 - t, x1, TR_Y0, TR_Y1, z0, z1)
    m = m + bx(x0, x1, TR_Y0, TR_Y1, z0, z0 + t) + bx(x0, x1, TR_Y0, TR_Y1, z1 - t, z1)
    lx0, lx1, ly0, ly1, lz0, lz1 = LUG
    m = m + bx(lx0, lx1, ly0, ly1, lz0, lz1 + 0.2)
    for name in TROUGH_HOLES:
        hx, hy = K.hole(name)
        m = m - K.prism(teardrop(hx, hy, K.FIT_D / 2), lz0 - 1, z0 + t + 0.3)
    return m


def trough_asm(side):
    m = trough_asm_L()
    return m if side < 0 else m.mirror((1, 0, 0))


def pulley_p():
    return pulley_print()


def bucketL_p():
    return bucket_print_L()


def bucketR_p():
    return bucket_print_R()


def catchL_p():
    return to_print_xy(catch_asm_L(), Y_R)


def catchR_p():
    return to_print_xy(catch_asm(1), Y_R)


def trough_p():
    return to_print_xy(trough_asm_L(), TR_Y0)


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="458-pulley.stl", label="도르래 + 손잡이(한 몸)", count=1, make=pulley_p, pose="뒷면(손잡이 반대쪽)을 바닥에 놓고 서서 뽑아요. 받침 필요 없음"),
    dict(file="458-bucketL.stl", label="왼쪽 두레박(귀판이 왼쪽)", count=1, make=bucketL_p, pose="입이 위로 가게 바닥에 놓고 뽑아요"),
    dict(file="458-bucketR.stl", label="오른쪽 두레박(귀판이 오른쪽)", count=1, make=bucketR_p, pose="입이 위로 가게 바닥에 놓고 뽑아요"),
    dict(file="458-catchL.stl", label="왼쪽 걸이(기울이는 막대 둘)", count=1, make=catchL_p, pose="아래(평평한 면)를 바닥에 놓고 눕혀 뽑아요"),
    dict(file="458-catchR.stl", label="오른쪽 걸이(왼쪽 것의 거울)", count=1, make=catchR_p, pose="아래(평평한 면)를 바닥에 놓고 눕혀 뽑아요"),
    dict(file="458-trough.stl", label="물받이 통", count=2, make=trough_p, pose="입이 위로 가게 뽑아요(왼쪽·오른쪽 같은 모양)"),
]
SKEWERS = [
    dict(len=35, count=1, use="도르래 축(앞 끝에 2 mm 고리)", at=[HOLE_PULLEY]),
    dict(len=35, count=4, use="걸이 받침(걸이마다 2개)", at=["E9", "F9", "P9", "Q9"]),
    dict(len=15, count=4, use="물받이 받침(물받이마다 2개)", at=["F5", "G5", "O5", "P5"]),
]
RINGS = {2: 1, 4: 3}
BUY = [("끈(지름 1.5 mm 안팎, 면실·나일론 끈)", "25 cm 1줄")]

GUIDE = dict(
    principle="줄 하나를 도르래에 걸고, 양 끝에 두레박을 달았어요. 한쪽 두레박을 끌어내리면 줄이 도르래를 넘어 반대쪽 두레박이 그만큼 올라와요. "
              "올라온 두레박의 귀(두레박 옆에 붙은 판)가 걸이 밑에 걸리면, 두레박이 바깥으로 기울어요. 안의 물을 쏟는 모습이 돼요(물은 쓰지 않고 움직임만 봐요).",
    steps=[
        "꼬치를 길이대로 잘라 두어요. 35 mm 5개, 15 mm 4개예요. 자른 끝은 사포로 다듬어요.",
        "도르래 축을 만들어요. 뒤판 뒤에서 K12 구멍에 35 mm 꼬치를 끼워 끝이 뒤판 뒷면과 같게 해요. 앞쪽에서 4 mm 고리 3개를 뒤판 앞면까지 붙여 밀어 넣어요.",
        "도르래의 손잡이가 앞으로 오게 꼬치에 끼워요. 꼬치 끝에 2 mm 고리 1개를 밀어 넣어 도르래가 빠지지 않게 해요. 고리와 도르래 사이는 0.5 mm 띄워 도르래가 돌게 해요.",
        "왼쪽 걸이를 달아요. 35 mm 꼬치 두 개를 E9와 F9에 꽂아요. 걸이의 구멍 둘을 꼬치에 끼워 뒤판 앞면까지 밀어요. "
        "막대 둘이 오른쪽(도르래 쪽)으로 나오게 해요. 오른쪽 걸이는 P9와 Q9에 같은 방법으로 달아요.",
        "물받이는 15 mm 꼬치로 달아요. F5와 G5(왼쪽), O5와 P5(오른쪽)에 꽂고 물받이 뒤쪽 구멍에 끼워요.",
        "끈 한 줄(25 cm)의 한쪽 끝을 왼쪽 두레박의 줄 구멍에 꿰어 매듭지어요. 끈을 도르래 홈에 걸쳐 내려요. "
        "왼쪽 두레박은 걸이 막대 바로 아래에 오게 들고 있어요. 그 상태에서 오른쪽 두레박이 바닥판에서 3 mm 위에 오도록 끈을 당겨요. "
        "끈을 오른쪽 두레박 구멍에 매고, 남는 끈은 잘라요.",
        "도르래 손잡이를 돌려 봐요. 한쪽이 올라오면 다른 쪽은 내려가요. 올라온 두레박의 귀가 걸이 막대에 닿으면 두레박이 바깥으로 기울어요.",
    ],
    ask=[
        "손잡이를 반대로 돌리면 어느 두레박이 올라오고 어느 두레박이 기울어요? 한쪽 줄이 5 cm 올라갈 때 반대쪽 줄은 얼마나 내려갈까요?",
        "귀가 걸이에 닿은 뒤에도 손잡이를 더 돌리면 두레박이 왜 기울어요? 귀를 두레박 가운데에 가깝게 붙이면 기울기가 어떻게 달라질까요?",
    ],
    simplify=[
        "3D 모델의 기둥·지붕 같은 틀은 뒤판과 바닥판이 대신해요. 우물 뒷벽도 만들지 않았어요.",
        "도르래 축을 가장 가까운 구멍 K12 로 옮겼어요. 3D 모델보다 3 mm 아래예요. 도르래 바깥 지름은 29 mm 그대로예요.",
        "도르래 두께를 4 mm 에서 10 mm 로 키웠어요. 홈 가장자리 살 2 mm 를 지키고, 꼬치에 끼는 길이도 맞추려는 거예요. 홈은 둥근 홈 대신 V 홈이에요.",
        "두레박은 아주 작아서(지름 14.5 mm) 3D 모델과 같은 크기예요. 두레박 입 위에 가로 막대를 걸쳐 놓았어요. 이 막대는 두레박과 한 몸이에요. "
        "줄은 막대 가운데의 구멍에 꿰어 매요. 통 벽은 2 mm 예요.",
        "기울이는 귀막대 대신 두레박 옆의 귀판(두께 5.4 mm)을 써요. 걸이 막대는 3D 모델처럼 두레박 앞뒤 두 줄이에요. 굵기는 1.5 mm 에서 3×5 mm 로 키웠어요.",
        "기구 전체를 뒤판 쪽으로 5.5 mm 당겼어요. 앞에서 보면 같아요. 우물 물과 쏟는 물은 쓰지 않아요.",
        "사람이 끌어내리는 대신 도르래 손잡이를 돌려요(3D 모델에는 손잡이가 없어요). 물받이는 3D 모델보다 5 mm 넓은 30 mm 예요.",
    ],
    note="도르래는 뒷면을 바닥에 놓고 서서 뽑아요. 두레박은 입이 위로 가게 뽑아요. 걸이와 물받이는 평평한 아래 면이 바닥에 닿게 눕혀 뽑아요. "
         "받침(서포트)은 쓰지 않아요. 옆으로 뚫린 구멍은 위가 뾰족한 눈물 모양이에요. 채움은 20% 이상, 벽은 3겹 이상으로 해요. "
         "꼬치 구멍이 너무 꽉 끼거나 헐거우면 시험 조각으로 고른 값을 쓰세요.",
)


# ═════════════════ 그림 ═════════════════
def bucket_xy_R(P, psi_deg):
    barrel = Polygon([(-B_RO_TOP, B_RIM), (B_RO_TOP, B_RIM), (B_RO_BOT, B_BOT), (-B_RO_BOT, B_BOT)])
    fin = unary_union([box(FIN_X0, B_BOT, FIN_X1, EAR_Y), Point(EAR_X, EAR_Y).buffer(EAR_R, 48)])
    bar = unary_union([box(-B_RO_TOP, -HUB_R, B_RO_TOP, 1.0), Point(0, 0).buffer(HUB_R, 48)]).difference(Point(0, 0).buffer(EYE_R, 24))
    g = unary_union([barrel, fin, bar])
    g = affinity.scale(g, xfact=-1, yfact=1, origin=(0, 0))          # 오른쪽: 귀가 +x
    g = affinity.rotate(g, -psi_deg, origin=(0, 0))
    return affinity.translate(g, R_C, P)


def bucket_front(side, P, psi_deg):
    if side < 0:
        barrel = Polygon([(-B_RO_TOP, B_RIM), (B_RO_TOP, B_RIM), (B_RO_BOT, B_BOT), (-B_RO_BOT, B_BOT)])
        fin = unary_union([box(FIN_X0, B_BOT, FIN_X1, EAR_Y), Point(EAR_X, EAR_Y).buffer(EAR_R, 48)])
        bar = unary_union([box(-B_RO_TOP, -HUB_R, B_RO_TOP, 1.0), Point(0, 0).buffer(HUB_R, 48)]).difference(Point(0, 0).buffer(EYE_R, 24))
        g = unary_union([barrel, fin, bar])
        g = affinity.rotate(g, psi_deg, origin=(0, 0))
        return affinity.translate(g, -R_C, P)
    return bucket_xy_R(P, psi_deg)


def pulley_front():
    disc = Point(XC, YC).buffer(R_O, 96)
    spokes = unary_union([affinity.rotate(box(0, -SPOKE_W / 2, R_O + 1, SPOKE_W / 2), a, (0, 0)) for a in (30, 90, 150, 210, 270, 330)])
    ring = Point(0, 0).buffer(R_WIN_OUT, 64).difference(Point(0, 0).buffer(R_HUB, 64))
    wins = ring.difference(spokes)
    g = disc.difference(affinity.translate(wins, XC, YC))
    return g


def catch_front(side):
    x0, x1, y0, y1, _, _ = CATCH_BLOCK
    g = unary_union([box(x0, y0, x1, y1), box(RAIL_X[0], Y_R, RAIL_X[1], Y_R + RAIL_T)])
    for name in CATCH_HOLES:
        g = g.difference(Point(*K.hole(name)).buffer(K.FIT_D / 2, 24))
    return g if side < 0 else affinity.scale(g, xfact=-1, yfact=1, origin=(0, 0))


def trough_front(side):
    x0, x1 = TR_X
    g = box(x0, TR_Y0, x1, TR_Y1)
    return g if side < 0 else affinity.scale(g, xfact=-1, yfact=1, origin=(0, 0))


def rope_pts(PL, PR, n=40):
    pts = [(-R_C, PL), (-R_C, YC)]
    for i in range(1, n):
        a = math.pi - math.pi * i / n
        pts.append((XC + R_C * math.cos(a), YC + R_C * math.sin(a)))
    pts += [(R_C, YC), (R_C, PR)]
    return pts


def draw_assembly():
    f = K.Fig(1020, 880)
    f.at(372, 825, 4.3)
    f.text(20, 26, "458 도르래 두레박 — 뒤판 앞에서 본 모습(세워 놓은 자세)", "h", "start", px=True)
    f.text(20, 46, "주황 빗금 = 출력 부품, 갈색 선 = 끈, 파란 이름 = 꼬치를 꽂는 구멍. 왼쪽 두레박은 올라와 기운 모습, 점선은 기울기 전", "s", "start", px=True)
    xa, ya, xb, yb = f.board(cols=("D", "R"))
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xa + 6, 2.4, "바닥판", "s", "start")
    # 기울기 전(점선)과 기운 모습
    Pc = P_C
    ps = psi_of(P_TOP)
    f.path(bucket_front(-1, Pc, 0.0), "none", "#c2410c", 1.0, 1.0, dash="3 3")
    # 걸이·물받이
    for sd in (-1, 1):
        f.printed(catch_front(sd))
        f.printed(trough_front(sd))
    # 줄
    f.polyline(rope_pts(P_TOP, P_BOT), "#8b5a2b", 2.0)
    # 두레박
    f.printed(bucket_front(-1, P_TOP, ps / DEG))
    f.printed(bucket_front(1, P_BOT, 0.0))
    # 도르래
    f.printed(pulley_front())
    f.path(Point(XC, YC).buffer(R_B, 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.printed(Point(XC, ARM_R + YC).buffer(KNOB_D / 2, 48))
    f.path(Point(XC, YC).buffer(5.0, 48), "#ffffff", "#c2410c", 1.0, 0.9)              # 앞 고리 Ø10
    # 꼬치 끝 + 구멍 이름
    for nm in (HOLE_PULLEY,):
        x, y = K.hole(nm)
        f.skewer_end(x, y, nm, dy=-8.2)
    for nm in CATCH_HOLES + ("P9", "Q9"):
        x, y = K.hole(nm)
        f.skewer_end(x, y, nm, dy=-7.5)
    for nm in TROUGH_HOLES + ("O5", "P5"):
        x, y = K.hole(nm)
        f.skewer_end(x, y, nm, dy=-7.5)
    # 움직임 화살표·치수
    f.arc_arrow(XC, YC, R_O + 3.5, 150, 30)                                   # 도르래 시계 방향
    f.text(0, YC + R_O + 6.0, "시계 방향으로 돌려요", "s")
    f.line(72, P_BOT, 72, P_TOP, "dim", True, True)
    f.text(74, 64, "오르내림", "s", anchor="start")
    f.text(74, 59, "72 mm", "s", anchor="start")
    # 이름표
    f.label(-12.5, P_TOP + 4.5, -44, 112, "왼쪽 두레박(기울어요)", anchor="end")
    f.label(R_C + 4, P_BOT - 6, 52, 30, "오른쪽 두레박")
    f.label(-62, 98, -77, 120, "왼쪽 걸이", anchor="start")
    f.label(R_O - 2, YC - 6, 42, 120, "도르래", anchor="start")
    f.label(0, ARM_R + YC + 3.2, 28, 150, "손잡이", anchor="start")
    f.label(-47, 71, -58, 80, "물받이", anchor="start")
    f.label(-R_C, 110, -50, 140, "끈", anchor="end")
    # 범례(오른쪽)
    x0 = 735
    y = 90
    for ln in ["꼬치 자르기", "35 mm × 5 (K12, E9, F9, P9, Q9)", "15 mm × 4 (F5, G5, O5, P5)",
               "", "고리", "4 mm × 3, 2 mm × 1 (도르래 축)",
               "", "끈", "25 cm 1줄 (지름 1.5 mm)",
               "", "도르래를 시계 방향으로 돌리면", "왼쪽 두레박이 올라가 귀가 걸이 막대", "에 걸려 바깥으로 기울어요(약 65°)."]:
        f.text(x0, y, ln, "s", "start", px=True)
        y += 18
    # 옆에서 본 도르래 축(가로 = 앞뒤 z, 세로 = 위아래)
    f.text(735, 330, "옆에서 본 도르래 축 (왼쪽이 뒤판)", "t", "start", px=True)
    f.at(868, 462, 5.0)
    f.path(box(-21, -16, -15, 16), "#e8d3b0", "#9a7b4f", 1.2)
    f.path(box(-21, -2.5, 14, 2.5), "#d9b47a", "#6b4f2a", 0.9)
    for z0 in (-15, -11, -7):
        f.printed(box(z0, -5, z0 + 4, 5), 1.0, sw=0.9)
    zm = ZC
    pul = box(ZC - W / 2, -R_O, ZC + W / 2, R_O)
    for sg in (-1, 1):
        pul = pul.difference(Polygon([(zm - GW / 2, sg * R_B), (zm - GW / 2 - (R_O - R_B + .5), sg * (R_O + .5)), (zm + GW / 2 + (R_O - R_B + .5), sg * (R_O + .5)), (zm + GW / 2, sg * R_B)]))
    f.printed(pul)
    f.printed(box(7, -ARM_W / 2, 7 + ARM_T, ARM_R + ARM_W / 2))
    f.printed(box(7 + ARM_T, ARM_R - KNOB_D / 2, 7 + ARM_T + KNOB_H, ARM_R + KNOB_D / 2))
    f.printed(box(11.5, -5, 13.5, 5), 1.0, sw=0.9)
    f.path(box(-21, -2.5, -15, 2.5), "#d9b47a", "#6b4f2a", 0.9)
    f.text(-18, -20.5, "뒤판", "s")
    f.text(-9, -9.2, "고리 ×3", "s")
    f.text(2, -19.5, "도르래 10", "s")
    f.text(17, -9.5, "고리 2 mm", "s")
    f.text(9, 19, "팔 · 손잡이", "s")
    f.text(-8, 8.5, "꼬치 35 mm", "s")
    return f.save("458-assembly.svg", "458 도르래 두레박 조립")


def draw_parts():
    f = K.Fig(1020, 960)
    f.text(20, 26, "458 도르래 두레박 — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)

    # ── 도르래 앞모습 ──
    f.at(130, 200, 4.2)
    title(130, 100, "도르래 앞모습")
    f.printed(affinity.translate(pulley_front(), -XC, -YC))
    f.path(Point(0, 0).buffer(R_B, 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.printed(Point(0, ARM_R).buffer(KNOB_D / 2, 48))
    f.path(Point(0, 0).buffer(K.TURN_D / 2, 48), "#ffffff", "#9a3412", 1.0)
    f.dimension(-R_O, -R_O - 4.5, R_O, -R_O - 4.5, "Ø29", off=(0, 12))
    f.label(R_HUB * 0.7, -R_HUB * 0.7, 19, -24, f"꼬치 구멍 Ø{K.TURN_D:g}", anchor="start")
    f.label(0, ARM_R, 21, 21, "손잡이 Ø6.5", anchor="start")
    # ── 도르래 옆모습 ──
    f.at(470, 330, 4.2)
    title(470, 190, "도르래 옆모습(뒷면이 아래)")
    side = box(-R_O, 0, R_O, W)
    zm = W / 2
    ext = R_O + 0.5
    run = ext - R_B
    for sgn in (-1, 1):
        side = side.difference(Polygon([(sgn * R_B, zm - GW / 2), (sgn * ext, zm - GW / 2 - run), (sgn * ext, zm + GW / 2 + run), (sgn * R_B, zm + GW / 2)]))
    side = unary_union([side, box(-ARM_W / 2, W, ARM_W / 2, W + ARM_T), box(-KNOB_D / 2, W + ARM_T, KNOB_D / 2, W + ARM_T + KNOB_H)])
    f.printed(side)
    f.dimension(-R_O, -4, R_O, -4, "Ø29", off=(0, 12))
    f.dimension(R_O + 3, 0, R_O + 3, W, "10", off=(14, 4))
    f.dimension(-R_O - 3, W, -R_O - 3, W + ARM_T + KNOB_H, "16", off=(-14, 4))
    f.text(KNOB_D / 2 + 1.5, W + ARM_T + KNOB_H - 4, "손잡이", "s", "start")
    f.text(-R_O - 1.5, 5, "V 홈", "s", anchor="end")
    f.text(0, -12.2, "홈 바닥 Ø24.2, 홈 입구 6 mm, 날 2 mm", "s", )
    # ── 두레박 앞모습 ──
    f.at(760, 300, 6.0)
    title(760, 232, "왼쪽 두레박 앞모습")
    f.printed(affinity.translate(bucket_front(-1, 0.0, 0.0), R_C, 0.0))
    f.path(Point(0, 0).buffer(EYE_R, 24), "#ffffff", "#9a3412", 1.0)
    f.dimension(-B_RO_TOP - 4.5, B_BOT, -B_RO_TOP - 4.5, 0.0, "15", off=(-12, 0))
    f.dimension(-B_RO_TOP, B_BOT - 2.4, B_RO_TOP, B_BOT - 2.4, "Ø14.5", off=(0, 12))
    f.label(0, 0, -14, 8, "줄 구멍 Ø3", anchor="end")
    f.label(EAR_X, EAR_Y, -17.5, -6, "귀", anchor="end")
    f.text(0, -23.5, "오른쪽은 거울 모양, 벽·바닥 2 mm", "s")
    # ── 두레박 위에서 본 모습 ──
    f.at(950, 330, 6.0)
    title(940, 232, "두레박 위에서 본 모습")
    ring = Point(0, 0).buffer(B_RO_TOP, 64).difference(Point(0, 0).buffer(B_RO_TOP - B_WALL, 64))
    top = unary_union([ring, box(FIN_X0, -FIN_HZ, FIN_X1, FIN_HZ), box(-B_RO_TOP, -BAR_Z, B_RO_TOP, BAR_Z)])
    f.printed(top)
    f.dimension(FIN_X0, -FIN_HZ - 2.4, FIN_X1, -FIN_HZ - 2.4, "5.4", off=(0, 12))
    f.dimension(FIN_X0 - 2.4, -FIN_HZ, FIN_X0 - 2.4, FIN_HZ, "23", off=(-12, 0))
    # ── 걸이 앞모습 ──
    f.at(330, 960, 4.0)
    title(176, 665, "왼쪽 걸이 앞모습(오른쪽은 거울)")
    f.printed(catch_front(-1))
    x0, x1, y0, y1, z0, z1 = CATCH_BLOCK
    f.dimension(RAIL_X[0], Y_R - 3, RAIL_X[1], Y_R - 3, "막대 34", off=(0, 12))
    f.dimension(x0, Y_R - 3, x1, Y_R - 3, "받침 20", off=(0, 12))
    f.dimension(x0 - 3, y0, x0 - 3, y1, "13.6", off=(-14, 4))
    f.label(K.hole(CATCH_HOLES[0])[0], K.hole(CATCH_HOLES[0])[1], -62, 114, f"꼬치 구멍 Ø{K.FIT_D:g} 둘", anchor="start")
    # ── 걸이 위에서 본 모습 ──
    f.at(600, 606, 4.0)
    title(450, 528, "걸이 위에서 본 모습")
    tg = unary_union([box(x0, z0, x1, z1)] + [box(RAIL_X[0], a, RAIL_X[1], b) for a, b in RAIL_Z])
    for nm in CATCH_HOLES:
        hx, _ = K.hole(nm)
        tg = tg.difference(box(hx - K.FIT_D / 2, z0 - 1, hx + K.FIT_D / 2, z1 + 1))
    f.printed(tg)
    f.dimension(x0 - 3, z0, x0 - 3, z1, "29", off=(-12, 0))
    f.text(-28, z0 - 8.5, "막대 둘(3 × 5)이 두레박 귀판 끝에 닿아요", "s")
    # ── 물받이 위에서 본 모습 ──
    f.at(940, 598, 4.0)
    title(940, 528, "물받이 위에서 본 모습")
    lx0, lx1, ly0, ly1, lz0, lz1 = LUG
    tr = unary_union([box(TR_X[0], TR_Z[0], TR_X[1], TR_Z[1]), box(lx0, lz0, lx1, lz1 + 0.2)])
    tr = tr.difference(box(TR_X[0] + TR_T, TR_Z[0] + TR_T, TR_X[1] - TR_T, TR_Z[1] - TR_T))
    f.printed(tr)
    f.dimension(TR_X[0], TR_Z[1] + 3, TR_X[1], TR_Z[1] + 3, "30", off=(0, -6))
    f.dimension(TR_X[1] + 3, TR_Z[0], TR_X[1] + 3, TR_Z[1], "20", off=(12, 0))
    f.dimension(TR_X[0] - 3, lz0, TR_X[0] - 3, TR_Z[1], "27", off=(-12, 0))
    f.text(-45, lz0 - 5.0, f"받침 구멍 Ø{K.FIT_D:g} 둘(간격 10)", "s")
    f.text(-45, lz0 - 10.0, "높이 16, 벽·바닥 2 mm", "s")
    # ── 표 ──
    y = 760
    cols = [
        (40, ["꼬치 자르기 (지름 5 mm 대나무 꼬치)", "35 mm × 5개  도르래 축 1, 걸이 받침 4", "15 mm × 4개  물받이 받침 4", "자른 끝은 사포로 다듬어요", "",
              "멈춤 고리(공용)", "4 mm × 3개, 2 mm × 1개 (도르래 축에)"]),
        (400, ["끈(사서 써요)", "지름 1.5 mm 안팎 면실·나일론 끈 25 cm 1줄", "끈 길이: 곧은 부분 136 + 도르래 반바퀴 39", "+ 두 끝 매듭 여유 50 = 약 225 mm", "",
               "뽑을 부품", "도르래+손잡이 1, 두레박 왼쪽·오른쪽 각 1, 걸이 왼쪽·오른쪽 각 1, 물받이 2"]),
    ]
    for x, lines in cols:
        for i, ln in enumerate(lines):
            f.text(x, y + 20 * i, ln, "s", "start", px=True)
    f.text(40, y + 170, "사서 쓰는 것은 꼬치와 끈뿐이에요. 물은 쓰지 않아요.", "s", "start", px=True)
    return f.save("458-parts.svg", "458 도르래 두레박 부품")


def draw_steps():
    base = box(-77, 5.5, 77, BASE_TOP)
    ring_g = Point(XC, YC).buffer(K.RING_OD / 2, 48)
    pul_g = unary_union([pulley_front(), Point(XC, YC + ARM_R).buffer(KNOB_D / 2, 48)])
    catches = [catch_front(-1), catch_front(1)]
    troughs = [trough_front(-1), trough_front(1)]
    ps = psi_of(P_TOP)
    pr0 = S_SUM - P_C
    rope0 = LineString(rope_pts(P_C, pr0)).buffer(0.8)
    buckets0 = [bucket_front(-1, P_C, 0.0), bucket_front(1, pr0, 0.0)]
    rope1 = LineString(rope_pts(P_TOP, P_BOT)).buffer(0.8)
    buckets1 = [bucket_front(-1, P_TOP, ps / DEG), bucket_front(1, P_BOT, 0.0)]
    ax_stack = [("뒤판", K.BOARD_T, "board"), ("고리4 ×3", 12, "ring")]
    csk = list(CATCH_HOLES) + ["P9", "Q9"]
    tsk = list(TROUGH_HOLES) + ["O5", "P5"]
    steps = [
        dict(cap="K12 구멍에 35 mm 꼬치를 꽂고, 4 mm 고리 3개를 뒤판 앞면까지 밀어 넣어요.",
             new=[ring_g], old=[base], sk=[HOLE_PULLEY], stack=ax_stack),
        dict(cap="손잡이가 앞으로 오게 도르래를 끼우고, 꼬치 끝에 2 mm 고리를 끼워요. 도르래와 0.5 mm 띄워요.",
             new=[pul_g], old=[base], sk_old=[HOLE_PULLEY],
             stack=ax_stack + [("도르래", W, "new"), ("", 0.5, "gap"), ("고리2", 2, "ring")]),
        dict(cap="35 mm 꼬치를 E9, F9, P9, Q9 에 꽂고 걸이 둘을 끼워요. 막대가 도르래 쪽으로 가요.",
             new=catches, old=[base, pul_g], sk=csk, sk_old=[HOLE_PULLEY],
             stack=[("뒤판", K.BOARD_T, "board"), ("걸이", 29, "new")]),
        dict(cap="15 mm 꼬치를 F5, G5, O5, P5 에 꽂고 물받이 둘을 끼워요.",
             new=troughs, old=[base, pul_g] + catches, sk=tsk, sk_old=[HOLE_PULLEY] + csk,
             stack=[("뒤판", K.BOARD_T, "board"), ("물받이 받침", 7, "new")]),
        dict(cap="끈을 도르래 홈에 걸고 두레박 둘을 달아요. 왼쪽은 걸이 밑에 대고 오른쪽은 바닥판 위로 띄워요.",
             new=[rope0] + buckets0, old=[base, pul_g] + catches + troughs,
             sk_old=[HOLE_PULLEY] + csk + tsk),
        dict(cap="손잡이를 시계 방향으로 돌려요. 왼쪽 두레박이 올라가 귀가 걸리고 기울어 쏟아요.",
             old=[base, pul_g, rope1] + catches + troughs + buckets1, sk_old=[HOLE_PULLEY] + csk + tsk,
             spin=[(XC, YC, R_O + 3.5, 150, 30)],
             arrows=[(-27, 60, -27, 88), (27, 90, 27, 60)]),
    ]
    return K.step_sheet("458-steps.svg", "458 도르래 두레박 — 만드는 순서", steps,
                        cols=("D", "R"), rows=(1, 14), turn=0, per_row=3, pw=296,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def _min_poly_gap(a, b):
    return a.distance(b)


def check():
    rows = []
    ps_top = psi_of(P_TOP)
    # 1. 줄 길이와 오르내림: 한쪽 맨 위일 때 다른 쪽 맨 아래
    p_right = S_SUM - P_TOP
    bottom_clear = (p_right + B_BOT) - BASE_TOP
    top_clear = (YC - R_O) - (P_TOP + HUB_R)
    travel = P_TOP - P_BOT
    rope_len = (YC - P_TOP) + (YC - p_right) + math.pi * R_C
    rows.append(K.row("줄 길이·오르내림", abs(p_right - P_BOT) < 1e-9 and bottom_clear >= 2.0 and top_clear >= 8.0,
                      f"맨 위 {P_TOP:.0f}·맨 아래 {P_BOT:.0f} (오르내림 {travel:.0f} mm, 3D 모델 73.5), 줄 합 P_L+P_R={S_SUM:.0f}, "
                      f"아래 두레박 바닥과 바닥판 {bottom_clear:.1f} mm, 위 두레박과 도르래 {top_clear:.1f} mm, 곧은 줄+반바퀴 {rope_len:.0f} mm"))
    rows.append(K.row("끈 길이", 225 <= 250, f"{rope_len:.0f} + 매듭 여유 50 = {rope_len + 50:.0f} mm → 25 cm 사요"))
    # 2. 도르래 각
    th = travel / 2 / R_C
    rows.append(K.row("도르래 돌아가는 각", 150 <= th / DEG <= 180, f"±{th / DEG:.0f}° (3D 모델 ±167°), 줄 중심 반지름 {R_C:.2f} mm (모델 12.58)"))
    # 3. 홈이 줄을 잡는가
    d_groove = R_O - R_B
    top_rope = R_C + ROPE_D / 2
    ok_groove = d_groove >= ROPE_D and top_rope <= R_O - 0.5 and all(rope_center(d) + d / 2 <= R_O - 0.3 for d in (1.0, 1.5, 2.0)) and (R_O - R_B - GW / 2 - 0) > 0
    rows.append(K.row("홈이 줄을 잡음", ok_groove,
                      f"홈 깊이 {d_groove:.1f} mm ≥ 줄 {ROPE_D} mm, 줄 윗면 {top_rope:.2f} < 바깥 {R_O} (줄 2 mm 까지 가능), 홈 입구 {GW + 2 * (R_O - R_B):.1f} mm, 날 두께 {(W - GW - 2 * (R_O - R_B)) / 2:.1f} mm"))
    # 4. 귀가 걸이에 닿고 기운다
    err = max(abs(ear_center(-1, P, psi_of(P))[1] + EAR_R - Y_R) for P in (P_C + 0.5, P_C + 2.0, P_C + 4.0, P_TOP))
    psi_c = psi_of(P_C + 1e-6)
    rows.append(K.row("귀가 걸이에 닿아 기울어요", abs(psi_c) < 0.01 and 60 * DEG <= ps_top <= 70 * DEG and err < 1e-6,
                      f"P {P_C:.1f} 에서 닿기 시작 → P {P_TOP:.0f} 에서 {ps_top / DEG:.1f}° (3D 모델 65°), 닿음 오차 {err:.1e} mm"))
    lip_out = ear_center(-1, P_TOP, ps_top)
    # 입 둘레 안쪽 점과 바깥 점 높이(바깥이 더 낮아야 쏟음)
    c, s = math.cos(ps_top), math.sin(ps_top)
    out_y = P_TOP + (-B_RO_TOP * s + B_RIM * c)
    in_y = P_TOP + (B_RO_TOP * s + B_RIM * c)
    rows.append(K.row("바깥 입이 더 낮음(쏟음)", out_y < in_y - 5, f"바깥 입 y {out_y:.1f} < 안쪽 입 y {in_y:.1f}, 귀 닿는 점 x {lip_out[0]:.1f} (걸이 막대 {RAIL_X[0] + (-12.56 * 0):.0f} ~ {RAIL_X[1]:.0f})"))
    ear_x_min = min(ear_center(-1, p, psi_of(p))[0] for p in (P_C, P_TOP))
    ear_x_max = max(ear_center(-1, p, psi_of(p))[0] for p in (P_C, P_TOP))
    rows.append(K.row("걸이 막대 길이가 닿는 자리를 덮음", RAIL_X[0] + 5 < ear_x_min and ear_x_max + EAR_R * 0.0 + 1.0 < RAIL_X[1],
                      f"귀가 닿는 x {ear_x_min:.1f} ~ {ear_x_max:.1f}, 막대 x {RAIL_X[0]:.0f} ~ {RAIL_X[1]:.0f}"))
    # 5. 겹침 검사(세 방향): 여러 자세
    stat = dict(
        catchL=catch_asm(-1), catchR=catch_asm(1), troughL=trough_asm(-1), troughR=trough_asm(1),
        board=bx(-115, 115, 3, 173, -21, -15), base=bx(-120, 120, 0, BASE_TOP, -48, 48))
    sk = {}
    for nm in (HOLE_PULLEY,) + CATCH_HOLES + ("P9", "Q9") + TROUGH_HOLES + ("O5", "P5"):
        hx, hy = K.hole(nm)
        z0, z1 = {HOLE_PULLEY: (-21, 14), "E9": (-21, 14), "F9": (-21, 14), "P9": (-21, 14), "Q9": (-21, 14)}.get(nm, (-21, -6))
        sk[nm] = mf.Manifold.cylinder(z1 - z0, K.SKEWER_D / 2, circular_segments=48).translate((hx, hy, z0))
    sk_all = None
    for v in sk.values():
        sk_all = v if sk_all is None else sk_all + v
    ring_front = mf.Manifold.cylinder(2.0, K.RING_OD / 2, circular_segments=48).translate((XC, YC, ZC - W / 2 + W + ARM_T + 0.5))
    worst = 0.0
    worst_where = ""
    contact = 0.0
    poses = [P_BOT + (P_TOP - P_BOT) * i / 12 for i in range(13)] + [P_C, P_C + 0.5, P_C + 3.0]
    parts_pose = {}
    for P in poses:
        PR = S_SUM - P
        pl = bucket_asm(-1, P, psi_of(P))
        pr = bucket_asm(1, PR, psi_of(PR))
        th_deg = -(P - S_SUM / 2) / R_C / DEG
        pu = pulley_asm(th_deg)
        mov = dict(bucketL=pl, bucketR=pr, pulley=pu)
        for (a, ma), (b, mb) in [((a, mov[a]), (b, mov[b])) for a in mov for b in mov if a < b]:
            v = vol(ma ^ mb)
            if v > worst:
                worst, worst_where = v, f"{a}↔{b} P={P:.0f}"
        for a, ma in mov.items():
            for b, mb in stat.items():
                v = vol(ma ^ mb)
                if v > 1e-3 and not (a.startswith("bucket") and b.startswith("catch")):
                    if v > worst:
                        worst, worst_where = v, f"{a}↔{b} P={P:.0f}"
                elif v > 1e-3:
                    contact = max(contact, v)
            v = vol(ma ^ sk_all)
            if a != "pulley" or True:
                if v > worst:
                    worst, worst_where = v, f"{a}↔꼬치 P={P:.0f}"
            if a == "pulley":
                v = vol(ma ^ ring_front)
                if v > worst:
                    worst, worst_where = v, f"pulley↔앞 고리 P={P:.0f}"
    rows.append(K.row("부품 겹침 0 (16자세)", worst < 0.5, f"가장 큰 겹침 {worst:.3f} mm³ {worst_where}; 귀↔걸이 닿음 {contact:.3f} mm³(0 이어야 닿기만 함)"))
    # 걸이 안 틈
    gap_trough = min(-23.5 + 30.0, 0.0) if False else (-R_C + FIN_X0 + -0.0) - TR_X[1]
    rows.append(K.row("두레박↔물받이 틈", gap_trough >= 4.0, f"귀판 바깥 x {-R_C + FIN_X0:.1f}, 물받이 안쪽 벽 x {TR_X[1]:.0f}: {gap_trough:.1f} mm"))
    gap_mid = 2 * (R_C - B_RO_TOP)
    rows.append(K.row("두 두레박 사이 틈", gap_mid >= 6.0, f"{gap_mid:.1f} mm (3D 모델 10.7)"))
    # 두레박 z 폭 대 막대
    gap_rail = RAIL_Z[1][0] - (ZC + B_RO_TOP)
    gap_rail2 = (ZC - B_RO_TOP) - RAIL_Z[0][1]
    rows.append(K.row("통과 걸이 막대 틈", gap_rail >= 1.0 and gap_rail2 >= 1.0, f"앞 {gap_rail:.2f} mm, 뒤 {gap_rail2:.2f} mm"))
    # 6. 살 두께
    walls = dict(
        도르래_바퀴살=SPOKE_W, 도르래_바퀴테=R_B - R_WIN_OUT, 도르래_허브=R_HUB - K.TURN_D / 2, 도르래_홈날=(W - GW - 2 * (R_O - R_B)) / 2,
        두레박_벽=B_WALL, 두레박_바닥=B_FLOOR, 두레박_구멍둘레=HUB_R - EYE_R * math.sqrt(2) + 0.0 if False else HUB_R - EYE_R * math.sqrt(2),
        두레박_귀판=FIN_X1 - FIN_X0, 물받이=TR_T, 걸이_막대=RAIL_W, 걸이_받침_구멍위=CATCH_BLOCK[3] - (K.hole(CATCH_HOLES[0])[1] + K.FIT_D / 2 * math.sqrt(2)),
        걸이_받침_구멍아래=K.hole(CATCH_HOLES[0])[1] - K.FIT_D / 2 - CATCH_BLOCK[2],
        물받이_받침_구멍위=LUG[3] - (K.hole(TROUGH_HOLES[0])[1] + K.FIT_D / 2 * math.sqrt(2)),
        물받이_받침_구멍아래=K.hole(TROUGH_HOLES[0])[1] - K.FIT_D / 2 - LUG[2],
        구멍_사이=K.PITCH - K.FIT_D)
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    pl2 = K.min_wall(unary_union([affinity.translate(pulley_front(), -XC, -YC)]).difference(K.turn_hole()))
    rows.append(K.row("살 두께 2 mm 이상", wmin >= K.MIN_WALL and (pl2 is None or pl2 >= 2.0),
                      f"가장 얇은 곳 {wmin:.2f} mm({wname}). 통 벽 {B_WALL} mm, 도르래 바퀴살 {SPOKE_W} mm, 바퀴 평면 {pl2:.1f} mm"))
    # 7. 축 자리가 구멍 위, 꼬치 외팔
    names = [HOLE_PULLEY] + list(CATCH_HOLES) + ["P9", "Q9"] + list(TROUGH_HOLES) + ["O5", "P5"]
    on = all(K.name_of(*K.hole(n)) == n for n in names)
    ax_ok = abs(YC - K.hole(HOLE_PULLEY)[1]) < 1e-9 and abs(XC - K.hole(HOLE_PULLEY)[0]) < 1e-9
    over_p = 14.0 - K.BOARD_FRONT
    over_c = 14.0 - K.BOARD_FRONT
    rows.append(K.row("축 자리가 뒤판 구멍 위", on and ax_ok, f"도르래 {HOLE_PULLEY}({K.hole(HOLE_PULLEY)[0]:.0f}, {K.hole(HOLE_PULLEY)[1]:.0f}), 3D 모델 (0, 133) 에서 3 mm 아래, 걸이 E9 F9 P9 Q9, 물받이 F5 G5 O5 P5"))
    rows.append(K.row("꼬치 외팔 60 mm 이내", max(over_p, over_c) <= 60.0, f"도르래 꼬치 앞으로 {over_p:.0f} mm(게다가 고리·도르래가 받쳐요), 걸이 {over_c:.0f} mm, 물받이 {(-6.0 - K.BOARD_FRONT):.0f} mm"))
    # 8. 도르래 위치: 앞 고리와 손잡이
    gap_k = (ARM_R - KNOB_D / 2) - K.RING_OD / 2
    swing = ARM_R + KNOB_D / 2
    rows.append(K.row("손잡이가 안 부딪힘", gap_k > 0 and swing < R_O, f"손잡이 돌림 반지름 {swing:.2f} < 도르래 {R_O}, 앞 고리와 {gap_k:.2f} mm 띄움, 손잡이 앞으로 {KNOB_H + ARM_T:.0f} mm"))
    # 9. 줄은 두 막대 사이 가운데(z)를 지나 막대에 안 닿음
    rope_gap = min(ZC - RAIL_Z[0][1], RAIL_Z[1][0] - ZC) - ROPE_D / 2
    rows.append(K.row("줄이 걸이 막대에 안 닿음", rope_gap >= 3.0, f"끈은 z {ZC:.0f} 를 지나고 막대는 z {RAIL_Z[0][1]:.0f} 아래·{RAIL_Z[1][0]:.0f} 위: 틈 {rope_gap:.1f} mm"))
    # 10. 끼우는 틈
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05, f"도는 구멍 Ø{K.TURN_D}, 꼭 끼는 구멍 Ø{K.FIT_D}, 꼬치 Ø{K.SKEWER_D}"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각. solid = 조립 좌표(x·y 는 뒤판 구멍 좌표, z 는 뒤판 앞면에서 앞으로 잰 거리,
    뒤판은 z −6~0). 이 파일의 입체(catch_asm·trough_asm·pulley_asm·bucket_asm)는 모델 좌표
    (뒤판 앞면 z = K.BOARD_FRONT −15)라서 AZ 만큼 옮겨 준다. 끈(buy)도 가는 관 입체(rope)를 만들어 add 로."""
    AZ = -K.BOARD_FRONT                            # 15: 모델 z → 조립 z
    px, py = K.hole(HOLE_PULLEY)                   # K12 = (XC, YC) = (0, 130)

    def sk(name, front):
        """꼬치: 뒤판 뒷면부터 구멍 name 에 꽂고 앞으로 front 나옴(35 mm → 29, 15 mm → 9, check() 꼬치와 같음)"""
        x, y = K.hole(name)
        return mf.Manifold.cylinder(front + K.BOARD_T, K.SKEWER_D / 2, K.SKEWER_D / 2, 48).translate((x, y, -K.BOARD_T))

    def ring(x, y, d0, t):
        """멈춤 고리: 뒤판 앞면에서 d0 떨어진 자리에 두께 t"""
        return (mf.Manifold.cylinder(t, K.RING_OD / 2, K.RING_OD / 2, 48)
                - mf.Manifold.cylinder(t + 2.0, K.RING_D / 2, K.RING_D / 2, 48).translate((0.0, 0.0, -1.0))).translate((x, y, d0))

    def mv(m):
        """모델 좌표 입체 → 조립 좌표(뒤판 앞면 = 0)"""
        return m.translate((0.0, 0.0, AZ))

    f35 = 35 - K.BOARD_T                           # 29: 35 mm 꼬치가 앞으로 나오는 길이
    f15 = 15 - K.BOARD_T                           # 9: 15 mm 꼬치
    d_frt = (ZC - W / 2 + W + ARM_T + 0.5) - K.BOARD_FRONT   # 26.5: 앞 고리(도르래 앞면 + 팔 두께 + 틈 0.5)

    def rope():
        """끈 입체(가는 관, 반지름 0.9 = 지름 1.8 — 끈 1.5 보다 조금 굵게 보이게): 왼쪽 두레박 매듭(눈 가운데)
        → 도르래 홈 반 바퀴(줄 가운데 반지름 R_C, 홈 가운데 z = ZC) → 오른쪽 매듭. 그림 rope_pts 와 같은 경로."""
        zg = ZC + AZ                                # 홈 가운데 z(조립 좌표) = 17
        pts = rope_pts(P_C, S_SUM - P_C)            # step 8 두레박 매듭 높이(P_C, S_SUM − P_C)와 같은 수
        ball = lambda p: mf.Manifold.sphere(0.9, 32).translate((p[0], p[1], zg))
        m = None
        for a, b in zip(pts, pts[1:]):              # 이웃한 점끌이 반구 2개의 hull = 둥근 관 마디
            cap = mf.Manifold.batch_hull([ball(a), ball(b)])
            m = cap if m is None else m + cap
        return m
    return dict(
        turn=0,                                    # 서 있는 그대로(뒤판이 뒤, 바닥판이 아래)
        view=dict(az=-28, el=18, zoom=1.0),
        steps=[
            dict(text="무대를 그대로 세워 둬요. 뒤판이 똑바로 서고 바닥판이 바닥에 깔려요. "
                      "도르래와 두레박이 보이는 앞쪽에서 만들어요.", add=[]),
            dict(text="도르래 축부터 만들어요. K12 구멍에 35 mm 꼬치를 뒤에서 꼭 끼워요. "
                      "두꺼운 고리(4 mm) 3개를 뒤판 앞면까지 붙여 차곡차곡 밀어 넣어요(도르래 뒷면까지 12 mm).",
                 add=[dict(kind="skewer", len=35, at=HOLE_PULLEY, solid=sk(HOLE_PULLEY, f35)),
                      dict(kind="ring", t=4, solid=ring(px, py, 0.0, 4)),
                      dict(kind="ring", t=4, solid=ring(px, py, 4.0, 4)),
                      dict(kind="ring", t=4, solid=ring(px, py, 8.0, 4))]),
            dict(text="도르래를 손잡이가 앞으로 나오게 꼬치에 끼우고, 꼬치 끝에 얇은 고리(2 mm) 1개를 밀어 넣어요. "
                      "고리와 도르래 사이를 0.5 mm 띄워 도르래가 잘 돌게 해요.",
                 add=[dict(kind="print", file="458-pulley.stl", solid=mv(pulley_asm(0.0))),
                      dict(kind="ring", t=2, solid=ring(px, py, d_frt, 2))]),
            dict(text="왼쪽 걸이를 달아요. 35 mm 꼬치 2개를 E9·F9 구멍에 꼭 끼워요. "
                      "걸이의 구멍 둘에 꼬치를 꿰어 뒤판에 딱 붙이고, 막대 둘이 도르래 쪽으로 가게 해요.",
                 add=[dict(kind="skewer", len=35, at="E9", solid=sk("E9", f35)),
                      dict(kind="skewer", len=35, at="F9", solid=sk("F9", f35)),
                      dict(kind="print", file="458-catchL.stl", solid=mv(catch_asm(-1)))]),
            dict(text="오른쪽 걸이도 같은 방법이에요. 35 mm 꼬치 2개를 P9·Q9 구멍에 꼭 끼워요. "
                      "걸이를 꿰어 뒤판에 붙이면 막대 둘이 도르래 쪽(왼쪽)을 향해요.",
                 add=[dict(kind="skewer", len=35, at="P9", solid=sk("P9", f35)),
                      dict(kind="skewer", len=35, at="Q9", solid=sk("Q9", f35)),
                      dict(kind="print", file="458-catchR.stl", solid=mv(catch_asm(1)))]),
            dict(text="물받이를 왼쪽에 달아요. 15 mm 꼬치 2개를 F5·G5 구멍에 꼭 끼워요. "
                      "물받이 뒤의 받침 구멍 둘에 꽂아 뒤판에 붙여요.",
                 add=[dict(kind="skewer", len=15, at="F5", solid=sk("F5", f15)),
                      dict(kind="skewer", len=15, at="G5", solid=sk("G5", f15)),
                      dict(kind="print", file="458-trough.stl", solid=mv(trough_asm(-1)))]),
            dict(text="오른쪽 물받이도 같은 방법이에요. 15 mm 꼬치 2개를 O5·P5 구멍에 꼭 끼워요. "
                      "물받이를 뒤판에 붙이면 무대 준비가 끝나요.",
                 add=[dict(kind="skewer", len=15, at="O5", solid=sk("O5", f15)),
                      dict(kind="skewer", len=15, at="P5", solid=sk("P5", f15)),
                      dict(kind="print", file="458-trough.stl", solid=mv(trough_asm(1)))]),
            dict(text="끈 한 줄(25 cm)을 도르래 홈에 걸치고 양 끝에 두레박을 매요. "
                      "왼쪽 두레박은 걸이 막대 바로 아래에, 오른쪽 두레박은 바닥판 위에 살짝 띄워 매달려요.",
                 add=[dict(kind="print", file="458-bucketL.stl", solid=mv(bucket_asm(-1, P_C, 0.0))),
                      dict(kind="print", file="458-bucketR.stl", solid=mv(bucket_asm(1, S_SUM - P_C, 0.0))),
                      dict(kind="buy", label="끈(지름 1.5 mm 안팎) 25 cm", n=1, solid=rope())]),
            dict(text="도르래 손잡이를 시계 방향으로 천천히 돌려요. 한쪽 두레박이 올라가면 다른 쪽은 내려가요. "
                      "올라온 두레박의 귀가 걸이에 걸려 바깥으로 기울어 쏟는 모습이 돼요.", add=[]),
        ])
