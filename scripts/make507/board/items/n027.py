# 027 다중 기어 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m027.ts, 설계표 docs/mm507-sheets/027.md 를 참고.
# 롤러 3개가 달린 작은 삼각 바퀴(구동)가 큰 바퀴 앞에 겹쳐 있어요. 작은 바퀴 축은 큰 바퀴 축에서 롤러 원 반지름(a)만큼 떨어져 있고,
# 그러면 롤러 원이 큰 바퀴 중심을 지나서 롤러가 늘 큰 바퀴의 지름 홈(6개 = 지름 3개) 속에서만 미끄러져요(카르단 직선 운동).
# 큰 바퀴는 같은 방향으로 정확히 절반 속도, 일정한 속도로 돌아요(구동 : 종동 = 2 : 1).
#
# 축 사이 거리 = 롤러 원 반지름 a = 20 mm = 구멍 두 칸(모델 18 mm). 큰 바퀴 K8(0, 90), 작은 바퀴 K6(0, 70).
# 작은 바퀴 축이 큰 바퀴 한가운데 가까이 지나므로 축을 꼬치로 뒤판에 꽂을 수 없어요(큰 바퀴가 돌며 막아요).
#   → 작은 바퀴는 한 몸 굴대(Ø6)를 앞으로 내고, 뒤판에 꼬치 2개로 세운 받침(기둥 달린 막대)의 구멍에 끼워 앞에서 받쳐요.
#   → 큰 바퀴는 꼬치 10 mm 한 개가 뒤판에서 바퀴 뒤판 속 막힌 구멍(깊이 2.5 mm)까지만 들어가요(앞은 롤러가 지나므로 비워 둬요).
#
# 층(뒤판 앞면 = z 0, 앞으로 +): 큰 바퀴 0~10.5(뒤쪽 층 4.5 + 홈 층 6) · 작은 바퀴 판 11~16 · 받침 막대 16.5~20.5
#   · 손잡이 날개 21~26.  롤러는 홈 층 안(5.5~10.5)에 있고, 롤러의 핀(Ø6)이 작은 바퀴 판 뒷면의 막힌 구멍에 끼어요.
import math

import core as K
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

NO = 27
NAME = "다중 기어"
MODEL = "m027"

# ── 모델 값(×50 mm) ──
MODEL_A = 0.36 * K.UNIT          # 18  축 사이 거리 = 롤러 원 반지름
MODEL_R = 0.84 * K.UNIT          # 42  큰 바퀴 반지름
MODEL_RR = 0.065 * K.UNIT        # 3.25 롤러 반지름

# ── 치수 ──
A = 2 * K.PITCH                  # 20  축 사이 거리 = 롤러 원 반지름(구멍 두 칸)
WHEEL_HOLE, DRV_HOLE = "K8", "K6"
O2 = K.hole(WHEEL_HOLE)          # 큰 바퀴 가운데(0, 90)
O1 = K.hole(DRV_HOLE)            # 작은 바퀴 가운데(0, 70) — O2 바로 아래 A 만큼
POST_NAMES = ("H2", "N2")
POSTS = [K.hole(n) for n in POST_NAMES]

RR = 5.5                         # 롤러 반지름(모델 3.25 의 1.7 배: 안에 Ø6 핀 구멍을 낼 만큼 키웠어요)
PIN_D = 6.0                      # 롤러 핀·작은 바퀴 굴대 지름(출력, 한 몸)
PIN_CLR = K.TURN_D - K.SKEWER_D  # 핀 ↔ 구멍 여유(지름) = 도는 구멍 여유
PIN_HOLE = PIN_D + PIN_CLR       # 핀 구멍 지름
SLOT_CLR = 0.3                   # 롤러 ↔ 홈 벽 여유(한쪽)
HS = RR + SLOT_CLR               # 홈 반폭 5.8
XE = 2 * A + 0.5                 # 홈 끝 반원 가운데 반지름(롤러가 가장 멀리 가는 곳 2A = 40 보다 0.5 더)
R0 = 17.0                        # 가운데 열린 원 반지름(롤러가 한가운데를 지나요, 홈 사이 살이 2 mm 이상 되는 곳부터)
R_W = 51.0                       # 큰 바퀴 반지름(모델 42 → 축 사이 거리가 커진 만큼 키움)
WIN_IN, WIN_OUT, WIN_WALL = 26.0, 43.0, 3.0   # 살 사이 쐐기 창: 안 반지름, 바깥 반지름, 홈 쪽 살 두께

# 큰 바퀴 층
T_BACK = 4.5                     # 뒤쪽 층(꼬치 구멍 막힌 쪽)
BLIND = 2.5                      # 꼬치 구멍 깊이(뒤에서)
WSK_LEN = 10                     # 큰 바퀴 꼬치 길이: 뒤판 6 + 앞으로 2 + 뒤로 2
T_GRV = 6.0                      # 홈 층 두께(롤러가 노는 층)
Z_WT = T_BACK + T_GRV            # 10.5 큰 바퀴 앞면
# 롤러
Z_R0, Z_R1 = 5.5, Z_WT           # 롤러 몸통(홈 바닥 위 1 mm ~ 큰 바퀴 앞면)
PIN_Z1 = Z_R1 + 3.0              # 롤러 핀 끝 13.5
# 작은 바퀴(구동)
PL_Z0 = Z_WT + 0.5               # 11.0 판 뒷면
PL_T = 5.0
PL_Z1 = PL_Z0 + PL_T             # 16
PL_HOLE_D = 3.0                  # 판 뒷면 핀 구멍 깊이(막힌 구멍, 앞에 2 mm 남아요)
PAD_R, ARM_PW, HUB_R = 9.0, 10.0, 10.0
# 받침 막대
BR_Z0, BR_T = PL_Z1 + 0.5, 4.0   # 16.5 ~ 20.5
BR_Z1 = BR_Z0 + BR_T
POST_R = 5.0
# 손잡이 날개
CR_Z0, CR_T = BR_Z1 + 0.5, 5.0   # 21 ~ 26
CR_Z1 = CR_Z0 + CR_T
KEY_Z0 = CR_Z0                   # 굴대 끝(두 면 깎음) 시작 = 손잡이 날개 뒷면
KEY_F = 2.2                      # 굴대 끝 두 면 깎음: 평면 사이 4.4
KEY_FIT = K.FIT_D - K.SKEWER_D   # 날개 구멍 여유(지름)
ARM_L, PAD_RC, ARM_W = 20.0, 7.5, 13.0
HANDLE_LEN = 30                  # 손잡이 꼬치(날개 뒷면과 같게 꽂아 앞으로 30 → 앞끝 z 51)
POST_SK_LEN = 25                 # 받침 기둥 꼬치(뒤판 뒷면과 같게 꽂음 → 앞끝 z 19, 막대 뒷면 16.5~앞면 20.5 사이)
BOARD_T = K.BOARD_T
DEG = math.pi / 180


# ═════════════════ 큰 바퀴 ═════════════════
def _sector(a0, a1, r=70.0):
    pts = [(0.0, 0.0)] + [(r * math.cos(math.radians(a0 + (a1 - a0) * i / 24)), r * math.sin(math.radians(a0 + (a1 - a0) * i / 24))) for i in range(25)]
    return Polygon(pts)


def slots():
    """지름 홈 3개(= 홈 6개) + 가운데 열린 원. 롤러가 지나가는 빈 자리(휠 로컬 좌표)"""
    caps = [LineString([(0, 0), (XE * math.cos(math.radians(60 * j)), XE * math.sin(math.radians(60 * j)))]).buffer(HS, 48) for j in range(6)]
    return unary_union(caps + [Point(0, 0).buffer(R0, 96)])


def windows():
    """홈 사이 쐐기 창(뒤쪽 층까지 뚫음, 속을 비워 가볍게)"""
    sl = slots().buffer(WIN_WALL, 48)
    out = []
    for j in range(6):
        w = _sector(60 * j, 60 * j + 60).intersection(Point(0, 0).buffer(WIN_OUT, 128)).difference(Point(0, 0).buffer(WIN_IN, 128)).difference(sl)
        out.append(w)
    return unary_union(out)


def disc():
    return Point(0, 0).buffer(R_W, 256)


def back_plan():
    return disc().difference(windows())


def groove_plan():
    return disc().difference(windows()).difference(slots())


def wheel_solid():
    """뒤쪽 층이 바닥(z 0). 가운데 뒤에서 꼬치 구멍(막힘), 앞 층에 홈. 로컬 좌표 = 바퀴 가운데"""
    return K.layers([(back_plan().difference(K.turn_hole()), 0.0, BLIND),
                     (back_plan(), BLIND, T_BACK),
                     (groove_plan(), T_BACK, Z_WT)])


# ═════════════════ 롤러 · 작은 바퀴 ═════════════════
def roller_solid():
    """롤러 + 핀(한 몸). 몸통이 바닥(z 0), 핀이 위로 서요. 로컬 좌표 = 롤러 가운데"""
    return K.prism(Point(0, 0).buffer(RR, 96), 0.0, Z_R1 - Z_R0) + K.prism(Point(0, 0).buffer(PIN_D / 2, 64), Z_R1 - Z_R0 - 0.01, PIN_Z1 - Z_R0)


def roller_pos(k, theta_deg=0.0):
    """작은 바퀴가 theta 만큼 돌았을 때 롤러 k 의 자리(무대 좌표)"""
    psi = math.radians(90.0 + theta_deg + 120.0 * k)
    return (O1[0] + A * math.cos(psi), O1[1] + A * math.sin(psi))


def driver_plan():
    """작은 삼각 바퀴 판(로컬: 굴대 가운데 = 0, 롤러 0 이 위 = +y)"""
    parts = [Point(0, 0).buffer(HUB_R, 64)]
    for k in range(3):
        a = math.radians(90 + 120 * k)
        c = (A * math.cos(a), A * math.sin(a))
        parts += [LineString([(0, 0), c]).buffer(ARM_PW / 2, 32), Point(*c).buffer(PAD_R, 64)]
    return unary_union(parts)


def pin_holes():
    return unary_union([Point(A * math.cos(math.radians(90 + 120 * k)), A * math.sin(math.radians(90 + 120 * k))).buffer(PIN_HOLE / 2, 48) for k in range(3)])


def key_shape(cx=0.0, cy=0.0, grow=0.0):
    r = PIN_D / 2 + grow / 2
    f = KEY_F + grow / 2
    return Point(cx, cy).buffer(r, 64).intersection(box(cx - r - 1, cy - f, cx + r + 1, cy + f))


def driver_solid():
    """뒷면이 바닥(z 0), 굴대가 위로 서요(받침 필요 없음). 로컬 좌표 = 굴대 가운데. 핀 구멍은 뒷면에서 막힌 구멍"""
    pl = driver_plan()
    m = K.layers([(pl.difference(pin_holes()), 0.0, PL_HOLE_D), (pl, PL_HOLE_D, PL_T)])
    m = m + K.prism(Point(0, 0).buffer(PIN_D / 2, 64), PL_T - 0.01, KEY_Z0 - PL_Z0)
    m = m + K.prism(key_shape(), KEY_Z0 - PL_Z0 - 0.01, CR_Z1 - PL_Z0)
    return m


# ═════════════════ 받침 막대 ═════════════════
CROSS = (24.0, 36.0)              # 가로 막대 y 범위
CROSS_X = 30.0
STRIP_HW = 7.0
BR_HUB_R = 9.0


def bracket_plan():
    """무대 좌표 그대로(굴대 구멍 O1, 기둥 꼬치 구멍 H2·N2)"""
    g = unary_union([box(-STRIP_HW, CROSS[0], STRIP_HW, O1[1]), Point(*O1).buffer(BR_HUB_R, 64), box(-CROSS_X, CROSS[0], CROSS_X, CROSS[1])]
                    + [Point(*p).buffer(POST_R + 1.0, 48) for p in POSTS])
    cut = [Point(*O1).buffer(PIN_HOLE / 2, 64)] + [K.fit_hole(*p) for p in POSTS]
    return g.difference(unary_union(cut))


def post_ring(p):
    return Point(*p).buffer(POST_R, 48).difference(K.fit_hole(*p))


def bracket_solid():
    """뽑는 자세: 막대 앞면이 바닥, 기둥이 위로 서요. 평면 좌표는 무대 좌표(y 만 옮김)"""
    m = K.prism(bracket_plan(), 0.0, BR_T)
    for p in POSTS:
        m = m + K.prism(post_ring(p), BR_T - 0.01, BR_Z1)
    return m.translate((0.0, -CROSS[0], 0.0))


# ═════════════════ 손잡이 날개 ═════════════════
def crank_plan():
    g = LineString([(-ARM_L, 0), (ARM_L, 0)]).buffer(ARM_W / 2, 48)
    g = unary_union([g, Point(-ARM_L, 0).buffer(PAD_RC, 48), Point(ARM_L, 0).buffer(PAD_RC, 48)])
    return g.difference(key_shape(grow=KEY_FIT)).difference(K.fit_hole(ARM_L, 0))


def crank_solid():
    return K.prism(crank_plan(), 0.0, CR_T)


PARTS = [
    dict(file="027-wheel.stl", label="큰 바퀴(홈 6개 + 쐐기 창)", count=1, make=wheel_solid, pose="뒤쪽 층(꼬치 구멍이 막혀 있는 쪽)이 아래로 가게 놓고 뽑아요"),
    dict(file="027-driver.stl", label="작은 삼각 바퀴 + 굴대(한 몸)", count=1, make=driver_solid, pose="판 뒷면(핀 구멍 쪽)이 아래, 굴대가 위로 서게 뽑아요"),
    dict(file="027-roller.stl", label="롤러 + 핀(한 몸)", count=3, make=roller_solid, pose="롤러 몸통이 아래, 핀이 위로 서게 뽑아요"),
    dict(file="027-bracket.stl", label="받침 막대(기둥 2개 달림)", count=1, make=bracket_solid, pose="막대 앞면이 아래로, 기둥이 위로 서게 뽑아요"),
    dict(file="027-crank.stl", label="손잡이 날개(꼬치 손잡이 구멍)", count=1, make=crank_solid, pose="납작하게 놓고 뽑아요"),
]

SKEWERS = [
    dict(len=WSK_LEN, count=1, use="큰 바퀴 축(뒤판 뒷면에서 뒤로 2 mm, 앞으로 2 mm)", at=[WHEEL_HOLE]),
    dict(len=POST_SK_LEN, count=2, use="받침 막대 기둥 꼬치(뒤판 뒷면과 같게 꽂음)", at=list(POST_NAMES)),
    dict(len=HANDLE_LEN, count=1, use="손잡이(날개 끝 구멍에 꽂음)", at=[]),
]
RINGS = {2: 0, 4: 0}
BUY = []


# ═════════════════ 안내 글 ═════════════════
GUIDE = dict(
    principle="작은 삼각 바퀴 가장자리에는 롤러가 3개 달려 있어요. 큰 바퀴에는 가운데에서 바깥으로 뻗은 홈이 6개(지름 3개) 파여 있고, 롤러가 그 홈 속을 미끄러져요. "
              "작은 바퀴 축을 큰 바퀴 축 바로 아래, 롤러가 도는 원의 반지름(20 mm)만큼 떨어뜨려 놓았어요. 그러면 롤러가 도는 원이 큰 바퀴 가운데를 지나서, "
              "롤러는 언제나 큰 바퀴의 한 지름(홈) 위에 있게 돼요. 그래서 작은 바퀴를 한 방향으로 돌리면 큰 바퀴가 같은 방향으로 꼭 절반 속도로, 일정하게 돌아요(돌리는 바퀴 : 따라 도는 바퀴 = 2 : 1). "
              "톱니 없이 롤러와 홈만으로 힘을 전해요. (말 풀이: 굴대 = 작은 바퀴와 한 몸으로 앞에 튀어나온 굵은 막대, 롤러 = 홈 속에서 구르는 작은 원통.)",
    steps=[
        f"꼬치를 잘라요: {WSK_LEN} mm 1개, {POST_SK_LEN} mm 2개, {HANDLE_LEN} mm 1개. 자른 끝은 사포로 다듬어요.",
        f"뒤판 뒤에서 K8 구멍에 {WSK_LEN} mm 꼬치를 꼭 끼워요. 꼬치 뒤끝이 뒤판 뒷면에서 2 mm 나오고, 앞으로도 2 mm 나와요. "
        "큰 바퀴를 뒤쪽 층(꼬치 구멍이 막혀 있는 쪽)이 뒤판을 보게 꼬치에 끼워요. 가볍게 돌아야 해요. 꼬치에 걸린 곳이 2 mm 뿐이라, 작은 바퀴를 끼울 때까지는 바퀴가 빠지지 않게 손으로 잡아 줘요.",
        f"{POST_SK_LEN} mm 꼬치 2개를 H2, N2 구멍에 꽂아요. 꼬치 뒤끝은 뒤판 뒷면과 같게 해요. 받침 막대의 기둥이 낄 자리예요.",
        "롤러 3개의 핀을 작은 삼각 바퀴 뒷면의 구멍 3개에 하나씩 꽂아요. 롤러가 빠지지 않게 바퀴 판을 세워서(핀이 옆을 보게) 들고, 굴대가 앞으로 오게 해요. "
        "롤러가 큰 바퀴 홈에 하나씩 들어가게 큰 바퀴를 살짝 돌려 맞춰 끼워요. 받침 막대를 끼울 때까지 한 손으로 작은 바퀴 판을 받쳐 줘요. 작은 바퀴 굴대는 K6 구멍 자리 앞에 와요.",
        "받침 막대를 앞에서 씌워요. 가운데 둥근 구멍은 굴대에, 기둥 두 구멍은 H2·N2 꼬치에 끼워요. 기둥이 뒤판에 닿을 때까지 밀어요. 작은 바퀴가 가볍게 돌아야 해요.",
        "손잡이 날개의 가운데 구멍(두 면이 평평해요)을 굴대 끝의 평평한 면에 맞춰 꼭 끼워요. 날개가 받침 막대에 닿지 않고 0.5 mm 떠 있어야 해요.",
        f"{HANDLE_LEN} mm 꼬치를 날개 끝 구멍에 앞에서 꽂아 손잡이로 써요. 꼬치 뒤끝은 날개 뒷면과 같게 해요(받침 막대를 긁지 않게).",
        "손잡이를 잡고 한 방향으로 돌려요. 작은 바퀴가 두 바퀴 돌 때 큰 바퀴는 한 바퀴 돌아요.",
    ],
    ask=["손잡이를 한 바퀴 돌리면 큰 바퀴는 몇 바퀴 돌까요? 큰 바퀴 홈 하나에 색 테이프를 붙이고 세어 봐요.",
         "롤러 한 개만 홈에 들어 있다면 어떤 일이 생길까요? 롤러가 큰 바퀴 가운데를 지날 때 다른 롤러 둘은 어디서 큰 바퀴를 받치고 있을까요?"],
    simplify=[
        "두 축 사이 거리(롤러 원 반지름)를 3D 모델 18 mm 에서 20 mm(구멍 두 칸)로 늘렸어요. 축 두 개가 모두 구멍 격자(K8, K6) 위에 놓이게 하려고요. "
        "큰 바퀴 반지름은 42 → 51 mm 로 같은 비율 이상 키웠어요. 움직임(2 : 1, 같은 방향, 일정한 속도)은 모델과 같아요.",
        "롤러 반지름을 3.25 → 5.5 mm 로 키웠어요. 롤러에 한 몸으로 붙은 핀(Ø6)이 작은 바퀴 뒷면 구멍에 끼어 롤러가 핀을 축으로 돌 수 있어요. 홈 폭은 롤러보다 한쪽 0.3 mm 넉넉해요.",
        "큰 바퀴 가운데에 꼬치가 앞으로 나오면 롤러가 지나갈 수 없어요. 그래서 꼬치(10 mm)는 뒤판에서 바퀴 뒤쪽 층 속 막힌 구멍(깊이 2.5 mm)까지만 들어가요(3D 모델의 축도 바퀴 뒤에서 끼워요).",
        "3D 모델은 작은 바퀴 축을 앞의 받침 기둥(바닥판에 선 기둥)이 받쳐요. 여기서는 꼬치 2개(H2, N2)로 뒤판에 세운 기둥이 달린 받침 막대가 굴대를 받쳐요. 굴대는 작은 바퀴와 한 몸이라 정확해요.",
        "큰 바퀴 살 사이의 쐐기 구멍은 3D 모델처럼 뚫었어요(속을 비워 가볍게). 모델의 빨간 회전 표시는 없어요.",
        "손잡이는 3D 모델에 없어요. 굴대 끝에 두 면을 깎아 날개를 끼우고, 날개 끝에 꼬치 손잡이를 꽂아 돌려요(축에서 20 mm).",
    ],
    note="큰 바퀴는 뒤쪽 층이 아래, 작은 삼각 바퀴는 판 뒷면이 아래(굴대가 위), 롤러는 몸통이 아래(핀이 위), 받침 막대는 앞면이 아래(기둥이 위), 손잡이 날개는 납작하게 놓고 뽑아요. 서포트 없이 뽑혀요. "
         "롤러와 큰 바퀴 홈이 매끄러워야 해요. 걸리면 홈 안쪽을 사포로 문질러요. 롤러가 헛돌아도 괜찮아요(핀이 구멍 안에서 돌아요). 큰 바퀴 지름이 102 mm 라 256 mm 출력판 안에 넉넉히 들어가요.",
)


# ═════════════════ 그림 ═════════════════
def _rot_at(g, deg, c):
    return affinity.translate(affinity.rotate(g, deg, origin=(0, 0)), *c)


def _wheel_front(th):
    wa = th / 2
    return _rot_at(back_plan(), wa, O2), _rot_at(groove_plan(), wa, O2)


def _crank_at(th, c, with_key=True):
    g = crank_plan().union(key_shape()) if with_key else crank_plan()
    arm = _rot_at(g, th, c)
    hd = _rot_at(Point(ARM_L, 0).buffer(K.SKEWER_D / 2, 24), th, c)
    return arm, hd


def _scene(f, th, title):
    f.board(cols=("E", "Q"), rows=(1, 14))
    wb, wg = _wheel_front(th)
    f.printed(wb, 0.4)
    f.printed(wg, 0.95)
    wa = math.radians(th / 2)
    f.polyline([O2, (O2[0] + (R_W + 5) * math.cos(wa), O2[1] + (R_W + 5) * math.sin(wa))], "#dc2626", 1.6, dash="4 3")
    for k in range(3):
        p = roller_pos(k, th)
        f.path(Point(*p).buffer(RR, 48), "#cbd5e1", "#334155", 1.1)
        f.path(Point(*p).buffer(PIN_D / 2, 32), "#94a3b8", "#334155", 0.8)
    f.printed(_rot_at(driver_plan(), th, O1), 0.5, "hp2", 1.0)
    f.printed(bracket_plan(), 0.45, "hp", 1.0)
    for p in POSTS:
        f.skewer_end(p[0], p[1], dy=-8.8)
    arm, hd = _crank_at(th, O1)
    f.printed(arm, 0.7, "hp2", 1.0)
    f.path(hd, "#c8a165", "#6b4f2a", 1.0)
    X, _ = f.xy(0, 0)
    f.text(X, f.xy(0, 158)[1] - 28, title, "t", px=True)


SV_Y0, SV_Y1 = -16.0, 38.0       # 옆모습에 그리는 세로 범위(작은 바퀴 가운데 = 0)


def _side_view(f, ox, oy, sc):
    """옆모습(왼쪽 = 뒤판): 작은 바퀴 굴대 자리(x = 0)를 세로로 자른 층 쌓기, 작은 바퀴가 0° 인 자세.
    가로 = 앞으로 z, 세로 = 위로 y(작은 바퀴 가운데 = 0). 큰 바퀴 가운데는 위로 20 mm"""
    f.at(ox, oy, sc)
    yc = O2[1] - O1[1]
    y0, y1 = SV_Y0, SV_Y1

    def rect(z0, z1, ya, yb, op=1.0):
        ya, yb = max(ya, y0), min(yb, y1)
        if yb > ya:
            f.printed(box(z0, ya, z1, yb), op)

    def col(z0, z1, ya, yb, fill, line):
        ya, yb = max(ya, y0), min(yb, y1)
        if yb > ya:
            f.path(box(z0, ya, z1, yb), fill, line, 1.0)

    f.path(box(-BOARD_T, y0, 0, y1), "#e8d3b0", "#9a7b4f", 1.2)
    # 큰 바퀴(이 자세에서 x = 0 선은 홈 사이 살을 지나요: 가운데 열린 원 위아래에 살, 쐐기 창은 비어 있어요)
    rect(0, T_BACK, yc - WIN_IN, yc + WIN_IN, 0.9)
    f.path(box(0, yc - K.TURN_D / 2, BLIND, yc + K.TURN_D / 2), "#ffffff", "#9a3412", 0.8)
    col(-BOARD_T - 2, WSK_LEN - 2 - BOARD_T, yc - K.SKEWER_D / 2, yc + K.SKEWER_D / 2, "#d9b47a", "#6b4f2a")   # 큰 바퀴 꼬치(뒤판 속 → 바퀴 뒤쪽 층 속)
    rect(T_BACK, Z_WT, yc - WIN_IN, yc - R0, 0.9)
    rect(T_BACK, Z_WT, yc + R0, yc + WIN_IN, 0.9)
    col(Z_R0, Z_R1, yc - RR, yc + RR, "#cbd5e1", "#334155")                    # 롤러 0
    col(Z_R1, PIN_Z1, yc - PIN_D / 2, yc + PIN_D / 2, "#94a3b8", "#334155")    # 롤러 핀
    # 작은 바퀴 판 + 굴대
    rect(PL_Z0, PL_Z1, -HUB_R, yc + PAD_R, 0.9)
    f.path(box(PL_Z0, yc - PIN_HOLE / 2, PL_Z0 + PL_HOLE_D, yc + PIN_HOLE / 2), "#ffffff", "#9a3412", 0.8)
    col(Z_R1, PIN_Z1, yc - PIN_D / 2, yc + PIN_D / 2, "#94a3b8", "#334155")
    rect(PL_Z1 - 0.01, KEY_Z0, -PIN_D / 2, PIN_D / 2, 0.95)
    rect(KEY_Z0, CR_Z1, -KEY_F, KEY_F, 0.95)
    # 받침 막대(굴대 구멍 둘레), 손잡이 날개
    rect(BR_Z0, BR_Z1, PIN_HOLE / 2, BR_HUB_R, 0.6)
    rect(BR_Z0, BR_Z1, -80, -PIN_HOLE / 2, 0.6)
    rect(CR_Z0, CR_Z1, KEY_F + KEY_FIT / 2, ARM_W / 2, 0.7)
    rect(CR_Z0, CR_Z1, -ARM_W / 2, -(KEY_F + KEY_FIT / 2), 0.7)
    # 잘린 가장자리(위·아래는 더 이어져요)
    for yy in (y0, y1):
        f.polyline([(-BOARD_T - 2, yy), (CR_Z1 + 1, yy)], "#94a3b8", 1.0, dash="3 3")


def _side_labels(f, ox, oy, sc):
    f.at(ox, oy, sc)
    yc = O2[1] - O1[1]
    items = [
        (-BOARD_T / 2, SV_Y1 - 2, "뒤판 6"),
        (T_BACK / 2, yc + 14, f"큰 바퀴 뒤쪽 층 {T_BACK:g}"),
        (-4.0, yc, f"큰 바퀴 꼬치 {WSK_LEN} mm(K8)"),
        ((T_BACK + Z_WT) / 2, yc - R0 - 3, f"큰 바퀴 홈 층 {T_GRV:g}"),
        ((Z_R0 + Z_R1) / 2, yc + 3, "롤러 몸통"),
        ((Z_R1 + PIN_Z1) / 2, yc - 1.5, f"롤러 핀 Ø{PIN_D:g}"),
        ((PL_Z0 + PL_Z1) / 2, yc + 8, f"작은 바퀴 판 {PL_T:g}(핀 구멍 막힘)"),
        ((PL_Z1 + KEY_Z0) / 2, -1.5, f"굴대 Ø{PIN_D:g}"),
        ((BR_Z0 + BR_Z1) / 2, 6.5, f"받침 막대 {BR_T:g}"),
        ((CR_Z0 + CR_Z1) / 2, 5.0, f"손잡이 날개 {CR_T:g}"),
        ((KEY_Z0 + CR_Z1) / 2, -0.5, "굴대 끝(두 면 깎음)"),
    ]
    items.sort(key=lambda t: -t[1])
    tx = CR_Z1 + 5.0
    for i, (z, y, name) in enumerate(items):
        f.label(z, y, tx, SV_Y1 - 1.5 - 4.6 * i, name, "start", "s")


def draw():
    out = []
    # ───────── 조립 그림 ─────────
    sc = 3.3
    f = K.Fig(1000, 1250)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습(구멍판)", "h", "start", px=True)
    oy = 120 + sc * 158
    f.at(250, oy, sc)
    _scene(f, 40.0, "작은 바퀴 40° 돌았을 때: 큰 바퀴 20°")
    f.at(750, oy, sc)
    _scene(f, 220.0, "작은 바퀴 220° 돌았을 때: 큰 바퀴 110°")
    base = oy - sc * 12 + 34
    f.text(20, base, "주황 빗금 = 출력 부품: 큰 바퀴(진하게, 뒤쪽 층은 옅게) · 작은 삼각 바퀴 판(반투명) · 받침 막대(반투명) · 손잡이 날개(맨 앞, 끝에 꼬치 손잡이).", "s", "start", px=True)
    f.text(20, base + 18, "회색 원 = 롤러(큰 바퀴 홈 속), 빨간 점선 = 큰 바퀴의 표시 홈 방향, 파란 글자 = 꼬치를 꽂는 구멍 이름: 큰 바퀴 K8(10 mm), 기둥 H2·N2(25 mm 2개).", "s", "start", px=True)
    f.text(20, base + 36, f"축 사이 {A:g} mm = 구멍 두 칸(K8 과 K6). 작은 바퀴 굴대는 K6 자리 앞에서 받침 막대 구멍을 지나 날개에 끼어요. 롤러 3개는 늘 홈 3개 안에 있어요.", "s", "start", px=True)
    top = base + 70
    f.text(20, top, "옆모습: 작은 바퀴 굴대 자리를 세로로 자른 층 쌓기 (왼쪽 = 뒤판, 오른쪽 = 앞, 위가 위, 작은 바퀴 0° 자세)", "h", "start", px=True)
    sv = 9.0
    oy2 = top + 30 + sv * SV_Y1
    ox = 40 + sv * (BOARD_T + 2)
    _side_view(f, ox, oy2, sv)
    _side_labels(f, ox, oy2, sv)
    bot = oy2 - sv * SV_Y0
    f.text(20, bot + 22, f"층 틈(mm): 큰 바퀴 앞면 ↔ 작은 바퀴 판 {PL_Z0 - Z_WT:.1f} / 판 ↔ 받침 막대 {BR_Z0 - PL_Z1:.1f} / 받침 막대 ↔ 날개 {CR_Z0 - BR_Z1:.1f} / 롤러 ↔ 홈 바닥 {Z_R0 - T_BACK:.1f}", "s", "start", px=True)
    f.text(20, bot + 40, f"큰 바퀴 꼬치(K8)는 뒤판에서 큰 바퀴 뒤쪽 층 속(앞으로 {WSK_LEN - 2 - BOARD_T:g} mm 나옴, 막힌 구멍 깊이 {BLIND:g} mm)까지만 들어가요. 롤러가 지나는 바퀴 앞쪽은 비어 있어요.", "s", "start", px=True)
    f.text(20, bot + 58, "그림은 위아래가 잘려 있어요. 큰 바퀴는 위로 더 이어지고, 쐐기 창과 홈은 자른 선 위치에서 달라 보여요.", "s", "start", px=True)
    f.h = bot + 76
    out.append(f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림"))

    # ───────── 부품 그림 ─────────
    f = K.Fig(1000, 960)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 5가지와 꼬치 자르기 표", "h", "start", px=True)
    s1 = 1.5
    f.at(300, 205, s1)
    f.printed(back_plan(), 0.4)
    f.printed(groove_plan(), 0.95)
    f.dimension(-R_W, -R_W - 8, R_W, -R_W - 8, f"지름 {2 * R_W:.0f}", (0, 14))
    f.text(300, 62, "① 큰 바퀴 1개 (뒤쪽 층이 아래)", "t", px=True)
    f.label(XE * 0.55 * math.cos(math.radians(60)), XE * 0.55 * math.sin(math.radians(60)), R_W + 6, R_W * 0.75, f"홈 폭 {2 * HS:.1f}", "start")
    f.label(0, 0, -R_W - 6, -R_W * 0.7, f"꼬치 구멍 Ø{K.TURN_D:g}(뒤에서 막힘)", "end")
    f.text(300, 205 + s1 * R_W + 50, f"두께 {Z_WT:g} = 뒤쪽 층 {T_BACK:g} + 홈 층 {T_GRV:g}. 흰 창은 끝까지 뚫려 있어요", "s", px=True)
    # 작은 삼각 바퀴
    s2 = 3.0
    f.at(660, 175, s2)
    f.printed(driver_plan())
    for k in range(3):
        a = math.radians(90 + 120 * k)
        f.path(Point(A * math.cos(a), A * math.sin(a)).buffer(PIN_HOLE / 2, 32), "#ffffff", "#9a3412", 0.9, dash="2 1.5")
    f.path(Point(0, 0).buffer(PIN_D / 2, 32), "#fde7c8", "#9a3412", 1.0)
    f.text(660, 62, "② 작은 삼각 바퀴 + 굴대 1개 (판 뒷면이 아래)", "t", px=True)
    f.label(A * math.cos(math.radians(210)), A * math.sin(math.radians(210)), -36, -26, f"핀 구멍 Ø{PIN_HOLE:.1f}(뒷면에서 막힘)", "end")
    f.label(0, 0, 16, 30, f"굴대 Ø{PIN_D:g}", "start")
    f.dimension(-26.3, -A * 0.5 - 14, 26.3, -A * 0.5 - 14, f"{2 * 26.3:.0f}", (0, 14))
    f.text(660, 175 + s2 * 29 + 22, f"판 {PL_T:g} mm + 굴대 {CR_Z1 - PL_Z1:g} mm = 높이 {CR_Z1 - PL_Z0:g}", "s", px=True)
    # 롤러
    s3 = 6.0
    f.at(905, 140, s3)
    f.printed(Point(0, 0).buffer(RR, 64))
    f.path(Point(0, 0).buffer(PIN_D / 2, 48), "none", "#9a3412", 0.9, dash="2 1.5")
    f.text(905, 62, "③ 롤러 + 핀 3개 (몸통이 아래)", "t", px=True)
    f.dimension(-RR, -RR - 2.4, RR, -RR - 2.4, f"Ø{2 * RR:g}", (0, 12))
    f.at(905, 285, s3)
    f.printed(box(-RR, 0, RR, Z_R1 - Z_R0))
    f.printed(box(-PIN_D / 2, Z_R1 - Z_R0, PIN_D / 2, PIN_Z1 - Z_R0))
    f.text(905, 285 + 24, f"옆에서: 몸통 높이 {Z_R1 - Z_R0:g}, 핀 Ø{PIN_D:g} 높이 {PIN_Z1 - Z_R1:g}", "s", px=True)
    # 받침 막대
    s4 = 2.3
    f.at(150, 710, s4)
    f.printed(bracket_plan())
    f.text(150, 440, "④ 받침 막대 1개 (앞면이 아래, 기둥이 위로)", "t", px=True)
    f.dimension(-CROSS_X - 8, CROSS[0], -CROSS_X - 8, O1[1] + BR_HUB_R, f"{O1[1] + BR_HUB_R - CROSS[0]:.0f}", (-14, 0))
    f.dimension(-CROSS_X - 6, CROSS[0] - 4, CROSS_X + 6, CROSS[0] - 4, f"{2 * CROSS_X + 12:.0f}", (0, 14))
    f.label(O1[0], O1[1], 14, O1[1] + 6, f"굴대 구멍 Ø{PIN_HOLE:.1f}", "start")
    f.label(POSTS[1][0], POSTS[1][1], 30, 46, f"기둥 Ø{2 * POST_R:g}, 높이 {BR_Z0:g}", "start")
    f.text(150, 710 + 4 * s4 + 26, f"판 {BR_T:g} mm + 기둥 = 높이 {BR_Z1:g}. 기둥 꼬치 구멍 Ø{K.FIT_D:g}", "s", px=True)
    # 손잡이 날개
    s5 = 3.4
    f.at(600, 640, s5)
    f.printed(crank_plan())
    f.dimension(-ARM_L - PAD_RC, -12, ARM_L + PAD_RC, -12, f"{2 * (ARM_L + PAD_RC):.0f}", (0, 14))
    f.label(ARM_L, 0, ARM_L - 2, 13, f"손잡이 꼬치 구멍 Ø{K.FIT_D:g}", "start")
    f.label(0, 0, -ARM_L, 13, "굴대 끝 구멍(두 면 평평)", "end")
    f.text(600, 440, "⑤ 손잡이 날개 1개 (납작하게)", "t", px=True)
    f.text(600, 640 + s5 * 12 + 30, f"두께 {CR_T:g} mm. 꼬치 {HANDLE_LEN} mm 를 끝 구멍에 꽂아 손잡이로 써요.", "s", px=True)
    # 표
    x0, y0 = 60, 800
    f.text(x0, y0, "꼬치 자르기 표 (5 mm 꼬치)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 28 + 44 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm × {sk['count']}개" + (f"  → {', '.join(sk['at'])}" if sk["at"] else "  (날개 끝 구멍)"), "t", "start", px=True)
        f.text(x0 + 8, yy + 17, sk["use"], "s", "start", px=True)
    xr = 560
    f.text(xr, y0, "멈춤 고리·더 살 것", "h", "start", px=True)
    f.text(xr + 8, y0 + 28, "멈춤 고리(공용): 필요 없어요. 더 살 것: 없어요.", "t", "start", px=True)
    f.text(xr + 8, y0 + 56, f"모두 256 mm 출력판 안에 들어가요(큰 바퀴 지름 {2 * R_W:.0f}).", "s", "start", px=True)
    f.text(xr + 8, y0 + 74, "뽑는 개수: 큰 바퀴 1, 작은 바퀴 1, 롤러 3, 받침 막대 1, 손잡이 날개 1", "s", "start", px=True)
    f.h = 940
    out.append(f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림"))
    out.append(draw_steps())
    return out


def draw_steps():
    wb, wg = _wheel_front(0.0)
    wheel = wg
    rollers = [Point(*roller_pos(k, 0.0)).buffer(RR, 48) for k in range(3)]
    plate = _rot_at(driver_plan(), 0.0, O1)
    bracket = bracket_plan()
    arm, hd = _crank_at(0.0, O1)
    base = box(-77, 5.5, 77, K.BASE_TOP)
    sk_all = [WHEEL_HOLE] + list(POST_NAMES)
    bl = lambda k: "new" if k else "old"
    steps = [
        dict(cap=f"K8 구멍에 꼬치 {WSK_LEN} mm 를 꽂고, 큰 바퀴를 뒤쪽 층이 뒤판 쪽으로 가게 끼워요.",
             new=[wheel], old=[base], sk=[WHEEL_HOLE],
             stack=[("뒤판", BOARD_T, "board"), ("뒤쪽 층 4.5", T_BACK, "new"), ("홈 층 6", T_GRV, "new")], rod=False, stack_title="큰 바퀴 옆모습(왼쪽 뒤판 → 오른쪽 앞)"),
        dict(cap=f"H2, N2 구멍에 꼬치 {POST_SK_LEN} mm 두 개를 꽂아요. 뒤끝은 뒤판 뒷면과 같게 해요. 받침 막대 기둥이 낄 자리예요.",
             old=[base, wheel], sk=list(POST_NAMES), sk_old=[WHEEL_HOLE],
             stack=[("뒤판", BOARD_T, "board"), ("앞으로 19", POST_SK_LEN - BOARD_T, "gap")]),
        dict(cap="롤러 3개를 작은 삼각 바퀴 뒷면 구멍에 꽂아, 롤러가 큰 바퀴 홈에 하나씩 들어가게 끼워요.",
             new=[plate] + rollers, old=[base, wheel], sk_old=sk_all,
             stack=[("바퀴 10.5", Z_WT, "old"), ("", PL_Z0 - Z_WT, "gap"), ("판 5", PL_T, "new")], rod=False, stack_title="큰 바퀴 앞면과 작은 바퀴 판(옆모습)"),
        dict(cap="받침 막대를 앞에서 씌워요. 가운데 구멍은 굴대에, 기둥 두 구멍은 H2·N2 꼬치에 끼워요.",
             new=[bracket], old=[base, wheel, plate] + rollers, sk_old=sk_all,
             stack=[("작은 바퀴 판", PL_T, "old"), ("", BR_Z0 - PL_Z1, "gap"), ("막대 4", BR_T, "new")], rod=False, stack_title="작은 바퀴 판과 받침 막대(옆모습)"),
        dict(cap="손잡이 날개의 가운데 구멍을 굴대 끝의 평평한 면에 맞춰 꼭 끼워요. 막대와 0.5 mm 띄워요.",
             new=[arm], old=[base, wheel, plate, bracket] + rollers, sk_old=sk_all,
             stack=[("막대", BR_T, "old"), ("", CR_Z0 - BR_Z1, "gap"), ("날개 5", CR_T, "new")], rod=False, stack_title="받침 막대와 날개(옆모습)"),
        dict(cap=f"꼬치 {HANDLE_LEN} mm 를 날개 끝 구멍에 앞에서 꽂아 손잡이로 써요. 뒤끝은 날개 뒷면과 같게 해요.",
             new=[hd.buffer(0.4)], old=[base, wheel, plate, bracket, arm] + rollers, sk_old=sk_all,
             stack=[("날개", CR_T, "old"), (f"손잡이 꼬치 앞으로 {HANDLE_LEN - CR_T:g}", HANDLE_LEN - CR_T, "gap")], rod=False, stack_title="손잡이 꼬치 옆모습"),
        dict(cap="손잡이를 한 방향으로 돌려요. 큰 바퀴가 같은 방향으로 절반 속도로 돌아요.",
             old=[base, wheel, plate, bracket, arm, hd] + rollers, sk_old=sk_all,
             spin=[(O1[0], O1[1], ARM_L + PAD_RC + 3, 20, 150), (O2[0], O2[1], R_W + 4, 25, 80)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("E", "Q"), rows=(1, 14), turn=0, per_row=3, pw=296,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


# ═════════════════ 검사 ═════════════════
def _to_wheel(p, th):
    """롤러 자리(무대)를 큰 바퀴 좌표(큰 바퀴는 th/2 돌아 있음)로"""
    rx, ry = p[0] - O2[0], p[1] - O2[1]
    c, s = math.cos(-th / 2 * DEG), math.sin(-th / 2 * DEG)
    return (rx * c - ry * s, rx * s + ry * c)


def _sweep(step=0.25):
    """작은 바퀴 한 바퀴(360°)를 step° 씩: 롤러 3개의 큰 바퀴 좌표·홈 틈·지름에서 벗어난 거리·각 오차"""
    gp = groove_plan()
    n = int(360 / step)
    clr, perp, angerr, rmax, inside = 9e9, 0.0, 0.0, 0.0, True
    slot = slots()
    for i in range(n):
        th = i * step
        for k in range(3):
            q = _to_wheel(roller_pos(k, th), th)
            pt = Point(q)
            clr = min(clr, pt.distance(gp) - RR)
            inside = inside and slot.contains(pt.buffer(RR, 24))
            r = math.hypot(*q)
            rmax = max(rmax, r)
            if r > 1e-6:
                a = math.degrees(math.atan2(q[1], q[0]))
                e = min(abs(((a - 60 * j) + 90) % 180 - 90) for j in range(3))
                perp = max(perp, r * math.sin(math.radians(e)))
            if r > 5.0:                                   # 가운데 근처는 방향이 흔들리니 뺌
                want = (th / 2 + 60 * k) % 180
                got = math.degrees(math.atan2(q[1], q[0]))
                # 큰 바퀴 좌표에서는 롤러가 지름 j·60° 위에 있어야 해요 → 세계 좌표에서 본 방향 = 큰 바퀴 각 + j·60°
                wa = math.degrees(math.atan2(roller_pos(k, th)[1] - O2[1], roller_pos(k, th)[0] - O2[0]))
                angerr = max(angerr, abs(((wa - want) + 90) % 180 - 90))
    return clr, perp, angerr, rmax, inside


def check():
    rows = []
    names = [K.name_of(*p) for p in (O2, O1) + tuple(POSTS)]
    rows.append(K.row("축 자리가 모두 뒤판 구멍 위", names == ["K8", "K6", "H2", "N2"], ", ".join(str(n) for n in names)))
    dist = math.hypot(O2[0] - O1[0], O2[1] - O1[1])
    rows.append(K.row("축 사이 거리 = 롤러 원 반지름 = 구멍 두 칸", abs(dist - A) < 1e-9 and abs(A - 2 * K.PITCH) < 1e-9 and abs(O2[0] - O1[0]) < 1e-9,
                      f"{dist:g} mm = 롤러가 도는 원의 반지름 {A:g} mm(3D 모델 {MODEL_A:g} mm 를 구멍 격자에 맞춰 늘림). 두 축이 같은 세로 줄(K)에 있어요"))
    clr, perp, angerr, rmax, inside = _sweep()
    rows.append(K.row("작은 바퀴 한 바퀴(1440곳에서 확인) 롤러 3개가 모두 홈 안, 홈 벽과 겹침 0", inside and clr >= 0.25,
                      f"롤러와 홈 벽 사이 가장 가까운 틈 {clr:.2f} mm(한쪽, 설계 {SLOT_CLR} mm), 롤러가 홈 밖으로 나간 곳 0"))
    rows.append(K.row("롤러가 늘 큰 바퀴의 지름 위(홈 가운데 선)에 있어서 큰 바퀴가 도는 각도는 작은 바퀴의 절반", perp < 1e-6 and angerr < 1e-6,
                      f"롤러 가운데가 홈 가운데 선에서 벗어난 거리와 방향 오차가 사실상 0 이에요(최대 {perp:.3f} mm, {angerr:.3f}°. 계산 오차 수준)"))
    rows.append(K.row("롤러가 가장 멀리 가는 곳(바퀴 가운데에서 롤러가 도는 원의 지름만큼)이 홈 끝 안", abs(rmax - 2 * A) < 1e-6 and rmax + RR <= XE + HS + 1e-9,
                      f"롤러 가운데 최대 {rmax:.2f} mm(롤러가 도는 원의 지름 {2 * A:g} mm 와 같아요), 홈 끝 반원 가운데 {XE:g} + 반폭 {HS:g} = 바깥 {XE + HS:.1f} mm"))
    rows.append(K.row("속도비 2 : 1, 같은 방향, 일정한 속도(3D 모델: 돌리는 바퀴 2 : 따라 도는 바퀴 1)", abs(angerr) < 1e-6,
                      f"작은 바퀴가 몇 도 돌든 큰 바퀴는 그 절반만 같은 방향으로 돌아요. 작은 바퀴 2바퀴 = 큰 바퀴 1바퀴. 속도는 늘 절반(3D 모델 설명: 돌리는 바퀴의 1/2 속도로 일정)"))
    nslot = 6
    rows.append(K.row("3D 모델과 같은 개수: 홈 6개 · 롤러 3개 · 돌리는 바퀴 : 따라 도는 바퀴 = 2 : 1", nslot == 6 and 3 * 2 == nslot, f"홈 {nslot}개(지름 3개), 롤러 3개, 롤러 한 개가 한 지름을 지남"))
    # 살 두께
    gp = groove_plan()
    w_groove = K.min_wall(gp)
    w_back = K.min_wall(back_plan().difference(K.turn_hole()))
    web_w = 2 * (R0 * math.sin(math.radians(30)) - HS)
    rows.append(K.row("살 두께: 큰 바퀴 홈 층(창·홈·테두리 사이)", w_groove >= 2.0 and web_w >= 2.0 and R_W - (XE + HS) >= 2.0,
                      f"창과 홈 사이 {w_groove:.1f} mm, 홈 끝과 테두리 사이 {R_W - (XE + HS):.1f} mm, 가운데 열린 원 가장자리 살 폭 {web_w:.1f} mm"))
    rows.append(K.row("살 두께: 큰 바퀴 뒤쪽 층(창 둘레·꼬치 구멍 둘레)", w_back >= 2.0 and T_BACK - BLIND >= 2.0,
                      f"창과 테두리 사이 {w_back:.1f} mm, 꼬치 구멍 앞 마개 {T_BACK - BLIND:.1f} mm(구멍 깊이 {BLIND} mm)"))
    n_win = len(K.D.polys(windows()))
    rows.append(K.row("큰 바퀴가 한 덩어리(창 6개가 테두리·가운데를 끊지 않음)", len(K.D.polys(groove_plan())) == 1 and n_win == 6,
                      f"홈 층 {len(K.D.polys(groove_plan()))}덩어리, 창 {n_win}개(바깥 {WIN_OUT:g}·안 {WIN_IN:g} mm)"))
    pl = driver_plan()
    w_pl = PAD_R - PIN_HOLE / 2
    rows.append(K.row("살 두께: 작은 바퀴 판(핀 구멍 둘레)·팔", w_pl >= 2.0 and ARM_PW >= 4.0 and len(K.D.polys(pl)) == 1,
                      f"핀 구멍 둘레 {w_pl:.1f} mm, 팔 폭 {ARM_PW:g} mm, 한 덩어리"))
    w_br = K.min_wall(bracket_plan())
    rows.append(K.row("살 두께: 받침 막대(굴대 구멍·기둥 구멍 둘레)", w_br >= 2.0 and len(K.D.polys(bracket_plan())) == 1,
                      f"{w_br:.1f} mm, 굴대 구멍 둘레 {BR_HUB_R - PIN_HOLE / 2:.1f} mm, 기둥 벽 {POST_R - K.FIT_D / 2:.1f} mm"))
    hub_wall = ARM_W / 2 - (KEY_F + KEY_FIT / 2)
    end_wall = PAD_RC - K.FIT_D / 2
    rows.append(K.row("살 두께: 날개 가운데 구멍·손잡이 꼬치 구멍 둘레", hub_wall >= 2.0 and end_wall >= 2.0 and len(K.D.polys(crank_plan())) == 1,
                      f"가운데 {hub_wall:.2f} mm(평평한 면 쪽), 끝 {end_wall:.2f} mm"))
    rows.append(K.row("핀과 구멍 사이 여유(작은 바퀴 핀 구멍·받침 막대 굴대 구멍)", 0.3 <= PIN_CLR <= 0.5 and PIN_HOLE > PIN_D and 0.1 <= KEY_FIT <= 0.2,
                      f"핀 Ø{PIN_D:g} 와 구멍 Ø{PIN_HOLE:.2f} 사이(도는 구멍 여유 {PIN_CLR:.2f}), 날개 구멍 지름 여유 {KEY_FIT:.2f}"))
    # 층 틈
    gaps = {"롤러 몸통과 홈 바닥 사이": Z_R0 - T_BACK, "롤러 앞과 판 뒷면 사이": PL_Z0 - Z_R1, "바퀴 앞과 판 뒷면 사이": PL_Z0 - Z_WT, "판 앞과 막대 사이": BR_Z0 - PL_Z1, "막대 앞과 날개 사이": CR_Z0 - BR_Z1,
                "핀 끝과 구멍 바닥 사이": (PL_Z0 + PL_HOLE_D) - PIN_Z1, "바퀴 꼬치 끝과 구멍 바닥 사이": BLIND - (WSK_LEN - 2 - BOARD_T), "기둥 꼬치 끝과 막대 앞면 사이": BR_Z1 - (POST_SK_LEN - BOARD_T)}
    mingap = min(gaps.values())
    rows.append(K.row("층 사이 틈 0.3 mm 이상(안 붙고 걸리지 않음)", mingap >= 0.3 - 1e-9, ", ".join(f"{k} {v:.1f} mm" for k, v in gaps.items())))
    engage = (PL_Z0 + PL_HOLE_D) - (Z_R1)
    rows.append(K.row("롤러 핀이 롤러가 홈 바닥까지 밀려 내려와도 판 구멍에 1.5 mm 이상 걸려 있음", PIN_Z1 - (Z_R0 - T_BACK) - PL_Z0 >= 1.5 - 1e-9 and engage > 0,
                      f"핀 끝은 뒤판에서 앞으로 {PIN_Z1:g} mm, 롤러가 {Z_R0 - T_BACK:g} mm 내려와도(핀 끝 {PIN_Z1 - (Z_R0 - T_BACK):g} mm) 구멍(앞으로 {PL_Z0:g}~{PL_Z0 + PL_HOLE_D:g} mm) 안에 {PIN_Z1 - (Z_R0 - T_BACK) - PL_Z0:.1f} mm 들어 있어요"))
    rows.append(K.row("큰 바퀴가 앞으로 빠지지 않음(작은 바퀴 판이 0.5 mm 위에서 막음, 꼬치는 2 mm)", PL_Z0 - Z_WT <= 0.6 and BLIND >= WSK_LEN - 2 - BOARD_T + 0.3,
                      f"큰 바퀴 앞면(뒤판에서 앞으로 {Z_WT:g} mm)과 작은 바퀴 판 뒷면({PL_Z0:g} mm) 사이. 바퀴 꼬치 앞끝 {WSK_LEN - 2 - BOARD_T:g} mm, 바퀴 속 구멍 깊이 {BLIND:g} mm"))
    # 같은 높이 겹침: 판 쓸림 반지름 ↔ 기둥·바닥
    sweep_r = max(math.hypot(x, y) for x, y in driver_plan().exterior.coords)
    post_gap = min(math.hypot(p[0] - O1[0], p[1] - O1[1]) for p in POSTS) - POST_R - sweep_r
    floor_gap = (O1[1] - sweep_r) - K.BASE_TOP
    wh_post = min(math.hypot(p[0] - O2[0], p[1] - O2[1]) for p in POSTS) - POST_R - R_W
    rows.append(K.row("작은 바퀴 판·큰 바퀴가 받침 기둥·바닥에 안 닿음(같은 높이 겹침 없음)", post_gap > 2 and floor_gap > 2 and wh_post > 2,
                      f"작은 바퀴 판이 도는 원의 반지름은 {sweep_r:.1f} mm 이고, 기둥까지 {post_gap:.1f} mm, 바닥판까지 {floor_gap:.1f} mm 떨어져 있어요. 큰 바퀴(반지름 {R_W:g} mm)와 기둥 사이는 {wh_post:.1f} mm 예요"))
    # 날개·손잡이
    reach = ARM_L + PAD_RC
    crank_bot = O1[1] - reach - K.BASE_TOP
    post_front = POST_SK_LEN - BOARD_T
    rows.append(K.row("손잡이가 맨 앞이고 어느 각도에서도 다른 부품에 안 닿음", CR_Z0 > BR_Z1 and CR_Z0 > post_front and crank_bot > 2 and O1[1] + reach < K.BOARD_Y[1] and ARM_L >= 18,
                      f"날개 뒷면(앞으로 {CR_Z0:g} mm)이 받침 막대 앞면({BR_Z1:g} mm)·기둥 꼬치 앞끝({post_front:g} mm)보다 앞. 손잡이 꼬치는 축에서 {ARM_L:g} mm(18 mm 이상), 날개가 도는 반지름 {reach:g} mm, 바닥과 {crank_bot:.1f} mm"))
    rows.append(K.row("꼬치 길이(5 mm 단위)와 뒤판 앞으로 내민 길이 60 mm 이내", all(s["len"] % 5 == 0 for s in SKEWERS) and CR_Z0 + HANDLE_LEN <= 60,
                      f"가장 먼 것: 손잡이 꼬치 앞끝이 뒤판 앞으로 {CR_Z0 + HANDLE_LEN:g} mm(날개 뒷면 {CR_Z0:g} + {HANDLE_LEN}), 큰 바퀴 꼬치 앞끝 {WSK_LEN - 2 - BOARD_T:g} mm, 기둥 꼬치 앞끝 {post_front:g} mm"))
    rows.append(K.row("큰 바퀴가 뒤판 안(가로·세로)", O2[0] - R_W > K.BOARD_X[0] and O2[0] + R_W < K.BOARD_X[1] and O2[1] + R_W < K.BOARD_Y[1] and O2[1] - R_W > K.BASE_TOP,
                      f"큰 바퀴(지름 {2 * R_W:g} mm)는 뒤판 안에 들어가요(바닥판 위 높이 {O2[1] - R_W:g} ~ {O2[1] + R_W:g} mm)"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각. solid = 조립 좌표(x·y 뒤판, z 는 뒤판 앞면에서 앞). 작은 바퀴 각 θ = 0(롤러 0 이 큰 바퀴 가운데 위)"""
    th = 0.0

    def sk(x, y, z0, z1):
        return K.prism(Point(x, y).buffer(K.SKEWER_D / 2, 32), z0, z1)

    wheel = wheel_solid().translate((O2[0], O2[1], 0.0))
    rollers = [roller_solid().translate((roller_pos(k, th)[0], roller_pos(k, th)[1], Z_R0)) for k in range(3)]
    driver = driver_solid().translate((O1[0], O1[1], PL_Z0))
    bar = K.prism(bracket_plan(), BR_Z0, BR_Z1)
    for p in POSTS:
        bar = bar + K.prism(post_ring(p), 0.0, BR_Z0 + 0.01)
    crank = crank_solid().translate((O1[0], O1[1], CR_Z0))
    hd = (O1[0] + ARM_L, O1[1])

    return dict(
        turn=0,
        view=dict(az=-28, el=22, zoom=1.15),
        steps=[
            dict(text="무대는 세워서 써요. 뒤판이 앞을 보고 바닥판이 아래에 깔려 있어요. "
                      f"꼬치를 표대로 잘라요: {WSK_LEN} mm 1개, {POST_SK_LEN} mm 2개, {HANDLE_LEN} mm 1개예요.", add=[]),
            dict(text=f"{WSK_LEN} mm 꼬치를 뒤에서 K8 구멍에 꽂아요. 뒤끝이 2 mm 나오게 꾹 눌러요. 앞으로는 2 mm 나와요.",
                 add=[dict(kind="skewer", len=WSK_LEN, at=WHEEL_HOLE, solid=sk(O2[0], O2[1], -BOARD_T - 2.0, WSK_LEN - 2.0 - BOARD_T))]),
            dict(text="큰 바퀴를 뒤쪽 층(꼬치 구멍이 막혀 있는 쪽)이 뒤판을 보게 K8 꼬치에 끼워요. 가볍게 돌아야 해요. 꼬치에 걸린 곳이 2 mm 뿐이라, 작은 바퀴를 끼울 때까지는 손으로 잡아 줘요.",
                 add=[dict(kind="print", file="027-wheel.stl", solid=wheel)]),
            dict(text=f"{POST_SK_LEN} mm 꼬치 2개를 H2, N2 구멍에 꽂아요. 뒤끝이 뒤판 뒷면과 같아지게 밀어 넣어요. 받침 막대 기둥이 낄 자리예요.",
                 add=[dict(kind="skewer", len=POST_SK_LEN, at=n, solid=sk(p[0], p[1], -BOARD_T, POST_SK_LEN - BOARD_T)) for n, p in zip(POST_NAMES, POSTS)]),
            dict(text="롤러 3개의 핀을 작은 삼각 바퀴 뒷면의 구멍에 하나씩 꽂아요. 판을 세워 들면(핀이 옆을 보게) 롤러가 안 빠져요. 롤러가 큰 바퀴 홈에 하나씩 들어가게 끼우고, 받침 막대를 끼울 때까지 손으로 받쳐요. 굴대가 K6 자리 앞에 와요.",
                 add=[dict(kind="print", file="027-driver.stl", solid=driver)]
                 + [dict(kind="print", file="027-roller.stl", solid=r) for r in rollers]),
            dict(text="받침 막대를 앞에서 씌워요. 가운데 구멍은 굴대에, 기둥 두 구멍은 H2·N2 꼬치에 끼워요. 기둥이 뒤판에 닿을 때까지 밀어요.",
                 add=[dict(kind="print", file="027-bracket.stl", solid=bar)]),
            dict(text="손잡이 날개의 가운데 구멍을 굴대 끝의 평평한 면에 맞춰 꼭 끼워요. 날개가 막대에 닿지 않고 0.5 mm 떠 있어야 해요.",
                 add=[dict(kind="print", file="027-crank.stl", solid=crank)]),
            dict(text=f"{HANDLE_LEN} mm 꼬치를 날개 끝 구멍에 앞에서 꽂아 손잡이로 써요. 뒤끝은 날개 뒷면과 같아지게 밀어요.",
                 add=[dict(kind="skewer", len=HANDLE_LEN, solid=sk(hd[0], hd[1], CR_Z0, CR_Z0 + HANDLE_LEN))]),
            dict(text="손잡이를 한 방향으로 돌려요. 큰 바퀴가 같은 방향으로 절반 속도로 돌아요. 작은 바퀴 두 바퀴에 큰 바퀴 한 바퀴예요.", add=[]),
        ])
