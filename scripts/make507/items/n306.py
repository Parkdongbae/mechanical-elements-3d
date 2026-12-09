# 306 세 다리 추 탈진기 — 진자에 붙은 넓은 판 가운데 S자 구멍이 있고, 그 안에서 갈고리 다리 셋 달린 바퀴가 고정된 축으로 돈다.
# 구멍 위 가장자리의 턱(위 팔레트, 왼쪽을 봄)과 아래 가장자리의 턱(아래 팔레트, 오른쪽을 봄)이 다리 끝을 번갈아 막는다.
# 판이 오른쪽으로 가면 위 턱이 다리 끝을 놓고, 바퀴가 툭 돌아 다음 다리가 아래 턱에 걸린다. 왼쪽으로 가면 반대.
# 턱 면이 곧은 세로면이라, 걸린 동안에도 판이 오가며 다리 끝을 밀었다 놓았다 해 바퀴가 따라 움직인다(되튐이 있음 — 판화대로).
# 설계표: docs/mm507-sheets/306.md (C–O 1.85, 다리 끝 0.55, 턱 x ±0.28, 진자 ±8.5°) 를 72/1.85 = 38.9 배로 줄여 옮김.
# 받침: 11×15 틀을 세움. 틀 구멍(Studio 자료 39790)은 네 변 홀수 번만 틀 면에 수직(세운 틀에서는 앞뒤)이고 짝수 번은 옆 구멍이라,
#   전의 윗변 6번(C 축)·왼변·오른변 6번(가로 빔 핀)·윗변 2번(고무줄 핀)을 쓸 수 없다. 그래서
#   T 빔(검정)의 가로대를 윗변 5번·7번(앞뒤 구멍)에 핀으로 달고 기둥을 아래로 늘어뜨려, 매단 곳 C = T 빔 기둥 가운데 구멍(윗변 6번 8 mm 아래),
#   바퀴 축 O = 왼변·오른변 5번에 건 11칸 빔의 6번(C 아래 72 — 설계표 거리 그대로). 장치 전체가 틀에 대해 8 mm 내려간 셈.
#   고무줄 핀은 윗변 3번. 세운 틀은 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂아 7칸 빔 두 개를 앞뒤로 눕혀 발로 단다.
# 판(출력)은 7칸 빔에 핀 2개로 달려 C 에 매달리고, 7칸 빔 7번 구멍에 50 g 추를 건다(판 + 빔 + 추가 진자).
# 계산: 진자 각은 ψ(t) = 8.5°·sin(πt), 바퀴 각은 매 순간 「판에 닿을 때까지 시계 방향으로 돈 각」(판이 밀면 뒤로)을 다각형 겹침으로 구한다.
import math
from functools import lru_cache

import shapely

import common as CM
import holes as HOL
import parts as P
from draw import *  # noqa: F401,F403

NO = 306
NAME = "세 다리 추 탈진기"

K = 9 * STUD / 1.85          # 설계표 → mm 배율 38.9
CO = 9 * STUD                # 매단 곳 C ~ 바퀴 축 O 72
CXY = (40.0, 104.0)          # 그림 좌표(틀 왼쪽 아래 구멍 0,0)에서 C 자리 = T 빔 기둥 가운데 구멍
OXY = (40.0, 32.0)           # 바퀴 축 O = 11칸 빔 6번(왼변·오른변 5번 줄)
TB_XY = (40.0, 112.0)        # T 빔 가로대 가운데(가로대 구멍 x 32·40·48 = 윗변 5·6·7번 앞)
BAND_PIN = (16.0, 112.0)     # 고무줄 핀 = 윗변 3번(앞뒤 구멍)
RT = 0.55 * K                # 다리 끝 반지름 21.4
JX = 0.28 * K                # 턱 면 x 10.9
JY = 0.275 * K               # 턱 끝 y 10.7
SR = 0.63 * K                # 구멍(스타디움) 반지름 24.5
SH = 0.34 * K                # 스타디움 가운데 선분 반길이 13.2
JW = 0.12 * K                # 턱(팔레트) 폭(판 속으로)
TH0 = math.degrees(math.acos(JX / RT))   # φ = 0 일 때 다리 0 끝 방향 59.4°
EDGE = 5.5                   # 구멍 둘레 판 살
EARS = (32.0, 40.0)          # 판 위 귀: 7칸 빔 6·5번을 거는 핀 구멍(O 에서 위로)
HUB_R = 6.5
AMP = 8.5


def pol(r, deg, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(math.radians(deg)), c[1] + r * math.sin(math.radians(deg)))


# ═════════════ 바퀴 ═════════════
def leg_local():
    """다리 하나(끝이 +x, +y 가 반시계 = 뒤). 앞(시계 쪽) 가장자리는 무릎에서 뒤로 꺾여 끝만 닿고, 뒤로 살을 붙여 끝 2 mm 안쪽 굵기 2 mm 이상"""
    return [(3.0, -2.6), (11.0, 1.2), (RT, 0.0), (RT - 2.6, 3.9), (12.0, 7.2), (3.0, 3.4)]


@lru_cache(None)
def wheel_outline():
    legs = [rot(Polygon(leg_local()), TH0 - 120.0 * k, 0, 0) for k in range(3)]
    return unary_union(legs + [Point(0, 0).buffer(HUB_R, 64)]).buffer(0.6, 16).buffer(-0.6, 16)


def tips_local():
    return [pol(RT, TH0 - 120.0 * k) for k in range(3)]


@lru_cache(None)
def wheel_plan():
    return wheel_outline().difference(P.cross_hole())


# ═════════════ 판(진자) ═════════════
@lru_cache(None)
def hole_shape():
    """S자 구멍(O 원점, 쉼): 스타디움에서 위 턱(x ≥ JX, y ≥ JY)과 아래 턱(x ≤ −JX, y ≤ −JY)을 뺀 꼴"""
    st = LineString([(-SH, 0), (SH, 0)]).buffer(SR, 64)
    up = box(JX, JY, SH + SR + 5, SR + 5)
    low = box(-SH - SR - 5, -SR - 5, -JX, -JY)
    return st.difference(up).difference(low)


@lru_cache(None)
def plate_body():
    st = LineString([(-SH, 0), (SH, 0)]).buffer(SR + EDGE, 64)
    ear = LineString([(0, EARS[0]), (0, EARS[1])]).buffer(5.6, 32)
    body = unary_union([st, ear, box(-8, SR, 8, EARS[0])]).buffer(1.5, 16).buffer(-1.5, 16)
    return body.difference(hole_shape())


@lru_cache(None)
def plate_plan():
    return plate_body().difference(unary_union([P.round_hole(0, y) for y in EARS]))


def faces():
    """(위 턱 면, 아래 턱 면) 선분 — O 원점, 쉼"""
    return LineString([(JX, SR), (JX, JY)]), LineString([(-JX, -SR), (-JX, -JY)])


def psi_of(t):
    return AMP * math.sin(math.pi * t)


# ═════════════ 움직임 계산 ═════════════
def to_wheel(g, psi, phi):
    """O 원점 판 좌표 g 를 (진자 ψ — C 둘레, 바퀴 φ) 일 때 바퀴 좌표로"""
    c, s = math.cos(math.radians(psi - phi)), math.sin(math.radians(psi - phi))
    gx, gy = 0.0, -CO
    cps, sps = math.cos(math.radians(psi)), math.sin(math.radians(psi))
    tx, ty = cps * gx - sps * gy - gx, sps * gx + cps * gy - gy
    cp, sp = math.cos(math.radians(-phi)), math.sin(math.radians(-phi))
    xo, yo = cp * tx - sp * ty, sp * tx + cp * ty
    return affinity.affine_transform(g, [c, -s, s, c, xo, yo])


def plate_world(psi, g=None):
    """O 원점 세계 좌표의 판(C 둘레로 ψ)"""
    g = plate_body() if g is None else g
    return rot(g, psi, 0, CO)


def _overlap_fn():
    wl = Polygon(wheel_outline().exterior)
    shapely.prepare(wl)
    core = plate_body().intersection(Point(0, 0).buffer(RT + 12, 128))

    def ov(phi, psi):
        return shapely.intersects(wl, to_wheel(core, psi, phi))
    return ov


def run_escapement(overlap, sgn, phi0, t1, dt, max_adv, back_max=20.0, scan=0.25):
    """진자 각 ψ(t) 를 시간표로 주고, 바퀴는 늘 sgn 쪽으로 돌려 한다고 보고 매 순간
    겹치면(판이 다리를 밀면) 뒤로 물러나고, 아니면 판에 닿을 때까지 앞으로 돈다. [(t, ψ, φ)], 걸림, 헛돎"""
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
    """t 0~4.6. [(t, ψ, φ, 닿은 턱 'up'|'low', 닿은 점(바퀴 좌표), 이끝까지 거리)], 걸림, 헛돎. φ 는 시계 방향이 −"""
    ov = _overlap_fn()
    phi0 = 0.0
    while ov(phi0, psi_of(0.0)):
        phi0 += 0.5
    log, jam, run = run_escapement(ov, -1, phi0, 4.6, 0.004, 120.0)
    from shapely.ops import nearest_points
    wl = wheel_outline()
    tips = [Point(*q) for q in tips_local()]
    pb = plate_body()
    rows = []
    for t, psi, phi in log:
        pw = to_wheel(pb, psi, phi)
        who, cp, tipd = "", None, None
        if pw.distance(wl) < 0.02:
            cp = nearest_points(wl, pw)[0]
            # 닿은 점을 세계 좌표(바퀴 축 원점)로 돌려 위/아래를 가림
            who = "up" if rot(cp, phi, 0, 0).y > 0 else "low"
            tipd = min(cp.distance(p) for p in tips)
        rows.append((t, psi, phi, who, cp, tipd))
    return tuple(rows), jam, run


def events():
    rows, _, _ = simulate()
    sec = [r for r in rows if 2.0 - 1e-9 <= r[0] <= 4.0 + 1e-9]
    drops = []
    for i in range(1, len(sec)):
        d = sec[i - 1][2] - sec[i][2]
        if d > 2.0:
            drops.append(dict(t=sec[i][0], psi=sec[i][1], drop=d, phi=sec[i][2], who=sec[i][3]))
    fwd = sum(max(0.0, sec[i - 1][2] - sec[i][2]) for i in range(1, len(sec)))
    back = sum(max(0.0, sec[i][2] - sec[i - 1][2]) for i in range(1, len(sec)))
    return drops, fwd, back


# ═════════════ 레고·조립 ═════════════
PARTS = [
    dict(file=f"{NO}-three-leg-wheel.stl", label="세 다리 바퀴", count=1, make=lambda: CM.layers([(wheel_plan(), 0, T)]), probe=None),
    dict(file=f"{NO}-s-plate.stl", label="S자 구멍 판(진자)", count=1, make=lambda: CM.layers([(plate_plan(), 0, T)]),
         probe=[(0, EARS[0]), (0, EARS[1])]),
]

GUIDE = dict(
    principle=("진자에 달린 판 가운데 S자 구멍이 있고, 그 안에서 다리 셋 달린 바퀴가 돌아요. 구멍 위쪽 턱과 아래쪽 턱이 다리 끝을 번갈아 막아요. "
               "판이 오른쪽으로 가면 위 턱이 다리 끝을 놓아 바퀴가 툭 돌고, 다음 다리가 아래 턱에 걸려요. 판이 왼쪽으로 가면 반대예요. "
               "턱 면이 곧아서 걸려 있는 동안에도 판이 다리를 조금 밀어 바퀴가 뒤로 갔다 와요(되튐). 진자가 한 번 오갈 때 바퀴는 다리 하나(120°)씩 나아가요."),
    lego=[("frame11x15", 1, "세운 받침"), ("tbeam_dark", 1, "매단 곳 C 를 다는 T 빔"), ("beam11", 1, "바퀴 축 가로 빔"),
          ("beam7", 3, "판을 매다는 빔 1·발 2"), ("axle4", 2, "매단 곳 C 축·바퀴 축"), ("bush", 3),
          ("pin", 9, "T 빔 2·가로 빔 2·판 2·고무줄 걸이 1·발 2"), ("band_yellow", 1, "바퀴를 돌리는 힘")],
    buy=[("50 g 고리 추", "1개(진자 추)"), ("끈", "30 cm")],
    steps=[
        "11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번, 왼변·오른변은 아래부터 1~15번이에요(홀수 번은 앞뒤로, 짝수 번은 옆으로 뚫린 구멍). 아랫변 2번·10번에 핀(검정)을 아래로 꽂아 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 발로 달아요.",
        "T 빔(검정)을 기둥이 아래로 가게 틀 앞에 대고 가로대 양 끝을 윗변 5번·7번에 핀으로 꽂아요. 11칸 빔(자홍)을 틀 앞에 가로로 대고 1번·11번 구멍을 왼변·오른변 5번에 핀으로 꽂아요(빔 6번이 바퀴 축 O).",
        "4칸 축(검정)을 뒤에서 부시(연회색) → 901 큰 도르래(틀 안 빈칸) → 가로 빔 6번 → 세 다리 바퀴 차례로 꽂아요. 다리 끝이 시계 방향으로 앞서게(앞에서 볼 때) 끼워요.",
        "4칸 축을 T 빔 기둥 가운데 구멍에 뒤에서 꽂고, 앞으로 나온 축에 부시 → 7칸 빔 1번 구멍 → 부시 차례로 끼워 빔을 매달아요. 빔을 옆으로 젖히고 S자 판을 앞에서 바퀴에 씌운 뒤(바퀴가 구멍 한가운데), 빔을 내려 7칸 빔 6번·5번 구멍에서 판 위 귀의 두 구멍으로 핀을 꽂아요. 7칸 빔 7번 구멍에 50 g 추를 걸어요.",
        "끈을 도르래에 묶어 앞에서 볼 때 반시계로 3바퀴 감고(끈이 도르래 왼쪽에서 위로 나가게), 끝을 노랑 고무줄에 묶어 틀 윗변 3번 구멍에 앞에서 꽂아 뒤로 나온 핀에 걸어요. 판을 옆으로 당겼다 놓아 위 턱·아래 턱이 번갈아 다리를 막는 것을 봐요.",
    ],
    ask=["진자가 열 번 오가면 바퀴는 몇 바퀴 돌까요? 다리가 셋인 것으로 셈해 봐요.",
         "다리가 걸려 있는 동안 판을 손으로 천천히 밀어 보세요. 바퀴가 뒤로 밀리나요? 턱 면을 닻 축 중심 원호로 깎은 307 과 견줘 봐요."],
    note="바퀴와 판 모두 넓은 면을 바닥에 눕혀 지지대 없이 뽑아요(두께 7.8). 판은 가로 약 98 mm 예요.",
    common=["901"],
    simplify=["판화의 두 턱은 같은 세로선에 그려져 있지만, 그대로면 다음 다리가 아래 턱 속에 있게 되어 돌 수 없어요. 설계표대로 두 턱을 바퀴 축 둘레 반 바퀴 자리(왼쪽·오른쪽)로 옮겼어요.",
              "판화 양 끝의 휜 띠·요크 대신, 판을 7칸 빔(레고)에 핀으로 달아 매달고 빔에 추를 걸었어요.",
              "틀 윗변 6번은 옆으로 뚫린 구멍이라 축을 앞뒤로 꽂을 수 없어요. 그래서 윗변 5번·7번에 단 T 빔의 기둥 구멍에 진자를 매달았어요.",
              "판화의 다리는 가는 갈고리예요. 뽑은 다리가 부러지지 않게 뒤쪽에 살을 붙여 끝 2 mm 안쪽도 2 mm 넘게 굵게 했어요(닿는 곳은 여전히 다리 끝뿐).",
              "책의 태엽통 대신 도르래에 감은 끈을 고무줄이 당겨 바퀴를 돌려요."],
)


# ═════════════ 조립 자리(입체·단계 그림용) ═════════════
# 틀 좌표 mm: x 오른쪽(= 위 그림 x), y 뒤(앞 = −y), z 위(= 위 그림 y). 세운 틀 [y 0, 8], 구멍 (0, 0) = 왼쪽 아래 모서리.
# 층(뒤 → 앞): 바퀴 축 뒤 부시 [8, 16] → 틀·도르래 [0, 8] → T 빔·가로 빔 [−8, 0] → 바퀴·S자 판 [−15.8, −8] (C 축은 부시)
#   → 7칸 빔 [−24, −16] → C 축 앞 부시 [−32, −24]
FRAME = HOL.Frame("frame11x15", at=(0.0, 4.0, 0.0), i="+x", j="+z")   # 세운 11×15 틀(구멍 축 y), 윗변 5번 = (32, 4, 112)
Y_BB = (8.0, 16.0)                  # 바퀴 축 뒤 부시
Y_PUL = (0.1, 7.9)                  # 901 큰 도르래(틀 안 빈칸)
Y_BM = (-8.0, 0.0)                  # T 빔·11칸 빔 층
Y_PR = (-8.0, -8.0 - T)             # 바퀴·S자 판(출력, 두께 7.8)
Y_BC = (-8.0, -16.0)                # C 축 가운데 부시(T 빔과 7칸 빔 사이)
Y_B7 = (-16.0, -24.0)               # 7칸 빔(판을 매닮)
Y_BF = (-24.0, -32.0)               # C 축 앞 부시
AXW_Y = (16.0, -16.0)               # 바퀴 축(4칸): 뒤 부시 ~ 바퀴 앞면(0.2 나옴)
AXC_Y = (0.0, -32.0)                # C 축(4칸): T 빔 뒷면 ~ 앞 부시 앞면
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
    return _front(CM.layers([(rot(wheel_plan(), phi, 0, 0), 0, T)]), OXY[0], OXY[1], Y_PR[0])


def plate_at(psi):
    return _front(CM.layers([(plate_world(psi, plate_plan()), 0, T)]), OXY[0], OXY[1], Y_PR[0])


def pulley_at(phi):
    c, s_ = math.cos(math.radians(phi)), math.sin(math.radians(phi))
    return _front(CM.pulley("big").transform(CM.mat([[c, -s_, 0], [s_, c, 0], [0, 0, 1]])), OXY[0], OXY[1], Y_PUL[1])


def ear_xz(psi):
    """판 위 귀 두 핀 자리(틀 좌표 x, z)"""
    out = []
    for y in EARS:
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
           ("901 큰 도르래", pulley_at(phi)), ("세 다리 바퀴", wheel_at(phi)), ("S자 판", plate_at(psi)),
           ("C 축", _axle_y(cx, cz, *AXC_Y)),
           ("C 축 가운데 부시", SD.tube((cx, Y_BC[0], cz), (cx, Y_BC[1], cz), 3.6)),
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
        out.append((f"판 귀 핀 {k + 1}", SD.cylinder((x, Y_PR[0], z), (x, Y_B7[1], z), 2.4)))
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
        ("바퀴 축 4칸 32 = 뒤 부시 + 도르래(틀 안) + 가로 빔 + 바퀴", abs(AXW_Y[0] - AXW_Y[1] - 4 * STUD) < 1e-9 and AXW_Y[1] <= Y_PR[1] + 0.3,
         f"축 y {AXW_Y[0]:.0f} ~ {AXW_Y[1]:.0f}, 바퀴 앞면 {Y_PR[1]:.1f}"),
        ("C 축 4칸 32 = T 빔 + 부시 + 7칸 빔 + 앞 부시(7칸 빔을 앞뒤에서 잡음)",
         abs(AXC_Y[0] - AXC_Y[1] - 4 * STUD) < 1e-9 and AXC_Y[0] == Y_BM[1] and AXC_Y[1] == Y_BF[1] and Y_BC[1] == Y_B7[0],
         f"축 y {AXC_Y[0]:.0f} ~ {AXC_Y[1]:.0f}"),
        ("판 귀 핀 16 = 판 + 7칸 빔", abs(Y_PR[0] - Y_B7[1] - 2 * STUD) < 1e-9, f"y {Y_PR[0]:.0f} ~ {Y_B7[1]:.0f}"),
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
    f.printed(mv(rot(wheel_plan(), phi), ox, oy), 1.0, "hp2")
    f.axle(ox, oy, phi, key="axle4")
    f.printed(mv(plate_world(psi, plate_plan()), ox, oy), 0.75)
    g7, _ = beam(7, 0, 0, -90)
    f.lego(mv(rot(g7, psi, 0, 0), cx, cy), "beam7", 0.85, 0.9)
    for y in EARS:
        q = rot(Point(0, y), psi, 0, CO)
        f.pin(q.x + ox, q.y + oy)
    f.axle(cx, cy, psi, key="axle4")
    kb = pol(6 * STUD, -90 + psi, (cx, cy))
    f.line(kb[0], kb[1], kb[0], kb[1] - 8, "dim")
    f.path(box(kb[0] - 8, kb[1] - 36, kb[0] + 8, kb[1] - 8).buffer(2), "#9ca3af", "#374151", 1.0, op=0.55)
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
    lo = min(ph0 - r[2] for r in sec)
    span = max(ph0 - r[2] for r in sec) - lo + 6
    sy = (h - 16) / span
    pts = " ".join(f"{x0 + (r[0] - 2) * sx:.1f},{y0 + h - 8 - (ph0 - r[2] - lo + 3) * sy:.1f}" for r in sec[::2])
    f.raw(f'<polyline points="{pts}" fill="none" stroke="{LC.PRINT_STROKE}" stroke-width="2"/>')
    f.text(x0, y0 - 8, f"회색: 진자 각(±{AMP:.1f}°)  주황: 바퀴가 시계 방향으로 나아간 각(한 번 오갈 때 120°) — 걸려 있는 동안에도 판에 밀려 앞뒤로 움직임(되튐)", "s", "start", px=True)
    f.text(x0 + w / 2, y0 + h + 14, "시간(진자가 한 번 오가는 동안)", "s", px=True)


def draw():
    out = []
    drops, fwd, back = events()
    f = Fig(880, 700)
    f.text(20, 32, f"{NO} 세 다리 바퀴 + S자 구멍 판(진자) — 1개씩 뽑기(두께 7.8)", "h", "start", px=True)
    f.at(150, 230, 3.4)
    f.printed(wheel_plan(), 1.0, "hp2")
    cross_mark(f, 0, 0)
    f.dimension(-RT, -RT - 6, RT, -RT - 6, f"다리 끝 지름 {2 * RT:.1f}", (0, 15))
    f.label(*tips_local()[0], 6, RT + 12, "다리 셋(끝이 시계 방향으로 앞섬, 끝만 닿음)", "start")
    f.arc_arrow(0, 0, 10, 60, -30)
    f.at(590, 250, 2.6)
    f.printed(plate_plan(), 1.0, "hp")
    fu, fl = faces()
    f.polyline(list(fu.coords), C["red"], 2.4)
    f.polyline(list(fl.coords), C["red"], 2.4)
    f.label(JX, SR - 4, 30, SR + 14, "위 턱 면(왼쪽을 봄)", "start")
    f.label(-JX, -SR + 4, -47, -SR + 2, "아래 턱 면(오른쪽을 봄)", "end")
    f.label(0, EARS[1], 18, EARS[1] + 8, "7칸 빔을 거는 핀 구멍 2", "start")
    f.dimension(-SH - SR, -SR - EDGE - 6, SH + SR, -SR - EDGE - 6, f"구멍 가로 {2 * (SH + SR):.0f}", (0, 15))
    notes(f, 430, [
        f"턱 면(빨강)은 곧은 세로면: 바퀴 축에서 좌우 {JX:.1f} mm, 다리 끝(반지름 {RT:.1f})이 여기에 걸려요.",
        f"구멍은 가운데가 긴 둥근 꼴(반지름 {SR:.1f}, 가운데 {2 * SH:.1f})에서 두 턱을 뺀 S자 — 판이 ±{CO * math.sin(math.radians(AMP)):.1f} mm 흔들려도 다리가 돌 자리가 남아요.",
    ], x=20)
    _chart(f, 20, 520, 840, 110)
    f.h = 670
    out.append(f.save(f"{NO}-parts.svg", f"{NO} {NAME} 부품 그림"))

    rows, _, _ = simulate()
    r1 = min((r for r in rows if r[0] >= 2.0 and r[3] == "low"), key=lambda r: abs(r[1] - AMP))
    r2 = min((r for r in rows if r[0] >= 2.0 and r[3] == "up"), key=lambda r: abs(r[1] - 4.0))
    f = Fig(880, 860)
    f.text(20, 32, f"{NO} 조립 — 앞에서 본 모습(틀은 뒤라 흐리게, 도르래는 가로 빔 뒤라 점선)", "h", "start", px=True)
    f.at(60, 420, 2.4)
    _scene(f, r1[1], r1[2], f"진자 오른쪽 끝(+{AMP:.1f}°): 아래 턱에 걸림")
    hole_tag(f, 32, 112, "5번", dx=-8, dy=10)
    hole_tag(f, 48, 112, "7번", dx=8, dy=10)
    hole_tag(f, 80, 32, "5번", dx=9, dy=-9)
    f.at(490, 420, 2.4)
    _scene(f, r2[1], r2[2], "위 턱이 다리 끝을 놓기 직전")
    f.label(*BAND_PIN, 4, 132, "윗변 3번 핀에 고무줄", "end")
    f.label(TB_XY[0] + 4, TB_XY[1] - 2 * STUD, 70, 128, "T 빔(가로대 = 윗변 5·7번 핀)", "start")
    y = notes(f, 510, [
        "층(뒤 → 앞): 틀(도르래는 틀 안) → T 빔·가로 빔 → 바퀴·S자 판 → 7칸 빔(판을 매닮) → 추. 틀 밑에 발(7칸 빔 둘, 앞뒤로).",
        f"매단 곳 C = T 빔 기둥 가운데 구멍(윗변 6번 8 mm 아래), 바퀴 축 O = 가로 빔 6번(왼변·오른변 5번 높이). C ~ O {CO:.0f} mm.",
        "진자가 한 번 흔들릴 때 바퀴가 툭: " + ", ".join(f"{'아래' if d['who'] == 'low' else '위'} 턱에 {d['drop']:.1f}°" for d in drops) + f", 한 주기 앞 {fwd:.1f}° · 뒤 {back:.1f}°.",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "세 다리 바퀴", "1개", wheel_plan()), ("print", "S자 판", "1개", plate_plan()),
             ("print", "901 큰 도르래", "1개", CM.pulley_plan("big")), ("buy", "50 g 고리 추", "1개"), ("buy", "끈", "30 cm")])
    out.append(f.save(f"{NO}-assembly.svg", f"{NO} {NAME} 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
def check():
    rows, jam, run = simulate()
    drops, fwd, back = events()
    sec = [r for r in rows if 2.0 - 1e-9 <= r[0] <= 4.0 + 1e-9]
    per = sec[0][2] - sec[-1][2]
    wl = wheel_outline()
    pb = plate_body()
    ovmax = 0.0
    for r in sec[::3]:
        ovmax = max(ovmax, wl.intersection(to_wheel(pb, r[1], r[2])).area)
    tipd = max((r[5] for r in sec if r[5] is not None), default=0.0)
    # 걸리지 않은 다리·허브 ~ 판: 닿은 다리 끝 둘레 4 mm 를 뺀 바퀴와 판 사이
    free = 9e9
    tdrops = [d["t"] for d in drops]
    for r in sec[::3]:
        if r[4] is None or any(0 <= r[0] - td < 0.03 for td in tdrops):
            continue
        rest = wl.difference(r[4].buffer(4.0))
        free = min(free, rest.distance(to_wheel(pb, r[1], r[2])))
    ring = Point(0, 0).buffer(RT - 2.0, 360).exterior.buffer(0.05)
    leg_w = min(p.length / 2 for p in polys(wl.intersection(ring)) if p.length < 30)
    pp = plate_plan()
    who = [d["who"] for d in drops]
    # 판 아래 끝(흔들림 포함) ~ 책상(발 빔 아랫면 DESK)
    low_y = min(min(y for _, y in plate_world(s, pb).exterior.coords) for s in (-AMP, 0.0, AMP)) + OXY[1]
    return stand_rows() + [
        ("한 번 오갈 때 바퀴가 다리 하나(시계 방향)", abs(per - 120.0) < 0.05, f"{per:.3f}° (다리 간격 120°)"),
        ("걸림·헛돎 없음", not jam and not run, "없음" if not (jam or run) else f"걸림 {jam}, 헛돎 {run}"),
        ("위 턱·아래 턱이 번갈아 막음", len(who) == 2 and who[0] != who[1], " → ".join(who)),
        ("툭 떨어지는 각", all(2.0 < d["drop"] < 40.0 for d in drops), " · ".join(f"{d['who']} 에 {d['drop']:.2f}°(ψ {d['psi']:+.2f}°)" for d in drops)),
        ("되튐: 한 주기 앞으로·뒤로 돈 합", back > 2.0 and abs(fwd - back - 120.0) < 0.1, f"앞 {fwd:.2f}° · 뒤 {back:.2f}° (설계표 135.66 · 15.70)"),
        ("진자가 놓는 각을 넘음(여유)", all(AMP - abs(d["psi"]) >= 1.0 for d in drops), f"흔들림 ±{AMP:.1f}°, 놓는 ψ " + " · ".join(f"{d['psi']:+.2f}°" for d in drops)),
        ("바퀴 × 판 겹침", ovmax < 1e-3, f"최대 {ovmax:.5f} mm²"),
        ("닿는 곳은 다리 끝", tipd < 1.0, f"닿는 점 ~ 다리 끝 가장 먼 거리 {tipd:.2f} mm"),
        ("걸리지 않은 다리·허브 ~ 판", free >= 0.3, f"{free:.2f} mm"),
        ("다리 굵기(끝 2 mm 안쪽)", leg_w >= 2.0, f"{leg_w:.2f} mm"),
        ("살 두께: 바퀴 십자 구멍 둘레", min_wall(wheel_plan()) >= 2.0, f"{min_wall(wheel_plan()):.2f} mm"),
        ("살 두께: 판(2 mm 보다 얇은 곳·구멍 둘레)", thin_area(pp) < 1.0 and min_wall(pp) >= 2.0, f"{thin_area(pp):.2f} mm², {min_wall(pp):.2f} mm"),
        ("판 아래 끝 ~ 책상(흔들림 포함)", low_y - DESK >= 3.0, f"{low_y - DESK:.1f} mm"),
        ("바퀴 아래 ~ 책상", OXY[1] - RT - DESK >= 3.0, f"{OXY[1] - RT - DESK:.1f} mm"),
        ("추 아래 ~ 책상(추 44 mm 로 봄)", CXY[1] - 6 * STUD - 44 - DESK >= 3.0, f"{CXY[1] - 6 * STUD - 44 - DESK:.1f} mm"),
    ]
