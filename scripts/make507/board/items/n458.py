# 458 도르래 두레박 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m458.ts, 설계표 docs/mm507-sheets/458.md 를 참고.
# 줄 하나가 도르래를 넘어 양 끝에 두레박이 하나씩. 손잡이로 도르래를 돌리면 한쪽 두레박이 올라오고 다른 쪽이 내려간다.
# 원본 판화처럼 기울이는 걸이는 없다. 두레박에 추(100원 동전 등)를 넣어 줄을 팽팽하게 해야 줄이 도르래에서 헛돌지 않는다.
# 물은 쓰지 않는다(움직임만 본다). 사서 쓰는 것: 꼬치, 가는 끈(지름 1.5 mm 안팎), 추(동전).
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
TESTED = "2026-12-15"            # 실제로 뽑아 조립해 잘 움직이는 것을 확인한 날(docs/make507-board-prd.md 시험 출력 기록)

# ═════════════════ 치수 ═════════════════
N_RING4 = 4                      # 도르래 뒤 4 mm 고리 수(두레박이 뒤판에 닿지 않게)
YC = 130.0                       # 도르래 축 높이(= 구멍 K12)
XC = 0.0                         # 도르래 축 가로(= K)
HOLE_PULLEY = "K12"

# 도르래(축 방향 z 로 서서 뽑음: 뒷면이 바닥)
R_O = 20.0                       # 바깥 반지름(Ø40: 큰 두레박 둘이 나란히 매달리게)
R_B = 17.6                       # 홈 바닥 반지름
GW = 1.2                         # 홈 바닥 폭
W = 10.0                         # 도르래 두께(축 방향)
R_HUB = 6.0                      # 허브 반지름
R_WIN_OUT = 15.0                 # 바퀴살 창 바깥 반지름
SPOKE_W = 3.0
ARM_R = 13.0                     # 손잡이 팔 길이(축에서 손잡이 가운데)
ARM_W = 9.0
ARM_T = 4.0
KNOB_D = 6.5
KNOB_H = 12.0
ROPE_D = 1.5                     # 줄 지름(1.0~2.0 가능)

Z_PB = K.BOARD_FRONT + 4.0 * N_RING4      # 도르래 뒷면 z (1)
ZC = Z_PB + W / 2                         # 기구 판 z (6)
Z_RING2 = Z_PB + W + ARM_T + 0.5          # 앞 2 mm 고리 뒷면 (15.5)
SK_LEN = 40                               # 도르래 축 꼬치 길이
SK_Z0 = K.BOARD_FRONT - K.BOARD_T         # 꼬치 뒤 끝 = 뒤판 뒷면 (−21)
SK_Z1 = SK_Z0 + SK_LEN                    # 꼬치 앞 끝 (19)


def rope_center(d=ROPE_D):
    """V 홈(양쪽 45°) 에 얹힌 줄 가운데 반지름"""
    return R_B - GW / 2 + (d / 2) * math.sqrt(2)


R_C = rope_center()              # 18.06

# 두레박(뽑는 자세: 입 위로. PZ = 그룹 y − B_BOT, 그룹 원점 = 줄을 꿰는 구멍 가운데 = 줄 끝 P)
B_BOT = -31.5                    # 통 바닥(P 기준)
B_RIM = -11.5                    # 통 입 둘레
B_RO_TOP, B_RO_BOT = 15.0, 14.5  # 통 바깥 반지름(안지름 위 26 · 아래 25: 100원 동전 Ø24 가 눕혀 들어감)
B_WALL = 2.0
B_FLOOR = 2.0
BAR_Z = 2.0                      # 손잡이(ㅠ 모양) 앞뒤 반폭
HUB_R = 4.2                      # 줄 구멍 둘레 반지름 = 가로 막대 아래쪽까지
EYE_R = 1.5                      # 줄 구멍 Ø3
COIN_D, COIN_T, COIN_G = 24.0, 1.75, 5.42   # 100원 동전 지름·두께·무게(g)
N_COIN = 3                       # 두레박마다 넣을 동전 수(권장)

# 오르내림
P_TOP = 97.0                     # 올라온 쪽 줄 끝 높이(두레박 위와 도르래 사이 8.8 mm)
P_BOT = 42.5                     # 내려간 쪽(통 바닥 11 = 바닥판 윗면 8 + 3)
S_SUM = P_TOP + P_BOT            # 줄 길이가 일정하므로 P_L + P_R 일정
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


# ═════════════════ 도르래 ═════════════════
def pulley_print():
    """뒷면이 바닥(z = 0). 축은 z. 손잡이 팔·손잡이는 앞면(위)에 한 몸"""
    spokes = unary_union([affinity.rotate(box(0, -SPOKE_W / 2, R_O + 1, SPOKE_W / 2), a, (0, 0)) for a in (30, 90, 150, 210, 270, 330)])
    ring = Point(0, 0).buffer(R_WIN_OUT, 96).difference(Point(0, 0).buffer(R_HUB, 96))
    wins = ring.difference(spokes)
    zm = W / 2
    run = R_O - R_B                       # 45° 홈: 입구 반폭 = GW/2 + run
    m = rev([(0, 0), (R_O, 0), (R_O, zm - GW / 2 - run), (R_B, zm - GW / 2), (R_B, zm + GW / 2), (R_O, zm + GW / 2 + run), (R_O, W), (0, W)], 160)
    m = m - K.prism(wins, -1, W + 1) - K.prism(K.turn_hole(), -1, W + 1)
    arm = LineString([(0, 0), (0, ARM_R)]).buffer(ARM_W / 2, 48).difference(K.turn_hole())
    m = m + K.prism(arm, W, W + ARM_T)
    m = m + K.prism(Point(0, ARM_R).buffer(KNOB_D / 2, 64), W + ARM_T, W + ARM_T + KNOB_H)
    return m


def pulley_asm(rot_deg=0.0):
    return pulley_print().rotate((0, 0, rot_deg)).translate((XC, YC, Z_PB))


# ═════════════════ 두레박 ═════════════════
def bucket_print():
    """입이 위, 바닥이 z = 0. 좌표 (PX, PY, PZ) = (그룹 x, −그룹 z, 그룹 y − B_BOT).
    통 위에 ㅠ 모양 손잡이(다리 둘 + 가로 막대). 가로 막대 가운데에 줄 구멍. 막대 밑과 입 사이 틈으로 동전을 넣는다."""
    top = B_RIM - B_BOT
    outer = rev([(0, 0), (B_RO_BOT, 0), (B_RO_TOP, top), (0, top)])
    cav = rev([(0, B_FLOOR), (B_RO_BOT - B_WALL, B_FLOOR), (B_RO_TOP - B_WALL, top + 0.2), (0, top + 0.2)])
    barrel = outer - cav
    pz = -B_BOT                                   # 줄 구멍 높이(PZ)
    legs = unary_union([box(sg * (B_RO_TOP - B_WALL), top - 0.4, sg * B_RO_TOP, pz - HUB_R + 0.4) for sg in (-1, 1)])
    bar2d = unary_union([legs, box(-B_RO_TOP, pz - HUB_R, B_RO_TOP, pz + 1.0), Point(0, pz).buffer(HUB_R, 64)])
    bar2d = bar2d.difference(teardrop(0, pz, EYE_R))
    bar = prism_xz(bar2d, -BAR_Z, BAR_Z)
    return barrel + bar


def _bucket_local(m):
    """뽑는 자세 → 그룹(줄 끝 P) 좌표 (x, y, z)"""
    return m.translate((0, 0, B_BOT)).rotate((-90, 0, 0))


def bucket_asm(side, P):
    """side −1 = 왼쪽. P = 줄 끝 높이"""
    return _bucket_local(bucket_print()).translate((side * R_C, P, ZC))


def pulley_deg(P_left):
    """왼쪽 줄 끝 높이 → 도르래 돌아간 각(도, 반시계 +). 왼쪽이 올라가면 시계 방향"""
    return -(P_left - S_SUM / 2) / R_C / DEG


def pulley_p():
    return pulley_print()


def bucket_p():
    return bucket_print()


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="458-pulley.stl", label="도르래 + 손잡이(한 몸)", count=1, make=pulley_p, pose="뒷면(손잡이 반대쪽)을 바닥에 놓고 서서 뽑아요. 받침 필요 없음"),
    dict(file="458-bucket.stl", label="두레박(추를 담는 통 + ㅠ 손잡이)", count=2, make=bucket_p,
         pose="입이 위로 가게 바닥에 놓고 뽑아요. 손잡이 가로 막대는 다리처럼 걸쳐 뽑혀요(받침 없음)"),
]
SKEWERS = [
    dict(len=SK_LEN, count=1, use=f"도르래 축(뒤에 4 mm 고리 {N_RING4}개, 앞 끝에 2 mm 고리)", at=[HOLE_PULLEY]),
]
RINGS = {2: 1, 4: N_RING4}
BUY = [("끈(지름 1.5 mm 안팎 면실 끈. 미끄러운 나일론 끈은 피해요)", "25 cm 1줄"),
       ("추: 100원 동전(10원·50원 동전, M8 너트, 찰흙도 돼요)", f"두레박마다 {N_COIN}개, 모두 {2 * N_COIN}개")]

GUIDE = dict(
    principle="줄 하나를 도르래에 걸고, 양 끝에 두레박을 달았어요. 손잡이로 도르래를 돌리면 줄이 도르래를 따라 움직여, 한쪽 두레박이 올라오는 만큼 반대쪽 두레박이 내려가요. "
              "줄이 도르래 홈을 꽉 눌러야 도르래와 같이 움직여요. 그래서 두레박마다 동전 추를 넣어 줄을 팽팽하게 해요(물은 쓰지 않고 움직임만 봐요).",
    steps=[
        f"꼬치를 {SK_LEN} mm 로 1개 잘라요. 자른 끝은 사포로 다듬어요.",
        f"도르래 축을 만들어요. 뒤판 뒤에서 K12 구멍에 {SK_LEN} mm 꼬치를 끼워 끝이 뒤판 뒷면과 같게 해요. 앞쪽에서 4 mm 고리 {N_RING4}개를 뒤판 앞면까지 붙여 밀어 넣어요.",
        "도르래의 손잡이가 앞으로 오게 꼬치에 끼워요. 꼬치 끝에 2 mm 고리 1개를 밀어 넣어 도르래가 빠지지 않게 해요. 고리와 도르래 사이는 0.5 mm 띄워 도르래가 돌게 해요.",
        f"두레박마다 100원 동전 {N_COIN}개를 넣어요. 손잡이 가로 막대 밑의 틈으로 동전을 눕혀 밀어 넣으면 바닥에 깔려요. 두 두레박에 똑같이 넣어요.",
        "끈 한 줄(25 cm)의 한쪽 끝을 왼쪽 두레박 손잡이의 줄 구멍에 꿰어 매듭지어요. 끈을 도르래 홈에 걸쳐 내려요. "
        "왼쪽 두레박을 도르래 밑 1 cm 까지 올려 들고, 오른쪽 두레박이 바닥판에서 3 mm 위에 오도록 끈을 당겨요. 끈을 오른쪽 두레박 구멍에 매고, 남는 끈은 잘라요.",
        "도르래 손잡이를 천천히 돌려 봐요. 한쪽 두레박이 올라오면 다른 쪽은 내려가요. 줄이 헛돌면 동전을 한 개씩 더 넣어요.",
    ],
    ask=[
        "손잡이를 반대로 돌리면 어느 두레박이 올라와요? 한쪽 두레박이 3 cm 올라갈 때 반대쪽 두레박은 얼마나 내려갈까요?",
        "동전을 빼면 왜 줄이 헛돌까요? 한쪽 두레박에만 동전을 더 넣으면(물이 찬 두레박) 손잡이를 돌리는 힘은 어떻게 달라질까요?",
    ],
    simplify=[
        "3D 모델의 기둥·지붕 같은 틀은 뒤판과 바닥판이 대신해요. 우물 뒷벽도 만들지 않았어요.",
        "원본 판화처럼 두레박을 기울이는 걸이는 없어요. 손잡이로 도르래를 돌려 두레박을 올리면, 걸이에 걸린 두레박이 도르래를 막아 물을 쏟을 수 없기 때문이에요. 물받이도 뺐어요.",
        "도르래를 바깥 지름 40 mm 로 키웠어요(3D 모델 29 mm). 추를 담을 만큼 큰 두레박 둘이 나란히 매달리게 하려는 거예요. 홈은 둥근 홈 대신 V 홈이에요.",
        "두레박은 지름 30 mm 로 키웠어요. 안지름이 25 mm 라 100원 동전을 눕혀 넣을 수 있어요. 통 위에 ㅠ 모양 손잡이가 한 몸으로 붙어 있고, 줄은 가로 막대 가운데 구멍에 꿰어 매요.",
        "사람이 끌어내리는 대신 도르래 손잡이를 돌려요(3D 모델에는 손잡이가 없어요). 두레박이 뒤판에 닿지 않게 도르래를 뒤판에서 16 mm 띄웠어요.",
    ],
    note="도르래는 뒷면을 바닥에 놓고 서서 뽑아요. 두레박은 입이 위로 가게 뽑아요. 손잡이 가로 막대(26 mm)는 다리처럼 걸쳐 뽑혀서 받침(서포트)이 필요 없어요. "
         "줄 구멍은 위가 뾰족한 눈물 모양이에요. 채움은 20% 이상, 벽은 3겹 이상으로 해요. "
         "꼬치 구멍이 너무 꽉 끼거나 헐거우면 시험 조각으로 고른 값을 쓰세요.",
)


# ═════════════════ 그림 ═════════════════
def bucket_shape():
    """두레박 앞모습(그룹 좌표: 줄 구멍 = 원점)"""
    barrel = Polygon([(-B_RO_TOP, B_RIM), (B_RO_TOP, B_RIM), (B_RO_BOT, B_BOT), (-B_RO_BOT, B_BOT)])
    legs = [box(sg * (B_RO_TOP - B_WALL), B_RIM, sg * B_RO_TOP, -HUB_R) for sg in (-1, 1)]
    bar = unary_union([box(-B_RO_TOP, -HUB_R, B_RO_TOP, 1.0), Point(0, 0).buffer(HUB_R, 48)])
    return unary_union([barrel, bar] + legs).difference(Point(0, 0).buffer(EYE_R, 24))


def bucket_front(side, P):
    return affinity.translate(bucket_shape(), side * R_C, P)


def coins_front(side, P, n=N_COIN):
    """두레박 바닥에 깔린 동전(앞모습)"""
    y0 = P + B_BOT + B_FLOOR
    return unary_union([box(side * R_C - COIN_D / 2, y0 + i * COIN_T + 0.05, side * R_C + COIN_D / 2, y0 + (i + 1) * COIN_T - 0.05) for i in range(n)])


def pulley_front():
    disc = Point(XC, YC).buffer(R_O, 96)
    spokes = unary_union([affinity.rotate(box(0, -SPOKE_W / 2, R_O + 1, SPOKE_W / 2), a, (0, 0)) for a in (30, 90, 150, 210, 270, 330)])
    ring = Point(0, 0).buffer(R_WIN_OUT, 64).difference(Point(0, 0).buffer(R_HUB, 64))
    wins = ring.difference(spokes)
    return disc.difference(affinity.translate(wins, XC, YC))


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
    f.text(20, 46, "주황 빗금 = 출력 부품, 갈색 선 = 끈, 회색 = 동전 추, 파란 이름 = 꼬치를 꽂는 구멍. 왼쪽 두레박이 올라온 모습", "s", "start", px=True)
    xa, ya, xb, yb = f.board(cols=("D", "R"))
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xa + 6, 2.4, "바닥판", "s", "start")
    # 줄
    f.polyline(rope_pts(P_TOP, P_BOT), "#8b5a2b", 2.0)
    # 두레박 + 동전
    f.printed(bucket_front(-1, P_TOP))
    f.printed(bucket_front(1, P_BOT))
    for sd, P in ((-1, P_TOP), (1, P_BOT)):
        f.path(coins_front(sd, P), "#cbd5e1", "#475569", 0.8)
    # 도르래
    f.printed(pulley_front())
    f.path(Point(XC, YC).buffer(R_B, 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.printed(LineString([(XC, YC), (XC, YC + ARM_R)]).buffer(ARM_W / 2, 32))
    f.printed(Point(XC, ARM_R + YC).buffer(KNOB_D / 2, 48))
    f.path(Point(XC, YC).buffer(K.RING_OD / 2, 48), "#ffffff", "#c2410c", 1.0, 0.9)    # 앞 고리 Ø10
    x, y = K.hole(HOLE_PULLEY)
    f.skewer_end(x, y, HOLE_PULLEY, dy=-8.2)
    # 움직임 화살표·치수
    f.arc_arrow(XC, YC, R_O + 3.5, 150, 30)                                   # 도르래 시계 방향
    f.text(0, YC + R_O + 6.0, "시계 방향으로 돌려요", "s")
    f.line(-50, P_BOT, -50, P_TOP, "dim", True, True)
    f.text(-52, (P_TOP + P_BOT) / 2 + 2.5, "오르내림", "s", anchor="end")
    f.text(-52, (P_TOP + P_BOT) / 2 - 2.5, f"{P_TOP - P_BOT:.1f} mm", "s", anchor="end")
    # 이름표
    f.label(-R_C - B_RO_TOP + 1, P_TOP - 18, -76, 112, "왼쪽 두레박(올라와요)", anchor="start")
    f.label(R_C + B_RO_TOP - 1, P_BOT - 20, 52, 30, "오른쪽 두레박")
    f.label(R_C, P_BOT + B_BOT + B_FLOOR + 3, 56, 52, f"100원 동전 {N_COIN}개(추)", anchor="start")
    f.label(R_O - 2, YC - 6, 42, 120, "도르래", anchor="start")
    f.label(0, ARM_R + YC + 3.2, 28, 158, "손잡이", anchor="start")
    f.label(R_C, 105, 50, 90, "끈", anchor="start")
    # 범례(오른쪽)
    x0 = 735
    y = 90
    for ln in ["꼬치 자르기", f"{SK_LEN} mm × 1 (K12)",
               "", "고리", f"4 mm × {N_RING4}, 2 mm × 1 (도르래 축)",
               "", "끈", "25 cm 1줄 (지름 1.5 mm 면실)",
               "", "추", f"100원 동전 × {2 * N_COIN} (두레박마다 {N_COIN}개)",
               "", "도르래를 시계 방향으로 돌리면", "왼쪽 두레박이 올라오고", "오른쪽 두레박이 내려가요."]:
        f.text(x0, y, ln, "s", "start", px=True)
        y += 18
    # 옆에서 본 도르래 축(가로 = 앞뒤 z, 세로 = 위아래)
    f.text(735, 390, "옆에서 본 도르래 축 (왼쪽이 뒤판)", "t", "start", px=True)
    f.at(860, 530, 4.6)
    bf, bb = K.BOARD_FRONT, K.BOARD_FRONT - K.BOARD_T
    f.path(box(bb, -24, bf, 24), "#e8d3b0", "#9a7b4f", 1.2)
    f.path(box(SK_Z0, -2.5, SK_Z1, 2.5), "#d9b47a", "#6b4f2a", 0.9)
    for i in range(N_RING4):
        z0 = bf + 4 * i
        f.printed(box(z0, -5, z0 + 4, 5), 1.0, sw=0.9)
    pul = box(Z_PB, -R_O, Z_PB + W, R_O)
    for sg in (-1, 1):
        pul = pul.difference(Polygon([(ZC - GW / 2, sg * R_B), (ZC - GW / 2 - (R_O - R_B + .5), sg * (R_O + .5)),
                                      (ZC + GW / 2 + (R_O - R_B + .5), sg * (R_O + .5)), (ZC + GW / 2, sg * R_B)]))
    f.printed(pul)
    f.printed(box(Z_PB + W, -ARM_W / 2, Z_PB + W + ARM_T, ARM_R + ARM_W / 2))
    f.printed(box(Z_PB + W + ARM_T, ARM_R - KNOB_D / 2, Z_PB + W + ARM_T + KNOB_H, ARM_R + KNOB_D / 2))
    f.printed(box(Z_RING2, -5, Z_RING2 + 2, 5), 1.0, sw=0.9)
    f.path(box(SK_Z0, -2.5, bf, 2.5), "#d9b47a", "#6b4f2a", 0.9)
    f.text(bf - 3, -28.5, "뒤판", "s")
    f.text(bf + 2 * N_RING4, -9.2, f"고리 ×{N_RING4}", "s")
    f.text(ZC, -24.5, "도르래 10", "s")
    f.text(Z_RING2 + 4, -9.5, "고리 2", "s", "start")
    f.text(Z_PB + W + 6, ARM_R + ARM_W / 2 + 3.5, "팔 · 손잡이", "s")
    f.text(bf + 2 * N_RING4, 7.5, f"꼬치 {SK_LEN} mm", "s")
    return f.save("458-assembly.svg", "458 도르래 두레박 조립")


def draw_parts():
    f = K.Fig(1020, 900)
    f.text(20, 26, "458 도르래 두레박 — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)

    # ── 도르래 앞모습 ──
    f.at(150, 240, 3.8)
    title(150, 110, "도르래 앞모습")
    f.printed(affinity.translate(pulley_front(), -XC, -YC))
    f.path(Point(0, 0).buffer(R_B, 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.printed(LineString([(0, 0), (0, ARM_R)]).buffer(ARM_W / 2, 32).difference(Point(0, 0).buffer(K.TURN_D / 2, 32)))
    f.printed(Point(0, ARM_R).buffer(KNOB_D / 2, 48))
    f.path(Point(0, 0).buffer(K.TURN_D / 2, 48), "#ffffff", "#9a3412", 1.0)
    f.dimension(-R_O, -R_O - 4.5, R_O, -R_O - 4.5, f"Ø{2 * R_O:g}", off=(0, 12))
    f.label(R_HUB * 0.7, -R_HUB * 0.7, 24, -30, f"꼬치 구멍 Ø{K.TURN_D:g}", anchor="start")
    f.label(0, ARM_R + KNOB_D / 2, 18, 27, "손잡이 Ø6.5", anchor="start")
    # ── 도르래 옆모습 ──
    f.at(470, 330, 3.8)
    title(470, 190, "도르래 옆모습(뒷면이 아래)")
    side = box(-R_O, 0, R_O, W)
    zm = W / 2
    ext = R_O + 0.5
    run = ext - R_B
    for sgn in (-1, 1):
        side = side.difference(Polygon([(sgn * R_B, zm - GW / 2), (sgn * ext, zm - GW / 2 - run), (sgn * ext, zm + GW / 2 + run), (sgn * R_B, zm + GW / 2)]))
    side = unary_union([side, box(-ARM_W / 2, W, ARM_W / 2, W + ARM_T), box(-KNOB_D / 2, W + ARM_T, KNOB_D / 2, W + ARM_T + KNOB_H)])
    f.printed(side)
    f.dimension(-R_O, -4, R_O, -4, f"Ø{2 * R_O:g}", off=(0, 12))
    f.dimension(R_O + 3, 0, R_O + 3, W, "10", off=(14, 4))
    f.dimension(-R_O - 3, W, -R_O - 3, W + ARM_T + KNOB_H, "16", off=(-14, 4))
    f.text(KNOB_D / 2 + 1.5, W + ARM_T + KNOB_H - 4, "손잡이", "s", "start")
    f.text(-R_O - 1.5, 5, "V 홈", "s", anchor="end")
    f.text(0, -13.5, f"홈 바닥 Ø{2 * R_B:g}, 홈 입구 {GW + 2 * (R_O - R_B):.0f} mm, 날 {(W - GW - 2 * (R_O - R_B)) / 2:.0f} mm", "s")
    # ── 두레박 앞모습 ──
    f.at(800, 300, 4.8)
    title(800, 110, "두레박 앞모습(2개 뽑아요)")
    f.printed(bucket_shape())
    f.path(coins_front(0, 0.0), "#cbd5e1", "#475569", 0.8)
    f.path(Point(0, 0).buffer(EYE_R, 24), "#ffffff", "#9a3412", 1.0)
    f.dimension(-B_RO_TOP - 5, B_BOT, -B_RO_TOP - 5, HUB_R, f"{HUB_R - B_BOT:.1f}", off=(-14, 0))
    f.dimension(-B_RO_TOP, B_BOT - 3, B_RO_TOP, B_BOT - 3, f"Ø{2 * B_RO_TOP:g}", off=(0, 12))
    f.dimension(B_RO_TOP + 3, B_RIM, B_RO_TOP + 3, -HUB_R, f"{B_RIM * -1 - HUB_R:.1f}", off=(14, 4))
    f.label(0, 0, 10, 12, "줄 구멍 Ø3", anchor="start")
    f.label(B_RO_TOP + 3, (B_RIM - HUB_R) / 2, 25, -2, "동전 넣는 틈", anchor="start")
    f.label(-4, B_BOT + B_FLOOR + 2.5, -12, -40, f"동전 {N_COIN}개", anchor="end")
    f.text(0, B_BOT - 14, f"안지름 위 {2 * (B_RO_TOP - B_WALL):g} · 아래 {2 * (B_RO_BOT - B_WALL):g}, 벽·바닥 2 mm", "s")
    # ── 두레박 위에서 본 모습 ──
    f.at(200, 640, 4.0)
    title(200, 545, "두레박 위에서 본 모습")
    ring = Point(0, 0).buffer(B_RO_TOP, 64).difference(Point(0, 0).buffer(B_RO_TOP - B_WALL, 64))
    top = unary_union([ring, box(-B_RO_TOP + 0.3, -BAR_Z, B_RO_TOP - 0.3, BAR_Z), Point(0, 0).buffer(HUB_R, 32).intersection(box(-9, -BAR_Z, 9, BAR_Z))])
    f.path(Point(0, 0).buffer(COIN_D / 2, 64), "#cbd5e1", "#475569", 0.8)
    f.printed(top)
    f.dimension(-B_RO_TOP, -B_RO_TOP - 3, B_RO_TOP, -B_RO_TOP - 3, f"Ø{2 * B_RO_TOP:g}", off=(0, 12))
    f.dimension(B_RO_TOP + 3, -BAR_Z, B_RO_TOP + 3, BAR_Z, f"{2 * BAR_Z:g}", off=(12, 4))
    f.text(0, B_RO_TOP + 4, "가로 막대 밑으로 동전을 넣어요", "s")
    # ── 동전 넣는 법(옆모습) ──
    f.at(560, 660, 4.0)
    title(560, 545, "동전 넣는 법(가운데를 자른 모습)")
    f.text(560, 565, "가로 막대 밑 틈으로 비스듬히 밀어 넣으면 바닥에 깔려요", "s", px=True)
    sv = unary_union([Polygon([(-B_RO_TOP, B_RIM), (B_RO_TOP, B_RIM), (B_RO_BOT, B_BOT), (-B_RO_BOT, B_BOT)])
                      .difference(Polygon([(-B_RO_TOP + B_WALL, B_RIM + 1), (B_RO_TOP - B_WALL, B_RIM + 1), (B_RO_BOT - B_WALL, B_BOT + B_FLOOR), (-B_RO_BOT + B_WALL, B_BOT + B_FLOOR)])),
                      box(-BAR_Z, -HUB_R, BAR_Z, HUB_R)])
    f.printed(sv)
    for i in range(N_COIN):
        y0 = B_BOT + B_FLOOR + i * COIN_T
        f.path(box(-COIN_D / 2, y0 + 0.05, COIN_D / 2, y0 + COIN_T - 0.05), "#cbd5e1", "#475569", 0.8)
    coin_in = affinity.rotate(box(-COIN_D / 2, -COIN_T / 2, COIN_D / 2, COIN_T / 2), -20, origin=(0, 0))
    f.path(affinity.translate(coin_in, 17, (B_RIM - HUB_R) / 2 + 1), "#f1f5f9", "#475569", 0.8, 1.0, dash="2 2")
    f.line(42, B_RIM + 1, 30, B_RIM + 5, "arr", False, True)
    # ── 표 ──
    y = 790
    cols = [
        (40, ["꼬치 자르기 (지름 5 mm 대나무 꼬치)", f"{SK_LEN} mm × 1개  도르래 축", "자른 끝은 사포로 다듬어요", "",
              "멈춤 고리(공용)", f"4 mm × {N_RING4}개, 2 mm × 1개 (도르래 축에)"]),
        (420, ["사서 쓰는 것", "끈: 지름 1.5 mm 안팎 면실 끈 25 cm 1줄", f"추: 100원 동전 {2 * N_COIN}개(두레박마다 {N_COIN}개)", "",
               "뽑을 부품", "도르래+손잡이 1, 두레박 2(같은 모양)"]),
    ]
    for x, lines in cols:
        for i, ln in enumerate(lines):
            f.text(x, y + 18 * i, ln, "s", "start", px=True)
    return f.save("458-parts.svg", "458 도르래 두레박 부품")


def draw_steps():
    base = box(-77, 5.5, 77, BASE_TOP)
    ring_g = Point(XC, YC).buffer(K.RING_OD / 2, 48)
    pul_g = unary_union([pulley_front(), LineString([(XC, YC), (XC, YC + ARM_R)]).buffer(ARM_W / 2, 32), Point(XC, YC + ARM_R).buffer(KNOB_D / 2, 48)])
    b_up = [bucket_front(-1, P_TOP), bucket_front(1, P_BOT)]
    c_up = [coins_front(-1, P_TOP), coins_front(1, P_BOT)]
    pm = S_SUM / 2
    b_mid = [bucket_front(-1, pm), bucket_front(1, pm)]
    c_mid = [coins_front(-1, pm), coins_front(1, pm)]
    rope_up = LineString(rope_pts(P_TOP, P_BOT)).buffer(0.8)
    ax_stack = [("뒤판", K.BOARD_T, "board"), (f"고리4 ×{N_RING4}", 4.0 * N_RING4, "ring")]
    steps = [
        dict(cap=f"K12 구멍에 {SK_LEN} mm 꼬치를 꽂고, 4 mm 고리 {N_RING4}개를 뒤판 앞면까지 밀어 넣어요.",
             new=[ring_g], old=[base], sk=[HOLE_PULLEY], stack=ax_stack),
        dict(cap="손잡이가 앞으로 오게 도르래를 끼우고, 꼬치 끝에 2 mm 고리를 끼워요. 도르래와 0.5 mm 띄워요.",
             new=[pul_g], old=[base], sk_old=[HOLE_PULLEY],
             stack=ax_stack + [("도르래", W + ARM_T, "new"), ("", 0.5, "gap"), ("고리2", 2, "ring")]),
        dict(cap=f"두레박마다 100원 동전 {N_COIN}개를 가로 막대 밑 틈으로 눕혀 넣어요. 양쪽 똑같이 넣어요.",
             new=c_mid, old=[base, pul_g] + b_mid, sk_old=[HOLE_PULLEY],
             arrows=[(-R_C - 22, pm - 6, -R_C - 6, pm - 12), (R_C + 22, pm - 6, R_C + 6, pm - 12)]),
        dict(cap="끈을 도르래 홈에 걸고 두레박 둘을 매요. 왼쪽은 도르래 밑 1 cm 까지 올리고, 오른쪽은 바닥판에서 3 mm 띄워요.",
             new=[rope_up] + b_up, old=[base, pul_g] + c_up, sk_old=[HOLE_PULLEY]),
        dict(cap="손잡이를 천천히 돌려요. 한쪽이 올라오면 다른 쪽은 내려가요. 줄이 헛돌면 동전을 더 넣어요.",
             old=[base, pul_g, rope_up] + b_up + c_up, sk_old=[HOLE_PULLEY],
             spin=[(XC, YC, R_O + 3.5, 150, 30)],
             arrows=[(-R_C - 22, 60, -R_C - 22, 88), (R_C + 22, 88, R_C + 22, 60)]),
    ]
    return K.step_sheet("458-steps.svg", "458 도르래 두레박 — 만드는 순서", steps,
                        cols=("E", "Q"), rows=(1, 15), turn=0, per_row=3, pw=296,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def check():
    rows = []
    # 1. 줄 길이와 오르내림: 한쪽 맨 위일 때 다른 쪽 맨 아래
    p_right = S_SUM - P_TOP
    bottom_clear = (p_right + B_BOT) - BASE_TOP
    top_clear = (YC - R_O) - (P_TOP + HUB_R)
    travel = P_TOP - P_BOT
    rope_len = (YC - P_TOP) + (YC - p_right) + math.pi * R_C
    rows.append(K.row("줄 길이·오르내림", abs(p_right - P_BOT) < 1e-9 and bottom_clear >= 2.0 and top_clear >= 8.0,
                      f"맨 위 {P_TOP:.0f}·맨 아래 {P_BOT:.1f} (오르내림 {travel:.1f} mm), "
                      f"아래 두레박 바닥과 바닥판 {bottom_clear:.1f} mm, 위 두레박과 도르래 {top_clear:.1f} mm, 곧은 줄+반바퀴 {rope_len:.0f} mm"))
    rows.append(K.row("끈 길이", rope_len + 50 <= 250, f"{rope_len:.0f} + 매듭 여유 50 = {rope_len + 50:.0f} mm → 25 cm 사요"))
    # 2. 도르래 각
    th = travel / 2 / R_C
    rows.append(K.row("도르래 돌아가는 각", 60 <= th / DEG <= 170, f"±{th / DEG:.0f}° (반 바퀴 안쪽: 손잡이가 위·옆에서만 움직여요), 줄 중심 반지름 {R_C:.2f} mm"))
    # 3. 홈이 줄을 잡는가
    d_groove = R_O - R_B
    top_rope = R_C + ROPE_D / 2
    ok_groove = d_groove >= ROPE_D and top_rope <= R_O - 0.5 and all(rope_center(d) + d / 2 <= R_O - 0.3 for d in (1.0, 1.5, 2.0))
    rows.append(K.row("홈이 줄을 잡음", ok_groove,
                      f"홈 깊이 {d_groove:.1f} mm ≥ 줄 {ROPE_D} mm, 줄 윗면 {top_rope:.2f} < 바깥 {R_O} (줄 2 mm 까지 가능), 홈 입구 {GW + 2 * (R_O - R_B):.1f} mm, 날 두께 {(W - GW - 2 * (R_O - R_B)) / 2:.1f} mm"))
    # 4. 추: 줄이 헛돌지 않을 만큼 팽팽한가(캡스턴 식, 마찰계수 0.25 로 낮게 잡음)
    m_b = vol(bucket_print()) / 1000 * 1.24 * 0.55                 # PLA, 채움 20%·벽 3겹 → 꽉 찬 것의 약 55%
    m_side = m_b + N_COIN * COIN_G
    grip = m_side * (math.exp(0.25 * math.pi) - 1)                  # 헛돌기 전까지 견디는 무게 차(g)
    rows.append(K.row("추를 넣으면 줄이 헛돌지 않음", grip >= 10.0 and m_side >= 4 * m_b,
                      f"두레박 {m_b:.1f} g + 동전 {N_COIN}개 {N_COIN * COIN_G:.1f} g = 한쪽 {m_side:.1f} g. "
                      f"마찰계수 0.25 로도 무게 차 {grip:.0f} g 까지 줄이 도르래와 같이 움직여요(빈 두레박만이면 {m_b * (math.exp(0.25 * math.pi) - 1):.1f} g)"))
    # 5. 동전이 들어가는가
    in_bot = 2 * (B_RO_BOT - B_WALL)
    gap_in = (-HUB_R) - B_RIM
    leg_in = 2 * (B_RO_TOP - B_WALL)
    depth = (B_RIM - B_BOT) - B_FLOOR
    rows.append(K.row("동전 넣는 자리", in_bot >= COIN_D + 0.8 and gap_in >= 5.0 and leg_in >= COIN_D + 1.5 and depth / COIN_T >= 2 * N_COIN,
                      f"통 바닥 안지름 {in_bot:.0f} ≥ 100원 Ø{COIN_D:g}+0.8, 가로 막대 밑 틈 {gap_in:.1f} mm, 다리 사이 {leg_in:.0f} mm, "
                      f"깊이 {depth:.0f} mm 에 동전 {int(depth / COIN_T)}개까지"))
    # 6. 겹침 검사: 여러 자세
    stat = dict(board=bx(-115, 115, 3, 173, -21, -15), base=bx(-120, 120, 0, BASE_TOP, -48, 48))
    hx, hy = K.hole(HOLE_PULLEY)
    sk = mf.Manifold.cylinder(SK_Z1 - SK_Z0, K.SKEWER_D / 2, circular_segments=48).translate((hx, hy, SK_Z0))
    rings = mf.Manifold.cylinder(4.0 * N_RING4, K.RING_OD / 2, circular_segments=48).translate((XC, YC, K.BOARD_FRONT))
    ring_front = mf.Manifold.cylinder(2.0, K.RING_OD / 2, circular_segments=48).translate((XC, YC, Z_RING2))
    worst, worst_where = 0.0, ""
    poses = [P_BOT + (P_TOP - P_BOT) * i / 10 for i in range(11)]
    bk = _bucket_local(bucket_print())
    for P in poses:
        PR = S_SUM - P
        mov = dict(bucketL=bk.translate((-R_C, P, ZC)), bucketR=bk.translate((R_C, PR, ZC)), pulley=pulley_asm(pulley_deg(P)))
        names = list(mov)
        for i, a in enumerate(names):
            for b in names[i + 1:]:
                v = vol(mov[a] ^ mov[b])
                if v > worst:
                    worst, worst_where = v, f"{a}↔{b} P={P:.0f}"
            for b, mb in list(stat.items()) + [("꼬치", sk), ("뒤 고리", rings), ("앞 고리", ring_front)]:
                v = vol(mov[a] ^ mb)
                if v > worst:
                    worst, worst_where = v, f"{a}↔{b} P={P:.0f}"
    rows.append(K.row("부품 겹침 0 (11자세)", worst < 0.5, f"가장 큰 겹침 {worst:.3f} mm³ {worst_where}".rstrip()))
    gap_mid = 2 * (R_C - B_RO_TOP)
    rows.append(K.row("두 두레박 사이 틈", gap_mid >= 5.0, f"{gap_mid:.1f} mm"))
    gap_board = (ZC - B_RO_TOP) - K.BOARD_FRONT
    rows.append(K.row("두레박↔뒤판 틈", gap_board >= 4.0, f"{gap_board:.1f} mm (뒤 고리 4 mm × {N_RING4})"))
    # 7. 살 두께
    walls = dict(
        도르래_바퀴살=SPOKE_W, 도르래_바퀴테=R_B - R_WIN_OUT, 도르래_허브=R_HUB - K.TURN_D / 2, 도르래_홈날=(W - GW - 2 * (R_O - R_B)) / 2,
        두레박_벽=B_WALL, 두레박_바닥=B_FLOOR, 두레박_구멍둘레=HUB_R - EYE_R * math.sqrt(2), 두레박_다리=B_WALL)
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    pl2 = K.min_wall(unary_union([affinity.translate(pulley_front(), -XC, -YC)]).difference(K.turn_hole()))
    rows.append(K.row("살 두께 2 mm 이상", wmin >= K.MIN_WALL and (pl2 is None or pl2 >= 2.0),
                      f"가장 얇은 곳 {wmin:.2f} mm({wname}). 통 벽 {B_WALL} mm, 도르래 바퀴살 {SPOKE_W} mm, 바퀴 평면 {pl2:.1f} mm"))
    span = 2 * (B_RO_TOP - B_WALL)
    rows.append(K.row("손잡이 가로 막대를 받침 없이 뽑음", span <= 30.0, f"다리 사이 {span:.0f} mm 를 다리처럼 걸쳐 뽑아요(30 mm 이하)"))
    # 8. 축 자리, 꼬치
    on = K.name_of(*K.hole(HOLE_PULLEY)) == HOLE_PULLEY and abs(YC - hy) < 1e-9 and abs(XC - hx) < 1e-9
    over = SK_Z1 - K.BOARD_FRONT
    rows.append(K.row("축 자리가 뒤판 구멍 위", on, f"도르래 {HOLE_PULLEY}({hx:.0f}, {hy:.0f})"))
    rows.append(K.row("꼬치 길이·외팔 60 mm 이내", over <= 60.0 and SK_Z1 - (Z_RING2 + 2) >= 1.0,
                      f"{SK_LEN} mm 꼬치: 뒤판 뒷면에서 앞 고리 앞 {SK_Z1 - (Z_RING2 + 2):.1f} mm 까지, 뒤판 앞으로 {over:.0f} mm(고리·도르래가 받쳐요)"))
    # 9. 손잡이
    gap_k = (ARM_R - KNOB_D / 2) - K.RING_OD / 2
    swing = ARM_R + KNOB_D / 2
    rows.append(K.row("손잡이가 안 부딪힘", gap_k > 0 and swing < R_O, f"손잡이 돌림 반지름 {swing:.2f} < 도르래 {R_O:g}, 앞 고리와 {gap_k:.2f} mm 띄움, 손잡이 앞으로 {KNOB_H + ARM_T:.0f} mm"))
    # 10. 끼우는 틈
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05, f"도는 구멍 Ø{K.TURN_D}, 꼭 끼는 구멍 Ø{K.FIT_D}, 꼬치 Ø{K.SKEWER_D}"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각. solid = 조립 좌표(x·y 는 뒤판 구멍 좌표, z 는 뒤판 앞면에서 앞으로 잰 거리,
    뒤판은 z −6~0). 이 파일의 입체(pulley_asm·bucket_asm)는 모델 좌표(뒤판 앞면 z = K.BOARD_FRONT −15)라서 AZ 만큼 옮긴다.
    끈·동전(buy)도 입체를 만들어 add 로."""
    AZ = -K.BOARD_FRONT                            # 15: 모델 z → 조립 z
    px, py = K.hole(HOLE_PULLEY)                   # K12 = (XC, YC) = (0, 130)

    def sk(name, front):
        """꼬치: 뒤판 뒷면부터 구멍 name 에 꽂고 앞으로 front 나옴(check() 꼬치와 같음)"""
        x, y = K.hole(name)
        return mf.Manifold.cylinder(front + K.BOARD_T, K.SKEWER_D / 2, K.SKEWER_D / 2, 48).translate((x, y, -K.BOARD_T))

    def ring(x, y, d0, t):
        """멈춤 고리: 뒤판 앞면에서 d0 떨어진 자리에 두께 t"""
        return (mf.Manifold.cylinder(t, K.RING_OD / 2, K.RING_OD / 2, 48)
                - mf.Manifold.cylinder(t + 2.0, K.RING_D / 2, K.RING_D / 2, 48).translate((0.0, 0.0, -1.0))).translate((x, y, d0))

    def mv(m):
        """모델 좌표 입체 → 조립 좌표(뒤판 앞면 = 0)"""
        return m.translate((0.0, 0.0, AZ))

    def coin(side, P, i):
        """두레박 바닥에 깔린 동전 하나(조립 좌표). 눕혀 깔리므로 축이 y"""
        y0 = P + B_BOT + B_FLOOR + i * COIN_T
        c = mf.Manifold.cylinder(COIN_T - 0.05, COIN_D / 2, COIN_D / 2, 64).rotate((-90, 0, 0))
        return c.translate((side * R_C, y0 + COIN_T - 0.05, ZC + AZ))

    def rope():
        """끈 입체(가는 관, 반지름 0.9): 왼쪽 두레박 매듭 → 도르래 홈 반 바퀴(R_C, z = ZC) → 오른쪽 매듭"""
        zg = ZC + AZ
        pts = rope_pts(P_TOP, P_BOT)
        ball = lambda q: mf.Manifold.sphere(0.9, 32).translate((q[0], q[1], zg))
        m = None
        for a, b in zip(pts, pts[1:]):
            cap = mf.Manifold.batch_hull([ball(a), ball(b)])
            m = cap if m is None else m + cap
        return m

    front = SK_LEN - K.BOARD_T                     # 34: 꼬치가 뒤판 앞으로 나오는 길이
    d_frt = Z_RING2 - K.BOARD_FRONT                # 30.5: 앞 고리 자리
    coin_lb = "100원 동전(추)"
    coins = [dict(kind="buy", label=coin_lb, solid=coin(sd, P, i)) for sd, P in ((-1, P_TOP), (1, P_BOT)) for i in range(N_COIN)]
    return dict(
        turn=0,                                    # 서 있는 그대로(뒤판이 뒤, 바닥판이 아래)
        view=dict(az=-28, el=18, zoom=1.0),
        steps=[
            dict(text="무대를 그대로 세워 둬요. 뒤판이 똑바로 서고 바닥판이 바닥에 깔려요. "
                      "도르래와 두레박이 보이는 앞쪽에서 만들어요.", add=[]),
            dict(text=f"도르래 축부터 만들어요. K12 구멍에 {SK_LEN} mm 꼬치를 뒤에서 꼭 끼워요. "
                      f"두꺼운 고리(4 mm) {N_RING4}개를 뒤판 앞면까지 붙여 차곡차곡 밀어 넣어요(두레박이 뒤판에 닿지 않게 16 mm 띄워요).",
                 add=[dict(kind="skewer", len=SK_LEN, at=HOLE_PULLEY, solid=sk(HOLE_PULLEY, front))]
                     + [dict(kind="ring", t=4, solid=ring(px, py, 4.0 * i, 4)) for i in range(N_RING4)]),
            dict(text="도르래를 손잡이가 앞으로 나오게 꼬치에 끼우고, 꼬치 끝에 얇은 고리(2 mm) 1개를 밀어 넣어요. "
                      "고리와 도르래 사이를 0.5 mm 띄워 도르래가 잘 돌게 해요.",
                 add=[dict(kind="print", file="458-pulley.stl", solid=mv(pulley_asm(pulley_deg(P_TOP)))),
                      dict(kind="ring", t=2, solid=ring(px, py, d_frt, 2))]),
            dict(text=f"두레박 둘에 100원 동전을 {N_COIN}개씩 넣어요. 손잡이 가로 막대 밑 틈으로 눕혀 밀어 넣으면 바닥에 깔려요. "
                      "동전이 줄을 팽팽하게 해서 줄이 도르래에서 헛돌지 않아요.",
                 add=[dict(kind="print", file="458-bucket.stl", solid=mv(bucket_asm(-1, P_TOP))),
                      dict(kind="print", file="458-bucket.stl", solid=mv(bucket_asm(1, P_BOT)))] + coins),
            dict(text="끈 한 줄(25 cm)을 도르래 홈에 걸치고 양 끝을 두레박 줄 구멍에 매요. "
                      "왼쪽 두레박은 도르래 밑 1 cm 까지 올리고, 오른쪽 두레박은 바닥판에서 3 mm 띄워요.",
                 add=[dict(kind="buy", label="끈(지름 1.5 mm 면실) 25 cm", solid=rope())]),
            dict(text="도르래 손잡이를 천천히 돌려요. 한쪽 두레박이 올라오면 다른 쪽은 내려가요. "
                      "줄이 헛돌면 두레박마다 동전을 한 개씩 더 넣어요.", add=[]),
        ])
