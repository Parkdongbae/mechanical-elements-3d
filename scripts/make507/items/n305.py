# 305 외핀 추 탈진기 — 탈진 바퀴는 아주 작은 원판에 치우친 핀 하나뿐. 진자가 한 번 칠 때마다 반 바퀴씩 돌며
# 팔레트의 세운 면에 충격을 주고, 가로 면은 힘을 주지 않는 '죽은 면'이다(원문).
# 여기서는 원판 대신 상자의 2칸 빔(한쪽 십자 구멍)을 축에 끼우고 둥근 구멍에 핀(검정)을 꽂아 치우친 핀으로 쓴다(CSV: 편심 핀은 레고로 됨).
# 진자 판(출력)의 둥근 창 안 오른쪽 위 덩이 UR 과 왼쪽 아래 덩이 LL 이 팔레트다. 핀이 가로 면(UR 아랫면·LL 윗면)에 걸린 동안은
# 진자가 흔들려도 핀이 꼼짝 않는다(가로 면은 매단 곳 S 중심 원호). 걸림이 풀리면 핀이 세운 면을 옆으로 밀어 진자에 힘을 주고 반 바퀴 돈다.
# 설계표: docs/mm507-sheets/305.md (UR 아랫면은 O 아래, LL 윗면은 O 위 — 판화와 높이를 바꿔야 세운 면을 밀 수 있음)
# 받침: 11×15 틀을 세우고 15칸 빔 기둥을 틀 아랫변·윗변 7번 줄에 세움. 매단 곳 S = 기둥 15번(틀 윗변 7번과 같은 구멍), 핀 축 O = 기둥 10번(S 아래 40).
#   틀 구멍(Studio 자료 39790): 11×15 틀은 네 변 홀수 번만 앞뒤로 뚫리고 짝수 번은 옆 구멍이라, 전에 쓰던 윗변 6번(S 축)·왼변·오른변 10번(가로 빔)·
#   윗변 10번(고무줄 핀)을 쓸 수 없다. 303 처럼 기둥을 세워 S·O 를 모두 기둥 구멍에 두고(틀은 한 칸 왼쪽으로 옮긴 셈 — S ~ O 거리 그대로), 고무줄 핀은 윗변 11번.
#   세운 틀이 넘어지지 않게 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂아 7칸 빔 두 개를 앞뒤로 눕혀 발로 단다.
#   판 위 귀(O 위 38 까지)가 S 축 부시와 같은 층이 되지 않게, S 축의 판 층은 비워 둔다(판이 2칸 빔 앞면에 닿아 앞뒤 자리가 정해짐).
# 계산: 진자 각은 ψ(t) = 9°·sin(πt), 핀 각은 매 순간 「판에 닿을 때까지 반시계로 돈 각」을 겹침(핀 원 ~ 판 거리)으로 구한다.
import math
from functools import lru_cache

import common as CM
import holes as HOL
import parts as P
from draw import *  # noqa: F401,F403

NO = 305
NAME = "외핀 추 탈진기"

LP = 5 * STUD               # S ~ O 40
SXY = (48.0, 112.0)         # 매단 곳 S = 기둥 15번 = 틀 윗변 7번(앞뒤로 뚫린 구멍)
OXY = (48.0, 72.0)          # 핀 축 O = 기둥 10번
BAND_PIN = (80.0, 112.0)    # 고무줄 핀 = 틀 윗변 11번(오른쪽 위 모서리)
A = STUD                    # 핀 길 반지름 8(2칸 빔 구멍 사이)
PR = 2.4                    # 핀 반지름(레고 핀 지름 4.8)
X0 = 5.0                    # 세운 면 x(UR 왼면 +X0, LL 오른면 −X0)
Y0 = 2.4                    # 가로 면 높이(UR 아랫면 O 아래 Y0, LL 윗면 O 위 Y0) — 둘 다 S 중심 원호
RW = 18.0                   # 둥근 창 반지름
EDGE = 6.0                  # 창 둘레 판 살
EARS = (24.0, 32.0)         # 판 위 귀: 3칸 빔 3·2번을 거는 핀 구멍(O 에서 위로)
EAR_R = 5.0                 # 위 귀 둘레 반지름(꼭대기 O 위 37 — S 축 아래 끝 37.6 과 0.6 띄움)
BOB_HOLE = -24.0            # 판 아래 귀: 추를 거는 구멍
AMP = 9.0


def pol(r, deg, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(math.radians(deg)), c[1] + r * math.sin(math.radians(deg)))


def _ang(x, y):
    return math.degrees(math.atan2(y, x))


S = (0.0, LP)


# ═════════════ 진자 판 ═════════════
def _disc_s(r):
    return Point(*S).buffer(r, 720)


@lru_cache(None)
def pallet_ur():
    """UR: x ≥ X0, S 에서 LP + Y0 안쪽(아랫면이 S 중심 원호), 창 안"""
    return box(X0, -RW - 2, RW + 2, RW + 2).intersection(_disc_s(LP + Y0)).intersection(Point(0, 0).buffer(RW + 1.0, 180))


@lru_cache(None)
def pallet_ll():
    """LL: x ≤ −X0, S 에서 LP − Y0 바깥(윗면이 S 중심 원호), 창 안"""
    return box(-RW - 2, -RW - 2, -X0, RW + 2).difference(_disc_s(LP - Y0)).intersection(Point(0, 0).buffer(RW + 1.0, 180))


@lru_cache(None)
def window():
    return Point(0, 0).buffer(RW, 180).difference(pallet_ur()).difference(pallet_ll())


@lru_cache(None)
def plate_body():
    disc = Point(0, 0).buffer(RW + EDGE, 180)
    ear = unary_union([box(-EAR_R, RW, EAR_R, EARS[1]), Point(0, EARS[1]).buffer(EAR_R, 48)])   # 위 끝이 S 축(O 위 40)에 닿지 않게 반지름 5
    bob = unary_union([box(-6, BOB_HOLE, 6, -RW), Point(0, BOB_HOLE).buffer(6.0, 48)])
    return unary_union([disc, ear, bob]).buffer(2.0, 16).buffer(-2.0, 16).difference(window())


@lru_cache(None)
def plate_plan():
    return plate_body().difference(unary_union([P.round_hole(0, y) for y in EARS + (BOB_HOLE,)]))


def faces():
    """(UR 가로 면, UR 세운 면, LL 가로 면, LL 세운 면) 선 — O 원점, 쉼"""
    ur = pallet_ur()
    xs = [X0 + (RW - X0) * i / 40 for i in range(41)]
    ur_dead = LineString([(x, S[1] - math.sqrt((LP + Y0) ** 2 - x * x)) for x in xs if Point(x, S[1] - math.sqrt((LP + Y0) ** 2 - x * x)).distance(Point(0, 0)) <= RW])
    ll_dead = LineString([(-x, S[1] - math.sqrt((LP - Y0) ** 2 - x * x)) for x in xs if Point(-x, S[1] - math.sqrt((LP - Y0) ** 2 - x * x)).distance(Point(0, 0)) <= RW])
    yk = S[1] - math.sqrt((LP + Y0) ** 2 - X0 * X0)
    ur_imp = LineString([(X0, yk), (X0, math.sqrt(RW * RW - X0 * X0))])
    yl = S[1] - math.sqrt((LP - Y0) ** 2 - X0 * X0)
    ll_imp = LineString([(-X0, yl), (-X0, -math.sqrt(RW * RW - X0 * X0))])
    del ur
    return ur_dead, ur_imp, ll_dead, ll_imp


def psi_of(t):
    return AMP * math.sin(math.pi * t)


# ═════════════ 움직임 계산 ═════════════
def pin_center(phi):
    return pol(A, phi)


def to_plate(pt, psi):
    """세계(O 원점) 점을 판 좌표(쉼)로: S 둘레로 −ψ"""
    c, s = math.cos(math.radians(-psi)), math.sin(math.radians(-psi))
    x, y = pt[0] - S[0], pt[1] - S[1]
    return (S[0] + c * x - s * y, S[1] + s * x + c * y)


def _overlap_fn():
    pb = plate_body()

    def ov(phi, psi):
        return pb.distance(Point(*to_plate(pin_center(phi), psi))) < PR
    return ov


def run_escapement(overlap, sgn, phi0, t1, dt, max_adv, back_max=12.0, scan=0.5):
    """진자 각 ψ(t) 를 시간표로 주고, 핀은 늘 sgn 쪽으로 돌려 한다고 보고 매 순간
    겹치면(판이 핀을 밀면) 뒤로 물러나고, 아니면 판에 닿을 때까지 앞으로 돈다. [(t, ψ, φ)], 걸림, 헛돎"""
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
                for _ in range(14):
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
                for _ in range(14):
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
    """t 0~4.6. [(t, ψ, φ, 닿은 팔레트, 닿은 면 'dead'|'corner'|'impulse')], 걸림, 헛돎. φ 는 반시계가 +"""
    ov = _overlap_fn()
    phi0 = -40.0
    while ov(phi0, psi_of(0.0)):
        phi0 -= 0.5
    log, jam, run = run_escapement(ov, +1, phi0, 4.6, 0.002, 360.0)
    ur, ll = pallet_ur(), pallet_ll()
    urd, uri, lld, lli = faces()
    rows = []
    for t, psi, phi in log:
        q = Point(*to_plate(pin_center(phi), psi))
        who, face = "", ""
        for nm, pal, dead, imp in (("UR", ur, urd, uri), ("LL", ll, lld, lli)):
            if pal.distance(q) < PR + 0.02:
                who = nm
                from shapely.ops import nearest_points
                cp = nearest_points(pal, q)[0]
                dd, di = dead.distance(cp), imp.distance(cp)
                face = "corner" if dd < 0.05 and di < 0.05 else ("dead" if dd < di else "impulse")
                break
        rows.append((t, psi, phi, who, face))
    return tuple(rows), jam, run


def events():
    rows, _, _ = simulate()
    sec = [r for r in rows if 2.0 - 1e-9 <= r[0] <= 4.0 + 1e-9]
    segs = []
    for r in sec:
        key = (r[3], r[4])
        if not segs or segs[-1]["key"] != key:
            segs.append(dict(key=key, t0=r[0], psi0=r[1], phi0=r[2], phis=[]))
        segs[-1]["phis"].append(r[2])
        segs[-1]["t1"], segs[-1]["psi1"], segs[-1]["phi1"] = r[0], r[1], r[2]
    return segs


# ═════════════ 레고·조립 ═════════════
PARTS = [
    dict(file=f"{NO}-window-plate.stl", label="창 뚫린 진자 판(팔레트 UR·LL)", count=1, make=lambda: CM.layers([(plate_plan(), 0, T)]),
         probe=[(0, EARS[0]), (0, EARS[1]), (0, BOB_HOLE)]),
]

GUIDE = dict(
    principle=("축에 끼운 2칸 빔 끝의 핀 하나가 탈진 바퀴예요. 진자 판의 둥근 창 안에 오른쪽 위 덩이 UR 과 왼쪽 아래 덩이 LL 이 있어요. "
               "핀이 덩이의 가로 면(UR 아랫면·LL 윗면)에 걸려 있는 동안은 진자가 흔들려도 핀이 꼼짝 않아요(가로 면은 매단 곳을 중심으로 한 원호라 핀을 밀지 않는 '죽은 면'). "
               "진자가 비켜나 걸림이 풀리면 핀이 덩이의 세운 면을 옆으로 밀어 진자에 힘을 주고, 반 바퀴 돌아 다른 덩이의 가로 면에 걸려요. 진자가 한 번 칠 때마다 반 바퀴(180°)예요."),
    lego=[("frame11x15", 1, "세운 받침"), ("beam15", 1, "기둥(S·O 축)"), ("beam2", 1, "치우친 핀을 단 팔(원판 대신)"), ("beam3_yellow", 1, "판을 매다는 빔"),
          ("axle6", 1, "매단 곳 S 축"), ("axle4", 1, "핀 축"), ("bush", 3),
          ("pin", 7, "기둥 아래 1·외핀 1·판 2·고무줄 걸이 1·발 2"), ("beam7", 2, "발"), ("band_white", 1, "핀을 돌리는 힘")],
    buy=[("50 g 고리 추", "1개(진자 추)"), ("끈", "30 cm")],
    steps=[
        "11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요. 윗변·아랫변 구멍은 왼쪽부터 1~11번이고, 홀수 번만 앞뒤로 뚫려 있어요. 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래로 꽂고 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 끼워 발로 써요. "
        "15칸 빔(검정)을 틀 앞에 세로로 대고 1번 구멍을 틀 아랫변 7번에 핀(검정)으로 꽂아요(빔 15번이 틀 윗변 7번과 겹치고, 빔 10번이 핀 축 O).",
        "2칸 빔(하늘색)의 둥근 구멍에 핀(검정)을 앞으로 반만 나오게 꽂아요 — 이것이 외핀이에요. 4칸 축(검정)을 뒤에서 부시(연회색) → 901 큰 도르래(틀 안 빈칸) → 기둥 10번 → 2칸 빔 십자 구멍 차례로 꽂아요.",
        "진자 판을 핀이 창 안에 들어가게 2칸 빔 앞에 대고, 판 위 귀의 두 구멍에 3칸 빔(노랑)의 3번·2번 구멍을 핀으로 달아요(빔이 판 앞).",
        "6칸 축(빨강)을 뒤에서 틀 윗변 7번 → 기둥 15번 → 부시 1개 → (판 높이는 비움) → 3칸 빔 1번 구멍 → 부시 차례로 꽂아 판이 매달리게 해요. 판 아래 귀 구멍에 50 g 추를 걸어요.",
        "끈을 도르래에 묶어 앞에서 볼 때 시계 방향으로 3바퀴 감고(끈이 도르래 오른쪽에서 위로 나가게), 끝을 흰 고무줄(약한 것)에 묶어 틀 윗변 11번 구멍에 뒤로 꽂은 핀에 걸어요. 판을 흔들어 핀이 반 바퀴씩 도는 것을 봐요.",
    ],
    ask=["핀이 가로 면에 걸려 있을 때 진자를 손으로 조금 더 밀어 보세요. 핀이 움직이나요? 왜 '죽은 면'이라고 할까요?",
         "진자가 열 번 칠 때 핀은 몇 바퀴 돌까요?"],
    note="판은 넓은 면을 바닥에 눕혀 지지대 없이 뽑아요(두께 7.8). 외핀과 원판은 상자의 2칸 빔과 핀으로 써서 뽑을 것은 판 하나예요.",
    common=["901"],
    simplify=["책의 작은 원판 대신 2칸 빔(한쪽 십자 구멍)에 핀을 꽂아 치우친 핀으로 썼어요(핀 길 반지름 8). 하는 일은 같아요.",
              "판화는 왼쪽 위 칸 바닥이 오른쪽 아래 칸 천장보다 낮게 그려져 있지만, 그대로면 핀이 세운 면을 밀 수 없어요. 설계표대로 UR 아랫면을 축 O 아래, LL 윗면을 O 위에 두었어요.",
              "가로 면은 눈에는 곧아 보이지만 매단 곳 S 를 중심으로 한 원호로 깎았어요(그래야 걸린 동안 핀이 정확히 멈춰요).",
              "판화의 병 모양 판 대신 둥근 판에 위·아래 귀를 달아, 위는 3칸 빔으로 매달고 아래에 추를 걸었어요. 진자 흔들림은 ±9° 로 책보다 커요(핀이 굵어 세운 면을 미는 길이 길어서).",
              "책의 태엽통 대신 도르래에 감은 끈을 약한 흰 고무줄이 당겨 핀을 돌려요."],
)


# ═════════════ 조립 자리(입체·단계 그림용) ═════════════
# 틀 좌표 mm: x 오른쪽(= 위 그림 x), y 뒤(앞 = −y), z 위(= 위 그림 y). 세운 틀 [y 0, 8], 구멍 (0, 0) = 왼쪽 아래 모서리.
# 층(뒤 → 앞): 핀 축 뒤 부시 [8, 16] → 틀·도르래 [0, 8] → 기둥(15칸 빔) [−8, 0] → 2칸 빔(외핀 팔)·S 축 부시 [−16, −8]
#   → 진자 판 [−23.8, −16](외핀 앞 끝 −24 가 창 안) → 3칸 빔 [−32, −24] → S 축 앞 부시 [−40, −32].
FRAME = HOL.Frame("frame11x15", at=(0.0, 4.0, 0.0), i="+x", j="+z")   # 세운 11×15 틀(구멍 축 y), 윗변 7번 = (48, 4, 112)
COL_X = SXY[0]                      # 기둥 줄 x 48(틀 아랫변·윗변 7번)
Y_BB = (8.0, 16.0)                  # 핀 축 뒤 부시
Y_PUL = (0.1, 7.9)                  # 901 큰 도르래(틀 안 빈칸)
Y_B2 = (-16.0, -8.0)                # 2칸 빔(외핀 팔)
Y_SB = (-16.0, -8.0)                # S 축 부시(기둥 앞)
Y_PL = (-16.0 - T, -16.0)           # 진자 판(출력, 두께 7.8)
Y_B3 = (-32.0, -24.0)               # 3칸 빔(판을 매닮)
Y_BF = (-40.0, -32.0)               # S 축 앞 부시
AX4_Y = (16.0, -16.0)               # 4칸 축: 뒤 부시 ~ 2칸 빔 앞면
AX6_Y = (8.0, -40.0)                # 6칸 축: 틀 뒷면 ~ 앞 부시 앞면
PIN_O_Y = (-24.0, -8.0)             # 외핀: 2칸 빔에 반, 앞으로 반(판 창 안)
PIN_E_Y = (-32.0, -16.0)            # 판 귀 핀: 3칸 빔 + 판
FOOT_N = (2, 10)                    # 발 핀: 아랫변 2번·10번(위아래로 뚫린 옆 구멍)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)
FOOT_YC = 4.0
FOOT_Y = (FOOT_YC - 5 * STUD, FOOT_YC + STUD)     # 7칸 빔 끝 구멍 y −36 ~ 12 (핀이 앞에서 6번째 구멍)
FOOT_Z = -8.0                       # 발 빔 가운데(틀 아랫면 −4 바로 밑)
DESK = -12.0                        # 책상 = 발 빔 아랫면


def show_pose():
    """그림·겹침 검사 자세: 진자가 가운데(ψ 0)를 지날 때(두 번째 주기 시작) — (ψ, φ)"""
    rows, _, _ = simulate()
    r = min(rows, key=lambda q: abs(q[0] - 2.0))
    return r[1], r[2]


def _front(m, cx, cz, y_back):
    """평면 모양(제 x, y, 두께 z 0~)을 앞에서 보이게 세움: 제 (u, v, w) → (cx + u, y_back − w, cz + v) (돌림, 거울 아님)"""
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (cx, y_back, cz)))


def plate_at(psi):
    """진자 판(O 원점 평면을 S 둘레로 ψ 돌림)"""
    return _front(CM.layers([(rot(plate_plan(), psi, *S), 0, T)]), OXY[0], OXY[1], Y_PL[1])


def pulley_at(phi):
    c, s = math.cos(math.radians(phi)), math.sin(math.radians(phi))
    return _front(CM.pulley("big").transform(CM.mat([[c, -s, 0], [s, c, 0], [0, 0, 1]])), OXY[0], OXY[1], Y_PUL[1])


def pin_o_at(phi):
    """외핀 가운데 (x, z) — 2칸 빔 둥근 구멍"""
    p = pin_center(phi)
    return OXY[0] + p[0], OXY[1] + p[1]


def ear_pins_at(psi):
    out = []
    for y in EARS:
        q = rot(Point(0, y), psi, *S)
        out.append((OXY[0] + q.x, OXY[1] + q.y))
    return out


def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향)"""
    return [("기둥 아래 핀", ("아랫변", 7), "y"), ("S 축(6칸 축)", ("윗변", 7), "y"), ("고무줄 핀", ("윗변", 11), "y"),
            ("발 핀 왼쪽", ("아랫변", FOOT_N[0]), "z"), ("발 핀 오른쪽", ("아랫변", FOOT_N[1]), "z")]


def _beam_xz(c0, deg, n, y0, y1):
    """x–z 면에 누운 곧은 빔(구멍 축 y): 1번 구멍 c0(x, z), deg 쪽으로 n 칸, 두께 y0~y1"""
    import solids as SD
    L = (n - 1) * STUD
    m = SD.box((-3.6, y0, -3.6), (L + 3.6, y1, 3.6))
    for j in range(n):
        m = m - SD.cylinder((j * STUD, y0 - 1, 0), (j * STUD, y1 + 1, 0), 2.45, 24)
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    return m.transform([[c, 0, -s, c0[0]], [0, 1, 0, 0], [s, 0, c, c0[1]]])


def _axle_y(x, z, y0, y1, deg=0.0):
    """y 방향 십자 축(팔 4.8 × 1.8, 바깥 r 2.4 로 깎음)"""
    import solids as SD
    lo, hi = min(y0, y1), max(y0, y1)
    cr = SD.box((-2.4, -0.9, 0), (2.4, 0.9, hi - lo)) + SD.box((-0.9, -2.4, 0), (0.9, 2.4, hi - lo))
    cr = cr ^ SD.cylinder((0, 0, 0), (0, 0, hi - lo), 2.4, 32)
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    return cr.transform([[c, -s, 0, x], [0, 0, -1, hi], [s, c, 0, z]])


def solids_at(psi, phi):
    """[(이름, 입체)] — 레고는 실제 구멍 방향대로, 출력 부품은 조립 자리"""
    import solids as SD
    sx, sz = SXY
    ox, oz = OXY
    out = [("틀", SD.frame(FRAME)),
           ("기둥 15칸 빔", _beam_xz((COL_X, 0.0), 90.0, 15, -8.0, 0.0)),
           ("기둥 아래 핀", SD.cylinder((COL_X, 8, 0), (COL_X, -8, 0), 2.4)),
           ("901 큰 도르래", pulley_at(phi)), ("4칸 축", _axle_y(ox, oz, *AX4_Y, deg=phi)),
           ("핀 축 뒤 부시", SD.tube((ox, Y_BB[0], oz), (ox, Y_BB[1], oz), 3.6)),
           ("2칸 빔(외핀 팔)", _beam_xz((ox, oz), phi, 2, *Y_B2))]
    px, pz = pin_o_at(phi)
    out += [("외핀", SD.cylinder((px, PIN_O_Y[1], pz), (px, PIN_O_Y[0], pz), 2.4)),
            ("진자 판", plate_at(psi)),
            ("6칸 축(S)", _axle_y(sx, sz, *AX6_Y, deg=psi)),
            ("S 축 부시", SD.tube((sx, Y_SB[0], sz), (sx, Y_SB[1], sz), 3.6)),
            ("3칸 빔", _beam_xz((sx, sz), -90.0 + psi, 3, *Y_B3)),
            ("S 축 앞 부시", SD.tube((sx, Y_BF[0], sz), (sx, Y_BF[1], sz), 3.6)),
            ("고무줄 핀", SD.cylinder((BAND_PIN[0], 0, BAND_PIN[1]), (BAND_PIN[0], 16, BAND_PIN[1]), 2.4))]
    for j, (ex, ez) in enumerate(ear_pins_at(psi)):
        out.append((f"판 귀 핀 {j + 1}", SD.cylinder((ex, PIN_E_Y[1], ez), (ex, PIN_E_Y[0], ez), 2.4)))
    for x in FOOT_X:
        out.append((f"발 핀 x{x:.0f}", SD.cylinder((x, FOOT_YC, 4.0), (x, FOOT_YC, -12.0), 2.4)))
        out.append((f"발 7칸 빔 x{x:.0f}", SD.box((x - 3.6, FOOT_Y[0] - 3.6, FOOT_Z - 4), (x + 3.6, FOOT_Y[1] + 3.6, FOOT_Z + 4))
                    - SD.cylinder((x, FOOT_YC, FOOT_Z - 5), (x, FOOT_YC, FOOT_Z + 5), 2.45)))
    return out


def overlaps():
    """두 자세(가운데, 진자 끝)에서 모든 짝의 겹친 부피"""
    rows, _, _ = simulate()
    poses = [show_pose(), min(((r[1], r[2]) for r in rows if r[0] >= 2.0), key=lambda q: -q[0])]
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
    bob = sum(Y_PL) / 2                  # 진자 판·추 y
    f0, f1 = FOOT_Y[0] - 3.6, FOOT_Y[1] + 3.6
    ear_top = OXY[1] + EARS[1] + EAR_R
    return [
        FRAME.check_row(inserts()),
        ("레고·출력 부품끼리 겹치지 않음(두 자세, 입체)", not bad,
         "; ".join(bad[:6]) if bad else f"짝 {n}번 재어 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("4칸 축 32 = 뒤 부시 + 도르래(틀 안) + 기둥 + 2칸 빔", abs(AX4_Y[0] - AX4_Y[1] - 4 * STUD) < 1e-9 and AX4_Y[1] == Y_B2[0],
         f"축 y {AX4_Y[0]:.0f} ~ {AX4_Y[1]:.0f}"),
        ("6칸 축 48 = 틀 + 기둥 + 부시 + (판 층 빔) + 3칸 빔 + 앞 부시", abs(AX6_Y[0] - AX6_Y[1] - 6 * STUD) < 1e-9 and AX6_Y[1] == Y_BF[0] and AX6_Y[0] == 8.0,
         f"축 y {AX6_Y[0]:.0f} ~ {AX6_Y[1]:.0f}"),
        ("S 축 부시는 판 층 밖, 판 위 귀 꼭대기 ~ S 축(반지름 2.4)", Y_SB[0] >= Y_PL[1] - 1e-9 and SXY[1] - 2.4 - ear_top >= 0.5,
         f"부시 y {Y_SB[0]:.0f} ~ {Y_SB[1]:.0f}, 판 y {Y_PL[0]:.1f} ~ {Y_PL[1]:.0f}, 귀 꼭대기 z {ear_top:.0f}(축까지 {SXY[1] - 2.4 - ear_top:.1f} mm)"),
        ("외핀 16 = 2칸 빔 + 판 창 안(앞 끝이 판 앞면 안쪽)", abs(PIN_O_Y[1] - PIN_O_Y[0] - 2 * STUD) < 1e-9 and PIN_O_Y[0] <= Y_PL[0] + 0.3,
         f"핀 y {PIN_O_Y[0]:.0f} ~ {PIN_O_Y[1]:.0f}, 판 앞면 {Y_PL[0]:.1f}"),
        ("판 귀 핀 16 = 3칸 빔 + 판", abs(PIN_E_Y[1] - PIN_E_Y[0] - 2 * STUD) < 1e-9 and PIN_E_Y[0] == Y_B3[0], f"y {PIN_E_Y[0]:.0f} ~ {PIN_E_Y[1]:.0f}"),
        ("발: 7칸 빔 둘이 앞뒤로 받쳐 서 있음(앞 끝 ~ 진자 판·추)", f0 <= bob - 10.0 and f1 >= 12.0 and FOOT_X[1] - FOOT_X[0] >= 4 * STUD
         and FOOT_X[0] - 3.6 <= COL_X <= FOOT_X[1] + 3.6,
         f"발 y {f0:.1f} ~ {f1:.1f}(틀 y 0 ~ 8, 진자 판·추 y {bob:.0f}), 두 발 x {FOOT_X[0]:.0f}·{FOOT_X[1]:.0f}(진자 x {COL_X:.0f})"),
    ]


# ═════════════ 그림 ═════════════
def _scene(f, psi, phi, title):
    sx, sy = SXY
    ox, oy = OXY
    fr, bot, left, right, top = frame(11, 15, 0, 0)
    f.lego(fr, "frame11x15", 0.3, 0.8, dash="4 2")
    hole_numbers(f, top, dy=6.2)
    for x in FOOT_X:            # 발(앞에서 본 7칸 빔 끝모습, 틀 밑)
        f.lego(box(x - 3.6, DESK, x + 3.6, -4.0), "beam7", 0.45, 0.9)
    g, pts = beam(15, COL_X, 0, 90)
    f.lego(g, "beam15", 0.45, 0.8)
    hole_numbers(f, pts, dx=-6.8, dy=-1.2, every=2)
    f.path(Point(ox, oy).buffer(16, 64), "none", LC.PRINT_STROKE, 1.0, dash="3 2")
    bpx, bpy = BAND_PIN
    f.polyline([(ox + 14.3, oy), (ox + 14.3, 96), (bpx, bpy)], C["ink"], 1.0, dash="4 2")
    f.lego(LineString([(ox + 14.3, 98), (bpx - 1, bpy - 2)]).buffer(1.1), "band_white", 1.0, 0.6)
    f.pin(bpx, bpy)
    g2, _ = beam(2, 0, 0, phi)
    f.lego(mv(g2, ox, oy), "beam2", 0.9, 0.9)
    f.axle(ox, oy, phi, key="axle4")
    f.printed(mv(rot(plate_plan(), psi, *S), ox, oy), 0.8)
    pc = pin_center(phi)
    f.pin(pc[0] + ox, pc[1] + oy)
    g3, _ = beam(3, 0, 0, -90)
    f.lego(mv(rot(g3, psi, 0, 0), sx, sy), "beam3_yellow", 0.9, 0.9)
    for y in EARS:
        q = rot(Point(0, y), psi, *S)
        f.pin(q.x + ox, q.y + oy)
    f.axle(sx, sy, psi, key="axle6")
    kb = rot(Point(0, BOB_HOLE), psi, *S)
    bx, by = kb.x + ox, kb.y + oy
    f.line(bx, by, bx, by - 8, "dim")
    f.path(box(bx - 8, by - 36, bx + 8, by - 8).buffer(2), "#9ca3af", "#374151", 1.0, op=0.8)
    f.text(bx, by - 22, "50 g", "n")
    X, _ = f.xy(ox, 0)
    f.text(X, f.oy + f.s * 14, title, "t", px=True)


def _chart(f, x0, y0, w, h):
    rows, _, _ = simulate()
    sec = [r for r in rows if 2.0 - 1e-9 <= r[0] <= 4.0 + 1e-9]
    ph0 = sec[0][2]
    f.raw(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="#f8fafc" stroke="#cbd5e1"/>')
    mid = y0 + h * 0.5
    sx = w / 2.0
    pts = " ".join(f"{x0 + (r[0] - 2) * sx:.1f},{mid - r[1] / AMP * h * 0.42:.1f}" for r in sec[::8])
    f.raw(f'<polyline points="{pts}" fill="none" stroke="#64748b" stroke-width="1.4"/>')
    sy = (h - 16) / 370.0
    pts = " ".join(f"{x0 + (r[0] - 2) * sx:.1f},{y0 + h - 8 - (r[2] - ph0 + 5) * sy:.1f}" for r in sec[::4])
    f.raw(f'<polyline points="{pts}" fill="none" stroke="{LC.PRINT_STROKE}" stroke-width="2"/>')
    f.text(x0, y0 - 8, f"회색: 진자 각(±{AMP:.0f}°)  주황: 핀이 반시계로 돈 각(한 번 오갈 때 360°) — 평평한 곳 = 가로 면에 걸려 꼼짝 않음", "s", "start", px=True)
    f.text(x0 + w / 2, y0 + h + 14, "시간(진자가 한 번 오가는 동안)", "s", px=True)


def draw():
    out = []
    segs = events()
    urd, uri, lld, lli = faces()
    f = Fig(880, 700)
    f.text(20, 32, f"{NO} 창 뚫린 진자 판(팔레트 UR·LL) — 1개 뽑기(두께 7.8)", "h", "start", px=True)
    f.at(250, 250, 4.2)
    f.printed(plate_plan(), 1.0, "hp")
    for ln, col in ((urd, C["red"]), (lld, C["red"]), (uri, C["blue"]), (lli, C["blue"])):
        f.polyline(list(ln.coords), col, 2.4)
    f.path(Point(0, 0).buffer(A, 64), "none", C["dim"], 0.8, dash="3 2")
    f.path(Point(*pin_center(-25)).buffer(PR, 32), "#111827", "#111827", 0.8, op=0.8)
    f.label(RW * 0.7, -Y0 - 0.5, 34, -18, "UR 아랫면(가로 면, 죽은 면)", "start")
    f.label(X0, 6, 34, 10, "UR 세운 면(충격)", "start")
    f.label(-RW * 0.7, Y0 + 0.5, -34, 18, "LL 윗면(가로 면)", "end")
    f.label(-X0, -6, -34, -12, "LL 세운 면(충격)", "end")
    f.label(0, EARS[1], 14, EARS[1] + 6, "3칸 빔을 거는 핀 구멍 2", "start")
    f.label(0, BOB_HOLE, 14, BOB_HOLE - 6, "추를 거는 구멍", "start")
    f.text(0, -RW - EDGE - 18, f"점선: 핀 길(반지름 {A:.0f}), 검정: 외핀(지름 {2 * PR:.1f})", "s")
    lockr = [s for s in segs if s["key"][1] == "dead"]
    notes(f, 450, [
        f"가로 면(빨강)은 매단 곳 S 중심 원호: UR 아랫면 반지름 {LP + Y0:.0f}(O 아래 {Y0:.0f}), LL 윗면 반지름 {LP - Y0:.0f}(O 위 {Y0:.0f}).",
        f"세운 면(파랑)은 O 에서 좌우 {X0:.1f} mm. 핀이 이 면을 옆으로 밀어 진자에 힘을 줘요.",
        "걸려 멈춘 진자 각: " + " · ".join(f"{s['key'][0]} ψ {s['psi0']:+.1f}° → {s['psi1']:+.1f}°" for s in lockr) + ".",
    ], x=20)
    _chart(f, 20, 548, 840, 100)
    f.h = 690
    out.append(f.save(f"{NO}-parts.svg", f"{NO} {NAME} 부품 그림"))

    rows, _, _ = simulate()
    r1 = min((r for r in rows if r[0] >= 2.0 and r[3] == "LL" and r[4] == "dead"), key=lambda r: abs(r[1] - AMP))
    r2 = min((r for r in rows if r[0] >= 2.0 and r[3] == "UR" and r[4] == "impulse"), key=lambda r: abs(r[0] - 2.3))
    f = Fig(880, 780)
    f.text(20, 32, f"{NO} 조립 — 앞에서 본 모습(틀은 뒤라 흐리게, 도르래는 가로 빔 뒤라 점선)", "h", "start", px=True)
    f.at(60, 430, 2.4)
    _scene(f, r1[1], r1[2], f"진자 오른쪽 끝(+{AMP:.0f}°): 핀이 LL 윗면에 걸림")
    hole_tag(f, SXY[0], 112, "15번(윗변 7번)", dx=19, dy=-11)
    hole_tag(f, OXY[0], 72, "기둥 10번", dx=-14, dy=-9)
    f.at(490, 430, 2.4)
    _scene(f, r2[1], r2[2], "핀이 UR 세운 면을 미는 중")
    f.label(*BAND_PIN, 92, 128, "윗변 11번 핀에 흰 고무줄", "start")
    y = notes(f, 500, [
        "층(뒤 → 앞): 틀(도르래는 틀 안) → 기둥(15칸 빔) → 2칸 빔(외핀) → 진자 판(핀이 창 안) → 3칸 빔(판을 매닮). 추는 판 아래 귀. 발: 아랫변 2번·10번 아래 7칸 빔.",
        f"S 축 6칸 축 = 기둥 15번(틀 윗변 7번과 같은 구멍), 핀 축 4칸 축 = 기둥 10번. S ~ O {LP:.0f} mm.",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "창 뚫린 진자 판", "1개", plate_plan()),
             ("print", "901 큰 도르래", "1개", CM.pulley_plan("big")), ("buy", "50 g 고리 추", "1개"), ("buy", "끈", "30 cm")])
    out.append(f.save(f"{NO}-assembly.svg", f"{NO} {NAME} 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
def check():
    rows, jam, run = simulate()
    segs = events()
    sec = [r for r in rows if 2.0 - 1e-9 <= r[0] <= 4.0 + 1e-9]
    per = sec[-1][2] - sec[0][2]

    def phi_at(t):
        return min(rows, key=lambda r: abs(r[0] - t))[2]
    halves = [phi_at(3.0) - phi_at(2.0), phi_at(4.0) - phi_at(3.0)]
    pb = plate_body()
    ovmin, free = 9e9, 9e9
    ur, ll = pallet_ur(), pallet_ll()
    for r in sec[::5]:
        q = Point(*to_plate(pin_center(r[2]), r[1]))
        ovmin = min(ovmin, pb.distance(q) - PR)
        if r[3]:
            other = ll if r[3] == "UR" else ur
            free = min(free, other.distance(q) - PR)
    back = sum(max(0.0, sec[i - 1][2] - sec[i][2]) for i in range(1, len(sec)))
    dead = [s for s in segs if s["key"][1] == "dead"]
    imp = [s for s in segs if s["key"][1] == "impulse"]
    spread = max((max(s["phis"]) - min(s["phis"]) for s in dead), default=9.0)
    leave = [s for s in imp]
    pp = plate_plan()
    # 창 안에서 핀이 판 둘레(창 테)에 닿지 않음: 핀 길 + 흔들림
    rim = RW - (A + PR + LP * math.sin(math.radians(AMP)))
    low_y = min(min(y for _, y in rot(pb, s, *S).exterior.coords) for s in (-AMP, 0.0, AMP)) + OXY[1]
    order = []
    for s in segs:
        if s["key"][0] and (not order or order[-1] != s["key"][0]):
            order.append(s["key"][0])
    return [
        ("한 번 오갈 때 핀이 한 바퀴(반시계)", abs(per - 360.0) < 0.1, f"{per:.3f}°"),
        ("한 번 칠 때 반 바퀴쯤(두 덩이 높이가 달라 조금 어긋남, 설계표 174.5·185.5)", all(abs(h - 180.0) < 12.0 for h in halves), " · ".join(f"{h:.2f}°" for h in halves)),
        ("걸림·헛돎 없음", not jam and not run, "없음" if not (jam or run) else f"걸림 {jam}, 헛돎 {run}"),
        ("UR·LL 번갈아", len(order) >= 2 and all(order[i] != order[i + 1] for i in range(len(order) - 1)), " → ".join(order)),
        ("죽은 면: 걸린 동안 핀이 꼼짝 않음", spread < 0.02 and len(dead) >= 2, f"움직임 최대 {spread:.4f}°"),
        ("가로 면에 걸린 진자 각 → 풀림", len(dead) >= 2, " · ".join(f"{s['key'][0]} ψ {s['psi0']:+.2f}° → {s['psi1']:+.2f}°(핀 {s['phi0'] % 360:.1f}°)" for s in dead)),
        ("세운 면을 밀고 떠나는 진자 각(흔들림 안)", len(leave) >= 2 and all(AMP - abs(s["psi1"]) >= 1.0 for s in leave),
         " · ".join(f"{s['key'][0]} ψ {s['psi0']:+.2f}° → {s['psi1']:+.2f}°, 핀 {s['phi1'] - s['phi0']:.1f}° 밂" for s in leave)),
        ("뒤로 도는 일 없음", back < 0.05, f"{back:.3f}°"),
        ("핀 × 판 겹침", ovmin > -1e-3, f"핀 ~ 판 가장 가까운 거리 최소 {ovmin:.4f} mm"),
        ("걸리지 않은 덩이 ~ 핀", free >= 0.3, f"{free:.2f} mm"),
        ("핀 길 + 흔들림 < 창 반지름", rim >= 0.5, f"여유 {rim:.2f} mm"),
        ("살 두께: 판(2 mm 보다 얇은 곳·구멍 둘레)", thin_area(pp) < 1.0 and min_wall(pp) >= 2.0, f"{thin_area(pp):.2f} mm², {min_wall(pp):.2f} mm"),
        ("판 아래 끝 ~ 책상(흔들림 포함)", low_y - DESK >= 3.0, f"{low_y - DESK:.1f} mm"),
        ("추 아래 ~ 책상(추 44 mm 로 봄, 발 빔 아랫면)", OXY[1] + BOB_HOLE - 44 - DESK >= 3.0, f"{OXY[1] + BOB_HOLE - 44 - DESK:.1f} mm"),
    ] + stand_rows()
