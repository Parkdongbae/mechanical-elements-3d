# 016 스페인 바턴 (1) — 고정 도르래 A 하나와 움직도르래 M·B 둘, 줄 X·Y 두 개. 이득 4배.
# 줄 Y: M 윗 눈 → A 위(시계) → B 윗 눈. 줄 X: 들보 걸이 → M 밑 → B 위 → 당기는 끝.
# M(추)을 받치는 힘 = Y(2T) + X 두 가닥(T + T) = 4T → 손 힘은 추의 1/4, 끝은 4배 움직인다. B 는 M 과 반대로 움직인다.
# 설계표: docs/mm507-sheets/016.md (A 중심 아래 왼쪽 접선에 M, 오른쪽 접선에 B, 걸이는 M 왼쪽 접선 위)
# 새 출력 부품 없음: 901 작은 도르래 3개 + 상자 부품. 받침은 015 처럼 11×15 틀 둘을 세워 40 mm 사이로 마주 세우고,
# 틀 윗변에 15칸 빔 두 개(「윗 들보」)를 끼워 도르래와 걸이를 단다. 모든 줄과 도르래가 두 틀 가운데 한 면(z 20)에 있다.
import math
from functools import lru_cache

import common as CM
import holes as HOL
import solids as SOL
from draw import *  # noqa: F401,F403

NO = 16
NAME = "스페인 바턴 (1)"
TALL = False                     # True 면 11×15 틀을 두 층으로 쌓은 높은 받침(윗변 232)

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
A_X = beam_x(9)                  # 48 = 틀 윗변 7번
HOOK_X = beam_x(7)               # 32 = 틀 윗변 5번(줄 X 를 매는 축)
RS, RO = PUL["s"]
M_X = A_X - RS                   # 41.2: A 왼쪽 접선 아래(줄 Y 가 곧게)
B_X = A_X + RS                   # 54.8: A 오른쪽 접선 아래
EYE = 2 * STUD                   # 도르래 가운데 ~ 윗 눈 16
HOOK = 2 * STUD                  # 도르래 가운데 ~ 추 거는 축 16 (M: 5칸 빔 1·3·5번)
Y_M0 = 53.0                      # 처음(추가 거의 책상에 닿은 자리). B 의 처음 높이 Y_B0 는 아래 y_b_max() 로 정함


def y_m_min():
    return TABLE + 2.0 + HOOK + WEIGHT_H


def y_b_max():
    cheek = TOP - 3.6 - 1.0 - (EYE + 3.6)                                   # B 빔 위 끝이 윗 들보 아래 1 mm
    # B 윗 눈 축(반지름 2.4)이 A 테에서 1 mm: 두 원의 가운데 거리로 셈한다(017 과 같은 셈법).
    # 앞에서는 A 테의 「B 눈 바로 위 높이」에서 축 꼭대기까지 세로로만 재서, 비스듬한 쪽이 실제로는 0.88 mm 까지 붙었다.
    under_a = TOP - math.sqrt((RO + AX_R + 1.0) ** 2 - (B_X - A_X) ** 2) - EYE
    return min(cheek, under_a)


Y_B0 = math.floor(y_b_max() * 2) / 2   # B 의 처음 높이(0.5 mm 단위로 내림)


def rope_y(ym, yb):
    return rope([(M_X, ym + EYE, 0, 1, "M 눈"), (A_X, TOP, RS, -1, "A"), (B_X, yb + EYE, 0, 1, "B 눈")])


def rope_x(ym, yb):
    return rope([(HOOK_X, TOP, 0, 1, "걸이"), (M_X, ym, RS, 1, "M"), (B_X, yb, RS, -1, "B"), (B_X + RS, -500.0, 0, 1, "끝")])


LY0 = rope_y(Y_M0, Y_B0)["L"]
LX0 = rope_x(Y_M0, Y_B0)
X_TOTAL = LX0["L"] - math.dist(*LX0["segs"][-1][:2]) + (LX0["segs"][-1][0][1] - (Y_B0 - 2 * STUD))   # 처음 끝이 B 아래 16 mm


def state(ym):
    """M 높이 → (B 높이, 줄 Y, 줄 X, 끝 높이). 줄 Y 길이가 그대로이게 B 를 푼다"""
    yb = bisect(lambda y: rope_y(ym, y)["L"] - LY0, 20.0, 110.0)
    rx = rope_x(ym, yb)
    return yb, rope_y(ym, yb), rx, hand_y(rx, B_X + RS, X_TOTAL)


@lru_cache(None)
def y_m_max():
    """B 와 M 의 도르래가 1 mm 틈을 남기고 가장 가까워질 때"""
    def gap(ym):
        yb = state(ym)[0]
        return math.dist((M_X, ym), (B_X, yb)) - 2 * RO - 1.0
    return bisect(gap, Y_M0, 80.0)


def samples(n=24):
    y1 = y_m_max()
    return [Y_M0 + (y1 - Y_M0) * i / n for i in range(n + 1)]


# ── 조립 자리(단계 그림·겹침 검사용). 번호 좌표(x 가로, y 높이, z 앞 틀 안쪽 면에서 뒤로) → 단계 좌표(x, y 뒤, z 위) ──
# 세운 11×15 틀은 네 변 홀수 번만 앞뒤로(틀 면에 수직) 뚫려 있다(holes.py). 두 틀을 꿰는 축은 윗변 5·7번, 아랫변 1·11번(모두 홀수 번).
TH = HOL.THICK                                 # 레고 틀·빔 두께 8
PW = T                                         # 901 도르래 두께 7.8


def W(x, y, z):
    """번호 좌표 → 단계 좌표(돌림이라 거울이 아님)"""
    return (x, z, y)


FRAME = HOL.Frame("frame11x15", at=W(0.0, 0.0, -TH / 2), i="+x", j="+z")          # 앞 틀(구멍 축 = 앞뒤)
FRAME_B = HOL.Frame("frame11x15", at=W(0.0, 0.0, GAP + TH / 2), i="+x", j="+z")    # 뒤 틀
FOOT_X = (0.0, 10 * STUD)                      # 아래 9칸 축: 아랫변 1번·11번
AX9_Z = (-2 * TH, GAP + 2 * TH)                # 바깥 부시 → 앞 틀 → (빈 40) → 뒤 틀 → 바깥 부시 = 72
GIRDER_Z = ((TH, 2 * TH), (GAP - 2 * TH, GAP - TH))   # 윗 들보 앞·뒤(부시 8 만큼 틀에서 띄움)
AX8_Z = (-TH - 4.0, GAP + TH + 4.0)            # 8칸 축: 반 부시 → 앞 틀 → 부시 → 앞 들보 → (도르래) → 뒤 들보 → 부시 → 뒤 틀 → 반 부시
TOP_AXLES = [(A_X, "A"), (HOOK_X, "걸이")]      # 두 틀을 꿰는 8칸 축(윗변 7번·5번)
AX3_Z = (ZR - 12.0, ZR + 12.0)                 # 걸이 빔 두 개를 꿰는 3칸 축
PUL_Z = ZR - PW / 2                            # 도르래 앞면
BLK_Z = ((ZR - PW / 2 - TH, ZR - PW / 2), (ZR + PW / 2, ZR + PW / 2 + TH))   # 걸이 빔 앞·뒤(도르래에 붙여)


def top_no(x):
    """윗변 구멍 번호(x 0 = 1번)"""
    return int(round(x / STUD)) + 1


def pulley_at(x, y):
    """901 작은 도르래(축 = 앞뒤)를 번호 좌표 (x, y) 에, 홈 가운데가 줄 면 z ZR 에 오게 → 단계 좌표 입체"""
    return CM.pulley("small").transform(CM.mat([[1, 0, 0], [0, 0, 1], [0, -1, 0]], W(x, y, PUL_Z)))


def inserts():
    """틀 구멍에 꽂는 것(앞 틀·뒤 틀 같음): (이름, 자리, 꽂는 방향)"""
    return [(f"{nm} 8칸 축", ("윗변", top_no(x)), "y") for x, nm in TOP_AXLES] + \
        [(f"아래 9칸 축 {n}번", ("아랫변", n), "y") for n in (1, 11)]


def _ax(x, y, z0, z1, r=2.4):
    return SOL.cylinder(W(x, y, z0), W(x, y, z1), r)


def _ring(x, y, z0, z1, r=3.6):
    return SOL.tube(W(x, y, z0), W(x, y, z1), r)


def _beam_h(x0, y, n, z0):
    """누운 빔(1번 구멍 x0, 오른쪽으로 n 칸, 높이 y, 두께 z0 ~ z0 + 8)"""
    m = SOL.box(W(x0 - 3.6, y - 3.6, z0), W(x0 + STUD * (n - 1) + 3.6, y + 3.6, z0 + TH))
    for k in range(n):
        m = m - _ax(x0 + STUD * k, y, z0 - 1, z0 + TH + 1, 2.45)
    return m


def _beam_v(x, y_top, n, z0):
    """세로로 매단 빔(1번 구멍이 위 y_top, 아래로 n 칸, 두께 z0 ~ z0 + 8)"""
    m = SOL.box(W(x - 3.6, y_top - STUD * (n - 1) - 3.6, z0), W(x + 3.6, y_top + 3.6, z0 + TH))
    for k in range(n):
        m = m - _ax(x, y_top - STUD * k, z0 - 1, z0 + TH + 1, 2.45)
    return m


@lru_cache(None)
def static_solids():
    out = [("앞 틀", SOL.frame(FRAME)), ("뒤 틀", SOL.frame(FRAME_B))]
    for x in FOOT_X:
        out += [(f"9칸 축 x{x:.0f}", _ax(x, 0, *AX9_Z)), (f"앞 바깥 부시 x{x:.0f}", _ring(x, 0, -2 * TH, -TH)),
                (f"뒤 바깥 부시 x{x:.0f}", _ring(x, 0, GAP + TH, GAP + 2 * TH))]
    out += [(f"윗 들보 {k + 1}", _beam_h(BEAM_X0, TOP, 15, z0)) for k, (z0, _) in enumerate(GIRDER_Z)]
    for x, nm in TOP_AXLES:
        out += [(f"{nm} 8칸 축", _ax(x, TOP, *AX8_Z)), (f"{nm} 앞 반 부시", _ring(x, TOP, -TH - 4, -TH)),
                (f"{nm} 뒤 반 부시", _ring(x, TOP, GAP + TH, GAP + TH + 4)),
                (f"{nm} 앞 부시", _ring(x, TOP, 0, TH)), (f"{nm} 뒤 부시", _ring(x, TOP, GAP - TH, GAP))]
    out.append(("A 도르래", pulley_at(A_X, TOP)))
    return out


def moving_solids(ym):
    """M(5칸 빔 둘)·B(3칸 빔 둘)와 그 축·도르래 — M 높이 ym 자세"""
    yb = state(ym)[0]
    out = []
    for k, (z0, _) in enumerate(BLK_Z):
        out += [(f"M 5칸 빔 {k + 1}", _beam_v(M_X, ym + EYE, 5, z0)), (f"B 3칸 빔 {k + 1}", _beam_v(B_X, yb + EYE, 3, z0))]
    for nm, (x, y) in (("M 도르래 축", (M_X, ym)), ("M 눈 축", (M_X, ym + EYE)), ("M 추 축", (M_X, ym - HOOK)),
                       ("B 도르래 축", (B_X, yb)), ("B 눈 축", (B_X, yb + EYE))):
        out.append((nm, _ax(x, y, *AX3_Z)))
    out += [("M 도르래", pulley_at(M_X, ym)), ("B 도르래", pulley_at(B_X, yb))]
    return out


ALLOWED = {("A 8칸 축", "A 도르래"), ("M 도르래 축", "M 도르래"), ("B 도르래 축", "B 도르래")}   # 십자 구멍에 꽂힌 축 ↔ 그 도르래


def overlaps():
    """멈춘 부품끼리 한 번, M·B 는 처음·끝 자세에서 모든 부품과"""
    st = static_solids()
    bad, worst, n = [], 0.0, 0

    def one(a, ma, b, mb, tag=""):
        nonlocal worst, n
        if (a, b) in ALLOWED or (b, a) in ALLOWED:
            return
        v, hit = SOL.overlap(ma, mb)
        n += 1
        worst = max(worst, v)
        if hit:
            bad.append(f"{a}↔{b}{tag} {v:.2f}")
    for i in range(len(st)):
        for j in range(i + 1, len(st)):
            one(*st[i], *st[j])
    for ym, tag in ((Y_M0, "(처음)"), (y_m_max(), "(끝)")):
        mv_ = moving_solids(ym)
        for i in range(len(mv_)):
            for j in range(i + 1, len(mv_)):
                one(*mv_[i], *mv_[j], tag)
            for q in st:
                one(*mv_[i], *q, tag)
    return bad, worst, n


PARTS = []   # 새로 뽑는 부품 없음 — 공용 901 작은 도르래 3개

GUIDE = dict(
    principle="추를 단 M 은 줄 Y 와 줄 X 두 가닥, 모두 세 가닥에 매달려요. 줄 Y 는 고정 도르래 A 를 넘어 B 를 받치고, B 는 줄 X 두 가닥을 누르므로 줄 Y 에는 "
              "당기는 힘의 2배가 걸려요. 그래서 M 을 드는 힘은 2 + 1 + 1 = 4배, 손 힘은 추의 4분의 1이고 대신 끝을 4배 길게 당겨요. M 이 올라가면 B 는 내려와요.",
    lego=[("frame11x15", 2, "받침(세움)"), ("beam15", 2, "윗 들보(앞·뒤)"), ("axle8", 2, "A 축·걸이 축"), ("axle9", 2, "두 틀 아래 잇기"),
          ("bush", 8, "들보 띄우개 4 + 아래 축 바깥 4"), ("half_bush", 4, "8칸 축 양 끝"),
          ("beam5", 2, "M 걸이(앞·뒤)"), ("beam3_yellow", 2, "B 걸이(앞·뒤)"), ("axle3", 5, "M 3개·B 2개")],
    buy=[("끈(지름 약 1 mm)", "60 cm(줄 X 40 + 줄 Y 20)"), ("50 g 고리 추", "1개")],
    steps=[
        "11×15 틀(하늘색) 두 개를 짧은 변이 아래로 가게 세워 40 mm(5칸) 떨어지게 마주 놓고, 아랫변 1번·11번 구멍을 9칸 축(연회색)으로 이어요. 축 양 끝 바깥에 부시.",
        "15칸 빔(검정) 두 개를 두 틀 사이 윗변 높이에 나란히 넣고(빔 3번 = 틀 윗변 1번), 8칸 축(검정)을 반 부시 → 앞 틀 → 부시 → 앞 빔 → (도르래) → 뒤 빔 → 부시 → 뒤 틀 → 반 부시 차례로 꽂아요. "
        "틀 윗변 7번(빔 9번)에는 가운데에 901 작은 도르래를 끼워 A, 틀 윗변 5번(빔 7번)은 도르래 없이 걸이 축이에요.",
        "M: 5칸 빔(자홍) 두 개 사이 3번 구멍에 3칸 축(노랑)으로 901 작은 도르래, 1번 구멍(윗 눈)과 5번 구멍(추 거는 곳)에 3칸 축. "
        "B: 3칸 빔(노랑) 두 개 사이 3번 구멍에 도르래, 1번 구멍(윗 눈)에 3칸 축.",
        "줄 Y(20 cm): M 윗 눈에 묶고 A 를 왼쪽에서 넘겨 B 윗 눈에 묶어요. B 가 A 바로 아래(윗 눈 축이 A 테에 닿기 직전), M 이 그보다 " + f"{Y_B0 - Y_M0:.1f}" + " mm 아래가 되게 길이를 맞춰요.",
        "줄 X(40 cm): 걸이 축에 묶고 M 왼쪽으로 내려 밑을 돌아 오른쪽으로 올라가 B 를 왼쪽에서 넘겨 오른쪽으로 내려요. M 5번 구멍 축에 50 g 추를 걸고, 늘어진 끝을 천천히 당겨요.",
    ],
    ask=["추가 1 cm 오를 때 당기는 끝은 몇 cm 내려올까요? B 는 어느 쪽으로 얼마나 움직일까요?",
         "줄 Y 에 걸리는 힘은 손 힘의 몇 배일까요? B 를 손으로 살짝 들어 보면 무엇이 달라지나요?"],
    note="새로 뽑는 부품은 없어요. 공용 901 작은 도르래 3개를 뽑아 써요(홈 벽 45°, 눕혀서 지지대 없이).",
    common=["901"],
    simplify=["판화의 천장 들보와 갈고리 대신 두 틀 위의 「윗 들보」(15칸 빔 두 개)에 A 를 끼우고, 줄 X 는 들보 걸이 축에 묶어요.",
              "도르래 블록의 고리 대신 빔 두 개로 만든 걸이(등자)에 도르래와 윗 눈·추 거는 축을 달았어요.",
              "걸이 축이 레고 구멍 자리(8 mm 간격)에 있어야 해서 M 왼쪽 가닥이 수직에서 약 3° 기울어요(이득은 0.1% 남짓 줄어요).",
              "틀 높이가 112 mm 라 추가 오르내리는 길이는 1 cm 남짓이에요(M 과 B 가 서로 다가오다 닿기 전까지)."],
)


# ═════════════ 그림 ═════════════
def _scene(f, ym, title, tags=True):
    yb, ry, rx, hy = state(ym)
    draw_stand(f)
    draw_pulley(f, A_X, TOP, "s")
    f.axle(A_X, TOP, 0, key="axle8")
    f.lego(Point(HOOK_X, TOP).buffer(3.0, 32), "axle8", 1.0, 0.8)
    draw_stirrup(f, M_X, ym + EYE, 5, "beam5", [(1, "axle3"), (5, "axle3")], 0.75)
    draw_stirrup(f, B_X, yb + EYE, 3, "beam3_yellow", [(1, "axle3")], 0.75)
    draw_pulley(f, M_X, ym, "s", 0.95, "hp2")
    draw_pulley(f, B_X, yb, "s", 0.95, "hp2")
    f.axle(M_X, ym, 0, key="axle3")
    f.axle(B_X, yb, 0, key="axle3")
    draw_rope(f, ry)
    draw_rope(f, rx, end_y=hy)
    draw_weight(f, M_X, ym - HOOK)
    f.line(B_X + RS + 5, hy + 14, B_X + RS + 5, hy + 2, "arr", False, True)
    if tags:
        f.label(A_X + 5, TOP + 5, A_X + 14, TOP + 16, "A", "start")
        f.label(HOOK_X - 2, TOP + 2, HOOK_X - 12, TOP + 16, "걸이", "end")
        f.label(M_X - RO, ym, M_X - 22, ym + 6, "M", "end")
        f.label(B_X + RO, yb, B_X + 20, yb + 6, "B", "start")
        f.label(B_X + RS, hy, B_X + 20, hy - 8, "끝", "start")
    X, _ = f.xy(40, 0)
    f.text(X, f.oy + f.s * 11, title, "t", px=True)
    return yb, hy


def draw():
    out = []
    yb0, ry0, rx0, hy0 = state(Y_M0)
    y1 = y_m_max()
    yb1, _, _, hy1 = state(y1)
    rows = {r[0]: r for r in check()}
    # ── 원리 그림(가닥과 힘) ──
    f = Fig(880, 500)
    f.text(20, 32, "016 스페인 바턴 (1) — 줄 두 개(X·Y), 도르래 셋(공용 901 작은 것 3개)", "h", "start", px=True)
    f.at(150, 450, 3.0)
    draw_pulley(f, A_X, TOP, "s")
    f.line(HOOK_X - 14, TOP + 9, A_X + 22, TOP + 9, "dim")
    f.text(HOOK_X - 14, TOP + 11, "윗 들보", "s", "start")
    draw_stirrup(f, M_X, Y_M0 + EYE, 5, "beam5", [], 0.3)
    draw_stirrup(f, B_X, yb0 + EYE, 3, "beam3_yellow", [], 0.3)
    draw_pulley(f, M_X, Y_M0, "s", 1, "hp2")
    draw_pulley(f, B_X, yb0, "s", 1, "hp2")
    draw_rope(f, ry0, 2.2)
    draw_rope(f, rx0, 2.2, end_y=hy0)
    draw_weight(f, M_X, Y_M0 - HOOK, "추 W")
    f.text(M_X - 2, 96, "Y: 2T", "s", "end")
    f.text(HOOK_X, 78, "X: T", "s", "end")
    f.text(A_X + 1.5, 70, "T", "s", "start")
    f.text(B_X + RS + 1.5, 64, "T(손)", "s", "start")
    f.text(B_X + 2, 104, "2T", "s", "start")
    f.label(A_X + 5, TOP + 5, A_X + 18, TOP + 16, "A 고정", "start")
    f.label(M_X - RO, Y_M0, M_X - 24, Y_M0 + 8, "M", "end")
    f.label(B_X + RO, yb0, B_X + 22, yb0 + 8, "B", "start")
    para(f, 450, 80, [
        "M(추)을 위로 당기는 힘 = 줄 Y 의 2T + 줄 X 두 가닥 T + T = 4T. 그래서 손 힘 T 는 추 무게의 4분의 1이에요.",
        "B 는 줄 Y(2T)에 들리고 줄 X 두 가닥(T + T)에 눌려 균형을 이뤄요. 그래서 줄 Y 에는 손 힘의 2배가 걸려요.",
        "M 이 1 mm 오르면 줄 Y 길이가 그대로라 B 는 1 mm 내려오고, 당기는 끝은 4 mm 내려와요.",
        "모든 줄과 도르래가 두 틀 가운데 한 면(앞 틀 안쪽에서 20 mm)에 있어서 줄이 홈에 곧게 들어가고 나가요.",
        "계산: " + rows["실제 자리로 잰 이동 비(끝 ÷ 추)"][2] + ".",
        "손 힘: " + rows["손 힘(50 g 추)"][2] + ".",
        f"끈: 줄 Y {LY0:.0f} mm, 줄 X 약 {rows['끈 길이'][2].split('줄 X ')[1].split(' mm')[0]} mm(+ 매듭).",
    ], 410)
    out.append(f.save("016-parts.svg", "016 스페인 바턴 (1) 원리 그림"))

    # ── 조립 그림 ──
    f = Fig(900, 820)
    f.text(20, 32, "016 조립 — 앞에서 본 모습(틀은 뒤라 흐리게). 왼쪽: 처음, 오른쪽: 끝까지 당겼을 때", "h", "start", px=True)
    f.at(120, 500, 3.0)
    _scene(f, Y_M0, "처음: 추가 책상 바로 위")
    hole_tag(f, A_X, TOP, "9번", dy=7.5)
    hole_tag(f, HOOK_X, TOP, "7번", dy=7.5)
    f.at(530, 500, 3.0)
    _scene(f, y1, "끝: M 과 B 가 닿기 직전")
    hole_tag(f, A_X, TOP, "9번", dy=7.5)
    hole_tag(f, HOOK_X, TOP, "7번", dy=7.5)
    y = para(f, 20, 560, [
        "숫자는 윗 들보(15칸 빔)의 구멍 번호예요. 들보 3번 = 틀 윗변 1번이라, 들보 9번 = 틀 7번(A), 들보 7번 = 틀 5번(걸이 축).",
        f"M 은 {Y_M0:.0f} → {y1:.1f} mm 로 {y1 - Y_M0:.1f} mm 오르고 B 는 {yb0 - yb1:.1f} mm 내려와요. 당기는 끝은 {hy0 - hy1:.1f} mm(= {(hy0 - hy1) / (y1 - Y_M0):.2f}배).",
        "M: 5칸 빔 두 개 — 1번 윗 눈(줄 Y), 3번 도르래, 5번 추. B: 3칸 빔 두 개 — 1번 윗 눈(줄 Y), 3번 도르래. 줄은 눈 축 가운데에 묶어요.",
    ], 560)
    draw_side(f, 650, 590, 2.6, "윗 들보 축(옆에서, 왼쪽이 앞)")
    f.table(20, max(y, 650) + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "901 작은 도르래", "3개", CM.pulley_plan("small")), ("buy", "끈", "60 cm"), ("buy", "50 g 고리 추", "1개")])
    out.append(f.save("016-assembly.svg", "016 스페인 바턴 (1) 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
@lru_cache(None)
def check():
    ys = samples()
    y1 = y_m_max()
    yb0, ry0, rx0, hy0 = state(Y_M0)
    yb1, ry1, rx1, hy1 = state(y1)
    ma = (hy0 - hy1) / (y1 - Y_M0)
    # 국소 이동 비(처음 근처)
    e = 0.05
    ma0 = (state(Y_M0)[3] - state(Y_M0 + e)[3]) / e
    sum_dev = max(abs((ym + state(ym)[0]) - (Y_M0 + yb0)) for ym in ys)
    # 겹침·닿음
    pmin, rmin, amin, wmin = 99.0, 99.0, 99.0, 99.0
    for ym in ys:
        yb, ry, rx, hy = state(ym)
        cs = {"A": (A_X, TOP), "M": (M_X, ym), "B": (B_X, yb)}
        own = {"걸이": "", "M 눈": "M", "M 추": "M", "B 눈": "B"}
        pmin = min(pmin, math.dist(cs["M"], cs["B"]) - 2 * RO, math.dist(cs["M"], cs["A"]) - 2 * RO, math.dist(cs["B"], cs["A"]) - 2 * RO)
        axles = {"걸이": (HOOK_X, TOP), "M 눈": (M_X, ym + EYE), "M 추": (M_X, ym - HOOK), "B 눈": (B_X, yb + EYE)}
        for n_, c in axles.items():
            for k, w in cs.items():
                if own[n_] != k:
                    wmin = min(wmin, math.dist(c, w) - RO - AX_R)
        for r in (ry, rx):
            for p, q, a, b in r["segs"]:
                for nm, c in cs.items():
                    if nm not in (a, b):
                        rmin = min(rmin, seg_dist(p, q, c) - RO - ROPE_R)
                for nm, c in axles.items():
                    if nm not in (a, b):
                        amin = min(amin, seg_dist(p, q, c) - AX_R - ROPE_R)
    sl = max(slant(s) for r in (ry0, rx0, ry1, rx1) for s in r["segs"][:-1] if s[3] != "끝")
    stack = sum(w for _, w in STACK)
    m_m = 2 * MASS["beam5"] + 3 * MASS["axle3"] + MASS["s"]
    m_b = 2 * MASS["beam3"] + 2 * MASS["axle3"] + MASS["s"]
    force = (50 + m_m - m_b) / 4
    lx = rx0["L"] - math.dist(*rx0["segs"][-1][:2]) + (rx0["segs"][-1][0][1] - hy0)
    bad_ov, worst_ov, nov = overlaps()
    on_grid = all(abs((x - BEAM_X0) / STUD - round((x - BEAM_X0) / STUD)) < 1e-9 and 0 <= x <= 80 and abs(x / STUD - round(x / STUD)) < 1e-9 for x in (A_X, HOOK_X))
    return [
        ("가닥 수와 힘 비(이상)", True, "M 을 받치는 힘 = 줄 Y 2T + 줄 X T + T = 4T → 손 힘 = 추 ÷ 4, 끝은 4배 움직임"),
        ("실제 자리로 잰 이동 비(끝 ÷ 추)", abs(ma - 4) < 0.05 and abs(ma0 - 4) < 0.05, f"처음 근처 {ma0:.3f}, 전체 {ma:.3f} (가닥 기울기 때문에 4 보다 아주 조금 작음)"),
        ("손 힘(50 g 추)", 12 <= force <= 14, f"(추 50 + M 걸이 {m_m:.1f} − B 걸이 {m_b:.1f}) ÷ 4 ≈ {force:.1f} g(무게는 어림, 마찰 빼고)"),
        ("M 과 B 는 반대로 같은 길이만큼", sum_dev < 0.3, f"M + B 높이 합이 {sum_dev:.2f} mm 안에서 그대로(줄 Y 길이 일정)"),
        ("추가 오르내리는 길이", y1 - Y_M0 >= 8, f"M {Y_M0:.0f} → {y1:.1f} mm({y1 - Y_M0:.1f} mm), 끝 {hy0 - hy1:.1f} mm. 아래는 추가 책상 위 {Y_M0 - y_m_min():.1f} mm, 위는 M·B 도르래 틈 1 mm"),
        ("B 가 처음에 윗 들보·A 와 닿지 않음", Y_B0 <= y_b_max(), f"B 높이 {Y_B0:.1f} ≤ {y_b_max():.2f}(빔 위 끝이 들보 아래 1 mm, 윗 눈 축이 A 테에서 1 mm — 원끼리 거리)"),
        ("끈 길이", True, f"줄 Y {LY0:.0f} mm + 매듭, 줄 X {lx:.0f} mm + 매듭(손잡이 끝 16 mm 포함) → 끈 60 cm 면 넉넉"),
        ("모든 줄·도르래가 한 면(홈에 곧게 들어감)", True, f"A·M·B 홈 가운데와 걸이·눈 축의 묶는 자리가 모두 z {ZR:.0f}: 가닥이 홈 면에서 벗어난 각 0°"),
        ("가닥 기울기(앞에서 본 모습)", sl < 4.0, f"가장 기운 가닥 {sl:.1f}°(걸이 축이 8 mm 간격 구멍이라 M 왼쪽 가닥이 기욺) — 끈은 홈 면 안에서만 기울어 벗겨지지 않음"),
        ("도르래끼리 겹치지 않음", pmin >= 0.99, f"가장 가까운 테 사이 {pmin:.2f} mm"),
        ("축(걸이·눈·추)이 남의 도르래 테에 닿지 않음(원끼리 거리)", wmin >= 1.0, f"가장 가까운 거리 {wmin:.2f} mm(처음 자세의 B 윗 눈 축 ~ A 테)"),
        ("줄이 다른 도르래에 닿지 않음", rmin >= 1.0, f"가장 가까운 거리 {rmin:.2f} mm"),
        ("줄이 다른 축(걸이·눈·추 축)에 닿지 않음", amin >= 1.0, f"가장 가까운 거리 {amin:.2f} mm"),
        ("축 자리가 레고 구멍 위", on_grid, f"A x {A_X:.0f}(틀 윗변 7번 = 들보 9번), 걸이 x {HOOK_X:.0f}(틀 5번 = 들보 7번), 높이 {TOP:.0f}"),
        ("윗 들보 8칸 축에 들어가는 길이", stack <= 64.0, f"{' + '.join(f'{w:g}' for _, w in STACK)} = {stack:.1f} ≤ 64"),
        ("움직도르래 걸이가 두 틀 사이에 들어감", (GAP - 3 * T) / 2 >= 5, f"걸이 두께 {3 * T:.1f}(빔+도르래+빔), 두 틀 사이 {GAP:.0f} → 양쪽 {(GAP - 3 * T) / 2:.1f} mm 틈"),
        FRAME.check_row(inserts(), "앞 틀: 틀 면에 수직으로 꽂는 축은 앞뒤로 뚫린 구멍(홀수 번)에만"),
        FRAME_B.check_row(inserts(), "뒤 틀: 틀 면에 수직으로 꽂는 축은 앞뒤로 뚫린 구멍(홀수 번)에만"),
        ("레고·도르래끼리 겹치지 않음(처음·끝 자세)", not bad_ov,
         ("; ".join(bad_ov[:6])) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("걸이 빔 3칸 축이 빔 두 개를 꿰고 도르래가 사이에", AX3_Z[1] - AX3_Z[0] == 3 * STUD and AX3_Z[0] <= BLK_Z[0][0] + 0.5 and AX3_Z[1] >= BLK_Z[1][1] - 0.5,
         f"3칸 축 z {AX3_Z[0]:.0f} ~ {AX3_Z[1]:.0f}, 앞 빔 {BLK_Z[0][0]:.1f} ~ {BLK_Z[0][1]:.1f}, 도르래 {PUL_Z:.1f} ~ {PUL_Z + PW:.1f}, 뒤 빔 {BLK_Z[1][0]:.1f} ~ {BLK_Z[1][1]:.1f}"),
        ("받침: 두 틀이 아래 9칸 축 둘과 위 8칸 축 둘로 이어져 앞뒤로 넓게 섬(발 없이)", GAP + 2 * TH > 40,
         f"앞뒤 {GAP + 2 * TH:.0f} mm(틀 하나는 8 mm). 들보·도르래·추가 두 틀 사이에 있음"),
    ]
