# 273 마름모 링크 — 출력 부품 다섯 가지(열세 개)와 대나무 꼬치만으로 만들기.
# 원본: src/mm507/models/m273.ts, 치수와 움직임 kit/k273.ts(K273·state273), 설계표 docs/mm507-sheets/273.md.
# 원문: When the rods, A and B, are brought together, the rods, C and D, are thrust further apart, and vice versa.
# 원본과 같은 것(1 단위 = 64.29 mm): 한 변 0.70(45 mm), 가로 막대를 가장 모은 자리(반폭 0.32), 네 막대가 저마다 안내 속을 곧게 미끄러짐, 마주 보는 변이 같은 층.
# 원본과 다르게 한 것(까닭은 GUIDE.simplify): 뒤판을 눕힘, 부시 대신 받침판에 판 긴 안내 홈, 핀이 막대와 한 몸, 핀 위의 덮개, 가운데 멈춤 섬(가로 반폭 0.56 까지), 손잡이, 눈금.
# 좌표(mm): 원점 = 마름모의 가운데(뒤판의 K8), x 오른쪽, y 위쪽(눕힌 뒤판의 먼 쪽), z 앞(뒤판 앞면 = 0). 막대 로컬: 원점 = 핀, 바깥쪽이 -x.
import itertools
import math
import re
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

if __name__ == "__main__":                            # 검사에서 셈을 나눠 돌릴 때(run_jobs)
    import os
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402
import checks_fe as FE  # noqa: E402
import stroke_font as SF  # noqa: E402

FE_SOFT = FE.SOFT

NO = 273
NAME = "마름모 링크"
MODEL = "m273"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k273.ts) ═════════════════
L = 45.0                                              # 마름모 한 변(원본 0.70)
SC = L / 0.70                                         # 1 단위 = 64.29 mm
A0, A1 = 0.32 * SC, 0.56 * SC                         # 가로 막대의 핀에서 가운데까지: 가장 모였을 때, 가장 벌렸을 때(원본은 0.60 까지: 더 벌리면 마름모가 납작해져 잠기므로 멈춤 섬으로 막음)
O = K.hole("K8")                                      # 마름모의 가운데
U = L / 10                                            # 눈금 한 칸: 한 변이 꼭 열 칸


def up(a, ln=L):
    """가로 반폭 a → 세로 반높이"""
    return math.sqrt(ln * ln - a * a)


C0, C1 = up(A1), up(A0)                               # 세로 반높이: 가장 모였을 때, 가장 벌어졌을 때

# ═════════════════ 치수 ═════════════════
GC = 0.62                                             # 막대와 안내 홈의 옆 틈(한쪽)
CLR = 0.15                                            # 기둥 핀과 구멍의 틈(한쪽, n246 과 같음)
TIP = 8.5                                             # 핀에서 막대의 안쪽 끝까지
WB = {"A": 15.5, "C": 18.0}                           # 막대 밑의 반폭(위는 SL 만큼 좁음): 가로 막대가 세로 홈에 안 들어가게 다르게
SL = 2.0
RP, W2 = 5.0, 11.0                                    # 기둥 핀, 변의 반폭(두 끝도 같은 반지름으로 둥긂)
RO, BORE = 1.5, 1.6                                   # 핀 뿌리의 둥글림, 핀의 속 구멍(벽 4겹이 속까지 차게)
R_VOID, VOIDS = 0.6, ((4.3, 8, 0.2), (7.6, 14, 1.2), (10.85, 20, 1.2))      # 핀의 뿌리 둘레에 밑에서 낸 가는 구멍(반지름, (핀 축에서, 수, 막대 앞면에서 구멍 꼭대기까지)): 구멍마다 벽이 둘려 속까지 꽉 참. 핀 바로 밑의 고리는 핀의 벽에 닿게 높이 올림
R_G, W_G = 9.0, 8.0                                   # 가로 막대 끝의 잘록한 손잡이: 옆에서 파낸 반지름, 가장 잘록한 데의 반폭
HA, HC, ARM = 124.0, 112.0, 28.0                      # 받침판 팔의 길이(가로, 세로)와 반폭
MARK = 55.0                                           # 핀에서 막대에 새긴 줄까지(덮개를 무는 받침의 옆과 앞에도 이어 새김)
SK_AN, SK_CR, SK_BACK = 15, 15, -6.0            # 받침 꼬치, 덮개를 막는 꼬치의 길이. 받침 꼬치의 뒤 끝(뒤판 뒷면과 나란히)
# 앞뒤(z)
ZF, ZT = 2.6, 10.0                                    # 안내 홈의 바닥, 받침판의 앞면
ZR0, ZR1 = 2.8, 10.5                                  # 막대(앞면이 받침판보다 0.5 앞이라 변이 받침판에 안 닿음)
ZS0 = 6.0                                             # 막대 옆 비탈이 시작하는 높이
Z1, T1 = 10.6, 3.5                                    # 첫 층의 변: 뒷면, 두께
Z2 = Z1 + T1 + 0.2                                    # 둘째 층
ZPIN = Z2 + T1                                        # 핀의 앞 끝(둘째 변의 앞면과 같은 높이)
ZC, TC = ZPIN + 0.3, 10.0                              # 덮개 판의 뒷면, 두께
ZTOP = ZC + TC
# 덮개와 그것을 무는 받침(막대에 한 몸, 핀 바깥쪽): 덮개의 꼬리를 받침의 홈에 바깥에서 밀어 넣고, 그 뒤에 꼬치를 세워 막음. 안쪽으로는 받침 끝의 턱이 막음
XB0, XB1, XT, XS = -14.3, -84.0, -76.0, -79.2         # 받침의 안쪽 끝, 바깥 끝, 덮개의 바깥 끝, 세운 꼬치(핀에서). 덮개의 꼬리가 길어야 변을 앞으로 당길 때 받침의 벽이 적게 받음
XF, RF = -15.0, 3.5                                   # 덮개 꼬리의 안쪽 끝, 꼬리와 판 사이의 둥글림
XN, WN = -40.0, 8.5                                   # 덮개 판이 좁아지는 자리와 그 뒤의 반폭: 받침에 새긴 줄이 보이게
WBK, WT, STL, ZTL = 13.4, 5.3, 2.2, 12.5              # 받침의 반폭, 꼬리 밑의 반폭, 비탈의 폭, 비탈이 시작하는 높이
GT, RG = 0.3, 2.0                                     # 꼬리와 받침 홈의 틈(한쪽), 홈 바닥 구석의 둥글림
ROWS = ((0.0, 8.7), (4.6, 8.7), (-4.6, 8.7), (9.5, 15.5), (-9.5, 15.5))      # 받침 밑과 벽 속에 밑에서 낸 가는 구멍의 줄(가운데에서, 꼭대기 높이): 구멍마다 벽이 둘려 속까지 꽉 참
XK, ZK = -12.4, 13.0                                  # 덮개가 핀 쪽으로 더 못 들어가게 받침의 안쪽 끝에서 홈을 막는 턱(안쪽 면, 앞면 높이)
WG, ZG, XG, GG = 2.0, 12.2, -30.0, 0.2                 # 홈 가운데의 낮은 혀(반폭, 앞면, 바깥 끝)와 꼬리 밑 틈(한쪽): 덮개를 옆으로 밀 때 벽 대신 버팀. 꼬리와 벽의 틈 GT 보다 좁아 먼저 닿음
PIT = 3.4                                             # 그 구멍의 사이
CAP_Y, CAP_N = (0.0, 4.3, -4.3, 8.2, -8.2), 5         # 덮개의 밑면에서 낸 가는 구멍의 줄과 한 줄의 수(꼬리의 안쪽 끝 둘레)
Z_SK = 4.4                                            # 세운 꼬치의 밑 끝(막대 속 막힌 구멍의 바닥): 막대가 6.1 mm 물어 뒤판 구멍(6 mm)만큼 붙듦
R_WIN = 3.5                                           # 덮개에서 핀이 들여다보이는 구멍
KX = 125.7                                            # 핀에서 손잡이의 가장 잘록한 데까지: 가장 밀어 넣어도 쥔 손가락이 받침판에서 13.2 mm 넘게
LEN = {"A": 139.5, "C": 90.0}                         # 핀에서 막대의 바깥 끝까지
H_B = ("A5", "A11", "C5", "C11", "E5", "E11", "H1", "H15", "N1", "N15", "Q5", "Q11", "S5", "S11", "U5", "U11")
SKR = K.SKEWER_D / 2
TURN = {"A": 0.0, "B": 180.0, "C": -90.0, "D": 90.0}  # 막대 로컬(바깥 = -x)을 돌린 각
KIND = {"A": "A", "B": "A", "C": "C", "D": "C"}
LINKS = {"AC": ("A", "C", 1), "BD": ("B", "D", 1), "CB": ("C", "B", 2), "DA": ("D", "A", 2)}      # 변: 첫 핀, 둘째 핀, 층(원본과 같음)
NM = {"A": "왼쪽 막대", "B": "오른쪽 막대", "C": "위쪽 막대", "D": "아래쪽 막대", "AC": "왼쪽 위 변", "CB": "오른쪽 위 변", "BD": "오른쪽 아래 변", "DA": "왼쪽 아래 변"}


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=48):
    return Point(*c).buffer(r, n)


def rot(g, a):
    return affinity.rotate(g, a, origin=(0, 0))


def put(g, q):
    return affinity.translate(rot(g, q[0]), *q[1])


def place(m, q):
    return m.rotate((0.0, 0.0, float(q[0]))).translate((float(q[1][0]), float(q[1][1]), 0.0))


def turned(pts, n=96):
    """옆모습(반지름, 높이)을 z 축 둘레로 돌린 입체"""
    return mf.CrossSection([[tuple(map(float, q)) for q in pts]]).revolve(n)


def along(sec, x0, x1):
    """(y, z) 단면을 x0 에서 x1 까지 늘인 입체"""
    return K.prism(sec, 0.0, x1 - x0).transform([[0.0, 0.0, 1.0, x0], [1.0, 0.0, 0.0, 0.0], [0.0, 1.0, 0.0, 0.0]])


def flat(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def tidy(m):
    """아주 가까운 점을 합침(STL 에서 안 새는 첫 값)"""
    q = m
    for tol in (0.003, 0.005, 0.002, 0.008, 0.01, 0.015, 0.02):
        q = m.as_original().simplify(tol)
        if X.watertight(flat(q)):
            break
    return q


# ═════════════════ 움직임(원본 state273 과 같은 식) ═════════════════
def pins(a, ln=L):
    c = up(a, ln)
    return {"A": (-a, 0.0), "B": (a, 0.0), "C": (0.0, c), "D": (0.0, -c)}


def pose(a, ln=L):
    """가로 반폭 a 에서 부품마다 (돌린 각 도, 자리). ln: 핀 틈 때문에 실제로 버티는 변의 길이"""
    P = pins(a, ln)
    out = {k: (TURN[k], P[k]) for k in "ABCD"}
    for k, (p, q, _) in LINKS.items():
        d = np.subtract(P[q], P[p])
        f = (1 - L / ln) / 2                          # 틈은 두 핀에 반씩
        out[k] = (math.atan2(d[1], d[0]) / DEG, tuple(np.add(P[p], f * d)))
    return out


# ═════════════════ 윤곽 ═════════════════
def section(k, g=0.0):
    """막대의 단면(y, z). g: 안내 홈이면 옆 틈"""
    w = WB[k] + g
    if g:
        return Polygon([(-w, ZF), (w, ZF), (w, ZS0), (w - SL, ZS0 + SL), (w - SL, ZT + 1), (SL - w, ZT + 1), (SL - w, ZS0 + SL), (-w, ZS0)])
    return Polygon([(-w, ZR0), (w, ZR0), (w, ZS0), (w - SL, ZS0 + SL), (w - SL, ZR1), (SL - w, ZR1), (SL - w, ZS0 + SL), (-w, ZS0)])


def rod_plan(k, low=False):
    """막대(로컬): 위에서 보이는 좁은 앞면, low 면 넓은 밑"""
    w = WB[k] - (0.0 if low else SL)
    return box(-LEN[k], -w, TIP, w).difference(waist()) if k == "A" else box(-LEN[k], -w, TIP, w)


def waist():
    """손잡이의 잘록한 데를 만드는 두 둥근 홈"""
    return unary_union([circ(R_G, (-KX, s * (W_G + R_G))) for s in (1, -1)])


@lru_cache(None)
def link_plan():
    """마름모의 변(첫 핀이 원점, 둘째 핀이 +x)"""
    g = unary_union([box(0, -W2, L, W2), circ(W2), circ(W2, (L, 0))])
    return g.difference(circ(RP + CLR)).difference(circ(RP + CLR, (L, 0)))


@lru_cache(None)
def base_plan():
    g = unary_union([box(-HA, -ARM, HA, ARM), box(-ARM - 4, -HC, ARM + 4, HC), rot(box(-58.0, -58.0, 58.0, 58.0), 45.0).intersection(box(-60, -60, 60, 60))])
    g = unary_union([g, *(circ(7.5, np.subtract(K.hole(h), O)) for h in H_B)])
    return g.buffer(6.0).buffer(-6.0).buffer(-4.0).buffer(4.0)


def groove_plan(low=False):
    """받침판의 안내 홈 넷: 앞에서 보이는 좁은 틈, low 면 넓은 밑"""
    out = []
    for k in "ABCD":
        w, s = WB[KIND[k]] + GC - (0.0 if low else SL), (A0 if KIND[k] == "A" else C0) - TIP
        out.append(rot(box(-HA - 5, -w, -s, w), TURN[k]))
    return unary_union(out)


# ═════════════════ 입체(조립 좌표: 원점 = 마름모의 가운데) ═════════════════
def scale_marks():
    """눈금과 숫자(앞에서 본 평면). 막대에 새긴 줄이 가리키는 값 = 핀에서 가운데까지의 거리(칸)"""
    g = []
    for k in "ABCD":
        lo, hi = (A0, A1) if KIND[k] == "A" else (C0, C1)
        e = WB[KIND[k]] + GC - SL + 1.4
        sd = {"A": -1.0, "B": 1.0, "C": 1.0, "D": -1.0}[k]      # 숫자를 막대의 위쪽(가로)·오른쪽(세로)에
        for h in range(math.floor(2 * lo / U), math.ceil(2 * hi / U) + 1):
            x = -(h / 2 * U + MARK)
            g.append(rot(box(x - 0.35, min(sd * e, sd * (e + (3.4 if h % 2 == 0 else 1.9))), x + 0.35, max(sd * e, sd * (e + (3.4 if h % 2 == 0 else 1.9)))), TURN[k]))
            if h % 2 == 0:
                c = rot(Point(x, sd * (e + 6.6 + (3.7 if KIND[k] == "C" and h % 4 == 2 else 0.0))), TURN[k])      # 세로 눈금의 숫자는 한 칸 걸러 비켜 놓음(숫자 사이의 살이 너무 얇지 않게)
                g.append(SF.text_shape(str(h // 2), 3.6, c.x, c.y - 1.8, anchor="middle"))
    return unary_union(g)


@lru_cache(None)
def base_asm(mark=True):
    m = K.prism(orient(base_plan()), 0.0, ZT)
    for k in "ABCD":
        s = (A0 if KIND[k] == "A" else C0) - TIP
        m = m - along(section(KIND[k], GC), -HA - 5, -s).rotate((0.0, 0.0, TURN[k]))
    for h in H_B:
        x, y = np.subtract(K.hole(h), O)
        m = m - X.cyl(K.FIT_D / 2, -1.0, 40.0, x, y, 48)
    return tidy(m - K.prism(scale_marks(), ZT - 0.6, ZT + 1)) if mark else m


def post_prof():
    """핀의 옆모습 [(반지름, 높이)]: 막대의 앞면에서 둥글게 올라와 끝까지"""
    return [(RP + RO - RO * math.sin(q), ZR1 + RO - RO * math.cos(q)) for q in np.linspace(0.0, math.pi / 2, 10)] + [(RP, ZPIN - 0.6), (RP - 0.6, ZPIN)]


def tail_section(g=0.0):
    """덮개 꼬리의 단면(y, z). g: 받침의 홈이면 틈. 홈 바닥의 두 구석은 둥글고, 꼬리는 그만큼 모서리를 깎음"""
    w, z0, z1 = WT + g, ZR1 + (0.0 if g else 0.3), ZC + (3.0 if g else 0.5)
    k = ZTL + STL + (g if g else 0.0)
    foot = [(w - RG + RG * math.sin(q), z0 + RG - RG * math.cos(q)) for q in np.linspace(0.0, math.pi / 2, 7)] if g else [(w - 1.0, z0), (w, z0 + 1.0)]
    half = [*foot, (w, k - STL), (w - STL, k), (w - STL, z1)]
    return Polygon([*half, *((-y, z) for y, z in half[::-1])])


ZB1 = ZPIN - 2.2                                      # 핀 속 구멍의 꼭대기


def rod_local(k):
    m = along(section(k), -LEN[k], TIP)
    m = m + turned([(0.0, ZR1 - 0.5), (RP + RO, ZR1 - 0.5)] + post_prof() + [(0.0, ZPIN)])
    if k == "A":
        m = m - K.prism(waist(), 0.0, 20.0)
    m = m - turned([(0.0, ZR0 - 1), (BORE, ZR0 - 1), (BORE, ZB1 - BORE), (0.0, ZB1)])
    for q, n, low in VOIDS:
        for i in range(n):
            px, py = q * math.cos(2 * math.pi * i / n), q * math.sin(2 * math.pi * i / n)
            if px < TIP - 2.6:
                m = m - turned([(0.0, ZR0 - 1), (R_VOID, ZR0 - 1), (R_VOID, ZR1 - low - R_VOID), (0.0, ZR1 - low)], 24).translate((px, py, 0.0))
    # 덮개를 무는 받침
    b = along(box(-WBK, ZR1 - 0.5, WBK, ZC - 0.2), XB1, XB0)
    b = b - along(tail_section(GT), XB1 - 1.0, XB0 + 1.0) - along(box(STL - WT - GT, ZC - 1.0, WT + GT - STL, 40.0), XB1 - 1.0, XB0 + 1.0)
    b = b + along(box(-WT - GT - 1.0, ZR1 - 0.5, WT + GT + 1.0, ZK), XF + 0.4, XK) + along(box(-WG, ZR1 - 0.5, WG, ZG), XG, XF + 0.5)
    m = m + b - X.cyl(K.FIT_D / 2, Z_SK, 40.0, XS, 0.0, 48)
    for y, top in ROWS:
        for i in range(int((XB0 - 2.9 - XT - 3.0) / PIT) + 1):
            m = m - turned([(0.0, ZR0 - 1), (R_VOID, ZR0 - 1), (R_VOID, top - R_VOID), (0.0, top)], 24).translate((XB0 - 2.9 - i * PIT, y, 0.0))
    q = box(-MARK - 0.4, -20, -MARK + 0.4, 20)
    return tidy(m - K.prism(q.difference(box(XB1, 0.6 - WBK, XB0, WBK - 0.6)), ZR1 - 0.6, ZTOP) - K.prism(q, ZC - 0.8, ZTOP))


def cap_plan():
    """덮개 판의 윤곽(막대 로컬)"""
    return unary_union([box(XT, -WN, 0.0, WN), box(XN, -W2, 0.0, W2), circ(W2)]).buffer(-3.0).buffer(6.0).buffer(-3.0)


@lru_cache(None)
def cap_local():
    """덮개: 변이 앞으로 못 빠지게 핀 위를 덮는 판과, 받침의 홈에 밀려 들어가는 꼬리"""
    r = [(XF + RF - RF * math.sin(q), ZC - RF + RF * math.cos(q)) for q in np.linspace(0.0, math.pi / 2, 10)]      # 꼬리의 안쪽 끝과 판 사이를 둥글게
    m = K.prism(cap_plan(), ZC, ZTOP) + along(tail_section(), XT, XF) - along(box(-WG - GG, 0.0, WG + GG, ZG + 0.3), XG - 0.8, 0.0)
    m = m + K.prism(orient(Polygon([(XF - 1.0, ZC - RF), *r[::-1], (XF + RF, ZC + 0.5), (XF - 1.0, ZC + 0.5)])), STL - WT, WT - STL).rotate((90.0, 0.0, 0.0))
    for y in CAP_Y:
        for i in range(CAP_N):
            m = m - turned([(0.0, ZC - 0.5 if y else ZR1), (R_VOID, ZC - 0.5 if y else ZR1), (R_VOID, ZTOP - 2.0 - R_VOID), (0.0, ZTOP - 2.0)], 24).translate((XF - 2.8 - i * PIT, y, 0.0))
    return tidy(m - turned([(0.0, ZC - 1), (R_WIN, ZC - 1), (R_WIN, ZTOP - 1.0), (R_WIN + 1.01, ZTOP + 0.01), (0.0, ZTOP + 0.01)]))


rod_a = lru_cache(None)(lambda: rod_local("A"))
rod_c = lru_cache(None)(lambda: rod_local("C"))


@lru_cache(None)
def link_local():
    """변(두께 0 에서 T1)"""
    g = Polygon(link_plan().exterior)
    m = K.prism(g, 0.0, T1)
    r, c = RP + CLR, RO + 0.1
    for x in (0.0, L):                                # 뒤쪽 입은 핀 뿌리의 둥글림만큼, 앞쪽 입은 0.3 넓힘
        m = m - turned([(0.0, -0.01), (r + c + 0.01, -0.01), (r, c), (r, T1 - 0.3), (r + 0.31, T1 + 0.01), (0.0, T1 + 0.01)]).translate((x, 0.0, 0.0))
    return tidy(m)


def stop_skewer():
    return X.cyl(SKR, Z_SK, Z_SK + SK_CR, XS, 0.0)


def movers(a, ln=L):
    q, out = pose(a, ln), {}
    for k in "ABCD":
        out[NM[k]] = place(rod_a() if KIND[k] == "A" else rod_c(), q[k])
        out[f"{NM[k]}의 덮개"] = place(cap_local(), q[k])
        out[f"{NM[k]}의 막는 꼬치"] = place(stop_skewer(), q[k])
    for k, (_, _, f) in LINKS.items():
        out[NM[k]] = place(link_local(), q[k]).translate((0.0, 0.0, Z1 if f == 1 else Z2))
    return out


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0] - O[0], K.BOARD_Y[0] - O[1], -K.BOARD_T))
    for h in H_B:
        b = b - X.cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *np.subtract(K.hole(h), O))
    return b


@lru_cache(None)
def statics():
    st = {"받침판": base_asm(), "뒤판": board_solid()}
    st.update({f"받침 꼬치 {h}": X.cyl(SKR, SK_BACK, SK_BACK + SK_AN, *np.subtract(K.hole(h), O)) for h in H_B})
    return st


# ═════════════════ 끼임 ═════════════════
def gap_pin(e):
    """둘레가 e 통통할 때 핀과 구멍의 틈(한쪽): 핀이 굵고 구멍이 좁아짐"""
    return max(CLR - 2 * e, 0.0)


def gap_side(e):
    return max(GC - 2 * e, 0.0)


def pockets():
    """안내 홈 가운데 손가락이 벽에 닿을 수 있는 데: 막대의 안쪽 끝이 지나다니는 데까지(1 mm 더). 그 바깥은 늘 막대가 홈을 채우고 받침판보다 0.5 앞에 있어 벽에 못 닿음"""
    out = []
    for k in "ABCD":
        w, (lo, hi) = WB[KIND[k]] + GC - SL, (A0, A1) if KIND[k] == "A" else (C0, C1)
        out.append(rot(box(-hi + TIP - 1.0, -w, -lo + TIP, w), TURN[k]))
    return unary_union(out)


def filled():
    """위의 말이 온 걸음에서 맞는지: 손가락 자리로 치지 않은 홈에서 막대가 안 덮은 데의 가장 넓은 폭 mm(안내 틈)"""
    g, w = groove_plan().intersection(base_plan()).difference(pockets()), 0.0
    for a in np.linspace(A0, A1, 25):
        q = pose(float(a))
        left = g.difference(unary_union([put(rod_plan(KIND[k]), q[k]) for k in "ABCD"]))
        lo, hi = 0.0, 5.0
        for _ in range(12):
            m = (lo + hi) / 2
            lo, hi = (lo, m) if left.buffer(-m).is_empty else (m, hi)
        w = max(w, 2 * hi)
    return w


def nip_bodies(e):
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    full = Polygon(link_plan().exterior)
    out = {}
    for k in "ABCD":
        q = KIND[k]
        out[NM[k]] = (k, fat(rod_plan(q)), ZR1)
        out[f"{NM[k]}의 덮개"] = (k, fat(unary_union([cap_plan(), box(XB1, -WBK, XB0, WBK)])), ZTOP)
    for k, (_, _, f) in LINKS.items():
        out[NM[k]] = (k, fat(full), (Z1 if f == 1 else Z2) + T1)
    out["받침판"] = ("fix", fat(base_plan().difference(pockets())).simplify(0.01), ZT)
    out["뒤판"] = ("fix", box(K.BOARD_X[0] - O[0], K.BOARD_Y[0] - O[1], K.BOARD_X[1] - O[0], K.BOARD_Y[1] - O[1]), 0.0)
    return out


def twins():
    """마름모와 받침판은 가운데 둘레로 반 바퀴 돌리면 똑같으므로 서로 겹쳐지는 두 짝은 한쪽만 셈(뒤판과의 짝은 모두 셈)"""
    sw = {"왼쪽 막대": "오른쪽 막대", "위쪽 막대": "아래쪽 막대", "왼쪽 위 변": "오른쪽 아래 변", "오른쪽 위 변": "왼쪽 아래 변"}
    sw.update({v: k for k, v in sw.items()})
    turn = lambda nm: next((v + nm[len(k):] for k, v in sw.items() if nm.startswith(k)), nm)      # noqa: E731
    keep, out = set(), {}
    for p in itertools.combinations([q for q in nip_bodies(0.0) if q != "뒤판"], 2):
        a, b = frozenset(p), frozenset(map(turn, p))
        if a != b and b in keep:
            out[a] = "반 바퀴 돌린 짝"
        else:
            keep.add(a)
    return out


def nip():
    """길 둘: 모을 때는 틈만큼 짧아진 변으로, 벌릴 때는 길어진 변으로 버팀. 손은 가로 막대나 세로 막대의 바깥 끝"""
    hand = [("A", (-LEN["A"], 0.0)), ("C", (-LEN["C"], 0.0))]

    def way(s):
        ln = lambda e: L + s * 2 * gap_pin(e)                                 # noqa: E731
        end = lambda e: max(math.sqrt(ln(e) ** 2 - C0 ** 2), A1)              # noqa: E731  세로 막대가 가운데 섬에 닿을 때까지
        return X.Path("가로 막대를 모음" if s < 0 else "가로 막대를 벌림", lambda t, e: pose(t, ln(e)), A0, end, "swing", hand=hand)

    def rod(k):
        def f(e):
            g = gap_side(e)
            th = math.degrees(2 * g / 50.0)
            s = (1.0, 0.0) if k in "CD" else (0.0, 1.0)
            return [(0.0, g * s[0], g * s[1]), (0.0, -g * s[0], -g * s[1]), (th, 0.0, 0.0), (-th, 0.0, 0.0)]
        return f

    def link(e):
        g = gap_pin(e) + gap_side(e)                                          # 막대가 옆으로 밀린 만큼 함께
        return [(0.0, g, 0.0), (0.0, -g, 0.0), (0.0, 0.0, g), (0.0, 0.0, -g)]
    return X.Pinch(nip_bodies, [way(-1), way(1)], plays={**{k: rod(k) for k in "ABCD"}, **{k: link for k in LINKS}}, skip=twins())


# ═════════════════ 손 힘과 잠김(여덟 부품을 한꺼번에) ═════════════════
BODY = (*"ABCD", *LINKS)
ND = 16                                               # 핀 둘레에서 닿을 수 있는 쪽의 수
RATIO = 1.5                                           # 두 손의 힘이 다를 때: 센 쪽이 약한 쪽의 몇 배까지


def local(q, p):
    """부품 좌표의 점(x, y, z) → 조립 좌표"""
    c, s = math.cos(q[0] * DEG), math.sin(q[0] * DEG)
    return np.array([c * p[0] - s * p[1] + q[1][0], s * p[0] + c * p[1] + q[1][1], p[2]])


FIT_MIN = 0.05                                        # 통통하게 뽑혀 핀이 구멍에 안 들어가면 다듬어서 적어도 이만큼은 남긴 것으로 봄(0.05 와 0 사이는 셈의 무른 폭보다 가늘어 거짓 눌림이 생김)


def contacts(a, e=0.0):
    """닿을 수 있는 모든 자리 [(미는 부품 또는 None = 받침판, 밀리는 부품, 자리, 밀리는 쪽의 법선, 틈)]. e: 둘레가 통통한 양(핀·구멍, 막대·홈의 옆 틈이 줄어듦)"""
    GC, CLR = max(gap_side(e), FIT_MIN), max(gap_pin(e), FIT_MIN)
    Q, out = pose(a), []
    for k in "ABCD":
        w, far = WB[KIND[k]], {"A": HA, "C": HC}[KIND[k]] - math.hypot(*Q[k][1])
        h = math.sqrt(0.5)
        for x, s in itertools.product((TIP, -min(far, LEN[KIND[k]])), (1, -1)):
            for y, z, n, g in ((w, ZR0, (0, 0, 1), ZR0 - ZF), (w, ZR0, (0, -s, 0), GC), (w, ZS0, (0, -s, 0), GC), (w, ZS0, (0, -s * h, -h), GC * h), (w - SL, ZS0 + SL, (0, -s * h, -h), GC * h), (w - SL, ZR1, (0, -s, 0), GC)):
                c = TURN[k] * DEG
                out.append((None, k, local(Q[k], (x, s * y, z)), np.array([math.cos(c) * n[0] - math.sin(c) * n[1], math.sin(c) * n[0] + math.cos(c) * n[1], n[2]]), g))
    P = pins(a)
    for k, (p, q, f) in LINKS.items():
        z0 = Z1 if f == 1 else Z2
        for r, z, i in itertools.product((p, q), (z0 + RO + 0.1, z0 + T1 - 0.3), range(ND)):
            n = np.array([math.cos(2 * math.pi * i / ND), math.sin(2 * math.pi * i / ND), 0.0])
            out.append((r, k, np.array([*P[r], z]) + RP * n, n, CLR))
        for r in (p, q):
            ring = [np.array([math.cos(t), math.sin(t), 0.0]) for t in math.pi / 4 * np.arange(8)]
            if f == 1:                                # 막대의 앞면에서 변이 얹히는 데(좁은 막대라 옆쪽에는 살이 없음)
                out += [(r, k, local(Q[r], (x, y, z0)), np.array([0, 0, 1.0]), Z1 - ZR1) for x, y in ((-9.6, 0), (-7, 7), (-7, -7), (0, 9.6), (0, -9.6), (7, 7), (7, -7))]
            else:
                low = next(j for j, v in LINKS.items() if v[2] == 1 and r in v[:2])
                out += [(low, k, np.array([*P[r], z0]) + 9.0 * n, np.array([0, 0, 1.0]), Z2 - Z1 - T1) for n in ring]
                out += [(r, k, np.array([*P[r], Z2 + T1]) + 9.0 * n, np.array([0, 0, -1.0]), ZC - Z2 - T1) for n in ring]
    return out


@lru_cache(None)
def system(a, sense, e=0.0):
    """평형식의 행렬(수직으로 누르는 몫, 마찰의 몫)과 틈. sense: 1 모을 때(가로 반폭이 줄어듦), -1 벌릴 때"""
    d = 1e-4
    q0, q1 = pose(a), pose(a - sense * d)

    def vel(k, p):
        if k is None:
            return np.zeros(3)
        w = ((q1[k][0] - q0[k][0] + 180) % 360 - 180) * DEG / d
        v, r = np.subtract(q1[k][1], q0[k][1]) / d, p[:2] - np.array(q0[k][1])
        return np.array([v[0] - w * r[1], v[1] + w * r[0], 0.0])
    cs = contacts(a, e)
    N, T, G = np.zeros((48, len(cs))), np.zeros((48, len(cs))), np.array([c[4] for c in cs])
    for j, (i, k, p, n, _) in enumerate(cs):
        t = vel(k, p) - vel(i, p)
        t = t - (t @ n) * n
        t = t / max(np.linalg.norm(t), 1e-12) if np.linalg.norm(t) > 1e-9 else 0 * t
        for b, s in ((k, 1.0), (i, -1.0)):
            if b is not None:
                N[:, j] += s * wrench(b, n, p)
                T[:, j] -= s * wrench(b, t, p)
    return N, T, G


def wrench(b, F, p):
    out = np.zeros(48)
    i = 6 * BODY.index(b)
    out[i:i + 3], out[i + 3:i + 6] = F, np.cross(np.asarray(p, float) / 40.0, F)
    return out


def tip_load(a, sense):
    """1 뉴턴 짐: 위쪽 막대의 맨 끝에서 움직임을 막는 쪽"""
    return wrench("C", (0.0, -float(sense), 0.0), (0.0, up(a) + LEN["C"], (ZR0 + ZR1) / 2))


@lru_cache(None)
def weights():
    c = cap_local().volume() + 295.0                    # 덮개와 막는 꼬치
    return {"A": rod_a().volume() + c, "C": rod_c().volume() + c, "L": link_local().volume()}


def gravity(a):
    """무게(속까지 꽉 찬 것으로 봄)"""
    m, q, out = weights(), pose(a), np.zeros(48)
    for k in BODY:
        x = -(LEN[KIND[k]] - TIP) / 2 if k in KIND else L / 2
        out += wrench(k, (0.0, 0.0, -1.24e-3 * 9.81e-3 * m[KIND.get(k, "L")]), local(q[k], (x, 0.0, 10.0)))
    return out


# 닿은 자리의 힘을 틈까지 넣어 푸는 셈. 공통 셈의 X.Contacts 는 부품이 하나일 때의 셈(틈 곱하기 힘의 합이 가장 작은 묶음)이라, 여덟 부품이 고리로 이어진 여기서는
# 마찰이 크면 실제로 서지 않는 묶음을 고름. 그래서 부품마다 여섯 가지 작은 움직임 u 를 두고 (틈 + 움직임)이 막 닿은 자리만 미는 평형을 바로 풂
KS, SOFT = 500.0, (0.3, 0.2, 0.12, 0.07, 0.04, 0.02, 0.01, 0.005, 0.003)      # 닿은 자리의 굳기(N/mm), 닿음을 무르게 보는 폭(mm): 차츰 굳힘
FINE = (0.0015, 0.0008)                               # 다 푼 뒤 더 굳힘: 무르면 안 닿은 자리도 조금 눌러 마찰이 거짓으로 커짐(더 굳힐 수 없으면 앞의 값: 여유가 작게 나오는 쪽)


def newton(F, M, G, w, load, u, lam, dl, it=60):
    """평형 F p + load + lam w = 0, p = 닿은 자리가 미는 힘(파고든 양 곱하기 KS). 짐이 걸린 막대는 제자리(w u = 0). (u, lam, 풀렸나)"""
    def push(u):
        g = G + M.T @ u
        h = np.sqrt(g * g + dl * dl)
        return KS / 2 * (h - g), KS / 2 * (1 - g / h)

    def left(p, u, lam):
        return np.r_[F @ p + load + lam * w, w @ u]
    p, k = push(u)
    r = left(p, u, lam)
    n0 = np.linalg.norm(r)
    old = [n0]
    for _ in range(it):
        if n0 < 1e-6:
            return u, lam, True
        J = np.zeros((49, 49))
        J[:48, :48], J[:48, 48], J[48, :48] = -(F * k) @ M.T, w, w
        try:
            d = np.linalg.solve(J, -r)
        except np.linalg.LinAlgError:
            return u, lam, False
        st, ref = min(1.0, 1.0 / max(np.abs(d[:48]).max(), 1e-9)), max(old[-6:])
        while True:
            u1, l1 = u + st * d[:48], lam + st * d[48]
            p1, k1 = push(u1)
            r1 = left(p1, u1, l1)
            n1 = np.linalg.norm(r1)
            if n1 < ref * (1 - 1e-4 * st):
                break
            st /= 2
            if st < 1e-5:
                return u, lam, n0 < 1e-4
        u, lam, p, k, r, n0 = u1, l1, p1, k1, r1, n1
        old.append(n0)
    return u, lam, n0 < 1e-4


def walk(f, s0, s1, u, lam, st, least, M, G, w, dl=SOFT[-1]):
    """f(s) = (힘 행렬, 짐)을 s0 에서 s1 까지 조금씩 바꾸며 따라감. (u, lam, 끝까지 갔나, 간 데)"""
    s = s0
    while s < s1 - 1e-9:
        q = min(st, s1 - s)
        u1, l1, k = newton(*(lambda a: (a[0], M, G, w, a[1]))(f(s + q)), u, lam, dl)
        if k:
            u, lam, s, st = u1, l1, s + q, st * 1.6
        else:
            st = q / 3
            if st < least:
                return u, lam, False, s
    return u, lam, True, s


def spare(a, sense, loads, mu, e=0.0):
    """짐 묶음마다 {이름: 위쪽 막대 끝에서 더 이길 수 있는 짐 N}. 0 보다 크면 움직임. 못 풀면 빼기 무한대(잠긴 것으로)"""
    M, T, G = system(a, sense, e)
    w, F, sol, neg = tip_load(a, sense), None, {}, {}
    F = M + mu * T

    def cool(u, lam, h, start, F_, last=()):
        for dl in SOFT[start:] + last:
            u, lam, ok = newton(F_, M, G, w, h, u, lam, dl)
        return u, lam, ok

    def keep(nm, u, lam, ok):
        for dl in FINE if ok else ():
            u1, l1, k = newton(F, M, G, w, loads[nm], u, lam, dl)
            if not k:
                break
            u, lam = u1, l1
        if ok and lam > 0:
            sol[nm] = (u, lam)
        elif ok:
            neg[nm] = max(neg.get(nm, -math.inf), lam)
        return ok and lam > 0

    def climb(nm, h, last=()):
        """마찰 0 에서 mu 까지 올라감. last: 처음부터 더 굳힌 폭으로"""
        u, lam, ok = cool(np.zeros(48), 0.0, h, 0, M, last)
        m, dl = 0.0, (SOFT + last)[-1]
        for _ in range(12 if ok else 0):
            u, lam, ok, m = walk(lambda q: (M + q * T, h), m, mu, u, lam, 0.15, 3e-3, M, G, w, dl)
            if ok:
                break
            m, was = min(m + 0.01, mu), m                                     # 닿은 묶음이 갑자기 바뀌는 데: 조금 무르게 했다가 다시 굳힘
            for st in (5, 3, 1, 0):
                u2, l2, k2 = cool(u, lam, h, st, M + m * T, last)
                if k2 and l2 > 0:
                    u, lam = u2, l2
                    break
            else:
                m = was
                break
        keep(nm, u, lam, ok)
    for nm, h in loads.items():
        climb(nm, h)
    for nm, h in loads.items():
        if nm not in sol:
            climb(nm, h, FINE)
    for _ in range(3):                                                        # 못 푼 것은 이미 풀린 비슷한 짐에서 짐을 서서히 바꿔 감
        for nm, h in loads.items():
            for q in [] if nm in sol else sorted(sol, key=lambda q: np.linalg.norm(loads[q] - h))[:4]:      # noqa: B023
                u, lam, ok, _z = walk(lambda z: (F, (1 - z) * loads[q] + z * h), 0.0, 1.0, *sol[q], 0.5, 1e-2, M, G, w)      # noqa: B023
                if keep(nm, u, lam, ok) or any(keep(nm, *cool(*sol[q], h, st, F)) for st in (6, 4, 2)):
                    break
    return {nm: sol[nm][1] if nm in sol else neg.get(nm, -math.inf) for nm in loads}


def hands(a, sense, ra=1.0, rb=1.0):
    """두 손이 두 손잡이를 미는 경우들 {이름: 힘의 묶음}(센 손이 1 뉴턴). 손잡이의 가운데·앞 끝·밑 끝, 곧게와 여덟 쪽으로 15도, 두 손이 거울처럼 또는 엇갈리게 비스듬히"""
    m = max(ra, rb)
    at, d = lambda z: (-a - KX, 0.0, z), (float(sense), 0.0, 0.0)               # noqa: E731
    h = X.pushes(at((ZR0 + ZR1) / 2), at(ZR1), d)
    h.update({k.replace("끝", "밑 끝"): v for k, v in X.pushes(at((ZR0 + ZR1) / 2), at(ZR0), d).items() if k.startswith("끝")})
    out = {}
    for nm, (p, f) in h.items():
        for how, s in (("거울처럼", 1.0), ("엇갈리게", -1.0)):
            g = np.array([-f[0], s * f[1], s * f[2]])
            out[f"{nm} {how}"] = ra / m * wrench("A", f, p) + (rb / m * wrench("B", g, np.array([-p[0], p[1], p[2]])) if rb else 0.0)
            if nm.endswith("곧게"):
                break
    return out


STEPS_A = (A0, 24.0, 28.0, 32.0, A1)                  # 힘을 보는 가로 반폭
MU_EVEN, MU_ODD = X.LOCK_NEED, 0.77                   # 두 손이 고를 때, 한 손이 1.5배 셀 때 안 잠겨야 하는 마찰(규칙의 한도 0.77 과 그 1.1배)
TWO = (("고르게", 1.0, MU_EVEN), ("한 손이 1.5배", 1 / RATIO, MU_ODD))


def lock_job(e, sense, part=0, of=1):
    """안 잠기나: {(손, 마찰, 반폭): (가장 작은 여유 N, 경우)}. 여유 = 센 손이 1 N 일 때 위쪽 막대 끝에서 이길 수 있는 짐"""
    out = {}
    for a in (STEPS_A if e == 0 else (A0, A1))[part::of]:
        for nm, rb, m in TWO:
            k, v = min(spare(a, sense, {k: 10.0 * v for k, v in hands(a, sense, 1.0, rb).items()}, m, e).items(), key=lambda q: q[1])
            out[nm, m, a] = (v / 10.0, k)
    return out


def hand_job(sense, mu, part=0, of=1):
    """1 뉴턴 짐과 무게를 이기고 천천히 움직이는 센 손의 힘 {경우: N}. 힘을 고쳐 가며, 정말로 짐을 이기는 것이 확인된 힘만 적음(모든 힘을 열 배로 놓고 풀어 열로 나눔: 닿는 자리의 무른 폭이 힘에 견줘 작아지게)"""
    out, near = {}, {}                                # near: 바로 앞 자세에서 찾은 힘(다음 자세의 첫 어림. 판정은 그 자세에서 다시 풂)
    for a in (STEPS_A if mu == 0.5 else (A0, A1))[part::of]:
        W = gravity(a)
        for nm, rb, _ in TWO:
            h = hands(a, sense, 1.0, rb)
            H, was, done = {k: near.get(k, 2.0) for k in h}, {}, {}
            for _r in range(7):
                left = {k: 10.0 * (H[k] * v + W) for k, v in h.items() if k not in done}
                if not left:
                    break
                for k, v in spare(a, sense, left, mu).items():
                    v, x = v / 10.0, H[k]
                    if 1.0 <= v <= 1.15 or _r == 6 and v >= 1.0:
                        done[k] = x
                    elif math.isinf(v):
                        H[k] = x * 1.3
                    else:                             # 이긴 짐은 손 힘에 거의 곧게 비례: 두 번 잰 값을 이은 줄에서 1.07 이 되는 데
                        x0, v0 = was.get(k, (0.0, -0.1))
                        t = (v - v0) / (x - x0) if x != x0 and (v - v0) * (x - x0) > 0 else 0.3
                        was[k], H[k] = (x, v), min(max(x + (1.07 - v) / t, 0.1), 15.0)
            near.update(done)
            k = max(h, key=lambda q: done.get(q, math.inf))
            out[f"가로 {a / U:.1f}칸 {nm} {k}"] = done.get(k, math.inf)
    return out


def lone_job():
    """왼쪽 손잡이 하나만 곧게 밀 때 잠기기 시작하는 마찰(참고) {(반폭, 쪽): 값}. 0.05 칸으로 어림"""
    out = {}
    for a, s in itertools.product((A0, 28.0, A1), (1, -1)):
        h = {"곧게": 10.0 * hands(a, s, 1.0, 0.0)["가운데 곧게 거울처럼"]}
        m = 0.05
        while m < 1.0 and spare(a, s, h, m)["곧게"] > 0:
            m += 0.05
        out[a, s] = m
    return out


# ═════════════════ 헐거움과 요점 ═════════════════
def loose(e=0.0):
    """핀 틈과 옆 틈을 가장 나쁜 쪽으로 겹칠 때 {가로 반폭: (세로 반높이가 벗어나는 가장 큰 양 mm, 세로는 가만있는데 가로 막대 하나가 헛도는 거리 mm)}"""
    p, g, out = 2 * gap_pin(e), gap_side(e), {}
    for a in np.linspace(A0, A1, 13):
        c = up(a)
        hi, lo = g + up(a, L + p), up(a, L - p) - g
        q = [math.sqrt(max((L + s * p) ** 2 - (c - s * g) ** 2, 0.0)) for s in (1, -1)]
        out[float(a)] = (max(hi - c, c - lo), q[0] - q[1])
    return out


def halves(e=0.0):
    """가로를 멈춤에서 멈춤까지 똑같이 1.5칸씩 모을 때 세로가 늘어나는 양: (처음 1.5칸에서 적어도, 마지막 1.5칸에서 많아야) mm. 막대가 옆 틈만큼 어느 쪽으로든 밀린 가장 나쁜 때"""
    q, p, g = 1.5 * U, 2 * gap_pin(e), gap_side(e)
    f = [up(x, ln) - up(y, ln) for ln in (L - p, L + p) for x, y in ((A1 - q, A1), (A0, A0 + q))]
    return min(f[0::2]) - 2 * g, max(f[1::2]) + 2 * g


# ═════════════════ 응력(한 손 50 N) ═════════════════
HOLD = 50.0


def post_job():
    """변이 기둥 핀을 앞 끝에서 옆으로 밀 때 뿌리의 유한 요소. 가는 구멍이 촘촘한 뿌리 둘레는 속이 찬 것으로"""
    prof = [(12.0, ZR1)] + [(RP + RO - RO * math.sin(q), ZR1 + RO - RO * math.cos(q)) for q in np.linspace(0.0, math.pi / 2, 12)] + [(RP, ZPIN)]
    return X.post_fe(prof, [(ZR0, BORE), (ZB1 - BORE, BORE), (ZB1, 0.02), (ZPIN, 0.02)], ZR1, ZR0, lambda z: HOLD * np.maximum(ZPIN - z, 0.0), {"뿌리": (ZR0 + 5, ZB1 + 1.0)}, zone=[(0.0, VOIDS[1][0] + 1.5, ZR0, ZR1)])["뿌리"]


def pin_share():
    """위의 0.8 이 실제 단면에서 맞는지: 핀 축에서 그 반지름까지(막대 살이 있는 데) 벽 4겹이 차지하는 넓이의 몫. 가는 구멍은 빈 것으로. 두 막대와 높이마다 가장 작은 것"""
    out, disc = 9.0, circ(VOIDS[1][0] + 1.5).difference(circ(BORE))
    for m in (rod_a(), rod_c()):
        for z in np.arange(ZR0 + FE.SKIN, ZR1 - FE.SKIN, 0.5):
            g = K.D.man_slice(m, float(z))
            out = min(out, g.difference(g.buffer(-FE.WALL)).intersection(disc).area / whole(g).intersection(disc).area)
    return out


def grip_job():
    """가로 막대의 손잡이를 쥐고 옆으로 밀 때, 잘록한 데의 평면 유한 요소"""
    g = rod_plan("A").intersection(box(-LEN["A"], -30, -80, 30)).simplify(0.01)
    x = -KX - R_G - 3.0
    return X.plane_fe(g, [("edge", (x, -WB["A"] + SL), (0.0, HOLD), 4.0)], [(box(-90, -30, -80, 30), 1, 1)], ZR1 - ZR0)


def lift():
    """변을 앞으로 50 N 으로 당길 때 받침의 벽 하나를 꼬리가 들어 올리는 힘 N/mm: 꼬리의 길이를 따라 곧게 줄어드는 힘의 안쪽 끝(가장 센 데)"""
    n = XF - XT
    return (6 * HOLD * (W2 - (XF + XT) / 2) / n ** 2 + HOLD / n) / 2


def wall_share():
    """덮개의 앞 끝을 옆으로 밀 때 꼬리의 한쪽 빗면이 받침의 벽을 들어 올리는 힘 / 앞으로 당길 때의 힘 lift()"""
    return HOLD * (ZTOP - ZTL) / (2 * WT) / (XF - XT) / lift()


def whole(g):
    """단면에서 가는 구멍(넓이 2 제곱 mm 아래)만 메운 윤곽"""
    return unary_union([Polygon(p.exterior, [r for r in p.interiors if Polygon(r).area > 2.0]) for p in getattr(g, "geoms", [g]) if p.geom_type == "Polygon"])


def share(m, us, zs, cross, flip=False):
    """실제 입체를 높이마다 잘라 cross 쪽으로 재어 평균한 두 지도 (u, z): 벽 4겹(바깥선과 구멍선에서 FE.WALL 까지)이 살에서 차지하는 몫으로 본 굳기(나머지 속은 15퍼센트 채움, 공통 FE.SOFT), 가는 구멍을 빈 것으로 뺀 두께의 몫"""
    t, v = np.zeros((len(zs), len(us))), np.ones((len(zs), len(us)))
    a, b = np.meshgrid(us, cross)
    q = (b, a) if flip else (a, b)
    for i, z in enumerate(zs):
        g = K.D.man_slice(m, float(z))
        live, core, full = (shapely.contains_xy(o, *q) for o in (g, g.difference(g.buffer(-FE.WALL)), whole(g)))
        t[i] = (core.sum(0) + FE_SOFT * (live & ~core).sum(0)) / np.maximum(live.sum(0), 1)
        v[i] = np.where(full.any(0), live.sum(0) / np.maximum(full.sum(0), 1), 1.0)
    near = lambda x, w: np.clip(np.rint((np.asarray(x) - w[0]) / (w[1] - w[0])).astype(int), 0, len(w) - 1)      # noqa: E731
    return (lambda u, z: np.clip(t[near(z, zs), near(u, us)], FE_SOFT, 1.0)), (lambda u, z: np.maximum(v[near(z, zs), near(u, us)], FE_SOFT))


def filled_fe(g, loads, hold, core, wide=lambda x, y: np.ones(len(x)), **kw):
    """공통 plane_fe 그대로 풀되, 속의 굳기와 두께를 자리마다 share 가 잰 두 지도로(두 모델 모두 가는 구멍만큼 얇게)"""
    was, (stiff, keep) = FE.SOFT, core

    def thick(x, y):
        FE.SOFT = stiff(x, y)
        return wide(x, y) * keep(x, y)
    try:
        return X.plane_fe(g, loads, hold, thick, skin=False, **kw)
    finally:
        FE.SOFT = was


def wall_job():
    """받침의 벽(막대의 길이 1 mm 를 가로로 자른 단면의 반쪽): 꼬리의 45도 빗면이 홈의 빗면을 앞과 바깥으로 밂(마찰 없는 것으로: 가장 셈)"""
    k, w, f = ZTL + STL + GT, WT + GT, lift()
    sec = box(-WB["A"] + SL, ZR0, WB["A"] - SL, ZR1).union(box(-WBK, ZR1 - 0.5, WBK, ZC - 0.2)).difference(tail_section(GT)).difference(box(STL - w, ZC - 1.0, w - STL, 40.0))
    g = sec.intersection(box(0.0, 0.0, 40.0, 40.0))
    core = share(rod_a(), np.arange(0.05, WB["A"], 0.15), np.arange(ZR0 + 0.1, ZC - 0.25, 0.25), np.arange(XT + 6.0, XG - 2.0, 0.15), True)
    return filled_fe(g, [("edge", (w - STL / 2, k - STL / 2), (f, f), 1.0)], [(box(-1.0, 0.0, 0.2, 40.0), 1, 1)], core, lim=X.LIM_X, ban=[box(w - STL - 1, k - STL - 0.3, w + 0.05, 40.0)])


def cap_job():
    """덮개를 옆에서 본 평면 유한 요소: 변이 안쪽 가장자리를 앞으로 밀고, 꼬리의 빗면이 길이를 따라 곧게 줄어드는 힘으로 버팀. 폭은 판, 꼬리의 목, 꼬리의 밑. 속은 실제 입체에서 벽 4겹이 차지하는 몫을 재어 넣음(share)"""
    q = [(XF + RF - RF * math.sin(v), ZC - RF + RF * math.cos(v)) for v in np.linspace(0.0, math.pi / 2, 10)]
    g = Polygon([(XT, ZR1 + 0.3), (XF, ZR1 + 0.3), *q[::-1], (W2, ZC), (W2, ZTOP), (XT, ZTOP)])
    wide = lambda x, z: np.where(z > ZC, np.where(x > XN, 2 * W2, 2 * WN) - np.where(np.abs(x) < R_WIN, 2 * np.sqrt(np.maximum(R_WIN ** 2 - x ** 2, 0.0)), 0.0), np.where(z > ZTL + STL / 2, 2 * (WT - STL), 2 * WT - np.where((x > XG - 0.8) & (z < ZG + 0.3), 2 * (WG + GG), 0.0)))      # noqa: E731
    n, m, x0 = XF - XT, 12, (XF + XT) / 2
    xs = XT + n * (np.arange(m) + 0.5) / m
    u = xs - x0
    M = HOLD * (W2 - 0.5 - x0)
    fs = -(HOLD / m + M * u / (u ** 2).sum())
    return filled_fe(g, [("edge", (W2 - 0.5, ZC), (0.0, HOLD), 1.0), *(("edge", (float(x), ZTL + STL / 2), (0.0, float(f)), 1.5) for x, f in zip(xs, fs))], [], share(cap_local(), np.arange(XT, W2 + 0.01, 0.2), np.arange(ZR1 + 0.45, ZTOP - 0.05, 0.25), np.arange(0.05 - W2, W2, 0.1)), wide, cells=3000)


def stress_rows(d=None):
    d = d or K.SKEWER_D
    out = []
    s, x = X.plate_bend(rod_a(), 180.0, HA - A1, KX + 5.0, LEN["A"])
    out.append((f"가로 막대(받침판 밖으로 나온 끝을 앞뒤로 밀 때, 핀에서 {x:.0f} mm)", s, X.LIM_P))
    s, x = X.plate_bend(rod_c(), 180.0, HC - C1, LEN["C"] - 2, LEN["C"])
    out.append(("세로 막대(나온 끝을 앞뒤로)", s, X.LIM_P))
    m = link_local().translate((-L / 2, 0.0, 0.0))                            # 변의 어디를 앞으로 당기든: 두 끝이 걸치고 당기는 자리에서 가장 큼
    v = []
    for q in np.arange(0.0, L / 2 - RP - CLR - RO, 1.0):
        sec = X.shell_cut(m, q)
        v.append((HOLD * (L / 2 - q) * (L / 2 + q) / L / X.zmod_axis(sec, 90.0), q))
    out.append((f"변(가운데서 {max(v)[1]:.0f} mm 를 앞으로 당길 때)", max(v)[0], X.LIM_P))
    r = RP + CLR + RO                                                         # 핀 자리의 고리: 구멍 양옆의 살 둘이 나눠 견딤
    out.append(("변 끝의 고리(앞으로 당길 때)", HOLD * r / 2 / (2 * X.slab(W2 - RP - CLR, T1, 0.0)), X.LIM_P))
    n = 30.0                                                                  # 막대의 기운 어깨가 홈의 턱을 앞으로 미는 길이
    up_f = HOLD * (1 + (LEN["A"] + A1 - HA) / (HA - A1 + TIP)) / 2            # 받침판 끝의 턱 하나가 받는 힘
    out.append(("홈의 턱(나온 끝을 앞으로 당길 때)", up_f * SL / (n * (ZT - ZS0 - SL) ** 2 / 6), X.LIM_X))
    # 덮개: 변을 앞으로 당기면 변이 덮개의 안쪽 가장자리(핀에서 W2)를 밀어 올리는 가장 나쁜 때
    c = cap_local()
    v = []
    for q in np.arange(-W2 + 0.5, -XB0, 0.5):                                 # q: 핀에서 바깥쪽으로
        sec = X.shell_cut(c.rotate((0.0, 0.0, 180.0)), q)
        v.append((HOLD * (W2 + q) / X.zmod_axis(sec, 90.0), q))
    out.append(("덮개 판(변을 앞으로 당길 때)", max(v)[0], X.LIM_P))
    M, n, wn = HOLD * (W2 - (XF + XT) / 2), XF - XT, 2 * (WT - STL)             # 꼬리의 목: 길이 n, 폭 wn, 옆벽 1.6 만 셈
    ring = lambda a, b: (a * b ** 3 - (a - 3.2) * (b - 3.2) ** 3) / (6 * b)    # noqa: E731
    out.append(("덮개 꼬리의 목(변을 앞으로 당길 때, 층 사이)", M / ring(wn, n) + HOLD / (3.2 * (wn + n - 3.2)), X.LIM_X))
    out.append(("덮개 꼬리의 목(덮개 앞 끝을 옆으로 밀 때, 층 사이)", X.KT_ROOT * HOLD * (ZTOP - ZTL - STL) / ring(n, wn) + math.sqrt(3) * HOLD * (W2 - (XF + XT) / 2) / (2 * 1.6 * (wn - 1.6) * (n - 1.6)), X.LIM_X))
    q, n = HOLD * (W2 - XT) / (XF - XT), XF - XG                              # 덮개의 핀 쪽 끝을 옆으로 밀 때 홈의 혀가 받는 힘(바깥 끝이 받침점), 혀의 길이
    out.append(("홈의 혀(덮개를 옆으로 밀 때, 층 사이)", X.KT_ROOT * q * (ZG - ZR1) / (n * (2 * WG) ** 2 / 6) + math.sqrt(3) * q / (n * 2 * WG), X.LIM_X))
    out.append(("덮개를 막는 꼬치(덮개를 바깥으로 밀 때)", X.skewer(HOLD, ZTL - ZR1, d, "외팔"), X.LIM_SK))
    return out


def pull_job():
    foot = base_plan().intersection(box(K.BOARD_X[0] - O[0], K.BOARD_Y[0] - O[1], K.BOARD_X[1] - O[0], K.BOARD_Y[1] - O[1]))
    pts = {}
    for k in "ABCD":
        q = [pose(a)[k] for a in (A0, A1)]
        pts[NM[k]] = [tuple(local(p, v)) for p in q for v in ((-LEN[KIND[k]], 0.0, ZR0), (-LEN[KIND[k]], 0.0, ZR1), (0.0, 0.0, ZTOP))]
    return X.anchor_pull(foot, [np.subtract(K.hole(h), O) for h in H_B], pts)


# ═════════════════ 입체로 재는 것 ═════════════════
A_ASM = 6 * U                                         # 조립할 때의 자세: 가로 6칸, 세로 8칸


def over_job():
    """온 걸음의 겹침: 제 길이의 변과, 핀 틈만큼 짧거나 길게 버티는 변으로"""
    p = 1.9 * CLR
    a = [float(x) for x in np.linspace(A0, A1, 32)]
    v = X.overlap(statics(), lambda q: movers(*q), [(x, L) for x in a] + [(x, ln) for x in a[1:-1:3] for ln in (L - p, L + p) if up(x, ln) >= C0])
    return v


def stop_job():
    """막힘: (처음 닿는 거리, 0.4 mm 더 갔을 때 막힌 부피). 멈춤 섬, 앞으로 빠짐, 조립된 채 바깥으로 빠짐"""
    st, m0, m1, m = statics(), movers(A0), movers(A1), movers(A_ASM)
    b = [st["받침판"]]
    out = {"가장 모은 데서 가로 막대를 더 안으로": X.first_stop(m0["왼쪽 막대"], b, (1.0, 0.0, 0.0)), "가장 벌린 데서 세로 막대를 더 안으로": X.first_stop(m1["위쪽 막대"], b, (0.0, -1.0, 0.0)),
           "가로 막대를 앞으로": X.first_stop(m["왼쪽 막대"], b), "세로 막대를 앞으로": X.first_stop(m["위쪽 막대"], b)}
    for k in ("AC", "CB"):
        p, q, _ = LINKS[k]
        out[f"{NM[k]}을 앞으로"] = X.first_stop(m[NM[k]], [m[f"{NM[p]}의 덮개"], m[f"{NM[q]}의 덮개"], *(m[NM[j]] for j in LINKS if j != k)])
    for k, o in (("A", (1.0, 0.0, 0.0)), ("C", (0.0, -1.0, 0.0))):
        c, near = m[f"{NM[k]}의 덮개"], [v for n, v in m.items() if n != f"{NM[k]}의 덮개"]
        out[f"{NM[k]}의 덮개를 앞으로"] = X.first_stop(c, near)
        out[f"{NM[k]}의 덮개를 바깥으로"] = X.first_stop(c, near, tuple(-v for v in o))
        out[f"{NM[k]}의 덮개를 안으로"] = X.first_stop(c, near, o)
    return out


def finger_job():
    """손잡이의 잘록한 데를 두 옆에서 쥔 손가락(지름 16)과 막대의 바깥 끝을 미는 손가락이 다른 것과 떨어진 거리"""
    best = (99.0, "")
    for a in np.linspace(A0, A1, 6):
        m = {**statics(), **movers(float(a))}
        for x, y in ((-a - KX, W_G + 8.0), (-a - KX, -W_G - 8.0), (-a - LEN["A"] - 8.0, 0.0)):
            f = X.cyl(X.FING_D / 2, ZR1 - X.FING_L, ZR1, x, y)
            for nm, o in m.items():
                if nm != "왼쪽 막대":
                    g = X.gap_of(f, o, best[0])
                    if g < best[0]:
                        best = (g, nm)
    return best


def tilt_job():
    """변이 핀에서 틈만큼 기울 때 다른 것까지의 틈. 위아래 변과 막대의 앞면은 원래 포개져 닿는 데라 뺌"""
    m, st, out = movers(A1), statics(), []
    for k in LINKS:
        p, q, f = LINKS[k]
        own = [m[NM[p]], m[NM[q]]]
        c = (*(np.add(pins(A1)[p], pins(A1)[q]) / 2), (Z1 if f == 1 else Z2) + T1 / 2)
        z = 0.0
        out.append((*X.tilt_gap(m[NM[k]], c, own, {"받침판": st["받침판"], **{NM[j]: m[NM[j]] for j in "ABCD" if j not in (p, q)}, **({} if f == 2 else {f"{NM[j]}의 덮개": m[f"{NM[j]}의 덮개"] for j in (p, q)})}, dz=(z,), top=3.0), NM[k]))
    return min(out)


def side_pairs():
    """스쳐 지나가는 짝의 옆 틈(윤곽끼리, 온 걸음)"""
    out = {"막대와 안내 홈": GC, "이웃한 막대의 안쪽 끝": 99.0, "나란한 두 변": 99.0, "변과 마주 보는 핀": 99.0}
    lp = Polygon(link_plan().exterior)
    for a in np.linspace(A0, A1, 40):
        q = pose(float(a))
        rods = {k: put(rod_plan(KIND[k], True), q[k]) for k in "ABCD"}
        out["이웃한 막대의 안쪽 끝"] = min(out["이웃한 막대의 안쪽 끝"], rods["A"].distance(rods["C"]))
        out["나란한 두 변"] = min(out["나란한 두 변"], put(lp, q["AC"]).distance(put(lp, q["BD"])), put(lp, q["CB"]).distance(put(lp, q["DA"])))
        out["변과 마주 보는 핀"] = min(out["변과 마주 보는 핀"], put(lp, q["AC"]).distance(circ(RP, q["B"][1])), put(lp, q["AC"]).distance(circ(RP, q["D"][1])))
    return out


def asm_job():
    """조립 순서대로 끼울 때의 겹침"""
    st, m = statics(), movers(A_ASM)
    up_ = (0.0, 0.0, 1.0)
    todo = [("받침판", st["받침판"], up_, 30.0)] + [(f"받침 꼬치 {h}", st[f"받침 꼬치 {h}"], up_, 25.0) for h in H_B]
    todo += [(NM[k], m[NM[k]], (math.cos(math.radians(TURN[k] + 180)), math.sin(math.radians(TURN[k] + 180)), 0.0), 130.0) for k in "ABCD"]
    todo += [(NM[k], m[NM[k]], up_, 30.0) for k in ("AC", "BD", "CB", "DA")]
    todo += [(f"{NM[k]}의 덮개", m[f"{NM[k]}의 덮개"], (math.cos(math.radians(TURN[k] + 180)), math.sin(math.radians(TURN[k] + 180)), 0.0), 75.0, up_, 30.0) for k in "ABCD"]
    todo += [(f"{NM[k]}의 막는 꼬치", m[f"{NM[k]}의 막는 꼬치"], up_, 30.0) for k in "ABCD"]
    cur, out = [st["뒤판"]], []
    for nm, s, d, ln, *more in todo:
        v = X.slide_in(s, cur, d, ln, 1.5)
        if more:                                      # 앞에서 내려놓은 뒤 옆으로 밂
            v = max(v, X.slide_in(s.translate(tuple(ln * x for x in d)), cur, *more, 1.5))
        out.append((nm, v))
        cur.append(s)
    return out


def flip_job():
    """잘못 끼울 때: 뒤집은 변이 핀 뿌리의 둥글림에 걸려 뜨는 높이"""
    m = movers(A_ASM)
    q = pose(A_ASM)["AC"]
    fl = place(link_local().rotate((180.0, 0.0, 0.0)).translate((0.0, 0.0, T1)), q)
    for z in np.arange(0.0, 4.0, 0.05):
        if sum(X.hit(fl.translate((0.0, 0.0, Z1 + z)), m[NM[k]]) for k in "AC") < 0.01:
            return float(z)
    return 4.0


# ═════════════════ 요점이 보이는가 ═════════════════
EYE = X.model_eye((0.0, 1.75, 5.6), (0.0, 1.75, 0.0), (0.0, 0.0, 0.0), SC)      # src/mm507/models/m273.ts 의 view


def seen_job():
    def disc(p, r, z, n=24):
        return [(p[0] + q * math.cos(t), p[1] + q * math.sin(t), z + 0.05) for q in (r * 0.45, r * 0.9) for t in np.linspace(0, 2 * math.pi, n, endpoint=False)]

    def corners(a):
        return [v for p in pins(a).values() for v in disc(p, R_WIN, ZPIN)]

    def sides(a):
        q, out = pose(a), []
        for k, (_, _, f) in LINKS.items():
            out += [tuple(local(q[k], (x, y, (Z1 if f == 1 else Z2) + T1 + 0.05))) for x in np.linspace(W2, L - W2, 9) for y in (-W2 + 1.5, 0.0, W2 - 1.5)]
        return out

    def lines(ks):
        def f(a):
            q, out = pose(a), []
            for k in ks:
                w = WB[KIND[k]] - SL
                sd = {"A": -1.0, "B": 1.0, "C": 1.0, "D": -1.0}[k]
                out += [tuple(local(q[k], (-MARK, v * y, ZC - 0.75))) for y in np.linspace(WN + 0.7, WBK - 1.0, 5) for v in (1, -1)]
                out += [tuple(local(q[k], (-MARK + d, sd * (w + 1.7 + GC), ZT + 0.05))) for d in np.linspace(-U, U, 5)]
            return out
        return f
    return X.seen({"마름모의 네 꼭짓점": corners, "마름모의 네 변": sides, "가로 막대의 줄과 눈금": lines("AB"), "세로 막대의 줄과 눈금": lines("CD")},
                  lambda a: [*movers(a).values(), base_asm()], [A1 + (A0 - A1) * (1 - math.cos(t)) / 2 for t in np.linspace(0, math.pi, 9)], EYE)


# ═════════════════ 부품과 준비물 ═════════════════
base_make = lru_cache(None)(lambda: flat(base_asm()))
roda_make = lru_cache(None)(lambda: flat(rod_a()))
rodc_make = lru_cache(None)(lambda: flat(rod_c()))
link_make = lru_cache(None)(lambda: flat(link_local()))
cap_make = lru_cache(None)(lambda: flat(cap_local().rotate((180.0, 0.0, 0.0))))
PARTS = [
    dict(file="273-base.stl", label="받침판", count=1, make=base_make, pose="뒤판에 닿는 면을 바닥에 놓고 눈금이 위를 보게 뽑아요(서포트 없이)"),
    dict(file="273-rod-a.stl", label="가로 막대(잘록한 손잡이와 핀이 한 몸)", count=2, make=roda_make, pose="넓은 밑면을 바닥에 놓고 핀이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="273-rod-c.stl", label="세로 막대(핀이 한 몸)", count=2, make=rodc_make, pose="넓은 밑면을 바닥에 놓고 핀이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="273-link.stl", label="마름모의 변", count=4, make=link_make, pose="구멍의 입이 넓은 면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="273-cap.stl", label="덮개", count=4, make=cap_make, pose="넓고 납작한 면을 바닥에 놓고 좁은 꼬리가 위로 가게 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_CR, count=4, use="막는 꼬치(덮개 뒤에 세워 덮개가 못 빠지게 막아요)", at=[NM[k] for k in "ABCD"]),
    dict(len=SK_AN, count=len(H_B), use="받침 꼬치(받침판을 뒤판에 붙들어요)", at=list(H_B)),
]
RINGS = {2: 0, 4: 0}
BUY = []


def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{n} mm {c}개" for n, c in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()
LOST = max(v[1] for v in loose().values())            # 학생 글에 적는 헛도는 거리(막대 하나)

# ═════════════════ 학생 글 ═════════════════
GUIDE = dict(
    principle="길이가 같은 막대 넷을 핀으로 이으면 마름모가 돼요. 마름모의 네 꼭짓점에 곧은 막대를 하나씩 달았어요. 막대는 저마다 안내 홈(막대가 곧게만 움직이게 잡아 주는 홈) 속에서 미끄러져요. "
              "왼쪽 막대와 오른쪽 막대를 가운데로 모으면 마름모가 홀쭉해져요. 그러면 위쪽 막대와 아래쪽 막대가 밖으로 밀려나요. 두 막대를 다시 벌리면 마름모가 납작해지고, 위와 아래의 막대가 안으로 들어와요. 가로로 곧게 움직인 것이 세로로 곧은 움직임으로 바뀌는 거예요. "
              "눈금은 핀에서 마름모 가운데까지의 거리예요. 마름모 한 변의 길이가 눈금으로 꼭 10칸이에요. 가로가 6칸이면 세로는 8칸이에요. 가로가 8칸이면 세로는 6칸이에요. 가로 수를 두 번 곱한 값과 세로 수를 두 번 곱한 값을 더하면 언제나 100이에요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        "뒤판을 바닥판에서 위로 빼요. 구멍판 앞면이 위를 보게 평평한 책상에 눕혀요. 이번에는 바닥판을 쓰지 않아요. 단계 그림은 눕힌 뒤판을 위에서 내려다본 모습이에요.",
        f"받침판을 눈금이 위로 가게 뒤판 위에 놓아요. 가로로 더 긴 쪽이 왼쪽과 오른쪽이에요. {SK_AN} mm 꼬치 {len(H_B)}개를 받침판 구멍을 지나 {', '.join(H_B)} 구멍에 꽂아요. 꼬치 끝이 책상에 닿을 때까지 밀어요.",
        "막대 4개를 홈에 끼워요. 끝이 잘록한 가로 막대는 왼쪽 홈과 오른쪽 홈에, 짧은 세로 막대는 위쪽 홈과 아래쪽 홈에 끼워요. 핀이 위로 서고 가운데 쪽으로 가게 들어요. 홈의 바깥 끝에서 안쪽으로 곧게 밀어 넣어요. 손끝으로 밀어서 부드럽게 미끄러지는지 봐요.",
        "막대의 앞면에는 새긴 줄이 있어요. 가로 막대의 줄은 눈금 6에, 세로 막대의 줄은 눈금 8에 맞춰요. 변 2개를 왼쪽 위 핀 둘과 오른쪽 아래 핀 둘에 끼워요. 구멍의 입이 더 넓은 면이 아래로 가요.",
        "남은 변 2개를 오른쪽 위와 왼쪽 아래에 끼워요. 이번에도 구멍의 입이 넓은 면이 아래로 가요. 이 두 변은 먼저 끼운 변의 끝 위에 포개져요. 이제 마름모가 됐어요.",
        "덮개 4개를 끼워요. 막대의 핀 뒤에는 홈이 파인 받침이 있어요. 덮개의 꼬리를 받침의 바깥쪽에서 홈에 넣고 핀 쪽으로 밀어요. 덮개의 둥근 창으로 핀이 보이면 다 들어간 거예요.",
        f"{SK_CR} mm 꼬치 4개를 덮개 바로 뒤의 구멍에 하나씩 세워 꽂아요. 바닥에 닿을 때까지 밀어요. 덮개를 바깥으로 당겨서 안 빠지는지 봐요.",
        "잘록한 손잡이를 두 손으로 하나씩 잡아요. 두 손잡이를 가운데로 천천히 모았다가 다시 벌려요. 네 줄이 가리키는 눈금을 함께 읽어요. 멈추는 데까지만 움직여요. 움직이는 동안 마름모와 막대 끝에는 손을 대지 않아요.",
    ],
    ask=["가로를 8칸에서 7칸으로 한 칸 모아 보세요. 세로는 몇 칸 늘어나나요? 6칸에서 5칸으로 모을 때는 어떤가요?",
         "한 손으로 왼쪽 손잡이만 살살 밀어 보세요. 두 손으로 함께 밀 때보다 뻑뻑하고, 많이 벌린 데서는 걸려서 멈추기도 해요. 왜 그럴까요?"],
    simplify=[
        "책의 그림은 벽에 선 모습이에요. 여기서는 뒤판을 눕혀서 써요. 두 손으로 양쪽 손잡이를 밀고 당기기 쉬워요.",
        "모델(책의 기계를 본뜬 3D 설계)에서는 둥근 막대가 네모난 안내 통을 지나가요. 여기서는 납작한 막대가 받침판에 판 긴 홈 속을 지나가요. 홈의 옆이 안쪽으로 기울어서 막대가 위로 안 빠져요.",
        f"마름모 한 변과 가장 많이 모은 자리는 모델과 같은 비율이에요. 가장 벌린 자리만 달라요. 모델은 가로가 {0.60 / 0.07:.1f}칸까지 벌어지는데 여기서는 8칸에서 멈춰요. 더 벌리면 마름모가 너무 납작해져서 뻑뻑하게 걸려요. 받침판 가운데의 턱이 두 쪽 끝을 막아 줘요.",
        "모델의 핀은 따로 된 부품이에요. 여기서는 핀이 막대와 한 몸이고, 덮개가 핀 위를 덮어서 변이 못 빠지게 막아요.",
        f"핀과 구멍, 막대와 홈 사이에는 틈이 있어요. 미는 쪽을 바꾸면 세로 막대가 따라오기 전에 가로 막대가 조금 헛움직여요. 많으면 막대 하나가 {math.ceil(LOST)} mm쯤이에요. 그래서 눈금은 한 칸의 4분의 1쯤 어긋날 수 있어요. 한쪽으로 밀면서 읽으면 더 잘 맞아요.",
        "눈금과 잘록한 손잡이는 모델에 없어요. 읽고 잡기 쉽게 더했어요.",
        "막대의 바닥과 덮개의 밑면에는 가는 구멍이 여러 개 있어요. 구멍마다 둘레에 벽이 생겨서 핀의 뿌리와 덮개, 덮개를 무는 받침이 속까지 단단해져요. 구멍은 그대로 두면 돼요.",
    ],
    note="다섯 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트로 해요. "
         "받침판은 가로 25 cm쯤이에요. 출력판이 작으면 못 뽑으니 먼저 크기를 재요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)

# ═════════════════ 검사 ═════════════════
NP = 12
PJ = X.pinch_jobs("nip()", NP)
LOCKS = [f"lock_job({e}, {s}, {p}, {n})" for e, n in ((0.0, 2), (0.3, 1), (-0.3, 1)) for s in (1, -1) for p in range(n)]
HANDS = [f"hand_job({s}, {m}, {p}, {n})" for m, n in ((0.5, 2), (0.3, 1), (0.2, 1)) for s in (1, -1) for p in range(n)]
SOLID = ["over_job()", "stop_job()", "finger_job()", "tilt_job()", "asm_job()", "flip_job()", "seen_job()", "stress_rows()", "pull_job()"]
JOBS = [*PJ, *LOCKS, *HANDS, "lone_job()", "post_job()", "grip_job()", "wall_job()", "cap_job()", *SOLID]
E_NM = {0.0: "그대로", 0.3: "둘레로 0.3 통통할 때", -0.3: "둘레로 0.3 가늘 때"}


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    J, cpu = X.run_jobs(__file__, JOBS, groups=[tuple(SOLID)])
    b = base_plan().bounds
    rows.add("자리: 받침 꼬치가 뒤판 구멍에, 눕힌 뒤판의 네 쪽 모두에 받침판이 걸침", all(K.name_of(*K.hole(h)) == h for h in H_B) and len(set(H_B)) == len(H_B),
             f"받침 꼬치 {'·'.join(H_B)}. 마름모의 가운데는 K8. 받침판은 가로 {b[2] - b[0]:.0f}, 세로 {b[3] - b[1]:.0f} mm 로 뒤판보다 가로 {b[2] - K.BOARD_X[1] + O[0]:.0f}, 세로 {b[3] - K.BOARD_Y[1] + O[1]:.0f} mm 씩 넘게 나옴. 뒤판만 눕혀 쓰고 바닥판은 안 씀")
    f, g = halves()
    lo, hi = up(A1), up(A0)
    rows.add("요점: 가로를 모으면 세로가 벌어지고, 똑같이 모아도 늘어나는 양이 자리마다 다름(틈을 가장 나쁜 쪽으로 겹쳐도)", hi > lo and f > g > 0 and abs(up(6 * U) - 8 * U) < 1e-9 and abs(up(8 * U) - 6 * U) < 1e-9,
             f"가로 {A1 / U:.2f}칸에서 {A0 / U:.2f}칸으로 모으면 세로는 {lo / U:.2f}칸에서 {hi / U:.2f}칸으로 벌어짐. 가로를 1.5칸씩 모을 때 세로가 늘어나는 양: 벌린 쪽 적어도 {f:.1f} mm, 모은 쪽 많아야 {g:.1f} mm. 가로 6칸이면 세로 8칸, 가로 8칸이면 세로 6칸으로 꼭 맞음")
    ls = {e: loose(e) for e in (0.0, -0.3)}
    q = {e: (max(v[0] for v in d.values()), max(v[1] for v in d.values()), d[max(d)][1]) for e, d in ls.items()}
    rows.add("눈금이 반 칸 안에서 맞고, 헐거움을 학생 글에 적음", q[0.0][0] <= U / 2 and f"{math.ceil(q[0.0][1])} mm쯤" in GUIDE["simplify"][4],
             f"핀 틈 {CLR:g} 과 옆 틈 {GC:g} 를 가장 나쁜 쪽으로 겹칠 때 세로 눈금이 많아야 {q[0.0][0]:.2f} mm({q[0.0][0] / U:.2f}칸) 어긋남. 미는 쪽을 바꿀 때 막대 하나가 헛도는 거리는 가장 벌린 데서 {q[0.0][2]:.1f}, 가장 모은 데서 {q[0.0][1]:.1f} mm. 참고: 모든 윤곽이 둘레로 0.3 가늘게 뽑히면 {q[-0.3][0]:.1f} mm 어긋나고 {q[-0.3][1]:.1f} mm 까지 헛돎")
    v, who, n = J["over_job()"]
    rows.add("실제 입체끼리 겹침 0(온 걸음)", v <= X.TOL_V, f"{n}자세(제 길이의 변, 핀 틈만큼 짧거나 길게 버티는 변) 모든 부품·꼬치·뒤판 쌍 겹침 최대 {v:.4f} 세제곱 mm{('(' + who + ')') if v > 1e-6 else ''}")
    kp = J["stop_job()"]
    rows.add("멈춤과 안 빠짐: 두 걸음 끝은 받침판 가운데의 턱이, 앞으로는 홈의 턱과 덮개가 막고, 덮개는 받침의 홈·막는 꼬치·안쪽 턱이 막음", all(b_ > 0.3 and z <= 1.5 for z, b_ in kp.values()), "처음 닿는 거리와 0.4 mm 더 갔을 때 막힌 부피: " + ", ".join(f"{k} {z:.2f} mm·{b_:.1f} 세제곱 mm" for k, (z, b_) in kp.items()))
    low = {}
    for e, s, d in ((*map(float, re.findall(r"[-0-9.]+", j)[:2]), J[j]) for j in LOCKS):
        for (nm, m, a), (x, k) in d.items():
            low[e, nm, m] = min(low.get((e, nm, m), (math.inf, "")), (x, f"가로 {a / U:.1f}칸 {'모을' if s > 0 else '벌릴'} 때 {k}"))
    lone = J["lone_job()"]
    rows.add(f"안 끼임: 두 손을 고르게 밀면 마찰 {MU_EVEN:.3f} 까지, 한 손이 1.5배 세면 {MU_ODD:g} 까지 모두 안 잠김(손잡이의 가운데와 두 끝, 15도 비스듬히, 온 걸음, 윤곽이 0.3 크거나 작을 때까지)", all(x > 0 for x, _ in low.values()),
             "센 손이 1 뉴턴일 때 위쪽 막대의 맨 끝에서 이길 수 있는 가장 작은 짐(0 보다 크면 움직임): " + "; ".join(f"{E_NM[e]} {nm} 마찰 {m:.3g} 에서 {x:.3f} 뉴턴({k})" for (e, nm, m), (x, k) in low.items())
             + ". 모든 닿는 자리에 같은 마찰, 여덟 부품의 평형을 한꺼번에 풂. 참고: 한 손으로 왼쪽 손잡이만 곧게 밀면 " + ", ".join(f"가로 {a / U:.1f}칸 {'모을' if s > 0 else '벌릴'} 때 마찰 {m:.2f}" for (a, s), m in lone.items()) + " 쯤에서 잠김(그래서 글에서 두 손으로 밀게 함)")
    hn = {}
    for j in HANDS:
        w = "모을" if j.startswith("hand_job(1") else "벌릴"
        hn.setdefault(float(j.split(", ")[1]), {}).update({f"{w} 때 {k}": v for k, v in J[j].items()})
    rows.add(*X.hand_row({"두 손잡이": dict(sorted(hn.items()))}, "손 힘(센 손, 무게와 1 뉴턴 짐)"))
    r = nip().merge([J[j] for j in PJ])
    fw = filled()
    r["ok"] = r["ok"] and fw < 1.0 and ZR1 > ZT
    r["text"] = r["text"].split(". 셈 안 한 짝:")[0] + f". 안내 홈의 벽은 막대의 안쪽 끝이 지나다니는 데만 봄(그 바깥은 막대가 늘 홈을 채우고 받침판보다 {ZR1 - ZT:g} mm 앞에 있음: 남는 틈 {fw:.2f} mm). 가운데 둘레로 반 바퀴 돌리면 똑같이 겹치는 {len(twins())}짝은 한쪽만 셈(뺀 자리가 아니라 같은 값)"
    rows.pinch(r)
    rows.stress([("핀의 뿌리", J["post_job()"]), ("손잡이의 잘록한 데(옆으로)", J["grip_job()"]), ("받침의 벽(변을 앞으로 당길 때, 층 사이)", J["wall_job()"]), ("받침의 벽(옆으로 밀린 덮개가 넘어지려 할 때, 층 사이)", J["wall_job()"]["s"] * wall_share(), X.LIM_X), ("덮개(변을 앞으로 당길 때, 옆모습의 유한 요소)", J["cap_job()"]), *J["stress_rows()"]], note="핀·막대·변·손잡이의 맨 끝을 옆으로, 앞뒤로 밀고 당길 때. 핀의 뿌리는 가는 구멍마다 벽이 둘려 속이 찬 것으로 봄(그 자리의 굳기 0.8 배). 덮개와 덮개를 무는 받침은 실제 입체를 높이마다 잘라 벽 4겹이 차지하는 몫을 재어 넣고 가는 구멍은 빈 것으로 뺌)")
    ps = pin_share()
    rows.add("핀의 뿌리 둘레를 속이 찬 것의 0.8 배로 본 것이 실제 단면에서도 맞음(가는 구멍은 빈 것으로 뺌)", ps >= 0.8, f"핀 축에서 {VOIDS[1][0] + 1.5:g} mm 안에서 벽 4겹이 차지하는 넓이의 몫이 가장 작은 높이에서도 {ps:.2f}")
    rows.pegs(J["pull_job()"], len(H_B))
    d, w = J["finger_job()"]
    rows.add(f"손잡이: 쥔 손가락(지름 16, 앞 끝에서 15 mm)이 다른 것과 {X.FING_NEED:.1f} mm 이상, 앞 끝 60 mm 이내", d >= X.FING_NEED and ZTOP <= 60.0, f"온 걸음에서 잘록한 데의 두 옆과 막대 끝을 쥔 손가락에서 가장 가까운 것 {w or '없음'} {d:.1f} mm. 손잡이는 뒤판과 받침판 밖에 있음. 가장 앞은 덮개 {ZTOP:.1f} mm")
    t = J["tilt_job()"]
    rows.add("변이 핀에서 틈만큼 기울어도 받침판과 다른 막대에 안 닿음", t[0] > 0.2, f"여덟 방향으로 {t[2]:.1f}도까지 기울였을 때 {t[3]}과 {t[1]} 사이 {t[0]:.2f} mm")
    sp = side_pairs()
    rows.add("스치는 짝의 옆 틈: 두 부품이 둘레로 0.3 씩 크게 뽑혀도 남음(0.6 넘음)", min(sp.values()) > 0.6, ", ".join(f"{k} {v:.2f}" for k, v in sp.items()) + f" mm. 핀과 구멍은 {CLR:g} mm 로 뽑기 전에 시험 조각으로 맞춤")
    X.seen_row(rows, J["seen_job()"])
    pt, fl = J["asm_job()"], J["flip_job()"]
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음, 세로 막대는 가로 홈에 안 들어감, 변은 뒤집혀도 움직임", max(v for _, v in pt) <= X.TOL_V and fl < ZC - ZR1 - 2 * T1 and WB["C"] > WB["A"] + GC + 0.6,
             f"{len(pt)}가지를 1.5 mm 씩 옮겨 넣음: 겹침 최대 {max(v for _, v in pt):.4f} 세제곱 mm. 변을 뒤집으면 핀 뿌리에 걸려 {fl:.2f} mm 뜨지만 앞뒤로 남는 틈 {ZC - ZR1 - 2 * T1:.2f} mm 안이라 그래도 움직임. 세로 막대의 폭 {2 * WB['C']:g}, 가로 홈의 폭 {2 * (WB['A'] + GC):.1f} mm")
    bare = lru_cache(None)(lambda: flat(base_asm(False)))
    X.walls = lru_cache(None)(X.walls)                # 같은 입체의 살을 두 번 재지 않게
    X.print_rows(rows, PARTS)
    wl = X.walls(bare())
    fix = [i for i, r_ in enumerate(rows.rows) if "살 두께" in r_[0]]
    for i in fix:
        w4 = [X.walls(p["make"]()) for p in PARTS[1:]]
        rows.rows[i] = K.row("살 두께 2 mm 이상(0.5 mm 높이마다 단면. 받침판은 앞면에 0.6 mm 새긴 눈금과 숫자를 빼고 잼)", min([wl[0], *(w_[0] for w_ in w4)]) >= 2.0, f"받침판 {wl[0]:.2f}, " + ", ".join(f"{p['label'].split('(')[0]} {w_[0]:.2f}" for p, w_ in zip(PARTS[1:], w4)) + " mm. 새긴 눈금은 깊이 0.6 mm 라 밑에 살이 그대로 있음")
    rows.add("꼬치 길이 5 mm 단위·15 이상, 받침 꼬치는 뒤판 뒷면과 나란히(눕혀 놓게), 막는 꼬치는 막대가 6 mm 넘게 물고 받침 위로 나와 뺄 수 있음", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_BACK == -K.BOARD_T and ZT - 2.0 <= SK_BACK + SK_AN < ZT and ZR1 - Z_SK >= K.BOARD_T and Z_SK + SK_CR > ZC and RINGS == {2: 0, 4: 0},
             f"{CUT_TXT}. 받침 꼬치의 앞 끝은 받침판 앞면보다 {ZT - SK_BACK - SK_AN:g} mm 속. 막는 꼬치는 막대가 {ZR1 - Z_SK:.1f} mm 물고 받침 위로 {Z_SK + SK_CR - ZC + 0.2:.1f} mm 나옴. 꼭 맞는 구멍이 꼬치를 붙듦. 멈춤 고리는 쓰지 않음")
    cut = sorted((int(p), int(q)) for p, q in re.findall(r"(\d+) mm (\d+)개", T[0]))
    used = sorted((int(p), int(q)) for t_ in T[1:] for p, q in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_))
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    bad = [q for q in X.Rows.BAD + ("뉴턴", "파스칼") if any(q in t_ for t_ in texts)]
    ok = not bad and all(q["count"] == len(q["at"]) for q in SKEWERS) and used == sorted((q["len"], q["count"]) for q in SKEWERS) and sum(q for p, q in cut) == sum(q for p, q in used) and [p for p, q in cut] == sorted({p for p, q in used}) and 5 <= len(T) <= 9 and re.findall(r"\b[A-U]\d+\b", T[2]) == list(H_B)
    rows.add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {used}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
PAL = {"받침판": ("#e2e8f0", "#64748b"), "가로": ("#bfdbfe", "#1d4ed8"), "세로": ("#bbf7d0", "#15803d"), "변": ("#fed7aa", "#c2410c"), "덮개": ("#ede9fe", "#7c3aed"), "꼬치": ("#d6a86a", "#8a5a1c")}


def plan_items(a):
    """앞에서 내려다본 평면(뒤판 좌표) {이름: [(도형, 색)]}, 아래에서 위의 차례로"""
    m, on = {**statics(), **movers(a)}, lambda g: affinity.translate(g, *O)      # noqa: E731
    fl = lambda nm: on(K.D.man_plan(m[nm]).buffer(0.02).buffer(-0.02).simplify(0.02))      # noqa: E731
    out = {"받침판": [(on(base_plan().difference(groove_plan())), PAL["받침판"]), (on(groove_plan().intersection(base_plan())), ("#f1f5f9", "#94a3b8")), (on(scale_marks()), ("#334155", "none"))]}
    out["받침 꼬치"] = [(fl(f"받침 꼬치 {h}"), PAL["꼬치"]) for h in H_B]
    q = pose(a)
    for k in "ABCD":
        c = PAL["가로" if KIND[k] == "A" else "세로"]
        w = WB[KIND[k]] - SL
        out[NM[k]] = [(fl(NM[k]), c), (on(put(box(XB1, -WBK, XB0, WBK).difference(box(XB1 - 1, STL - WT - GT, XB0 + 1, WT + GT - STL)), q[k])), c), (on(put(box(-MARK - 0.5, -w, -MARK + 0.5, w).difference(box(-MARK - 1, STL - WT - GT, -MARK + 1, WT + GT - STL)), q[k])), ("#b91c1c", "none")), (on(circ(RP, q[k][1])), c)]
        out[f"{NM[k]}의 덮개"] = [(fl(f"{NM[k]}의 덮개"), PAL["덮개"]), (on(circ(R_WIN, q[k][1])), c)]
        out[f"{NM[k]}의 막는 꼬치"] = [(fl(f"{NM[k]}의 막는 꼬치"), PAL["꼬치"])]
    for k in LINKS:
        out[NM[k]] = [(fl(NM[k]), PAL["변"])]
    order = ["받침판", "받침 꼬치", *(NM[k] for k in "ABCD"), *(NM[k] for k in ("AC", "BD", "CB", "DA")), *(f"{NM[k]}의 {w}" for w in ("덮개", "막는 꼬치") for k in "ABCD")]
    return {k: out[k] for k in order}


def panel(f, x0, y0, w, h, s, a, cap):
    """작은 그림: 가로 반폭 a 일 때의 막대와 마름모"""
    f.raw(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" rx="14" fill="#f8fafc" stroke="#cbd5e1"/>')
    f.at(x0 + w / 2 - O[0] * s, y0 + h / 2 + O[1] * s, s)
    for nm, gs in plan_items(a).items():
        if nm != "받침 꼬치":
            for g, c in gs[:2] if nm == "받침판" else gs:
                f.path(g, *c, 0.7, 0.95)
    f.text(x0 + w / 2, y0 + h + 18, cap, "s", "middle", px=True)


def curve_graph(f, x0, y0, w, h):
    """가로 눈금(가로축)마다 세로 눈금(세로축). 4~10 칸"""
    gx, gy = lambda a: x0 + (a - 4.0) * w / 6.0, lambda c: y0 + h - (c - 4.0) * h / 6.0      # noqa: E731
    for u, v, c in ((5.0, 6.0, "#dbeafe"), (7.0, 8.0, "#dcfce7")):      # 똑같이 한 칸 모을 때 세로가 늘어나는 양
        t, b = math.sqrt(100 - u * u), math.sqrt(100 - v * v)
        f.raw(f'<rect x="{gx(u):.1f}" y="{gy(t):.1f}" width="{gx(v) - gx(u):.1f}" height="{y0 + h - gy(t):.1f}" fill="{c}"/>')
        f.raw(f'<rect x="{x0}" y="{gy(t):.1f}" width="{gx(v) - x0:.1f}" height="{gy(b) - gy(t):.1f}" fill="{c}"/>')
    for t in range(4, 11):
        f.raw(f'<line x1="{gx(t):.1f}" y1="{y0}" x2="{gx(t):.1f}" y2="{y0 + h}" stroke="#cbd5e1"/><line x1="{x0}" y1="{gy(t):.1f}" x2="{x0 + w}" y2="{gy(t):.1f}" stroke="#cbd5e1"/>')
        f.text(gx(t), y0 + h + 15, str(t), "s", "middle", px=True)
        f.text(x0 - 7, gy(t) + 4, str(t), "s", "end", px=True)
    p = " ".join(f"{gx(a / U):.1f},{gy(up(a) / U):.1f}" for a in np.linspace(A0, A1, 50))
    f.raw(f'<polyline points="{p}" fill="none" stroke="#c2410c" stroke-width="3"/>')
    for a, c in ((6, 8), (8, 6)):
        f.raw(f'<circle cx="{gx(a):.1f}" cy="{gy(c):.1f}" r="5" fill="#b91c1c"/>')
        f.text(gx(a) + 9, gy(c) - 7, f"가로 {a}, 세로 {c}", "s", "start", px=True)
    f.text(x0 + w / 2, y0 + h + 34, "가로 막대가 가리키는 눈금", "s", "middle", px=True)
    f.text(x0 - 22, y0 - 10, "세로 막대가 가리키는 눈금", "s", "start", px=True)


def draw_assembly():
    f = K.Fig(1400, 940)
    f.text(20, 28, f"{NO:03d} {NAME} — 눕힌 뒤판을 위에서 내려다본 모습", "h", "start", px=True)
    f.text(20, 48, "가로 6칸, 세로 8칸일 때예요. 파란 가로 막대를 모으면 초록 세로 막대가 벌어져요", "s", "start", px=True)
    s = 2.65
    f.at(480 - O[0] * s, 500 + O[1] * s, s)
    f.path(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.2)
    for c, j in itertools.product(K.COLS, range(1, K.ROWS + 1)):
        f.path(Point(*K.hole(f"{c}{j}")).buffer(K.FIT_D / 2, 16), "#fff8ec", "#b08d5c", 0.7)
    for gs in plan_items(A_ASM).values():
        for g, c in gs:
            f.path(g, *c, 0.9, 0.96)
    P = pins(A_ASM)
    f.label(O[0] - A_ASM - KX, O[1] + W_G - 2, O[0] - 128, O[1] + 52, "잘록한 손잡이", "middle")
    f.label(O[0] + P["C"][0] + 5, O[1] + P["C"][1] + LEN["C"] - 6, O[0] + 60, O[1] + 124, "세로 막대", "start")
    f.label(O[0] + A_ASM + 86, O[1] + 6, O[0] + 122, O[1] + 52, "가로 막대", "middle")
    f.label(O[0] - A_ASM / 2 - 5, O[1] - P["C"][1] / 2 - 5, O[0] - 72, O[1] - 98, "마름모의 변", "end")
    f.label(O[0] + A_ASM + 30, O[1] - 8, O[0] + 72, O[1] - 98, "덮개", "start")
    f.label(O[0] - 110, O[1] - 25, O[0] - 122, O[1] - 60, "받침판", "middle")
    panel(f, 930, 80, 215, 215, 0.6, A0, "모으면 홀쭉해져요")
    panel(f, 1165, 80, 215, 215, 0.6, A1, "벌리면 납작해져요")
    f.text(930, 352, "가로 눈금과 세로 눈금의 관계", "t", "start", px=True)
    curve_graph(f, 975, 392, 380, 300)
    K.notes(f, 765, ["● 색칠한 띠: 가로를 똑같이 한 칸 모아도 세로가 늘어나는", "   양은 달라요. 납작할 때(초록 띠)가 더 많이 늘어나요.",
                     "● 막대에 새긴 줄(빨강)이 가리키는 수를 읽어요.", "● 네 막대가 끝까지 가면 받침판 가운데의 턱에 닿아 멈춰요."], x=930)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1400, 980)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)

    def show(m, cx, cy, s, title, lines=(), marks=None):
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 14, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(0.4, b[5] - 0.2, 2.6):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.6, 0.9)
        if marks is not None:
            g.path(marks, "#334155", "none", 0.5)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate(lines):
            g.text(cx, cy + hh * s + 46 + 15 * i, tx, "s", "middle", px=True)

    n = {p["file"]: p["count"] for p in PARTS}
    show(base_make(), 370, 420, 2.55, "받침판", [f"두께 {ZT:g}, 안내 홈 깊이 {ZT - ZF:g}, 새긴 눈금 깊이 0.6"], scale_marks())
    show(roda_make(), 1040, 140, 3.2, f"가로 막대({n['273-rod-a.stl']}개 뽑아요)", [f"폭 {2 * WB['A']:g}, 핀 지름 {2 * RP:g}, 막대 두께 {ZR1 - ZR0:.1f}"])
    show(rodc_make(), 1040, 370, 3.2, f"세로 막대({n['273-rod-c.stl']}개 뽑아요)", [f"폭 {2 * WB['C']:g}, 핀 지름 {2 * RP:g}, 막대 두께 {ZR1 - ZR0:.1f}"])
    show(link_make(), 900, 620, 3.4, f"마름모의 변({n['273-link.stl']}개 뽑아요)", [f"두께 {T1:g}, 구멍 사이 {L:g}, 구멍 지름 {2 * (RP + CLR):.1f}"])
    show(cap_make(), 1200, 620, 3.4, f"덮개({n['273-cap.stl']}개 뽑아요)", [f"판 두께 {TC:g}, 꼬리까지 높이 {ZTOP - ZR1 - 0.3:.1f}"])
    K.notes(g, 860, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def sheet(fname, title, steps, note, per_row=3, pw=470):
    """공통 step_sheet 와 같은 꼴의 단계 그림. 받침판과 막대가 뒤판 밖으로 나오므로 뒤판 둘레까지 한 칸에 다 들어가게 넓게 봄"""
    hw, hh = LEN["A"] + A1 + 4.0, HC + 16.0                                   # 한 칸에 보이는 반폭과 반높이 mm(마름모의 가운데에서)
    sc = (pw - 12) / (2 * hw)
    bh = 2 * hh * sc
    caps = [K._wrap(st["cap"], int((pw - 16) / 11.5)) for st in steps]
    rows_ = [range(r, min(len(steps), r + per_row)) for r in range(0, len(steps), per_row)]
    phs = [34 + bh + (70 if any("side" in steps[k] for k in ks) else 0) + max(len(caps[k]) for k in ks) * 15 + 14 for ks in rows_]
    f = K.Fig(per_row * pw + (per_row + 1) * 12, 60 + sum(h + 12 for h in phs) + 8)
    f.text(16, 28, title, "h", "start", px=True)
    f.text(16, 48, note, "s", "start", px=True)
    for k, st in enumerate(steps):
        r_ = k // per_row
        ph, px, py = phs[r_], 12 + (k % per_row) * (pw + 12), 60 + sum(h + 12 for h in phs[:r_])
        f.raw(f'<rect x="{px}" y="{py}" width="{pw}" height="{ph}" rx="10" fill="#f8fafc" stroke="#cbd5e1"/>')
        f.at(px + pw / 2 - O[0] * sc, py + 30 + bh / 2 + O[1] * sc, sc)
        f.path(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
        for c, j in itertools.product(K.COLS, range(1, K.ROWS + 1)):
            f.path(Point(*K.hole(f"{c}{j}")).buffer(K.FIT_D / 2, 16), "#fff8ec", "#b08d5c", 0.5)
        for g in st.get("old", []):
            f.path(g, K.STEP_OLD_FILL, K.STEP_OLD_LINE, 0.9)
        for h in st.get("sk_old", []):
            f.path(Point(*K.hole(h)).buffer(SKR, 16), "#e7d6b8", "#a08660", 0.7)
        for g in st.get("new", []):
            f.printed(g, 0.95)
        for h in st.get("sk", []):
            x, y = K.hole(h)
            f.path(Point(x, y).buffer(SKR + 0.4, 24), "#c8a165", "#6b4f2a", 1.0)
            q = f.xy(x, y)
            f.raw(f'<text x="{q[0]:.1f}" y="{q[1] - 6:.1f}" text-anchor="middle" font-size="10.5" font-weight="bold" fill="#1d4ed8" stroke="#fff" stroke-width="2.6" paint-order="stroke">{h}</text>')
        for q in st.get("arrows", []):
            f.line(*q, "arr", False, True)
        for x, y, t in st.get("text", []):
            f.text(x, y, t, "s")
        f.raw(f'<circle cx="{px + 18}" cy="{py + 17}" r="11" fill="#2563eb"/><text x="{px + 18}" y="{py + 21.5}" text-anchor="middle" font-size="13" font-weight="bold" fill="#fff">{k + 1}</text>')
        yy = py + 34 + bh
        if "side" in st:                              # 받침 꼬치 하나의 옆모습(책상이 아래)
            u, x0, y0 = 3.2, px + 200, yy + 58
            for lab, z0, z1, c in (("뒤판", -K.BOARD_T, 0.0, "#e8d3b0"), ("받침판", 0.0, ZT, "#f59e0b")):
                f.raw(f'<rect x="{x0}" y="{y0 - (z1 + K.BOARD_T) * u:.1f}" width="90" height="{(z1 - z0) * u:.1f}" fill="{c}" stroke="#6b4f2a" stroke-width="0.8"/>')
                f.text(x0 + 98, y0 - ((z0 + z1) / 2 + K.BOARD_T) * u + 4, lab, "s", "start", px=True)
            f.raw(f'<rect x="{x0 + 45 - SKR * u:.1f}" y="{y0 - SK_AN * u:.1f}" width="{2 * SKR * u:.1f}" height="{SK_AN * u:.1f}" fill="#d9b47a" stroke="#6b4f2a"/><line x1="{x0 - 14}" y1="{y0}" x2="{x0 + 104}" y2="{y0}" stroke="#475569" stroke-width="2"/>')
            f.text(x0 - 20, y0 - 24, "꼬치 하나를 옆에서 본 모습", "s", "end", px=True)
            f.text(x0 - 20, y0 + 3, "책상", "s", "end", px=True)
        yc = py + ph - 14 - (max(len(caps[j]) for j in rows_[r_]) - 1) * 15
        for n, line in enumerate(caps[k]):
            f.raw(f'<text x="{px + 10}" y="{yc + 15 * n:.1f}" font-size="12.5" fill="#16202e">{line}</text>')
    return f.save(fname, title)


def draw_steps():
    q, T, hs = plan_items(A_ASM), GUIDE["steps"], list(H_B)
    only = lambda *ks: [g for k in ks for g, c in q[k][:2 if k == "받침판" else 4]]                  # noqa: E731
    base, rods = only("받침판"), only(*(NM[k] for k in "ABCD"))
    l1, l2 = only(NM["AC"], NM["BD"]), only(NM["CB"], NM["DA"])
    caps, pegs = only(*(f"{NM[k]}의 덮개" for k in "ABCD")), only(*(f"{NM[k]}의 막는 꼬치" for k in "ABCD"))

    def go(r0, r1, ks="ABCD", side=0.0):
        """막대마다 가운데에서 r0 떨어진 데서 r1 까지 화살표"""
        out = []
        for k in ks:
            t = TURN[k] * DEG
            p = [(-math.cos(t) * v - math.sin(t) * side + O[0], -math.sin(t) * v + math.cos(t) * side + O[1]) for v in (r0, r1)]
            out.append((*p[0], *p[1]))
        return out
    a = A_ASM
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], text=[(0, 92, "뒤판을 책상에 눕혀요"), (0, 80, "(위에서 내려다본 모습)")]),
        dict(cap=T[2], new=base, sk=hs, side=True),
        dict(cap=T[3], new=rods, old=base, sk_old=hs, arrows=go(132, 108, "AB") + go(116, 92, "CD")),
        dict(cap=T[4], new=l1, old=base + rods, sk_old=hs),
        dict(cap=T[5], new=l2, old=base + rods + l1, sk_old=hs),
        dict(cap=T[6], new=caps, old=base + rods + l1 + l2, sk_old=hs, arrows=go(a + 106, a + 80, "AB") + go(up(a) + 92, up(a) + 74, "CD")),
        dict(cap=T[7], new=pegs, old=base + rods + l1 + l2 + caps, sk_old=hs),
        dict(cap=T[8], old=base + rods + l1 + l2 + caps + pegs, sk_old=hs, arrows=go(a + 122, a + 100, "AB") + go(62, 82, "CD", -24)),
    ]
    return sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps,
                 "주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 눕힌 뒤판을 위에서 본 모습이에요.")


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    # 눕힌 뒤판을 위에서 내려다본 꼴로 봄. 받침판이 뒤판 아래로 나와 바닥판 자리와 겹치므로, 그림은 바닥판을 뺀 무대로 찍음
    on = lambda d: {k: m.translate((float(O[0]), float(O[1]), 0.0)) for k, m in d.items()}      # noqa: E731  뒤판 좌표로
    T, mv, st = GUIDE["steps"], on(movers(A_ASM)), on(statics())
    pr = lambda f_, m: dict(kind="print", file=f"{NO}-{f_}.stl", solid=m)     # noqa: E731
    sk = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)          # noqa: E731
    return dict(turn=0, view=dict(az=0, el=12, zoom=1.3, dy=0.035), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[]),
        dict(text=T[2], add=[pr("base", st["받침판"]), *(sk(SK_AN, h, st[f"받침 꼬치 {h}"]) for h in H_B)]),
        dict(text=T[3], add=[pr("rod-a" if KIND[k] == "A" else "rod-c", mv[NM[k]]) for k in "ABCD"]),
        dict(text=T[4], add=[pr("link", mv[NM[k]]) for k in ("AC", "BD")]),
        dict(text=T[5], add=[pr("link", mv[NM[k]]) for k in ("CB", "DA")]),
        dict(text=T[6], add=[pr("cap", mv[f"{NM[k]}의 덮개"]) for k in "ABCD"]),
        dict(text=T[7], add=[sk(SK_CR, "", mv[f"{NM[k]}의 막는 꼬치"]) for k in "ABCD"]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
