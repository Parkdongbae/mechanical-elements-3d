# 041 비스듬한 톱니 기어(헬리컬, 평행 축) (구멍판·출력만으로) — 이가 비스듬한 기어 둘이 서로 반대로 비틀어져 부드럽게 물려요.
# 따라 만든 3D 모델: src/mm507/models/m041.ts (잇수 20 : 28, 이 폭 12.5 mm, 비틀림 35°)
#
# 모델은 가로축 둘이 위아래로 놓였고, 여기서는 24 번 평기어처럼 뒤판에 수직인 꼬치 둘에 기어를 끼워요(위 K8, 아래 K4).
# 기어 한 장 = 평기어 단면(인벌류트)을 앞뒤로 쌓으면서 한 방향으로만 비튼 모양(40 번 V자와 달리 꺾지 않아요).
#   각도(높이) = 방향 · 비틂 · (높이 / 이 폭)   높이 0(뒷면) ~ F(앞면)
#   피치원에서 이가 기울어진 각 35° 가 두 기어 모두 같아야 해요: tan 35° = 피치 반지름 · (비틂 / 이 폭).
#   작은 기어(반지름 16.7)는 30° 쯤, 큰 기어(반지름 23.3)는 21° 쯤 비틀려요(잇수 비 20 : 28 만큼 달라요).
#   두 기어는 비트는 방향이 서로 반대여야 같은 높이의 단면이 평기어처럼 물려요.
#   이는 뒷면에서 앞면으로 같은 쪽으로만 기울어 서포트 없이 뽑혀요(이끝 기울기 37° 안팎).
#   한쪽으로만 비튼 이는 돌릴 때 기어를 옆(앞뒤)으로 밀어요. 시계로 돌리면 작은 기어는 뒤판 쪽, 큰 기어는 앞 고리 쪽으로 밀려요
#   (반대로 돌리면 서로 바뀌어요). 앞으로 밀리는 쪽 고리는 두꺼운 4 mm 고리를 써서 꼬치를 잡는 길이를 두 배로 해요.
#
# 손잡이 팔은 기어 위에 얹히는데 큰 기어 윗면과 안 닿게 0.6 mm 띄워야 해요. 그러면 한 몸으로는 서포트가 필요해서
# 팔을 따로 뽑고 작은 기어 앞의 육각 돌기에 끼워요(육각이라 같이 돌아요).
#
# 층(뒤판 앞면 = 0, 앞으로 +): 기어 0~12.5 · 받침 12.5~13.1 · 육각 돌기 13.1~16.8 · 팔 13.1~19.1 · (작은 기어) 두꺼운 고리 19.4~23.4 / (큰 기어) 두꺼운 고리 12.8~16.8
import math
from functools import lru_cache

import manifold3d as mf
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 41
NAME = "비스듬한 톱니 기어"
MODEL = "m041"

# ═════════════════ 3D 모델 값 ═════════════════
MODEL_ZA, MODEL_ZB = 20, 28
MODEL_MOD = 0.92 / MODEL_ZB * K.UNIT            # 모듈 1.643 mm
MODEL_DIST = MODEL_MOD * (MODEL_ZA + MODEL_ZB) / 2     # 축 사이 39.4 mm
MODEL_FACE = 0.25 * K.UNIT                      # 이 폭 12.5 mm
MODEL_BETA = 35.0                               # 헬릭스각

# ═════════════════ 기어 치수 ═════════════════
Z1, Z2 = MODEL_ZA, MODEL_ZB                     # 위(작은·손으로 돌리는)·아래(큰) 잇수
H1, H2 = "K8", "K4"                             # 위·아래 꼬치 구멍
P1, P2 = K.hole(H1), K.hole(H2)                 # (0, 90), (0, 50)
C_DIST = P1[1] - P2[1]                          # 두 축 사이 40 mm (구멍 4칸)
M = 2 * C_DIST / (Z1 + Z2)                      # 모듈 1.667
RP1, RP2 = Z1 * M / 2, Z2 * M / 2               # 피치 반지름 16.67, 23.33
RA1, RA2 = RP1 + M, RP2 + M                     # 이끝 반지름
RF1, RF2 = RP1 - 1.25 * M, RP2 - 1.25 * M       # 이뿌리 반지름
BL = 0.2                                        # 이 두께에서 뺀 틈
STEP = 360.0 / Z1
PLAY = (K.TURN_D - K.SKEWER_D) / 2

F = MODEL_FACE                                  # 이 폭 12.5
BETA = MODEL_BETA                               # 피치원 이 기울기 35°
TANB = math.tan(math.radians(BETA))
A1_RAD = TANB * F / RP1                         # 앞면과 뒷면 단면의 비틀림 차이(라디안)
A2_RAD = TANB * F / RP2
A1_DEG, A2_DEG = math.degrees(A1_RAD), math.degrees(A2_RAD)    # 30.1°, 21.5°
HAND1, HAND2 = +1, -1                           # 비틀림 방향(서로 반대)
N_DIV = 48                                      # 층 수(한 층 0.6° 안팎)

# 위 기어 + 육각 돌기
HUB1, RIM1, SPOKE1, NS1 = 8.0, 3.5, 5.0, 4      # 허브 반지름, 이뿌리 테 두께, 바퀴살 폭, 개수
HUB2, RIM2, SPOKE2, NS2 = 9.0, 5.0, 10.0, 4
FLANGE_R = 7.5
FLANGE_T = 0.6                                  # 팔이 큰 기어 윗면에 안 닿게 띄우는 높이
HEX_AF = 11.0                                   # 돌기 육각(마주 보는 변 사이)
HEX_H = 3.7
SOCK_AF = HEX_AF + 0.4
# 팔(따로 출력)
ARM_T = 6.0
SOCK_D = 4.0                                    # 육각 홈 깊이(위에 2 mm 뚜껑)
ARM_L, ARM_W, PAD_R, ARM_HUB = 19.0, 8.0, 5.5, 9.0
HANDLE_LEN = 30
RING_T = 4.0                                    # 두꺼운 멈춤 고리(옆으로 밀리는 힘을 받으니 꼬치를 잡는 길이를 늘림)
Z_ARM0 = F + FLANGE_T                           # 13.1
Z_ARM1 = Z_ARM0 + ARM_T                         # 19.1
Z_RING1 = (Z_ARM1 + 0.3, Z_ARM1 + 0.3 + RING_T)    # 19.4~23.4
Z_RING2 = (F + 0.3, F + 0.3 + RING_T)              # 12.8~16.8
SK1_LEN, SK2_LEN = 35, 30
SK_BACK = 2.0
BOARD_T = K.BOARD_T
SK1_Z = (-BOARD_T - SK_BACK, SK1_LEN - BOARD_T - SK_BACK)   # (-8, 27)
SK2_Z = (-BOARD_T - SK_BACK, SK2_LEN - BOARD_T - SK_BACK)   # (-8, 22)
TH_VIEW = 20.0                                  # 그림·조립 단계에서 위 기어를 돌려 둔 각(도)
ROT = -90.0                                     # 기어 쪽 좌표(둘째 기어가 +x)를 뒤판 좌표(둘째 기어가 아래)로 돌리는 각
HAND_FORCE = 5.0                                # 손으로 손잡이를 미는 힘(N, 어림)
SLACK_B = Z_RING2[0] - F                        # 큰 기어가 앞뒤로 놀 수 있는 거리(앞쪽, 고리까지)
SLACK_A = Z_RING1[0] - Z_ARM1                   # 작은 기어(팔 포함)가 앞으로 놀 수 있는 거리


# ═════════════════ 기어 함수(24 번에서 베껴 옴) ═════════════════
@lru_cache(None)
def spur_outline(z, m, bl=BL):
    return K.gear(z, m, bl=bl)


def spur_body(z, m, bl=BL, hub_r=HUB2, rim=RIM2, n_spoke=NS2, spoke_w=SPOKE2):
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


# ═════════════════ 한 방향 비틀림 ═════════════════
TW = {1: HAND1 * A1_DEG, 2: HAND2 * A2_DEG}     # 앞면과 뒷면 사이 비틀림(도)
RPG = {1: RP1, 2: RP2}
RAG = {1: RA1, 2: RA2}


def phi_deg(z, g):
    """높이 z(0~F)에서 기어 g 의 단면을 돌린 각(도). 뒷면 0, 앞면 TW"""
    return TW[g] * z / F


def beta_at(g):
    """피치원에서 이가 기울어진 각(도, 부호 포함). 높이와 상관없이 같아요(한 방향 비틀림)."""
    return math.degrees(math.atan(RPG[g] * math.radians(TW[g] / F)))


def plan_of(g):
    if g == 1:
        return spur_body(Z1, M, hub_r=HUB1, rim=RIM1, n_spoke=NS1, spoke_w=SPOKE1)
    return spur_body(Z2, M, hub_r=HUB2, rim=RIM2, n_spoke=NS2, spoke_w=SPOKE2)


def helical(plan, twist):
    """평면 모양을 0~F 로 올리면서 앞면이 twist 도 돌아가게 비틀어요(받침 없음)."""
    return K.CM.cross_section(plan).extrude(F, n_divisions=N_DIV - 1, twist_degrees=twist)


def sect_plan(z, g):
    """높이 z 의 단면 이론 모양(기어 쪽 좌표)"""
    return affinity.rotate(plan_of(g), phi_deg(z, g), origin=(0, 0))


# ═════════════════ 팔·돌기 ═════════════════
def arm_outer():
    g = LineString([(0, 0), (0, ARM_L)]).buffer(ARM_W / 2, 48)
    return unary_union([g, Point(0, 0).buffer(ARM_HUB, 64), Point(0, ARM_L).buffer(PAD_R, 48)])


def arm_plan():
    return arm_outer().difference(K.turn_hole()).difference(K.fit_hole(0, ARM_L))


def arm_solid_flat():
    """뽑는 자세: 바닥에 눕혀(z 0~6), 위쪽 2 mm 가 뚜껑(홈은 바닥 쪽)"""
    body = K.prism(arm_plan(), 0.0, ARM_T)
    sock = K.prism(K.hex_shape(across=SOCK_AF), -1.0, SOCK_D)
    return body - sock


def boss_plan():
    return K.hex_shape(across=HEX_AF).difference(K.turn_hole())


def gear1_solid():
    """뽑는 자세: 뒷면이 바닥. 앞면 위에 받침 원판(0.6)과 육각 돌기(3.7)가 서요."""
    flange = K.prism(Point(0, 0).buffer(FLANGE_R, 64).difference(K.turn_hole()), F - 0.01, Z_ARM0)
    boss = K.prism(boss_plan(), Z_ARM0 - 0.01, Z_ARM0 + HEX_H)
    return helical(plan_of(1), TW[1]) + flange + boss


def gear2_solid():
    return helical(plan_of(2), TW[2])


def arm_print():
    """뽑는 자세: 육각 홈이 위로 열리게 뒤집어 눕혀요(바닥 쪽 2 mm 가 뚜껑이라 홈 천장을 받침 없이 만들어요)"""
    return arm_solid_flat().rotate((180.0, 0.0, 0.0)).translate((0.0, 0.0, ARM_T))


def arm_solid():
    """조립 자리의 팔(기어 쪽 좌표, 기어 중심 원점)"""
    return arm_solid_flat().translate((0.0, 0.0, Z_ARM0))


# ═════════════════ 조립 입체(뒤판 좌표) ═════════════════
def th2_of(th1):
    return mesh_phase(Z1, Z2, th1)


def g1_asm(th1=TH_VIEW):
    return gear1_solid().rotate((0.0, 0.0, th1 + ROT)).translate((P1[0], P1[1], 0.0))


def g2_asm(th1=TH_VIEW, slide=0.0):
    """slide = 큰 기어가 앞으로 밀린 거리. 같은 맞물림을 지키려고 각도도 보정해요."""
    ang = th2_of(th1) + ROT + slide * TW[2] / F
    return gear2_solid().rotate((0.0, 0.0, ang)).translate((P2[0], P2[1], slide))


def arm_asm(th1=TH_VIEW):
    return arm_solid().rotate((0.0, 0.0, th1 + ROT)).translate((P1[0], P1[1], 0.0))


def sk_solid(x, y, z0, z1):
    return K.prism(Point(x, y).buffer(K.SKEWER_D / 2, 32), z0, z1)


def ring_solid(x, y, z0, t=RING_T):
    return K.prism(Point(x, y).buffer(K.RING_OD / 2, 48).difference(Point(x, y).buffer(K.RING_D / 2, 48)), z0, z0 + t)


def handle_pt(th1=TH_VIEW):
    a = math.radians(90.0 + th1 + ROT)
    return (P1[0] + ARM_L * math.cos(a), P1[1] + ARM_L * math.sin(a))


def handle_solid(th1=TH_VIEW):
    hx, hy = handle_pt(th1)
    return sk_solid(hx, hy, Z_ARM0, Z_ARM0 + HANDLE_LEN)


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="041-gear-top.stl", label=f"위 기어(이 {Z1}개, 비스듬한 이) + 육각 돌기(한 몸)", count=1, make=gear1_solid,
         pose="기어 뒷면(돌기 반대쪽)을 바닥에 놓고 뽑아요. 이가 비스듬해도 위로 갈수록 한쪽으로만 조금씩 밀려서 서포트(공중에 뜬 곳을 받치는 임시 기둥) 필요 없음"),
    dict(file="041-gear-bottom.stl", label=f"아래 기어(이 {Z2}개, 반대로 비스듬한 이)", count=1, make=gear2_solid,
         pose="한쪽 면을 바닥에 놓고 뽑아요. 서포트 필요 없음"),
    dict(file="041-arm.stl", label="손잡이 팔(육각 홈 + 꼬치 구멍)", count=1, make=arm_print,
         pose="육각 홈이 위로 열리게 뒤집어 눕혀서 뽑아요(바닥 쪽 2 mm 가 뚜껑). 서포트 필요 없음"),
]
SKEWERS = [
    dict(len=SK1_LEN, count=1, use="위 기어 축 (뒤로 2 mm, 앞에 두꺼운 고리)", at=[H1]),
    dict(len=SK2_LEN, count=1, use="아래 기어 축 (뒤로 2 mm, 앞에 두꺼운 고리)", at=[H2]),
    dict(len=HANDLE_LEN, count=1, use="손잡이(팔 끝 구멍에 꽂음)", at=[]),
]
RINGS = {2: 0, 4: 2}
BUY = []

GUIDE = dict(
    principle=f"기어의 이(톱니)를 비스듬하게 기울이면 이가 한꺼번에 닿지 않고 조금씩 차례로 닿아서 조용하고 부드럽게 돌아요. "
              f"두 기어는 이가 서로 반대로 비스듬해야 맞물려요. 이가 {Z1}개인 작은 기어를 한 바퀴 돌리면 이가 {Z2}개인 큰 기어는 반대 방향으로 한 바퀴가 못 돼요. "
              f"그런데 한쪽으로만 비스듬한 이는 돌릴 때 기어를 옆으로 밀어요. 이 밀림은 뒤판과 두꺼운 고리가 받아 줘요. "
              f"(말 풀이: 피치원 = 두 기어가 서로 굴러 닿는 가상의 원, 모듈 = 이의 크기를 나타내는 수, 백래시 = 이 사이의 헐거운 틈.)",
    steps=[
        f"꼬치를 {SK1_LEN} mm 1개, {SK2_LEN} mm 1개, {HANDLE_LEN} mm 1개로 잘라요. 자른 끝은 사포로 다듬어요.",
        f"뒤판 뒤에서 {H1} 구멍에 {SK1_LEN} mm 꼬치를, {H2} 구멍에 {SK2_LEN} mm 꼬치를 꼭 끼워요. 꼬치 뒤끝은 뒤판 뒷면에서 2 mm 나와요.",
        f"아래 기어(큰 것)를 {H2} 꼬치에 끼워요. 뒤판에 닿을 때까지 밀어요. 가볍게 돌아야 해요.",
        f"위 기어(육각 돌기가 있는 작은 것)를 {H1} 꼬치에 끼워요. 육각 돌기가 앞으로 오게 하고, 두 기어의 이가 맞물리게 살짝 돌려 가며 밀어요. 앞에서 볼 때 두 기어의 이가 기울어진 방향이 서로 반대(거울에 비친 모양)이면 맞게 낀 거예요.",
        f"손잡이 팔의 육각 홈을 위 기어의 육각 돌기에 끼워요. 팔 끝이 위를 보게 해요. 팔은 아래 기어 윗면에 안 닿고 조금 떠 있어요.",
        "두 꼬치 앞에 두꺼운 고리(4 mm)를 1개씩 밀어 넣어요. 위 기어 쪽은 팔 앞에, 아래 기어 쪽은 기어 앞에 넣고, 기어와 고리 사이에 종이 두세 장 두께쯤 틈이 있어야 가볍게 돌아요. 고리가 앞으로 밀려 나오지 않게 꼭 눌러 끼워요.",
        f"{HANDLE_LEN} mm 꼬치를 팔 끝 구멍에 앞에서 꽂아요. 꼬치 뒤끝이 팔 뒷면과 나란하게 해요.",
        "손잡이를 잡고 위 기어를 시계 방향으로 돌려요. 아래 기어가 반대로, 더 느리게 돌아요.",
    ],
    ask=[f"위 기어(이 {Z1}개)를 한 바퀴 돌리면 아래 기어(이 {Z2}개)는 어느 쪽으로 몇 바퀴쯤 돌까요? 곧은 이 기어(평기어)와 비교하면 소리와 부드러움이 어떻게 다를까요?",
         "손잡이를 놓고 아래 기어를 손가락으로 돌려 보세요. 두 기어가 옆으로 밀리는 느낌이 나는지, 돌리는 방향을 바꾸면 밀리는 쪽도 바뀌는지 살펴봐요."],
    simplify=[
        f"3D 모델은 가로축 둘이 위아래로 놓였고(축 사이 {MODEL_DIST:.1f} mm), 여기서는 뒤판에 수직인 꼬치 둘에 기어를 끼워요(평기어와 같은 방식). 위 {H1}, 아래 {H2}, 축 사이 {C_DIST:g} mm(구멍 4칸)로 맞췄어요. "
        f"축 사이를 구멍 칸에 맞추려고 이의 크기(모듈)를 모델보다 조금 키웠어요(기어 지름이 1.4퍼센트쯤 커져요). 잇수는 {Z1}개와 {Z2}개 그대로라서 속도 비는 같아요.",
        f"모델의 이 폭은 {F:g} mm, 이가 기울어진 각은 {BETA:g}° 예요. 같은 값으로 만들었어요. 기어마다 앞면과 뒷면의 비틀린 각은 달라요(작은 기어 {A1_DEG:.0f}°, 큰 기어 {A2_DEG:.0f}°). 이가 기울어진 각이 같으려면 지름이 작은 기어를 더 비틀어야 해요.",
        f"3D 모델의 기어는 속이 꽉 찬 판이에요. 출력할 때 재료가 많이 들어서 바퀴살과 창을 냈어요(창도 이와 같이 비틀려요). 이 모양은 그대로예요.",
        f"출력할 때 이 두께를 기어마다 {BL} mm 씩 깎아 이 사이에 틈(백래시)을 줬어요.",
        "모델에는 손잡이가 없어요. 손잡이 팔을 따로 뽑아 위 기어 앞 육각 돌기에 끼우고 거기에 꼬치 손잡이를 꽂아요. 팔을 기어에 한 몸으로 붙이면 큰 기어 윗면에 닿거나 받침 없이는 못 뽑아서 갈랐어요.",
        "모델은 기어가 축에 끼어 같이 돌지만, 여기서는 꼬치가 뒤판에 꼭 끼어 멈춰 있고 기어가 그 둘레를 돌아요. 모델의 받침 기둥·끝 고리·회전 화살표·이름표는 만들지 않았어요.",
    ],
    note="두 기어 모두 뒷면을 바닥에 놓고 뽑아요. 프린터는 얇은 층(한 겹)을 위로 쌓는데, 이가 한쪽으로만 기울어 위 층이 아래 층에 조금씩 걸쳐 올라가니 서포트(공중에 뜬 곳을 받치는 임시 기둥) 없이 뽑혀요. "
         "이가 가늘어서 출력 프로그램(슬라이서)에서 속 채우기를 20퍼센트 이상, 바깥벽을 3겹 이상으로 하길 권해요. "
         "두 기어는 같은 프린터·같은 설정으로 뽑아야 이가 잘 맞아요. 이 사이가 너무 빡빡하면 이 옆면을 사포로 살짝 문질러요. "
         "위 기어와 아래 기어는 비틀린 방향이 서로 반대(거울 모양)이니 바꿔 끼우지 않게 이름을 써 두세요.",
)

SIDE_LO = -12.0


# ═════════════════ 그림 ═════════════════
def _p1(th=TH_VIEW):
    """위 기어 앞면 단면 앞모습, 뒤판 좌표"""
    return affinity.translate(affinity.rotate(plan_of(1), th + ROT + TW[1], origin=(0, 0)), *P1)


def _p2(th=TH_VIEW):
    return affinity.translate(affinity.rotate(plan_of(2), th2_of(th) + ROT + TW[2], origin=(0, 0)), *P2)


def _arm(th=TH_VIEW):
    return affinity.translate(affinity.rotate(arm_plan(), th + ROT, origin=(0, 0)), *P1)


def _boss(th=TH_VIEW):
    return affinity.translate(affinity.rotate(boss_plan(), th + ROT, origin=(0, 0)), *P1)


def _handle_c(th=TH_VIEW):
    hx, hy = handle_pt(th)
    return Point(hx, hy).buffer(K.SKEWER_D / 2, 32)


def _side(f, ox, oy, sc, which, label):
    """옆모습: 축 자리를 지나는 자름면(왼쪽 = 뒤판). 기어 위에 피치원에서 이가 지나가는 길(비스듬한 줄)을 그려요"""
    f.at(ox, oy, sc)
    top1 = which == 1
    g = 1 if top1 else 2
    ra = -(RAG[g] + 2.0)
    top = ARM_L + PAD_R + 8.0 if top1 else RAG[2] + 3.0
    f.path(box(-BOARD_T, ra, 0, top), "#e8d3b0", "#9a7b4f", 1.2)
    f.printed(box(0, -RAG[g], F, RAG[g]), 0.9)
    for k in range(-2, 3):                    # 피치원에서 이 한 줄이 지나가는 선(펼친 모양: 가로 = 두께, 세로 = 피치 호)
        pts = [(z, RPG[g] * math.radians(phi_deg(z, g)) - k * math.pi * M + 2.0) for z in [F * i / 20 for i in range(21)]]
        pts = [(x, y) for x, y in pts if -RAG[g] < y < RAG[g]]
        if len(pts) > 1:
            f.polyline(pts, "#7c2d12", 1.0)
    if top1:
        f.printed(box(F - 0.01, -FLANGE_R, Z_ARM0, FLANGE_R), 0.9)
        f.printed(box(Z_ARM0, -HEX_AF / 2, Z_ARM0 + HEX_H, HEX_AF / 2), 0.9)
        f.printed(box(Z_ARM0, -ARM_HUB, Z_ARM1, ARM_L + PAD_R), 1.0, "hp2", 1.0)
        f.path(box(Z_ARM0, -SOCK_AF / 2, Z_ARM0 + SOCK_D, SOCK_AF / 2), "#ffffff", "#9a3412", 0.8)
        f.printed(box(Z_ARM0, -HEX_AF / 2, Z_ARM0 + HEX_H, HEX_AF / 2), 0.9)
        sz, rg = SK1_Z, Z_RING1
        f.path(box(Z_ARM0, ARM_L - K.SKEWER_D / 2, Z_ARM0 + HANDLE_LEN, ARM_L + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    else:
        sz, rg = SK2_Z, Z_RING2
    f.path(box(sz[0], -K.SKEWER_D / 2, sz[1], K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    f.printed(box(rg[0], -K.RING_OD / 2, rg[1], K.RING_OD / 2), 1.0, sw=0.9)
    f.text(-BOARD_T / 2, ra - 4.5, "뒤판 6", "s")
    f.text(F / 2 + 10, ra - 9.5, f"기어 {F:g}", "s")
    f.text(rg[1] + 2.0, -K.RING_OD / 2 - 3.5, f"고리 {RING_T:g}", "s", "start")
    f.text(sz[1] + 2.0, -1.0, f"꼬치 {SK1_LEN if top1 else SK2_LEN} mm", "s", "start")
    if top1:
        f.text(Z_ARM1 + 2.0, ARM_L + PAD_R + 1.5, f"팔 {ARM_T:g}", "s", "start")
        f.text(Z_ARM0 + HANDLE_LEN + 2.0, ARM_L - 1.0, f"손잡이 꼬치 {HANDLE_LEN} mm", "s", "start")
    f.text(-BOARD_T, top + 5.0, label, "t", "start")


def draw_assembly():
    f = K.Fig(1020, 1010)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습(구멍판)", "h", "start", px=True)
    sc = 4.4
    ox, oy = 410, 52 + 140 * sc
    f.at(ox, oy, sc)
    f.board(cols=("E", "Q"), rows=(1, 12))
    f.printed(_p2(), 0.92)
    f.printed(_p1(), 0.92)
    f.path(Point(*P1).buffer(RP1, 128), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.path(Point(*P2).buffer(RP2, 128), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.printed(_arm(), 1.0, "hp2", 1.0)
    f.path(_handle_c(), "#c8a165", "#6b4f2a", 1.0)
    f.skewer_end(P1[0], P1[1], H1, dy=-9.5)
    f.skewer_end(P2[0], P2[1], H2, dy=-9.5)
    f.arc_arrow(P1[0], P1[1], RA1 + 4.5, 20, -50)
    f.arc_arrow(P2[0], P2[1], RA2 + 4.5, 160, 230)
    f.text(P1[0] - 46, P1[1] + 26, f"위 기어 이 {Z1}개(시계)", "t")
    f.text(P2[0] + 52, P2[1] - 22, f"아래 기어 이 {Z2}개(반시계)", "t")
    hx, hy = handle_pt()
    f.label(hx, hy, hx + 22, hy + 16, "손잡이 꼬치", "start")
    f.dimension(P1[0] + 38, P1[1], P2[0] + 38, P2[1], f"축 사이 {C_DIST:g} mm", (14, 0))
    base = oy - 13 * sc + 26
    f.text(20, base + 30, "주황 빗금 = 출력 부품(앞면 모양: 이가 곧게 선 단면), 갈색 원 = 꼬치 끝, 주황 점선 = 피치원, 파란 글자 = 꽂는 구멍 이름.", "s", "start", px=True)
    f.text(20, base + 48, f"꼬치: {H1} 에 {SK1_LEN} mm, {H2} 에 {SK2_LEN} mm, 손잡이 {HANDLE_LEN} mm. 두꺼운 고리(4 mm) 2개. 이는 앞뒤로 갈수록 비틀려요(위 {A1_DEG:.0f}°, 아래 {A2_DEG:.0f}°, 서로 반대 방향).", "s", "start", px=True)
    f.text(20, base + 66, f"잇수가 {Z1}개와 {Z2}개라서 위 기어가 한 바퀴 돌면 아래 기어는 {Z1 / Z2:.2f} 바퀴, 반대로 돌아요.", "s", "start", px=True)
    top = base + 100
    f.text(20, top, "옆모습: 축 자리를 지나는 자름면 (왼쪽이 뒤판, 갈색 선 = 피치원에서 이가 지나가는 길: 한쪽으로 비스듬)", "h", "start", px=True)
    sv = 4.0
    oy_s = top + 36 + sv * (ARM_L + PAD_R + 8 + 6)
    _side(f, 60 + sv * BOARD_T, oy_s, sv, 1, "위 기어 + 팔")
    _side(f, 560 + sv * BOARD_T, oy_s, sv, 2, "아래 기어")
    f.h = oy_s + sv * (RA2 + 2 + 12)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def _unrolled(f, ox, oy, sc, g, title):
    """피치원을 펼친 이의 길(가로 = 기어 두께, 세로 = 피치원 둘레)"""
    f.at(ox, oy, sc)
    pitch = math.pi * M
    f.text(ox + sc * F / 2, oy - sc * 2.3 * pitch - 12, title, "t", px=True)
    f.path(box(0, -2.0 * pitch, F, 2.0 * pitch), "#fff7ed", "#9a7b4f", 1.0)
    for k in range(-4, 4):
        pts = [(z, RPG[g] * math.radians(phi_deg(z, g)) + k * pitch + pitch / 2) for z in [F * i / 40 for i in range(41)]]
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
    f = K.Fig(1020, 780)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 3개와 꼬치 자르기 표", "h", "start", px=True)
    s1 = 3.0
    f.at(190, 190, s1)
    f.text(190, 62, f"① 위 기어 1개 (이 {Z1}개)", "t", px=True)
    f.printed(plan_of(1), 0.95)
    f.path(boss_plan(), "none", "#9a3412", 1.0, 1.0)
    f.path(Point(0, 0).buffer(RP1, 128), "none", "#c2410c", 0.6, 1.0, dash="2 2")
    f.dimension(-RA1, -RA1 - 6, RA1, -RA1 - 6, f"이끝 지름 {2 * RA1:.1f}", (0, 14))
    f.label(HEX_AF / 2 * 0.7, HEX_AF / 2 * 0.5, RA1 + 4, 10, f"육각 돌기 {HEX_AF:g}", "start")
    f.label(-HUB1 * 0.5, 0, -RA1 - 2, 6, f"꼬치 구멍 지름 {K.TURN_D:g}", "end")
    f.text(190, 190 + s1 * RA1 + 62, f"앞면 모양. 기어 두께 {F:g}, 받침 원판 {FLANGE_T:g}, 돌기 {HEX_H:g}. 모듈(이의 크기) {M:.3f}", "s", px=True)
    f.at(530, 190, s1)
    f.text(530, 62, f"② 아래 기어 1개 (이 {Z2}개)", "t", px=True)
    f.printed(plan_of(2), 0.95)
    f.path(Point(0, 0).buffer(RP2, 128), "none", "#c2410c", 0.6, 1.0, dash="2 2")
    f.dimension(-RA2, -RA2 - 6, RA2, -RA2 - 6, f"이끝 지름 {2 * RA2:.1f}", (0, 14))
    f.label(-HUB2 * 0.5, 0, -RA2 - 2, 14, f"꼬치 구멍 지름 {K.TURN_D:g}", "end")
    f.label(RF2 * 0.7, -RF2 * 0.3, RA2 + 3, -RA2 * 0.5, f"바퀴살 창(살 {SPOKE2:g})", "start")
    f.text(530, 190 + s1 * RA2 + 62, f"앞면 모양. 기어 두께 {F:g}. 모듈 {M:.3f}", "s", px=True)
    f.at(880, 190, 2.8)
    f.text(880, 62, "③ 손잡이 팔 1개", "t", px=True)
    f.printed(arm_plan().difference(K.hex_shape(across=SOCK_AF)), 1.0, "hp2", 1.0)
    f.path(K.hex_shape(across=SOCK_AF), "#ffffff", "#9a3412", 1.0)
    f.label(0, ARM_L, 14, ARM_L + 14, f"손잡이 꼬치 구멍 지름 {K.FIT_D:g}(축에서 {ARM_L:g})", "end")
    f.label(-5, -8, -22, -30, f"육각 홈 {SOCK_AF:g}, 깊이 {SOCK_D:g}", "end")
    f.text(880, 190 + 2.8 * 14 + 40, f"두께 {ARM_T:g}. 홈 위 뚜껑 {ARM_T - SOCK_D:g}", "s", px=True)
    # 펼친 이의 길
    _unrolled(f, 60, 560, 6.0, 1, "위 기어: 이의 길")
    _unrolled(f, 290, 560, 6.0, 2, "아래 기어: 이의 길(반대)")
    f.text(60, 560 + 6.0 * 2.0 * math.pi * M + 40, f"펼친 피치원. 이는 앞으로 갈수록 한쪽으로 기울어요(피치원 기울기 {BETA:g}°). 두 기어는 기울어진 쪽이 반대예요.", "s", "start", px=True)
    # 표
    x0, y0 = 560, 450
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 28 + 36 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개" + (f"  : {', '.join(sk['at'])}" if sk["at"] else "  (팔 끝 구멍)"), "t", "start", px=True)
        f.text(x0 + 8, yy + 17, sk["use"], "s", "start", px=True)
    yy = y0 + 28 + 36 * len(SKEWERS) + 6
    f.text(x0, yy, f"고리 두꺼운 것(4 mm): {RINGS[4]}개(꼬치마다 1개)", "t", "start", px=True)
    f.text(x0, yy + 22, f"얇은 것(2 mm) {RINGS[2]}개. 더 살 것: 없음(고무줄·끈 안 써요).", "t", "start", px=True)
    f.text(x0, yy + 44, f"모두 256 mm 출력판 안에 들어가요(가장 큰 것 지름 {2 * RA2:.0f} mm).", "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    p1, p2, arm, hc = _p1(), _p2(), _arm(), _handle_c()
    ringa = Point(*P1).buffer(K.RING_OD / 2 - 0.2, 48)
    ringb = Point(*P2).buffer(K.RING_OD / 2 - 0.2, 48)
    ax = [("뒤판", BOARD_T, "board")]
    steps = [
        dict(cap=f"{H1} 구멍에 꼬치 {SK1_LEN} mm, {H2} 구멍에 꼬치 {SK2_LEN} mm 를 뒤에서 꽂아요. 뒤끝은 뒤판 뒷면에서 2 mm 나와요.",
             sk=[H1, H2], stack=ax + [(f"앞으로 {SK1_Z[1]:g}, {SK2_Z[1]:g}", 17, "gap")], stack_title="꼬치 옆모습"),
        dict(cap=f"아래 기어(큰 것)를 {H2} 꼬치에 끼워요. 뒤판에 닿게 밀어요.",
             new=[p2], sk_old=[H1, H2],
             stack=ax + [(f"아래 기어 {F:g}", F, "new")], stack_title="아래 기어 옆모습"),
        dict(cap=f"위 기어(작은 것)를 {H1} 꼬치에 끼워요. 두 기어의 이가 맞물리게 살짝 돌려 가며 밀어요.",
             new=[p1], old=[p2], sk_old=[H1, H2],
             stack=ax + [(f"위 기어 {F:g}", F, "new"), (f"받침 {FLANGE_T:g}", FLANGE_T, "new"), (f"돌기 {HEX_H:g}", HEX_H, "new")], stack_title="위 기어 옆모습"),
        dict(cap="손잡이 팔의 육각 홈을 위 기어 앞 육각 돌기에 끼워요. 팔은 아래 기어에 안 닿고 조금 떠 있어요.",
             new=[arm], old=[p1, p2], sk_old=[H1, H2],
             stack=ax + [(f"기어 {F:g}", F, "old"), (f"받침 {FLANGE_T:g}", FLANGE_T, "old"), (f"팔 {ARM_T:g}", ARM_T, "new")], stack_title="위 기어 옆모습"),
        dict(cap="두 꼬치 앞에 두꺼운 고리(4 mm)를 1개씩 끼워요. 위 기어 쪽은 팔 앞에, 아래 기어 쪽은 기어 앞에 넣어요.",
             new=[ringa, ringb], old=[p1, arm, p2], sk_old=[H1, H2],
             stack=ax + [(f"기어 {F:g}", F, "old"), ("", SLACK_B, "gap"), (f"고리 {RING_T:g}", RING_T, "new")], stack_title="아래 기어 쪽 옆모습"),
        dict(cap=f"팔 끝 구멍에 꼬치 {HANDLE_LEN} mm 를 앞에서 꽂아 손잡이로 써요. 꼬치 뒤끝은 팔 뒷면과 나란해요.",
             new=[hc.buffer(0.4)], old=[p1, arm, p2, ringa, ringb], sk_old=[H1, H2],
             stack=[("팔", ARM_T, "old"), (f"손잡이 꼬치 앞으로 {HANDLE_LEN - ARM_T:g}", HANDLE_LEN - ARM_T, "new")], stack_title="손잡이 꼬치 옆모습", rod=False),
        dict(cap="손잡이를 잡고 위 기어를 시계 방향으로 돌려요. 아래 기어가 반대로, 더 느리게 돌아요.",
             old=[p1, arm, p2, ringa, ringb, hc], sk_old=[H1, H2],
             spin=[(P1[0], P1[1], RA1 + 4.5, 20, -50), (P2[0], P2[1], RA2 + 4.5, 160, 230)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("E", "Q"), rows=(1, 12), turn=0, per_row=3, pw=330,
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


def axial_push(g, omega, driver):
    """기어 g 가 받는 앞뒤 밀림(접선 힘에 곱할 비율, 앞 = +). omega = 앞에서 본 도는 방향(반시계 +).
    이가 닿는 면의 수직 방향에서 구해요: 돌리는 쪽(구동)은 도는 방향과 반대로, 돌려지는 쪽은 도는 방향으로 접선 힘이 걸려요."""
    tb = RPG[g] * math.radians(TW[g] / F)                  # 피치원에서 이 기울기(부호 포함)
    return (omega * tb) if driver else (-omega * tb)


def check():
    rows = []
    names = [K.name_of(*P1), K.name_of(*P2)]
    rows.append(K.row("축 자리가 뒤판 구멍 위", names == [H1, H2] and abs(P1[0] - P2[0]) < 1e-9, f"{H1}({P1[0]:g}, {P1[1]:g}), {H2}({P2[0]:g}, {P2[1]:g})"))
    rows.append(K.row("축 사이 거리 = 두 피치 반지름의 합 = 구멍 4칸, 잇수 20개와 28개", abs(M * (Z1 + Z2) / 2 - C_DIST) < 1e-9 and abs(C_DIST - 40.0) < 1e-9 and (Z1, Z2) == (20, 28) and abs(RP1 + RP2 - C_DIST) < 1e-9,
                      f"{M:.4f} 곱하기 {Z1 + Z2} 나누기 2 = {M * (Z1 + Z2) / 2:.2f} mm (3D 모델 축 사이 {MODEL_DIST:.1f} mm, 모듈 {MODEL_MOD:.3f} 에서 {M:.3f} 로)"))
    # 1 비틀림 각·방향
    b1, b2 = beta_at(1), beta_at(2)
    rows.append(K.row("피치원 이 기울기 35°(모델 35°), 두 기어가 같은 각, 이 폭 12.5 mm = 모델",
                      abs(abs(b1) - BETA) < 0.01 and abs(abs(b2) - BETA) < 0.01 and abs(F - MODEL_FACE) < 1e-9,
                      f"위 기어 {abs(b1):.2f}° · 아래 기어 {abs(b2):.2f}° · 앞뒤 비틀림 위 {A1_DEG:.1f}° 아래 {A2_DEG:.1f}° · 이 폭 {F:g} mm"))
    rows.append(K.row("두 기어의 비틀림 방향이 서로 반대, 비틀림 크기의 비 = 잇수의 비(20 대 28)",
                      b1 * b2 < 0 and HAND1 == -HAND2 and abs(TW[1] / TW[2] + Z2 / Z1) < 1e-9 and abs(abs(TW[2] / TW[1]) - Z1 / Z2) < 1e-9,
                      f"위 기어 앞면이 반시계로 {A1_DEG:.1f}°, 아래 기어 앞면이 시계로 {A2_DEG:.1f}° 돌아가 있고, 두 비틀림의 비 {abs(TW[2] / TW[1]):.4f} 는 잇수의 비({Z1} 대 {Z2}) {Z1 / Z2:.4f} 와 같음"))
    # 2 실제 입체의 단면이 이론대로 비틀렸나
    sg = {1: gear1_solid(), 2: gear2_solid()}
    worst_iou, detail = 1.0, ""
    for z in (0.3, 3.0, 6.25, 9.0, F - 0.3):
        for g in (1, 2):
            got = _poly_of(sg[g].slice(z))
            exp = sect_plan(z, g)
            iou = got.intersection(exp).area / got.union(exp).area
            if iou < worst_iou:
                worst_iou, detail = iou, f"높이 {z:g} {'위' if g == 1 else '아래'} 기어"
    rows.append(K.row("입체를 잘라 본 단면이 이론 단면(비틀린 평기어)과 99퍼센트 이상 같음", worst_iou > 0.99, f"가장 낮은 겹침비 {worst_iou:.4f} ({detail}), 나눈 단면 {N_DIV}개"))
    # 3 여러 높이에서 한 바퀴 내내 겹치지 않고 물림
    n = Z1 * 8
    zs = (0.0, F / 4, F / 2, 3 * F / 4, F)
    ov, gmin = 0.0, 9e9
    for z in zs:
        p1, p2 = phi_deg(z, 1), phi_deg(z, 2)
        for i in range(n):
            th = 360.0 * (i + 0.37) / n
            g1 = affinity.rotate(spur_outline(Z1, M, BL), th + p1, origin=(0, 0))
            g2 = affinity.translate(affinity.rotate(spur_outline(Z2, M, BL), th2_of(th) + p2, origin=(0, 0)), C_DIST, 0.0)
            ov = max(ov, g1.intersection(g2).area)
            gmin = min(gmin, g1.distance(g2))
    rows.append(K.row(f"높이 {len(zs)}곳에서 위 기어 한 바퀴({n} 자세)에서 두 기어 단면이 겹치지 않고 물림", ov < 1e-6, f"겹친 넓이 최대 {ov:.6f} 제곱밀리미터, 가장 가까운 거리 {gmin:.3f} mm"))
    # 4 백래시, 축이 놀아도
    fa = [free_arc(th + phi_deg(zz, 1)) for th in [STEP * k / 8 + 0.31 for k in range(8)] for zz in (0.0, F)]
    ok = all(a is not None for a in fa)
    arcs = [(b - a) * math.pi / 180 * RP2 / 2 for a, b in fa if a is not None]
    rows.append(K.row("백래시(큰 기어 피치원에서 한쪽) 0.15~0.25 mm", ok and 0.15 <= min(arcs) and max(arcs) <= 0.25, f"{min(arcs):.3f}~{max(arcs):.3f} mm (이 두께를 기어마다 {BL} mm 깎음)" if ok else "겹침"))
    worst, bl_min = 0.0, 9e9
    for dc in (C_DIST - 2 * PLAY, C_DIST + 2 * PLAY):
        for zz in (0.0, F / 2, F):
            for k in range(8):
                th = STEP * k / 8 + 0.31 + phi_deg(zz, 1)
                g1 = affinity.rotate(spur_outline(Z1, M, BL), th, origin=(0, 0))
                g2 = affinity.translate(affinity.rotate(spur_outline(Z2, M, BL), th2_of(th), origin=(0, 0)), dc, 0.0)
                worst = max(worst, g1.intersection(g2).area)
                fr = free_arc(th, dc)
                bl_min = min(bl_min, (fr[1] - fr[0]) * math.pi / 180 * RP2 / 2) if fr is not None else -1.0
    rows.append(K.row("꼬치 둘레 헐거움(한쪽 0.2) 때문에 축 사이가 아래위로 0.4 mm 달라도 높이 3곳에서 안 겹침", worst < 1e-6 and bl_min > 0.0,
                      f"축 사이 {C_DIST - 2 * PLAY:.1f} mm 와 {C_DIST + 2 * PLAY:.1f} mm 에서 겹침 {worst:.6f} 제곱밀리미터, 가장 좁을 때 노는 거리 {bl_min:.3f} mm"))
    # 5 속도 비
    ths = [0.4 * k for k in range(16)]
    cs = []
    for th in ths:
        fr = free_arc(th + phi_deg(F / 2, 1))
        cs.append(th2_of(th + phi_deg(F / 2, 1)) + (fr[0] + fr[1]) / 2 if fr else float("nan"))
    slope = (cs[-1] - cs[0]) / (ths[-1] - ths[0])
    rows.append(K.row("속도 비 = 잇수의 비(아래 기어는 위 기어의 0.714 배), 방향 반대", abs(slope + Z1 / Z2) < 0.004,
                      f"맞물린 채 잰 값 {slope:.4f}(음수는 반대 방향), 잇수로 구한 값 {-Z1 / Z2:.4f}, 위 기어 한 바퀴에 아래 기어 {abs(slope):.3f} 바퀴"))
    # 6 한 방향 비틀림 → 옆으로 미는 힘, 받는 곳
    ft = HAND_FORCE * ARM_L / RP1                                  # 작은 기어 피치원에서 이를 미는 힘(N)
    fz1 = axial_push(1, -1, True) * ft                             # 위 기어(시계 = −1, 구동)
    fz2 = axial_push(2, +1, False) * ft                            # 아래 기어(반시계 = +1, 돌려짐)
    fz1r = axial_push(1, +1, True) * ft                            # 반대로 돌릴 때
    fz2r = axial_push(2, -1, False) * ft
    area_ring2 = math.pi * ((K.RING_OD / 2) ** 2 - (K.TURN_D / 2) ** 2)      # 고리가 기어·팔 면에 닿는 둥근 띠(도는 구멍 바깥)
    onsolid2 = Point(0, 0).buffer(K.RING_OD / 2, 64).difference(Point(0, 0).buffer(K.TURN_D / 2, 64)).intersection(plan_of(2)).area
    onsolid1 = Point(0, 0).buffer(K.RING_OD / 2, 64).difference(Point(0, 0).buffer(K.TURN_D / 2, 64)).intersection(arm_plan()).area
    back1 = plan_of(1).area
    back2 = plan_of(2).area
    ok_force = (fz1 < 0 < fz2 and abs(fz1 + fz2) < 1e-9 and abs(abs(fz1) - ft * TANB) < 1e-9 and fz1r > 0 > fz2r
                and onsolid2 >= area_ring2 - 0.5 and onsolid1 >= area_ring2 - 0.5 and back1 > 300 and back2 > 500)
    rows.append(K.row("한 방향 비틀림이라 기어가 옆으로 밀려요: 밀리는 힘 = 이를 미는 힘의 0.70 배(이 기울기 35° 에서 나오는 값), 시계로 돌리면 위 기어는 뒤판 쪽, 아래 기어는 앞 고리 쪽",
                      ok_force,
                      f"손으로 {HAND_FORCE:g} N 을 팔 끝({ARM_L:g} mm)에서 밀면 위 기어 이 힘 {ft:.1f} N, 옆 힘 {abs(fz1):.1f} N. 위 기어 {abs(fz1):.1f} N(뒤쪽, 뒤판에 눌려 받음 — 닿는 면 {back1:.0f} 제곱밀리미터), "
                      f"아래 기어 {abs(fz2):.1f} N(앞쪽, 앞 고리가 받음 — 고리가 닿는 면 {onsolid2:.0f} 제곱밀리미터, 고리와 0.3 mm 떨어져 있다 닿음). 반대로 돌리면 위 기어 {abs(fz1r):.1f} N 은 팔·앞 고리가, 아래 기어 {abs(fz2r):.1f} N 은 뒤판이 받음"))
    # 겹침비
    pitch = math.pi * M
    eps_b = F * TANB / pitch
    rows.append(K.row("이가 비스듬해서 옆으로 가는 길이가 이 간격의 1.5 배 이상: 이 하나가 빠지기 전에 다음 이가 이미 물림", eps_b >= 1.5, f"이 폭 {F:g} mm 곱하기 0.70(35° 기울기에서 나오는 값) = 옆으로 {F * TANB:.1f} mm, 이 간격 {pitch:.2f} mm 의 {eps_b:.2f} 배"))
    # 7 이 모양·살 두께
    tip1 = K.CM.tip_thickness(Z1, M, s=math.pi * M / 2 - BL)
    tip2 = K.CM.tip_thickness(Z2, M, s=math.pi * M / 2 - BL)
    rows.append(K.row("이끝 두께 0.8 mm 이상, 이뿌리 두께", min(tip1, tip2) >= 0.8 and pitch / 2 - BL >= 2.0,
                      f"이끝 위 기어 {tip1:.2f} mm, 아래 기어 {tip2:.2f} mm, 피치원 이 두께 {pitch / 2 - BL:.2f} mm, 이 높이 {M * 2.25:.2f} mm, 이뿌리 반지름 위 {RF1:.2f}, 아래 {RF2:.2f}"))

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
    w1, w2 = wall_of(RF1, plan_of(1)), wall_of(RF2, plan_of(2))
    pad_wall = PAD_R - K.FIT_D / 2
    boss_wall = HEX_AF / 2 - K.TURN_D / 2
    sock_wall = ARM_HUB - (SOCK_AF / 2) / math.cos(math.pi / 6)
    mw = min(K.min_wall(plan_of(1)), K.min_wall(plan_of(2)), K.min_wall(arm_plan()))
    rows.append(K.row("살 두께 2 mm 이상(이뿌리 테·바퀴살·허브·돌기·육각 홈·손잡이 구멍 둘레)",
                      min(w1, w2, pad_wall, boss_wall, sock_wall, ARM_T - SOCK_D) >= K.MIN_WALL - 1e-6 and min(RIM1, RIM2) >= 2.0 and mw >= K.MIN_WALL - 1e-6,
                      f"위 기어 {w1:.2f}, 아래 기어 {w2:.2f}, 팔 끝 {pad_wall:.2f}, 돌기 {boss_wall:.2f}, 육각 홈 둘레 {sock_wall:.2f}, 홈 뚜껑 {ARM_T - SOCK_D:g}, 최소 {mw:.2f} mm"))
    # 8 손잡이
    reach = ARM_L + K.SKEWER_D / 2
    rows.append(K.row("손잡이 꼬치 구멍이 축에서 18 mm 이상, 팔·손잡이는 아래 기어 윗면보다 앞(0.3 mm 이상 띄움), 앞끝은 뒤판 앞면에서 60 mm 이내",
                      ARM_L >= 18 and Z_ARM0 - F >= 0.3 and Z_RING1[0] >= Z_ARM1 + 0.3 and Z_ARM0 + HANDLE_LEN <= 60 and ARM_T >= 5 and HEX_H + 0.2 <= SOCK_D,
                      f"축에서 {ARM_L:g} mm, 팔 뒷면은 기어 앞면({F:g})에서 {Z_ARM0 - F:g} mm 앞, 손잡이 앞끝은 뒤판 앞면에서 {Z_ARM0 + HANDLE_LEN:g} mm"))
    stat = None

    def bx(x0, x1, y0, y1, z0, z1):
        return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))
    ok_h = True
    for t in (0, 45, 90, 135, 180, 225, 270, 315):
        a = g1_asm(t) + arm_asm(t) + handle_solid(t)
        ok_h &= vol(a ^ g2_asm(t)) < 0.5 and vol(a ^ ring_solid(*P2, Z_RING2[0])) < 0.5
    rows.append(K.row("팔·손잡이 꼬치가 한 바퀴 돌아도 아래 기어·고리에 안 닿음", ok_h,
                      f"팔 뒷면 앞 {Z_ARM0:g} 에서 아래 기어 앞면 {F:g} 까지 {Z_ARM0 - F:.1f} mm 띄움, 손잡이 돌림 반지름 {reach:.1f} mm 는 아래 기어 이끝(축에서 {C_DIST - RA2:.0f} mm)보다 바깥이지만 기어 앞면보다 앞에서 돌아요"))
    rows.append(K.row("기어가 뒤판 안(가로·세로)·바닥판 위", P1[0] - RA2 > K.BOARD_X[0] + 5 and P1[0] + RA2 < K.BOARD_X[1] - 5 and P1[1] + ARM_L + PAD_R < K.BOARD_Y[1] - 5 and P2[1] - RA2 > K.BASE_TOP + 5,
                      f"가로 {-RA2:.1f} 에서 {RA2:.1f}, 세로 {P2[1] - RA2:.1f} 에서 {P1[1] + ARM_L + PAD_R:.1f}(바닥판 윗면 {K.BASE_TOP:g})"))
    # 9 층·꼬치
    lens_ok = all(s["len"] % 5 == 0 for s in SKEWERS)
    f1, f2 = SK1_Z[1], SK2_Z[1]
    rows.append(K.row("꼬치 길이(5 mm 단위)·고리 앞 여유·외팔 40 이내", lens_ok and f1 - Z_RING1[1] >= 1.0 and f2 - Z_RING2[1] >= 1.0 and max(f1, f2) <= 40,
                      f"{SK1_LEN} mm: 앞끝 {f1:g}(고리 {Z_RING1[0]:g}~{Z_RING1[1]:g} 앞 {f1 - Z_RING1[1]:.1f}), {SK2_LEN} mm: 앞끝 {f2:g}(고리 {Z_RING2[0]:g}~{Z_RING2[1]:g} 앞 {f2 - Z_RING2[1]:.1f}), 손잡이 {HANDLE_LEN} mm"))
    gaps = {"위 기어 쪽 팔과 고리": Z_RING1[0] - Z_ARM1, "아래 기어와 고리": Z_RING2[0] - F}
    rows.append(K.row("고리와 기어·팔 사이 0.3 mm 이상(안 붙어 가볍게 돎)", min(gaps.values()) >= 0.3, ", ".join(f"{k} {v:.1f}" for k, v in gaps.items()) + " mm"))
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05 and abs(PLAY - 0.2) < 1e-9, f"도는 구멍 지름 {K.TURN_D}, 꼭 끼는 구멍 지름 {K.FIT_D}, 꼬치 지름 {K.SKEWER_D}, 한쪽 여유 {PLAY:.2f}"))
    # 10 출력 자세(받침 없음)
    sh1 = RA1 * math.radians(A1_DEG) / F
    sh2 = RA2 * math.radians(A2_DEG) / F
    ang1, ang2 = math.degrees(math.atan(sh1)), math.degrees(math.atan(sh2))
    rows.append(K.row("서포트 없이 뽑힘: 이끝이 위로 1 mm 갈 때 옆으로 가는 거리가 45° 이내(이끝 기준), 팔·육각 돌기도 평평", max(ang1, ang2) <= 45.0,
                      f"이끝 기울기 위 기어 {ang1:.1f}°, 아래 기어 {ang2:.1f}° (피치원 {BETA:g}°), 단면 하나당 비틀림 위 {A1_DEG / N_DIV:.2f}°, 아래 {A2_DEG / N_DIV:.2f}°. 팔은 눕혀 뽑고 돌기는 기어 앞면 위에 곧게 서요"))
    # 11 앞뒤로 밀려도 맞물림
    worst_s, where_s = 0.0, ""
    worst_n = 0.0
    for s in (SLACK_B, -SLACK_A):
        for th in (3.0, 51.0, 99.0, 147.0):
            v = vol(g1_asm(th) ^ g2_asm(th, slide=s))
            if v > worst_s:
                worst_s, where_s = v, f"큰 기어가 앞으로 {s:+.1f} mm"
            # 밀린 만큼 각을 따로 맞춰 주지 않고(기어가 저절로 돌지 않는다고 보고) 그냥 밀기만 해도
            g2n = gear2_solid().rotate((0.0, 0.0, th2_of(th) + ROT)).translate((P2[0], P2[1], s))
            worst_n = max(worst_n, vol(g1_asm(th) ^ g2n))
    rows.append(K.row("옆 힘으로 기어가 고리 틈만큼 앞뒤로 밀려도 이가 안 겹침(각을 맞춘 경우와 그냥 민 경우 모두)", worst_s < 0.5 and worst_n < 0.5,
                      f"밀릴 수 있는 거리: 큰 기어 앞으로 {SLACK_B:.1f} mm, 작은 기어 앞으로 {SLACK_A:.1f} mm. 가장 큰 겹침 {worst_s:.3f} 세제곱밀리미터 {where_s}, 각을 안 맞추고 그냥 밀어도 {worst_n:.3f} 세제곱밀리미터 "
                      f"(틈이 0.5 mm 면 이가 비스듬해서 {0.5 * TANB:.2f} mm 어긋나 이 사이 틈 {BL} mm 보다 커서 걸려요. 그래서 고리 틈을 0.3 mm 로 했어요)".rstrip()))
    # 12 입체 겹침
    stat = dict(
        **{"뒤판": bx(-115, 115, 3, 173, -BOARD_T, 0), "바닥판": bx(-120, 120, 0, K.BASE_TOP, -48, 48)},
        **{"위 꼬치": sk_solid(*P1, *SK1_Z), "아래 꼬치": sk_solid(*P2, *SK2_Z)},
        **{"위 고리": ring_solid(*P1, Z_RING1[0]), "아래 고리": ring_solid(*P2, Z_RING2[0])},
    )
    worst_v, where = 0.0, ""
    for k in range(8):
        th = 45.0 * k + 5.0
        mov = {"위 기어": g1_asm(th), "팔": arm_asm(th) + handle_solid(th), "아래 기어": g2_asm(th)}
        for a, ma in mov.items():
            for b, mb in list(stat.items()) + [(kk, vv) for kk, vv in mov.items() if kk != a]:
                if (a, b) in (("팔", "위 기어"), ("위 기어", "팔")):
                    continue
                v = vol(ma ^ mb)
                if v > worst_v:
                    worst_v, where = v, f"{a} 와 {b}, 위 기어를 {th:g}° 돌린 자세"
    rows.append(K.row("부품 겹침 0 (8자세, 꼬치·고리·손잡이·뒤판 포함, 비스듬한 이 맞물림 포함)", worst_v < 0.5, f"가장 큰 겹침 {worst_v:.3f} 세제곱밀리미터 {where}".rstrip()))
    # 팔과 위 기어는 육각 돌기로만 물림(홈과 돌기 사이 틈)
    v_arm = vol(arm_asm(0.0) ^ g1_asm(0.0))
    rows.append(K.row("팔의 육각 홈과 기어의 육각 돌기가 끼워지고(틈 0.2 mm) 서로 안 겹침, 팔은 받침 원판 위에 얹힘", v_arm < 0.5 and abs(SOCK_AF - HEX_AF - 0.4) < 1e-9 and abs(Z_ARM0 - (F + FLANGE_T)) < 1e-9,
                      f"겹침 {abs(v_arm):.3f} 세제곱밀리미터, 육각 홈 {SOCK_AF:g}, 돌기 {HEX_AF:g}, 돌기 높이 {HEX_H:g} 가 홈 깊이 {SOCK_D:g} 보다 {SOCK_D - HEX_H:.1f} mm 낮음"))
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
            dict(text=f"아래 기어(큰 것)를 {H2} 꼬치에 끼워요. 뒤판에 닿을 때까지 밀어요. 가볍게 돌아야 해요.",
                 add=[dict(kind="print", file="041-gear-bottom.stl", solid=g2_asm(th))]),
            dict(text=f"위 기어(작은 것)를 {H1} 꼬치에 끼워요. 두 기어의 이가 맞물리게 살짝 돌려 가며 밀어요. 육각 돌기가 앞으로 와요.",
                 add=[dict(kind="print", file="041-gear-top.stl", solid=g1_asm(th))]),
            dict(text="손잡이 팔의 육각 홈을 위 기어의 육각 돌기에 끼워요. 팔은 아래 기어 위에 조금 떠 있어요.",
                 add=[dict(kind="print", file="041-arm.stl", solid=arm_asm(th))]),
            dict(text="두 꼬치 앞에 두꺼운 고리(4 mm)를 1개씩 밀어 넣어요. 위 기어 쪽은 팔 앞에, 아래 기어 쪽은 기어 앞에 넣고 조금 헐렁하게 해요. 고리가 앞으로 밀려 나오지 않게 꼭 눌러 끼워요.",
                 add=[dict(kind="ring", t=4, solid=ring_solid(*P1, Z_RING1[0])),
                      dict(kind="ring", t=4, solid=ring_solid(*P2, Z_RING2[0]))]),
            dict(text=f"{HANDLE_LEN} mm 꼬치를 팔 끝 구멍에 앞에서 꽂아 손잡이로 써요. 꼬치 뒤끝이 팔 뒷면과 나란해요.",
                 add=[dict(kind="skewer", len=HANDLE_LEN, at="손잡이", solid=handle_solid(th))]),
            dict(text="손잡이를 잡고 위 기어를 시계 방향으로 돌려요. 아래 기어가 반대로 더 느리게 돌아요. 이가 비스듬해서 조용하고, 기어가 옆으로 조금 밀리면 뒤판과 고리가 받쳐 줘요.", add=[]),
        ])
