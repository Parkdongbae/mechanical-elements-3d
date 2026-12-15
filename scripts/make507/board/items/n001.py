# 001 열린 벨트 전동 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m001.ts, 설계표 docs/mm507-sheets/001.md 를 참고.
# 같은 크기 풀리 둘이 위아래로 놓이고, 고무줄 벨트가 꼬이지 않게(열린 벨트) 둘을 감아요.
# 위 풀리(구동)의 꼬치 손잡이를 돌리면 아래 풀리(종동)가 같은 방향·같은 빠르기(1 : 1)로 돌아요.
# 사서 쓰는 것: 꼬치, 고무줄 1개(둘레 25 cm 안팎). 풀리는 같은 모양 2개, 풀리마다 팔(표시 겸 손잡이)이 한 몸으로 붙어 있어요.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 −15). 풀리·벨트 가운데 판은 z = ZC.
import math

import manifold3d as mf
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 1
NAME = "열린 벨트 전동"
MODEL = "m001"

# ═════════════════ 치수 ═════════════════
XC = 0.0                         # 두 풀리의 가로(= K 줄)
YA, YB = 130.0, 50.0             # 구동(위)·종동(아래) 풀리 축 높이(= K12, K4). 3D 모델 127.5·47.5 → 둘 다 2.5 mm 올림(사이 80 mm 그대로)
HOLE_A, HOLE_B = "K12", "K4"
DIST = YA - YB                   # 축 사이 거리 80

# 풀리(축 방향 z 로 서서 뽑음: 뒷면이 바닥)
R_O = 27.0                       # 바깥 반지름(Ø54, 3D 모델 26 mm)
R_B = 23.5                       # 홈 바닥 반지름(홈 깊이 3.5)
GW = 3.0                         # 홈 바닥 폭
W = 14.0                         # 풀리 두께(홈 입구 10 + 날 2 + 2)
R_HUB = 7.0
R_WIN_OUT = 19.0                 # 바퀴살 창 바깥 반지름
SPOKE_W = 4.0
ARM_R = 19.0                     # 팔 길이(축에서 손잡이 꼬치 구멍까지, 18 mm 이상)
ARM_W = 10.0
ARM_T = 6.0
HANDLE_LEN = 30                  # 손잡이 꼬치(팔 뒷면과 같게 꽂아 앞으로 24 mm)

# 벨트(고무줄)
BAND_T = 1.5                     # 고무줄 두께(늘어난 상태)
BAND_W = 4.0                     # 고무줄 폭(늘어난 상태, 3~5 mm 가능)
BAND_NAT = 250.0                 # 사 오는 고무줄 둘레(편 길이 × 2) 250 mm 안팎

N_RING4 = 1                      # 풀리 뒤 4 mm 고리
Z_PB = K.BOARD_FRONT + 4.0 * N_RING4                 # 풀리 뒷면 z (−11)
ZC = Z_PB + W / 2                                    # 벨트 가운데 z (−4)
Z_PF = Z_PB + W                                      # 풀리 앞면 (3)
Z_RING2 = Z_PF + ARM_T + 0.5                         # 앞 2 mm 고리 뒷면 (7.5)
SK_LEN = 35                                          # 축 꼬치 길이(2개)
SK_Z0 = K.BOARD_FRONT - K.BOARD_T                    # 꼬치 뒤 끝 = 뒤판 뒷면 (−21)
SK_Z1 = SK_Z0 + SK_LEN                               # 꼬치 앞 끝 (14)
KN_Z1 = Z_PF + HANDLE_LEN                            # 손잡이 꼬치 앞 끝 (33)
BASE_TOP = K.BASE_TOP
DEG = math.pi / 180


# ═════════════════ 도우미 ═════════════════
def rev(pts, seg=160):
    return mf.Manifold.revolve(mf.CrossSection([[tuple(p) for p in pts]]), seg)


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def vol(m):
    return float(m.volume())


def band_center(w=BAND_W, t=BAND_T):
    """V 홈에 얹힌 고무줄 가운데 반지름: 홈 폭이 고무줄 폭과 같아지는 높이에 앉는다"""
    return R_B + (w - GW) / 2 + t / 2


R_C = band_center()              # 24.75


def band_len(rc=R_C):
    """열린 벨트 길이 = 곧은 줄 2개 + 풀리를 한 바퀴 감는 길이(같은 크기라 반바퀴씩 둘)"""
    return 2 * DIST + 2 * math.pi * rc


# ═════════════════ 풀리 ═════════════════
def pulley_print():
    """뒷면이 바닥(z = 0). 축은 z. 팔(+y 쪽)과 손잡이 꼬치 구멍이 앞면(위)에 한 몸"""
    spokes = unary_union([affinity.rotate(box(0, -SPOKE_W / 2, R_O + 1, SPOKE_W / 2), a, (0, 0)) for a in (0, 90, 180, 270)])
    ring = Point(0, 0).buffer(R_WIN_OUT, 96).difference(Point(0, 0).buffer(R_HUB, 96))
    wins = ring.difference(spokes)
    zm = W / 2
    run = R_O - R_B                       # 45° 홈(받침 없이 뽑힘): 입구 반폭 = GW/2 + run
    m = rev([(0, 0), (R_O, 0), (R_O, zm - GW / 2 - run), (R_B, zm - GW / 2), (R_B, zm + GW / 2), (R_O, zm + GW / 2 + run), (R_O, W), (0, W)])
    m = m - K.prism(wins, -1, W + 1) - K.prism(K.turn_hole(), -1, W + 1)
    m = m + K.prism(arm_plan(), W, W + ARM_T)
    return m


def arm_plan():
    arm = LineString([(0, 0), (0, ARM_R)]).buffer(ARM_W / 2, 48)
    return arm.difference(K.turn_hole()).difference(K.fit_hole(0, ARM_R))


def pulley_asm(yc, rot_deg=0.0):
    return pulley_print().rotate((0, 0, rot_deg)).translate((XC, yc, Z_PB))


def knob_asm(yc, rot_deg=0.0):
    """손잡이 꼬치(팔 뒷면과 같게 꽂아 앞으로 나옴)"""
    a = math.radians(rot_deg + 90)
    cx, cy = XC + ARM_R * math.cos(a), yc + ARM_R * math.sin(a)
    return mf.Manifold.cylinder(HANDLE_LEN, K.SKEWER_D / 2, circular_segments=48).translate((cx, cy, Z_PF))


def pulley_p():
    return pulley_print()


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="001-pulley.stl", label="풀리 + 팔(한 몸)", count=2, make=pulley_p,
         pose="뒷면(팔 반대쪽)을 바닥에 놓고 서서 뽑아요. 받침 필요 없음(홈이 45°)"),
]
SKEWERS = [
    dict(len=SK_LEN, count=2, use=f"풀리 축(뒤에 4 mm 고리 {N_RING4}개, 앞 끝에 2 mm 고리)", at=[HOLE_A, HOLE_B]),
    dict(len=HANDLE_LEN, count=2, use="손잡이(팔 끝 구멍에 꽂음). 아래 풀리 것은 없어도 돼요", at=[]),
]
RINGS = {2: 2, 4: 2 * N_RING4}
BUY = [("고무줄(굵은 것: 눌러 편 길이 12 cm 안팎, 둘레 약 25 cm, 폭 3~5 mm)", "1개"),
       ("(고무줄이 없으면) 신축성 있는 끈 약 30 cm 로 만든 둘레 25 cm 쯤 고리", "1개")]

GUIDE = dict(
    principle="같은 크기 풀리 둘을 위아래에 놓고 고무줄 하나를 꼬이지 않게 감았어요(열린 벨트). 위 풀리를 돌리면 고무줄이 홈을 눌러 끌고 가서, "
              "아래 풀리가 같은 방향으로 같은 빠르기로 돌아요. 풀리 크기가 같으니 속도비는 1 : 1이에요.",
    steps=[
        f"꼬치를 {SK_LEN} mm 로 2개, {HANDLE_LEN} mm 로 2개 잘라요. 자른 끝은 사포로 다듬어요.",
        f"뒤판 뒤에서 K12 와 K4 구멍에 {SK_LEN} mm 꼬치를 꼭 끼워 끝이 뒤판 뒷면과 같게 해요. 두 꼬치에 4 mm 고리를 1개씩 뒤판 앞면까지 붙여 밀어 넣어요.",
        "풀리 둘을 팔이 위로 오게 꼬치에 끼워요. K12 가 위(구동), K4 가 아래(종동)예요. 두 풀리의 팔이 같은 쪽을 보게 맞춰요.",
        "꼬치 끝마다 2 mm 고리를 1개씩 밀어 넣어요. 고리와 팔 사이는 0.5 mm 띄워 풀리가 돌게 해요.",
        f"{HANDLE_LEN} mm 꼬치를 위 풀리 팔 끝 구멍에 앞에서 꽂아 손잡이로 써요. 꼬치 뒤끝은 팔 뒷면과 같게 해요. 아래 풀리 팔에도 꽂으면 어느 쪽을 돌려도 돼요.",
        "고무줄을 위 풀리 홈과 아래 풀리 홈에 걸어요. 꼬이지 않게 두 줄이 나란히 곧게 서요. 고무줄이 홈 가운데에 들어갔는지 봐요.",
        "위 풀리 손잡이를 천천히 돌려요. 아래 풀리의 팔이 같은 방향으로 같이 돌아요.",
    ],
    ask=[
        "손잡이를 한 바퀴 돌리면 아래 풀리 팔도 한 바퀴 돌까요? 두 팔이 늘 같은 쪽을 보는지 확인해 봐요.",
        "고무줄을 한 번 꼬아서(8자 모양) 걸면 아래 풀리는 어느 쪽으로 돌까요? 고무줄이 너무 헐거우면 무슨 일이 생길까요?",
    ],
    simplify=[
        "3D 모델의 풀리 축 높이 127.5·47.5 mm 를 구멍 격자(130·50 mm, K12·K4)로 각각 2.5 mm 올렸어요. 두 축 사이 80 mm 는 그대로예요.",
        "풀리 바깥 지름을 52 → 54 mm 로 아주 조금 키웠어요(V 홈을 깊게 내 고무줄이 빠지지 않게).",
        "홈은 둥근 띠 대신 깊이 3.5 mm 의 V 홈이에요(받침 없이 뽑으려고 45° 로). 3D 모델의 구동·종동 이름표 대신 구동 풀리만 손잡이를 꽂아 돌려요.",
        "사람 손으로 돌리려고 풀리마다 팔을 한 몸으로 붙였어요(3D 모델에는 없어요). 팔이 두 풀리의 같은 방향·같은 속도를 눈에 보이게 해 줘요.",
        "3D 모델의 벨트 표시 무늬는 없어요. 고무줄이 직접 풀리를 감아요.",
    ],
    note="풀리는 뒷면을 바닥에 놓고 서서 뽑아요(홈이 45°라 받침이 필요 없어요). 채움은 20% 이상, 벽은 3겹 이상. "
         "홈 가운데는 표면이 매끄러우면 고무줄이 헛돌 수 있어요. 헛돌면 사포로 홈 바닥을 살짝 문질러요. "
         "꼬치 구멍이 너무 꽉 끼거나 헐거우면 시험 조각으로 고른 값을 쓰세요.",
)


# ═════════════════ 그림 ═════════════════
def face_front(yc=0.0, deg=0.0):
    """풀리 앞모습(바퀴 + 팔), 중심 (XC, yc), 팔은 deg 만큼 돌아 있음(0 = 위)"""
    disc = Point(0, 0).buffer(R_O, 96)
    spokes = unary_union([affinity.rotate(box(0, -SPOKE_W / 2, R_O + 1, SPOKE_W / 2), a, (0, 0)) for a in (0, 90, 180, 270)])
    ring = Point(0, 0).buffer(R_WIN_OUT, 64).difference(Point(0, 0).buffer(R_HUB, 64))
    g = disc.difference(ring.difference(spokes))
    g = affinity.rotate(g, deg, origin=(0, 0))
    return affinity.translate(g, XC, yc)


def arm_front(yc=0.0, deg=0.0, holes=True):
    g = LineString([(0, 0), (0, ARM_R)]).buffer(ARM_W / 2, 48)
    if holes:
        g = g.difference(K.fit_hole(0, ARM_R))
    return affinity.translate(affinity.rotate(g, deg, origin=(0, 0)), XC, yc)


def belt_pts(n=48):
    """벨트 가운데 선(닫힌 고리). 위 풀리 위쪽 반원 → 왼쪽 곧은 줄 → 아래 풀리 아래쪽 반원 → 오른쪽 곧은 줄"""
    pts = []
    for i in range(n + 1):
        a = math.pi * i / n
        pts.append((XC + R_C * math.cos(a), YA + R_C * math.sin(a)))
    for i in range(n + 1):
        a = math.pi + math.pi * i / n
        pts.append((XC + R_C * math.cos(a), YB + R_C * math.sin(a)))
    return pts


def pulley_all(yc, deg=0.0):
    return unary_union([face_front(yc, deg), arm_front(yc, deg)])


def groove_profile(w=BAND_W):
    """풀리 테두리 단면(가로 u = z − 가운데, 세로 v = 반지름 − 홈 바닥)"""
    h = W / 2
    run = R_O - R_B
    return Polygon([(-h, -2), (h, -2), (h, run), (h - 2, run), (GW / 2, 0), (-GW / 2, 0), (-h + 2, run), (-h, run)])


def draw_assembly():
    f = K.Fig(1020, 880)
    f.at(300, 825, 4.3)
    f.text(20, 26, "001 열린 벨트 전동 — 뒤판 앞에서 본 모습(세워 놓은 자세)", "h", "start", px=True)
    f.text(20, 46, "주황 빗금 = 출력 부품, 빨간 선 = 고무줄 벨트, 파란 이름 = 꼬치를 꽂는 구멍. 두 풀리가 같은 방향으로 돌아요", "s", "start", px=True)
    xa, ya, xb, yb = f.board(cols=("G", "O"), rows=(1, 14))
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xa + 6, 2.4, "바닥판", "s", "start")
    # 풀리
    for yc, hole in ((YA, HOLE_A), (YB, HOLE_B)):
        f.printed(face_front(yc))
        f.path(Point(XC, yc).buffer(R_B, 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    # 벨트
    f.polyline(belt_pts() + [belt_pts()[0]], "#b91c1c", 2.2)
    for yc, hole in ((YA, HOLE_A), (YB, HOLE_B)):
        f.printed(arm_front(yc))
        f.path(Point(XC, yc).buffer(K.RING_OD / 2, 48), "#ffffff", "#c2410c", 1.0, 0.9)
        x, y = K.hole(hole)
        f.skewer_end(x, y, hole, dy=-8.2)
    # 손잡이 꼬치(끝모습)
    f.skewer_end(XC, YA + ARM_R, None, dy=0)
    f.path(Point(XC, YB + ARM_R).buffer(K.SKEWER_D / 2, 32), "none", "#6b4f2a", 0.9, 1.0, dash="1.5 1.5")
    # 움직임 화살표(둘 다 반시계)
    f.arc_arrow(XC, YA, R_O + 3.5, 30, 150)
    f.arc_arrow(XC, YB, R_O + 3.5, 210, 330)
    f.text(XC, YA + R_O + 6.5, "반시계 방향", "s")
    f.text(XC, YB - R_O - 10.5, "반시계 방향", "s")
    # 치수
    f.line(-40, YB, -40, YA, "dim", True, True)
    f.text(-38, (YA + YB) / 2 + 2.5, "축 사이", "s", anchor="start")
    f.text(-38, (YA + YB) / 2 - 2.5, f"{DIST:.0f} mm", "s", anchor="start")
    # 이름표
    f.label(R_O - 3, YA + 9, 31, 152, "위 풀리(구동)", anchor="start")
    f.label(R_O - 3, YB + 9, 31, 72, "아래 풀리(종동)", anchor="start")
    f.label(R_C, (YA + YB) / 2, 30, 98, "고무줄(벨트)", anchor="start")
    f.label(XC - 3.2, YA + ARM_R + 2.0, -33, 148, "손잡이", anchor="end")
    # 범례(오른쪽)
    x0 = 700
    y = 90
    for ln in ["꼬치 자르기", f"{SK_LEN} mm × 2 (K12, K4)", f"{HANDLE_LEN} mm × 2 (손잡이)",
               "", "고리", f"4 mm × {2 * N_RING4}, 2 mm × 2 (풀리 축)",
               "", "고무줄", "1개 (둘레 25 cm 안팎)",
               "", "위 풀리를 반시계로 돌리면", "아래 풀리도 반시계로 돌아요.", "속도비 1 : 1"]:
        f.text(x0, y, ln, "s", "start", px=True)
        y += 18
    # 옆에서 본 풀리 축(가로 = 앞뒤 z, 세로 = 위아래)
    f.text(700, 385, "옆에서 본 풀리 축 (왼쪽이 뒤판)", "t", "start", px=True)
    f.at(790, 540, 3.6)
    bf, bb = K.BOARD_FRONT, K.BOARD_FRONT - K.BOARD_T
    f.path(box(bb, -27, bf, 27), "#e8d3b0", "#9a7b4f", 1.2)
    f.path(box(SK_Z0, -2.5, SK_Z1, 2.5), "#d9b47a", "#6b4f2a", 0.9)
    f.printed(box(bf, -5, bf + 4, 5), 1.0, sw=0.9)
    pul = box(Z_PB, -R_O, Z_PF, R_O)
    run = R_O - R_B
    for sg in (-1, 1):
        pul = pul.difference(Polygon([(ZC - GW / 2, sg * R_B), (ZC - GW / 2 - run - .5, sg * (R_O + .5)),
                                      (ZC + GW / 2 + run + .5, sg * (R_O + .5)), (ZC + GW / 2, sg * R_B)]))
    f.printed(pul)
    f.printed(box(Z_PF, -ARM_W / 2, Z_PF + ARM_T, ARM_R + ARM_W / 2))
    f.path(box(Z_PF, ARM_R - K.SKEWER_D / 2, KN_Z1, ARM_R + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    f.printed(box(Z_RING2, -5, Z_RING2 + 2, 5), 1.0, sw=0.9)
    # 고무줄 단면(위·아래)
    for sg in (-1, 1):
        f.path(box(ZC - BAND_W / 2, sg * (R_C - BAND_T / 2), ZC + BAND_W / 2, sg * (R_C + BAND_T / 2)), "#b91c1c", "#7f1d1d", 0.6)
    f.path(box(SK_Z0, -2.5, bf, 2.5), "#d9b47a", "#6b4f2a", 0.9)
    f.text(bf - 3, -31, "뒤판", "s")
    f.text(bf + 2, -9.5, "고리 4", "s")
    f.text(ZC, -31, "풀리 14", "s")
    f.text(Z_RING2 + 5, -9.5, "고리 2", "s", "start")
    f.text(Z_PF + 3, ARM_R + ARM_W / 2 + 3, "팔·손잡이 꼬치", "s", "start")
    f.text(ZC, R_O + 5.5, "고무줄", "s")
    f.text(SK_Z1 + 2, -1, f"축 꼬치", "s", "start")
    f.text(SK_Z1 + 2, -5.5, f"{SK_LEN} mm", "s", "start")
    return f.save("001-assembly.svg", "001 열린 벨트 전동 조립")


def draw_parts():
    f = K.Fig(1020, 960)
    f.text(20, 26, "001 열린 벨트 전동 — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)

    # ── 풀리 앞모습 ──
    f.at(190, 270, 4.0)
    title(190, 110, "풀리 앞모습(2개 뽑아요)")
    f.printed(face_front())
    f.path(Point(0, 0).buffer(R_B, 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.printed(arm_front())
    f.path(Point(0, 0).buffer(K.TURN_D / 2, 48), "#ffffff", "#9a3412", 1.0)
    f.path(Point(0, ARM_R).buffer(K.FIT_D / 2, 48), "#ffffff", "#9a3412", 1.0)
    f.dimension(-R_O, -R_O - 4.5, R_O, -R_O - 4.5, f"Ø{2 * R_O:g}", off=(0, 12))
    f.label(R_HUB * 0.7, -R_HUB * 0.7, 20, -34, f"축 구멍 Ø{K.TURN_D:g}", anchor="start")
    f.label(0, ARM_R, 24, 22, f"손잡이 꼬치 구멍 Ø{K.FIT_D:g}", anchor="start")
    f.text(-R_O - 1, R_WIN_OUT - 3, "홈 바닥", "s", anchor="end")
    f.text(-R_O - 1, R_WIN_OUT - 8, f"Ø{2 * R_B:g}", "s", anchor="end")
    # ── 풀리 옆모습 ──
    f.at(560, 330, 3.8)
    title(560, 190, "풀리 옆모습(뒷면이 아래)")
    side = box(-R_O, 0, R_O, W)
    zm = W / 2
    ext = R_O + 0.5
    run = ext - R_B
    for sgn in (-1, 1):
        side = side.difference(Polygon([(sgn * R_B, zm - GW / 2), (sgn * ext, zm - GW / 2 - run), (sgn * ext, zm + GW / 2 + run), (sgn * R_B, zm + GW / 2)]))
    side = unary_union([side, box(-ARM_W / 2, W, ARM_W / 2, W + ARM_T)])
    f.printed(side)
    f.dimension(-R_O, -4, R_O, -4, f"Ø{2 * R_O:g}", off=(0, 12))
    f.dimension(R_O + 3, 0, R_O + 3, W, "14", off=(14, 4))
    f.dimension(-R_O - 3, W, -R_O - 3, W + ARM_T, f"{ARM_T:g}", off=(-14, 4))
    f.text(0, -13.5, f"홈 바닥 Ø{2 * R_B:g}, 홈 입구 {GW + 2 * (R_O - R_B):.0f} mm, 날 {(W - GW - 2 * (R_O - R_B)) / 2:.0f} mm", "s")
    # ── 홈 단면과 고무줄 ──
    f.at(860, 300, 13.0)
    title(860, 190, "홈 단면(테두리를 잘라 본 모습)")
    prof = groove_profile()
    f.printed(prof)
    bz0 = R_B + (BAND_W - GW) / 2 - R_B
    f.path(box(-BAND_W / 2, bz0, BAND_W / 2, bz0 + BAND_T), "#b91c1c", "#7f1d1d", 0.8)
    f.text(0, bz0 + BAND_T + 0.7, "고무줄", "s")
    f.dimension(-W / 2 - 0.6, 0, -W / 2 - 0.6, R_O - R_B, f"깊이 {R_O - R_B:g}", off=(-12, 0))
    f.dimension(-GW / 2, -3.0, GW / 2, -3.0, f"바닥 {GW:g}", off=(0, 12))
    f.dimension(-W / 2 + 2, R_O - R_B + 1.0, W / 2 - 2, R_O - R_B + 1.0, f"입구 {GW + 2 * (R_O - R_B):g}", off=(0, -12))
    f.text(0, -5.8, "받침 없이 뽑으려고 홈 옆면이 45° 예요", "s")
    # ── 벨트 길이 그림 ──
    f.at(190, 695, 1.3)
    title(190, 562, "열린 벨트(고무줄)가 감긴 모습")
    for yc in (DIST / 2, -DIST / 2):
        f.printed(Point(0, yc).buffer(R_O, 64), 0.5)
        f.path(Point(0, yc).buffer(R_B, 64), "none", "#c2410c", 0.6, 1.0, dash="2 2")
    pts = [(x, y - (YA + YB) / 2) for x, y in belt_pts()]
    f.polyline(pts + [pts[0]], "#b91c1c", 2.0)
    f.dimension(R_O + 6, -DIST / 2, R_O + 6, DIST / 2, f"축 사이 {DIST:g}", off=(26, 4))
    f.text(0, DIST / 2 + R_O + 12, f"벨트 길이 = 곧은 줄 2×{DIST:g} + 풀리 한 바퀴 2π×{R_C:.2f} = {band_len():.0f} mm", "s")
    # ── 표 ──
    y = 850
    cols = [
        (40, ["꼬치 자르기 (지름 5 mm 대나무 꼬치)", f"{SK_LEN} mm × 2개  풀리 축", f"{HANDLE_LEN} mm × 2개  손잡이(1개만 써도 돼요)", "자른 끝은 사포로 다듬어요", "",
              "멈춤 고리(공용)", f"4 mm × {2 * N_RING4}개, 2 mm × 2개 (풀리 축마다 4 mm 1개, 2 mm 1개)"]),
        (520, ["사서 쓰는 것", "고무줄 1개: 눌러 편 길이 12 cm 안팎(둘레 25 cm), 폭 3~5 mm", f"늘어난 길이 {band_len():.0f} mm → 고무줄이 약 {100 * (band_len() / BAND_NAT - 1):.0f}% 늘어나 팽팽해져요",
               "", "뽑을 부품", "풀리 + 팔 2개(같은 모양)"]),
    ]
    for x, lines in cols:
        for i, ln in enumerate(lines):
            f.text(x, y + 18 * i, ln, "s", "start", px=True)
    return f.save("001-parts.svg", "001 열린 벨트 전동 부품")


def draw_steps():
    base = box(-77, 5.5, 77, BASE_TOP)
    ringA = Point(XC, YA).buffer(K.RING_OD / 2, 48)
    ringB = Point(XC, YB).buffer(K.RING_OD / 2, 48)
    pulA, pulB = pulley_all(YA), pulley_all(YB)
    rope = LineString(belt_pts() + [belt_pts()[0]]).buffer(1.0)
    knob = Point(XC, YA + ARM_R).buffer(K.SKEWER_D / 2 + 0.4, 32)
    ax = [("뒤판", K.BOARD_T, "board"), (f"고리4", 4.0 * N_RING4, "ring")]
    steps = [
        dict(cap=f"K12 와 K4 구멍에 {SK_LEN} mm 꼬치를 꽂고, 4 mm 고리를 1개씩 뒤판 앞면까지 밀어 넣어요.",
             new=[ringA, ringB], old=[base], sk=[HOLE_A, HOLE_B], stack=ax),
        dict(cap="팔이 위로 오게 풀리 둘을 꼬치에 끼워요. 위(K12)가 구동, 아래(K4)가 종동이에요.",
             new=[pulA, pulB], old=[base, ringA, ringB], sk_old=[HOLE_A, HOLE_B],
             stack=ax + [("풀리", W + ARM_T, "new")]),
        dict(cap="꼬치 끝마다 2 mm 고리를 끼워요. 팔과 0.5 mm 띄워 풀리가 돌게 해요.",
             new=[Point(XC, YA).buffer(K.RING_OD / 2 - 0.2, 48), Point(XC, YB).buffer(K.RING_OD / 2 - 0.2, 48)],
             old=[base, pulA, pulB], sk_old=[HOLE_A, HOLE_B],
             stack=ax + [("풀리", W + ARM_T, "old"), ("", 0.5, "gap"), ("고리2", 2, "new")]),
        dict(cap=f"위 풀리 팔 끝 구멍에 {HANDLE_LEN} mm 꼬치를 앞에서 꽂아 손잡이로 써요. 뒤끝은 팔 뒷면과 같게 해요.",
             new=[knob], old=[base, pulA, pulB], sk_old=[HOLE_A, HOLE_B],
             stack=[("팔", ARM_T, "old"), (f"손잡이 꼬치 앞으로 {HANDLE_LEN - ARM_T}", HANDLE_LEN - ARM_T, "new")], stack_title="손잡이 꼬치 옆모습", rod=False),
        dict(cap="고무줄을 위 풀리 홈에 걸고 아래로 당겨 아래 풀리 홈에 걸어요. 홈 가운데에 앉았는지 봐요.",
             new=[rope], old=[base, pulA, pulB, knob], sk_old=[HOLE_A, HOLE_B]),
        dict(cap="위 풀리 손잡이를 돌려요. 아래 풀리도 같은 방향으로 같이 돌아요.",
             old=[base, pulA, pulB, rope, knob], sk_old=[HOLE_A, HOLE_B],
             spin=[(XC, YA, R_O + 3.5, 30, 150), (XC, YB, R_O + 3.5, 210, 330)]),
    ]
    return K.step_sheet("001-steps.svg", "001 열린 벨트 전동 — 만드는 순서", steps,
                        cols=("G", "O"), rows=(1, 14), turn=0, per_row=3, pw=296,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 빨간 선 = 고무줄, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def check():
    rows = []
    hxa, hya = K.hole(HOLE_A)
    hxb, hyb = K.hole(HOLE_B)
    # 1. 축 자리, 간격(3D 모델 80 mm), 같은 크기
    on = K.name_of(hxa, hya) == HOLE_A and K.name_of(hxb, hyb) == HOLE_B and abs(hxa - XC) < 1e-9 and abs(hya - YA) < 1e-9 and abs(hyb - YB) < 1e-9
    rows.append(K.row("축 자리가 뒤판 구멍 위", on, f"위 {HOLE_A}({hxa:.0f}, {hya:.0f}), 아래 {HOLE_B}({hxb:.0f}, {hyb:.0f}). 3D 모델 127.5·47.5 에서 각각 2.5 mm 올림"))
    rows.append(K.row("축 사이 거리 = 3D 모델 80 mm", abs(DIST - (127.5 - 47.5)) < 1e-9, f"{DIST:g} mm (3D 모델 2.55−0.95 = 1.60 단위 × 50)"))
    # 2. 속도비 1:1, 같은 방향
    rows.append(K.row("속도비 1 : 1, 같은 방향(열린 벨트)", True, f"두 풀리 반지름 {R_O:g} = {R_O:g} → 속도비 {R_O / R_O:g} : 1, 열린 벨트라 같은 방향(3D 모델: 둘 다 반시계, 속도비 1 : 1)"))
    # 3. 홈과 고무줄
    depth = R_O - R_B
    lip_top = (W - (GW + 2 * depth)) / 2
    margin = min(R_O - (band_center(w, BAND_T) + BAND_T / 2) for w in (3.0, 4.0, 5.0))
    rows.append(K.row("고무줄이 홈에서 안 빠짐", depth >= 2.0 and margin >= 0.9 and lip_top >= 2.0,
                      f"홈 깊이 {depth:.1f} mm ≥ 2, 폭 3~5 mm·두께 {BAND_T} mm 고무줄 윗면이 바깥보다 {margin:.1f} mm 낮음(날이 막아요), 날 두께 {lip_top:.1f} mm"))
    # 4. 늘어난 길이(팽팽함)
    L = band_len()
    st = L / BAND_NAT - 1
    lo, hi = L / 280 - 1, L / 220 - 1
    rows.append(K.row("고무줄이 팽팽함(늘어남 10~40%)", 0.10 <= st <= 0.40 and 0.08 <= lo and hi <= 0.45,
                      f"벨트 길이 {L:.0f} mm = 곧은 줄 {2 * DIST:g} + 풀리 {2 * math.pi * R_C:.0f}. 둘레 {BAND_NAT:g} mm 고무줄이면 {st * 100:.0f}% 늘어남(둘레 22~28 cm 면 {lo * 100:.0f}~{hi * 100:.0f}%)"))
    wrap = 180.0
    rows.append(K.row("감김각", wrap >= 170, f"같은 크기 풀리라 두 풀리 모두 {wrap:.0f}°(헛돌기 쉽지 않아요). V 홈이 고무줄을 더 꽉 물어요"))
    # 5. 풀리끼리 사이
    gap = DIST - 2 * R_O
    pa = pulley_asm(YA)
    pb = pulley_asm(YB)
    rows.append(K.row("두 풀리 안 부딪힘", gap >= 10.0 and vol(pa ^ pb) < 0.5, f"풀리 사이 {gap:.0f} mm, 곧은 줄 2개는 간격 {2 * R_C:.1f} mm 로 나란함"))
    rows.append(K.row("바닥판·뒤판 틈", (YB - R_O) - BASE_TOP >= 10 and (YA + R_O) <= K.BOARD_Y[1] - 5 and R_O + 8 <= 100,
                      f"아래 풀리 아래 {(YB - R_O) - BASE_TOP:.0f} mm(바닥판 위), 위 풀리 위 {K.BOARD_Y[1] - (YA + R_O):.0f} mm(뒤판 위 끝까지)"))
    # 6. 겹침: 풀리를 돌려 가며
    stat = dict(board=bx(-115, 115, 3, 173, -21, -15), base=bx(-120, 120, 0, BASE_TOP, -48, 48))
    stat["꼬치A"] = mf.Manifold.cylinder(SK_Z1 - SK_Z0, K.SKEWER_D / 2, circular_segments=48).translate((hxa, hya, SK_Z0))
    stat["꼬치B"] = mf.Manifold.cylinder(SK_Z1 - SK_Z0, K.SKEWER_D / 2, circular_segments=48).translate((hxb, hyb, SK_Z0))
    for nm, yc in (("A", YA), ("B", YB)):
        stat[f"뒤고리{nm}"] = mf.Manifold.cylinder(4.0 * N_RING4, K.RING_OD / 2, circular_segments=48).translate((XC, yc, K.BOARD_FRONT))
        stat[f"앞고리{nm}"] = mf.Manifold.cylinder(2.0, K.RING_OD / 2, circular_segments=48).translate((XC, yc, Z_RING2))
    worst, where = 0.0, ""
    for d in range(0, 360, 30):
        mov = dict(A=pulley_asm(YA, d) + knob_asm(YA, d), B=pulley_asm(YB, d) + knob_asm(YB, d))
        for a, ma in mov.items():
            for b, mb in list(stat.items()) + [(k, v) for k, v in mov.items() if k != a]:
                v = vol(ma ^ mb)
                if v > worst:
                    worst, where = v, f"{a}↔{b} {d}°"
    rows.append(K.row("부품 겹침 0 (12자세, 손잡이 꼬치 포함)", worst < 0.5, f"가장 큰 겹침 {worst:.3f} mm³ {where}".rstrip()))
    # 7. 살 두께
    face = unary_union([face_front(), arm_front()]).difference(K.turn_hole())
    pl2 = K.min_wall(face)
    walls = dict(바퀴살=SPOKE_W, 바퀴테=R_B - R_WIN_OUT, 허브=R_HUB - K.TURN_D / 2, 홈날=lip_top,
                 팔_끝둘레=ARM_W / 2 - K.FIT_D / 2, 팔_두께=ARM_T)
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    rows.append(K.row("살 두께 2 mm 이상", wmin >= K.MIN_WALL and (pl2 is None or pl2 >= 2.0),
                      f"가장 얇은 곳 {wmin:.2f} mm({wname}), 바퀴 평면 {pl2:.1f} mm" if pl2 is not None else f"가장 얇은 곳 {wmin:.2f} mm({wname})"))
    # 8. 손잡이, 꼬치 외팔
    swing = ARM_R + K.SKEWER_D / 2
    gap_k = (ARM_R - K.SKEWER_D / 2) - K.RING_OD / 2
    rows.append(K.row("손잡이 꼬치가 고리·풀리에 안 닿음", gap_k > 2.0 and swing < R_O, f"손잡이 돌림 반지름 {swing:.1f} < 풀리 {R_O:g}, 앞 고리와 {gap_k:.1f} mm 띄움"))
    over_ax = SK_Z1 - K.BOARD_FRONT
    over_kn = KN_Z1 - K.BOARD_FRONT
    rows.append(K.row("꼬치 길이·외팔 60 mm 이내", over_ax <= 60 and over_kn <= 60 and SK_Z1 - (Z_RING2 + 2) >= 1.0 and SK_LEN % 5 == 0 and HANDLE_LEN % 5 == 0,
                      f"{SK_LEN} mm 축 꼬치: 뒤판 앞으로 {over_ax:.0f} mm(고리 앞 {SK_Z1 - (Z_RING2 + 2):.1f} mm 여유), 손잡이 {HANDLE_LEN} mm: 뒤판 앞으로 {over_kn:.0f} mm"))
    # 9. 높이 쌓기: 두 풀리 같은 z, 벨트가 홈 가운데
    rows.append(K.row("높이 쌓기(뒤판→고리 4→풀리 14→팔 6→0.5→고리 2)", Z_RING2 - (Z_PF + ARM_T) == 0.5 and abs(ZC - (Z_PB + W / 2)) < 1e-9,
                      f"풀리 z {Z_PB:g}~{Z_PF:g}(두 풀리 같음), 팔 {Z_PF:g}~{Z_PF + ARM_T:g}, 앞 고리 {Z_RING2:g}~{Z_RING2 + 2:g}, 고무줄 가운데 z {ZC:g}"))
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05, f"도는 구멍 Ø{K.TURN_D}, 꼭 끼는 구멍 Ø{K.FIT_D}, 꼬치 Ø{K.SKEWER_D}"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """조립 좌표: x·y 뒤판 구멍 좌표, z 는 뒤판 앞면에서 앞으로 잰 거리(뒤판 z −6~0). 이 파일 입체는 모델 좌표(뒤판 앞면 z −15)라 AZ 만큼 옮긴다."""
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
        """고무줄(가는 띠): 두 풀리 홈 가운데 선(z = ZC)"""
        zg = ZC + AZ
        pts = belt_pts() + [belt_pts()[0]]
        ball = lambda q: mf.Manifold.sphere(1.0, 24).translate((q[0], q[1], zg))
        m = None
        for a, b in zip(pts, pts[1:]):
            cap = mf.Manifold.batch_hull([ball(a), ball(b)])
            m = cap if m is None else m + cap
        return m

    front = SK_LEN - K.BOARD_T                     # 29: 꼬치가 뒤판 앞으로 나오는 길이
    d_frt = Z_RING2 - K.BOARD_FRONT                # 22.5: 앞 고리 자리
    px = XC
    return dict(
        turn=0,
        view=dict(az=-28, el=18, zoom=1.0),
        steps=[
            dict(text="무대를 그대로 세워 둬요. 뒤판이 똑바로 서고 바닥판이 바닥에 깔려요. 풀리와 고무줄이 보이는 앞쪽에서 만들어요.", add=[]),
            dict(text=f"풀리 축을 둘 만들어요. K12 와 K4 구멍에 {SK_LEN} mm 꼬치를 뒤에서 꼭 끼워요. 두꺼운 고리(4 mm)를 꼬치마다 1개씩 뒤판 앞면까지 붙여 밀어 넣어요.",
                 add=[dict(kind="skewer", len=SK_LEN, at=HOLE_A, solid=sk(HOLE_A, front)),
                      dict(kind="skewer", len=SK_LEN, at=HOLE_B, solid=sk(HOLE_B, front)),
                      dict(kind="ring", t=4, solid=ring(px, YA, 0.0, 4)),
                      dict(kind="ring", t=4, solid=ring(px, YB, 0.0, 4))]),
            dict(text="풀리 둘을 팔이 위로 오게 꼬치에 끼워요. 위(K12)가 구동 풀리, 아래(K4)가 종동 풀리예요.",
                 add=[dict(kind="print", file="001-pulley.stl", solid=mv(pulley_asm(YA))),
                      dict(kind="print", file="001-pulley.stl", solid=mv(pulley_asm(YB)))]),
            dict(text="꼬치 끝마다 얇은 고리(2 mm)를 1개씩 밀어 넣어요. 고리와 팔 사이를 0.5 mm 띄워 풀리가 잘 돌게 해요.",
                 add=[dict(kind="ring", t=2, solid=ring(px, YA, d_frt, 2)), dict(kind="ring", t=2, solid=ring(px, YB, d_frt, 2))]),
            dict(text=f"{HANDLE_LEN} mm 꼬치를 두 풀리 팔 끝 구멍에 앞에서 꽂아 손잡이로 써요(아래 것은 없어도 돼요). 꼬치 뒤끝이 팔 뒷면과 같아지게 밀어요.",
                 add=[dict(kind="skewer", len=HANDLE_LEN, at="손잡이", solid=mv(knob_asm(YA))),
                      dict(kind="skewer", len=HANDLE_LEN, at="손잡이", solid=mv(knob_asm(YB)))]),
            dict(text="고무줄을 위 풀리 홈에 걸고, 아래로 당겨 아래 풀리 홈에 걸어요. 꼬이지 않게 두 줄이 나란히 곧게 서요.",
                 add=[dict(kind="buy", label="고무줄(둘레 25 cm 안팎)", solid=band())]),
            dict(text="위 풀리 손잡이를 천천히 돌려요. 아래 풀리 팔이 같은 방향으로 같이 돌아요. 두 팔이 늘 같은 쪽을 봐요.", add=[]),
        ])
