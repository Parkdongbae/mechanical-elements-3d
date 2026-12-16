# 055 두 속도 기어 (구멍판·출력만으로) — 작은 기어 하나가 가운데 기어(바깥 이)와 고리 기어(안쪽 이)에 동시에 물려, 두 기어가 서로 다른 속도로 돌아요.
# 따라 만든 3D 모델: src/mm507/models/m055.ts, 설계표: docs/mm507-sheets/055.md
#
# 모델: 작은 기어 12 이 · 가운데 기어 20 이 · 고리 기어 44 이, 모듈 0.045 × 50 = 2.25 mm, 작은 기어와 가운데 기어(고리 기어와 한 중심)
#       사이 36 mm. 작은 기어가 가운데 기어의 왼쪽에서 바깥으로 물리고, 고리 기어의 왼쪽 안벽에서 안쪽으로 물려요.
#       이 수 44 = 20 + 2 × 12 라서 작은 기어는 두 기어에 같은 거리로 물려요. 고리 기어는 축이 없어 바깥에서 롤러 3개가 받쳐요(30°, 150°, 270°).
# 여기서는 같은 이 수(12 : 20 : 44)를 그대로 두고, 두 축 사이를 구멍 격자 40 mm(4칸)에 정확히 맞추려고
#   모듈을 2.25 → 2.5 mm 로 키웠어요(2.5 × (20 + 12) ÷ 2 = 40 mm = 2.5 × (44 − 12) ÷ 2).
#
# 이 번호는 미끄러지는 기어가 없어요. 모델처럼 작은 기어 하나가 두 기어와 늘 같이 물리고, 두 기어의 속도 차이가 바로 「두 속도」예요.
# 그래서 「두 자리」 대신 한 바퀴 내내 두 맞물림이 동시에 겹침 없이 성립하는지 숫자로 검사해요.
#
# 기어 함수는 n024·n034 에서 베껴 와요: spur_outline(인벌류트 곧은 이), 고리 기어 이 모양은 같은 인벌류트로 「이 사이」를 깎아 만들어요.
# 층(뒤판 앞면 = z 0, 앞으로 +):
#   작은 기어 0~8 · 손잡이 팔 8~13 · 고리 13.5~15.5  /  가운데 기어 0~7.5 · 고리 8~10  /  링 0~7.5
#   롤러 몸 0~7.9 · 롤러 테 7.9~9.9 · 고리 10.4~12.4
# 롤러는 모델 자리(위 둘·아래 하나)에 하나를 더해 넷이에요. 더한 하나(오른쪽 R9)는 작은 기어 맞은편에서 고리가 작은 기어 쪽으로
#   밀려 이가 너무 깊이 물리는 것을 막아요(롤러 틈 0.2 + 롤러 구멍 헐거움 0.2 만큼만 옮겨 가요).
import math
from functools import lru_cache

import manifold3d as mf
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 55
NAME = "두 속도 기어"
MODEL = "m055"

# ═════════════════ 3D 모델 값 ═════════════════
MODEL_M = 0.045 * K.UNIT                # 2.25 mm
MODEL_C = 0.72 * K.UNIT                 # 작은 기어와 가운데 기어 사이 36 mm
MODEL_Z = (12, 20, 44)
MODEL_O = K.model_xy(0.0, 1.85)         # 가운데·고리 중심 (0, 92.5)
MODEL_P = K.model_xy(-0.72, 1.85)       # 작은 기어 (−36, 92.5)

# ═════════════════ 기어 치수 ═════════════════
ZB, ZA, ZC = 12, 20, 44                 # 작은 기어 · 가운데 기어 · 고리 기어 잇수
M = 2.5                                 # 모듈
HB, HA = "G9", "K9"                     # 작은 기어 꼬치 구멍 · 가운데(두 기어 공통) 꼬치 구멍
PB, O = K.hole(HB), K.hole(HA)
C_DIST = O[0] - PB[0]                   # 두 축 사이 40 mm (구멍 4칸)
RPB, RPA, RPC = ZB * M / 2, ZA * M / 2, ZC * M / 2        # 피치 반지름 15 · 25 · 55
RAB, RFB = RPB + M, RPB - 1.25 * M      # 작은 기어 이끝 · 이뿌리 반지름
RAA, RFA = RPA + M, RPA - 1.25 * M      # 가운데 기어 이끝 · 이뿌리 반지름
RING_HA = 0.75                          # 고리 이 높이(이끝 쪽)를 모듈의 0.75 배로 낮춤: 12이 작은 기어의 이뿌리에 고리 이끝이 스치지 않게
RTC, RRC = RPC - RING_HA * M, RPC + 1.5 * M       # 고리 이끝(안쪽) · 이뿌리(바깥쪽, 작은 기어 이끝이 깊이 들어와도 안 닿게 1.5m) 반지름
R_OUT = 62.5                            # 고리 바깥 반지름(이뿌리에서 3.75 mm 테)
BL = 0.30                               # 이 두께에서 뺀 틈(기어마다)
STEPB = 360.0 / ZB
PLAY = (K.TURN_D - K.SKEWER_D) / 2      # 꼬치와 도는 구멍 사이 한쪽 여유
AX_PLAY = 0.4                           # 맞물림 검사에서 축이 놀아도 되는 거리(한쪽)

GT = 8.0                                # 작은 기어 두께
AT = 7.5                                # 가운데 기어 두께
RT = 7.5                                # 고리 기어 두께(작은 기어보다 0.5 얇아 손잡이 팔이 안 스쳐요)
ARM_T = 5.0
ARM_L, ARM_W, PAD_R = 18.0, 10.0, 5.0   # 손잡이 구멍은 축에서 18 mm
HUB_R, RIM_W, SPOKE_W, N_SPOKE = 8.0, 4.0, 8.0, 4
HANDLE_LEN = 30
HANDLE_Z0 = GT                          # 손잡이 꼬치 뒤끝은 작은 기어 앞면에 닿게
RING_T = 2.0
Z_ARM1 = GT + ARM_T                     # 13
Z_RING_B = (Z_ARM1 + 0.5, Z_ARM1 + 0.5 + RING_T)      # 13.5~15.5
Z_RING_A = (AT + 0.5, AT + 0.5 + RING_T)               # 8~10

# 롤러(굴림 꼬치 넷)
GAP_R = 0.2                             # 롤러와 고리 바깥 사이 틈
OVER = 3.5                              # 롤러 테가 고리 앞면을 덮는 폭(고리가 롤러 사이에서 옮겨 가도 2 mm 넘게)
LIP_T = 2.0
BODY_H = RT + 0.4                       # 롤러 몸 두께 7.9(고리 기어보다 0.4 두꺼워 안 끼어요)
ROLL_H = BODY_H + LIP_T                 # 9.9
Z_RING_R = (ROLL_H + 0.5, ROLL_H + 0.5 + RING_T)      # 10.4~12.4
HR = ["E13", "Q13", "K2", "R9"]         # 롤러 꼬치 구멍(왼쪽 위·오른쪽 위·아래·오른쪽)
PR = [K.hole(h) for h in HR]
SK_BACK = 2.0
SK_LEN = 25
SK_Z = (-K.BOARD_T - SK_BACK, SK_LEN - K.BOARD_T - SK_BACK)     # (−8, 17)
BOARD_T = K.BOARD_T
TH_VIEW = 25.0                          # 그림·조립 단계에서 작은 기어를 돌려 둔 각(도)
RING_OFF = 0.0                          # 고리의 이 사이 위상 보정(검사로 찾음)


def _rollers():
    out = []
    for (x, y) in PR:
        d = math.hypot(x - O[0], y - O[1])
        out.append(dict(x=x, y=y, d=d, ang=math.degrees(math.atan2(y - O[1], x - O[0])),
                        r=d - R_OUT - GAP_R, rl=d - (R_OUT - OVER)))
    return out


ROLL = _rollers()
ROLL_BIG, ROLL_SM = ROLL[0], ROLL[2]    # 큰 것(위 둘, 같은 모양)·작은 것(아래·오른쪽, 같은 모양)


# ═════════════════ 기어 만드는 함수 ═════════════════
@lru_cache(None)
def spur_outline(z, m, bl=BL):
    """곧은 이 기어 바깥 윤곽(인벌류트, 압력각 20°). 0번 이의 가운데가 +x 쪽. 이 두께 = πm/2 − bl"""
    return K.gear(z, m, bl=bl)


@lru_cache(None)
def ring_void(z=ZC, m=M, bl=BL):
    """고리 기어 안쪽 빈 모양: 같은 인벌류트 이 모양을 거꾸로 써요(고리의 이 두께 = πm/2 − bl, 이끝 반지름 rp − 0.75m, 이뿌리 반지름 rp + 1.5m).
    0번 이 사이(빈 곳의 이)의 가운데가 +x 쪽"""
    rp = z * m / 2
    return K.CM.involute_gear(z, m, s=math.pi * m / 2 + bl, ra=rp + 1.5 * m, rf=rp - RING_HA * m)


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


def mesh_phase(z1, z2, th1):
    """기어 1(이 0번이 +x, 기어 2 는 +x 쪽에 놓임)이 th1 도 돌았을 때 기어 2(짝수 잇수)가 이 사이에 물리는 각. 방향은 반대"""
    return 180.0 / z2 - (z1 / z2) * th1


def ring_rot(th1):
    """작은 기어(이 0번이 +x, 고리 중심의 왼쪽)가 th1 도 돌았을 때 고리가 이 사이에 정확히 물리는 각(같은 방향). 고리 = 180 − (ZB/ZC)(180 − th1)"""
    return 180.0 - (ZB / ZC) * (180.0 - th1) + RING_OFF


def pinion_plan0():
    return spur_outline(ZB, M, BL).difference(K.turn_hole())


def _pinion_at(th1):
    """가운데·고리의 중심이 원점일 때 작은 기어(왼쪽)"""
    return affinity.translate(affinity.rotate(spur_outline(ZB, M, BL), th1, origin=(0, 0)), -C_DIST, 0.0)


def _gearA_at(th1, shift=(0.0, 0.0), d=0.0):
    return affinity.translate(affinity.rotate(spur_outline(ZA, M, BL), mesh_phase(ZB, ZA, th1) + d, origin=(0, 0)), shift[0], shift[1])


def _ring_at(th1, shift=(0.0, 0.0), d=0.0):
    return affinity.translate(affinity.rotate(ring_plan(), ring_rot(th1) + d, origin=(0, 0)), shift[0], shift[1])


def _swing(ovfun, eps=1e-6):
    """ovfun(d) = 각 d(도)만큼 더 돌렸을 때 겹친 넓이. 닿기 전까지 앞뒤로 돌 수 있는 각 (lo, hi). 처음부터 겹치면 겹치지 않는 자리부터 찾아요"""
    d0 = 0.0
    if ovfun(0.0) > eps:
        d0 = None
        for k in range(1, 201):
            for sg in (1, -1):
                if ovfun(sg * 0.02 * k) <= eps:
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
            if ovfun(d0 + sg * (a + step)) > eps:
                b = a + step
                break
            a += step
        if b is None:                       # 6° 안에서 닿지 않음 = 헐겁게 풀려 있음(걸리지 않음)
            out.append(d0 + sg * 6.0)
            continue
        for _ in range(14):
            mid = (a + b) / 2
            if ovfun(d0 + sg * mid) > eps:
                b = mid
            else:
                a = mid
        out.append(d0 + sg * a)
    return out[1], out[0]


def free_arc_A(th1, shift=(0.0, 0.0)):
    """작은 기어를 th1 에 붙잡고 가운데 기어를 앞뒤로 돌려 닿기 전까지 갈 수 있는 각(도)"""
    g1 = _pinion_at(th1)
    return _swing(lambda d: g1.intersection(_gearA_at(th1, shift, d)).area)


def free_arc_C(th1, shift=(0.0, 0.0)):
    """작은 기어를 th1 에 붙잡고 고리를 앞뒤로 돌려 닿기 전까지 갈 수 있는 각(도)"""
    g1 = _pinion_at(th1)
    return _swing(lambda d: g1.intersection(_ring_at(th1, shift, d)).area)


# ═════════════════ 부품 ═════════════════
def arm_plan():
    """작은 기어 앞에 한 몸으로 얹는 손잡이 팔(자기 좌표, 바퀴살 위 +y 방향): 가운데 꼬치 구멍 · 끝에 손잡이 꼬치 구멍"""
    g = LineString([(0, 0), (0, ARM_L)]).buffer(ARM_W / 2, 48)
    g = unary_union([g, Point(0, ARM_L).buffer(PAD_R, 48)])
    return g.difference(K.turn_hole()).difference(K.fit_hole(0, ARM_L))


def pinion_solid():
    """뽑는 자세: 작은 기어 뒷면이 바닥(z 0), 팔이 위(8~13) — 받침 필요 없음"""
    return K.prism(pinion_plan0(), 0.0, GT) + K.prism(arm_plan(), GT - 0.01, Z_ARM1)


def gearA_plan():
    return spur_body(ZA, M)


def gearA_solid():
    return K.prism(gearA_plan(), 0.0, AT)


def ring_solid():
    return K.prism(ring_plan(), 0.0, RT)


def roller_plan_body(r):
    return Point(0, 0).buffer(r, 96).difference(K.turn_hole())


def roller_solid(r, rl):
    """뽑는 자세: 테(큰 원판)가 바닥(z 0~2), 몸이 위 — 받침 필요 없음. 조립할 때는 뒤집어 테가 앞에 와요"""
    lip = Point(0, 0).buffer(rl, 96).difference(K.turn_hole())
    return K.prism(lip, 0.0, LIP_T) + K.prism(roller_plan_body(r), LIP_T - 0.01, ROLL_H)


def roller_big_solid():
    return roller_solid(ROLL_BIG["r"], ROLL_BIG["rl"])


def roller_small_solid():
    return roller_solid(ROLL_SM["r"], ROLL_SM["rl"])


# ═════════════════ 조립 입체(뒤판 좌표, z = 뒤판 앞면에서 앞으로) ═════════════════
def pinion_asm(th1=TH_VIEW):
    return pinion_solid().rotate((0.0, 0.0, th1)).translate((PB[0], PB[1], 0.0))


def gearA_asm(th1=TH_VIEW):
    return gearA_solid().rotate((0.0, 0.0, mesh_phase(ZB, ZA, th1))).translate((O[0], O[1], 0.0))


def ring_asm(th1=TH_VIEW):
    return ring_solid().rotate((0.0, 0.0, ring_rot(th1))).translate((O[0], O[1], 0.0))


def roller_asm(rd):
    return roller_solid(rd["r"], rd["rl"]).mirror((0.0, 0.0, 1.0)).translate((rd["x"], rd["y"], ROLL_H))


def sk_solid(x, y, z0, z1):
    return K.prism(Point(x, y).buffer(K.SKEWER_D / 2, 32), z0, z1)


def ring_solid_k(x, y, z0, t=RING_T):
    return K.prism(Point(x, y).buffer(K.RING_OD / 2, 48).difference(Point(x, y).buffer(K.RING_D / 2, 48)), z0, z0 + t)


def handle_pt(th1=TH_VIEW):
    a = math.radians(90.0 + th1)
    return (PB[0] + ARM_L * math.cos(a), PB[1] + ARM_L * math.sin(a))


def handle_solid(th1=TH_VIEW):
    hx, hy = handle_pt(th1)
    return sk_solid(hx, hy, HANDLE_Z0, HANDLE_Z0 + HANDLE_LEN)


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="055-pinion.stl", label=f"작은 기어({ZB}이) + 손잡이 팔(한 몸)", count=1, make=pinion_solid,
         pose="기어 뒷면(팔 반대쪽)을 바닥에 놓고 뽑아요. 받침 필요 없음"),
    dict(file="055-gear-mid.stl", label=f"가운데 기어({ZA}이, 바깥에 이)", count=1, make=gearA_solid,
         pose="한쪽 면을 바닥에 놓고 납작하게 뽑아요. 받침 필요 없음"),
    dict(file="055-ring.stl", label=f"고리 기어({ZC}이, 안쪽에 이)", count=1, make=ring_solid,
         pose="한쪽 면을 바닥에 놓고 납작하게 뽑아요. 받침 필요 없음"),
    dict(file="055-roller-big.stl", label="큰 롤러(테가 있는 굴림 바퀴)", count=2, make=roller_big_solid,
         pose="큰 원판(테)을 바닥에 놓고 뽑아요. 받침 필요 없음"),
    dict(file="055-roller-small.stl", label="작은 롤러(테가 있는 굴림 바퀴)", count=2, make=roller_small_solid,
         pose="큰 원판(테)을 바닥에 놓고 뽑아요. 받침 필요 없음"),
]
SKEWERS = [
    dict(len=SK_LEN, count=2, use="작은 기어 축, 가운데 기어 축 (뒤로 2 mm, 앞에 얇은 고리)", at=[HB, HA]),
    dict(len=SK_LEN, count=4, use="롤러 축 4개 (뒤로 2 mm, 앞에 얇은 고리)", at=HR),
    dict(len=HANDLE_LEN, count=1, use="손잡이(작은 기어 팔 끝 구멍에 꽂음)", at=[]),
]
RINGS = {2: 6, 4: 0}
BUY = []

GUIDE = dict(
    principle=f"작은 기어 하나가 가운데 기어(바깥에 이)와 고리 기어(안쪽에 이)에 한꺼번에 물려요. 작은 기어를 돌리면 가운데 기어와 고리 기어는 서로 반대 방향으로 돌고, 속도도 달라요. "
              f"이(톱니)의 개수가 작은 기어 {ZB}개, 가운데 기어 {ZA}개, 고리 기어 {ZC}개라서, 작은 기어가 한 바퀴 돌 때 가운데 기어는 {ZB}/{ZA} 바퀴(0.6 바퀴), 고리 기어는 {ZB}/{ZC} 바퀴(약 0.27 바퀴)만 돌아요. 가운데 기어는 작은 기어와 반대쪽으로, 고리 기어는 작은 기어와 같은 쪽으로 돌아요. "
              f"그래서 가운데 기어가 고리 기어보다 2.2배 빨라요. 고리 기어는 가운데가 비어 있어서 꼬치로 잡을 수 없어요. 그래서 바깥 둘레를 롤러(꼬치에 끼워 구르는 작은 바퀴) {len(HR)}개가 받쳐 줘요.",
    steps=[
        f"꼬치를 {SK_LEN} mm {2 + len(HR)}개, {HANDLE_LEN} mm 1개로 잘라요. 자른 끝은 사포로 다듬어요.",
        f"뒤판 뒤에서 {HB}, {HA}, {', '.join(HR)} 구멍에 {SK_LEN} mm 꼬치를 꼭 끼워요. 꼬치 뒤끝은 뒤판 뒷면에서 2 mm 나와요.",
        f"고리 기어를 롤러보다 먼저 놓아요(롤러의 테가 고리 기어 앞을 덮어서, 롤러를 먼저 끼우면 고리 기어가 못 들어가요). 뒤판에 대고 {HA} 꼬치가 고리 안 가운데에 오게 한 손으로 받쳐 들어요.",
        f"아래 {HR[2]} 꼬치에 작은 롤러를 끼워요. 큰 원판(테)이 앞으로 오게 해요. 테가 고리 기어의 앞 둘레를 살짝 덮고, 고리 기어가 이 롤러에 얹혀요.",
        f"가운데 기어({ZA}이)를 {HA} 꼬치에 끼워요. 고리 기어 안쪽에서 돌아요.",
        f"작은 기어({ZB}이)를 {HB} 꼬치에 끼워요. 손잡이 팔(작은 기어 앞에 한 몸으로 달린 막대)이 앞으로 오게 하고, 가운데 기어와 고리 기어의 이 사이로 이가 한꺼번에 들어가게 살짝 돌려 가며 밀어요.",
        f"위 {HR[0]}, {HR[1]} 꼬치에 큰 롤러를, 오른쪽 {HR[3]} 꼬치에 작은 롤러를 끼워요. 이제 고리 기어가 롤러 넷에 에워싸여 앞으로 빠지지 않아요.",
        f"꼬치 {2 + len(HR)}개 앞에 얇은 고리를 1개씩 밀어 넣어요. 롤러와 기어가 빠지지 않고, 0.5 mm 쯤 헐렁해야 가볍게 돌아요.",
        f"{HANDLE_LEN} mm 꼬치를 작은 기어 팔 끝 구멍에 앞에서 꽂아요. 뒤끝이 작은 기어 앞면에 닿게 해요. 손잡이를 잡고 돌려 봐요.",
    ],
    ask=[f"작은 기어를 한 바퀴 돌리면 가운데 기어와 고리 기어는 각각 몇 바퀴 돌까요? 어느 쪽이 더 빠를까요?",
         "가운데 기어와 고리 기어는 왜 서로 반대로 돌까요? 작은 기어의 왼쪽에 고리 기어, 오른쪽에 가운데 기어가 물린 모습으로 그려 봐요."],
    simplify=[
        f"3D 모델은 작은 기어와 가운데 기어 사이가 36 mm(모듈 2.25 mm)예요. 구멍 격자에 맞게 두 축 사이를 40 mm({HB} 와 {HA}, 4칸)로 하고, "
        f"이 수 {ZB} : {ZA} : {ZC} 는 그대로 둔 채 모듈(이 크기를 나타내는 값)만 2.25 mm 에서 {M:g} mm 로 키웠어요. 속도 비는 모델과 똑같아요(가운데 기어 0.6, 고리 기어 0.273).",
        f"모델의 가운데·고리 중심과 작은 기어 중심(높이가 같아요)은 {HA} 와 {HB} 로 옮겼어요(모델보다 7.5 mm 위예요). 고리 기어가 가장 아래 롤러에 닿을 높이를 얻으려고 구멍 한 칸 가까이 올렸어요.",
        f"모델은 롤러 3개(위 둘, 아래 하나)로 받쳐요. 여기서는 그 세 자리({HR[0]}, {HR[1]}, {HR[2]})에 오른쪽 {HR[3]} 하나를 더해 4개예요. "
        f"작은 기어가 고리 기어를 밀 때 고리 기어가 오른쪽으로 비켜 이가 너무 깊이 물려 걸리지 않게, 작은 기어 맞은편을 받쳐요. "
        f"롤러 크기는 구멍 자리에 맞게 바꿨어요(반지름 {ROLL_BIG['r']:.1f}, {ROLL_SM['r']:.1f} mm). 모델은 반지름이 모두 같아요.",
        "모델의 롤러는 고리 테두리와 같은 속도로 구르게 되어 있어요. 여기서는 롤러가 꼬치에 헐겁게 끼어 고리에 이끌려 돌 뿐이에요(고리를 잡아 주는 일이 목적이에요).",
        f"롤러에 앞쪽 테를 달아 고리 기어가 앞으로 빠지지 않게 했어요(모델에는 없어요). 롤러와 고리 사이 틈은 {GAP_R:g} mm 예요.",
        f"출력할 때 이 두께를 기어마다 {BL:g} mm 씩 깎아 이 사이에 틈(백래시)을 줬어요. 틈이 없으면 프린터 오차에 이가 끼어 안 돌아요.",
        f"고리 기어의 이는 보통 기어보다 조금 낮게(이끝을 {(1 - RING_HA) * M:g} mm 깎아) 만들었어요. 이가 {ZB}개뿐인 작은 기어는 이뿌리가 좁아서, 고리 이끝이 그대로면 이뿌리를 긁어 고리가 출렁이며 돌아요. "
        f"고리 이뿌리는 조금 더 깊게 파서 작은 기어 이끝이 닿지 않게 했어요.",
        "손으로 돌릴 손잡이 팔(작은 기어 앞에 한 몸)과 손잡이 꼬치는 모델에 없어요. 모델의 회전 화살표와 이름표 대신 손잡이로 돌려요.",
        "모델의 기어는 축에 끼어 같이 돌아요. 여기서는 꼬치가 뒤판에 꼭 끼어 멈춰 있고 기어가 그 둘레를 돌아요(한쪽 0.2 mm 헐거워요). 이 틈도 맞물림 검사에 넣었어요.",
        "미끄러져 옮기는 기어는 이 번호에 없어요. 모델도 작은 기어가 늘 두 기어에 함께 물려 있고, 두 속도는 두 기어의 이 수 차이에서 나와요.",
    ],
    note="작은 기어·가운데 기어·고리 기어 모두 한쪽 면을 바닥에 놓고 뽑아요(받침 없음). 롤러는 큰 원판(테)을 바닥에 놓고 뽑아요. 이가 가늘어서 채움 20% 이상, 벽 3겹 이상을 권해요. "
         f"기어는 같은 프린터·같은 설정으로 뽑아야 이가 잘 맞아요. 이 사이가 빡빡하면 이 옆면을 사포로 살짝 문질러요. 롤러와 고리 기어 사이는 {GAP_R:g} mm 만 떠 있어서, 고리 기어가 롤러에 끼어 안 돌면 롤러 둘레를 사포로 살짝 갈아요. "
         "고리 기어와 뒤판이 맞닿는 면, 롤러가 닿는 둘레에 초를 문지르면 더 잘 돌아요.",
)

SIDE_LO = -16.0


# ═════════════════ 그림 ═════════════════
def _pb(th=TH_VIEW):
    return affinity.translate(affinity.rotate(pinion_plan0(), th, origin=(0, 0)), *PB)


def _ga(th=TH_VIEW):
    return affinity.translate(affinity.rotate(gearA_plan(), mesh_phase(ZB, ZA, th), origin=(0, 0)), *O)


def _ring(th=TH_VIEW):
    return affinity.translate(affinity.rotate(ring_plan(), ring_rot(th), origin=(0, 0)), *O)


def _arm(th=TH_VIEW):
    return affinity.translate(affinity.rotate(arm_plan(), th, origin=(0, 0)), *PB)


def _handle_c(th=TH_VIEW):
    hx, hy = handle_pt(th)
    return Point(hx, hy).buffer(K.SKEWER_D / 2, 32)


def _roller2d(rd):
    return Point(rd["x"], rd["y"]).buffer(rd["r"], 96).difference(Point(rd["x"], rd["y"]).buffer(K.TURN_D / 2, 32))


def _lip2d(rd):
    return Point(rd["x"], rd["y"]).buffer(rd["rl"], 96).difference(Point(rd["x"], rd["y"]).buffer(K.TURN_D / 2, 32))


def _lip_o(rd):
    return Point(0, 0).buffer(rd["rl"], 96).difference(K.turn_hole())


def _side_pinion(f, ox, oy, sc, label):
    f.at(ox, oy, sc)
    ra = SIDE_LO
    top = ARM_L + PAD_R + 8.0
    f.path(box(-BOARD_T, ra, 0, top), "#e8d3b0", "#9a7b4f", 1.2)
    f.printed(box(0, ra, GT, RAB), 0.9)
    f.printed(box(GT, -ARM_W / 2, Z_ARM1, ARM_L + PAD_R), 1.0, "hp2", 1.0)
    f.path(box(SK_Z[0], -K.SKEWER_D / 2, SK_Z[1], K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    f.path(box(HANDLE_Z0, ARM_L - K.SKEWER_D / 2, HANDLE_Z0 + HANDLE_LEN, ARM_L + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    f.printed(box(Z_RING_B[0], -K.RING_OD / 2, Z_RING_B[1], K.RING_OD / 2), 1.0, sw=0.9)
    f.text(-BOARD_T / 2, ra - 4.5, "뒤판 6", "s")
    f.text(GT / 2 + 2, ra - 9.5, f"기어 {GT:g}", "s")
    f.text(Z_RING_B[1] + 2.0, -K.RING_OD / 2 - 3.5, "고리 2", "s", "start")
    f.text(SK_Z[1] + 2.0, -1.0, f"꼬치 {SK_LEN} mm", "s", "start")
    f.text(Z_ARM1 + 2.0, ARM_L + PAD_R + 1.5, f"팔 {ARM_T:g}", "s", "start")
    f.text(HANDLE_Z0 + HANDLE_LEN + 2.0, ARM_L - 1.0, f"손잡이 꼬치 {HANDLE_LEN} mm", "s", "start")
    f.text(-BOARD_T, top + 5.0, label, "t", "start")


def _side_roller(f, ox, oy, sc, rd, label):
    """롤러 축 자리를 지나, 고리 중심 쪽(위)으로 자른 면. 세로 = 롤러 중심에서 고리 중심 쪽으로 잰 거리"""
    f.at(ox, oy, sc)
    top = rd["rl"] + 8.0
    lo = -rd["rl"] - 2.0
    f.path(box(-BOARD_T, lo, 0, top), "#e8d3b0", "#9a7b4f", 1.2)
    v0 = rd["r"] + GAP_R
    f.printed(box(0, v0, RT, v0 + (R_OUT - RRC) + 2.0), 0.9)
    f.printed(box(0, -rd["r"], BODY_H, rd["r"]), 0.9)
    f.printed(box(BODY_H, -rd["rl"], ROLL_H, rd["rl"]), 1.0, "hp2", 1.0)
    f.path(box(SK_Z[0], -K.SKEWER_D / 2, SK_Z[1], K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    f.printed(box(Z_RING_R[0], -K.RING_OD / 2, Z_RING_R[1], K.RING_OD / 2), 1.0, sw=0.9)
    f.text(-BOARD_T / 2, lo - 4.5, "뒤판 6", "s")
    f.text(-3.0, lo - 10.0, f"롤러 몸 {BODY_H:g}", "s", "start")
    f.text(ROLL_H + 5.0, lo - 10.0, f"테 {LIP_T:g}", "s", "start")
    f.text(RT / 2, v0 + (R_OUT - RRC) + 2.0 + 2.0, f"고리 기어 {RT:g}", "s")
    f.text(SK_Z[1] + 2.0, -1.0, f"꼬치 {SK_LEN} mm", "s", "start")
    f.text(Z_RING_R[1] + 2.0, -K.RING_OD / 2 - 3.5, "고리 2", "s", "start")
    f.text(-BOARD_T, top + 5.0, label, "t", "start")


def _side_mid(f, ox, oy, sc, label):
    f.at(ox, oy, sc)
    top = RAA * 0.5 + 6.0
    lo = -12.0
    f.path(box(-BOARD_T, lo, 0, top), "#e8d3b0", "#9a7b4f", 1.2)
    f.printed(box(0, -RAA * 0.5 + 5, AT, RAA * 0.5), 0.9)
    f.path(box(SK_Z[0], -K.SKEWER_D / 2, SK_Z[1], K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    f.printed(box(Z_RING_A[0], -K.RING_OD / 2, Z_RING_A[1], K.RING_OD / 2), 1.0, sw=0.9)
    f.text(-BOARD_T / 2, lo - 4.5, "뒤판 6", "s")
    f.text(AT / 2, lo - 9.5, f"기어 {AT:g}", "s")
    f.text(Z_RING_A[1] + 2.0, -K.RING_OD / 2 - 3.5, "고리 2", "s", "start")
    f.text(SK_Z[1] + 2.0, -1.0, f"꼬치 {SK_LEN} mm", "s", "start")
    f.text(-BOARD_T, top + 5.0, label, "t", "start")


def _arrows(f):
    f.arc_arrow(PB[0], PB[1], 20.0, -100, -55)                  # 작은 기어 반시계
    f.arc_arrow(O[0], O[1], 34.0, 110, 35)                     # 가운데 기어 시계
    f.arc_arrow(O[0], O[1], R_OUT + 6.0, -70, -15)             # 고리 반시계


def draw_assembly():
    f = K.Fig(1020, 1300)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습(구멍판)", "h", "start", px=True)
    sc = 4.1
    ox, oy = 500, 62 + 168 * sc
    f.at(ox, oy, sc)
    f.board(cols=("C", "S"), rows=(1, 15))
    f.printed(_ring(), 0.92)
    f.path(Point(*O).buffer(RPC, 256), "none", "#c2410c", 0.7, 1.0, dash="2 2")
    for rd in ROLL:
        f.printed(_lip2d(rd), 0.5, "hp2", 1.0)
        f.printed(_roller2d(rd), 0.92)
    f.printed(_ga(), 0.92)
    f.path(Point(*O).buffer(RPA, 128), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.printed(_pb(), 0.92)
    f.path(Point(*PB).buffer(RPB, 128), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.printed(_arm(), 1.0, "hp2", 1.0)
    f.path(_handle_c(), "#c8a165", "#6b4f2a", 1.0)
    f.skewer_end(PB[0], PB[1], HB, dy=-9.5)
    f.skewer_end(O[0], O[1], HA, dy=-9.5)
    for rd, hn in zip(ROLL, HR):
        f.skewer_end(rd["x"], rd["y"], hn, dy=9.5 if rd is not ROLL[2] else -9.5)
    _arrows(f)
    f.text(O[0] - 4, O[1] + 44.5, "가운데 기어", "t")
    f.text(O[0] - 4, O[1] + 40.0, f"{ZA}이(시계)", "s")
    f.text(O[0] + 20, O[1] - 68.0, f"고리 기어 {ZC}이(반시계)", "t", "start")
    f.text(O[0] + 20, O[1] - 74.0, f"한 바퀴에 {ZB / ZC:.2f} 바퀴", "s", "start")
    f.text(PB[0] + 18, PB[1] - 29.0, "작은 기어", "t")
    f.text(PB[0] + 18, PB[1] - 33.0, f"{ZB}이(반시계)", "s")
    hx, hy = handle_pt()
    f.label(hx, hy, hx + 3, hy + 11, "손잡이 꼬치", "start")
    f.label(ROLL[1]["x"] + 5, ROLL[1]["y"] + 8, ROLL[1]["x"] + 6, ROLL[1]["y"] + 19, "큰 롤러(2개)", "end")
    f.label(ROLL_SM["x"] + 7, ROLL_SM["y"] - 5, ROLL_SM["x"] + 14, ROLL_SM["y"] - 12, "작은 롤러(2개)", "start")
    f.dimension(PB[0], 40, O[0], 40, f"축 사이 {C_DIST:g} mm", (-14, 14))
    base = oy - 12 * sc + 40
    f.text(20, base, "주황 빗금 = 출력 부품(롤러의 연한 큰 원이 앞쪽 테), 갈색 원 = 꼬치 끝, 주황 점선 = 피치원(맞물린 두 기어가 미끄럼 없이 함께 구르는 원), 파란 글자 = 구멍 이름.", "s", "start", px=True)
    f.text(20, base + 18, f"꼬치: {HB}·{HA}·" + "·".join(HR) + f" 에 {SK_LEN} mm, 손잡이 {HANDLE_LEN} mm. 얇은 고리 {RINGS[2]}개. 세 기어는 이 두께에서 {BL:g} mm 씩 깎아 틈을 줬어요.", "s", "start", px=True)
    f.text(20, base + 36, f"잇수 {ZB} : {ZA} : {ZC}. 작은 기어 1 바퀴에 가운데 기어는 {ZB / ZA:.1f} 바퀴(반대로), 고리 기어는 {ZB / ZC:.2f} 바퀴(작은 기어와 같은 쪽으로).", "s", "start", px=True)
    top = base + 78
    f.text(20, top, "옆모습: 축 자리를 지나는 자름면 (왼쪽이 뒤판, 숫자는 두께 mm)", "h", "start", px=True)
    sv = 3.4
    oy_s = top + 40 + sv * (ARM_L + PAD_R + 8 + 6)
    _side_pinion(f, 50 + sv * BOARD_T, oy_s, sv, "작은 기어 + 팔")
    _side_mid(f, 380 + sv * BOARD_T, oy_s, sv, "가운데 기어")
    _side_roller(f, 700 + sv * BOARD_T, oy_s, sv, ROLL_SM, "작은 롤러와 고리 둘레")
    f.h = oy_s + sv * (-SIDE_LO + 12)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1020, 1060)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 5종과 꼬치 자르기 표", "h", "start", px=True)
    s0 = 2.1
    f.at(170, 210, s0)
    f.text(170, 66, f"① 고리 기어 1개 ({ZC}이)", "t", px=True)
    f.printed(ring_plan(), 0.95)
    f.path(Point(0, 0).buffer(RPC, 256), "none", "#c2410c", 0.6, 1.0, dash="2 2")
    f.dimension(-R_OUT, -R_OUT - 5, R_OUT, -R_OUT - 5, f"바깥 지름 {2 * R_OUT:g}", (0, 14))
    f.text(170, 210 + s0 * R_OUT + 52, f"두께 {RT:g}. 안쪽 이끝 지름 {2 * RTC:g}, 이뿌리 지름 {2 * RRC:.1f}, 모듈 {M:g}", "s", px=True)
    s1 = 3.4
    f.at(560, 210, s1)
    f.text(560, 66, f"② 작은 기어 + 손잡이 팔 1개 ({ZB}이)", "t", px=True)
    f.printed(pinion_plan0(), 0.95)
    f.printed(arm_plan(), 1.0, "hp2", 1.0)
    f.path(Point(0, 0).buffer(RPB, 128), "none", "#c2410c", 0.6, 1.0, dash="2 2")
    f.dimension(-RAB, -RAB - 4, RAB, -RAB - 4, f"이끝 지름 {2 * RAB:g}", (0, 14))
    f.label(0, ARM_L + 2, 14, ARM_L + 14, f"손잡이 꼬치 구멍 Ø{K.FIT_D:g}", "start")
    f.text(560 + 14 * s1 + 6, 210 - s1 * (ARM_L + 14) + 24, f"(축에서 {ARM_L:g} mm)", "s", "start", px=True)
    f.label(-3, 0, -RAB - 4, 8, f"꼬치 구멍 Ø{K.TURN_D:g}", "end")
    f.text(560, 210 + s1 * RAB + 44, f"기어 두께 {GT:g} + 팔 {ARM_T:g}. 이뿌리 지름 {2 * RFB:g}", "s", px=True)
    s3 = 3.0
    f.at(880, 210, s3)
    f.text(880, 66, f"③ 가운데 기어 1개 ({ZA}이)", "t", px=True)
    f.printed(gearA_plan(), 0.95)
    f.path(Point(0, 0).buffer(RPA, 128), "none", "#c2410c", 0.6, 1.0, dash="2 2")
    f.dimension(-RAA, -RAA - 4, RAA, -RAA - 4, f"이끝 지름 {2 * RAA:g}", (0, 14))
    f.text(880, 210 + s3 * RAA + 40, f"두께 {AT:g}. 이뿌리 지름 {2 * RFA:g}", "s", px=True)
    for rd, nm, cnt, cx in [(ROLL_BIG, "④ 큰 롤러", 2, 150), (ROLL_SM, "⑤ 작은 롤러", 2, 400)]:
        s2 = 3.2
        cy = 560
        f.at(cx, cy, s2)
        f.text(cx, cy - s2 * rd["rl"] - 14, f"{nm} {cnt}개", "t", px=True)
        f.printed(_lip_o(rd), 0.55, "hp2", 1.0)
        f.printed(roller_plan_body(rd["r"]), 0.95)
        f.dimension(-rd["rl"], -rd["rl"] - 3, rd["rl"], -rd["rl"] - 3, f"테 지름 {2 * rd['rl']:.1f}", (0, 14))
        f.text(cx, cy + s2 * rd["rl"] + 50, f"몸 지름 {2 * rd['r']:.1f}", "s", px=True)
        f.text(cx, cy + s2 * rd["rl"] + 66, f"몸 {BODY_H:g} + 테 {LIP_T:g}", "s", px=True)
    f.at(750, 600, 10.0)
    f.text(750, 465, "이 모양 확대(작은 기어 이 2개)", "t", px=True)
    sect = affinity.translate(spur_outline(ZB, M, BL), -RPB, 0.0)
    f.printed(sect.intersection(box(-9, -11, 9, 11)), 0.95)
    f.polyline([(-RPB + RPB * math.cos(a / 400.0), RPB * math.sin(a / 400.0)) for a in range(-100, 101)], "#c2410c", 0.8, dash="2 2")
    tip = K.CM.tip_thickness(ZB, M, s=math.pi * M / 2 - BL)
    f.text(750, 600 + 10 * 11 + 18, f"이 높이 {RAB - RFB:.2f} mm, 이끝 두께 {tip:.2f} mm", "s", px=True)
    x0, y0 = 40, 820
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 28 + 36 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개" + (f"  : {', '.join(sk['at'])}" if sk["at"] else "  (팔 끝 구멍)"), "t", "start", px=True)
        f.text(x0 + 8, yy + 17, sk["use"], "s", "start", px=True)
    yy = y0 + 28 + 36 * len(SKEWERS) + 6
    f.text(x0, yy, f"멈춤 고리(공용) 얇은 것 2 mm: {RINGS[2]}개(꼬치마다 1개)", "t", "start", px=True)
    f.text(x0, yy + 22, f"두꺼운 것(4 mm) {RINGS[4]}개. 더 살 것: 없음(고무줄·끈 안 써요).", "t", "start", px=True)
    f.text(x0, yy + 44, f"모두 256 mm 출력판 안에 들어가요(가장 큰 것 지름 {2 * R_OUT:.0f} mm).", "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    pb, ga, ring, arm, hc = _pb(), _ga(), _ring(), _arm(), _handle_c()
    rolls = [_roller2d(rd) for rd in ROLL]
    lips = [_lip2d(rd) for rd in ROLL]
    rings_k = [Point(x, y).buffer(K.RING_OD / 2 - 0.2, 48) for (x, y) in [PB, O] + PR]
    allsk = [HB, HA] + HR
    ax = [("뒤판", BOARD_T, "board")]
    steps = [
        dict(cap=f"{HB}, {HA}, {', '.join(HR)} 구멍에 꼬치 {SK_LEN} mm 를 뒤에서 꽂아요. 뒤끝은 뒤판 뒷면에서 2 mm 나와요.",
             sk=allsk, stack=ax + [("앞으로 17", 17, "gap")], stack_title="꼬치 옆모습"),
        dict(cap=f"고리 기어를 롤러보다 먼저 뒤판에 대고 놓아요. {HA} 꼬치가 고리 안 가운데에 와요. 한 손으로 받쳐 들어요.",
             new=[ring], sk_old=allsk, stack=ax + [(f"고리 기어 {RT:g}", RT, "new")], stack_title="고리 기어 옆모습"),
        dict(cap=f"아래 {HR[2]} 에 작은 롤러를 끼워요(고리 기어를 받쳐 든 채). 큰 원판(테)이 앞으로 와 고리 기어 둘레를 덮고, 받쳐 줘요.",
             new=[rolls[2], lips[2].buffer(0.01)], old=[ring], sk_old=[HB, HA, HR[0], HR[1], HR[3]],
             stack=ax + [(f"롤러 몸 {BODY_H:g}", BODY_H, "new"), (f"테 {LIP_T:g}", LIP_T, "new")], stack_title="롤러 옆모습"),
        dict(cap=f"가운데 기어({ZA}이)를 {HA} 꼬치에 끼워요. 고리 기어 안쪽에서 돌아요.",
             new=[ga], old=[ring, rolls[2], lips[2]], sk_old=[HB, HR[0], HR[1], HR[3]],
             stack=ax + [(f"가운데 기어 {AT:g}", AT, "new")], stack_title="가운데 기어 옆모습"),
        dict(cap=f"작은 기어({ZB}이)를 {HB} 꼬치에 끼워요. 가운데 기어와 고리 기어의 이 사이로 이가 한꺼번에 들어가게 살짝 돌려 가며 밀어요.",
             new=[pb, arm], old=[ring, ga, rolls[2], lips[2]], sk_old=[HR[0], HR[1], HR[3]],
             stack=ax + [(f"작은 기어 {GT:g}", GT, "new"), (f"팔 {ARM_T:g}", ARM_T, "new")], stack_title="작은 기어 옆모습"),
        dict(cap=f"위 {HR[0]}, {HR[1]} 에 큰 롤러, 오른쪽 {HR[3]} 에 작은 롤러를 끼워요. 이제 고리 기어가 롤러 넷에 에워싸여요.",
             new=[rolls[0], rolls[1], rolls[3], lips[0].buffer(0.01), lips[1].buffer(0.01), lips[3].buffer(0.01)],
             old=[ring, ga, pb, arm, rolls[2], lips[2]], sk_old=allsk,
             stack=ax + [(f"롤러 몸 {BODY_H:g}", BODY_H, "new"), (f"테 {LIP_T:g}", LIP_T, "new")], stack_title="롤러 옆모습"),
        dict(cap=f"꼬치 {len(allsk)}개 앞에 얇은 고리(2 mm)를 1개씩 끼워요. 0.5 mm 띄워요.",
             new=rings_k, old=[ring, ga, pb, arm] + rolls, sk_old=allsk,
             stack=ax + [(f"롤러 {ROLL_H:g}", ROLL_H, "old"), ("", 0.5, "gap"), ("고리 2", RING_T, "new")], stack_title="롤러 쪽 옆모습"),
        dict(cap=f"작은 기어 팔 끝 구멍에 꼬치 {HANDLE_LEN} mm 를 앞에서 꽂아 손잡이로 써요. 뒤끝이 작은 기어 앞면에 닿게 해요.",
             new=[hc.buffer(0.4)], old=[ring, ga, pb, arm] + rolls + rings_k, sk_old=allsk,
             stack=[("기어+팔", Z_ARM1, "old"), (f"손잡이 꼬치 앞으로 {HANDLE_LEN - ARM_T:g}", HANDLE_LEN - ARM_T, "new")], stack_title="손잡이 꼬치 옆모습", rod=False),
        dict(cap="손잡이를 잡고 작은 기어를 돌려요. 가운데 기어는 반대로 빠르게, 고리 기어는 작은 기어와 같은 쪽으로 천천히 돌아요.",
             old=[ring, ga, pb, arm] + rolls + rings_k + [hc], sk_old=allsk,
             spin=[(PB[0], PB[1], 20.0, -100, -55), (O[0], O[1], 34.0, 110, 35), (O[0], O[1], R_OUT + 6.0, -70, -15)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("C", "S"), rows=(1, 15), turn=0, per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def vol(m):
    return float(m.volume())


RING_FLOAT = GAP_R + PLAY               # 고리가 롤러 쪽으로 옮겨 갈 수 있는 거리: 롤러 틈 + 롤러 구멍 헐거움(롤러도 꼬치에서 비켜요)


def _shift_region(g=RING_FLOAT):
    """고리 중심이 롤러 사이에서 옮겨 갈 수 있는 다각형(꼭짓점)과 가장 큰 이동 거리. 롤러마다 그 방향으로 g 까지"""
    us = [(math.cos(math.radians(rd["ang"])), math.sin(math.radians(rd["ang"]))) for rd in ROLL]
    verts = []
    for i in range(len(us)):
        for j in range(i + 1, len(us)):
            (a1, b1), (a2, b2) = us[i], us[j]
            det = a1 * b2 - a2 * b1
            if abs(det) < 1e-9:
                continue
            sx, sy = (g * b2 - g * b1) / det, (a1 * g - a2 * g) / det
            if all(sx * ux + sy * uy <= g + 1e-9 for ux, uy in us):
                verts.append((sx, sy))
    return verts, max(math.hypot(*v) for v in verts)


def contact_ratio_int(a):
    """작은 기어와 고리 기어의 물림률(한꺼번에 물린 이 쌍의 평균 수). 축 사이 a"""
    rb1, rb2 = RPB * math.cos(math.radians(20)), RPC * math.cos(math.radians(20))
    aw = math.acos((rb2 - rb1) / a)
    return (math.sqrt(RAB ** 2 - rb1 ** 2) - math.sqrt(RTC ** 2 - rb2 ** 2) + a * math.sin(aw)) / (math.pi * M * math.cos(math.radians(20)))


def contact_ratio_ext(a):
    """작은 기어와 가운데 기어의 물림률. 축 사이 a"""
    rb1, rb2 = RPB * math.cos(math.radians(20)), RPA * math.cos(math.radians(20))
    aw = math.acos((rb1 + rb2) / a)
    return (math.sqrt(RAB ** 2 - rb1 ** 2) + math.sqrt(RAA ** 2 - rb2 ** 2) - a * math.sin(aw)) / (math.pi * M * math.cos(math.radians(20)))


def _ring_tip_width():
    """고리 이끝 둘레(안쪽 이끝보다 0.05 mm 바깥 원)에서 이 한 개의 두께"""
    circ = Point(0, 0).buffer(RTC + 0.05, 512).exterior
    return circ.intersection(ring_plan()).length / ZC


def check():
    rows = []
    # 1 축 자리·축 사이 거리·동심 조건
    names = [K.name_of(*PB), K.name_of(*O)] + [K.name_of(*p) for p in PR]
    rows.append(K.row(f"축 자리가 뒤판 구멍 위(작은 기어·가운데 기어·롤러 {len(HR)}개)", names == [HB, HA] + HR and abs(PB[1] - O[1]) < 1e-9,
                      f"{HB}, {HA}, " + ", ".join(HR)))
    cA, cC = M * (ZA + ZB) / 2, M * (ZC - ZB) / 2
    rows.append(K.row("축 사이 거리: (가운데 이 수 + 작은 이 수)와 (고리 이 수 − 작은 이 수)에 모듈을 곱해 반으로 나눈 값이 둘 다 구멍 4칸",
                      abs(cA - C_DIST) < 1e-9 and abs(cC - C_DIST) < 1e-9 and abs(C_DIST - 40.0) < 1e-9 and ZC == ZA + 2 * ZB,
                      f"모듈 {M:g} 에 ({ZA} + {ZB})를 곱해 반으로 나누면 {cA:g} mm, ({ZC} − {ZB})를 곱해 반으로 나누면 {cC:g} mm. 고리 이 {ZC} 개 = {ZA} + {ZB} + {ZB} (3D 모델도 같은 수)"))
    rows.append(K.row("가운데 기어와 고리 기어가 한 중심(꼬치 하나)", names[1] == HA and all(math.hypot(p[0] - O[0], p[1] - O[1]) > 1.0 for p in PR + [PB]),
                      f"가운데 꼬치 {HA} 하나에 가운데 기어가 돌고, 고리 기어는 같은 중심을 롤러 {len(PR)}개가 둘레에서 받쳐요"))
    # 2 한 바퀴 맞물림: 두 맞물림이 동시에
    n = ZB * 8
    ovA, ovC, gA, gC = 0.0, 0.0, 9e9, 9e9
    for i in range(n):
        th = 360.0 * (i + 0.37) / n
        g1 = _pinion_at(th)
        gA_, gC_ = _gearA_at(th), _ring_at(th)
        ovA = max(ovA, g1.intersection(gA_).area)
        ovC = max(ovC, g1.intersection(gC_).area)
        gA = min(gA, g1.distance(gA_))
        gC = min(gC, g1.distance(gC_))
    rows.append(K.row(f"작은 기어 한 바퀴({n} 자세) 가운데 기어와 겹침 0", ovA < 1e-6, f"겹친 넓이 최대 {ovA:.6f} mm², 가장 가까운 거리 {gA:.3f} mm"))
    rows.append(K.row(f"작은 기어 한 바퀴({n} 자세) 고리 기어와 겹침 0(두 맞물림이 같은 자세에서 동시에 성립)", ovC < 1e-6, f"겹친 넓이 최대 {ovC:.6f} mm², 가장 가까운 거리 {gC:.3f} mm"))
    verts, mx = _shift_region()
    deep = max(v[0] for v in verts) + PLAY          # 고리가 오른쪽으로(작은 기어 쪽으로 깊이) 옮겨 가는 가장 큰 거리 + 작은 기어 꼬치 헐거움
    shallow = max(-v[0] for v in verts) + PLAY      # 고리가 왼쪽으로(얕게) 옮겨 가는 가장 큰 거리 + 작은 기어 꼬치 헐거움
    far = C_DIST + RAB + deep
    rows.append(K.row("작은 기어 이끝이 고리 이뿌리 원 안(고리가 가장 깊이 밀려도)", far <= RRC - 0.3,
                      f"고리가 작은 기어 쪽으로 {deep:.2f} mm 밀려도 작은 기어 이끝이 고리 중심에서 가장 멀 때 {far:.2f} mm, 고리 이뿌리 반지름 {RRC:.2f} mm (여유 {RRC - far:.2f})"))
    crC = [contact_ratio_int(C_DIST), contact_ratio_int(C_DIST - shallow), contact_ratio_int(C_DIST + deep)]
    crA = [contact_ratio_ext(C_DIST), contact_ratio_ext(C_DIST + 2 * PLAY)]
    rows.append(K.row("물림률(한꺼번에 물린 이 쌍의 평균 수) 1.15 이상: 축 사이가 가장 벌어져도 이가 끊기지 않고 이어 물림", min(crC + crA) >= 1.15,
                      f"고리 기어 {crC[0]:.2f}(고리가 {shallow:.2f} mm 얕게 밀리면 {crC[1]:.2f}, {deep:.2f} mm 깊게 밀리면 {crC[2]:.2f}), "
                      f"가운데 기어 {crA[0]:.2f}(두 꼬치 헐거움으로 {2 * PLAY:.1f} mm 벌어지면 {crA[1]:.2f})"))
    # 3 백래시
    ths = [STEPB * k / 12 + 0.31 for k in range(12)]
    fa = [free_arc_A(th) for th in ths]
    fc = [free_arc_C(th) for th in ths]
    okA, okC = all(a is not None for a in fa), all(a is not None for a in fc)
    arcA = [(b - a) * math.pi / 180 * RPA for a, b in fa if a is not None]
    arcC = [(b - a) * math.pi / 180 * RPC for a, b in fc if a is not None]
    rows.append(K.row("백래시(가운데 기어 피치원에서 앞뒤 합) 0.5~0.7 mm", okA and 0.5 <= min(arcA) and max(arcA) <= 0.7,
                      f"{min(arcA):.3f}~{max(arcA):.3f} mm (이 두께를 기어마다 {BL} mm 깎음, 이 한 칸 12 자세)" if okA else "겹침"))
    rows.append(K.row("백래시(고리 피치원에서 앞뒤 합) 0.5~0.7 mm", okC and 0.5 <= min(arcC) and max(arcC) <= 0.7,
                      f"{min(arcC):.3f}~{max(arcC):.3f} mm" if okC else "겹침"))
    # 이 옆면(인벌류트)끼리만 닿는지: 앞쪽·뒤쪽 끝이 이 한 칸 내내 거의 같은 자리(흔들리면 이끝이 이뿌리를 긁어 속도가 출렁여요)
    if okA and okC:
        spA = max(max(a for a, _ in fa) - min(a for a, _ in fa), max(b for _, b in fa) - min(b for _, b in fa)) * math.pi / 180 * RPA
        spC = max(max(a for a, _ in fc) - min(a for a, _ in fc), max(b for _, b in fc) - min(b for _, b in fc)) * math.pi / 180 * RPC
    else:
        spA = spC = 9.0
    rows.append(K.row("이 옆면끼리만 닿음: 이 한 칸 동안 닿는 자리의 흔들림 0.03 mm 이하(가운데 기어·고리 기어)", max(spA, spC) <= 0.03,
                      f"가운데 기어 {spA:.3f} mm, 고리 기어 {spC:.3f} mm (고리 이끝을 모듈의 {RING_HA:g} 배로 낮춰 작은 기어 이뿌리를 긁지 않아요)"))
    # 4 축이 ±0.4 mm 놀아도 안 걸림
    worstA, worstC, cntA, cntC, badA, badC = 9e9, 9e9, 0, 0, None, None
    distsA, distsC = [], []
    for sd in range(16):
        a_ = math.radians(22.5 * sd)
        dx, dy = math.cos(a_), math.sin(a_)
        shA = (AX_PLAY * dx, AX_PLAY * dy)                       # 가운데 기어 축이 놀 만큼
        v = max(verts, key=lambda q: q[0] * dx + q[1] * dy)
        shC = (v[0] + PLAY * dx, v[1] + PLAY * dy)               # 고리가 롤러 틈·롤러 구멍으로 옮겨 간 만큼 + 작은 기어 꼬치가 놀 만큼
        distsA.append(math.hypot(C_DIST + shA[0], shA[1]))
        distsC.append(math.hypot(C_DIST + shC[0], shC[1]))
        for k in range(4):
            th = STEPB * k / 4 + 0.31
            fr = free_arc_A(th, shA)
            cntA += 1
            if fr is None:
                worstA, badA = -1.0, (22.5 * sd, th)
            else:
                worstA = min(worstA, (fr[1] - fr[0]) * math.pi / 180 * RPA)
            fr = free_arc_C(th, shC)
            cntC += 1
            if fr is None:
                worstC, badC = -1.0, (22.5 * sd, th)
            else:
                worstC = min(worstC, (fr[1] - fr[0]) * math.pi / 180 * RPC)
    rows.append(K.row(f"두 꼬치 헐거움을 합쳐 {AX_PLAY:g} mm 놀아도 가운데 기어와 안 걸림(16방향)", worstA > 0.05,
                      f"축 사이가 {min(distsA):.2f}~{max(distsA):.2f} mm 까지 달라져도({cntA} 자세) 가장 좁을 때 노는 거리 {worstA:.3f} mm" + (f" (걸림 {badA})" if badA else "")))
    rows.append(K.row(f"고리가 롤러 사이에서 옮겨 가고 작은 기어 꼬치가 {PLAY:.1f} mm 놀아도 고리 기어와 안 걸림(16방향)", worstC > 0.05,
                      f"축 사이가 {min(distsC):.2f}~{max(distsC):.2f} mm 까지 달라져도({cntC} 자세) 가장 좁을 때 노는 거리 {worstC:.3f} mm. "
                      f"고리 중심은 롤러 틈 {GAP_R:g} + 롤러 구멍 헐거움 {PLAY:.1f} 때문에 최대 {mx:.2f} mm 옮겨 가요" + (f" (걸림 {badC})" if badC else "")))
    # 5 속도 비·방향
    # 작은 기어를 1.5° 씩 45°(이 한 칸 반, 칸의 정수배가 아니어서 출렁임이 숨지 않아요) 돌리며 맞물린 자리를 재고, 곧은 선으로 맞춘 기울기
    ths = [1.5 * k for k in range(31)]
    csA, csC = [], []
    for th in ths:
        fr = free_arc_A(th)
        csA.append(mesh_phase(ZB, ZA, th) + (fr[0] + fr[1]) / 2 if fr else float("nan"))
        fr = free_arc_C(th)
        csC.append(ring_rot(th) + (fr[0] + fr[1]) / 2 if fr else float("nan"))

    def slope(xs, ys):
        mx_, my_ = sum(xs) / len(xs), sum(ys) / len(ys)
        return sum((x - mx_) * (y - my_) for x, y in zip(xs, ys)) / sum((x - mx_) ** 2 for x in xs)
    sA, sC = slope(ths, csA), slope(ths, csC)
    rows.append(K.row(f"가운데 기어 속도 비 = 잇수 비 {ZB} : {ZA} = 0.6, 작은 기어와 반대 방향(모델 −12/20)", abs(sA + ZB / ZA) < 0.004 and sA < 0,
                      f"맞물린 채 측정: 가운데 기어 각 변화 / 작은 기어 각 변화 = {sA:+.4f} (잇수 비 {-ZB / ZA:+.4f})"))
    rows.append(K.row(f"고리 기어 속도 비 = 잇수 비 {ZB} : {ZC} = 0.2727, 작은 기어와 같은 방향(모델 +12/44)", abs(sC - ZB / ZC) < 0.004 and sC > 0,
                      f"맞물린 채 측정: 고리 기어 각 변화 / 작은 기어 각 변화 = {sC:+.4f} (잇수 비 {ZB / ZC:+.4f})"))
    rows.append(K.row("두 속도: 가운데 기어와 고리 기어는 서로 반대 방향, 빠르기 비 2.2 : 1", sA * sC < 0 and abs(abs(sA / sC) - ZC / ZA) < 0.05,
                      f"{abs(sA):.3f} : {abs(sC):.3f} = {abs(sA / sC):.2f} : 1 (이 수 비 {ZC} : {ZA} = {ZC / ZA:.2f})"))
    rows.append(K.row("모델과 같은 이 수(12 : 20 : 44)", (ZB, ZA, ZC) == MODEL_Z, f"{ZB} : {ZA} : {ZC} (모델 {MODEL_Z[0]} : {MODEL_Z[1]} : {MODEL_Z[2]})"))
    rows.append(K.row("미끄러지는 기어 없음: 작은 기어가 늘 두 기어에 함께 물려 중간 자리에서 두 쌍이 동시에 물리는 문제가 없음", ovA < 1e-6 and ovC < 1e-6,
                      f"작은 기어는 꼬치에서 옮기지 않고, 한 바퀴 {n} 자세 모두 두 맞물림이 겹침 0"))
    # 6 이끝 두께·이 모양
    tipB = K.CM.tip_thickness(ZB, M, s=math.pi * M / 2 - BL)
    tipA = K.CM.tip_thickness(ZA, M, s=math.pi * M / 2 - BL)
    tipC = _ring_tip_width()
    rows.append(K.row("이끝 두께 0.8 mm 이상(작은 기어·가운데 기어·고리 기어)", min(tipB, tipA, tipC) >= 0.8 and math.pi * M / 2 - BL >= 3.0,
                      f"작은 기어 이끝 {tipB:.2f} mm, 가운데 기어 이끝 {tipA:.2f} mm, 고리 이끝 {tipC:.2f} mm, 피치원 이 두께 {math.pi * M / 2 - BL:.2f} mm, 이 높이 {M * 2.25:.2f} mm"))
    # 7 살 두께
    gAp = gearA_plan()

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

    wA = wall_of(RFA, gAp)
    wB = RFB - K.TURN_D / 2
    pad_wall = PAD_R - K.FIT_D / 2
    ring_wall = R_OUT - RRC
    roll_wall = min(ROLL_BIG["r"], ROLL_SM["r"]) - K.TURN_D / 2
    rows.append(K.row("살 두께 2 mm 이상(작은 기어 이뿌리, 가운데 기어 테·바퀴살, 팔 끝, 고리 바깥 테, 롤러 몸)",
                      min(wA, wB, pad_wall, ring_wall, roll_wall) >= K.MIN_WALL and RIM_W >= K.MIN_WALL and len(K.D.polys(arm_plan())) == 1 and len(K.D.polys(ring_plan())) == 1,
                      f"작은 기어 {wB:.2f}, 가운데 기어 {wA:.2f}, 팔 끝 {pad_wall:.2f}, 고리 바깥 테 {ring_wall:.2f}, 롤러 몸 {roll_wall:.2f} mm"))
    # 8 손잡이
    rows.append(K.row("손잡이 꼬치 구멍이 축에서 18 mm 이상, 팔은 기어·고리보다 앞", ARM_L >= 18 and Z_RING_B[0] >= Z_ARM1 + 0.3 and HANDLE_Z0 + HANDLE_LEN <= 60 and GT - RT >= 0.3,
                      f"축에서 {ARM_L:g} mm, 팔 {GT:g}~{Z_ARM1:g} 높이, 손잡이 꼬치 앞끝 뒤판 앞면에서 {HANDLE_Z0 + HANDLE_LEN:g} mm"))
    reach = ARM_L + PAD_R
    lip_gap = min(math.hypot(rd["x"] - PB[0], rd["y"] - PB[1]) - rd["rl"] for rd in ROLL)
    rows.append(K.row("손잡이 팔·꼬치가 한 바퀴 돌아도 롤러 테·롤러 꼬치에 안 닿음", lip_gap - reach >= 1.0,
                      f"팔 끝이 작은 기어 축에서 가장 멀 때 {reach:.1f} mm, 가장 가까운 롤러 테까지 {lip_gap:.1f} mm, 여유 {lip_gap - reach:.1f} mm"))
    rows.append(K.row("고리·가운데 기어 앞면 위로 팔이 뜸(안 스침)", GT - RT >= 0.3 and GT - AT >= 0.3 and HANDLE_Z0 - RT >= 0.3,
                      f"고리·가운데 기어 앞면 {RT:g}, 작은 기어 앞면 {GT:g}, 팔·손잡이 뒤끝 {HANDLE_Z0:g}"))
    # 롤러 받침
    angs = sorted(rd["ang"] % 360 for rd in ROLL)
    nr = len(angs)
    gaps_ = [angs[(i + 1) % nr] - angs[i] + (360 if i == nr - 1 else 0) for i in range(nr)]
    ok_r = all(abs(rd["d"] - rd["r"] - R_OUT - GAP_R) < 1e-9 for rd in ROLL) and max(gaps_) < 180.0
    down = 270.0
    rows.append(K.row(f"롤러 {len(ROLL)}개가 고리를 에워싸 받침(사이 각 모두 180° 미만), 틈 {GAP_R:g} mm", ok_r,
                      "롤러 방향 " + ", ".join(f"{a:.0f}°" for a in angs) + f", 사이 각 최대 {max(gaps_):.0f}°, 롤러 반지름 {ROLL_BIG['r']:.2f}/{ROLL_SM['r']:.2f} mm, 고리 중심 최대 이동 {mx:.2f} mm"))
    lip_over = min(rd["rl"] - (rd["d"] - R_OUT) for rd in ROLL)
    away = max(max(-(v[0] * math.cos(math.radians(rd["ang"])) + v[1] * math.sin(math.radians(rd["ang"]))) for v in verts) for rd in ROLL)
    lip_min = lip_over - away - PLAY
    rows.append(K.row("롤러 테가 고리 앞면을 2 mm 이상 덮음(고리가 롤러에서 가장 멀리 비켜도), 고리 앞 틈 0.3 mm 이상",
                      lip_min >= 2.0 and BODY_H - RT >= 0.3 and lip_over - OVER < 1e-9,
                      f"테가 고리 앞 둘레를 {lip_over:.1f} mm 덮고, 고리가 한 롤러에서 {away:.2f} mm 멀어지고 그 롤러가 꼬치에서 {PLAY:.1f} mm 비켜도 {lip_min:.1f} mm 덮음, "
                      f"고리 앞면 {RT:g} 와 테 뒷면 {BODY_H:g}"))
    # 9 뒤판 안·바닥판 위
    xs = [O[0] - R_OUT, O[0] + R_OUT] + [rd["x"] + s * rd["rl"] for rd in ROLL for s in (-1, 1)]
    ys = [O[1] - R_OUT, O[1] + R_OUT] + [rd["y"] + s * rd["rl"] for rd in ROLL for s in (-1, 1)]
    rows.append(K.row("고리·롤러가 뒤판 안(가로·세로)·바닥판 위", min(xs) > K.BOARD_X[0] + 5 and max(xs) < K.BOARD_X[1] - 5 and max(ys) < K.BOARD_Y[1] - 5 and min(ys) > K.BASE_TOP + 5,
                      f"가로 {min(xs):.1f} ~ {max(xs):.1f} mm, 세로 {min(ys):.1f} ~ {max(ys):.1f} mm (바닥판 윗면 {K.BASE_TOP:g})"))
    # 10 층·고리·꼬치
    lens_ok = all(s["len"] % 5 == 0 for s in SKEWERS)
    fr_ = SK_Z[1]
    rows.append(K.row("꼬치 길이(5 mm 단위)·고리 앞 여유·외팔 40 mm 이내",
                      lens_ok and fr_ - Z_RING_B[1] >= 1.0 and fr_ - Z_RING_A[1] >= 1.0 and fr_ - Z_RING_R[1] >= 1.0 and max(fr_, HANDLE_Z0 + HANDLE_LEN) <= 40,
                      f"{SK_LEN} mm 꼬치 앞끝 {fr_:g}(작은 기어 고리 앞 {fr_ - Z_RING_B[1]:.1f}, 가운데 기어 고리 앞 {fr_ - Z_RING_A[1]:.1f}, 롤러 고리 앞 {fr_ - Z_RING_R[1]:.1f}), 손잡이 앞끝 {HANDLE_Z0 + HANDLE_LEN:g}"))
    gaps = dict(작은기어_고리=Z_RING_B[0] - Z_ARM1, 가운데기어_고리=Z_RING_A[0] - AT, 롤러_고리=Z_RING_R[0] - ROLL_H)
    rows.append(K.row("고리와 부품 사이 0.3 mm 이상(안 붙어 가볍게 돎)", min(gaps.values()) >= 0.3, ", ".join(f"{k} {v:.1f}" for k, v in gaps.items()) + " mm"))
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05 and abs(PLAY - 0.2) < 1e-9, f"도는 구멍 Ø{K.TURN_D}, 꼭 끼는 구멍 Ø{K.FIT_D}, 꼬치 Ø{K.SKEWER_D}, 한쪽 여유 {PLAY:.2f}"))

    # 11 입체 겹침(여러 자세)
    def bx(x0, x1, y0, y1, z0, z1):
        return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))

    stat = dict(board=bx(-115, 115, 3, 173, -BOARD_T, 0), base=bx(-120, 120, 0, K.BASE_TOP, -48, 48),
                꼬치작은=sk_solid(*PB, *SK_Z), 고리작은=ring_solid_k(*PB, Z_RING_B[0]),
                꼬치가운데=sk_solid(*O, *SK_Z), 고리가운데=ring_solid_k(*O, Z_RING_A[0]))
    for i, rd in enumerate(ROLL):
        stat[f"롤러{i + 1}"] = roller_asm(rd)
        stat[f"롤러꼬치{i + 1}"] = sk_solid(rd["x"], rd["y"], *SK_Z)
        stat[f"롤러고리{i + 1}"] = ring_solid_k(rd["x"], rd["y"], Z_RING_R[0])
    worst_v, where = 0.0, ""
    for k in range(10):
        th = 36.0 * k + 7.0
        mov = dict(작은기어=pinion_asm(th) + handle_solid(th), 가운데기어=gearA_asm(th), 고리=ring_asm(th))
        for a, ma in mov.items():
            for b, mb in list(stat.items()) + [(kk, vv) for kk, vv in mov.items() if kk != a]:
                v = vol(ma ^ mb)
                if v > worst_v:
                    worst_v, where = v, f"{a}와 {b} {th:g}도"
    rows.append(K.row("부품 겹침 0 (10자세, 꼬치·고리·롤러·손잡이·뒤판 포함, 맞물림 포함)", worst_v < 0.5, f"가장 큰 겹침 {worst_v:.3f} mm³ {where}".rstrip()))
    rows.append(K.row("고리 기어가 한 덩어리(바깥 테로 이어짐)", len(K.D.polys(ring_plan())) == 1, "고리는 바깥 테로 이어진 한 덩어리"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    """조립 좌표: x·y 뒤판 구멍 좌표, z 는 뒤판 앞면에서 앞으로(뒤판 −6~0)."""
    th = TH_VIEW
    sk1 = [dict(kind="skewer", len=SK_LEN, at=HB, solid=sk_solid(*PB, *SK_Z)),
           dict(kind="skewer", len=SK_LEN, at=HA, solid=sk_solid(*O, *SK_Z))] + \
          [dict(kind="skewer", len=SK_LEN, at=hn, solid=sk_solid(rd["x"], rd["y"], *SK_Z)) for rd, hn in zip(ROLL, HR)]
    return dict(
        turn=0,
        view=dict(az=-20, el=18, zoom=1.0),
        steps=[
            dict(text=f"무대는 세워서 써요. 뒤판이 앞을 보고 바닥판이 아래에 깔려 있어요. 꼬치를 표대로 잘라요: {SK_LEN} mm {2 + len(HR)}개, {HANDLE_LEN} mm 1개예요.", add=[]),
            dict(text=f"{HB}, {HA}, {', '.join(HR)} 구멍에 {SK_LEN} mm 꼬치를 뒤에서 꽂아요. 뒤끝이 뒤판 뒷면에서 2 mm 쯤 나오게 꾹 눌러요.",
                 add=sk1),
            dict(text=f"고리 기어를 롤러보다 먼저 뒤판에 대고 놓아요(롤러 테가 고리 앞을 덮어서, 롤러가 먼저 있으면 못 들어가요). {HA} 꼬치가 고리 안 가운데에 들어오게 해요. 롤러를 끼울 꼬치 넷은 고리 바깥에 있어요. 한 손으로 받쳐 들어요.",
                 add=[dict(kind="print", file="055-ring.stl", solid=ring_asm(th))]),
            dict(text=f"아래 {HR[2]} 꼬치에 작은 롤러를 끼워요. 큰 원판(테)이 앞으로 와서 고리 기어 둘레를 덮고, 고리 기어를 받쳐 줘요.",
                 add=[dict(kind="print", file="055-roller-small.stl", solid=roller_asm(ROLL[2]))]),
            dict(text=f"가운데 기어({ZA}이)를 {HA} 꼬치에 끼워요. 고리 기어 안쪽에서 돌아요.",
                 add=[dict(kind="print", file="055-gear-mid.stl", solid=gearA_asm(th))]),
            dict(text=f"작은 기어({ZB}이)를 {HB} 꼬치에 끼워요. 가운데 기어와 고리 기어의 이 사이로 이가 한꺼번에 들어가게 살짝 돌려 가며 밀어요. 손잡이 팔(작은 기어 앞에 한 몸으로 달린 막대)이 앞으로 와요.",
                 add=[dict(kind="print", file="055-pinion.stl", solid=pinion_asm(th))]),
            dict(text=f"위 {HR[0]}, {HR[1]} 꼬치에 큰 롤러를, 오른쪽 {HR[3]} 꼬치에 작은 롤러를 끼워요. 이제 고리 기어가 롤러 넷에 에워싸여 앞으로 빠지지 않아요.",
                 add=[dict(kind="print", file="055-roller-big.stl", solid=roller_asm(ROLL[0])),
                      dict(kind="print", file="055-roller-big.stl", solid=roller_asm(ROLL[1])),
                      dict(kind="print", file="055-roller-small.stl", solid=roller_asm(ROLL[3]))]),
            dict(text=f"꼬치 {2 + len(HR)}개 앞에 얇은 고리(2 mm)를 1개씩 밀어 넣어요. 0.5 mm 띄워 가볍게 돌게 해요.",
                 add=[dict(kind="ring", t=2, solid=ring_solid_k(*PB, Z_RING_B[0])), dict(kind="ring", t=2, solid=ring_solid_k(*O, Z_RING_A[0]))] +
                     [dict(kind="ring", t=2, solid=ring_solid_k(rd["x"], rd["y"], Z_RING_R[0])) for rd in ROLL]),
            dict(text=f"{HANDLE_LEN} mm 꼬치를 작은 기어 팔 끝 구멍에 앞에서 꽂아 손잡이로 써요. 손잡이를 돌려 가운데 기어가 빠르게, 고리 기어가 천천히 반대로 도는 것을 봐요.",
                 add=[dict(kind="skewer", len=HANDLE_LEN, at="손잡이", solid=handle_solid(th))]),
        ])
