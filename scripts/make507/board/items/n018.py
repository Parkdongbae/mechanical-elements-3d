# 018 고정 둘·움직 하나 도르래 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m018.ts 를 참고.
# 줄 하나: 움직도르래 틀의 윗 고리 → 작은 고정 도르래(반 바퀴) → 움직도르래 밑(반 바퀴) → 큰 고정 도르래(반 바퀴) → 당김 추통.
# 움직도르래를 받치는 줄가닥이 3개라서 당김 추통의 무게는 짐의 3분의 1이면 되고, 대신 줄은 3배 길게 당겨진다.
# 줄가닥이 모두 똑바로 서도록(그래야 움직도르래가 옆으로 안 밀린다) 도르래 크기와 자리를 아래 식으로 정했다:
#   위 가닥 A = 작은 도르래 왼쪽, 아래 가닥 B = 작은 도르래 오른쪽, 다른 가닥 C = 큰 도르래 왼쪽
#   A = 움직도르래 가운데, B = 움직도르래 오른쪽, C = 움직도르래 왼쪽  →  RC_M = 2·RC_2,  큰 도르래 가운데 = 작은 도르래 가운데 + 10
#
# 좌표(mm): x 오른쪽 +, y 위 +, z = 뒤판 앞면에서 앞으로 잰 거리 d (뒤판 앞면 0, 뒤판은 −6~0). 이 파일의 입체는 모두 이 조립 좌표.
import math

import manifold3d as mf
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 18
NAME = "고정 둘·움직 하나 도르래"
MODEL = "m018"

DEG = math.pi / 180

# ═════════════════ 치수 ═════════════════
ROPE_D = 1.5                     # 끈 지름
GW = 1.2                         # 홈 바닥 폭(V 홈)
GROOVE = 2.4                     # 홈 깊이(≥ 2)
W = 10.0                         # 도르래 두께
Z_G = 21.0                       # 줄이 지나는 면(도르래 홈 가운데) = 뒤판 앞면에서 21 mm
N_RING4 = 4                      # 고정 도르래 뒤 4 mm 고리 수
D_PB = 4.0 * N_RING4             # 고정 도르래 뒷면 z (16) → 가운데 16 + 5 = 21 = Z_G
D_RF = D_PB + W + 0.5            # 앞 2 mm 고리 뒷면 (26.5)
SK_LEN = 35                      # 고정 도르래 꼬치 길이
SK_BACK = K.BOARD_FRONT - K.BOARD_T - K.BOARD_FRONT   # 꼬치 뒤 끝 z = −6 (뒤판 뒷면, 조립 좌표)
SK_FRONT = SK_BACK + SK_LEN      # 29


def rb_of(rc):
    """줄 가운데 반지름 rc → 홈 바닥 반지름(V 홈 양쪽 45° 에 얹힌 줄)"""
    return rc - (ROPE_D / 2 * math.sqrt(2) - GW / 2)


RC_M, RC_2 = 11.0, 5.5           # 움직도르래·작은 고정 도르래의 줄 가운데 반지름 (RC_M = 2·RC_2)
RC_1 = 26.5                      # 큰 고정 도르래
RB_M, RB_2, RB_1 = rb_of(RC_M), rb_of(RC_2), rb_of(RC_1)
RO_M, RO_2, RO_1 = RB_M + GROOVE, RB_2 + GROOVE, RB_1 + GROOVE     # 바깥 반지름(12.9 / 7.4 / 28.4)

HOLE_1, HOLE_2 = "L13", "K9"     # 큰 고정 도르래 / 작은 고정 도르래 축 구멍
X1, Y1 = K.hole(HOLE_1)          # (10, 140)
X2, Y2 = K.hole(HOLE_2)          # (0, 100)
XM = X2 - RC_2                   # 움직도르래 가운데 x = −5.5 (윗 가닥 A 가 곧게 올라가는 자리)
XF = X1 + RC_1                   # 줄이 내려오는 자리(당김 추통) x = 36.5

YM0 = 43.0                       # 움직도르래 가운데 높이(쉬는 자리: 틀 바닥이 바닥판에 닿음)
H_LIFT = 18.0                    # 짐이 올라가는 거리
YF0 = 100.0                      # 쉴 때 당김 추통 줄 구멍 높이

# 움직도르래 틀(+추통 한 몸). 좌표 = 움직도르래 가운데 기준(x, y), z 는 조립 z
Z_PL0, Z_PL1 = Z_G - 15.0, 15.5  # 틀 판 뒤·앞면 (6 ~ 15.5). 바퀴 뒷면 16 과 0.5 띄움
EYE_Y = 18.0                     # 줄 매는 구멍 높이(바퀴 가운데 위)
EYE_R = 1.5                      # 줄 구멍 Ø3 (눈물 모양)
CUP_Y0, CUP_Y1 = -35.0, -21.0    # 추통 바닥·입 높이
CUP_R_IN = 13.0                  # 추통 안 반지름(Ø26: 100원 동전 Ø24 가 눕혀 들어감)
CUP_FLOOR = 2.0
CUP_HALF = 15.0                  # 추통 반폭(x), z 는 Z_G ± 15
M_RING_Z = D_RF                  # 움직도르래 앞 고리 뒷면(26.5)
M_SK_LEN = 25
COIN_D, COIN_T, COIN_G = 24.0, 1.75, 5.42     # 100원 동전
N_COIN_M = 6                     # 움직도르래 틀(짐)에 넣는 동전
N_COIN_P = 2                     # 당김 추통에 넣는 동전(1개 더 넣으면 짐이 올라와요)
BASE_TOP = K.BASE_TOP

# 당김 추통(두레박 모양: 458 과 같은 ㅠ 손잡이, 단 짧게). 뽑는 자세: 입이 위, 바닥이 z=0
B_BOT, B_RIM = -25.5, -11.5      # 통 바닥·입(줄 구멍 기준)
B_RO_TOP, B_RO_BOT = 15.0, 14.5
B_WALL, B_FLOOR = 2.0, 2.0
BAR_Z = 2.0
HUB_R = 4.2
PAN_EYE_R = 1.5


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def rev(pts, seg=96):
    return mf.Manifold.revolve(mf.CrossSection([[tuple(p) for p in pts]]), seg)


def prism_xz(g, y0, y1):
    """평면 (x, z) 모양을 y0 ~ y1 로 민 입체"""
    return K.prism(g, 0.0, y1 - y0).rotate((90, 0, 0)).translate((0, y1, 0))


def teardrop(cx, cy, r):
    """위(+y)가 뾰족한 눈물 모양 구멍(옆으로 뚫는 구멍을 받침 없이 뽑게)"""
    k = r * math.sqrt(0.5)
    return unary_union([Point(cx, cy).buffer(r, 48), Polygon([(cx - k, cy + k), (cx, cy + r * math.sqrt(2)), (cx + k, cy + k)])])


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def cyl_z(x, y, r, z0, z1, seg=64):
    return mf.Manifold.cylinder(z1 - z0, r, r, seg).translate((x, y, z0))


# ═════════════════ 도르래(고정 둘 + 움직 하나) ═════════════════
def pulley_2d(R_O, r_hub, r_win, n_sp, sp_w, cx=0.0, cy=0.0):
    """앞모습: 바깥 원 − 바퀴살 창 − 꼬치 구멍. r_win 이 None 이면 통판"""
    disc = Point(0, 0).buffer(R_O, 128)
    if r_win:
        spokes = unary_union([affinity.rotate(box(0, -sp_w / 2, R_O + 1, sp_w / 2), 360.0 / n_sp * i + 360.0 / n_sp / 2, (0, 0)) for i in range(n_sp)])
        ring = Point(0, 0).buffer(r_win, 96).difference(Point(0, 0).buffer(r_hub, 96))
        disc = disc.difference(ring.difference(spokes))
    return affinity.translate(disc.difference(K.turn_hole()), cx, cy)


SPEC = {   # 이름: (R_O, 허브 반지름, 창 바깥 반지름, 바퀴살 수, 바퀴살 폭)
    "big": (RO_1, 7.0, RB_1 - 2.0, 6, 3.0),
    "small": (RO_2, 0, None, 0, 0),
    "wheel": (RO_M, 5.4, RB_M - 2.0, 4, 3.0),
}


def pulley_print(kind):
    """뒷면이 바닥(z = 0), 축이 z. 홈은 양쪽 45° 의 V 홈(받침 없이 뽑힘)"""
    R_O, r_hub, r_win, n_sp, sp_w = SPEC[kind]
    R_B = R_O - GROOVE
    zm = W / 2
    run = GROOVE
    m = rev([(0, 0), (R_O, 0), (R_O, zm - GW / 2 - run), (R_B, zm - GW / 2), (R_B, zm + GW / 2), (R_O, zm + GW / 2 + run), (R_O, W), (0, W)], 160)
    m = m - K.prism(Point(0, 0).buffer(K.TURN_D / 2, 64), -1, W + 1)
    if r_win:
        spokes = unary_union([affinity.rotate(box(0, -sp_w / 2, R_O + 1, sp_w / 2), 360.0 / n_sp * i + 360.0 / n_sp / 2, (0, 0)) for i in range(n_sp)])
        ring = Point(0, 0).buffer(r_win, 96).difference(Point(0, 0).buffer(r_hub, 96))
        m = m - K.prism(ring.difference(spokes), -1, W + 1)
    return m


def p_big():
    return pulley_print("big")


def p_small():
    return pulley_print("small")


def p_wheel():
    return pulley_print("wheel")


def big_asm():
    return pulley_print("big").translate((X1, Y1, D_PB))


def small_asm():
    return pulley_print("small").translate((X2, Y2, D_PB))


def wheel_asm(yM):
    return pulley_print("wheel").translate((XM, yM, Z_G - W / 2))


# ═════════════════ 움직도르래 틀 + 추통(한 몸) ═════════════════
def carrier_plate_2d():
    """틀 판(앞모습, 움직도르래 가운데 = 원점). 아래 V 홈은 45° 로 올라가 받침 없이 뽑히고, 동전이 그 밑으로 들어간다"""
    body = box(-17.5, -31.0, 17.5, 4.0)
    notch = Polygon([(-12.5, -36.0), (-12.5, -19.5), (0.0, -7.0), (12.5, -19.5), (12.5, -36.0)])
    neck = box(-4.5, 3.0, 4.5, 15.0)
    head = box(-5.0, 14.0, 5.0, EYE_Y + 4.5)
    g = unary_union([body.difference(notch), neck, head])
    return g.difference(teardrop(0.0, 0.0, K.FIT_D / 2)).difference(teardrop(0.0, EYE_Y, EYE_R))


def carrier_local():
    plate = K.prism(carrier_plate_2d(), Z_PL0, Z_PL1)
    cup = bx(-CUP_HALF, CUP_HALF, CUP_Y0, CUP_Y1, Z_G - 15.0, Z_G + 15.0)
    cav = prism_xz(Point(0, Z_G).buffer(CUP_R_IN, 96), CUP_Y0 + CUP_FLOOR, CUP_Y1 + 1.0)
    return plate + (cup - cav)


def carrier_print():
    """추통 바닥을 바닥에 놓고 세워 뽑는다(틀 판이 뒤쪽 벽처럼 선다)"""
    m = carrier_local().rotate((90, 0, 0))
    b = m.bounding_box()
    return m.translate((-b[0], -b[1], -b[2]))


def carrier_asm(yM):
    return carrier_local().translate((XM, yM, 0))


# ═════════════════ 당김 추통(두레박) ═════════════════
def bucket_print():
    """입이 위, 바닥이 z = 0. 좌표 (PX, PY, PZ) = (그룹 x, −그룹 z, 그룹 y − B_BOT). 통 위에 ㅠ 손잡이, 가로 막대 가운데에 줄 구멍"""
    top = B_RIM - B_BOT
    outer = rev([(0, 0), (B_RO_BOT, 0), (B_RO_TOP, top), (0, top)])
    cav = rev([(0, B_FLOOR), (B_RO_BOT - B_WALL, B_FLOOR), (B_RO_TOP - B_WALL, top + 0.2), (0, top + 0.2)])
    barrel = outer - cav
    pz = -B_BOT
    legs = unary_union([box(sg * (B_RO_TOP - B_WALL), top - 0.4, sg * B_RO_TOP, pz - HUB_R + 0.4) for sg in (-1, 1)])
    bar2d = unary_union([legs, box(-B_RO_TOP, pz - HUB_R, B_RO_TOP, pz + 1.0), Point(0, pz).buffer(HUB_R, 64)])
    bar2d = bar2d.difference(teardrop(0, pz, PAN_EYE_R))
    return barrel + prism_xz(bar2d, -BAR_Z, BAR_Z)


def bucket_asm(yF):
    return bucket_print().translate((0, 0, B_BOT)).rotate((-90, 0, 0)).translate((XF, yF, Z_G))


def bucket_shape():
    """당김 추통 앞모습(줄 구멍 = 원점)"""
    barrel = Polygon([(-B_RO_TOP, B_RIM), (B_RO_TOP, B_RIM), (B_RO_BOT, B_BOT), (-B_RO_BOT, B_BOT)])
    legs = [box(sg * (B_RO_TOP - B_WALL), B_RIM, sg * B_RO_TOP, -HUB_R) for sg in (-1, 1)]
    bar = unary_union([box(-B_RO_TOP, -HUB_R, B_RO_TOP, 1.0), Point(0, 0).buffer(HUB_R, 48)])
    return unary_union([barrel, bar] + legs).difference(Point(0, 0).buffer(PAN_EYE_R, 24))


# ═════════════════ 줄 ═════════════════
def _arc(cx, cy, r, a0, a1, z, n=24):
    return [(cx + r * math.cos((a0 + (a1 - a0) * i / n) * DEG), cy + r * math.sin((a0 + (a1 - a0) * i / n) * DEG), z) for i in range(n + 1)]


def rope_core(yM):
    """매듭(틀 윗 구멍 앞면) → … → 큰 도르래를 넘은 뒤 아래로 내려가기 직전. 점 (x, y, z) 와 구간 이름"""
    segs = []
    segs.append(("A", [(XM, yM + EYE_Y, Z_PL1), (XM, Y2, Z_G)]))
    segs.append(("arc2", _arc(X2, Y2, RC_2, 180, 0, Z_G)))
    segs.append(("B", [(X2 + RC_2, Y2, Z_G), (XM + RC_M, yM, Z_G)]))
    segs.append(("arcM", _arc(XM, yM, RC_M, 0, -180, Z_G)))
    segs.append(("C", [(XM - RC_M, yM, Z_G), (X1 - RC_1, Y1, Z_G)]))
    segs.append(("arc1", _arc(X1, Y1, RC_1, 180, 0, Z_G)))
    return segs


def _plen(pts):
    return sum(math.dist(a, b) for a, b in zip(pts, pts[1:]))


def rope_len_core(yM):
    return sum(_plen(p) for _, p in rope_core(yM))


L_TOTAL = rope_len_core(YM0) + (Y1 - YF0)      # 줄 길이(매듭 자리 사이)


def pan_y(yM):
    """짐 높이가 yM 일 때 당김 추통 줄 구멍 높이(줄 길이가 일정)"""
    return Y1 - (L_TOTAL - rope_len_core(yM))


def rope_pts3(yM):
    pts = []
    for _, p in rope_core(yM):
        pts += p
    pts.append((XF, pan_y(yM), Z_G))
    return pts


# ═════════════════ 링·꼬치 ═════════════════
def ring(x, y, d0, t):
    return (mf.Manifold.cylinder(t, K.RING_OD / 2, K.RING_OD / 2, 48)
            - mf.Manifold.cylinder(t + 2.0, K.RING_D / 2, K.RING_D / 2, 48).translate((0.0, 0.0, -1.0))).translate((x, y, d0))


def skewer(x, y, z0, z1):
    return mf.Manifold.cylinder(z1 - z0, K.SKEWER_D / 2, K.SKEWER_D / 2, 48).translate((x, y, z0))


def rear_rings(x, y):
    return [ring(x, y, 4.0 * i, 4.0) for i in range(N_RING4)]


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="018-pulley-big.stl", label="큰 고정 도르래(바퀴살 창)", count=1, make=p_big,
         pose="뒷면(평평한 쪽)을 바닥에 놓고 서서 뽑아요. 받침 필요 없음"),
    dict(file="018-pulley-small.stl", label="작은 고정 도르래", count=1, make=p_small,
         pose="뒷면을 바닥에 놓고 서서 뽑아요. 받침 필요 없음"),
    dict(file="018-wheel.stl", label="움직도르래 바퀴", count=1, make=p_wheel,
         pose="뒷면을 바닥에 놓고 서서 뽑아요. 받침 필요 없음"),
    dict(file="018-carrier.stl", label="움직도르래 틀 + 짐 추통(한 몸)", count=1, make=carrier_print,
         pose="추통 바닥을 바닥에 놓고 세워서 뽑아요. 틀 판 아래는 45° 로 깎여 있어 받침이 필요 없어요. 꼬치 구멍·줄 구멍은 위가 뾰족한 눈물 모양"),
    dict(file="018-pan.stl", label="당김 추통(두레박 모양)", count=1, make=bucket_print,
         pose="입이 위로 가게 바닥에 놓고 뽑아요. 손잡이 가로 막대는 다리처럼 걸쳐 뽑혀요(받침 없음)"),
]
SKEWERS = [
    dict(len=SK_LEN, count=2, use=f"큰·작은 고정 도르래 축(뒤에 4 mm 고리 {N_RING4}개, 앞에 2 mm 고리)", at=[HOLE_1, HOLE_2]),
    dict(len=M_SK_LEN, count=1, use="움직도르래 축(틀 뒤에서 끼워요. 뒤판 구멍에는 꽂지 않아요)", at=[]),
]
RINGS = {2: 3, 4: 2 * N_RING4}


def coins_total():
    return N_COIN_M + N_COIN_P + 1


BUY = [("끈(지름 1.5 mm 안팎 면실 끈. 미끄러운 나일론 끈은 피해요)", "50 cm 1줄"),
       ("추: 100원 동전(다른 동전은 무게가 달라 균형 숫자가 맞지 않아요)", f"모두 {coins_total()}개: 짐 추통에 {N_COIN_M}개, 당김 추통에 {N_COIN_P}개, 시험용 1개")]

GUIDE = dict(
    principle="끈 하나가 도르래 셋을 지나가요. 뒤판에 붙박아 돌기만 하는 것이 고정 도르래(줄 방향만 바꿔요), 줄에 매달려 짐과 함께 올라가는 것이 움직도르래예요. "
              "움직도르래를 받치는 줄가닥이 3개라서, 당김 추통은 짐 무게의 3분의 1만 있어도 짐을 버텨요. 대신 당김 추통은 짐이 올라가는 거리의 3배를 내려와요. 힘이 3배 이득이면 거리는 3배 손해예요.",
    steps=[
        f"꼬치를 {SK_LEN} mm 로 2개, {M_SK_LEN} mm 로 1개 잘라요. 자른 끝은 사포로 다듬어요.",
        f"큰 고정 도르래: {HOLE_1} 구멍에 {SK_LEN} mm 꼬치를 뒤에서 꼭 끼우고, 4 mm 고리 {N_RING4}개를 뒤판 앞면까지 밀어 넣어요. 큰 도르래를 끼우고 꼬치 끝에 2 mm 고리를 밀어 넣어요(고리와 도르래 사이 0.5 mm 띄워요).",
        f"작은 고정 도르래: {HOLE_2} 구멍에도 똑같이 해요({SK_LEN} mm 꼬치, 4 mm 고리 {N_RING4}개, 작은 도르래, 2 mm 고리).",
        f"움직도르래: 틀의 판 뒤에서 {M_SK_LEN} mm 꼬치를 꼭 끼워요. 앞으로 바퀴를 끼우고 2 mm 고리를 밀어 넣어요(바퀴와 0.5 mm 띄워요). 틀을 바닥판에 올려 두어요.",
        f"짐 추통(틀 아래 통)에 100원 동전 {N_COIN_M}개를 넣어요. 틀 판 밑으로 동전을 눕혀 밀어 넣으면 바닥에 깔려요. 당김 추통에는 동전 {N_COIN_P}개를 넣어요.",
        f"끈 50 cm 의 한쪽 끝을 틀 윗 구멍에 앞에서 뒤로 꿰어 뒤에서 매듭지어요. 끈을 작은 도르래 위로 넘겨 내리고 → 움직도르래 바퀴 밑을 지나 → 큰 도르래 위로 넘겨 내려요. "
        "당김 추통 줄 구멍에 앞에서 뒤로 꿰어 매듭지어요. 짐 추통이 바닥판에 놓인 채 줄이 팽팽하고 당김 추통 줄 구멍이 바닥판에서 약 92 mm 높이에 오게 길이를 맞춰요.",
        "당김 추통을 손으로 잡고 54 mm 내려 보세요. 짐은 18 mm 올라와요. 놓으면 동전 2개와 6개가 거의 균형을 이뤄요. 당김 추통에 동전을 1개 더 넣으면 짐이 올라와요.",
    ],
    ask=[
        "당김 추통의 동전을 3개로 하면 어떻게 될까요? 1개로 줄이면요? 짐 쪽 동전 6개와 당김 쪽 동전 2개가 거의 균형인 까닭은 무엇일까요?",
        "당김 추통을 60 mm 끌어내리면 짐은 몇 mm 올라갈까요? 힘이 3배 이득이면 거리는 어떻게 될까요?",
    ],
    simplify=[
        "3D 모델은 도르래 셋이 한 줄로 겹쳐 있어요. 여기서는 줄가닥이 서로 닿지 않고 똑바로 서도록 큰 도르래를 오른쪽 위(L13)로, 작은 도르래를 그 아래 왼쪽(K9)으로 옮겼어요. 두 고정 도르래 위치가 구멍 칸에 맞게 크기도 키웠어요(큰 도르래 지름 57 mm).",
        "3D 모델의 천장 들보 고리와 고리 이음은 없어요. 고정 도르래 둘은 뒤판에 꼬치로 달아요. 도르래 홈은 둥근 홈 대신 V 홈이에요.",
        "움직도르래 틀에 짐을 담는 통이 한 몸으로 붙어 있어요(3D 모델은 고리로 추를 매달아요). 틀의 판은 바퀴 뒤에 있고 줄은 바퀴 앞면 홈을 지나요.",
        "사람이 줄 끝을 당기는 대신 당김 추통에 동전을 넣어 같은 힘을 만들어요. 줄과 꼬치 마찰 때문에 정확히 3분의 1은 아니고 몇 g 차이가 나요. 균형 숫자는 목표 값이에요.",
        "줄은 틀 판의 윗 구멍에서 나와요. 그 자리는 도르래 홈보다 5.5 mm 뒤라서, 윗 가닥이 앞뒤 방향으로(앞쪽으로) 살짝 기울어 작은 도르래 홈으로 올라가요. 좌우로는 똑바로 서요.",
    ],
    note="도르래는 뒷면을 바닥에 놓고 서서 뽑아요. 움직도르래 틀은 추통 바닥을 바닥에 놓고 세워 뽑아요(받침 없음). 당김 추통은 입이 위로 가게 뽑아요. "
         "채움은 20% 이상, 벽은 3겹 이상으로 해요. 꼬치 구멍이 너무 꽉 끼거나 헐거우면 시험 조각으로 고른 값을 쓰세요.",
)


# ═════════════════ 그림 ═════════════════
def big_front(cx=0.0, cy=0.0):
    return pulley_2d(*SPEC["big"], cx=cx, cy=cy)


def small_front(cx=0.0, cy=0.0):
    return pulley_2d(*SPEC["small"], cx=cx, cy=cy)


def wheel_front(cx=0.0, cy=0.0):
    return pulley_2d(*SPEC["wheel"], cx=cx, cy=cy)


def carrier_front(cx=0.0, cy=0.0):
    """틀 앞모습(판 + 짐 추통 둘레)"""
    cup = box(-CUP_HALF, CUP_Y0, CUP_HALF, CUP_Y1)
    return affinity.translate(unary_union([carrier_plate_2d(), cup]), cx, cy)


def coin_stack_front(cx, cy_floor, n):
    return unary_union([box(cx - COIN_D / 2, cy_floor + i * COIN_T + 0.05, cx + COIN_D / 2, cy_floor + (i + 1) * COIN_T - 0.05) for i in range(n)])


def rope_xy(yM, n_pan=True):
    pts = [(x, y) for x, y, _ in rope_pts3(yM)]
    return pts


def draw_assembly():
    f = K.Fig(1060, 900)
    f.at(300, 832, 4.35)
    f.text(20, 26, "018 고정 둘·움직 하나 도르래 — 뒤판 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 46, "주황 빗금 = 출력 부품, 갈색 선 = 끈, 회색 = 동전, 파란 이름 = 꼬치를 꽂는 구멍. 점선 = 당겨서 짐이 올라간 모습", "s", "start", px=True)
    xa, ya, xb, yb = f.board(cols=("F", "R"))
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xa + 6, 2.4, "바닥판", "s", "start")
    yM_up = YM0 + H_LIFT
    # 위로 올라간 모습(점선)
    f.polyline(rope_xy(yM_up), "#8b5a2b", 1.2, dash="3 3")
    f.path(carrier_front(XM, yM_up), "none", "#c2410c", 1.0, 1.0, dash="3 3")
    f.path(bucket_front_at(pan_y(yM_up)), "none", "#c2410c", 1.0, 1.0, dash="3 3")
    # 부품
    f.printed(bucket_front_at(pan_y(YM0)))
    f.path(coin_stack_front(XF, pan_y(YM0) + B_BOT + B_FLOOR, N_COIN_P), "#cbd5e1", "#475569", 0.8)
    f.printed(carrier_front(XM, YM0))
    f.path(coin_stack_front(XM, YM0 + CUP_Y0 + CUP_FLOOR, N_COIN_M), "#cbd5e1", "#475569", 0.8)
    f.printed(wheel_front(XM, YM0))
    f.path(Point(XM, YM0).buffer(K.RING_OD / 2, 48), "#ffffff", "#c2410c", 1.0, 0.9)
    f.printed(small_front(X2, Y2))
    f.path(Point(X2, Y2).buffer(K.RING_OD / 2, 48), "#ffffff", "#c2410c", 1.0, 0.9)
    f.printed(big_front(X1, Y1))
    f.path(Point(X1, Y1).buffer(K.RING_OD / 2, 48), "#ffffff", "#c2410c", 1.0, 0.9)
    f.polyline(rope_xy(YM0), "#8b5a2b", 2.0)                       # 줄은 도르래 홈 위에 보이게 맨 위에
    for nm, (x, y) in ((HOLE_1, (X1, Y1)), (HOLE_2, (X2, Y2))):
        f.skewer_end(x, y, nm, dy=-7.4 if nm == HOLE_2 else -8.0)
    # 화살표·치수
    f.arc_arrow(X1, Y1, RO_1 + 3.5, 150, 30)
    f.line(XF + 19, pan_y(YM0), XF + 19, pan_y(yM_up), "arr", False, True)
    f.text(XF + 21, (pan_y(YM0) + pan_y(yM_up)) / 2 + 2.5, f"당김 {pan_y(YM0) - pan_y(yM_up):.0f} mm", "s", anchor="start")
    f.line(XM - 22, YM0, XM - 22, yM_up, "arr", False, True)
    f.text(XM - 24, (YM0 + yM_up) / 2 + 2.5, f"짐 {H_LIFT:.0f} mm", "s", anchor="end")
    # 이름표
    f.label(X1 - RO_1 * 0.7, Y1 + RO_1 * 0.7, -34, 168, "큰 고정 도르래", anchor="start")
    f.label(X2 - RO_2 * 0.7, Y2 + RO_2 * 0.7, -34, 118, "작은 고정 도르래", anchor="start")
    f.label(XM - RO_M * 0.7, YM0 + RO_M * 0.7, -42, 76, "움직도르래(틀+바퀴)", anchor="start")
    f.label(XM - 13, YM0 - 28, -42, 22, f"짐 추통(동전 {N_COIN_M}개)", anchor="start")
    f.label(XF + B_RO_TOP - 2, pan_y(YM0) + B_BOT + 6, 56, 62, f"당김 추통(동전 {N_COIN_P}개)", anchor="start")
    f.label(XF, Y1 - 14, 48, 128, "끈", anchor="start")
    # 범례
    x0 = 735
    y = 90
    for ln in ["꼬치 자르기", f"{SK_LEN} mm × 2 ({HOLE_1}, {HOLE_2})", f"{M_SK_LEN} mm × 1 (움직도르래 축, 틀 뒤에서)",
               "", "멈춤 고리", f"4 mm × {2 * N_RING4}, 2 mm × 3",
               "", "끈", "50 cm 1줄 (지름 1.5 mm 면실)",
               "", "추", f"100원 동전 × {coins_total()}",
               "", "짐을 받치는 줄가닥이 3개예요.", "당김 추통을 3 내리면", "짐은 1 올라가요."]:
        f.text(x0, y, ln, "s", "start", px=True)
        y += 18
    # 옆에서 본 고정 도르래 축 · 움직도르래 축(가로 = 앞뒤 z, 세로 = 위아래)
    f.text(735, 392, "옆에서 본 도르래 축 (왼쪽이 뒤판)", "t", "start", px=True)
    f.at(790, 540, 4.9)
    bf, bb = 0.0, -K.BOARD_T
    f.path(box(bb, -22, bf, 22), "#e8d3b0", "#9a7b4f", 1.2)
    f.path(box(SK_BACK, -2.5, SK_FRONT, 2.5), "#d9b47a", "#6b4f2a", 0.9)
    for i in range(N_RING4):
        f.printed(box(4.0 * i, -5, 4.0 * i + 4, 5), 1.0, sw=0.9)
    zm = D_PB + W / 2
    pul = box(D_PB, -RO_2 - 6, D_PB + W, RO_2 + 6)
    f.printed(pul)
    f.printed(box(D_RF, -5, D_RF + 2, 5), 1.0, sw=0.9)
    f.path(box(SK_BACK, -2.5, bf, 2.5), "#d9b47a", "#6b4f2a", 0.9)
    f.text(bf - 3, -25.5, "뒤판", "s")
    f.text(bf + 8, -9.2, f"고리 4 mm ×{N_RING4}", "s")
    f.text(zm, -RO_2 - 9.5, "고정 도르래 10", "s")
    f.text(D_RF + 6, -9.5, "고리 2", "s", "start")
    f.text(bf + 14, 7.5, f"꼬치 {SK_LEN} mm", "s")
    # 움직도르래 축(아래쪽 그림)
    f.at(790, 790, 4.9)
    f.printed(box(Z_PL0, -12, Z_PL1, 12))
    f.path(box(Z_PL0, -2.5, Z_PL0 + M_SK_LEN, 2.5), "#d9b47a", "#6b4f2a", 0.9)
    f.printed(box(Z_G - W / 2, -RO_M, Z_G + W / 2, RO_M))
    f.printed(box(M_RING_Z, -5, M_RING_Z + 2, 5), 1.0, sw=0.9)
    f.path(box(Z_PL0, -2.5, Z_PL1, 2.5), "#d9b47a", "#6b4f2a", 0.9)
    f.text((Z_PL0 + Z_PL1) / 2, -15.2, "틀 판", "s")
    f.text(Z_G, -RO_M - 3.5, "바퀴", "s")
    f.text(M_RING_Z + 6, -9.5, "고리 2", "s", "start")
    f.text(Z_PL0 + 4, 15.0, f"꼬치 {M_SK_LEN} mm", "s", "start")
    f.text(-9, 0, "뒤판 쪽", "s", anchor="end")
    return f.save("018-assembly.svg", "018 고정 둘·움직 하나 도르래 조립")


def bucket_front_at(yF):
    return affinity.translate(bucket_shape(), XF, yF)


def draw_parts():
    f = K.Fig(1060, 1010)
    f.text(20, 26, "018 고정 둘·움직 하나 도르래 — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)

    # 큰 고정 도르래
    f.at(190, 210, 3.0)
    title(190, 90, "큰 고정 도르래 앞모습")
    f.printed(big_front())
    f.path(Point(0, 0).buffer(RB_1, 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.dimension(-RO_1, -RO_1 - 5, RO_1, -RO_1 - 5, f"Ø{2 * RO_1:.1f}", off=(0, 13))
    f.label(7.5, 7.5, 18, 13, f"꼬치 구멍 Ø{K.TURN_D:g}", anchor="start")
    f.text(0, -RO_1 - 14.5, f"홈 바닥 Ø{2 * RB_1:.1f}", "s")
    # 작은 고정 도르래
    f.at(480, 210, 6.5)
    title(480, 90, "작은 고정 도르래 앞모습")
    f.printed(small_front())
    f.dimension(-RO_2, -RO_2 - 1.5, RO_2, -RO_2 - 1.5, f"Ø{2 * RO_2:.1f}", off=(0, 13))
    f.label(1.8, 1.8, 7.0, 6.2, f"꼬치 구멍 Ø{K.TURN_D:g}", anchor="start")
    # 움직도르래 바퀴
    f.at(700, 210, 5.0)
    title(700, 90, "움직도르래 바퀴 앞모습")
    f.printed(wheel_front())
    f.dimension(-RO_M, -RO_M - 3, RO_M, -RO_M - 3, f"Ø{2 * RO_M:.1f}", off=(0, 13))
    f.label(2.2, 2.2, 10, 11, f"꼬치 구멍 Ø{K.TURN_D:g}", anchor="start")
    # 도르래 옆모습(공통)
    f.at(930, 215, 6.0)
    title(930, 90, "도르래 옆모습(뒷면이 아래)")
    side = box(-RO_2, 0, RO_2, W)
    zm = W / 2
    ext = RO_2 + 0.5
    for sgn in (-1, 1):
        side = side.difference(Polygon([(sgn * RB_2, zm - GW / 2), (sgn * ext, zm - GW / 2 - (ext - RB_2)), (sgn * ext, zm + GW / 2 + (ext - RB_2)), (sgn * RB_2, zm + GW / 2)]))
    f.printed(side)
    f.dimension(RO_2 + 2, 0, RO_2 + 2, W, "10", off=(14, 4))
    f.text(0, -3, f"V 홈: 깊이 {GROOVE:g}, 입구 {GW + 2 * GROOVE:.0f}", "s")
    f.text(0, -8, "세 도르래 두께 모두 10", "s")
    # 틀 앞모습
    f.at(235, 570, 4.3)
    title(235, 365, "움직도르래 틀 + 짐 추통 앞모습")
    f.printed(carrier_front())
    f.path(coin_stack_front(0, CUP_Y0 + CUP_FLOOR, N_COIN_M), "#cbd5e1", "#475569", 0.8)
    f.path(Point(0, 0).buffer(K.FIT_D / 2, 32), "#ffffff", "#9a3412", 1.0)
    f.path(Point(0, EYE_Y).buffer(EYE_R, 24), "#ffffff", "#9a3412", 1.0)
    f.dimension(-17.5, -38.2, 17.5, -38.2, "35", off=(0, 13))
    f.dimension(21, CUP_Y0, 21, EYE_Y + 4.5, f"{EYE_Y + 4.5 - CUP_Y0:.1f}", off=(14, 4))
    f.label(0, EYE_Y, 16, EYE_Y + 6, f"줄 구멍 Ø{2 * EYE_R:g}", anchor="start")
    f.label(1.8, 0, 14, 4, f"축 구멍 Ø{K.FIT_D:g}", anchor="start")
    f.label(-14, -14, -33, -13, "45° 로 깎음", anchor="end")
    f.label(-12, CUP_Y0 + 6, -33, CUP_Y0 + 6, f"동전 {N_COIN_M}개", anchor="end")
    # 틀 옆모습(가로 = z)
    f.at(580, 570, 4.3)
    title(620, 365, "틀 옆모습(왼쪽이 뒤)")
    side = unary_union([box(Z_PL0, -31, Z_PL1, EYE_Y + 4.5), box(Z_G - 15, CUP_Y0, Z_G + 15, CUP_Y1)])
    side = side.difference(box(Z_G - CUP_R_IN, CUP_Y0 + CUP_FLOOR, Z_G + CUP_R_IN, CUP_Y1 + 1))
    f.printed(side)
    f.path(Point(0, 0).buffer(0.1, 4), "none", "none", 0)
    f.dimension(Z_PL0, 25.5, Z_PL1, 25.5, f"{Z_PL1 - Z_PL0:g}", off=(0, -6))
    f.dimension(Z_G - 15, CUP_Y0 - 3, Z_G + 15, CUP_Y0 - 3, "30", off=(0, 13))
    f.text((Z_PL0 + Z_PL1) / 2, 11, "판", "s")
    f.text(Z_G + 1, -28, "통", "s")
    # 당김 추통
    f.at(865, 610, 4.6)
    title(865, 365, "당김 추통 앞모습(1개)")
    f.printed(bucket_shape())
    f.path(coin_stack_front(0, B_BOT + B_FLOOR, N_COIN_P), "#cbd5e1", "#475569", 0.8)
    f.path(Point(0, 0).buffer(PAN_EYE_R, 24), "#ffffff", "#9a3412", 1.0)
    f.dimension(-B_RO_TOP - 4, B_BOT, -B_RO_TOP - 4, HUB_R, f"{HUB_R - B_BOT:.1f}", off=(-14, 0))
    f.dimension(-B_RO_TOP, B_BOT - 3, B_RO_TOP, B_BOT - 3, f"Ø{2 * B_RO_TOP:g}", off=(0, 13))
    f.label(0, 0, 10, 8, f"줄 구멍 Ø{2 * PAN_EYE_R:g}", anchor="start")
    f.label(B_RO_TOP, (B_RIM - HUB_R) / 2, 24, -2, "동전 넣는 틈", anchor="start")
    f.text(0, B_BOT - 14, f"안지름 위 {2 * (B_RO_TOP - B_WALL):g} · 아래 {2 * (B_RO_BOT - B_WALL):g}, 벽·바닥 2 mm", "s")
    # 표
    y = 840
    cols = [
        (40, ["꼬치 자르기 (지름 5 mm 대나무 꼬치)", f"{SK_LEN} mm × 2개  큰·작은 고정 도르래 축", f"{M_SK_LEN} mm × 1개  움직도르래 축", "자른 끝은 사포로 다듬어요", "",
              "멈춤 고리(공용)", f"4 mm × {2 * N_RING4}개 (고정 도르래마다 {N_RING4}개), 2 mm × 3개 (도르래마다 1개)"]),
        (560, ["사서 쓰는 것", "끈: 지름 1.5 mm 안팎 면실 끈 50 cm 1줄", f"추: 100원 동전 {coins_total()}개", "",
               "뽑을 부품", "큰 도르래 1, 작은 도르래 1, 바퀴 1, 틀+짐 추통 1, 당김 추통 1"]),
    ]
    for x, lines in cols:
        for i, ln in enumerate(lines):
            f.text(x, y + 20 * i, ln, "s", "start", px=True)
    return f.save("018-parts.svg", "018 고정 둘·움직 하나 도르래 부품")


def draw_steps():
    base = box(-60, 5.5, 80, BASE_TOP)
    ring_g = lambda x, y: Point(x, y).buffer(K.RING_OD / 2, 48)   # noqa: E731
    big_g, small_g = big_front(X1, Y1), small_front(X2, Y2)
    y_up = YM0 + H_LIFT
    carrier_g = carrier_front(XM, YM0)
    wheel_g = wheel_front(XM, YM0)
    coins_m = coin_stack_front(XM, YM0 + CUP_Y0 + CUP_FLOOR, N_COIN_M)
    pan_g = bucket_front_at(pan_y(YM0))
    coins_p = coin_stack_front(XF, pan_y(YM0) + B_BOT + B_FLOOR, N_COIN_P)
    rope_g = LineString(rope_xy(YM0)).buffer(0.8)
    ax = [("뒤판", K.BOARD_T, "board"), (f"고리4 ×{N_RING4}", 4.0 * N_RING4, "ring")]
    steps = [
        dict(cap=f"{HOLE_1} 에 {SK_LEN} mm 꼬치를 꽂고 4 mm 고리 {N_RING4}개를 밀어 넣어요. 큰 도르래를 끼우고 2 mm 고리로 막아요.",
             new=[big_g, ring_g(X1, Y1)], old=[base], sk=[HOLE_1],
             stack=ax + [("큰 도르래", W, "new"), ("", 0.5, "gap"), ("고리2", 2, "ring")]),
        dict(cap=f"{HOLE_2} 에도 똑같이 해요. 작은 도르래를 큰 도르래 아래 왼쪽에 달아요.",
             new=[small_g, ring_g(X2, Y2)], old=[base, big_g, ring_g(X1, Y1)], sk=[HOLE_2], sk_old=[HOLE_1],
             stack=ax + [("작은 도르래", W, "new"), ("", 0.5, "gap"), ("고리2", 2, "ring")]),
        dict(cap=f"움직도르래: 틀 뒤에서 {M_SK_LEN} mm 꼬치를 끼우고 바퀴와 2 mm 고리를 끼워요. 틀은 바닥판에 올려 둬요.",
             new=[carrier_g, wheel_g, ring_g(XM, YM0)], old=[base, big_g, small_g], sk_old=[HOLE_1, HOLE_2],
             stack=[("틀 판", Z_PL1 - Z_PL0, "new"), ("", 0.5, "gap"), ("바퀴", W, "new"), ("", 0.5, "gap"), ("고리2", 2, "ring")],
             stack_title="움직도르래 축 옆모습(왼쪽이 뒤)"),
        dict(cap=f"짐 추통에 동전 {N_COIN_M}개, 당김 추통에 동전 {N_COIN_P}개를 눕혀 넣어요.",
             new=[coins_m, coins_p, pan_g], old=[base, big_g, small_g, carrier_g, wheel_g], sk_old=[HOLE_1, HOLE_2],
             arrows=[(XM + 24, YM0 - 18, XM + 10, YM0 - 25)]),
        dict(cap="끈을 틀 윗 구멍에 매고 작은 도르래 → 움직도르래 바퀴 밑 → 큰 도르래로 걸어 당김 추통에 매요.",
             new=[rope_g], old=[base, big_g, small_g, carrier_g, wheel_g, pan_g, coins_m, coins_p], sk_old=[HOLE_1, HOLE_2]),
        dict(cap=f"당김 추통을 {pan_y(YM0) - pan_y(y_up):.0f} mm 내리면 짐이 {H_LIFT:.0f} mm 올라와요.",
             old=[base, big_g, small_g, carrier_g, wheel_g, pan_g, coins_m, coins_p, rope_g], sk_old=[HOLE_1, HOLE_2],
             arrows=[(XF + 19, pan_y(YM0) + 4, XF + 19, pan_y(YM0) - 30), (XM - 21, YM0 + 4, XM - 21, YM0 + 22)]),
    ]
    return K.step_sheet("018-steps.svg", "018 고정 둘·움직 하나 도르래 — 만드는 순서", steps,
                        cols=("G", "R"), rows=(1, 15), turn=0, per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def _fp():
    """앞모습 발자국(shapely)과 앞뒤 범위 [z0, z1] — 거리 검사용"""
    return None


def _dist_check(yM):
    """여러 부품 사이 가장 가까운 간격(앞모습 거리, 앞뒤 범위가 겹칠 때만)"""
    yF = pan_y(yM)
    items = {
        "큰 도르래": (Point(X1, Y1).buffer(RO_1, 128), D_PB, D_PB + W),
        "작은 도르래": (Point(X2, Y2).buffer(RO_2, 128), D_PB, D_PB + W),
        "작은 도르래 고리": (Point(X2, Y2).buffer(K.RING_OD / 2, 48), 0.0, D_PB),
        "큰 도르래 고리": (Point(X1, Y1).buffer(K.RING_OD / 2, 48), 0.0, D_PB),
        "틀": (carrier_front(XM, yM), Z_PL0, Z_PL1),
        "틀 통": (box(XM - CUP_HALF, yM + CUP_Y0, XM + CUP_HALF, yM + CUP_Y1), Z_G - 15, Z_G + 15),
        "바퀴": (Point(XM, yM).buffer(RO_M, 96), Z_G - W / 2, Z_G + W / 2),
        "당김 추통": (affinity.translate(bucket_shape(), XF, yF), Z_G - 15, Z_G + 15),
        "바닥판": (box(-120, 0, 120, BASE_TOP), -40, 70),
        "뒤판": (box(-115, 0, 115, 175), -6, 0),
    }
    return items


def _min_gap(items, a, b):
    ga, za0, za1 = items[a]
    gb, zb0, zb1 = items[b]
    zg = max(za0, zb0) - min(za1, zb1)          # 음수면 앞뒤가 겹침
    return ga.distance(gb) if zg < 0 else math.hypot(ga.distance(gb), zg)


_NM = {"carrier": "틀", "wheel": "바퀴", "mring": "바퀴 앞 고리", "msk": "바퀴 꼬치", "pan": "당김 추통", "big": "큰 도르래", "small": "작은 도르래",
       "sk1": "큰 도르래 꼬치", "sk2": "작은 도르래 꼬치", "ring1f": "큰 도르래 앞 고리", "ring2f": "작은 도르래 앞 고리", "board": "뒤판", "base": "바닥판",
       "A": "윗 가닥 끈", "arc2": "작은 도르래에 감긴 끈", "B": "작은 도르래와 바퀴 사이 끈", "arcM": "바퀴에 감긴 끈", "C": "바퀴와 큰 도르래 사이 끈",
       "arc1": "큰 도르래에 감긴 끈", "free": "당김 추통으로 내려가는 끈"}


def _nm(n):
    if n.startswith("ring1_"):
        return "큰 도르래 뒤 고리"
    if n.startswith("ring2_"):
        return "작은 도르래 뒤 고리"
    return _NM.get(n, n)


def check():
    rows = []
    poses = [YM0 + H_LIFT * i / 6 for i in range(7)]

    # 1. 줄가닥이 똑바로 서는가(움직도르래가 옆으로 안 밀린다)
    xs_a = XM
    xs_b = (X2 - RC_2, X2 + RC_2)
    xs_c = X1 - RC_1
    ok_v = abs(xs_a - xs_b[0]) < 1e-9 and abs((XM + RC_M) - xs_b[1]) < 1e-9 and abs((XM - RC_M) - xs_c) < 1e-9
    rows.append(K.row("줄가닥이 좌우로 기울지 않고 곧게 섬", ok_v and abs(RC_M - 2 * RC_2) < 1e-9,
                      f"틀 윗 구멍에서 올라가는 위 가닥은 작은 도르래 왼쪽 끈과 같은 세로선 위에 있고, 작은 도르래 오른쪽 끈은 바퀴 오른쪽 끈과, 큰 도르래 왼쪽 끈은 바퀴 왼쪽 끈과 같은 세로선 위에 있어요. 그래서 끈이 바퀴를 옆으로 미는 힘은 0이에요(위 가닥이 앞뒤로 살짝 기우는 것과는 별개예요)"))
    # 2. 줄 길이·이득
    y_up = YM0 + H_LIFT
    pull = pan_y(YM0) - pan_y(y_up)
    ratio = pull / H_LIFT
    cut = L_TOTAL + 2 * 50.0
    rows.append(K.row("당김 거리 : 짐 오른 거리 = 3 : 1", abs(ratio - 3.0) < 0.05 and ratio > 2.9,
                      f"짐 {H_LIFT:.0f} mm 올리면 당김 추통 {pull:.1f} mm 내려와요(당긴 거리 : 오른 거리 = {ratio:.2f} : 1). 짐을 받치는 줄가닥 3개"))
    rows.append(K.row("끈 길이", cut <= 500 and L_TOTAL > 0,
                      f"매듭 자리 사이 {L_TOTAL:.0f} mm + 매듭 여유 2×50 = {cut:.0f} mm → 50 cm 사요"))
    # 3. 홈
    deps = [RO_1 - RB_1, RO_2 - RB_2, RO_M - RB_M]
    tops = [rc + ROPE_D / 2 for rc in (RC_1, RC_2, RC_M)]
    rows.append(K.row("홈이 줄을 잡음(깊이 2 mm 이상)", min(deps) >= 2.0 - 1e-9 and all(t < ro - 0.5 for t, ro in zip(tops, (RO_1, RO_2, RO_M))),
                      f"홈 깊이 {min(deps):.1f} mm 는 2 mm 이상, 줄 윗면이 바깥 둘레보다 {min(ro - t for t, ro in zip(tops, (RO_1, RO_2, RO_M))):.2f} mm 아래, 입구 {GW + 2 * GROOVE:.1f} mm, 날 {(W - GW - 2 * GROOVE) / 2:.1f} mm"))
    # 4. 위치
    h1, h2 = K.name_of(X1, Y1), K.name_of(X2, Y2)
    rows.append(K.row("축 자리가 뒤판 구멍 위", h1 == HOLE_1 and h2 == HOLE_2 and Y1 + RO_1 <= K.BOARD_Y[1] - 1.0,
                      f"큰 도르래 축은 구멍 {HOLE_1}(도르래 위쪽 끝 높이 {Y1 + RO_1:.1f} mm 는 뒤판 윗끝 {K.BOARD_Y[1]:g} mm 보다 낮아요), 작은 도르래 축은 구멍 {HOLE_2} 에 있어요"))
    over = SK_FRONT - 0.0
    rows.append(K.row("꼬치 길이·외팔 60 mm 이내", over <= 60.0 and SK_FRONT - (D_RF + 2) >= 0.0 and M_SK_LEN >= (Z_PL1 - Z_PL0) + 0.5 + W + 0.5 + 2,
                      f"고정 도르래 {SK_LEN} mm 꼬치: 뒤판 앞으로 {over:.0f} mm(앞 고리 앞 {SK_FRONT - (D_RF + 2):.1f} mm). 움직도르래 {M_SK_LEN} mm 꼬치: 틀 판 {Z_PL1 - Z_PL0:g} mm + 바퀴 + 고리 = {(Z_PL1 - Z_PL0) + 0.5 + W + 0.5 + 2:.1f} mm 안에 들어가요"))
    # 5. 부품 겹침(여러 자세)
    stat = dict(board=bx(-115, 115, 3, 173, -6, 0), base=bx(-120, 120, 0, BASE_TOP, -40, 70))
    fixed = dict(big=big_asm(), small=small_asm(),
                 sk1=skewer(X1, Y1, SK_BACK, SK_FRONT), sk2=skewer(X2, Y2, SK_BACK, SK_FRONT),
                 ring1f=ring(X1, Y1, D_RF, 2.0), ring2f=ring(X2, Y2, D_RF, 2.0))
    for i, r_ in enumerate(rear_rings(X1, Y1)):
        fixed[f"ring1_{i}"] = r_
    for i, r_ in enumerate(rear_rings(X2, Y2)):
        fixed[f"ring2_{i}"] = r_
    fixed.update(stat)
    worst, where = 0.0, ""
    for yM in poses:
        yF = pan_y(yM)
        mov = dict(carrier=carrier_asm(yM), wheel=wheel_asm(yM), mring=ring(XM, yM, M_RING_Z, 2.0),
                   msk=skewer(XM, yM, Z_PL0, Z_PL0 + M_SK_LEN), pan=bucket_asm(yF))
        names = list(mov)
        for i, a in enumerate(names):
            ba = mov[a].bounding_box()
            for b in names[i + 1:] + list(fixed):
                mb = mov[b] if b in mov else fixed[b]
                bb = mb.bounding_box()
                if any(ba[k] >= bb[k + 3] or bb[k] >= ba[k + 3] for k in range(3)):
                    continue
                v = vol(mov[a] ^ mb)
                if v > worst:
                    worst, where = v, f"{_nm(a)}↔{_nm(b)} (짐 축 높이 {yM:.0f} mm)"
    # 정지 부품끼리도(도르래·고리·꼬치)
    fn = list(fixed)
    for i, a in enumerate(fn):
        for b in fn[i + 1:]:
            if a in stat or b in stat:
                continue                                  # 꼬치는 뒤판 구멍을 지나므로 뒤판은 따로(움직이는 부품만) 본다
            ba, bb = fixed[a].bounding_box(), fixed[b].bounding_box()
            if any(ba[k] >= bb[k + 3] or bb[k] >= ba[k + 3] for k in range(3)):
                continue
            v = vol(fixed[a] ^ fixed[b])
            if v > worst:
                worst, where = v, f"{_nm(a)}↔{_nm(b)} (움직이지 않는 부품끼리)"
    rows.append(K.row("부품 겹침 0(짐 높이 7곳에서)", worst < 0.5, f"가장 큰 겹침 {worst:.3f} mm³ {where}".rstrip()))
    # 6. 간격
    pairs = [("틀", "작은 도르래"), ("틀", "작은 도르래 고리"), ("틀 통", "당김 추통"), ("바퀴", "당김 추통"), ("틀", "당김 추통"),
             ("당김 추통", "큰 도르래"), ("당김 추통", "작은 도르래"), ("틀", "큰 도르래"), ("틀 통", "바닥판"), ("당김 추통", "바닥판"), ("틀", "뒤판"), ("틀 통", "뒤판")]
    mins = {}
    for yM in poses:
        it = _dist_check(yM)
        for a, b in pairs:
            g = _min_gap(it, a, b)
            if (a, b) not in mins or g < mins[(a, b)][0]:
                mins[(a, b)] = (g, yM)
    lim = {("틀", "작은 도르래"): 3.0, ("틀", "작은 도르래 고리"): 3.0, ("틀 통", "당김 추통"): 6.0, ("바퀴", "당김 추통"): 6.0, ("틀", "당김 추통"): 6.0,
           ("당김 추통", "큰 도르래"): 5.0, ("당김 추통", "작은 도르래"): 5.0, ("틀", "큰 도르래"): 5.0, ("틀 통", "바닥판"): 0.0,
           ("당김 추통", "바닥판"): 2.0, ("틀", "뒤판"): 5.0, ("틀 통", "뒤판"): 5.0}
    bad = [(k, v) for k, v in mins.items() if v[0] < lim[k] - 1e-9]
    tight = min(mins.items(), key=lambda kv: kv[1][0] - lim[kv[0]])
    detail = ", ".join(f"{a}-{b} {v[0]:.1f}" for (a, b), v in mins.items() if (a, b) in [("틀", "작은 도르래"), ("틀 통", "당김 추통"), ("당김 추통", "큰 도르래"), ("당김 추통", "바닥판"), ("틀", "뒤판")])
    rows.append(K.row("움직이는 동안 부품 사이 간격", not bad, f"가장 가까울 때(mm): {detail}. 틀 통은 쉴 때 바닥판 위에 놓여요"))
    # 7. 끈이 다른 부품에 안 닿음
    items0 = {}
    rope_min = (9e9, "")
    for yM in poses:
        it = _dist_check(yM)
        for nm, p in rope_core(yM) + [("free", [(XF, Y1, Z_G), (XF, pan_y(yM), Z_G)])]:
            ex = {"A": {"틀", "틀 통", "작은 도르래", "작은 도르래 고리"}, "arc2": {"작은 도르래"}, "B": {"작은 도르래", "바퀴"},
                  "arcM": {"바퀴"}, "C": {"바퀴", "큰 도르래"}, "arc1": {"큰 도르래"}, "free": {"큰 도르래", "당김 추통"}}[nm]
            if nm == "A":
                ex = {"틀", "틀 통", "작은 도르래"}
            n = max(2, int(_plen(p) / 2.0))
            for k in range(n + 1):
                # 선 위 점
                tq = k / n
                # 따라 걷기
                seg_len = [math.dist(a, b) for a, b in zip(p, p[1:])]
                tot = sum(seg_len)
                s = tq * tot
                acc = 0.0
                for (a, b), ln in zip(zip(p, p[1:]), seg_len):
                    if acc + ln >= s - 1e-9:
                        u = (s - acc) / ln if ln > 0 else 0.0
                        pt = tuple(a[i] + (b[i] - a[i]) * u for i in range(3))
                        break
                    acc += ln
                else:
                    pt = p[-1]
                for name, (g, z0, z1) in it.items():
                    if name in ex or name in ("바닥판", "뒤판"):
                        continue
                    if z1 < pt[2] - ROPE_D / 2 or z0 > pt[2] + ROPE_D / 2:
                        continue
                    d = Point(pt[0], pt[1]).distance(g) - ROPE_D / 2
                    if d < rope_min[0]:
                        rope_min = (d, f"{_nm(nm)}↔{name} (짐 축 높이 {yM:.0f} mm)")
    rows.append(K.row("끈이 다른 부품에 안 스침", rope_min[0] >= 1.0, f"끈 가장자리와 가장 가까운 부품 {rope_min[0]:.1f} mm ({rope_min[1]}). 매듭 구멍·홈에 걸치는 곳은 뺐어요"))
    # 8. 짐 추통·당김 추통 무게와 균형(실제로 재서 맞추기)
    fill = 1.24 * 0.55 / 1000.0                                    # PLA 1.24 g/cm³, 채움 20%·벽 3겹 → 꽉 찬 것의 약 55%
    m_car = vol(carrier_local()) * fill
    m_whl = vol(pulley_print("wheel")) * fill
    m_pan = vol(bucket_print()) * fill
    m_small = 0.6                                                    # 꼬치 25 mm + 고리 2 mm
    m_load = m_car + m_whl + m_small + N_COIN_M * COIN_G
    t_need = m_load / 3.0
    m_p = m_pan + N_COIN_P * COIN_G
    m_p3 = m_pan + (N_COIN_P + 1) * COIN_G
    m_p1 = m_pan + (N_COIN_P - 1) * COIN_G
    ok_bal = abs(m_p - t_need) <= 0.25 * t_need and m_p3 > t_need > m_p1
    rows.append(K.row("힘 이득 3배: 동전 숫자", ok_bal,
                      f"짐 쪽(틀 {m_car:.1f} g + 바퀴 {m_whl:.1f} g + 꼬치·고리 {m_small:.1f} g + 동전 {N_COIN_M}개 {N_COIN_M * COIN_G:.1f} g) = {m_load:.1f} g. 줄이 3가닥으로 받치니 필요한 당김 {t_need:.1f} g. "
                      f"당김 추통({m_pan:.1f} g + 동전 {N_COIN_P}개 {N_COIN_P * COIN_G:.1f} g) = {m_p:.1f} g 으로 거의 균형, 동전 {N_COIN_P + 1}개면 {m_p3:.1f} g 으로 짐이 올라오고 {N_COIN_P - 1}개면 {m_p1:.1f} g 으로 짐이 내려가요"))
    rows.append(K.row("힘·거리 곱이 같음(일의 원리)", abs(m_load * H_LIFT - t_need * pull) < 0.03 * m_load * H_LIFT,
                      f"짐 {m_load:.0f} g 을 {H_LIFT:.0f} mm 올리는 일 {m_load * H_LIFT:.0f} g·mm = 당김 {t_need:.1f} g × {pull:.0f} mm = {t_need * pull:.0f} g·mm"))
    # 9. 동전 자리
    cap_m = (CUP_Y1 - CUP_Y0 - CUP_FLOOR) / COIN_T
    cap_p = ((B_RIM - B_BOT) - B_FLOOR) / COIN_T
    coin_slip = (CUP_Y1 - 1.75) - (-7.0 - 12.5)                       # 틀 판 V 홈 아래쪽 가장자리와 동전 위 사이 (x = 12.5 쪽은 동전이 닿지 않음)
    gap_in = -HUB_R - B_RIM
    wheel_to_rim = (-RO_M) - CUP_Y1
    v_clear = (-7.0 - 10.7) - (CUP_Y1 + COIN_T)                       # 동전 가장자리(x = 10.7) 위에서 V 홈까지
    rows.append(K.row("동전 넣는 자리", 2 * CUP_R_IN >= COIN_D + 1.5 and (CUP_Y1 - CUP_Y0 - CUP_FLOOR) - N_COIN_M * COIN_T >= 1.0 and cap_p >= N_COIN_P + 2 and gap_in >= 5.0 and wheel_to_rim >= 6.0 and v_clear >= 1.0,
                      f"짐 추통 안지름 {2 * CUP_R_IN:g} mm 는 동전 Ø{COIN_D:g} mm 보다 1.5 mm 이상 커요. 깊이 {CUP_Y1 - CUP_Y0 - CUP_FLOOR:g} mm 에 동전 {int(cap_m)}개(쓰는 것 {N_COIN_M}개). 바퀴 밑과 통 입 사이 {wheel_to_rim:.0f} mm 로 앞에서 눕혀 밀어 넣어요(동전 위와 V 홈 {v_clear:.1f} mm). "
                      f"당김 추통 막대 밑 틈 {gap_in:.1f} mm, 동전 {int(cap_p)}개까지"))
    # 10. 살 두께
    pl_big = K.min_wall(unary_union([big_front()]).difference(K.turn_hole()))
    pl_whl = K.min_wall(unary_union([wheel_front()]).difference(K.turn_hole()))
    cp = carrier_plate_2d()
    pl_car = K.min_wall(cp)
    walls = dict(큰도르래_바퀴테=RB_1 - SPEC["big"][2], 큰도르래_허브=SPEC["big"][1] - K.TURN_D / 2, 큰도르래_홈날=(W - GW - 2 * GROOVE) / 2,
                 작은도르래_허브=RB_2 - K.TURN_D / 2, 바퀴_바퀴테=RB_M - SPEC["wheel"][2], 바퀴_허브=SPEC["wheel"][1] - K.TURN_D / 2,
                 틀_통벽=CUP_HALF - CUP_R_IN, 틀_통바닥=CUP_FLOOR, 틀_눈구멍둘레=5.0 - EYE_R, 틀_눈구멍위=(EYE_Y + 4.5) - (EYE_Y + EYE_R * math.sqrt(2)),
                 틀_축구멍아래=7.0 / math.sqrt(2) - K.FIT_D / 2, 당김추통_벽=B_WALL, 당김추통_바닥=B_FLOOR,
                 당김추통_구멍둘레=HUB_R - PAN_EYE_R * math.sqrt(2))
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    rows.append(K.row("살 두께 2 mm 이상", wmin >= K.MIN_WALL - 1e-9 and all(v is None or v >= 2.0 - 1e-9 for v in (pl_big, pl_whl)),
                      f"가장 얇은 곳 {wmin:.2f} mm({wname.replace(chr(95), chr(32))}). 큰 도르래 바퀴살 3 mm·창 바깥 테 2 mm, 바퀴 평면 최소 {pl_whl:.1f} mm, 큰 도르래 평면 최소 {pl_big:.1f} mm"))
    # 11. 받침 없이 뽑기
    ang = math.degrees(math.atan2(19.5 - 7.0, 12.5))
    span = 2 * (B_RO_TOP - B_WALL)
    rows.append(K.row("받침 없이 뽑음", ang >= 44.0 and span <= 30.0,
                      f"틀 판 아래 V 홈 기울기 {ang:.0f}° (45° 가까이면 받침 불필요), 당김 추통 막대 걸침 {span:.0f} mm(30 mm 이하). 도르래는 뒷면을 바닥에 놓음"))
    # 12. 매듭 자리, 구멍
    gap_back = Z_PL0 - 0.0
    rows.append(K.row("줄 매듭 자리", gap_back >= 5.0 and 2 * EYE_R >= 2.5 and 2 * PAN_EYE_R >= 2.5,
                      f"틀 구멍 Ø{2 * EYE_R:g} mm 의 매듭은 틀 판 뒤({gap_back:g} mm 틈), 당김 추통 구멍 Ø{2 * PAN_EYE_R:g} mm 의 매듭은 막대 뒤. 줄 구멍은 눈물 모양이라 매듭이 안 끼어요"))
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05, f"도는 구멍 Ø{K.TURN_D} mm, 꼭 끼는 구멍 Ø{K.FIT_D} mm, 꼬치 Ø{K.SKEWER_D} mm"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """조립 좌표(뒤판 앞면 z = 0). 이 파일의 입체가 이미 그 좌표."""
    def sk(name, z0, z1):
        x, y = K.hole(name)
        return skewer(x, y, z0, z1)

    def coin(cx, y_floor, cz, i):
        c = mf.Manifold.cylinder(COIN_T - 0.05, COIN_D / 2, COIN_D / 2, 64).rotate((-90, 0, 0))
        return c.translate((cx, y_floor + i * COIN_T + 0.025, cz))

    def rope():
        pts = rope_pts3(YM0)
        ball = lambda q: mf.Manifold.sphere(0.9, 24).translate(q)     # noqa: E731
        m = None
        # 호의 점이 많아 간격을 띄워 쓴다
        sel = [pts[0]]
        for q in pts[1:]:
            if math.dist(q, sel[-1]) >= 1.6:
                sel.append(q)
        if sel[-1] != pts[-1]:
            sel.append(pts[-1])
        for a, b in zip(sel, sel[1:]):
            cap = mf.Manifold.batch_hull([ball(a), ball(b)])
            m = cap if m is None else m + cap
        return m

    yF = pan_y(YM0)
    coins_m = [dict(kind="buy", label="100원 동전(추)", solid=coin(XM, YM0 + CUP_Y0 + CUP_FLOOR, Z_G, i)) for i in range(N_COIN_M)]
    coins_p = [dict(kind="buy", label="100원 동전(추)", solid=coin(XF, yF + B_BOT + B_FLOOR, Z_G, i)) for i in range(N_COIN_P)]
    return dict(
        turn=0,
        view=dict(az=-30, el=16, zoom=1.0),
        steps=[
            dict(text="무대를 그대로 세워 둬요. 뒤판이 똑바로 서고 바닥판이 바닥에 깔려요. 앞쪽에서 도르래를 달아요.", add=[]),
            dict(text=f"큰 고정 도르래부터 달아요. {HOLE_1} 구멍에 {SK_LEN} mm 꼬치를 뒤에서 꼭 끼우고, 두꺼운 고리(4 mm) {N_RING4}개를 뒤판 앞면까지 밀어 넣어요.",
                 add=[dict(kind="skewer", len=SK_LEN, at=HOLE_1, solid=sk(HOLE_1, SK_BACK, SK_FRONT))]
                     + [dict(kind="ring", t=4, solid=ring(X1, Y1, 4.0 * i, 4.0)) for i in range(N_RING4)]),
            dict(text="큰 도르래를 꼬치에 끼우고, 꼬치 끝에 얇은 고리(2 mm) 1개를 밀어 넣어요. 도르래와 0.5 mm 띄워 잘 돌게 해요.",
                 add=[dict(kind="print", file="018-pulley-big.stl", solid=big_asm()), dict(kind="ring", t=2, solid=ring(X1, Y1, D_RF, 2.0))]),
            dict(text=f"작은 고정 도르래를 {HOLE_2} 구멍에 똑같이 달아요. {SK_LEN} mm 꼬치, 두꺼운 고리 {N_RING4}개, 작은 도르래, 얇은 고리 1개 순서예요.",
                 add=[dict(kind="skewer", len=SK_LEN, at=HOLE_2, solid=sk(HOLE_2, SK_BACK, SK_FRONT))]
                     + [dict(kind="ring", t=4, solid=ring(X2, Y2, 4.0 * i, 4.0)) for i in range(N_RING4)]
                     + [dict(kind="print", file="018-pulley-small.stl", solid=small_asm()), dict(kind="ring", t=2, solid=ring(X2, Y2, D_RF, 2.0))]),
            dict(text=f"움직도르래를 만들어요. 틀 판 뒤에서 {M_SK_LEN} mm 꼬치를 꼭 끼우고, 앞에서 바퀴와 얇은 고리를 끼워요. 틀을 바닥판 위에 올려 둬요.",
                 add=[dict(kind="print", file="018-carrier.stl", solid=carrier_asm(YM0)),
                      dict(kind="skewer", len=M_SK_LEN, solid=skewer(XM, YM0, Z_PL0, Z_PL0 + M_SK_LEN)),
                      dict(kind="print", file="018-wheel.stl", solid=wheel_asm(YM0)),
                      dict(kind="ring", t=2, solid=ring(XM, YM0, M_RING_Z, 2.0))]),
            dict(text=f"당김 추통을 큰 도르래 오른쪽에 두고, 100원 동전을 짐 추통에 {N_COIN_M}개, 당김 추통에 {N_COIN_P}개 눕혀 넣어요. 틀 판 밑 틈으로 밀어 넣으면 바닥에 깔려요.",
                 add=[dict(kind="print", file="018-pan.stl", solid=bucket_asm(yF))] + coins_m + coins_p),
            dict(text="끈 50 cm 를 틀 윗 구멍에 매고, 작은 도르래 위 → 움직도르래 바퀴 밑 → 큰 도르래 위로 걸어 당김 추통에 매요. 줄이 팽팽하고 짐 추통은 바닥판에 놓여 있어요.",
                 add=[dict(kind="buy", label="끈(지름 1.5 mm 면실) 50 cm", solid=rope())]),
            dict(text="당김 추통을 손으로 54 mm 끌어내려 보세요. 짐은 18 mm 올라와요. 추통에 동전을 1개 더 넣으면 짐이 혼자 올라와요.", add=[]),
        ])
