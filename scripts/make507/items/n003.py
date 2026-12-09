# 003 안내 풀리로 직각 전동 — 안내 풀리 두 개(G1·G2, 같은 축에 나란히, 서로 반대로 돎)가 벨트를 꺾어 P 의 돌림을 P 와 직각인 축의 D 로 보낸다.
# 판화는 안내 풀리 축이 P 와 나란해서 한 가닥이 안내 풀리나 P 의 홈에 비스듬히(여기 치수로 30° 가까이) 들어간다(벗겨지기 쉬움).
# 그래서 축 셋을 서로 직각으로 놓았다: G1·G2 축 = 앞뒤(판화처럼 둘이 나란히), P 축 = 좌우, D 축 = 위아래.
# 그러면 P → G 가닥은 수직(G 의 왼쪽 접선), G → D 가닥은 수평(G 의 위 접선)이 되어 네 가닥 모두 들어가는 풀리의 홈 면 위에 놓인다.
# 조건: P·D 반지름이 같고(14.8, 901 큰 것), G1·G2 의 앞뒤 자리 = P 가운데 ± 14.8, P 의 면 = G 왼쪽 접선, D 의 면 = G 위 접선 높이.
# 설계표: docs/mm507-sheets/003.md (P 구동, 안내 풀리 2개 나란히·각자 자유 회전·서로 반대로, 종동 D 는 P 와 직각인 축)
# 새 출력 부품 없음: 901 큰 도르래 2개(P·D) + 작은 도르래 2개(G1·G2). P·D 는 직각 이음 3칸의 핀 구멍에 꽂은 축 핀(마찰 없음)에 끼워 축 방향을 바꾼다.
# 직각 이음 3칸(42003, Studio 자료 「Cross Block 1 x 3 (Axle/Pin/Pin)」)은 한쪽 끝이 십자 구멍, 가운데와 다른 끝이 그와 직각인 핀 구멍이다.
# 틀 구멍(Studio 부품 자료 39790): 11×15 틀은 네 변 홀수 번만 틀 면에 수직(세운 틀에서는 앞뒤)으로 뚫려 있고 짝수 번은 옆 구멍이다.
# 전에는 D 받침 축을 윗변 6번(옆 구멍)에 꽂았으므로, 윗변 5번(x 32)에 꽂고 이음의 먼 끝 핀 구멍(축에서 두 칸, x 48)에 축 핀을 꽂아 D 자리는 그대로 두었다.
# 받침은 두 틀을 아래 9칸 축 둘과 P·D 받침 8칸 축 둘(사이에 부시·이음)로 이어 앞뒤 56 mm 로 선다.
import math
from functools import lru_cache

import common as CM
import holes as HOL
import solids as SOL
from draw import *  # noqa: F401,F403

NO = 3
NAME = "안내 풀리로 직각 전동"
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


# ═════════════ 배치(앞에서 본 x 오른쪽, y 위, z 앞 틀 안쪽에서 뒤로) ═════════════
RS, RO = PUL["s"]
RB, RBO = PUL["b"]
ZC = GAP / 2                            # P·D 가운데 면 z 20
TH = HOL.THICK                          # 레고 틀·빔·이음 두께 8
BLK = TH                                # 직각 이음 두께
BLK_END, BLK_LEN = 3.6, 23.2            # 이음: 십자 구멍 가운데 ~ 가까운 끝, 전체 길이(가운데 핀 구멍은 십자 구멍에서 8, 먼 핀 구멍은 16)
COLLAR = 0.5                            # 축 핀 깃
G_X, G_Y = 2 * STUD, TOP                # G1·G2: 틀 윗변 3번(16, 112)
Z_G1, Z_G2 = ZC + RB, ZC - RB           # 34.8(뒤), 5.2(앞)
PBLK = (0.0, 6 * STUD)                  # P 받침: 왼변 7번(48)의 8칸 축에 직각 이음(끝 십자 구멍, 길이가 위로), 가운데 핀 구멍(56)에 축 핀 → 오른쪽
P_C = (PBLK[0] + BLK / 2 + COLLAR + T / 2, PBLK[1] + STUD)   # P 가운데(x = P 면, y)
DBLK = (4 * STUD, TOP)                  # D 받침: 윗변 5번(32)의 8칸 축에 직각 이음(끝 십자 구멍, 길이가 오른쪽으로), 먼 끝 핀 구멍(48)에 축 핀 → 위
D_C = (DBLK[0] + 2 * STUD, TOP + BLK / 2 + COLLAR + T / 2)    # D 가운데(x, y = D 면)


def strands():
    """네 가닥: (이름, 시작점, 끝점, 시작 풀리, 끝 풀리) — 벨트는 P → G2 → D → G1 → P 로 흐른다고 본다(P 를 그쪽으로 돌림)"""
    return [
        ("P→G2", (P_C[0], P_C[1], Z_G2), (G_X - RS, G_Y, Z_G2), "P", "G2"),
        ("G2→D", (G_X, G_Y + RS, Z_G2), (D_C[0], D_C[1], Z_G2), "G2", "D"),
        ("D→G1", (D_C[0], D_C[1], Z_G1), (G_X, G_Y + RS, Z_G1), "D", "G1"),
        ("G1→P", (G_X - RS, G_Y, Z_G1), (P_C[0], P_C[1], Z_G1), "G1", "P"),
    ]


AXIS = {"P": (1, 0, 0), "D": (0, 1, 0), "G1": (0, 0, 1), "G2": (0, 0, 1)}
WRAP = {"P": 180.0, "D": 180.0, "G1": 90.0, "G2": 90.0}
RAD = {"P": RB, "D": RB, "G1": RS, "G2": RS}


def fleet(d, who):
    n = AXIS[who]
    L = math.sqrt(sum(c * c for c in d))
    return math.degrees(math.asin(abs(sum(a * b for a, b in zip(d, n))) / L))


def belt_len():
    L = sum(math.dist(a, b) for _, a, b, *_ in strands())
    return L + sum(RAD[k] * math.radians(WRAP[k]) for k in WRAP)


# ── 조립 자리(단계 그림·겹침 검사용). 번호 좌표(x 가로, y 높이, z 앞 틀 안쪽 면에서 뒤로) → 단계 좌표(x, y 뒤, z 위) ──
def W(x, y, z):
    """번호 좌표 → 단계 좌표(돌림이라 거울이 아님)"""
    return (x, z, y)


FRAME = HOL.Frame("frame11x15", at=W(0.0, 0.0, -TH / 2), i="+x", j="+z")          # 앞 틀(구멍 축 = 앞뒤)
FRAME_B = HOL.Frame("frame11x15", at=W(0.0, 0.0, GAP + TH / 2), i="+x", j="+z")    # 뒤 틀
FOOT_X = (0.0, 10 * STUD)                      # 아래 9칸 축: 아랫변 1번·11번
AX9_Z = (-2 * TH, GAP + 2 * TH)                # 바깥 부시 → 앞 틀 → (빈 40) → 뒤 틀 → 바깥 부시 = 72
AX8_Z = (-TH - 4.0, GAP + TH + 4.0)            # 받침 8칸 축: 반 부시 → 틀 → 부시 2 → 이음 → 부시 2 → 틀 → 반 부시
G2_AX = (-TH - 4.0, -TH - 4.0 + 24.0)          # G2 3칸 축: 바깥 반 부시 → 앞 틀 → (1 mm) → G2
G1_AX = (GAP + TH + 4.0 - 24.0, GAP + TH + 4.0)
PIN_P = (PBLK[0] + BLK / 2, P_C[1])            # P 축 핀 가운데(이음 오른쪽 면): 핀은 이음 속, 축은 오른쪽으로
PIN_D = (D_C[0], TOP + BLK / 2)                # D 축 핀 가운데(이음 윗면): 핀은 이음 속, 축은 위로
HAND_P = (0.0, STUD)                           # P 손잡이 핀 구멍(P 면에서 위로 8): 번호 좌표 (y, z) 어긋남
MARK_D = (STUD, 0.0)                           # D 표시 핀 구멍(D 면에서 오른쪽으로 8): (x, z) 어긋남


def pulley_g(zg):
    """G 작은 도르래(축 앞뒤): 홈 가운데 z = zg"""
    return CM.pulley("small").transform(CM.mat([[1, 0, 0], [0, 0, 1], [0, -1, 0]], W(G_X, G_Y, zg - T / 2)))


def pulley_p():
    """P 큰 도르래(축 좌우, 앞면 = 축 핀 깃 바깥)"""
    return CM.pulley("big").transform(CM.mat([[0, 0, 1], [1, 0, 0], [0, 1, 0]], W(P_C[0] - T / 2, P_C[1], ZC)))


def pulley_d():
    """D 큰 도르래(축 위아래, 밑면 = 축 핀 깃 위)"""
    return CM.pulley("big").translate(W(D_C[0], D_C[1] - T / 2, ZC))


def inserts():
    """틀 구멍에 꽂는 것(앞 틀·뒤 틀 같은 자리: G2·G1 은 각 틀 윗변 3번): (이름, 자리, 꽂는 방향)"""
    return [("G 3칸 축", ("윗변", 3), "y"), ("P 받침 8칸 축", ("왼변", 7), "y"), ("D 받침 8칸 축", ("윗변", 5), "y"),
            ("아래 9칸 축 왼쪽", ("아랫변", 1), "y"), ("아래 9칸 축 오른쪽", ("아랫변", 11), "y")]


def _ax(p0, p1, r=2.4):
    return SOL.cylinder(W(*p0), W(*p1), r)


def _zring(x, y, z0, z1, r=3.6):
    return SOL.tube(W(x, y, z0), W(x, y, z1), r)


def block_p():
    """P 받침 이음: x −4~4, 높이 44.4~67.6(위로), 두 틀 가운데. 십자 구멍(앞뒤)·핀 구멍 둘(좌우)"""
    x, y = PBLK
    m = SOL.box(W(x - BLK / 2, y - BLK_END, ZC - BLK / 2), W(x + BLK / 2, y - BLK_END + BLK_LEN, ZC + BLK / 2))
    m = m - _ax((x, y, ZC - 5), (x, y, ZC + 5), 2.45)
    for k in (1, 2):
        m = m - _ax((x - 5, y + k * STUD, ZC), (x + 5, y + k * STUD, ZC), 2.45)
    return m


def block_d():
    """D 받침 이음: 높이 108~116, x 28.4~51.6(오른쪽으로). 십자 구멍(앞뒤)·핀 구멍 둘(위아래)"""
    x, y = DBLK
    m = SOL.box(W(x - BLK_END, y - BLK / 2, ZC - BLK / 2), W(x - BLK_END + BLK_LEN, y + BLK / 2, ZC + BLK / 2))
    m = m - _ax((x, y, ZC - 5), (x, y, ZC + 5), 2.45)
    for k in (1, 2):
        m = m - _ax((x + k * STUD, y - 5, ZC), (x + k * STUD, y + 5, ZC), 2.45)
    return m


@lru_cache(None)
def solids_all():
    out = [("앞 틀", SOL.frame(FRAME)), ("뒤 틀", SOL.frame(FRAME_B))]
    for x in FOOT_X:
        out += [(f"9칸 축 x{x:.0f}", _ax((x, 0, AX9_Z[0]), (x, 0, AX9_Z[1]))), (f"앞 바깥 부시 x{x:.0f}", _zring(x, 0, -2 * TH, -TH)),
                (f"뒤 바깥 부시 x{x:.0f}", _zring(x, 0, GAP + TH, GAP + 2 * TH))]
    out += [("G2 3칸 축", _ax((G_X, G_Y, G2_AX[0]), (G_X, G_Y, G2_AX[1]))), ("G2 반 부시", _zring(G_X, G_Y, -TH - 4, -TH)), ("G2 도르래", pulley_g(Z_G2)),
            ("G1 3칸 축", _ax((G_X, G_Y, G1_AX[0]), (G_X, G_Y, G1_AX[1]))), ("G1 반 부시", _zring(G_X, G_Y, GAP + TH, GAP + TH + 4)), ("G1 도르래", pulley_g(Z_G1))]
    for nm, (x, y), blk in (("P", PBLK, block_p()), ("D", DBLK, block_d())):
        out += [(f"{nm} 받침 8칸 축", _ax((x, y, AX8_Z[0]), (x, y, AX8_Z[1]))), (f"{nm} 앞 반 부시", _zring(x, y, -TH - 4, -TH)),
                (f"{nm} 뒤 반 부시", _zring(x, y, GAP + TH, GAP + TH + 4)), (f"{nm} 앞 부시 2", _zring(x, y, 0, 2 * STUD)),
                (f"{nm} 뒤 부시 2", _zring(x, y, ZC + BLK / 2, GAP)), (f"{nm} 받침 이음", blk)]
    out += [("P 축 핀", _ax((PIN_P[0] - STUD, PIN_P[1], ZC), (PIN_P[0] + STUD, PIN_P[1], ZC))), ("P 도르래", pulley_p()),
            ("P 손잡이 3칸 핀", _ax((P_C[0] - T / 2, P_C[1] + HAND_P[1], ZC + HAND_P[0]), (P_C[0] - T / 2 + 24, P_C[1] + HAND_P[1], ZC + HAND_P[0]))),
            ("D 축 핀", _ax((PIN_D[0], PIN_D[1] - STUD, ZC), (PIN_D[0], PIN_D[1] + STUD, ZC))), ("D 도르래", pulley_d()),
            ("D 표시 3칸 핀", _ax((D_C[0] + MARK_D[0], D_C[1] - T / 2, ZC + MARK_D[1]), (D_C[0] + MARK_D[0], D_C[1] - T / 2 + 24, ZC + MARK_D[1])))]
    return out


ALLOWED = {("G2 3칸 축", "G2 도르래"), ("G1 3칸 축", "G1 도르래"), ("P 받침 8칸 축", "P 받침 이음"), ("D 받침 8칸 축", "D 받침 이음"),
           ("P 축 핀", "P 도르래"), ("D 축 핀", "D 도르래"), ("P 손잡이 3칸 핀", "P 도르래"), ("D 표시 3칸 핀", "D 도르래")}


def overlaps():
    st = solids_all()
    bad, worst, n = [], 0.0, 0
    for i in range(len(st)):
        for j in range(i + 1, len(st)):
            a, ma = st[i]
            b, mb = st[j]
            if (a, b) in ALLOWED or (b, a) in ALLOWED:
                continue
            v, hit = SOL.overlap(ma, mb)
            n += 1
            worst = max(worst, v)
            if hit:
                bad.append(f"{a}↔{b} {v:.2f}")
    return bad, worst, n


def belt_points():
    """벨트 고리(번호 좌표): P 앞 가닥 → G2 → D 앞 → D 오른쪽 → D 뒤 → G1 → P 뒤 가닥 → P 밑 → 처음"""
    def arc(f, a0, a1, n=12):
        return [f(math.radians(a0 + (a1 - a0) * k / n)) for k in range(n + 1)]
    pts = [(P_C[0], P_C[1], Z_G2)]
    pts += arc(lambda a: (G_X + RS * math.cos(a), G_Y + RS * math.sin(a), Z_G2), 180, 90)          # G2: 왼쪽 → 위
    pts += arc(lambda a: (D_C[0] + RB * math.sin(a), D_C[1], ZC - RB * math.cos(a)), 0, 180)        # D: 앞 → 오른쪽 → 뒤
    pts += arc(lambda a: (G_X + RS * math.cos(a), G_Y + RS * math.sin(a), Z_G1), 90, 180)          # G1: 위 → 왼쪽
    pts += arc(lambda a: (P_C[0], P_C[1] - RB * math.sin(a), ZC + RB * math.cos(a)), 0, 180)        # P: 뒤 → 밑 → 앞
    return pts


BAND_H = (P_C[1] + 22.0, P_C[1] + 38.0)      # 노랑 고무줄을 이은 곳: P → G2 앞 가닥(세로)의 높이 범위


PARTS = []   # 새로 뽑는 부품 없음 — 공용 901 큰 도르래 2개 + 작은 도르래 2개

GUIDE = dict(
    principle="P 를 돌리면 벨트가 P 의 앞뒤 두 가닥으로 곧게 올라가 안내 풀리 G1·G2 의 옆에 닿고, 안내 풀리가 벨트를 90° 꺾어 수평으로 D 에 보내요. "
              "D 는 P 와 직각인 축(위아래)으로 돌아요. G1·G2 는 같은 축 위에 나란히 있지만 따로 돌아서 서로 반대 방향으로 돌아요. 축 셋이 서로 직각이라 벨트가 모든 풀리 홈에 곧게 들어가요.",
    lego=[("frame11x15", 2, "받침(세움)"), ("axle9", 2, "두 틀 아래 잇기"), ("axle8", 2, "P 받침 축·D 받침 축"), ("axle3", 2, "G1·G2 축(한쪽 틀에만)"),
          ("bush", 12, "띄우개 8 + 아래 축 바깥 4"), ("half_bush", 6, "축 끝"), ("perp_red22", 2, "P·D 받침(축 방향 바꾸기)"), ("axle_pin_free", 2, "P·D 축"),
          ("pin3", 2, "P 손잡이·D 표시"), ("band_yellow", 1, "벨트를 팽팽하게")],
    buy=[("끈(지름 약 1 mm)", "40 cm(벨트 고리)")],
    steps=[
        "11×15 틀(하늘색) 두 개를 짧은 변이 아래로 가게 세워 40 mm(5칸) 떨어지게 마주 놓고, 아랫변 1번·11번을 9칸 축(연회색)으로 이어요(바깥에 부시).",
        "G1·G2: 3칸 축(노랑)을 반 부시 → 앞 틀 윗변 3번으로 꽂고 안쪽에 901 작은 도르래(G2, 틀에서 1 mm 띄움). 같은 것을 뒤 틀 윗변 3번에도(G1). 두 축은 가운데에서 만나지 않아 G1·G2 가 따로 돌아요.",
        "P: 8칸 축을 반 부시 → 앞 틀 왼변 7번 → 부시 2 → 직각 이음 3칸(빨강)의 끝 십자 구멍(이음이 위로 서고 핀 구멍이 좌우를 봄) → 부시 2 → 뒤 틀 → 반 부시. 가운데 핀 구멍에 축 핀(황갈색)을 왼쪽에서 꽂고 오른쪽 축에 901 큰 도르래(P), P 의 핀 구멍 하나에 3칸 핀(손잡이).",
        "D: 8칸 축을 반 부시 → 앞 틀 윗변 5번(앞뒤로 뚫린 구멍) → 부시 2 → 직각 이음의 끝 십자 구멍(이음이 오른쪽으로 눕고 핀 구멍이 위아래를 봄) → 부시 2 → 뒤 틀 → 반 부시. 먼 끝 핀 구멍(축에서 두 칸)에 축 핀을 아래에서 꽂고 위로 나온 축에 901 큰 도르래(D), 핀 구멍에 3칸 핀(표시).",
        "끈과 노랑 고무줄을 이어 고리를 만들어 P 밑 → P 앞 가닥으로 올려 G2 왼쪽 → G2 위로 꺾어 D 앞쪽 → D 오른쪽을 돌아 뒤쪽 → G1 위 → G1 왼쪽으로 내려 P 뒤 가닥에 걸어요. 손잡이로 P 를 돌려 D 가 도는 것을 봐요.",
    ],
    ask=["G1 과 G2 는 같은 방향으로 돌까요, 반대로 돌까요? 손가락을 대 보세요.",
         "P 를 한 바퀴 돌리면 D 는 몇 바퀴 돌까요? 안내 풀리의 크기는 빠르기에 영향을 줄까요?"],
    note="새로 뽑는 부품은 없어요. 공용 901 큰 도르래 2개(P·D)와 작은 도르래 2개(G1·G2)를 뽑아 써요.",
    common=["901"],
    simplify=["판화는 안내 풀리 축이 P 축과 나란하고 드럼 축이 좌우예요. 그러면 한 가닥이 안내 풀리나 P 의 홈에 30° 가까이 비스듬히 들어가 벗겨지기 쉬워서, "
              "P 축을 좌우, D 축을 위아래로 돌려 축 셋을 서로 직각으로 놓았어요. 안내 풀리 둘이 같은 축에 나란히 서로 반대로 도는 것은 판화와 같아요.",
              "판화의 드럼 대신 901 큰 도르래(D)를 쓰고, P 와 D 반지름을 같게 했어요(그래야 두 가닥이 G1·G2 에 곧게 닿아요).",
              "P·D 는 직각 이음 3칸의 핀 구멍에 꽂은 축 핀(마찰 없음) 위에서 돌아요. 직각 이음·축 핀 깃의 치수는 어림값이라 실물로 맞춰 봐야 해요.",
              "벨트는 끈 고리에 노랑 고무줄을 이어 팽팽하게 했어요."],
)


# ═════════════ 그림 ═════════════
BELT_COL = "#7c2d12"


def draw_front(f):
    fr, bot, left, right, top = frame(11, 15, 0, 0)
    f.lego(fr, "frame11x15", 0.3, 0.8, dash="4 2")
    hole_numbers(f, left, dx=-6.5, dy=-1.2, every=2)
    hole_numbers(f, top, dy=6.2, every=1)
    for x in (0, 80):
        f.lego(Point(x, 0).buffer(3.6, 32), "bush", 0.9, 0.8)
        f.axle(x, 0, 0, key="axle9")
    f.lego(box(PBLK[0] - BLK / 2, PBLK[1] - BLK_END, PBLK[0] + BLK / 2, PBLK[1] - BLK_END + BLK_LEN), "perp_red22", 0.9, 0.9)
    f.axle(PBLK[0], PBLK[1], 0, key="axle8")
    f.lego(box(DBLK[0] - BLK_END, DBLK[1] - BLK / 2, DBLK[0] - BLK_END + BLK_LEN, DBLK[1] + BLK / 2), "perp_red22", 0.9, 0.9)
    f.axle(DBLK[0], DBLK[1], 0, key="axle8")
    draw_pulley(f, G_X, G_Y, "s")
    f.axle(G_X, G_Y, 0, key="axle3")
    f.printed(box(P_C[0] - T / 2, P_C[1] - RBO, P_C[0] + T / 2, P_C[1] + RBO), 0.95, "hp2")
    f.printed(box(D_C[0] - RBO, D_C[1] - T / 2, D_C[0] + RBO, D_C[1] + T / 2), 0.95, "hp2")
    # 벨트(앞에서 보면 앞뒤 가닥이 겹쳐 보임)
    f.polyline([(P_C[0], P_C[1] - RB), (P_C[0], P_C[1]), (G_X - RS, G_Y)], BELT_COL, 1.8)
    f.polyline([(G_X + RS * math.cos(math.radians(a)), G_Y + RS * math.sin(math.radians(a))) for a in range(180, 89, -10)], BELT_COL, 1.8)
    f.polyline([(G_X, G_Y + RS), (D_C[0], D_C[1]), (D_C[0] + RB, D_C[1])], BELT_COL, 1.8)


def draw_top(f):
    """위에서 본 모습(아래 = 앞)"""
    for z0 in (-T, GAP):
        f.lego(box(-3.6, z0, 83.6, z0 + T), "frame11x15", 0.45, 0.8)
    f.text(40, -T - 6, "앞 틀", "s")
    f.text(40, GAP + T + 3, "뒤 틀", "s")
    for zg in (Z_G1, Z_G2):
        f.printed(box(G_X - RO, zg - T / 2, G_X + RO, zg + T / 2), 0.95)
    f.lego(box(G_X - 2.4, -T - 4, G_X + 2.4, Z_G2 + T / 2 + 3), "axle3", 0.6, 0.6)
    f.lego(box(G_X - 2.4, Z_G1 - T / 2 - 3, G_X + 2.4, GAP + T + 4), "axle3", 0.6, 0.6)
    f.lego(box(PBLK[0] - BLK / 2, ZC - BLK / 2, PBLK[0] + BLK / 2, ZC + BLK / 2), "perp_red22", 0.8, 0.8)
    f.printed(box(P_C[0] - T / 2, ZC - RBO, P_C[0] + T / 2, ZC + RBO), 0.95, "hp2")
    f.lego(box(DBLK[0] - BLK_END, ZC - BLK / 2, DBLK[0] - BLK_END + BLK_LEN, ZC + BLK / 2), "perp_red22", 0.5, 0.8, dash="3 2")
    f.printed(Point(D_C[0], ZC).buffer(RBO, 96).difference(mv(CM.pulley_holes("big"), D_C[0], ZC)), 0.9, "hp2")
    for zg in (Z_G1, Z_G2):
        f.line(G_X - RS, zg, D_C[0], zg, "dim", extra=f' style="stroke:{BELT_COL};stroke-width:1.8"')
    f.polyline([(D_C[0] + RB * math.sin(math.radians(a)), ZC - RB * math.cos(math.radians(a))) for a in range(0, 181, 10)], BELT_COL, 1.8)
    f.line(P_C[0], Z_G2, P_C[0], Z_G1, "dim", extra=f' style="stroke:{BELT_COL};stroke-width:1.8;stroke-dasharray:3 2"')


def draw_side(f):
    """왼쪽에서 본 모습(가로 = z, 왼쪽 = 앞): P 둘레를 도는 벨트와 곧게 선 두 가닥"""
    for z0 in (-T, GAP):
        f.lego(box(z0, -3.6, z0 + T, 115.6), "frame11x15", 0.35, 0.8)
    f.printed(Point(ZC, P_C[1]).buffer(RBO, 96).difference(mv(CM.pulley_holes("big"), ZC, P_C[1])), 0.95, "hp2")
    for zg in (Z_G1, Z_G2):
        f.printed(box(zg - T / 2, G_Y - RO, zg + T / 2, G_Y + RO), 0.95)
        f.line(zg, P_C[1], zg, G_Y, "dim", extra=f' style="stroke:{BELT_COL};stroke-width:1.8"')
    f.polyline([(ZC + RB * math.cos(math.radians(a)), P_C[1] + RB * math.sin(math.radians(a))) for a in range(180, 361, 10)], BELT_COL, 1.8)
    f.printed(box(ZC - RBO, D_C[1] - T / 2, ZC + RBO, D_C[1] + T / 2), 0.9, "hp2")
    f.text(-T / 2, -10, "앞", "s")
    f.text(GAP + T / 2, -10, "뒤", "s")


def draw():
    out = []
    rows = {r[0]: r for r in check()}
    f = Fig(900, 560)
    f.text(20, 32, "003 안내 풀리로 직각 전동 — 축 셋이 서로 직각: P(좌우) → G1·G2(앞뒤) → D(위아래)", "h", "start", px=True)
    f.at(110, 470, 3.0)
    draw_side(f)
    f.label(ZC + RBO * 0.7, P_C[1] - RBO * 0.7, 56, 30, "P(구동)", "start")
    f.label(Z_G1 + T / 2, G_Y, 54, 100, "G1(뒤)", "start")
    f.label(Z_G2 - T / 2, G_Y, -16, 100, "G2(앞)", "end")
    f.label(ZC + RBO, D_C[1], 52, 130, "D(누움)", "start")
    f.text(ZC, -22, "왼쪽에서 본 모습", "s")
    f.at(370, 250, 2.6)
    draw_top(f)
    f.label(D_C[0] + RBO * 0.7, ZC + RBO * 0.7, 74, 50, "D(위에서 보면 동그라미)", "start")
    f.label(P_C[0] + T / 2, ZC + 8, 26, 30, "P", "start")
    f.text(40, -T - 16, "위에서 본 모습(아래쪽 = 앞)", "s")
    para(f, 370, 330, [
        "P 의 앞뒤 두 가닥(왼쪽 그림)은 곧게 서서 G2·G1 의 왼쪽에 닿아요. 안내 풀리가 이를 90° 꺾어 수평으로 D 의 앞뒤에 보내고(위 그림), 벨트는 D 의 오른쪽을 돌아 돌아와요.",
        "들어가는 각: " + rows["가닥이 홈 면에서 벗어난 각(들어감·나감)"][2] + ".",
        "판화처럼 두면: " + rows["견주기: 판화처럼 안내 풀리 축을 P 와 나란히"][2] + ".",
        "빠르기: " + rows["돌림 빠르기와 방향"][2] + ".",
    ], 510)
    out.append(f.save("003-parts.svg", "003 안내 풀리로 직각 전동 원리 그림"))

    f = Fig(900, 920)
    f.text(20, 32, "003 조립 — 왼쪽: 앞에서 본 모습(틀은 뒤라 흐리게, 앞뒤 가닥이 겹쳐 보임), 오른쪽: 위에서 본 모습", "h", "start", px=True)
    f.at(110, 470, 3.2)
    draw_front(f)
    hole_tag(f, G_X, G_Y, "3번", dy=13)
    hole_tag(f, DBLK[0], DBLK[1], "5번", dy=13)
    hole_tag(f, PBLK[0], PBLK[1], "7번", dx=-12, dy=-1)
    f.label(G_X + RO * 0.7, G_Y - RO * 0.7, 30, 92, "G1·G2(앞뒤로 겹쳐 보임)", "start")
    f.label(P_C[0] + T / 2, P_C[1], 30, 60, "P(옆에서 본 모습)", "start")
    f.label(PBLK[0], PBLK[1] - 11, 12, 26, "직각 이음(P 받침)", "start")
    f.label(D_C[0] + RBO, D_C[1], 84, 104, "D", "start")
    f.at(560, 300, 3.0)
    draw_top(f)
    f.label(G_X + RO, Z_G1, 34, GAP + 22, "G1(뒤 틀에서)", "start")
    f.label(G_X + RO, Z_G2, 30, -T - 12, "G2(앞 틀에서)", "start")
    y = para(f, 20, 560, [
        "틀 숫자: 윗변은 왼쪽부터, 왼변은 아래부터 센 구멍 번호예요. G1·G2 는 윗변 3번(앞 틀·뒤 틀에 따로), D 받침은 윗변 5번, P 받침은 왼변 7번(모두 앞뒤로 뚫린 홀수 번).",
        f"G2 는 앞 틀에서 1 mm 띄워 홈이 z {Z_G2:.1f}, G1 은 뒤 틀에서 1 mm 띄워 z {Z_G1:.1f}: P·D 가운데(z {ZC:.0f})에서 앞뒤로 {RB} mm 씩(P·D 의 끈 반지름).",
        f"P 받침: 직각 이음이 두 틀 가운데(부시 2 + 이음 + 부시 2), 위 핀 구멍의 축 핀에 P → P 면 x {P_C[0]:.1f} ≈ G 왼쪽 접선 {G_X - RS:.1f}. D 받침: 이음 오른쪽 핀 구멍의 축 핀에 D → D 면 높이 {D_C[1]:.1f} ≈ G 위 접선 {G_Y + RS:.1f}.",
        "벨트: 끈 고리 + 노랑 고무줄. P 밑 → 앞 가닥 → G2 → D 앞 → D 오른쪽 → D 뒤 → G1 → 뒤 가닥 → P.",
    ], 860)
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "901 큰 도르래", "2개", CM.pulley_plan("big")), ("print", "901 작은 도르래", "2개", CM.pulley_plan("small")), ("buy", "끈", "40 cm")])
    out.append(f.save("003-assembly.svg", "003 안내 풀리로 직각 전동 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
@lru_cache(None)
def check():
    st = strands()
    fl = []
    for nm, a, b, s, e in st:
        d = tuple(bb - aa for aa, bb in zip(a, b))
        fl.append((nm, fleet(d, s), fleet(d, e)))
    fmax = max(max(x[1], x[2]) for x in fl)
    # 판화처럼(안내 풀리 축 = P 축 = 앞뒤): G → D 는 그대로, P ↔ G 한 가닥이 2 × D 반지름만큼 앞뒤로 어긋남
    book = math.degrees(math.atan2(2 * RB, abs(P_C[0] - G_X) + 40.0))   # P ~ 안내 풀리 가닥 길이를 판화 비율(약 48 mm)로 봄
    # 겹침·틈
    p_face = P_C[0] - T / 2
    bush_gap = p_face - 3.6
    g_gap = Z_G2 - T / 2
    g_gap1 = GAP - (Z_G1 + T / 2)
    d_vs_g = (D_C[0] - RBO) - (G_X + RO)
    d_vs_frame = (D_C[1] - T / 2) - 115.6
    d_in_gap = ZC - RBO >= 1.0 and ZC + RBO <= GAP - 1.0
    p_in_gap = ZC - RBO >= 1.0 and ZC + RBO <= GAP - 1.0
    stub_end = (Z_G2 + T / 2 + 3.1, Z_G1 - T / 2 - 3.1)
    strand_vs_dbush = (G_Y + RS - ROPE_R) - (TOP + 3.6)
    L = belt_len()
    on_grid = all(abs(v / STUD - round(v / STUD)) < 1e-9 for v in (G_X, PBLK[1], DBLK[0]))
    stack = 4 + TH + 16 + BLK + 16 + TH + 4
    bad_ov, worst_ov, nov = overlaps()
    return [
        ("축 셋이 서로 직각", True, "P 축 좌우(x), G1·G2 축 앞뒤(z), D 축 위아래(y) — P 와 D 는 직각"),
        ("가닥이 홈 면에서 벗어난 각(들어감·나감)", fmax <= 3.0, " · ".join(f"{nm} {a:.1f}°/{b:.1f}°" for nm, a, b in fl) + f" (가장 큰 것 {fmax:.1f}°, 홈 벽 45° 라 넉넉)"),
        ("견주기: 판화처럼 안내 풀리 축을 P 와 나란히", book > 10, f"한 가닥이 앞뒤로 {2 * RB:.1f} mm 어긋나 약 {book:.0f}° 비스듬히 들어감 → 벗겨지기 쉬움"),
        ("돌림 빠르기와 방향", True, f"P 한 바퀴에 D {RB / RB:.0f}바퀴(반지름 같음), G1·G2 {RB / RS:.2f}바퀴씩 서로 반대 방향(G2 는 벨트가 아래→위, G1 은 위→아래로 지나감)"),
        ("감긴 각", True, "P 180°, D 180°, G1·G2 90° 씩(안내 풀리는 방향만 바꿈)"),
        ("벨트 길이", True, f"{L:.0f} mm(끈 고리 + 노랑 고무줄: 고무줄을 약 60 mm 로 늘인다고 보면 끈 {L - 60:.0f} mm)"),
        ("P 가 받침 축 부시에 닿지 않음", bush_gap >= 0.5, f"P 앞면 x {p_face:.1f} − 부시 바깥 3.6 = {bush_gap:.1f} mm(축 핀 깃 {COLLAR} 만큼 띄워짐)"),
        ("G1·G2 가 틀에 닿지 않고 서로 떨어짐", g_gap >= 1.0 and g_gap1 >= 1.0 and stub_end[0] < stub_end[1], f"앞 틀 ~ G2 {g_gap:.1f}, G1 ~ 뒤 틀 {g_gap1:.1f} mm, 두 3칸 축 끝 z {stub_end[0]:.1f} / {stub_end[1]:.1f}(만나지 않아 따로 돎)"),
        ("D 가 G·틀 위에 닿지 않음", d_vs_g >= 1.0 and d_vs_frame >= 0.3, f"D 테 ~ G 테(좌우) {d_vs_g:.1f} mm, D 아랫면 ~ 틀 윗변 {d_vs_frame:.1f} mm"),
        ("P·D 가 두 틀 사이에 들어감", p_in_gap and d_in_gap, f"z {ZC - RBO:.0f} ~ {ZC + RBO:.0f}(틀 사이 0 ~ {GAP:.0f})"),
        ("수평 가닥이 D 받침 축 위로 지나감", strand_vs_dbush >= 1.0, f"가닥 아래 {G_Y + RS - ROPE_R:.1f} − 부시 위 {TOP + 3.6:.1f} = {strand_vs_dbush:.1f} mm"),
        ("축 자리가 레고 구멍 위", on_grid, f"G (16, 112) 윗변 3번, P 받침 (0, 48) 왼변 7번, D 받침 (32, 112) 윗변 5번, P 는 이음 가운데 핀 구멍(십자 구멍에서 8), D 는 먼 핀 구멍(16)"),
        ("받침 축(8칸)에 들어가는 길이", stack <= 64, f"반 부시 4 + 틀 {TH:.0f} + 부시 16 + 이음 {BLK:.0f} + 부시 16 + 틀 {TH:.0f} + 반 부시 4 = {stack:.1f} ≤ 64"),
        FRAME.check_row(inserts(), "앞 틀: 틀 면에 수직으로 꽂는 축은 앞뒤로 뚫린 구멍(홀수 번)에만"),
        FRAME_B.check_row(inserts(), "뒤 틀: 틀 면에 수직으로 꽂는 축은 앞뒤로 뚫린 구멍(홀수 번)에만"),
        ("레고·출력 부품끼리 겹치지 않음", not bad_ov,
         ("; ".join(bad_ov[:6])) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("받침: 두 틀이 아래 9칸 축 둘과 받침 8칸 축 둘로 이어져 앞뒤로 넓게 섬", True,
         f"앞뒤 {GAP + 2 * TH:.0f} mm(틀 하나는 8 mm), 도르래·이음은 모두 두 틀 사이"),
    ]
