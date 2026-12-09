# 007 풀리 3개와 빗면 기어로 정회전·정지·역회전 — 아래 축 a 에 풀리 셋: 왼쪽 F1(속 빈 축 b 와 빗면 기어 B 에 붙음, a 위에서 헛돎),
# 가운데 L(헐거운 풀리, 헛돎), 오른쪽 F2(축 a 에 고정 → a 끝의 빗면 기어 A). A·B 는 마주 보며 C 와 물린다.
# 벨트를 F1 에 걸면 B → C 가 한쪽으로, F2 에 걸면 A → C 가 반대로, L 에 걸면 C 는 멈춘다.
# 설계표: docs/mm507-sheets/007.md (A·B·C 같은 크기 45° 빗면 기어, 꼭짓점 하나)
# 레고: A·C = 상자 20이 빗면 기어 2개(상자에 2개뿐). B 는 053 의 「헛도는 빗면 기어」와 같은 이(C 를 굴려 깎음)에
#   속 빈 축과 풀리 F1 을 한 몸으로 붙여 새로 뽑는다(053 기어를 빌리면 F1 과 이을 길이 없음 — 핀 구멍은 이에 걸리고, 틀 구멍을 지나갈 수 없음).
#   L = 060 의 헐거운 큰 풀리(빌림), F2 = 901 큰 도르래, 아래 통(벨트 구동) = 901 작은 도르래 3개. C 받침은 053 과 같은 직각 이음.
# 좌표: x = 축 a 방향(오른쪽 +), y = 위, z = 앞. 꼭짓점 O = (0, 48, 0). 5×7 틀 두 개를 세워(YZ 면) 안쪽 면 x = −16 · +40 에 놓는다.
# 틀 짜임(053·087 과 같음): 5×7 틀(64179)은 긴 변 1·3·5·7번과 모서리만 틀 면을 뚫는 구멍이라, 틀을 7구멍 변이 앞뒤로 눕게(5구멍 변이 세로) 세워
#   축 a = 윗변 3번, 아래 잇는 축 = 아랫변 3번. 틀마다 7칸 빔 다리 둘(앞 z 16 · 뒤 z −16)을 3·7번 구멍으로 틀 아랫변·윗변 1번·5번에 핀으로 달아
#   책상에 세운다(L 틀은 안쪽 면, R 틀은 바깥 면 — R 틀 안쪽은 풀리 F2 자리). 뒤 다리 4번 = 아래 통 축, L 틀 뒤 다리 6번 = C 받침 축(외팔), 5번 = 멈춤 핀.
import math
from functools import lru_cache

from shapely import affinity
from shapely.ops import unary_union

import common as CM
import holes as H
import parts as P
import solids as SO
from draw import *  # noqa: F401,F403

NO = 7
NAME = "풀리 3개와 빗면 기어로 정회전·정지·역회전"

# ═════════════ 빗면 기어(모듈 1, 20이, 45°) ═════════════
MM, ZG = 1.0, 20
DL = math.radians(45.0)
RP = MM * ZG / 2                 # 피치 반지름 10
RC = RP / math.sin(DL)           # 원뿔 길이 14.14
RV = RP / math.cos(DL)           # 뒤 원뿔 위 가상 기어 반지름 14.14
ZB = RC / math.cos(DL)           # 꼭짓점 ~ 뒤 원뿔 꼭짓점 20
Z0 = RC * math.cos(DL)           # 꼭짓점 ~ 피치원 평면 10
BL = 0.2                         # 이 두께 틈(뽑는 기어 쪽)
FACE = 3.6                       # 뽑는 기어 이 폭(원뿔 따라)
FACE_L = 4.24                    # 상자 20이 빗면 기어 이 폭(어림: 안쪽 끝이 꼭짓점에서 7)
X_IN = (RC - FACE) * math.cos(DL)   # 뽑는 기어 안쪽 끝면: 꼭짓점에서 7.45
BACK = 5.9                       # 피치원 평면 ~ 뒤 받침 끝(꼭짓점에서 15.9)
BOSS_R = 5.7                     # 뒤 받침 끝 반지름(틀 면에 닿음)
LEGO_BACK = 12.0                 # 상자 20이 빗면 기어 뒷면: 꼭짓점에서 12(어림 — 실물로 맞춰 봄)

def _inv(a):
    return math.tan(a) - a


def virt_gear(s, n=(-4, 5), ra=None, rf=None):
    """뒤 원뿔 위 가상 기어(반지름 RV, 비정수 이 수) — 이 k 의 가운데 각 = π + k·pv(−x 쪽이 0번 이). 레고 C 의 이 모양"""
    al = math.radians(20)
    rb = RV * math.cos(al)
    ra = RV + MM if ra is None else ra
    rf = RV - 1.25 * MM if rf is None else rf
    pv = math.pi * MM * 2 / (2 * RV)            # 가상 피치 각

    def psi(r):
        r = max(r, rb)
        return s / (2 * RV) + _inv(al) - _inv(math.acos(min(1.0, rb / r)))

    r0 = max(rf, rb)
    teeth = []
    for k in range(*n):
        c = math.pi + k * pv
        pts = [(0, 0)]
        pts.append((rf * math.cos(c - pv / 2), rf * math.sin(c - pv / 2)))
        if rf < rb:
            pts.append((rf * math.cos(c - psi(rb)), rf * math.sin(c - psi(rb))))
        pts += [(r * math.cos(c - psi(r)), r * math.sin(c - psi(r))) for r in np.linspace(r0, ra, 16)]
        pa = psi(ra)
        pts += [(ra * math.cos(c + t), ra * math.sin(c + t)) for t in np.linspace(-pa, pa, 5)[1:-1]]
        pts += [(r * math.cos(c + psi(r)), r * math.sin(c + psi(r))) for r in np.linspace(ra, r0, 16)]
        if rf < rb:
            pts.append((rf * math.cos(c + psi(rb)), rf * math.sin(c + psi(rb))))
        pts.append((rf * math.cos(c + pv / 2), rf * math.sin(c + pv / 2)))
        teeth.append(Polygon(pts).buffer(0))
    return unary_union(teeth), pv


@lru_cache(None)
def rolled_tooth():
    """뽑는 기어 한 이(가상 평면, 가운데 각 0): 레고 C 의 가상 기어를 미끄럼 없이 굴려 지나간 자리를 원판에서 깎는다(창성)"""
    lego, pv = virt_gear(math.pi * MM / 2)
    lego = lego.buffer(BL / 2, 16)
    blank = Point(0, 0).buffer(RV + MM, 720)
    cut = []
    for ph in np.linspace(-0.55, 0.55, 221):
        g = affinity.translate(affinity.rotate(lego, -ph, origin=(0, 0), use_radians=True), 2 * RV, 0)
        cut.append(affinity.rotate(g, -ph, origin=(0, 0), use_radians=True))
    blank = blank.difference(unary_union(cut))
    sector = Polygon([(0, 0)] + [(40 * math.cos(a), 40 * math.sin(a)) for a in np.linspace(0, pv, 30)])
    tooth = blank.intersection(sector)
    tooth = max(polys(tooth), key=lambda p: p.area)
    return affinity.rotate(tooth, -pv / 2, origin=(0, 0), use_radians=True), pv


def lego_tooth():
    lego, pv = virt_gear(math.pi * MM / 2, n=(0, 1))
    return affinity.rotate(lego, math.pi, origin=(0, 0), use_radians=True), pv   # 가운데 각 0 으로


def _map(x, y):
    """가상 평면의 점 → 피치원 평면에 비춘 점(꼭짓점에서 중심 사영)"""
    rr = math.hypot(x, y)
    a = math.atan2(y, x)
    rho = rr * math.cos(DL)
    zz = ZB - rr * math.sin(DL)
    rp = rho * Z0 / zz
    ph = a / math.cos(DL)
    return rp * math.cos(ph), rp * math.sin(ph)


def _root_r(rr):
    rho = rr * math.cos(DL)
    return rho * Z0 / (ZB - rr * math.sin(DL))


@lru_cache(None)
def gear_plan(kind="print"):
    """피치원 평면의 이 모양(20이). kind = print(뽑는 것, 창성) / lego(상자 기어 어림, 틈 없음)"""
    tooth, pv = rolled_tooth() if kind == "print" else lego_tooth()
    ring = list(tooth.exterior.coords)
    one = Polygon([_map(x, y) for x, y in ring]).buffer(0)
    teeth = [affinity.rotate(one, 360.0 * k / ZG, origin=(0, 0)) for k in range(ZG)]
    core = Point(0, 0).buffer(_root_r(RV - 1.25 * MM) + 0.05, 180)
    g = unary_union(teeth + [core]).buffer(0)
    return g.buffer(0.02, join_style=2).buffer(-0.02, join_style=2).simplify(0.002)   # 아주 작은 틈·점을 없애야 STL 이 물 샐 틈 없게 된다


def tip_r():
    return _root_r(RV + MM)


def back_cone():
    """뒤 원뿔 안쪽(r ≤ 10 + z, 제 축 좌표): 이 끝이 뒤 원뿔에서 끝나게 자른다(짝 기어의 이 끝과 부딪히지 않게)"""
    return CM.cross_section(Polygon([(0, -Z0), (40, 40 - Z0 + 0.0), (0, 40 - Z0)])).revolve(180)


Z_T0 = -1.0                      # 이를 피치원 평면보다 조금 뒤에서 시작(뒤 원뿔로 잘림)


def root_k():
    """이뿌리 원뿔의 기울기(반지름 ÷ 꼭짓점 거리)"""
    return _root_r(RV - 1.25 * MM) / Z0


def body_profile(back_a, boss_r):
    """이 뒤 몸통의 반지름-높이 단면(제 축 z, z = Z0 − 꼭짓점 거리): 이뿌리 원뿔 → 뒤 원뿔(45°) → 받침"""
    k = root_k()
    a_x = 2 * RP / (1 + k)                     # 이뿌리 원뿔과 뒤 원뿔이 만나는 꼭짓점 거리
    r_x = k * a_x
    a_b = 2 * RP - boss_r                      # 뒤 원뿔이 받침 반지름에 닿는 거리
    e = 0.04                                   # 이의 뒤 원뿔 면과 겹치지 않게 조금 안으로
    pts = [(0, Z0 - back_a), (boss_r, Z0 - back_a), (boss_r, Z0 - a_b + e), (r_x - e, Z0 - a_x), (k * Z0 - e, 0.01), (0, 0.01)]
    return Polygon(pts)


# ═════════════ 배치 ═════════════
OY = 6 * STUD                    # 축 a = 틀 윗변 3번(높이 48, z 0)
FL_IN, FR_IN = -16.0, 40.0       # 왼쪽·오른쪽 틀 안쪽 면 x
NECK_R = 5.7                     # B 뒤 목 반지름
X_F1 = (16.0, 16.0 + T)          # 풀리 F1(B 와 한 몸)
X_L = (X_F1[1], X_F1[1] + T)     # 헐거운 풀리 L(060)
X_F2 = (X_L[1], X_L[1] + T)      # 고정 풀리 F2(901 큰 것)
ROW_Y = (2 * STUD, 6 * STUD)     # 틀 아랫변 · 윗변 높이 16 · 48
COL_Z = (2 * STUD, -4 * STUD)    # 틀 앞 세로 z 16 · 뒤 세로 z −32(윗변·아랫변 1번 · 7번)
LEG_Z = (2 * STUD, -2 * STUD)    # 다리(7칸 빔) z: 앞 16(틀 1번) · 뒤 −16(틀 5번)
LEG_XL = (FL_IN, FL_IN + STUD)   # L 틀 다리 x −16~−8(안쪽 면)
LEG_XR = (FR_IN + H.THICK, FR_IN + H.THICK + STUD)   # R 틀 다리 x 48~56(바깥 면)
GROUND = -3.6                    # 책상 = 다리 아래 끝(다리 1번 구멍 y 0)
DRUM = (3 * STUD, -2 * STUD)     # 아래 통 축: 뒤 다리 4번(y 24, z −16) — 틀 가운데 빈 곳을 지남
BLK_AX = (5 * STUD, -2 * STUD)   # C 받침 직각 이음 축: L 틀 뒤 다리 6번(외팔)
LOCK_PIN = (4 * STUD, -2 * STUD) # 멈춤 2칸 빔의 핀: L 틀 뒤 다리 5번
TIE = (ROW_Y[0], 0.0)            # 아래 잇는 축: 아랫변 3번(y 16, z 0)
DRUM_X = (FL_IN - H.THICK, LEG_XR[1] + STUD)     # 아래 통 축(11칸) −24 ~ 64: L 틀 바깥 면 ~ 손잡이 2칸 빔 바깥 면
BLK_X = (FL_IN - H.THICK, STUD)                 # C 받침 축(4칸) −24 ~ 8: 멈춤 2칸 빔(L 틀 빈 곳) ~ 이음 오른쪽 반 부시
TIE_X = (-36.0, 60.0)                           # 아래 잇는 축(12칸)
AXA_X = (-28.0, 60.0)                           # 축 a(11칸)
BAND_R = 0.8
RB_BIG = CM.PUL_R["big"] - CM.PUL_DEPTH + BAND_R     # 벨트 가운데 반지름 15.1
RB_SMALL = CM.PUL_R["small"] - CM.PUL_DEPTH + BAND_R  # 7.1
BAND_LOOP = math.pi * 33.0       # 노랑 고무줄 Ø33 둘레
CC = math.hypot(OY - DRUM[0], DRUM[1])
STATES = [("F1", "왼쪽 풀리 F1(B 와 한 몸)", X_F1), ("L", "가운데 헐거운 풀리 L", X_L), ("F2", "오른쪽 고정 풀리 F2", X_F2)]


# ═════════════ 틀(holes.Frame)과 좌표 바꾸기 ═════════════
def W(p):
    """이 파일 좌표(x 오른쪽, y 위, z 앞) → 단계 그림 좌표(x 오른쪽, y 뒤, z 위)"""
    return (float(p[0]), -float(p[2]), float(p[1]))


S2I = [[1.0, 0, 0, 0], [0, 0, 1.0, 0], [0, -1.0, 0, 0]]     # 단계 좌표 입체 → 이 파일 좌표
FR_CX = (FL_IN - H.THICK / 2, FR_IN + H.THICK / 2)        # 틀 가운데 x −20 · 44
FRAMES = [H.Frame("frame5x7", at=W((x, ROW_Y[0], COL_Z[0])), i="+z", j="+y") for x in FR_CX]   # 구멍 (0,0) = 아랫변 1번(앞 아래)
FRAME_NAMES = ["L 틀", "R 틀"]
LEG_PIN_X = (FL_IN, FR_IN + H.THICK)                       # 다리 핀 가운데 x(다리 8 + 틀 8 을 꿰는 2칸 핀)


def inserts(k):
    x = FR_CX[k]
    out = [("축 a", W((x, OY, 0.0)), "x"), ("아래 잇는 축", W((x, TIE[0], TIE[1])), "x")]
    out += [(f"다리 핀(z {z:.0f}, y {y:.0f})", W((LEG_PIN_X[k], y, z)), "x") for z in LEG_Z for y in ROW_Y]
    return out


def belt_len(r1, r2, d):
    a = math.asin((r1 - r2) / d)
    return 2 * math.sqrt(d * d - (r1 - r2) ** 2) + math.pi * (r1 + r2) + 2 * (r1 - r2) * a


@lru_cache(None)
def gear_teeth(kind="print"):
    face = FACE if kind == "print" else FACE_L
    h = face * math.cos(DL)
    return CM.prism(gear_plan(kind), Z_T0, h).warp(lambda v: (v[0] * (Z0 - v[2]) / Z0, v[1] * (Z0 - v[2]) / Z0, v[2])) ^ back_cone()


@lru_cache(None)
def b_pulley_local():
    """B + 속 빈 축 + 풀리 F1 한 몸(제 축 z, 피치원 평면 z = 0, 꼭짓점 z = +10, 풀리는 z = 10 − 23.8 … 10 − 16)"""
    teeth = gear_teeth("print")
    body = CM.cross_section(body_profile(X_F1[0] + 0.01, NECK_R)).revolve(180)
    pul = CM.cross_section(CM.pulley_profile(CM.PUL_R["big"])).revolve(160).translate((0, 0, Z0 - X_F1[1]))
    h = FACE * math.cos(DL)
    return teeth + body + pul - CM.prism(P.round_hole(), Z0 - X_F1[1] - 1, h + 1)


def b_pulley_print():
    return b_pulley_local().translate((0, 0, X_F1[1] - Z0))


@lru_cache(None)
def lego_gear():
    back = CM.cross_section(body_profile(LEGO_BACK, 2 * RP - LEGO_BACK)).revolve(180)
    return gear_teeth("lego") + back - CM.prism(P.cross_hole(), -5, 10)


A_M = CM.mat([[0, 0, 1], [0, 1, 0], [-1, 0, 0]], (-Z0, OY, 0))     # A(상자): 이가 오른쪽
B_M = CM.mat([[0, 0, -1], [0, 1, 0], [1, 0, 0]], (Z0, OY, 0))      # B(뽑음): 이가 왼쪽
C_M = CM.mat([[1, 0, 0], [0, 1, 0], [0, 0, 1]], (0, OY, -Z0))      # C(상자): 뒤, 이가 앞
C_PH = 9.0


def gear_A(a=0.0):
    return lego_gear().rotate((0, 0, a + C_PH)).transform(A_M)


def gear_B(a=0.0):
    return b_pulley_local().rotate((0, 0, a)).transform(B_M)


def gear_C(b=0.0):
    return lego_gear().rotate((0, 0, b + C_PH)).transform(C_M)


def pulley_world(x0, r):
    prof = CM.pulley_profile(r)
    m = CM.cross_section(prof).revolve(120)
    return m.transform(CM.mat([[0, 0, 1], [0, 1, 0], [-1, 0, 0]], (x0, 0, 0)))


def speeds(state):
    """손잡이(아래 통) 1 바퀴에 (B, A, C) 바퀴 수(가로 축은 오른쪽에서 보아 반시계 +, C 는 앞에서 보아 반시계 +)"""
    k = RB_SMALL / RB_BIG                  # 통 → 풀리(같은 쪽으로 돎)
    if state == "F1":
        b = k
        return b, -b, -b                   # B 가 돌면 A 는 반대로, C 는 B 를 따라
    if state == "F2":
        a = k
        return -a, a, a
    return 0.0, 0.0, 0.0


PARTS = [dict(file="007-bevel-pulley.stl", label="빗면 기어 B + 속 빈 축 + 풀리 F1 한 몸(둥근 구멍)", count=1, make=b_pulley_print,
              probe=[(0, 0), (2.0, 0), (0, 2.0)])]

GUIDE = dict(
    principle="아래 통을 돌리면 고무줄 벨트가 아래 축 a 의 풀리 셋 가운데 벨트가 걸린 하나만 돌려요. 왼쪽 F1 은 축 a 위에서 헛도는 속 빈 축과 빗면 기어 B 에 붙어 있고, "
              "오른쪽 F2 는 축 a 에 꽉 끼워져 축 끝의 빗면 기어 A 를 돌려요. 가운데 L 은 그냥 헛돌아요. A 와 B 는 C 를 사이에 두고 마주 보아서 서로 반대로 돌아요. "
              "그래서 벨트가 F1 이면 C 가 한쪽으로, F2 면 반대쪽으로 돌고, L 이면 멈춰요(정회전 · 정지 · 역회전).",
    lego=[("frame5x7", 2, "양쪽 받침(세움)"), ("beam7", 4, "다리"), ("gear20_bevel", 2, "A · C"), ("axle11", 2, "축 a · 아래 통 축"),
          ("axle12", 1, "아래 잇는 축"), ("axle4", 1, "C 받침 축(외팔)"), ("axle3", 1, "C 의 축"), ("perp_red22", 1, "C 받침"),
          ("beam2", 3, "C 표시 · 손잡이 · 받침 축 멈춤"), ("pin", 9, "다리 8 · 받침 축 멈춤 1"), ("pin3", 2, "표시 · 손잡이"),
          ("bush", 11), ("half_bush", 9), ("band_yellow", 1, "벨트")],
    steps=[
        "5×7 틀(검정) 두 개를 7구멍 변이 앞뒤로 눕게(5구멍 변이 세로) 세워 56 mm(7칸) 떨어지게 마주 놓아요(왼쪽 = L 틀, 오른쪽 = R 틀). 윗변·아랫변 구멍은 앞에서 1~7번이고 "
        "홀수 번만 틀 면을 좌우로 뚫어요. 틀마다 7칸 빔(하늘색) 다리 둘을 세워(L 틀은 안쪽 면, R 틀은 바깥 면) 다리의 3번·7번 구멍(아래에서 셈)을 핀으로 "
        "틀 아랫변·윗변 1번(앞)과 5번(뒤)에 달아요. 12칸 축으로 아랫변 3번을 잇고 틀 사이에 부시 7개, 바깥에 반 부시.",
        "아래 통: 11칸 축을 R 틀 뒤 다리 4번에 바깥에서 꿰면서 부시(R 틀 가운데 빈 곳) → 901 작은 도르래 3개 → 부시 3개 → L 틀 뒤 다리 4번 → 반 부시(L 틀 빈 곳) 순으로 끼우고, "
        "바깥 끝에 2칸 빔 손잡이 + 3칸 핀.",
        "축 a(11칸): L 틀 윗변 3번 → 반 부시 → 20이 빗면 기어 A(이가 오른쪽) → 빗면 기어 B + 풀리 F1(이가 왼쪽) → 헐거운 풀리 L(060) → 901 큰 도르래 F2 → R 틀 윗변 3번. 양 끝 반 부시.",
        "C 받침: 4칸 축을 L 틀 가운데 빈 곳에서 2칸 빔(십자 구멍) → L 틀 뒤 다리 6번 → 반 부시 → 직각 이음(빨강, 십자 구멍이 아래) → 반 부시 순으로 꿰고, 2칸 빔 둥근 구멍을 핀으로 뒤 다리 5번에 붙여요. "
        "3칸 축을 직각 이음 위 구멍에 뒤에서 꿰어 20이 빗면 기어 C(이가 앞)를 A·B 와 물리고, 뒤 끝에 반 부시 → 2칸 빔 표시 + 3칸 핀.",
        "노랑 고무줄을 아래 통과 F1 에 걸고 손잡이를 돌려요. 고무줄을 손으로 옆 홈으로 옮겨 L, F2 에 걸어 보며 C 의 표시가 어떻게 도는지 봐요(옮길 때는 손잡이를 멈춰요).",
    ],
    ask=["벨트를 F1 → L → F2 로 옮기면 C 는 어느 쪽으로 돌거나 멈출까요? F1 과 F2 는 같은 쪽으로 도는데 왜 C 는 반대로 돌까요?",
         "벨트가 L 에 있을 때 손으로 C 를 돌리면 무엇이 같이 돌까요? F1 과 F2 는 어떻게 돌까요?"],
    note="빗면 기어 B + 풀리 F1 은 풀리 아랫면을 바닥에 두고 세워 뽑아요(목·뒤 원뿔 45°, 이가 맨 위). 지지대가 필요 없어요. "
         "B 의 이는 053 의 헛도는 빗면 기어와 같아요(상자 C 를 굴려 깎은 모양). 상자 빗면 기어의 뒷면 자리는 어림이라 C 를 축 위에서 밀어 맞춰요.",
    common=["901"],
    simplify=["책의 위 구동 풀리(폭 넓은 것) 대신 아래 뒤쪽에 901 작은 도르래 3개를 나란히 끼운 통을 손잡이로 돌려요(벨트가 어느 홈이든 걸리게).",
              "책의 벨트 옮기개(갈래) 대신 손으로 고무줄을 옆 홈으로 옮겨 걸어요.",
              "책의 긴 속 빈 축 b 대신, 빗면 기어 B 와 풀리 F1 을 짧은 목으로 이은 한 몸 부품이 축 a 위에서 헛돌아요(하는 일은 같아요).",
              "책은 C 가 세로축이에요. 레고 틀은 테두리에만 구멍이 있어서 C 의 축을 뒤로 눕히고 직각 이음 한 개로 받쳤어요.",
              "레고 5×7 틀은 긴 변 홀수 번 구멍만 틀 면을 뚫어서, 틀을 7구멍 변이 앞뒤로 눕게 세우고 7칸 빔 다리 넷의 구멍으로 아래 통 축과 C 받침 축을 받쳤어요. 다리가 틀을 책상 위로 들어 올려요.",
              f"빗면 기어 셋은 같은 20이(1 : 1)예요. 벨트는 작은 통 → 큰 풀리라 C 는 손잡이의 {RB_SMALL / RB_BIG:.2f}배로 돌아요."],
)


def _proj_front(m):
    return man_project(m)


def _proj_side(m):
    """오른쪽에서 본 모습(가로 = z, 세로 = y)"""
    return man_project(m.transform(CM.mat([[0, 0, 1], [0, 1, 0], [-1, 0, 0]])))


def b_section():
    """B + F1 반쪽 단면(가로 = 반지름, 세로 = 뽑는 높이)"""
    k = root_k()
    h = FACE * math.cos(DL)
    zoff = X_F1[1] - Z0
    prof = body_profile(X_F1[0] + 0.01, NECK_R)
    rt_in = _root_r(RV + MM) * (RC - FACE) / RC
    tooth = Polygon([(k * Z0, 0), (RP, 0), (RP + 0.707, 0.707), (rt_in, h), (k * (Z0 - h), h)])
    core = Polygon([(0, 0), (k * Z0, 0), (k * (Z0 - h), h), (0, h)])
    pul = affinity.translate(CM.pulley_profile(CM.PUL_R["big"]), 0, Z0 - X_F1[1])
    g = unary_union([prof, tooth, core, pul])
    return affinity.translate(g, 0, zoff).difference(box(-1, -1, P.PIN_D / 2, 40))


def belt_ring():
    c1, c2 = (0.0, OY), (DRUM[1], DRUM[0])
    outer = unary_union([Point(*c1).buffer(RB_BIG + BAND_R, 96), Point(*c2).buffer(RB_SMALL + BAND_R, 64)]).convex_hull
    inner = unary_union([Point(*c1).buffer(RB_BIG - BAND_R, 96), Point(*c2).buffer(RB_SMALL - BAND_R, 64)]).convex_hull
    return outer.difference(inner)


def draw():
    out = []
    f = Fig(860, 470)
    f.text(20, 32, "007 뽑을 것: 빗면 기어 B + 속 빈 축 + 풀리 F1 한 몸 1개(나머지는 빌림)", "h", "start", px=True)
    f.at(170, 210, 5.0)
    f.printed(gear_plan("print").difference(P.round_hole()))
    f.path(Point(0, 0).buffer(CM.PUL_R["big"], 96), "none", LC.PRINT_STROKE, 1.0, dash="4 3")
    round_mark(f, 0, 0)
    f.text(0, -20.5, "위(이 쪽)에서 본 모습 — 점선 = 아래 풀리 F1", "s")
    f.label(-1.5, 1.6, -9, 19, "둥근 구멍 Ø5.1", "end")
    f.at(470, 300, 5.0)
    sec = b_section()
    f.printed(sec)
    f.printed(affinity.scale(sec, -1, 1, origin=(0, 0)))
    htot = X_F1[1] - X_IN
    f.dimension(CM.PUL_R["big"] + 3, 0, CM.PUL_R["big"] + 3, htot, f"{htot:.1f}", (16, 4))
    f.dimension(-CM.PUL_R["big"], -2.5, CM.PUL_R["big"], -2.5, f"풀리 F1 Ø{2 * CM.PUL_R['big']:.0f}", (0, 15))
    f.label(RP - 1, X_F1[1] - Z0 + 0.8, RP + 4, htot + 5, "20이 빗면 기어 B(053 과 같은 이)", "start")
    f.label(NECK_R, T + 1.0, 20, T - 1, "목(속 빈 축 b)", "start")
    f.text(0, -10, "옆에서 자른 모습(뽑는 자세: 풀리가 바닥)", "s")
    notes(f, 390, ["빌려 쓰는 것: 헐거운 풀리 L = 060 의 「헐거운 큰 풀리」 1개, F2 = 901 큰 도르래 1개, 아래 통 = 901 작은 도르래 3개.",
                   f"벨트 자리 셋은 풀리 두께 {T} 간격: F1 x {X_F1[0]:.0f}~{X_F1[1]:.1f}, L ~{X_L[1]:.1f}, F2 ~{X_F2[1]:.1f}(꼭짓점에서).",
                   "B 의 이는 상자 20이 빗면 기어 C 를 굴려 깎은 모양(틈 0.2) — 053 의 헛도는 빗면 기어와 똑같아요."], x=20)
    out.append(f.save("007-parts.svg", "007 풀리 3개와 빗면 기어 부품 그림"))

    f = Fig(940, 900)
    f.text(20, 32, "007 조립 — 위: 앞에서 본 모습(벨트는 F1 에), 아래 왼쪽: R 틀을 오른쪽에서 본 모습", "h", "start", px=True)
    f.at(370, 390, 4.0)
    for x0 in (FL_IN - H.THICK, FR_IN):
        f.lego(box(x0, ROW_Y[0] - 4, x0 + H.THICK, ROW_Y[1] + 4), "frame5x7", 0.9, 1.0)
    for x0, x1 in (LEG_XL, LEG_XR):
        f.lego(box(x0, GROUND, x1, 6 * STUD + 3.6), "beam7", 0.8, 0.9)
    f.line(-40, GROUND, 76, GROUND, "dim")
    f.lego(_proj_front(gear_C()), "gear20_bevel", 0.35, 0.8, dash="3 2")
    f.lego(box(-3.9, BLK_AX[0] - 11.9, 3.9, BLK_AX[0] + 11.9), "perp_red22", 0.3, 0.8, dash="3 2")
    f.lego(box(TIE_X[0], TIE[0] - 2.4, TIE_X[1], TIE[0] + 2.4), "axle12", 0.9, 0.7)
    f.lego(box(FL_IN, TIE[0] - 3.7, FR_IN, TIE[0] + 3.7), "bush", 0.9, 0.7)
    f.lego(box(DRUM_X[0], DRUM[0] - 2.4, DRUM_X[1], DRUM[0] + 2.4), "axle11", 0.9, 0.7)
    f.lego(box(LEG_XL[1], DRUM[0] - 3.7, X_F1[0], DRUM[0] + 3.7), "bush", 0.9, 0.7)
    f.lego(box(X_F2[1], DRUM[0] - 3.7, X_F2[1] + STUD, DRUM[0] + 3.7), "bush", 0.9, 0.7)
    for xs in (X_F1, X_L, X_F2):
        f.path(box(xs[0], DRUM[0] - CM.PUL_R["small"], xs[1], DRUM[0] + CM.PUL_R["small"]), "#e5e7eb", "#475569", 0.9)
    f.lego(box(LEG_XR[1], DRUM[0] - 3.6, LEG_XR[1] + STUD, DRUM[0] + 11.6), "beam2", 1.0, 0.9)
    f.lego(box(-28, OY - 2.4, 60, OY + 2.4), "axle11", 1.0, 0.8)
    f.lego(_proj_front(gear_A()), "gear20_bevel", 1.0, 0.9)
    f.printed(_proj_front(gear_B()))
    f.printed(box(X_L[0], OY - CM.PUL_R["big"], X_L[1], OY + CM.PUL_R["big"]), 0.8, "hp2")
    f.path(box(X_F2[0], OY - CM.PUL_R["big"], X_F2[1], OY + CM.PUL_R["big"]), "#e5e7eb", "#475569", 0.9)
    xb = (X_F1[0] + X_F1[1]) / 2
    f.path(box(xb - 1.6, DRUM[0] - RB_SMALL, xb + 1.6, OY + RB_BIG), "#c2410c", "#7c2d12", 0.8, 0.7)
    for xs in (X_L, X_F2):
        xm = (xs[0] + xs[1]) / 2
        f.path(box(xm - 1.6, DRUM[0] - RB_SMALL, xm + 1.6, OY + RB_BIG), "none", "#7c2d12", 0.8, 1.0, dash="3 2")
    f.label(-9, OY + 7, -34, 72, "A(상자 빗면) — 축 a 에 고정", "end")
    f.label(9, OY + 7, 10, 80, "B + 풀리 F1(뽑음) — 축 a 위에서 헛돎", "start")
    f.label((X_L[0] + X_L[1]) / 2, OY + 14, 44, 72, "헐거운 풀리 L(060)", "start")
    f.label((X_F2[0] + X_F2[1]) / 2, OY - 14, 72, 40, "고정 풀리 F2(901 큰 것)", "start")
    f.label(xb, 40, 72, 30, "벨트(노랑 고무줄) — 점선 = 옮겨 걸 자리", "start")
    f.label((X_L[0] + X_L[1]) / 2, DRUM[0] - 6, 72, 12, "아래 통(901 작은 것 3개)", "start")
    f.label(-6, OY - 9.5, -34, 52, "C(뒤, 점선)", "end")
    f.label(FL_IN - 4, 30, -34, 30, "5×7 틀(세움)", "end")
    f.label(LEG_XL[0] + 2, 4, -34, 6, "7칸 빔 다리", "end")
    f.label(LEG_XR[1] + STUD, DRUM[0] + 8, 72, 0, "손잡이", "start")
    # 옆모습
    f.at(320, 720, 3.4)
    fr, bot, left, right, top = frame(7, 5, COL_Z[1], ROW_Y[0])
    f.lego(fr, "frame5x7", 0.5)
    hole_numbers(f, top[::-1], dy=6.0)
    hole_numbers(f, bot[::-1], dy=-6.0)
    for z in LEG_Z:
        g, _ = beam(7, z, 0.0, 90)
        f.lego(g, "beam7", 0.4, 0.8, dash="3 2")
        for y in ROW_Y:
            f.pin(z, y)
    f.line(-40, GROUND, 24, GROUND, "dim")
    f.path(Point(0, OY).buffer(CM.PUL_R["big"], 96), "#e5e7eb", "#475569", 0.9, 0.8)
    f.path(Point(DRUM[1], DRUM[0]).buffer(CM.PUL_R["small"], 64), "#e5e7eb", "#475569", 0.9, 0.9)
    f.path(belt_ring(), "#c2410c", "#7c2d12", 0.8, 0.8)
    f.lego(_proj_side(gear_C()), "gear20_bevel", 0.9, 0.8)
    f.axle(0, OY, 0, key="axle11")
    f.axle(DRUM[1], DRUM[0], 0, key="axle11")
    f.axle(TIE[1], TIE[0], 0, key="axle12")
    f.label(0, OY + 2.4, 6, 66, "축 a(윗변 3번)", "start")
    f.label(DRUM[1] + 2.4, DRUM[0], 26, 30, "아래 통 축(뒤 다리 4번)", "start")
    f.label(-16, BLK_AX[0] + 2.4, -34, 62, "C 받침 축(뒤 다리 6번)", "end")
    f.label(-12, OY - 2, -34, 50, "C(뒤)", "end")
    f.label(0, TIE[0] - 2.4, 26, 6, "아래 잇는 축(아랫변 3번)", "start")
    f.label(LEG_Z[0] + 3.6, 2, 26, -6, "7칸 빔 다리(핀 = 아랫변·윗변 1번·5번)", "start")
    f.text(0, -20, "R 틀을 오른쪽에서 본 모습(왼쪽이 뒤, 오른쪽이 앞)", "s")
    # 세 자리
    rows = [("F1", "B → C", "한쪽으로(정회전)"), ("L", "헛돎", "멈춤"), ("F2", "축 a → A → C", "반대로(역회전)")]
    f.at(0, 0, 1)
    y0 = 520
    f.text(460, y0, "벨트 자리에 따라(손잡이 1 바퀴에)", "t", "start", px=True)
    for i, (st, path, res) in enumerate(rows):
        b, a, c = speeds(st)
        f.text(480, y0 + 26 + 22 * i, f"{dict((s_[0], s_[1]) for s_ in STATES)[st]}: {path} — C {res}, {c:+.2f} 바퀴", "s", "start", px=True)
    y = notes(f, 830, [
        "축 a 위(왼쪽 → 오른쪽): 반 부시 · L 틀 · 반 부시 · A · B+F1 · L · F2 · R 틀 · 반 부시. A 는 축과 함께 돌고, B+F1 과 L 은 축 위에서 헛돌아요.",
        "C 받침 축은 L 틀 뒤 다리에만 꽂힌 외팔(오른쪽 끝은 반 부시). 받침 축이 R 틀까지 가면 풀리에 걸려서예요. 아래 통 축은 두 틀의 가운데 빈 곳을 지나 뒤 다리 4번에 걸려요.",
        f"벨트: 통(벨트 반지름 {RB_SMALL:.1f}) ↔ 풀리({RB_BIG:.1f}), 축 사이 {CC:.1f} mm → 고무줄 길이 {belt_len(RB_BIG, RB_SMALL, CC):.0f} mm(제 길이의 {belt_len(RB_BIG, RB_SMALL, CC) / BAND_LOOP:.2f}배로 늘어남).",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "빗면 기어 B + 풀리 F1", "1개", gear_plan("print").difference(P.round_hole())),
             ("print", "헐거운 큰 풀리(060)", "1개(빌림)", Point(0, 0).buffer(14.3, 64).difference(P.round_hole())),
             ("print", "901 큰 도르래", "1개", CM.pulley_plan("big")), ("print", "901 작은 도르래", "3개", CM.pulley_plan("small"))])
    out.append(f.save("007-assembly.svg", "007 풀리 3개와 빗면 기어 조립 그림"))
    return out


# ═════════════ 레고 짜임 입체(겹침 검사용, 이 파일 좌표) ═════════════
def _xcyl(x0, x1, y, z, r=2.4):
    return SO.cylinder((x0, y, z), (x1, y, z), r)


def _xtube(x0, x1, y, z, ro=3.7, ri=SO.HOLE_R):
    return SO.tube((x0, y, z), (x1, y, z), ro, ri)


def _beam_x(x0, x1, holes):
    ys, zs = [h[0] for h in holes], [h[1] for h in holes]
    b = SO.box((x0, min(ys) - 3.6, min(zs) - 3.6), (x1, max(ys) + 3.6, max(zs) + 3.6))
    for y, z in holes:
        b = b - _xcyl(x0 - 1, x1 + 1, y, z, SO.HOLE_R)
    return b


def lego_solids():
    out = [(n, SO.frame(F).transform(S2I)) for n, F in zip(FRAME_NAMES, FRAMES)]
    for k, (x0, x1) in enumerate((LEG_XL, LEG_XR)):
        for z in LEG_Z:
            out.append((f"다리({FRAME_NAMES[k]}, z {z:.0f})", _beam_x(x0, x1, [(STUD * j, z) for j in range(7)])))
            for y in ROW_Y:
                out.append((f"다리 핀({FRAME_NAMES[k]}, z {z:.0f}, y {y:.0f})", _xcyl(LEG_PIN_X[k] - 8, LEG_PIN_X[k] + 8, y, z)))
    out.append(("축 a", _xcyl(*AXA_X, OY, 0)))
    for x in (-26, -14, 50):
        out.append((f"축 a 반 부시 x {x}", _xtube(x - 2, x + 2, OY, 0)))
    out.append(("헐거운 풀리 L", _xtube(X_L[0], X_L[1], OY, 0, CM.PUL_R["big"], 2.55)))
    out.append(("고정 풀리 F2", _xtube(X_F2[0], X_F2[1], OY, 0, CM.PUL_R["big"])))
    out.append(("아래 잇는 축", _xcyl(*TIE_X, *TIE)))
    out.append(("아래 잇는 축 부시 7", _xtube(FL_IN, FR_IN, *TIE)))
    for x in (FL_IN - H.THICK - 2, FR_IN + H.THICK + 2):
        out.append((f"아래 잇는 축 반 부시 x {x:.0f}", _xtube(x - 2, x + 2, *TIE)))
    out.append(("아래 통 축", _xcyl(*DRUM_X, *DRUM)))
    out.append(("아래 통 반 부시", _xtube(FL_IN - 4, FL_IN, *DRUM)))
    out.append(("아래 통 부시 3", _xtube(LEG_XL[1], X_F1[0], *DRUM)))
    out.append(("아래 통 작은 도르래 3", _xtube(X_F1[0], X_F2[1], *DRUM, CM.PUL_R["small"])))
    out.append(("아래 통 부시(R 틀 빈 곳)", _xtube(X_F2[1], X_F2[1] + STUD, *DRUM)))
    out.append(("손잡이 2칸 빔", _beam_x(LEG_XR[1], LEG_XR[1] + STUD, [DRUM, (DRUM[0] + STUD, DRUM[1])])))
    by, bz = BLK_AX
    out.append(("C 받침 축", _xcyl(*BLK_X, by, bz)))
    blk = SO.box((-4, by - 3.6, bz - 4), (4, by + 2 * STUD + 3.6, bz + 4)) - _xcyl(-5, 5, by, bz, SO.HOLE_R)
    for y in (OY, OY + STUD):
        blk = blk - SO.cylinder((0, y, bz - 5), (0, y, bz + 5), SO.HOLE_R)
    out.append(("직각 이음", blk))
    for x0 in (-8, 4):
        out.append((f"이음 옆 반 부시 x {x0}", _xtube(x0, x0 + 4, by, bz)))
    out.append(("받침 축 멈춤 2칸 빔", _beam_x(FL_IN - H.THICK, FL_IN, [BLK_AX, LOCK_PIN])))
    out.append(("멈춤 핀", _xcyl(FL_IN - H.THICK, LEG_XL[1], *LOCK_PIN)))
    c_ax = (-(RC - FACE_L) * math.cos(DL), -(RC - FACE_L) * math.cos(DL) - 3 * STUD)
    out.append(("C 축", SO.cylinder((0, OY, c_ax[1]), (0, OY, c_ax[0]), 2.4)))
    out.append(("C 반 부시", SO.tube((0, OY, bz - 8), (0, OY, bz - 4), 3.7)))
    out += [("A(상자 빗면 기어)", gear_A()), ("B + 풀리 F1", gear_B()), ("C(상자 빗면 기어)", gear_C())]
    return out


SKIP = {("축 a", "A(상자 빗면 기어)"), ("C 축", "C(상자 빗면 기어)"),          # 십자 구멍에 꿴 축(어림 입체는 둥근 막대)
        ("A(상자 빗면 기어)", "C(상자 빗면 기어)"), ("B + 풀리 F1", "C(상자 빗면 기어)")}   # 이 물림 — 위에서 따로 검사


def structure_rows():
    rows = [F.check_row(inserts(k), f"{n}: 축·핀은 틀 면을 뚫은 구멍(긴 변 홀수 번)에만") for k, (n, F) in enumerate(zip(FRAME_NAMES, FRAMES))]
    sols = lego_solids()
    bad, n = [], 0
    for i in range(len(sols)):
        for j in range(i + 1, len(sols)):
            (na, a), (nb, b) = sols[i], sols[j]
            if (na, nb) in SKIP or (nb, na) in SKIP:
                continue
            ba, bb = a.bounding_box(), b.bounding_box()
            if any(ba[k + 3] < bb[k] - 0.01 or bb[k + 3] < ba[k] - 0.01 for k in range(3)):
                continue
            n += 1
            v = (a ^ b).volume()
            if v > 0.5:
                bad.append(f"{na} ~ {nb} {v:.1f} mm³")
    rows.append(("레고·출력 부품끼리 겹침 없음(solids 입체, 풀리·도르래는 원기둥 어림)", not bad, "; ".join(bad) or f"가까운 짝 {n}개 모두 0.5 mm³ 아래"))
    low = min(m.bounding_box()[1] for _, m in sols)
    vol = sum(m.volume() for _, m in sols)
    cx = sum(m.volume() * (m.bounding_box()[0] + m.bounding_box()[3]) / 2 for _, m in sols) / vol
    cz = sum(m.volume() * (m.bounding_box()[2] + m.bounding_box()[5]) / 2 for _, m in sols) / vol
    zr = (LEG_Z[1] - 3.6, LEG_Z[0] + 3.6)
    ok = abs(low - GROUND) < 0.05 and LEG_XL[0] < cx < LEG_XR[1] and zr[0] + 3 < cz < zr[1] - 3
    rows.append(("세운 틀이 7칸 빔 다리 넷으로 섬", ok, f"가장 낮은 곳 y {low:.1f}(책상 {GROUND}) · 무게 중심 x {cx:+.1f}, z {cz:+.1f} — 다리 네모 x {LEG_XL[0]:.0f}~{LEG_XR[1]:.0f}, z {zr[0]:.1f}~{zr[1]:.1f}"))
    rows.append(("축 길이: 아래 통 11칸 · 축 a 11칸 · 아래 잇는 축 12칸 · C 받침 4칸",
                 all(abs(b - a - l) < 0.01 for (a, b), l in ((DRUM_X, 88), (AXA_X, 88), (TIE_X, 96), (BLK_X, 32))),
                 f"{DRUM_X[1] - DRUM_X[0]:.0f} / {AXA_X[1] - AXA_X[0]:.0f} / {TIE_X[1] - TIE_X[0]:.0f} / {BLK_X[1] - BLK_X[0]:.0f} mm"))
    return rows


def _ovB(a, b):
    return (gear_B(a) ^ gear_C(b)).volume()


def check():
    bs = np.arange(0, 36.1, 3.0)
    ov = max(_ovB(-b, b) for b in bs)
    plays = []
    for b in bs[::3]:
        res = []
        for s_ in (1, -1):
            lo, hi = 0.0, 6.0
            for _ in range(11):
                m = (lo + hi) / 2
                if _ovB(-b + s_ * m, b) > 1e-4:
                    hi = m
                else:
                    lo = m
            res.append(lo)
        plays.append(sum(res))
    s1, s0, s2 = speeds("F1"), speeds("L"), speeds("F2")
    lb = belt_len(RB_BIG, RB_SMALL, CC)
    stretch = lb / BAND_LOOP
    gap_dp = CC - CM.PUL_R["big"] - CM.PUL_R["small"]
    drum_floor = DRUM[0] - CM.PUL_R["small"]
    low_floor = OY - CM.PUL_R["big"]
    c_x = 2 * RP - LEGO_BACK + 2.7     # C 가 x 로 퍼지는 끝(어림: 이끝 반지름 10.7)
    gap_cp = X_F1[0] - 10.71
    gap_f2 = FR_IN - X_F2[1]
    blk_stack = 8 + 4
    drum_stack = (X_F1[0] - LEG_XL[1]) + (LEG_XR[0] - X_F2[1])
    a_back = -LEGO_BACK - FL_IN
    tie_stack = 7 * 8
    bp = b_pulley_local()
    g_bc = bp.transform(B_M).min_gap(gear_A(), 3.0)
    neck_wall = NECK_R - P.PIN_D / 2
    return [
        ("B(뽑음)가 C(상자)와 겹침 없이 물려 돎(2 이빨 동안, 3° 마다)", ov < 1e-3, f"겹침 최대 {ov:.4f} mm³"),
        ("B 의 틈(C 를 잡고 B 를 흔들어 노는 각)", min(plays) > 0.2 and max(plays) < 4.0, f"{min(plays):.2f}~{max(plays):.2f}°"),
        ("벨트 F1 / F2 일 때 C 가 서로 반대로 돎", s1[2] * s2[2] < 0, f"F1: C {s1[2]:+.3f}, F2: C {s2[2]:+.3f} 바퀴(손잡이 1 바퀴)"),
        ("벨트 L 일 때 C 멈춤", s0[2] == 0, "L 은 축 a 위에서 헛돎 → A·B·C 멈춤"),
        ("F1·F2 는 같은 쪽으로 도는데 A·B 는 늘 서로 반대", s1[0] * s1[1] < 0 and s2[0] * s2[1] < 0, f"F1: B {s1[0]:+.2f} A {s1[1]:+.2f} / F2: B {s2[0]:+.2f} A {s2[1]:+.2f}"),
        ("벨트 늘어남(노랑 Ø33, 1.1~2 배)", 1.1 <= stretch <= 2.0, f"{lb:.0f} mm / {BAND_LOOP:.0f} mm = {stretch:.2f} 배"),
        ("벨트 홈 줄 맞춤: 통 3개와 풀리 3개가 같은 x, 통 축 부시 3 + 1", abs(X_F1[0] - LEG_XL[1] - 3 * STUD) < 0.01 and 0 < LEG_XR[0] - X_F2[1] - STUD <= 1.0,
         f"둘 다 x {X_F1[0]:.0f} 부터 {T} 간격(L 다리 ~ 통 {X_F1[0] - LEG_XL[1]:.0f} = 부시 3, 통 ~ R 다리 {LEG_XR[0] - X_F2[1]:.1f} = 부시 1 + 틈)"),
        ("아래 통 ~ 아래 축 풀리 / 바닥", gap_dp >= 2.0 and drum_floor >= GROUND + 2 and low_floor > drum_floor,
         f"{gap_dp:.1f} mm / 통 아래 끝 y {drum_floor:.0f}(책상 {GROUND})"),
        ("C ~ 풀리 F1(x 방향)", gap_cp >= 2.0, f"{gap_cp:.1f} mm"),
        ("B+F1 ~ A(상자) 틈", g_bc >= 0.5, f"{g_bc:.2f} mm" if g_bc < 2.99 else "3 이상"),
        ("쌓기: A 뒤 ~ L 틀(반 부시 4) / F2 ~ R 틀 / C 받침 다리+반 부시", abs(a_back - 4.0) < 0.01 and 0 < gap_f2 <= 1.0 and abs(-blk_stack - FL_IN - 3.9) < 0.2,
         f"{a_back:.1f} / {gap_f2:.1f} / {blk_stack} mm"),
        ("아래 잇는 축 부시 7개 = 틀 사이", abs(tie_stack - (FR_IN - FL_IN)) < 0.01, f"{tie_stack} = {FR_IN - FL_IN:.0f} mm"),
        ("살 두께: B 목(구멍 둘레) · 풀리 홈 바닥", neck_wall >= 2.0, f"{neck_wall:.2f} / {CM.PUL_R['big'] - CM.PUL_DEPTH - P.PIN_D / 2:.1f} mm"),
        *structure_rows(),
    ]
