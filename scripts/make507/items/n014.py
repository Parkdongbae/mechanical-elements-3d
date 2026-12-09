# 014 복활차(블록과 태클) — 위 블록(고정) 도르래 4개, 아래 블록(움직임) 도르래 4개를 줄 하나가 번갈아 지난다. 이득 8배.
# 줄 끝은 위(들보 걸이)에 묶고 아래·위를 번갈아 감아 마지막에 위에서 내려온다 → 아래 블록을 받치는 가닥 8개.
# 손 힘은 짐의 1/8, 당기는 끝은 8배 움직인다(아래 블록 도르래 수 × 2).
# 설계표: docs/mm507-sheets/014.md (블록 하나에 도르래 4개, 가닥 8개, 아래 블록 d 오르면 끝은 8d)
# 새 출력 부품 없음: 901 작은 도르래 9개(위 4 + 방향 바꾸개 1 + 아래 4) + 상자 부품.
# 901 은 십자 구멍이라 축과 함께 돈다. 한 축에 도르래 넷을 꿰면 넷이 같은 빠르기로 돌아 줄이 미끄러지므로(가닥마다 빠르기가 1·2·…·8 배로 다름),
# 도르래마다 따로 3칸 축에 끼워 한 면에 나란히 놓았다(책의 「한 축에 도르래 여러 개」 대신 「한 면에 나란히」).
# 틀 구멍(Studio 부품 자료 39790): 11×15 틀은 네 변 홀수 번만 틀 면에 수직(세운 틀에서는 앞뒤)으로 뚫려 있고 짝수 번은 옆 구멍이다.
# 그래서 두 틀을 꿰는 8칸 축은 윗변 1번·7번(T0·T2)에만 두고, 윗변 4번·10번 자리의 T1·T3 은 T4·걸이처럼 윗 들보 두 개에만 3칸 축으로 단다.
# 윗 들보는 8칸 축 둘과 부시로 두 틀 사이에 잡히고, 도르래 자리·줄 길·가닥 수는 그대로다.
import math
from functools import lru_cache

import common as CM
import holes as HOL
import solids as SOL
from draw import *  # noqa: F401,F403

NO = 14
NAME = "복활차 (블록과 태클)"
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
T_X = [beam_x(i) for i in (3, 6, 9, 12)]   # 위 블록 도르래 0, 24, 48, 72 = 들보 3·6·9·12번(틀 윗변 1·4·7·10번 자리)
T8 = (0, 2)                                # 두 틀을 꿰는 8칸 축: T0·T2(틀 윗변 1·7번, 앞뒤로 뚫린 구멍). T1·T3 은 들보에만 3칸 축
T4_X = beam_x(15)                          # 96: 방향 바꾸개(들보에만 3칸 축) — 끝이 아래 블록 오른쪽 추를 비켜 내려오게
TIE_X = beam_x(1)                          # -16: 줄 끝 묶는 걸이(들보에만 3칸 축)
B_HOLES = (3, 6, 9, 12)                    # 아래 블록(15칸 빔 두 개) 도르래 구멍
W_HOLES = (1, 14)                          # 아래 블록 추 거는 구멍(양 끝, 도르래 가운데에서 같은 거리)
X0_IDEAL = T_X[0] - 12.0 - 16.0            # 아래 블록 1번 구멍 x(이상: 아래 도르래가 위 도르래 사이 가운데)


def blk(x0, i):
    return x0 + STUD * (i - 1)


def rope_t(yb, x0):
    el = [(TIE_X, TOP, 0, 1, "걸이")]
    for k in range(4):
        el.append((blk(x0, B_HOLES[k]), yb, RS, 1, f"B{k}"))
        el.append((T_X[k], TOP, RS, -1, f"T{k}"))
    el += [(T4_X, TOP, RS, -1, "T4"), (T4_X + RS, -500.0, 0, 1, "끝")]
    return rope(el)


@lru_cache(None)
def x0_of(yb):
    """아래 블록이 멈추는 x: 블록에 걸린 가닥 8개(모두 같은 힘)의 옆 힘 합이 0"""
    def fx(x0):
        sg = rope_t(yb, x0)["segs"][:8]
        tot = 0.0
        for p, q, a, b in sg:
            if a.startswith("B"):   # 블록 쪽 끝 → 위쪽 끝
                lo, hi = p, q
            else:
                lo, hi = q, p
            tot += (hi[0] - lo[0]) / math.dist(lo, hi)
        return tot
    return bisect(fx, X0_IDEAL - 8, X0_IDEAL + 8)


def y_b_min():
    w_right = blk(X0_IDEAL, W_HOLES[1])
    near_axle = abs(w_right - 80) < WEIGHT_D / 2 + 4.6        # 오른쪽 추가 아래 9칸 축(부시 반지름 3.6) 위로 지나가야 함
    return max(TABLE + 2.0, (3.6 + 1.0) if near_axle else -99) + WEIGHT_H


Y_B0 = math.ceil(y_b_min() * 2) / 2
SLANT_MAX = 5.0


@lru_cache(None)
def y_b_max():
    """위 도르래와 1 mm, 블록 빔이 윗 들보와 1 mm, 가장 기운 가닥 5° 가운데 가장 낮은 것"""
    def ok(yb):
        x0 = x0_of(yb)
        bs = [(blk(x0, i), yb) for i in B_HOLES]
        if min(math.dist(b, (t, TOP)) for b in bs for t in T_X + [T4_X]) - 2 * RO < 1.0:
            return False
        if yb + 3.6 > TOP - 3.6 - 1.0:
            return False
        r = rope_t(yb, x0)
        return max(slant(s) for s in r["segs"][:8]) <= SLANT_MAX
    lo, hi = Y_B0, TOP
    for _ in range(50):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if ok(m) else (lo, m)
    return lo


R0 = rope_t(Y_B0, x0_of(Y_B0))
HAND0 = 70.0
TOTAL = R0["L"] - math.dist(*R0["segs"][-1][:2]) + (R0["segs"][-1][0][1] - HAND0)


def state(yb):
    x0 = x0_of(yb)
    r = rope_t(yb, x0)
    return x0, r, hand_y(r, T4_X + RS, TOTAL)


def samples(n=24):
    y1 = y_b_max()
    return [Y_B0 + (y1 - Y_B0) * i / n for i in range(n + 1)]


# ── 조립 자리(단계 그림·겹침 검사용). 번호 좌표(x 가로, y 높이, z 앞 틀 안쪽 면에서 뒤로) → 단계 좌표(x, y 뒤, z 위) ──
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
AX3_Z = (ZR - 12.0, ZR + 12.0)                 # 3칸 축(들보 두 개·아래 블록 빔 두 개에 걸침)
PUL_Z = ZR - PW / 2                            # 도르래 앞면
BLK_Z = ((ZR - PW / 2 - TH, ZR - PW / 2), (ZR + PW / 2, ZR + PW / 2 + TH))   # 아래 블록 빔 앞·뒤(도르래에 붙여)


def pulley_at(x, y):
    """901 작은 도르래(축 = 앞뒤)를 번호 좌표 (x, y) 에, 홈 가운데가 줄 면 z ZR 에 오게 → 단계 좌표 입체"""
    return CM.pulley("small").transform(CM.mat([[1, 0, 0], [0, 0, 1], [0, -1, 0]], W(x, y, PUL_Z)))


def inserts():
    """틀 구멍에 꽂는 것(앞 틀·뒤 틀 같음): (이름, 자리, 꽂는 방향)"""
    return [("T0 8칸 축", ("윗변", 1), "y"), ("T2 8칸 축", ("윗변", 7), "y"), ("아래 9칸 축 왼쪽", ("아랫변", 1), "y"),
            ("아래 9칸 축 오른쪽", ("아랫변", 11), "y")]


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


@lru_cache(None)
def static_solids():
    out = [("앞 틀", SOL.frame(FRAME)), ("뒤 틀", SOL.frame(FRAME_B))]
    for x in FOOT_X:
        out += [(f"9칸 축 x{x:.0f}", _ax(x, 0, *AX9_Z)), (f"앞 바깥 부시 x{x:.0f}", _ring(x, 0, -2 * TH, -TH)),
                (f"뒤 바깥 부시 x{x:.0f}", _ring(x, 0, GAP + TH, GAP + 2 * TH))]
    out += [(f"윗 들보 {k + 1}", _beam_h(BEAM_X0, TOP, 15, z0)) for k, (z0, _) in enumerate(GIRDER_Z)]
    for k, x in enumerate(T_X):
        if k in T8:
            out += [(f"T{k} 8칸 축", _ax(x, TOP, *AX8_Z)), (f"T{k} 앞 반 부시", _ring(x, TOP, -TH - 4, -TH)),
                    (f"T{k} 뒤 반 부시", _ring(x, TOP, GAP + TH, GAP + TH + 4)),
                    (f"T{k} 앞 부시", _ring(x, TOP, 0, TH)), (f"T{k} 뒤 부시", _ring(x, TOP, GAP - TH, GAP))]
        else:
            out.append((f"T{k} 3칸 축", _ax(x, TOP, *AX3_Z)))
        out.append((f"T{k} 도르래", pulley_at(x, TOP)))
    out += [("T4 3칸 축", _ax(T4_X, TOP, *AX3_Z)), ("T4 도르래", pulley_at(T4_X, TOP)), ("걸이 3칸 축", _ax(TIE_X, TOP, *AX3_Z))]
    return out


def moving_solids(yb):
    x0 = x0_of(yb)
    out = [(f"아래 블록 빔 {k + 1}", _beam_h(x0, yb, 15, z0)) for k, (z0, _) in enumerate(BLK_Z)]
    for k, i in enumerate(B_HOLES):
        out += [(f"B{k} 3칸 축", _ax(blk(x0, i), yb, *AX3_Z)), (f"B{k} 도르래", pulley_at(blk(x0, i), yb))]
    out += [(f"추 축 {i}번", _ax(blk(x0, i), yb, *AX3_Z)) for i in W_HOLES]
    return out


def _allowed(a, b):
    """십자 구멍에 꽂힌 축 ↔ 그 도르래(같은 이름 머리)"""
    ha, hb = a.split()[0], b.split()[0]
    return ha == hb and ("도르래" in a or "도르래" in b) and ("축" in a or "축" in b)


def overlaps():
    """멈춘 부품끼리 한 번, 아래 블록은 가장 낮은·높은 자세에서 모든 부품과"""
    st = static_solids()
    bad, worst, n = [], 0.0, 0

    def one(a, ma, b, mb, tag=""):
        nonlocal worst, n
        if _allowed(a, b):
            return
        v, hit = SOL.overlap(ma, mb)
        n += 1
        worst = max(worst, v)
        if hit:
            bad.append(f"{a}↔{b}{tag} {v:.2f}")
    for i in range(len(st)):
        for j in range(i + 1, len(st)):
            one(*st[i], *st[j])
    for yb, tag in ((Y_B0, "(낮은 자세)"), (y_b_max(), "(높은 자세)")):
        mv_ = moving_solids(yb)
        for i in range(len(mv_)):
            for j in range(i + 1, len(mv_)):
                one(*mv_[i], *mv_[j], tag)
            for q in st:
                one(*mv_[i], *q, tag)
    return bad, worst, n


PARTS = []   # 새로 뽑는 부품 없음 — 공용 901 작은 도르래 9개

GUIDE = dict(
    principle="줄 하나가 위 블록과 아래 블록의 도르래를 번갈아 지나요. 아래 블록을 받치는 줄이 8가닥이고 모두 손 힘과 같은 힘이라, 추 무게를 8가닥이 나눠 들어요. "
              "그래서 손 힘은 8분의 1, 대신 아래 블록이 1 cm 오를 때 8가닥이 1 cm 씩 짧아지니 끝은 8 cm 당겨야 해요. 도르래마다 줄이 지나가는 빠르기가 달라서 도르래가 서로 다른 빠르기로 돌아요.",
    lego=[("frame11x15", 2, "받침(세움)"), ("beam15", 4, "윗 들보 2 + 아래 블록 2"), ("axle8", 2, "T0·T2 축(두 틀을 꿰어 들보를 잡음)"), ("axle9", 2, "두 틀 아래 잇기"),
          ("bush", 8, "들보 띄우개 4 + 아래 축 바깥 4"), ("half_bush", 4, "8칸 축 양 끝"), ("axle3", 10, "T1·T3·T4·걸이·아래 도르래 4·추 2")],
    buy=[("끈(지름 약 1 mm)", "1.2 m"), ("50 g 고리 추", "2개")],
    steps=[
        "016 처럼 11×15 틀(하늘색) 두 개를 40 mm 떨어지게 세우고 아랫변 1번·11번을 9칸 축(연회색)으로 이어요(바깥에 부시).",
        "윗 들보: 15칸 빔(검정) 두 개를 두 틀 사이 윗변 높이에 넣어요(빔 3번 = 틀 윗변 1번). 틀 윗변 1번·7번(앞뒤로 뚫린 구멍, 빔 3·9번)에 8칸 축(검정) → 반 부시·앞 틀·부시·앞 빔·901 작은 도르래·뒤 빔·부시·뒤 틀·반 부시. "
        "빔 6·12번(T1·T3, 틀 윗변 4·10번은 옆 구멍이라 틀에는 꽂지 않음)과 15번(T4)에는 3칸 축(노랑)을 빔 두 개에만 꽂고 가운데에 901 작은 도르래, 빔 1번(걸이)에는 3칸 축만.",
        "아래 블록: 15칸 빔 두 개를 마주 대고 3·6·9·12번 구멍에 3칸 축으로 901 작은 도르래를 하나씩 끼워요. 1번과 14번 구멍에는 추를 걸 3칸 축.",
        "끈 한 끝을 윗 들보 1번 걸이 축에 묶고, 아래 B0 → 위 T0 → B1 → T1 → B2 → T2 → B3 → T3 차례로 왼쪽에서 들어가 감아요(아래는 밑으로, 위는 위로). T3 에서 T4 위를 지나 오른쪽으로 내려요.",
        "아래 블록 1번·14번 축에 50 g 추를 하나씩 걸어요. 늘어진 끝을 천천히 당기며 블록이 1 cm 오를 때 끝이 얼마나 내려오는지 재 봐요.",
    ],
    ask=["아래 블록이 1 cm 오를 때 끝은 몇 cm 당겨야 할까요? 줄 가닥을 세어 보세요.",
         "T0 과 T3 중 어느 도르래가 더 빨리 돌까요? 도르래 넷을 한 축에 꿰면 무슨 일이 생길까요?"],
    note="새로 뽑는 부품은 없어요. 공용 901 작은 도르래 9개를 뽑아 써요(눕혀서 지지대 없이).",
    common=["901"],
    simplify=["책의 블록은 도르래 넷이 한 축에 따로 돌게 끼워져 있지만, 901 은 십자 구멍이라 축과 함께 돌아요. 그래서 도르래마다 자기 3칸 축(또는 8칸 축)에 끼워 한 면에 나란히 놓았어요. 가닥 수(8)와 힘의 비는 같아요.",
              "끝이 아래 블록의 오른쪽 추와 부딪치지 않게, 위 블록 오른쪽 끝에 방향만 바꾸는 도르래(T4)를 하나 더 달았어요. 고정 도르래라 힘의 비는 바뀌지 않아요.",
              "틀 윗변 4·10번은 옆 구멍이라 T1·T3 은 두 틀을 꿰지 않고 윗 들보 두 개에만 3칸 축으로 달았어요(들보는 T0·T2 의 8칸 축이 잡아요).",
              "판화의 공 모양 추 대신 아래 블록 양 끝에 50 g 고리 추 두 개를 걸어요(가운데는 도르래 자리라 축을 꽂을 수 없어요).",
              "레고 구멍이 8 mm 간격이라 위·아래 도르래 사이가 24 mm 이고, 가닥이 수직에서 조금 기울어요(아래 검사 숫자)."],
)


# ═════════════ 그림 ═════════════
def _scene(f, yb, title, tags=True):
    x0, r, hy = state(yb)
    draw_stand(f, n_top=False)
    g, pts = beam(15, BEAM_X0, TOP, 0)
    hole_numbers(f, pts, dy=-11.5, every=3)
    for k, x in enumerate(T_X):
        draw_pulley(f, x, TOP, "s")
        f.axle(x, TOP, 0, key="axle8" if k in T8 else "axle3")
    draw_pulley(f, T4_X, TOP, "s")
    f.axle(T4_X, TOP, 0, key="axle3")
    f.lego(Point(TIE_X, TOP).buffer(3.0, 32), "axle3", 1.0, 0.8)
    gb, bpts = beam(15, x0, yb, 0)
    f.lego(gb, "beam15", 0.75)
    for i in B_HOLES:
        draw_pulley(f, blk(x0, i), yb, "s", 0.95, "hp2")
        f.axle(blk(x0, i), yb, 0, key="axle3")
    for i in W_HOLES:
        f.axle(blk(x0, i), yb, 0, key="axle3")
        draw_weight(f, blk(x0, i), yb)
    vis = max(hy, 6.0)          # 끝은 책상 아래로 못 내려가니 앞으로 당겨 빼요(그림은 책상 높이에서 자름)
    draw_rope(f, r, end_y=vis)
    f.line(T4_X + RS + 5, vis + 14, T4_X + RS + 5, vis + 2, "arr", False, True)
    if tags:
        f.label(TIE_X, TOP + 3, TIE_X - 6, TOP + 16, "걸이", "end")
        f.label(T4_X + 5, TOP + 5, T4_X + 10, TOP + 16, "T4", "start")
        f.label(T4_X + RS, vis, T4_X + 12, vis + 22, "끝" if hy >= 6 else "끝(앞으로 당겨 뺌)", "start")
    X, _ = f.xy(40, 0)
    f.text(X, f.oy + f.s * 11, title, "t", px=True)
    return x0, hy


def draw():
    out = []
    x00, r0, hy0 = state(Y_B0)
    y1 = y_b_max()
    x01, r1, hy1 = state(y1)
    rows = {r[0]: r for r in check()}
    f = Fig(900, 470)
    f.text(20, 32, "014 복활차 — 위 블록 4 + 아래 블록 4 도르래(공용 901 작은 것), 가닥 8개", "h", "start", px=True)
    f.at(110, 400, 2.6)
    for x in T_X + [T4_X]:
        draw_pulley(f, x, TOP, "s")
    gb, _ = beam(15, x00, 90, 0)
    f.lego(gb, "beam15", 0.3)
    rr = rope_t(90, x00)
    for i in B_HOLES:
        draw_pulley(f, blk(x00, i), 90, "s", 1, "hp2")
    for i in W_HOLES:
        draw_weight(f, blk(x00, i), 90, "W/2")
    draw_rope(f, rr, 2.0, end_y=60)
    for k, (p, q, a, b) in enumerate(rr["segs"][:8]):
        mx, my = (p[0] + q[0]) / 2, (p[1] + q[1]) / 2
        f.text(mx, my - 2 + (k % 2) * 6, f"{k + 1}", "hn")
    f.text(T4_X + RS + 2, 70, "T(손)", "s", "start")
    f.text(TIE_X - 2, 120, "걸이", "s", "end")
    f.text(40, 128, "위 블록(고정)", "s")
    f.text(40, 70, "아래 블록(움직임)", "s")
    para(f, 470, 80, [
        "아래 블록을 받치는 가닥은 파란 숫자 1~8, 모두 여덟 가닥이에요. 한 줄이라 모든 가닥의 힘이 손 힘 T 와 같아서 8T = 추 무게 W.",
        "그래서 손 힘은 W ÷ 8. 블록이 1 mm 오르면 여덟 가닥이 1 mm 씩 짧아지므로 끝은 8 mm 내려와요.",
        "도르래마다 줄이 지나가는 빠르기: 아래 B0·B1·B2·B3 은 1·3·5·7, 위 T0~T3 은 2·4·6·8(블록이 오르는 빠르기를 1 로). 그래서 도르래마다 따로 돌아야 해요.",
        "모든 줄과 도르래가 두 틀 가운데 한 면에 있어 줄이 홈에 곧게 들어가고 나가요.",
        "계산: " + rows["실제 자리로 잰 이동 비(끝 ÷ 추)"][2] + ".",
        "손 힘: " + rows["손 힘(50 g 추 2개)"][2] + ".",
    ], 410)
    out.append(f.save("014-parts.svg", "014 복활차 원리 그림"))

    f = Fig(940, 840)
    f.text(20, 32, "014 조립 — 앞에서 본 모습(틀은 뒤라 흐리게). 왼쪽: 처음, 오른쪽: 끝까지 당겼을 때", "h", "start", px=True)
    f.at(115, 500, 2.6)
    _scene(f, Y_B0, "처음: 오른쪽 추가 아래 축 바로 위")
    f.at(545, 500, 2.6)
    _scene(f, y1, "끝: 가닥이 5° 까지 기울 때")
    y = para(f, 20, 560, [
        "윗 들보 숫자는 15칸 빔 구멍 번호예요. 3·6·9·12번에 T0~T3(3·9번 = 틀 윗변 1·7번은 8칸 축으로 두 틀까지, 6·12번은 들보에만 3칸 축), 1번에 걸이 축, 15번에 T4.",
        f"아래 블록은 {Y_B0:.1f} → {y1:.1f} mm 로 {y1 - Y_B0:.1f} mm 오르고, 끝은 {hy0 - hy1:.0f} mm 내려와요(= {(hy0 - hy1) / (y1 - Y_B0):.2f}배).",
        "아래 블록: 15칸 빔 두 개 사이 3·6·9·12번에 도르래, 1·14번에 추. 블록은 가닥 힘이 맞는 자리에 저절로 멈춰요.",
    ], 560)
    draw_side(f, 660, 600, 2.6, "위 도르래 축(옆에서, 왼쪽이 앞)")
    f.table(20, max(y, 660) + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "901 작은 도르래", "9개", CM.pulley_plan("small")), ("buy", "끈", "1.2 m"), ("buy", "50 g 고리 추", "2개")])
    out.append(f.save("014-assembly.svg", "014 복활차 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
@lru_cache(None)
def check():
    ys = samples()
    y1 = y_b_max()
    x00, r0, hy0 = state(Y_B0)
    x01, r1, hy1 = state(y1)
    ma = (hy0 - hy1) / (y1 - Y_B0)
    e = 0.05
    ma0 = (state(Y_B0)[2] - state(Y_B0 + e)[2]) / e
    pmin, rmin, amin, smin = 99.0, 99.0, 99.0, 99.0
    for yb in ys:
        x0, r, hy = state(yb)
        cs = {f"T{k}": (T_X[k], TOP) for k in range(4)}
        cs["T4"] = (T4_X, TOP)
        cs.update({f"B{k}": (blk(x0, B_HOLES[k]), yb) for k in range(4)})
        names = list(cs)
        for i in range(len(names)):
            for j in range(i + 1, len(names)):
                pmin = min(pmin, math.dist(cs[names[i]], cs[names[j]]) - 2 * RO)
        axles = {"걸이": (TIE_X, TOP), "추1": (blk(x0, W_HOLES[0]), yb), "추14": (blk(x0, W_HOLES[1]), yb)}
        segs = r["segs"]
        for p, q, a, b in segs:
            qq = (q[0], max(q[1], hy)) if b == "끝" else q
            for nm, c in cs.items():
                if nm not in (a, b):
                    rmin = min(rmin, seg_dist(p, qq, c) - RO - ROPE_R)
            for nm, c in axles.items():
                if nm not in (a, b):
                    amin = min(amin, seg_dist(p, qq, c) - AX_R - ROPE_R)
        # 이웃 가닥끼리(같은 면)
        for i in range(len(segs) - 1):
            for j in range(i + 1, len(segs)):
                p, q = segs[i][:2]
                u, v = segs[j][:2]
                if j == i + 1 or segs[j][3] == "끝":
                    continue
                d = min(seg_dist(p, q, u), seg_dist(p, q, v), seg_dist(u, v, p), seg_dist(u, v, q))
                smin = min(smin, d - 2 * ROPE_R)
        # 끝 줄 ~ 오른쪽 추
        wr = blk(x0, W_HOLES[1])
        rmin = min(rmin, abs(T4_X + RS - wr) - WEIGHT_D / 2 - ROPE_R)
    sl = max(slant(s) for s in r1["segs"][:8])
    sl0 = max(slant(s) for s in r0["segs"][:8])
    m_blk = 2 * 3.2 + 6 * MASS["axle3"] + 4 * MASS["s"]
    force = (100 + m_blk) / 8
    lr = r0["L"] - math.dist(*r0["segs"][-1][:2]) + (r0["segs"][-1][0][1] - hy0)
    on_grid = all(abs((x - BEAM_X0) / STUD - round((x - BEAM_X0) / STUD)) < 1e-9 for x in T_X + [T4_X, TIE_X]) and all(abs(x / STUD - round(x / STUD)) < 1e-9 and 0 <= x <= 80 for x in T_X)
    stack = sum(w for _, w in STACK)
    bad_ov, worst_ov, nov = overlaps()
    sym = abs((blk(0, W_HOLES[0]) + blk(0, W_HOLES[1])) / 2 - sum(blk(0, i) for i in B_HOLES) / 4)
    return [
        ("가닥 수와 힘 비(이상)", True, "아래 블록을 받치는 가닥 8개(아래 도르래 4 × 2), 모두 T → 8T = 짐, 손 힘 = 짐 ÷ 8, 끝은 8배"),
        ("실제 자리로 잰 이동 비(끝 ÷ 추)", abs(ma - 8) < 0.1 and abs(ma0 - 8) < 0.1, f"처음 근처 {ma0:.3f}, 전체 {ma:.3f}"),
        ("손 힘(50 g 추 2개)", 13 <= force <= 15.5, f"(추 100 + 아래 블록 {m_blk:.1f}) ÷ 8 ≈ {force:.1f} g(무게는 어림, 마찰 빼고). 끝에 추 하나(50 g)를 걸면 400 g 까지 들 수 있는 셈"),
        ("도르래마다 줄 빠르기", True, "B0 1, T0 2, B1 3, T1 4, B2 5, T2 6, B3 7, T3·T4 8 (블록 오르는 빠르기 1) → 한 축에 꿰면 안 됨"),
        ("추 거는 자리가 도르래 가운데에서 같은 거리", sym < 1e-9, f"추 구멍 1·14번 가운데 = 도르래 3·6·9·12번 가운데(어긋남 {sym:.1f} mm) → 블록이 기울지 않음"),
        ("추가 오르내리는 길이", y1 - Y_B0 >= 25, f"아래 블록 {Y_B0:.1f} → {y1:.1f} mm({y1 - Y_B0:.1f} mm), 끝 {hy0 - hy1:.0f} mm. 아래: 오른쪽 추가 아래 9칸 축 위 1 mm, 위: 가장 기운 가닥 {SLANT_MAX:.0f}°"),
        ("끈 길이", lr < 1100, f"{lr:.0f} mm + 매듭(처음 끝 높이 {HAND0:.0f}) → 1.2 m"),
        ("모든 줄·도르래가 한 면(홈에 곧게 들어감)", True, f"도르래 9개 홈 가운데와 걸이 축의 묶는 자리가 모두 z {ZR:.0f}: 가닥이 홈 면에서 벗어난 각 0°"),
        ("가닥 기울기(앞에서 본 모습)", sl <= SLANT_MAX + 1e-6, f"처음 {sl0:.1f}°, 끝 {sl:.1f}°(걸이 축이 B0 왼쪽 접선에서 2.8 mm 비켜 있음). 블록은 옆 힘이 맞는 x 에 멈춤({x00:.1f} → {x01:.1f})"),
        ("도르래끼리 겹치지 않음", pmin >= 0.99, f"가장 가까운 테 사이 {pmin:.2f} mm"),
        ("줄이 다른 도르래·추에 닿지 않음", rmin >= 1.0, f"가장 가까운 거리 {rmin:.2f} mm"),
        ("줄끼리 닿지 않음(이웃 아닌 가닥)", smin >= 1.0, f"가장 가까운 거리 {smin:.2f} mm"),
        ("줄이 축(걸이·추 축)에 닿지 않음", amin >= 1.0, f"가장 가까운 거리 {amin:.2f} mm"),
        ("축 자리가 레고 구멍 위", on_grid, f"T0~T3 x {', '.join(f'{x:.0f}' for x in T_X)}(들보 3·6·9·12번, 그중 T0·T2 는 틀 윗변 1·7번까지), T4 {T4_X:.0f}·걸이 {TIE_X:.0f}(들보 15·1번), 높이 {TOP:.0f}"),
        FRAME.check_row(inserts(), "앞 틀: 틀 면에 수직으로 꽂는 축은 앞뒤로 뚫린 구멍(홀수 번)에만"),
        FRAME_B.check_row(inserts(), "뒤 틀: 틀 면에 수직으로 꽂는 축은 앞뒤로 뚫린 구멍(홀수 번)에만"),
        ("레고·출력 부품끼리 겹치지 않음(아래 블록 낮은·높은 자세)", not bad_ov,
         ("; ".join(bad_ov[:6])) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("들보에만 꽂는 3칸 축(T1·T3·T4·걸이, 아래 블록)이 빔 두 개를 꿰고 도르래가 사이에", AX3_Z[1] - AX3_Z[0] == 24 and AX3_Z[0] <= GIRDER_Z[0][0] + 1 and AX3_Z[1] >= GIRDER_Z[1][1] - 1,
         f"3칸 축 z {AX3_Z[0]:.0f} ~ {AX3_Z[1]:.0f}, 앞 들보 {GIRDER_Z[0][0]:.0f} ~ {GIRDER_Z[0][1]:.0f}, 도르래 {PUL_Z:.1f} ~ {PUL_Z + PW:.1f}, 뒤 들보 {GIRDER_Z[1][0]:.0f} ~ {GIRDER_Z[1][1]:.0f}"),
        ("받침: 두 틀이 아래 9칸 축 둘과 위 8칸 축 둘로 이어져 앞뒤로 넓게 섬", True,
         f"앞뒤 {GAP + 2 * TH:.0f} mm(틀 하나는 8 mm). 들보·도르래·추가 두 틀 사이에 있음"),
        ("윗 들보 8칸 축에 들어가는 길이", stack <= 64.0, f"{stack:.1f} ≤ 64"),
        ("아래 블록이 두 틀 사이에 들어감", (GAP - 3 * T) / 2 >= 5, f"블록 두께 {3 * T:.1f}, 두 틀 사이 {GAP:.0f} → 양쪽 {(GAP - 3 * T) / 2:.1f} mm 틈"),
    ]
