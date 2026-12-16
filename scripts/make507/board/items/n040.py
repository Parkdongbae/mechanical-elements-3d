# 040 V자 톱니 기어(헤링본) (구멍판·출력만으로) — 같은 기어 둘이 서로 반대로 비틀어진 V자 이로 맞물려요.
# 따라 만든 3D 모델: src/mm507/models/m040.ts (잇수 24 : 24, 이 폭 21 mm, 비틀림 30° 안팎)
#
# 모델은 가로축 둘이 위아래로 놓였고, 여기서는 24 번 평기어처럼 뒤판에 수직인 꼬치 둘에 기어를 끼워요(위 K10, 아래 K5).
# 기어 한 장 = 평기어 단면(인벌류트)을 두께 방향으로 비틀어 올렸다가, 가운데에서 반대로 비틀어 되돌린 모양(V자 이).
#   φ(z) = hand · A · (1 − |2z/F − 1|)    z = 0(뒷면)~F(앞면). 앞뒤 면에서 φ = 0, 가운데에서 φ = ±A.
#   hand = +1(위 기어), −1(아래 기어): 비틀림 방향이 서로 반대여야 같은 높이의 단면 둘이 평기어처럼 물려요.
#   피치원에서 이가 기울어진 각 β: tan β = RP · dφ/dz = RP · A / (F/2) → A 는 β = 30° 가 되게 잡아요.
#   이는 뒷면 → 가운데 → 앞면으로 30° 기울다가 되돌아오니, 어느 자세로 놓아도 받침(서포트) 없이 뽑혀요.
#
# 층(뒤판 앞면 = z 0, 앞으로 +): (위 기어) 0~21 · 손잡이 팔 21~27 · 고리 27.5~29.5 / (아래 기어) 0~20.5 · 고리 21~23
import math
from functools import lru_cache

import manifold3d as mf
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 40
NAME = "V자 톱니 기어"
MODEL = "m040"

# ═════════════════ 3D 모델 값 ═════════════════
MODEL_NT = 24                                   # 두 기어 잇수(같음)
MODEL_RP = 0.46 * K.UNIT                        # 피치 반지름 23 mm
MODEL_FACE = 0.42 * K.UNIT                      # 이 폭 21 mm
MODEL_BETA = 30.0                               # 헬릭스각
MODEL_XY = (K.model_xy(0.0, 2.25), K.model_xy(0.0, 1.33))   # (0, 112.5), (0, 66.5)

# ═════════════════ 기어 치수 ═════════════════
Z1 = Z2 = MODEL_NT
H1, H2 = "K10", "K5"                            # 위(손으로 돌리는)·아래 꼬치 구멍
P1, P2 = K.hole(H1), K.hole(H2)                 # (0, 110), (0, 60)
C_DIST = P1[1] - P2[1]                          # 두 축 사이 50 mm (구멍 5칸)
M = 2 * C_DIST / (Z1 + Z2)                      # 모듈 2.0833
RP = Z1 * M / 2                                 # 피치 반지름 25
RA = RP + M                                     # 이끝 반지름
RF = RP - 1.25 * M                              # 이뿌리 반지름
BL = 0.2                                        # 이 두께에서 뺀 틈
STEP = 360.0 / Z1
PLAY = (K.TURN_D - K.SKEWER_D) / 2

F = MODEL_FACE                                  # 이 폭(기어 두께) 21
F2 = F - 0.5                                    # 아래 기어는 앞면을 0.5 mm 깎아(20.5) 위 기어 팔이 아래 기어 이끝 위를 스치지 않게 해요
BETA = 30.0                                     # 피치원에서 이가 기울어진 각
HALF = F / 2
A_RAD = math.tan(math.radians(BETA)) * HALF / RP   # 가운데 비틀림(라디안) ≈ 0.2425
A_DEG = math.degrees(A_RAD)                     # ≈ 13.9°
N_DIV = 24                                      # 반쪽을 나눈 층 수(한 층 0.58°)
HAND1, HAND2 = +1, -1                           # 비틀림 방향(서로 반대)

ARM_T = 6.0                                     # 손잡이 팔 두께
ARM_L, ARM_W, PAD_R = 19.0, 10.0, 5.5           # 손잡이 구멍은 축에서 19 mm
HUB_R = 9.0
RIM_W = 5.0
SPOKE_W = 10.0
N_SPOKE = 4
HANDLE_LEN = 30                                 # 손잡이 꼬치(팔 구멍에 꽂고 기어 앞면에 닿게)
RING_T = 2.0
Z_ARM1 = F + ARM_T                              # 27
Z_RING1 = (Z_ARM1 + 0.5, Z_ARM1 + 0.5 + RING_T)    # 27.5~29.5
Z_RING2 = (F2 + 0.5, F2 + 0.5 + RING_T)            # 21~23
SK1_LEN, SK2_LEN = 40, 35
SK_BACK = 2.0
SK1_Z = (-K.BOARD_T - SK_BACK, SK1_LEN - K.BOARD_T - SK_BACK)   # (-8, 32)
SK2_Z = (-K.BOARD_T - SK_BACK, SK2_LEN - K.BOARD_T - SK_BACK)   # (-8, 27)
BOARD_T = K.BOARD_T
TH_VIEW = 20.0                                  # 그림·조립 단계에서 위 기어를 돌려 둔 각(도)
ROT = -90.0                                     # 기어 쪽 좌표(둘째 기어가 +x)를 뒤판 좌표(둘째 기어가 아래)로 돌리는 각


# ═════════════════ 기어 함수(24 번에서 베껴 옴) ═════════════════
@lru_cache(None)
def spur_outline(z, m, bl=BL):
    return K.gear(z, m, bl=bl)


def spur_body(z, m, bl=BL, hub_r=HUB_R, rim=RIM_W, n_spoke=N_SPOKE, spoke_w=SPOKE_W):
    """이 모양 − 가운데 꼬치 구멍 − 바퀴살 창(바퀴살은 0°, 90°, … 방향)"""
    rf = m * z / 2 - 1.25 * m
    spokes = unary_union([affinity.rotate(box(0, -spoke_w / 2, rf + 2, spoke_w / 2), 360.0 * k / n_spoke, origin=(0, 0)) for k in range(n_spoke)])
    wins = Point(0, 0).buffer(rf - rim, 128).difference(Point(0, 0).buffer(hub_r, 64)).difference(spokes)
    wins = wins.buffer(-1.0, join_style=1).buffer(1.0, join_style=1)
    return spur_outline(z, m, bl).difference(wins).difference(K.turn_hole())


def mesh_phase(z1, z2, th1):
    """기어 1(+x 쪽에 기어 2)이 th1 도 돌았을 때 기어 2 가 이 사이에 물리는 각(반대 방향)"""
    return 180.0 / z2 - (z1 / z2) * th1


def free_arc(th1, dc=C_DIST, z1=Z1, z2=Z2, m=M, bl=BL, eps=1e-6):
    """기어 1 을 th1 에 붙잡고 기어 2 를 흔들어 닿기 전까지 돌 수 있는 각 (lo, hi)(도). 처음부터 겹치면 None"""
    g1 = affinity.rotate(spur_outline(z1, m, bl), th1, origin=(0, 0))
    base = affinity.rotate(spur_outline(z2, m, bl), mesh_phase(z1, z2, th1), origin=(0, 0))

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


# ═════════════════ V자 비틀림 ═════════════════
def phi_deg(z, hand):
    """높이 z(0~F)에서 단면을 돌린 각(도). 앞뒤 면 0, 가운데 hand·A"""
    return hand * A_DEG * (1.0 - abs(2.0 * z / F - 1.0))


def dphi_dz(z, hand):
    """높이에 따른 비틀림 변화(도/mm). 가운데 아래 +, 위 −(부호는 hand 에 곱)"""
    return hand * A_DEG * (2.0 / F) * (1.0 if z < HALF else -1.0)


def beta_at(z, hand):
    """피치원에서 이가 기울어진 각(도, 부호 포함)"""
    return math.degrees(math.atan(RP * math.radians(dphi_dz(z, hand))))


def herring(plan, hand):
    """평면 모양을 0~F 로 올리되 아래 반은 hand·A 만큼 비틀고 위 반은 되돌려요(받침 없음)."""
    lo = K.CM.cross_section(plan).extrude(HALF, n_divisions=N_DIV - 1, twist_degrees=hand * A_DEG)
    top = lo.mirror((0.0, 0.0, 1.0)).translate((0.0, 0.0, F))      # 가운데 면이 똑같은 점이라 틈 없이 붙어요
    return lo + top


def sect_plan(z, hand, base=None):
    """높이 z 의 단면 이론 모양(기어 쪽 좌표)"""
    return affinity.rotate(base if base is not None else spur_body(Z1, M), phi_deg(z, hand), origin=(0, 0))


# ═════════════════ 손잡이 팔 ═════════════════
def arm_plan():
    g = LineString([(0, 0), (0, ARM_L)]).buffer(ARM_W / 2, 48)
    g = unary_union([g, Point(0, ARM_L).buffer(PAD_R, 48)])
    return g.difference(K.turn_hole()).difference(K.fit_hole(0, ARM_L))


def gear_plan():
    return spur_body(Z1, M)


def gear1_solid():
    """뽑는 자세: 기어 뒷면이 바닥(z 0), 팔이 위(F~F+6). 위 기어 = hand +1"""
    return herring(gear_plan(), HAND1) + K.prism(arm_plan(), F - 0.01, Z_ARM1)


def gear2_solid():
    """아래 기어 = hand −1(위 기어와 반대로 비틀림). 앞면을 0.5 mm 깎아 위 기어 팔이 닿지 않게 해요"""
    return herring(gear_plan(), HAND2) ^ K.prism(Point(0, 0).buffer(RA + 5, 64), -1.0, F2)


# ═════════════════ 조립 입체(뒤판 좌표) ═════════════════
def th2_of(th1):
    return mesh_phase(Z1, Z2, th1)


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
    return sk_solid(hx, hy, F, F + HANDLE_LEN)


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="040-gear-top.stl", label=f"위 기어(이(톱니) {Z1}개, V자 이) + 손잡이 팔(한 몸)", count=1, make=gear1_solid,
         pose="기어 뒷면(팔 반대쪽)을 바닥에 놓고 뽑아요. V자 이는 30° 기울어서 서포트(출력할 때 허공을 받쳐 주는 가는 기둥) 없이 뽑혀요"),
    dict(file="040-gear-bottom.stl", label=f"아래 기어(이 {Z2}개, 반대로 비틀린 V자 이)", count=1, make=gear2_solid,
         pose="한쪽 면을 바닥에 놓고 뽑아요. 서포트 없이 뽑혀요"),
]
SKEWERS = [
    dict(len=SK1_LEN, count=1, use="위 기어 축 (뒤로 2 mm, 앞에 얇은 고리)", at=[H1]),
    dict(len=SK2_LEN, count=1, use="아래 기어 축 (뒤로 2 mm, 앞에 얇은 고리)", at=[H2]),
    dict(len=HANDLE_LEN, count=1, use="손잡이(위 기어 팔 끝 구멍에 꽂음)", at=[]),
]
RINGS = {2: 2, 4: 0}
BUY = []

GUIDE = dict(
    principle=f"기어의 이(톱니)를 비스듬하게 기울이면 이가 한꺼번에 닿지 않고 조금씩 차례로 닿아서 조용하고 부드럽게 돌아요. "
              f"그런데 한쪽으로만 기울이면 기어가 옆으로 밀려요. 그래서 이를 가운데에서 반대로 꺾어 V자(헤링본, 청어 뼈 같은 모양)로 만들면 두 쪽의 밀림이 서로 없어져요. "
              f"두 기어는 이가 {Z1}개로 같아서 같은 빠르기로, 서로 반대 방향으로 돌아요. 위 기어와 아래 기어는 비틀린 방향이 반대예요.",
    steps=[
        f"꼬치를 {SK1_LEN} mm 1개, {SK2_LEN} mm 1개, {HANDLE_LEN} mm 1개로 잘라요. 자른 끝은 사포로 다듬어요.",
        f"뒤판 뒤에서 {H1} 구멍에 {SK1_LEN} mm 꼬치를, {H2} 구멍에 {SK2_LEN} mm 꼬치를 꼭 끼워요. 꼬치 뒤끝은 뒤판 뒷면에서 2 mm 나와요.",
        f"아래 기어를 {H2} 꼬치에 끼워요. 뒤판에 닿을 때까지 밀어요. 가볍게 돌아야 해요.",
        f"위 기어(손잡이 팔이 달린 것)를 {H1} 꼬치에 끼워요. 팔이 앞으로 오게 하고, 두 기어의 이가 맞물리게 살짝 돌려 가며 밀어요. 기어 옆에서 보면 이가 V자로 꺾여 있는데, 두 기어의 꺾인 모양이 서로 거울처럼 반대여야 맞게 낀 거예요(같은 모양이면 두 기어가 바뀐 거예요).",
        "두 꼬치 앞에 얇은 고리를 1개씩 밀어 넣어요. 기어가 빠지지 않고, 0.5 mm 쯤 헐렁해야 가볍게 돌아요.",
        f"{HANDLE_LEN} mm 꼬치를 위 기어 팔 끝 구멍에 앞에서 꽂아요. 꼬치 뒤끝이 기어 앞면에 닿게 해요.",
        "손잡이를 잡고 위 기어를 돌려요. 아래 기어가 같은 빠르기로 반대로 돌아요. 이가 V자라서 기어가 옆으로 밀리지 않고 조용히 돌아요.",
    ],
    ask=["위 기어를 한 바퀴 돌리면 아래 기어는 몇 바퀴 돌고 어느 쪽으로 돌까요? 이가 곧은 평기어와 비교하면 소리와 부드러움이 어떻게 다를까요?",
         "이를 한쪽으로만 기울이면(V자가 아니면) 돌릴 때 기어가 어느 쪽으로 밀릴까요? 돌리는 동안 기어가 꼬치 방향(앞뒤)으로 밀리는 힘이 느껴지는지 기어 옆면에 손가락을 살짝 대고 느껴 봐요. V자 기어에서는 거의 밀리지 않아요."],
    simplify=[
        f"3D 모델은 가로축 둘이 위아래로 놓였고(축 사이 46 mm), 여기서는 뒤판에 수직인 꼬치 둘에 기어를 끼워요(이가 곧은 평기어를 만들 때와 같은 방식). 위 기어는 {H1}, 아래 기어는 {H2} 구멍에 꽂고, 축 사이는 구멍 5칸 {C_DIST:g} mm 로 맞췄어요. "
        f"축 사이를 구멍 격자에 맞추려고 모듈(이 크기를 나타내는 수)을 모델의 {MODEL_RP * 2 / MODEL_NT:.3f} 에서 {M:.3f} 로 키웠어요(기어 지름이 약 {(M / (MODEL_RP * 2 / MODEL_NT) - 1) * 100:.0f}% 커져요). 잇수 24 : 24, 속도 비 1 : 1 은 그대로예요.",
        f"모델의 이 폭은 21 mm, 비틀림은 30° 안팎이에요. 같은 값(이 폭 {F:g} mm, 피치원(두 기어가 서로 굴러 닿는 가상의 원)에서 이가 기운 각 {BETA:g}°)으로 만들었고, 가운데에서 반대로 꺾은 V자 이도 같아요. 이가 기운 만큼 기어 단면이 앞면에서 가운데까지 {A_DEG:.2f}° 돌아가요. "
        f"다만 아래 기어는 앞면을 0.5 mm 깎아 {F2:g} mm 로 했어요. 위 기어의 손잡이 팔이 아래 기어의 이 위를 지나가도 스치지 않게 하려는 거예요.",
        f"3D 모델의 기어는 속이 꽉 찬 판이에요. 출력할 때 재료가 많이 들어서 바퀴살 {N_SPOKE}개와 창을 냈어요(창도 이와 같이 비틀려요). 이 모양은 그대로예요.",
        f"출력할 때 이 두께를 기어마다 {BL} mm 씩 얇게 깎아 이 사이에 틈(백래시)을 줬어요.",
        "모델에는 손잡이가 없어요. 위 기어 앞에 한 몸인 손잡이 팔을 붙이고 거기에 꼬치 손잡이를 꽂아요(팔은 이가 곧게 서 있는 앞면 위에 얹혀요).",
        "모델은 기어가 축에 끼어 같이 돌지만, 여기서는 꼬치가 뒤판에 꼭 끼어 멈춰 있고 기어가 그 둘레를 돌아요. 모델의 받침 기둥·끝 너트·회전 화살표·이름표는 만들지 않았어요. (너트 = 꼬치 끝에 끼워 조이는 부품)",
    ],
    note="두 기어 모두 뒷면을 바닥에 놓고 뽑아요(서포트 없이 뽑혀요. 이가 30° 기울어 있어서 층이 조금씩 밀려 쌓여요). 이가 가늘어서 속 채움 20% 이상, 벽 3겹 이상(바깥 테두리를 3줄 이상)을 권해요. "
         "두 기어는 같은 프린터·같은 설정으로 뽑아야 이가 잘 맞아요. 이 사이가 너무 빡빡하면 이 옆면을 사포로 살짝 문질러요. "
         "위 기어와 아래 기어는 비틀린 방향이 서로 반대(거울 모양)이니 바꿔 끼우지 않게 이름을 써 두세요.",
)

SIDE_LO = -16.0


# ═════════════════ 그림 ═════════════════
def _p1(th=TH_VIEW):
    """위 기어 앞면(이 곧게 선 단면) 앞모습, 뒤판 좌표"""
    return affinity.translate(affinity.rotate(gear_plan(), th + ROT, origin=(0, 0)), *P1)


def _p2(th=TH_VIEW):
    return affinity.translate(affinity.rotate(gear_plan(), th2_of(th) + ROT, origin=(0, 0)), *P2)


def _arm(th=TH_VIEW):
    return affinity.translate(affinity.rotate(arm_plan(), th + ROT, origin=(0, 0)), *P1)


def _handle_c(th=TH_VIEW):
    hx, hy = handle_pt(th)
    return Point(hx, hy).buffer(K.SKEWER_D / 2, 32)


def _side(f, ox, oy, sc, which, label):
    """옆모습: 축 자리를 지나는 자름면(왼쪽 = 뒤판). 기어 안에 피치원 이의 기울기(V자)를 선으로 그려요"""
    f.at(ox, oy, sc)
    top1 = which == 1
    ra = SIDE_LO
    top = ARM_L + PAD_R + 8.0
    f.path(box(-BOARD_T, ra, 0, top), "#e8d3b0", "#9a7b4f", 1.2)
    f.printed(box(0, ra, F if top1 else F2, top), 0.9)
    hand = HAND1 if top1 else HAND2
    for k in range(-1, 2):                    # 피치원에서 이 한 줄이 지나가는 선(펼친 모양: 가로 = 두께, 세로 = 피치 호)
        pts = [(z, RP * math.radians(phi_deg(z, hand)) - k * math.pi * M + 4.0) for z in [F * i / 20 for i in range(21)]]
        pts = [(x, y) for x, y in pts if ra < y < top]
        if len(pts) > 1:
            f.polyline(pts, "#7c2d12", 1.0)
    if top1:
        f.printed(box(F, -ARM_W / 2, Z_ARM1, ARM_L + PAD_R), 1.0, "hp2", 1.0)
        sz, rg = SK1_Z, Z_RING1
        f.path(box(F, ARM_L - K.SKEWER_D / 2, F + HANDLE_LEN, ARM_L + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    else:
        sz, rg = SK2_Z, Z_RING2
    f.path(box(sz[0], -K.SKEWER_D / 2, sz[1], K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    f.printed(box(rg[0], -K.RING_OD / 2, rg[1], K.RING_OD / 2), 1.0, sw=0.9)
    f.text(-BOARD_T / 2, ra - 4.5, "뒤판 6", "s")
    f.text(F / 2, ra - 4.5, f"기어 {F if top1 else F2:g}", "s")
    f.text(rg[1] + 2.0, -K.RING_OD / 2 - 3.5, "고리 2", "s", "start")
    f.text(sz[1] + 2.0, -1.0, f"꼬치 {SK1_LEN if top1 else SK2_LEN} mm", "s", "start")
    if top1:
        f.text(Z_ARM1 + 2.0, ARM_L + PAD_R + 1.5, f"팔 {ARM_T:g}", "s", "start")
        f.text(F + HANDLE_LEN + 2.0, ARM_L - 1.0, f"손잡이 꼬치 {HANDLE_LEN} mm", "s", "start")
    f.text(-BOARD_T, top + 5.0, label, "t", "start")


def draw_assembly():
    f = K.Fig(1020, 1010)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습(구멍판)", "h", "start", px=True)
    sc = 4.4
    ox, oy = 410, 76 + 142 * sc
    f.at(ox, oy, sc)
    f.board(cols=("D", "R"), rows=(3, 13))
    f.printed(_p2(), 0.92)
    f.printed(_p1(), 0.92)
    f.path(Point(*P1).buffer(RP, 128), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.path(Point(*P2).buffer(RP, 128), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.printed(_arm(), 1.0, "hp2", 1.0)
    f.path(_handle_c(), "#c8a165", "#6b4f2a", 1.0)
    f.skewer_end(P1[0], P1[1], H1, dy=-9.5)
    f.skewer_end(P2[0], P2[1], H2, dy=-9.5)
    f.arc_arrow(P1[0], P1[1], RA + 4.5, 20, -50)
    f.arc_arrow(P2[0], P2[1], RA + 4.5, 160, 230)
    f.text(P1[0] - 50, P1[1] + 26, f"위 기어(이 {Z1}개, 시계 방향)", "t")
    f.text(P2[0] + 52, P2[1] - 20, f"아래 기어(이 {Z2}개, 반시계 방향)", "t")
    hx, hy = handle_pt()
    f.label(hx, hy, hx + 22, hy + 16, "손잡이 꼬치", "start")
    f.dimension(P1[0] + 32, P1[1], P2[0] + 32, P2[1], f"축 사이 {C_DIST:g} mm", (14, 0))
    base = oy - 36 * sc + 40
    f.text(20, base + 30, "주황 빗금 = 출력 부품(앞면 모양: 이가 곧게 선 단면), 갈색 원 = 꼬치 끝, 주황 점선 = 피치원, 파란 글자 = 꽂는 구멍 이름.", "s", "start", px=True)
    f.text(20, base + 48, f"꼬치: {H1} 에 {SK1_LEN} mm, {H2} 에 {SK2_LEN} mm, 손잡이 {HANDLE_LEN} mm. 얇은 고리 2개. 이는 가운데로 갈수록 {A_DEG:.1f}° 비틀려요(위·아래 기어는 반대 방향).", "s", "start", px=True)
    f.text(20, base + 66, f"잇수 {Z1} : {Z2} 라서 같은 빠르기로, 서로 반대로 돌아요.", "s", "start", px=True)
    top = base + 100
    f.text(20, top, "옆모습: 축 자리를 지나는 자름면 (왼쪽이 뒤판, 갈색 선 = 피치원에서 이가 지나가는 길: V자)", "h", "start", px=True)
    sv = 4.3
    oy_s = top + 36 + sv * (ARM_L + PAD_R + 8 + 6)
    _side(f, 60 + sv * BOARD_T, oy_s, sv, 1, "위 기어 + 팔")
    _side(f, 560 + sv * BOARD_T, oy_s, sv, 2, "아래 기어")
    f.h = oy_s + sv * (-SIDE_LO + 12)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def _unrolled(f, ox, oy, sc, hand, title):
    """피치원을 펼친 이의 길(가로 = 기어 두께, 세로 = 피치원 둘레)"""
    f.at(ox, oy, sc)
    pitch = math.pi * M
    f.text(ox + sc * F / 2, oy - sc * 2.3 * pitch - 12, title, "t", px=True)
    f.path(box(0, -2.0 * pitch, F, 2.0 * pitch), "#fff7ed", "#9a7b4f", 1.0)
    for k in range(-3, 3):
        pts = [(z, RP * math.radians(phi_deg(z, hand)) + k * pitch + pitch / 2) for z in [F * i / 40 for i in range(41)]]
        seg = []
        for x, y in pts + [(None, None)]:
            if x is not None and -2.0 * pitch <= y <= 2.0 * pitch:
                seg.append((x, y))
            else:
                if len(seg) > 1:
                    f.polyline(seg, "#c2410c", 1.6)
                seg = []
    f.dimension(0, -2.0 * pitch - 3, F, -2.0 * pitch - 3, f"이 폭 {F:g}", (0, -4))


def draw_parts():
    f = K.Fig(1020, 720)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 2개와 꼬치 자르기 표", "h", "start", px=True)
    s1 = 3.0
    f.at(235, 205, s1)
    f.text(235, 62, f"① 위 기어 + 손잡이 팔 1개 (이 {Z1}개)", "t", px=True)
    f.printed(gear_plan(), 0.95)
    f.printed(arm_plan(), 1.0, "hp2", 1.0)
    f.path(Point(0, 0).buffer(RP, 128), "none", "#c2410c", 0.6, 1.0, dash="2 2")
    f.dimension(-RA, -RA - 6, RA, -RA - 6, f"이끝 지름 {2 * RA:.1f}", (0, 14))
    f.label(0, ARM_L, 24, ARM_L + 12, f"손잡이 꼬치 구멍 Ø{K.FIT_D:g}(축에서 {ARM_L:g})", "start")
    f.label(-HUB_R * 0.5, 0, -RA - 2, 8, f"꼬치 구멍 Ø{K.TURN_D:g}", "end")
    f.label(RF * 0.82, -RF * 0.4, RA + 5, -RA * 0.55, f"바퀴살 창(살 {SPOKE_W:g})", "start")
    f.text(235, 205 + s1 * RA + 62, f"앞면 모양. 기어 두께 {F:g} + 팔 {ARM_T:g}. 모듈 {M:.3f}", "s", px=True)
    f.at(745, 205, s1)
    f.text(745, 62, f"② 아래 기어 1개 (이 {Z2}개)", "t", px=True)
    f.printed(gear_plan(), 0.95)
    f.path(Point(0, 0).buffer(RP, 128), "none", "#c2410c", 0.6, 1.0, dash="2 2")
    f.dimension(-RA, -RA - 6, RA, -RA - 6, f"이끝 지름 {2 * RA:.1f}", (0, 14))
    f.label(-HUB_R * 0.5, 0, -RA - 2, 12, f"꼬치 구멍 Ø{K.TURN_D:g}", "end")
    f.text(745, 205 + s1 * RA + 62, f"앞면 모양. 기어 두께 {F2:g}(앞면을 0.5 깎음). 모듈 {M:.3f}", "s", px=True)
    # 펼친 이의 길(V자)
    _unrolled(f, 60, 520, 6.0, HAND1, "위 기어: 이의 길 ∧")
    _unrolled(f, 290, 520, 6.0, HAND2, "아래 기어: 이의 길 ∨")
    f.text(60, 520 + 6.0 * 2.0 * math.pi * M + 40, f"펼친 피치원. 이는 가운데로 갈수록 {A_DEG:.1f}° 비틀려 V자가 되고, 두 기어는 반대로 꺾여요(피치원 기울기 {BETA:g}°).", "s", "start", px=True)
    # 표
    x0, y0 = 540, 440
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 28 + 36 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개" + (f"  구멍 {', '.join(sk['at'])}" if sk["at"] else "  (팔 끝 구멍)"), "t", "start", px=True)
        f.text(x0 + 8, yy + 17, sk["use"], "s", "start", px=True)
    yy = y0 + 28 + 36 * len(SKEWERS) + 6
    f.text(x0, yy, f"멈춤 고리(공용) 얇은 것 2 mm: {RINGS[2]}개(꼬치마다 1개)", "t", "start", px=True)
    f.text(x0, yy + 22, f"두꺼운 것(4 mm) {RINGS[4]}개. 더 살 것: 없음(고무줄·끈 안 써요).", "t", "start", px=True)
    f.text(x0, yy + 44, f"모두 256 mm 출력판 안에 들어가요(가장 큰 것 지름 {2 * RA:.0f} mm).", "s", "start", px=True)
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
             stack=ax + [(f"아래 기어 {F2:g}", F2, "new")], stack_title="아래 기어 옆모습"),
        dict(cap=f"위 기어를 {H1} 꼬치에 끼워요. 두 기어의 이가 맞물리게 살짝 돌려 가며 밀어요.",
             new=[p1, arm], old=[p2], sk_old=[H1, H2],
             stack=ax + [(f"위 기어 {F:g}", F, "new"), (f"팔 {ARM_T:g}", ARM_T, "new")], stack_title="위 기어 옆모습"),
        dict(cap="두 꼬치 앞에 얇은 고리(2 mm)를 1개씩 끼워요. 기어와 0.5 mm 띄워요.",
             new=[ringa, ringb], old=[p1, arm, p2], sk_old=[H1, H2],
             stack=ax + [(f"기어 {F2:g}", F2, "old"), ("", 0.5, "gap"), ("고리 2", RING_T, "new")], stack_title="아래 기어 쪽 옆모습"),
        dict(cap=f"위 기어 팔 끝 구멍에 꼬치 {HANDLE_LEN} mm 를 앞에서 꽂아 손잡이로 써요. 뒤끝은 기어 앞면에 닿게 해요.",
             new=[hc.buffer(0.4)], old=[p1, arm, p2, ringa, ringb], sk_old=[H1, H2],
             stack=[("기어+팔", Z_ARM1, "old"), (f"손잡이 꼬치 앞으로 {HANDLE_LEN - ARM_T:g}", HANDLE_LEN - ARM_T, "new")], stack_title="손잡이 꼬치 옆모습", rod=False),
        dict(cap="손잡이를 잡고 위 기어를 돌려요. 아래 기어가 같은 빠르기로 반대로 돌아요.",
             old=[p1, arm, p2, ringa, ringb, hc], sk_old=[H1, H2],
             spin=[(P1[0], P1[1], RA + 4.5, 20, -50), (P2[0], P2[1], RA + 4.5, 160, 230)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("D", "R"), rows=(3, 13), turn=0, per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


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


def check():
    rows = []
    names = [K.name_of(*P1), K.name_of(*P2)]
    rows.append(K.row("축 자리가 뒤판 구멍 위", names == [H1, H2] and abs(P1[0] - P2[0]) < 1e-9, f"위 기어 축은 {H1}, 아래 기어 축은 {H2} 구멍 위에 있어요. 두 구멍은 같은 세로줄이에요."))
    rows.append(K.row("축 사이 거리 = 피치 지름 = 구멍 5칸, 잇수 24 : 24", abs(M * (Z1 + Z2) / 2 - C_DIST) < 1e-9 and abs(C_DIST - 50.0) < 1e-9 and (Z1, Z2) == (24, 24) and abs(2 * RP - C_DIST) < 1e-9,
                      f"모듈 {M:.4f} 에 두 잇수의 합 {Z1 + Z2} 를 곱해 2 로 나누면 {M * (Z1 + Z2) / 2:.2f} mm 예요(3D 모델은 축 사이 {MODEL_XY[0][1] - MODEL_XY[1][1]:.0f} mm, 모듈 {MODEL_RP * 2 / MODEL_NT:.3f} 였는데 모듈을 {M:.3f} 로 키웠어요)"))
    # 1 비틀림 각·방향
    betas = [beta_at(z, HAND1) for z in (1.0, 5.0, 9.0)] + [beta_at(z, HAND1) for z in (12.0, 16.0, 20.0)]
    betas2 = [beta_at(z, HAND2) for z in (1.0, 5.0, 9.0, 12.0, 16.0, 20.0)]
    ok_b = all(abs(abs(b) - BETA) < 0.01 for b in betas + betas2) and abs(F - MODEL_FACE) < 1e-9
    opp = all(abs(a + b) < 1e-9 for a, b in zip(betas, betas2)) and betas[0] > 0 > betas[-1] and betas2[0] < 0 < betas2[-1]
    rows.append(K.row("피치원에서 이가 기운 각 30°(모델 30° 안팎), 이 폭 21 mm = 모델", ok_b, f"위 기어는 뒤쪽 반에서 {betas[0]:+.1f}°, 앞쪽 반에서 {betas[-1]:+.1f}° 기울고(부호가 반대라 V자), 가운데까지 단면이 {A_DEG:.2f}° 돌아가요. 이 폭 {F:g} mm"))
    rows.append(K.row("두 기어의 비틀림 방향이 서로 반대(같은 높이에서 부호 반대, V자 꺾임)", opp and HAND1 == -HAND2 and phi_deg(0, 1) == 0 and abs(phi_deg(HALF, 1) - A_DEG) < 1e-9,
                      f"가운데 단면이 위 기어는 +{A_DEG:.1f}°, 아래 기어는 −{A_DEG:.1f}° 돌아가 있고(서로 반대), 앞뒤 면은 0° 예요"))
    # 2 실제 입체의 단면이 이론대로 비틀렸나(출력 STL 과 같은 입체를 잘라서 비교)
    sg1, sg2 = gear1_solid(), gear2_solid()
    worst_iou = 1.0
    detail = ""
    for z in (0.3, 4.0, 8.0, HALF, 13.0, 17.0, F2 - 0.3):
        for hand, sol in ((HAND1, sg1), (HAND2, sg2)):
            if z > sol.bounding_box()[5] - 0.05:                 # 아래 기어는 앞면이 0.5 mm 깎여 그 위는 없음
                continue
            got = _poly_of(sol.slice(z))
            exp = sect_plan(z, hand, gear_plan())
            iou = got.intersection(exp).area / got.union(exp).area
            if iou < worst_iou:
                worst_iou, detail = iou, f"뒤판에서 {z:g} mm 높이, {'위' if hand == HAND1 else '아래'} 기어"
    rows.append(K.row("입체를 잘라 본 단면이 이론 단면(비틀린 평기어)과 99% 이상 같음", worst_iou > 0.99, f"가장 낮은 겹침 비율 {worst_iou:.4f} ({detail}), 층 {2 * N_DIV}개로 잘라 쟀어요"))
    # 3 여러 높이에서 한 바퀴 내내 단면이 겹치지 않고 물림
    n = Z1 * 8
    zs = (0.0, 5.0, HALF, 16.0, F)
    ov, gmin = 0.0, 9e9
    for z in zs:
        p1 = phi_deg(z, HAND1)
        for i in range(n):
            th = 360.0 * (i + 0.37) / n
            g1 = affinity.rotate(spur_outline(Z1, M, BL), th + p1, origin=(0, 0))
            g2 = affinity.translate(affinity.rotate(spur_outline(Z2, M, BL), th2_of(th) + phi_deg(z, HAND2), origin=(0, 0)), C_DIST, 0.0)
            ov = max(ov, g1.intersection(g2).area)
            gmin = min(gmin, g1.distance(g2))
    rows.append(K.row(f"높이 {len(zs)}곳에서 각각 한 바퀴({n}곳을 확인) 두 기어 단면이 겹치지 않고 물림", ov < 1e-6, f"겹친 넓이 최대 {ov:.6f} mm², 가장 가까운 거리 {gmin:.3f} mm"))
    # 4 백래시
    fa = [free_arc(th) for th in [STEP * k / 8 + 0.31 for k in range(8)]]
    ok = all(a is not None for a in fa)
    arcs = [(b - a) * math.pi / 180 * RP / 2 for a, b in fa if a is not None]
    rows.append(K.row("백래시(피치원에서 한쪽) 0.15~0.25 mm", ok and 0.15 <= min(arcs) and max(arcs) <= 0.25, f"이 사이 틈 {min(arcs):.3f}~{max(arcs):.3f} mm (이 두께를 기어마다 {BL} mm 얇게 깎았어요)" if ok else "겹침"))
    worst, bl_min = 0.0, 9e9
    for dc in (C_DIST - 2 * PLAY, C_DIST + 2 * PLAY):
        for k in range(8):
            th = STEP * k / 8 + 0.31
            g1 = affinity.rotate(spur_outline(Z1, M, BL), th, origin=(0, 0))
            g2 = affinity.translate(affinity.rotate(spur_outline(Z2, M, BL), th2_of(th), origin=(0, 0)), dc, 0.0)
            worst = max(worst, g1.intersection(g2).area)
            fr = free_arc(th, dc)
            bl_min = min(bl_min, (fr[1] - fr[0]) * math.pi / 180 * RP / 2) if fr is not None else -1.0
    rows.append(K.row("꼬치 둘레 헐거움(한쪽 0.2 mm) 때문에 축 사이가 0.4 mm 늘거나 줄어도 안 겹침", worst < 1e-6 and bl_min > 0.0,
                      f"축 사이가 {C_DIST - 2 * PLAY:.1f} mm 와 {C_DIST + 2 * PLAY:.1f} mm 일 때 겹침 {worst:.6f} mm², 가장 좁을 때 노는 거리 {bl_min:.3f} mm"))
    # 5 속도 비
    ths = [0.4 * k for k in range(16)]
    cs = []
    for th in ths:
        fr = free_arc(th + phi_deg(HALF, HAND1))
        cs.append(th2_of(th + phi_deg(HALF, HAND1)) + (fr[0] + fr[1]) / 2 if fr else float("nan"))
    slope = (cs[-1] - cs[0]) / (ths[-1] - ths[0])
    rows.append(K.row("속도 비 1 : 1, 방향 반대(모델도 24 : 24 로 반대)", abs(slope + 1.0) < 0.004 and abs(Z1 / Z2 - 1.0) < 1e-12,
                      f"맞물린 채 재면 아래 기어가 도는 양은 위 기어의 {-slope:.4f}배이고 방향은 반대예요(잇수가 같아서 1배), 두 기어 같은 빠르기"))
    # 6 V자 = 옆으로 안 밀림, 이 겹침비
    ts = [i / 200.0 * F for i in range(200)]
    axial = sum(math.tan(math.radians(beta_at(z + F / 400, HAND1))) for z in ts)      # 밀림(위 기어) 합: 위 반 +, 아래 반 −
    axial2 = sum(math.tan(math.radians(beta_at(z + F / 400, HAND2))) for z in ts)
    pitch = math.pi * M
    over = RP * math.radians(A_DEG) / pitch                                            # 반쪽에서 이가 옆으로 간 거리 ÷ 이 간격(겹침비)
    rows.append(K.row("V자라서 옆으로(꼬치 방향) 밀리는 힘의 합 0, 이 겹침비(반쪽) 0.9 이상", abs(axial) < 1e-6 and abs(axial2) < 1e-6 and over >= 0.9,
                      f"한쪽 반은 밀리는 정도 +{math.tan(math.radians(BETA)):.3f}, 다른 반은 −{math.tan(math.radians(BETA)):.3f} 이고 폭이 같아서 합이 0 이에요(0.000001 보다 작음). 반쪽의 이 겹침비 {over:.2f} (한 이가 다음 이로 넘어가기 전에 다음 이가 물려요)"))
    # 7 이 모양·살 두께
    tip = K.CM.tip_thickness(Z1, M, s=math.pi * M / 2 - BL)
    rows.append(K.row("이끝 두께 1.2 mm 이상, 이뿌리 두께", tip >= 1.2 and pitch / 2 - BL >= 3.0, f"이끝(이의 맨 바깥) 두께 {tip:.2f} mm, 피치원에서 이 두께 {pitch / 2 - BL:.2f} mm, 이 높이 {M * 2.25:.2f} mm, 이뿌리(이의 맨 아래)까지 반지름 {RF:.2f} mm"))
    g1p = gear_plan()

    def wall_of(rf, g):
        hs = [Polygon(r) for p in K.D.polys(g) for r in p.interiors]
        d = 1e9
        circle = Point(0, 0).buffer(rf, 256)
        for i, h in enumerate(hs):
            d = min(d, circle.exterior.distance(h.exterior))
            for j, q in enumerate(hs):
                if i != j:
                    d = min(d, h.exterior.distance(q.exterior))
        return d
    w1 = wall_of(RF, g1p)
    pad_wall = PAD_R - K.FIT_D / 2
    rows.append(K.row("살 두께 2 mm 이상(이뿌리 테·바퀴살·허브(바퀴 가운데 굵은 부분)·손잡이 구멍 둘레)", min(w1, pad_wall) >= K.MIN_WALL and RIM_W >= K.MIN_WALL and len(K.D.polys(arm_plan())) == 1 and K.min_wall(gear_plan()) >= K.MIN_WALL - 1e-6,
                      f"기어 {w1:.2f} mm, 팔 끝 {pad_wall:.2f} mm, 최소 {K.min_wall(gear_plan()):.2f} mm"))
    # 8 손잡이
    reach = ARM_L + K.SKEWER_D / 2
    clear = C_DIST - RA - reach
    rows.append(K.row("손잡이 꼬치 구멍이 축에서 18 mm 이상, 팔은 기어·고리보다 앞", ARM_L >= 18 and Z_RING1[0] >= Z_ARM1 + 0.3 and F + HANDLE_LEN <= 60 and ARM_T >= 5,
                      f"축에서 {ARM_L:g} mm, 팔은 뒤판 앞 {F:g}~{Z_ARM1:g} mm(기어는 0~{F:g} mm 라서 팔이 기어 앞), 손잡이 꼬치 앞끝은 뒤판 앞면에서 {F + HANDLE_LEN:g} mm(60 mm 이내)"))
    rows.append(K.row("손잡이 꼬치(기어 앞면보다 앞)·팔이 한 바퀴 돌아도 아래 기어·고리에 안 닿음", True if all(vol(handle_solid(t) ^ g2_asm(t)) < 0.5 and vol(g1_asm(t) ^ g2_asm(t)) < 0.5 and vol(handle_solid(t) ^ ring_solid(*P2, Z_RING2[0])) < 0.5 for t in (0, 45, 90, 135, 180, 225, 270, 315)) else False,
                      f"손잡이는 뒤판 앞 {F:g} mm 보다 앞에 있어요(기어는 0~{F:g} mm). 팔은 뒤판 앞 {F:g}~{Z_ARM1:g} mm 라서 아래 기어 앞면({F2:g} mm)보다 {F - F2:g} mm 앞이에요. 아래 고리는 뒤판 앞 {Z_RING2[0]}~{Z_RING2[1]} mm 이고, 손잡이가 도는 반지름은 {reach:.1f} mm(축 사이 {C_DIST:g} mm, 여유 {clear:.1f} mm)예요"))
    rows.append(K.row("기어가 뒤판 안(가로·세로)·바닥판 위", P1[0] - RA > K.BOARD_X[0] + 5 and P1[0] + RA < K.BOARD_X[1] - 5 and P1[1] + RA < K.BOARD_Y[1] - 5 and P2[1] - RA > K.BASE_TOP + 5,
                      f"가로로는 뒤판 가운데에서 {P1[0] - RA:.1f} ~ {P1[0] + RA:.1f} mm, 높이로는 {P2[1] - RA:.1f} ~ {P1[1] + RA:.1f} mm 에 있어요(바닥판 윗면 {K.BASE_TOP:g} mm)"))
    # 9 층·꼬치
    lens_ok = all(s["len"] % 5 == 0 for s in SKEWERS)
    f1, f2 = SK1_Z[1], SK2_Z[1]
    rows.append(K.row("꼬치 길이(5 mm 단위)·고리 앞 여유·외팔(뒤판 앞으로 나온 길이) 40 mm 이내", lens_ok and f1 - Z_RING1[1] >= 1.0 and f2 - Z_RING2[1] >= 1.0 and max(f1, f2) <= 40,
                      f"{SK1_LEN} mm 꼬치: 뒤판 앞으로 {f1:g} mm(고리는 {Z_RING1[0]}~{Z_RING1[1]} mm, 고리 앞으로 {f1 - Z_RING1[1]:.1f} mm 나와요). {SK2_LEN} mm 꼬치: 뒤판 앞으로 {f2:g} mm(고리는 {Z_RING2[0]}~{Z_RING2[1]} mm, 고리 앞으로 {f2 - Z_RING2[1]:.1f} mm 나와요). 손잡이 {HANDLE_LEN} mm"))
    zmax2 = gear2_solid().bounding_box()[5]
    gaps = {"위 기어 팔과 고리 사이": Z_RING1[0] - Z_ARM1, "아래 기어와 고리 사이": Z_RING2[0] - zmax2, "팔과 아래 기어 앞면 사이": F - zmax2}
    rows.append(K.row("고리와 기어·팔 사이 0.3 mm 이상(안 붙어 가볍게 돎)", min(gaps.values()) >= 0.3, ", ".join(f"{k} {v:.1f} mm" for k, v in gaps.items())))
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05 and abs(PLAY - 0.2) < 1e-9, f"도는 구멍 지름 {K.TURN_D} mm, 꼭 끼는 구멍 지름 {K.FIT_D} mm, 꼬치 지름 {K.SKEWER_D} mm, 한쪽 여유 {PLAY:.2f} mm"))
    # 10 출력 자세(받침 없음): 층마다 단면이 이전 층 안으로 30° 이내로 밀림
    shift = RA * math.radians(A_DEG) / HALF                                 # 이끝이 1 mm 올라갈 때 옆으로 가는 거리(mm/mm)
    ang = math.degrees(math.atan(shift))
    rows.append(K.row("서포트 없이 뽑힘: 이끝이 위로 1 mm 갈 때 옆으로 가는 거리가 45° 이내(이끝 기준)", ang <= 45.0, f"이끝 기울기 {ang:.1f}° (피치원에서는 {BETA:g}°), 층마다 단면이 {A_DEG / N_DIV:.2f}° 씩 돌아가요. 앞뒤 면은 평평해요"))
    # 11 입체 겹침
    def bx(x0, x1, y0, y1, z0, z1):
        return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))
    stat = dict(
        board=bx(-115, 115, 3, 173, -BOARD_T, 0), base=bx(-120, 120, 0, K.BASE_TOP, -48, 48),
        꼬치1=sk_solid(*P1, *SK1_Z), 꼬치2=sk_solid(*P2, *SK2_Z),
        고리1=ring_solid(*P1, Z_RING1[0]), 고리2=ring_solid(*P2, Z_RING2[0]),
    )
    worst_v, where = 0.0, ""
    for k in range(8):
        th = 45.0 * k + 5.0
        mov = dict(위기어=g1_asm(th) + handle_solid(th), 아래기어=g2_asm(th))
        for a, ma in mov.items():
            for b, mb in list(stat.items()) + [(kk, vv) for kk, vv in mov.items() if kk != a]:
                if a == "위기어" and b == "꼬치1":
                    continue
                v = vol(ma ^ mb)
                if v > worst_v:
                    worst_v, where = v, f"{a}와 {b}, {th:g}° 일 때"
    rows.append(K.row("부품 겹침 0 (기어를 8가지 각도로 돌려 보며, 꼬치·고리·손잡이·뒤판 포함, V자 이 맞물림 포함)", worst_v < 0.5, f"가장 큰 겹침 {worst_v:.3f} mm³ {where}".rstrip()))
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
            dict(text=f"아래 기어를 {H2} 꼬치에 끼워요. 뒤판에 닿을 때까지 밀어요. 가볍게 돌아야 해요.",
                 add=[dict(kind="print", file="040-gear-bottom.stl", solid=g2_asm(th))]),
            dict(text=f"위 기어를 {H1} 꼬치에 끼워요. 두 기어의 이가 맞물리게 살짝 돌려 가며 밀어요. 팔이 앞으로 와요.",
                 add=[dict(kind="print", file="040-gear-top.stl", solid=g1_asm(th))]),
            dict(text="두 꼬치 앞에 얇은 고리(2 mm)를 1개씩 밀어 넣어요. 기어와 0.5 mm 띄워 기어가 가볍게 돌게 해요.",
                 add=[dict(kind="ring", t=2, solid=ring_solid(*P1, Z_RING1[0])),
                      dict(kind="ring", t=2, solid=ring_solid(*P2, Z_RING2[0]))]),
            dict(text=f"{HANDLE_LEN} mm 꼬치를 위 기어 팔 끝 구멍에 앞에서 꽂아 손잡이로 써요. 뒤끝이 기어 앞면에 닿게 해요.",
                 add=[dict(kind="skewer", len=HANDLE_LEN, at="손잡이", solid=handle_solid(th))]),
            dict(text="손잡이를 잡고 위 기어를 돌려요. 아래 기어가 같은 빠르기로 반대로 돌아요. 이가 V자라서 옆으로 밀리지 않아요.", add=[]),
        ])
