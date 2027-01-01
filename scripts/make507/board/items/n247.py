# 247 측연추 분리 장치 — 출력만으로 만들기
# 막대를 끈 두 가닥으로 매달아 내려요. 막대 앞에 노란 밀대(아래가 발)와 빨간 걸쇠가 있고, 구멍 뚫린 추가 막대를 둘러싼 채 걸쇠 이 위에 얹혀요.
# 발이 바닥 받침에 닿으면 발은 멈추고 막대만 더 내려가요. 밀대의 비스듬한 홈이 걸쇠 핀을 옆으로 밀어 걸쇠를 접고, 추가 떨어져요. 빈 막대만 끌어 올려요.
# 원본(src/mm507/models/m247.ts, docs/mm507-sheets/247.md)과 다르게 한 것은 GUIDE.simplify.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 막대 좌표: 원점 = 막대 가운데 아래 끝. s = 밀대가 막대에 대해 오른 높이, th = 걸쇠가 접힌 각(시계 방향, 도).
import math
import os
import re
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, MultiPoint, Point, Polygon, box
from shapely.ops import unary_union

if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402

NO = 247
NAME = "측연추 분리 장치"
MODEL = "m247"
DEG = math.pi / 180
RHO, G9 = 1.24e-3, 9.81e-3
MU, MU_HI = 0.35, 0.5                                   # PLA 끼리의 어림 마찰, 거친 경우

# ═════════════════ 자리 ═════════════════
H_PL, H_PR, H_HK = "D15", "R15", "R7"                   # 왼쪽 끈 기둥, 오른쪽 끈 기둥, 고리 걸이
PL, PR, HK = K.hole(H_PL), K.hole(H_PR), K.hole(H_HK)
H_PEG = ["D4", "D9", "D13", "I15", "M15", "R4", "R9", "R12"]
H_SEA = ["H1", "N1"]

# ── 앞뒤 ──
Z_PL = 4.0                                              # 받침틀 판
ZR = 18.0                                               # 막대 뒷면
ZRF = ZR + 6.0                                          # 막대 앞면
ZL0, ZL1 = ZRF + 0.4, ZRF + 6.4                         # 걸쇠
ZP0, ZP1 = ZRF + 6.8, ZRF + 13.8                        # 밀대
ZPIV = ZRF + 6.6                                        # 걸쇠 축 기둥 끝
ZCAP = ZR + 20.0                                        # 밀대 마개
ZSCAP = ZR + 15.0                                       # 끈 꼬치 마개
CAP_L, CAP_R = 6.0, 7.0
ZPOST, PCAP_Z0, PCAP_R = 30.0, 30.2, 12.8               # 끈 기둥 앞 끝, 마개
POST_R, HOOK_R = 10.5, 7.0
ZSTR = ZR + 9.0                                         # 끈이 지나는 앞뒤 자리
SK_POST, SK_PEG, SK_Q, SK_S = 40, 10, 25, 20

# ── 막대(막대 좌표) ──
RW = 14.4                                               # 막대 반 폭
ROD_TOP = 96.0
BAR = (-43.0, 84.0, 43.0, ROD_TOP)                      # 끈을 매는 가로대
S_AT = [(-38.0, 91.0), (38.0, 91.0)]                    # 끈 꼬치
PV = (-6.0, 38.0)                                       # 걸쇠 축
PIV_R, PIV_BORE = 4.5, 9.8
PIN_AT, PIN_R, CAM_W = 22.0, 4.0, 8.8                   # 걸쇠 핀(축에서 위로), 캠 홈 폭
Q1, Q2 = (-4.1, 6.0), (-3.0, 90.0)                      # 밀대 안내 기둥
Q_R, Q_W = 4.75, 10.05
NUB = (9.2, 67.0, RW, 77.95)                             # 밀대 옆 턱: 아래 면은 발을 밀어 올릴 때, 윗면은 발을 당길 때 밀대를 멈춤
# ── 걸쇠, 밀대 ──
TIP, TOOTH_Y = 19.8, 24.0                               # 걸쇠 이 끝, 윗면
TH_MAX, DWELL, STROKE = 26.0, 4.0, 18.0
FOOT = -28.0                                            # 발 밑면(밀대가 다 내려온 때)
# ── 추 ──
BH = 14.8                                               # 구멍 반 폭
BD0, BD1 = ZR - 0.6, ZR + 26.6                          # 구멍의 뒤, 앞
ZC = (BD0 + BD1) / 2
W_R, W_H, W_CH = 25.0, 24.0, 1.0
REC, REC_X = 6.0, 20.6                                  # 추 밑면의 걸쇠 홈: 깊이, 바깥 가장자리 x
WIN = (5.0, 14.0, 14.0)                                  # 추 앞벽의 걸쇠 창: x0, x1, 추 바닥에서 높이(폭 9 라 손가락이 못 들어감)

# ── 바닥 받침과 높이 ──
SEA = 14.0                                              # 받침 윗면
Y_TOUCH = SEA - FOOT                                    # 발이 닿는 막대 높이
Y_LOW = Y_TOUCH - STROKE                                # 가장 낮은 막대 높이
Y_UP = 68.0                                             # 가장 높이 당긴 막대 높이
SEA_Z = (Z_PL, 58.0)


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=96):
    return K.prism(circ(r, c, n), z0, z1)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def taper(a, ra, b, rb):
    return MultiPoint([*circ(ra, a, 64).exterior.coords, *circ(rb, b, 64).exterior.coords]).convex_hull


def rot_pt(p, a):
    c, s = math.cos(a * DEG), math.sin(a * DEG)
    return (c * p[0] - s * p[1], s * p[0] + c * p[1])


def th_of(s):
    return TH_MAX * min(max((s - DWELL) / (STROKE - DWELL), 0.0), 1.0)


def pin_at(th):
    """걸쇠 핀(막대 좌표)"""
    q = rot_pt((0.0, PIN_AT), -th)
    return (PV[0] + q[0], PV[1] + q[1])


# ═════════════════ 평면 윤곽 ═════════════════
@lru_cache(None)
def latch_outline():
    """걸쇠(제 좌표: 원점 = 축)"""
    rel = lambda p: (p[0] - PV[0], p[1] - PV[1])                         # noqa: E731
    tooth = box(*rel((12.0, TOOTH_Y - 6.0)), *rel((TIP, TOOTH_Y)))
    arm = taper((0.0, 0.0), 7.5, rel((13.5, TOOTH_Y - 3.0)), 3.0)
    tail = taper((0.0, 0.0), 7.5, (0.0, PIN_AT), 5.5)
    return unary_union([circ(7.5), arm, tooth, tail]).simplify(0.01)


@lru_cache(None)
def latch_plan():
    return latch_outline().difference(circ(PIV_BORE / 2))


@lru_cache(None)
def cam_line():
    """캠 홈의 가운데 선(밀대 좌표, 다 내려온 때): 핀이 밀대에 대해 지나는 길"""
    pts = []
    for s in np.linspace(-0.4, STROKE + 0.4, 80):
        x, y = pin_at(th_of(s))
        pts.append((x, y - s))
    return LineString(pts)


def slot(c):
    return LineString([(c[0], c[1] + 0.4), (c[0], c[1] - STROKE - 0.4)]).buffer(Q_W / 2, 32)


@lru_cache(None)
def plunger_outline():
    pad = box(-13.0, FOOT, 13.0, FOOT + 8.0)
    stem = box(-11.5, FOOT + 5.0, 3.2, 30.0)
    mid = Polygon([(-12.5, 28.0), (12.0, 28.0), (12.0, 49.0), (9.0, 49.0), (4.5, 60.0), (4.5, 67.0), (-12.5, 67.0)])
    neck = box(-10.5, 64.0, 4.5, 98.0)
    head = box(-10.5, 78.0, 11.2, 98.0)
    return unary_union([pad, stem, mid, neck, head])


@lru_cache(None)
def plunger_plan():
    return plunger_outline().difference(unary_union([cam_line().buffer(CAM_W / 2, 32), slot(Q1), slot(Q2)]))


@lru_cache(None)
def rod_outline():
    return unary_union([box(-RW, 0.0, RW, ROD_TOP), box(*BAR)])


def rod_holes():
    return [Q1, Q2, *S_AT]


@lru_cache(None)
def frame_outline():
    g = unary_union([box(-82.0, 154.0, 82.0, 168.0), box(-76.0, 46.0, -62.0, 168.0), box(62.0, 46.0, 78.0, 168.0)])
    return g.buffer(4.0, 16)


def frame_holes():
    return [PL, PR, HK, *(K.hole(h) for h in H_PEG)]


def sea_front():
    return box(-34.0, K.BASE_TOP, 34.0, SEA)


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def frame_asm():
    m = K.prism(frame_outline(), 0.0, Z_PL)
    m += cyl(POST_R, Z_PL - 0.01, ZPOST, PL) + cyl(POST_R, Z_PL - 0.01, ZPOST, PR) + cyl(HOOK_R, Z_PL - 0.01, ZPOST, HK)
    for c in frame_holes():
        m -= cyl(K.FIT_D / 2, -1.0, 45.0, c, 64)
    return m


@lru_cache(None)
def sea_asm():
    """바닥 받침: 윗면이 바다 밑바닥, 뒤의 귀를 뒤판에 꼬치로 고정"""
    tab = box(-37.0, K.BASE_TOP, 37.0, 26.0)
    m = K.prism(tab, 0.0, Z_PL) + K.prism(sea_front(), Z_PL - 0.01, SEA_Z[1])
    for h in H_SEA:
        m -= cyl(K.FIT_D / 2, -1.0, Z_PL + 0.5, K.hole(h), 64)
    return m


@lru_cache(None)
def rod_local():
    m = K.prism(rod_outline(), ZR, ZRF)
    m += cyl(PIV_R, ZRF - 0.01, ZPIV, PV)
    m += cyl(Q_R, ZRF - 0.01, ZP1, Q1) + cyl(Q_R, ZRF - 0.01, ZP1, Q2)
    m += K.prism(box(*NUB), ZRF - 0.01, ZP1)
    for c in rod_holes():
        m -= cyl(K.FIT_D / 2, ZR - 1.0, 60.0, c, 64)
    return m


@lru_cache(None)
def latch_local():
    """걸쇠 한 몸(축 둘레 좌표): 앞으로 핀이 섬"""
    return K.prism(latch_plan(), ZL0, ZL1) + cyl(PIN_R, ZL1 - 0.01, ZP1 - 0.2, (0.0, PIN_AT), 64)


@lru_cache(None)
def plunger_local():
    return K.prism(plunger_plan(), ZP0, ZP1)


@lru_cache(None)
def weight_print():
    """추: 뽑는 자세(구멍이 위아래). 위아래 모서리를 45도로 깎은 둥근 통"""
    m = mf.Manifold.batch_hull([cyl(W_R, W_CH, W_H - W_CH), cyl(W_R - W_CH, 0.0, W_H)])
    m -= mf.Manifold.cube((2 * BH, BD1 - BD0, W_H + 2.0)).translate((-BH, -(BD1 - BD0) / 2, -1.0))
    y0, y1 = ZL0 - 0.8 - ZC, ZL1 + 0.8 - ZC                          # 걸쇠 이가 들어가는 홈(뽑을 때는 위, 쓸 때는 아래)
    m -= mf.Manifold.cube((REC_X - BH + 0.1, y1 - y0, REC + 1.0)).translate((BH - 0.1, y0, W_H - REC))
    return m - mf.Manifold.cube((WIN[1] - WIN[0], W_R, WIN[2] + 1.0)).translate((WIN[0], (BD1 - BD0) / 2 - 0.5, W_H - WIN[2]))     # 앞벽 창


@lru_cache(None)
def weight_local():
    return weight_print().rotate((90.0, 0.0, 0.0)).translate((0.0, W_H, ZC))


def cap_solid(r, depth):
    return cyl(r, 0.0, CAP_L) - cyl(K.FIT_D / 2, -1.0, depth, n=64)


def rod_at(y):
    return rod_local().translate((0.0, y, 0.0))


def latch_at(y, th):
    return latch_local().rotate((0.0, 0.0, -th)).translate((PV[0], y + PV[1], 0.0))


def plunger_at(y, s):
    return plunger_local().translate((0.0, y + s, 0.0))


def weight_at(wy):
    return weight_local().translate((0.0, wy, 0.0))


def qcap_at(y, c, z):
    return cap_solid(CAP_R, 5.4).translate((c[0], y + c[1], z))


def pcap_at(c):
    return cap_solid(PCAP_R, 4.2).translate((c[0], c[1], PCAP_Z0))


# ═════════════════ 걸쇠와 추 ═════════════════
@lru_cache(None)
def support(th, e=0.0, edge=None):
    """걸쇠가 th 도 접힌 때 추 밑면이 얹히는 높이(막대 좌표). 받치는 데가 없으면 None. edge: 추 구멍 가장자리 x"""
    edge = BH - e if edge is None else edge
    g = latch_outline().buffer(e, 16) if e else latch_outline()
    g = affinity.translate(affinity.rotate(g, -th, origin=(0, 0)), *PV)
    q = g.intersection(box(edge, -50.0, 60.0, 120.0))
    return None if q.is_empty or q.area < 1e-3 else q.bounds[3]


def tip_x(th, e=0.0):
    g = latch_outline().buffer(e, 16) if e else latch_outline()
    return affinity.translate(affinity.rotate(g, -th, origin=(0, 0)), *PV).bounds[2]


@lru_cache(None)
def s_release(e=0.0, edge=None):
    """걸쇠 이가 추 구멍 가장자리 안으로 다 들어가는 밀대 높이"""
    lo, hi = 0.0, STROKE
    if support(th_of(hi), e, edge) is not None:
        return None
    for _ in range(30):
        m = (lo + hi) / 2
        lo, hi = (lo, m) if support(th_of(m), e, edge) is None else (m, hi)
    return lo


def w_on(y, s, e=0.0):
    """막대 높이 y, 밀대 s 일 때 걸쇠에 얹힌 추의 밑면 높이"""
    return y + support(round(th_of(min(s, s_release(e) - 0.01)), 4), e) - REC


def s_of(y):
    return min(max(Y_TOUCH - y, 0.0), STROKE)


ASM = (Y_UP, 0.0, Y_UP + TOOTH_Y - REC + 0.02)


def movers(state):
    """state = (막대 높이, 밀대 s, 추 밑면 높이)"""
    y, s, wy = state
    return {"막대": rod_at(y), "걸쇠": latch_at(y, th_of(s)), "밀대": plunger_at(y, s), "추": weight_at(wy),
            "밀대 아래 마개": qcap_at(y, Q1, ZCAP), "밀대 위 마개": qcap_at(y, Q2, ZCAP),
            "아래 꼬치": sk(Q1, ZR, ZR + SK_Q).translate((0, y, 0)), "위 꼬치": sk(Q2, ZR, ZR + SK_Q).translate((0, y, 0)),
            "왼쪽 끈 꼬치": sk(S_AT[0], ZR, ZR + SK_S).translate((0, y, 0)), "오른쪽 끈 꼬치": sk(S_AT[1], ZR, ZR + SK_S).translate((0, y, 0)),
            "왼쪽 끈 마개": qcap_at(y, S_AT[0], ZSCAP), "오른쪽 끈 마개": qcap_at(y, S_AT[1], ZSCAP),
            "끈": strings(y)}


# ═════════════════ 끈 ═════════════════
CORD_D = 1.5


def tangent(p, c, r, side):
    """점 p 에서 원(c, r)에 닿는 점. side +1/-1 은 어느 쪽"""
    dx, dy = p[0] - c[0], p[1] - c[1]
    d = math.hypot(dx, dy)
    a = math.atan2(dy, dx) + side * math.acos(min(r / d, 1.0))
    return (c[0] + r * math.cos(a), c[1] + r * math.sin(a))


def string_len(y):
    """오른쪽 끈 꼬치에서 오른쪽 기둥 꼭대기까지(어림)"""
    k = (S_AT[1][0] + K.SKEWER_D / 2 + CORD_D / 2 + 0.1, y + S_AT[1][1])
    t = tangent(k, PR, POST_R + CORD_D / 2 + 0.1, -1)
    top = (PR[0], PR[1] + POST_R + CORD_D / 2 + 0.1)
    a = math.atan2(t[1] - PR[1], t[0] - PR[0])
    return math.dist(k, t) + (POST_R + CORD_D / 2) * abs(a - math.pi / 2), k, t, top, a


def ring_point(y):
    """손가락 고리 자리: 걸이에 건 때(Y_UP)에서 끈이 나간 만큼 위로"""
    pull = string_len(y)[0] - string_len(Y_UP)[0]
    r = POST_R + CORD_D / 2 + 0.1
    out = (PR[0] + r, PR[1])
    low = (HK[0], HK[1] + 8.1)
    L = math.dist(out, low)
    f = max(L - pull - (18.0 if pull > 0.3 else 0.0), 4.0) / L              # 걸이에서 벗긴 고리는 걸이보다 위에
    return (out[0] + f * (low[0] - out[0]), out[1] + f * (low[1] - out[1])), pull


def cord_lines(y):
    """끈 두 가닥의 꺾은선과 손가락 고리"""
    r = POST_R + CORD_D / 2 + 0.1
    lines = []
    for side, c, at in ((-1, PL, S_AT[0]), (1, PR, S_AT[1])):
        k = (at[0] + side * (K.SKEWER_D / 2 + CORD_D / 2 + 0.1), y + at[1])
        t = tangent(k, c, r, -side)
        a = math.atan2(t[1] - c[1], t[0] - c[0]) / DEG
        arc = [(c[0] + r * math.cos(v * DEG), c[1] + r * math.sin(v * DEG)) for v in np.linspace(a, 90.0, 10)]
        lines.append([k, *arc])
    ring, _ = ring_point(y)
    ts = [tangent(ring, PR, r, sd) for sd in (1, -1)]
    a1 = max((math.atan2(q[1] - PR[1], q[0] - PR[0]) / DEG for q in ts), key=lambda v: math.cos(v * DEG))     # 기둥 오른쪽에서 떠나는 점
    arc = [(PR[0] + r * math.cos(v * DEG), PR[1] + r * math.sin(v * DEG)) for v in np.linspace(90.0, min(a1, 90.0), 10)]
    lines.append([lines[0][-1], *arc, ring])
    return lines, (ring[0], ring[1] - 8.1)


def strings(y):
    lines, rc = cord_lines(y)
    ball = mf.Manifold.sphere(CORD_D / 2, 8)
    m = mf.Manifold()
    for ln in lines:
        for a, b in zip(ln, ln[1:]):
            if math.dist(a, b) > 0.05:
                m += mf.Manifold.batch_hull([ball.translate((a[0], a[1], ZSTR)), ball.translate((b[0], b[1], ZSTR))])
    return m + K.prism(circ(8.8, rc).difference(circ(7.4, rc)), ZSTR - CORD_D / 2, ZSTR + CORD_D / 2)


# ═════════════════ 무게 ═════════════════
def mass_props(m, full=False):
    """(무게 g, x, y): full 이면 속이 꽉 참, 아니면 벽 4겹에 속 15퍼센트"""
    b = m.bounding_box()
    tot = mx = my = 0.0
    for z in np.arange(b[2] + 0.25, b[5], 0.5):
        g = K.D.man_slice(m, float(z))
        if g.is_empty:
            continue
        parts = [(g, 1.0)]
        if not full and min(z - b[2], b[5] - z) >= 1.0:
            inner = g.buffer(-X.WALL)
            if not inner.is_empty:
                parts.append((inner, -0.85))
        for q, w in parts:
            for p in getattr(q, "geoms", [q]):
                dv = w * p.area * 0.5 * RHO
                c = p.centroid
                tot, mx, my = tot + dv, mx + dv * c.x, my + dv * c.y
    return tot, mx / tot, my / tot


@lru_cache(None)
def weights():
    cap = cap_solid(CAP_R, 5.4).volume() * RHO
    return dict(rod=mass_props(rod_local(), True), latch=mass_props(latch_local(), True), plunger=mass_props(plunger_local()),
                weight=weight_print().volume() * RHO, caps=4 * cap, sk=(2 * SK_Q + 2 * SK_S) * math.pi * 2.6 ** 2 * 0.7e-3)


@lru_cache(None)
def forces():
    """걸린 채 발이 바닥에 닿았을 때: 밀대를 올리는 데 드는 힘과 누르는 힘(N)"""
    W = weights()
    bw = W["weight"] * G9
    pl = W["plunger"][0] * G9
    lm, lx, _ = W["latch"]
    a = TIP - PV[0]                                                  # 추가 얹힌 곳까지의 가장 긴 팔
    N = (bw * a + lm * G9 * lx) / PIN_AT                             # 핀이 홈 벽을 미는 힘
    avail = (W["rod"][0] + lm + W["caps"] + W["sk"]) * G9 + bw       # 밀대를 뺀 막대와 추가 밀대에 얹힘
    need = {mu: pl + 2 * mu * N for mu in (MU, MU_HI)}               # 핀과 두 기둥(핀이 그 사이)의 마찰
    # 접히는 구간: 홈의 기운 각(세로에서)
    x0, y0 = pin_at(th_of(DWELL))
    x1, y1 = pin_at(TH_MAX)
    slope = math.atan2(x1 - x0, (y0 - (y1 - (STROKE - DWELL))))
    # 되돌아올 때(추 없음): 밀대 무게가 걸쇠를 다시 내밂
    back = lm * G9 * max(lx, 0.0) / PIN_AT
    phi = math.atan(MU_HI)
    push = pl * (1 - 0.0) / math.tan(slope + phi)
    return dict(bw=bw, pl=pl, N=N, avail=avail, need=need, slope=slope / DEG, back=back, push=push, a=a)


# ═════════════════ 부품, 꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


PARTS = [
    dict(file="247-frame.stl", label="받침틀(판 + 끈 기둥 둘, 고리 걸이, 한 몸)", count=1, make=lambda: flat_make(frame_asm()),
         pose="평평한 뒷면을 바닥에 놓고 기둥이 위로 서게 뽑아요(서포트 없이). 벽 4겹, 밝은 회색"),
    dict(file="247-rod.stl", label="측심 막대(긴 판 + 가로대)", count=1, make=lambda: flat_make(rod_local()),
         pose="평평한 뒷면을 바닥에 놓고 뽑아요(서포트 없이). 벽 4겹, 채움 100퍼센트, 주황색"),
    dict(file="247-latch.stl", label="걸쇠(이와 핀이 한 몸)", count=1, make=lambda: flat_make(latch_local()),
         pose="평평한 뒷면을 바닥에 놓고 핀이 위로 서게 뽑아요(서포트 없이). 채움 100퍼센트, 빨간색"),
    dict(file="247-plunger.stl", label="밀대(발과 비스듬한 홈)", count=1, make=lambda: flat_make(plunger_local()),
         pose="눕혀서 뽑아요(서포트 없이). 벽 4겹, 노란색"),
    dict(file="247-weight.stl", label="추(구멍 뚫린 둥근 통)", count=1, make=lambda: flat_make(weight_print()),
         pose="구멍이 위아래로 뚫리게, 작은 홈과 좁은 창이 있는 면을 위로 해서 세워 뽑아요(서포트 없이). 채움 100퍼센트, 짙은 회색"),
    dict(file="247-seabed.stl", label="바닥 받침(바다 밑바닥)", count=1, make=lambda: flat_make(sea_asm()),
         pose="뒤의 귀를 바닥에 놓고 앞으로 길게 서게 뽑아요(서포트 없이). 갈색"),
    dict(file="247-cap.stl", label="작은 마개", count=4, make=lambda: flat_make(cap_solid(CAP_R, 5.4).rotate((180, 0, 0))), pose="막힌 앞면을 바닥에 놓고 뽑아요"),
    dict(file="247-postcap.stl", label="큰 마개", count=3, make=lambda: flat_make(cap_solid(PCAP_R, 4.2).rotate((180, 0, 0))), pose="막힌 앞면을 바닥에 놓고 뽑아요"),
]
SKEWERS = [
    dict(len=SK_POST, count=3, use="끈 기둥 둘, 고리 걸이(받침틀 기둥 속)", at=[H_PL, H_PR, H_HK]),
    dict(len=SK_Q, count=2, use="밀대를 잡아 주는 기둥 속(막대에)", at=[]),
    dict(len=SK_S, count=2, use="끈을 매는 자리(가로대에)", at=[]),
    dict(len=SK_PEG, count=len(H_PEG) + len(H_SEA), use="받침틀과 바닥 받침을 뒤판에", at=[*H_PEG, *H_SEA]),
]
RINGS = {2: 0}
CORD_A, CORD_B = 40, 30                                  # cm
BUY = [("끈(지름 1.5 mm 안팎 면실 끈. 늘어나는 끈은 안 돼요)", f"{CORD_A} cm 1줄(왼쪽), {CORD_B} cm 1줄(오른쪽)")]
CUT_TXT = f"{SK_POST} mm 3개, {SK_Q} mm 2개, {SK_S} mm 2개, {SK_PEG} mm {len(H_PEG) + len(H_SEA)}개"

GUIDE = dict(
    principle="바다 깊이를 잴 때는 무거운 추를 단 막대를 줄로 내려요. 추는 막대 옆으로 나온 빨간 걸쇠 이 위에 얹혀 있어요. "
              "막대 아래로 나온 노란 발이 바닥에 먼저 닿으면 발은 멈추고 막대만 조금 더 내려가요. 그러면 노란 밀대의 비스듬한 홈이 걸쇠의 핀을 옆으로 밀어 "
              "빨간 이를 막대 쪽으로 접고, 받칠 데가 없어진 추는 떨어져요. 가벼워진 막대만 끌어 올려요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 끈은 {CORD_A} cm와 {CORD_B} cm 두 줄로 잘라요.",
        f"받침틀을 뒤판에 대고 {SK_PEG} mm 꼬치 {len(H_PEG)}개를 {', '.join(H_PEG)} 구멍에 꽂아요. {SK_POST} mm 꼬치 3개를 {H_PL}, {H_PR}, {H_HK} 구멍의 기둥 속에 뒤판 뒷면까지 꽂아요.",
        f"바닥 받침을 뒤판 아래 가운데에 놓고 {SK_PEG} mm 꼬치 2개를 {', '.join(H_SEA)} 구멍에 꽂아요.",
        f"주황 막대의 짧은 기둥에 빨간 걸쇠를 끼워요(핀이 앞으로). {SK_Q} mm 꼬치 2개를 막대의 긴 기둥 속에 꽂아요.",
        "노란 밀대를 덮어요. 긴 홈 둘은 긴 기둥에, 비스듬한 홈은 빨간 핀에 들어가야 해요. 작은 마개 2개를 눌러 끼워요. 발을 밀어 올리면 빨간 이가 들어가야 해요.",
        f"{SK_S} mm 꼬치 2개를 가로대 양 끝 구멍에 뒤에서 꽂아요. 끈 두 줄을 하나씩 매고 작은 마개 2개를 끼워요.",
        f"왼쪽 끈은 왼쪽 기둥과 오른쪽 기둥 위로, 오른쪽 끈은 오른쪽 기둥 위로 넘겨요. 막대가 반듯하게 두 끝을 묶어 손가락 고리를 만들고 큰 마개 3개를 끼워요.",
        "발을 밀어 올린 채 추를 좁은 창이 앞에, 밑면의 홈이 아래 오른쪽에 오게 막대 아래에서 끼워 올리고 발을 놓아요. 빨간 이가 홈에 들어가 추를 받쳐요. 고리는 걸이에 걸어요.",
        "고리를 걸이에서 벗겨 천천히 늦춰요. 발이 바닥에 닿으면 빨간 이가 어떻게 되는지 보고, 고리를 당겨 막대만 올려요.",
    ],
    ask=["발이 바닥에 닿기 전에 막대를 살살 흔들어 봐요. 추가 떨어지지 않는 까닭은 무엇일까요? 밀대의 홈 윗부분 모양을 살펴보세요.",
         "빨간 핀이 비스듬한 홈을 지날 때 어느 쪽으로 밀려요?",
         "막대를 올리면 추는 어디에 남아요? 깊은 바다에서 추를 버리고 올라오면 무엇이 좋을까요?"],
    simplify=[
        "원래 장치는 걸쇠와 스프링이 막대 속 창에 있어요. 여기서는 속이 다 보이게 막대 앞면에 걸쇠와 밀대를 두었어요.",
        "원래의 판 스프링 대신 밀대의 비스듬한 홈이 걸쇠를 접고 다시 내밀어요. 밀대는 제 무게로 내려와요.",
        "공 모양 추 대신 네모 구멍이 뚫린 둥근 통이에요.",
        "흔들려 돌아가지 않게 끈을 두 가닥으로 하고 기둥 둘에 넘겼어요. 진흙 시료를 담는 컵과 배, 물은 만들지 않았어요.",
        "추는 밑면 홈에 들어간 걸쇠 이 한 곳에 얹혀 살짝 기울 수 있어요. 손가락이 이에 닿지 않게 홈 둘레를 남기고, 앞벽에는 손가락이 안 들어가는 좁은 창을 내어 걸쇠 끝이 보여요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 막대, 걸쇠, 추는 채움 100퍼센트로 뽑아요. 밀대의 홈과 걸쇠 핀의 거스러미를 꼭 다듬고, "
         "발을 손가락으로 밀었다 놓으면 밀대가 제 무게로 스르륵 내려오는지 먼저 확인해요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 힘(부러짐, 뽑힘) ═════════════════
def stress_rows():
    H = X.HOLD
    a = TIP - PV[0]
    Npin = H * a / PIN_AT                                            # 추를 50 N 으로 누를 때 핀이 받는 힘
    Rpv = math.hypot(Npin, H)
    pin_arm = (ZP0 + ZP1) / 2 - ZL1
    piv_arm = (ZL0 + ZL1) / 2 - ZRF
    nub_arm = (ZP0 + ZP1) / 2 - ZRF
    sec = latch_outline().intersection(LineString([(9.5, -60.0), (9.5, 0.0)])).length
    head = (11.2 - 4.5)
    ring_load = 2 * H                                                # 고리를 50 N 으로 당기면 기둥에 두 가닥
    T = [("걸쇠 이 뿌리(추를 50 뉴턴으로 누름)", H * (TIP - BH) / (6.0 * 6.0 ** 2 / 6 * 0.7), X.LIM_P),
         (f"걸쇠 팔(같은 힘, 폭 {sec:.1f} mm)", H * (TIP - PV[0] - 9.5) / (6.0 * sec ** 2 / 6 * 0.7), X.LIM_P),
         ("걸쇠 핀 뿌리(같은 힘, 층 사이)", X.post_stress(Npin * pin_arm, PIN_R), X.LIM_X),
         ("걸쇠 축 기둥 뿌리(같은 힘, 층 사이)", X.post_stress(Rpv * piv_arm, PIV_R), X.LIM_X),
         ("밀대 위 기둥 뿌리(핀이 미는 힘의 위 몫, 층 사이)", X.post_stress(Npin * (pin_at(0.0)[1] - Q1[1]) / (Q2[1] - Q1[1]) * nub_arm, Q_R, K.FIT_D / 2), X.LIM_X),
         ("밀대 머리(발을 아래로 50 뉴턴 당길 때 턱에 걸림)", H * (head) / (7.0 * 17.5 ** 2 / 6 * 0.7), X.LIM_P),
         ("옆 턱(발을 위로 50 뉴턴 밀 때, 층 사이)", H * nub_arm / ((NUB[2] - NUB[0]) * (NUB[3] - NUB[1]) ** 2 / 6) * 1.5, X.LIM_X),
         ("발판(발판 한쪽 끝을 위로 50 뉴턴 밀어 휨)", H * 9.8 / (7.0 * 8.0 ** 2 / 6 * 0.7), X.LIM_P),
         ("끈 꼬치(가로대 앞에서 끈을 50 뉴턴)", H * (ZSTR - ZRF) / (math.pi * K.SKEWER_D ** 3 / 32), X.LIM_SK),
         ("가로대 뿌리(한쪽 끈 50 뉴턴)", H * (S_AT[1][0] - RW) / (6.0 * (BAR[3] - BAR[1]) ** 2 / 6 * 0.7), X.LIM_P),
         ("끈 기둥 뿌리(고리를 50 뉴턴 당겨 두 쪽 당김 100 뉴턴, 층 사이)", X.post_stress(ring_load * (ZSTR - Z_PL), POST_R, K.FIT_D / 2), X.LIM_X),
         ("고리 걸이 뿌리(고리를 50 뉴턴, 층 사이)", X.post_stress(H * (ZSTR - Z_PL), HOOK_R, K.FIT_D / 2), X.LIM_X)]
    return T, Npin


def anchors():
    pegs = [*(K.hole(h) for h in H_PEG), PL, PR, HK]
    r = POST_R
    pts = {"왼쪽 기둥 끈 자리": [(PL[0], PL[1] + r, ZSTR)], "오른쪽 기둥 끈 자리": [(PR[0], PR[1] + r, ZSTR)], "걸이": [(HK[0], HK[1], ZSTR)],
           "마개": [(PL[0], PL[1], PCAP_Z0 + CAP_L), (PR[0], PR[1], PCAP_Z0 + CAP_L)]}
    got = X.anchor_pull(frame_outline(), pegs, pts)
    two = [[((PL[0], PL[1] + r, ZSTR), (X.HOLD * 0.7, -X.HOLD * 0.7, 0.0)), ((PR[0], PR[1] + r, ZSTR), (-X.HOLD * 0.3, -X.HOLD * 1.7, 0.0))]]
    got.update(X.anchor_pull(frame_outline(), pegs, {}, more={"고리를 당길 때 두 기둥": two}))
    return got, len(pegs)


# ═════════════════ 끼임 ═════════════════
def fixed_bodies():
    d = {"받침틀 왼쪽 마개": (circ(PCAP_R, PL), PCAP_Z0 + CAP_L), "받침틀 오른쪽 마개": (circ(PCAP_R, PR), PCAP_Z0 + CAP_L),
         "걸이 마개": (circ(PCAP_R, HK), PCAP_Z0 + CAP_L), "바닥 받침": (sea_front(), SEA_Z[1]),
         "바닥판": (box(K.BOARD_X[0], -10.0, K.BOARD_X[1], K.BASE_TOP), 63.0),
         "뒤판과 받침판": (unary_union([frame_outline(), box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])]), Z_PL)}
    return d


def pinch_bodies(e):
    """손가락이 만나는 것 모두(끈은 휘므로 뺌)"""
    fat = lambda g: g.buffer(e, 8) if e else g                                 # noqa: E731
    d = {"막대": ("R", fat(rod_outline()), ZRF),
         "막대 턱": ("R", fat(box(*NUB)), ZP1),
         "막대 마개들": ("R", fat(unary_union([circ(CAP_R, c) for c in (Q1, Q2)])), ZCAP + CAP_L),
         "끈 마개들": ("R", fat(unary_union([circ(CAP_R, c) for c in S_AT])), ZSCAP + CAP_L),
         "걸쇠": ("L", fat(latch_outline()), ZL1),
         "걸쇠 핀": ("L", fat(circ(PIN_R, (0.0, PIN_AT))), ZP1),
         "밀대": ("P", fat(plunger_outline()), ZP1),
         "추": ("W", fat(box(-W_R, 0.0, W_R, W_H)), ZC + W_R)}
    for nm, (g, z) in fixed_bodies().items():
        d[nm] = ("fix", fat(g), z)
    return d


def pose(y, s, wy):
    return {"R": (0.0, (0.0, y)), "L": (-th_of(s), (PV[0], y + PV[1])), "P": (0.0, (0.0, y + s)), "W": (0.0, (0.0, wy))}


HOLD_W = Y_LOW + 42.0                                    # 다시 걸 때 손으로 든 추의 밑면 높이


def paths():
    top = BAR[1] - W_H - 0.1                             # 추를 가로대까지 올린 밑면 높이(막대 좌표)

    def reload_w(y, e):
        s = s_of(y)
        sup = support(round(th_of(s), 4), e) if s < s_release(e) - 0.01 else None
        return HOLD_W if sup is None else max(HOLD_W, y + sup - REC)
    why = "끝 자리는 받침 윗면, 턱, 가로대라 둘레 오차가 바꾸지 않음"
    return [
        X.Path("고리를 늦추고 당기기(추를 얹은 채, 발이 닿기 전)", lambda t, e: pose(t, 0.0, w_on(t, 0.0, e)), Y_TOUCH, Y_UP, "swing"),
        X.Path("발이 닿은 뒤 더 내려 걸쇠가 접히기", lambda t, e: pose(Y_TOUCH - t, t, w_on(Y_TOUCH - t, t, e)), 0.0, lambda e: s_release(e), "swing"),
        X.Path("추가 떨어지기", lambda t, e: pose(Y_TOUCH - s_release(e), s_release(e), w_on(Y_TOUCH - s_release(e), s_release(e), e) * (1 - t) + SEA * t), 0.0, 1.0, "oneway",
               hand=[("W", (0.0, 0.0))]),
        X.Path("빈 막대를 끝까지 내렸다 올리기(추는 받침에)", lambda t, e: pose(t, s_of(t), SEA), Y_LOW, Y_UP, "swing", same=why),
        X.Path("걸쇠가 접힌 막대에 추를 손으로 끼워 올리기", lambda t, e: pose(Y_LOW, STROKE, t), SEA, Y_LOW + top, "swing", same=why),
        X.Path("걸쇠가 나온 막대에서 추를 손으로 들었다 놓기", lambda t, e: pose(Y_UP, 0.0, t), lambda e: w_on(Y_UP, 0.0, e), Y_UP + top, "swing"),
        X.Path("발을 손가락으로 밀어 올리기(추는 받침에)", lambda t, e: pose(Y_UP, t, SEA), 0.0, STROKE, "swing", same=why),
        X.Path("추를 들고 있는 채 고리를 당겨 걸쇠에 다시 얹기", lambda t, e: pose(t, s_of(t), reload_w(t, e)), Y_LOW, Y_UP, "swing"),
    ]


def plays():
    q = lambda g: [(0.0, g, 0.0), (0.0, -g, 0.0), (0.0, 0.0, g), (0.0, 0.0, -g)]     # noqa: E731
    return {"L": q((PIV_BORE - 2 * PIV_R) / 2), "P": q((Q_W - 2 * Q_R) / 2)}


def finger_solids(path, v, e):
    p = next(q for q in paths() if q.name == path).fn(v, e)
    y, s, wy = p["R"][1][1], p["P"][1][1] - p["R"][1][1], p["W"][1][1]
    S_ = statics()
    return [*S_.values(), *(m for n, m in movers((y, s, wy)).items() if n != "끈")]


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, paths(), plays=plays(), no_play={"R": "끈에 매달림", "W": "걸쇠나 받침에 얹힘"}, rules=True, confirm=X.no_finger(finger_solids))


# ═════════════════ 고정 입체 ═════════════════
@lru_cache(None)
def statics():
    holes = unary_union([K.fit_hole(*c) for c in [*frame_holes(), *(K.hole(h) for h in H_SEA)]])
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(holes), -K.BOARD_T, 0),
         "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "받침틀": frame_asm(), "바닥 받침": sea_asm(),
         "왼쪽 기둥 마개": pcap_at(PL), "오른쪽 기둥 마개": pcap_at(PR), "걸이 마개": pcap_at(HK),
         "왼쪽 기둥 꼬치": sk(PL, -K.BOARD_T, -K.BOARD_T + SK_POST), "오른쪽 기둥 꼬치": sk(PR, -K.BOARD_T, -K.BOARD_T + SK_POST),
         "걸이 꼬치": sk(HK, -K.BOARD_T, -K.BOARD_T + SK_POST)}
    for h in H_PEG + H_SEA:
        d[f"꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_PEG)
    return d


def poses():
    """겹침을 볼 자세: 모든 길을 고르게"""
    out = []
    for p in paths():
        for e in (0.0,):
            t0, t1 = p.lim(e)
            for t in np.linspace(t0, t1, 25):
                q = p.fn(float(t), e)
                y = q["R"][1][1]
                out.append((y, q["P"][1][1] - y, q["W"][1][1] + 0.02))
    return out


# ═════════════════ 검사 ═════════════════
def lock_play(s, e):
    """밀대를 s 에 세우고 걸쇠를 접는 쪽으로 돌려 핀이 홈 벽에 닿는 각(도)"""
    wall = plunger_outline().difference(cam_line().buffer(CAM_W / 2 - e, 32))
    wall = affinity.translate(wall, 0.0, s)
    a = 0.0
    while a < 30.0 and circ(PIN_R + e, pin_at(th_of(s) + a)).intersection(wall).area < 0.01:
        a += 0.1
    return a


def seen():
    def latch_(s):                                                   # 추 밑을 받치는 끝(팔·이, x 2 오른쪽)에 2 mm 격자 점(걸쇠와 함께 돎)
        g = latch_outline()
        x0, y0, x1, y1 = g.bounds
        inner = g.buffer(-0.8)
        pts = []
        for x in np.arange(x0 + 1.0, x1, 2.0):
            for y in np.arange(y0 + 1.0, y1, 2.0):
                if PV[0] + x > 2.0 and inner.contains(Point(x, y)):
                    q = affinity.rotate(Point(x, y), -th_of(s[1]), origin=(0, 0))
                    pts.append(np.array((PV[0] + q.x, s[0] + PV[1] + q.y, ZL1 + 0.05)))
        return pts

    def foot_(s):
        return [np.array((x, s[0] + s[1] + FOOT + 3.0, ZP1 + 0.05)) for x in (-10.0, -4.0, 4.0, 10.0)]

    def weight_(s):
        return [np.array((x, s[2] + y, ZC + math.sqrt(W_R ** 2 - x ** 2) + 0.05)) for x in (-12.0, 0.0, 18.0) for y in (6.0, 12.0, 18.0)]

    def solids(s):
        return [m for n, m in {**statics(), **movers(s)}.items() if n not in ("뒤판", "바닥판")]
    eye = X.model_eye((0.3, 1.8, 5.7), (0.0, 1.62, 0.0), (0.0, 80.0, 30.0), 50.0)
    s_r = s_release()
    views = [ASM, (Y_TOUCH, 0.0, Y_TOUCH + TOOTH_Y - REC), (Y_TOUCH - s_r, s_r, SEA), (Y_LOW, STROKE, SEA), (Y_UP, 0.0, SEA)]
    return X.seen({"빨간 걸쇠 끝(추를 받치는 쪽)": latch_, "노란 발": foot_, "추": weight_}, solids, views, eye)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    W = weights()
    F = forces()
    s_r = s_release()
    holes_ok = all(K.name_of(*K.hole(h)) == h for h in (H_PL, H_PR, H_HK, *H_PEG, *H_SEA))
    fo = frame_outline()
    top = max(Y_UP + 98.0, PL[1] + PCAP_R)
    rows.add("자리: 꼬치가 뒤판 구멍에, 구멍 둘레 살 2 mm 이상, 모든 부품이 뒤판 안이고 바닥판 윗면보다 위",
             holes_ok and all(fo.contains(circ(K.FIT_D / 2 + K.MIN_WALL, c)) for c in frame_holes())
             and all(box(-37.0, K.BASE_TOP, 37.0, 26.0).contains(circ(K.FIT_D / 2 + K.MIN_WALL, K.hole(h))) for h in H_SEA)
             and fo.bounds[1] >= K.BASE_TOP and fo.bounds[3] <= K.BOARD_Y[1] and top <= K.BOARD_Y[1] and Y_LOW + FOOT + STROKE >= SEA - 1e-9
             and sea_asm().bounding_box()[1] >= K.BASE_TOP - 1e-6 and ZC - W_R > Z_PL + 1.0 and ZC + W_R < SEA_Z[1] and SEA > K.BASE_TOP,
             f"기둥 {H_PL}, {H_PR}, 걸이 {H_HK}, 틀 {', '.join(H_PEG)}, 받침 {', '.join(H_SEA)}. 가장 높은 곳 {top:.1f}(뒤판 {K.BOARD_Y[1]:g}), 발이 가장 낮을 때 받침 윗면 {SEA:g}(바닥판 윗면 {K.BASE_TOP:g}), 추 뒷면 {ZC - W_R:.1f}")
    # 요점: 잠금, 빠짐, 분리
    lk = {e: max(lock_play(float(s), e) for s in np.linspace(0.0, DWELL - 0.6, 5)) for e in (0.0, 0.3, -0.3)}
    hold_tip = min(tip_x(a, e) - (BH - e + (BH - RW)) for e, a in lk.items())
    rows.add(f"요점 1(걸림): 밀대가 {DWELL:g} mm 안에서 흔들려도 걸쇠는 곧은 홈에 잡혀 추가 안 떨어짐(둘레 오차 0.3 mm 크게, 작게 포함)",
             hold_tip > 2.0 and all(support(th_of(float(s)), e) is not None for e in (0.0, 0.3, -0.3) for s in np.linspace(0.0, DWELL, 9)),
             ", ".join(f"오차 {e:g}: 걸쇠 헐거움 {a:.1f}도" for e, a in lk.items()) + f". 추가 옆으로 끝까지 쏠려도 이가 {hold_tip:.1f} mm 넘게 걸침. 떨어지려면 밀대가 {s_r:.1f} mm 올라야 함")
    rel = {e: s_release(e) for e in (0.0, 0.3, -0.3)}
    worst = {e: (BH - e - (BH - RW)) - tip_x(TH_MAX, e) for e in rel}
    rows.add("요점 2(빠짐): 발이 닿아 밀대가 오르면 걸쇠 이가 추 구멍 안으로 다 접혀 추가 떨어짐(오차 0.3 mm 크게, 작게도)",
             all(v is not None and v < STROKE - 1.5 for v in rel.values()) and min(worst.values()) > 0.5,
             ", ".join(f"오차 {e:g}: 밀대 {v:.1f} mm 에서 빠짐" for e, v in rel.items()) + f"(끝까지 {STROKE:g}). 끝까지 접으면 추가 반대쪽으로 쏠려도 여유 {min(worst.values()):.1f} mm 이상")
    drop = w_on(Y_TOUCH - s_r, s_r) - SEA
    up_gap = (Y_UP + FOOT) - (SEA + W_H)
    rows.add("요점 3(분리): 추가 눈에 보이게 떨어지고, 빈 막대와 발이 받침 위의 추에서 완전히 빠져나옴", drop >= 25.0 and up_gap > 0.5,
             f"추가 {drop:.0f} mm 떨어짐. 끝까지 당기면 내려온 발 밑이 추 윗면보다 {up_gap:.1f} mm 위. 추는 막대에 꿰인 채 받침에 앉아 구르지 않음")
    ratio = F["avail"] / F["need"][MU]
    rows.add("제 무게로 걸쇠를 뺌: 발이 닿으면 막대와 추의 무게가 밀대를 올리는 데 드는 힘보다 큼(마찰 0.35 에서 1.3배 넘게, 0.5 에서도 넘음)",
             ratio >= 1.3 and F["avail"] > F["need"][MU_HI],
             f"추 {W['weight']:.1f} g, 막대 {W['rod'][0]:.1f} g, 걸쇠 {W['latch'][0]:.1f} g, 밀대 {W['plunger'][0]:.1f} g. 곧은 홈 벽을 핀이 미는 힘 {F['N']:.3f} 뉴턴, 밀대를 올리는 데 마찰 0.35 에서 {F['need'][MU]:.2f}, 0.5 에서 {F['need'][MU_HI]:.2f} 뉴턴, 누르는 힘 {F['avail']:.2f} 뉴턴({ratio:.2f}배). "
             f"비스듬한 홈은 세로에서 {F['slope']:.0f}도라 추 무게가 도리어 밀대를 올리는 쪽")
    rows.add("제 무게로 돌아옴: 추가 없으면 밀대가 제 무게로 내려오며 걸쇠를 다시 내밂(마찰 0.5)", F["push"] > 3 * (F["back"] + MU_HI * F["back"]),
             f"밀대 무게가 핀을 옆으로 미는 힘 {F['push']:.3f} 뉴턴, 걸쇠 제 무게가 버티는 힘 {F['back']:.4f} 뉴턴")
    need_hand = F["need"][MU_HI] + 0.1
    rows.add("손 힘: 발을 밀어 걸쇠를 접거나 고리를 당기는 힘이 6.67 뉴턴 아래", max(need_hand, (W["weight"] + W["rod"][0] + W["plunger"][0]) * G9 * 3) <= 6.67,
             f"발을 밀어 올리기 {need_hand:.2f} 뉴턴, 고리 당기기(끈이 기운 것까지 무게의 세 배로 어림) {(W['weight'] + W['rod'][0] + W['plunger'][0]) * G9 * 3:.2f} 뉴턴")
    J_, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 4))
    rows.pinch(nip().merge([J_[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임: 막대, 턱, 마개, 걸쇠, 핀, 밀대, 추, 기둥 마개, 바닥 받침, 바닥판, 뒤판과 받침판(끈은 뺌)")
    imp = W["weight"] * 1e-3 * 9.81 * (drop * 1e-3) / 0.002
    rows.add(f"떨어지는 추와 받침 사이에 낀 손가락: {X.PINCH_LIM:.1f} 뉴턴 아래", imp <= X.PINCH_LIM,
             f"추 {W['weight']:.1f} g 이 {drop:.0f} mm 떨어져 손가락이 2 mm 눌리며 멈추면 {imp:.1f} 뉴턴")
    table, Npin = stress_rows()
    rows.stress(table, note=f"잡고 누르거나 당기는 힘은 50 뉴턴. 추를 위에서 누르면 걸쇠 핀이 {Npin:.0f} 뉴턴을 받음. 매달린 막대를 옆이나 앞뒤로 밀면 끈이 따라 움직여 비켜나므로 휨은 셈하지 않음. 마개를 앞으로 잡아 당겨 빼는 힘은 셈하지 않음(마찰)")
    pulls, n_peg = anchors()
    rows.pegs(pulls, n_peg)
    st = dict(statics())
    P_ = poses()
    v, who, n = X.overlap(st, lambda s: {k: q for k, q in movers(s).items() if k != "끈"}, P_)
    v2, who2, _ = X.overlap(st, lambda s: {"끈": strings(s)}, [float(y) for y in np.linspace(Y_LOW, Y_UP, 9)])
    rows.add("실제 입체끼리 겹침 0(모든 길의 자세, 끈)", max(v, v2) <= X.TOL_V,
             f"{n}자세, 겹침 최대 {v:.4f}{('(' + who + ')') if v > 1e-6 else ''}, 끈 {v2:.4f}{('(' + who2 + ')') if v2 > 1e-6 else ''} 세제곱 mm")
    m = movers(ASM)
    stop = {"걸쇠 앞": X.first_stop(m["걸쇠"], [m["밀대"]], (0, 0, 1)), "걸쇠 뒤": X.first_stop(m["걸쇠"], [m["막대"]], (0, 0, -1)),
            "밀대 앞": X.first_stop(m["밀대"], [m["밀대 아래 마개"], m["밀대 위 마개"]], (0, 0, 1)),
            "밀대 아래로": X.first_stop(m["밀대"], [m["막대"]], (0, -1, 0)), "밀대 위로": X.first_stop(plunger_at(Y_UP, STROKE), [m["막대"]], (0, 1, 0))}
    rows.add("안 빠짐: 걸쇠는 막대와 밀대 사이에, 밀대는 마개와 턱 사이에(0.05 mm 씩 옮겨 봄)", all(w_ > 0.02 and t < 1.2 for t, w_ in stop.values()),
             ", ".join(f"{k} {t:.2f} mm" for k, (t, w_) in stop.items()) + ". 마개는 꼬치에 끼운 마찰로 버팀")
    z, zero = (0, 0, 1), (Y_UP, 0.0)
    wpath = max(X.hit(weight_at(float(wy)), o) for wy in np.linspace(Y_UP - 60.0, Y_UP + BAR[1] - W_H, 60)
                for o in [rod_at(Y_UP), latch_at(Y_UP, TH_MAX), plunger_at(Y_UP, STROKE), qcap_at(Y_UP, Q1, ZCAP), qcap_at(Y_UP, Q2, ZCAP)])
    order = [("받침틀", S0["받침틀"], z, 40), *((f"꼬치 {h}", S0[f"꼬치 {h}"], z, 40) for h in H_PEG),
             ("왼쪽 기둥 꼬치", S0["왼쪽 기둥 꼬치"], z, 45), ("오른쪽 기둥 꼬치", S0["오른쪽 기둥 꼬치"], z, 45), ("걸이 꼬치", S0["걸이 꼬치"], z, 45),
             ("바닥 받침", S0["바닥 받침"], z, 60), *((f"꼬치 {h}", S0[f"꼬치 {h}"], z, 40) for h in H_SEA),
             ("막대", m["막대"], z, 40), ("걸쇠", m["걸쇠"], z, 30), ("아래 꼬치", m["아래 꼬치"], z, 30), ("위 꼬치", m["위 꼬치"], z, 30),
             ("밀대", m["밀대"], z, 30), ("밀대 아래 마개", m["밀대 아래 마개"], z, 20), ("밀대 위 마개", m["밀대 위 마개"], z, 20),
             ("왼쪽 끈 꼬치", m["왼쪽 끈 꼬치"], z, 40), ("오른쪽 끈 꼬치", m["오른쪽 끈 꼬치"], z, 40), ("왼쪽 끈 마개", m["왼쪽 끈 마개"], z, 20), ("오른쪽 끈 마개", m["오른쪽 끈 마개"], z, 20),
             ("왼쪽 기둥 마개", S0["왼쪽 기둥 마개"], z, 20), ("오른쪽 기둥 마개", S0["오른쪽 기둥 마개"], z, 20), ("걸이 마개", S0["걸이 마개"], z, 20)]
    od = X.assembly([S0["뒤판"], S0["바닥판"]], order)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음(앞에서 끼움, 추는 발을 밀어 올린 채 아래에서)", max(bad_[1], wpath) <= X.TOL_V,
             f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]}). 추를 아래에서 올릴 때 {wpath:.4f}")
    got = seen()
    X.seen_row(rows, got)
    X.print_rows(rows, PARTS)
    ok_len = (all(s_["len"] % 5 == 0 for s_ in SKEWERS) and PCAP_Z0 + 2.0 <= -K.BOARD_T + SK_POST <= PCAP_Z0 + 4.0
              and ZCAP + 2.0 <= ZR + SK_Q <= ZCAP + 5.4 and ZSCAP + 2.0 <= ZR + SK_S <= ZSCAP + 5.4 and -K.BOARD_T + SK_PEG <= Z_PL)
    rows.add("꼬치 길이 5 mm 단위, 마개에 2 mm 넘게 물리고 끝이 마개 속, 나머지는 앞으로 안 튀어나옴", ok_len, f"{CUT_TXT}")
    cut = sorted((int(p_), int(c_)) for p_, c_ in re.findall(r"(\d+) mm (\d+)개", T[0].split("예요")[0]))
    used_by = {}
    for t_ in T[1:]:
        for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            used_by[int(x_)] = used_by.get(int(x_), 0) + int(y_)
    used_ = sorted(used_by.items())
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    by = sorted(by.items())
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p_["label"] + " " + p_["pose"] for p_ in PARTS] + [c_["use"] for c_ in SKEWERS] + [b_[0] for b_ in BUY]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not bad and cut == used_ == by and 5 <= len(T) <= 9 and named == {H_PL, H_PR, H_HK, *H_PEG, *H_SEA} and f"{CORD_A} cm" in T[0] and f"{CORD_B} cm" in T[0]
    rows.add("학생 글: 기호와 어려운 말 없음, 꼬치 길이와 개수, 끈 길이, 구멍 이름이 표와 같음", ok, "맞음" if ok else f"틀림 {bad} {cut} {used_} {by} {named}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = {"틀": ("#dbe1e8", "#64748b"), "막대": ("#f3a44a", "#9a5a10"), "걸쇠": ("#e0453a", "#8f1d16"), "밀대": ("#f6cf3a", "#8a6d0a"),
       "추": ("#8a94a3", "#3f4856"), "받침": ("#b08a64", "#6b4423"), "마개": ("#cbd5e1", "#475569"), "바닥": ("#d9b98a", "#9a7b4f")}
ROPE = "#8a6a2e"


def front(state):
    """앞에서 본 모양(세계 좌표)"""
    y, s, wy = state
    mv = lambda g, dy: affinity.translate(g, 0.0, dy)                                    # noqa: E731
    latch = affinity.translate(affinity.rotate(latch_plan(), -th_of(s), origin=(0, 0)), PV[0], y + PV[1])
    pin = circ(PIN_R, (pin_at(th_of(s))[0], y + pin_at(th_of(s))[1]))
    lines, rc = cord_lines(y)
    cords = unary_union([LineString(ln).buffer(0.8, 6) for ln in lines] + [circ(8.8, rc).difference(circ(7.0, rc))])
    return {"틀": frame_outline().difference(unary_union([K.fit_hole(*c) for c in frame_holes()])),
            "막대": mv(unary_union([rod_outline(), box(*NUB)]), y), "걸쇠": latch, "밀대": mv(plunger_plan(), y + s), "핀": pin,
            "추": mv(box(-W_R + W_CH, 0.0, W_R - W_CH, W_H).union(box(-W_R, W_CH, W_R, W_H - W_CH)), wy),
            "구멍": mv(box(-BH, 0.0, BH, W_H), wy),
            "받침": sea_front().union(box(-37.0, K.BASE_TOP, 37.0, 26.0)), "끈": cords,
            "마개": unary_union([circ(CAP_R, (c[0], y + c[1])) for c in (Q1, Q2, *S_AT)]),
            "큰마개": unary_union([circ(PCAP_R, c) for c in (PL, PR, HK)])}


def draw_front(f, g, weight_op=0.45):
    for k in ("틀", "받침", "막대", "걸쇠", "밀대"):
        f.path(g[k], *COL[k], 1.0, 0.95)
    f.path(g["핀"], *COL["걸쇠"], 1.0, 1.0)
    f.path(g["추"], *COL["추"], 1.2, weight_op)
    f.path(g["구멍"], "none", COL["추"][1], 0.7, 0.7)
    f.path(g["끈"], ROPE, ROPE, 0.6, 1.0)
    f.path(g["마개"], *COL["마개"], 0.9, 0.9)
    f.path(g["큰마개"], *COL["마개"], 0.9, 0.9)


def draw_assembly():
    f = K.Fig(1700, 1000)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "고리를 늦춰 막대를 내리면, 노란 발이 바닥 받침에 닿는 순간 빨간 걸쇠가 접히고 추가 떨어져요", "s", "start", px=True)
    s = 4.4
    f.at(700, 900, s)
    f.board()
    f.path(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP), *COL["바닥"], 1.2)
    draw_front(f, front(ASM))
    for h in H_PEG + H_SEA:
        f.skewer_end(*K.hole(h), name="")
        f.text(K.hole(h)[0], K.hole(h)[1] - 6.5, h, "hn", "middle")
    y = Y_UP
    f.label(PL[0] - 6, PL[1] + 4, -124, 172, f"끈 기둥({H_PL})", "end")
    f.label(-19, y + 95, -124, 150, "가로대와 끈", "end")
    f.label(-W_R + 4, y + TOOTH_Y + 14, -124, 112, "추(가운데 구멍에 막대)", "end")
    f.label(-9, y + 58, -124, 90, "비스듬한 홈", "end")
    f.label(-10, y + FOOT + 3, -124, 46, "노란 발(밀대)", "end")
    f.label(-28, 12, -124, 18, "바닥 받침", "end")
    f.label(16, y + 21, 86, 62, "빨간 걸쇠 이", "start")
    f.label(8, y + 74, 86, 138, "주황 막대", "start")
    f.label(HK[0] + 4, HK[1] - 4, 86, 82, f"고리 걸이({H_HK})", "start")
    f.label(PR[0] + 8, PR[1] - 4, 86, 162, f"끈 기둥({H_PR})", "start")
    f.text(1300, 110, "① 닿기 전  ② 닿아서 접힘  ③ 막대만 올림", "t", "start", px=True)
    s_r = s_release()
    for i, (st, lab) in enumerate((((Y_TOUCH, 0.0, Y_TOUCH + TOOTH_Y - REC), "①"), ((Y_TOUCH - s_r - 2, s_r + 2, SEA), "②"), ((Y_UP, 0.0, SEA), "③"))):
        f.at(1300 + 160 * i, 640, 2.4)
        g = front(st)
        f.path(box(-30.0, K.BASE_TOP - 4, 30.0, K.BASE_TOP), *COL["바닥"], 1.0)
        for k in ("받침", "막대", "걸쇠", "밀대"):
            q = g[k].intersection(box(-32.0, 0.0, 32.0, 165.0))
            f.path(q, *COL[k], 0.9, 0.95)
        f.path(g["핀"], *COL["걸쇠"], 0.9, 1.0)
        f.path(g["추"], *COL["추"], 1.0, 0.45)
        f.text(0, -8, lab, "t")
    for i, t_ in enumerate((f"꼬치: {CUT_TXT}", f"끈: {CORD_A} cm(왼쪽), {CORD_B} cm(오른쪽)", "추는 속의 걸쇠가 보이게 흐리게 그렸어요")):
        f.text(1300, 720 + 24 * i, t_, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1600, 1060)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"frame": (270, 340, 2.6), "rod": (700, 340, 3.4), "latch": (965, 330, 5.0), "plunger": (1180, 340, 3.6), "weight": (1440, 320, 3.8),
          "seabed": (330, 780, 3.6), "cap": (760, 780, 5.0), "postcap": (1060, 780, 5.0)}
    for p in PARTS:
        key = p["file"][4:-4]
        m = p["make"]()
        cx, cy, s = at[key]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 34, p["label"].split("(")[0] + (f" {p['count']}개" if p["count"] > 1 else ""), "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in (b[5] - 0.2, b[2] + 0.3):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 2, hw, -hh - 2, f"{2 * hw:.0f}", (0, 13))
        g.text(cx, cy + hh * s + 36, f"세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", "s", "middle", px=True)
    K.notes(g, 1000, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
                      f"작은 마개 4개, 큰 마개 3개, 나머지는 하나씩 뽑아요. 더 살 것: 끈 {CORD_A} cm 와 {CORD_B} cm."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    q = front(ASM)
    s_r = s_release()
    fl = front((Y_UP, STROKE, SEA))
    dn = front((Y_LOW + 4, STROKE - 4, SEA))
    fr = [q["틀"]]
    sea = [q["받침"]]
    body = [q["막대"], q["걸쇠"], q["핀"]]
    full = body + [q["밀대"], q["마개"]]
    steps = [
        dict(cap=T[0], old=[]),
        dict(cap=T[1], new=fr, sk=H_PEG + [H_PL, H_PR, H_HK]),
        dict(cap=T[2], old=fr, new=sea, sk=H_SEA),
        dict(cap=T[3], old=fr + sea, new=body),
        dict(cap=T[4], old=fr + sea + body, new=[q["밀대"], unary_union([circ(CAP_R, (c[0], Y_UP + c[1])) for c in (Q1, Q2)])]),
        dict(cap=T[5], old=fr + sea + full, new=[unary_union([circ(CAP_R, (c[0], Y_UP + c[1])) for c in S_AT])]),
        dict(cap=T[6], old=fr + sea + full, new=[q["끈"], q["큰마개"]]),
        dict(cap=T[7], old=fr + sea + [fl["막대"], fl["걸쇠"], fl["밀대"], q["끈"], q["큰마개"]], new=[q["추"]], arrows=[(20, 30, 20, Y_UP + 10)]),
        dict(cap=T[8], old=fr + sea + [dn["막대"], dn["걸쇠"], dn["밀대"], dn["끈"], q["큰마개"]], new=[dn["추"]], arrows=[(32, Y_UP + 30, 32, SEA + 28)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=400,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S_ = GUIDE["steps"], statics()
    m = movers(ASM)
    lines, rc = cord_lines(Y_UP)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, h, solid: dict(kind="skewer", len=n, at=h, solid=solid)           # noqa: E731
    return dict(turn=0, view=dict(az=22, el=12), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("frame", S_["받침틀"]), *(sk_(SK_PEG, h, S_[f"꼬치 {h}"]) for h in H_PEG),
                             sk_(SK_POST, H_PL, S_["왼쪽 기둥 꼬치"]), sk_(SK_POST, H_PR, S_["오른쪽 기둥 꼬치"]), sk_(SK_POST, H_HK, S_["걸이 꼬치"])]),
        dict(text=T[2], add=[pr("seabed", S_["바닥 받침"]), *(sk_(SK_PEG, h, S_[f"꼬치 {h}"]) for h in H_SEA)]),
        dict(text=T[3], add=[pr("rod", m["막대"]), pr("latch", m["걸쇠"]), sk_(SK_Q, "", m["아래 꼬치"]), sk_(SK_Q, "", m["위 꼬치"])]),
        dict(text=T[4], add=[pr("plunger", m["밀대"]), pr("cap", m["밀대 아래 마개"]), pr("cap", m["밀대 위 마개"])]),
        dict(text=T[5], add=[sk_(SK_S, "", m["왼쪽 끈 꼬치"]), sk_(SK_S, "", m["오른쪽 끈 꼬치"]), pr("cap", m["왼쪽 끈 마개"]), pr("cap", m["오른쪽 끈 마개"])]),
        dict(text=T[6], add=[dict(kind="buy", label=f"끈 {CORD_A} cm, {CORD_B} cm", solid=m["끈"]),
                             pr("postcap", S_["왼쪽 기둥 마개"]), pr("postcap", S_["오른쪽 기둥 마개"]), pr("postcap", S_["걸이 마개"])]),
        dict(text=T[7], add=[pr("weight", m["추"])]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
