# 293 이중(듀플렉스) 탈진기 — 바퀴에 두 가지 이가 있다: 가장자리로 길게 뻗은 잠금 이와, 바퀴 앞면에 기둥처럼 선 왕관 이.
# 잠금 이 끝은 밸런스 축 A 의 작은 롤러 테에 얹혀 기다린다(정지). 밸런스가 반시계로 돌아 롤러의 홈이 오면 이 끝이 홈에 빠져
# 앞벽을 밀며 빠져나가고(작은 충격), 곧이어 왕관 이 하나가 팔레트 B 를 밀어 밸런스에 큰 힘을 준다. 그다음 잠금 이가 다시 롤러 테에 얹힌다.
# 밸런스가 시계로 돌아올 때는 이 끝이 홈에 잠깐 빠졌다가 홈 벽에 밀려 도로 나온다. 한 번 오갈 때 바퀴는 이 하나씩 나아간다.
# 설계표: docs/mm507-sheets/293.md (밸런스 ±150°). 레고 진자는 그렇게 크게 흔들 수 없어서, 진자 축의 36이 기어가 밸런스 축의
#   12이 기어를 돌려 진자 ±25° → 밸런스 ±75° 로 키운다(책의 밸런스 바퀴·태엽 대신 — 줄인 곳에 적음).
# 출력: 탈진 바퀴(잠금 이 10 + 앞면에 선 왕관 이 10, 한 번에 뽑음), 롤러(홈 하나), 팔레트 B.
# 받침: 11×15 틀을 세우고 15칸 빔을 세로로(틀 아랫변·윗변 5번). 바퀴 축 = 세로 빔 7번, 밸런스 축 A = 세로 빔 14번(56 mm 위),
#   진자 축 = 틀 윗변 9번·11번에 핀으로 단 L 빔(2×4)의 짧은 팔 구멍(A 오른쪽 24 mm). 틀 구멍(Studio 자료 39790)은 네 변 홀수 번만
#   앞뒤로 뚫려 있어, 전에 쓰던 가로 11칸 빔 둘(왼변·오른변 7번·14번 — 14번은 옆 구멍, 두 빔이 7칸 차이라 둘 다 홀수일 수 없음)을
#   세로 빔 + L 빔으로 바꾸고 장치 전체를 틀에 대해 한 칸 왼쪽으로 옮겼다(W·A·P 사이 거리와 물림은 그대로).
#   세운 틀은 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 7칸 빔 두 개를 앞으로 길게 눕혀 발로 단다(추가 앞에 매달려서).
# 계산: 밸런스 각 ψ(t) = −75°·cos(πt), 바퀴 각은 매 순간 「롤러·팔레트에 닿을 때까지 시계 방향으로 돈 각」(밀리면 뒤로)을 다각형 겹침으로 구한다.
import math
from functools import lru_cache

import shapely

import common as CM
import holes as HOL
import parts as P
from draw import *  # noqa: F401,F403

NO = 293
NAME = "이중(듀플렉스) 탈진기"

DA = 7 * STUD           # 바퀴 축 W ~ 밸런스 축 A 56
W = (0.0, -DA)          # A 원점에서 바퀴 중심
AXY = (32.0, 104.0)     # 그림 좌표에서 A 자리(세로 빔 14번)
PXY = (56.0, 104.0)     # 진자 축(L 빔 짧은 팔 구멍) — A 와 24 mm(36이 : 12이 기어)
GEAR = 3.0              # 밸런스 각 = −3 × 진자 각
Z = 8
PITCH = 360.0 / Z
RW, RRT = 46.5, 31.0    # 잠금 이 끝·뿌리 반지름
LAND = 2.2
F_OFF, B_OFF = 4.0, 15.0
ROLL_R = 12.0           # 롤러 반지름 → 이 끝이 롤러 원 안으로 RW + ROLL_R − DA = 2.5 mm 들어감
NU0, NH, NDEP = -88.7, 13.0, 4.0     # 홈 가운데 각(밸런스 로컬), 홈 반각, 홈 깊이
RC, CR, CH = 35.0, 2.5, 7.0          # 왕관 이: 반지름 자리, 기둥 반지름, 높이
DC = 22.0               # 왕관 이가 잠금 이보다 뒤진 각
LB, BW, B0 = 20.0, 4.0, -119.0       # 팔레트 B: 길이, 폭, 밸런스 로컬 각
AMP = 75.0              # 밸런스 흔들림(진자 ±25°)
BODY_R = 33.0           # 바퀴 원판 반지름(왕관 이가 서는 면)
WIN = (10.0, 26.0)


def pol(r, deg, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(math.radians(deg)), c[1] + r * math.sin(math.radians(deg)))


# ═════════════ 바퀴 ═════════════
@lru_cache(None)
def wheel_outline():
    """잠금 이 10(이끝이 시계 방향으로 앞섬): 이 k 의 앞 이끝 각 90° − 36°·k"""
    pts = []
    for k in range(Z):
        th = 90.0 - PITCH * k
        pts.append(pol(RRT, th + B_OFF))       # 등면 뿌리(뒤)
        pts.append(pol(RW, th + LAND))         # 이끝 뒤 모서리
        pts.append(pol(RW, th))                # 이끝 앞 모서리(시계 방향으로 앞섬)
        pts.append(pol(RRT, th + F_OFF))       # 앞면 뿌리 — 이끝이 앞으로 기울게
        a0, a1 = th + F_OFF, th - PITCH + B_OFF
        for i in range(1, 6):
            pts.append(pol(RRT, a0 + (a1 - a0) * i / 6))
    return unary_union([Polygon(pts).buffer(0), Point(0, 0).buffer(BODY_R, 120)])


def crown_pins_local():
    return [pol(RC, 90.0 - PITCH * k + DC) for k in range(Z)]


@lru_cache(None)
def crown_disks():
    return unary_union([Point(*q).buffer(CR, 48) for q in crown_pins_local()])


@lru_cache(None)
def wheel_plan():
    wins = []
    for j in range(4):
        a0 = 90 * j + 17
        ring = [pol(WIN[1], a0 + 56 * i / 16) for i in range(17)] + [pol(WIN[0], a0 + 56 - 56 * i / 16) for i in range(17)]
        wins.append(Polygon(ring).buffer(-1.5, 16).buffer(1.5, 16))
    return wheel_outline().difference(unary_union(wins)).difference(P.cross_hole())


def _wheel_make():
    return CM.layers([(wheel_plan(), 0, T), (crown_disks(), T, T + CH)])


def tips_local():
    return [pol(RW, 90.0 - PITCH * k) for k in range(Z)] + [pol(RW, 90.0 - PITCH * k + LAND) for k in range(Z)]


# ═════════════ 롤러·팔레트 B (밸런스 축 A 원점) ═════════════
@lru_cache(None)
def roller_body():
    disc = Point(0, 0).buffer(ROLL_R, 120)
    a, b = NU0 - NH, NU0 + NH
    notch = Polygon([pol(ROLL_R + 3, a - 4), pol(ROLL_R - NDEP, a + 3), pol(ROLL_R - NDEP, b - 3), pol(ROLL_R + 3, b + 4)])
    return disc.difference(notch)


def roller_plan():
    return roller_body().difference(P.cross_hole())


@lru_cache(None)
def pallet_b_body():
    hub = Point(0, 0).buffer(6.0, 64)
    arm = LineString([(0, 0), pol(LB - BW / 2, B0)]).buffer(BW / 2, 24)
    return unary_union([hub, arm])


def pallet_b_plan():
    return pallet_b_body().difference(P.cross_hole())


def psi_of(t):
    return -AMP * math.cos(math.pi * t)


# ═════════════ 움직임 계산 ═════════════
def to_wheel(g, psi, phi):
    c, s = math.cos(math.radians(psi - phi)), math.sin(math.radians(psi - phi))
    cp, sp = math.cos(math.radians(-phi)), math.sin(math.radians(-phi))
    xo, yo = -(cp * W[0] - sp * W[1]), -(sp * W[0] + cp * W[1])
    return affinity.affine_transform(g, [c, -s, s, c, xo, yo])


def _overlap_fn():
    wl = Polygon(wheel_outline().exterior)
    cp = MultiPolygon(list(polys(crown_disks())))
    shapely.prepare(wl)
    shapely.prepare(cp)
    rl, pb = roller_body(), pallet_b_body()

    def ov(phi, psi):
        return shapely.intersects(wl, to_wheel(rl, psi, phi)) or shapely.intersects(cp, to_wheel(pb, psi, phi))
    return ov


def run_escapement(overlap, sgn, phi0, t1, dt, max_adv, back_max=12.0, scan=0.25):
    """진자 각 ψ(t) 를 시간표로 주고, 바퀴는 늘 sgn 쪽으로 돌려 한다고 보고 매 순간
    겹치면(닻이 핀을 밀면) 뒤로 물러나고, 아니면 닻에 닿을 때까지 앞으로 돈다. [(t, ψ, φ)], 걸림, 헛돎"""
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
    """t 0~4.6. [(t, ψ, φ, 닿은 곳 'roller'/'B'/'', 닿은 점(바퀴 좌표))], 걸림, 헛돎"""
    ov = _overlap_fn()
    phi0 = 0.0
    while ov(phi0, psi_of(0.0)):
        phi0 += 0.5
    log, jam, run = run_escapement(ov, -1, phi0, 4.6, 0.004, PITCH, scan=0.2)
    from shapely.ops import nearest_points
    wl = wheel_outline()
    cd = crown_disks()
    rows = []
    for t, psi, phi in log:
        who, cpt = "", None
        rw = to_wheel(roller_body(), psi, phi)
        bw = to_wheel(pallet_b_body(), psi, phi)
        if rw.distance(wl) < 0.02:
            who, cpt = "roller", nearest_points(rw, wl)[1]
        elif bw.distance(cd) < 0.02:
            who, cpt = "B", nearest_points(bw, cd)[1]
        rows.append((t, psi, phi, who, cpt))
    return tuple(rows), jam, run


def events():
    """두 번째 주기: 홈에 빠지는 곳(풀림), 팔레트 B 충격 구간, 드롭, 돌아올 때 홈에 잠깐 빠졌다 나오는 각"""
    rows, _, _ = simulate()
    sec = [r for r in rows if 2.0 - 1e-9 <= r[0] <= 4.0 + 1e-9]
    rest = sec[0][2]
    unlock = next((r for r in sec if abs(r[2] - rest) > 0.02 and r[1] > -AMP + 1), None)
    b_rows = [r for r in sec if r[3] == "B"]
    drops = []
    for i in range(1, len(sec)):
        d = sec[i - 1][2] - sec[i][2]
        if d > 1.0:
            drops.append(dict(t=sec[i][0], psi=sec[i][1], drop=d, who=sec[i][3]))
    half2 = [r for r in sec if r[0] >= 3.0]
    rest2 = half2[0][2]
    dip = max(rest2 - r[2] for r in half2)
    back_b = [r for r in half2 if r[3] == "B"]
    return dict(rest=rest, unlock=unlock, b_rows=b_rows, drops=drops, dip=dip, back_b=back_b, rest2=rest2)


# ═════════════ 레고·조립 ═════════════
PARTS = [
    dict(file=f"{NO}-duplex-wheel.stl", label="이중 바퀴(잠금 이 8 + 왕관 이 8)", count=1, make=_wheel_make, probe=None),
    dict(file=f"{NO}-roller.stl", label="롤러(홈 하나)", count=1, make=lambda: CM.layers([(roller_plan(), 0, T)]), probe=None),
    dict(file=f"{NO}-pallet-b.stl", label="충격 팔레트 B", count=1, make=lambda: CM.layers([(pallet_b_plan(), 0, T)]), probe=None),
]

GUIDE = dict(
    principle=("바퀴에는 두 가지 이가 있어요. 가장자리로 뻗은 잠금 이의 끝은 밸런스 축의 작은 롤러 테에 얹혀 기다려요(바퀴가 멈춤). "
               "밸런스가 반시계로 돌아 롤러의 홈이 오면 이 끝이 홈에 빠져 벽을 밀며 빠져나가고, 곧이어 바퀴 앞면의 왕관 이가 팔레트 B 를 밀어 밸런스에 큰 힘을 줘요. "
               "밸런스가 시계로 돌아올 때는 이 끝이 홈에 잠깐 빠졌다 밀려 나올 뿐 나아가지 않아요. 그래서 한 번 오갈 때 이 하나씩, 한쪽으로 갈 때만 나아가요."),
    lego=[("frame11x15", 1, "세운 받침"), ("beam15", 1, "세로 빔(바퀴 축·밸런스 축)"), ("lbeam_yellow", 1, "진자 축 받침"),
          ("pin", 8, "세로 빔 2·L 빔 2·진자 1·고무줄 걸이 1·발 2"),
          ("axle4", 1, "바퀴 축"), ("axle6", 1, "밸런스 축 A"), ("axle8", 1, "진자 축"), ("bush", 7),
          ("gear12", 1, "밸런스 축"), ("gear36", 1, "진자 축"), ("beam2", 1, "진자를 축에 묶음"), ("beam7", 3, "진자 1·발 2"),
          ("band_yellow", 1, "바퀴를 돌리는 힘")],
    buy=[("50 g 고리 추", "1개(진자 추)"), ("끈", "30 cm")],
    steps=[
        "11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번이에요(홀수 번은 앞뒤로 뚫린 구멍). 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래로 꽂고 7칸 빔(하늘색) 두 개를 앞으로 길게 눕혀 끼워 발로 써요. 15칸 빔(검정)을 틀 앞에 세로로 대고 1번·15번 구멍을 아랫변·윗변 5번에 핀으로 꽂아요(빔 구멍은 아래부터). L 빔(노랑, 2×4)의 긴 팔을 윗변에 대고 끝 구멍과 셋째 구멍을 윗변 11번·9번에 핀으로 꽂아, 짧은 팔이 아래로 오게 해요.",
        "4칸 축(검정)을 뒤에서 부시(연회색) → 901 큰 도르래(틀 안 빈칸) → 세로 빔 7번 → 이중 바퀴(왕관 이가 앞) 차례로 꽂아요. 바퀴는 잠금 이 끝이 시계 방향으로 앞서게 끼워요.",
        "6칸 축(빨강)을 뒤에서 부시 → 세로 빔 14번 → 롤러 → 팔레트 B → 12이 기어(검정) → 부시 차례로 꽂아요. 롤러는 홈이 아래, 팔레트 B 는 왼쪽 아래(조립 그림 각)를 보게 끼워요.",
        "8칸 축(검정)을 뒤에서 부시 → L 빔 짧은 팔 구멍 → 부시 2개 → 36이 기어(검정, 12이 기어와 맞물림) → 2칸 빔(하늘색, 십자 구멍이 축) → 7칸 빔(1번 구멍이 축) → 부시 차례로 꽂고, 2칸 빔과 7칸 빔의 둘째 구멍을 핀으로 이어요. 7칸 빔 7번 구멍에 50 g 추를 걸어요.",
        "끈을 도르래에 묶어 앞에서 볼 때 반시계로 3바퀴 감고(끈이 도르래 왼쪽에서 위로), 끝을 노랑 고무줄에 묶어 틀 윗변 1번 구멍에 뒤로 꽂은 핀에 걸어요. 진자를 크게(±25°) 흔들어 롤러와 팔레트 B 가 하는 일을 봐요.",
    ],
    ask=["진자가 오른쪽으로 갈 때와 왼쪽으로 갈 때, 바퀴는 언제 나아가나요? 다른 탈진기(289 등)와 무엇이 다를까요?",
         "36이 기어와 12이 기어로 밸런스를 3배 크게 돌려요. 기어 없이 진자 축에 롤러를 바로 달면 어떻게 될까요?"],
    note="이중 바퀴는 원판을 바닥에 두고 왕관 이가 위로 서게 뽑아요(지지대 없음). 롤러와 팔레트 B 는 눕혀서 뽑아요. 롤러의 홈과 팔레트 B 의 방향이 맞아야 해서, 조립 그림의 각을 따라 끼워요.",
    common=["901"],
    simplify=["책의 회중시계는 태엽에 매인 밸런스 바퀴가 ±150° 쯤 흔들려요. 레고 진자는 그만큼 흔들 수 없어서 36이 : 12이 기어로 진자 ±25° 를 밸런스 ±75° 로 키웠어요.",
              "잠금 이 12·왕관 이 12 대신 8개씩으로 줄였어요. 그래야 팔레트 B 를 민 왕관 이가 B 에서 넉넉히 비켜나, 밸런스가 돌아올 때 B 에 다시 걸리지 않아요.",
              "왕관 이는 바퀴 앞면에 선 둥근 기둥(지름 5)으로, 바퀴와 한 번에 뽑아요.",
              "책의 태엽 대신 도르래에 감은 끈을 고무줄이 당겨 바퀴를 돌려요."],
)


# ═════════════ 조립 자리(입체·단계 그림용) ═════════════
# 틀 좌표 mm: x 오른쪽(= 위 그림 x), y 뒤(앞 = −y), z 위(= 위 그림 y). 세운 틀 [y 0, 8], 구멍 (0, 0) = 왼쪽 아래 모서리.
# 받침: 세로 15칸 빔(틀 아랫변·윗변 5번) 7번 = 바퀴 축 W, 14번 = 밸런스 축 A. 진자 축 P 는 L 빔(2×4)의 짧은 팔 구멍 —
#   L 빔 긴 팔을 틀 윗변(8번 ~ 11번 자리)에 대고 윗변 9번·11번에 핀, 모서리(윗변 8번 앞)에서 짧은 팔이 아래로 한 칸 = P.
# 층(뒤 → 앞): 바퀴 축 뒤 부시 [8, 16] → 틀·도르래·A·P 뒤 부시 [0, 8] → 세로 빔·L 빔 [−8, 0] → 바퀴·롤러 [−15.8, −8]
#             → 왕관 이·팔레트 B·P 부시 [−24, −16] → 12이·36이 기어 [−32, −24] → A 앞 부시·2칸 빔 [−40, −32] → 7칸 빔 [−48, −40] → P 앞 부시
FRAME = HOL.Frame("frame11x15", at=(0.0, 4.0, 0.0), i="+x", j="+z")   # 세운 11×15 틀(구멍 축 y)
COL_X = AXY[0]                                  # 세로 빔 줄 x 32(틀 아랫변·윗변 5번)
WX, WZ = AXY[0] + W[0], AXY[1] + W[1]           # 바퀴 축 (32, 48) = 세로 빔 7번
A_HOLE, W_HOLE = int(round(AXY[1] / STUD)) + 1, int(round(WZ / STUD)) + 1
L_PINS = (9, 11)                                # L 빔 긴 팔을 다는 틀 윗변 구멍
L_END = (80.0, 112.0)                           # L 빔 긴 팔 끝 구멍(윗변 11번), 모서리 = (56, 112), 짧은 팔 구멍 = P (56, 104)
Y_BW = (8.0, 16.0)                              # 바퀴 축 뒤 부시
Y_PUL = (0.1, 7.9)
Y_BACK = (0.0, 8.0)                             # A·P 축 뒤 부시(틀 안 빈칸)
Y_L2, Y_L3, Y_G = -8.0, -16.0, (-24.0, -32.0)
Y_PB = ((-8.0, -16.0), (-16.0, -24.0))          # P 축 가운데 부시 둘
Y_AF = (-32.0, -40.0)                           # A 앞 부시
Y_B2, Y_B7, Y_PF = (-32.0, -40.0), (-40.0, -48.0), (-48.0, -56.0)
AXW_Y = (16.0, -16.0)                           # 바퀴 축 4칸
AXA_Y = (8.0, -40.0)                            # 밸런스 축 6칸
AXP_Y = (8.0, -56.0)                            # 진자 축 8칸
FOOT_N = (2, 10)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)
FOOT_YC = 4.0
FOOT_Y = (FOOT_YC - 6 * STUD, FOOT_YC)          # 7칸 빔 끝 구멍 y −44 ~ 4 — 추가 y −44 에 매달려 앞으로 길게(핀이 맨 뒤 구멍)
FOOT_Z = -8.0
DESK = -12.0
def _front(m, cx, cz, y_back):
    """평면 모양(제 x, y, 두께 z 0~)을 앞에서 보이게 세움: 제 (u, v, w) → (cx + u, y_back − w, cz + v) (돌림, 거울 아님)"""
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (cx, y_back, cz)))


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


def _axle_y(x, z, y0, y1, deg=0.0):
    """y 방향 십자 축(팔 4.8 × 1.8, 바깥 r 2.4 로 깎음) — 출력 부품 십자 구멍(4.9 × 1.9)에 맞춰 deg 만큼 돌림"""
    import solids as SD
    lo, hi = min(y0, y1), max(y0, y1)
    cr = SD.box((-2.4, -0.9, 0), (2.4, 0.9, hi - lo)) + SD.box((-0.9, -2.4, 0), (0.9, 2.4, hi - lo))
    cr = cr ^ SD.cylinder((0, 0, 0), (0, 0, hi - lo), 2.4, 32)
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    # 제 (u, v, w) → (x + u·c − v·s, hi − w, z + u·s + v·c)
    return cr.transform([[c, -s, 0, x], [0, 0, -1, hi], [s, c, 0, z]])


def show_pose():
    """그림·겹침 검사 자세: 두 번째 주기에서 밸런스가 가운데(ψ 0)에 가장 가까울 때 — (ψ, φ)"""
    rows, _, _ = simulate()
    r = min((q for q in rows if 2.0 <= q[0] <= 3.0), key=lambda q: abs(q[1]))
    return r[1], r[2]


def wheel_at(phi):
    return _front(CM.layers([(rot(wheel_plan(), phi, 0, 0), 0, T), (rot(crown_disks(), phi, 0, 0), T, T + CH)]), WX, WZ, Y_L2)


def roller_at(psi):
    return _front(CM.layers([(rot(roller_plan(), psi, 0, 0), 0, T)]), AXY[0], AXY[1], Y_L2)


def pallet_at(psi):
    return _front(CM.layers([(rot(pallet_b_plan(), psi, 0, 0), 0, T)]), AXY[0], AXY[1], Y_L3)


def pulley_at(phi):
    c, s = math.cos(math.radians(phi)), math.sin(math.radians(phi))
    return _front(CM.pulley("big").transform(CM.mat([[c, -s, 0], [s, c, 0], [0, 0, 1]])), WX, WZ, Y_PUL[1])


def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향)"""
    return ([("세로 빔 아래 핀", ("아랫변", 5), "y"), ("세로 빔 위 핀", ("윗변", 5), "y")] +
            [(f"L 빔 핀 윗변 {n}번", ("윗변", n), "y") for n in L_PINS] + [("고무줄 핀", ("윗변", 1), "y")] +
            [(f"발 핀 {n}번", ("아랫변", n), "z") for n in FOOT_N])


def _lbeam_solid():
    """L 빔 2×4(긴 팔 x 56~80, z 112 / 짧은 팔 (56, 104)), 구멍 축 y"""
    import solids as SD
    m = SD.box((PXY[0] - 3.6, -8, 112 - 3.6), (L_END[0] + 3.6, 0, 112 + 3.6)) + SD.box((PXY[0] - 3.6, -8, PXY[1] - 3.6), (PXY[0] + 3.6, 0, 112))
    for x, z in [(PXY[0] + STUD * k, 112.0) for k in range(4)] + [PXY]:
        m = m - SD.cylinder((x, -9, z), (x, 1, z), 2.45, 24)
    return m


def solids_at(psi, phi):
    import solids as SD
    ax, az = AXY
    px, pz = PXY
    out = [("틀", SD.frame(FRAME)), ("세로 15칸 빔", _beam_solid((COL_X, -4, 0), (COL_X, -4, 112), "y")), ("L 빔", _lbeam_solid())]
    out += [(f"세로 빔 핀 z{z:.0f}", SD.cylinder((COL_X, 8, z), (COL_X, -8, z), 2.4)) for z in (0.0, 112.0)]
    out += [(f"L 빔 핀 {n}번", SD.cylinder((FRAME.hole("윗변", n)[0], 8, 112), (FRAME.hole("윗변", n)[0], -8, 112), 2.4)) for n in L_PINS]
    out += [("바퀴 축", _axle_y(WX, WZ, *AXW_Y, deg=phi)), ("바퀴 축 뒤 부시", SD.tube((WX, Y_BW[0], WZ), (WX, Y_BW[1], WZ), 3.6)),
            ("901 큰 도르래", pulley_at(phi)), ("이중 바퀴", wheel_at(phi)),
            ("밸런스 축", _axle_y(ax, az, *AXA_Y, deg=psi)), ("A 뒤 부시", SD.tube((ax, Y_BACK[0], az), (ax, Y_BACK[1], az), 3.6)),
            ("롤러", roller_at(psi)), ("팔레트 B", pallet_at(psi)),
            ("12이 기어", SD.tube((ax, Y_G[0], az), (ax, Y_G[1], az), 12 / 2 - 1.25)),
            ("A 앞 부시", SD.tube((ax, Y_AF[0], az), (ax, Y_AF[1], az), 3.6)),
            ("진자 축", _axle_y(px, pz, *AXP_Y)), ("P 뒤 부시", SD.tube((px, Y_BACK[0], pz), (px, Y_BACK[1], pz), 3.6)),
            ("36이 기어", SD.tube((px, Y_G[0], pz), (px, Y_G[1], pz), 36 / 2 - 1.25)),
            ("P 앞 부시", SD.tube((px, Y_PF[0], pz), (px, Y_PF[1], pz), 3.6)),
            ("고무줄 핀", SD.cylinder((0, 0, 112), (0, 16, 112), 2.4))]
    out += [(f"P 가운데 부시 {i + 1}", SD.tube((px, a, pz), (px, b, pz), 3.6)) for i, (a, b) in enumerate(Y_PB)]
    pend = -psi / GEAR
    c, s = math.cos(math.radians(pend)), math.sin(math.radians(pend))

    def hang(n, y):
        m = _beam_solid((0, y, 0), (0, y, -(n - 1) * STUD), "y")
        return m.transform([[c, 0, -s, px], [0, 1, 0, 0], [s, 0, c, pz]])
    out += [("2칸 빔", hang(2, sum(Y_B2) / 2)), ("7칸 빔(진자)", hang(7, sum(Y_B7) / 2)),
            ("진자 핀", SD.cylinder((px + STUD * s, Y_B2[0], pz - STUD * c), (px + STUD * s, Y_B7[1], pz - STUD * c), 2.4))]
    for x in FOOT_X:
        out.append((f"발 핀 x{x:.0f}", SD.cylinder((x, FOOT_YC, 4.0), (x, FOOT_YC, -12.0), 2.4)))
        out.append((f"발 7칸 빔 x{x:.0f}", _beam_solid((x, FOOT_Y[0], FOOT_Z), (x, FOOT_Y[1], FOOT_Z), "z")))
    return out


def overlaps():
    rows, _, _ = simulate()
    poses = [show_pose(), max(((r[1], r[2]) for r in rows if 2.0 <= r[0] <= 4.0), key=lambda q: q[0])]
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
    bad, worst, n = overlaps()
    f0, f1 = FOOT_Y[0] - 3.6, FOOT_Y[1] + 3.6
    lp = [float(FRAME.hole("윗변", k)[0]) for k in L_PINS]
    return [
        FRAME.check_row(inserts()),
        ("레고·출력 부품끼리 겹치지 않음(두 자세, 입체)", not bad,
         "; ".join(bad[:6]) if bad else f"짝 {n}번 재어 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("세로 빔: W = 7번, A = 14번(56 mm 사이), L 빔 짧은 팔 = P(A 오른쪽 24 mm)",
         abs((A_HOLE - W_HOLE) * STUD - DA) < 1e-9 and abs(PXY[0] - AXY[0] - 24.0) < 1e-9 and PXY[1] == AXY[1]
         and all(abs((L_END[0] - x) % STUD) < 1e-9 and PXY[0] <= x <= L_END[0] for x in lp) and abs(L_END[0] - PXY[0] - 3 * STUD) < 1e-9
         and abs(112.0 - PXY[1] - STUD) < 1e-9,
         f"W 빔 {W_HOLE}번·A 빔 {A_HOLE}번, P ({PXY[0]:.0f}, {PXY[1]:.0f}), L 빔 긴 팔 x {PXY[0]:.0f}~{L_END[0]:.0f}(핀 윗변 {L_PINS[0]}·{L_PINS[1]}번)"),
        ("축 길이: 바퀴 4칸·밸런스 6칸·진자 8칸(앞뒤 부시)", abs(AXW_Y[0] - AXW_Y[1] - 4 * STUD) < 1e-9 and abs(AXA_Y[0] - AXA_Y[1] - 6 * STUD) < 1e-9
         and abs(AXP_Y[0] - AXP_Y[1] - 8 * STUD) < 1e-9, f"바퀴 y {AXW_Y[0]:.0f}~{AXW_Y[1]:.0f}, 밸런스 y {AXA_Y[0]:.0f}~{AXA_Y[1]:.0f}, 진자 y {AXP_Y[0]:.0f}~{AXP_Y[1]:.0f}"),
        ("발: 7칸 빔 둘이 앞뒤로 받쳐 서 있음(추보다 앞까지)", f0 <= sum(Y_B7) / 2 - 3.0 and f1 >= 7.6,
         f"발 y {f0:.1f} ~ {f1:.1f}(진자·추 y {sum(Y_B7) / 2:.0f})"),
    ]


# ═════════════ 그림 ═════════════
def _gear(z, x, y, deg, key):
    g = CM.involute_gear(z, 1.0).difference(P.cross_hole(0, 0, 4.8, 1.8))
    return rot(mv(g, 0, 0), deg, 0, 0), key


def _scene(f, psi, phi, title):
    ax, ay = AXY
    wx, wy = ax + W[0], ay + W[1]
    fr, bot, left, right, top = frame(11, 15, 0, 0)
    f.lego(fr, "frame11x15", 0.3, 0.8, dash="4 2")
    hole_numbers(f, right, dx=7.0, dy=-1.2, every=2)
    g, _ = beam(15, COL_X, 0, 90)          # 세로 15칸 빔(틀 아랫변·윗변 5번)
    f.lego(g, "beam15", 0.45, 0.8)
    lb = unary_union([LineString([PXY, (PXY[0], 112), L_END]).buffer(3.6, 32)]).difference(
        unary_union([Point(x, 112).buffer(2.4, 24) for x in (56, 64, 72, 80)] + [Point(*PXY).buffer(2.4, 24)]))
    f.lego(lb, "lbeam_yellow", 0.6, 0.9)    # L 빔(윗변 9번·11번 핀, 짧은 팔 = 진자 축)
    for x in FOOT_X:            # 발(앞에서 본 7칸 빔 끝모습, 틀 밑)
        f.lego(box(x - 3.6, DESK, x + 3.6, -4.0), "beam7", 0.45, 0.9)
    f.path(Point(wx, wy).buffer(16, 64), "none", LC.PRINT_STROKE, 1.0, dash="3 2")
    f.polyline([(wx - 14.3, wy), (wx - 14.3, 92), (0, 112)], C["ink"], 1.0, dash="4 2")
    f.lego(LineString([(wx - 14.3, 90), (0, 110)]).buffer(1.3), "band_yellow", 1.0, 0.6)
    f.pin(0, 112)
    f.printed(mv(rot(wheel_plan(), phi), wx, wy), 0.85)
    for q in crown_pins_local():
        p = rot(Point(*q), phi, 0, 0)
        f.printed(Point(p.x + wx, p.y + wy).buffer(CR, 32), 1.0, "hp2")
    f.axle(wx, wy, phi, key="axle4")
    f.printed(mv(rot(roller_plan(), psi), ax, ay), 1.0, "hp2")
    f.printed(mv(rot(pallet_b_plan(), psi), ax, ay), 1.0)
    g12, _ = _gear(12, 0, 0, psi, "gear12")
    f.lego(mv(g12, ax, ay), "gear12", 0.35, 0.8)
    pend = -psi / GEAR
    g36, _ = _gear(36, 0, 0, pend + 5, "gear36")
    f.lego(mv(g36, *PXY), "gear36", 0.3, 0.8)
    g7, _ = beam(7, 0, 0, -90)
    f.lego(mv(rot(g7, pend, 0, 0), *PXY), "beam7", 0.85, 0.9)
    bob = pol(48.0, -90 + pend, PXY)
    f.line(bob[0], bob[1], bob[0], bob[1] - 8, "dim")
    f.path(box(bob[0] - 9, bob[1] - 40, bob[0] + 9, bob[1] - 8).buffer(2), "#9ca3af", "#374151", 1.0, op=0.8)
    f.text(bob[0], bob[1] - 26, "50 g", "n")
    f.axle(ax, ay, psi, key="axle6")
    f.axle(*PXY, pend, key="axle8")
    X, _ = f.xy(wx, 0)
    f.text(X, f.oy + f.s * 14, title, "t", px=True)


def _chart(f, x0, y0, w, h):
    rows, _, _ = simulate()
    sec = [r for r in rows if 2.0 - 1e-9 <= r[0] <= 4.0 + 1e-9]
    ph0 = sec[0][2]
    f.raw(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="#f8fafc" stroke="#cbd5e1"/>')
    mid = y0 + h * 0.5
    sx = w / 2.0
    pts = " ".join(f"{x0 + (r[0] - 2) * sx:.1f},{mid - r[1] / AMP * h * 0.42:.1f}" for r in sec[::4])
    f.raw(f'<polyline points="{pts}" fill="none" stroke="#64748b" stroke-width="1.4"/>')
    span = max(ph0 - r[2] for r in sec) + 4
    sy = (h - 16) / span
    pts = " ".join(f"{x0 + (r[0] - 2) * sx:.1f},{y0 + h - 8 - (ph0 - r[2] + 2) * sy:.1f}" for r in sec[::2])
    f.raw(f'<polyline points="{pts}" fill="none" stroke="{LC.PRINT_STROKE}" stroke-width="2"/>')
    f.text(x0, y0 - 8, f"회색: 밸런스 각(±{AMP:.0f}°, 진자 ±{AMP / GEAR:.0f}°)  주황: 바퀴가 나아간 각 — 반시계로 갈 때만 이 하나({PITCH:.0f}°), 돌아올 때는 잠깐 빠졌다 제자리", "s", "start", px=True)
    f.text(x0 + w / 2, y0 + h + 14, "시간(진자가 한 번 오가는 동안)", "s", px=True)


def draw():
    out = []
    ev = events()
    f = Fig(880, 700)
    f.text(20, 32, f"{NO} 이중 바퀴(잠금 이 8 + 왕관 이 8) + 롤러 + 팔레트 B", "h", "start", px=True)
    f.at(170, 250, 2.3)
    f.printed(wheel_plan())
    for q in crown_pins_local():
        f.printed(Point(*q).buffer(CR, 32), 1.0, "hp2")
    cross_mark(f, 0, 0)
    f.dimension(-RW, -RW - 6, RW, -RW - 6, f"잠금 이 끝 지름 {2 * RW:.0f}", (0, 15))
    f.label(*pol(RW, 90), 12, RW + 12, f"잠금 이 8개(끝이 시계 방향으로 앞섬)", "start")
    q = crown_pins_local()[0]
    f.label(*q, 30, RW - 2, f"왕관 이(기둥 지름 {2 * CR:.0f}, 높이 {CH:.0f}, 반지름 {RC:.0f} 자리)", "start")
    f.at(560, 170, 4.5)
    f.printed(roller_plan(), 1.0, "hp2")
    cross_mark(f, 0, 0)
    f.label(*pol(ROLL_R - NDEP / 2, NU0), 12, -22, f"홈(깊이 {NDEP:.0f})", "start")
    f.text(0, ROLL_R + 5, f"롤러 반지름 {ROLL_R:.0f}", "s")
    f.at(760, 170, 4.0)
    f.printed(pallet_b_plan(), 1.0)
    cross_mark(f, 0, 0)
    f.text(0, 12, f"팔레트 B(길이 {LB:.0f}, 폭 {BW:.0f})", "s")
    notes(f, 420, [
        f"잠금 이 끝은 롤러 원 안으로 {RW + ROLL_R - DA:.1f} mm 들어가 롤러 테에 얹혀요(쉬는 동안 바퀴가 멈춤). 홈 깊이 {NDEP:.0f} mm.",
        "롤러와 팔레트 B 는 같은 축(십자 구멍)에 끼우고, 조립 그림처럼 홈과 B 의 방향을 맞춰요(B 가 홈보다 30° 쯤 앞).",
        "이중 바퀴는 원판(두께 7.8) 위에 왕관 이가 서 있어 한 번에 뽑혀요.",
    ], x=20)
    _chart(f, 20, 520, 840, 110)
    f.h = 670
    out.append(f.save(f"{NO}-parts.svg", f"{NO} {NAME} 부품 그림"))

    rows, _, _ = simulate()
    r1 = min((r for r in rows if r[0] >= 2.0 and r[3] == "roller"), key=lambda r: abs(r[1] + 20))
    r2 = min((r for r in ev["b_rows"]), key=lambda r: abs(r[1] - 35))
    f = Fig(880, 800)
    f.text(20, 32, f"{NO} 조립 — 앞에서 본 모습(틀은 뒤라 흐리게, 도르래는 틀 안이라 점선)", "h", "start", px=True)
    f.at(50, 470, 2.35)
    _scene(f, r1[1], r1[2], "이 끝이 롤러 홈에 빠져 벽을 밂")
    hole_tag(f, COL_X, 104, "세로 빔 14번", dx=-16, dy=13)
    hole_tag(f, PXY[0], 104, "L 빔", dx=12, dy=-9)
    hole_tag(f, COL_X, 48, "세로 빔 7번", dx=-16, dy=-7)
    f.at(480, 470, 2.35)
    _scene(f, r2[1], r2[2], "왕관 이가 팔레트 B 를 밂(큰 충격)")
    f.label(PXY[0], 120, 92, 150, "36이 기어(진자 축)", "start")
    f.label(COL_X, 92, 100, 118, "롤러·팔레트 B·12이 기어", "start")
    y = notes(f, 520, [
        "층(뒤 → 앞): 도르래(틀 안) → 세로 빔·L 빔 → 바퀴·롤러 → 왕관 이·팔레트 B → 12이·36이 기어 → 2칸 빔 → 7칸 빔(진자). 틀 밑 아랫변 2번·10번에 발(7칸 빔).",
        f"바퀴 축 ~ 밸런스 축 {DA:.0f} mm, 밸런스 축 ~ 진자 축 24 mm(기어 12이 : 36이). 밸런스 각 = 진자 각 × 3(방향 반대).",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "이중 바퀴", "1개", wheel_plan()), ("print", "롤러", "1개", roller_plan()), ("print", "팔레트 B", "1개", pallet_b_plan()),
             ("print", "901 큰 도르래", "1개", CM.pulley_plan("big")), ("buy", "50 g 고리 추", "1개"), ("buy", "끈", "30 cm")])
    out.append(f.save(f"{NO}-assembly.svg", f"{NO} {NAME} 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
def check():
    rows, jam, run = simulate()
    ev = events()
    sec = [r for r in rows if 2.0 - 1e-9 <= r[0] <= 4.0 + 1e-9]
    per = sec[0][2] - sec[-1][2]
    fwd = sec[0][2] - ev["rest2"]
    back_net = ev["rest2"] - sec[-1][2]
    wl = wheel_outline()
    cd = crown_disks()
    ovmax, rd, bd = 0.0, 9e9, 9e9
    tips = [Point(*q) for q in tips_local()]
    tipd = 0.0
    for r in sec[::3]:
        rw, bw = to_wheel(roller_body(), r[1], r[2]), to_wheel(pallet_b_body(), r[1], r[2])
        ovmax = max(ovmax, wl.intersection(rw).area, cd.intersection(bw).area)
        if r[3] == "roller" and r[4] is not None and abs(r[2] - sec[0][2]) < 0.02:
            tipd = max(tipd, min(r[4].distance(q) for q in tips))
    # 쉬는 동안(롤러 테) 바퀴가 꼼짝 않는지: 첫 반 주기 시작 ~ 풀림 직전
    unl = ev["unlock"]
    rest_rows = [r for r in sec if r[0] < unl[0]] if unl else []
    rest_spread = (max(r[2] for r in rest_rows) - min(r[2] for r in rest_rows)) if rest_rows else 9
    b = ev["b_rows"]
    b_span = (b[0][2] - b[-1][2]) if b else 0
    rp, pb = roller_plan(), pallet_b_plan()
    ring = Point(0, 0).buffer(RW - 2.0, 360).exterior.buffer(0.05)
    tooth_w = min(p.length / 2 for p in polys(wl.intersection(ring)) if p.length < 30)
    return [
        ("한 번 오갈 때 바퀴가 이 하나", abs(per - PITCH) < 0.05, f"{per:.3f}° (이 간격 {PITCH:.0f}°)"),
        ("반시계로 갈 때 이 하나, 돌아올 때 0(한쪽에서만 나아감)", abs(fwd - PITCH) < 0.05 and abs(back_net) < 0.05, f"갈 때 {fwd:.2f}°, 돌아올 때 {back_net:+.2f}°"),
        ("걸림·헛돎 없음", not jam and not run, "없음" if not (jam or run) else f"걸림 {jam}, 헛돎 {run}"),
        ("쉬는 동안 바퀴가 꼼짝 않음(롤러 테에 얹힘)", rest_spread < 0.02, f"움직임 {rest_spread:.4f}°"),
        ("풀림: 홈이 이 끝에 오는 밸런스 각", unl is not None and -60 < unl[1] < -20, f"ψ {unl[1]:+.1f}° (진자 {unl[1] / -GEAR:+.1f}°)" if unl else "없음"),
        ("왕관 이가 B 를 미는 구간(큰 충격)", b_span > 8.0 and all(r[1] > 0 for r in b), f"밸런스 {b[0][1]:+.1f}° → {b[-1][1]:+.1f}° 동안 바퀴 {b_span:.1f}°" if b else "없음"),
        ("드롭(툭 떨어지는 각)", all(d["drop"] < 12.0 for d in ev["drops"]), " · ".join(f"{d['drop']:.2f}°(ψ {d['psi']:+.1f}° → {d['who'] or '빈'})" for d in ev["drops"]) or "없음"),
        ("돌아올 때 이 끝이 홈에 빠졌다 밀려 나옴", 0.5 < ev["dip"] < 12.0, f"앞으로 {ev['dip']:.2f}° 갔다 제자리"),
        ("돌아올 때 팔레트 B 가 왕관 이에 걸리지 않음", len(ev["back_b"]) == 0, f"닿은 자리 {len(ev['back_b'])}"),
        ("밸런스가 드롭 뒤에도 여유", b and AMP - b[-1][1] >= 10.0, f"B 를 떠나는 ψ {b[-1][1]:+.1f}°, 흔들림 ±{AMP:.0f}°" if b else ""),
        ("겹침(바퀴 × 롤러·B)", ovmax < 1e-3, f"최대 {ovmax:.5f} mm²"),
        ("쉬는 동안 롤러 테에 닿는 곳은 잠금 이 끝", tipd < 1.0, f"이끝 ~ 닿는 점 {tipd:.2f} mm"),
        ("잠금 이 끝이 롤러 원에 들어간 깊이 < 홈 깊이", RW + ROLL_R - DA + 1.0 <= NDEP, f"{RW + ROLL_R - DA:.1f} < {NDEP:.0f} mm"),
        ("이 간격(이끝, 6 mm 이상)", 2 * math.pi * RW / Z >= 6.0, f"{2 * math.pi * RW / Z:.1f} mm"),
        ("이 굵기(이끝 2 mm 안쪽)", tooth_w >= 2.0, f"{tooth_w:.2f} mm"),
        ("살 두께: 롤러 홈 바닥 ~ 십자 구멍", ROLL_R - NDEP - 2.45 >= 2.0, f"{ROLL_R - NDEP - 2.45:.2f} mm"),
        ("살 두께: 팔레트 B 폭·허브", BW >= 2.0 and min_wall(pb) is None or (min_wall(pb) or 9) >= 2.0, f"폭 {BW:.0f} mm"),
        ("살 두께: 바퀴(창·구멍)", min_wall(wheel_plan()) >= 2.0, f"{min_wall(wheel_plan()):.2f} mm"),
        ("왕관 이 끝 ~ 기어 층", T - CH >= 0.5, f"{T - CH:.1f} mm"),
        ("기어 맞물림 거리 = (12 + 36)/2", abs(math.dist(AXY, PXY) - 24.0) < 1e-6, f"{math.dist(AXY, PXY):.0f} mm"),
        ("바퀴 아래 ~ 책상(발 빔 아랫면)", AXY[1] + W[1] - RW - DESK >= 3.0, f"{AXY[1] + W[1] - RW - DESK:.1f} mm"),
    ] + stand_rows()
