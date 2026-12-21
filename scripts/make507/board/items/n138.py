# 138 바닥 캠으로 움직이는 막대(구멍판 방식) — 아래의 삼날 캠을 돌리면 그 위에 얹힌 막대가 속도가 변하며 오르내려요.
# 책의 그림과 같은 원리·같은 부품(삼날 캠 하나, 캠 위에 얹히는 막대, 막대를 꿰는 안내 둘, 캠 축)이에요.
# 3D 모델 src/mm507/models/m138.ts, 키트 src/mm507/kit/k138.ts(K138·camRadius138·lift138), 설계표 docs/mm507-sheets/138.md.
# 좌표(mm): x 오른쪽 +, y 위 +, d = 뒤판 앞면에서 앞으로 잰 거리(뒤판은 d −6~0). 길이는 모델 × 50.
#
# 원본과 같은 것: 캠 윤곽(큰 혹 둘 반지름 27.5, 작은 혹 19, 골 셋 12.5·12.5·14.5, 혹·골 각도 30·90·171·247·285·329도, 절점 사이 sin 제곱 이음 — 키트 식 그대로),
#   바깥의 큰 원은 만듦새 선이라 만들지 않음, 캠 반시계, 막대 중심선·캠 축이 한 세로선, 막대는 원본대로 제 무게로 캠에 얹히고(스프링·고무줄 없음) 안내 둘이 세로로만 움직이게 잡음,
#   한 바퀴에 큰 오름 둘 + 작은 오름 하나.
# 원본 움직임 곡선: 모델(키트 lift138)은 폭 3.75 의 반원 끝이 캠에 얹힌 높이라 행정 15.0(12.6 ~ 27.6), 작은 오름 : 큰 오름 = 6.5 : 15.0.
#   설계표의 0.292(14.6)는 끝을 둥글리기 전 평평한 발로 적은 옛 값이다. 그래서 견줄 원본은 모델 식이다.
# 출력으로 바꾼 곳(자세한 까닭은 GUIDE.simplify):
#   · 무대를 똑바로 세워서 써요(원본처럼 막대가 제 무게로 내려와요).
#   · 막대 끝은 반지름 9 의 굴림 통(꼬치 위에서 구름). 미끄러지는 끝이면 마찰로 안내에서 끼어요.
#     (검토에서 견줌) 통이 작을수록 곡선이 모델에 가깝지만(반지름 5.5 면 행정 14.9) 잠기기 시작하는 마찰이 0.64 로 떨어지고,
#     골만 통에 맞게 넓히면 행정은 15.0 이지만 넓힌 골 가장자리의 압력각이 54도라 0.52 에서 잠겨요. 0.77 의 1.1배를 넘는 가장 작은 통이 반지름 9 예요.
#     반지름 9 는 가장 좁은 골(곡률 반지름 2.6)의 마지막 0.4 mm 에 못 내려가 행정이 15.0 에서 14.6 으로 줄어요(작은 : 큰 = 0.42, 모델 0.43).
#   · 캠 축은 받침과 한 몸인 출력 굴대(꼬치가 그 속을 지나 캠 앞 고리를 받쳐요). 안내 둘도 받침과 한 몸: 아래는 앞이 트인 홈, 위는 가운데에 꼬치 틈이 난 터널.
#   · 손잡이는 모델에 없던 보충(캠 큰 혹 위의 돋은 받침 + 꼬치 손잡이).
#   · (검토에서 바꿈) 굴림 통 꼬치를 고리 앞으로 5 mm 내밈(손잡이 꼬치는 통 꼬치와 늘 14.5 mm 넘게 떨어져 같은 높이를 지나도 됨),
#     손잡이 팔을 없애 손잡이 끝을 뒤판 앞 54.5 mm 로, 받침 고정 꼬치를 H12·N12 둘로(캠 축 꼬치와 셋이 받침을 잡아 억지로 돌려도 꼬치 하나가 뽑히는 힘이 13.6 뉴턴 아래), 받침 판을 축 아래 26 mm 까지, 막대 폭 9.6 → 10.4(구멍 둘레 살 2.5).
import io
import itertools
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 138
NAME = "바닥 캠으로 움직이는 막대"
MODEL = "m138"

# ═════════════════ 모델 값(모델 × 50) ═════════════════
DEG = math.pi / 180.0
TAU = 2 * math.pi
NODES = [(30.0, 0.55 * 50), (90.0, 0.25 * 50), (171.0, 0.55 * 50), (247.0, 0.25 * 50), (285.0, 0.38 * 50), (329.0, 0.29 * 50)]   # 캠 윤곽 절점(도, 반지름 mm)
KIT_TIP = 0.075 * 50 / 2           # 모델 막대 끝 반원 반지름(키트 lift138)
KIT_CLR = 0.002 * 50               # 모델의 정한 틈
SHEET_STROKE = 0.292 * 50          # 설계표의 옛 값(평평한 발) — 참고로만

# ═════════════════ 자리 ═════════════════
AX_H = "K5"
AX, AY = K.hole(AX_H)              # (0, 60): 모델 (0, 1.10) × 50 = 55 에서 구멍 격자로 5 mm 올림
EAR_H = ("H12", "N12")            # 받침을 뒤판에 붙이는 짧은 꼬치 둘(캠 축 꼬치와 함께 받침을 잡음): 축에서 멀리 왼쪽·오른쪽 위 — 어느 변으로 들려도 먼 꼬치가 길게 버팀
EARS = [K.hole(h) for h in EAR_H]
EAR_W = 6.0                        # 귀 팔 반폭
PLATE_LO = 26.0                    # 받침 판 아래 끝(축 아래 26, 캠 뒤에 숨음): 들리는 아래 변에서 꼬치까지 팔을 길게
MODEL_AY = 1.10 * 50

# ═════════════════ 앞뒤 쌓기(d) ═════════════════
RING_T = 2.0
PT = 4.0                           # 받침 판 두께
BAR_T = 4.0                        # 막대 두께
BAR_D0 = PT + 0.3                  # 막대 뒷면(판에서 0.3 띄움)
BAR_D1 = BAR_D0 + BAR_T            # 막대 앞면 8.3
GROOVE_TOP = BAR_D1 - 0.1          # 아래 안내 홈 벽 윗면(캠 뒷면보다 낮게)
TUN_TOP = BAR_D1 + 0.3             # 위 안내 터널 천장 안쪽
TUN_ROOF = TUN_TOP + 2.2           # 터널 지붕 바깥(두께 2.2)
COL_R, COL_TOP = 9.5, TUN_TOP      # 굴대 뿌리 턱 반지름, 높이(캠이 턱 위에 앉음)
CAM_D0 = COL_TOP + 0.3             # 캠 판 뒷면 8.9
CAM_D1 = CAM_D0 + 8.1              # 캠 판 앞면 17.0
ROLL_D0 = BAR_D1 + 0.3             # 굴림 통 뒷면(막대 앞면과 0.3 띄움)
DISC_T = 4.0                       # 바퀴(캠에 닿는 부분) 두께: 꼬치 굽힘 팔을 짧게
HUB_R = 5.5                        # 굴림 통 앞 허브 반지름(구멍 둘레 받침 길이를 늘림)
ROLL_D1 = 17.0                     # 굴림 통 앞면(허브 끝): 꼬치 위 받침 길이 8.4
PIN_RING0 = ROLL_D1 + 0.3          # 굴림 통 꼬치 고리 17.3 ~ 19.3
PIN_SK = 20                        # 굴림 통 꼬치(막대 뒷면 ~ 앞끝)
PIN_END = BAR_D0 + PIN_SK          # 24.3: 고리 앞으로 5.0
LIP_T = 2.0
HUB_BOSS = 9.0                     # 캠 허브(축 둘레 돋음) 반지름
HUB_D1 = CAM_D1 + 3.2              # 캠 허브 앞면 20.2(입술 18.2 ~ 20.2)
SHAFT_TIP = HUB_D1 - LIP_T - 0.3   # 굴대 앞끝 17.9: 캠이 굴대에 얹힌 길이 9.0
AX_RING0 = HUB_D1 + 0.3            # 축 꼬치 고리 20.5 ~ 22.5
AX_SK = 35
H_SK = 40
HANDLE_TIP = 54.5                  # 손잡이 꼬치 끝(뒤판 앞 60 의 1.1분의 1 안)
HAND_D0 = HANDLE_TIP - H_SK        # 손잡이 꼬치 뒤끝 14.5(캠 판 속)
BOSS_D1 = HAND_D0 + 8.0            # 손잡이 받침(돋음) 앞면 22.5: 꼬치 8 mm 물림

# ═════════════════ 치수 ═════════════════
R_ROLL = 9.0                       # 굴림 통 반지름
ROLL_CLR = 0.05                    # 굴림 통과 캠 사이 정한 틈
BAR_HW = 5.2                       # 막대 반폭(폭 10.4)
GUIDE_C = 0.3                      # 안내 틈(한쪽)
WALL_G = 2.4                       # 안내 벽 두께
PIN_UP = BAR_HW                    # 막대 아래 끝은 핀 구멍 가운데에서 5.2 아래(네모 끝)
G_LO = 5.0                         # 아래 안내 홈 벽이 시작하는 높이(축 위, 굴대 턱에 붙음)
T_LO, T_HI = 48.0, 88.0            # 위 안내 터널의 아래·위 끝(축 위)
SLOT_HW = K.SKEWER_D / 2 + 0.5     # 터널 지붕 가운데 틈 반폭(막대에 꽂은 굴림 통 꼬치가 지나감)
HEAD_HW, HEAD_H = 10.0, 6.0        # 막대 머리(터널 위에 걸리는 판)
HEAD_GAP = 0.0                     # 머리 밑면이 터널 위 끝에 닿을 때가 굴림 통이 가장 깊은 골 바닥 위 0.05 mm 에 얹힌 자세
SHAFT_D = 12.4                     # 캠 굴대 지름(속에 꼬치 구멍)
BORE_C = SHAFT_D + 0.4             # 캠 구멍(한쪽 0.2)
CLR = 0.2
HR = 22.0                          # 손잡이 꼬치가 축에서 떨어진 거리
H_PHI = 30.0                       # 손잡이 구멍이 캠 안에서 놓인 각(도): 큰 혹(30도) 위 — 손잡이가 맨 위에 올 때 막대가 가장 높음
PAD_R = K.FIT_D / 2 + 2.4          # 손잡이 구멍 둘레 살
LIP_HOLE = K.SKEWER_D + 1.0

# ═════════════════ 꼬치·고리 ═════════════════
SK_BACK = K.BOARD_T + 2.0
EAR_SK = 20
SKEWERS = [
    dict(len=AX_SK, count=1, use="캠 축 꼬치(받침 굴대 속을 지나 뒤판에 꽂고, 캠 앞 고리를 받쳐요)", at=[AX_H]),
    dict(len=H_SK, count=1, use="손잡이(캠 앞의 돋은 받침 구멍에 꽂아요)", at=[], where="캠 앞 받침의 구멍"),
    dict(len=EAR_SK, count=len(EAR_H), use="받침 고정 꼬치(받침 양옆 귀의 구멍을 지나 뒤판에 꽂아요)", at=list(EAR_H)),
    dict(len=PIN_SK, count=1, use="굴림 통 꼬치(막대 구멍과 굴림 통 구멍을 지나요)", at=[], where="막대 아래 끝의 구멍"),
]
RINGS = {2: 4, 4: 0}
BUY = []

MU_LIST = (0.3, 0.5)
MU_LOCK = 0.77                     # 잠기기 시작하는 마찰 계수 기준(0.7 의 1.1배)
SK_LIMIT = 35.0                    # 대나무 꼬치 굽힘 한도
E_BAMBOO, E_PLA = 15000.0, 2000.0
RHO_PLA, FILL = 1.24e-3, 0.35
FINGER_D, FINGER_LEN = 16.0, 15.0
FINGER_GAP = 12.0 * 1.1            # 손가락 자리 12 mm 의 1.1배
HAND_N = 10.0


# ═════════════════ 캠 윤곽(원본 식) ═════════════════
def cam_radius(phi):
    """로컬 각 phi(라디안)에서의 캠 반지름: 이웃 절점 사이를 sin 제곱으로 이음(키트 camRadius138 과 같음)"""
    p = phi % TAU
    if p < NODES[0][0] * DEG:
        p += TAU
    for i in range(len(NODES)):
        a0, r0 = NODES[i][0] * DEG, NODES[i][1]
        j = (i + 1) % len(NODES)
        a1 = NODES[j][0] * DEG + (TAU if j == 0 else 0.0)
        r1 = NODES[j][1]
        if a0 <= p <= a1:
            f = (p - a0) / (a1 - a0)
            return r0 + (r1 - r0) * math.sin(math.pi * f / 2) ** 2
    return NODES[0][1]


def cam_pts(n):
    a = np.arange(n) * TAU / n
    r = np.array([cam_radius(x) for x in a])
    return np.stack([r * np.cos(a), r * np.sin(a)], axis=1)


@lru_cache(None)
def cam_outline():
    return Polygon(cam_pts(720))


@lru_cache(None)
def concave_min():
    """윤곽이 오목한(골) 자리의 가장 작은 곡률 반지름(mm)과 그 각(도)"""
    n = 7200
    ph = np.arange(n) * TAU / n
    r = np.array([cam_radius(x) for x in ph])
    h = ph[1] - ph[0]
    r1 = (np.roll(r, -1) - np.roll(r, 1)) / (2 * h)
    r2 = (np.roll(r, -1) - 2 * r + np.roll(r, 1)) / h ** 2
    kap = (r ** 2 + 2 * r1 ** 2 - r * r2) / (r ** 2 + r1 ** 2) ** 1.5
    neg = kap < 0
    i = int(np.argmin(np.where(neg, kap, 1.0)))
    return float(-1.0 / kap[i]), float(ph[i] / DEG)


# ═════════════════ 막대 높이 표(굴림 통이 캠 위에 얹힌 높이) ═════════════════
@lru_cache(None)
def _dense(variant="orig", R=None):
    """캠 윤곽 점. variant "orig" = 원본 윤곽, "cut" = 골 셋을 반지름 R 의 통이 바닥까지 닿게 둥글게 파낸 윤곽(견줌용)"""
    if variant == "orig":
        return cam_pts(5760)
    g = Polygon(cam_pts(2880))
    for ang, rv in ((90.0, NODES[1][1]), (247.0, NODES[3][1]), (329.0, NODES[5][1])):
        g = g.difference(Point((rv + R) * math.cos(ang * DEG), (rv + R) * math.sin(ang * DEG)).buffer(R, 256))
    ring = g.exterior
    n = int(ring.length / 0.02)
    return np.array([ring.interpolate(i * ring.length / n).coords[0] for i in range(n)])


def contact(u, R=None, variant="orig"):
    """캠을 u(라디안) 반시계로 돌렸을 때 굴림 통(반지름 R, 중심이 x=0 세로선 위)이 닿는 곳.
    돌려주는 것: 굴림 통 맨 아래 높이(축 위, mm), 법선 n(캠에서 굴림 통 쪽 단위 벡터), 접점(세계 좌표, 축이 원점)"""
    R = R_ROLL if R is None else R
    P = _dense(variant, R if variant != "orig" else None)
    c, s = math.cos(u), math.sin(u)
    x = P[:, 0] * c - P[:, 1] * s
    y = P[:, 0] * s + P[:, 1] * c
    m = np.abs(x) < R
    cy = y[m] + np.sqrt(R ** 2 - x[m] ** 2)
    i = int(np.argmax(cy))
    cen = np.array([0.0, cy[i]])
    pt = np.array([x[m][i], y[m][i]])
    n = (cen - pt) / R
    return float(cy[i] - R + ROLL_CLR), n, pt


def contact_ideal(u):
    """점 끝(반지름 0)이면 닿는 높이: x=0 세로선 위 윤곽의 가장 높은 점(굴림 통 반지름이 골을 얼마나 못 파고드는지 견주는 기준)"""
    P = _dense()
    c, s = math.cos(u), math.sin(u)
    x = P[:, 0] * c - P[:, 1] * s
    y = P[:, 0] * s + P[:, 1] * c
    m = np.abs(x) < 0.15
    return float(y[m].max())


@lru_cache(None)
def lift_tab(R=None, variant="orig"):
    return np.array([contact(k * TAU / 720, R, variant)[0] for k in range(720)])


def lift(u, R=None, variant="orig"):
    """캠 u(라디안)일 때 굴림 통 맨 아래 높이(축 위, mm). 0.5도 표 + 선형 보간, 한 바퀴에 닫힘"""
    t = lift_tab(R, variant)
    x = (u / TAU % 1.0) * len(t)
    i = int(math.floor(x)) % len(t)
    f = x - math.floor(x)
    return float(t[i] + (t[(i + 1) % len(t)] - t[i]) * f)


@lru_cache(None)
def kit_tab():
    """원본 모델(키트 lift138) 식: 막대 끝 반원(반지름 1.875)이 캠에 얹힌 높이 + 정한 틈 0.1 (mm), 0.5도마다"""
    P = _dense()
    w = KIT_TIP
    out = []
    for k in range(720):
        u = k * TAU / 720
        c, s = math.cos(u), math.sin(u)
        x = P[:, 0] * c - P[:, 1] * s
        y = P[:, 0] * s + P[:, 1] * c
        m = np.abs(x) <= w
        out.append(float((y[m] - (w - np.sqrt(np.maximum(0.0, w * w - x[m] ** 2)))).max() + KIT_CLR))
    return np.array(out)


def pin_y(u):
    """굴림 통 가운데(= 막대 핀 구멍) 높이(뒤판 좌표)"""
    return AY + lift(u) + R_ROLL


# 막대 길이: 캠이 가장 낮을 때 머리 밑면이 터널 위 끝보다 HEAD_GAP 위
LIFT_LO, LIFT_HI = float(lift_tab().min()), float(lift_tab().max())
ROD_UP = (T_HI + HEAD_GAP) - (LIFT_LO + R_ROLL)      # 핀 구멍에서 머리 밑면까지
ROD_TOP_MAX = AY + LIFT_HI + R_ROLL + ROD_UP + HEAD_H   # 막대 맨 위 높이


# ═════════════════ 기본 도구 ═════════════════
def circ(r, n=128, x=0.0, y=0.0):
    return Point(x, y).buffer(r, n // 4)


def _slices(g):
    return list(g.geoms) if hasattr(g, "geoms") else [g]


def _box3(x0, x1, y0, y1, d0, d1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, d1 - d0)).translate((x0, y0, d0))


def _sk(x, y, d0, d1, r=None):
    r = K.SKEWER_D / 2 if r is None else r
    return mf.Manifold.cylinder(d1 - d0, r, r, 32).translate((x, y, d0))


def _ring(x, y, d0, t=RING_T):
    g = circ(K.RING_OD / 2, 64, x, y).difference(circ(K.RING_D / 2, 48, x, y))
    return K.prism(g, d0, d0 + t)


def _vol(a, b):
    ba, bb = a.bounding_box(), b.bounding_box()
    if any(ba[j] >= bb[j + 3] - 1e-9 or bb[j] >= ba[j + 3] - 1e-9 for j in range(3)):
        return 0.0
    return float((a ^ b).volume())


def _dist(a, b, search=30.0):
    return float(a.min_gap(b, search))


def _rnd(g, r=2.0):
    return g.buffer(-r, 24).buffer(2 * r, 24).buffer(-r, 24)


# ═════════════════ 받침(판 + 굴대 + 아래 안내 홈 + 위 안내 터널, 한 몸): 뒷면 d = 0 이 출력판 ═════════════════
HALF_W = BAR_HW + GUIDE_C + WALL_G     # 안내 몸통 반폭 7.9
WING_X, WING_Y = 12.0, 30.0            # 홈 벽 아래쪽 날개: 가로 끝, 축 위 높이 끝(캠 뒤에 숨음)


def frame_plan():
    pad = circ(16.0, 128, AX, AY)
    strip = box(AX - HALF_W - 1.5, AY, AX + HALF_W + 1.5, AY + T_HI)
    wide = box(AX - 16.0, AY - PLATE_LO, AX + 16.0, AY + T_LO)   # 캠 뒤의 넓은 판: 아래로 늘려 들리는 아래 변에서 꼬치까지 팔을 길게
    bars = [LineString([(AX, ey if ey > AY + 20.0 else AY), (ex, ey)]).buffer(EAR_W, 32) for ex, ey in EARS]   # 귀마다 팔(위쪽 귀는 터널 몸통에서 가로로, 아래쪽 귀는 축에서 곧게)
    g = _rnd(unary_union([pad, strip, wide] + bars), 2.0)
    return g.difference(unary_union([K.fit_hole(AX, AY)] + [K.fit_hole(x, y) for x, y in EARS]))


@lru_cache(None)
def frame_solid():
    m = K.prism(frame_plan(), 0.0, PT)
    col = circ(COL_R, 96, AX, AY).difference(K.fit_hole(AX, AY))
    tube = circ(SHAFT_D / 2, 96, AX, AY).difference(K.fit_hole(AX, AY))
    m = m + K.prism(col, PT - 0.01, COL_TOP) + K.prism(tube, COL_TOP - 0.01, SHAFT_TIP)
    cw = BAR_HW + GUIDE_C
    for sx in (-1, 1):    # 아래 안내 홈의 두 벽
        x0, x1 = (cw, cw + WALL_G) if sx > 0 else (-cw - WALL_G, -cw)
        m = m + _box3(x0, x1, AY + G_LO, AY + T_LO + 0.01, PT - 0.01, GROOVE_TOP)
        w0, w1 = (cw + WALL_G - 0.01, WING_X) if sx > 0 else (-WING_X, -cw - WALL_G + 0.01)
        m = m + _box3(w0, w1, AY + G_LO, AY + WING_Y, PT - 0.01, GROOVE_TOP)   # 홈 벽 아래쪽 바깥 날개(받침 판 굽힘을 받음)
    blk = _box3(-HALF_W, HALF_W, AY + T_LO, AY + T_HI, PT - 0.01, TUN_ROOF)
    cav = _box3(-cw, cw, AY + T_LO - 1.0, AY + T_HI + 1.0, PT, TUN_TOP)
    slot = _box3(-SLOT_HW, SLOT_HW, AY + T_LO - 1.0, AY + T_HI + 1.0, TUN_TOP - 0.01, TUN_ROOF + 1.0)
    return m + (blk - cav - slot)


def frame_print():
    return frame_solid()


# ═════════════════ 막대(막대 + 머리, 핀 구멍이 원점): 원점 = 핀 구멍 가운데 ═════════════════
def rod_plan():
    bar = box(-BAR_HW, -PIN_UP, BAR_HW, ROD_UP)
    head = box(-HEAD_HW, ROD_UP, HEAD_HW, ROD_UP + HEAD_H)
    g = unary_union([bar, head]).buffer(-1.0, 8).buffer(1.0, 8)
    return g.difference(K.fit_hole(0.0, 0.0))


@lru_cache(None)
def rod_local():
    return K.prism(rod_plan(), BAR_D0, BAR_D1)


def rod_solid(u, dx=0.0, dy=0.0):
    return rod_local().translate((AX + dx, pin_y(u) + dy, 0.0))


def rod_print():
    """막대를 눕혀 뽑아요(바닥 = 뒷면). 원점은 그대로 두고 d 를 0 부터로 내려요"""
    return rod_local().translate((0.0, 0.0, -BAR_D0))


# ═════════════════ 굴림 통 ═════════════════
@lru_cache(None)
def roller_local():
    disc = K.prism(circ(R_ROLL, 160).difference(K.turn_hole()), ROLL_D0, ROLL_D0 + DISC_T)
    hub = K.prism(circ(HUB_R, 96).difference(K.turn_hole()), ROLL_D0 + DISC_T - 0.01, ROLL_D1)
    return disc + hub


def roller_solid(u, dx=0.0, dy=0.0):
    return roller_local().translate((AX + dx, pin_y(u) + dy, 0.0))


def roller_print():
    return roller_local().translate((0.0, 0.0, -ROLL_D0))


# ═════════════════ 캠(판 + 축 허브 + 손잡이 받침, 한 몸): 원점 = 축 ═════════════════
def hand_local():
    return (HR * math.cos(H_PHI * DEG), HR * math.sin(H_PHI * DEG))


def front_plan():
    """캠 판 앞으로 돋은 곳(축 허브 + 손잡이 받침)의 평면"""
    hx, hy = hand_local()
    return unary_union([circ(HUB_BOSS, 96), circ(PAD_R, 64, hx, hy)])


@lru_cache(None)
def cam_local():
    plate = cam_outline().difference(circ(BORE_C / 2, 96))
    m = K.prism(plate, CAM_D0, CAM_D1)
    hx, hy = hand_local()
    hub = circ(HUB_BOSS, 96)
    m = m + K.prism(hub.difference(circ(BORE_C / 2, 96)), CAM_D1 - 0.01, HUB_D1 - LIP_T)
    m = m + K.prism(hub.difference(circ(LIP_HOLE / 2, 64)), HUB_D1 - LIP_T - 0.01, HUB_D1)
    m = m + K.prism(circ(PAD_R, 64, hx, hy), CAM_D1 - 0.01, BOSS_D1)
    return m - K.prism(K.fit_hole(hx, hy), HAND_D0, BOSS_D1 + 1.0)


def cam_solid(u_deg, ox=0.0, oy=0.0):
    return cam_local().rotate((0, 0, u_deg)).translate((AX + ox, AY + oy, 0.0))


def cam_print():
    """뒷면이 바닥, 허브·손잡이 받침이 위로 서요"""
    return cam_local().translate((0.0, 0.0, -CAM_D0))


def handle_pos(u_deg):
    t = (H_PHI + u_deg) * DEG
    return (AX + HR * math.cos(t), AY + HR * math.sin(t))


def handle_solid(u_deg, ox=0.0, oy=0.0):
    x, y = handle_pos(u_deg)
    return _sk(x + ox, y + oy, HAND_D0, HANDLE_TIP)


PARTS = [
    dict(file="138-frame.stl", label="받침(판 + 굴대 + 안내 홈과 터널, 한 몸)", count=1, make=frame_print,
         pose="뒤판에 닿는 평평한 뒷면을 바닥에 놓고 굴대가 위로 서게 뽑아요(서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요)"),
    dict(file="138-cam.stl", label="삼날 캠(혹이 셋 난 캠이에요. 판 + 축 허브 + 손잡이 받침, 한 몸)", count=1, make=cam_print,
         pose="뒷면(평평한 판)을 바닥에 놓고 허브(가운데 돋은 기둥)와 손잡이 받침이 위로 서게 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="138-rod.stl", label="막대(머리 달린 납작 막대)", count=1, make=rod_print,
         pose="납작하게 눕혀 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="138-roller.stl", label="굴림 통(바퀴)", count=1, make=roller_print,
         pose="납작하게 눕혀 뽑아요(서포트 없이 뽑혀요)"),
]


# ═════════════════ 무대·꼬치·고리(조립 좌표) ═════════════════
def ax_skewer():
    return _sk(AX, AY, -SK_BACK, AX_SK - SK_BACK)


def ear_skewers():
    return [_sk(x, y, -SK_BACK, EAR_SK - SK_BACK) for x, y in EARS]


def ax_ring():
    return _ring(AX, AY, AX_RING0)


def ear_rings():
    return [_ring(x, y, PT) for x, y in EARS]


def pin_skewer(u):
    return _sk(AX, pin_y(u), BAR_D0, PIN_END)


def pin_ring(u):
    return _ring(AX, pin_y(u), PIN_RING0)


def board_slab():
    return _box3(K.BOARD_X[0], K.BOARD_X[1], K.BOARD_Y[0], K.BOARD_Y[1], -K.BOARD_T, 0.0)


def base_slab():
    return _box3(-120.0, 120.0, 0.0, K.BASE_TOP, -33.0, 63.0)


def statics():
    d = {"뒤판": board_slab(), "바닥판": base_slab(), "받침": frame_solid(), "축 꼬치": ax_skewer(), "축 고리": ax_ring()}
    for i, (s, r) in enumerate(zip(ear_skewers(), ear_rings())):
        d[f"고정 꼬치 {i + 1}"] = s
        d[f"고정 고리 {i + 1}"] = r
    return d


# ═════════════════ 만든 입체로 재는 움직임 ═════════════════
def lift_real(u_deg):
    """만든 캠 입체와 굴림 통 입체로 잰 굴림 통 맨 아래 높이(축 위): 굴림 통을 캠 위에서 내려 처음 닿는 높이"""
    cam = cam_solid(u_deg)
    r0 = roller_local().translate((AX, 0.0, 0.0))
    lo, hi = AY + 5.0, AY + 40.0                  # 굴림 통 가운데 높이 범위: lo 는 겹침, hi 는 떨어짐
    for _ in range(16):
        mid = (lo + hi) / 2
        if _vol(cam, r0.translate((0.0, mid, 0.0))) > 1e-4:
            lo = mid
        else:
            hi = mid
    return hi - AY - R_ROLL


# ═════════════════ 힘: 굴림 통이 캠에 닿는 방향, 구르는 조건, 안내에서 잠김 ═════════════════
R_HOLE = K.TURN_D / 2              # 굴림 통 구멍 반지름(꼬치 위에서 구를 때 마찰 팔)


def mu_tip(mu, R=None):
    """굴림 통이 꼬치 위에서 구를 때 캠 면에서 본 마찰 계수: 꼬치 마찰 × 구멍 반지름 ÷ 굴림 통 반지름. 못 구르면(캠 마찰이 더 작으면) 미끄러짐"""
    R = R_ROLL if R is None else R
    return min(mu * R_HOLE / R, mu)


def dlift(u, R=None, variant="orig"):
    h = math.radians(0.1)
    return (lift(u + h, R, variant) - lift(u - h, R, variant)) / (2 * h)


def guide_sum(cy):
    """막대 핀 높이 cy(축 위)에 걸린 옆 힘 1 을 막대가 안내 벽에 닿는 두 곳(막대 아래 끝 또는 홈 시작, 터널 위 끝)이 받을 때 두 곳 벽 힘의 합"""
    y1, y2 = max(cy - PIN_UP, G_LO), T_HI
    return (abs(y2 - cy) + abs(cy - y1)) / (y2 - y1)


def lock_ratio_at(u, d, mu, mt, R=None, variant="orig"):
    """캠 방향 d(+1 반시계, −1 시계), 캠 각 u(라디안): 막대가 올라가는 자세에서 안내 마찰 ÷ 밀어 올리는 힘의 세로 몫(1 이상이면 잠김).
    막대가 벽에 닿는 두 곳(네 가지 짝 중 힘 균형이 되는 것)을 모두 따져 가장 덜 막히는 짝을 고름. 올라가는 자세가 아니면 None"""
    R = R_ROLL if R is None else R
    rate = dlift(u, R, variant) * d
    if rate <= 1e-6:
        return None
    _, n, pt = contact(u, R, variant)
    t = np.array([n[1], -n[0]])
    cen = np.array([0.0, pt[1] + math.sqrt(max(R ** 2 - pt[0] ** 2, 0.0))])
    vc = d * np.array([-pt[1], pt[0]])
    vt = float((np.array([0.0, rate]) - vc) @ t)
    sg = -1.0 if vt > 0 else 1.0                   # 접선 마찰은 막대 쪽 미끄러짐을 막는 방향
    f = n + sg * mt * t
    if f[1] <= 0:
        return 99.0
    y1 = max(cen[1] - PIN_UP, G_LO)             # 축 위 높이(캠 축이 원점)
    y2 = T_HI
    c = GUIDE_C
    best = []
    for w1, w2 in ((1, -1), (-1, 1), (1, 1), (-1, -1)):
        a = np.array([[-w1, -w2], [-(y1 - cen[1]) * (-w1) - (w1 * c) * (-mu), -(y2 - cen[1]) * (-w2) - (w2 * c) * (-mu)]])
        mom = pt[0] * f[1] - (pt[1] - cen[1]) * f[0]
        try:
            nn = np.linalg.solve(a, -np.array([f[0], mom]))
        except np.linalg.LinAlgError:
            continue
        if (nn < -1e-9).any():
            continue
        best.append(mu * float(nn.sum()) / f[1])
    return min(best) if best else None


def lock_scan(mu, mt, step=1.0, R=None, variant="orig"):
    """한 바퀴를 step 도마다 두 방향으로: 가장 잠기기 쉬운 자세의 (비율, (캠 각, 방향, 압력각))"""
    worst = (0.0, None)
    for k in range(int(round(360.0 / step))):
        u = math.radians(k * step)
        for d in (1, -1):
            r = lock_ratio_at(u, d, mu, mt, R, variant)
            if r is not None and r > worst[0]:
                n = contact(u, R, variant)[1]
                worst = (r, (k * step, d, math.degrees(math.atan2(abs(n[0]), n[1]))))
    return worst


@lru_cache(None)
def lock_mu(step=1.0, R=None, variant="orig"):
    """막대가 안내에서 잠기기 시작하는 마찰 계수(모든 접촉 — 안내 벽, 굴림 통 꼬치 — 같은 계수)"""
    lo, hi = 0.05, 4.0
    if lock_scan(hi, mu_tip(hi, R), step, R, variant)[0] < 1.0:
        return hi, None
    for _ in range(12):
        mid = (lo + hi) / 2
        if lock_scan(mid, mu_tip(mid, R), step, R, variant)[0] >= 1.0:
            hi = mid
        else:
            lo = mid
    return hi, lock_scan(hi, mu_tip(hi, R), step, R, variant)[1]


def max_pressure():
    best = (0.0, 0.0)
    for k in range(720):
        u = math.radians(0.5 * k)
        if abs(dlift(u)) < 0.05:
            continue
        n = contact(u)[1]
        a = math.degrees(math.atan2(abs(n[0]), n[1]))
        if a > best[0]:
            best = (a, 0.5 * k)
    return best


def curve_cmp(R=None, variant="orig"):
    """막대 높이 곡선을 모델 식(kit_tab)과 겹쳐 견줌: (행정, 작은 오름 : 큰 오름, 높이 차 가장 큰 것, 높이 차 제곱 평균의 제곱근)"""
    t, k = lift_tab(R, variant), kit_tab()
    st = float(t.max() - t.min())
    small = float(t[300:360].max() - t.min())      # 150 ~ 180도: 작은 혹
    d = t - k
    return st, small / st, float(np.abs(d).max()), float(np.sqrt((d ** 2).mean()))


# ── 무게·내려옴 ──
def masses():
    """움직이는 것들의 질량(g) 과 막대 판에서 앞쪽으로 떨어진 무게 중심(mm): 막대(머리 포함), 굴림 통, 꼬치(대나무 0.0006 g/mm3), 고리"""
    rod = rod_local().volume() * RHO_PLA * FILL
    rol = roller_local().volume() * RHO_PLA * FILL
    pin = math.pi * (K.SKEWER_D / 2) ** 2 * (PIN_END - BAR_D0) * 0.6e-3
    rng = (_ring(0, 0, 0).volume()) * RHO_PLA * FILL
    z_rod = (BAR_D0 + BAR_D1) / 2
    z_rol = ROLL_D0 + DISC_T / 2
    z_pin = (BAR_D0 + PIN_END) / 2
    z_rng = PIN_RING0 + RING_T / 2
    return dict(rod=(rod, z_rod), roller=(rol, z_rol), pin=(pin, z_pin), ring=(rng, z_rng))


def weight_n():
    return sum(m for m, _ in masses().values()) * 9.81e-3


def tilt_margin(mu):
    """캠이 안 받칠 때(막대가 캠에서 떠서 떨어질 때) 안내를 누르는 것은 앞쪽(굴림 통·꼬치·고리) 무게가 막대를 앞으로 기울이는 돌림힘뿐.
    앞뒤로 막대를 잡는 곳은 터널(앞 지붕)의 아래·위 끝뿐이라 두 곳 사이 = 터널 길이. 돌려주는 것: 무게 ÷ 안내 마찰"""
    ms = masses()
    mt_ = sum(m for m, _ in ms.values())
    zc = (BAR_D0 + BAR_D1) / 2
    mom = sum(m * 9.81e-3 * (z - zc) for k_, (m, z) in ms.items() if k_ != "rod")      # N mm
    span = T_HI - T_LO
    fr = 2 * mu * abs(mom) / span
    return (mt_ * 9.81e-3) / fr, mt_ * 9.81e-3, fr, span


def descend_ratio(mu):
    """막대가 캠에 실려 내려오는 자세(캠이 무게를 다 받는 자세): 캠이 굴림 통을 미는 힘의 옆 몫이 안내 벽을 눌러 생기는 마찰과 무게의 비.
    무게 = 캠 힘의 세로 몫 + 안내 마찰 → 무게 ÷ 안내 마찰 = 1 + (캠 힘 세로 몫) ÷ (안내 마찰). 접선 마찰 방향은 나쁜 쪽. 돌려주는 것: (가장 작은 비, 캠 각, 압력각)"""
    mt = mu_tip(mu)
    worst = (1e9, None, None)
    for k in range(720):
        u = math.radians(0.5 * k)
        if abs(dlift(u)) < 1e-3:
            continue
        _, n, pt = contact(u)
        t = np.array([n[1], -n[0]])
        cy = pt[1] + math.sqrt(max(R_ROLL ** 2 - pt[0] ** 2, 0.0))
        S = guide_sum(cy)
        for s in (1, -1):
            f = n + s * mt * t
            if f[1] <= 0 or abs(f[0]) < 1e-9:
                continue
            r = 1.0 + f[1] / (mu * S * abs(f[0]))
            if r < worst[0]:
                worst = (r, 0.5 * k, math.degrees(math.atan2(abs(n[0]), n[1])))
    return worst


def follow_limit(g=9810.0, margin=5.0):
    """캠 면이 막대에서 내려가는 가속도가 g 의 1/margin 을 넘지 않는 가장 빠른 손 돌리는 빠르기(1초에 몇 바퀴)와, 1초에 한 바퀴일 때의 비율"""
    t = lift_tab()
    n = len(t)
    h = TAU / n
    hpp = (np.roll(t, -1) - 2 * t + np.roll(t, 1)) / h ** 2
    k = int(np.argmin(hpp))
    if hpp[k] >= 0:
        return float("inf"), 0.0, (float(hpp[k]), k * 360.0 / n)
    rps = math.sqrt(g / margin / -hpp[k]) / TAU
    return rps, -hpp[k] * TAU ** 2 / g, (float(hpp[k]), k * 360.0 / n)


# ── 막대를 꽉 붙잡은 채 손잡이를 손 10 뉴턴으로 억지로 돌릴 때 ──
def held_force(pt, n, d, T, mt):
    """막대(굴림 통)를 못 움직이게 잡고 캠을 방향 d 로 돌림힘 T 로 돌릴 때 캠이 굴림 통에 주는 힘(벡터, 뉴턴).
    접선 힘 = 구름 마찰(mt) × 미는 힘, 캠 면이 움직이는 쪽으로 끌림. 캠이 그 방향으로 밀지 못하면 None"""
    v = d * np.array([-pt[1], pt[0]])
    t = np.array([n[1], -n[0]])
    vt = float(v @ t)
    tdir = t * np.sign(vt) if abs(vt) > 1e-12 else np.zeros(2)
    f = n + mt * tdir
    mom = -(pt[0] * f[1] - pt[1] * f[0])
    if abs(mom) < 1e-9:
        return None
    N = -d * T / mom
    if N <= 0:
        return None
    return N * f


@lru_cache(None)
def force_held(mu):
    """한 바퀴 0.5도마다, 두 방향, 막대가 조금이라도 오르는 자리(혹 꼭대기 바로 앞의 거의 평평한 곳까지)에서 쐐기 힘을 잼.
    돌려주는 것: (가장 큰 힘의 크기, 그 힘 벡터, 캠 각, 압력각), 가장 큰 옆 힘(뉴턴)"""
    T = HAND_N * HR
    mt = mu_tip(mu)
    best, lat = (0.0, None, None, None), 0.0
    for k in range(720):
        u = math.radians(0.5 * k)
        dl = dlift(u)
        if abs(dl) < 1e-3:
            continue
        _, n, pt = contact(u)
        for d in (1, -1):
            if dl * d <= 0:
                continue
            F = held_force(pt, n, d, T, mt)
            if F is None:
                continue
            a = math.degrees(math.atan2(abs(n[0]), n[1]))
            if np.hypot(*F) > best[0]:
                best = (float(np.hypot(*F)), F, 0.5 * k, a)
            lat = max(lat, abs(float(F[0])))
    return best, lat


# ── 받침이 뒤판에서 들뜨려 할 때 꼬치가 뽑히는 힘(n134 와 같은 셈: 판 둘레 볼록 껍질의 변 하나를 축으로 앞이 들림) ──
PEG_PULL = 15.0                    # 꼭 끼운 꼬치 하나가 뒤판에서 뽑히기 시작하는 힘(뉴턴)


def peg_xy():
    """받침을 뒤판에 붙잡는 꼬치 자리: 캠 축 꼬치(축 고리가 캠 턱을 거쳐 굴대 앞끝을 막음) + 고정 꼬치"""
    return [(AX, AY)] + list(EARS)


def peg_pull_multi(poly, pegs, loads):
    """loads = [((x, y, d), (Fx, Fy, Fd), (들어오는 x, y))] 가 함께 걸릴 때 판 둘레의 변 하나를 축으로 앞이 들리려 하면
    꼬치가 받는 뽑는 힘(굳은 판이 도는 비례 나눔)의 최댓값, 그 변 번호, 변(a, e)"""
    pts = list(orient(poly.convex_hull, 1.0).exterior.coords)[:-1]
    Fz = sum(F[2] for _, F, _ in loads)
    best = (Fz / len(pegs) if Fz > 0 else 0.0, "앞으로 곧게", None)
    for k in range(len(pts)):
        a = np.array([pts[k][0], pts[k][1], 0.0])
        b = np.array([pts[(k + 1) % len(pts)][0], pts[(k + 1) % len(pts)][1], 0.0])
        e = (b - a) / np.linalg.norm(b - a)
        nrm = np.array([-e[1], e[0]])
        M = sum(float(np.dot(e, np.cross(np.array(P, float) - a, np.array(F, float)))) for P, F, _ in loads)
        if M <= 0:
            continue
        ds = [max(float(np.dot(np.array(h) - a[:2], nrm)), 0.0) for h in pegs]
        den = sum(dd * dd for dd in ds)
        T = M * max(ds) / den if den > 0 else float("inf")
        if T > best[0]:
            best = (T, f"변 {k}", (a, e))
    return best


def frame_load_cases():
    """받침(과 캠·축 꼬치)에 걸리는 힘 묶음. 쥐는 곳은 손잡이 꼬치 끝에서 7.5 mm.
    풀림: 손 10 뉴턴을 10 방향(앞으로 당기기·뒤로 밀기 포함)으로, 손잡이 자리 12곳(30도마다).
    억지로: 막대를 붙잡고 손 10 뉴턴(접선)으로 돌림, 0.5도마다·두 방향·마찰 0.3·0.5 — 캠은 굴림 통에서 되밀림을 받고,
    잡은 손이 막대를 다 받는 때(가)와 세로만 받고 옆 힘은 안내 홈 벽이 받는 때(나)."""
    z_h = HANDLE_TIP - FINGER_LEN / 2
    zc = contact_mid()
    ax = (AX, AY)
    dirs = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1),
            (0.707, 0.707, 0), (-0.707, 0.707, 0), (0.707, -0.707, 0), (-0.707, -0.707, 0)]
    for k in range(12):
        hx, hy = handle_pos(30.0 * k)
        for dv in dirs:
            yield "손 10 뉴턴", [((hx, hy, z_h), tuple(HAND_N * np.array(dv, float)), ax)]
    for mu in MU_LIST:
        mt = mu_tip(mu)
        for k in range(720):
            u = math.radians(0.5 * k)
            dl = dlift(u)
            if abs(dl) < 1e-3:
                continue
            _, n, pt = contact(u)
            hx, hy = handle_pos(0.5 * k)
            t = math.atan2(hy - AY, hx - AX)
            for d in (1, -1):
                if dl * d <= 0:
                    continue
                F = held_force(pt, n, d, HAND_N * HR, mt)
                if F is None:
                    continue
                hand = ((hx, hy, z_h), (-d * HAND_N * math.sin(t), d * HAND_N * math.cos(t), 0.0), ax)
                cam = ((AX + pt[0], AY + pt[1], zc), (-F[0], -F[1], 0.0), ax)
                yield "억지로(가)", [hand, cam]
                py = pin_y(u)
                wall = ((AX, py, (BAR_D0 + BAR_D1) / 2), (F[0], 0.0, 0.0), (AX, py))
                yield "억지로(나)", [hand, cam, wall]


@lru_cache(None)
def peg_worst():
    """돌려주는 것: (가장 큰 뽑는 힘, 변, 묶음 이름, 그 묶음, 들리는 변(a, e)), 묶음별 가장 큰 값"""
    poly = frame_plan()
    worst, per, cases = (0.0, "", "", None, None), {}, {}
    for kind, loads in frame_load_cases():
        T, e, ae = peg_pull_multi(poly, peg_xy(), loads)
        per[kind] = max(per.get(kind, 0.0), T)
        if T >= cases.get(kind, (0.0,))[0]:
            cases[kind] = (T, e, kind, loads, ae)
        if T > worst[0]:
            worst = (T, e, kind, loads, ae)
    return worst, per, cases


def plate_stress():
    """뽑는 힘이 가장 큰 묶음에서 받침 판 굽힘: 들리는 변과 나란한 선으로 판을 1 mm 마다 잘라, 그 선 너머(들리는 변 반대쪽)의
    힘(꼬치가 당기는 힘 + 그 너머로 들어오는 손·캠 힘)이 그 선에 주는 돌림힘을 실제 입체 단면으로 나눔"""
    best = (0.0, 0.0, "")
    for T, _, kind, loads, ae in peg_worst()[2].values():
        if ae is not None:
            sg, s_ = _plate_stress_case(T, loads, ae)
            if sg > best[0]:
                best = (sg, s_, kind)
    return best


def _plate_stress_case(T, loads, ae):
    a, e = ae
    nrm = np.array([-e[1], e[0]])
    pegs = peg_xy()
    ds = [max(float(np.dot(np.array(h) - a[:2], nrm)), 0.0) for h in pegs]
    tp = [T * dd / max(ds) for dd in ds]
    ang = math.degrees(math.atan2(e[1], e[0]))
    fr = frame_solid().translate((-a[0], -a[1], 0.0)).rotate((0.0, 0.0, -ang)).rotate((-90.0, 0.0, 0.0))
    best = (0.0, 0.0)
    for s in np.arange(1.0, max(ds), 1.0):
        m = 0.0
        for dd, t_ in zip(ds, tp):
            if dd > s:
                m -= t_ * (dd - s)
        for P, F, ent in loads:
            if float(np.dot(np.array(ent) - a[:2], nrm)) > s:
                q = np.array(P, float) - np.array([a[0] + nrm[0] * s, a[1] + nrm[1] * s, 0.0])
                m += float(np.dot(e, np.cross(q, np.array(F, float))))
        g = unary_union(_slices(K.D.man_slice(fr, -s)))
        if g.is_empty:
            continue
        sg = abs(m) / _modulus(g)
        if sg > best[0]:
            best = (sg, s)
    return best


# ═════════════════ 자세별 입체(겹침·손가락·조립 길 검사용) ═════════════════
def dyn_bodies(u_deg, dx=0.0, dy=0.0, dd=0.0, ox=0.0, oy=0.0, od=0.0, rx=0.0, ry=0.0):
    """캠 u 도일 때 움직이는 부품 입체. dx·dy·dd: 막대(굴림 통·꼬치·고리 포함)가 안내 속에서 옮겨진 양, ox·oy·od: 캠이 굴대 위에서 옮겨진 양"""
    u = math.radians(u_deg)
    sh = (dx, dy, dd)
    d = {"캠": cam_solid(u_deg, ox, oy).translate((0, 0, od)),
         "막대": rod_solid(u, dx, dy).translate((0, 0, dd)),
         "굴림 통": roller_solid(u, dx + rx, dy + ry).translate((0, 0, dd)),
         "굴림 통 꼬치": pin_skewer(u).translate(sh),
         "굴림 통 고리": pin_ring(u).translate(sh),
         "손잡이": handle_solid(u_deg, ox, oy).translate((0, 0, od))}
    return d


def pair_overlaps(u_degs, **kw):
    """모든 자세에서 움직이는 부품 × (움직이는 부품 + 고정 부품) 겹친 부피 중 가장 큰 것과 쌍 수"""
    st = statics()
    worst, at, n = 0.0, "", 0
    for ud in u_degs:
        dy_ = dyn_bodies(ud, **kw)
        names = list(dy_)
        for i, a in enumerate(names):
            for b in names[i + 1:]:
                v = _vol(dy_[a], dy_[b])
                n += 1
                if v > worst:
                    worst, at = v, f"{a}과 {b}({ud:g}도)"
            for sn, sm in st.items():
                v = _vol(dy_[a], sm)
                n += 1
                if v > worst:
                    worst, at = v, f"{a}과 {sn}({ud:g}도)"
    return worst, at, n


def finger_scan(step=15.0):
    """손잡이 꼬치 끝 15 mm 를 지름 16 mm 원기둥이 감싼 입체가 다른 부품에서 떨어진 거리(가장 가까운 것)와 손잡이의 가장 낮은 높이"""
    st = statics()
    best, near, low = 9e9, "", 9e9
    for k in range(int(360.0 / step)):
        ud = k * step
        hx, hy = handle_pos(ud)
        fg = mf.Manifold.cylinder(FINGER_LEN, FINGER_D / 2, FINGER_D / 2, 48).translate((hx, hy, HANDLE_TIP - FINGER_LEN))
        oth = dict(st)
        oth.update({k_: v for k_, v in dyn_bodies(ud).items() if k_ != "손잡이"})
        for n_, o in oth.items():
            d_ = _dist(fg, o, 30.0)
            if d_ < best:
                best, near = d_, n_
        low = min(low, hy - FINGER_D / 2 - K.BASE_TOP)
    return best, near, low


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


def _modulus(g):
    """단면 g 를 가장 약한 방향으로 굽힐 때의 단면계수(mm 세제곱)"""
    g = affinity.translate(g, -g.centroid.x, -g.centroid.y)
    best = 1e9
    for a in range(0, 180, 15):
        r = affinity.rotate(g, a, origin=(0, 0))
        inertia = 0.0
        for p in getattr(r, "geoms", [r]):
            p = orient(p)
            for ring in [p.exterior] + list(p.interiors):
                c = list(ring.coords)
                for (x0, y0), (x1, y1) in zip(c, c[1:]):
                    inertia += (x0 * y1 - x1 * y0) * (y0 * y0 + y0 * y1 + y1 * y1) / 12.0
        best = min(best, inertia / max(abs(r.bounds[1]), abs(r.bounds[3])))
    return best


def bridge_span(make, dz=0.4, tol=0.45):
    m = make()
    zt = m.bounding_box()[5]
    worst, at, prev, z = 0.0, 0.0, None, dz / 2
    while z < zt:
        sl = K.D.man_slice(m, z)
        if prev is not None:
            u = sl.difference(prev.buffer(tol)).buffer(-0.05)
            if not u.is_empty and u.area > 0.3:
                lo, hi = 0.0, 40.0
                for _ in range(14):
                    mid = (lo + hi) / 2
                    if u.buffer(-mid).is_empty:
                        hi = mid
                    else:
                        lo = mid
                span = 2 * lo + 2 * tol
                if span > worst:
                    worst, at = span, z
        prev = sl
        z += dz
    return worst, at


def extrema(R=None, variant="orig"):
    t = lift_tab(R, variant)
    n = len(t)
    out = []
    for k in range(n):
        a, b, c = t[k - 1], t[k], t[(k + 1) % n]
        if b > a and b >= c:
            out.append(("최고", k * 360.0 / n, float(b)))
        if b < a and b <= c:
            out.append(("최저", k * 360.0 / n, float(b)))
    return out


def solid_radii():
    """만든 캠 입체를 판 가운데 높이에서 잘라, 절점 각마다 축에서 윤곽까지 거리(mm)"""
    sl = K.D.man_slice(cam_local(), (CAM_D0 + HAND_D0) / 2)
    g = max(_slices(sl), key=lambda p: p.area)
    ext = Polygon(g.exterior)
    out = []
    for ang, r0 in NODES:
        ln = LineString([(0.0, 0.0), (60 * math.cos(ang * DEG), 60 * math.sin(ang * DEG))])
        pt = ln.intersection(ext.exterior)
        pts = [pt] if pt.geom_type == "Point" else list(pt.geoms)
        out.append((ang, r0, max(math.hypot(p.x, p.y) for p in pts)))
    return out, float(np.hypot(*np.array(ext.exterior.coords).T).max())


# ═════════════════ 검사 ═════════════════
def check():
    rows = []
    st = statics()
    POSES = list(range(0, 360, 15))

    # 1 꼬치 자리
    names = [K.name_of(AX, AY)] + [K.name_of(x, y) for x, y in EARS]
    ear_wall = min(frame_plan().exterior.distance(Point(x, y)) - K.FIT_D / 2 for x, y in EARS)
    rows.append(K.row(f"꼬치 자리: 캠 축 {AX_H}, 받침 고정 꼬치 {'·'.join(EAR_H)} 가 모두 뒤판 구멍 위(받침은 세 꼬치로 돌지 않게 잡힘), 캠 축은 모델(높이 {MODEL_AY:g})보다 {AY - MODEL_AY:g} mm 올림",
                      names == [AX_H] + list(EAR_H) and ear_wall >= 2.0 and abs(AX) < 1e-9,
                      f"{'·'.join(names)}. 귀 구멍 둘레 살 {ear_wall:.1f} mm. 막대·안내·캠 축이 한 세로선(가로 0)이고 캠 아래 끝은 바닥판 위 {AY - 27.5 - K.BASE_TOP:.1f} mm"))

    # 2 원본 윤곽(만든 입체를 잘라 잼)
    rad, rmax = solid_radii()
    dev = max(abs(r - r0) for _, r0, r in rad)
    rows.append(K.row("원본과 같은 캠 모양: 만든 캠 입체를 잘라 혹 셋·골 셋의 반지름(모델 값에 50 을 곱한 것)을 잼, 바깥 큰 원은 만들지 않음(캠 가장 먼 곳 27.5)",
                      dev < 0.05 and abs(rmax - 27.5) < 0.05,
                      "; ".join(f"{a:g}도 {r:.2f}(모델 {r0:.2f})" for a, r0, r in rad) + f". 가장 큰 차 {dev:.3f} mm, 가장 먼 곳 {rmax:.2f} mm"))

    # 3 움직임을 만든 입체로 재고 모델 곡선과 겹쳐 견줌
    dmax, dat = 0.0, 0
    for ud in range(0, 360, 15):
        d_ = abs(lift_real(ud) - (lift(math.radians(ud)) - ROLL_CLR))
        if d_ > dmax:
            dmax, dat = d_, ud
    stroke, ratio, cmax, crms = curve_cmp()
    kt = kit_tab()
    k_st = float(kt.max() - kt.min())
    k_ratio = float(kt[300:360].max() - kt.min()) / k_st
    ex = extrema()
    mx = [(a, v) for k, a, v in ex if k == "최고"]
    mn = [(a, v) for k, a, v in ex if k == "최저"]
    rows.append(K.row("막대 높이 곡선이 모델(키트 lift138 식)과 같은 꼴: 굴림 통을 캠 입체 위에 내려 닿는 높이를 15도마다 잰 값이 표와 같음, 한 바퀴에 최고 셋(큰 둘·작은 하나)·최저 셋, "
                      "최고 각이 모델과 3도 안, 행정이 모델보다 0.5 mm 넘게 줄지 않음, 작은 오름 : 큰 오름이 모델과 0.03 안",
                      dmax < 0.03 and len(mx) == 3 and len(mn) == 3 and k_st - stroke < 0.5 and abs(ratio - k_ratio) < 0.03
                      and all(min(abs(a - t_) for a, _ in mx) < 3.0 for t_ in (60.0, 165.0, 279.0)),
                      f"입체로 잰 값과 표의 차 가장 큰 것 {dmax:.3f} mm({dat}도). 막대 맨 아래 높이 {LIFT_LO:.2f} ~ {LIFT_HI:.2f}(축 위, 모델 {kt.min():.2f} ~ {kt.max():.2f}), "
                      f"행정 {stroke:.2f} mm(모델 {k_st:.2f}, 설계표의 옛 값 {SHEET_STROKE:.1f} 은 끝을 둥글리기 전 평평한 발 값이라 견주지 않음). "
                      f"작은 오름 : 큰 오름 {ratio:.3f}(모델 {k_ratio:.3f}). 같은 캠 각에서 모델과 높이 차 가장 큰 것 {cmax:.2f} mm, 제곱 평균 {crms:.2f} mm. "
                      f"최고 " + ", ".join(f"{a:.0f}도 {v:.1f}" for a, v in mx) + " / 최저 " + ", ".join(f"{a:.0f}도 {v:.1f}" for a, v in mn)))

    # 4 굴림 통 크기 고르기: 통이 작을수록 곡선은 모델에 가깝지만 잠김이 나빠짐
    rc, rcat = concave_min()
    ideal_lo = min(float(contact_ideal(k * TAU / 720)) for k in range(720))
    loss = LIFT_LO - ROLL_CLR - ideal_lo
    alt = {}
    for R_, var in ((5.5, "orig"), (8.0, "orig"), (R_ROLL, "cut")):
        lm_, _ = lock_mu(2.0, R_, var)
        alt[(R_, var)] = (lm_,) + curve_cmp(R_, var)
    lm9, _ = lock_mu(2.0)
    ok4 = lm9 >= MU_LOCK * 1.1 and all(v[0] < MU_LOCK * 1.1 for v in alt.values())
    rows.append(K.row(f"굴림 통 크기: 원본 곡선에 더 가까운 다른 꼴(작은 통, 골을 통에 맞게 넓힌 캠)은 잠기기 시작하는 마찰이 {MU_LOCK:g} 의 1.1배({MU_LOCK * 1.1:.2f})에 못 미치고, 반지름 {R_ROLL:g} 는 넘음(2도마다 어림)",
                      ok4,
                      f"반지름 {R_ROLL:g}: 잠김 {lm9:.2f}, 행정 {stroke:.2f}, 작은 : 큰 {ratio:.3f}, 모델과 높이 차 제곱 평균 {crms:.2f}. "
                      + "; ".join(f"{'반지름 ' + format(R_, 'g') if var == 'orig' else '반지름 ' + format(R_, 'g') + ' 에 골을 넓힌 캠'}: 잠김 {v[0]:.2f}, 행정 {v[1]:.2f}, 작은 : 큰 {v[2]:.3f}, 제곱 평균 {v[4]:.2f}"
                                   for (R_, var), v in alt.items())
                      + f". 반지름 {R_ROLL:g} 는 가장 좁은 골(캠 {rcat:.0f}도 자리, 곡률 반지름 {rc:.2f} mm)의 마지막 {loss:.2f} mm 에 못 내려가요(점 끝이면 {ideal_lo:.2f}, 여기 {LIFT_LO - ROLL_CLR:.2f})"))

    # 5 이어 돌림·거꾸로
    seq = [lift(math.radians(a)) for a in np.arange(0.0, 1080.0 + 0.01, 0.5)]
    drift = max(abs(seq[k] - seq[k + 720]) for k in range(0, 720))
    spd = np.abs(np.gradient(lift_tab(), math.radians(0.5)))
    rows.append(K.row("이어서 세 바퀴 돌려도 같은 각에서 같은 높이(어긋남 없음), 거꾸로 돌려도 같은 높이를 오감(높이는 캠 각만으로 정해짐), 올라가는 빠르기가 일정하지 않음(변속)",
                      drift < 1e-9 and spd.max() / (stroke * 2 * 3 / TAU) > 1.3,
                      f"세 바퀴 어긋남 {drift:.1e} mm. 캠 1 라디안(57도) 돌 때 막대 높이가 가장 빠르게 {spd.max():.1f} mm, 가장 느릴 때 0 에 가깝게 변해요(한 바퀴 평균은 {stroke * 6 / TAU:.1f} mm). "
                      f"빠른 곳은 평균의 {spd.max() / (stroke * 6 / TAU):.1f}배"))

    # 6 겹침 0
    wv, wat, wn = pair_overlaps(POSES)
    rows.append(K.row("부품끼리 겹침 0(캠 24자세: 캠·막대·굴림 통·굴림 통 꼬치·고리·손잡이를 받침·뒤판·바닥판·꼬치·고리, 서로끼리도)", wv <= 0.01,
                      f"{wn}쌍 재어 겹친 부피 최대 {wv:.4f} 세제곱밀리미터({wat})"))

    # 7 놀음
    PL = GUIDE_C - 0.001
    wv2, wat2, wn2 = 0.0, "", 0
    for ud in range(0, 360, 45):
        for dx_, dd_ in ((PL, 0.0), (-PL, 0.0), (0.0, PL), (0.0, -PL)):
            u = math.radians(ud)
            rod = {"막대": rod_solid(u, dx_, 0.0).translate((0, 0, dd_)), "굴림 통 꼬치": pin_skewer(u).translate((dx_, 0, dd_)), "굴림 통 고리": pin_ring(u).translate((dx_, 0, dd_))}
            for n_, m_ in rod.items():
                for sn, sm in st.items():
                    v = _vol(m_, sm)
                    wn2 += 1
                    if v > wv2:
                        wv2, wat2 = v, f"{n_}과 {sn}"
    PC = CLR - 0.001
    for ud in range(0, 360, 45):
        for ox_, oy_, od_ in ((PC, 0, 0), (-PC, 0, 0), (0, PC, 0), (0, -PC, 0), (0, 0, 0.29), (0, 0, -0.29)):
            cm = dyn_bodies(ud, ox=ox_, oy=oy_, od=od_)
            for n_ in ("캠", "손잡이"):
                for sn, sm in st.items():
                    v = _vol(cm[n_], sm)
                    wn2 += 1
                    if v > wv2:
                        wv2, wat2 = v, f"{n_}과 {sn}"
                for n2 in ("막대", "굴림 통 꼬치", "굴림 통 고리"):
                    v = _vol(cm[n_], cm[n2])
                    wn2 += 1
                    if v > wv2:
                        wv2, wat2 = v, f"{n_}과 {n2}"
    rows.append(K.row(f"놀음에도 안 걸림: 막대는 안내 속에서 가로로·앞뒤로 틈 {GUIDE_C:g} mm 끝까지(4방향), 캠은 굴대 위에서 옆으로 틈 {CLR:g} mm 끝까지·앞뒤로 0.29 mm 6방향으로 옮겨도 받침·막대·고리와 안 겹침(캠과 굴림 통은 닿아서 도는 짝이라 뺌)",
                      wv2 <= 0.01, f"{wn2}쌍 재어 겹친 부피 최대 {wv2:.4f} 세제곱밀리미터({wat2 or '없음'})"))

    # 8 안 끼임
    lm, lat = lock_mu()
    ls = {mu: lock_scan(mu, mu_tip(mu)) for mu in MU_LIST + (MU_LOCK,)}
    pa, paat = max_pressure()
    rows.append(K.row(f"막대가 안내에서 안 끼임(굴림 통 꼬치·안내 벽 모든 접촉 같은 마찰, 막대가 올라가는 모든 자세를 두 방향으로 1도마다, 벽에 닿는 모든 짝): 잠기기 시작하는 마찰 계수가 {MU_LOCK:g} 의 1.1배 이상",
                      lm >= MU_LOCK * 1.1 and all(v[0] < 1.0 for v in ls.values()),
                      f"잠기기 시작하는 마찰 계수 {lm:.2f}(캠 {lat[0]:.0f}도, 압력각 {lat[2]:.0f}도). 마찰 0.3·0.5·{MU_LOCK:g} 에서 가장 나쁜 자세의 (안내 마찰을 미는 힘으로 나눈 값) = "
                      + ", ".join(f"{mu:g}: {v[0]:.2f}" for mu, v in ls.items()) + f"(1 이상이면 끼임). 굴림 통은 꼬치 위에서 구르므로 캠 면 마찰은 마찰에 구멍 반지름 {R_HOLE:.1f} 를 곱해 굴림 통 반지름 {R_ROLL:g} 로 나눈 만큼으로 줄어요. "
                      f"캠이 막대 끝을 미는 압력각은 가장 큰 곳 {pa:.0f}도(캠 {paat:.0f}도)"))

    # 9 제 무게로 내려옴
    wn_ = weight_n()
    tm_ = {mu: tilt_margin(mu) for mu in MU_LIST + (MU_LOCK,)}
    dr_ = {mu: descend_ratio(mu) for mu in MU_LIST + (MU_LOCK,)}
    rps, frac, hpp = follow_limit()
    rows.append(K.row("막대가 원본대로 제 무게로 캠을 따라 내려옴(스프링·고무줄 없음): 캠에서 떴을 때 무게가 안내 마찰의 5배 이상, 캠 면이 내려가는 가속도가 중력의 5분의 1 이하인 빠르기가 1초에 반 바퀴 이상",
                      all(v[0] >= 5.0 for v in tm_.values()) and rps >= 0.5,
                      f"움직이는 부분(막대·머리·굴림 통·꼬치·고리) 무게는 약 {wn_ / 9.81e-3:.1f} g({wn_:.3f} 뉴턴). "
                      f"캠에서 떴을 때 안내를 누르는 것은 앞쪽(굴림 통·꼬치·고리) 무게가 막대를 앞으로 기울이는 돌림힘뿐(앞뒤로 잡는 곳은 터널 아래·위 끝, 사이 {tm_[0.3][3]:.0f} mm): "
                      f"무게 나누기 안내 마찰 = " + ", ".join(f"마찰 {mu:g}: {v[0]:.0f}배" for mu, v in tm_.items()) + ". "
                      f"캠에 실려 내려오는 자세(캠이 무게를 받아 그 옆 힘이 안내를 누름)에서는 = " + ", ".join(f"마찰 {mu:g}: {v[0]:.2f}배(캠 {v[1]:.0f}도, 압력각 {v[2]:.0f}도)" for mu, v in dr_.items())
                      + " — 이 마찰은 캠이 미는 힘에서 생겨 캠 힘과 함께 줄어들어(막대가 캠에서 뜨려 하면 함께 0) 막대를 붙잡지 못하고 늘 1배보다 커요. 막대는 캠이 무게를 덜 받는 만큼 캠 위에 얹혀 내려와요. "
                      f"캠 면이 내려가는 가속도는 1초에 한 바퀴일 때 중력의 {frac:.2f}배, 중력의 5분의 1 이 되는 빠르기는 1초에 {rps:.2f} 바퀴(캠 {hpp[1]:.0f}도 자리에서 가장 급하게 내려감), "
                      f"1초에 {rps * math.sqrt(5.0):.1f} 바퀴보다 빠르면 막대가 캠에서 잠깐 떠요"))
    return rows + check_rest()


# ═════════════════ 손잡이·튼튼함·조립 ═════════════════
def contact_mid():
    """캠과 굴림 통이 닿는 띠의 앞뒤 가운데(d)"""
    return (max(CAM_D0, ROLL_D0) + min(CAM_D1, ROLL_D0 + DISC_T)) / 2


def stress_rows():
    """막대를 꽉 붙잡은 채 손잡이를 손 10 뉴턴으로 억지로 돌릴 때(앞으로·거꾸로, 마찰 0.3·0.5) 힘이 지나가는 길 전체"""
    fh = {mu: force_held(mu) for mu in MU_LIST}
    (fmax, Fv, fat, fpa), _ = max(fh.values(), key=lambda v: v[0][0])
    lat = max(v[1] for v in fh.values())
    zc = contact_mid()
    z_h = HANDLE_TIP - FINGER_LEN / 2
    w_sk = math.pi * K.SKEWER_D ** 3 / 32.0
    # 굴림 통 꼬치(대나무): 막대 앞면에서 닿는 띠 가운데까지 튀어나온 보
    arm_p = zc - BAR_D1
    s_pin = fmax * arm_p / w_sk
    # 받침 굴대(세워 뽑음, 층을 가로지름): 턱 위 굴대 뿌리와 턱 뿌리, 실제 입체를 잘라 단면계수
    fr = frame_solid()
    out = {}
    for nm, d0 in (("굴대", COL_TOP + 0.3), ("턱", PT + 0.3)):
        sl = [q for q in _slices(K.D.man_slice(fr, d0)) if q.distance(Point(AX, AY)) < COL_R]
        w_ = _modulus(sl[0])
        m_ = fmax * (zc - d0) + HAND_N * (z_h - d0)
        out[nm] = (m_ / w_, m_, w_)
    # 굴대 속 축 꼬치: 굴대와 함께 휨 — 굳기 몫만큼
    i_sk = math.pi * K.SKEWER_D ** 4 / 64.0
    i_tube = math.pi * (SHAFT_D ** 4 - K.FIT_D ** 4) / 64.0
    share = E_BAMBOO * i_sk / (E_BAMBOO * i_sk + E_PLA * i_tube)
    s_ax = share * out["굴대"][1] / w_sk
    # 받침 판(눕혀 뽑아 층을 따라감): 꼬치 뽑힘이 가장 큰 묶음에서 들리는 변과 나란히 실제 입체를 잘라 굽힘
    s_plate, at_plate, k_plate = plate_stress()
    # 손잡이 꼬치와 손잡이 받침(세워 뽑음)
    s_hand = HAND_N * (z_h - BOSS_D1) / w_sk
    sl_b = [q for q in _slices(K.D.man_slice(cam_local(), CAM_D1 + 0.3)) if q.distance(Point(*hand_local())) < PAD_R]
    s_boss = HAND_N * (z_h - CAM_D1) / _modulus(sl_b[0])
    # 막대(눕혀 뽑아 층을 따라감): 핀 구멍 옆 두 가닥이 세로 힘을 받음, 핀이 구멍 벽을 누름
    lig = 2 * (BAR_HW - K.FIT_D / 2) * BAR_T
    s_lig = abs(Fv[1]) / lig
    s_bear = fmax / (K.SKEWER_D * BAR_T)
    # 아래 안내 홈 벽(세워 뽑음): 옆 힘이 벽 뿌리를 굽힘(막대 끝 둘레 10 mm 가 받는다고 어림)
    s_wall = lat * ((BAR_D0 + BAR_D1) / 2 - PT) / (10.0 * WALL_G ** 2 / 6.0)
    # 받침을 돌리려는 힘(옆 힘이 핀 높이에서)을 귀 꼬치가 받음, 받침을 앞으로 들뜨게 하는 힘(적기만 함)
    tau = lat * (LIFT_HI + R_ROLL)
    f_ear = tau / min(math.hypot(ex - AX, ey - AY) for ex, ey in EARS)
    s_ear = f_ear * PT / w_sk
    return dict(F=fmax, Fv=Fv, at=fat, pa=fpa, lat=lat, zc=zc, z_h=z_h, pin=s_pin, arm_p=arm_p, shaft=out["굴대"], col=out["턱"], ax=s_ax, share=share,
                plate=s_plate, at_plate=at_plate, k_plate=k_plate, hand=s_hand, boss=s_boss, lig=s_lig, bear=s_bear, wall=s_wall, ear=s_ear, f_ear=f_ear)


def finger_rows():
    gap, near, low = finger_scan(15.0)
    rows = []
    rows.append(K.row(f"손잡이: 꼬치 끝 15 mm 를 지름 16 mm 손가락 통이 감쌀 때 다른 부품에서 {FINGER_GAP:.1f} mm(12 mm 의 1.1배) 이상 떨어짐(15도마다 24자세), 손잡이가 축에서 18 mm 이상, "
                      f"끝이 뒤판 앞면에서 {60 / 1.1:.1f} mm(60 mm 의 1.1분의 1) 이내, 가장 낮을 때 손가락 통이 바닥판 위 {FINGER_GAP:.1f} mm 이상",
                      gap >= FINGER_GAP and HR >= 18.0 and HANDLE_TIP <= 60.0 / 1.1 + 1e-9 and low >= FINGER_GAP,
                      f"가장 가까운 거리 {gap:.1f} mm({near}), 손잡이가 축에서 {HR:g} mm, 끝 {HANDLE_TIP:.1f} mm, 손가락 통 가장 낮은 곳 바닥판 위 {low:.1f} mm"))
    return rows


def gap_rows():
    """닫히는 틈: 움직이는 부품이 다른 부품 쪽으로 다가가 닫히는 곳마다 손가락이 끼는지"""
    # 막대 머리 ~ 터널 위 끝: 머리 밑면 높이를 한 바퀴 내내
    hd = [AY + lift(math.radians(0.5 * k)) + R_ROLL + ROD_UP - (AY + T_HI) for k in range(720)]
    w_ = weight_n()
    # 캠 ~ 바닥판, 캠 ~ 받침의 앞뒤 틈(캠이 받침 위를 지나는 곳)
    cam_low = AY - max(r for _, r in NODES) - K.BASE_TOP
    fr = frame_solid()
    d_gap = min(_dist(cam_solid(ud), fr, 5.0) for ud in range(0, 360, 30))
    # 캠 혹 ~ 굴림 통: 손가락이 끼면 굴림 통이 막대째 들림(누르는 것은 막대 무게뿐)
    return [K.row("닫히는 틈에 손가락이 끼어도 다치지 않음: 막대 머리와 터널 위 끝 사이는 막대 무게로만 닫히고, 캠 혹과 굴림 통 사이에 낀 손가락은 막대를 들어 올릴 뿐이며, "
                  f"캠은 바닥판과 {FINGER_GAP:.1f} mm 넘게 떨어짐(캠은 받침·뒤판과 나란한 판이라 앞뒤 틈이 닫히지 않음)",
                  min(hd) >= -1e-6 and cam_low >= FINGER_GAP and w_ < 0.1,
                  f"머리 밑면과 터널 위 끝 사이 {min(hd):.1f} ~ {max(hd):.1f} mm 를 오가며 닫히는 힘은 막대 무게 {w_:.3f} 뉴턴(캠은 막대를 아래로 당기지 못해요). "
                  f"캠 아래 끝과 바닥판 사이 {cam_low:.1f} mm. 캠 뒷면과 받침(굴대 턱·홈 벽) 사이 가장 좁은 틈 {d_gap:.2f} mm. "
                  f"캠 혹과 굴림 통 사이에 손가락이 들어가면 굴림 통이 막대째 들려요(막대를 누르는 것은 무게 {w_:.3f} 뉴턴과 안내 마찰뿐)")]


def assembly_rows():
    """조립 길: 순서대로 끼울 때 움직이는 길 위에서 겹침이 없는지(1 mm 씩 밀며 재요)"""
    u_rest = 90.0 - 247.0      # 가장 깊은 골(247도)이 위에 오는 캠 자세
    ur = math.radians(u_rest)
    st = statics()
    fr = st["받침"]
    worst, at = 0.0, ""
    cam = cam_solid(u_rest)

    def seg(sol, others, vec, n0, n1, tag):
        nonlocal worst, at
        for k in range(n0, n1 + 1):
            m = sol.translate((vec[0] * k, vec[1] * k, vec[2] * k))
            for nm, o in others.items():
                v = _vol(m, o)
                if v > worst:
                    worst, at = v, f"{tag}과 {nm}(밀기 {k} mm)"

    # 1 캠을 앞에서 굴대에 끼움(받침·귀 꼬치·귀 고리가 먼저 있음)
    others = {"받침": fr, "뒤판": st["뒤판"], "바닥판": st["바닥판"]}
    others.update({k: v for k, v in st.items() if k.startswith("고정")})
    seg(cam, others, (0, 0, 1), 0, 40, "캠 끼움")
    # 2 꼬치를 꽂은 막대를 터널 위에서 아래로 내려 머리가 터널 위에 얹힘(꼬치는 터널 지붕의 틈으로 지나감)
    oth2 = dict(others)
    oth2["캠"] = cam
    rod_pin = rod_solid(ur) + pin_skewer(ur)
    seg(rod_pin, oth2, (0, 1, 0), 0, 100, "꼬치 꽂은 막대 내림")
    # 3 굴림 통을 앞에서 꼬치에 끼움, 고리
    oth3 = {k: v for k, v in oth2.items() if k != "뒤판"}
    oth3["막대"] = rod_solid(ur)
    roll = roller_solid(ur)
    seg(roll, oth3, (0, 0, 1), 0, 30, "굴림 통 끼움")
    oth4 = dict(oth3)
    oth4["굴림 통"] = roll
    seg(pin_ring(ur), oth4, (0, 0, 1), 0, 30, "굴림 통 고리 끼움")
    # 4 축 꼬치·고리·손잡이 꼬치
    oth5 = dict(oth4)
    oth5["굴림 통 꼬치"] = pin_skewer(ur)
    oth5["굴림 통 고리"] = pin_ring(ur)
    seg(ax_skewer(), oth5, (0, 0, 1), 0, 40, "축 꼬치 끼움")
    oth6 = dict(oth5)
    oth6["축 꼬치"] = ax_skewer()
    seg(ax_ring(), oth6, (0, 0, 1), 0, 30, "축 고리 끼움")
    oth7 = dict(oth6)
    oth7["축 고리"] = ax_ring()
    seg(handle_solid(u_rest), oth7, (0, 0, 1), 0, 40, "손잡이 끼움")
    return worst, at


def check_rest():
    rows = []
    s = stress_rows()
    rows += finger_rows()
    top_ok = ROD_TOP_MAX <= 173.0
    rows.append(K.row(f"막대 머리 맨 위(가장 높이 올라갔을 때)가 뒤판 위 끝 173 mm 이내, 막대 머리가 안내 터널 위 끝에 걸려 빠지지 않음(머리 폭 20 이 터널 안 폭 {2 * (BAR_HW + GUIDE_C):.1f} 보다 4 mm 넘게 넓음), "
                      "터널 지붕이 막대 양 가장자리를 2 mm 넘게 덮음",
                      top_ok and 2 * HEAD_HW > 2 * (BAR_HW + GUIDE_C) + 4.0 and BAR_HW - SLOT_HW >= 2.0,
                      f"막대 맨 위 {ROD_TOP_MAX:.1f} mm(한도 173), 머리 폭 {2 * HEAD_HW:g}, 터널 안 폭 {2 * (BAR_HW + GUIDE_C):.1f}, 지붕 틈 폭 {2 * SLOT_HW:.1f}(막대 가장자리를 {BAR_HW - SLOT_HW:.1f} mm 씩 덮음)"))
    # 튼튼함
    lim_pl, lim_up, lim_bo = 15.0 / 1.1, 10.0 / 1.1, SK_LIMIT / 1.1
    ok = (s["pin"] < lim_bo and s["shaft"][0] < lim_up and s["col"][0] < lim_up and s["ax"] < lim_bo and s["plate"] < lim_pl and s["hand"] < lim_bo
          and s["boss"] < lim_up and s["lig"] < lim_pl and s["bear"] < lim_pl and s["wall"] < lim_up and s["ear"] < lim_bo)
    rows.append(K.row(f"막대를 꽉 붙잡은 채 손잡이를 손 10 뉴턴으로 억지로 돌려도(앞으로·거꾸로, 혹 꼭대기 바로 앞의 거의 평평한 비탈까지 한 바퀴 내내, 마찰 0.3·0.5) 힘이 지나가는 길 전체가 버팀: "
                      f"굴림 통 꼬치·축 꼬치·손잡이 꼬치·고정 꼬치(대나무, {lim_bo:.1f} 미만), 굴대·턱·손잡이 받침·홈 벽(층을 가로지름, {lim_up:.1f} 미만), 막대·받침 판(층을 따라감, {lim_pl:.1f} 미만)",
                      ok,
                      f"캠이 굴림 통을 미는 힘 가장 커서 {s['F']:.0f} 뉴턴(옆 {abs(s['Fv'][0]):.0f}, 세로 {abs(s['Fv'][1]):.0f}: 캠 {s['at']:.1f}도, 압력각 {s['pa']:.1f}도 — 혹 꼭대기 바로 앞이라 쐐기처럼 세로 힘이 커요), "
                      f"옆으로 미는 힘은 어디서나 {s['lat']:.1f} 뉴턴 이하(가파른 비탈에서도 손 돌림힘을 닿는 높이로 나눈 만큼). "
                      f"굴림 통 꼬치 {s['pin']:.1f}(막대 앞면에서 닿는 띠 가운데까지 {s['arm_p']:.2f} mm, {K.SKEWER_D:g} mm 꼬치), 굴대 {s['shaft'][0]:.1f}, 턱 뿌리 {s['col'][0]:.1f}, "
                      f"축 꼬치 {s['ax']:.1f}(굴대와 함께 휘어 굽힘의 100 가운데 {s['share'] * 100:.0f} 만), 받침 판 {s['plate']:.1f}(손·억지로 묶음마다 꼬치 뽑힘이 가장 큰 자세에서 들리는 변과 나란히 1 mm 마다 잘라, 가장 큰 곳은 {s['k_plate']} 의 변에서 {s['at_plate']:.0f} mm 안쪽), 손잡이 꼬치 {s['hand']:.1f}, 손잡이 받침 {s['boss']:.1f}, "
                      f"막대 구멍 옆 두 가닥 {s['lig']:.1f}, 핀이 구멍 벽을 누름 {s['bear']:.1f}, 홈 벽 {s['wall']:.1f}, 고정 꼬치 {s['ear']:.1f}(받침을 돌리려는 힘 {s['f_ear']:.1f} 뉴턴) — 모두 1 제곱밀리미터당 뉴턴. "
                      f"원본에는 거꾸로 못 돌게 막는 것이 없어요"))
    (tp, te, tk, _, _), tper, _ = peg_worst()
    rows.append(K.row(f"받침이 뒤판에서 들뜨지 않음: 받침 판 둘레(볼록 껍질)의 어느 변을 축으로 앞이 들리려 해도 꼬치 하나가 받는 뽑는 힘이 {PEG_PULL / 1.1:.1f} 뉴턴({PEG_PULL:g} 뉴턴 나누기 1.1) 아래 — "
                      "손 10 뉴턴을 10 방향(앞으로 당기기 포함)으로 손잡이 자리 12곳에서, 막대를 붙잡고 억지로 돌릴 때(0.5도마다, 두 방향, 마찰 0.3·0.5, 옆 힘을 잡은 손 또는 홈 벽이 받음)",
                      tp < PEG_PULL / 1.1,
                      f"받침을 잡는 꼬치 {1 + len(EARS)}개(캠 축 {AX_H} — 축 고리가 캠 턱을 거쳐 굴대 앞끝을 막음, 고정 {'·'.join(EAR_H)}). 가장 큰 뽑는 힘 {tp:.1f} 뉴턴({tk}, {te}). "
                      f"묶음마다: " + ", ".join(f"{k} {v:.1f}" for k, v in tper.items()) + f" 뉴턴. 받침 판은 축 아래 {PLATE_LO:g} mm 까지 내려와 캠 뒤에 숨어요"))
    # 조립 길
    wv, wat = assembly_rows()
    rows.append(K.row("조립 길(끼우는 순서대로 1 mm 씩 밀며 재요): 캠을 앞에서 굴대에 끼우고, 꼬치를 꽂은 막대를 터널 위에서 내리고(꼬치는 지붕 틈으로), 굴림 통·고리를 앞에서 끼우고, 축 꼬치·고리, 마지막에 손잡이 꼬치, "
                      "가장 깊은 골이 위에 오게 캠을 놓은 자세에서 겹침 없음",
                      wv <= 0.01, f"겹친 부피 최대 {wv:.4f} 세제곱밀리미터({wat or '없음'}). 막대는 머리가 터널 위에 걸린 채 놓이고, 이때 굴림 통은 골 바닥 위 0.05 mm 라 굴림 통을 꼬치에 낄 수 있어요"))
    rows += gap_rows()
    # STL·출력판·받침 없이
    wt = {p_["file"]: _watertight(p_["make"]()) for p_ in PARTS}
    sizes = {}
    for p_ in PARTS:
        bb = p_["make"]().bounding_box()
        sizes[p_["file"]] = (max(bb[3] - bb[0], bb[4] - bb[1]), bb[2])
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄), 256 mm 출력판 안, 바닥 높이 0",
                      all(wt.values()) and all(v[0] <= K.BED - 6 and abs(v[1]) < 1e-6 for v in sizes.values()),
                      ", ".join(f"{k.replace('138-', '').replace('.stl', '')} {'예' if v else '아니오'}({sizes[k][0]:.0f} mm)" for k, v in wt.items())))
    br = {p_["file"]: bridge_span(p_["make"]) for p_ in PARTS}
    rows.append(K.row("받침 없이 뽑힘: 층마다 아래 층 밖으로 나온 부분(공중에 걸친 다리)의 가장 넓은 폭이 10 mm 이하(입체를 0.4 mm 마다 잘라 잼)",
                      all(v[0] <= 10.0 for v in br.values()),
                      ", ".join(f"{k.replace('138-', '').replace('.stl', '')} {v[0]:.1f} mm(뽑는 높이 {v[1]:.1f})" for k, v in br.items())))
    # 벽
    cam_mid = K.D.man_slice(cam_local(), (CAM_D0 + CAM_D1) / 2)
    cam_front = K.D.man_slice(cam_local(), (CAM_D1 + HUB_D1 - LIP_T) / 2)
    frm = K.D.man_slice(frame_solid(), PT + 1.0)
    frm_t = K.D.man_slice(frame_solid(), (TUN_TOP + TUN_ROOF) / 2)
    thin = {"받침 판": K.D.thin_area(frame_plan(), 2.0), "받침 안내 벽": K.D.thin_area(frm, 2.0), "터널 지붕": K.D.thin_area(frm_t, 2.0),
            "캠 판": K.D.thin_area(cam_mid, 2.0), "캠 허브·손잡이 받침": K.D.thin_area(cam_front, 2.0), "막대": K.D.thin_area(rod_plan(), 2.0),
            "굴림 통": K.D.thin_area(circ(R_ROLL, 128).difference(K.turn_hole()), 2.0), "굴림 통 허브": K.D.thin_area(circ(HUB_R, 96).difference(K.turn_hole()), 2.0)}
    w_min = {"받침": K.min_wall(frame_plan()), "캠 판": K.min_wall(cam_mid), "캠 허브·손잡이 받침": K.min_wall(cam_front), "막대": K.min_wall(rod_plan()),
             "굴림 통 허브": HUB_R - K.TURN_D / 2}
    wmv = [v for v in w_min.values() if v is not None]
    rows.append(K.row("벽 두께 2 mm 이상(2 mm 보다 얇은 곳 넓이 0, 구멍과 바깥 사이 가장 얇은 곳 2 mm 의 1.1배 이상)",
                      all(v < 0.5 for v in thin.values()) and all(v >= 2.2 for v in wmv),
                      "얇은 곳 넓이(제곱밀리미터): " + ", ".join(f"{k} {v:.1f}" for k, v in thin.items()) + ". 구멍 둘레 가장 얇은 벽: " + ", ".join(f"{k} {v:.1f}" for k, v in w_min.items() if v is not None) + " mm"))
    # 꼬치
    lens_ok = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS)
    sk_txt = GUIDE["steps"][0]
    tot = {}
    for s_ in SKEWERS:
        tot[s_["len"]] = tot.get(s_["len"], 0) + s_["count"]
    beyond = {"고정 꼬치": (EAR_SK - SK_BACK) - (PT + RING_T), "축 꼬치": (AX_SK - SK_BACK) - (AX_RING0 + RING_T), "굴림 통 꼬치": PIN_END - (PIN_RING0 + RING_T)}
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상, 뒤판 앞면에서 앞으로 내민 길이 60 mm 이내, 꼬치 자르기 글의 길이·개수가 표와 같음, 뒤판 뒤로 2 mm 나옴, 모든 꼬치가 고리 앞으로 4.5 mm 이상 나옴",
                      lens_ok and HANDLE_TIP <= 60.0 and all(f"{ln} mm {c}개" in sk_txt for ln, c in tot.items()) and abs(SK_BACK - K.BOARD_T - 2.0) < 1e-9
                      and all(v >= 4.5 for v in beyond.values()),
                      f"손잡이 {H_SK} mm(끝 {HANDLE_TIP:.1f}), 축 꼬치 {AX_SK} mm(앞끝 {AX_SK - SK_BACK:g}), 고정 꼬치 {EAR_SK} mm(앞끝 {EAR_SK - SK_BACK:g}), 굴림 통 꼬치 {PIN_SK} mm(막대 뒷면 {BAR_D0:g} 에서 {PIN_END:.1f}). "
                      "고리 앞으로 나온 길이: " + ", ".join(f"{k} {v:.1f} mm" for k, v in beyond.items())))
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [r_[0] + " " + r_[2] for r_ in rows]
    bad = [x for x in ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "e-", "MPa") if any(x in t for t in texts)]
    rows.append(K.row("학생 글(검사 글 포함)에 화살표·곱셈·나눗셈·지름 기호·세제곱·퍼센트 같은 기호가 없음", not bad, "없음" if not bad else f"있음: {bad}"))
    return rows


# ═════════════════ 학생 글 ═════════════════
STROKE_TXT = f"{LIFT_HI - LIFT_LO:.1f}"
_ex = extrema()
N_UP = len([1 for k, _, _ in _ex if k == "최고"])

GUIDE = dict(
    principle="아래의 캠(돌면 가장자리가 둥글게 튀어나와 위에 얹힌 것을 밀어 올리는 판)을 손잡이로 돌려요. 그러면 캠 위에 얹힌 막대가 위아래로 움직여요. "
              f"이 캠은 혹(튀어나온 곳)이 셋이에요. 큰 혹 둘과 작은 혹 하나예요. 그래서 한 바퀴를 돌리면 막대가 {N_UP}번 올라갔다 내려와요(큰 오름 둘, 작은 오름 하나). "
              "막대 끝에는 굴림 통(굴러서 캠에 닿는 작은 바퀴)이 달려 있어요. "
              f"굴림 통 가운데는 캠 축에서 가장 낮을 때 {LIFT_LO + R_ROLL - ROLL_CLR:.1f} mm 위, 가장 높을 때 {LIFT_HI + R_ROLL - ROLL_CLR:.1f} mm 위에 와요. 그래서 오르내리는 거리(행정)는 {STROKE_TXT} mm 예요. "
              "혹의 비탈(기울어진 면)이 급한 곳에서는 막대가 빨리 오르고, 혹 꼭대기나 골(움푹 들어간 곳) 바닥 근처에서는 거의 멈춰요. 그래서 일정한 속도로 캠을 돌려도 막대의 속도는 계속 변해요. "
              "책의 그림처럼 막대는 스프링 없이 제 무게로만 내려와요. 그래서 뒤판을 세워서 써요(다 만든 뒤에 눕히면 막대가 캠을 따라 내려오지 않아요). "
              "막대는 받침의 안내(막대를 위아래로만 움직이게 잡는 홈과 터널)를 지나요. 손잡이를 거꾸로 돌려도 같은 높이를 오르내려요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {AX_SK} mm 1개, {H_SK} mm 1개, {EAR_SK} mm 3개예요({EAR_SK} mm 둘은 받침 고정용, 하나는 굴림 통용). 자른 끝은 사포로 매끈하게 다듬어요. 무대를 뒤로 눕혀 뒤판이 위를 보게 놓아요.",
        f"받침의 평평한 뒷면을 뒤판에 대요. 굴대(가운데에 구멍이 있는 짧은 기둥)가 {AX_H} 구멍에 오게 해요. 받침 양옆의 귀(꼬치 구멍이 난 팔 끝) 중 왼쪽 귀 구멍은 {EAR_H[0]} 구멍에, 오른쪽 귀 구멍은 {EAR_H[1]} 구멍에 맞춰요. "
        f"{EAR_SK} mm 꼬치를 두 귀 구멍으로 하나씩 끝까지 꽂아요. 얇은 고리(꼬치가 빠지지 않게 막는 고리)를 꼬치마다 하나씩, 받침 앞면에 닿게 끼워요.",
        "캠을 앞에서 굴대에 끼워 끝까지 밀어요. 손잡이 받침(캠 앞에 작게 돋은 기둥)이 앞에서 보아 왼쪽 아래를 향하게 해요. 그러면 캠의 가장 깊은 골이 위로 와요. 손으로 돌려 보아 가볍게 돌아야 해요.",
        f"막대를 책상 위에 뒷면(평평하고 아무것도 없는 면)이 아래로 가게 눕혀요. {PIN_SK} mm 꼬치를 막대 아래 끝의 구멍에 위에서 꽂아요. 꼬치 끝이 책상에 닿을 때까지 밀면, 꼬치 끝이 막대 뒷면과 나란해져요.",
        "막대를 머리가 위, 꼬치가 앞을 보게 들어요. 그리고 안내 터널(받침 위쪽의 지붕 달린 길) 위에서 아래로 넣어요. 꼬치는 터널 지붕 가운데의 좁은 틈으로 지나가요. 머리(위쪽의 넓은 판)가 터널 위에 걸릴 때까지 내려요.",
        "굴림 통을 앞에서 꼬치에 끼워 막대 앞까지 밀어요. 굴림 통이 꼬치 위에서 가볍게 돌아야 해요. 꼬치에 얇은 고리를 끼워 굴림 통 앞에 닿을 듯 말 듯하게 밀어요(종이 세 장 틈).",
        f"{AX_SK} mm 꼬치를 앞에서 굴대 속으로 {AX_H} 구멍까지 끝까지 꽂아요. 꼬치에 얇은 고리를 하나 끼워 캠 허브(캠 가운데에서 앞으로 돋은 곳) 앞에 닿을 듯 말 듯하게 밀어요(종이 세 장 틈). 캠이 가볍게 돌아야 해요.",
        f"{H_SK} mm 꼬치를 손잡이 받침의 구멍에 바닥에 닿을 때까지({BOSS_D1 - HAND_D0:g} mm) 꽂아요. 이 꼬치가 손잡이예요.",
        "무대를 일으켜 뒤판을 세워요(눕히면 막대가 제 무게로 내려오지 않아요). 손잡이를 천천히 돌려요. "
        f"큰 혹이 굴림 통 밑으로 오면 막대가 가장 낮을 때보다 {STROKE_TXT} mm 가까이 높이 올라가요. 골이 오면 내려와요. 거꾸로도 돌려 봐요. 막대를 손으로 붙잡은 채 억지로 돌리지 않아요.",
    ],
    ask=["손잡이를 한 바퀴 돌리는 동안 막대는 몇 번 올라갔다 내려오나요? 그중 높이가 가장 높이 올라가는 때는 캠에서 어떤 부분이 굴림 통 밑에 있을 때인가요?",
         "손잡이를 같은 빠르기로 돌려도 막대는 어떤 때는 빨리, 어떤 때는 천천히 움직여요. 캠 모양의 어디에서 빨라지고 어디에서 느려질까요?",
         "무대를 눕혀 놓고 돌리면 막대는 왜 캠을 따라 내려오지 않을까요? 막대를 내려오게 하는 힘이 무엇이었는지 생각해 봐요."],
    simplify=[
        "모델(책의 기계를 본뜬 3D 설계)과 같은 것은 이래요. 캠 모양(큰 혹 둘의 반지름 27.5 mm, 작은 혹 19 mm, 골 12.5·12.5·14.5 mm, 혹과 골의 자리 30·90·171·247·285·329도)이 같아요. "
        "캠이 시계 반대 방향으로 도는 것, 막대가 캠 위에 제 무게로 얹히는 것, 막대가 안내 둘에 끼워져 위아래로만 움직이는 것, 스프링이 없는 것도 같아요. 모델의 큰 바깥 원은 만들기 위한 보조선이라 만들지 않았어요.",
        "막대가 내려오는 것은 책의 그림과 모델처럼 무게에 맡겼어요. 눕혀도 되게 하려면 막대를 캠에 붙잡아 두는 꼴이 있어야 해요. 그런데 부품을 늘리지 않고는 넣을 수 없어요. "
        "캠 반대쪽에 짝 굴림 통(굴림 통과 마주 보는 또 하나의 통)을 달면 두 통 사이 거리가 늘 같아야 해요. 그런데 이 캠은 축을 지나는 지름(맞은편 두 점 사이의 거리)이 약 28 mm 에서 50 mm 까지 바뀌어요. "
        "굴림 통이 다니는 홈을 캠에 파면 홈 바깥 테 때문에 캠 반지름이 27.5 mm 에서 48 mm 쯤으로 커져요. 그러면 캠이 바닥판에 4 mm 까지 다가가고, 캠 축을 올리면 막대 머리가 뒤판 위로 나가요. 홈 앞을 덮는 판이 굴림 통도 가려요.",
        f"막대 끝은 지름 {2 * R_ROLL:g} mm 굴림 통으로 바꿨어요. 모델의 가는 막대 끝(폭 3.75 mm)을 그대로 뽑으면, 끝이 캠 면에서 미끄러지는 마찰 때문에 막대가 안내에서 끼어 멈춰요. 굴림 통은 꼬치 위에서 굴러서 이 마찰을 3분의 1 이하로 줄여요. "
        f"굴림 통이 작을수록 모델의 움직임에 가깝지만, 반지름 5.5 mm 로 줄이면 캠이 굴림 통을 더 비스듬히 밀어 막대가 끼기 쉬워져요. 그래서 끼지 않는 가장 작은 크기로 골랐어요. "
        f"대신 굴림 통이 캠의 가장 좁은 골(움푹한 곳의 둥글기 반지름 {concave_min()[0]:.1f} mm)보다 커서, 골 바닥의 마지막 {LIFT_LO - ROLL_CLR - min(contact_ideal(k * TAU / 720) for k in range(720)):.1f} mm 에는 못 내려가요. "
        f"그래서 오르내리는 거리가 모델 15.0 mm 에서 {STROKE_TXT} mm 로 조금 줄어요. 작은 오름과 큰 오름의 비는 모델과 거의 같아요.",
        "캠의 축은 받침과 한 몸인 굴대예요(굴대는 부품이 그 둘레를 도는 짧은 기둥). 꼬치가 굴대 속을 지나 뒤판에 꽂히고, 꼬치 앞 고리가 캠이 앞으로 빠지지 않게 막아요. "
        "안내 둘도 받침과 한 몸이에요. 아래 안내는 앞이 트인 홈이에요. 위 안내는 지붕 가운데에 좁은 틈이 난 터널이에요. 막대의 머리가 터널 위에 걸려 막대가 빠지지 않아요.",
        f"손잡이는 모델에 없어요. 캠의 큰 혹 위에 작은 받침을 돋우고 꼬치 손잡이를 꽂았어요. 손잡이를 캠 축에서 {HR:g} mm 떨어진 곳에 둬서, 손가락이 캠이나 막대에 닿지 않게 했어요.",
        f"무대에서는 모델보다 캠 축을 5 mm 높였어요(모델 55 mm 높이 대신 구멍 {AX_H} 의 60 mm). 구멍 위에 맞추려는 거예요. 위로 {ROD_TOP_MAX:.0f} mm 까지 올라가는 막대 머리가 뒤판 위 끝 173 mm 안에 들어와요.",
    ],
    note="받침은 뒤판에 닿는 뒷면을 바닥에 놓고 굴대가 위로 서게 뽑아요. 캠은 평평한 판 쪽(뒷면)을 바닥에 놓아서 허브와 손잡이 받침이 위로 서게 뽑아요. 막대와 굴림 통은 눕혀서 뽑아요. 모두 서포트 없이 뽑혀요. "
         "막대가 터널과 홈 안에서 가볍게 미끄러지고 굴림 통이 꼬치 위에서 가볍게 돌아야 해요. 빡빡하면 안쪽을 사포로 살짝 다듬어요. 채움(속을 채우는 비율) 20퍼센트 이상, 벽 3겹(바깥 테두리를 세 번 찍는 두께)으로 해요. "
         "굴대는 세워서 뽑아요. 힘이 층과 층 사이로 지나가면 약하니, 벽 3겹이 꼭 필요해요.",
)


# ═════════════════ 그림 ═════════════════
C_CAM = ("#cfe5ff", "#1d4ed8")
C_FRAME = ("#d3f0da", "#15803d")
C_SK = ("#d9b47a", "#6b4f2a")
C_RING = ("#dbe3ec", "#64748b")
U_FIG = -60.0           # 그림의 캠 자세


def side_sec(m, x0):
    """x = x0 에서 세로로 자른 모습: 가로 = 앞뒤 d(오른쪽이 앞), 세로 = y"""
    return K.D.man_slice(m.translate((-x0, 0.0, 0.0)).rotate((0.0, 90.0, 0.0)), 0.0)


def frame2d():
    w = unary_union(_slices(K.D.man_slice(frame_solid(), (PT + GROOVE_TOP) / 2)) + _slices(K.D.man_slice(frame_solid(), (TUN_TOP + TUN_ROOF) / 2)))
    return unary_union([frame_plan(), w])


def cam_plan_local():
    return unary_union([cam_outline(), front_plan()]).difference(circ(LIP_HOLE / 2, 64)).difference(K.fit_hole(*hand_local()))


def cam2d(u):
    return affinity.translate(affinity.rotate(cam_plan_local(), u, origin=(0, 0)), AX, AY)


def rod2d(u):
    return affinity.translate(rod_plan(), AX, pin_y(math.radians(u)))


def roll2d(u):
    return circ(R_ROLL, 128, AX, pin_y(math.radians(u)))


def ring2d(x, y):
    return circ(K.RING_OD / 2, 48, x, y).difference(circ(K.RING_D / 2, 32, x, y))


def draw_lift_chart(f, x0, y0, w, h, curves, title):
    """막대 높이 곡선 그래프(픽셀 상자 x0, y0, w, h). curves = [(0.5도마다 720개 높이, 색, 점선, 이름)]"""
    vals = [v for c in curves for v in c[0]]
    lo, hi = math.floor(min(vals)), math.ceil(max(vals))
    pl, pt, pr, pb = 46, 24, 12, 20
    fx, fy, fw, fh = x0 + pl, y0 + pt, w - pl - pr, h - pt - pb
    f.raw(f"<rect x='{fx:.1f}' y='{fy:.1f}' width='{fw:.1f}' height='{fh:.1f}' fill='none' stroke='#94a3b8'/>")
    f.text(x0, y0 + 12, title, "t", "start", px=True)
    for deg in range(0, 361, 90):
        anchor = "start" if deg == 0 else ("end" if deg == 360 else "middle")
        f.text(fx + fw * deg / 360.0, fy + fh + 14, f"캠 {deg}도", "s", anchor, px=True)
    v = lo
    while v <= hi:
        f.text(fx - 6, fy + fh * (hi - v) / (hi - lo) + 4, f"{v} mm", "s", "end", px=True)
        v += max(1, math.ceil((hi - lo) / 4))
    for ys, color, dash, _ in curves:
        pts = " ".join(f"{fx + fw * i * 0.5 / 360.0:.1f},{fy + fh * (hi - ys[i]) / (hi - lo):.1f}" for i in range(0, 720, 2))
        da = f" stroke-dasharray='{dash}'" if dash else ""
        f.raw(f"<polyline points='{pts}' fill='none' stroke='{color}' stroke-width='1.6'{da}/>")
    lx, ly = x0 + pl, y0 + h + 14
    for _, color, dash, label in curves:
        da = f" stroke-dasharray='{dash}'" if dash else ""
        f.raw(f"<line x1='{lx:.1f}' y1='{ly:.1f}' x2='{lx + 24:.1f}' y2='{ly:.1f}' stroke='{color}' stroke-width='1.6'{da}/>")
        f.text(lx + 29, ly + 4, label, "s", "start", px=True)
        lx += 200


def draw():
    out = []
    f = K.Fig(1000, 820)
    sc = 3.6
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 가운데를 세로로 자른 모습(오른쪽)", "h", "start", px=True)
    oy = 56 + 173.0 * sc
    f.at(250, oy, sc)
    f.board(cols=("F", "P"), rows=(1, 15))
    u = U_FIG
    py_ = pin_y(math.radians(u))
    f.path(frame2d(), C_FRAME[0], C_FRAME[1], 1.2, 0.9)
    f.printed(rod2d(u), 0.95)
    f.path(cam2d(u), C_CAM[0], C_CAM[1], 1.1, 0.6)
    f.path(roll2d(u), "#fde7c8", "#d97706", 1.1, 0.7)
    f.path(circ(K.SKEWER_D / 2 + 0.4, 24, AX, py_), "#c8a165", "#6b4f2a", 1.0)
    f.path(ring2d(AX, py_), C_RING[0], C_RING[1], 1.0)
    for ex_, ey_ in EARS:
        f.path(ring2d(ex_, ey_), C_RING[0], C_RING[1], 1.0)
    f.path(ring2d(AX, AY), C_RING[0], C_RING[1], 1.0)
    hx, hy = handle_pos(u)
    f.path(circ(K.SKEWER_D / 2 + 0.4, 24, hx, hy), "#c8a165", "#6b4f2a", 1.0)
    f.path(circ(HR, 128, AX, AY), "none", "#94a3b8", 0.8, 1.0, "2 3")
    f.skewer_end(AX, AY, name=AX_H, dy=-14.0)
    for (ex_, ey_), nm in zip(EARS, EAR_H):
        f.skewer_end(ex_, ey_, name=nm, dy=-12.0)
    f.arc_arrow(AX, AY, 33.0, 150, 215)
    f.label(hx, hy, hx + 30.0, hy - 24.0, "손잡이 꼬치", "start")
    f.label(AX - 14.0, AY - 12.0, AX - 40.0, AY - 30.0, "삼날 캠", "end")
    f.label(AX + 7.0, py_ + 5.0, AX + 40.0, py_ + 12.0, "굴림 통", "start")
    f.label(AX + 6.0, AY + T_HI + HEAD_H + 8.0, AX + 40.0, AY + T_HI + 14.0, "막대 머리", "start")
    f.label(AX + HALF_W, AY + (T_LO + T_HI) / 2, AX + 40.0, AY + (T_LO + T_HI) / 2 - 6.0, "안내 터널", "start")
    f.label(AX + HALF_W, AY + 20.0, AX + 40.0, AY + 30.0, "안내 홈", "start")
    f.text(AX - 33.0, AY + 30.0, "반시계", "s", "end")
    # 옆 자름면
    s2 = 3.6
    ox2 = 560
    f.at(ox2, oy, s2)
    f.text(ox2 - 40, 50, "가운데를 세로로 자른 모습(왼쪽이 뒤판)", "t", "start", px=True)
    f.path(box(-K.BOARD_T, 0.0, 0.0, 173.0), "#e8d3b0", "#9a7b4f", 1.0)
    for g_ in _slices(side_sec(frame_solid(), AX)):
        f.path(g_, C_FRAME[0], C_FRAME[1], 1.0, 0.95)
    for g_ in _slices(side_sec(cam_solid(u), AX)):
        f.path(g_, C_CAM[0], C_CAM[1], 1.0, 0.95)
    for g_ in _slices(side_sec(rod_solid(math.radians(u)), AX)):
        f.printed(g_, 0.95)
    for g_ in _slices(side_sec(roller_solid(math.radians(u)), AX)):
        f.path(g_, "#fde7c8", "#d97706", 1.0, 0.9)
    f.path(side_sec(ax_skewer(), AX), C_SK[0], C_SK[1], 1.0)
    f.path(side_sec(pin_skewer(math.radians(u)), AX), C_SK[0], C_SK[1], 1.0)
    for g_ in _slices(side_sec(ax_ring(), AX)) + _slices(side_sec(pin_ring(math.radians(u)), AX)):
        f.path(g_, C_RING[0], C_RING[1], 1.0)
    f.label(-3.0, 30.0, -5.0, 52.0, "뒤판", "start", "s")
    f.label(AX_SK - SK_BACK, AY, AX_SK - SK_BACK + 4.0, AY - 12.0, "축 꼬치", "start", "s")
    f.label(PT / 2, AY - 12.0, 10.0, AY - 40.0, "받침 판", "start", "s")
    f.label((ROLL_D0 + ROLL_D1) / 2, py_ - R_ROLL, 26.0, py_ - R_ROLL - 14.0, "굴림 통", "start", "s")
    f.label(PIN_END, py_, PIN_END + 4.0, py_ + 12.0, "굴림 통 꼬치", "start", "s")
    f.label(TUN_ROOF, AY + T_HI - 6.0, TUN_ROOF + 6.0, AY + T_HI + 8.0, "터널 지붕", "start", "s")
    y_note = oy + 36
    K.notes(f, y_note, [
        "초록 = 받침(굴대·안내 홈·터널·귀가 한 몸), 파랑 = 삼날 캠(허브·손잡이 받침 포함), 주황 빗금 = 막대(머리 포함), 연한 주황 = 굴림 통, 회색 동그라미 = 멈춤 고리, 갈색 = 꼬치.",
        f"꼬치 끝(파란 글자 = 꽂는 구멍): 캠 축 {AX_H}({AX_SK} mm), 받침 고정 {'·'.join(EAR_H)}({EAR_SK} mm 둘), 굴림 통 꼬치({PIN_SK} mm), 손잡이({H_SK} mm). 회색 점선 동그라미 = 손잡이가 도는 길(축에서 {HR:g} mm).",
        f"캠은 반시계로 돌아요(빨간 화살표). 한 바퀴에 막대는 {N_UP}번 올랐다 내려와요. 오르내리는 거리 {STROKE_TXT} mm. 뒤판을 세워서 써요.",
    ], x=20)
    f.h = y_note + 3 * 18 + 24
    out.append(f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림"))
    out.append(draw_parts())
    out.append(draw_steps())
    return out


def draw_parts():
    f = K.Fig(1000, 1000)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(모두 {sum(p['count'] for p in PARTS)}개)와 꼬치 자르기 표", "h", "start", px=True)
    s1 = 2.0
    f.text(20, 58, "① 받침 1개 (뒷면이 바닥, 굴대가 위)", "t", "start", px=True)
    f.at(140, 90 + 58 * s1, s1)
    fp = affinity.translate(frame2d(), -AX, -AY - 30.0)
    f.path(fp, C_FRAME[0], C_FRAME[1], 1.1)
    f.path(circ(SHAFT_D / 2, 64, 0.0, -30.0), "#bbf7d0", C_FRAME[1], 1.1)
    f.path(circ(K.FIT_D / 2, 32, 0.0, -30.0), "#ffffff", C_FRAME[1], 0.9)
    for x_, y_ in EARS:
        f.path(circ(K.FIT_D / 2, 32, x_ - AX, y_ - AY - 30.0), "#ffffff", C_FRAME[1], 0.9)
    f.text(20, 90 + (88.0 + PLATE_LO + 2.0) * s1 + 22, f"판 두께 {PT:g} mm, 굴대 지름 {SHAFT_D:g} mm(높이 {SHAFT_TIP:g}), 안내 터널 폭 {2 * (BAR_HW + GUIDE_C):.1f} mm", "s", "start", px=True)
    s2 = 2.5
    x3, y3 = 700, 190
    f.text(520, 58, "② 삼날 캠 1개 (뒷면이 바닥, 허브와 손잡이 받침이 위)", "t", "start", px=True)
    f.at(x3, y3, s2)
    f.path(cam_outline().difference(circ(BORE_C / 2, 96)), C_CAM[0], C_CAM[1], 1.0)
    f.path(front_plan().difference(circ(LIP_HOLE / 2, 64)).difference(K.fit_hole(*hand_local())), "#a5c8fb", C_CAM[1], 1.0)
    f.text(x3, y3 + 60 * s2 + 10, f"캠 판 두께 {CAM_D1 - CAM_D0:.1f} mm, 가운데 구멍 지름 {BORE_C:g} mm, 허브는 앞으로 {HUB_D1 - CAM_D1:.1f} mm, 손잡이 받침은 {BOSS_D1 - CAM_D1:.1f} mm 더 서요", "s", px=True)
    x4, y4 = 140, 540
    f.text(20, 420, "③ 막대 1개 (눕혀서)   ④ 굴림 통 1개 (눕혀서)", "t", "start", px=True)
    f.at(x4, y4, 2.2)
    f.printed(affinity.translate(rod_plan(), 0.0, -ROD_UP / 2), 0.95)
    f.text(x4 + 40, y4 - 5, f"막대 길이 {ROD_UP + PIN_UP + HEAD_H:.0f} mm, 폭 {2 * BAR_HW:g} mm, 머리 폭 {2 * HEAD_HW:g} mm, 두께 {BAR_T:g} mm", "s", "start", px=True)
    f.at(x4 + 420, y4 - 20, 2.2)
    f.path(circ(R_ROLL, 128).difference(circ(K.TURN_D / 2, 48)), "#fde7c8", "#d97706", 1.0)
    f.path(circ(HUB_R, 96).difference(circ(K.TURN_D / 2, 48)), "#fbd5a5", "#d97706", 1.0)
    f.text(x4 + 380, y4 + 38, f"굴림 통 지름 {2 * R_ROLL:g} mm, 구멍 지름 {K.TURN_D:g} mm", "s", "start", px=True)
    x0, y0 = 20, 680
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 32 + 44 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개" + (f": {', '.join(sk['at'])} 구멍" if sk["at"] else ": " + sk.get("where", "")), "t", "start", px=True)
        f.text(x0 + 8, yy + 18, sk["use"], "s", "start", px=True)
    yb = y0 + 32 + 44 * len(SKEWERS) + 10
    f.text(x0, yb, f"멈춤 고리(공용) 얇은 것 2 mm: {RINGS[2]}개(고정 꼬치 둘, 굴림 통 꼬치, 축 꼬치). 두꺼운 것: 없음. 더 살 것: 없음.", "t", "start", px=True)
    # 막대 높이 곡선: 모델과 겹쳐 견줌
    curves = [(list(kit_tab()), "#64748b", "5 3", "모델(가는 반원 끝)"), (list(lift_tab()), "#d97706", None, f"이 장치(굴림 통 반지름 {R_ROLL:g})")]
    draw_lift_chart(f, 520, 610, 460, 220, curves, "막대 높이(캠 축 위) 한 바퀴: 모델과 견줌")
    f.h = max(yb, 610 + 220 + 14) + 40
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    u = -157.0           # 가장 깊은 골이 위로 오는 캠 자세
    fr = frame2d()
    cam = cam2d(u)
    rod = rod2d(u)
    roll = roll2d(u)
    py_ = pin_y(math.radians(u))
    pinc = circ(K.SKEWER_D / 2 + 0.4, 24, AX, py_)
    pr = ring2d(AX, py_)
    axc = circ(K.SKEWER_D / 2 + 0.4, 24, AX, AY)
    ar = ring2d(AX, AY)
    ers = [ring2d(x, y) for x, y in EARS]
    hx, hy = handle_pos(u)
    hand = circ(K.SKEWER_D / 2 + 0.4, 24, hx, hy)
    desk = affinity.translate(affinity.rotate(rod_plan(), -90.0, origin=(0, 0)), -60.0, 20.0)
    desk_pin = circ(K.SKEWER_D / 2 + 0.4, 24, -60.0, 20.0)
    st_title = "굴대 옆모습(왼쪽이 뒤판, 오른쪽이 앞)"
    steps = [
        dict(cap=f"꼬치를 표대로 잘라요({AX_SK}·{H_SK} mm 1개씩, {EAR_SK} mm 3개). 무대를 뒤로 눕혀요.", text=[(0.0, 100.0, "뒤판이 위를 봐요")]),
        dict(cap=f"받침을 {AX_H} 에 맞추고 {EAR_SK} mm 꼬치를 {'·'.join(EAR_H)} 에 꽂고 고리를 끼워요.", new=[fr] + ers, sk=list(EAR_H)),
        dict(cap="캠을 굴대에 끼워요. 손잡이 받침이 왼쪽 아래로, 가장 깊은 골이 위로 와요.", new=[cam], old=[fr] + ers, sk_old=list(EAR_H)),
        dict(cap=f"책상 위에서 {PIN_SK} mm 꼬치를 막대 아래 끝 구멍에 끝까지 꽂아요.", new=[desk, desk_pin], old=[fr, cam] + ers, sk_old=list(EAR_H),
             text=[(-60.0, 40.0, "책상 위")]),
        dict(cap="막대를 터널 위에서 넣어 머리를 터널 위에 걸어요.", new=[rod, pinc], old=[fr, cam] + ers, sk_old=list(EAR_H), arrows=[(AX, AY + T_HI + 34.0, AX, AY + T_HI + 14.0)]),
        dict(cap="굴림 통을 꼬치에 끼우고 고리를 끼워요.", new=[roll, pr], old=[fr, cam, rod, pinc] + ers, sk_old=list(EAR_H)),
        dict(cap=f"{AX_SK} mm 꼬치를 굴대 속으로 {AX_H} 까지 꽂고 고리를 끼워요.", new=[axc, ar], old=[fr, cam, rod, roll, pinc, pr] + ers, sk=[AX_H], sk_old=list(EAR_H),
             stack=[("뒤판", K.BOARD_T, "board"), ("받침 판", PT, "old"), ("턱", COL_TOP - PT, "old"), ("캠", CAM_D1 - COL_TOP, "old"), ("허브", HUB_D1 - CAM_D1, "old"), ("", 0.3, "gap"), ("고리", RING_T, "ring")],
             stack_title=st_title),
        dict(cap=f"{H_SK} mm 손잡이 꼬치를 손잡이 받침 구멍에 꽂아요.", new=[hand], old=[fr, cam, rod, roll, pinc, pr, axc, ar] + ers, sk_old=list(EAR_H)),
        dict(cap="무대를 세우고 손잡이를 돌려요. 막대가 오르내려요.", old=[fr, cam, rod, roll, pinc, pr, axc, ar, hand] + ers, sk_old=list(EAR_H),
             spin=[(AX, AY, 40.0, 120, 200)], arrows=[(AX + 15.0, AY + T_HI - 6.0, AX + 15.0, AY + T_HI + 8.0)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=None, rows=(1, 15), turn=0, per_row=3, pw=300,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 그림은 무대를 세운 모습으로 그렸어요."])


# ═════════════════ 입체 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    u3 = -157.0
    ur = math.radians(u3)
    S = GUIDE["steps"]
    return dict(
        turn=0,
        view=dict(az=-32, el=16, zoom=1.0),
        steps=[
            dict(text=S[0], add=[]),
            dict(text=S[1], add=[dict(kind="print", file="138-frame.stl", solid=frame_solid())]
                 + [dict(kind="skewer", len=EAR_SK, at=h, solid=s_) for h, s_ in zip(EAR_H, ear_skewers())]
                 + [dict(kind="ring", t=2, solid=r_) for r_ in ear_rings()]),
            dict(text=S[2], add=[dict(kind="print", file="138-cam.stl", solid=cam_solid(u3))]),
            dict(text=S[3], add=[dict(kind="skewer", len=PIN_SK, solid=pin_skewer(ur))]),
            dict(text=S[4], add=[dict(kind="print", file="138-rod.stl", solid=rod_solid(ur))]),
            dict(text=S[5], add=[dict(kind="print", file="138-roller.stl", solid=roller_solid(ur)), dict(kind="ring", t=2, solid=pin_ring(ur))]),
            dict(text=S[6], add=[dict(kind="skewer", len=AX_SK, at=AX_H, solid=ax_skewer()), dict(kind="ring", t=2, solid=ax_ring())]),
            dict(text=S[7], add=[dict(kind="skewer", len=H_SK, solid=handle_solid(u3))]),
            dict(text=S[8], add=[]),
        ])
