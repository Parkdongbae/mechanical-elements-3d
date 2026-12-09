# 061 차동 두 단 속도 — 아래 축에 풀리 셋: L(헐거움)·M(고정, 빗면 기어 A)·R(헐거움, 가로로 유성 빗면 기어 P 를 실음).
# 셋째 빗면 기어 C 는 추 달린 마찰 띠(끈 + 50 g 추)가 붙잡는다. 같은 크기 빗면 셋이면 늘 αA + αC = 2φ (φ = R 의 각).
# 벨트가 M → 아래 축 1 배(단순), R → C 가 서 있으니 αA = 2φ → 2 배(차동), L → 아래 축 멈춤.
# 설계표: docs/mm507-sheets/061.md (풀리 넷 같은 지름, A·P·C 같은 빗면 기어, 꼭짓점 O 에서 셋이 만남)
# 레고로 짜는 법: 아래 축을 O 에서 둘로 나눈다. 앞 축(5칸) = L·M·A, 뒤 축(4칸) = C·R(헐겁게)·제동 북(901 작은 것).
# R 은 새로 뽑는 「운반 풀리」: 901 큰 것과 같은 홈에 둥근 구멍, 앞면에 팔 하나가 솟아 있고 팔의 가로 구멍(눈물방울)에
# 축 핀(핀 쪽 마찰 없음)을 꽂아 그 축 쪽에 유성 P(12이 빗면)를 끼운다. L 은 060 의 헐거운 큰 풀리를 빌려 쓴다.
import math
from functools import lru_cache

from shapely import affinity
from shapely.geometry import Polygon
from shapely.ops import unary_union

import common as CM
import holes as H
import parts as P
import solids as S
from draw import *  # noqa: F401,F403

NO = 61
NAME = "차동 두 단 속도"


# ═════════════ 글 도구 ═════════════
def tw(s, size=11):
    return sum(size * (1.0 if ord(c) > 0x2000 else 0.56) for c in s)


def wrap(s, px, size=11):
    lines, cur = [], ""
    for w in s.split(" "):
        t = (cur + " " + w) if cur else w
        if tw(t, size) > px and cur:
            lines.append(cur)
            cur = w
        else:
            cur = t
    if cur:
        lines.append(cur)
    return lines


def para(f, x, y, items, px, gap=5):
    for s in items:
        for i, ln in enumerate(wrap(s, px)):
            f.text(x + (0 if i == 0 else 8), y, ln, "s", "start", px=True)
            y += 16
        y += gap
    return y


# ═════════════ 치수(깊이 z: 앞 틀 안쪽 면 = 0) ═════════════
GAP = 44.0                                   # 두 틀 안쪽 면 사이
HB = 4.0                                     # 반 부시
R16 = CM.PUL_R["big"]
R8 = CM.PUL_R["small"]
BAND_R = 0.8
RB = R16 - CM.PUL_DEPTH + BAND_R             # 벨트 가운데 반지름 15.1
LOW = (0.0, 6 * STUD)                        # 아래 축: 틀 왼변 7번(y 48)
UP = (0.0, 12 * STUD)                        # 위 축: 틀 왼변 13번(y 96) — 11×15 틀은 홀수 번만 틀 면에 수직으로 뚫림(12번은 옆 구멍)
CC = UP[1] - LOW[1]
AX9 = 9 * STUD
FT = H.THICK                                 # 레고 틀·빔 두께 8 (출력 부품 두께 T = 7.8 과 다름)
# ── 조립 자리(단계 그림·겹침 검사, 틀 좌표 mm): x 오른쪽(= 아래 그림의 x), y 뒤(= 그림의 깊이 z, 앞 틀 안쪽 면 0),
#    z 위(= 그림의 높이 y, 아랫변 구멍 줄 0). 두 틀은 짧은 변이 아래로 서고(구멍 축 y), 왼변 구멍은 아래부터 1~15번.
FRAME = H.Frame("frame11x15", at=(0.0, -FT / 2, 0.0), i="+x", j="+z")          # 앞 틀(y −8~0)
FRAME_B = H.Frame("frame11x15", at=(0.0, GAP + FT / 2, 0.0), i="+x", j="+z")   # 뒤 틀(y 44~52)
FOOT_X = (0.0, 10 * STUD)                    # 아랫변 1번·11번(두 틀을 잇는 축)
Y_FOOT_AX = (-FT - HB, -FT - HB + AX9)       # 아래 잇는 9칸 축 −12~60(앞 끝 반 부시 바깥 면부터)
DESK = -FT / 2
# 상자 12이 빗면 기어(어림 치수 — 실물로 맞춰 봐야 함)
BV_Z = 12
BV_PITCH = 6.0      # 꼭짓점 O 에서 피치 면까지(피치 반지름 6, 원뿔 45°)
BV_BACK = 8.0       # O 에서 기어 뒷면까지(= 1칸)
BV_LEN = 4.4        # 기어 두께(뒷면 ~ 이 끝)
BV_TIP = 6.7        # 이끝 반지름
# 앞 축(5칸 축)
Z_L = (HB, HB + T)                           # 4 ~ 11.8
Z_M = (Z_L[1], Z_L[1] + T)                   # 11.8 ~ 19.6
Z_O = Z_M[1] + BV_BACK                       # 27.6 꼭짓점
Z_A = (Z_O - BV_BACK, Z_O - BV_BACK + BV_LEN)    # 19.6 ~ 24.0
Z_C = (Z_O + BV_BACK - BV_LEN, Z_O + BV_BACK)    # 31.2 ~ 35.6
Z_R = (Z_C[1] + 0.4, Z_C[1] + 0.4 + T)       # 36.0 ~ 43.8
FRONT_AX = (-2 * FT, -2 * FT + 5 * STUD)       # 2칸 빔(표시) 바깥 끝 ~ A 속: -15.6 ~ 24.4
BACK_AX = (GAP + FT + HB + T - 4 * STUD, GAP + FT + HB + T)   # C 속 ~ 제동 북 바깥 끝: 31.6 ~ 63.6
Z_DRUM = (GAP + FT + HB, GAP + FT + HB + T)    # 55.8 ~ 63.6
# 운반 풀리 팔
ARM_R = (9.0, R16 - 0.2)                         # 팔 안쪽·바깥 반지름(축 핀 깃이 안쪽 면에 닿음)
ARM_W = 10.0                                 # 팔 폭(둘레 방향)
ARM_H = Z_R[0] - (Z_O - 6.0)                 # 팔 높이 14.4(풀리 앞면에서)
HOLE_Z = T + (Z_R[0] - Z_O)                  # 뽑는 자세에서 구멍 가운데 높이 16.2
AXPIN_AX = 7.8                               # 축 핀의 축 쪽 길이(어림)
# 위 축: 901 큰 것 셋(L·M·R 위)
Z_U = [Z_L, Z_M, (Z_M[1] + 16.0, Z_M[1] + 16.0 + T)]     # 셋째는 부시 둘(16) 뒤 35.6 ~ 43.4
UP_AX = (-2 * FT, -2 * FT + AX9)               # 손잡이 2칸 빔 ~ 뒤 반 부시: -15.6 ~ 56.4
WEIGHT_H, WEIGHT_D, TABLE = 38.0, 20.0, -3.6
MU = 0.3                                     # 끈과 출력 북 사이 마찰 계수(어림)
STATES = [("M", "가운데 고정 풀리 M", Z_M), ("R", "오른쪽 운반 풀리 R", Z_R), ("L", "왼쪽 헐거운 풀리 L", Z_L)]


def speeds(state):
    """위 축 1 바퀴에 (아래 축 A, 운반 풀리 R, C) 바퀴 수. 같은 크기 빗면 기어 셋: αA + αC = 2φ, C 는 띠가 붙잡음(0)"""
    k = RB / RB                     # 위 통 : 아래 풀리 = 1
    c = 0.0
    if state == "M":
        a = k
        phi = (a + c) / 2
    elif state == "R":
        phi = k
        a = 2 * phi - c
    else:
        a, phi = 0.0, 0.0          # 벨트가 L 에서 헛돎: 아래 축과 R 은 서 있음
    return a, phi, c


def belt_len(r1, r2, d):
    a = math.asin((r1 - r2) / d)
    return 2 * math.sqrt(d * d - (r1 - r2) ** 2) + math.pi * (r1 + r2) + 2 * (r1 - r2) * a


# ═════════════ 운반 풀리 R(출력) ═════════════
def teardrop(r):
    c = Point(0, 0).buffer(r, 48)
    return unary_union([c, Polygon([(-r / math.sqrt(2), r / math.sqrt(2)), (0, r * math.sqrt(2)), (r / math.sqrt(2), r / math.sqrt(2))])])


def arm_plan():
    """뽑는 자세에서 위에서 본 팔(+y 쪽)"""
    return box(-ARM_W / 2, ARM_R[0], ARM_W / 2, ARM_R[1] + 1).intersection(Point(0, 0).buffer(ARM_R[1], 128)).difference(Point(0, 0).buffer(ARM_R[0], 96))


def carrier_solid():
    body = CM.cross_section(CM.pulley_profile(R16)).revolve(160)
    arm = CM.prism(arm_plan(), T - 0.01, T + ARM_H)
    hole = CM.prism(teardrop(P.PIN_D / 2), -(ARM_R[1] + 2), -(ARM_R[0] - 1)).rotate((90, 0, 0)).translate((0, 0, HOLE_Z))
    return body + arm - hole - CM.prism(P.round_hole(), -1, T + ARM_H + 1)


def carrier_plan():
    return Point(0, 0).buffer(R16 - CM.PUL_DEPTH, 128).union(arm_plan()).difference(P.round_hole())


def carrier_side():
    """옆 단면(팔이 위, 구멍 가로) — 그림용: 가로 = 반지름 방향 y, 세로 = 높이"""
    prof = CM.pulley_profile(R16)
    neg = affinity.scale(prof, -1, 1, origin=(0, 0))
    g = unary_union([prof, neg, box(ARM_R[0], T - 0.01, ARM_R[1], T + ARM_H)])
    return g.difference(box(-P.PIN_D / 2, -1, P.PIN_D / 2, T + 1))


def loose_plan():
    return Point(0, 0).buffer(R16 - CM.PUL_DEPTH, 128).difference(P.round_hole())


PARTS = [dict(file="061-carrier.stl", label="운반 풀리 R(둥근 구멍, 유성 축 핀 팔)", count=1,
              make=carrier_solid, probe=[(0, 0), (2.0, 0), (0, 2.0)])]

GUIDE = dict(
    principle="아래 축에 풀리 셋이 있어요. 가운데 M 은 축에 고정이고 빗면 기어 A 가 붙어 있어요. 오른쪽 R 은 헐겁게 돌고 유성 빗면 기어 P 를 가로로 싣고 다녀요. "
              "P 는 A 와 셋째 빗면 기어 C 사이에 끼어 있고, C 는 추 달린 끈 띠가 붙잡아 서 있어요. 벨트를 R 에 걸면 P 가 C 위를 굴러가며 A 를 R 의 2 배로 돌려요. "
              "M 에 걸면 축이 그냥 같은 빠르기, 왼쪽 L 에 걸면 축이 멈춰요.",
    lego=[("frame11x15", 2, "받침(세움)"), ("axle9", 3, "위 축 + 두 틀 아래 잇기 2"), ("axle5", 1, "앞 아래 축(L·M·A)"), ("axle4", 1, "뒤 아래 축(C·R·제동 북)"),
          ("bush", 12, "위 축 띄우개 2 + 아래 잇는 축 안쪽 10"), ("half_bush", 10, "축 끝·띄우개"),
          ("gear12_bevel", 3, "A·P·C"), ("axle_pin_free", 1, "유성 P 의 축"), ("beam2", 2, "손잡이 팔·표시 팔"), ("pin3", 2, "손잡이·표시"),
          ("band_yellow", 1, "벨트")],
    buy=[("끈(지름 약 1 mm)", "30 cm(제동 띠)"), ("50 g 고리 추", "1개")],
    steps=[
        "11×15 틀(하늘색) 두 개를 짧은 변이 아래로 가게 세워 44 mm 떨어지게 마주 놓고, 아랫변 1번·11번을 9칸 축으로 이어요(두 틀이 묶여 바닥이 넓어지니 넘어지지 않아요. 왼변 구멍은 아래부터 1~15번, 홀수 번만 앞뒤로 뚫림). 축마다 두 틀 사이에 부시 5개 + 반 부시 1개(= 44 mm), 바깥 양 끝에 반 부시.",
        "위 축(틀 왼변 13번, 아래 축보다 6칸 위): 9칸 축을 2칸 빔(손잡이, 둥근 구멍에 3칸 핀) → 앞 틀 → 반 부시 → 901 큰 둘 → 부시 둘 → 901 큰 하나 → 뒤 틀 → 반 부시 차례로 꿰어요.",
        "앞 아래 축(틀 왼변 7번): 5칸 축을 2칸 빔(표시) → 앞 틀 → 반 부시 → 헐거운 큰 풀리 L(060 출력) → 901 큰 M → 12이 빗면 기어 A(이가 뒤를 봄) 차례로. 축 끝이 A 뒷면 안에 들어가요.",
        "뒤 아래 축(같은 7번, 뒤 틀): 4칸 축에 12이 빗면 기어 C(이가 앞을 봄) → 운반 풀리 R(출력, 팔이 앞을 봄) → 뒤 틀 → 반 부시 → 901 작은 것(제동 북) 차례로. R 팔 구멍에 축 핀을 안쪽에서 꽂고(핀 쪽이 팔 속) 축 쪽에 빗면 기어 P 를 끼워 A·C 와 함께 물리게 밀어 맞춰요.",
        "제동 띠: 끈 한 끝을 뒤쪽 아래 잇는 축(1번)에 묶고 제동 북 홈을 위로 넘겨 반 바퀴 감아 오른쪽에 50 g 추를 매달아요. 노랑 고무줄 벨트를 M → R → L 로 옮겨 걸며 손잡이를 10 바퀴씩 돌려 표시를 세요.",
    ],
    ask=["벨트를 R 에 걸었을 때 표시가 손잡이보다 2 배 빨리 도는 까닭을 P 가 C 위를 굴러가는 모습으로 설명해 보세요.",
         "제동 북을 손으로 놓아주면(추를 들면) R 에 건 벨트로 돌릴 때 무슨 일이 생길까요?"],
    note="운반 풀리 R 은 팔이 위로 오게 세워 뽑아요(팔 구멍은 눈물방울 모양이라 지지대 없이 뽑혀요). 헐거운 큰 풀리 L 은 060 의 출력 부품을 빌려 써요. 901 큰 4개·작은 1개는 공용.",
    common=["901"],
    simplify=["판화의 아래 축은 한 줄 축에 L·M·R·C 가 모두 꿰여 있지만, 레고 빗면 기어는 십자 구멍이라 C 를 축 위에서 헛돌게 할 수 없어요. "
              "그래서 축을 꼭짓점 O 에서 둘로 나눴어요: 앞 축 = L·M·A(출력 축), 뒤 축 = C·제동 북(R 은 이 뒤 축 위에서 헐겁게 돎). 두 축이 한 줄이라 원리는 같아요.",
              "판화에서 빗면 기어는 R 풀리 속에 숨어 있지만 보이도록 M 과 R 사이에 드러냈어요(설계표와 같음). 케이지 대신 운반 풀리 앞면의 팔 하나가 P 를 실어요.",
              "판화의 제동 띠 대신 901 작은 도르래(제동 북)에 끈을 반 바퀴 감아 50 g 추를 달았어요.",
              "12이 빗면 기어끼리 직각으로 물리는 자리(꼭짓점에서 기어 뒷면까지 8 mm)는 어림값이라 실물로 맞춰 봐야 해요. 반 부시 자리와 P 를 축 핀 위에서 밀어 맞출 수 있어요.",
              "판화의 평벨트 대신 노랑 고무줄을 손으로 옮겨 걸어요. 위 통은 901 큰 도르래 셋(L·M·R 위)으로 나눴어요."],
)


# ═════════════ 그림 ═════════════
BELT_COL = "#7c2d12"
ROPE_COL = "#6b4f2a"


def bevel_side(f, z_back, toward, r_axis, y0):
    """옆에서 본 12이 빗면 기어(축이 z 방향). toward: +1 이면 이가 +z 쪽"""
    zb, zt = z_back, z_back + toward * BV_LEN
    zm = z_back + toward * 2.0
    g = Polygon([(zb, y0 - BV_TIP), (zm, y0 - BV_TIP), (zt, y0 - 3.6), (zt, y0 + 3.6), (zm, y0 + BV_TIP), (zb, y0 + BV_TIP)])
    f.lego(g, "gear12_bevel", 0.95, 0.9)


def planet_side(f, y0):
    """유성 P(축이 위아래): 뒷면이 반지름 8, 이가 축 쪽(아래)"""
    yb, yt = y0 + BV_BACK, y0 + BV_BACK - BV_LEN
    ym = y0 + BV_BACK - 2.0
    g = Polygon([(Z_O - BV_TIP, yb), (Z_O - BV_TIP, ym), (Z_O - 3.6, yt), (Z_O + 3.6, yt), (Z_O + BV_TIP, ym), (Z_O + BV_TIP, yb)])
    f.lego(g, "gear12_bevel", 0.95, 0.9)


def side(f, ox, oy, s, state, title, tags=False):
    """옆에서 본 모습(왼쪽 = 앞 틀). 가로 = 깊이 z, 세로 = 높이 y"""
    f.at(ox, oy, s)
    cy, uy = LOW[1], UP[1]
    for z0 in (-T, GAP):
        f.lego(box(z0, -3.6, z0 + T, 14 * STUD + 3.6), "frame11x15", 0.35, 0.8, dash="4 2")
    f.text(-T / 2, -10, "앞 틀", "s")
    f.text(GAP + T / 2, -10, "뒤 틀", "s")
    # 위 축
    f.lego(box(UP_AX[0], uy - 1.2, UP_AX[1], uy + 1.2), "axle9", 0.6, 0.6)
    f.lego(box(-2 * T, uy - 3.6, -T, uy + 3.6), "beam2", 0.85, 0.8)
    f.lego(box(0, uy - 3.6, HB, uy + 3.6), "half_bush", 0.9, 0.8)
    f.lego(box(Z_M[1], uy - 3.6, Z_M[1] + 16, uy + 3.6), "bush", 0.9, 0.8)
    f.lego(box(GAP + T, uy - 3.6, GAP + T + HB, uy + 3.6), "half_bush", 0.9, 0.8)
    for z0, z1 in Z_U:
        f.printed(box(z0, uy - R16, z1, uy + R16), 0.95)
    # 아래 앞 축
    f.lego(box(FRONT_AX[0], cy - 1.2, FRONT_AX[1], cy + 1.2), "axle5", 0.7, 0.6)
    f.lego(box(-2 * T, cy - 3.6, -T, cy + 3.6), "beam2", 0.85, 0.8)
    f.lego(box(0, cy - 3.6, HB, cy + 3.6), "half_bush", 0.9, 0.8)
    f.printed(box(Z_L[0], cy - R16, Z_L[1], cy + R16), 0.95, "hp2")
    f.printed(box(Z_M[0], cy - R16, Z_M[1], cy + R16), 0.95)
    bevel_side(f, Z_A[0], +1, 0, cy)
    # 아래 뒤 축
    f.lego(box(BACK_AX[0], cy - 1.2, BACK_AX[1], cy + 1.2), "axle4", 0.7, 0.6)
    bevel_side(f, Z_C[1], -1, 0, cy)
    f.printed(box(Z_R[0], cy - R16, Z_R[1], cy + R16), 0.95, "hp2")
    f.printed(box(Z_R[0] - ARM_H, cy + ARM_R[0], Z_R[0], cy + ARM_R[1]), 0.95, "hp2")
    f.path(box(Z_O - 2.55, cy + ARM_R[0], Z_O + 2.55, cy + ARM_R[1]), "#ffffff", LC.PRINT_STROKE, 0.6)
    f.lego(box(Z_O - 2.4, cy + ARM_R[0], Z_O + 2.4, cy + ARM_R[1] + 1.0), "axle_pin_free", 0.95, 0.7)
    f.lego(box(Z_O - 2.4, cy + ARM_R[0] - AXPIN_AX, Z_O + 2.4, cy + ARM_R[0]), "axle_pin_free", 0.6, 0.7)
    planet_side(f, cy)
    f.lego(box(GAP + T, cy - 3.6, GAP + T + HB, cy + 3.6), "half_bush", 0.9, 0.8)
    f.printed(box(Z_DRUM[0], cy - R8, Z_DRUM[1], cy + R8), 0.95)
    f.path(box(Z_DRUM[0] + 3.0, cy - R8 + 1.5, Z_DRUM[0] + 4.8, cy + R8 - 1.5), ROPE_COL, "none", 0, 0.9)
    # 벨트
    zb = {"M": Z_M, "R": Z_R, "L": Z_L}[state]
    zc = (zb[0] + zb[1]) / 2
    f.path(box(zc - 2.2, cy - RB, zc + 2.2, uy + RB), BELT_COL, "#431407", 0.8, 0.55)
    if tags:
        for z, nm in ((sum(Z_L) / 2, "L"), (sum(Z_M) / 2, "M"), (sum(Z_R) / 2, "R")):
            f.text(z, cy - R16 - 6, nm, "s")
        f.text(sum(Z_L) / 2, cy - R16 - 12, "헛돎", "s", color="#6b7280")
        f.text(sum(Z_M) / 2, cy - R16 - 12, "고정", "s", color="#b91c1c")
        f.text(sum(Z_R) / 2, cy - R16 - 12, "헛돎", "s", color="#6b7280")
        f.label(sum(Z_A) / 2, cy - 4, sum(Z_A) / 2 - 2, cy - 30, "A", "end")
        f.label(Z_O, cy + 5.5, Z_O + 2, cy + 30, "P", "start")
        f.label(sum(Z_C) / 2, cy - 4, sum(Z_C) / 2 + 2, cy - 30, "C", "start")
        f.label(sum(Z_DRUM) / 2, cy + R8, sum(Z_DRUM) / 2 + 6, cy + 26, "제동 북", "start")
    a, phi, c = speeds(state)
    X, _ = f.xy(GAP / 2, 0)
    f.text(X, f.oy + s * 22, title, "t", px=True)
    f.text(X, f.oy - s * (14 * STUD + 10), f"아래 축 × {a:.2f} · R × {phi:.2f} · C × {c:.0f}", "s", px=True)


def front(f, ox, oy, s, title):
    f.at(ox, oy, s)
    fr, bot, left, right, top = frame(11, 15, 0, 0)
    f.lego(fr, "frame11x15", 0.3, 0.8, dash="4 2")
    hole_numbers(f, left, dx=-7.0, dy=-1.2, every=1)
    for x in (0, 80):
        f.lego(Point(x, 0).buffer(3.6, 32), "half_bush", 0.9, 0.8)
        f.axle(x, 0, 0, key="axle9")
    for (cx, cy) in (UP, LOW):
        g = Point(cx, cy).buffer(R16, 96).difference(P.cross_hole(cx, cy))
        f.printed(g, 0.95)
        f.path(Point(cx, cy).buffer(R16 - CM.PUL_DEPTH, 96), "none", LC.PRINT_STROKE, 0.7, dash="3 2")
    f.axle(UP[0], UP[1], 0, key="axle9")
    f.axle(LOW[0], LOW[1], 0, key="axle5")
    for (cx, cy), nm in ((UP, "손잡이"), (LOW, "표시")):
        g, pts = beam(2, cx, cy, 0)
        f.lego(g, "beam2", 0.85)
        f.pin(pts[1][0], pts[1][1], "pin3")
        f.label(pts[1][0], pts[1][1], pts[1][0] + 24, cy + 6, nm, "start")
    f.label(UP[0] + R16 * 0.7, UP[1] + R16 * 0.7, 34, UP[1] - 14, "위 축(13번): 901 큰 셋", "start")
    f.label(LOW[0] + R16 * 0.7, LOW[1] - R16 * 0.7, 30, LOW[1] - 22, "아래 축(7번)", "start")
    f.arc_arrow(UP[0], UP[1], R16 + 5, 150, 60)
    X, _ = f.xy(40, 0)
    f.text(X, f.oy + s * 12, title, "t", px=True)


def brake_view(f, ox, oy, s):
    """뒤 틀 바깥의 제동 북을 뒤에서 본 모습(좌우가 앞에서와 반대)"""
    f.at(ox, oy, s)
    cy = LOW[1]
    f.lego(box(-3.6, -3.6, 3.6, cy + 24), "frame11x15", 0.3, 0.8, dash="4 2")
    f.lego(Point(0, 0).buffer(3.6, 32), "half_bush", 0.9, 0.8)
    f.axle(0, 0, 0, key="axle9")
    g = Point(0, cy).buffer(R8, 64).difference(P.cross_hole(0, cy))
    f.printed(g, 0.95)
    r = R8 - CM.PUL_DEPTH + 0.5
    pts = [(-r, 2.0)] + [(-r * math.cos(math.radians(a)), cy + r * math.sin(math.radians(a))) for a in range(0, 181, 10)]
    f.polyline([(0, 2.0)] + pts[1:], ROPE_COL, 1.6)
    wy = cy - 10
    f.line(r, cy, r, wy, "dim", extra=' style="stroke:#6b4f2a;stroke-width:1.6"')
    f.path(box(r - WEIGHT_D / 2, wy - WEIGHT_H, r + WEIGHT_D / 2, wy - 8).buffer(1.5), "#9ca3af", "#374151", 1.0)
    f.text(r, wy - WEIGHT_H / 2 - 6, "50 g", "n")
    f.label(0, cy + R8, 14, cy + 22, "제동 북(901 작은 것)", "start")
    f.label(-1, 6, -12, 24, "끈 묶음", "end")
    f.text(0, -14, "뒤에서 본 제동 띠", "s")


def draw():
    out = []
    rows = {r[0]: r for r in check()}
    f = Fig(940, 640)
    f.text(20, 32, "061 차동 두 단 속도 — 운반 풀리 R(출력)과 벨트 자리 셋", "h", "start", px=True)
    f.at(110, 200, 3.0)
    f.printed(carrier_plan())
    f.dimension(-16, -22, 16, -22, "Ø32", (0, 14))
    f.text(0, 30, "운반 풀리 R(위에서, 팔이 위)", "s")
    f.at(110, 380, 3.0)
    f.printed(carrier_side())
    f.path(box(ARM_R[0], HOLE_Z - 2.55, ARM_R[1], HOLE_Z + 2.55), "#ffffff", LC.PRINT_STROKE, 0.6, dash="2 2")
    f.label(ARM_R[1], HOLE_Z, ARM_R[1] + 10, HOLE_Z + 8, "축 핀 구멍", "start")
    f.dimension(-20, 0, -20, T + ARM_H, f"{T + ARM_H:.1f}", (-20, 4))
    f.text(0, -9, "옆 단면: 팔 구멍(눈물방울)에 축 핀", "s")
    for i, (st, nm, _) in enumerate(STATES):
        side(f, 330 + 205 * i, 520, 2.3, st, nm)
    para(f, 20, 450, [
        "M: " + rows["벨트 M — 단순"][2] + ".",
        "R: " + rows["벨트 R — 2 배"][2] + ".",
        "L: 벨트가 헛돌아 아래 축이 멈춰요.",
    ], 270)
    out.append(f.save("061-parts.svg", "061 차동 두 단 속도 부품과 벨트 자리"))

    f = Fig(940, 920)
    f.text(20, 32, "061 조립 — 앞에서 본 모습, 뒤에서 본 제동 띠, 옆에서 본 꿰는 차례", "h", "start", px=True)
    front(f, 150, 450, 3.0, "앞에서(틀 왼변 구멍 번호)")
    brake_view(f, 470, 450, 2.4)
    side(f, 640, 450, 3.0, "R", "옆에서: 꿰는 차례(왼쪽이 앞, 벨트는 R)", tags=True)
    y = para(f, 20, 548, [
        "앞 아래 축(5칸): 2칸 빔 · 앞 틀 · 반 부시 · L(헐거움, 060 출력) · M(901 큰) · A. 뒤 아래 축(4칸): C · R(출력, 헐거움) · 뒤 틀 · 반 부시 · 제동 북.",
        "A·P·C 는 모두 12이 빗면 기어예요. P 는 R 의 팔 구멍에 꽂은 축 핀(핀 쪽 마찰 없음)의 축 쪽에 끼워, R 과 함께 축 둘레를 돌면서 제 축으로도 돌아요.",
        "벨트(노랑 고무줄): " + rows["벨트 길이와 늘어남"][2] + ". 제동 띠: " + rows["제동 띠가 C 를 붙잡음"][2] + ".",
    ], 900)
    f.table(20, max(y, 660) + 6, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "운반 풀리 R", "1개", carrier_plan()), ("print", "헐거운 큰 풀리(060 빌림)", "1개", loose_plan()),
             ("print", "901 큰 도르래", "4개", CM.pulley_plan("big")), ("print", "901 작은 도르래", "1개", CM.pulley_plan("small")),
             ("buy", "끈", "30 cm"), ("buy", "50 g 고리 추", "1개")])
    out.append(f.save("061-assembly.svg", "061 차동 두 단 속도 조립 그림"))
    return out



# ═════════════ 조립 자리의 입체(단계 그림·겹침 검사) ═════════════
_TO_FRONT = [[1, 0, 0], [0, 0, -1], [0, 1, 0]]   # 뽑는 자세(축 z, 앞면 z = T 쪽) → 틀(축 y, 뽑는 자세 앞면이 −y 쪽): 돌림


def loose_pulley():
    """060 헐거운 큰 풀리(빌려 씀)와 같은 모양"""
    return CM.cross_section(CM.pulley_profile(R16)).revolve(160) - CM.prism(P.round_hole(), -1, T + 1)


def pulley_at(kind, z, yy):
    """도르래(축 y): kind "big"·"small"(901) / "loose"(060) / "carrier"(061 운반 풀리, 팔이 앞·위), 높이 z, y 구간 yy"""
    if kind == "carrier":
        return carrier_solid().transform(CM.mat(_TO_FRONT, (0.0, yy[1], z)))
    m = loose_pulley() if kind == "loose" else CM.pulley(kind)
    return m.transform(CM.mat(_TO_FRONT, (0.0, yy[1], z)))


def inserts():
    one = [("아래 잇는 축 왼쪽", ("아랫변", 1), "y"), ("아래 잇는 축 오른쪽", ("아랫변", 11), "y"),
           ("아래 축", ("왼변", 7), "y"), ("위 축", ("왼변", 13), "y")]
    return [(FRAME, "앞 틀 ", one), (FRAME_B, "뒤 틀 ", one)]


def holes_row():
    bad, n = [], 0
    for F, tag, lst in inserts():
        bad += [tag + b for b in F.check(lst)]
        n += len(lst)
    return ("두 틀 모두 축을 앞뒤로 뚫린 구멍에만 꽂음(holes.py)", not bad, "; ".join(bad) if bad else f"{n}곳 모두 맞음(왼변 7·13번, 아랫변 1·11번)")


def _yc(x, z, yy, r=None, r_in=None):
    p0, p1 = (x, yy[0], z), (x, yy[1], z)
    if r is None:
        return S.axle(p0, p1)
    return S.tube(p0, p1, r, r_in) if r_in else S.cylinder(p0, p1, r)


def _beam2(z):
    yy = (-2 * FT, -FT)
    b = S.box((-4.0, yy[0], z - 3.6), (STUD + 4.0, yy[1], z + 3.6))
    return b - _yc(0.0, z, (yy[0] - 1, yy[1] + 1), 2.4) - _yc(STUD, z, (yy[0] - 1, yy[1] + 1), 2.45)


BV_Y_A = (Z_A[0], Z_A[0] + 4.0)                 # 12이 빗면 기어(상자 6589: 두께 4, 원뿔 이가 한쪽) — 뒷면에서
BV_Y_C = (Z_C[1] - 4.0, Z_C[1])
P_Z = (LOW[1] + BV_BACK - 4.0, LOW[1] + BV_BACK)  # 유성 P: 뒷면이 아래 축에서 8 위, 이가 아래로
PIN_Z = (LOW[1] + ARM_R[0] - 8.0, LOW[1] + ARM_R[0] + 8.0)   # 축 핀: 핀 쪽(위)이 팔 구멍 속, 축 쪽(아래)에 P
Y_HB_BACK = (GAP + FT, GAP + FT + HB)           # 뒤 틀 바깥 반 부시 52~56
Y_UBUSH = (Z_M[1], Z_M[1] + 2 * FT)             # 위 축 부시 둘 19.6~35.6


def _foot_solids():
    out = []
    for x in FOOT_X:
        out += [(f"아래 잇는 축 x{x:.0f}", _yc(x, 0.0, Y_FOOT_AX)),
                (f"잇는 축 반 부시 앞 x{x:.0f}", _yc(x, 0.0, (-FT - HB, -FT), 3.6, 2.45)),
                (f"잇는 축 부시 다섯 x{x:.0f}", _yc(x, 0.0, (0.0, 5 * FT), 3.6, 2.45)),
                (f"잇는 축 반 부시 안 x{x:.0f}", _yc(x, 0.0, (5 * FT, GAP), 3.6, 2.45)),
                (f"잇는 축 반 부시 뒤 x{x:.0f}", _yc(x, 0.0, Y_HB_BACK, 3.6, 2.45))]
    return out


def _lower_common():
    cy = LOW[1]
    return [("앞 아래 축", _yc(0.0, cy, FRONT_AX)), ("뒤 아래 축", _yc(0.0, cy, BACK_AX)),
            ("아래 2칸 빔", _beam2(cy)), ("아래 3칸 핀", _yc(STUD, cy, (-2 * FT - 2 * STUD, -FT), 2.4)),
            ("아래 반 부시 앞", _yc(0.0, cy, (0.0, HB), 3.6, 2.45)), ("아래 반 부시 뒤", _yc(0.0, cy, Y_HB_BACK, 3.6, 2.45)),
            ("L 헐거운 풀리", pulley_at("loose", cy, Z_L)), ("M 901 큰", pulley_at("big", cy, Z_M)),
            ("A 빗면 기어", _yc(0.0, cy, BV_Y_A, BV_TIP, 2.45)), ("C 빗면 기어", _yc(0.0, cy, BV_Y_C, BV_TIP, 2.45)),
            ("R 운반 풀리", pulley_at("carrier", cy, Z_R)),
            ("축 핀", S.cylinder((0.0, Z_O, PIN_Z[0]), (0.0, Z_O, PIN_Z[1]), 2.4)),
            ("P 빗면 기어", S.tube((0.0, Z_O, P_Z[0]), (0.0, Z_O, P_Z[1]), BV_TIP, 2.45))]


def _upper_common(ax_y):
    uy = UP[1]
    out = [("위 축", _yc(0.0, uy, ax_y)), ("위 2칸 빔", _beam2(uy)), ("위 3칸 핀", _yc(STUD, uy, (-2 * FT - 2 * STUD, -FT), 2.4)),
           ("위 반 부시 앞", _yc(0.0, uy, (0.0, HB), 3.6, 2.45)), ("위 부시 둘", _yc(0.0, uy, Y_UBUSH, 3.6, 2.45)),
           ("위 반 부시 뒤", _yc(0.0, uy, Y_HB_BACK, 3.6, 2.45))]
    out += [(f"위 901 큰 {k + 1}", pulley_at("big", uy, zz)) for k, zz in enumerate(Z_U)]
    return out


# 십자 구멍(축과 겹쳐 보임)·이 물림·핀 구멍 짝은 뺀다
ALLOWED = {("앞 아래 축", "M 901 큰"), ("앞 아래 축", "A 빗면 기어"), ("앞 아래 축", "아래 2칸 빔"), ("뒤 아래 축", "C 빗면 기어"),
           ("A 빗면 기어", "P 빗면 기어"), ("C 빗면 기어", "P 빗면 기어"), ("축 핀", "P 빗면 기어"), ("위 축", "위 2칸 빔"),
           ("뒤 아래 축", "제동 북"), ("뒤 아래 축", "넷째 풀리"), ("위 축", "위 901 작은")}


def overlaps():
    sol = solids()
    bad, worst, n = [], 0.0, 0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            a, ma = sol[i]
            b, mb = sol[j]
            if (a, b) in ALLOWED or (b, a) in ALLOWED or ("위 축" in (a, b) and "위 901 큰" in a + b):
                continue
            v, hit = S.overlap(ma, mb)
            n += 1
            worst = max(worst, v)
            if hit:
                bad.append(f"{a}↔{b} {v:.1f}")
    return bad, worst, n


@lru_cache(None)
def solids():
    out = [("앞 틀", S.frame(FRAME)), ("뒤 틀", S.frame(FRAME_B))] + _foot_solids() + _lower_common() + _upper_common(UP_AX)
    out.append(("제동 북", pulley_at("small", LOW[1], Z_DRUM)))
    return out


# ═════════════ 검사 ═════════════
@lru_cache(None)
def check():
    aM, pM, cM = speeds("M")
    aR, pR, cR = speeds("R")
    aL, pL, _ = speeds("L")
    lb = belt_len(RB, RB, CC)
    loop = math.pi * 33.0
    ivs = [("반 부시", (0, HB)), ("L", Z_L), ("M", Z_M), ("A", Z_A), ("C", Z_C), ("R", Z_R)]
    ov = min(b[1][0] - a[1][1] for a, b in zip(ivs[:-1], ivs[1:]))
    arm_z0 = Z_R[0] - ARM_H
    arm_m = arm_z0 - Z_M[1]
    arm_bev = ARM_R[0] - BV_TIP
    tipA = (Z_O - 2.4) - FRONT_AX[1]
    tipC = BACK_AX[0] - (Z_O + 2.4)
    pin_tip = ARM_R[0] - 1.0 - AXPIN_AX
    grip_A = FRONT_AX[1] - Z_A[0]
    grip_C = Z_C[1] - BACK_AX[0]
    up_len = UP_AX[1] - UP_AX[0]
    up_need = 2 * FT + GAP + FT + HB
    upper_off = max(abs(sum(u) / 2 - sum(l) / 2) for u, l in zip(Z_U, (Z_L, Z_M, Z_R)))
    ang = math.degrees(math.atan(upper_off / CC))
    # 제동: 끈 반 바퀴, 약한 쪽 버팀 = W r (1 − e^(−μπ))
    W = 0.05 * 9.8
    rr = (R8 - CM.PUL_DEPTH + 0.5) / 1000
    hold = W * rr * (1 - math.exp(-MU * math.pi)) * 1000
    fric = 1.0   # 아래 앞 축이 틀 구멍·표시 팔에서 받는 마찰 돌림힘(어림, mN·m)
    w_bot = LOW[1] - 10 - WEIGHT_H
    hole_side = (ARM_W - P.PIN_D) / 2
    hole_top = T + ARM_H - (HOLE_Z + P.PIN_D / 2)
    arm_up = UP[1] - LOW[1] - R16 - ARM_R[1]
    on_grid = all(c[0] == 0 and c[1] % STUD == 0 and 0 < c[1] < 14 * STUD for c in (UP, LOW))
    bad_ov, worst_ov, nov = overlaps()
    lows = [m.bounding_box()[2] for nm, m in solids() if "틀" not in nm]
    used = dict(frame11x15=2, axle9=3, axle5=1, axle4=1, bush=12, half_bush=10, gear12_bevel=3, axle_pin_free=1, beam2=2, pin3=2, band_yellow=1)
    over = [k for k, n in used.items() if n > LC.LEGO[k][2]]
    return [
        holes_row(),
        ("레고·출력 부품끼리 겹치지 않음", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov:.2f} mm³(빗면 기어·십자 구멍 짝은 뺌, 틀은 실제 방향 구멍만 뚫음)"),
        ("서 있음: 두 틀이 아래 잇는 축 둘로 묶여 바닥이 넓음, 다른 부품은 책상에 안 닿음", min(lows) > DESK,
         f"바닥(두 틀 아랫변) 앞뒤 {GAP + 2 * FT:.0f} mm × 좌우 {FOOT_X[1] + FT:.0f} mm, 가장 낮은 부품 z {min(lows):.1f} > 책상 {DESK:.0f}"),
        ("차동 관계", True, f"A·P·C 모두 {BV_Z}이 빗면 → 늘 A 각 + C 각 = 2 × R 각(P 가 A·C 사이에서 구름). C 는 제동 띠가 붙잡아 0"),
        ("벨트 M — 단순", abs(aM - 1) < 1e-9 and abs(pM - 0.5) < 1e-9, f"위 1 바퀴에 아래 축 {aM:.2f} 바퀴, R 은 헐겁게 {pM:.2f} 바퀴 따라 돎(P 가 제자리에서도 돎)"),
        ("벨트 R — 2 배", abs(aR - 2) < 1e-9 and abs(pR - 1) < 1e-9, f"R {pR:.2f} 바퀴, C {cR:.0f} → 아래 축 = 2 × {pR:.2f} − {cR:.0f} = {aR:.2f} 바퀴(10 바퀴에 표시 {10 * aR:.0f} 바퀴)"),
        ("벨트 L — 멈춤", aL == 0 and pL == 0, "벨트가 헐거운 L 을 돌리고 아래 축·R 은 서 있음"),
        ("아래 축 부품이 겹치지 않음", ov >= 0, f"앞에서부터 " + " · ".join(f"{n} {a:.1f}~{b:.1f}" for n, (a, b) in ivs) + f", 가장 좁은 틈 {ov:.1f} mm, 꼭짓점 O z {Z_O:.1f}"),
        ("운반 풀리 팔이 다른 부품에 닿지 않음", arm_m >= 1.5 and arm_bev >= 2.0, f"팔(z {arm_z0:.1f}~{Z_R[0]:.1f}, 반지름 {ARM_R[0]:.0f}~{ARM_R[1]:.0f}) ~ M 앞면 {arm_m:.1f} mm, ~ A·C 이끝(반지름 {BV_TIP}) {arm_bev:.1f} mm"),
        ("축 끝이 P 의 축에 닿지 않음", tipA >= 0.5 and tipC >= 0.5 and pin_tip > 0,
         f"앞 축 끝 z {FRONT_AX[1]:.1f} ~ P 축 앞면 {Z_O - 2.4:.1f}: {tipA:.1f} mm, 뒤 축 끝 {BACK_AX[0]:.1f} ~ P 축 뒷면 {Z_O + 2.4:.1f}: {tipC:.1f} mm, P 축 끝은 아래 축 가운데에서 {pin_tip:.1f} mm 위"),
        ("축이 기어에 들어간 길이", grip_A >= 4 and grip_C >= 3.5, f"5칸 축이 A 속 {grip_A:.1f} mm, 4칸 축이 C 속 {grip_C:.1f} mm(기어 두께 {BV_LEN})"),
        ("위 축 9칸 길이", up_need <= up_len, f"2칸 빔 8 + 앞 틀 8 + 사이 {GAP:.0f} + 뒤 틀 8 + 반 부시 4 = {up_need:.1f} ≤ {up_len:.0f}"),
        ("벨트가 홈 면에서 벗어나는 각", ang < 1.0, f"위 셋째 도르래와 R 의 홈 가운데 어긋남 {upper_off:.1f} mm / 축 사이 {CC:.0f} → {ang:.2f}°(L·M 은 0°)"),
        ("벨트 길이와 늘어남", lb / loop < 2.2, f"{lb:.0f} mm, 노랑 고무줄 둘레 {loop:.0f} 의 {lb / loop:.2f}배"),
        ("제동 띠가 C 를 붙잡음", hold > 1.5 * fric, f"50 g 추, 끈 반 바퀴, 마찰 {MU} → 버팀 돌림힘 약 {hold:.1f} mN·m > 아래 축 마찰 어림 {fric:.1f} mN·m(빗면 셋이 같아 C 가 받는 힘 = A 쪽 힘)"),
        ("추가 책상에 닿지 않음", w_bot - TABLE >= 3, f"추 바닥 y {w_bot:.1f}, 책상 {TABLE} → {w_bot - TABLE:.1f} mm 위"),
        ("앞에서 겹침 없음", arm_up >= 4 and UP[1] + R16 <= 14 * STUD + 4, f"R 팔 끝 ~ 위 도르래 {arm_up:.0f} mm, 위 도르래 꼭대기 {UP[1] + R16:.0f} ≤ 틀 윗변 바깥 {14 * STUD + 4:.0f}(도르래는 두 틀 사이라 틀 테와 닿지 않음)"),
        ("운반 풀리 살 두께·뽑는 자세", hole_side >= 2 and hole_top >= 2, f"팔 구멍 옆 살 {hole_side:.2f} mm, 구멍 위 살 {hole_top:.2f} mm, 홈 벽 45°, 구멍 천장 눈물방울 45° → 지지대 없음"),
        ("축 자리가 레고 구멍 위", on_grid, f"아래 축 (0, {LOW[1]:.0f}) = 틀 왼변 7번, 위 축 (0, {UP[1]:.0f}) = 13번(둘 다 앞뒤로 뚫린 홀수 번)"),
        ("상자 수량 안", not over, ", ".join(f"{k} {n}/{LC.LEGO[k][2]}" for k, n in used.items())),
    ]
