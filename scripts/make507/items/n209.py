# 209 타원 구름 접촉 — 초점에 축이 있는 같은 크기 타원 바퀴 2개. 반 바퀴는 매끈한 면끼리 밀며 구르고,
# 나머지 반 바퀴는 이로 물린다. 왼쪽 바퀴 먼 끝의 안내 핀을 오른쪽 바퀴 앞의 갈래 걸쇠가 받아 첫 이를 제자리로 이끈다.
# 설계표: docs/mm507-sheets/209.md — 피치 곡선 r = a(1−e²)/(1−e cos φ), e = 0.6, 축 사이 2a, r1 + r2 = 2a.
# 왼쪽(몰이) 이 가운데 s = i·PP (i = 0..H), 오른쪽 s = (j + ½)·PP (j = 0..H−1), 둘레를 2H 칸으로 나눈다. 매끈한 곳은 피치선 그대로.
# 걸쇠 홈 = 안내 핀이 θ₁ ∈ [−20°, 20°] 동안 지나가는 길의 볼록 껍질 + 틈(설계표와 같은 방법), 한 바퀴 핀 길도 비켜 깎는다.
import math
from functools import lru_cache

import numpy as np
from shapely.geometry import MultiPoint

import common as CM
import holes as H_
import parts as P
from draw import *  # noqa: F401,F403

NO = 209
NAME = "타원 구름 접촉"

EA, EE = 3 * STUD, 0.6          # 긴 반지름 24, 이심률 → 축 사이 48 (15칸 빔 3번·9번)
C_D = 2 * EA
NC = 32                         # 둘레 칸 수(이 자리)
H = NC // 2
SHRINK = 0.016
PEG_R, PEG_AT = 1.3, EA * (1 + EE) - 1.8     # 안내 핀(왼쪽 바퀴 먼 끝 이 위, 앞 층)
FORK_R0, FORK_R1 = 4.6, 17.5
FORK_A0, FORK_A1 = 105, 255
HUB_R = 9.5
DOT = (6.0, 0.0)                # 맞춤 점 구멍(오른쪽 바퀴·걸쇠)
DOT_D = 1.6
FORK_CLR = 0.4

# ── 조립 자리(3D, 단계 그림·겹침 검사용): x 오른쪽, y 뒤(앞 = −y), z 위. 2D 그림 (x, y) → (x, z). 왼쪽 축 = (0, 0, 0) ──
# 가로 15칸 빔(y −8~0)은 1번~15번 구멍이 x −16~96. 빔만으로는 두께 8 mm 모서리로 서지 못하고, 타원 바퀴(먼 끝 38.4)가
# 빔 아래로 내려가 책상에 닿으므로, 빔 뒤에 11×15 틀을 긴 변이 가로로 세워(y 0~8) 왼변 7번·오른변 7번(앞뒤로 뚫린 구멍)에
# 빔 1번·15번을 핀으로 달고, 틀 아랫변 2번·14번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂아 9칸 빔 둘을 앞뒤로 눕혀 발로 쓴다.
FR_T = H_.THICK                                   # 레고 두께 8
FRAME = H_.Frame("frame11x15", at=(-16.0, FR_T / 2, -48.0), i="+z", j="+x")   # 왼변 7번 = (−16, 4, 0)
BEAM_X = [-16.0 + STUD * k for k in range(15)]   # 빔 구멍 1~15번
FRAME_BOT = -48.0 - 4.0                           # 틀 아랫면 −52
FOOT_N = (2, 14)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)   # −8, 88
FOOT_YC = FR_T / 2
FOOT_Y = (FOOT_YC - 6 * STUD, FOOT_YC + 2 * STUD)   # 9칸 빔 끝 구멍 y −44 ~ 20 (앞으로 6칸, 뒤로 2칸)
FOOT_TOP = FRAME_BOT
FOOT_Z = FOOT_TOP - 4.0
FLOOR = FOOT_TOP - STUD                           # 책상 −60
FOOT_PIN = (FOOT_TOP - STUD, FRAME_BOT + STUD)    # 발 핀(2칸) z −60 ~ −44
Y_V = (-FR_T, 0.0)                                # 15칸 빔
Y_L1 = (-FR_T - T, -FR_T)                         # 바퀴 층 −15.8 ~ −8
Y_L2 = (-FR_T - 2 * T, -FR_T - T)                 # 걸쇠·안내 핀 층 −23.6 ~ −15.8
# 축 차례(뒤 → 앞): (이름, y 앞, y 뒤)
AXL = (0.0, -4 * STUD)                            # 왼쪽 4칸 축 y 0 ~ −32
LSTACK = [("15칸 빔", -FR_T, 0.0), ("몰이 바퀴", Y_L1[0], Y_L1[1]), ("부시", Y_L1[0] - FR_T, Y_L1[0]),
          ("2칸 빔", Y_L1[0] - 2 * FR_T, Y_L1[0] - FR_T)]
RSTACK = [("15칸 빔", -FR_T, 0.0), ("따름 바퀴", Y_L1[0], Y_L1[1]), ("갈래 걸쇠", Y_L2[0], Y_L2[1]), ("부시", Y_L2[0] - FR_T, Y_L2[0])]
CRANK_DEG = 180.0                                 # 그림 자세: 2칸 빔(손잡이 팔)이 왼쪽을 봄
TH_SHOW = 19.96                                   # 그림 자세: 판화 자세(매끈한 면끼리 맞닿음)


@lru_cache(None)
def table(n=20000):
    ph = np.linspace(0, 2 * math.pi, n + 1)
    lr = EA * (1 - EE * EE)
    r = lr / (1 - EE * np.cos(ph))
    x, y = r * np.cos(ph), r * np.sin(ph)
    s = np.concatenate([[0], np.cumsum(np.hypot(np.diff(x), np.diff(y)))])
    t = np.unwrap(np.arctan2(np.gradient(y), np.gradient(x)))
    return ph, x, y, s, t


def L_all():
    return table()[3][-1]


def PP():
    return L_all() / NC


def MOD():
    return PP() / math.pi


def r_of(phi):
    return EA * (1 - EE * EE) / (1 - EE * math.cos(phi))


def S_of(phi):
    ph, x, y, s, t = table()
    return float(np.interp(phi % (2 * math.pi), ph, s))


def phi_of(sv):
    ph, x, y, s, t = table()
    return float(np.interp(sv % L_all(), s, ph))


def ht(u):
    """이 가운데에서 u 피치 떨어진 곳의 높이(033 과 같은 사다리꼴)"""
    m = MOD()
    ha, hd = 0.85 * m, 1.05 * m
    top, bot = 0.13 - SHRINK, 0.36 - SHRINK
    u = abs(u)
    if u <= top:
        return ha
    if u >= bot:
        return -hd
    return ha - (ha + hd) * (u - top) / (bot - top)


def _inside(sv, a, b):
    L = L_all()
    return any(a <= v <= b for v in (sv, sv - L, sv + L))


def outline(side, per=1600):
    ph, x, y, s, t = table()
    p, L = PP(), L_all()
    if side == "L":
        s0, full, bands = 0.0, (-0.5 * p, (H + 0.5) * p), [(-1.0 * p, -0.5 * p), ((H + 0.5) * p, (H + 1.0) * p)]
    else:
        s0, full, bands = 0.5 * p, (0.0, H * p), [(-0.5 * p, 0.0), (H * p, (H + 0.5) * p)]
    pts = []
    for k in range(per * 2):
        sv = L * k / (per * 2)
        q = (sv - s0) / p
        u = q - round(q)
        if _inside(sv, *full):
            h = ht(u)
        elif any(_inside(sv, a, b) for a, b in bands):
            h = min(ht(u), 0.0)
        else:
            h = 0.0
        X = np.interp(sv, s, x)
        Y = np.interp(sv, s, y)
        ta = np.interp(sv, s, t)
        pts.append((X + math.sin(ta) * h, Y - math.cos(ta) * h))
    return Polygon(pts).buffer(0)


def peg():
    return Point(PEG_AT, 0).buffer(PEG_R, 48)


@lru_cache(None)
def gearL():
    body = outline("L")
    return body.difference(P.cross_hole(0, 0)), body


@lru_cache(None)
def gearR():
    body = outline("R")
    return body.difference(unary_union([P.cross_hole(0, 0), Point(*DOT).buffer(DOT_D / 2, 24)])), body


def pose(th1):
    """왼쪽 각 θ₁(반시계 +, 왼쪽 축이 원점) → 오른쪽 각 θ₂(오른쪽 축 (2a, 0)), 왼쪽 접점 반지름"""
    phi1 = (-th1) % (2 * math.pi)
    s1 = S_of(phi1)
    phi2 = phi_of(L_all() / 2 - s1)
    return math.pi - phi2, r_of(phi1)


def peg_in_R(th1):
    """안내 핀 가운데를 오른쪽 바퀴 좌표로"""
    th2, _ = pose(th1)
    wx, wy = PEG_AT * math.cos(th1), PEG_AT * math.sin(th1)
    dx, dy = wx - C_D, wy
    c, s_ = math.cos(-th2), math.sin(-th2)
    return dx * c - dy * s_, dx * s_ + dy * c


@lru_cache(None)
def fork():
    ring = Point(0, 0).buffer(FORK_R1, 180).difference(Point(0, 0).buffer(FORK_R0, 90))
    a0, a1 = math.radians(FORK_A0), math.radians(FORK_A1)
    wedge = Polygon([(0, 0)] + [(40 * math.cos(a), 40 * math.sin(a)) for a in np.linspace(a0, a1, 60)])
    base = unary_union([ring.intersection(wedge), Point(0, 0).buffer(HUB_R, 90)])
    near = [peg_in_R(math.radians(d)) for d in np.linspace(-20, 20, 161)]
    groove = MultiPoint(near).convex_hull.buffer(PEG_R + FORK_CLR, 32)
    path = unary_union([Point(*peg_in_R(math.radians(d))).buffer(PEG_R + 0.3, 16) for d in np.arange(0, 360, 0.5)])
    g = base.difference(groove).difference(path)
    g = max(polys(g), key=lambda q: q.area if q.contains(Point(0, 0)) else 0)
    return g.difference(unary_union([P.cross_hole(0, 0), Point(*DOT).buffer(DOT_D / 2, 24)]))


def _make_L():
    gl = gearL()[0]
    return CM.layers([(gl, 0, T), (peg(), T, 2 * T)])


PARTS = [
    dict(file="209-ellipse-driver.stl", label="몰이 타원 바퀴(왼쪽, 안내 핀)", count=1, make=_make_L, probe=None),
    dict(file="209-ellipse-follower.stl", label="따름 타원 바퀴(오른쪽)", count=1,
         make=lambda: CM.layers([(gearR()[0], 0, T)]), probe=None),
    dict(file="209-fork.stl", label="갈래 걸쇠", count=1, make=lambda: CM.layers([(fork(), 0, T)]), probe=None),
]

GUIDE = dict(
    principle="타원 바퀴 두 개가 맞닿은 채 구르며 돌아요. 맞닿는 곳의 반지름이 바뀌어 오른쪽은 왼쪽의 0.25배에서 4배까지 빠르기가 달라져요. 반 바퀴는 매끈한 면으로 밀고, 밀 수 없는 나머지 반 바퀴는 이로 물려요. 갈래 걸쇠가 첫 이를 제자리로 이끌어요.",
    lego=[("frame11x15", 1, "뒤판(긴 변을 가로로 세움)"), ("beam15", 1, "가로 받침"), ("pin", 4, "빔 ↔ 틀 2 · 발 2"), ("beam9", 2, "발(틀 밑에 앞뒤로)"),
          ("axle4", 2, "왼쪽·오른쪽 축"), ("bush", 2), ("beam2", 1, "손잡이 팔"), ("pin3", 1, "손잡이")],
    steps=[
        "11×15 틀(하늘색)을 긴 변이 가로로 가게 세워요. 아랫변 2번·14번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂고, 9칸 빔(검정) 두 개를 앞뒤로 눕혀 핀에 끼워 발로 써요(앞쪽으로 더 길게). "
        "틀 왼변 7번·오른변 7번(아래부터 센 번호, 앞뒤로 뚫린 구멍)에 핀을 꽂고 15칸 빔(검정)의 1번·15번 구멍을 끼워 틀 앞에 가로로 달아요.",
        "15칸 빔의 3번 구멍과 9번 구멍에 4칸 축(검정)을 하나씩 뒤에서 꽂아요. 두 축 사이가 48 mm(6칸)예요.",
        "왼쪽 축에 몰이 바퀴(안내 핀이 앞을 보게)를 끼워요. 오른쪽 축에 따름 바퀴, 그 앞에 갈래 걸쇠를 끼우는데, 둘 다 뽑을 때 위였던 면이 앞을 보게 하고 바퀴와 걸쇠의 작은 맞춤 점 구멍이 겹치게 해요. "
        "걸쇠의 홈은 오른쪽 바퀴의 축에 가까운 끝(뾰족한 쪽)을 향해요.",
        "왼쪽 바퀴의 먼 끝(안내 핀 쪽)이 오른쪽 위를 보고, 오른쪽 바퀴의 축에 가까운 끝이 왼쪽 아래를 보게 해서 두 바퀴의 매끈한 면끼리 닿게 맞대요(판화 자세). "
        "오른쪽 축 끝에 부시, 왼쪽 축 끝에 부시와 2칸 빔(십자 구멍 쪽)을 끼우고 둥근 구멍에 3칸 핀(파랑)을 꽂아 손잡이로 써요.",
        "왼쪽 손잡이를 시계 방향으로 천천히 돌려요. 매끈한 면이 밀다가, 안내 핀이 걸쇠 홈에 들어가며 이가 물리기 시작해요.",
    ],
    ask=["매끈한 면끼리만으로는 왜 계속 돌릴 수 없을까요? 왼쪽 접점의 반지름이 커질 때와 작아질 때를 견주어 봐요.",
         "오른쪽 바퀴가 가장 빨리 돌 때, 두 바퀴는 어느 끝끼리 닿아 있나요?"],
    note="세 부품 모두 바닥에 눕혀 지지대 없이 뽑아요. 몰이 바퀴의 안내 핀은 위로 곧게 서므로 그대로 뽑혀요(핀이 가늘어 천천히). "
         "따름 바퀴와 갈래 걸쇠는 한 층짜리라 뒤집어 끼우면 이·홈이 거울처럼 바뀌어요. 뽑을 때 위였던 면(바닥에 닿지 않은 면)이 앞을 보게 끼워요.",
    simplify=["판화의 걸쇠는 받침 기둥으로 바퀴에 붙어 있어요. 여기서는 걸쇠를 따로 뽑아 같은 십자 축에 끼우고 맞춤 점으로 방향을 맞춰요(같이 돌아요).",
              "매끈한 면끼리 미는 반 바퀴는 마찰로 돌아요. 출력면이 미끄러우면 살짝 눌러 주며 돌려요.",
              "손잡이(2칸 빔 + 핀)는 판화에 없는 것을 더했어요.",
              "빔 하나로는 서지 못하고 타원 바퀴가 빔 아래로 내려가 책상에 닿아서, 빔 뒤에 11×15 틀을 세워 빔을 높이 달고 틀 밑에 9칸 빔 둘을 발로 달았어요."],
)


def placed(th1):
    th2, _ = pose(th1)
    gl = affinity.rotate(gearL()[0], th1, origin=(0, 0), use_radians=True)
    gr = affinity.translate(affinity.rotate(gearR()[0], th2, origin=(0, 0), use_radians=True), C_D, 0)
    fk = affinity.translate(affinity.rotate(fork(), th2, origin=(0, 0), use_radians=True), C_D, 0)
    pg = affinity.rotate(peg(), th1, origin=(0, 0), use_radians=True)
    return gl, gr, fk, pg, th2


# ── 조립 자리에 놓은 출력 부품(3D, 틀 좌표) ──
# 세 부품 모두 뽑을 때 위였던 면이 앞(−y)을 본다: 제 (u, v, w) → (u, y뒷면 − w, v) — 돌림이라 거울이 아니고,
# 앞에서 보면 위 2D 모양 그대로다(따름 바퀴·걸쇠를 뒤집어 끼우면 거울이 되므로 글에 밝힘).
def _front(man, y_back):
    return man.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (0.0, y_back, 0.0)))


def driver_at(deg=TH_SHOW):
    gl, gr, fk, pg, th2 = placed(math.radians(deg))
    return _front(CM.layers([(gl, 0, T), (pg, T - 0.01, 2 * T)]), Y_L1[1])


def follower_at(deg=TH_SHOW):
    gl, gr, fk, pg, th2 = placed(math.radians(deg))
    return _front(CM.layers([(gr, 0, T)]), Y_L1[1])


def fork_at(deg=TH_SHOW):
    gl, gr, fk, pg, th2 = placed(math.radians(deg))
    return _front(CM.layers([(fk, 0, T)]), Y_L2[1])


def crank_xz(deg=CRANK_DEG):
    a = math.radians(deg)
    return STUD * math.cos(a), STUD * math.sin(a)


def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향)"""
    return [("빔 1번 핀", ("왼변", 7), "y"), ("빔 15번 핀", ("오른변", 7), "y")] + [(f"발 핀 {n}번", ("아랫변", n), "z") for n in FOOT_N]


def _beam_solid(xs, y0, y1, z):
    import solids as SD
    m = SD.box((min(xs) - 3.6, y0, z - 3.6), (max(xs) + 3.6, y1, z + 3.6))
    for x in xs:
        m = m - SD.cylinder((x, y0 - 1, z), (x, y1 + 1, z), 2.45)
    return m


def solids3d():
    """[(이름, 입체)] — 그림 자세(판화 자세)"""
    import solids as SD
    out = [("뒤판", SD.frame(FRAME)), ("15칸 빔", _beam_solid(BEAM_X, *Y_V, 0.0))]
    for x in (BEAM_X[0], BEAM_X[14]):
        out.append((f"빔 핀 x{x:.0f}", SD.cylinder((x, -FR_T, 0), (x, FR_T, 0), 2.4)))
    for x in FOOT_X:
        out.append((f"발 핀 x{x:.0f}", SD.cylinder((x, FOOT_YC, FOOT_PIN[0]), (x, FOOT_YC, FOOT_PIN[1]), 2.4)))
        bm = SD.box((x - 3.6, FOOT_Y[0] - 3.6, FLOOR), (x + 3.6, FOOT_Y[1] + 3.6, FOOT_TOP))
        for k in range(9):
            y = FOOT_Y[0] + STUD * k
            bm = bm - SD.cylinder((x, y, FLOOR - 1), (x, y, FOOT_TOP + 1), 2.45)
        out.append((f"발 9칸 빔 x{x:.0f}", bm))
    out.append(("왼쪽 축", SD.axle((0, AXL[0], 0), (0, AXL[1], 0))))
    out.append(("오른쪽 축", SD.axle((C_D, AXL[0], 0), (C_D, AXL[1], 0))))
    for nm, y0, y1 in LSTACK:
        if nm == "부시":
            out.append(("왼쪽 부시", SD.tube((0, y0, 0), (0, y1, 0), 3.6)))
    for nm, y0, y1 in RSTACK:
        if nm == "부시":
            out.append(("오른쪽 부시", SD.tube((C_D, y0, 0), (C_D, y1, 0), 3.6)))
    cx, cz = crank_xz()
    yb0, yb1 = LSTACK[3][1], LSTACK[3][2]
    bm2 = SD.box((min(0, cx) - 3.6, yb0, min(0, cz) - 3.6), (max(0, cx) + 3.6, yb1, max(0, cz) + 3.6))
    for x, z in ((0, 0), (cx, cz)):
        bm2 = bm2 - SD.cylinder((x, yb0 - 1, z), (x, yb1 + 1, z), 2.45)
    out.append(("2칸 빔", bm2))
    out.append(("손잡이 3칸 핀", SD.cylinder((cx, yb1, cz), (cx, yb1 - 3 * STUD, cz), 2.4)))
    out += [("몰이 바퀴", driver_at()), ("따름 바퀴", follower_at()), ("갈래 걸쇠", fork_at())]
    return out


ALLOWED = {("왼쪽 축", "몰이 바퀴"), ("오른쪽 축", "따름 바퀴"), ("오른쪽 축", "갈래 걸쇠"), ("왼쪽 축", "2칸 빔"),
           ("몰이 바퀴", "따름 바퀴")}   # 십자 구멍 / 피치선끼리 맞닿음(2D 검사로 따로 봄)


def overlaps3d():
    import solids as SD
    sol = solids3d()
    bad, worst = [], 0.0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            a, b = sol[i][0], sol[j][0]
            if (a, b) in ALLOWED or (b, a) in ALLOWED:
                continue
            v, hit = SD.overlap(sol[i][1], sol[j][1])
            worst = max(worst, v)
            if hit:
                bad.append(f"{a}↔{b} {v:.2f}")
    return bad, worst, len(sol)


def rows3d():
    bad, worst, n = overlaps3d()
    r_drv = max(math.hypot(*c) for c in gearL()[1].exterior.coords)
    r_fol = max(math.hypot(*c) for c in gearR()[1].exterior.coords)
    r_fk = max(math.hypot(*c) for c in fork().exterior.coords)
    low = -max(r_drv, r_fol, r_fk, STUD + 3.6)
    seq = lambda st: all(abs(st[i][1] - st[i + 1][2]) < 0.25 for i in range(len(st) - 1))   # noqa: E731
    ln = AXL[0] - AXL[1]
    f0, f1 = FOOT_Y[0] - 3.6, FOOT_Y[1] + 3.6
    front = LSTACK[3][1] - 2 * STUD
    pin_len = FOOT_PIN[1] - FOOT_PIN[0]
    return [
        FRAME.check_row(inserts(), "앞뒤로 꽂는 빔 핀은 앞뒤로 뚫린 구멍에, 발 핀은 위아래로 뚫린 옆 구멍에"),
        ("레고·출력 부품끼리 겹치지 않음(판화 자세, 입체)", not bad,
         "; ".join(bad[:6]) if bad else f"입체 {n}개 짝마다 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("왼쪽 4칸 축: 빔 + 몰이 바퀴 + 부시 + 2칸 빔", seq(LSTACK) and ln == 4 * STUD and LSTACK[-1][1] >= AXL[1] - 0.01,
         f"축 y {AXL[0]:.0f} ~ {AXL[1]:.0f}, 2칸 빔 앞면 {LSTACK[-1][1]:.1f} (3칸 축이면 {(AXL[0] - 3 * STUD) - LSTACK[-1][1]:.1f} mm 모자람)"),
        ("오른쪽 4칸 축: 빔 + 따름 바퀴 + 갈래 걸쇠 + 부시", seq(RSTACK) and RSTACK[-1][1] >= AXL[1] - 0.01,
         f"부시 앞면 {RSTACK[-1][1]:.1f} (축 끝 {AXL[1]:.0f})"),
        ("바퀴·걸쇠·손잡이가 어느 자세에서도 발·책상에 안 닿음", low - FOOT_TOP >= 3.0,
         f"축에서 가장 먼 곳 {-low:.1f} mm → 가장 낮은 곳 z {low:.1f}, 발 빔 윗면 {FOOT_TOP:.0f}(틈 {low - FOOT_TOP:.1f}), 책상 {FLOOR:.0f}"),
        ("발 핀 길이 = 발 빔 + 틀 아랫변", abs(pin_len - 2 * STUD) < 1e-9, f"2칸 핀 {pin_len:.0f} mm"),
        ("발: 9칸 빔 둘이 앞뒤로 받쳐 서 있음", f0 <= front + 4.0 and f1 >= FR_T + 4.0 and FOOT_X[1] - FOOT_X[0] >= 8 * STUD,
         f"발 y {f0:.1f} ~ {f1:.1f}(틀 y 0 ~ {FR_T:.0f}, 가장 앞 손잡이 핀 끝 {front:.1f}), 두 발 사이 {FOOT_X[1] - FOOT_X[0]:.0f} mm"),
    ]



def draw():
    out = []
    gl, gr, fk = gearL()[0], gearR()[0], fork()
    f = Fig(860, 560)
    f.text(20, 32, "209 타원 구름 접촉 — 몰이 바퀴·따름 바퀴·갈래 걸쇠 하나씩", "h", "start", px=True)
    f.at(185, 220, 3.4)
    f.printed(gl)
    f.path(peg(), "#ffffff", C["red"], 1.2)
    cross_mark(f, 0, 0)
    f.text(0, -48, "몰이 바퀴(왼쪽)", "t")
    f.label(PEG_AT, -1.3, 40, -34, "안내 핀(위로 7.8 서 있음)", "start")
    f.label(-12, 10, -40, 32, "이 반쪽(17개)", "start")
    f.label(-10, -9, -40, -36, "매끈한 반쪽", "start")
    f.at(470, 220, 3.4)
    f.printed(gr)
    cross_mark(f, 0, 0)
    f.path(Point(*DOT).buffer(DOT_D / 2), "#ffffff", C["red"], 1.0)
    f.text(0, -48, "따름 바퀴(오른쪽)", "t")
    f.label(-10, 10, -20, 32, "이 반쪽(16개)", "start")
    f.label(DOT[0], DOT[1] + 0.8, 14, 22, "맞춤 점", "start")
    f.at(730, 220, 4.6)
    f.printed(fk)
    cross_mark(f, 0, 0)
    f.path(Point(*DOT).buffer(DOT_D / 2), "#ffffff", C["red"], 1.0)
    f.text(-6, -36, "갈래 걸쇠", "t")
    f.label(-13, 0, -26, 24, "홈(핀이 들어옴)", "start")
    f.label(DOT[0], DOT[1] - 0.8, 8, -22, "맞춤 점", "start")
    notes(f, 440, [
        f"두 바퀴: 피치 곡선 = 초점에 축이 있는 타원(긴 반지름 {EA:.0f}, 이심률 {EE}, 먼 끝 {EA * (1 + EE):.1f} · 가까운 끝 {EA * (1 - EE):.1f}), 둘레를 {NC}칸(모듈 약 {MOD():.2f})으로 나눔, 두께 7.8.",
        "이는 반쪽에만: 왼쪽은 먼 끝에서 위쪽을 지나 가까운 끝까지(접점 반지름이 줄어드는 반 바퀴), 오른쪽은 그 짝. 나머지는 매끈한 피치 곡선 그대로.",
        f"안내 핀 지름 {2 * PEG_R:.1f}(축에서 {PEG_AT:.1f}). 걸쇠 홈 = 핀이 맞물리기 앞뒤 20° 동안 지나는 길을 감싼 V 꼴(틈 {FORK_CLR}). 출력 부품은 주황 빗금.",
    ])
    out.append(f.save("209-parts.svg", "209 타원 구름 접촉 부품 그림"))

    f = Fig(860, 700)
    f.text(20, 32, "209 조립 — 15칸 빔 3번·9번 구멍(걸쇠는 오른쪽 바퀴 앞 층), 빔 뒤에 세운 11×15 틀과 발", "h", "start", px=True)
    for ox, deg, title in ((190, 19.96, "판화 자세: 매끈한 면끼리 밀며 구름"), (605, 0.0, "안내 핀이 걸쇠 홈 바닥 → 이가 물리기 시작")):
        f.at(ox, 235, 2.6)
        fr = frame(15, 11, BEAM_X[0], -48.0)[0]
        f.lego(fr, "frame11x15", 0.3, 0.9, dash="4 2")
        for x in FOOT_X:
            f.lego(box(x - 3.6, FLOOR, x + 3.6, FOOT_TOP), "beam9", 0.35, 0.9, dash="4 2")
        bm, pts = beam(15, BEAM_X[0], 0)
        f.lego(bm, "beam15", 0.5)
        g1, g2, k2, p1, th2 = placed(math.radians(deg))
        f.printed(g1, 0.9)
        f.printed(g2, 0.9, "hp2")
        f.printed(k2, 1.0, sw=1.0)
        f.path(p1, "#ffffff", C["red"], 1.2)
        f.axle(0, 0, deg, key="axle3")
        f.axle(C_D, 0, math.degrees(th2), key="axle4")
        _, r1 = pose(math.radians(deg))
        f.path(Point(r1, 0).buffer(1.2), C["red"], C["red"], 0.5)
        f.arc_arrow(0, 0, 44, 140, 95)
        f.arc_arrow(C_D, 0, 44, 40, 85)
        hole_tag(f, 0, 0, "3번", dy=-44)
        hole_tag(f, C_D, 0, "9번", dy=-44)
        X, _ = f.xy(C_D / 2, 0)
        f.text(X, f.oy + 2.6 * 66, title, "t", px=True)
        f.text(X, f.oy + 2.6 * 66 + 18, f"속도비(오른쪽/왼쪽) {r1 / (C_D - r1):.2f}", "s", px=True)
    f.at(190, 235, 2.6)
    f.label(14, 32, 0, 60, "갈래 걸쇠", "start")
    f.label(-30, -14, -58, -36, "매끈한 면", "start")
    f.label(FOOT_X[0], FLOOR + 4, -40, -62, "발: 9칸 빔(틀 아랫변 2·14번)", "end")
    y = notes(f, 530, [
        "층(뒤 → 앞): 세운 11×15 틀(왼변·오른변 7번에 빔 1·15번 핀, 아랫변 2·14번 밑에 9칸 빔 발) → 15칸 빔 → 두 타원 바퀴(같은 높이) → 걸쇠(오른쪽)·안내 핀(왼쪽 바퀴에서 솟음) → 부시·손잡이. 빨간 점 = 접점(늘 두 축을 잇는 선 위).",
        "왼쪽을 시계로 돌린다. 접점 반지름이 커지는 반 바퀴는 매끈한 면이 밀고, 줄어드는 반 바퀴는 이가 물려 끌고 간다.",
    ])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "몰이 바퀴", "1개", gl), ("print", "따름 바퀴", "1개", gr), ("print", "갈래 걸쇠", "1개", fk)])
    out.append(f.save("209-assembly.svg", "209 타원 구름 접촉 조립 그림"))
    return out


def check(steps=1440):
    L, p = L_all(), PP()
    ov, dmin_t, dmax_t, d_smooth = 0.0, 9e9, 0.0, 0.0
    ovf, dpf = 0.0, 9e9
    roll = 0.0
    bottom = 9e9
    for i in range(steps):
        th1 = -2 * math.pi * i / steps          # 시계로 돌림
        g1, g2, k2, p1, th2 = placed(th1)
        _, r1 = pose(th1)
        roll = max(roll, abs(r1 + r_of(math.pi - th2) - C_D))
        o = g1.intersection(g2).area
        ov = max(ov, o)
        d = g1.distance(g2)
        s1 = S_of((-th1) % (2 * math.pi))
        toothed = (0.0 + p) < s1 < (L / 2 - p)
        smooth = (L / 2 + 1.5 * p) < s1 < (L - 1.5 * p)
        if toothed:
            dmin_t, dmax_t = min(dmin_t, d), max(dmax_t, d)
        if smooth:
            d_smooth = max(d_smooth, d)
        ovf = max(ovf, k2.intersection(p1).area)
        dd = k2.distance(p1)
        dpf = min(dpf, dd)
        if abs(math.degrees(th1)) < 2:
            bottom = min(bottom, dd)
    ratio = [EA * (1 + EE) / (EA * (1 - EE)), EA * (1 - EE) / (EA * (1 + EE))]
    pg_out = peg().difference(gearL()[1]).area
    fk = fork()
    return rows3d() + [
        ("구름 조건 r1 + r2 = 48", roll < 0.02, f"가장 큰 어긋남 {roll:.4f} mm"),
        ("한 바퀴 두 바퀴 겹침 넓이", ov < 2e-3, f"{ov:.5f} mm² (매끈한 면은 피치선끼리 맞닿음)"),
        ("이가 물리는 반 바퀴의 틈(0.05~0.6)", 0.05 <= dmin_t and dmax_t <= 0.6, f"{dmin_t:.3f}~{dmax_t:.3f} mm"),
        ("매끈한 반 바퀴는 맞닿음(틈 0.05 이하)", d_smooth <= 0.05, f"가장 큰 틈 {d_smooth:.3f} mm"),
        ("안내 핀 ~ 걸쇠 겹침(한 바퀴)", ovf < 1e-4, f"{ovf:.5f} mm², 가장 가까운 {dpf:.2f} mm"),
        ("θ₁ = 0 근처 핀이 홈 바닥 가까이(이끎)", bottom <= FORK_CLR + 0.15, f"{bottom:.2f} mm"),
        ("속도비 범위(0.25 ~ 4)", True, f"{ratio[1]:.2f} ~ {ratio[0]:.2f}"),
        ("안내 핀이 바퀴 몸 위에 섬(처짐 없음)", pg_out < 0.6, f"바깥으로 나간 넓이 {pg_out:.2f} mm²"),
        ("살 두께(몰이 바퀴)", min_wall(gearL()[0]) >= 2.0, f"{min_wall(gearL()[0]):.2f} mm"),
        ("살 두께(따름 바퀴)", min_wall(gearR()[0]) >= 2.0, f"{min_wall(gearR()[0]):.2f} mm"),
        ("살 두께(걸쇠)", min_wall(fk) >= 2.0 and thin_area(fk) < 3.0, f"구멍 {min_wall(fk):.2f} mm, 2mm 보다 얇은 곳 {thin_area(fk):.2f} mm²"),
    ]
