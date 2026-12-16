# 036 맹글 휠과 피니언 (구멍판·출력만으로) — 피니언이 한 방향으로만 돌아도 휠이 앞뒤로 돌아요.
# 따라 만든 3D 모델: src/mm507/models/m036.ts, kit/gear3.ts(mangleTrack, rib 꼴). 설계표: docs/mm507-sheets/036.md
#
# 192(맹글 휠 1)와 같은 길(바깥 팔 · 끝 반원 · 안쪽 팔 · 끝 반원)이지만 이 쪽 모양이 거꾸로예요.
#   192 : 휠에 C자 홈을 파고 홈 '안쪽 벽'에 이가 있어요(피니언이 홈 속에서 돌아요).
#   036 : 휠 위에 C자 모양 톱니 띠가 서 있고, 띠의 양쪽 가장자리(바깥 줄·안쪽 줄)에 이가 나와 있어요.
#         피니언이 띠 '바깥'에서 굴러요(외접). 띠 둘레를 판(안내 홈 판)이 둘러싸 피니언이 띠에서 못 떨어지게 가둬요.
# 모델: 이 10개 피니언, 모듈 0.022(= 1.1 mm), 길 = 바깥 팔 0.88 · 안쪽 팔 0.5, 길 둘레 = 이 117개. 띠 위 이 = 117 − 10 = 107개.
# 모델 모듈 1.1 mm 로는 피니언 이뿌리 둘레 살이 얇아서(192 와 같은 까닭) 모듈을 1.3 으로 키우고 길 전체를 같은 비율(×1.18)로
# 키웠어요. 이 수(10이, 117피치)는 같으므로 휠이 오가는 각도·피니언 바퀴 수는 모델과 똑같아요(check 에서 모델 값과 맞대 봐요).
#
# 층(뒤판 앞면 = z 0, 앞으로 +): 휠 0~10.6(바닥판 3.6 + 톱니 띠·안내 홈 판 층 7) · 피니언 이 4.1~10.1 · 목 10.1~12.9
#   · 홈 막대 13.4~17.4 · 손잡이 날개 17.8~22.8.  피니언은 굴대(Ø6)와 한 몸이에요. 앞 굴대는 홈 막대의 세로 홈을 지나
#   막대 앞으로 나오고, 그 끝(두 면 깎음)에 날개를 꼭 끼워요. 뒤에도 짧은 굴대(2.6~4.1)가 있어 바닥판의 안내 홈(깊이 1.4)에 끼어요
#   (192 와 같아요: 앞뒤 두 곳에서 굴대를 받쳐 피니언이 기울지 않아요). 피니언의 앞뒤 놓임은 바닥판(뒤)과 목(앞)이 잡아요.
import math
from functools import lru_cache

import core as K
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
from shapely import affinity

NO = 36
NAME = "맹글 휠과 피니언"
MODEL = "m036"

# ── 모델 값(×50 mm) ──
MODEL_M, MODEL_R1, MODEL_R2, NC, ZP = 0.022 * K.UNIT, 0.88 * K.UNIT, 0.50 * K.UNIT, 117, 10
MODEL_YC = 1.85 * K.UNIT           # 92.5
MODEL_RW = 1.15 * K.UNIT           # 57.5

# ── 치수 ──
M = 1.3                            # 모듈(모델 1.1 의 1.18 배)
SC = M / MODEL_M
RP = ZP * M / 2                    # 피니언 피치 반지름 6.5
TIP_F = 0.9                        # 이 높이를 줄인 정도(이끝 두께를 0.8 mm 넘기려고 이끝을 0.1 m 만큼 깎음)
RA = RP + TIP_F * M                # 이끝 7.67
RF = RP - 1.25 * M                 # 이뿌리 4.875
R1, R2 = MODEL_R1 * SC, MODEL_R2 * SC   # 길: 바깥 팔 52.0, 안쪽 팔 29.5
RHO = (R1 - R2) / 2
RM = (R1 + R2) / 2
L_C = NC * math.pi * M             # 길 둘레 = 이 117개
A = (L_C - 2 * math.pi * RHO) / (2 * (R1 + R2))   # 팔 반각
CLR = 0.3                          # 띠 이를 깎을 때 피니언을 이만큼 키움(틈)
CLR_W = 0.5                        # 안내 홈 판 벽 ↔ 피니언 이끝 틈(모델은 0.6 mm)
RAW = RA + CLR_W                   # 길에서 안내 홈 판 벽까지 거리
RIM = 3.0                          # 휠 테 살
PIN_D = 6.0                        # 피니언 굴대 지름(출력, 한 몸)
PIN_CLR = K.TURN_D - K.SKEWER_D    # 굴대 ↔ 홈 여유(지름, 0.4) — 시험 조각에서 고른 '도는 구멍' 여유와 같아요
SLOT_HW = (PIN_D + PIN_CLR) / 2    # 홈 막대 세로 홈 반폭 3.2
KEY_F = 2.2                        # 굴대 앞끝 두 면 깎음: 평면 사이 4.4(세로 홈 6.4 를 지나가요)
KEY_FIT = K.FIT_D - K.SKEWER_D     # 날개 구멍 여유(지름, 0.15) — '꼭 끼는 구멍' 여유와 같아요
SIDE = 1                           # 외접: 피니언의 휠 기준 각 = +s/rp (192 는 −1)
STEP = 0.25

WC = K.hole("K8")                  # 휠 꼬치 자리 (0, 90)  (모델 중심 y 92.5 → 90)
YC = WC[1]
POST_NAMES = ("H1", "N1")          # 홈 막대 기둥 꼬치 자리
POSTS = [K.hole(n) for n in POST_NAMES]

# ── 층 두께·높이(뒤판 앞면 기준 z) ──
T_BASE, T_TEETH = 3.6, 7.0
GRV_D = 1.4                        # 바닥판에 판 안내 홈 깊이(피니언 뒤 굴대가 끼는 홈, 남는 바닥 2.2)
Z_GRV0 = T_BASE - GRV_D            # 2.2 안내 홈 바닥
REAR_Z0 = Z_GRV0 + 0.4             # 2.6 뒤 굴대 끝(홈 바닥에서 0.4 띄움)
Z_PL0 = T_BASE                     # 3.6 톱니 띠·안내 홈 판 아랫면
Z_TOP = Z_PL0 + T_TEETH            # 10.6 휠 앞면
G_Z0, G_Z1 = Z_PL0 + 0.5, Z_TOP - 0.5   # 피니언 이 4.1~10.1(바닥판 위 0.5, 휠 앞면 아래 0.5)
NECK_Z1 = 12.9                     # 목(Ø9.2) 10.1~12.9: 세로 홈보다 굵어 피니언이 앞으로 안 빠져요
NECK_R = 4.6                       # 이뿌리(4.875)보다 가늘어 띠 이에 안 닿아요
RING_T = 2.0
WRING = (Z_TOP + 0.3, Z_TOP + 2.3)    # 휠 꼬치 고리 10.9~12.9
BAR_Z0 = 13.4
BAR_T = 4.0
BAR_Z1 = BAR_Z0 + BAR_T            # 17.4
CR_Z0 = BAR_Z1 + 0.4               # 17.8 손잡이 날개 뒷면
CR_T = 5.0
CR_Z1 = CR_Z0 + CR_T               # 22.8 날개 앞면 = 굴대 앞끝
HANDLE_LEN = 30                    # 손잡이 꼬치(날개 끝 구멍에 뒷면과 같게 꽂음)
BOARD_T = K.BOARD_T
WHEEL_SK, POST_SK = 25, 20         # 꼬치 길이: 휠 축, 홈 막대 기둥

# ── 손잡이 날개(따로 뽑아 굴대 앞끝에 끼움, 한쪽 끝에 꼬치 손잡이) ──
ARM_L, PAD_R, ARM_W = 19.0, 7.5, 13.0
WING_OFF = 0.0                     # 날개가 피니언 이 0번 방향(+x)에 대해 놓이는 각: 굴대 끝이 두 면 깎음이라 0° 또는 180° 로만 끼워져요


# ═════════════════ 길과 움직임(순수 구름) ═════════════════
def _segs(R1_, R2_, rho, a):
    ce = (((R1_ + R2_) / 2) * math.cos(-math.pi / 2 + a), ((R1_ + R2_) / 2) * math.sin(-math.pi / 2 + a))
    cs = (((R1_ + R2_) / 2) * math.cos(-math.pi / 2 - a), ((R1_ + R2_) / 2) * math.sin(-math.pi / 2 - a))
    a0, a1 = -math.pi / 2 - a, -math.pi / 2 + a
    return [((0.0, 0.0), R1_, a0, a1), (ce, rho, a1, a1 + math.pi), ((0.0, 0.0), R2_, a1, a0), (cs, rho, a0 + math.pi, a0 + 2 * math.pi)]


def make_path(R1_, R2_, L):
    rho = (R1_ - R2_) / 2
    a = (L - 2 * math.pi * rho) / (2 * (R1_ + R2_))
    segs = _segs(R1_, R2_, rho, a)

    def at(s):
        s = s % L
        for (cx, cy), r, b0, b1 in segs:
            ln = r * abs(b1 - b0)
            if s <= ln + 1e-12:
                b = b0 + (b1 - b0) * s / ln
                return cx + r * math.cos(b), cy + r * math.sin(b)
            s -= ln
        return at(0.0)
    lens = [r * abs(b1 - b0) for _, r, b0, b1 in segs]
    return at, lens


def make_table(R1_, R2_, rp, L, n=4000):
    """[(s, 휠 각°, 피니언 절대 각°, 중심 거리)] — 각은 이어지게 풀어서. 휠 각 = −90° − arg C(s)"""
    at, _ = make_path(R1_, R2_, L)
    out, prev, off = [], None, 0.0
    for i in range(n + 1):
        s = L * i / n
        x, y = at(s)
        p = math.degrees(-math.pi / 2 - math.atan2(y, x))
        if prev is not None:
            while p + off - prev > 180:
                off -= 360
            while p + off - prev < -180:
                off += 360
        p += off
        prev = p
        out.append((s, p, p + math.degrees(SIDE * s / rp), math.hypot(x, y)))
    return out


C_at, SEG_LEN = make_path(R1, R2, L_C)


def s_mid(k):
    return sum(SEG_LEN[:k]) + SEG_LEN[k] / 2


@lru_cache(None)
def table():
    return make_table(R1, R2, RP, L_C)


def phi(s):
    x, y = C_at(s)
    return -math.pi / 2 - math.atan2(y, x)


def dist(s):
    return math.hypot(*C_at(s))


def theta_rel(s):
    return SIDE * s / RP


@lru_cache(None)
def path_pts(n=2400):
    return [C_at(L_C * i / n) for i in range(n)]


@lru_cache(None)
def _pin(buf=0.0):
    g = K.CM.involute_gear(ZP, M, ra=RA)
    return g.buffer(buf, 16) if buf else g


def pinion_rel(s, buf=0.0):
    """휠 좌표에서 본 피니언"""
    x, y = C_at(s)
    return affinity.translate(affinity.rotate(_pin(buf), math.degrees(theta_rel(s)), origin=(0, 0)), x, y)


@lru_cache(None)
def path_poly():
    """길이 감싸는 C자 영역(두 팔 사이) — 톱니 띠가 서는 자리"""
    return Polygon(path_pts()).buffer(0)


@lru_cache(None)
def sweep():
    """한 바퀴 도는 동안 (틈 CLR 만큼 키운) 피니언이 훑는 자리"""
    n = int(L_C / STEP)
    return unary_union([pinion_rel(L_C * i / n, CLR) for i in range(n)])


@lru_cache(None)
def band_plan():
    """톱니 띠: C자 영역에서 피니언이 훑는 자리를 깎고 남은 것(바깥 줄·안쪽 줄에 이가 생겨요)"""
    return path_poly().difference(sweep()).buffer(0)


@lru_cache(None)
def pocket():
    """안내 홈 판의 구멍: 길 둘레 RAW 안쪽 모두(피니언이 다니는 길 + 띠)"""
    return path_poly().buffer(RAW, 64)


R_W = max(math.hypot(*p) for p in path_pts()) + RAW + RIM     # 휠 반지름


def disc():
    return Point(0, 0).buffer(R_W, 256)


@lru_cache(None)
def plate_plan():
    """안내 홈 판: 바깥 테 + 가운데 섬(C 입구 쪽 다리로 이어짐)"""
    return disc().difference(pocket()).difference(K.turn_hole()).buffer(0)


@lru_cache(None)
def tooth_plan():
    """휠 앞층(바닥판 위): 안내 홈 판 + 톱니 띠"""
    return unary_union([plate_plan(), band_plan()])


def base_plan():
    return disc().difference(K.turn_hole())


@lru_cache(None)
def groove_plan():
    """바닥판의 안내 홈: 피니언 굴대가 휠에 대해 지나가는 길을 굴대 폭 + 여유로 판 것(깊이 GRV_D)"""
    return LineString(path_pts() + [path_pts()[0]]).buffer(SLOT_HW, 32)


def wheel_solid():
    return K.layers([(base_plan(), 0, Z_GRV0), (base_plan().difference(groove_plan()), Z_GRV0, Z_PL0), (tooth_plan(), Z_PL0, Z_TOP)])


DS = [dist(L_C * i / 2000) for i in range(2000)]
DMIN, DMAX = min(DS), max(DS)


# ═════════════════ 피니언 + 굴대(한 몸) · 손잡이 날개 ═════════════════
def key_shape(cx=0.0, cy=0.0, grow=0.0):
    """굴대 앞끝(두 면 깎은 원). grow = 지름 여유(날개 구멍)"""
    r = PIN_D / 2 + grow / 2
    f = KEY_F + grow / 2
    return Point(cx, cy).buffer(r, 64).intersection(box(cx - r - 1, cy - f, cx + r + 1, cy + f))


def arm_plan():
    """손잡이 날개: 가운데 두 면 깎은 구멍(꼭 끼움), +x 끝에 손잡이 꼬치 구멍(꼭 끼움)"""
    g = LineString([(-ARM_L, 0), (ARM_L, 0)]).buffer(ARM_W / 2, 48)
    g = unary_union([g, Point(-ARM_L, 0).buffer(PAD_R, 48), Point(ARM_L, 0).buffer(PAD_R, 48)])
    return g.difference(key_shape(grow=KEY_FIT)).difference(K.fit_hole(ARM_L, 0))


def pinion_solid():
    """뽑는 자세: 뒤 굴대 끝이 바닥(z 0), 앞 굴대가 위로 서요(톱니 아래에만 서포트)"""
    e = 0.01
    circ = Point(0, 0).buffer(PIN_D / 2, 64)
    m = K.prism(circ, REAR_Z0, G_Z0 + e)                                   # 뒤 굴대(바닥판 안내 홈)
    m = m + K.prism(_pin(), G_Z0, G_Z1)                                    # 피니언 이
    m = m + K.prism(Point(0, 0).buffer(NECK_R, 64), G_Z1 - e, NECK_Z1)    # 목
    m = m + K.prism(circ, NECK_Z1 - e, CR_Z0 + e)                          # 굴대(세로 홈)
    m = m + K.prism(key_shape(), CR_Z0, CR_Z1)                             # 앞끝(날개가 끼는 곳)
    return m.translate((0.0, 0.0, -REAR_Z0))


def crank_solid():
    """뽑는 자세: 납작하게(지지대 없음)"""
    return K.prism(arm_plan(), 0, CR_T)


# ═════════════════ 홈 막대(기둥 달림) ═════════════════
STRIP_HW = 7.0
BAR_Y0 = 14.0
CROSS_Y = (14.0, 26.0)
CROSS_X = 36.0
POST_R = 5.0


def slot_shape():
    return LineString([(0, YC - DMAX - 0.5), (0, YC - DMIN + 0.5)]).buffer(SLOT_HW, 32)


def bar_plan():
    g = unary_union([box(-STRIP_HW, BAR_Y0, STRIP_HW, YC), Point(WC).buffer(STRIP_HW, 48), box(-CROSS_X, CROSS_Y[0], CROSS_X, CROSS_Y[1])])
    cut = [K.turn_hole(*WC), slot_shape()] + [K.fit_hole(*p) for p in POSTS]
    return g.difference(unary_union(cut))


def post_ring(p):
    return Point(*p).buffer(POST_R, 48).difference(K.fit_hole(*p))


def bar_solid():
    """뽑는 자세: 막대 앞면이 바닥(z 0), 판 4 mm 위로 기둥이 서요. 좌우 대칭. 평면 좌표는 뒤판 좌표 그대로"""
    m = K.prism(bar_plan(), 0, BAR_T)
    for p in POSTS:
        m = m + K.prism(post_ring(p), BAR_T - 0.01, BAR_Z1)
    return m.translate((0.0, -BAR_Y0, 0.0))


PARTS = [
    dict(file="036-wheel.stl", label="맹글 휠(바닥 원판 + C자 톱니 띠 + 둘레 판)", count=1, make=wheel_solid, pose="바닥 원판이 아래로 가게 놓고 뽑아요"),
    dict(file="036-pinion.stl", label="피니언 + 굴대(한 몸, 굴대 = 톱니바퀴 가운데에서 앞뒤로 나온 굵은 막대)", count=1, make=pinion_solid, pose="뒤 굴대 끝이 아래로, 앞 굴대가 위로 서게 놓고 서포트(출력할 때 허공을 받쳐 주는 가는 기둥)를 켜서 뽑아요(톱니 아래에만 생겨요). 쓰러지지 않게 브림(바닥에 넓게 깔리는 얇은 테두리)을 켜요"),
    dict(file="036-slot-bar.stl", label="세로 홈 막대(기둥 2개 달림)", count=1, make=bar_solid, pose="막대 앞면이 아래로, 기둥이 위로 서게 뽑아요"),
    dict(file="036-crank.stl", label="손잡이 날개(꼬치 손잡이 구멍)", count=1, make=crank_solid, pose="납작하게 놓고 뽑아요"),
]

SKEWERS = [
    dict(len=WHEEL_SK, count=1, use="휠 축(뒤판 뒤로 2 mm 나옴, 앞에 멈춤 고리 끼움)", at=["K8"]),
    dict(len=POST_SK, count=2, use="홈 막대 기둥 꼬치(뒤판 뒷면과 같게 꽂음)", at=list(POST_NAMES)),
    dict(len=HANDLE_LEN, count=1, use="손잡이(날개 끝 구멍에 꽂음)", at=[]),
]
RINGS = {2: 1, 4: 0}
BUY = []


# ═════════════════ 안내 글 ═════════════════
GUIDE = dict(
    principle="피니언(작은 톱니바퀴)은 손으로 한 방향으로만 계속 돌려요. 휠 위에는 C자로 휜 톱니 띠가 서 있어요. 띠의 바깥쪽 가장자리와 안쪽 가장자리에 모두 톱니가 나 있어요. "
              "피니언이 띠의 바깥쪽 톱니를 물고 돌면 휠이 한쪽으로 돌아요. 띠 끝을 빙 돌아 안쪽 톱니를 물면 휠이 반대쪽으로 돌아요. "
              "그래서 피니언은 한 방향인데 휠은 앞뒤로 왔다 갔다 해요. "
              "띠 둘레를 감싼 판(둘레 판)이 피니언을 띠에 붙여 두고, 피니언 굴대(피니언 가운데에서 앞뒤로 나온 굵은 막대)는 홈 막대의 세로 홈에 끼어 휠이 돌 때 위아래로 움직여요.",
    steps=[
        f"꼬치 {WHEEL_SK} mm 한 개를 뒤판 K8 구멍에 꽂아요. 뒤로 2 mm 나오게 꽂아요. "
        f"맹글 휠(C자 톱니 띠가 선 휠)을 바닥 원판이 뒤로 가게, 띠의 입구(C자가 열린 쪽)가 위쪽을 보게 끼워요. 가볍게 돌아야 해요. "
        f"휠 앞면에서 {WRING[0] - Z_TOP:.1f} mm 쯤 띄워 멈춤 고리(2 mm 얇은 고리) 1개를 꼬치에 끼워요. 휠이 빠지지 않아요.",
        f"꼬치 {POST_SK} mm 두 개를 뒤판 H1, N1 구멍에 꽂아요. 꼬치 뒤끝이 뒤판 뒷면과 같아지게 해요. 홈 막대의 기둥이 끼는 자리예요.",
        "피니언(굴대와 한 몸)을 톱니 쪽이 뒤로 가게 휠의 맨 아래쪽, 띠의 바깥쪽 톱니가 있는 곳에 넣어요. "
        "피니언 뒤쪽의 짧은 굴대가 휠 바닥 원판에 파인 안내 홈(조립 그림에서 빨간 점선으로 그린 길)에 들어가야 해요. "
        "톱니 띠의 바깥쪽 톱니와 피니언 톱니가 맞물리고, 피니언이 띠 둘레 판 안에 들어가야 해요. 긴 굴대는 앞으로 나와요. 톱니 바로 앞의 굵은 부분(목)은 피니언이 홈 막대 앞으로 빠지지 않게 막아요.",
        "홈 막대를 앞에서 씌워요. 피니언의 굴대를 세로 홈에 먼저 넣어요. "
        "위의 둥근 구멍에는 K8 꼬치가, 기둥 두 구멍에는 H1·N1 꼬치가 들어가게 해요. 기둥이 뒤판에 닿을 때까지 밀어요.",
        "손잡이 날개의 가운데 구멍(두 면이 평평해요)을 굴대 끝의 평평한 면에 맞춰 꼭 끼워요. "
        "굴대 끝이 날개 앞면과 같아질 때까지 밀어요. 날개가 홈 막대에 닿지 않고 0.4 mm 떠 있어야 해요.",
        f"꼬치 {HANDLE_LEN} mm 를 날개 끝 구멍에 앞에서 꽂아 손잡이로 써요. 꼬치 뒤끝은 날개 뒷면과 같게 해요(홈 막대를 긁지 않게).",
        f"손잡이 꼬치를 잡고 피니언을 한 방향으로만 계속 돌려요. 휠이 앞뒤로 왔다 갔다 하는 걸 봐요. 피니언이 약 {NC / ZP:.1f}바퀴 돌 때 휠은 한 번 왕복해요.",
    ],
    ask=["피니언이 띠의 바깥쪽 톱니를 물 때와 안쪽 톱니를 물 때, 휠이 도는 방향은 어떻게 달라요? 왜 그럴까요?",
         "피니언을 같은 빠르기로 돌려도 휠이 어떤 때는 빨리, 어떤 때는 천천히 돌아요. 피니언 굴대가 세로 홈의 아래쪽에 있을 때와 위쪽에 있을 때 중 언제 더 빠를까요?"],
    simplify=[
        f"톱니 수(피니언 10개, 길 117칸이라 띠 위 톱니는 107개)는 모델과 같아요. 톱니 뿌리(톱니 맨 아래)가 너무 얇아서 톱니와 길을 모두 모델의 {SC:.2f}배로 키웠고, 톱니 끝이 뾰족해서 부러지지 않게 끝을 살짝 깎았어요. 그래서 휠 지름은 모델의 약 {R_W / MODEL_RW:.1f}배가 됐어요. "
        "휠이 오가는 각도와 피니언이 도는 바퀴 수는 모델과 같아요.",
        "휠 중심은 모델보다 2.5 mm 아래, 가장 가까운 구멍 K8 에 맞췄어요.",
        "띠의 톱니 모양은 피니언이 지나간 자리를 파내서 만들었어요(그래서 늘 맞물려요). 띠 둘레 판의 벽과 피니언 톱니 끝 사이 틈은 0.5 mm 예요(모델은 0.6 mm).",
        "모델에서도 피니언 굴대가 세운 막대의 세로 홈을 따라 오르내려요. 여기서도 같지만, 꼬치를 축으로 쓰면 홈에서 헐겁게 놀아 톱니가 잘 안 맞물려서 굴대를 피니언과 한 몸으로 뽑았고, 굴대와 홈 사이 여유는 한쪽 0.2 mm 예요. 피니언이 기울지 않게 뒤에도 짧은 굴대를 달아 바닥판의 안내 홈에 끼웠어요(모델에는 없어요).",
        "모델의 홈 막대는 바닥에 서 있어요. 여기서는 K8 꼬치와 H1·N1 꼬치를 기둥 삼아 뒤판에 걸었어요.",
        "손잡이는 원래 그림에 없어요. 홈 막대 앞에서 돌릴 수 있게 날개를 따로 뽑아 굴대 끝에 끼우고, 날개 끝에 꼬치 손잡이를 꽂았어요. 굴대 끝은 두 면을 평평하게 깎아 날개와 함께 돌아요(세로 홈도 지나갈 수 있어요).",
    ],
    note="휠은 바닥 원판이 아래, 홈 막대는 앞면이 아래, 손잡이 날개는 납작하게 놓고 뽑아요(서포트 없음). "
         "피니언은 뒤 굴대 끝이 아래로, 앞 굴대가 위로 서게 놓고 서포트(출력할 때 허공을 받쳐 주는 가는 기둥)를 켜서 뽑아요(서포트는 톱니 아래에만 생겨요). 쓰러지지 않게 브림(바닥에 넓게 깔리는 얇은 테두리)을 켜요. "
         "톱니 띠와 피니언 톱니는 얇아서(끝 두께 1~2 mm) 속 채움 15% 이상, 벽(바깥 테두리) 3겹 이상을 권해요.",
)


# ═════════════════ 그림 ═════════════════
LC_S = "#b45309"


def _lab(g, ph_deg, cx=WC[0], cy=WC[1]):
    return affinity.translate(affinity.rotate(g, ph_deg, origin=(0, 0)), cx, cy)


def _path_ribbon():
    """피니언 굴대 길을 가는 띠로(점선으로 그리려고)"""
    return LineString(path_pts() + [path_pts()[0]]).buffer(0.3, 8)


def _scene(f, s, title, ccw_wheel):
    ph = math.degrees(phi(s))
    d = dist(s)
    thw = ph + math.degrees(theta_rel(s))
    f.board(cols=("D", "R"), rows=(1, 15))
    f.printed(_lab(tooth_plan(), ph), 0.92)
    f.path(_lab(_path_ribbon(), ph), "none", "#dc2626", 0.9, dash="3 2")
    pin = affinity.translate(affinity.rotate(_pin(), thw, origin=(0, 0)), WC[0], YC - d)
    f.printed(pin, 1.0, "hp2", 1.6)
    f.printed(bar_plan(), 0.42)
    for p in [WC] + POSTS:
        f.skewer_end(p[0], p[1], dy=7.5)
    arm, hd = _crank_at(thw + WING_OFF, (WC[0], YC - d))
    f.printed(arm, 0.55, "hp2", 1.0)
    f.path(hd, "#c8a165", "#6b4f2a", 1.0)
    if ccw_wheel:
        f.arc_arrow(WC[0], YC, R_W + 5, 75, 125)
    else:
        f.arc_arrow(WC[0], YC, R_W + 5, 125, 75)
    X, _ = f.xy(0, 0)
    f.text(X, f.xy(0, 168)[1] - 26, title, "t", px=True)


def _crank_at(deg, c):
    """날개(앞) + 손잡이 꼬치 끝모습을 deg 만큼 돌려 c 에 놓기"""
    arm = affinity.translate(affinity.rotate(arm_plan().union(key_shape()), deg, origin=(0, 0)), *c)
    hd = affinity.translate(affinity.rotate(Point(ARM_L, 0).buffer(K.SKEWER_D / 2, 24), deg, origin=(0, 0)), *c)
    return arm, hd


def _side_view(f, ox, oy, sc):
    """옆모습(왼쪽에서 본 자름면): 가로 = 앞으로 +z, 세로 = 위로 +y. 피니언 꼬치 자리(세로 0)에서 자른 층 쌓기"""
    f.at(ox, oy, sc)
    hw = HW_SIDE
    r = K.SKEWER_D / 2

    def rect(z0, z1, ya, yb, op=1.0, fill=None):
        g = box(z0, ya, z1, yb)
        if fill:
            f.path(g, fill, "#475569", 1.0, op)
        else:
            f.printed(g, op)

    f.path(box(-BOARD_T, -hw, 0, hw), "#e8d3b0", "#9a7b4f", 1.2)
    rect(0, Z_GRV0, -hw, hw)                                              # 휠 바닥판(안내 홈 아래)
    rect(Z_GRV0, Z_PL0, SLOT_HW, hw)                                      # 안내 홈 양옆(가운데는 홈)
    rect(Z_GRV0, Z_PL0, -hw, -SLOT_HW)
    e = RAW
    rect(Z_PL0, Z_TOP, e, hw)                                             # 안내 홈 판(피니언 둘레는 비어 있음)
    rect(Z_PL0, Z_TOP, -hw, -e)
    pr = PIN_D / 2
    for sg in (-1, 1):                                                    # 홈 막대(세로 홈 자리는 비어 있음)
        rect(BAR_Z0, BAR_Z1, min(sg * SLOT_HW, sg * hw), max(sg * SLOT_HW, sg * hw), 0.5)
        rect(CR_Z0, CR_Z1, min(sg * (KEY_F + KEY_FIT / 2), sg * hw), max(sg * (KEY_F + KEY_FIT / 2), sg * hw), 0.6)   # 날개
    rect(REAR_Z0, G_Z0, -pr, pr, 0.95)                                    # 뒤 굴대
    rect(G_Z0, G_Z1, -RA, RA, 0.95)                                       # 피니언 이
    rect(G_Z1, NECK_Z1, -NECK_R, NECK_R, 0.95)                            # 목
    rect(NECK_Z1, CR_Z0, -pr, pr, 0.95)                                   # 굴대
    rect(CR_Z0, CR_Z1, -KEY_F, KEY_F, 0.95)                               # 두 면 깎은 앞끝
    return hw


HW_SIDE = 13.0


def draw():
    out = []
    # ───────── 조립 그림 ─────────
    f = K.Fig(900, 1100)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습(구멍판)", "h", "start", px=True)
    s_out, s_in = s_mid(0) + SEG_LEN[0] * 0.2, s_mid(2) - SEG_LEN[2] * 0.2
    sc = 2.7
    oy = 92 + sc * 168
    f.at(235, oy, sc)
    _scene(f, s_out, "피니언이 띠의 바깥쪽 톱니를 물 때: 휠이 시계 방향", False)
    f.at(665, oy, sc)
    _scene(f, s_in, "피니언이 띠의 안쪽 톱니를 물 때: 휠이 반시계 방향", True)
    base = oy - sc * 12 + 30
    f.text(20, base, "주황 빗금 = 출력 부품. 휠(진하게: C자 톱니 띠 + 둘레 판) · 피니언(톱니 모양, 진하게) · 홈 막대(반투명) · 손잡이 날개(맨 앞, 끝에 꼬치 손잡이).", "s", "start", px=True)
    f.text(20, base + 18, f"빨간 점선 = 피니언 굴대가 휠에 대해 지나가는 길, 갈색 원 = 꼬치 끝. 파란 글자 = 꽂는 구멍 이름: 휠 축 K8({WHEEL_SK} mm), 홈 막대 기둥 H1·N1({POST_SK} mm 2개).", "s", "start", px=True)
    f.text(20, base + 36, f"피니언은 굴대(지름 {PIN_D:g})와 한 몸: 앞 굴대는 세로 홈을 지나 날개에 끼고, 뒤 굴대는 휠 바닥의 안내 홈(빨간 점선 길)에 끼어요. 홈 폭 {2 * SLOT_HW:.1f}(한쪽 여유 {SLOT_HW - PIN_D / 2:.1f}).", "s", "start", px=True)
    # 옆모습
    top = base + 74
    f.text(20, top, "옆모습: 피니언 굴대 자리를 세로로 자른 층 쌓기 (위가 위, 오른쪽이 앞, 숫자는 두께 mm)", "h", "start", px=True)
    sv = 14.0
    oy2 = top + 62 + sv * HW_SIDE
    ox = 20 + sv * BOARD_T + 10
    hw = _side_view(f, ox, oy2, sv)

    def zx(z):
        return ox + sv * z
    ytop = oy2 - sv * hw
    ybot = oy2 + sv * hw
    up1 = [(-3, "뒤판 6"), (1.5, "바닥 원판 3.6"), (6.5, "둘레 판 7"), ((BAR_Z0 + BAR_Z1) / 2, "홈 막대 4"), ((CR_Z0 + CR_Z1) / 2 + 1.5, "날개 5")]
    for z, nme in up1:
        f.text(zx(z), ytop - 8, nme, "s", px=True)
    for z, nme in [((G_Z0 + G_Z1) / 2, "피니언 톱니 6"), ((REAR_Z0 + G_Z0) / 2 - 0.5, "뒤 굴대"), ((G_Z1 + NECK_Z1) / 2 + 0.6, "목"), ((NECK_Z1 + CR_Z0) / 2 + 0.5, "굴대"), ((CR_Z0 + CR_Z1) / 2 + 1.0, "두 면 깎은 끝")]:
        f.text(zx(z), ybot + 16 + (16 if nme in ("목", "두 면 깎은 끝", "뒤 굴대") else 0), nme, "s", px=True)
    f.text(20, ybot + 56, f"층 사이 틈(mm): 뒤 굴대 끝과 안내 홈 바닥 {REAR_Z0 - Z_GRV0:.1f} / 바닥 원판과 피니언 톱니 {G_Z0 - Z_PL0:.1f} / 톱니 앞면과 휠 앞면 {Z_TOP - G_Z1:.1f}", "s", "start", px=True)
    f.text(20, ybot + 74, f"목과 홈 막대 {BAR_Z0 - NECK_Z1:.1f} / 홈 막대와 날개 {CR_Z0 - BAR_Z1:.1f}", "s", "start", px=True)
    f.text(20, ybot + 92, f"휠 가운데 꼬치(K8)는 이 자른 면 밖이에요. 휠은 뒤판 앞면에 바로 닿아 돌고, 뒤판 앞 {WRING[0]:g}~{WRING[1]:g} mm 에 멈춤 고리가 있어 빠지지 않아요.", "s", "start", px=True)
    f.h = ybot + 114
    out.append(f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림"))

    # ───────── 부품 그림 ─────────
    f = K.Fig(900, 790)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 4개와 꼬치 자르기 표", "h", "start", px=True)
    s1 = 1.4
    f.at(190, 195, s1)
    f.printed(tooth_plan())
    f.path(_path_ribbon(), "none", "#dc2626", 0.9, dash="3 2")
    f.dimension(-R_W, -R_W - 8, R_W, -R_W - 8, f"지름 {2 * R_W:.1f}", (0, 14))
    f.text(190, 62, "① 맹글 휠 1개 (바닥 원판이 아래)", "t", px=True)
    pb = C_at(s_mid(0))
    f.label(pb[0] * 0.75, pb[1] * 0.75, R_W + 4, -R_W * 0.55, "피니언 굴대 길(빨간 점선)", "start")
    f.label(0, 0, -R_W + 10, R_W + 10, f"꼬치 구멍 Ø{K.TURN_D:g}", "start")
    f.label(RM, 0, R_W + 4, R_W * 0.3, "C자 톱니 띠(양쪽 가장자리에 톱니)", "start")
    f.text(190, 195 + s1 * R_W + 50, f"두께 {Z_TOP:g} = 바닥 원판 {T_BASE:g}(안내 홈 깊이 {GRV_D:g}) + 톱니 띠·둘레 판 층 {T_TEETH:g}", "s", px=True)
    # 홈 막대
    s3 = 2.2
    f.at(640, 90 + s3 * 97, s3)
    f.printed(bar_plan())
    f.path(slot_shape(), "none", "#dc2626", 0.8)
    f.text(640, 62, "③ 세로 홈 막대 1개 (앞면이 아래)", "t", px=True)
    f.dimension(-CROSS_X, CROSS_Y[0] - 4, CROSS_X, CROSS_Y[0] - 4, f"{2 * CROSS_X:.0f}", (0, 14))
    f.dimension(-CROSS_X - 6, BAR_Y0, -CROSS_X - 6, YC + STRIP_HW, f"{YC + STRIP_HW - BAR_Y0:.0f}", (-14, 0))
    mid = YC - (DMIN + DMAX) / 2
    f.label(0, mid, 18, mid + 4, f"세로 홈 길이 {DMAX - DMIN + 1 + 2 * SLOT_HW:.0f}, 폭 {2 * SLOT_HW:.0f}", "start")
    f.label(POSTS[1][0], POSTS[1][1], 26, 40, f"기둥 Ø{2 * POST_R:.0f}, 높이 {BAR_Z0:.1f}(위로 서요)", "start")
    f.label(WC[0], WC[1], 18, WC[1] + 8, "K8 꼬치 구멍", "start")
    f.text(640, 90 + s3 * 97 + 38, f"판 {BAR_T:.0f} mm + 기둥 = 높이 {BAR_Z1:.1f}", "s", px=True)
    # 피니언 + 굴대(앞모습 · 옆모습)
    s2 = 4.4
    f.text(235, 415, "② 피니언 + 굴대 1개 (한 몸, 서포트 켜기)", "t", px=True)
    f.at(95, 500, s2)
    f.printed(_pin(), 0.95, "hp2", 1.4)
    f.path(Point(0, 0).buffer(NECK_R, 48), "none", LC_S, 0.9, dash="3 2")
    f.path(key_shape(), "#fde7c8", LC_S, 1.0)
    f.text(95, 500 + s2 * 11 + 6, f"앞에서: 톱니 {ZP}개", "s", px=True)
    f.text(95, 500 + s2 * 11 + 22, f"모듈(톱니 크기) {M}", "s", px=True)
    ox2 = 175
    f.at(ox2 - s2 * REAR_Z0, 500, s2)                               # 옆모습: 가로 = z
    for z0, z1, r in [(REAR_Z0, G_Z0, PIN_D / 2), (G_Z0, G_Z1, RA), (G_Z1, NECK_Z1, NECK_R), (NECK_Z1, CR_Z0, PIN_D / 2), (CR_Z0, CR_Z1, KEY_F)]:
        f.printed(box(z0, -r, z1, r), 0.95)
    f.text(ox2 + s2 * (CR_Z1 - REAR_Z0) / 2 + 40, 500 + s2 * 11 + 24, f"옆에서(왼쪽 = 뒤): 길이 {CR_Z1 - REAR_Z0:.1f}, 굴대 지름 {PIN_D:g}", "s", px=True)
    f.text(ox2 + s2 * ((NECK_Z1 + CR_Z0) / 2 - REAR_Z0) - 10, 500 - s2 * 9 - 6, "앞 굴대", "s", px=True)
    f.text(ox2 + s2 * ((REAR_Z0 + G_Z0) / 2 - REAR_Z0) - 6, 500 - s2 * 9 - 6, "뒤", "s", px=True)
    f.text(ox2 + s2 * ((CR_Z0 + CR_Z1) / 2 - REAR_Z0) + 30, 500 - s2 * 9 - 24, f"두 면 깎음 {2 * KEY_F:g}", "s", px=True)
    # 손잡이 날개
    f.text(235, 610, "④ 손잡이 날개 1개 (납작하게)", "t", px=True)
    f.at(235, 680, s2)
    f.printed(arm_plan())
    f.dimension(-ARM_L - PAD_R, -12, ARM_L + PAD_R, -12, f"{2 * (ARM_L + PAD_R):.0f}", (0, 14))
    f.label(ARM_L, 0, ARM_L - 2, 13, f"손잡이 꼬치 구멍 Ø{K.FIT_D:g}", "start")
    f.label(0, 0, -ARM_L, 13, "굴대 끝 구멍", "end")
    f.text(235, 680 + s2 * 12 + 30, f"두께 {CR_T:g} mm. 가운데 구멍은 두 면이 평평해요(굴대 끝에 꼭 끼움).", "s", px=True)
    f.text(235, 680 + s2 * 12 + 46, f"끝 구멍에 꼬치 {HANDLE_LEN} mm 를 꽂아 손잡이로 써요.", "s", px=True)
    # 표
    x0, y0 = 470, 430
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 28 + 36 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개" + (f"  ({', '.join(sk['at'])} 에 꽂음)" if sk["at"] else "  (날개 끝 구멍)"), "t", "start", px=True)
        f.text(x0 + 8, yy + 17, sk["use"], "s", "start", px=True)
    yy = y0 + 28 + 36 * len(SKEWERS) + 6
    f.text(x0, yy, f"멈춤 고리(공용) 2 mm: {RINGS[2]}개(휠 꼬치 앞)", "t", "start", px=True)
    f.text(x0, yy + 22, f"두꺼운 것(4 mm) {RINGS[4]}개. 더 살 것: 없음(고무줄·끈 안 써요).", "t", "start", px=True)
    f.text(x0, yy + 44, f"모두 256 mm 출력판 안에 들어가요(휠 지름 {2 * R_W:.0f} mm).", "s", "start", px=True)
    out.append(f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림"))
    out.append(draw_steps())
    return out


def draw_steps():
    """조립 단계 그림: 앞에서 본 모습, 단계마다 새로 끼우는 부품만 빗금"""
    s0 = s_mid(0) + SEG_LEN[0] * 0.2
    ph = math.degrees(phi(s0))
    thw = ph + math.degrees(theta_rel(s0))
    pc = (WC[0], YC - dist(s0))                         # 피니언 굴대 자리(뒤판 구멍 위가 아님)
    wheel = _lab(tooth_plan(), ph)
    pin = affinity.translate(affinity.rotate(_pin(), thw, origin=(0, 0)), pc[0], pc[1])
    key = key_shape(*pc)
    arm, hd = _crank_at(thw + WING_OFF, pc)
    wring = Point(*WC).buffer(5.0, 48).difference(Point(*WC).buffer(K.SKEWER_D / 2 + 0.4, 24))
    bar = bar_plan()
    wr_stack = [("뒤판", BOARD_T, "board"), (f"휠 {Z_TOP:g}", Z_TOP, "new"), ("", WRING[0] - Z_TOP, "gap"), ("고리2", RING_T, "ring")]
    pin_layers = [("뒤판", BOARD_T, "board"), (f"바닥 {T_BASE:g}", T_BASE, "old"), ("", G_Z0 - Z_PL0, "gap"),
                  ("톱니 6", G_Z1 - G_Z0, "new"), ("목", NECK_Z1 - G_Z1, "new"),
                  ("굴대", CR_Z1 - NECK_Z1, "new")]

    def as_old(st, keep=()):
        return [(a, t, "old" if k == "new" and a not in keep else k) for a, t, k in st]
    sk_all = ["K8"] + list(POST_NAMES)
    steps = [
        dict(cap=f"K8 구멍에 꼬치 {WHEEL_SK} mm 를 꽂고, 맹글 휠을 바닥 원판이 뒤로 가게 끼워요. 앞에서 멈춤 고리 1개를 끼워요.",
             new=[wheel, wring], sk=["K8"], stack=wr_stack),
        dict(cap=f"H1, N1 구멍에 꼬치 {POST_SK} mm 두 개를 꽂아요. 뒤끝은 뒤판 뒷면과 같게 해요. 홈 막대 기둥이 낄 자리예요.",
             old=[wheel, wring], sk=list(POST_NAMES), sk_old=["K8"],
             stack=[("뒤판", BOARD_T, "board"), ("앞으로 14", POST_SK - BOARD_T, "gap")]),
        dict(cap="피니언(굴대와 한 몸)을 톱니 띠 바깥쪽 톱니에 맞물려 휠의 맨 아래쪽에 넣어요. 뒤 굴대가 바닥 원판의 안내 홈에 들어가요.",
             new=[pin, key], old=[wheel, wring], sk_old=sk_all,
             stack=pin_layers, rod=False, stack_title="피니언 옆모습(왼쪽이 뒤판, 오른쪽이 앞)"),
        dict(cap="홈 막대를 앞에서 씌워요. 피니언 굴대는 세로 홈에, K8 꼬치와 H1·N1 꼬치는 구멍에 넣어요.",
             new=[bar], old=[wheel, wring, pin, key], sk_old=sk_all,
             stack=as_old(pin_layers)[:-1] + [("", BAR_Z0 - G_Z1 - (NECK_Z1 - G_Z1), "old"), ("홈 막대 4", BAR_T, "new"), ("", CR_Z1 - BAR_Z1, "old")],
             rod=False, stack_title="피니언 자리 옆모습(굴대가 막대 앞으로 나와요)"),
        dict(cap="손잡이 날개 가운데 구멍을 굴대 끝 평평한 면에 맞춰 꼭 끼워요. 굴대 끝이 날개 앞면과 같아지게 해요.",
             new=[arm], old=[wheel, wring, pin, bar], sk_old=sk_all,
             stack=as_old(pin_layers)[:-1] + [("", BAR_Z0 - G_Z1 - (NECK_Z1 - G_Z1), "old"), ("막대", BAR_T, "old"), ("", CR_Z0 - BAR_Z1, "gap"), ("날개 5", CR_T, "new")],
             rod=False, stack_title="피니언 자리 옆모습"),
        dict(cap="날개 끝 구멍에 꼬치 30 mm 를 앞에서 꽂아 손잡이로 써요. 꼬치 뒤끝은 날개 뒷면과 같게 해요.",
             new=[hd.buffer(0.4)], old=[wheel, wring, pin, bar, arm], sk_old=sk_all,
             stack=[("날개", CR_T, "old"), (f"손잡이 꼬치 앞으로 {HANDLE_LEN - CR_T:g}", HANDLE_LEN - CR_T, "gap")], stack_title="손잡이 꼬치 옆모습"),
        dict(cap="손잡이 꼬치를 잡고 피니언을 한 방향으로 계속 돌려요. 휠이 앞뒤로 왔다 갔다 해요.",
             old=[wheel, wring, pin, bar, arm, hd], sk_old=sk_all,
             spin=[(pc[0], pc[1], ARM_L + PAD_R + 4, 20, 150), (WC[0], WC[1], R_W + 5, 70, 125), (WC[0], WC[1], R_W + 5, 125, 70)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("D", "R"), rows=(1, 15), turn=0, per_row=3, pw=295,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


# ═════════════════ 검사 ═════════════════
def _model_kin():
    tb = make_table(MODEL_R1, MODEL_R2, MODEL_M * ZP / 2, NC * math.pi * MODEL_M)
    phs = [r[1] for r in tb]
    return max(phs) - min(phs), abs(tb[-1][2] - tb[0][2]) / 360


def check():
    rows = []
    # 1 축 자리가 뒤판 구멍 위
    pts = [WC] + POSTS
    names = [K.name_of(*p) for p in pts]
    rows.append(K.row("축 자리가 모두 뒤판 구멍 위", all(names) and names == ["K8", "H1", "N1"], ", ".join(str(n) for n in names)))
    # 2 맞물림: 한 바퀴 내내(바깥 팔 · 끝 반원 · 안쪽 팔 · 끝 반원) 겹침 없음
    tp = tooth_plan().intersection(Point(0, 0).buffer(DMAX + RA + 3, 128))
    bp, pl = band_plan(), plate_plan()
    n = 1500
    ov, gmin, gband, gplate = 0.0, 9e9, 9e9, 9e9
    for i in range(n):
        s = L_C * (i + 0.41) / n
        pg = pinion_rel(s)
        ov = max(ov, pg.intersection(tp).area)
        gmin = min(gmin, pg.distance(tp))
        gband = min(gband, pg.distance(bp))
        gplate = min(gplate, pg.distance(pl))
    rows.append(K.row("한 왕복(1500곳에서 확인) 피니언과 휠(톱니 띠·둘레 판)이 겹치지 않음(바깥 줄·끝 반원·안쪽 줄)", ov < 1e-4,
                      f"겹친 넓이 최대 {ov:.5f} mm², 가장 가까운 거리 {gmin:.2f} mm (띠 {gband:.2f}, 둘레 판 {gplate:.2f})"))
    rows.append(K.row("피니언 톱니 끝과 둘레 판 벽 사이에 틈이 한 바퀴 내내 있음(벽이 피니언을 가둠)", gplate >= CLR_W - 0.05, f"가장 가까운 거리 {gplate:.2f} mm (목표 {CLR_W} mm)"))
    nb, npl = len(K.D.polys(band_plan())), len(K.D.polys(plate_plan()))
    rows.append(K.row("톱니 띠 1덩어리(C자), 둘레 판 1덩어리(바깥 테와 띠 안쪽의 판이 띠 입구의 가는 다리로 이어짐)", nb == 1 and npl == 1, f"띠 {nb}덩어리, 둘레 판 {npl}덩어리(둘 다 바닥 원판 {T_BASE:g} mm 위에 붙음)"))
    # 3 늘 물려 있음(노는 각)
    loose = []
    for i in range(80):
        s = L_C * (i + 0.5) / 80
        x, y = C_at(s)
        th = math.degrees(theta_rel(s))
        free = [dd for dd in K.np.arange(-12, 12.01, 0.25) if affinity.translate(affinity.rotate(_pin(), th + dd, origin=(0, 0)), x, y).intersection(tp).area <= 1e-6]
        loose.append(max(free) - min(free) if free else -1)
    rows.append(K.row("늘 물려 있음(휠을 잡고 피니언을 돌려 볼 때 노는 각)", min(loose) >= 0 and max(loose) < 12, f"{min(loose):.1f}~{max(loose):.1f}°"))
    # 4 피니언 한 방향, 휠은 번갈아
    tb = table()
    dth = [tb[i + 1][2] - tb[i][2] for i in range(len(tb) - 1)]
    mono = all(v < 0 for v in dth) or all(v > 0 for v in dth)
    rows.append(K.row("피니언은 길 내내 한 방향으로만 돎", mono, "피니언이 늘 같은 방향으로만 돎" if mono else "되돌아가는 곳 있음"))

    def ratio(k):
        s0 = s_mid(k)
        a = min(tb, key=lambda r: abs(r[0] - s0))
        b = min(tb, key=lambda r: abs(r[0] - s0 - 2.0))
        return (b[1] - a[1]) / (b[2] - a[2])
    r_out, r_in = ratio(0), ratio(2)
    rows.append(K.row("띠의 바깥 줄과 안쪽 줄에서 휠 방향이 반대", r_out * r_in < 0, f"피니언이 한 바퀴 돌 때 휠이 도는 양은 바깥 줄 {abs(r_out):.3f}바퀴({'같은' if r_out > 0 else '반대'} 방향), 안쪽 줄 {abs(r_in):.3f}바퀴({'같은' if r_in > 0 else '반대'} 방향)"))
    # 5 모델과 같은 움직임 숫자
    sw = max(r[1] for r in tb) - min(r[1] for r in tb)
    turns = abs(tb[-1][2] - tb[0][2]) / 360
    msw, mturns = _model_kin()
    rows.append(K.row("휠이 오가는 각도가 3D 모델과 같음(끝 반원까지 합쳐 한쪽으로 약 159°씩)", abs(sw - msw) < 0.05 and 310 < sw < 325, f"{sw:.1f}° 왕복 = 한쪽으로 약 {sw / 2:.0f}°씩 (모델 {msw:.1f}°)"))
    rows.append(K.row("한 왕복에 피니언이 도는 바퀴 수가 모델과 같고 11.7바퀴(길 117칸을 피니언 톱니 10개로 나눈 값)", abs(turns - mturns) < 0.01 and abs(turns - NC / ZP) < 0.01, f"{turns:.2f} 바퀴 (모델 {mturns:.2f})"))
    rows.append(K.row("길 둘레가 톱니 117칸 길이, 띠 위 톱니는 107개", abs(L_C - NC * math.pi * M) < 1e-6 and NC - ZP == 107, f"{L_C:.1f} mm, 중심 거리 {DMIN:.1f}~{DMAX:.1f} mm(모델의 {SC:.2f}배: {MODEL_R2 * SC:.1f}~{MODEL_R1 * SC:.1f}), 띠 위 톱니 {NC - ZP}개"))
    rows.append(K.row("배율이 모델과 같은 비율(길·반지름 비)", abs(R1 / R2 - MODEL_R1 / MODEL_R2) < 1e-9 and abs(A - (NC * math.pi * MODEL_M - 2 * math.pi * (MODEL_R1 - MODEL_R2) / 2) / (2 * (MODEL_R1 + MODEL_R2))) < 1e-9, f"길의 두 팔이 벌어진 각의 절반 {math.degrees(A):.1f}°, 휠 반지름 {R_W:.1f} mm (모델의 판 반지름 {1.07 * K.UNIT:.1f}, 모델의 휠 {MODEL_RW:.1f} 의 {R_W / MODEL_RW:.2f}배)"))
    # 6 살 두께
    w_plate = K.min_wall(plate_plan())
    thin_pl = K.D.thin_area(plate_plan(), 2.0)
    rows.append(K.row("살 두께: 둘레 판(바깥 테·띠 안쪽 판·입구 다리·꼬치 구멍 둘레) 2 mm 이상", w_plate >= 2.0 and thin_pl < 1.0,
                      f"구멍·벽 사이 {w_plate:.1f} mm, 2 mm 보다 얇은 곳 {thin_pl:.2f} mm²"))
    core = path_poly().difference(LineString(path_pts() + [path_pts()[0]]).buffer(RF + CLR + 0.2, 64))
    thin_core = K.D.thin_area(core, 2.0)
    rows.append(K.row("살 두께: 톱니 띠의 몸(톱니 뿌리 안쪽) 2 mm 이상", thin_core < 1.0, f"2 mm 보다 얇은 곳 {thin_core:.2f} mm² (톱니 끝은 얇아요: 피니언 톱니와 같은 굵기)"))
    tipt = K.CM.tip_thickness(ZP, M, ra=RA)
    rows.append(K.row("피니언 굴대가 한 몸(꼬치 구멍 없음) · 톱니 뿌리 둘레 살 · 톱니 끝 두께 0.8 mm 이상", RF - PIN_D / 2 >= 1.5 and tipt >= 0.8,
                      f"톱니 뿌리 반지름 {RF:.2f} mm 에서 굴대 반지름 {PIN_D / 2:g} mm 를 빼면 살이 {RF - PIN_D / 2:.2f} mm (속이 꽉 찬 한 덩어리), 톱니 끝 반지름 {RA:.2f}(톱니 높이를 {TIP_F} mm 줄임), 톱니 끝 두께 {tipt:.2f} mm"))
    # 뒤 굴대와 안내 홈
    cover_r = max(Point(*C_at(L_C * i / 1500)).buffer(PIN_D / 2, 24).difference(groove_plan()).area for i in range(0, 1500, 7))
    base_floor = Z_GRV0
    groove_wall = min(K.min_wall(base_plan().difference(groove_plan())), base_floor)
    rows.append(K.row("뒤 굴대가 바닥 원판의 안내 홈 안에서 길 내내 끼어 있음(피니언이 기울지 않게 앞뒤 두 곳을 받침)",
                      cover_r < 1e-6 and Z_PL0 - REAR_Z0 >= 0.8 and REAR_Z0 - Z_GRV0 >= 0.3 and base_floor >= 2.0 and groove_wall >= 2.0 and 0.15 <= SLOT_HW - PIN_D / 2 <= 0.3,
                      f"뒤 굴대 지름 {PIN_D:g}, 홈 폭 {2 * SLOT_HW:.1f}(한쪽 여유 {SLOT_HW - PIN_D / 2:.1f}), 굴대가 홈 속에 {Z_PL0 - REAR_Z0:.1f} mm 들어가고 홈 바닥과 {REAR_Z0 - Z_GRV0:.1f} mm 떨어짐. "
                      f"홈 아래 바닥 {base_floor:.1f} mm, 홈 옆 살 {groove_wall:.1f} mm. 앞 굴대(세로 홈, 뒤판 앞 {BAR_Z0:g}~{BAR_Z1:g} mm)와 {BAR_Z0 + BAR_T / 2 - (REAR_Z0 + Z_PL0) / 2:.0f} mm 떨어진 두 곳에서 받쳐요"))
    # 굴대가 홈 속에서 놀아도(한쪽 0.2 mm 옆·위·아래) 톱니가 안 걸림
    wob_ov, wob_g = 0.0, 9e9
    for i in range(0, 1500, 6):
        sv = L_C * (i + 0.37) / 1500
        for k in range(8):
            a_ = math.radians(45 * k)
            pg = affinity.translate(pinion_rel(sv), (SLOT_HW - PIN_D / 2) * math.cos(a_), (SLOT_HW - PIN_D / 2) * math.sin(a_))
            wob_ov = max(wob_ov, pg.intersection(tp).area)
            wob_g = min(wob_g, pg.distance(plate_plan()))
    rows.append(K.row("굴대가 홈에서 한쪽 0.2 mm 놀아도(8방향) 톱니가 띠·둘레 판에 안 걸림", wob_ov < 1e-4 and wob_g >= 0.05,
                      f"피니언을 0.2 mm 옮겨 보아도 겹친 넓이 최대 {wob_ov:.5f} mm², 둘레 판 벽까지 가장 가까운 거리 {wob_g:.2f} mm"))
    neck_gap = 9e9
    for i in range(600):
        sv = L_C * (i + 0.37) / 600
        neck_gap = min(neck_gap, Point(*C_at(sv)).buffer(NECK_R, 48).distance(tp))
    rows.append(K.row("목(피니언 톱니 바로 앞의 굵은 부분)이 휠 톱니에 안 닿음", neck_gap >= 0.3, f"가장 가까운 거리 {neck_gap:.2f} mm (목 반지름 {NECK_R}, 톱니 뿌리 반지름 {RF:.3f})"))
    key_pass = 2 * KEY_F < 2 * SLOT_HW - 0.5 and PIN_D < 2 * SLOT_HW
    neck_stop = 2 * NECK_R > 2 * SLOT_HW + 2
    rows.append(K.row("굴대·두 면 깎은 끝이 세로 홈을 지나가고, 목은 못 지나감(피니언이 앞으로 안 빠짐)", key_pass and neck_stop,
                      f"굴대 지름 {PIN_D:g}, 깎은 끝 폭 {2 * KEY_F:g} 은 세로 홈 폭 {2 * SLOT_HW:.1f} 보다 좁고, 세로 홈은 목 지름 {2 * NECK_R:g} 보다 좁아요"))
    hub_wall = ARM_W / 2 - (KEY_F + KEY_FIT / 2)
    end_wall = PAD_R - K.FIT_D / 2
    rows.append(K.row("살 두께: 날개 가운데 구멍 둘레·손잡이 꼬치 구멍 둘레", hub_wall >= 2.0 and end_wall >= 2.0 and len(K.D.polys(arm_plan())) == 1,
                      f"가운데 {hub_wall:.2f} mm(평평한 면 쪽), 끝 {end_wall:.2f} mm"))
    # 7 홈 막대
    bpl = bar_plan()
    w_bar = K.min_wall(bpl)
    slot_wall = STRIP_HW - SLOT_HW
    rows.append(K.row("살 두께: 홈 막대(구멍·홈 둘레)", w_bar >= 2.0 and slot_wall >= 2.0, f"{w_bar:.1f} mm, 세로 홈 옆 {slot_wall:.1f} mm"))
    sl = slot_shape()
    cover = [Point(0, YC - dist(L_C * i / 2000)).buffer(PIN_D / 2, 24).difference(sl).area for i in range(0, 2000, 10)]
    rows.append(K.row("세로 홈이 피니언 굴대 오르내림을 모두 덮음", max(cover) < 1e-6, f"굴대 중심은 높이 {YC - DMAX:.1f}~{YC - DMIN:.1f} mm 를 오가고, 홈은 높이 {sl.bounds[1]:.1f}~{sl.bounds[3]:.1f} mm 에 걸쳐 있어요(위아래 여유 0.5)"))
    # 8 겹침: 날개(홈 막대 앞)가 K8 꼬치 끝·바닥에 안 닿음
    reach = ARM_L + PAD_R
    k8_front = WHEEL_SK - 2 - BOARD_T
    k8_gap = (WC[1] - K.SKEWER_D / 2) - ((YC - DMIN) + reach)
    floor_gap = (YC - DMAX) - reach - K.BASE_TOP
    post_front = POST_SK - BOARD_T
    rows.append(K.row("날개가 한 바퀴 돌아도 K8 꼬치 끝·기둥 꼬치 끝·바닥판에 안 닿음(날개는 꼬치 끝들보다 앞)", floor_gap > 1 and post_front + 0.3 <= CR_Z0 and k8_front + 0.3 <= CR_Z0,
                      f"K8 꼬치 앞끝은 뒤판 앞 {k8_front:g} mm, 기둥 꼬치 앞끝은 {post_front:g} mm 로 모두 날개 뒷면(뒤판 앞 {CR_Z0:g} mm)보다 뒤에 있어요(앞에서 보면 겹쳐 보여도 앞뒤로 떨어져 있어요). 날개와 바닥은 {floor_gap:.1f} mm 떨어져요(날개가 도는 반지름 {reach:.1f})"))
    # 9 층 틈
    gaps = {"바닥 원판과 톱니 사이": G_Z0 - Z_PL0, "톱니 앞면과 휠 앞면 사이": Z_TOP - G_Z1, "목과 홈 막대 사이": BAR_Z0 - NECK_Z1,
            "홈 막대와 날개 사이": CR_Z0 - BAR_Z1, "휠 앞면과 멈춤 고리 사이": WRING[0] - Z_TOP, "멈춤 고리와 홈 막대 사이": BAR_Z0 - WRING[1]}
    mingap = min(gaps.values())
    rows.append(K.row("층 사이 틈 0.3 mm 이상(안 붙고 걸리지 않음)", mingap >= 0.3 - 1e-9, ", ".join(f"{k} {v:.1f} mm" for k, v in gaps.items())))
    # 10 꼬치
    lens_ok = all(s_["len"] % 5 == 0 for s_ in SKEWERS)
    rows.append(K.row("꼬치 길이(5 mm 단위)가 층 쌓기와 맞음", lens_ok and BAR_Z0 + 1 <= k8_front <= BAR_Z1 + 3 and BAR_Z0 + 0.5 <= post_front <= BAR_Z1,
                      f"K8 꼬치 앞끝은 뒤판 앞 {k8_front:g} mm(막대 {BAR_Z0:.1f}~{BAR_Z1:.1f} mm 안), 기둥 꼬치 앞끝은 {post_front:g} mm(기둥 속에서 막대 안으로 {post_front - BAR_Z0:.1f} mm), 손잡이 {HANDLE_LEN} mm"))
    rows.append(K.row("꼬치가 뒤판에서 앞으로 내민 길이 60 mm 이내", CR_Z0 + HANDLE_LEN <= 60, f"가장 먼 것은 손잡이 꼬치 앞끝으로 뒤판 앞 {CR_Z0 + HANDLE_LEN:.1f} mm"))
    rows.append(K.row("굴대와 세로 홈 사이 여유(한쪽)·날개 구멍 여유", 0.15 <= SLOT_HW - PIN_D / 2 <= 0.3 and 0.1 <= KEY_FIT <= 0.2,
                      f"세로 홈 {SLOT_HW - PIN_D / 2:.2f} mm (꼬치로 하면 한쪽 0.5 mm 헐겁게 놀아요), 날개 구멍 지름 여유 {KEY_FIT:.2f} mm"))
    rows.append(K.row("휠이 K8 꼬치 둘레를 돌고 앞뒤로 빠지지 않음(멈춤 고리)", Z_TOP + 0.3 <= WRING[0] + 1e-9 and WRING[1] + 0.3 <= BAR_Z0, f"휠 앞면은 뒤판 앞 {Z_TOP} mm, 멈춤 고리 {WRING[0]}~{WRING[1]} mm, 홈 막대 뒷면 {BAR_Z0} mm"))
    # 입체 겹침: 길 위 여러 곳 × 날개 두 방향(굴대 끝이 두 면 깎음이라 180° 돌려 끼워도 됨)
    import manifold3d as mf

    def bx3(x0, x1, y0, y1, z0, z1):
        return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))

    def skz(x, y, z0, z1):
        return K.prism(Point(x, y).buffer(K.SKEWER_D / 2, 32), z0, z1)
    stat = dict(뒤판=bx3(-115, 115, 3, 173, -BOARD_T, 0), 바닥판=bx3(-120, 120, 0, K.BASE_TOP, -48, 48),
                K8꼬치=skz(WC[0], WC[1], -BOARD_T - 2.0, WHEEL_SK - 2.0 - BOARD_T),
                기둥꼬치1=skz(POSTS[0][0], POSTS[0][1], -BOARD_T, POST_SK - BOARD_T), 기둥꼬치2=skz(POSTS[1][0], POSTS[1][1], -BOARD_T, POST_SK - BOARD_T))
    stat["휠고리"] = (K.prism(Point(*WC).buffer(K.RING_OD / 2, 48), WRING[0], WRING[1]) - K.prism(Point(*WC).buffer(K.RING_D / 2, 48), WRING[0] - 1, WRING[1] + 1))
    bar3 = K.prism(bar_plan(), BAR_Z0, BAR_Z1)
    for pp in POSTS:
        bar3 = bar3 + K.prism(post_ring(pp), 0.0, BAR_Z0 + 0.01)
    stat["홈막대"] = bar3
    wheel0, pin0, crank0 = wheel_solid(), pinion_solid(), crank_solid()
    worst3, where3, npose = 0.0, "", 0
    for i in range(12):
        sv = L_C * (i + 0.3) / 12
        ph_ = math.degrees(phi(sv))
        thw_ = ph_ + math.degrees(theta_rel(sv))
        pc_ = (WC[0], YC - dist(sv))
        dyn = dict(휠=wheel0.rotate((0, 0, ph_)).translate((WC[0], WC[1], 0.0)),
                   피니언=pin0.rotate((0, 0, thw_)).translate((pc_[0], pc_[1], REAR_Z0)))
        for off in (WING_OFF, WING_OFF + 180.0):
            hdx = pc_[0] + ARM_L * math.cos(math.radians(thw_ + off))
            hdy = pc_[1] + ARM_L * math.sin(math.radians(thw_ + off))
            d2 = dict(dyn)
            d2["날개"] = crank0.rotate((0, 0, thw_ + off)).translate((pc_[0], pc_[1], CR_Z0))
            d2["손잡이"] = skz(hdx, hdy, CR_Z0, CR_Z0 + HANDLE_LEN)
            names_ = list(d2) + list(stat)
            bbs = {k: (d2[k] if k in d2 else stat[k]).bounding_box() for k in names_}
            npose += 1
            for a_ in d2:
                for b_ in names_:
                    if a_ == b_ or (b_ in d2 and names_.index(b_) < names_.index(a_)):
                        continue
                    ba, bb_ = bbs[a_], bbs[b_]
                    if any(ba[j] >= bb_[j + 3] - 1e-9 or bb_[j] >= ba[j + 3] - 1e-9 for j in range(3)):
                        continue
                    ma_ = d2[a_]
                    mb_ = d2[b_] if b_ in d2 else stat[b_]
                    v_ = float(ma_.volume() - (ma_ - mb_).volume())
                    if v_ > worst3:
                        worst3, where3 = v_, f"{a_}와 {b_}, 길 위 {i + 1}번째 곳, 날개 {off:g}°"
    rows.append(K.row(f"부품 겹침 0 (길 위 12곳에서 날개 2방향씩 모두 {npose}가지 자세, 휠·피니언·날개·손잡이를 꼬치 끝·멈춤 고리·홈 막대·뒤판·바닥판과 견줌)", worst3 < 0.5,
                      f"가장 큰 겹침 {worst3:.3f} mm³ {where3}".rstrip()))
    # 휠이 뒤판 안에 들어가는지
    rows.append(K.row("휠이 뒤판 안(가로·세로)", WC[0] - R_W > K.BOARD_X[0] and WC[0] + R_W < K.BOARD_X[1] and WC[1] + R_W < K.BOARD_Y[1] and WC[1] - R_W > K.BASE_TOP, f"휠이 차지하는 높이 {WC[1] - R_W:.1f} ~ {WC[1] + R_W:.1f} mm, 가로는 뒤판 가운데에서 양쪽으로 {R_W:.1f} mm"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각. solid = 조립 좌표(x·y 뒤판, z 는 뒤판 앞면에서 앞) — 파일 머리의 층 표와 같은 좌표.
    이 파일 입체는 이미 조립 z 라 그대로 쓰고, 뽑는 자세 함수(피니언·막대·날개)는 제자리로 되돌려 씀."""
    s0 = s_mid(0) + SEG_LEN[0] * 0.2                # draw_steps 와 같은 자리: 바깥 팔, K3 구멍 조금 아래
    ph = math.degrees(phi(s0))
    thw = ph + math.degrees(theta_rel(s0))
    pc = (WC[0], YC - dist(s0))                     # 피니언 굴대 자리(휠을 ph 만큼 돌린 뒤 휠 바로 아래)
    hd = (pc[0] + ARM_L * math.cos(math.radians(thw + WING_OFF)),
          pc[1] + ARM_L * math.sin(math.radians(thw + WING_OFF)))   # 날개 끝 구멍 가운데(draw_steps 와 같은 자세)

    def sk(x, y, z0, z1):
        return K.prism(Point(x, y).buffer(K.SKEWER_D / 2, 32), z0, z1)

    def ring(x, y, z0, t):
        return (K.prism(Point(x, y).buffer(K.RING_OD / 2, 48), z0, z0 + t)
                - K.prism(Point(x, y).buffer(K.RING_D / 2, 48), z0 - 1.0, z0 + t + 1.0))

    wheel = wheel_solid().rotate((0, 0, ph)).translate((WC[0], WC[1], 0.0))
    bar = K.prism(bar_plan(), BAR_Z0, BAR_Z1)
    for p in POSTS:                                 # 기둥: 뒤판 앞면(0) ~ 막대 뒷면
        bar = bar + K.prism(post_ring(p), 0.0, BAR_Z0 + 0.01)

    return dict(
        turn=0,
        view=dict(az=-28, el=22, zoom=1.2),
        steps=[
            dict(text="무대는 세워서 써요. 뒤판이 앞을 보고 바닥판이 아래에 깔려 있어요. "
                      f"꼬치를 표대로 잘라요: {WHEEL_SK} mm 1개, {POST_SK} mm 2개, {HANDLE_LEN} mm 1개예요.", add=[]),
            dict(text=f"{WHEEL_SK} mm 꼬치를 뒤에서 K8 구멍에 꽂아요. 뒤끝이 2 mm 쯤 나오게 꾹 눌러요. "
                      "이 꼬치가 휠의 축이 돼요.",
                 add=[dict(kind="skewer", len=WHEEL_SK, at="K8",
                           solid=sk(WC[0], WC[1], -K.BOARD_T - 2.0, WHEEL_SK - 2.0 - K.BOARD_T))]),
            dict(text="맹글 휠을 K8 꼬치에 끼워요. 바닥 원판이 뒤판에 닿고 휠이 가볍게 도는지 봐요. "
                      "휠 앞면에서 살짝 띄워 멈춤 고리(2 mm 얇은 고리) 1개를 끼워 빠지지 않게 해요.",
                 add=[dict(kind="print", file="036-wheel.stl", solid=wheel),
                      dict(kind="ring", t=2, solid=ring(WC[0], WC[1], WRING[0], RING_T))]),
            dict(text=f"{POST_SK} mm 꼬치 2개를 H1, N1 구멍에 꽂아요. 뒤끝이 뒤판 뒷면과 같아지게 밀어 넣어요. "
                      "홈 막대 기둥이 쓸 자리예요.",
                 add=[dict(kind="skewer", len=POST_SK, at="H1",
                           solid=sk(POSTS[0][0], POSTS[0][1], -K.BOARD_T, POST_SK - K.BOARD_T)),
                      dict(kind="skewer", len=POST_SK, at="N1",
                           solid=sk(POSTS[1][0], POSTS[1][1], -K.BOARD_T, POST_SK - K.BOARD_T))]),
            dict(text="피니언(굴대와 한 몸)을 휠의 맨 아래쪽에 넣어요. "
                      "톱니 쪽이 뒤로 가게 하고, 뒤 굴대가 바닥 원판의 안내 홈에 들어가며 톱니 띠의 바깥쪽 톱니에 맞물리게 살짝 돌려 가며 끼워요.",
                 add=[dict(kind="print", file="036-pinion.stl",
                           solid=pinion_solid().rotate((0, 0, thw)).translate((pc[0], pc[1], REAR_Z0)))]),
            dict(text="홈 막대를 앞에서 씌워요. 피니언 굴대를 가운데 세로 홈에 넣고, "
                      "K8·H1·N1 꼬치를 구멍에 끼운 뒤 기둥이 뒤판에 닿게 밀어요.",
                 add=[dict(kind="print", file="036-slot-bar.stl", solid=bar)]),
            dict(text="손잡이 날개의 가운데 구멍을 피니언 굴대 끝의 평평한 면에 맞춰 꼭 끼워요. "
                      "굴대 끝이 날개 앞면과 같아질 때까지 밀어요.",
                 add=[dict(kind="print", file="036-crank.stl",
                           solid=crank_solid().rotate((0, 0, thw + WING_OFF)).translate((pc[0], pc[1], CR_Z0)))]),
            dict(text=f"{HANDLE_LEN} mm 꼬치를 날개 끝 구멍에 앞에서 꽂아 손잡이로 써요. 뒤끝이 날개 뒷면과 같아지게 밀어요.",
                 add=[dict(kind="skewer", len=HANDLE_LEN,
                           solid=sk(hd[0], hd[1], CR_Z0, CR_Z0 + HANDLE_LEN))]),
            dict(text="손잡이 꼬치를 잡고 피니언을 한 방향으로만 계속 돌려요. "
                      "휠이 어느 순간 방향을 바꿔 앞뒤로 왔다 갔다 해요.", add=[]),
        ])
