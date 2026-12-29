# 317 복합 막대 보상 진자 — 출력만으로 만들기
# 추 M 을 쥐고 아래로 내리면(더워져 막대가 늘어난 셈) 두 팔이 막대판의 받침 핀에 걸려 시소처럼 돌아 양 끝의 작은 추 W 가 올라가고(복합 막대가 위로 휜 셈), 합친 무게 중심의 높이가 받침판의 고정 표시선에 그대로 있는 것을 본다.
# 원본(src/mm507/models/m317.ts, docs/mm507-sheets/317.md)과 다르게 한 것(까닭은 GUIDE.simplify): 열 대신 손으로 움직임, 늘어나고 휘는 길이를 더 크게, 막대가 휘는 대신 처음부터 조금 휜 두 팔이 돎, 두 띠는 금을 새겨 나눔.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 추 M 과 팔의 좌표는 팔의 축이 원점. 각은 반시계가 +. 온도 자세 a: 빼기 A 면 차가움, A 면 더움(팔이 든 각).
import base64
import io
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
from shapely.ops import unary_union

if __name__ == "__main__":                            # 검사에서 셈을 나눠 돌릴 때
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402
import checks_fe as CFE
import checks_plate as XP  # noqa: E402


def _one_thread():
    """일꾼으로 불렸을 때 입체 셈(manifold)이 실 하나로만 돌게: 처음 셈할 때 보이는 코어 수로 실의 수가 정해지므로, 잠깐 코어 하나만 보이게 하고 한 번 셈한 뒤 되돌림. 값은 그대로이고 헛도는 CPU 만 줄어듦"""
    if sys.platform != "win32":
        return
    import ctypes
    k = ctypes.WinDLL("kernel32")
    k.GetCurrentProcess.restype = ctypes.c_void_p
    a, b = ctypes.c_size_t(), ctypes.c_size_t()
    h = ctypes.c_void_p(k.GetCurrentProcess())
    if k.GetProcessAffinityMask(h, ctypes.byref(a), ctypes.byref(b)) and k.SetProcessAffinityMask(h, ctypes.c_size_t(a.value & -a.value)):
        try:
            _ = (mf.Manifold.sphere(9.0, 256) - mf.Manifold.sphere(9.0, 256).translate((3.0, 1.0, 0.0))).volume()
        finally:                                      # 셈이 잘못되어도 코어를 꼭 되돌림
            k.SetProcessAffinityMask(h, a)


if sys.argv[1:2] == ["--job"]:
    _one_thread()
NO = 317
NAME = "복합 막대 보상 진자"
MODEL = "m317"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k317.ts K317, 모델 단위) ═════════════════
OR_LC, OR_DLC, OR_DW, OR_AMP = 1.30, 0.05, 0.15, 2.5   # 매달림에서 C 까지, 늘어남, 추 W 가 C 에서 볼 때 오른 길이, 흔들리는 각

# ═════════════════ 움직임 ═════════════════
B, HD, SW, PX = 27.7, -3.0, 77.0, 10.0                # 팔의 코끝에서 받침 핀까지 옆으로, 핀이 코끝보다 낮은 만큼(빼기면 높음), 추 W 의 가운데까지(막대를 따라), 진자 가운데에서 코끝까지
A = 8.7                                               # 팔이 가운데 자세에서 위아래로 도는 각
YB, T0, T1 = 24.0, 8.0, 18.0                          # 막대가 코끝보다 높은 만큼, 막대 가운데선이 코끝과 추에서 기운 각
CL = 0.62                                             # 도는 것·미끄러지는 것의 틈(한쪽): 두 부품이 저마다 0.3 통통해도 안 끼게
RP, RN, HN = 5.6, 3.0, 5.5                            # 받침 핀의 반지름, 코끝 위아래의 둥근 반지름, 코끝의 반 높이
HB, RKN = 9.5, 10.5                                   # 막대(두 띠를 합친 것)의 반 높이, 받침 핀 구멍 둘레의 반지름
WW, WH, WD = 14.0, 20.5, -9.0                                   # 추 W 의 반 길이(막대를 따라), 반 높이
SE, Q_ST = 87.0, 43.0                                 # 막대의 끝, 두 띠의 금이 시작하는 자리
F_P, R_PB = 2.0, 2.3                                  # 받침 핀 뿌리의 둥글림, 그 속의 구멍(둘레의 벽만으로 속까지 차게)
S = (0.0, 172.0)                                      # 진자가 흔들리는 가운데
RHB, RHO, RAX, F_AX = 11.0, 16.5, 10.3, 3.0            # 매다는 고리의 구멍, 바깥, 받침판 축의 반지름, 축 뿌리의 둥글림
S_AX = S[1] + (RHB - RAX)
YP = 94.0                                             # 받침 핀의 높이(쉬는 진자)

# ═════════════════ 앞뒤 자리 ═════════════════
ZB = 7.0                                              # 받침판
ZM0 = 2.5                                             # 추 M 의 뒤
ZS = 13.8                                             # 추 M 을 막대에 묶는 꼬치
ZR0, ZR1, ZRT = 16.8, 26.8, 31.6                      # 막대판의 뒤, 핀이 선 자리의 앞, 위아래 굵은 막대의 앞
ZA0, ZA1 = 27.2, 40.6                                 # 두 팔
NSL, ZWF = 5, 59.8                                    # 추 W 속의 가는 틈의 수, 추 W 의 앞
ZF0, ZF1 = 41.0, 49.2                                 # 추 M 의 앞판
ZAH = 40.0                                            # 화살촉의 앞
SK_B, SK_C, SK_L = 15, 30, 55                         # 받침, 축, 아래 턱과 추 M 의 꼬치

# ═════════════════ 추 M ═════════════════
XC, XCU, YCT = 61.0, 46.0, 55.0                                  # 둔덕(앞판)의 반 폭, 위
YW, XWA = -20.0, 41.0                                 # 둔덕과 종 사이의 잘록한 자리
XM, YMB = 46.0, -47.0                                 # 종의 반 폭, 바닥
WR, WT = 20.0, 5.0                                              # 막대의 반 폭
XSL = 28.6                                            # 뒤쪽 통의 반 폭
NSM, ZMW = 4, 21.0                                    # 종의 살 속에 낸 가는 틈의 수(한쪽), 종의 양옆 살의 뒤(가운데 통만 뒤로 깊음)
YMR, YMT = -47.0, 53.4                                # 뒤쪽 통의 바닥과 위(받침판의 창 안에 들게 종보다 짧음)
YS1, YS2 = 44.4, -40.5                                # 두 꼬치의 높이(M 좌표)
SLIT, SLE = 2.0, 8.2                                  # 추 M 의 꼬치 구멍을 뒤로 늘인 틈의 폭, 꼬치 가운데에서 틈의 뾰족한 지붕 끝까지
RCN = 6.0                                            # 받침판의 창 속에 드는 두께에서 추 M 통의 위 두 모서리 둥글림
YKN = -34.0                                           # 추 M 을 쥐는 높이(글자 M 이 있는 자리)


def pol(r, a, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG))


def circ(r, c=(0.0, 0.0), n=128):
    return Point(*c).buffer(r, n // 4)


def rot(g, a, c=(0.0, 0.0)):
    return affinity.rotate(g, a, origin=c)


def shift(g, c):
    return affinity.translate(g, *c)


def big(g):
    return max(getattr(g, "geoms", [g]), key=lambda q: q.area)


def tf(m, ex, ey, ez, o=(0.0, 0.0, 0.0)):
    """입체의 세 축이 ex, ey, ez 로, 원점이 o 로"""
    return m.transform([[float(ex[i]), float(ey[i]), float(ez[i]), float(o[i])] for i in range(3)])


def ring_(prof, c=(0.0, 0.0), n=128):
    """[(반지름, 높이)] 옆모습을 세운 축으로 한 바퀴 돌린 고리"""
    return K.CM.cross_section(Polygon(prof)).revolve(n).translate((*c, 0.0))


def tear(r, n=64):
    """+y 쪽이 45도로 뾰족한 구멍. 뾰족한 끝은 그대로(둥글리면 45도 넘게 뜸)"""
    h = r / math.sqrt(2)
    return unary_union([circ(r, n=n), Polygon([(-h, h), (0, 2 * h), (h, h), (0, 0)])])


def eye_hole():
    """추 M 의 꼬치 구멍(+y 가 뒤): 꼬치를 붙드는 두 비스듬한 면 사이로 틈을 늘여, 뾰족한 지붕 끝을 꼬치가 벌리는 자리에서 멀리 보냄"""
    w = SLIT / 2
    return unary_union([tear(K.FIT_D / 2), Polygon([(-w, 0.0), (w, 0.0), (w, SLE - w), (0.0, SLE), (-w, SLE - w)])])


def bore(r, a, b, d, up=1):
    """눕힌 구멍: 점 a 에서 b 까지 가로로("x" 또는 "y"), 뾰족한 쪽이 up 이면 앞"""
    q = K.prism(tear(r), 0.0, math.dist(a, b))
    if d == "x":
        return tf(q, (0, up, 0), (0, 0, up), (1, 0, 0), a)
    return tf(q, (up, 0, 0), (0, 0, up), (0, -1, 0), a)


def vee(p, q, w, z, up=1, d=None):
    """점 p 에서 q 까지 45도로 판 금(폭 w)을 낼 칼. z: 겉면의 앞뒤 자리, up 1 이면 앞면, 빼기 1 이면 뒷면"""
    n = math.dist(p, q)
    u = ((q[0] - p[0]) / n, (q[1] - p[1]) / n)
    g = Polygon([(-w / 2 - 0.5, 0.5), (0.0, 0.0 - w / 2), (w / 2 + 0.5, 0.5)])
    return tf(K.prism(g, 0.0, n), (0.0 - u[1] * up, u[0] * up, 0), (0, 0, up), (u[0], u[1], 0), (p[0], p[1], z))


def sk(c, z0, z1):
    return K.prism(circ(K.SKEWER_D / 2, c, 32), z0, z1)


def sk_side(a, n, d):
    """점 a 에서 +x 나 빼기 y 쪽으로 누운 꼬치"""
    q = K.prism(circ(K.SKEWER_D / 2, n=32), 0.0, n)
    return tf(q, (0, 1, 0), (0, 0, 1), (1, 0, 0), a) if d == "x" else tf(q, (1, 0, 0), (0, 0, 1), (0, -1, 0), a)


def clean(m):
    """한 평면의 자잘한 세모를 합쳐 STL 로 적어도 물샐틈없게"""
    for tol in (0.001, 0.002, 0.004, 0.008, 0.012, 0.016, 0.02, 0.03, 0.04):
        q = m.as_original().simplify(tol)
        if X.watertight(q):
            return q
    return m


def flat_make(m):
    b = m.bounding_box()
    return clean(m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2])))


def face_down(m):
    """앞면이 바닥에 오는 뽑는 자세"""
    return flat_make(m.rotate((180.0, 0.0, 0.0)))


def soft_(g, r):
    """모든 모서리를 r 로 둥글림"""
    return g.buffer(0.0 - r).buffer(2 * r).buffer(0.0 - r)


def arm_line(q):
    """막대 가운데선의 점(팔의 좌표, 축이 원점): (x, y, 기운 각 도)"""
    k = (T1 - T0) * DEG / SW
    a = T0 * DEG + k * q
    return (math.sin(a) - math.sin(T0 * DEG)) / k, YB + (math.cos(T0 * DEG) - math.cos(a)) / k, a / DEG


def band(lo, hi, q0, q1, n=60):
    """가운데선에서 위로 lo~hi, 길이 q0~q1 의 띠"""
    P = [arm_line(q) for q in np.linspace(q0, q1, n + 1)]
    f = lambda h: [(x - h * math.sin(a * DEG), y + h * math.cos(a * DEG)) for x, y, a in P]      # noqa: E731
    return Polygon(f(hi) + f(lo)[::-1])


def w_box(e=0.0):
    x, y, a = arm_line(SW)
    return shift(rot(soft_(box(-WW, -WH - WD, WW, WH - WD), 2.5).buffer(e), a), (x, y))


def nose(e=0.0):
    """팔의 안쪽 끝(코끝): 위아래가 둥글고 추 M 의 가로 홈에 듦"""
    return unary_union([circ(RN, (0.0, HN - RN)), circ(RN, (0.0, RN - HN))]).convex_hull.buffer(e)


def arm_out(e=0.0):
    """오른팔의 바깥 윤곽(코끝의 가운데가 원점)"""
    neck = unary_union([circ(5.0, (6.0, 0.0)), circ(RKN, (B, 0.0 - HD))]).convex_hull
    g = unary_union([neck, unary_union([circ(RKN, (B, 0.0 - HD)), band(-HB, HB, 28.0, 34.0)]).convex_hull, band(-HB, HB, 28.0, SE)]).buffer(10.0).buffer(-10.0)
    g = unary_union([g, w_box()])
    g = g.buffer(2.0).buffer(-3.5).buffer(1.5)
    return unary_union([g, nose()]).buffer(1.5).buffer(-1.5).buffer(e)


def arm_hole(e=0.0):
    return circ(RP + CL + e, (B, 0.0 - HD))


def arm_plan(e=0.0):
    return arm_out(e).difference(arm_hole(-e))


@lru_cache(None)
def arm_make(side=1):
    """팔 하나(z 0 이 뒷면, 축이 원점). side 가 빼기 1 이면 거울로 비춘 왼팔"""
    if side < 0:
        return arm_make().mirror((1, 0, 0))
    t, tw = ZA1 - ZA0, ZWF - ZA0
    x, y, a = arm_line(SW)
    put = lambda q: q.rotate((0, 0, a)).translate((x, y, 0.0))                # noqa: E731
    m = K.prism(arm_plan(), 0.0, t) + put(K.prism(soft_(box(-WW, -WH - WD, WW, WH - WD), 2.5), t - 0.5, tw))
    for z, up in ((t, 1), (0.0, -1)):
        for g, c, d in ((arm_hole(), 1.7, 2.0),):                  # 구멍의 두 모서리를 비스듬히(핀 뿌리의 둥글림을 비켜 감)
            m = m - mf.Manifold.batch_hull([K.prism(g.buffer(c + 0.1), min(z, z + up * 0.1), max(z, z + up * 0.1)), K.prism(g, z - up * d - 0.01, z - up * d + 0.01)])
    for q0, q1 in ((Q_ST, SW - WW),):                         # 두 띠의 경계
        P = [arm_line(q)[:2] for q in np.linspace(q0, q1, 9 if q1 - q0 > 9 else 3)]
        for a0, b0 in zip(P, P[1:]):
            m = m - vee(a0, b0, 1.8, t, 1)
    for q in np.arange(Q_ST + 3.0, SW - WW - 1.5, 3.7):                         # 아래 띠에만 빗금
        P = band(-HB - 1, -3.8, q, q + 0.01, 1).exterior.coords[0], band(-HB - 1, -3.8, q - 3.0, q - 2.99, 1).exterior.coords[-2]
        m = m - vee(P[1], P[0], 1.3, t, 1)
    P = [shift(rot(Point(p[0], p[1] - WD), a), (x, y)).coords[0] for p in ((-8.0, 8.0), (-4.0, -8.0), (0.0, 4.0), (4.0, -8.0), (8.0, 8.0))]      # 글자 W
    for p, q in zip(P, P[1:]):
        m = m - vee(p, q, 2.2, tw, 1)
    for i in range(NSL):                                # 추 W 속의 가는 틈: 둘레마다 벽 4겹이 찍혀 추가 속까지 차서 무거움
        u = -WW + 2.0 + 0.25 + 1.0 + (2 * WW - 6.5) * i / max(NSL - 1, 1)
        m = m - put(K.prism(box(u - 0.25, 3.2 - WH - WD, u + 0.25, WH - WD - 3.2), -1.0, tw - 2.7) + mf.Manifold.batch_hull([K.prism(box(u - w, 3.2 - WH - WD, u + w, WH - WD - 3.2), tw - z - 0.01, tw - z) for w, z in ((0.25, 2.7), (0.0015, 2.35))]))
    return m


def arm_org(a, kp=CL, y=0.0):
    """a 도 든 팔의 코끝 가운데 (옆으로 PX 에서 비킨 길이, 높이). 팔의 구멍이 핀 위에 틈 kp 만큼 내려앉음"""
    c, s = np.cos(np.asarray(a) * DEG), np.sin(np.asarray(a) * DEG)
    return B - (B * c + HD * s), YP + y - kp - B * s + HD * c


def arm_pose(a, lift=0.02):
    """가운데 자세에서 a 도 든 자세: (코끝 가운데의 높이, 추 M 의 원점 높이). 추 M 은 홈의 천장이 두 코끝의 위에 얹힘"""
    h = float(arm_org(a, CL - lift)[1])
    return h, h - (HN - RN) * (1 - math.cos(a * DEG)) - (CL - lift)


def arm_at(a, side=1, lift=0.02, up=0.0):
    return arm_make(side).rotate((0, 0, side * a)).translate((side * (PX + float(arm_org(a)[0])), arm_pose(a, lift)[0] + up, ZA0))


# ═════════════════ 추 M(축이 원점) ═════════════════
def sweep(e=0.0, k=1.0):
    """두 팔이 M 의 앞판 뒤에서 쓸고 지나가는 자리(M 좌표)"""
    gs = [shift(rot(arm_out(e), float(a)), (PX + float(arm_org(a)[0]), arm_pose(a, 0.0)[0] - arm_pose(a, 0.0)[1])) for a in np.linspace(-A * k, A * k, 23)]
    g = unary_union(gs)
    return unary_union([g, affinity.scale(g, -1, 1, origin=(0, 0))])


XST, XSU = 57.2, 42.0                                 # 아래와 위 멈춤 자리의 안쪽 끝(가운데에서 옆으로): 팔의 가장자리가 거의 눕는 데
XF, XCL = PX + 5.0, PX + 5.0                           # 코끝이 스치는 홈의 바닥과 천장이 곧은 데까지(가운데에서 옆으로)


@lru_cache(None)
def cavity():
    """두 팔이 드나드는 방: 가운데는 두 코끝이 드는 곧은 가로 홈(위아래 틈 CL), 멈춤 자리(가운데에서 옆으로 아래는 XST, 위는 XSU 밖)는 팔이 지나는 자리와 꼭 같고 나머지는 0.5 넓음"""
    g = sweep()
    wide = g.buffer(0.5).intersection(unary_union([box(-XSU, -99, XSU, 99), box(-XST, -99, XST, 24.0), box(XC - 2.0, -99, 99, 99), box(-99, -99, 2.0 - XC, 99)]))
    g = unary_union([wide, g]).buffer(0.03).difference(unary_union([box(-XF, -99, XF, 0), box(-XCL, 0, XCL, 99)]))
    g = unary_union([g, box(-XCL - 0.1, 0.0 - HN - CL, XCL + 0.1, HN + CL).intersection(unary_union([box(-XF - 0.1, -99, XF + 0.1, 0.1), box(-99, 0, 99, 99)]))])
    return g.buffer(1.2).buffer(-1.2)


def m_plan(e=0.0):
    bell = [(-XWA, YW + 1), (XWA, YW + 1)]
    a = np.linspace(0, math.pi / 2, 13)
    r = [(XWA + (XM - XWA) * math.sin(q), YW - 14 * (1 - math.cos(q))) for q in a]
    g = Polygon(bell + r + [(XM, YMB), (-XM, YMB)] + [(-x, y) for x, y in r[::-1]])
    boss = unary_union([box(-XC, YW, XC, 14.0), Polygon([(-XC, 13.0), (XC, 13.0), (XC, 36.0), (XCU, YCT), (-XCU, YCT), (-XC, 36.0)])])
    return soft_(unary_union([g, boss]), 2.5).buffer(e)


REAR = box(-XSL, YMR, XSL, YMT).buffer(-3.0, cap_style="flat", join_style="mitre").buffer(3.0)      # 추 M 의 뒤쪽 통의 바깥(받침판의 창에 안 닿게 네 모서리를 둥글림)
HOLLOW = unary_union([box(-17.0, 17.0, 17.0, 47.0), box(-17.0, -43.0, 17.0, -14.0)]).buffer(-3.0).buffer(3.0)      # 추 M 의 가로 홈 위와 아래의 속을 비운 자리(M 좌표)
Y_CR = (-20.0, 26.0)                                   # 핀이 선 넓은 판의 아래, 위(핀에서)


@lru_cache(None)
def pocket():
    """막대판의 넓은 자리가 드나드는 방(M 좌표의 아래, 위)"""
    q = [YP - arm_pose(a)[1] for a in (-A, A)]
    return min(q) + Y_CR[0] - 1.0, max(q) + Y_CR[1] + 1.0


@lru_cache(None)
def bob_make():
    """추 M 과 둔덕이 한 몸(축이 원점, 앞뒤는 제자리)"""
    lo, hi = pocket()
    g = m_plan()
    m = K.prism(g.intersection(box(-99, -99, 99, YW - 0.3)), ZMW, ZF1) + K.prism(g.intersection(box(-99, YW - 1.0, 99, 99)), ZA0 - 0.4, ZF1) + K.prism(REAR.intersection(box(-XSL, YMR, XSL, lo)), ZM0, ZMW + 0.5) + K.prism(REAR.intersection(box(-XSL, hi, XSL, YMT)), ZM0, ZA0)
    for i in range(NSM):                              # 종의 양옆 살 속의 가는 틈: 둘레마다 벽 4겹이 찍혀 속까지 차서 무거움
        x = XSL + 2.6 + 3.2 * i
        q = g.intersection(box(x - 0.25, -99, x + 0.25, YW - 4.0)).buffer(-0.01)
        q = box(x - 0.25, q.bounds[1] + 3.2, x + 0.25, q.bounds[3] - 3.2)
        for k in (1, -1):
            m = m - K.prism(affinity.scale(q, k, 1, origin=(0, 0)), 0.0, ZF1 - 2.4)
    m = m - K.prism(cavity(), 0.0, ZF0) - K.prism(box(-99, lo, 99, hi), 0.0, ZA0 - 0.4) - K.prism(box(-99, lo, 99, 99).difference(box(-XSL, lo, XSL, 99)), 0.0, ZA0 - 0.4)
    m = m - K.prism(box(-WR - CL, -99, WR + CL, 99), 0.0, ZRT + 0.4)
    m = m - K.prism(box(KEY.bounds[0] - 0.8, KEY.bounds[1] - arm_pose(-A)[1] - 1.5, KEY.bounds[2] + 0.8, KEY.bounds[3] - arm_pose(A)[1] + 1.5), 0.0, ZRT + 3.6)      # 막대의 볼록한 턱이 드나드는 골
    m = m - K.prism(HOLLOW, 0.0, ZF0)                 # 가로 홈 위의 속을 비움: 속 채움이 달라도 무게가 덜 달라짐
    P = [(-9.0, YKN - 10.0), (-9.0, YKN + 10.0), (0.0, YKN - 4.0), (9.0, YKN + 10.0), (9.0, YKN - 10.0)]      # 글자 M
    for p, q in zip(P, P[1:]):
        m = m - vee(p, q, 2.6, ZF1, 1)
    m = m - vee((-24.0, YW + 1.0), (24.0, YW + 1.0), 2.0, ZF1, 1)      # 추 M 과 둔덕(두 팔을 문 자리)의 경계
    m = m - K.prism(box(-XSL - 1.0, YMT - 12.0, XSL + 1.0, YMT + 1.0).difference(box(-XSL, YMR, XSL, YMT).buffer(-RCN).buffer(RCN)), 0.0, ZB + 0.8)      # 받침판의 창 속에 드는 두께에서만 위의 두 모서리를 더 둥글려 창에 안 닿게
    for y in (YS1, YS2):
        m = m - tf(K.prism(eye_hole(), 0.0, 198.0), (0, -1, 0), (0, 0, -1), (1, 0, 0), (-99.0, y, ZS))
    return m


def bob_at(a, lift=0.02, up=0.0):
    return bob_make().translate((0.0, arm_pose(a, lift)[1] + up, 0.0))


# ═════════════════ 막대판(매달리는 막대와 두 받침 핀) ═════════════════
YUP = 13.0                                            # 위쪽 굵은 막대가 시작하는 높이(핀에서)
YTB = 11.0                                            # 막대의 아래 끝
XAH, XAR, HAR = 63.5, 72.0, 1.0                                  # 무게 중심 표시 화살촉의 끝, 그 반 높이
YG = 13.9                                            # 무게 중심 표시의 높이(핀에서)


def cross_plan():
    """핀이 선 넓은 판과 양옆의 화살촉(막대판 좌표: 핀의 높이가 0)"""
    r = [(45, Y_CR[1] - 5.0), (51, 15.0), (54, YG + 1.9), (66, YG + 1.9), (XAR, YG + HAR), (XAR, YG - HAR), (66, YG - 2.2), (53, YG - 6.0), (48, Y_CR[0] + 5.0)]
    c = Polygon(r + [(-x, y) for x, y in r[::-1]]).buffer(3).buffer(-4).buffer(1)
    c = c.union(box(-WR, -60, WR, 60)).buffer(5, 32).buffer(-5, 32)      # 막대와 만나는 네 안쪽 모서리의 둥글림
    return c.intersection(box(-99, Y_CR[0], 99, Y_CR[1]))


KEY = box(16.6, 57.0, 19.8, 65.0)                      # 막대 앞의 볼록한 턱: 추 M 을 거꾸로 얹으면 걸림


def bar_plan():
    """곧은 막대: 맨 아래 혀는 받침판의 두 옆벽 사이에 들어가게 좁음"""
    return Polygon([(-WT, YTB), (WT, YTB), (WT, 21.0), (WR, 36.0), (WR, 150.0), (WR - 9.0, 159.0), (9.0 - WR, 159.0), (-WR, 150.0), (-WR, 36.0), (-WT, 21.0)])


def rod_plan(e=0.0):
    g = unary_union([unary_union([bar_plan(), circ(RHO, S)]).buffer(4.0, 32).buffer(-4.0, 32), shift(cross_plan(), (0, YP))])
    return g.buffer(e).difference(circ(RHB - e, S))


@lru_cache(None)
def rod_make():
    m = K.prism(rod_plan().union(circ(RHB, S)), ZR0, ZR1)
    m = m + K.prism(unary_union([bar_plan().intersection(box(-99, YP + YUP, 99, 999)), circ(RHO, S)]).buffer(4.0, 32).buffer(-4.0, 32), ZR1 - 0.5, ZRT) + K.prism(bar_plan().intersection(box(-99, 0, 99, YP + Y_CR[0] - 4.0)), ZR1 - 0.5, ZRT) + K.prism(cross_plan().intersection(box(XAH, -99, 99, 99)).buffer(-0.01).buffer(0.01).union(affinity.scale(cross_plan().intersection(box(XAH, -99, 99, 99)), -1, 1, origin=(0, 0))), ZR1 - 0.5, ZAH).translate((0.0, YP, 0.0))
    m = m - K.prism(circ(RHB, S), 0, 99) - K.prism(box(-20, 0, 20, YTB + 12.0), ZR1, 99)
    m = m + K.prism(KEY, ZRT - 0.5, ZRT + 3.0)
    for k in (1, -1):
        f = [(RP + F_P * (1 - math.sin(q)), ZR1 + F_P * (1 - math.cos(q))) for q in np.linspace(0, math.pi / 2, 9)]
        m = m + ring_([(0.0, ZR1 - 0.5), (RP + F_P, ZR1 - 0.5), *f, (RP, ZA1 - 1.0), (RP - 0.8, ZA1 - 0.2), (0.0, ZA1 - 0.2)], (k * (PX + B), YP)) - K.prism(circ(R_PB, (k * (PX + B), YP)), ZR0 + 1.6, 99)
    return m


# ═════════════════ 받침판 ═════════════════
XW, YL, YLT = 6.8 + WT, 15.5, 21.5                    # 아래 턱의 두 옆벽 안쪽, 턱 꼬치의 높이, 옆벽의 위
ZL = ZR1 + 0.8 + 2.65                                 # 턱 꼬치
ZPC = ZRT + 0.8 + 2.65                                # 축을 가로지르는 꼬치
R_AB, TKW = 4.6, 10.0                                 # 매다는 축 속의 구멍, 옆벽의 두께
XP0, XP1, YP0, YP1, ZP = 93.5, 99.5, 97.0, 143.0, 24.6      # 팔 뒤를 받치는 세로 살
H_B = ["F1", "P1", "F5", "P5", "B8", "T8", "B11", "T11", "B14", "T14", "G8", "O8", "G14", "O14"]


def stand_plan(e=0.0):
    g = unary_union([box(-46, K.BASE_TOP + 0.3, 46, 166), box(-56, K.BASE_TOP + 0.3, 56, 68), box(-107, 82, 107, 158), circ(RAX + F_AX + 4.0, (0, S_AX))]).buffer(-5).buffer(5).buffer(8).buffer(-8)
    hs = [box(-34, 32.5, 34, 149.5)] + [soft_(Polygon([(k * 54, 113), (k * 82, 113), (k * 82, 142), (k * 54, 142)]), 4.0) for k in (1, -1)]
    return g.difference(unary_union([h.buffer(0.0 - r).buffer(r) for h, r in zip(hs, (12.0, 5.0, 5.0))])).buffer(e)


@lru_cache(None)
def stand_make():
    m = K.prism(stand_plan(), 0.0, ZB) - K.prism(unary_union([K.fit_hole(*K.hole(h)) for h in H_B]), -1, 30)
    c, r = (0.0, S_AX), K.FIT_D / 2
    top = ZPC + r * 1.42 + 2.2
    m = m + ring_([(R_AB, ZB - 0.5), (RAX + F_AX, ZB - 0.5), (RAX + F_AX, ZB), *((RAX + F_AX * (1 - math.sin(a)), ZB + F_AX * (1 - math.cos(a))) for a in np.linspace(0, math.pi / 2, 9)), (RAX, top), (R_AB, top)], c) - ring_([(0.0, -1.0), (R_AB, -1.0), (R_AB, 60.0), (0.0, 60.0)], c)
    m = m - bore(r, (-20.0, S_AX, ZPC), (20.0, S_AX, ZPC), "x")
    top = ZL + r * 1.42 + 2.2
    for k in (1, -1):
        a, b = sorted((k * XW, k * (XW + TKW)))
        w = box(a, K.BASE_TOP + 0.3, b, YLT)
        for d, z in ((3.0, 0.0), (1.7, 0.5), (0.8, 1.3), (0.2, 2.4), (0.0, 3.4)):      # 옆벽 뿌리의 둥글림
            m = m + K.prism(w.buffer(d).intersection(stand_plan()), ZB - 0.5, ZB + 0.01 + max(z, 0.02))
        m = m + K.prism(w, ZB - 0.5, top)
        a, b = sorted((k * XP0, k * XP1))
        m = m + K.prism(soft_(box(a, YP0, b, YP1), 1.5), ZB - 0.5, ZP)
    m = m - bore(r, (-40.0, YL, ZL), (40.0, YL, ZL), "x")
    for k in (1, -1):                                 # 고정 표시선
        m = m - vee((k * 75.5, YP + YG), (k * 92.5, YP + YG), 2.6, ZB)
    return m


# ═════════════════ 조립된 모습 ═════════════════
@lru_cache(None)
def statics():
    b = K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), -K.BOARD_T, 0.0) - K.prism(unary_union([circ(K.FIT_D / 2, K.hole(h), 64) for h in H_B]), -20, 20)
    d = {"뒤판": b, "바닥판": mf.Manifold.cube((240, K.BASE_TOP, 96)).translate((-120, 0, -33)), "받침판": stand_make()}
    d.update({f"꼬치 {h}": sk(K.hole(h), -K.BOARD_T, SK_B - K.BOARD_T) for h in H_B})
    d["축 꼬치"] = sk_side((-SK_C / 2, S_AX, ZPC), SK_C, "x")
    d["턱 꼬치"] = sk_side((-SK_L / 2, YL, ZL), SK_L, "x")
    return d


def movers(q, lift=0.02):
    """q: (온도 자세, 흔들린 각)"""
    c = (S[0], S[1] - 0.02, 0.0)
    P = {k: m.translate((0.0, 0.02, 0.0)) for k, m in parts_at(q[0], lift).items()}
    return P if not q[1] else {k: m.translate((0.0, -c[1], 0.0)).rotate((0, 0, q[1])).translate(c) for k, m in P.items()}


# ═════════════════ 끼임 ═════════════════
PSI = 3.1                                             # 진자가 멈춤에 닿을 때까지 흔들릴 수 있는 각보다 조금 큰 각


def nip_bodies(e):
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    r = K.SKEWER_D / 2
    rod = shift(rod_plan(e).union(circ(RHB, S)), (0.0, 0.0 - S[1]))
    arm, flip = arm_out(e), lambda g: affinity.scale(g, -1, 1, origin=(0, 0))      # noqa: E731
    room = m_plan(e).difference(cavity().buffer(-e))
    half = m_plan(e).intersection(box(-99, -99, 0.4, 99))      # 앞판 뒤의 방에서 가운데 너머 반쪽은 다른 팔의 허브가 차지함
    in_r, in_l = (big(unary_union([room, g]).buffer(-0.01).buffer(0.01)) for g in (half, flip(half)))
    bodies = {"옆벽과 꼬치": ("fix", fat(unary_union([box(XW, 0, XW + TKW, YLT), box(-XW - TKW, 0, -XW, YLT), box(-SK_L / 2, YL - r, SK_L / 2, YL + r)])), 32.0),
              "축과 꼬치": ("fix", fat(unary_union([circ(RAX, (0, S_AX)), box(-SK_C / 2, S_AX - r, SK_C / 2, S_AX + r)])), 36.0), "세로 살": ("fix", unary_union([box(k * (XP0 + XP1) / 2 - (XP1 - XP0) / 2, YP0, k * (XP0 + XP1) / 2 + (XP1 - XP0) / 2, YP1).buffer(e) for k in (1, -1)]), ZP),
              "바닥판": ("fix", box(-120, -40, 120, K.BASE_TOP), 63.0),
              "막대판": ("P", rod, ZRT), "둔덕 앞판과 종": ("M", m_plan(e), ZF1), "둔덕 속(오른팔 쪽)": ("M", in_r, ZF0), "둔덕 속(왼팔 쪽)": ("M", in_l, ZF0),
              "오른팔": ("R", arm, ZWF), "왼팔": ("L", flip(arm), ZWF)}
    return bodies


def nip_pose(a, e, psi=0.0):
    """온도 자세 a, 흔들린 각 psi 에서 무리마다의 자세. 윤곽이 e 통통하면 구멍과 핀, 홈과 코끝의 틈이 저마다 2e 줄어듦"""
    k = CL - 2 * e
    x, h = arm_org(a, k)
    x, h, m = PX + float(x), float(h), float(h) - (HN - RN) * (1 - math.cos(a * DEG)) - k
    c, s = math.cos(psi * DEG), math.sin(psi * DEG)
    at = lambda y, x=0.0: (S[0] + x * c - (y - S[1]) * s, S[1] + x * s + (y - S[1]) * c)      # noqa: E731
    return {"P": (psi, S), "M": (psi, at(m)), "R": (psi + a, at(h, x)), "L": (psi - a, at(h, -x))}


def nip_end(e, hot=True):
    """둘레가 e 통통할 때 멈춤에 닿는 각: 더움은 멈춤 자리의 안쪽 끝 XSU, 차가움은 XST 가 지레"""
    return A - math.degrees(2 * e / ((XSU if hot else XST) - PX))


@lru_cache(None)
def nip():
    paths = [X.Path("추 M 이나 팔을 밀어 온도를 바꿈", nip_pose, lambda e: 0.0 - nip_end(e, False), nip_end, "swing"),
             X.Path("진자를 흔듦", lambda p, e, t: nip_pose(t, e, p), 0.0 - PSI, PSI, "swing", same="축에 매달려 그냥 흔들림", hold=(0.0 - A, A, 3, "온도 자세"))]
    IN = ("둔덕 속(오른팔 쪽)", "둔덕 속(왼팔 쪽)")
    skip = {frozenset((a, "둔덕 앞판과 종")): "팔은 앞판 뒤에서 드나들고, 그 속의 벽과는 「둔덕 속」으로 셈" for a in ("오른팔", "왼팔")}
    skip.update({frozenset(("막대판", k)): "막대판은 앞판에 가려 「둔덕 앞판과 종」으로 셈" for k in IN})
    skip.update({frozenset(("오른팔", "왼팔")): "가운데에서 겹쳐 앞판에 가려짐", frozenset(("오른팔", IN[1])): "왼팔이 차지한 자리", frozenset(("왼팔", IN[0])): "오른팔이 차지한 자리"})
    play = {("P", "M", "R", "L"): [(0, RHB - RAX, 0), (0, RAX - RHB, 0)]}
    return X.Pinch(nip_bodies, paths, plays=play, skip=skip)


def bob_pins(y=0.0):
    return {"추 M 위 꼬치": sk_side((-SK_L / 2, YS1 + y, ZS), SK_L, "x"), "추 M 아래 꼬치": sk_side((-SK_L / 2, YS2 + y, ZS), SK_L, "x")}


def parts_at(a, lift=0.02):
    """쉬는 진자에서 온도 자세 a(빼기 A 차가움, A 더움)의 부품들"""
    y = arm_pose(a, lift)[1]
    return {"막대판": rod_make(), "추 M": bob_at(a, lift), "오른팔": arm_at(a, 1, lift), "왼팔": arm_at(a, -1, lift), **bob_pins(y)}


# ═════════════════ 무게 ═════════════════
RHO_G, RHO_W, G9 = 1.24e-3, 0.70e-3, 9.81e-3          # 플라스틱과 대나무 1 mm3 의 g, 1 g 의 무게 N


@lru_cache(None)
def heavy(name, fill=0.15, wall=X.WALL, skin=3):
    """벽과 위아래 껍데기(0.4 mm 의 몇 겹)는 꽉 차고 속은 fill 만큼 찰 때의 (무게 g, 무게 중심 셋). 제 좌표"""
    m, h = {"막대판": rod_make, "추 M": bob_make, "팔": arm_make}[name](), 0.4
    b, v = m.bounding_box(), np.zeros(4)
    zs = np.arange(b[2] + h / 2, b[5], h)
    gs = [K.D.man_slice(m, float(z)) for z in zs]
    for i, (z, g) in enumerate(zip(zs, gs)):
        if g.is_empty:
            continue
        deep = g.buffer(-wall)
        for j in [j for j in range(-skin, skin + 1) if j]:
            deep = deep.intersection(gs[i + j]) if 0 <= i + j < len(gs) else Polygon()
        for q, k in ((g, 1.0), (deep, fill - 1.0)):
            if not q.is_empty:
                v += h * k * q.area * np.array([1.0, q.centroid.x, q.centroid.y, z])
    return float(v[0]) * RHO_G, tuple(float(x) for x in v[1:] / v[0])


def weights(kw=()):
    """(추 M 쪽의 무게 g, 그 무게 중심의 높이(M 좌표), 팔 하나의 무게 g, 팔 무게 중심(팔 좌표 x, y))"""
    kw = dict(kw)
    m, c = heavy("추 M", **kw)
    s = [math.pi * K.SKEWER_D ** 2 / 4 * n * RHO_W for n in (SK_L, SK_L)]
    q = m + sum(s)
    w, e = heavy("팔", **kw)
    return q, (m * c[1] + s[0] * YS1 + s[1] * YS2) / q, w, e[:2]


def cog(a, W=None, lift=0.0, fm=1.0, fw=1.0):
    """온도 자세 a 에서 추 M 과 두 팔을 합친 무게 중심의 높이(받침 핀에서). fm, fw: 추 M 과 팔의 무게 오차(몇 배)"""
    q, y, w, (x, z) = W or weights()
    q, w = q * fm, w * fw
    h, c = arm_pose(a, lift)
    r = a * DEG
    return (q * (c + y) + 2 * w * (h + x * math.sin(r) + z * math.cos(r))) / (q + 2 * w) - YP


# ═════════════════ 부러지지 않음: 평평한 조각과 판 ═════════════════
H50 = X.HOLD


def turn_(v, a):
    c, s = math.cos(a * DEG), math.sin(a * DEG)
    return np.array([c * v[0] - s * v[1], s * v[0] + c * v[1]])


XSTOP = {False: (XST - PX, XC - 2.0 - PX), True: (XSU - PX, XCU - PX)}                     # 멈춤이 닿을 수 있는 자리의 안쪽 끝과 바깥 끝(팔의 축에서)


def edge_at(x, up, a):
    """팔을 a 도 든 자세에서 축에서 옆으로 x 인 자리의 (위나 아래 가장자리의 점, 팔 속으로 향하는 방향)"""
    g = rot(arm_out(), a)
    f = lambda q: g.intersection(box(q - 0.01, -99, q + 0.01, 99)).bounds[3 if up else 1]      # noqa: E731
    y, d = f(x), (f(x + 1) - f(x - 1)) / 2
    n = np.array([d, -1.0]) if up else np.array([0.0 - d, 1.0])
    return np.array([x, y]), n / np.linalg.norm(n)


def stuck(hot, xc, xt=SW + WW - 3.0):
    """멈춤에 닿은 채 팔 끝을 50 뉴턴으로 더 밀 때(차가움에서 아래로, 더움에서 위로) 팔에 걸리는 네 힘. xc: 멈춤이 닿는 자리(코끝에서 옆으로).
    추 M 은 막대를 따라서만 움직이므로 멈춤과 홈이 M 에 주는 위아래 힘이 서로 비김. 돌려줌 [(자리, 힘)] 팔 끝, 멈춤, 코끝, 핀(놓인 자세의 좌표)"""
    a, s = (A, 1.0) if hot else (0.0 - A, -1.0)
    T, f = turn_(arm_line(xt)[:2], a), np.array([0.0, s * H50])
    C, n = edge_at(xc, hot, a)
    Q = turn_((B, 0.0 - HD), a)
    up = 1.0 if n[1] > 0 else -1.0                    # 멈춤이 팔을 위로 밀면 M 은 아래로 밀리니 홈의 천장이 코끝을 아래로 누름
    E = turn_((0.0, up * (HN - RN)), a) + np.array([0.0, up * RN])
    cr = lambda p, v: float(p[0] * v[1] - p[1] * v[0])      # noqa: E731
    e = np.array([0.0, 0.0 - n[1]])
    N = 0.0 - cr(T - Q, f) / (cr(C - Q, n) + cr(E - Q, e))
    return a, [(T, f), (C, n * N), (E, e * N), (Q, 0.0 - f - n * N - e * N)]


def fe_arm(hot, xc):
    a, L = stuck(hot, xc)
    b = [(turn_(p, -a), turn_(v, -a)) for p, v in L]
    ld = [("edge", tuple(p), tuple(v), r) for (p, v), r in zip(b[:3], (3.0, 3.0, 2.0))] + [("bore", (B, 0.0 - HD), tuple(b[3][1]), RP + CL)]
    t = lambda x, y: np.where(np.hypot(x, y) > Q_ST, ZA1 - ZA0 - 0.9, ZA1 - ZA0)      # noqa: E731  두 띠의 금을 새긴 데는 그 깊이만큼 얇게
    return X.plane_fe(arm_plan(), ld, [], t, cells=8000)


XE = XC - 1.0 - PX                                        # 앞판의 옆 끝(팔의 축에서)


def plate_end(a):
    """온도 자세 a 에서 팔의 가운데선이 추 M 의 앞판 밖으로 나가는 자리(막대를 따라 잰 길이)"""
    g, o = m_plan(-1.0), (PX + float(arm_org(a)[0]), arm_pose(a, 0.0)[0] - arm_pose(a, 0.0)[1])
    return max(q for q in np.arange(24.0, 60.0, 0.25) if g.contains(Point(*(turn_(arm_line(q)[:2], a) + o))))


def fe_arm_pull(a=0.0):
    """온도 자세 a 에서 팔 끝을 앞으로 당길 때(뒤로 밀 때는 거꾸로): 앞판의 옆 끝과 코끝의 뒤가 버팀"""
    q = plate_end(a)
    p, b = np.array(arm_line(q)[:2]), arm_line(q)[2] * DEG
    n = np.array([-math.sin(b), math.cos(b)]) * (HB - 0.6)
    lines = [("받침", LineString([p - n, p + n])), ("받침", LineString([(-1.5, -3.5), (-1.5, 3.5)]))]
    return XP.plate_fe(arm_out(), [arm_hole()], [(None, ZA1 - ZA0), (band(-HB - 1, HB + 1, Q_ST, SW - WW), ZA1 - ZA0 - 0.9), (w_box(), ZWF - ZA0)], lines, [(arm_line(SW + WW - 3.0)[:2], -H50), (arm_line(50.0)[:2], -H50)], each=True)


def fe_bob_in():
    """추 M: 멈춤에 닿은 채 팔 끝을 밀 때 멈춤과 가운데 홈이 앞판을 위아래로 벌림(M 좌표의 앞에서 본 단면, 방이 난 두께만)"""
    out = []
    for hot in (True, False):
        for xc in XSTOP[hot]:
            a, L = stuck(hot, xc)
            o = np.array([PX + float(arm_org(a)[0]), arm_pose(a, 0.0)[0] - arm_pose(a, 0.0)[1]])
            (C, f), (E, e) = L[1], L[2]
            out.append(((C + o, 0.0 - f), (E + o, 0.0 - e)))
    return out


def fe_bob_plane():
    """위 네 경우 가운데 멈춤 힘의 벌리는 돌림힘(힘 곱하기 거리)이 큰 더움과 차가움 하나씩: 방의 위와 아래 살과 앞판을 함께(앞판의 몫은 두께의 비로)"""
    L, room = fe_bob_in(), unary_union([cavity(), HOLLOW]).simplify(0.02)
    t = lambda x, y: np.where(shapely.contains_xy(room, x, y), ZF1 - ZF0, ZF1 - ZA0 + 0.4)      # noqa: E731
    res = []
    for case in (max(L[:2], key=lambda q: np.linalg.norm(q[0][1])), max(L[2:], key=lambda q: np.linalg.norm(q[0][1]))):
        ld = [("edge", tuple(p), tuple(v), 3.0) for p, v in case]      # 두 팔을 한꺼번에 미는 더 나쁜 경우: 좌우가 같아 오른쪽 반만 풀고, 위아래 힘은 저절로 평형(아래의 작은 자리는 떠다니지 않게만 잡음)
        res.append(X.plane_fe(m_plan().intersection(box(0, -99, 99, 99)), ld, [(box(-1, -99, 0.001, 99), True, False), (box(0, YMB, 1.0, YMB + 0.5), False, True)], t, cells=2400, near=2.0))
    return res


def fe_pin():
    """막대판의 받침 핀: 팔 끝을 밀 때의 힘이 팔 두께의 가운데보다 1.5 mm 앞에 걸림"""
    F = max(np.linalg.norm(stuck(h, xc)[1][3][1]) for h in (True, False) for xc in XSTOP[h])
    pr = [(RP + F_P * (1 - math.sin(q)), ZR1 + F_P * (1 - math.cos(q))) for q in np.linspace(0, math.pi / 2, 13)] + [(RP, ZA1)]
    r = X.post_fe(pr, [(ZR0 + 1.6, R_PB), (ZA1 + 5, R_PB)], ZR1, ZR0, lambda z: F * np.maximum((ZA0 + ZA1) / 2 + 1.5 - z, 0.0), {"뿌리": (ZR1, ZR1 + 4.0)}, r_out=9.0)
    return F, r["뿌리"]


def bob_thick():
    g, lo = m_plan(), pocket()[0]
    room = unary_union([cavity(), HOLLOW]).simplify(0.1)
    return [(None, ZF1 - ZF0), (g.difference(room).buffer(-1.5).buffer(1.5).simplify(0.1), ZF1 - ZA0 + 0.4), (box(-99, -99, 99, YW - 0.5), ZF1 - ZMW)]


def fe_bob():
    """추 M: 팔 끝을 앞으로 당기면 앞판의 옆 끝이 앞으로 밀림. 두 꼬치가 뒤에서 붙듦"""
    ld, out = [], []
    for a in (-A, 0.0, A):
        q = plate_end(a)
        p = turn_(arm_line(q)[:2], a) + (PX + float(arm_org(a)[0]), arm_pose(a, 0.0)[0] - arm_pose(a, 0.0)[1])
        R_ = H50 * (arm_line(SW + WW - 3.0)[0] + 1.5) / (arm_line(q)[0] + 1.5)
        out.append(R_)
        ld.append((Point(*p).buffer(2.0).intersection(m_plan(-0.05)), -R_))
    ld.append(((XM - 2.0, YMB + 4), -H50))
    sup = [("받침", box(0.0 - WR, y, WR, y + 0.02)) for y in (YS1, YS2)]
    return max(out), XP.plate_fe(m_plan().simplify(0.05), [], bob_thick(), sup, ld, each=True)


# ═════════════════ 부러지지 않음 둘째: 막대판, 받침판, 축, 꼬치 ═════════════════
F2 = 2 * H50                                          # 추 W 를 앞으로 당기면 반대쪽 추 W 의 뒤가 받침판의 세로 살을 디뎌, 막대판에는 가운데로 두 배가 걸림
YR = (S_AX, YL)                                       # 막대판을 앞에서 붙드는 두 꼬치의 높이


def share(y, F):
    """높이 y 에 걸린 앞뒤 힘 F 를 축 꼬치와 턱 꼬치가 나눠 받는 몫"""
    a = F * (y - YR[1]) / (YR[0] - YR[1])
    return a, F - a


def w_high():
    """추 W 가 가는 곳들의 (가장 낮은 높이, 가장 높은 높이)"""
    b = [shift(rot(w_box(), a), (PX + float(arm_org(a)[0]), arm_pose(a)[0])).bounds for a in (-A, 0.0, A)]
    return min(q[1] for q in b), max(q[3] for q in b)


def fe_rod():
    """막대판: 추 W 를 앞으로 당기는 힘(두 배)이 추 M 의 위 꼬치 자리로, 손잡이를 당기는 힘이 아래 꼬치 자리로 올 때, 화살촉 끝을 당길 때. 위는 고리 앞의 꼬치, 아래는 턱 꼬치가 붙듦"""
    top, low = unary_union([bar_plan().intersection(box(-99, YP + YUP, 99, 999)), circ(RHO, S)]).buffer(4.0, 32).buffer(-4.0, 32), bar_plan().intersection(box(-99, YTB + 12.0, 99, YP + Y_CR[0] - 4.0))
    y0, y1 = (arm_pose(a)[1] for a in (A, -A))
    at = lambda y: box(0.2 - WR, y - 0.5, WR - 0.2, y + 0.5)                  # noqa: E731
    ld = [(at(y + YS1), F2) for y in (y0, y1)] + [(at(y1 + YS2), H50)]
    sup = [("받침", unary_union([box(k * (RHB + RHO) / 2 - 2.0, S[1] + 1.5, k * (RHB + RHO) / 2 + 2.0, S[1] + 1.52) for k in (1, -1)])), ("받침", box(0.2 - WT, YL, WT - 0.2, YL + 0.02))]
    return XP.plate_fe(rod_plan(), [], [(None, ZR1 - ZR0), (top, ZRT - ZR0), (low, ZRT - ZR0)], sup, ld, each=True)


def fe_arrow():
    """화살촉 끝을 앞이나 뒤로 50 뉴턴으로 밀 때: 가운데 막대가 붙듦"""
    return XP.plate_fe(cross_plan(), [], ZR1 - ZR0, [("고정", box(-WR, Y_CR[0], WR, Y_CR[1]))], [((XAR - 2.5, YG), H50, 3.0)])


def fe_stand():
    """받침판을 앞으로 당길 때: 받침 꼬치 자리에서 붙들리고, 축과 두 옆벽과 넓은 곳에 따로"""
    a, _ = share(w_high()[1], F2)
    _, b = share(w_high()[0], F2)
    wall = unary_union([box(XW, K.BASE_TOP + 0.3, XW + TKW, YLT), box(-XW - TKW, K.BASE_TOP + 0.3, -XW, YLT)])
    ld = [(circ(RAX, (0, S_AX)).difference(circ(R_AB + 0.2, (0, S_AX))), a), (wall, b), ((100.0, 153.0), H50), ((100.0, 88.0), H50), ((58.0, 86.0), H50), ((52.0, 40.0), H50), ((30.0, 90.0), H50)]
    return (a, b), XP.plate_fe(stand_plan().simplify(0.05), [circ(R_AB, (0, S_AX))], ZB, [("받침", Point(*K.hole(h)), 4.0) for h in H_B], ld, each=True)


def fe_axle():
    """받침판의 매다는 축: 진자를 위아래나 옆으로 50 뉴턴으로 끌거나, 앞으로 당기는 힘이 축 꼬치의 한쪽 끝에 걸릴 때"""
    a, _ = share(w_high()[1], F2)
    top = ZPC + K.FIT_D / 2 * 1.42 + 2.2
    pr = [(RAX + F_AX, ZB), *((RAX + F_AX * (1 - math.sin(q)), ZB + F_AX * (1 - math.cos(q))) for q in np.linspace(0, math.pi / 2, 9)[1:]), (RAX, top)]
    mo = lambda z: np.maximum(H50 * np.maximum(ZRT - z, 0.0), a * (RAX + SK_C / 2) / 2 * (z < ZPC))      # noqa: E731
    return X.post_fe(pr, [(-1.0, R_AB), (ZPC + 20, R_AB)], ZB, 0.0, mo, {"매다는 축": (ZB, ZRT)}, pull=a)


def pin_forces():
    """추 M 을 막대에 묶는 위와 아래 꼬치가 받는 가장 큰 힘: 추 W 를 앞으로 당길 때(두 배의 힘)와 손잡이의 맨 아래를 당길 때"""
    on = lambda F, y: (abs(F * (y - YS2) / (YS1 - YS2)), abs(F * (YS1 - y) / (YS1 - YS2)))      # noqa: E731
    out = [(H50, H50), on(H50, YMB)]
    for a in (-A, A):
        b, y = shift(rot(w_box(), a), (PX + float(arm_org(a)[0]), arm_pose(a)[0])).bounds, arm_pose(a)[1]
        out += [on(F2, q - y) for q in (b[1], b[3])]
    return tuple(max(q[i] for q in out) for i in (0, 1))


def pin_force():
    return max(pin_forces())


def eye_plan():
    """추 M 의 통 벽에서 꼬치 구멍 둘레의 단면 반쪽. 위와 아래 구멍을 한꺼번에 덮게 살은 더 얇은 쪽, 힘은 더 큰 쪽으로(가로 = 막대를 따라, 세로 = 앞뒤, 가로 0 이 좌우 대칭선. 살이 얇은 쪽으로). 안쪽 모서리의 둥글림은 0.4 노즐이 만드는 0.2 로만 봄"""
    lo, hi = pocket()
    z, h = ZS - ZM0, min(YMT - YS1, YS1 - hi, YS2 - YMR, lo - YS2)
    g = CFE.fillet(box(-h, 0.0, h, z + 6.0).difference(shift(affinity.scale(eye_hole(), 1, -1, origin=(0, 0)), (0.0, z))), 0.2)
    c = YMT - RCN - YS1                                             # 둥글린 모서리의 가운데
    def thick(x, y):                                                # 벽에서 꼬치가 든 길이만. 위 구멍은 창 속에 드는 두께에서 모서리를 둥글린 만큼 얇음
        t = 0.0 * x + SK_L / 2 - WR - CL
        cut = XSL - RCN + np.sqrt(np.maximum(RCN ** 2 - np.maximum(x - c, 0.0) ** 2, 0.0)) - WR - CL
        return np.where(y < ZB + 0.8 - ZM0, np.clip(cut, 0.05, t), t)
    F, k = pin_force(), (K.SKEWER_D / 2) / math.sqrt(2)
    hold = [(box(-1, z + 5.7, 20, z + 9), True, True), (box(-1, -1, 0.001, z + 9), True, False)]
    return big(g.intersection(box(0, -1, 20, 30))), [("edge", (k, z - k), (F / 4, 0.0 - F / 4), 1.0)], hold, thick, z


def fe_eye():
    """꼬치 구멍 둘레의 응력 둘: 지붕 끝(층과 나란히 당김. 둥글림 0.2 가 다 보이게 칸을 0.045, 0.032, 0.0225 mm 로), 나머지(층 사이로도 당겨지므로 층 사이의 한계와 견줌).
    꼬치가 두 비스듬한 면을 뒤로 밀며 벌리고, 틈 뒤의 살이 두 쪽을 묶음"""
    g, ld, hold, thick, z = eye_plan()
    H, out = (0.045, 0.032, 0.0225), {}
    for soft in (False, True):
        out[soft] = [CFE._plane_once(g, ld, hold, thick, h, soft, True, 0.01, ()) for h in H]
    val = {q: v[-1][0] + max(v[-1][0] - v[-2][0], 0.0) for q, v in out.items()}
    ok = all(abs(v[-1][0] - v[-2][0]) <= CFE.CONV * v[-1][0] for v in out.values())
    s, q = max(val.values()), max(val, key=val.get)
    txt = f"{s:.2f}(고른 재료 {'·'.join(f'{v[0]:.2f}' for v in out[False])}, 속을 무르게 {'·'.join(f'{v[0]:.2f}' for v in out[True])}, 칸 {'·'.join(f'{h:g}' for h in H)} mm, 자리 {out[q][-1][1][0]:.1f}, {out[q][-1][1][1]:.1f}{'' if ok else ', 값이 안 멈춤'})"
    tip = dict(s=s, solid=[v[0] for v in out[False]], soft=[v[0] for v in out[True]], at=out[q][-1][1], conv=ok, ok=ok and s <= X.LIM_P, lim=X.LIM_P, text=txt)
    return tip, X.plane_fe(g, ld, hold, thick, lim=X.LIM_X, near=0.01, ban=[box(-1, -1, 1.6, z - SLE + 2.0)])


def loads():
    """[(이름, 응력, 한계)]: 꼬치들과 옆벽"""
    d = K.SKEWER_D
    a, _ = share(w_high()[1], F2)
    b = max(share(w_high()[0], F2)[1], share(arm_pose(A)[1] + YKN, H50)[1])
    wl = YLT - K.BASE_TOP - 0.3
    return [(f"축 꼬치(고리가 한쪽 끝에만 걸려 {a:.0f} 뉴턴)", X.skewer(a, (RHB + (RHB - RAX) + min(RHO, SK_C / 2)) / 2 - RAX, d, "외팔"), X.LIM_SK), (f"턱 꼬치({b:.0f} 뉴턴)", X.skewer(b, 2 * XW, d, "두 끝"), X.LIM_SK),
            (f"추 M 의 꼬치(하나에 {pin_force():.0f} 뉴턴, 평평한 막대 뒷면의 두 모서리와 통 벽 속에 든 꼬치의 가운데 사이가 휨)", X.skewer(pin_force() / 2, CL + (SK_L / 2 - WR - CL) / 2, d, "외팔"), X.LIM_SK), ("아래 턱의 옆벽 뿌리(모서리 몫 1.5배)", 1.5 * 6 * H50 * (ZR1 - ZB) / (wl * TKW ** 2), X.LIM_X),
            ("받침판의 세로 살을 옆으로 밀 때 뿌리(모서리 몫 1.5배)", 1.5 * 6 * H50 * (ZP - ZB) / ((YP1 - YP0) * (XP1 - XP0) ** 2), X.LIM_X)]


def pull():
    pts = {"추 W 를 당길 때": [(s * (PX + SW + WW), y, ZWF) for s in (1, -1) for y in w_high()], "추 M 을 당길 때": [(x, arm_pose(a)[1] + YMB, ZF1) for a in (-A, A) for x in (-XM, XM)], "진자 고리를 당길 때": [(0.0, S[1] + RHO, ZPC + 5)],
           "받침판 모서리를 당길 때": [(s * 104.0, y, ZP) for s in (1, -1) for y in (84.0, 156.0)] + [(s * 54.0, 10.0, ZB) for s in (1, -1)]}
    return X.anchor_pull(stand_plan(), [K.hole(h) for h in H_B], pts)


# ═════════════════ 움직임의 검사 ═════════════════
def pose_e(a, kp, kh, db=0.0, dh=0.0):
    """틈과 구멍 자리가 조금 틀릴 때의 (코끝의 높이, 추 M 의 원점 높이): kp, kh 는 구멍과 핀, 홈과 코끝의 한쪽 틈, db 와 dh 는 구멍이 옆으로, 아래로 틀린 길이"""
    s, c = np.sin(a * DEG), np.cos(a * DEG)
    h = YP - kp - (B + db) * s + (HD + dh) * c
    return h, h - (HN - RN) * (1 - c) - kh


FILLS = ((0.15, X.WALL), (0.10, X.WALL - 0.1), (0.25, X.WALL + 0.1))      # 속 채움과 벽 두께가 조금 다르게 찍힌 셋


@lru_cache(None)
def masses():
    return tuple(weights((("fill", f), ("wall", w))) for f, w in FILLS)


def travel(e):
    """부품마다 둘레로 e 통통할 때 팔이 멈춤에 닿는 각(가운데에서)"""
    return nip_end(e)


def mech():
    """온도를 끝에서 끝까지 바꿀 때 무게 중심이 얼마나 제자리인가: 둘레 오차(핀·구멍·홈·코끝 저마다 0.3), 핀 자리 옆과 위아래 0.2, 추 M 과 팔의 무게 3퍼센트, 속 채움 셋의 모든 짝.
    돌려줌 dict(n, drift 무게 중심이 움직인 최대, off 표시에서 벗어난 최대, drop (최소, 최대), up 추 W 가 오른 길이, ratio 추 W 가 C 에서 볼 때 오른 길이 / C 가 내려간 길이, seat 두 끝에서 무게가 멈춤 쪽으로 누르는 힘(추 M 의 자리에서 N, 가장 작은 것; 더하기면 마찰이 없어도 머묾), hill 두 끝에서 가운데로 갈 때 무게 중심이 넘어야 하는 높이의 최소, plain 추 W 가 없을 때 무게 중심이 움직이는 길이)"""
    x, y, _ = arm_line(SW)
    n, dr, off, seat, hill, dp, up, ra, pl = 0, 0.0, 0.0, 9.0, 9.0, [], [], [], []
    for e1, e2, db, dh, fm, fw, W in itertools.product((-0.6, 0.0, 0.6), (-0.6, 0.0, 0.6), (-0.2, 0.0, 0.2), (-0.2, 0.2), (0.97, 1.0, 1.03), (0.97, 1.0, 1.03), masses()):
        kp, kh = CL - e1, CL - e2
        t = travel(-min(abs(e1), abs(e2)) / 2 if e1 < 0 and e2 < 0 else (0.3 if e1 > 0 and e2 > 0 else 0.0))
        a = np.linspace(0.0 - t, t, 41)
        h, c = pose_e(a, kp, kh, db, dh)
        q, yc, w, (gx, gz) = W
        q, w = q * fm, w * fw
        up_ = lambda u, v: h + u * np.sin(a * DEG) + v * np.cos(a * DEG)      # noqa: E731,B023
        g = (q * (c + yc) + 2 * w * up_(gx, gz)) / (q + 2 * w) - YP
        n += 1
        dr, off = max(dr, float(np.ptp(g))), max(off, float(np.abs(g - YG).max()))
        wy = up_(x, y)
        dp.append(float(c[0] - c[-1]))
        up.append(float(wy[-1] - wy[0]))
        ra.append(float(((wy - c)[-1] - (wy - c)[0]) / dp[-1]))
        pl.append(dp[-1] * q / (q + 2 * w))
        f = (q + 2 * w) * G9 * np.diff(g) / np.abs(np.diff(c))      # 온도를 더움 쪽으로 옮길 때 드는 힘(추 M 의 자리에서)
        seat, hill = min(seat, float(f[0]), float(0.0 - f[-1])), min(hill, float(g.max() - g[0]), float(g.max() - g[-1]))
    return dict(n=n, drift=dr, off=off, drop=(min(dp), max(dp)), up=(min(up), max(up)), ratio=(min(ra), max(ra)), seat=seat, hill=hill, noW=min(pl), plain=float(np.ptp([cog(a) for a in np.linspace(-A, A, 21)])), at=[cog(a) for a in (-A, 0.0, A)])


# ── 마찰 ──
def arm_push(a, s, mu, ext, bar=RP + CL):
    """온도 자세 a 에서 팔이 s 쪽(1 더움)으로 돌 때, 팔에 걸린 힘 ext [(코끝 가운데에서 본 자리, 힘)] 이 추 M 의 가로 홈을 미는 (힘, 닿는 자리). 코끝은 홈의 천장이나 바닥을 밀 수 있고, 마찰은 언제나 움직임을 거스름. 평형이 없으면 None"""
    c0 = turn_((B, 0.0 - HD), a)
    cr = lambda r, f: float(r[0] * f[1] - r[1] * f[0])      # noqa: E731
    F, M = sum(np.asarray(f, float) for _, f in ext), sum(cr(r - c0, f) for r, f in ext)
    sf = mu / math.sqrt(1 + mu * mu)
    for up in (1.0, -1.0):                            # 천장을 밀 때, 바닥을 밀 때
        p = turn_((0.0, up * (HN - RN)), a) + np.array([0.0, up * RN])
        r = p - c0
        d = np.array([mu * math.copysign(1.0, s * r[1]), 0.0 - up])      # 홈이 코끝을 미는 쪽: 코끝은 옆으로 (빼기 s 곱하기 높이)만큼 스침
        N = 0.0
        for _ in range(200):                          # 핀 둘레의 마찰은 핀이 받는 힘에 달림
            P = 0.0 - F - N * d
            N_ = (s * bar * sf * float(np.linalg.norm(P)) - M) / cr(r, d)
            if abs(N_ - N) < 1e-9 * (1 + abs(N)):
                break
            N = 0.5 * N + 0.5 * N_
        else:
            continue
        if N >= 0:
            return 0.0 - N * d, p
    return None


def bob_guides(a):
    """추 M 이 막대와 닿을 수 있는 자리(M 좌표): 앞뒤 면과 옆면, 위아래 끝"""
    lo, hi = pocket()
    y0 = max(YMR, YTB + 12.0 - arm_pose(a)[1])
    P = [((x, y, ZRT), (0, 0, 1), 0.4) for x in (-WR, WR) for y in (YMT, hi, lo, y0)]
    P += [((x, y, ZS + K.SKEWER_D / 2), (0, 0, -1), ZR0 - ZS - K.SKEWER_D / 2) for x in (-WR, WR) for y in (YS1, YS2)]
    P += [((k * 40.0, 0.0 - HD, ZF0), (0, 0, 1), ZA0 - ZR1 + ZF0 - ZA1) for k in (1, -1)]      # 앞판이 뒤로 가면 팔을 거쳐 막대판의 넓은 자리에 닿음
    return P + [((k * WR, y, z), (k, 0, 0), CL) for k in (1, -1) for y in (YMT, hi, lo, y0) for z in (ZR0, ZRT)]


ZAM = (ZA0 + ZA1) / 2


def swing():
    """온도를 손으로 바꿀 때: (잠기기 시작하는 마찰, 마찰마다 드는 손 힘). 추 M 을 끌 때는 두 추 W 가운데 하나에 1 뉴턴 짐, 추 W 를 밀 때는 추 M 에 1 뉴턴 짐. 추 W 는 한쪽만 밂(가장 치우침)"""
    lk, nd = {"추 M": {}, "추 W": {}}, {"추 M": {0.2: {}, 0.5: {}}, "추 W": {0.2: {}, 0.5: {}}}
    q, yc, w, (gx, gz) = weights()
    tip = np.array(arm_line(SW)[:2])

    def on_bob(a, r, k):
        """팔이 M 을 미는 (힘, 닿는 자리)를 M 좌표로. k 가 빼기 1 이면 왼팔"""
        f, p = r
        return ((k * f[0], f[1], 0.0), (k * (PX + float(arm_org(a)[0]) + p[0]), arm_pose(a)[0] - arm_pose(a)[1] + p[1], ZAM))
    for a, s in itertools.product((0.0 - A, 0.0, A), (1.0, -1.0)):
        way = f"{a:g}도 {'더움' if s > 0 else '차가움'} 쪽"
        C = X.Contacts(bob_guides(a), ((0.0, s, 0.0), (0.0, YKN, ZF1 - 5.0)), slide=(0.0, 0.0 - s, 0.0))
        h = X.pushes((0.0, YKN, (ZMW + ZF1) / 2), (0.0, YKN, ZF1), (0.0, 0.0 - s, 0.0))
        h.update({f"한쪽 옆 {k}": v for k, v in X.pushes((15.0, YKN, (ZMW + ZF1) / 2), (15.0, YKN, ZF1), (0.0, 0.0 - s, 0.0)).items()})
        lk["추 M"].update({f"{way} {k}": v for k, v in C.lock(h).items()})
        gv = [(turn_((gx, gz), a), np.array([0.0, 0.0 - w * G9]))]
        T = turn_(tip, a)
        lk["추 M"][f"{way} 코끝이 홈에서"] = next((float(m) for m in np.arange(0.05, 3.0, 0.01) if arm_push(a, s, m, [(T, np.array([0.0, 0.0 - s]))]) is None), 3.0)      # 추 W 의 짐을 팔이 넘길 수 있는 마찰
        for mu in (0.2, 0.5):
            ld = [((0.0, 0.0 - q * G9, 0.0), (0.0, yc, 30.0))] + [on_bob(a, arm_push(a, s, mu, [*gv, (T, np.array([0.0, 0.0 - s * one]))]), k) for k, one in ((1, 1.0), (-1, 0.0))]
            nd["추 M"][mu].update({f"{way} {k}": v for k, v in C.need(mu, h, ld).items()})
        for u, tilt in itertools.product((SW - WW + 2.0, SW, SW + WW - 2.0), (-15.0, 0.0, 15.0)):      # 추 W 의 안쪽 끝, 가운데, 바깥 끝을 위아래로(옆으로 15도 비스듬히까지)
            d, Tu = turn_((0.0, s), tilt), turn_(arm_line(u)[:2], a)

            def spare(mu, H, grav, load):             # noqa: B023
                f = arm_push(a, s, mu, [(Tu, d * H), *(gv if grav else [])])      # noqa: B023
                if f is None:
                    return -1.0
                L = [on_bob(a, f, 1)]                 # noqa: B023
                if grav:
                    L += [on_bob(a, arm_push(a, s, mu, gv), -1), ((0.0, 0.0 - q * G9, 0.0), (0.0, yc, 30.0))]      # noqa: B023
                return C.spare(mu, L) - load          # noqa: B023
            nm = f"{way} {u:.0f} mm 자리 {tilt:g}도 비스듬히"
            lk["추 W"][nm] = X.first_lock(lambda m: spare(m, 1.0, False, 0.0) > 0)      # noqa: B023
            for mu in (0.2, 0.5):
                nd["추 W"][mu][nm] = XF_least(lambda H: spare(mu, H, True, 1.0) >= 0)      # noqa: B023
    return lk, nd


def XF_least(ok):
    lo, hi = 0.0, 40.0
    if not ok(hi):
        return math.inf
    for _ in range(26):
        m = (lo + hi) / 2
        lo, hi = (lo, m) if ok(m) else (m, hi)
    return hi


def follow():
    """틈을 무게가 늘 한쪽으로 붙여 두는가: 손을 안 댄 쪽이 제 무게로 따라오는 힘 / 거스르는 마찰(마찰 계수 0.5, 0.77). 추 W 를 들면 추 M 이 제 무게로 내려오고, 추 M 을 들면 두 추 W 가 제 무게로 내려옴"""
    q, yc, w, (gx, gz) = weights()
    out = {"추 M 이 따라 내려옴": {}, "추 W 가 따라 내려옴": {}}
    for mu in (0.5, 0.77):
        m1, m2 = [], []
        for a in (0.0 - A, 0.0, A):
            C = X.Contacts(bob_guides(a), ((0.0, 1.0, 0.0), (0.0, 0.0, ZAM)), slide=(0.0, -1.0, 0.0))      # 두 코끝이 천장을 받쳐 버티는 힘을 0 까지 뺄 수 있나
            g = q * G9
            m1.append(g / max(g - C.spare(mu, [((0.0, 0.0 - g, 0.0), (0.0, yc, heavy("추 M")[1][2]))]), 1e-6))
            r = turn_((gx, gz), a) - turn_((B, 0.0 - HD), a)
            m2.append(float(r[0]) / (mu * (RP + CL)))
        out["추 M 이 따라 내려옴"][mu], out["추 W 가 따라 내려옴"][mu] = min(m1), min(m2)
    return out


def swing_stop():
    """진자가 아래 턱의 옆벽에 닿아 멈추는 각과 0.5도 더 갔을 때 막힌 부피, 오른쪽과 왼쪽"""
    out = []
    c = (0.0, S[1], 0.0)
    for s in (1, -1):
        f = lambda a: X.hit(rod_make().translate((0.0, 0.0 - c[1], 0.0)).rotate((0, 0, s * a)).translate(c), stand_make())      # noqa: E731,B023
        t = next((float(a) for a in np.arange(1.0, 5.0, 0.05) if f(a) > 0.02), 9.0)
        out.append((t, f(t + 0.5)))
    return out


def heat_stop():
    """온도의 두 끝에서 팔이 추 M 의 멈춤에 닿는 각(가운데에서)과 1도 더 갔을 때 막힌 부피"""
    out = []
    for s in (1, -1):
        f = lambda a: X.hit(arm_at(s * a), bob_at(s * a))                    # noqa: E731,B023
        t = next((float(a) for a in np.arange(A - 1.0, A + 3.0, 0.1) if f(a) > 0.02), 99.0)
        out.append((t, f(t + 1.0)))
    return out


def over():
    S0 = {k: m for k, m in statics().items() if k != "바닥판"}
    r = 1.5
    a = X.overlap(S0, movers, [(float(t), 0.0) for t in np.linspace(-A, A, 17)] + [(t, p) for t in (-A, 0.0, A) for p in (-SWG, -r, r, SWG)])
    b = X.overlap({"바닥판": statics()["바닥판"]}, lambda q: {**movers(q), "받침판": S0["받침판"]}, [(-A, 0.0), (A, SWG), (A, -SWG)])
    return a, b


SWG = 2.2                                             # 겹침을 볼 때 흔드는 각(멈춤에 닿기 바로 앞)


def together():
    """손을 양쪽에 대고 억지로 벌릴 때의 헐거움: 추 W 를 붙들고 추 M 만, 추 M 을 붙들고 추 W 만(그린 대로와 저마다 0.3 홀쭉할 때)"""
    x = arm_line(SW)[0]
    return [(2 * k * (1 + x / (x - B)), 2 * k * (1 + (x - B) / B) + 2 * k * 0.0) for k in (CL, CL + 0.6)]


def keep():
    """안 빠짐: (처음 닿는 거리, 0.4 mm 더 갔을 때 막힌 부피)"""
    M, S0, f, up, dn = movers((0.0, 0.0)), statics(), X.first_stop, (0, 0, 1), (0, 0, -1)
    pins = [M["추 M 위 꼬치"], M["추 M 아래 꼬치"]]
    return {"막대판 앞으로(축 꼬치)": f(M["막대판"], [S0["축 꼬치"]], up), "막대판 아래쪽이 앞으로(턱 꼬치)": f(M["막대판"], [S0["턱 꼬치"]], up), "막대판 위로": f(M["막대판"], [S0["받침판"]], (0, 1, 0)), "추 M 앞으로": f(M["추 M"], pins, up), "두 꼬치 앞으로(막대판이 막음)": f(pins[0] + pins[1], [M["막대판"]], up), "추 M 뒤로": f(M["추 M"], [M["막대판"]], dn),
            "오른팔 앞으로": f(M["오른팔"], [M["추 M"]], up), "왼팔 앞으로": f(M["왼팔"], [M["추 M"]], up), "오른팔 뒤로": f(M["오른팔"], [M["막대판"]], dn), "왼팔 뒤로": f(M["왼팔"], [M["막대판"]], dn), "추 M 옆으로": f(M["추 M"], [M["막대판"]], (1, 0, 0))}


def wrong():
    """틀리게 넣었을 때 막힌 부피: 넣을 수 있는 여러 자세 가운데 가장 덜 막힌 것"""
    P = parts_at(0.0)
    M, R = P["추 M"], P["막대판"]
    put = lambda m, a, y: m.rotate((0, 0, a)).translate((PX, y, ZA0))         # noqa: E731
    flip = arm_make().rotate((0, 180, 0)).translate((0, 0, ZA1 - ZA0))        # 오른팔을 앞뒤로 뒤집은 것(왼쪽 자리에는 이것이 맞음)
    top = arm_make().rotate((180, 0, 0)).translate((0, 0, ZA1 - ZA0))         # 위아래로 뒤집은 것
    h = arm_pose(0.0)[0]
    best = lambda m: min(X.hit(put(m, float(a), h), M) + X.hit(put(m, float(a), h), R) for a in np.arange(-60, 61, 5.0))      # noqa: E731
    c = arm_pose(0.0)[1]
    return {"팔을 위아래로 뒤집어": best(top), "왼팔을 오른쪽에": best(flip), "추 M 을 위아래 거꾸로": min(X.hit(bob_make().rotate((0, 0, 180)).translate((0, float(y), 0)), R) for y in np.arange(c - 30, c + 30.1, 2.0)),
            "막대판을 앞뒤로 뒤집어": X.hit(R.rotate((0, 180, 0)).translate((0, 0, ZR0 + ZRT)), M)}


def order():
    """조립 순서대로 끼울 때 겹치는 부피의 최대들"""
    P, S0, up = parts_at(0.0), statics(), (0, 0, 1)
    dn = (0, 0, -1)
    got = X.assembly([P["추 M"]], [("오른팔", P["오른팔"], dn, 40.0), ("왼팔", P["왼팔"], dn, 40.0), ("막대판", P["막대판"], dn, 45.0), ("추 M 위 꼬치", P["추 M 위 꼬치"], (1, 0, 0), 60.0), ("추 M 아래 꼬치", P["추 M 아래 꼬치"], (1, 0, 0), 60.0)])
    got += X.assembly([S0["뒤판"]], [("받침판", S0["받침판"], up, 20.0), *((f"꼬치 {h}", S0[f"꼬치 {h}"], up, 20.0) for h in H_B)])
    M = movers((0.0, 0.0))
    got += X.assembly([S0["받침판"], *(S0[f"꼬치 {h}"] for h in H_B)], [("진자를 앞에서 걸기", mf.Manifold.batch_boolean(list(M.values()), mf.OpType.Add), up, 45.0), ("축 꼬치", S0["축 꼬치"], (1, 0, 0), 30.0), ("턱 꼬치", S0["턱 꼬치"], (1, 0, 0), 55.0)])
    return got


def finger():
    """추 M 의 양옆을 쥔 손가락(지름 16, 앞 끝에서 15 mm)과 다른 것의 거리"""
    best = (40.0, "")
    for t in (-A, 0.0, A):
        M = {**movers((t, 0.0)), **{k: v for k, v in statics().items() if k != "뒤판"}}
        for s in (1, -1):
            f = X.cyl(X.FING_D / 2, ZF1 - X.FING_L, ZF1, s * (XM + X.FING_D / 2), arm_pose(t)[1] + YKN)
            for nm, m in M.items():
                if nm != "추 M":
                    g = X.gap_of(f, m, best[0])
                    best = (g, nm) if g < best[0] - 1e-6 else best
    return best


def sights():
    """요점들이 원본 눈 자리에서 보이는 몫"""
    eye = X.model_eye((-0.30, 1.85, 5.6), (-0.30, 1.85, 0.0), (0.0, 105.0, 20.0), 45.0)
    y = lambda t: arm_pose(t)[1]                                              # noqa: E731

    def on_arm(t, h, zf):
        out = []
        for k in (1, -1):
            for q in np.linspace(XC - PX + 3.0, SW - WW - 2.0, 7):
                x, v, b = arm_line(q)
                p = turn_((x - h * math.sin(b * DEG), v + h * math.cos(b * DEG)), t)
                out.append((k * (PX + p[0]), arm_pose(t)[0] + p[1], zf + 0.05))
        return out

    def on_w(t):
        x, v, b = arm_line(SW)
        P = [turn_((x + u, v - WD + w), t) for u in (-9.0, 0.0, 9.0) for w in (-10.0, 0.0, 10.0)]
        return [(k * (PX + p[0]), arm_pose(t)[0] + p[1], ZWF + 0.05) for k in (1, -1) for p in P]
    items = {"위 띠": lambda t: on_arm(t, HB / 2, ZA1), "아래 띠": lambda t: on_arm(t, 0.6 - HB, ZA1), "두 추 W": on_w, "추 M": lambda t: [(x, y(t) + v, ZF1 + 0.05) for x in (-30, -20, 20, 30) for v in (-50, -38, -26)],
             "무게 중심 화살촉": lambda t: [(k * x, YP + YG, ZAH + 0.05) for k in (1, -1) for x in np.linspace(XAH + 0.7, XAR - 1.0, 6)], "고정 표시선": lambda t: [(k * x, YP + YG + 1.6, ZB + 0.05) for k in (1, -1) for x in np.linspace(76.5, 92, 12)]}
    return X.seen(items, lambda t: list(movers((t, 0.0)).values()) + [stand_make()], list(np.linspace(-A, A, 7)), eye)


def hang_():
    """(진자 전체의 무게 g, 무게 중심의 앞뒤 자리)"""
    a = {"막대판": (heavy("막대판"), 0.0, 0.0), "추 M": (heavy("추 M"), 0.0, 0.0)}
    w, z = sum(q[0][0] for q in a.values()), sum(q[0][0] * q[0][1][2] for q in a.values())
    m, c = heavy("팔")
    return w + 2 * m, (z + 2 * m * (c[2] + ZA0)) / (w + 2 * m)


def shade_png(items, rt, up, eye, sun, mid, sc, w, h):
    """입체들을 멀리서 비스듬히 본 그림(w x h 화소, 1 mm 가 sc 화소)을 깊이 버퍼로 그려 PNG 의 글자로. items [(세모 꼭짓점, 면 방향, 색)]"""
    from PIL import Image
    W, H = 2 * w, 2 * h
    dep, col = np.full((H, W), -np.inf), np.zeros((H, W, 4), np.uint8)
    for P, N, rgb in items:
        q = P - mid
        px, py, dz = W / 2 + 2 * sc * (q @ rt), H / 2 - 2 * sc * (q @ up), q @ eye
        lit = np.clip(np.outer(0.45 + 0.55 * np.maximum(0.0, N @ sun), rgb), 0, 255).astype(np.uint8)
        for k in np.flatnonzero(N @ eye > 0.01):
            x, y = px[k], py[k]
            ar = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0])
            x0, x1, y0, y1 = max(0, int(x.min() - 0.5)), min(W, int(x.max() + 1.5)), max(0, int(y.min() - 0.5)), min(H, int(y.max() + 1.5))
            if abs(ar) < 1e-6 or x0 >= x1 or y0 >= y1:
                continue
            cx, cy = np.arange(x0, x1)[None] + 0.5, np.arange(y0, y1)[:, None] + 0.5
            a = ((y[1] - y[2]) * (cx - x[2]) + (x[2] - x[1]) * (cy - y[2])) / ar
            b = ((y[2] - y[0]) * (cx - x[2]) + (x[0] - x[2]) * (cy - y[2])) / ar
            z = a * dz[k][0] + b * dz[k][1] + (1 - a - b) * dz[k][2]
            on = (a >= -1e-7) & (b >= -1e-7) & (a + b <= 1 + 1e-7) & (z > dep[y0:y1, x0:x1])
            dep[y0:y1, x0:x1][on] = z[on]
            col[y0:y1, x0:x1][on] = (*lit[k], 255)
    big_ = np.where(np.isfinite(dep), dep, -999.0)     # 깊이가 갑자기 달라지는 데는 어두운 테두리
    line = np.zeros((H, W), bool)
    line[:, 1:] |= np.abs(np.diff(big_, axis=1)) > 1.5
    line[1:] |= np.abs(np.diff(big_, axis=0)) > 1.5
    col[line] = (55, 65, 81, 255)
    out = io.BytesIO()
    Image.fromarray(col, "RGBA").resize((w, h), Image.Resampling.LANCZOS).quantize(256, method=Image.Quantize.FASTOCTREE).save(out, "PNG", optimize=True)
    return "data:image/png;base64," + base64.b64encode(out.getvalue()).decode()


def iso(f, d, names, x0, y0, sc, az, el, mid=(0.0, 95.0, 20.0), size=(420, 380)):
    """입체를 비스듬히 본 그림(가운데가 x0, y0)"""
    a, e = az * DEG, el * DEG
    eye, rt = np.array([math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e)]), np.array([math.cos(a), 0.0, -math.sin(a)])
    sun = np.array([0.35, 0.6, 0.75]) / np.linalg.norm([0.35, 0.6, 0.75])
    its = [(np.asarray(t.triangles), np.asarray(t.face_normals), RGB.get(nm, (170, 120, 70))) for nm in names for t in [K.to_mesh(d[nm])]]
    w, h = size
    f.raw(f'<image x="{x0 - w / 2:.0f}" y="{y0 - h / 2:.0f}" width="{w}" height="{h}" href="{shade_png(its, rt, np.cross(eye, rt), eye, sun, np.array(mid), 2 * sc, 2 * w, 2 * h)}"/>')


# ═════════════════ 부품과 꼬치 ═════════════════
FLATP = "넓은 뒷면을 바닥에 놓고 뽑아요(서포트 없이)"
PARTS = [
    dict(file="317-stand.stl", label="받침판(진자를 거는 굵은 축과 한 몸)", count=1, make=lambda: clean(flat_make(stand_make())), pose="넓은 뒷면을 바닥에 놓고 굵은 축이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="317-rod.stl", label="막대판(진자의 막대와 두 받침 핀이 한 몸)", count=1, make=lambda: clean(flat_make(rod_make())), pose="넓은 뒷면을 바닥에 놓고 두 핀이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="317-bob.stl", label="추 M(큰 추와 앞판이 한 몸)", count=1, make=lambda: face_down(bob_make()), pose="글자가 있는 앞면을 바닥에 놓고 뽑아요(서포트 없이). 뒤쪽의 가는 틈은 추를 무겁게 하려고 일부러 낸 것이에요"),
    dict(file="317-arm-right.stl", label="오른팔(복합 막대의 오른쪽 반과 추 W)", count=1, make=lambda: clean(flat_make(arm_make(1))), pose=FLATP + ". 추 뒤쪽의 가는 틈은 추를 무겁게 하려고 일부러 낸 것이에요"),
    dict(file="317-arm-left.stl", label="왼팔(복합 막대의 왼쪽 반과 추 W)", count=1, make=lambda: clean(flat_make(arm_make(-1))), pose=FLATP + ". 추 뒤쪽의 가는 틈은 추를 무겁게 하려고 일부러 낸 것이에요"),
]
SKEWERS = [
    dict(len=SK_L, count=2, use="추 M 꼬치(추 M 을 막대판에 묶어 위아래로만 움직이게 해요)", at=["추 M 의 위쪽 옆 구멍", "추 M 의 아래쪽 옆 구멍"]),
    dict(len=SK_L, count=1, use="턱 꼬치(진자의 아래 끝이 앞으로 나오지 않게 해요)", at=["받침판 아래의 두 옆벽"]),
    dict(len=SK_C, count=1, use="축 꼬치(걸어 둔 진자가 앞으로 빠지지 않게 해요)", at=["받침판의 굵은 축"]),
    dict(len=SK_B, count=len(H_B), use="받침 꼬치(받침판을 뒤판에 붙들어요)", at=list(H_B)),
]
RINGS = {2: 0, 4: 0}
BUY = []


# ═════════════════ 학생 글 ═════════════════
def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{n} mm {c}개" for n, c in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()
H1, H2 = H_B[:7], H_B[7:]
DROP = arm_pose(-A)[1] - arm_pose(A)[1]               # 추 M 이 내려가는 길이


def _rise():
    y = [turn_(arm_line(SW)[:2], a)[1] + arm_pose(a)[0] for a in (-A, A)]
    return float(y[1] - y[0])


RISE = _rise()                                        # 추 W 가 올라가는 길이(제자리에서 볼 때)

GUIDE = dict(
    principle="진자시계는 진자가 흔들리는 빠르기로 시간을 재요. 날이 더워지면 진자의 막대가 길어져 추가 내려가요. 그러면 진자가 느려지고 시계도 늦어져요. "
              "이 진자에는 복합 막대가 가로로 달려 있어요. 복합 막대는 서로 다른 두 쇠붙이 띠를 맞붙인 막대예요. 위 띠는 강철이고 아래 띠는 황동이에요. 황동은 강철보다 더워질 때 더 많이 늘어나요. 그래서 더워지면 막대가 위로 휘고, 양 끝에 달린 작은 추 두 개가 올라가요. "
              "큰 추는 내려가고 작은 추는 올라가서, 모두를 합친 무게 중심의 높이가 거의 그대로예요. 무게 중심은 무게가 한곳에 모였다고 볼 수 있는 자리예요. 그래서 더워도 추워도 시계가 똑같이 가요. "
              "이 모형에서는 큰 추를 손으로 내리고 올려서 더위와 추위를 흉내 내요. 큰 추를 내리면 두 팔이 받침 핀에 걸려 시소처럼 돌고, 작은 추가 저절로 올라가요. 내려가는 무게와 올라가는 무게가 서로 비겨서 작은 힘으로도 움직여요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        f"받침판을 뒤판 앞면에 대요. 굵은 축이 위로 가게 해요. {SK_B} mm 꼬치 {len(H1)}개를 받침판 구멍을 지나 {', '.join(H1)} 구멍에 꽂아요. {SK_B} mm 꼬치 {len(H2)}개는 {', '.join(H2)} 구멍에 똑같이 꽂아요. 꼬치 끝이 뒤판 뒷면과 나란해질 때까지 밀어요.",
        "추 M을 글자가 책상을 보게 엎어 놓아요. 안쪽에 두 팔이 들어갈 움푹한 자리가 있어요. 두 팔을 하나씩 내려놓아요. 팔의 좁은 끝은 가운데 홈에 넣고, 작은 추는 바깥으로 가게 해요. 글자 W도 책상을 봐요. 좌우가 바뀌면 안 들어가요.",
        "막대판을 두 핀이 아래를 보게 들어요. 핀 두 개를 두 팔의 둥근 구멍에 하나씩 넣으며 추 M 위에 내려놓아요. 팔을 조금씩 움직여 구멍을 맞춰요. 고리는 글자 M에서 먼 쪽 끝으로 나와야 해요. 바닥까지 쑥 들어가면 잘된 거예요.",
        f"{SK_L} mm 꼬치 2개를 추 M의 옆 구멍에 하나씩 가로로 밀어 넣어요. 하나는 위쪽 구멍, 하나는 아래쪽 구멍이에요. 꼬치가 막대판 뒤를 지나가서 추 M이 막대판에서 안 빠져요. 세게 치지 않아요. 추 M이 막대를 따라 부드럽게 움직이는지 봐요.",
        f"진자를 바로 세워 받침판 앞에서 걸어요. 고리를 굵은 축에 끼우고, 막대의 아래 끝을 두 옆벽 사이에 넣어요. {SK_C} mm 꼬치 1개를 굵은 축의 옆 구멍에 가로로 꽂아 양쪽이 똑같이 나오게 해요.",
        f"{SK_L} mm 꼬치 1개를 받침판 아래의 두 옆벽 구멍에 가로로 꽂아요. 막대의 아래 끝 앞을 지나가면 잘된 거예요. 진자를 살짝 밀어 흔들려 보아요.",
        "추 M의 양옆을 두 손가락으로 쥐어요. 천천히 아래로 내리면 더운 날이에요. 양 끝의 작은 추 W가 함께 올라가요. 위로 올리면 추운 날이에요. 막대판의 뾰족한 끝은 무게 중심의 높이예요. 받침판에 새긴 금과 늘 나란한지 봐요. 추 M이 내려가면 뾰족한 끝은 추 M에서 볼 때 점점 위로 가요. 두 끝에서는 손을 떼도 그대로 있어요.",
    ],
    ask=["추 M을 아래로 내리면 작은 추 W는 어느 쪽으로 갈까요? 얼마나 움직일까요?",
         "작은 추가 없다면 더운 날 무게 중심은 어떻게 될까요? 시계는 빨라질까요, 느려질까요?",
         "위 띠와 아래 띠를 바꿔 붙이면 막대는 어느 쪽으로 휠까요? 그래도 시계가 잘 맞을까요?"],
    simplify=[
        "진짜는 날씨가 막대를 늘이고 휘게 해요. 여기서는 손으로 추 M을 움직여요. 진짜 막대는 온몸이 조금씩 휘지만, 여기서는 처음부터 조금 휜 팔 두 개가 핀에 걸려 돌아요. 그래서 팔의 안쪽은 추 M 속에 숨어 있어요.",
        f"진짜 막대는 온몸이 조금씩 길어져요. 여기서는 막대 길이는 그대로 두고 추 M이 막대에서 {DROP:.0f} mm쯤 미끄러져 내려가요. 눈에 잘 보이게 진짜보다 훨씬 크게 움직여요.",
        f"작은 추는 {RISE:.0f} mm쯤 올라가요. 큰 추가 더 무거워서 작은 추가 더 많이 움직여야 비겨요.",
        "두 띠는 한 덩어리로 뽑고 가운데 금을 새겨 나눴어요. 빗금이 있는 아래쪽이 황동 띠, 매끈한 위쪽이 강철 띠예요.",
        "막대판의 뾰족한 끝은 셈해서 정한 무게 중심의 높이예요. 스스로 재는 것은 아니에요. 추 M과 두 팔을 합친 무게 중심이고, 움직이지 않는 막대판은 빼고 셈했어요.",
        "진자는 한쪽으로 2도쯤만 흔들려요. 아래 끝이 옆벽에 닿아 멈춰요.",
    ],
    note="뽑을 때 크기와 무게가 조금씩 달라져서 무게 중심이 표시에서 1 mm나 2 mm쯤 벗어날 수 있어요. 가운데쯤에서 손을 놓으면 추가 어느 한쪽 끝으로 천천히 갈 수 있어요. 세게 치거나 비틀지 않아요. 추 M이 뻑뻑하면 두 꼬치와 막대판 옆면을 사포로 살짝 다듬어요.",
)

JOBS = ["(fe_arm(True, XSTOP[True][0]), fe_arm(True, XSTOP[True][1]))", "(fe_arm(False, XSTOP[False][0]), fe_arm(False, XSTOP[False][1]))", "fe_arm_pull(0.0)", "(fe_arm_pull(-A), fe_arm_pull(A))", "fe_bob()", "(fe_bob_plane(), fe_pin(), fe_axle(), fe_rod(), fe_arrow())", "(fe_stand(), fe_eye())", "(over(), order())", "(keep(), wrong(), finger(), sights(), swing_stop(), heat_stop(), mech(), hang_())", "(swing(), follow())"]


def check():
    rows = X.Rows()
    J, cpu = X.run_jobs(__file__, [*JOBS, *X.pinch_jobs("nip()", 2)])
    hot, cold, p0, (p1, p2), (_, bob), ((bin1, bin2), pin, axl, rod, arrow), ((_, sta), (eye1, eye2)), (ov, ordr) = (J[j] for j in JOBS[:8])
    kp, wr, fing, see, sws, hts, m, hg = J[JOBS[8]]
    (lk, nd), fo = J[JOBS[9]]
    lim = 0.1 * DROP
    rows.add(f"요점: 추 M 이 {DROP:.1f} mm 내려가는 동안 작은 추 W 가 함께 올라가, 합친 무게 중심이 온도 내내 {lim:.2f} mm 안에서 제자리(내려간 길이의 10분의 1)", m["drift"] <= lim and m["drop"][0] > 7.0 and m["up"][0] > 10.0,
             f"둘레가 저마다 0.3 통통하거나 홀쭉하고, 핀 자리가 옆과 위아래로 0.2, 추 M 과 팔의 무게가 저마다 3퍼센트 틀리고, 속 채움이 10·15·25퍼센트로 다르게 찍힌 {m['n']}짝, 온도 41자리: 무게 중심이 움직인 최대 {m['drift']:.2f} mm(그린 대로면 {m['plain']:.2f}), 추 M 이 내려간 길이 {m['drop'][0]:.1f}~{m['drop'][1]:.1f} mm, 추 W 가 오른 길이 {m['up'][0]:.1f}~{m['up'][1]:.1f} mm, C 에서 볼 때 추 W 는 추 M 이 내려간 길이의 {m['ratio'][0]:.2f}~{m['ratio'][1]:.2f}배를 오름(원본 {OR_DW / OR_DLC:.0f}배). 추 W 가 없다면 무게 중심은 적어도 {m['noW']:.1f} mm 내려갔을 것")
    rows.add("표시: 무게 중심이 화살촉의 높이에서 2.5 mm 안", m["off"] <= 2.5, f"오차가 가장 나쁘게 겹쳐 {m['off']:.2f} mm. 온도를 바꾸는 동안에는 거의 안 변하는 치우침")
    rows.add("손을 떼도 더움과 차가움의 끝에 머묾: 마찰이 하나도 없어도 무게가 멈춤 쪽으로 누름", m["seat"] > 0.0 and m["hill"] > 0.0, f"무게 중심이 가운데 온도에서 조금 더 높아(그린 대로 {m['at'][1] - max(m['at'][0], m['at'][2]):.2f} mm) 두 끝이 얕은 골짜기임. 위의 {m['n']}짝 모두에서 두 끝의 무게가 추 M 을 멈춤 쪽으로 누르는 힘 {m['seat']:.3f} 뉴턴 이상")
    tg = together()
    rows.add("추 M 과 추 W 가 함께 움직임: 손을 안 댄 쪽도 제 무게로 틈 없이 따라옴(마찰 0.5 에서 5배, 0.77 에서 1.1배 이상)", all(v[0.5] >= 5.0 and v[0.77] >= 1.1 for v in fo.values()), ", ".join(f"{k} {v[0.5]:.1f}배와 {v[0.77]:.1f}배" for k, v in fo.items()) + f". 두 손으로 하나를 붙들고 다른 하나를 무게를 거슬러 억지로 밀 때의 헐거움(참고): 추 M {tg[0][0]:.1f} mm, 추 W {tg[0][1]:.1f} mm, 저마다 0.3 홀쭉하게 뽑히면 {tg[1][0]:.1f}, {tg[1][1]:.1f} mm")
    rows.add(*X.lock_row(lk, "안 끼임(추 M 을 쥐든 작은 추 W 하나만 밀든)"))
    rows.add(*X.hand_row(nd))
    rows.add("온도의 두 끝에서 모양으로 멈춤", all(A - 0.6 < a < A + 0.8 and v > 1.0 for a, v in hts), "더움과 차가움 쪽 " + ", ".join(f"{a:.1f}도(1도 더 가면 {v:.0f} 세제곱 mm 막힘)" for a, v in hts))
    rows.add("진자가 아래의 옆벽에서 멈춤: 끼임을 본 각보다 작음", all(1.5 < a < PSI and v > 1.0 for a, v in sws), "오른쪽과 왼쪽 " + ", ".join(f"{a:.2f}도(0.5도 더 가면 {v:.0f} 세제곱 mm 막힘)" for a, v in sws) + f". 원본은 {OR_AMP:g}도")
    rows.add("진자가 곧게 매달림: 좌우가 같고, 앞으로 쏠린 만큼은 위의 축 꼬치와 아래의 턱 꼬치 사이에서 받침", hg[0] < 400.0 and ZR0 < hg[1] < ZF1, f"진자 {hg[0]:.0f} g, 무게 중심이 뒤판 앞 {hg[1]:.1f} mm, 고리는 {ZR0:g}~{ZRT:g} mm. 쏠린 만큼 아래 끝이 뒤로 가서 받침판에 가볍게 기댐")
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 2)]))
    fe = [("더움의 끝에서 팔 끝을 위로 밀 때, 멈춤이 안쪽에 닿음", hot[0]), ("바깥쪽에 닿음", hot[1]), ("차가움의 끝에서 아래로 밀 때, 안쪽", cold[0]), ("바깥쪽(차가움)", cold[1]), ("팔 끝을 앞으로 당길 때, 가운데 온도", p0), ("차가움", p1), ("더움", p2),
          ("추 M 의 홈과 멈춤을 팔이 벌릴 때, 더움", bin1), ("추 M 의 홈과 멈춤(차가움)", bin2), ("막대판의 받침 핀 뿌리", pin[1]), ("진자를 거는 굵은 축", axl["매다는 축"]), ("추 M 의 앞판", bob), ("추 M 의 꼬치 구멍에서 뒤로 늘인 틈의 끝(두 구멍 가운데 얇은 살과 큰 힘으로)", eye1), ("추 M 의 꼬치 구멍 둘레의 나머지(층 사이 한계)", eye2), ("막대판", rod), ("무게 중심 화살촉", arrow), ("받침판", sta)]
    fe = [(k, _res(v)) for k, v in fe]
    rows.stress([*loads(), *fe], note=f"추 W 하나를 앞으로 당기면 반대쪽 추 W 의 뒤가 받침판의 세로 살을 디뎌 막대판에는 {F2:g} 뉴턴이 걸리는 것으로 셈")
    rows.pegs(pull(), len(H_B))
    (v1, w1, n1), (v2, w2, n2) = ov
    rows.add("실제 입체끼리 겹침 0", max(v1, v2) <= X.TOL_V, f"온도와 흔들림을 바꾼 {n1}자세와 바닥판까지 넣은 {n2}자세, 모든 짝에서 겹침 최대 {max(v1, v2):.4f} 세제곱 mm")
    rows.add("안 빠짐: 모양이 막음(입체를 0.05 mm 씩 움직여 봄)", all(v[1] > 0.3 and v[0] < 3.5 for v in kp.values()), "처음 닿는 거리와 0.4 mm 더 갔을 때 막힌 부피: " + ", ".join(f"{k} {a:.2f} mm·{b:.0f} 세제곱 mm" for k, (a, b) in kp.items()))
    rows.add("틀린 방향으로는 못 끼움(1 세제곱 mm 넘게 막힘)", min(wr.values()) > 1.0, "가장 덜 막힌 값: " + ", ".join(f"{k} {v:.0f}" for k, v in wr.items()) + " 세제곱 mm")
    top = max(ZWF, ZF1, ZPC + K.FIT_D / 2 * 1.42 + 2.2)
    rows.add("추 M 을 쥠: 앞 끝 60 mm 이내, 쥔 손가락이 다른 것과 13.2 mm 이상", fing[0] >= X.FING_NEED and top <= 60, f"가장 앞은 뒤판 앞 {top:g} mm. 추 M 의 양옆을 쥔 손가락(지름 16, 끝 15 mm)에서 가장 가까운 것 {fing[1]} {fing[0]:.1f} mm")
    X.seen_row(rows, see)
    w = max(v for _, v in ordr)
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", w <= X.TOL_V, f"{len(ordr)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {w:.4f} 세제곱 mm")
    gaps = {"핀과 팔의 구멍": CL, "코끝과 추 M 의 홈": CL, "막대와 추 M 의 통": CL, "막대 끝과 옆벽(곧게 섰을 때)": XW - WT, "고리와 굵은 축": RHB - RAX}
    rows.add("스치는 짝의 옆 틈: 두 부품이 둘레로 0.3 씩 크게 뽑혀도 남음(0.6 넘음)", min(gaps.values()) > 0.6, ", ".join(f"{k} {v:.2f}" for k, v in gaps.items()) + " mm")
    X.print_rows(rows, PARTS)
    rows.add("꼬치 길이 5 mm 단위·15 이상, 길이 세 가지 아래", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and len({q["len"] for q in SKEWERS}) <= 3 and SK_B - K.BOARD_T >= ZB and RINGS == {2: 0, 4: 0}, f"{CUT_TXT}. 받침 꼬치는 뒤판과 받침판을 꿰고 받침판 앞으로 {SK_B - K.BOARD_T - ZB:.0f} mm 나옴. 멈춤 고리는 쓰지 않음")
    T = GUIDE["steps"]
    cut = sorted((int(p), int(c_)) for p, c_ in re.findall(r"(\d+) mm (\d+)개", T[0]))
    used = [(int(p), int(c_)) for t_ in T[1:] for p, c_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_)]
    tally = sorted((n_, sum(c_ for p, c_ in used if p == n_)) for n_ in {p for p, _ in used})
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [c_["use"] for c_ in SKEWERS]
    wrong_ = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    holes, want = [h_ for t_ in T[1:] for h_ in re.findall(r"(?<![A-Za-z0-9])[A-U]\d+", t_)], {}
    for c_ in SKEWERS:
        want[c_["len"]] = want.get(c_["len"], 0) + c_["count"]
    ok = not wrong_ and all(c_["count"] == len(c_["at"]) for c_ in SKEWERS) and cut == tally == sorted(want.items()) and 5 <= len(T) <= 9 and holes == [*H1, *H2]
    rows.add("학생 글: 기호·어려운 말 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {wrong_} {cut} {tally} {holes}")
    rows.build(cpu)
    return rows.rows


def _res(v):
    """plate_fe 처럼 묶음으로 돌려준 것에서 결과 dict 만"""
    return v if isinstance(v, dict) else next(q for q in v if isinstance(q, dict))


# ═════════════════ 그림 ═════════════════
SKC = ("#c8a165", "#6b4f2a")
PAL = {"받침판": ("#fde3c4", "#b45309"), "막대판": ("#cbd5e1", "#334155"), "추 M": ("#bfdbfe", "#1d4ed8"), "오른팔": ("#dcfce7", "#15803d"), "왼팔": ("#dcfce7", "#15803d")}
RGB = {"뒤판": (232, 211, 176), "받침판": (240, 190, 130), "막대판": (190, 200, 215), "추 M": (130, 175, 250), "오른팔": (150, 215, 170), "왼팔": (150, 215, 170)}


def flat(m):
    return K.D.man_plan(m).buffer(0.02).buffer(-0.02).simplify(0.03)


def front(t):
    d = {**statics(), **movers((t, 0.0))}
    return {k: (flat(m), PAL.get(k, SKC)) for k, m in d.items() if k not in ("뒤판", "바닥판")}


def board(f):
    f.path(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.2)
    for c in K.COLS:
        for j in range(1, K.ROWS + 1):
            f.path(Point(*K.hole(f"{c}{j}")).buffer(K.FIT_D / 2, 12), "#fff8ec", "#b08d5c", 0.7)


def marks(t):
    """앞에서 보이는 새김: (글자와 금, 아래 띠의 빗금)"""
    h, c = arm_pose(t)
    P = [(-9.0, -10.0), (-9.0, 10.0), (0.0, -4.0), (9.0, 10.0), (9.0, -10.0)]
    ln, ht = [LineString([(x, c + YKN + y) for x, y in P]).buffer(0.9), LineString([(-24.0, c + YW + 1.0), (24.0, c + YW + 1.0)]).buffer(0.4)], []
    x0, y0, a0 = arm_line(SW)
    put = lambda q: turn_(q, t) + (PX + float(arm_org(t)[0]), h)                                     # noqa: E731
    one = [LineString([put(arm_line(q)[:2]) for q in np.linspace(Q_ST, SW - WW, 9)]).buffer(0.6),
           LineString([put(np.array([x0, y0]) + turn_((x, y - WD), a0)) for x, y in ((-8.0, 8.0), (-4.0, -8.0), (0.0, 4.0), (4.0, -8.0), (8.0, 8.0))]).buffer(0.8)]
    band_ = band(0.6 - HB, -1.0, Q_ST, SW - WW)
    hs = [LineString([band(-HB, -1.0, q, q + 0.01, 1).exterior.coords[0], band(-HB, -1.0, q - 3.0, q - 2.99, 1).exterior.coords[-2]]).buffer(0.25).intersection(band_) for q in np.arange(Q_ST + 3.0, SW - WW, 3.2)]
    ho = [shapely.transform(g, lambda p: np.array([put(q) for q in p])) for g in hs if not g.is_empty]
    fl = lambda g: affinity.scale(g, -1, 1, origin=(0, 0))                    # noqa: E731
    return ln + one + [fl(one[0]), LineString([(-x + 0.0, y) for x, y in [put(np.array([x0, y0]) + turn_((x, y - WD), a0)) for x, y in ((8.0, 8.0), (4.0, -8.0), (0.0, 4.0), (-4.0, -8.0), (-8.0, 8.0))]]).buffer(0.8)], ho + [fl(g) for g in ho]


def pend(f, q, t):
    """앞에서 본 진자"""
    for k in ("막대판", "추 M 위 꼬치", "추 M 아래 꼬치", "오른팔", "왼팔", "추 M"):
        f.path(q[k][0], *q[k][1], 0.9)
    ln, ht = marks(t)
    hide = q["추 M"][0]                                 # 앞판에 가려진 금과 빗금은 안 그림
    f.path(unary_union([*ln[:2], *(g.difference(hide) for g in ln[2:])]), "#374151", "#374151", 0.2)
    f.path(unary_union(ht).difference(hide), "#92400e", "#92400e", 0.2)
    y = YP + YG
    f.path(unary_union([Polygon([(k * (XAR - 7.0), y - 2.0), (k * (XAR - 7.0), y + 2.0), (k * XAR, y)]) for k in (1, -1)]), "#b91c1c", "#b91c1c", 0.3)


def draw_assembly():
    f = K.Fig(1400, 900)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "추 M을 내리면(더움) 양 끝의 작은 추 W가 올라가요. 빨간 화살촉(무게 중심의 높이)은 받침판의 검은 금과 늘 나란해요", "s", "start", px=True)
    for x0, t, nm in ((235, -A, "차가움(추 M이 위)"), (690, A, "더움(추 M이 아래)")):
        q = front(t)
        f.at(x0, 620, 1.92)
        board(f)
        f.path(q["받침판"][0], *PAL["받침판"], 1.0)
        for h in H_B:
            f.path(q[f"꼬치 {h}"][0], *SKC, 0.6)
        f.path(unary_union([box(75.5, YP + YG - 0.5, 92.5, YP + YG + 0.5), box(-92.5, YP + YG - 0.5, -75.5, YP + YG + 0.5)]), "#111827", "#111827", 0.3)
        pend(f, q, t)
        f.path(q["축 꼬치"][0], *SKC, 0.7)
        f.path(q["턱 꼬치"][0], *SKC, 0.7)
        f.text(x0, 690, nm, "t", "middle", px=True)
        if t < 0:
            f.label(0.0, S_AX + 8, -60, 205, "진자를 거는 고리와 굵은 축", "start")
            f.label(-77.0, YP + YG, -112, 60, "고정 표시선", "start")
        else:
            f.label(-60.0, YP + YG, -112, 60, "무게 중심 화살촉", "start")
            x, y = turn_(arm_line(56.0)[:2], t) + (PX + float(arm_org(t)[0]), arm_pose(t)[0])
            f.label(x, y + 4, 20, 205, "위 띠(강철), 아래 띠(황동)", "start")
    d = {**statics(), **movers((0.0, 0.0))}
    pins = [k for k in d if "꼬치" in k]
    f.text(1150, 80, "추 M을 떼고 본 속", "t", "middle", px=True)
    iso(f, d, ["받침판", "막대판", "오른팔", "왼팔", "축 꼬치", "턱 꼬치"], 1150, 280, 1.6, 28, 18)
    f.text(1150, 480, "다 만든 모습", "t", "middle", px=True)
    iso(f, d, ["받침판", "막대판", "추 M", "오른팔", "왼팔", *pins], 1150, 680, 1.6, 28, 18)
    K.notes(f, 840, [f"● 추 M은 {DROP:.0f} mm쯤 내려가고, 작은 추 W는 {RISE:.0f} mm쯤 올라가요.", "● 추 M과 두 팔이 서로 걸려 있어서 하나만 따로 움직일 수 없어요."], x=40)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1400, 900)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"stand": (230, 290, 1.75), "rod": (610, 290, 1.75), "bob": (900, 260, 1.75), "arm-right": (1210, 210, 1.9), "arm-left": (1210, 470, 1.9)}
    more = {"stand": [f"판 두께 {ZB:g}, 굵은 축 지름 {2 * RAX:g}"], "rod": [f"판 두께 {ZR1 - ZR0:g}, 받침 핀 지름 {2 * RP:g}"], "bob": [f"앞판 두께 {ZF1 - ZF0:.1f}, 가로 홈의 높이 {2 * (HN + CL):.1f}"],
            "arm-right": [f"막대 두께 {ZA1 - ZA0:.1f}, 구멍 지름 {2 * (RP + CL):.1f}"], "arm-left": ["오른팔을 거울에 비춘 모양이에요"]}
    for p in PARTS:
        k = p["file"][4:-4]
        cx, cy, s = at[k]
        m = p["make"]()
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        m = m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, 0))
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 14, p["label"].split("(")[0], "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(b[2] + 3.3, b[5] - 0.2, 4.0):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate([f"세로 {2 * hh:.0f}, 높이 {b[5]:.0f}", *more[k]]):
            g.text(cx, cy + hh * s + 40 + 15 * i, tx, "s", "middle", px=True)
    K.notes(g, 800, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.", "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS) + ". 사 올 것은 없어요."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    q, T = front(0.0), GUIDE["steps"]
    only = lambda *ks: [q[k][0] for k in ks]                                  # noqa: E731
    base, rod, bob, arms = only("받침판"), only("막대판"), only("추 M"), only("오른팔", "왼팔")
    pm, pa, pt = only("추 M 위 꼬치", "추 M 아래 꼬치"), only("축 꼬치"), only("턱 꼬치")
    up_ = [h for h in H_B if h[1:] in ("1", "5")]
    back = lambda gs: [affinity.scale(g, -1, 1, origin=(0, 0)) for g in gs]      # noqa: E731  엎어 놓은 것을 위에서 본 모습(좌우가 바뀜)
    desk, bm = box(-118, 0, 118, 178), movers((0.0, 0.0))["추 M"]
    walls, tubes = [K.D.man_slice(bm, ZA1 - 1.0)], [K.D.man_slice(bm, ZM0 + 1.0)]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=base + [circ(K.SKEWER_D / 2 + 0.4, K.hole(h)) for h in up_], sk=[h for h in H_B if h not in up_], text=[(K.hole(h)[0] + (9.5 if h[0] == "F" else -9.5), K.hole(h)[1] - 1.5, h) for h in up_], stack=[("뒤판", K.BOARD_T, "board"), ("받침판", ZB, "new")], stack_title="받침 꼬치 옆모습"),
        dict(cap=T[2], new=back(arms), old=[desk, *back(bob), *back(walls)]),
        dict(cap=T[3], new=back(rod), old=[desk, *back(bob), *back(walls), *back(arms)]),
        dict(cap=T[4], new=back(pm), old=[desk, *back(bob), *back(arms), *back(rod), *back(tubes)]),
        dict(cap=T[5], new=rod + arms + bob + pa, old=base, sk_old=H_B),
        dict(cap=T[6], new=pt, old=base + rod + arms + bob, sk_old=H_B),
        dict(cap=T[7], new=bob, old=base + rod + arms, sk_old=H_B),
    ]
    at = K.Fig.at
    K.Fig.at = lambda f, x, y, k: at(f, x, y, 0.84 * k)       # 뒤판 위로 나온 고리가 칸 끝에 안 잘리게 이 그림만 조금 작게
    try:
        return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=430,
                            note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 셋째부터 다섯째 칸은 책상에 엎어 놓고 위에서 본 모습이라 좌우가 바뀌어 보여요."])
    finally:
        K.Fig.at = at


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, mv, st = GUIDE["steps"], movers((0.0, 0.0)), statics()
    pr = lambda f_, m: dict(kind="print", file=f"{NO}-{f_}.stl", solid=m)     # noqa: E731
    s_ = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)          # noqa: E731
    return dict(turn=0, view=dict(az=28, el=20), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("stand", st["받침판"]), *(s_(SK_B, h, st[f"꼬치 {h}"]) for h in H_B)]),
        dict(text=T[2], add=[pr("bob", mv["추 M"]), pr("arm-right", mv["오른팔"]), pr("arm-left", mv["왼팔"])]),
        dict(text=T[3], add=[pr("rod", mv["막대판"])]),
        dict(text=T[4], add=[s_(SK_L, "추 M 의 위쪽 옆 구멍", mv["추 M 위 꼬치"]), s_(SK_L, "추 M 의 아래쪽 옆 구멍", mv["추 M 아래 꼬치"])]),
        dict(text=T[5], add=[s_(SK_C, "받침판의 굵은 축", st["축 꼬치"])]),
        dict(text=T[6], add=[s_(SK_L, "받침판 아래의 두 옆벽", st["턱 꼬치"])]),
        dict(text=T[7], add=[]),
    ])


def steps3d_table():
    """셋째부터 다섯째 단계만: 책상에 엎어 놓은 모습(뒷면이 위). 단계 그림 step-03, 04, 05 는 이것으로 찍음"""
    mv = {k: m.translate((0.0, -YP, -ZWF)).rotate((90.0, 0.0, 0.0)).rotate((0.0, 180.0, 0.0)) for k, m in movers((0.0, 0.0)).items()}
    T = GUIDE["steps"]
    pr = lambda f_, k: dict(kind="print", file=f"{NO}-{f_}.stl", solid=mv[k])      # noqa: E731
    s_ = lambda at, k: dict(kind="skewer", len=SK_L, at=at, solid=mv[k])      # noqa: E731
    return dict(turn=0, view=dict(az=20, el=52), steps=[*(dict(text=t, add=[]) for t in T[:2]), dict(text=T[2], add=[pr("bob", "추 M"), pr("arm-right", "오른팔"), pr("arm-left", "왼팔")]), dict(text=T[3], add=[pr("rod", "막대판")]),
                                                         dict(text=T[4], add=[s_("위쪽 옆 구멍", "추 M 위 꼬치"), s_("아래쪽 옆 구멍", "추 M 아래 꼬치")]), *(dict(text=t, add=[]) for t in T[5:])])


if __name__ == "__main__":
    X.job_main(globals())
