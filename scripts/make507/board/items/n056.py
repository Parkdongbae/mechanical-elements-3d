# 056 선반 변속 레버 (구멍판·출력만으로) — 레버를 눕히면 휜 홈이 큰 바퀴 굴대를 옆으로 끌어 큰 바퀴가 작은 기어에서 풀려요.
# 따라 만든 3D 모델: src/mm507/models/m056.ts, 설계표: docs/mm507-sheets/056.md
#
# 모델: 작은 기어(피니언) 14 이 + 큰 바퀴 48 이, 모듈 0.04 × 50 = 2 mm, 두 축 사이 62 mm. 작은 기어는 쉬지 않고 돌고,
#       큰 바퀴 굴대는 앞 틀의 가로 홈에서 좌우로만 미끄러져요. 레버 판의 휜 홈(받침점에서 8.57 mm 비껴 파인 원호)이
#       굴대 핀을 감싸서, 레버가 56.5° 눕는 동안 큰 바퀴를 8.5 mm 옆으로 물려요.
# 여기서도 같은 잇수·같은 홈 모양·같은 움직임 폭(8.5 mm, 레버 56.5°)이에요. 뒤판 구멍에 맞추어야 하는 것은 작은 기어 축(O7)과
# 받침틀 기둥 두 개(J1, L1)뿐이고, 큰 바퀴 굴대·레버 받침점은 틀 위에서 움직이거나 틀에 꽂아서 자리를 잡아요.
#
# 층(뒤판 앞면 = z 0, 앞으로 +):
#   큰 바퀴 0~6 (굴대 6~15.5) · 작은 기어 0~8 · 손잡이 팔 8~13 · 고리 13.5~15.5
#   받침틀 기둥 0~7 · 받침틀 판 7~11 · 레버 판 12~16 · 레버 고리 16.5~18.5
# 레버는 두 자리에서 멈춤 끝(받침틀 가로 홈의 두 끝)에 닿아 머물러요. 세운 자리에서는 레버 무게중심이 받침점 오른쪽이고 홈 옆면이 거의
#   굴대 움직임에 수직이라(쐐기처럼 마찰로 잠겨요) 기어가 밀어도 안 넘어가요. 눕힌 자리에서는 무게가 레버를 멈춤 끝으로 눌러요.
#   (처음 설계의 0.3 mm 혹은 레버를 받침틀 쪽으로 누르는 힘이 없어 걸리지 않으므로 뺐어요.)
# 기어 맞물림 함수(spur_outline·mesh_phase·free_arc)는 024 번에서 베껴 왔어요.
import math
from functools import lru_cache

import manifold3d as mf
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 56
NAME = "선반 변속 레버"
MODEL = "m056"

# ═════════════════ 3D 모델 값 ═════════════════
MODEL_M = 0.04 * K.UNIT                  # 2 mm
MODEL_C = 1.24 * K.UNIT                  # 62 mm
MODEL_S = 0.17 * K.UNIT                  # 큰 바퀴가 물러나는 거리 8.5 mm
MODEL_PSI = 56.5                         # 레버가 눕는 각(도)

# ═════════════════ 기어 치수 ═════════════════
ZP, ZW = 14, 48                          # 작은 기어·큰 바퀴 잇수
M = MODEL_M                              # 모듈 2 mm
BL = 0.2                                 # 이 두께에서 뺀 틈(기어마다)
RP1, RP2 = ZP * M / 2, ZW * M / 2        # 피치 반지름 14 · 48
RA1, RA2 = RP1 + M, RP2 + M              # 이끝 반지름 16 · 50
RF1, RF2 = RP1 - 1.25 * M, RP2 - 1.25 * M
C_ENG = MODEL_C + 0.2                    # 맞물린 두 축 사이 62.2 mm(피치원 62 + 축이 놀 몫 0.2)
S_MAX = MODEL_S                          # 풀릴 때 큰 바퀴가 물러나는 거리 8.5 mm
STEP1 = 360.0 / ZP
PLAY = (K.TURN_D - K.SKEWER_D) / 2       # 꼬치와 도는 구멍 사이 한쪽 여유(0.2)
BOSS_D = 6.0                             # 큰 바퀴 굴대 지름(한 몸)
SLOT_W = BOSS_D + 0.4                    # 굴대가 지나는 홈 너비(한쪽 0.2 mm 틈)

# ═════════════════ 자리 ═════════════════
H_P = "O7"                               # 작은 기어 축 구멍
P = K.hole(H_P)                          # (40, 80)
YL = P[1]                                # 모든 축이 놓인 높이 80
W0 = (P[0] - C_ENG, YL)                  # 맞물렸을 때 큰 바퀴 굴대 (-22.2, 80)
RHO0 = 0.44 * K.UNIT                     # 받침점과 굴대 사이 거리(맞물림) 22
F = (W0[0] - RHO0, YL)                   # 레버 받침점 (-44.2, 80)
H_POST = ("J1", "L1")                    # 받침틀 기둥 꼬치 구멍
POSTS = [K.hole(h) for h in H_POST]      # (-10, 20), (10, 20)

# 레버 판의 휜 홈(레버 자기 좌표, 원점 = 받침점): 모델 값 × 50
CS = (0.1601 * K.UNIT, 0.0613 * K.UNIT)  # 홈 원호의 중심(받침점에서 비껴 있음 = 편심)
E_SL = math.hypot(*CS)                   # 편심 8.57
R_SL = math.hypot(RHO0 - CS[0], CS[1])   # 홈 원호 반지름 14.33(맞물림 끝이 정확히 원 위에 오게)
PHI0 = math.atan2(CS[1], CS[0])


def _k(rho):
    return min(1.0, max(-1.0, (rho * rho + E_SL * E_SL - R_SL * R_SL) / (2 * rho * E_SL)))


def psi_deg(s):
    """굴대가 s 만큼 물러났을 때 레버가 눕는 각(도, 반시계가 +). 굴대가 늘 홈 가운데 선 위에 있게 하는 값"""
    return math.degrees(math.acos(_k(RHO0 - s)) - PHI0)


def pin_local(s):
    """굴대 자리(레버 자기 좌표)"""
    rho, ps = RHO0 - s, math.radians(psi_deg(s))
    return (rho * math.cos(ps), -rho * math.sin(ps))


PSI_MAX = psi_deg(S_MAX)

# ═════════════════ 층·크기 ═════════════════
GW = 6.0                                 # 큰 바퀴 두께
GP = 8.0                                 # 작은 기어 두께
Z_BOSS = 15.5                            # 굴대 끝
ARM_T = 5.0
Z_ARM = (GP, GP + ARM_T)                 # 손잡이 팔 8~13
ARM_L, ARM_W, PAD_R = 19.0, 10.0, 5.5    # 손잡이 구멍은 축에서 19 mm
Z_RING_P = (13.5, 15.5)                  # 작은 기어 앞 고리
Z_FR = (7.0, 11.0)                       # 받침틀 판
POST_H, POST_R = Z_FR[0], 6.5            # 받침틀 기둥(뒤판에서 판까지)
FR_R = 16.0                              # 받침틀 판의 레버 받침 쪽 둥근 끝 반지름
Z_LV = (12.0, 16.0)                      # 레버 판
Z_RING_L = (16.5, 18.5)                  # 레버 받침 꼬치 앞 고리
LV_R = 14.0                              # 레버 판 받침점 둘레 반지름
LV_WALL = 3.0                            # 홈 바깥 살
BAR_W, HL = 12.0, 62.0                   # 레버 막대 너비, 손잡이 꼬치 구멍(받침점에서 62 mm)
HUB_R, SPOKE_W, N_SPOKE, RIM_W = 11.0, 8.0, 6, 5.0     # 큰 바퀴 허브·바퀴살·테

SK_BACK = 2.0
SK_P = dict(len=25)                      # 작은 기어 축
SK_P_Z = (-K.BOARD_T - SK_BACK, 25 - K.BOARD_T - SK_BACK)          # (-8, 17)
SK_POST_Z = (-K.BOARD_T - SK_BACK, 15 - K.BOARD_T - SK_BACK)       # (-8, 7)
STUB_FLOOR = 0.8                         # 레버 받침 구멍 바닥 두께: 꼬치를 끝까지 밀어도 큰 바퀴에 안 닿게 막힌 구멍
SK_STUB_Z = (Z_FR[0] + STUB_FLOOR, Z_FR[0] + STUB_FLOOR + 15)      # 레버 받침 꼬치(받침틀 판에 꽂음) 15 mm, 7.8~22.8
HP_LEN, HP_Z0 = 30, Z_ARM[0] + 0.5       # 작은 기어 손잡이 꼬치 8.5~38.5
LH_LEN, LH_Z0 = 35, Z_LV[0] + 0.5        # 레버 손잡이 꼬치 12.5~47.5
RING_T = 2.0
BOARD_T = K.BOARD_T
TH_VIEW = 150.0                          # 그림에서 작은 기어를 돌려 둔 각(도) — 손잡이 팔이 오른쪽 위를 봐요


# ═════════════════ 기어 만드는 함수(024 에서 베낌) ═════════════════
@lru_cache(None)
def spur_outline(z, m, bl=BL):
    """곧은 이 기어 바깥 윤곽(인벌류트, 압력각 20°). 0번 이의 가운데가 +x 쪽"""
    return K.gear(z, m, bl=bl)


def mesh_phase(z1, z2, th1):
    """기어 1(이 0번이 +x, 기어 2 는 +x 쪽)이 th1 도 돌았을 때 기어 2(짝수 잇수)가 이 사이에 물리는 각. 방향은 반대"""
    return 180.0 / z2 - (z1 / z2) * th1


def _gears_at(th1, dc, dy=0.0, bl=BL):
    g1 = affinity.rotate(spur_outline(ZP, M, bl), th1, origin=(0, 0))
    g2 = affinity.translate(affinity.rotate(spur_outline(ZW, M, bl), mesh_phase(ZP, ZW, th1), origin=(0, 0)), dc, dy)
    return g1, g2


def free_arc(th1, dc=C_ENG, bl=BL, eps=1e-6):
    """기어 1 을 th1 에 붙잡고 기어 2 를 앞뒤로 흔들어 닿기 전까지 돌 수 있는 각 (lo, hi)(도). 처음부터 겹치면 None"""
    g1 = affinity.rotate(spur_outline(ZP, M, bl), th1, origin=(0, 0))
    base = affinity.rotate(spur_outline(ZW, M, bl), mesh_phase(ZP, ZW, th1), origin=(0, 0))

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


# ═════════════════ 평면 모양 ═════════════════
def pinion_plan():
    """작은 기어(자기 좌표, 팔은 +y)"""
    return spur_outline(ZP, M, BL).difference(K.turn_hole())


def arm_plan():
    g = LineString([(0, 0), (0, ARM_L)]).buffer(ARM_W / 2, 48)
    g = unary_union([g, Point(0, ARM_L).buffer(PAD_R, 48)])
    return g.difference(K.turn_hole()).difference(K.fit_hole(0, ARM_L))


def wheel_plan():
    """큰 바퀴(자기 좌표): 이 모양 − 바퀴살 창. 가운데는 굴대가 한 몸으로 서 있어서 구멍이 없어요"""
    spokes = unary_union([affinity.rotate(box(0, -SPOKE_W / 2, RF2 + 2, SPOKE_W / 2), 360.0 * k / N_SPOKE, origin=(0, 0)) for k in range(N_SPOKE)])
    wins = Point(0, 0).buffer(RF2 - RIM_W, 128).difference(Point(0, 0).buffer(HUB_R, 64)).difference(spokes)
    wins = wins.buffer(-1.0, join_style=1).buffer(1.0, join_style=1)
    return spur_outline(ZW, M, BL).difference(wins)


def _arc_pts(n=60):
    return [pin_local(S_MAX * i / n) for i in range(n + 1)]


def slot_shape():
    """레버 판의 휜 홈(레버 자기 좌표)"""
    return LineString(_arc_pts()).buffer(SLOT_W / 2, 48)


def lever_plan():
    """레버 판 + 막대(레버 자기 좌표, 원점 = 받침점, 막대는 +y)"""
    bar = LineString([(0, 0), (0, HL)]).buffer(BAR_W / 2, 48)
    disc = Point(0, 0).buffer(LV_R, 96)
    arcb = LineString(_arc_pts()).buffer(SLOT_W / 2 + LV_WALL, 48)
    g = unary_union([bar, disc, arcb])
    return g.difference(slot_shape()).difference(K.turn_hole()).difference(K.fit_hole(0, HL))


def frame_slot():
    """받침틀 판의 가로 홈: 큰 바퀴 굴대가 좌우로만 미끄러지는 자리"""
    return LineString([(W0[0] - S_MAX, YL), (W0[0], YL)]).buffer(SLOT_W / 2, 48)


def frame_outline():
    """받침틀 판(뒤판 좌표), 레버 받침 구멍 없이"""
    boss = Point(*F).buffer(FR_R, 96)
    arm = box(F[0], YL - 8, 6, YL + 8)
    stem = box(-7, 13.5, 6, YL + 8)
    foot = box(-16.5, 13.5, 16.5, 26.5)
    g = unary_union([boss, arm, stem, foot])
    return g.difference(frame_slot())


def frame_plan():
    """받침틀 판(뒤판 좌표). 레버 받침 구멍은 앞에서 판 바닥 0.8 mm 앞까지 파인 막힌 구멍"""
    return frame_outline().difference(K.fit_hole(*F))


# ═════════════════ 입체(뒤판 좌표, z = 뒤판 앞면에서 앞으로) ═════════════════
def _cone(x, y, z0, h, r0, r1):
    return mf.Manifold.cylinder(h, r0, r1, 32).translate((x, y, z0))


def pinion_solid():
    """자기 좌표(팔 +y). 뽑는 자세 그대로: 기어 뒷면이 바닥, 팔이 위"""
    return K.prism(pinion_plan(), 0.0, GP) + K.prism(arm_plan(), GP - 0.01, Z_ARM[1])


def wheel_solid():
    """자기 좌표. 기어 뒷면이 바닥, 굴대가 위로"""
    return K.prism(wheel_plan(), 0.0, GW) + K.prism(Point(0, 0).buffer(BOSS_D / 2, 48), GW - 0.01, Z_BOSS)


def lever_solid():
    """레버(자기 좌표, 원점 = 받침점)"""
    return K.prism(lever_plan(), Z_LV[0], Z_LV[1])


def frame_solid():
    """받침틀(뒤판 좌표): 판 + 기둥 둘. 기둥 꼬치 구멍과 레버 받침 꼬치 구멍은 모두 막힌 구멍"""
    m = K.prism(frame_outline(), Z_FR[0], Z_FR[1]) - K.prism(K.fit_hole(*F), SK_STUB_Z[0], Z_FR[1] + 1.0)
    for (x, y) in POSTS:
        post = K.prism(Point(x, y).buffer(POST_R, 64), 0.0, Z_FR[0] + 0.1) - K.prism(K.fit_hole(x, y), -1.0, Z_FR[0])
        m = m + post
    return m


def _flip(m, zt):
    """앞면이 바닥으로 오게 뒤집어 눕힘(출력 자세): 새 z = zt − z"""
    return m.rotate((180.0, 0.0, 0.0)).translate((0.0, 0.0, zt))


def lever_print():
    return _flip(lever_solid(), Z_LV[1])


def frame_print():
    return _flip(frame_solid(), Z_FR[1])


def sk_solid(x, y, z0, z1):
    return K.prism(Point(x, y).buffer(K.SKEWER_D / 2, 32), z0, z1)


def ring_solid(x, y, z0, t=RING_T):
    return K.prism(Point(x, y).buffer(K.RING_OD / 2, 48).difference(Point(x, y).buffer(K.RING_D / 2, 48)), z0, z0 + t)


def pinion_asm(th1=TH_VIEW):
    return pinion_solid().rotate((0.0, 0.0, th1 + 180.0)).translate((P[0], P[1], 0.0))


def wheel_asm(th1=TH_VIEW, s=0.0):
    return wheel_solid().rotate((0.0, 0.0, mesh_phase(ZP, ZW, th1) + 180.0)).translate((W0[0] - s, YL, 0.0))


def lever_asm(s=0.0):
    return lever_solid().rotate((0.0, 0.0, psi_deg(s))).translate((F[0], F[1], 0.0))


def handle_pt(th1=TH_VIEW):
    a = math.radians(90.0 + th1 + 180.0)
    return (P[0] + ARM_L * math.cos(a), P[1] + ARM_L * math.sin(a))


def lever_handle_pt(s=0.0):
    a = math.radians(90.0 + psi_deg(s))
    return (F[0] + HL * math.cos(a), F[1] + HL * math.sin(a))


def hp_solid(th1=TH_VIEW):
    hx, hy = handle_pt(th1)
    return sk_solid(hx, hy, HP_Z0, HP_Z0 + HP_LEN)


def lh_solid(s=0.0):
    hx, hy = lever_handle_pt(s)
    return sk_solid(hx, hy, LH_Z0, LH_Z0 + LH_LEN)


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="056-pinion.stl", label=f"작은 기어({ZP}이) + 손잡이 팔(한 몸)", count=1, make=pinion_solid,
         pose="기어 뒷면(팔 반대쪽)을 바닥에 놓고 뽑아요. 받침 필요 없음"),
    dict(file="056-wheel.stl", label=f"큰 바퀴({ZW}이) + 굴대(한 몸)", count=1, make=wheel_solid,
         pose="기어 뒷면을 바닥에 놓고 굴대가 위로 서게 뽑아요. 받침 필요 없음"),
    dict(file="056-frame.stl", label="받침틀(판 + 기둥 둘, 한 몸)", count=1, make=frame_print,
         pose="판 앞면을 바닥에 놓고 기둥이 위로 서게 뽑아요. 레버 받침 구멍 바닥(0.8 mm)은 다리처럼 걸쳐 뽑혀요. 받침 필요 없음"),
    dict(file="056-lever.stl", label="변속 레버(휜 홈 판 + 막대, 한 몸)", count=1, make=lever_print,
         pose="납작한 판이라 한쪽 면을 바닥에 놓고 뽑아요. 받침 필요 없음"),
]
SKEWERS = [
    dict(len=25, count=1, use="작은 기어 축 (뒤로 2 mm, 앞에 얇은 고리)", at=[H_P]),
    dict(len=15, count=2, use="받침틀 기둥 꼬치 (뒤로 2 mm, 기둥 속에 묻혀요)", at=list(H_POST)),
    dict(len=15, count=1, use="레버 받침 꼬치 (받침틀 판의 막힌 구멍에 끝까지 꽂고 앞에 얇은 고리)", at=[]),
    dict(len=HP_LEN, count=1, use="작은 기어 손잡이 (팔 끝 구멍에 꽂음)", at=[]),
    dict(len=LH_LEN, count=1, use="레버 손잡이 (막대 끝 구멍에 꽂음)", at=[]),
]
RINGS = {2: 2, 4: 0}
BUY = []

GUIDE = dict(
    principle=f"작은 기어({ZP}이)는 손잡이로 쉬지 않고 돌려요. 큰 바퀴({ZW}이)는 굴대가 받침틀의 가로 홈에 끼어 있어서 옆으로만 움직일 수 있어요. "
              f"레버를 세우면 큰 바퀴가 작은 기어에 물려 반대 방향으로 천천히 돌아요(속도는 {ZP}/{ZW}, 약 {ZP / ZW:.2f} 배). "
              f"레버를 왼쪽으로 눕히면 레버 판의 굽은 홈(휜 홈)이 굴대를 옆으로 {S_MAX:g} mm 끌어당겨서, 이끝끼리 {C_ENG + S_MAX - RA1 - RA2:.1f} mm 떨어지고 큰 바퀴는 멈춰요(이렇게 기어가 떨어지는 것을 풀림이라고 해요). "
              f"홈은 레버가 도는 꼬치(받침점)에서 비껴 파여 있어서(편심), 레버가 조금만 돌아도 굴대가 크게 움직여요. 선반(쇠를 깎는 공작 기계)에서 기어를 물리고 푸는 장치와 같은 원리예요. "
              f"(말 풀이: 굴대 = 바퀴 가운데에 한 몸으로 선 막대, 받침점 = 레버가 도는 꼬치 자리, 편심 = 중심에서 비껴 있는 것, 이끝 = 이의 맨 바깥.)",
    steps=[
        f"꼬치를 25 mm 1개, 15 mm 3개, {HP_LEN} mm 1개, {LH_LEN} mm 1개로 잘라요. 자른 끝은 사포로 다듬어요.",
        f"뒤판 뒤에서 {H_P} 구멍에 25 mm 꼬치를, {H_POST[0]} 와 {H_POST[1]} 구멍에 15 mm 꼬치를 꼭 끼워요. 뒤끝은 뒤판 뒷면에서 2 mm 나와요.",
        f"작은 기어를 {H_P} 꼬치에 끼워요. 손잡이 팔(작은 기어 앞에 한 몸으로 달린 막대)이 앞으로 와요. 앞에 얇은 고리를 1개 밀어 넣어요(팔과 0.5 mm 띄워요).",
        f"큰 바퀴를 굴대가 앞으로 오게 하고, 이가 작은 기어의 이 사이에 들어가게 뒤판에 대요. 왼쪽에 놓아요.",
        f"받침틀의 기둥 구멍을 {H_POST[0]}, {H_POST[1]} 꼬치에 끼워 뒤판 쪽으로 밀어요. 큰 바퀴 굴대가 받침틀의 가로 홈을 지나 앞으로 나와야 해요.",
        "레버를 세운 채 휜 홈에 굴대를 끼우고, 레버 받침 구멍을 받침틀 왼쪽 끝 구멍에 맞춰요. 15 mm 꼬치를 앞에서 구멍 바닥에 닿을 때까지 꽂고 얇은 고리를 1개 밀어 넣어요(레버와 0.5 mm 띄워요).",
        f"{HP_LEN} mm 꼬치를 작은 기어 팔 끝 구멍에, {LH_LEN} mm 꼬치를 레버 막대 끝 구멍에 앞에서 꽂아 손잡이로 써요.",
        "레버를 세운 채 작은 기어 손잡이를 돌려요. 큰 바퀴가 반대로 천천히 돌아요. 레버를 왼쪽으로 눕히면 큰 바퀴가 멈춰요. "
        "다시 세울 때는 작은 기어를 천천히 돌리면서 레버를 세워요. 이끝끼리 맞닿아도 작은 기어가 조금 돌면 이가 이 사이로 미끄러져 들어가요.",
    ],
    ask=[f"작은 기어를 한 바퀴 돌리면 큰 바퀴는 이가 몇 개 움직일까요? 큰 바퀴가 한 바퀴 돌려면 작은 기어를 몇 바퀴 돌려야 할까요?",
         "레버를 눕히면 큰 바퀴가 왜 멈출까요? 홈이 받침점에서 비껴 있지 않고 받침점을 가운데로 한 동그라미 모양(어디나 받침점에서 같은 거리)이라면 굴대가 움직일 수 있을까요?"],
    simplify=[
        f"3D 모델은 작은 기어 축이 받침점 높이(75 mm)에 있어요. 구멍 격자에 맞게 {H_P} 구멍(높이 80 mm, 오른쪽으로 2 mm 옮김)에 두고, 큰 바퀴와 레버 받침점도 같은 높이로 5 mm 올렸어요. 모양은 그대로예요.",
        f"맞물렸을 때 두 축 사이를 모델의 62 mm 보다 0.2 mm 넓은 {C_ENG:g} mm 로 했어요. 꼬치와 홈에 놀이가 있어서 이가 끼지 않게 하려고요.",
        "모델은 큰 바퀴 굴대 핀이 앞 틀의 홈과 레버 홈을 지나고 끼움 통과 얇은 받침 고리가 바퀴를 잡아요. 여기서는 큰 바퀴에 굴대(지름 6 mm)를 한 몸으로 붙여 같은 홈 둘을 지나게 했어요. 큰 바퀴 가운데에 꼬치가 없어요.",
        "모델의 앞 틀은 바닥 받침 위에 서 있어요. 여기서는 뒤판 아래쪽 구멍 두 개(J1, L1)에 꼬치로 세우는 기둥을 달아서 받침틀을 뒤판에 걸어요.",
        "모델의 단차 풀리(3단 도르래)와 이름표·화살표는 원리와 상관이 없어서 만들지 않았어요.",
        "모델은 시간표로 큰 바퀴를 이 7칸만큼 멈추게 해서 이가 늘 바로 들어가요. 실제로는 레버를 세울 때 이끝끼리 마주 닿을 수 있어서, 작은 기어를 돌리면서 세우게 했어요(실제 선반도 돌면서 물려요).",
        "레버 막대 끝에 손잡이 꼬치 구멍을 더했어요(모델은 둥근 손잡이 공). 레버는 따로 걸림 장치 없이, 받침틀 가로 홈의 두 끝에 굴대가 닿는 자리에서 머물러요.",
        "큰 바퀴·레버의 바퀴살 창과 속 비움은 재료를 줄이려고 더했어요. 이 모양은 그대로예요.",
        f"출력할 때 기어 이 두께를 기어마다 {BL} mm 얇게 깎아 이 사이에 틈(백래시)을 줬어요.",
    ],
    note="작은 기어와 큰 바퀴는 뒷면을 바닥에 놓고, 받침틀과 레버는 앞면을 바닥에 놓고 뽑아요(받침 없음). 이가 가늘어서 채움 20% 이상, 벽 3겹 이상을 권해요. "
         "큰 바퀴 굴대는 가늘어서 굴대가 서는 방향으로 힘을 받지 않게 조심해요. 기어는 같은 프린터·같은 설정으로 뽑아야 이가 잘 맞아요. "
         "큰 바퀴와 뒤판이 닿는 면, 굴대와 홈에 초를 문지르면 더 잘 움직여요.",
)

R_TIP = max(RA1, RA2)


# ═════════════════ 그림용 모양 ═════════════════
def _pin2(th=TH_VIEW):
    return affinity.translate(affinity.rotate(pinion_plan(), th + 180.0, origin=(0, 0)), *P)


def _arm2(th=TH_VIEW):
    return affinity.translate(affinity.rotate(arm_plan(), th + 180.0, origin=(0, 0)), *P)


def _wh2(th=TH_VIEW, s=0.0):
    return affinity.translate(affinity.rotate(wheel_plan(), mesh_phase(ZP, ZW, th) + 180.0, origin=(0, 0)), W0[0] - s, YL)


def _lv2(s=0.0):
    return affinity.translate(affinity.rotate(lever_plan(), psi_deg(s), origin=(0, 0)), *F)


def _boss2(s=0.0):
    return Point(W0[0] - s, YL).buffer(BOSS_D / 2, 32)


def _hp2(th=TH_VIEW):
    hx, hy = handle_pt(th)
    return Point(hx, hy).buffer(K.SKEWER_D / 2, 32)


def _lh2(s=0.0):
    hx, hy = lever_handle_pt(s)
    return Point(hx, hy).buffer(K.SKEWER_D / 2, 32)


def _stub2():
    return Point(*F).buffer(K.SKEWER_D / 2, 32)


def _panel(f, ox, oy, sc, s, title, arrows=True):
    f.at(ox, oy, sc)
    f.board(cols=("A", "R"), rows=(1, 14))
    f.printed(_wh2(TH_VIEW, s), 0.55)
    f.printed(_pin2(), 0.92)
    f.printed(frame_plan(), 0.9, "hp2", 1.0)
    f.printed(_lv2(s), 0.92)
    f.path(_boss2(s), "#fde68a", "#b45309", 0.9)
    f.printed(_arm2(), 1.0, "hp2", 1.0)
    f.path(Point(W0[0] - s, YL).buffer(RP2, 160), "none", "#c2410c", 0.7, 1.0, dash="2 2")
    f.path(Point(*P).buffer(RP1, 96), "none", "#c2410c", 0.7, 1.0, dash="2 2")
    f.path(_hp2(), "#c8a165", "#6b4f2a", 1.0)
    f.path(_lh2(s), "#c8a165", "#6b4f2a", 1.0)
    f.skewer_end(*P, H_P, dy=-11.5)
    for h, (x, y) in zip(H_POST, POSTS):
        f.skewer_end(x, y, h, dy=-9.5)
    f.skewer_end(F[0], F[1], "")
    return


def draw_assembly():
    f = K.Fig(1100, 840)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습(구멍판)", "h", "start", px=True)
    sc = 2.7
    oy = 70 + 160 * sc
    ox1, ox2 = 20 + 108 * sc, 20 + 108 * sc + 560
    s_out = S_MAX
    _panel(f, ox1, oy, sc, 0.0, "")
    f.text(-10, 166, "레버를 세운 자리: 큰 바퀴가 작은 기어에 물려요", "t", px=False)
    f.arc_arrow(P[0], P[1], RA1 + 5, 235, 315)
    f.arc_arrow(W0[0], W0[1], RA2 + 4, 250, 205)
    f.text(P[0] + 4, 52.0, f"작은 기어 {ZP}이(반시계)", "s")
    f.text(W0[0] - 40, 20.0, f"큰 바퀴 {ZW}이(시계, 천천히)", "s")
    lx, ly = lever_handle_pt(0.0)
    f.label(lx, ly + 3, lx + 12, ly + 14, "레버(세움)", "start")
    _panel(f, ox2, oy, sc, s_out, "")
    f.text(-10, 166, f"레버를 눕힌 자리: 큰 바퀴가 {S_MAX:g} mm 물러나 멈춰요", "t", px=False)
    f.arc_arrow(P[0], P[1], RA1 + 5, 235, 315)
    f.text(P[0] + 4, 52.0, "작은 기어는 계속 돌아요", "s")
    f.text(W0[0] - S_MAX - 8, 20.0, "큰 바퀴는 서 있어요", "s")
    lx, ly = lever_handle_pt(S_MAX)
    f.label(lx, ly + 3, lx + 4, ly + 26, f"레버(왼쪽으로 {PSI_MAX:.0f}도 눕힘)", "start")
    gap = C_ENG + S_MAX - RA1 - RA2
    gx = (P[0] - RA1 + W0[0] - S_MAX + RA2) / 2
    f.line(P[0] - RA1, YL, W0[0] - S_MAX + RA2, YL, "dim", True, True)
    f.label(gx, YL, gx + 8, 104, f"이끝 사이 {gap:.1f} mm", "start")
    # 아래 설명
    base = oy - 10 * sc + 40
    f.text(20, base, "주황 빗금 = 출력 부품(큰 바퀴는 받침틀 뒤에 있어 옅게 보여요), 갈색 원 = 꼬치 끝, 주황 점선 = 피치원(두 기어가 미끄럼 없이 함께 구르는 원), 노란 원 = 큰 바퀴 굴대, 파란 글자 = 구멍 이름.", "s", "start", px=True)
    f.text(20, base + 18, f"꼬치: {H_P} 에 25 mm, {H_POST[0]}·{H_POST[1]} 에 15 mm 두 개, 레버 받침 15 mm, 손잡이 {HP_LEN} mm·{LH_LEN} mm. 얇은 고리 2개.", "s", "start", px=True)
    f.text(20, base + 36, f"잇수 {ZP} : {ZW} 이라서 큰 바퀴는 작은 기어의 {ZP / ZW:.3f} 배 속도로 반대로 돌아요. 레버를 눕히면 큰 바퀴는 서고, 작은 기어는 계속 돌 수 있어요.", "s", "start", px=True)
    # 층 쌓기(옆모습)
    top = base + 78
    f.text(20, top, "층 쌓기(위에서 본 가로 = 앞으로 나온 거리 mm, 뒤판 앞면이 0)", "h", "start", px=True)
    rows = [
        ("뒤판", (-6, 0), "board"), ("큰 바퀴", (0, GW), "pr"), ("큰 바퀴 굴대", (GW, Z_BOSS), "pr"),
        ("작은 기어", (0, GP), "pr"), ("손잡이 팔", Z_ARM, "pr"), ("작은 기어 고리", Z_RING_P, "ring"),
        ("받침틀 기둥", (0, POST_H), "pr"), ("받침틀 판", Z_FR, "pr"), ("레버 판", Z_LV, "pr"), ("레버 고리", Z_RING_L, "ring"),
        ("작은 기어 축 꼬치", SK_P_Z, "sk"), ("받침틀 기둥 꼬치", SK_POST_Z, "sk"), ("레버 받침 꼬치", SK_STUB_Z, "sk"),
        (f"작은 기어 손잡이 {HP_LEN} mm", (HP_Z0, HP_Z0 + HP_LEN), "sk"), (f"레버 손잡이 {LH_LEN} mm", (LH_Z0, LH_Z0 + LH_LEN), "sk"),
    ]
    col = dict(board=("#e8d3b0", "#9a7b4f"), pr=("#f59e0b", "#b45309"), ring=("#5eead4", "#0f766e"), sk=("#d9b47a", "#6b4f2a"))
    x0, kx, rh = 250.0, 12.5, 20.0
    y = top + 18
    for k, (lab, (z0, z1), kind) in enumerate(rows):
        yy = y + k * rh
        fill, line = col[kind]
        f.text(x0 - 150 + 140, yy + 13, lab, "s", "end", px=True)
        f.raw(f'<rect x="{x0 + (z0 + 8) * kx:.1f}" y="{yy + 2:.1f}" width="{(z1 - z0) * kx:.1f}" height="{rh - 5:.1f}" fill="{fill}" stroke="{line}" stroke-width="0.9"/>')
        f.text(x0 + (z1 + 8) * kx + 6, yy + 13, f"{z0:g} ~ {z1:g}", "s", "start", px=True)
    for zz in range(-5, 50, 5):
        xx = x0 + (zz + 8) * kx
        f.raw(f'<line x1="{xx:.1f}" y1="{y - 6:.1f}" x2="{xx:.1f}" y2="{y + len(rows) * rh:.1f}" stroke="#cbd5e1" stroke-width="0.6" stroke-dasharray="3 3"/>')
        f.text(xx, y - 9, f"{zz}", "n", px=True)
    f.h = y + len(rows) * rh + 24
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1060, 1000)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 4개와 꼬치 자르기 표", "h", "start", px=True)
    # ① 큰 바퀴
    s1 = 1.75
    f.at(190, 195, s1)
    f.text(190, 62, f"① 큰 바퀴 + 굴대 1개 ({ZW}이)", "t", px=True)
    f.printed(wheel_plan(), 0.95)
    f.path(Point(0, 0).buffer(BOSS_D / 2, 32), "#fde68a", "#b45309", 1.0)
    f.path(Point(0, 0).buffer(RP2, 160), "none", "#c2410c", 0.6, 1.0, dash="2 2")
    f.dimension(-RA2, -RA2 - 6, RA2, -RA2 - 6, f"이끝 지름 {2 * RA2:.0f}", (0, 14))
    f.label(0, 0, 40, 28, f"굴대 지름 {BOSS_D:g}(높이 {Z_BOSS - GW:g})", "start")
    f.text(190, 195 + s1 * RA2 + 52, f"바퀴 두께 {GW:g}, 굴대는 앞으로 {Z_BOSS - GW:g} 더. 모듈 {M:g}, 바퀴살 {N_SPOKE}개", "s", px=True)
    # ② 받침틀
    s2 = 2.2
    f.at(520 + 58 * s2 - 90, 90 + 88 * s2 + 30, s2)
    f.text(520 + 58 * s2 - 90 + 6, 62, "② 받침틀 1개 (앞면에서 본 모양)", "t", px=True)
    f.printed(frame_plan(), 0.95)
    for (x, y) in POSTS:
        f.path(Point(x, y).buffer(POST_R, 48), "none", "#0f766e", 1.0, 1.0, dash="3 2")
    f.label(F[0], F[1] - 3, F[0] - 16, F[1] - 30, f"레버 받침 구멍 Ø{K.FIT_D:g}(막힌 구멍)", "start")
    f.label(W0[0] - S_MAX / 2, YL, W0[0] + 8, YL + 24, f"굴대 홈(길이 {S_MAX:g}, 너비 {SLOT_W:g})", "start")
    f.label(POSTS[0][0], POSTS[0][1], POSTS[0][0] - 2, POSTS[0][1] - 34, f"기둥 구멍 Ø{K.FIT_D:g}(점선 = 기둥)", "end")
    # ③ 레버
    s3 = 2.3
    f.at(870, 90 + 68 * s3 + 40, s3)
    f.text(860, 62, "③ 변속 레버 1개 (앞면에서 본 모양)", "t", px=True)
    f.printed(lever_plan(), 0.95)
    f.label(0, 0, -26, -24, f"받침 구멍 Ø{K.TURN_D:g}", "end")
    f.label(0, HL, -10, HL - 2, f"손잡이 꼬치 구멍 Ø{K.FIT_D:g}(받침에서 {HL:g})", "end")
    f.label(*pin_local(0.0), 34, 6, "굴대 홈(맞물림 끝)", "start")
    f.label(*pin_local(S_MAX), 30, -22, "굴대 홈(풀림 끝)", "start")
    # ④ 작은 기어
    s4 = 3.6
    f.at(170, 520 + 24 * s4 - 40, s4)
    f.text(170, 440, f"④ 작은 기어 + 손잡이 팔 1개 ({ZP}이)", "t", px=True)
    f.printed(pinion_plan(), 0.95)
    f.printed(arm_plan(), 1.0, "hp2", 1.0)
    f.path(Point(0, 0).buffer(RP1, 128), "none", "#c2410c", 0.6, 1.0, dash="2 2")
    f.dimension(-RA1, -RA1 - 5, RA1, -RA1 - 5, f"이끝 지름 {2 * RA1:.0f}", (0, 14))
    f.label(0, ARM_L, 20, ARM_L + 4, f"손잡이 꼬치 구멍 Ø{K.FIT_D:g}(축에서 {ARM_L:g})", "start")
    f.text(170, 520 + 24 * s4 - 40 + s4 * RA1 + 50, f"기어 두께 {GP:g} + 팔 {ARM_T:g}", "s", px=True)
    # 표
    x0, y0 = 460, 440
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 28 + 36 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개" + (f"  : {', '.join(sk['at'])}" if sk["at"] else "  (구멍 이름 없음)"), "t", "start", px=True)
        f.text(x0 + 8, yy + 17, sk["use"], "s", "start", px=True)
    yy = y0 + 28 + 36 * len(SKEWERS) + 6
    f.text(x0, yy, f"멈춤 고리(공용) 얇은 것 2 mm: {RINGS[2]}개(작은 기어 앞 1개, 레버 받침 앞 1개)", "t", "start", px=True)
    f.text(x0, yy + 22, f"두꺼운 것(4 mm) {RINGS[4]}개. 더 살 것: 없음(고무줄·끈 안 써요).", "t", "start", px=True)
    f.text(x0, yy + 44, f"모두 256 mm 출력판 안에 들어가요(가장 큰 것 지름 {2 * RA2:.0f} mm).", "s", "start", px=True)
    f.h = 740
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    pin, arm, whl, fr = _pin2(), _arm2(), _wh2(), frame_plan()
    lv, stub, hp, lh = _lv2(), _stub2(), _hp2(), _lh2()
    ringp = Point(*P).buffer(K.RING_OD / 2 - 0.2, 48)
    ringl = Point(*F).buffer(K.RING_OD / 2 - 0.2, 48)
    steps = [
        dict(cap=f"{H_P} 구멍에 25 mm 꼬치, {H_POST[0]}·{H_POST[1]} 구멍에 15 mm 꼬치를 뒤에서 꽂아요. 뒤끝은 뒤판 뒷면에서 2 mm 나와요.",
             sk=[H_P, *H_POST]),
        dict(cap=f"작은 기어를 {H_P} 꼬치에 끼우고 앞에 얇은 고리를 끼워요. 팔이 앞으로 와요.",
             new=[pin, arm, ringp], sk_old=[H_P, *H_POST]),
        dict(cap="큰 바퀴를 굴대가 앞으로 오게 해서 작은 기어 왼쪽에 대요. 이가 이 사이에 들어가게 해요.",
             new=[whl], old=[pin, arm, ringp], sk_old=[H_P, *H_POST]),
        dict(cap=f"받침틀을 {H_POST[0]}·{H_POST[1]} 꼬치에 끼워 밀어요. 큰 바퀴 굴대가 가로 홈에 들어가요.",
             new=[fr], old=[pin, arm, ringp, whl], sk_old=[H_P, *H_POST]),
        dict(cap="레버를 세운 채 휜 홈에 굴대를 끼우고, 받침 구멍에 15 mm 꼬치를 바닥까지 꽂고 얇은 고리를 끼워요.",
             new=[lv, ringl], old=[pin, arm, ringp, whl, fr], sk_old=[H_P, *H_POST],
             stack=[("받침틀 판", Z_FR[1] - Z_FR[0], "old"), ("", Z_LV[0] - Z_FR[1], "gap"), ("레버 4", Z_LV[1] - Z_LV[0], "new"), ("", 0.5, "gap"), ("고리 2", RING_T, "new")],
             stack_title="레버 받침 옆모습", rod=True),
        dict(cap=f"손잡이 꼬치를 작은 기어 팔 끝 구멍({HP_LEN} mm)과 레버 막대 끝 구멍({LH_LEN} mm)에 앞에서 꽂아요.",
             new=[hp.buffer(0.4), lh.buffer(0.4)], old=[pin, arm, ringp, whl, fr, lv, ringl], sk_old=[H_P, *H_POST]),
        dict(cap="레버를 세운 채 손잡이로 작은 기어를 돌려요. 큰 바퀴가 반대로 천천히 돌아요.",
             old=[pin, arm, ringp, whl, fr, lv, ringl, hp, lh], sk_old=[H_P, *H_POST],
             spin=[(P[0], P[1], RA1 + 5, 235, 315), (W0[0], W0[1], RA2 + 4, 250, 205)]),
        dict(cap="레버를 왼쪽으로 눕히면 큰 바퀴가 물러나 멈춰요. 작은 기어를 돌리면서 레버를 세우면 다시 물려요.",
             old=[pin, arm, ringp, _wh2(TH_VIEW, S_MAX), fr, _lv2(S_MAX), ringl, hp, _lh2(S_MAX)], sk_old=[H_P, *H_POST],
             spin=[(F[0], F[1], HL + 10, 90, 90 + PSI_MAX)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("A", "R"), rows=(1, 14), turn=0, per_row=3, pw=340,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def vol(m):
    return float(m.volume())


def _bb_hit(a, b, pad=0.0):
    x = a.bounding_box()
    y = b.bounding_box()
    return all(x[i] < y[i + 3] + pad and y[i] < x[i + 3] + pad for i in range(3))


def _slot_tilt(s):
    """굴대 자리에서 홈 옆면이 굴대 움직임 방향(수평)과 이루는 기울기(마찰 없이 미끄러지는 정도): 홈 접선 방향 성분 / 수직 성분"""
    ps = math.radians(psi_deg(s))
    q = pin_local(s)
    ang = math.atan2(q[1] - CS[1], q[0] - CS[0])         # 홈 중심에서 굴대 쪽 방향(홈 옆면의 바깥 법선)
    nx, ny = math.cos(ang + ps), math.sin(ang + ps)      # 뒤판 좌표
    # 굴대는 수평(-x)으로만 움직이므로, 힘이 홈 옆면에 수직으로 실릴 때 수평 성분이 일을 하고 수직 성분은 틀 홈이 받아요
    return abs(ny) / max(abs(nx), 1e-9)


def _reengage(mu=0.3, nph=48):
    """레버를 세울 때 큰 바퀴가 옆으로 다가오며 처음 닿는 자리에서, 닿는 면이 큰 바퀴를 돌려 이 사이로 미끄러져 들게 하는지.
    큰 바퀴 이의 자리(이 한 칸을 nph 곳)마다: 닿는 면의 기울기(돌리는 쪽 / 미는 쪽)가 마찰 계수보다 작으면 막힘.
    돌려준 값: (막히는 자리 비율, 막혔을 때 작은 기어를 돌려 들어가는 자리까지 가장 먼 각(도))"""
    th = 0.31
    g1 = affinity.rotate(spur_outline(ZP, M, BL), th, origin=(0, 0))
    base = mesh_phase(ZP, ZW, th)
    pitch = 360.0 / ZW
    w = spur_outline(ZW, M, BL)
    state = []
    for k in range(nph):
        ph = pitch * k / nph

        def A(s, d=0.0):
            g2 = affinity.translate(affinity.rotate(w, base + ph + d, origin=(0, 0)), C_ENG + s, 0.0)
            return g1.intersection(g2).area
        if A(0.0) < 1e-6:
            state.append(True)
            continue
        lo, hi = 0.0, S_MAX
        for _ in range(26):
            mid = (lo + hi) / 2
            if A(mid) > 1e-9:
                lo = mid
            else:
                hi = mid
        sc = lo - 0.03
        a0 = A(sc)
        dx = (A(sc - 0.01) - a0) / 0.01
        de = math.degrees(0.01 / RP2)
        dt = (A(sc, de) - A(sc, -de)) / 0.02
        state.append(abs(dt) > mu * abs(dx))
    dead = state.count(False) / nph
    # 막힌 자리에서 가장 가까운 '바로 들어가는 자리'까지(큰 바퀴 이 위상 차이를 작은 기어 각으로)
    free = [k for k in range(nph) if state[k] and True]
    need = 0.0
    for k in range(nph):
        if state[k]:
            continue
        dmin = min(min((j - k) % nph, (k - j) % nph) for j in free) if free else nph
        need = max(need, dmin * (pitch / nph) * ZW / ZP)
    return dead, need


def check():
    rows = []
    # 1 축 자리
    posts_ok = [K.name_of(*p) for p in POSTS] == list(H_POST)
    rows.append(K.row("꼬치가 뒤판 구멍 위(작은 기어 축·받침틀 기둥 둘)", K.name_of(*P) == H_P and posts_ok,
                      f"작은 기어 축 {H_P}, 받침틀 기둥 꼬치 {H_POST[0]}·{H_POST[1]}. 큰 바퀴 굴대와 레버 받침은 받침틀 위에서 자리를 잡아요(구멍 이름 없음). 큰 바퀴·레버 받침·작은 기어 축이 모두 같은 높이 {YL:g} mm 에 있어요"))
    rows.append(K.row("잇수 14 : 48, 모듈 2 mm, 움직임 폭·편심이 3D 모델과 같음",
                      (ZP, ZW) == (14, 48) and abs(M - 2.0) < 1e-9 and abs(S_MAX - 8.5) < 1e-9 and abs(E_SL - 8.57) < 0.01 and abs(PSI_MAX - MODEL_PSI) < 0.3,
                      f"잇수 {ZP} : {ZW}, 모듈 {M:g}, 큰 바퀴가 {S_MAX:g} mm 물러남, 홈 편심 {E_SL:.2f} mm, 레버가 {PSI_MAX:.1f}도 눕는 것(모델 {MODEL_PSI}도)"))
    # 2 레버 자리마다 물리는 기어 쌍·방향·속도비
    ths = [0.4 * k for k in range(16)]
    cs = []
    for th in ths:
        fr = free_arc(th)
        cs.append(mesh_phase(ZP, ZW, th) + (fr[0] + fr[1]) / 2 if fr else float("nan"))
    slope = (cs[-1] - cs[0]) / (ths[-1] - ths[0])
    rows.append(K.row("레버를 세운 자리: 작은 기어 14이와 큰 바퀴 48이가 물려 반대로, 14/48 배로 돎", abs(slope + ZP / ZW) < 0.004 and abs(RP1 / RP2 - ZP / ZW) < 1e-9,
                      f"맞물린 채 측정한 큰 바퀴/작은 기어 속도 비 {slope:.4f}(잇수 비 {-ZP / ZW:.4f}, 마이너스 = 반대 방향). 작은 기어가 {ZW / ZP:.2f} 배 빨리 돌아요"))
    gap_n = C_ENG + S_MAX - (RA1 + RA2)
    n = ZP * 8
    gmin_n = 9e9
    ov_n = 0.0
    for i in range(n):
        th = 360.0 * (i + 0.37) / n
        g1, g2 = _gears_at(th, C_ENG + S_MAX)
        gmin_n = min(gmin_n, g1.distance(g2))
        ov_n = max(ov_n, g1.intersection(g2).area)
    rows.append(K.row("레버를 눕힌 자리(풀림): 두 기어가 안 물리고 이끝 사이 틈이 있음(큰 바퀴 속도 0)", ov_n < 1e-9 and gap_n >= 3.0 and gmin_n >= gap_n - 0.01,
                      f"두 축 사이 {C_ENG + S_MAX:.1f} mm, 이끝 반지름 합 {RA1 + RA2:g} mm 이라 이끝끼리 마주 보면 {gap_n:.1f} mm 떨어져요(작은 기어를 한 바퀴 돌리며 잰 가장 가까운 거리 {gmin_n:.2f} mm). 이 자리에서 큰 바퀴는 서 있어요"))
    s_clear = (RA1 + RA2) - C_ENG
    rows.append(K.row("큰 바퀴가 일부만 물러나도 이끝이 벗어나는 자리가 레버 움직임 안", 0 < s_clear < S_MAX - 2.0,
                      f"큰 바퀴가 {s_clear:.1f} mm 물러나면 이끝이 서로 벗어나요(레버를 약 {psi_deg(s_clear):.0f}도 눕힐 때). 끝까지({S_MAX:g} mm, {PSI_MAX:.0f}도) 눕히면 {S_MAX - s_clear:.1f} mm 더 여유가 있어요"))
    # 3 맞물림 한 바퀴
    ov, gmin = 0.0, 9e9
    for i in range(n):
        th = 360.0 * (i + 0.37) / n
        g1, g2 = _gears_at(th, C_ENG)
        ov = max(ov, g1.intersection(g2).area)
        gmin = min(gmin, g1.distance(g2))
    rows.append(K.row(f"레버를 세운 자리에서 작은 기어 한 바퀴({n}곳에서 확인) 두 기어 단면이 겹치지 않고 물림", ov < 1e-6,
                      f"겹친 넓이 최대 {ov:.6f} mm², 가장 가까운 거리 {gmin:.3f} mm"))
    fa = [free_arc(th) for th in [STEP1 * k / 12 + 0.31 for k in range(12)]]
    ok = all(a is not None for a in fa)
    arcs = [(b - a) * math.pi / 180 * RP2 / 2 for a, b in fa if a is not None]
    rows.append(K.row("백래시(피치원에서 한쪽) 0.1~0.35 mm", ok and 0.1 <= min(arcs) and max(arcs) <= 0.35,
                      f"이 사이 틈이 {min(arcs):.3f}~{max(arcs):.3f} mm 예요(기어 이 두께를 {BL} mm 씩 깎았고 이 한 칸 안 12곳에서 쟀어요)" if ok else "겹침"))
    # 4 축이 놀아도
    worst, bl_min = 0.0, 9e9
    for k in range(12):
        fr = free_arc(STEP1 * k / 12 + 0.31, C_ENG - 2 * PLAY)
        bl_min = min(bl_min, (fr[1] - fr[0]) * math.pi / 180 * RP2 / 2) if fr else -1.0
    for dc in (C_ENG - 2 * PLAY, C_ENG + 2 * PLAY):
        for k in range(14):
            g1, g2 = _gears_at(STEP1 * k / 14 + 0.31, dc)
            worst = max(worst, g1.intersection(g2).area)
    # 세로로 어긋나면(큰 바퀴가 홈 안에서 위아래로 놀면) 이 위상이 조금 밀리는 것과 같아서, 큰 바퀴가 돌 수 있는 각 창이 남는지 본다
    win_min = 9e9
    for dc, dy in [(C_ENG - 2 * PLAY, 2 * PLAY), (C_ENG - 2 * PLAY, -2 * PLAY), (C_ENG, 2 * PLAY), (C_ENG, -2 * PLAY), (C_ENG + 2 * PLAY, 2 * PLAY)]:
        for k in range(6):
            th = STEP1 * k / 6 + 0.31
            g1 = affinity.rotate(spur_outline(ZP, M, BL), th, origin=(0, 0))
            base = affinity.rotate(spur_outline(ZW, M, BL), mesh_phase(ZP, ZW, th), origin=(0, 0))
            free = [d for d in [i * 0.1 for i in range(-30, 31)]
                    if g1.intersection(affinity.translate(affinity.rotate(base, d, origin=(0, 0)), dc, dy)).area < 1e-6]
            win_min = min(win_min, (max(free) - min(free)) * math.pi / 180 * RP2 if free else -1.0)
    rows.append(K.row("꼬치·굴대·홈의 놀이(한쪽 0.2) 때문에 두 축 사이가 가로 ±0.4 mm 달라도 안 겹치고, 세로로 ±0.4 mm 어긋나도 큰 바퀴가 돌아 이가 들어맞음", worst < 1e-6 and bl_min > 0.0 and win_min > 0.0,
                      f"가장 가까울 때 축 사이 {C_ENG - 2 * PLAY:.1f} mm 에서도 겹침 {worst:.6f} mm², 노는 거리 {bl_min:.3f} mm. 세로로 어긋나도 큰 바퀴가 돌 수 있는 폭이 {win_min:.2f} mm 남아요(모델 값 {MODEL_C:g} mm 에 0.2 mm 를 더해 {C_ENG:g} mm 로 정했어요)"))
    # 5 물러나는 동안 겹침 없음(이 위상 그대로 옆으로)
    ov_s = 0.0
    for si in range(0, 18):
        s = S_MAX * si / 17
        for k in range(14):
            th = STEP1 * k / 14 + 0.31
            g1, g2 = _gears_at(th, C_ENG + s)
            ov_s = max(ov_s, g1.intersection(g2).area)
    rows.append(K.row("레버를 눕히는 동안(큰 바퀴가 0 ~ 8.5 mm 물러나는 18곳) 이가 서로 안 파고듦", ov_s < 1e-6, f"겹친 넓이 최대 {ov_s:.6f} mm²"))
    # 6 이 모양
    tip1 = K.CM.tip_thickness(ZP, M, s=math.pi * M / 2 - BL)
    tip2 = K.CM.tip_thickness(ZW, M, s=math.pi * M / 2 - BL)
    rows.append(K.row("이끝 두께 0.8 mm 이상, 이 두께", min(tip1, tip2) >= 0.8 and math.pi * M / 2 - BL >= 2.5,
                      f"이끝 두께 작은 기어 {tip1:.2f} mm, 큰 바퀴 {tip2:.2f} mm, 피치원 이 두께 {math.pi * M / 2 - BL:.2f} mm, 이 높이 {M * 2.25:.2f} mm"))
    # 7 레버 홈 움직임
    err, inside_l, inside_f = 0.0, True, True
    slot_l = slot_shape()
    for si in range(0, 41):
        s = S_MAX * si / 40
        q = pin_local(s)
        err = max(err, abs(math.hypot(q[0] - CS[0], q[1] - CS[1]) - R_SL))
        c = Point(*q).buffer(BOSS_D / 2, 32)
        inside_l = inside_l and slot_l.buffer(1e-6).contains(c)
        w = _lv2(s)  # noqa: F841  (레버를 돌려 놓고)
        pin_w = (F[0] + RHO0 - s, YL)
        # 굴대(뒤판 좌표)가 레버 홈 안·받침틀 홈 안
        slot_w = affinity.translate(affinity.rotate(slot_l, psi_deg(s), origin=(0, 0)), *F)
        inside_l = inside_l and slot_w.buffer(1e-6).contains(Point(*pin_w).buffer(BOSS_D / 2, 32))
        inside_f = inside_f and frame_slot().buffer(1e-6).contains(Point(W0[0] - s, YL).buffer(BOSS_D / 2, 32))
    rows.append(K.row("굴대가 레버 홈 가운데 선과 받침틀 가로 홈 안을 끝까지 지남(0 ~ 8.5 mm)", err < 1e-6 and inside_l and inside_f,
                      f"굴대가 홈 가운데 선에서 벗어난 거리 최대 {err:.6f} mm, 굴대 지름 {BOSS_D:g} mm 가 홈 너비 {SLOT_W:g} mm 안에 들어가요(한쪽 0.2 mm 틈). 레버 각 0 / {psi_deg(S_MAX / 2):.1f} / {PSI_MAX:.1f}도"))
    t0, t1 = _slot_tilt(0.0), _slot_tilt(S_MAX)
    MU = 0.3                                   # 출력한 플라스틱끼리 마찰 계수(어림, 0.3 ~ 0.5)
    rows.append(K.row(f"레버를 세운 자리에서 기어가 밀어내는 힘에 레버가 저절로 안 밀려남(홈 옆면 기울기가 마찰 계수 {MU} 보다 작아 쐐기처럼 잠김)", t0 < MU,
                      f"굴대를 옆으로 밀 때 홈 옆면이 받는 힘의 위아래 쏠림이 가로 힘의 {t0:.2f} 배라서 마찰로 버텨요(눕힌 끝에서는 {t1:.2f} 배)"))
    # 8 레버가 두 자리에 머묾: 멈춤 끝 + 무게
    sk_v = math.pi * (K.SKEWER_D / 2) ** 2 * LH_LEN * 0.6       # 손잡이 꼬치(대나무, 플라스틱의 0.6 배 무게로 어림)
    lv_v = lever_plan().area * (Z_LV[1] - Z_LV[0])
    cx_list = []
    for s_ in (0.0, S_MAX):
        g = affinity.rotate(lever_plan(), psi_deg(s_), origin=(0, 0))
        hx, hy = lever_handle_pt(s_)
        cx_list.append((g.centroid.x * lv_v + (hx - F[0]) * sk_v) / (lv_v + sk_v))
    stop_ok = abs(frame_slot().bounds[2] - SLOT_W / 2 - W0[0]) < 1e-6 and abs(frame_slot().bounds[0] + SLOT_W / 2 - (W0[0] - S_MAX)) < 1e-6
    rows.append(K.row("레버가 두 자리에 머묾: 굴대가 받침틀 가로 홈의 끝에 닿고, 레버 무게가 그 끝 쪽으로 누름", stop_ok and cx_list[0] > 0.5 and cx_list[1] < -0.5,
                      f"세운 자리: 레버 무게중심이 받침점 오른쪽 {cx_list[0]:.1f} mm 라서 무게가 레버를 물림 쪽 끝으로 눌러요. "
                      f"눕힌 자리: 무게중심이 받침점 왼쪽 {-cx_list[1]:.1f} mm 라서 풀림 쪽 끝으로 눌러요. 가로 홈의 두 끝이 굴대를 0 mm 와 {S_MAX:g} mm 자리에서 멈춰요"))
    # 큰 바퀴가 기울어 굴대가 홈에 끼지 않음: 바퀴는 뒤판과 받침틀 판 사이(틈 1 mm)에 있어 기울 수 있는 각이 작아요
    tilt = math.degrees(math.atan((Z_FR[0] - GW) / (RA2 - 8.0)))   # 바퀴 테 한쪽이 뒤판에 닿고, 가운데에서 8 mm 안의 받침틀 판에 앞면이 닿을 때
    jam = math.degrees(math.atan((SLOT_W - BOSS_D) / (Z_FR[1] - Z_FR[0])))
    under = all(frame_outline().contains(Point(W0[0] - s_, YL + dy)) for s_ in (0.0, S_MAX / 2, S_MAX) for dy in (-5.0, 5.0))
    rows.append(K.row("큰 바퀴가 기울어도 굴대가 홈에 끼지 않음(뒤판과 받침틀 판이 바퀴를 앞뒤에서 잡음)", tilt < jam / 2 and under,
                      f"바퀴 앞면과 받침틀 판 사이 {Z_FR[0] - GW:g} mm, 바퀴 반지름 {RA2:g} mm 라서 바퀴는 {tilt:.1f}도까지만 기울어요. "
                      f"굴대(Ø{BOSS_D:g})가 두께 {Z_FR[1] - Z_FR[0]:g} mm 홈(너비 {SLOT_W:g})에 끼려면 {jam:.1f}도 넘게 기울어야 해요. 받침틀 판은 바퀴 가운데 앞을 늘 덮어요"))
    # 다시 물릴 때 이끝끼리 마주 닿는 자리
    dead, need = _reengage()
    rows.append(K.row("레버를 다시 세울 때: 작은 기어를 세워 둔 채면 이끝끼리 막힐 수 있지만, 작은 기어를 이 한 칸 안에서 돌리면 이가 들어감", dead < 0.5 and need <= STEP1 + 1e-9,
                      f"큰 바퀴 이의 자리 48곳 중 {dead * 100:.0f}% 에서 이끝끼리 정면으로 닿아 마찰({MU})로 막혀요. 그때 작은 기어를 {need:.0f}도(이 한 칸 {STEP1:.1f}도) 안쪽으로 돌리면 이 사이가 마주 와서 들어가요. "
                      f"그래서 작은 기어를 돌리면서 레버를 세우게 했어요"))
    # 9 살 두께
    wl = K.min_wall(lever_plan())
    wf = K.min_wall(frame_plan())
    ww = K.min_wall(wheel_plan())
    floor_t = SK_STUB_Z[0] - Z_FR[0]
    hole_wall = BAR_W / 2 - K.FIT_D / 2
    pad_wall = PAD_R - K.FIT_D / 2
    th_l = K.D.thin_area(lever_plan(), K.MIN_WALL)
    th_f = K.D.thin_area(frame_plan(), K.MIN_WALL)
    arm_wall = (16.0 - SLOT_W) / 2
    one = len(K.D.polys(lever_plan())) == 1 and len(K.D.polys(frame_plan())) == 1 and len(K.D.polys(arm_plan())) == 1
    rows.append(K.row("살 두께 2 mm 이상(레버·받침틀·큰 바퀴 창·팔), 레버 받침 구멍 바닥 0.8 mm(꼬치 멈춤)",
                      min(wl, wf, ww, hole_wall, pad_wall, arm_wall) >= K.MIN_WALL and th_l < 1.0 and th_f < 1.0 and RIM_W >= K.MIN_WALL and SPOKE_W >= K.MIN_WALL and one and floor_t >= 0.6,
                      f"레버 {wl:.2f}, 받침틀 {wf:.2f}, 큰 바퀴 {ww:.2f} mm, 굴대 홈 위아래 살 {arm_wall:.1f}, 손잡이 구멍 옆 {hole_wall:.1f}, 팔 끝 {pad_wall:.1f} mm, 얇은 곳 넓이 {th_l:.2f}·{th_f:.2f} mm², 받침 구멍 바닥 {floor_t:.1f} mm"))
    # 10 손잡이
    reach = ARM_L + K.SKEWER_D / 2
    hp_end = HP_Z0 + HP_LEN
    lh_end = LH_Z0 + LH_LEN
    rows.append(K.row("손잡이 꼬치 구멍이 축에서 18 mm 이상, 팔·레버는 기어보다 앞, 앞끝은 뒤판 앞면에서 60 mm 이내",
                      ARM_L >= 18 and HL >= 18 and Z_ARM[0] >= GW + 1.0 and Z_LV[0] >= Z_FR[1] + 0.5 and max(hp_end, lh_end) <= 60,
                      f"작은 기어 손잡이 {ARM_L:g} mm(앞끝 {hp_end:g} mm), 레버 손잡이 {HL:g} mm(앞끝 {lh_end:g} mm). 팔은 큰 바퀴보다 {Z_ARM[0] - GW:g} mm 앞, 레버는 받침틀보다 {Z_LV[0] - Z_FR[1]:g} mm 앞"))
    lx, ly = lever_handle_pt(S_MAX)
    rows.append(K.row("레버 손잡이가 끝까지 눕혀져도 뒤판 안에 있음", lx - BAR_W / 2 > K.BOARD_X[0] + 5 and ly + BAR_W / 2 < K.BOARD_Y[1] - 5 and P[0] + reach < K.BOARD_X[1] - 5,
                      f"눕힌 레버 손잡이는 가로 {lx:.0f} mm, 높이 {ly:.0f} mm 에 있어요(뒤판 가로 {K.BOARD_X[0]:g} ~ {K.BOARD_X[1]:g} mm). 작은 기어 손잡이가 도는 원 반지름 {reach:.1f} mm"))
    # 11 뒤판 안·바닥 위
    left = W0[0] - S_MAX - RA2
    rows.append(K.row("큰 바퀴·받침틀·작은 기어가 뒤판 안·바닥판 위", left > K.BOARD_X[0] + 5 and P[0] + RA1 < K.BOARD_X[1] - 5 and YL - RA2 > K.BASE_TOP + 15 and YL + RA2 < K.BOARD_Y[1] - 5 and 13.5 > K.BASE_TOP + 3,
                      f"큰 바퀴가 가장 왼쪽에 갔을 때 가로 {left:.1f} mm(뒤판 왼쪽 {K.BOARD_X[0]:g} mm), 바퀴 아래 끝 높이 {YL - RA2:g} mm, 받침틀 아래 끝 높이 13.5 mm(바닥판 윗면 {K.BASE_TOP:g} mm)"))
    # 12 층·고리·꼬치
    lens = [(s["len"]) for s in SKEWERS]
    f_p, f_stub = SK_P_Z[1], SK_STUB_Z[1]
    ok_len = all(L % 5 == 0 for L in lens)
    hold = Z_FR[1] - SK_STUB_Z[0]
    rows.append(K.row("꼬치 길이(5 mm 단위)·고리 앞 여유·뒤판 밖으로 나온 길이(외팔)·받침 꼬치가 틀에 박힌 깊이",
                      ok_len and f_p - Z_RING_P[1] >= 1.0 and f_stub - Z_RING_L[1] >= 1.0 and max(f_p, f_stub) <= 40 and hold >= 3.0 and SK_POST_Z[1] <= POST_H + 1e-9,
                      f"작은 기어 축 25 mm: 앞끝 {f_p:g} mm(고리 {Z_RING_P[0]}~{Z_RING_P[1]} 보다 {f_p - Z_RING_P[1]:.1f} mm 더 나옴), 레버 받침 꼬치 15 mm: {SK_STUB_Z[0]:g}~{f_stub:g} mm(고리 {Z_RING_L[0]}~{Z_RING_L[1]} 보다 {f_stub - Z_RING_L[1]:.1f} mm 더 나옴, 받침틀 판에 {hold:.1f} mm 박힘), 기둥 꼬치 15 mm: 앞끝 {SK_POST_Z[1]:g} mm 로 기둥(높이 {POST_H:g} mm) 안에 묻혀요"))
    gaps = {"작은 기어 팔과 고리": Z_RING_P[0] - Z_ARM[1], "레버 판과 고리": Z_RING_L[0] - Z_LV[1], "큰 바퀴와 받침틀 판": Z_FR[0] - GW, "받침틀 판 앞면과 레버 뒷면": Z_LV[0] - Z_FR[1]}
    rows.append(K.row("고리와 부품, 큰 바퀴와 받침틀, 받침틀과 레버 사이 틈 0.3 mm 이상(안 붙어 가볍게 돎)", min(gaps.values()) >= 0.3, ", ".join(f"{k} {v:.1f} mm" for k, v in gaps.items())))
    boss_free = Z_LV[1] - Z_BOSS
    rows.append(K.row("큰 바퀴 굴대 끝이 레버 앞면 안쪽에 있고 레버 홈을 지남", 0.3 <= boss_free <= 1.0 and Z_BOSS > Z_LV[0] + 2.0 and Z_BOSS > Z_FR[1],
                      f"굴대는 뒤판 앞으로 {GW:g} ~ {Z_BOSS:g} mm: 받침틀 판 {Z_FR[0]:g}~{Z_FR[1]:g} mm 와 레버 판 {Z_LV[0]:g}~{Z_LV[1]:g} mm 를 모두 지나고, 레버 앞면보다 {boss_free:.1f} mm 안쪽에서 끝나요"))
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05 and abs(PLAY - 0.2) < 1e-9 and abs(SLOT_W - BOSS_D - 0.4) < 1e-9,
                      f"도는 구멍 Ø{K.TURN_D}, 꼭 끼는 구멍 Ø{K.FIT_D}, 꼬치 Ø{K.SKEWER_D}, 한쪽 여유 {PLAY:.2f}. 굴대 Ø{BOSS_D:g} 와 홈 너비 {SLOT_W:g}(한쪽 0.2)"))
    # 13 입체 겹침(여러 자세)
    def bx_(x0, x1, y0, y1, z0, z1):
        return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))

    stat = dict(
        board=bx_(-115, 115, 3, 173, -BOARD_T, 0), base=bx_(-120, 120, 0, K.BASE_TOP, -48, 48),
        받침틀=frame_solid(),
        꼬치P=sk_solid(*P, *SK_P_Z), 꼬치J=sk_solid(*POSTS[0], *SK_POST_Z), 꼬치L=sk_solid(*POSTS[1], *SK_POST_Z),
        받침꼬치=sk_solid(F[0], F[1], *SK_STUB_Z),
        고리P=ring_solid(*P, Z_RING_P[0]), 고리L=ring_solid(F[0], F[1], Z_RING_L[0]),
    )
    worst_v, where, cnt = 0.0, "", 0
    for s in (0.0, 2.5, 4.5, 6.5, S_MAX):
        for k in range(4):
            th = 60.0 * k + 17.0 + (0.0 if s == 0 else 7.0)
            lev = lever_asm(s)
            mov = dict(작은기어=pinion_asm(th) + hp_solid(th), 큰바퀴=wheel_asm(th, s), 레버=lev + lh_solid(s))
            for a, ma in mov.items():
                for b, mb in list(stat.items()) + [(kk, vv) for kk, vv in mov.items() if kk != a]:
                    if not _bb_hit(ma, mb):
                        continue
                    cnt += 1
                    v = vol(ma ^ mb)
                    if v > worst_v:
                        worst_v, where = v, f"{a}와 {b}, 큰 바퀴 {s:g} mm 물러남, 작은 기어 {th:g}도"
    rows.append(K.row("부품 겹침 0 (큰 바퀴를 0 ~ 8.5 mm 물리며 레버·작은 기어를 돌려, 꼬치·고리·손잡이·받침틀·뒤판·맞물림 포함)", worst_v < 0.5,
                      f"{cnt}쌍을 겹쳐 봤고 가장 큰 겹침 {worst_v:.3f} mm³" + (f"({where})" if worst_v >= 0.5 else "")))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    """조립 좌표: x·y 뒤판 구멍 좌표, z 는 뒤판 앞면에서 앞으로(뒤판 −6~0). 이 파일 입체가 이미 그 좌표."""
    th = TH_VIEW
    return dict(
        turn=0,
        view=dict(az=-24, el=16, zoom=1.15),
        steps=[
            dict(text="무대는 세워서 써요. 뒤판이 앞을 보고 바닥판이 아래에 깔려 있어요. 꼬치를 표대로 잘라요: 25 mm 1개, 15 mm 3개, 30 mm 1개, 35 mm 1개예요.", add=[]),
            dict(text=f"{H_P} 구멍에 25 mm 꼬치를, {H_POST[0]} 와 {H_POST[1]} 구멍에 15 mm 꼬치를 뒤에서 꽂아요. 뒤끝이 뒤판 뒷면에서 2 mm 쯤 나오게 꾹 눌러요.",
                 add=[dict(kind="skewer", len=25, at=H_P, solid=sk_solid(*P, *SK_P_Z)),
                      dict(kind="skewer", len=15, at=H_POST[0], solid=sk_solid(*POSTS[0], *SK_POST_Z)),
                      dict(kind="skewer", len=15, at=H_POST[1], solid=sk_solid(*POSTS[1], *SK_POST_Z))]),
            dict(text=f"작은 기어를 {H_P} 꼬치에 끼워요. 손잡이 팔(작은 기어 앞에 한 몸으로 달린 막대)이 앞으로 와요. 그 앞에 얇은 고리(2 mm)를 밀어 넣어요.",
                 add=[dict(kind="print", file="056-pinion.stl", solid=pinion_asm(th)),
                      dict(kind="ring", t=2, solid=ring_solid(*P, Z_RING_P[0]))]),
            dict(text="큰 바퀴를 굴대가 앞으로 오게 해서 작은 기어 왼쪽 뒤판에 대요. 이가 작은 기어의 이 사이에 들어가게 해요.",
                 add=[dict(kind="print", file="056-wheel.stl", solid=wheel_asm(th, 0.0))]),
            dict(text=f"받침틀을 {H_POST[0]}, {H_POST[1]} 꼬치에 끼워 뒤판 쪽으로 밀어요. 큰 바퀴 굴대가 받침틀의 가로 홈을 지나 앞으로 나와야 해요.",
                 add=[dict(kind="print", file="056-frame.stl", solid=frame_solid())]),
            dict(text="레버를 세운 채 휜 홈에 굴대를 끼우고, 레버 받침 구멍에 15 mm 꼬치를 앞에서 구멍 바닥에 닿을 때까지 꽂아요. 그 앞에 얇은 고리(2 mm)를 밀어 넣어요.",
                 add=[dict(kind="print", file="056-lever.stl", solid=lever_asm(0.0)),
                      dict(kind="skewer", len=15, at="레버 받침", solid=sk_solid(F[0], F[1], *SK_STUB_Z)),
                      dict(kind="ring", t=2, solid=ring_solid(F[0], F[1], Z_RING_L[0]))]),
            dict(text=f"{HP_LEN} mm 꼬치를 작은 기어 팔 끝 구멍에, {LH_LEN} mm 꼬치를 레버 막대 끝 구멍에 앞에서 꽂아 손잡이로 써요.",
                 add=[dict(kind="skewer", len=HP_LEN, at="손잡이", solid=hp_solid(th)),
                      dict(kind="skewer", len=LH_LEN, at="레버 손잡이", solid=lh_solid(0.0))]),
            dict(text="레버를 세운 채 작은 기어 손잡이를 돌려요. 큰 바퀴가 반대로 천천히 돌아요. 레버를 왼쪽으로 눕히면 큰 바퀴가 멈춰요. 작은 기어를 돌리면서 레버를 세우면 다시 물려요.", add=[]),
        ])
