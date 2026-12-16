# 034 내접 기어 (구멍판·출력만으로) — 안쪽에 이가 난 큰 고리 기어 안에서 작은 기어가 물려, 두 기어가 같은 방향으로 돌아요.
# 따라 만든 3D 모델: src/mm507/models/m034.ts, 설계표: docs/mm507-sheets/034.md
#
# 모델: 피니언 20 이 · 링 기어 48 이, 모듈 0.045 × 50 = 2.25 mm, 두 축 사이 31.5 mm, 링은 가운데 축이 없고
#       바깥 롤러 3개(30°, 150°, 270°)가 받쳐요.
# 여기서는 두 축 사이를 구멍 격자 30 mm(3칸)에 정확히 맞추려고 이 수를 16 : 40, 모듈을 2.5 mm 로 골랐어요
#   (2.5 × (40 − 16) ÷ 2 = 30 mm, 속도 비 0.4. 모델은 0.4167).
#
# 링은 속이 비어 가운데 꼬치로 잡을 수 없고 피니언 축이 링 안을 지나가므로 「뒤판 컵」을 쓰지 않고,
# 모델처럼 바깥 둘레를 굴림 꼬치(롤러) 셋으로 받쳐요. 롤러는 앞쪽에 테(립)가 있어 링이 앞으로 빠지지 않아요.
#
# 기어 함수는 n024 에서 베껴 와요: spur_outline(인벌류트 곧은 이), 링 기어 이 모양은 같은 인벌류트로 「이 사이」를 깎아 만들어요.
# 층(뒤판 앞면 = z 0, 앞으로 +):
#   피니언 0~8 · 손잡이 팔 8~13 · 고리 13.5~15.5   /   링 0~7.5   /   롤러 몸 0~7.9 · 롤러 테 7.9~9.9 · 고리 10.4~12.4
import math
from functools import lru_cache

import manifold3d as mf
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 34
NAME = "내접 기어"
MODEL = "m034"

# ═════════════════ 3D 모델 값 ═════════════════
MODEL_M = 0.045 * K.UNIT                # 2.25 mm
MODEL_C = 0.63 * K.UNIT                 # 두 축 사이 31.5 mm
MODEL_Z = (20, 48)
MODEL_C2 = K.model_xy(0.0, 1.75)        # 링 중심 (0, 87.5)
MODEL_C1 = K.model_xy(-0.63, 1.75)      # 피니언 (−31.5, 87.5)

# ═════════════════ 기어 치수 ═════════════════
Z1, Z2 = 16, 40                         # 피니언·링 기어 잇수
M = 2.5                                 # 모듈
H1, H_RING = "H8", "K8"                 # 피니언 꼬치 구멍 · 링 가운데(비어 있어요)
P1, C2 = K.hole(H1), K.hole(H_RING)     # (−30, 90), (0, 90)
C_DIST = C2[0] - P1[0]                  # 두 축 사이 30 mm (구멍 3칸)
RP1, RP2 = Z1 * M / 2, Z2 * M / 2       # 피치 반지름 20 · 50
RA1, RF1 = RP1 + M, RP1 - 1.25 * M      # 피니언 이끝 · 이뿌리 반지름
RT2, RR2 = RP2 - M, RP2 + 1.25 * M      # 링 이끝(안쪽) · 이뿌리(바깥쪽) 반지름
R_OUT = 58.0                            # 링 바깥 반지름(이뿌리에서 4.9 mm 테)
BL = 0.30                               # 이 두께에서 뺀 틈(기어마다)
STEP1, STEP2 = 360.0 / Z1, 360.0 / Z2
PLAY = (K.TURN_D - K.SKEWER_D) / 2      # 꼬치와 도는 구멍 사이 한쪽 여유

GT = 8.0                                # 피니언 두께
RT = 7.5                                # 링 두께(피니언보다 0.5 얇아 손잡이 팔이 안 스쳐요)
ARM_T = 5.0
ARM_L, ARM_W, PAD_R = 18.0, 10.0, 5.0   # 손잡이 구멍은 축에서 18 mm
HUB_R, RIM_W, SPOKE_W, N_SPOKE = 8.0, 4.0, 8.0, 4
HANDLE_LEN = 30
HANDLE_Z0 = GT                          # 손잡이 꼬치 뒤끝은 피니언 앞면에 닿게
RING_T = 2.0
Z_ARM1 = GT + ARM_T                     # 13
Z_RING1 = (Z_ARM1 + 0.5, Z_ARM1 + 0.5 + RING_T)    # 13.5~15.5

# 롤러(굴림 꼬치 셋)
GAP_R = 0.2                             # 롤러와 링 바깥 사이 틈
OVER = 2.5                              # 롤러 테가 링 앞면을 덮는 폭
LIP_T = 2.0
BODY_H = RT + 0.4                       # 롤러 몸 두께 7.9(링보다 0.4 두꺼워 링이 안 끼어요)
ROLL_H = BODY_H + LIP_T                 # 9.9
Z_RING_R = (ROLL_H + 0.5, ROLL_H + 0.5 + RING_T)   # 10.4~12.4
HR = ["H14", "H2", "R8"]                # 롤러 꼬치 구멍(왼쪽 위·왼쪽 아래·오른쪽)
PR = [K.hole(h) for h in HR]
SK_BACK = 2.0
SK1_LEN, SKR_LEN = 25, 25
SK1_Z = (-K.BOARD_T - SK_BACK, SK1_LEN - K.BOARD_T - SK_BACK)     # (−8, 17)
SKR_Z = (-K.BOARD_T - SK_BACK, SKR_LEN - K.BOARD_T - SK_BACK)
BOARD_T = K.BOARD_T
TH_VIEW = 25.0                          # 그림·조립 단계에서 피니언을 돌려 둔 각(도)
RING_OFF = 0.0                          # 링의 이 사이 위상 보정(검사로 찾음: 0 이면 정확히 맞물려요)


def _rollers():
    out = []
    for (x, y) in PR:
        d = math.hypot(x - C2[0], y - C2[1])
        out.append(dict(x=x, y=y, d=d, ang=math.degrees(math.atan2(y - C2[1], x - C2[0])),
                        r=d - R_OUT - GAP_R, rl=d - (R_OUT - OVER)))
    return out


ROLL = _rollers()
ROLL_UP, ROLL_DN = ROLL[0], ROLL[2]     # 작은 것(왼쪽 위·아래 같은 모양)·큰 것(오른쪽)


# ═════════════════ 기어 만드는 함수 ═════════════════
@lru_cache(None)
def spur_outline(z, m, bl=BL):
    """곧은 이 기어 바깥 윤곽(인벌류트, 압력각 20°). 0번 이의 가운데가 +x 쪽. 이 두께 = πm/2 − bl"""
    return K.gear(z, m, bl=bl)


@lru_cache(None)
def ring_void(z=Z2, m=M, bl=BL):
    """링 기어 안쪽 빈 모양: 같은 인벌류트 이 모양을 거꾸로 써요(링의 이 두께 = πm/2 − bl, 이끝 반지름 rp − m, 이뿌리 반지름 rp + 1.25m).
    0번 이 사이(빈 곳의 이)의 가운데가 +x 쪽"""
    rp = z * m / 2
    return K.CM.involute_gear(z, m, s=math.pi * m / 2 + bl, ra=rp + 1.25 * m, rf=rp - m)


@lru_cache(None)
def ring_plan_():
    return Point(0, 0).buffer(R_OUT, 256).difference(ring_void())


def ring_plan():
    return ring_plan_()


def spur_body(z, m, bl=BL, hub_r=HUB_R, rim=RIM_W, n_spoke=N_SPOKE, spoke_w=SPOKE_W):
    """이 모양 − 가운데 꼬치 구멍 − 바퀴살 창. 바퀴살은 0°, 90°, … 방향"""
    rf = m * z / 2 - 1.25 * m
    spokes = unary_union([affinity.rotate(box(0, -spoke_w / 2, rf + 2, spoke_w / 2), 360.0 * k / n_spoke, origin=(0, 0)) for k in range(n_spoke)])
    wins = Point(0, 0).buffer(rf - rim, 128).difference(Point(0, 0).buffer(hub_r, 64)).difference(spokes)
    wins = wins.buffer(-1.0, join_style=1).buffer(1.0, join_style=1)
    return spur_outline(z, m, bl).difference(wins).difference(K.turn_hole())


def ring_rot(th1):
    """피니언(이 0번이 +x)이 th1 도 돌았을 때 링이 이 사이에 정확히 물리는 각(같은 방향). 링 = 180 − (Z1/Z2)(180 − th1)"""
    return 180.0 - (Z1 / Z2) * (180.0 - th1) + RING_OFF


def _pair(th1, shift=(0.0, 0.0), d=0.0):
    """링 중심이 원점, 피니언은 왼쪽(−C_DIST). shift = 링을 옮김(축 사이가 달라질 때), d = 링을 더 돌린 각"""
    g1 = affinity.translate(affinity.rotate(spur_outline(Z1, M, BL), th1, origin=(0, 0)), -C_DIST, 0.0)
    g2 = affinity.translate(affinity.rotate(ring_plan(), ring_rot(th1) + d, origin=(0, 0)), shift[0], shift[1])
    return g1, g2


def free_arc(th1, shift=(0.0, 0.0), eps=1e-6):
    """피니언을 th1 에 붙잡고 링을 앞뒤로 돌려 닿기 전까지 갈 수 있는 각 (lo, hi)(도). 처음부터 겹치면 None"""
    g1 = affinity.translate(affinity.rotate(spur_outline(Z1, M, BL), th1, origin=(0, 0)), -C_DIST, 0.0)
    base = ring_plan()

    def ov(d):
        g2 = affinity.translate(affinity.rotate(base, ring_rot(th1) + d, origin=(0, 0)), shift[0], shift[1])
        return g1.intersection(g2).area

    d0 = 0.0
    if ov(0.0) > eps:                       # 링이 옮겨 가 있으면 이 사이가 어긋나므로, 겹치지 않는 자리를 먼저 찾아요
        d0 = None
        for k in range(1, 201):
            for sg in (1, -1):
                if ov(sg * 0.02 * k) <= eps:
                    d0 = sg * 0.02 * k
                    break
            if d0 is not None:
                break
        if d0 is None:
            return None
    out = []
    for sg in (1, -1):
        a, b, step = 0.0, None, 0.1
        while a < 6.0:
            if ov(d0 + sg * (a + step)) > eps:
                b = a + step
                break
            a += step
        if b is None:
            return None
        for _ in range(14):
            mid = (a + b) / 2
            if ov(d0 + sg * mid) > eps:
                b = mid
            else:
                a = mid
        out.append(d0 + sg * a)
    return out[1], out[0]


# ═════════════════ 부품 ═════════════════
def arm_plan():
    """피니언 앞에 한 몸으로 얹는 손잡이 팔(자기 좌표, 바퀴살 위 +y 방향): 가운데 꼬치 구멍 · 끝에 손잡이 꼬치 구멍"""
    g = LineString([(0, 0), (0, ARM_L)]).buffer(ARM_W / 2, 48)
    g = unary_union([g, Point(0, ARM_L).buffer(PAD_R, 48)])
    return g.difference(K.turn_hole()).difference(K.fit_hole(0, ARM_L))


def gear1_plan():
    return spur_body(Z1, M)


def pinion_solid():
    """뽑는 자세: 피니언 뒷면이 바닥(z 0), 팔이 위(8~13) — 받침 필요 없음"""
    return K.prism(gear1_plan(), 0.0, GT) + K.prism(arm_plan(), GT - 0.01, Z_ARM1)


def ring_solid():
    return K.prism(ring_plan(), 0.0, RT)


def roller_plan_body(r):
    return Point(0, 0).buffer(r, 96).difference(K.turn_hole())


def roller_solid(r, rl):
    """뽑는 자세: 테(큰 원판)가 바닥(z 0~2), 몸이 위 — 받침 필요 없음. 조립할 때는 뒤집어 테가 앞에 와요"""
    lip = Point(0, 0).buffer(rl, 96).difference(K.turn_hole())
    return K.prism(lip, 0.0, LIP_T) + K.prism(roller_plan_body(r), LIP_T - 0.01, ROLL_H)


def roller_up_solid():
    return roller_solid(ROLL_UP["r"], ROLL_UP["rl"])


def roller_dn_solid():
    return roller_solid(ROLL_DN["r"], ROLL_DN["rl"])


# ═════════════════ 조립 입체(뒤판 좌표, z = 뒤판 앞면에서 앞으로) ═════════════════
def pinion_asm(th1=TH_VIEW):
    return pinion_solid().rotate((0.0, 0.0, th1)).translate((P1[0], P1[1], 0.0))


def ring_asm(th1=TH_VIEW):
    return ring_solid().rotate((0.0, 0.0, ring_rot(th1))).translate((C2[0], C2[1], 0.0))


def roller_asm(rd):
    return roller_solid(rd["r"], rd["rl"]).mirror((0.0, 0.0, 1.0)).translate((rd["x"], rd["y"], ROLL_H))


def sk_solid(x, y, z0, z1):
    return K.prism(Point(x, y).buffer(K.SKEWER_D / 2, 32), z0, z1)


def ring_solid_k(x, y, z0, t=RING_T):
    return K.prism(Point(x, y).buffer(K.RING_OD / 2, 48).difference(Point(x, y).buffer(K.RING_D / 2, 48)), z0, z0 + t)


def handle_pt(th1=TH_VIEW):
    a = math.radians(90.0 + th1)
    return (P1[0] + ARM_L * math.cos(a), P1[1] + ARM_L * math.sin(a))


def handle_solid(th1=TH_VIEW):
    hx, hy = handle_pt(th1)
    return sk_solid(hx, hy, HANDLE_Z0, HANDLE_Z0 + HANDLE_LEN)


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="034-pinion.stl", label=f"작은 기어(톱니 {Z1}개) + 손잡이 팔(한 몸)", count=1, make=pinion_solid,
         pose="기어 뒷면(팔 반대쪽)을 바닥에 놓고 뽑아요. 서포트(출력할 때 허공을 받쳐 주는 가는 기둥)는 필요 없어요"),
    dict(file="034-ring.stl", label=f"고리 기어(톱니 {Z2}개, 안쪽에 톱니)", count=1, make=ring_solid,
         pose="한쪽 면을 바닥에 놓고 납작하게 뽑아요. 서포트 필요 없어요"),
    dict(file="034-roller-small.stl", label=f"작은 롤러(테가 있는 굴림 바퀴, 테 지름 {2 * ROLL_UP['rl']:.1f} mm)", count=2, make=roller_up_solid,
         pose="큰 원판(테)을 바닥에 놓고 뽑아요. 서포트 필요 없어요"),
    dict(file="034-roller-large.stl", label=f"큰 롤러(테가 있는 굴림 바퀴, 테 지름 {2 * ROLL_DN['rl']:.1f} mm)", count=1, make=roller_dn_solid,
         pose="큰 원판(테)을 바닥에 놓고 뽑아요. 서포트 필요 없어요"),
]
SKEWERS = [
    dict(len=SK1_LEN, count=1, use="작은 기어 축 (뒤로 2 mm, 앞에 얇은 고리)", at=[H1]),
    dict(len=SKR_LEN, count=3, use="롤러 축 3개 (뒤로 2 mm, 앞에 얇은 고리)", at=HR),
    dict(len=HANDLE_LEN, count=1, use="손잡이(작은 기어 팔 끝 구멍에 꽂음)", at=[]),
]
RINGS = {2: 4, 4: 0}
BUY = []

GUIDE = dict(
    principle=f"고리 모양 큰 기어의 안쪽에 톱니가 나 있고, 그 안에서 작은 기어가 물려요. 바깥에서 맞물리는 기어 둘은 반대로 돌지만, 안쪽에서 물리면 두 기어가 같은 방향으로 돌아요. "
              f"작은 기어는 톱니가 {Z1}개, 고리 기어는 {Z2}개라서 작은 기어가 한 바퀴 돌 때 고리 기어는 {Z2}분의 {Z1} 바퀴({Z1 / Z2:g} 바퀴)만 돌아요. "
              f"고리 기어는 가운데가 비어 있어서 꼬치로 잡을 수 없어요. 그래서 바깥 둘레를 롤러 3개가 받쳐 줘요.",
    steps=[
        f"꼬치를 {SK1_LEN} mm 4개, {HANDLE_LEN} mm 1개로 잘라요. 자른 끝은 사포로 다듬어요.",
        f"뒤판 뒤에서 {H1}, {HR[0]}, {HR[1]}, {HR[2]} 구멍에 {SK1_LEN} mm 꼬치를 꼭 끼워요. 꼬치 뒤끝은 뒤판 뒷면에서 2 mm 나와요. 가운데 {H_RING} 구멍은 비워 둬요.",
        f"고리 기어를 뒤판에 대고 {H1} 꼬치가 고리 안에 오게 놓아요. 롤러 꼬치 셋은 고리 바깥에 있어요. 아직 고리 기어를 잡아 주는 것이 없으니 한 손으로 받쳐 들고 있어요. 다음 단계에서 롤러를 끼울 때까지 손을 떼면 안 돼요.",
        f"아래 {HR[1]}(작은 롤러)와 오른쪽 {HR[2]}(큰 롤러) 꼬치에 롤러를 먼저 끼워요(고리 기어는 한 손으로 받쳐 든 채). 큰 원판(테)이 앞으로 오게 해요. 테가 고리 기어의 앞 둘레를 살짝 덮고, 고리 기어가 이 두 롤러에 얹혀 받쳐져요. 이제 손을 떼도 돼요.",
        f"작은 기어(톱니 {Z1}개)를 {H1} 꼬치에 끼워요. 팔이 앞으로 오게 하고, 고리 기어의 톱니 사이로 톱니가 들어가게 살짝 돌려 가며 밀어요.",
        f"마지막으로 위 {HR[0]}(작은 롤러) 꼬치에 롤러를 끼워요. 이제 고리 기어가 롤러 셋에 에워싸여요.",
        "네 꼬치 앞에 얇은 고리를 1개씩 밀어 넣어요. 롤러와 작은 기어가 빠지지 않고, 0.5 mm 쯤 헐렁해야 가볍게 돌아요.",
        f"{HANDLE_LEN} mm 꼬치를 작은 기어 팔 끝 구멍에 앞에서 꽂아요. 뒤끝이 작은 기어 앞면에 닿게 해요.",
        "손잡이를 잡고 작은 기어를 돌려요. 고리 기어가 같은 방향으로 천천히 돌아요. 롤러도 같이 굴러요.",
    ],
    ask=[f"작은 기어를 한 바퀴(톱니 {Z1}개만큼) 돌리면 고리 기어는 톱니 몇 개만큼 돌까요? 두 기어가 같은 방향으로 도는 까닭이 뭘까요?",
         "바깥에서 맞물리는 두 기어는 서로 반대로 돌았어요. 안쪽에서 맞물리면 왜 같은 방향일까요? 고리 기어의 톱니를 작은 기어 둘레에 그려 봐요."],
    simplify=[
        f"3D 모델은 톱니 수가 20 : 48 이고 두 축 사이가 31.5 mm 예요. 구멍 격자에 맞게 두 축 사이를 30 mm(3칸, {H1} 과 {H_RING})로 하고, "
        f"톱니 수를 {Z1} : {Z2}, 모듈(톱니 크기를 나타내는 값)을 2.25 mm 에서 {M} mm 로 골랐어요. 속도 비는 5/12(0.417)에서 2/5(0.4)로 바뀌어요.",
        f"3D 모델의 고리 기어 중심은 {H_RING} 구멍으로 {C2[1] - MODEL_C2[1]:g} mm 위로, 작은 기어 축은 {H1} 구멍으로 {P1[0] - MODEL_C1[0]:g} mm 오른쪽·{P1[1] - MODEL_C1[1]:g} mm 위로 옮겼어요.",
        f"롤러는 모델처럼 3개(왼쪽 위·왼쪽 아래·오른쪽)로 받쳐요. 구멍 격자에 맞는 자리({HR[0]}, {HR[1]}, {HR[2]})로 정하고, 롤러 크기를 자리에 맞게 바꿨어요(작은 롤러는 몸 반지름 {ROLL_UP['r']:.1f} mm·테 반지름 {ROLL_UP['rl']:.1f} mm, 큰 롤러는 몸 반지름 {ROLL_DN['r']:.1f} mm·테 반지름 {ROLL_DN['rl']:.1f} mm). 모델은 롤러 크기가 모두 같고 고리 기어 둘레의 30°·150°·270° 자리에 있어요.",
        "모델의 롤러는 고리 기어 테두리와 같은 속도로 구르게 되어 있어요. 여기서는 롤러가 꼬치에 헐겁게 끼어 고리 기어에 이끌려 돌 뿐이에요(고리 기어를 잡아 주는 일이 목적이에요).",
        f"롤러에 앞쪽 테를 달아 고리 기어가 앞으로 빠지지 않게 했어요(모델에는 없어요). 롤러와 고리 기어 사이 틈은 {GAP_R} mm 예요.",
        f"출력할 때 톱니 두께를 기어마다 {BL} mm 씩 깎아 톱니 사이에 틈(백래시)을 줬어요. 틈이 없으면 프린터 오차에 톱니가 끼어 안 돌아요.",
        "손으로 돌릴 손잡이 팔(작은 기어 앞에 한 몸)과 손잡이 꼬치는 모델에 없어요. 모델의 돌림 화살표와 이름표 대신 손잡이로 돌려요.",
        "모델의 작은 기어는 축에 끼어 같이 돌아요. 여기서는 꼬치가 뒤판에 꼭 끼어 멈춰 있고 기어가 그 둘레를 돌아요(한쪽 0.2 mm 헐거워요). 이 틈도 맞물림 검사에 넣었어요.",
    ],
    note="작은 기어와 고리 기어 모두 한쪽 면을 바닥에 놓고 뽑아요(서포트 없음). 롤러는 큰 원판(테)을 바닥에 놓고 뽑아요. 톱니가 가늘어서 속 채움 20% 이상, 바깥 벽 3겹 이상을 권해요. "
         f"기어는 같은 프린터·같은 설정으로 뽑아야 톱니가 잘 맞아요. 톱니 사이가 빡빡하면 톱니 옆면을 사포로 살짝 문질러요. 롤러와 고리 기어 사이는 {GAP_R} mm 만 떠 있어서, 고리 기어가 롤러에 끼어 안 돌면 롤러 둘레를 사포로 살짝 갈아요. "
         "고리 기어와 뒤판이 맞닿는 면, 롤러가 닿는 둘레에 초를 문지르면 더 잘 돌아요.",
)

SIDE_LO = -16.0


# ═════════════════ 그림 ═════════════════
def _p1(th=TH_VIEW):
    return affinity.translate(affinity.rotate(gear1_plan(), th, origin=(0, 0)), *P1)


def _ring(th=TH_VIEW):
    return affinity.translate(affinity.rotate(ring_plan(), ring_rot(th), origin=(0, 0)), *C2)


def _arm(th=TH_VIEW):
    return affinity.translate(affinity.rotate(arm_plan(), th, origin=(0, 0)), *P1)


def _handle_c(th=TH_VIEW):
    hx, hy = handle_pt(th)
    return Point(hx, hy).buffer(K.SKEWER_D / 2, 32)


def _roller2d(rd):
    return Point(rd["x"], rd["y"]).buffer(rd["r"], 96).difference(Point(rd["x"], rd["y"]).buffer(K.TURN_D / 2, 32))


def _lip2d(rd):
    return Point(rd["x"], rd["y"]).buffer(rd["rl"], 96).difference(Point(rd["x"], rd["y"]).buffer(K.TURN_D / 2, 32))


def _side_pinion(f, ox, oy, sc, label):
    f.at(ox, oy, sc)
    ra = SIDE_LO
    top = ARM_L + PAD_R + 8.0
    f.path(box(-BOARD_T, ra, 0, top), "#e8d3b0", "#9a7b4f", 1.2)
    f.printed(box(0, ra, GT, RA1), 0.9)
    f.printed(box(GT, -ARM_W / 2, Z_ARM1, ARM_L + PAD_R), 1.0, "hp2", 1.0)
    f.path(box(SK1_Z[0], -K.SKEWER_D / 2, SK1_Z[1], K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    f.path(box(HANDLE_Z0, ARM_L - K.SKEWER_D / 2, HANDLE_Z0 + HANDLE_LEN, ARM_L + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    f.printed(box(Z_RING1[0], -K.RING_OD / 2, Z_RING1[1], K.RING_OD / 2), 1.0, sw=0.9)
    f.text(-BOARD_T / 2, ra - 4.5, "뒤판 6", "s")
    f.text(GT / 2 + 2, ra - 4.5, f"기어 {GT:g}", "s")
    f.text(Z_RING1[1] + 2.0, -K.RING_OD / 2 - 3.5, "고리 2", "s", "start")
    f.text(SK1_Z[1] + 2.0, -1.0, f"꼬치 {SK1_LEN} mm", "s", "start")
    f.text(Z_ARM1 + 2.0, ARM_L + PAD_R + 1.5, f"팔 {ARM_T:g}", "s", "start")
    f.text(HANDLE_Z0 + HANDLE_LEN + 2.0, ARM_L - 1.0, f"손잡이 꼬치 {HANDLE_LEN} mm", "s", "start")
    f.text(-BOARD_T, top + 5.0, label, "t", "start")


def _side_roller(f, ox, oy, sc, rd, label):
    """롤러 축 자리를 지나, 링 중심 쪽(위)으로 자른 면. 세로 = 롤러 중심에서 링 중심 쪽으로 잰 거리"""
    f.at(ox, oy, sc)
    top = rd["rl"] + 8.0
    lo = -rd["rl"] - 2.0
    f.path(box(-BOARD_T, lo, 0, top), "#e8d3b0", "#9a7b4f", 1.2)
    v0 = rd["r"] + GAP_R
    f.printed(box(0, v0, RT, v0 + (R_OUT - RR2) + 2.0), 0.9)                 # 링 테두리(자른 면)
    f.printed(box(0, -rd["r"], BODY_H, rd["r"]), 0.9)                         # 롤러 몸
    f.printed(box(BODY_H, -rd["rl"], ROLL_H, rd["rl"]), 1.0, "hp2", 1.0)     # 롤러 테(앞)
    f.path(box(SKR_Z[0], -K.SKEWER_D / 2, SKR_Z[1], K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    f.printed(box(Z_RING_R[0], -K.RING_OD / 2, Z_RING_R[1], K.RING_OD / 2), 1.0, sw=0.9)
    f.text(-BOARD_T / 2, lo - 4.5, "뒤판 6", "s")
    f.text(-3.0, lo - 10.0, f"롤러 몸 {BODY_H:g}", "s", "start")
    f.text(ROLL_H + 5.0, lo - 10.0, f"테 {LIP_T:g}", "s", "start")
    f.text(RT / 2, v0 + 1.6, f"고리 기어 {RT:g}", "s")
    f.text(SKR_Z[1] + 2.0, -1.0, f"꼬치 {SKR_LEN} mm", "s", "start")
    f.text(Z_RING_R[1] + 2.0, -K.RING_OD / 2 - 3.5, "고리 2", "s", "start")
    f.text(-BOARD_T, top + 5.0, label, "t", "start")


def draw_assembly():
    f = K.Fig(1020, 1250)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습(구멍판)", "h", "start", px=True)
    sc = 4.1
    ox, oy = 500, 62 + 168 * sc
    f.at(ox, oy, sc)
    f.board(cols=("C", "S"), rows=(1, 15))
    f.printed(_ring(), 0.92)
    f.path(Point(*C2).buffer(RP2, 256), "none", "#c2410c", 0.7, 1.0, dash="2 2")
    for rd in ROLL:
        f.printed(_lip2d(rd), 0.5, "hp2", 1.0)
        f.printed(_roller2d(rd), 0.92)
    f.printed(_p1(), 0.92)
    f.path(Point(*P1).buffer(RP1, 128), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.printed(_arm(), 1.0, "hp2", 1.0)
    f.path(_handle_c(), "#c8a165", "#6b4f2a", 1.0)
    f.skewer_end(P1[0], P1[1], H1, dy=-9.5)
    for rd, hn in zip(ROLL, HR):
        f.skewer_end(rd["x"], rd["y"], hn, dy=9.5 if rd is ROLL[0] else -9.5)
    f.arc_arrow(P1[0], P1[1], RA1 + 5.0, -50, 50)
    f.arc_arrow(C2[0], C2[1], R_OUT + 6.0, -70, -15)
    f.text(C2[0] + 22, C2[1] + 16.0, f"작은 기어 톱니 {Z1}개", "t")
    f.text(C2[0] + 22, C2[1] + 10.5, "(반시계)", "s")
    f.text(C2[0] + 20, C2[1] - 66.0, f"고리 기어 톱니 {Z2}개(반시계)", "t", "start")
    f.text(C2[0] + 6, C2[1] - 8.0, f"가운데 {H_RING} 는 비어 있어요", "s", "start")
    hx, hy = handle_pt()
    f.label(hx, hy, hx + 4, hy + 17, "손잡이 꼬치", "start")
    f.label(ROLL_UP["x"] + 6, ROLL_UP["y"] + 6, ROLL_UP["x"] + 22, ROLL_UP["y"] + 12, "작은 롤러(2개)", "start")
    f.label(ROLL_DN["x"] + 7, ROLL_DN["y"] - 5, ROLL_DN["x"] + 22, ROLL_DN["y"] - 12, "큰 롤러", "start")
    f.dimension(P1[0], 60, C2[0], 60, f"축 사이 {C_DIST:g} mm (피치 반지름 {RP2:g} 빼기 {RP1:g})", (0, 14))
    base = oy - 12 * sc + 40
    f.text(20, base, "주황 빗금 = 출력 부품(롤러의 연한 큰 원이 앞쪽 테), 갈색 원 = 꼬치 끝, 주황 점선 = 피치원(두 기어가 굴러 맞닿는 원), 파란 글자 = 꽂는 구멍 이름.", "s", "start", px=True)
    f.text(20, base + 18, f"꼬치: {H1}·{HR[0]}·{HR[1]}·{HR[2]} 에 {SK1_LEN} mm, 손잡이 {HANDLE_LEN} mm. 얇은 고리 4개. 두 기어는 톱니 두께에서 {BL} mm 씩 깎아 틈을 줬어요.", "s", "start", px=True)
    f.text(20, base + 36, f"톱니 수 {Z1} : {Z2} 라서 고리 기어는 작은 기어의 {Z1 / Z2:.2f}배로 천천히, 같은 방향으로 돌아요(작은 기어가 {Z2 / Z1:.1f}배 빨리 돌아요).", "s", "start", px=True)
    top = base + 78
    f.text(20, top, "옆모습: 축 자리를 지나는 자름면 (왼쪽이 뒤판, 숫자는 두께 mm)", "h", "start", px=True)
    sv = 4.0
    oy_s = top + 40 + sv * (ARM_L + PAD_R + 8 + 6)
    _side_pinion(f, 60 + sv * BOARD_T, oy_s, sv, "작은 기어 + 팔")
    _side_roller(f, 560 + sv * BOARD_T, oy_s, sv, ROLL_DN, "큰 롤러와 고리 기어 둘레")
    f.h = oy_s + sv * (-SIDE_LO + 12)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1020, 990)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 4종과 꼬치 자르기 표", "h", "start", px=True)
    # 링
    s0 = 2.25
    f.at(190, 200, s0)
    f.text(190, 52, f"① 고리 기어 1개 (톱니 {Z2}개)", "t", px=True)
    f.printed(ring_plan(), 0.95)
    f.path(Point(0, 0).buffer(RP2, 256), "none", "#c2410c", 0.6, 1.0, dash="2 2")
    f.dimension(-R_OUT, -R_OUT - 5, R_OUT, -R_OUT - 5, f"바깥 지름 {2 * R_OUT:g}", (0, 14))
    f.text(190, 200 + s0 * R_OUT + 52, f"두께 {RT:g}. 안쪽 톱니 끝 지름 {2 * RT2:g}, 톱니 뿌리 지름 {2 * RR2:.1f}, 모듈 {M:g}(톱니 크기)", "s", px=True)
    # 피니언
    s1 = 3.4
    f.at(560, 200, s1)
    f.text(560, 52, f"② 작은 기어 + 손잡이 팔 1개 (톱니 {Z1}개)", "t", px=True)
    f.printed(gear1_plan(), 0.95)
    f.printed(arm_plan(), 1.0, "hp2", 1.0)
    f.path(Point(0, 0).buffer(RP1, 128), "none", "#c2410c", 0.6, 1.0, dash="2 2")
    f.dimension(-RA1, -RA1 - 4, RA1, -RA1 - 4, f"톱니 끝 지름 {2 * RA1:g}", (0, 14))
    f.label(0, ARM_L + 2, 16, ARM_L + 14, f"손잡이 꼬치 구멍 Ø{K.FIT_D:g}", "start")
    f.text(560 + 16 * s1 + 6, 200 - s1 * (ARM_L + 14) + 24, f"(축에서 {ARM_L:g} mm)", "s", "start", px=True)
    f.label(-HUB_R * 0.4, 0, -RA1 - 4, 6, f"꼬치 구멍 Ø{K.TURN_D:g}", "end")
    f.text(560, 200 + s1 * RA1 + 44, f"기어 두께 {GT:g} + 팔 {ARM_T:g}. 톱니 뿌리 지름 {2 * RF1:g}", "s", px=True)
    # 롤러
    for rd, nm, cnt, cx in [(ROLL_UP, "③ 작은 롤러", 2, 120), (ROLL_DN, "④ 큰 롤러", 1, 330)]:
        s2 = 3.2
        cy = 540
        f.at(cx, cy, s2)
        f.text(cx, cy - s2 * rd["rl"] - 14, f"{nm} {cnt}개", "t", px=True)
        f.printed(_lip_o(rd), 0.55, "hp2", 1.0)
        f.printed(roller_plan_body(rd["r"]), 0.95)
        f.dimension(-rd["rl"], -rd["rl"] - 3, rd["rl"], -rd["rl"] - 3, f"테 지름 {2 * rd['rl']:.1f}", (0, 14))
        f.text(cx, cy + s2 * rd["rl"] + 50, f"몸 지름 {2 * rd['r']:.1f}", "s", px=True)
        f.text(cx, cy + s2 * rd["rl"] + 66, f"몸 {BODY_H:g} + 테 {LIP_T:g}", "s", px=True)
    # 이 확대
    f.at(640, 600, 10.0)
    f.text(640, 455, "톱니 모양 확대(작은 기어 톱니 2개)", "t", px=True)
    sect = affinity.translate(affinity.rotate(spur_outline(Z1, M, BL), 0, origin=(0, 0)), -RP1, 0.0)
    f.printed(sect.intersection(box(-9, -11, 9, 11)), 0.95)
    f.polyline([(-RP1 + RP1 * math.cos(a / 400.0), RP1 * math.sin(a / 400.0)) for a in range(-100, 101)], "#c2410c", 0.8, dash="2 2")
    tip = K.CM.tip_thickness(Z1, M, s=math.pi * M / 2 - BL)
    f.text(640, 600 + 10 * 11 + 18, f"톱니 높이 {RA1 - RF1:.2f} mm, 톱니 끝 두께 {tip:.2f} mm", "s", px=True)
    # 표
    x0, y0 = 40, 760
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 28 + 36 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개" + (f"  (구멍 {', '.join(sk['at'])})" if sk["at"] else "  (팔 끝 구멍)"), "t", "start", px=True)
        f.text(x0 + 8, yy + 17, sk["use"], "s", "start", px=True)
    yy = y0 + 28 + 36 * len(SKEWERS) + 6
    f.text(x0, yy, f"멈춤 고리(공용) 얇은 것 2 mm: {RINGS[2]}개(꼬치마다 1개)", "t", "start", px=True)
    f.text(x0, yy + 22, f"두꺼운 것(4 mm) {RINGS[4]}개. 더 살 것: 없음(고무줄·끈 안 써요).", "t", "start", px=True)
    f.text(x0, yy + 44, f"모두 256 mm 출력판 안에 들어가요(가장 큰 것 지름 {2 * R_OUT:.0f} mm). 그림의 Ø 는 지름 표시예요.", "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def _lip_o(rd):
    return Point(0, 0).buffer(rd["rl"], 96).difference(K.turn_hole())


def draw_steps():
    p1, ring, arm, hc = _p1(), _ring(), _arm(), _handle_c()
    rolls = [_roller2d(rd) for rd in ROLL]
    lips = [_lip2d(rd) for rd in ROLL]
    rings_k = [Point(x, y).buffer(K.RING_OD / 2 - 0.2, 48) for (x, y) in [P1] + PR]
    allsk = [H1] + HR
    ax = [("뒤판", BOARD_T, "board")]
    steps = [
        dict(cap=f"{H1}, {HR[0]}, {HR[1]}, {HR[2]} 구멍에 꼬치 {SK1_LEN} mm 를 뒤에서 꽂아요. 뒤끝은 뒤판 뒷면에서 2 mm 나와요. 가운데 {H_RING} 는 비워 둬요.",
             sk=allsk, stack=ax + [("앞으로 17", 17, "gap")], stack_title="꼬치 옆모습"),
        dict(cap="고리 기어를 뒤판에 대고 놓아요. 작은 기어 꼬치가 고리 안에 와요. 롤러를 끼울 때까지 한 손으로 받쳐 들어요.",
             new=[ring], sk_old=allsk, stack=ax + [(f"고리 기어 {RT:g}", RT, "new")], stack_title="고리 기어 옆모습"),
        dict(cap=f"아래 {HR[1]}(작은 롤러)와 오른쪽 {HR[2]}(큰 롤러)에 롤러를 먼저 끼워요(고리 기어는 한 손으로 받쳐 든 채). 큰 원판(테)이 앞으로 와 고리 기어 둘레를 덮고 받쳐 줘요. 손을 떼도 돼요.",
             new=[rolls[1], rolls[2]] + [lips[1].buffer(0.01), lips[2].buffer(0.01)], old=[ring], sk_old=[H1, HR[0]],
             stack=ax + [(f"롤러 몸 {BODY_H:g}", BODY_H, "new"), (f"테 {LIP_T:g}", LIP_T, "new")], stack_title="롤러 옆모습"),
        dict(cap=f"작은 기어(톱니 {Z1}개)를 {H1} 꼬치에 끼워요. 고리 기어의 톱니 사이로 톱니가 들어가게 살짝 돌려 가며 밀어요.",
             new=[p1, arm], old=[ring, rolls[1], rolls[2], lips[1], lips[2]], sk_old=[H1, HR[0]],
             stack=ax + [(f"작은 기어 {GT:g}", GT, "new"), (f"팔 {ARM_T:g}", ARM_T, "new")], stack_title="작은 기어 옆모습"),
        dict(cap=f"마지막으로 위 {HR[0]}(작은 롤러)에 롤러를 끼워요. 이제 고리 기어가 롤러 셋에 에워싸여요.",
             new=[rolls[0], lips[0].buffer(0.01)], old=[ring, p1, arm, rolls[1], rolls[2], lips[1], lips[2]], sk_old=allsk,
             stack=ax + [(f"롤러 몸 {BODY_H:g}", BODY_H, "new"), (f"테 {LIP_T:g}", LIP_T, "new")], stack_title="롤러 옆모습"),
        dict(cap="네 꼬치 앞에 얇은 고리(2 mm)를 1개씩 끼워요. 0.5 mm 띄워요.",
             new=rings_k, old=[ring, p1, arm] + rolls, sk_old=allsk,
             stack=ax + [(f"롤러 {ROLL_H:g}", ROLL_H, "old"), ("", 0.5, "gap"), ("고리 2", RING_T, "new")], stack_title="롤러 쪽 옆모습"),
        dict(cap=f"작은 기어 팔 끝 구멍에 꼬치 {HANDLE_LEN} mm 를 앞에서 꽂아 손잡이로 써요. 뒤끝이 작은 기어 앞면에 닿게 해요.",
             new=[hc.buffer(0.4)], old=[ring, p1, arm] + rolls + rings_k, sk_old=allsk,
             stack=[("기어+팔", Z_ARM1, "old"), (f"손잡이 꼬치 앞으로 {HANDLE_LEN - ARM_T:g}", HANDLE_LEN - ARM_T, "new")], stack_title="손잡이 꼬치 옆모습", rod=False),
        dict(cap="손잡이를 잡고 작은 기어를 돌려요. 고리 기어가 같은 방향으로, 더 천천히 돌아요.",
             old=[ring, p1, arm] + rolls + rings_k + [hc], sk_old=allsk,
             spin=[(P1[0], P1[1], RA1 + 5.0, -50, 50), (C2[0], C2[1], R_OUT + 6.0, -70, -15)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("C", "S"), rows=(1, 15), turn=0, per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def vol(m):
    return float(m.volume())


def _shift_region():
    """링 중심이 롤러 틈 안에서 옮겨 갈 수 있는 삼각형(꼭짓점)과 가장 큰 이동 거리"""
    us = [(math.cos(math.radians(rd["ang"])), math.sin(math.radians(rd["ang"]))) for rd in ROLL]
    verts = []
    for i in range(3):
        for j in range(i + 1, 3):
            (a1, b1), (a2, b2) = us[i], us[j]
            det = a1 * b2 - a2 * b1
            if abs(det) < 1e-9:
                continue
            sx, sy = (GAP_R * b2 - GAP_R * b1) / det, (a1 * GAP_R - a2 * GAP_R) / det
            if all(sx * ux + sy * uy <= GAP_R + 1e-9 for ux, uy in us):
                verts.append((sx, sy))
    return verts, max(math.hypot(*v) for v in verts)


def check():
    rows = []
    # 1 축 자리·축 사이 거리
    names = [K.name_of(*P1), K.name_of(*C2)] + [K.name_of(*p) for p in PR]
    rows.append(K.row("축 자리가 뒤판 구멍 위(작은 기어·고리 기어 가운데·롤러 셋)", names == [H1, H_RING] + HR and abs(P1[1] - C2[1]) < 1e-9,
                      f"작은 기어 축 {H1}, 고리 기어 가운데 {H_RING}(같은 높이), 롤러 꼬치 " + ", ".join(HR) + " 구멍이에요"))
    rows.append(K.row("축 사이 거리 = 모듈 곱하기 (고리 기어 톱니 수 빼기 작은 기어 톱니 수) 나누기 2 = 구멍 3칸", abs(M * (Z2 - Z1) / 2 - C_DIST) < 1e-9 and abs(C_DIST - 30.0) < 1e-9 and abs(RP2 - RP1 - C_DIST) < 1e-9,
                      f"모듈 {M:g} 곱하기 톱니 수 차이 {Z2 - Z1} 나누기 2 는 {M * (Z2 - Z1) / 2:g} mm 이고, 고리 기어 피치 반지름 {RP2:g} 에서 작은 기어 피치 반지름 {RP1:g} 을 뺀 값과 같아요(3D 모델은 같은 식으로 {MODEL_C:g} mm)"))
    rows.append(K.row("고리 기어 가운데에는 꼬치가 없음(축 없이 롤러가 받침)", all(math.hypot(p[0] - C2[0], p[1] - C2[1]) > 1.0 for p in PR + [P1]),
                      f"고리 기어 가운데 {H_RING} 는 비움, 롤러 {len(PR)}개가 둘레를 받쳐요"))
    # 2 한 바퀴 맞물림(내접 간섭: 이끝 걸림 없음)
    n = Z1 * 8
    ov, gmin = 0.0, 9e9
    for i in range(n):
        th = 360.0 * (i + 0.37) / n
        g1, g2 = _pair(th)
        ov = max(ov, g1.intersection(g2).area)
        gmin = min(gmin, g1.distance(g2))
    rows.append(K.row(f"작은 기어 한 바퀴({n}곳에서 확인) 두 기어 단면이 겹치지 않고 물림(톱니 끝 걸림 없음)", ov < 1e-6,
                      f"겹친 넓이 최대 {ov:.6f} mm², 가장 가까운 거리 {gmin:.3f} mm"))
    # 이끝이 반대편 이뿌리 둥근 부분에 안 닿음(작은 기어 이끝이 링 이뿌리 원 안)
    far = C_DIST + RA1
    rows.append(K.row("작은 기어 톱니 끝이 고리 기어 톱니 뿌리 원 안(걸림 없음)", far <= RR2 - 0.3 and RA1 < RT2 + C_DIST + M,
                      f"작은 기어 톱니 끝이 고리 기어 중심에서 가장 멀 때 {far:.2f} mm, 고리 기어 톱니 뿌리 반지름 {RR2:.2f} mm 라서 여유가 {RR2 - far:.2f} mm 예요"))
    # 3 백래시
    fa = [free_arc(th) for th in [STEP1 * k / 12 + 0.31 for k in range(12)]]
    ok = all(a is not None for a in fa)
    arcs = [(b - a) * math.pi / 180 * RP2 for a, b in fa if a is not None]      # 링 피치원에서 노는 거리(양쪽 합)
    rows.append(K.row("백래시(톱니 사이 틈, 고리 기어 피치원에서 앞뒤 합) 0.5~0.7 mm", ok and 0.5 <= min(arcs) and max(arcs) <= 0.7,
                      f"{min(arcs):.3f}~{max(arcs):.3f} mm(톱니 두께를 기어마다 {BL} mm 깎았고, 톱니 한 칸 안 12곳에서 쟀어요)" if ok else "겹침"))
    # 4 축 둘레·롤러 틈 때문에 축 사이가 달라져도 안 겹침
    verts, mx = _shift_region()
    spread = mx + PLAY
    bl_min, bad, cnt = 9e9, None, 0
    dists = []
    for sd in range(16):
        a_ = math.radians(22.5 * sd)
        dx, dy = math.cos(a_), math.sin(a_)
        v = max(verts, key=lambda q: q[0] * dx + q[1] * dy)
        sh = (v[0] + PLAY * dx, v[1] + PLAY * dy)          # 롤러 틈으로 링이 옮겨 간 만큼 + 꼬치 헐거움만큼 더
        dists.append(math.hypot(C_DIST + sh[0], sh[1]))
        for k in range(4):
            th = STEP1 * k / 4 + 0.31
            fr = free_arc(th, sh)
            cnt += 1
            if fr is None:
                bl_min = -1.0
                bad = (22.5 * sd, th)
            else:
                bl_min = min(bl_min, (fr[1] - fr[0]) * math.pi / 180 * RP2)
    rows.append(K.row("롤러 틈·꼬치 헐거움 때문에 축 사이가 달라져도 안 걸림(16방향)", bl_min > 0.1,
                      f"축 사이가 {min(dists):.2f}~{max(dists):.2f} mm 까지 달라져도({cnt}곳에서 확인), 가장 좁을 때 노는 거리 {bl_min:.3f} mm" + (" (걸리는 자세가 있어요)" if bad else "")))
    # 5 속도 비·같은 방향
    ths = [0.4 * k for k in range(16)]
    cs = []
    for th in ths:
        fr = free_arc(th)
        cs.append(ring_rot(th) + (fr[0] + fr[1]) / 2 if fr else float("nan"))
    slope = (cs[-1] - cs[0]) / (ths[-1] - ths[0])
    rows.append(K.row("속도 비 = 톱니 수 비 16 : 40 = 0.4, 같은 방향(3D 모델은 20 : 48)", abs(slope - Z1 / Z2) < 0.004 and slope > 0 and abs(RP1 / RP2 - Z1 / Z2) < 1e-9,
                      f"맞물린 채 재어 보니 고리 기어가 돈 각도는 작은 기어가 돈 각도의 {abs(slope):.4f}배예요(톱니 수 비 {Z1 / Z2:.4f}). 같은 방향으로 돌고, 작은 기어가 {Z2 / Z1:.1f}배 빨리 돌아요"))
    rows.append(K.row("3D 모델의 톱니 수(20 : 48 = 0.417)와 가까운 속도 비", abs(Z1 / Z2 - MODEL_Z[0] / MODEL_Z[1]) < 0.02, f"{Z1 / Z2:.3f} (모델 {MODEL_Z[0] / MODEL_Z[1]:.3f})"))
    # 6 이 모양
    tip = K.CM.tip_thickness(Z1, M, s=math.pi * M / 2 - BL)
    rg = ring_plan()
    rr = RT2 + 0.05
    seg = rg.intersection(Point(0, 0).buffer(rr, 512).exterior.buffer(0.01)).area / 0.02          # 이끝 둘레 근처 이 두께(근사)
    tooth_w = seg / Z2
    rows.append(K.row("톱니 끝 두께 1.2 mm 이상(작은 기어), 고리 기어 톱니 두께", tip >= 1.2 and math.pi * M / 2 - BL >= 3.0 and tooth_w >= 1.2,
                      f"작은 기어 톱니 끝 {tip:.2f} mm, 고리 기어 톱니 끝 근처 {tooth_w:.2f} mm, 피치원에서 톱니 두께 {math.pi * M / 2 - BL:.2f} mm, 톱니 높이 {M * 2.25:.2f} mm"))
    # 7 살 두께
    g1p = gear1_plan()

    def holes_only(g):
        return [Polygon(r) for p in K.D.polys(g) for r in p.interiors]

    def wall_of(rf, g):
        hs = holes_only(g)
        d = 1e9
        circle = Point(0, 0).buffer(rf, 256)
        for i, h in enumerate(hs):
            d = min(d, circle.exterior.distance(h.exterior))
            for j, q in enumerate(hs):
                if i != j:
                    d = min(d, h.exterior.distance(q.exterior))
        return d

    w1 = wall_of(RF1, g1p)
    pad_wall = PAD_R - K.FIT_D / 2
    ring_wall = R_OUT - RR2
    roll_wall = min(ROLL_UP["r"], ROLL_DN["r"]) - K.TURN_D / 2
    rows.append(K.row("살 두께 2 mm 이상(작은 기어 테·바퀴살·허브(가운데 굵은 부분), 팔 끝, 고리 기어 바깥 테, 롤러 몸)",
                      min(w1, pad_wall, ring_wall, roll_wall) >= K.MIN_WALL and RIM_W >= K.MIN_WALL and len(K.D.polys(arm_plan())) == 1 and len(K.D.polys(ring_plan())) == 1,
                      f"작은 기어 {w1:.2f} mm, 팔 끝 {pad_wall:.2f} mm, 고리 기어 바깥 테 {ring_wall:.2f} mm, 롤러 몸 {roll_wall:.2f} mm"))
    # 8 손잡이
    rows.append(K.row("손잡이 꼬치 구멍이 축에서 18 mm 이상, 팔은 기어·고리보다 앞", ARM_L >= 18 and Z_RING1[0] >= Z_ARM1 + 0.3 and HANDLE_Z0 + HANDLE_LEN <= 60,
                      f"축에서 {ARM_L:g} mm, 팔은 뒤판 앞면에서 앞으로 {GT:g}~{Z_ARM1:g} mm, 손잡이 꼬치 앞끝은 {HANDLE_Z0 + HANDLE_LEN:g} mm"))
    reach = C_DIST + ARM_L + PAD_R
    lip_in = min(rd["d"] - rd["rl"] for rd in ROLL)
    rows.append(K.row("손잡이 팔·꼬치가 한 바퀴 돌아도 롤러 테·고리 기어 둘레에 안 닿음", lip_in - reach >= 1.0,
                      f"팔 끝이 고리 기어 중심에서 가장 멀 때 {reach:.1f} mm, 롤러 테 가장 안쪽 {lip_in:.1f} mm 라서 여유가 {lip_in - reach:.1f} mm 예요"))
    rows.append(K.row("고리 기어 앞면 위로 팔이 떠 있음(안 스침)", GT - RT >= 0.3 and HANDLE_Z0 - RT >= 0.3, f"뒤판 앞면에서 앞으로 잰 거리로, 고리 기어 앞면 {RT:g} mm, 작은 기어 앞면 {GT:g} mm, 팔·손잡이 뒤끝 {HANDLE_Z0:g} mm"))
    # 롤러 받침
    angs = sorted(rd["ang"] % 360 for rd in ROLL)
    gaps_ = [angs[(i + 1) % 3] - angs[i] + (360 if i == 2 else 0) for i in range(3)]
    ok_r = all(abs(rd["d"] - rd["r"] - R_OUT - GAP_R) < 1e-9 for rd in ROLL) and max(gaps_) < 180.0
    rows.append(K.row(f"롤러 셋이 고리 기어를 에워싸 받침(사이 각 모두 180° 미만), 틈 {GAP_R:g} mm", ok_r,
                      f"고리 기어 중심에서 본 롤러 방향 " + ", ".join(f"{a:.0f}°" for a in angs) + f", 사이 각 최대 {max(gaps_):.0f}°, 롤러 몸 반지름 작은 것 {ROLL_UP['r']:.2f} mm·큰 것 {ROLL_DN['r']:.2f} mm, 고리 기어 중심이 틈 안에서 움직일 수 있는 거리 최대 {mx:.2f} mm"))
    lip_over = min(rd["rl"] - (rd["d"] - R_OUT) for rd in ROLL)
    rows.append(K.row("롤러 테가 고리 기어 앞면을 2 mm 이상 덮음, 고리 기어 앞쪽 틈 0.3 mm 이상", lip_over - GAP_R >= 2.0 and BODY_H - RT >= 0.3 and lip_over - OVER < 1e-9,
                      f"테가 고리 기어 앞 둘레를 {lip_over - GAP_R:.1f} mm 덮음(고리 기어가 {GAP_R} mm 옮겨 가도), 고리 기어 앞면({RT:g} mm)과 테 뒷면({BODY_H:g} mm) 사이에 틈이 있어요"))
    # 9 뒤판 안·바닥판 위
    xs = [C2[0] - R_OUT, C2[0] + R_OUT] + [rd["x"] + s * rd["rl"] for rd in ROLL for s in (-1, 1)]
    ys = [C2[1] - R_OUT, C2[1] + R_OUT] + [rd["y"] + s * rd["rl"] for rd in ROLL for s in (-1, 1)]
    rows.append(K.row("고리 기어·롤러가 뒤판 안(가로·세로)·바닥판 위", min(xs) > K.BOARD_X[0] + 5 and max(xs) < K.BOARD_X[1] - 5 and max(ys) < K.BOARD_Y[1] - 5 and min(ys) > K.BASE_TOP + 5,
                      f"뒤판 가운데에서 왼쪽 {-min(xs):.1f} mm ~ 오른쪽 {max(xs):.1f} mm 안에 있고, 바닥판 윗면에서 {min(ys) - K.BASE_TOP:.1f} mm 위, 뒤판 위 끝에서 {K.BOARD_Y[1] - max(ys):.1f} mm 아래에 있어요"))
    # 10 층·고리·꼬치
    lens_ok = all(s["len"] % 5 == 0 for s in SKEWERS)
    f1, fr_ = SK1_Z[1], SKR_Z[1]
    rows.append(K.row("꼬치 길이(5 mm 단위)·고리 앞 여유·외팔", lens_ok and f1 - Z_RING1[1] >= 1.0 and fr_ - Z_RING_R[1] >= 1.0 and max(f1, fr_, HANDLE_Z0 + HANDLE_LEN) <= 40,
                      f"뒤판 앞면에서 앞으로 잰 꼬치 앞끝: 작은 기어 꼬치 {SK1_LEN} mm 는 {f1:g} mm(얇은 고리 {Z_RING1[0]}~{Z_RING1[1]} mm 앞으로 {f1 - Z_RING1[1]:.1f} mm 나옴), 롤러 꼬치 {SKR_LEN} mm 는 {fr_:g} mm(얇은 고리 {Z_RING_R[0]:.1f}~{Z_RING_R[1]:.1f} mm 앞으로 {fr_ - Z_RING_R[1]:.1f} mm 나옴), 손잡이는 {HANDLE_Z0 + HANDLE_LEN:g} mm"))
    gaps = {"작은 기어 팔과 얇은 고리": Z_RING1[0] - Z_ARM1, "롤러와 얇은 고리": Z_RING_R[0] - ROLL_H}
    rows.append(K.row("얇은 고리와 부품 사이 0.3 mm 이상(안 붙어 가볍게 돎)", min(gaps.values()) >= 0.3, ", ".join(f"{k} 사이 {v:.1f} mm" for k, v in gaps.items())))
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05 and abs(PLAY - 0.2) < 1e-9, f"도는 구멍 지름 {K.TURN_D} mm, 꼭 끼는 구멍 지름 {K.FIT_D} mm, 꼬치 지름 {K.SKEWER_D} mm, 한쪽 여유 {PLAY:.2f} mm"))
    # 11 입체 겹침(여러 자세)
    def bx(x0, x1, y0, y1, z0, z1):
        return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))

    stat = dict(board=bx(-115, 115, 3, 173, -BOARD_T, 0), base=bx(-120, 120, 0, K.BASE_TOP, -48, 48),
                꼬치1=sk_solid(*P1, *SK1_Z), 고리1=ring_solid_k(*P1, Z_RING1[0]))
    for i, rd in enumerate(ROLL):
        stat[f"롤러{i + 1}"] = roller_asm(rd)
        stat[f"롤러꼬치{i + 1}"] = sk_solid(rd["x"], rd["y"], *SKR_Z)
        stat[f"롤러고리{i + 1}"] = ring_solid_k(rd["x"], rd["y"], Z_RING_R[0])
    worst_v, where = 0.0, ""
    for k in range(10):
        th = 36.0 * k + 7.0
        mov = dict(작은기어=pinion_asm(th) + handle_solid(th), 링=ring_asm(th))
        for a, ma in mov.items():
            for b, mb in list(stat.items()) + [(kk, vv) for kk, vv in mov.items() if kk != a]:
                if a == "링" and b == "작은기어":
                    continue
                v = vol(ma ^ mb)
                if v > worst_v:
                    worst_v, where = v, f"({a}와 {b}, {th:g}° 돌렸을 때)"
    rows.append(K.row("부품 겹침 0 (10가지 각도에서, 꼬치·얇은 고리·롤러·손잡이·뒤판 포함, 맞물림 포함)", worst_v < 0.5, f"가장 큰 겹침 {worst_v:.3f} mm³" + (f" {where}" if worst_v >= 0.001 else "")))
    rows.append(K.row("고리 기어가 한 덩어리", len(K.D.polys(ring_plan())) == 1, "고리 기어는 바깥 테로 이어진 한 덩어리예요"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    """조립 좌표: x·y 뒤판 구멍 좌표, z 는 뒤판 앞면에서 앞으로(뒤판 −6~0)."""
    th = TH_VIEW
    sk1 = [dict(kind="skewer", len=SK1_LEN, at=H1, solid=sk_solid(*P1, *SK1_Z))] + \
          [dict(kind="skewer", len=SKR_LEN, at=hn, solid=sk_solid(rd["x"], rd["y"], *SKR_Z)) for rd, hn in zip(ROLL, HR)]
    return dict(
        turn=0,
        view=dict(az=-20, el=18, zoom=1.0),
        steps=[
            dict(text=f"무대는 세워서 써요. 뒤판이 앞을 보고 바닥판이 아래에 깔려 있어요. 꼬치를 표대로 잘라요: {SK1_LEN} mm 4개, {HANDLE_LEN} mm 1개예요.", add=[]),
            dict(text=f"{H1}, {HR[0]}, {HR[1]}, {HR[2]} 구멍에 {SK1_LEN} mm 꼬치를 뒤에서 꽂아요. 뒤끝이 뒤판 뒷면에서 2 mm 쯤 나오게 꾹 눌러요. 가운데 {H_RING} 는 비워 둬요.",
                 add=sk1),
            dict(text="고리 기어를 뒤판에 대고 놓아요. 작은 기어 꼬치가 고리 안에 들어오게 해요. 롤러 꼬치 셋은 고리 바깥에 있어요. 롤러를 끼울 때까지 한 손으로 받쳐 들어요.",
                 add=[dict(kind="print", file="034-ring.stl", solid=ring_asm(th))]),
            dict(text=f"아래 {HR[1]}(작은 롤러)와 오른쪽 {HR[2]}(큰 롤러) 꼬치에 롤러를 먼저 끼워요. 큰 원판(테)이 앞으로 와서 고리 기어 둘레를 덮고, 고리 기어를 받쳐 줘요. 이제 손을 떼도 돼요.",
                 add=[dict(kind="print", file="034-roller-small.stl", solid=roller_asm(ROLL[1])),
                      dict(kind="print", file="034-roller-large.stl", solid=roller_asm(ROLL[2]))]),
            dict(text=f"작은 기어(톱니 {Z1}개)를 {H1} 꼬치에 끼워요. 고리 기어의 톱니 사이로 톱니가 들어가게 살짝 돌려 가며 밀어요. 팔이 앞으로 와요.",
                 add=[dict(kind="print", file="034-pinion.stl", solid=pinion_asm(th))]),
            dict(text=f"마지막으로 위 {HR[0]}(작은 롤러) 꼬치에 롤러를 끼워요. 이제 고리 기어가 롤러 셋에 에워싸여요.",
                 add=[dict(kind="print", file="034-roller-small.stl", solid=roller_asm(ROLL[0]))]),
            dict(text="네 꼬치 앞에 얇은 고리(2 mm)를 1개씩 밀어 넣어요. 0.5 mm 띄워 가볍게 돌게 해요.",
                 add=[dict(kind="ring", t=2, solid=ring_solid_k(*P1, Z_RING1[0]))] +
                     [dict(kind="ring", t=2, solid=ring_solid_k(rd["x"], rd["y"], Z_RING_R[0])) for rd in ROLL]),
            dict(text=f"{HANDLE_LEN} mm 꼬치를 작은 기어 팔 끝 구멍에 앞에서 꽂아 손잡이로 써요. 뒤끝이 작은 기어 앞면에 닿게 해요.",
                 add=[dict(kind="skewer", len=HANDLE_LEN, at="손잡이", solid=handle_solid(th))]),
            dict(text="손잡이를 잡고 작은 기어를 돌려요. 고리 기어가 같은 방향으로 더 천천히 돌아요. 톱니를 세어 봐요.", add=[]),
        ])
