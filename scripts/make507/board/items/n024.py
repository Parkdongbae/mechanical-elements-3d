# 024 평기어 (구멍판·출력만으로) — 이 모양이 같은 톱니바퀴 둘이 맞물려 서로 반대로 돌아요.
# 따라 만든 3D 모델: src/mm507/models/m024.ts, 설계표: docs/mm507-sheets/024.md
#
# 모델: 28 이 + 34 이, 모듈 0.05 × 50 = 2.5 mm, 두 축 사이 77.5 mm(피치원이 정확히 맞닿음).
# 여기서는 같은 잇수(28 : 34)를 그대로 두고, 두 축 사이를 구멍 격자 80 mm(8칸)에 정확히 맞추려고
# 모듈을 2.5 → 2.5806(= 2 × 80 ÷ 62)으로 아주 조금 키웠어요. 그래서 G8 과 O8 구멍에 꼬치를 꽂으면 피치원이 딱 맞아요.
#
# 기어 만드는 함수(뒤에 올 기어 번호들이 그대로 베껴 써요):
#   spur_outline(z, m, bl)        이 모양(인벌류트 압력각 20°, 이 두께에서 bl 만큼 깎아 백래시를 줌)
#   spur_body(z, m, bl, ...)      이 모양 + 가운데 꼬치 구멍 + 바퀴살 창(속을 비움)
#   mesh_phase(z1, z2, th1)       기어 1 이 th1 도 돌았을 때 기어 2 가 이 사이에 정확히 물리는 각(반대 방향)
#   free_arc(...)                 기어 1 을 붙잡고 기어 2 를 흔들어 보았을 때 노는 각(백래시) 재기
#
# 층(뒤판 앞면 = z 0, 앞으로 +): 기어 두께 0~8 · (작은 기어) 손잡이 팔 8~13 · 고리 13.5~15.5 / (큰 기어) 고리 8.5~10.5
#   두 기어 모두 뒤판 앞면에 바로 얹혀 돌고, 꼬치는 뒤판 구멍(K.fit_hole)에 꼭 끼워 멈춰 있어요. 기어 구멍은 도는 구멍(K.turn_hole).
#   손잡이 꼬치(35 mm)는 팔 끝 구멍(축에서 19 mm)에 앞에서 꽂아요.
import math
from functools import lru_cache

import manifold3d as mf
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 24
NAME = "평기어"
MODEL = "m024"

# ═════════════════ 3D 모델 값 ═════════════════
MODEL_M = 0.05 * K.UNIT                 # 2.5 mm
MODEL_C = 1.55 * K.UNIT                 # 두 축 사이 77.5 mm
MODEL_XY = (K.model_xy(-0.85, 1.75), K.model_xy(0.7, 1.75))   # (-42.5, 87.5), (35, 87.5)

# ═════════════════ 기어 치수 ═════════════════
Z1, Z2 = 28, 34                         # 작은(구동)·큰(피동) 기어 잇수
H1, H2 = "G8", "O8"                     # 꼬치 구멍 이름
P1, P2 = K.hole(H1), K.hole(H2)         # (-40, 90), (40, 90)
C_DIST = P2[0] - P1[0]                  # 두 축 사이 80 mm (구멍 격자 8칸)
M = 2 * C_DIST / (Z1 + Z2)              # 모듈 2.5806
RP1, RP2 = Z1 * M / 2, Z2 * M / 2       # 피치 반지름 36.13 · 43.87
RA1, RA2 = RP1 + M, RP2 + M             # 이끝 반지름
RF1, RF2 = RP1 - 1.25 * M, RP2 - 1.25 * M   # 이뿌리 반지름
BL = 0.2                                # 이 두께에서 뺀 틈(기어마다). 두 기어를 맞대면 한 방향 노는 거리 0.2 mm
STEP1, STEP2 = 360.0 / Z1, 360.0 / Z2   # 이 한 칸의 각(도)
PLAY = (K.TURN_D - K.SKEWER_D) / 2      # 꼬치와 도는 구멍 사이 한쪽 여유(0.2)

GT = 8.0                                # 기어 두께
ARM_T = 5.0                             # 손잡이 팔 두께(작은 기어 앞에 한 몸)
ARM_L, ARM_W, PAD_R = 19.0, 10.0, 5.5   # 손잡이 구멍은 축에서 19 mm(18 mm 이상)
HUB_R = 9.0                             # 가운데 허브 반지름
RIM_W = 5.0                             # 이뿌리 안쪽 테 두께
SPOKE_W = 10.0                          # 바퀴살 너비
N_SPOKE = 4

HANDLE_LEN = 35                         # 손잡이 꼬치
HANDLE_Z0 = 0.5                         # 손잡이 꼬치 뒤끝(뒤판 앞면에서 0.5 mm 앞: 뒤판 구멍에 안 걸려요)
RING_T = 2.0
Z_ARM1 = GT + ARM_T                     # 13
Z_RING1 = (Z_ARM1 + 0.5, Z_ARM1 + 0.5 + RING_T)    # 13.5~15.5 (작은 기어 고리)
Z_RING2 = (GT + 0.5, GT + 0.5 + RING_T)            # 8.5~10.5  (큰 기어 고리)
SK1_LEN, SK2_LEN = 25, 20               # 꼬치 길이: 뒤판 6 + 앞으로 내민 길이 + 뒤로 2
SK_BACK = 2.0
SK1_Z = (-K.BOARD_T - SK_BACK, SK1_LEN - K.BOARD_T - SK_BACK)   # (-8, 17)
SK2_Z = (-K.BOARD_T - SK_BACK, SK2_LEN - K.BOARD_T - SK_BACK)   # (-8, 12)
BOARD_T = K.BOARD_T
TH_VIEW = 30.0                          # 그림·조립 단계에서 작은 기어를 돌려 둔 각(도)


# ═════════════════ 기어 만드는 함수 ═════════════════
@lru_cache(None)
def spur_outline(z, m, bl=BL):
    """곧은 이 기어 바깥 윤곽(인벌류트, 압력각 20°). 0번 이의 가운데가 +x 쪽. 이 두께 = πm/2 − bl"""
    return K.gear(z, m, bl=bl)


def spur_body(z, m, bl=BL, hub_r=HUB_R, rim=RIM_W, n_spoke=N_SPOKE, spoke_w=SPOKE_W, holes=()):
    """이 모양 − 가운데 꼬치 구멍 − 바퀴살 창. 바퀴살은 0°, 90°, … 방향. holes = 더 뚫을 모양(손잡이 구멍 등)"""
    rf = m * z / 2 - 1.25 * m
    spokes = unary_union([affinity.rotate(box(0, -spoke_w / 2, rf + 2, spoke_w / 2), 360.0 * k / n_spoke, origin=(0, 0)) for k in range(n_spoke)])
    wins = Point(0, 0).buffer(rf - rim, 128).difference(Point(0, 0).buffer(hub_r, 64)).difference(spokes)
    wins = wins.buffer(-1.0, join_style=1).buffer(1.0, join_style=1)        # 창 모서리를 둥글게
    g = spur_outline(z, m, bl).difference(wins).difference(K.turn_hole())
    for h in holes:
        g = g.difference(h)
    return g


def mesh_phase(z1, z2, th1):
    """기어 1(이 0번이 +x, 기어 2 는 +x 쪽에 놓임)이 th1 도 돌았을 때 기어 2(짝수 잇수)가 이 사이에 물리는 각. 방향은 반대"""
    return 180.0 / z2 - (z1 / z2) * th1


def _gears_at(th1, dc, z1=Z1, z2=Z2, m=M, bl=BL, dth2=0.0):
    g1 = affinity.rotate(spur_outline(z1, m, bl), th1, origin=(0, 0))
    g2 = affinity.translate(affinity.rotate(spur_outline(z2, m, bl), mesh_phase(z1, z2, th1) + dth2, origin=(0, 0)), dc, 0.0)
    return g1, g2


def free_arc(th1, dc=C_DIST, z1=Z1, z2=Z2, m=M, bl=BL, eps=1e-6):
    """기어 1 을 th1 에 붙잡고 기어 2 를 앞뒤로 흔들어 닿기 전까지 돌 수 있는 각 (lo, hi)(도, 이상 위치 기준). 처음부터 겹치면 None"""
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


# ═════════════════ 손잡이 팔 ═════════════════
def arm_plan():
    """작은 기어 앞에 한 몸으로 얹는 손잡이 팔(자기 좌표, 바퀴살 위 +y 방향): 가운데 꼬치 구멍 · 끝에 손잡이 꼬치 구멍"""
    g = LineString([(0, 0), (0, ARM_L)]).buffer(ARM_W / 2, 48)
    g = unary_union([g, Point(0, ARM_L).buffer(PAD_R, 48)])
    return g.difference(K.turn_hole()).difference(K.fit_hole(0, ARM_L))


def hole_h():
    return K.fit_hole(0, ARM_L)


def gear1_plan():
    """작은 기어 평면(자기 좌표, 팔은 +y). 손잡이 구멍은 바퀴살을 끝까지 뚫어요"""
    return spur_body(Z1, M, holes=[hole_h()])


def gear2_plan():
    return spur_body(Z2, M)


def gear1_solid():
    """뽑는 자세: 기어 뒷면이 바닥(z 0), 팔이 위(8~13) — 받침 필요 없음"""
    return K.prism(gear1_plan(), 0.0, GT) + K.prism(arm_plan(), GT - 0.01, Z_ARM1)


def gear2_solid():
    return K.prism(gear2_plan(), 0.0, GT)


# ═════════════════ 조립 입체(뒤판 좌표, z = 뒤판 앞면에서 앞으로) ═════════════════
def th2_of(th1):
    return mesh_phase(Z1, Z2, th1)


def g1_asm(th1=TH_VIEW):
    return gear1_solid().rotate((0.0, 0.0, th1)).translate((P1[0], P1[1], 0.0))


def g2_asm(th1=TH_VIEW):
    return gear2_solid().rotate((0.0, 0.0, th2_of(th1))).translate((P2[0], P2[1], 0.0))


def sk_solid(x, y, z0, z1):
    return K.prism(Point(x, y).buffer(K.SKEWER_D / 2, 32), z0, z1)


def ring_solid(x, y, z0, t=RING_T):
    return K.prism(Point(x, y).buffer(K.RING_OD / 2, 48).difference(Point(x, y).buffer(K.RING_D / 2, 48)), z0, z0 + t)


def handle_pt(th1=TH_VIEW):
    a = math.radians(90.0 + th1)
    return (P1[0] + ARM_L * math.cos(a), P1[1] + ARM_L * math.sin(a))


def handle_solid(th1=TH_VIEW):
    hx, hy = handle_pt(th1)
    return sk_solid(hx, hy, HANDLE_Z0, HANDLE_Z0 + HANDLE_LEN)


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="024-gear-small.stl", label=f"작은 기어({Z1}이) + 손잡이 팔(한 몸)", count=1, make=gear1_solid,
         pose="기어 뒷면(팔 반대쪽)을 바닥에 놓고 뽑아요. 받침 필요 없음"),
    dict(file="024-gear-large.stl", label=f"큰 기어({Z2}이)", count=1, make=gear2_solid,
         pose="한쪽 면을 바닥에 놓고 납작하게 뽑아요. 받침 필요 없음"),
]
SKEWERS = [
    dict(len=SK1_LEN, count=1, use="작은 기어 축 (뒤로 2 mm, 앞에 얇은 고리)", at=[H1]),
    dict(len=SK2_LEN, count=1, use="큰 기어 축 (뒤로 2 mm, 앞에 얇은 고리)", at=[H2]),
    dict(len=HANDLE_LEN, count=1, use="손잡이(작은 기어 팔 끝 구멍에 꽂음)", at=[]),
]
RINGS = {2: 2, 4: 0}
BUY = []

GUIDE = dict(
    principle=f"톱니 모양이 같은 기어 둘이 맞물리면, 한쪽이 돌 때 이가 이 사이로 밀어 줘서 다른 쪽이 반대 방향으로 돌아요. "
              f"작은 기어는 이가 {Z1}개, 큰 기어는 {Z2}개예요. 큰 기어는 작은 기어가 한 바퀴 돌 때 {Z1}/{Z2} 바퀴(약 0.82 바퀴)만 돌아요. "
              f"그래서 작은 기어가 더 빨리 돌아요. 이 수의 비가 곧 속도의 비예요. "
              f"(말 풀이: 피치원 = 두 기어가 서로 굴러 닿는 가상의 원, 모듈 = 이의 크기를 나타내는 수, 백래시 = 이 사이의 헐거운 틈, 이끝 = 이의 맨 바깥, 이뿌리 = 이의 맨 아래, 허브 = 바퀴 가운데의 굵은 부분, 외팔 = 뒤판 밖으로 나온 꼬치의 길이.)",
    steps=[
        f"꼬치를 {SK1_LEN} mm 1개, {SK2_LEN} mm 1개, {HANDLE_LEN} mm 1개로 잘라요. 자른 끝은 사포로 다듬어요.",
        f"뒤판 뒤에서 {H1} 구멍에 {SK1_LEN} mm 꼬치를, {H2} 구멍에 {SK2_LEN} mm 꼬치를 꼭 끼워요. 꼬치 뒤끝은 뒤판 뒷면에서 2 mm 나와요.",
        f"큰 기어({Z2}이)를 {H2} 꼬치에 끼워요. 뒤판에 닿을 때까지 밀어요. 가볍게 돌아야 해요.",
        f"작은 기어({Z1}이)를 {H1} 꼬치에 끼워요. 팔이 앞으로 오게 하고, 큰 기어의 이 사이에 작은 기어의 이가 들어가게 살짝 돌려 가며 밀어요.",
        "두 꼬치 앞에 얇은 고리를 1개씩 밀어 넣어요. 기어가 빠지지 않고, 0.5 mm 쯤 헐렁해야 가볍게 돌아요.",
        f"{HANDLE_LEN} mm 꼬치를 작은 기어 팔 끝 구멍에 앞에서 꽂아요. 꼬치 뒤끝이 기어 뒷면보다 0.5 mm 앞에 오게 해요.",
        "손잡이를 잡고 작은 기어를 한 바퀴 돌려요. 큰 기어가 반대로 돌고, 한 바퀴 다 못 돌아요. 작은 기어의 이와 큰 기어의 이를 세어 봐요.",
    ],
    ask=[f"작은 기어를 한 바퀴({Z1}칸) 돌리면 큰 기어는 몇 칸 돌까요? 큰 기어가 한 바퀴 돌려면 작은 기어를 몇 바퀴 돌려야 할까요?",
         "큰 기어에 손잡이를 달아 돌리면 속도가 어떻게 달라질까요? 두 기어가 같은 방향으로 돌게 하려면 어떻게 해야 할까요?"],
    simplify=[
        f"3D 모델은 두 축 사이가 77.5 mm 예요. 구멍 격자에 맞게 80 mm(G8 과 O8, 8칸)로 늘리고, 잇수({Z1} : {Z2})는 그대로 두고 모듈(이의 크기)만 2.5 → {M:.3f} 로 키웠어요. 기어가 3% 커졌을 뿐이에요.",
        "두 축 사이를 80 mm 로 맞추려고, 기어 중심을 모델보다 2.5~5 mm 옮겨 G8·O8 구멍에 맞췄어요.",
        f"3D 모델의 기어는 속이 꽉 찬 판이에요. 출력할 때 재료와 시간이 많이 들어서 바퀴살 {N_SPOKE}개와 창을 냈어요. 이 모양은 그대로예요.",
        f"출력할 때 이 두께를 기어마다 {BL} mm 씩 얇게 깎아 이 사이에 틈(백래시)을 줬어요. 틈이 없으면 프린터 오차에 이가 끼어 안 돌아요.",
        "손으로 돌릴 손잡이 팔(작은 기어 앞에 한 몸)과 손잡이 꼬치는 모델에 없어요. 모델의 회전 화살표와 이름표 대신 손잡이로 돌려요.",
        "모델은 기어가 축에 끼어 같이 돌아요. 여기서는 꼬치가 뒤판에 꼭 끼어 멈춰 있고 기어가 그 둘레를 돌아요(기어는 꼬치에서 한쪽 0.2 mm 헐거워요). 이 틈도 백래시 계산에 넣었어요.",
    ],
    note="두 기어 모두 뒷면을 바닥에 놓고 뽑아요(받침 없음). 이가 가늘어서 채움 20% 이상, 벽 3겹 이상을 권해요. "
         "기어는 같은 프린터·같은 설정으로 뽑아야 이가 잘 맞아요. 이 사이가 너무 빡빡하면 이 옆면을 사포로 살짝 문질러요. "
         "기어와 뒤판이 맞닿는 면에 초를 문지르면 더 잘 돌아요.",
)

R_TIP = max(RA1, RA2)
SIDE_LO = -16.0


# ═════════════════ 그림 ═════════════════
def _p1(th=TH_VIEW):
    """작은 기어(이 + 창) 앞모습, 뒤판 좌표"""
    return affinity.translate(affinity.rotate(gear1_plan(), th, origin=(0, 0)), *P1)


def _p2(th=TH_VIEW):
    return affinity.translate(affinity.rotate(gear2_plan(), th2_of(th), origin=(0, 0)), *P2)


def _arm(th=TH_VIEW):
    return affinity.translate(affinity.rotate(arm_plan(), th, origin=(0, 0)), *P1)


def _handle_c(th=TH_VIEW):
    hx, hy = handle_pt(th)
    return Point(hx, hy).buffer(K.SKEWER_D / 2, 32)


def _side(f, ox, oy, sc, gear, label):
    """옆모습(위에서 본 가로 = 앞으로 z, 세로 = 위로): 축 자리를 지나는 자름면"""
    f.at(ox, oy, sc)
    small = gear == 1
    ra = SIDE_LO                                      # 아래쪽은 −16 까지만 그려요(가운데 위쪽이 잘 보이게)
    top = ARM_L + PAD_R + 8.0
    f.path(box(-BOARD_T, ra, 0, top), "#e8d3b0", "#9a7b4f", 1.2)
    f.printed(box(0, ra, GT, top), 0.9)
    if small:
        f.printed(box(GT, -ARM_W / 2, Z_ARM1, ARM_L + PAD_R), 1.0, "hp2", 1.0)
        sz = SK1_Z
        rg = Z_RING1
        f.path(box(HANDLE_Z0, ARM_L - K.SKEWER_D / 2, HANDLE_Z0 + HANDLE_LEN, ARM_L + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    else:
        sz = SK2_Z
        rg = Z_RING2
    f.path(box(sz[0], -K.SKEWER_D / 2, sz[1], K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    f.printed(box(rg[0], -K.RING_OD / 2, rg[1], K.RING_OD / 2), 1.0, sw=0.9)
    f.text(-BOARD_T / 2, ra - 4.5, "뒤판 6", "s")
    f.text(GT / 2 + 2, ra - 4.5, f"기어 {GT:g}", "s")
    f.text(rg[1] + 2.0, -K.RING_OD / 2 - 3.5, "고리 2", "s", "start")
    f.text(sz[1] + 2.0, -1.0, f"꼬치 {SK1_LEN if small else SK2_LEN} mm", "s", "start")
    if small:
        f.text(Z_ARM1 + 2.0, ARM_L + PAD_R + 1.5, f"팔 {ARM_T:g}", "s", "start")
        f.text(HANDLE_Z0 + HANDLE_LEN + 2.0, ARM_L - 1.0, f"손잡이 꼬치 {HANDLE_LEN} mm", "s", "start")
    f.text(-BOARD_T, top + 5.0, label, "t", "start")


def draw_assembly():
    f = K.Fig(1020, 1010)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습(구멍판)", "h", "start", px=True)
    sc = 4.6
    ox, oy = 480, 78 + 148 * sc
    f.at(ox, oy, sc)
    f.board(cols=("C", "T"), rows=(3, 13))
    f.printed(_p2(), 0.92)
    f.printed(_p1(), 0.92)
    f.path(Point(*P1).buffer(RP1, 128), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.path(Point(*P2).buffer(RP2, 128), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.printed(_arm(), 1.0, "hp2", 1.0)
    f.path(_handle_c(), "#c8a165", "#6b4f2a", 1.0)
    f.skewer_end(P1[0], P1[1], H1, dy=-9.5)
    f.skewer_end(P2[0], P2[1], H2, dy=-9.5)
    f.arc_arrow(P1[0], P1[1], RA1 + 4.5, 130, 200)
    f.arc_arrow(P2[0], P2[1], RA2 + 4.5, 60, -10)
    f.text(P1[0], 45.0, f"작은 기어 {Z1}이(반시계)", "t")
    f.text(P2[0] + 28, 38.0, f"큰 기어 {Z2}이(시계)", "t")
    hx, hy = handle_pt()
    f.label(hx, hy, hx + 2, hy + 24, "손잡이 꼬치", "start")
    f.dimension(P1[0], 36, P2[0], 36, f"축 사이 {C_DIST:g} mm (피치원이 맞닿아요)", (0, -6))
    base = oy - 32 * sc + 44
    f.text(20, base, "주황 빗금 = 출력 부품(작은 기어는 이 위에 한 몸인 손잡이 팔이 얹혀요), 갈색 원 = 꼬치 끝, 주황 점선 = 피치원, 파란 글자 = 꽂는 구멍 이름.", "s", "start", px=True)
    f.text(20, base + 18, f"꼬치: {H1} 에 {SK1_LEN} mm, {H2} 에 {SK2_LEN} mm, 손잡이 {HANDLE_LEN} mm. 얇은 고리 2개. 두 기어는 이 두께에서 {BL} mm 씩 깎아 틈을 줬어요.", "s", "start", px=True)
    f.text(20, base + 36, f"잇수 {Z1} : {Z2} → 작은 기어가 {Z2 / Z1:.3f} 배 빨리 돌아요(큰 기어는 {Z1 / Z2:.3f} 배). 두 기어는 서로 반대로 돌아요.", "s", "start", px=True)
    top = base + 78
    f.text(20, top, "옆모습: 축 자리를 지나는 자름면 (왼쪽이 뒤판, 숫자는 두께 mm)", "h", "start", px=True)
    sv = 4.3
    oy_s = top + 36 + sv * (ARM_L + PAD_R + 8 + 6)
    _side(f, 60 + sv * BOARD_T, oy_s, sv, 1, "작은 기어 + 팔")
    _side(f, 560 + sv * BOARD_T, oy_s, sv, 2, "큰 기어")
    f.h = oy_s + sv * (-SIDE_LO + 12)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1020, 870)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 2개와 꼬치 자르기 표", "h", "start", px=True)
    s1 = 3.0
    f.at(230, 205, s1)
    f.text(230, 62, f"① 작은 기어 + 손잡이 팔 1개 ({Z1}이)", "t", px=True)
    f.printed(gear1_plan(), 0.95)
    f.printed(arm_plan(), 1.0, "hp2", 1.0)
    f.path(Point(0, 0).buffer(RP1, 128), "none", "#c2410c", 0.6, 1.0, dash="2 2")
    f.dimension(-RA1, -RA1 - 6, RA1, -RA1 - 6, f"이끝 지름 {2 * RA1:.1f}", (0, 14))
    f.label(0, ARM_L, 24, ARM_L + 12, f"손잡이 꼬치 구멍 Ø{K.FIT_D:g}(축에서 {ARM_L:g})", "start")
    f.label(-HUB_R * 0.5, 0, -RA1 - 2, 8, f"꼬치 구멍 Ø{K.TURN_D:g}", "end")
    f.label(RF1 * 0.82, -RF1 * 0.4, RA1 + 5, -RA1 * 0.55, f"바퀴살 창(살 {SPOKE_W:g})", "start")
    f.text(230, 205 + s1 * RA1 + 62, f"기어 두께 {GT:g} + 팔 {ARM_T:g}. 모듈 {M:.3f}, 이뿌리 지름 {2 * RF1:.1f}", "s", px=True)
    f.at(745, 235, 2.6)
    f.text(745, 62, f"② 큰 기어 1개 ({Z2}이)", "t", px=True)
    f.printed(gear2_plan(), 0.95)
    f.path(Point(0, 0).buffer(RP2, 128), "none", "#c2410c", 0.6, 1.0, dash="2 2")
    f.dimension(-RA2, -RA2 - 6, RA2, -RA2 - 6, f"이끝 지름 {2 * RA2:.1f}", (0, 14))
    f.label(-HUB_R * 0.5, 0, -RA2 - 2, 12, f"꼬치 구멍 Ø{K.TURN_D:g}", "end")
    f.text(745, 235 + 2.6 * RA2 + 62, f"기어 두께 {GT:g}. 모듈 {M:.3f}, 이뿌리 지름 {2 * RF2:.1f}", "s", px=True)
    # 이 확대
    f.at(160, 700, 12.0)
    f.text(160, 548, "이 모양 확대(작은 기어 이 2개)", "t", px=True)
    g = spur_outline(Z1, M, BL)
    sect = affinity.translate(affinity.rotate(g, 0, origin=(0, 0)), -RP1, 0.0)
    f.printed(sect.intersection(box(-9, -11, 9, 11)), 0.95)
    f.polyline([(-RP1 + RP1 * math.cos(a / 400.0), RP1 * math.sin(a / 400.0)) for a in range(-100, 101)], "#c2410c", 0.8, dash="2 2")
    tip = K.CM.tip_thickness(Z1, M, s=math.pi * M / 2 - BL)
    f.text(160, 700 + 12 * 11 + 18, f"이 높이 {RA1 - RF1:.2f} mm, 이끝 두께 {tip:.2f} mm, 이 두께(피치원) {math.pi * M / 2 - BL:.2f} mm", "s", px=True)
    # 표
    x0, y0 = 450, 560
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 28 + 36 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm × {sk['count']}개" + (f"  → {', '.join(sk['at'])}" if sk["at"] else "  (팔 끝 구멍)"), "t", "start", px=True)
        f.text(x0 + 8, yy + 17, sk["use"], "s", "start", px=True)
    yy = y0 + 28 + 36 * len(SKEWERS) + 6
    f.text(x0, yy, f"멈춤 고리(공용) 얇은 것 2 mm: {RINGS[2]}개(꼬치마다 1개)", "t", "start", px=True)
    f.text(x0, yy + 22, f"두꺼운 것(4 mm) {RINGS[4]}개. 더 살 것: 없음(고무줄·끈 안 써요).", "t", "start", px=True)
    f.text(x0, yy + 44, f"모두 256 mm 출력판 안에 들어가요(가장 큰 것 지름 {2 * RA2:.0f} mm).", "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    p1, p2, arm, hc = _p1(), _p2(), _arm(), _handle_c()
    ringa = Point(*P1).buffer(K.RING_OD / 2 - 0.2, 48)
    ringb = Point(*P2).buffer(K.RING_OD / 2 - 0.2, 48)
    ax = [("뒤판", BOARD_T, "board")]
    steps = [
        dict(cap=f"{H1} 구멍에 꼬치 {SK1_LEN} mm, {H2} 구멍에 꼬치 {SK2_LEN} mm 를 뒤에서 꽂아요. 뒤끝은 뒤판 뒷면에서 2 mm 나와요.",
             sk=[H1, H2], stack=ax + [("앞으로 17 / 12", 17, "gap")], stack_title="꼬치 옆모습"),
        dict(cap=f"큰 기어({Z2}이)를 {H2} 꼬치에 끼워요. 뒤판에 닿게 밀어요.",
             new=[p2], sk_old=[H1, H2],
             stack=ax + [(f"큰 기어 {GT:g}", GT, "new")], stack_title="큰 기어 옆모습"),
        dict(cap=f"작은 기어({Z1}이)를 {H1} 꼬치에 끼워요. 큰 기어의 이 사이에 이가 들어가게 살짝 돌려 가며 밀어요.",
             new=[p1, arm], old=[p2], sk_old=[H1, H2],
             stack=ax + [(f"작은 기어 {GT:g}", GT, "new"), (f"팔 {ARM_T:g}", ARM_T, "new")], stack_title="작은 기어 옆모습"),
        dict(cap="두 꼬치 앞에 얇은 고리(2 mm)를 1개씩 끼워요. 기어와 0.5 mm 띄워요.",
             new=[ringa, ringb], old=[p1, arm, p2], sk_old=[H1, H2],
             stack=ax + [(f"기어 {GT:g}", GT, "old"), ("", 0.5, "gap"), ("고리 2", RING_T, "new")], stack_title="큰 기어 쪽 옆모습"),
        dict(cap=f"작은 기어 팔 끝 구멍에 꼬치 {HANDLE_LEN} mm 를 앞에서 꽂아 손잡이로 써요. 뒤끝은 기어 뒷면보다 0.5 mm 앞에 둬요.",
             new=[hc.buffer(0.4)], old=[p1, arm, p2, ringa, ringb], sk_old=[H1, H2],
             stack=[("기어+팔", Z_ARM1, "old"), (f"손잡이 꼬치 앞으로 {HANDLE_LEN - Z_ARM1 + HANDLE_Z0:g}", HANDLE_LEN - Z_ARM1 + HANDLE_Z0, "new")], stack_title="손잡이 꼬치 옆모습", rod=False),
        dict(cap="손잡이를 잡고 작은 기어를 돌려요. 큰 기어가 반대로, 더 천천히 돌아요.",
             old=[p1, arm, p2, ringa, ringb, hc], sk_old=[H1, H2],
             spin=[(P1[0], P1[1], RA1 + 4.5, 130, 200), (P2[0], P2[1], RA2 + 4.5, 60, -10)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("C", "T"), rows=(3, 13), turn=0, per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def vol(m):
    return float(m.volume())


def check():
    rows = []
    # 1 축 자리·축 사이 거리
    names = [K.name_of(*P1), K.name_of(*P2)]
    rows.append(K.row("축 자리가 뒤판 구멍 위", names == [H1, H2] and abs(P1[1] - P2[1]) < 1e-9, f"작은 기어 축은 {H1}, 큰 기어 축은 {H2} 구멍 위에 있어요. 두 구멍의 높이가 같아요."))
    rows.append(K.row("축 사이 거리 = 모듈 × (잇수 합) ÷ 2 = 구멍 8칸", abs(M * (Z1 + Z2) / 2 - C_DIST) < 1e-9 and abs(C_DIST - 80.0) < 1e-9 and abs(RP1 + RP2 - C_DIST) < 1e-9,
                      f"{M:.4f} × {Z1 + Z2} ÷ 2 = {M * (Z1 + Z2) / 2:.3f} mm = 피치원 반지름 {RP1:.2f} + {RP2:.2f} (3D 모델 {MODEL_C:g} mm, 모듈 {MODEL_M:g} 에서 {M / MODEL_M:.3f}배로 키웠어요)"))
    rows.append(K.row("잇수 28 : 34 가 3D 모델과 같음", (Z1, Z2) == (28, 34), f"{Z1} : {Z2}"))
    # 2 한 바퀴 맞물림
    n = Z1 * 8
    ov, gmin = 0.0, 9e9
    for i in range(n):
        th = 360.0 * (i + 0.37) / n
        g1, g2 = _gears_at(th, C_DIST)
        ov = max(ov, g1.intersection(g2).area)
        gmin = min(gmin, g1.distance(g2))
    rows.append(K.row(f"작은 기어 한 바퀴({n}곳에서 확인) 두 기어 단면이 겹치지 않고 물림", ov < 1e-6, f"겹친 넓이 최대 {ov:.6f} mm², 가장 가까운 거리 {gmin:.3f} mm"))
    # 3 백래시
    fa = [free_arc(th) for th in [STEP1 * k / 12 + 0.31 for k in range(12)]]
    ok = all(a is not None for a in fa)
    arcs = [(b - a) * math.pi / 180 * RP2 / 2 for a, b in fa if a is not None]      # 피치원에서 한 방향 노는 거리
    rows.append(K.row("백래시(피치원에서 한쪽) 0.15~0.25 mm", ok and 0.15 <= min(arcs) and max(arcs) <= 0.25, f"이 사이 틈이 {min(arcs):.3f}~{max(arcs):.3f} mm 예요(기어 이 두께를 기어마다 {BL} mm 얇게 깎았고, 이 한 칸 안 12곳에서 쟀어요)" if ok else "겹침"))
    # 4 축 둘레 헐거움까지 겹치지 않음
    worst, bl_min = 0.0, 9e9
    for dc in (C_DIST - 2 * PLAY, C_DIST + 2 * PLAY):
        for k in range(12):
            th = STEP1 * k / 12 + 0.31
            g1, g2 = _gears_at(th, dc)
            worst = max(worst, g1.intersection(g2).area)
            fr = free_arc(th, dc)
            if fr is not None:
                bl_min = min(bl_min, (fr[1] - fr[0]) * math.pi / 180 * RP2 / 2)
            else:
                bl_min = -1.0
    rows.append(K.row("꼬치 둘레 헐거움(한쪽 0.2) 때문에 축 사이가 ±0.4 mm 달라도 안 겹침", worst < 1e-6 and bl_min > 0.0,
                      f"축 사이 {C_DIST - 2 * PLAY:.1f} / {C_DIST + 2 * PLAY:.1f} mm 에서 겹침 {worst:.6f} mm², 가장 좁을 때 노는 거리 {bl_min:.3f} mm"))
    # 5 속도 비 = 잇수 비 (이 위상으로 재어 봄)
    ths = [0.4 * k for k in range(16)]
    cs = []
    for th in ths:
        fr = free_arc(th)
        cs.append(th2_of(th) + (fr[0] + fr[1]) / 2 if fr else float("nan"))
    slope = (cs[-1] - cs[0]) / (ths[-1] - ths[0])
    rows.append(K.row("속도 비 = 잇수 비 28 : 34, 방향 반대(모델 −28/34)", abs(slope + Z1 / Z2) < 0.004 and abs(RP1 / RP2 - Z1 / Z2) < 1e-9,
                      f"맞물린 채 측정: 큰 기어/작은 기어 = {slope:.4f} (잇수 비 {-Z1 / Z2:.4f}), 작은 기어가 {Z2 / Z1:.3f} 배 빨리"))
    # 6 이 모양
    tip = K.CM.tip_thickness(Z1, M, s=math.pi * M / 2 - BL)
    tip2 = K.CM.tip_thickness(Z2, M, s=math.pi * M / 2 - BL)
    rows.append(K.row("이끝 두께 1.2 mm 이상, 이뿌리 두께", min(tip, tip2) >= 1.2 and math.pi * M / 2 - BL >= 3.0,
                      f"이끝 {tip:.2f}(작은)·{tip2:.2f}(큰) mm, 피치원 이 두께 {math.pi * M / 2 - BL:.2f} mm, 이 높이 {M * 2.25:.2f} mm, 이뿌리 반지름 {RF1:.2f}/{RF2:.2f}"))
    # 7 살 두께
    g1p = gear1_plan()
    # 이를 둥근 이뿌리 원으로 바꾸어 구멍(창·꼬치 구멍)까지 거리만 잰다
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
    w1, w2 = wall_of(RF1, g1p), wall_of(RF2, gear2_plan())
    hole_wall = SPOKE_W / 2 - K.FIT_D / 2
    pad_wall = PAD_R - K.FIT_D / 2
    rows.append(K.row("살 두께 2 mm 이상(이뿌리 테·바퀴살·허브(바퀴 가운데의 굵은 부분)·손잡이 구멍 둘레)", min(w1, w2, hole_wall, pad_wall) >= K.MIN_WALL and RIM_W >= K.MIN_WALL and len(K.D.polys(arm_plan())) == 1,
                      f"작은 기어 {w1:.2f}, 큰 기어 {w2:.2f} mm, 손잡이 구멍 옆 바퀴살 {hole_wall:.2f}, 팔 끝 {pad_wall:.2f} mm"))
    # 8 손잡이
    rows.append(K.row("손잡이 꼬치 구멍이 축에서 18 mm 이상, 팔은 기어·고리보다 앞", ARM_L >= 18 and Z_RING1[0] >= Z_ARM1 + 0.3 and HANDLE_Z0 + HANDLE_LEN <= 60,
                      f"축에서 {ARM_L:g} mm, 팔은 뒤판에서 앞으로 {GT:g}~{Z_ARM1:g} mm(기어는 0~{GT:g} mm), 손잡이 꼬치 앞끝은 앞으로 {HANDLE_Z0 + HANDLE_LEN:g} mm"))
    reach = ARM_L + K.SKEWER_D / 2
    clear = C_DIST - RA2 - reach
    rows.append(K.row("손잡이 꼬치가 한 바퀴 돌아도 큰 기어에 안 닿음", clear > 5.0, f"손잡이 끝이 도는 원의 반지름은 {reach:.1f} mm, 큰 기어 이끝까지 거리는 {C_DIST - RA2:.1f} mm 라서 여유가 {clear:.1f} mm 예요"))
    # 9 뒤판 안·바닥판 위
    rows.append(K.row("기어가 뒤판 안(가로·세로)·바닥판 위", P1[0] - RA1 > K.BOARD_X[0] + 5 and P2[0] + RA2 < K.BOARD_X[1] - 5 and P2[1] + RA2 < K.BOARD_Y[1] - 5 and P2[1] - RA2 > K.BASE_TOP + 5,
                      f"두 기어는 뒤판 가장자리 안에 들어가고, 바닥판 윗면(높이 {K.BASE_TOP:g} mm)에서 {P2[1] - RA2 - K.BASE_TOP:.1f} mm 위에 있어요"))
    # 10 층·고리·꼬치
    lens_ok = all(s["len"] % 5 == 0 for s in SKEWERS)
    f1, f2 = SK1_Z[1], SK2_Z[1]
    rows.append(K.row("꼬치 길이(5 mm 단위)·고리 앞 여유·뒤판 밖으로 나온 길이(외팔)", lens_ok and f1 - Z_RING1[1] >= 1.0 and f2 - Z_RING2[1] >= 1.0 and max(f1, f2, HANDLE_Z0 + HANDLE_LEN) <= 40,
                      f"{SK1_LEN} mm 꼬치: 앞끝이 뒤판 앞으로 {f1:g} mm(고리 {Z_RING1[0]}~{Z_RING1[1]} mm 보다 {f1 - Z_RING1[1]:.1f} mm 더 나옴), {SK2_LEN} mm 꼬치: 앞끝 {f2:g} mm(고리 {Z_RING2[0]}~{Z_RING2[1]} mm 보다 {f2 - Z_RING2[1]:.1f} mm 더 나옴), 손잡이 {HANDLE_LEN} mm 꼬치 앞끝 {HANDLE_Z0 + HANDLE_LEN:g} mm"))
    gaps = {"작은 기어와 고리 사이": Z_RING1[0] - Z_ARM1, "큰 기어와 고리 사이": Z_RING2[0] - GT}
    rows.append(K.row("고리와 기어 사이 0.3 mm 이상(안 붙어 가볍게 돎)", min(gaps.values()) >= 0.3, ", ".join(f"{k} {v:.1f} mm" for k, v in gaps.items())))
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05 and abs(PLAY - 0.2) < 1e-9, f"도는 구멍 Ø{K.TURN_D}, 꼭 끼는 구멍 Ø{K.FIT_D}, 꼬치 Ø{K.SKEWER_D}, 한쪽 여유 {PLAY:.2f}"))
    # 11 입체 겹침(여러 자세, 꼬치·고리·손잡이·뒤판 포함)
    def bx(x0, x1, y0, y1, z0, z1):
        return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))
    stat = dict(
        board=bx(-115, 115, 3, 173, -BOARD_T, 0), base=bx(-120, 120, 0, K.BASE_TOP, -48, 48),
        꼬치1=sk_solid(*P1, *SK1_Z), 꼬치2=sk_solid(*P2, *SK2_Z),
        고리1=ring_solid(*P1, Z_RING1[0]), 고리2=ring_solid(*P2, Z_RING2[0]),
    )
    worst_v, where = 0.0, ""
    for k in range(10):
        th = 36.0 * k + 7.0
        mov = dict(작은기어=g1_asm(th) + handle_solid(th), 큰기어=g2_asm(th))
        for a, ma in mov.items():
            for b, mb in list(stat.items()) + [(kk, vv) for kk, vv in mov.items() if kk != a]:
                if a == "작은기어" and b == "꼬치1":
                    continue
                v = vol(ma ^ mb)
                if v > worst_v:
                    worst_v, where = v, f"{a}와 {b}, {th:g}° 돌렸을 때"
    rows.append(K.row("부품 겹침 0 (작은 기어를 10가지 각도로 돌리며, 꼬치·고리·손잡이·뒤판·맞물림 포함)", worst_v < 0.5, f"가장 큰 겹침 {worst_v:.3f} mm³" + (f"({where})" if worst_v >= 0.5 else "")))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    """조립 좌표: x·y 뒤판 구멍 좌표, z 는 뒤판 앞면에서 앞으로(뒤판 −6~0). 이 파일 입체가 이미 그 좌표."""
    th = TH_VIEW
    return dict(
        turn=0,
        view=dict(az=-24, el=16, zoom=1.15),
        steps=[
            dict(text=f"무대는 세워서 써요. 뒤판이 앞을 보고 바닥판이 아래에 깔려 있어요. 꼬치를 표대로 잘라요: {SK1_LEN} mm, {SK2_LEN} mm, {HANDLE_LEN} mm 각각 1개예요.", add=[]),
            dict(text=f"{H1} 구멍에 {SK1_LEN} mm 꼬치를, {H2} 구멍에 {SK2_LEN} mm 꼬치를 뒤에서 꽂아요. 뒤끝이 뒤판 뒷면에서 2 mm 쯤 나오게 꾹 눌러요.",
                 add=[dict(kind="skewer", len=SK1_LEN, at=H1, solid=sk_solid(*P1, *SK1_Z)),
                      dict(kind="skewer", len=SK2_LEN, at=H2, solid=sk_solid(*P2, *SK2_Z))]),
            dict(text=f"큰 기어({Z2}이)를 {H2} 꼬치에 끼워요. 뒤판에 닿을 때까지 밀어요. 가볍게 돌아야 해요.",
                 add=[dict(kind="print", file="024-gear-large.stl", solid=g2_asm(th))]),
            dict(text=f"작은 기어({Z1}이)를 {H1} 꼬치에 끼워요. 큰 기어의 이 사이에 작은 기어의 이가 들어가게 살짝 돌려 가며 밀어요. 팔이 앞으로 와요.",
                 add=[dict(kind="print", file="024-gear-small.stl", solid=g1_asm(th))]),
            dict(text="두 꼬치 앞에 얇은 고리(2 mm)를 1개씩 밀어 넣어요. 기어와 0.5 mm 띄워 기어가 가볍게 돌게 해요.",
                 add=[dict(kind="ring", t=2, solid=ring_solid(*P1, Z_RING1[0])),
                      dict(kind="ring", t=2, solid=ring_solid(*P2, Z_RING2[0]))]),
            dict(text=f"{HANDLE_LEN} mm 꼬치를 작은 기어 팔 끝 구멍에 앞에서 꽂아 손잡이로 써요. 뒤끝이 기어 뒷면보다 0.5 mm 앞에 오게 해요.",
                 add=[dict(kind="skewer", len=HANDLE_LEN, at="손잡이", solid=handle_solid(th))]),
            dict(text="손잡이를 잡고 작은 기어를 돌려요. 큰 기어가 반대로, 더 천천히 돌아요. 이를 세어 봐요.", add=[]),
        ])
