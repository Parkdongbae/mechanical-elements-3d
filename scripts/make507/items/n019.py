# 019 도르래 배열 (19) — 고정 도르래 A, 매달린 도르래 B·C, 짐 막대 위 도르래 D1·D2·D3, 줄 셋. 이득 26배(3³ − 1).
# 줄마다: 위 블록의 아랫 눈에 매어 → 짐 도르래 밑 → 그 블록 도르래 위(오른쪽 → 왼쪽) → 다음 블록 윗 눈(줄 3 은 손).
#   줄 1: A 아랫 눈 → D3 밑 → A 위 → B 윗 눈 / 줄 2: B 아랫 눈 → D2 밑 → B 위 → C 윗 눈 / 줄 3: C 아랫 눈 → D1 밑 → C 위 → 손
# 힘: 줄 3 = T, C 는 줄 3 세 가닥에 끌려 줄 2 = 3T, 같은 까닭으로 줄 1 = 9T. 짐 = 2T + 6T + 18T = 26T.
# 움직임: 짐이 u 오르면 B 는 2u, C 는 8u 내려오고 손은 26u. 설계표: docs/mm507-sheets/019.md
# 가닥 7개가 모두 곧게 서려면 짐 도르래 반지름 = 짝 도르래의 절반, B 는 A 왼쪽 접선 아래, C 는 B 왼쪽 접선 아래.
# → 짐 도르래 사이 = 1.5 rA − 0.5 rB, 1.5 rB − 0.5 rC. 901(줄 반지름 6.8·14.8)로는 D1 이 너무 작아지거나 간격이 안 맞아 보류됐었다.
# 푼 방법: 줄 반지름 A 20, B 13.6, C 10 → D3 10(C 와 같은 것), D2 6.8(공용 901 작은 것), D1 5.
#   짐 도르래 사이(15.4, 23.2 mm)는 레고 8 mm 간격이 아니라서 짐 막대를 출력한다(앞·뒤 판 두 장).
#   짐 막대가 기울지 않게 추 구멍을 세 줄 힘(2T : 6T+2C : 18T+6C+2B)의 가운데에 두고, 축 줄보다 16 mm 아래에 두어 흔들이처럼 바로 서게 한다.
# 받침은 020·022 와 같은 11×15 틀 두 층(위 틀 윗변 232). 윗 들보 대신 A 걸이 빔이 그 자리에 들어간다.
import math
from functools import lru_cache

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 19
NAME = "도르래 배열 (19)"

# ═════════════ 끈·도르래 도구 ═════════════
ROPE_R = 0.5
AX_R = 2.4
GAP = 40.0
ZR = GAP / 2
TOP = 29 * STUD                                # 위 틀 윗변 232
WEIGHT_H, WEIGHT_D = 38.0, 20.0
TABLE = -3.6
W_LOAD = 100.0                                 # 50 g 고리 추 두 개(나란히)
W_SPREAD = 12.0                                # 두 추 구멍이 가운데에서 ±12 mm(추 사이 4 mm)
DENS = 1.24e-3 * 0.8                           # 출력 무게(g/mm³, 속 채움 어림)
MASS = dict(beam5=1.1, beam7=1.5, axle3=0.4)
ROPE_DEPTH = CM.PUL_DEPTH - ROPE_R             # 바깥 반지름 − 줄 반지름 = 1.2

R = {"A": 20.0, "B": 13.6, "C": 10.0}
R["D3"], R["D2"], R["D1"] = R["A"] / 2, R["B"] / 2, R["C"] / 2
RO = {k: v + ROPE_DEPTH for k, v in R.items()}


def tangent(c1, r1, s1, c2, r2, s2):
    rho1, rho2 = s1 * r1, s2 * r2
    dx, dy = c2[0] - c1[0], c2[1] - c1[1]
    L = math.hypot(dx, dy)
    th = math.atan2(dy, dx) + math.acos(max(-1.0, min(1.0, (rho2 - rho1) / L)))
    n = (math.cos(th), math.sin(th))
    return (c1[0] - rho1 * n[0], c1[1] - rho1 * n[1]), (c2[0] - rho2 * n[0], c2[1] - rho2 * n[1])


def rope(elems):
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
    vx, vy = q[0] - p[0], q[1] - p[1]
    t = max(0.0, min(1.0, ((c[0] - p[0]) * vx + (c[1] - p[1]) * vy) / (vx * vx + vy * vy + 1e-12)))
    return math.hypot(p[0] + t * vx - c[0], p[1] + t * vy - c[1])


def slant(seg):
    p, q = seg[0], seg[1]
    return math.degrees(math.atan2(abs(q[0] - p[0]), abs(q[1] - p[1]) + 1e-12))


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


def hand_y(r, total):
    last = r["segs"][-1]
    used = r["L"] - math.dist(last[0], last[1])
    return last[0][1] - (total - used)


# ═════════════ 배치 ═════════════
A_X = 6 * STUD                       # 48 = 위 틀 윗변 7번(앞뒤로 뚫린 홀수 번 구멍)
TIE_X = 0.0                          # 위 틀 윗변 1번: 두 틀을 잇는 8칸 축(도르래 없음)
B_X = A_X - R["A"]                   # 28: A 왼쪽 접선 아래
C_X = B_X - R["B"]                   # 14.4: B 왼쪽 접선 아래
DX = {"D3": A_X + R["D3"], "D2": B_X + R["D2"], "D1": C_X + R["D1"]}   # 58, 34.8, 19.4
EYE_A = 4 * STUD                     # A 걸이(5칸 빔 1·5번): A 축 ~ 아랫 눈 32
EYE_B = 3 * STUD                     # B 걸이(7칸 빔 1·4·7번): 가운데 ~ 눈 24
EYE_C = 2 * STUD                     # C 걸이(5칸 빔 1·3·5번): 가운데 ~ 눈 16
HOOK_D = 16.0                        # 짐 막대: 도르래 축 줄 ~ 추 구멍(아래로)
PLATE_R = 5.0                        # 짐 막대 판: 구멍 둘레 살 반지름(구멍 2.55 + 2.45)
STACK = [("반 부시", 4.0), ("앞 틀", T), ("부시", 8.0), ("A 걸이 빔", T), ("A 도르래", T), ("A 걸이 빔", T), ("부시", 8.0), ("뒤 틀", T), ("반 부시", 4.0)]
TIE_STACK = [("반 부시", 4.0), ("앞 틀", T)] + [("부시", 8.0)] * 5 + [("뒤 틀", T), ("반 부시", 4.0)]


# ═════════════ 출력 부품 ═════════════
def pulley_solid(k):
    body = CM.cross_section(CM.pulley_profile(RO[k])).revolve(160)
    return body - CM.prism(P.cross_hole(), -1, T + 1)


def pulley_plan(k):
    return Point(0, 0).buffer(RO[k] - CM.PUL_DEPTH, 128).difference(P.cross_hole())


@lru_cache(None)
def pul_mass(k):
    if k == "D2":
        return CM.pulley("small").volume() * DENS
    return pulley_solid(k).volume() * DENS


def _x_rel():
    """짐 막대 판 좌표(D1 축 = 0)"""
    return {k: DX[k] - DX["D1"] for k in ("D1", "D2", "D3")}


def masses():
    m_c = 2 * MASS["beam5"] + 3 * MASS["axle3"] + pul_mass("C")
    m_b = 2 * MASS["beam7"] + 3 * MASS["axle3"] + pul_mass("B")
    return m_b, m_c


def _plate_shape(xw):
    xr = _x_rel()
    pts = [Point(xr[k], 0).buffer(PLATE_R, 64) for k in xr] + [Point(xw + d, -HOOK_D).buffer(PLATE_R, 64) for d in (-W_SPREAD, W_SPREAD)]
    return unary_union(pts).convex_hull


def _bar_parts_mass(xw):
    """짐 막대에 함께 매달린 것(판 둘, 짐 도르래 셋, 축 넷)의 무게와 무게 가운데 x"""
    plate = _plate_shape(xw)
    holes = unary_union([Point(x, 0).buffer(P.PIN_D / 2, 32) for x in _x_rel().values()] + [Point(xw + d, -HOOK_D).buffer(P.PIN_D / 2, 32) for d in (-W_SPREAD, W_SPREAD)])
    pg = plate.difference(holes)
    mp = 2 * pg.area * T * DENS
    items = [(mp, pg.centroid.x)] + [(pul_mass(k) + MASS["axle3"], x) for k, x in _x_rel().items()] + [(2 * MASS["axle3"], xw)]
    m = sum(a for a, _ in items)
    return m, sum(a * x for a, x in items) / m


def tensions(xw=None):
    """줄 3 = T. 줄 2 = 3T + C 무게, 줄 1 = 3 × 줄 2 + B 무게. 짐 = 2(T + 줄 2 + 줄 1)"""
    m_b, m_c = masses()
    m_bar = _bar_parts_mass(xw if xw is not None else 30.0)[0]
    t = (W_LOAD + m_bar - 8 * m_c - 2 * m_b) / 26
    t2 = 3 * t + m_c
    t1 = 3 * t2 + m_b
    return t, t2, t1


def _balance_x():
    """추 구멍 x(D1 = 0): 세 줄 힘의 돌림 = 추 + 막대 무게의 돌림"""
    xw = 30.0
    xr = _x_rel()
    for _ in range(20):
        t, t2, t1 = tensions(xw)
        m_bar, x_bar = _bar_parts_mass(xw)
        up = 2 * t * xr["D1"] + 2 * t2 * xr["D2"] + 2 * t1 * xr["D3"]
        # 추 막대 축의 무게는 _bar_parts_mass 에 xw 자리로 들어 있다 → 추만 따로
        xw = (up - m_bar * x_bar) / W_LOAD
    return xw


XW = round(_balance_x(), 1)          # 추 구멍 자리(출력 판에 뚫음)


def plate_geom():
    xr = _x_rel()
    g = _plate_shape(XW)
    holes = [P.round_hole(x, 0) for x in xr.values()] + [P.round_hole(XW + d, -HOOK_D) for d in (-W_SPREAD, W_SPREAD)]
    return g.difference(unary_union(holes))


def plate_solid():
    return CM.layers([(plate_geom(), 0.0, T)])


PARTS = [
    dict(file="019-pulley-a.stl", label="A 도르래 Ø42.4(줄 지름 40)", count=1, make=lambda: pulley_solid("A"), probe=None),
    dict(file="019-pulley-b.stl", label="B 도르래 Ø29.6(줄 지름 27.2)", count=1, make=lambda: pulley_solid("B"), probe=None),
    dict(file="019-pulley-c.stl", label="C·D3 도르래 Ø22.4(줄 지름 20)", count=2, make=lambda: pulley_solid("C"), probe=None),
    dict(file="019-pulley-d1.stl", label="D1 도르래 Ø12.4(줄 지름 10)", count=1, make=lambda: pulley_solid("D1"), probe=None),
    dict(file="019-load-bar.stl", label="짐 막대 판(앞·뒤 두 장)", count=2, make=plate_solid, probe=None),
]


# ═════════════ 움직임 ═════════════
def ropes(yd, yb, yc):
    x1, x2, x3 = DX["D1"], DX["D2"], DX["D3"]
    r1 = rope([(A_X, TOP - EYE_A, 0, 1, "A 눈"), (x3, yd, R["D3"], 1, "D3"), (A_X, TOP, R["A"], 1, "A"), (B_X, yb + EYE_B, 0, 1, "B 윗 눈")])
    r2 = rope([(B_X, yb - EYE_B, 0, 1, "B 아랫 눈"), (x2, yd, R["D2"], 1, "D2"), (B_X, yb, R["B"], 1, "B"), (C_X, yc + EYE_C, 0, 1, "C 윗 눈")])
    r3 = rope([(C_X, yc - EYE_C, 0, 1, "C 아랫 눈"), (x1, yd, R["D1"], 1, "D1"), (C_X, yc, R["C"], 1, "C"), (C_X - R["C"], -900.0, 0, 1, "끝")])
    return r1, r2, r3


def _yd_low():
    """추 바닥이 책상 위 2 mm, 그리고 오른쪽 추가 아래 9칸 축(x 80, 높이 0)보다 1 mm 위"""
    lo = TABLE + 2.0 + WEIGHT_H + HOOK_D
    for d in (-W_SPREAD, W_SPREAD):
        xc = DX["D1"] + XW + d
        for ax in (0.0, 80.0):
            if abs(ax - xc) < WEIGHT_D / 2 + AX_R + 1.0:
                lo = max(lo, AX_R + 1.0 + WEIGHT_H + HOOK_D)
    return lo


YD0 = math.ceil(_yd_low() * 2) / 2                                   # 짐 막대 처음 높이
YB0 = math.floor((TOP - math.sqrt((RO["A"] + AX_R + 1.0) ** 2 - R["A"] ** 2) - EYE_B) * 2) / 2   # B 윗 눈 축이 A 테에서 1 mm
_dy = math.sqrt((RO["C"] + AX_R + 1.0) ** 2 - R["B"] ** 2)
YC0 = math.floor((YB0 - EYE_B - _dy) * 2) / 2                          # C 테가 B 아랫 눈 축에서 1 mm
L1, L2 = [r["L"] for r in ropes(YD0, YB0, YC0)[:2]]
R30 = ropes(YD0, YB0, YC0)[2]
HAND0 = YC0 - 20.0
TOTAL3 = R30["L"] - math.dist(*R30["segs"][-1][:2]) + (R30["segs"][-1][0][1] - HAND0)


@lru_cache(None)
def state(yd):
    """짐 막대 높이 → ((B, C 높이), 줄 셋, 끝 높이)"""
    yb = bisect(lambda y: ropes(yd, y, y - 40)[0]["L"] - L1, yd + 10, TOP)
    yc = bisect(lambda y: ropes(yd, yb, y)[1]["L"] - L2, yd + 5, yb)
    rs = ropes(yd, yb, yc)
    return (yb, yc), rs, hand_y(rs[2], TOTAL3)


def bodies(yd):
    """같은 층끼리 닿으면 안 되는 것들. 가운데 면(z 20): 도르래·축·줄. 앞뒤 면(빔 층): 걸이 빔·짐 막대 판"""
    (yb, yc), rs, hy = state(yd)
    wheels = {"A": (A_X, TOP), "B": (B_X, yb), "C": (C_X, yc), "D1": (DX["D1"], yd), "D2": (DX["D2"], yd), "D3": (DX["D3"], yd)}
    axles = {"A 눈": (A_X, TOP - EYE_A), "B 윗 눈": (B_X, yb + EYE_B), "B 아랫 눈": (B_X, yb - EYE_B),
             "C 윗 눈": (C_X, yc + EYE_C), "C 아랫 눈": (C_X, yc - EYE_C),
             "추 축 1": (DX["D1"] + XW - W_SPREAD, yd - HOOK_D), "추 축 2": (DX["D1"] + XW + W_SPREAD, yd - HOOK_D)}
    owner = {"A 눈": "A", "B 윗 눈": "B", "B 아랫 눈": "B", "C 윗 눈": "C", "C 아랫 눈": "C", "추 축 1": "짐", "추 축 2": "짐"}
    flat = {"A 걸이": beam(5, A_X, TOP, -90)[0], "B 걸이": beam(7, B_X, yb + EYE_B, -90)[0], "C 걸이": beam(5, C_X, yc + EYE_C, -90)[0],
            "짐 막대": mv(_plate_shape(XW), DX["D1"], yd)}
    return wheels, axles, owner, flat, rs, hy


def clearances(yd):
    wheels, axles, owner, flat, rs, hy = bodies(yd)
    wk = list(wheels)
    ww = min(math.dist(wheels[a], wheels[b]) - RO[a] - RO[b] for i, a in enumerate(wk) for b in wk[i + 1:])
    wa = 99.0
    for n_, c in axles.items():
        for k, w in wheels.items():
            if owner[n_] == k or (owner[n_] == "짐" and k.startswith("D")):
                continue
            wa = min(wa, math.dist(c, w) - RO[k] - AX_R)
    fk = list(flat)
    ff = min(flat[a].distance(flat[b]) for i, a in enumerate(fk) for b in fk[i + 1:])
    rw, ra, sl = 99.0, 99.0, 0.0
    for r in rs:
        for p, q, a, b in r["segs"]:
            qq = (q[0], max(q[1], -50.0)) if b == "끝" else q
            for k, w in wheels.items():
                if k not in (a, b):
                    rw = min(rw, seg_dist(p, qq, w) - RO[k] - ROPE_R)
            for n_, c in axles.items():
                if n_ not in (a, b):
                    ra = min(ra, seg_dist(p, qq, c) - AX_R - ROPE_R)
            if b != "끝":
                sl = max(sl, slant((p, q)))
    return dict(ww=ww, wa=wa, ff=ff, rw=rw, ra=ra, sl=sl)


def ok(yd):
    c = clearances(yd)
    return min(c["ww"], c["wa"], c["ff"], c["rw"], c["ra"]) >= 1.0


@lru_cache(None)
def yd_max():
    lo, hi = YD0, YD0 + 30
    for _ in range(50):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if ok(m) else (lo, m)
    return lo


def samples(n=24):
    y1 = yd_max()
    return [YD0 + (y1 - YD0) * i / n for i in range(n + 1)]


def tilt_for(dm_c=0.0, dm_b=0.0):
    """B·C 무게를 어림보다 dm 만큼 다르게 했을 때 짐 막대가 기우는 각(도). 추가 축 줄보다 16 mm 아래라 흔들이처럼 바로 선다"""
    m_b, m_c = masses()
    m_b += dm_b
    m_c += dm_c
    m_bar, x_bar = _bar_parts_mass(XW)
    t = (W_LOAD + m_bar - 8 * m_c - 2 * m_b) / 26
    t2 = 3 * t + m_c
    t1 = 3 * t2 + m_b
    xr = _x_rel()
    up = 2 * t * xr["D1"] + 2 * t2 * xr["D2"] + 2 * t1 * xr["D3"]
    tau = up - m_bar * x_bar - W_LOAD * XW
    return math.degrees(math.asin(max(-1, min(1, tau / ((W_LOAD + 2 * MASS["axle3"]) * HOOK_D)))))


LEGO_STAND = [("frame11x15", 4, "받침(두 층으로 세움)"), ("beam5", 4, "A 걸이 2 + C 걸이 2"), ("beam7", 6, "아래·위 틀 잇기 4 + B 걸이(앞·뒤) 2"), ("pin", 16, "틀 잇는 7칸 빔"), ("axle9", 2, "두 틀 아래 잇기")]
GUIDE = dict(
    principle="줄 셋이 모두 같은 꼴로 걸려요: 위 블록의 아랫 눈에서 내려와 짐 도르래 밑을 돌고, 그 블록 도르래를 넘어 다음 블록을 매달아요. "
              "손 힘이 T 면 C 는 줄 3 의 세 가닥에 끌려 줄 2 는 3T, 줄 1 은 9T. 짐 도르래 셋이 2T + 6T + 18T = 26T 로 짐을 들어요(3 × 3 × 3 − 1 = 26배). "
              "대신 짐이 1 mm 오르려면 손은 26 mm 당겨야 해요.",
    lego=LEGO_STAND + [("axle8", 2, "A 축·위 틀 잇는 축"), ("bush", 11, "A 축 2 + 잇는 축 5 + 아래 축 바깥 4"), ("half_bush", 4, "8칸 축 양 끝"),
                       ("axle3", 12, "A 눈 1·B 3·C 3·짐 막대 5")],
    buy=[("끈(지름 약 1 mm)", "1.6 m(줄 1 45 + 줄 2 35 + 줄 3 80)"), ("50 g 고리 추", "2개")],
    steps=[
        "높은 받침은 020·022 와 같아요: 11×15 틀(하늘색)을 두 층으로 세워 바깥 면 왼변·오른변에 7칸 빔(하늘색)과 핀(검정) 4개씩으로 잇고(아래 틀 13·15번, 위 틀 1·3번 — 앞뒤로 뚫린 홀수 번 구멍), 두 벌을 40 mm 떨어지게 마주 세워 아랫변 1번·11번을 9칸 축(연회색)으로 이어요.",
        "위 틀 윗변 7번: 8칸 축(검정)을 반 부시 → 앞 틀 → 부시 → 5칸 빔(A 걸이) → A 도르래 → 5칸 빔 → 부시 → 뒤 틀 → 반 부시로 꽂고, 두 5칸 빔 아래 끝(5번)에 3칸 축(A 아랫 눈). "
        "윗변 1번에는 부시 5개를 사이에 둔 8칸 축으로 두 틀을 이어요.",
        "B: 7칸 빔(하늘색) 두 개 사이 4번 구멍에 B 도르래, 1번·7번 구멍에 3칸 축(윗 눈·아랫 눈). C: 5칸 빔(자홍) 두 개 사이 3번에 C 도르래, 1번·5번에 3칸 축. "
        "짐 막대: 출력 판 두 장 사이 세 구멍에 D1(가장 작은 것)·D2(901 작은 것)·D3(C 와 같은 것)을 3칸 축으로, 아래 구멍 두 개에 3칸 축(추 두 개를 나란히 거는 곳).",
        "줄 1: A 아랫 눈에 묶고 D3 밑을 왼쪽에서 오른쪽으로 돌아 A 를 오른쪽에서 넘겨 B 윗 눈에. 줄 2: B 아랫 눈 → D2 밑 → B 위 → C 윗 눈. 줄 3: C 아랫 눈 → D1 밑 → C 위 → 왼쪽으로 늘어진 끝(손).",
        "50 g 추 두 개를 짐 막대 아래 두 축에 하나씩 걸고, 줄 길이를 B 는 A 바로 아래, C 는 B 아래, 추는 책상 바로 위가 되게 맞춰요. 끝을 틀 아래쪽에서 앞으로 빼어 천천히 당기며, 끝을 26 cm 당길 때 짐이 1 cm 오르는지 재어 봐요.",
    ],
    ask=["짐이 1 mm 오를 때 B·C·손은 각각 몇 mm 움직일까요? 위로 갈수록 왜 빨라질까요?",
         "020(7배)·022(8배)·019(26배)는 줄 셋, 도르래 수도 비슷한데 왜 이렇게 다를까요? 줄 끝이 어디에 매였는지 견줘 보세요."],
    note="도르래 4종 5개(A·B·C·D1, C 와 D3 는 같은 것)와 짐 막대 판 2장을 뽑아요. 도르래는 눕혀서(홈 벽 45°), 판은 눕혀서 지지대 없이. D2 는 공용 901 작은 것이에요.",
    common=["901"],
    simplify=["판화처럼 가닥 7개가 모두 곧게 서도록 짐 도르래를 짝 도르래의 절반 크기로 하고, 줄 반지름을 A 20 · B 13.6 · C 10 mm 로 골라 새로 뽑았어요(901 은 짐 도르래 D2 하나만 맞아요).",
              "짐 도르래 사이(15.4 mm, 23.2 mm)가 레고 구멍 간격(8 mm)에 안 맞아 판화의 넓은 짐 대신 출력한 짐 막대 판 두 장을 써요. "
              "추 구멍은 세 줄 힘의 가운데에, 축 줄보다 16 mm 아래에 뚫어 막대가 흔들이처럼 수평으로 돌아와요.",
              "판화의 천장 고리 대신 위 틀 윗변 7번 축에 A 를 끼우고, A 걸이(5칸 빔 두 개)의 아래 끝을 A 의 아랫 눈(줄 1 을 매는 곳)으로 써요.",
              "판화는 손 줄을 왼쪽 아래로 비스듬히 당겨 약 25배지만, 여기서는 곧게 내려 당겨 26배예요. 틀 높이 때문에 짐은 약 1 cm 만 올라요(손은 26 cm).",
              "판화의 넓은 짐 하나 대신 50 g 고리 추 두 개를 짐 막대 아래에 나란히 걸어요. B·C 블록의 무게(어림 C 6 g × 8, B 9 g × 2)가 짐을 거꾸로 들어 주어서, 추가 하나(50 g)면 손 힘이 0 에 가까워 저절로 움직일 수도 있어요. "
              "추 두 개(100 g)면 손 힘은 약 2 g — 손 힘보다 「손이 짐의 26배 움직인다」를 재는 것이 좋아요."],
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


TOP_AXLES = [(A_X, "A", (16.0, 48.0)), (TIE_X, "잇는 축", (16.0, 24.0, 32.0, 40.0, 48.0))]   # (x, 이름, 부시 자리 y)
PLATE_Y = (Y_MID - T / 2 - T, Y_MID + T / 2)                  # 짐 막대 판 두 장(앞·뒤)이 시작하는 y


def pulley3d(k, x, z):
    m = CM.pulley("small") if k == "D2" else pulley_solid("C" if k == "D3" else k)
    return to3d(m, x, z)


def plate3d(yd, y0):
    """짐 막대 판(판 좌표 y 위 = 틀 z 위, D1 축 = 0) — y0 ~ y0 + T"""
    return plate_solid().transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (DX["D1"], y0 + T, yd)))


def moving_solids(yd):
    """A 걸이·B·C·짐 막대(짐 막대 높이 yd 자세)"""
    wheels, axles, owner, flat, rs, hy = bodies(yd)
    yb, yc = wheels["B"][1], wheels["C"][1]
    out = [(f"{k} 도르래", pulley3d(k, *wheels[k])) for k in ("A", "B", "C", "D1", "D2", "D3")]
    for b in BEAM_Y:
        out += [(f"A 걸이 5칸 빔 y{b:.0f}", beam3d((A_X, b, TOP), (A_X, b, TOP - EYE_A))),
                (f"B 걸이 7칸 빔 y{b:.0f}", beam3d((B_X, b, yb + EYE_B), (B_X, b, yb - EYE_B))),
                (f"C 걸이 5칸 빔 y{b:.0f}", beam3d((C_X, b, yc + EYE_C), (C_X, b, yc - EYE_C)))]
    out += [(f"짐 막대 판 y{y0:.0f}", plate3d(yd, y0)) for y0 in PLATE_Y]
    out += [(f"{n_} 3칸 축", S.axle(*yspan(x, z, 20.0, 44.0))) for n_, (x, z) in axles.items()]
    out += [(f"{k} 축", S.axle(*yspan(*wheels[k][:1], wheels[k][1], 20.0, 44.0))) for k in ("B", "C", "D1", "D2", "D3")]
    return out


ALLOWED = {("8칸 축(A)", "A 도르래")} | {(f"{k} 축", f"{k} 도르래") for k in ("B", "C", "D1", "D2", "D3")}


def POSES():
    return (("처음", YD0), ("끝", yd_max()))


# ═════════════ 그림 ═════════════
ROPE_COL = "#6b4f2a"
RCOL = {0: "#6b4f2a", 1: "#1d4ed8", 2: "#b91c1c"}


def draw_pulley(f, k, x, y, op=1.0, hatch="hp"):
    g = Point(x, y).buffer(RO[k], 128).difference(mv(P.cross_hole(), x, y))
    f.printed(g, op, hatch)
    f.path(Point(x, y).buffer(RO[k] - CM.PUL_DEPTH, 128), "none", LC.PRINT_STROKE, 0.7, dash="3 2")


def draw_rope(f, r, col, sw=1.7, end_y=None):
    pts = list(r["pts"])
    if end_y is not None:
        pts[-1] = (pts[-1][0], end_y)
    f.polyline(pts, col, sw)


def draw_weight(f, x, ytop, label="50 g"):
    f.line(x, ytop, x, ytop - 8, "dim", extra=' style="stroke:#555;stroke-width:1.3"')
    f.path(box(x - WEIGHT_D / 2, ytop - WEIGHT_H, x + WEIGHT_D / 2, ytop - 8).buffer(1.5), "#9ca3af", "#374151", 1.0)
    f.text(x, ytop - WEIGHT_H / 2 - 6, label, "n")


def draw_stand(f):
    for y0 in (0, 15 * STUD):
        fr, *_ = frame(11, 15, 0, y0)
        f.lego(fr, "frame11x15", 0.3, 0.8, dash="4 2")
    for x in (0, 80):
        g, _ = beam(7, x, 12 * STUD, 90)
        f.lego(g, "beam7", 0.55, 0.8)
        f.lego(Point(x, 0).buffer(3.6, 32), "bush", 0.9, 0.8)
        f.axle(x, 0, 0, key="axle9")
    f.lego(Point(TIE_X, TOP).buffer(3.6, 32), "bush", 0.9, 0.8)
    f.axle(TIE_X, TOP, 0, key="axle8")


def draw_moving(f, yd, op=0.8, axles=True):
    wheels, ax, owner, flat, rs, hy = bodies(yd)
    (yb, yc) = wheels["B"][1], wheels["C"][1]
    for nm, key in (("A 걸이", "beam5"), ("B 걸이", "beam7"), ("C 걸이", "beam5")):
        f.lego(flat[nm], key, op)
    f.printed(mv(plate_geom(), DX["D1"], yd), 0.55, "hp2")
    for k in ("A", "B", "C", "D1", "D2", "D3"):
        x, y = wheels[k]
        draw_pulley(f, k, x, y, 0.95, "hp2" if k != "A" else "hp")
        f.axle(x, y, 0, key="axle8" if k == "A" else "axle3")
    if axles:
        for n_, (x, y) in ax.items():
            f.axle(x, y, 0, key="axle3")
    return wheels, rs, hy


def draw_side(f, ox, oy, s, title):
    f.at(ox, oy, s)
    z = 0.0
    cols = {"반 부시": "half_bush", "앞 틀": "frame11x15", "뒤 틀": "frame11x15", "부시": "bush", "A 걸이 빔": "beam5"}
    for nm, w in STACK:
        h = 7.2 if ("틀" in nm or "빔" in nm) else 6.4
        if nm == "A 도르래":
            f.printed(box(z, -RO["A"] * 0.5, z + w, RO["A"] * 0.5))
        else:
            f.lego(box(z, -h / 2, z + w, h / 2), cols[nm], 0.9, 0.8)
        z += w
    f.lego(box(-0.5, -1.2, 64 - 0.5, 1.2), "axle8", 0.5, 0.6, dash="3 2")
    f.text(32, 15, title, "s")
    f.text(0, -16, "앞", "s")
    f.text(z, -16, "뒤", "s")
    f.dimension(0, -20, 64, -20, "8칸 축 64 mm", (0, 14))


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


def _scene(f, yd, title, tags=True):
    draw_stand(f)
    wheels, rs, hy = draw_moving(f, yd)
    vis = max(hy, 6.0)
    for i, r in enumerate(rs):
        draw_rope(f, r, RCOL[i], 1.6, end_y=vis if i == 2 else None)
    for d in (-W_SPREAD, W_SPREAD):
        draw_weight(f, DX["D1"] + XW + d, yd - HOOK_D)
    hx = C_X - R["C"]
    f.line(hx - 5, vis + 16, hx - 5, vis + 3, "arr", False, True)
    if tags:
        for k, (dx, dy, anc) in {"A": (14, 14, "start"), "B": (-24, 6, "end"), "C": (-22, 4, "end")}.items():
            x, y = wheels[k]
            f.label(x + (RO[k] * 0.7 if dx > 0 else -RO[k] * 0.7), y + RO[k] * 0.4, x + dx + (RO[k] if dx > 0 else -RO[k]), y + dy, k, anc)
        f.label(DX["D3"] + RO["D3"], yd, 92, yd + 12, "D3", "start")
        f.label(DX["D2"] - 2, yd - RO["D2"], DX["D2"] - 8, yd - 46, "D2", "end")
        f.label(DX["D1"], yd - RO["D1"], DX["D1"] - 6, yd - 30, "D1", "end")
        f.label(hx, vis, hx - 10, vis - 16 if hy >= 6 else vis + 22, "끝" if hy >= 6 else "끝(앞으로 빼어 당김)", "end")
    X, _ = f.xy(40, 0)
    f.text(X, f.oy + f.s * 13, title, "t", px=True)
    return wheels, hy


def draw():
    out = []
    y1 = yd_max()
    (yb0, yc0), rs0, hy0 = state(YD0)
    (yb1, yc1), rs1, hy1 = state(y1)
    rows = {r[0]: r for r in check()}
    # ── 원리 그림 ──
    f = Fig(900, 700)
    f.text(20, 32, "019 도르래 배열 (19) — 줄 셋, 짐 도르래 셋: 2T + 6T + 18T = 26T (3³ − 1)", "h", "start", px=True)
    s = 2.2
    f.at(70, 668 + s * (YD0 - HOOK_D - WEIGHT_H), s)
    wheels, rs, hy = draw_moving(f, YD0, 0.3, False)
    for i, r in enumerate(rs):
        draw_rope(f, r, RCOL[i], 2.0, end_y=YD0 + 10 if i == 2 else None)
    for d in (-W_SPREAD, W_SPREAD):
        draw_weight(f, DX["D1"] + XW + d, YD0 - HOOK_D, "W/2")
    lab = [("T", 2, 0), ("T", 2, 1), ("T", 2, 2), ("3T", 1, 0), ("3T", 1, 1), ("3T", 1, 2), ("9T", 0, 0), ("9T", 0, 1), ("9T", 0, 2)]
    for s_, i, j in lab:
        p, q = rs[i]["segs"][j][:2]
        if j == 2 and i == 2:
            p, q = p, (q[0], YD0 + 10)
        ym = (p[1] + q[1]) / 2 + (8 if j == 1 else (-8 if j == 0 else 0))
        f.text(p[0] + 1.2, ym, s_, "s", "start", color=RCOL[i])
    for k in ("A", "B", "C"):
        x, y = wheels[k]
        f.text(x - RO[k] - 2, y - 2, k, "t", "end")
    for k in ("D1", "D2", "D3"):
        f.text(DX[k], YD0 - RO[k] - 5, k, "s")
    para(f, 330, 80, [
        "줄 3(빨강)의 힘이 T 면, C 는 줄 3 의 세 가닥(아랫 눈·도르래 양쪽)에 끌려요. 그래서 C 를 매단 줄 2(파랑)는 3T, 같은 까닭으로 B 를 매단 줄 1(갈색)은 9T 예요.",
        "짐 도르래 D1 은 2T, D2 는 6T, D3 는 18T 로 들어 모두 26T = 3 × 3 × 3 − 1. 줄 한 단마다 3배씩 늘어요.",
        "거꾸로 짐이 1 오를 때 B 는 2, C 는 8 내려오고 손은 26 움직여요.",
        "견주기 — 020: 줄 끝 셋이 모두 짐에 매여 4T + 2T + T = 7배(2³ − 1). 022: 줄 끝이 모두 들보(고정점)에 매여 2 × 2 × 2 = 8배. "
        "019: 줄 끝이 위 블록의 아랫 눈에 매이고 가운데가 짐 도르래를 감아 단마다 3배, 26배(3³ − 1).",
        "가닥 7개가 모두 곧게 서도록 짐 도르래는 짝 도르래의 절반 크기예요(D3 = A ÷ 2, D2 = B ÷ 2, D1 = C ÷ 2).",
        "계산: " + rows["실제 자리로 잰 이동 비(끝 ÷ 짐)"][2] + ".",
        "단마다: " + rows["B·C 가 움직이는 길이(짐 : B : C)"][2] + ".",
        "짐 막대: " + rows["짐 막대가 기울지 않음"][2] + ".",
    ], 550)
    out.append(f.save("019-parts.svg", "019 도르래 배열 (19) 원리 그림"))

    # ── 조립 그림 ──
    f = Fig(900, 1180)
    f.text(20, 32, "019 조립 — 앞에서 본 모습(틀은 뒤라 흐리게). 왼쪽: 처음, 오른쪽: 끝까지 당겼을 때", "h", "start", px=True)
    f.at(130, 600, 2.2)
    _scene(f, YD0, "처음: 짐이 책상 바로 위")
    for x, s_ in ((A_X, "7번"), (TIE_X, "1번")):
        hole_tag(f, x, TOP, s_, dy=7.5)
    f.at(560, 600, 2.2)
    _scene(f, y1, f"끝: 짐 {y1 - YD0:.0f} mm 오름(C 가 짐 막대 가까이)")
    for x, s_ in ((A_X, "7번"), (TIE_X, "1번")):
        hole_tag(f, x, TOP, s_, dy=7.5)
    y = para(f, 20, 650, [
        "숫자는 위 틀 윗변 구멍 번호예요. 7번 A 축(A 걸이 5칸 빔 두 개가 A 도르래 양옆에), 1번 두 틀 잇는 축. 줄 1 갈색, 줄 2 파랑, 줄 3 빨강.",
        f"짐은 {YD0:.1f} → {y1:.1f} mm({y1 - YD0:.1f} mm) 오르고, B 는 {yb0 - yb1:.1f} mm, C 는 {yc0 - yc1:.1f} mm 내려와요. 손은 {hy0 - hy1:.0f} mm(= {(hy0 - hy1) / (y1 - YD0):.2f}배) 당겨요.",
        "끝은 책상보다 아래로 내려가므로 틀 아래쪽에서 앞 틀 창 밖으로 빼어 당겨요.",
        f"짐 막대 판: 구멍 D1 · D2 · D3 를 {_x_rel()['D2']:.1f} mm, {_x_rel()['D3'] - _x_rel()['D2']:.1f} mm 사이로, 추 구멍 두 개는 D1 에서 오른쪽 {XW - W_SPREAD:.1f}·{XW + W_SPREAD:.1f} mm, 아래 {HOOK_D:.0f} mm.",
    ], 540)
    draw_side(f, 620, 700, 2.6, "A 축(옆에서, 왼쪽이 앞)")
    f.table(20, max(y, 780) + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] + [
        ("print", "A 도르래 Ø42.4", "1개", pulley_plan("A")), ("print", "B 도르래 Ø29.6", "1개", pulley_plan("B")),
        ("print", "C·D3 도르래 Ø22.4", "2개", pulley_plan("C")), ("print", "D1 도르래 Ø12.4", "1개", pulley_plan("D1")),
        ("print", "901 작은 도르래(D2)", "1개", CM.pulley_plan("small")), ("print", "짐 막대 판", "2장", plate_geom()),
        ("buy", "끈", "1.6 m"), ("buy", "50 g 고리 추", "2개")])
    out.append(f.save("019-assembly.svg", "019 도르래 배열 (19) 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
@lru_cache(None)
def check():
    y1 = yd_max()
    (yb0, yc0), rs0, hy0 = state(YD0)
    (yb1, yc1), rs1, hy1 = state(y1)
    du = y1 - YD0
    ma = (hy0 - hy1) / du
    e = 0.05
    ma0 = (state(YD0)[2] - state(YD0 + e)[2]) / e
    rb, rc = (yb0 - yb1) / du, (yc0 - yc1) / du
    cmin = dict(ww=99.0, wa=99.0, ff=99.0, rw=99.0, ra=99.0, sl=0.0)
    for yd in samples():
        c = clearances(yd)
        for k in cmin:
            cmin[k] = max(cmin[k], c[k]) if k == "sl" else min(cmin[k], c[k])
    t, t2, t1 = tensions(XW)
    m_b, m_c = masses()
    m_bar, _ = _bar_parts_mass(XW)
    th0 = tilt_for()
    th_c = max(abs(tilt_for(dm_c=d)) for d in (-1.0, 1.0))
    th_b = max(abs(tilt_for(dm_b=d)) for d in (-1.0, 1.0))
    xr = _x_rel()
    gaps = {"hand~C": None}
    strands = [C_X - R["C"], C_X, C_X + R["C"], B_X, B_X + R["B"], A_X, A_X + R["A"]]
    sgap = min(b - a for a, b in zip(strands[:-1], strands[1:])) - 2 * ROPE_R
    walls = {k: (RO[k] - CM.PUL_DEPTH) - P.AX_LEN / 2 for k in ("A", "B", "C", "D1")}
    pw = min_wall(plate_geom())
    lens = [r["L"] for r in rs0[:2]]
    l3 = TOTAL3 + 30.0
    stack = sum(w for _, w in STACK)
    tie = sum(w for _, w in TIE_STACK)
    pull_per_cm = 10 * ma
    return [
        holes_row(),
        overlap_row(),
        ("설계표 원리(실제 배율 공식)", True, "줄 3 = T, 줄 2 = 3T, 줄 1 = 9T(블록마다 세 가닥) → 짐 = 2T + 6T + 18T = 26T = 3³ − 1. 판화처럼 손 줄이 25° 기울면 약 25배, 여기는 곧게 당겨 26"),
        ("실제 자리로 잰 이동 비(끝 ÷ 짐)", abs(ma - 26) < 0.1 and abs(ma0 - 26) < 0.1, f"처음 근처 {ma0:.3f}, 전체 {ma:.3f}"),
        ("B·C 가 움직이는 길이(짐 : B : C)", abs(rb - 2) < 0.05 and abs(rc - 8) < 0.1, f"1 : {rb:.2f} : {rc:.2f} (이상 1 : 2 : 8)"),
        ("짐이 오르는 길이(틀 높이 안)", du >= 8, f"짐 {YD0:.1f} → {y1:.1f} mm({du:.1f} mm) — 끝을 {hy0 - hy1:.0f} mm 당겨야 함(1 cm 오르는 데 {pull_per_cm:.0f} cm). 위는 C 걸이 빔이 짐 막대 판에서 1 mm"),
        ("가닥이 모두 곧게", cmin["sl"] < 0.05, f"가장 기운 가닥 {cmin['sl']:.3f}° (짐 도르래 = 짝의 절반, B·C 가 접선 아래) — 가닥 x: " + ", ".join(f"{x:.1f}" for x in strands)),
        ("짐 도르래 간격", True, f"D1–D2 {xr['D2']:.1f} = 1.5 × 13.6 − 0.5 × 10, D2–D3 {xr['D3'] - xr['D2']:.1f} = 1.5 × 20 − 0.5 × 13.6 (8 mm 간격이 아니라 짐 막대를 출력)"),
        ("짐 막대가 기울지 않음", abs(th0) < 0.5 and th_c < 6 and th_b < 3,
         f"두 추 구멍의 가운데가 D1 에서 {XW:.1f} mm(세 줄 힘의 가운데) → 기울기 {th0:.2f}°; 추가 축 줄보다 {HOOK_D:.0f} mm 아래라 C 무게가 ±1 g 틀려도 {th_c:.1f}°, B 가 ±1 g 틀려도 {th_b:.1f}° 에서 멈춤"),
        ("손 힘(추 100 g)", t > 0.5, f"T = (추 100 + 막대 {m_bar:.1f} − 8 × C {m_c:.1f} − 2 × B {m_b:.1f}) ÷ 26 ≈ {t:.2f} g(줄 2 {t2:.1f} g, 줄 1 {t1:.1f} g). B·C 무게가 짐 쪽을 거꾸로 당겨 아주 작음(어림, 마찰 빼고)"),
        ("이웃 가닥 사이", sgap >= 1.5, f"가장 가까운 두 가닥 사이 {sgap:.1f} mm(rB − rC 3.6, rA − rB 6.4)"),
        ("도르래끼리 겹치지 않음", cmin["ww"] >= 1.0, f"가장 가까운 테 사이 {cmin['ww']:.2f} mm"),
        ("눈·추 축과 남의 도르래", cmin["wa"] >= 1.0, f"가장 가까운 거리 {cmin['wa']:.2f} mm"),
        ("걸이 빔·짐 막대 판(앞뒤 층)끼리", cmin["ff"] >= 1.0, f"가장 가까운 거리 {cmin['ff']:.2f} mm"),
        ("줄이 남의 도르래에 닿지 않음", cmin["rw"] >= 1.0, f"가장 가까운 거리 {cmin['rw']:.2f} mm"),
        ("줄이 남의 축에 닿지 않음", cmin["ra"] >= 1.0, f"가장 가까운 거리 {cmin['ra']:.2f} mm"),
        ("B·C 처음 자리", YB0 + EYE_B + AX_R <= TOP - math.sqrt(RO["A"] ** 2 - R["A"] ** 2) - 1.0 + 1e-9,
         f"B {YB0:.1f}(윗 눈 축이 A 테에서 1 mm), C {YC0:.1f}(테가 B 아랫 눈 축에서 1 mm), 짐 {YD0:.1f}(추가 책상 위 {YD0 - HOOK_D - WEIGHT_H - TABLE:.1f} mm, 오른쪽 추가 아래 9칸 축 위 {YD0 - HOOK_D - WEIGHT_H - AX_R:.1f} mm)"),
        ("축 자리가 레고 구멍 위", abs(A_X / STUD - round(A_X / STUD)) < 1e-9 and 0 <= A_X <= 80,
         f"A x {A_X:.0f}(위 틀 윗변 7번), 잇는 축 x {TIE_X:.0f}(1번), A 눈은 5칸 빔 5번, B·C 눈은 빔 구멍. 짐 막대만 8 mm 간격이 아님(출력 판)"),
        ("A 축·잇는 축 길이", stack <= 64 and tie <= 64, f"A 축 {stack:.1f} ≤ 64, 잇는 축 {tie:.1f} ≤ 64 (8칸 축)"),
        ("걸이·짐 막대가 두 틀 사이에 들어감", (GAP - 3 * T) / 2 >= 5, f"두께 {3 * T:.1f}, 두 틀 사이 {GAP:.0f} → 양쪽 {(GAP - 3 * T) / 2:.1f} mm 틈"),
        ("새 도르래 살 두께", min(walls.values()) >= 2.0, ", ".join(f"{k} {v:.2f}" for k, v in walls.items()) + " mm(홈 바닥 − 십자 구멍 반)"),
        ("짐 막대 판 살 두께", pw >= 2.0, f"가장 얇은 곳 {pw:.2f} mm"),
        ("끈 길이", True, f"줄 1 {lens[0]:.0f}, 줄 2 {lens[1]:.0f}, 줄 3 약 {l3:.0f} mm(당길 몫 {hy0 - hy1:.0f} 포함) + 매듭"),
        ("모든 줄·도르래가 한 면", True, f"도르래 6개 홈 가운데와 눈 축의 묶는 자리가 모두 z {ZR:.0f}"),
    ]
