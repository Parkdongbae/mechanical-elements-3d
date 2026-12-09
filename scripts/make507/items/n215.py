# 215 멈추개 변형 2 — 6홈 별 바퀴. 구동 원판의 핀이 한 바퀴에 한 번 별 바퀴 홈을 밀어 60° 돌리고,
# 사이에는 잠금 원판의 둥근 테가 별 바퀴의 오목한 옆면을 받쳐 잠근다. 옆면 하나만 볼록해서, 그 옆면이
# 잠금 원판 쪽으로 오면 더는 돌지 못한다 → 구동 원판은 양 끝 멈춤 사이를 약 5바퀴만 돈다(태엽 감기 수 제한).
# 설계표: docs/mm507-sheets/215.md (축 거리 1.30, 핀 회전 반지름 0.7249, 들어오는 반지름 0.805, 별 끝 0.7465, 잠금 0.69, 파냄 0.77).
# 여기서는 축 거리 48(6칸)에 맞춰 키우고(× 36.9), 핀은 레고 핀(지름 4.8)을 구동 원판 구멍에 꽂는다.
# 틀 구멍(holes.py): 세운 7×11 틀 윗변 3번·9번(홀수)은 틀 면을 곧게 꿰뚫는 구멍이라 두 축을 꽂을 수 있다.
# 2026-12-10 3D 로 옮기며 고친 것: 세운 틀 하나가 두께 8 mm 아랫변으로만 서서 넘어지므로, 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에
#   핀을 아래로 꽂아 7칸 빔 두 개를 앞뒤로 눕혀 발로 단다(n119 와 같은 방법).
# 별 바퀴·구동 원판은 볼록 옆면(210°)·핀(0°)을 지나는 선에 대해 좌우 대칭이라, 어느 면을 앞으로 끼워도 모양이 같다(거울 꼴 걱정 없음).
# 조립 자리(3D): x 오른쪽, y 뒤(앞 = −y), z 위(A = 윗변 3번 = (0, ·, 0)). 틀 y 0~8, 구동 원판 넓은 원판 −7.8~0, 잠금 원판·핀·별 바퀴 −15.6~−7.8.
import math
from functools import lru_cache

import common as CM
import holes as H
import parts as P
import solids as SD
from draw import *  # noqa: F401,F403

NO = 215
NAME = "멈추개 변형 2 (6홈 별 바퀴)"

D = 6 * STUD                    # 두 축 거리 48
S = D / 1.30                    # 설계표 → mm
RE = 0.805 * S                  # 핀이 홈 방향에 맞춰 들어오기 시작하는 반지름(별 바퀴 중심에서)
RF = math.sqrt(D ** 2 + RE ** 2 - 2 * D * RE * math.cos(math.radians(30)))   # 핀 회전 반지름 26.8
PIN_R = 2.4                     # 레고 핀
SW = PIN_R + 0.25               # 홈 반폭
RT = 0.7465 * S                 # 별 끝 반지름 27.6
RL = 0.69 * S                   # 잠금 원판 반지름 25.5
RLF = RL + 0.30                 # 오목 옆면 반지름(잠금 테와 틈 0.3)
RCUT = 0.77 * S                 # 잠금 원판 파냄 원 반지름(중심은 별 바퀴 쪽 D)
RB_SLOT = D - RF                # 홈 바닥 반원 중심 반지름(핀이 가장 깊이 들어온 자리)
R_BASE = RF + P.PIN_D / 2 + 2.6 # 구동 원판(뒤 층) 반지름
CONVEX = 3                      # 볼록 옆면 번호(로컬 각 60·3 + 30 = 210°)
STEP = 1.0


# ── 별 바퀴(B 가 원점, 로컬: 홈 k 는 60k°, 옆면 k 는 60k+30°) ──────────────
def _dir(a):
    return math.cos(math.radians(a)), math.sin(math.radians(a))


@lru_cache(None)
def star_body():
    g = Point(0, 0).buffer(RT, 360)
    cuts = []
    for k in range(6):
        if k != CONVEX:
            cx, cy = _dir(60 * k + 30)
            cuts.append(Point(D * cx, D * cy).buffer(RLF, 360))
        slot = unary_union([box(RB_SLOT, -SW, RT + 2, SW), Point(RB_SLOT, 0).buffer(SW, 48)])
        cuts.append(rot(slot, 60 * k, 0, 0))
    # 홈과 옆면이 만나는 뿔 끝을 0.6 mm 둥글게(뾰족하면 뽑을 때 녹아 뭉개진다)
    return g.difference(unary_union(cuts)).buffer(-0.6, 32).buffer(0.6, 32)


def star_plan():
    return star_body().difference(P.cross_hole())


def convex_arc():
    """볼록 옆면(멈추개) 띠 — 그림용"""
    a0 = 60 * CONVEX + 30
    sec = Polygon([(0, 0)] + [(40 * math.cos(math.radians(a)), 40 * math.sin(math.radians(a))) for a in np.linspace(a0 - 24, a0 + 24, 20)])
    return star_body().intersection(sec).difference(Point(0, 0).buffer(RT - 1.6, 180))


# ── 구동 원판(A 가 원점, 로컬 +x 가 핀) ─────────────────────────────
def base_plan():
    return Point(0, 0).buffer(R_BASE, 180).difference(P.cross_hole()).difference(P.round_hole(RF, 0))


@lru_cache(None)
def lock_body():
    return Point(0, 0).buffer(RL, 360).difference(Point(D, 0).buffer(RCUT, 360))


def lock_plan():
    return lock_body().difference(P.cross_hole())


def driver_front(alpha):
    """앞 층(별 바퀴와 같은 층)의 구동 쪽: 잠금 원판 + 레고 핀, 세계 좌표(A 원점)"""
    return rot(unary_union([lock_body(), Point(RF, 0).buffer(PIN_R, 48)]), alpha, 0, 0)


def star_at(beta):
    return mv(rot(star_body(), beta, 0, 0), D, 0)


PARTS = [
    dict(file="215-driver.stl", label="구동 원판(잠금 원판 붙음)", count=1,
         make=lambda: CM.layers([(base_plan(), 0, T), (lock_plan(), T, 2 * T)]), probe=None),
    dict(file="215-star-wheel.stl", label="6홈 별 바퀴", count=1, make=lambda: CM.layers([(star_plan(), 0, T)]), probe=None),
]


# ── 움직임(밀리는 대로) ───────────────────────────────────────────
def _ov(alpha, beta):
    return driver_front(alpha).intersection(star_at(beta)).area


def _push(alpha, beta, sgn, lim=4.0):
    """겹치면 별 바퀴를 sgn 쪽으로 조금씩 돌려 풀리는 가장 작은 각. 못 풀면 None(막힘)"""
    if _ov(alpha, beta) <= 1e-6:
        return beta
    m = 0.0
    while m < lim:
        m += 0.1
        if _ov(alpha, beta + sgn * m) <= 1e-6:
            lo, hi = m - 0.1, m
            for _ in range(10):
                mm = (lo + hi) / 2
                if _ov(alpha, beta + sgn * mm) > 1e-6:
                    lo = mm
                else:
                    hi = mm
            return beta + sgn * hi
    return None


BETA0 = 150.0 - 60 * 1     # 시작: 옆면 1 이 잠금 원판을 봄
ALPHA0 = 180.0             # 시작: 핀이 별 바퀴 반대쪽


@lru_cache(None)
def run(direction, step=STEP):
    """direction=+1: 감기(반시계), −1: 풀기. 막힐 때까지 [(α, β)]"""
    a, b, log = ALPHA0, BETA0, [(ALPHA0, BETA0)]
    for _ in range(int(4000 / step)):
        na = a + direction * step
        nb = _push(na, b, -direction)
        if nb is None:
            break
        a, b = na, nb
        log.append((a, b))
    return tuple(log)


GUIDE = dict(
    principle="구동 원판이 한 바퀴 돌 때마다 핀이 별 바퀴의 홈 하나에 들어가 별 바퀴를 60° 돌려요. 핀이 없을 때는 잠금 원판의 둥근 테가 "
              "별 바퀴의 오목한 옆면에 딱 맞아 별 바퀴를 잡아 줘요. 그런데 옆면 하나는 볼록해서 잠금 테가 들어갈 자리가 없어요. "
              "그 옆면이 오면 구동 원판도 더 못 돌아요. 그래서 양 끝 멈춤 사이를 약 5바퀴만 돌 수 있어요(시계 태엽을 너무 감지 않게 하는 멈추개).",
    lego=[("frame7x11", 1, "뒤판(가로로 세움)"), ("beam7", 2, "발(틀 밑에 앞뒤로)"), ("axle6", 1, "구동 축"), ("axle5", 1, "별 바퀴 축"), ("bush", 5),
          ("pin", 3, "구동 핀 1, 발 2"), ("gear12", 1, "손잡이")],
    steps=[
        "7×11 틀(자홍)을 긴 변이 아래로 가게 세워요. 아랫변·윗변 구멍을 왼쪽부터 1~11번이라고 해요. 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂고 "
        "7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 끼워 발로 써요. 윗변 3번 구멍이 구동 축 A, 9번 구멍이 별 바퀴 축 B 예요(6칸 = 48 mm).",
        "핀(검정)을 구동 원판의 둥근 구멍에 뒤(넓은 원판 쪽)에서 꽂아, 반이 잠금 원판 쪽으로 나오게 해요.",
        "6칸 축(빨강)을 뒤에서 부시 → 윗변 3번 → 구동 원판(넓은 원판이 틀 쪽) → 부시 → 12이 기어(손잡이) 순으로 꽂아요.",
        "5칸 축(연회색)을 뒤에서 부시 → 윗변 9번 → 부시(사이 띄움) → 별 바퀴 → 부시 순으로 꽂아요. 별 바퀴의 오목한 옆면이 잠금 원판에 맞게 돌려 끼워요.",
        "손잡이를 반시계로 돌리며 바퀴 수를 세어요. 멈추면 반대로 돌려 반대쪽 멈춤까지 다시 세어 봐요.",
    ],
    ask=["구동 원판이 한 바퀴 돌 때 별 바퀴는 몇 도 도나요? 별 바퀴가 쉬는 동안은 무엇이 별 바퀴를 잡아 주나요?",
         "볼록한 옆면을 오목하게 바꾸면 어떻게 될까요? 홈이 8개라면 몇 바퀴까지 감길까요?"],
    note="구동 원판은 넓은 원판을 바닥에, 잠금 원판이 위로 오게 뽑아요. 별 바퀴는 그대로 눕혀요. 둘 다 지지대가 필요 없어요.",
    common=[],
    simplify=["책 그림의 네모 축 대신 레고 축과 12이 기어 손잡이로 돌려요(설계표의 손잡이 보충과 같아요).",
              "책의 핀은 원판에 붙어 있지만, 여기서는 레고 핀을 구동 원판 구멍에 꽂아 써요. 핀이 굵어서 홈도 그만큼 넓혔어요.",
              "설계표의 바퀴 수 표시등은 없어요. 손으로 바퀴 수를 세어요."],
)


# ── 그림 ─────────────────────────────────────────────
def _scene(f, alpha, beta, title, stop=False):
    fr, bot, left, right, top = frame(11, 7, -16, -48)
    f.lego(fr, "frame7x11", 0.45, 0.9, dash="4 2")
    for x in FOOT_X:
        f.lego(box(x - 3.6, DESK, x + 3.6, DESK + H.THICK), "beam7", 0.6, 0.9)
    hole_numbers(f, top, dy=7.0)
    f.printed(rot(base_plan(), alpha, 0, 0), 0.35)
    f.printed(mv(rot(star_plan(), beta, 0, 0), D, 0), 0.95, "hp2")
    f.path(mv(rot(convex_arc(), beta, 0, 0), D, 0), C["red"], C["red"], 0.6, 0.85)
    f.printed(rot(lock_plan(), alpha, 0, 0), 0.95)
    px, py = RF * math.cos(math.radians(alpha)), RF * math.sin(math.radians(alpha))
    f.pin(px, py)
    f.lego(Point(0, 0).buffer(6.4, 32), "gear12", 0.8, 0.8)
    f.axle(0, 0, alpha, key="axle6")
    f.lego(Point(D, 0).buffer(3.75, 32), "bush", 1.0, 0.7)
    f.axle(D, 0, beta, key="axle5")
    if not stop:
        f.arc_arrow(0, 0, 10, 200, 290)
    X, _ = f.xy(D / 2, 0)
    f.text(X, f.oy + f.s * 58, title, "t", px=True, color=C["red"] if stop else None)


def draw():
    out = []
    f = Fig(860, 470)
    f.text(20, 32, "215 6홈 별 바퀴 + 구동 원판 — 1개씩 뽑기", "h", "start", px=True)
    f.at(200, 220, 3.2)
    f.printed(base_plan(), 0.45)
    f.printed(lock_plan())
    f.path(Point(RF, 0).buffer(P.PIN_D / 2, 48), "#ffffff", C["red"], 1.2)
    cross_mark(f, 0, 0)
    f.text(0, R_BASE + 12, f"구동 원판(뒤 층 지름 {2 * R_BASE:.0f}) + 잠금 원판(앞 층)", "s")
    f.label(-RL * 0.5, -RL * 0.6, -26, -40, f"잠금 원판(반지름 {RL:.1f})", "middle")
    f.label(RF, 2.6, 36, 30, "레고 핀 꽂는 구멍", "start")
    f.label(RL * math.cos(math.radians(40)), RL * math.sin(math.radians(40)) - 2, 30, -36, "오목하게 파낸 곳", "start")
    f.at(610, 220, 3.2)
    f.printed(star_plan())
    f.path(convex_arc(), C["red"], C["red"], 0.6, 0.85)
    cross_mark(f, 0, 0)
    f.text(0, RT + 6, f"6홈 별 바퀴(지름 {2 * RT:.0f})", "s")
    a = 60 * CONVEX + 30
    f.label(RT * math.cos(math.radians(a)), RT * math.sin(math.radians(a)), -36, -30, "볼록 옆면(멈추개)", "end")
    f.label(RT * math.cos(math.radians(90)) * 0.8, RT * 0.8, 20, 34, "오목 옆면 5곳", "start")
    f.label(RT - 2, 0, 34, 6, "홈 6개", "start")
    notes(f, 380, [f"두 축 거리 {D:.0f}(6칸). 핀 회전 반지름 {RF:.1f}, 홈 폭 {2 * SW:.1f}(레고 핀 4.8 + 틈), 홈 바닥 반지름 {RB_SLOT - SW:.1f}.",
                   f"잠금 원판 테({RL:.1f})와 오목 옆면({RLF:.1f}) 사이 틈 {RLF - RL:.1f}. 볼록 옆면은 별 끝 반지름({RT:.1f}) 그대로라 잠금 테가 못 들어가요.",
                   "뽑기: 구동 원판은 넓은 원판이 바닥, 별 바퀴는 그대로 눕혀서. 지지대 없음."], x=20)
    out.append(f.save("215-parts.svg", "215 6홈 별 바퀴 부품 그림"))

    fw, bw = run(1), run(-1)
    f = Fig(860, 760)
    f.text(20, 32, "215 조립 — 앞에서 본 모습(뒤판은 흐리게, 볼록 옆면은 빨강)", "h", "start", px=True)
    mid = min(fw, key=lambda r: abs(r[0] - (ALPHA0 + 180 + 10)))
    f.at(150, 210, 2.5)
    _scene(f, mid[0], mid[1], "핀이 홈을 밀어 별 바퀴가 60° 돌아요")
    f.label(0, 0, -30, 50, "A: 윗변 3번", "middle")
    f.label(D, 0, 70, 50, "B: 윗변 9번", "middle")
    end = fw[-1]
    f.at(560, 210, 2.5)
    _scene(f, end[0], end[1], f"감기 끝: {(end[0] - bw[-1][0]) / 360:.2f}바퀴에서 멈춤", stop=True)
    y = notes(f, 410, [
        "틀 아랫변 2번·10번에 핀을 아래로 꽂아 7칸 빔 두 개를 앞뒤로 눕혀 발로 달아요. 층(뒤 → 앞): 7×11 틀 → 구동 원판의 넓은 원판 · 별 바퀴 축의 부시 → 잠금 원판 · 핀 · 별 바퀴 → 부시 → 12이 기어 손잡이(구동 축만).",
        "구동 축 A = 윗변 3번(6칸 축), 별 바퀴 축 B = 윗변 9번(5칸 축). 두 축 모두 틀의 둥근 구멍에서 헛돌아요.",
        "오른쪽 그림: 볼록 옆면이 잠금 원판 쪽에 와서, 잠금 원판의 뿔이 볼록 옆면에 닿아 더 못 돌아요.",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "구동 원판", "1개", base_plan()), ("print", "6홈 별 바퀴", "1개", star_plan())])
    out.append(f.save("215-assembly.svg", "215 6홈 별 바퀴 조립 그림"))
    return out


# ── 3D 자리(단계 그림·겹침 검사) ─────────────────────────
LT = H.THICK
FRAME = H.Frame("frame7x11", at=(-2 * STUD, LT / 2, -6 * STUD), i="+z", j="+x")   # 세운 7×11 틀(긴 변이 가로, y 0~8)
FOOT_N = (2, 10)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)       # −8, 56
FOOT_YC = LT / 2
FOOT_Y = (FOOT_YC - 4 * STUD, FOOT_YC + 2 * STUD)                     # 7칸 빔 끝 구멍 y −28 ~ 20(틀 = 앞에서 5번째 구멍)
DESK = -6 * STUD - 4.0 - LT                                           # 책상 = 발 빔 아랫면 −60
FOOT_Z = DESK + LT / 2
Y_BASE = (-T, 0.0)                     # 구동 원판 넓은 원판
Y_FRONT = (-2 * T, -T)                 # 잠금 원판·핀·별 바퀴
Y_BB = (LT, 2 * LT)                    # 두 축의 뒤 부시
AX_A = (Y_BB[1] - 6 * STUD, Y_BB[1])   # 구동 축(6칸) −32 ~ 16
Y_A_BUSH = (Y_FRONT[0] - LT, Y_FRONT[0])          # 구동 축 앞 부시 −23.6 ~ −15.6
Y_GEAR = (Y_A_BUSH[0] - LT, Y_A_BUSH[0])          # 12이 기어 손잡이 −31.6 ~ −23.6
AX_B = (Y_BB[1] - 5 * STUD, Y_BB[1])   # 별 바퀴 축(5칸) −24 ~ 16
Y_B_SP = (-LT, 0.0)                    # 별 바퀴 축 띄움 부시(넓은 원판 층, 레고 8)
Y_STAR = (-LT - T, -LT)                # 별 바퀴 −15.8 ~ −8 (띄움 부시 앞)
Y_B_BUSH = (Y_STAR[0] - LT, Y_STAR[0])
PIN_Y = (Y_FRONT[0] - 0.4, Y_BASE[1])  # 구동 핀: 넓은 원판 뒷면 0 ~ 앞으로 15.6(핀 16)


def _to3d(m, y_back):
    """뽑은 바닥면이 뒤(y_back), 위로 쌓은 쪽이 앞 — 앞에서 보면 위 그림과 같은 모양(돌림)"""
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (0.0, y_back, 0.0)))


def driver_at(alpha=ALPHA0):
    m = CM.layers([(base_plan(), 0, T), (lock_plan(), T, 2 * T)]).rotate((0, 0, alpha))
    return _to3d(m, Y_BASE[1])


def star3d(beta=BETA0):
    return _to3d(CM.layers([(star_plan(), 0, T)]).rotate((0, 0, beta)).translate((D, 0, 0)), Y_STAR[1])


def pin_xy(alpha=ALPHA0):
    return RF * math.cos(math.radians(alpha)), RF * math.sin(math.radians(alpha))


def inserts():
    return [("구동 축 A(6칸)", ("윗변", 3), "y"), ("별 바퀴 축 B(5칸)", ("윗변", 9), "y"),
            ("발 핀 왼쪽", ("아랫변", FOOT_N[0]), "z"), ("발 핀 오른쪽", ("아랫변", FOOT_N[1]), "z")]


def _foot(x):
    m = SD.box((x - 3.6, FOOT_Y[0] - 3.6, DESK), (x + 3.6, FOOT_Y[1] + 3.6, DESK + LT))
    for k in range(7):
        y = FOOT_Y[0] + k * STUD
        m = m - SD.cylinder((x, y, DESK - 1), (x, y, DESK + LT + 1), 2.45)
    return m


def solids3d(alpha=ALPHA0, beta=BETA0):
    px, pz = pin_xy(alpha)
    out = [("틀", SD.frame(FRAME)), ("구동 원판", driver_at(alpha)), ("별 바퀴", star3d(beta)),
           ("구동 핀", SD.cylinder((px, PIN_Y[0], pz), (px, PIN_Y[1], pz), 2.4)),
           ("구동 축", SD.axle((0, AX_A[0], 0), (0, AX_A[1], 0))), ("별 바퀴 축", SD.axle((D, AX_B[0], 0), (D, AX_B[1], 0))),
           ("구동 축 뒤 부시", SD.tube((0, Y_BB[0], 0), (0, Y_BB[1], 0), 3.6)), ("별 바퀴 축 뒤 부시", SD.tube((D, Y_BB[0], 0), (D, Y_BB[1], 0), 3.6)),
           ("구동 축 앞 부시", SD.tube((0, Y_A_BUSH[0], 0), (0, Y_A_BUSH[1], 0), 3.6)),
           ("12이 기어", SD.tube((0, Y_GEAR[0], 0), (0, Y_GEAR[1], 0), 12 / 2 - 1.25)),
           ("띄움 부시", SD.tube((D, Y_B_SP[0], 0), (D, Y_B_SP[1], 0), 3.6)), ("별 바퀴 앞 부시", SD.tube((D, Y_B_BUSH[0], 0), (D, Y_B_BUSH[1], 0), 3.6))]
    for x in FOOT_X:
        out += [(f"발 빔 x{x:.0f}", _foot(x)), (f"발 핀 x{x:.0f}", SD.cylinder((x, FOOT_YC, DESK), (x, FOOT_YC, DESK + 2 * LT), 2.4))]
    return out


ALLOWED = {frozenset(p) for p in [("구동 축", "구동 원판"), ("별 바퀴 축", "별 바퀴"), ("구동 핀", "구동 원판")]}   # 십자 구멍 / 핀 구멍


def overlaps3d():
    fw = run(1)
    poses = [(ALPHA0, BETA0), min(fw, key=lambda r: abs(r[0] - (ALPHA0 + 180 + 10)))]
    bad, worst, n = [], 0.0, 0
    for a, b in poses:
        sol = solids3d(a, b)
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                na, ma = sol[i]
                nb, mb = sol[j]
                if frozenset((na, nb)) in ALLOWED:
                    continue
                v, hit = SD.overlap(ma, mb)
                n += 1
                worst = max(worst, v)
                if hit:
                    bad.append(f"{na}↔{nb}(α {a:.0f}°) {v:.2f}")
    return bad, worst, n


def check():
    bad_ov, worst_ov, nov = overlaps3d()
    return [
        FRAME.check_row(inserts()),     # 틀 면을 꿰뚫는 축은 그 구멍에만, 발 핀은 위아래로 뚫린 옆 구멍에만(holes.py)
        ("레고·출력 부품끼리 겹치지 않음(쉬는 자리·핀이 홈을 미는 자리)", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("축 길이: 구동 6칸 = 부시 + 틀 + 구동 원판 + 부시 + 12이 기어", AX_A[1] - AX_A[0] == 6 * STUD and AX_A[0] <= Y_GEAR[0],
         f"축 y {AX_A[0]:.0f} ~ {AX_A[1]:.0f}, 손잡이 앞면 {Y_GEAR[0]:.1f}"),
        ("축 길이: 별 바퀴 5칸 = 부시 + 틀 + 띄움 부시 + 별 바퀴 + 부시", AX_B[1] - AX_B[0] == 5 * STUD and AX_B[0] <= Y_B_BUSH[0],
         f"축 y {AX_B[0]:.0f} ~ {AX_B[1]:.0f}, 앞 부시 앞면 {Y_B_BUSH[0]:.1f}"),
        ("발: 7칸 빔 둘이 틀 앞뒤로 받침, 원판이 책상에 안 닿음", FOOT_Y[0] - 3.6 <= Y_GEAR[0] and -R_BASE > DESK + 3,
         f"발 y {FOOT_Y[0] - 3.6:.1f} ~ {FOOT_Y[1] + 3.6:.1f} (손잡이 앞면 {Y_GEAR[0]:.1f}), 원판 아래 끝 z {-R_BASE:.1f} / 책상 {DESK:.0f}"),
    ] + _check2d()


def _check2d():
    fw, bw = run(1), run(-1)
    total = fw[-1][0] - bw[-1][0]
    # 쉬는 자리(핀이 홈 밖): 5곳이 60° 간격이어야 한다
    rests = []
    for a, b in list(reversed(bw)) + list(fw):
        px, py = RF * math.cos(math.radians(a)), RF * math.sin(math.radians(a))
        if math.hypot(px - D, py) > RT + 1:
            if not rests or abs(b - rests[-1][-1]) > 5:
                rests.append([b])
            else:
                rests[-1].append(b)
    rest_c = sorted(sum(r) / len(r) for r in rests)
    steps_ = [rest_c[i + 1] - rest_c[i] for i in range(len(rest_c) - 1)]
    nominal = [((c - 150) + 30) % 60 - 30 for c in rest_c]
    # 쉬는 동안 헐거움: 핀이 반대쪽(α=180)일 때 별 바퀴가 겹치지 않고 움직일 수 있는 폭
    free = [d / 10 for d in range(-40, 41) if _ov(ALPHA0, BETA0 + d / 10) <= 1e-6]
    play = (max(free) - min(free)) if free else 0.0
    bs = [b for _, b in bw] + [b for _, b in fw]
    star_total = max(bs) - min(bs)
    # 잠금 테 ↔ 오목 옆면 가장 가까운 거리(쉬는 동안), 핀 ↔ 홈 벽
    gaps = []
    for a, b in fw[::5]:
        gaps.append(driver_front(a).distance(star_at(b)))
    gmin = min(gaps)
    # 핀이 홈을 미는 한 번(별 바퀴가 50° 넘게 이어서 도는 구간)의 구동 원판 각
    span = []
    for lg in (fw, bw):
        i = 1
        while i < len(lg):
            if abs(lg[i][1] - lg[i - 1][1]) > 1e-6:
                j = i
                while j + 1 < len(lg) and abs(lg[j + 1][1] - lg[j][1]) > 1e-6:
                    j += 1
                if abs(lg[j][1] - lg[i - 1][1]) > 50:
                    span.append(abs(lg[j][0] - lg[i - 1][0]))
                i = j + 1
            else:
                i += 1
    w_star = min_wall(star_plan())
    thin_s = thin_area(star_plan())
    w_base = min_wall(base_plan())
    w_lock = min_wall(lock_plan())
    return [
        ("감기 끝 ↔ 풀기 끝 사이 구동 원판(설계표 약 5.01바퀴)", 4.8 < total / 360 < 5.2, f"{total:.1f}° = {total / 360:.2f}바퀴"),
        ("쉬는 자리 5곳, 60° 간격(오목 옆면 5곳)", len(rest_c) == 5 and all(abs(x - 60) < 1.5 for x in steps_),
         f"{len(rest_c)}곳, 간격 " + ", ".join(f"{x:.1f}" for x in steps_) + "°"),
        ("쉬는 자리가 제자리(오목 옆면이 잠금 원판을 봄)", max(abs(x) for x in nominal) < 1.5, f"어긋남 최대 {max(abs(x) for x in nominal):.2f}°"),
        ("쉬는 동안 헐거움(잠금 테가 잡음)", 0 < play < 3.0, f"별 바퀴 {play:.1f}°"),
        ("양 끝 사이 별 바퀴가 도는 각", 280 < star_total < 330, f"{star_total:.1f}° (60° × 4칸 + 양 끝에서 홈에 반쯤 밀린 채 멈춤)"),
        ("한 칸 밀리는 동안 구동 원판 각(핀이 홈을 미는 동안)", bool(span) and 50 < min(span) and max(span) < 90,
         f"{min(span):.0f}°~{max(span):.0f}° ({len(span)}번, 설계표 67.5°)" if span else "없음"),
        ("양 끝에서 막힘(볼록 옆면이 잠금 원판에 걸림)", len(fw) < 3000 and len(bw) < 3000, f"감기 {fw[-1][0] - ALPHA0:.0f}°, 풀기 {ALPHA0 - bw[-1][0]:.0f}° 에서 막힘"),
        ("도는 동안 구동 쪽 ↔ 별 바퀴 겹침 없음", gmin >= 0.0, f"가장 가까운 거리 {gmin:.2f} mm"),
        ("잠금 테 ↔ 오목 옆면 틈", RLF - RL >= 0.25, f"{RLF - RL:.2f} mm"),
        ("핀 ↔ 홈 벽 틈(한쪽)", SW - PIN_R >= 0.2, f"{SW - PIN_R:.2f} mm"),
        ("살 두께: 별 바퀴 십자 구멍 둘레 / 2 mm 보다 얇은 곳", w_star >= 2.0 and thin_s < 1.0, f"{w_star:.2f} mm / {thin_s:.2f} mm²"),
        ("살 두께: 구동 원판 구멍 둘레 / 잠금 원판", w_base >= 2.0 and w_lock >= 2.0, f"{w_base:.2f} / {w_lock:.2f} mm"),
        ("별 바퀴 축 부시 ↔ 구동 원판(뒤 층)", D - R_BASE - 3.75 >= 2.0, f"{D - R_BASE - 3.75:.1f} mm"),
    ]
