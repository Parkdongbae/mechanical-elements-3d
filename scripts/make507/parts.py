# 507 직접 만들기 — 3D 출력 부품의 평면 모양(mm). 레고 테크닉 구멍 간격 8mm 에 맞춘다.
import math
import numpy as np
from shapely.geometry import Polygon, Point, box
from shapely.ops import unary_union
from shapely import affinity

STUD = 8.0          # 레고 구멍 간격
T = 7.8             # 빔 한 칸 두께
# 시험 조각을 실제로 뽑아 보고 정함(2026-12-08): 십자는 1번, 둥근 구멍은 6번이 맞았다.
AX_LEN, AX_W = 4.9, 1.9   # 십자 축 구멍(날개 길이, 날개 폭)
PIN_D = 5.1         # 둥근 핀 구멍 지름


def cross_hole(x=0.0, y=0.0, ln=None, w=None):
    ln = AX_LEN if ln is None else ln
    w = AX_W if w is None else w
    a = box(-ln / 2, -w / 2, ln / 2, w / 2)
    b = box(-w / 2, -ln / 2, w / 2, ln / 2)
    return affinity.translate(unary_union([a, b]), x, y)


def round_hole(x=0.0, y=0.0, d=None):
    d = PIN_D if d is None else d
    return Point(x, y).buffer(d / 2, 48)


def polar(fn, n=720):
    """r = fn(theta) 닫힌 곡선"""
    return Polygon([(fn(t) * math.cos(t), fn(t) * math.sin(t)) for t in np.linspace(0, 2 * math.pi, n, endpoint=False)])


# ── 033 타원 기어 ─────────────────────────────────────────────
ELL_A, ELL_C, ELL_N = 20.0, 8.0, 25  # 긴 반지름, 초점 거리, 이 수(홀수라야 같은 것 둘이 맞물린다)
ELL_B = math.sqrt(ELL_A**2 - ELL_C**2)
ELL_SHRINK = 0.016  # 이를 피치의 0.016 만큼 가늘게 → 맞물린 자세에서 가장 가까운 거리 0.16~0.22mm(check.py)


def ellipse_gear(shrink=ELL_SHRINK):
    a, b, c, n = ELL_A, ELL_B, ELL_C, ELL_N
    m = 20000
    t = np.linspace(0, 2 * math.pi, m + 1)
    x, y = a * np.cos(t), b * np.sin(t)
    seg = np.hypot(np.diff(x), np.diff(y))
    s = np.concatenate([[0], np.cumsum(seg)])
    L = s[-1]
    p = L / n
    ha, hd = 1.25, 1.55
    pts = []
    k = n * 48
    for i in range(k):
        si = L * i / k
        ti = np.interp(si, s, t)
        px, py = a * math.cos(ti), b * math.sin(ti)
        nx, ny = px / a**2, py / b**2
        nl = math.hypot(nx, ny)
        nx, ny = nx / nl, ny / nl
        u = (si / p) % 1.0
        u = min(u, 1 - u)  # 이 한가운데에서 잰 거리(0~0.5)
        top, bot = 0.13 - shrink, 0.36 - shrink
        if u <= top:
            h = ha
        elif u >= bot:
            h = -hd
        else:
            h = ha - (ha + hd) * (u - top) / (bot - top)
        pts.append((px + nx * h - c, py + ny * h))  # 초점을 원점으로
    g = Polygon(pts)
    holes = unary_union([cross_hole(0, 0), round_hole(-STUD, 0), round_hole(-2 * STUD, 0)])
    return g.difference(holes), g


def ellipse_pair_angle(th):
    """왼쪽 기어가 th 만큼 돌 때 오른쪽 기어가 도는 각(반대 방향)"""
    a, c = ELL_A, ELL_C
    e = c / a
    l = a * (1 - e * e)
    r1 = l / (1 + e * math.cos(th))
    r2 = 2 * a - r1
    cs = max(-1.0, min(1.0, (1 - l / r2) / e))
    psi = math.acos(cs)
    thn = (th + math.pi) % (2 * math.pi) - math.pi
    return -psi if thn >= 0 else psi


# ── 068 한 톱니 간헐 기어 ──────────────────────────────────────
GV_N, GV_D = 10, 4 * STUD
GV_A = GV_D * math.sin(math.pi / GV_N)   # 톱니(핀)까지 반지름
GV_B = GV_D * math.cos(math.pi / GV_N)   # 홈 바퀴 반지름
GV_PIN = 4.0
GV_Z = GV_A - GV_PIN / 2 - 0.9           # 잠금 원판 반지름
# 홈 바퀴 바깥 반지름: 이론값 GV_B(30.4)면 홈 어귀 모서리가 구동 축 중심 1.6mm 까지 와서
# 레고 축(모서리 반지름 약 2.56)을 친다 → 29.1 로 깎아 축과 0.34mm 띄운다.
GV_RW = 29.1
GV_LOCK_GAP = 0.3   # 잠금 원판을 홈 바퀴가 지나가는 자리에서 띄우는 틈


def geneva_wheel_placed(al, extra=0.0, wheel=None):
    """구동 바퀴 각 al 일 때 (GV_D,0)에 놓인 홈 바퀴(구동 바퀴 중심이 원점)"""
    if wheel is None:
        wheel = geneva_wheel()[0]
    be = -geneva_wheel_angle(al) + math.pi + extra
    return affinity.translate(affinity.rotate(wheel, be, origin=(0, 0), use_radians=True), GV_D, 0)


def geneva_driver():
    base = Point(0, 0).buffer(GV_A + 3.2, 96)
    # 잠금 원판의 초승달 홈: 원 하나로 파면 잠기기 시작할 때 헐거움이 ±3.8° 까지 커진다.
    # 넘기는 동안 홈 바퀴가 쓸고 가는 자리만큼만 판다(헐거움 ±1.5° 안).
    wheel = geneva_wheel()[0]
    sweep = unary_union([affinity.rotate(geneva_wheel_placed(math.radians(d), wheel=wheel), -d, origin=(0, 0))
                         for d in range(-80, 81)])
    lock = Point(0, 0).buffer(GV_Z, 96).difference(sweep.buffer(GV_LOCK_GAP, 24))
    pin = Point(GV_A, 0).buffer(GV_PIN / 2, 48)
    hole = cross_hole(0, 0)
    return base.difference(hole), unary_union([lock, pin]).difference(hole)


def geneva_wheel():
    w = Point(0, 0).buffer(GV_RW, 180)
    cuts = []
    depth = GV_A + GV_B - GV_D + GV_PIN / 2 + 0.8
    sw = GV_PIN + 0.5
    for k in range(GV_N):
        ang = 360.0 * k / GV_N
        slot = unary_union([box(GV_B - depth, -sw / 2, GV_B + 1, sw / 2), Point(GV_B - depth, 0).buffer(sw / 2, 24)])
        cuts.append(affinity.rotate(slot, ang, origin=(0, 0)))
        hollow = Point(GV_D, 0).buffer(GV_Z + 0.35, 96)
        cuts.append(affinity.rotate(hollow, ang + 180.0 / GV_N, origin=(0, 0)))
    w = w.difference(unary_union(cuts))
    hole = cross_hole(0, 0)
    mark = round_hole(STUD * 2, 0, 3.0)  # 도는 것이 보이게 하는 표시 구멍
    hub = Point(0, 0).buffer(6.0, 48)
    return w.difference(unary_union([hole, affinity.rotate(mark, 18, origin=(0, 0))])), hub.difference(hole)


def geneva_wheel_angle(al):
    """구동 바퀴 각 al(핀이 중심선에 올 때 0) → 홈 바퀴가 그 칸에서 돈 각"""
    al = (al + math.pi) % (2 * math.pi) - math.pi
    a0 = math.pi / 2 - math.pi / GV_N
    if abs(al) >= a0:
        return math.copysign(math.pi / GV_N, al)
    return math.atan2(GV_A * math.sin(al), GV_D - GV_A * math.cos(al))


# ── 091 삼각 편심 ─────────────────────────────────────────────
TRI_S, TRI_R = 13.6, 5.0   # 정삼각형 변, 모서리 둥글기 → 폭 23.6 (5×7 틀 안쪽 24 에 들어감)


def tri_eccentric():
    v = [(0, 0), (TRI_S, 0), (TRI_S / 2, TRI_S * math.sqrt(3) / 2)]
    r = Point(v[0]).buffer(TRI_S, 180).intersection(Point(v[1]).buffer(TRI_S, 180)).intersection(Point(v[2]).buffer(TRI_S, 180))
    body = r.buffer(TRI_R, 48)
    return body.difference(cross_hole(0, 0)), body


# ── 096 하트 캠 ───────────────────────────────────────────────
HEART_R0, HEART_LIFT = 10.0, 16.0


def heart_cam():
    def r(t):
        t = t % (2 * math.pi)
        if t > math.pi:
            t = 2 * math.pi - t
        return HEART_R0 + HEART_LIFT * t / math.pi
    body = polar(r)
    return body.difference(unary_union([cross_hole(0, 0), round_hole(-2 * STUD, 0)])), body


# ── 138 세 날 캠 ──────────────────────────────────────────────
def tri_lobe_cam():
    body = polar(lambda t: 16.0 + 5.0 * math.cos(3 * t) + 1.5 * math.cos(t))
    return body.difference(cross_hole(0, 0)), body


# ── 공차 시험 조각 ────────────────────────────────────────────
TEST_W = 10.0   # 시험 조각 폭: 5.1mm 구멍 둘레 살이 2mm 넘게(8mm 이면 1.45mm 뿐)
TEST_HOLES = [  # (x, 종류, 크기 글자, 날개 길이 또는 지름, 날개 폭)
    (0 * STUD, "cross", "4.9×1.9", 4.9, 1.9),
    (1 * STUD, "cross", "5.0×2.0", 5.0, 2.0),
    (2 * STUD, "cross", "5.1×2.1", 5.1, 2.1),
    (3 * STUD, "round", "Ø4.9", 4.9, 0),
    (4 * STUD, "round", "Ø5.0", 5.0, 0),
    (5 * STUD, "round", "Ø5.1", 5.1, 0),
]


def test_bar():
    r = TEST_W / 2
    bar = Point(0, 0).buffer(r, 48).union(box(0, -r, 5 * STUD, r)).union(Point(5 * STUD, 0).buffer(r, 48))
    holes = [cross_hole(x, 0, ln, w) if k == "cross" else round_hole(x, 0, ln) for x, k, _, ln, w in TEST_HOLES]
    # 1번 구멍과 2번 구멍 사이 윗변에 홈을 파서 방향(1번 쪽)을 알아보게 한다
    notch = box(STUD / 2 - 0.6, r - 1.0, STUD / 2 + 0.6, r + 0.5)
    return bar.difference(unary_union(holes + [notch]))
