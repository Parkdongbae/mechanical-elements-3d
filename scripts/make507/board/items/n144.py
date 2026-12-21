# 144 레이지 통즈(엇갈린 지렛대) — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m144.ts(kit/k143.ts 의 K144·lazyTongs144, kit/k144.ts 의 안내),
# 설계표 docs/mm507-sheets/144.md 를 따라 만듦.
# 원리: X 자로 엇갈린 막대 4칸(마름모 넷). 가운데 줄 세 번째 핀(오른쪽에서 한 칸 안쪽)을 뒤판에 고정하면, 오른쪽 막대를 짧게 밀고 당길 때
#   왼쪽 막대가 반대 방향으로 정확히 3배 움직여요(왼쪽 막대 = 고정 핀 − 칸 길이의 3배, 오른쪽 막대 = 고정 핀 + 칸 길이).
#
# 원본(모델 × 50 mm): 막대 핀 사이 25(긴 막대는 50, 가운데에 핀), 칸 길이 d = 15.45(기울기 72도, 접힘) ~ 28.68(55도, 펴짐),
#   핀 13곳(가운데 줄 5, 위 4, 아래 4), 고정 핀은 가운데 줄 세 번째(M3), 오른쪽 막대 13.2 mm 왕복 → 왼쪽 막대 39.7 mm 반대로 왕복.
#   모델의 막대 16개 가운데 한 줄로 이어지는 두 막대(아래 핀 → 가운데 핀 → 다음 위 핀)는 실제로 한 몸이라 긴 막대 6개 + 짧은 막대 4개로 뽑아요.
# 출력으로 바꾼 곳(GUIDE simplify 에 학생 말로):
#   · 고정 핀 자리 (42.5, 65) → 구멍 O6 (40, 70).
#   · 핀은 꼬치가 아니라 뒤 층 막대와 한 몸인 출력 핀(위·아래 줄 지름 7, 가운데 줄 8, 고정 핀 10, 뿌리 턱은 지름 +2). 핀 끝의 납작한 귀 두 개가
#     앞 층 막대 눈의 긴 홈과 맞는 「조립 각」(마름모를 아주 길게 편 모양, 기울기 20도)에서만 끼워지고 빠져요(돌려 거는 핀, 베이어닛).
#     쓰는 동안(55~72도)은 귀가 홈에서 55도 넘게 어긋나 어느 쪽으로 당겨도 안 빠져요. 고리는 고정 핀 하나뿐.
#   · 받침이 힘을 하나로 정하게(겹친 구속 없음): 막대 묶음이 고정 핀 둘레로 도는 것은 오른쪽 끝 핀 꼭지가 오른쪽 다리 앞 홈 판에서만 막고,
#     오른쪽 막대는 눈과 다리 오른쪽 끝 턱(3 mm) 한 곳, 왼쪽 막대는 터널이 받쳐요(왼쪽 끝 핀은 핀 틈이 쌓여 위아래로 놀아 막대를 잡지 않음).
#     두 끝 막대를 모두 긴 안내로 잡던 설계는 잠기는 마찰 계수가 0.22~0.25 였고, 이렇게 바꿔 0.86 이 됐어요.
#   · 멈춤: 접힌 끝(72도)은 손잡이 판이 오른쪽 다리 바깥 면에, 펴진 끝(55도)은 왼쪽 막대 멈춤 턱이 왼쪽 다리 오른쪽 면에 닿아요.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z = 뒤판 앞면에서 앞으로(뒤판 z −6~0).
# 앞뒤(z) 쌓기: 뒤 고리 0.05~2.05 · 뒤 층 막대 2.3~5.5 · 앞 층 막대 6.3~9.5 · 귀 9.8~13.3 · 끝 막대 눈 9.9~13.9(왼쪽 몸통 5.9~13.9, 오른쪽 몸통 0.3~13.9)
#   · 끝 핀 귀 14.2~17.7 · 다리 터널 벽 끝 14.2(뾰족 지붕) · 고정 핀 목 윗끝 15.5 · 앞 고리 15.6~17.6 · 오른쪽 홈 판 18.2~22.7(꼭지 윗끝 22.4).
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 144
NAME = "레이지 통즈(엇갈린 지렛대)"
MODEL = "m144"

DEG = math.pi / 180

# ═════════════════ 원본 값 ═════════════════
L = 0.5 * K.UNIT                          # 막대 핀 사이 25
A_FOLD, A_OPEN = 72.0, 55.0               # 기울기(접힘, 펴짐)
D_FOLD = 2 * L * math.cos(A_FOLD * DEG)   # 15.45
D_OPEN = 2 * L * math.cos(A_OPEN * DEG)   # 28.68
MODEL_XF = (0.85 * K.UNIT, 1.3 * K.UNIT)  # (42.5, 65)
H_FIX = "O6"
XF, CY = K.hole(H_FIX)                    # (40, 70)
A_KEY = 20.0                              # 조립 각(기울기): 귀와 홈이 맞는 자세
A_ROD = 55.0                              # 끝 막대를 끼울 때의 기울기(가장 편 자세)

# ═════════════════ 앞뒤(z) ═════════════════
Z_SPC = (0.05, 2.05)                      # 고정 핀 꼬치의 뒤 고리(막대와 뒤판 사이 받침)
T_BAR = 3.2                               # 막대 두께(고정 핀 꼬치를 굽히는 팔을 줄이려고 얇게)
ZA = (2.3, 2.3 + T_BAR)                   # 뒤 층 막대(핀이 있는 막대) 2.3~5.5
ZB = (ZA[1] + 0.8, ZA[1] + 0.8 + T_BAR)   # 앞 층 막대(홈 구멍) 6.3~9.5
ZR = (ZB[1] + 0.4, ZB[1] + 4.4)           # 끝 막대 눈(맨 앞) 11.6~15.6
Z_ROD0 = 0.3                              # 오른쪽 막대 몸통 뒷면(뒤판 위를 미끄러짐)
Z_RODL0 = ZR[1] - 8.0                     # 왼쪽 막대 몸통 뒷면(닫힌 터널 바닥 위)
EAR_GAP, EAR_H, EAR_CONE = 0.3, 3.5, 2.5  # 귀 아래 틈, 귀 높이, 귀 밑 45도 비탈 높이
Z_EAR = ZB[1] + EAR_GAP                   # 보통 핀 귀 밑 9.8
Z_EAR_R = ZR[1] + EAR_GAP                 # 끝 핀 귀 밑 14.2
Z_SH = ZB[0] - 0.3                        # 핀 뿌리 턱(굵은 받침) 윗면 6.0 — 앞 층 막대가 이 위에 앉고, 핀을 굽히는 팔이 여기서부터
SH_W = 1.0                                # 턱이 핀보다 굵은 양(반지름)
RING_T = 2.0
HUB_TOP = 15.5                            # 고정 핀 윗끝(귀 위로 둥근 목을 늘여 꼬치 위에서 덜 기울고 고리 자리를 앞으로)
Z_RING = HUB_TOP + 0.1                    # 고정 핀 앞 고리 15.6~17.6

# ═════════════════ 치수 ═════════════════
# 핀 지름은 굽힘 응력(손 10 뉴턴, 접힌 끝에서 핀 힘 125 뉴턴)이 허락하는 만큼 가늘게 — 핀 마찰 돌림힘은 핀 반지름에 비례해요.
PIN_D, PIN_DM, PIN_DH = 7.0, 8.0, 10.0    # 위·아래 줄 핀, 가운데 줄 핀(끝 둘 포함), 고정 핀(꼬치 구멍 둘레 살 2.2)
CLR = 0.15                                # 핀과 구멍 틈(한쪽) — 헛도는 양을 줄이려고 0.2 에서 줄임
EYE_R, EYE_RM = 7.0, 7.5                  # 눈 바깥 반지름(끝, 가운데)
BAR_W = 12.0                              # 막대 폭
EAR_W = 4.0                               # 귀 폭
EAR_RE, EAR_RM, EAR_RH = PIN_D / 2 + 2.5, PIN_DM / 2 + 2.5, PIN_DH / 2 + 2.5     # 귀 끝 반지름 6, 6.5, 7.5
SLOT_W = EAR_W + 0.6                      # 홈 폭(귀 둘레 한쪽 0.3)
FIL = 0.7                                 # 핀 뿌리 45도 둥글림
EAR_ANG = -2 * A_KEY                      # 뒤 층 막대 위에서 잰 귀 방향(도): 조립 각에서 앞 층 막대 축과 맞음
SIG_L, SIG_R = 90.0, 90.0                 # 끝 막대 눈 홈 방향(막대 위에서 잰 각)
ROD_W = 8.0                               # 끝 막대 몸통 폭
ROD_GAP = 0.3                             # 다리 속 틈(한쪽, 앞뒤)
LAND_C = 0.3                              # 끝 막대를 옆으로 잡는 짧은 턱(2 mm)의 틈(한쪽)
REL = 1.2                                 # 오른쪽 턱 밖 다리 벽을 막대에서 더 띄운 양 — 오른쪽 막대 옆 받침을 한 곳(턱)으로만 둬요
N1_L, N1_R = 11.0, 12.0                   # 눈 가운데 ~ 굵은 몸통 시작
LR_L = 62.0                               # 왼쪽 막대 길이(눈 가운데 ~ 끝)
KNOB_T = 4.0                              # 손잡이 판 두께
KNOB_Y = (-10.5, 4.5)                     # 손잡이 판 위아래(막대 가운데에서) — 위는 오른쪽 다리 발(U7 꼬치) 옆을 지나요.
#                                           손가락이 판 위쪽 끝을 밀면 막대 묶음이 가장 뻑뻑해져서(잠김 계수 0.85) 위쪽을 짧게 했어요
KNOB_Z0 = 6.0                             # 손잡이 판 뒷면(뒤판에서) — 판 아래로는 손가락이 밀 곳이 없어 막대를 앞뒤로 덜 비틀어요
KNOB_Q = (KNOB_Y[0], 0.0, KNOB_Y[1])      # 손가락이 손잡이 판을 미는 자리(막대면 안 옆 거리)
BRL_FAR = -105.0                          # 왼쪽 다리(홈 길) 왼쪽 끝
BRL = (-66.0, -55.0)                      # 왼쪽 다리 x 범위(오른쪽 면 = 펴진 끝에서 왼쪽 막대 멈춤 턱이 닿는 자리)
BRR = (XF + D_OPEN + 16.0, 95.0)          # 오른쪽 다리 x 범위
KNOB_IN = BRR[1] - (XF + D_FOLD)          # 눈 가운데 ~ 손잡이 판 안쪽 면(접힌 끝에서 다리 바깥 면에 닿음)
LEG = (ROD_W / 2 + LAND_C, 15.5)          # 다리 기둥 y 범위(가운데에서)
LAND_R = (BRR[1] - 3.0, BRR[1])           # 오른쪽 막대를 옆으로 잡는 턱 x 범위(왼쪽 막대는 터널 전체가 잡아요)
STOP_L = (XF - 3 * D_OPEN - BRL[1] - 4.0, XF - 3 * D_OPEN - BRL[1], 7.5)   # 왼쪽 막대 멈춤 턱(눈 가운데에서 거리 시작·끝, 위아래 반폭): 펴진 끝에서 왼쪽 다리 오른쪽 면에 닿음
LEGX_R = 78.0                             # 오른쪽 다리 기둥을 왼쪽으로 늘인 끝(막대 눈 위아래 밖, 발자국을 넓혀 꼬치를 덜 뽑음)
LEG_IN = 11.0                             # 늘인 기둥 안쪽 면(가운데에서)
H_BR_L, H_BR_R = ("B5", "B7"), ("T5", "T7", "U7")
FOOT_R = (95.0, 104.7, KNOB_Y[1] + 0.6, 15.5)   # 오른쪽 다리 발(x 범위, 가운데에서 y 범위): 다리 오른쪽으로 내밀어 U7 꼬치를 받아요
SK_FIX = 30                               # 고정 핀 꼬치(뒤판 뒤 2 mm ~ 고리 앞)
SK_BR = 15                                # 다리 꼬치(뒤판 뒤에서 다리 막힌 구멍으로)
SK_BACK = K.BOARD_T + 2.0
BR_HOLE = SK_BR - SK_BACK + 0.5           # 다리 막힌 구멍 깊이 7.5
TIP = 60.0

# ═════════════════ 힘·재료 ═════════════════
HAND = 10.0
LIM_X = 10.0 / 1.1                        # 세워 뽑은 핀(층을 가로지름)
LIM_P = 15.0 / 1.1                        # 눕혀 뽑은 막대(층과 나란함)
LIM_SK = 35.0 / 1.1                       # 대나무 꼬치 굽힘
KT = 1.5                                  # 핀 뿌리 모서리에 몰리는 몫
LOCK_NEED = 0.77
PINCH_LIM = 140.0                         # 손가락이 아파지기 시작하는 힘(n130 과 같음)
FING_D, FING_L = 16.0, 15.0
TOL_V = 0.01
MU_LIST = (0.3, 0.5)
PEG_PULL = 15.0                           # 꼭 끼운 꼬치 하나가 뽑히기 시작하는 힘(뉴턴, n133·n134·n136 과 같음)
RHO, FILL = 1.24e-3, 0.55


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def cyl(x, y, z0, z1, r, n=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def cone(x, y, z0, z1, r0, r1, n=48):
    return mf.Manifold.cylinder(z1 - z0, r0, r1, n).translate((x, y, z0))


def place(m, deg, x, y):
    return m.rotate((0, 0, deg)).translate((x, y, 0))


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _bb_hit(a, b, pad=0.05):
    x, y = a.bounding_box(), b.bounding_box()
    return all(x[i] <= y[i + 3] + pad and y[i] <= x[i + 3] + pad for i in range(3))


def ov(a, b):
    return vol(a ^ b) if _bb_hit(a, b) else 0.0


# ═════════════════ 기구(닫힌 식) ═════════════════
def alpha_of(d):
    return math.degrees(math.acos(d / (2 * L)))


def d_of(a_deg):
    return 2 * L * math.cos(a_deg * DEG)


def pins(d):
    h = math.sqrt(L * L - (d / 2) ** 2)
    P = {f"M{j}": (XF + (j - 3) * d, CY) for j in range(5)}
    for i in range(1, 5):
        P[f"T{i}"] = (XF + (i - 3.5) * d, CY + h)
        P[f"B{i}"] = (XF + (i - 3.5) * d, CY - h)
    return P


# 막대 이름 → (종류, 첫 핀, 방향 'a'|'b'|'a180'|'b180')
BARS = {"a0": ("a_short", "M0", "a"), "a1": ("a_long", "B1", "a"), "a2": ("a_long", "B2", "a"), "a3": ("a_hub", "B3", "a"),
        "a4": ("a_short", "M4", "a180"),
        "b0": ("b_short", "M0", "b"), "b1": ("b_long", "T1", "b"), "b2": ("b_long", "T2", "b"), "b3": ("b_hub", "T3", "b"),
        "b4": ("b_short", "M4", "b180")}
BAR_PINS = {"a0": ["M0", "T1"], "a1": ["B1", "M1", "T2"], "a2": ["B2", "M2", "T3"], "a3": ["B3", "M3", "T4"], "a4": ["B4", "M4"],
            "b0": ["M0", "B1"], "b1": ["T1", "M1", "B2"], "b2": ["T2", "M2", "B3"], "b3": ["T3", "M3", "B4"], "b4": ["T4", "M4"]}
KO = dict(a_long="뒤 긴 막대", a_hub="고정 핀 막대", a_short="뒤 짧은 막대", b_long="앞 긴 막대", b_hub="앞 고정 핀 막대", b_short="앞 짧은 막대",
          rodL="왼쪽 막대", rodR="오른쪽 막대", brL="왼쪽 다리", brR="오른쪽 다리", skF="고정 핀 꼬치", ring="고리",
          board="뒤판", stage="바닥판", spc="뒤 고리", **{f"sk{h}": f"{h} 꼬치" for h in H_BR_L + H_BR_R})


def bar_angle(name, a_deg):
    k = BARS[name][2]
    return {"a": a_deg, "b": -a_deg, "a180": a_deg + 180.0, "b180": 180.0 - a_deg}[k]


# ═════════════════ 핀·귀 ═════════════════
def ears(r_p, r_e, z0, ang):
    """핀 끝 귀 둘(원점 핀, 방향 ang 도와 그 반대). 밑은 45도 비탈(받침 없이 뽑게), 위는 납작"""
    lug = bx(-r_e, r_e, -EAR_W / 2, EAR_W / 2, z0, z0 + EAR_H)
    c = cone(0, 0, z0, z0 + EAR_H, r_p, r_p + EAR_H, 64)
    lug = lug ^ c ^ cyl(0, 0, z0 - 0.1, z0 + EAR_H + 0.1, r_e, 64)
    return lug.rotate((0, 0, ang))


def pin_solid(r_p, z_ear, r_e, ang, bore=None, top=None):
    """뒤 층 막대 위 핀(원점): 뿌리 턱(반지름 r_p + SH_W, 앞 층 막대가 앉는 곳) + 몸통 + 귀. top 이 있으면 몸통을 그 높이까지(홈 판에 끼는 꼭지).
    bore 가 있으면 가운데를 뚫음"""
    body = cyl(0, 0, ZA[1] - 0.2, top or (z_ear + EAR_H), r_p, 64)
    sh = cyl(0, 0, ZA[1] - 0.2, Z_SH, r_p + SH_W, 64)
    m = body + sh + ears(r_p, r_e, z_ear, ang)
    if bore:
        m = m - cyl(0, 0, -1, (top or (z_ear + EAR_H)) + 1, bore / 2, 48)
    return m


# ═════════════════ 막대(로컬: 첫 핀이 원점, 막대 축이 +x) ═════════════════
def _bar_plan(n, mid_r=EYE_RM, ext=(0.0, 0.0)):
    """막대 평면: 핀 n 개(0, 25, 50), 끝 눈 반지름 EYE_R(ext = 끝 눈을 축 바깥쪽으로 늘인 길이), 가운데 눈 mid_r"""
    ln = (n - 1) * L
    g = [LineString([(0, 0), (ln, 0)]).buffer(BAR_W / 2, 32)]
    g.append(LineString([(-ext[0], 0), (0, 0)]).buffer(EYE_R, 64) if ext[0] > 0 else Point(0, 0).buffer(EYE_R, 64))
    g.append(LineString([(ln, 0), (ln + ext[1], 0)]).buffer(EYE_R, 64) if ext[1] > 0 else Point(ln, 0).buffer(EYE_R, 64))
    if n == 3:
        g.append(Point(L, 0).buffer(mid_r, 64))
    return unary_union(g)


def _slot_hole(x, r_h, r_s, ang=0.0):
    """구멍 + 귀가 지나가는 긴 홈(방향 ang)"""
    s = box(-r_s, -SLOT_W / 2, r_s, SLOT_W / 2)
    return affinity.translate(affinity.rotate(unary_union([Point(0, 0).buffer(r_h, 64), s]), ang, origin=(0, 0)), x, 0)


SLOT_RE = EAR_RE + 0.3
SLOT_RM = EAR_RM + 0.3
SLOT_RH = EAR_RH + 0.3
EXT = SLOT_RM + 2.4 - EYE_R               # 앞 층 막대 끝 눈을 축 바깥으로 늘인 길이(홈 끝 살 2.4 mm, 굵은 가운데 줄 핀 기준)
PEG_TOP = 22.4                            # 오른쪽 끝 핀(가운데 줄 끝) 꼭지 윗끝 — 오른쪽 다리의 앞 홈 판에 끼어 막대 묶음이 고정 핀 둘레로 돌지 않게 잡아요


def pin_class(p):
    """핀 자리 → (지름, 귀 반지름, 홈 반지름)"""
    if p == "M3":
        return PIN_DH, EAR_RH, SLOT_RH
    if p[0] == "M":
        return PIN_DM, EAR_RM, SLOT_RM
    return PIN_D, EAR_RE, SLOT_RE


def _pin_at(cls, x, z_ear=Z_EAR, top=None):
    D, re, _ = cls
    return pin_solid(D / 2, z_ear, re, EAR_ANG, top=top).translate((x, 0, 0))


def _hole_at(cls, x):
    D, _, rs = cls
    return _slot_hole(x, D / 2 + CLR, rs)


C_TB, C_M, C_H = pin_class("T1"), pin_class("M1"), pin_class("M3")


@lru_cache(None)
def bar_local(kind):
    if kind in ("a_long", "a_hub"):
        m = K.prism(_bar_plan(3), *ZA) + _pin_at(C_TB, 0.0) + _pin_at(C_TB, 2 * L)
        if kind == "a_long":
            return m + _pin_at(C_M, L)
        m = m + _pin_at(C_H, L) + cyl(L, 0, Z_EAR + EAR_H - 0.05, HUB_TOP, PIN_DH / 2, 64)
        return m - cyl(L, 0, -1, 30, K.TURN_D / 2, 48)
    if kind == "a_short":
        # 원점 = 가운데 줄 끝 핀(끝 막대 눈이 걸리는 긴 핀 + 홈 판에 끼는 꼭지), L = 위·아래 줄 핀
        return K.prism(_bar_plan(2), *ZA) + _pin_at(C_M, 0.0, Z_EAR_R, PEG_TOP) + _pin_at(C_TB, L)
    if kind in ("b_long", "b_hub"):
        pl = _bar_plan(3, ext=(EXT, EXT))
        pl = pl.difference(unary_union([_hole_at(C_TB, 0.0), _hole_at(C_M if kind == "b_long" else C_H, L), _hole_at(C_TB, 2 * L)]))
        return K.prism(pl, *ZB)
    if kind == "b_short":
        pl = _bar_plan(2, ext=(EXT, EXT))
        pl = pl.difference(unary_union([_hole_at(C_M, 0.0), _hole_at(C_TB, L)]))
        return K.prism(pl, *ZB)
    raise KeyError(kind)


def bar_at(name, d, dz=0.0):
    kind, p0, _ = BARS[name]
    x, y = pins(d)[p0]
    return place(bar_local(kind), bar_angle(name, alpha_of(d)), x, y).translate((0, 0, dz))


# ═════════════════ 끝 막대(로컬: 눈 가운데가 원점, 몸통이 +x) ═════════════════
def _rod_eye(sig):
    """눈: 반지름 EYE_R 을 홈 방향으로 양쪽 늘임"""
    u = (math.cos(sig * DEG), math.sin(sig * DEG))
    return LineString([(-EXT * u[0], -EXT * u[1]), (EXT * u[0], EXT * u[1])]).buffer(EYE_R, 64)


@lru_cache(None)
def rod_local(side):
    sig = SIG_L if side == "L" else SIG_R
    n1 = N1_L if side == "L" else N1_R
    hole = _slot_hole(0, PIN_DM / 2 + CLR, SLOT_RM, sig)
    flange = [_rod_eye(sig), box(0, -ROD_W / 2, n1 + 1.0, ROD_W / 2)]
    if side == "L":
        flange.append(box(STOP_L[0], -STOP_L[2], STOP_L[1], STOP_L[2]))         # 펴진 끝 멈춤 턱(왼쪽 다리 오른쪽 면에 닿음)
    m = K.prism(unary_union(flange).difference(hole), *ZR)
    if side == "L":
        m = m + bx(n1, LR_L, -ROD_W / 2, ROD_W / 2, Z_RODL0, ZR[1])
    else:
        m = m + bx(n1, KNOB_IN + 0.5, -ROD_W / 2, ROD_W / 2, Z_ROD0, ZR[1])
        m = m + bx(KNOB_IN, KNOB_IN + KNOB_T, KNOB_Y[0], KNOB_Y[1], KNOB_Z0, ZR[1])
    return m


def rod_at(side, d, rot=None, dz=0.0):
    p = pins(d)["M0" if side == "L" else "M4"]
    deg = (180.0 if side == "L" else 0.0) if rot is None else rot
    return place(rod_local(side), deg, *p).translate((0, 0, dz))


# ═════════════════ 다리(막대 안내) ═════════════════
TUN_FLOOR = Z_RODL0 - ROD_GAP               # 왼쪽 홈 바닥 5.6
TUN_HW = ROD_W / 2 + LAND_C                  # 턱(막대를 옆으로 잡는 곳)의 반폭 4.3
TUN_HWR = TUN_HW + REL                       # 턱 밖으로 띄운 벽의 반폭 5.5
TUN_TOP = ZR[1] + ROD_GAP                    # 홈 곧은 벽 윗끝 14.2(위는 45도 뾰족 지붕)
BR_TOP = TUN_TOP + TUN_HWR + 3.0             # 다리 윗면 22.7
RAIL_TOP = 13.0                              # 지붕 없는 곳(홈 길)의 높이
GP_Z = (Z_EAR_R + EAR_H + 0.5, BR_TOP)       # 오른쪽 다리 앞 홈 판(앞면이 다리 앞면과 한 평면)
GP_HW = 9.0                                  # 홈 판 반폭(위아래)
GP_C = 0.15                                  # 꼭지와 홈 틈(한쪽)
GP_SLOT = (XF + D_FOLD - 1.0, XF + D_OPEN + 1.0)   # 홈 양 끝 꼭지 가운데 자리(멈춤보다 1 mm 씩 더)
GP_X0 = GP_SLOT[0] - (PIN_DM / 2 + GP_C) - 3.0     # 홈 판 왼쪽 끝


def _hole_poly(floor, hw=TUN_HW):
    """터널 단면(y, z): 곧은 벽(반폭 hw) + 45도 뾰족 지붕. 지붕 비탈은 hw 와 상관없이 같은 선(꼭대기 TUN_TOP + TUN_HW)이라
    벽을 띄운 곳도 막대 앞 모서리와 지붕 사이는 턱 자리와 같아요 — 앞뒤 받침은 터널 전체, 옆 받침은 턱 한 곳"""
    zw = TUN_TOP - (hw - TUN_HW)
    return Polygon([(CY - hw, floor), (CY + hw, floor), (CY + hw, zw), (CY, TUN_TOP + TUN_HW), (CY - hw, zw)])


def _x_prism(sec, x0, x1):
    return K.prism(sec, x0, x1).transform([[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])     # (y, z, x) 로 민 것을 (x, y, z) 로


def _tunnel(x0, x1, floor, land):
    """x0~x1 의 터널: 바깥 네모에서 곧은 벽 + 45도 뾰족 지붕 구멍을 뺌(floor = 구멍 바닥 높이, 음수면 바닥 없음).
    land(x 범위) 에서만 벽이 막대에 가깝고(틈 LAND_C) 나머지는 REL 만큼 더 띄워요 — 막대를 옆으로 받치는 곳은 한 곳뿐"""
    outer = _x_prism(box(CY - LEG[1], 0.0, CY + LEG[1], BR_TOP), x0, x1)
    cut = _x_prism(_hole_poly(floor, TUN_HWR), x0 - 1.0, x1 + 1.0)
    keep = _x_prism(box(CY - TUN_HWR - 0.5, max(0.0, floor - 0.5), CY + TUN_HWR + 0.5, TUN_TOP).difference(_hole_poly(floor, TUN_HW)), *land)
    return (outer - cut) + keep


def groove_plate(x0, x1, yc, half_w, z0, z1, sx0, sx1, s_hw):
    """판(x0~x1, 가운데 yc ± half_w, z0~z1)에 긴 홈(양 끝 반원 sx0·sx1, 반폭 s_hw)을 뚫음(glm 이 짠 함수)"""
    plate = bx(x0, x1, yc - half_w, yc + half_w, z0, z1)
    slot_mid = bx(sx0, sx1, yc - s_hw, yc + s_hw, z0 - 1, z1 + 1)
    cap0 = cyl(sx0, yc, z0 - 1, z1 + 1, s_hw)
    cap1 = cyl(sx1, yc, z0 - 1, z1 + 1, s_hw)
    return plate - (slot_mid + cap0 + cap1)


@lru_cache(None)
def bridge(side):
    """다리(막대 안내). 왼쪽: 지붕 있는 터널(바닥 위로 막대가 지나감) + 왼쪽으로 지붕 없는 홈 길(왼쪽 막대 끝이 오가요).
    오른쪽: 바닥 없는 터널(막대가 뒤판 위를 미끄러짐) + 왼쪽으로 늘인 기둥 둘(발자국을 넓힘) + 앞 홈 판(오른쪽 끝 핀 꼭지가 끼어 막대 묶음이 돌지 않게)"""
    if side == "L":
        x0, x1 = BRL
        m = bx(x0, x1, CY - LEG[1], CY + LEG[1], 0.0, BR_TOP) + bx(BRL_FAR, x0 + 0.05, CY - LEG[1], CY + LEG[1], 0.0, RAIL_TOP)
        m = m - _x_prism(_hole_poly(TUN_FLOOR, TUN_HW), BRL_FAR - 1.0, x1 + 1.0)       # 터널(지붕 있음) + 왼쪽 홈 길(지붕 없음)
    else:
        x0, x1 = BRR
        m = _tunnel(x0, x1, -1.0, LAND_R)
        for sg in (1, -1):
            y0, y1 = sorted((CY + sg * LEG_IN, CY + sg * LEG[1]))
            m = m + bx(LEGX_R, x0 + 0.05, y0, y1, 0.0, BR_TOP)
        m = m + bx(x1 - 0.05, FOOT_R[1], CY + FOOT_R[2], CY + FOOT_R[3], 0.0, BR_TOP)
        m = m + groove_plate(GP_X0, x0 + 0.05, CY, GP_HW, GP_Z[0], GP_Z[1], GP_SLOT[0], GP_SLOT[1], PIN_DM / 2 + GP_C)
    r = K.FIT_D / 2
    for h in (H_BR_L if side == "L" else H_BR_R):
        x, y = K.hole(h)
        m = m - cyl(x, y, -1.0, BR_HOLE, r, 48) - cone(x, y, BR_HOLE - 0.01, BR_HOLE + r, r, 0.05, 48)
    return m


def bridge_print(side):
    """왼쪽: 뒤판에 닿는 면을 바닥에(터널 지붕이 뾰족해서 받침이 필요 없어요). 오른쪽: 앞면(홈 판과 다리 앞면이 한 평면)을 바닥에 — 터널은 위로 열려요"""
    m = bridge(side)
    if side == "R":
        m = m.rotate((180, 0, 0))
    bb = m.bounding_box()
    return m.translate((-bb[0], -bb[1], -bb[2]))


# ═════════════════ 꼬치·무대 ═════════════════
def sk_fix():
    return cyl(XF, CY, -SK_BACK, SK_FIX - SK_BACK, K.SKEWER_D / 2, 32)


def sk_br(h):
    x, y = K.hole(h)
    return cyl(x, y, -SK_BACK, SK_BR - SK_BACK, K.SKEWER_D / 2, 32)


def ring_solid(z0=None):
    z0 = Z_RING if z0 is None else z0
    return cyl(XF, CY, z0, z0 + RING_T, K.RING_OD / 2, 48) - cyl(XF, CY, z0 - 1, z0 + RING_T + 1, K.RING_D / 2, 48)


@lru_cache(None)
def board_solid():
    b = bx(-115, 115, 3, 173, -K.BOARD_T, 0)
    for h in (H_FIX,) + H_BR_L + H_BR_R:
        x, y = K.hole(h)
        b = b - cyl(x, y, -7, 1, K.FIT_D / 2)
    return b


def stage_base():
    return bx(-120, 120, 0, K.BASE_TOP, -33, 63)


def statics():
    out = dict(brL=bridge("L"), brR=bridge("R"), skF=sk_fix(), ring=ring_solid(), spc=ring_solid(Z_SPC[0]))
    for h in H_BR_L + H_BR_R:
        out["sk" + h] = sk_br(h)
    return out


def movers(d):
    out = {n: bar_at(n, d) for n in BARS}
    out["rodL"] = rod_at("L", d)
    out["rodR"] = rod_at("R", d)
    return out


def name_ko(k):
    if k in BARS:
        return {
            "a0": "왼쪽 뒤 짧은 막대", "a4": "오른쪽 뒤 짧은 막대", "b0": "왼쪽 앞 짧은 막대", "b4": "오른쪽 앞 짧은 막대",
            "a1": "첫째 뒤 긴 막대", "a2": "둘째 뒤 긴 막대", "a3": "고정 핀 막대", "b1": "첫째 앞 긴 막대", "b2": "둘째 앞 긴 막대",
            "b3": "셋째 앞 긴 막대"}[k]
    return KO[k]


def pair_worst(objs, skip=()):
    names = list(objs)
    worst, where = 0.0, ""
    for i, a in enumerate(names):
        for b in names[i + 1:]:
            if (a, b) in skip or (b, a) in skip:
                continue
            v = ov(objs[a], objs[b])
            if v > worst:
                worst, where = v, f"{name_ko(a)}와 {name_ko(b)}"
    return worst, where


def bisect(f, lo, hi, it=30):
    """f(lo) False, f(hi) True 인 경계"""
    for _ in range(it):
        mid = (lo + hi) / 2
        if f(mid):
            hi = mid
        else:
            lo = mid
    return (lo + hi) / 2


# ═════════════════ 돌려 거는 핀(베이어닛) — 평면으로 재기 ═════════════════
def ear_plan(r_p, r_e, ang):
    """귀 둘을 위에서 본 모양(핀 몸통은 뺌)"""
    g = box(-r_e, -EAR_W / 2, r_e, EAR_W / 2).intersection(Point(0, 0).buffer(r_e, 96)).difference(Point(0, 0).buffer(r_p, 96))
    return affinity.rotate(g, ang, origin=(0, 0))


@lru_cache(None)
def front_plan(kind):
    """앞 조각(앞 층 막대 끝·가운데, 끝 막대 눈)을 위에서 본 모양, 핀 자리가 원점, 조각 축이 +x"""
    if kind == "b_end":
        return K.D.man_plan(bar_local("b_long")).intersection(Point(0, 0).buffer(12.0, 96))
    if kind == "b_mend":
        return K.D.man_plan(bar_local("b_short")).intersection(Point(0, 0).buffer(12.0, 96))
    if kind in ("b_mid", "b_hubmid"):
        return affinity.translate(K.D.man_plan(bar_local("b_long" if kind == "b_mid" else "b_hub")), -L, 0).intersection(Point(0, 0).buffer(12.0, 96))
    side = kind[-1]
    sec = K.D.man_slice(rod_local(side), (ZR[0] + ZR[1]) / 2)
    return sec.intersection(Point(0, 0).buffer(12.0, 96))


JOINTS = {   # 종류: (핀 반지름, 귀 반지름, 앞 조각, 이름)
    "ab_end": (PIN_D / 2, EAR_RE, "b_end", "위·아래 줄 핀(앞 층 막대 끝)"),
    "ab_mend": (PIN_DM / 2, EAR_RM, "b_mend", "가운데 줄 끝 핀(앞 짧은 막대 끝)"),
    "ab_mid": (PIN_DM / 2, EAR_RM, "b_mid", "가운데 줄 핀(앞 긴 막대 가운데)"),
    "ab_hub": (PIN_DH / 2, EAR_RH, "b_hubmid", "고정 핀(앞 고정 핀 막대 가운데)"),
    "rod_L": (PIN_DM / 2, EAR_RM, "rod_L", "왼쪽 끝 핀(왼쪽 막대 눈)"),
    "rod_R": (PIN_DM / 2, EAR_RM, "rod_R", "오른쪽 끝 핀(오른쪽 막대 눈)"),
}


def bearing(kind, rel):
    """귀가 앞 조각을 덮는 넓이(제곱밀리미터). rel = 앞 조각 축이 귀가 있는 막대 축에서 돈 각(도)"""
    r_p, r_e, fk, _ = JOINTS[kind]
    return ear_plan(r_p, r_e, EAR_ANG).intersection(affinity.rotate(front_plan(fk), rel, origin=(0, 0))).area


def rel_angle(kind, a_deg, rod_deg=None):
    """쓰는 자세(기울기 a_deg)의 상대 각. 앞 층 막대는 −2a, 끝 막대는 (막대 방향 − 뒤 짧은 막대 방향)"""
    if kind.startswith("ab"):
        return -2 * a_deg
    if kind == "rod_L":
        return (180.0 if rod_deg is None else rod_deg) - a_deg
    return (0.0 if rod_deg is None else rod_deg) - (a_deg + 180.0)


def _mod180(x):
    return (x + 90.0) % 180.0 - 90.0


@lru_cache(None)
def bayonet(kind):
    """귀가 지나가는 상대 각 창(0.25도 간격), 쓰는 범위에서 가장 작은 덮임 넓이, 창과 쓰는 범위 사이 각 여유"""
    use = [rel_angle(kind, a) for a in np.linspace(A_OPEN, A_FOLD, 18)]
    window = [r for r in np.arange(-180.0, 180.0, 0.25) if bearing(kind, r) < 0.01]
    full = ear_plan(*JOINTS[kind][:2], EAR_ANG).area
    b_min = min(bearing(kind, u) for u in use)
    margin = min(abs(_mod180(w - u)) for w in window for u in use) if window else 180.0
    return dict(window=window, b_min=b_min, full=full, margin=margin, use=(min(use), max(use)))


def key_rel(kind):
    """조립하는 상대 각: 앞 층 막대는 조립 각(기울기 20도), 끝 막대는 기울기 55도에서 끝 막대를 돌린 각"""
    if kind.startswith("ab"):
        return -2 * A_KEY
    return rel_angle(kind, A_ROD, ROD_KEY[kind[-1]])


ROD_KEY = {"L": 105.0, "R": -75.0}         # 끝 막대를 끼울 때의 방향(도, 오른쪽이 0, 반시계 +)


# ═════════════════ 힘(마찰 없는 정역학) ═════════════════
def tongs_statics(d, f_in):
    """오른쪽 막대에 f_in(뉴턴, +x), 왼쪽 막대에 f_in/3(+x)이 걸려 멈춰 있을 때 핀마다 막대가 받는 힘.
    돌려줌: F[(핀, 몸)] = 핀이 그 몸에 주는 힘, ground = 고정 핀이 받는 힘(뒤판 쪽), guide = 다리가 막대에 주는 세로 힘"""
    P = pins(d)
    bodies = dict(BAR_PINS, rL=["M0"], rR=["M4"])
    idx, n = {}, 0
    for b, ps in bodies.items():
        for p in ps:
            idx[(p, b)] = n
            n += 2
    iG = {"rL": n, "rR": n + 1}
    iE = n + 2                                     # 고정 핀에 뒤판이 주는 힘 (x, y)
    n += 4
    rows, rhs = [], []

    def add(co, v):
        r = np.zeros(n)
        for k, c in co:
            r[k] += c
        rows.append(r)
        rhs.append(v)
    ext = {"rR": f_in, "rL": f_in / 3.0}
    for b, ps in bodies.items():
        fx, fy, mo = [], [], []
        for p in ps:
            k = idx[(p, b)]
            x, y = P[p]
            fx.append((k, 1.0))
            fy.append((k + 1, 1.0))
            mo += [(k + 1, x), (k, -y)]
        vx = vm = 0.0
        if b in iG:
            x, y = P[ps[0]]
            fy.append((iG[b], 1.0))
            mo.append((iG[b], x))
            vx = -ext[b]
            vm = ext[b] * y
        add(fx, vx)
        add(fy, 0.0)
        add(mo, vm)
    joints = {}
    for b, ps in bodies.items():
        for p in ps:
            joints.setdefault(p, []).append(b)
    for p, bl in joints.items():
        ex = [(iE, 1.0)] if p == "M3" else []
        ey = [(iE + 1, 1.0)] if p == "M3" else []
        add([(idx[(p, b)], 1.0) for b in bl] + ex, 0.0)
        add([(idx[(p, b)] + 1, 1.0) for b in bl] + ey, 0.0)
    A, bb = np.array(rows), np.array(rhs)
    sol = np.linalg.lstsq(A, bb, rcond=None)[0]
    res = float(np.abs(A @ sol - bb).max())
    F = {k: (float(sol[v]), float(sol[v + 1])) for k, v in idx.items()}
    # 고정 핀이 뒤판 꼬치에 주는 힘 = −(뒤판이 핀에 주는 힘)
    return dict(F=F, ground=(-float(sol[iE]), -float(sol[iE + 1])), guide={b: float(sol[i]) for b, i in iG.items()}, resid=res, P=P)


Z_MID = dict(A=(ZA[0] + ZA[1]) / 2, B=(ZB[0] + ZB[1]) / 2, R=(ZR[0] + ZR[1]) / 2)
LOAD_CASES = {"in": ("출력 끝을 붙잡고 입력을 손으로 밂", HAND), "out": ("입력을 붙잡고 출력 끝을 손으로 밂", 3 * HAND)}


def _layer(body):
    return "R" if body in ("rL", "rR") else ("A" if body[0] == "a" else "B")


def force_report(d, case):
    """한 자세·한 경우의 힘: 핀 뿌리 굽힘(뉴턴밀리미터)·막대 굽힘·눈 힘·고정 핀 꼬치 힘"""
    st = tongs_statics(d, LOAD_CASES[case][1])
    F, P = st["F"], st["P"]
    owner = {p: next(b for b in BAR_PINS if b[0] == "a" and p in BAR_PINS[b]) for p in P}
    pin_m, pin_m0, pin_f = {}, {}, {}
    for p in P:
        mx = my = mx0 = my0 = 0.0
        fmax = 0.0
        for (pp, b), (fx, fy) in F.items():
            if pp != p or b == owner[p]:
                continue
            arm = Z_MID[_layer(b)] - Z_SH         # 가는 핀 몸통의 가장 아래(턱 윗면)까지
            arm0 = Z_MID[_layer(b)] - ZA[1]       # 굵은 턱 뿌리(막대 윗면)까지
            mx += fx * arm                        # 핀이 받는 힘은 −F, 굽힘 크기만 봄
            my += fy * arm
            mx0 += fx * arm0
            my0 += fy * arm0
            fmax = max(fmax, math.hypot(fx, fy))
        pin_m[p] = math.hypot(mx, my)
        pin_m0[p] = math.hypot(mx0, my0)
        pin_f[p] = fmax
    bend = {}
    for b, ps in BAR_PINS.items():
        a = math.radians(bar_angle(b, alpha_of(d)))
        u = (math.cos(a), math.sin(a))
        p0 = P[ps[0]]
        s = [(P[p][0] - p0[0]) * u[0] + (P[p][1] - p0[1]) * u[1] for p in ps]
        fp = [-F[(p, b)][0] * u[1] + F[(p, b)][1] * u[0] for p in ps]
        order = sorted(range(len(ps)), key=lambda i: s[i])
        best = 0.0
        for j in order:
            m = sum(fp[i] * (s[j] - s[i]) for i in order if s[i] < s[j] - 1e-9)
            best = max(best, abs(m))
        bend[b] = best
    eye = {(p, b): math.hypot(*v) for (p, b), v in F.items()}
    return dict(pin_m=pin_m, pin_m0=pin_m0, pin_f=pin_f, bend=bend, eye=eye, ground=math.hypot(*st["ground"]), resid=st["resid"], rod=LOAD_CASES[case][1])


# ═════════════════ 마찰을 넣은 정역학(핀 둘레·막대 옆 턱·홈 판·고정 핀 꼬치 모두 같은 마찰) ═════════════════
R_SK = K.TURN_D / 2                       # 고정 핀 막대가 꼬치 위에서 도는 반지름
# 받침: 고정 핀(가로·세로), 오른쪽 끝 핀 꼭지가 홈 판에(세로) — 막대 묶음이 고정 핀 둘레로 도는 것은 여기서만 막아요.
# 오른쪽 막대는 눈(핀)과 옆 턱 한 곳, 왼쪽 막대는 터널 두 끝. 왼쪽 끝 핀은 핀 틈이 쌓여 위아래로 3 mm 넘게 놀아서(wobble_m0)
# 왼쪽 막대 눈은 막대 묶음에 세로 힘을 주지 못해요(그 힘을 0 으로 둠). 그래서 힘이 하나로 정해져요(겹친 구속 없음).
# 예전 판은 두 끝 막대가 모두 긴 안내에 잡혀 막대 묶음이 고정 핀 둘레로 도는 것을 양쪽에서 막았어요(한 번 겹친 구속, 어느 쪽이 받는지는 틈에 달림).
# 오른쪽이 짧은 안내로 받으면 잠기는 마찰 계수가 0.22 까지 내려가요.
SUPPORTS = (("rL", BRL[0]), ("rL", BRL[1]), ("rR", sum(LAND_R) / 2))   # 왼쪽 막대: 터널 두 끝, 오른쪽 막대: 턱 한 곳


def pin_r(p):
    return pin_class(p)[0] / 2 + CLR


def _bar_dir(P, ps):
    (x0, y0), (x1, y1) = P[ps[0]], P[ps[-1]]
    return math.atan2(y1 - y0, x1 - x0)


def tongs_friction(d, mu, drive="R", sgn=1, it=400, rank=False, q=0.0):
    """칸 길이 d 에서 몰기 막대(drive = 'R' 오른쪽 손잡이 | 'L' 왼쪽)에 힘 1 을 움직이는 쪽으로 줄 때 반대쪽 막대가 내주는 힘.
    sgn = 칸 길이가 커지는(+1, 펴짐) / 작아지는(−1) 쪽. 각속도·막대 속도는 핀 자리를 조금 움직여 셈. 핀 마찰 돌림힘은 마찰 계수 곱하기 핀 반지름 곱하기 핀 힘(한계까지 큰 쪽).
    내주는 힘이 0 이하면 잠김. 풀이가 모이지 않으면 None"""
    eps = 1e-5
    P, P2 = pins(d), pins(d + sgn * eps)
    bodies = dict(BAR_PINS, rL=["M0"], rR=["M4"])
    owner = {p: next(b for b in BAR_PINS if b[0] == "a" and p in BAR_PINS[b]) for p in P}
    om = {b: (0.0 if b in ("rL", "rR") else (_bar_dir(P2, ps) - _bar_dir(P, ps)) / eps) for b, ps in bodies.items()}
    vel = {"rL": (P2["M0"][0] - P["M0"][0]) / eps, "rR": (P2["M4"][0] - P["M4"][0]) / eps}
    pairs = [(p, b) for b, ps in bodies.items() for p in ps if b != owner[p]]
    names = list(bodies)
    bi = {b: i for i, b in enumerate(names)}
    iG = 2 * len(pairs)
    iS = iG + 2
    sup = [(rb, x, "land") for rb, x in SUPPORTS] + [(owner["M4"], P["M4"][0], "groove")]
    iQ = iS + len(sup)
    A = np.zeros((3 * len(names) + 1, iQ + 1))
    A[-1, 2 * pairs.index(("M0", "rL")) + 1] = 1.0                 # 왼쪽 막대 눈의 세로 힘 0(왼쪽 끝 핀이 놀아서)

    def put(b, c, fx, fy, x, y):
        r = 3 * bi[b]
        A[r, c] += fx
        A[r + 1, c] += fy
        A[r + 2, c] += x * fy - y * fx
    for k, (p, b) in enumerate(pairs):
        x, y = P[p]
        put(b, 2 * k, 1, 0, x, y)
        put(b, 2 * k + 1, 0, 1, x, y)
        put(owner[p], 2 * k, -1, 0, x, y)
        put(owner[p], 2 * k + 1, 0, -1, x, y)
    o3 = owner["M3"]
    put(o3, iG, 1, 0, *P["M3"])
    put(o3, iG + 1, 0, 1, *P["M3"])
    for j, (b, x, _) in enumerate(sup):
        put(b, iS + j, 0, 1, x, CY)
    out, inn = ("rL", "rR") if drive == "R" else ("rR", "rL")
    put(out, iQ, -math.copysign(1, vel[out]), 0, P["M0" if out == "rL" else "M4"][0], CY)
    if rank:
        return int(np.linalg.matrix_rank(A)), A.shape
    b0 = np.zeros(A.shape[0])
    sd = math.copysign(1, vel[inn])
    b0[3 * bi[inn]] -= sd
    b0[3 * bi[inn] + 2] += (CY + q) * sd                             # q = 손이 미는 자리의 막대 가운데에서 옆 거리
    X = np.linalg.lstsq(A, b0, rcond=None)[0]
    for _ in range(it):
        bb = b0.copy()
        for k, (p, b) in enumerate(pairs):
            t = mu * pin_r(p) * math.hypot(X[2 * k], X[2 * k + 1]) * np.sign(om[b] - om[owner[p]])
            bb[3 * bi[b] + 2] += t
            bb[3 * bi[owner[p]] + 2] -= t
        bb[3 * bi[o3] + 2] += mu * R_SK * math.hypot(X[iG], X[iG + 1]) * np.sign(om[o3])
        for j, (b, x, kind) in enumerate(sup):
            nv = X[iS + j]
            sn = math.copysign(1, nv)
            if kind == "land":                               # 막대 옆면이 턱을 미끄러짐: 마찰은 막대 옆면 높이에서
                fx, yc = -mu * abs(nv) * np.sign(vel[b]), CY - sn * ROD_W / 2
            else:                                            # 꼭지가 홈 벽을 구르며 미끄러짐: 닿는 점의 미끄럼 속도 반대로
                vs = vel["rR"] + om[b] * sn * (PIN_DM / 2)
                fx, yc = -mu * abs(nv) * np.sign(vs), CY - sn * PIN_DM / 2
            bb[3 * bi[b]] -= fx
            bb[3 * bi[b] + 2] += yc * fx
        Xn = np.linalg.lstsq(A, bb, rcond=None)[0]
        if not np.all(np.isfinite(Xn)) or abs(Xn[iQ]) > 1e6:
            return None
        if np.max(np.abs(Xn - X)) < 1e-10:
            return float(Xn[iQ])
        X = 0.5 * X + 0.5 * Xn
    return float(X[iQ])


def tongs_rank(d):
    """받침이 힘을 하나로 정하는지: 힘 평형 식의 계수가 미지수 수와 같음(겹친 구속이 없음)"""
    rk, (nr, nc) = tongs_friction(d, 0.0, rank=True)
    return rk, nr, nc


@lru_cache(None)
def tongs_lock_mu(d, drive, sgn, q=0.0, top=3.0):
    """내주는 힘이 0 이 되는(잠기기 시작하는) 마찰 계수"""
    lo, hi = 0.0, top
    f = tongs_friction(d, hi, drive, sgn, q=q)
    if f is not None and f > 0:
        return top
    for _ in range(22):
        mid = (lo + hi) / 2
        f = tongs_friction(d, mid, drive, sgn, q=q)
        if f is None or f <= 0:
            hi = mid
        else:
            lo = mid
    return (lo + hi) / 2


# ═════════════════ 막대 안내 끼임(막대 하나: 핀 둘레 마찰 포함) ═════════════════
SQRT2 = math.sqrt(2.0)


def _lock_rod(mu, g1, g2, drive, load, tau):
    """막대 하나의 내줌(몰기 힘 1 을 +s 로 줄 때 받는 쪽이 얻는 힘). n126 의 _lock_one 과 같은 식에 핀 둘레 마찰 토크를 더함.
    g = (s, 면까지 거리, 'wall'|'floor'|'ceil'), drive·load = (s, q). tau = (부호, 'drive'|'load'|None): 핀 마찰 토크 μ·r·(핀 힘)"""
    choices = [((+1, -1) if g[2] == "wall" else ((+1,) if g[2] == "floor" else (-1,))) for g in (g1, g2)]
    best = None
    for s1 in choices[0]:
        for s2 in choices[1]:
            sig = (s1, s2)
            fr = [mu * (SQRT2 if g[2] == "ceil" else 1.0) for g in (g1, g2)]
            qpos = [-sig[0] * g1[1], -sig[1] * g2[1]]
            A = np.array([[fr[0] * sig[0], fr[1] * sig[1], 1.0],
                          [1.0, 1.0, 0.0],
                          [g1[0] + qpos[0] * fr[0] * sig[0], g2[0] + qpos[1] * fr[1] * sig[1], load[1]]])
            b = np.array([1.0, 0.0, drive[1]])
            if tau[1] == "drive":
                b[2] -= tau[0] * mu * tau[2]
            elif tau[1] == "load":
                A[2][2] += tau[0] * mu * tau[2]
            try:
                n1, n2, fl = np.linalg.solve(A, b)
            except np.linalg.LinAlgError:
                continue
            if sig[0] * n1 >= -1e-9 and sig[1] * n2 >= -1e-9:
                best = fl if best is None else min(best, fl)
    return best


def _first_lock(g1, g2, dr, ld, tau):
    for k in range(1, 301):
        mu = 0.01 * k
        fl = _lock_rod(mu, g1, g2, dr, ld, tau)
        if fl is not None and fl <= 1e-9:
            return mu
    return 9.0


Z_RODL_MID = (Z_RODL0 + ZR[1]) / 2
Z_RODR_MID = (Z_ROD0 + ZR[1]) / 2


def rod_geom(side, d):
    """막대 하나가 앞뒤(뒤판 쪽·앞쪽)로 기울 때의 자리(x): 핀, 끝(손 또는 받는 곳), 바닥(뒤쪽 받침) 범위, 지붕(앞쪽 받침 — 턱 자리뿐) 범위,
    핀이 미는 높이와 손이 미는 높이(막대 가운데 높이에서 잰 거리). 막대면 안(옆)은 턱 한 곳과 핀뿐이라 끼지 않아요(전체 마찰 검사에 들어 있음)"""
    if side == "L":
        p = pins(d)["M0"][0]
        tip = p - LR_L
        far = max(BRL_FAR, tip)
        return dict(pin=p, end=tip + 2.0, floor=(BRL[1], far), ceil=BRL,
                    q_pin=Z_MID["R"] - Z_RODL_MID, q_end=(Z_RODL0 - Z_RODL_MID, 0.0, ZR[1] - Z_RODL_MID), face=(ZR[1] - Z_RODL0) / 2)
    p = pins(d)["M4"][0]
    kn = p + KNOB_IN + KNOB_T
    # 손가락은 손잡이 판 앞면 어디든 밀 수 있어요: 판 뒷면 높이(가장 나쁜 곳)부터 판 앞면까지
    return dict(pin=p, end=p + KNOB_IN + KNOB_T / 2, floor=(p + N1_R, kn), ceil=BRR,
                q_pin=Z_MID["R"] - Z_RODR_MID, q_end=(KNOB_Z0 - Z_RODR_MID, (KNOB_Z0 + ZR[1]) / 2 - Z_RODR_MID, ZR[1] - Z_RODR_MID),
                face=(ZR[1] - Z_ROD0) / 2)


def rod_lock(side, who):
    """앞뒤로 기울어 끼기 시작하는 마찰 계수(가장 작은 값)와 그때의 경우. who = 'pin'(핀이 막대를 밂) | 'hand'(손이 막대 끝을 밂)"""
    worst, at = 9.0, ""
    for d in np.linspace(D_FOLD, D_OPEN, 5):
        G = rod_geom(side, d)
        for dirn in (+1, -1):
            f = (lambda x: x * dirn)
            # 막대가 앞뒤로 기울면 바닥에 닿는 곳과 지붕에 닿는 곳은 서로 반대 끝
            for ga, gb in ((min(G["floor"]), max(G["ceil"])), (max(G["floor"]), min(G["ceil"]))):
                if abs(ga - gb) < 1.0:
                    continue
                for qe in G["q_end"]:
                    if who == "pin":
                        dr, ld = (f(G["pin"]), G["q_pin"]), (f(G["end"]), qe)
                    else:
                        dr, ld = (f(G["end"]), qe), (f(G["pin"]), G["q_pin"])
                    mu = _first_lock((f(ga), G["face"], "floor"), (f(gb), G["face"], "ceil"), dr, ld, (0, None, 0.0))
                    if mu < worst:
                        worst, at = mu, f"기울기 {alpha_of(d):.0f}도, 미는 높이 뒤판에서 {qe + (Z_RODL_MID if side == 'L' else Z_RODR_MID):.1f} mm"
    return worst, at


# ═════════════════ 헛도는 양(핀 틈이 쌓임) ═════════════════
GUIDE_GAP = ROD_GAP                       # 막대와 안내 벽 틈(한쪽)


def play_out(d, clr=None):
    """오른쪽(입력) 막대를 붙잡고 왼쪽(출력) 막대 끝을 앞뒤로 밀 때 헛움직이는 양(mm, 한 방향).
    틈마다 그 틈이 출력 끝을 움직이는 몫 = 출력 끝에 힘 1 을 걸 때 그 마디가 받는 힘(일의 원리). 그래서 헛도는 양 = 틈 × 마디 힘의 합.
    clr = {'end': 끝 핀 틈, 'mid': 가운데 줄 핀 틈, 'rod': 끝 막대 눈 틈, 'skewer': 고정 핀 막대와 꼬치 틈}"""
    c = clr or dict(end=CLR, mid=CLR, rod=CLR, skewer=(K.TURN_D - K.SKEWER_D) / 2)
    st = tongs_statics(d, 3.0)                            # 출력 끝 힘 1
    tot = 0.0
    for (p, b), (fx, fy) in st["F"].items():
        if b[0] == "a":
            continue
        kind = "rod" if b in ("rL", "rR") else ("mid" if p in ("M1", "M2", "M3") else "end")
        tot += c[kind] * math.hypot(fx, fy)
    tot += c["skewer"] * math.hypot(*st["ground"])
    tot += GUIDE_GAP * sum(abs(v) for v in st["guide"].values())
    return tot


def wobble_m0(d):
    """왼쪽 끝 핀(왼쪽 막대 눈 자리)이 위아래로 놀 수 있는 양(한쪽, mm): 고정 핀·홈 판 꼭지가 잡고 칸 길이를 멈춘 채 왼쪽 끝 핀에 세로 힘 1 을 걸면
    틈마다 그 마디 힘만큼 움직여요(일의 원리, 헛도는 양과 같은 셈). 이 값이 왼쪽 막대를 턱 둘레로 기울여요"""
    P = pins(d)
    owner = {p: next(b for b in BAR_PINS if b[0] == "a" and p in BAR_PINS[b]) for p in P}
    pairs = [(p, b) for b, ps in BAR_PINS.items() for p in ps if b != owner[p]]
    names = list(BAR_PINS)
    bi = {b: i for i, b in enumerate(names)}
    n = 2 * len(pairs) + 4
    A = np.zeros((3 * len(names), n))
    rhs = np.zeros(3 * len(names))

    def put(b, c, fx, fy, x, y):
        r = 3 * bi[b]
        A[r, c] += fx
        A[r + 1, c] += fy
        A[r + 2, c] += x * fy - y * fx
    for k, (p, b) in enumerate(pairs):
        x, y = P[p]
        put(b, 2 * k, 1, 0, x, y)
        put(b, 2 * k + 1, 0, 1, x, y)
        put(owner[p], 2 * k, -1, 0, x, y)
        put(owner[p], 2 * k + 1, 0, -1, x, y)
    iG = 2 * len(pairs)
    put(owner["M3"], iG, 1, 0, *P["M3"])
    put(owner["M3"], iG + 1, 0, 1, *P["M3"])
    put(owner["M4"], iG + 2, 0, 1, *P["M4"])               # 홈 판(세로)
    put(owner["M4"], iG + 3, 1, 0, *P["M4"])               # 칸 길이를 멈추는 가로 힘(오른쪽 막대)
    r = 3 * bi[owner["M0"]]
    rhs[r + 1] -= 1.0
    rhs[r + 2] -= P["M0"][0]
    X = np.linalg.lstsq(A, rhs, rcond=None)[0]
    tot = sum(CLR * math.hypot(X[2 * k], X[2 * k + 1]) for k in range(len(pairs)))
    tot += (K.TURN_D - K.SKEWER_D) / 2 * math.hypot(X[iG], X[iG + 1]) + GP_C * abs(X[iG + 2])
    return tot, int(np.linalg.matrix_rank(A)), n


# ═════════════════ 손가락 끼임 ═════════════════
def max_inscribed_diameter(poly, tol=0.02):
    """도형 안에 들어가는 가장 큰 원의 지름(glm 이 짠 함수를 고쳐 씀): 안쪽으로 줄여 가며 비는지 봄"""
    if poly.is_empty:
        return 0.0
    x0, y0, x1, y1 = poly.bounds
    lo, hi = 0.0, max(x1 - x0, y1 - y0) / 2.0
    while hi - lo >= tol:
        mid = (lo + hi) / 2.0
        if poly.buffer(-mid, 32).is_empty:
            hi = mid
        else:
            lo = mid
    return 2.0 * lo


def scissor_free(d):
    """가위 꼴 막대(막대 10 + 끝 막대 눈 둘레)만 앞에서 볼 때 막대 사이 빈 곳(둘러싸인 구멍과 겉 껍질 안쪽 오목한 곳)에 들어가는 가장 큰 원 지름"""
    mv = movers(d)
    u = unary_union([K.D.man_plan(mv[k]) for k in BARS])
    holes = [Polygon(r) for g in getattr(u, "geoms", [u]) for r in g.interiors]
    pock = u.convex_hull.difference(u)
    parts = list(getattr(pock, "geoms", [pock])) + holes
    return max((max_inscribed_diameter(g) for g in parts if g.area > 1.0), default=0.0)


def pinch_gaps():
    """닫히는 틈: (이름, 접힌 끝 틈, 펴진 끝 틈, 그 틈을 닫는 가장 큰 힘(손 10 뉴턴, 마찰 없음), 까닭)"""
    out = []
    ds = np.linspace(D_FOLD, D_OPEN, 7)
    BL, BR = bridge("L"), bridge("R")
    gl = [float((bar_at("a0", d) + bar_at("b0", d)).min_gap(BL, 60.0)) for d in ds]
    low = bx(-200, 200, 0, 200, -1.0, Z_EAR_R)                    # 귀 밑까지만: 그 위 귀·꼭지는 홈 판 바로 밑(앞뒤 틈 0.5)과 홈 속이라 손가락이 들어갈 곳이 아니에요
    gr = [float(((bar_at("a4", d) + bar_at("b4", d)) ^ low).min_gap(BR, 60.0)) for d in ds]
    gb = [(pins(d)["M0"][0] - STOP_L[1]) - BRL[1] for d in ds]
    gk = [(pins(d)["M4"][0] + KNOB_IN) - BRR[1] for d in ds]
    out.append(("왼쪽 짧은 막대 둘과 왼쪽 다리", max(gl), min(gl), HAND, "손이 왼쪽 막대 끝을 직접 당길 때 10, 손잡이를 밀 때는 3분의 1"))
    out.append(("오른쪽 짧은 막대 둘과 오른쪽 다리", max(gr), min(gr), 3 * HAND, "손이 왼쪽 막대 끝을 당기면 오른쪽은 3배 힘으로 움직여요"))
    out.append(("왼쪽 막대 멈춤 턱과 왼쪽 다리 오른쪽 면", max(gb), min(gb), HAND, "펴진 끝 멈춤: 왼쪽 막대를 직접 당길 때 10, 손잡이를 밀 때는 3분의 1"))
    out.append(("손잡이 판과 다리 바깥 면", max(gk), min(gk), 3 * HAND, "접힌 끝 멈춤: 왼쪽 막대를 밀면 손잡이 판은 3배 힘으로 다가와요"))
    return out


# ═════════════════ 뽑는 자세 ═════════════════
def bar_print(kind):
    m = bar_local(kind)
    return m.translate((0, 0, -m.bounding_box()[2]))


def rod_print(side):
    """윗면(앞면)을 바닥에: 눈·몸통·턱·손잡이 판 윗면이 한 평면"""
    m = rod_local(side).rotate((180, 0, 0))
    bb = m.bounding_box()
    return m.translate((-bb[0], -bb[1], -bb[2]))


PRINTS = {"a_long": ("뒤 긴 막대", lambda: bar_print("a_long")), "a_hub": ("고정 핀 막대", lambda: bar_print("a_hub")),
          "a_short": ("뒤 짧은 막대", lambda: bar_print("a_short")), "b_long": ("앞 긴 막대", lambda: bar_print("b_long")),
          "b_hub": ("앞 고정 핀 막대", lambda: bar_print("b_hub")),
          "b_short": ("앞 짧은 막대", lambda: bar_print("b_short")), "rodL": ("왼쪽 막대", lambda: rod_print("L")),
          "rodR": ("오른쪽 막대", lambda: rod_print("R")), "brL": ("왼쪽 다리", lambda: bridge_print("L")), "brR": ("오른쪽 다리", lambda: bridge_print("R"))}
FILES = {"a_long": "144-back-long.stl", "a_hub": "144-back-fixed.stl", "a_short": "144-back-short.stl", "b_long": "144-front-long.stl",
         "b_hub": "144-front-fixed.stl",
         "b_short": "144-front-short.stl", "rodL": "144-rod-left.stl", "rodR": "144-rod-right.stl", "brL": "144-guide-left.stl", "brR": "144-guide-right.stl"}


def overhang_layers(m, dz=0.3, allow=1.0):
    """뽑는 자세 입체를 층마다 잘라, 위층이 아래층(45도 비탈 허용)보다 밖으로 나간 넓이: (가장 큰 층의 넓이, 높이)"""
    top = m.bounding_box()[5]
    prev = K.D.man_slice(m, dz / 2)
    worst, at = 0.0, 0.0
    z = dz / 2 + dz
    while z < top - 0.05:
        cur = K.D.man_slice(m, z)
        a = cur.difference(prev.buffer(dz * allow + 0.03, 16)).area
        if a > worst:
            worst, at = a, z
        prev = cur
        z += dz
    return worst, at


def thin_report(m, zs):
    worst, at = 0.0, 0.0
    for z in zs:
        a = K.D.thin_area(K.D.man_slice(m, z), K.MIN_WALL)
        if a > worst:
            worst, at = a, z
    return worst, at


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file=FILES["a_long"], label="뒤 긴 막대(핀 셋이 한 몸, 둘째·셋째 칸)", count=2, make=PRINTS["a_long"][1],
         pose="막대를 바닥에 눕히고 핀 셋이 위로 서게 뽑아요. 핀 끝의 귀 밑은 45도 비탈이라 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요"),
    dict(file=FILES["a_hub"], label="고정 핀 막대(가운데 굵은 핀에 꼬치 구멍)", count=1, make=PRINTS["a_hub"][1],
         pose="뒤 긴 막대와 같이 핀이 위로 서게 뽑아요. 서포트 없이 뽑혀요"),
    dict(file=FILES["a_short"], label="뒤 짧은 막대(긴 핀 하나 + 보통 핀 하나)", count=2, make=PRINTS["a_short"][1],
         pose="핀 둘이 위로 서게 뽑아요. 서포트 없이 뽑혀요"),
    dict(file=FILES["b_long"], label="앞 긴 막대(긴 홈이 난 구멍 셋)", count=2, make=PRINTS["b_long"][1], pose="납작하게 눕혀 뽑아요. 서포트 없이 뽑혀요"),
    dict(file=FILES["b_hub"], label="앞 고정 핀 막대(가운데 구멍이 큰 것)", count=1, make=PRINTS["b_hub"][1], pose="납작하게 눕혀 뽑아요. 서포트 없이 뽑혀요"),
    dict(file=FILES["b_short"], label="앞 짧은 막대(긴 홈이 난 구멍 둘)", count=2, make=PRINTS["b_short"][1], pose="납작하게 눕혀 뽑아요. 서포트 없이 뽑혀요"),
    dict(file=FILES["rodL"], label="왼쪽 막대(출력, 3배로 움직임, 멈춤 턱이 한 몸)", count=1, make=PRINTS["rodL"][1], pose="앞면을 바닥에 놓고 뽑아요. 서포트 없이 뽑혀요"),
    dict(file=FILES["rodR"], label="오른쪽 막대(입력, 손잡이 판이 한 몸)", count=1, make=PRINTS["rodR"][1], pose="앞면을 바닥에 놓고 뽑아요. 서포트 없이 뽑혀요"),
    dict(file=FILES["brL"], label="왼쪽 다리(지붕 있는 터널 + 홈 길)", count=1, make=PRINTS["brL"][1],
         pose="뒤판에 닿는 면을 바닥에 놓고 뽑아요. 터널 지붕이 뾰족해서 서포트가 필요 없어요"),
    dict(file=FILES["brR"], label="오른쪽 다리(바닥 없는 터널 + 앞 홈 판)", count=1, make=PRINTS["brR"][1],
         pose="앞면(홈 판이 있는 면)을 바닥에 놓고 뽑아요. 터널은 위로 열려서 서포트가 필요 없어요"),
]
SKEWERS = [
    dict(len=SK_FIX, count=1, use=f"고정 핀 꼬치(뒤판 {H_FIX} 구멍에서 뒤 고리와 고정 핀 막대를 꿰어 앞 고리까지)", at=[H_FIX]),
    dict(len=SK_BR, count=5, use=f"다리 고정 꼬치(뒤판 {'·'.join(H_BR_L + H_BR_R)} 구멍에서 다리의 막힌 구멍 끝까지)", at=list(H_BR_L + H_BR_R)),
]
RINGS = {2: 2, 4: 0}
BUY = []


# ═════════════════ 검사 도우미 ═════════════════
def pin_ko(p):
    return {"M": "가운데 줄", "T": "위 줄", "B": "아래 줄"}[p[0]] + f" {int(p[1]) + (1 if p[0] == 'M' else 0)}번째 핀"


def _centers(sec):
    return sorted(((g.centroid.x, g.centroid.y, g.area) for g in getattr(sec, "geoms", [sec])), key=lambda t: t[0])


def pin_spacing():
    """뒤 긴 막대를 앞 층 높이에서 잘라 핀 가운데 사이, 앞 긴 막대를 잘라 구멍 가운데 사이(구멍 안쪽 고리의 가운데)를 잼"""
    pa = _centers(K.D.man_slice(bar_local("a_long"), Z_MID["B"]))
    sb = K.D.man_slice(bar_local("b_long"), Z_MID["B"])
    holes = sorted((Polygon(r).centroid.x for g in getattr(sb, "geoms", [sb]) for r in g.interiors))
    pr = [math.sqrt(a / math.pi) for _, _, a in pa]
    hr = [Point(x, 0).distance(sb.boundary) for x in holes]
    return [p[0] for p in pa], holes, pr, hr


def free_x(side, d):
    """끝 막대를 x 로 밀어 뒤 짧은 막대의 핀에 닿는 양쪽 끝을 재어 그 가운데(실제 입체)"""
    bar = bar_at("a0" if side == "L" else "a4", d)
    rod = rod_at(side, d)

    def hit(t):
        return vol(rod.translate((t, 0, 0)) ^ bar) > 1e-3
    hi = bisect(hit, 0.0, 2.0, 16)
    lo = bisect(lambda t: hit(-t), 0.0, 2.0, 16)
    return pins(d)["M0" if side == "L" else "M4"][0] + (hi - lo) / 2, hi + lo


def stop_d():
    """접힌 끝: 손잡이 판이 오른쪽 다리 바깥 면에, 펴진 끝: 왼쪽 막대 멈춤 턱이 왼쪽 다리 오른쪽 면에 닿는 칸 길이(실제 입체를 움직여 잼)"""
    BR, BL = bridge("R"), bridge("L")
    ext = bisect(lambda d: vol(rod_at("L", d) ^ BL) > 1e-3, (D_FOLD + D_OPEN) / 2, D_OPEN + 2.0, 24)
    lo, hi = D_FOLD - 2.0, (D_FOLD + D_OPEN) / 2          # 작은 d 쪽: lo 에서 닿음, hi 에서 안 닿음
    for _ in range(24):
        mid = (lo + hi) / 2
        if vol(rod_at("R", mid) ^ BR) > 1e-3:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2, ext


def all_objs(d):
    o = movers(d)
    o.update(statics())
    return o


def _net_W(plan, x, t):
    """막대 평면을 x = 일정한 선으로 잘라 그 단면의 굽힘 단면 계수(두께 t)"""
    seg = plan.intersection(LineString([(x, -50), (x, 50)]))
    ys = []
    for g in getattr(seg, "geoms", [seg]):
        if g.length > 0:
            y0, y1 = sorted((g.coords[0][1], g.coords[-1][1]))
            ys.append((y0, y1))
    A = sum(y1 - y0 for y0, y1 in ys)
    yc = sum((y1 - y0) * (y0 + y1) / 2 for y0, y1 in ys) / A
    I = sum(((y1 - yc) ** 3 - (y0 - yc) ** 3) / 3 for y0, y1 in ys)
    c = max(max(abs(y0 - yc), abs(y1 - yc)) for y0, y1 in ys)
    return t * I / c, t * A


def stresses():
    """출력 끝을 붙잡고 입력을 손 10 뉴턴으로 밂(in) / 입력을 붙잡고 출력 끝을 손 10 뉴턴으로 밂(out), 다섯 자세의 가장 큰 응력.
    핀은 턱 윗면(가는 몸통 뿌리)과 턱 뿌리(막대 윗면) 두 곳, 고정 핀은 꼬치 구멍을 뺀 고리 단면"""
    t = ZA[1] - ZA[0]
    Wb = {k: _net_W(K.D.man_plan(bar_local(k)), L, t)[0] for k in ("b_long", "b_hub")}
    Wa = t * BAR_W ** 2 / 6
    A_tb = (2 * EYE_R - (PIN_D + 2 * CLR)) * t
    A_m = (2 * EYE_RM - (PIN_DM + 2 * CLR)) * t
    A_h = (2 * EYE_RM - (PIN_DH + 2 * CLR)) * t
    A_me = (2 * EYE_R - (PIN_DM + 2 * CLR)) * t
    A_rod = 2 * (EYE_R + EXT - SLOT_RM) * (ZR[1] - ZR[0])
    W_sk = math.pi * K.SKEWER_D ** 3 / 32

    def W_pin(p, D):
        if p == "M3":
            return math.pi * (D ** 4 - K.TURN_D ** 4) / (32 * D)
        return math.pi * D ** 3 / 32
    out = dict(pin=(0, ""), pin0=(0, ""), bar=(0, ""), eye=(0, ""), sk=(0, ""), G=0.0, pinF=(0, ""))
    for d in np.linspace(D_FOLD, D_OPEN, 5):
        for case in ("in", "out"):
            r = force_report(d, case)
            tag = f"{LOAD_CASES[case][0]}, 기울기 {alpha_of(d):.0f}도"
            for p, m in r["pin_m"].items():
                D = pin_class(p)[0]
                s_ = KT * m / W_pin(p, D)
                s0 = KT * r["pin_m0"][p] / W_pin(p, D + 2 * SH_W)
                if s_ > out["pin"][0]:
                    out["pin"] = (s_, f"{pin_ko(p)}(지름 {D:g}), {tag}")
                if s0 > out["pin0"][0]:
                    out["pin0"] = (s0, f"{pin_ko(p)}, {tag}")
                if r["pin_f"][p] > out["pinF"][0]:
                    out["pinF"] = (r["pin_f"][p], f"{pin_ko(p)}, {tag}")
            for b, m in r["bend"].items():
                s_ = m / (Wb[BARS[b][0]] if BARS[b][0] in Wb else Wa)
                if s_ > out["bar"][0]:
                    out["bar"] = (s_, f"{name_ko(b)}, {tag}")
            for (p, b), f in r["eye"].items():
                A = A_rod if b in ("rL", "rR") else (A_h if p == "M3" else (A_m if p in ("M1", "M2") else (A_me if p[0] == "M" else A_tb)))
                if f / A > out["eye"][0]:
                    out["eye"] = (f / A, f"{pin_ko(p)} 둘레, {tag}")
            sk = r["ground"] * Z_MID["B"] / W_sk
            if sk > out["sk"][0]:
                out["sk"] = (sk, tag)
            out["G"] = max(out["G"], r["ground"])
    return out


def ear_stress(F=HAND):
    """앞 조각을 앞으로 10 뉴턴 당길 때 귀 둘이 나눠 받음: 귀 뿌리 굽힘(층과 나란한 방향)과 핀 목 당김(층을 가로지름)"""
    arm = (EAR_RE - PIN_D / 2) / 2
    s_ear = (F / 2) * arm / (EAR_W * EAR_H ** 2 / 6)
    s_neck = KT * F / (math.pi * (PIN_D / 2) ** 2)
    return s_ear, s_neck


def peg_pull(forces, anchors, foot):
    """다리가 뒤판에서 들리려 할 때 꼬치 하나가 받는 가장 큰 뽑는 힘(n133 과 같은 셈: 발자국 껍질의 변 하나를 축으로 들리고, 꼬치는 축에서 거리에 비례해 받음).
    forces = [(x, y, 앞으로 힘, 판 위 힘 x, 판 위 힘 y, 높이)]"""
    hull = orient(foot.convex_hull, 1.0)
    cs = list(hull.exterior.coords)
    worst = 0.0
    for (x0, y0), (x1, y1) in zip(cs[:-1], cs[1:]):
        ln = math.hypot(x1 - x0, y1 - y0)
        if ln < 1e-6:
            continue
        n = (-(y1 - y0) / ln, (x1 - x0) / ln)                       # 안쪽(왼쪽) 법선
        dist = (lambda px, py: (px - x0) * n[0] + (py - y0) * n[1])
        M = sum(fz * dist(px, py) - (fx * n[0] + fy * n[1]) * h for px, py, fz, fx, fy, h in forces)
        if M <= 0:
            continue
        ds = [dist(*a) for a in anchors]
        s2 = sum(v * v for v in ds)
        worst = max(worst, M * max(ds) / s2)
    return worst


def bridge_pulls():
    """다리 꼬치 뽑는 힘: 막대 끝을 손으로 앞으로 10 뉴턴 당길 때, 멈춤에 30 뉴턴이 걸릴 때"""
    res = {}
    fl = K.D.man_slice(bridge("L"), 0.3)            # 뒤판에 닿는 발자국
    worst = 0.0
    for d in (D_FOLD, D_OPEN):
        xt = pins(d)["M0"][0] - LR_L
        x_l, x_r = BRL[0], BRL[1]
        r_roof = HAND * (x_r - xt) / (x_r - x_l)
        worst = max(worst, peg_pull([(x_l, CY, r_roof, 0, 0, 0), (x_r, CY, -(r_roof - HAND), 0, 0, 0)], [K.hole(h) for h in H_BR_L], fl))
    res["L"] = worst
    fr = K.D.man_slice(bridge("R"), 0.3)
    worst = 0.0
    zc = (Z_ROD0 + ZR[1]) / 2
    for d in (D_FOLD, D_OPEN):
        p = pins(d)["M4"][0]
        xt, xb = p + KNOB_IN + KNOB_T / 2, p + N1_R
        r_roof = HAND * (xt - xb) / (BRR[1] - xb)
        worst = max(worst, peg_pull([(BRR[1], CY, r_roof, 0, 0, 0)], [K.hole(h) for h in H_BR_R], fr))
    # 접힌 끝 멈춤: 손잡이 판이 다리 바깥 면을 왼쪽으로 30 뉴턴(왼쪽 막대를 손으로 밀 때)
    worst = max(worst, peg_pull([(BRR[1], CY, 0, -3 * HAND, 0, (KNOB_Z0 + ZR[1]) / 2)], [K.hole(h) for h in H_BR_R], fr))
    res["R"] = worst
    # 펴진 끝 멈춤: 왼쪽 막대 턱이 왼쪽 다리 오른쪽 면을 왼쪽으로 10 뉴턴(왼쪽 막대를 손으로 당길 때)
    res["L"] = max(res["L"], peg_pull([(BRL[1], CY, 0, -HAND, 0, Z_MID["R"])], [K.hole(h) for h in H_BR_L], fl))
    return res


def path_worst():
    """조립 경로를 입체로 따라가며 가장 큰 겹침: 책상 위에서 앞 막대 내리기 · 펼친 채 접기 · 뒤판에 걸기 · 끝 막대 끼워 돌리기 · 다리 끼우기 · 고리"""
    worst, where = 0.0, ""

    def upd(v, w):
        nonlocal worst, where
        if v > worst:
            worst, where = v, w
    dk = d_of(A_KEY)
    A_k = {n: bar_at(n, dk) for n in BARS if n[0] == "a"}
    for n in BARS:
        if n[0] != "b":
            continue
        for dz in (20.0, 10.0, 6.0, 4.0, 2.0, 1.0, 0.0):
            m = bar_at(n, dk, dz)
            upd(sum(ov(m, a) for a in A_k.values()), f"{name_ko(n)}를 조립 각에서 {dz:g} mm 위에서 내릴 때")
    for a_deg in (A_KEY, 25.0, 30.0, 35.0, 40.0, 45.0, 50.0, A_ROD):
        v, w = pair_worst({n: bar_at(n, d_of(a_deg)) for n in BARS})
        upd(v, f"기울기 {a_deg:g}도로 접을 때 {w}")
    base = dict(skF=sk_fix(), spc=ring_solid(Z_SPC[0]), board=board_solid())
    for dz in (20.0, 10.0, 5.0, 2.0, 0.0):
        for n in BARS:
            m = bar_at(n, D_OPEN, dz)
            upd(sum(ov(m, b) for b in base.values()), f"막대 묶음을 {dz:g} mm 앞에서 꼬치에 끼울 때")
    tongs = {n: bar_at(n, D_OPEN) for n in BARS}
    tongs.update(base)
    for side in "LR":
        k = ROD_KEY[side]
        u = 180.0 if side == "L" else 0.0
        for dz in (20.0, 8.0, 4.0, 2.0, 0.0):
            m = rod_at(side, D_OPEN, k, dz)
            upd(sum(ov(m, b) for b in tongs.values()), f"{'왼쪽' if side == 'L' else '오른쪽'} 막대를 비스듬히 {dz:g} mm 위에서 내릴 때")
        for t in np.linspace(0.0, 1.0, 9):
            m = rod_at(side, D_OPEN, k + (u - k) * t)
            upd(sum(ov(m, b) for b in tongs.values()), f"{'왼쪽' if side == 'L' else '오른쪽'} 막대를 돌려 눕힐 때")
    full = dict(tongs, rodL=rod_at("L", D_OPEN), rodR=rod_at("R", D_OPEN))
    for dx in (80.0, 50.0, 30.0, 15.0, 5.0, 0.0):
        m = bridge("L").translate((-dx, 0, 0))
        upd(sum(ov(m, b) for b in full.values()), f"왼쪽 다리를 왼쪽에서 {dx:g} mm 남기고 막대에 꿸 때")
    for dz in (30.0, 15.0, 5.0, 1.0, 0.0):
        m = bridge("R").translate((0, 0, dz))
        upd(sum(ov(m, b) for b in full.values()), f"오른쪽 다리를 {dz:g} mm 앞에서 덮을 때")
    for dz in (20.0, 5.0, 0.0):
        m = ring_solid().translate((0, 0, dz))
        upd(sum(ov(m, b) for b in full.values()), f"앞 고리를 {dz:g} mm 남기고 끼울 때")
    return worst, where


# ═════════════════ 글에 쓰는 값 ═════════════════
STROKE_IN = D_OPEN - D_FOLD                       # 오른쪽 막대 13.2
STROKE_OUT = 3 * STROKE_IN                        # 왼쪽 막대 39.7
PLAY_FOLD, PLAY_OPEN = 2 * play_out(D_FOLD), 2 * play_out(D_OPEN)
LOCK_LINK = {d: min(tongs_lock_mu(d, "R", s) for s in (1, -1)) for d in (D_FOLD, D_OPEN)}
SKC = ("#d9b47a", "#6b4f2a")


def _r(v, n=0):
    return f"{v:.{n}f}"


GUIDE = dict(
    principle="레이지 통즈는 막대를 X 자로 엇갈려 핀으로 이은 사슬이에요. 마름모 네 칸이 한 줄로 이어져 있어서 한 칸이 늘어나면 모든 칸이 똑같이 늘어나요. "
              "가운데 줄의 네 번째 핀(오른쪽에서 두 번째)을 뒤판에 고정했어요. 이 핀을 고정 핀이라고 불러요. 그래서 오른쪽 끝 핀은 고정 핀에서 한 칸, 왼쪽 끝 핀은 세 칸 떨어져 있어요. "
              f"오른쪽 막대(입력)를 {_r(STROKE_IN, 1)} mm 밀고 당기면 왼쪽 막대(출력)는 반대 방향으로 3배인 {_r(STROKE_OUT, 1)} mm 움직여요. "
              "거리가 3배가 되는 대신 힘은 3분의 1로 줄어요. 높은 선반의 물건을 집는 집게나 늘어나는 문, 접는 거울 팔이 이 원리예요. "
              "핀이 많아서 핀마다 조금씩 남긴 틈이 쌓여요. 그래서 왼쪽 막대 끝이 꽤 흔들려요. 끝이 흔들리는 정도를 재 보는 것도 이 장치로 배우는 것이에요.",
    steps=[
        f"꼬치를 잘라요. {SK_FIX} mm 1개(고정 핀), {SK_BR} mm 5개(다리 고정). 자른 끝은 사포로 다듬어요. 고리는 {RING_T:g} mm 짜리 2개를 써요.",
        "책상 위에서 만들어요. 뒤판에 걸기 전이에요. 뒤 막대 다섯 개를 핀이 위로 오게 놓아요. 왼쪽부터 짧은 것, 긴 것, 긴 것, 고정 핀 막대(가운데 굵은 핀에 꼬치 구멍), 짧은 것이에요. "
        "짧은 막대는 긴 핀(꼭지)이 가운데 줄 끝에 오게 놓아요. 그림처럼 막대를 아주 길게 펴서 늘어놓아요. 이때 막대가 가로와 이루는 각(기울기)은 20도쯤이에요. "
        "이 모양은 막대를 끼울 때만 써요. 다 만든 뒤에는 이만큼 펴지지 않아요.",
        "앞 막대 다섯 개(짧은 것 둘, 긴 것 둘, 가운데 구멍이 큰 앞 고정 핀 막대 하나)를 왼쪽부터 하나씩 위에서 내려 핀에 끼워요. 핀 끝의 귀(납작한 날개 둘)가 구멍의 긴 홈과 같은 방향일 때만 들어가요. "
        "막대를 하나 끼울 때마다 이미 끼운 막대가 함께 움직여요. 그러니 길게 편 모양을 손으로 잡고 끼워요. 마지막 앞 짧은 막대는 핀 둘에 한꺼번에 끼워요. "
        "다 끼우면 막대를 오므려 마름모 모양으로 접어요. 그러면 귀가 홈과 어긋나서 앞 막대가 핀에서 빠지지 않아요.",
        f"{SK_FIX} mm 꼬치를 뒤판 뒤에서 {H_FIX} 구멍으로 밀어 넣어요. 앞에서 {RING_T:g} mm 고리 하나를 뒤판까지 끼워요(뒤 고리). "
        f"접은 막대 묶음의 고정 핀(가운데에 구멍이 있는 굵은 핀)을 이 꼬치에 끼워요. 걸고 나면 막대 묶음을 기울기 {A_OPEN:g}도, 곧 쓰는 범위에서 가장 편 모양으로 펴 둬요.",
        "왼쪽 막대의 눈(구멍 고리)을 왼쪽 끝 가운데 핀에 끼워요. 막대를 위로 비스듬히(왼쪽 위로 75도쯤) 세워야 귀와 홈이 맞아 들어가요. 끼운 뒤 막대를 왼쪽 수평으로 눕혀요.",
        f"오른쪽 막대의 눈을 오른쪽 끝 가운데 핀(꼭지가 길게 솟은 핀)에 끼워요. 막대를 오른쪽 아래로 75도쯤 기울여야 들어가요. 끼운 뒤 막대를 오른쪽 수평으로 올려요. 막대 묶음은 그대로 가장 편 모양(기울기 {A_OPEN:g}도)으로 둬요.",
        f"왼쪽 다리(막대가 들어가는 터널 모양 부품)를 왼쪽에서 왼쪽 막대 끝에 꿰어 밀어 넣어요. 왼쪽 막대가 다리의 터널 속으로 들어가요. 막대의 멈춤 턱(걸려서 막대를 멈추게 하는 튀어나온 곳)은 다리 오른쪽에 남아요. "
        f"{SK_BR} mm 꼬치 두 개를 뒤판 뒤에서 {H_BR_L[0]}·{H_BR_L[1]} 구멍으로 다리 속 끝까지 밀어요.",
        f"오른쪽 다리를 앞에서 오른쪽 막대 위에 덮어요. 오른쪽 끝 핀의 긴 꼭지가 다리 앞 홈 판의 긴 홈에 들어가게 맞춰요. 손잡이 판은 다리 오른쪽에 와요. 다리 발(다리에서 오른쪽으로 내민 곳)은 손잡이 판 위쪽 옆에 와요. "
        f"{SK_BR} mm 꼬치 세 개를 뒤에서 {'·'.join(H_BR_R)} 구멍으로 다리 속 끝까지 밀어요. "
        f"고정 핀 꼬치 앞 끝에 {RING_T:g} mm 고리를 끼워요. 꼬치가 고리 앞으로 5 mm 쯤 나와요.",
        f"손잡이 판 가운데를 손가락으로 밀고 당겨 봐요. 오른쪽 막대가 {_r(STROKE_IN, 1)} mm 가면 왼쪽 막대는 반대로 {_r(STROKE_OUT, 1)} mm 가요. "
        "손잡이 판이 오른쪽 다리에 닿으면 접힌 끝에서 멈춰요. 왼쪽 막대의 멈춤 턱이 왼쪽 다리에 닿으면 펴진 끝에서 멈춰요. "
        f"오른쪽 막대를 붙잡고 왼쪽 막대 끝을 앞뒤로 흔들어 봐요. 끝이 움직이는 거리가 접힌 쪽에서 {_r(PLAY_FOLD)} mm, 편 쪽에서 {_r(PLAY_OPEN)} mm 쯤이에요. 핀 틈이 쌓인 것이에요. "
        "막대 사이와 다리 옆에 손가락을 넣지 않아요. 뻑뻑하면 핀에 연필심 가루를 문질러요.",
    ],
    ask=[
        f"오른쪽 막대를 10 mm 밀면 왼쪽 막대는 몇 mm 갈까요? 고정 핀을 가운데 줄의 다른 핀으로 옮기면 배율(입력보다 출력이 몇 배 움직이는지)이 어떻게 달라질까요?",
        "핀이 13개인데 핀 하나의 틈이 조금만 커져도 왼쪽 막대 끝은 왜 크게 흔들릴까요? 막대가 많이 접혔을 때(기울기 72도)와 펴졌을 때(55도) 중 언제 더 흔들릴까요?",
    ],
    simplify=[
        f"원본 치수 그대로예요. 막대 핀 사이는 {L:g} mm 예요. 칸 길이는 접힌 끝(막대 기울기 72도)에서 {_r(D_FOLD, 1)} mm, 펴진 끝(55도)에서 {_r(D_OPEN, 1)} mm 예요. 기울기는 막대가 가로와 이루는 각이에요. 고정 핀 자리만 뒤판 구멍 {H_FIX} 에 맞췄어요.",
        "모델(책의 기계를 본뜬 3D 설계)에서 한 줄로 이어지는 막대 둘(아래 핀에서 가운데 핀을 지나 다음 위 핀까지)은 실제로 한 몸이에요. 그래서 긴 막대 하나로 뽑았어요. 이렇게 해서 핀이 달린 막대는 긴 것 여섯, 짧은 것 넷이에요. 끝 막대(왼쪽·오른쪽 막대)는 따로 둘이 있어요.",
        f"핀은 꼬치가 아니라 뒤 막대와 한 몸으로 뽑은 굵은 핀이에요. 위·아래 줄 {PIN_D:g} mm, 힘을 많이 받는 가운데 줄 {PIN_DM:g} mm, 고정 핀 {PIN_DH:g} mm 이고 뿌리는 한 둘레 더 굵어요. "
        "핀 끝의 귀와 구멍의 긴 홈은 막대를 아주 길게 편 모양(기울기 20도)에서만 맞아요. 쓰는 동안은 귀와 홈이 서로 55도 이상 어긋나요. 이 55도는 귀와 홈 사이의 각이에요. 그래서 앞 막대와 끝 막대가 빠지지 않아요. "
        "고리는 고정 핀 꼬치에 끼우는 둘뿐이에요.",
        "막대 묶음이 고정 핀 둘레로 도는 것은 오른쪽 끝 핀의 긴 꼭지가 오른쪽 다리 앞 홈 판에서 막아요. 원래처럼 두 끝 막대를 모두 긴 안내로 잡으면 서로 버티느라 뻑뻑해져요. "
        "그래서 오른쪽 막대는 눈과 다리 오른쪽 끝의 짧은 턱 한 곳만 옆을 받쳐요. 손잡이 판이 다리 바깥 면에 닿으면 접힌 끝(72도)에서 멈춰요. 왼쪽 막대의 멈춤 턱이 왼쪽 다리에 닿으면 펴진 끝(55도)에서 멈춰요.",
        "막대 묶음을 처음 끼울 때만 아주 길게 펴요. 그 모양은 뒤판 위가 아니라 책상 위에서 만들어요. 뒤판에 건 뒤에는 다리가 막아서 그 모양이 되지 않아요. 뒤판에 건 뒤에는 기울기 55도에서 72도 사이에서만 움직여요.",
        "손가락 조심: 펴질 때 왼쪽 짧은 막대와 왼쪽 다리 사이, 왼쪽 막대 멈춤 턱과 왼쪽 다리 사이가 닫혀요. 접힐 때는 손잡이 판과 오른쪽 다리 사이가 닫혀요. 이때 손으로 왼쪽 막대를 밀면, 손잡이 판은 미는 힘의 3배로 다리 쪽으로 다가와요. 틈에 손가락을 넣지 않아요.",
    ],
    note="뒤 막대는 핀이 위로 서게 뽑아요. 앞 막대와 끝 막대는 눕혀서 뽑아요. 왼쪽 다리는 뒤판에 닿는 면을, 오른쪽 다리는 앞면을 바닥에 놓아요. 모두 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. "
         f"핀 틈이 한쪽 {CLR:g} mm 로 작아요. 그래서 핀이 빡빡하면 구멍을 칼등(날이 없는 쪽)으로 살짝 다듬어요. 칼은 어른과 함께 써요. "
         "막대가 멈춤에 닿으면 억지로 더 밀지 말아요. 접힌 끝 가까이에서는 힘이 많이 들고 뻑뻑해질 수 있어요. 핀에 연필심 가루를 문지르면 부드러워져요.",
)


# ═════════════════ 검사 ═════════════════
POSES = (D_FOLD + 0.05, 18.5, 22.0, 25.5, D_OPEN - 0.05)


def check():
    rows = []
    # 1 원본 치수(입체를 잘라 잼)
    pa, hb, pr, hr = pin_spacing()
    sp_ok = len(pa) == 3 and len(hb) == 3 and all(abs((pa[i + 1] - pa[i]) - L) < 0.02 and abs((hb[i + 1] - hb[i]) - L) < 0.02 for i in range(2))
    rows.append(K.row("원본 치수: 막대 핀 사이 25 mm(모델 0.5), 칸 길이 15.45~28.68 mm(기울기 72~55도), 고정 핀은 가운데 줄 넷째, 끝 막대는 가운데 줄 양 끝(뒤 긴 막대·앞 긴 막대를 잘라 잼)", sp_ok
                      and abs(alpha_of(D_FOLD) - A_FOLD) < 1e-6 and abs(alpha_of(D_OPEN) - A_OPEN) < 1e-6,
                      f"뒤 긴 막대 핀 가운데 사이 {pa[1] - pa[0]:.3f}·{pa[2] - pa[1]:.3f} mm, 앞 긴 막대 구멍 가운데 사이 {hb[1] - hb[0]:.3f}·{hb[2] - hb[1]:.3f} mm(모델 0.5 에 50 을 곱한 25). "
                      f"칸 길이 {D_FOLD:.2f}~{D_OPEN:.2f} mm(25 의 2배에 기울기의 코사인을 곱함). 고정 핀 자리는 모델 ({MODEL_XF[0]:g}, {MODEL_XF[1]:g}) 를 가까운 뒤판 구멍 {H_FIX} ({XF:g}, {CY:g}) 로 옮김. "
                      f"원본 좌표 범위 가로 마이너스 101~105 mm 와 견줘 끝 막대 끝은 펴질 때 왼쪽 {pins(D_OPEN)['M0'][0] - LR_L:.1f}, 오른쪽 손잡이 판 {pins(D_OPEN)['M4'][0] + KNOB_IN + KNOB_T:.1f}"))
    # 2 배율 3(실제 입체)
    xl = [free_x("L", d) for d in (D_FOLD, 22.0, D_OPEN)]
    xr = [free_x("R", d) for d in (D_FOLD, 22.0, D_OPEN)]
    s_out, s_in = xl[2][0] - xl[0][0], xr[2][0] - xr[0][0]
    rat = -s_out / s_in
    rat_mid = -(xl[1][0] - xl[0][0]) / (xr[1][0] - xr[0][0])
    rows.append(K.row("입력 얼마에 출력 얼마: 왼쪽 막대가 오른쪽 막대의 반대 방향으로 3배 움직임(끝 막대를 x 로 밀어 핀에 닿는 양쪽 끝의 가운데를 세 자세에서 잼)",
                      abs(rat - 3.0) < 0.01 and abs(rat_mid - 3.0) < 0.01 and abs(s_in - STROKE_IN) < 0.05,
                      f"접힌 끝에서 펴진 끝까지 오른쪽 막대 {s_in:.2f} mm, 왼쪽 막대 {s_out:.2f} mm(반대 방향), 비 {rat:.4f}, 중간 자세까지는 {rat_mid:.4f}. "
                      f"원본은 입력 행정 13.2, 출력 39.7. 끝 막대가 핀에 대해 노는 양 {xl[0][1]:.2f} mm(핀 틈 한쪽 {CLR:g} 의 2배)"))
    # 3 멈춤(입체)
    df, de = stop_d()
    rows.append(K.row("접힌 끝·펴진 끝 멈춤을 모양으로: 접힌 끝은 손잡이 판이 오른쪽 다리 바깥 면에, 펴진 끝은 왼쪽 막대 멈춤 턱이 왼쪽 다리 오른쪽 면에 닿음(끝 막대를 움직여 다리와 닿는 자세를 잼)",
                      abs(alpha_of(df) - A_FOLD) < 0.3 and abs(alpha_of(de) - A_OPEN) < 0.3,
                      f"닿는 기울기 접힘 {alpha_of(df):.2f}도(원본 72), 펴짐 {alpha_of(de):.2f}도(원본 55). 손잡이 판은 막대 아래쪽 {-KNOB_Y[0]:g}·위쪽 {KNOB_Y[1]:g} mm 로 다리 바깥 면(턱 구멍 밖)에, "
                      f"왼쪽 막대 멈춤 턱({STOP_L[1] - STOP_L[0]:g} mm 길이, 위아래 {STOP_L[2]:g} mm)은 왼쪽 다리 오른쪽 면에 닿아요"))
    # 4 겹침
    worst, where = 0.0, ""
    for d in POSES:
        v, w = pair_worst(all_objs(d))
        for k_, m_ in movers(d).items():
            for nm, st in (("board", board_solid()), ("stage", stage_base())):
                if _bb_hit(m_, st):
                    vv = vol(m_ ^ st)
                    if vv > v:
                        v, w = vv, f"{name_ko(k_)}와 {KO[nm]}"
        if v > worst:
            worst, where = v, f"{w}, 기울기 {alpha_of(d):.1f}도"
    rows.append(K.row("부품 겹침 0(막대 10·끝 막대 2·다리 2·꼬치 6·고리 2·뒤판·바닥판을 다섯 자세에서 쌍마다 잼)", worst <= TOL_V,
                      f"가장 큰 겹침 {worst:.4f} 세제곱밀리미터 {where}".rstrip()))
    # 5 돌려 거는 핀
    bs = {k: bayonet(k) for k in JOINTS}
    ok_b = all(v["window"] and v["margin"] >= 15.0 and v["b_min"] >= 0.5 * v["full"] and bearing(k, key_rel(k)) < 0.01 for k, v in bs.items())
    rows.append(K.row("돌려 거는 핀(베이어닛): 귀가 홈을 지나는 각은 조립 각 하나뿐, 쓰는 범위(기울기 55~72도)와 15도 넘게 떨어짐, 쓰는 동안 귀가 앞 조각을 절반 넘게 덮음(평면으로 0.25도마다 잼)", ok_b,
                      " ".join(f"{JOINTS[k][3]}: 지나가는 각 폭 {(len(v['window']) / 2) * 0.25:.2f}도(양쪽 귀라 두 곳), 쓰는 범위와 사이 {v['margin']:.1f}도, 덮는 넓이 가장 작을 때 {v['b_min']:.1f}(귀 {v['full']:.1f}) 제곱밀리미터."
                               for k, v in bs.items())
                      + f" 조립 각: 앞 막대는 기울기 {A_KEY:g}도(책상 위에서 길게 편 모양), 왼쪽 막대는 수평에서 {180 - ROD_KEY['L']:g}도 세움, 오른쪽 막대는 {-ROD_KEY['R']:g}도 내림(막대 묶음은 펴진 끝)"))
    # 6 조립 경로
    pw, pwhere = path_worst()
    tilt = (K.TURN_D - K.SKEWER_D) / (HUB_TOP - ZA[0]) + (K.FIT_D - K.SKEWER_D) / (K.BOARD_T + Z_SPC[1])
    yfar = max(abs(v.bounding_box()[1] - CY) for v in movers(D_FOLD).values())
    back_gap = ZA[0] - yfar * math.tan(tilt)
    rows.append(K.row("조립 경로(입체로 따라감): 책상 위에서 앞 막대를 내려 끼움, 조립 각에서 접음, 꼬치에 걸기, 끝 막대를 비스듬히 끼워 눕힘, 다리 꿰기·덮기, 고리 — 걸리는 곳 없음. 막대 묶음이 고정 핀 꼬치 위에서 기울어도 뒤판에 안 닿음",
                      pw <= TOL_V and back_gap >= 0.5,
                      f"가장 큰 겹침 {pw:.4f} 세제곱밀리미터 {pwhere}".rstrip() + f". 고정 핀 막대가 꼬치 위에서 기울 수 있는 각 {math.degrees(tilt):.2f}도(구멍 틈 나누기 핀 길이, 뒤판 구멍 틈 나누기 뒤판과 뒤 고리 두께). "
                      f"그만큼 기울면 고정 핀에서 {yfar:.0f} mm 떨어진 막대 뒷면이 뒤판 쪽으로 {yfar * math.tan(tilt):.2f} mm 와서 {back_gap:.2f} mm 남아요"))
    # 7 멈춤이 핀을 지킴
    rod_turn = max(math.degrees(math.atan((2 * LAND_C + 2 * CLR) / (sum(LAND_R) / 2 - pins(d)["M4"][0]))) for d in (D_FOLD, D_OPEN))
    rod_turn_l = math.degrees(math.atan(2 * ROD_GAP / (BRL[1] - BRL[0])))
    mrg = min(v["margin"] for v in bs.values())
    rows.append(K.row("뒤판에 건 뒤에는 돌려 거는 핀이 풀리지 않음: 멈춤(55~72도)이 조립 각(20도)을 막고, 끝 막대는 다리가 수평으로 잡아 조립 각(수평에서 75도)이 되지 않음",
                      alpha_of(de) - A_KEY >= 15.0 and mrg >= 15.0 and max(rod_turn, rod_turn_l) + 1.0 < mrg,
                      f"기울기는 {alpha_of(de):.1f}~{alpha_of(df):.1f}도에서만 움직여 조립 각 {A_KEY:g}도와 {alpha_of(de) - A_KEY:.0f}도 떨어져요. 오른쪽 막대는 눈(핀 틈 {CLR:g})과 턱(틈 {LAND_C:g}) 사이에서 "
                      f"{rod_turn:.1f}도, 왼쪽 막대는 터널(길이 {BRL[1] - BRL[0]:g}, 벽 틈 {ROD_GAP:g}) 속에서 {rod_turn_l:.1f}도 넘게 못 돌아요(쓰는 범위와 귀가 빠지는 각 사이 {mrg:.0f}도). "
                      f"다리를 빼고 막대 묶음을 길게 펴야 풀려요"))
    # 8 귀·목
    s_ear, s_neck = ear_stress()
    rows.append(K.row(f"앞 조각을 앞으로 손 {HAND:g} 뉴턴 당겨도 귀와 핀 목이 견딤: 귀 뿌리 굽힘은 층과 나란해 {LIM_P:.1f}, 핀 목 당김은 층을 가로질러 {LIM_X:.2f} 아래(제곱밀리미터당 뉴턴), 귀 밑은 45도 비탈",
                      s_ear < LIM_P and s_neck < LIM_X and abs(EAR_H - EAR_CONE - 1.0) < 1e-9,
                      f"귀 둘이 반씩 받고 귀 뿌리에서 {(EAR_RE - PIN_D / 2) / 2:.2f} mm 떨어진 곳을 누른다고 보면 귀 뿌리(폭 {EAR_W:g}, 두께 {EAR_H:g}) 굽힘 {s_ear:.2f}, "
                      f"가장 가는 끝 핀(지름 {PIN_D:g}) 목 당김(뿌리 모서리 1.5배) {s_neck:.2f}. 귀 밑은 핀 둘레에서 바깥으로 45도로 올라가는 비탈({EAR_CONE:g} mm)이라 받침 없이 뽑아요"))
    # 9 힘
    st = stresses()
    rows.append(K.row(f"손 {HAND:g} 뉴턴으로 출력 끝을 붙잡고 입력을 밀 때와 그 반대(다섯 자세, 실제 핀 힘): 세워 뽑은 핀 {LIM_X:.2f}, 막대 굽힘·눈 둘레 {LIM_P:.1f}, 고정 핀 꼬치 굽힘 {LIM_SK:.1f} 아래(제곱밀리미터당 뉴턴)",
                      max(st["pin"][0], st["pin0"][0]) < LIM_X and st["bar"][0] < LIM_P and st["eye"][0] < LIM_P and st["sk"][0] < LIM_SK,
                      f"핀 힘 가장 큰 것 {st['pinF'][0]:.0f} 뉴턴({st['pinF'][1]}). 오른쪽 막대를 붙잡고 왼쪽 막대 끝을 손으로 밀면 출력 쪽 힘의 3배가 입력 쪽 마디에 걸리고, 접힌 끝(72도)에서 "
                      f"막대가 가로에서 크게 기울어 마디 힘이 손 힘의 12배가 돼요. "
                      f"핀 굽힘(앞 층 가운데 높이에 힘, 뿌리 모서리 {KT:g}배): 가는 몸통 뿌리(턱 윗면) {st['pin'][0]:.2f}({st['pin'][1]}), 굵은 턱 뿌리 {st['pin0'][0]:.2f}. "
                      f"핀 지름: 위·아래 줄 {PIN_D:g}, 가운데 줄 {PIN_DM:g}, 고정 핀 {PIN_DH:g}(꼬치 구멍을 뺀 고리 단면). "
                      f"막대 굽힘(앞 막대는 가운데 구멍을 뺀 단면) {st['bar'][0]:.2f}({st['bar'][1]}). 눈 둘레 당김 {st['eye'][0]:.2f}({st['eye'][1]}). "
                      f"고정 핀 꼬치(뒤판 앞면에서 앞 층 가운데 {Z_MID['B']:.1f} mm 에 {st['G']:.0f} 뉴턴) {st['sk'][0]:.1f}"))
    # 10 뽑는 힘
    bp = bridge_pulls()
    rows.append(K.row(f"꼬치 뽑는 힘: 고정 핀 꼬치와 다리 꼬치 하나가 받는 뽑는 힘이 {PEG_PULL / 1.1:.1f} 뉴턴 아래(꼭 끼운 꼬치가 뽑히기 시작하는 힘 {PEG_PULL:g} 나누기 1.1, n133 과 같은 값)",
                      HAND <= PEG_PULL / 1.1 and max(bp.values()) <= PEG_PULL / 1.1,
                      f"막대 묶음을 손 {HAND:g} 뉴턴으로 앞으로 당겨 고정 핀 꼬치 혼자 받아도 {HAND:.1f}. 끝 막대 끝을 앞으로 {HAND:g} 뉴턴 당기면 막대가 다리 지붕 모서리와 바닥을 지렛대처럼 눌러요. "
                      f"다리가 발자국의 한 변을 축으로 들린다고 보면(꼬치는 축에서 거리에 비례해 받음) 왼쪽 다리 꼬치 하나 {bp['L']:.1f}, 오른쪽 다리(멈춤에 30 뉴턴이 걸려 넘어지려 할 때 포함) {bp['R']:.1f} 뉴턴"))
    # 11 막대 안내 끼임(앞뒤로 기울기)
    lk = {(s_, w_): rod_lock(s_, w_) for s_ in "LR" for w_ in ("pin", "hand")}
    mn = min(v[0] for v in lk.values())
    rows.append(K.row(f"입력·출력 막대가 앞뒤로 기울어 끼지 않음: 모든 접촉(핀 둘레·다리 바닥·지붕)이 같은 마찰일 때 잠기기 시작하는 마찰 계수 {LOCK_NEED:g} 이상", mn >= LOCK_NEED,
                      "; ".join(f"{'왼쪽(출력)' if s_ == 'L' else '오른쪽(입력)'} 막대, {'핀이 밂' if w_ == 'pin' else '손이 끝을 밂'}: {v[0]:.2f}({v[1]})" for (s_, w_), v in lk.items())
                      + f". 손가락이 미는 높이는 손잡이 판 뒷면(뒤판에서 {KNOB_Z0:g} mm, 판 아래는 손가락이 들어갈 곳이 없어요)부터 앞면까지 모두, 바닥과 지붕은 다리 양 끝 모서리를 바꿔 가며 잼. "
                      f"막대면 안(옆) 끼임은 다음 줄의 막대 묶음 전체 마찰에 들어 있어요"))
    # 12 엇갈린 지렛대 전체 마찰(입력 막대 옆 턱, 홈 판, 고정 핀 모두 포함)
    ds_ = np.linspace(D_FOLD, D_OPEN, 7)
    lockR = min((tongs_lock_mu(d, "R", s_, q), alpha_of(d), q) for d in ds_ for s_ in (1, -1) for q in KNOB_Q)
    lockL = min(tongs_lock_mu(d, "L", s_) for d in ds_ for s_ in (1, -1))
    rk = [tongs_rank(d) for d in (D_FOLD, D_OPEN)]
    warn = ("연필심 가루" in GUIDE["steps"][-1] and "뻑뻑" in GUIDE["note"])
    rows.append(K.row(f"손잡이를 밀고 당길 때 막대 묶음 전체가 잠기지 않음: 핀 13곳·고정 핀 꼬치·홈 판 꼭지·막대 옆 턱의 마찰을 모두 넣어 왼쪽 막대가 내주는 힘이 0 이 되는 마찰 계수 {LOCK_NEED:g} 이상(접힌 끝에서 펴진 끝까지 일곱 자세, 미는 쪽·당기는 쪽, 손가락이 손잡이 판 위·가운데·아래를 밂). 받침이 힘을 하나로 정함(겹친 구속 없음)",
                      warn and lockR[0] >= LOCK_NEED and all(r_[0] == r_[1] == r_[2] for r_ in rk),
                      f"가장 작은 값 {lockR[0]:.2f}(기울기 {lockR[1]:.0f}도, 손가락이 막대 가운데에서 {lockR[2]:+g} mm). 막대 묶음이 고정 핀 둘레로 도는 것은 오른쪽 끝 핀 꼭지가 오른쪽 다리 앞 홈 판에서만 막고, "
                      f"오른쪽 막대는 눈과 턱 한 곳({LAND_R[1] - LAND_R[0]:g} mm 길이, 틈 {LAND_C:g}), 왼쪽 막대는 터널 두 끝에서 받쳐요. 힘 평형 식의 계수 {rk[0][0]}, 식 수·미지수 수 {rk[0][1]}·{rk[0][2]}. "
                      f"참고: 왼쪽 막대를 손으로 밀어 손잡이를 움직이면 {lockL:.2f}(힘이 3배로 커지는 쪽이라 원래 무거워요). 출력한 플라스틱끼리 마찰은 0.2~0.4"))
    # 13 헛도는 양
    play_ok = all(abs(v - PIN_D / 2) < 0.02 for v in (pr[0], pr[2])) and abs(pr[1] - PIN_DM / 2) < 0.02 and all(abs((h - p_) - CLR) < 0.02 for h, p_ in zip(hr, pr))
    wob = max(wobble_m0(d)[0] for d in (D_FOLD, D_OPEN))
    rows.append(K.row(f"핀 틈(한쪽 {CLR:g})이 쌓여 출력 끝에서 헛도는 양을 재어 학생 글에 적음(틈은 입체를 잘라 재고, 틈마다 출력 끝을 움직이는 몫은 출력 끝에 힘 1 을 걸 때 그 마디가 받는 힘으로 셈)",
                      play_ok and f"{_r(PLAY_FOLD)} mm" in GUIDE["steps"][-1] and f"{_r(PLAY_OPEN)} mm" in GUIDE["steps"][-1],
                      f"잰 틈(한쪽): 끝 핀 {hr[0] - pr[0]:.2f}, 가운데 줄 핀 {hr[1] - pr[1]:.2f} mm, 고정 핀 막대와 꼬치 {(K.TURN_D - K.SKEWER_D) / 2:.2f}, 다리 벽 {GUIDE_GAP:g}. "
                      f"오른쪽 막대를 붙잡고 왼쪽 막대 끝을 앞뒤로 흔들면 접힌 끝에서 {PLAY_FOLD:.1f} mm, 중간에서 {2 * play_out(22.0):.1f} mm, 펴진 끝에서 {PLAY_OPEN:.1f} mm 흔들려요(왼쪽 막대 행정 {STROKE_OUT:.1f} mm). "
                      f"행정의 4분의 1({STROKE_OUT / 4:.1f} mm) 아래로 줄이려면 틈이 한쪽 0.05 mm 쯤이어야 해서 출력 틈으로는 못 줄여요. 틈 0.2 에서 0.15 로 줄여 {2 * play_out(D_FOLD, dict(end=0.2, mid=0.2, rod=0.2, skewer=(K.TURN_D - K.SKEWER_D) / 2)):.0f} mm 에서 {PLAY_FOLD:.0f} mm 로 줄었어요. "
                      f"같은 틈 때문에 왼쪽 끝 핀은 위아래로 {wob:.1f} mm 놀아요 — 왼쪽 막대는 그 핀에 매달리지 않고 터널이 곧게 잡아요"))
    # 14 손가락 끼임
    pg = pinch_gaps()
    sf = max(scissor_free(d) for d in POSES)
    enter = [g for g in pg if g[1] >= FING_D]
    ok_p = sf < FING_D and all(g[3] < PINCH_LIM / 4 and g[2] < 0.75 * FING_D for g in enter)
    rows.append(K.row(f"손가락 끼임(지름 {FING_D:g} mm 손가락, 손 {HAND:g} 뉴턴): 가위 꼴 막대 사이 빈 곳에는 손가락이 안 들어감. 손가락이 들어가는 닫히는 틈은 4분의 1 눌린 자리(틈 12 mm)에서 누르는 힘이 {PINCH_LIM / 4:g} 뉴턴(아파지기 시작하는 힘 {PINCH_LIM:g} 의 4분의 1) 아래",
                      ok_p and "손가락" in GUIDE["steps"][-1] and any("손가락" in s_ for s_ in GUIDE["simplify"]),
                      f"막대 사이 빈 곳(둘러싸인 마름모 속과 겉 오목한 곳)에 들어가는 가장 큰 원 지름 {sf:.1f} mm(다섯 자세). "
                      + " ".join(f"{g[0]}: 틈 {g[1]:.1f}에서 {g[2]:.1f} mm 로 닫힘, " + (f"손가락이 들어가고 누르는 힘 많아야 {g[3]:g} 뉴턴({g[4]})." if g[1] >= FING_D else "손가락이 안 들어가요.")
                                 for g in pg)))
    # 15 무대 안·긴 부품
    xmin = ymin = 9e9
    xmax = ymax = -9e9
    for d in POSES:
        for m_ in list(movers(d).values()) + list(statics().values()):
            bb = m_.bounding_box()
            xmin, xmax, ymin, ymax = min(xmin, bb[0]), max(xmax, bb[3]), min(ymin, bb[1]), max(ymax, bb[4])
    longest = max((max(fn().bounding_box()[3] - fn().bounding_box()[0], fn().bounding_box()[4] - fn().bounding_box()[1]), lab) for lab, fn in PRINTS.values())
    rows.append(K.row("모든 자세에서 뒤판 폭 안(가로 마이너스 115~115 mm), 위아래도 뒤판 안. 가장 긴 부품 180 mm 이하. 막대 묶음을 길게 펴서 끼우는 일은 책상 위에서 해요(뒤판 위가 아님)",
                      xmin > K.BOARD_X[0] + 2 and xmax < K.BOARD_X[1] - 2 and ymin > K.BASE_TOP + 4 and ymax < K.BOARD_Y[1] and longest[0] <= 180.0,
                      f"다섯 자세에서 가로 {xmin:.1f}~{xmax:.1f} mm, 세로 {ymin:.1f}~{ymax:.1f} mm. 가장 긴 부품 {longest[1]} {longest[0]:.1f} mm. "
                      f"조립 각(20도)의 모양은 가로 {pins(d_of(A_KEY))['M0'][0] - EYE_R:.0f}~{pins(d_of(A_KEY))['M4'][0] + EYE_R:.0f} mm 지만 책상 위에서 만들어요"))
    rows += check_more()
    return rows


def check_more():
    rows = []
    # 16 살 두께
    walls = {"앞 막대 끝 눈 둘레": EYE_R - (PIN_D / 2 + CLR), "앞 짧은 막대 가운데 줄 끝 눈 둘레": EYE_R - (PIN_DM / 2 + CLR),
             "앞 막대 가운데 눈 둘레": EYE_RM - (PIN_DM / 2 + CLR), "앞 고정 핀 막대 가운데 눈 둘레": EYE_RM - (PIN_DH / 2 + CLR),
             "긴 홈 끝 살": EYE_R + EXT - SLOT_RM, "고정 핀 둘레": PIN_DH / 2 - K.TURN_D / 2, "끝 막대 눈 둘레": EYE_R - (PIN_DM / 2 + CLR),
             "왼쪽 터널 벽": LEG[1] - TUN_HW, "오른쪽 터널 벽": LEG[1] - TUN_HWR, "오른쪽 늘인 기둥": LEG[1] - LEG_IN,
             "홈 판 옆 살": GP_HW - (PIN_DM / 2 + GP_C), "홈 판 끝 살": GP_SLOT[0] - (PIN_DM / 2 + GP_C) - GP_X0,
             "손잡이 판과 발 사이 발 살": FOOT_R[3] - FOOT_R[2]}
    for h in H_BR_L + H_BR_R:
        x, y = K.hole(h)
        side = "L" if h in H_BR_L else "R"
        sec = K.D.man_slice(bridge(side), 3.0)
        rings = [r for g in getattr(sec, "geoms", [sec]) for r in [g.exterior] + list(g.interiors) if not Polygon(r).contains(Point(x, y)) or r is g.exterior]
        walls[f"{h} 꼬치 구멍 둘레"] = min(LineString(r.coords).distance(Point(x, y)) for r in rings) - K.FIT_D / 2
        walls[f"{h} 구멍 위 지붕"] = (RAIL_TOP if side == "L" or K.hole(h)[1] < CY else TUN_TOP) - (BR_HOLE + K.FIT_D / 2)
    ths = {}
    for nm, (lab, fn) in PRINTS.items():
        m_ = fn()
        zs = [0.5 + 1.0 * k for k in range(int((m_.bounding_box()[5] - 0.5) // 1.0) + 1)]
        ths[lab] = thin_report(m_, zs)[0]
    wmin = min(walls.values())
    rows.append(K.row("살 두께 2 mm 이상(구멍 둘레는 설계 값과 다리를 잘라 잰 값, 부품마다 층으로 잘라 2 mm 보다 얇은 곳의 넓이도 잼)", wmin >= K.MIN_WALL - 1e-9 and max(ths.values()) < 1.0,
                      f"가장 얇은 곳 {wmin:.2f} mm({min(walls, key=walls.get)}). " + ", ".join(f"{k} {v:.2f}" for k, v in sorted(walls.items(), key=lambda kv: kv[1])[:6])
                      + ". 층마다 2 mm 보다 얇은 곳의 넓이(제곱밀리미터): " + ", ".join(f"{k} {v:.2f}" for k, v in ths.items())))
    # 17 서포트 없이·한 덩어리·물샐틈없음
    rep, ok_ov, bad_wt = [], True, []
    for nm, (lab, fn) in PRINTS.items():
        m_ = fn()
        area, at = overhang_layers(m_)
        ok_ov &= area < 1.0 and len(m_.decompose()) == 1 and abs(m_.bounding_box()[2]) < 1e-6
        rep.append(f"{lab} {area:.2f}")
        if not _watertight(m_):
            bad_wt.append(lab)
    rows.append(K.row("서포트 없이 뽑음(층마다 잘라 위층이 45도 보다 밖으로 나간 넓이가 0), 부품마다 한 덩어리, 바닥이 출력판에", ok_ov,
                      "뽑는 자세에서 가장 큰 층의 넓이(제곱밀리미터): " + ", ".join(rep) + ". 귀 밑과 핀 뿌리는 45도 비탈, 다리 터널 지붕과 꼬치 구멍 끝은 45도 뾰족 지붕이에요"))
    rows.append(K.row("STL 이 물샐틈없음(저장했다 다시 읽어 확인)", not bad_wt, f"부품 {len(PRINTS)}가지 모두 물샐틈없어요" if not bad_wt else "구멍 있음: " + ", ".join(bad_wt)))
    # 18 꼬치
    lens_ok = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS)
    sk_txt = GUIDE["steps"][0]
    tip = SK_FIX - SK_BACK - (Z_RING + RING_T)
    rows.append(K.row("꼬치: 길이 5 mm 단위·15 mm 이상, 뒤판 뒤로 2 mm 나옴, 고정 핀 꼬치 끝이 고리 앞으로 5 mm 쯤, 다리 꼬치는 막힌 구멍 속에서 끝남, 꼬치 자르기 글이 표와 같음, 고리 수",
                      lens_ok and abs(SK_BACK - K.BOARD_T - 2.0) < 1e-9 and 4.0 <= tip <= 6.0 and BR_HOLE - (SK_BR - SK_BACK) >= 0.3
                      and all(f"{s_['len']} mm {s_['count']}개" in sk_txt for s_ in SKEWERS) and f"{RING_T:g} mm 짜리 {sum(RINGS.values())}개" in sk_txt and SK_FIX - SK_BACK <= TIP,
                      f"고정 핀 꼬치 {SK_FIX} mm: 뒤판 뒤 2 mm, 뒤판 {K.BOARD_T:g}, 뒤 고리 {RING_T:g}, 고정 핀 막대(꼬치 구멍 길이 {HUB_TOP - ZA[0]:.1f}), 앞 고리 {RING_T:g}, 앞으로 {tip:.1f} mm. "
                      f"다리 꼬치 {SK_BR} mm {len(H_BR_L + H_BR_R)}개: 뒤판을 지나 다리 막힌 구멍 속 {SK_BR - SK_BACK:g} mm 까지(구멍 깊이 {BR_HOLE:g}). 고리 {sum(RINGS.values())}개(고정 핀 꼬치 앞뒤)"))
    # 19 구멍 자리
    ok_h = all(K.name_of(*K.hole(h)) == h for h in (H_FIX,) + H_BR_L + H_BR_R)
    rows.append(K.row("꼬치 자리가 뒤판 구멍 위(고정 핀 O6, 왼쪽 다리 B5·B7, 오른쪽 다리 T5·T7·U7)", ok_h and K.FIT_D > K.SKEWER_D and K.TURN_D > K.FIT_D,
                      f"고정 핀 {H_FIX} {K.hole(H_FIX)}, 왼쪽 다리 " + ", ".join(f"{h} {K.hole(h)}" for h in H_BR_L) + ", 오른쪽 다리 " + ", ".join(f"{h} {K.hole(h)}" for h in H_BR_R)
                      + f". 다리 구멍 지름 {K.FIT_D:g}(꼭 끼움), 고정 핀 막대 구멍 {K.TURN_D:g}(도는 구멍)"))
    # 20 학생 글
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [p_["label"] + " " + p_["pose"] for p_ in PARTS] + [s_["use"] for s_ in SKEWERS]
    bad = [s_ for s_ in ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "e-", "MPa") if any(s_ in t for t in texts + [r_[0] + " " + r_[2] for r_ in rows])]
    eng = [w for w in ("M0", "M3", "M4", " A ", " B ", "T1", "B1") if any(w in t for t in texts)]
    rows.append(K.row("학생 글(검사 글 포함)에 화살표·곱셈·나눗셈·지름 기호·세제곱·퍼센트 같은 기호가 없고, 부품을 영어 글자로 부르지 않음", not bad and not eng,
                      "없음" if not bad and not eng else f"있음: {bad + eng}"))
    warn_ok = ("책상 위" in GUIDE["steps"][1] and any("책상 위" in s_ for s_ in GUIDE["simplify"]) and "손가락을 넣지 않아요" in GUIDE["steps"][-1])
    rows.append(K.row("학생 글에 경고가 있음: 길게 펴서 끼우는 일은 책상 위에서, 막대 사이와 다리 옆에 손가락을 넣지 않아요", warn_ok, "조립 단계·바꾼 점·마지막 단계 글에 있음" if warn_ok else "빠짐"))
    return rows


# ═════════════════ 그림 ═════════════════
def _side(m):
    """왼쪽에서 본 모습(가로 = z, 세로 = y)"""
    return K.D.man_project(m.transform([[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]))


@lru_cache(None)
def _plans(d):
    o = dict(movers(d))
    o.update(statics())
    return {k: K.D.man_plan(v) for k, v in o.items()}


def _draw_tongs(f, P, op=0.95):
    for k in ("a0", "a1", "a2", "a3", "a4"):
        f.printed(P[k], op)
    for k in ("b0", "b1", "b2", "b3", "b4"):
        f.printed(P[k], op, "hp2")
    f.printed(P["rodL"], op)
    f.printed(P["rodR"], op)


def draw_assembly():
    dm = 22.0
    P = _plans(dm)
    f = K.Fig(1000, 720)
    f.text(20, 28, f"{NO:03d} {NAME} — 조립한 모습", "h", "start", px=True)
    f.text(20, 48, "주황 빗금 = 출력 부품(진한 빗금 = 앞 막대), 갈색 = 꼬치, 회색 = 고리. 왼쪽은 앞에서, 오른쪽은 왼쪽 옆에서 본 모습이에요.", "s", "start", px=True)
    sc = 3.0
    f.at(30 + 115 * sc, 90 + 173 * sc, sc)
    f.board(cols=("A", "U"), rows=(1, 15))
    f.printed(P["brL"], 0.9)
    _draw_tongs(f, P)
    f.printed(P["brR"], 0.8)                         # 오른쪽 다리는 앞 홈 판이 막대 묶음 앞에 있어 나중에 그려요
    for h in (H_FIX,) + H_BR_L + H_BR_R:
        f.path(Point(*K.hole(h)).buffer(K.SKEWER_D / 2, 24), *SKC, 0.9)
    f.path(P["ring"], "#dbe3ec", "#64748b", 0.9)
    f.text(XF, CY - 10.5, H_FIX, "hn")
    for h in H_BR_L + H_BR_R:
        x, y = K.hole(h)
        f.text(x, y - 7.5, h, "hn")
    pl = pins(dm)
    f.label(pl["M0"][0] - 40, CY + 3, -105, 140, f"왼쪽 막대(출력, {_r(STROKE_OUT, 1)} mm)", "start", "s")
    f.label(pl["M4"][0] + KNOB_IN + 2, CY + 7, 45, 140, f"손잡이 판(입력, {_r(STROKE_IN, 1)} mm)", "start", "s")
    f.label(XF, CY + 4, -20, 155, f"고정 핀({H_FIX}, 고리 둘)", "start", "s")
    f.label(-85, CY - 15, -105, 22, "왼쪽 다리(터널 + 홈 길)", "start", "s")
    f.label(100, CY - 12, 35, 22, "오른쪽 다리(손잡이 판이 닿아 멈춤)", "start", "s")
    f.label(GP_X0 + 3, CY + GP_HW - 1, 20, 125, "앞 홈 판(오른쪽 끝 핀 꼭지가 끼움)", "start", "s")
    f.line(BRR[1] - 2, CY - 16, BRR[1] - 2 + STROKE_IN, CY - 16, "arr", True, True)
    f.line(pl["M0"][0] - LR_L + 30, CY + 16, pl["M0"][0] - LR_L, CY + 16, "arr", True, True)
    # 옆(왼쪽에서): 쌓인 층
    S = statics()
    mv = movers(dm)
    f.at(800, 90 + 173 * sc, sc)
    f.text(f.xy(8, 0)[0], 66, "왼쪽에서 본 모습", "t", px=True)
    f.text(f.xy(8, 0)[0], 82, "(왼쪽이 뒤판)", "s", px=True)
    f.path(box(-K.BOARD_T, 3, 0, 173), "#e8d3b0", "#9a7b4f", 1.0)
    for k in ("a1", "a2", "a3"):
        f.printed(_side(mv[k]), 0.9)
    for k in ("b1", "b2", "b3"):
        f.printed(_side(mv[k]), 0.9, "hp2")
    f.path(_side(S["skF"]), *SKC, 0.9)
    f.path(_side(S["ring"]), "#dbe3ec", "#64748b", 0.9)
    f.path(_side(S["spc"]), "#dbe3ec", "#64748b", 0.9)
    f.label(ZA[0] + 1, CY + 25, 30, 120, "뒤 막대(핀)", "start", "s")
    f.label(ZB[1], CY - 25, 30, 40, "앞 막대", "start", "s")
    f.label(Z_RING + 1, CY + 2, 32, 80, "고리와 꼬치", "start", "s")
    lines = [f"꼬치: {SK_FIX} mm 1개(고정 핀 {H_FIX}), {SK_BR} mm 5개(다리 {'·'.join(H_BR_L + H_BR_R)}). 고리 {RING_T:g} mm 2개. 더 살 것은 없어요.",
             f"오른쪽 막대를 {_r(STROKE_IN, 1)} mm 밀면 왼쪽 막대는 반대로 {_r(STROKE_OUT, 1)} mm(3배) 가요. 기울기 55도(펴짐)~72도(접힘)에서 멈춰요.",
             f"핀 틈이 쌓여 왼쪽 막대 끝이 접힌 쪽에서 {_r(PLAY_FOLD)} mm, 편 쪽에서 {_r(PLAY_OPEN)} mm 쯤 흔들려요. 막대 사이와 다리 옆에 손가락을 넣지 않아요."]
    for i, ln in enumerate(lines):
        f.text(30, 640 + 20 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립")


def draw_parts():
    f = K.Fig(1000, 900)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품과 치수(mm)", "h", "start", px=True)
    cells = [("a_long", 2), ("a_hub", 1), ("a_short", 2), ("b_long", 2), ("b_hub", 1), ("b_short", 2), ("rodL", 1), ("rodR", 1), ("brL", 1), ("brR", 1)]
    for i, (k, n) in enumerate(cells):
        cx, cy = 130 + 250 * (i % 4), 120 + 250 * (i // 4)
        lab, fn = PRINTS[k]
        m = fn()
        bb = m.bounding_box()
        sc = min(2.6, 215 / (bb[3] - bb[0]), 150 / (bb[4] - bb[1]))
        f.text(cx, cy - 50, f"{lab} ({n}개)", "t", "middle", px=True)
        f.at(cx - sc * (bb[0] + bb[3]) / 2, cy + 40 + sc * (bb[1] + bb[4]) / 2 - 20, sc)
        f.printed(K.D.man_plan(m), 0.95, "hp2" if k.startswith("b") else "hp")
        f.text((bb[0] + bb[3]) / 2, bb[1] - 22 / sc, f"{bb[3] - bb[0]:.1f} 곱하기 {bb[4] - bb[1]:.1f}, 높이 {bb[5]:.1f}", "s")
    notes = [f"뒤 막대(핀이 위로 선 것): 핀 사이 {L:g}, 위·아래 줄 핀 지름 {PIN_D:g}, 가운데 줄 {PIN_DM:g}, 고정 핀 {PIN_DH:g}(뿌리는 {2 * SH_W:g} 더 굵음), 막대 폭 {BAR_W:g}, 두께 {ZA[1] - ZA[0]:g}. 핀 끝 귀 둘(폭 {EAR_W:g}, 높이 {EAR_H:g}, 밑은 45도 비탈).",
             f"앞 막대: 구멍 {PIN_D + 2 * CLR:.1f}·{PIN_DM + 2 * CLR:.1f}·{PIN_DH + 2 * CLR:.1f}(핀 틈 한쪽 {CLR:g}) + 귀가 지나는 긴 홈(폭 {SLOT_W:.1f}). 꼬치 {SK_FIX} mm 1개, {SK_BR} mm 5개, 고리 {RING_T:g} mm 2개.",
             "모두 서포트 없이 뽑아요. 왼쪽 다리는 뒤판에 닿는 면을, 오른쪽 다리는 앞면(홈 판 쪽)을, 끝 막대는 앞면을 바닥에 놓아요."]
    for i, ln in enumerate(notes):
        f.text(30, 832 + 20 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품")


def draw_steps():
    dk = d_of(A_KEY)
    K_ = _plans(dk)
    P = _plans(D_OPEN)
    base = box(-115, 5.5, 115, K.BASE_TOP)
    A_k = [K_[k] for k in BARS if k[0] == "a"]
    B_k = [K_[k] for k in BARS if k[0] == "b"]
    tong = [P[k] for k in BARS]
    rods = [P["rodL"], P["rodR"]]
    stk = [("뒤판", K.BOARD_T, "board"), ("뒤 고리", RING_T, "ring"), ("고정 핀 막대", HUB_TOP - ZA[0], "old"), ("앞 고리", RING_T, "new")]
    pl = pins(D_OPEN)
    steps = [
        dict(cap=f"꼬치를 잘라요: {SK_FIX} mm 1개, {SK_BR} mm 5개. 고리 {RING_T:g} mm 2개.", old=[base]),
        dict(cap="책상 위에서 뒤 막대 다섯을 핀이 위로 오게 길게 늘어놓아요(막대 기울기 20도쯤).", new=A_k, old=[base]),
        dict(cap="앞 막대 다섯을 위에서 내려 귀와 홈을 맞춰 끼우고, 막대를 오므려 접어요.", new=B_k, old=[base] + A_k),
        dict(cap=f"{SK_FIX} mm 꼬치를 뒤에서 {H_FIX} 로 넣고 뒤 고리를 끼운 뒤 막대 묶음의 고정 핀을 꼬치에 끼워요. 묶음은 기울기 {A_OPEN:g}도로 펴 둬요.", new=tong, old=[base], sk=[H_FIX],
             stack=stk[:3], stack_title=f"고정 핀 꼬치 옆모습({SK_FIX} mm)"),
        dict(cap="왼쪽 막대를 왼쪽 위로 비스듬히 세워 왼쪽 끝 핀에 끼우고 수평으로 눕혀요.", new=[P["rodL"]], old=[base] + tong, sk_old=[H_FIX],
             spin=[(pl["M0"][0], CY, 22, 105, 180)]),
        dict(cap="오른쪽 막대를 오른쪽 아래로 기울여 오른쪽 끝 핀에 끼우고 수평으로 올려요.", new=[P["rodR"]], old=[base] + tong + [P["rodL"]], sk_old=[H_FIX],
             spin=[(pl["M4"][0], CY, 22, -75, 0)]),
        dict(cap=f"왼쪽 다리를 왼쪽에서 막대 끝에 꿰고 {SK_BR} mm 꼬치 둘을 뒤에서 {'·'.join(H_BR_L)} 로 밀어요.", new=[P["brL"]], old=[base] + tong + rods, sk=list(H_BR_L), sk_old=[H_FIX],
             arrows=[(-104, CY + 22, -92, CY + 22)]),
        dict(cap=f"오른쪽 다리를 앞에서 덮고(꼭지가 홈 판 홈에) {SK_BR} mm 꼬치 셋을 뒤에서 넣어요. 고정 핀 꼬치 앞에 고리를 끼워요.", new=[P["brR"], P["ring"]], old=[base] + tong + rods + [P["brL"]],
             sk=list(H_BR_R), sk_old=[H_FIX] + list(H_BR_L), stack=stk, stack_title="고정 핀 꼬치 + 고리 옆모습"),
        dict(cap="손잡이 판을 밀고 당겨요. 왼쪽 막대가 반대로 3배 움직여요. 틈에 손가락을 넣지 않아요.", old=[base] + tong + rods + [P["brL"], P["brR"], P["ring"]],
             sk_old=[H_FIX] + list(H_BR_L + H_BR_R), arrows=[(BRR[1] + STROKE_IN - 2, CY - 16, BRR[1] - 2, CY - 16),
                                                            (pl["M0"][0] - LR_L + 30, CY + 16, pl["M0"][0] - LR_L, CY + 16)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("A", "U"), rows=(1, 15), turn=0, per_row=2, pw=440,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 2·3단계는 책상 위에서 해요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    g = GUIDE["steps"]
    d = D_OPEN
    mv = movers(d)
    S = statics()
    return dict(
        turn=0,
        view=dict(az=-24, el=24, zoom=1.15),
        steps=[
            dict(text=g[0], add=[]),
            dict(text=g[1], add=[dict(kind="print", file=FILES[BARS[n][0]], solid=mv[n]) for n in BARS if n[0] == "a"]),
            dict(text=g[2], add=[dict(kind="print", file=FILES[BARS[n][0]], solid=mv[n]) for n in BARS if n[0] == "b"]),
            dict(text=g[3], add=[dict(kind="skewer", len=SK_FIX, at=H_FIX, solid=S["skF"]), dict(kind="ring", t=RING_T, at=H_FIX, solid=S["spc"])]),
            dict(text=g[4], add=[dict(kind="print", file=FILES["rodL"], solid=mv["rodL"])]),
            dict(text=g[5], add=[dict(kind="print", file=FILES["rodR"], solid=mv["rodR"])]),
            dict(text=g[6], add=[dict(kind="print", file=FILES["brL"], solid=S["brL"])] + [dict(kind="skewer", len=SK_BR, at=h, solid=S["sk" + h]) for h in H_BR_L]),
            dict(text=g[7], add=[dict(kind="print", file=FILES["brR"], solid=S["brR"])] + [dict(kind="skewer", len=SK_BR, at=h, solid=S["sk" + h]) for h in H_BR_R]
                 + [dict(kind="ring", t=RING_T, at=H_FIX, solid=S["ring"])]),
            dict(text=g[8], add=[]),
        ],
    )
