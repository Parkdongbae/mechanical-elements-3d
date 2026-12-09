# 307 세 다리 탈진기 변형 — 원문: 306 을 고친 것으로 긴 멈춤 이 D·E 가 있고, A·B 는 팔레트다.
# 306 과 다른 점: 바퀴가 두 층이다. 앞층의 긴 다리 셋(끝에 앞으로 솟은 멈춤 갈고리)이 판 양쪽에 붙은 멈춤 이 D(왼쪽)·E(오른쪽)에 걸려 바퀴를 세우고,
# 뒤층의 작은 충격 이 셋이 판 구멍 위·아래 가장자리의 팔레트 A·B 를 밀어 진자에 힘을 준다. 멈추는 일(D·E)과 힘 주는 일(A·B)이 나뉜다.
# D·E 의 닿는 면은 매단 곳 C 를 중심으로 한 원호라서 걸린 동안 바퀴가 꼼짝하지 않는다(306 은 곧은 턱이라 되튐이 있음).
# 설계표: docs/mm507-sheets/307.md (C–O 1.85, 긴 다리 끝 0.996, 충격 이 끝 0.25, 진자 ±7.5°) 를 72/1.85 = 38.9 배로 줄여 옮김.
# 받침: 11×15 틀을 세움(306 과 같은 받침). 틀 구멍(Studio 자료 39790)은 네 변 홀수 번만 틀 면에 수직(세운 틀에서는 앞뒤)이라
#   전의 윗변 6번(C 축)·왼변·오른변 6번(가로 빔 핀)·윗변 2번(고무줄 핀)을 쓸 수 없다. 그래서 T 빔 가로대를 윗변 5번·7번에 핀으로 달고
#   매단 곳 C = T 빔 기둥 가운데 구멍(윗변 6번 8 mm 아래), 바퀴 축 O = 왼변·오른변 5번에 건 11칸 빔의 6번(C 아래 72 그대로).
#   고무줄 핀은 윗변 3번, 발은 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂고 7칸 빔 두 개를 앞뒤로 눕혀 단다.
# 층(뒤 → 앞): 틀(도르래는 틀 안) → T 빔·가로 빔 → 판·충격 이·A·B → 긴 다리·D·E·판 위 귀 → 7칸 빔(판을 매닮) → 추.
# 바퀴는 긴 다리 층을 바닥에 두고 뽑으므로(지지대 없음), 끼울 때 긴 다리 층이 앞으로 오게 뒤집힌다 — 그래서 STL 은 앞에서 본 모양을 좌우로 뒤집어 만든다.
# 계산: 진자 각은 ψ(t) = 7.5°·sin(πt), 바퀴 각은 매 순간 「두 층 어디든 판에 닿을 때까지 시계 방향으로 돈 각」을 다각형 겹침으로 구한다.
import math
from functools import lru_cache

import shapely

import common as CM
import holes as HOL
import parts as P
from draw import *  # noqa: F401,F403

NO = 307
NAME = "세 다리 탈진기 변형"

K = 9 * STUD / 1.85          # 설계표 → mm 배율 38.9
CO = 9 * STUD                # C ~ O 72
CXY = (40.0, 104.0)          # 매단 곳 C = T 빔 기둥 가운데 구멍
OXY = (40.0, 32.0)           # 바퀴 축 O = 11칸 빔 6번(왼변·오른변 5번 줄)
TB_XY = (40.0, 112.0)        # T 빔 가로대 가운데(가로대 구멍 x 32·40·48 = 윗변 5·6·7번 앞)
BAND_PIN = (16.0, 112.0)     # 고무줄 핀 = 윗변 3번(앞뒤 구멍)
RHO = 0.996243 * K           # 긴 다리 갈고리 끝 반지름 38.8
EPS = math.degrees(math.atan2(0.30, 0.95))
RI = 0.25 * K                # 충격 이 끝 반지름 9.7
IHUB = 5.0                   # 충격 이 허브(십자 구멍 둘레 살 2.5)
DISC = 11.0                  # 긴 다리 층 허브 원판(충격 이를 모두 덮어 지지대 없이 뽑힘)
SR = 0.285 * K + 0.6         # 판 구멍(스타디움) 반지름
SH = 0.30 * K                # 스타디움 가운데 선분 반길이
YB = 0.92 * RI               # A 아래 끝(B 위 끝) 높이 — 충격 이 끝 길과 겹치는 폭 RI − YB
AX = -0.095 * K + 0.5        # A 충격 면 x(왼면) — C 둘레로 흔들려 A 가 B 보다 늦게 놓으므로 0.5 오른쪽으로
BX = 0.105 * K               # B 충격 면 x(오른면)
PW = 0.06 * K                # A·B 폭
R0 = math.hypot(RHO, CO)     # D·E 닿는 원호 반지름(C 중심)
DW = 0.07 * K                # D·E 두께(반지름 방향)
REL = 1.5                    # D·E 끝이 갈고리를 지나 놓는 진자 각
DSPAN = 9.5                  # D·E 길이(C 에서 본 각)
BAND = (52.0, 15.0)          # 판 띠 반폭·반높이
EAR_HOLES = (48.0, 56.0)     # 판 위 귀: 7칸 빔 4·3번을 거는 핀 구멍(O 에서 위로)
EAR_FRONT = 43.0             # 귀의 앞층(긴 다리 층)은 이 높이 위만(긴 다리 끝 38.8 과 띄움)
AMP = 7.5


def pol(r, deg, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(math.radians(deg)), c[1] + r * math.sin(math.radians(deg)))


def _ang(x, y):
    return math.degrees(math.atan2(y, x))


# ═════════════ 바퀴(두 층) ═════════════
def leg_local():
    """긴 다리(팔이 +x, 앞 = 시계 = −y). 끝 갈고리는 앞으로 솟고 갈고리 끝만 반지름 RHO"""
    tx, ty = 0.95 * K, -0.30 * K
    return [(2.5, -2.4), (tx - 6.0, -2.0), (tx - 1.6, ty + 2.6), (tx, ty), (tx + 0.7, ty + 3.2), (tx - 0.4, 2.1), (2.5, 2.4)]


def tooth_local():
    """충격 이(끝이 +x, 앞 = −y). 앞 가장자리는 뒤로 물러나 끝만 닿음"""
    return [(3.0, -2.6), (6.2, -0.4), (RI, 0.0), (RI - 2.2, 3.2), (3.0, 3.6)]


@lru_cache(None)
def legs_outline():
    g = [rot(Polygon(leg_local()), EPS - 120.0 * k, 0, 0) for k in range(3)]
    return unary_union(g + [Point(0, 0).buffer(DISC, 96)]).buffer(0.6, 16).buffer(-0.6, 16)


@lru_cache(None)
def teeth_outline():
    g = [rot(Polygon(tooth_local()), 120.0 - 120.0 * k, 0, 0) for k in range(3)]
    return unary_union(g + [Point(0, 0).buffer(IHUB, 64)]).buffer(0.4, 16).buffer(-0.4, 16)


def hook_tips():
    return [pol(RHO, -120.0 * k) for k in range(3)]


def tooth_tips():
    return [pol(RI, 120.0 - 120.0 * k) for k in range(3)]


def legs_plan():
    return legs_outline().difference(P.cross_hole())


def teeth_plan():
    return teeth_outline().difference(P.cross_hole())


def _flip(g):
    return affinity.scale(g, -1.0, 1.0, origin=(0, 0))


def _wheel_make():
    """뽑는 자세: 긴 다리 층(허브 원판)이 바닥. 끼울 때는 뒤집혀 긴 다리 층이 앞으로 오므로 앞에서 본 모양을 좌우로 뒤집어 둔다"""
    return CM.layers([(_flip(legs_plan()), 0, T), (_flip(teeth_plan()), T, 2 * T)])


# ═════════════ 판(진자, 두 층) ═════════════
def _sector(c, r0, r1, a0, a1, n=24):
    return Polygon([pol(r1, a0 + (a1 - a0) * i / n, c) for i in range(n + 1)] + [pol(r0, a1 - (a1 - a0) * i / n, c) for i in range(n + 1)])


@lru_cache(None)
def stops():
    """(D, E, D 닿는 원호, E 닿는 원호) — O 원점, 쉼. E 는 안쪽 원호(위를 봄), D 는 바깥 원호(아래를 봄)"""
    c = (0.0, CO)
    be, bd = _ang(RHO, -CO), _ang(-RHO, -CO)
    E = _sector(c, R0, R0 + DW, be - REL, be - REL + DSPAN)
    # D 의 오른끝 면은 C 쪽으로 기울면 놓인 갈고리 끝 위를 덮어 천천히 풀리므로, 위로 갈수록 왼쪽으로 물러나게 깎는다
    a1 = bd + REL
    cx_, cy_ = pol(R0, a1, c)
    ux, uy = -0.5 / math.hypot(0.5, 1.0), 1.0 / math.hypot(0.5, 1.0)
    tq = 0.0
    while math.hypot(cx_ + tq * ux - c[0], cy_ + tq * uy - c[1]) > R0 - DW:
        tq += 0.01
    q = (cx_ + tq * ux, cy_ + tq * uy)
    aq = _ang(q[0] - c[0], q[1] - c[1])
    rq = R0 - DW
    D = Polygon([pol(R0, a1 - DSPAN + DSPAN * i / 24, c) for i in range(25)] + [q] +
                [pol(rq, aq + (a1 - DSPAN - aq) * i / 24, c) for i in range(1, 25)]).buffer(0)
    le = LineString([pol(R0, be - REL + DSPAN * i / 24, c) for i in range(25)])
    ld = LineString([pol(R0, bd + REL - DSPAN + DSPAN * i / 24, c) for i in range(25)])
    return D, E, ld, le


@lru_cache(None)
def pallets():
    """(A, B, A 충격 면, B 충격 면) — O 원점, 쉼"""
    A = box(AX, YB, AX + PW, SR + 3.0)
    B = box(BX - PW, -SR - 3.0, BX, -YB)
    return A, B, LineString([(AX, SR), (AX, YB)]), LineString([(BX, -SR), (BX, -YB)])


@lru_cache(None)
def plate_back():
    """뒤층: 띠 + 위 귀 − 구멍 + A·B"""
    A, B, *_ = pallets()
    band = box(-BAND[0], -BAND[1], BAND[0], BAND[1]).buffer(-4, 16).buffer(4, 16)
    ear = unary_union([box(-6.5, BAND[1] - 4, 6.5, EAR_HOLES[1]), Point(0, EAR_HOLES[1]).buffer(6.5, 48)])
    hole = LineString([(-SH, 0), (SH, 0)]).buffer(SR, 64)
    body = unary_union([band, ear]).buffer(2.0, 16).buffer(-2.0, 16).difference(hole)
    return unary_union([body, A.intersection(hole.buffer(3)), B.intersection(hole.buffer(3))])


@lru_cache(None)
def plate_front():
    """앞층: 멈춤 이 D·E + 귀 윗부분(긴 다리 끝보다 높은 곳만)"""
    D, E, *_ = stops()
    ear = unary_union([box(-6.5, EAR_FRONT, 6.5, EAR_HOLES[1]), Point(0, EAR_HOLES[1]).buffer(6.5, 48)])
    return unary_union([D, E, ear])


def _holes():
    return unary_union([P.round_hole(0, y) for y in EAR_HOLES])


def plate_back_plan():
    return plate_back().difference(_holes())


def plate_front_plan():
    return plate_front().difference(_holes())


def _plate_make():
    return CM.layers([(plate_back_plan(), 0, T), (plate_front_plan(), T, 2 * T)])


def psi_of(t):
    return AMP * math.sin(math.pi * t)


# ═════════════ 움직임 계산 ═════════════
def to_wheel(g, psi, phi):
    c, s = math.cos(math.radians(psi - phi)), math.sin(math.radians(psi - phi))
    gx, gy = 0.0, -CO
    cps, sps = math.cos(math.radians(psi)), math.sin(math.radians(psi))
    tx, ty = cps * gx - sps * gy - gx, sps * gx + cps * gy - gy
    cp, sp = math.cos(math.radians(-phi)), math.sin(math.radians(-phi))
    xo, yo = cp * tx - sp * ty, sp * tx + cp * ty
    return affinity.affine_transform(g, [c, -s, s, c, xo, yo])


def plate_world(psi, g):
    return rot(g, psi, 0, CO)


def _overlap_fn():
    lw = Polygon(legs_outline().exterior)
    tw = Polygon(teeth_outline().exterior)
    shapely.prepare(lw)
    shapely.prepare(tw)
    back = plate_back().intersection(Point(0, 0).buffer(RI + 6, 96))
    D, E, *_ = stops()
    front = unary_union([D, E])

    def ov(phi, psi):
        return shapely.intersects(tw, to_wheel(back, psi, phi)) or shapely.intersects(lw, to_wheel(front, psi, phi))
    return ov


def run_escapement(overlap, sgn, phi0, t1, dt, max_adv, back_max=12.0, scan=0.25):
    """진자 각 ψ(t) 를 시간표로 주고, 바퀴는 늘 sgn 쪽으로 돌려 한다고 보고 매 순간
    겹치면(판이 밀면) 뒤로 물러나고, 아니면 판에 닿을 때까지 앞으로 돈다. [(t, ψ, φ)], 걸림, 헛돎"""
    phi, t, log, jam, run = phi0, 0.0, [], False, False
    while t <= t1 + 1e-9:
        psi = psi_of(t)
        if overlap(phi, psi):
            lo, hi, b = 0.0, None, 0.0
            while b < back_max:
                b += 0.05
                if not overlap(phi - sgn * b, psi):
                    hi = b
                    break
                lo = b
            if hi is None:
                jam, hi = True, 0.0
            else:
                for _ in range(12):
                    m = (lo + hi) / 2
                    if overlap(phi - sgn * m, psi):
                        lo = m
                    else:
                        hi = m
            phi -= sgn * hi
        else:
            lo, hi, d = 0.0, None, 0.0
            while d < max_adv:
                d = min(d + scan, max_adv)
                if overlap(phi + sgn * d, psi):
                    hi = d
                    break
                lo = d
            if hi is None:
                run, adv = True, max_adv
            else:
                for _ in range(12):
                    m = (lo + hi) / 2
                    if overlap(phi + sgn * m, psi):
                        hi = m
                    else:
                        lo = m
                adv = lo
            phi += sgn * adv
        log.append((round(t, 6), psi, phi))
        t += dt
    return log, jam, run


@lru_cache(None)
def simulate():
    """t 0~4.6. [(t, ψ, φ, 닿은 곳 'E'|'D'|'A'|'B', 닿은 점(바퀴 좌표), 끝까지 거리)], 걸림, 헛돎"""
    ov = _overlap_fn()
    phi0 = 0.0
    while ov(phi0, psi_of(0.0)):
        phi0 += 0.5
    log, jam, run = run_escapement(ov, -1, phi0, 4.6, 0.004, 120.0)
    from shapely.ops import nearest_points
    lw, tw = legs_outline(), teeth_outline()
    D, E, *_ = stops()
    A, B, *_ = pallets()
    rows = []
    for t, psi, phi in log:
        who, cp, tipd = "", None, None
        for nm, part, wpart, tips in (("E", E, lw, hook_tips()), ("D", D, lw, hook_tips()), ("A", A, tw, tooth_tips()), ("B", B, tw, tooth_tips())):
            pw = to_wheel(part, psi, phi)
            if pw.distance(wpart) < 0.02:
                who = nm
                cp = nearest_points(wpart, pw)[0]
                tipd = min(cp.distance(Point(*q)) for q in tips)
                break
        rows.append((t, psi, phi, who, cp, tipd))
    return tuple(rows), jam, run


def events():
    rows, _, _ = simulate()
    sec = [r for r in rows if 2.0 - 1e-9 <= r[0] <= 4.0 + 1e-9]
    drops = []
    for i in range(1, len(sec)):
        d = sec[i - 1][2] - sec[i][2]
        if d > 2.0:
            if drops and drops[-1]["t"] >= sec[i - 1][0] - 1e-9 and drops[-1]["who"] == sec[i - 1][3] == drops[-1]["frm"]:
                drops[-1].update(t=sec[i][0], drop=drops[-1]["drop"] + d, phi=sec[i][2], who=sec[i][3])
                continue
            drops.append(dict(t=sec[i][0], psi=sec[i][1], drop=d, phi=sec[i][2], who=sec[i][3], frm=sec[i - 1][3]))
    holds = []
    cur = None
    for r in sec:
        if r[3] in ("D", "E"):
            if cur is None or cur["who"] != r[3]:
                cur = dict(who=r[3], phis=[], psis=[])
                holds.append(cur)
            cur["phis"].append(r[2])
            cur["psis"].append(r[1])
        elif r[3]:
            cur = None
    back = sum(max(0.0, sec[i][2] - sec[i - 1][2]) for i in range(1, len(sec)))
    return drops, holds, back


# ═════════════ 레고·조립 ═════════════
PARTS = [
    dict(file=f"{NO}-two-layer-wheel.stl", label="두 층 바퀴(긴 다리 셋 + 충격 이 셋)", count=1, make=_wheel_make, probe=None),
    dict(file=f"{NO}-plate.stl", label="판(팔레트 A·B + 멈춤 이 D·E, 두 층)", count=1, make=_plate_make,
         probe=[(0, EAR_HOLES[0]), (0, EAR_HOLES[1])]),
]

GUIDE = dict(
    principle=("바퀴가 두 층이에요. 앞층의 긴 다리 끝 갈고리가 판 양쪽의 멈춤 이 D·E 에 걸려 바퀴를 세우고, 뒤층의 작은 충격 이가 판 구멍의 팔레트 A·B 를 밀어 진자에 힘을 줘요. "
               "진자가 오른쪽으로 가면 E 가 갈고리를 놓고, 풀린 바퀴의 충격 이가 A 를 오른쪽으로 밀다가 빠지면 다음 다리가 D 에 걸려요. 왼쪽으로 가면 D 가 놓고 B 를 밀어요. "
               "D·E 의 닿는 면이 매단 곳을 중심으로 한 원호라 걸려 있는 동안 바퀴는 꼼짝하지 않아요. 진자가 한 번 오갈 때 바퀴는 다리 하나(120°)씩 나아가요."),
    lego=[("frame11x15", 1, "세운 받침"), ("tbeam_dark", 1, "매단 곳 C 를 다는 T 빔"), ("beam11", 1, "바퀴 축 가로 빔"),
          ("beam7", 3, "판을 매다는 빔 1·발 2"), ("axle5", 2, "매단 곳 C 축·바퀴 축"), ("bush", 4),
          ("pin", 8, "T 빔 2·가로 빔 2·추 걸이 1·고무줄 걸이 1·발 2"), ("pin3", 2, "판 귀"), ("band_yellow", 1, "바퀴를 돌리는 힘")],
    buy=[("50 g 고리 추", "1개(진자 추)"), ("끈", "30 cm")],
    steps=[
        "11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번, 왼변·오른변은 아래부터 1~15번이에요(홀수 번은 앞뒤로, 짝수 번은 옆으로 뚫린 구멍). 아랫변 2번·10번에 핀(검정)을 아래로 꽂아 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 발로 달아요.",
        "T 빔(검정)을 기둥이 아래로 가게 틀 앞에 대고 가로대 양 끝을 윗변 5번·7번에 핀으로 꽂아요. 11칸 빔(자홍)을 틀 앞에 가로로 대고 1번·11번 구멍을 왼변·오른변 5번에 핀으로 꽂아요(빔 6번이 바퀴 축 O).",
        "판을 앞층(D·E 가 솟은 쪽)이 앞을 보게 가로 빔 앞에 대요. 5칸 축(연회색)을 뒤에서 부시(연회색) → 901 큰 도르래(틀 안 빈칸) → 가로 빔 6번 → 판 구멍 → 바퀴 차례로 꽂아요. 바퀴는 긴 다리 층이 앞, 충격 이 층이 판 구멍 안에 오고, 갈고리가 시계 방향으로 앞서게(앞에서 볼 때) 끼워요.",
        "다른 5칸 축을 T 빔 기둥 가운데 구멍에 뒤에서 꽂고, 앞으로 나온 축에 부시 2개 → 7칸 빔(하늘색) 1번 구멍 → 부시 차례로 끼워요. 7칸 빔 4번·3번 구멍과 판 위 귀의 두 구멍을 3칸 핀(파랑)으로 꿰어 판을 매달아요.",
        "7칸 빔 7번 구멍에 핀(검정)을 앞으로 꽂고 50 g 추를 걸어요.",
        "끈을 도르래에 묶어 앞에서 볼 때 반시계로 3바퀴 감고(끈이 도르래 왼쪽에서 위로 나가게), 끝을 노랑 고무줄에 묶어 틀 윗변 3번 구멍에 앞에서 꽂아 뒤로 나온 핀에 걸어요. 판을 흔들어 D·E 가 바퀴를 세우고 A·B 가 밀리는 것을 봐요.",
    ],
    ask=["바퀴가 D 나 E 에 걸려 있을 때 판을 천천히 밀어 보세요. 306 처럼 바퀴가 뒤로 밀리나요?",
         "멈추는 일(D·E)과 힘을 주는 일(A·B)을 나누면 좋은 점이 무엇일까요?"],
    note="바퀴는 긴 다리 층을 바닥에 두면 충격 이 층이 허브 원판 위에 서서 지지대가 필요 없어요(끼울 때는 뒤집어 긴 다리 층이 앞으로). 판도 뒤층을 바닥에 두면 D·E 와 귀가 그 위에 서요. 판은 가로 약 104 mm 예요.",
    common=["901"],
    simplify=["판화의 판은 아래가 크게 부푼 병 모양이에요. 판을 7칸 빔과 추로 매달기 때문에, 구멍·A·B·D·E 를 담는 가로 띠 모양으로 줄였어요.",
              "판화의 D·E 는 평평한 작은 판이에요. 설계표대로 닿는 면을 매단 곳 C 중심 원호로 깎아 걸린 동안 바퀴가 꼼짝하지 않게 했어요.",
              "충격 이가 A·B 를 미는 높이 폭은 이 끝 길과 겹치는 폭만큼이라 아주 좁아요(설계표 비율대로면 0.6 mm). 레고 헐거움을 생각해 A·B 를 조금 낮춰 0.8 mm 겹치게 했어요.",
              "긴 다리와 충격 이를 굵게 해(끝 2 mm 안쪽 2 mm 넘게) 부러지지 않게 했어요. 닿는 곳은 여전히 끝뿐이에요.",
              "책의 태엽통 대신 도르래에 감은 끈을 고무줄이 당겨 바퀴를 돌려요.",
              "틀 윗변 6번은 옆으로 뚫린 구멍이라 축을 앞뒤로 꽂을 수 없어요. 그래서 윗변 5번·7번에 단 T 빔의 기둥 구멍에 진자를 매달았어요."],
)


# ═════════════ 조립 자리(입체·단계 그림용) ═════════════
# 틀 좌표 mm: x 오른쪽(= 위 그림 x), y 뒤(앞 = −y), z 위(= 위 그림 y). 세운 틀 [y 0, 8], 구멍 (0, 0) = 왼쪽 아래 모서리.
# 층(뒤 → 앞): 바퀴 축 뒤 부시 [8, 16] → 틀·도르래 [0, 8] → T 빔·가로 빔 [−8, 0] → 판 뒤층·충격 이 [−15.8, −8]
#   → 판 앞층·긴 다리 [−23.6, −15.8] (C 축은 부시 2개 [−24, −8]) → 7칸 빔 [−32, −24] → C 축 앞 부시 [−40, −32]
FRAME = HOL.Frame("frame11x15", at=(0.0, 4.0, 0.0), i="+x", j="+z")   # 세운 11×15 틀(구멍 축 y), 윗변 5번 = (32, 4, 112)
Y_BB = (8.0, 16.0)                  # 바퀴 축 뒤 부시
Y_PUL = (0.1, 7.9)                  # 901 큰 도르래(틀 안 빈칸)
Y_BM = (-8.0, 0.0)                  # T 빔·11칸 빔 층
Y_PR = (-8.0, -8.0 - 2 * T)         # 바퀴·판(출력, 두 층 15.6)
Y_BC = (-8.0, -24.0)                # C 축 가운데 부시 2개(T 빔과 7칸 빔 사이)
Y_B7 = (-24.0, -32.0)               # 7칸 빔(판을 매닮)
Y_BF = (-32.0, -40.0)               # C 축 앞 부시
AXW_Y = (16.0, -24.0)               # 바퀴 축(5칸): 뒤 부시 ~ 바퀴 앞면(0.4 나옴)
AXC_Y = (0.0, -40.0)                # C 축(5칸): T 빔 뒷면 ~ 앞 부시 앞면
KNOT_Z = 90.0                       # 끈과 고무줄 매듭 높이
FOOT_N = (2, 10)                    # 발 핀: 아랫변 2번·10번(위아래로 뚫린 옆 구멍)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)
FOOT_YC = 4.0
FOOT_Y = (FOOT_YC - 5 * STUD, FOOT_YC + STUD)     # 7칸 빔 끝 구멍 y −36 ~ 12 (핀이 앞에서 6번째 구멍)
FOOT_Z = -4.0 - 4.0                 # 발 빔 가운데 z −8 (틀 아랫면 −4 바로 밑)
DESK = -12.0                        # 책상 = 발 빔 아랫면


def show_pose():
    """그림·겹침 검사 자세: 진자가 가운데(ψ 0)를 지날 때(두 번째 주기 시작) — (ψ, φ)"""
    rows, _, _ = simulate()
    r = min(rows, key=lambda q: abs(q[0] - 2.0))
    return r[1], r[2]


def _front(m, cx, cz, y_back):
    """평면 모양(제 x, y, 두께 z 0~)을 앞에서 보이게 세움: 제 (u, v, w) → (cx + u, y_back − w, cz + v) (돌림, 거울 아님)"""
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (cx, y_back, cz)))


def wheel_at(phi):
    """끼운 자세: 충격 이 층이 뒤, 긴 다리 층이 앞(뽑은 STL 을 뒤집은 것)"""
    return _front(CM.layers([(rot(teeth_plan(), phi, 0, 0), 0, T), (rot(legs_plan(), phi, 0, 0), T, 2 * T)]), OXY[0], OXY[1], Y_PR[0])


def plate_at(psi):
    return _front(CM.layers([(plate_world(psi, plate_back_plan()), 0, T), (plate_world(psi, plate_front_plan()), T, 2 * T)]),
                  OXY[0], OXY[1], Y_PR[0])


def weight_pin_xz(psi):
    """7칸 빔 7번 구멍(추 걸이 핀) 자리"""
    return pol(6 * STUD, -90 + psi, CXY)


def pulley_at(phi):
    c, s_ = math.cos(math.radians(phi)), math.sin(math.radians(phi))
    return _front(CM.pulley("big").transform(CM.mat([[c, -s_, 0], [s_, c, 0], [0, 0, 1]])), OXY[0], OXY[1], Y_PUL[1])


def ear_xz(psi):
    """판 위 귀 두 핀 자리(틀 좌표 x, z)"""
    out = []
    for y in EAR_HOLES:
        q = rot(Point(0, y), psi, 0, CO)
        out.append((q.x + OXY[0], q.y + OXY[1]))
    return out


def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향)"""
    return [("T 빔 핀 왼쪽", ("윗변", 5), "y"), ("T 빔 핀 오른쪽", ("윗변", 7), "y"),
            ("가로 빔 1번 핀", ("왼변", 5), "y"), ("가로 빔 11번 핀", ("오른변", 5), "y"), ("고무줄 핀", ("윗변", 3), "y"),
            ("발 핀 왼쪽", ("아랫변", FOOT_N[0]), "z"), ("발 핀 오른쪽", ("아랫변", FOOT_N[1]), "z")]


def _beam_solid(p0, p1, hole):
    """곧은 빔(끝 구멍 p0·p1, 두 점은 한 축으로만 다름), 구멍 축 hole('y'|'z')"""
    import solids as SD
    p0, p1 = [float(v) for v in p0], [float(v) for v in p1]
    k = [i for i in range(3) if abs(p0[i] - p1[i]) > 1e-9][0]
    h = "xyz".index(hole)
    lo, hi = list(p0), list(p0)
    for i in range(3):
        if i == k:
            lo[i], hi[i] = min(p0[k], p1[k]) - 3.6, max(p0[k], p1[k]) + 3.6
        elif i == h:
            lo[i], hi[i] = p0[i] - 4.0, p0[i] + 4.0
        else:
            lo[i], hi[i] = p0[i] - 3.6, p0[i] + 3.6
    m = SD.box(lo, hi)
    n = int(round(abs(p1[k] - p0[k]) / STUD)) + 1
    for j in range(n):
        c = list(p0)
        c[k] = min(p0[k], p1[k]) + STUD * j
        a, b = list(c), list(c)
        a[h], b[h] = c[h] - 5, c[h] + 5
        m = m - SD.cylinder(a, b, 2.45, 24)
    return m


def _tbeam_solid():
    """T 빔: 가로대(윗변 5·6·7번 앞), 기둥이 아래로(구멍 z 104·96), 구멍 축 y"""
    import solids as SD
    x0, z0 = TB_XY
    y0, y1 = Y_BM
    m = SD.box((x0 - STUD - 3.6, y0, z0 - 3.6), (x0 + STUD + 3.6, y1, z0 + 3.6)) + SD.box((x0 - 3.6, y0, z0 - 2 * STUD - 3.6), (x0 + 3.6, y1, z0))
    for x, z in ((x0 - STUD, z0), (x0, z0), (x0 + STUD, z0), (x0, z0 - STUD), (x0, z0 - 2 * STUD)):
        m = m - SD.cylinder((x, y0 - 1, z), (x, y1 + 1, z), 2.45, 24)
    return m


def _axle_y(x, z, y0, y1, deg=0.0):
    """y 방향 십자 축(팔 4.8 × 1.8, 바깥 r 2.4 로 깎음) — 출력 부품 십자 구멍(4.9 × 1.9)에 맞춰 deg 만큼 돌림"""
    import solids as SD
    lo, hi = min(y0, y1), max(y0, y1)
    cr = SD.box((-2.4, -0.9, 0), (2.4, 0.9, hi - lo)) + SD.box((-0.9, -2.4, 0), (0.9, 2.4, hi - lo))
    cr = cr ^ SD.cylinder((0, 0, 0), (0, 0, hi - lo), 2.4, 32)
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    return cr.transform([[c, -s, 0, x], [0, 0, -1, hi], [s, c, 0, z]])


def solids_at(psi, phi):
    """[(이름, 입체)] — 레고는 실제 구멍 방향대로, 출력 부품은 조립 자리"""
    import solids as SD
    ox, oz = OXY
    cx, cz = CXY
    out = [("틀", SD.frame(FRAME)), ("T 빔", _tbeam_solid()),
           ("11칸 빔", _beam_solid((0, -4, oz), (80, -4, oz), "y")),
           ("바퀴 축", _axle_y(ox, oz, *AXW_Y, deg=phi)),
           ("바퀴 축 뒤 부시", SD.tube((ox, Y_BB[0], oz), (ox, Y_BB[1], oz), 3.6)),
           ("901 큰 도르래", pulley_at(phi)), ("두 층 바퀴", wheel_at(phi)), ("판", plate_at(psi)),
           ("C 축", _axle_y(cx, cz, *AXC_Y)),
           ("C 축 가운데 부시 1", SD.tube((cx, Y_BC[0], cz), (cx, Y_BC[0] - STUD, cz), 3.6)),
           ("C 축 가운데 부시 2", SD.tube((cx, Y_BC[0] - STUD, cz), (cx, Y_BC[1], cz), 3.6)),
           ("C 축 앞 부시", SD.tube((cx, Y_BF[0], cz), (cx, Y_BF[1], cz), 3.6)),
           ("고무줄 핀", SD.cylinder((BAND_PIN[0], 0, BAND_PIN[1]), (BAND_PIN[0], 16, BAND_PIN[1]), 2.4))]
    for x in (TB_XY[0] - STUD, TB_XY[0] + STUD):
        out.append((f"T 빔 핀 x{x:.0f}", SD.cylinder((x, 8, TB_XY[1]), (x, -8, TB_XY[1]), 2.4)))
    for x in (0.0, 80.0):
        out.append((f"가로 빔 핀 x{x:.0f}", SD.cylinder((x, 8, oz), (x, -8, oz), 2.4)))
    c, s = math.cos(math.radians(psi)), math.sin(math.radians(psi))
    m7 = _beam_solid((0, sum(Y_B7) / 2, 0), (0, sum(Y_B7) / 2, -6 * STUD), "y")
    out.append(("7칸 빔", m7.transform([[c, 0, -s, cx], [0, 1, 0, 0], [s, 0, c, cz]])))
    for k, (x, z) in enumerate(ear_xz(psi)):
        out.append((f"판 귀 3칸 핀 {k + 1}", SD.cylinder((x, Y_PR[0], z), (x, Y_B7[1], z), 2.4)))
    wx, wz = weight_pin_xz(psi)
    out.append(("추 걸이 핀", SD.cylinder((wx, Y_B7[0], wz), (wx, Y_BF[1], wz), 2.4)))
    for x in FOOT_X:
        out.append((f"발 핀 x{x:.0f}", SD.cylinder((x, FOOT_YC, 4.0), (x, FOOT_YC, -12.0), 2.4)))
        out.append((f"발 7칸 빔 x{x:.0f}", _beam_solid((x, FOOT_Y[0], FOOT_Z), (x, FOOT_Y[1], FOOT_Z), "z")))
    return out


def overlaps():
    """세 자세(가운데, 진자 오른쪽 끝, 왼쪽 끝)에서 모든 짝의 겹친 부피"""
    rows, _, _ = simulate()
    sec = [r for r in rows if r[0] >= 2.0]
    poses = [show_pose(), max(((r[1], r[2]) for r in sec), key=lambda q: q[0]), min(((r[1], r[2]) for r in sec), key=lambda q: q[0])]
    bad, worst, n = [], 0.0, 0
    for k, (psi, phi) in enumerate(poses):
        sol = solids_at(psi, phi)
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                v = (sol[i][1] ^ sol[j][1]).volume()
                n += 1
                worst = max(worst, v)
                if v > 0.5:
                    bad.append(f"{sol[i][0]}↔{sol[j][0]}(자세 {k + 1}) {v:.2f}")
    return bad, worst, n


def stand_rows():
    """틀 구멍 방향·겹침·축 길이·발 검사 줄"""
    bad, worst, n = overlaps()
    front = min(Y_BF)
    f0, f1 = FOOT_Y[0] - 3.6, FOOT_Y[1] + 3.6
    return [
        FRAME.check_row(inserts()),
        ("레고·출력 부품끼리 겹치지 않음(세 자세, 입체)", not bad,
         "; ".join(bad[:6]) if bad else f"짝 {n}번 재어 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("C ~ O 거리 = 설계표 72(T 빔 기둥 가운데 구멍 ~ 가로 빔 6번)", abs(CXY[1] - OXY[1] - CO) < 1e-9 and CXY[0] == OXY[0],
         f"C {CXY} · O {OXY}"),
        ("바퀴 축 5칸 40 = 뒤 부시 + 도르래(틀 안) + 가로 빔 + 두 층 바퀴", abs(AXW_Y[0] - AXW_Y[1] - 5 * STUD) < 1e-9 and AXW_Y[1] <= Y_PR[1] + 0.5,
         f"축 y {AXW_Y[0]:.0f} ~ {AXW_Y[1]:.0f}, 바퀴 앞면 {Y_PR[1]:.1f}"),
        ("C 축 5칸 40 = T 빔 + 부시 2 + 7칸 빔 + 앞 부시(7칸 빔을 앞뒤에서 잡음)",
         abs(AXC_Y[0] - AXC_Y[1] - 5 * STUD) < 1e-9 and AXC_Y[0] == Y_BM[1] and AXC_Y[1] == Y_BF[1] and Y_BC[1] == Y_B7[0],
         f"축 y {AXC_Y[0]:.0f} ~ {AXC_Y[1]:.0f}"),
        ("판 귀 3칸 핀 24 = 판 두 층 + 7칸 빔", abs(Y_PR[0] - Y_B7[1] - 3 * STUD) < 1e-9, f"y {Y_PR[0]:.0f} ~ {Y_B7[1]:.0f}"),
        ("발: 7칸 빔 둘이 앞뒤로 받쳐 서 있음(앞 끝 ~ 가장 앞 부품)", f0 <= front + 4.0 and f1 >= 12.0 and FOOT_X[1] - FOOT_X[0] >= 4 * STUD
         and FOOT_X[0] - 3.6 <= CXY[0] <= FOOT_X[1] + 3.6,
         f"발 y {f0:.1f} ~ {f1:.1f}(틀 y 0 ~ 8, 가장 앞 부품 {front:.0f}, 진자·추 y {sum(Y_B7) / 2:.0f}), 두 발 x {FOOT_X[0]:.0f}·{FOOT_X[1]:.0f}(진자 x {CXY[0]:.0f})"),
    ]


# ═════════════ 그림 ═════════════
def tbeam_plan():
    """앞에서 본 T 빔(가로대 윗변 5·6·7번 앞, 기둥이 아래로) — 그림 좌표"""
    x0, y0 = TB_XY
    g = unary_union([beam(3, x0 - STUD, y0)[0], beam(3, x0, y0 - 2 * STUD, 90)[0]])
    hs = [Point(x0 + dx, y0).buffer(2.4, 24) for dx in (-STUD, 0, STUD)] + [Point(x0, y0 - dy).buffer(2.4, 24) for dy in (STUD, 2 * STUD)]
    return g.difference(unary_union(hs))


def _scene(f, psi, phi, title):
    cx, cy = CXY
    ox, oy = OXY
    for x in FOOT_X:            # 발(앞에서 본 7칸 빔 끝모습, 틀 밑)
        f.lego(box(x - 3.6, DESK, x + 3.6, DESK + STUD), "beam7", 0.35, 0.9, dash="4 2")
    fr, bot, left, right, top = frame(11, 15, 0, 0)
    f.lego(fr, "frame11x15", 0.3, 0.8, dash="4 2")
    hole_numbers(f, top, dy=6.2)
    hole_numbers(f, right, dx=7.0, dy=-1.2, every=2)
    g, _ = beam(11, 0, oy)
    f.lego(g, "beam11", 0.45, 0.8)
    f.lego(tbeam_plan(), "tbeam_dark", 0.55, 0.9)
    for x in (TB_XY[0] - STUD, TB_XY[0] + STUD):
        f.pin(x, TB_XY[1])
    f.path(Point(ox, oy).buffer(16, 64), "none", LC.PRINT_STROKE, 1.0, dash="3 2")
    bx, by = BAND_PIN
    f.polyline([(ox - 14.3, oy), (ox - 14.3, KNOT_Z), (bx, by)], C["ink"], 1.0, dash="4 2")
    f.lego(LineString([(ox - 14.3, KNOT_Z), (bx, by - 2)]).buffer(1.3), "band_yellow", 1.0, 0.6)
    f.pin(bx, by)
    f.printed(mv(plate_world(psi, plate_back_plan()), ox, oy), 0.6)
    f.printed(mv(rot(teeth_plan(), phi), ox, oy), 1.0, "hp2")
    f.printed(mv(plate_world(psi, plate_front_plan()), ox, oy), 1.0)
    f.printed(mv(rot(legs_plan(), phi), ox, oy), 0.9, "hp2")
    f.axle(ox, oy, phi, key="axle5")
    g7, _ = beam(7, 0, 0, -90)
    f.lego(mv(rot(g7, psi, 0, 0), cx, cy), "beam7", 0.85, 0.9)
    for y in EAR_HOLES:
        q = rot(Point(0, y), psi, 0, CO)
        f.pin(q.x + ox, q.y + oy, "pin3")
    f.axle(cx, cy, psi, key="axle5")
    kb = pol(6 * STUD, -90 + psi, (cx, cy))
    f.pin(*kb)
    f.line(kb[0], kb[1], kb[0], kb[1] - 8, "dim")
    f.path(box(kb[0] - 8, kb[1] - 36, kb[0] + 8, kb[1] - 8).buffer(2), "#9ca3af", "#374151", 1.0, op=0.5)
    f.text(kb[0], kb[1] - 22, "50 g", "n")
    X, _ = f.xy(ox, 0)
    f.text(X, f.oy + f.s * 22, title, "t", px=True)


def _chart(f, x0, y0, w, h):
    rows, _, _ = simulate()
    sec = [r for r in rows if 2.0 - 1e-9 <= r[0] <= 4.0 + 1e-9]
    ph0 = sec[0][2]
    f.raw(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="#f8fafc" stroke="#cbd5e1"/>')
    mid = y0 + h * 0.5
    sx = w / 2.0
    pts = " ".join(f"{x0 + (r[0] - 2) * sx:.1f},{mid - r[1] / AMP * h * 0.42:.1f}" for r in sec[::4])
    f.raw(f'<polyline points="{pts}" fill="none" stroke="#64748b" stroke-width="1.4"/>')
    sy = (h - 16) / 126.0
    pts = " ".join(f"{x0 + (r[0] - 2) * sx:.1f},{y0 + h - 8 - (ph0 - r[2] + 3) * sy:.1f}" for r in sec[::2])
    f.raw(f'<polyline points="{pts}" fill="none" stroke="{LC.PRINT_STROKE}" stroke-width="2"/>')
    f.text(x0, y0 - 8, f"회색: 진자 각(±{AMP:.1f}°)  주황: 바퀴가 시계 방향으로 나아간 각(한 번 오갈 때 120°) — 평평한 곳 = D·E 에 걸려 꼼짝 않음, 비탈 = A·B 를 미는 중", "s", "start", px=True)
    f.text(x0 + w / 2, y0 + h + 14, "시간(진자가 한 번 오가는 동안)", "s", px=True)


def draw():
    out = []
    drops, holds, back = events()
    D, E, ld, le = stops()
    A, B, fa, fb = pallets()
    f = Fig(880, 720)
    f.text(20, 32, f"{NO} 두 층 바퀴 + 판(두 층) — 1개씩 뽑기", "h", "start", px=True)
    f.at(150, 250, 2.6)
    f.printed(legs_plan(), 0.6)
    f.printed(teeth_plan(), 1.0, "hp2")
    cross_mark(f, 0, 0)
    f.dimension(-RHO, -RHO - 6, RHO, -RHO - 6, f"갈고리 끝 지름 {2 * RHO:.1f}", (0, 15))
    f.label(*hook_tips()[0], 8, RHO + 10, "긴 다리 셋(앞층, 끝 갈고리가 D·E 에 걸림)", "start")
    f.label(*tooth_tips()[0], -20, RHO + 22, f"충격 이 셋(뒤층, 끝 반지름 {RI:.1f}, A·B 를 밂)", "start")
    f.at(600, 250, 2.6)
    f.printed(plate_back_plan(), 0.6)
    f.printed(plate_front_plan(), 1.0)
    for ln, col in ((ld, C["red"]), (le, C["red"]), (fa, C["blue"]), (fb, C["blue"])):
        f.polyline(list(ln.coords), col, 2.2)
    f.label(*E.centroid.coords[0], 30, 30, "E(안쪽 원호가 위를 봄)", "start")
    f.label(*D.centroid.coords[0], -30, 30, "D(바깥 원호가 아래를 봄)", "end")
    f.label(AX, YB + 1, -24, -36, "A(왼면을 밂)", "end")
    f.label(BX, -YB - 1, 24, -36, "B(오른면을 밂)", "start")
    f.text(0, -BAND[1] - 30, "판: 뒤층(흐림) 위에 D·E·귀 윗부분(진함)", "s")
    notes(f, 470, [
        f"D·E 의 닿는 면(빨강)은 매단 곳 C 중심 반지름 {R0:.1f} 원호 — 갈고리가 얹힌 동안 진자가 흔들려도 바퀴가 움직이지 않아요.",
        f"A·B 의 충격 면(파랑): 충격 이 끝(반지름 {RI:.1f})이 미는 폭 {RI - YB:.2f} mm. 진자가 ±{REL:.1f}° 를 지나면 D·E 가 갈고리를 놓아요.",
    ], x=20)
    _chart(f, 20, 548, 840, 100)
    f.h = 690
    out.append(f.save(f"{NO}-parts.svg", f"{NO} {NAME} 부품 그림"))

    rows, _, _ = simulate()
    r1 = min((r for r in rows if r[0] >= 2.0 and r[3] == "D"), key=lambda r: abs(r[1] - AMP))
    r2 = min((r for r in rows if r[0] >= 2.0 and r[3] == "A"), key=lambda r: abs(r[1] - 3.5))
    f = Fig(880, 920)
    f.text(20, 32, f"{NO} 조립 — 앞에서 본 모습(틀은 뒤라 흐리게, 도르래는 가로 빔 뒤라 점선)", "h", "start", px=True)
    f.at(70, 430, 2.3)
    _scene(f, r1[1], r1[2], f"진자 오른쪽 끝(+{AMP:.1f}°): 갈고리가 D 에 걸림")
    hole_tag(f, 32, 112, "5번", dx=-8, dy=10)
    hole_tag(f, 48, 112, "7번", dx=8, dy=10)
    hole_tag(f, 80, 32, "5번", dx=9, dy=-9)
    f.at(500, 430, 2.3)
    _scene(f, r2[1], r2[2], "충격 이가 A 를 미는 중")
    f.label(*BAND_PIN, 4, 132, "윗변 3번 핀에 고무줄", "end")
    f.label(TB_XY[0] + 4, TB_XY[1] - 2 * STUD, 70, 128, "T 빔(가로대 = 윗변 5·7번 핀)", "start")
    y = notes(f, 520, [
        "층(뒤 → 앞): 틀(도르래는 틀 안) → T 빔·가로 빔 → 판 뒤층·충격 이 → 긴 다리·D·E·판 귀 → 7칸 빔(판을 매닮) → 추. 틀 밑에 발(7칸 빔 둘).",
        f"C 축 5칸 축 = T 빔 기둥 가운데 구멍(윗변 6번 8 mm 아래), 바퀴 축 5칸 축 = 가로 빔 6번(왼변·오른변 5번 높이). C ~ O {CO:.0f} mm, 판 귀는 7칸 빔 4·3번.",
        "툭: " + ", ".join(f"{d['frm']} → {d['who']} {d['drop']:.1f}°" for d in drops) + ".",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "두 층 바퀴", "1개", legs_plan()), ("print", "판", "1개", plate_back_plan()),
             ("print", "901 큰 도르래", "1개", CM.pulley_plan("big")), ("buy", "50 g 고리 추", "1개"), ("buy", "끈", "30 cm")])
    out.append(f.save(f"{NO}-assembly.svg", f"{NO} {NAME} 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
def check():
    rows, jam, run = simulate()
    drops, holds, back = events()
    sec = [r for r in rows if 2.0 - 1e-9 <= r[0] <= 4.0 + 1e-9]
    per = sec[0][2] - sec[-1][2]
    lw, tw = legs_outline(), teeth_outline()
    D, E, *_ = stops()
    A, B, *_ = pallets()
    pb, pf = plate_back(), plate_front()
    ov2 = ov3 = 0.0
    free_t, free_l = 9e9, 9e9
    tdrops = [d["t"] for d in drops]
    for r in sec[::3]:
        b_ = to_wheel(pb, r[1], r[2])
        f_ = to_wheel(pf, r[1], r[2])
        ov2 = max(ov2, tw.intersection(b_).area)
        ov3 = max(ov3, lw.intersection(f_).area)
        if r[4] is None or any(0 <= r[0] - td < 0.03 for td in tdrops):
            continue
        if r[3] in ("D", "E"):
            free_t = min(free_t, tw.distance(b_))
            other = D if r[3] == "E" else E
            free_l = min(free_l, lw.difference(r[4].buffer(3.0)).distance(f_), lw.distance(to_wheel(other, r[1], r[2])))
        else:
            free_l = min(free_l, lw.distance(f_))
            free_t = min(free_t, tw.difference(r[4].buffer(2.0)).distance(b_))
    tipd = max((r[5] for r in sec if r[5] is not None), default=0.0)
    seq = [r[3] for r in sec if r[3]]
    order = []
    for w in seq:
        if not order or order[-1] != w:
            order.append(w)
    ring_l = Point(0, 0).buffer(RHO - 2.0, 360).exterior.buffer(0.05)
    leg_w = min(p.length / 2 for p in polys(lw.intersection(ring_l)) if p.length < 30)
    ring_t = Point(0, 0).buffer(RI - 2.0, 360).exterior.buffer(0.05)
    tooth_w = min(p.length / 2 for p in polys(tw.intersection(ring_t)) if p.length < 30)
    spread = max((max(h["phis"]) - min(h["phis"]) for h in holds), default=9.0)
    rel = [d for d in drops if d["frm"] in ("D", "E")]
    leave = [d for d in drops if d["frm"] in ("A", "B")]
    ear_l = EAR_FRONT - RHO
    pbp, pfp = plate_back_plan(), plate_front_plan()
    low_y = min(min(y for _, y in polys(plate_world(s, pb))[0].exterior.coords) for s in (-AMP, 0.0, AMP)) + OXY[1]
    return stand_rows() + [
        ("한 번 오갈 때 바퀴가 다리 하나(시계 방향)", abs(per - 120.0) < 0.05, f"{per:.3f}° (다리 간격 120°)"),
        ("걸림·헛돎 없음", not jam and not run, "없음" if not (jam or run) else f"걸림 {jam}, 헛돎 {run}"),
        ("차례: E → A → D → B", "".join(order[:5]) in ("EADBE", "ADBEA", "DBEAD", "BEADB"), " → ".join(order)),
        ("정지: D·E 에 걸린 동안 바퀴가 꼼짝 않음", spread < 0.02, f"움직임 최대 {spread:.4f}°"),
        ("뒤로 도는 일 없음", back < 0.05, f"한 주기 뒤로 {back:.3f}°"),
        ("D·E 가 놓는 진자 각", all(abs(abs(d["psi"]) - REL) < 0.3 for d in rel), " · ".join(f"{d['frm']} ψ {d['psi']:+.2f}° 툭 {d['drop']:.2f}°" for d in rel)),
        ("충격 이가 A·B 에서 빠지는 진자 각(흔들림 안)", len(leave) == 2 and all(AMP - abs(d["psi"]) >= 0.8 for d in leave),
         " · ".join(f"{d['frm']} ψ {d['psi']:+.2f}° 툭 {d['drop']:.2f}°" for d in leave)),
        ("충격 이 × 판 뒤층 / 긴 다리 × D·E", ov2 < 1e-3 and ov3 < 1e-3, f"{ov2:.5f} / {ov3:.5f} mm²"),
        ("닿는 곳은 갈고리 끝·충격 이 끝", tipd < 1.0, f"닿는 점 ~ 끝 가장 먼 거리 {tipd:.2f} mm"),
        ("쉬는 층 틈(걸리지 않은 쪽)", free_t >= 0.3 and free_l >= 0.3, f"충격 이 ~ 판 {free_t:.2f}, 다리 ~ D·E {free_l:.2f} mm"),
        ("충격 이 끝 ~ 구멍 가장자리 / 미는 폭", SR - RI >= 1.0 and RI - YB >= 0.7, f"{SR - RI:.2f} mm / {RI - YB:.2f} mm"),
        ("긴 다리 끝 ~ 판 귀 앞층", ear_l >= 3.0, f"{ear_l:.1f} mm"),
        ("굵기: 갈고리·충격 이(끝 2 mm 안쪽)", leg_w >= 2.0 and tooth_w >= 2.0, f"{leg_w:.2f} / {tooth_w:.2f} mm"),
        ("살 두께: 바퀴 십자 구멍 둘레", min_wall(teeth_plan()) >= 2.0, f"{min_wall(teeth_plan()):.2f} mm"),
        ("살 두께: 판 두 층·D·E·A·B", thin_area(pbp) < 1.5 and thin_area(pfp) < 1.0 and min_wall(pbp) >= 2.0 and min(DW, PW) >= 2.0,
         f"{thin_area(pbp):.2f} / {thin_area(pfp):.2f} mm², 구멍 둘레 {min_wall(pbp):.2f}, D·E {DW:.1f}, A·B {PW:.1f}"),
        ("판 아래 끝 ~ 책상(흔들림 포함)", low_y - DESK >= 3.0, f"{low_y - DESK:.1f} mm"),
        ("갈고리 아래 끝 ~ 책상", OXY[1] - RHO - DESK >= 3.0, f"{OXY[1] - RHO - DESK:.1f} mm"),
    ]
