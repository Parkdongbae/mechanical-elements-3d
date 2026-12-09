# 210 굽은 홈 팔과 직선 막대 — 축에 단 쉼표 모양 굽은 홈 팔을 돌리면, 홈 속 핀을 단 세로 막대가 곧게 오르내리는데 빠르기가 고르지 않다.
# 설계표: docs/mm507-sheets/210.md (홈 가운데 선 ρ(φ) = 0.545 + 0.437·cos(φ − 51°), φ 66°~172°, 막대 선은 축에서 오른쪽 d = 0.175,
#   팔은 +6.5° ~ −95.5° 사이를 왔다 갔다 — 막대 선이 축을 지나지 않아 한 방향으로 계속 돌리면 핀이 홈 끝에서 빠진다)
# 레고: 설계표 × 45.7(d = 8 mm = 한 칸). 세로 15칸 빔(x = 8)이 받침, 그 뒤 3칸 빔이 팔 축(0, 0)을 받친다.
#   막대는 뽑은 긴 막대: 위쪽 긴 구멍에 부시 달린 3칸 핀 두 개(15칸 빔 13·14번 구멍)가 끼어 곧게 안내한다.
# 빔 하나로는 서지 못하고 팔이 축 아래로 30 mm 넘게 뻗어 책상에 닿으므로(예전 11칸 빔 설계), 15칸 빔으로 바꿔 팔 축을 빔 5번 높이에 두고
#   세운 11×15 틀(빔 뒤 한 칸, 394 처럼 3칸 핀으로 띄움)의 아랫변·윗변 5번에 빔 1번·15번을 달고, 틀 아랫변 2·10번 밑에 7칸 빔 발을 단다.
import math
from functools import lru_cache

import common as CM
import holes as H
import parts as P
from draw import *  # noqa: F401,F403

NO = 210
NAME = "굽은 홈 팔과 직선 막대"

K = STUD / 0.175            # 설계표 단위 → mm (45.7)
A_, B_, C0 = 0.545 * K, 0.437 * K, 51.0
PHI0, PHI1 = 66.0, 172.0    # 홈 양끝(팔 로컬 각)
DX = STUD                   # 막대 선: 축에서 오른쪽 8
TH_TOP, TH_BOT = 6.5, -95.5  # 팔 각 범위(도)
PIN_R, GW = 2.4, 2.65
BAND = 0.15 * K             # 홈 띠 반폭(설계표)
HUB_R = 0.385 * K           # 축 둘레 몸 반지름
GUIDE_Y = (8 * STUD, 9 * STUD)   # 고정 핀(15칸 빔 13·14번 구멍: y = 64, 72)
BAR_HW = 4.7
BUSH_R = 3.6

# ── 조립 자리(3D, 단계 그림·겹침 검사용): x 오른쪽, y 뒤(앞 = −y), z 위. 2D 그림 (x, y) → (x, z). 팔 축 = (0, 0, 0) ──
# 뒤 → 앞: 틀 y 8~16(빈칸 안에 12이 기어 손잡이) → 틈 y 0~8(3칸 빔) → 15칸 빔 y −8~0 → 막대 y −16~−8 → 팔 y −24~−16
FR_T = H.THICK
HB = 5                                            # 15칸 빔에서 팔 축 높이의 구멍 번호
VB_Z = [(k - HB) * STUD for k in range(1, 16)]   # 15칸 빔 구멍 1~15번 z(−32 ~ 80)
FRAME = H.Frame("frame11x15", at=(DX - 4 * STUD, 1.5 * FR_T, VB_Z[0]), i="+x", j="+z")   # 아랫변 5번 = (8, 12, −32)
FRAME_BOT = VB_Z[0] - 4.0                         # 틀 아랫면 −36
FOOT_N = (2, 10)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)   # −16, 48
FOOT_YC = 1.5 * FR_T
FOOT_Y = (FOOT_YC - 5 * STUD, FOOT_YC + STUD)     # 7칸 빔 끝 구멍 y −28 ~ 20
FOOT_TOP = FRAME_BOT
FOOT_Z = FOOT_TOP - 4.0
FLOOR = FOOT_TOP - STUD                           # 책상 −44
FOOT_PIN = (FOOT_TOP - STUD, FRAME_BOT + STUD)
Y_V = (-FR_T, 0.0)
Y_B3 = (0.0, FR_T)                                # 3칸 빔(틈)
Y_HANDLE = (FR_T, 2 * FR_T)                       # 12이 기어(틀 빈칸 안)
Y_BAR = (-FR_T - T, -FR_T)
Y_ARM = (-FR_T - 2 * T, -FR_T - T)
AX5 = (2 * FR_T, 2 * FR_T - 5 * STUD)             # 5칸 축 y 16 ~ −24
TH_SHOW = TH_TOP                                  # 그림 자세: 막대 맨 위


def rho(phi):
    return A_ + B_ * math.cos(math.radians(phi - C0))


def cl_pt(phi):
    r = rho(phi)
    return (r * math.cos(math.radians(phi)), r * math.sin(math.radians(phi)))


@lru_cache(None)
def slot_poly():
    return LineString([cl_pt(p) for p in np.linspace(PHI0, PHI1, 300)]).buffer(GW, 32)


@lru_cache(None)
def arm_outline():
    band = LineString([cl_pt(p) for p in np.linspace(60, 178, 300)]).buffer(BAND, 32)
    hub = Point(0, 0).buffer(HUB_R, 96)
    return unary_union([band, hub]).buffer(0.06 * K, 32).buffer(-0.06 * K, 32)


@lru_cache(None)
def arm_plan():
    return arm_outline().difference(slot_poly()).difference(P.cross_hole(0, 0))


def bar_slot_range():
    ys = [g - pin_y(t) for g in GUIDE_Y for t in (TH_TOP, TH_BOT)]
    return min(ys), max(ys)


def bar_plan():
    y0, y1 = bar_slot_range()
    top = y1 + GW + 2.5
    body = LineString([(0, 0), (0, top - BAR_HW)]).buffer(BAR_HW, 32)
    slot = LineString([(0, y0), (0, y1)]).buffer(GW, 32)
    return body.difference(slot).difference(P.round_hole(0, 0))


PARTS = [
    dict(file="210-curved-slot-arm.stl", label="쉼표 모양 굽은 홈 팔", count=1, make=lambda: CM.layers([(arm_plan(), 0, T)]), probe=None),
    dict(file="210-slide-bar.stl", label="세로 막대(핀 구멍 + 긴 구멍)", count=1, make=lambda: CM.layers([(bar_plan(), 0, T)]), probe=[(0, 0)]),
]


# ── 움직임 ──
def pin_phi(th):
    """팔이 th(도) 돌았을 때 핀이 있는 홈 위 로컬 각 φ: ρ(φ)·cos(φ + th) = DX"""
    g = lambda p: rho(p) * math.cos(math.radians(p + th)) - DX  # noqa: E731
    lo, hi = 60.0, 178.0
    for _ in range(60):
        m = (lo + hi) / 2
        if g(lo) * g(m) <= 0:
            hi = m
        else:
            lo = m
    return (lo + hi) / 2


def pin_y(th):
    p = pin_phi(th)
    return rho(p) * math.sin(math.radians(p + th))


def arm_at(th, g=None):
    return rot(arm_plan() if g is None else g, th, 0, 0)


def _pressure(th):
    """밀리는 각: 홈 법선 ↔ 막대가 움직이는 방향(세로)"""
    p = pin_phi(th)
    a, b = cl_pt(p - 0.05), cl_pt(p + 0.05)
    c, s = math.cos(math.radians(th)), math.sin(math.radians(th))
    tx, ty = (b[0] - a[0]) * c - (b[1] - a[1]) * s, (b[0] - a[0]) * s + (b[1] - a[1]) * c
    tl = math.hypot(tx, ty)
    ny = tx / tl
    return math.degrees(math.acos(min(1.0, abs(ny))))


def _sag(th):
    """무게로 내려앉은 막대: 설계 높이에서 아래로 핀이 홈 벽에 걸릴 때까지"""
    y0 = pin_y(th)
    arm = arm_at(th)
    lo, hi = 0.0, None
    while lo < 3.0:
        if Point(DX, y0 - lo - 0.02).buffer(PIN_R, 32).intersection(arm).area > 1e-6:
            hi = lo + 0.02
            break
        lo += 0.02
    if hi is None:
        return 3.0
    for _ in range(14):
        m = (lo + hi) / 2
        if Point(DX, y0 - m).buffer(PIN_R, 32).intersection(arm).area > 1e-6:
            hi = m
        else:
            lo = m
    return lo


GUIDE = dict(
    principle="축과 함께 굽은 홈 팔을 돌리면 홈 속 핀이 세로 막대를 밀어 올리거나 내려요. 막대는 곧게만 움직이는데, 팔이 같은 각을 돌아도 홈이 핀 자리에서 "
              "얼마나 기울었는지에 따라 막대가 조금 또는 많이 움직여요. 그래서 막대의 빠르기가 고르지 않아요.",
    lego=[("frame11x15", 1, "뒤판(세움)"), ("beam15", 1, "받침(세로)"), ("pin3", 2, "빔 ↔ 틀(한 칸 띄움)"), ("beam7", 2, "발(틀 밑에 앞뒤로)"),
          ("beam3_yellow", 1, "팔 축 받침(뒤)"), ("axle5", 1, "팔 축"), ("pin", 4, "막대의 핀 1, 받침 잇기 1, 발 2"),
          ("pin3_bush", 2, "막대 안내 고정 핀"), ("gear12", 1, "손잡이")],
    steps=[
        "11×15 틀(하늘색)을 긴 변이 위아래로 가게 세워요. 아랫변 2번·10번(왼쪽부터 센 번호, 위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂고, 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 끼워 발로 써요(앞쪽으로 더 길게). "
        "틀 아랫변 5번·윗변 5번(앞뒤로 뚫린 구멍)에 3칸 핀(파랑)을 꽂고 15칸 빔(검정)의 1번·15번 구멍을 끼워 틀 앞에 한 칸 띄워 세워요. 빔 구멍은 아래부터 1~15번이에요.",
        "3칸 빔(노랑)을 틀과 빔 사이 틈에 가로로 대고, 3칸 빔 3번 구멍을 15칸 빔 5번 구멍에 핀(검정)으로 이어요. 3칸 빔 2번 구멍이 팔 축 자리(15칸 빔에서 왼쪽으로 한 칸)예요.",
        "5칸 축(연회색)을 뒤에서 12이 기어(손잡이, 틀 빈칸 안) → 3칸 빔 2번 구멍으로 꽂아 앞으로 내요.",
        "세로 막대 아래 끝 둥근 구멍에 핀(검정)을 앞으로 나오게 꽂아요. 막대를 15칸 빔 앞에 대고, 긴 구멍 너머로 부시 달린 3칸 핀(연회색) 두 개를 15칸 빔 13번·14번 구멍에 꽂아요.",
        "굽은 홈 팔을 뽑을 때 위였던 면이 앞을 보게 축에 끼우면서 막대의 핀을 홈에 넣어요. 손잡이를 돌려 막대가 맨 위일 때 핀이 홈 바깥 끝(위) 가까이 오게 맞춰요. "
        "손잡이를 고른 빠르기로 약 100° 돌렸다 되돌리며, 막대가 맨 위에서는 천천히·가운데 아래에서는 빨리 움직이는 것을 봐요.",
    ],
    ask=["팔을 10° 씩 똑같이 돌릴 때 막대는 언제 가장 조금, 언제 가장 많이 움직일까요?",
         "팔을 한 방향으로 계속 돌리면 어떻게 될까요? 왜 막대 선이 축을 지나지 않으면 그럴까요?"],
    note="팔과 막대 모두 바닥에 눕혀 지지대 없이 뽑아요. 팔은 한 층짜리라 뒤집어 끼우면 홈이 거울처럼 바뀌어요 — 뽑을 때 위였던 면(바닥에 닿지 않은 면)이 앞을 보게 끼워요.",
    simplify=["책은 '축을 돌린다'고 했지만, 판화의 홈과 막대 자리로는 팔이 약 102° 사이를 왔다 갔다 돌 때만 핀이 홈에 남아요(설계표와 같음). 그래서 손잡이를 앞뒤로 돌려요.",
              "책의 위·아래 안내 부시 대신, 뽑은 막대의 긴 구멍에 고정 핀 두 개가 끼어 곧게 안내해요. 막대는 핀 위쪽만 길게 만들었어요.",
              "책의 축받이 대신 세로 15칸 빔과 뒤의 3칸 빔이 팔 축을 받쳐요. 손잡이(12이 기어)는 책에 없는 것을 더했어요.",
              "빔 하나로는 서지 못하고 팔이 축 아래로 30 mm 넘게 내려가 책상에 닿아서, 15칸 빔을 세운 11×15 틀 앞에 달아 팔 축을 높이고 틀 밑에 7칸 빔 둘을 발로 달았어요."],
)


# ── 조립 자리에 놓은 출력 부품(3D) — 팔·막대 모두 뽑을 때 위였던 면이 앞(−y): 제 (u, v, w) → (u, y뒷면 − w, v), 돌림이라 거울 아님 ──
def _front(man, y_back):
    return man.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (0.0, y_back, 0.0)))


def arm_3d(th=TH_SHOW):
    return _front(CM.layers([(arm_at(th), 0, T)]), Y_ARM[1])


def bar_3d(th=TH_SHOW):
    return _front(CM.layers([(mv(bar_plan(), DX, pin_y(th)), 0, T)]), Y_BAR[1])


def inserts():
    return [("빔 1번 3칸 핀", ("아랫변", 5), "y"), ("빔 15번 3칸 핀", ("윗변", 5), "y")] + [(f"발 핀 {n}번", ("아랫변", n), "z") for n in FOOT_N]


def _vbeam(x, zs, y0, y1):
    import solids as SD
    m = SD.box((x - 3.6, y0, min(zs) - 3.6), (x + 3.6, y1, max(zs) + 3.6))
    for z in zs:
        m = m - SD.cylinder((x, y0 - 1, z), (x, y1 + 1, z), 2.45)
    return m


def solids3d(th=TH_SHOW):
    import solids as SD
    out = [("뒤판", SD.frame(FRAME)), ("15칸 빔", _vbeam(DX, VB_Z, *Y_V))]
    b3 = SD.box((-STUD - 3.6, Y_B3[0], -3.6), (STUD + 3.6, Y_B3[1], 3.6))
    for x in (-STUD, 0.0, STUD):
        b3 = b3 - SD.cylinder((x, Y_B3[0] - 1, 0), (x, Y_B3[1] + 1, 0), 2.45)
    out.append(("3칸 빔", b3))
    for z in (VB_Z[0], VB_Z[14]):
        out.append((f"3칸 핀 z{z:.0f}", SD.cylinder((DX, -FR_T, z), (DX, 2 * FR_T, z), 2.4)))
    out.append(("받침 잇는 핀", SD.cylinder((DX, -FR_T, 0), (DX, FR_T, 0), 2.4)))
    for x in FOOT_X:
        out.append((f"발 핀 x{x:.0f}", SD.cylinder((x, FOOT_YC, FOOT_PIN[0]), (x, FOOT_YC, FOOT_PIN[1]), 2.4)))
        bm = SD.box((x - 3.6, FOOT_Y[0] - 3.6, FLOOR), (x + 3.6, FOOT_Y[1] + 3.6, FOOT_TOP))
        for k in range(7):
            y = FOOT_Y[0] + STUD * k
            bm = bm - SD.cylinder((x, y, FLOOR - 1), (x, y, FOOT_TOP + 1), 2.45)
        out.append((f"발 7칸 빔 x{x:.0f}", bm))
    out.append(("5칸 축", SD.axle((0, AX5[0], 0), (0, AX5[1], 0))))
    out.append(("12이 기어", SD.tube((0, Y_HANDLE[0], 0), (0, Y_HANDLE[1], 0), 6.8)))
    yp = pin_y(th)
    out.append(("막대 핀", SD.cylinder((DX, Y_BAR[1], yp), (DX, Y_ARM[0], yp), 2.4)))
    for g in GUIDE_Y:
        out.append((f"고정 핀 z{g:.0f}", SD.cylinder((DX, Y_V[1], g), (DX, Y_BAR[0], g), 2.4)))
        out.append((f"고정 핀 부시 z{g:.0f}", SD.tube((DX, Y_BAR[0], g), (DX, Y_ARM[0], g), BUSH_R, 2.0)))
    out += [("굽은 홈 팔", arm_3d(th)), ("세로 막대", bar_3d(th))]
    return out


ALLOWED = {("5칸 축", "굽은 홈 팔"), ("5칸 축", "12이 기어"), ("막대 핀", "세로 막대"), ("고정 핀 z64", "세로 막대"), ("고정 핀 z72", "세로 막대"),
           ("고정 핀 z64", "고정 핀 부시 z64"), ("고정 핀 z72", "고정 핀 부시 z72")}   # 십자 구멍 / 한 부품(부시 달린 핀) / 핀 ↔ 막대 구멍(2D 로 봄)


def rows3d():
    import solids as SD
    bad, worst, n = [], 0.0, 0
    for th in (TH_TOP, (TH_TOP + TH_BOT) / 2, TH_BOT):
        sol = solids3d(th)
        n = len(sol)
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                a, b = sol[i][0], sol[j][0]
                if (a, b) in ALLOWED or (b, a) in ALLOWED:
                    continue
                v, hit = SD.overlap(sol[i][1], sol[j][1])
                worst = max(worst, v)
                if hit:
                    bad.append(f"{a}↔{b} {v:.2f}(팔 {th:.0f}°)")
    sweep = unary_union([arm_at(t, arm_outline()) for t in np.linspace(TH_BOT, TH_TOP, 52)])
    low = sweep.bounds[1]
    feet = unary_union([box(x - 3.6, FLOOR, x + 3.6, FOOT_TOP) for x in FOOT_X])
    gap_feet = sweep.distance(feet)
    win = frame_window(11, 15, FRAME.at[0], FRAME.at[2])
    hd_in = Point(0, 0).buffer(6.8 + 0.5).within(win)
    stack = [Y_HANDLE, Y_B3, Y_V, Y_BAR, Y_ARM]
    seq = all(abs(stack[i][0] - stack[i + 1][1]) < 0.25 for i in range(len(stack) - 1))
    f0, f1 = FOOT_Y[0] - 3.6, FOOT_Y[1] + 3.6
    return [
        FRAME.check_row(inserts(), "앞뒤로 꽂는 3칸 핀은 앞뒤로 뚫린 구멍에, 발 핀은 위아래로 뚫린 옆 구멍에"),
        ("레고·출력 부품끼리 겹치지 않음(팔 맨 위·가운데·맨 아래, 입체)", not bad,
         "; ".join(bad[:6]) if bad else f"입체 {n}개 짝마다 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("5칸 축 차례(손잡이 → 3칸 빔 → 빔 자리 → 막대 자리 → 팔)가 길이 40 에 맞음", seq and AX5[0] - AX5[1] == 5 * STUD and AX5[0] == Y_HANDLE[1] and AX5[1] <= Y_ARM[0] + 0.2,
         f"축 y {AX5[0]:.0f} ~ {AX5[1]:.0f}, 팔 앞면 {Y_ARM[0]:.1f}"),
        ("손잡이(12이 기어)가 틀 빈칸 안에서 돎", hd_in, f"틀 빈칸 x {win.bounds[0]:.1f}~{win.bounds[2]:.1f}, z {win.bounds[1]:.1f}~{win.bounds[3]:.1f}"),
        ("팔이 도는 범위 전체에서 발·책상에 안 닿음", low - FLOOR >= 3.0 and gap_feet >= 2.0,
         f"팔 가장 낮은 곳 z {low:.1f}(책상 {FLOOR:.0f}), 발 빔(윗면 {FOOT_TOP:.0f})까지 {gap_feet:.1f} mm"),
        ("3칸 핀 길이 = 빔 + 틈 + 틀, 발 핀 = 발 빔 + 틀", 3 * STUD == FR_T * 3 and FOOT_PIN[1] - FOOT_PIN[0] == 2 * STUD, "3칸 핀 24, 2칸 핀 16"),
        ("발: 7칸 빔 둘이 앞뒤로 받쳐 서 있음", f0 <= Y_ARM[0] + 4.0 and f1 >= 2 * FR_T + 4.0 and FOOT_X[1] - FOOT_X[0] >= 6 * STUD,
         f"발 y {f0:.1f} ~ {f1:.1f}(틀 y 8 ~ 16, 팔 앞면 {Y_ARM[0]:.1f}), 두 발 사이 {FOOT_X[1] - FOOT_X[0]:.0f} mm"),
    ]


def check():
    ths = np.linspace(TH_BOT, TH_TOP, 103)
    out_max, gap_lo, end_lo = 0.0, 9e9, 9e9
    for th in ths[::3]:
        q = Point(DX, pin_y(th))
        g = rot(slot_poly(), th, 0, 0)
        out_max = max(out_max, q.buffer(PIN_R, 32).difference(g).area)
        gap_lo = min(gap_lo, g.boundary.distance(q) - PIN_R)
        p = pin_phi(th)
        # 홈 양끝(둥근 끝 중심)까지 홈을 따라 남은 각 → 길이
        end_lo = min(end_lo, min(p - PHI0, PHI1 - p))
    ys = [pin_y(t) for t in ths]
    travel = max(ys) - min(ys)
    # 같은 팔 각(10.2°)마다 막대가 움직인 거리(맨 위 → 맨 아래)
    ts = [TH_TOP - 10.2 * k for k in range(11)]
    yk = [pin_y(t) for t in ts]
    st = [yk[k] - yk[k + 1] for k in range(10)]
    pres = [_pressure(t) for t in ths[::3]]
    sags = [_sag(t) for t in ths[::6]]
    # 막대 안내
    y0, y1 = bar_slot_range()
    slot = LineString([(0, y0), (0, y1)]).buffer(GW, 32)
    gout = max(Point(0, g - pin_y(t)).buffer(2.4, 32).difference(slot).area for g in GUIDE_Y for t in ths[::6])
    # 고정 핀의 부시 ~ 팔(팔이 지나가는 모든 자리)
    sweep = unary_union([arm_at(t, arm_outline()) for t in ths[::4]])
    bush_clear = min(sweep.distance(Point(DX, g)) for g in GUIDE_Y) - BUSH_R
    # 막대 아래 끝 ~ 팔 축(막대가 가장 낮을 때)
    bot_clear = min(ys) - BAR_HW - 2.56
    side_clear = DX - BAR_HW - 2.56
    ap = arm_plan()
    hub_wall = Point(0, 0).buffer(HUB_R).exterior.distance(P.cross_hole(0, 0))
    return rows3d() + [
        ("핀이 늘 홈 안(팔 +6.5° ~ −95.5°) / 틈", out_max < 1e-4 and gap_lo >= 0.2, f"홈 밖 넓이 {out_max:.5f} mm², 틈 최소 {gap_lo:.3f} mm"),
        ("핀이 홈 끝에 닿지 않음(홈을 따라 남은 각)", end_lo > 4.0, f"최소 {end_lo:.1f}°(약 {math.radians(end_lo) * rho(PHI1):.1f} mm 이상)"),
        ("막대가 오르내리는 거리", 20 <= travel <= 32, f"{travel:.1f} mm (핀 높이 {min(ys):.1f} ~ {max(ys):.1f})"),
        ("빠르기가 변함: 팔 10.2° 마다 막대가 움직인 거리(맨 위 → 맨 아래)", max(st) / min(st) > 1.6,
         " · ".join(f"{v:.2f}" for v in st) + f" mm (가장 큰 것 ÷ 가장 작은 것 {max(st) / min(st):.2f})"),
        ("밀리는 각(홈 법선 ↔ 막대 방향, 홈이 막대를 비스듬히 미는 정도)", max(pres) < 30, f"{min(pres):.0f}° ~ {max(pres):.0f}°"),
        ("막대가 무게로 처지는 거리(틈만큼)", max(sags) < 0.6, f"{min(sags):.2f} ~ {max(sags):.2f} mm"),
        ("고정 핀이 늘 막대 긴 구멍 안", gout < 1e-4, f"밖 넓이 {gout:.5f} mm²"),
        ("고정 핀의 부시 ~ 팔이 지나가는 자리", bush_clear >= 0.5, f"{bush_clear:.2f} mm"),
        ("막대 아래 끝 ~ 팔 축(막대가 가장 낮을 때, 막대는 축보다 늘 위)", bot_clear >= 1.0, f"{bot_clear:.2f} mm"),
        ("살 두께: 홈 둘레 / 2 mm 보다 얇은 넓이", BAND - GW >= 2.0 and thin_area(ap) < 1.0, f"{BAND - GW:.2f} mm / {thin_area(ap):.2f} mm²"),
        ("살 두께: 십자 구멍 둘레 / 막대", hub_wall >= 2.0 and min_wall(bar_plan()) >= 2.0 and BAR_HW - GW >= 2.0,
         f"{hub_wall:.2f} / {min(min_wall(bar_plan()), BAR_HW - GW):.2f} mm"),
    ]


def _scene(f, th, title):
    yp = pin_y(th)
    fr = frame(11, 15, FRAME.at[0], FRAME.at[2])[0]
    f.lego(fr, "frame11x15", 0.25, 0.9, dash="4 2")
    for x in FOOT_X:
        f.lego(box(x - 3.6, FLOOR, x + 3.6, FOOT_TOP), "beam7", 0.35, 0.9, dash="4 2")
    g, pts = beam(15, DX, VB_Z[0], 90)
    f.lego(g, "beam15", 0.6, 0.9)
    hole_numbers(f, pts, dx=6.8, dy=-1.0)
    g3, _ = beam(3, -STUD, 0)
    f.lego(g3, "beam3_yellow", 0.5, 0.9, dash="4 2")
    f.printed(mv(bar_plan(), DX, yp), 0.95, "hp2")
    for gy in GUIDE_Y:
        f.lego(Point(DX, gy).buffer(BUSH_R, 32), "pin3_bush", 1.0, 0.9)
    f.path(arm_at(th, arm_outline()), LC.PRINT_FILL, "none", 0, 0.25)
    f.printed(arm_at(th), 0.6)
    f.pin(DX, yp)
    f.axle(0, 0, th, key="axle5")
    X, _ = f.xy(0, 0)
    f.text(X, f.oy + f.s * 52, title, "t", px=True)


def draw():
    out = []
    f = Fig(800, 480)
    f.text(20, 32, "210 쉼표 모양 굽은 홈 팔 1개 + 세로 막대 1개 뽑기", "h", "start", px=True)
    f.at(250, 262, 4.0)
    f.printed(arm_plan())
    f.polyline([cl_pt(p) for p in np.linspace(PHI0, PHI1, 120)], C["red"], 0.9, dash="4 3")
    cross_mark(f, 0, 0)
    f.label(*cl_pt(PHI0), 34, 50, f"홈 바깥 끝(축에서 {rho(PHI0):.0f})", "start")
    f.label(*cl_pt(PHI1), -40, -24, f"홈 안쪽 끝(축에서 {rho(PHI1):.0f})", "start")
    f.label(0, -HUB_R + 2, 10, -26, "십자 구멍(팔 축)", "start")
    f.at(650, 330, 3.2)
    f.printed(bar_plan())
    round_mark(f, 0, 0)
    f.label(0, 0, -10, -8, "핀 구멍(아래 끝)", "end")
    y0, y1 = bar_slot_range()
    f.label(0, (y0 + y1) / 2, -10, (y0 + y1) / 2, "긴 구멍: 고정 핀 2개", "end")
    notes(f, 410, [f"팔 두께 {T}. 홈 가운데 선(빨간 점선): 축에서 거리 ρ = {A_:.1f} + {B_:.1f}·cos(φ − 51°), φ = 66°~172°. 홈 폭 {2 * GW:.1f}, 홈 둘레 살 {BAND - GW:.1f}.",
                   f"세로 막대: 폭 {2 * BAR_HW:.1f}, 두께 {T}. 아래 끝 핀 구멍의 핀이 팔의 홈에 들어간다.",
                   "뽑기: 둘 다 눕혀서, 지지대 없음."], x=20)
    out.append(f.save("210-parts.svg", "210 굽은 홈 팔과 세로 막대 부품 그림"))

    f = Fig(860, 700)
    f.text(20, 32, "210 조립 — 앞에서 본 모습(팔은 비쳐 보이게, 3칸 빔·세운 11×15 틀·발은 뒤 점선)", "h", "start", px=True)
    f.at(220, 365, 2.4)
    _scene(f, TH_TOP, f"팔 +{TH_TOP}°: 막대 맨 위")
    f.label(0, 0, -62, -30, "3칸 빔 2번 구멍: 팔 축", "start")
    f.label(DX, GUIDE_Y[1], DX + 16, GUIDE_Y[1] + 6, "15칸 빔 13·14번: 부시 달린 3칸 핀", "start")
    f.at(620, 365, 2.4)
    _scene(f, TH_BOT, f"팔 {TH_BOT}°: 막대 맨 아래")
    f.label(DX, pin_y(TH_BOT), DX - 30, -30, "막대 아래 끝 핀(홈 속)", "end")
    f.line(DX + 16, pin_y(TH_TOP), DX + 16, pin_y(TH_BOT), "arr", True, True)
    f.text(DX + 18, (pin_y(TH_TOP) + pin_y(TH_BOT)) / 2, f"{pin_y(TH_TOP) - pin_y(TH_BOT):.0f} mm", "s", "start")
    y = notes(f, 520, [
        "층(뒤 → 앞): 세운 11×15 틀(빈칸 안에 12이 기어 손잡이) → 틈(3칸 빔, 축 받침) → 15칸 빔(세로, 틀 아랫변·윗변 5번에 3칸 핀) → 세로 막대 → 굽은 홈 팔 / 고정 핀의 부시.",
        "팔 축: 5칸 축(손잡이·3칸 빔·빈칸·빈칸·팔). 3칸 빔 3번 구멍 ↔ 15칸 빔 5번 구멍은 핀으로 잇는다. 틀 아랫변 2·10번 밑에 7칸 빔 발.",
        "팔을 +6.5° → −95.5° 로 고르게 돌리면 막대가 26 mm 내려가는데, 처음엔 천천히·가운데 아래에서 빨리 간다.",
    ])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "쉼표 모양 굽은 홈 팔", "1개", arm_plan()), ("print", "세로 막대", "1개", bar_plan())])
    out.append(f.save("210-assembly.svg", "210 굽은 홈 팔과 직선 막대 조립 그림"))
    return out
