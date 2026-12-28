# 297 랜턴 바퀴 탈진기 — 출력만으로 만들기
# 팔 A 를 진자처럼 흔들면 추가 돌리려는 바퀴의 둥근 핀이 하나씩 놓여난다. 팔레트 B 는 핀 원의 바깥에서, C 는 안쪽에서 핀 길로 들어와 막는다.
# 원본(src/mm507/models/m297.ts, kit/k297.ts, docs/mm507-sheets/297.md)과 다르게 한 것(까닭은 GUIDE.simplify): 진자가 제힘으로 가지 않고 손으로 흔듦, 태엽통 대신 추와 실,
#   팔레트를 좁게·핀을 조금 굵게(뽑기 오차), 팔을 넓게 하고 핀이 잡히는 자리 앞에 창을 냄, 팔 끝의 추 대신 덮개 앞의 짧은 손잡이, 살창 덮개.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 바퀴 각과 팔 각은 반시계가 +.
import inspect
import itertools
import math
import os
import re
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import nearest_points, unary_union

if __name__ == "__main__":                            # 검사에서 셈을 나눠 돌릴 때
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402
import checks_plate as XP  # noqa: E402

NO = 297
NAME = "랜턴 바퀴 탈진기"
MODEL = "m297"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k297.ts) ═════════════════
OR_WC, OR_P, OR_RPC, OR_RD, OR_RPIN, OR_AMP = (-0.15, 1.40), (0.463, 2.657), 0.84, 1.05, 0.07, 12.0
OR_B = ((1.22, 37), (0.90, 37), (0.87, 49), (1.22, 52))      # 팔레트 B(바깥)와 C(안쪽)의 윤곽: 바퀴 축에서 (반지름, 각)
OR_C = ((0.45, 14), (0.79, 14), (0.835, 26), (0.45, 29))
OR_BACK = 5.03                                        # 한 왕복에 뒤로 도는 합

# ═════════════════ 바퀴와 팔 ═════════════════
NP, PIT = 8, 45.0                                     # 핀 수, 핀 하나의 각
RPC, RP, RW = 55.0, 6.8, 65.0                         # 핀 원 반지름, 핀 반지름, 원판 반지름
S = RPC / OR_RPC                                      # 모델 1 단위의 mm
W = (0.0, 78.5)
PV = ((OR_P[0] - OR_WC[0]) * S, (OR_P[1] - OR_WC[1]) * S)      # 팔 축(바퀴 축에서)
A = (W[0] + PV[0], W[1] + PV[1])
P_W = 6.6                                             # 팔레트가 핀 길에서 차지하는 각(원본 12)
P_B = ((1.20, 37), (0.912, 37), (0.882, 37 + P_W), (1.20, 37 + P_W + 1))
P_C = ((0.46, 9.5), (0.66, 11.5), (0.74, 14), (0.79, 14), (0.835, 14 + P_W), (0.80, 14.3 + P_W), (0.74, 22), (0.66, 28), (0.46, 33))      # 핀 길 안쪽에서는 뿌리를 넓힘
BRIDGE = ((13.0, -40.5), (22.3, -52.0), (12.0, -65.0))      # 두 판의 앞을 잇는 다리(핀 앞의 층). 창 둘레가 닫혀 팔이 덜 굽음
BAY = 7.0                                             # 핀이 막히는 자리 앞을 비운 둥근 창의 반지름
P_R = 0.8                                             # 팔레트 모서리의 둥글림
AMP = 12.0                                            # 멈춤까지 흔들리는 각(한쪽)
RDR, RF = 13.0, 14.6                                  # 실이 감기는 홈 바닥, 감개 턱의 반지름

# ═════════════════ 앞뒤(뒤판 앞면이 0) ═════════════════
ZB, ZFL = 5.5, 2.2                                    # 받침판 두께, 바퀴 뒤에서 파낸 바닥
ZW0, ZD0, ZD1, ZP1 = 3.9, 3.9, 8.5, 14.4              # 바퀴 구멍의 뒤 끝, 원판의 뒷면과 앞면, 핀의 앞 끝
ZL0, ZA0, ZA1 = 10.8, 16.6, 22.7                      # 팔레트의 뒷면, 팔 판(핀 앞을 지나는 층)의 뒷면과 앞면
ZS, ZS2 = 20.0, 16.8                                  # 추의 실, 되감는 실의 앞뒤 자리
ZC0, ZC1 = 23.1, 30.9                                 # 덮개
ZR0, ZK = 31.3, 59.4                                  # 손잡이의 뒷면, 앞 끝
ZT0, ZP, ZSH = 6.9, 9.4, 10.1                       # 팔 통의 뒤 끝, 기둥의 앞 끝, 손잡이 축의 뒤 끝
ZQ = 16.0                                             # 팔 꼬치의 앞뒤 자리

# ═════════════════ 팔 축의 기둥과 통 ═════════════════
PR, CL = 8.0, 0.62                                    # 기둥 반지름, 팔 통의 구멍과의 틈(한쪽)
RS, HC, HUB, AT = 9.7, 10.32, 24.0, 15.0             # 손잡이 축의 반지름(가늘수록 덜 비벼져 안 잠김), 덮개 구멍, 팔 허브의 반지름, 팔 뒤쪽 통의 반지름
FL = (7.3, 8.3)                                       # 축의 납작한 두 면까지(서로 달라 반 바퀴 돌려 끼우면 안 들어감)
SK_PIN, PIN_X = 35, -15.0                             # 팔 꼬치의 길이와 막힌 끝(두꺼운 통 AT 안에서 끝나 얇은 핀 층 뒤를 안 지남)
HR, LB, BR, HA = 22.0, 35.0, 5.0, 0.0               # 손잡이 뿌리의 반지름, 축에서 손잡이까지, 손잡이 반지름, 손잡이의 각
LEND = LB + BR
EAR_A, EAR_R, EAR_W = 150.0, 31.5, 9.0                # 멈추개에 닿는 귀의 각, 끝 반지름, 반쪽 각

# ═════════════════ 받침과 덮개 ═════════════════
XI, XO, YB = 66.8, 75.0, 8.3
WALL_T = 3.0
H_B = ["D1", "D4", "D5", "D10", "D13", "G15", "K15", "R1", "R2", "R4", "R5", "S9", "R14"]
SK_B, SK_W = 35, 30
LUG_X, LUG_R, LUG_Y, LUG_B = -95.0, 6.0, 133.0, 121.0
BAR, GAP, TIE, GX, WR = 2.6, 6.2, 2.6, 15.6, 1.5
YTOP = 190.0
OUTLINE = Polygon([(-XO, YB), (XO, YB), (XO, 84.0), (87.0, 93.5), (87.0, 106.0), (82.5, 113.0), (82.5, 128.0), (XO, 138.0), (XO, 178.0), (63.0, YTOP), (-14.0, YTOP), (-36.0, 172.0), (-XO, 147.0)])

EYE = X.model_eye((-0.1, 1.55, 5.6), (-0.1, 1.55, 0.0), (W[0] + 0.05 * S, W[1] + 0.15 * S, ZP1 - 0.12 * S), S)      # 원본을 처음 볼 때의 눈(핀 원 크기에 맞춘 배율, 핀 머리끼리 맞춤)

# ═════════════════ 추 ═════════════════
COINS, COIN_G = 9, 5.42                              # 100원 동전 수, 하나의 g
CUP_RI, CUP_RO, CUP_F, CUP_H = 12.6, 14.8, 2.4, 32.0
LOOP = 8.0


# ═════════════════ 도우미 ═════════════════
def pol(r, a, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG))


def circ(r, c=(0.0, 0.0), n=128):
    return Point(*c).buffer(r, n // 4)


def rot(g, a):
    return affinity.rotate(g, a, origin=(0, 0))


def shift(g, c):
    return affinity.translate(g, *c)


def big(g):
    return max(getattr(g, "geoms", [g]), key=lambda q: q.area)


def tf(m, ex, ey, ez, o=(0.0, 0.0, 0.0)):
    """입체의 세 축이 ex, ey, ez 로, 원점이 o 로"""
    return m.transform([[float(ex[i]), float(ey[i]), float(ez[i]), float(o[i])] for i in range(3)])


# ═════════════════ 팔의 윤곽(팔 축이 원점, 팔이 가운데 있을 때) ═════════════════
def _w(g):
    """바퀴 축이 원점인 도형을 팔 축이 원점인 것으로"""
    return shift(g, (-PV[0], -PV[1]))


@lru_cache(None)
def pallet(which, e=0.0):
    g = _w(Polygon([pol(r * S, a) for r, a in (P_B if which == "B" else P_C)])).buffer(-P_R).buffer(P_R, 16)
    return g.buffer(e, 16) if e else g


def ear(a0=0.0, a1=0.0, r=EAR_R):
    """멈추개에 닿는 귀(두 옆이 축을 향한 부채꼴). a0, a1: 그 각들 사이를 흔들린 자취"""
    t = np.linspace(EAR_A - EAR_W + a0, EAR_A + EAR_W + a1, 24)
    return Polygon([(0, 0), *[pol(r, float(a)) for a in t]])


@lru_cache(None)
def far_band():
    """팔이 끝에서 끝까지 흔들려도 핀이 지나는 고리에 안 드는 자리(핀 층의 살을 둘 수 있는 데)"""
    ok = None
    for t in np.linspace(-AMP - 1.0, AMP + 1.0, 27):
        ring = circ(RPC + RP + 2.2, (-PV[0], -PV[1]), 256).difference(circ(RPC - RP - 2.2, (-PV[0], -PV[1]), 256))
        q = rot(ring, -float(t))
        ok = q if ok is None else ok.union(q)
    return ok


def sector(r0, r1, a0, a1):
    """바퀴 축을 가운데로 한 고리 조각(팔 축이 원점인 자리)"""
    t = np.linspace(a0, a1, 48)
    return _w(Polygon([pol(r1, float(a)) for a in t] + [pol(r0, float(a)) for a in t[::-1]]))


R_IN = RPC - RP - 2.6                                 # 핀이 지나는 고리의 안쪽
CROSS = 70.0                                          # 팔 판이 핀 길을 건너는 데의 끝 각(팔레트 B 의 앞 옆 37도부터)


@lru_cache(None)
def arm_plan():
    """팔 판(앞 층): 허브, 귀, 핀 길을 건너는 넓은 띠, 안쪽 팔, 두 팔레트가 한 몸. 가운데 구멍은 안 뺌. 핀이 두 팔레트에 잡히는 자리 앞은 비움"""
    drum = unary_union([rot(circ(RF + 2.4, (-PV[0], -PV[1])), -float(t)) for t in np.linspace(-AMP - 1, AMP + 1, 27)])
    body = unary_union([circ(20.0), sector(58.0, 70.0, 37.0, CROSS)]).convex_hull.difference(_w(circ(58.0, n=256)))
    cross = unary_union([sector(24.0, 66.0, 37.0, CROSS), sector(24.0, R_IN, 14.0, CROSS)]).difference(drum)
    bc = unary_union([pallet("B"), pallet("C")])
    lock = unary_union([_w(Polygon([(0, 0), pol(200, 14), pol(200, -60)])).difference(_w(circ(R_IN + 1.0, n=256))),
                        _w(unary_union([circ(BAY, pol(RPC + 0.8, 32.0)), circ(13.0, pol(RPC + 24.0, 27.0))]).convex_hull)])      # 핀이 와서 두 팔레트에 잡히는 데
    raw = unary_union([circ(HUB), body, cross, sector(R_IN - 2.0, 0.83 * S, 14.0, 37.0)]).difference(lock).buffer(-2.0).buffer(2.0, 16).union(bc)
    g = raw.buffer(8.0, 24).buffer(-8.0, 24).difference(lock.difference(bc.buffer(0.02)))
    g = unary_union([g, ear().union(circ(HUB)).buffer(1.5, 16).buffer(-1.5, 16)])
    return big(unary_union([g, raw]).buffer(-0.6).buffer(0.6, 16).union(bc).union(LineString(BRIDGE).buffer(2.9, 16))).buffer(3.0, 24).buffer(-3.0, 24).buffer(0.01).buffer(-0.01).simplify(0.004)


@lru_cache(None)
def low_plan():
    """핀 층의 살: 팔 판 가운데 핀 길에 안 드는 데와 두 팔레트"""
    g = arm_plan().difference(far_band()).buffer(-1.5).buffer(1.5, 16)
    g = unary_union([g, pallet("B"), pallet("C")])
    f = g.buffer(1.2, 16).buffer(-1.2, 16)
    g = unary_union([g, f.difference(far_band().buffer(0.01))]).buffer(-1.5).buffer(1.5, 16)      # 층이 바뀌는 데의 뾰족한 모서리를 둥글림
    g = unary_union([g, pallet("B"), pallet("C")])
    return g.buffer(2.5, 16).buffer(-2.5, 16).intersection(arm_plan()).buffer(0.005).buffer(-0.005).simplify(0.004)


# ═════════════════ 물려 가는 길(핀과 팔의 핀 층 윤곽이 닿는지를 자세마다 봄) ═════════════════
def hits(psis, ew=0.0, ea=0.0, d=(0.0, 0.0), st=0.05):
    """팔 각마다, 바퀴 각 0~45도(st 도 칸)에서 핀이 팔에 닿는가. ew, ea: 핀과 팔이 둘레로 통통한 양, d: 팔 축이 바퀴 축에서 어긋난 양. 돌려줌 [칸마다 참/거짓]"""
    a = np.arange(-90.0, 135.0, st) * DEG             # 팔은 이 각들에만 있음
    x, y = RPC * np.cos(a) - PV[0] - d[0], RPC * np.sin(a) - PV[1] - d[1]
    g = low_plan().buffer(RP + ew + ea, 24).simplify(0.001)
    shapely.prepare(g)
    out = []
    for t in psis:
        c, s = math.cos(t * DEG), math.sin(t * DEG)
        out.append(shapely.contains_xy(g, x * c + y * s, y * c - x * s).reshape(-1, int(round(PIT / st))).any(0))
    return out


def sway(H, way=1, laps=3):
    """팔을 H 의 처음 각에서 끝 각까지 laps 번 왕복. 바퀴는 way 쪽으로 늘 밀리다가 팔레트에 닿으면 멈추고, 팔레트가 밀면 물러남. 돌려줌 (까닭 또는 "", 왕복마다의 바퀴 칸, 마지막 왕복의 칸들, 마지막 왕복에서 뒤로 간 칸)"""
    m, n = len(H), len(H[0])
    go = [*range(m), *range(m - 2, -1, -1)]
    free = np.flatnonzero(~H[0])
    if not len(free):
        return "들어갈 틈이 없음", [], [], 0
    p, mark, tr, rev = int(free[0]), [], [], 0
    for _ in range(laps):
        mark.append(p)
        tr, rev = [], 0
        for i in go:
            h = H[i]
            if h[p % n]:
                b = np.flatnonzero(~np.roll(h[::-way], (p % n if way < 0 else n - 1 - p % n) * -1))
                if not len(b):
                    return f"{i}째 각에서 낌", mark, tr, rev
                p -= way * int(b[0])
                rev += int(b[0])
            else:
                b = np.flatnonzero(np.roll(h[::way], (p % n if way > 0 else n - 1 - p % n) * -1))
                if not len(b):
                    return f"{i}째 각에서 풀려 달아남", mark, tr, rev
                p += way * (int(b[0]) - 1)
            tr.append(p)
    return "", [*mark, p], tr, rev


@lru_cache(None)
def path0(way=1):
    """그린 대로일 때의 한 왕복(팔 각 0.2도, 바퀴 각 0.01도 칸): dict(팔 각들, 바퀴 각들, 나아간 각, 뒤로 간 합, 툭 떨어지는 둘 (각, 그때의 팔 각))"""
    ps = np.linspace(-AMP, AMP, int(round(2 * AMP / 0.2)) + 1)
    why, mark, tr, rev = sway(hits(ps, st=0.01), way)
    assert not why, why
    psi, phi = np.concatenate([ps, ps[-2::-1]]), np.array(tr) * 0.01
    s, h = np.diff(phi) * way, len(ps) - 1
    drop = [(float(s[i].max()), float(psi[i][s[i].argmax()])) for i in (slice(0, h), slice(h, 2 * h))]
    return dict(psi=psi, phi=phi, go=(mark[-1] - mark[-2]) * 0.01 * way, back=rev * 0.01, drop=drop)


def slots(h):
    """바퀴가 있을 수 있는 빈 칸 무리의 길이들(칸)"""
    if not h.any() or h.all():
        return [0 if h.all() else len(h)]
    f = np.roll(~h, -int(np.flatnonzero(h)[0])).astype(int)
    d = np.diff(np.concatenate([[0], f, [0]]))
    return list(np.flatnonzero(d < 0) - np.flatnonzero(d > 0))


def wide_states():
    """바퀴와 팔이 저마다 0.3 크거나 그대로거나 작고(9가지), 축 사이가 0.3 어긋나고, 팔이 틈의 끝까지 여덟 쪽으로 밀린 것. 틈은 통 구멍과 기둥(팔의 오차만큼, 셋이 다 작으면 둘 다)에 바퀴 축의 0.2 를 더함"""
    out = []
    for ew, ea in itertools.product((-0.3, 0.0, 0.3), repeat=2):
        r = max(CL - ea * (2 if ew == ea or ea > 0 else 1), 0.02) + 0.2
        out += [(ew, ea, (r * math.cos(a * DEG), r * math.sin(a * DEG) + ax)) for a in range(0, 360, 45) for ax in (-0.3, 0.3)]
    return out


def limit(ea, d, sgn):
    """팔의 귀가 멈추개에 닿기까지 흔들리는 각(0.1도 칸)"""
    g, wall = arm_plan().buffer(ea), OUTLINE.buffer(1).difference(room()).buffer(ea)
    for t in np.arange(8.0, 18.0, 0.1):
        if shift(rot(g, sgn * t), (A[0] + d[0], A[1] + d[1])).intersection(wall).area > 1e-3:
            return float(t - 0.1)
    return 18.0


def wide_job(k, of):
    """[(어긋남, 까닭 또는 "", 핀이 지날 틈의 최소 mm, 두 팔레트가 함께 막는 팔 각의 폭, 뒤로 가는 각, 멈추는 두 각)]: 추가 돌리는 쪽과 되감는 쪽, 멈출 때까지와 8.5도까지"""
    out = []
    for ew, ea, d in wide_states()[k::of]:
        lim = [limit(ea, d, s) for s in (-1, 1)]
        why, gap, lock, back = "", 99.0, 0, 0.0
        for lo, hi in ((-lim[0], lim[1]), (-8.5, 8.5)):
            H = hits(np.arange(lo, hi + 1e-6, 0.2), ew, ea, d)
            two = [s for s in map(slots, H) if len(s) > 1]
            gap, lock = min(gap, min((min(s) for s in two), default=0) * 0.05 * DEG * RPC), len(two) * 0.2
            for way in (1, -1):
                w, mark, _, rev = sway(H, way)
                back = max(back, rev * 0.05)
                if not w and abs(abs(mark[-1] - mark[-2]) * 0.05 - PIT) > 0.11:
                    w = f"한 왕복에 {(mark[-1] - mark[-2]) * 0.05:.2f}도"
                why = why or w
        out.append(((ew, ea, d), why, gap, lock, back, lim))
    return out


# ═════════════════ 50 뉴턴: 바퀴가 꼼짝 않을 때 손잡이 끝을 밀면 ═════════════════
MU_LOW = 0.2                                          # 팔레트가 미끄러지는 것을 막는 마찰의 가장 작은 값(작을수록 핀이 받는 힘이 큼)


@lru_cache(None)
def bites():
    """바퀴가 어느 각에 멎어 있든(핀이 팔레트에 닿을 수 있는 모든 자리: 팔 각 0.1도마다, 핀이 팔레트 둘레의 어디에 닿든) 손잡이 끝을 50 뉴턴으로 밀 때 핀이 받는 가장 큰 힘.
    손잡이의 돌림힘 = 힘 x (닿는 자리가 가는 쪽으로 누르는 몫 + 미끄러짐을 막는 마찰). 면이 가는 쪽과 나란해질수록(쐐기) 커지고 마찰만 남는 데가 위 끝.
    돌려줌 {(팔레트, 도는 쪽): (힘, 팔 각, 닿는 자리(팔 축에서, 팔이 가운데 있을 때), 팔이 받는 힘 벡터(같은 좌표), 가는 쪽으로 누르는 몫)}"""
    out = {}
    for w in "BC":
        q = pallet(w)
        ring = LineString(q.buffer(RP, 32).exterior.coords)
        for t in np.arange(-AMP, AMP + 0.01, 0.1):
            path = _w(circ(RPC, n=1440))
            hit = rot(path.exterior, -float(t)).intersection(ring)
            for c in (np.array(g.coords[0]) for g in getattr(hit, "geoms", [hit]) if g.geom_type == "Point"):
                if any(o.buffer(RP - 0.02).contains(Point(*c)) for o in (low_plan(),)):
                    continue                          # 팔의 다른 살에 먼저 닿는 자리
                p = np.array(nearest_points(q, Point(*c))[0].coords[0])
                n = (c - p) / np.hypot(*(c - p))
                for way in (1, -1):
                    v = way * np.array([-p[1], p[0]]) / np.hypot(*p)
                    if v @ n <= 0:
                        continue
                    s = v - (v @ n) * n
                    s = s / max(np.hypot(*s), 1e-9)
                    N = X.HOLD * LEND / np.hypot(*p) / (v @ n + MU_LOW * (v @ s))
                    f = -N * (n + MU_LOW * s)
                    if (w, way) not in out or np.hypot(*f) > out[w, way][0]:
                        out[w, way] = (float(np.hypot(*f)), float(t), p, f, float(v @ n))
    return out


# ═════════════════ 방(바퀴와 팔이 움직이는 자리) ═════════════════
@lru_cache(None)
def swept():
    """팔이 멈춤까지 흔들릴 때 지나는 자리(귀는 빼고, 팔 축이 원점)"""
    g = arm_plan().difference(ear(-3, 3, 60.0).difference(circ(HUB + 1.6)))
    return unary_union([rot(g, float(t)) for t in np.linspace(-AMP - 1.0, AMP + 1.0, 27)])


@lru_cache(None)
def room():
    """바퀴와 팔이 움직이는 방(벽 안쪽)의 평면. 귀가 닿는 두 옆이 팔의 멈추개"""
    stop = ear(-AMP - 0.15, AMP + 0.15, EAR_R + 1.8)
    g = unary_union([circ(XI, W, 360), shift(swept().buffer(1.8), A), shift(stop, A)])
    return big(g.buffer(-0.3).buffer(0.3)).simplify(0.004)


@lru_cache(None)
def windows():
    """덮개 살창의 창들"""
    fix = unary_union([circ(22.4, A), circ(6.5, W), *(circ(6.8, K.hole(h)) for h in H_B)])
    g, out = room().buffer(-1.0).intersection(OUTLINE.buffer(-WALL_T - 0.4)).difference(fix), []
    nx, ny = GX + TIE, GAP + BAR
    for j in range(-12, 24):
        for i in range(-6, 7):
            x, y = i * nx, W[1] + (j + 0.5) * ny
            q = box(x - GX / 2, y - GAP / 2, x + GX / 2, y + GAP / 2).intersection(g)
            for p in getattr(q, "geoms", [q]):
                p = p.buffer(-WR).buffer(WR, 12)
                if not p.is_empty and p.area > 14.0 and p.bounds[1] < 140:      # 손잡이 통 옆은 힘을 받으므로 창을 안 냄
                    out += list(getattr(p, "geoms", [p]))
    return out


# ═════════════════ 유한 요소 ═════════════════
PF = 2.6                                              # 핀 뿌리의 둥글림
LCH = 1.0                                             # 핀 층 뒷면의 모서리를 비스듬히 깎은 폭(핀 뿌리의 둥글림을 피함)
PIN = [(RP + PF - PF * math.sin(9 * DEG), ZD1), *((RP + PF - PF * math.sin(t * DEG), ZD1 + PF - PF * math.cos(t * DEG)) for t in range(9, 91, 9)), (RP, ZP1 - 0.6), (RP - 0.6, ZP1)]


def fill_holes():
    """핀 속을 벽으로 채우는 지름 1.2 구멍들(핀과 원판을 꿰뚫음). 핀 가운데가 원점. 원판에는 따로 안 냄(굽힘을 받는 데라 구멍이 해로움)"""
    return [pol(3.2, 72 * k) for k in range(5)]


def pin_push():
    """핀이 받는 가장 큰 힘과 그 높이: 팔레트가 정말 닿는 높이(뒷면 모서리를 깎은 데부터 핀 끝까지)의 3분의 2"""
    return max(v[0] for v in bites().values()), ZL0 + LCH + (ZP1 - ZL0 - LCH) * 2 / 3


def pin_job():
    """핀(원판 앞에 선 짧은 기둥). 지름 1.2 구멍들이 벽으로 채운 가운데(반지름 5.4 까지)는 0.8배 굳기, 그 바깥의 원판은 위아래 겹만 꽉 참"""
    f, zf = pin_push()
    return X.post_fe([(16.0, ZD1), *PIN[:-2], (RP, ZP1)], [], ZD1, ZD0, lambda z: f * np.maximum(zf - z, 0), {"뿌리": (ZD1 + 0.2, ZP1 - 0.5)}, h=0.16, zone=[(0.0, 5.4, ZD0, ZD1 + 0.1), (0.0, RP, ZD1, ZP1)])


def disc_job(a):
    """핀이 밀릴 때 핀 둘레 원판의 굽힘(감개 둘레를 붙듦). a: 미는 쪽(0 은 바퀴 축에서 바깥으로, 90 은 도는 쪽). 넘어뜨리는 돌림힘을 핀 밑의 두 자리를 거꾸로 누르는 짝힘으로 걸고, 뿌리의 둥글림은 두께 계단으로"""
    f, zf = pin_push()
    M, t, c, r, u = f * (zf - (ZD0 + ZD1) / 2), ZD1 - ZD0, Point(RPC, 0.0), 0.55 * RP, pol(1.0, a)
    up = lambda x: PF - math.sqrt(max(PF ** 2 - (RP + PF - x) ** 2, 0.0))      # noqa: E731
    th = [(None, t), *((c.buffer(x + 0.4, 32), t + up(x)) for x in (RP + 1.2, RP + 0.4)), (c.buffer(RP, 32), t + 5.0)]
    return XP.plate_fe(circ(RW, n=256), [], th, [("고정", circ(RF + 2.0))], [((RPC + k * r * u[0], k * r * u[1]), k * M / (2 * r), 5.0) for k in (1, -1)])


def arm_slit():
    """팔레트 B 의 끝에서 허브 쪽으로 난 긴 구멍(팔을 꿰뚫음): 둘레가 벽으로 채워져 핀이 미는 힘을 받침"""
    p, u = np.array(pol(0.912 * S, 37.0)) - PV, np.array(pol(1.0, SLIT[0]))
    return LineString([tuple(p + SLIT[1] * u), tuple(p + SLIT[2] * u)]).buffer(SLIT[3], 24)


SLIT = (100.0, 4.2, 8.0, 1.2)                         # 구멍의 각, 모서리에서 두 끝의 둥근 가운데까지, 반지름


def arm_part(p, f, part, h):
    """팔의 유한 요소: 닿는 자리 p 에 힘 f. 온 팔은 허브 구멍 둘레를 붙들고 닿는 자리에서 10 mm 안을 "끝" 셈에 맡김. 끝은 닿는 자리에서 14 mm 까지를 잔 칸으로, 12 mm 바깥을 붙듦"""
    g = arm_plan().difference(unary_union([circ(PR + CL), arm_slit()]))
    thin = arm_plan().difference(low_plan().buffer(0.02)).buffer(-0.05)      # 팔 판만 있는(뒤로 안 두꺼운) 데
    shapely.prepare(thin)
    thick = lambda x, y: ZA1 - ZA0 + (ZA0 - ZL0) * np.minimum(shapely.distance(shapely.points(x, y), thin) / 1.0, 1.0)      # noqa: E731 두께가 바뀌는 데는 1 mm 에 걸쳐 두꺼워지는 것으로(살을 적게 치는 나쁜 쪽, 칸을 줄여도 계단이 안 튐)
    hold, ban, tip = circ(PR + CL + 2.0), [], Point(*p)
    if part == "끝":
        g, hold = g.intersection(tip.buffer(14.0)), tip.buffer(40.0).difference(tip.buffer(12.0))
    elif part == "몸":
        ban = [tip.buffer(10.0)]
        g = g.difference(_w(circ(R_IN + 1.0, n=256)))      # 힘이 안 지나는 안쪽 팔은 빼고(나쁜 쪽) 칸을 잘게
    r = X.plane_fe(big(g), [("edge", tuple(p), tuple(f), 1.5)], [(hold, 1, 1)], thick, near=NEAR, h=h, ban=ban)
    r["text"] += f" [힘 {np.hypot(*f):.0f} 뉴턴]"
    return r


PARTS_FE = dict(온팔=0.6, 판C=0.7, 몸=0.92, 끝=0.24)           # 나눠 보는 몫과 칸 크기


def fe_arm(w, way, part="온팔"):
    """팔레트 w 가 핀에 걸린 채 손잡이를 50 뉴턴으로 밀 때(가장 센 자리)"""
    N, t, p, f, vn = bites()[w, way]
    return arm_part(p, f, part, PARTS_FE["판C" if part == "온팔" else part])


NEAR = 2.0                                   # 눌린 자국에서 이만큼 안은 안 봄


def cover_sup():
    wall = OUTLINE.difference(room())
    return [("얹힘", p) for p in getattr(wall, "geoms", [wall]) if p.area > 3.0] + [("받침", Point(*K.hole(h)), 1.5) for h in H_B]


def cover_poke():
    """덮개를 손끝 50 뉴턴으로 뒤로 누를 때 살의 가장 나쁜 자리(온 판). 받침의 벽에는 얹히기만 하고 꼬치 자리만 앞뒤로 붙듦"""
    return XP.worst_poke(OUTLINE, [*windows(), circ(HC, A)], ZC1 - ZC0, cover_sup())


# ═════════════════ 입체(조립 좌표) ═════════════════
def tear(r):
    """뒤(-)가 45도로 뾰족한 구멍(앞면을 바닥에 놓고 뽑는 부품의 천장)"""
    q = -r / math.sqrt(2)
    return unary_union([circ(r, n=64), Polygon([(-q, q), (0, 2 * q), (q, q), (0, 0)])])


def along_x(shape_yz, x0, x1, o=(0.0, 0.0, 0.0)):
    """(세로, 앞뒤) 평면 모양을 가로로 민 것"""
    return tf(K.prism(shape_yz, x0, x1), (0, 1, 0), (0, 0, 1), (1, 0, 0), o)


def lathe(pts, c=(0.0, 0.0), n=180):
    """[(반지름, 높이)] 를 돌린 것"""
    return mf.Manifold.revolve(mf.CrossSection([[(float(a), float(b)) for a, b in pts]], mf.FillRule.NonZero), n).translate((c[0], c[1], 0.0))


KNOT_R = 8.6                                          # 매듭이 앉는 웅덩이의 반지름 자리
TURN0 = (335.0, 20.0)                                 # 처음에 감개에 감겨 있는 각: 추의 실, 되감는 실
MARK = 3                                              # 돋은 줄이 가리키는 핀(처음에 맨 아래)


def knots():
    """두 실의 매듭 자리(바퀴에서의 각)와 홈의 앞뒤 자리"""
    p = float(path0()["phi"][0])
    return (thread_line("추")[2] - TURN0[0] - p, ZS), (thread_line("되감기")[2] + TURN0[1] - p, ZS2)


@lru_cache(None)
def wheel_local():
    """바퀴 축이 원점, 앞뒤는 조립한 그대로. 핀 k 는 45k 도 자리"""
    h = RF - RDR
    m = K.prism(circ(RW, n=360), ZD0, ZD1)
    m = m + lathe([(1.0, ZW0), (RF, ZW0), (RF, ZS2 - h), (RDR, ZS2), (RF, ZS2 + h), (RF, ZS - h), (RDR, ZS), (RF, ZS + h), (RF, ZA1), (1.0, ZA1)])
    m = m + lathe([(1.0, ZD1 - 0.5), (RF + 3.5, ZD1 - 0.5), (RF, ZD1 + 3.0), (1.0, ZD1 + 3.0)])
    pin = lathe([(0.0, ZD1 - 0.5), (PIN[0][0], ZD1 - 0.5), *PIN[1:], (0.0, ZP1)], n=96)
    bore = [K.prism(circ(0.6, q, 16), 0, 60) for q in fill_holes()]
    one = pin
    cut = mf.Manifold.batch_boolean(bore, mf.OpType.Add)
    m = mf.Manifold.batch_boolean([m, *(one.translate((RPC, 0, 0)).rotate((0, 0, PIT * k)) for k in range(NP))], mf.OpType.Add)
    m = m - mf.Manifold.batch_boolean([cut.translate((RPC, 0, 0)).rotate((0, 0, PIT * k)) for k in range(NP)], mf.OpType.Add)
    r = K.TURN_D / 2
    m = m - lathe([(0, 0), (r, 0), (r, ZW0 + 5.0), (r + 0.6, ZW0 + 5.6), (r + 0.6, ZA1 - 5.6), (r, ZA1 - 5.0), (r, 60), (0, 60)], n=64)      # 축 꼬치를 두 끝에서만 잡음
    d = Polygon([(-1.2, 0), (0, -1.2), (1.2, 0), (0, 1.2)])
    for a, z in knots():
        m = m - (K.prism(circ(2.2, (KNOT_R, 0), 32), z - 2.5, 60) + along_x(d, KNOT_R, RF + 1, (0, 0, z + 0.1))).rotate((0, 0, a))
    a0 = K.prism(LineString([(RPC - 24.0, 0), (RPC - 14.0, 0)]).buffer(1.5), ZD1 - 0.1, ZD1 + 0.8)      # 핀 하나를 가리키는 돋은 표시
    return m + a0.rotate((0, 0, PIT * MARK))


def wheel_asm(phi):
    return wheel_local().rotate((0, 0, phi)).translate((W[0], W[1], 0))


def key_sec(e=0.0):
    """손잡이 축의 뒤쪽 단면: 두 옆이 납작하고 그 거리가 서로 다름"""
    return circ(RS - 0.11 + e).intersection(box(-99, -FL[0] - e, 99, FL[1] + e))


@lru_cache(None)
def arm_local():
    """팔 A 와 팔레트 B, C(팔 축이 원점)"""
    c = LCH
    low = low_plan().intersection(arm_plan().buffer(-0.02))
    m = K.prism(arm_plan(), ZA0, ZA1) + K.prism(low, ZL0 + c, ZA0 + 0.1)
    for i in range(5):
        m = m + K.prism(low.buffer(-c * (1 - i / 5), 8), ZL0 + c * i / 5, ZL0 + c + 0.01)
    b = PR + CL
    m = m + lathe([(0, ZT0), (AT - 0.6, ZT0), (AT, ZT0 + 0.6), (AT, ZA0 + 0.1), (0, ZA0 + 0.1)])      # 받침 기둥에 끼우는 통
    m = m - lathe([(0, 0), (b + 0.6, 0), (b + 0.6, ZT0), (b, ZT0 + 0.6), (b, ZSH - 1.25), (b + 1.25, ZSH), (0, ZSH)])
    m = m + K.prism(box(-6.0, 0, 6.0, 60).intersection(circ(HUB - 0.6)).difference(circ(AT - 1.0)), ZSH, ZA0 + 0.1)      # 꼬치를 넣는 쪽 구멍 뒤의 덧살
    m = m - K.prism(key_sec(0.15), ZSH - 0.05, 60) - K.prism(arm_slit(), 0, 60)
    return m - along_x(tear(K.FIT_D / 2), PIN_X - 0.4, 40, (0, 0, ZQ)).rotate((0, 0, QA))


QA = 90.0                                             # 팔 꼬치의 각(손잡이와 직각이라 앞으로 당기는 굽힘이 구멍 가장자리에 안 모임)


@lru_cache(None)
def grip_local():
    """손잡이: 두 옆이 납작한 축과 덮개 앞의 막대가 한 몸(팔 축이 원점). 앞면을 바닥에 놓고 뽑음. 축의 뿌리는 막대 쪽으로 파인 둥근 홈(반지름 NECK)으로 둥글림"""
    bar = LineString([pol(1.5, HA), pol(LB, HA)]).buffer(BR, 32)
    m = K.prism(bar, ZR0, ZK) + K.prism(circ(RS - 0.08), ZR0, ZK) + lathe([(0, ZR0), (HR, ZR0), (HR, ZR0 + 5.0), (0, ZR0 + 5.0 + HR)])
    r, g = RS - 0.08, NECK
    m = m - lathe([(r, ZR0 - 1), (r + 2 * g, ZR0 - 1), *((r + g + g * math.cos(t * DEG), ZR0 + 0.5 + g * math.sin(t * DEG)) for t in range(0, 181, 12))])
    m = m + K.prism(circ(r), ZC0 - 0.2, ZR0 + 0.6) + K.prism(key_sec(), ZSH, ZC0)
    m = m - mf.Manifold.batch_boolean([K.prism(circ(0.6, q, 16), 0, 42.0) for q in neck_fill()[0]] + [lathe([(0, ZC0 + 0.4), (0.6, ZC0 + 1.0), (0.6, 99), (0, 99)], q, 16) for q in neck_fill()[1]], mf.OpType.Add)
    return m - along_x(tear(K.FIT_D / 2), -40, 40, (0, 0, ZQ)).rotate((0, 0, QA))


NECK = 2.0


def neck_fill():
    """손잡이 축의 속을 벽으로 채우는 지름 1.2 구멍들. (뒤 끝에서 막대 속까지 낸 것, 꼬치 구멍을 피해 앞 끝에서 덮개 자리까지 낸 것)"""
    return [pol(6.6, a) for a in (-18, 18, 162, 198)], [pol(6.6, a) for a in (54, 90, 126, 234, 270, 306)]


def pin_local():
    return along_x(circ(K.SKEWER_D / 2, n=32), PIN_X, PIN_X + SK_PIN, (0, 0, ZQ)).rotate((0, 0, QA))


def swing(m, psi, d=(0.0, 0.0, 0.0)):
    return m.rotate((0, 0, psi)).translate((A[0] + d[0], A[1] + d[1], d[2]))


POST = [*((PR + 2.5 - 2.5 * math.sin(t * DEG), ZB + 2.5 - 2.5 * math.cos(t * DEG)) for t in range(0, 91, 9)), (PR, ZP - 0.4), (PR - 0.4, ZP)]


@lru_cache(None)
def thread_line(which="추"):
    """실이 감개를 떠나는 점, 다음에 닿는 점, 그 길의 법선 각. 추의 실은 감개의 위쪽에서 왼쪽 팔의 둥근 끝으로, 되감는 실은 감개의 왼쪽에서 위쪽 벽의 틈으로"""
    if which == "추":
        c = np.array([LUG_X + LUG_R, LUG_Y - LUG_R])
        d = c - np.array(W)
        a = math.degrees(math.atan2(d[1], d[0]) - math.acos((RDR - LUG_R) / np.hypot(*d)))
        return pol(RDR, a, W), pol(LUG_R, a, tuple(c)), a
    d = np.array(REW) - np.array(W)
    a = math.degrees(math.atan2(d[1], d[0]) + math.acos(RDR / np.hypot(*d)))
    return pol(RDR, a, W), REW, a


PAD = 24.0                                            # 바퀴 뒤를 받치는 낮은 자리의 반지름(바퀴가 기울어도 바닥을 안 긁게)
REW = (-30.0, 176.0)                                  # 되감는 실이 위쪽 벽을 나가는 자리


def slot(which):
    """실이 벽을 지나는 틈(앞이 트여 있어 실을 앞에서 넣음)"""
    p, q, _ = thread_line(which)
    p, q = np.array(p), np.array(q)
    g = LineString([p, p + (q - p) * (1.0 if which == "추" else 1.3)]).buffer(1.6)
    return g.intersection(box(-XO - 0.02, 0, 200, 300)) if which == "추" else g      # 벽 밖의 팔에는 제 홈이 있음


@lru_cache(None)
def lug_asm():
    """왼쪽 벽 밖으로 나온 팔: 실이 45도 홈에 앉아 둥근 끝을 넘어 곧게 내려감"""
    c, h = (LUG_X + LUG_R, LUG_Y - LUG_R), 2.2
    p, q, a = thread_line()

    def body(r):                                      # 실의 길에서 r 만큼 바깥까지
        n = np.array(pol(1.0, a))
        t = np.array(q) + (np.array(p) - np.array(q)) * ((-XO + 4.0 - q[0]) / (p[0] - q[0])) + r * n
        return unary_union([circ(LUG_R + r, c), Point(*t).buffer(0.01), Point(-XO + 4.0, LUG_B).buffer(0.01)]).convex_hull
    s = [(0.0, h), (ZS - h, h), (ZS, 0.0), (ZS + h, h), (ZC0, h)]
    parts = [mf.Manifold.batch_hull([K.prism(body(r0), z0, z0 + 0.01), K.prism(body(r1), z1 - 0.01, z1)]) for (z0, r0), (z1, r1) in zip(s, s[1:]) if z1 - z0 > 0.01]
    return mf.Manifold.batch_boolean([*parts, K.prism(body(-0.02), 1.0, ZC0 - 0.5)], mf.OpType.Add)


def post_fill():
    """팔 축 기둥의 속을 벽으로 채우는 지름 1.2 구멍들(뒤에서 앞 끝까지 꿰뚫음)"""
    return [A, *(pol(POST_H, 45 * k, A) for k in range(8))]


POST_H = 5.1


@lru_cache(None)
def base_asm():
    m = K.prism(OUTLINE, 0.0, ZB) + K.prism(OUTLINE.difference(room()), ZB - 0.1, ZC0)
    m = m + (lug_asm() - K.prism(room(), ZB, 99))
    m = m - K.prism(circ(XI - 0.4, W, 360).intersection(room().buffer(-0.4)).difference(circ(PR + 6.0, A)), ZFL, ZB + 0.05)
    m = m + (lathe([(0, ZB - 0.1), (POST[0][0], ZB - 0.1), *POST, (0, ZP)], A)) + K.prism(circ(PAD, W), ZFL - 0.1, ZW0 - 0.4)
    m = m - K.prism(slot("추"), ZS - 2.6, 60) - K.prism(slot("되감기").difference(circ(XI - 1, W)), ZS2 - 2.6, 60)
    for h in H_B:
        m = m - K.prism(circ(K.FIT_D / 2, K.hole(h), 64), -1, 60)
    m = m - mf.Manifold.batch_boolean([K.prism(circ(0.6, q, 16), -1, 60) for q in post_fill()], mf.OpType.Add)
    return m - K.prism(circ(K.FIT_D / 2, W, 64), -1, 60)


def cover_holes():
    return unary_union([circ(K.FIT_D / 2, K.hole(h), 64) for h in H_B] + [circ(K.FIT_D / 2, W, 64)])


@lru_cache(None)
def cover_plan():
    return OUTLINE.difference(unary_union(windows())).difference(circ(HC, A)).difference(cover_holes())


@lru_cache(None)
def cover_asm():
    m = K.prism(OUTLINE.difference(circ(HC, A)).difference(cover_holes()), ZC0, ZC1)
    k = (EYE[2] - ZC1) / (EYE[2] - ZC0)               # 창의 벽이 원본의 눈 자리를 향함
    cut = [mf.Manifold.extrude(mf.CrossSection([[(x - EYE[0], y - EYE[1]) for x, y in p.exterior.coords[:-1]]], mf.FillRule.NonZero), ZC1 - ZC0, 0, 0.0, (k, k)).translate((EYE[0], EYE[1], ZC0)) for p in windows()]
    return m - mf.Manifold.batch_boolean(cut, mf.OpType.Add)


@lru_cache(None)
def cup_local():
    """추 통: 바닥 가운데가 원점, 위가 +z"""
    m = K.prism(circ(CUP_RO), 0, CUP_H) - K.prism(circ(CUP_RI), CUP_F, 99)
    d = Polygon([(-1.6, 0), (0, -1.6), (1.6, 0), (0, 1.6)])
    return m - along_x(d, -40, 40, (0, 0, CUP_H - 4.0))


def cup_asm(y):
    """추 통의 밑면 높이가 y 일 때"""
    return cup_local().rotate((-90, 0, 0)).translate((LUG_X, y, ZS))


def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


# ═════════════════ 놓인 입체 ═════════════════
def sk(x, y, z0, z1):
    return K.prism(circ(K.SKEWER_D / 2, (x, y), 32), z0, z1)


@lru_cache(None)
def statics():
    b, t = -K.BOARD_T, K.BOARD_T
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(unary_union([circ(K.FIT_D / 2, K.hole(h), 32) for h in H_B])), b, 0),
         "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 70.0)).translate((K.BOARD_X[0], 0, 0)), "받침": base_asm(), "덮개": cover_asm(), "바퀴 축 꼬치": sk(*W, 0.0, SK_W)}
    return {**d, **{f"꼬치 {h}": sk(*K.hole(h), -t, SK_B - t) for h in H_B}}


NSTEP = int(round(4 * AMP / 0.2))                     # 한 왕복의 걸음 수
CUP_TOP, CUP_LOW = 82.0, K.BASE_TOP                   # 다 감았을 때 추 통의 밑면 높이, 바닥에 닿은 때
CUP_MAX = LUG_B - CUP_H                               # 되감는 실을 끝까지 당겨 통이 벽 밖의 팔에 닿을 때의 밑면 높이
PIN_MM = PIT * DEG * RDR                              # 핀 하나에 추가 내려오는 길이
FALL = int((CUP_TOP - CUP_LOW) / PIN_MM)              # 추가 바닥에 닿기까지 넘어가는 핀의 수


def cup_y(i):
    return CUP_TOP - (float(path0()["phi"][i]) - float(path0()["phi"][0])) * DEG * RDR


def movers(i):
    """i: 한 왕복의 걸음(0~NSTEP). 추는 바퀴가 돈 만큼 내려옴"""
    q = path0()
    psi, phi = float(q["psi"][i]), float(q["phi"][i])
    return {"바퀴": wheel_asm(phi), "팔": swing(arm_local(), psi), "손잡이": swing(grip_local(), psi), "팔 꼬치": swing(pin_local(), psi), "추 통": cup_asm(cup_y(i))}


# ═════════════════ 무게와 추의 힘 ═════════════════
RHO, G9 = 1.24e-3, 9.81e-3                            # 플라스틱 1 mm3 의 g, 1 g 의 무게 N


@lru_cache(None)
def mass(name):
    """벽 4겹에 속 15퍼센트(위아래 1 mm 는 꽉 참)일 때의 (무게 N, 무게 중심). 0.5 mm 마다 자른 단면에서"""
    m, out = {"바퀴": wheel_local, "추 통": cup_local, "팔": arm_local, "손잡이": grip_local}[name](), np.zeros(4)
    b = m.bounding_box()
    for z in np.arange(b[2] + 0.25, b[5], 0.5):
        g = K.D.man_slice(m, float(z))
        if not g.is_empty:
            a = g.area - (0.0 if min(z - b[2], b[5] - z) < 1.0 else 0.85 * g.buffer(-X.WALL).area)
            out += np.array([a, a * g.centroid.x, a * g.centroid.y, a * z]) * 0.5
    return float(out[0] * RHO * G9), out[1:] / out[0]


def weight(more=0):
    """추의 무게 N. more: 더 넣은 동전 수"""
    return mass("추 통")[0] + (COINS + more) * COIN_G * G9


def wrap():
    """실이 팔의 둥근 끝을 감고 넘는 각(라디안)"""
    return (180 - thread_line()[2]) * DEG


def drive(mu, w=1.0):
    """추가 바퀴를 돌리는 돌림힘과 바퀴 축의 마찰이 막는 돌림힘의 비, 실의 당김. 실이 팔의 둥근 끝에서도 같은 마찰로 끌림. w: 바퀴 무게의 배"""
    a = thread_line()[2]
    T = weight() * math.exp(-mu * wrap())
    L = math.hypot(-T * math.sin(a * DEG), T * math.cos(a * DEG) - w * mass("바퀴")[0])
    return T * RDR / (L * K.TURN_D / 2 * math.sin(math.atan(mu))), T


# ═════════════════ 닿는 자리(한 왕복의 자세마다) ═════════════════
def touch(psi, phi, ea=0.0, ew=0.0, d=(0.0, 0.0)):
    """그 자세에서 핀에 가장 가까운 팔레트: (틈, 팔레트, 핀 가운데, 닿는 자리(둘 다 바퀴 축에서), 팔이 핀을 미는 쪽)"""
    best = None
    for w in "BC":
        q = shift(rot(pallet(w, ea), psi), (PV[0] + d[0], PV[1] + d[1]))
        for k in range(NP):
            c = np.array(pol(RPC, phi + PIT * k))
            g = q.distance(Point(*c)) - RP - ew
            if best is None or g < best[0]:
                p = np.array(nearest_points(q, Point(*c))[0].coords[0])
                best = (g, w, c, p, (c - p) / np.hypot(*(c - p)))
    return best


def _cross(a, b):
    return a[0] * b[1] - a[1] * b[0]


def slide(psi, dpsi, dphi, c, p, n, d=(0.0, 0.0)):
    """핀에 대해 팔의 면이 미끄러져 가는 쪽(단위 벡터)"""
    r = p - np.array(PV) - np.array(d)
    v = dpsi * np.array([-r[1], r[0]]) - dphi * np.array([-p[1], p[0]])
    v = v - (v @ n) * n
    return v / max(np.hypot(*v), 1e-9), r


def push_lock(psis, tr, st, ew=0.0, ea=0.0, d=(0.0, 0.0), way=1):
    """팔레트가 핀을 밀어 바퀴를 되돌릴 때(되튐) 잠기기 시작하는 마찰 계수의 최소. 바퀴 축에도 같은 마찰"""
    best, r0 = 4.0, K.TURN_D / 2
    for i in range(1, len(psis)):
        df = (tr[i] - tr[i - 1]) * st * way
        if df > -1.01 * st:
            continue
        g, w, c, p, n = touch(psis[i], tr[i] * st, ea, ew, d)
        if g > 0.12:
            continue
        s, _ = slide(psis[i], (psis[i] - psis[i - 1]), (tr[i] - tr[i - 1]) * st, c, p, n, d)

        def stuck(m):
            f = n + m * s                             # noqa: B023
            return -way * _cross(p, f) <= np.hypot(*f) * r0 * math.sin(math.atan(m))      # noqa: B023
        best = min(best, next((float(m) for m in np.arange(0.0, 4.0, 0.02) if stuck(m)), 4.0))
    return best


def journal():
    """팔과 손잡이가 도는 축: 뒤는 받침 기둥에 끼운 통, 앞은 덮개 구멍. 앞뒤로 밀리면 팔의 허브나 손잡이 뿌리의 바깥 가장자리가 덮개에 비벼짐"""
    return X.Journal((ZT0 + 0.6, ZP - 0.5), (ZC0, ZC1), (PR + CL, RS), front=HUB, back=HR)


def hands(a=0.0, sg=1.0):
    """손잡이를 미는 경우들(축에서 LB, 쥔 자리의 가운데와 앞 끝을 곧게, 15도 비스듬히 여덟 쪽)"""
    e = pol(LB, HA + a)
    return X.pushes((*e, ZK - 7.5), (*e, ZK), (*pol(sg, HA + a + 90), 0.0))


def hand_need(mu):
    """손잡이를 밀 때의 손 힘. 한 왕복에서 핀에 닿아 있는 모든 자세에서: 추가 거꾸로 끌려 올라가는 것(팔의 둥근 끝 마찰 포함)이 핀을 미는 힘. 맨 끝의 1 뉴턴 짐은 움직이는 것의 두 끝(실 끝, 손잡이 끝)에 번갈아 달아 나쁜 쪽,
    팔과 손잡이의 무게, 두 자리(기둥과 덮개 구멍)에서 버티는 힘의 마찰(손이 덮개보다 앞을 밀어 지레로 커지는 것 포함). 셈은 X.turn_need"""
    q, best, J = path0(), 0.0, journal()
    sm = math.sin(math.atan(mu))
    m = [mass("팔"), mass("손잡이")]
    G = sum(v[0] for v in m)
    for i in range(1, len(q["psi"])):
        psi, phi, dp, df = float(q["psi"][i]), float(q["phi"][i]), q["psi"][i] - q["psi"][i - 1], q["phi"][i] - q["phi"][i - 1]
        g, w, c, p, n = touch(psi, phi)
        if g > 0.05:
            continue
        s, r = slide(psi, dp, df, c, p, n)
        f, sg = n + mu * s, float(np.sign(dp))
        turn = -_cross(p, f) - np.hypot(*f) * K.TURN_D / 2 * sm
        if turn <= 0:
            return 99.0
        own = abs(sum(v[0] * _cross(rot(Point(*v[1][:2]), psi).coords[0], (0.0, -1.0)) for v in m))      # 무게가 막는 쪽일 때
        tip = ((*pol(sg, HA + psi - 90), 0.0), (*pol(LEND, HA + psi), ZK))
        for more, end in ((1.0, []), (0.0, [tip])):    # 1 뉴턴 짐: 실 끝에, 손잡이 끝에
            F = -(weight() * math.exp(mu * wrap()) + more) * RDR / turn * f
            best = max(best, max(X.turn_need(J, mu, hands(psi, sg), loads=[*end, ((*F, 0.0), (0.0, 0.0, (ZL0 + ZP1) / 2)), ((0.0, -G, 0.0), (0.0, 0.0, ZC1))], torque=abs(_cross(r, F)) + own).values()))
    return best


def swing_rate():
    """놓인 바퀴가 추의 힘으로 다음 팔레트까지 가는 시간(초)"""
    ratio, T = drive(0.5)
    return math.sqrt(2 * max(v for v, _ in path0()["drop"]) * DEG * inertia() / (T * RDR * 1e-3 * (1 - 1 / ratio)))


def inertia():
    """바퀴와 추가 도는 관성 kg m2"""
    return (0.5 * mass("바퀴")[0] / 9.81 * RW ** 2 + weight() / 9.81 * RDR ** 2) * 1e-6


STIFF = (200.0, 1000.0, 5000.0)                       # 핀이 떨어져 닿을 때 핀·팔레트·축이 함께 눌리는 굳기 N/mm(굳은 쪽까지)


def strike(k, turn):
    """놓인 핀이 turn 도를 돌아 다음 팔레트에 떨어져 치는 힘 N. 동전을 하나 더 넣은 무게로. 마찰은 작은 쪽(0.2)으로. 추의 힘이 한 일이 모두 눌림이 됨(핀 원에서)"""
    ratio, T = drive(0.2)
    T *= weight(1) / weight()
    return math.sqrt(2 * T * RDR * (1 - 1 / ratio) * turn * DEG * k) + T * RDR / RPC


@lru_cache(None)
def lands():
    """핀이 놓여 툭 떨어질 때마다: (떨어진 각, 닿는 팔레트, 그때의 팔 각, 닿는 자리(팔 축에서, 팔이 가운데 있을 때), 팔이 받는 쪽)"""
    q, out = path0(), []
    n = (len(q["psi"]) - 1) // 2
    for lo in (0, n):
        i = lo + int(np.diff(q["phi"])[lo:lo + n].argmax())
        psi, phi = float(q["psi"][i + 1]), float(q["phi"][i + 1])
        g, w, c, p, nn = touch(psi, phi)
        at, d = Point(*(p - np.array(PV))), Point(*(-nn))
        out.append((float(q["phi"][i + 1] - q["phi"][i]), w, psi, np.array(rot(at, -psi).coords[0]), np.array(rot(d, -psi).coords[0])))
    return out


def fe_land(k, part):
    """핀이 떨어져 팔레트를 치는 힘(굳은 쪽)의 1.5배로 팔을 눌렀을 때"""
    turn, w, psi, p, d = lands()[k]
    return arm_part(p, 1.5 * strike(max(STIFF), turn) * d, part, PARTS_FE[part])


# ═════════════════ 끼임 ═════════════════
CAGE_H = 0.5


def cage(r=3.75):
    """통 안에 손가락이 닿는가: 안 움직이는 입체들을 0.5 mm 칸으로 나누고, 다 눌린 가는 손가락 끝(지름 7.5 공)의 가운데가 밖에서부터 이어져 갈 수 있는 자리를 모두 찾음(n272·n288 과 같은 셈). 덮개의 창은 둘레로 0.3 씩 넓게 뽑힌 것으로 봄.
    돌려줌 (그 자리에서 반지름 5 손가락에 닿는 바퀴와 팔의 칸 수, 통 안으로 들어온 가운데의 수, 밖에서 갈 수 있는 자리 수)"""
    lo, n = np.array([-88.0, -4.0, -8.0]), np.array([352, 412, 130])
    xs, ys, zs = (lo[i] + CAGE_H * (np.arange(n[i]) + 0.5) for i in range(3))
    XX, YY = np.meshgrid(xs, ys, indexing="ij")

    def vox(ms):
        V = np.zeros(n, bool)
        for m in ms:
            b = m.bounding_box()
            for k in np.nonzero((zs > b[2]) & (zs < b[5]))[0]:
                g = K.D.man_slice(m, float(zs[k]))
                if not g.is_empty:
                    shapely.prepare(g)
                    V[:, :, k] |= shapely.contains_xy(g, XX, YY)
        return V

    def fat(V, r):
        q = int(math.ceil(r / CAGE_H))
        g = np.arange(-q, q + 1) * CAGE_H
        B = (g[:, None, None] ** 2 + g[None, :, None] ** 2 + g[None, None, :] ** 2) <= r * r
        sh, ax_ = [int(a + 2 * q + (a % 2)) for a in n], (0, 1, 2)
        F = np.fft.irfftn(np.fft.rfftn(V.astype(np.float32), sh, ax_) * np.fft.rfftn(B.astype(np.float32), sh, ax_), sh, ax_)
        return F[q:q + n[0], q:q + n[1], q:q + n[2]] > 0.5
    S_ = statics()
    fix = vox([S_[k] for k in ("뒤판", "바닥판", "받침")] + [swing(K.prism(circ(RS), ZC0 - 0.5, ZC1 + 5), 0.0)])     # 손잡이 축은 덮개 구멍을 늘 채움
    mv = vox([m for i in range(0, NSTEP, NSTEP // 4) for m in (lambda v: (v["바퀴"], v["팔"]))(movers(i))])
    zone = shapely.contains_xy(room().buffer(-1.0).intersection(OUTLINE.buffer(-2.0)).difference(circ(RS + 1.0, A)), XX, YY)
    out = {}
    for name, V in (("닫음", fix | vox([S_["덮개"] - mf.Manifold.batch_boolean([K.prism(p.buffer(0.3), ZC0 - 1, ZC1 + 1) for p in windows()], mf.OpType.Add)])), ("덮개 없음", fix)):
        free = ~fat(V, r)
        A_ = np.zeros(n, bool)
        A_[0], A_[-1], A_[:, -1], A_[:, :, -1] = True, True, True, True
        A_ &= free
        was = -1
        while A_.sum() != was:
            was = A_.sum()
            for i in range(3):
                for d in (1, -1):
                    P, Q = np.moveaxis(A_, i, 0)[::d], np.moveaxis(free, i, 0)[::d]
                    for k in range(1, len(P)):
                        P[k] |= P[k - 1] & Q[k]
        ins = A_[:, :, (zs > ZB + 0.5) & (zs < ZC0 - 0.5)][zone].sum()
        out[name] = (int((mv & fat(A_, 5.0)).sum()), int(ins), int(A_.sum()))
    return out


def cup_bodies(e):
    """앞에서 본 것: 추 통, 받침의 왼쪽 벽과 팔, 바닥판"""
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    lug = K.D.man_plan(lug_asm())
    return {"추 통": ("C", fat(box(LUG_X - CUP_RO, 0, LUG_X + CUP_RO, CUP_H)), ZS + CUP_RO), "받침의 벽과 팔": ("fix", fat(unary_union([OUTLINE, lug])), ZC1), "바닥판": ("fix", fat(box(-115, 0, 115, K.BASE_TOP)), 70.0)}


@lru_cache(None)
def nip():
    paths = [X.Path("되감는 실을 당겨 추를 올리고 놓아 내림", lambda t, e: {"C": (0.0, (0, t)), "손": (0.0, (500, 0))}, CUP_LOW + 0.4, CUP_MAX - 0.7, "swing", same="실에 매달려 곧게 오르내림")]
    return X.Pinch(cup_bodies, paths, no_play={"C": "실에 매달려 옆으로는 그냥 밀려남", "손": "모양이 없음"})


def cup_push():
    """매달린 추 통과 받침의 벽 사이에 손가락(지름 16)이 비집고 들어 통을 옆으로 밀어낼 때 통이 되미는 힘: (추의 무게만일 때, 다른 손이 실을 50 뉴턴으로 당길 때, 매달린 길이). 실이 가장 짧은 맨 위에서"""
    x, L = 16.0 - (-XO - LUG_X - CUP_RO), LUG_Y - LUG_R - CUP_MAX - CUP_H / 2
    f = x / math.hypot(x, L)
    return weight() * f, X.HOLD * f, L


# ═════════════════ 응력 ═════════════════
def bear():
    """손잡이 끝을 옆으로 50 뉴턴으로 밀 때 팔이 받쳐지는 두 곳의 힘: (덮개 구멍, 기둥). 통이 틈만큼 기울어 기둥에는 뒤 끝에서 닿음. 핀이 되받는 힘도 같은 쪽으로 더함"""
    n, zc, zp, zt = max(v[0] for v in bites().values()), (ZC0 + ZC1) / 2, ZT0 + 1.6, (ZL0 + ZP1) / 2
    return X.HOLD * (ZK - zp) / (zc - zp) + n * (zt - zp) / (zc - zp), X.HOLD * (ZK - zc) / (zc - zp) + n * (zc - zt) / (zc - zp)


def post_job():
    """팔 축의 기둥(짧은 도막): 통이 미는 힘이 닿는 길이의 3분의 2 높이에 걸린 것으로"""
    zf = ZT0 + (ZP - ZT0) * 2 / 3
    f = bear()[1]
    return X.post_fe([(18.0, ZB), *POST[:-2], (PR, ZP)], [], ZB, 0.0, lambda z: f * np.maximum(zf - z, 0), {"뿌리": (ZB + 0.3, ZP - 0.5)}, h=0.16, zone=[(0.0, POST_H + 0.6 + X.WALL, 0.0, ZP)])


def cover_bore():
    """덮개 구멍을 손잡이 통이 옆으로 밀 때: 창이 없는 위쪽만(아래는 잘라 없는 셈 침, 나쁜 쪽) 그 안의 받침 꼬치가 붙듦"""
    g = big(OUTLINE.intersection(box(-120, 138.5, 120, 220))).difference(circ(HC, A, 256))
    hold = [(circ(3.0, K.hole(h)), 1, 1) for h in H_B if K.hole(h)[1] > 145]
    r = [X.plane_fe(g, [("bore", A, tuple(bear()[0] * np.array(pol(1.0, a))), HC)], hold, ZC1 - ZC0, near=2.0, cells=1500) for a in (0.0, 90.0)]
    return max(r, key=lambda q: (not q["ok"], q["s"]))


@lru_cache(None)
def pulls():
    """손잡이 끝을 앞으로, 또 앞으로 당기며 옆으로(온 방향을 3도와 6도마다) 50 뉴턴으로 밀 때: 팔 허브의 가장자리가 덮개 뒤를, 손잡이 뿌리의 반대쪽이 덮개 앞을 누름.
    [(축과 팔 꼬치가 받는 당김, 덮개 뒤에서 축의 굽힘(손잡이 쪽, 직각), 축 목의 굽힘, 비틀림)]. 손잡이 뿌리는 가장자리나 가운데에서 닿고, 곧게 당길 때는 둘 다 가운데에서 닿는 것도"""
    out, h, hn = [], ZK - (ZC0 + ZC1) / 2, ZK - (ZR0 + 0.5 + NECK - 1.6)
    for a, b, one in ((HUB, HR, 0), (HUB, (HC + HR) / 2, 0), ((HC + HUB) / 2, (HC + HR) / 2, 1)):
        for t in range(0, 1 if one else 88, 3):
            for p in range(0, 360, 6):
                fx, fy, fz = X.HOLD * math.sin(t * DEG) * math.cos(p * DEG), X.HOLD * math.sin(t * DEG) * math.sin(p * DEG), X.HOLD * math.cos(t * DEG)
                mx, my = fz * LEND + fx * h, fy * h
                m = math.hypot(mx, my)
                f1 = (m + fz * b) / (a + b)
                f2 = f1 - fz
                if f2 >= 0:
                    out.append((f1, f1 * a * abs(mx) / m, f1 * a * abs(my) / m, math.hypot(fz * LEND + fx * hn - f2 * b * mx / m, fy * hn - f2 * b * my / m), abs(fy) * LEND))
    return out


def neck_job():
    """손잡이 축의 뿌리(덮개 구멍 바로 앞): 옆으로 밀 때와 앞으로(비스듬히도) 당길 때 가운데 큰 굽힘에 당김을 더함. 지름 1.2 구멍들이 벽으로 채운 자리는 0.8배 굳기"""
    r, g, z0 = RS - 0.08, NECK, 0.0
    M = max([X.HOLD * (ZK - ZR0 - 0.5 - g), *(v[3] for v in pulls())])
    prof = [(21.0, z0), *((r + g - g * math.sin(t * DEG), g - g * math.cos(t * DEG)) for t in range(0, 91, 9)), (r, 20.0)]
    return X.post_fe(prof, [], z0, -14.0, lambda z: M + 0 * z, {"목": (0.1, 8.0)}, pull=max(v[0] for v in pulls()), h=0.2, zone=[(6.6 - 0.6 - X.WALL, r + 0.5, -9.0, 20.0)])


def key_hole():
    """손잡이 축의 꼬치 구멍 둘레: 두 옆이 납작한 실제 단면에서 구멍을 뺀 벽 4겹으로. 구멍 가장자리(가운데에서 구멍 반지름만큼 비켜난 납작한 면 위)는 그 자리 응력의 3배(X.hole_stress 와 같은 배), 구멍에서 가장 먼 겉은 1.5배.
    옆으로 밀 때는 약한 쪽 단면 계수로 통째 3배. 축의 굽힘은 팔 구멍의 앞 끝에서 축의 뒤 끝까지 고르게 팔로 넘어감"""
    g = X.shell(key_sec().difference(box(-K.FIT_D / 2, -99, K.FIT_D / 2, 99)))
    wx, wy, k, e = X.zmod_axis(g, 90.0), X.zmod_axis(g, 0.0), (ZQ - ZSH) / (ZA1 - ZSH), K.FIT_D / 2 / RS
    rim = max(mx * k * e / wx + my * k / wy + f / g.area for f, mx, my, _, _ in pulls())
    far = max(mx * k / wx + my * k / wy + f / g.area for f, mx, my, _, _ in pulls())
    return max(X.KT_HOLE * X.HOLD * (ZK - ZA1) * k / min(wx, wy), X.KT_HOLE * rim, 1.5 * far)


def cover_pull():
    """손잡이 끝을 앞으로 당길 때: 팔의 허브가 덮개의 뒤에서 앞으로 밀고(손잡이 쪽) 손잡이 뿌리가 앞에서 뒤로 누름(반대쪽). 앞으로는 꼬치만 붙듦"""
    H, a, b, u = X.HOLD, (HC + HUB) / 2, (HC + HR) / 2, np.array(pol(1.0, HA))
    f1 = H * (LEND + b) / (a + b)
    top = big(OUTLINE.intersection(box(-120, 126.0, 120, 220)))                # 아래쪽 살창은 잘라 없는 셈 침(나쁜 쪽)
    sup = [("얹힘", big(q[1].intersection(top))) for q in cover_sup() if q[0] == "얹힘" and q[1].intersects(top)] + [q for q in cover_sup() if q[0] == "받침" and q[1].y > 129]
    p, q_ = np.array(A) + (a + 1.5) * u, np.array(A) - (b + 1.5) * u
    return XP.plate_fe(top, [*(w for w in windows() if w.bounds[1] > 126.5), circ(HC, A)], ZC1 - ZC0, sup, [(tuple(p), -f1, 5.0), (tuple(q_), f1 - H, 5.0)])


def upright(m, step=0.5):
    """뽑는 자세의 입체를 두 쪽의 선 단면으로 잘라, 세 단면(1 mm)이 이어서 얇은 데의 살 두께. 공통 검사는 눕힌 단면만 봄"""
    best = 99.0
    for rot in ((0, -90, 0), (90, 0, 0)):
        q = m.rotate(rot)
        b = q.bounding_box()
        w = [(K.min_wall(g) or 99.0) if not g.is_empty else 99.0 for g in (K.D.man_slice(q, z) for z in np.arange(b[2] + step / 2, b[5], step))]
        best = min([best, *(max(w[i:i + 3]) for i in range(len(w) - 2))])
    return best


def stress_rows():
    H, d = X.HOLD, K.SKEWER_D
    n, turn = max(v[0] for v in bites().values()), H * LEND
    out = [("손잡이 막대(옆으로 밀 때)", 1.5 * H * LEND / X.zmod_axis(X.shell(box(-BR, 0, BR, ZK - ZR0)), 90.0), X.LIM_P),
           ("손잡이 막대(앞뒤로 당길 때)", 1.5 * H * LEND / X.slab(2 * BR, ZK - ZR0), X.LIM_P)]
    top, zp = max(v[0] for v in pulls()), ZT0 + 1.6
    ring = X.shell(circ(AT).difference(circ(PR + CL)))
    out.append(("팔 뒤쪽의 통(기둥이 미는 굽힘과 비틀림)", 1.5 * math.hypot(bear()[1] * (ZA0 - zp) / X.zmod_worst(ring), math.sqrt(3) * turn / (2 * X.zmod_worst(ring))), X.LIM_X))
    neck = X.shell(circ(RS - 0.08).difference(unary_union([circ(0.6, q, 16) for w in neck_fill() for q in w])))
    out.append(("손잡이 축의 목(옆으로 밀 때의 굽힘과 비틀림)", 1.5 * math.hypot(H * (ZK - ZC1) / X.zmod_worst(neck), math.sqrt(3) * turn / (2 * X.zmod_worst(neck))), X.LIM_X))
    out.append(("손잡이 축의 꼬치 구멍", key_hole(), X.LIM_X))
    out.append((f"팔 꼬치(손잡이 끝을 앞으로, 비스듬히도 당겨 꼬치에 {top:.0f} 뉴턴)", X.skewer(top, sum(FL), d, "두 끝"), X.LIM_SK))
    out.append(("팔 꼬치 구멍 앞의 살(손잡이를 당길 때)", 1.5 * top / 2 * 3.0 / X.slab(AT - FL[1], ZA1 - ZQ - K.FIT_D / 2), X.LIM_P))
    out.append(("팔의 허브(손잡이를 당겨 덮개가 가장자리를 누를 때)", 1.5 * top * (HUB - PR - CL) / X.slab(2 * HUB * math.sin(60 * DEG), ZA1 - ZA0), X.LIM_P))
    out.append(("받침판(팔 축의 기둥 둘레)", X.beta_post(bear()[1] * (ZP - ZB), POST[0][0], ZB), X.LIM_P))
    lever = max(ZW0 + 2.5 - (ZW0 - 0.4), ZC0 - (ZA1 - 2.5))
    out.append(("바퀴 축 꼬치(핀에 걸린 채 손잡이를 밀 때. 바퀴 구멍은 두 끝 5 mm 씩만 닿음)", X.skewer(max(n * (ZC0 - (ZL0 + ZP1) / 2) / (ZC0 - ZW0), n * ((ZL0 + ZP1) / 2 - ZW0) / (ZC0 - ZW0)), lever, d, "외팔"), X.LIM_SK))
    out.append(("바퀴 축 꼬치(추의 실을 당길 때)", X.skewer(H, lever, d, "외팔"), X.LIM_SK))
    out.append(("바퀴 축 꼬치가 받침 구멍을 누름", n * 0.6 / ((ZW0 - 0.4) * d), X.LIM_P))
    lug = X.shell(box(0, 0, ZC0, LUG_Y - LUG_B - 1.0))
    out.append(("실이 넘어가는 팔의 뿌리", 1.5 * H * (-XO - LUG_X + LUG_R) / min(X.zmod_axis(lug, 0.0), X.zmod_axis(lug, 90.0)), X.LIM_X))
    box_ = X.shell(OUTLINE.difference(room()))
    out.append(("받침의 벽 전체(덮개를 옆이나 위아래로 밀 때)", 1.5 * H * (ZC1 - ZB) / min(X.zmod_axis(box_, 0.0), X.zmod_axis(box_, 90.0)), X.LIM_X))
    out.append(("받침의 얇은 벽(밖에서 가운데를 누를 때)", 1.5 * H * (ZC0 - ZB) / 8 / X.slab(ZC0 - ZB, WALL_T), X.LIM_X))
    out.append(("멈추개에 닿는 귀의 뿌리", 1.5 * turn / HUB * (EAR_R - HUB) / X.slab(ZA1 - ZL0, 2 * HUB * math.sin(EAR_W * DEG)), X.LIM_P))
    out.append(("추 통의 실 구멍 위 살", H / 2 / (2 * (CUP_RO - CUP_RI) * 2.0), X.LIM_X))
    out.append(("감개의 턱(실을 당길 때)", 1.5 * H * (RF - RDR) / X.slab(12.0, ZA1 - ZS), X.LIM_X))
    return out


# ═════════════════ 그 밖의 셈 ═════════════════
def pull():
    """받침 꼬치가 뽑히는 힘"""
    tip = [(*pol(LEND, HA + t, A), ZK) for t in (-AMP, 0, AMP)]
    cov = [(x, y, ZC1) for x, y in OUTLINE.exterior.coords]
    return X.anchor_pull(OUTLINE.intersection(box(-115, 0, 115, K.BOARD_Y[1])), [K.hole(h) for h in H_B], {"손잡이 끝": tip, "손잡이 뿌리": [(A[0] - HR, A[1], ZR0 + 5.0)], "덮개 가장자리": cov, "실이 넘어가는 팔": [(LUG_X - 2.4, LUG_Y, ZC0)]})


def finger():
    """손잡이를 쥔 손가락과 다른 것(덮개의 앞판도 넣음)"""
    S_ = {k: m for k, m in statics().items() if not k.startswith("꼬치")}
    return min(X.finger_gap(pol(LB, HA + t, A), BR, ZK, S_) for t in (-AMP, -AMP / 2, 0.0, AMP / 2, AMP))


def over():
    return X.overlap(statics(), movers, sorted({*range(0, NSTEP, 5), *(int(i) for i in np.argsort(np.abs(np.diff(path0()["phi"])))[-3:])}))


def loose():
    """놀음: 바퀴는 축 꼬치와 앞뒤에서 막는 면(받침의 낮은 턱, 덮개)에, 팔과 손잡이는 기둥과 덮개에 닿을 때까지 여덟 쪽으로 기울고 앞뒤로 밀림. 저마다 다른 것까지의 틈과 바퀴와 팔 서로의 틈.
    돌려줌 ((틈, 가장 큰 각), (틈, 각), 서로의 틈, 짝의 수)"""
    S_, m = statics(), movers(NSTEP // 4)
    unit = m["팔"] + m["손잡이"] + m["팔 꼬치"]
    pad, front, post = K.prism(circ(PAD + 0.5, W), -1, 99), S_["덮개"] ^ K.prism(circ(RF + 2.0, W), 0, 99), S_["받침"] ^ K.prism(circ(PR + 0.1, A), ZB + 3.0, 99)
    cov = S_["덮개"] ^ K.prism(box(0, 85, 80, 200), 0, 99)      # 팔이 닿을 수 있는 데만
    wall = K.prism(OUTLINE.difference(room().buffer(-0.1)), 0, 60) + K.prism(circ(PR + 4.0, A), 0, 60)
    jobs = ((m["바퀴"], m["바퀴"], (W[0], W[1], (ZW0 + ZA1) / 2), [sk(*W, -20.0, SK_W), S_["받침"] ^ pad, front], [S_["받침"] - pad, S_["덮개"] - K.prism(circ(RF + 2.1, W), 0, 99)], (-(0.4 - 0.05), 0.0, ZC0 - ZA1 - 0.02)),
            (unit, m["팔"], (*A, 20.0), [post, cov], [S_["받침"] - wall], (-(ZR0 - ZC1) + 0.02, 0.0, ZC0 - ZA1 - 0.02)))
    out, all_ = [], []
    for full, part, c, own, others, dz in jobs:
        ps, best, top = [], 9.0, 0.0
        for z in dz:
            for az in range(0, 360, 45):
                t = _tilt(full, c, own, z, az)
                q = X.tilt_solid(part, t, az, c).translate((0.0, 0.0, z))
                best, top = min(best, *(X.gap_of(q, o, max(best, 0.01)) for o in others)), max(top, t)
                ps.append(q)
        out.append((best, top))
        all_.append(ps)
    near, psi, phi = 9.0, float(path0()["psi"][NSTEP // 4]), float(path0()["phi"][NSTEP // 4])
    free = max(np.arange(0.0, PIT, 0.5), key=lambda t: touch(psi, phi - t)[0])      # 핀이 팔레트에 닿아 있지 않은 각으로 바퀴를 물려 놓고(앞뒤로 닿는지만 보려고)
    all_[0] = [q.translate((-W[0], -W[1], 0)).rotate((0, 0, -free)).translate((W[0], W[1], 0)) for q in all_[0]]
    for p, q in itertools.product(all_[0][8:], all_[1][:16]):      # 바퀴는 앞으로, 팔은 뒤로 밀린 쪽이 가장 가까움
        near = min(near, X.gap_of(p, q, max(near, 0.01)))
    return out[0], out[1], near, 256


def _tilt(m, c, own, z, az):
    """own 에 닿기까지 az 쪽으로 기우는 각"""
    lo, hi = 0.0, 3.0
    for _ in range(8):
        t = (lo + hi) / 2
        q = X.tilt_solid(m, t, az, c).translate((0.0, 0.0, z))
        lo, hi = (t, hi) if sum(X.hit(q, o) for o in own) < 0.02 else (lo, t)
    return lo


def stops():
    """안 빠짐: (처음 닿는 거리, 0.4 mm 더 갔을 때 막힌 부피)"""
    S_, m = statics(), movers(NSTEP // 4)
    unit = m["팔"] + m["손잡이"] + m["팔 꼬치"]
    return {"팔과 손잡이를 앞으로": X.first_stop(unit, [S_["덮개"]], (0, 0, 1)), "손잡이만 앞으로": X.first_stop(m["손잡이"], [m["팔 꼬치"]], (0, 0, 1)), "손잡이를 뒤로": X.first_stop(unit, [S_["덮개"], S_["받침"]], (0, 0, -1)),
            "바퀴를 앞으로": X.first_stop(m["바퀴"], [S_["덮개"]], (0, 0, 1)), "바퀴 축 꼬치를 뒤로": X.first_stop(S_["바퀴 축 꼬치"], [S_["뒤판"]], (0, 0, -1))}


def wrong():
    """틀리게 끼울 때 막히는 부피"""
    S_, m = statics(), movers(NSTEP // 4)
    zm = ZA1 + ZW0
    flip = wheel_local().rotate((0, 180, 0)).translate((W[0], W[1], zm - 0.4))
    grip = grip_local().rotate((0, 0, 180)).translate((A[0], A[1], 0))
    turn = S_["덮개"].translate((0, -(YB + YTOP) / 2, 0)).rotate((0, 0, 180)).translate((0, (YB + YTOP) / 2, 0))
    back = arm_local().rotate((0, 180, 0)).translate((A[0], A[1], ZA1 + ZL0))
    return {"바퀴를 뒤집어 끼움": X.hit(flip, S_["받침"]) + X.hit(flip, S_["덮개"]) + X.hit(flip, m["팔"]), "손잡이를 반 바퀴 돌려 팔에 끼움": X.hit(grip, m["팔"]), "덮개를 위아래로 돌려 끼움": X.hit(turn, sum((S_[f"꼬치 {h}"] for h in H_B), mf.Manifold())), "팔을 뒤집어 끼움": X.hit(back, m["손잡이"])}


def order():
    """조립 순서대로 끼울 때의 겹침: 손잡이에 덮개와 팔을 끼워 묶은 뒤 바퀴 위에 덮음"""
    S_, m = statics(), movers(NSTEP // 4)
    up, dn = (0, 0, 1), (0, 0, -1)
    one = X.assembly([m["손잡이"]], [("덮개를 손잡이에", S_["덮개"], dn, 32.0), ("팔을 손잡이에", m["팔"], dn, 24.0), ("팔 꼬치", m["팔 꼬치"], (0, 1, 0), 60.0)])
    unit = S_["덮개"] + m["손잡이"] + m["팔"] + m["팔 꼬치"]
    todo = [("바퀴 축 꼬치", S_["바퀴 축 꼬치"], up, 50.0), ("바퀴", m["바퀴"], up, 40.0), ("덮개 묶음", unit, up, 32.0), *((f"꼬치 {h}", S_[f"꼬치 {h}"], up, 45.0) for h in H_B), ("추 통", m["추 통"], up, 60.0)]
    return one + X.assembly([S_["뒤판"], S_["받침"]], todo)


def seen():
    """원본에서 보이는 것: 두 팔레트의 끝과 거기 걸리는 핀, 핀들"""
    q = path0()

    def grid(g, n=1.0):
        b = g.bounds
        return [(x, y) for x in np.arange(b[0] + n / 2, b[2], n) for y in np.arange(b[1] + n / 2, b[3], n) if g.contains(Point(x, y))]

    def pins(i):
        return unary_union([circ(RP - 0.8, pol(RPC, float(q["phi"][i]) + PIT * k, W)) for k in range(NP)])

    def bite_(i):
        near = unary_union([circ(12.0, pol(RPC, a, W)) for a in (34.0, 11.0)])
        pal = unary_union([shift(rot(pallet(w), float(q["psi"][i])), A) for w in "BC"]).buffer(-0.2).intersection(near)
        return [np.array([x, y, z]) for g, z in ((pal, ZA1 + 0.05), (pins(i).intersection(near), ZP1 + 0.05)) for p in getattr(g, "geoms", [g]) if not p.is_empty for x, y in grid(p)]

    def all_(i):
        return [np.array([x, y, ZP1 + 0.05]) for p in pins(i).geoms for x, y in grid(p, 1.6)]
    al = lambda i: [m for k, m in {**statics(), **movers(i)}.items() if k not in ("뒤판", "바닥판")]      # noqa: E731
    return X.seen({"두 팔레트의 끝과 거기 걸리는 핀": bite_, "바퀴의 핀 여덟 개": all_}, al, list(range(0, NSTEP, NSTEP // 12)), EYE)


# ═════════════════ 부품·꼬치 표 ═════════════════
def over_make(m):
    return flat_make(m.rotate((180, 0, 0)))


PARTS = [
    dict(file="297-base.stl", label="받침(판과 벽과 팔 기둥이 한 몸)", count=1, make=lambda: flat_make(base_asm()), pose="뒤판에 닿는 넓은 면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="297-cover.stl", label="덮개(살창)", count=1, make=lambda: over_make(cover_asm()), pose="앞면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="297-wheel.stl", label="핀 바퀴(실 감개와 한 몸)", count=1, make=lambda: flat_make(wheel_local()), pose="넓은 뒷면을 바닥에 놓고 핀이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="297-arm.stl", label="팔 A(판 B와 판 C가 한 몸)", count=1, make=lambda: over_make(arm_local()), pose="평평한 앞면을 바닥에 놓고 판 B와 판 C가 위로 가게 뽑아요(서포트 없이)"),
    dict(file="297-grip.stl", label="손잡이(굵은 축이 한 몸)", count=1, make=lambda: over_make(grip_local()), pose="막대의 앞 끝을 바닥에 놓고 축이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="297-cup.stl", label="추 통(동전을 담아요)", count=1, make=lambda: flat_make(cup_local()), pose="바닥을 아래로 놓고 세워서 뽑아요(서포트 없이)"),
]
SK_H = 20                                             # 되감는 실 끝에 묶는 꼬치
SKEWERS = [
    dict(len=SK_B, count=len(H_B) + 1, use=f"받침 꼬치 {len(H_B)}개(덮개와 받침을 뒤판에 붙들어요)와 팔 꼬치 1개(손잡이와 팔 A를 묶어요)", at=[*H_B, "팔 A의 옆 구멍"]),
    dict(len=SK_W, count=1, use="바퀴 축 꼬치(바퀴가 이 둘레로 돌아요)", at=["받침 가운데"]),
    dict(len=SK_H, count=1, use="되감기 손잡이(되감는 실 끝에 묶어요)", at=["되감는 실 끝"]),
]
RINGS = {2: 0, 4: 0}
L_DRIVE, L_REW = 45, 45                               # 실 두 가닥의 길이 cm
BUY = [("면실(굵기 0.5 mm 안팎. 미끄러운 나일론 실은 피해요)", f"{L_DRIVE} cm 2줄"), ("100원 동전", f"{COINS}개")]


# ═════════════════ 학생 글 ═════════════════
CUT_TXT = ", ".join(f"{n} mm {sum(s_['count'] for s_ in SKEWERS if s_['len'] == n)}개" for n in sorted({s_["len"] for s_ in SKEWERS}, reverse=True))
H1, H2 = [h for h in H_B if h[0] == "D"], [h for h in H_B if h[0] != "D"]
BACK = 5.3                                            # 한 왕복에 뒤로 도는 합(도). 검사에서 path0 과 견줌

GUIDE = dict(
    principle="추가 실을 당겨 바퀴를 돌리려고 해요. 바퀴 앞면에는 이 대신 둥근 핀 8개가 서 있어요. 팔 A에는 핀을 막는 판이 둘 있어요. "
              "판 B는 핀들이 도는 길의 바깥에서, 판 C는 안쪽에서 들어와요. 팔을 한쪽으로 흔들면 B가 핀을 놓고 C가 다음 핀을 막아요. 반대로 흔들면 C가 놓고 B가 막아요. "
              "그래서 팔이 한 번 갔다 올 때마다 바퀴가 꼭 핀 하나만큼(45도) 돌아요. "
              "이렇게 바퀴를 하나씩 놓아 주는 장치를 탈진기라고 해요. 시계의 똑딱 소리는 탈진기가 바퀴를 막을 때 나요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 면실은 {L_DRIVE} cm로 2줄 잘라요.",
        "바퀴 감개의 앞면에 웅덩이가 둘 있어요. 얕은 웅덩이는 앞쪽 홈으로, 깊은 웅덩이는 뒤쪽 홈으로 구멍이 나 있어요. 실을 한 줄씩 꿰어요. 웅덩이 쪽 끝에 매듭을 두세 번 겹쳐 지어요. 당겨서 안 빠지면 잘된 거예요.",
        f"받침을 책상에 눕혀요. 받침 가운데 구멍에 {SK_W} mm 꼬치 1개를 꽂아요. 바퀴의 핀이 앞을 보게 꼬치에 끼워요. 돋은 줄이 있는 핀이 맨 아래에 오게 돌려요.",
        "앞쪽 홈의 실을 시계 반대 방향으로 거의 한 바퀴 감아요. 왼쪽 벽의 틈으로 빼서 벽 밖으로 나온 팔의 홈에 걸쳐요. 이 실에는 추를 달아요. 뒤쪽 홈의 실은 감지 않고 위쪽 벽의 틈으로 빼요. 이 실은 되감는 실이에요.",
        f"손잡이의 막대를 책상에 대고 굵은 축이 위로 서게 세워요. 덮개의 가장 큰 구멍을 축에 끼워요. 덮개의 평평한 앞면이 아래로 가요. 그 위에 팔 A를 끼워요. 판 B와 판 C가 위를 봐요. 축의 납작한 두 면이 안 맞으면 반 바퀴 돌려요. 팔 A의 옆 구멍에 {SK_PIN} mm 꼬치 1개를 끝까지 밀어 넣어요. 그림은 앞에서 본 모습이에요.",
        f"5단계의 묶음을 뒤집어 받침에 덮어요. 팔 A의 통이 받침의 굵은 기둥에 들어가고, 판 B와 판 C는 핀 사이로 들어가요. 바퀴를 조금씩 돌리면 쉽게 들어가요. 통째로 뒤판 앞면에 대요. {SK_B} mm 꼬치 {len(H1)}개를 덮개와 받침을 지나 {', '.join(H1)} 구멍에 꽂아요. 꼬치 끝이 뒤판 뒷면과 나란해질 때까지 밀어요.",
        f"{SK_B} mm 꼬치 {len(H2)}개를 {', '.join(H2)} 구멍에 똑같이 꽂아요. 덮개를 살짝 당겨 봐요. 안 흔들리고 손잡이가 위아래로 가볍게 움직이면 잘된 거예요.",
        f"추 통에 100원 동전 {COINS}개를 넣어요. 왼쪽 실을 추 통의 두 구멍에 꿰어 묶어요. 추 통의 바닥이 뒤판의 7번 줄 바로 위에 오게 해요. 되감는 실의 끝에는 {SK_H} mm 꼬치 1개를 묶어요.",
        f"손잡이를 잡고 위아래로 천천히 흔들어요. 더 안 갈 때까지 올렸다가 끝까지 내려요. 세게 치지 않아요. 한 번 갔다 올 때마다 바퀴가 핀 하나씩 돌아요. 추가 바닥에 닿을 때까지 {FALL}번쯤 할 수 있어요. 다 내려오면 되감는 실을 위로 당긴 채 손잡이를 흔들어요. 그러면 핀이 하나씩 되감겨요.",
    ],
    ask=["손잡이를 아주 천천히 올렸다 내려 보세요. 어느 때 B가 핀을 막고, 어느 때 C가 막나요? 두 판이 함께 핀을 놓아주는 때가 있나요?",
         "바퀴의 핀은 8개예요. 팔이 1초에 한 번 갔다 온다면 바퀴가 한 바퀴 도는 데 몇 초가 걸릴까요?"],
    simplify=[
        "팔이 스스로 흔들리지는 않아요. 손으로 흔들어요. 진짜 시계에서는 핀이 판을 살짝 밀어 주어서 진자가 멈추지 않아요. 여기서도 핀이 판을 밀어 줘요. 하지만 팔이 가볍고 팔 축이 굵어서, 비벼져 잃는 힘이 더 커요.",
        "모델(책의 기계를 본뜬 3D 설계)에서는 바퀴 뒤의 태엽통이 바퀴를 돌려요. 여기서는 태엽 대신 동전을 담은 추와 실을 써요. 되감는 실도 하나 더 달았어요.",
        f"핀 수 {NP}개와 팔 축의 자리는 모델과 같아요. 뽑을 때 생기는 오차 때문에 핀이 끼거나 그냥 지나가지 않게 세 가지를 바꿨어요. 핀은 조금 굵게 했어요. 두 판은 폭을 절반쯤으로 좁혔어요. 판 B는 핀을 조금 얕게 막아요. 그래서 한 번 오갈 때 바퀴가 뒤로 도는 각은 모두 {BACK:g}도예요. 모델은 {OR_BACK:.1f}도예요.",
        "모델의 팔은 곧게 내려오고 끝에 작은 추가 달려 있어요. 여기서는 팔을 넓게 하고, 핀이 막히는 자리가 잘 보이게 그 앞에 창을 냈어요. 끝의 추 대신 덮개 앞에 짧은 손잡이를 달았어요.",
        "바퀴와 팔을 벽과 살창으로 둘러쌌어요. 핀과 판 사이에 손가락이 끼이지 않게 하려는 거예요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트로 해요. "
         "핀과 두 판에 실오라기나 덩어리가 있으면 사포로 살짝 문질러요. 많이 깎지는 않아요. "
         "바퀴가 저절로 안 돌면 바퀴 구멍과 실이 지나는 홈을 봐요. 실이 벽에 비벼지지 않아야 해요. 그래도 안 돌면 동전을 1개 더 넣어요. "
         "손잡이를 너무 빨리 흔들면 핀이 다 넘어가기 전에 판이 돌아와요. 1초에 한 번쯤 갔다 오게 흔들어요. "
         "살창 사이로 꼬치나 연필을 넣지 않아요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
def slivers():
    """부품마다 0.5 mm 높이의 단면에서 폭 0.8 mm 가 안 되는 살 조각의 가장 큰 넓이(뾰족한 모서리 끝은 넓이가 작음): {부품: (넓이, 높이)}"""
    out = {}
    for p in PARTS:
        m = p["make"]()
        best = (0.0, 0.0)
        for z in np.arange(0.25, m.bounding_box()[5], 0.5):
            g = K.D.man_slice(m, float(z))
            if g.is_empty:
                continue
            thin = g.difference(g.buffer(-0.4).buffer(0.45))
            best = max(best, (max((q.area for q in getattr(thin, "geoms", [thin])), default=0.0), float(z)))
        out[p["label"].split("(")[0]] = best
    return out


def small():
    tr = np.round(path0()["phi"] / 0.01)
    lock = [push_lock(path0()["psi"], tr, 0.01)]
    for e in ((0.3, 0.3), (-0.3, -0.3), (0.3, -0.3), (-0.3, 0.3)):
        for a in range(0, 360, 90):
            r = max(CL - e[1], 0.02) + 0.2
            d = (r * math.cos(a * DEG), r * math.sin(a * DEG))
            ps = np.arange(-limit(e[1], d, -1), limit(e[1], d, 1) + 1e-6, 0.2)
            ps = np.concatenate([ps, ps[-2::-1]])
            for way in (1, -1):
                why, _, t, _ = sway(hits(ps[:len(ps) // 2 + 1], *e, d), way)
                lock.append(0.0 if why else push_lock(ps, t, 0.05, *e, d, way))
    return dict(free=X.turn_lock(journal(), hands()), need={m: hand_need(m) for m in X.MUS}, drive=[(m, *drive(m)) for m in (0.3, 0.5, 0.77)], heavy=[drive(m, 1.3)[0] for m in (0.5, 0.77)], rate=swing_rate(), stress=stress_rows(), pull=pull(), nom=[limit(0.0, (0.0, 0.0), s_) for s_ in (-1, 1)], lock=lock, neck=neck_job(), pin=pin_job(), post=post_job(), slivers=slivers())


def solid_():
    return dict(stops=stops(), wrong=wrong(), fing=finger())


FE = [("판 B 의 끝(손잡이를 올릴 때)", "fe_arm('B', 1, '끝')"), ("판 B 의 끝(내릴 때)", "fe_arm('B', -1, '끝')"), ("팔(B 가 걸리고 올릴 때)", "fe_arm('B', 1, '몸')"), ("팔(B 가 걸리고 내릴 때)", "fe_arm('B', -1, '몸')"),
      ("팔과 판 C(올릴 때)", "fe_arm('C', 1)"), ("팔과 판 C(내릴 때)", "fe_arm('C', -1)"), ("판 C 를 핀이 떨어져 칠 때(1.5배)", "fe_land(0, '온팔')"), ("판 B 의 끝을 핀이 떨어져 칠 때(1.5배)", "fe_land(1, '끝')"), ("팔(B 를 핀이 떨어져 칠 때, 1.5배)", "fe_land(1, '몸')"),
      ("핀 둘레의 원판(핀을 바깥으로 밀 때)", "disc_job(0.0)"), ("핀 둘레의 원판(도는 쪽으로 밀 때)", "disc_job(90.0)"), ("덮개의 팔 구멍 둘레(손잡이를 옆으로 밀 때)", "cover_bore()"), ("덮개의 살(손잡이를 앞으로 당길 때)", "cover_pull()"), ("덮개의 살(온 판을 손끝으로 눌러 봄)", "cover_poke()")]
JOBS = [*(e for _, e in FE), *(f"wide_job({k}, 2)" for k in range(2)), "cage()", "loose()", "small()", "solid_()", "over()", "order()", "seen()", *X.pinch_jobs("nip()", 1)]

GROUPS = [tuple(e for _, e in FE if "'끝'" in e), tuple(e for _, e in FE if "'몸'" in e), ("fe_arm('C', 1)", "fe_arm('C', -1)"), ("fe_land(0, '온팔')", "disc_job(0.0)", "disc_job(90.0)", "wide_job(0, 2)", "wide_job(1, 2)"),
          ("cover_poke()", "cover_bore()", "cover_pull()", "seen()"), ("cage()", "loose()"), ("small()", "solid_()", "over()", "order()")]      # 같은 입체를 쓰는 셈은 한 파이썬에서


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    J, cpu = X.run_jobs(__file__, JOBS, groups=GROUPS)
    s, d, q = J["small()"], J["solid_()"], path0()
    b = [m.bounding_box() for k, m in statics().items() if k in ("받침", "덮개")] + [movers(i)[k].bounding_box() for i in (0, NSTEP // 2) for k in ("손잡이", "추 통")]
    rows.add("자리: 꼬치가 뒤판 구멍에, 모든 것이 뒤판의 가로 폭 안과 바닥판 위", all(K.name_of(*K.hole(h)) == h for h in H_B) and min(v[0] for v in b) >= K.BOARD_X[0] and max(v[3] for v in b) <= K.BOARD_X[1] and min(v[1] for v in b) >= K.BASE_TOP,
             f"바퀴 가운데 {W[0]:g}, {W[1]:g}, 팔 축 {A[0]:.1f}, {A[1]:.1f}. 받침 꼬치 {'·'.join(H_B)}. 가로 {min(v[0] for v in b):.1f}~{max(v[3] for v in b):.1f}, 받침의 위 끝은 뒤판보다 {YTOP - K.BOARD_Y[1]:.0f} mm 높음(뒤판 위 끝 {K.BOARD_Y[1]:g})")
    dr = q["drop"]
    rows.add(f"요점: 팔이 한 번 오갈 때 바퀴가 꼭 핀 하나({PIT:g}도) 나아가고, 두 팔레트가 번갈아 막음", abs(q["go"] - PIT) < 0.02 and abs(q["back"] - BACK) < 0.051 and [v[1] for v in lands()] == ["C", "B"],
             f"닿는 윤곽끼리 밀어 푼 것: 한 왕복에 {q['go']:.2f}도(시계 반대 방향), 뒤로 도는 합 {q['back']:.2f}도(원본 {OR_BACK:g}). B 가 놓고 C 에 {dr[0][0]:.1f}도 떨어짐(팔 {dr[0][1]:.1f}도에서), C 가 놓고 B 에 {dr[1][0]:.1f}도(팔 {dr[1][1]:.1f}도에서). 핀 {NP}개, 축 사이는 핀 원 반지름의 {math.hypot(*PV) / RPC:.3f}배(원본 {math.dist(OR_WC, OR_P) / OR_RPC:.3f}), 핀 반지름은 {RP / RPC:.3f}배(원본 {OR_RPIN / OR_RPC:.3f}, 판화 0.131). 흔들리는 각은 한쪽 {s['nom'][0]:.1f}·{s['nom'][1]:.1f}도에서 귀가 벽에 닿아 멈춤")
    rin = max(np.hypot(*(np.array(c) + PV)) for c in pallet("C").exterior.coords) - RPC
    rout = min(np.hypot(*(np.array(c) + PV)) for c in pallet("B").exterior.coords) - RPC
    rows.add("요점: 판 B 는 핀이 도는 원의 바깥에서만, 판 C 는 안쪽에서만 들어옴(팔이 가운데 있을 때)", rout > 0 > rin, f"핀 가운데가 도는 원에서 B 의 끝은 {rout:.1f} mm 바깥, C 의 끝은 {-rin:.1f} mm 안쪽. 핀의 반지름 {RP:g} 이므로 서로 {RP - rout:.1f}·{RP + rin:.1f} mm 겹쳐 막음")
    wd = [w for k in range(2) for w in J[f"wide_job({k}, 2)"]]
    wb = [f"바퀴 {w[0][0]:+.1f}, 팔 {w[0][1]:+.1f}, 밀림 {w[0][2][0]:.2f}, {w[0][2][1]:.2f}: {w[1]}" for w in wd if w[1]]
    gp, lk2 = min(w[2] for w in wd), min(w[3] for w in wd)
    rows.add("윤곽이 저마다 둘레로 0.3 mm 크거나 작고, 축 사이가 0.3 mm 어긋나고, 팔이 틈의 끝까지 밀려도 안 끼고 안 달아나고 꼭 핀 하나씩(추가 돌릴 때와 되감을 때)", not wb and gp > 1.2 and lk2 > 1.0,
             f"바퀴와 팔이 저마다 0.3 크거나 그대로거나 작은 아홉 짝 x 축 사이 0.3 x 여덟 쪽 밀림 {len(wd)}가지를, 멈출 때까지와 8.5도까지, 두 쪽으로. 핀이 두 팔레트 사이를 지날 때 남는 틈 {gp:.2f} mm 이상(축 사이 여유 0.3 의 4배 넘음), 두 팔레트가 함께 막고 있는 팔의 각 {lk2:.1f}도 이상(그래서 달아날 수 없음), 뒤로 도는 합 {min(w[4] for w in wd):.1f}~{max(w[4] for w in wd):.1f}도, 멈추는 각 {min(min(w[5]) for w in wd):.1f}~{max(max(w[5]) for w in wd):.1f}도" + ("" if not wb else ". 틀림: " + "; ".join(wb)))
    lk = min(s["lock"])
    rows.add("팔레트가 바퀴를 밀어 되돌리다 마찰로 잠기지 않음(잠기기 시작하는 마찰 계수 0.85 이상)", lk >= X.LOCK_NEED, f"그린 대로와 어긋난 {len(s['lock']) - 1}가지(통통하고 홀쭉한 네 짝 x 네 쪽 밀림 x 두 쪽)에서 가장 작은 것 {lk:.2f}(바퀴 축에도 같은 마찰)")
    dv = s["drive"]
    rows.add("추가 바퀴를 돌리는 힘이 막는 마찰의 5배(마찰 0.5), 1.1배(0.77) 이상", dv[1][1] >= 5.0 and dv[2][1] >= 1.1, f"추 {weight() / G9:.0f} g(동전 {COINS}개와 통), 바퀴 {mass('바퀴')[0] / G9:.0f} g. 실이 팔의 둥근 끝에서 끌리는 것까지 쳐서 " + ", ".join(f"마찰 {m:g} 에서 {v:.1f}배" for m, v, _ in dv) + f". 바퀴가 1.3배 무거우면 {s['heavy'][0]:.1f}배·{s['heavy'][1]:.1f}배. 놓인 핀이 다음 팔레트까지 {s['rate']:.2f}초")
    rows.add("추가 바닥에 닿기까지 핀이 7개 넘어감, 실이 감개에서 안 겹침", FALL == 7 and FALL * PIT + TURN0[1] <= TURN0[0] < 360 and FALL * PIT + TURN0[1] < 360, f"핀 하나에 추가 {PIN_MM:.1f} mm 내려옴, 내려올 길이 {CUP_TOP - CUP_LOW:.0f} mm. 추의 실은 처음에 {TURN0[0]:.0f}도 감겨 있다가 풀리고 되감는 실은 {TURN0[1] + FALL * PIT:.0f}도까지 감김(두 홈이 앞뒤로 따로)")
    rows.add(*X.lock_row({"손잡이": s["free"]}))
    rows.add(*X.hand_row({"손잡이(추가 거꾸로 끌려 올라가고 실 끝이나 손잡이 끝에 1 뉴턴을 더 단 채 핀을 되밀 때, 앞뒤 두 받침의 마찰을 지레 비로 더함)": {m: {"가장 센 자세": float(v)} for m, v in s["need"].items()}}))
    e = weight(1) * (CUP_MAX - CUP_LOW)
    rows.add(f"떨어지는 추가 손가락을 치는 힘 {X.PINCH_LIM:.1f} 뉴턴 아래", math.sqrt(20.0 * e) < X.PINCH_LIM, f"동전을 하나 더 넣고, 통이 팔에 닿게 끝까지 되감아 올린 데서({CUP_MAX - CUP_LOW:.0f} mm) 실이 끊어져 바닥까지 떨어질 때의 에너지 {e:.0f} 밀리줄, 손가락 살이 1 mm 에 10 뉴턴으로 눌릴 때 {math.sqrt(20.0 * e):.1f} 뉴턴. 돌아갈 때는 핀 하나에 {PIN_MM:.1f} mm 씩만 내려옴")
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 1)]), "손가락 끼임: 추 통과 받침의 벽·팔·바닥판(실을 10 뉴턴으로 당길 때)")
    cp = cup_push()
    rows.add(f"매달린 추 통이 옆으로 밀렸다 돌아오며 손가락을 받침의 벽에 누르는 힘 {X.PINCH_LIM:.1f} 뉴턴 아래", max(cp[:2]) < X.PINCH_LIM, f"실이 가장 짧을 때(통 가운데까지 {cp[2]:.0f} mm) 지름 16 손가락이 통과 벽 사이에 들면 통이 옆으로 비켜나고, 추의 무게만으로는 {cp[0]:.1f} 뉴턴, 다른 손이 실을 50 뉴턴으로 당겨도 {cp[1]:.1f} 뉴턴")
    c0, c7 = J["cage()"]["덮개 없음"], J["cage()"]["닫음"]
    rows.add("바퀴와 팔에는 손가락이 아예 안 닿음(벽과 살창). 손잡이는 평평한 덮개 앞에서만 움직임", c7[0] == 0 and c7[1] == 0 and c0[0] > 0 and SK_B - K.BOARD_T <= ZC1 and SK_W <= ZC1,
             f"0.5 mm 칸으로 다 눌린 가는 손가락 끝(지름 7.5)이 창이 0.6 넓게 뽑혔을 때에도 밖에서 이어져 갈 수 있는 자리 {c7[2]}칸 가운데 통 안 {c7[1]}칸, 닿는 바퀴·팔 {c7[0]}칸(이보다 굵은 손가락도 마찬가지). 덮개를 빼면 {c0[0]}칸이 닿으므로 셈이 살아 있음. 손잡이와 덮개 사이는 늘 {ZR0 - ZC1:.1f} mm 로 좁아지지 않고, 꼬치 끝은 덮개 앞면보다 {ZC1 - SK_B + K.BOARD_T:.1f} mm 안")
    ld, bt = [1.5 * strike(max(STIFF), v[0]) for v in lands()], [v[0] for v in bites().values()]
    pin, post = s["pin"]["뿌리"], s["post"]["뿌리"]
    more = max(max(ld) / max(bt), 1.0)                # 핀은 고른 힘과 떨어져 치는 힘의 1.5배 가운데 큰 쪽으로
    pin = {**pin, "s": pin["s"] * more, "ok": pin["conv"] and pin["s"] * more <= pin["lim"], "text": pin["text"] + (f" x {more:.2f}(떨어져 치는 힘의 1.5배 {max(ld):.0f} 뉴턴)" if more > 1 else "")}
    st = [*s["stress"], ("핀의 뿌리", pin), ("손잡이 축의 뿌리(가장 센 굽힘에 당김을 더함)", s["neck"]["목"]), ("팔 축 기둥의 뿌리", post), *((n_, J[e_]) for n_, e_ in FE)]
    rows.stress(st, note=f"바퀴가 꼼짝 않을 때 손잡이 끝(축에서 {LEND:g} mm)을 50 뉴턴으로 밀면 핀과 팔레트가 " + "·".join(f"{v:.0f}" for v in bt) + f" 뉴턴을 받음(팔레트가 핀에 닿을 수 있는 모든 자리와 팔 각에서 가장 센 것). 추의 실을 50 뉴턴으로 당기면 핀에 {X.HOLD * RDR / RPC:.0f} 뉴턴. 핀이 떨어져 팔레트를 치는 힘은 굳기 1 mm 에 {STIFF[0]:.0f}·{STIFF[1]:.0f}·{STIFF[2]:.0f} 뉴턴일 때 " + "·".join(f"{max(strike(k, v[0]) for v in lands()):.0f}" for k in STIFF) + " 뉴턴이고 굳은 쪽의 1.5배로 셈함")
    rows.pegs(s["pull"], len(H_B))
    v, who, n = J["over()"]
    rows.add("실제 입체끼리 겹침 0", v <= X.TOL_V, f"한 왕복의 {n}자세(핀이 떨어지는 때를 넣음), 모든 짝에서 겹침 최대 {v:.4f} 세제곱 mm{('(' + who + ')') if v > 1e-6 else ''}")
    lw, la, near, nq = J["loose()"]
    rows.add("바퀴와 팔이 틈만큼 앞뒤로 밀리고 기울어도 벽과 덮개에, 그리고 서로 앞뒤로 안 닿음", min(lw[0], la[0], near) > 0.2, f"바퀴는 {lw[1]:.1f}도까지 기울고 벽·바닥·덮개까지 {lw[0]:.2f} mm, 팔은 {la[1]:.1f}도까지 기울고 받침까지 {la[0]:.2f} mm. 둘이 저마다 여덟 쪽과 앞뒤 자리(바퀴는 앞쪽, 팔은 뒤쪽)로 가장 기운 {nq}짝에서 원판과 팔레트, 핀과 팔 판 사이 {near:.2f} mm(서로 미는 면과 멈추개, 축과 턱은 뺌)")
    sp = d["stops"]
    rows.add("안 빠짐: 모양이 막음(입체를 0.05 mm 씩 움직여 봄)", all(v_[1] > 0.3 and v_[0] < 2.0 for v_ in sp.values()), "처음 닿는 거리와 0.4 mm 더 갔을 때 막힌 부피: " + ", ".join(f"{k} {p:.2f} mm·{w:.1f} 세제곱 mm" for k, (p, w) in sp.items()))
    wr = d["wrong"]
    rows.add("틀린 방향으로는 못 끼움(1 세제곱 mm 넘게 막힘)", min(wr.values()) > 1.0, ", ".join(f"{k} {v_:.0f}" for k, v_ in wr.items()) + " 세제곱 mm")
    fd, fw = d["fing"]
    rows.add("손잡이: 도는 반지름 18 mm 이상, 앞 끝 60 mm 이내, 덮개 앞으로 28 mm 넘게, 쥔 손가락이 다른 것(덮개도)과 13.2 mm 이상", LB >= 18 and fd >= 13.2 and ZK <= 60 and ZK - ZC1 > 28, f"팔 축에서 {LB:g} mm, 지름 {2 * BR:g}, 앞 끝 {ZK:g}, 덮개 앞면 {ZC1:g} 보다 {ZK - ZC1:.1f} mm 앞. 손가락(지름 16, 끝 15 mm)에서 가장 가까운 것 {fw} {fd:.1f} mm")
    X.seen_row(rows, J["seen()"])
    od = J["order()"]
    w = max(v_ for _, v_ in od)
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", w <= X.TOL_V, f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {w:.4f} 세제곱 mm")
    side = shift(swept(), A).distance(OUTLINE.difference(room()))
    rows.add("스치는 짝의 옆 틈: 두 부품이 둘레로 0.3 씩 크게 뽑혀도 남음(0.6 넘음)", min(CL, HC - RS + 0.08) > 0.6 and XI - RW > 1.0 and side > 1.0, f"통 구멍과 기둥 반지름 틈 {CL:g}, 손잡이 축과 덮개 구멍 {HC - RS + 0.08:.2f}, 바퀴와 벽 {XI - RW:.1f} mm, 흔들리는 팔과 벽 {side:.1f} mm. 앞뒤 틈: 바퀴 {0.4:g}·{ZC0 - ZA1:.1f}, 팔 {ZC0 - ZA1:.1f}·{ZR0 - ZC1:.1f} mm")
    X.print_rows(rows, PARTS)
    vw = {p["label"].split("(")[0]: upright(p["make"]()) for p in PARTS}
    rows.add("앞뒤로 선 단면에서도 살 두께 2 mm 이상(구멍과 구멍·바깥 사이)", min(vw.values()) >= 2.0, "옆에서와 위에서 0.5 mm 마다 자른 단면마다 가장 얇은 살을 재고, 1 mm 넘게 이어진 데만 셈(실 구멍이 둥근 면으로 나오는 모서리는 뺌): " + ", ".join(f"{k} " + (f"{v:.2f}" if v < 99 else "막힌 구멍 없음") for k, v in vw.items()))
    sl = s["slivers"]
    rows.add("폭 0.8 mm 가 안 되는 살 조각 없음(0.5 mm 높이마다, 1 제곱 mm 넘는 것)", max(v_[0] for v_ in sl.values()) < 1.0, "가장 큰 가는 조각의 넓이(뾰족한 모서리 끝): " + ", ".join(f"{k} {v_[0]:.2f}" for k, v_ in sl.items()) + " 제곱 mm")
    rows.add("꼬치 길이 5 mm 단위·15 이상, 앞 끝이 뒤판 앞 60 mm 이내, 받침과 덮개를 모두 꿰뚫음", all(v_["len"] % 5 == 0 and v_["len"] >= 15 for v_ in SKEWERS) and SK_B - K.BOARD_T >= ZC0 + 5 and SK_W >= ZC0 + 5 and PIN_X + SK_PIN < HUB and RINGS == {2: 0, 4: 0},
             f"{CUT_TXT}. 받침 꼬치는 덮개 속으로 {SK_B - K.BOARD_T - ZC0:.1f} mm, 바퀴 축 꼬치는 {SK_W - ZC0:.1f} mm 들어감. 팔 꼬치는 팔의 허브 속에 다 들어감. 꼭 맞는 구멍이 꼬치를 붙듦. 멈춤 고리는 쓰지 않음")
    cut = sorted((int(p), int(c_)) for p, c_ in re.findall(r"(\d+) mm (\d+)개", T[0]))
    used = sorted((int(p), int(c_)) for t_ in T[1:] for p, c_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_))
    tally = sorted((L_, sum(c_ for p, c_ in used if p == L_)) for L_ in {p for p, _ in used})
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [c_["use"] for c_ in SKEWERS] + [v_ for u in BUY for v_ in u]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위", "@") if any(c_ in t_ for t_ in texts)]
    holes = [h for t_ in T[1:] for h in re.findall(r"\b[A-U]\d+\b", t_)]
    want = sorted((c_["len"], c_["count"]) for c_ in SKEWERS)
    ok = not bad and all(c_["count"] == len(c_["at"]) for c_ in SKEWERS) and cut == tally == want and 5 <= len(T) <= 9 and holes == list(H_B)
    rows.add("학생 글: 기호·어려운 말 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {tally} {holes}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
SKC, THR = ("#c8a165", "#6b4f2a"), "#be123c"
PAL = {"받침": ("#fde3c4", "#b45309"), "덮개": ("#e2e8f0", "#475569"), "바퀴": ("#fb923c", "#9a3412"), "팔": ("#93c5fd", "#1e40af"), "손잡이": ("#86efac", "#15803d"), "추 통": ("#fde047", "#854d0e")}
REW_END = (-34.0, 196.0)                              # 되감는 실의 끝(위로 뺀 채)


def flat(m):
    return K.D.man_plan(m).buffer(0.02).buffer(-0.02).simplify(0.03)


def cord_pts(i, r=0.0):
    """앞에서 본 두 실의 길: (추의 실, 추 통의 고리, 되감는 실)"""
    p, q, a = thread_line()
    turn = float(path0()["phi"][i]) - float(path0()["phi"][0])
    c, y = (LUG_X + LUG_R, LUG_Y - LUG_R), cup_y(i) + CUP_H
    a2 = thread_line("되감기")[2]
    one = [*[pol(RDR + r, t, W) for t in np.arange(a - TURN0[0] + turn, a, 6.0)], pol(RDR + r, a, W), pol(LUG_R + r, a, c), *[pol(LUG_R + r, t, c) for t in range(int(a) + 8, 181, 8)], (LUG_X - r, y + LOOP)]
    ring = [(LUG_X, y + LOOP), (LUG_X - CUP_RO - r, y - 4.0), (LUG_X, y + LOOP), (LUG_X + CUP_RO + r, y - 4.0)]
    two = [*[pol(RDR + r, t, W) for t in np.arange(a2 + TURN0[1] + turn, a2, -6.0)], pol(RDR + r, a2, W), REW, REW_END]
    return one, ring, two


def threads(i):
    return [LineString(g).buffer(0.45) for g in cord_pts(i)]


def handle():
    return sk(0, 0, 0, SK_H).rotate((0, 90, 0)).translate((REW_END[0] - SK_H / 2, REW_END[1], ZS2))


@lru_cache(None)
def front(i):
    """앞에서 본 윤곽들(뒤에 있는 것부터)"""
    d = {**statics(), **movers(i), "되감기 꼬치": handle()}
    ks = ["받침", "추 통", "바퀴 축 꼬치", "바퀴", "팔", "팔 꼬치", *(f"꼬치 {h}" for h in H_B), "되감기 꼬치", "덮개", "손잡이"]
    return {k: (flat(d[k]), PAL.get(k, SKC)) for k in ks}


def swing_graph(f, x0, y0, w, h, psi, phi):
    """왕복 두 번 동안의 팔 각(위)과 바퀴 각(아래). n288 의 것과 같은 꼴"""
    gap, ch = 24, (h - 24) / 2
    for top, v, lo, hi, marks, col in ((y0, np.asarray(psi), -15.0, 15.0, ((-12, "아래 12도"), (0, "0도"), (12, "위 12도")), "#1e40af"), (y0 + ch + gap, np.asarray(phi) - phi[0], -5.0, 95.0, ((0, "0도"), (45, "45도"), (90, "90도")), "#b45309")):
        y = lambda t: top + ch * (1 - (t - lo) / (hi - lo))                   # noqa: E731,B023
        f.raw(f'<rect x="{x0}" y="{top:.1f}" width="{w}" height="{ch:.1f}" fill="#ffffff"/>')
        for i in range(5):
            f.raw(f'<line x1="{x0 + i * w / 4:.1f}" y1="{top:.1f}" x2="{x0 + i * w / 4:.1f}" y2="{top + ch:.1f}" stroke="#cbd5e1"/>')
        for t, tx in marks:
            f.raw(f'<line x1="{x0}" y1="{y(t):.1f}" x2="{x0 + w}" y2="{y(t):.1f}" stroke="#cbd5e1"/>')
            f.text(x0 - 6, y(t) + 4, tx, "s", "end", px=True)
        f.raw('<polyline points="' + " ".join(f"{x0 + i * w / (len(v) - 1):.1f},{y(float(t)):.1f}" for i, t in enumerate(v)) + f'" fill="none" stroke="{col}" stroke-width="2.5"/>')


def board(f):
    f.path(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.2)
    for c in K.COLS:
        for j in range(1, K.ROWS + 1):
            f.path(Point(*K.hole(f"{c}{j}")).buffer(K.FIT_D / 2, 12), "#fff8ec", "#b08d5c", 0.7)
        f.text(K.hole(f"{c}1")[0], K.BOARD_Y[0] - 4.0, c, "n")
    for j in range(1, K.ROWS + 1):
        f.text(K.BOARD_X[0] - 3.0, K.hole(f"A{j}")[1] - 1.2, str(j), "n", anchor="end")


def pin_circles(i):
    return [circ(RP, pol(RPC, float(path0()["phi"][i]) + PIT * k, W), 48) for k in range(NP)]


def mark(i):
    """핀 하나를 가리키는 돋은 줄"""
    a = float(path0()["phi"][i]) + PIT * MARK
    return LineString([pol(RPC - 24.0, a, W), pol(RPC - 14.0, a, W)]).buffer(1.5)


def draw_assembly():
    f = K.Fig(1400, 900)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "손잡이(초록)를 위아래로 흔들면 팔 A(파랑)의 판 B와 판 C가 바퀴(주황)의 핀을 하나씩 놓아 줘요", "s", "start", px=True)
    f.at(440, 815, 3.45)
    board(f)
    i0 = 45
    for k, (g, c) in front(i0).items():
        f.path(g, *c, 0.9, 0.35 if k == "덮개" else 0.95)
        if k == "바퀴":
            for g_ in pin_circles(i0):
                f.path(g_, "#c2410c", "#7c2d12", 0.8)
            f.path(mark(i0), "#c2410c", "#7c2d12", 0.8)
        if k == "팔":
            for t in threads(i0):
                f.path(t, THR, THR, 0.5)
    f.label(A[0] + 18.0, A[1] - 4.0, 122, 176, "손잡이", "start")
    f.label(48.0, 118.0, 122, 128, "팔 A", "start")
    f.label(55.0, 60.0, 122, 60, "핀 바퀴", "start")
    f.label(60.0, 14.0, 122, 24, "살창 덮개", "start")
    f.label(REW_END[0], 192.0, -78, 190, "되감는 실", "middle")
    f.label(LUG_X - 8.0, cup_y(i0) + 10.0, -100, 44, "추 통", "middle")
    f.text(960, 90, "덮개와 손잡이를 떼고 크게 본 모습", "t", "start", px=True)
    q = path0()
    for i, x, cap in ((lands_at(1), 1060, "B가 바깥에서 막은 때"), (lands_at(0), 1280, "C가 안쪽에서 막은 때")):
        s_ = 2.4
        f.at(x - 38 * s_, 110 + 185 * s_, s_)
        win = box(-3, 76, 79, 186)
        psi, phi = float(q["psi"][i]), float(q["phi"][i])
        f.path(flat(wheel_asm(phi)).intersection(win), *PAL["바퀴"], 1.0, 0.95)
        for g_ in pin_circles(i):
            if g_.intersects(win):
                f.path(g_.intersection(win), "#c2410c", "#7c2d12", 1.0)
        f.path(shift(rot(arm_plan(), psi), A).intersection(win), *PAL["팔"], 1.0, 0.45)
        for w, dx, dy in (("B", 14.0, 2.0), ("C", -15.0, -5.0)):
            g_ = shift(rot(pallet(w), psi), A)
            f.path(g_, "#1d4ed8", "#1e3a8a", 1.0, 0.9)
            f.text(g_.centroid.x + dx, g_.centroid.y + dy, w, "t", "middle")
        f.text(x, 388, cap, "s", "middle", px=True)
    f.text(960, 420, "위는 팔의 각, 아래는 바퀴가 돈 각이에요", "t", "start", px=True)
    swing_graph(f, 1045, 440, 325, 330, np.concatenate([q["psi"], q["psi"][1:]]), np.concatenate([q["phi"], q["phi"][1:] + PIT]))
    f.text(1205, 792, "왕복 두 번", "s", "middle", px=True)
    K.notes(f, 826, ["● 팔이 한 번 오갈 때 바퀴는 핀 하나(45도)만큼 가요.", "● 갈색 선이 뛰는 데가 핀이 놓여나는 때예요."], x=960)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def lands_at(k):
    """k 째로 핀이 떨어져 닿은 바로 뒤의 걸음"""
    n = (len(path0()["psi"]) - 1) // 2
    return k * n + int(np.diff(path0()["phi"])[k * n:(k + 1) * n].argmax()) + 2


def draw_parts():
    g = K.Fig(1400, 900)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)

    def show(m, cx, cy, s, title, lines=()):
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 14, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(b[2] + 3.3, b[5] - 0.2, 6.0):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate([f"세로 {2 * hh:.0f}, 높이 {b[5]:.0f}", *lines]):
            g.text(cx, cy + hh * s + 46 + 15 * i, tx, "s", "middle", px=True)
    at = {"base": (235, 290, 2.3), "cover": (640, 290, 2.3), "wheel": (1120, 230, 2.4), "arm": (900, 610, 2.3), "grip": (1130, 610, 2.4), "cup": (1310, 610, 2.4)}
    more = {"base": ["굵은 기둥에 팔 A를 끼워요"], "cover": ["살 사이 6 mm쯤이라 손가락이 안 들어가요"], "wheel": [f"핀 {NP}개, 핀 지름 {2 * RP:g}, 감개 홈 지름 {2 * RDR:g}"], "arm": ["판 B와 판 C가 위로 솟아요"], "grip": [f"축 지름 {2 * RS:g}"], "cup": [f"100원 동전 {COINS}개", "가 들어가요"]}
    for p in PARTS:
        k = p["file"][4:-4]
        show(p["make"](), *at[k], p["label"].split("(")[0], more[k])
    K.notes(g, 800, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.", "준비물: " + ", ".join(f"{a.split('(')[0]} {b}" for a, b in BUY) + ".",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def tall_sheet(more):
    """K.step_sheet 를 그대로 쓰되 칸의 위쪽을 more mm 늘려 뒤판보다 높은 받침이 안 잘리게 함"""
    src, at = inspect.getsource(K.step_sheet), "bx0, by0, bx1, by1 = R(box(xa, ya, xb, yb)).bounds\n"
    assert src.count(at) == 1
    space = dict(vars(K))
    col = "        for i in range(i0, i1 + 1):\n            f.text(*RP("
    assert src.count(col) == 1
    src = src.replace(col, col.replace("            f.text", f"            if st.get('old') and abs(X0 + PITCH * i) < {XO + 3:g}:\n                continue\n            f.text"))      # 받침에 반쯤 가려지는 줄 이름은 안 씀
    exec(src.replace(at, at + f"    by1 += {more!r}\n"), space)
    return space["step_sheet"]


def draw_steps():
    q, T, th = front(0), GUIDE["steps"], threads(0)
    only = lambda *ks: [q[k][0] for k in ks]                                  # noqa: E731
    base, whl, cov, arm, cup = only("받침"), only("바퀴", "바퀴 축 꼬치") + pin_circles(0) + [mark(0)], only("덮개"), only("팔", "팔 꼬치", "손잡이"), only("추 통", "되감기 꼬치")
    one, ring, two = th
    all_ = base + whl + only("팔") + cov + only("손잡이")
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=only("바퀴") + pin_circles(0) + [mark(0), one, two]),
        dict(cap=T[2], new=whl, old=base),
        dict(cap=T[3], new=[one, two], old=base + whl, arrows=[(-20, 116, -45, 129), (-27, 140, -30, 160)]),
        dict(cap=T[4], new=cov + arm),
        dict(cap=T[5], new=cov + arm, old=base + whl, sk=H1, stack=[("뒤판", K.BOARD_T, "board"), ("받침", ZB, "new"), ("받침의 벽", ZC0 - ZB, "new"), ("덮개", ZC1 - ZC0, "new")], stack_title="받침 꼬치 옆모습"),
        dict(cap=T[6], old=all_, sk=H2, sk_old=H1),
        dict(cap=T[7], new=cup + [ring], old=all_ + [one, two], sk_old=list(H_B)),
        dict(cap=T[8], old=all_ + cup + th, sk_old=list(H_B), arrows=[(84, 160, 84, 174), (84, 154, 84, 140), (LUG_X, 78, LUG_X, 56)]),
    ]
    return tall_sheet(REW_END[1] - K.hole("A15")[1] - 7 + 6)(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=460,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 받침의 위 끝은 뒤판보다 높아요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def cord(pts, z, r=0.6):
    """점들을 잇는 실"""
    ball = [mf.Manifold.sphere(r, 10).translate((float(x), float(y), z)) for x, y in pts]
    return mf.Manifold.batch_boolean([mf.Manifold.batch_hull([a, b]) for a, b in zip(ball, ball[1:])], mf.OpType.Add)


def coins():
    return K.prism(circ(12.0), CUP_F, CUP_F + 1.8 * COINS).rotate((-90, 0, 0)).translate((LUG_X, cup_y(0), ZS))


def steps3d():
    T, mv, st = GUIDE["steps"], movers(0), statics()
    pr = lambda f_, m: dict(kind="print", file=f"{NO}-{f_}.stl", solid=m)     # noqa: E731
    s_ = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)          # noqa: E731
    one, ring, two = cord_pts(0, 0.7)
    return dict(turn=0, view=dict(az=-24, el=16), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("wheel", mv["바퀴"]), dict(kind="buy", label=f"면실 {L_DRIVE} cm(추의 실)", solid=cord(one, ZS)), dict(kind="buy", label=f"면실 {L_REW} cm(되감는 실)", solid=cord(two, ZS2))]),
        dict(text=T[2], add=[pr("base", st["받침"]), s_(SK_W, "받침 가운데", st["바퀴 축 꼬치"])]),
        dict(text=T[3], add=[]),
        dict(text=T[4], add=[pr("grip", mv["손잡이"]), pr("cover", st["덮개"]), pr("arm", mv["팔"]), s_(SK_PIN, "팔 A의 옆 구멍", mv["팔 꼬치"])]),
        dict(text=T[5], add=[s_(SK_B, h, st[f"꼬치 {h}"]) for h in H1]),
        dict(text=T[6], add=[s_(SK_B, h, st[f"꼬치 {h}"]) for h in H2]),
        dict(text=T[7], add=[pr("cup", mv["추 통"]), dict(kind="buy", label=f"100원 동전 {COINS}개", solid=coins()), dict(kind="buy", label="추 통에 묶은 실", solid=cord(ring, ZS)), s_(SK_H, "되감는 실 끝", handle())]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
