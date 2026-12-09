# 018 고정 둘·움직 하나 도르래 — 고정 도르래 P1·P2 와 움직도르래 M 하나에 줄 하나. 이득 3배.
# 줄: M 윗 눈 → P2 위 → M 밑 → P1 위 → 당기는 끝. M 을 받치는 가닥이 3개(눈·왼쪽·오른쪽)라 손 힘은 추의 1/3, 끝은 3배 움직인다.
# 고정 도르래 둘은 방향만 바꾸고, 힘을 나누는 것은 M 에 걸린 가닥 수다.
# 설계표: docs/mm507-sheets/018.md (마지막 수정: P1·P2·M 한 줄, 반지름 P1 0.28 / P2 0.20 / M 0.17)
# 새 출력 부품 없음: 901 작은 도르래 2개(P1·P2) + 큰 도르래 1개(M). 받침은 016 과 같은 「두 틀 + 윗 들보」.
# M 을 큰 도르래로 한 까닭: 줄이 M 눈 → P2 오른쪽, P2 왼쪽 → M 왼쪽 두 가닥이 모두 곧게 서려면 M 반지름 = P2 반지름 × 2(13.6 ≈ 14.8).
import math
from functools import lru_cache

import common as CM
import holes as HOL
import solids as SOL
from draw import *  # noqa: F401,F403

NO = 18
NAME = "고정 둘·움직 하나 도르래"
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
P2_X = beam_x(5)                 # 16 = 틀 윗변 3번
P1_X = beam_x(9)                 # 48 = 틀 윗변 7번
M_X0 = P2_X + RS                 # 22.8: P2 오른쪽 접선 아래(눈 가닥이 곧게) — 실제로는 세 가닥의 옆 힘이 맞는 자리로 조금 옮김
EYE = 3 * STUD                   # M(큰 도르래) 가운데 ~ 윗 눈 24 (7칸 빔 1·4·7번)
HOOK = 3 * STUD                  # M 가운데 ~ 추 거는 축 24
HAND0 = 20.0                     # 처음 끝은 M 보다 20 mm 위


def y_m_min():
    return TABLE + 2.0 + HOOK + WEIGHT_H


Y_M0 = math.ceil(y_m_min() * 2) / 2


def y_m_max():
    cheek = TOP - 3.6 - 1.0 - (EYE + 3.6)                                      # M 빔 위 끝이 윗 들보 아래 1 mm
    d = M_X0 - P2_X
    under = TOP - math.sqrt(max(0.0, (RO + AX_R + 1.0) ** 2 - d ** 2)) - EYE      # M 윗 눈 축이 P2 테에서 1 mm
    p2 = TOP - math.sqrt((RO + RBO + 1.0) ** 2 - d ** 2)                        # M 테와 P2 테 1 mm
    return min(cheek, under, p2)


def rope_m(ym, mx=None):
    mx = m_x(ym) if mx is None else mx
    return rope([(mx, ym + EYE, 0, 1, "M 눈"), (P2_X, TOP, RS, 1, "P2"), (mx, ym, RB, 1, "M"), (P1_X, TOP, RS, -1, "P1"), (P1_X + RS, -500.0, 0, 1, "끝")])


@lru_cache(None)
def m_x(ym):
    """M 이 매달려 멈추는 x: M 에 걸린 세 가닥(모두 같은 힘)의 옆 힘 합이 0 인 자리"""
    def fx(x):
        sg = rope_m(ym, x)["segs"]
        tot = 0.0
        for k, (p, q) in ((0, (0, 1)), (1, (1, 0)), (2, (0, 1))):
            a, b = sg[k][p], sg[k][q]
            tot += (b[0] - a[0]) / math.dist(a, b)
        return tot
    return bisect(fx, M_X0 - 6, M_X0 + 10)


R0 = rope_m(Y_M0)
TOTAL = R0["L"] - math.dist(*R0["segs"][-1][:2]) + (R0["segs"][-1][0][1] - (Y_M0 + HAND0))


def state(ym):
    r = rope_m(ym)
    return r, hand_y(r, P1_X + RS, TOTAL)


def samples(n=24):
    y1 = y_m_max()
    return [Y_M0 + (y1 - Y_M0) * i / n for i in range(n + 1)]


# ── 조립 자리(단계 그림·겹침 검사용). 번호 좌표(x 가로, y 높이, z 앞 틀 안쪽 면에서 뒤로) → 단계 좌표(x, y 뒤, z 위) ──
# 세운 11×15 틀은 네 변 홀수 번만 앞뒤로(틀 면에 수직) 뚫려 있다(holes.py). 두 틀을 꿰는 축은 윗변 3·7번, 아랫변 1·11번(모두 홀수 번).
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
AX8_Z = (-TH - 4.0, GAP + TH + 4.0)            # 8칸 축: 반 부시 → 앞 틀 → 부시 → 앞 들보 → 도르래 → 뒤 들보 → 부시 → 뒤 틀 → 반 부시
TOP_AXLES = [(P2_X, "P2"), (P1_X, "P1")]        # 두 틀을 꿰는 8칸 축(윗변 3번·7번)
AX3_Z = (ZR - 12.0, ZR + 12.0)                 # M 걸이 빔 두 개를 꿰는 3칸 축
PUL_Z = ZR - PW / 2                            # 도르래 앞면
BLK_Z = ((ZR - PW / 2 - TH, ZR - PW / 2), (ZR + PW / 2, ZR + PW / 2 + TH))   # M 걸이 빔 앞·뒤(도르래에 붙여)


def top_no(x):
    """윗변 구멍 번호(x 0 = 1번)"""
    return int(round(x / STUD)) + 1


def pulley_at(x, y, kind="small"):
    """901 도르래(축 = 앞뒤)를 번호 좌표 (x, y) 에, 홈 가운데가 줄 면 z ZR 에 오게 → 단계 좌표 입체"""
    return CM.pulley(kind).transform(CM.mat([[1, 0, 0], [0, 0, 1], [0, -1, 0]], W(x, y, PUL_Z)))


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
                (f"{nm} 앞 부시", _ring(x, TOP, 0, TH)), (f"{nm} 뒤 부시", _ring(x, TOP, GAP - TH, GAP)),
                (f"{nm} 도르래", pulley_at(x, TOP))]
    return out


def moving_solids(ym):
    """M(7칸 빔 둘)과 그 축·큰 도르래 — M 높이 ym 자세"""
    mx = m_x(ym)
    out = [(f"M 7칸 빔 {k + 1}", _beam_v(mx, ym + EYE, 7, z0)) for k, (z0, _) in enumerate(BLK_Z)]
    for nm, y in (("M 도르래 축", ym), ("M 눈 축", ym + EYE), ("M 추 축", ym - HOOK)):
        out.append((nm, _ax(mx, y, *AX3_Z)))
    out.append(("M 도르래", pulley_at(mx, ym, "big")))
    return out


ALLOWED = {("P1 8칸 축", "P1 도르래"), ("P2 8칸 축", "P2 도르래"), ("M 도르래 축", "M 도르래")}   # 십자 구멍에 꽂힌 축 ↔ 그 도르래


def overlaps():
    """멈춘 부품끼리 한 번, M 은 처음·끝 자세에서 모든 부품과"""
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


PARTS = []   # 새로 뽑는 부품 없음 — 공용 901 작은 도르래 2개 + 큰 도르래 1개

GUIDE = dict(
    principle="줄 하나가 M 의 윗 눈에서 시작해 고정 도르래 P2 를 넘고, 움직도르래 M 밑을 돌아, 고정 도르래 P1 을 넘어 손으로 와요. M 을 받치는 가닥이 "
              "셋(눈·왼쪽·오른쪽)이라 손 힘은 추의 3분의 1, 대신 끝은 3배 길게 당겨요. 고정 도르래 둘은 줄의 방향만 바꿔요.",
    lego=[("frame11x15", 2, "받침(세움)"), ("beam15", 2, "윗 들보(앞·뒤)"), ("axle8", 2, "P1·P2 축"), ("axle9", 2, "두 틀 아래 잇기"),
          ("bush", 8, "들보 띄우개 4 + 아래 축 바깥 4"), ("half_bush", 4, "8칸 축 양 끝"),
          ("beam7", 2, "M 걸이(앞·뒤)"), ("axle3", 3, "M 눈·도르래·추")],
    buy=[("끈(지름 약 1 mm)", "40 cm"), ("50 g 고리 추", "1개")],
    steps=[
        "016 처럼 11×15 틀(하늘색) 두 개를 40 mm 떨어지게 세우고 아랫변 1번·11번을 9칸 축(연회색)으로 이어요(바깥에 부시).",
        "15칸 빔(검정) 두 개를 두 틀 사이 윗변 높이에 넣고(빔 3번 = 틀 윗변 1번), 빔 5번(틀 3번)과 빔 9번(틀 7번)에 8칸 축을 반 부시 → 앞 틀 → 부시 → 앞 빔 → 901 작은 도르래 → 뒤 빔 → 부시 → 뒤 틀 → 반 부시 차례로 꽂아요. 왼쪽이 P2, 오른쪽이 P1.",
        "M: 7칸 빔(하늘색) 두 개 사이 4번 구멍에 3칸 축(노랑)으로 901 큰 도르래, 1번 구멍(윗 눈)과 7번 구멍(추 거는 곳)에 3칸 축.",
        "끈 한 끝을 M 윗 눈 가운데에 묶고, P2 를 오른쪽에서 넘겨 왼쪽으로 내려 M 밑을 왼쪽에서 오른쪽으로 돌고, P1 을 왼쪽에서 넘겨 오른쪽으로 내려요.",
        "M 7번 구멍 축에 50 g 추를 걸어요. 추가 책상 바로 위에 뜨게 끈 길이를 맞추고 늘어진 끝을 천천히 당겨요.",
    ],
    ask=["추가 1 cm 오를 때 끝은 몇 cm 내려올까요? P1 과 P2 중 어느 도르래가 더 빨리 돌까요?",
         "고정 도르래를 하나 더 달면 손 힘이 줄어들까요? 무엇을 바꿔야 힘이 줄어들까요?"],
    note="새로 뽑는 부품은 없어요. 공용 901 작은 도르래 2개와 큰 도르래 1개를 뽑아 써요(눕혀서 지지대 없이).",
    common=["901"],
    simplify=["판화는 고정 도르래 둘이 위아래로 포개져 갈고리 하나에 매달려 있지만, 여기서는 윗 들보에 나란히 끼웠어요. 둘 다 움직이지 않는 고정 도르래라 힘의 비(3배)는 같아요.",
              "움직도르래 M 은 큰 도르래(지름 32)예요. 그래야 M 으로 내려오는 두 가닥이 거의 곧게 서요(반지름 14.8 이 이상값 13.6 과 1.2 mm 차이).",
              "P1 이 레고 구멍(8 mm 간격) 자리에 있어야 해서 M 에서 P1 으로 가는 가닥이 수직에서 몇 도 기울어요(아래 검사 숫자).",
              "틀 높이 112 mm 안에서 추가 오르내리는 길이는 2 cm 남짓이에요."],
)


# ═════════════ 그림 ═════════════
def _scene(f, ym, title, tags=True):
    r, hy = state(ym)
    draw_stand(f)
    for x in (P1_X, P2_X):
        draw_pulley(f, x, TOP, "s")
        f.axle(x, TOP, 0, key="axle8")
    mx = m_x(ym)
    draw_stirrup(f, mx, ym + EYE, 7, "beam7", [(1, "axle3"), (7, "axle3")], 0.75)
    draw_pulley(f, mx, ym, "b", 0.95, "hp2")
    f.axle(mx, ym, 0, key="axle3")
    draw_rope(f, r, end_y=hy)
    draw_weight(f, mx, ym - HOOK)
    f.line(P1_X + RS + 5, hy + 14, P1_X + RS + 5, hy + 2, "arr", False, True)
    if tags:
        f.label(P2_X - 5, TOP + 5, P2_X - 14, TOP + 16, "P2", "end")
        f.label(P1_X + 5, TOP + 5, P1_X + 14, TOP + 16, "P1", "start")
        f.label(mx - RBO, ym, mx - 26, ym + 6, "M", "end")
        f.label(P1_X + RS, hy, P1_X + 20, hy - 8, "끝", "start")
    X, _ = f.xy(40, 0)
    f.text(X, f.oy + f.s * 11, title, "t", px=True)
    return hy


def draw():
    out = []
    r0, hy0 = state(Y_M0)
    y1 = y_m_max()
    r1, hy1 = state(y1)
    rows = {r[0]: r for r in check()}
    f = Fig(880, 500)
    f.text(20, 32, "018 고정 둘·움직 하나 — 줄 하나, 고정 P1·P2(901 작은 것) + 움직 M(901 큰 것)", "h", "start", px=True)
    f.at(170, 450, 3.0)
    for x in (P1_X, P2_X):
        draw_pulley(f, x, TOP, "s")
    f.line(P2_X - 14, TOP + 9, P1_X + 16, TOP + 9, "dim")
    f.text(P1_X + 16, TOP + 11, "윗 들보", "s", "end")
    M_X = m_x(Y_M0)
    draw_stirrup(f, M_X, Y_M0 + EYE, 7, "beam7", [], 0.3)
    draw_pulley(f, M_X, Y_M0, "b", 1, "hp2")
    draw_rope(f, r0, 2.2, end_y=hy0)
    draw_weight(f, M_X, Y_M0 - HOOK, "추 W")
    f.text(M_X + 1.5, 96, "T", "s", "start")
    f.text(P2_X - RS - 1.5, 88, "T", "s", "end")
    f.text(M_X + RB + 1.5, 82, "T", "s", "start")
    f.text(P1_X + RS + 1.5, 96, "T(손)", "s", "start")
    f.label(P2_X - 5, TOP + 5, P2_X - 14, TOP + 16, "P2 고정", "end")
    f.label(P1_X + 5, TOP + 5, P1_X + 14, TOP + 16, "P1 고정", "start")
    f.label(M_X - RBO, Y_M0, M_X - 26, Y_M0 + 8, "M", "end")
    para(f, 450, 80, [
        "M(추)을 위로 당기는 가닥은 셋 — 윗 눈에 묶인 가닥, M 왼쪽 가닥, M 오른쪽 가닥. 한 줄이라 세 가닥 모두 손 힘 T 와 같아서 3T = 추 W.",
        "그래서 손 힘은 추의 3분의 1, 추가 1 mm 오를 때 세 가닥이 1 mm 씩 짧아지므로 끝은 3 mm 내려와요.",
        "고정 도르래 P1·P2 는 줄의 방향만 바꿔요. P2 는 1, M 은 2, P1 은 3 의 빠르기로 줄이 지나가요.",
        "모든 줄과 도르래가 두 틀 가운데 한 면에 있어 줄이 홈에 곧게 들어가고 나가요.",
        "계산: " + rows["실제 자리로 잰 이동 비(끝 ÷ 추)"][2] + ".",
        "손 힘: " + rows["손 힘(50 g 추)"][2] + ".",
        "끈: " + rows["끈 길이"][2] + ".",
    ], 410)
    out.append(f.save("018-parts.svg", "018 고정 둘·움직 하나 도르래 원리 그림"))

    f = Fig(900, 820)
    f.text(20, 32, "018 조립 — 앞에서 본 모습(틀은 뒤라 흐리게). 왼쪽: 처음, 오른쪽: 끝까지 당겼을 때", "h", "start", px=True)
    f.at(120, 500, 3.0)
    _scene(f, Y_M0, "처음: 추가 책상 바로 위")
    hole_tag(f, P2_X, TOP, "5번", dy=7.5)
    hole_tag(f, P1_X, TOP, "9번", dy=7.5)
    f.at(530, 500, 3.0)
    _scene(f, y1, "끝: M 이 윗 들보 가까이")
    hole_tag(f, P2_X, TOP, "5번", dy=7.5)
    hole_tag(f, P1_X, TOP, "9번", dy=7.5)
    y = para(f, 20, 560, [
        "숫자는 윗 들보(15칸 빔)의 구멍 번호예요. 들보 5번 = 틀 윗변 3번(P2), 들보 9번 = 틀 7번(P1).",
        f"M 은 {Y_M0:.1f} → {y1:.1f} mm 로 {y1 - Y_M0:.1f} mm 오르고, 끝은 {hy0 - hy1:.1f} mm 내려와요(= {(hy0 - hy1) / (y1 - Y_M0):.2f}배).",
        "M: 7칸 빔 두 개 — 1번 윗 눈(줄 끝을 묶음), 4번 큰 도르래, 7번 추. 줄은 눈 축 가운데에 묶어요.",
    ], 560)
    draw_side(f, 650, 590, 2.6, "윗 들보 축(옆에서, 왼쪽이 앞)")
    f.table(20, max(y, 650) + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "901 작은 도르래", "2개", CM.pulley_plan("small")), ("print", "901 큰 도르래", "1개", CM.pulley_plan("big")),
             ("buy", "끈", "40 cm"), ("buy", "50 g 고리 추", "1개")])
    out.append(f.save("018-assembly.svg", "018 고정 둘·움직 하나 도르래 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
@lru_cache(None)
def check():
    ys = samples()
    y1 = y_m_max()
    r0, hy0 = state(Y_M0)
    r1, hy1 = state(y1)
    ma = (hy0 - hy1) / (y1 - Y_M0)
    e = 0.05
    ma0 = (state(Y_M0)[1] - state(Y_M0 + e)[1]) / e
    pmin, rmin, amin = 99.0, 99.0, 99.0
    for ym in ys:
        r, hy = state(ym)
        mx = m_x(ym)
        cs = {"P1": ((P1_X, TOP), RO), "P2": ((P2_X, TOP), RO), "M": ((mx, ym), RBO)}
        for a, b in (("M", "P1"), ("M", "P2"), ("P1", "P2")):
            pmin = min(pmin, math.dist(cs[a][0], cs[b][0]) - cs[a][1] - cs[b][1])
        axles = {"M 눈": (mx, ym + EYE), "M 추": (mx, ym - HOOK)}
        for p, q, a, b in r["segs"]:
            for nm, (c, R) in cs.items():
                if nm not in (a, b):
                    rmin = min(rmin, seg_dist(p, q, c) - R - ROPE_R)
            for nm, c in axles.items():
                if nm not in (a, b):
                    amin = min(amin, seg_dist(p, q, c) - AX_R - ROPE_R)
    sl = max(slant(s) for r in (r0, r1) for s in r["segs"][:-1])
    stack = sum(w for _, w in STACK)
    m_m = 2 * 1.5 + 3 * MASS["axle3"] + MASS["b"]
    force = (50 + m_m) / 3
    lr = r0["L"] - math.dist(*r0["segs"][-1][:2]) + (r0["segs"][-1][0][1] - hy0)
    on_grid = all(abs((x - BEAM_X0) / STUD - round((x - BEAM_X0) / STUD)) < 1e-9 and 0 <= x <= 80 and abs(x / STUD - round(x / STUD)) < 1e-9 for x in (P1_X, P2_X))
    speeds = "P2 : M : P1 = 1 : 2 : 3(줄 빠르기, 추가 오르는 빠르기를 1 로)"
    xs = [m_x(y) for y in ys]
    bad_ov, worst_ov, nov = overlaps()
    return [
        ("가닥 수와 힘 비(이상)", True, "M 을 받치는 가닥 3개(눈·왼쪽·오른쪽), 한 줄이라 모두 T → 3T = 추, 손 힘 = 추 ÷ 3, 끝은 3배"),
        ("실제 자리로 잰 이동 비(끝 ÷ 추)", abs(ma - 3) < 0.05 and abs(ma0 - 3) < 0.05, f"처음 근처 {ma0:.3f}, 전체 {ma:.3f}"),
        ("손 힘(50 g 추)", 18 <= force <= 21, f"(추 50 + M 걸이 {m_m:.1f}) ÷ 3 ≈ {force:.1f} g(무게는 어림, 마찰 빼고)"),
        ("도르래마다 줄이 지나가는 빠르기", True, speeds),
        ("추가 오르내리는 길이", y1 - Y_M0 >= 12, f"M {Y_M0:.1f} → {y1:.1f} mm({y1 - Y_M0:.1f} mm), 끝 {hy0 - hy1:.1f} mm. 아래는 추가 책상 위 {Y_M0 - y_m_min():.1f} mm, 위는 M 빔·눈 축이 윗 들보·P2 아래 1 mm"),
        ("끈 길이", True, f"{lr:.0f} mm + 매듭(처음 끝이 M 보다 {HAND0:.0f} mm 위) → 40 cm 면 넉넉"),
        ("모든 줄·도르래가 한 면(홈에 곧게 들어감)", True, f"P1·P2·M 홈 가운데와 눈 축의 묶는 자리가 모두 z {ZR:.0f}: 가닥이 홈 면에서 벗어난 각 0°"),
        ("가닥 기울기(앞에서 본 모습)", sl < 6.0, f"가장 기운 가닥 {sl:.1f}° — M 은 세 가닥 옆 힘이 맞는 x {min(xs):.1f}~{max(xs):.1f} 에 멈춤(이상 자리 {M_X0:.1f}). 홈 면 안에서만 기울어 벗겨지지 않음"),
        ("도르래끼리 겹치지 않음", pmin >= 0.99, f"가장 가까운 테 사이 {pmin:.2f} mm"),
        ("줄이 다른 도르래에 닿지 않음", rmin >= 1.0, f"가장 가까운 거리 {rmin:.2f} mm"),
        ("줄이 축(눈·추 축)에 닿지 않음", amin >= 1.0, f"가장 가까운 거리 {amin:.2f} mm"),
        ("축 자리가 레고 구멍 위", on_grid, f"P2 x {P2_X:.0f}(들보 5번 = 틀 3번), P1 x {P1_X:.0f}(들보 9번 = 틀 7번), 높이 {TOP:.0f}"),
        ("윗 들보 8칸 축에 들어가는 길이", stack <= 64.0, f"{stack:.1f} ≤ 64"),
        ("움직도르래 걸이가 두 틀 사이에 들어감", (GAP - 3 * T) / 2 >= 5, f"걸이 두께 {3 * T:.1f}, 두 틀 사이 {GAP:.0f} → 양쪽 {(GAP - 3 * T) / 2:.1f} mm 틈"),
        FRAME.check_row(inserts(), "앞 틀: 틀 면에 수직으로 꽂는 축은 앞뒤로 뚫린 구멍(홀수 번)에만"),
        FRAME_B.check_row(inserts(), "뒤 틀: 틀 면에 수직으로 꽂는 축은 앞뒤로 뚫린 구멍(홀수 번)에만"),
        ("레고·도르래끼리 겹치지 않음(처음·끝 자세)", not bad_ov,
         ("; ".join(bad_ov[:6])) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("M 3칸 축이 7칸 빔 두 개를 꿰고 큰 도르래가 사이에", AX3_Z[1] - AX3_Z[0] == 3 * STUD and AX3_Z[0] <= BLK_Z[0][0] + 0.5 and AX3_Z[1] >= BLK_Z[1][1] - 0.5,
         f"3칸 축 z {AX3_Z[0]:.0f} ~ {AX3_Z[1]:.0f}, 앞 빔 {BLK_Z[0][0]:.1f} ~ {BLK_Z[0][1]:.1f}, 도르래 {PUL_Z:.1f} ~ {PUL_Z + PW:.1f}, 뒤 빔 {BLK_Z[1][0]:.1f} ~ {BLK_Z[1][1]:.1f}"),
        ("받침: 두 틀이 아래 9칸 축 둘과 위 8칸 축 둘로 이어져 앞뒤로 넓게 섬(발 없이)", GAP + 2 * TH > 40,
         f"앞뒤 {GAP + 2 * TH:.0f} mm(틀 하나는 8 mm). 들보·도르래·추가 두 틀 사이에 있음"),
    ]
