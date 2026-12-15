# 010 곡면 원뿔 풀리 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m010.ts, 설계표 docs/mm507-sheets/010.md 를 참고.
# 009(곧은 원뿔 풀리)와 같은 배치인데 풀리 옆선이 곡선이다. 위(구동) 풀리는 오목(나팔꼴), 아래(종동) 풀리는 볼록(종꼴).
# 두 곡선은 「벨트 둘레가 어느 자리에서나 같게」 계산했다. 그래서 고무줄을 옮겨도 늘어난 정도(팽팽함)가 같다.
# 구멍판에서는 축이 뒤판에서 앞으로 나오므로 풀리가 앞뒤(z)로 길다. 고무줄은 앞뒤로 밀어 옮긴다.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8). z 는 이 파일 안에서 **뒤판 앞면 = 0, 앞이 +**(뒤판은 z −6~0).
# (check() 의 바닥판·steps3d 입체가 모두 이 좌표. 3D 모델 좌표 z 는 여기서 −15 한 값이다.)
import math

import manifold3d as mf
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 10
NAME = "곡면 원뿔 풀리"
MODEL = "m010"

# ═════════════════ 치수 ═════════════════
HOLE_T, HOLE_B = "K11", "K4"             # 위(구동) 축, 아래(종동) 축
XC = 0.0
YT, YB = K.hole(HOLE_T)[1], K.hole(HOLE_B)[1]   # 120, 50
CD = YT - YB                             # 축 사이 70 mm (3D 모델 75 mm)

R0, R1 = 22.0, 10.0                      # 큰 쪽·작은 쪽 반지름(3D 모델 25·11 mm)
LS = 26.0                                # 벨트가 닿는 곡면의 길이(3D 모델 45 mm)
POW = 1.6                                # 곡면 지수(3D 모델과 같음)
BIG_DISC = 3.0                           # 큰 쪽 가장자리가 곡면보다 솟은 높이(벨트가 못 넘게)
BIG_T = 2.0                              # 큰 쪽 가장자리 판 두께
LIP_N = 2.0                              # 종동 작은 쪽 비탈 높이(45°)
LIP_D = 5.0                              # 구동 앞쪽 비탈 높이(45°) = 앞판 반지름이 R1 + 5
PLATE_T = 3.0                            # 구동 손잡이 판 두께
KNOB_R = 18.0                            # 손잡이 구멍 중심 반지름(팔 길이, 18 mm 이상)
KNOB_D, KNOB_H = 10.0, 10.0              # 손잡이 둥근 기둥 지름(꼬치 구멍 둘레 살 2 mm 이상)·높이
HANDLE_LEN = 25                          # 손잡이 꼬치 길이

TZ = BIG_T + LS + LIP_D + PLATE_T        # 구동 풀리 전체 길이 36.5 (손잡이 기둥 빼고)
TD = LIP_N + LS + BIG_T                  # 종동 풀리 전체 길이 30
ZB = 2.0                                 # 풀리 뒷면 z (뒤판 앞면 + 뒤 고리 2 mm)
ZH0 = ZB + TZ - PLATE_T                   # 손잡이 꼬치 뒤끝 = 팔 뒷면 z
ZS0 = ZB + BIG_T                         # 곡면 시작(구동은 큰 쪽, 종동은 작은 쪽도 같은 자리: 4)
ZS1 = ZS0 + LS                           # 곡면 끝(30)
GAP_F = 0.5                              # 풀리와 앞 고리 사이
Z_RF_T = ZB + TZ + GAP_F                 # 구동 앞 고리 뒷면(39)
Z_RF_B = ZB + TD + GAP_F                 # 종동 앞 고리 뒷면(32.5)
SK_T, SK_B = 50, 45                      # 꼬치 길이(구동·종동)
SK_Z0 = -K.BOARD_T                       # 꼬치 뒤끝 = 뒤판 뒷면(−6)
SKT_Z1, SKB_Z1 = SK_Z0 + SK_T, SK_Z0 + SK_B   # 앞 끝(44, 39)

# 벨트(고무줄) 자리: 곡면 길이 안에서 폭 6 mm 가 비탈·가장자리에 안 닿게
BELT_W = 6.0
U_MIN = (BELT_W / 2 + 1.0) / LS          # 0.154
U_MAX = 1 - U_MIN                        # 0.846
BAND_FLAT = 100.0                        # 살 고무줄: 눕힌 길이 약 100 mm(둘레 약 200 mm)

NSEG = 52


# ═════════════════ 곡선 ═════════════════
def belt_len(rt, rb, c=CD):
    """열린 벨트 둘레(두 반지름이 다르면 접선 구간이 비스듬함)"""
    d = rt - rb
    return 2 * math.sqrt(c * c - d * d) + math.pi * (rt + rb) + 2 * d * math.asin(d / c)


def r_top(u):
    """구동(위) 풀리: 뒤(u=0, 큰 쪽)에서 앞(u=1)으로 — 오목(3D 모델과 같은 식)"""
    return R0 + (R1 - R0) * (1 - (1 - u) ** POW)


L0 = belt_len(R0, R1)                    # 벨트 둘레 기준(큰·작은 쪽 끝 자리)


def r_bot(u):
    """종동(아래) 풀리: 벨트 둘레가 항상 L0 가 되도록 푼 반지름(볼록). u 는 뒤에서 앞으로"""
    t = r_top(u)
    a, b = 3.0, 40.0
    fa = belt_len(t, a) - L0
    for _ in range(70):
        m = (a + b) / 2
        fm = belt_len(t, m) - L0
        if (fm > 0) == (fa > 0):
            a, fa = m, fm
        else:
            b = m
    return (a + b) / 2


def r_mirror(u):
    """3D 모델식(두 반지름의 합이 일정) — 비교용"""
    return R0 + R1 - r_top(u)


def r_line_t(u):
    return R0 + (R1 - R0) * u            # 009 곧은 원뿔 — 비교용


def r_line_b(u):
    return R1 + (R0 - R1) * u


# ═════════════════ 도우미 ═════════════════
def rev(pts, seg=128):
    return mf.Manifold.revolve(mf.CrossSection([[tuple(p) for p in pts]]), seg)


def vol(m):
    return float(m.volume())


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def cyl(x, y, z0, z1, r, seg=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, seg).translate((x, y, z0))


def driver_profile():
    """구동 풀리 윤곽(반지름, z), 뒤(큰 쪽)가 z=0"""
    pts = [(0, 0), (R0 + BIG_DISC, 0), (R0 + BIG_DISC, BIG_T), (R0, BIG_T)]
    pts += [(r_top(i / NSEG), BIG_T + LS * i / NSEG) for i in range(1, NSEG + 1)]
    pts += [(R1 + LIP_D, BIG_T + LS + LIP_D), (R1 + LIP_D, TZ), (0, TZ)]
    return pts


def driven_profile():
    """종동 풀리 윤곽(반지름, z), 큰 쪽(앞)이 z'=0 — 큰 쪽을 바닥에 놓고 뽑는 자세. 작은 쪽(뒤)은 위"""
    pts = [(0, 0), (R0 + BIG_DISC, 0), (R0 + BIG_DISC, BIG_T), (r_bot(1.0), BIG_T)]
    pts += [(r_bot(1 - i / NSEG), BIG_T + LS * i / NSEG) for i in range(1, NSEG + 1)]
    pts += [(r_bot(0.0) + LIP_N, TD), (0, TD)]
    return pts


# ═════════════════ 풀리 ═════════════════
def arm_shape():
    """손잡이 팔: 축에서 +y 로 KNOB_R 까지 이어진 둥근 막대"""
    return LineString([(0, 0), (0, KNOB_R)]).buffer(KNOB_D / 2, 48)


def driver_print():
    """뒤(큰 쪽)가 바닥(z=0), 앞에 손잡이 팔 + 꼬치 손잡이 기둥. 구멍은 꼬치 둘레를 도는 구멍"""
    m = rev(driver_profile()) - K.prism(K.turn_hole(), -1, TZ + 1)
    arm = arm_shape().difference(K.turn_hole()).difference(K.fit_hole(0, KNOB_R))
    m = m + K.prism(arm, TZ - PLATE_T, TZ)
    boss = Point(0, KNOB_R).buffer(KNOB_D / 2, 64).difference(K.fit_hole(0, KNOB_R))
    m = m + K.prism(boss, TZ - 0.4, TZ + KNOB_H)
    return m


def driven_print():
    """큰 쪽(앞)이 바닥(z=0). 작은 쪽(뒤)의 45° 비탈은 받침 없이 뽑혀요"""
    return rev(driven_profile()) - K.prism(K.turn_hole(), -1, TD + 1)


def driver_asm(deg=0.0):
    return driver_print().rotate((0, 0, deg)).translate((XC, YT, ZB))


def driven_asm():
    """뒤집어 달아요: 큰 쪽이 앞"""
    return driven_print().rotate((180, 0, 0)).translate((XC, YB, ZB + TD))


def driver_p():
    return driver_print()


def driven_p():
    return driven_print()


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="010-driver.stl", label="구동 풀리(오목) + 손잡이 팔(한 몸)", count=1, make=driver_p,
         pose="큰 쪽(뒤)을 바닥에 놓고 서서 뽑아요. 손잡이 팔 아래(7 mm 가량)에 서포트를 켜서 뽑아요. 곡면·앞쪽 비탈은 받침이 필요 없어요"),
    dict(file="010-driven.stl", label="종동 풀리(볼록)", count=1, make=driven_p,
         pose="큰 쪽(앞)을 바닥에 놓고 서서 뽑아요. 뒤쪽 45° 비탈은 받침 없이 돼요(처지면 서포트를 켜요)"),
]
SKEWERS = [
    dict(len=SK_T, count=1, use="구동 풀리 축(뒤 고리 2 mm, 앞 고리 2 mm)", at=[HOLE_T]),
    dict(len=SK_B, count=1, use="종동 풀리 축(뒤 고리 2 mm, 앞 고리 2 mm)", at=[HOLE_B]),
    dict(len=HANDLE_LEN, count=1, use="손잡이(구동 풀리 손잡이 팔 끝의 구멍에 꽂음)", at=[]),
]
RINGS = {2: 4, 4: 0}
BUY = [("고무줄(굵기 4~6 mm 넓적한 것, 눕혀서 길이 약 10 cm = 둘레 약 20 cm). 벨트로 써요", "1개(여분 1개)")]

GUIDE = dict(
    principle="위 풀리는 오목하게, 아래 풀리는 볼록하게 깎아서 두 풀리의 곡선이 짝이에요. 이렇게 하면 고무줄 벨트를 앞뒤로 옮겨도 벨트가 필요한 길이가 늘 같아서, 어느 자리에서나 같은 힘으로 팽팽해요. "
              "벨트가 큰 쪽에 있으면 구동 풀리가 한 바퀴 도는 동안 종동 풀리는 더 많이 돌고, 벨트를 작은 쪽으로 옮기면 느려져요. 속도 비가 끊김 없이 바뀌어요.",
    steps=[
        f"꼬치를 {SK_T} mm 1개, {SK_B} mm 1개, {HANDLE_LEN} mm 1개 잘라요. 자른 끝은 사포로 다듬어요.",
        f"위 축을 만들어요. 뒤판 뒤에서 {HOLE_T} 구멍에 {SK_T} mm 꼬치를 끼워 끝이 뒤판 뒷면과 같게 해요. 앞에서 2 mm 고리 1개를 뒤판 앞면까지 밀어 넣어요.",
        f"구동 풀리(손잡이 팔이 달린 것)를 큰 쪽이 뒤로 가게 {HOLE_T} 꼬치에 끼워요. 꼬치 끝에 2 mm 고리를 밀어 넣어요. 풀리와 고리 사이는 0.5 mm 띄워 풀리가 돌게 해요.",
        f"아래 축도 같게 해요. {HOLE_B} 구멍에 {SK_B} mm 꼬치와 2 mm 고리를 끼워요. 종동 풀리는 큰 쪽이 앞으로 가게 끼우고, 꼬치 끝에 2 mm 고리를 넣어요.",
        f"손잡이 꼬치 {HANDLE_LEN} mm 를 구동 풀리 손잡이 팔 끝의 구멍에 뒤에서 앞으로 끝까지 꽂아요(꼬치 뒤끝이 팔 뒷면과 같게 해요. 앞끝은 기둥 위로 12 mm 나와요).",
        "고무줄을 두 풀리의 가운데에 열린 벨트로 걸어요(꼬지 않아요). 두 풀리가 같은 방향으로 돌아요.",
        "손잡이를 천천히 돌려요. 고무줄을 손가락으로 앞으로 밀면 종동 풀리가 빨라지고, 뒤로 밀면 느려져요.",
    ],
    ask=[
        "고무줄이 큰 쪽(구동은 뒤, 종동은 앞)에 가까울수록 종동 풀리가 구동 풀리보다 빠를까요, 느릴까요? 손잡이를 같은 속도로 돌리고 비교해 봐요.",
        "곧은 원뿔 풀리(009)는 벨트를 옮길 때 고무줄이 느슨해졌다 팽팽해졌다 해요. 이 풀리는 왜 어디서나 같은 팽팽함일까요? 풀리 옆선을 손가락으로 따라가 봐요.",
    ],
    simplify=[
        "축 사이를 75 mm 에서 70 mm 로 줄였어요. 위 축은 3D 모델 높이 125 mm 에서 120 mm(K11)로 5 mm 내리고, 아래 축은 50 mm 그대로(K4)예요.",
        "풀리 크기를 줄였어요: 큰 쪽 반지름 25 → 22 mm, 작은 쪽 11 → 10 mm, 곡면 길이 45 → 26 mm. 곡선 식(지수 1.6)은 그대로라서 속도 비 범위는 2.2배(3D 모델 2.27배)예요.",
        "아래 풀리의 곡선은 3D 모델처럼 「두 반지름의 합이 일정」이 아니라 「벨트 둘레가 일정」이 되도록 다시 풀었어요. 합이 일정한 모델식은 중간 자리에서 벨트가 약 2 mm 헐거워져요. 이 파일은 그 차이를 0 으로 만들었어요.",
        "3D 모델에서는 벨트가 저절로 옮겨 다녀요. 여기서는 고무줄을 손가락으로 앞뒤로 밀어 옮겨요. 큰 쪽에는 가장자리 턱(3 mm), 작은 쪽에는 45° 비탈을 두어 벨트가 풀리 밖으로 빠지지 않게 했어요.",
        "3D 모델에 없는 손잡이를 구동 풀리 앞에 한 몸으로 붙였어요(손잡이 팔: 축에서 18 mm, 끝에 꼬치 손잡이 구멍). 3D 모델의 양 끝 받침(필로)은 뒤판과 고리가 대신해요.",
        "벨트는 3D 모델의 평평한 띠 대신 넓적한 고무줄이에요. 풀리 표면은 매끈해요(미끄러지면 마스킹테이프를 한 겹 붙여요).",
    ],
    note=f"풀리는 큰 쪽(구동은 뒤, 종동은 앞)을 바닥에 놓고 서서 뽑아요. 구동 풀리 손잡이 팔 끝의 기둥은 위로 서요(팔 아래에 서포트). 곡면 매끈하게 하려면 층 높이 0.12~0.16 mm 로 해요. "
         f"채움 15% 이상, 벽 3겹 이상. 꼬치 구멍이 너무 꽉 끼거나 헐거우면 시험 조각으로 고른 값을 쓰세요. "
         f"고무줄은 PLA 위에서 미끄러질 수 있어요. 눕혀서 길이 약 10 cm(둘레 약 20 cm)인 것을 쓰면 {L0 / (2 * BAND_FLAT) * 100 - 100:.0f}% 정도 늘어나서 팽팽해요.",
)


# ═════════════════ 그림용 모양 ═════════════════
def half_poly(pts, z_off, y_c):
    """윤곽(반지름, z)을 옆모양(가로 z, 세로 y)으로: 위아래 대칭. 꼬치 구멍은 흰 줄로 뺀다"""
    up = [(z_off + z, y_c + r) for r, z in pts]
    dn = [(z_off + z, y_c - r) for r, z in reversed(pts)]
    return Polygon(up + dn).buffer(0)


def side_driver(y_c=YT):
    g = half_poly(driver_profile(), ZB, y_c)
    g = g.difference(box(ZB - 1, y_c - K.TURN_D / 2, ZB + TZ + 1, y_c + K.TURN_D / 2))
    knob = box(ZB + TZ, y_c + KNOB_R - KNOB_D / 2, ZB + TZ + KNOB_H, y_c + KNOB_R + KNOB_D / 2)
    knob = knob.difference(box(ZB + TZ - 1, y_c + KNOB_R - K.FIT_D / 2, ZB + TZ + KNOB_H + 1, y_c + KNOB_R + K.FIT_D / 2))
    arm = box(ZH0, y_c, ZB + TZ, y_c + KNOB_R + KNOB_D / 2).difference(box(ZH0 - 1, y_c + KNOB_R - K.FIT_D / 2, ZB + TZ + KNOB_H + 1, y_c + KNOB_R + K.FIT_D / 2))
    return unary_union([g, knob, arm]).difference(box(ZB - 1, y_c - K.TURN_D / 2, ZB + TZ + 1, y_c + K.TURN_D / 2))


def side_driven(y_c=YB):
    """뒤집어 단 모습: z = ZB + TD − z'"""
    pts = [(r, TD - z) for r, z in driven_profile()]
    pts = list(reversed(pts))
    g = half_poly(pts, ZB, y_c)
    return g.difference(box(ZB - 1, y_c - K.TURN_D / 2, ZB + TD + 1, y_c + K.TURN_D / 2))


def front_big_driver():
    return Point(XC, YT).buffer(R0 + BIG_DISC, 96)


def front_plate_driver():
    return unary_union([Point(XC, YT).buffer(R1 + LIP_D, 96), affinity.translate(arm_shape(), XC, YT)]).difference(K.turn_hole(XC, YT))


def front_knob_driver(deg=0.0):
    c = (KNOB_R * math.cos(math.radians(deg + 90)) + XC, KNOB_R * math.sin(math.radians(deg + 90)) + YT)
    return Point(*c).buffer(KNOB_D / 2, 48), c


def front_driven():
    return Point(XC, YB).buffer(R0 + BIG_DISC, 96).difference(K.turn_hole(XC, YB))


def ring_front(y):
    return Point(XC, y).buffer(K.RING_OD / 2, 48)


def belt_outline(u, n=40):
    """위 풀리 반지름 rt, 아래 rb 에 건 열린 벨트 바깥선(앞에서 본 모양). 앞에서는 풀리에 가려져요"""
    rt, rb = r_top(u), r_bot(u)
    d = rt - rb
    ny = -d / CD
    nx = math.sqrt(1 - ny * ny)
    a = math.atan2(ny, nx)
    pts = []
    for i in range(n + 1):
        t = a + (math.pi - 2 * a) * i / n
        pts.append((XC + rt * math.cos(t), YT + rt * math.sin(t)))
    for i in range(n + 1):
        t = (math.pi + a) + (math.pi - 2 * a) * i / n
        pts.append((XC + rb * math.cos(t), YB + rb * math.sin(t)))
    pts.append(pts[0])
    return pts


# ═════════════════ 그림 ═════════════════
def draw_assembly():
    f = K.Fig(1020, 860)
    f.text(20, 26, "010 곡면 원뿔 풀리 — 앞에서 본 모습(왼쪽)과 옆에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 46, "주황 빗금 = 출력 부품, 갈색 = 고무줄 벨트(가운데 자리), 파란 이름 = 꼬치를 꽂는 구멍", "s", "start", px=True)
    # ── 앞에서 본 모습 ──
    f.at(285, 700, 3.6)
    f.board(cols=("G", "O"), rows=(2, 14))
    f.printed(front_big_driver(), 0.45)
    f.printed(front_driven())
    f.printed(front_plate_driver())
    kn, kc = front_knob_driver(0.0)
    f.printed(kn)
    f.path(Point(*kc).buffer(K.FIT_D / 2, 32), "#c8a165", "#6b4f2a", 1.0)
    f.path(Point(XC, YT).buffer(K.TURN_D / 2, 48), "#ffffff", "#9a3412", 0.8)
    for y in (YT, YB):
        f.path(ring_front(y), "#ffffff", "#c2410c", 1.0, 0.95)
        f.skewer_end(XC, y, dy=-8.0)
    f.polyline(belt_outline(0.5), "#8b5a2b", 1.8, dash="4 3")
    f.arc_arrow(XC, YT, R0 + BIG_DISC + 3.0, 130, 50)
    f.text(XC - 34, YT + R0 + BIG_DISC + 4, "손잡이를 돌려요", "s")
    f.label(kc[0] + 1.5, kc[1] + 3.5, 46, kc[1] + 12, "꼬치 손잡이", anchor="start")
    f.label(-R0 - BIG_DISC + 4, YB + 12, -43, YB + 22, "종동 풀리", anchor="end")
    f.label(-14, YT - 14, -44, YT - 30, "구동 풀리 앞판", anchor="end")
    f.label(R1 + 2, YB + 17, 33, YB + 36, "고무줄(점선)", anchor="start")
    # ── 옆에서 본 모습 ──
    f.at(640, 700, 3.6)
    ys0, ys1 = 18.0, 150.0
    f.path(box(-K.BOARD_T, ys0, 0, ys1), "#e8d3b0", "#9a7b4f", 1.2)
    f.path(box(SK_Z0, YT - K.SKEWER_D / 2, SKT_Z1, YT + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    f.path(box(SK_Z0, YB - K.SKEWER_D / 2, SKB_Z1, YB + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    f.printed(side_driver())
    f.printed(side_driven())
    for y in (YT, YB):
        f.printed(box(0, y - 5, 2, y + 5), 1.0, sw=0.9)
    f.printed(box(Z_RF_T, YT - 5, Z_RF_T + 2, YT + 5), 1.0, sw=0.9)
    f.printed(box(Z_RF_B, YB - 5, Z_RF_B + 2, YB + 5), 1.0, sw=0.9)
    f.path(box(ZH0, YT + KNOB_R - K.SKEWER_D / 2, ZH0 + HANDLE_LEN, YT + KNOB_R + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    for u, dash in ((U_MIN, "3 3"), (0.5, None), (U_MAX, "3 3")):
        z = ZS0 + LS * u
        rt, rb = r_top(u), r_bot(u)
        w = 3.4 if dash is None else 1.4
        f.polyline([(z, YT - rt), (z, YB + rb)], "#8b5a2b", w, dash=dash)
        f.polyline([(z, YT + rt), (z, YB - rb)], "#8b5a2b", w, dash=dash)
    f.text(-K.BOARD_T / 2, ys1 + 3.5, "뒤판", "s")
    f.text(ZB + TZ / 2, YT + R0 + BIG_DISC + 4.5, "구동 풀리(오목)", "s")
    f.text(ZB + TD / 2, YB - R0 - BIG_DISC - 7.5, "종동 풀리(볼록)", "s")
    f.text(ZB + 1, YT + R0 + BIG_DISC + 13.0, "뒤(큰 쪽)", "s", "start")
    f.text(ZB + TZ + 6, YT + R0 + BIG_DISC + 13.0, "앞(작은 쪽)", "s", "end")
    f.text(ZS0 + LS * 0.5 + 1.8, (YT + YB) / 2 + 3, "고무줄", "s", "start")
    f.text(ZS0 + LS * U_MIN - 1.0, (YT + YB) / 2 - 8, "뒤 끝", "s", "end")
    f.text(ZS0 + LS * U_MAX + 1.0, (YT + YB) / 2 - 8, "앞 끝", "s", "start")
    f.text(SKT_Z1 + 1, YT - 7, f"꼬치 {SK_T} mm", "s", "start")
    f.text(SKB_Z1 + 1, YB + 3.0, f"꼬치 {SK_B} mm", "s", "start")
    f.text(ZH0 + HANDLE_LEN / 2, YT + KNOB_R + 5.5, f"손잡이 꼬치 {HANDLE_LEN} mm", "s")
    f.dimension(-K.BOARD_T - 3, YB, -K.BOARD_T - 3, YT, f"축 사이 {CD:g}", off=(-26, 0))
    # 범례
    x0, y = 40, 735
    for ln in ["꼬치 자르기: " + f"{SK_T} mm × 1 ({HOLE_T}),  {SK_B} mm × 1 ({HOLE_B}),  {HANDLE_LEN} mm × 1 (손잡이)",
               "고리: 2 mm × 4 (축마다 뒤 1개, 앞 1개)",
               "고무줄: 굵기 4~6 mm 넓적한 것, 눕혀서 약 10 cm × 1 (앞에서 보면 풀리 뒤에 가려져요)",
               "벨트가 구동 풀리의 큰 쪽(뒤)에 있으면 종동 풀리는 구동보다 빨라요. 앞으로 밀수록 느려져요."]:
        f.text(x0, y, ln, "s", "start", px=True)
        y += 20
    return f.save("010-assembly.svg", "010 곡면 원뿔 풀리 조립")


def draw_parts():
    f = K.Fig(1020, 820)
    f.text(20, 26, "010 곡면 원뿔 풀리 — 뽑을 부품과 치수(mm)", "h", "start", px=True)
    sc = 3.4
    cy = 190
    rb = R0 + BIG_DISC
    # ① 구동 단면
    ox = 70
    f.at(ox, cy, sc)
    f.text(ox + 24 * sc, 64, "① 구동 풀리(오목) 옆 단면", "t", px=True)
    drv = half_poly(driver_profile(), 0.0, 0.0).difference(box(-1, -K.TURN_D / 2, TZ + 1, K.TURN_D / 2))
    f.printed(drv)
    f.printed(unary_union([box(TZ - PLATE_T, 0, TZ, KNOB_R + KNOB_D / 2), box(TZ, KNOB_R - KNOB_D / 2, TZ + KNOB_H, KNOB_R + KNOB_D / 2)]).difference(box(TZ - PLATE_T - 1, KNOB_R - K.FIT_D / 2, TZ + KNOB_H + 1, KNOB_R + K.FIT_D / 2)).difference(box(-1, -K.TURN_D / 2, TZ + 1, K.TURN_D / 2)))
    f.dimension(0, -rb - 4, TZ, -rb - 4, f"{TZ:g}", off=(0, 12))
    f.dimension(-3, -rb, -3, rb, f"Ø{2 * rb:g}", off=(-16, 4))
    f.dimension(TZ + KNOB_H + 3, 0, TZ + KNOB_H + 3, KNOB_R, f"{KNOB_R:g}", off=(16, 4))
    f.text(BIG_T + LS / 2, R0 + 5.5, "곡면(오목)", "s")
    f.text(BIG_T / 2, -rb - 12, "큰 쪽(뒤)", "s")
    f.text(TZ + 2, -rb - 12, "앞", "s")
    # 구동 앞모습
    f.at(385, cy, sc)
    f.text(385, 64, "구동 풀리 앞모습", "t", px=True)
    f.printed(Point(0, 0).buffer(rb, 96), 0.35)
    f.printed(unary_union([Point(0, 0).buffer(R1 + LIP_D, 96), arm_shape()]).difference(K.turn_hole()))
    f.printed(Point(0, KNOB_R).buffer(KNOB_D / 2, 48).difference(K.fit_hole(0, KNOB_R)))
    f.path(Point(0, 0).buffer(K.TURN_D / 2, 48), "#ffffff", "#9a3412", 1.0)
    f.path(Point(0, KNOB_R).buffer(K.FIT_D / 2, 32), "#ffffff", "#9a3412", 1.0)
    f.text(0, -rb - 12, f"꼬치 구멍 Ø{K.TURN_D:g}, 손잡이 구멍 Ø{K.FIT_D:g}", "s")
    f.text(0, -rb - 20, f"팔 끝 기둥 Ø{KNOB_D:g}, 높이 {KNOB_H:g}, 축에서 {KNOB_R:g}", "s")
    # ② 종동 단면
    ox = 585
    f.at(ox, cy, sc)
    f.text(ox + 12 * sc, 64, "② 종동 풀리(볼록) 옆 단면", "t", px=True)
    drn = half_poly(driven_profile(), 0.0, 0.0).difference(box(-1, -K.TURN_D / 2, TD + 1, K.TURN_D / 2))
    f.printed(drn)
    f.dimension(0, -rb - 4, TD, -rb - 4, f"{TD:g}", off=(0, 12))
    f.dimension(-3, -rb, -3, rb, f"Ø{2 * rb:g}", off=(-16, 4))
    f.text(BIG_T + LS / 2, R0 + 5.5, "곡면(볼록)", "s")
    f.text(BIG_T / 2, -rb - 12, "큰 쪽", "s", "start")
    f.text(TD + 2, -rb - 12, "작은 쪽", "s", "end")
    f.text(TD + 2, R1 + LIP_N + 5.0, "45° 비탈", "s", "start")
    f.text(TD / 2, -rb - 20, "(뽑을 때 큰 쪽이 아래)", "s")
    # 종동 앞모습
    f.at(870, cy, 2.8)
    f.text(870, 64, "종동 풀리 앞모습", "t", px=True)
    f.printed(Point(0, 0).buffer(rb, 96).difference(K.turn_hole()))
    f.path(Point(0, 0).buffer(R0, 96), "none", "#c2410c", 0.8, 1.0, dash="3 2")
    f.path(Point(0, 0).buffer(K.TURN_D / 2, 48), "#ffffff", "#9a3412", 1.0)
    f.text(0, -rb - 14, f"꼬치 구멍 Ø{K.TURN_D:g}", "s")
    # 곡선 표
    f.at(0, 0, 1.0)
    f.text(36, 370, "곡선의 반지름(mm). u = 벨트 자리(0 뒤 → 1 앞)", "t", "start", px=True)
    us = [0.0, 0.15, 0.3, 0.5, 0.7, 0.85, 1.0]
    for i, lab in enumerate(["u", "구동 반지름", "종동 반지름", "속도 비(종동/구동)"]):
        f.text(36, 396 + 20 * i, lab, "s", "start", px=True)
    for i, u in enumerate(us):
        x = 190 + i * 52
        for j, t in enumerate([f"{u:g}", f"{r_top(u):.1f}", f"{r_bot(u):.1f}", f"{r_top(u) / r_bot(u):.2f}"]):
            f.text(x, 396 + 20 * j, t, "s", "middle", px=True)
    # 벨트 둘레 그래프
    gx, gw, g0 = 560, 420, 410
    f.text(gx, 370, "벨트 둘레의 변화(기준 L = %.1f mm)" % L0, "t", "start", px=True)
    f.raw(f'<rect x="{gx}" y="{g0 - 22}" width="{gw}" height="86" fill="#f8fafc" stroke="#cbd5e1"/>')
    f.raw(f'<line x1="{gx}" y1="{g0}" x2="{gx + gw}" y2="{g0}" stroke="#94a3b8" stroke-width="0.8" stroke-dasharray="3 3"/>')
    f.text(gx + 4, g0 - 6, "0 mm", "n", "start", px=True)
    f.text(gx + 4, g0 + 52, "−2 mm", "n", "start", px=True)

    def gp(u, dl):
        return gx + 30 + (gw - 60) * u, g0 - dl * 22

    for fn_t, fn_b, col in ((r_top, r_mirror, "#dc2626"), (r_line_t, r_line_b, "#2563eb"), (r_top, r_bot, "#15803d")):
        pts_ = [gp(i / 40, belt_len(fn_t(i / 40), fn_b(i / 40)) - L0) for i in range(41)]
        f.raw(f'<polyline points="{" ".join(f"{x:.1f},{y:.1f}" for x, y in pts_)}" fill="none" stroke="{col}" stroke-width="2"/>')
    for k, (col, t) in enumerate((("#15803d", "이 파일의 곡선: 어느 자리나 0 mm"), ("#dc2626", "두 반지름의 합이 일정(3D 모델식): 가운데서 약 2 mm 헐거워요"),
                                  ("#2563eb", "곧은 원뿔(009): 가운데서 약 2 mm 헐거워요"))):
        f.raw(f'<line x1="{gx}" y1="{g0 + 94 + 17 * k}" x2="{gx + 22}" y2="{g0 + 94 + 17 * k}" stroke="{col}" stroke-width="2.5"/>')
        f.text(gx + 28, g0 + 98 + 17 * k, t, "s", "start", px=True)
    f.text(gx + gw / 2, g0 + 78, "가로: 벨트 자리 u(0 뒤 → 1 앞)", "n", "middle", px=True)
    # 표
    y = 610
    cols = [
        (40, ["꼬치 자르기 (지름 5 mm 대나무 꼬치)", f"{SK_T} mm × 1개  구동 축 ({HOLE_T})", f"{SK_B} mm × 1개  종동 축 ({HOLE_B})",
              f"{HANDLE_LEN} mm × 1개  손잡이(구동 풀리 팔 끝 구멍)", "자른 끝은 사포로 다듬어요", "",
              "멈춤 고리(공용)", "2 mm × 4개  (축마다 뒤 1개, 앞 1개)"]),
        (500, ["사서 쓰는 것", "고무줄: 굵기 4~6 mm 넓적한 것, 눕혀서 길이 약 10 cm × 1 (여분 1)",
               "(PLA 에서 미끄러지면 풀리에 마스킹테이프 한 겹)", "",
               "뽑을 부품", "구동 풀리 + 손잡이 팔 1, 종동 풀리 1", "둘 다 큰 쪽을 바닥에 놓고 서서 뽑아요"]),
    ]
    for x, lines in cols:
        for i, ln in enumerate(lines):
            f.text(x, y + 18 * i, ln, "s", "start", px=True)
    f.h = 780
    return f.save("010-parts.svg", "010 곡면 원뿔 풀리 부품")


def draw_steps():
    ring_t = ring_front(YT)
    ring_b = ring_front(YB)
    drv_new = [front_big_driver(), front_plate_driver(), front_knob_driver()[0]]
    drv_old = [front_big_driver(), front_plate_driver(), front_knob_driver()[0]]
    ax_t = [("뒤판", K.BOARD_T, "board"), ("고리", 2.0, "ring")]
    steps = [
        dict(cap=f"{HOLE_T} 구멍에 {SK_T} mm 꼬치를 뒤에서 끼우고, 앞에서 2 mm 고리 1개를 뒤판 앞면까지 밀어요.",
             new=[ring_t], sk=[HOLE_T], stack=ax_t),
        dict(cap="구동 풀리를 큰 쪽이 뒤로 가게 끼우고, 꼬치 끝에 2 mm 고리를 끼워요(0.5 mm 띄워요).",
             new=drv_new, old=[], sk_old=[HOLE_T],
             stack=ax_t + [("구동 풀리", TZ, "new"), ("", GAP_F, "gap"), ("고리", 2.0, "ring")]),
        dict(cap=f"{HOLE_B} 구멍에 {SK_B} mm 꼬치를 끼우고, 2 mm 고리 1개를 뒤판 앞면까지 밀어요.",
             new=[ring_b], old=drv_old, sk=[HOLE_B], sk_old=[HOLE_T], stack=ax_t),
        dict(cap="종동 풀리를 큰 쪽이 앞으로 가게 끼우고, 꼬치 끝에 2 mm 고리를 끼워요(0.5 mm 띄워요).",
             new=[front_driven()], old=drv_old, sk_old=[HOLE_T, HOLE_B],
             stack=ax_t + [("종동 풀리", TD, "new"), ("", GAP_F, "gap"), ("고리", 2.0, "ring")]),
        dict(cap=f"손잡이 꼬치 {HANDLE_LEN} mm 를 구동 풀리 팔 끝 구멍에 끝까지 꽂아요.",
             new=[Point(*front_knob_driver()[1]).buffer(K.SKEWER_D / 2, 24)], old=drv_old + [front_driven()], sk_old=[HOLE_T, HOLE_B],
             text=[(front_knob_driver()[1][0] + 10, front_knob_driver()[1][1] + 2.5, "손잡이 꼬치")]),
        dict(cap="고무줄을 두 풀리의 가운데에 걸어요. 열린 벨트라서 꼬지 않아요. 두 풀리가 같은 방향으로 돌아요.",
             new=[], old=drv_old + [front_driven()], sk_old=[HOLE_T, HOLE_B],
             text=[(0, YB - 32.0, "고무줄은 풀리 뒤에 가려져요")]),
        dict(cap="손잡이를 돌리며 고무줄을 앞뒤로 밀어 봐요. 위치마다 종동 풀리의 빠르기가 달라져요.",
             new=[], old=drv_old + [front_driven()], sk_old=[HOLE_T, HOLE_B],
             spin=[(XC, YT, R0 + BIG_DISC + 3.0, 130, 50)]),
    ]
    return K.step_sheet("010-steps.svg", "010 곡면 원뿔 풀리 — 만드는 순서", steps,
                        cols=("G", "O"), rows=(2, 14), turn=0, per_row=4, pw=250,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def _rad_at(pts, z):
    """윤곽(반지름, z)에서 높이 z 의 바깥 반지름(여러 점이면 가장 큰 것)"""
    best = 0.0
    for (r0, z0), (r1, z1) in zip(pts, pts[1:]):
        if z0 == z1:
            if abs(z - z0) < 1e-9:
                best = max(best, r0, r1)
            continue
        if min(z0, z1) - 1e-9 <= z <= max(z0, z1) + 1e-9:
            t = (z - z0) / (z1 - z0)
            best = max(best, r0 + (r1 - r0) * t)
    return best


def check():
    rows = []
    us = [U_MIN + (U_MAX - U_MIN) * i / 40 for i in range(41)]
    full = [i / 80 for i in range(81)]
    # 1. 벨트 둘레(이 기구의 핵심)
    dev = max(abs(belt_len(r_top(u), r_bot(u)) - L0) for u in full)
    dev_m = max(abs(belt_len(r_top(u), r_mirror(u)) - L0) for u in us)
    dev_l = max(abs(belt_len(r_line_t(u), r_line_b(u)) - L0) for u in us)
    rows.append(K.row("벨트 둘레가 어느 자리에서나 같음", dev < 0.01 and dev_m > 1.0,
                      f"벨트가 갈 수 있는 모든 자리에서 둘레 {L0:.1f} mm 와의 차 최대 {dev:.4f} mm. "
                      f"(비교: 합이 일정한 3D 모델식은 {dev_m:.2f} mm, 곧은 원뿔 009 는 {dev_l:.2f} mm 헐거워져요)"))
    # 2. 곡면 모양: 위 오목, 아래 볼록, 모두 단조
    top_dev = max(r_line_t(u) - r_top(u) for u in full)      # 오목: 곧은 선보다 안쪽
    bot_dev = max(r_bot(u) - r_line_b(u) for u in full)      # 볼록: 곧은 선보다 바깥
    mono_t = all(r_top(a) >= r_top(b) for a, b in zip(full, full[1:]))
    mono_b = all(r_bot(a) <= r_bot(b) for a, b in zip(full, full[1:]))
    rows.append(K.row("옆선이 곡선(위 오목·아래 볼록)", top_dev > 1.5 and bot_dev > 1.5 and mono_t and mono_b,
                      f"곧은 원뿔보다 위는 안쪽으로 최대 {top_dev:.1f} mm 들어가고(오목), 아래는 바깥으로 최대 {bot_dev:.1f} mm 나와요(볼록). 두 곡선 모두 한쪽으로만 변해요"))
    # 3. 속도 비 범위
    ra, rb_ = r_top(U_MIN) / r_bot(U_MIN), r_top(U_MAX) / r_bot(U_MAX)
    rmax = r_top(0) / r_bot(0)
    rmodel = 0.50 / 0.22
    rows.append(K.row("속도 비 범위(3D 모델·설계표와 비슷)", abs(rmax - rmodel) / rmodel < 0.08 and ra > 1.2 and rb_ < 0.8,
                      f"벨트 자리 안에서 종동/구동 = {ra:.2f}(벨트 뒤) ~ {rb_:.2f}(벨트 앞), 끝에서 끝까지 {rmax:.2f} ~ {1 / rmax:.2f}(3D 모델 R0/R1 = {rmodel:.2f}), 가운데 {r_top(.5) / r_bot(.5):.2f}"))
    # 4. 벨트가 풀리 밖으로 안 빠짐
    ok_lip = True
    z_belt = [ZS0 + LS * u for u in (U_MIN, U_MAX)]
    edge_gap = BELT_W / 2 - 0 + 0
    rows.append(K.row("벨트가 곡면 안에 있음", (U_MIN * LS - BELT_W / 2) >= 1.0 and BIG_DISC >= 3.0 and LIP_N >= 2.0 and LIP_D >= 2.0,
                      f"고무줄 폭 {BELT_W:g} mm 가 곡면(길이 {LS:g} mm) 끝에서 {U_MIN * LS - BELT_W / 2:.1f} mm 이상 떨어짐, 큰 쪽 턱 {BIG_DISC:g} mm, 작은 쪽 45° 비탈"))
    # 5. 헛돌지 않나(캡스턴): 고무줄 장력 0.5 N(보수적), 마찰 0.3
    mu, T = 0.3, 0.5
    worst, wu = 1e9, 0
    for u in us:
        rt, rb = r_top(u), r_bot(u)
        d = rt - rb
        th_small = math.pi - 2 * math.asin(abs(d) / CD)          # 감긴 각이 작은 풀리
        cap = T * (1 - math.exp(-mu * th_small))                  # 헛돌기 전까지 힘 차
        torque = cap * rb                                          # 종동 축에 줄 수 있는 돌림힘(N·mm)
        need = 0.4 * (2 * T) * (K.TURN_D / 2)                      # 종동 구멍의 마찰(마찰 0.4, 누르는 힘 2T)
        if torque / need < worst:
            worst, wu = torque / need, u
    stretch = L0 / (2 * BAND_FLAT) - 1
    rows.append(K.row("고무줄이 헛돌지 않음", worst >= 2.0 and 0.1 <= stretch <= 0.4,
                      f"고무줄 늘어남 {stretch * 100:.0f}%(둘레 {2 * BAND_FLAT:.0f} → {L0:.0f} mm), 장력 0.5 N·마찰 0.3 으로 잡아도 종동 구멍 마찰의 {worst:.1f}배까지 전달(가장 약한 자리 u={wu:.2f})"))
    # 6. 겹침: 구동 풀리 여러 자세, 종동, 고리, 꼬치, 뒤판, 바닥판
    stat = dict(board=bx(-115, 115, 3, 173, -K.BOARD_T, 0), base=bx(-120, 120, 0, K.BASE_TOP, -33, 63))
    skT = cyl(XC, YT, SK_Z0, SKT_Z1, K.SKEWER_D / 2)
    skB = cyl(XC, YB, SK_Z0, SKB_Z1, K.SKEWER_D / 2)
    rg = dict(ringTb=cyl(XC, YT, 0, 2, K.RING_OD / 2), ringTf=cyl(XC, YT, Z_RF_T, Z_RF_T + 2, K.RING_OD / 2),
              ringBb=cyl(XC, YB, 0, 2, K.RING_OD / 2), ringBf=cyl(XC, YB, Z_RF_B, Z_RF_B + 2, K.RING_OD / 2))
    hk, hy = K.hole(HOLE_T), K.hole(HOLE_B)
    driven = driven_asm()
    worst_v, where = 0.0, ""
    for deg in (0, 60, 120, 180, 240, 300):
        drv = driver_asm(deg)
        a_ = math.radians(deg + 90)
        hnd = cyl(XC + KNOB_R * math.cos(a_), YT + KNOB_R * math.sin(a_), ZH0, ZH0 + HANDLE_LEN, K.SKEWER_D / 2)
        others = dict(driven=driven, skT=skT, skB=skB, **rg, **stat)
        for name, m in others.items():
            v = vol(drv ^ m)
            if v > worst_v:
                worst_v, where = v, f"구동↔{name} {deg}°"
        for name, m in dict(driven=driven, skB=skB, ringBb=rg["ringBb"], ringBf=rg["ringBf"], **stat).items():
            v = vol(hnd ^ m)
            if v > worst_v:
                worst_v, where = v, f"손잡이 꼬치↔{name} {deg}°"
    for name, m in dict(skB=skB, **rg, **stat).items():
        if name in ("ringBb", "ringBf", "skB"):
            continue
        v = vol(driven ^ m)
        if v > worst_v:
            worst_v, where = v, f"종동↔{name}"
    # 꼬치 구멍이 꼬치와 안 겹침
    rows.append(K.row("부품 겹침 0 (구동 6자세)", worst_v < 0.5, f"가장 큰 겹침 {worst_v:.3f} mm³ {where}".rstrip()))
    # 7. 두 풀리 사이 틈(같은 z 에서 두 반지름 합)
    dp = driver_profile()
    dd = [(r, ZB + TD - z) for r, z in driven_profile()]      # 종동을 조립 z(뒷면 = ZB 기준 0..TD)로
    dd = [(r, z - ZB) for r, z in dd]
    worst_sum = 0.0
    zz = 0.0
    while zz <= TD:
        a = _rad_at(dp, zz)
        b = _rad_at([(r, z) for r, z in reversed(dd)], zz)
        worst_sum = max(worst_sum, a + b)
        zz += 0.25
    gap = CD - worst_sum
    rows.append(K.row("두 풀리 사이 틈", gap >= 5.0, f"같은 높이(앞뒤 위치)에서 두 풀리 반지름 합 최대 {worst_sum:.1f} mm, 축 사이 {CD:g} mm → 틈 {gap:.1f} mm"))
    # 8. 뒤판·바닥판과 틈
    low = YB - (R0 + BIG_DISC) - K.BASE_TOP
    high = 173 - (YT + R0 + BIG_DISC)
    rows.append(K.row("풀리↔바닥판·뒤판 위 가장자리", low >= 5 and high >= 5, f"아래 풀리 가장자리와 바닥판 {low:.0f} mm, 위 풀리 가장자리와 뒤판 위 {high:.0f} mm"))
    # 9. 높이(z) 쌓기
    zs_drv = (ZB + BIG_T, ZB + BIG_T + LS)
    zs_dvn = (ZB + TD - BIG_T - LS, ZB + TD - BIG_T)
    # 종동: 앞쪽 큰 판이 BIG_T, 곡면은 그 뒤 LS
    over_t = SKT_Z1 - (Z_RF_T + 2)
    over_b = SKB_Z1 - (Z_RF_B + 2)
    rows.append(K.row("높이(z) 쌓기: 곡면이 같은 자리·고리 자리", abs(zs_drv[0] - zs_dvn[0]) < 1e-9 and abs(zs_drv[1] - zs_dvn[1]) < 1e-9 and over_t >= 1.0 and over_b >= 1.0 and ZB >= 2.0,
                      f"두 풀리의 곡면이 둘 다 z {zs_drv[0]:g}~{zs_drv[1]:g}, 구동 풀리 z {ZB:g}~{ZB + TZ:g}·앞 고리 {Z_RF_T:g}~{Z_RF_T + 2:g}·꼬치 끝 {SKT_Z1:g}, "
                      f"종동 풀리 z {ZB:g}~{ZB + TD:g}·앞 고리 {Z_RF_B:g}~{Z_RF_B + 2:g}·꼬치 끝 {SKB_Z1:g} (고리 앞으로 {over_t:g}·{over_b:g} mm)"))
    # 10. 손잡이
    ring_edge = K.RING_OD / 2
    knob_in = KNOB_R - KNOB_D / 2
    knob_out = KNOB_R + KNOB_D / 2
    knob_wall = (KNOB_D - K.FIT_D) / 2
    swing = KNOB_R + KNOB_D / 2                          # 손잡이 팔 끝이 도는 가장 먼 반지름
    tip = ZH0 + HANDLE_LEN                                # 손잡이 꼬치 끝 z(뒤판 앞면에서)
    gap_cone = (YT - swing) - (YB + R0 + BIG_DISC)        # 팔 끝 아래쪽과 아래 풀리 위
    gap_top = 173 - (YT + swing)
    zarm_clear = ZH0 - (ZB + TD + GAP_F + 2)              # 팔 뒷면과 종동 앞 고리 앞면 사이(앞뒤)
    arm_ok = (KNOB_R >= 18.0 and knob_in - ring_edge >= 3.0 and tip <= 60.0 and gap_cone >= 5.0 and gap_top >= 5.0
              and ZH0 >= ZS1 + BELT_W / 2 - 3 and HANDLE_LEN - (ZB + TZ - ZH0 + KNOB_H) >= 10)
    rows.append(K.row("손잡이 팔: 축에서 18 mm 이상·앞에 있어 손이 닿음", arm_ok,
                      f"꼬치 손잡이 구멍이 축에서 {KNOB_R:g} mm, 팔 끝이 도는 반지름 {swing:g}, 앞 고리(반지름 {ring_edge:g})와 {knob_in - ring_edge:.1f} mm, "
                      f"아래 풀리와 {gap_cone:.0f} mm·뒤판 위와 {gap_top:.0f} mm 띄움(어느 각도에서나), 팔 z {ZH0:g}~{ZB + TZ:g}(고무줄 z 끝 {ZS1:g} 앞), "
                      f"꼬치 손잡이 {HANDLE_LEN} mm 는 뒤끝이 팔 뒷면, 끝 z {tip:g} ≤ 60, 기둥 위로 {HANDLE_LEN - (ZB + TZ - ZH0 + KNOB_H)} mm 나옴"))
    # 11. 살 두께(반지름 방향 단면의 가장 얇은 곳)
    bore = K.TURN_D / 2
    walls = dict(구동_작은쪽_구멍둘레=R1 - bore, 종동_작은쪽_구멍둘레=r_bot(0) - bore, 구동_큰판=BIG_T, 종동_큰판=BIG_T,
                 구동_앞판=PLATE_T, 손잡이_기둥=knob_wall, 구동_큰쪽_구멍둘레=r_top(0) - bore)
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    rows.append(K.row("살 두께 2 mm 이상", wmin >= K.MIN_WALL, f"가장 얇은 곳 {wmin:.2f} mm({wname}). 손잡이 기둥 둘레 {knob_wall:.2f} mm, 풀리 작은 쪽 구멍 둘레 {R1 - bore:.1f} mm"))
    # 12. 받침 없이 뽑기: 위로 갈수록 바깥으로 벌어지는 비탈이 45° 이하
    def worst_flare(pts):
        w = 0.0
        for (r0, z0), (r1, z1) in zip(pts, pts[1:]):
            dz = z1 - z0
            dr = r1 - r0
            if dz > 1e-9 and dr > 0:
                w = max(w, math.degrees(math.atan2(dr, dz)))
        return w
    ang_t, ang_b = worst_flare(driver_profile()), worst_flare(driven_profile())
    rows.append(K.row("받침 없이 뽑힘(비탈 45° 이하)", ang_t <= 45.0 + 1e-6 and ang_b <= 45.0 + 1e-6,
                      f"위로 벌어지는 비탈 구동 {ang_t:.0f}°·종동 {ang_b:.0f}°(수직 기준), 곡면은 위로 갈수록 좁아져요. 손잡이 팔 아래는 서포트(약 7 mm)"))
    # 13. 축 자리, 꼬치
    on = K.name_of(*K.hole(HOLE_T)) == HOLE_T and K.name_of(*K.hole(HOLE_B)) == HOLE_B and abs(XC - K.hole(HOLE_T)[0]) < 1e-9
    over_t_b = SKT_Z1
    over_b_b = SKB_Z1
    rows.append(K.row("축 자리가 뒤판 구멍 위", on, f"구동 {HOLE_T}({K.hole(HOLE_T)[0]:g}, {K.hole(HOLE_T)[1]:g}), 종동 {HOLE_B}({K.hole(HOLE_B)[0]:g}, {K.hole(HOLE_B)[1]:g}), 축 사이 {CD:g} mm(3D 모델 75)"))
    lens_ok = all(s_["len"] % 5 == 0 for s_ in SKEWERS)
    rows.append(K.row("꼬치 길이·외팔 60 mm 이내", over_t_b <= 60 and over_b_b <= 60 and lens_ok,
                      f"구동 {SK_T} mm: 뒤판 앞으로 {over_t_b:g} mm, 종동 {SK_B} mm: {over_b_b:g} mm (풀리와 고리가 꼬치를 받쳐요). 길이는 5 mm 단위"))
    # 14. 끼우는 틈
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05, f"도는 구멍 Ø{K.TURN_D}, 꼭 끼는 구멍 Ø{K.FIT_D}(손잡이 기둥·고리), 꼬치 Ø{K.SKEWER_D}"))
    # 15. 고무줄 자리 수와 벨트 이동 폭
    rows.append(K.row("벨트 이동 폭", U_MAX * LS - U_MIN * LS >= 15.0, f"고무줄 가운데가 {U_MAX * LS - U_MIN * LS:.0f} mm 움직여요(3D 모델 35 mm 의 절반쯤: 풀리를 짧게 했어요)"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각. solid = 조립 좌표(x·y 는 뒤판 구멍 좌표, z 는 뒤판 앞면에서 앞으로 잰 거리, 뒤판은 z −6~0).
    이 파일의 좌표가 이미 그 좌표라서 그대로 쓴다. 고무줄(buy)은 얇은 고리 입체로 만든다."""
    def sk(name, front_end, z0=SK_Z0):
        x, y = K.hole(name)
        return cyl(x, y, z0, front_end, K.SKEWER_D / 2)

    def ring(y, d0, t):
        return cyl(XC, y, d0, d0 + t, K.RING_OD / 2) - cyl(XC, y, d0 - 1.0, d0 + t + 1.0, K.RING_D / 2)

    def band(u=0.5):
        rt, rb = r_top(u), r_bot(u)
        o = unary_union([Point(XC, YT).buffer(rt + 1.1, 96), Point(XC, YB).buffer(rb + 1.1, 96)]).convex_hull
        i = unary_union([Point(XC, YT).buffer(rt + 0.1, 96), Point(XC, YB).buffer(rb + 0.1, 96)]).convex_hull
        z = ZS0 + LS * u
        return K.prism(o.difference(i), z - BELT_W / 2, z + BELT_W / 2)

    kx, ky = XC, YT + KNOB_R
    steps = [
        dict(text="무대를 그대로 세워 둬요. 뒤판이 똑바로 서고 바닥판이 바닥에 깔려요. 풀리와 고무줄이 보이는 앞쪽에서 만들어요.", add=[]),
        dict(text=f"위 축부터 만들어요. {HOLE_T} 구멍에 {SK_T} mm 꼬치를 뒤에서 꼭 끼워요. 끝이 뒤판 뒷면과 같게 하고, 앞에서 얇은 고리(2 mm) 1개를 뒤판 앞면까지 밀어 넣어요.",
             add=[dict(kind="skewer", len=SK_T, at=HOLE_T, solid=sk(HOLE_T, SKT_Z1)), dict(kind="ring", t=2, solid=ring(YT, 0.0, 2.0))]),
        dict(text="구동 풀리를 큰 쪽이 뒤로, 손잡이 팔이 앞으로 오게 꼬치에 끼워요. 꼬치 끝에 얇은 고리(2 mm) 1개를 넣어요. 풀리와 고리 사이는 0.5 mm 띄워 풀리가 잘 돌게 해요.",
             add=[dict(kind="print", file="010-driver.stl", solid=driver_asm(0.0)), dict(kind="ring", t=2, solid=ring(YT, Z_RF_T, 2.0))]),
        dict(text=f"아래 축도 같게 만들어요. {HOLE_B} 구멍에 {SK_B} mm 꼬치를 끼우고, 얇은 고리(2 mm) 1개를 뒤판 앞면까지 밀어 넣어요.",
             add=[dict(kind="skewer", len=SK_B, at=HOLE_B, solid=sk(HOLE_B, SKB_Z1)), dict(kind="ring", t=2, solid=ring(YB, 0.0, 2.0))]),
        dict(text="종동 풀리를 큰 쪽이 앞으로 오게 꼬치에 끼워요. 꼬치 끝에 얇은 고리(2 mm) 1개를 넣어요. 풀리와 고리 사이는 0.5 mm 띄워요.",
             add=[dict(kind="print", file="010-driven.stl", solid=driven_asm()), dict(kind="ring", t=2, solid=ring(YB, Z_RF_B, 2.0))]),
        dict(text=f"손잡이 꼬치 {HANDLE_LEN} mm 를 구동 풀리 팔 끝의 구멍에 끝까지 꽂아요. 꼬치 뒤끝이 팔 뒷면과 같게 해요(앞끝은 기둥 위로 12 mm 나와요).",
             add=[dict(kind="skewer", len=HANDLE_LEN, solid=cyl(kx, ky, ZH0, ZH0 + HANDLE_LEN, K.SKEWER_D / 2))]),
        dict(text="고무줄을 두 풀리의 가운데에 걸어요. 꼬지 않고 그대로 걸어요(열린 벨트). 두 풀리가 같은 방향으로 돌아요.",
             add=[dict(kind="buy", label="고무줄(벨트)", solid=band(0.5))]),
        dict(text="손잡이를 천천히 돌려요. 고무줄을 손가락으로 앞뒤로 밀어 봐요. 큰 쪽에 가까울수록 종동 풀리가 빨라져요. 어느 자리에서나 같은 팽팽함이에요.", add=[]),
    ]
    return dict(turn=0, view=dict(az=-30, el=20, zoom=1.0), steps=steps)
