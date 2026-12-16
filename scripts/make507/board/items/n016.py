# 016 스페인 바턴 (1) — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m016.ts 를 참고.
# 위 도르래 하나(제자리에 있는 고정 도르래)와 움직도르래 둘(틀에 끼워 줄에 매달림), 줄 둘.
#   걸이 줄: 왼쪽 틀 위 고리 → 위 도르래 위 → 오른쪽 틀 위 고리.
#   당김 줄: 뒤판 꼬치(천장 대신) → 왼쪽 움직도르래 밑 → 오른쪽 움직도르래 위 → 끝에 당김 두레박.
# 왼쪽 움직도르래 아래에 짐 두레박(동전)을 매단다. 당김 두레박을 4 칸 내리면 짐이 1 칸 올라간다(속도 4배, 힘은 약 1/4).
# 사서 쓰는 것: 꼬치, 가는 끈(지름 1.5 mm 안팎), 추(100원 동전).
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z = 뒤판 앞면에서 앞으로 잰 거리(앞면 = 0, 뒤판은 −6~0).
# 기구 판(줄·도르래 가운데)은 z = ZC. 틀 속에서 도르래가 돌고 줄은 틀의 두 판 사이를 지난다.
import math

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 16
NAME = "스페인 바턴 (1)"
MODEL = "m016"

# ═════════════════ 줄과 도르래(V 홈) ═════════════════
ROPE_D = 1.5                     # 줄 지름(1.0~2.0 가능)
GW = 1.2                         # 홈 바닥 폭
GROOVE = 2.0                     # 홈 깊이(날 끝에서 홈 바닥까지)
R_C = 12.0                       # 줄 가운데 반지름(도르래 셋 모두). 두 움직도르래 사이 = 2 R_C = 24 mm
R_B = R_C - ROPE_D / 2           # 홈 바닥 반지름(11.25). 줄은 홈 바닥 평면에 얹힌다
R_O = R_B + GROOVE               # 바깥 반지름(13.25: Ø26.5)
W = 10.0                         # 도르래 두께
R_HUB = 5.5
R_WIN_OUT = R_B - 2.3            # 바퀴살 창 바깥 반지름(홈 밑 살 2.3 mm)
SPOKE_W = 3.0


def rope_center(d=ROPE_D):
    """V 홈 바닥(폭 1.2 mm 평면)에 얹힌 줄 가운데 반지름. 줄이 1~2 mm 면 날개(45°)에는 닿지 않고 바닥에만 앉는다"""
    return R_B + d / 2


# ═════════════════ 움직도르래 틀(속 빈 네모 관 + 위·아래 고리 귀) ═════════════════
# 뽑는 자세 좌표 (X, Y, Z) = (조립 y, 조립 z − ZC, 조립 x + 7). 관을 세워(Z 가 높이) 뽑아 서포트가 없다.
FL = 14.0                        # 틀 길이(조립 x 방향)
HI = R_O + 0.7                   # 창 반높이(도르래가 옆으로 밀려 들어감)
BAR = 3.0                        # 위·아래 막대 두께
HF = HI + BAR                    # 틀 반높이(17.24)
ZI = W / 2 + 0.5                 # 창 반폭(앞뒤)
WALL = 3.0                       # 앞·뒤 판 두께
ZO = ZI + WALL                   # 틀 반폭(앞뒤)
LUG_H = 8.4                      # 귀 높이(막대 위로)
LUG_Z = 8.0                      # 귀 앞뒤 폭
EYE_R = 1.7                      # 귀의 줄 구멍 Ø3.4
EYE_C = 4.5                      # 막대 윗면에서 구멍 가운데까지
LH = HF + EYE_C                  # 틀 가운데에서 귀 구멍 가운데까지(21.74)
SK_BLOCK = 25                    # 틀 축 꼬치 길이
# 틀 옆 고리·꼬치: 판 바깥면 ZO 에서 고리 2 mm

# ═════════════════ 자리와 높이 ═════════════════
N_RING4 = 4                      # 위 도르래 뒤 4 mm 고리 수
Z_PB = 4.0 * N_RING4             # 위 도르래 뒷면 z (16)
ZC = Z_PB + W / 2                # 기구 판 z (21)
Z_RING2 = Z_PB + W + 0.5         # 위 도르래 앞 2 mm 고리 뒷면 (26.5)
SK_LEN = 35                      # 위 도르래 축·줄 매는 꼬치 길이
SK_Z0 = -K.BOARD_T               # 꼬치 뒤 끝 = 뒤판 뒷면 (−6)
SK_Z1 = SK_Z0 + SK_LEN           # 꼬치 앞 끝 (29)
Z_ANC_REAR = 17.0                # 줄 매는 꼬치의 뒤 2 mm 고리 뒷면

H_A = "K14"                      # 위 도르래 축
H_N = "I14"                      # 당김 줄을 매는 꼬치
XA, YA = K.hole(H_A)             # (0, 150)
XN, YN = K.hole(H_N)             # (−20, 150)
XM, XB = XA - R_C, XA + R_C      # 왼쪽·오른쪽 움직도르래 가로 자리(−12, 12)
XF = XA + 2 * R_C                # 당김 줄이 내려오는 자리(24)
YM0, YB0 = 70.0, 110.0           # 쉴 때 두 움직도르래 높이(= 6번·10번 구멍 줄)
H_MAX = 10.0                     # 짐이 오르는 높이(= 구멍 1 칸), 당기는 거리는 4 배(40)
YF0 = 78.0                       # 쉴 때 당김 두레박 줄 구멍 높이
LINK = 12.0                      # 틀 아래 귀 구멍 ~ 짐 두레박 줄 구멍(연결 끈이 보이는 길이)

# 두레박(n458 과 같은 ㅠ 손잡이 통. 동전을 6 개까지 넣게 낮춤)
B_BOT = -26.0
B_RIM = -11.5
B_RO_TOP, B_RO_BOT = 15.0, 14.5
B_WALL = 2.0
B_FLOOR = 2.0
BAR_Z = 2.0
HUB_R = 4.2
EYE_RB = 1.5
COIN_D, COIN_T, COIN_G = 24.0, 1.75, 5.42    # 100원 동전
N_LOAD = 6                       # 짐 두레박 동전
N_PULL = 2                       # 당김 두레박 동전
BASE_TOP = K.BASE_TOP
DEG = math.pi / 180
PLA_G_CM3, INFILL_F = 1.24, 0.55  # 출력물 무게 어림(n458 과 같은 가정)
MU_AX = 0.4                      # 꼬치와 도르래 구멍 사이 마찰계수(높게 잡음)
MU_ROPE = 0.25                   # 줄과 도르래 홈 마찰계수(낮게 잡음)


# ═════════════════ 도우미 ═════════════════
def rev(pts, seg=160):
    return mf.Manifold.revolve(mf.CrossSection([[tuple(p) for p in pts]]), seg)


def teardrop(cx, cy, r):
    """위(+y)가 뾰족한 눈물 모양 구멍(옆으로 뚫는 구멍을 받침 없이 뽑게)"""
    k = r * math.sqrt(0.5)
    return unary_union([Point(cx, cy).buffer(r, 48), Polygon([(cx - k, cy + k), (cx, cy + r * math.sqrt(2)), (cx + k, cy + k)])])


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def vol(m):
    return float(m.volume())


def prism_xz(g, y0, y1):
    """평면 (x, z) 모양을 y0 ~ y1 로 민 입체"""
    return K.prism(g, 0.0, y1 - y0).rotate((90, 0, 0)).translate((0, y1, 0))


def cyl(x, y, z0, z1, r):
    return mf.Manifold.cylinder(z1 - z0, r, r, 48).translate((x, y, z0))


def ring_solid(x, y, z0, t):
    """멈춤 고리(두께 t, z0 ~ z0 + t)"""
    return (mf.Manifold.cylinder(t, K.RING_OD / 2, K.RING_OD / 2, 48)
            - mf.Manifold.cylinder(t + 2.0, K.RING_D / 2, K.RING_D / 2, 48).translate((0.0, 0.0, -1.0))).translate((x, y, z0))


# ═════════════════ 도르래 ═════════════════
def pulley_print():
    """뒷면이 바닥(z = 0). 축은 z. 바퀴살 창으로 속을 비움(홈 밑 살 2.3 mm)"""
    spokes = unary_union([affinity.rotate(box(0, -SPOKE_W / 2, R_O + 1, SPOKE_W / 2), a, (0, 0)) for a in (30, 90, 150, 210, 270, 330)])
    ring = Point(0, 0).buffer(R_WIN_OUT, 96).difference(Point(0, 0).buffer(R_HUB, 96))
    wins = ring.difference(spokes)
    zm = W / 2
    run = R_O - R_B                       # 45° 홈: 입구 반폭 = GW/2 + run
    m = rev([(0, 0), (R_O, 0), (R_O, zm - GW / 2 - run), (R_B, zm - GW / 2), (R_B, zm + GW / 2), (R_O, zm + GW / 2 + run), (R_O, W), (0, W)])
    return m - K.prism(wins, -1, W + 1) - K.prism(K.turn_hole(), -1, W + 1)


def pulley_asm(x, y, rot_deg=0.0):
    return pulley_print().rotate((0, 0, rot_deg)).translate((x, y, Z_PB))


# ═════════════════ 틀 ═════════════════
def frame_print():
    """관을 세워 뽑는다: 열린 창 쪽(도르래가 밀려 들어가는 쪽)이 위. 축 구멍·줄 구멍은 눈물 모양(옆으로 뚫림)"""
    ring = box(-HF, -ZO, HF, ZO).difference(box(-HI, -ZI, HI, ZI))
    m = K.prism(ring, 0.0, FL)
    lugs = unary_union([box(HF - 0.01, -LUG_Z / 2, HF + LUG_H, LUG_Z / 2), box(-HF - LUG_H, -LUG_Z / 2, -HF + 0.01, LUG_Z / 2)])
    m = m + K.prism(lugs, 0.0, FL)
    zc = FL / 2
    m = m - prism_xz(teardrop(0.0, zc, K.FIT_D / 2), -ZO - 1, ZO + 1)                 # 축 꼬치 구멍(앞뒤 두 판을 지남)
    for sg in (-1, 1):
        m = m - prism_xz(teardrop(sg * LH, zc, EYE_R), -LUG_Z / 2 - 1, LUG_Z / 2 + 1)  # 줄 구멍
    return m


M_FRAME = np.array([[0.0, 0, 1, -FL / 2], [1.0, 0, 0, 0], [0, 1.0, 0, ZC]])        # 뽑는 자세 → 조립 자세(원점 = 틀 가운데)


def frame_asm(x, y):
    return frame_print().transform(M_FRAME).translate((x, y, 0.0))


def block_rest(x, y):
    """틀 + 축 꼬치 + 고리 둘(움직도르래의 도르래는 따로)"""
    sk = cyl(x, y, ZC - SK_BLOCK / 2, ZC + SK_BLOCK / 2, K.SKEWER_D / 2)
    return (frame_asm(x, y), sk, ring_solid(x, y, ZC - ZO - 2.0, 2.0), ring_solid(x, y, ZC + ZO, 2.0))


# ═════════════════ 두레박 ═════════════════
def bucket_print():
    top = B_RIM - B_BOT
    outer = rev([(0, 0), (B_RO_BOT, 0), (B_RO_TOP, top), (0, top)], 96)
    cav = rev([(0, B_FLOOR), (B_RO_BOT - B_WALL, B_FLOOR), (B_RO_TOP - B_WALL, top + 0.2), (0, top + 0.2)], 96)
    barrel = outer - cav
    pz = -B_BOT
    legs = unary_union([box(sg * (B_RO_TOP - B_WALL), top - 0.4, sg * B_RO_TOP, pz - HUB_R + 0.4) for sg in (-1, 1)])
    bar2d = unary_union([legs, box(-B_RO_TOP, pz - HUB_R, B_RO_TOP, pz + 1.0), Point(0, pz).buffer(HUB_R, 64)])
    bar2d = bar2d.difference(teardrop(0, pz, EYE_RB))
    return barrel + prism_xz(bar2d, -BAR_Z, BAR_Z)


def _bucket_local(m):
    return m.translate((0, 0, B_BOT)).rotate((-90, 0, 0))


def bucket_asm(x, y):
    """y = 줄 구멍 높이"""
    return _bucket_local(bucket_print()).translate((x, y, ZC))


# ═════════════════ 움직임 ═════════════════
def heights(h):
    """짐이 h 올랐을 때: 왼쪽 움직도르래 y, 오른쪽 움직도르래 y, 당김 줄 끝 y, 짐 두레박 줄 구멍 y"""
    yM, yB = YM0 + h, YB0 - h
    return yM, yB, YF0 - 4.0 * h, yM - LH - LINK


def arc(cx, cy, r, a0, a1, step=12.0):
    n = max(2, int(abs(a1 - a0) / step) + 1)
    return [(cx + r * math.cos((a0 + (a1 - a0) * i / n) * DEG), cy + r * math.sin((a0 + (a1 - a0) * i / n) * DEG)) for i in range(n + 1)]


def rope_pull(h=0.0):
    """당김 줄(2D): 뒤판 꼬치 → 왼쪽 움직도르래 밑 → 오른쪽 움직도르래 위 → 당김 두레박 줄 구멍"""
    yM, yB, yF, _ = heights(h)
    return [(XN, YN)] + arc(XM, yM, R_C, 180, 360) + arc(XB, yB, R_C, 180, 0) + [(XF, yF)]


def rope_hang(h=0.0):
    """걸이 줄(2D): 왼쪽 틀 위 귀 구멍 → 위 도르래 위 → 오른쪽 틀 위 귀 구멍"""
    yM, yB, _, _ = heights(h)
    return [(XM, yM + LH)] + arc(XA, YA, R_C, 180, 0) + [(XB, yB + LH)]


def plen(pts):
    return sum(math.dist(a, b) for a, b in zip(pts, pts[1:]))


def rot_deg(h):
    """위 도르래·왼쪽·오른쪽 움직도르래가 돌아간 각(도, 반시계 +)"""
    return -h / R_C / DEG, h / R_C / DEG, -3.0 * h / R_C / DEG


def rope_solid(pts3, r=ROPE_D / 2):
    ball = lambda q: mf.Manifold.sphere(r, 16).translate(q)
    m = None
    for a, b in zip(pts3, pts3[1:]):
        cap = mf.Manifold.batch_hull([ball(a), ball(b)])
        m = cap if m is None else m + cap
    return m


def rope3(pts, end_front=None):
    """2D 줄 → 3D(z = ZC). end_front=(+) 면 끝 점을 앞으로 내어 귀·두레박 앞으로 돌려 매는 모양"""
    p3 = [(x, y, ZC) for x, y in pts]
    return p3


# ═════════════════ 목록 ═════════════════
def pulley_p():
    return pulley_print()


def frame_p():
    return frame_print()


def bucket_p():
    return bucket_print()


PARTS = [
    dict(file="016-pulley.stl", label="도르래(같은 것 3개)", count=3, make=pulley_p, pose="뒷면(평평한 쪽)을 바닥에 놓고 서서 뽑아요. 받침 필요 없음"),
    dict(file="016-frame.stl", label="움직도르래 틀(같은 것 2개. 위아래로 튀어나온 구멍 달린 부분을 「귀」라고 해요)", count=2, make=frame_p,
         pose="네모 관을 세워서 뽑아요: 도르래가 들어가는 열린 창이 위로 가게 놓아요. 꼬치 구멍·줄 구멍은 옆으로 뚫려 눈물 모양이라 받침 필요 없음"),
    dict(file="016-bucket.stl", label="두레박(같은 것 2개: 짐용·당김용)", count=2, make=bucket_p,
         pose="입이 위로 가게 바닥에 놓고 뽑아요. 손잡이 가로 막대는 다리처럼 걸쳐 뽑혀요(받침 없음)"),
]
SKEWERS = [
    dict(len=SK_LEN, count=1, use=f"위 도르래 축(뒤에 4 mm 고리 {N_RING4}개, 앞에 2 mm 고리)", at=[H_A]),
    dict(len=SK_LEN, count=1, use="당김 줄을 매는 꼬치(앞뒤에 2 mm 고리)", at=[H_N]),
    dict(len=SK_BLOCK, count=2, use="움직도르래 틀의 축(양 끝에 2 mm 고리)", at=["틀 속"]),
]
RINGS = {2: 7, 4: N_RING4}
BUY = [("끈(지름 1.5 mm 안팎 면실 끈. 미끄러운 나일론 끈은 피해요)", "35 cm 1줄(당김 줄), 20 cm 1줄(걸이 줄), 6 cm 1줄(연결 끈)"),
       ("추: 100원 동전", f"짐 두레박 {N_LOAD}개 + 당김 두레박 {N_PULL}개 = {N_LOAD + N_PULL}개")]

GUIDE = dict(
    principle="「스페인 바턴」은 도르래 셋과 줄 둘을 이어서 힘을 줄이는, 배에서 쓰던 도르래 묶음이에요. 움직도르래는 줄에 매달려 짐과 같이 움직이는 도르래예요. 위 도르래는 제자리에 있는 고정 도르래예요. "
              "줄 둘로 이 셋을 이으면 짐을 받치는 줄 가닥이 4개가 돼요. 그래서 힘은 약 1/4만 들지만, 줄은 4배 길게 당겨야 해요. "
              "당김 두레박을 구멍 4칸(40 mm) 내리면 짐 두레박은 1칸(10 mm) 올라가요. 일의 양은 힘 × 거리라서 이득은 없어요.",
    steps=[
        f"꼬치 {SK_LEN} mm 둘, {SK_BLOCK} mm 둘을 잘라요. 자른 끝은 사포로 다듬어요.",
        f"위 도르래 축: 뒤판 뒤에서 {H_A} 구멍에 {SK_LEN} mm 꼬치를 끼워 끝을 뒤판 뒷면과 같게 해요. 4 mm 고리 {N_RING4}개를 뒤판 앞면까지 밀어 넣고, 도르래를 끼운 뒤 0.5 mm 띄워 2 mm 고리를 끼워요. "
        f"{H_N} 구멍에도 {SK_LEN} mm 꼬치를 끼우고, 뒤판에서 17 mm 자리에 2 mm 고리, 앞 끝 가까이(26.5 mm)에 2 mm 고리를 끼워요.",
        "움직도르래 둘: 틀의 열린 창으로 도르래를 밀어 넣고, 앞뒤 판의 구멍과 도르래 구멍을 맞춘 뒤 25 mm 꼬치를 끼워요. 꼬치 양 끝에 2 mm 고리를 밀어 틀 판에 붙여요. 틀 둘은 똑같아요.",
        "걸이 줄(20 cm): 한 끝을 왼쪽 틀 위 귀(틀 위로 튀어나온 구멍 달린 부분)의 구멍에 꿰어 매듭지어요. 위 도르래 홈 위로 넘겨, 다른 끝을 오른쪽 틀 위 귀 구멍에 매요. 왼쪽 틀 가운데는 K6 구멍과 같은 높이, 오른쪽 틀 가운데는 K10 구멍과 같은 높이에 맞춰요.",
        f"당김 줄(35 cm): 한 끝을 {H_N} 꼬치에 두 번 감아 매듭지어요(두 고리 사이). 줄을 내려 왼쪽 움직도르래 홈 밑으로 지나, 위로 올려 오른쪽 움직도르래 홈 위로 넘겨 아래로 내려요. 끝을 당김 두레박 손잡이 구멍에 매요. 당김 두레박 줄 구멍이 K7 구멍보다 2 mm 낮게 오도록 맞춰요.",
        f"짐 두레박은 연결 끈(6 cm)으로 왼쪽 틀 아래 귀 구멍에 달아요(두 구멍 사이 끈이 12 mm 보이게). 100원 동전을 짐 두레박에 {N_LOAD}개, 당김 두레박에 {N_PULL}개 눕혀 넣어요.",
        "당김 두레박을 아래로 구멍 4칸 천천히 내려 봐요. 짐 두레박은 1칸 올라가요. 손을 놓으면 어느 쪽이 내려가는지, 동전을 더하거나 빼 보며 알아봐요.",
    ],
    ask=[
        f"당김 두레박 동전을 {N_PULL}개에서 1개로 줄이면 짐이 올라올까요? 짐 두레박 동전은 {N_LOAD}개예요. 동전 개수와 두레박 무게를 생각해서 이유를 말해 봐요.",
        "당김 두레박이 40 mm 내려갈 때 짐은 몇 mm 올라갈까요? 줄이 4배 길어져야 한다는 걸 줄 가닥 수로 설명해 봐요.",
    ],
    simplify=[
        "3D 모델의 천장 들보와 고리는 뒤판의 꼬치 둘이 대신해요. 위 도르래는 K14 꼬치에 끼우고, 당김 줄의 위 끝은 I14 꼬치에 매요. 줄이 아주 조금(약 3도) 기울어요.",
        "도르래 지름을 20 mm 에서 27 mm 로 키웠어요(줄 홈 깊이 2 mm 를 만들고 속을 비우려고). 세 도르래 사이 간격도 그만큼 넓어져요. 짐이 오르는 높이는 모델 12.5 mm 에서 10 mm(구멍 1칸)로 줄였어요.",
        "모델의 줄 고리는 움직도르래마다 네모 관 모양 틀로 만들었어요. 도르래가 틀 속에서 꼬치를 따라 돌고, 위·아래 귀의 구멍에 끈을 매요. 오른쪽 틀의 아래 귀는 쓰지 않아요(왼쪽 틀과 같은 부품이라서).",
        "모델의 직육면체 추는 동전을 넣는 두레박이에요. 당김 줄 끝에도 같은 두레박을 달아, 손 대신 동전의 무게로도 힘을 견줘 볼 수 있어요.",
        "실제로는 꼬치와 도르래 사이 마찰 때문에 4배보다 조금 덜 이득이에요. 그래서 짐 쪽 동전 개수의 1/4보다 조금 더 많은 동전이 당김 쪽에 있어야 짐이 올라와요.",
    ],
    note="도르래는 뒷면을 바닥에 놓고 서서 뽑아요. 틀은 네모 관을 세워 뽑아요(창이 위로). 틀의 축 구멍이 꽉 끼면 꼬치로 살살 돌려 넣고, 헐거우면 시험 조각으로 값을 골라요. "
         "줄 구멍은 위가 뾰족한 눈물 모양이에요. 채움은 20% 이상, 벽은 3겹 이상으로 해요. "
         "끈은 면실이 좋아요. 미끄러운 끈은 매듭이 풀려요.",
)


# ═════════════════ 그림용 평면 모양 ═════════════════
def pulley_front(cx, cy):
    disc = Point(0, 0).buffer(R_O, 96)
    spokes = unary_union([affinity.rotate(box(0, -SPOKE_W / 2, R_O + 1, SPOKE_W / 2), a, (0, 0)) for a in (30, 90, 150, 210, 270, 330)])
    ring = Point(0, 0).buffer(R_WIN_OUT, 64).difference(Point(0, 0).buffer(R_HUB, 64))
    return affinity.translate(disc.difference(ring.difference(spokes)), cx, cy)


def frame_front(cx, cy):
    """틀 앞모습: 앞 판 + 위·아래 귀(줄 구멍 둘)"""
    body = box(-FL / 2, -HF - LUG_H, FL / 2, HF + LUG_H)
    for sg in (-1, 1):
        body = body.difference(Point(0, sg * LH).buffer(EYE_R, 24))
    return affinity.translate(body, cx, cy)


def frame_section(cx=0.0, cy=0.0):
    """틀을 가운데에서 자른 옆모습(가로 = 앞뒤 z, 세로 = y)"""
    body = unary_union([box(-ZO, -HF, ZO, HF), box(-LUG_Z / 2, -HF - LUG_H, LUG_Z / 2, HF + LUG_H)])
    body = body.difference(box(-ZI, -HI, ZI, HI))
    return affinity.translate(body, cx, cy)


def bucket_shape():
    barrel = Polygon([(-B_RO_TOP, B_RIM), (B_RO_TOP, B_RIM), (B_RO_BOT, B_BOT), (-B_RO_BOT, B_BOT)])
    legs = [box(sg * (B_RO_TOP - B_WALL), B_RIM, sg * B_RO_TOP, -HUB_R) for sg in (-1, 1)]
    bar = unary_union([box(-B_RO_TOP, -HUB_R, B_RO_TOP, 1.0), Point(0, 0).buffer(HUB_R, 48)])
    return unary_union([barrel, bar] + legs).difference(Point(0, 0).buffer(EYE_RB, 24))


def bucket_front(x, y):
    return affinity.translate(bucket_shape(), x, y)


def coins_front(x, y, n):
    y0 = y + B_BOT + B_FLOOR
    return unary_union([box(x - COIN_D / 2, y0 + i * COIN_T + 0.05, x + COIN_D / 2, y0 + (i + 1) * COIN_T - 0.05) for i in range(n)])


def ring_g(x, y):
    return Point(x, y).buffer(K.RING_OD / 2, 48)


# ═════════════════ 그림 ═════════════════
def draw_assembly():
    f = K.Fig(1020, 950)
    f.at(400, 895, 4.6)
    f.text(20, 26, "016 스페인 바턴 (1) — 뒤판 앞에서 본 모습(쉬는 자세)", "h", "start", px=True)
    f.text(20, 46, "주황 빗금 = 출력 부품, 갈색 선 = 끈, 회색 = 동전, 파란 이름 = 꼬치를 꽂는 구멍", "s", "start", px=True)
    xa, ya, xb, yb = f.board(cols=("E", "Q"))
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xa + 6, 2.4, "바닥판", "s", "start")
    yM, yB, yF, yL = heights(0.0)
    # 위 도르래·움직도르래(도르래 위에 줄, 그 위에 틀 앞 판)
    f.printed(pulley_front(XA, YA))
    f.path(Point(XA, YA).buffer(R_B, 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    for x, y in ((XM, yM), (XB, yB)):
        f.printed(pulley_front(x, y))
        f.path(Point(x, y).buffer(R_B, 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.polyline(rope_pull(0.0), "#8b5a2b", 2.0)
    f.polyline(rope_hang(0.0), "#4d7c0f", 2.0)
    f.polyline([(XM, yM - LH), (XM, yL)], "#8b5a2b", 2.0)
    f.path(ring_g(XA, YA), "#ffffff", "#c2410c", 1.0, 0.9)
    f.skewer_end(XA, YA, H_A, dy=-8.5)
    f.path(ring_g(XN, YN), "#ffffff", "#c2410c", 1.0, 0.9)
    f.skewer_end(XN, YN, H_N, dy=-8.5)
    for x, y in ((XM, yM), (XB, yB)):
        f.printed(frame_front(x, y))
        f.path(ring_g(x, y), "#ffffff", "#c2410c", 1.0, 0.9)
    f.printed(bucket_front(XM, yL))
    f.path(coins_front(XM, yL, N_LOAD), "#cbd5e1", "#475569", 0.8)
    f.printed(bucket_front(XF, yF))
    f.path(coins_front(XF, yF, N_PULL), "#cbd5e1", "#475569", 0.8)
    # 움직임
    f.arc_arrow(XA, YA, R_O + 3.5, 150, 30)
    f.line(XF + 22, yF, XF + 22, yF - 4 * H_MAX, "arr", False, True)
    f.line(XM - 22, yL, XM - 22, yL + H_MAX, "arr", False, True)
    f.text(XF + 24, yF - 2 * H_MAX + 2, "내려요", "s", "start")
    f.text(XF + 24, yF - 2 * H_MAX - 3, f"{4 * H_MAX:g} mm", "s", "start")
    f.text(XM - 24, yL + H_MAX / 2 + 5, "올라가요", "s", "end")
    f.text(XM - 24, yL + H_MAX / 2 - 0.5, f"{H_MAX:g} mm", "s", "end")
    # 이름표
    f.label(XA + R_O - 1, YA + 6, 24, 165, "위 도르래(고정)", anchor="start")
    f.label(XB + R_O - 1, yB + 8, 32, 132, "오른쪽 움직도르래", anchor="start")
    f.label(XM - R_O + 1, yM + 5, -52, 96, "왼쪽 움직도르래", anchor="end")
    f.label(XM - 0.5, YA - 14, -50, 136, "걸이 줄(초록)", anchor="end")
    f.label(XB - 1, yB + LH + 2, 30, 142, "걸이 줄", anchor="start")
    f.label(XM - 8, yL + B_BOT + 8, -50, 30, f"짐 두레박(동전 {N_LOAD}개)", anchor="end")
    f.label(XF + B_RO_TOP - 1, yF + B_BOT + 8, 44, 40, f"당김 두레박(동전 {N_PULL}개)", anchor="start")
    f.label(XN - 3, YN + 3, -62, 169, "당김 줄을 매는 꼬치", anchor="start")
    f.label((XM + XB) / 2, (yM + yB) / 2, 4, 78, "당김 줄(갈색)", anchor="start")
    # 범례
    x0 = 735
    y = 96
    for ln in ["꼬치 자르기", f"{SK_LEN} mm × 2 ({H_A}, {H_N})", f"{SK_BLOCK} mm × 2 (움직도르래 틀 축)",
               "", "고리", f"4 mm × {N_RING4}, 2 mm × 7", "",
               "끈", "35 cm(당김 줄) · 20 cm(걸이 줄)", "6 cm × 1(연결 끈)", "",
               "추", f"100원 동전 × {N_LOAD + N_PULL}", "",
               "당김 두레박을 4칸(40 mm) 내리면", "짐 두레박은 1칸(10 mm) 올라가요.", "힘은 약 1/4 만 들어요."]:
        f.text(x0, y, ln, "s", "start", px=True)
        y += 18
    # 옆에서 본 위 도르래 축
    f.text(735, 440, "옆에서 본 위 도르래 축 (왼쪽이 뒤판)", "t", "start", px=True)
    f.at(820, 570, 3.6)
    bb = -K.BOARD_T
    f.path(box(bb, -24, 0, 24), "#e8d3b0", "#9a7b4f", 1.2)
    f.path(box(SK_Z0, -2.5, SK_Z1, 2.5), "#d9b47a", "#6b4f2a", 0.9)
    for i in range(N_RING4):
        f.printed(box(4 * i, -5, 4 * i + 4, 5), 1.0, sw=0.9)
    pul = box(Z_PB, -R_O, Z_PB + W, R_O)
    for sg in (-1, 1):
        pul = pul.difference(Polygon([(ZC - GW / 2, sg * R_B), (ZC - GW / 2 - GROOVE - 0.5, sg * (R_O + 0.5)),
                                      (ZC + GW / 2 + GROOVE + 0.5, sg * (R_O + 0.5)), (ZC + GW / 2, sg * R_B)]))
    f.printed(pul)
    f.printed(box(Z_RING2, -5, Z_RING2 + 2, 5), 1.0, sw=0.9)
    f.text(bb - 2, -28, "뒤판", "s")
    f.text(8, -9.5, f"고리 ×{N_RING4}", "s")
    f.text(ZC, -17.5, "도르래", "s")
    f.text(Z_RING2 + 4, -9, "고리 2", "s", "start")
    f.text(5, 8.5, f"꼬치 {SK_LEN} mm", "s")
    return f.save("016-assembly.svg", "016 스페인 바턴 (1) 조립")


def draw_parts():
    f = K.Fig(1020, 880)
    f.text(20, 26, "016 스페인 바턴 (1) — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)

    # 도르래
    f.at(135, 235, 4.2)
    title(135, 98, "도르래 앞모습(3개)")
    f.printed(pulley_front(0, 0))
    f.path(Point(0, 0).buffer(R_B, 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.path(Point(0, 0).buffer(K.TURN_D / 2, 48), "#ffffff", "#9a3412", 1.0)
    f.dimension(-R_O, -R_O - 3, R_O, -R_O - 3, f"Ø{2 * R_O:.1f}", off=(0, 12))
    f.label(R_HUB * 0.7, -R_HUB * 0.7, 16, -22, f"꼬치 구멍 Ø{K.TURN_D:g}", anchor="start")
    # 도르래 옆
    f.at(410, 250, 4.2)
    title(410, 98, "도르래 옆모습(뒷면이 아래)")
    side = box(-R_O, 0, R_O, W)
    zm = W / 2
    ext = R_O + 0.5
    run = ext - R_B
    for sgn in (-1, 1):
        side = side.difference(Polygon([(sgn * R_B, zm - GW / 2), (sgn * ext, zm - GW / 2 - run), (sgn * ext, zm + GW / 2 + run), (sgn * R_B, zm + GW / 2)]))
    f.printed(side)
    f.dimension(-R_O, -3, R_O, -3, f"Ø{2 * R_O:.1f}", off=(0, 12))
    f.dimension(R_O + 3, 0, R_O + 3, W, f"{W:g}", off=(14, 4))
    f.text(0, -12.5, f"홈 바닥 Ø{2 * R_B:.1f}, 홈 깊이 {GROOVE:g}, 날 {(W - GW - 2 * GROOVE) / 2:.1f} mm", "s")
    # 틀 앞모습
    f.at(690, 275, 4.2)
    title(690, 98, "틀 앞모습(2개)")
    f.printed(frame_front(0, 0))
    f.path(Point(0, 0).buffer(K.FIT_D / 2, 32), "#ffffff", "#9a3412", 1.0)
    f.dimension(-FL / 2, -HF - LUG_H - 3, FL / 2, -HF - LUG_H - 3, f"{FL:g}", off=(0, 12))
    f.dimension(FL / 2 + 3, -HF - LUG_H, FL / 2 + 3, HF + LUG_H, f"{2 * (HF + LUG_H):.1f}", off=(16, 4))
    f.label(0, LH, 12, LH + 6, f"줄 구멍 Ø{2 * EYE_R:.1f}", anchor="start")
    f.label(1.5, -1.5, 13, -8, f"꼬치 구멍 Ø{K.FIT_D:g}", anchor="start")
    # 틀 옆 단면
    f.at(920, 275, 4.2)
    title(930, 98, "틀을 자른 옆모습")
    f.printed(frame_section())
    f.path(box(-ZO, -K.FIT_D / 2, ZO, K.FIT_D / 2), "none", "#9a3412", 0.9, 1.0, dash="2 2")
    for sg in (-1, 1):
        f.path(box(-LUG_Z / 2, sg * LH - EYE_R, LUG_Z / 2, sg * LH + EYE_R), "none", "#9a3412", 0.9, 1.0, dash="2 2")
    f.dimension(-ZO, -HF - LUG_H - 3, ZO, -HF - LUG_H - 3, f"{2 * ZO:g}", off=(0, 12))
    f.dimension(ZO + 3, -HF, ZO + 3, HF, f"창 {2 * HI:.1f}", off=(24, 4))
    f.text(0, 0, "창", "s")
    f.text(-ZO - 1.2, HI + 1.5, "판 3", "s", "end")
    f.text(0, -HF - LUG_H - 11, "점선 = 옆으로 뚫린 구멍", "s")
    # 두레박
    f.at(190, 700, 4.4)
    title(190, 535, "두레박 앞모습(2개 뽑아요)")
    f.printed(bucket_shape())
    f.path(coins_front(0, 0, N_LOAD), "#cbd5e1", "#475569", 0.8)
    f.path(Point(0, 0).buffer(EYE_RB, 24), "#ffffff", "#9a3412", 1.0)
    f.dimension(-B_RO_TOP, B_BOT - 3, B_RO_TOP, B_BOT - 3, f"Ø{2 * B_RO_TOP:g}", off=(0, 12))
    f.dimension(B_RO_TOP + 3, B_BOT, B_RO_TOP + 3, HUB_R, f"{HUB_R - B_BOT:.1f}", off=(16, 4))
    f.label(0, 0, 12, 12, "줄 구멍 Ø3", anchor="start")
    f.label(-4, B_BOT + B_FLOOR + 2.5, -18, -20, f"동전 {N_LOAD}개까지", anchor="end")
    f.text(0, B_BOT - 14, f"안지름 위 {2 * (B_RO_TOP - B_WALL):g} · 아래 {2 * (B_RO_BOT - B_WALL):g}, 벽·바닥 2 mm", "s")
    # 표(두레박 오른쪽 빈 자리)
    cols = [
        (330, 560, ["꼬치 자르기 (지름 5 mm 대나무 꼬치)",
                    f"{SK_LEN} mm × 2개  위 도르래 축({H_A}), 당김 줄 꼬치({H_N})",
                    f"{SK_BLOCK} mm × 2개  움직도르래 틀의 축", "자른 끝은 사포로 다듬어요", "",
                    "멈춤 고리(공용)", f"4 mm × {N_RING4}개, 2 mm × 7개"]),
        (330, 700, ["도르래 끼우는 법", "틀의 열린 창으로 도르래를 옆에서 밀어 넣어요.",
                    "꼬치를 앞 판 → 도르래 → 뒤 판 순서로 끼우고,", "양 끝에 2 mm 고리를 밀어 넣어요."]),
        (700, 560, ["사서 쓰는 것", "끈: 지름 1.5 mm 안팎 면실 끈", "  35 cm 1줄, 20 cm 1줄, 6 cm 1줄", f"추: 100원 동전 {N_LOAD + N_PULL}개", "",
                    "뽑을 부품", "도르래 3, 틀 2, 두레박 2"]),
    ]
    for x, y, lines in cols:
        for i, ln in enumerate(lines):
            f.text(x, y + 18 * i, ln, "s", "start", px=True)
    return f.save("016-parts.svg", "016 스페인 바턴 (1) 부품")


def draw_steps():
    base = box(-67, 5.5, 67, BASE_TOP)
    yM, yB, yF, yL = heights(0.0)
    pA = pulley_front(XA, YA)
    pM, pB = pulley_front(XM, yM), pulley_front(XB, yB)
    fM, fB = frame_front(XM, yM), frame_front(XB, yB)
    rA, rN = ring_g(XA, YA), ring_g(XN, YN)
    rM, rB = ring_g(XM, yM), ring_g(XB, yB)
    bL, bE = bucket_front(XM, yL), bucket_front(XF, yF)
    cL, cE = coins_front(XM, yL, N_LOAD), coins_front(XF, yF, N_PULL)
    ropeY = LineString(rope_hang(0.0)).buffer(0.8)
    ropeX = LineString(rope_pull(0.0)).buffer(0.8)
    link = LineString([(XM, yM - LH), (XM, yL)]).buffer(0.8)
    stA = [("뒤판", K.BOARD_T, "board"), (f"고리4 ×{N_RING4}", 4.0 * N_RING4, "ring")]
    blocks = [pM, fM, rM, pB, fB, rB]
    steps = [
        dict(cap="무대를 똑바로 세워요. 위쪽에 도르래를, 가운데에 움직도르래 둘을, 아래에 두레박 둘을 만들어요.", new=[], old=[base]),
        dict(cap=f"{H_A} 구멍에 {SK_LEN} mm 꼬치를 꽂고 4 mm 고리 {N_RING4}개를 뒤판 앞면까지 밀어 넣어요.",
             new=[rA], old=[base], sk=[H_A], stack=stA),
        dict(cap="도르래를 끼우고 0.5 mm 띄워 2 mm 고리를 끼워요.", new=[pA, rA], old=[base], sk_old=[H_A],
             stack=stA + [("도르래", W, "new"), ("", 0.5, "gap"), ("고리2", 2, "ring")]),
        dict(cap=f"{H_N} 구멍에 {SK_LEN} mm 꼬치를 꽂고, 뒤에서 17 mm 자리와 앞 끝에 2 mm 고리를 끼워요.",
             new=[rN], old=[base, pA, rA], sk=[H_N], sk_old=[H_A],
             stack=[("뒤판", K.BOARD_T, "board"), ("", 17.0, "gap"), ("고리2", 2, "ring"), ("매는 자리", 7.5, "gap"), ("고리2", 2, "ring")]),
        dict(cap="왼쪽 움직도르래: 틀 창에 도르래를 밀어 넣고 25 mm 꼬치와 2 mm 고리 둘로 끼워요.",
             new=[pM, fM, rM], old=[base, pA, rA, rN], sk_old=[H_A, H_N],
             stack=[("고리2", 2, "ring"), ("판 3", WALL, "new"), ("도르래", W + 1, "new"), ("판 3", WALL, "new"), ("고리2", 2, "ring")], rod=True,
             stack_title="틀 축 꼬치 옆모습(25 mm)"),
        dict(cap="오른쪽 움직도르래도 똑같이 만들어요. 끈을 걸 때까지 손으로 잡아요.",
             new=[pB, fB, rB], old=[base, pA, rA, rN, pM, fM, rM], sk_old=[H_A, H_N],
             stack=[("고리2", 2, "ring"), ("판 3", WALL, "new"), ("도르래", W + 1, "new"), ("판 3", WALL, "new"), ("고리2", 2, "ring")], rod=True,
             stack_title="틀 축 꼬치 옆모습(25 mm)"),
        dict(cap="걸이 줄은 두 틀 위 귀를 위 도르래 위로 이어요. 당김 줄은 꼬치에서 왼쪽 도르래 밑, 오른쪽 도르래 위로 지나 아래로 내려요.",
             new=[ropeY, ropeX, bE], old=[base, pA, rA, rN] + blocks, sk_old=[H_A, H_N]),
        dict(cap=f"짐 두레박을 연결 끈으로 왼쪽 틀 아래에 달고, 동전 {N_LOAD}개를 넣어요.",
             new=[bL, cL, link], old=[base, pA, rA, rN, ropeY, ropeX, bE] + blocks, sk_old=[H_A, H_N]),
        dict(cap=f"당김 두레박에 동전 {N_PULL}개를 넣고, 아래로 4칸 내려요. 짐은 1칸 올라가요.",
             new=[cE], old=[base, pA, rA, rN, ropeY, ropeX, bE, bL, cL, link] + blocks, sk_old=[H_A, H_N],
             arrows=[(XF + 22, yF, XF + 22, yF - 4 * H_MAX), (XM - 22, yL, XM - 22, yL + H_MAX)]),
    ]
    return K.step_sheet("016-steps.svg", "016 스페인 바턴 (1) — 만드는 순서", steps,
                        cols=("E", "Q"), rows=(1, 15), turn=0, per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def masses():
    """출력 부품·묶음 무게 어림(g)"""
    g = lambda m: vol(m) / 1000 * PLA_G_CM3 * INFILL_F
    m_pul, m_fr, m_bk = g(pulley_print()), g(frame_print()), g(bucket_print())
    m_sk = 0.45                                         # 꼬치 25 mm
    m_blk = m_fr + m_pul + m_sk + 2 * 0.15              # 틀 + 도르래 + 꼬치 + 고리 둘
    return dict(pulley=m_pul, frame=m_fr, bucket=m_bk, block=m_blk)


def effort_needed(w_total, m_b, k):
    """짐 쪽 전체 무게 w_total(g) 를 올리는 데 당김 줄 끝에 필요한 무게(g). k = 한 도르래의 장력비(마찰). k=1 이면 (w − m_b)/4.
    오른쪽 틀: 걸이 줄 장력 S_B = T_BM + T_F + m_b, T_BM = T_F/k. 위 도르래 S_M = S_B/k. 왼쪽 틀: S_M + T_BM + T_L = w, T_L = T_BM/k"""
    return (w_total - m_b / k) / (2 / k + 2 / k ** 2)


def k_axle(r_ax=None):
    q = MU_AX * (r_ax if r_ax else K.SKEWER_D / 2) / R_C
    return (1 + q) / (1 - q)


def _ko(s):
    """겹침이 가장 큰 곳의 내부 이름을 학생 말로"""
    import re
    for a, b in (("틀왼", "왼쪽 틀"), ("틀오른", "오른쪽 틀"), ("도르래왼", "왼쪽 움직도르래"), ("도르래오른", "오른쪽 움직도르래"),
                 ("짐두레박", "짐 두레박"), ("당김두레박", "당김 두레박"), ("위도르래", "위 도르래"), ("고정부", "뒤판·바닥판·꼬치")):
        s = s.replace(a, b)
    return re.sub(r"h=([0-9.]+)", r"(짐을 \1 mm 올렸을 때)", s)


def check():
    rows = []
    # 1. 줄 길이가 변하지 않음 → 짐 h 오를 때 당김 끝 4h
    hs = [0.0, 2.5, 5.0, 7.5, H_MAX]
    lx = [plen(rope_pull(h)) for h in hs]
    ly = [plen(rope_hang(h)) for h in hs]
    drift_x = max(lx) - min(lx)
    drift_y = max(ly) - min(ly)
    pull_d = heights(0)[2] - heights(H_MAX)[2]
    rows.append(K.row("당김 4배·줄 길이 일정", drift_x < 0.2 and drift_y < 1e-6 and abs(pull_d - 4 * H_MAX) < 1e-9,
                      f"짐 {H_MAX:g} mm 오르는 동안 당김 끝 {pull_d:g} mm 내려감(4 : 1). 줄 길이 변화: 당김 줄 {drift_x:.2f} mm, 걸이 줄 {drift_y:.2f} mm"))
    # 2. 높이 여유
    yM1, yB1, yF1, yL1 = heights(H_MAX)
    yM0_, yB0_, yF0_, yL0_ = heights(0)
    floor_load = yL0_ + B_BOT - BASE_TOP
    floor_pull = yF1 + B_BOT - BASE_TOP
    d_mb = math.hypot(XB - XM, yB1 - yM1) - 2 * R_O
    top_lug_B = YA - R_O - (yB0_ + HF + LUG_H)
    lug_gap = (yB0_ - HF - LUG_H) - (yF0_ + HUB_R)
    rows.append(K.row("바닥·천장·서로 틀 여유", floor_load >= 1.5 and floor_pull >= 3.0 and d_mb >= 3.0 and top_lug_B >= 0.5 and lug_gap >= 1.5,
                      f"짐 두레박 바닥 ↔ 바닥판 {floor_load:.1f} mm(쉴 때), 당김 두레박 바닥 ↔ 바닥판 {floor_pull:.1f} mm(맨 아래), "
                      f"두 움직도르래 가장자리 사이 {d_mb:.1f} mm(맨 위일 때), 오른쪽 틀 위 귀 ↔ 위 도르래 {top_lug_B:.1f} mm, 당김 두레박 ↔ 오른쪽 틀 아래 귀 {lug_gap:.1f} mm"))
    # 3. 홈이 줄을 잡음
    flange = (W - GW - 2 * GROOVE) / 2
    flank_ok = all((rope_center(d) - R_B + GW / 2) / math.sqrt(2) >= d / 2 - 1e-9 for d in (1.0, 1.5, 2.0))    # 줄 가운데에서 날개 직선까지 거리 ≥ 줄 반지름
    ok_groove = (GROOVE >= 2.0 - 1e-9 and flange >= 2.0 - 1e-9 and flank_ok and abs(rope_center() - R_C) < 1e-9
                 and all(rope_center(d) + d / 2 <= R_O + 1e-9 for d in (1.0, 1.5, 2.0)))
    rows.append(K.row("줄 홈 깊이 2 mm 이상", ok_groove,
                      f"홈 깊이 {GROOVE:g} mm, 홈 입구 {GW + 2 * GROOVE:.1f} mm, 날 {flange:.1f} mm, 줄 가운데 반지름 {R_C:g}(줄이 1~2 mm 면 {rope_center(1.0):.2f}~{rope_center(2.0):.2f}, 모두 홈 안에 앉음)"))
    # 4. 줄 마찰: 도르래가 줄과 함께 돌아야 함
    k = k_axle()
    need_ratio = k
    hold_ratio = math.exp(MU_ROPE * math.pi)
    q = MU_AX * K.SKEWER_D / 2 / R_C
    rows.append(K.row("줄이 도르래를 돌림(헛돌지 않음)", need_ratio < hold_ratio * 0.8,
                      f"꼬치 마찰 때문에 한 도르래 양쪽 줄 힘 차가 {(k - 1) / (k + 1) * 100:.1f}% 이상이면 돌아가요(장력비 {need_ratio:.2f}). "
                      f"줄이 도르래 반 바퀴를 감으면 마찰계수 {MU_ROPE} 로도 장력비 {hold_ratio:.2f} 까지 견뎌서 미끄러지지 않아요(꼬치 마찰계수 {MU_AX}, 꼬치 반지름 {K.SKEWER_D / 2:.2f} mm)"))
    # 5. 힘·거리(무게)
    ms = masses()
    w_load = ms["block"] + ms["bucket"] + N_LOAD * COIN_G + 0.2                 # 왼쪽 틀 + 짐 두레박 + 동전 + 연결 끈
    m_pull = ms["bucket"] + N_PULL * COIN_G
    f0 = effort_needed(w_load, ms["block"], 1.0)
    f1 = effort_needed(w_load, ms["block"], k)
    n0 = max(0.0, (f0 - ms["bucket"]) / COIN_G)
    n1 = max(0.0, (f1 - ms["bucket"]) / COIN_G)
    rows.append(K.row("힘 1/4, 거리 4배(동전 비교)", m_pull > f1 * 1.03 and N_PULL >= n1 and N_PULL - 1 < f1 / COIN_G and m_pull < w_load,
                      f"짐 쪽 무게 {w_load:.1f} g(왼쪽 틀 {ms['block']:.1f} g + 두레박 {ms['bucket']:.1f} g + 동전 {N_LOAD}개 {N_LOAD * COIN_G:.1f} g). "
                      f"마찰이 없으면 당김 줄에 {f0:.1f} g({f0 / w_load * 100:.0f}%), 마찰을 넣으면 {f1:.1f} g({f1 / w_load * 100:.0f}%)이면 올라가요. 짐 쪽 무게의 1/4(25%)보다 작은 것은 오른쪽 움직도르래 틀의 무게도 줄을 당겨 주기 때문이에요. "
                      f"당김 두레박 {ms['bucket']:.1f} g + 동전 {N_PULL}개 = {m_pull:.1f} g 으로 올라가고, 두레박에 동전 1개만 넣으면 두레박과 동전을 합쳐 {ms['bucket'] + COIN_G:.1f} g 라서 모자라요. "
                      f"대신 {4 * H_MAX:g} mm 를 내려야 짐이 {H_MAX:g} mm 올라와요(힘 × 거리를 견주면 당김 쪽 {m_pull:.1f} g × {4 * H_MAX:g} mm 는 짐 쪽 {w_load:.1f} g × {H_MAX:g} mm 의 {m_pull * 4 * H_MAX / (w_load * H_MAX):.1f} 배예요. 남는 만큼은 마찰이 먹어요)"))
    # 6. 겹침 검사: 여러 자세
    stat_parts = [bx(-115, 115, 3, 173, -6, 0), bx(-120, 120, 0, BASE_TOP, -33, 63)]
    a_sk = cyl(XA, YA, SK_Z0, SK_Z1, K.SKEWER_D / 2)
    a_rings = [ring_solid(XA, YA, 4.0 * i, 4.0) for i in range(N_RING4)] + [ring_solid(XA, YA, Z_RING2, 2.0)]
    n_sk = cyl(XN, YN, SK_Z0, SK_Z1, K.SKEWER_D / 2)
    n_rings = [ring_solid(XN, YN, Z_ANC_REAR, 2.0), ring_solid(XN, YN, Z_RING2, 2.0)]
    stat = stat_parts[0]
    for s in stat_parts[1:] + [a_sk, n_sk] + a_rings + n_rings:
        stat = stat + s
    anc = n_sk + n_rings[0] + n_rings[1]
    pulA_base = pulley_print()
    worst, where = 0.0, ""
    worst_r, where_r = 0.0, ""
    bk = _bucket_local(bucket_print())
    for h in hs:
        yM, yB, yF, yL = heights(h)
        ra, rm, rb = rot_deg(h)
        fm = frame_asm(XM, yM)
        fb = frame_asm(XB, yB)
        blkM = fm + cyl(XM, yM, ZC - SK_BLOCK / 2, ZC + SK_BLOCK / 2, K.SKEWER_D / 2) + ring_solid(XM, yM, ZC - ZO - 2.0, 2.0) + ring_solid(XM, yM, ZC + ZO, 2.0)
        blkB = fb + cyl(XB, yB, ZC - SK_BLOCK / 2, ZC + SK_BLOCK / 2, K.SKEWER_D / 2) + ring_solid(XB, yB, ZC - ZO - 2.0, 2.0) + ring_solid(XB, yB, ZC + ZO, 2.0)
        mov = dict(틀왼=blkM, 도르래왼=pulley_asm(XM, yM, rm), 틀오른=blkB, 도르래오른=pulley_asm(XB, yB, rb),
                   짐두레박=bk.translate((XM, yL, ZC)), 당김두레박=bk.translate((XF, yF, ZC)), 위도르래=pulley_asm(XA, YA, ra))
        names = list(mov)
        for i, a in enumerate(names):
            for b in names[i + 1:]:
                v = vol(mov[a] ^ mov[b])
                if v > worst:
                    worst, where = v, f"{a}↔{b} h={h:g}"
            if a != "위도르래":
                v = vol(mov[a] ^ stat)
                if v > worst:
                    worst, where = v, f"{a}↔고정부 h={h:g}"
        for a in ("도르래왼", "도르래오른", "틀왼", "틀오른", "짐두레박", "당김두레박"):
            v = vol(mov[a] ^ pulley_asm(XA, YA, ra))
            if v > worst:
                worst, where = v, f"{a}↔위도르래 h={h:g}"
        # 줄 겹침: 줄 지름 전부로 틀·두레박·꼬치·뒤판과, 가는 줄(0.45)로 도르래와(홈에 닿기만 함)
        py_pts = [(x, y, ZC) for x, y in rope_pull(h)]
        px_pts = [(x, y, ZC) for x, y in rope_hang(h)]
        # 줄 끝은 귀·두레박 구멍 앞에서 끝냄(구멍으로 꿰어 매는 부분은 모델에서 뺌)
        py_pts = py_pts[:-1] + [(XF, yF + HUB_R + 1.0, ZC)]
        px_pts = [(XM, yM + HF + LUG_H + 1.0, ZC)] + px_pts[1:-1] + [(XB, yB + HF + LUG_H + 1.0, ZC)]
        py_pts = [(XN, YN - 3.0, ZC)] + py_pts[1:]
        r_pull, r_hang = rope_solid(py_pts), rope_solid(px_pts)
        t_pull, t_hang = rope_solid(py_pts, 0.45), rope_solid(px_pts, 0.45)
        solid_nonpul = {k_: v_ for k_, v_ in mov.items() if "도르래" not in k_}
        for nm, rp, skip_anc in (("당김 줄", r_pull, True), ("걸이 줄", r_hang, False)):
            for k_, v_ in solid_nonpul.items():
                v = vol(rp ^ v_)
                if v > worst_r:
                    worst_r, where_r = v, f"{nm}↔{k_} h={h:g}"
            v = vol(rp ^ (stat - anc if skip_anc else stat))
            if v > worst_r:
                worst_r, where_r = v, f"{nm}↔고정부 h={h:g}"
        for nm, tp, pulleys in (("당김 줄", t_pull, ("도르래왼", "도르래오른")), ("걸이 줄", t_hang, ("위도르래",))):
            for p_ in pulleys:
                v = vol(tp ^ mov[p_])
                if v > worst_r:
                    worst_r, where_r = v, f"{nm}↔{p_} h={h:g}"
        v = vol(r_pull ^ r_hang)
        if v > worst_r:
            worst_r, where_r = v, f"줄↔줄 h={h:g}"
    rows.append(K.row("부품 겹침 0(짐 5곳 높이에서)", worst < 0.5, f"가장 큰 겹침 {worst:.3f} mm³ {_ko(where)}".rstrip()))
    rows.append(K.row("줄이 다른 부품에 안 닿음", worst_r < 0.5, f"줄 ↔ 틀·두레박·꼬치·고리·뒤판·도르래 가장 큰 겹침 {worst_r:.3f} mm³ {_ko(where_r)}".rstrip()))
    # 7. 틀: 창이 도르래·줄을 지나게, 서포트 없이 뽑기
    pul_y, pul_z = 2 * R_O, W
    win_y, win_z = 2 * HI, 2 * ZI
    rope_top = R_C + ROPE_D / 2
    rows.append(K.row("틀 창에 도르래가 들어감", win_y - pul_y >= 1.0 and win_z - pul_z >= 0.8 and HI - rope_top >= 1.0,
                      f"창 {win_y:.1f}×{win_z:.1f} mm 에 도르래 {pul_y:.1f}×{pul_z:.1f} mm(위·아래 {(win_y - pul_y) / 2:.2f}, 앞뒤 {(win_z - pul_z) / 2:.2f} mm 여유), "
                      f"줄 바깥 {rope_top:.2f} mm 와 막대 사이 {HI - rope_top:.2f} mm. 도르래는 틀 옆에서 밀어 넣어요(틀 길이 {FL:g} mm, 줄은 틀 밖으로 지나요)"))
    spans = dict(축구멍=K.FIT_D, 귀구멍=2 * EYE_R)
    rows.append(K.row("틀을 받침 없이 뽑음", max(spans.values()) <= 6.0 and FL >= 10,
                      f"관을 세워 뽑아 바닥에 닿는 면은 틀 단면 전체. 옆으로 뚫린 구멍은 눈물 모양: 축 구멍 Ø{K.FIT_D:g}, 귀 구멍 Ø{2 * EYE_R:g}(5.7 mm 이하 걸침). 두레박의 26 mm 가로 막대는 458 번 두레박과 같은 걸침"))
    # 8. 살 두께
    pl2 = K.min_wall(unary_union([affinity.translate(pulley_front(0, 0), 0, 0)]).difference(K.turn_hole()))
    eye_wall = LUG_H - EYE_C - EYE_R
    eye_wall2 = EYE_C - EYE_R
    side_x = FL / 2 - EYE_R * math.sqrt(2)
    walls = dict(
        도르래_바퀴살=SPOKE_W, 도르래_테=R_B - R_WIN_OUT, 도르래_허브=R_HUB - K.TURN_D / 2, 도르래_홈날=flange,
        틀_앞뒤판=WALL, 틀_위아래막대=BAR, 틀_축구멍둘레=FL / 2 - K.FIT_D / 2, 틀_귀위=eye_wall, 틀_귀아래=eye_wall2, 틀_귀옆=side_x,
        두레박_벽=B_WALL, 두레박_바닥=B_FLOOR, 두레박_구멍둘레=HUB_R - EYE_RB * math.sqrt(2), 두레박_다리=B_WALL)
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    fr_w = K.min_wall(frame_front(0, 0))
    rows.append(K.row("살 두께 2 mm 이상", wmin >= K.MIN_WALL and (pl2 is None or pl2 >= 2.0) and (fr_w is None or fr_w >= 2.0),
                      f"가장 얇은 곳 {wmin:.2f} mm({wname.replace(chr(95), chr(32))}). 틀 판·막대 {WALL:g}·{BAR:g} mm, 귀 구멍 위 {eye_wall:.1f} 아래 {eye_wall2:.1f} mm, 도르래 바퀴살 {SPOKE_W:g} mm, 바퀴 평면 {pl2:.1f} mm"))
    # 9. 동전 넣는 자리
    in_bot = 2 * (B_RO_BOT - B_WALL)
    gap_in = (-HUB_R) - B_RIM
    depth = (B_RIM - B_BOT) - B_FLOOR
    leg_in = 2 * (B_RO_TOP - B_WALL)
    rows.append(K.row("동전 넣는 자리", in_bot >= COIN_D + 0.8 and gap_in >= 5.0 and leg_in >= COIN_D + 1.5 and depth / COIN_T >= N_LOAD,
                      f"통 바닥 안지름 {in_bot:.0f} mm 는 동전 Ø{COIN_D:g} mm 보다 0.8 mm 이상 커요, 가로 막대 밑 틈 {gap_in:.1f} mm, 깊이 {depth:.1f} mm 에 동전 {int(depth / COIN_T)}개까지(쓰는 것 {N_LOAD}개)"))
    # 10. 끈 길이
    L_pull, L_hang = plen(rope_pull(0.0)), plen(rope_hang(0.0))
    rows.append(K.row("끈 길이", L_pull + 80 <= 350 and L_hang + 60 <= 200,
                      f"당김 줄 {L_pull:.0f} + 꼬치 감기·두레박 매듭 여유 80 = {L_pull + 80:.0f} mm → 35 cm, 걸이 줄 {L_hang:.0f} + 매듭 둘 60 = {L_hang + 60:.0f} mm → 20 cm, 연결 끈 6 cm 1줄(두 구멍 사이 {LINK:g} mm 보이게 양 끝 매듭)"))
    # 11. 축 자리·꼬치
    on = K.name_of(XA, YA) == H_A and K.name_of(XN, YN) == H_N
    over = SK_Z1
    tilt = math.degrees(math.atan2(abs(XN - (XM - R_C)), YN - YM0))
    rows.append(K.row("꼬치 자리·길이·외팔 60 mm 이내", on and over <= 60.0 and SK_Z1 - (Z_RING2 + 2) >= 0.4 and abs(tilt) < 5.0,
                      f"위 도르래는 구멍 {H_A}, 줄 매는 꼬치는 구멍 {H_N} 에 꽂아요. {SK_LEN} mm 꼬치는 뒤판 앞으로 {over:g} mm(고리·도르래가 받쳐요), "
                      f"앞 고리 앞 {SK_Z1 - (Z_RING2 + 2):.1f} mm. 틀 축 꼬치 {SK_BLOCK} mm 는 앞뒤 판이 둘 다 잡아 외팔이 아니에요. 당김 줄이 기우는 각 {tilt:.1f}°"))
    # 12. 틀 속 꼬치 길이
    need = 2 * ZO + 4.0
    rows.append(K.row("틀 축 꼬치 길이", SK_BLOCK >= need + 2.0 and SK_BLOCK % 5 == 0, f"틀 {2 * ZO:g} mm + 고리 4 mm = {need:g} mm, 꼬치 {SK_BLOCK} mm(양 끝 {(SK_BLOCK - need) / 2:g} mm 남음, 5 mm 단위)"))
    # 13. 구멍 크기·두레박끼리
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05, f"도는 구멍 Ø{K.TURN_D}(도르래), 꼭 끼는 구멍 Ø{K.FIT_D}(틀·고리), 꼬치 Ø{K.SKEWER_D}"))
    gap_b = (XF - B_RO_TOP) - (XM + B_RO_TOP)
    gap_board = (ZC - B_RO_TOP) - 0.0
    rows.append(K.row("두레박 사이·뒤판 틈", gap_b >= 5.0 and gap_board >= 4.0, f"두 두레박 사이 {gap_b:.1f} mm, 두레박 ↔ 뒤판 {gap_board:.1f} mm"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각. solid = 조립 좌표(x·y 는 뒤판 구멍 좌표, z 는 뒤판 앞면에서 앞으로 잰 거리, 뒤판은 z −6~0)."""
    yM, yB, yF, yL = heights(0.0)
    ra, rm, rb = rot_deg(0.0)

    def sk(name, front):
        x, y = K.hole(name)
        return cyl(x, y, -K.BOARD_T, front, K.SKEWER_D / 2)

    def tube(pts3, r=0.8):
        return rope_solid(pts3, r)

    pul = lambda x, y: pulley_asm(x, y, 0.0)
    sk_blk = lambda x, y: cyl(x, y, ZC - SK_BLOCK / 2, ZC + SK_BLOCK / 2, K.SKEWER_D / 2)
    z_front = ZC + LUG_Z / 2 + 0.9                # 귀 앞면 바깥으로 돌려 맨 끈
    # 당김 줄: 꼬치에서 틀 밖으로, 끝은 당김 두레박 위 손잡이 구멍 앞
    pp = [(x, y, ZC) for x, y in rope_pull(0.0)]
    pp[0] = (XN, YN, ZC)
    pp = pp[:-1] + [(XF, yF + HUB_R + 2.0, ZC), (XF, yF, ZC + BAR_Z + 0.9)]
    ph = [(XM, yM + LH, z_front), (XM, yM + HF + LUG_H + 1.0, ZC)] + [(x, y, ZC) for x, y in rope_hang(0.0)[1:-1]] + [(XB, yB + HF + LUG_H + 1.0, ZC), (XB, yB + LH, z_front)]
    link = [(XM, yM - LH, ZC + LUG_Z / 2 + 0.9), (XM, yL, ZC + BAR_Z + 0.9)]

    def coin(x, y, i):
        y0 = y + B_BOT + B_FLOOR + i * COIN_T
        c = mf.Manifold.cylinder(COIN_T - 0.05, COIN_D / 2, COIN_D / 2, 64).rotate((-90, 0, 0))
        return c.translate((x, y0 + COIN_T - 0.05, ZC))

    def block(x, y, rg):
        fr, sk_, r1, r2 = block_rest(x, y)
        return [dict(kind="print", file="016-frame.stl", solid=fr),
                dict(kind="print", file="016-pulley.stl", solid=pulley_asm(x, y, 0.0)),
                dict(kind="skewer", len=SK_BLOCK, solid=sk_),
                dict(kind="ring", t=2, solid=r1), dict(kind="ring", t=2, solid=r2)]

    front = SK_LEN - K.BOARD_T
    coin_lb = "100원 동전(추)"
    coinsL = [dict(kind="buy", label=coin_lb, solid=coin(XM, yL, i)) for i in range(N_LOAD)]
    coinsE = [dict(kind="buy", label=coin_lb, solid=coin(XF, yF, i)) for i in range(N_PULL)]
    ax, ay = K.hole(H_A)
    nx, ny = K.hole(H_N)
    return dict(
        turn=0,
        view=dict(az=-24, el=14, zoom=1.0),
        steps=[
            dict(text="무대를 그대로 세워 둬요. 뒤판이 똑바로 서고 바닥판이 바닥에 깔려요. 앞쪽에서 만들어요. 위에 도르래 하나, 가운데에 움직도르래 둘, 아래에 두레박 둘이 와요.", add=[]),
            dict(text=f"위 도르래 축부터요. {H_A} 구멍에 {SK_LEN} mm 꼬치를 뒤에서 꼭 끼워요. 4 mm 고리 {N_RING4}개를 뒤판 앞면까지 붙여 차곡차곡 밀어 넣어요.",
                 add=[dict(kind="skewer", len=SK_LEN, at=H_A, solid=sk(H_A, SK_Z1))]
                     + [dict(kind="ring", t=4, solid=ring_solid(ax, ay, 4.0 * i, 4.0)) for i in range(N_RING4)]),
            dict(text="도르래를 끼워요. 꼬치 끝에 2 mm 고리를 끼우되, 도르래와 0.5 mm 띄워 도르래가 잘 돌게 해요.",
                 add=[dict(kind="print", file="016-pulley.stl", solid=pulley_asm(ax, ay, 0.0)),
                      dict(kind="ring", t=2, solid=ring_solid(ax, ay, Z_RING2, 2.0))]),
            dict(text=f"당김 줄을 매는 꼬치예요. {H_N} 구멍에 {SK_LEN} mm 꼬치를 끼워요. 뒤판에서 17 mm 자리에 2 mm 고리를, 앞 끝에도 2 mm 고리를 끼워요. 줄은 두 고리 사이에 매요.",
                 add=[dict(kind="skewer", len=SK_LEN, at=H_N, solid=sk(H_N, SK_Z1)),
                      dict(kind="ring", t=2, solid=ring_solid(nx, ny, Z_ANC_REAR, 2.0)),
                      dict(kind="ring", t=2, solid=ring_solid(nx, ny, Z_RING2, 2.0))]),
            dict(text="왼쪽 움직도르래를 만들어요. 틀의 열린 창으로 도르래를 옆에서 밀어 넣고, 앞 판·도르래·뒤 판 구멍을 맞춰 25 mm 꼬치를 끼워요. 양 끝에 2 mm 고리를 끼워요.",
                 add=block(XM, yM, rm)),
            dict(text="오른쪽 움직도르래도 똑같이 만들어요. 줄을 걸 때까지 손으로 잡아요(왼쪽 틀 가운데는 K6 구멍, 오른쪽 틀 가운데는 K10 구멍과 같은 높이).",
                 add=block(XB, yB, rb)),
            dict(text="걸이 줄(20 cm)로 두 틀의 위 귀를 위 도르래 위로 이어요. 당김 줄(35 cm)은 I14 꼬치에 매고, 왼쪽 도르래 밑, 오른쪽 도르래 위로 지나 아래로 내려, 당김 두레박에 매요.",
                 add=[dict(kind="buy", label="끈(걸이 줄) 20 cm", solid=tube(ph)),
                      dict(kind="buy", label="끈(당김 줄) 35 cm", solid=tube(pp)),
                      dict(kind="print", file="016-bucket.stl", solid=bucket_asm(XF, yF))]),
            dict(text=f"짐 두레박을 6 cm 연결 끈으로 왼쪽 틀 아래 귀에 달아요(끈이 {LINK:g} mm 보이게). 동전 {N_LOAD}개를 눕혀 넣어요.",
                 add=[dict(kind="print", file="016-bucket.stl", solid=bucket_asm(XM, yL)),
                      dict(kind="buy", label="끈(연결 끈) 6 cm", solid=tube(link))] + coinsL),
            dict(text=f"당김 두레박에 동전 {N_PULL}개를 넣고 아래로 4칸(40 mm) 천천히 내려 봐요. 짐 두레박은 1칸(10 mm)만 올라가요. 동전을 1개로 줄이면 어떻게 될까요?",
                 add=coinsE),
        ])
