# 036 맹글 휠과 피니언 — 휠 면에 C자로 휜 톱니 띠가 있고, 띠의 양쪽 가장자리(바깥·안쪽)에 이가 바깥으로 나 있다.
# 피니언은 띠를 바깥에서 물고 띠 둘레를 돈다: 바깥 가장자리를 물면 휠이 한쪽으로, 띠 끝 반원을 돌아 안쪽 가장자리를 물면 반대로 돈다.
# 설계표: docs/mm507-sheets/036.md (θp = φ + s/rp, 휠 각 φ = −π/2 − arg C(s), 피니언 축은 휠 중심 아래 세로 홈에서 오르내림, 팔 반각 약 143°)
# 받침(2026-12-10 고침): 세로 15칸 빔 하나로는 설 수 없어서, 11×15 틀(하늘색)을 긴 변이 아래로 가게 세우고(394 처럼 아랫변 2번·14번에
#   핀을 아래로 꽂아 7칸 빔 두 개를 앞뒤로 눕혀 발로 씀) 그 앞에 빔을 댄다: 빔 1번 = 틀 아랫변 7번, 빔 11번 = 틀 윗변 7번(앞뒤로 뚫린 구멍, 핀).
#   휠 축(빔 12번)은 틀 위로 나와 뒤 부시가 틀 윗변 위를 지난다.
# 피니언 = 상자 12이 기어(모듈 1). 띠의 이는 피니언을 피니언 중심 길 C(s) 를 따라 미끄럼 없이 굴려 깎아 낸 모양(창성)이다.
# 휠은 세 층: 바닥판 → 안내 홈 층(피니언 축 끝이 C(s) 를 따라가는 막힌 홈, 판화의 안내 홈) → 띠·바깥 판 층. 세로 홈 막대가 피니언 축을 세로선에 붙든다.
import math
from functools import lru_cache

import numpy as np

import common as CM
import holes as HOL
import parts as P
import solids as SOL
from draw import *  # noqa: F401,F403

NO = 36
NAME = "맹글 휠과 피니언"

# ── 치수 ─────────────────────────────────────────────
M, ZP = 1.0, 12
RP = ZP * M / 2                  # 피니언 피치 반지름 6
RA = RP + M                      # 피니언 이끝 7
R1, R2 = 48.0, 24.0              # 피니언 중심 길: 바깥 팔·안쪽 팔 반지름
RHO = (R1 - R2) / 2              # 끝 반원 반지름 7
RM = (R1 + R2) / 2
E = 0.0                          # 길의 중심을 휠 중심에서 아래로 옮긴 거리(편심)
NC = 138                        # 길 둘레 = NC × π × 모듈 (이가 한 바퀴 맞게)
SIDE = +1                        # −1: 이(피치선)가 길 바깥쪽(구멍 둘레의 안쪽 이), +1: 길 안쪽(띠 바깥 이)
EXTRA = "out"                     # 이가 없는 쪽을 피니언 이끝 + 틈으로 넉넉히 비움("in": 길 안쪽, "out": 바깥쪽)
CLR = 0.2                        # 깎을 때 피니언을 이만큼 키움(틈)
GAP = 0.6
GR = 2.85                        # 안내 홈 반폭(축 십자 끝 바깥 원 2.56 + 0.3)
T_BASE, T_GRV = 2.4, 5.4         # 바닥판, 안내 홈 층 두께(이 층은 7.8)
Z_TOOTH = T_BASE + T_GRV         # 7.8
RIM = 4.0
STEP = 0.25                      # 깎을 때 피니언을 옮기는 간격(mm)

# 받침: 15칸 빔을 세로로, 아래부터 1~15번 구멍. 휠 축 = HW 번, 세로 홈 막대의 받침 = HB 번·HB+1 번
HW, HB = 12, 2
BAR_W = 14.0
SLOT_W = 5.6

A = (NC * math.pi * M - 2 * math.pi * RHO) / (2 * (R1 + R2))   # 팔 반각(라디안)
L_C = NC * math.pi * M


# ── 피니언 중심 길 C(s) (휠 좌표, 반시계) ─────────────────────
def _segs():
    o = (0.0, -E)
    a0, a1 = -math.pi / 2 - A, -math.pi / 2 + A
    ce = (o[0] + RM * math.cos(a1), o[1] + RM * math.sin(a1))
    cs = (o[0] + RM * math.cos(a0), o[1] + RM * math.sin(a0))
    return [(o, R1, a0, a1), (ce, RHO, a1, a1 + math.pi), (o, R2, a1, a0), (cs, RHO, a0 + math.pi, a0 + 2 * math.pi)]


def C_at(s):
    s = s % L_C
    for (cx, cy), r, b0, b1 in _segs():
        ln = r * abs(b1 - b0)
        if s <= ln + 1e-12:
            b = b0 + (b1 - b0) * s / ln
            return cx + r * math.cos(b), cy + r * math.sin(b)
        s -= ln
    return C_at(0.0)


@lru_cache(None)
def path_pts(n=2400):
    return [C_at(L_C * i / n) for i in range(n)]


def theta_rel(s):
    """휠에 대한 피니언 각(라디안): 미끄럼 없이 구르면 길이 s 만큼 갈 때 ∓ s / RP"""
    return SIDE * s / RP


def phi(s):
    """휠 각(라디안): 피니언 중심이 휠 중심 바로 아래 세로선에 오도록"""
    x, y = C_at(s)
    return -math.pi / 2 - math.atan2(y, x)


def dist(s):
    return math.hypot(*C_at(s))


@lru_cache(None)
def _pin(buf=0.0):
    g = CM.involute_gear(ZP, M)
    return g.buffer(buf, 16) if buf else g


def pinion_rel(s, buf=0.0):
    """휠 좌표에서 본 피니언"""
    x, y = C_at(s)
    return mv(rot(_pin(buf), math.degrees(theta_rel(s)), 0, 0), x, y)


@lru_cache(None)
def sweep():
    n = int(L_C / STEP)
    return unary_union([pinion_rel(L_C * i / n, CLR) for i in range(n)])


@lru_cache(None)
def inner_region():
    return Polygon(path_pts()).buffer(0)


@lru_cache(None)
def tooth_hole():
    g = sweep()
    band = LineString(path_pts() + [path_pts()[0]]).buffer(RA + GAP, 32)
    if EXTRA == "in":
        g = g.union(band.intersection(inner_region()))
    elif EXTRA == "out":
        g = g.union(band.difference(inner_region()))
    return g.buffer(0)


R_W = max(math.hypot(*p) for p in path_pts()) + RA + 1.25 * M - M + CLR + RIM if SIDE < 0 else max(math.hypot(*p) for p in path_pts()) + RA + GAP + RIM


def disc():
    return Point(0, 0).buffer(R_W, 256)


@lru_cache(None)
def tooth_plan():
    return disc().difference(tooth_hole()).difference(P.cross_hole()).buffer(0)


@lru_cache(None)
def groove():
    return LineString(path_pts() + [path_pts()[0]]).buffer(GR, 24)


@lru_cache(None)
def groove_plan():
    return disc().difference(groove()).difference(P.cross_hole())


def base_plan():
    return disc().difference(P.cross_hole())


def wheel_solid():
    return CM.layers([(base_plan(), 0, T_BASE), (groove_plan(), T_BASE, Z_TOOTH), (tooth_plan(), Z_TOOTH, Z_TOOTH + T)])


# ── 세로 홈 막대(휠 중심 아래, 피니언 축을 세로선에 붙듦) ─────────────
DMIN = min(dist(L_C * i / 2000) for i in range(2000))
DMAX = max(dist(L_C * i / 2000) for i in range(2000))
YB1, YB2 = (HB - HW) * STUD, (HB + 1 - HW) * STUD      # 받침 핀 구멍(휠 중심 기준)
BAR_Z = Z_TOOTH + T + 0.4 + 0.4                           # 막대 앞판 뒤쪽(빔 앞면 기준) = 휠 두께 + 틈
BOSS_H = BAR_Z + T                                        # 받침 기둥 높이(빔 앞면 ~ 막대 앞면)


def bar_plan():
    g = unary_union([box(-BAR_W / 2, YB1 - 6.0, BAR_W / 2, 0.0), Point(0, 0).buffer(BAR_W / 2, 64)])
    cut = [P.round_hole(0, 0), LineString([(0, -DMAX - 0.6), (0, -DMIN + 0.6)]).buffer(SLOT_W / 2, 24), P.round_hole(0, YB1), P.round_hole(0, YB2)]
    return g.difference(unary_union(cut))


def boss_plan():
    return box(-BAR_W / 2, YB1 - 6.0, BAR_W / 2, YB2 + 6.0).difference(unary_union([P.round_hole(0, YB1), P.round_hole(0, YB2)]))


PARTS = [
    dict(file="036-mangle-wheel.stl", label="맹글 휠(C자 톱니 띠 + 안내 홈)", count=1, make=wheel_solid, probe=None),
    dict(file="036-slot-bar.stl", label="세로 홈 막대(받침 기둥 달림)", count=1,
         make=lambda: CM.layers([(bar_plan(), 0, T), (boss_plan(), T, BOSS_H)]),
         probe=[(0, 0), (0, YB1), (0, YB2), (0, -(DMIN + DMAX) / 2)]),
]


# ── 움직임 표 ─────────────────────────────────────────
@lru_cache(None)
def table(n=4000):
    """[(s, 휠 각°, 피니언 절대 각°, 중심 거리)] — 각은 이어지게 풂"""
    out, ph_prev, off = [], None, 0.0
    for i in range(n + 1):
        s = L_C * i / n
        p = math.degrees(phi(s))
        if ph_prev is not None:
            while p + off - ph_prev > 180:
                off -= 360
            while p + off - ph_prev < -180:
                off += 360
        p += off
        ph_prev = p
        out.append((s, p, p + math.degrees(theta_rel(s)), dist(s)))
    return tuple(out)


SEG_LEN = [2 * A * R1, math.pi * RHO, 2 * A * R2, math.pi * RHO]


def s_mid(k):
    """k 번째 토막(0 바깥 팔, 1 끝 반원, 2 안쪽 팔, 3 끝 반원) 가운데의 s"""
    return sum(SEG_LEN[:k]) + SEG_LEN[k] / 2


GUIDE = dict(
    principle="피니언은 한 방향으로만 돌아요. 피니언이 C자 톱니 띠의 바깥 가장자리 이를 물면 휠이 한쪽으로 돌고, 띠 끝 반원을 돌아 "
              "안쪽 가장자리 이를 물면 휠이 반대로 돌아요. 피니언 축은 세로 홈 막대 속에서 오르내리고, 휠 뒤쪽 안내 홈이 피니언을 띠에 붙여 둬요.",
    lego=[("frame11x15", 1, "뒤 받침(세움)"), ("beam7", 2, "발"), ("beam15", 1, "세로 받침"), ("axle6", 1, "휠 축"), ("axle5", 1, "피니언 축"), ("bush", 3),
          ("pin", 6, "발 2 · 빔 ↔ 틀 2 · 홈 막대 2"), ("gear12", 1, "피니언"), ("gear20", 1, "손잡이")],
    steps=[
        "11×15 틀(하늘색)을 긴 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~15번이고, 홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 위아래로 뚫린 옆 구멍이에요. "
        "아랫변 2번·14번에 핀(검정)을 아래에서 꽂고, 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 핀에 끼워 발로 써요(앞쪽으로 길게).",
        f"15칸 빔(검정)을 틀 앞에 세로로 대요. 빔 구멍은 아래부터 1~15번이에요. 빔 1번을 틀 아랫변 7번에, 빔 11번을 윗변 7번에 맞추고 핀(검정) 두 개를 앞에서 꽂아 이어요. "
        f"{HW}번 구멍이 휠 축(틀 위), {HB}번·{HB + 1}번 구멍이 세로 홈 막대의 받침 자리예요.",
        f"6칸 축(빨강)을 뒤에서 부시 → 빔 {HW}번 구멍 → 맹글 휠(띠가 앞) 순으로 꽂아요.",
        "피니언 축: 5칸 축(연회색)에 12이 기어(피니언)를 끼우고, 축 뒤끝을 휠의 안내 홈에, 피니언을 띠 둘레의 길에 넣어 띠의 이에 물려요.",
        f"세로 홈 막대를 앞에서 씌워요: 둥근 구멍에 휠 축 앞끝, 세로 홈에 피니언 축을 넣고, 받침 기둥의 두 구멍을 핀(검정) 두 개로 빔 {HB}번·{HB + 1}번 구멍에 달아요.",
        "휠 축 앞에 부시, 피니언 축 앞에 부시와 20이 기어 손잡이를 끼우고, 손잡이를 한 방향으로 돌려 휠이 번갈아 도는 것을 봐요.",
    ],
    ask=["피니언이 띠 끝 반원을 도는 동안 휠은 어떻게 움직이나요? 피니언 축은 세로 홈 속에서 어디로 가나요?",
         "띠의 바깥 가장자리를 물 때와 안쪽 가장자리를 물 때, 휠이 도는 빠르기는 어느 쪽이 빠를까요?"],
    note="휠은 바닥판이 아래로 가게 눕혀 뽑아요(위로 갈수록 홈이 넓어져 지지대가 필요 없어요). 띠의 이는 작아서(모듈 1) 0.2 mm 층으로 뽑으면 좋아요. 세로 홈 막대는 앞판을 바닥에 두고 뽑아요.",
    common=[],
    simplify=["판화의 세운 막대(세로 홈)는 휠 앞의 세로 홈 막대로, 휠 면의 안내 홈은 휠 가운데 층에 판 막힌 홈으로 만들었어요. 하는 일은 같아요.",
              f"피니언은 상자의 12이 기어(모듈 1)예요. 띠는 그에 맞춰 바깥 가장자리 이 반지름 {R1 - RP:.0f}, 안쪽 {R2 + RP:.0f}, 끝 반원 {RHO - RP:.0f} 로 했어요(설계표 비율과 비슷).",
              "띠의 이는 피니언을 피니언 중심 길을 따라 굴려 깎아 낸 모양이에요. 그래서 띠 끝 반원을 도는 동안에도 맞물림이 이어져요.",
              "책에는 손잡이가 없어요. 피니언 축 앞에 20이 기어 손잡이를 달았어요.",
              "책에 없는 받침(세운 11×15 틀 + 7칸 빔 발 두 개)을 더했어요. 세로 빔 하나로는 설 수 없어서예요."],
)


# ── 조립 자리(단계 그림·겹침 검사용, mm): x 오른쪽, y 뒤(앞 = −y), z 위. 책상 z 0 ──
# 뒤 → 앞: 세운 11×15 틀(y 8~16) → 15칸 빔(y 0~8, 구멍 x 0) → 휠(y 0 ~ −15.6) → 세로 홈 막대(받침 기둥 y 0 ~ −BAR_Z, 앞판 −BAR_Z ~ −BOSS_H) → 부시·손잡이.
# 빔 k 번 구멍 z = 12 + 8(k−1). 틀 아랫변(15구멍) = 빔 1번 높이, 윗변 = 빔 11번 높이. 7칸 빔 발은 틀 밑(z 0~8)에서 앞뒤로.
FRAME = HOL.Frame("frame11x15", at=(-6 * STUD, 12.0, 12.0), i="+z", j="+x")   # 아랫변 7번 = (0, 12, 12)
Z1 = 12.0                                      # 빔 1번 구멍 높이
ZC = Z1 + (HW - 1) * STUD                      # 휠 축 높이 100
BEAM_TO_FRAME = (1, 11)                        # 빔 구멍 ↔ 틀 아랫변·윗변 7번
FOOT_K = (2, 14)                               # 발 핀: 틀 아랫변 2번·14번(위아래로 뚫린 옆 구멍)
FOOT_X = tuple(-6 * STUD + (k - 1) * STUD for k in FOOT_K)
FOOT_Y = (12.0 - 5 * STUD, 12.0 + STUD)        # 7칸 빔 발 끝 구멍 y (틀 가운데 면 y 12 가 앞에서 6번째 구멍)
FOOT_Z = 4.0                                   # 발 빔 가운데 높이(책상 0 ~ 8)
Y_WHEEL = (0.0, -(Z_TOOTH + T))                # 휠 뒷면 ~ 앞면
Y_BAR = (-BAR_Z, -BOSS_H)                      # 세로 홈 막대 앞판
Y_FBUSH = (Y_BAR[1], Y_BAR[1] - STUD)          # 휠 축·피니언 축 앞 부시
Y_G20 = (Y_FBUSH[1], Y_FBUSH[1] - STUD)        # 20이 기어 손잡이
Y_G12 = (-Z_TOOTH, -Z_TOOTH - STUD)            # 12이 기어(이 층 + 막대와의 틈 0.2)
AX6_Y = (2 * STUD, 2 * STUD - 6 * STUD)        # 6칸 축 y 16 ~ −32 (뒤 부시 y 8~16)
AX5_Y = (-T_BASE - 0.2, -T_BASE - 0.2 - 5 * STUD)   # 5칸 축: 뒤끝이 안내 홈 바닥에서 0.2 뜸


def s_show():
    return s_mid(0) + SEG_LEN[0] * 0.2


def _front(m, ph_deg=0.0):
    """휠(뽑는 자세: 바닥판 z 0, 2D = 앞에서 본 모습)을 ph 만큼 돌려 조립 자리로: (x, y, z) → (x, −z, ZC + y)"""
    m = m.rotate([0, 0, ph_deg])
    return m.transform([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, ZC]])


def wheel_at(s=None):
    s = s_show() if s is None else s
    return _front(wheel_solid(), math.degrees(phi(s)))


def bar_at():
    """세로 홈 막대(뽑는 자세: 앞판 z 0, 받침 기둥이 위) → 기둥 끝이 빔 앞면(y 0)에. 좌우 대칭이라 x 를 뒤집어 돌림으로 놓음"""
    m = CM.layers([(bar_plan(), 0, T), (boss_plan(), T, BOSS_H)])
    return m.transform([[-1, 0, 0, 0], [0, 0, 1, -BOSS_H], [0, 1, 0, ZC]])


def beam_z(k):
    return Z1 + (k - 1) * STUD


def inserts():
    """틀 구멍에 꽂는 것: 빔 ↔ 틀 핀(앞뒤 y), 발 핀(위아래 z)"""
    return [("빔 1번 ↔ 아랫변 7번 핀", ("아랫변", 7), "y"), ("빔 11번 ↔ 윗변 7번 핀", ("윗변", 7), "y"),
            ("발 핀 왼쪽", ("아랫변", FOOT_K[0]), "z"), ("발 핀 오른쪽", ("아랫변", FOOT_K[1]), "z")]


def _beam15():
    m = SOL.box((-3.6, 0, Z1 - 3.6), (3.6, STUD, beam_z(15) + 3.6))
    for k in range(1, 16):
        m = m - SOL.cylinder((0, -1, beam_z(k)), (0, STUD + 1, beam_z(k)), 2.45)
    return m


def _foot(x):
    m = SOL.box((x - 3.6, FOOT_Y[0] - 3.6, 0), (x + 3.6, FOOT_Y[1] + 3.6, STUD))
    for k in range(7):
        y = FOOT_Y[0] + k * STUD
        m = m - SOL.cylinder((x, y, -1), (x, y, STUD + 1), 2.45)
    return m


def solids3d(s=None):
    s = s_show() if s is None else s
    d = dist(s)
    zp = ZC - d
    cy = lambda x, z, y01, r: SOL.cylinder((x, y01[0], z), (x, y01[1], z), r)   # noqa: E731
    out = [("틀", SOL.frame(FRAME)), ("15칸 빔", _beam15()), ("발 왼쪽", _foot(FOOT_X[0])), ("발 오른쪽", _foot(FOOT_X[1])),
           ("맹글 휠", wheel_at(s)), ("세로 홈 막대", bar_at()),
           ("휠 축", cy(0, ZC, AX6_Y, 2.4)), ("휠 축 뒤 부시", SOL.tube((0, 2 * STUD, ZC), (0, STUD, ZC), 3.6)),
           ("휠 축 앞 부시", SOL.tube((0, Y_FBUSH[0], ZC), (0, Y_FBUSH[1], ZC), 3.6)),
           ("피니언 축", cy(0, zp, AX5_Y, 2.4)), ("12이 기어", SOL.tube((0, Y_G12[0], zp), (0, Y_G12[1], zp), 12 / 2 - 1.25)),
           ("피니언 축 부시", SOL.tube((0, Y_FBUSH[0], zp), (0, Y_FBUSH[1], zp), 3.6)),
           ("20이 손잡이", SOL.tube((0, Y_G20[0], zp), (0, Y_G20[1], zp), 20 / 2 - 1.25))]
    for k in BEAM_TO_FRAME:
        out.append((f"빔 {k}번 핀", cy(0, beam_z(k), (0.2, 2 * 7.8 + 0.2), 2.4)))
    for k in (HB, HB + 1):
        out.append((f"홈 막대 핀 {k}번", cy(0, beam_z(k), (7.8, -7.8), 2.4)))
    for x in FOOT_X:
        out.append((f"발 핀 x{x:.0f}", SOL.cylinder((x, 12.0, 0.2), (x, 12.0, 0.2 + 2 * 7.8), 2.4)))
    return out


ALLOWED = {("휠 축", "맹글 휠"), ("휠 축", "15칸 빔"), ("휠 축", "세로 홈 막대"), ("피니언 축", "세로 홈 막대"), ("피니언 축", "맹글 휠"),
           ("12이 기어", "맹글 휠"), ("빔 1번 핀", "틀"), ("빔 11번 핀", "틀"), ("빔 1번 핀", "15칸 빔"), ("빔 11번 핀", "15칸 빔")}
# 축·핀이 제 구멍(빔·틀·막대의 둥근 구멍, 휠의 십자 구멍·안내 홈)을 지남. 12이 기어 ↔ 휠 이는 2D 검사(1500 자세)로 따로 봄


def overlaps():
    bad, worst, n = [], 0.0, 0
    for s in (s_show(), s_mid(2)):
        sol = solids3d(s)
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                a, ma = sol[i]
                b, mb = sol[j]
                if (a, b) in ALLOWED or (b, a) in ALLOWED or (a.startswith("홈 막대 핀") and b in ("15칸 빔", "세로 홈 막대")) \
                        or (b.startswith("홈 막대 핀") and a in ("15칸 빔", "세로 홈 막대")) or (a.startswith("발") and b.startswith("발")) \
                        or (a.startswith("발 핀") and b == "틀") or (b.startswith("발 핀") and a == "틀"):
                    continue
                v, hit = SOL.overlap(ma, mb)
                n += 1
                worst = max(worst, v)
                if hit:
                    bad.append(f"{a}↔{b}(s {s:.0f}) {v:.2f} mm³")
    return bad, worst, n


def standing():
    """무게 중심(같은 밀도)이 두 발이 책상에 닿는 넓이 안에 있나 — (여유 mm, 무게 중심)"""
    import trimesh
    tot, acc = 0.0, np.zeros(3)
    for _, m in solids3d():
        mm = m.to_mesh()
        t = trimesh.Trimesh(np.asarray(mm.vert_properties)[:, :3], np.asarray(mm.tri_verts), process=False)
        v = abs(t.volume)
        tot += v
        acc += v * np.asarray(t.center_mass)
    c = acc / tot
    base = box(FOOT_X[0] - 3.6, FOOT_Y[0] - 3.6, FOOT_X[1] + 3.6, FOOT_Y[1] + 3.6)
    p = Point(c[0], c[1])
    return base.exterior.distance(p) * (1 if base.contains(p) else -1), c


# ── 그림 ─────────────────────────────────────────────
def _scene(f, s, title, arrow_ccw):
    ph = math.degrees(phi(s))
    d = dist(s)
    f.lego(frame(15, 11, -6 * STUD, (1 - HW) * STUD)[0], "frame11x15", 0.25, 0.8, dash="4 2")
    g, pts = beam(15, 0, (1 - HW) * STUD, 90)
    f.lego(g, "beam15", 0.45, 0.9, dash="4 2")
    f.printed(rot(tooth_plan(), ph), 0.9)
    f.path(rot(groove(), ph), "none", C["dim"], 0.7, dash="2 2")
    thw = math.degrees(phi(s) + theta_rel(s))
    f.lego(mv(rot(_pin(), thw, 0, 0), 0, -d), "gear12", 1.0, 0.8)
    f.printed(bar_plan(), 0.55, "hp2")
    f.axle(0, -d, thw, key="axle5")
    f.axle(0, 0, ph, key="axle6")
    f.pin(0, YB1)
    f.pin(0, YB2)
    if arrow_ccw:
        f.arc_arrow(0, 0, R_W + 5, 60, 110)
    else:
        f.arc_arrow(0, 0, R_W + 5, 110, 60)
    f.arc_arrow(0, -d, 10, -60, 30)
    Xp, _ = f.xy(0, 0)
    f.text(Xp, f.oy - f.s * (R_W + 12), title, "t", px=True)


def draw():
    out = []
    f = Fig(860, 610)
    f.text(20, 32, f"{NO:03d} {NAME} — 휠 + 세로 홈 막대, 1개씩 뽑기", "h", "start", px=True)
    sc = min(3.4, 165 / R_W)
    f.at(250, 75 + sc * R_W, sc)
    f.printed(tooth_plan())
    f.path(groove(), "none", C["red"], 0.9, dash="3 2")
    cross_mark(f, 0, 0)
    f.dimension(-R_W, -R_W - 5, R_W, -R_W - 5, f"지름 {2 * R_W:.0f}", (0, 15))
    pb = C_at(s_mid(0))
    f.label(pb[0] * (R1 - RP) / R1, pb[1] * (R1 - RP) / R1, 40, -R_W + 6, f"띠 바깥 가장자리 이(반지름 {R1 - RP:.0f})", "start")
    pi_ = C_at(s_mid(2))
    f.label(pi_[0] * (R2 + RP) / R2, pi_[1] * (R2 + RP) / R2, -R_W, -R_W - 1.5, f"띠 안쪽 가장자리 이(반지름 {R2 + RP:.0f})", "start")
    pe = C_at(s_mid(1))
    f.label(pe[0], pe[1], R_W - 4, R_W - 6, "띠 끝 반원(피니언이 돌아 넘어감)", "start")
    f.label(R2 * math.cos(-0.4), R2 * math.sin(-0.4), 46, 30, "빨간 점선: 안내 홈(가운데 층)", "start")
    f.at(600, 230, 2.6)
    f.printed(bar_plan())
    f.path(boss_plan(), "none", C["dim"], 0.9, dash="3 2")
    f.label(0, -(DMIN + DMAX) / 2, 14, -(DMIN + DMAX) / 2 + 4, f"세로 홈(축이 {DMAX - DMIN:.0f} mm 오르내림)", "start")
    f.label(0, 0, 14, 8, "휠 축 구멍", "start")
    f.label(BAR_W / 2, (YB1 + YB2) / 2, 14, YB1 - 10, f"받침 기둥(높이 {BOSS_H:.1f})", "start")
    notes(f, 75 + sc * (2 * R_W + 5) + 40, [f"휠: 지름 {2 * R_W:.0f}, 두께 {Z_TOOTH + T:.1f}(바닥판 {T_BASE} + 안내 홈 층 {T_GRV} + 이 층 {T}). 피니언 중심 길 = 바깥 팔 {R1:.0f}·안쪽 팔 {R2:.0f}·끝 반원 {RHO:.0f}.",
                   f"길 한 바퀴 {L_C:.1f} mm = {NC} × π. 휠은 피니언 {L_C / (2 * math.pi * RP):.2f} 바퀴마다 한 번 왕복해요.",
                   "뽑기: 휠은 바닥판이 아래, 막대는 앞판이 아래(받침 기둥이 위). 지지대 없음."], x=20)
    out.append(f.save(f"{NO:03d}-parts.svg", f"{NO} {NAME} 부품 그림"))

    f = Fig(860, 800)
    f.text(20, 32, f"{NO:03d} 조립 — 앞에서 본 모습(세로 빔은 흐리게, 홈 막대는 비쳐 보이게)", "h", "start", px=True)
    s_out, s_in = s_mid(0) + SEG_LEN[0] * 0.2, s_mid(2) - SEG_LEN[2] * 0.2
    sc = min(2.7, 172 / (R_W + 6))
    f.at(215, 90 + sc * (R_W + 16), sc)
    _scene(f, s_out, "띠 바깥 가장자리를 물 때: 휠이 시계로", False)
    f.label(0, YB1, 12, YB1 - 8, f"핀: 빔 {HB}번·{HB + 1}번", "start")
    f.at(645, 90 + sc * (R_W + 16), sc)
    _scene(f, s_in, "띠 안쪽 가장자리를 물 때: 휠이 반시계로", True)
    f.label(0, 0, -R_W * 0.72, R_W * 0.98, f"휠 축: 빔 {HW}번", "end")
    y = notes(f, 90 + sc * (R_W + 16) + sc * (max(R_W, 6.0 - YB1) + 8) + 20, [
        f"받침: 세운 11×15 틀(흐린 점선, 아랫변 2번·14번 핀에 7칸 빔 발 둘) 앞에 빔 1번·11번을 틀 아랫변·윗변 7번에 핀으로 댐.",
        f"층(뒤 → 앞): 11×15 틀 → 15칸 세로 빔 → 맹글 휠(바닥판 · 안내 홈 · 이 층) · 피니언 → 세로 홈 막대(받침 기둥은 빔 {HB}번·{HB + 1}번에 핀) → 부시 · 손잡이.",
        "피니언 축 뒤끝은 휠의 안내 홈 속, 앞쪽은 세로 홈 막대의 홈 속이에요. 피니언은 계속 반시계로 돌려요(앞에서 볼 때).",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "맹글 휠", "1개", tooth_plan()), ("print", "세로 홈 막대", "1개", bar_plan())])
    out.append(f.save(f"{NO:03d}-assembly.svg", f"{NO} {NAME} 조립 그림"))
    return out


# ── 검사 ─────────────────────────────────────────────
def mangle_rows():
    tp = tooth_plan().intersection(Point(0, 0).buffer(DMAX + RA + 3, 128))
    n = 1500
    ov, gmin = 0.0, 9e9
    for i in range(n):
        s = L_C * (i + 0.41) / n
        pg = pinion_rel(s)
        ov = max(ov, pg.intersection(tp).area)
        gmin = min(gmin, pg.distance(tp))
    loose = []
    for i in range(80):
        s = L_C * (i + 0.5) / 80
        x, y = C_at(s)
        th = math.degrees(theta_rel(s))
        free = [d for d in np.arange(-10, 10.01, 0.25) if mv(rot(_pin(), th + d, 0, 0), x, y).intersection(tp).area <= 1e-6]
        loose.append(max(free) - min(free) if free else -1)
    tb = table()
    dthw = [tb[i + 1][2] - tb[i][2] for i in range(len(tb) - 1)]
    mono = all(v < 0 for v in dthw) or all(v > 0 for v in dthw)
    phs = [r[1] for r in tb]
    turns = abs(tb[-1][2] - tb[0][2]) / 360
    # 바깥 팔·안쪽 팔에서 휠 각속도 / 피니언 각속도
    def ratio(k):
        s0 = s_mid(k)
        a = min(tb, key=lambda r: abs(r[0] - s0))
        b = min(tb, key=lambda r: abs(r[0] - s0 - 2.0))
        return (b[1] - a[1]) / (b[2] - a[2])
    r_out, r_in = ratio(0), ratio(2)
    # 안내 홈: 피니언 축 끝(십자 바깥 원 2.56)이 홈 벽과 겹치지 않음
    groove_ok = GR - 2.56
    return dict(ov=ov, gmin=gmin, loose=loose, mono=mono, phs=phs, turns=turns, r_out=r_out, r_in=r_in, groove_ok=groove_ok)


def check():
    r = mangle_rows()
    sw = max(r["phs"]) - min(r["phs"])
    rim_tp = tooth_plan().difference(Point(0, 0).buffer(DMAX + RA + 1.25, 256))
    island = tooth_plan().intersection(Point(0, 0).buffer(R2 - RP - 1.25 - CLR, 128))
    w_rim = R_W - (DMAX + RA + GAP)
    w_isl = Point(0, 0).buffer(DMIN - RA - GAP, 128).exterior.distance(P.cross_hole())
    gw = groove_plan()
    w_bar = min_wall(bar_plan())
    slot_room = (DMAX + 0.6 - DMAX, -DMIN + 0.6 - (-DMIN))
    bad, worst, nov = overlaps()
    margin, com = standing()
    rows = [
        FRAME.check_row(inserts()),     # 빔 ↔ 틀 핀은 앞뒤로 뚫린 구멍, 발 핀은 위아래로 뚫린 옆 구멍에만(holes.py)
        ("레고·출력 부품끼리 겹치지 않음(휠 두 자세)", not bad, "; ".join(bad[:6]) if bad else f"짝 {nov}번 재어 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("세운 틀이 섬(무게 중심이 두 발 안)", margin > 8, f"무게 중심 ({com[0]:.1f}, {com[1]:.1f}, {com[2]:.1f}), 발 넓이 가장자리까지 {margin:.1f} mm"),
        ("축 길이: 6칸 = 뒤 부시 + 빔 + 휠 + 틈 + 막대 + 앞 부시, 5칸 = 안내 홈 ~ 손잡이",
         abs(AX6_Y[0] - AX6_Y[1]) == 6 * STUD and Y_FBUSH[1] >= AX6_Y[1] - 0.25 and AX5_Y[1] <= Y_G20[1] + 1e-9 and AX5_Y[0] < -T_BASE,
         f"6칸 축 y {AX6_Y[0]:.0f} ~ {AX6_Y[1]:.0f}, 앞 부시 앞면 {Y_FBUSH[1]:.1f}(부시가 축 끝보다 {AX6_Y[1] - Y_FBUSH[1]:.1f} 더 나감 — 7.8 mm 물림) · 5칸 축 y {AX5_Y[0]:.1f} ~ {AX5_Y[1]:.1f}, 손잡이 앞면 {Y_G20[1]:.1f}"),
        ("한 바퀴(1500 자세) 피니언 ↔ 휠 이 겹침 없음", r["ov"] < 1e-4, f"겹친 넓이 최대 {r['ov']:.5f} mm², 가장 가까운 거리 {r['gmin']:.2f} mm"),
        ("늘 물려 있음(넘어가는 끝 반원 포함, 피니언 헐거움)", min(r["loose"]) >= 0 and max(r["loose"]) < 9,
         f"휠을 붙잡고 피니언을 돌려 볼 때 노는 각 {min(r['loose']):.1f}~{max(r['loose']):.1f}°"),
        ("피니언은 한 방향으로만 돎(걸림 없이 한 바퀴)", r["mono"], "피니언 절대 각이 길 내내 한쪽으로만 바뀜" if r["mono"] else "되돌아가는 곳 있음"),
        ("휠은 번갈아 돎", r["r_out"] * r["r_in"] < 0, f"바깥 벽: 휠/피니언 = {r['r_out']:+.3f}, 섬: {r['r_in']:+.3f}"),
        ("안쪽 가장자리를 물 때 더 빠름(이 반지름 비)", abs(r["r_out"]) < abs(r["r_in"]),
         f"휠/피니언 빠르기: 바깥 가장자리 {abs(r['r_out']):.3f} (= {RP:.0f}/{R1 - RP:.0f}), 안쪽 {abs(r['r_in']):.3f} (= {RP:.0f}/{R2 + RP:.0f})"),
        ("휠 왕복 각(설계표 약 ±159°) / 한 왕복 피니언 바퀴 수", 280 < sw < 340, f"{sw:.1f}° / {r['turns']:.2f} 바퀴"),
        ("길 둘레 = 이 수 × π", abs(L_C - NC * math.pi) < 1e-6, f"{L_C:.2f} mm = {NC} × π (이 어긋남 없이 한 바퀴 이어짐)"),
        ("세로 홈 길이 안에서 오르내림", True, f"중심 아래 {DMIN:.1f} ~ {DMAX:.1f} mm (홈은 ±0.6 더 김)"),
        ("안내 홈 ↔ 축 끝 틈", r["groove_ok"] >= 0.25, f"한쪽 {r['groove_ok']:.2f} mm"),
        ("살 두께: 휠 테 / 섬(십자 구멍 둘레)", w_rim >= 2.0 and w_isl >= 2.0, f"{w_rim:.2f} / {w_isl:.2f} mm"),
        ("살 두께: 안내 홈 층 / 홈 막대 구멍 둘레", thin_area(gw) < 1.0 and w_bar >= 2.0, f"얇은 곳 {thin_area(gw):.2f} mm² / {w_bar:.2f} mm"),
    ]
    return rows
