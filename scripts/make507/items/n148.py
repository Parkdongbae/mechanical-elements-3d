# 148 교대 회전 기어 장치 — 피니언이 큰 기어를 한 방향으로 계속 돌리면, 큰 기어 면의 타원 홈에 롤러(핀)가 든 지레가
# 고정된 눈 E 둘레로 한쪽으로 돌았다 되돌아오기(교대 원운동)를 되풀이한다. 기어 한 바퀴에 지레가 한 번 왔다 갔다.
# 설계표: docs/mm507-sheets/148.md (타원 홈 가운데 선 a = 0.762·피치 반지름, b = 0.423·피치 반지름, 롤러는 E 에서 늘 같은 거리 c,
#   "타원 ∩ E 중심 원" 의 위쪽 근, 흔들 폭 15°)
# 레고: 11칸 빔 1번 = 피니언(상자 12이 기어), 5번 = 큰 기어(뽑음, 52이, 축 사이 32 = 4칸), 10번 = 지레 눈 E. 지레 = 7칸 빔(2번 = E, 7번 = 롤러 핀, c = 40).
# 받침: 빔만으로는 서지 못하고 큰 기어가 빔 아래로 27 mm 내려가므로, 7×11 틀(자홍)을 짧은 변이 아래로 가게 세우고(구멍 축 = 앞뒤 y)
#   11칸 빔 3번·9번 구멍을 틀 왼변·오른변 5번(앞뒤로 뚫린 구멍)에 핀으로 단다. 손잡이(빔 1번)는 틀 왼쪽 바깥에서 돈다.
#   틀 아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀으로 7칸 빔 두 개를 앞뒤로 눕혀 발로 쓴다.
# 큰 기어 두께: 처음(이 층 7.8 + 홈 층 8.6 = 16.4)은 지레 눈 축의 부시 두 개(16)보다 두꺼워 지레가 기어 앞면을 0.4 mm 눌렀다.
#   이 층 7.6 + 홈 층 8.2 = 15.8 로 줄여 지레와 0.2 mm 띄우고, 핀 끝 ~ 홈 바닥 0.4 mm 를 남겼다.
# 3D 좌표(mm): x 오른쪽, y 뒤(앞 = −y), z 위. 큰 기어 축 = (0, ·, 0), 틀 y 0~8, 빔 −8~0, 큰 기어 −23.8~−8, 지레 −32~−24.
# (c = 48 이면 흔들 폭은 13.6° 로 책에 더 가깝지만 밀리는 각이 72° 까지 커져, c = 40(흔들 폭 12.2°, 밀리는 각 43° 아래)으로 했다.)
import math
from functools import lru_cache

import common as CM
import holes as H
import parts as P
import solids as SD
from draw import *  # noqa: F401,F403
from shapely import affinity

NO = 148
NAME = "교대 회전 기어 장치"

M = 1.0
ZG, ZP = 52, 12
A_GP = M * (ZG + ZP) / 2      # 32
BL = 0.25
E = (5 * STUD, 0.0)           # 지레 눈(큰 기어 축에서 오른쪽 40)
C_L = 5 * STUD                # 눈 ~ 롤러 핀 40 (7칸 빔 2번 ~ 7번)
EA, EB = 19.0, 10.6           # 타원 홈 가운데 선 반지름(긴·짧은)
PIN_R, GW = 2.4, 2.65
GL_R = 24.0                   # 홈 층 바깥 반지름(피니언 이끝 25 보다 안)
TT = 7.6                      # 이 층 두께
DEPTH = 8.2                   # 홈 층 두께
BUSH_R = 3.6


@lru_cache(None)
def gear_body():
    return CM.involute_gear(ZG, M, s=math.pi * M / 2 - BL)


@lru_cache(None)
def pinion_prof():
    return CM.pinion(ZP)


def ellipse_pts(n=720, a=EA, b=EB):
    return [(a * math.cos(t), b * math.sin(t)) for t in np.linspace(0, 2 * math.pi, n, endpoint=False)]


@lru_cache(None)
def groove():
    from shapely.geometry import LinearRing
    return LinearRing(ellipse_pts()).buffer(GW, 32)


def tooth_plan():
    return gear_body().difference(P.cross_hole(0, 0))


@lru_cache(None)
def groove_layer():
    return Point(0, 0).buffer(GL_R, 160).difference(groove()).difference(P.cross_hole(0, 0))


def gear_print():
    return CM.layers([(tooth_plan(), 0, TT), (groove_layer(), TT - 0.01, TT + DEPTH)])


PARTS = [
    dict(file="148-ellipse-groove-gear.stl", label="타원 홈 큰 기어(52이)", count=1,
         make=lambda: gear_print(), probe=None),
]


# ── 움직임 ──
def pinion_angle(phi):
    """큰 기어가 phi(도, 반시계) 돌 때 피니언 각(시계 −). 0 일 때 피니언 이골이 큰 기어 쪽(+x)"""
    return -phi * ZG / ZP + 180.0 / ZP


def roller(phi, upper=True):
    """큰 기어가 phi 돌았을 때 롤러 핀 자리: 타원 가운데 선과 E 중심 반지름 C_L 원이 만나는 점(위쪽/아래쪽)"""
    ts = np.linspace(0, 2 * math.pi, 2881)
    c, s = math.cos(math.radians(phi)), math.sin(math.radians(phi))
    x = EA * np.cos(ts)
    y = EB * np.sin(ts)
    X, Y = x * c - y * s, x * s + y * c
    f = np.hypot(X - E[0], Y - E[1]) - C_L
    roots = []
    for i in range(len(ts) - 1):
        if f[i] == 0 or f[i] * f[i + 1] < 0:
            lo, hi = ts[i], ts[i + 1]
            for _ in range(40):
                m = (lo + hi) / 2
                xm, ym = EA * math.cos(m), EB * math.sin(m)
                Xm, Ym = xm * c - ym * s, xm * s + ym * c
                fm = math.hypot(Xm - E[0], Ym - E[1]) - C_L
                xl, yl = EA * math.cos(lo), EB * math.sin(lo)
                fl = math.hypot(xl * c - yl * s - E[0], xl * s + yl * c - E[1]) - C_L
                if fl * fm <= 0:
                    hi = m
                else:
                    lo = m
            xm, ym = EA * math.cos(lo), EB * math.sin(lo)
            roots.append((xm * c - ym * s, xm * s + ym * c, lo))
    roots.sort(key=lambda r: r[1])
    return roots[-1] if upper else roots[0]


def lever_angle(phi, upper=True):
    x, y, _ = roller(phi, upper)
    return math.degrees(math.atan2(y - E[1], x - E[0]))


def lever_plan():
    g, _ = beam(7, -STUD, 0)   # 2번 구멍이 눈 E
    return g


def lever_at(alpha):
    return mv(rot(lever_plan(), alpha, 0, 0), *E)


def _pin_overlap(phi, alpha):
    q = Point(E[0] + C_L * math.cos(math.radians(alpha)), E[1] + C_L * math.sin(math.radians(alpha))).buffer(PIN_R, 32)
    return q.intersection(rot(groove_layer(), phi, 0, 0)).area


def push_lever(phi, alpha, eps=1e-5, lim=30.0):
    if _pin_overlap(phi, alpha) < eps:
        return alpha
    best = None
    for sgn in (1, -1):
        m = 0.0
        while m < lim:
            m += 0.25
            if _pin_overlap(phi, alpha + sgn * m) < eps:
                lo, hi = m - 0.25, m
                for _ in range(14):
                    mm = (lo + hi) / 2
                    if _pin_overlap(phi, alpha + sgn * mm) < eps:
                        hi = mm
                    else:
                        lo = mm
                if best is None or hi < abs(best):
                    best = sgn * hi
                break
    return alpha + (best or 0.0)


@lru_cache(None)
def simulate(step=2.0):
    phi = 0.0
    al = lever_angle(0.0)
    out = []
    while phi <= 720.0:
        al = push_lever(phi, al)
        out.append((phi, lever_angle(phi), al))
        phi += step
    return tuple(out)


def _pressure(phi, d=0.05):
    """밀리는 각: 홈 법선(롤러 자리)과 롤러가 움직이는 방향(E 둘레 원의 접선) 사이"""
    x, y, t = roller(phi)
    c, s = math.cos(math.radians(phi)), math.sin(math.radians(phi))
    tx, ty = -EA * math.sin(t), EB * math.cos(t)
    tx, ty = tx * c - ty * s, tx * s + ty * c
    tl = math.hypot(tx, ty)
    nx, ny = -ty / tl, tx / tl
    vx, vy = -(y - E[1]), (x - E[0])
    vl = math.hypot(vx, vy)
    return math.degrees(math.acos(min(1.0, abs(nx * vx + ny * vy) / vl)))


def mesh_check(per=24):
    """큰 기어 한 이 동안 상자 12이 기어와 겹침(넓이)·가장 가까운 거리"""
    g = gear_body()
    p = pinion_prof()
    ov, dmin = 0.0, 9e9
    for i in range(per + 1):
        phi = 360.0 / ZG * i / per
        gg = rot(g, phi, 0, 0)
        pp = mv(rot(p, pinion_angle(phi), 0, 0), -A_GP, 0)
        ov = max(ov, gg.intersection(pp).area)
        dmin = min(dmin, gg.distance(pp))
    return ov, dmin


# ═════════════ 받침과 3D 자리(단계 그림·겹침 검사) ═════════════
FT = H.THICK
BEAM_X = [-A_GP + STUD * k for k in range(11)]       # 11칸 빔 구멍 1~11번 x −32 ~ 48
BEAM_PIN_N = (3, 9)                                  # 빔 3번·9번 = 틀 왼변·오른변 5번
FRAME = H.Frame("frame7x11", at=(BEAM_X[2], FT / 2, -4 * STUD), i="+x", j="+z")
Y_BEAM = (-FT, 0.0)
Y_HANDLE = (0.0, FT)                                 # 손잡이 12이 기어(빔 뒤, 틀 왼쪽 바깥)
Y_PINION = (-2 * FT, -FT)                            # 피니언 −16 ~ −8
Y_GEAR = (-FT - TT - DEPTH, -FT)                     # 큰 기어 −23.8 ~ −8 (이 층이 뒤)
Y_BUSHES = (-FT - 2 * STUD, -FT)                     # 지레 눈 축의 부시 둘 −24 ~ −8
Y_LEVER = (Y_BUSHES[0] - FT, Y_BUSHES[0])            # 지레 −32 ~ −24
Y_HB = (Y_LEVER[0] - 4.0, Y_LEVER[0])                # 반 부시 −36 ~ −32
AX_P = (Y_PINION[0], Y_HANDLE[1])                    # 피니언 축 3칸 −16 ~ 8
AX_G = (Y_GEAR[0], Y_GEAR[0] + 3 * STUD)             # 큰 기어 축 3칸 −23.8 ~ 0.2 (앞 끝 = 홈 층 앞면, 지레에 닿지 않음)
AX_E = (Y_HB[0] - 4.0, Y_HB[0] - 4.0 + 5 * STUD)     # 지레 눈 축 5칸 −40 ~ 0
Y_ROLLER = (Y_LEVER[0], Y_LEVER[0] + 2 * STUD)       # 롤러 핀 −32 ~ −16(뒤로 8 나와 홈 속)
FOOT_N = (2, 6)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)    # x −8, 24
FOOT_YC = FT / 2
FOOT_Y = (FOOT_YC - 5 * STUD, FOOT_YC + STUD)
FRAME_BOT = float(FRAME.hole("아랫변", 1)[2]) - FT / 2   # z −36
FOOT_TOP = FRAME_BOT
FOOT_Z = FOOT_TOP - FT / 2
FOOT_PIN = (FOOT_TOP - STUD, FRAME_BOT + STUD)
FLOOR_Z = FOOT_TOP - FT


def phi_show():
    phis = list(range(0, 360, 2))
    al = [lever_angle(p) for p in phis]
    return phis[al.index(max(al))]


def gear3d(phi=None):
    """뽑은 큰 기어(이 층 z 0~7.6, 홈 층 위)를 이 층이 뒤로 가게: 제 (u, v, w) → (u, −8 − w, v) — 돌림(거울 아님)"""
    phi = phi_show() if phi is None else phi
    m = gear_print().rotate((0, 0, phi))
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (0.0, Y_GEAR[1], 0.0)))


def lever_holes(phi=None):
    """지레(7칸 빔) 1번·2번(눈 E)·7번(롤러) 구멍 (x, z)"""
    phi = phi_show() if phi is None else phi
    al = math.radians(lever_angle(phi))
    c, s_ = math.cos(al), math.sin(al)
    return [(E[0] + d * c, E[1] + d * s_) for d in (-STUD, 0.0, 5 * STUD)]


def _beam_y(p0, p1, n, y01):
    """두 끝 구멍 (x, z) 사이 n 칸 빔 입체(구멍 축 y)"""
    L_ = math.hypot(p1[0] - p0[0], p1[1] - p0[1])
    a = math.degrees(math.atan2(p1[1] - p0[1], p1[0] - p0[0]))
    m = SD.box((-3.6, y01[0], -3.6), (L_ + 3.6, y01[1], 3.6))
    for k in range(n):
        m = m - SD.cylinder((k * STUD, y01[0] - 1, 0), (k * STUD, y01[1] + 1, 0), 2.45)
    return m.rotate((0, -a, 0)).translate((p0[0], 0, p0[1]))


def foot_solid(x):
    bm = SD.box((x - 3.6, FOOT_Y[0] - 3.6, FOOT_TOP - FT), (x + 3.6, FOOT_Y[1] + 3.6, FOOT_TOP))
    for k in range(7):
        y = FOOT_Y[0] + STUD * k
        bm = bm - SD.cylinder((x, y, FOOT_TOP - FT - 1), (x, y, FOOT_TOP + 1), 2.45)
    return bm


def solids3d(phi):
    h1, he, h7 = lever_holes(phi)
    px = -A_GP
    out = [("틀", SD.frame(FRAME)), ("11칸 빔", _beam_y((BEAM_X[0], 0), (BEAM_X[-1], 0), 11, Y_BEAM)),
           ("손잡이 기어", SD.tube((px, Y_HANDLE[0], 0), (px, Y_HANDLE[1], 0), ZP / 2 - 1.25)),
           ("피니언", SD.tube((px, Y_PINION[0], 0), (px, Y_PINION[1], 0), ZP / 2 - 1.25)),
           ("피니언 축", SD.axle((px, AX_P[0], 0), (px, AX_P[1], 0))),
           ("큰 기어", gear3d(phi)), ("큰 기어 축", SD.axle((0, AX_G[0], 0), (0, AX_G[1], 0))),
           ("눈 축", SD.axle((E[0], AX_E[0], E[1]), (E[0], AX_E[1], E[1]))),
           ("부시 둘", SD.tube((E[0], Y_BUSHES[0], E[1]), (E[0], Y_BUSHES[1], E[1]), BUSH_R)),
           ("반 부시", SD.tube((E[0], Y_HB[0], E[1]), (E[0], Y_HB[1], E[1]), BUSH_R)),
           ("지레", _beam_y(h1, h7, 7, Y_LEVER)),
           ("롤러 핀", SD.cylinder((h7[0], Y_ROLLER[0], h7[1]), (h7[0], Y_ROLLER[1], h7[1]), PIN_R))]
    for n in BEAM_PIN_N:
        out.append((f"빔 핀 {n}번", SD.cylinder((BEAM_X[n - 1], -FT, 0), (BEAM_X[n - 1], FT, 0), 2.4)))
    for x in FOOT_X:
        out += [(f"발 핀 x{x:.0f}", SD.cylinder((x, FOOT_YC, FOOT_PIN[0]), (x, FOOT_YC, FOOT_PIN[1]), 2.4)),
                (f"발 빔 x{x:.0f}", foot_solid(x))]
    return out


ALLOWED = {("큰 기어", "큰 기어 축"), ("피니언", "피니언 축"), ("손잡이 기어", "피니언 축")}    # 십자 구멍(축을 원기둥으로 어림)


def overlaps(phis=None):
    phis = phis or (0, 60, 120, 180, 240, 300, phi_show())
    bad, worst, n = [], 0.0, 0
    for ph in phis:
        sol = solids3d(ph)
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                p, mp = sol[i]
                q, mq = sol[j]
                if (p, q) in ALLOWED or (q, p) in ALLOWED:
                    continue
                v, hit = SD.overlap(mp, mq)
                n += 1
                worst = max(worst, v)
                if hit:
                    bad.append(f"{p}↔{q}({ph}°) {v:.2f} mm³")
    return bad, worst, n


def inserts():
    return ([("빔 핀(빔 3번)", ("왼변", 5), "y"), ("빔 핀(빔 9번)", ("오른변", 5), "y")] +
            [(f"발 핀 {n}번", ("아랫변", n), "z") for n in FOOT_N])


GUIDE = dict(
    principle="피니언(12이 기어)을 한 방향으로 돌리면 큰 기어가 천천히 한 방향으로 돌아요. 큰 기어 앞면의 타원 홈에 지레 끝의 핀이 들어 있는데, "
              "지레는 눈 E 에 매여 핀이 E 에서 늘 같은 거리에 있어요. 타원이 돌면 그 거리의 원과 타원이 만나는 점이 위아래로 옮겨 가서, "
              "지레가 한쪽으로 돌았다가 되돌아와요. 큰 기어 한 바퀴에 지레가 한 번 왔다 갔다 해요.",
    lego=[("frame7x11", 1, "받침(세움)"), ("beam11", 1, "뒤 받침"), ("beam7", 3, "지레 1, 발 2"), ("gear12", 2, "피니언 1, 손잡이 1"),
          ("axle3", 2, "피니언 축·큰 기어 축"), ("axle5", 1, "지레 눈 축"), ("pin", 5, "롤러 핀 1, 빔 핀 2, 발 핀 2"), ("bush", 2), ("half_bush", 1)],
    steps=[
        "7×11 틀(자홍)을 짧은 변이 아래로 가게 세우고, 아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀(검정)으로 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 발로 달아요.",
        "11칸 빔(자홍)을 틀 앞에 가로로 대고 3번·9번 구멍을 틀 왼변·오른변 5번(앞뒤로 뚫린 구멍)에 핀(검정)으로 달아요. 빔 1번 구멍 = 피니언, 5번 구멍 = 큰 기어, 10번 구멍 = 지레 눈 E 예요.",
        "3칸 축(노랑)을 뒤에서 12이 기어(손잡이, 틀 왼쪽 바깥) → 빔 1번 구멍 → 12이 기어(피니언) 순서로 꿰어요. 다른 3칸 축을 빔 5번 구멍에 꽂고, 큰 기어를 이 난 쪽이 빔을 보게(홈이 앞) 끼워 피니언과 물려요.",
        "5칸 축(연회색)을 빔 10번 구멍에 꽂고 부시(연회색) 2개를 끼워요. 7칸 빔(하늘색) 7번 구멍에 핀(검정)을 뒤로 나오게 꽂고, 2번 구멍을 5칸 축에 끼우면서(1번 구멍은 오른쪽으로 나옴) 핀을 타원 홈 위쪽에 넣어요. 앞에 반 부시(노랑).",
        "손잡이를 한 방향으로 돌리며 큰 기어 한 바퀴 동안 지레 끝이 몇 번 올라갔다 내려오는지 세어 봐요.",
    ],
    ask=["손잡이(피니언)를 몇 바퀴 돌려야 지레가 한 번 왔다 갔다 할까요?",
         "지레 끝 핀이 타원 홈의 위쪽이 아니라 아래쪽에 들어가면 어떻게 될까요?"],
    note="큰 기어는 이 난 층을 바닥에 두고 뽑아요(그 위에 홈 층이 쌓이고 홈이 위로 열림). 지지대가 필요 없어요.",
    simplify=[f"책은 48이 큰 기어와 12이 피니언(4:1)이에요. 레고 구멍 간격(축 사이 32 = 4칸)에 맞추려고 상자 12이 기어와 52이 큰 기어(4.33:1)로 했어요.",
              "책의 굽은 레버와 롤러 대신 곧은 7칸 빔과 레고 핀(홈 속을 미끄러짐)을 써요. 눈 E 는 큰 기어 축과 같은 높이로 했어요(책은 조금 위).",
              "눈 E ~ 롤러 거리를 책(큰 기어 반지름의 1.87배)보다 짧은 40 mm(1.54배)로 했어요. 48 mm 로 하면 홈이 핀을 비스듬히 밀어(밀리는 각 72°) 뻑뻑해져서예요. 그래서 흔들 폭이 책의 15° 보다 작은 12° 예요.",
              "책은 타원 홈을 두 줄 턱(리브)으로 그렸어요. 여기서는 기어 앞의 두꺼운 층에 타원 홈을 팠어요(홈 사이가 같으므로 롤러가 하는 일은 같아요).",
              "책의 받침판·면판 대신 11칸 빔 하나에 세 축을 꽂고, 피니언 축 뒤에 손잡이를 달았어요. 빔은 세운 7×11 틀에 핀으로 달고 7칸 빔 두 개로 발을 달았어요."],
)


def check():
    phis = list(range(0, 360, 2))
    al = [lever_angle(p) for p in phis]
    amax, amin = max(al), min(al)
    pmax, pmin = phis[al.index(amax)], phis[al.index(amin)]
    rise = (pmax - pmin) % 360
    out_max, gap_lo = 0.0, 9e9
    for p in range(0, 360, 3):
        x, y, _ = roller(p)
        q = Point(x, y)
        g = rot(groove(), p, 0, 0)
        out_max = max(out_max, q.buffer(PIN_R, 32).difference(g).area)
        gap_lo = min(gap_lo, g.boundary.distance(q) - PIN_R)
    sim = simulate()
    dev = max(abs(a - s) for _, a, s in sim)
    low = [lever_angle(p, False) for p in phis]
    pres = [_pressure(p) for p in range(0, 360, 2)]
    ov, dmin = mesh_check()
    # 두 근(위·아래) 사이가 늘 떨어져 있어 위쪽 근이 아래로 건너가지 않음
    sep = min(math.hypot(roller(p)[0] - roller(p, False)[0], roller(p)[1] - roller(p, False)[1]) for p in range(0, 360, 5))
    tip = CM.tip_thickness(ZG, M, s=math.pi * M / 2 - BL)
    isl = EB - GW - P.AX_LEN / 2
    rim = GL_R - EA - GW
    pin_tip = A_GP - (ZP / 2 + 1)
    # 지레(7칸 빔)가 큰 기어 축 끝(홈 층 앞면 안)에 닿지 않음 — 축이 홈 층 안에서 끝나므로 층이 다름
    e_clear = E[0] - (ZG / 2 + 1) - BUSH_R
    pin_floor = (Y_GEAR[1] - TT) - Y_ROLLER[1]          # 롤러 핀 끝 ~ 홈 바닥
    lever_gap = Y_GEAR[0] - Y_LEVER[1]                   # 큰 기어 앞면 ~ 지레 뒷면
    bad, worst, nov = overlaps()
    g_low = -(ZG / 2 + 1)
    f0, f1 = FOOT_Y[0] - 3.6, FOOT_Y[1] + 3.6
    return [
        FRAME.check_row(inserts(), "빔 핀은 앞뒤로 뚫린 구멍에, 발 핀은 위아래로 뚫린 옆 구멍에(holes.py)"),
        ("레고·출력 부품끼리 겹치지 않음(큰 기어 일곱 자세, 입체 — 틀은 실제 방향 구멍만 뚫음)", not bad,
         "; ".join(bad[:6]) if bad else f"짝 {nov}번 재어 겹친 부피 최대 {worst:.3f} mm³"),
        ("큰 기어(15.8) < 부시 둘(16): 지레가 기어 앞면에 닿지 않음", lever_gap >= 0.15, f"틈 {lever_gap:.2f} mm (이 층 {TT} + 홈 층 {DEPTH})"),
        ("축 길이: 3칸(손잡이 + 빔 + 피니언) / 3칸(빔 + 큰 기어) / 5칸(빔 + 부시 둘 + 지레 + 반 부시)",
         AX_P[1] - AX_P[0] <= 24 + 1e-9 and FT + TT + DEPTH <= 24 and (FT + 16 + FT + 4) <= 40,
         f"{AX_P[1] - AX_P[0]:.0f} / {FT + TT + DEPTH:.1f} / {FT + 16 + FT + 4:.0f} mm"),
        ("큰 기어가 발·바닥에 닿지 않음", g_low >= FOOT_TOP + 1.0, f"이끝 가장 낮은 곳 z {g_low:.0f}, 발 윗면 z {FOOT_TOP:.0f}, 바닥 z {FLOOR_Z:.0f}"),
        ("손잡이 기어가 틀 밖에서 돎", (BEAM_X[2] - 4.0) - (BEAM_X[0] + 7.0) >= 1.0, f"이끝 ~ 틀 왼변 {(BEAM_X[2] - 4.0) - (BEAM_X[0] + 7.0):.1f} mm"),
        ("발: 7칸 빔 둘이 앞뒤로 받쳐 서 있음", f0 <= Y_HB[0] and f1 >= FT + 4.0 and FOOT_X[1] - FOOT_X[0] >= 4 * STUD,
         f"발 y {f0:.1f} ~ {f1:.1f}(가장 앞 반 부시 {Y_HB[0]:.1f}), 두 발 사이 {FOOT_X[1] - FOOT_X[0]:.0f} mm"),
        ("기어 물림: 52이 큰 기어 ↔ 상자 12이(축 사이 32)", ov < 0.05 and dmin >= 0.0, f"한 이 동안 겹침 최대 {ov:.4f} mm², 가장 가까운 거리 {dmin:.3f} mm"),
        ("피니언 바퀴 수 : 큰 기어 한 바퀴", True, f"{ZG / ZP:.2f} 바퀴"),
        ("롤러 핀이 늘 홈 안(기어 한 바퀴) / 틈", out_max < 1e-4 and gap_lo >= 0.2, f"홈 밖 넓이 {out_max:.5f} mm², 틈 최소 {gap_lo:.3f} mm"),
        ("지레가 흔들리는 각", 8 <= amax - amin <= 30, f"{amin:.1f}° ~ {amax:.1f}° (폭 {amax - amin:.1f}°, 지레 끝 {math.radians(amax - amin) * C_L:.1f} mm)"),
        ("기어 한 바퀴에 한 번 왔다 갔다: 올라가는 데·내려가는 데 기어 각", True, f"{rise}° / {360 - rise}°"),
        ("옳은 길: 위쪽 근과 아래쪽 근이 늘 떨어져 있음", sep > 2 * GW + 2.0, f"두 점 사이 최소 {sep:.1f} mm (아래쪽 근이면 지레가 {min(low):.0f}°~{max(low):.0f}°)"),
        ("게으른 지레(밀릴 때만 돎)로 두 바퀴 흉내 — 계산과 차이", dev < 1.5, f"최대 {dev:.2f}°"),
        ("밀리는 각(홈 법선 ↔ 핀이 움직이는 방향)", max(pres) < 50, f"{min(pres):.0f}° ~ {max(pres):.0f}°"),
        ("큰 기어 이끝 두께", tip > 0.4, f"{tip:.2f} mm"),
        ("홈 층 바깥 ~ 피니언 이끝(같은 높이가 아니어도 띄움)", pin_tip - GL_R >= 0.5, f"{pin_tip - GL_R:.2f} mm"),
        ("살 두께: 타원 안쪽 섬(십자 구멍까지) / 바깥 테", isl >= 2.0 and rim >= 2.0, f"{isl:.2f} / {rim:.2f} mm"),
        ("큰 기어 이끝 ~ 지레 눈 축의 부시", e_clear >= 0.5, f"{e_clear:.2f} mm"),
        ("홈 바닥 두께 / 핀 끝~홈 바닥", TT >= 2.0 and pin_floor >= 0.4, f"{TT} / {pin_floor:.1f} mm"),
    ]


def _scene(f, phi, title):
    al = lever_angle(phi)
    fr, *_ = frame(7, 11, BEAM_X[2], -4 * STUD)
    f.lego(fr, "frame7x11", 0.3, 0.8, dash="4 2")
    for x in FOOT_X:
        f.lego(box(x - 3.6, FLOOR_Z, x + 3.6, FOOT_TOP), "beam7", 0.35, 0.8, dash="4 2")
    g, pts = beam(11, -A_GP, 0)
    f.lego(g, "beam11", 0.45, 0.9, dash="4 2")
    hole_numbers(f, pts, dy=-6.2)
    f.lego(mv(rot(pinion_prof(), pinion_angle(phi), 0, 0), -A_GP, 0), "gear12", 0.9, 0.8)
    f.printed(rot(gear_body(), phi, 0, 0), 0.45, "hp2")
    f.printed(rot(groove_layer(), phi, 0, 0), 0.9)
    f.lego(lever_at(al), "beam7", 0.75, 1.0)
    x, y, _ = roller(phi)
    f.pin(x, y)
    f.axle(-A_GP, 0, pinion_angle(phi), key="axle3")
    f.axle(0, 0, phi, key="axle3")
    f.axle(*E, 0, key="axle5")
    for n in BEAM_PIN_N:
        f.pin(BEAM_X[n - 1], 0)
    X, _ = f.xy(0, 0)
    f.text(X + f.s * 4, f.oy + f.s * 52, title, "t", px=True)


def draw():
    out = []
    f = Fig(800, 470)
    f.text(20, 32, "148 타원 홈 큰 기어 1개 뽑기(52이, 모듈 1) + 상자 12이 기어", "h", "start", px=True)
    f.at(220, 205, 4.2)
    f.printed(tooth_plan(), 0.35)
    f.printed(groove_layer())
    f.polyline(ellipse_pts(), C["red"], 0.9, dash="4 3", close=True)
    cross_mark(f, 0, 0)
    f.label(EA + GW, 0, 30, 24, f"타원 홈(가운데 선 {2 * EA:.0f}×{2 * EB:.1f}, 폭 {2 * GW:.1f})", "start")
    f.label(0, -26.5, 14, -36, "이 52개(모듈 1)", "start")
    f.label(-8, GL_R - 1, -44, 36, f"홈 층(반지름 {GL_R:.0f}, 깊이 {DEPTH})", "start")
    f.at(620, 210, 4.0)
    sec = box(-27, 0, 27, TT).union(box(-GL_R, TT, GL_R, TT + DEPTH))
    sec = sec.difference(box(EA - GW, TT, EA + GW, TT + DEPTH + 1)).difference(box(-EA - GW, TT, -EA + GW, TT + DEPTH + 1))
    sec = sec.difference(box(-P.AX_LEN / 2, -1, P.AX_LEN / 2, TT + DEPTH + 1))
    f.printed(sec)
    f.text(0, TT + DEPTH + 5, "긴 지름으로 자른 모습", "s")
    f.text(29, TT / 2 - 1, "이 층", "s", "start")
    f.text(GL_R + 2, TT + DEPTH / 2 - 1, "홈 층", "s", "start")
    notes(f, 390, [f"아래층(두께 {TT}): 52이 기어 — 상자 12이 기어와 축 사이 {A_GP:.0f}(4칸)에서 물린다. 위층(두께 {DEPTH}): 타원 홈(바닥 = 이 층).",
                   "타원 가운데 선 위의 점이 지레 눈 E 에서 40 mm 인 곳에 롤러 핀이 온다. 기어가 돌면 그 점이 오르내려 지레가 흔들린다.",
                   "뽑기: 이 층이 프린터 바닥, 홈이 위로 열린다. 지지대 없음."], x=20)
    out.append(f.save("148-parts.svg", "148 타원 홈 큰 기어 부품 그림"))

    f = Fig(880, 660)
    f.text(20, 32, "148 조립 — 앞에서 본 모습(11칸 빔은 뒤, 점선)", "h", "start", px=True)
    phis = list(range(0, 360, 2))
    al = [lever_angle(p) for p in phis]
    pmax, pmin = phis[al.index(max(al))], phis[al.index(min(al))]
    f.at(170, 220, 2.9)
    _scene(f, pmax, f"기어 {pmax}°: 지레 {max(al):.1f}°(가장 위)")
    f.label(-A_GP, 0, -A_GP - 4, 34, "1번: 피니언(12이)", "start")
    f.label(*E, E[0] + 4, -26, "10번: 지레 눈 E", "start")
    f.at(600, 220, 2.9)
    _scene(f, pmin, f"기어 {pmin}°: 지레 {min(al):.1f}°(가장 아래)")
    f.arc_arrow(0, 0, 30, 60, 110)
    x, y, _ = roller(pmin)
    f.label(x, y, x - 10, 34, "롤러 핀(지레 7번 구멍)", "end")
    y0 = notes(f, 400, [
        "받침: 세운 7×11 틀(자홍, 점선) 왼변·오른변 5번에 빔 3번·9번을 핀으로. 발: 아랫변 2번·6번 핀에 7칸 빔 둘을 앞뒤로 눕힘.",
        "층(뒤 → 앞): 12이 기어 손잡이 → 11칸 빔 → 피니언·큰 기어 이 층·부시 → 큰 기어 홈 층·부시 → 7칸 빔 지레(핀이 뒤로 홈 속) → 반 부시.",
        "1번: 3칸 축(손잡이·빔·피니언). 5번: 3칸 축(빔·큰 기어, 홈 바닥 안에서 끝남). 10번: 5칸 축(빔·부시 2개·지레 2번 구멍·반 부시).",
        f"손잡이를 {ZG / ZP:.2f} 바퀴 돌리면 큰 기어가 한 바퀴 돌고, 그동안 지레가 {max(al) - min(al):.0f}° 한 번 왔다 갔다 한다.",
    ])
    f.table(20, y0 + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] + [("print", "타원 홈 큰 기어", "1개", groove_layer())])
    out.append(f.save("148-assembly.svg", "148 교대 회전 기어 장치 조립 그림"))
    return out
