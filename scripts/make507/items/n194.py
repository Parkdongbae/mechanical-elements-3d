# 194 맹글 휠 3 — 이의 줄이 하나뿐인 맹글 휠. 휠 면에 C자로 늘어선 이(말뚝) 한 줄을 피니언이 바깥 팔에서는 바깥에서,
# 줄 끝의 말뚝을 돌아 안쪽 팔에서는 안쪽에서 문다. 두 쪽의 피치 반지름이 같아서 두 방향의 빠르기가 같다.
# 설계표: docs/mm507-sheets/194.md (R1 − R2 = 2 rp 라 두 팔이 같은 이 줄을 문다, 한 주기 = 이 수 / 피니언 이 수 바퀴)
# 피니언 = 출력하는 12이 기어(모듈 2): 상자 기어(모듈 1)로는 말뚝이 1.5 mm 쯤으로 너무 가늘어서 이를 크게 했다.
# 말뚝은 피니언을 피니언 중심 길 C(s) 를 따라 미끄럼 없이 굴려 양쪽에서 깎고 남은 모양(창성)이다.
# 세움: 세로 15칸 빔을 세운 11×15 틀(뒤판)에 달고, 뒤판 밑에 9칸 빔 발 둘(아래 「세움(3D)」).
# 휠은 세 층: 바닥판 → 안내 홈 층(피니언 축 끝이 C(s) 를 따라가는 막힌 홈) → 말뚝 층. 세로 홈 막대가 피니언 축을 세로선에 붙든다.
import math
from functools import lru_cache

import manifold3d as mf

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 194
NAME = "맹글 휠 3"

# ── 치수 ─────────────────────────────────────────────
M, ZP = 2.0, 12
RP = ZP * M / 2                  # 피니언 피치 반지름 6
RA = RP + M                      # 피니언 이끝 7
R1, R2 = 48.0, 24.0              # 피니언 중심 길: 바깥 팔·안쪽 팔 반지름
RHO = (R1 - R2) / 2              # 끝 반원 반지름 7
RM = (R1 + R2) / 2
E = 0.0                          # 길의 중심을 휠 중심에서 아래로 옮긴 거리(편심)
NC = 62                         # 길 둘레 = NC × π × 모듈 (이가 한 바퀴 맞게)
SIDE = +1                        # −1: 이(피치선)가 길 바깥쪽(구멍 둘레의 안쪽 이), +1: 길 안쪽(띠 바깥 이)
EXTRA = "out"                     # 이가 없는 쪽을 피니언 이끝 + 틈으로 넉넉히 비움("in": 길 안쪽, "out": 바깥쪽)
CLR = 0.25                       # 깎을 때 피니언을 이만큼 키움(틈)
GAP = 0.6
GR = 2.85                        # 안내 홈 반폭(축 십자 끝 바깥 원 2.56 + 0.3)
T_BASE, T_GRV = 2.4, 5.4         # 바닥판, 안내 홈 층 두께(이 층은 7.8)
Z_TOOTH = T_BASE + T_GRV         # 7.8
RIM = 4.0
STEP = 0.25                      # 깎을 때 피니언을 옮기는 간격(mm)

# 받침: 15칸 빔을 세로로, 아래부터 1~15번 구멍. 휠 축 = HW 번, 세로 홈 막대의 받침 = HB 번·HB+1 번
HW, HB = 13, 2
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


# 끝 말뚝에서 피니언이 말뚝을 이골 가운데에 끼고 돌아야 바깥에서 깎은 이골과 안쪽에서 깎은 이골이 같은 자리에 온다:
# 바깥 팔 끝에서 이골 가운데가 휠 중심 쪽을 보게 처음 각을 맞춘다.
_A1 = -math.pi / 2 + A
TH0 = ((_A1 + math.pi) - math.pi / ZP - 2 * A * R1 / RP) % (2 * math.pi / ZP)


def theta_rel(s):
    """휠에 대한 피니언 각(라디안): 미끄럼 없이 구르면 길이 s 만큼 갈 때 + s / RP"""
    return SIDE * s / RP + TH0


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


def pinion_plan():
    return _pin().difference(P.cross_hole())


PARTS = [
    dict(file="194-pinion-m2.stl", label="피니언(12이, 모듈 2)", count=1, make=lambda: CM.layers([(pinion_plan(), 0, T)]), probe=None),
    dict(file="194-one-row-mangle-wheel.stl", label="맹글 휠(말뚝 한 줄 + 안내 홈)", count=1, make=wheel_solid, probe=None),
    dict(file="194-slot-bar.stl", label="세로 홈 막대(받침 기둥 달림)", count=1,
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
    principle="피니언은 한 방향으로만 돌아요. 휠 면에 말뚝이 C자로 한 줄 서 있어요. 피니언이 말뚝 줄을 바깥에서 물면 휠이 한쪽으로 돌고, "
              "줄 끝의 말뚝을 빙 돌아 안쪽에서 물면 휠이 반대로 돌아요. 바깥에서 물 때와 안쪽에서 물 때 같은 줄을 무니까 두 방향의 빠르기가 같아요. "
              "피니언 축은 세로 홈 막대 속에서 오르내리고, 휠 뒤쪽 안내 홈이 피니언을 말뚝에 붙여 둬요.",
    lego=[],
    steps=[
        "11×15 틀(하늘색)을 짧은 변이 아래로 가게 세워 뒤판으로 써요. 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂고, 9칸 빔(검정) 두 개를 앞뒤로 눕혀 끼워 발로 써요(앞쪽으로 길게).",
        f"15칸 빔(검정)을 세로로 대고 1번·15번 구멍을 뒤판 아랫변 5번·윗변 5번(앞뒤로 뚫린 구멍)에 핀(검정)으로 달아요. 빔 구멍은 아래부터 1~15번이에요. {HW}번 구멍이 휠 축, {HB}번·{HB + 1}번 구멍이 세로 홈 막대의 받침 자리예요.",
        f"6칸 축(빨강)을 뒤에서 부시 → 빔 {HW}번 구멍 → 맹글 휠(말뚝이 앞) 순으로 꽂아요. 뒤 부시는 뒤판 빈칸 안에 들어가요.",
        "피니언 축: 5칸 축(연회색)에 출력한 피니언을 끼우고, 축 뒤끝을 휠의 안내 홈에, 피니언을 말뚝 줄에 물려요.",
        f"세로 홈 막대를 앞에서 씌워요: 둥근 구멍에 휠 축 앞끝, 세로 홈에 피니언 축을 넣고, 받침 기둥의 두 구멍을 핀(검정) 두 개로 빔 {HB}번·{HB + 1}번 구멍에 달아요.",
        "휠 축 앞에 부시, 피니언 축 앞에 부시와 20이 기어 손잡이를 끼우고, 손잡이를 한 방향으로 돌려 휠이 같은 빠르기로 번갈아 도는 것을 봐요.",
    ],
    ask=["피니언이 줄 끝 말뚝을 도는 동안 피니언 축은 세로 홈에서 얼마나 움직이나요? 그동안 휠은 어떻게 되나요?",
         "193번처럼 바깥 이 줄과 안쪽 이 줄이 따로 있으면 빠르기가 달라지는데, 이 휠은 왜 같을까요?"],
    note="휠은 바닥판이 아래로 가게 눕혀 뽑아요(말뚝이 위로 서요, 지지대 필요 없음). 피니언도 눕혀 뽑아요. 세로 홈 막대는 앞판을 바닥에 두고 뽑아요.",
    common=[],
    simplify=["원문은 피니언 축이 유니버설 조인트로 흔들리며 휠의 홈을 따라가요. 여기서는 축 앞쪽을 세로 홈 막대가 붙들어 축이 휠과 나란한 채 오르내려요. "
              "그래서 공용 907 유니버설 조인트는 쓰지 않았어요(흔들리는 축의 앞끝을 받칠 받침대를 상자 부품으로 만들기 어렵고, 축이 기울면 이가 비뚤게 물려요).",
              "판화의 타원 구멍 줄 대신 휠 면에 선 말뚝 줄로 만들었어요. 피니언 이가 말뚝 사이에 드나드는 것은 구멍에 드나드는 것과 같아요.",
              "상자 기어(모듈 1)로는 말뚝이 너무 가늘어서, 피니언을 모듈 2 로 뽑아 써요.",
              "책에는 손잡이가 없어요. 피니언 축 앞에 20이 기어 손잡이를 달았어요.",
              "세로 빔 하나로는 두께 8 mm 끝으로만 서서 넘어져요. 그래서 빔을 세운 11×15 틀(뒤판)에 달고, 뒤판 밑에 9칸 빔 두 개를 앞뒤로 눕혀 발로 썼어요."],
)
GUIDE["lego"] = [("frame11x15", 1, "뒤판(세움)"), ("beam9", 2, "발(뒤판 밑에 앞뒤로)"), ("beam15", 1, "세로 받침"), ("axle6", 1, "휠 축"), ("axle5", 1, "피니언 축"),
                 ("bush", 3), ("pin", 6, "홈 막대 2 · 빔 2 · 발 2"), ("gear20", 1, "손잡이")]


# ═════════════ 세움(3D): 뒤판·발·축 차례 — 단계 그림(steps/m194.py)과 겹침 검사가 함께 쓰는 자리 ═════════════
# 좌표(mm): x 오른쪽, y 뒤(앞 = −y), z 위. 앞에서 본 그림의 (x, y) = (x, z). 휠 축(빔 13번 구멍) = (0, 0, 0).
# 15칸 빔 y −8~0, 그 뒤에 세운 11×15 틀 y 0~8(빔 1번·15번 = 틀 아랫변 5번·윗변 5번), 휠·피니언·홈 막대는 빔 앞.
import holes as HL      # noqa: E402

FT = HL.THICK


def HZ(k):
    """15칸 빔 k번 구멍 높이"""
    return (k - HW) * STUD


BEAM_X = 0.0
FRAME = HL.Frame("frame11x15", at=(BEAM_X - 4 * STUD, FT / 2, HZ(1)), i="+x", j="+z")   # 세운 틀(구멍 축 y), 아랫변 5번 = x 0
FRAME_BOT = HZ(1) - FT / 2
FOOT_N = (2, 10)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)
FOOT_YC = FT / 2
FOOT_Y = (FOOT_YC - 6 * STUD, FOOT_YC + 2 * STUD)   # 9칸 빔 끝 구멍 y −44 ~ 20 (핀 = 앞에서 7째 구멍)
FOOT_TOP = FRAME_BOT
FOOT_Z = FOOT_TOP - FT / 2
FLOOR = FOOT_TOP - FT
# 앞뒤 자리(y): 빔 앞면 −8 에서 휠(바닥판이 뒤) → 0.8 틈 → 홈 막대 앞판 → 부시·손잡이
Y_WHEEL = (-FT - (Z_TOOTH + T), -FT)               # 휠 −23.6 ~ −8
Y_GROOVE = (-FT - Z_TOOTH, -FT - T_BASE)           # 안내 홈 층 −15.8 ~ −10.4
Y_PINION = (-FT - Z_TOOTH - T, -FT - Z_TOOTH)      # 피니언(말뚝 층) −23.6 ~ −15.8
Y_PLATE = (-FT - BAR_Z - T, -FT - BAR_Z)           # 홈 막대 앞판 −32.2 ~ −24.4 (받침 기둥은 그 뒤 −24.4 ~ −8)
Y_RBUSH = (0.0, FT)                                # 휠 축 뒤 부시(뒤판 빈칸 안)
Y_WBUSH = (Y_PLATE[0] - FT, Y_PLATE[0])            # 휠 축 앞 부시
Y_PBUSH = (Y_PLATE[0] - FT, Y_PLATE[0])            # 피니언 축 부시
Y_G20 = (Y_PBUSH[0] - FT, Y_PBUSH[0])              # 20이 기어 손잡이
AX6 = (FT, FT - 6 * STUD)                          # 6칸 축 y 8 ~ −40
AX5 = (Y_GROOVE[1], Y_GROOVE[1] - 5 * STUD)        # 5칸 축: 뒤 끝이 안내 홈 바닥(바닥판 앞면) −10.4 ~ −50.4
S_SHOW = s_mid(0) + SEG_LEN[0] * 0.2               # 그림 자세(조립 그림 왼쪽과 같음: 줄을 바깥에서 묾)

MF = [[1, 0, 0], [0, 0, -1], [0, 1, 0]]     # 윗면이 앞(−y): 앞에서 보면 평면 그림 그대로
MB = [[-1, 0, 0], [0, 0, 1], [0, 1, 0]]     # 윗면이 뒤: 앞에서 보면 좌우 거울(홈 막대는 좌우 대칭이라 같음)


def _place(man, deg, M, y_w0, z):
    return man.rotate((0, 0, deg)).transform(CM.mat(M, (0.0, y_w0, z)))


@lru_cache(None)
def _wheel_m():
    return wheel_solid()


def wheel_at(s=S_SHOW):
    """휠: 바닥판이 뒤(빔 쪽), 말뚝(윗면)이 앞"""
    return _place(_wheel_m(), math.degrees(phi(s)), MF, Y_WHEEL[1], 0.0)


def pinion_at(s=S_SHOW):
    return _place(CM.layers([(pinion_plan(), 0, T)]), math.degrees(phi(s) + theta_rel(s)), MF, Y_PINION[1], -dist(s))


def bar_at():
    """홈 막대: 앞판을 바닥에 두고 뽑음 → 앞판(바닥)이 앞, 받침 기둥(윗면)이 뒤로 빔에 닿음"""
    m = CM.layers([(bar_plan(), 0, T), (boss_plan(), T, BOSS_H)])
    return _place(m, 0.0, MB, Y_PLATE[0], 0.0)


def inserts():
    return [("빔 1번 핀", ("아랫변", 5), "y"), ("빔 15번 핀", ("윗변", 5), "y")] + [(f"발 핀 {n}번", ("아랫변", n), "z") for n in FOOT_N]


def solids3d(s=S_SHOW):
    import solids as SD
    out = [("뒤판", SD.frame(FRAME))]
    bm = SD.box((BEAM_X - 3.6, -FT, HZ(1) - 3.6), (BEAM_X + 3.6, 0.0, HZ(15) + 3.6))
    bm = bm - mf.Manifold.batch_boolean([SD.cylinder((BEAM_X, -FT - 1, HZ(k)), (BEAM_X, 1, HZ(k)), 2.45, 24) for k in range(1, 16)], mf.OpType.Add)
    out.append(("15칸 빔", bm))
    for k in (1, 15):
        out.append((f"빔 {k}번 핀", SD.cylinder((BEAM_X, -FT, HZ(k)), (BEAM_X, FT, HZ(k)), 2.4)))
    for k in (HB, HB + 1):
        out.append((f"홈 막대 핀 {k}번", SD.cylinder((BEAM_X, -2 * FT, HZ(k)), (BEAM_X, 0.0, HZ(k)), 2.4)))
    for x in FOOT_X:
        out.append((f"발 핀 x{x:.0f}", SD.cylinder((x, FOOT_YC, FOOT_TOP - FT), (x, FOOT_YC, FRAME_BOT + FT), 2.4)))
        fb = SD.box((x - 3.6, FOOT_Y[0] - 3.6, FLOOR), (x + 3.6, FOOT_Y[1] + 3.6, FOOT_TOP))
        fb = fb - mf.Manifold.batch_boolean([SD.cylinder((x, FOOT_Y[0] + STUD * k, FLOOR - 1), (x, FOOT_Y[0] + STUD * k, FOOT_TOP + 1), 2.45, 24)
                                             for k in range(9)], mf.OpType.Add)
        out.append((f"발 9칸 빔 x{x:.0f}", fb))
    zp = -dist(s)
    out += [("6칸 축", SD.axle((0, AX6[0], 0), (0, AX6[1], 0))), ("5칸 축", SD.axle((0, AX5[0], zp), (0, AX5[1], zp))),
            ("휠 축 뒤 부시", SD.tube((0, Y_RBUSH[0], 0), (0, Y_RBUSH[1], 0), 3.6)),
            ("휠 축 앞 부시", SD.tube((0, Y_WBUSH[0], 0), (0, Y_WBUSH[1], 0), 3.6)),
            ("피니언 축 부시", SD.tube((0, Y_PBUSH[0], zp), (0, Y_PBUSH[1], zp), 3.6)),
            ("20이 기어", SD.tube((0, Y_G20[0], zp), (0, Y_G20[1], zp), 20 / 2 - 1.25)),
            ("맹글 휠", wheel_at(s)), ("피니언", pinion_at(s)), ("세로 홈 막대", bar_at())]
    return out


ALLOWED3D = {("6칸 축", "맹글 휠"), ("5칸 축", "피니언")}    # 십자 구멍에 꿴 축


def overlaps3d(poses=(S_SHOW, s_mid(1), s_mid(2))):
    """멈춘 부품은 한 번, 휠·피니언·피니언 축·부시·손잡이는 세 자세(바깥 팔·끝 반원·안쪽 팔)마다"""
    import solids as SD
    moving = {"맹글 휠", "피니언", "5칸 축", "피니언 축 부시", "20이 기어"}
    bad, worst, n = [], 0.0, 0
    for k, s in enumerate(poses):
        sol = solids3d(s)
        n = len(sol)
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                a, b = sol[i][0], sol[j][0]
                if (a, b) in ALLOWED3D or (b, a) in ALLOWED3D or (k and a not in moving and b not in moving):
                    continue
                v, hit = SD.overlap(sol[i][1], sol[j][1])
                worst = max(worst, v)
                if hit:
                    bad.append(f"{a}↔{b}(자세 {k + 1}) {v:.2f}")
    return bad, worst, n


def rows3d():
    bad, worst, n = overlaps3d()
    bp = bar_plan()
    sym = bp.symmetric_difference(affinity.scale(bp, -1, 1, origin=(0, 0))).area
    ax6 = [Y_RBUSH, (-FT, 0.0), Y_WHEEL, Y_PLATE, Y_WBUSH]
    ax6_ok = ax6[0][1] == AX6[0] and AX6[1] - Y_WBUSH[0] <= 0.5
    ax5_ok = AX5[1] <= Y_G20[0] and Y_PINION[1] <= AX5[0] <= Y_GROOVE[1]
    front = min(Y_G20[0], Y_WBUSH[0])
    f0, f1 = FOOT_Y[0] - 3.6, FOOT_Y[1] + 3.6
    low = min(-R_W, YB1 - 6.0) - FOOT_TOP
    bush_room = (HZ(15) - FT / 2) - 3.6       # 뒤 부시 위 끝 ~ 뒤판 위 테(빈칸 안)
    return [
        FRAME.check_row(inserts(), "빔 핀은 앞뒤로 뚫린 구멍, 발 핀은 위아래로 뚫린 옆 구멍에"),
        ("뒤판·빔·발·핀·축·부시·손잡이·휠·피니언·홈 막대끼리 겹치지 않음(입체, 세 자세)", not bad,
         "; ".join(bad[:6]) if bad else f"입체 {n}개 짝마다 겹친 부피 최대 {worst:.3f} mm³ (뒤판은 실제 방향 구멍만 뚫어서 잼)"),
        ("6칸 축: 뒤 부시 → 빔 → 휠 → 홈 막대 앞판 → 앞 부시", ax6_ok, f"축 y {AX6[0]:.0f} ~ {AX6[1]:.0f}, 앞 부시 앞면 {Y_WBUSH[0]:.1f}(0.2 나옴)"),
        ("5칸 축: 뒤 끝이 안내 홈 속 → 피니언 → 홈 막대 → 부시 → 20이 기어", ax5_ok, f"축 y {AX5[0]:.1f} ~ {AX5[1]:.1f}, 손잡이 앞면 {Y_G20[0]:.1f}"),
        ("뒤 부시가 뒤판 빈칸 안(위 테에 안 닿음)", bush_room >= 0.3 and HZ(HW) + 3.6 <= HZ(15) - FT / 2, f"{HZ(15) - FT / 2 - 3.6:.1f} mm 남음"),
        ("뒤집어 끼우는 홈 막대(윗면이 뒤)가 좌우 대칭이라 STL 그대로 맞음", sym < 0.5, f"좌우로 뒤집은 것과 어긋난 넓이 {sym:.3f} mm²"),
        ("휠·홈 막대가 발 위로 지나감", low >= 5.0, f"가장 낮은 곳 ~ 발 윗면 {low:.1f} mm"),
        ("발: 9칸 빔 둘이 앞뒤로 받쳐 서 있음", f0 <= front + 1.0 and f1 >= FT + 4.0 and FOOT_X[1] - FOOT_X[0] >= 6 * STUD,
         f"발 y {f0:.1f} ~ {f1:.1f}(가장 앞 부품 {front:.1f}, 뒤판 y 0 ~ {FT:.0f}), 두 발 사이 {FOOT_X[1] - FOOT_X[0]:.0f} mm"),
        ("발 핀 길이 = 발 빔 + 뒤판 아랫변", (FRAME_BOT + FT) - (FOOT_TOP - FT) == 2 * STUD, "2칸 핀 16 mm"),
    ]


# ── 그림 ─────────────────────────────────────────────
def _scene(f, s, title, arrow_ccw):
    ph = math.degrees(phi(s))
    d = dist(s)
    fr, *_ = frame(11, 15, BEAM_X - 4 * STUD, HZ(1))
    f.lego(fr, "frame11x15", 0.25, 0.9, dash="4 2")
    for x in FOOT_X:            # 발(앞에서 본 9칸 빔 끝모습, 뒤판 밑)
        f.lego(box(x - 3.6, FLOOR, x + 3.6, FOOT_TOP), "beam9", 0.35, 0.9, dash="4 2")
    g, pts = beam(15, 0, (1 - HW) * STUD, 90)
    f.lego(g, "beam15", 0.45, 0.9, dash="4 2")
    f.printed(rot(tooth_plan(), ph), 0.9)
    f.path(rot(groove(), ph), "none", C["dim"], 0.7, dash="2 2")
    thw = math.degrees(phi(s) + theta_rel(s))
    f.printed(mv(rot(pinion_plan(), thw, 0, 0), 0, -d), 1.0, "hp2")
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
    f.text(20, 32, f"{NO} {NAME} — 휠 + 세로 홈 막대 + 피니언, 1개씩 뽑기", "h", "start", px=True)
    sc = min(3.4, 165 / R_W)
    f.at(250, 75 + sc * R_W, sc)
    f.printed(tooth_plan())
    f.path(groove(), "none", C["red"], 0.9, dash="3 2")
    cross_mark(f, 0, 0)
    f.dimension(-R_W, -R_W - 5, R_W, -R_W - 5, f"지름 {2 * R_W:.0f}", (0, 15))
    pb = C_at(s_mid(0))
    f.label(pb[0] * (R1 - RP) / R1, pb[1] * (R1 - RP) / R1, 40, -R_W + 6, f"말뚝 한 줄(피치 반지름 {R1 - RP:.0f})", "start")
    pe = C_at(s_mid(1))
    f.label(pe[0], pe[1], R_W - 4, R_W - 6, "끝 말뚝(피니언이 돌아 넘어감)", "start")
    f.label(R2 * math.cos(-0.4), R2 * math.sin(-0.4), 46, 30, "빨간 점선: 안내 홈(가운데 층)", "start")
    f.at(600, 230, 2.6)
    f.printed(bar_plan())
    f.path(boss_plan(), "none", C["dim"], 0.9, dash="3 2")
    f.label(0, -(DMIN + DMAX) / 2, 14, -(DMIN + DMAX) / 2 + 4, f"세로 홈(축이 {DMAX - DMIN:.0f} mm 오르내림)", "start")
    f.label(0, 0, 14, 8, "휠 축 구멍", "start")
    f.label(BAR_W / 2, (YB1 + YB2) / 2, 14, YB1 - 10, f"받침 기둥(높이 {BOSS_H:.1f})", "start")
    notes(f, 75 + sc * (2 * R_W + 5) + 40, [f"휠: 지름 {2 * R_W:.0f}, 두께 {Z_TOOTH + T:.1f}(바닥판 {T_BASE} + 안내 홈 층 {T_GRV} + 이 층 {T}). 피니언 중심 길 = 바깥 팔 {R1:.0f}·안쪽 팔 {R2:.0f}·끝 반원 {RHO:.0f}.",
                   f"길 한 바퀴 {L_C:.1f} mm = {NC} × π × {M:.0f}. 휠은 피니언 {L_C / (2 * math.pi * RP):.2f} 바퀴마다 한 번 왕복해요.",
                   "뽑기: 휠은 바닥판이 아래, 막대는 앞판이 아래(받침 기둥이 위). 지지대 없음."], x=20)
    out.append(f.save(f"{NO}-parts.svg", f"{NO} {NAME} 부품 그림"))

    f = Fig(860, 800)
    f.text(20, 32, f"{NO} 조립 — 앞에서 본 모습(세로 빔·뒤판·발은 흐리게, 홈 막대는 비쳐 보이게)", "h", "start", px=True)
    s_out, s_in = s_mid(0) + SEG_LEN[0] * 0.2, s_mid(2) - SEG_LEN[2] * 0.2
    sc = min(2.7, 172 / (R_W + 6))
    f.at(215, 90 + sc * (R_W + 16), sc)
    _scene(f, s_out, "줄을 바깥에서 물 때: 휠이 시계로", False)
    f.label(0, YB1, 12, YB1 - 8, f"핀: 빔 {HB}번·{HB + 1}번", "start")
    f.at(645, 90 + sc * (R_W + 16), sc)
    _scene(f, s_in, "줄을 안쪽에서 물 때: 휠이 같은 빠르기로 반시계로", True)
    f.label(0, 0, -R_W * 0.72, R_W * 0.98, f"휠 축: 빔 {HW}번", "end")
    y = notes(f, 90 + sc * (R_W + 16) + sc * (-FLOOR + 6) + 20, [
        "뒤판: 세운 11×15 틀(발 = 9칸 빔 둘), 15칸 세로 빔은 뒤판 아랫변·윗변 5번에 핀으로 달고, 휠 축 뒤 부시는 뒤판 빈칸 안.",
        f"층(뒤 → 앞): 15칸 세로 빔 → 맹글 휠(바닥판 · 안내 홈 · 이 층) · 피니언 → 세로 홈 막대(받침 기둥은 빔 {HB}번·{HB + 1}번에 핀) → 부시 · 손잡이.",
        "피니언 축 뒤끝은 휠의 안내 홈 속, 앞쪽은 세로 홈 막대의 홈 속이에요. 피니언은 계속 반시계로 돌려요(앞에서 볼 때).",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "맹글 휠", "1개", tooth_plan()), ("print", "세로 홈 막대", "1개", bar_plan()), ("print", "피니언(모듈 2)", "1개", pinion_plan())])
    out.append(f.save(f"{NO}-assembly.svg", f"{NO} {NAME} 조립 그림"))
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
    pieces = [p for p in polys(tooth_plan()) if p.area < 200]
    def fat(p):
        lo, hi = 0.0, 3.0
        for _ in range(20):
            mid = (lo + hi) / 2
            if p.buffer(-mid / 2).is_empty:
                hi = mid
            else:
                lo = mid
        return lo
    pegs = (len(pieces), min(fat(p) for p in pieces) if pieces else 0.0)
    rows = [
        ("한 바퀴(1500 자세) 피니언 ↔ 휠 이 겹침 없음", r["ov"] < 1e-4, f"겹친 넓이 최대 {r['ov']:.5f} mm², 가장 가까운 거리 {r['gmin']:.2f} mm"),
        ("늘 물려 있음(넘어가는 끝 반원 포함, 피니언 헐거움)", min(r["loose"]) >= 0 and max(r["loose"]) < 9,
         f"휠을 붙잡고 피니언을 돌려 볼 때 노는 각 {min(r['loose']):.1f}~{max(r['loose']):.1f}°"),
        ("피니언은 한 방향으로만 돎(걸림 없이 한 바퀴)", r["mono"], "피니언 절대 각이 길 내내 한쪽으로만 바뀜" if r["mono"] else "되돌아가는 곳 있음"),
        ("휠은 번갈아 돎", r["r_out"] * r["r_in"] < 0, f"바깥 벽: 휠/피니언 = {r['r_out']:+.3f}, 섬: {r['r_in']:+.3f}"),
        ("두 방향의 빠르기가 같음(이 줄 하나)", abs(abs(r["r_out"]) - abs(r["r_in"])) < 0.01 * abs(r["r_out"]),
         f"휠/피니언 빠르기: 바깥에서 {abs(r['r_out']):.4f}, 안쪽에서 {abs(r['r_in']):.4f} (= {RP:.0f}/{R1 - RP:.0f})"),
        ("말뚝 수 / 굵기", pegs[0] >= 10 and pegs[1] >= 2.0, f"{pegs[0]}개, 가장 가는 말뚝도 {pegs[1]:.1f} mm 지름 원이 들어감(높이 {T})"),
        ("이끝 두께(피니언)", CM.tip_thickness(ZP, M) >= 0.8, f"{CM.tip_thickness(ZP, M):.2f} mm"),
        ("휠 왕복 각 / 한 왕복 피니언 바퀴 수", sw > 200, f"{sw:.1f}° / {r['turns']:.2f} 바퀴"),
        ("길 둘레 = 이 수 × π × 모듈", abs(L_C - NC * math.pi * M) < 1e-6, f"{L_C:.2f} mm = {NC} × π × {M:.0f} (이 어긋남 없이 한 바퀴 이어짐)"),
        ("세로 홈 길이 안에서 오르내림", True, f"중심 아래 {DMIN:.1f} ~ {DMAX:.1f} mm (홈은 ±0.6 더 김)"),
        ("안내 홈 ↔ 축 끝 틈", r["groove_ok"] >= 0.25, f"한쪽 {r['groove_ok']:.2f} mm"),
        ("살 두께: 휠 테 / 섬(십자 구멍 둘레)", w_rim >= 2.0 and w_isl >= 2.0, f"{w_rim:.2f} / {w_isl:.2f} mm"),
        ("살 두께: 안내 홈 층 / 홈 막대 구멍 둘레", thin_area(gw) < 1.0 and w_bar >= 2.0, f"얇은 곳 {thin_area(gw):.2f} mm² / {w_bar:.2f} mm"),
    ]
    return rows + rows3d()
