# 020 도르래 배열 (20) — 고정 도르래 F 하나와 움직도르래 M2·M3, 줄 셋이 모두 추 막대에 매인다. 이득 7배(2³ − 1).
# 줄 a: 막대 → F 위 → M2 윗 눈. 줄 b: 막대 → M2 위 → M3 윗 눈. 줄 c: 막대 → M3 위 → 당기는 끝.
# 줄 힘 c = T, b = 2T(M3 를 매닮), a = 4T(M2 를 매닮) → 막대를 드는 힘 4T + 2T + T = 7T. 끝은 7배, M2 는 1배, M3 는 3배로 내려온다.
# 019(26배)·022(8배)와 견주기: 022 는 줄 끝이 들보(고정점)라 2를 거듭 곱하지만, 020 은 줄 끝이 모두 짐 쪽에 매여 1 이 빠진 7배.
# 설계표: docs/mm507-sheets/020.md (줄 셋 모두 추 막대에 맴, 이득 정확히 7)
# 새 출력 부품 없음: 901 큰 도르래 2개(F·M3) + 상자의 홈 바퀴 Ø24 1개(M2) + 상자 부품. 높은 받침(틀 두 층, 윗 들보 232).
# 막대가 기울지 않으려면 막대에 걸린 세 줄 힘(4 : 2 : 1)의 가운데에 추를 걸어야 한다: 4·(+8) + 2·(−8) + 1·(−16) = 0 → 추 구멍 기준 a +8, b −8, c −16.
# 이 자리에 맞추려고 도르래 크기를 F 큰 것, M2 홈 바퀴(Ø24), M3 큰 것으로 골랐다(줄이 1.8 mm 안에서 곧게 섬).
import math
from functools import lru_cache

import common as CM
from draw import *  # noqa: F401,F403

NO = 20
NAME = "도르래 배열 (20)"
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
RB, RBO = PUL["b"]
RD, RDO = 10.0, 12.0                 # 상자 홈 바퀴 Ø24: 끈 가운데 반지름(어림), 바깥 반지름
DISC_T = 3.9                         # 홈 바퀴 두께(반 칸, 어림)
F_X = beam_x(9)                      # 48 = 위 틀 윗변 7번(앞뒤로 뚫린 홀수 번 구멍)
FIX_X = beam_x(3)                    # 0 = 위 틀 윗변 1번(윗 들보를 붙잡는 8칸 축, 도르래 없음)
M2_X = F_X - RB                      # 33.2: F 왼쪽 접선 아래
M3_X = M2_X - RD                     # 23.2: M2 왼쪽 접선 아래
TIE = {"a": 8.0, "b": -8.0, "c": -16.0}   # 추 구멍(막대 3번) 기준 줄 매는 구멍(막대 4·2·1번)
IDEAL = {"a": F_X + RB, "b": M2_X + RD, "c": M3_X + RB}
_e = [TIE[k] - IDEAL[k] for k in "abc"]
H_X = -(max(_e) + min(_e)) / 2       # 추 구멍 x(세 줄이 가장 곧게 서는 자리) ≈ 53
EYE2, EYE3 = 2 * STUD, 3 * STUD      # M2 (3칸 빔 1·3번), M3 (5칸 빔 1·4번)


def tie(k):
    return H_X + TIE[k]


def ropes(yb, y2, y3):
    ra = rope([(tie("a"), yb, 0, 1, "막대 a"), (F_X, TOP, RB, 1, "F"), (M2_X, y2 + EYE2, 0, 1, "M2 눈")])
    rb = rope([(tie("b"), yb, 0, 1, "막대 b"), (M2_X, y2, RD, 1, "M2"), (M3_X, y3 + EYE3, 0, 1, "M3 눈")])
    rc = rope([(tie("c"), yb, 0, 1, "막대 c"), (M3_X, y3, RB, 1, "M3"), (M3_X - RB, -500.0, 0, 1, "끝")])
    return ra, rb, rc


YB0 = math.ceil((TABLE + 2.0 + WEIGHT_H) * 2) / 2
# 눈 축(반지름 2.4)과 위 도르래 테 사이를 두 원의 가운데 거리로 1.5 mm 남긴다(016·017 과 같은 셈법).
# 앞에서는 테의 「눈 바로 위 높이」에서 세로로만 재서 M2 눈 축이 F 테에 0.55 mm 파고들고, M3 눈 축 ~ M2 테가 0.12 mm 였다.
EYE_GAP = 1.5
Y20 = TOP - math.sqrt((RBO + AX_R + EYE_GAP) ** 2 - (F_X - M2_X) ** 2) - EYE2   # M2 눈 축이 F 테에서 1.5 mm
Y30 = Y20 - math.sqrt((RDO + AX_R + EYE_GAP) ** 2 - (M2_X - M3_X) ** 2) - EYE3  # M3 눈 축이 M2 테에서 1.5 mm
LA, LB = [r["L"] for r in ropes(YB0, Y20, Y30)[:2]]
RC0 = ropes(YB0, Y20, Y30)[2]
HAND0 = Y30 - 10.0
TOTAL = RC0["L"] - math.dist(*RC0["segs"][-1][:2]) + (RC0["segs"][-1][0][1] - HAND0)


@lru_cache(None)
def state(yb):
    y2 = bisect(lambda y: ropes(yb, y, Y30)[0]["L"] - LA, yb, TOP)
    y3 = bisect(lambda y: ropes(yb, y2, y)[1]["L"] - LB, yb, y2)
    rs = ropes(yb, y2, y3)
    return (yb, y2, y3), rs, hand_y(rs[2], M3_X - RB, TOTAL)


def gap_bar(yb):
    (yb, y2, y3), rs, hy = state(yb)
    return (y3 - RBO) - (yb + 3.6) - 1.0           # 막대 위 끝 ~ M3 테 아래(1 mm 남김)


@lru_cache(None)
def yb_max():
    return bisect(gap_bar, YB0, YB0 + 60)


def samples(n=24):
    y1 = yb_max()
    return [YB0 + (y1 - YB0) * i / n for i in range(n + 1)]


PARTS = []   # 새로 뽑는 부품 없음 — 공용 901 큰 도르래 2개 + 상자 홈 바퀴 1개

LEGO_STAND = [("frame11x15", 4, "받침(두 층으로 세움)"), ("beam5", 4, "M3 걸이 2 + 추 막대 2"), ("beam7", 4, "아래·위 틀 잇기(세로)"), ("pin", 16, "틀 잇는 7칸 빔"),
              ("beam15", 2, "윗 들보(앞·뒤)"), ("axle9", 2, "두 틀 아래 잇기")]
GUIDE = dict(
    principle="추 막대에 줄 셋이 매여 있어요. 손 힘 T 가 걸린 줄 c 는 M3 를 넘고, M3 를 매단 줄 b 에는 2T, M2 를 매단 줄 a 에는 4T 가 걸려요. "
              "세 줄이 모두 막대를 위로 당기니 4T + 2T + T = 7T — 손 힘은 추의 7분의 1이에요. 줄 끝이 들보가 아니라 짐에 매여서 022(8배)보다 1 이 모자란 7배가 돼요.",
    lego=LEGO_STAND + [("axle8", 2, "F 축·들보 붙잡는 축"), ("bush", 8, "들보 띄우개 4 + 아래 축 바깥 4"), ("half_bush", 5, "8칸 축 양 끝 4 + M2 홈 바퀴 옆 1"),
                       ("beam3_yellow", 2, "M2 걸이(앞·뒤)"), ("axle3", 8, "M2 2·M3 2·막대 4"), ("disc6", 1, "M2 도르래")],
    buy=[("끈(지름 약 1 mm)", "90 cm(줄 a 30 + 줄 b 25 + 줄 c 35)"), ("50 g 고리 추", "1개")],
    steps=[
        "높은 받침은 022 와 같아요: 11×15 틀(하늘색)을 두 층으로 세워 바깥 면 왼변·오른변에 7칸 빔(하늘색)과 핀(검정) 4개씩으로 잇고(아래 틀 13·15번, 위 틀 1·3번 — 앞뒤로 뚫린 홀수 번 구멍), 두 벌을 40 mm 떨어지게 마주 세워 아랫변 1번·11번을 9칸 축으로 이어요.",
        "윗 들보: 15칸 빔(검정) 두 개를 위 틀 사이 윗변 높이에 넣고(빔 3번 = 틀 윗변 1번), 빔 9번(틀 7번)에는 8칸 축으로 901 큰 도르래 F, 빔 3번(틀 1번)에는 도르래 없이 8칸 축(들보 붙잡기).",
        "M2: 3칸 빔(노랑) 두 개 사이 3번 구멍에 3칸 축으로 홈 바퀴 Ø24(검정)와 반 부시를 나란히, 1번 구멍에 윗 눈 축. M3: 5칸 빔(자홍) 두 개 사이 4번 구멍에 901 큰 도르래, 1번 구멍에 윗 눈 축.",
        "추 막대: 5칸 빔 두 개를 마주 대고 1·2·3·4번 구멍에 3칸 축. 줄 a(30 cm)를 4번 축에 묶어 F 를 오른쪽에서 넘겨 M2 윗 눈에, 줄 b(25 cm)를 2번 축 → M2 를 오른쪽에서 넘겨 → M3 윗 눈에, 줄 c(35 cm)를 1번 축 → M3 를 오른쪽에서 넘겨 왼쪽으로 내려요.",
        "추를 막대 3번 축에 걸어요(이 자리가 세 줄 힘의 가운데라 막대가 수평). 끝을 천천히 당기며 막대·M2·M3 가 움직이는 길이를 견줘 봐요.",
    ],
    ask=["막대가 1 cm 오를 때 M2 와 M3 는 어느 쪽으로 몇 cm 움직일까요? 끝은요?",
         "추를 막대 4번 축으로 옮기면 막대가 어느 쪽으로 기울까요? 왜 3번이어야 할까요?"],
    note="새로 뽑는 부품은 없어요. 공용 901 큰 도르래 2개를 뽑아 써요. M2 는 상자의 홈 바퀴 Ø24 예요(두께가 반 칸이라 반 부시와 나란히 끼워요).",
    common=["901"],
    simplify=["판화의 들보 갈고리 대신 두 층 받침 위의 「윗 들보」에 F 를 달았어요. 틀 한 층(112 mm)으로는 M3 가 3배로 내려올 자리가 없어요.",
              "판화는 도르래가 아래로 갈수록 작아지지만, 막대가 기울지 않게 추를 세 줄 힘의 가운데(4 : 2 : 1)에 거는 것이 더 중요해서 F·M3 는 큰 도르래, M2 는 홈 바퀴 Ø24 로 골랐어요.",
              "판화의 넓은 추 막대 대신 5칸 빔 두 개를 막대로 쓰고 50 g 고리 추를 가운데(3번)에 걸어요.",
              "홈 바퀴 Ø24 의 끈 반지름(10 mm)과 두께(3.9 mm)는 어림값이에요. 실물로 재어 다르면 줄이 1~2 mm 비스듬해져요."],
)


# ═════════════ 3D 자리(단계 그림·겹침 검사) ═════════════
# 틀 좌표 mm: x 오른쪽(그림의 x), y 뒤(앞 틀 4~12, 뒤 틀 52~60, 줄·도르래 가운데 면 32), z 위(그림의 y, 아래 틀 아랫변 구멍 0).
# 세운 11×15 틀은 홀수 번 구멍만 앞뒤로(틀 면에 수직) 뚫려 있고 짝수 번은 옆 구멍이다(holes.py). 022 와 같은 받침.
import numpy as np

import holes as H
import solids as S

Y_MID = 32.0
Y_FR = {"앞": 8.0, "뒤": 56.0}                                  # 앞·뒤 틀 두께 가운데
FRAMES3 = {(s, lv): H.Frame("frame11x15", at=(0.0, y, 120.0 * lv), i="+x", j="+z") for s, y in Y_FR.items() for lv in (0, 1)}
JOIN_X = (0.0, 80.0)                                            # 7칸 빔을 대는 왼변·오른변
JOIN_Z = (96.0, 112.0, 120.0, 136.0)                            # 핀: 아래 틀 13·15번, 위 틀 1·3번(모두 앞뒤로 뚫린 구멍)
JOIN_Y = {"앞": 0.0, "뒤": 64.0}                                 # 틀 바깥 면에 댄 7칸 빔 두께 가운데
PIN_Y = {"앞": 4.0, "뒤": 60.0}                                  # 2칸 핀 가운데(반은 빔, 반은 틀)
BEAM_Y = (24.0, 40.0)                                           # 두 틀 사이 빔 두 장(앞·뒤) 두께 가운데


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
            [(f"{s} 윗변 {top_no(x)}번 8칸 축({nm})", ("윗변", top_no(x)), "y") for x, nm, _ in TOP_AXLES]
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


def to3d(m, x, z, y0=None):
    """눕혀 만든 입체(z 0~T, 축 z)를 축 y 로 세워 (x, ·, z) 에(두께 가운데 y 32, 또는 y0 부터)"""
    return m.transform(CM.mat([[1, 0, 0], [0, 0, 1], [0, -1, 0]], (x, (Y_MID - T / 2) if y0 is None else y0, z)))


def stand_solids():
    out = [(f"{s} {'위' if lv else '아래'} 틀", S.frame(F)) for (s, lv), F in FRAMES3.items()]
    for s in Y_FR:
        for x in JOIN_X:
            out.append((f"{s} 7칸 빔 x{x:.0f}", beam3d((x, JOIN_Y[s], 96.0), (x, JOIN_Y[s], 144.0))))
            out += [(f"{s} 핀 x{x:.0f} z{z:.0f}", S.cylinder((x, PIN_Y[s] - 7.8, z), (x, PIN_Y[s] + 7.8, z), 2.4)) for z in JOIN_Z]
    for x in (0.0, 80.0):
        out.append((f"아래 9칸 축 x{x:.0f}", S.axle(*yspan(x, 0.0, -4.0, 68.0))))
        out += [(f"아래 부시 x{x:.0f} y{y:.0f}", S.tube(*yspan(x, 0.0, y - 3.9, y + 3.9), 3.6)) for y in (0.0, 64.0)]
    for x, nm, bushes in TOP_AXLES:
        out.append((f"8칸 축({nm})", S.axle(*yspan(x, TOP, 0.0, 64.0))))
        out += [(f"반 부시({nm}) y{y:.0f}", S.tube(*yspan(x, TOP, y - 1.9, y + 1.9), 3.6)) for y in (2.0, 62.0)]
        out += [(f"부시({nm}) y{y:.0f}", S.tube(*yspan(x, TOP, y - 3.9, y + 3.9), 3.6)) for y in bushes]
    return out


def overlap_row():
    """처음·끝 자세에서 모든 부품 짝의 겹친 부피(테두리 상자가 닿는 짝만 잼)"""
    bad, worst, n = [], 0.0, 0
    for tag, pose in POSES():
        ps = stand_solids() + moving_solids(pose)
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
    return ("레고·출력 부품끼리 겹치지 않음(처음·끝 자세, 틀은 실제 방향 구멍만)", not bad,
            "; ".join(bad[:6]) if bad else f"닿을 수 있는 짝 {n}번 재어 겹친 부피 최대 {worst:.2f} mm³")


TOP_AXLES = [(F_X, "F", (16.0, 48.0)), (FIX_X, "붙잡는 축", (16.0, 48.0))]   # (x, 이름, 부시 자리 y)
M2_SHIFT = T / 2 - DISC_T / 2                                   # M2 걸이: 홈 바퀴(앞)+반 부시(뒤)가 한 칸, 홈이 가운데 면에 오게 앞으로 비킴
M2_BEAM_Y = (Y_MID - DISC_T / 2 - 4.0, Y_MID - DISC_T / 2 + T + 4.0)
M2_HB_Y = Y_MID + DISC_T / 2 + DISC_T / 2                       # 반 부시 가운데(홈 바퀴 뒤)


def pulley3d(x, z):
    """901 큰 도르래(축 y, 두께 가운데 y 32)"""
    return to3d(CM.pulley("big"), x, z)


def moving_solids(yb):
    (yb, y2, y3), rs, hy = state(yb)
    out = [("F 도르래", pulley3d(F_X, TOP)), ("M3 도르래", pulley3d(M3_X, y3)),
           ("M2 홈 바퀴", S.tube(*yspan(M2_X, y2, Y_MID - DISC_T / 2, Y_MID + DISC_T / 2), RDO)),
           ("M2 반 부시", S.tube(*yspan(M2_X, y2, M2_HB_Y - 1.9, M2_HB_Y + 1.9), 3.6))]
    for b in M2_BEAM_Y:
        out.append((f"M2 걸이 3칸 빔 y{b:.0f}", beam3d((M2_X, b, y2 + EYE2), (M2_X, b, y2 + EYE2 - 16))))
    a0, a1 = M2_BEAM_Y[0] - 4, M2_BEAM_Y[1] + 4
    out += [("M2 축", S.axle(*yspan(M2_X, y2, a0, a1))), ("M2 눈 축", S.axle(*yspan(M2_X, y2 + EYE2, a0, a1)))]
    for b in BEAM_Y:
        out.append((f"M3 걸이 5칸 빔 y{b:.0f}", beam3d((M3_X, b, y3 + EYE3), (M3_X, b, y3 + EYE3 - 32))))
        out.append((f"추 막대 5칸 빔 y{b:.0f}", beam3d((H_X - 16, b, yb), (H_X + 16, b, yb))))
    out += [("M3 축", S.axle(*yspan(M3_X, y3, 20.0, 44.0))), ("M3 눈 축", S.axle(*yspan(M3_X, y3 + EYE3, 20.0, 44.0)))]
    out += [(f"막대 {k + 1}번 축", S.axle(*yspan(H_X - 16 + 8 * k, yb, 20.0, 44.0))) for k in range(4)]
    return out


ALLOWED = {("8칸 축(F)", "F 도르래"), ("M3 축", "M3 도르래")}


def POSES():
    return (("처음", YB0), ("끝", yb_max()))


# ═════════════ 그림 ═════════════
def draw_disc(f, x, y, op=1.0):
    f.lego(Point(x, y).buffer(RDO, 64).difference(Point(x, y).buffer(2.6, 24)), "disc6", op, 0.9)
    f.path(Point(x, y).buffer(RD, 64), "none", "#9ca3af", 0.7, dash="3 2")


def _scene(f, yb, title, tags=True):
    (yb, y2, y3), rs, hy = state(yb)
    draw_stand(f, n_top=False)
    g, pts = beam(15, BEAM_X0, TOP, 0)
    hole_numbers(f, pts, dy=-7.5, every=2)
    draw_pulley(f, F_X, TOP, "b")
    f.axle(F_X, TOP, 0, key="axle8")
    f.lego(Point(FIX_X, TOP).buffer(3.0, 32), "axle8", 1.0, 0.8)
    draw_stirrup(f, M2_X, y2 + EYE2, 3, "beam3_yellow", [(1, "axle3")], 0.75)
    draw_disc(f, M2_X, y2, 0.95)
    f.axle(M2_X, y2, 0, key="axle3")
    draw_stirrup(f, M3_X, y3 + EYE3, 5, "beam5", [(1, "axle3")], 0.75)
    draw_pulley(f, M3_X, y3, "b", 0.95, "hp2")
    f.axle(M3_X, y3, 0, key="axle3")
    gb, bp = beam(5, H_X - 16, yb, 0)
    f.lego(gb, "beam5", 0.85)
    for x, y in bp[:4]:
        f.axle(x, y, 0, key="axle3")
    draw_rope(f, rs[0])
    draw_rope(f, rs[1])
    vis = max(hy, 6.0)
    draw_rope(f, rs[2], end_y=vis)
    draw_weight(f, H_X, yb)
    f.line(M3_X - RB - 5, vis + 16, M3_X - RB - 5, vis + 3, "arr", False, True)
    if tags:
        f.label(F_X + 8, TOP + 8, F_X + 20, TOP + 18, "F", "start")
        f.label(M2_X + RDO, y2, M2_X + 30, y2 + 4, "M2", "start")
        f.label(M3_X - RBO * 0.7, y3 + RBO * 0.7, M3_X - 26, y3 + 22, "M3", "end")
        f.label(H_X + 18, yb, H_X + 30, yb + 12, "막대", "start")
        f.label(M3_X - RB, vis, M3_X - 24, vis - 8, "끝", "end")
    X, _ = f.xy(40, 0)
    f.text(X, f.oy + f.s * 13, title, "t", px=True)


def draw():
    out = []
    ys0, rs0, hy0 = state(YB0)
    y1 = yb_max()
    ys1, rs1, hy1 = state(y1)
    rows = {r[0]: r for r in check()}
    f = Fig(900, 620)
    f.text(20, 32, "020 도르래 배열 (20) — 줄 셋 모두 추 막대에: 4T + 2T + T = 7배", "h", "start", px=True)
    f.at(150, 592, 2.0)
    draw_pulley(f, F_X, TOP, "b")
    f.line(FIX_X - 6, TOP + 18, F_X + 22, TOP + 18, "dim")
    draw_stirrup(f, M2_X, ys0[1] + EYE2, 3, "beam3_yellow", [], 0.3)
    draw_disc(f, M2_X, ys0[1])
    draw_stirrup(f, M3_X, ys0[2] + EYE3, 5, "beam5", [], 0.3)
    draw_pulley(f, M3_X, ys0[2], "b", 1, "hp2")
    gb, _ = beam(5, H_X - 16, YB0, 0)
    f.lego(gb, "beam5", 0.4)
    for r in rs0[:2]:
        draw_rope(f, r, 2.0)
    draw_rope(f, rs0[2], 2.0, end_y=hy0)
    draw_weight(f, H_X, YB0, "추 W")
    for s_, r in (("a: 4T", rs0[0]), ("b: 2T", rs0[1]), ("c: T", rs0[2])):
        p, q = r["segs"][0][:2]
        f.text(p[0] + 1.5, YB0 + 40 + (8 if s_[0] == "b" else 0), s_, "s", "start")
    f.text(M2_X - 2, ys0[1] + EYE2 + 8, "4T", "s", "end")
    f.text(M3_X - 2, ys0[2] + EYE3 + 6, "2T", "s", "end")
    f.text(M3_X - RB - 2, hy0 - 4, "T(손)", "s", "end")
    f.label(F_X + 8, TOP + 8, F_X + 20, TOP + 20, "F 고정", "start")
    f.label(M2_X + RDO, ys0[1], M2_X + 30, ys0[1] + 4, "M2", "start")
    f.label(M3_X - RBO, ys0[2], M3_X - 30, ys0[2] + 4, "M3", "end")
    for k, nm in (("a", "4"), ("b", "2"), ("c", "1")):
        f.text(tie(k), YB0 - 9, nm, "hn")
    f.text(H_X, YB0 + 7, "3(추)", "hn")
    para(f, 450, 80, [
        "줄 c(손 힘 T)가 M3 를 넘어 두 가닥으로 누르니, M3 를 매단 줄 b 는 2T. 줄 b 가 M2 를 넘어 두 가닥으로 누르니 M2 를 매단 줄 a 는 4T.",
        "세 줄 끝이 모두 막대에 매여 막대를 드는 힘 = 4T + 2T + T = 7T. 그래서 손 힘은 추 ÷ 7(2³ − 1). 022 처럼 줄 끝이 들보면 8배예요.",
        "막대가 기울지 않으려면 세 줄 힘의 가운데에 추를 걸어요: 4 × 8 − 2 × 8 − 1 × 16 = 0 → 추는 막대 3번(파란 숫자).",
        "움직임: 막대가 1 오르면 M2 는 1, M3 는 3 내려오고 끝은 7 내려와요.",
        "계산: " + rows["실제 자리로 잰 이동 비(끝 ÷ 추)"][2] + ".",
        "움직인 길이: " + rows["막대 : M2 : M3 이 움직인 길이"][2] + ".",
        "손 힘: " + rows["손 힘(50 g 추)"][2] + ".",
    ], 410)
    out.append(f.save("020-parts.svg", "020 도르래 배열 (20) 원리 그림"))

    f = Fig(900, 1080)
    f.text(20, 32, "020 조립 — 앞에서 본 모습(틀은 뒤라 흐리게). 왼쪽: 처음, 오른쪽: 끝까지 당겼을 때", "h", "start", px=True)
    f.at(150, 590, 2.2)
    _scene(f, YB0, "처음: 추가 책상 바로 위")
    hole_tag(f, F_X, TOP, "9번", dy=9.5)
    hole_tag(f, FIX_X, TOP, "3번", dy=7.5)
    f.at(560, 590, 2.2)
    _scene(f, y1, "끝: 막대가 M3 에 닿기 직전")
    y = para(f, 20, 640, [
        "윗 들보 숫자는 15칸 빔 구멍 번호(들보 3번 = 위 틀 윗변 1번)예요. 9번 F(901 큰 도르래), 3번은 들보를 붙잡는 8칸 축.",
        f"막대는 {ys0[0]:.1f} → {ys1[0]:.1f} mm({ys1[0] - ys0[0]:.1f} mm) 오르고, M2 는 {ys0[1] - ys1[1]:.1f} mm, M3 는 {ys0[2] - ys1[2]:.1f} mm 내려와요. 끝은 {hy0 - hy1:.0f} mm(= {(hy0 - hy1) / (ys1[0] - ys0[0]):.2f}배).",
        "추 막대: 5칸 빔 두 개 — 4번 줄 a, 2번 줄 b, 1번 줄 c, 3번 추. M2 축: 빔 → 홈 바퀴 → 반 부시 → 빔(줄 b 를 홈 바퀴 홈에, 줄 a 는 같은 높이로 눈 축에 묶어요).",
    ], 560)
    draw_side(f, 650, 670, 2.6, "윗 들보 축(옆에서, 왼쪽이 앞)")
    f.table(20, max(y, 730) + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "901 큰 도르래", "2개", CM.pulley_plan("big")), ("buy", "끈", "90 cm"), ("buy", "50 g 고리 추", "1개")])
    out.append(f.save("020-assembly.svg", "020 도르래 배열 (20) 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
@lru_cache(None)
def check():
    ys_ = samples()
    y1 = yb_max()
    ys0, rs0, hy0 = state(YB0)
    ys1, rs1, hy1 = state(y1)
    du = ys1[0] - ys0[0]
    ma = (hy0 - hy1) / du
    e = 0.05
    ma0 = (state(YB0)[2] - state(YB0 + e)[2]) / e
    r2 = (ys0[1] - ys1[1]) / du
    r3 = (ys0[2] - ys1[2]) / du
    torque = 4 * TIE["a"] + 2 * TIE["b"] + 1 * TIE["c"]
    pmin, rmin, amin, sl, wmin = 99.0, 99.0, 99.0, 0.0, 99.0
    for yb in ys_:
        (yb, y2, y3), rs, hy = state(yb)
        cs = {"F": ((F_X, TOP), RBO), "M2": ((M2_X, y2), RDO), "M3": ((M3_X, y3), RBO)}
        for a, b in (("F", "M2"), ("M2", "M3"), ("F", "M3")):
            pmin = min(pmin, math.dist(cs[a][0], cs[b][0]) - cs[a][1] - cs[b][1])
        axles = {"M2 눈": (M2_X, y2 + EYE2), "M3 눈": (M3_X, y3 + EYE3), "들보 축": (FIX_X, TOP)}
        axles.update({f"막대 {k}": (tie(k), yb) for k in "abc"})
        axles["추"] = (H_X, yb)
        own = {"M2 눈": "M2", "M3 눈": "M3"}
        for n_, c in axles.items():
            for k, (w, R) in cs.items():
                if own.get(n_) != k:
                    wmin = min(wmin, math.dist(c, w) - R - AX_R)
        for r in rs:
            for p, q, a, b in r["segs"]:
                qq = (q[0], max(q[1], hy)) if b == "끝" else q
                for n_, (c, R) in cs.items():
                    if n_ not in (a, b):
                        rmin = min(rmin, seg_dist(p, qq, c) - R - ROPE_R)
                for n_, c in axles.items():
                    if n_ not in (a, b):
                        amin = min(amin, seg_dist(p, qq, c) - AX_R - ROPE_R)
                if b != "끝":
                    sl = max(sl, slant((p, q)))
        # 끝 줄과 추 막대·추
        rmin = min(rmin, (H_X - 16 - 3.6) - (M3_X - RB) - ROPE_R)
    w3 = 2 * MASS["beam5"] + 2 * MASS["axle3"] + MASS["b"]
    w2 = 2 * MASS["beam3"] + 2 * MASS["axle3"] + 1.5 + 0.3
    wbar = 2 * MASS["beam5"] + 4 * MASS["axle3"]
    force = (50 + wbar - 3 * w3 - w2) / 7
    tc = force
    tb = 2 * tc + w3
    ta = 2 * tb + w2
    off = (ta * TIE["a"] + tb * TIE["b"] + tc * TIE["c"]) / (ta + tb + tc)
    lens = [rs0[0]["L"], rs0[1]["L"], rs0[2]["L"] - math.dist(*rs0[2]["segs"][-1][:2]) + (rs0[2]["segs"][-1][0][1] - hy0)]
    stack = sum(w_ for _, w_ in STACK)
    on_grid = all(abs((x - BEAM_X0) / STUD - round((x - BEAM_X0) / STUD)) < 1e-9 and 0 <= x <= 80 and abs(x / STUD - round(x / STUD)) < 1e-9 for x in (F_X, FIX_X))
    m2_slot = 2 * DISC_T <= T + 0.05
    return [
        holes_row(),
        overlap_row(),
        ("가닥 수와 힘 비(이상)", True, "줄 c T, 줄 b 2T, 줄 a 4T, 모두 막대에 매여 4T + 2T + T = 7T = 추 → 손 힘 = 추 ÷ 7(2³ − 1)"),
        ("실제 자리로 잰 이동 비(끝 ÷ 추)", abs(ma - 7) < 0.1 and abs(ma0 - 7) < 0.1, f"처음 근처 {ma0:.3f}, 전체 {ma:.3f}"),
        ("막대 : M2 : M3 이 움직인 길이", abs(r2 - 1) < 0.05 and abs(r3 - 3) < 0.1, f"막대 1 오름 : M2 {r2:.2f} 내림 : M3 {r3:.2f} 내림 (이상 1 : 1 : 3)"),
        ("막대가 기울지 않음(줄 힘의 가운데 = 추 구멍)", abs(torque) < 1e-9, f"4 × ({TIE['a']:+.0f}) + 2 × ({TIE['b']:+.0f}) + 1 × ({TIE['c']:+.0f}) = {torque:.0f} (추 구멍 기준 mm). 걸이 무게(어림)까지 넣으면 줄 힘 {ta:.1f} : {tb:.1f} : {tc:.1f} g, 가운데가 {off:+.1f} mm 비켜 막대가 조금 기울 수 있음"),
        ("손 힘(50 g 추)", 2 <= force <= 8, f"(추 50 + 막대 {wbar:.1f} − 3 × M3 {w3:.1f} − M2 {w2:.1f}) ÷ 7 ≈ {force:.1f} g — 매달린 M2·M3 무게가 줄 a·b 를 더 당겨 짐 쪽을 거들어요(어림, 마찰 빼고)"),
        ("추가 오르내리는 길이", du >= 20, f"막대 {ys0[0]:.1f} → {ys1[0]:.1f} mm({du:.1f} mm), 끝 {hy0 - hy1:.0f} mm. 아래는 추가 책상 위, 위는 막대가 M3 테 아래 1 mm"),
        ("M2·M3 처음 자리(위에 닿지 않음)", True, f"M2 {Y20:.1f}(눈 축이 F 테에서 {EYE_GAP} mm), M3 {Y30:.1f}(눈 축이 M2 테에서 {EYE_GAP} mm) — 원끼리 거리"),
        ("축(눈·막대·추·들보 축)이 남의 도르래 테에 닿지 않음(원끼리 거리)", wmin >= 1.0, f"가장 가까운 거리 {wmin:.2f} mm(움직이는 범위 전체)"),
        ("끈 길이", True, f"줄 a {lens[0]:.0f}, 줄 b {lens[1]:.0f}, 줄 c {lens[2]:.0f} mm + 매듭"),
        ("모든 줄·도르래가 한 면(홈에 곧게 들어감)", m2_slot, f"F·M3 홈과 막대·눈 축의 묶는 자리 z {ZR:.0f}. M2 홈 바퀴(두께 {DISC_T})는 반 부시와 나란히 칸({T})을 채우고, M2 걸이는 홈이 z {ZR:.0f} 에 오게 앞뒤로 {T / 2 - DISC_T / 2:.2f} mm 비켜 매달림(매달린 걸이라 저절로)"),
        ("가닥 기울기(앞에서 본 모습)", sl < 4.0, f"가장 기운 가닥 {sl:.1f}°(막대 구멍 8 mm 간격 ↔ 이상 자리, 어긋남 {max(abs(x - (max(_e) + min(_e)) / 2) for x in _e):.1f} mm 이하)"),
        ("도르래끼리 겹치지 않음", pmin >= 0.99, f"가장 가까운 테 사이 {pmin:.2f} mm"),
        ("줄이 다른 도르래에 닿지 않음", rmin >= 1.0, f"가장 가까운 거리 {rmin:.2f} mm"),
        ("줄이 다른 축에 닿지 않음", amin >= 1.0, f"가장 가까운 거리 {amin:.2f} mm"),
        ("축 자리가 레고 구멍 위", on_grid, f"F x {F_X:.0f}(들보 9번 = 위 틀 7번), 들보 붙잡는 축 x {FIX_X:.0f}(들보 3번 = 틀 1번), 높이 {TOP:.0f}"),
        ("윗 들보 8칸 축에 들어가는 길이", stack <= 64.0, f"{stack:.1f} ≤ 64"),
        ("움직도르래 걸이·막대가 두 틀 사이에 들어감", (GAP - 3 * T) / 2 >= 5, f"두께 {3 * T:.1f}, 두 틀 사이 {GAP:.0f} → 양쪽 {(GAP - 3 * T) / 2:.1f} mm 틈"),
    ]
