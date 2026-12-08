# 320 끝없는 사슬 보조 동력 — 위 도르래 p(래칫 + 걸쇠로 한쪽으로만 돎)·P(시계의 가는 바퀴), 아래 움직도르래 W(큰 추)·w(작은 추),
# 끝없는 줄 하나: p 꼭대기 → p 왼쪽 → b → w 밑 → a → P 위 → d → W 밑 → c → p 오른쪽 → p 꼭대기.
# 큰 추 W 는 늘 c·d 두 가닥에 반씩 매달려 d 가 P 를 W/2 로 당긴다. b 를 당겨 감으면 p 가 걸쇠 밑에서 헛돌며 c 가 짧아져 W 가 오르지만,
# W 는 여전히 c·d 에 반씩 매달려 있으므로 d 의 당김(= P 를 돌리는 힘)은 조금도 줄지 않는다(원문의 핵심).
# 설계표: docs/mm507-sheets/320.md (a·c 가 엇갈려 p·W 는 뒤 층, w·P 는 앞 층 / b·d 가 앞뒤로 비스듬 / p 는 반시계(감기)로만 돎)
# 새 출력 부품: 래칫 바퀴 1개(이 6개, 지름 방향 면 + 비탈, 십자 구멍). 걸쇠는 3칸 빔 + 끝의 핀(래칫 홈에 걸림).
# 공용: 901 큰 도르래 3개(p·P·W) + 작은 도르래 1개(w). 받침: 11×15 틀을 두 층으로 쌓은 높은 받침 둘을 48 mm(6칸) 띄워 세움
# (큰 추 둘을 W 걸이 앞·뒤에 하나씩 걸어야 해서 40 mm 로는 뒤 추가 틀에 닿는다).
import math
from functools import lru_cache

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 320
NAME = "끝없는 사슬 보조 동력"


# ═════════════ 글 도구 ═════════════
def tw(s, size=11):
    return sum(size * (1.0 if ord(c) > 0x2000 else 0.56) for c in s)


def wrap(s, px, size=11):
    lines, cur = [], ""
    for w in s.split(" "):
        t = (cur + " " + w) if cur else w
        if tw(t, size) > px and cur:
            lines.append(cur)
            cur = w
        else:
            cur = t
    if cur:
        lines.append(cur)
    return lines


def para(f, x, y, items, px, gap=5):
    for s in items:
        for i, ln in enumerate(wrap(s, px)):
            f.text(x + (0 if i == 0 else 8), y, ln, "s", "start", px=True)
            y += 16
        y += gap
    return y


# ═════════════ 끈 도구 ═════════════
ROPE_R = 0.5
RS, RSO = CM.PUL_R["small"] - CM.PUL_DEPTH + ROPE_R, CM.PUL_R["small"]   # 6.8, 8
RB, RBO = CM.PUL_R["big"] - CM.PUL_DEPTH + ROPE_R, CM.PUL_R["big"]       # 14.8, 16


def tangent(c1, r1, s1, c2, r2, s2):
    """원 1 → 원 2 곧은 가닥(s: +1 반시계, −1 시계 감음) → (떠나는 점, 닿는 점)"""
    rho1, rho2 = s1 * r1, s2 * r2
    dx, dy = c2[0] - c1[0], c2[1] - c1[1]
    L = math.hypot(dx, dy)
    th = math.atan2(dy, dx) + math.acos(max(-1.0, min(1.0, (rho2 - rho1) / L)))
    n = (math.cos(th), math.sin(th))
    return (c1[0] - rho1 * n[0], c1[1] - rho1 * n[1]), (c2[0] - rho2 * n[0], c2[1] - rho2 * n[1])


def arc(c, a, b, s):
    """중심 c 둘레로 a → b 를 s 방향(+1 반시계)으로 감은 각(라디안)"""
    a0 = math.atan2(a[1] - c[1], a[0] - c[0])
    a1 = math.atan2(b[1] - c[1], b[0] - c[0])
    return (a1 - a0) % (2 * math.pi) if s > 0 else (a0 - a1) % (2 * math.pi)


def arc_pts(c, r, a, b, s, n=16):
    a0 = math.atan2(a[1] - c[1], a[0] - c[0])
    d = arc(c, a, b, s)
    return [(c[0] + r * math.cos(a0 + s * d * k / n), c[1] + r * math.sin(a0 + s * d * k / n)) for k in range(n + 1)]


def seg_dist(p, q, c):
    vx, vy = q[0] - p[0], q[1] - p[1]
    t = max(0.0, min(1.0, ((c[0] - p[0]) * vx + (c[1] - p[1]) * vy) / (vx * vx + vy * vy + 1e-12)))
    return math.hypot(p[0] + t * vx - c[0], p[1] + t * vy - c[1])


def bisect(fn, lo, hi, it=60):
    flo = fn(lo)
    for _ in range(it):
        m = (lo + hi) / 2
        fm = fn(m)
        if (fm > 0) == (flo > 0):
            lo, flo = m, fm
        else:
            hi = m
    return (lo + hi) / 2


# ═════════════ 배치(x 오른쪽, y 위, z 앞 틀 안쪽 면에서 뒤로) ═════════════
GAP = 6 * STUD                          # 48: 두 받침 사이
HB = 4.0
TOP = 29 * STUD                         # 232: 위 틀 윗변
TABLE = -3.6
Pp = (2 * STUD, TOP)                    # p: 위 틀 윗변 3번
PP = (7 * STUD, TOP)                    # P: 윗변 8번
Q = (0.0, TOP)                          # 걸쇠 받침 핀: 윗변 1번(앞 틀 바깥)
Z_F = 8.0 + HB + T / 2                  # 앞 층(P·w) 홈 15.9: 부시 + 반 부시 뒤
Z_B = 8.0 + 8.0 + HB + T / 2            # 뒤 층(p·W) 홈 23.9: 부시 2 + 반 부시 뒤
HANG = 2 * STUD                         # 움직도르래 걸이(3칸 빔 두 개): 1번 도르래, 3번 추 축
WEIGHT_H, WEIGHT_D = 38.0, 20.0         # 50 g 고리 추: 고리 ~ 바닥, 지름(어림)
MASS = dict(beam3=0.7, axle3=0.4, axle4=0.5, s=1.0, b=3.5)
M_W = 100.0 + 2 * MASS["beam3"] + MASS["axle3"] + MASS["axle4"] + MASS["b"]   # 큰 추 쪽(추 둘 + 걸이)
M_w = 50.0 + 2 * MASS["beam3"] + 2 * MASS["axle3"] + MASS["s"]               # 작은 추 쪽
MU = 0.3                                # 끈과 PLA 미끄럼 마찰(어림)
SLANT_MAX = 6.0                         # b·d 가 앞뒤로 비스듬한 각의 한계
# 래칫(앞 틀 바깥, p 축 앞 끝)
RT_N, RT_TIP, RT_ROOT, RT_LAND, RT_FLAT, RT_T = 6, 12.5, 6.5, 8.0, 10.0, 6.0
PAWL_L = 2 * STUD                       # 걸쇠(3칸 빔) 1번 → 3번 구멍
PIN_R = 2.4                             # 걸쇠 끝 핀 굵기(반지름)
RT_A0 = 0.0                             # 첫 지름 방향 면의 각(돌리기 전)


# ── 움직도르래 자리(줄 길이 보존 + 옆 힘 맞춤) ──
def strands_W(xw, yw):
    d = tangent(PP, RB, -1, (xw, yw), RB, -1)          # P 오른쪽 → W 오른쪽(둘 다 시계)
    c = tangent((xw, yw), RB, -1, Pp, RB, 1)           # W 왼쪽 → p 오른쪽(엇갈림)
    return d, c


def strands_w(xw, yw):
    b = tangent(Pp, RB, 1, (xw, yw), RS, 1)            # p 왼쪽 → w 왼쪽(둘 다 반시계)
    a = tangent((xw, yw), RS, 1, PP, RB, -1)           # w 오른쪽 → P 왼쪽(엇갈림)
    return b, a


def _ux(p, q):
    return (q[0] - p[0]) / math.dist(p, q)


@lru_cache(None)
def x_W(yw):
    def fx(x):
        d, c = strands_W(x, yw)
        return _ux(d[1], d[0]) + _ux(c[0], c[1])       # W 에서 위로 가는 두 가닥의 옆 성분 합
    return bisect(fx, Pp[0], PP[0] + 2 * RB)


@lru_cache(None)
def x_w(yw):
    def fx(x):
        b, a = strands_w(x, yw)
        return _ux(b[1], b[0]) + _ux(a[0], a[1])
    return bisect(fx, Pp[0] - 2 * RB, PP[0])


TOPPT_p = (Pp[0], Pp[1] + RB)
TOPPT_P = (PP[0], PP[1] + RB)


@lru_cache(None)
def S1(yw):
    """P 꼭대기 → d → W → c → p 꼭대기"""
    xw = x_W(yw)
    d, c = strands_W(xw, yw)
    L = RB * arc(PP, TOPPT_P, d[0], -1)
    L += math.sqrt(math.dist(d[0], d[1]) ** 2 + (Z_F - Z_B) ** 2)
    L += RB * arc((xw, yw), d[1], c[0], -1)
    L += math.dist(c[0], c[1])
    L += RB * arc(Pp, c[1], TOPPT_p, 1)
    return L


@lru_cache(None)
def S2(yw):
    """p 꼭대기 → b → w → a → P 꼭대기"""
    xw = x_w(yw)
    b, a = strands_w(xw, yw)
    L = RB * arc(Pp, TOPPT_p, b[0], 1)
    L += math.sqrt(math.dist(b[0], b[1]) ** 2 + (Z_F - Z_B) ** 2)
    L += RS * arc((xw, yw), b[1], a[0], 1)
    L += math.dist(a[0], a[1])
    L += RB * arc(PP, a[1], TOPPT_P, -1)
    return L


def slant_W(yw):
    d, _ = strands_W(x_W(yw), yw)
    return math.degrees(math.atan2(abs(Z_F - Z_B), math.dist(d[0], d[1])))


def slant_w(yw):
    b, _ = strands_w(x_w(yw), yw)
    return math.degrees(math.atan2(abs(Z_F - Z_B), math.dist(b[0], b[1])))


Y_LOW = TABLE + 2.0 + HANG + WEIGHT_H    # 추 바닥이 책상 위 2 mm 일 때 도르래 가운데 52.4
Y_W_TOP = bisect(lambda y: slant_W(y) - SLANT_MAX, Y_LOW, TOP - 40)    # d 가 6° 까지 비스듬해지는 높이
Y_w_TOP = bisect(lambda y: slant_w(y) - SLANT_MAX, Y_LOW, TOP - 30)
# 처음(u = 0): 다 감은 자리 — W 가 맨 위, w 가 맨 아래. 시계가 가면(P 시계) u 가 늘고 W 내려옴·w 오름.
S1_0, S2_0 = S1(Y_W_TOP), S2(Y_LOW)


def state(u):
    """u = (P 돈 각 − p 돈 각) 라디안 → (W 높이, w 높이)"""
    yW = bisect(lambda y: S1(y) - (S1_0 + RB * u), Y_LOW - 40, TOP - 34)
    yw = bisect(lambda y: S2(y) - (S2_0 - RB * u), Y_LOW - 40, TOP - 26)
    return yW, yw


@lru_cache(None)
def u_max():
    """W 가 바닥(추가 책상 위 2 mm)에 닿거나 w 가 맨 위에 닿는 u"""
    uW = bisect(lambda u: state(u)[0] - Y_LOW, 0.0, 30.0)
    uw = bisect(lambda u: state(u)[1] - Y_w_TOP, 0.0, 30.0)
    return min(uW, uw)


# ── 래칫과 걸쇠 ──
def ratchet_plan(phi=0.0):
    """래칫 윤곽(가운데 원점, 돌린 각 phi 도, 반시계 +). 면은 α_k 에서 뿌리 → 이끝, 이끝 평지 RT_LAND°, 비탈로 내려와 뿌리 평지 RT_FLAT° 뒤 다음 면"""
    pts = []
    step = 360.0 / RT_N
    s0, s1 = RT_LAND, step - 0.5 - RT_FLAT
    for k in range(RT_N):
        a0 = RT_A0 + phi + step * k
        pts.append((RT_ROOT, a0))
        for i in range(0, 61):
            a = a0 + (step - 0.5) * i / 60
            t = a - a0
            r = RT_TIP if t <= s0 else (RT_ROOT if t >= s1 else RT_TIP - (RT_TIP - RT_ROOT) * (t - s0) / (s1 - s0))
            pts.append((r, a))
    return Polygon([(r * math.cos(math.radians(a)), r * math.sin(math.radians(a))) for r, a in pts]).buffer(0)


def ratchet_shape():
    return ratchet_plan(0.0).difference(P.cross_hole())


def ratchet_solid():
    return CM.layers([(ratchet_shape(), 0.0, RT_T)])


def pin_center(th):
    return (Q[0] + PAWL_L * math.cos(math.radians(th)) - Pp[0], Q[1] + PAWL_L * math.sin(math.radians(th)) - Pp[1])


def pawl_rest(phi, th0=70.0):
    """래칫이 phi 돌았을 때 걸쇠가 무게로 내려앉는 각(Q 둘레, 도). 위에서부터 내려와 처음 닿는 곳"""
    wheel = ratchet_plan(phi)
    th = th0
    while th > 0:
        if Point(*pin_center(th)).buffer(PIN_R, 24).intersects(wheel):
            lo, hi = th, th + 0.1
            for _ in range(20):
                m = (lo + hi) / 2
                if Point(*pin_center(m)).buffer(PIN_R, 24).intersects(wheel):
                    lo = m
                else:
                    hi = m
            return hi
        th -= 0.1
    return 0.0


@lru_cache(None)
def ratchet_sweep():
    """래칫을 반시계(감는 쪽)로 90° 돌리며 걸쇠 각을 따라감 → (각 목록, 걸쇠 각 목록)"""
    ph = [i * 0.5 for i in range(0, 91 + 90)]
    return ph, [pawl_rest(p) for p in ph]


def lock_info():
    """걸쇠가 홈에 떨어져 면에 닿은 자세에서 바퀴가 시계로 돌려 할 때: 면이 핀을 미는 방향과 Q 둘레 돌림 방향"""
    ph, th = ratchet_sweep()
    # 가장 깊이 떨어진 곳(걸쇠 각 가장 작음)
    i = min(range(len(th)), key=lambda k: th[k])
    phi, t0 = ph[i], th[i]
    c = pin_center(t0)
    # 그 자세에서 가장 가까운 지름 방향 면: 면 각 = α_k + phi
    step = 360.0 / RT_N
    ang = math.degrees(math.atan2(c[1], c[0]))
    faces = [RT_A0 + phi + step * k for k in range(RT_N)]
    fa = min(faces, key=lambda a: abs(((a - ang + 180) % 360) - 180))
    # 핀이 면에 닿는 점: 면 위에서 핀 가운데와 가장 가까운 점
    u = (math.cos(math.radians(fa)), math.sin(math.radians(fa)))
    s = c[0] * u[0] + c[1] * u[1]
    contact = (s * u[0], s * u[1])
    gap = math.dist(contact, c) - PIN_R
    F = (math.sin(math.radians(fa)), -math.cos(math.radians(fa)))   # 시계로 도는 바퀴 면이 미는 방향(면에 수직)
    r = (c[0] + Pp[0] - Q[0], c[1] + Pp[1] - Q[1])
    torque = r[0] * F[1] - r[1] * F[0]                              # − 이면 걸쇠를 Q 둘레 시계(안쪽, 바퀴 쪽)로 돌림
    ax = (-r[0] / math.hypot(*r), -r[1] / math.hypot(*r))
    ang_axis = math.degrees(math.acos(max(-1, min(1, -(F[0] * ax[0] + F[1] * ax[1])))))
    return dict(phi=phi, th=t0, gap=gap, torque=torque, ang=ang_axis, s=s, face=fa, margin=RT_TIP - s)


PARTS = [dict(file="320-ratchet.stl", label="래칫 바퀴(이 6개, 십자 구멍)", count=1, make=ratchet_solid, probe=[(0, 0), (2.0, 0), (0, 2.0)])]

GUIDE = dict(
    principle="끝없는 줄 하나가 위 도르래 p·P 와 아래 움직도르래 W(큰 추)·w(작은 추)를 지나요. 큰 추는 c·d 두 가닥에 반씩 매달려서 d 가 늘 큰 추 무게의 반으로 P(시계의 가는 바퀴)를 당겨요. "
              "b 를 당겨 감으면 p 는 걸쇠 밑에서 헛돌고 c 가 짧아져 큰 추가 올라가요. 그래도 큰 추는 여전히 c·d 에 반씩 매달려 있어서 P 를 당기는 힘은 그대로예요. 그래서 감는 동안에도 시계가 멈추지 않아요.",
    lego=[("frame11x15", 4, "높은 받침 둘(두 층으로 세움)"), ("beam5", 4, "아래·위 틀 잇기"), ("pin", 17, "틀 잇기 16 + 걸쇠 끝 1"), ("axle11", 2, "두 받침 아래 잇기"),
          ("axle9", 2, "p 축·P 축"), ("bush", 12, "아래 축 바깥 4 + 띄우개 8"), ("half_bush", 4, "띄우개"), ("beam3_yellow", 5, "걸쇠 1 + W 걸이 2 + w 걸이 2"),
          ("pin3_free", 1, "걸쇠 받침"), ("beam2", 1, "P 표시 팔"), ("pin3", 1, "P 표시(손가락으로 잡는 곳)"), ("axle3", 3, "W·w 도르래 축 + w 추 축"), ("axle4", 1, "W 추 축")],
    buy=[("끈(지름 약 1 mm)", "1 m(끝없는 고리로 묶음)"), ("50 g 고리 추", "3개(큰 추 2 + 작은 추 1)")],
    steps=[
        "높은 받침: 11×15 틀(하늘색) 두 개를 위아래로 세워 바깥 면 왼변·오른변에 5칸 빔(자홍)을 세로로 대고 핀 4개씩으로 이어요. 하나 더 만들어 48 mm(6칸) 떨어지게 마주 세우고 아랫변 1번·11번을 11칸 축(노랑)으로 이어요(바깥에 부시).",
        "p(윗변 3번): 9칸 축에 래칫 바퀴(출력, 앞 틀 바깥) → 앞 틀 → 부시 2 → 반 부시 → 901 큰 도르래 p → 부시 2 → 반 부시 → 뒤 틀. P(윗변 8번): 2칸 빔(표시 팔, 둥근 구멍에 3칸 핀) → 앞 틀 → 부시 → 반 부시 → 901 큰 도르래 P → 부시 3 → 반 부시 → 뒤 틀.",
        "걸쇠: 3칸 빔(노랑) 1번 구멍을 앞 틀 윗변 1번에 3칸 핀(마찰 없음, 황갈색)으로 헐겁게 꽂고(래칫보다 한 칸 앞), 3번 구멍에 핀(검정)을 앞에서 꽂아 뒤로 나온 끝이 래칫 홈에 얹히게 해요. 걸쇠는 제 무게로 내려앉아요.",
        "W: 3칸 빔 두 개 사이 1번에 3칸 축으로 901 큰 도르래, 3번에 4칸 축 — 그 앞 끝과 뒤 끝에 50 g 추를 하나씩. w: 3칸 빔 두 개 사이 1번에 901 작은 도르래, 3번 축에 50 g 추 하나.",
        "끈 1 m 를 고리로 묶어 p 꼭대기 → p 왼쪽(b) → w 밑 → (a) P 왼쪽에서 꼭대기 넘어 → P 오른쪽(d) → W 밑 → (c) p 오른쪽으로 걸어요. a 는 앞, c 는 뒤 층이라 엇갈려도 닿지 않아요. "
        "P 표시를 손가락으로 잡고 조금씩 놓아 주면(시계가 가는 것) W 가 내려와요. 그대로 손가락을 댄 채 b 를 당겨 W 를 올려 보세요.",
    ],
    ask=["b 를 당겨 큰 추를 올리는 동안 P 표시를 잡은 손가락에 느껴지는 힘은 어떻게 되나요? 왜 그럴까요?",
         "걸쇠를 들어 올린 채 b 를 놓으면 어떻게 될까요? 작은 추 w 는 무슨 일을 할까요?"],
    note="래칫 바퀴는 눕혀서 지지대 없이 뽑아요(두께 6 mm). 901 큰 도르래 3개·작은 도르래 1개는 공용 부품. 끈 매듭이 도르래 홈을 지나갈 수 있게 작게 묶어요.",
    common=["901"],
    simplify=["원문의 '밧줄이나 사슬' 가운데 끈을 썼어요. 레고 체인은 상자 기어(양쪽 빗면)에 잘 맞는지 확실하지 않고 아래 움직도르래도 기어로 바꿔야 해서, 901 도르래의 V 홈(벽 45°)이 끈을 쐐기처럼 물어 미끄럼을 막게 했어요(검사 숫자).",
              "원문의 작은 추는 '줄이 벗겨지지 않을 만큼만' 가볍지만, 끈이 P 에서 미끄러지지 않으려면 큰 추 : 작은 추가 약 3.8 : 1 을 넘으면 안 돼요. 그래서 큰 추 100 g, 작은 추 50 g(2 : 1)으로 했어요.",
              "시계의 가는 바퀴·탈진기 대신 P 축 앞의 표시 팔을 손가락으로 잡아 천천히 놓아 줘요. 판화에 없는 큰 기어들은 넣지 않았어요.",
              "레고 구멍 자리 때문에 a·c 가 엇갈리는 두 층 사이가 8 mm 라 b·d 가 앞뒤로 조금 비스듬해요. 6° 를 넘지 않는 높이까지만 추가 오르내리게 했어요.",
              "판화의 래칫은 p 도르래 앞면에 붙어 있지만, 여기서는 p 축 앞 끝(앞 틀 바깥)에 따로 끼우고 걸쇠는 앞 틀 윗변 1번 구멍에 매달았어요."],
)


# ═════════════ 그림 ═════════════
ROPE_COL = "#6b4f2a"


def pulley_face(f, c, kind, op=0.95, hatch="hp", dash=None):
    R = RBO if kind == "b" else RSO
    g = Point(*c).buffer(R, 96).difference(mv(CM.pulley_holes("big" if kind == "b" else "small"), *c))
    f.printed(g, op, hatch, dash=dash)
    f.path(Point(*c).buffer(R - CM.PUL_DEPTH, 96), "none", LC.PRINT_STROKE, 0.7, dash="3 2")


def draw_weight(f, x, ytop, label="50 g", dx=0.0):
    f.line(x + dx, ytop, x + dx, ytop - 8, "dim", extra=' style="stroke:#555;stroke-width:1.3"')
    f.path(box(x + dx - WEIGHT_D / 2, ytop - WEIGHT_H, x + dx + WEIGHT_D / 2, ytop - 8).buffer(1.5), "#9ca3af", "#374151", 1.0)
    f.text(x + dx, ytop - WEIGHT_H / 2 - 6, label, "n")


def draw_stand(f):
    for y0 in (0, 15 * STUD):
        fr, *_ = frame(11, 15, 0, y0)
        f.lego(fr, "frame11x15", 0.28, 0.8, dash="4 2")
    for x in (0, 80):
        g, _ = beam(5, x, 12 * STUD, 90)
        f.lego(g, "beam5", 0.55, 0.8)
        f.lego(Point(x, 0).buffer(3.6, 32), "bush", 0.9, 0.8)
        f.axle(x, 0, 0, key="axle11")


def rope_pts(u):
    yW, yw = state(u)
    xW, xw = x_W(yW), x_w(yw)
    d, c = strands_W(xW, yW)
    b, a = strands_w(xw, yw)
    pts = arc_pts(Pp, RB, c[1], b[0], 1, 24)
    pts += arc_pts((xw, yw), RS, b[1], a[0], 1, 16)
    pts += arc_pts(PP, RB, a[1], d[0], -1, 24)
    pts += arc_pts((xW, yW), RB, d[1], c[0], -1, 16)
    pts.append(c[1])
    return pts, dict(a=a, b=b, c=c, d=d, W=(xW, yW), w=(xw, yw))


def draw_ratchet(f, phi, th, op=1.0):
    g = mv(ratchet_plan(phi).difference(P.cross_hole()), *Pp)
    f.printed(g, op)
    gb, pts = beam(3, Q[0], Q[1], th)
    f.lego(gb, "beam3_yellow", 0.8)
    f.pin(pts[2][0], pts[2][1], "pin")
    f.pin(Q[0], Q[1], "pin3_free")


def scene(f, u, title, tags=True):
    pts, S = rope_pts(u)
    draw_stand(f)
    xW, yW = S["W"]
    xw, yw = S["w"]
    pulley_face(f, Pp, "b", 0.55, dash="3 2")             # p 는 뒤 층(흐리게)
    pulley_face(f, PP, "b")
    for (cx, cy), n, kind, ax_w in (((xW, yW), "W", "b", "axle4"), ((xw, yw), "w", "s", "axle3")):
        g, hp = beam(3, cx, cy + 0.0, -90)
        f.lego(g, "beam3_yellow", 0.7 if n == "w" else 0.45)
        pulley_face(f, (cx, cy), kind, 0.95 if n == "w" else 0.6, "hp2")
        f.axle(cx, cy, 0, key="axle3")
        f.axle(hp[2][0], hp[2][1], 0, key=ax_w)
        if n == "W":
            draw_weight(f, cx, cy - HANG, "50 g ×2")
        else:
            draw_weight(f, cx, cy - HANG, "50 g")
    f.polyline(pts, ROPE_COL, 1.7)
    ph, th = ratchet_sweep()
    draw_ratchet(f, 0.0, pawl_rest(0.0))
    g2, p2 = beam(2, PP[0], PP[1], -90)
    f.lego(g2, "beam2", 0.9)
    f.pin(p2[1][0], p2[1][1], "pin3")
    f.axle(Pp[0], Pp[1], 0, key="axle9")
    f.axle(PP[0], PP[1], 0, key="axle9")
    if tags:
        mid = lambda s, t=0.5: (s[0][0] + (s[1][0] - s[0][0]) * t, s[0][1] + (s[1][1] - s[0][1]) * t)
        for k, tt, dx in (("a", 0.35, -7), ("b", 0.5, -9), ("c", 0.5, -7), ("d", 0.5, 7)):
            m = mid(S[k], tt)
            f.text(m[0] + dx, m[1], k, "t", color="#b91c1c")
        f.label(PP[0] + RBO * 0.7, PP[1] + RBO * 0.7, 96, TOP + 22, "P(시계 쪽, 앞 층)", "start")
        f.label(Pp[0] + RBO * 0.7, Pp[1] - RBO * 0.7, 40, TOP - 34, "p(뒤 층)", "start")
        f.label(Q[0], Q[1] + 3, -20, TOP + 26, "걸쇠", "end")
        f.label(Pp[0] - 9, Pp[1] - 6, -22, TOP - 20, "래칫(앞)", "end")
        f.label(PP[0], PP[1] - STUD, 92, TOP - 30, "표시 팔(손가락)", "start")
        f.label(xW + RBO, yW, 96, yW + 8, "W 큰 추 쪽(뒤 층)", "start")
        f.label(xw - RSO, yw, -20, yw + 8, "w 작은 추 쪽(앞 층)", "end")
    X, _ = f.xy(40, 0)
    f.text(X, f.oy + f.s * 14, title, "t", px=True)
    return S


def draw():
    out = []
    rows = {r[0]: r for r in check()}
    li = lock_info()
    f = Fig(900, 620)
    f.text(20, 32, "320 끝없는 사슬 보조 동력 — 래칫 바퀴(출력 1개)와 걸쇠", "h", "start", px=True)
    f.at(300, 330, 6.0)
    phi = li["phi"]
    g = ratchet_plan(phi).difference(P.cross_hole())
    f.printed(g)
    q = (Q[0] - Pp[0], Q[1] - Pp[1])
    gb, pts = beam(3, q[0], q[1], li["th"])
    f.lego(gb, "beam3_yellow", 0.55)
    f.pin(pts[2][0], pts[2][1], "pin")
    f.pin(q[0], q[1], "pin3_free")
    f.arc_arrow(0, 0, RT_TIP + 4, 200, 250)
    f.text(-RT_TIP - 9, -9, "감을 때(반시계) 돎", "s", "end")
    f.label(q[0], q[1] - 2.4, -26, -4, "걸쇠 받침 핀(윗변 1번)", "end")
    f.label(pts[1][0], pts[1][1] + 3.6, -14, 22, "걸쇠(3칸 빔, 앞 층)", "end")
    f.label(pts[2][0] - 2, pts[2][1] + 2, -2, 26, "끝 핀(뒤로 나와 래칫에 걸림)", "start")
    F = (math.sin(math.radians(li["face"])), -math.cos(math.radians(li["face"])))
    c = pin_center(li["th"])
    f.line(c[0], c[1], c[0] + 9 * F[0], c[1] + 9 * F[1], "arr", False, True)
    f.text(c[0] + 10 * F[0] + 2, c[1] + 10 * F[1] - 1, "면이 미는 힘", "s", "start")
    f.dimension(-RT_TIP, -RT_TIP - 6, RT_TIP, -RT_TIP - 6, f"Ø{2 * RT_TIP:.0f}", (0, 14))
    f.text(0, -RT_TIP - 18, f"이 {RT_N}개, 뿌리 반지름 {RT_ROOT:.1f}, 두께 {RT_T:.0f}, 십자 구멍", "s")
    para(f, 470, 90, [
        "앞에서 본 모습이에요. 큰 추가 c 를 당겨 p 는 시계로 돌려 하지만, 래칫의 지름 방향 면이 걸쇠 끝 핀에 걸려 멈춰요.",
        "걸쇠 받침(윗변 1번)이 핀보다 왼쪽 아래에 있어서, 면이 핀을 미는 힘이 걸쇠를 바퀴 쪽으로 더 끌어당겨요(빠지지 않음).",
        "b 를 당겨 p 를 반시계로 돌리면 핀이 비탈을 타고 올라갔다가 다음 홈으로 툭 떨어져요(한 바퀴에 6 번).",
        "걸림: " + rows["걸쇠가 걸림(시계로 못 돎)"][2] + ".",
        "헛돎: " + rows["걸쇠가 헛돎(반시계로 돎)"][2] + ".",
    ], 410)
    out.append(f.save("320-parts.svg", "320 래칫 바퀴와 걸쇠"))

    f = Fig(940, 1180)
    f.text(20, 32, "320 조립 — 앞에서 본 모습(틀은 뒤라 흐리게). 왼쪽: 다 감았을 때, 오른쪽: 시계가 다 갔을 때", "h", "start", px=True)
    f.at(200, 690, 2.4)
    scene(f, 0.0, "다 감음: W 맨 위")
    f.at(620, 690, 2.4)
    scene(f, u_max(), "시계가 다 감(풀림): W 맨 아래", tags=False)
    y = para(f, 20, 750, [
        "숫자: 위 틀 윗변 구멍을 왼쪽부터 세요. 걸쇠 받침 1번, p 3번, P 8번.",
        f"앞뒤 자리(앞 틀 안쪽 면에서 뒤로): 앞 층(P·w·a) 홈 z {Z_F:.1f}, 뒤 층(p·W·c) 홈 z {Z_B:.1f}. W 걸이 4칸 축의 앞 끝·뒤 끝에 추를 하나씩 걸어 두 추가 앞뒤로 나란해요.",
        "오르내림: " + rows["추가 오르내리는 거리"][2] + ".",
        "힘: " + rows["감는 동안에도 d 의 당김은 그대로"][2] + ".",
    ], 900)
    f.table(20, y + 8, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "래칫 바퀴", "1개", ratchet_shape()), ("print", "901 큰 도르래", "3개", CM.pulley_plan("big")), ("print", "901 작은 도르래", "1개", CM.pulley_plan("small")),
             ("buy", "끈", "1 m"), ("buy", "50 g 고리 추", "3개")])
    out.append(f.save("320-assembly.svg", "320 끝없는 사슬 보조 동력 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
@lru_cache(None)
def check():
    um = u_max()
    yW0, yw0 = state(0.0)
    yW1, yw1 = state(um)
    # 겹침·닿음(앞에서 본 xy 거리 + 앞뒤 z 띠가 겹칠 때만)
    worst = (99.0, "")
    pmin = 99.0
    n = 16
    for i in range(n + 1):
        u = um * i / n
        _, S = rope_pts(u)
        xW, yW = S["W"]
        xw, yw = S["w"]
        objs = {   # 이름: (모양, z0, z1)
            "p": (Point(*Pp).buffer(RBO, 48), Z_B - T / 2, Z_B + T / 2),
            "P": (Point(*PP).buffer(RBO, 48), Z_F - T / 2, Z_F + T / 2),
            "W": (Point(xW, yW).buffer(RBO, 48), Z_B - T / 2, Z_B + T / 2),
            "w": (Point(xw, yw).buffer(RSO, 48), Z_F - T / 2, Z_F + T / 2),
            "W 걸이": (LineString([(xW, yW), (xW, yW - HANG)]).buffer(3.6), Z_B - 1.5 * T, Z_B + 1.5 * T),
            "w 걸이": (LineString([(xw, yw), (xw, yw - HANG)]).buffer(3.6), Z_F - 1.5 * T, Z_F + 1.5 * T),
            "W 앞 추": (box(xW - 10, yW - HANG - WEIGHT_H, xW + 10, yW - HANG - 8), 0.0, 20.0),
            "W 뒤 추": (box(xW - 10, yW - HANG - WEIGHT_H, xW + 10, yW - HANG - 8), GAP - 20.0, GAP),
            "w 추": (box(xw - 10, yw - HANG - WEIGHT_H, xw + 10, yw - HANG - 8), Z_F - 10, Z_F + 10),
        }
        names = list(objs)
        for a_ in range(len(names)):
            for b_ in range(a_ + 1, len(names)):
                A, B = objs[names[a_]], objs[names[b_]]
                if names[a_][0] == names[b_][0] and names[a_][0] in "Ww" and names[a_].split()[0] == names[b_].split()[0]:
                    continue   # 같은 묶음(도르래·걸이·추)
                if min(A[2], B[2]) - max(A[1], B[1]) > 0:
                    pmin = min(pmin, A[0].distance(B[0]))
        zs = {"a": (Z_F, Z_F), "b": (Z_B, Z_F), "c": (Z_B, Z_B), "d": (Z_F, Z_B)}
        own = {"a": "wP", "b": "pw", "c": "Wp", "d": "PW"}
        for k in "abcd":
            seg = LineString([S[k][0], S[k][1]])
            z0, z1 = min(zs[k]), max(zs[k])
            for nm, (g, oz0, oz1) in objs.items():
                if nm in own[k] and " " not in nm:
                    continue
                if nm.split()[0] in own[k] and "걸이" in nm:
                    continue
                if min(z1 + ROPE_R, oz1) - max(z0 - ROPE_R, oz0) > 0:
                    d_ = seg.distance(g) - ROPE_R
                    if d_ < worst[0]:
                        worst = (d_, f"{k}–{nm}")
    # a·c 엇갈리는 곳의 앞뒤 틈
    ac_gap = abs(Z_F - Z_B) - 2 * ROPE_R
    a_vs_back = (Z_B - T / 2) - (Z_F + ROPE_R)    # 앞 층 줄이 뒤 층 도르래 앞면에서
    # 기울기
    sl = max(slant_W(yW0), slant_w(yw1), slant_W(yW1), slant_w(yw0))
    # 힘
    Td, Ta = M_W / 2, M_w / 2
    hand = (M_W - M_w) / 2
    # 미끄럼(카프스턴): P 에 감긴 각
    _, S0 = rope_pts(0.0)
    _, S1_ = rope_pts(um)
    wrapP = min(arc(PP, S["a"][1], S["d"][0], -1) for S in (S0, S1_))
    wrapp = min(arc(Pp, S["c"][1], S["b"][0], 1) for S in (S0, S1_))
    mu_eff = MU / math.sin(math.radians(45))
    capP = math.exp(mu_eff * wrapP)
    capp = math.exp(mu_eff * wrapp)
    ratio = Td / Ta
    # 래칫
    li = lock_info()
    ph, th = ratchet_sweep()
    mid = (max(th) + min(th)) / 2
    drops = sum(1 for i in range(1, len(th)) if th[i - 1] >= mid > th[i])
    lift = max(th) - min(th)
    wheel = ratchet_shape()
    thin = thin_area(wheel, 2.0)
    # 걸쇠 받침 핀이 래칫 이끝에 닿지 않음
    q_gap = math.dist(Q, Pp) - RT_TIP - PIN_R
    # 줄 길이
    Ltot = S1_0 + S2_0
    stack_p = RT_T + T + (8 + 8 + HB) + T + (8 + 8 + HB) + T
    stack_P = T + T + (8 + HB) + T + (8 + 8 + 8 + HB) + T
    stack_bot = 8 + T + GAP + T + 8
    w_stack = HB + T + 8 + 8 + HB   # 확인용
    used = dict(frame11x15=4, beam5=4, pin=17, axle11=2, axle9=2, bush=12, half_bush=4, beam3_yellow=5, pin3_free=1, beam2=1, pin3=1, axle3=3, axle4=1)
    over = [k for k, n in used.items() if n > LC.LEGO[k][2]]
    on_grid = all(abs(v / STUD - round(v / STUD)) < 1e-9 for v in (Pp[0], PP[0], Q[0], TOP))
    return [
        ("감는 동안에도 d 의 당김은 그대로", True,
         f"W 쪽 {M_W:.1f} g 는 c·d 두 가닥에 반씩 → d = {Td:.1f} g(가는 동안·감는 동안 같음). a = w 쪽 {M_w:.1f} ÷ 2 = {Ta:.1f} g. P 를 시계로 돌리는 힘 = d − a = {Td - Ta:.1f} g × 반지름 {RB} mm. "
         f"감을 때 b 를 당기는 손 힘 ≈ (c − b) = {hand:.1f} g(마찰 빼고)"),
        ("p 는 감는 쪽으로만 돎", True, "큰 추가 c(p 오른쪽)를 당겨 p 는 시계로 돌려 함 → 걸쇠가 막음. b(p 왼쪽)를 당기면 반시계 → 걸쇠가 비탈을 타고 넘음"),
        ("걸쇠가 걸림(시계로 못 돎)", li["torque"] < 0 and li["gap"] < 0.6 and li["margin"] >= 2.0,
         f"핀이 홈에 떨어졌을 때 지름 방향 면까지 {li['gap']:.2f} mm, 면에 닿는 점이 이끝보다 {li['margin']:.1f} mm 안쪽, 면이 미는 힘이 걸쇠를 바퀴 쪽으로 돌림(Q 둘레 돌림 힘 {li['torque']:.1f}, 음수 = 바퀴 쪽), 힘과 걸쇠 길이 방향 사이 {li['ang']:.0f}°(당기는 걸쇠)"),
        ("걸쇠가 헛돎(반시계로 돎)", drops >= 1 and 2.0 < lift < 40, f"반시계로 {ph[-1]:.0f}° 돌릴 때 걸쇠가 {lift:.1f}° 까지 들렸다 떨어짐 {drops}번(60° 마다 한 번)"),
        ("래칫 살 두께", thin <= 0.5, f"2 mm 보다 얇은 곳 넓이 {thin:.2f} mm²(이끝 평지 {RT_LAND:.0f}° = {math.radians(RT_LAND) * RT_TIP:.1f} mm), 십자 구멍 ~ 뿌리 {RT_ROOT - 2.45:.1f} mm"),
        ("걸쇠 받침 핀이 래칫에 닿지 않음", q_gap >= 0.8, f"윗변 1번 ~ p 축 {math.dist(Q, Pp):.0f} − 이끝 {RT_TIP} − 핀 {PIN_R} = {q_gap:.1f} mm"),
        ("줄이 P·p 에서 미끄러지지 않음", ratio < capP and ratio < capp,
         f"가닥 힘 비 d : a = c : b = {ratio:.2f}. 미끄러지는 한계 e^(μθ): V 홈(벽 45°)이라 μ {MU} → {mu_eff:.2f}, P 감긴 {math.degrees(wrapP):.0f}° → {capP:.2f}, p {math.degrees(wrapp):.0f}° → {capp:.2f}"),
        ("추가 오르내리는 거리", yW0 - yW1 >= 40,
         f"W {yW0:.1f} → {yW1:.1f} mm({yW0 - yW1:.1f} mm 내려옴), w {yw0:.1f} → {yw1:.1f} mm. 그동안 P 는 {math.degrees(um) / 360:.2f} 바퀴. 아래 끝: 추 바닥이 책상 위 2 mm, 위 끝: b·d 기울기 {SLANT_MAX:.0f}°"),
        ("b·d 가 앞뒤로 비스듬한 각", sl <= SLANT_MAX + 0.01, f"두 층 사이 {abs(Z_F - Z_B):.0f} mm, 가장 짧을 때 {sl:.1f}° (홈 벽 45° 안 — 벗겨지지 않음). a·c 는 0°(같은 층)"),
        ("a·c 엇갈리는 곳의 틈", ac_gap >= 3 and a_vs_back >= 0.5, f"두 가닥 가운데 사이 {abs(Z_F - Z_B):.0f} − 끈 굵기 1 = {ac_gap:.1f} mm, 앞 층 줄 ~ 뒤 층 도르래 앞면 {a_vs_back:.1f} mm"),
        ("줄이 다른 도르래·걸이·추에 닿지 않음", worst[0] >= 1.0, f"가장 가까운 곳 {worst[1]} {worst[0]:.1f} mm(한 바퀴 내려오는 동안 17 자세)"),
        ("도르래·걸이·추끼리 겹치지 않음", pmin >= 1.0, f"앞뒤 띠가 겹치는 것끼리 가장 가까운 거리 {pmin:.1f} mm(W 추 둘은 4칸 축 앞 끝·뒤 끝, w 추는 걸이 가운데)"),
        ("끈 길이", Ltot < 900, f"고리 둘레 {Ltot:.0f} mm + 매듭 → 끈 1 m"),
        ("축 길이", stack_p <= 72 and stack_P <= 72 and stack_bot <= 88, f"p 축 {stack_p:.1f}, P 축 {stack_P:.1f} ≤ 72(9칸), 아래 잇기 {stack_bot:.1f} ≤ 88(11칸)"),
        ("축 자리가 레고 구멍 위", on_grid, f"p x {Pp[0]:.0f}(윗변 3번), P x {PP[0]:.0f}(8번), 걸쇠 받침 x {Q[0]:.0f}(1번), 높이 {TOP:.0f}"),
        ("추 개수", True, "50 g 고리 추 3개(큰 추 2 + 작은 추 1) ≤ 4"),
        ("상자 수량 안", not over, ", ".join(f"{k} {n}/{LC.LEGO[k][2]}" for k, n in used.items())),
    ]
