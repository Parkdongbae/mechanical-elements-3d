# 044 계단식 톱니 기어 (구멍판·출력만으로) — 얇은 평기어 네 장을 이의 4분의 1 칸씩 어긋나게 겹쳐 한 몸으로 만든 기어 한 쌍이에요.
# 따라 만든 3D 모델: src/mm507/models/m044.ts (잇수 20 : 30, 모듈 1.6, 층 4개, 층 어긋남 위 +4.5° · 아래 −3°), 설계표: docs/mm507-sheets/044.md
#
# 모델은 가로축 둘이 위아래로 놓였고, 여기서는 24 번 평기어처럼 뒤판에 수직인 꼬치 둘에 기어를 끼워요(위 K10, 아래 K5).
# 기어 한 개 = 네 층. 층 k(0 = 뒤판 쪽)의 이 모양 = 평기어 단면을 k × (층 어긋남) 만큼 돌린 것.
#   위 기어: 층마다 +4.5°(= 360 ÷ 20 ÷ 4, 이 한 칸의 4분의 1), 아래 기어: 층마다 −3°(= 360 ÷ 30 ÷ 4, 반대 방향).
#   같은 높이의 두 층은 보통 평기어 한 쌍처럼 물려요: 아래 기어의 층 k 는 mesh_phase(위 기어 각 + k × 4.5°) = 기본 각 − 3° × k 라서 층 어긋남이 딱 맞아요.
#   위로 올라가는 층은 앞 층보다 이의 4분의 1 칸(피치원에서 1.57 mm)만 옆으로 가서 앞 층의 이 위에 얹혀요. 옆으로 튀어나온 이 아래쪽은
#   45° 비탈(모따기)로 깎아서(층 맨 밑 1.8 mm), 층이 바뀌는 곳에서도 허공에 뜬 턱이 없이(0.2 mm 씩만 내밀어) 받침 없이 뽑혀요.
#   바퀴살 창·허브·꼬치 구멍은 네 층 모두 같은 자리에 뚫려 있어요(이 모양만 돌려 쌓음).
#
# 층(뒤판 앞면 = z 0, 앞으로 +): (위 기어) 네 층 0~20(층마다 5) · 손잡이 팔 20~27 · 고리 27.5~29.5 /
#   (아래 기어) 네 층 0~19.4(맨 앞 층만 4.4: 위 기어 팔이 앞면을 스치지 않게 0.6 mm 낮춤) · 고리 19.9~21.9
import math
from functools import lru_cache

import manifold3d as mf
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 44
NAME = "계단식 톱니 기어"
MODEL = "m044"

# ═════════════════ 3D 모델 값 ═════════════════
MODEL_ZA, MODEL_ZB = 20, 30                     # 잇수
MODEL_M = 0.032 * K.UNIT                        # 모듈 1.6 mm
MODEL_C = 0.8 * K.UNIT                          # 두 축 사이 40 mm
MODEL_SEC = 4                                   # 층 수
MODEL_SW = 0.2 * K.UNIT                         # 층 폭 10 mm
MODEL_XY = (K.model_xy(0.0, 2.10), K.model_xy(0.0, 1.30))   # (0, 105), (0, 65)

# ═════════════════ 기어 치수 ═════════════════
Z1, Z2 = MODEL_ZA, MODEL_ZB                     # 위(구동)·아래(피동) 기어 잇수
H1, H2 = "K10", "K5"                            # 꼬치 구멍 이름
P1, P2 = K.hole(H1), K.hole(H2)                 # (0, 110), (0, 60)
C_DIST = P1[1] - P2[1]                          # 두 축 사이 50 mm (구멍 5칸)
M = 2 * C_DIST / (Z1 + Z2)                      # 모듈 2.0
RP1, RP2 = Z1 * M / 2, Z2 * M / 2               # 피치 반지름 20 · 30
RA1, RA2 = RP1 + M, RP2 + M                     # 이끝 반지름 22 · 32
RF1, RF2 = RP1 - 1.25 * M, RP2 - 1.25 * M       # 이뿌리 반지름 17.5 · 27.5
BL = 0.2                                        # 이 두께에서 뺀 틈
STEP1, STEP2 = 360.0 / Z1, 360.0 / Z2           # 이 한 칸의 각 18° · 12°
PLAY = (K.TURN_D - K.SKEWER_D) / 2

SEC = MODEL_SEC                                 # 층 수 4
LT = 5.0                                        # 층 하나 두께
GT = SEC * LT                                   # 위 기어 두께 20
ARM_GAP = 0.6                                   # 위 기어 팔 밑면과 아래 기어 앞면 사이 틈
GT2 = GT - ARM_GAP                              # 아래 기어 두께 19.4(맨 앞 층 4.4)
BEV_DZ = 0.2                                    # 층 바뀌는 곳 45° 비탈을 계단으로 나눈 높이(출력 한 층)
DA = STEP1 / SEC                                # 위 기어 층 어긋남 +4.5°
DB = -STEP2 / SEC                               # 아래 기어 층 어긋남 −3.0°(반대 방향)

ARM_T = 7.0                                     # 손잡이 팔 두께(꼬치를 깊이 잡아 주려고)
ARM_L, ARM_W, PAD_R = 18.0, 10.0, 5.0           # 손잡이 구멍은 축에서 18 mm
HUB_R = 8.0
RIM_W = 4.0
SPOKE_W = 10.0
N_SPOKE = 4
HANDLE_LEN = 25                                 # 손잡이 꼬치(팔 구멍에 꽂음)
HANDLE_Z0 = GT + 0.5                            # 손잡이 꼬치 뒤끝(팔 속 0.5 mm, 아래 기어 앞면보다 1.1 mm 앞)
RING_T = 2.0
Z_ARM1 = GT + ARM_T                             # 27
Z_RING1 = (Z_ARM1 + 0.5, Z_ARM1 + 0.5 + RING_T)    # 27.5~29.5
Z_RING2 = (GT2 + 0.5, GT2 + 0.5 + RING_T)          # 19.9~21.9
SK1_LEN, SK2_LEN = 40, 35
SK_BACK = 2.0
SK1_Z = (-K.BOARD_T - SK_BACK, SK1_LEN - K.BOARD_T - SK_BACK)   # (-8, 32)
SK2_Z = (-K.BOARD_T - SK_BACK, SK2_LEN - K.BOARD_T - SK_BACK)   # (-8, 27)
TOP_OF = {1: GT, 2: GT2}                        # 기어마다 맨 앞 면 높이
BOARD_T = K.BOARD_T
TH_VIEW = 20.0                                  # 그림·조립 단계에서 위 기어를 돌려 둔 각(도)
ROT = -90.0                                     # 기어 쪽 좌표(둘째 기어가 +x)를 뒤판 좌표(둘째 기어가 아래)로 돌리는 각
LAYER_COL = ["#0f766e", "#2563eb", "#7c3aed", "#c2410c"]


# ═════════════════ 기어 함수(24 번에서 베껴 옴) ═════════════════
@lru_cache(None)
def spur_outline(z, m, bl=BL):
    """곧은 이 기어 바깥 윤곽(인벌류트, 압력각 20°). 0번 이의 가운데가 +x 쪽"""
    return K.gear(z, m, bl=bl)


@lru_cache(None)
def windows(z, m):
    """바퀴살 창 모양(층에 상관없이 같은 자리)"""
    rf = m * z / 2 - 1.25 * m
    hub_r = HUB_R
    spokes = unary_union([affinity.rotate(box(0, -SPOKE_W / 2, rf + 2, SPOKE_W / 2), 360.0 * k / N_SPOKE, origin=(0, 0)) for k in range(N_SPOKE)])
    wins = Point(0, 0).buffer(rf - RIM_W, 128).difference(Point(0, 0).buffer(hub_r, 64)).difference(spokes)
    return wins.buffer(-1.0, join_style=1).buffer(1.0, join_style=1)


def layer_plan(z, m, k, step):
    """층 k 의 평면(기어 쪽 좌표): 이 모양을 k × step 만큼 돌린 것 − 창 − 꼬치 구멍"""
    g = affinity.rotate(spur_outline(z, m, BL), k * step, origin=(0, 0))
    return g.difference(windows(z, m)).difference(K.turn_hole())


def mesh_phase(z1, z2, th1):
    """기어 1(+x 쪽에 기어 2)이 th1 도 돌았을 때 기어 2(짝수 잇수)가 이 사이에 물리는 각(반대 방향)"""
    return 180.0 / z2 - (z1 / z2) * th1


def th2_of(th1):
    return mesh_phase(Z1, Z2, th1)


def _gears_at(th1, dc, k):
    """층 k 의 두 기어 단면(기어 쪽 좌표, 위 기어가 원점, 아래 기어가 +x)"""
    g1 = affinity.rotate(spur_outline(Z1, M, BL), th1 + k * DA, origin=(0, 0))
    g2 = affinity.translate(affinity.rotate(spur_outline(Z2, M, BL), th2_of(th1) + k * DB, origin=(0, 0)), dc, 0.0)
    return g1, g2


def free_arc(th1, dc=C_DIST, k=0, eps=1e-6):
    """층 k 에서 위 기어를 th1 에 붙잡고 아래 기어를 흔들어 닿기 전까지 돌 수 있는 각 (lo, hi)(도). 처음부터 겹치면 None"""
    g1 = affinity.rotate(spur_outline(Z1, M, BL), th1 + k * DA, origin=(0, 0))
    base = affinity.rotate(spur_outline(Z2, M, BL), th2_of(th1) + k * DB, origin=(0, 0))

    def ov(d):
        return g1.intersection(affinity.translate(affinity.rotate(base, d, origin=(0, 0)), dc, 0.0)).area

    if ov(0.0) > eps:
        return None
    out = []
    for sg in (1, -1):
        a, b, step = 0.0, None, 0.1
        while a < 6.0:
            if ov(sg * (a + step)) > eps:
                b = a + step
                break
            a += step
        if b is None:
            return None
        for _ in range(14):
            mid = (a + b) / 2
            if ov(sg * mid) > eps:
                b = mid
            else:
                a = mid
        out.append(sg * a)
    return out[1], out[0]


# ═════════════════ 손잡이 팔 ═════════════════
def arm_plan():
    g = LineString([(0, 0), (0, ARM_L)]).buffer(ARM_W / 2, 48)
    g = unary_union([g, Point(0, ARM_L).buffer(PAD_R, 48)])
    return g.difference(K.turn_hole()).difference(K.fit_hole(0, ARM_L))


def plan_top(which):
    """맨 앞 층(층 3) 평면"""
    return layer_plan(Z1, M, SEC - 1, DA) if which == 1 else layer_plan(Z2, M, SEC - 1, DB)


def hang_of(up, dn):
    """위 층 평면이 아래 층 평면 밖으로 내민 가장 먼 거리(mm)"""
    d = 0.0
    for p_ in K.D.polys(up.difference(dn)):
        for x, y in p_.exterior.coords:
            d = max(d, Point(x, y).distance(dn))
    return d


@lru_cache(None)
def layer_cuts(z, m, k, step):
    """층 k 맨 밑에서 출력 한 층(0.2 mm) 올라갈 때마다 깎아 낼 모서리 평면들 [cut0, cut1, …].
    허용 평면 reg0 = 아래 층 모양을 0.2 mm 넓힌 것 안, reg1 = reg0 을 또 0.2 mm 넓힌 것 안 … (45° 비탈).
    cut_i = 층 전체 모양 − reg_i(머리카락처럼 가는 조각은 버림). 비탈이 끝나면 더 깎지 않아요."""
    up = layer_plan(z, m, k, step)
    if k == 0:
        return ()
    reg, out = layer_plan(z, m, k - 1, step), []
    for _ in range(20):
        reg = up.intersection(reg.buffer(BEV_DZ, 8)).simplify(0.01)
        miss = up.difference(reg).buffer(-0.03, join_style=2).buffer(0.08, join_style=2)
        if miss.is_empty or miss.area < 0.3:
            break
        out.append(miss)
    return tuple(out)


def layer_solid(z, m, k, step, z0, z1):
    """층 k = 층 전체 모양 기둥 − (층 맨 밑에서 앞 층 밖으로 45° 보다 더 내민 모서리 부분)"""
    s = K.prism(layer_plan(z, m, k, step), z0, z1)
    cut = None
    for i, miss in enumerate(layer_cuts(z, m, k, step)):
        c = K.prism(miss, z0 - 1.0, z0 + (i + 1) * BEV_DZ)
        cut = c if cut is None else cut + c
    return s if cut is None else s - cut


def stack_solid(z, m, step, top):
    """네 층을 차례로 쌓아 한 몸으로(층끼리 면을 맞대 붙임). 맨 앞 층 앞면 높이 = top"""
    s = None
    for k in range(SEC):
        z1 = top if k == SEC - 1 else (k + 1) * LT
        p = layer_solid(z, m, k, step, k * LT, z1)
        s = p if s is None else s + p
    return s


def gear1_solid():
    """뽑는 자세: 기어 뒷면(층 0)이 바닥(z 0), 팔이 위(20~27). 위 기어 = 층마다 +4.5°"""
    return stack_solid(Z1, M, DA, GT) + K.prism(arm_plan(), GT, Z_ARM1)


def gear2_solid():
    """아래 기어 = 층마다 −3°(위 기어와 반대 방향). 앞면은 위 기어보다 0.6 mm 낮아요."""
    return stack_solid(Z2, M, DB, GT2)


# ═════════════════ 조립 입체(뒤판 좌표) ═════════════════
def g1_asm(th1=TH_VIEW):
    return gear1_solid().rotate((0.0, 0.0, th1 + ROT)).translate((P1[0], P1[1], 0.0))


def g2_asm(th1=TH_VIEW):
    return gear2_solid().rotate((0.0, 0.0, th2_of(th1) + ROT)).translate((P2[0], P2[1], 0.0))


def sk_solid(x, y, z0, z1):
    return K.prism(Point(x, y).buffer(K.SKEWER_D / 2, 32), z0, z1)


def ring_solid(x, y, z0, t=RING_T):
    return K.prism(Point(x, y).buffer(K.RING_OD / 2, 48).difference(Point(x, y).buffer(K.RING_D / 2, 48)), z0, z0 + t)


def handle_pt(th1=TH_VIEW):
    a = math.radians(90.0 + th1 + ROT)
    return (P1[0] + ARM_L * math.cos(a), P1[1] + ARM_L * math.sin(a))


def handle_solid(th1=TH_VIEW):
    hx, hy = handle_pt(th1)
    return sk_solid(hx, hy, HANDLE_Z0, HANDLE_Z0 + HANDLE_LEN)


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="044-gear-top.stl", label=f"위 기어(이 {Z1}개, 네 층 계단) + 손잡이 팔(한 몸)", count=1, make=gear1_solid,
         pose="기어 뒷면(팔 반대쪽)을 바닥에 놓고 뽑아요. 층이 바뀌는 곳은 이 아래쪽이 45° 비탈로 깎여 있어서 받침(서포트)이 필요 없어요. 팔 끝 둥근 자리는 이와 이 사이 홈 위로 3 mm 쯤 허공에 걸쳐 쌓여요"),
    dict(file="044-gear-bottom.stl", label=f"아래 기어(이 {Z2}개, 반대 방향으로 어긋난 네 층 계단)", count=1, make=gear2_solid,
         pose="한쪽 면을 바닥에 놓고 뽑아요(위 기어와 같은 쪽이 뒤판 쪽). 층이 바뀌는 곳은 45° 비탈이라 받침(서포트)이 필요 없어요"),
]
SKEWERS = [
    dict(len=SK1_LEN, count=1, use="위 기어 축(뒤판 뒤로 2 mm 나오고, 앞에 얇은 고리 1개)", at=[H1]),
    dict(len=SK2_LEN, count=1, use="아래 기어 축(뒤판 뒤로 2 mm 나오고, 앞에 얇은 고리 1개)", at=[H2]),
    dict(len=HANDLE_LEN, count=1, use="손잡이(위 기어 팔 끝 구멍에 꽂음)", at=[]),
]
RINGS = {2: 2, 4: 0}
BUY = []

GUIDE = dict(
    principle=f"한 장짜리 평기어는 이가 물렸다 빠질 때마다 덜컹해요. 계단식 기어는 얇은 평기어 {SEC}장(이것을 층이라고 불러요)을 이 한 칸(이 하나가 차지하는 간격)의 {SEC}분의 1 씩만 어긋나게 겹쳐 한 몸으로 만든 거예요. "
              f"그래서 한 장의 이가 막 빠질 때 다른 장은 한창 물려 있어서, 늘 어느 한 장이 물리는 자리에 있어 부드럽게 돌아요. 힘도 {SEC}장이 나눠 받아요. "
              f"위 기어는 이가 {Z1}개, 아래 기어는 {Z2}개예요. 위 기어가 한 바퀴 돌면 아래 기어는 이 {Z1}개만큼 밀려 가요. 아래 기어는 이가 {Z2}개라서 한 바퀴를 다 못 돌고 {Z1} 대 {Z2} 만큼, 곧 약 0.67 바퀴만 반대로 돌아요. "
              f"두 기어는 층이 어긋나는 방향이 서로 반대여야, 위 기어의 첫째 층과 아래 기어의 첫째 층처럼 같은 번째 층끼리 서로 물려요. "
              f"(말 풀이: 피치원 = 두 기어가 서로 굴러 닿는 가상의 원, 모듈 = 이의 크기를 나타내는 수, 백래시 = 이 사이의 헐거운 틈, 평기어 = 이가 곧게 난 보통 톱니바퀴.)",
    steps=[
        f"꼬치를 {SK1_LEN} mm 1개, {SK2_LEN} mm 1개, {HANDLE_LEN} mm 1개로 잘라요. 자른 끝은 사포로 다듬어요.",
        f"뒤판 뒤에서 {H1} 구멍에 {SK1_LEN} mm 꼬치를, {H2} 구멍에 {SK2_LEN} mm 꼬치를 꼭 끼워요. 꼬치 뒤끝은 뒤판 뒷면에서 2 mm 나와요.",
        f"아래 기어(이 {Z2}개)를 {H2} 꼬치에 끼워요. 뽑을 때 바닥에 닿았던 면이 뒤판 쪽을 보게 해요. 뒤판에 닿을 때까지 밀어요. 가볍게 돌아야 해요.",
        f"위 기어(이 {Z1}개, 팔이 달린 것)를 {H1} 꼬치에 끼워요. 이것도 바닥에 닿았던 면이 뒤판 쪽이에요(뒤집으면 계단이 거꾸로라 안 맞아요). "
        f"네 층의 이가 모두 아래 기어의 이와 이 사이에 들어가게 살짝 돌려 가며 밀어요.",
        "두 꼬치 앞에 얇은 고리를 1개씩 밀어 넣어요. 기어가 빠지지 않게 해요. 고리와 기어 사이는 종이 몇 장 두께(0.5 mm 쯤) 떨어져 있어야 가볍게 돌아요.",
        f"{HANDLE_LEN} mm 꼬치를 위 기어 팔 끝 구멍에 앞에서 꽂아요. 꼬치 뒤끝이 아래 기어 앞면보다 조금 앞에 오게 해요.",
        "손잡이를 잡고 위 기어를 돌려요. 아래 기어가 반대로, 더 천천히 돌아요. 옆에서 보면 이가 계단처럼 층마다 조금씩 어긋나 있어요.",
    ],
    ask=[f"위 기어를 한 바퀴(이 {Z1}개가 지나가요) 돌리면 아래 기어는 이가 몇 개 지나가고 몇 바퀴 돌까요? 한 층만 있는 평기어와 비교하면 돌릴 때 손에 느껴지는 덜컹임이 어떻게 다를까요?",
         "기어를 뒤집어 끼우면 층의 계단 방향이 반대가 돼요. 그러면 왜 맞물리지 않을까요? 층을 두 장·여덟 장으로 하면 어떻게 달라질까요?"],
    simplify=[
        f"3D 모델은 가로축 둘이 위아래로 놓였고(축 사이 {MODEL_C:g} mm), 여기서는 뒤판에 수직인 꼬치 둘에 기어를 끼워요(24번 평기어와 같은 방식, 평기어 = 이가 곧은 보통 톱니바퀴). 위 {H1}, 아래 {H2}, 축 사이 {C_DIST:g} mm(5칸)로 맞췄어요. "
        f"이 개수 {Z1}개 대 {Z2}개, 속도 비 1 대 0.67, 층 4개는 그대로예요.",
        f"축 사이를 격자에 맞추려고 모듈(이의 크기)을 모델의 {MODEL_M:g} 에서 {M:g} 로 키웠어요(기어 지름 25% 커짐). 이끝이 너무 가늘면 출력이 안 되어서(모듈 {MODEL_M:g} 이면 이끝 0.9 mm) 이끝 두께 1.1 mm 이상으로 했어요.",
        f"모델의 층 폭은 {MODEL_SW:g} mm 예요. 출력에서는 층 하나를 {LT:g} mm 로 줄여(위 기어 두께 {GT:g} mm) 꼬치가 덜 길고 힘이 덜 걸리게 했어요. 층 사이의 얇은 틈(0.6 mm)은 없애고 한 몸으로 이었어요.",
        f"위 기어의 손잡이 팔이 아래 기어 앞면을 스치지 않게, 아래 기어는 맨 앞 층만 {GT2 - (SEC - 1) * LT:g} mm 로 {ARM_GAP:g} mm 낮췄어요(두께 {GT2:g} mm). 이가 물리는 폭은 거의 그대로예요.",
        f"층이 바뀌는 곳에서 이가 옆으로 {math.pi * M / SEC:.1f} mm 쯤 허공으로 튀어나오면 서포트 없이 뽑을 때 처져요. 그래서 층 맨 밑 1.5 mm 쯤은 튀어나온 이 모서리 아래쪽을 45° 비탈로 깎았어요(모델에는 없는 깎음). 깎은 곳은 재료가 없는 쪽이라 맞물려도 부딪히지 않아요.",
        f"층 어긋남은 모델과 같아요: 층마다 위 기어는 {DA:g}°, 아래 기어는 {-DB:g}° 씩(이 한 칸의 4분의 1, 서로 반대 방향) 이 두께는 기어마다 {BL} mm 씩 깎아 이 사이에 틈(백래시)을 줬어요.",
        f"3D 모델의 기어는 속이 꽉 찬 판이에요. 출력할 때 재료가 많이 들어서 바퀴살 {N_SPOKE}개와 창을 냈어요. 창은 네 층 모두 같은 자리에 뚫려 있어요.",
        "모델에는 손잡이가 없어요. 위 기어 앞에 한 몸인 손잡이 팔을 붙이고 거기에 꼬치 손잡이를 꽂아요. 모델의 끝 판·축받이 기둥·회전 화살표·이름표는 만들지 않았어요.",
        "모델은 기어가 축에 끼어 같이 돌지만, 여기서는 꼬치가 뒤판에 꼭 끼어 멈춰 있고 기어가 그 둘레를 돌아요(기어는 꼬치에서 한쪽 0.2 mm 헐거워요). 이 틈도 백래시 계산에 넣었어요.",
    ],
    note="두 기어 모두 뒷면을 바닥에 놓고 뽑아요. 층이 위로 올라갈수록 이가 옆으로 1.6 mm 쯤 어긋나서 허공에 뜨는데, 그 모서리 아래를 45° 비탈(비스듬한 면)로 깎아 두어서 서포트(공중에 뜬 곳을 받치는 임시 기둥) 없이도 뽑혀요. "
         "이가 가늘어서 프린터 설정에서 채움(속을 채우는 정도) 20% 이상, 벽(바깥 겉면을 쌓는 겹) 3겹 이상을 권해요. 두 기어는 같은 프린터·같은 설정으로 뽑아야 이가 잘 맞아요. "
         "위 기어는 네 층이 한쪽으로, 아래 기어는 반대쪽으로 어긋나 있으니 뒤판에 끼울 때 뽑은 자세 그대로(바닥에 닿았던 면이 뒤판 쪽) 끼워요. 위 기어의 팔은 아래 기어 앞면 위로 0.6 mm 떠서 돌아요. 팔 끝 둥근 자리 일부는 이와 이 사이 홈 위에 허공으로 걸쳐 쌓이니, 프린터의 식힘 바람(식힘 팬)을 켜서 재료를 빨리 굳혀 주면 처지지 않고 잘 뽑혀요.",
)

SIDE_LO = -16.0


# ═════════════════ 그림 ═════════════════
def _p1(th=TH_VIEW):
    """위 기어 맨 앞 층 앞모습, 뒤판 좌표"""
    return affinity.translate(affinity.rotate(plan_top(1), th + ROT, origin=(0, 0)), *P1)


def _p2(th=TH_VIEW):
    return affinity.translate(affinity.rotate(plan_top(2), th2_of(th) + ROT, origin=(0, 0)), *P2)


def _layer_outline(which, k, th=TH_VIEW):
    """층 k 이 모양의 바깥 윤곽선(뒤판 좌표)"""
    if which == 1:
        g = affinity.rotate(spur_outline(Z1, M, BL), th + k * DA + ROT, origin=(0, 0))
        return affinity.translate(g, *P1)
    g = affinity.rotate(spur_outline(Z2, M, BL), th2_of(th) + k * DB + ROT, origin=(0, 0))
    return affinity.translate(g, *P2)


def _arm(th=TH_VIEW):
    return affinity.translate(affinity.rotate(arm_plan(), th + ROT, origin=(0, 0)), *P1)


def _handle_c(th=TH_VIEW):
    hx, hy = handle_pt(th)
    return Point(hx, hy).buffer(K.SKEWER_D / 2, 32)


def _side(f, ox, oy, sc, which, label):
    """옆모습: 축 자리를 지나는 자름면(왼쪽 = 뒤판). 층 경계선과, 층마다 어긋나는 피치원 이의 자리(갈색 계단)"""
    f.at(ox, oy, sc)
    top1 = which == 1
    ra = SIDE_LO
    top = ARM_L + PAD_R + 8.0
    f.path(box(-BOARD_T, ra, 0, top), "#e8d3b0", "#9a7b4f", 1.2)
    f.printed(box(0, ra, TOP_OF[which], top), 0.9)
    for k in range(1, SEC):
        f.polyline([(k * LT, ra), (k * LT, top)], "#94a3b8", 0.6, dash="2 2")
    rp, step = (RP1, DA) if top1 else (RP2, DB)
    pitch = math.pi * M
    for j in range(-1, 3):                      # 피치원 이 한 줄이 층마다 옆으로 가는 자리(펼친 모양: 가로 = 두께, 세로 = 피치 호)
        pts = []
        for k in range(SEC):
            y = rp * math.radians(k * step) + j * pitch + 3.0
            pts += [(k * LT, y), ((k + 1) * LT, y)]
        pts = [(x, y) for x, y in pts]
        if all(ra < y < top for _, y in pts):
            f.polyline(pts, "#7c2d12", 1.4)
    if top1:
        f.printed(box(GT, -ARM_W / 2, Z_ARM1, ARM_L + PAD_R), 1.0, "hp2", 1.0)
        sz, rg = SK1_Z, Z_RING1
        f.path(box(HANDLE_Z0, ARM_L - K.SKEWER_D / 2, HANDLE_Z0 + HANDLE_LEN, ARM_L + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    else:
        sz, rg = SK2_Z, Z_RING2
    f.path(box(sz[0], -K.SKEWER_D / 2, sz[1], K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    f.printed(box(rg[0], -K.RING_OD / 2, rg[1], K.RING_OD / 2), 1.0, sw=0.9)
    f.text(-BOARD_T / 2, ra - 4.5, "뒤판 6", "s")
    f.text(TOP_OF[which] / 2 + 3, ra - 4.5, f"기어 {TOP_OF[which]:g}", "s")
    f.text(TOP_OF[which] / 2 + 3, ra - 9.0, f"(층 {SEC}장, 한 장 {LT:g}, 맨 앞 층 {TOP_OF[which] - (SEC - 1) * LT:g})" if which == 2 else f"(층 {SEC}장, 한 장 {LT:g})", "s")
    f.text(rg[1] + 2.0, -K.RING_OD / 2 - 3.5, "고리 2", "s", "start")
    f.text(sz[1] + 2.0, -1.0, f"꼬치 {SK1_LEN if top1 else SK2_LEN} mm", "s", "start")
    if top1:
        f.text(Z_ARM1 + 2.0, ARM_L + PAD_R + 1.5, f"팔 {ARM_T:g}", "s", "start")
        f.text(HANDLE_Z0 + HANDLE_LEN + 2.0, ARM_L - 1.0, f"손잡이 꼬치 {HANDLE_LEN} mm", "s", "start")
    f.text(-BOARD_T, top + 5.0, label, "t", "start")


def draw_assembly():
    f = K.Fig(1020, 1100)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습(구멍판)", "h", "start", px=True)
    sc = 4.0
    ox, oy = 360, 74 + 160 * sc
    f.at(ox, oy, sc)
    f.board(cols=("F", "P"), rows=(2, 14))
    f.printed(_p2(), 0.92)
    f.printed(_p1(), 0.92)
    for k in range(SEC - 1):                  # 뒤쪽 층의 이 윤곽(계단처럼 어긋난 자리)
        f.path(_layer_outline(1, k), "none", LAYER_COL[k], 0.9, 1.0)
        f.path(_layer_outline(2, k), "none", LAYER_COL[k], 0.9, 1.0)
    f.path(Point(*P1).buffer(RP1, 128), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.path(Point(*P2).buffer(RP2, 128), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.printed(_arm(), 1.0, "hp2", 1.0)
    f.path(_handle_c(), "#c8a165", "#6b4f2a", 1.0)
    f.skewer_end(P1[0], P1[1], H1, dy=-9.5)
    f.skewer_end(P2[0], P2[1], H2, dy=-9.5)
    f.arc_arrow(P1[0], P1[1], RA1 + 4.5, 150, 220)
    f.arc_arrow(P2[0], P2[1], RA2 + 4.5, 230, 160)
    f.text(P1[0] - 28, P1[1] + 34, f"위 기어 이 {Z1}개(반시계)", "t")
    f.text(P2[0] + 30, P2[1] - 34, f"아래 기어 이 {Z2}개(시계)", "t")
    hx, hy = handle_pt()
    f.label(hx, hy, hx + 14, hy + 20, "손잡이 꼬치", "start")
    f.dimension(P1[0] + 41, P1[1], P2[0] + 41, P2[1], "축 사이", (0, 0))
    f.text(P1[0] + 41, (P1[1] + P2[1]) / 2 - 7, f"{C_DIST:g} mm", "s")
    base = oy - 18 * sc + 44
    f.text(20, base, "주황 빗금 = 출력 부품(맨 앞 층), 얇은 색 선 = 뒤쪽 세 층의 이 윤곽(층마다 조금씩 어긋나요), 갈색 원 = 꼬치 끝, 주황 점선 = 기어가 맞닿아 구르는 원(피치원), 파란 글자 = 꽂는 구멍 이름.", "s", "start", px=True)
    f.text(20, base + 18, f"꼬치: {H1} 에 {SK1_LEN} mm, {H2} 에 {SK2_LEN} mm, 손잡이 {HANDLE_LEN} mm. 얇은 고리 2개. 층마다 위 기어는 {DA:g}°, 아래 기어는 {-DB:g}° 씩 서로 반대로(이 한 칸의 4분의 1) 어긋나요.", "s", "start", px=True)
    f.text(20, base + 36, f"이 개수가 {Z1}개 대 {Z2}개라서 위 기어가 한 바퀴 돌 때 아래 기어는 {Z1 / Z2:.2f} 바퀴, 서로 반대로 돌아요.", "s", "start", px=True)
    top = base + 76
    f.text(20, top, "옆모습: 축 자리를 지나는 자름면 (왼쪽이 뒤판, 숫자는 두께 mm, 갈색 계단 = 피치원에서 이 한 줄이 층마다 옆으로 가는 자리)", "h", "start", px=True)
    sv = 4.3
    oy_s = top + 36 + sv * (ARM_L + PAD_R + 8 + 6)
    _side(f, 60 + sv * BOARD_T, oy_s, sv, 1, "위 기어 + 팔")
    _side(f, 560 + sv * BOARD_T, oy_s, sv, 2, "아래 기어")
    f.h = oy_s + sv * (-SIDE_LO + 12)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1020, 820)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 2개와 꼬치 자르기 표", "h", "start", px=True)
    s1 = 3.4
    f.at(235, 205, s1)
    f.text(235, 62, f"위 기어 + 손잡이 팔 1개 (이 {Z1}개)", "t", px=True)
    f.printed(plan_top(1), 0.95)
    f.printed(arm_plan(), 1.0, "hp2", 1.0)
    f.path(Point(0, 0).buffer(RP1, 128), "none", "#c2410c", 0.6, 1.0, dash="2 2")
    f.dimension(-RA1, -RA1 - 6, RA1, -RA1 - 6, f"이끝 지름 {2 * RA1:.0f}", (0, 14))
    f.label(0, ARM_L, 20, ARM_L + 14, f"손잡이 꼬치 구멍 지름 {K.FIT_D:g}(축에서 {ARM_L:g})", "start")
    f.label(-HUB_R * 0.5, 0, -RA1 - 2, 8, f"꼬치 구멍 지름 {K.TURN_D:g}", "end")
    f.label(RF1 * 0.8, -RF1 * 0.4, RA1 + 5, -RA1 * 0.7, f"바퀴살 창(살 {SPOKE_W:g})", "start")
    f.text(235, 205 + s1 * RA1 + 62, f"기어 두께 {GT:g}(층 {SEC}장, 한 장 {LT:g}) + 팔 {ARM_T:g}. 이 크기(모듈) {M:g}", "s", px=True)
    f.at(745, 215, 2.6)
    f.text(745, 62, f"아래 기어 1개 (이 {Z2}개)", "t", px=True)
    f.printed(plan_top(2), 0.95)
    f.path(Point(0, 0).buffer(RP2, 128), "none", "#c2410c", 0.6, 1.0, dash="2 2")
    f.dimension(-RA2, -RA2 - 6, RA2, -RA2 - 6, f"이끝 지름 {2 * RA2:.0f}", (0, 14))
    f.label(-HUB_R * 0.5, 0, -RA2 - 2, 12, f"꼬치 구멍 지름 {K.TURN_D:g}", "end")
    f.text(745, 215 + 2.6 * RA2 + 62, f"기어 두께 {GT2:g}(층 {SEC}장, 맨 앞 층만 {GT2 - (SEC - 1) * LT:g}). 이 크기(모듈) {M:g}", "s", px=True)
    # 층마다 어긋난 이 확대(위 기어)
    f.at(200, 640, 14.0)
    f.text(200, 420, f"층마다 어긋난 이 (위 기어, 뒤판 쪽 층 0 부터 맨 앞 층 3 까지)", "t", px=True)
    win = box(-9, -7, 9, 7)
    for k in range(SEC):
        g = affinity.translate(affinity.rotate(spur_outline(Z1, M, BL), k * DA, origin=(0, 0)), -RP1, 0.0)
        cut = LineString(list(g.exterior.coords)).intersection(win)
        for seg in (list(cut.geoms) if hasattr(cut, "geoms") else [cut]):
            if len(seg.coords) > 1:
                f.polyline(list(seg.coords), LAYER_COL[k], 1.6)
    f.polyline([(-RP1 + RP1 * math.cos(a / 400.0), RP1 * math.sin(a / 400.0)) for a in range(-100, 101)], "#c2410c", 0.8, dash="2 2")
    f.text(200, 640 + 14 * 7 + 22, f"층마다 이가 {DA:g}°(피치원에서 {math.pi * M / SEC:.2f} mm) 씩 어긋나요 = 이 한 칸의 4분의 1", "s", px=True)
    for k in range(SEC):
        f.text(60 + 78 * k, 640 + 14 * 7 + 46, f"층 {k}", "s", "start", px=True, color=LAYER_COL[k])
    # 표
    x0, y0 = 450, 430
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 28 + 36 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개" + (f"  : {', '.join(sk['at'])}" if sk["at"] else "  (팔 끝 구멍)"), "t", "start", px=True)
        f.text(x0 + 8, yy + 17, sk["use"], "s", "start", px=True)
    yy = y0 + 28 + 36 * len(SKEWERS) + 6
    f.text(x0, yy, f"멈춤 고리(공용) 얇은 것 2 mm: {RINGS[2]}개(꼬치마다 1개)", "t", "start", px=True)
    f.text(x0, yy + 22, f"두꺼운 것(4 mm) {RINGS[4]}개. 더 살 것: 없음(고무줄·끈 안 써요).", "t", "start", px=True)
    f.text(x0, yy + 44, f"모두 256 mm 출력판 안에 들어가요(가장 큰 것 지름 {2 * RA2:.0f} mm).", "s", "start", px=True)
    f.text(x0, yy + 66, "두 기어 모두 같은 쪽(바닥에 닿았던 면)이 뒤판 쪽이에요.", "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    p1, p2, arm, hc = _p1(), _p2(), _arm(), _handle_c()
    ringa = Point(*P1).buffer(K.RING_OD / 2 - 0.2, 48)
    ringb = Point(*P2).buffer(K.RING_OD / 2 - 0.2, 48)
    ax = [("뒤판", BOARD_T, "board")]
    steps = [
        dict(cap=f"{H1} 구멍에 꼬치 {SK1_LEN} mm, {H2} 구멍에 꼬치 {SK2_LEN} mm 를 뒤에서 꽂아요. 뒤끝은 뒤판 뒷면에서 2 mm 나와요.",
             sk=[H1, H2], stack=ax + [(f"앞으로 {SK1_Z[1]:g} / {SK2_Z[1]:g}", 17, "gap")], stack_title="꼬치 옆모습"),
        dict(cap=f"아래 기어를 {H2} 꼬치에 끼워요. 뒤판에 닿게 밀어요.",
             new=[p2], sk_old=[H1, H2],
             stack=ax + [(f"아래 기어 {GT2:g}", GT2, "new")], stack_title="아래 기어 옆모습"),
        dict(cap=f"위 기어를 {H1} 꼬치에 끼워요(바닥에 닿았던 면이 뒤판 쪽). 네 층의 이가 모두 아래 기어의 이와 이 사이에 들어가게 살짝 돌려 가며 밀어요.",
             new=[p1, arm], old=[p2], sk_old=[H1, H2],
             stack=ax + [(f"위 기어 {GT:g}", GT, "new"), (f"팔 {ARM_T:g}", ARM_T, "new")], stack_title="위 기어 옆모습"),
        dict(cap="두 꼬치 앞에 얇은 고리(2 mm)를 1개씩 끼워요. 기어와 종이 몇 장 두께(0.5 mm)만큼 띄워요.",
             new=[ringa, ringb], old=[p1, arm, p2], sk_old=[H1, H2],
             stack=ax + [(f"기어 {GT2:g}", GT2, "old"), ("", 0.5, "gap"), ("고리 2", RING_T, "new")], stack_title="아래 기어 쪽 옆모습"),
        dict(cap=f"위 기어 팔 끝 구멍에 꼬치 {HANDLE_LEN} mm 를 앞에서 꽂아 손잡이로 써요.",
             new=[hc.buffer(0.4)], old=[p1, arm, p2, ringa, ringb], sk_old=[H1, H2],
             stack=[("기어+팔", Z_ARM1, "old"), (f"손잡이 꼬치 앞으로 {HANDLE_LEN - ARM_T + 0.5:g}", HANDLE_LEN - ARM_T + 0.5, "new")], stack_title="손잡이 꼬치 옆모습", rod=False),
        dict(cap="손잡이를 잡고 위 기어를 돌려요. 아래 기어가 반대로, 더 천천히 돌아요.",
             old=[p1, arm, p2, ringa, ringb, hc], sk_old=[H1, H2],
             spin=[(P1[0], P1[1], RA1 + 4.5, 150, 220), (P2[0], P2[1], RA2 + 4.5, 230, 160)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("F", "P"), rows=(2, 14), turn=0, per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 끼우는 부품(맨 앞 층 모양), 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def vol(m):
    return float(m.volume())


def _poly_of(cs):
    """manifold 단면(slice) → shapely(겹구멍은 짝홀 규칙)"""
    g = None
    for ring in cs.to_polygons():
        p = Polygon([(float(x), float(y)) for x, y in ring])
        g = p if g is None else g.symmetric_difference(p)
    return g


def _patches(th, k, buf=0.25):
    """층 k 에서 이가 닿는 자리(이 사이 틈이 buf 이내인 곳)의 가운데 점들(기어 쪽 좌표)"""
    g1, g2 = _gears_at(th, C_DIST, k)
    inter = g1.buffer(buf).intersection(g2)
    if inter.is_empty:
        return []
    geoms = list(inter.geoms) if hasattr(inter, "geoms") else [inter]
    return [(q.centroid.x, q.centroid.y) for q in geoms if q.area > 1e-4]


def check():
    rows = []
    names = [K.name_of(*P1), K.name_of(*P2)]
    rows.append(K.row("축 자리가 뒤판 구멍 위", names == [H1, H2] and abs(P1[0] - P2[0]) < 1e-9, f"{H1}({P1[0]:g}, {P1[1]:g}), {H2}({P2[0]:g}, {P2[1]:g})"))
    rows.append(K.row("축 사이 거리 = 모듈 곱하기 잇수 합의 절반 = 구멍 5칸, 이 개수 20개 대 30개", abs(M * (Z1 + Z2) / 2 - C_DIST) < 1e-9 and abs(C_DIST - 50.0) < 1e-9 and (Z1, Z2) == (MODEL_ZA, MODEL_ZB) and abs(RP1 + RP2 - C_DIST) < 1e-9,
                      f"{M:g} 곱하기 {Z1 + Z2} 의 절반 = {M * (Z1 + Z2) / 2:g} mm = 피치 반지름 {RP1:g} + {RP2:g} (3D 모델은 축 사이 {MODEL_C:g} mm, 모듈 {MODEL_M:g} 였고 여기서는 모듈 {M:g})"))
    # 1 층 수·층 어긋남
    pitch_arc1, pitch_arc2 = RP1 * math.radians(DA), RP2 * math.radians(-DB)
    rows.append(K.row("층 4개, 층마다 이 한 칸의 4분의 1 어긋남(위 기어 4.5°, 아래 기어 3° 씩, 서로 반대 방향)",
                      SEC == MODEL_SEC == 4 and abs(DA - 4.5) < 1e-9 and abs(DB + 3.0) < 1e-9 and DA * DB < 0 and abs(DA * SEC - STEP1) < 1e-9 and abs(-DB * SEC - STEP2) < 1e-9 and abs(pitch_arc1 - pitch_arc2) < 1e-9,
                      f"층 {SEC}개, 한 층 {LT:g} mm, 합쳐 위 기어 두께 {GT:g} mm(아래 기어는 맨 앞 층을 {ARM_GAP:g} mm 낮춘 {GT2:g} mm). 위 기어는 층마다 {DA:g}°(이 한 칸 {STEP1:g}°의 4분의 1), 아래 기어는 반대로 {-DB:g}°(이 한 칸 {STEP2:g}°의 4분의 1). 피치원에서 둘 다 {pitch_arc1:.2f} mm 씩 옆으로 어긋남(이 한 칸 {math.pi * M:.2f} mm 의 4분의 1)"))
    # 2 실제 입체의 층 단면이 이론대로
    sg1, sg2 = gear1_solid(), gear2_solid()
    worst_iou, detail = 1.0, ""
    for k in range(SEC):
        zc = (k + 0.5) * LT
        for sol, which in ((sg1, 1), (sg2, 2)):
            got = _poly_of(sol.slice(zc))
            exp = layer_plan(Z1, M, k, DA) if which == 1 else layer_plan(Z2, M, k, DB)
            iou = got.intersection(exp).area / got.union(exp).area
            if iou < worst_iou:
                worst_iou, detail = iou, f"층 {k} {'위' if which == 1 else '아래'} 기어"
    rows.append(K.row("입체를 층마다 잘라 본 단면이 계산으로 그린 단면(돌려 쌓은 평기어)과 99% 이상 같음", worst_iou > 0.99, f"가장 낮은 겹침 비율 {worst_iou:.4f} ({detail}), 층 {SEC}개, 기어 2개"))
    # 3 층마다 한 바퀴 내내 겹치지 않고 물림
    n = Z1 * 8
    ov, gmin = 0.0, 9e9
    for k in range(SEC):
        for i in range(n):
            th = 360.0 * (i + 0.37) / n
            g1, g2 = _gears_at(th, C_DIST, k)
            ov = max(ov, g1.intersection(g2).area)
            gmin = min(gmin, g1.distance(g2))
    rows.append(K.row(f"층 {SEC}개 모두 위 기어 한 바퀴({n} 자세) 내내 두 기어 단면이 겹치지 않고 물림", ov < 1e-6, f"겹친 넓이 최대 {ov:.6f} 제곱 mm, 가장 가까운 거리 {gmin:.3f} mm (층 {SEC}개, 각 {n} 자세)"))
    # 4 백래시(층마다)
    ths = [STEP1 * j / 8 + 0.31 for j in range(8)]
    arcs, ok = [], True
    for k in range(SEC):
        for th in ths:
            fr = free_arc(th, C_DIST, k)
            if fr is None:
                ok = False
            else:
                arcs.append((fr[1] - fr[0]) * math.pi / 180 * RP2 / 2)
    rows.append(K.row("층마다 백래시(피치원에서 한쪽) 0.15~0.25 mm", ok and 0.15 <= min(arcs) and max(arcs) <= 0.25,
                      f"{min(arcs):.3f}~{max(arcs):.3f} mm (이 두께를 기어마다 {BL} mm 깎음, 층 {SEC}개, 이 한 칸 8 자세)" if ok else "겹침"))
    # 5 축이 0.4 mm 놀아도 안 겹침
    worst, bl_min = 0.0, 9e9
    for dc in (C_DIST - 2 * PLAY, C_DIST + 2 * PLAY):
        for k in range(SEC):
            for th in ths:
                g1, g2 = _gears_at(th, dc, k)
                worst = max(worst, g1.intersection(g2).area)
                fr = free_arc(th, dc, k)
                bl_min = min(bl_min, (fr[1] - fr[0]) * math.pi / 180 * RP2 / 2) if fr is not None else -1.0
    rows.append(K.row("꼬치 둘레 헐거움(한쪽 0.2) 때문에 축 사이가 0.4 mm 줄거나 늘어도 층마다 안 겹침", worst < 1e-6 and bl_min > 0.0,
                      f"축 사이 {C_DIST - 2 * PLAY:.1f} / {C_DIST + 2 * PLAY:.1f} mm 에서 겹침 {worst:.6f} 제곱 mm, 가장 좁을 때 노는 거리 {bl_min:.3f} mm (층 {SEC}개)"))
    # 6 속도 비(층마다 맞물린 채 측정)
    slopes = []
    for k in range(SEC):
        thl = [0.4 * j for j in range(16)]
        cs = []
        for th in thl:
            fr = free_arc(th, C_DIST, k)
            cs.append(th2_of(th) + k * DB + (fr[0] + fr[1]) / 2 if fr else float("nan"))
        slopes.append((cs[-1] - cs[0]) / (thl[-1] - thl[0]))
    rows.append(K.row("속도 비 = 이 개수 비 20 대 30(1 대 0.67), 방향 반대, 네 층 모두 같음", all(abs(s + Z1 / Z2) < 0.004 for s in slopes) and abs(RP1 / RP2 - Z1 / Z2) < 1e-9,
                      f"맞물린 채 측정한 (아래 기어가 도는 각) 나누기 (위 기어가 도는 각), 마이너스는 반대 방향 = " + ", ".join(f"{s:.4f}" for s in slopes) + f" (이 개수 비 {-Z1 / Z2:.4f}), 위 기어가 아래 기어보다 {Z2 / Z1:.2f} 배 빨리 돌아요"))
    # 7 늘 어느 한 장이 물리는 자리 — 닿는 자리가 피치점에서 가장 멀어지는 순간을 한 장일 때와 네 장일 때 견줌
    pp = (RP1, 0.0)
    worst1, worst4 = 0.0, 0.0
    nth = 36
    for j in range(nth):
        th = STEP1 * (j + 0.2) / nth
        dists = []
        for k in range(SEC):
            pts = _patches(th, k)
            dists.append(min((math.hypot(x - pp[0], y - pp[1]) for x, y in pts), default=99.0))
        worst1 = max(worst1, dists[0])
        worst4 = max(worst4, min(dists))
    rows.append(K.row("늘 어느 한 장은 피치점 가까이서 물림: 닿는 자리가 피치점에서 가장 먼 순간이 한 장일 때보다 네 장일 때 훨씬 가까움",
                      worst4 < 0.6 * worst1 and worst4 < 4.0,
                      f"이 한 칸({STEP1:g}°)을 {nth}자세로 돌려 잼: 한 장만 있으면 피치점에서 최대 {worst1:.1f} mm, 네 장 중 가장 가까운 장은 최대 {worst4:.1f} mm"))
    # 8 이 모양
    tip1 = K.CM.tip_thickness(Z1, M, s=math.pi * M / 2 - BL)
    tip2 = K.CM.tip_thickness(Z2, M, s=math.pi * M / 2 - BL)
    rows.append(K.row("이끝 두께 0.8 mm 이상, 이뿌리 두께(이의 아래 쪽 굵기)", min(tip1, tip2) >= 0.8 and math.pi * M / 2 - BL >= 2.5,
                      f"이끝 {tip1:.2f}(위)·{tip2:.2f}(아래) mm, 피치원 이 두께 {math.pi * M / 2 - BL:.2f} mm, 이 높이 {M * 2.25:.2f} mm, 이뿌리 반지름 {RF1:g}/{RF2:g}"))
    # 9 살 두께
    def wall_of(rf, z, step):
        g = layer_plan(z, M, 0, step)
        hs = [Polygon(r) for p in K.D.polys(g) for r in p.interiors]
        d = 1e9
        circle = Point(0, 0).buffer(rf, 256)
        for i, h in enumerate(hs):
            d = min(d, circle.exterior.distance(h.exterior))
            for j, q in enumerate(hs):
                if i != j:
                    d = min(d, h.exterior.distance(q.exterior))
        return d
    w1, w2 = wall_of(RF1, Z1, DA), wall_of(RF2, Z2, DB)
    pad_wall = PAD_R - K.FIT_D / 2
    mw = min(K.min_wall(layer_plan(Z1, M, 0, DA)), K.min_wall(layer_plan(Z2, M, 0, DB)))
    rows.append(K.row("살 두께 2 mm 이상(이뿌리 둘레 테·바퀴살·가운데 통·손잡이 구멍 둘레)", min(w1, w2, pad_wall) >= K.MIN_WALL and RIM_W >= K.MIN_WALL and len(K.D.polys(arm_plan())) == 1 and mw >= K.MIN_WALL - 1e-6,
                      f"위 기어 {w1:.2f}, 아래 기어 {w2:.2f} mm, 팔 끝 {pad_wall:.2f} mm, 최소 {mw:.2f} mm"))
    # 10 받침 없이 뽑힘: 실제 입체를 출력 한 층(0.2 mm)마다 잘라, 위 층이 아래 층 밖으로 얼마나 내미는지 잼
    mx, minsup, who = 0.0, 1.0, ""
    for sol, nm in ((sg1, "위"), (sg2, "아래")):
        zs = [0.1 + BEV_DZ * i for i in range(int(round(TOP_OF[1 if nm == "위" else 2] / BEV_DZ)))]
        prev = _poly_of(sol.slice(zs[0]))
        for z_ in zs[1:]:
            cur = _poly_of(sol.slice(z_))
            d = 0.0
            for p_ in K.D.polys(cur.difference(prev)):
                for x, y in p_.exterior.coords:
                    d = max(d, Point(x, y).distance(prev))
            frac = cur.intersection(prev).area / cur.area
            if d > mx:
                mx = d
            if frac < minsup:
                minsup, who = frac, f"{nm} 기어 높이 {z_:.1f}"
            prev = cur
    raw1 = max(hang_of(layer_plan(Z1, M, k, DA), layer_plan(Z1, M, k - 1, DA)) for k in range(1, SEC))
    rows.append(K.row("받침(서포트) 없이 뽑힘: 층이 바뀌는 곳은 45° 비탈로 깎아, 출력할 때 쌓는 한 겹(0.2 mm)마다 아래 층 밖으로 0.25 mm 넘게 내밀지 않음",
                      mx <= 0.25 and minsup >= 0.9,
                      f"기어를 0.2 mm 높이마다 잘라 잼: 한 겹 올라갈 때 가장 많이 내민 거리 {mx:.2f} mm(45° 는 0.20), 아래 층 위에 얹힌 넓이 가장 낮은 곳 {minsup * 100:.0f}% ({who}). "
                      f"비탈이 없으면 층마다 이가 {raw1:.2f} mm 허공으로 튀어나와요(층 어긋남 {pitch_arc1:.2f} mm)"))
    # 팔은 맨 앞 층 위에 얹혀 뽑힘
    top1 = layer_plan(Z1, M, SEC - 1, DA)
    arm_free = arm_plan().difference(top1)
    arm_fr = 1.0 - arm_free.area / arm_plan().area
    arm_d = 0.0
    for p_ in K.D.polys(arm_free):
        for x, y in p_.exterior.coords:
            arm_d = max(arm_d, Point(x, y).distance(top1))
    rows.append(K.row("손잡이 팔은 기어 맨 앞 층 위에 얹혀 뽑힘(받침 없이): 팔 넓이의 90% 이상이 기어 위, 허공에 뜬 곳은 이 사이 틈 건너기(3.5 mm 이내)",
                      arm_fr >= 0.9 and arm_d <= 3.5,
                      f"팔 넓이의 {arm_fr * 100:.0f}% 가 기어 맨 앞 층(바퀴살·테·이) 위, 허공에 뜬 곳은 가장 멀어야 {arm_d:.1f} mm"))
    # 실제 입체로도 맞물림 확인(비탈 구간 포함)
    s_ov, s_n = 0.0, 0
    zs_chk = (0.5, 2.5, 5.4, 6.3, 7.6, 10.9, 11.5, 12.8, 16.0, 16.9, 18.6)
    for z_ in zs_chk:
        k = min(int(z_ // LT), SEC - 1)
        p1_, p2_ = _poly_of(sg1.slice(z_)), _poly_of(sg2.slice(z_))
        for i in range(24):
            th = 360.0 * (i + 0.37) / 24
            g1 = affinity.rotate(p1_, th, origin=(0, 0))
            g2 = affinity.translate(affinity.rotate(p2_, th2_of(th), origin=(0, 0)), C_DIST, 0.0)
            s_ov = max(s_ov, g1.intersection(g2).area)
            s_n += 1
    rows.append(K.row("실제 입체를 여러 높이(비탈 구간 포함)에서 잘라 맞물려 봐도 겹치지 않음", s_ov < 1e-6,
                      f"높이 {len(zs_chk)}곳에서 위 기어 한 바퀴 24자세 = {s_n}번, 겹친 넓이 최대 {s_ov:.6f} 제곱 mm"))
    # 11 손잡이
    reach = ARM_L + K.SKEWER_D / 2
    clear = C_DIST - RA2 - reach
    rows.append(K.row("손잡이 꼬치 구멍이 축에서 18 mm 이상, 팔은 기어·고리보다 앞", ARM_L >= 18 and Z_RING1[0] >= Z_ARM1 + 0.3 and HANDLE_Z0 + HANDLE_LEN <= 60 and ARM_T >= 5 and HANDLE_Z0 >= GT2 + 0.3 and GT - GT2 >= 0.5,
                      f"축에서 {ARM_L:g} mm, 팔은 뒤판 앞면에서 앞으로 {GT:g}~{Z_ARM1:g} mm(기어 0~{GT:g} 앞), 손잡이 꼬치 앞끝은 앞으로 {HANDLE_Z0 + HANDLE_LEN:g} mm"))
    hok = all(vol(handle_solid(t) ^ g2_asm(t)) < 0.5 and vol(g1_asm(t) ^ g2_asm(t)) < 0.5 and vol(handle_solid(t) ^ ring_solid(*P2, Z_RING2[0])) < 0.5 and vol(g1_asm(t) ^ ring_solid(*P2, Z_RING2[0])) < 0.5
              for t in (0, 45, 90, 135, 180, 225, 270, 315))
    rows.append(K.row("손잡이 꼬치·팔이 한 바퀴 돌아도 아래 기어·고리에 안 닿음", hok,
                      f"손잡이는 아래 기어 앞면({GT2:g} mm)보다 {HANDLE_Z0 - GT2:.1f} mm 앞에서 시작, 손잡이 돌림 반지름 {reach:.1f} mm, 아래 기어 이끝까지 {C_DIST - RA2:.1f} mm(손잡이와 팔이 그 위를 지나가요), 팔 밑면은 아래 기어 앞면보다 {GT - GT2:.1f} mm 앞"))
    rows.append(K.row("기어가 뒤판 안(가로·세로)·바닥판 위", P2[0] - RA2 > K.BOARD_X[0] + 5 and P2[0] + RA2 < K.BOARD_X[1] - 5 and P1[1] + RA1 < K.BOARD_Y[1] - 5 and P2[1] - RA2 > K.BASE_TOP + 5,
                      f"가로 {P2[0] - RA2:g} ~ {P2[0] + RA2:g}, 세로 {P2[1] - RA2:g} ~ {P1[1] + RA1:g}(바닥판 윗면 {K.BASE_TOP:g})"))
    # 12 층·꼬치
    lens_ok = all(s["len"] % 5 == 0 for s in SKEWERS)
    f1, f2 = SK1_Z[1], SK2_Z[1]
    rows.append(K.row("꼬치 길이(5 mm 단위)·고리 앞 여유·외팔 40 mm 이내", lens_ok and f1 - Z_RING1[1] >= 1.0 and f2 - Z_RING2[1] >= 1.0 and max(f1, f2) <= 40,
                      f"{SK1_LEN} mm: 앞끝 앞으로 {f1:g}(고리 {Z_RING1[0]}~{Z_RING1[1]} 보다 {f1 - Z_RING1[1]:.1f} 더 나옴), {SK2_LEN} mm: 앞끝 앞으로 {f2:g}(고리 {Z_RING2[0]}~{Z_RING2[1]} 보다 {f2 - Z_RING2[1]:.1f} 더 나옴), 손잡이 {HANDLE_LEN} mm"))
    gaps = {"위 기어 팔과 고리": Z_RING1[0] - Z_ARM1, "아래 기어와 고리": Z_RING2[0] - GT2, "팔과 아래 기어 앞면": GT - GT2}
    rows.append(K.row("고리와 기어·팔 사이 0.3 mm 이상(안 붙어 가볍게 돎)", min(gaps.values()) >= 0.3, ", ".join(f"{k} {v:.1f}" for k, v in gaps.items()) + " mm"))
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05 and abs(PLAY - 0.2) < 1e-9, f"도는 구멍 지름 {K.TURN_D}, 꼭 끼는 구멍 지름 {K.FIT_D}, 꼬치 지름 {K.SKEWER_D}, 한쪽 여유 {PLAY:.2f}"))
    # 13 입체 겹침(여러 자세)
    def bx(x0, x1, y0, y1, z0, z1):
        return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))
    stat = dict(
        board=bx(-115, 115, 3, 173, -BOARD_T, 0), base=bx(-120, 120, 0, K.BASE_TOP, -48, 48),
        위꼬치=sk_solid(*P1, *SK1_Z), 아래꼬치=sk_solid(*P2, *SK2_Z),
        위고리=ring_solid(*P1, Z_RING1[0]), 아래고리=ring_solid(*P2, Z_RING2[0]),
    )
    worst_v, where = 0.0, ""
    for k in range(8):
        th = 45.0 * k + 5.0
        mov = {"위 기어": g1_asm(th) + handle_solid(th), "아래 기어": g2_asm(th)}
        for a, ma in mov.items():
            for b, mb in list(stat.items()) + [(kk, vv) for kk, vv in mov.items() if kk != a]:
                if a == "위 기어" and b == "위꼬치":
                    continue
                v = vol(ma ^ mb)
                if v > worst_v:
                    worst_v, where = v, f"{a}와 {b} {th:g}°"
    rows.append(K.row("부품 겹침 0 (8자세, 꼬치·고리·손잡이·뒤판 포함, 네 층 맞물림 포함)", worst_v < 0.5, f"가장 큰 겹침 {worst_v:.3f} 세제곱 mm {where}".rstrip()))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    th = TH_VIEW
    return dict(
        turn=0,
        view=dict(az=-24, el=16, zoom=1.0),
        steps=[
            dict(text=f"무대는 세워서 써요. 뒤판이 앞을 보고 바닥판이 아래에 깔려 있어요. 꼬치를 표대로 잘라요: {SK1_LEN} mm, {SK2_LEN} mm, {HANDLE_LEN} mm 각각 1개예요.", add=[]),
            dict(text=f"{H1} 구멍에 {SK1_LEN} mm 꼬치를, {H2} 구멍에 {SK2_LEN} mm 꼬치를 뒤에서 꽂아요. 뒤끝이 뒤판 뒷면에서 2 mm 쯤 나오게 꾹 눌러요.",
                 add=[dict(kind="skewer", len=SK1_LEN, at=H1, solid=sk_solid(*P1, *SK1_Z)),
                      dict(kind="skewer", len=SK2_LEN, at=H2, solid=sk_solid(*P2, *SK2_Z))]),
            dict(text=f"아래 기어를 {H2} 꼬치에 끼워요. 뽑을 때 바닥에 닿았던 면이 뒤판 쪽이에요. 뒤판에 닿을 때까지 밀어요. 가볍게 돌아야 해요.",
                 add=[dict(kind="print", file="044-gear-bottom.stl", solid=g2_asm(th))]),
            dict(text=f"위 기어를 {H1} 꼬치에 끼워요. 이것도 바닥에 닿았던 면이 뒤판 쪽이에요(뒤집으면 계단이 거꾸로라 안 맞아요). 네 층의 이가 모두 아래 기어의 이와 이 사이에 들어가게 살짝 돌려 가며 밀어요. 팔이 앞으로 와요.",
                 add=[dict(kind="print", file="044-gear-top.stl", solid=g1_asm(th))]),
            dict(text="두 꼬치 앞에 얇은 고리(2 mm)를 1개씩 밀어 넣어요. 기어와 종이 몇 장 두께(0.5 mm)만큼 띄워 기어가 가볍게 돌게 해요.",
                 add=[dict(kind="ring", t=2, solid=ring_solid(*P1, Z_RING1[0])),
                      dict(kind="ring", t=2, solid=ring_solid(*P2, Z_RING2[0]))]),
            dict(text=f"{HANDLE_LEN} mm 꼬치를 위 기어 팔 끝 구멍에 앞에서 꽂아 손잡이로 써요.",
                 add=[dict(kind="skewer", len=HANDLE_LEN, at="손잡이", solid=handle_solid(th))]),
            dict(text="손잡이를 잡고 위 기어를 돌려요. 아래 기어가 반대로, 더 천천히 돌아요. 이가 계단처럼 어긋나 늘 어느 한 층이 물려요.", add=[]),
        ])
