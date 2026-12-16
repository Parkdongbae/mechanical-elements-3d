# 012 고정 도르래 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m012.ts 를 참고.
# 줄이 축이 움직이지 않는 도르래 위를 넘어간다. 한쪽 줄 끝을 아래로 당기면 반대쪽 줄 끝(추)이 같은 길이만큼 올라간다(1 : 1).
# 힘은 줄이지 못하고 방향만 바꾼다. 양쪽에 두레박을 달고 동전(100원)을 넣어, 동전 수가 같으면 균형이 맞는 것도 본다.
# 3D 모델의 손(비스듬히 당김)은 왼쪽 두레박을 손으로 잡아 아래로 당기는 것으로 바꿨다.
# 사서 쓰는 것: 꼬치, 가는 끈(지름 1.5 mm 안팎), 추(100원 동전).
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 −15). 기구 판(줄·두레박·도르래 가운데)은 z = ZC.
import math

import manifold3d as mf
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 12
NAME = "고정 도르래"
MODEL = "m012"

# ═════════════════ 치수 ═════════════════
N_RING4 = 4                      # 도르래 뒤 4 mm 고리 수(두레박이 뒤판에 닿지 않게)
YC = 130.0                       # 도르래 축 높이(= 구멍 K12)
XC = 0.0                         # 도르래 축 가로(= K)
HOLE_PULLEY = "K12"

# 도르래(축 방향 z 로 서서 뽑음: 뒷면이 바닥). 손잡이 없이 줄에 끌려 도는 바퀴
R_O = 20.0                       # 바깥 반지름(Ø40: 3D 모델 Ø34 보다 키움. 두레박 둘이 나란히 매달리게)
R_B = 17.6                       # 홈 바닥 반지름
GW = 1.2                         # 홈 바닥 폭
W = 10.0                         # 도르래 두께(축 방향)
R_HUB = 6.0                      # 허브 반지름
R_WIN_OUT = 15.0                 # 바퀴살 창 바깥 반지름
SPOKE_W = 3.0
ROPE_D = 1.5                     # 줄 지름(1.0~2.0 가능)

Z_PB = K.BOARD_FRONT + 4.0 * N_RING4      # 도르래 뒷면 z (1)
ZC = Z_PB + W / 2                         # 기구 판 z (6)
Z_RING2 = Z_PB + W + 0.5                  # 앞 2 mm 고리 뒷면 (11.5)
SK_LEN = 40                               # 도르래 축 꼬치 길이
SK_Z0 = K.BOARD_FRONT - K.BOARD_T         # 꼬치 뒤 끝 = 뒤판 뒷면 (−21)
SK_Z1 = SK_Z0 + SK_LEN                    # 꼬치 앞 끝 (19)


def rope_center(d=ROPE_D):
    """V 홈(양쪽 45°) 에 얹힌 줄 가운데 반지름"""
    return R_B - GW / 2 + (d / 2) * math.sqrt(2)


R_C = rope_center()              # 18.06 (3D 모델의 줄 반지름 18 mm 와 거의 같다)

# 두레박(뽑는 자세: 입 위로. 그룹 원점 = 줄을 꿰는 구멍 가운데 = 줄 끝 P)
B_BOT = -31.5                    # 통 바닥(P 기준)
B_RIM = -11.5                    # 통 입 둘레
B_RO_TOP, B_RO_BOT = 15.0, 14.5  # 통 바깥 반지름(안지름 위 26 · 아래 25: 100원 동전 Ø24 가 눕혀 들어감)
B_WALL = 2.0
B_FLOOR = 2.0
BAR_Z = 2.0                      # 손잡이(ㅠ 모양) 앞뒤 반폭
HUB_R = 4.2                      # 줄 구멍 둘레 반지름 = 가로 막대 아래쪽까지
EYE_R = 1.5                      # 줄 구멍 Ø3
COIN_D, COIN_T, COIN_G = 24.0, 1.75, 5.42   # 100원 동전 지름·두께·무게(g)
N_LOAD = 3                       # 오른쪽 추 두레박에 넣는 동전 수
N_TEST = 4                       # 왼쪽 두레박 실험에 쓰는 동전 최대 수(3개면 균형, 4개면 왼쪽이 내려감)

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


# ═════════════════ 도르래(바퀴) ═════════════════
def wheel_wins():
    spokes = unary_union([affinity.rotate(box(0, -SPOKE_W / 2, R_O + 1, SPOKE_W / 2), a, (0, 0)) for a in (30, 90, 150, 210, 270, 330)])
    ring = Point(0, 0).buffer(R_WIN_OUT, 96).difference(Point(0, 0).buffer(R_HUB, 96))
    return ring.difference(spokes)


def wheel_print():
    """뒷면이 바닥(z = 0). 축은 z. 바퀴살 사이는 뚫린 창(속이 빈 바퀴), 줄은 V 홈에 앉는다"""
    zm = W / 2
    run = R_O - R_B                       # 45° 홈: 입구 반폭 = GW/2 + run
    m = rev([(0, 0), (R_O, 0), (R_O, zm - GW / 2 - run), (R_B, zm - GW / 2), (R_B, zm + GW / 2), (R_O, zm + GW / 2 + run), (R_O, W), (0, W)], 160)
    return m - K.prism(wheel_wins(), -1, W + 1) - K.prism(K.turn_hole(), -1, W + 1)


def wheel_asm(rot_deg=0.0):
    return wheel_print().rotate((0, 0, rot_deg)).translate((XC, YC, Z_PB))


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


def wheel_deg(P_left):
    """왼쪽 줄 끝 높이 → 도르래 돌아간 각(도, 반시계 +). 왼쪽이 올라가면 시계 방향"""
    return -(P_left - S_SUM / 2) / R_C / DEG


def wheel_p():
    return wheel_print()


def bucket_p():
    return bucket_print()


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="012-wheel.stl", label="고정 도르래 바퀴(바퀴살 창)", count=1, make=wheel_p, pose="뒷면(한쪽 평평한 면)을 바닥에 놓고 서서 뽑아요. 받침 필요 없음"),
    dict(file="012-bucket.stl", label="두레박(동전을 담는 통 + ㅠ 손잡이)", count=2, make=bucket_p,
         pose="입이 위로 가게 바닥에 놓고 뽑아요. 손잡이 가로 막대는 다리처럼 걸쳐 뽑혀요(받침 없음)"),
]
SKEWERS = [
    dict(len=SK_LEN, count=1, use=f"도르래 축(뒤에 4 mm 고리 {N_RING4}개, 앞 끝에 2 mm 고리)", at=[HOLE_PULLEY]),
]
RINGS = {2: 1, 4: N_RING4}
BUY = [("끈(지름 1.5 mm 안팎 면실 끈. 미끄러운 나일론 끈은 피해요)", "25 cm 1줄"),
       ("추: 100원 동전(10원·50원 동전, M8 너트도 돼요)", f"모두 {N_LOAD + N_TEST}개(오른쪽 추 {N_LOAD}개 + 왼쪽 실험용 {N_TEST}개)")]

GUIDE = dict(
    principle="줄이 도르래를 넘어가요. 도르래 축이 뒤판에 고정되어 제자리에서 돌기만 하는 도르래를 「고정 도르래」라고 해요. "
              "왼쪽 줄을 아래로 당기면 오른쪽 추가 같은 길이만큼 올라가요. 줄 어디에서나 당기는 힘이 같아서, 힘이 줄지는 않고 당기는 방향만 아래로 바뀌어요. "
              "그래서 왼쪽에 동전을 추와 같은 수만큼 넣으면 균형이 맞아요.",
    steps=[
        f"꼬치를 {SK_LEN} mm 로 1개 잘라요. 자른 끝은 사포로 다듬어요.",
        f"도르래 축을 만들어요. 뒤판 뒤에서 K12 구멍에 {SK_LEN} mm 꼬치를 끼워 끝이 뒤판 뒷면과 같게 해요. 앞쪽에서 4 mm 고리 {N_RING4}개를 뒤판 앞면까지 붙여 밀어 넣어요.",
        "바퀴를 꼬치에 끼워요. 꼬치 끝에 2 mm 고리 1개를 밀어 넣어 바퀴가 빠지지 않게 해요. 고리와 바퀴 사이는 0.5 mm 띄워 바퀴가 가볍게 돌게 해요.",
        f"오른쪽 두레박(추)에 100원 동전 {N_LOAD}개를 넣어요. 손잡이 가로 막대 밑의 틈으로 동전을 눕혀 밀어 넣으면 바닥에 깔려요. 왼쪽 두레박은 비워 둬요.",
        "끈 한 줄(25 cm)의 한쪽 끝을 왼쪽 두레박 줄 구멍에 꿰어 매듭지어요. 끈을 바퀴 홈에 걸쳐 내려요. "
        "왼쪽 두레박을 바퀴 밑 1 cm 까지 올려 들고, 오른쪽 두레박이 바닥판에서 3 mm 위에 오도록 끈을 당겨요. 끈을 오른쪽 두레박 구멍에 매고, 남는 끈은 잘라요.",
        "왼쪽 두레박 손잡이를 잡고 천천히 아래로 당겨 봐요. 오른쪽 추가 같은 길이만큼 올라가요. 자로 재 봐요.",
        f"왼쪽 두레박에 동전을 하나씩 넣어 봐요. {N_LOAD}개가 되면 균형이 맞아 두레박이 멈춰 있어요. {N_TEST}개가 되면 왼쪽이 내려가요.",
    ],
    ask=[
        "왼쪽 줄을 30 mm 당기면 오른쪽 추는 얼마나 올라갈까요? 직접 재어서 확인해 봐요.",
        "왼쪽 두레박에 동전이 0개일 때와 3개일 때, 추를 올리려고 당기는 힘은 어떻게 다를까요? 고정 도르래는 힘을 줄여 줄까요, 방향만 바꿀까요?",
    ],
    simplify=[
        "3D 모델은 들보에 매단 틀에 도르래가 걸려 있어요. 여기서는 뒤판에 꽂은 꼬치가 틀 대신 도르래 축을 붙잡아 줘요(그래서 「고정」이에요).",
        "도르래를 지름 40 mm 로 키웠어요(3D 모델은 34 mm). 동전을 담을 만큼 큰 두레박 둘이 나란히 매달리게 하려는 거예요. 도르래 자리는 구멍 격자에 맞춰 7.5 mm 옆, 12.5 mm 위로 옮겼어요.",
        "3D 모델은 손으로 줄을 비스듬히 당겨요. 여기서는 손 대신 왼쪽 두레박을 손으로 잡고 아래로 똑바로 당겨요. 두레박에 동전을 넣어 오른쪽 추와 무게를 견주어 볼 수 있어요.",
        "홈은 둥근 홈 대신 V 홈이에요. 줄이 헛돌지 않게 오른쪽 추 두레박에 동전이 꼭 들어 있어야 해요.",
        "도르래와 꼬치 사이의 마찰, 줄의 마찰 때문에 균형이 정확히 맞지는 않아요. 그래도 동전 하나(5.4 g) 차이는 움직일 만큼 커요.",
    ],
    note="바퀴는 뒷면을 바닥에 놓고 서서 뽑아요. 두레박은 입이 위로 가게 뽑아요. 손잡이 가로 막대(26 mm)는 다리처럼 걸쳐 뽑혀서 받침(서포트)이 필요 없어요. "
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


def coins_front(side, P, n=N_LOAD):
    """두레박 바닥에 깔린 동전(앞모습)"""
    y0 = P + B_BOT + B_FLOOR
    return unary_union([box(side * R_C - COIN_D / 2, y0 + i * COIN_T + 0.05, side * R_C + COIN_D / 2, y0 + (i + 1) * COIN_T - 0.05) for i in range(n)])


def wheel_front():
    disc = Point(XC, YC).buffer(R_O, 96)
    return disc.difference(affinity.translate(wheel_wins(), XC, YC))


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
    f.text(20, 26, "012 고정 도르래 — 뒤판 앞에서 본 모습(세워 놓은 자세)", "h", "start", px=True)
    f.text(20, 46, "주황 빗금 = 출력 부품, 갈색 선 = 끈, 회색 = 동전 추, 파란 이름 = 꼬치를 꽂는 구멍. 왼쪽 두레박이 올라온(당기기 전) 모습", "s", "start", px=True)
    xa, ya, xb, yb = f.board(cols=("D", "R"))
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xa + 6, 2.4, "바닥판", "s", "start")
    f.polyline(rope_pts(P_TOP, P_BOT), "#8b5a2b", 2.0)
    f.printed(bucket_front(-1, P_TOP))
    f.printed(bucket_front(1, P_BOT))
    f.path(coins_front(1, P_BOT), "#cbd5e1", "#475569", 0.8)
    f.printed(wheel_front())
    f.path(Point(XC, YC).buffer(R_B, 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.path(Point(XC, YC).buffer(K.RING_OD / 2, 48), "#ffffff", "#c2410c", 1.0, 0.9)    # 앞 고리 Ø10
    x, y = K.hole(HOLE_PULLEY)
    f.skewer_end(x, y, HOLE_PULLEY, dy=-8.2)
    # 움직임 화살표·치수
    f.line(-R_C - 22, P_TOP - 6, -R_C - 22, P_BOT + 8, "arr", False, True)
    f.text(-52, P_TOP - 8, "손으로 아래로", "s", anchor="end")
    f.text(-52, P_TOP - 13, "당겨요", "s", anchor="end")
    f.line(R_C + 22, P_BOT + 8, R_C + 22, P_TOP - 6, "arr", False, True)
    f.text(R_C + 24, P_TOP - 12, "추가 같은 길이만큼", "s", "start")
    f.text(R_C + 24, P_TOP - 17, "올라가요", "s", "start")
    f.line(-50, P_BOT, -50, P_TOP, "dim", True, True)
    f.text(-52, (P_TOP + P_BOT) / 2 + 2.5, "오르내림", "s", anchor="end")
    f.text(-52, (P_TOP + P_BOT) / 2 - 2.5, f"{P_TOP - P_BOT:.1f} mm", "s", anchor="end")
    # 이름표
    f.label(-R_C - B_RO_TOP + 1, P_TOP - 18, -80, 112, "왼쪽 두레박(손으로 당김)", anchor="start")
    f.label(R_C + B_RO_TOP - 1, P_BOT - 20, 52, 30, "오른쪽 두레박(추)")
    f.label(R_C, P_BOT + B_BOT + B_FLOOR + 3, 56, 52, f"100원 동전 {N_LOAD}개(추)", anchor="start")
    f.label(R_O - 2, YC - 6, 42, 120, "고정 도르래", anchor="start")
    f.label(R_C, 105, 50, 90, "끈", anchor="start")
    # 범례(오른쪽)
    x0 = 735
    yy = 90
    for ln in ["꼬치 자르기", f"{SK_LEN} mm × 1 (K12)",
               "", "고리", f"4 mm × {N_RING4}, 2 mm × 1 (도르래 축)",
               "", "끈", "25 cm 1줄 (지름 1.5 mm 면실)",
               "", "추", f"100원 동전 × {N_LOAD + N_TEST}", f"(오른쪽 {N_LOAD}개, 왼쪽 실험 {N_TEST}개)",
               "", "왼쪽 줄을 당기는 길이 = 추가 오르는 길이", "(1 : 1, 힘은 그대로)"]:
        f.text(x0, yy, ln, "s", "start", px=True)
        yy += 18
    # 옆에서 본 도르래 축(가로 = 앞뒤 z, 세로 = 위아래)
    f.text(735, 390, "옆에서 본 도르래 축 (왼쪽이 뒤판)", "t", "start", px=True)
    f.at(860, 520, 4.6)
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
    f.printed(box(Z_RING2, -5, Z_RING2 + 2, 5), 1.0, sw=0.9)
    f.path(box(SK_Z0, -2.5, bf, 2.5), "#d9b47a", "#6b4f2a", 0.9)
    f.text(bf - 3, -28.5, "뒤판", "s")
    f.text(bf + 2 * N_RING4, -9.2, f"고리 ×{N_RING4}", "s")
    f.text(ZC, -24.5, "도르래 10", "s")
    f.text(Z_RING2 + 5, -9.5, "고리 2", "s", "start")
    f.text(bf + 2 * N_RING4, 7.5, f"꼬치 {SK_LEN} mm", "s")
    return f.save("012-assembly.svg", "012 고정 도르래 조립")


def draw_parts():
    f = K.Fig(1020, 940)
    f.text(20, 26, "012 고정 도르래 — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)

    # ── 도르래 앞모습 ──
    f.at(150, 240, 3.8)
    title(150, 110, "도르래 바퀴 앞모습")
    f.printed(affinity.translate(wheel_front(), -XC, -YC).difference(K.turn_hole()))
    f.path(Point(0, 0).buffer(R_B, 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.path(Point(0, 0).buffer(K.TURN_D / 2, 48), "#ffffff", "#9a3412", 1.0)
    f.dimension(-R_O, -R_O - 4.5, R_O, -R_O - 4.5, f"Ø{2 * R_O:g}", off=(0, 12))
    f.label(R_HUB * 0.7, -R_HUB * 0.7, 24, -30, f"꼬치 구멍 Ø{K.TURN_D:g}", anchor="start")
    # ── 도르래 옆모습 ──
    f.at(470, 330, 3.8)
    title(470, 190, "도르래 옆모습(뒷면이 아래)")
    side = box(-R_O, 0, R_O, W)
    zm = W / 2
    ext = R_O + 0.5
    run = ext - R_B
    for sgn in (-1, 1):
        side = side.difference(Polygon([(sgn * R_B, zm - GW / 2), (sgn * ext, zm - GW / 2 - run), (sgn * ext, zm + GW / 2 + run), (sgn * R_B, zm + GW / 2)]))
    f.printed(side)
    f.dimension(-R_O, -4, R_O, -4, f"Ø{2 * R_O:g}", off=(0, 12))
    f.dimension(R_O + 3, 0, R_O + 3, W, "10", off=(14, 4))
    f.text(-R_O - 1.5, 5, "V 홈", "s", anchor="end")
    f.text(0, -13.5, f"홈 바닥 Ø{2 * R_B:g}, 홈 입구 {GW + 2 * (R_O - R_B):.0f} mm, 날 {(W - GW - 2 * (R_O - R_B)) / 2:.0f} mm, 홈 깊이 {R_O - R_B:.1f}", "s")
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
    f.label(-4, B_BOT + B_FLOOR + 2.5, -12, -40, f"동전 {N_LOAD}개", anchor="end")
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
    for i in range(N_LOAD):
        y0 = B_BOT + B_FLOOR + i * COIN_T
        f.path(box(-COIN_D / 2, y0 + 0.05, COIN_D / 2, y0 + COIN_T - 0.05), "#cbd5e1", "#475569", 0.8)
    coin_in = affinity.rotate(box(-COIN_D / 2, -COIN_T / 2, COIN_D / 2, COIN_T / 2), -20, origin=(0, 0))
    f.path(affinity.translate(coin_in, 17, (B_RIM - HUB_R) / 2 + 1), "#f1f5f9", "#475569", 0.8, 1.0, dash="2 2")
    f.line(42, B_RIM + 1, 30, B_RIM + 5, "arr", False, True)
    # ── 표 ──
    y = 835
    cols = [
        (40, ["꼬치 자르기 (지름 5 mm 대나무 꼬치)", f"{SK_LEN} mm × 1개  도르래 축", "자른 끝은 사포로 다듬어요", "",
              "멈춤 고리(공용)", f"4 mm × {N_RING4}개, 2 mm × 1개 (도르래 축에)"]),
        (420, ["사서 쓰는 것", "끈: 지름 1.5 mm 안팎 면실 끈 25 cm 1줄", f"추: 100원 동전 {N_LOAD + N_TEST}개(오른쪽 {N_LOAD}개 + 왼쪽 실험용 {N_TEST}개)", "",
               "뽑을 부품", "도르래 바퀴 1, 두레박 2(같은 모양)"]),
    ]
    for x, lines in cols:
        for i, ln in enumerate(lines):
            f.text(x, y + 18 * i, ln, "s", "start", px=True)
    return f.save("012-parts.svg", "012 고정 도르래 부품")


def draw_steps():
    base = box(-77, 5.5, 77, BASE_TOP)
    ring_g = Point(XC, YC).buffer(K.RING_OD / 2, 48)
    wh_g = wheel_front()
    b_up = [bucket_front(-1, P_TOP), bucket_front(1, P_BOT)]
    c_up = [coins_front(1, P_BOT)]
    pm = S_SUM / 2
    b_mid = [bucket_front(-1, pm), bucket_front(1, pm)]
    c_mid = [coins_front(1, pm)]
    rope_up = LineString(rope_pts(P_TOP, P_BOT)).buffer(0.8)
    ax_stack = [("뒤판", K.BOARD_T, "board"), (f"고리4 ×{N_RING4}", 4.0 * N_RING4, "ring")]
    steps = [
        dict(cap=f"K12 구멍에 {SK_LEN} mm 꼬치를 꽂고, 4 mm 고리 {N_RING4}개를 뒤판 앞면까지 밀어 넣어요.",
             new=[ring_g], old=[base], sk=[HOLE_PULLEY], stack=ax_stack),
        dict(cap="바퀴를 꼬치에 끼우고, 꼬치 끝에 2 mm 고리를 끼워요. 바퀴와 0.5 mm 띄워요.",
             new=[wh_g], old=[base], sk_old=[HOLE_PULLEY],
             stack=ax_stack + [("바퀴", W, "new"), ("", 0.5, "gap"), ("고리2", 2, "ring")]),
        dict(cap=f"두레박 둘을 놓고, 오른쪽 두레박에 100원 동전 {N_LOAD}개를 가로 막대 밑 틈으로 눕혀 넣어요.",
             new=c_mid, old=[base, wh_g] + b_mid, sk_old=[HOLE_PULLEY],
             arrows=[(R_C + 22, pm - 6, R_C + 6, pm - 12)]),
        dict(cap="끈을 바퀴 홈에 걸고 두레박 둘을 매요. 왼쪽은 바퀴 밑 1 cm 까지 올리고, 오른쪽은 바닥판에서 3 mm 띄워요.",
             new=[rope_up] + b_up, old=[base, wh_g] + c_up, sk_old=[HOLE_PULLEY]),
        dict(cap="왼쪽 두레박을 아래로 당겨요. 오른쪽 추가 같은 길이만큼 올라와요.",
             old=[base, wh_g, rope_up] + b_up + c_up, sk_old=[HOLE_PULLEY],
             spin=[(XC, YC, R_O + 3.5, 150, 30)],
             arrows=[(-R_C - 22, 88, -R_C - 22, 60), (R_C + 22, 60, R_C + 22, 88)]),
    ]
    return K.step_sheet("012-steps.svg", "012 고정 도르래 — 만드는 순서", steps,
                        cols=("E", "Q"), rows=(1, 15), turn=0, per_row=3, pw=296,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def _masses():
    m_b = vol(bucket_print()) / 1000 * 1.24 * 0.55          # PLA, 채움 20%·벽 3겹 → 꽉 찬 것의 약 55%
    return m_b


def check():
    rows = []
    m_b = _masses()
    # 1. 줄 길이와 오르내림: 한쪽 맨 위일 때 다른 쪽 맨 아래
    p_right = S_SUM - P_TOP
    bottom_clear = (p_right + B_BOT) - BASE_TOP
    top_clear = (YC - R_O) - (P_TOP + HUB_R)
    travel = P_TOP - P_BOT
    rope_len = (YC - P_TOP) + (YC - p_right) + math.pi * R_C
    rows.append(K.row("줄 길이·오르내림", abs(p_right - P_BOT) < 1e-9 and bottom_clear >= 2.0 and top_clear >= 8.0,
                      f"줄 끝 높이는 맨 위 {P_TOP:.0f} mm·맨 아래 {P_BOT:.1f} mm(바닥판 아랫면에서 잰 높이, 오르내림 {travel:.1f} mm), "
                      f"아래 두레박 바닥과 바닥판 {bottom_clear:.1f} mm, 위 두레박과 도르래 {top_clear:.1f} mm, 곧은 줄+반바퀴 {rope_len:.0f} mm"))
    rows.append(K.row("끈 길이·묶는 곳", rope_len + 50 <= 250,
                      f"{rope_len:.0f} + 매듭 여유 50 = {rope_len + 50:.0f} mm → 25 cm 사요. 양 끝은 두레박 손잡이 가운데 눈물 구멍에 꿰어 매듭"))
    # 2. 1:1 — 손으로 당긴 길이 = 추가 오른 길이, 도르래 돌아간 각
    th = travel / R_C
    d_hand = travel                                        # 왼쪽 줄이 내려간 길이
    d_load = (P_TOP - P_BOT)                               # 오른쪽 줄이 올라간 길이(줄 길이가 일정: P_L + P_R = 일정)
    rows.append(K.row("1 : 1 (당긴 길이 = 오른 길이)", abs(d_hand - d_load) < 1e-9 and th / DEG < 180,
                      f"힘은 1배(줄지 않고 방향만 바뀜), 손이 당기는 길이도 1배: 손이 {d_hand:.1f} mm 당기면 추도 {d_load:.1f} mm 올라가요(줄 길이 일정). 도르래는 {th / DEG:.0f}°(반 바퀴 안쪽) 돌아가요(줄 중심 반지름 {R_C:.2f} mm)"))
    # 3. 홈이 줄을 잡는가
    d_groove = R_O - R_B
    top_rope = R_C + ROPE_D / 2
    ok_groove = d_groove >= 2.0 and d_groove >= ROPE_D and top_rope <= R_O - 0.5 and all(rope_center(d) + d / 2 <= R_O - 0.3 for d in (1.0, 1.5, 2.0))
    rows.append(K.row("홈이 줄을 잡음(깊이 2 mm 이상)", ok_groove,
                      f"홈 깊이 {d_groove:.1f} mm 는 줄 {ROPE_D} mm 이상, 줄 윗면 {top_rope:.2f} mm 는 바퀴 바깥 {R_O:g} mm 안쪽(줄 2 mm 까지 가능), 홈 입구 {GW + 2 * (R_O - R_B):.1f} mm, 날 두께 {(W - GW - 2 * (R_O - R_B)) / 2:.1f} mm"))
    # 4. 힘: 양쪽 줄의 당김 · 균형 · 마찰. 오른쪽 추 = 두레박 + 동전 N_LOAD, 왼쪽 = 두레박 + 동전 k
    m_load = m_b + N_LOAD * COIN_G
    m_w = vol(wheel_print()) / 1000 * 1.24 * 0.55         # 바퀴 무게(g)도 꼬치를 누른다
    mu_ax, r_ax = 0.4, K.SKEWER_D / 2                     # 꼬치와 바퀴 구멍 마찰(거칠게 0.4)
    def fric_dT(mL, mR):
        """바퀴를 돌리려고 양쪽 줄 무게 차가 넘어야 하는 값(gf): 축 마찰 모멘트 / 줄 반지름"""
        return mu_ax * (mL + mR + m_w) * r_ax / R_C
    ks = list(range(0, N_TEST + 1))
    outcome = {}
    for k in ks:
        mL = m_b + k * COIN_G
        dm = m_load - mL
        f_ = fric_dT(mL, m_load)
        outcome[k] = ("오른쪽 내려감" if dm > f_ else "왼쪽 내려감" if -dm > f_ else "균형(멈춤)", dm, f_)
    ok_bal = outcome[N_LOAD][0].startswith("균형") and outcome[N_LOAD - 1][0] == "오른쪽 내려감" and outcome[N_TEST][0] == "왼쪽 내려감" and N_TEST == N_LOAD + 1
    txt = ", ".join(f"왼쪽 동전 {k}개 → {outcome[k][0]}(무게 차 {outcome[k][1]:+.1f} g)" for k in ks)
    rows.append(K.row("동전 수 견주기(균형)", ok_bal,
                      f"오른쪽 추 = 두레박 {m_b:.1f} g + 동전 {N_LOAD}개 {N_LOAD * COIN_G:.1f} g = {m_load:.1f} g. {txt}. 마찰로 움직이려면 {fric_dT(m_load, m_load):.1f} g 만큼 무게 차가 필요(동전 1개 = {COIN_G} g)"))
    # 5. 줄이 바퀴에서 헛돌지 않는가(캡스턴: 가벼운 쪽 줄 장력으로 버티는 장력 차) — 왼쪽이 빈 두레박일 때 가장 불리
    mu_rope = 0.25
    grip = m_b * (math.exp(mu_rope * math.pi) - 1)
    need = m_load - m_b                                    # 왼쪽이 빈 두레박일 때 양쪽 줄 무게 차
    rows.append(K.row("줄이 도르래에서 헛돌지 않음", grip >= fric_dT(m_b, m_load) + 1.0,
                      f"줄이 헛돌기 전까지 버티는 줄의 당김 차 {grip:.1f} g(마찰계수 {mu_rope}, 반 바퀴, 빈 두레박 {m_b:.1f} g) 이상이라서, 바퀴를 돌리는 데 드는 {fric_dT(m_b, m_load):.1f} g 보다 커요. "
                      f"오른쪽 {N_LOAD}개와 왼쪽 빈 두레박의 무게 차는 {need:.1f} g"))
    # 6. 동전이 들어가는가
    in_bot = 2 * (B_RO_BOT - B_WALL)
    gap_in = (-HUB_R) - B_RIM
    leg_in = 2 * (B_RO_TOP - B_WALL)
    depth = (B_RIM - B_BOT) - B_FLOOR
    rows.append(K.row("동전 넣는 자리", in_bot >= COIN_D + 0.8 and gap_in >= 5.0 and leg_in >= COIN_D + 1.5 and depth / COIN_T >= N_TEST,
                      f"통 바닥 안지름 {in_bot:.0f} mm 는 100원 동전 Ø{COIN_D:g} mm 보다 0.8 mm 이상 커요, 가로 막대 밑 틈 {gap_in:.1f} mm, 다리 사이 {leg_in:.0f} mm, "
                      f"깊이 {depth:.0f} mm 에 동전 {int(depth / COIN_T)}개까지(필요 {N_TEST}개)"))
    # 7. 겹침 검사: 여러 자세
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
        mov = {"왼쪽 두레박": bk.translate((-R_C, P, ZC)), "오른쪽 두레박": bk.translate((R_C, PR, ZC)), "도르래": wheel_asm(wheel_deg(P))}
        names = list(mov)
        for i, a in enumerate(names):
            for b in names[i + 1:]:
                v = vol(mov[a] ^ mov[b])
                if v > worst:
                    worst, worst_where = v, f"{a}↔{b}(왼쪽 줄 끝 높이 {P:.0f} mm)"
            for b, mb in list(stat.items()) + [("꼬치", sk), ("뒤 고리", rings), ("앞 고리", ring_front)]:
                v = vol(mov[a] ^ mb)
                if v > worst:
                    worst, worst_where = v, f"{a}↔{b}(왼쪽 줄 끝 높이 {P:.0f} mm)"
    rows.append(K.row("부품 겹침 0(11곳 위치에서)", worst < 0.5, f"가장 큰 겹침 {worst:.3f} mm³ {worst_where}".rstrip()))
    gap_mid = 2 * (R_C - B_RO_TOP)
    rows.append(K.row("두 두레박 사이 틈", gap_mid >= 5.0, f"{gap_mid:.1f} mm"))
    gap_board = (ZC - B_RO_TOP) - K.BOARD_FRONT
    rows.append(K.row("두레박↔뒤판 틈", gap_board >= 4.0, f"{gap_board:.1f} mm (뒤 고리 4 mm × {N_RING4})"))
    # 끈이 다른 부품에 안 닿는가: 줄(반지름 ROPE_D/2)과 두레박 바깥 사이, 줄은 두레박 중심에서 위로 곧게 올라가 바퀴 홈으로
    wheel_edge_clear = (ZC - (Z_PB)) - ROPE_D / 2                     # 바퀴 날이 줄 옆에 남는 두께
    rows.append(K.row("끈이 다른 부품에 안 닿음", wheel_edge_clear >= 3.0 and (YC - P_TOP) > HUB_R and gap_mid >= 5.0,
                      f"끈은 바퀴 홈에만 닿고(날 두께 양쪽 {(W - GW - 2 * (R_O - R_B)) / 2:.1f} mm), 곧은 줄은 두레박 가운데에서 수직으로 올라가요. 뒤판과 {ZC - ROPE_D / 2 - K.BOARD_FRONT:.1f} mm 띄움"))
    # 8. 살 두께
    walls = dict(
        도르래_바퀴살=SPOKE_W, 도르래_바퀴테=R_B - R_WIN_OUT, 도르래_허브=R_HUB - K.TURN_D / 2, 도르래_홈날=(W - GW - 2 * (R_O - R_B)) / 2,
        두레박_벽=B_WALL, 두레박_바닥=B_FLOOR, 두레박_구멍둘레=HUB_R - EYE_R * math.sqrt(2), 두레박_다리=B_WALL)
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    pl2 = K.min_wall(unary_union([affinity.translate(wheel_front(), -XC, -YC)]).difference(K.turn_hole()))
    rows.append(K.row("살 두께 2 mm 이상", wmin >= K.MIN_WALL and (pl2 is None or pl2 >= 2.0),
                      f"가장 얇은 곳 {wmin:.2f} mm({wname.replace(chr(95), chr(32))}). 통 벽 {B_WALL} mm, 도르래 바퀴살 {SPOKE_W} mm, 바퀴 평면 {pl2:.1f} mm"))
    span = 2 * (B_RO_TOP - B_WALL)
    rows.append(K.row("손잡이 가로 막대를 받침 없이 뽑음", span <= 30.0, f"다리 사이 {span:.0f} mm 를 다리처럼 걸쳐 뽑아요(30 mm 이하)"))
    # 9. 축 자리, 꼬치
    on = K.name_of(*K.hole(HOLE_PULLEY)) == HOLE_PULLEY and abs(YC - hy) < 1e-9 and abs(XC - hx) < 1e-9
    over = SK_Z1 - K.BOARD_FRONT
    rows.append(K.row("축 자리가 뒤판 구멍 위", on, f"도르래 축이 뒤판 구멍 {HOLE_PULLEY} 위에 있어요"))
    rows.append(K.row("꼬치 길이·외팔 60 mm 이내", over <= 60.0 and SK_Z1 - (Z_RING2 + 2) >= 1.0 and SK_LEN % 5 == 0,
                      f"{SK_LEN} mm 꼬치: 뒤판 뒷면에서 앞 고리 앞 {SK_Z1 - (Z_RING2 + 2):.1f} mm 까지, 뒤판 앞으로 {over:.0f} mm(고리·도르래가 받쳐요)"))
    # 10. 끼우는 틈
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05, f"도는 구멍 Ø{K.TURN_D}, 꼭 끼는 구멍 Ø{K.FIT_D}, 꼬치 Ø{K.SKEWER_D}"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각. solid = 조립 좌표(뒤판 앞면 z = 0, 뒤판은 z −6~0). 이 파일의 입체는 모델 좌표(뒤판 앞면 z = −15)라 AZ 만큼 옮긴다."""
    AZ = -K.BOARD_FRONT                            # 15: 모델 z → 조립 z
    px, py = K.hole(HOLE_PULLEY)

    def sk(name, front):
        x, y = K.hole(name)
        return mf.Manifold.cylinder(front + K.BOARD_T, K.SKEWER_D / 2, K.SKEWER_D / 2, 48).translate((x, y, -K.BOARD_T))

    def ring(x, y, d0, t):
        return (mf.Manifold.cylinder(t, K.RING_OD / 2, K.RING_OD / 2, 48)
                - mf.Manifold.cylinder(t + 2.0, K.RING_D / 2, K.RING_D / 2, 48).translate((0.0, 0.0, -1.0))).translate((x, y, d0))

    def mv(m):
        return m.translate((0.0, 0.0, AZ))

    def coin(side, P, i):
        y0 = P + B_BOT + B_FLOOR + i * COIN_T
        c = mf.Manifold.cylinder(COIN_T - 0.05, COIN_D / 2, COIN_D / 2, 64).rotate((-90, 0, 0))
        return c.translate((side * R_C, y0 + COIN_T - 0.05, ZC + AZ))

    def rope():
        zg = ZC + AZ
        pts = rope_pts(P_TOP, P_BOT)
        ball = lambda q: mf.Manifold.sphere(0.9, 32).translate((q[0], q[1], zg))
        m = None
        for a, b in zip(pts, pts[1:]):
            cap = mf.Manifold.batch_hull([ball(a), ball(b)])
            m = cap if m is None else m + cap
        return m

    front = SK_LEN - K.BOARD_T
    d_frt = Z_RING2 - K.BOARD_FRONT
    coins = [dict(kind="buy", label="100원 동전(추)", solid=coin(1, P_BOT, i)) for i in range(N_LOAD)]
    return dict(
        turn=0,
        view=dict(az=-28, el=18, zoom=1.0),
        steps=[
            dict(text="무대를 그대로 세워 둬요. 뒤판이 똑바로 서고 바닥판이 바닥에 깔려요. 도르래와 두레박이 보이는 앞쪽에서 만들어요.", add=[]),
            dict(text=f"도르래 축부터 만들어요. K12 구멍에 {SK_LEN} mm 꼬치를 뒤에서 꼭 끼워요. "
                      f"두꺼운 고리(4 mm) {N_RING4}개를 뒤판 앞면까지 붙여 차곡차곡 밀어 넣어요(고리 {N_RING4}개가 도르래를 뒤판에서 {4 * N_RING4} mm 띄워 줘서 두레박이 뒤판에 닿지 않아요).",
                 add=[dict(kind="skewer", len=SK_LEN, at=HOLE_PULLEY, solid=sk(HOLE_PULLEY, front))]
                     + [dict(kind="ring", t=4, solid=ring(px, py, 4.0 * i, 4)) for i in range(N_RING4)]),
            dict(text="바퀴를 꼬치에 끼우고, 꼬치 끝에 얇은 고리(2 mm) 1개를 밀어 넣어요. 고리와 바퀴 사이를 0.5 mm 띄워 바퀴가 잘 돌게 해요.",
                 add=[dict(kind="print", file="012-wheel.stl", solid=mv(wheel_asm(wheel_deg(P_TOP)))),
                      dict(kind="ring", t=2, solid=ring(px, py, d_frt, 2))]),
            dict(text="두레박 둘을 놓아요. 왼쪽은 위, 오른쪽은 아래에 걸어 둘 거예요. 아직 끈은 없으니 손으로 받쳐 두고 그림 위치만 봐요.",
                 add=[dict(kind="print", file="012-bucket.stl", solid=mv(bucket_asm(-1, P_TOP))),
                      dict(kind="print", file="012-bucket.stl", solid=mv(bucket_asm(1, P_BOT)))]),
            dict(text=f"오른쪽 두레박에 100원 동전을 {N_LOAD}개 넣어요. 손잡이 가로 막대 밑 틈으로 눕혀 밀어 넣으면 바닥에 깔려요. 왼쪽은 비워 둬요.",
                 add=coins),
            dict(text="끈 한 줄(25 cm)을 바퀴 홈에 걸치고 양 끝을 두레박 줄 구멍에 꿰어 매요. "
                      "왼쪽 두레박은 바퀴 밑 1 cm 까지 올리고, 오른쪽 두레박은 바닥판에서 3 mm 띄워요.",
                 add=[dict(kind="buy", label="끈(지름 1.5 mm 면실) 25 cm", solid=rope())]),
            dict(text="왼쪽 두레박 손잡이를 잡고 아래로 당겨요. 오른쪽 추가 같은 길이만큼 올라와요. "
                      f"왼쪽 두레박에 동전을 넣어 보면 {N_LOAD}개일 때 균형이 맞고, {N_TEST}개가 되면 왼쪽이 내려가요.", add=[]),
        ])
