# 022 도르래 배열 (22) — 움직도르래 셋(m1·m2·m3)을 줄 셋으로 이어 단마다 힘이 2배씩 → 2 × 2 × 2 = 8배.
# 줄마다 한 끝은 윗 들보 걸이에 묶고 움직도르래 밑을 돌아 다른 끝을 바로 위 움직도르래의 아랫 눈에 맨다. 맨 위 줄은 고정 도르래 F 를 넘어 손으로.
# 손 힘 T → 줄 2 는 2T → 줄 3 은 4T → m3(추)는 8T. 추가 u 오르면 m2 는 2u, m1 은 4u, 끝은 8u 움직인다.
# 019(26배, 3ⁿ−1)·020(7배, 2ⁿ−1)과 견주기: 022 는 줄 끝이 모두 들보(고정점)에 매여 책의 「2를 거듭 곱함」 그대로 8배.
# 설계표: docs/mm507-sheets/022.md (움직도르래 x 가 반지름씩 왼쪽으로 밀림, 줄 k 의 오른쪽 가닥이 위 도르래의 아랫 눈)
# 새 출력 부품 없음: 901 작은 도르래 4개. 높이가 모자라 11×15 틀을 두 층으로 쌓은 높은 받침(윗 들보 232)을 쓴다.
import math
from functools import lru_cache

import numpy as np

import common as CM
from draw import *  # noqa: F401,F403

NO = 22
NAME = "도르래 배열 (22)"
TALL = True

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
    if TALL:   # 아래 틀 윗변(112)과 위 틀 아랫변(120)을 잇는 세로 7칸 빔(틀 바깥 면, 왼변·오른변, z 96~144)
        for x in (0, 80):
            g, _ = beam(7, x, 12 * STUD, 90)
            f.lego(g, "beam7", 0.55, 0.8)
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
F_X = beam_x(11)                      # 64 = 위 틀 윗변 9번(8칸 축)
H_X = [beam_x(9), beam_x(8), beam_x(7)]   # 줄 1·2·3 걸이 48·40·32(들보 9·8·7번)
DOWN = 2 * STUD                       # 도르래 가운데 ~ 아랫 눈(추) 16 (3칸 빔 1·3번)
GAP_V = 26.0                          # 움직도르래 사이 처음 높이 차


def ropes(ys, xs):
    """ys, xs: m1·m2·m3 의 (y, x). 줄 1(걸이 → m1 → F → 끝), 줄 2(걸이 → m2 → m1 눈), 줄 3(걸이 → m3 → m2 눈)"""
    (y1, y2, y3), (x1, x2, x3) = ys, xs
    r1 = rope([(H_X[0], TOP, 0, 1, "걸이1"), (x1, y1, RS, 1, "m1"), (F_X, TOP, RS, -1, "F"), (F_X + RS, -500.0, 0, 1, "끝")])
    r2 = rope([(H_X[1], TOP, 0, 1, "걸이2"), (x2, y2, RS, 1, "m2"), (x1, y1 - DOWN, 0, 1, "m1 눈")])
    r3 = rope([(H_X[2], TOP, 0, 1, "걸이3"), (x3, y3, RS, 1, "m3"), (x2, y2 - DOWN, 0, 1, "m2 눈")])
    return r1, r2, r3


def unit(a, b):
    d = math.dist(a, b)
    return (b[0] - a[0]) / d


def balance_x(ys, xs):
    """움직도르래마다 옆 힘이 0 이 되게 x 를 고친다(줄 힘 T : 2T : 4T, 추는 곧게 아래)"""
    xs = list(xs)
    ten = [1.0, 2.0, 4.0]
    for _ in range(6):
        for k in range(3):
            def fx(x, k=k):
                tx = list(xs)
                tx[k] = x
                rs = ropes(ys, tx)
                sg = rs[k]["segs"]
                f = ten[k] * (unit(sg[0][1], sg[0][0]) + unit(sg[1][0], sg[1][1]))   # 걸이 가닥 + 위로 가는 가닥
                if k < 2:   # 아랫 눈에 걸린 아래 줄(눈 → 아래 도르래 접점)
                    s2 = rs[k + 1]["segs"][1]
                    f += ten[k + 1] * unit(s2[1], s2[0])
                return f
            xs[k] = bisect(fx, xs[k] - 6, xs[k] + 6)
    return tuple(xs)


X_IDEAL = (F_X - 2 * RS, F_X - 3 * RS, F_X - 4 * RS)
Y30 = TABLE + 2.0 + DOWN + WEIGHT_H + 0.5
Y0 = (Y30 + 2 * GAP_V, Y30 + GAP_V, Y30)
XS0 = balance_x(Y0, X_IDEAL)
L2, L3 = [r["L"] for r in ropes(Y0, XS0)[1:]]
R10 = ropes(Y0, XS0)[0]
HAND0 = Y0[0] + 30.0
TOTAL = R10["L"] - math.dist(*R10["segs"][-1][:2]) + (R10["segs"][-1][0][1] - HAND0)


@lru_cache(None)
def state(y3):
    """m3 높이 → ((y1, y2, y3), (x1, x2, x3), 줄 셋, 끝 높이). 줄 2·3 길이가 그대로이게 m2·m1 을 푼다"""
    xs = XS0
    for _ in range(3):
        y2 = bisect(lambda y: ropes((y + 60, y, y3), xs)[2]["L"] - L3, y3 + 5, TOP)
        y1 = bisect(lambda y: ropes((y, y2, y3), xs)[1]["L"] - L2, y2 + 5, TOP + 30)
        xs = balance_x((y1, y2, y3), xs)
    rs = ropes((y1, y2, y3), xs)
    return (y1, y2, y3), xs, rs, hand_y(rs[0], F_X + RS, TOTAL)


def clear_ok(y3, margin=1.0):
    (y1, y2, y3), (x1, x2, x3), rs, hy = state(y3)
    if math.dist((x1, y1), (F_X, TOP)) - 2 * RO < margin:
        return False
    for hx in H_X:
        if math.dist((x1, y1), (hx, TOP)) - RO - AX_R < margin:
            return False
    if max(slant(sg) for r in rs for sg in r["segs"] if sg[3] != "끝") > SLANT_MAX:
        return False
    return y1 + 3.6 <= TOP - 3.6 - margin


SLANT_MAX = 6.0


@lru_cache(None)
def y3_max():
    lo, hi = Y30, Y30 + 60
    for _ in range(50):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if clear_ok(m) else (lo, m)
    return lo


def samples(n=24):
    y1 = y3_max()
    return [Y30 + (y1 - Y30) * i / n for i in range(n + 1)]


PARTS = []   # 새로 뽑는 부품 없음 — 공용 901 작은 도르래 4개

LEGO_STAND = [("frame11x15", 4, "받침(두 층으로 세움)"), ("beam7", 4, "아래·위 틀 잇기(세로)"), ("pin", 16, "틀 잇는 7칸 빔"), ("beam15", 2, "윗 들보(앞·뒤)"),
              ("axle9", 2, "두 틀 아래 잇기")]
GUIDE = dict(
    principle="움직도르래 m3 에 추를 달고, m3 를 받친 줄의 한 끝은 들보에, 다른 끝은 m2 의 아랫 눈에 매요. m2·m1 도 같은 방식이라 단마다 줄 힘이 2배가 돼요. "
              "손 힘이 T 면 줄 2 는 2T, 줄 3 은 4T, m3 를 드는 힘은 8T — 2 × 2 × 2 = 8배예요. 대신 추가 1 cm 오를 때 m2 는 2 cm, m1 은 4 cm, 끝은 8 cm 움직여요.",
    lego=LEGO_STAND + [("axle8", 2, "F 축·걸이3 축"), ("bush", 8, "들보 띄우개 4 + 아래 축 바깥 4"), ("half_bush", 4, "8칸 축 양 끝"),
                       ("axle3", 8, "걸이1·2 + m1·m2·m3 도르래·눈"), ("beam3_yellow", 6, "m1·m2·m3 걸이(앞·뒤)")],
    buy=[("끈(지름 약 1 mm)", "1 m(줄 1 50 + 줄 2 30 + 줄 3 20)"), ("50 g 고리 추", "1개")],
    steps=[
        "높은 받침: 11×15 틀(하늘색) 두 개를 위아래로 세워(아래 틀 윗변 위에 위 틀 아랫변) 바깥 면 왼변·오른변에 7칸 빔(하늘색)을 세로로 대고 핀(검정) 4개씩으로 이어요(아래 틀 13·15번, 위 틀 1·3번 — 앞뒤로 뚫린 홀수 번 구멍). 같은 것을 하나 더 만들어 40 mm 떨어지게 마주 세우고 아랫변 1번·11번을 9칸 축(연회색)으로 이어요(바깥에 부시).",
        "윗 들보: 15칸 빔(검정) 두 개를 두 위 틀 사이 윗변 높이에 넣어요(빔 3번 = 틀 윗변 1번). 빔 11번(위 틀 윗변 9번, F, 가운데 901 작은 도르래)과 빔 7번(윗변 5번, 걸이3)에 8칸 축을 반 부시 → 틀 → 부시 → 빔 → (도르래) → 빔 → 부시 → 틀 → 반 부시로 꽂고, 빔 9번(걸이1)·8번(걸이2)에는 3칸 축(노랑)을 빔 두 개에만 꽂아요.",
        "m1·m2·m3: 3칸 빔(노랑) 두 개 사이 1번 구멍에 3칸 축으로 901 작은 도르래, 3번 구멍에 3칸 축(아랫 눈 / m3 는 추 거는 곳).",
        "줄 3(20 cm): 걸이3 에 묶고 m3 밑을 왼쪽에서 오른쪽으로 돌아 m2 아랫 눈에 묶어요. 줄 2(30 cm): 걸이2 → m2 밑 → m1 아랫 눈. 줄 1(50 cm): 걸이1 → m1 밑 → F 위를 왼쪽에서 넘어 오른쪽으로 내려요.",
        "m3 에 50 g 추를 걸고 세 움직도르래가 26 mm 쯤씩 떨어지게 줄 길이를 맞춘 뒤, 끝을 천천히 당기며 m1·m2·m3 가 오르는 빠르기를 견줘 봐요.",
    ],
    ask=["추가 1 cm 오를 때 m2, m1, 끝은 각각 몇 cm 움직일까요?",
         "움직도르래를 하나 더(m4) 달면 몇 배가 될까요? 019(26배)·020(7배)과 무엇이 다를까요?"],
    note="새로 뽑는 부품은 없어요. 공용 901 작은 도르래 4개를 뽑아 써요(눕혀서 지지대 없이).",
    common=["901"],
    simplify=["판화의 천장 들보 대신 두 층으로 쌓은 받침 위의 「윗 들보」(15칸 빔 두 개)에 F 와 걸이 셋을 달았어요. 틀 한 층(112 mm)으로는 움직도르래 셋이 오르내릴 자리가 없어요.",
              "걸이가 레고 구멍(8 mm 간격) 자리라 판화(반지름 간격 6.8 mm)와 조금 달라요. 움직도르래는 옆 힘이 맞는 자리에 저절로 멈추고 가닥이 몇 도 기울어요(아래 검사 숫자).",
              "판화의 넓은 추 통 대신 m3 아래 3번 구멍 축에 50 g 고리 추를 걸어요."],
)


# ═════════════ 3D 자리(단계 그림·겹침 검사) ═════════════
# 틀 좌표 mm: x 오른쪽(그림의 x), y 뒤(앞 틀 4~12, 뒤 틀 52~60, 줄·도르래 가운데 면 32), z 위(그림의 y, 아래 틀 아랫변 구멍 0).
# 세운 11×15 틀은 홀수 번 구멍만 앞뒤로(틀 면에 수직) 뚫려 있고 짝수 번은 옆 구멍이다(holes.py).
import holes as H
import solids as S

Y_MID = 32.0
Y_FR = {"앞": 8.0, "뒤": 56.0}                                  # 앞·뒤 틀 두께 가운데
FRAMES3 = {(s, lv): H.Frame("frame11x15", at=(0.0, y, 120.0 * lv), i="+x", j="+z") for s, y in Y_FR.items() for lv in (0, 1)}
JOIN_X = (0.0, 80.0)                                            # 7칸 빔을 대는 왼변·오른변
JOIN_Z = (96.0, 112.0, 120.0, 136.0)                            # 핀: 아래 틀 13·15번, 위 틀 1·3번(모두 앞뒤로 뚫린 구멍)
JOIN_Y = {"앞": 0.0, "뒤": 64.0}                                 # 틀 바깥 면에 댄 7칸 빔 두께 가운데
PIN_Y = {"앞": 4.0, "뒤": 60.0}                                  # 2칸 핀 가운데(반은 빔, 반은 틀)
BEAM_Y = (24.0, 40.0)                                           # 윗 들보·걸이 빔 두 장(앞·뒤) 두께 가운데
TOP_AXLES = [(F_X, "F"), (H_X[2], "걸이3")]                      # 위 틀 윗변을 지나는 8칸 축


def top_no(x):
    """윗변 구멍 번호(x 0 = 1번)"""
    return int(round(x / STUD)) + 1


def inserts3():
    """틀마다 꽂는 것: {(앞/뒤, 층): [(이름, 자리, 방향)]}"""
    out = {}
    for s in Y_FR:
        out[(s, 0)] = [(f"{s} 아래 9칸 축 {n}번", ("아랫변", n), "y") for n in (1, 11)] + \
            [(f"{s} 틀 잇는 핀 x{x:.0f} z{z:.0f}", (x, PIN_Y[s], z), "y") for x in JOIN_X for z in JOIN_Z if z < 116]
        out[(s, 1)] = [(f"{s} 틀 잇는 핀 x{x:.0f} z{z:.0f}", (x, PIN_Y[s], z), "y") for x in JOIN_X for z in JOIN_Z if z > 116] + \
            [(f"{s} 윗변 {top_no(x)}번 8칸 축({nm})", ("윗변", top_no(x)), "y") for x, nm in TOP_AXLES]
    return out


def holes_row():
    bad, n = [], 0
    for k, lst in inserts3().items():
        bad += FRAMES3[k].check(lst)
        n += len(lst)
    return ("세운 틀 앞뒤로 꽂는 축·핀은 앞뒤로 뚫린 구멍에만(holes.py)", not bad, "; ".join(bad) if bad else f"틀 넷에 {n}곳 모두 앞뒤로 뚫린 구멍")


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


def stand_solids():
    out = [(f"{s} {'위' if lv else '아래'} 틀", S.frame(F)) for (s, lv), F in FRAMES3.items()]
    for s in Y_FR:
        for x in JOIN_X:
            out.append((f"{s} 7칸 빔 x{x:.0f}", beam3d((x, JOIN_Y[s], 96.0), (x, JOIN_Y[s], 144.0))))
            out += [(f"{s} 핀 x{x:.0f} z{z:.0f}", S.cylinder((x, PIN_Y[s] - 7.8, z), (x, PIN_Y[s] + 7.8, z), 2.4)) for z in JOIN_Z]
    for x in (0.0, 80.0):
        out.append((f"아래 9칸 축 x{x:.0f}", S.axle(*yspan(x, 0.0, -4.0, 68.0))))
        out += [(f"아래 부시 x{x:.0f} y{y:.0f}", S.tube(*yspan(x, 0.0, y - 3.9, y + 3.9), 3.6)) for y in (0.0, 64.0)]
    for y in BEAM_Y:
        out.append((f"윗 들보 y{y:.0f}", beam3d((BEAM_X0, y, TOP), (BEAM_X0 + 14 * STUD, y, TOP))))
    for x, nm in TOP_AXLES:
        out.append((f"8칸 축({nm})", S.axle(*yspan(x, TOP, 0.0, 64.0))))
        out += [(f"반 부시({nm}) y{y:.0f}", S.tube(*yspan(x, TOP, y - 1.9, y + 1.9), 3.6)) for y in (2.0, 62.0)]
        out += [(f"부시({nm}) y{y:.0f}", S.tube(*yspan(x, TOP, y - 3.9, y + 3.9), 3.6)) for y in (16.0, 48.0)]
    return out


def moving_solids(y3):
    """윗 들보 도르래 F·걸이 3칸 축과 움직도르래 셋(m3 높이 y3 자세)"""
    ys, xs, rs, hy = state(y3)
    out = [("F 도르래", pulley3d("small", F_X, TOP))]
    out += [(f"걸이{k + 1} 3칸 축", S.axle(*yspan(H_X[k], TOP, 20.0, 44.0))) for k in (0, 1)]
    for k in range(3):
        x, y = xs[k], ys[k]
        out.append((f"m{k + 1} 도르래", pulley3d("small", x, y)))
        out += [(f"m{k + 1} 3칸 빔 y{b:.0f}", beam3d((x, b, y), (x, b, y - DOWN))) for b in BEAM_Y]
        out += [(f"m{k + 1} 축", S.axle(*yspan(x, y, 20.0, 44.0))), (f"m{k + 1} 눈 축", S.axle(*yspan(x, y - DOWN, 20.0, 44.0)))]
    return out


ALLOWED = {("8칸 축(F)", "F 도르래")} | {(f"m{k} 축", f"m{k} 도르래") for k in (1, 2, 3)}


def overlap_row():
    """처음·끝 자세에서 모든 부품 짝의 겹친 부피(테두리 상자가 닿는 짝만 잼)"""
    bad, worst, n = [], 0.0, 0
    for tag, y3 in (("처음", Y30), ("끝", y3_max())):
        ps = stand_solids() + moving_solids(y3)
        bb = [(nm, m, m.bounding_box()) for nm, m in ps]
        for i in range(len(bb)):
            for j in range(i + 1, len(bb)):
                a, b = bb[i], bb[j]
                if (a[0], b[0]) in ALLOWED or (b[0], a[0]) in ALLOWED:
                    continue
                if any(a[2][k] >= b[2][k + 3] - 0.05 or b[2][k] >= a[2][k + 3] - 0.05 for k in range(3)):
                    continue
                v, hit = S.overlap(a[1], b[1])
                n += 1
                worst = max(worst, v)
                if hit:
                    bad.append(f"{a[0]}↔{b[0]}({tag}) {v:.1f}")
    return ("레고·도르래끼리 겹치지 않음(처음·끝 자세, 틀은 실제 방향 구멍만)", not bad,
            "; ".join(bad[:6]) if bad else f"닿을 수 있는 짝 {n}번 재어 겹친 부피 최대 {worst:.2f} mm³")


# ═════════════ 그림 ═════════════
def _scene(f, y3, title, tags=True):
    ys, xs, rs, hy = state(y3)
    draw_stand(f, n_top=False)
    g, pts = beam(15, BEAM_X0, TOP, 0)
    hole_numbers(f, pts, dy=-7.5, every=2)
    draw_pulley(f, F_X, TOP, "s")
    f.axle(F_X, TOP, 0, key="axle8")
    for k, hx in enumerate(H_X):
        f.lego(Point(hx, TOP).buffer(3.0, 32), "axle8" if k == 2 else "axle3", 1.0, 0.8)
    for k in range(3):
        draw_stirrup(f, xs[k], ys[k], 3, "beam3_yellow", [(3, "axle3")], 0.75)
        draw_pulley(f, xs[k], ys[k], "s", 0.95, "hp2")
        f.axle(xs[k], ys[k], 0, key="axle3")
    for r in rs[1:]:
        draw_rope(f, r)
    vis = max(hy, 6.0)
    draw_rope(f, rs[0], end_y=vis)
    draw_weight(f, xs[2], ys[2] - DOWN)
    f.line(F_X + RS + 5, vis + 16, F_X + RS + 5, vis + 3, "arr", False, True)
    if tags:
        f.label(F_X + 5, TOP + 5, F_X + 14, TOP + 18, "F", "start")
        for k in range(3):
            f.label(xs[k] + RO, ys[k], xs[k] + 30, ys[k] + 4, f"m{k + 1}", "start")
        f.label(F_X + RS, vis, F_X + 14, vis + 26, "끝" if hy >= 6 else "끝(앞으로 당겨 뺌)", "start")
    X, _ = f.xy(40, 0)
    f.text(X, f.oy + f.s * 13, title, "t", px=True)
    return ys, hy


def draw():
    out = []
    ys0, xs0, rs0, hy0 = state(Y30)
    y3m = y3_max()
    ys1, xs1, rs1, hy1 = state(y3m)
    rows = {r[0]: r for r in check()}
    f = Fig(900, 620)
    f.text(20, 32, "022 도르래 배열 (22) — 움직도르래 셋, 줄 셋: 2 × 2 × 2 = 8배(공용 901 작은 것 4개)", "h", "start", px=True)
    f.at(120, 592, 2.0)
    draw_pulley(f, F_X, TOP, "s")
    f.line(H_X[2] - 12, TOP + 9, F_X + 14, TOP + 9, "dim")
    for k in range(3):
        draw_stirrup(f, xs0[k], ys0[k], 3, "beam3_yellow", [], 0.3)
        draw_pulley(f, xs0[k], ys0[k], "s", 1, "hp2")
    for r in rs0[1:]:
        draw_rope(f, r, 2.0)
    draw_rope(f, rs0[0], 2.0, end_y=hy0)
    draw_weight(f, xs0[2], ys0[2] - DOWN, "추 W")
    lab = [("T", rs0[0], 0), ("T", rs0[0], 1), ("2T", rs0[1], 0), ("2T", rs0[1], 1), ("4T", rs0[2], 0), ("4T", rs0[2], 1)]
    for s_, r, i in lab:
        p, q = r["segs"][i][:2]
        f.text((p[0] + q[0]) / 2 + (-2 if i == 0 else 2), (p[1] + q[1]) / 2, s_, "s", "end" if i == 0 else "start")
    for k in range(3):
        f.label(xs0[k] + RO, ys0[k], xs0[k] + 34, ys0[k] + 4, f"m{k + 1}", "start")
    f.label(F_X + 5, TOP + 5, F_X + 16, TOP + 16, "F 고정", "start")
    para(f, 450, 80, [
        "m1 은 줄 1 의 두 가닥(T + T)에 들려 아랫 눈으로 줄 2 를 2T 로 당겨요. m2 는 줄 2 두 가닥(2T + 2T)에 들려 줄 3 을 4T 로, m3 는 줄 3 두 가닥(4T + 4T)에 들려 추를 8T 로 들어요.",
        "그래서 손 힘 = 추 ÷ 8. 거꾸로 움직임은 추가 1 오를 때 m2 는 2, m1 은 4, 끝은 8 — 위로 갈수록 두 배씩 빨라요.",
        "019 는 줄 끝을 자기 블록 아랫 눈과 짐 도르래에 걸어 26배(3³ − 1), 020 은 줄 셋 모두 추 막대에 매어 7배(2³ − 1), 022 는 줄 끝이 모두 들보(고정점)라 8배(2³)예요.",
        "계산: " + rows["실제 자리로 잰 이동 비(끝 ÷ 추)"][2] + ".",
        "단마다 움직인 길이: " + rows["단마다 움직이는 길이(m3 : m2 : m1)"][2] + ".",
        "손 힘: " + rows["손 힘(50 g 추)"][2] + ".",
    ], 410)
    out.append(f.save("022-parts.svg", "022 도르래 배열 (22) 원리 그림"))

    f = Fig(900, 1080)
    f.text(20, 32, "022 조립 — 앞에서 본 모습(틀은 뒤라 흐리게). 왼쪽: 처음, 오른쪽: 끝까지 당겼을 때", "h", "start", px=True)
    f.at(130, 590, 2.2)
    _scene(f, Y30, "처음: 추가 책상 바로 위")
    for x, s_ in ((F_X, "11번"), (H_X[0], "9"), (H_X[1], "8"), (H_X[2], "7번")):
        hole_tag(f, x, TOP, s_, dy=7.5)
    f.at(560, 590, 2.2)
    _scene(f, y3m, "끝: m1 이 F 가까이(가닥 6° 까지)")
    y = para(f, 20, 640, [
        "윗 들보 숫자는 15칸 빔 구멍 번호(들보 3번 = 위 틀 윗변 1번)예요. 11번 F(도르래, 8칸 축), 9번 걸이1·8번 걸이2(3칸 축), 7번 걸이3(8칸 축).",
        f"m3 는 {ys0[2]:.1f} → {ys1[2]:.1f} mm({ys1[2] - ys0[2]:.1f} mm), m2 는 {ys1[1] - ys0[1]:.1f} mm, m1 은 {ys1[0] - ys0[0]:.1f} mm 올라요. 끝은 {hy0 - hy1:.0f} mm(= {(hy0 - hy1) / (ys1[2] - ys0[2]):.2f}배).",
        "아래 틀과 위 틀은 바깥 면 왼변·오른변에 세운 7칸 빔으로 이어요(아래 틀 13·15번 구멍, 위 틀 1·3번 구멍에 핀 — 짝수 번은 옆으로 뚫린 구멍이라 쓰지 않아요).",
    ], 560)
    draw_side(f, 650, 670, 2.6, "윗 들보 축(옆에서, 왼쪽이 앞)")
    f.table(20, max(y, 730) + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "901 작은 도르래", "4개", CM.pulley_plan("small")), ("buy", "끈", "1 m"), ("buy", "50 g 고리 추", "1개")])
    out.append(f.save("022-assembly.svg", "022 도르래 배열 (22) 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
@lru_cache(None)
def check():
    ys_ = samples()
    y3m = y3_max()
    ys0, xs0, rs0, hy0 = state(Y30)
    ys1, xs1, rs1, hy1 = state(y3m)
    du = ys1[2] - ys0[2]
    ma = (hy0 - hy1) / du
    e = 0.05
    ma0 = (state(Y30)[3] - state(Y30 + e)[3]) / e
    r2 = (ys1[1] - ys0[1]) / du
    r1 = (ys1[0] - ys0[0]) / du
    pmin, rmin, amin, cmin = 99.0, 99.0, 99.0, 99.0
    sl = 0.0
    for y3 in ys_:
        ys, xs, rs, hy = state(y3)
        cs = {"F": (F_X, TOP), "m1": (xs[0], ys[0]), "m2": (xs[1], ys[1]), "m3": (xs[2], ys[2])}
        nm = list(cs)
        for i in range(4):
            for j in range(i + 1, 4):
                pmin = min(pmin, math.dist(cs[nm[i]], cs[nm[j]]) - 2 * RO)
        axles = {"걸이1": (H_X[0], TOP), "걸이2": (H_X[1], TOP), "걸이3": (H_X[2], TOP),
                 "m1 눈": (xs[0], ys[0] - DOWN), "m2 눈": (xs[1], ys[1] - DOWN), "m3 추": (xs[2], ys[2] - DOWN)}
        for r in rs:
            for p, q, a, b in r["segs"]:
                qq = (q[0], max(q[1], hy)) if b == "끝" else q
                for n_, c in cs.items():
                    if n_ not in (a, b):
                        rmin = min(rmin, seg_dist(p, qq, c) - RO - ROPE_R)
                for n_, c in axles.items():
                    if n_ not in (a, b):
                        amin = min(amin, seg_dist(p, qq, c) - AX_R - ROPE_R)
                if b != "끝":
                    sl = max(sl, slant((p, q)))
        # 위아래 걸이 빔끼리(같은 층, x 가 겹치면 높이로 띄움)
        for k in range(2):
            if abs(xs[k] - xs[k + 1]) < 7.2:
                cmin = min(cmin, (ys[k] - DOWN - 3.6) - (ys[k + 1] + 3.6))
            d = math.dist((xs[k], ys[k] - DOWN), (xs[k + 1], ys[k + 1])) - RO - AX_R
            cmin = min(cmin, d)
    w = 2 * MASS["beam3"] + 2 * MASS["axle3"] + MASS["s"]
    force = (50 + w + 2 * w + 4 * w) / 8
    lens = [r["L"] for r in rs0[1:]]
    l1 = rs0[0]["L"] - math.dist(*rs0[0]["segs"][-1][:2]) + (rs0[0]["segs"][-1][0][1] - hy0)
    stack = sum(w_ for _, w_ in STACK)
    on_grid = all(abs((x - BEAM_X0) / STUD - round((x - BEAM_X0) / STUD)) < 1e-9 for x in [F_X] + H_X) and all(0 <= x <= 80 and abs(x / STUD - round(x / STUD)) < 1e-9 for x in (F_X, H_X[2]))
    return [
        holes_row(),
        overlap_row(),
        ("가닥 수와 힘 비(이상)", True, "줄 1 T, 줄 2 2T, 줄 3 4T(움직도르래마다 두 가닥이 아랫 눈의 줄을 2배로) → m3 = 8T, 손 힘 = 추 ÷ 8"),
        ("실제 자리로 잰 이동 비(끝 ÷ 추)", abs(ma - 8) < 0.15 and abs(ma0 - 8) < 0.15, f"처음 근처 {ma0:.3f}, 전체 {ma:.3f}"),
        ("단마다 움직이는 길이(m3 : m2 : m1)", abs(r2 - 2) < 0.08 and abs(r1 - 4) < 0.15, f"1 : {r2:.2f} : {r1:.2f} (이상 1 : 2 : 4)"),
        ("손 힘(50 g 추)", 8 <= force <= 10.5, f"(추 50 + m3 {w:.1f} + 2 × m2 {w:.1f} + 4 × m1 {w:.1f}) ÷ 8 ≈ {force:.1f} g — 위쪽 움직도르래 무게가 더 크게 들어가요(어림, 마찰 빼고)"),
        ("추가 오르내리는 길이", du >= 20, f"m3 {ys0[2]:.1f} → {ys1[2]:.1f} mm({du:.1f} mm), 끝 {hy0 - hy1:.0f} mm. 위는 m1 이 F·걸이 축·윗 들보에서 1 mm, 가장 기운 가닥 {SLANT_MAX:.0f}° 가운데 먼저 오는 것"),
        ("끈 길이", True, f"줄 1 {l1:.0f}, 줄 2 {lens[0]:.0f}, 줄 3 {lens[1]:.0f} mm + 매듭"),
        ("모든 줄·도르래가 한 면(홈에 곧게 들어감)", True, f"도르래 4개 홈 가운데와 걸이·눈 축의 묶는 자리가 모두 z {ZR:.0f}: 가닥이 홈 면에서 벗어난 각 0°"),
        ("가닥 기울기(앞에서 본 모습)", sl <= SLANT_MAX + 0.05, f"가장 기운 가닥 {sl:.1f}°(걸이 8 mm 간격 ↔ 이상 6.8 mm). 움직도르래 x(처음 → 끝): " + ", ".join(f"m{k + 1} {xs0[k]:.1f}→{xs1[k]:.1f}" for k in range(3))),
        ("도르래끼리 겹치지 않음", pmin >= 0.99, f"가장 가까운 테 사이 {pmin:.2f} mm"),
        ("움직도르래 걸이끼리·눈 축과 도르래가 닿지 않음", cmin >= 1.0, f"가장 가까운 거리 {cmin:.2f} mm"),
        ("줄이 다른 도르래에 닿지 않음", rmin >= 1.0, f"가장 가까운 거리 {rmin:.2f} mm"),
        ("줄이 다른 축(걸이·눈·추 축)에 닿지 않음", amin >= 1.0, f"가장 가까운 거리 {amin:.2f} mm"),
        ("축 자리가 레고 구멍 위", on_grid, f"F x {F_X:.0f}(들보 11번 = 위 틀 9번), 걸이 {', '.join(f'{x:.0f}' for x in H_X)}(들보 9·8·7번), 높이 {TOP:.0f}"),
        ("윗 들보 8칸 축에 들어가는 길이", stack <= 64.0, f"{stack:.1f} ≤ 64"),
        ("움직도르래 걸이가 두 틀 사이에 들어감", (GAP - 3 * T) / 2 >= 5, f"걸이 두께 {3 * T:.1f}, 두 틀 사이 {GAP:.0f} → 양쪽 {(GAP - 3 * T) / 2:.1f} mm 틈"),
    ]
