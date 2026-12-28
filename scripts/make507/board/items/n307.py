"""307 세 다리 탈진기 변형: 바퀴에 긴 다리 셋과 축 가까운 작은 이 셋이 있음. 긴 다리 끝의 갈고리는 진자 판의 멈춤 이 D·E 에 걸려 서고, 작은 이는 판 구멍의 팔레트 A·B 를 밂(원본 models/m307.ts, 설계표 docs/mm507-sheets/307.md)
핵심 생각: 멈추는 일과 미는 일이 다른 반지름, 다른 층에서 일어남. 판은 뒤 층, 긴 다리와 D·E 는 앞 층. 작은 이는 두 층을 다 지나 판의 구멍 속에서 A·B 와 만남.
D·E 의 닿는 면은 매단 축을 가운데로 한 원호라서, 걸린 동안 판이 흔들려도 바퀴가 꼼짝 않음. 바퀴는 추가 아니라 헐거운 굴대의 비빔으로 떠밂(292, 306 과 같은 꼴: 추로 돌리면 헛도는 30도 동안 빨라져 다리가 멈춤 이를 세게 침).
손잡이와 진자는 덮개에서 솟은 통(받침 통)을 속에 품음(306 과 같은 꼴).
좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 각은 반시계가 +(바퀴는 시계 방향으로 가므로 줄어듦). 진자 각이 + 이면 판이 오른쪽."""
import inspect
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

if __name__ == "__main__":                            # 검사에서 셈을 나눠 돌릴 때(run_jobs)
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import checks as X  # noqa: E402
import checks_fe as XF  # noqa: E402
import checks_plate as XP  # noqa: E402
import core as K  # noqa: E402

NO = 307
NAME = "세 다리 탈진기 변형"
MODEL = "m307"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k307.ts K307, 모델 단위) ═════════════════
ORG = dict(CO=1.85, RHO=0.996243, RI=0.25, HA=0.2349, amp=7.5, view=((0.0, 1.8, 6.8), (0.0, 1.8, 0.0), (0.0, 1.3)))
S = 53.0                                              # 모델 1 단위의 mm
R, CO = ORG["RHO"] * S, ORG["CO"] * S                 # 갈고리 끝이 도는 반지름 52.8, 매단 축에서 바퀴 축까지 98.05
RI, HPA, HPB = 31.5, 25.8, 25.4                      # 작은 이 끝의 반지름(원본 비로는 13.2), 팔레트 A 와 B 의 끝이 바퀴 축에서 위아래로 떨어진 거리(어긋난 109가지 모두에서 작은 이를 만나고, 멈춘 작은 이는 안 건드리게 고름)
XPA, XPB = 10.2, -11.6                                # 진자가 가운데일 때 A 의 왼쪽 면, B 의 오른쪽 면의 가로 자리
PA_, PB_ = (8.0, 1.5, 0.8), (8.0, 1.5, 1.9)           # 팔레트 A, B 의 (폭, 끝이 평평한 데, 그 뒤로 비스듬히 물러난 높이). 물러난 데는 멈춘 작은 이가 지나감
GW, LIFT = 0.7, 1.4                                   # 바퀴 구멍의 틈(한쪽. 바퀴는 굴대에 매달려 이만큼 처짐), 판이 네모 굴대에서 들릴 수 있는 높이
O1 = (0.0, 69.4)                                      # 굴대에 매달린 바퀴의 가운데
W0 = (0.0, O1[1] + GW - 0.02)                         # 바퀴를 받치는 굴대의 축
F0 = (0.0, O1[1] + CO)                                # 매단 축(진자 굴대)
RROOT = 2.8                                           # 팔레트 뿌리의 둥글림
RTIP, RTTH, RJAW, RPAL = 1.4, 1.2, 1.0, 0.6           # 갈고리 끝, 작은 이 끝, 멈춤 이, 팔레트 모서리의 둥글림
AE, AD, REL = -4.0, 183.0, 0.8                        # E, D 에 걸린 갈고리 끝의 방향(축에서), 놓아주는 진자 각
STOP = 8.5                                             # 진자가 멈춤에 닿는 각
SLOP = 1.3                                            # 멈춤과 판이 홀쭉하고 굴대가 쏠리면 더 흔들릴 수 있는 각

# ═════════════════ 앞뒤(z, 뒤판 앞면 = 0) ═════════════════
ZB, PAD, GZ = 10.4, 0.5, 0.4                          # 받침판 앞면, 축 둘레의 돋움, 앞뒤 틈
ZP0, ZP1, ZPB = 11.3, 21.9, 22.4                      # 바퀴와 판의 뒷면, 앞면, 판의 축 둘레 돋움의 앞면
ZPL, ZL0, ZSH = 15.9, 17.0, ZP1 + 0.3                 # 판(뒤 층)의 앞면, 긴 다리(앞 층)의 뒷면, 바퀴가 앞으로 못 나오게 막는 굴대의 턱
ZC0, ZC1 = ZPB + GZ, 31.2                             # 덮개
ZH1, ZBO1, ZIN, ZH2 = ZC1 + 0.8, 53.6, 54.0, 60.0     # 손잡이와 진자의 뒷면, 받침 통의 앞 끝, 손잡이 속의 바닥, 앞면

# ═════════════════ 굴대 ═════════════════
RJB, GJ = 6.5, 0.25                                   # 굴대의 뒤 받침, 틈(한쪽)
RW, RJF, RPF = 7.0, 8.0, 10.4                                   # 바퀴가 얹히는 굴대, 손잡이 굴대의 앞 받침, 진자 굴대의 앞 받침
SQ, GSQ = 15.0, 0.15                                  # 판을 돌리는 네모 굴대, 틈
BWALL, GBO = 4.0, 0.7                                 # 받침 통의 살, 받침 통과 손잡이 속 벽의 틈
RCORE, ZLK = 5.1, 4.6                                 # 굴대의 목, 누운 꼬치(굴대가 앞으로 안 빠지게)의 높이
RLIP, ZLIP, RNK = 6.4, 2.15, 2.4                      # 굴대 끝의 턱의 반지름, 비탈이 시작하는 높이, 목이 굵어지는 데의 둥글림
RBN = 2.2                                             # 목을 지나는 가는 구멍
RBC, RBP = 4.4, 6.8                                   # 손잡이, 진자 굴대 속의 구멍(둘레에 벽 4겹이 생겨 속까지 단단함)
RFA, RFB = 2.0, 5.0                                   # 굴대가 손잡이의 앞벽과 만나는 구석의 둥글림(반지름 쪽, 앞뒤 쪽)
ZFB = ZBO1 - RFB - 0.2                                # 받침 통이 굴대를 받치는 앞 끝(그 앞은 굴대의 둥글림이 들게 벌어짐)
HWALL = 3.0                                           # 받침 통을 품는 손잡이의 벽
LH, RBOB = 32.0, 8.0                                  # 진자의 손잡이(축에서 끝까지), 끝의 반지름
RCR, RCE = 16.6, 7.0                                  # 손잡이 끝의 가운데, 반지름

# ═════════════════ 바퀴와 판과 덮개 ═════════════════
RHW = 13.2                            #                    # 바퀴의 통, 바퀴 구멍의 뒤 귀를 깎은 반지름(받침의 고깔이 들어, 뒤집으면 덮개가 안 닫힘), 고깔의 높이
PWX, PYB, PRB = 1.49 * S, -0.05 * S, 47.0             # 병 모양 판의 반폭, 가장 넓은 높이(바퀴 축에서), 거기서 바닥까지
STEM, RHP = 18.0, 14.6                                # 판을 매단 막대의 폭, 매단 축 둘레의 반지름
ROOM, WALL_ = 1.9, 3.0                                # 움직이는 것과 벽의 틈, 벽의 살
BAR, GAP, TIE, GX, WR = 2.6, 6.2, 2.6, 15.6, 1.5      # 덮개의 가로 살 폭과 틈, 세로 살 폭과 틈, 창 모서리의 둥글림
SK_PEG, SK_BACK, SK_L = 35, -5.6, 30                  # 받침 꼬치의 길이와 뒤 끝, 빗장 꼬치의 길이
PEGS = ("F1", "P1", "D2", "R2", "A6", "U6", "A9", "U9", "C11", "S11", "E12", "Q12", "I14", "M14")


VTOP = 43.0                                           # 진자 축에서 이만큼 아래까지는 창을 안 냄(덮개가 진자의 통 둘레에서 안 부러지게)
ROW, COL_X = 0.0, (GX + TIE) / 2                       # 살창의 가로줄과 세로줄이 바퀴 축에서 비켜난 거리(원본의 눈 자리에서 A·B 와 구멍의 가장자리가 가장 덜 가려지게)


# ═════════════════ 도우미 ═════════════════
def _flat(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def circ(r, c=(0.0, 0.0), n=48):
    return Point(*c).buffer(r, n)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=96, r1=None):
    return mf.Manifold.cylinder(z1 - z0, r, r if r1 is None else r1, n).translate((x, y, z0))


def rev(prof, n=96):
    return mf.Manifold.revolve(mf.CrossSection([prof]), n)


def pol(r, a, c=(0.0, 0.0)):
    return c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG)


def put(g, a, c):
    return affinity.translate(affinity.rotate(g, a, origin=(0, 0)), *c)


def place(m, a, c, z=0.0):
    return m.rotate((0.0, 0.0, float(a))).translate((float(c[0]), float(c[1]), float(z)))


def unary(q):
    return mf.Manifold.batch_boolean(list(q), mf.OpType.Add)


def big(g):
    return max(getattr(g, "geoms", [g]), key=lambda p: p.area)


def parts_of(g):
    return [p for p in getattr(g, "geoms", [g]) if not p.is_empty]


def groove(seg, z, d=0.8):
    c = lambda p: mf.Manifold.cylinder(d + 0.05, d + 0.05, 0.0, 12).rotate((180.0, 0.0, 0.0)).translate((*p, z + 0.05))      # noqa: E731
    return unary([mf.Manifold.batch_hull([c(a), c(b)]) for a, b in seg])


# ═════════════════ 바퀴와 판의 윤곽 ═════════════════
EPS = 28.0                                            # 다리의 무릎이 갈고리 끝보다 뒤처진 각
B1 = 10.5                                             # E 에 걸린 때 작은 이 0 이 꼭대기보다 앞선 각
TH0 = AE                                              # 진자가 가운데이고 다리 0 이 E 에 걸린 때 다리 0 갈고리 끝의 방향


def _turn(p, a):
    return p[0] * math.cos(a * DEG) - p[1] * math.sin(a * DEG), p[0] * math.sin(a * DEG) + p[1] * math.cos(a * DEG)


def leg():
    """긴 다리 하나: 갈고리 끝이 +x, 도는 쪽(시계 방향)이 아래. 곧은 다리의 끝(무릎)에서 갈고리가 앞으로 솟음"""
    tip, knee, root = circ(RTIP, (R - RTIP, 0.0)), circ(4.6, _turn((R - 5.2, 0.0), EPS)), circ(6.0, _turn((12.0, 2.5), EPS))
    return unary_union([unary_union([root, knee]).convex_hull, unary_union([tip, knee]).convex_hull])


def tooth():
    """작은 이 하나: 끝이 +x"""
    return unary_union([circ(RTTH, (RI - RTTH, 0.0)), circ(1.0, (9.0, -1.0)), circ(1.0, (9.0, 8.0))]).convex_hull


@lru_cache(None)
def teeth_plan():
    """바퀴 뒤 층의 윤곽(바퀴 각 0): 작은 이 셋과 통. 이 k 는 90 + B1 빼기 120 k 도"""
    g = unary_union([affinity.rotate(tooth(), 90.0 + B1 - 120.0 * k, origin=(0, 0)) for k in range(3)] + [circ(RHW)])
    return Polygon(big(g.buffer(2.0, 24).buffer(-2.0, 24)).exterior).simplify(0.002)


@lru_cache(None)
def wheel_plan():
    """바퀴 앞 층의 윤곽(바퀴 각 0): 긴 다리 셋과 작은 이 셋. 다리 k 는 TH0 빼기 120 k 도"""
    g = unary_union([affinity.rotate(leg(), TH0 - 120.0 * k, origin=(0, 0)) for k in range(3)] + [circ(RHW)])
    g = unary_union([g.buffer(3.0, 24).buffer(-3.0, 24), teeth_plan()])
    return Polygon(big(g.buffer(RROOT, 24).buffer(-RROOT, 24)).exterior).simplify(0.002)


RROOT = 3.6                                           # 긴 다리와 작은 이 사이 구석의 둥글림
YNK = -41.0                                           # 판의 목이 두꺼워지기 시작하는 높이(매단 축에서). 45도 비탈로 두꺼워져 힘이 한 데 안 몰림
CW_ = (0.0, CO)                                       # 바퀴 축을 원점으로 볼 때의 매단 축
TS = 8.0                                              # 멈춤 이의 두께(매단 축 쪽으로 잰 것)


@lru_cache(None)
def stops_plan():
    """멈춤 이 (E, D)(바퀴 축이 원점, 진자가 가운데). 닿는 면은 매단 축이 가운데인 원호. 안쪽 끝은 갈고리 끝이 지나가는 둥근 길로 깎아, 놓은 갈고리에 안 닿게 함"""
    out = []
    for sg, ang in ((1, AE), (-1, AD)):
        t = pol(R - RTIP, ang)
        d, a = math.hypot(t[0], t[1] - CO), math.degrees(math.atan2(t[1] - CO, t[0]))
        r0, r1 = (d + RTIP, d + RTIP + TS) if sg > 0 else (d - RTIP - TS, d - RTIP)
        q = np.linspace(a - sg * (REL + 6.0), a + sg * (STOP + SLOP + 2.5), 80)
        g = Polygon([pol(r0, x, CW_) for x in q] + [pol(r1, x, CW_) for x in q[::-1]])
        g = g.difference(affinity.rotate(circ(R - RTIP + RJAW / 2, n=128), -sg * REL, origin=CW_))
        g = g.difference(affinity.rotate(circ(RI + 2.0, n=64), sg * (STOP + SLOP - 0.1), origin=CW_))      # 끝까지 흔들려도 작은 이의 끝이 안 닿게
        out.append(big(g).buffer(-RJAW, 16).buffer(RJAW, 16).simplify(0.002))
    return tuple(out)


@lru_cache(None)
def hole_plan():
    """판의 가로로 긴 구멍(바퀴 축이 원점, 진자가 가운데): 위에서 A, 아래에서 B 가 들어와 있음"""
    h_, w = RI + 3.6, RI + 22.0
    jaw = lambda x, h, sg, q: Polygon([(x, sg * h), (x + sg * q[1], sg * h), (x + sg * q[0], sg * (h + q[2])), (x + sg * q[0], sg * 80.0), (x, sg * 80.0)])      # noqa: E731
    h = LineString([(-(w - h_), 0.0), (w - h_, 0.0)]).buffer(h_, 64).difference(unary_union([jaw(XPA, HPA, 1, PA_), jaw(XPB, HPB, -1, PB_)]))
    h = h.buffer(-RROOT, 24).buffer(RROOT, 24).buffer(RPAL, 16).buffer(-RPAL, 16)
    return Polygon(big(h.difference(unary_union(stops_plan()).buffer(0.01))).exterior).simplify(0.002)


@lru_cache(None)
def plate_out():
    """판의 바깥 윤곽(매단 축이 원점): 아래가 둥글게 부푼 병 모양에 멈춤 이와 막대와 축 둘레를 더한 것"""
    p = [(PWX * math.cos(a * DEG), PYB + PRB * math.sin(a * DEG)) for a in range(180, 361, 4)]
    q = [((1 - t) ** 2 * PWX + 2 * (1 - t) * t * PWX + t * t * 0.22 * S, (1 - t) ** 2 * PYB + 2 * (1 - t) * t * 0.75 * S + t * t * 1.05 * S) for t in np.linspace(0.05, 1.0, 20)]
    b = Polygon([*p, *q, *((-x, y) for x, y in q[::-1])])
    g = unary_union([affinity.translate(unary_union([b, *(s.buffer(1.0) for s in stops_plan())]), 0.0, -CO), box(-STEM / 2, -CO + S - 3.0, STEM / 2, 0.0), circ(RHP)])
    return Polygon(g.buffer(14.0, 32).buffer(-14.0, 32).exterior).simplify(0.004)


@lru_cache(None)
def plate_eye():
    """판의 네모 구멍(매단 축이 원점): 옆은 틈 GSQ, 위는 굴대에 얹히고(판이 매달림), 아래로는 LIFT 만큼 길어 판이 들릴 수 있음"""
    c = box(-99.0, -99.0, 99.0, SQ / 2 + 0.03)
    g = unary_union([affinity.translate(SQH.buffer(GSQ, join_style=2).intersection(c), 0.0, -v) for v in np.linspace(0.0, LIFT, 29)])
    return Polygon(big(g.buffer(0.02)).exterior).simplify(0.03).buffer(-0.01)


@lru_cache(None)
def plate_plan():
    return plate_out().difference(affinity.translate(hole_plan(), 0.0, -CO))


@lru_cache(None)
def raised_plan():
    """판에서 앞 층까지 두꺼운 데(매단 축이 원점): 멈춤 이 둘과, 긴 다리가 안 지나는 목"""
    free = unary_union([put(circ(R + 3.0, (0.0, -CO)), a, (0.0, 0.0)) for a in np.linspace(-STOP - SLOP - 1, STOP + SLOP + 1, 25)])
    neck = big(plate_out().difference(free)).buffer(-1.5, 16).buffer(1.5, 16)
    return unary_union([neck.intersection(plate_out()), *(affinity.translate(s, 0.0, -CO) for s in stops_plan())])


SQH = box(-SQ / 2, -SQ / 2, SQ / 2, SQ / 2).intersection(circ(9.5, n=64)).difference(Polygon([(-7.6, -1.26), (-4.16, 7.6), (-7.6, 7.6)]))      # 한 귀를 비스듬히(위와 옆이 다르게) 깎아, 돌리거나 판을 뒤집으면 안 들어감


@lru_cache(None)
def wheel():
    m = K.prism(teeth_plan(), ZP0, ZP1) + K.prism(wheel_plan(), ZL0, ZP1) - _cyl(RW + GW, 0.0, 60.0, n=128)
    return m - groove(MARK, ZP1, 0.8)                 # 바퀴가 몇 번 갔는지 세는 다리의 줄


MARK = [(pol(17.0, TH0 + EPS + 8.0), pol(R - 8.0, TH0 + EPS + 2.0))]


@lru_cache(None)
def plate():
    neck, stops = [g for g in parts_of(raised_plan()) if g.bounds[3] > -20.0], [g for g in parts_of(raised_plan()) if g.bounds[3] <= -20.0]
    wedge = K.prism(Polygon([(YNK - 0.1, ZPL - 0.1), (YNK + ZP1 - ZPL, ZP1), (YNK + ZP1 - ZPL, ZP1 + 9.0), (YNK - 20.0, ZP1 + 9.0), (YNK - 20.0, ZPL - 0.1)]), -60.0, 60.0).rotate((90, 0, 90))
    m = K.prism(plate_plan(), ZP0, ZPL) + K.prism(unary_union(neck), ZPL - 0.1, ZP1) - wedge + K.prism(unary_union(stops), ZPL - 0.1, ZP1) + _cyl(RHP - 1.0, ZP1 - 0.1, ZPB)
    return m - K.prism(plate_eye(), 0.0, 60.0)


# ═════════════════ 굴대가 한 몸인 손잡이와 진자(축이 원점) ═════════════════
def shaft_tail():
    """뒤 받침과 누운 꼬치가 걸리는 목 [(반지름, 높이)](292 와 같은 꼴)"""
    zt = ZLK + 2.75
    neck_ = [(RCORE + RNK * (1 - math.cos(a)), zt - RNK + RNK * math.sin(a)) for a in np.linspace(0.0, math.acos(1 - (RJB - RCORE) / RNK), 10)]
    return [(0.0, 0.5), (RLIP - 0.4, 0.5), (RLIP, 0.9), (RLIP, ZLIP), (RCORE, ZLIP + RLIP - RCORE), *neck_, (RJB, zt), (RJB, ZB + 0.2)]


def shaft_root(r0):
    """굴대가 손잡이의 앞벽과 만나는 데의 둥글림 [(반지름, 높이)] 뒤에서 앞으로"""
    return [(r0 + RFA * (1 - math.cos(a)), ZIN - RFB + RFB * math.sin(a)) for a in np.linspace(0.0, math.pi / 2, 16)]


def bore(*steps):
    """앞에서 뚫린 구멍. steps [(반지름, 그 반지름이 끝나는 뒤쪽 높이)] 앞에서 뒤로: 뒤로 갈수록 45도로 좁아지고 마지막에 목을 지나는 가는 구멍이 남음"""
    p, rs = [(0.0, ZH2 + 1.0), (steps[0][0], ZH2 + 1.0)], [*(q[0] for q in steps), RBN]
    for (rb, z0), nx in zip(steps, rs[1:]):
        p += [(rb, z0 + rb - nx), (nx, z0)]
    return rev([*p, (RBN, -1.0), (0.0, -1.0)][::-1], 64)


RVV = 0.6                                             # 앞벽 속의 가는 구멍(둘레마다 벽 4겹이 생겨 속까지 단단함)의 반지름


def void_rings(r0):
    """앞벽의 가는 구멍 고리들의 반지름"""
    rb = RBC if r0 == RJF else RBP
    return [rb + 4.0, rb + 8.2]


def voids(r0):
    one = rev([(0.0, ZIN + 1.0), (RVV, ZIN + 1.65), (RVV, ZH2 + 1.0), (0.0, ZH2 + 1.0)], 12)
    return unary([one.translate((*pol(q, 360.0 / n * i), 0.0)) for q in void_rings(r0) for n in [math.ceil(2 * math.pi * q / 3.7)] for i in range(n)])


def boss_r(r0):
    """받침 통의 바깥 반지름"""
    return r0 + GJ + BWALL


def cup_r(r0):
    """손잡이 속 웅덩이의 반지름"""
    return boss_r(r0) + GBO


@lru_cache(None)
def pend_plan():
    h = cup_r(RPF) + HWALL
    return unary_union([circ(h), LineString([(0, 0), (0, -LH + RBOB)]).buffer(RBOB, 32)]).buffer(6.0, 24).buffer(-6.0, 24)


@lru_cache(None)
def crank_plan():
    h = cup_r(RJF) + HWALL
    return unary_union([circ(h), LineString([(0, 0), (RCR, 0)]).buffer(RCE, 32)]).buffer(6.0, 24).buffer(-6.0, 24)


def _grip(g, r0, z0):
    """손잡이의 몸(뒤가 트인 웅덩이로 받침 통을 품음)과 굴대의 앞부분"""
    m = K.prism(g, ZH1, ZH2) - _cyl(cup_r(r0), 0.0, ZIN, n=128)
    return m + rev([(0.0, z0), (r0, z0), *shaft_root(r0), (r0 + RFA, ZIN + 0.05), (0.0, ZIN + 0.05)], 128) - voids(r0)


@lru_cache(None)
def crank():
    z = ZB + PAD + 0.1                                # 받침보다 앞에서 굵어짐
    m = _grip(crank_plan(), RJF, ZSH) + rev([*shaft_tail(), (RJB, z), (RW, z + RW - RJB), (RW, ZSH + 0.05), (0.0, ZSH + 0.05)], 128)
    return m - bore((RBC, 14.0))


@lru_cache(None)
def pendulum():
    hi = ZC0 + 0.6
    m = _grip(pend_plan(), RPF, ZB + 1.0) - _cyl(99.0, 0.0, hi)
    m += K.prism(SQH, ZB + 0.6, hi + 0.05) + rev([*shaft_tail(), (RJB, ZB + 0.65), (0.0, ZB + 0.65)], 128)
    return m - bore((RBP, hi + 2.5), (RBC, 14.0)) - groove([((0.0, -LH + 3.0), (0.0, -RBP - 11.0))], ZH2)


XLK = RCORE + K.SKEWER_REF / 2 + 0.25                 # 누운 꼬치의 줄이 굴대 축에서 떨어진 거리


# ═════════════════ 받침(벽이 한 몸)과 덮개 ═════════════════
def swept(amp, more=0.0):
    g = plate_out().buffer(more, 16) if more else plate_out()
    return unary_union([put(g, a, F0) for a in np.linspace(-amp, amp, 41)])


STOP_Y = (W0[1] + PYB - 14.0, W0[1] + PYB + 14.0)                 # 판의 옆이 닿는 멈춤의 높이


@lru_cache(None)
def cavity():
    """벽 안쪽(제자리): 판이 더 흔들릴 수 있는 데까지 비우고, 양옆의 멈춤만 정한 각에서 닿게 함"""
    free = Polygon(big(unary_union([swept(STOP + SLOP, ROOM), circ(R + ROOM + 0.3, O1)]).buffer(6.0, 24).buffer(-6.0, 24)).exterior)
    stop = box(-200, STOP_Y[0], 200, STOP_Y[1]).difference(Polygon(big(swept(STOP)).exterior))
    g = free.difference(stop)
    return Polygon(big(g.buffer(-1.0, 16).buffer(1.0, 16)).exterior).simplify(0.01)


@lru_cache(None)
def outline():
    g = unary_union([cavity().buffer(WALL_, 24), *(circ(5.0, K.hole(h)) for h in PEGS), LineString([(F0[0] - 18.0, F0[1] - XLK), (F0[0] + 13.0, F0[1] - XLK)]).buffer(6.0)])      # 끝의 것은 누운 꼬치의 홈 둘레의 살
    return Polygon(big(g.buffer(8.0, 24).buffer(-8.0, 24)).exterior).simplify(0.01)


def lock_lines():
    """누운 꼬치 둘: 받침 뒤의 홈에 놓고 옆으로 밀어 끼움 [(왼 끝 x, 오른 끝 x, y)]"""
    return [(c[0] + 14.0 - SK_L, c[0] + 14.0, c[1] - XLK) for c in (W0, F0)]


SLIDE = 24.0                                          # 빗장 꼬치를 홈에 눕힌 뒤 옆으로 밀어 넣는 거리


@lru_cache(None)
def wall_plan():
    w = outline().difference(cavity())
    return w.buffer(-0.95, 16).buffer(0.95, 16).intersection(outline())


SAG = 0.13                                            # 뒤 구멍의 아래가 트여 있어 굴대가 두 모서리 사이로 더 내려앉는 양
HLK = 2.725                                           # 굴대 둘레 빗장 자리의 반 폭: 가장 굵은 꼬치에 맞춰 꼬치 지름과 무관하게(꼬치를 꼭 무는 것은 그 양옆의 홈)
SLOT = 8.4                                            # 굴대 구멍 곁에서 빗장 홈이 앞까지 뚫린 데의 반길이(홈의 지붕과 굴대 구멍 사이에 얇은 살이 안 남게)


def bore_plan():
    """받침의 굴대 구멍과 그 아래로 이어진 빗장 자리(굴대 축이 원점)"""
    g = unary_union([circ(RJB + GJ, n=64), box(-SLOT, -XLK - HLK, SLOT, -XLK + HLK)])
    return g.buffer(0.5, 24).buffer(-0.5, 24).union(circ(RJB + GJ, n=64)).simplify(0.003)


@lru_cache(None)
def base():
    m = K.prism(outline(), 0.0, ZB) + K.prism(wall_plan(), ZB - 0.1, ZC0)
    m += _cyl(RHW - 0.2, ZB - 0.1, ZB + PAD, *W0) + _cyl(RHP - 1.2, ZB - 0.1, ZB + PAD, *F0)
    m -= unary([K.prism(affinity.translate(bore_plan(), *c), -1.0, 20.0) for c in (W0, F0)] + [_cyl(K.FIT_D / 2, -1.0, 60.0, *K.hole(h), n=48) for h in PEGS])
    w, v = K.FIT_D / 2, K.SKEWER_D / 2                                       # 꼭 끼는 폭(빗장 꼬치가 저절로 안 빠지게), 꼬치에 닿는 45도 지붕
    top = ZLK + v * math.sqrt(2)
    sec = Polygon([(-w, -1.0), (w, -1.0), (w, top - w), (0.0, top), (-w, top - w)])
    cut = []
    for a, b, y in lock_lines():
        L = b + 0.6 - (a - SLIDE)
        cut.append(K.prism(sec, 0.0, L).transform([[0.0, 0.0, 1.0, a - SLIDE], [1.0, 0.0, 0.0, y], [0.0, 1.0, 0.0, 0.0]]))
    return m - unary(cut)


@lru_cache(None)
def windows():
    """덮개 살창의 창들(뒷면에서 본 크기)"""
    fix = unary_union([box(-30.0, F0[1] - VTOP, 30.0, 400.0), circ(boss_r(RJF) + 3.8, W0), *(circ(7.0, K.hole(h)) for h in PEGS)])
    g, out = cavity().buffer(-1.0).difference(fix), []
    nx, ny = GX + TIE, GAP + BAR
    for j in range(-9, 16):
        for i in range(-7, 7):
            x, y = i * nx + COL_X, O1[1] + ROW + j * ny        # 창의 가로줄이 A·B 의 미는 면(축에서 위아래로 25~32 mm) 앞에 옴
            q = box(x - GX / 2, y - GAP / 2, x + GX / 2, y + GAP / 2).intersection(g)
            for p in parts_of(q):
                out += [v.simplify(0.003) for v in parts_of(p.buffer(-WR).buffer(WR, 12)) if v.area > 14.0]
    return out


_V = ORG["view"]
EYE = X.model_eye(_V[0], (_V[1][0], _V[1][1], 0.03), (O1[0], O1[1] + (_V[1][1] - _V[2][1]) * S, (ZP0 + ZP1) / 2), S)      # 원본을 처음 볼 때의 눈


def cover_plan():
    return outline().difference(unary_union(windows()))


@lru_cache(None)
def cover(e=0.0):
    """e: 창의 벽마다 넓게 뽑힌 양"""
    m = K.prism(outline(), ZC0, ZC1)
    k = (EYE[2] - ZC1) / (EYE[2] - ZC0)               # 창의 벽이 원본의 눈 자리를 향함
    cut = [mf.Manifold.extrude(mf.CrossSection([[(x - EYE[0], y - EYE[1]) for x, y in p.buffer(e, 8).exterior.coords[:-1]]], mf.FillRule.NonZero), ZC1 - ZC0 + 0.02, 0, 0.0, (k, k)).translate((EYE[0], EYE[1], ZC0 - 0.01)) for p in windows()]
    m -= unary(cut)
    for c, r0 in ((W0, RJF), (F0, RPF)):
        rb = boss_r(r0)
        m += rev([(0.0, ZC1 - 0.1), (rb + 2.4, ZC1 - 0.1), *((rb + 0.6 - 0.6 * math.sin(a), ZC1 + 0.6 - 0.6 * math.cos(a)) for a in np.linspace(0, math.pi / 2, 6)), (rb, ZBO1), (0.0, ZBO1)], 128).translate((*c, 0.0))
    m -= unary([_cyl(r0 + GJ, 0.0, 60.0, *c, n=128) + _cyl(r0 + GJ, ZFB, ZBO1 + 0.05, *c, n=128, r1=r0 + GJ + 1.85) for c, r0 in ((W0, RJF), (F0, RPF))])      # 앞 끝은 굴대의 둥글림이 들게 귀를 깎음
    return m - unary([_cyl(K.FIT_D / 2, 0.0, 60.0, *K.hole(h), n=48) for h in PEGS])


# ═════════════════ 움직임: (진자 각, 바퀴 각) 자세 지도 ═════════════════
THIRD = 120.0                                         # 다리 셋이 똑같으므로 바퀴는 120도마다 되풀이됨


@lru_cache(None)
def layers(ew=0.0, ep=0.0):
    """층마다 (바퀴 윤곽, 판에서 비켜야 할 살, 구멍인가). ew, ep: 바퀴와 판이 둘레로 통통한 양"""
    f = lambda g, e: g.buffer(e, 16).simplify(0.002) if e else g            # noqa: E731
    return [(f(wheel_plan(), ew), f(unary_union(stops_plan()), ep), False), (f(teeth_plan(), ew), f(hole_plan(), -ep), True)]


def hit_map(psis, ew=0.0, ep=0.0, d=(0.0, 0.0), st=0.1):
    """진자 각마다 바퀴 각 0~120도(st 도 걸음)에서 바퀴가 판에 닿는가(앞 층은 긴 다리와 멈춤 이, 뒤 층은 작은 이와 구멍) {진자 각: 참거짓 배열}. d: 매단 축이 바퀴 축에서 더 어긋난 양"""
    n = int(round(THIRD / st))
    a, out = np.arange(n) * st * DEG, {}
    c, s = np.cos(a), np.sin(a)
    for g0, h, inside in layers(ew, ep):
        q = np.array(g0.exterior.coords)
        P = shapely.polygons(np.stack([np.outer(c, q[:, 0]) - np.outer(s, q[:, 1]), np.outer(s, q[:, 0]) + np.outer(c, q[:, 1])], -1))
        for p in psis:
            g = affinity.translate(affinity.rotate(h, float(p), origin=CW_), *d)
            shapely.prepare(g)
            v = ~shapely.contains_properly(g, P) if inside else shapely.intersects(g, P)
            k = round(float(p), 3)
            out[k] = out[k] | v if k in out else v
    return out


def touch(p, f, ew=0.0, ep=0.0, d=(0.0, 0.0), far=0.3):
    """그 자세에서 닿은 데마다 (판 위의 점, 바퀴 위의 점, 층) 바퀴 축이 원점"""
    out = []
    for i, (g0, h, inside) in enumerate(layers(ew, ep)):
        w = affinity.rotate(g0, f, origin=(0, 0))
        for q in (h,) if inside else h.geoms:
            g = affinity.translate(affinity.rotate(q, float(p), origin=CW_), *d)
            a, b = (np.array(v.coords[0]) for v in nearest_points(g.exterior if inside else g, w))
            if 1e-9 < np.hypot(*(b - a)) < far:
                out.append((a, b, i))
    return out


def lap_seq(amp, step=0.25, lo=None):
    """진자가 한 번 오가는 각들: 가운데에서 오른쪽 끝, 왼쪽 끝, 가운데로. lo: 왼쪽 끝의 크기(안 주면 amp)"""
    a, b = np.arange(step, amp + 1e-9, step), np.arange(step, (lo or amp) + 1e-9, step)
    q = np.concatenate([[0.0], a, a[::-1][1:], [0.0], -b, -b[::-1][1:], [0.0]])
    return [round(float(v), 3) for v in q]


def drive(M, seq, st=0.1):
    """바퀴가 늘 시계 방향(각이 줄어드는 쪽)으로 떠밀리고 턱이 되밀면 물러날 때: (까닭 또는 "", [(진자 각, 바퀴 각)])"""
    n, far = int(round(THIRD / st)), int(25 / st)
    free = np.flatnonzero(~M[seq[0]])
    if not len(free):
        return "들어갈 틈이 없음", []
    p, out = int(free[-1]), []
    for a in seq:
        h = M[a]
        if h[p % n]:
            up = next((u for u in range(1, far) if not h[(p + u) % n]), None)
            dn = next((u for u in range(1, far) if not h[(p - u) % n]), None)
            if up is None and dn is None:
                return f"진자 {a:g}도에서 낌", out
            p += up if dn is None or (up is not None and up <= dn) else -dn
        k = 0
        while not h[(p - 1) % n]:
            p, k = p - 1, k + 1
            if k > n:
                return f"진자 {a:g}도에서 풀려 달아남", out
        out.append((a, p * st))
    return "", out


def read_lap(t):
    """한 바퀴의 자취에서 dict(간 각, 떨어짐 [(진자 각, 간 각)], 물러난 각)"""
    f = np.array([q[1] for q in t])
    d = np.diff(f)
    return dict(go=float(f[0] - f[-1]), drop=[(t[i + 1][0], float(-d[i])) for i in range(len(d)) if d[i] < -3.0], back=float(d[d > 0].sum()))


@lru_cache(None)
def track(step=0.25, amp=STOP):
    seq = lap_seq(amp, step)
    why, o = drive(hit_map(sorted(set(seq))), seq * 2)
    assert not why, why
    o = o[len(seq) - 1: 2 * len(seq)]
    k = THIRD * round(o[0][1] / THIRD)                                       # 다리 0 이 E 에 걸린 데서 시작
    return [(a, b - k) for a, b in o]


def play():
    """매단 축과 바퀴 가운데가 서로 어긋날 수 있는 가장 먼 거리 (옆으로, 위아래로). 두 굴대가 받침의 틈만큼(뒤 구멍의 트인 데로 저마다 SAG 만큼 더 내려앉는 것까지) 어느 쪽으로든, 축 사이가 0.3 다르게 뽑힘.
    바퀴와 판은 제 무게로 굴대에 얹혀 있음: 바퀴는 비빔각(마찰 0.77 이면 37.6도)만큼 굴대를 타고 옆과 위로 옮겨 가고, 판은 네모 구멍의 옆 틈만큼 옆으로 감"""
    fi, j = math.atan(0.77), 2 * GJ + 2 * SAG + 0.3
    return j + GW * math.sin(fi) + GSQ, j + GW * (1 - math.cos(fi))


def error_states():
    out = [("그린 대로", 0.0, 0.0, (0.0, 0.0))]
    for ew in (-0.3, 0.0, 0.3):
        for ep in (-0.3, 0.0, 0.3):
            out += [(f"바퀴 {ew:+.1f}, 판 {ep:+.1f}, {a}도 쪽".replace("-", "빼기 ").replace("+", "더하기 "), ew, ep, (play()[0] * math.cos(a * DEG), play()[1] * math.sin(a * DEG))) for a in range(0, 360, 30)]
    return out


def pushes(o, ew=0.0, ep=0.0, d=(0.0, 0.0)):
    """자취 o 에서 작은 이가 팔레트를 밀며 가는 구간 {1: A, -1: B}: [바퀴가 간 각, 그동안 진자에 주는 일(마찰 0 과 X.MUS 가운데 가장 작은 것) N mm, 진자 각의 처음과 끝]. 진자가 가는 쪽과 그 팔레트가 맞는 것만"""
    C, T = np.array([d[0], CO + d[1]]), push_of(0.3)
    cross, W, go, at = lambda a, b: a[0] * b[1] - a[1] * b[0], {1: np.zeros(5), -1: np.zeros(5)}, {1: 0.0, -1: 0.0}, {1: [], -1: []}      # noqa: E731
    for (p, f), (p1, f1) in zip(o, o[1:]):
        s = 1 if p1 > p else -1
        if not 0.05 < f - f1 < 3.0 or p1 * s <= 0.0:                          # 한가운데를 지난 뒤만(되밀렸던 바퀴가 따라오는 것은 안 셈)
            continue
        q = [v for v in touch(p, f, ew, ep, d, 0.35) if v[2] == 1 and (v[0][1] > 0) == (s > 0)]
        if not q:
            continue
        c, n = (q[0][0] + q[0][1]) / 2, (q[0][0] - q[0][1]) / np.hypot(*(q[0][0] - q[0][1]))
        u, r_ = np.array([-n[1], n[0]]), c - C
        v = (p1 - p) * DEG * np.array([-r_[1], r_[0]]) - (f1 - f) * DEG * np.array([-c[1], c[0]])
        for i, mu in enumerate((0.0, *X.MUS)):
            e = (n - mu * np.sign(v @ u) * u) / math.hypot(1.0, mu)
            W[s][i] += T / abs(cross(c, e)) * cross(r_, e) * (p1 - p) * DEG
        go[s] += f - f1
        at[s] += [p, p1]
    return {s: (float(go[s]), float(W[s].min()), min(at[s], key=abs, default=0.0), max(at[s], key=abs, default=0.0)) for s in (1, -1)}


def back_mu(o, ew, ep, d):
    """자취 o 에서 판이 바퀴를 되미는(바퀴가 뒤로 가는) 자세마다 잠기기 시작하는 마찰의 가장 작은 것 (마찰, 진자 각)"""
    best = (9.0, 0.0)
    for i in range(1, len(o) - 1):
        p, f = o[i]
        if f > o[i - 1][1] + 1e-6 or o[i + 1][1] > f + 1e-6:
            for a, b, _ in touch(p, f, ew, ep, d, 0.4):
                best = min(best, (lock_mu((a + b) / 2, math.atan2(*(b - a)[::-1]), RW + GW + 0.3), p))
    return best


def grips(c, n, C):
    """바퀴가 꼼짝 않는 채 진자의 끝을 50 뉴턴으로 밀 때 닿는 자리마다 바퀴에 가는 가장 센 힘(x, y). c: 닿는 자리들, n: 판에서 바퀴 쪽, C: 매단 축(바퀴 축이 원점).
    힘의 쪽은 닿는 자리의 눌림(곧은 쪽 1, 옆 0.3, 0.8, 2)과 마찰로 저절로 정해짐: 안 미끄러지거나, 닿는 자리만 미끄러지거나, 굴대 구멍만 미끄러지는 평형을 저마다 풂. 셋 다 아니면 바퀴가 비켜나 안 걸림(n306 의 검토에서 쓴 것과 같은 셈)"""
    cross = lambda a, b: a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]                # noqa: E731
    dot = lambda a, b: (a * b).sum(1)                                         # noqa: E731
    t, r_ = np.stack([-n[:, 1], n[:, 0]], 1), c - C
    w, best, out = np.stack([-c[:, 1], c[:, 0]], 1), np.zeros(len(c)), np.zeros_like(c)

    def keep(F, ok, sg):
        T, m = sg * cross(r_, F), np.hypot(*F.T)
        f = np.where(ok & (T > 1e-9), TURN * m / np.maximum(T, 1e-9), 0.0)
        k = f > best
        best[k], out[k] = f[k], (F * (f / np.maximum(m, 1e-12))[:, None])[k]
    for mu in X.MUS:
        rho = (RW + GW + 0.3) * math.sin(math.atan(mu))
        for kt in (0.3, 0.8, 2.0):
            for sg in (1, -1):
                v = sg * np.stack([-r_[:, 1], r_[:, 0]], 1)
                a, b, wa, wb = dot(v, n), kt * dot(v, t), dot(w, n), kt * dot(w, t)
                F, stick = a[:, None] * n + b[:, None] * t, np.abs(b) <= mu * a
                one = (a > 0) & stick & (np.abs(cross(c, F)) <= rho * np.hypot(*F.T))
                keep(F, one, sg)
                G = n + (np.sign(b) * mu)[:, None] * t
                two = (a > 0) & ~stick & (np.abs(cross(c, G)) <= rho * np.hypot(*G.T))
                keep(G, two, sg)
                F1 = wa[:, None] * n + wb[:, None] * t                        # 바퀴가 q 만큼 도는 동안 줄어드는 힘
                c0, c1 = cross(c, F), cross(c, F1)
                A, B, D = c1 ** 2 - rho ** 2 * dot(F1, F1), rho ** 2 * dot(F, F1) - c0 * c1, c0 ** 2 - rho ** 2 * dot(F, F)
                z = np.sqrt(np.maximum(B * B - A * D, 0.0))
                for h in (1, -1):
                    q = (-B + h * z) / np.where(np.abs(A) < 1e-12, 1e-12, A)
                    H, aa, bb = F - q[:, None] * F1, a - q * wa, b - q * wb
                    keep(H, ~one & ~two & (B * B >= A * D) & (aa > 1e-9) & (np.abs(bb) <= mu * aa) & (cross(c, H) * np.sign(q) > 0), sg)
    return best, out


def grip_all(M, st, ew=0.0, ep=0.0, d=(0.0, 0.0)):
    """자세 지도의 자세마다 바퀴가 닿는 두 끝에서 grips 를 풂: [(힘, 층, 닿는 자리, 바퀴에 가는 힘, 진자 각, 바퀴 각)] 5 뉴턴 넘는 것만"""
    q = [((a + b) / 2, (b - a) / np.hypot(*(b - a)), i, p, f) for p in M if M[p].any() for ends in run_ends(M[p], st) for f in ends for a, b, i in touch(p, f, ew, ep, d, 0.3)]
    if not q:
        return []
    c, n = np.array([v[0] for v in q]), np.array([v[1] for v in q])
    g, F = grips(c, n, np.array([d[0], CO + d[1]]))
    return [(float(g[k]), q[k][2], tuple(map(float, c[k])), tuple(map(float, F[k])), q[k][3], float(q[k][4])) for k in np.flatnonzero(g > 5.0)]


def errors(k, of):
    """어긋난 자세마다 (이름, 까닭, 간 각들, 떨어짐, 뒤로 밀린 각, 미는 구간들, 되밀 때 잠기는 마찰, 50 뉴턴이 지레로 커진 힘들). 진자가 멈춤까지(가장 멀리) 갈 때와 덜 흔들릴 때(가장 늦게 떨어지는 각 LATE 까지)"""
    out = []
    for nm, ew, ep, d in error_states()[k::of]:
        far = lap_seq(STOP + SLOP - 0.1)
        M = hit_map(sorted(set(far)), ew, ep, d, 0.2)
        go, drop, bk, pu, lk, why = [], [], [], [], (9.0, 0.0), ""
        for amp in (STOP + SLOP - 0.1, LATE):
            w, o = drive(M, lap_seq(amp) * 3, 0.2)
            why = why or w
            if not w:
                o = o[len(lap_seq(amp)) - 1: 2 * len(lap_seq(amp))]
                r = read_lap(o)
                go.append(r["go"])
                drop.append(r["drop"])
                bk.append(r["back"])
                pu.append(pushes(o, ew, ep, d))
                lk = min(lk, back_mu(o, ew, ep, d))
        out.append((nm, why, go, drop, max(bk, default=0.0), pu, lk, grip_all(M, 0.2, ew, ep, d)))
    return out


LATE = 6.9                                            # 이만큼 흔들리면 어긋나도 꼭 떨어지는 진자 각


# ═════════════════ 진자를 50 뉴턴으로 밀 때 다리와 턱이 받는 힘 ═════════════════
TURN = X.HOLD * LH                                    # 진자의 끝을 한 손으로 세게 밀 때의 돌림힘 N mm


def run_ends(h, st):
    """자세 지도 한 줄에서 바퀴가 비켜날 수 있는 구간의 두 끝(도): [(낮은 끝, 높은 끝)]"""
    f = ~h
    z = int(np.flatnonzero(h)[0])
    i = np.flatnonzero(np.roll(f, -z))
    return [((q[0] + z) * st, (q[-1] + z) * st) for q in np.split(i, np.flatnonzero(np.diff(i) > 1) + 1)] if len(i) else []


def bites():
    """바퀴가 굴대에 비벼져 꼼짝 않는 자세를 모두(진자 0.25도마다, 바퀴는 닿는 두 끝) 찾아, 그때 진자 끝을 50 뉴턴으로 밀면 다리에 가는 힘.
    닿는 자리의 힘은 마찰각 안에서 어느 쪽으로든 향할 수 있고, 그 힘의 줄이 바퀴 축의 마찰 원 안을 지나면 바퀴가 못 비켜나 굳은 멈춤이 됨. 못 비켜나는 줄마다 진자의 돌림힘을 그 줄의 지레 팔로 나눔(마찰 0.77 까지. 마찰이 작으면 이 가운데 일부만 남음)
    돌려줌 긴 다리의 [(힘, 진자 각, 바퀴 각, 닿는 자리(바퀴 축에서), 다리를 미는 힘의 쪽, 층)] 센 차례로, 본 자세 수, 작은 이에서 가장 센 것 셋, 작은 이가 걸리는 자세 수"""
    ps = [round(float(v), 3) for v in np.arange(-STOP - SLOP, STOP + SLOP + 1e-9, 0.25)]
    M, st, out, n = hit_map(ps, st=0.05), 0.05, [], 0
    fi = math.atan(0.77)
    rho = (RW + GW + 0.3) * math.sin(fi)
    C = np.array([0.0, CO])
    for p in ps:
        for ends in run_ends(M[p], st):
            for f in ends:
                n += 1
                for a, b, i in touch(p, f):
                    u, c = b - a, (a + b) / 2
                    base_ = math.atan2(u[1], u[0])
                    for t in np.linspace(-fi, fi, 61):
                        d = np.array([math.cos(base_ + t), math.sin(base_ + t)])
                        if abs(c[0] * d[1] - c[1] * d[0]) > rho:
                            continue
                        r = c - C
                        out.append((TURN / max(abs(r[0] * d[1] - r[1] * d[0]), 1e-6), p, f, tuple(c), tuple(d), i))
    top = lambda k: sorted((q for q in out if q[5] == k), key=lambda q: -q[0])      # noqa: E731
    return top(0), n, top(1)[:3], len({q[1:3] for q in out if q[5] == 1})


def _thick(deep, a, b):
    """유한 요소에 줄 두께: 윤곽 deep 속은 a, 밖은 b"""
    return lambda x, y: np.where(shapely.contains_xy(deep, x, y), a, b)


def wheel_net():
    """굴대 구멍을 뺀 온 바퀴의 윤곽과 두께(작은 이와 통은 두 층, 긴 다리는 앞 층만)"""
    return wheel_plan().difference(circ(RW + GW)), _thick(teeth_plan(), ZP1 - ZP0, ZP1 - ZL0)


def plate_net():
    """온 판의 윤곽과 두께(멈춤 이와 목은 두 층. 목은 비탈로 두꺼워짐)"""
    deep = _thick(raised_plan(), 1.0, 0.0)
    t = lambda x, y: ZPL - ZP0 + (ZP1 - ZPL) * deep(x, y) * np.where(y > -50.0, np.clip((y - YNK) / (ZP1 - ZPL), 0.0, 1.0), 1.0)      # noqa: E731
    return plate_out().difference(affinity.translate(hole_plan(), 0.0, -CO)).difference(plate_eye().buffer(-0.8).buffer(0.8, 8)), t


HUB, EYE_ = 10.8, 11.8                                # 바퀴의 통과 판의 네모 구멍 둘레에서 붙든 데의 반지름


def leg_of(at):
    """바퀴에서 힘을 받는 자리 at 의 둘레만(양옆 75도까지): 통이 붙들려 있어 다른 다리에는 힘이 안 가므로 칸의 크기는 그대로 두고 셈만 줄임"""
    a = math.degrees(math.atan2(at[1], at[0]))
    return Polygon(big(wheel_net()[0].intersection(unary_union([Polygon([(0.0, 0.0), *(pol(90.0, a + v) for v in np.linspace(-SECT, SECT, 41))]), circ(HUB)]))).exterior).difference(circ(RW + GW))


SECT = 75.0


@lru_cache(None)
def fe_leg(at, f, whole=False):
    """바퀴(whole 이면 온 바퀴): 자리 at(바퀴 각 0 의 좌표)을 힘 f 로 밀고 굴대 구멍 둘레가 붙듦"""
    g, t = wheel_net()
    k = g if whole else leg_of(at)
    return X.plane_fe(k, [("edge", tuple(at), tuple(f), 1.6)], [(circ(HUB), True, True)], t, near=2.4, cells=4200 * k.area / g.area)      # 힘을 준 자리의 끝에서는 값이 끝없이 커지므로 그 반지름의 1.5배 안은 뺌


def worst_leg():
    """bites 에서 가장 센 것과 다리의 뿌리를 가장 세게 젖히는 것: [(힘, 바퀴 각 0 의 자리, 힘)]"""
    b = bites()[0]
    out = []
    for F, _, f, c, d, _ in (b[0], max(b, key=lambda q: q[0] * abs(q[3][0] * q[4][1] - q[3][1] * q[4][0]))):
        r = lambda v: affinity.rotate(Point(*v), -f, origin=(0, 0)).coords[0]      # noqa: E731,B023
        out.append((F, r(c), tuple(F * v for v in r(d))))
    return out


def fe_bite(i):
    return fe_leg(*worst_leg()[i][1:])


F_TOOTH = TURN / (CO - RI)                            # 진자를 50 뉴턴으로 밀 때 팔레트가 작은 이의 끝을 옆으로 미는 힘(다리가 멈춤 이의 끝에 걸려 바퀴가 못 돌아가는 것으로 봄)
F_JAW = 45.0                                          # 진자 굴대를 셈할 때 판이 받는 힘: 지레로 커진 힘과 떨어져 치는 힘의 1.5배보다 크게 잡음(검사에서 확인)


def tip_pull(sg):
    """갈고리 끝의 (닿는 자리, 미는 쪽) 다리 0 좌표: E(sg 1)에서는 매단 축 쪽, D(-1)에서는 그 반대쪽"""
    ang = AE if sg > 0 else AD
    t = np.array(pol(R - RTIP, ang))
    u = np.array([-t[0], CO - t[1]]) / math.hypot(t[0], CO - t[1]) * sg
    r = lambda v: affinity.rotate(Point(*v), AE - ang, origin=(0, 0)).coords[0]      # noqa: E731
    return r(t - RTIP * u), r(u)


def fe_tip(k):
    """갈고리 끝을 E(0), D(1)가 10 뉴턴으로 밀 때(떨어져 칠 때의 응력을 힘에 곱해 셈)"""
    p, u = tip_pull(1 - 2 * k)
    return fe_leg(p, (10.0 * u[0], 10.0 * u[1]))


def fe_tooth():
    """작은 이의 끝을 옆으로(도는 쪽의 반대) 10 뉴턴으로"""
    a = 90.0 + B1
    p, u = pol(RI - RTTH, a), pol(1.0, a + 90.0)
    return fe_leg((p[0] - RTTH * u[0], p[1] - RTTH * u[1]), (10.0 * u[0], 10.0 * u[1]), True)


def fe_tooth_in():
    """작은 이의 끝을 축 쪽으로 10 뉴턴으로"""
    p, u = pol(RI, 90.0 + B1), pol(10.0, 90.0 + B1)
    return fe_leg(p, (-u[0], -u[1]), True)


SPOTS = ("E", "D", "A", "B")


def spot(k):
    """판이 맞는 (자리, 쪽) 매단 축이 원점"""
    if k < 2:
        sg, ang = ((1, AE), (-1, AD))[k]
        t = np.array(pol(R - RTIP, ang)) - (0.0, CO)
        u = t / np.hypot(*t) * sg                     # E 는 매단 축에서 먼 쪽으로, D 는 매단 축 쪽으로 밀림
        t = t + RTIP * u
        t = np.array(_turn(t, sg * 1.5))              # 모서리에서 조금 안쪽
        return tuple(t), _turn(u, sg * 1.5)
    return ((XPA, HPA + 1.6 - CO), (1.0, 0.0)) if k == 2 else ((XPB, -HPB - 1.6 - CO), (-1.0, 0.0))


def give(g, t, at, u, hold, hs=(0.96, 0.48)):
    """윤곽 g(두께 t)의 at 을 u 쪽으로 1 뉴턴으로 밀 때 그 자리가 밀리는 거리 mm(고른 재료: 굳게 봐서 치는 힘이 크게). 칸을 두 번 줄인 값 둘"""
    out = []
    for h in hs:
        M = XF.Mesh(g, h)
        th, P, Ke = t(M.c[:, 0], M.c[:, 1]), M.xy[M.nd], 0.0
        D = XF.E_HI / (1 - XF.NU ** 2) * np.array([[1, XF.NU, 0], [XF.NU, 1, 0], [0, 0, (1 - XF.NU) / 2]])
        for a in (-XF.GP, XF.GP):
            for b in (-XF.GP, XF.GP):
                B, det = XF._bmat(P, a, b)
                Ke = Ke + np.swapaxes(B, 1, 2) @ (D @ B) * (np.maximum(det, 1e-6) * th)[:, None, None]
        fix = np.repeat(shapely.distance(shapely.points(M.xy), hold) < 0.1, 2)
        f = XF._loads(M, [("edge", at, u, 1.6)]).ravel()
        out.append(float(XF._solve(M, Ke, f, fix)[0] @ f))
    return out


def gives(k):
    """멈춤 이나 팔레트 k 에 부딪을 때 (바퀴, 판)이 1 뉴턴에 밀리는 거리"""
    (g, t), h_ = wheel_net(), (0.96, 0.48) if k < 2 else (0.72, 0.36)      # 작은 이의 끝은 가늘어 더 잔 칸으로
    if k < 2:
        p, u = tip_pull(1 - 2 * k)
    else:
        a = 90.0 + B1
        p, u = pol(RI, a), pol(1.0, a + 90.0)
    h, th = plate_net()
    return give(leg_of(p), t, p, u, circ(HUB), h_), give(h, th, *spot(k), circ(EYE_))


LOAD = (32.0, 22.0, 32.0, 26.0)                       # 온 판의 E, D, A, B 를 셈할 힘: 떨어져 치는 힘의 1.5배와 진자를 50 뉴턴으로 밀 때의 힘보다 크게(검사에서 확인)


def fe_plate(k):
    """온 판의 멈춤 이나 팔레트 k 를 힘 f 로. 네모 구멍 둘레가 붙듦"""
    g, t = plate_net()
    (p, u), f = spot(k), LOAD[k]
    return X.plane_fe(g, [("edge", p, (f * u[0], f * u[1]), 1.6)], [(circ(EYE_), True, True)], t, near=2.4, cells=1800)


def fe_end(k):
    """온 판의 팔레트 A(2), B(3)의 끝을 위아래로(살 쪽으로) 10 뉴턴으로. 칸을 잘게 하려고 고리를 바퀴 축 높이에서 자름: A 는 위쪽만(잘린 두 옆과 목이 붙듦), B 는 아래쪽만(두 옆이 붙듦)"""
    g, t = plate_net()
    p, u = ((XPA + 1.0, HPA - CO), (0.0, 10.0)) if k == 2 else ((XPB - 1.0, -HPB - CO), (0.0, -10.0))
    if k == 2:
        return X.plane_fe(Polygon(big(g.intersection(box(-99.0, -CO, 99.0, -CO + 52.0))).exterior), [("edge", p, u, 1.6)], [(unary_union([box(-99.0, -CO, 99.0, -CO + 0.2), box(-99.0, -CO + 51.8, 99.0, 0.0)]), True, True)], t, near=2.4, cells=2600)
    return X.plane_fe(Polygon(big(g.intersection(box(-99.0, -CO - 99.0, 99.0, -CO))).exterior), [("edge", p, u, 1.6)], [(box(-99.0, -CO - 0.2, 99.0, 0.0), True, True)], t, near=2.4, cells=1500)


def grip_stress(er, tooth, inward, side, end):
    """어긋난 자세마다의 힘(errors 의 끝)을 작은 이와 팔레트의 응력으로: 곧은 쪽과 옆 쪽의 응력을 저마다 셈해 더함(둘이 같은 자리인 것으로 봄. 더 나쁜 쪽). {이름: (응력, 힘, 진자 각, 바퀴 각, 자세 이름)}. side, end: {층의 쪽(1 이 A): 유한 요소의 값}"""
    out = {}
    for q in er:
        for g, i, c, F, p, f in q[7]:
            if i != 1:
                continue
            m, sd = math.hypot(*c), 1 if c[1] > 0 else -1
            fr, ft = abs(F[0] * c[0] + F[1] * c[1]) / m, abs(F[0] * c[1] - F[1] * c[0]) / m
            x, y = _turn(F, -p)
            for nm, v in (("작은 이", (fr * inward + ft * tooth) / 10.0), ("A" if sd > 0 else "B", abs(x) * side[sd] / LOAD[2 if sd > 0 else 3] + abs(y) * end[sd] / 10.0)):
                out[nm] = max(out.get(nm, (0.0,)), (v, g, p, f, q[0]))
    return out


def fe_stop():
    """판: 옆이 멈춤에 닿은 채 진자를 50 뉴턴으로 밀 때"""
    f = TURN / (CO - PYB - 14.0)
    g, t = plate_net()
    return X.plane_fe(g, [("edge", (-PWX, -CO + PYB), (f, 0.0), 2.0)], [(circ(EYE_), True, True)], t, near=2.4, cells=1800)


# ═════════════════ 놓인 입체 ═════════════════
MAKE = {"받침": (base, 0), "덮개": (cover, 0), "바퀴": (wheel, 180), "판": (plate, 0), "진자": (pendulum, 180), "손잡이": (crank, 180)}


def make_of(nm):
    f, a = MAKE[nm]
    return lambda: _flat(f().as_original().simplify(0.004).rotate((float(a), 0.0, 0.0)))      # 0.004 mm 보다 잔 세모를 없애야 저장한 파일이 물샐틈없음


def lying(a, b, y):
    r_ = K.SKEWER_D / 2
    return mf.Manifold.cylinder(b - a, r_, r_, 32, True).rotate((0.0, 90.0, 0.0)).translate(((a + b) / 2, y, ZLK))


def _peg(h):
    return _cyl(K.SKEWER_D / 2, SK_BACK, SK_BACK + SK_PEG, *K.hole(h), n=32)


@lru_cache(None)
def statics():
    d = {"받침": base(), "덮개": cover()}
    d.update({nm: lying(*q) for nm, q in zip(("손잡이 빗장", "진자 빗장"), lock_lines())})
    d.update({f"받침 꼬치 {h}": _peg(h) for h in PEGS})
    return d


@lru_cache(None)
def board_solid():
    q = box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(unary_union([circ(K.FIT_D / 2, h, 12) for h in K.all_holes()]))
    return K.prism(q, -K.BOARD_T, 0.0)


def movers_at(psi, phi, turn=0.0):
    return {"판": place(plate(), psi, F0), "바퀴": place(wheel(), phi, O1), "진자": place(pendulum(), psi, F0), "손잡이": place(crank(), turn, W0)}


@lru_cache(None)
def cycle(n=48):
    """진자가 한 번 오가는 동안의 자세 [(진자 각, 바퀴 각, 손잡이 각)]"""
    t = track()
    q = [t[int(round(i * (len(t) - 1) / n))] for i in range(n)]
    return [(max(min(a, STOP - 0.1), -STOP + 0.1), b + 0.12, -720.0 * i / n) for i, (a, b) in enumerate(q)]


# ═════════════════ 손가락 끼임 ═════════════════
def nip_bodies(e=0.0):
    fat = lambda g: g.buffer(e, 16) if e else g                             # noqa: E731
    return {"뒤판": ("fix", box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), 0.0), "바닥판": ("fix", box(-115.0, -10.0, 115.0, K.BASE_TOP), 60.0), "덮개": ("fix", fat(outline()), ZC1),
            "손잡이": ("C", fat(crank_plan()), ZH2), "진자": ("P", fat(pend_plan()), ZH2)}


def nip():
    crk = lambda t, e, s=0.0: {"C": (t, W0), "P": (s, F0)}                   # noqa: E731
    pen = lambda t, e, s=0.0: {"P": (t, F0), "C": (s, W0)}                   # noqa: E731
    j = GJ + 0.1
    plays = {g: [(0.0, j, 0.0), (0.0, -j, 0.0), (0.0, 0.0, j), (0.0, 0.0, -j)] for g in "CP"}
    return X.Pinch(nip_bodies, [
        X.Path("손잡이를 돌림", crk, 0.0, 360.0, "loop", hand=[("C", (RCR + RCE, 0.0))], same="굴대 둘레로 그냥 돎", hold=(-STOP - SLOP, STOP + SLOP, 5, "진자")),
        X.Path("진자를 흔듦", pen, -STOP - SLOP, STOP + SLOP, "swing", hand=[("P", (0.0, -LH))], same="굴대 둘레로 그냥 돎", hold=(0.0, 330.0, 12, "손잡이"))], plays=plays)


CAGE_H = 0.5


def cage(shut=True, r=3.75):
    """통 안에 손가락이 닿는가: 안 움직이는 입체를 0.5 mm 칸으로 나누고, 다 눌린 가는 손가락 끝(지름 7.5 인 공)의 가운데가 앞에서부터 이어져 갈 수 있는 자리를 모두 찾음(n288 과 같은 셈). 창의 벽을 저마다 0.3 넓힌(폭 전체 0.6) 입체로 봄.
    돌려줌 (그 자리에서 반지름 5 손가락에 닿는 바퀴와 판의 칸 수, 통 안으로 들어온 가운데의 수, 갈 수 있는 자리 수). shut=False 면 덮개를 뺌(셈이 살아 있는지 봄)"""
    lo, n = np.array([-100.0, 5.0, 9.0]), np.array([400, 368, 64])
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

    def fat(V, r_):
        q = int(math.ceil(r_ / CAGE_H))
        g = np.arange(-q, q + 1) * CAGE_H
        B = (g[:, None, None] ** 2 + g[None, :, None] ** 2 + g[None, None, :] ** 2) <= r_ * r_
        sh, ax_ = [int(a + 2 * q + (a % 2)) for a in n], (0, 1, 2)
        F = np.fft.irfftn(np.fft.rfftn(V.astype(np.float32), sh, ax_) * np.fft.rfftn(B.astype(np.float32), sh, ax_), sh, ax_)
        return F[q:q + n[0], q:q + n[1], q:q + n[2]] > 0.5
    full = _cyl(200.0, -1.0, ZB)                                            # 받침판 뒤로는 못 감
    fix = [base(), full, _cyl(RJF + 1, 0, 60, *W0), _cyl(RPF + 1, 0, 60, *F0)]
    if shut:
        fix.append(cover(0.3))
    F = vox(fix)
    mv = vox([m for a, f, _ in cycle(8) for m in (place(plate(), a, F0), place(wheel(), f, O1))])
    zone = shapely.contains_xy(cavity().buffer(-1.0), XX, YY)
    free = ~fat(F, r)
    A = np.zeros(n, bool)
    A[:, :, -1] = True
    A &= free
    was = -1
    while A.sum() != was:
        was = A.sum()
        for i in range(3):
            for d in (1, -1):
                P, Q = np.moveaxis(A, i, 0)[::d], np.moveaxis(free, i, 0)[::d]
                for k in range(1, len(P)):
                    P[k] |= P[k - 1] & Q[k]
    ins = A[:, :, (zs > ZB + 0.5) & (zs < ZC0 - 0.5)][zone].sum()
    return int((mv & fat(A, 5.0)).sum()), int(ins), int(A.sum())


def finger():
    """손잡이와 진자를 쥔 손가락에서 가장 가까운 것. 제 속에 품은 받침 통만 뺌: {이름: (거리, 무엇)}"""
    cut = lambda c, r0: cover() - _cyl(boss_r(r0) + 0.65, ZC1 + 0.02, 99.0, *c)      # noqa: E731
    out = {}
    for t in range(0, 360, 30):
        o = {"덮개": cut(W0, RJF), "받침": base(), **{f"진자({a:g}도)": place(pendulum(), a, F0) for a in (-STOP, 0.0, STOP)}}
        q = X.finger_gap(pol(RCR, t, W0), RCE, ZH2, o)
        out["손잡이"] = min(out.get("손잡이", (99.0, "")), q)
    for a in (-STOP, 0.0, STOP):
        o = {"덮개": cut(F0, RPF), "받침": base(), **{f"손잡이({t}도)": place(crank(), t, W0) for t in range(0, 360, 30)}}
        out["진자"] = min(out.get("진자", (99.0, "")), X.finger_gap(pol(LH - RBOB, -90 + a, F0), RBOB, ZH2, o))
    return out


# ═════════════════ 바퀴를 떠미는 힘, 떨어져 치는 힘 ═════════════════
RHO, GRAV = 1.24e-6, 9.81


@lru_cache(None)
def mass(nm):
    """(무게 kg, 무게중심 x, y) 속을 꽉 채운 것으로"""
    t = K.to_mesh({"바퀴": wheel, "진자": lambda: plate() + pendulum(), "손잡이": crank}[nm]())
    return t.volume * RHO, float(t.center_mass[0]), float(t.center_mass[1])


@lru_cache(None)
def inertia():
    """바퀴의 관성 kg mm2"""
    return float(K.to_mesh(wheel()).moment_inertia[2, 2]) * RHO


def push_of(mu, e=0.0):
    """굴대가 바퀴를 떠미는 돌림힘 N mm: 바퀴가 제 무게로 굴대에 얹혀 비벼짐"""
    return mass("바퀴")[0] * GRAV * math.sin(math.atan(mu)) * (RW + GW + e)


LEAN = 3.0                                            # 책상이나 뒤판이 앞이나 뒤로 기운 각


def push_table():
    """{마찰: 떠미는 힘 / 막는 힘}: 막는 힘은 3도 기울어 바퀴의 통 끝이 덮개나 받침에 비비는 것과 무게가 0.3 mm 치우친 것"""
    return {m: math.sin(math.atan(m)) * (RW + GW) / (m * math.sin(LEAN * DEG) * RHW + math.hypot(*mass("바퀴")[1:]) + 0.3) for m in X.MUS}


def push_worst():
    """가장 나쁜 섞음: 굴대와 바퀴 사이의 마찰은 0.2 이고 구멍은 0.3 작은데 받침에 비비는 마찰은 0.77 일 때의 떠미는 힘 / 막는 힘"""
    return math.sin(math.atan(0.2)) * (RW + GW - 0.3) / (0.77 * math.sin(LEAN * DEG) * RHW + math.hypot(*mass("바퀴")[1:]) + 0.3)


LANDK = (100.0, 300.0, 1000.0, 3000.0, 8000.0)        # 닿는 굳기의 눈금 N/mm(처음에 정한 것. 모두 판정에 넣음)
DROP = 75.0                                           # 한 번에 떨어지는 각: 모든 어긋남에서 가장 큰 것보다 크게(검사에서 확인)
CUP_G, DRUM = 90.0, 12.0                              # 견줌: 추로 돌린다면 드는 추의 무게 g 과 감개 반지름 mm(바퀴 축의 마찰 0.5 를 5배로 이기는 데 드는 만큼)


def hits(k, gv, weight=False):
    """바퀴가 떨어져 멈춤 이(k 0, 1)나 팔레트(2, 3)를 치는 힘 N {닿는 굳기: 힘}. 닿는 자리, 바퀴, 온 판의 굳기를 차례로 이은 용수철 하나가 떨어지며 얻은 일을 모두 받는 것으로 봄(마찰 0.77 로 굴대가 내내 떠밀고, 구멍은 0.3 크고 속은 꽉 찬 것으로). weight: 추로 돌릴 때"""
    T, r = CUP_G * 1e-3 * GRAV * DRUM if weight else push_of(0.77, 0.3), R if k < 2 else RI
    out = {}
    for c in LANDK:
        K_, a = 1 / (1 / c + gv[0][-1] + gv[1][-1]), T / r
        out[c] = a + math.sqrt(a * a + 2 * K_ * T * DROP * DEG)
    return out


def push_work(mu):
    """바퀴가 진자에 주는 일 N mm (A 에서, B 에서): 자취에서 작은 이가 팔레트를 밀며 가는 구간마다 바퀴의 떠미는 돌림힘과 닿는 자리의 마찰 mu 로 진자를 미는 돌림힘을 셈해 더함"""
    C, T, W = np.array([0.0, CO]), push_of(0.3), {1: 0.0, -1: 0.0}
    perp, cross, t = lambda v: np.array([-v[1], v[0]]), lambda a, b: a[0] * b[1] - a[1] * b[0], track(0.125)      # noqa: E731
    span = {1: [], -1: []}
    for (p, f), (p1, f1) in zip(t, t[1:]):
        q = [v for v in touch(p, f) if v[2] == 1]
        if not q or not 0.05 < f - f1 < 3.0:
            continue
        c, n = (q[0][0] + q[0][1]) / 2, (q[0][0] - q[0][1]) / np.hypot(*(q[0][0] - q[0][1]))
        v = (p1 - p) * DEG * perp(c - C) - (f1 - f) * DEG * perp(c)
        u = perp(n)
        d = (n - mu * np.sign(v @ u) * u) / math.hypot(1.0, mu)
        s = 1 if c[1] > 0 else -1
        if p1 * s <= 0.0 or (p1 - p) * s <= 0.0:                              # 되밀렸던 바퀴가 따라오는 것은 안 셈
            continue
        W[s] += T / abs(cross(c, d)) * cross(c - C, d) * (p1 - p) * DEG
        span[s] += [p, p1, f, f1]
    return W[1], W[-1], [(min(v[0::4]), max(v[1::4]), max(v[2::4]) - min(v[3::4])) if s > 0 else (min(v[1::4]), max(v[0::4]), max(v[2::4]) - min(v[3::4])) for s, v in span.items()]


def drop_time():
    return {m: math.sqrt(2 * 20.0 * DEG * inertia() * 1e-3 / (push_of(m) * 0.8)) for m in X.MUS}


# ═════════════════ 손 힘, 잠김, 응력 ═════════════════
ZR = (ZLK + 2.75, ZB)                                 # 뒤 받침의 높이


def journal(r0):
    x = min(abs(x) for x, y in bore_plan().exterior.coords if y < 0 and abs(math.hypot(x, y) - RJB - GJ) < 0.01)
    v = math.cos(math.asin(x / (RJB + GJ)))                                   # 트인 데의 두 모서리가 아래에서 벌어진 각
    return X.Journal(ZR, (ZC0, ZFB), ((RJB + GJ) / v, r0 + GJ), front=XLK, back=boss_r(r0))      # 뒤 구멍은 아래가 트여 있어 두 모서리로 받치면 비빔이 1 / v 배가 됨


def hands():
    return {"손잡이": X.pushes((RCR, 0.0, ZH2 - 7.5), (RCR, 0.0, ZH2), (0.0, 1.0, 0.0)), "진자": X.pushes((0.0, -LH + RBOB, ZH2 - 7.5), (0.0, -LH + RBOB, ZH2), (1.0, 0.0, 0.0))}


SHAFT = {"손잡이": RJF, "진자": RPF}


def lock_table():
    return {k: X.turn_lock(journal(SHAFT[k]), h) for k, h in hands().items()}


def need_table():
    """맨 끝에 1 뉴턴 짐, 무게, 바퀴의 비빔을 이기고 천천히 움직이는 손 힘. 진자는 멈춤까지 기운 자세의 무게를 다 셈"""
    h, out, zp = hands(), {"손잡이": {}, "진자": {}}, (ZP0 + ZP1) / 2
    w, a, c = mass("바퀴")[0] * GRAV, mass("진자"), mass("손잡이")[0] * GRAV
    for m in X.MUS:
        out["손잡이"][m] = X.turn_need(journal(RJF), m, h["손잡이"], loads=[((0.0, -1.0, 0.0), (RCR + RCE, 0.0, ZH2)), ((0.0, -w, 0.0), (0.0, 0.0, zp)), ((0.0, -c, 0.0), (0.0, 0.0, ZH2 - 14.0))], torque=push_of(m, 0.3) + c * RCR / 2)
        t = a[0] * GRAV * math.hypot(a[1], a[2]) * math.sin((STOP + SLOP) * DEG) + push_of(m, 0.3) / RI * (CO + R) * (1 + m)
        t += m * a[0] * GRAV * math.sin(LEAN * DEG) * (CO - PYB + PRB)            # 3도 기울어 판의 아래가 받침이나 덮개에 비빔
        out["진자"][m] = X.turn_need(journal(RPF), m, h["진자"], loads=[((-1.0, 0.0, 0.0), (0.0, -LH, ZH2)), ((0.0, -a[0] * GRAV, 0.0), (0.0, 0.0, zp))], torque=t)
    return out


def reach(nm):
    return LH if nm == "진자" else RCR + RCE


def boss_load(nm):
    """손잡이의 끝을 50 뉴턴으로 어느 쪽으로든 밀거나 당길 때 (받침 통의 앞 끝을 옆으로 미는 힘, 뒤 받침의 힘)의 가장 큰 값"""
    H, l_, a, b = X.HOLD, reach(nm), sum(ZR) / 2, ZFB
    f, g = 0.0, 0.0
    for t in np.linspace(0.0, 90.0, 19):                                    # t: 옆(0)에서 앞이나 뒤(90)로 기운 각. 두 굽힘이 같은 쪽으로 더해지는 것으로 봄
        s, c = H * math.cos(t * DEG), H * math.sin(t * DEG)
        M = s * (ZH2 - a) + c * l_
        f, g = max(f, M / (b - a)), max(g, (s * (ZH2 - b) + c * l_) / (b - a))
    return f, g


def shaft_fe(nm):
    """손잡이나 진자의 굴대가 앞벽과 만나는 구석: 끝을 50 뉴턴으로 밀거나 당길 때(유한 요소)"""
    r0, rb = SHAFT[nm], {"손잡이": RBC, "진자": RBP}[nm]
    prof = [*((r_, ZIN - z) for r_, z in shaft_root(r0)[::-1]), (r0, 25.0)]
    M = X.HOLD * math.hypot(reach(nm), ZH2 - ZFB)
    q = X.post_fe(prof, [(-(ZH2 - ZIN), rb), (25.0, rb)], 0.0, -(ZH2 - ZIN), lambda t: M * np.minimum((ZIN - t - ZR[1]) / (ZFB - ZR[1]), 1.0), {"구석": (0.02, 8.0)}, pull=X.HOLD, r_out=cup_r(r0) + 2.0, h=0.3, zone=[(0.0, cup_r(r0) + 2.0, -(ZH2 - ZIN), 0.0)])
    return q["구석"]


def neck_fe():
    """굴대의 목: 50 뉴턴으로 앞으로 당길 때. 빗장 꼬치가 한쪽 턱만, 그것도 비스듬한 비탈로 막아 목이 휨(n292 와 같은 셈)"""
    zt, rc = ZLK + 2.75, XLK - K.SKEWER_D / 2 * math.sin(math.pi / 4)
    zc, side, up = ZLIP + RLIP - rc, math.tan(math.pi / 4 - math.atan(min(X.MUS))), 3.0
    pts = [(r_, zt - z) for r_, z in shaft_tail() if ZLIP + RLIP - RCORE - 1e-6 <= z <= zt - 0.02][::-1]
    prof = [(RJB, -0.02), (RJB, up), *((r_, up + t) for r_, t in pts), (RCORE, up + zt + 4.0)]
    q = X.post_fe(prof, [(-2.6, RBN), (up + zt + 4.0, RBN)], 0.0, -2.6, lambda z: X.HOLD * (rc + side * np.maximum((zt - z + up) - zc, 0.0)), {"목": (up - 0.3, up + zt - ZLIP - RLIP + RCORE)}, pull=X.HOLD, h=0.3)
    return q["목"]


def twist(g, h=0.2):
    """단면 g(속 구멍은 빈 것)를 1 뉴턴 mm 로 비틀 때의 가장 큰 전단 응력 MPa: 프란틀 응력 함수를 네모 칸으로 풂(구멍 속은 함수가 평평함)"""
    x0, y0, x1, y1 = g.bounds
    X_, Y_ = np.meshgrid(np.arange(x0 - h, x1 + 2 * h, h), np.arange(y0 - h, y1 + 2 * h, h), indexing="ij")
    out_ = shapely.contains_xy(Polygon(g.exterior), X_, Y_)
    c = np.where(out_ & ~shapely.contains_xy(g, X_, Y_), 1e4, 1.0)          # 구멍 속은 함수가 안 변하게 아주 뻣뻣하게
    cx, cy = 2 / (1 / c[1:] + 1 / c[:-1]), 2 / (1 / c[:, 1:] + 1 / c[:, :-1])
    b = np.where(out_, 2.0, 0.0)

    def A(u):
        fx, fy, q = cx * np.diff(u, axis=0) / h ** 2, cy * np.diff(u, axis=1) / h ** 2, np.zeros_like(u)
        q[1:] += fx
        q[:-1] -= fx
        q[:, 1:] += fy
        q[:, :-1] -= fy
        return q * out_
    D = np.ones_like(c)
    D[1:-1, 1:-1] = (cx[1:, 1:-1] + cx[:-1, 1:-1] + cy[1:-1, 1:] + cy[1:-1, :-1]) / h ** 2
    u, r_ = np.zeros_like(b), b.copy()
    z = r_ / D
    p, rz = z.copy(), (r_ * z).sum()
    for _ in range(4000):
        q = A(p)
        a = rz / (p * q).sum()
        u, r_ = u + a * p, r_ - a * q
        if np.abs(r_).max() < 1e-7:
            break
        z = r_ / D
        n = (r_ * z).sum()
        p, rz = z + n / rz * p, n
    gx, gy = np.gradient(u, h)
    k = shapely.contains_xy(g.buffer(-h), X_, Y_)                             # 가장자리 한 칸은 계단이라 빼고, 거기까지 늘린 몫 1.15 를 곱함(네모 막대에서 교과서 값보다 2퍼센트 큼)
    return float(np.hypot(gx, gy)[k].max()) * 1.15 / (2 * u.sum() * h * h)


def square_rows():
    """진자의 네모 굴대: 끝을 옆(0)에서 앞뒤(90)로 기울인 어느 쪽으로 밀든, 굽힘(손잡이 쪽 힘과 턱이 받는 힘)과 비틀림을 합친 가장 큰 응력. 판이 끼는 데와, 뒤 받침으로 가늘어지는 데"""
    a, b, H = sum(ZR) / 2, ZFB, X.HOLD
    sq, rd = SQH.difference(circ(RBC)), circ(RJB, n=64).difference(circ(RBN))
    out = {}
    for nm, g, z, jaw in (("판이 끼는 데", sq, ZC0, 1.0), ("뒤 받침으로 가늘어지는 데", rd, ZB + 0.65, 0.2)):
        W, tw, best = X.zmod_worst(X.shell(g)), twist(g), (0.0,)
        for t in np.linspace(0.0, 90.0, 19):
            f, c = H * math.cos(t * DEG), H * math.sin(t * DEG)
            back = (f * (ZH2 - b) + c * LH) / (b - a)                         # 뒤 받침이 받는 힘
            M = back * (z - ZR[0]) + jaw * F_JAW * (ZP0 + ZP1 - 2 * ZB) / 2 * (ZC0 - (ZP0 + ZP1) / 2) / (ZC0 - ZB)
            T = f * LH if nm[0] == "판" else 0.0                              # 뒤 받침 쪽은 헛돌아 비틀림을 안 받음
            q = math.hypot(1.5 * M / W + c / X.shell(g).area, math.sqrt(3) * 1.15 * T * tw)
            best = max(best, (q, 1.5 * M / W, math.sqrt(3) * 1.15 * T * tw))
        out[nm] = best
    return out


def stress_rows():
    d, H, out = K.SKEWER_D, X.HOLD, []
    for nm, r0 in SHAFT.items():
        f, g = boss_load(nm)
        out.append((f"{nm}의 받침 통 뿌리(앞 끝을 {f:.0f} 뉴턴으로)", X.post_stress(f * (ZFB - ZC1), boss_r(r0), r0 + GJ, f, kt=1.5), X.LIM_X))
    g = boss_load("손잡이")[1]
    out.append(("손잡이의 굴대, 바퀴 자리의 뒤 끝", X.post_stress(g * (ZB + 1.0 - ZR[0]), RJB, RBN, H, kt=1.5), X.LIM_X))
    out.append(("손잡이의 굴대, 바퀴 자리(진자가 다리를 미는 힘까지)", X.post_stress(g * (ZC0 - ZR[0]) + F_JAW * 4.0, RW, RBC, H, kt=1.5), X.LIM_X))
    for k, (q, b, t) in square_rows().items():
        out.append((f"진자의 네모 굴대, {k}(굽힘 {b:.2f} 와 비틀림 {t:.2f} 를 합침)", q, X.LIM_X))
    rc = XLK - d / 2 * math.sin(math.pi / 4)
    out.append(("굴대 끝의 턱(한쪽만 빗장 꼬치에 걸림)", 1.5 * H * (rc - RCORE) / ((2 * math.sqrt(RLIP ** 2 - rc ** 2) + 2.0) * (ZLIP + RLIP - RCORE - 0.5) ** 2 / 6), X.LIM_P))
    out.append(("빗장 꼬치", X.skewer(H, 2 * SLOT, d), X.LIM_SK))
    for nm, g in (("진자", pend_plan()), ("손잡이", crank_plan())):
        c = cup_r(SHAFT[nm])
        w = g.intersection(LineString([(-99, -c - 0.5), (99, -c - 0.5)]) if nm == "진자" else LineString([(c + 0.5, -99), (c + 0.5, 99)])).length
        out.append((f"{nm}의 끝을 받치는 살(끝을 앞뒤로)", 1.5 * H * (reach(nm) - c) / X.slab(w, ZH2 - ZH1), X.LIM_P))
    st = TURN / (CO - PYB - 14.0)
    out.append((f"받침의 멈춤 벽({st:.0f} 뉴턴)", 1.5 * st * (ZP1 - ZB) / X.slab(28.0, WALL_), X.LIM_X))
    ring = X.shell(wall_plan())
    out.append(("받침의 벽 전체(덮개를 옆이나 위아래로 밀 때)", 1.5 * H * (ZH2 - ZB) / min(X.zmod_axis(big(ring), 0.0), X.zmod_axis(big(ring), 90.0)), X.LIM_X))
    out.append(("받침의 얇은 벽(밖에서 가운데를 누를 때. 받침판과 덮개가 두 끝을 붙듦)", 1.5 * H * (ZC0 - ZB) / 8 / X.slab(ZC0 - ZB, WALL_), X.LIM_X))
    return out


def cover_sup():
    """덮개를 붙드는 데: 꼬치 자리만(벽이 받쳐 주는 것은 안 셈. 더 나쁜 쪽으로 봄)"""
    return [("받침", Point(*K.hole(h)), 1.5) for h in PEGS]


def mid_windows():
    """판 셈에 줄 창: 앞면과 뒷면의 가운데 크기"""
    k = (EYE[2] - (ZC0 + ZC1) / 2) / (EYE[2] - ZC0)
    return [affinity.scale(p, k, k, origin=(EYE[0], EYE[1])) for p in windows()]


def cover_holes():
    return [*mid_windows(), circ(RJF + GJ, W0, 32), circ(RPF + GJ, F0, 32)]


def cover_poke():
    """덮개를 손끝 50 뉴턴으로 누를 때 가장 나쁜 자리. 꼬치 자리만 앞뒤로 붙듦(벽이 받쳐 주는 것은 안 셈). 받침 통이 굳혀 주는 것은 안 셈"""
    return XP.worst_poke(outline(), cover_holes(), ZC1 - ZC0, cover_sup())


def near_fe(thick, supports, cases, ban=(), holes=None):
    """plate_fe 와 같은 셈이되 성긴 칸으로 온 판을 먼저 풀어 짐과 가장 센 자리(짐마다)를 찾고, 그 둘레만 칸을 줄여 감(worst_poke 와 같은 길). cases: 저마다 따로 거는 짐들의 묶음"""
    plan = XP.Plan(outline(), cover_holes() if holes is None else holes, thick, supports, XP._mark(cases))
    G = XP._Grid(plan, XP.COARSE, cases)
    a, b = (G.stress(G.solve(soft)[0], ban) for soft in (False, True))
    plan.focus = [q[0] for c in cases for q in c] + [q[1] for q in (*a, *b)]
    return XP._family(plan, cases, XP.LEVELS, ban, X.LIM_P, False)


def cover_tilt(nm):
    """받침 통의 앞 끝이 옆으로 밀릴 때 덮개의 앞판(짝힘으로 바꿔 네 쪽으로 저마다)"""
    r0, c = SHAFT[nm], {"손잡이": W0, "진자": F0}[nm]
    M, a = boss_load(nm)[0] * (ZFB - (ZC0 + ZC1) / 2), boss_r(r0) - 1.4
    cases = [[(pol(a, t, c), M / (2 * a), 2.6), (pol(a, t + 180, c), -M / (2 * a), 2.6)] for t in (0, 90)]
    return near_fe(ZC1 - ZC0, cover_sup(), cases, ban=[circ(boss_r(r0) + 0.6, c)])


def base_pull():
    """받침판: 손잡이나 진자를 앞으로 당겨 빗장 꼬치가 받침판을 앞으로 끌 때. 꼬치 자리만 붙듦(벽이 굳혀 주는 것은 안 셈)"""
    y = W0[1] - XLK
    ld = [((W0[0] + a, y), -X.HOLD / 2, 2.6) for a in (-SLOT - 2.0, SLOT + 2.0)]      # 홈의 지붕이 꼬치의 두 끝을 붙듦
    slot = [box(lock_lines()[0][0] - SLIDE, y - 2.7, W0[0] - SLOT, y + 2.7), box(W0[0] + SLOT, y - 2.7, W0[0] + 14.6, y + 2.7)]
    return near_fe([(None, ZB), *((q, ZB - ZLK - 2.7) for q in slot)], [("받침", Point(*K.hole(h)), 1.5) for h in PEGS], [ld], holes=[affinity.translate(bore_plan(), *c) for c in (W0, F0)])


def pegs_pull():
    return X.anchor_pull(outline().intersection(box(-115, 0, 115, K.BOARD_Y[1])), [K.hole(h) for h in PEGS], {
        "손잡이": [(*pol(RCR + RCE, a, W0), ZH2) for a in range(0, 360, 30)],
        "진자": [(*pol(LH, -90 + a, F0), ZH2) for a in (-STOP, 0.0, STOP)] + [(*pol(cup_r(RPF) + HWALL, a, F0), ZH2) for a in (0, 90, 180)],
        "덮개": [(x, y, ZC1) for x, y in shapely.get_coordinates(outline().convex_hull)[::6]]})


# ═════════════════ 틈, 빠짐, 조립 ═════════════════
def over(k):
    st, c, g = {**statics(), "뒤판": board_solid()}, cycle(48)[k::2], GZ - 0.02
    w = X.overlap(st, lambda p: movers_at(*p), c)
    fw = ZSH - ZP1 - 0.02                                                   # 바퀴가 굴대의 턱까지 앞으로 갈 수 있는 거리
    dz = lambda p, z, u: {n: m.translate((0.0, 0.0, {"판": z, "바퀴": u}.get(n, 0.0))) for n, m in movers_at(*p).items()}      # noqa: E731
    return w, max(X.overlap(st, lambda p: dz(p, z, u), c[::4])[0] for z, u in ((g, -g), (-g, fw)))      # noqa: B023


def stop_range():
    """진자가 멈춤에 닿는 각 (가장 작은 것, 가장 큰 것): 판과 벽이 0.3 mm 씩 통통하거나 홀쭉하고 굴대가 틈만큼(받침과 네모 구멍) 여덟 쪽으로 쏠릴 때"""
    j, lo, hi = GJ + GSQ, 99.0, 0.0
    wall = outline().buffer(5).difference(cavity())
    for e in (0.3, -0.3):
        w, g = wall.buffer(e), plate_out().buffer(e)
        shapely.prepare(w)
        for k in range(9):
            c = F0 if k == 8 else pol(j, 45.0 * k, F0)
            for sg in (1, -1):
                a = next(a for a in np.arange(5.0, 20.0, 0.1) if w.intersects(put(g, sg * a, c)))
                lo, hi = min(lo, a), max(hi, a)
    return float(lo), float(hi)


def gaps():
    """0.3 mm 씩 통통하고 놀음이 나쁜 쪽일 때 남는 틈"""
    cav, j = cavity().exterior.difference(box(-200, STOP_Y[0] - 1.5, 200, STOP_Y[1] + 1.5)), GJ + GSQ      # 멈춤은 뺌
    side = min(cav.distance(put(plate_out(), a, F0)) for a in np.linspace(-STOP - 0.5, STOP + 0.5, 21))
    return {"판과 벽(멈춤 밖)": side - 0.6 - j, "바퀴 구멍과 굴대": GW - 0.1, "굴대와 받침": GJ - 0.1, "네모 구멍과 네모 굴대": GSQ - 0.1, "받침 통과 손잡이 속 벽": GBO - 0.6, "판과 덮개(앞뒤)": GZ - 0.2, "긴 다리와 판(앞뒤, 서로 다가갈 때)": ZL0 - ZPL - 2 * GZ - 0.2, "바퀴와 덮개(굴대까지 앞으로 나올 때)": ZC0 - ZSH - 0.35 - 0.1, "손잡이 뒷면과 덮개": ZH1 - ZC1 - (ZIN - ZBO1) - 0.1}


def keep_report():
    st, mv = statics(), movers_at(0.0, track()[0][1] + 0.12)
    out = {k: X.first_stop(mv[k], [st[k + " 빗장"]]) for k in ("진자", "손잡이")}
    out.update({k + " 뒤로": X.first_stop(mv[k], [st["덮개"]], (0.0, 0.0, -1.0)) for k in ("진자", "손잡이")})
    return out


def assembly_path():
    st, mv = statics(), movers_at(0.0, track()[0][1] + 1.5)                                   # 조립 글대로 바퀴를 조금 돌려 다리가 턱에서 떨어진 자세
    up, dn = (0.0, 0.0, 1.0), (0.0, 0.0, -1.0)
    todo = [("판", mv["판"], up, 30.0), ("바퀴", mv["바퀴"], up, 30.0), ("덮개", st["덮개"], up, 40.0), ("진자", mv["진자"], up, 62.0), ("손잡이", mv["손잡이"], up, 62.0)]
    todo += [(f"{k} 빗장", st[f"{k} 빗장"], (-1.0, 0.0, 0.0), SLIDE - 0.4, dn, 15.0) for k in ("진자", "손잡이")]
    cur = X.assembly([base()], todo)
    return cur + X.assembly([base(), cover(), board_solid(), *mv.values()], [("받침 꼬치", unary([st[f"받침 꼬치 {h}"] for h in PEGS]), up, 45.0)])


def wrong():
    """틀리게 끼울 때 걸리는 부피. 여러 자세 가운데 가장 적게 걸리는 것"""
    st, p, w = statics(), plate(), wheel()
    turns = [t + u for t in (0, 90, 180, 270) for u in (-3, 0, 3)]
    zc = (ZP0 + ZPB) / 2
    fp = p.translate((0, 0, -zc)).rotate((0.0, 180.0, 0.0)).translate((0, 0, zc))
    pt = lambda t: pendulum().rotate((0.0, 0.0, float(t)))                    # noqa: E731
    out = {"진자를 90도씩 돌려 끼움": min(X.hit(pt(t), p) for t in turns if 10 < t % 360 < 350), "판을 뒤집어 놓고 진자를 어느 쪽으로든 끼움": min(X.hit(pt(t), fp) for t in turns)}
    out["판을 뒤집어 놓고 진자를 어느 쪽으로든 끼움"] += min(X.hit(place(w, t, O1), place(fp, 0.0, F0)) for t in range(0, 120, 6))
    fw = w.translate((0, 0, -ZP1)).rotate((0.0, 180.0, 0.0)).translate((0, 0, ZB + PAD + 0.02))
    out["바퀴를 뒤집어 끼움"] = min(X.hit(place(fw, t, O1), place(p, 0.0, F0)) for t in range(0, 120, 6))
    out["진자를 아래 통에 끼움"] = min(X.hit(place(pendulum(), t, W0), st["덮개"] + place(w, 1.6, O1)) for t in range(0, 360, 30))
    out["손잡이를 위 통에 끼움"] = min(X.hit(place(crank(), t, F0), place(p, a, F0) + st["덮개"]) for t in range(0, 360, 90) for a in (-STOP, 0.0, STOP))
    fc = st["덮개"].translate((0, 0, -(ZC0 + ZC1) / 2)).rotate((0.0, 180.0, 0.0)).translate((0, 0, (ZC0 + ZC1) / 2))
    out["덮개를 앞뒤로 뒤집음"] = X.hit(fc, st["받침"] + movers_at(0.0, 1.6)["바퀴"] + movers_at(0.0, 1.6)["판"])
    return out


def thin_side():
    """바닥과 지붕의 살(앞뒤 두께): 부품마다 0.5 mm 칸의 자리마다 뽑는 높이 쪽으로 0.25 mm 씩 훑어, 살이 이어진 길이가 2 mm 보다 짧은 자리를 모음. 45도 빗면의 날(폭 2 mm 띠)은 지름 2.2 가 들어갈 만큼 넓지 않으면 뺌. 돌려줌 (남은 넓이 mm2, 가장 얇은 두께, 자리)"""
    out, dz, h = {}, 0.25, 0.5
    for nm in MAKE:
        m = make_of(nm)()
        b = m.bounding_box()
        XX, YY = np.meshgrid(np.arange(b[0] + h / 2, b[3], h), np.arange(b[1] + h / 2, b[4], h), indexing="ij")
        run, bad, low = np.zeros(XX.shape), np.zeros(XX.shape, bool), 9.0
        for z in [*np.arange(dz / 2, b[5], dz), None]:
            q = np.zeros(XX.shape, bool)
            if z is not None:
                g = K.D.man_slice(m, float(z))
                shapely.prepare(g)
                q = shapely.contains_xy(g, XX, YY)
            end = ~q & (run > 0) & (run < 2.0 - dz / 2)
            w = end.copy()                                                     # 지름 2.2 쯤의 십자로 깎아 좁은 띠를 지움
            for u in range(1, 3):
                for d in ((u, 0), (-u, 0), (0, u), (0, -u)):
                    w &= np.roll(end, d, (0, 1))
            if w.any():
                bad |= w
                low = min(low, float(run[w].min()))
            run = np.where(q, run + dz, 0.0)
        k = np.argwhere(bad)
        out[nm] = (float(len(k)) * h * h, low, "" if not len(k) else f"{XX[tuple(k[0])]:.1f}, {YY[tuple(k[0])]:.1f}")
    return out


def thin_bits():
    """출력할 때 사라질 만큼 얇은(1.2 mm 아래) 조각의 가장 큰 넓이 mm2, 부품마다"""
    out = {}
    for nm in MAKE:
        m, w = make_of(nm)(), 0.0
        b = m.bounding_box()
        for z in np.arange(0.3, b[5] - 0.1, 0.7):
            s = K.D.man_slice(m, float(z)).buffer(0)
            d = s.difference(s.buffer(-0.6).buffer(0.65))
            w = max([w, *(p.area for p in parts_of(d))])
        out[nm] = float(w)
    return out


# ═════════════════ 보임 ═════════════════
def _on_plate(pts, psi, z):
    return [(*affinity.rotate(Point(O1[0] + x, O1[1] + y), psi, origin=F0).coords[0], z) for x, y in pts]


def _stop_pts(i):
    """멈춤 이의 닿는 면: 갈고리 끝이 얹혀 미끄러지는 온 길이를, 면에서 살 쪽으로 두 줄로(0 이 E, 1 이 D)"""
    sg, ang = ((1, AE), (-1, AD))[i]
    t = pol(R - RTIP, ang)
    r_, a = math.hypot(t[0], t[1] - CO) + sg * RTIP, math.degrees(math.atan2(t[1] - CO, t[0]))
    return [pol(r_ + sg * v, a + sg * u, CW_) for u in np.linspace(0.3, STOP, 9) for v in (0.4, 1.4)]


def _pallet_pts(x, sg):
    """팔레트의 미는 면: 작은 이가 닿는 면의 온 높이를, 면에서 살 쪽으로 두 줄로"""
    return [(x + sg * v, sg * ((HPA if sg > 0 else HPB) + u)) for u in np.linspace(0.3, 3.4, 6) for v in (0.4, 1.4)]


def _tips(r_, a0, phi):
    """갈고리(작은 이) 셋의 끝에서 8 mm"""
    return [(*pol(r_ - u, a0 - 120.0 * k + phi + b, O1), ZP1 + 0.05) for k in range(3) for u, b in ((0.7, 0.0), (0.9, 0.8 * 53 / r_), (2.0, 1.2 * 53 / r_), (4.0, 2.4 * 53 / r_), (6.0, 3.6 * 53 / r_), (8.0, 4.8 * 53 / r_))]


def _rim(psi):
    """판의 가로로 긴 구멍의 가장자리(판의 살 쪽 0.6 mm)"""
    g = hole_plan().buffer(0.6).exterior
    return _on_plate([(p.x, p.y) for p in (g.interpolate(t, normalized=True) for t in np.arange(0.0, 1.0, 1 / 48))], psi, ZPL + 0.05)


SEE = {"D 의 닿는 면": lambda p: _on_plate(_stop_pts(1), p[0], ZP1 + 0.05), "E 의 닿는 면": lambda p: _on_plate(_stop_pts(0), p[0], ZP1 + 0.05), "긴 다리 끝의 갈고리": lambda p: _tips(R, TH0, p[1]),
       "작은 이의 끝": lambda p: _tips(RI, 90.0 + B1, p[1]), "A 의 미는 면": lambda p: _on_plate(_pallet_pts(XPA, 1), p[0], ZPL + 0.05), "B 의 미는 면": lambda p: _on_plate(_pallet_pts(XPB, -1), p[0], ZPL + 0.05), "구멍의 가장자리": lambda p: _rim(p[0])}


def seen_all():
    return X.seen(SEE, lambda p: [*movers_at(*p).values(), *statics().values()], cycle(24), EYE)


def lock_mu(c, base_, r):
    """닿는 자리 c 에서 base_ 쪽으로 밀 때, 마찰 원뿔 안의 어떤 힘이라도 바퀴 축(구멍 반지름 r)의 마찰 원을 지나는 가장 작은 마찰"""
    for m in np.arange(0.02, 2.0, 0.02):
        fi = math.atan(m)
        v = [c[0] * math.sin(base_ + t) - c[1] * math.cos(base_ + t) for t in np.linspace(-fi, fi, 41)]
        if min(abs(q) for q in v) <= r * math.sin(fi) or min(v) * max(v) <= 0:
            break
    return float(m)


def back_lock():
    """바퀴가 닿은 자세마다(한 번 오가는 자취 0.25도 걸음), 판이 바퀴를 되밀 때 바퀴가 못 비켜나고 잠기는 가장 작은 마찰 계수 [(마찰, 진자 각, 바퀴 각, 층)]. 마찰은 닿는 데와 굴대 구멍에서 똑같이 봄"""
    out = []
    for p, f in track():
        out += [(lock_mu((a + b) / 2, math.atan2(*(b - a)[::-1]), RW + GW), p, round(f, 1), i) for a, b, i in touch(p, f)]
    return sorted(out)


def turn_back():
    """진자를 끝까지 안 보내고 중간에서 되돌릴 때(한 번 오가는 자취의 자세마다). 바퀴는 이어진 자리로만 움직임. 판이 바퀴에 막혀 서면, 가던 쪽으로 다시 보내 끝까지 흔들었을 때 바퀴가 끼지 않고 이어 가는지 봄.
    돌려줌 (되돌리기 시작한 자세 수, 막혀 선 수, 그 가운데 다시 보내도 안 풀린 수, 막혀 선 진자 각의 가장 작은 것과 가장 큰 것)"""
    st, step, t = 0.1, 0.25, track()
    ps = sorted({round(float(v), 3) for v in np.arange(-STOP, STOP + 1e-9, step)})
    M, n = hit_map(ps, st=st), int(round(THIRD / st))

    def go(p, f, q):
        """진자 각 p, 바퀴 칸 f 에서 진자를 한 걸음 q 로: 갈 수 있으면 바퀴 칸, 막히면 None"""
        a, b = M[round(p, 3)], M[round(q, 3)]
        run = [f]                                                             # 지금 자세에서 바퀴가 이어져 움직일 수 있는 칸
        for sg in (1, -1):
            x = f + sg
            while not a[x % n] and abs(x - f) < n:
                run.append(x)
                x += sg
        ok = [x for x in run if not b[x % n]]
        if not ok:
            return None
        x = min(ok, key=lambda v: abs(v - f))
        while not b[(x - 1) % n]:
            x -= 1
        return x
    tried, stuck, bad, at = 0, 0, 0, []
    for i in range(1, len(t) - 1):
        (p0, _), (p, f), (p1, _) = t[i - 1], t[i], t[i + 1]
        sg = p1 - p
        if (p - p0) * sg <= 0 or M[round(p, 3)][int(round(f / st)) % n]:
            continue
        tried += 1
        x, q = int(round(f / st)), p
        while abs(q - math.copysign(step, sg)) <= STOP + 1e-9 and q * math.copysign(1, sg) > -STOP + step / 2:
            y = go(q, x, q - math.copysign(step, sg))
            if y is None:
                break
            q, x = q - math.copysign(step, sg), y
        else:
            continue
        stuck += 1
        at.append(q)
        while abs(q) < STOP or q * sg < 0:                                    # 가던 쪽으로 다시 끝까지
            y = go(q, x, q + math.copysign(step, sg))
            if y is None:
                bad += 1
                break
            q, x = q + math.copysign(step, sg), y
    return tried, stuck, bad, min(at, default=0.0), max(at, default=0.0)


# ═════════════════ 부품과 꼬치 ═════════════════
PARTS = [
    dict(file="307-base.stl", label="받침(벽이 한 몸)", count=1, make=make_of("받침"), pose="가는 홈이 있는 평평한 뒷면을 바닥에 놓고 벽이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="307-cover.stl", label="살창 덮개(둥근 통 두 개가 한 몸)", count=1, make=make_of("덮개"), pose="평평한 뒷면을 바닥에 놓고 통 두 개가 위로 서게 뽑아요(서포트 없이)"),
    dict(file="307-plate.stl", label="병 모양 판(D, E, A, B 가 한 몸)", count=1, make=make_of("판"), pose="평평한 뒷면을 바닥에 놓고 뽑아요. 두껍게 솟은 D 와 E 가 위예요(서포트 없이)"),
    dict(file="307-wheel.stl", label="세 다리 바퀴", count=1, make=make_of("바퀴"), pose="긴 다리가 있는 평평한 앞면을 바닥에 놓고 뽑아요. 작은 이 셋이 위로 솟아요(서포트 없이)"),
    dict(file="307-pendulum.stl", label="진자(네모 굴대가 한 몸)", count=1, make=make_of("진자"), pose="줄이 새겨진 납작한 앞면을 바닥에 놓고 굴대가 위로 서게 뽑아요(서포트 없이)"),
    dict(file="307-crank.stl", label="손잡이(둥근 굴대가 한 몸)", count=1, make=make_of("손잡이"), pose="납작한 앞면을 바닥에 놓고 굴대가 위로 서게 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_PEG, count=len(PEGS), use="받침 꼬치(덮개와 받침을 뒤판에 붙들어요)", at=list(PEGS)),
    dict(len=SK_L, count=2, use="빗장 꼬치(두 굴대가 앞으로 안 빠지게 뒤에서 가로질러요)", at=["받침 뒤 아래 홈", "받침 뒤 위 홈"]),
]
RINGS = {2: 0, 4: 0}
BUY = []
CUT_TXT = ", ".join(f"{q['len']} mm {q['count']}개" for q in SKEWERS)
GO_, HALF_, FALL1, FALL2 = 120, 3, 31, 41      # 학생 글의 숫자(검사에서 맞는지 봄)
GUIDE = dict(
    principle="탈진기는 시계 속에서 바퀴를 조금씩만 보내 주는 장치예요. 이 바퀴에는 긴 다리 셋과 짧은 이 셋이 있어요. 두 가지가 서로 다른 일을 해요. "
              "긴 다리는 멈추는 일을 해요. 다리 끝의 갈고리가 판의 멈춤 이 D 나 E 에 걸리면 바퀴가 서요. D 와 E 의 면은 진자의 축을 가운데로 한 둥근 면이에요. 그래서 판이 흔들려도 걸린 바퀴는 꼼짝 않아요. "
              "축 가까이 있는 작은 이는 미는 일을 해요. 판이 오른쪽으로 가면 E 가 다리를 놓아줘요. 바퀴가 조금 돌아 작은 이가 위쪽 팔레트(바퀴에 밀리는 작은 턱) A 에 닿아요. 작은 이는 A 를 오른쪽으로 밀다가 떨어지고, 다음 다리가 D 에 걸려요. "
              "판이 왼쪽으로 가면 D 가 놓아줘요. 이번에는 작은 이가 아래쪽 팔레트 B 를 왼쪽으로 밀어요. 그다음 다리가 E 에 걸려요. "
              f"진자가 한 번 갔다 오면 다리 하나만큼, 곧 {GO_}도를 가요. 그래서 {HALF_}번 갔다 오면 바퀴가 한 바퀴 돌아요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        "받침을 책상에 놓아요. 벽이 위로 오고 좁은 쪽이 내 몸에서 먼 쪽이에요. 병 모양 판을 받침 속에 내려놓아요. 두껍게 솟은 D 와 E 가 위로 오고, 네모 구멍이 받침의 위 구멍에 오게 해요.",
        "세 다리 바퀴를 판 위로 내려놓아요. 줄이 새겨진 긴 다리가 위예요. 작은 이 셋은 판의 큰 구멍 속으로 들어가요. 바퀴 구멍을 받침의 아래 구멍에 맞춰요. 갈고리가 D 나 E 에 얹히면 바퀴를 조금 돌려요.",
        "살창 덮개(작은 창이 줄지어 난 덮개)를 통 두 개가 위로 오게 덮어요. 진자의 네모 굴대를 위쪽 통에 넣어요. 네모의 한 귀가 비스듬히 깎여 있어서 진자가 아래로 늘어질 때만 끝까지 들어가요. 손잡이의 둥근 굴대는 아래쪽 통에 넣어요.",
        f"덮개와 받침을 함께 꼭 쥐고 뒤집어요. 받침 뒤에 가는 홈이 두 개 있어요. 홈마다 {SK_L} mm 꼬치를 1개씩 눕혀요. 그다음 굴대 쪽으로 끝까지 밀어 넣어요. 이제 두 굴대가 앞으로 안 빠져요.",
        f"묶음을 뒤판에 대요. {SK_PEG} mm 꼬치 {len(PEGS)}개를 덮개의 앞에서 꽂아요. 자리는 {', '.join(PEGS)} 구멍이에요. 덮개와 받침과 뒤판을 모두 지나게 해요. 꼬치 끝이 뒤판 뒷면과 나란해질 때까지 밀어요.",
        "한 손으로 손잡이를 시곗바늘이 도는 쪽으로 천천히 계속 돌려요. 다른 손으로 진자를 좌우로 끝까지 천천히 흔들어요. 갈고리가 D 나 E 에 걸려 있는 동안에는 바퀴가 서 있고 손잡이는 헛돌아요. "
        "멈춤 이가 비켜 주는 순간 바퀴가 휙 돌아요. 그리고 작은 이가 팔레트를 밀며 따라가요. 진자를 끝까지 안 보내고 되돌리면 걸릴 수 있어요. 억지로 밀지 않아요. 가던 쪽으로 더 보내면 풀려요. 진자를 세게 치거나 휘두르지 않아요. 창 속에는 아무것도 넣지 않아요.",
    ],
    ask=["판이 오른쪽으로 갈 때는 D 와 E 가운데 어느 것이 다리를 놓아주나요? 그때 작은 이는 A 와 B 가운데 무엇을 미나요?",
         "갈고리가 걸린 채 판이 더 흔들릴 때 바퀴는 어떻게 되나요? D 와 E 의 면이 왜 둥근지 생각해 보세요.",
         f"다리가 세 개면 진자가 {HALF_}번 갔다 올 때 한 바퀴 돌아요. 다리가 여섯 개면 몇 번 갔다 와야 할까요?"],
    simplify=[
        "이 장치는 스스로 가지 않아요. 진자를 손으로 흔들어요. 모델(책의 그림을 본뜬 3D 설계)에서는 작은 이가 팔레트를 밀어 주어 진자가 계속 흔들려요. 뽑은 부품에서도 작은 이가 같은 쪽으로 밀지만, 비벼지며 잃는 힘이 더 커서 진자가 곧 멈춰요.",
        f"바퀴를 돌리는 추나 태엽이 없어요. 다리가 셋뿐이라 멈춤 이를 놓친 바퀴는 {FALL1}도에서 {FALL2}도쯤을 한 번에 돌아요. 추로 돌리면 그때마다 다리가 멈춤 이를 세게 쳐요. "
        "그래서 바퀴를 손잡이의 굴대에 헐겁게 얹었어요. 굴대가 바퀴를 살살 비벼서 밀고, 다리가 걸리면 굴대만 헛돌아요.",
        f"작은 이가 모델보다 길어요. 축에서 갈고리 끝까지를 100으로 보면 작은 이의 끝은 {100 * RI / R:.0f}이고, 모델은 {100 * ORG['RI'] / ORG['RHO']:.0f}이에요. 짧으면 뽑을 때 크기가 조금만 달라져도 작은 이가 팔레트를 못 만나요.",
        f"E 에서 D 까지는 {AE - 120 + 360 - AD:.0f}도, D 에서 E 까지는 {120 - (AE - 120 + 360 - AD):.0f}도를 가요. 모델은 둘 다 60도예요. 흔들리는 팔레트 A 와 B 가 서 있는 작은 이에 덜 닿게 하려고 바꿨어요.",
        f"진자는 좌우로 {STOP:g}도쯤 기울어요. 모델은 {ORG['amp']}도예요. 뽑을 때 크기가 조금 달라져도 다리가 꼭 풀리게 하려고 늘렸어요.",
        "팔레트 A 는 오른쪽으로, B 는 왼쪽으로 1센티미터쯤 옮기고 구멍 속으로 더 길게 내밀었어요. 그래야 뽑을 때 크기가 조금 달라져도 작은 이가 A 와 B 를 꼭 밀어요. 진자를 오른쪽 끝까지 보내면 B 가 서 있는 작은 이를 살짝 되밀 때가 있어요. 돌아오면 바퀴도 제자리로 와요.",
        "모델에서는 D 와 E 와 A 와 B 가 판에 붙인 다른 조각이에요. 여기서는 판과 한 몸으로 뽑아요. 손으로 잡는 짧은 진자는 앞에 달았어요.",
        "바퀴와 판 앞에 살창 덮개를 씌웠어요. 다리와 멈춤 이 사이에 손가락이 끼이지 않게 하려는 거예요. 모델에서는 앞이 트여 있어요.",
    ],
    note="여섯 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트 이상으로 해요. "
         "진자와 손잡이의 앞면에 난 작은 구멍들은 속을 단단하게 하는 것이에요. 그대로 두면 돼요. "
         "다리가 진자의 어느 자리에서 풀리는지는 뽑은 크기에 따라 1도쯤 다를 수 있어요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)

# ═════════════════ 검사 ═════════════════
NIP = X.pinch_jobs("nip()", 2)
OVER = [f"over({i})" for i in range(2)]
ERR = [f"errors({i}, 4)" for i in range(4)]
FE = {"바퀴의 다리(굳은 멈춤에서 가장 센 힘, 한계 13.6)": "fe_bite(0)", "바퀴의 다리(굳은 멈춤에서 뿌리를 가장 세게 젖힐 때)": "fe_bite(1)",
      **{f"온 판, {SPOTS[k]} 를 {LOAD[k]:.0f} 뉴턴으로": f"fe_plate({k})" for k in range(4)}, "판의 옆이 멈춤에 닿은 채 진자를 밀 때": "fe_stop()",
      "덮개(손끝 50 뉴턴이 가장 나쁜 자리)": "cover_poke()", "덮개에서 진자 통의 둘레(통의 앞 끝이 옆으로 밀릴 때)": "cover_tilt('진자')", "덮개에서 손잡이 통의 둘레": "cover_tilt('손잡이')", "받침판(굴대를 앞으로 당겨 빗장이 끌 때)": "base_pull()"}
TIP = ("fe_tip(0)", "fe_tip(1)", "fe_tooth()")
END = ("fe_tooth_in()", "fe_end(2)", "fe_end(3)")
GIVE = [f"gives({k})" for k in range(4)]
WORK = [f"push_work({m})" for m in (0.0, *X.MUS)]
MOVE = ("bites()", "back_lock()", "turn_back()", "stop_range()", "gaps()", "push_table()", "push_worst()", "drop_time()", "mass('바퀴')", *WORK)
REST = ("need_table()", "lock_table()", "stress_rows()", "pegs_pull()", "keep_report()", "assembly_path()", "wrong()", "neck_fe()", "shaft_fe('진자')", "shaft_fe('손잡이')", "thin_bits()", "thin_side()", "finger()")
JOBS = (*FE.values(), *TIP, *END, *GIVE, *ERR, *NIP, *OVER, "cage()", "cage(False)", "seen_all()", *MOVE, *REST)
SAME = [MOVE, REST, tuple(NIP), tuple(OVER), ("cage()", "cage(False)"), ("fe_bite(0)", "fe_bite(1)")]


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    J, cpu = X.run_jobs(__file__, JOBS, groups=SAME)
    x0, y0, x1, y1 = outline().bounds
    lk = lock_lines()
    rows.add("자리: 꼬치가 뒤판 구멍에, 받침과 빗장이 뒤판 폭 안, 앞으로 60 mm 안", all(K.name_of(*K.hole(h)) == h for h in PEGS) and min(x0, *(a[0] for a in lk)) >= K.BOARD_X[0] and x1 <= K.BOARD_X[1] and y0 >= K.BASE_TOP and ZH2 <= 60.0 and all(cavity().distance(Point(*K.hole(h))) > 4.6 for h in PEGS),
             f"꼬치 {', '.join(PEGS)}. 받침의 가로 {x0:.0f}~{x1:.0f}, 세로 {y0:.0f}~{y1:.0f} mm(뒤판 위 끝 {K.BOARD_Y[1]:.0f} 보다 {y1 - K.BOARD_Y[1]:.0f} mm 높음). 바닥판에서 {y0 - K.BASE_TOP:.1f} mm 위. 맨 앞(손잡이와 진자) {ZH2:.0f} mm")
    rows.add("원본의 비를 지킴: 다리 셋, 축 사이와 긴 다리의 비, 멈추는 반지름과 미는 반지름이 다름", abs(CO / R - ORG["CO"] / ORG["RHO"]) < 1e-9 and RI / R < 0.6,
             f"갈고리 끝의 반지름 {R:.2f}, 축 사이 {CO:.2f} mm(비 {CO / R:.3f}, 원본 {ORG['CO'] / ORG['RHO']:.3f}). 작은 이 끝의 반지름 {RI:.1f}(갈고리의 {RI / R:.2f}배, 원본 {ORG['RI'] / ORG['RHO']:.2f}배)")
    er = [q for j in ERR for q in J[j]]
    half = lambda d, s: [v for v in d if v[0] * s > 0]                         # noqa: E731
    bad = [q[0] for q in er if q[1] or q[4] > 10.0 or any(abs(g - THIRD) > 0.5 for g in q[2]) or any(not 1 <= len(half(d, s)) <= 3 for d in q[3] for s in (1, -1))]
    dr = [v for q in er for d in q[3] for v in d]
    late, most = max(abs(a) for a, _ in dr), max(b for _, b in dr)
    low, far = J["stop_range()"]
    lap = read_lap(track())
    d_ = lap["drop"]
    rows.add("요점 1(멈춤): 진자가 한 번 갔다 오면 E 와 D 가 번갈아 한 번씩 놓아주고 바퀴가 다리 하나(120도)만 감. 바퀴와 판이 저마다 0.3 mm 통통하거나 홀쭉하고 축이 어긋나도 끼거나 달아나지 않음", not bad and len(er) == 109 and len(d_) == 4,
             f"그린 대로는 진자 {d_[0][0]:.2f}도에서 E 가 놓아 {d_[0][1]:.1f}도, {-d_[2][0]:.2f}도(반대쪽)에서 D 가 놓아 {d_[2][1]:.1f}도를 한 번에 돎. 섞은 {len(er)}가지(축은 12쪽으로 옆 {play()[0]:.2f}, 위아래 {play()[1]:.2f} mm)에서 틀린 것 {len(bad)}{' ' + ', '.join(bad[:4]) if bad else ''}. 마지막으로 떨어지는 각은 늦어도 {late:.2f}도, 한 번에 도는 각은 가장 커도 {most:.1f}도, 뒤로 밀린 각은 모두 더해 가장 커도 {max(q[4] for q in er):.1f}도")
    wk = [J[j] for j in WORK]
    sp = wk[0][2]
    pm = {s: min((v[s][0], q[0]) for q in er for v in q[5]) for s in (1, -1)}
    pw = {s: min(v[s][1] for q in er for v in q[5]) for s in (1, -1)}
    rows.add("요점 2(밀어 줌): 작은 이가 한 번 오갈 때마다 A 도 B 도 밀고(바퀴가 3도 넘게 밀며 감), 그때 진자에 주는 일이 마찰 0.77 에서도 0 보다 큼. 섞은 109가지 모두, 진자가 끝까지 갈 때와 덜 갈 때 모두에서", min(min(w[0], w[1]) for w in wk) > 0 and min(v[2] for v in sp) > 5.0 and all(len(q[5]) == 2 for q in er) and min(pm.values())[0] > 3.0 and min(pw.values()) > 0.0,
             f"A 는 진자 {sp[0][0]:.2f}~{sp[0][1]:.2f}도에서 바퀴가 {sp[0][2]:.1f}도, B 는 {-sp[1][1]:.2f}~{-sp[1][0]:.2f}도(반대쪽)에서 {sp[1][2]:.1f}도를 밀며 감. 한 번 오갈 때 주는 일(천분의 1 줄): " + ", ".join(f"마찰 {m:g} 에서 A {w[0]:.3f}, B {w[1]:.3f}" for m, w in zip((0.0, *X.MUS), wk)) + f". 어긋난 {len(er)}가지 모두에서 A 도 B 도 밂: 가장 짧게 밀 때도 A 에서 {pm[1][0]:.1f}도({pm[1][1]}), B 에서 {pm[-1][0]:.1f}도({pm[-1][1]}), 주는 일은 가장 작아도 A {pw[1]:.3f}, B {pw[-1]:.3f}")
    rows.add("진자가 멈춤에 닿기 앞서 다리가 풀림: 멈춤이 통통하고 굴대가 쏠려 가장 덜 흔들릴 때도", low >= LATE > late and far <= STOP + SLOP, f"가장 덜 흔들릴 때 {low:.1f}도, 가장 늦게 떨어지는 각 {late:.2f}도(어긋난 자세마다 {LATE}도까지만 흔들어도 한 다리를 다 가는지 셈함). 그린 멈춤 {STOP:g}도, 가장 많이 흔들릴 때 {far:.1f}도이고 {STOP + SLOP - 0.1:.1f}도까지 셈함")
    lb = [(q[6][0], q[0], q[6][1]) for q in er]
    rows.add(f"진자를 끝까지 흔드는 동안 판이 바퀴를 되밀다 마찰로 잠기지 않음(잠기기 시작하는 마찰 계수 {X.LOCK_NEED:.3f} 이상, 어긋난 자세 모두)", min(lb)[0] >= X.LOCK_NEED and len(lb) == 109, f"어긋난 {len(lb)}가지에서 되미는 자세마다 본 가장 작은 것 {min(lb)[0]:.2f}({min(lb)[1]}, 진자 {min(lb)[2]:g}도). 바퀴 축에도 같은 마찰")
    tb_ = J["turn_back()"]
    rows.add("진자를 중간에서 되돌려 걸려도, 가던 쪽으로 다시 보내면 언제나 풀림", tb_[0] > 100 and tb_[2] == 0, f"되돌려 본 자세 {tb_[0]}가지 가운데 걸린 것 {tb_[1]}가지(진자 {tb_[3]:g}~{tb_[4]:g}도에서 섬), 가던 쪽으로 보내 안 풀린 것 {tb_[2]}가지. 걸린 채 50 뉴턴으로 밀어도 부러지지 않는 것은 아래의 셈에서 봄")
    ps, dt = J["push_table()"], J["drop_time()"]
    rows.add("굴대의 비빔이 바퀴를 떠밂: 떠미는 힘이 막는 힘의 마찰 0.5 에서 5배, 0.77 에서 1.1배 이상(3도 기울고 무게가 0.3 mm 치우친 채)", ps[0.5] >= 5.0 and ps[0.77] >= 1.1 and min(ps.values()) > 1.5 and J["push_worst()"] >= 1.1, ", ".join(f"마찰 {m:g} 에서 {v:.1f}배" for m, v in ps.items()) + f". 가장 나쁜 섞음(굴대 마찰 0.2 에 구멍 0.3 작고, 막는 마찰 0.77)에서 {J['push_worst()']:.2f}배. 바퀴 {1000 * J["mass('바퀴')"][0]:.0f} g. 20도를 도는 데 " + ", ".join(f"{v:.2f}" for v in dt.values()) + "초")
    ov = [J[j] for j in OVER]
    rows.add("겹침 없음: 진자가 한 번 오가는 동안, 판과 바퀴를 앞뒤로 틈 끝까지 밀어도", max(max(o[0][0], o[1]) for o in ov) <= X.TOL_V, f"{sum(o[0][2] for o in ov)}자세 가장 큰 겹침 {max(o[0][0] for o in ov):.4f}, 앞뒤로 민 자세 {max(o[1] for o in ov):.4f} 세제곱 mm")
    gp = J["gaps()"]
    rows.add("0.3 mm 씩 통통하게 뽑히고 놀음이 나쁜 쪽이어도 스치지 않음: 남는 틈이 0 보다 큼", min(gp.values()) > 0, ", ".join(f"{k} {v:.2f}" for k, v in gp.items()) + " mm")
    rows.pinch(nip().merge([J[j] for j in NIP]))
    c, c2 = J["cage()"], J["cage(False)"]
    rows.add("바퀴와 판에는 손가락이 안 닿음(살창 덮개 속): 벽마다 0.3 넓게 뽑힌 창에 지름 7.5 인 공을 넣어 갈 수 있는 자리를 모두 봄", c[0] == 0 and c[1] == 0 and c[2] > 0 and c2[0] > 1000 and GAP + 0.6 < 7.5, f"덮개 속으로 들어온 자리 {c[1]}, 닿은 자리 {c[0]}. 창의 폭 {GAP} mm. 덮개를 빼고 같은 셈을 하면 닿은 자리 {c2[0]}(셈이 살아 있음)")
    lt = J["lock_table()"]
    rows.add(f"안 끼임: 잠기기 시작하는 마찰 계수 {X.LOCK_NEED:.3f} 이상(앞뒤 받침이 지레로 받는 몫까지, 끝과 가운데를 곧게, 15도 비스듬히 밀 때)", min(v for d in lt.values() for v in d.values()) >= X.LOCK_NEED, ", ".join(f"{k} {min(d.values()):.2f}~{max(d.values()):.2f}" for k, d in lt.items()))
    nd = J["need_table()"]
    rows.add(f"손 힘: 맨 끝에 1 뉴턴 짐을 달고 마찰 0.5 여도 {X.HAND_LIM} 뉴턴 아래, 15도 비스듬히 밀어도", max(max(d[0.5].values()) for d in nd.values()) <= X.HAND_LIM, "; ".join(f"{k} " + ", ".join(f"마찰 {m:g} 에서 {max(v.values()):.2f}" for m, v in d.items()) for k, d in nd.items()) + " 뉴턴")
    fg = J["finger()"]
    rows.add("쥔 손가락이 다른 것과 13.2 mm 이상(덮개와 받침 통까지 넣어)", min(v[0] for v in fg.values()) >= 13.2, ", ".join(f"{k} 가장 가까운 것 {w} {d:.1f} mm" for k, (d, w) in fg.items()) + ". 손잡이 속에 품은 제 받침 통만 뺌")
    bt, nb, b1, n1 = J["bites()"]
    rows.stress(J["stress_rows()"], note=f"진자와 손잡이와 덮개를 아무 데나 50 뉴턴으로 밀거나 당김. 진자 굴대는 판이 {F_JAW:.0f} 뉴턴을 받는 것으로 셈")
    hs = [hits(k, J[GIVE[k]]) for k in range(4)]
    hw = [v for k in range(4) for v in hits(k, J[GIVE[k]], True).values()]
    top = [max(h.values()) for h in hs]
    gl = max(v[0] for q in er for v in q[7] if v[1] == 0)
    gs = grip_stress(er, J[TIP[2]]["s"], J[END[0]]["s"], {1: J["fe_plate(2)"]["s"], -1: J["fe_plate(3)"]["s"]}, {1: J[END[1]]["s"], -1: J[END[2]]["s"]})
    rows.add("진자를 50 뉴턴으로 밀 때 바퀴와 판에 가는 힘을 굳은 멈춤 자세까지 모두 훑어 잡음", nb > 200 and max(bt[0][0], gl) <= min(LOAD[:2]) and all(v[0] <= X.LIM_P for v in gs.values()) and all(J[j]["conv"] for j in (*END, TIP[2], "fe_plate(2)", "fe_plate(3)")) and max(v[1] for v in gs.values()) <= F_JAW and F_TOOTH <= min(LOAD[2:]) and max(LOAD) <= F_JAW and all(1.5 * t <= v for t, v in zip(top, LOAD)),
             f"진자 0.25도마다 바퀴가 닿는 {nb}자세에서 가장 센 힘 {bt[0][0]:.1f} 뉴턴(진자 {bt[0][1]:.2f}도, 바퀴 {bt[0][2]:.1f}도, 긴 다리의 바깥쪽과 멈춤 이의 끝). 작은 이가 팔레트에 걸려 바퀴가 못 비켜날 수 있는 {n1}자세에서는 마찰각 안의 가장 나쁜 쪽으로 보아도 {b1[0][0]:.1f} 뉴턴. 어긋난 {len(er)}가지까지(닿는 자리의 눌림과 마찰로 힘의 쪽을 풂) 긴 다리에 {gl:.1f} 뉴턴, " + ", ".join(f"{k} 에 {v[1]:.1f} 뉴턴일 때 응력 {v[0]:.2f}(진자 {v[2]:.2f}도, {v[4]})" for k, v in gs.items()) + f", 한계 {X.LIM_P:.1f}. 위아래로 10 뉴턴에 작은 이 {J[END[0]]['s']:.2f}, A {J[END[1]]['s']:.2f}, B {J[END[2]]['s']:.2f}. 팔레트가 작은 이를 옆으로 미는 힘 {F_TOOTH:.1f} 뉴턴. 온 판은 E {LOAD[0]:.0f}, D {LOAD[1]:.0f}, A {LOAD[2]:.0f}, B {LOAD[3]:.0f} 뉴턴으로 셈")
    tp = [J[TIP[min(k, 2)]] for k in range(4)]
    gv = [J[j] for j in GIVE]
    rows.add("바퀴가 떨어져 멈춤 이와 팔레트를 쳐도 안 부러짐(1.5배, 한계 13.6): 닿는 자리와 온 바퀴와 온 판의 굳기를 차례로 이은 하나의 셈으로 바퀴와 판을 함께 봄",
             all(t["conv"] for t in tp) and all(1.5 * f * t["s"] / 10.0 <= X.LIM_P for f, t in zip(top, tp)) and most < DROP and all(abs(v[0] - v[1]) < 0.05 * v[1] for g in gv for v in g),
             "; ".join(f"{SPOTS[k]} 에 " + "·".join(f"{v:.1f}" for v in hs[k].values()) + f" 뉴턴, 바퀴의 응력 {1.5 * top[k] * tp[k]['s'] / 10.0:.2f}" for k in range(4)) + f"(닿는 굳기 {'·'.join(f'{c:.0f}' for c in LANDK)}). 1 뉴턴에 밀리는 거리(바퀴와 판, 천분의 1 mm) " + ", ".join(f"{1000 * g[0][-1]:.1f} 와 {1000 * g[1][-1]:.1f}" for g in gv)
             + f". 갈고리 끝을 10 뉴턴으로 밀 때 {tp[0]['text']}. {DROP:.0f}도를 떨어진 것으로 셈(어긋난 자세까지 가장 큰 것 {most:.1f}도). 판의 응력은 아래의 셈에서 봄. 추 {CUP_G:.0f} g 으로 돌리면 {min(hw):.0f}~{max(hw):.0f} 뉴턴이라 손으로 돌리는 굴대로 바꿈")
    for nm in ("진자", "손잡이"):
        q = J[f"shaft_fe('{nm}')"]
        rows.add(f"{nm}의 굴대가 앞벽과 만나는 구석이 안 부러짐(유한 요소, 층 사이 한계 9.09): 끝을 어느 쪽으로든 50 뉴턴으로 밀거나 당길 때", q["ok"], q["text"])
    nk = J["neck_fe()"]
    rows.add("굴대의 목이 안 부러짐(유한 요소, 층 사이 한계 9.09): 앞으로 50 뉴턴으로 당겨 빗장 꼬치가 한쪽 턱만 막을 때", nk["ok"], nk["text"])
    rows.add("부러지지 않음(유한 요소, 한계 13.6): 고른 재료와 속을 무르게 본 것 가운데 나쁜 쪽이 한계 아래이고 칸을 줄여도 값이 멈춤", all(J[j]["ok"] for j in FE.values()), "; ".join(f"{k} {J[j]['text']}" for k, j in FE.items()))
    rows.pegs(J["pegs_pull()"], len(PEGS))
    kp = J["keep_report()"]
    rows.add("당기거나 밀어도 안 빠짐: 1 mm 안에서 닿고 0.3 세제곱 mm 넘게 걸림", all(a < 1.0 and b > 0.3 for a, b in kp.values()), ", ".join(f"{k} {a:.2f} mm 에서 {b:.1f}" for k, (a, b) in kp.items()))
    asm = J["assembly_path()"]
    rows.add("조립 글의 차례대로 끼울 수 있음(길에서 겹침 없음)", max(v for _, v in asm) <= X.TOL_V, ", ".join(f"{k} {v:.3f}" for k, v in asm))
    wr = J["wrong()"]
    rows.add("틀린 방향이나 틀린 자리로는 못 끼움: 여러 자세 가운데 가장 적게 걸릴 때도 5 세제곱 mm 넘게 막힘", min(wr.values()) > 5.0, ", ".join(f"{k} {v:.0f}" for k, v in wr.items()) + " 세제곱 mm")
    X.seen_row(rows, J["seen_all()"])
    tb, ts = J["thin_bits()"], J["thin_side()"]
    rows.add("뽑을 때 사라질 만큼 얇은 조각 없음(1.2 mm 아래로 얇은 데가 1 제곱 mm 보다 작음)", max(tb.values()) < 1.0, ", ".join(f"{k} {v:.2f}" for k, v in tb.items()) + " 제곱 mm")
    rows.add("세로 단면에서도 살 두께 2 mm 이상: 바닥과 지붕의 앞뒤 두께(빗면의 날은 뺌)", max(v[0] for v in ts.values()) < 1.0, ", ".join(f"{k} 얇은 데 {v:.1f} 제곱 mm" + (f"(두께 {lo:.2f}, 자리 {at})" if v else "") for k, (v, lo, at) in ts.items()))
    cut = sorted((int(p), int(c_)) for p, c_ in re.findall(r"(\d+) mm (\d+)개", T[0]))
    holes = [h for t_ in T[1:] for h in re.findall(r"\b[A-U]\d+\b", t_)]
    texts = [GUIDE["principle"], GUIDE["note"], *T, *GUIDE["ask"], *GUIDE["simplify"], *(p["label"] + " " + p["pose"] for p in PARTS), *(q["use"] for q in SKEWERS)]
    odd = [w for w in (*X.Rows.BAD, "뉴턴", "파스칼", "단위") if any(w in t_ for t_ in texts)]
    d1, d2 = lap["drop"][0], lap["drop"][2]
    rows.add("학생 글: 어려운 말 없음, 꼬치와 구멍이 표와 같음, 단계 5~9개, 숫자가 셈과 맞음", not odd and cut == sorted((q["len"], q["count"]) for q in SKEWERS) and holes == list(PEGS) and 5 <= len(T) <= 9 and abs(lap["go"] - GO_) < 0.6 and GO_ * HALF_ == 360 and abs(d1[1] - FALL1) < 1 and abs(d2[1] - FALL2) < 1,
             f"꼬치 {cut}, 구멍 {len(holes)}개. 한 번 오갈 때 {lap['go']:.0f}도, 한 번에 도는 각 {d1[1]:.1f}도와 {d2[1]:.1f}도" if not odd else f"틀린 말 {odd}")
    rows.add("꼬치 길이 5 mm 걸음, 15 이상, 앞뒤로 안 튀어나옴", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_BACK >= -K.BOARD_T and SK_BACK + SK_PEG <= ZC1, f"{CUT_TXT}. 받침 꼬치는 뒤판에 {-SK_BACK:.1f} mm 들어가고 앞 끝은 덮개 앞면보다 {ZC1 - SK_BACK - SK_PEG:.1f} mm 안쪽")
    X.print_rows(rows, PARTS)
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
SKC = ("#c8a165", "#6b4f2a")
COL = {"받침": ("#fde3c4", "#b45309"), "판": ("#93c5fd", "#1e40af"), "바퀴": ("#fdba74", "#9a3412"), "덮개": ("#dbeafe", "#64748b"), "진자": ("#c4b5fd", "#6d28d9"), "손잡이": ("#fca5a5", "#b91c1c")}


def plate_at(psi):
    return put(plate_out().difference(affinity.translate(hole_plan(), 0.0, -CO)).difference(plate_eye()), psi, F0)


def thick_at(psi):
    """판에서 앞 층까지 두꺼운 데: 멈춤 이 E, D 와 목"""
    return put(raised_plan().difference(plate_eye()), psi, F0)


def wheel_at(phi):
    return put(wheel_plan().difference(circ(RW + GW)), phi, O1)


def tooth_at(phi):
    return put(teeth_plan().difference(circ(RW + GW)), phi, O1)


def mark_at(phi):
    """다리에 새긴 줄"""
    return put(LineString(MARK[0]).buffer(0.8), phi, O1)


def paint_pair(f, psi, phi):
    f.path(plate_at(psi), *COL["판"], 1.0, 1.0)
    f.path(thick_at(psi), "#3b82f6", COL["판"][1], 1.0, 1.0)
    f.path(wheel_at(phi), *COL["바퀴"], 1.0, 1.0)
    f.path(tooth_at(phi), "#ea580c", COL["바퀴"][1], 0.8, 1.0)
    f.path(mark_at(phi), "#7c2d12", "none", 0, 1.0)


def bosses():
    return [circ(boss_r(r0), c).difference(circ(r0 + GJ, c)) for c, r0 in ((W0, RJF), (F0, RPF))]


def paint_front(f, psi, phi, turn=-40.0, cover_=True, hand=True):
    f.path(outline(), *COL["받침"], 0.9, 1.0)
    f.path(cavity(), "#fff7ed", COL["받침"][1], 0.7, 1.0)
    paint_pair(f, psi, phi)
    if cover_:
        f.path(cover_plan(), *COL["덮개"], 0.7, 0.82)
    if hand:
        f.path(put(pend_plan(), psi, F0), *COL["진자"], 1.0, 1.0)
        f.path(put(crank_plan(), turn, W0), *COL["손잡이"], 1.0, 1.0)


class _Clip:
    """그림 도구에 그리기 앞서 네모로 자름"""

    def __init__(self, f, b):
        self.f, self.b = f, b

    def path(self, g, *a):
        g = g.intersection(self.b)
        if not g.is_empty:
            self.f.path(g, *a)


def side_cut(f):
    """축을 지나는 세로 단면(가로 앞뒤, 세로 높이)"""
    st, mv = statics(), movers_at(0.0, track()[0][1] + 0.12)
    for k, m in [("받침", st["받침"]), ("판", mv["판"]), ("바퀴", mv["바퀴"]), ("진자", mv["진자"]), ("손잡이", mv["손잡이"]), ("덮개", st["덮개"]), (None, st["진자 빗장"]), (None, st["손잡이 빗장"])]:
        g = K.D.man_slice(m.rotate((0.0, 90.0, 0.0)), 0.0)
        if not g.is_empty:
            f.path(g, *(COL[k] if k else SKC), 0.9, 1.0)


def swing_graph(f, x0, y0, w, h, t):
    """진자가 한 번 오가는 동안의 진자 각과 바퀴가 간 각"""
    n, st = len(t), t[0][1]
    X_ = [x0 + w * i / (n - 1) for i in range(n)]
    line = lambda v, lo, hi: " ".join(f"{x:.1f},{y0 + h * (hi - q) / (hi - lo):.1f}" for x, q in zip(X_, v))      # noqa: E731
    f.raw(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="white" stroke="#cbd5e1"/>')
    for k in (1, 2, 3, 4):
        f.raw(f'<line x1="{x0}" y1="{y0 + h * k / 5:.1f}" x2="{x0 + w}" y2="{y0 + h * k / 5:.1f}" stroke="#e2e8f0" stroke-width="0.8"/>')
    f.raw(f'<polyline points="{line([q[0] for q in t], -12, 12)}" fill="none" stroke="#6d28d9" stroke-width="1.8"/>')
    f.raw(f'<polyline points="{line([st - q[1] for q in t], -5, 125)}" fill="none" stroke="#c2410c" stroke-width="2.6"/>')
    for i, (c, tx) in enumerate((("#c2410c", f"바퀴가 간 각(모두 {GO_}도). 곧게 선 데가 휙 도는 때, 비스듬한 데가 팔레트를 미는 때예요"), ("#6d28d9", "진자의 각: 위가 오른쪽, 아래가 왼쪽이에요"))):
        y = y0 + h + 18 + 18 * i
        f.raw(f'<line x1="{x0}" y1="{y}" x2="{x0 + 22}" y2="{y}" stroke="{c}" stroke-width="2.6"/>')
        f.text(x0 + 28, y + 4, tx, "s", "start", px=True)


def draw_assembly():
    f = K.Fig(1400, 1060)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "한 손으로 손잡이를 시곗바늘이 도는 쪽으로 돌리고, 다른 손으로 진자를 좌우로 흔들어요. 창 속에서 긴 다리가 E 와 D 에 번갈아 걸리고, 작은 이가 A 와 B 를 밀어요", "s", "start", px=True)
    f.at(400, 640, 3.0)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    t = track()
    paint_front(f, 0.0, t[0][1])
    for h in PEGS:
        f.path(circ(K.SKEWER_D / 2, K.hole(h), 24), *SKC, 0.8, 1.0)
    f.arc_arrow(W0[0], W0[1], 27.5, 40, -30)
    f.label(*pol(RCR, -40, W0), 60, 13, "손잡이", "middle")
    f.label(F0[0], F0[1] - LH + 8, -80, 170, "진자", "middle")
    p0 = [Point(*q).coords[0] for q in ((R - 2.8, 8.7),)]
    f.label(O1[0] + p0[0][0], O1[1] + p0[0][1], 98, 152, "긴 다리 끝의 갈고리", "middle")
    f.label(*pol(25.0, B1 - 30.0 + t[0][1], O1), 98, 20, "작은 이", "middle")
    f.label(O1[0] + XPA + 3.5, O1[1] + HPA + 2, 60, 166, "A 팔레트", "middle")
    f.label(O1[0] + XPB - 3.5, O1[1] - HPB - 2, -30, 13, "B 팔레트", "middle")
    f.label(O1[0] - 62, O1[1] + 10, -98, 152, "D 멈춤 이", "middle")
    f.label(O1[0] + 64, O1[1] + 6, 101, 138, "E 멈춤 이", "middle")
    f.label(O1[0] - 45, O1[1] - 32, -98, 20, "병 모양 판", "middle")
    f.label(O1[0] + 78, O1[1] - 24, 100, 30, "살창 덮개", "middle")
    f.text(850, 86, "두 축을 지나는 세로 단면(왼쪽 뒤, 오른쪽 앞)", "t", "start", px=True)
    f.at(880, 190 * 3.3 + 100, 3.3)
    f.path(box(-K.BOARD_T, 8, 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    side_cut(_Clip(f, box(-10, 8, 62, 190)))
    for x, y, ty, tx in ((55.0, F0[1] + 8, 178, "진자"), (45.0, F0[1] - 13.5, 146, "덮개의 받침 통"), (17.0, 130.0, 126, "병 모양 판"), (29.0, W0[1] + 47, 104, "살창 덮개"), (55.0, W0[1] + 3, 72, "손잡이"), (19.0, W0[1] - 11.5, 44, "세 다리 바퀴"), (5.0, W0[1] - 42, 24, "받침")):
        f.label(x, y, 78, ty, tx, "start")
    ph = [(0, "갈고리가 E 에 걸려 있어요", "판이 흔들려도 바퀴는 서 있어요"), (12, "작은 이가 A 를 밀어요", "진자가 오른쪽으로 가는 중이에요"), (int(8 * STOP), "갈고리가 D 에 걸려 있어요", "진자가 가운데로 돌아왔어요"), (int(8 * STOP) + 11, "작은 이가 B 를 밀어요", "진자가 왼쪽으로 가는 중이에요")]
    for i, (n, cap, sub) in enumerate(ph):
        x, w = 24 + i * 210, 202
        f.raw(f'<rect x="{x}" y="728" width="{w}" height="186" rx="12" fill="#f8fafc" stroke="#cbd5e1"/>')
        f.at(x + w / 2, 821 + O1[1] * 1.66, 1.66)
        paint_pair(_Clip(f, box(-59, O1[1] - 54, 59, O1[1] + 54)), *t[n])
        f.text(x + w / 2, 930, cap, "s", "middle", px=True)
        f.text(x + w / 2, 947, sub, "s", "middle", px=True)
    f.text(890, 755, "진자가 한 번 갔다 오는 동안(왼쪽에서 오른쪽으로 시간이 가요)", "s", "start", px=True)
    swing_graph(f, 890, 768, 480, 140, t)
    K.notes(f, 1000, ["● 작은 그림 네 개는 덮개를 벗기고 바퀴 둘레만 그렸어요. 진한 파랑이 D 와 E, 진한 주황이 작은 이예요. 줄이 새겨진 다리를 따라가 보세요. 왼쪽에서 오른쪽으로 차례예요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1400, 1080)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)

    def show(nm, sc, cx, cy, lines, zs):
        m = make_of(nm)()
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, sc)
        g.text(cx, cy - hh * sc - 14, {"바퀴": "세 다리 바퀴", "판": "병 모양 판", "덮개": "살창 덮개"}.get(nm, nm), "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in zs:
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 8 / sc, hw, -hh - 8 / sc, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate(lines):
            g.text(cx, cy + hh * sc + 46 + 15 * i, tx, "s", "middle", px=True)
    show("받침", 1.9, 220, 255, [f"높이 {ZC0:.1f}, 벽 두께 {WALL_:.0f}", "뒷면에 빗장 꼬치 홈 두 개"], (12.0,))
    show("덮개", 1.9, 650, 255, [f"높이 {ZBO1 - ZC0:.1f}, 앞판 두께 {ZC1 - ZC0:.1f}", f"창의 폭 {GAP}(손가락이 안 들어가요)"], (4.0, 20.0))
    show("판", 2.05, 1060, 260, [f"얇은 데 {ZPL - ZP0:.1f}, D 와 E 는 {ZP1 - ZP0:.1f}, 네모 구멍의 폭 {SQ + 2 * GSQ:.1f}", "네모 구멍은 아래로 조금 길어요"], (3.0, 7.0))
    show("바퀴", 2.7, 180, 710, [f"갈고리 끝까지 {R:.1f}, 작은 이 끝까지 {RI:.1f}", f"긴 다리 두께 {ZP1 - ZL0:.1f}, 작은 이 두께 {ZP1 - ZP0:.1f}"], (2.0, 8.0))
    show("진자", 3.6, 470, 700, [f"높이 {ZH2 - 0.5:.1f}, 네모 굴대 {SQ:.0f}"], (3.0, 12.0, 40.0))
    show("손잡이", 3.6, 720, 700, [f"높이 {ZH2 - 0.5:.1f}, 바퀴가 얹히는 데 지름 {2 * RW:.0f}"], (3.0, 12.0, 40.0))
    g.text(1090, 545, "두 축을 지나는 세로 단면(왼쪽 뒤, 오른쪽 앞)", "t", "middle", px=True)
    g.at(1000, 560 + 190 * 2.3, 2.3)
    side_cut(_Clip(g, box(-6, 8, 62, 190)))
    K.notes(g, 1025, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
                      "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS) + ".   따로 살 것은 꼬치뿐이에요"])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def tall_sheet(more):
    """K.step_sheet 를 그대로 쓰되 칸의 위쪽을 more mm 늘려 뒤판보다 높은 받침이 안 잘리게 함"""
    src, at = inspect.getsource(K.step_sheet), "bx0, by0, bx1, by1 = R(box(xa, ya, xb, yb)).bounds\n"
    assert src.count(at) == 1
    space = dict(vars(K))
    exec(src.replace(at, at + f"    by1 += {more!r}\n"), space)
    return space["step_sheet"]


def draw_steps():
    T, phi = GUIDE["steps"], track()[0][1] + 1.5
    desk = [box(-116.0, 3.0, 116.0, 173.0)]                                 # 책상에서 하는 단계는 뒤판을 가림
    on = [(-84.0, 8.0, "책상에 놓고 해요")]
    bs = [outline().difference(cavity()), cavity().difference(unary_union([circ(RJB + GJ, W0), circ(RJB + GJ, F0)]))]
    wh, pl = [wheel_at(phi), tooth_at(phi), mark_at(phi)], [plate_at(0.0), thick_at(0.0)]
    cv = [cover_plan().difference(unary_union([circ(RJF + GJ, W0), circ(RPF + GJ, F0)])), *bosses()]
    hd = [put(pend_plan(), 0.0, F0), put(crank_plan(), -40.0, W0)]
    flip = lambda g: affinity.scale(g, -1.0, 1.0, origin=(0, 0))            # noqa: E731
    bars = [box(a, y - K.SKEWER_D / 2, b, y + K.SKEWER_D / 2) for a, b, y in lock_lines()]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], old=[*desk, bs[1]], new=[bs[0], *pl], text=on),
        dict(cap=T[2], old=[*desk, *bs, *pl], new=wh, text=on),
        dict(cap=T[3], old=[*desk, *bs], new=[*cv, *hd], text=on),
        dict(cap=T[4], old=[*desk, flip(outline())], new=[flip(b) for b in bars], text=[(-80.0, 8.0, "뒤에서 본 모습")]),
        dict(cap=T[5], old=[*bs, *cv, *hd], sk=list(PEGS)),
        dict(cap=T[6], old=[*bs, *cv, *hd], spin=[(*W0, 28.0, 40, -30), (*F0, 38.0, -112, -68)]),
    ]
    return tall_sheet(outline().bounds[3] - K.BOARD_Y[1] + 4.0)(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=430,
                                                                note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 따로 적지 않은 것은 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, st, mv = GUIDE["steps"], statics(), movers_at(0.0, track()[0][1] + 0.12, -40.0)
    pr = lambda f_, m: dict(kind="print", file=f"307-{f_}.stl", solid=m)      # noqa: E731
    sk = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)          # noqa: E731
    return dict(turn=0, view=dict(az=-24, el=16, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침"]), pr("plate", mv["판"])]),
        dict(text=T[2], add=[pr("wheel", mv["바퀴"])]),
        dict(text=T[3], add=[pr("cover", st["덮개"]), pr("pendulum", mv["진자"]), pr("crank", mv["손잡이"])]),
        dict(text=T[4], add=[sk(SK_L, "받침 뒤 아래 홈", st["손잡이 빗장"]), sk(SK_L, "받침 뒤 위 홈", st["진자 빗장"])]),
        dict(text=T[5], add=[sk(SK_PEG, h, st[f"받침 꼬치 {h}"]) for h in PEGS]),
        dict(text=T[6], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
