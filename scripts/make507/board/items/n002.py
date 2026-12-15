# 002 엇걸이(교차) 벨트 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m002.ts, 설계표 docs/mm507-sheets/002.md 를 참고.
# 같은 크기 풀리 둘(위 = 구동·손잡이, 아래 = 종동)을 고무줄 하나로 걸되, 가운데에서 X 자로 꼬아 건다.
# 그러면 두 풀리는 같은 속도(1:1)로 **서로 반대 방향**으로 돈다(고무줄을 꼬지 않으면 같은 방향).
# 풀리는 하나만 뽑아 둘을 만든다(같은 부품 ×2). 사서 쓰는 것: 꼬치, 고무줄 1개.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 −15). 풀리 가운데 판(고무줄)은 z = ZC.
import math

import manifold3d as mf
from shapely import affinity
from shapely.geometry import LineString, Point, box
from shapely.ops import unary_union

import core as K

NO = 2
NAME = "엇걸이(교차) 벨트"
MODEL = "m002"

# ═════════════════ 치수 ═════════════════
XC = 0.0
HOLE_A, HOLE_B = "K12", "K4"                 # 풀리 축 구멍(A = 위·구동, B = 아래·종동)
YA, YB = K.hole(HOLE_A)[1], K.hole(HOLE_B)[1]    # 130, 50
D_AX = YA - YB                                # 두 축 사이 80 mm(3D 모델과 같음)

# 풀리(축 방향 z 로 서서 뽑음: 뒷면이 바닥)
R_O = 20.0                       # 플랜지 바깥 반지름(Ø40)
R_B = 17.0                       # 홈 바닥 반지름 → 홈 깊이 3 mm
GW = 6.0                         # 홈 폭
W = 10.0                         # 풀리 두께(플랜지 2 + 홈 6 + 플랜지 2)
FL = (W - GW) / 2                # 플랜지 두께 2
BAND_D = 2.0                     # 고무줄 굵기(1.5~2.5 mm 가능)
R_C = R_B + BAND_D / 2           # 고무줄 가운데 반지름 18
R_HUB = 6.0
R_WIN_OUT = 14.5                 # 바퀴살 창 바깥 반지름(테 두께 R_B − 14.5 = 2.5)
SPOKE_W = 4.0
ARM_R = 18.0                     # 손잡이 구멍 자리(축에서 18 mm: 손이 닿게. 팔 끝이 플랜지 밖으로 3 mm 나와요)
ARM_W = 10.0
ARM_T = 4.0
BOSS_R = 5.0                     # 꼬치 손잡이 구멍을 감싼 기둥 반지름
BOSS_H = 6.0                     # 팔 위로 솟은 기둥 높이
KN_DEPTH = ARM_T + BOSS_H        # 꼬치 손잡이 구멍 깊이 10 mm(막힌 구멍, 위로 열림)
KN_LEN_A, KN_LEN_B = 30, 20      # 손잡이 꼬치(A), 표시 꼬치(B) 길이
N_RING4 = 2                      # 풀리 뒤 4 mm 고리 수

Z_PB = K.BOARD_FRONT + 4.0 * N_RING4      # 풀리 뒷면 z (−7)
ZC = Z_PB + W / 2                         # 고무줄 판 z (−2)
Z_RING2 = Z_PB + W + ARM_T + 0.5          # 앞 2 mm 고리 뒷면 (7.5)
SK_LEN = 35                               # 축 꼬치 길이
SK_Z0 = K.BOARD_FRONT - K.BOARD_T         # 꼬치 뒤 끝 = 뒤판 뒷면 (−21)
SK_Z1 = SK_Z0 + SK_LEN                    # 꼬치 앞 끝 (14)

BAND_LOOSE = 250.0               # 사는 고무줄의 늘이지 않은 둘레(mm, 굵은 둥근 고무줄 한 개)
DEG = math.pi / 180


# ═════════════════ 벨트 모양(엇걸이) ═════════════════
def belt_geom():
    """안쪽 접선(X 자) 두 가닥과 두 호. 각도는 가운데 → 접점 방향(도)."""
    d = D_AX
    psi = math.degrees(math.acos(R_C / (d / 2)))       # 가운데 점 M 에서 본 접점 각
    ta1, ta2 = -90 + psi, -90 - psi                    # A 접점(−26.7°, −153.3°)
    tb1, tb2 = 90 + psi, 90 - psi                      # B 접점(153.3°, 26.7°)
    tang = 2 * math.sqrt((d / 2) ** 2 - R_C ** 2)      # 직선 가닥 하나 길이
    return dict(psi=psi, ta1=ta1, ta2=ta2, tb1=tb1, tb2=tb2, tang=tang)


def wrap_deg():
    """한 풀리에 고무줄이 감긴 각 = 180 + 2·asin(2R/d)"""
    return 180 + 2 * math.degrees(math.asin(2 * R_C / D_AX))


def belt_len():
    return 2 * belt_geom()["tang"] + 2 * R_C * wrap_deg() * DEG


def _pt(cy, ang):
    return (XC + R_C * math.cos(ang * DEG), cy + R_C * math.sin(ang * DEG))


def belt_pts(n=40):
    """고무줄 가운데선 점열(평면): A 호(반시계) → 가닥 → B 호(시계) → 가닥"""
    g = belt_geom()
    pts = []
    a0, a1 = g["ta1"], g["ta2"] + 360                  # A: −26.7° → 206.7° (위쪽으로 돌아감)
    for i in range(n + 1):
        pts.append(_pt(YA, a0 + (a1 - a0) * i / n))
    b0, b1 = g["tb2"], g["tb1"] - 360                  # B: 26.7° → −206.7° (아래쪽으로 시계 방향)
    for i in range(n + 1):
        pts.append(_pt(YB, b0 + (b1 - b0) * i / n))
    pts.append(pts[0])
    return pts


def kinematics():
    """A 를 반시계(+1)로 돌릴 때 B 의 각속도(부호·크기). 접점에서 고무줄 속도가 같다는 조건."""
    g = belt_geom()
    ang = g["ta1"] * DEG
    r = (R_C * math.cos(ang), R_C * math.sin(ang))     # A 접점(A 중심 기준)
    v = (-r[1], r[0])                                  # ω_A = +1 일 때 접점 속도
    pa = (r[0], YA + r[1])
    pb = _pt(YB, g["tb1"])                             # 같은 가닥의 B 쪽 접점
    pb_rel = (pb[0] - XC, pb[1] - YB)
    line = (pb[0] - pa[0], pb[1] - pa[1])
    par = abs(line[0] * v[1] - line[1] * v[0]) / (math.hypot(*line) * math.hypot(*v))    # 가닥과 속도가 나란한가(0)
    wb = (pb_rel[0] * v[1] - pb_rel[1] * v[0]) / (pb_rel[0] ** 2 + pb_rel[1] ** 2)
    return wb, par


# ═════════════════ 풀리 ═════════════════
def rev(pts, seg=128):
    return mf.Manifold.revolve(mf.CrossSection([[tuple(p) for p in pts]]), seg)


def spokes_shape():
    sp = [affinity.rotate(box(0, -SPOKE_W / 2, R_O + 1, SPOKE_W / 2), a, (0, 0)) for a in (0, 180, 270)]
    sp.append(box(-ARM_W / 2, 0, ARM_W / 2, R_O + 1))      # 손잡이 쪽(90°) 바퀴살은 팔 폭만큼 넓게(팔이 허공에 뜨지 않게)
    return unary_union(sp)


def windows_shape():
    ring = Point(0, 0).buffer(R_WIN_OUT, 96).difference(Point(0, 0).buffer(R_HUB, 96))
    return ring.difference(spokes_shape())


def pulley_print():
    """뒷면이 바닥(z = 0). 손잡이 팔 + 꼬치 손잡이 기둥은 앞면(위)에 한 몸"""
    zm = W / 2
    m = rev([(0, 0), (R_O, 0), (R_O, FL), (R_B, FL), (R_B, W - FL), (R_O, W - FL), (R_O, W), (0, W)])
    m = m - K.prism(windows_shape(), -1, W + 1) - K.prism(K.turn_hole(), -1, W + 1)
    arm = LineString([(0, 0), (0, ARM_R)]).buffer(ARM_W / 2, 48).difference(K.turn_hole())
    m = m + K.prism(arm, W, W + ARM_T)
    # 플랜지 밖으로 나온 팔 끝 밑을 45° 로 받쳐(받침 없이 뽑게) 채운다
    wedge = rev([(R_O - 0.01, W - 2.0), (R_O + 2.0, W), (R_O - 0.01, W)]) ^ K.prism(LineString([(0, 0), (0, ARM_R)]).buffer(ARM_W / 2, 48), 0, W + 1)
    m = m + wedge
    boss = Point(0, ARM_R).buffer(BOSS_R, 64)
    m = m + K.prism(boss, W + ARM_T, W + ARM_T + BOSS_H)
    m = m - K.prism(K.fit_hole(0, ARM_R), W + ARM_T + BOSS_H - KN_DEPTH, W + ARM_T + BOSS_H + 1)   # 꼬치 손잡이 구멍(막힌 구멍)
    return m


def pulley_asm(cy, rot_deg=0.0):
    return pulley_print().rotate((0, 0, rot_deg)).translate((XC, cy, Z_PB))


def knob_asm(cy, rot_deg, length):
    """손잡이/표시 꼬치(풀리와 함께 돈다)"""
    z0 = Z_PB + W + ARM_T + BOSS_H - KN_DEPTH
    k = mf.Manifold.cylinder(length, K.SKEWER_D / 2, K.SKEWER_D / 2, 32).translate((0.0, ARM_R, z0))
    return k.rotate((0, 0, rot_deg)).translate((XC, cy, 0.0))


def vol(m):
    return float(m.volume())


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def pulley_p():
    return pulley_print()


# ═════════════════ 목록 ═════════════════
PARTS = [dict(file="002-pulley.stl", label="풀리 + 손잡이 팔(한 몸)", count=2, make=pulley_p,
              pose="뒷면(손잡이 반대쪽)을 바닥에 놓고 서서 뽑아요. 받침 필요 없음. 같은 부품 2개(위·아래 풀리)")]
SKEWERS = [
    dict(len=SK_LEN, count=2, use=f"풀리 축(뒤에 4 mm 고리 {N_RING4}개, 앞 끝에 2 mm 고리)", at=[HOLE_A, HOLE_B]),
    dict(len=KN_LEN_A, count=1, use="위 풀리 손잡이(팔 끝 기둥 구멍에 꽂아요)", at=["위 풀리 팔"]),
    dict(len=KN_LEN_B, count=1, use="아래 풀리 표시(돌아가는 방향이 보이게)", at=["아래 풀리 팔"]),
]
RINGS = {2: 2, 4: 2 * N_RING4}
BUY = [("고무줄(굵기 2 mm 안팎 둥근 고무줄 1개, 늘이지 않은 둘레 25 cm 안팎. 너무 헐거우면 한 치수 작은 것)", "1개(여분 1개)")]

GUIDE = dict(
    principle="두 풀리를 고무줄 하나로 이어요. 고무줄을 그냥 걸면 두 풀리가 같은 방향으로 돌지만, 가운데서 한 번 꼬아 X 자로 걸면 "
              "두 풀리가 서로 반대 방향으로 돌아요. 풀리 크기가 같아서 같은 속도(1 : 1)로 돌고, 고무줄이 풀리를 반 바퀴보다 더 감싸서 잘 안 미끄러져요.",
    steps=[
        f"꼬치를 {SK_LEN} mm 2개, {KN_LEN_A} mm 1개, {KN_LEN_B} mm 1개 잘라요. 자른 끝은 사포로 다듬어요.",
        f"위 풀리 축을 만들어요. 뒤판 뒤에서 {HOLE_A} 구멍에 {SK_LEN} mm 꼬치를 끼워 끝이 뒤판 뒷면과 같게 해요. 앞쪽에서 4 mm 고리 {N_RING4}개를 뒤판 앞면까지 붙여 밀어 넣어요.",
        "풀리를 손잡이 팔이 위로 오게 꼬치에 끼우고, 꼬치 끝에 2 mm 고리 1개를 밀어 넣어요. 고리와 팔 사이는 0.5 mm 띄워 풀리가 돌게 해요.",
        f"아래 풀리도 똑같이 해요. {HOLE_B} 구멍에 {SK_LEN} mm 꼬치, 4 mm 고리 {N_RING4}개, 풀리, 2 mm 고리 1개를 차례로 끼워요.",
        f"손잡이 꼬치를 꽂아요. 위 풀리 팔 끝 구멍에 {KN_LEN_A} mm 꼬치를, 아래 풀리 팔 끝 구멍에 {KN_LEN_B} mm 꼬치를 끝까지 밀어 넣어요.",
        "고무줄을 위 풀리 홈에 걸어요. 아래로 늘어진 고무줄을 가운데서 한 번 꼬아(두 가닥이 X 자로 만나게) 아래 풀리 홈에 걸어요. 두 가닥은 홈 안에서 앞뒤로 서로 비켜 지나가요.",
        "위 풀리 손잡이를 반시계 방향으로 천천히 돌려요. 아래 풀리가 시계 방향(반대)으로 돌아요. 고무줄이 홈에서 벗어나면 홈 가운데로 다시 밀어 넣어요.",
    ],
    ask=[
        "위 풀리를 반시계 방향으로 돌리면 아래 풀리는 어느 쪽으로 돌아요? 고무줄을 꼬지 않고 걸면 어떻게 달라져요?",
        "손잡이를 한 바퀴 돌리면 아래 풀리는 몇 바퀴 돌까요? 풀리 크기가 달라지면(위 큰 풀리, 아래 작은 풀리) 어떻게 될까요?",
    ],
    simplify=[
        f"3D 모델은 풀리 반지름 26 mm, 축 높이 127.5 mm·47.5 mm 예요. 구멍판에서는 풀리를 지름 40 mm 로 줄이고(고무줄 가운데 반지름 {R_C:g} mm), "
        f"축을 {HOLE_A}(130 mm)·{HOLE_B}(50 mm) 로 옮겼어요. 각각 2.5 mm 옮긴 것이고 축 사이 거리는 80 mm 로 3D 모델과 같아요.",
        f"3D 모델의 벨트는 가닥 두 개를 z 로 ±벌려 그린 것이에요. 여기서는 홈을 {GW:g} mm 로 넓혀서(고무줄 굵기 {BAND_D:g} mm) 두 가닥이 홈 안에서 앞뒤로 비켜 가게 했어요. "
        "두 풀리를 서로 다른 높이에 두어도 교차 지점에서는 두 가닥이 같은 높이가 되어 비켜 가는 데 도움이 안 되어서, 두 풀리는 같은 높이에 뒀어요.",
        "구동 풀리에 손잡이(팔 + 꼬치)를 달았고(3D 모델에는 손잡이가 없어요), 아래 풀리 팔에도 같은 모양 표시 꼬치를 꽂아 돌아가는 방향이 보이게 했어요.",
        "풀리 바퀴살은 4개로 3D 모델과 같지만 손잡이 쪽 살만 팔 폭만큼 넓혀 뽑을 때 받침이 필요 없게 했어요. 풀리 구멍은 꼬치 둘레를 도는 구멍이라 풀리가 아주 정확한 자리에서 힘을 받지는 않아요(고무줄 마찰로만 힘을 전해요).",
    ],
    note=f"풀리는 뒷면을 바닥에 놓고 서서 뽑아요. 팔 끝 기둥의 꼬치 구멍은 위로 열린 막힌 구멍이고, 플랜지 밖으로 나온 팔 끝 밑은 45° 로 받쳐 놓아 받침이 필요 없어요. 채움은 20% 이상, 벽은 3겹 이상으로 해요. "
         f"고무줄이 헐거워 헛돌면 한 치수 작은 고무줄을 써요. 너무 팽팽하면 꼬치가 휘니(늘어나는 길이는 약 {100 * (belt_len() / BAND_LOOSE - 1):.0f}%) 너무 작은 고무줄은 피해요. "
         "고무줄은 홈 가운데에 놓고 가닥 둘이 가운데에서 서로 스치니 한 가닥씩 손으로 비켜 줘요.",
)


# ═════════════════ 그림 ═════════════════
def pulley_front(cy=0.0):
    """앞모습(가운데 (0, cy))"""
    disc = Point(0, 0).buffer(R_O, 96).difference(windows_shape())
    return affinity.translate(disc, XC, cy)


def arm_shape(cy=0.0):
    a = LineString([(0, 0), (0, ARM_R)]).buffer(ARM_W / 2, 48).difference(K.turn_hole())
    return affinity.translate(a, XC, cy)


def belt_front():
    return LineString(belt_pts()).buffer(BAND_D / 2, 16)


def draw_assembly():
    f = K.Fig(1020, 880)
    f.at(372, 825, 4.3)
    f.text(20, 26, "002 엇걸이(교차) 벨트 — 뒤판 앞에서 본 모습(세워 놓은 자세)", "h", "start", px=True)
    f.text(20, 46, "주황 빗금 = 출력 부품, 갈색 선 = 고무줄(가운데서 X 자로 꼬여요), 파란 이름 = 꼬치를 꽂는 구멍", "s", "start", px=True)
    xa, ya, xb, yb = f.board(cols=("E", "Q"))
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xa + 6, 2.4, "바닥판", "s", "start")
    for cy in (YA, YB):
        f.printed(pulley_front(cy))
        f.path(Point(XC, cy).buffer(R_B, 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
        f.printed(arm_shape(cy))
        f.printed(Point(XC, cy + ARM_R).buffer(BOSS_R, 48))
        f.path(Point(XC, cy + ARM_R).buffer(K.SKEWER_D / 2, 24), "#c8a165", "#6b4f2a", 1.0)
        f.path(Point(XC, cy).buffer(K.RING_OD / 2, 48), "#ffffff", "#c2410c", 1.0, 0.9)
    f.polyline(belt_pts(), "#8b5a2b", 2.2)
    for hn in (HOLE_A, HOLE_B):
        x, y = K.hole(hn)
        f.skewer_end(x, y, hn, dy=-8.2)
    f.arc_arrow(XC, YA, R_O + 4.0, 112, 168)
    f.arc_arrow(XC, YB, R_O + 4.0, 68, 12)
    f.text(XC - R_O - 8, YA - 2, "반시계", "s", "end")
    f.text(XC + R_O + 8, YB + 3, "시계", "s", "start")
    f.text(XC - R_O - 8, YA - 7, "(손잡이를 돌려요)", "s", "end")
    f.label(XC, ARM_R + YA + 2.0, 26, YA + 28, f"손잡이 꼬치 {KN_LEN_A} mm", anchor="start")
    f.label(XC, ARM_R + YB + 2.0, 26, YB + 28, f"표시 꼬치 {KN_LEN_B} mm", anchor="start")
    f.label(XC + 3, 90, 36, 92, "X 자로 꼬인 고무줄", anchor="start")
    f.label(R_O - 2, YA - 12, 36, YA - 20, "위 풀리(구동)", anchor="start")
    f.label(R_O - 2, YB - 12, 36, YB - 22, "아래 풀리(종동)", anchor="start")
    f.dimension(-36, YB, -36, YA, f"축 사이 {D_AX:g} mm", off=(-40, 4))
    # 범례(오른쪽)
    x0 = 735
    y = 90
    for ln in ["꼬치 자르기", f"{SK_LEN} mm × 2 ({HOLE_A}, {HOLE_B})", f"{KN_LEN_A} mm × 1 (위 풀리 손잡이)", f"{KN_LEN_B} mm × 1 (아래 풀리 표시)",
               "", "고리", f"4 mm × {2 * N_RING4}, 2 mm × 2", f"(풀리 축마다 4 mm × {N_RING4}, 2 mm × 1)",
               "", "고무줄", "굵기 2 mm 안팎 둥근 것 1개", f"(늘이지 않은 둘레 25 cm, 걸면 {belt_len():.0f} mm)",
               "", "위 풀리를 반시계로 돌리면", "아래 풀리는 시계 방향으로,", "같은 속도로 돌아요."]:
        f.text(x0, y, ln, "s", "start", px=True)
        y += 18
    # 옆에서 본 풀리 축(가로 = 앞뒤 z, 세로 = 위아래)
    f.text(735, 430, "옆에서 본 풀리 축 (왼쪽이 뒤판)", "t", "start", px=True)
    f.at(830, 590, 4.4)
    bf, bb = K.BOARD_FRONT, K.BOARD_FRONT - K.BOARD_T
    f.path(box(bb, -24, bf, 24), "#e8d3b0", "#9a7b4f", 1.2)
    f.path(box(SK_Z0, -2.5, SK_Z1, 2.5), "#d9b47a", "#6b4f2a", 0.9)
    for i in range(N_RING4):
        z0 = bf + 4 * i
        f.printed(box(z0, -5, z0 + 4, 5), 1.0, sw=0.9)
    side = box(Z_PB, -R_O, Z_PB + W, R_O).difference(box(Z_PB + FL, -R_O - 1, Z_PB + W - FL, -R_B)).difference(box(Z_PB + FL, R_B, Z_PB + W - FL, R_O + 1))
    f.printed(side)
    f.printed(box(Z_PB + W, -ARM_W / 2, Z_PB + W + ARM_T, ARM_R + BOSS_R))
    f.printed(box(Z_PB + W + ARM_T, ARM_R - BOSS_R, Z_PB + W + ARM_T + BOSS_H, ARM_R + BOSS_R))
    f.path(box(Z_PB + W + ARM_T + BOSS_H - KN_DEPTH, ARM_R - K.SKEWER_D / 2, Z_PB + W + ARM_T + BOSS_H + KN_LEN_A - KN_DEPTH, ARM_R + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    f.printed(box(Z_RING2, -5, Z_RING2 + 2, 5), 1.0, sw=0.9)
    f.path(box(ZC - BAND_D / 2, R_B, ZC + BAND_D / 2, R_B + BAND_D), "#8b5a2b", "#5b3a1b", 0.6)
    f.path(box(ZC - BAND_D / 2, -R_B - BAND_D, ZC + BAND_D / 2, -R_B), "#8b5a2b", "#5b3a1b", 0.6)
    f.text(bf - 3, -28.5, "뒤판", "s")
    f.text(bf + 2 * N_RING4, -9.2, f"고리 ×{N_RING4}", "s")
    f.text(ZC, -24.5, "풀리 10", "s")
    f.text(Z_RING2 + 4, -9.5, "고리 2", "s", "start")
    f.text(ZC + 8, R_B + 7, "고무줄", "s", "start")
    f.text(Z_PB + W + 12, ARM_R + BOSS_R + 3.5, "손잡이 꼬치", "s", "start")
    return f.save("002-assembly.svg", "002 엇걸이 벨트 조립")


def draw_parts():
    f = K.Fig(1020, 880)
    f.text(20, 26, "002 엇걸이(교차) 벨트 — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)

    # ── 풀리 앞모습 ──
    f.at(250, 280, 6.0)
    title(250, 110, "풀리 앞모습(2개 뽑아요)")
    f.printed(pulley_front(0.0))
    f.path(Point(0, 0).buffer(R_B, 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.printed(arm_shape(0.0))
    f.printed(Point(0, ARM_R).buffer(BOSS_R, 48))
    f.path(Point(0, 0).buffer(K.TURN_D / 2, 48), "#ffffff", "#9a3412", 1.0)
    f.path(Point(0, ARM_R).buffer(K.FIT_D / 2, 48), "#ffffff", "#9a3412", 1.0)
    f.dimension(-R_O, -R_O - 3.5, R_O, -R_O - 3.5, f"Ø{2 * R_O:g}", off=(0, 12))
    f.label(-R_HUB * 0.6, -R_HUB * 0.7, -R_O + 2, -R_O - 9, f"축 구멍 Ø{K.TURN_D:g}", anchor="start")
    f.label(BOSS_R * 0.5, ARM_R + 2, 22, 26, f"꼬치 손잡이 구멍 Ø{K.FIT_D:g}", anchor="start")
    f.text(-R_B - 1.5, -R_B - 1.5, f"점선 = 홈 바닥 Ø{2 * R_B:g}", "s", "end")
    # ── 풀리 옆모습(가운데 자른 모습) ──
    f.at(700, 330, 6.0)
    title(700, 110, "풀리 옆모습(뒷면이 아래, 가운데를 자른 모습)")
    sec = box(-R_O, 0, R_O, W)
    for sg in (-1, 1):
        sec = sec.difference(box(min(sg * R_B, sg * (R_O + 1)), FL, max(sg * R_B, sg * (R_O + 1)), W - FL))
    f.printed(sec)
    f.printed(box(-ARM_W / 2, W, ARM_R + BOSS_R, W + ARM_T))          # 팔(손잡이 쪽 가로로 자른 모습)
    f.printed(box(ARM_R - BOSS_R, W + ARM_T, ARM_R + BOSS_R, W + ARM_T + BOSS_H))
    f.path(box(ARM_R - K.FIT_D / 2, W + ARM_T + BOSS_H - KN_DEPTH, ARM_R + K.FIT_D / 2, W + ARM_T + BOSS_H), "#ffffff", "#9a3412", 0.9)
    f.path(box(-K.TURN_D / 2, 0, K.TURN_D / 2, W), "#ffffff", "#9a3412", 0.9)
    f.dimension(-R_O, -4, R_O, -4, f"Ø{2 * R_O:g}", off=(0, 12))
    f.dimension(-R_O - 3, 0, -R_O - 3, W, f"{W:g}", off=(-14, 4))
    f.dimension(R_O + 3, 0, R_O + 3, W + ARM_T + BOSS_H, f"{W + ARM_T + BOSS_H:g}", off=(16, 4))
    f.label(R_O - 1, W / 2, R_O + 12, W / 2 - 14, f"홈 폭 {GW:g}, 깊이 {R_O - R_B:g}", anchor="start")
    f.label(ARM_R, W + ARM_T + BOSS_H - KN_DEPTH / 2, -R_O, W + ARM_T + BOSS_H + 4, f"꼬치 구멍 깊이 {KN_DEPTH:g}", anchor="start")
    f.text(0, -17.5, f"플랜지(홈 양쪽 날) {FL:g} mm, 홈 바닥 Ø{2 * R_B:g}. 손잡이 팔 쪽을 자른 모습", "s")
    # ── 표 ──
    y = 600
    cols = [
        (40, ["꼬치 자르기 (지름 5 mm 대나무 꼬치)", f"{SK_LEN} mm × 2개  풀리 축({HOLE_A}, {HOLE_B})",
              f"{KN_LEN_A} mm × 1개  위 풀리 손잡이", f"{KN_LEN_B} mm × 1개  아래 풀리 표시", "자른 끝은 사포로 다듬어요", "",
              "멈춤 고리(공용)", f"4 mm × {2 * N_RING4}개 (축마다 {N_RING4}개), 2 mm × 2개 (축마다 1개)"]),
        (470, ["사서 쓰는 것", "고무줄 1개: 굵기 2 mm 안팎 둥근 고무줄", f"(늘이지 않은 둘레 25 cm 안팎, 걸었을 때 {belt_len():.0f} mm)",
               "끈을 쓰려면 둘레 29 cm 로 묶어요(늘어나지 않아요)", "",
               "뽑을 부품", "풀리 + 손잡이 팔 2개(같은 모양)"]),
    ]
    for x, lines in cols:
        for i, ln in enumerate(lines):
            f.text(x, y + 18 * i, ln, "s", "start", px=True)
    return f.save("002-parts.svg", "002 엇걸이 벨트 부품")


def draw_steps():
    base = box(-77, 5.5, 77, K.BASE_TOP)
    ring_a = Point(XC, YA).buffer(K.RING_OD / 2, 48)
    ring_b = Point(XC, YB).buffer(K.RING_OD / 2, 48)

    def pul(cy):
        return unary_union([pulley_front(cy), arm_shape(cy), Point(XC, cy + ARM_R).buffer(BOSS_R, 48)])

    pa, pb = pul(YA), pul(YB)
    kn_a = Point(XC, YA + ARM_R).buffer(K.SKEWER_D / 2, 24)
    kn_b = Point(XC, YB + ARM_R).buffer(K.SKEWER_D / 2, 24)
    belt = belt_front()
    ax = [("뒤판", K.BOARD_T, "board"), (f"고리4 ×{N_RING4}", 4.0 * N_RING4, "ring")]
    full = ax + [("풀리", W + ARM_T, "new"), ("", 0.5, "gap"), ("고리2", 2, "ring")]
    steps = [
        dict(cap=f"{HOLE_A} 구멍에 {SK_LEN} mm 꼬치를 꽂고, 4 mm 고리 {N_RING4}개를 뒤판 앞면까지 밀어 넣어요.",
             new=[ring_a], old=[base], sk=[HOLE_A], stack=ax),
        dict(cap="풀리를 팔이 위로 오게 끼우고, 꼬치 끝에 2 mm 고리를 끼워요. 팔과 0.5 mm 띄워요.",
             new=[pa], old=[base], sk_old=[HOLE_A], stack=full),
        dict(cap=f"아래 풀리도 똑같이 해요. {HOLE_B} 구멍에 꼬치와 고리 {N_RING4}개, 풀리, 2 mm 고리를 차례로 끼워요.",
             new=[pb, ring_b], old=[base, pa], sk=[HOLE_B], sk_old=[HOLE_A], stack=full),
        dict(cap=f"팔 끝 구멍에 손잡이 꼬치를 꽂아요. 위는 {KN_LEN_A} mm, 아래는 {KN_LEN_B} mm 예요.",
             new=[kn_a, kn_b], old=[base, pa, pb], sk_old=[HOLE_A, HOLE_B]),
        dict(cap="고무줄을 위 풀리 홈에 걸고, 가운데서 한 번 꼬아 X 자로 만든 뒤 아래 풀리 홈에 걸어요.",
             new=[belt], old=[base, pa, pb, kn_a, kn_b], sk_old=[HOLE_A, HOLE_B],
             text=[(8, 94, "X"), ]),
        dict(cap="위 손잡이를 반시계로 돌려요. 아래 풀리는 시계 방향(반대)으로 돌아요.",
             old=[base, pa, pb, belt, kn_a, kn_b], sk_old=[HOLE_A, HOLE_B],
             spin=[(XC, YA, R_O + 4.0, 112, 168), (XC, YB, R_O + 4.0, 68, 12)]),
    ]
    return K.step_sheet("002-steps.svg", "002 엇걸이(교차) 벨트 — 만드는 순서", steps,
                        cols=("F", "P"), rows=(1, 15), turn=0, per_row=3, pw=296,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def check():
    rows = []
    # 1. 반대 방향·속도비
    wb, par = kinematics()
    rows.append(K.row("두 풀리가 반대 방향 1:1", wb < 0 and abs(abs(wb) - 1) < 1e-6 and par < 1e-6,
                      f"위 풀리 반시계(+1)일 때 아래 풀리 {wb:+.3f} (시계 방향), 고무줄 가닥과 속도 방향 어긋남 {par:.1e}. 3D 모델: B = −A, 1 : 1"))
    # 2. 고무줄 길이·늘어남
    L = belt_len()
    st = L / BAND_LOOSE - 1
    rows.append(K.row("고무줄 길이·늘어남", 0.05 <= st <= 0.30,
                      f"걸었을 때 둘레 {L:.0f} mm(곧은 가닥 {belt_geom()['tang']:.1f} × 2 + 감김 호), 둘레 {BAND_LOOSE:.0f} mm 고무줄이면 {100 * st:.0f}% 늘어남"))
    # 3. 감긴 각
    wr = wrap_deg()
    rows.append(K.row("고무줄이 풀리를 반 바퀴 넘게 감쌈", wr > 200, f"{wr:.1f}° (안 꼬은 벨트는 180°)"))
    # 4. 홈이 고무줄을 잡는가
    depth = R_O - R_B
    top = R_C + BAND_D / 2
    rows.append(K.row("홈이 고무줄을 잡음", depth >= 2.0 and top <= R_O - 0.5 and GW >= BAND_D * 2 and FL >= 2.0 and all(R_B + d <= R_O - 0.5 for d in (1.5, 2.0, 2.5)),
                      f"홈 깊이 {depth:.1f} mm ≥ 2, 고무줄 윗면 반지름 {top:.1f} < 바깥 {R_O:g}(굵기 2.5 mm 까지 가능), 홈 폭 {GW:g} mm, 플랜지 {FL:g} mm"))
    # 5. 교차부: 두 가닥이 서로 비켜 지나가는가
    g = belt_geom()
    cross = 2 * math.degrees(math.asin(R_C / (D_AX / 2)))
    room = GW - BAND_D
    rows.append(K.row("교차부에서 두 가닥이 비켜 지나감", room >= BAND_D and cross > 30,
                      f"두 가닥이 {cross:.0f}° 로 가운데에서 만나요. 홈 안에서 앞뒤로 {room:.1f} mm 까지 비켜설 수 있어 가닥 굵기 {BAND_D:g} mm 보다 커요. "
                      "고무줄은 부드러워 가닥 하나가 다른 가닥 앞으로 살짝 넘어가요(두 풀리는 같은 높이)"))
    # 6. 겹침 검사: 여러 자세
    stat = dict(board=bx(-115, 115, 3, 173, -21, -15), base=bx(-120, 120, 0, K.BASE_TOP, -48, 48))
    ax_a, ay = K.hole(HOLE_A)
    bx_, by = K.hole(HOLE_B)
    sk = {h: mf.Manifold.cylinder(SK_Z1 - SK_Z0, K.SKEWER_D / 2, circular_segments=48).translate((x, y, SK_Z0)) for h, (x, y) in ((HOLE_A, (ax_a, ay)), (HOLE_B, (bx_, by)))}
    rg = {}
    for h, (x, y) in ((HOLE_A, (ax_a, ay)), (HOLE_B, (bx_, by))):
        rg[h + "뒤"] = mf.Manifold.cylinder(4.0 * N_RING4, K.RING_OD / 2, circular_segments=48).translate((x, y, K.BOARD_FRONT))
        rg[h + "앞"] = mf.Manifold.cylinder(2.0, K.RING_OD / 2, circular_segments=48).translate((x, y, Z_RING2))
    worst, where = 0.0, ""
    for a_deg in range(0, 360, 30):
        mov = dict(풀리A=pulley_asm(YA, a_deg) + knob_asm(YA, a_deg, KN_LEN_A), 풀리B=pulley_asm(YB, -a_deg) + knob_asm(YB, -a_deg, KN_LEN_B))
        items = list(mov)
        for i, a in enumerate(items):
            for b in items[i + 1:]:
                v = vol(mov[a] ^ mov[b])
                if v > worst:
                    worst, where = v, f"{a}↔{b} {a_deg}°"
            for b, mb in list(stat.items()) + list(sk.items()) + list(rg.items()):
                v = vol(mov[a] ^ mb)
                if v > worst:
                    worst, where = v, f"{a}↔{b} {a_deg}°"
    rows.append(K.row("부품 겹침 0 (12자세)", worst < 0.5, f"가장 큰 겹침 {worst:.3f} mm³ {where}".rstrip()))
    # 7. 틈
    gap_pp = D_AX - 2 * R_O
    gap_board = Z_PB - K.BOARD_FRONT
    gap_base = YB - R_O - K.BASE_TOP
    gap_top = 173 - (YA + R_O)
    rows.append(K.row("풀리 사이·뒤판·바닥판 틈", gap_pp >= 10 and gap_board >= 4 and gap_base >= 5 and gap_top >= 5,
                      f"두 풀리 사이 {gap_pp:g} mm, 뒤판과 풀리 {gap_board:g} mm(뒤 고리 4 mm × {N_RING4}), 아래 풀리와 바닥판 {gap_base:g} mm, 위 풀리와 뒤판 윗가장자리 {gap_top:g} mm"))
    # 8. 살 두께
    plan = pulley_front(0.0).difference(K.turn_hole())
    pl2 = K.min_wall(plan)
    walls = dict(바퀴살=SPOKE_W, 테=R_B - R_WIN_OUT, 허브=R_HUB - K.TURN_D / 2, 플랜지=FL,
                 기둥벽=BOSS_R - K.FIT_D / 2, 기둥구멍바닥=KN_DEPTH - BOSS_H)   # 구멍 바닥은 팔 두께 4 mm 만큼 남는다
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    rows.append(K.row("살 두께 2 mm 이상", wmin >= K.MIN_WALL and (pl2 is None or pl2 >= 2.0),
                      f"가장 얇은 곳 {wmin:.2f} mm({wname}). 바퀴살 {SPOKE_W:g}, 테 {R_B - R_WIN_OUT:g}, 플랜지 {FL:g}, 바퀴 평면 {pl2:.1f} mm"))
    # 9. 축 자리, 꼬치
    on = K.name_of(*K.hole(HOLE_A)) == HOLE_A and K.name_of(*K.hole(HOLE_B)) == HOLE_B and abs(ax_a - XC) < 1e-9 and abs(bx_ - XC) < 1e-9 and abs(ay - YA) < 1e-9
    moved = max(abs(YA - 127.5), abs(YB - 47.5))
    rows.append(K.row("축 자리가 뒤판 구멍 위", on and abs(D_AX - 80.0) < 1e-9,
                      f"위 {HOLE_A}({ax_a:g}, {ay:g}), 아래 {HOLE_B}({bx_:g}, {by:g}), 축 사이 {D_AX:g} mm(3D 모델 80 mm). 3D 모델 자리에서 {moved:g} mm 옮김"))
    over = SK_Z1 - K.BOARD_FRONT
    rows.append(K.row("꼬치 길이·외팔 60 mm 이내", over <= 40.0 and SK_Z1 - (Z_RING2 + 2) >= 1.0,
                      f"{SK_LEN} mm 꼬치: 뒤판 앞으로 {over:g} mm(40 mm 이내), 앞 고리 앞 {SK_Z1 - (Z_RING2 + 2):.1f} mm 까지"))
    # 10. 손잡이
    swing = ARM_R + BOSS_R
    gap_k = (ARM_R - BOSS_R) - K.RING_OD / 2
    front = (Z_PB + W + ARM_T + BOSS_H - KN_DEPTH + KN_LEN_A) - K.BOARD_FRONT
    arm_z0 = W - 2.0                                   # 팔 끝 밑받침이 시작하는 높이(풀리 뒷면에서). 고무줄은 홈(FL ~ W−FL) 안
    tip = ARM_R + BOSS_R
    gap_pp = D_AX - 2 * tip
    room_top = 173 - (YA + tip)
    room_bot = (YB - tip) - K.BASE_TOP
    rows.append(K.row("손잡이가 안 부딪힘", ARM_R >= 18.0 and gap_k > 0 and gap_pp >= 10 and room_top >= 5 and room_bot >= 5 and arm_z0 >= W - FL
                      and KN_LEN_A - KN_DEPTH >= 15 and KN_LEN_B - KN_DEPTH >= 8,
                      f"손잡이 구멍 축에서 {ARM_R:g} mm(≥18), 팔 끝 반지름 {tip:g}(풀리 {R_O:g} 밖으로 {tip - R_O:g} mm), 두 팔 끝 사이 {gap_pp:g} mm, 위 풀리 위 {room_top:g} mm·아래 풀리 아래 {room_bot:g} mm, "
                      f"앞 고리와 {gap_k:.1f} mm 띄움, 팔은 홈 앞 플랜지(z ≥ {arm_z0:g}) 위라 고무줄에 안 닿아요, 손잡이 꼬치는 구멍 밖으로 {KN_LEN_A - KN_DEPTH} mm(위)·{KN_LEN_B - KN_DEPTH} mm(아래), 뒤판 앞으로 {front:.0f} mm"))
    # 11. 끼우는 틈
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05,
                      f"도는 구멍 Ø{K.TURN_D}, 꼭 끼는 구멍 Ø{K.FIT_D}, 꼬치 Ø{K.SKEWER_D}"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각. solid = 조립 좌표(뒤판 앞면 z = 0). 이 파일의 입체는 모델 좌표(뒤판 앞면 z = −15)라서 AZ 만큼 옮긴다."""
    AZ = -K.BOARD_FRONT

    def sk(name, front):
        x, y = K.hole(name)
        return mf.Manifold.cylinder(front + K.BOARD_T, K.SKEWER_D / 2, K.SKEWER_D / 2, 48).translate((x, y, -K.BOARD_T))

    def ring(x, y, d0, t):
        return (mf.Manifold.cylinder(t, K.RING_OD / 2, K.RING_OD / 2, 48)
                - mf.Manifold.cylinder(t + 2.0, K.RING_D / 2, K.RING_D / 2, 48).translate((0.0, 0.0, -1.0))).translate((x, y, d0))

    def mv(m):
        return m.translate((0.0, 0.0, AZ))

    def band():
        """고무줄(가는 관, 반지름 BAND_D/2): 두 가닥은 가운데에서 z 를 ±로 벌려 그림에서 겹치지 않게"""
        g = belt_geom()
        zg = ZC + AZ
        r = BAND_D / 2
        lift = BAND_D * 0.55
        pts = []
        a0, a1 = g["ta1"], g["ta2"] + 360
        n = 36
        for i in range(n + 1):
            x, y = _pt(YA, a0 + (a1 - a0) * i / n)
            pts.append((x, y, zg))
        # A 호 끝(ta2) → 가닥 2 → B ta... : B 호는 26.7° → −206.7°
        p_a_end = pts[-1]
        b0, b1 = g["tb2"], g["tb1"] - 360
        pb_start = _pt(YB, b0)
        pb_end = _pt(YB, b1)
        m_ = 24

        def strand(p, q, sign):
            out = []
            for i in range(1, m_):
                u = i / m_
                w = math.sin(math.pi * u) ** 2
                out.append((p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, zg + sign * lift * w))
            return out

        pts += strand(p_a_end[:2], pb_start, +1)
        for i in range(n + 1):
            x, y = _pt(YB, b0 + (b1 - b0) * i / n)
            pts.append((x, y, zg))
        pts += strand(pb_end, pts[0][:2], -1)
        pts.append(pts[0])
        ball = lambda q: mf.Manifold.sphere(r, 16).translate(q)
        out = None
        for a, b in zip(pts, pts[1:]):
            cap = mf.Manifold.batch_hull([ball(a), ball(b)])
            out = cap if out is None else out + cap
        return out

    front = SK_LEN - K.BOARD_T
    d_frt = Z_RING2 - K.BOARD_FRONT
    ax_a = K.hole(HOLE_A)
    ax_b = K.hole(HOLE_B)

    def axle_step(h, cy, text):
        x, y = K.hole(h)
        return dict(text=text, add=[dict(kind="skewer", len=SK_LEN, at=h, solid=sk(h, front))]
                    + [dict(kind="ring", t=4, solid=ring(x, y, 4.0 * i, 4)) for i in range(N_RING4)])

    def pul_step(cy, text):
        return dict(text=text, add=[dict(kind="print", file="002-pulley.stl", solid=mv(pulley_asm(cy, 0.0))),
                                    dict(kind="ring", t=2, solid=ring(XC, cy, d_frt, 2))])

    return dict(
        turn=0,
        view=dict(az=-28, el=18, zoom=1.0),
        steps=[
            dict(text="무대를 그대로 세워 둬요. 뒤판이 똑바로 서고 바닥판이 바닥에 깔려요. 풀리 둘을 위아래로 달아요.", add=[]),
            axle_step(HOLE_A, YA, f"위 풀리 축부터 만들어요. {HOLE_A} 구멍에 {SK_LEN} mm 꼬치를 뒤에서 꼭 끼우고, 두꺼운 고리(4 mm) {N_RING4}개를 뒤판 앞면까지 붙여 밀어 넣어요."),
            pul_step(YA, "풀리를 팔이 위로 오게 꼬치에 끼우고, 꼬치 끝에 얇은 고리(2 mm) 1개를 밀어 넣어요. 팔과 0.5 mm 띄워 풀리가 돌게 해요."),
            axle_step(HOLE_B, YB, f"아래 풀리 축도 똑같이 해요. {HOLE_B} 구멍에 {SK_LEN} mm 꼬치를 끼우고, 4 mm 고리 {N_RING4}개를 밀어 넣어요."),
            pul_step(YB, "아래 풀리도 팔이 위로 오게 끼우고 2 mm 고리를 끼워요."),
            dict(text=f"팔 끝 기둥 구멍에 꼬치를 끝까지 밀어 넣어요. 위 풀리는 {KN_LEN_A} mm(손잡이), 아래 풀리는 {KN_LEN_B} mm(돌아가는 방향을 보는 표시)예요.",
                 add=[dict(kind="skewer", len=KN_LEN_A, solid=mv(knob_asm(YA, 0.0, KN_LEN_A))),
                      dict(kind="skewer", len=KN_LEN_B, solid=mv(knob_asm(YB, 0.0, KN_LEN_B)))]),
            dict(text="고무줄을 위 풀리 홈에 걸어요. 아래로 늘어진 고무줄을 가운데서 한 번 꼬아 X 자로 만들고 아래 풀리 홈에 걸어요.",
                 add=[dict(kind="buy", label="고무줄(굵기 2 mm 둥근 것)", solid=band())]),
            dict(text="위 풀리 손잡이를 반시계 방향으로 천천히 돌려요. 아래 풀리는 시계 방향, 반대로 돌아요. 고무줄이 벗어나면 홈 가운데로 밀어 넣어요.", add=[]),
        ])
