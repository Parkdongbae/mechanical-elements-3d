# 192 맹글 휠 1 (구멍판·출력만으로) — 피니언이 한 방향으로만 돌아도 휠이 앞뒤로 돌아요.
# 따라 만든 3D 모델: src/mm507/models/m192.ts, kit/k192.ts, kit/gear3.ts(mangleTrack). 설계표: docs/mm507-sheets/192.md
#
# 모델의 길(피니언 중심 경로) = 바깥 팔 R1 · 끝 반원 ρ · 안쪽 팔 R2 · 끝 반원, 이 줄 길이 = 120 피치, 피니언 10이.
# 모델은 모듈 0.022×50 = 1.1 mm 이지만, 그대로면 피니언 이뿌리 둘레 살이 1.3 mm 라 꼬치 구멍 둘레가 2 mm 가 안 돼요.
# 그래서 모듈을 1.3 으로 키우고 길 전체를 같은 비율(×1.18)로 키웠어요. 이 수(10이, 120피치)가 같으므로
# 휠이 왕복하는 각·피니언 바퀴 수 같은 움직임 숫자는 모델과 똑같아요(check 에서 모델 값과 맞대 봐요).
#
# 층(뒤판 앞면 = z 0, 앞으로 +): 휠 0~14(바닥판 3 + 안내 홈 층 4 + 이 층 7) · 피니언 이 7.5~13.5 · 손잡이 날개 15~20
#   · 고리 20.4~22.4 · 홈 막대 22.9~26.9.  피니언 꼬치는 뒤판에 꽂지 않고, 뒤끝이 휠 안내 홈(막힌 홈)에, 앞끝이 홈 막대의 세로 홈에 끼어 떠 있어요.
import math
from functools import lru_cache

import core as K
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
from shapely import affinity

NO = 192
NAME = "맹글 휠 1"
MODEL = "m192"

# ── 모델 값(×50 mm) ──
MODEL_M, MODEL_R1, MODEL_R2, NC, ZP = 0.022 * K.UNIT, 0.89 * K.UNIT, 0.57 * K.UNIT, 120, 10
MODEL_YC = 1.85 * K.UNIT           # 92.5
MODEL_RW = 1.15 * K.UNIT           # 57.5

# ── 치수 ──
M = 1.3                            # 모듈(모델 1.1 의 1.18 배)
SC = M / MODEL_M
RP = ZP * M / 2                    # 피니언 피치 반지름 6.5
RA = RP + M                        # 이끝 7.8
RF = RP - 1.25 * M                 # 이뿌리 4.875
R1, R2 = MODEL_R1 * SC, MODEL_R2 * SC   # 길: 바깥 팔 52.6, 안쪽 팔 33.7
RHO = (R1 - R2) / 2
RM = (R1 + R2) / 2
L_C = NC * math.pi * M             # 길 둘레 = 이 120개
A = (L_C - 2 * math.pi * RHO) / (2 * (R1 + R2))   # 팔 반각
CLR = 0.3                          # 휠 이를 깎을 때 피니언을 이만큼 키움(틈)
RIM = 3.0                          # 휠 테 살
GR = K.SKEWER_D / 2 + 0.5          # 안내 홈 반폭(꼬치 반지름 + 0.5)
SLOT_HW = K.SKEWER_D / 2 + 0.5                      # 홈 막대 세로 홈 반폭
SIDE = -1
STEP = 0.25

WC = K.hole("K8")                  # 휠 꼬치 자리 (0, 90)  (모델 중심 y 92.5 → 90)
YC = WC[1]
POST_NAMES = ("H1", "N1")          # 홈 막대 기둥 꼬치 자리
POSTS = [K.hole(n) for n in POST_NAMES]

# ── 층 두께·높이(뒤판 앞면 기준 z) ──
T_BASE, T_GRV, T_TEETH = 3.0, 4.0, 7.0
Z_GRV0 = T_BASE                    # 3   안내 홈 바닥
Z_GRV1 = T_BASE + T_GRV            # 7   이 층 바닥
Z_TOP = Z_GRV1 + T_TEETH           # 14  휠 앞면
G_Z0, G_Z1 = 7.5, 13.5             # 피니언 이
NECK_Z1 = 15.0
ARM_Z1 = 20.0                      # 손잡이 날개 15~20
RING_T = 2.0
PRING = (20.4, 22.4)               # 피니언 꼬치 고리
BAR_Z0 = 22.9
BAR_T = 4.0
BAR_Z1 = BAR_Z0 + BAR_T            # 26.7
WRING = (14.4, 16.4)               # 휠 꼬치 고리
BOARD_T = K.BOARD_T

# ── 손잡이 날개(두 끝에 손가락 받침) ──
ARM_L, PAD_R, ARM_W = 19.0, 7.5, 13.0
POCKET_R, POCKET_D = 4.0, 2.5
NECK_R = 6.5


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
    g = K.CM.involute_gear(ZP, M)
    return g.buffer(buf, 16) if buf else g


def pinion_rel(s, buf=0.0):
    """휠 좌표에서 본 피니언"""
    x, y = C_at(s)
    return affinity.translate(affinity.rotate(_pin(buf), math.degrees(theta_rel(s)), origin=(0, 0)), x, y)


@lru_cache(None)
def tooth_hole():
    n = int(L_C / STEP)
    sweep = unary_union([pinion_rel(L_C * i / n, CLR) for i in range(n)])
    inner = Polygon(path_pts()).buffer(0)
    return sweep.union(inner).buffer(0)      # 길 안쪽(두 팔 사이)은 모두 비워요 — 모델의 C자 홈과 같아요


R_W = max(math.hypot(*p) for p in path_pts()) + RA + CLR + RIM     # 휠 반지름


def disc():
    return Point(0, 0).buffer(R_W, 256)


@lru_cache(None)
def tooth_plan():
    return disc().difference(tooth_hole()).difference(K.turn_hole()).buffer(0)


@lru_cache(None)
def groove():
    return LineString(path_pts() + [path_pts()[0]]).buffer(GR, 32)


@lru_cache(None)
def groove_plan():
    return disc().difference(groove()).difference(K.turn_hole())


def base_plan():
    return disc().difference(K.turn_hole())


def wheel_solid():
    return K.layers([(base_plan(), 0, Z_GRV0), (groove_plan(), Z_GRV0, Z_GRV1), (tooth_plan(), Z_GRV1, Z_TOP)])


DS = [dist(L_C * i / 2000) for i in range(2000)]
DMIN, DMAX = min(DS), max(DS)


# ═════════════════ 피니언 + 손잡이 날개(한 몸) ═════════════════
def arm_plan():
    g = LineString([(-ARM_L, 0), (ARM_L, 0)]).buffer(ARM_W / 2, 48)
    g = unary_union([g, Point(-ARM_L, 0).buffer(PAD_R, 48), Point(ARM_L, 0).buffer(PAD_R, 48)])
    return g.difference(K.turn_hole())


def pockets():
    return unary_union([Point(-ARM_L, 0).buffer(POCKET_R, 48), Point(ARM_L, 0).buffer(POCKET_R, 48)])


def pinion_solid():
    """뽑는 자세: 날개 앞면이 바닥(z 0), 위로 목, 맨 위가 이(이 뒷면이 위). 지지대 없음"""
    arm_t = ARM_Z1 - NECK_Z1                       # 5
    neck_t = NECK_Z1 - G_Z1                        # 1.5
    gear_t = G_Z1 - G_Z0                           # 6
    bore = K.turn_hole()
    m = K.prism(arm_plan(), 0, arm_t) - K.prism(pockets(), -0.01, POCKET_D)
    m = m + K.prism(Point(0, 0).buffer(NECK_R, 64).difference(bore), arm_t, arm_t + neck_t)
    m = m + K.prism(_pin().difference(bore), arm_t + neck_t, arm_t + neck_t + gear_t)
    return m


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


def _centered(make):
    def f():
        m = make()
        return m
    return f


PARTS = [
    dict(file="192-wheel.stl", label="맹글 휠(바닥판 + 안내 홈 + C자 톱니 홈)", count=1, make=wheel_solid, pose="바닥판이 아래로 가게 놓고 뽑아요"),
    dict(file="192-pinion-crank.stl", label="피니언 + 손잡이 날개(한 몸)", count=1, make=pinion_solid, pose="손잡이 날개가 아래로, 이가 위로 가게 뽑아요"),
    dict(file="192-slot-bar.stl", label="세로 홈 막대(기둥 2개 달림)", count=1, make=bar_solid, pose="막대 앞면이 아래로, 기둥이 위로 서게 뽑아요"),
]

SKEWERS = [
    dict(len=35, count=1, use="휠 축 (뒷끝 뒤로 2 mm, 앞 고리 끼움)", at=["K8"]),
    dict(len=35, count=2, use="홈 막대 기둥 꼬치", at=list(POST_NAMES)),
    dict(len=25, count=1, use="피니언 꼬치(뒤판에 꽂지 않고 떠 있음)", at=[]),
]
RINGS = {2: 2, 4: 0}
BUY = []


# ═════════════════ 안내 글 ═════════════════
GUIDE = dict(
    principle="피니언(작은 톱니바퀴)은 손으로 한 방향으로만 계속 돌려요. 휠 안에는 C자 모양 홈이 있고, 홈 안쪽에 톱니가 나 있어요. "
              "피니언이 바깥 큰 호(둥근 톱니 줄)의 톱니를 물고 돌면 휠이 한쪽으로 돌아요. "
              "홈 끝의 반원을 돌아 가운데 섬(안쪽 톱니 줄)의 톱니를 물면 휠이 반대쪽으로 돌아요. "
              "그래서 피니언은 한 방향인데 휠은 앞뒤로 왔다 갔다 해요. "
              "피니언 꼬치는 휠 뒤쪽 안내 홈과 앞쪽 세로 홈, 두 곳에 끼어요. 그래서 휠이 돌 때 세로 홈을 따라 오르내려요.",
    steps=[
        "꼬치 35 mm 한 개를 뒤판 K8 구멍에 꽂아요. 뒤로 2 mm 나오게 꽂아요. "
        "맹글 휠(C자 홈이 있는 휠)을 바닥판이 뒤로 가게, C자 홈의 틈이 위쪽을 보게 끼워요. 가볍게 돌아야 해요. "
        "휠 앞면에서 0.5 mm 쯤 띄워 얇은 고리 1개를 꼬치에 끼워요. 휠이 빠지지 않아요.",
        "꼬치 35 mm 두 개를 뒤판 H1, N1 구멍에 끝까지 꽂아요. 홈 막대의 기둥이 끼는 자리예요.",
        "피니언 + 손잡이 날개의 가운데 구멍에 꼬치 25 mm 를 끼워요. 뒤쪽 끝이 4~5 mm 나오게 해요.",
        "피니언을 휠의 C자 톱니 홈 맨 아래(K3 구멍 조금 아래)에 넣어요. "
        "꼬치 뒤끝이 홈 바닥의 안내 홈(빨간 점선 길)에 닿게 해요. 톱니가 맞게 살짝 돌려 가며 끼워요.",
        "꼬치 앞쪽에서 날개 앞면에 0.5 mm 쯤 띄워 얇은 고리 1개를 끼워요. 꼬치가 앞으로 빠지지 않아요.",
        "홈 막대를 앞에서 씌워요. 피니언 꼬치 앞끝을 세로 홈에 먼저 넣어요. "
        "위의 둥근 구멍에는 K8 꼬치가, 기둥 두 구멍에는 H1·N1 꼬치가 들어가게 해요. 기둥이 뒤판에 닿을 때까지 밀어요.",
        "손잡이 날개의 오목한 받침을 손가락으로 밀어 피니언을 한 방향으로만 계속 돌려요. 휠이 앞뒤로 왔다 갔다 하는 걸 봐요.",
    ],
    ask=["피니언을 같은 빠르기로 돌려도 휠이 어떤 때는 빨리, 어떤 때는 천천히 돌아요. 피니언 꼬치가 세로 홈의 아래쪽에 있을 때와 위쪽에 있을 때 중 언제 더 빠를까요?",
         "휠의 방향이 바뀌는 곳은 피니언이 어디를 지나갈 때인가요? 안내 홈이 없으면 어떤 일이 생길지도 생각해 봐요."],
    simplify=[
        "톱니 수(피니언 10개, 길 120칸)는 모델과 같아요. 톱니 뿌리가 너무 얇아서 톱니를 조금 키웠어요. 그래서 휠이 모델보다 약 1.1배 커졌어요. "
        "휠이 도는 각도와 피니언이 도는 바퀴 수는 모델과 같아요.",
        "휠 중심은 모델보다 2.5 mm 아래, 가장 가까운 구멍 K8 에 맞췄어요.",
        "원래 그림에는 피니언과 피니언 안내가 없어요. 그래서 휠 앞면에 막힌 안내 홈(피니언 꼬치 뒤끝이 달리는 길)을 파고, 앞에 세로 홈 막대를 세웠어요.",
        "모델은 피니언 굴림대(작은 바퀴)가 홈 속에 있어요. 여기서는 피니언 꼬치 뒤끝이 홈 속에 있어요. 꼬치 앞끝은 세로 홈 막대의 홈에 끼어요. 피니언 꼬치는 뒤판에 꽂지 않고 떠 있어요.",
        "모델의 홈 막대는 바닥에 서 있어요. 여기서는 K8 꼬치와 H1·N1 꼬치를 기둥 삼아 뒤판에 걸었어요.",
        "손잡이는 원래 그림에 없어요. 피니언과 한 몸인 두 날개(양끝 손가락 받침)를 달았어요. 힘은 꼬치가 아니라 날개와 피니언을 통해 전해져요.",
    ],
    note="휠은 바닥판이 아래, 피니언 날개는 앞면이 아래, 홈 막대는 앞면이 아래로 놓고 뽑아요(지지대 없음). 톱니는 얇아서(두께 약 2 mm) 채움 15% 이상, 벽 3겹 이상을 권해요. "
         "꼬치가 5 mm 보다 굵거나 가늘면 시험 조각으로 구멍을 고른 뒤 다시 뽑아요.",
)


# ═════════════════ 그림 ═════════════════
def _lab(g, ph_deg, cx=WC[0], cy=WC[1]):
    return affinity.translate(affinity.rotate(g, ph_deg, origin=(0, 0)), cx, cy)


def _scene(f, s, title, ccw_wheel):
    ph = math.degrees(phi(s))
    d = dist(s)
    thw = ph + math.degrees(theta_rel(s))
    f.board(cols=("D", "R"), rows=(1, 15))
    f.printed(_lab(tooth_plan(), ph), 0.92)
    f.path(_lab(groove(), ph), "none", "#dc2626", 0.9, dash="3 2")
    arm = affinity.translate(affinity.rotate(arm_plan(), thw + 100, origin=(0, 0)), WC[0], YC - d)
    f.printed(arm, 0.35, "hp2", 1.0, "4 2")
    pin = affinity.translate(affinity.rotate(_pin(), thw, origin=(0, 0)), WC[0], YC - d)
    f.printed(pin.difference(K.turn_hole(WC[0], YC - d)), 1.0, "hp2", 1.6)
    f.printed(bar_plan(), 0.42)
    for p in [WC] + POSTS:
        f.skewer_end(p[0], p[1], dy=7.5)
    f.path(Point(WC[0], YC - d).buffer(K.SKEWER_D / 2, 32), "#c8a165", "#6b4f2a", 1.0)
    if ccw_wheel:
        f.arc_arrow(WC[0], YC, R_W + 5, 75, 125)
    else:
        f.arc_arrow(WC[0], YC, R_W + 5, 125, 75)
    X, _ = f.xy(0, 0)
    f.text(X, f.xy(0, 168)[1] - 26, title, "t", px=True)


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
    rect(0, Z_GRV0, -hw, hw)                                              # 휠 바닥판
    rect(Z_GRV0, Z_GRV1, GR, hw)                                          # 안내 홈 층(홈 둘레 벽)
    rect(Z_GRV0, Z_GRV1, -hw, -GR)
    e = RA + CLR + 1.0
    rect(Z_GRV1, Z_TOP, e, hw)                                            # 이 층(피니언 둘레는 비어 있음)
    rect(Z_GRV1, Z_TOP, -hw, -e)
    bore = K.TURN_D / 2
    for sg in (-1, 1):                                                    # 피니언 이 · 목 · 날개(구멍 둘레만)
        rect(G_Z0, G_Z1, min(sg * bore, sg * RA), max(sg * bore, sg * RA), 0.95)
        rect(G_Z1, NECK_Z1, min(sg * bore, sg * NECK_R), max(sg * bore, sg * NECK_R), 0.95)
        rect(NECK_Z1, ARM_Z1, min(sg * bore, sg * hw), max(sg * bore, sg * hw), 0.95)
        rect(PRING[0], PRING[1], min(sg * r, sg * 5.0), max(sg * r, sg * 5.0), 1.0, "#d9d9d9")
        rect(BAR_Z0, BAR_Z1, min(sg * SLOT_HW, sg * hw), max(sg * SLOT_HW, sg * hw), 0.5)
    f.path(box(Z_GRV0, -r, Z_GRV0 + 25, r), "#d9b47a", "#6b4f2a", 1.0)    # 피니언 꼬치(25 mm)
    return hw


HW_SIDE = 13.0


def draw():
    out = []
    # ───────── 조립 그림 ─────────
    f = K.Fig(900, 1100)
    f.text(20, 30, f"{NO} {NAME} — 앞에서 본 모습(구멍판)", "h", "start", px=True)
    s_out, s_in = s_mid(0) + SEG_LEN[0] * 0.2, s_mid(2) - SEG_LEN[2] * 0.2
    sc = 2.7
    oy = 92 + sc * 168
    f.at(235, oy, sc)
    _scene(f, s_out, "피니언이 바깥 큰 호의 이를 물 때: 휠이 시계 방향", False)
    f.at(665, oy, sc)
    _scene(f, s_in, "피니언이 가운데 섬의 이를 물 때: 휠이 반시계 방향", True)
    base = oy - sc * 12 + 30
    f.text(20, base, "주황 빗금 = 출력 부품. 휠(진하게) · 피니언(이 모양, 진하게) · 손잡이 날개(점선, 피니언 앞에 있어요) · 홈 막대(반투명, 맨 앞).", "s", "start", px=True)
    f.text(20, base + 18, "빨간 점선 = 휠 앞면 안내 홈, 갈색 원 = 꼬치 끝. 파란 글자 = 꽂는 구멍 이름: 휠 축 K8(35 mm), 홈 막대 기둥 H1·N1(35 mm 2개).", "s", "start", px=True)
    f.text(20, base + 36, "피니언 꼬치(25 mm)는 뒤판 구멍에 꽂지 않고, 뒤끝은 휠 안내 홈에, 앞끝은 홈 막대의 세로 홈에 끼어 떠 있어요.", "s", "start", px=True)
    # 옆모습
    top = base + 74
    f.text(20, top, "옆모습: 피니언 꼬치 자리를 세로로 자른 층 쌓기 (위가 위, 오른쪽이 앞, 숫자는 두께 mm)", "h", "start", px=True)
    sv = 14.0
    oy2 = top + 62 + sv * HW_SIDE
    ox = 20 + sv * BOARD_T + 10
    hw = _side_view(f, ox, oy2, sv)

    def zx(z):
        return ox + sv * z
    ytop = oy2 - sv * hw
    ybot = oy2 + sv * hw
    up1 = [(-3, "뒤판 6"), (1.5, "바닥판 3"), (10.5, "이 층 7"), (24.9, "홈 막대 4")]
    up2 = [(5, "안내 홈 층 4")]
    for z, nme in up1:
        f.text(zx(z), ytop - 8, nme, "s", px=True)
    for z, nme in up2:
        f.text(zx(z), ytop - 24, nme, "s", px=True)
        f.raw(f'<polyline points="{zx(z):.1f},{ytop - 20:.1f} {zx(z):.1f},{ytop - 2:.1f}" class="lead"/>')
    dn1 = [(10.5, "피니언 이 6"), (17.5, "날개 5"), (24.9, "")]
    for z, nme in dn1:
        if nme:
            f.text(zx(z), ybot + 16, nme, "s", px=True)
    f.text(zx(14.25), ybot + 32, "목 1.5", "s", px=True)
    f.raw(f'<polyline points="{zx(14.25):.1f},{ybot + 20:.1f} {zx(14.25):.1f},{oy2 + sv * 6.0:.1f}" class="lead"/>')
    f.text(zx(21.4), ybot + 16, "고리 2", "s", px=True)
    f.text(zx(3.4), oy2 + 5, "꼬치 25 mm", "s", "start", px=True, color="#6b4f2a")
    f.text(20, ybot + 56, "층 틈(mm): 홈 층 윗면 ↔ 이 0.5 / 이 앞면 ↔ 휠 앞면 0.5 / 날개 ↔ 휠 앞면 1.0 / 날개 ↔ 고리 0.4 / 고리 ↔ 홈 막대 0.5", "s", "start", px=True)
    f.text(20, ybot + 74, f"휠 가운데 꼬치(K8)는 이 자름면 밖이에요. 휠은 뒤판 앞면에 바로 닿아 돌고, 앞에 고리(z {WRING[0]}~{WRING[1]})가 있어 빠지지 않아요.", "s", "start", px=True)
    f.h = ybot + 96
    out.append(f.save(f"{NO}-assembly.svg", f"{NO} {NAME} 조립 그림"))

    # ───────── 부품 그림 ─────────
    f = K.Fig(900, 690)
    f.text(20, 30, f"{NO} {NAME} — 뽑을 부품 3개와 꼬치 자르기 표", "h", "start", px=True)
    s1 = 1.4
    f.at(190, 195, s1)
    f.printed(tooth_plan())
    f.path(groove(), "none", "#dc2626", 0.9, dash="3 2")
    f.dimension(-R_W, -R_W - 8, R_W, -R_W - 8, f"지름 {2 * R_W:.1f}", (0, 14))
    f.text(190, 62, "① 맹글 휠 1개 (바닥판이 아래)", "t", px=True)
    pb = C_at(s_mid(0))
    f.label(pb[0] * 0.75, pb[1] * 0.75, R_W + 4, -R_W * 0.55, "안내 홈(빨간 점선)", "start")
    f.label(0, 0, -R_W + 10, R_W + 10, f"꼬치 구멍 Ø{K.TURN_D:g}", "start")
    f.text(190, 195 + s1 * R_W + 36, f"두께 {Z_TOP:.0f} = 바닥판 {T_BASE:.0f} + 안내 홈 층 {T_GRV:.0f} + 이 층 {T_TEETH:.0f}", "s", px=True)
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
    # 피니언 + 날개
    s2 = 4.4
    f.at(235, 510, s2)
    f.printed(arm_plan())
    f.path(pockets(), "#ffffff", "#92400e", 1.0)
    f.printed(_pin().difference(K.turn_hole()), 0.95, "hp2", 1.6)
    f.text(235, 415, "② 피니언 + 손잡이 날개 1개 (한 몸)", "t", px=True)
    f.dimension(-ARM_L - PAD_R, -16, ARM_L + PAD_R, -16, f"{2 * (ARM_L + PAD_R):.0f}", (0, 14))
    f.label(ARM_L, 0, ARM_L + 3, 11.5, f"손가락 받침 Ø{2 * POCKET_R:.0f}", "start")
    f.label(0, RA, -ARM_L - 3, 11.5, f"이 {ZP}개, 모듈 {M}", "end")
    f.text(235, 510 + s2 * 24, f"날개 앞면이 아래, 이가 위. 두께: 날개 {ARM_Z1 - NECK_Z1:.0f} + 목 {NECK_Z1 - G_Z1:.1f} + 이 {G_Z1 - G_Z0:.0f}", "s", px=True)
    # 표
    x0, y0 = 470, 430
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 28 + 36 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm × {sk['count']}개" + (f"  → {', '.join(sk['at'])}" if sk["at"] else "  (구멍에 안 꽂음)"), "t", "start", px=True)
        f.text(x0 + 8, yy + 17, sk["use"], "s", "start", px=True)
    yy = y0 + 28 + 36 * len(SKEWERS) + 6
    f.text(x0, yy, f"멈춤 고리(공용) 얇은 것 2 mm: {RINGS[2]}개(휠 꼬치 앞, 피니언 꼬치 앞)", "t", "start", px=True)
    f.text(x0, yy + 22, f"두꺼운 것(4 mm) {RINGS[4]}개. 더 살 것: 없음(고무줄·끈 안 써요).", "t", "start", px=True)
    f.text(x0, yy + 44, f"모두 256 mm 출력판 안에 들어가요(휠 지름 {2 * R_W:.0f} mm).", "s", "start", px=True)
    out.append(f.save(f"{NO}-parts.svg", f"{NO} {NAME} 부품 그림"))
    out.append(draw_steps())
    return out


def draw_steps():
    """조립 단계 그림: 앞에서 본 모습, 단계마다 새로 끼우는 부품만 빗금"""
    s0 = s_mid(0) + SEG_LEN[0] * 0.2
    ph = math.degrees(phi(s0))
    thw = ph + math.degrees(theta_rel(s0))
    pc = (WC[0], YC - dist(s0))                         # 피니언 꼬치 자리(뒤판 구멍 위가 아님, 떠 있음)
    wheel = _lab(tooth_plan(), ph)
    arm = affinity.translate(affinity.rotate(arm_plan(), thw + 100, origin=(0, 0)), pc[0], pc[1])
    pin = affinity.translate(affinity.rotate(_pin(), thw, origin=(0, 0)), pc[0], pc[1]).difference(K.turn_hole(*pc))
    pk = Point(*pc).buffer(K.SKEWER_D / 2 + 0.4, 24)
    pring = Point(*pc).buffer(5.0, 48).difference(pk)
    wring = Point(*WC).buffer(5.0, 48).difference(Point(*WC).buffer(K.SKEWER_D / 2 + 0.4, 24))
    pinion_g = [arm, pin, pk]
    bar = bar_plan()
    wr_stack = [("뒤판", BOARD_T, "board"), ("휠 14", Z_TOP, "new"), ("", WRING[0] - Z_TOP, "gap"), ("고리2", RING_T, "ring")]
    pc_stack = [("뒤판", BOARD_T, "board"), ("바닥 3", T_BASE, "old"), ("안내 홈 4", T_GRV, "gap"), ("", G_Z0 - Z_GRV1, "gap"),
                ("이 6", G_Z1 - G_Z0, "old"), ("", NECK_Z1 - G_Z1, "old"), ("날개 5", ARM_Z1 - NECK_Z1, "old")]
    steps = [
        dict(cap="K8 구멍에 꼬치 35 mm 를 꽂고, 맹글 휠을 바닥판이 뒤로 가게 끼워요. 앞에서 얇은 고리 1개를 끼워요.",
             new=[wheel, wring], sk=["K8"], stack=wr_stack),
        dict(cap="H1, N1 구멍에 꼬치 35 mm 두 개를 끝까지 꽂아요. 홈 막대 기둥이 낄 자리예요.",
             old=[wheel, wring], sk=list(POST_NAMES), sk_old=["K8"],
             stack=[("뒤판", BOARD_T, "board"), ("앞으로 29", 29, "gap")]),
        dict(cap="피니언 + 손잡이 날개 가운데 구멍에 꼬치 25 mm 를 끼워요. 뒤끝이 4~5 mm 나오게 해요.",
             new=pinion_g, sk_old=["K8"] + list(POST_NAMES),
             stack=[("뒤끝 7.5", G_Z0, "gap"), ("이 6", G_Z1 - G_Z0, "new"), ("", NECK_Z1 - G_Z1, "new"), ("날개 5", ARM_Z1 - NECK_Z1, "new")]),
        dict(cap="피니언을 휠 C자 톱니 홈 맨 아래(K3 조금 아래)에 넣어요. 꼬치 뒤끝이 빨간 안내 홈에 닿게 해요.",
             new=[pin, arm], old=[wheel, wring, pk], sk_old=["K8"] + list(POST_NAMES), stack=pc_stack),
        dict(cap="피니언 꼬치 앞에서 날개에 0.4 mm 띄워 얇은 고리 1개를 끼워요. 꼬치가 앞으로 안 빠져요.",
             new=[pring], old=[wheel, wring, arm, pin, pk], sk_old=["K8"] + list(POST_NAMES),
             stack=pc_stack[:-1] + [("", ARM_Z1 - NECK_Z1, "old"), ("", PRING[0] - ARM_Z1, "gap"), ("고리2", RING_T, "ring")]),
        dict(cap="홈 막대를 앞에서 씌워요. 피니언 꼬치 끝은 세로 홈에, K8 꼬치와 H1·N1 꼬치는 구멍에 넣어요.",
             new=[bar], old=[wheel, wring, arm, pin, pk, pring], sk_old=["K8"] + list(POST_NAMES),
             stack=[("뒤판", BOARD_T, "board"), ("기둥 22.9", BAR_Z0, "new"), ("막대 4", BAR_T, "new")]),
        dict(cap="날개의 오목한 받침을 손가락으로 밀어 피니언을 한 방향으로 계속 돌려요. 휠이 앞뒤로 돌아요.",
             old=[wheel, wring, arm, pin, pk, pring, bar], sk_old=["K8"] + list(POST_NAMES),
             spin=[(pc[0], pc[1], 12, 20, 150), (WC[0], WC[1], R_W + 5, 70, 125), (WC[0], WC[1], R_W + 5, 125, 70)]),
    ]
    return K.step_sheet(f"{NO}-steps.svg", f"{NO} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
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
    # 2 맞물림: 한 바퀴 내내 겹침 없음
    tp = tooth_plan().intersection(Point(0, 0).buffer(DMAX + RA + 3, 128))
    n = 1500
    ov, gmin = 0.0, 9e9
    for i in range(n):
        s = L_C * (i + 0.41) / n
        pg = pinion_rel(s)
        ov = max(ov, pg.intersection(tp).area)
        gmin = min(gmin, pg.distance(tp))
    rows.append(K.row("한 바퀴(1500 자세) 피니언 ↔ 휠 이 겹침 없음(바깥 줄·끝 반원·섬)", ov < 1e-4, f"겹친 넓이 최대 {ov:.5f} mm², 가장 가까운 거리 {gmin:.2f} mm"))
    ng = len(K.D.polys(groove_plan()))
    nt = len(K.D.polys(tooth_plan()))
    rows.append(K.row("휠 이 층이 한 덩어리(섬이 틈 다리로 테에 이어짐, 떨어진 조각 없음)", nt == 1, f"이 층 {nt}덩어리"))
    rows.append(K.row("안내 홈 층: 홈 안쪽 띠는 바닥판 위에 붙어 있음(홈이 막힌 홈이라서)", ng == 2 and Z_GRV0 > 0, f"{ng}덩어리 = 바깥 + 홈 안쪽 띠, 홈 바닥은 바닥판 {Z_GRV0:.0f} mm"))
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
    rows.append(K.row("피니언은 길 내내 한 방향으로만 돎", mono, "피니언 절대 각이 한쪽으로만 바뀜" if mono else "되돌아가는 곳 있음"))

    def ratio(k):
        s0 = s_mid(k)
        a = min(tb, key=lambda r: abs(r[0] - s0))
        b = min(tb, key=lambda r: abs(r[0] - s0 - 2.0))
        return (b[1] - a[1]) / (b[2] - a[2])
    r_out, r_in = ratio(0), ratio(2)
    rows.append(K.row("바깥 호와 섬에서 휠 방향이 반대", r_out * r_in < 0, f"휠/피니언 빠르기 바깥 {r_out:+.3f}, 섬 {r_in:+.3f}"))
    # 5 모델과 같은 움직임 숫자
    sw = max(r[1] for r in tb) - min(r[1] for r in tb)
    turns = abs(tb[-1][2] - tb[0][2]) / 360
    msw, mturns = _model_kin()
    rows.append(K.row("휠 왕복 각이 3D 모델과 같음", abs(sw - msw) < 0.05, f"{sw:.1f}° (모델 {msw:.1f}°)"))
    rows.append(K.row("한 주기 피니언 바퀴 수가 설계표(약 12)·모델과 같음", abs(turns - mturns) < 0.01 and abs(turns - 12) < 0.01, f"{turns:.2f} 바퀴 (모델 {mturns:.2f})"))
    rows.append(K.row("길 둘레 = 이 120개 × π × 모듈", abs(L_C - NC * math.pi * M) < 1e-6, f"{L_C:.1f} mm, 중심 거리 {DMIN:.1f}~{DMAX:.1f} mm(모델×{SC:.2f}: {MODEL_R2 * SC:.1f}~{MODEL_R1 * SC:.1f})"))
    rows.append(K.row("배율이 모델과 같은 비율(길·반지름 비)", abs(R1 / R2 - MODEL_R1 / MODEL_R2) < 1e-9 and abs(A - (NC * math.pi * MODEL_M - 2 * math.pi * (MODEL_R1 - MODEL_R2) / 2) / (2 * (MODEL_R1 + MODEL_R2))) < 1e-9, f"팔 반각 {math.degrees(A):.1f}°, 휠 반지름 {R_W:.1f} (모델 {MODEL_RW:.1f}, ×{R_W / MODEL_RW:.2f})"))
    # 6 안내 홈
    gv = groove()
    hole_ok = gv.difference(tooth_hole()).area < 1e-6
    rows.append(K.row("안내 홈이 이 층의 C자 홈 안에 들어감(이 층이 홈 위를 덮지 않음)", hole_ok, f"홈 폭 {2 * GR:.1f} mm, 꼬치 여유 한쪽 {GR - K.SKEWER_D / 2:.1f} mm"))
    w_groove_wall = K.min_wall(groove_plan())
    rows.append(K.row("살 두께: 안내 홈 층 구멍 둘레", w_groove_wall >= 2.0, f"{w_groove_wall:.1f} mm(홈 둘레 안쪽 섬)"))
    rim_w = R_W - max(math.hypot(*c) for g in K.D.polys(tooth_hole()) for c in g.exterior.coords)
    rows.append(K.row("살 두께: 휠 테(바깥 이 끝 ~ 가장자리)", rim_w >= 2.0, f"{rim_w:.2f} mm"))
    c0 = K.D.polys(tooth_plan())
    # 휠 가운데 구멍과 이 홈 사이
    wall_hub = min((Polygon(r).exterior.distance(K.turn_hole().exterior) for g in c0 for r in g.interiors if not Polygon(r).contains(Point(0, 0)) and Polygon(r).distance(Point(0, 0)) < 40), default=99.0)
    rows.append(K.row("살 두께: 가운데 꼬치 구멍 ~ 섬 이", wall_hub >= 2.0, f"{wall_hub:.1f} mm"))
    # 7 피니언 살
    w_pin = RF - K.TURN_D / 2
    tipt = K.CM.tip_thickness(ZP, M)
    rows.append(K.row("살 두께: 피니언 이뿌리 ~ 꼬치 구멍", w_pin >= 2.0, f"{w_pin:.2f} mm (이끝 두께 {tipt:.2f} mm, 이 두께(피치) {math.pi * M / 2:.2f} mm)"))
    pad_wall = PAD_R - POCKET_R
    rows.append(K.row("살 두께: 날개 손가락 받침 둘레·바닥", pad_wall >= 2.0 and (ARM_Z1 - NECK_Z1 - POCKET_D) >= 2.0, f"둘레 {pad_wall:.1f} mm, 바닥 {ARM_Z1 - NECK_Z1 - POCKET_D:.1f} mm"))
    rows.append(K.row("피니언 목이 날개 위에 서고 이가 목보다 1.3 mm 만 튀어나옴(받침 없이 뽑힘)", NECK_R <= ARM_W / 2 + 1e-9 and RA - NECK_R <= 1.5, f"목 반지름 {NECK_R}, 날개 반폭 {ARM_W / 2}, 이끝 {RA}"))
    # 8 홈 막대
    bp = bar_plan()
    w_bar = K.min_wall(bp)
    slot_wall = STRIP_HW - SLOT_HW
    rows.append(K.row("살 두께: 홈 막대(구멍·홈 둘레)", w_bar >= 2.0 and slot_wall >= 2.0, f"{w_bar:.1f} mm, 세로 홈 옆 {slot_wall:.1f} mm"))
    sl = slot_shape()
    cover = [Point(0, YC - dist(L_C * i / 2000)).buffer(K.SKEWER_D / 2, 24).difference(sl).area for i in range(0, 2000, 10)]
    rows.append(K.row("세로 홈이 피니언 꼬치 오르내림을 모두 덮음", max(cover) < 1e-6, f"꼬치 중심 y {YC - DMAX:.1f}~{YC - DMIN:.1f}, 홈 y {sl.bounds[1]:.1f}~{sl.bounds[3]:.1f}(여유 0.5)"))
    # 9 겹침: 날개가 기둥·바닥·휠 꼬치 고리에 안 닿음
    reach = ARM_L + PAD_R
    post_gap = min(min(math.hypot(p[0], p[1] - (YC - dd)) for p in POSTS) - POST_R - reach for dd in K.np.linspace(DMIN, DMAX, 60))
    floor_gap = (YC - DMAX) - reach - K.BASE_TOP
    ring_gap = (WC[1] - 5.0) - ((YC - DMIN) + reach)
    rows.append(K.row("날개 한 바퀴가 기둥·바닥·휠 꼬치 고리에 안 닿음", post_gap > 1 and floor_gap > 1 and ring_gap > 1, f"기둥과 {post_gap:.1f}, 바닥과 {floor_gap:.1f}, 고리와 {ring_gap:.1f} mm (날개 반지름 {reach:.1f})"))
    # 10 층 틈
    gaps = dict(홈층위_이=G_Z0 - Z_GRV1, 이앞_휠앞=Z_TOP - G_Z1, 날개_휠앞=NECK_Z1 - Z_TOP, 날개_고리=PRING[0] - ARM_Z1, 고리_막대=BAR_Z0 - PRING[1], 휠고리_휠앞=WRING[0] - Z_TOP)
    mingap = min(gaps.values())
    rows.append(K.row("층 사이 틈 0.3 mm 이상(안 붙고 걸리지 않음)", mingap >= 0.3 - 1e-9, ", ".join(f"{k} {v:.1f}" for k, v in gaps.items()) + " mm"))
    # 11 꼬치
    lens_ok = all(s["len"] % 5 == 0 for s in SKEWERS)
    wz_need = BOARD_T + 2 + BAR_Z1
    pz_need = BAR_Z1 - Z_GRV0
    rows.append(K.row("꼬치 길이(5 mm 단위)가 층 쌓기와 맞음", lens_ok and wz_need <= 35 + 1e-6 and pz_need <= 25 + 1e-6 and pz_need >= 22, f"뒤판 꼬치 필요 {wz_need:.1f} ≤ 35, 피니언 꼬치 필요 {pz_need:.1f} ≤ 25"))
    rows.append(K.row("꼬치가 뒤판에서 앞으로 내민 길이 60 mm 이내", 35 - BOARD_T - 2 <= 60, f"{35 - BOARD_T - 2} mm(피니언 꼬치는 뒤판에 안 꽂음, 앞끝 z {Z_GRV0 + 25:.0f})"))
    pz = K.TURN_D / 2 - K.SKEWER_D / 2
    rows.append(K.row("꼬치 ↔ 구멍·홈 여유(한쪽)", pz >= 0.2 - 1e-9 and GR - K.SKEWER_D / 2 >= 0.3 and SLOT_HW - K.SKEWER_D / 2 >= 0.3, f"피니언 구멍 {pz:.2f}, 안내 홈 {GR - K.SKEWER_D / 2:.1f}, 세로 홈 {SLOT_HW - K.SKEWER_D / 2:.1f} mm (꼬치 Ø{K.SKEWER_D:g})"))
    rows.append(K.row("휠이 K8 꼬치 둘레를 돌고 앞뒤로 빠지지 않음(고리)", Z_TOP + 0.3 <= WRING[0] + 1e-9 and WRING[1] <= NECK_Z1 + 1.5, f"휠 앞면 z {Z_TOP}, 고리 z {WRING[0]}~{WRING[1]}"))
    # 휠이 뒤판 안에 들어가는지
    rows.append(K.row("휠이 뒤판 안(가로·세로)", WC[0] - R_W > K.BOARD_X[0] and WC[0] + R_W < K.BOARD_X[1] and WC[1] + R_W < K.BOARD_Y[1] and WC[1] - R_W > K.BASE_TOP, f"휠 y {WC[1] - R_W:.1f} ~ {WC[1] + R_W:.1f}, x ±{R_W:.1f}"))
    return rows
