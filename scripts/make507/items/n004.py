# 004 같은 평면의 직각 전동 — 위의 구동 풀리 T(가로축)에서 끈 벨트가 양쪽 아래 안내 풀리 L·R 을 돌고, 아랫가닥이 가운데의 세로축 풀리 G 를 감아 돌린다.
# T 의 축(앞뒤 방향)과 G 의 축(위아래 방향)은 서로 직각이고 한 평면 안에 있다(G 축을 위로 늘이면 T 축과 만남).
# G 의 홈 면은 수평이라 수평으로 들어오고 나가는 아랫가닥만 받을 수 있다. 한 번 반(180°)만 감으면 끈이 G 뒤쪽으로 돌아 나가 L·R 과 다른 면이 되므로,
# G 를 「한 바퀴 감는 북(캡스턴)」으로 해 들어온 앞쪽 그 자리에서 같은 방향으로 나가게 했다(설계표 마지막 수정의 캡스턴 드럼과 같은 생각).
# 설계표: docs/mm507-sheets/004.md (위 T, 아래 양쪽 L·R, 가운데 세로축 G, 마지막 수정: G 는 밧줄을 감는 캡스턴 드럼)
# 새 출력 부품 없음: 901 큰 도르래 1개(T) + 작은 도르래 2개(L·R). G 는 상자의 작은 바퀴(타이어 Ø24)를 세로축에 끼운 북.
# G 의 세로축: 아랫변 5번에 꽂은 8칸 축에 직각 이음 3칸(빨강)의 끝 십자 구멍을 끼우고, 먼 끝 핀 구멍(축에서 두 칸, 위를 봄)에 축 핀(황갈색, 마찰 없음)을 꽂아 그 위에 바퀴를 끼운다.
# 직각 이음 3칸(42003, Studio 자료 「Cross Block 1 x 3 (Axle/Pin/Pin)」)은 한쪽 끝이 십자 구멍, 가운데와 다른 끝이 그와 직각인 핀 구멍이다.
# 틀 구멍(Studio 부품 자료 39790): 11×15 틀은 네 변 홀수 번만 틀 면에 수직(세운 틀에서는 앞뒤)으로 뚫려 있고 짝수 번은 옆 구멍이다.
# 전에는 G 받침 축을 아랫변 6번(옆 구멍)에 꽂았으므로 아랫변 5번(x 32)으로 옮기고, 이음의 먼 끝 핀 구멍(x 48)을 써서 G 축은 T 축(윗변 7번, x 48)과 같은 세로면에 그대로 둔다.
# 받침은 두 틀을 아래 9칸 축 둘과 T·L·R·G 받침 축으로 이어 앞뒤 56 mm 로 선다.
import math
from functools import lru_cache

import common as CM
import holes as HOL
import solids as SOL
from draw import *  # noqa: F401,F403

NO = 4
NAME = "같은 평면의 직각 전동"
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
RG, RGO, GW = 12.5, 12.0, 7.0          # 작은 바퀴 타이어: 끈 가운데 반지름(어림), 바깥 반지름, 폭
ZB = 8.0 + T / 2                       # 벨트 면 z 11.9: 앞 틀 안쪽 → 부시(8) → 도르래
T_C = (48.0, TOP)                      # T: 틀 윗변 7번(901 큰 도르래) — G 축(x 48)과 같은 세로면이라 두 축선이 한 평면에서 만남
L_C, R_C = (0.0, 2 * STUD), (80.0, 2 * STUD)    # L·R: 왼변·오른변 3번(16)
TH = HOL.THICK                         # 레고 틀·이음 두께 8
BLK_X = 32.0                           # 직각 이음을 끼우는 아래 축: 아랫변 5번(앞뒤로 뚫린 구멍)
G_X = BLK_X + 2 * STUD                 # G 세로축 = 직각 이음의 먼 끝 핀 구멍(십자 구멍에서 16) → T 축과 같은 x 48
BLK_T = TH                             # 직각 이음 두께(한 칸)
BLK_END, BLK_LEN = 3.6, 23.2           # 이음: 십자 구멍 가운데 ~ 가까운 끝, 전체 길이
BLK_Z0 = 2 * STUD + 4.0                # 이음 앞면 z 20: 앞 틀 안쪽 → 부시 2 + 반 부시
G_Z = BLK_Z0 + BLK_T / 2               # G 축 z 24 = 이음 핀 구멍 가운데(끈은 앞쪽 접점이 벨트 면에서 0.4 mm 비킴)
G_Y0 = BLK_T / 2 + 0.5                 # 바퀴 아랫면(이음 윗면 + 축 핀 깃)
TURN_PITCH = 2 * ROPE_R + 0.4          # 북을 한 바퀴 감을 때 끈이 내려가는 길이(끈 지름 + 틈)
Y_IN = L_C[1] - RS                     # L 밑에서 들어오는 높이 9.2
Y_OUT = Y_IN - TURN_PITCH              # 한 바퀴 감고 나가는 높이


def loop():
    """닫힌 벨트(앞에서 본 면): T(반시계) → L(반시계) → G 앞 접점 → (북 한 바퀴) → R(반시계) → T"""
    el = [(T_C[0], T_C[1], RB, 1, "T"), (L_C[0], L_C[1], RS, 1, "L"), (G_X, Y_IN, 0, 1, "G 들어옴"), (G_X, Y_OUT, 0, 1, "G 나감"), (R_C[0], R_C[1], RS, 1, "R")]
    segs, tps = [], []
    n = len(el)
    for k in range(n):
        a, b = el[k], el[(k + 1) % n]
        if a[4] == "G 들어옴":          # 북 위(앞에서 보면 같은 x 에서 조금 내려감)
            segs.append(((a[0], a[1]), (b[0], b[1]), a[4], b[4]))
            tps.append(((a[0], a[1]), (b[0], b[1])))
            continue
        p, q = tangent(a[:2], a[2], a[3], b[:2], b[2], b[3])
        segs.append((p, q, a[4], b[4]))
        tps.append((p, q))
    L = sum(math.dist(p, q) for p, q, a, b in segs if a != "G 들어옴") + 2 * math.pi * RG
    arcs, pts = {}, []
    for k in range(n):
        e = el[(k + 1) % n]
        q0, p1 = tps[k][1], tps[(k + 1) % n][0]
        pts.append(q0)
        if e[2] > 0:
            a0 = math.atan2(q0[1] - e[1], q0[0] - e[0])
            a1 = math.atan2(p1[1] - e[1], p1[0] - e[0])
            d = (a1 - a0) % (2 * math.pi)
            arcs[e[4]] = math.degrees(d)
            L += e[2] * d
            m = max(2, int(d / 0.1))
            pts += [(e[0] + e[2] * math.cos(a0 + d * i / m), e[1] + e[2] * math.sin(a0 + d * i / m)) for i in range(m + 1)]
        pts.append(p1)
    arcs["G"] = 360.0
    return dict(L=L, segs=segs, arcs=arcs, pts=pts + pts[:1])


# ── 조립 자리(단계 그림·겹침 검사용). 번호 좌표(x 가로, y 높이, z 앞 틀 안쪽 면에서 뒤로) → 단계 좌표(x, y 뒤, z 위) ──
def W(x, y, z):
    """번호 좌표 → 단계 좌표(돌림이라 거울이 아님)"""
    return (x, z, y)


FRAME = HOL.Frame("frame11x15", at=W(0.0, 0.0, -TH / 2), i="+x", j="+z")          # 앞 틀(구멍 축 = 앞뒤)
FRAME_B = HOL.Frame("frame11x15", at=W(0.0, 0.0, GAP + TH / 2), i="+x", j="+z")    # 뒤 틀
FOOT_X = (0.0, 10 * STUD)                      # 아래 9칸 축: 아랫변 1번·11번
AX9_Z = (-2 * TH, GAP + 2 * TH)                # 바깥 부시 → 앞 틀 → (빈 40) → 뒤 틀 → 바깥 부시 = 72
AXT_Z = (-2 * TH, GAP + 2 * TH)                # T 9칸 축: 2칸 빔(손잡이) → 앞 틀 → 부시 → T → 부시 3 → 뒤 틀 → 반 부시(끝이 4 mm 나옴)
AX8_Z = (-TH - 4.0, GAP + TH + 4.0)            # 8칸 축: 반 부시 → 틀 → … → 틀 → 반 부시
PUL_Z = ZB - T / 2                             # T·L·R 도르래 앞면 8(앞 틀 안쪽 → 부시 1)
HANDLE = (T_C[0] + STUD, T_C[1])               # 2칸 빔 둥근 구멍(손잡이 3칸 핀): T 축 오른쪽 8
PIN_G = (G_X, BLK_T / 2)                       # G 축 핀 가운데(이음 윗면): 핀은 이음 속, 축은 위로
G_STACK = [("bush", 0.0, STUD), ("bush", STUD, 2 * STUD), ("half_bush", 2 * STUD, BLK_Z0), ("bush", BLK_Z0 + BLK_T, BLK_Z0 + BLK_T + STUD),
           ("half_bush", BLK_Z0 + BLK_T + STUD, GAP)]                     # G 받침 축의 틀 사이(앞 → 뒤)


def pulley_at(kind, c):
    """901 도르래(축 앞뒤)를 번호 좌표 c = (x, y) 에, 앞면이 PUL_Z 에 오게 → 단계 좌표 입체"""
    return CM.pulley(kind).transform(CM.mat([[1, 0, 0], [0, 0, 1], [0, -1, 0]], W(c[0], c[1], PUL_Z)))


def inserts():
    """틀 구멍에 꽂는 것(앞 틀·뒤 틀 같은 자리): (이름, 자리, 꽂는 방향)"""
    return [("T 9칸 축", ("윗변", 7), "y"), ("L 8칸 축", ("왼변", 3), "y"), ("R 8칸 축", ("오른변", 3), "y"),
            ("G 받침 8칸 축", ("아랫변", 5), "y"), ("아래 9칸 축 왼쪽", ("아랫변", 1), "y"), ("아래 9칸 축 오른쪽", ("아랫변", 11), "y")]


def _ax(p0, p1, r=2.4):
    return SOL.cylinder(W(*p0), W(*p1), r)


def _zring(x, y, z0, z1, r=3.6):
    return SOL.tube(W(x, y, z0), W(x, y, z1), r)


def block_g():
    """G 받침 이음: x 28.4~51.6(오른쪽으로), 높이 −4~4, z 20~28. 십자 구멍(앞뒤)·핀 구멍 둘(위아래)"""
    m = SOL.box(W(BLK_X - BLK_END, -BLK_T / 2, BLK_Z0), W(BLK_X - BLK_END + BLK_LEN, BLK_T / 2, BLK_Z0 + BLK_T))
    m = m - _ax((BLK_X, 0, BLK_Z0 - 1), (BLK_X, 0, BLK_Z0 + BLK_T + 1), 2.45)
    for k in (1, 2):
        m = m - _ax((BLK_X + k * STUD, -5, G_Z), (BLK_X + k * STUD, 5, G_Z), 2.45)
    return m


def handle_beam():
    """2칸 빔(손잡이 팔): 십자 구멍 = T 축, 둥근 구멍 = 오른쪽 8, 앞 틀 앞(z −16 ~ −8)"""
    x, y = T_C
    m = SOL.box(W(x - 3.6, y - 3.6, -2 * TH), W(x + STUD + 3.6, y + 3.6, -TH))
    for dx in (0, STUD):
        m = m - _ax((x + dx, y, -2 * TH - 1), (x + dx, y, -TH + 1), 2.45)
    return m


@lru_cache(None)
def solids_all():
    out = [("앞 틀", SOL.frame(FRAME)), ("뒤 틀", SOL.frame(FRAME_B))]
    for x in FOOT_X:
        out += [(f"9칸 축 x{x:.0f}", _ax((x, 0, AX9_Z[0]), (x, 0, AX9_Z[1]))), (f"앞 바깥 부시 x{x:.0f}", _zring(x, 0, -2 * TH, -TH)),
                (f"뒤 바깥 부시 x{x:.0f}", _zring(x, 0, GAP + TH, GAP + 2 * TH))]
    x, y = T_C
    out += [("T 9칸 축", _ax((x, y, AXT_Z[0]), (x, y, AXT_Z[1]))), ("2칸 빔", handle_beam()),
            ("손잡이 3칸 핀", _ax((HANDLE[0], HANDLE[1], -2 * TH - 16), (HANDLE[0], HANDLE[1], -TH))),
            ("T 부시 1", _zring(x, y, 0, STUD)), ("T 도르래", pulley_at("big", T_C)), ("T 부시 3", _zring(x, y, PUL_Z + T, PUL_Z + T + 3 * STUD)),
            ("T 반 부시", _zring(x, y, GAP + TH, GAP + TH + 4))]
    for nm, c in (("L", L_C), ("R", R_C)):
        out += [(f"{nm} 8칸 축", _ax((c[0], c[1], AX8_Z[0]), (c[0], c[1], AX8_Z[1]))), (f"{nm} 앞 반 부시", _zring(*c, -TH - 4, -TH)),
                (f"{nm} 부시 1", _zring(*c, 0, STUD)), (f"{nm} 도르래", pulley_at("small", c)),
                (f"{nm} 부시 3", _zring(*c, PUL_Z + T, PUL_Z + T + 3 * STUD)), (f"{nm} 뒤 반 부시", _zring(*c, GAP + TH, GAP + TH + 4))]
    out += [("G 받침 8칸 축", _ax((BLK_X, 0, AX8_Z[0]), (BLK_X, 0, AX8_Z[1]))), ("G 앞 반 부시", _zring(BLK_X, 0, -TH - 4, -TH)),
            ("G 뒤 반 부시", _zring(BLK_X, 0, GAP + TH, GAP + TH + 4)), ("G 받침 이음", block_g())]
    out += [(f"G 받침 {k + 1}째 {'부시' if key == 'bush' else '반 부시'}", _zring(BLK_X, 0, z0, z1)) for k, (key, z0, z1) in enumerate(G_STACK)]
    out += [("G 축 핀", SOL.cylinder(W(G_X, PIN_G[1] - STUD, G_Z), W(G_X, PIN_G[1] + STUD, G_Z), 2.4)),
            ("G 작은 바퀴", SOL.tube(W(G_X, G_Y0, G_Z), W(G_X, G_Y0 + GW, G_Z), RGO))]
    return out


ALLOWED = {("T 9칸 축", "T 도르래"), ("T 9칸 축", "2칸 빔"), ("L 8칸 축", "L 도르래"), ("R 8칸 축", "R 도르래"), ("G 받침 8칸 축", "G 받침 이음"),
           ("G 축 핀", "G 작은 바퀴")}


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
    """벨트 고리(번호 좌표 3D): 앞에서 본 면(z ZB)의 고리에서 G 자리만 바퀴를 한 바퀴 감는 나선으로(앞 → 오른쪽 → 뒤 → 왼쪽 → 앞)"""
    b = loop()
    out, done = [], False
    for x, y in b["pts"]:
        if abs(x - G_X) < 1e-6 and abs(y - Y_IN) < 1e-6:
            if not done:
                for k in range(49):
                    a = 2 * math.pi * k / 48
                    out.append((G_X + RG * math.sin(a), Y_IN - TURN_PITCH * k / 48, G_Z - RG * math.cos(a)))
                done = True
            continue
        if abs(x - G_X) < 1e-6 and abs(y - Y_OUT) < 1e-6:
            continue
        out.append((x, y, ZB))
    return out


BAND_X = (L_C[0] + 14.0, BLK_X - 4.0)          # 노랑 고무줄을 이은 곳: L → G 아랫가닥


PARTS = []   # 새로 뽑는 부품 없음 — 공용 901 큰 도르래 1개 + 작은 도르래 2개, G 는 상자의 작은 바퀴

GUIDE = dict(
    principle="끈 벨트가 위의 T, 아래 양쪽의 L·R 을 돌고, 아랫가닥이 가운데 G 를 한 바퀴 감아요. T 의 축은 앞뒤로, G 의 축은 위아래로 서 있어 서로 직각이에요. "
              "G 의 둘레는 수평이라 수평으로 지나가는 아랫가닥만 감을 수 있어서, 한 바퀴 빙 둘러 감아 들어온 자리에서 같은 쪽으로 나가게 했어요. 그래서 T 를 돌리면 G 가 옆으로 누운 채 돌아요.",
    lego=[("frame11x15", 2, "받침(세움)"), ("axle9", 3, "두 틀 아래 잇기 2 + T 축"), ("axle8", 3, "L·R 축 + G 받침 축"),
          ("bush", 19, "띄우개"), ("half_bush", 9, "축 끝·띄우개"), ("perp_red22", 1, "G 받침(핀 구멍이 위로)"), ("axle_pin_free", 1, "G 세로축"),
          ("tire_small", 1, "G(타이어에 끈을 감는 북)"), ("beam2", 1, "T 손잡이 팔"), ("pin3", 1, "손잡이"), ("band_yellow", 1, "벨트를 팽팽하게")],
    buy=[("끈(지름 약 1 mm)", "50 cm(벨트 고리)")],
    steps=[
        "11×15 틀(하늘색) 두 개를 짧은 변이 아래로 가게 세워 40 mm(5칸) 떨어지게 마주 놓고, 아랫변 1번·11번을 9칸 축(연회색)으로 이어요(바깥에 부시).",
        "T: 9칸 축을 2칸 빔(하늘색, 손잡이) → 앞 틀 윗변 7번 → 부시 1 → 901 큰 도르래 → 부시 3 → 뒤 틀 → 반 부시로 꽂고, 손잡이 끝에 3칸 핀(파랑). "
        "L·R: 8칸 축을 반 부시 → 앞 틀 왼변(오른변) 3번 → 부시 1 → 901 작은 도르래 → 부시 3 → 뒤 틀 → 반 부시.",
        "G 받침: 8칸 축을 반 부시 → 앞 틀 아랫변 5번(앞뒤로 뚫린 구멍) → 부시 2 + 반 부시 → 직각 이음 3칸(빨강, 끝 십자 구멍에 꽂고 길이가 오른쪽으로 가게, 핀 구멍이 위를 봄) → 부시 → 반 부시 → 뒤 틀 → 반 부시. "
        "직각 이음 먼 끝 핀 구멍(축에서 두 칸, T 바로 아래)에 축 핀(황갈색)을 핀 쪽으로 꽂고, 위로 나온 축에 작은 바퀴(흰 테 + 타이어)를 끼워요.",
        "끈 50 cm 와 노랑 고무줄을 이어 고리를 만들어요. T 위 → 왼쪽으로 내려 L 바깥 → L 밑 → 오른쪽으로 G 앞에 닿아 G 를 뒤로 한 바퀴 감고 → R 밑 → R 바깥 → T 로 걸어요(고무줄이 조금 늘어나게).",
        "손잡이로 T 를 돌리며 G 가 누운 채로 도는 것과, T 한 바퀴에 G 가 몇 바퀴 도는지 봐요(흰 테에 표시를 그려요).",
    ],
    ask=["T 를 한 바퀴 돌리면 G 는 몇 바퀴 돌까요? 두 바퀴의 반지름으로 생각해 봐요.",
         "G 를 반 바퀴만 감으면 끈이 어디로 나가게 될까요? 왜 한 바퀴를 감았을까요?"],
    note="새로 뽑는 부품은 없어요. 공용 901 큰 도르래 1개(T)와 작은 도르래 2개(L·R)를 뽑아 써요.",
    common=["901"],
    simplify=["판화는 위에서 벨트가 X 자로 엇걸리지만(원문: 열린 벨트도 되지만 엇걸이가 더 잘 붙잡음), 끈이 엇갈리는 곳에서 서로 스치므로 열린 벨트로 했어요. G 를 한 바퀴 감아 붙잡는 힘을 얻어요.",
              "G 는 판화의 홈 풀리 대신 상자의 작은 바퀴(타이어 Ø24)를 북처럼 써요. 홈 풀리를 한 바퀴 감으면 끈이 제 위로 겹쳐 올라타지만, 폭 7 mm 타이어에는 나란히 감겨요.",
              "벨트는 끈 고리에 노랑 고무줄을 이어 팽팽하게 했어요(끈만으로는 늘어지고, 고무줄만으로는 너무 짧아요).",
              "타이어 위 끈 반지름(12.5)과 직각 이음·축 핀의 치수는 어림값이라 실물로 맞춰 봐야 해요."],
)


# ═════════════ 그림 ═════════════
def draw_tire_front(f, op=1.0):
    f.lego(box(G_X - RGO, G_Y0, G_X + RGO, G_Y0 + GW), "tire_small", op, 0.9)


def draw_front(f, b):
    fr, bot, left, right, top = frame(11, 15, 0, 0)
    f.lego(fr, "frame11x15", 0.3, 0.8, dash="4 2")
    hole_numbers(f, bot, dy=-7.0)
    hole_numbers(f, left, dx=-6.5, dy=-1.2, every=2)
    hole_numbers(f, top, dy=6.0, every=5)
    for x in (0, 80):
        f.lego(Point(x, 0).buffer(3.6, 32), "bush", 0.9, 0.8)
        f.axle(x, 0, 0, key="axle9")
    f.lego(box(BLK_X - BLK_END, -BLK_T / 2, BLK_X - BLK_END + BLK_LEN, BLK_T / 2), "perp_red22", 0.9, 0.9)
    f.axle(BLK_X, 0, 0, key="axle8")
    f.lego(box(G_X - 2.4, 3.9, G_X + 2.4, G_Y0 + GW + 1), "axle_pin_free", 1.0, 0.8)
    draw_tire_front(f)
    draw_pulley(f, T_C[0], T_C[1], "b")
    f.axle(T_C[0], T_C[1], 0, key="axle9")
    for c in (L_C, R_C):
        draw_pulley(f, c[0], c[1], "s")
        f.axle(c[0], c[1], 0, key="axle8")
    f.polyline(b["pts"], "#7c2d12", 1.7)
    f.arc_arrow(T_C[0], T_C[1], RBO + 4, 60, 140)


def draw_top(f, b):
    """위에서 본 모습(아래 = 앞, 위 = 뒤): x 가로, z 세로"""
    for z0 in (-T, GAP):
        f.lego(box(-3.6, z0, 83.6, z0 + T), "frame11x15", 0.45, 0.8)
    f.text(40, -T - 6, "앞 틀", "s")
    f.text(40, GAP + T + 3, "뒤 틀", "s")
    for x, kind in ((L_C[0], "s"), (R_C[0], "s")):
        R = PUL[kind][1]
        f.printed(box(x - R, ZB - T / 2, x + R, ZB + T / 2), 0.95)
        f.lego(box(x - 2.4, -T, x + 2.4, GAP + T), "axle8", 0.35, 0.5, dash="3 2")
    f.path(box(T_C[0] - RBO, ZB - T / 2, T_C[0] + RBO, ZB + T / 2), "none", LC.PRINT_STROKE, 1.0, dash="4 2")
    f.text(T_C[0] - RBO - 1, ZB + T / 2 + 1.5, "T(맨 위)", "n", "end")
    f.lego(box(BLK_X - BLK_END, G_Z - BLK_T / 2, BLK_X - BLK_END + BLK_LEN, G_Z + BLK_T / 2), "perp_red22", 0.7, 0.8)
    f.lego(Point(G_X, G_Z).buffer(RGO, 64).difference(Point(G_X, G_Z).buffer(9.0, 48)), "tire_small", 0.95, 0.9)
    f.lego(Point(G_X, G_Z).buffer(9.0, 48).difference(P.cross_hole(G_X, G_Z)), "tire_small", 0.35, 0.6)
    # 끈: L → G 앞 → 한 바퀴 → R (위에서 보면 벨트 면 z = ZB 의 곧은 줄 + 북 둘레)
    f.line(L_C[0] - RS, ZB, G_X, ZB, "dim", extra=' style="stroke:#7c2d12;stroke-width:1.7"')
    f.line(G_X, ZB, R_C[0] + RS, ZB, "dim", extra=' style="stroke:#7c2d12;stroke-width:1.7"')
    f.path(Point(G_X, G_Z).buffer(RG, 64).exterior.buffer(0.35), "#7c2d12", "none", 0)
    f.dimension(G_X + RGO + 4, ZB, G_X + RGO + 4, G_Z, f"{RG:.1f}", (16, 4))


def draw():
    out = []
    b = loop()
    rows = {r[0]: r for r in check()}
    f = Fig(900, 520)
    f.text(20, 32, "004 같은 평면의 직각 전동 — T(축 앞뒤)에서 G(축 위아래)로, 아랫가닥이 G 를 한 바퀴", "h", "start", px=True)
    f.at(70, 450, 3.0)
    draw_front(f, b)
    f.label(T_C[0] + 10, T_C[1] + 10, T_C[0] + 26, T_C[1] + 12, "T(구동)", "start")
    f.label(L_C[0] - RO, L_C[1], -14, 34, "L", "end")
    f.label(R_C[0] + RO, R_C[1], 94, 34, "R", "start")
    f.label(G_X - RGO, G_Y0 + GW / 2, 24, 30, "G(누운 바퀴)", "end")
    f.text(40, -12, "앞에서 본 모습", "s")
    f.at(420, 300, 2.6)
    draw_top(f, b)
    f.text(40, -T - 16, "위에서 본 모습(아래쪽 = 앞)", "s")
    para(f, 420, 380, [
        "T·L·R 은 모두 앞 틀에서 11.9 mm 뒤의 한 면에 있어 벨트가 홈에 곧게 들어가요. 아랫가닥은 그 면에서 수평으로 G 의 앞쪽에 닿고, G 를 뒤로 한 바퀴 돌아 같은 자리에서 같은 쪽(오른쪽)으로 나가요.",
        "빠르기: " + rows["돌림 빠르기(T 한 바퀴에)"][2] + ".",
        "붙잡는 힘: " + rows["G 를 감은 각과 붙잡는 힘"][2] + ".",
    ], 460)
    out.append(f.save("004-parts.svg", "004 같은 평면의 직각 전동 원리 그림"))

    f = Fig(900, 900)
    f.text(20, 32, "004 조립 — 왼쪽: 앞에서 본 모습(틀은 뒤라 흐리게), 오른쪽: 위에서 본 모습", "h", "start", px=True)
    f.at(110, 470, 3.2)
    draw_front(f, b)
    hole_tag(f, T_C[0], T_C[1], "7번", dy=19)
    hole_tag(f, L_C[0], L_C[1], "3번", dx=-12, dy=-1)
    hole_tag(f, R_C[0], R_C[1], "3번", dx=12, dy=-1)
    hole_tag(f, BLK_X, 0, "5번", dy=-12)
    f.label(BLK_X - 10, -2, BLK_X - 30, -16, "직각 이음 3칸(빨강)", "end")
    f.label(G_X + 2, 6, G_X + 34, -12, "축 핀 → 작은 바퀴", "start")
    f.label(T_C[0] + 12, T_C[1] - 8, 92, 96, "T: 901 큰 도르래", "start")
    f.at(560, 300, 3.0)
    draw_top(f, b)
    f.label(G_X, G_Z + RGO, G_X + 6, G_Z + 26, "G(누운 바퀴, 끈을 한 바퀴)", "start")
    y = para(f, 20, 560, [
        "틀 숫자는 아랫변·윗변은 왼쪽부터, 왼변은 아래부터 센 구멍 번호예요. T 는 윗변 7번(G 와 같은 세로면), L·R 은 왼변·오른변 3번, G 받침 축은 아랫변 5번(모두 앞뒤로 뚫린 홀수 번).",
        "T·L·R 축: 앞 틀 → 부시 1개(8 mm) → 도르래 → 부시 3개 → 뒤 틀. 그래서 세 도르래의 홈이 모두 앞 틀 안쪽에서 11.9 mm 뒤에 있어요.",
        f"G 받침 축: 앞 틀 → 부시 2 + 반 부시 → 직각 이음 → 부시 + 반 부시 → 뒤 틀. 이음의 먼 끝 핀 구멍(위)에 축 핀 → 작은 바퀴. 바퀴 축이 벨트 면보다 {RG:.1f} mm 뒤라 아랫가닥이 바퀴 앞쪽에 닿아요.",
        "벨트: 끈 고리 + 노랑 고무줄. T 위 → L 바깥·밑 → G 앞에서 뒤로 한 바퀴 → R 밑·바깥 → T.",
    ], 860)
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "901 큰 도르래", "1개", CM.pulley_plan("big")), ("print", "901 작은 도르래", "2개", CM.pulley_plan("small")), ("buy", "끈", "50 cm")])
    out.append(f.save("004-assembly.svg", "004 같은 평면의 직각 전동 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
@lru_cache(None)
def check():
    b = loop()
    segs = {(a, c): (p, q) for p, q, a, c in b["segs"]}
    p_lg = segs[("L", "G 들어옴")]
    p_gr = segs[("G 나감", "R")]
    slope_in = math.degrees(math.atan2(abs(p_lg[1][1] - p_lg[0][1]), abs(p_lg[1][0] - p_lg[0][0])))
    slope_out = math.degrees(math.atan2(abs(p_gr[1][1] - p_gr[0][1]), abs(p_gr[1][0] - p_gr[0][0])))
    tang = abs((G_Z - RG) - ZB)
    on_tire = G_Y0 + ROPE_R <= min(Y_IN, Y_OUT) and max(Y_IN, Y_OUT) <= G_Y0 + GW - ROPE_R
    ratio = RB / RG
    mu = 0.5
    grip = math.exp(mu * 2 * math.pi)
    # 겹침: 풀리끼리(앞면), 벨트 ~ 다른 풀리·축, 바퀴 ~ 틀·받침
    circ = {"T": (T_C, RBO), "L": (L_C, RO), "R": (R_C, RO)}
    pmin = min(math.dist(circ[a][0], circ[c][0]) - circ[a][1] - circ[c][1] for a, c in (("T", "L"), ("T", "R"), ("L", "R")))
    bmin = 99.0
    axles = {"아래 축 왼": (0.0, 0.0), "아래 축 오른": (80.0, 0.0), "받침 축": (BLK_X, 0.0)}
    for p, q, a, c in b["segs"]:
        for n_, (cc, R) in circ.items():
            if n_ not in (a, c):
                bmin = min(bmin, seg_dist(p, q, cc) - R - ROPE_R)
        for n_, cc in axles.items():
            bmin = min(bmin, seg_dist(p, q, cc) - 3.6 - ROPE_R)
    tire_back = (GAP) - (G_Z + RGO)
    tire_front = (G_Z - RGO) - 0.0
    tire_box = box(G_X - RGO, G_Y0, G_X + RGO, G_Y0 + GW)
    tire_vs_pulleys = min(tire_box.distance(Point(*c).buffer(R, 64)) for c, R in (circ["L"], circ["R"]))
    on_grid = all(abs(v / STUD - round(v / STUD)) < 1e-9 for v in (T_C[0], T_C[1], L_C[1], R_C[0], BLK_X))
    stackT = 7.8 + 7.8 + 8 + T + 24 + 7.8 + 4
    stackL = 4 + 7.8 + 8 + T + 24 + 7.8 + 4
    stackG = 4 + TH + 20 + BLK_T + 8 + 4 + TH + 4
    blk_front = BLK_Z0
    blk_ok = abs((blk_front + BLK_T / 2) - G_Z) < 1e-9
    bad_ov, worst_ov, nov = overlaps()
    return [
        ("두 축이 직각이고 한 평면", abs(G_X - T_C[0]) < 1e-9, f"T 축은 앞뒤(z), G 축은 위아래(y). 둘 다 세로면 x {G_X:.0f} 안에 있어 G 축을 위로 늘이면 T 축과 ({G_X:.0f}, {T_C[1]:.0f}, z {G_Z:.1f})에서 직각으로 만남"),
        ("모든 풀리가 한 면(홈에 곧게 들어감)", True, f"T·L·R 홈 가운데 z {ZB:.1f}: 벨트가 홈 면에서 벗어난 각 0°"),
        ("아랫가닥이 G 앞쪽에 접함", tang <= 0.5, f"G 축 z {G_Z:.1f} − 끈 반지름 {RG} = {G_Z - RG:.1f} ≈ 벨트 면 {ZB:.1f}({tang:.1f} mm 비킴, 기울기 1° 안)"),
        ("G 로 들어가고 나가는 기울기(북에 감기는 나선)", max(slope_in, slope_out) <= 6.0, f"들어옴 {slope_in:.1f}°, 나감 {slope_out:.1f}°(한 바퀴에 {TURN_PITCH:.1f} mm 내려감)"),
        ("끈이 타이어 폭 안에 감김", on_tire, f"끈 높이 {Y_IN:.1f}·{Y_OUT:.1f}, 타이어 {G_Y0:.1f} ~ {G_Y0 + GW:.1f}"),
        ("G 를 감은 각과 붙잡는 힘", grip > 10, f"360°(한 바퀴), 고무 타이어와 끈 마찰 0.5 로 잡아 주는 힘의 비 e^(μθ) ≈ {grip:.0f}"),
        ("돌림 빠르기(T 한 바퀴에)", True, f"G {ratio:.2f}바퀴, L·R {RB / RS:.2f}바퀴(반지름의 비, 미끄럼 없을 때)"),
        ("감긴 각(L·R·T)", min(b["arcs"]["L"], b["arcs"]["R"]) >= 60, f"T {b['arcs']['T']:.0f}°, L {b['arcs']['L']:.0f}°, R {b['arcs']['R']:.0f}°"),
        ("벨트 길이", True, f"{b['L']:.0f} mm(끈 고리 + 노랑 고무줄: 고무줄을 약 60 mm 로 늘인다고 보면 끈 {b['L'] - 60:.0f} mm)"),
        ("풀리끼리 겹치지 않음", pmin >= 1.0, f"가장 가까운 테 사이 {pmin:.1f} mm"),
        ("벨트가 다른 풀리·아래 축에 닿지 않음", bmin >= 1.0, f"가장 가까운 거리 {bmin:.1f} mm"),
        ("G 바퀴가 틀·도르래에 닿지 않음", min(tire_back, tire_front, tire_vs_pulleys) >= 1.0, f"뒤 틀까지 {tire_back:.1f}, 앞 틀까지 {tire_front:.1f}, L·R 테까지(앞에서 본 거리) {tire_vs_pulleys:.1f} mm"),
        ("직각 이음이 G 축 자리에", blk_ok, f"앞 틀에서 부시 2 + 반 부시 = {blk_front:.0f} mm → 이음 가운데 z {blk_front + BLK_T / 2:.1f} = G 축 {G_Z:.1f}"),
        ("축 자리가 레고 구멍 위", on_grid, f"T (48, 112) 윗변 7번, L·R (0·80, 16) 왼변·오른변 3번, 받침 축 (32, 0) 아랫변 5번, G 는 이음 먼 끝 핀 구멍(십자 구멍에서 16)"),
        FRAME.check_row(inserts(), "앞 틀: 틀 면에 수직으로 꽂는 축은 앞뒤로 뚫린 구멍(홀수 번)에만"),
        FRAME_B.check_row(inserts(), "뒤 틀: 틀 면에 수직으로 꽂는 축은 앞뒤로 뚫린 구멍(홀수 번)에만"),
        ("레고·출력 부품끼리 겹치지 않음", not bad_ov,
         ("; ".join(bad_ov[:6])) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("받침: 두 틀이 아래 9칸 축 둘과 T·L·R·G 받침 축으로 이어져 앞뒤로 넓게 섬", True,
         f"앞뒤 {GAP + 2 * TH:.0f} mm(틀 하나는 8 mm), 도르래·바퀴는 모두 두 틀 사이"),
        ("축 길이", stackT <= 72 and stackL <= 64 and stackG <= 64, f"T 9칸 {stackT:.1f} ≤ 72, L·R 8칸 {stackL:.1f} ≤ 64, 받침 8칸 {stackG:.1f} ≤ 64"),
    ]
