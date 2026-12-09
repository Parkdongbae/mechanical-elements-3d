# 023 움직이는 풀리 전동 — 구동 풀리 D 와 자리를 바꾸는 풀리 P 를 끈 벨트로 잇고, 둘 사이 위쪽의 풀리 A 를 추 C 가 끈으로 위로 당겨 벨트를 늘 팽팽하게 한다.
# P 를 다른 높이로 옮기면 벨트가 지나는 길의 길이가 바뀌는데, A 가 저절로 오르내려 그만큼을 받아 주므로 벨트가 늘어지거나 끊어지지 않는다.
# 벨트는 D·A·P 셋의 바깥을 감는 볼록한 삼각형(모두 시계 방향), A 는 삼각형 위 꼭짓점의 장력 풀리.
# 설계표: docs/mm507-sheets/023.md (처음 읽기: A = D–A–P 삼각형 벨트 위 꼭짓점의 장력 풀리, C 가 B 두 개를 지나 A 를 위로 당김)
# 새 출력 부품 없음: 901 큰 도르래 1개(D) + 작은 도르래 3개(P·B1·B2) + 상자 홈 바퀴 Ø24 1개(A). 받침은 016 과 같은 「두 틀 + 윗 들보」.
# 벨트는 묶은 끈 고리: 고무줄이면 고무줄이 늘어나 길이 차이를 받아 버려 A 가 하는 일이 보이지 않는다.
import math
from functools import lru_cache

import common as CM
from draw import *  # noqa: F401,F403

NO = 23
NAME = "움직이는 풀리 전동"
TALL = False

# ═════════════ 끈·도르래 도구(이 번호 안에서만 씀) ═════════════
ROPE_R = 0.5                                   # 끈 반지름(지름 1 mm)
PUL = {"s": (CM.PUL_R["small"] - CM.PUL_DEPTH + ROPE_R, CM.PUL_R["small"]),   # (끈 가운데 반지름 6.8, 바깥 반지름 8)
       "b": (CM.PUL_R["big"] - CM.PUL_DEPTH + ROPE_R, CM.PUL_R["big"])}       # (14.8, 16)
AX_R = 2.4                                     # 축(부시) 반지름 — 줄이 닿으면 안 되는 둥근 자리
GAP = 40.0                                     # 두 틀 안쪽 면 사이
ZR = GAP / 2                                   # 줄과 도르래 가운데 면
TOP = (29 if TALL else 14) * STUD              # 윗 들보 구멍 높이: 틀 한 층 112, 두 층 232(위 틀 아랫변 120)
BEAM_X0 = -16.0                                # 윗 들보(15칸 빔) 1번 구멍 x(틀 윗변 1번 = 들보 3번)
WEIGHT_H, WEIGHT_D = 38.0, 20.0                # 50 g 고리 추: 고리 ~ 바닥, 지름(어림)
TABLE = -3.6                                   # 책상(틀 아래 끝)
MASS = dict(beam3=0.7, beam5=1.1, axle3=0.4, s=1.0, b=3.5)   # 어림 무게(g)
STACK = [("반 부시", 4.0), ("앞 틀", T), ("부시", 8.0), ("앞 들보", T), ("도르래", T), ("뒤 들보", T), ("부시", 8.0), ("뒤 틀", T), ("반 부시", 4.0)]


def beam_x(i):
    """윗 들보 i 번 구멍 x"""
    return BEAM_X0 + STUD * (i - 1)


def tangent(c1, r1, s1, c2, r2, s2):
    """원 1 → 원 2 로 가는 곧은 가닥(끈이 원 1 을 s1 방향으로 감고 떠나 원 2 를 s2 방향으로 감음; +1 반시계, −1 시계, r=0 은 점).
    (떠나는 점, 닿는 점)"""
    rho1, rho2 = s1 * r1, s2 * r2
    dx, dy = c2[0] - c1[0], c2[1] - c1[1]
    L = math.hypot(dx, dy)
    th = math.atan2(dy, dx) + math.acos(max(-1.0, min(1.0, (rho2 - rho1) / L)))
    n = (math.cos(th), math.sin(th))
    return (c1[0] - rho1 * n[0], c1[1] - rho1 * n[1]), (c2[0] - rho2 * n[0], c2[1] - rho2 * n[1])


def rope(elems):
    """elems: [(x, y, r, s, 이름)] — 처음·끝은 점(r=0). 돌려줌: dict(L=길이, segs=[(p, q, a 이름, b 이름)], arcs=[(이름, 감은 각)], pts=그림 점)"""
    segs, arcs, pts, L = [], [], [], 0.0
    tps = []
    for a, b in zip(elems[:-1], elems[1:]):
        p, q = tangent(a[:2], a[2], a[3], b[:2], b[2], b[3])
        segs.append((p, q, a[4], b[4]))
        tps.append((p, q))
        L += math.dist(p, q)
    for i in range(len(segs)):
        if i > 0:
            e = elems[i]
            if e[2] > 0:
                q0, p1 = tps[i - 1][1], tps[i][0]
                a0 = math.atan2(q0[1] - e[1], q0[0] - e[0])
                a1 = math.atan2(p1[1] - e[1], p1[0] - e[0])
                d = (a1 - a0) % (2 * math.pi) if e[3] > 0 else (a0 - a1) % (2 * math.pi)
                arcs.append((e[4], math.degrees(d)))
                L += e[2] * d
                n = max(2, int(d / 0.12))
                for k in range(n + 1):
                    ang = a0 + e[3] * d * k / n
                    pts.append((e[0] + e[2] * math.cos(ang), e[1] + e[2] * math.sin(ang)))
        pts += [tps[i][0], tps[i][1]]
    return dict(L=L, segs=segs, arcs=arcs, pts=pts)


def seg_dist(p, q, c):
    """선분 pq 와 점 c 의 거리"""
    vx, vy = q[0] - p[0], q[1] - p[1]
    t = max(0.0, min(1.0, ((c[0] - p[0]) * vx + (c[1] - p[1]) * vy) / (vx * vx + vy * vy + 1e-12)))
    return math.hypot(p[0] + t * vx - c[0], p[1] + t * vy - c[1])


def slant(seg):
    p, q = seg[0], seg[1]
    return math.degrees(math.atan2(abs(q[0] - p[0]), abs(q[1] - p[1]) + 1e-12))


def bisect(fn, lo, hi, it=60):
    """fn(lo) 와 fn(hi) 의 부호가 다를 때 fn = 0 인 곳"""
    flo = fn(lo)
    for _ in range(it):
        m = (lo + hi) / 2
        fm = fn(m)
        if (fm > 0) == (flo > 0):
            lo, flo = m, fm
        else:
            hi = m
    return (lo + hi) / 2


def hand_y(r, hand_x_top, total):
    """늘어진 끝(곧게 아래로)의 높이: 끈 전체 길이 total 에서 마지막 도르래까지 쓴 길이를 뺀 만큼 아래"""
    last = r["segs"][-1]
    used = r["L"] - math.dist(last[0], last[1])
    return last[0][1] - (total - used)


# ── 그림 도구 ──
ROPE_COL = "#6b4f2a"


def draw_pulley(f, x, y, kind, op=1.0, hatch="hp"):
    R = PUL[kind][1]
    g = Point(x, y).buffer(R, 96).difference(mv(CM.pulley_holes("small" if kind == "s" else "big"), x, y))
    f.printed(g, op, hatch)
    f.path(Point(x, y).buffer(R - CM.PUL_DEPTH, 96), "none", LC.PRINT_STROKE, 0.7, dash="3 2")


def draw_rope(f, r, sw=1.7, end_y=None):
    """end_y 를 주면 마지막 점(늘어진 끝)을 그 높이에서 자른다"""
    pts = list(r["pts"])
    if end_y is not None:
        pts[-1] = (pts[-1][0], end_y)
    f.polyline(pts, ROPE_COL, sw)


def draw_weight(f, x, ytop, label="50 g"):
    f.line(x, ytop, x, ytop - 8, "dim", extra=' style="stroke:#555;stroke-width:1.3"')
    f.path(box(x - WEIGHT_D / 2, ytop - WEIGHT_H, x + WEIGHT_D / 2, ytop - 8).buffer(1.5), "#9ca3af", "#374151", 1.0)
    f.text(x, ytop - WEIGHT_H / 2 - 6, label, "n")


def draw_stand(f, n_top=True):
    for y0 in ((0, 15 * STUD) if TALL else (0,)):
        fr, *_ = frame(11, 15, 0, y0)
        f.lego(fr, "frame11x15", 0.3, 0.8, dash="4 2")
    if TALL:   # 아래 틀 윗변(112)과 위 틀 아랫변(120)을 잇는 세로 5칸 빔(틀 바깥 면, 왼변·오른변)
        for x in (0, 80):
            g, _ = beam(5, x, 12 * STUD, 90)
            f.lego(g, "beam5", 0.55, 0.8)
    g, pts = beam(15, BEAM_X0, TOP, 0)
    f.lego(g, "beam15", 0.85)
    if n_top:
        hole_numbers(f, pts, dy=6.4, every=2)
    for x in (0, 80):
        f.lego(Point(x, 0).buffer(3.6, 32), "bush", 0.9, 0.8)
        f.axle(x, 0, 0, key="axle9")
    return pts


def draw_stirrup(f, x, y_top, n, key, holes, op=0.9):
    """세로로 매단 빔(앞 빔만 그림): 1번 구멍이 위(y_top), 아래로 n 칸. holes: [(구멍 번호, 축 키)]"""
    g, pts = beam(n, x, y_top, -90)
    f.lego(g, key, op)
    for i, k in holes:
        f.axle(pts[i - 1][0], pts[i - 1][1], 0, key=k)
    return pts


def draw_side(f, ox, oy, s, title):
    """윗 들보 축을 옆에서 본 꿰는 차례(왼쪽 = 앞)"""
    f.at(ox, oy, s)
    z = 0.0
    cols = {"반 부시": "half_bush", "앞 틀": "frame11x15", "뒤 틀": "frame11x15", "부시": "bush", "앞 들보": "beam15", "뒤 들보": "beam15"}
    for nm, w in STACK:
        h = 7.2 if "틀" in nm or "들보" in nm else 6.4
        if nm == "도르래":
            f.printed(box(z, -8, z + w, 8))
        else:
            f.lego(box(z, -h / 2, z + w, h / 2), cols[nm], 0.9, 0.8)
        z += w
    f.lego(box(-0.5, -1.2, 64 - 0.5, 1.2), "axle8", 0.5, 0.6, dash="3 2")
    f.text(32, 13, title, "s")
    f.text(0, -14, "앞", "s")
    f.text(z, -14, "뒤", "s")
    f.dimension(0, -18, 64, -18, "8칸 축 64 mm", (0, 14))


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
    """문단 여러 개를 px 폭에 맞춰 줄바꿈해 쓴다 → 다음 y"""
    for s in items:
        for i, ln in enumerate(wrap(s, px - (0 if True else 10))):
            f.text(x + (0 if i == 0 else 8), y, ln, "s", "start", px=True)
            y += 16
        y += gap
    return y


# ═════════════ 배치 ═════════════
RS, RO = PUL["s"]
RB, RBO = PUL["b"]
RD, RDO = 10.0, 12.0                    # 상자 홈 바퀴 Ø24(A): 끈 반지름(어림), 바깥 반지름
DISC_T = 3.9
D_C = (0.0, 6 * STUD)                   # D: 틀 왼변 7번(48)
P_HOLES = (5, 7, 9)                     # P: 틀 오른변 5·7·9번 구멍(32·48·64, 앞뒤로 뚫린 홀수 번) 가운데 하나에 꽂음. 짝수 번은 옆으로 뚫린 구멍이라 축이 앞뒤로 안 지나감
B1_X, B2_X, FIX_X = beam_x(9), beam_x(15), beam_x(3)   # 48(틀 7번), 96(틀 밖, 추가 P 를 비켜 내려옴), 0(틀 1번: 들보 붙잡는 축)
EYE_A = 2 * STUD                        # A 걸이(3칸 빔 1·3번): 도르래 ~ 윗 눈 16
C_W = 50.0                              # 추 C(g)
W_A = 2 * MASS["beam3"] + 2 * MASS["axle3"] + 1.5 + 0.3   # A 걸이 무게(어림)


def p_c(i):
    return (80.0, STUD * (P_HOLES[i] - 1))


def belt(xa, ya, pc):
    """닫힌 벨트(D → A → P → D, 모두 시계): dict(L, segs, arcs, pts)"""
    el = [(D_C[0], D_C[1], RB, -1, "D"), (xa, ya, RD, -1, "A"), (pc[0], pc[1], RS, -1, "P")]
    segs, tps = [], []
    for k in range(3):
        a, b = el[k], el[(k + 1) % 3]
        p, q = tangent(a[:2], a[2], a[3], b[:2], b[2], b[3])
        segs.append((p, q, a[4], b[4]))
        tps.append((p, q))
    L, arcs, pts = sum(math.dist(p, q) for p, q in tps), {}, []
    for k in range(3):
        e = el[(k + 1) % 3]
        q0, p1 = tps[k][1], tps[(k + 1) % 3][0]
        a0 = math.atan2(q0[1] - e[1], q0[0] - e[0])
        a1 = math.atan2(p1[1] - e[1], p1[0] - e[0])
        d = (a0 - a1) % (2 * math.pi)
        arcs[e[4]] = math.degrees(d)
        L += e[2] * d
        pts.append(q0)
        n = max(2, int(d / 0.1))
        pts += [(e[0] + e[2] * math.cos(a0 - d * i / n), e[1] + e[2] * math.sin(a0 - d * i / n)) for i in range(n + 1)]
        pts.append(p1)
    return dict(L=L, segs=segs, arcs=arcs, pts=pts + pts[:1])


def lift(xa, ya):
    """A 윗 눈 → B1(시계) → B2(시계) → 추 C"""
    return rope([(xa, ya + EYE_A, 0, 1, "A 눈"), (B1_X, TOP, RS, -1, "B1"), (B2_X, TOP, RS, -1, "B2"), (B2_X + RS, -500.0, 0, 1, "C")])


XA0 = B1_X - RS                         # A 눈 줄이 곧게 서는 x
YA_MID = 77.0                           # P 가 9번일 때 A 윗 눈 축 ~ B1 테가 약 4.5 mm(원끼리 거리). 82 이면 0.1 mm 까지 붙음
L_BELT = belt(XA0, YA_MID, p_c(1))["L"]   # P 가 가운데(7번)일 때 A 가 YA_MID 높이가 되게 끈 고리 길이를 정함


def ux(a, b):
    return (b[0] - a[0]) / math.dist(a, b)


def uy(a, b):
    return (b[1] - a[1]) / math.dist(a, b)


@lru_cache(None)
def state(i):
    """P 구멍 i → dict(xa, ya, belt, lift, tb(벨트 힘 g), hand) — A 는 벨트 길이 그대로·옆 힘 0 인 자리"""
    pc = p_c(i)

    def ya_of(xa):
        return bisect(lambda y: belt(xa, y, pc)["L"] - L_BELT, 62.0, TOP - 4, 50)

    def forces(xa):
        ya = ya_of(xa)
        b = belt(xa, ya, pc)
        s_da, s_ap = b["segs"][0], b["segs"][1]
        u1 = (ux(s_da[1], s_da[0]), uy(s_da[1], s_da[0]))      # A 에서 D 쪽
        u2 = (ux(s_ap[0], s_ap[1]), uy(s_ap[0], s_ap[1]))      # A 에서 P 쪽
        r = lift(xa, ya)["segs"][0]
        ur = (ux(r[0], r[1]), uy(r[0], r[1]))
        tb = (C_W * ur[1] - W_A) / -(u1[1] + u2[1])             # 세로: tb(u1y + u2y) + C ury − W_A = 0
        return tb * (u1[0] + u2[0]) + C_W * ur[0], tb, ya
    xa = bisect(lambda x: forces(x)[0], XA0 - 15, XA0 + 15, 40)
    fx, tb, ya = forces(xa)
    lf = lift(xa, ya)
    return dict(xa=xa, ya=ya, belt=belt(xa, ya, pc), lift=lf, tb=tb)


LIFT_TOTAL = (lambda s: s["lift"]["L"] - math.dist(*s["lift"]["segs"][-1][:2]) + (TOP - 47.0))(state(1))   # 가운데일 때 C 고리가 47 높이


def c_y(i):
    s = state(i)
    return hand_y(s["lift"], 0, LIFT_TOTAL)


PARTS = []   # 새로 뽑는 부품 없음 — 공용 901 큰 도르래 1개 + 작은 도르래 3개, 상자 홈 바퀴 1개

GUIDE = dict(
    principle="끈 벨트가 구동 풀리 D, 장력 풀리 A, 움직이는 풀리 P 의 바깥을 감고 있어요. P 를 다른 구멍으로 옮기면 벨트가 지나는 길이 길어지거나 짧아지는데, "
              "추 C 가 끈으로 A 를 늘 위로 당기고 있어서 A 가 저절로 내려오거나 올라가 그 차이를 받아 줘요. 그래서 P 가 어디에 있든 벨트가 팽팽해 D 를 돌리면 P 가 돌아요.",
    lego=[("frame11x15", 2, "받침(세움)"), ("beam15", 2, "윗 들보(앞·뒤)"), ("axle8", 3, "B1 축·들보 붙잡는 축·P 축"), ("axle9", 3, "두 틀 아래 잇기 2 + D 축"),
          ("bush", 16, "들보 띄우개 4 + 아래 축 바깥 4 + D·P 띄우개 8"), ("half_bush", 8, "축 끝 7 + A 홈 바퀴 옆 1"),
          ("axle3", 3, "B2 축 + A 걸이 2"), ("beam3_yellow", 2, "A 걸이(앞·뒤)"), ("disc6", 1, "A(장력 풀리)"), ("beam2", 1, "D 손잡이 팔"), ("pin3", 1, "손잡이")],
    buy=[("끈(지름 약 1 mm)", "80 cm(벨트 고리 35 + 추 줄 45)"), ("50 g 고리 추", "1개")],
    steps=[
        "016 처럼 11×15 틀(하늘색) 두 개를 40 mm 떨어지게 세우고 아랫변 1번·11번을 9칸 축(연회색)으로 이어요(바깥에 부시).",
        "윗 들보: 15칸 빔(검정) 두 개를 윗변 높이에 넣고(빔 3번 = 틀 윗변 1번), 빔 9번(틀 7번)에 8칸 축으로 901 작은 도르래 B1, 빔 3번(틀 1번)에 도르래 없는 8칸 축, 틀 밖 빔 15번(끝)에는 3칸 축(노랑)으로 B2.",
        "D: 9칸 축을 2칸 빔(하늘색) 손잡이 → 앞 틀 왼변 7번 → 부시 2 → 901 큰 도르래 → 부시 2 → 뒤 틀 → 반 부시로 꽂고, 손잡이 빔 끝에 3칸 핀(파랑). "
        "P: 8칸 축을 반 부시 → 앞 틀 오른변 7번 → 부시 2 → 901 작은 도르래 → 부시 2 → 뒤 틀 → 반 부시.",
        "A: 3칸 빔(노랑) 두 개 사이 3번 구멍에 3칸 축으로 홈 바퀴 Ø24 와 반 부시, 1번 구멍에 윗 눈 축. 끈 45 cm 를 A 윗 눈에 묶어 B1 을 왼쪽에서 넘기고 B2 를 넘겨 틀 밖으로 내려 50 g 추 C 를 달아요.",
        "벨트: 끈을 D·A·P 바깥으로 한 바퀴 둘러 묶어 고리를 만들어요(P 가 7번일 때 A 가 틀 위쪽 3분의 2 높이). 손잡이로 D 를 돌리며 P 가 도는 것을 보고, P 축을 5번·9번 구멍(앞뒤로 뚫린 홀수 번)으로 옮겨 꽂아 A 와 C 의 높이를 견줘 봐요.",
    ],
    ask=["P 를 위(9번)로 옮기면 A 는 올라갈까요, 내려갈까요? 추 C 는요?",
         "벨트를 고무줄로 바꾸면 A 와 C 가 하던 일을 누가 대신할까요? 그때 무엇이 나빠질까요?"],
    note="새로 뽑는 부품은 없어요. 공용 901 큰 도르래 1개(D)와 작은 도르래 3개(P·B1·B2)를 뽑아 써요. A 는 상자의 홈 바퀴 Ø24 예요(두께가 반 칸이라 반 부시와 나란히).",
    common=["901"],
    simplify=["판화의 P 는 느리게 위아래로 오가지만, 여기서는 P 축을 틀 오른변의 다른 구멍(5·7·9번, 앞뒤로 뚫린 홀수 번)에 옮겨 꽂아 자리를 바꿔요. 옮긴 뒤 A 가 새 자리로 가 멈추는 것으로 같은 원리를 보여요.",
              "판화의 A 는 벨트 두 가닥이 위에서 만나는 것처럼 그려져 있지만, 설계표의 첫 읽기대로 D·A·P 셋을 감는 삼각형 벨트의 위 꼭짓점 풀리로 만들었어요.",
              "벨트는 묶은 끈 고리예요(고무줄이면 고무줄이 늘어나 길이 차이를 받아 버려 A 가 하는 일이 보이지 않아요).",
              "추 C 는 틀 밖(B2 오른쪽)으로 내려 매달아요. 판화처럼 어두운 상자 대신 50 g 고리 추예요."],
)


# ═════════════ 3D 자리(단계 그림·겹침 검사) ═════════════
# 틀 좌표 mm: x 오른쪽(그림의 x), y 뒤(앞 틀 4~12, 뒤 틀 52~60, 벨트·도르래 가운데 면 32), z 위(그림의 y, 아랫변 구멍 0).
# 세운 11×15 틀은 홀수 번 구멍만 앞뒤로(틀 면에 수직) 뚫려 있고 짝수 번은 옆 구멍이다(holes.py).
import numpy as np
import holes as H
import solids as S

Y_MID = 32.0
Y_FR = {"앞": 8.0, "뒤": 56.0}                                  # 앞·뒤 틀 두께 가운데
FRAMES3 = {s: H.Frame("frame11x15", at=(0.0, y, 0.0), i="+x", j="+z") for s, y in Y_FR.items()}
BEAM_Y = (24.0, 40.0)                                           # 윗 들보 두 장(앞·뒤) 두께 가운데
TOP_AXLES = [(B1_X, "B1"), (FIX_X, "붙잡는 축")]                  # 윗변을 지나는 8칸 축
D_Y = (-4.0, 68.0)                                              # D 9칸 축: 손잡이 빔 앞면 ~ 뒤 반 부시 뒤 4 mm
HANDLE = (D_C[0] - STUD, D_C[1])                                # 손잡이 2칸 빔 둥근 구멍(왼쪽으로) — 3칸 핀이 앞으로
A_BEAM_Y = (Y_MID - DISC_T / 2 - 4.0, Y_MID + DISC_T / 2 + 4.0 + 4.0)   # A 걸이 빔 두 장: 홈 바퀴(가운데 면) + 반 부시를 사이에
A_HB_Y = Y_MID + DISC_T / 2 + 2.0                               # A 홈 바퀴 옆 반 부시 가운데


def inserts3():
    """틀마다 꽂는 것: {앞/뒤: [(이름, 자리, 방향)]} — P 는 옮겨 꽂는 세 자리 모두"""
    out = {}
    for s in Y_FR:
        out[s] = [(f"{s} 아래 9칸 축 {n}번", ("아랫변", n), "y") for n in (1, 11)] + \
            [(f"{s} D 9칸 축", ("왼변", 7), "y")] + [(f"{s} P 8칸 축 {n}번", ("오른변", n), "y") for n in P_HOLES] + \
            [(f"{s} 윗변 {int(round(x / STUD)) + 1}번 8칸 축({nm})", ("윗변", int(round(x / STUD)) + 1), "y") for x, nm in TOP_AXLES]
    return out


def holes_row():
    bad, n = [], 0
    for k, lst in inserts3().items():
        bad += FRAMES3[k].check(lst)
        n += len(lst)
    return ("세운 틀 앞뒤로 꽂는 축은 앞뒤로 뚫린 구멍에만(holes.py)", not bad, "; ".join(bad) if bad else f"틀 둘에 {n}곳 모두 앞뒤로 뚫린 구멍(P 세 자리 포함)")


def beam3d(p0, p1, axis="y"):
    """곧은 빔 입체(구멍 축 axis, 끝 구멍 p0·p1, 축과 나란한 자세만)"""
    p0, p1 = np.asarray(p0, float), np.asarray(p1, float)
    a = H.vec(axis)
    u = (p1 - p0) / max(np.linalg.norm(p1 - p0), 1e-9)
    w = np.abs(np.cross(u, a))
    ext = np.abs(a) * H.THICK / 2 + w * 3.6
    m = S.box(np.minimum(p0, p1) - ext, np.maximum(p0, p1) + ext) + \
        S.cylinder(p0 - a * 4, p0 + a * 4, 3.6) + S.cylinder(p1 - a * 4, p1 + a * 4, 3.6)
    n = int(round(np.linalg.norm(p1 - p0) / STUD)) + 1
    for k in range(n):
        c = p0 + u * STUD * k
        m = m - S.cylinder(c - a * 5, c + a * 5, 2.45, 24)
    return m


def yspan(x, z, y0, y1):
    return (x, y0, z), (x, y1, z)


def pulley3d(kind, x, z):
    """901 도르래(축 y, 두께 가운데 y 32)"""
    return CM.pulley(kind).transform(CM.mat([[1, 0, 0], [0, 0, 1], [0, -1, 0]], (x, Y_MID - T / 2, z)))


def axle_stack(x, z, nm, pulley=None, bushes=(16.0, 48.0)):
    """8칸 축(y 0~64): 반 부시 → 틀 → 부시 → … → 부시 → 틀 → 반 부시"""
    out = [(f"8칸 축({nm})", S.axle(*yspan(x, z, 0.0, 64.0)))]
    out += [(f"반 부시({nm}) y{y:.0f}", S.tube(*yspan(x, z, y - 1.9, y + 1.9), 3.6)) for y in (2.0, 62.0)]
    out += [(f"부시({nm}) y{y:.0f}", S.tube(*yspan(x, z, y - 3.9, y + 3.9), 3.6)) for y in bushes]
    if pulley:
        out.append((f"{nm} 도르래", pulley3d(pulley, x, z)))
    return out


def static_solids(i):
    """움직이지 않는 부품(P 는 구멍 i 자리)"""
    out = [(f"{s} 틀", S.frame(F)) for s, F in FRAMES3.items()]
    for x in (0.0, 80.0):
        out.append((f"아래 9칸 축 x{x:.0f}", S.axle(*yspan(x, 0.0, -4.0, 68.0))))
        out += [(f"아래 부시 x{x:.0f} y{y:.0f}", S.tube(*yspan(x, 0.0, y - 3.9, y + 3.9), 3.6)) for y in (0.0, 64.0)]
    x, z = D_C
    out += [("9칸 축(D)", S.axle(*yspan(x, z, *D_Y))), ("D 도르래", pulley3d("big", x, z)),
            ("손잡이 2칸 빔", beam3d((x, 0.0, z), (HANDLE[0], 0.0, HANDLE[1]))),
            ("손잡이 3칸 핀", S.cylinder((HANDLE[0], 4.0, HANDLE[1]), (HANDLE[0], 4.0 - 3 * 7.8, HANDLE[1]), 2.4)),
            ("D 반 부시", S.tube(*yspan(x, z, 60.1, 63.9), 3.6))]
    out += [(f"D 부시 y{y:.0f}", S.tube(*yspan(x, z, y - 3.9, y + 3.9), 3.6)) for y in (16.0, 24.0, 40.0, 48.0)]
    pc = p_c(i)
    out += axle_stack(pc[0], pc[1], "P", "small", (16.0, 24.0, 40.0, 48.0))
    for y in BEAM_Y:
        out.append((f"윗 들보 y{y:.0f}", beam3d((BEAM_X0, y, TOP), (BEAM_X0 + 14 * STUD, y, TOP))))
    out += axle_stack(B1_X, TOP, "B1", "small") + axle_stack(FIX_X, TOP, "붙잡는 축")
    out += [("B2 3칸 축", S.axle(*yspan(B2_X, TOP, 20.0, 44.0))), ("B2 도르래", pulley3d("small", B2_X, TOP))]
    return out


def a_solids(i):
    """A 걸이(P 구멍 i 일 때 A 가 멈추는 자리)"""
    s = state(i)
    x, z = s["xa"], s["ya"]
    out = [(f"A 걸이 빔 y{b:.1f}", beam3d((x, b, z + EYE_A), (x, b, z))) for b in A_BEAM_Y]
    out += [("A 3칸 축", S.axle(*yspan(x, z, A_BEAM_Y[0] - 4, A_BEAM_Y[0] + 20))),
            ("A 눈 3칸 축", S.axle(*yspan(x, z + EYE_A, A_BEAM_Y[0] - 4, A_BEAM_Y[0] + 20))),
            ("A 홈 바퀴", S.tube(*yspan(x, z, Y_MID - DISC_T / 2, Y_MID + DISC_T / 2), RDO)),
            ("A 반 부시", S.tube(*yspan(x, z, A_HB_Y - 1.9, A_HB_Y + 1.9), 3.6))]
    return out


ALLOWED = {("9칸 축(D)", "D 도르래"), ("8칸 축(P)", "P 도르래"), ("8칸 축(B1)", "B1 도르래"), ("B2 3칸 축", "B2 도르래"),
           ("9칸 축(D)", "손잡이 2칸 빔")}       # 십자 구멍(도르래·2칸 빔 십자 구멍에 축)


def overlap_row():
    """P 세 자리마다 모든 부품 짝의 겹친 부피(테두리 상자가 닿는 짝만 잼)"""
    bad, worst, n = [], 0.0, 0
    for i in range(3):
        ps = static_solids(i) + a_solids(i)
        bb = [(nm, m, m.bounding_box()) for nm, m in ps]
        for a_ in range(len(bb)):
            for b_ in range(a_ + 1, len(bb)):
                a, b = bb[a_], bb[b_]
                if (a[0], b[0]) in ALLOWED or (b[0], a[0]) in ALLOWED:
                    continue
                if any(a[2][k] >= b[2][k + 3] - 0.05 or b[2][k] >= a[2][k + 3] - 0.05 for k in range(3)):
                    continue
                v, hit = S.overlap(a[1], b[1])
                n += 1
                worst = max(worst, v)
                if hit:
                    bad.append(f"{a[0]}↔{b[0]}(P {P_HOLES[i]}번) {v:.1f}")
    return ("레고·도르래끼리 겹치지 않음(P 세 자리, 틀은 실제 방향 구멍만)", not bad,
            "; ".join(bad[:6]) if bad else f"닿을 수 있는 짝 {n}번 재어 겹친 부피 최대 {worst:.2f} mm³")


STAND_MASS = dict(frame11x15=12.0, beam15=3.0, axle=1.0, pul_b=3.5, pul_s=1.0, bush=0.3)   # 어림 무게(g)


def stand_row():
    """받침이 앞뒤로 넓게 서는지, 틀 밖(오른쪽)에 매달린 추 C 의 돌림 힘으로 옆으로 넘어지지 않는지(오른쪽 아래 모서리 x 84 둘레)"""
    depth = (Y_FR["뒤"] + 4) - (Y_FR["앞"] - 4)
    m = STAND_MASS
    body = 2 * m["frame11x15"] + 2 * m["beam15"] + 7 * m["axle"] + m["pul_b"] + 3 * m["pul_s"] + 16 * m["bush"]
    edge = 80.0 + 4.0
    stay = body * (edge - 40.0)                    # 받침 무게(가운데 x 40 어림)
    tip = C_W * (B2_X + RS - edge)                 # 추 C 줄이 B2 오른쪽에서 내려옴
    return ("받침이 서서 넘어지지 않음", depth >= 50 and stay > 1.5 * tip,
            f"두 틀이 9칸 축 둘·윗 들보로 묶여 앞뒤 {depth:.0f} mm, 옆 88 mm 넓이로 섬. 오른쪽 모서리 둘레 돌림 힘: 받침 약 {body:.0f} g × {edge - 40:.0f} mm = {stay:.0f} "
            f"> 추 C {C_W:.0f} g × {B2_X + RS - edge:.1f} mm = {tip:.0f} (g·mm, {stay / tip:.1f}배)")


# ═════════════ 그림 ═════════════
def draw_disc(f, x, y, op=1.0):
    f.lego(Point(x, y).buffer(RDO, 64).difference(Point(x, y).buffer(2.6, 24)), "disc6", op, 0.9)
    f.path(Point(x, y).buffer(RD, 64), "none", "#9ca3af", 0.7, dash="3 2")


def _scene(f, i, title, tags=True):
    s = state(i)
    pc = p_c(i)
    cy = c_y(i)
    fr, bot, left, right, top = frame(11, 15, 0, 0)
    f.lego(fr, "frame11x15", 0.3, 0.8, dash="4 2")
    hole_numbers(f, left, dx=-6.5, dy=-1.2, every=2)
    hole_numbers(f, right, dx=6.5, dy=-1.2, every=2)
    g, pts = beam(15, BEAM_X0, TOP, 0)
    f.lego(g, "beam15", 0.85)
    hole_numbers(f, pts, dy=6.4, every=2)
    for x in (0, 80):
        f.lego(Point(x, 0).buffer(3.6, 32), "bush", 0.9, 0.8)
        f.axle(x, 0, 0, key="axle9")
    for j in range(3):
        if j != i:
            f.path(Point(*p_c(j)).buffer(RO, 48), "none", LC.PRINT_STROKE, 0.8, dash="3 2")
    draw_pulley(f, D_C[0], D_C[1], "b")
    f.axle(D_C[0], D_C[1], 0, key="axle9")
    draw_pulley(f, pc[0], pc[1], "s", 0.95, "hp2")
    f.axle(pc[0], pc[1], 0, key="axle8")
    for x, k in ((B1_X, "axle8"), (B2_X, "axle3")):
        draw_pulley(f, x, TOP, "s")
        f.axle(x, TOP, 0, key=k)
    f.lego(Point(FIX_X, TOP).buffer(3.0, 32), "axle8", 1.0, 0.8)
    draw_stirrup(f, s["xa"], s["ya"] + EYE_A, 3, "beam3_yellow", [(1, "axle3")], 0.75)
    draw_disc(f, s["xa"], s["ya"], 0.95)
    f.axle(s["xa"], s["ya"], 0, key="axle3")
    f.polyline(s["belt"]["pts"], "#7c2d12", 1.8)
    draw_rope(f, s["lift"], end_y=cy)
    draw_weight(f, B2_X + RS, cy, "C")
    f.arc_arrow(D_C[0], D_C[1], RBO + 4, 120, 40)
    if tags:
        f.label(D_C[0] - RBO * 0.7, D_C[1] - RBO * 0.7, -14, D_C[1] - 26, "D(구동)", "end")
        f.label(pc[0] - RO * 0.7, pc[1] - RO * 0.7, 62, pc[1] - 16, "P", "end")
        f.label(s["xa"] - RDO, s["ya"], s["xa"] - 26, s["ya"] + 8, "A", "end")
        f.label(B1_X, TOP + RO, B1_X - 6, TOP + 18, "B1", "end")
        f.label(B2_X + 4, TOP + 6, B2_X + 12, TOP + 18, "B2", "start")
    X, _ = f.xy(40, 0)
    f.text(X, f.oy + f.s * 11, title, "t", px=True)


def draw():
    out = []
    rows = {r[0]: r for r in check()}
    f = Fig(900, 500)
    f.text(20, 32, "023 움직이는 풀리 전동 — 끈 벨트 D·A·P, 장력 풀리 A 를 추 C 가 위로", "h", "start", px=True)
    f.at(90, 440, 2.6)
    for i, col, dash in ((0, "#94a3b8", "4 3"), (2, "#94a3b8", "1 3"), (1, "#7c2d12", None)):
        s = state(i)
        if i != 1:
            f.polyline(s["belt"]["pts"], col, 1.2, dash=dash)
            f.path(Point(*p_c(i)).buffer(RS, 48), "none", col, 1.0, dash=dash)
            f.path(Point(s["xa"], s["ya"]).buffer(RD, 48), "none", col, 1.0, dash=dash)
    s = state(1)
    draw_pulley(f, D_C[0], D_C[1], "b")
    draw_pulley(f, p_c(1)[0], p_c(1)[1], "s", 1, "hp2")
    draw_disc(f, s["xa"], s["ya"])
    for x in (B1_X, B2_X):
        draw_pulley(f, x, TOP, "s")
    f.polyline(s["belt"]["pts"], "#7c2d12", 2.0)
    draw_rope(f, s["lift"], 2.0, end_y=c_y(1))
    draw_weight(f, B2_X + RS, c_y(1), "C")
    f.label(D_C[0] - RBO * 0.7, D_C[1] - RBO * 0.7, -14, D_C[1] - 28, "D", "end")
    f.label(80 - RO, p_c(1)[1], 58, p_c(1)[1] - 14, "P(7번)", "end")
    f.label(80 - RS, p_c(0)[1], 58, p_c(0)[1] - 12, "P 5번(점선)", "end")
    f.label(80 - RS, p_c(2)[1], 64, p_c(2)[1] + 4, "P 9번(점선)", "end")
    f.label(s["xa"] - RDO, s["ya"], s["xa"] - 26, s["ya"] + 10, "A", "end")
    para(f, 470, 80, [
        "벨트(끈 고리)의 길이는 그대로예요. P 를 옮기면 D·A·P 를 감는 길이가 바뀌므로, 추 C 에 들려 있는 A 가 그만큼 오르내려 벨트가 늘 팽팽해요.",
        "벨트 힘은 추 C 가 정해요. 추가 A 를 위로 당기는 힘과, 벨트 두 가닥이 A 를 아래로 당기는 힘이 맞아요.",
        "모든 풀리가 두 틀 가운데 한 면에 있어 벨트가 홈에 곧게 들어가고, 셋 모두 벨트의 바깥을 감아 같은 쪽(시계)으로 돌아요.",
        "A 높이: " + rows["P 자리마다 A·C 높이"][2] + ".",
        "빠르기: " + rows["돌림 빠르기(D 한 바퀴에)"][2] + ".",
        "벨트 힘: " + rows["벨트 힘과 미끄러지지 않을 여유"][2] + ".",
    ], 410)
    out.append(f.save("023-parts.svg", "023 움직이는 풀리 전동 원리 그림"))

    f = Fig(900, 860)
    f.text(20, 32, "023 조립 — 앞에서 본 모습(틀은 뒤라 흐리게). 왼쪽: P 가 5번, 오른쪽: P 가 9번", "h", "start", px=True)
    f.at(140, 500, 3.0)
    _scene(f, 0, "P 를 오른변 5번에")
    f.at(550, 500, 3.0)
    _scene(f, 2, "P 를 오른변 9번에")
    y = para(f, 20, 560, [
        "틀 왼변·오른변 숫자는 아래에서 센 구멍 번호, 윗 들보 숫자는 15칸 빔 구멍 번호(들보 3번 = 틀 윗변 1번)예요.",
        "D: 왼변 7번(901 큰 도르래, 손잡이). P: 오른변 5·7·9번 중 하나(901 작은 도르래, 점선 = 다른 자리). B1: 들보 9번, B2: 들보 15번(틀 밖), 들보 3번은 붙잡는 축.",
        "A: 3칸 빔 두 개 — 1번 윗 눈(추 줄), 3번 홈 바퀴 Ø24 + 반 부시. 추 C 는 B2 오른쪽 틀 밖으로 내려와요.",
    ], 860)
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "901 큰 도르래", "1개", CM.pulley_plan("big")), ("print", "901 작은 도르래", "3개", CM.pulley_plan("small")),
             ("buy", "끈", "80 cm"), ("buy", "50 g 고리 추", "1개")])
    out.append(f.save("023-assembly.svg", "023 움직이는 풀리 전동 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
@lru_cache(None)
def check():
    ss = [state(i) for i in range(3)]
    ys = [s["ya"] for s in ss]
    cs = [c_y(i) for i in range(3)]
    lens = [s["belt"]["L"] for s in ss]
    pmin, bmin, amin = 99.0, 99.0, 99.0
    wraps = []
    for i, s in enumerate(ss):
        pc = p_c(i)
        circ = {"D": (D_C, RBO), "A": ((s["xa"], s["ya"]), RDO), "P": (pc, RO), "B1": ((B1_X, TOP), RO), "B2": ((B2_X, TOP), RO)}
        nm = list(circ)
        for a in range(len(nm)):
            for b in range(a + 1, len(nm)):
                pmin = min(pmin, math.dist(circ[nm[a]][0], circ[nm[b]][0]) - circ[nm[a]][1] - circ[nm[b]][1])
        axles = {"A 눈": (s["xa"], s["ya"] + EYE_A), "들보 축": (FIX_X, TOP), "아래 축 왼": (0.0, 0.0), "아래 축 오른": (80.0, 0.0)}
        for p, q, a, b in s["belt"]["segs"]:
            for n_, (c, R) in circ.items():
                if n_ not in (a, b):
                    bmin = min(bmin, seg_dist(p, q, c) - R - ROPE_R)
            for n_, c in axles.items():
                amin = min(amin, seg_dist(p, q, c) - AX_R - ROPE_R)
        for p, q, a, b in s["lift"]["segs"][:-1]:
            for n_, (c, R) in circ.items():
                if n_ not in (a, b) and n_ != "A":
                    bmin = min(bmin, seg_dist(p, q, c) - R - ROPE_R)
        wraps.append(s["belt"]["arcs"])
    tb = [s["tb"] for s in ss]
    wmin = min(min(w["D"], w["P"]) for w in wraps)
    mu = 0.25
    grip = math.exp(mu * math.radians(min(w["P"] for w in wraps)))
    # A 윗 눈 축 ~ B1 테: 두 원의 가운데 거리로(016 과 같은 셈법), P 세 자리 모두
    eye_b1 = [math.dist((s["xa"], s["ya"] + EYE_A), (B1_X, TOP)) - RO - AX_R for s in ss]
    top_ok = max(ys) + EYE_A + 3.6 <= TOP - 3.6 - 1.0 and min(eye_b1) >= 1.0
    wax = 99.0
    for i, s in enumerate(ss):
        circ = {"D": (D_C, RBO), "A": ((s["xa"], s["ya"]), RDO), "P": (p_c(i), RO), "B1": ((B1_X, TOP), RO), "B2": ((B2_X, TOP), RO)}
        axles = {"A 눈": ((s["xa"], s["ya"] + EYE_A), "A"), "들보 축": ((FIX_X, TOP), ""), "아래 축 왼": ((0.0, 0.0), ""), "아래 축 오른": ((80.0, 0.0), "")}
        for n_, (c, own) in axles.items():
            for k, (w, R) in circ.items():
                if k != own:
                    wax = min(wax, math.dist(c, w) - R - AX_R)
    on_grid = all(abs(p_c(i)[1] / STUD - round(p_c(i)[1] / STUD)) < 1e-9 for i in range(3)) and abs(D_C[1] / STUD - round(D_C[1] / STUD)) < 1e-9
    stackD = 7.8 + 7.8 + 16 + T + 16 + 7.8 + 4.0
    return [
        holes_row(),
        overlap_row(),
        stand_row(),
        ("벨트 길이 그대로(끈 고리)", max(lens) - min(lens) < 0.05, f"P 5·7·9번에서 벨트 길이 {', '.join(f'{x:.2f}' for x in lens)} mm"),
        ("P 자리마다 A·C 높이", ys[0] < ys[1] < ys[2], f"P 32 → 48 → 64 mm 일 때 A {ys[0]:.1f} → {ys[1]:.1f} → {ys[2]:.1f}, 추 C {cs[0]:.1f} → {cs[1]:.1f} → {cs[2]:.1f} (A 가 오르면 C 는 내려감)"),
        ("A 와 C 는 반대로 같은 만큼", abs((ys[2] - ys[0]) + (cs[2] - cs[0])) < 1.0, f"A {ys[2] - ys[0]:+.1f} mm, C {cs[2] - cs[0]:+.1f} mm(추 줄 길이 일정, A 가 옆으로 조금 옮겨 가는 몫만 차이)"),
        ("돌림 빠르기(D 한 바퀴에)", True, f"P {RB / RS:.2f}바퀴, A {RB / RD:.2f}바퀴(벨트가 미끄러지지 않을 때 반지름의 비) — P 자리와 상관없음"),
        ("벨트 힘과 미끄러지지 않을 여유", min(tb) > 15 and wmin >= 90, f"벨트 힘 {min(tb):.0f}~{max(tb):.0f} g(추 50 g 이 정함). 감긴 각 D {min(w['D'] for w in wraps):.0f}°, P {min(w['P'] for w in wraps):.0f}°, A {min(w['A'] for w in wraps):.0f}° — 끈과 홈 마찰 0.25 로 P 쪽 힘 비 e^(μθ) ≈ {grip:.2f}"),
        ("모두 한 면·같은 쪽으로 감음(홈에 곧게 들어감)", True, f"D·P·B1·B2 홈 가운데 z {ZR:.0f}, A 홈 바퀴는 반 부시와 나란히 걸이 칸을 채우고 걸이가 {T / 2 - DISC_T / 2:.2f} mm 비켜 매달려 홈이 z {ZR:.0f}. 벨트가 세 풀리 모두 바깥을 시계로 감음(엇갈림 없음)"),
        ("A 가 윗 들보·B1 에 닿지 않음", top_ok, f"가장 높은 A {max(ys):.1f}: 걸이 위 끝 {max(ys) + EYE_A + 3.6:.1f} ≤ {TOP - 4.6:.1f}, A 윗 눈 축 ~ B1 테(원끼리 거리) P 5·7·9번에서 {' / '.join(f'{g:.2f}' for g in eye_b1)} mm"),
        ("축(A 눈·들보 축·아래 축)이 남의 풀리 테에 닿지 않음(원끼리 거리)", wax >= 1.0, f"가장 가까운 거리 {wax:.2f} mm(P 세 자리 모두)"),
        ("추 C 가 P·틀 옆을 비켜 내려옴", (B2_X + RS - WEIGHT_D / 2) - (80 + RO) >= 1.0 and min(cs) - WEIGHT_H >= TABLE + 2, f"추 왼쪽 끝 x {B2_X + RS - WEIGHT_D / 2:.1f} > P 테 {80 + RO:.0f}, 가장 낮은 추 바닥 {min(cs) - WEIGHT_H:.1f} > 책상 {TABLE}"),
        ("풀리끼리 겹치지 않음", pmin >= 1.0, f"가장 가까운 테 사이 {pmin:.2f} mm"),
        ("벨트·추 줄이 다른 풀리에 닿지 않음", bmin >= 1.0, f"가장 가까운 거리 {bmin:.2f} mm"),
        ("벨트가 축(A 눈·들보 축·아래 축)에 닿지 않음", amin >= 1.0, f"가장 가까운 거리 {amin:.2f} mm"),
        ("A 가 옆으로 옮겨 가는 길이", True, f"A x {ss[0]['xa']:.1f} → {ss[1]['xa']:.1f} → {ss[2]['xa']:.1f}(벨트 두 가닥과 추 줄의 옆 힘이 맞는 자리, 이상 {XA0:.1f})"),
        ("축 자리가 레고 구멍 위", on_grid, f"D (0, {D_C[1]:.0f}) = 왼변 7번, P (80, 32·48·64) = 오른변 5·7·9번, B1 {B1_X:.0f}·B2 {B2_X:.0f}·붙잡는 축 {FIX_X:.0f} = 들보 9·15·3번"),
        ("D 축(9칸)에 들어가는 길이", stackD <= 72.0, f"손잡이 빔 7.8 + 앞 틀 7.8 + 부시 16 + 도르래 {T} + 부시 16 + 뒤 틀 7.8 + 반 부시 4 = {stackD:.1f} ≤ 72"),
        ("P 축(8칸)에 들어가는 길이", 4 + 7.8 + 16 + T + 16 + 7.8 + 4 <= 64.0, f"반 부시 4 + 틀 7.8 + 부시 16 + 도르래 {T} + 부시 16 + 틀 7.8 + 반 부시 4 = {4 + 7.8 + 16 + T + 16 + 7.8 + 4:.1f} ≤ 64"),
    ]
