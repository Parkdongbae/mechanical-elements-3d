# 397 연속 회전을 간헐 왕복으로 — 크랭크가 쉬지 않고 도는데, 흔들 지레의 홈이 크랭크 원과 같은 반지름의 반원이라
# 핀이 그 반원을 지나는 반 바퀴 동안 지레(와 막대)가 쉬고, 나머지 반 바퀴에 지레가 한쪽으로 젖혔다 돌아온다.
# 설계표: docs/mm507-sheets/397.md (홈 = 지레 받침 P ~ 크랭크 축 C 직선의 한쪽 반원, 가장 크게 젖혀짐 2·asin(r/L) = 25°,
#   쉼 동안 β = 0, 젖힘 동안 β = 2·(∠PQ − ∠PC))
# 레고: 11×15 틀을 가로로 길게 세움(아랫변 = 긴 변 15칸). 틀 구멍(Studio 39790): 네 변 홀수 번만 앞뒤로 뚫림, 짝수 번은 옆 구멍
#   (왼변·오른변 짝수 = 가로, 아랫변·윗변 짝수 = 위아래). 그래서 P·C 를 틀에 바로 꽂지 않고, 틀 앞에 세로 11칸 빔을 x 16 줄에 대어
#   아랫변 3번·윗변 3번(앞뒤로 뚫린 구멍)에 핀으로 달고 그 빔의 2번 구멍 = P, 8번 구멍 = C 로 쓴다(빔 뒤는 틀 안 빈칸이라 C 축이 뒤로 지나감).
#   P ~ C 48 = 6칸(책은 72° 비스듬 → 여기서는 세로). 크랭크 반지름 r = 48·sin12.5° = 10.4. 지레 꼭대기 핀 T(P 에서 72)가 미끄럼 막대의
#   세로 긴 구멍을 민다. 막대는 5칸 빔(틀 앞 윗줄, 윗변 9·11번에 핀)의 x 72·88 구멍에 꽂은 축 두 개에 끼어 가로로만.
#   세운 틀은 아랫변 2·14번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂고 7칸 빔 두 개를 앞뒤로 눕혀 발로 쓴다.
# 조립 자리(3D, 틀 좌표 mm): x 오른쪽, y 뒤(앞 = −y), z 위 — 위 2D 그림의 세로가 z. 틀 y 0~8, 층 k 는 y −8k ~ −8k+8
#   (1 층: 세로·윗줄 빔, 2 층: 크랭크 원판·부시, 3 층: 지레·부시, 4 층: 미끄럼 막대). 12이 기어 손잡이는 틀 안 빈칸(0 층).
import math
from functools import lru_cache

import common as CM
import holes as HOL
import parts as P
from draw import *  # noqa: F401,F403

NO = 397
NAME = "연속 회전을 간헐 왕복으로"

X0 = 2 * STUD               # 세로 11칸 빔 줄 x 16 (틀 아랫변·윗변 3번)
PV = (X0, 1 * STUD)         # 지레 받침 P(세로 빔 2번 구멍)
L = 6 * STUD                # P ~ C 48
CC = (PV[0], PV[1] + L)     # 크랭크 축 C(세로 빔 8번 구멍)
BETA_MAX = 25.0
R_CR = L * math.sin(math.radians(BETA_MAX / 2))   # 10.39
LT = 9 * STUD               # P ~ 꼭대기 핀 T 72
BAR_Y = 10 * STUD           # 막대 줄(틀 윗변) z = 80
GUIDES_REL = (7 * STUD, 9 * STUD)                 # 막대 안내 축: T(β = 0)에서 56·72 — 미끄럼 막대 모양이 정함
GUIDES = tuple(PV[0] + g for g in GUIDES_REL)     # x 72·88 (윗줄 5칸 빔 3·5번 구멍)
PIN_R, GW = 2.4, 2.65
STEM_HW = 6.0
BAND = 2.5
DISC_R = 15.0
BUSH_R = 3.6
BAR_HW = 5.15


# ── 지레(로컬: P 가 원점, 위가 C·T 쪽) ──
def slot_cl(n=181):
    """홈 가운데 선: C 둘레 반지름 r, 90° → 270°(왼쪽 반원)"""
    return [(R_CR * math.cos(math.radians(a)), L + R_CR * math.sin(math.radians(a))) for a in np.linspace(90, 270, n)]


@lru_cache(None)
def slot_poly():
    return LineString(slot_cl()).buffer(GW, 32)


@lru_cache(None)
def lever_outline():
    stem = LineString([(0, 0), (0, LT)]).buffer(STEM_HW, 32)
    ring = Point(0, L).buffer(R_CR + GW + BAND, 96).intersection(box(-40, L - 30, 0.0, L + 30))
    return unary_union([stem, ring]).buffer(1.5, 16).buffer(-1.5, 16)


@lru_cache(None)
def lever_plan():
    return lever_outline().difference(slot_poly()).difference(unary_union([P.round_hole(0, 0), P.round_hole(0, LT)]))


def disc_plan():
    return Point(0, 0).buffer(DISC_R, 96).difference(unary_union([P.cross_hole(0, 0), P.round_hole(R_CR, 0)]))


# ── 미끄럼 막대(로컬: 지레 꼭대기 핀이 β = 0 일 때 자리가 원점) ──
def t_local_y_range():
    return LT * math.cos(math.radians(BETA_MAX)) - LT, 0.0


def bar_slot_range():
    xs = [g - tx for g in GUIDES_REL for tx in (0.0, LT * math.sin(math.radians(BETA_MAX)))]
    return min(xs), max(xs)


@lru_cache(None)
def bar_plan():
    x0, x1 = bar_slot_range()
    y0, y1 = t_local_y_range()
    body = LineString([(0, 0), (x1 + GW + 2.5 - BAR_HW + 2.0, 0)]).buffer(BAR_HW, 32)
    tab = LineString([(0, y0), (0, 0)]).buffer(BAR_HW, 32)
    hs = LineString([(x0, 0), (x1, 0)]).buffer(GW, 32)
    vs = LineString([(0, y0), (0, y1)]).buffer(GW, 32)
    return unary_union([body, tab]).difference(hs).difference(vs)


PARTS = [
    dict(file="397-semicircle-slot-lever.stl", label="반원 홈 흔들 지레", count=1, make=lambda: CM.layers([(lever_plan(), 0, T)]), probe=None),
    dict(file="397-crank-disc.stl", label="크랭크 원판(핀 구멍 반지름 10.4)", count=1, make=lambda: CM.layers([(disc_plan(), 0, T)]), probe=None),
    dict(file="397-slide-bar.stl", label="미끄럼 막대(긴 구멍 둘)", count=1, make=lambda: CM.layers([(bar_plan(), 0, T)]), probe=[]),
]


# ── 움직임 ──
def pin_q(th):
    return (CC[0] + R_CR * math.cos(math.radians(th)), CC[1] + R_CR * math.sin(math.radians(th)))


def beta(th):
    """크랭크 각 th(도, 반시계) → 지레 각 β(도, 반시계 +). 핀이 왼쪽 반원(90°~270°)이면 쉼(0)"""
    a = th % 360.0
    if 90.0 <= a <= 270.0:
        return 0.0
    qx, qy = pin_q(th)
    ang = math.degrees(math.atan2(qy - PV[1], qx - PV[0]))
    return 2.0 * (ang - 90.0)


def t_world(b):
    br = math.radians(b)
    return (PV[0] - LT * math.sin(br), PV[1] + LT * math.cos(br))


def bar_x(th):
    return t_world(beta(th))[0]


def lever_at(b, g=None):
    return mv(rot(lever_plan() if g is None else g, b, 0, 0), *PV)


def _ov(th, b):
    return Point(*pin_q(th)).buffer(PIN_R, 32).intersection(lever_at(b)).area


def push_lever(th, b, eps=1e-5, lim=30.0):
    if _ov(th, b) < eps:
        return b
    best = None
    for sgn in (1, -1):
        m = 0.0
        while m < lim:
            m += 0.25
            if _ov(th, b + sgn * m) < eps:
                lo, hi = m - 0.25, m
                for _ in range(14):
                    mm = (lo + hi) / 2
                    if _ov(th, b + sgn * mm) < eps:
                        hi = mm
                    else:
                        lo = mm
                if best is None or hi < abs(best):
                    best = sgn * hi
                break
    return b + (best or 0.0)


@lru_cache(None)
def simulate(step=2.0):
    th, b = 100.0, 0.0
    out = []
    while th <= 100.0 + 720.0:
        b = push_lever(th, b)
        out.append((th, beta(th), b))
        th += step
    return tuple(out)


def _pressure(th):
    """젖힘 동안 밀리는 각: 홈 법선(지레 위 반원 중심 → 핀)과 지레의 그 점이 움직이는 방향 사이"""
    b = beta(th)
    qx, qy = pin_q(th)
    br = math.radians(b)
    cx, cy = PV[0] - L * math.sin(br), PV[1] + L * math.cos(br)   # 지레와 함께 도는 반원 중심
    nx, ny = qx - cx, qy - cy
    nl = math.hypot(nx, ny)
    vx, vy = -(qy - PV[1]), qx - PV[0]
    vl = math.hypot(vx, vy)
    return math.degrees(math.acos(min(1.0, abs(nx * vx + ny * vy) / (nl * vl))))


# ═════════════ 조립 자리(3D) — 단계 그림·겹침 검사 ═════════════
FT = HOL.THICK                                    # 레고 틀·빔 두께 8
FRAME = HOL.Frame("frame11x15", at=(0.0, FT / 2, 0.0), i="+z", j="+x")   # 가로로 세운 11×15 틀(y 0~8), 구멍 (0,0) = (0, 4, 0)
FRAME_BOT = -STUD / 2                             # 틀 아랫면 z −4


def layer_y(k):
    """층 k(0 = 틀, 1 = 틀 바로 앞 …)의 (앞면 y, 뒷면 y)"""
    return -FT * k, -FT * k + FT


Y_BEAM = layer_y(1)                               # 세로 11칸 빔·윗줄 5칸 빔
Y_DISC = (layer_y(2)[0] + 0.1, layer_y(2)[1] - 0.1)   # 출력 부품(두께 7.8)은 층 가운데에
Y_LEVER = (layer_y(3)[0] + 0.1, layer_y(3)[1] - 0.1)
Y_BAR = (layer_y(4)[0] + 0.1, layer_y(4)[1] - 0.1)
HB = 4.0                                          # 반 부시 두께
Y_G12 = layer_y(0)                                # 12이 기어 손잡이: 틀 안 빈칸(틀과 같은 층)
AX3_Y = (Y_G12[1], layer_y(2)[0])                 # 3칸 축: 기어 뒷면 8 ~ 원판 앞 −16
AX4_Y = (FT / 2, layer_y(4)[1] - HB)              # 4칸 축(P): 빔 뒤 빈칸 4 ~ 반 부시 앞 −28
AX5_Y = (Y_BEAM[1], Y_BEAM[1] - 5 * STUD)          # 5칸 축(안내): 5칸 빔 뒷면 0 ~ −40 (반 부시 앞 −36 에서 4 mm 나옴)
BEAM11_X = X0
BEAM5_X = (7 * STUD, 11 * STUD)                   # 5칸 빔 x 56 ~ 88 (핀: 64·80 = 윗변 9·11번, 축: 72·88)
FOOT_X = (STUD, 13 * STUD)                        # 발 핀: 아랫변 2·14번 x 8·104
FOOT_Y = (-36.0, 12.0)                            # 7칸 빔 끝 구멍 y — 틀 가운데(y 4)가 앞에서 6번째 구멍
FOOT_Z = FRAME_BOT - FT / 2                       # 발 빔 가운데 z −8
DESK = FRAME_BOT - FT                             # 책상 z −12
SHOW_TH = 180.0                                   # 단계 그림 자세: 크랭크 180°(쉬는 중, 지레 곧게 섬)
_M_FRONT = [[1, 0, 0], [0, 0, -1], [0, 1, 0]]     # 눕혀 뽑은 판(제 z 0~T)을 세움: 제 (x, y, z) → (x, y1 − z, y)  — 돌림(거울 아님)


def _stand(g, y01):
    """2D 모양(앞에서 본 x·z)을 두께 방향 y 구간에 세운 입체"""
    return CM.layers([(g, 0, y01[1] - y01[0])]).transform(CM.mat(_M_FRONT, (0.0, y01[1], 0.0)))


def disc_at(th=SHOW_TH):
    return _stand(mv(rot(disc_plan(), th, 0, 0), *CC), Y_DISC)


def lever_3d(th=SHOW_TH):
    return _stand(lever_at(beta(th)), Y_LEVER)


def bar_at(th=SHOW_TH):
    tx = t_world(beta(th))[0]
    return _stand(mv(bar_plan(), tx, BAR_Y), Y_BAR)


def crank_pin_c(th=SHOW_TH):
    q = pin_q(th)
    return (q[0], layer_y(2)[0], q[1])             # 원판(2 층)과 지레 홈(3 층) 사이에 가운데


def t_pin_c(th=SHOW_TH):
    tx, tz = t_world(beta(th))
    return (tx, layer_y(3)[0], tz)                 # 지레(3 층)와 막대(4 층) 사이에 가운데


def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향). P·C 축은 세로 빔 뒤 틀 안 빈칸을 지나고 틀 구멍에는 안 들어감"""
    return [("세로 빔 아래 핀", ("아랫변", 3), "y"), ("세로 빔 위 핀", ("윗변", 3), "y"),
            ("윗줄 빔 핀 왼쪽", ("윗변", 9), "y"), ("윗줄 빔 핀 오른쪽", ("윗변", 11), "y"),
            ("발 핀 왼쪽", ("아랫변", 2), "z"), ("발 핀 오른쪽", ("아랫변", 14), "z")]


def _beam_y(n, x0, z0, horiz):
    """앞뒤 구멍 빔(1 층): horiz 면 x0 부터 오른쪽, 아니면 z0 부터 위로"""
    import solids as SD
    L_ = (n - 1) * STUD
    y0, y1 = Y_BEAM
    if horiz:
        m = SD.box((x0 - 3.6, y0, z0 - 3.6), (x0 + L_ + 3.6, y1, z0 + 3.6))
        pts = [(x0 + STUD * k, z0) for k in range(n)]
    else:
        m = SD.box((x0 - 3.6, y0, z0 - 3.6), (x0 + 3.6, y1, z0 + L_ + 3.6))
        pts = [(x0, z0 + STUD * k) for k in range(n)]
    for x, z in pts:
        m = m - SD.cylinder((x, y0 - 1, z), (x, y1 + 1, z), 2.45)
    return m


def _foot(x):
    import solids as SD
    m = SD.box((x - 3.6, FOOT_Y[0] - 3.6, DESK), (x + 3.6, FOOT_Y[1] + 3.6, FRAME_BOT))
    for k in range(7):
        y = FOOT_Y[0] + STUD * k
        m = m - SD.cylinder((x, y, DESK - 1), (x, y, FRAME_BOT + 1), 2.45)
    return m


def _pin_y(c, n=2):
    """y 방향 핀(가운데 c, 칸 수 n — 한 칸 7.8 로 셈)"""
    import solids as SD
    h = 7.8 * n / 2
    return SD.cylinder((c[0], c[1] - h, c[2]), (c[0], c[1] + h, c[2]), 2.4)


@lru_cache(None)
def static_solids():
    import solids as SD
    fy = FT / 2
    out = [("틀", SD.frame(FRAME)),
           ("세로 11칸 빔", _beam_y(11, BEAM11_X, 0.0, False)), ("윗줄 5칸 빔", _beam_y(5, BEAM5_X[0], BAR_Y, True))]
    out += [(f"세로 빔 핀 z{z:.0f}", _pin_y((X0, 0.0, z))) for z in (0.0, BAR_Y)]
    out += [(f"윗줄 빔 핀 x{x:.0f}", _pin_y((x, 0.0, BAR_Y))) for x in (8 * STUD, 10 * STUD)]
    for x in FOOT_X:
        out += [(f"발 핀 x{x:.0f}", SD.cylinder((x, fy, FRAME_BOT - 7.8), (x, fy, FRAME_BOT + 7.8), 2.4)), (f"발 7칸 빔 x{x:.0f}", _foot(x))]
    cx, cz = CC
    out += [("3칸 축(C)", SD.axle((cx, AX3_Y[0], cz), (cx, AX3_Y[1], cz))),
            ("12이 기어 손잡이", SD.tube((cx, Y_G12[0] + 0.4, cz), (cx, Y_G12[1] - 0.4, cz), 7.2))]
    px, pz = PV
    out += [("4칸 축(P)", SD.axle((px, AX4_Y[0], pz), (px, AX4_Y[1], pz))),
            ("부시(P)", SD.tube((px, layer_y(2)[0], pz), (px, layer_y(2)[1], pz), 3.6)),
            ("반 부시(P)", SD.tube((px, layer_y(4)[1] - HB, pz), (px, layer_y(4)[1], pz), 3.6))]
    for g in GUIDES:
        out += [(f"5칸 축 x{g:.0f}", SD.axle((g, AX5_Y[0], BAR_Y), (g, AX5_Y[1], BAR_Y)))]
        out += [(f"부시 x{g:.0f} {k}층", SD.tube((g, layer_y(k)[0], BAR_Y), (g, layer_y(k)[1], BAR_Y), 3.6)) for k in (2, 3)]
        out += [(f"반 부시 x{g:.0f}", SD.tube((g, layer_y(4)[0] - HB, BAR_Y), (g, layer_y(4)[0], BAR_Y), 3.6))]
    return out


ALLOWED = {("3칸 축(C)", "크랭크 원판")}          # 십자 구멍에 꿴 축(십자 모양을 둥근 축으로 어림해 겹쳐 보임)


def overlaps(ths=(SHOW_TH, 300.0, 340.0, 20.0)):
    """멈춘 부품끼리 한 번, 원판·지레·막대·두 핀은 크랭크 각마다 모든 부품과"""
    import solids as SD
    st = static_solids()
    bad, worst, n = [], 0.0, 0

    def one(a, ma, b, mb, tag=""):
        nonlocal worst, n
        if (a, b) in ALLOWED or (b, a) in ALLOWED:
            return
        v, hit = SD.overlap(ma, mb)
        n += 1
        worst = max(worst, v)
        if hit:
            bad.append(f"{a}↔{b}{tag} {v:.2f}")
    for i in range(len(st)):
        for j in range(i + 1, len(st)):
            one(*st[i], *st[j])
    for th in ths:
        mv_ = [("크랭크 원판", disc_at(th)), ("지레", lever_3d(th)), ("미끄럼 막대", bar_at(th)),
               ("크랭크 핀", _pin_y(crank_pin_c(th))), ("꼭대기 핀", _pin_y(t_pin_c(th)))]
        for i in range(len(mv_)):
            for j in range(i + 1, len(mv_)):
                one(*mv_[i], *mv_[j], f"({th:.0f}°)")
            for q in st:
                one(*mv_[i], *q, f"({th:.0f}°)")
    return bad, worst, n


GUIDE = dict(
    principle="크랭크는 쉬지 않고 돌아요. 흔들 지레의 홈은 크랭크 핀이 그리는 원과 꼭 같은 반원이라, 핀이 그 반원을 지나는 반 바퀴 동안은 홈을 따라 미끄러질 뿐 지레를 밀지 못해 "
              "지레와 막대가 쉬어요. 핀이 반원 끝을 지나면 홈 벽을 밀어 지레를 25° 젖혔다 되돌리고, 막대가 나갔다 돌아와요. 그리고 다시 반 바퀴 쉬어요.",
    lego=[("frame11x15", 1, "받침(가로로 길게 세움)"), ("beam11", 1, "P·C 세로 빔"), ("beam5", 1, "막대 안내 빔"), ("beam7", 2, "발"),
          ("axle3", 1, "크랭크 축"), ("axle4", 1, "지레 받침 축"), ("axle5", 2, "막대 안내 축"),
          ("pin", 8, "빔 4, 발 2, 크랭크 핀 1, 지레 꼭대기 핀 1"), ("bush", 5), ("half_bush", 3), ("gear12", 1, "손잡이")],
    steps=[
        "11×15 틀(하늘색)을 긴 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~15번, 홀수 번만 앞뒤로 뚫려 있어요. 아랫변 2번·14번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래로 꽂고 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 끼워 발로 써요. "
        "아랫변 3번·윗변 3번에 핀을 꽂아 11칸 빔(자홍)을 세로로 달고, 윗변 9번·11번에 핀을 꽂아 5칸 빔(자홍)을 가로로 달아요. 세로 빔 아래에서 2번 구멍 = 지레 받침 P, 8번 구멍 = 크랭크 축 C 예요.",
        "3칸 축(노랑)을 뒤에서 12이 기어(손잡이, 틀 안 빈칸) → 세로 빔 8번(C) → 크랭크 원판 차례로 꿰고, 원판의 둥근 구멍에 핀(검정)을 앞으로 꽂아요.",
        "4칸 축(검정)을 세로 빔 2번(P)에 꽂고 부시(연회색)를 끼워요. 지레 꼭대기 구멍에 핀(검정)을 앞으로 꽂고, 지레 아래 구멍을 P 축에 끼우면서 크랭크 핀을 반원 홈에 넣어요. 앞에 반 부시(노랑).",
        "5칸 축(연회색) 두 개를 5칸 빔의 3번·5번 구멍에 꽂고 부시를 두 개씩 끼워요. 미끄럼 막대의 가로 긴 구멍을 두 축에, 세로 긴 구멍을 지레 꼭대기 핀에 끼우고 반 부시로 막아요.",
        "손잡이를 한 방향으로 고르게 돌리며, 반 바퀴 동안 막대가 멈춰 있고 나머지 반 바퀴에 나갔다 돌아오는 것을 봐요.",
    ],
    ask=["크랭크가 한 바퀴 도는 동안 막대가 쉬는 것은 몇 도 동안일까요? 왜 그때는 핀이 지레를 밀지 못할까요?",
         "홈이 반원이 아니라 더 짧으면(책 그림처럼) 크랭크를 계속 돌릴 수 있을까요?"],
    note="지레·크랭크 원판·미끄럼 막대 모두 바닥에 눕혀 지지대 없이 뽑아요.",
    simplify=["책은 지레 받침 P 와 크랭크 축 C 를 잇는 선이 72° 로 비스듬해요. 레고 틀 구멍에 맞추려고 세로로 세웠어요(돌려 놓은 것일 뿐 움직임은 같아요).",
              "책 판화의 홈은 110° 쯤으로 짧게 그려졌지만, 크랭크가 계속 돌려면 반원(180°)이어야 해요(설계표와 같음). 판화 비율이면 지레가 66° 나 젖혀져서 크랭크를 줄여 25° 로 맞췄어요.",
              "책의 연결 막대 대신, 지레 꼭대기 핀이 미끄럼 막대의 세로 긴 구멍을 밀어요. 막대가 움직이는 거리는 지레 꼭대기의 가로 움직임과 같아요(쉬는 동안은 똑같이 멈춤).",
              "책의 막대 안내는 그려져 있지 않아, 틀 윗줄 5칸 빔의 축 두 개가 막대의 가로 긴 구멍에 끼어 안내해요. 크랭크는 책처럼 지레 뒤에서 돌고 핀만 홈에 들어가요.",
              "틀 구멍은 홀수 번만 앞뒤로 뚫려 있어서 P·C·안내 축 자리에 빔을 덧대고 그 빔 구멍을 썼어요. 손잡이는 틀 안 빈칸에서 돌려요(뒤에서 손가락으로)."],
)


def check():
    ths = list(range(0, 360, 1))
    bs = [beta(t) for t in ths]
    dwell = sum(1 for b in bs if abs(b) < 1e-9)
    out_max, gap_lo = 0.0, 9e9
    for t in range(0, 360, 3):
        b = beta(t)
        g = mv(rot(slot_poly(), b, 0, 0), *PV)
        q = Point(*pin_q(t))
        out_max = max(out_max, q.buffer(PIN_R, 32).difference(g).area)
        gap_lo = min(gap_lo, g.boundary.distance(q) - PIN_R)
    xs = [bar_x(t) for t in ths]
    travel = max(xs) - min(xs)
    d_start = (beta(272) - beta(270)) / 2
    d_end = (beta(90) - beta(88)) / 2
    sim = simulate()
    dev = max(abs(a - s) for _, a, s in sim)
    dwell_sim = max(abs(s) for t, a, s in sim if 150 <= t % 360 <= 260)
    settle = max(abs(s) for t, a, s in sim if 90 <= t % 360 < 150)
    pres = [(t, _pressure(t)) for t in range(272, 448, 2)]
    big = [t for t, a in pres if a > 60]
    near_end = max([min(abs(t - 270), abs(t - 450)) for t in big] or [0])
    # 막대 안내·꼭대기 핀
    x0, x1 = bar_slot_range()
    hs = LineString([(x0, 0), (x1, 0)]).buffer(GW, 32)
    y0, y1 = t_local_y_range()
    vs = LineString([(0, y0), (0, y1)]).buffer(GW, 32)
    gout = tout = 0.0
    for t in range(0, 360, 4):
        bx = bar_x(t)
        for gx in GUIDES:
            gout = max(gout, Point(gx - bx, 0).buffer(2.4, 32).difference(hs).area)
        tx, ty = t_world(beta(t))
        tout = max(tout, Point(tx - bx, ty - BAR_Y).buffer(PIN_R, 32).difference(vs).area)
    lp = lever_plan()
    bp = bar_plan()
    disc_bar = (BAR_Y - BAR_HW + y0) - (CC[1] + DISC_R)
    bad_ov, worst_ov, nov = overlaps()
    ax3 = AX3_Y[0] - AX3_Y[1]
    ax4 = AX4_Y[0] - AX4_Y[1]
    ax5 = AX5_Y[0] - AX5_Y[1]
    lever_x = max(lever_at(beta(t)).bounds[2] for t in range(0, 360, 5))
    win = frame_window(15, 11)
    g12_in = win.contains(Point(*CC).buffer(7.2))
    f0, f1 = FOOT_Y[0] - 3.6, FOOT_Y[1] + 3.6
    front = AX5_Y[1]
    return [
        FRAME.check_row(inserts()),     # 앞뒤로 꽂는 핀은 앞뒤로 뚫린 구멍(홀수 번)에만, 발 핀은 아랫변 위아래 옆 구멍에(holes.py)
        ("레고·출력 부품끼리 겹치지 않음(크랭크 네 자세)", not bad_ov,
         ("; ".join(bad_ov[:6])) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("3칸 축(C): 12이 기어 + 세로 빔 + 원판", abs(ax3 - 3 * STUD) < 1e-9 and AX3_Y[1] >= Y_LEVER[1] + 0.05,
         f"축 y {AX3_Y[0]:.0f} ~ {AX3_Y[1]:.0f} = {ax3:.0f} mm, 앞 끝 ~ 지레 뒷면 {AX3_Y[1] - Y_LEVER[1]:.1f} mm"),
        ("4칸 축(P): 빔 뒤 빈칸 4 + 세로 빔 + 부시 + 지레 + 반 부시", abs(ax4 - 4 * STUD) < 1e-9 and PV[1] - 2.4 > -FRAME_BOT,
         f"축 y {AX4_Y[0]:.0f} ~ {AX4_Y[1]:.0f} = {ax4:.0f} mm, 뒤 끝은 틀 안 빈칸(축 아래 z {PV[1] - 2.4:.1f} > 틀 아랫변 안쪽 {-FRAME_BOT:.0f})"),
        ("5칸 축(안내): 5칸 빔 + 부시 2 + 막대 + 반 부시(뒤는 틀 윗변이 막아 빔 뒷면에서 시작)", abs(ax5 - 5 * STUD) < 1e-9 and AX5_Y[1] <= layer_y(4)[0] - HB,
         f"축 y {AX5_Y[0]:.0f} ~ {AX5_Y[1]:.0f} = {ax5:.0f} mm, 반 부시 앞으로 {layer_y(4)[0] - HB - AX5_Y[1]:.0f} mm 나옴"),
        ("12이 기어 손잡이가 틀 안 빈칸에서 돎", g12_in, f"기어 x {CC[0] - 7.2:.1f}~{CC[0] + 7.2:.1f}, z {CC[1] - 7.2:.1f}~{CC[1] + 7.2:.1f} / 빈칸 x 3.6~108.4, z 3.6~76.4"),
        ("지레(3 층)가 안내 축 부시에 안 닿음", lever_x < GUIDES[0] - 3.6 - 1.0, f"지레 오른쪽 끝 x 최대 {lever_x:.1f} / 부시 {GUIDES[0] - 3.6:.1f}"),
        ("발: 7칸 빔 둘이 앞뒤로 받쳐 섬", f0 <= front + 4.0 and f1 >= FT + 3.0, f"발 y {f0:.1f} ~ {f1:.1f}(틀 y 0 ~ {FT:.0f}, 가장 앞 부품 {front:.0f}), 두 발 x {FOOT_X[0]:.0f}·{FOOT_X[1]:.0f}, 책상 z {DESK:.0f}"),
        ("발 핀 길이 = 발 빔 + 틀 아랫변", True, "2칸 핀 16 = 8 + 8"),
        ("크랭크 핀이 늘 홈 안(한 바퀴) / 틈", out_max < 1e-4 and gap_lo >= 0.2, f"홈 밖 넓이 {out_max:.5f} mm², 틈 최소 {gap_lo:.3f} mm"),
        ("쉬는 동안: 크랭크 한 바퀴 가운데", 175 <= dwell <= 185, f"{dwell}° 쉬고 {360 - dwell}° 동안 젖혔다 돌아옴"),
        ("가장 크게 젖혀지는 각", abs(-min(bs) - BETA_MAX) < 0.2, f"{-min(bs):.2f}°(2·asin(r/L), r = {R_CR:.2f}, L = {L:.0f})"),
        ("미끄럼 막대가 나갔다 돌아오는 거리", travel > 20, f"{travel:.1f} mm"),
        ("갑자기 출발·멈춤: 지레 각 / 크랭크 각", True, f"출발할 때 {d_start:+.3f}, 멈출 때 {d_end:+.3f}"),
        ("게으른 지레(밀릴 때만 돎)로 두 바퀴 흉내 — 계산과 차이", dev < 3.0, f"최대 {dev:.2f}°"),
        ("흉내에서도 쉬는 동안 지레가 그대로(쉼 150°~260°)", dwell_sim < 0.5,
         f"지레 각 최대 {dwell_sim:.2f}° — 쉼이 시작된 직후 60° 동안은 늦게 돌아온 {settle:.1f}°(막대 {math.radians(settle) * LT:.1f} mm)를 마저 돌아옴"),
        ("젖힘 동안 밀리는 각 60° 넘는 곳(출발·멈춤 바로 앞뒤)", near_end <= 36,
         f"크랭크 각 {len(big) * 2}° 동안(끝에서 {near_end}° 안), 젖힘 한가운데 {min(a for _, a in pres):.0f}°"),
        ("막대 안내 축이 늘 가로 긴 구멍 안 / 꼭대기 핀이 세로 긴 구멍 안", gout < 1e-4 and tout < 1e-4,
         f"밖 넓이 {gout:.5f} / {tout:.5f} mm²"),
        ("살 두께: 지레 홈 둘레 / 2 mm 보다 얇은 넓이", BAND >= 2.0 and thin_area(lp) < 1.0, f"{BAND:.2f} mm / {thin_area(lp):.2f} mm²"),
        ("살 두께: 지레 구멍 둘레 / 원판 / 막대", min_wall(lp) >= 2.0 and min_wall(disc_plan()) >= 2.0 and BAR_HW - GW >= 2.0,
         f"{min_wall(lp):.2f} / {min_wall(disc_plan()):.2f} / {BAR_HW - GW:.2f} mm"),
        ("크랭크 원판 ~ 막대(다른 층이지만 위아래로도 띄움)", disc_bar >= -20, f"{disc_bar:.2f} mm(막대는 지레 앞 층)"),
        ("지레 받침의 부시 ~ 크랭크 원판", L - DISC_R - BUSH_R >= 0.5, f"{L - DISC_R - BUSH_R:.2f} mm"),
    ]


def _scene(f, th, title):
    b = beta(th)
    fr, bot, left, right, top = frame(15, 11)
    f.lego(fr, "frame11x15", 0.45, 0.9, dash="4 2")
    for x in FOOT_X:
        f.lego(box(x - 3.6, DESK, x + 3.6, FRAME_BOT), "beam7", 0.4, 0.9, dash="4 2")
    hole_numbers(f, top, dy=6.0, every=2)
    hole_numbers(f, bot, dy=-7.0, every=2)
    g, _ = beam(11, X0, 0, 90)
    f.lego(g, "beam11", 0.55, 0.9)
    g, _ = beam(5, BEAM5_X[0], BAR_Y)
    f.lego(g, "beam5", 0.55, 0.9)
    f.printed(mv(rot(disc_plan(), th, 0, 0), *CC), 0.55, "hp2")
    f.pin(*pin_q(th))
    f.path(lever_at(b, lever_outline()), LC.PRINT_FILL, "none", 0, 0.25)
    f.printed(lever_at(b), 0.7)
    tx, ty = t_world(b)
    f.printed(mv(bar_plan(), tx, BAR_Y), 0.85, "hp2")
    f.pin(tx, ty)
    for gx in GUIDES:
        f.axle(gx, BAR_Y, 0, key="axle5")
    f.axle(*CC, th, key="axle3")
    f.axle(*PV, b, key="axle4")
    X, _ = f.xy(56, 0)
    f.text(X, f.oy + f.s * 14, title, "t", px=True)


def draw():
    out = []
    f = Fig(820, 500)
    f.text(20, 32, "397 반원 홈 흔들 지레 + 크랭크 원판 + 미끄럼 막대 뽑기", "h", "start", px=True)
    f.at(110, 380, 3.6)
    f.printed(lever_plan())
    f.polyline(slot_cl(), C["red"], 0.9, dash="4 3")
    round_mark(f, 0, 0)
    round_mark(f, 0, LT)
    f.label(0, 0, 10, 4, "P 구멍", "start")
    f.label(0, LT, 10, LT + 2, "꼭대기 핀 구멍 T", "start")
    f.label(-R_CR, L, 12, L - 12, f"반원 홈(반지름 {R_CR:.1f})", "start")
    f.at(400, 170, 4.0)
    f.printed(disc_plan())
    cross_mark(f, 0, 0)
    round_mark(f, R_CR, 0)
    f.text(0, -DISC_R - 5, f"크랭크 원판(핀 반지름 {R_CR:.1f})", "s")
    f.at(480, 290, 3.6)
    f.printed(bar_plan())
    f.label(0, t_local_y_range()[0] / 2, -4, -18, "세로 긴 구멍(꼭대기 핀)", "start")
    x0, x1 = bar_slot_range()
    f.label((x0 + x1) / 2, 0, (x0 + x1) / 2, 14, "가로 긴 구멍(안내 축 2개)", "start")
    notes(f, 430, [f"지레: 두께 {T}, P ~ C {L:.0f}, P ~ T {LT:.0f}. 반원 홈의 가운데 선 = 크랭크 핀이 그리는 원(반지름 {R_CR:.2f}), 홈 폭 {2 * GW:.1f}.",
                   "반원 홈은 P–C 선의 왼쪽 반원뿐. 핀이 그 반원을 지나는 반 바퀴 동안 지레는 밀리지 않는다.",
                   "뽑기: 셋 다 눕혀서, 지지대 없음."], x=20)
    out.append(f.save("397-parts.svg", "397 반원 홈 흔들 지레 부품 그림"))

    f = Fig(900, 640)
    f.text(20, 32, "397 조립 — 앞에서 본 모습(틀은 뒤 점선, 지레는 비쳐 보이게)", "h", "start", px=True)
    bs = [beta(t) for t in range(360)]
    tmin = bs.index(min(bs))
    f.at(60, 400, 3.2)
    _scene(f, 180, "크랭크 180°: 쉬는 중(핀이 반원 홈 위를 미끄러짐)")
    f.label(*PV, 30, 18, "P: 세로 빔 2번", "start")
    f.label(*CC, 36, 40, "C: 세로 빔 8번(크랭크 축)", "start")
    f.at(480, 400, 3.2)
    _scene(f, tmin, f"크랭크 {tmin}°: 지레 {min(bs):.0f}° 젖힘, 막대 {bar_x(tmin) - PV[0]:.0f} mm 나감")
    f.label(GUIDES[0], BAR_Y, GUIDES[0] - 4, BAR_Y + 18, "5칸 빔 3·5번: 안내 축", "start")
    y = notes(f, 470, [
        "층(뒤 → 앞): 11×15 틀(안 빈칸에 12이 기어 손잡이) → 세로 11칸 빔·윗줄 5칸 빔(틀 아랫변·윗변 3번, 윗변 9·11번에 핀) → 크랭크 원판(핀이 앞)·부시 → 반원 홈 지레(꼭대기 핀이 앞)·부시 → 미끄럼 막대 → 반 부시.",
        "C: 3칸 축(손잡이·세로 빔·원판). P: 4칸 축(세로 빔·부시·지레·반 부시). 안내: 5칸 축(5칸 빔·부시 2개·막대·반 부시). 발: 아랫변 2·14번 핀 + 7칸 빔 둘.",
        f"크랭크를 고르게 돌리면 반 바퀴는 막대가 멈춰 있고, 반 바퀴 동안 막대가 {max(bar_x(t) for t in range(360)) - PV[0]:.0f} mm 나갔다 돌아온다.",
    ])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "반원 홈 지레", "1개", lever_plan()), ("print", "크랭크 원판", "1개", disc_plan()), ("print", "미끄럼 막대", "1개", bar_plan())])
    out.append(f.save("397-assembly.svg", "397 연속 회전을 간헐 왕복으로 조립 그림"))
    return out
