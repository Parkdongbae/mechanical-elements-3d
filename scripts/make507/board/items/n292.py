"""292 스터드(핀 바퀴) 탈진기: 바퀴 앞뒤로 번갈아 선 핀 30개가 흔들리는 닻의 앞 팔레트와 뒤 팔레트에 번갈아 얹힘(원본 models/m292.ts, 설계표 docs/mm507-sheets/292.md)
핵심 생각: 바퀴를 손이나 추로 곧장 밀면 핀이 떨어질 때 팔레트를 세게 침. 그래서 바퀴를 굵은 굴대에 헐겁게 걸어 두고 굴대만 손으로 돌림. 바퀴는 제 무게로 굴대에 얹혀 비벼지는 만큼만 떠밀리고,
핀이 얹혀 있는 동안에는 굴대가 바퀴 속에서 헛돎(시계의 태엽이 늘 한쪽으로 미는 일을 대신함). 손의 힘은 굴대의 두 받침이 다 받고 핀으로 안 감.
핀을 붙든 살이 핀과 같은 폭의 손가락 꼴이라 바퀴 뒤의 팔레트도 그 사이로 보임. 움직이는 것은 모두 살창 덮개 속이고 밖에는 납작한 손잡이와 짧은 진자뿐."""
import math
import os
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

if __name__ == "__main__":                            # 검사에서 셈을 나눠 돌릴 때(run_jobs)
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import checks as X  # noqa: E402
import checks_plate as XP  # noqa: E402
import core as K  # noqa: E402

NO = 292
NAME = "스터드(핀 바퀴) 탈진기"
MODEL = "m292"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k292.ts K292) ═════════════════
ORG = dict(R=0.95, L=1.25, n=30, amp=5.0, lock=7.3175 / 12)   # 핀 원의 반지름, 닻 축에서 물림 자리까지, 핀의 수, 진자 진폭, 한 칸 가운데 비탈에서 가는 몫
W0 = K.hole("K6")                                     # 바퀴 가운데
F0 = K.hole("L14")                                    # 닻 축
DF = math.hypot(F0[0] - W0[0], F0[1] - W0[1])
RAT = ORG["L"] / ORG["R"]
R = DF / math.hypot(1.0, RAT)                         # 핀이 도는 반지름 48.78(원본 47.5)
L = RAT * R                                           # 닻 축에서 물림 자리까지 64.19
AE = math.atan2(F0[1] - W0[1], F0[0] - W0[0]) - math.atan(RAT)      # 물림 자리의 각 30.1도(원본 30)
E0 = (W0[0] + R * math.cos(AE), W0[1] + R * math.sin(AE))
AF = math.atan2(E0[1] - F0[1], E0[0] - F0[0])
NP, STEP = 30, 12.0

# ═════════════════ 핀과 팔레트 ═════════════════
RP, EX = 2.8, 2.0                                     # 핀의 반지름, 바퀴의 반지름 쪽으로만 길쭉하게 늘린 반 길이(핀은 5.6 x 9.6 mm)
LAM = 0.3                                             # 진자가 가운데일 때 핀 가운데가 잠금면 끝에서 들어온 거리
WS, HS = 2.1, 2.4                                     # 비탈의 가로와 높이
TP = 2.85                                              # 팔레트의 두께(핀이 지나다니는 끝 쪽)
XTH, FLR = 12.0, 0.3                                   # 끝에서 여기까지만 얇고 그 뒤로는 밑이 두꺼워짐
RTP = 0.5                                             # 팔레트 모서리의 둥글림
LKB, LKA = 16.5, 15.0                                 # 잠금면의 길이(앞, 뒤 팔레트)
STOP = 9.4                                            # 진자가 멈춤에 닿는 각

# ═════════════════ 앞뒤(z, 뒤판 앞면 = 0) ═════════════════
ZB = 10.0                                             # 받침판의 앞면
GZ = 0.4                                              # 앞뒤 틈
ZA0, ZA1 = ZB + GZ, 15.4                              # 뒤 다리
LP = 4.2                                              # 핀의 높이
GP = 1.3                                              # 팔레트와 바퀴 면, 핀 끝과 다리의 틈
ZD0, ZDM, ZD1 = 21.5, 26.9, 32.3                      # 바퀴의 뒷면, 두 장이 맞닿는 면, 앞면
ZPA = ZD0 - GP                                        # 뒤 팔레트의 앞면
ZB0, ZB1 = ZD1 + GP, 39.0                             # 앞 다리와 앞 팔레트
ZC0, ZC1 = ZB1 + GZ, 47.6                             # 덮개의 앞판
ZH0, ZH1, ZHP, ZHC = ZC1 + 0.4, ZC1 + 1.0, 57.2, 59.2      # 덮개에 스치는 턱의 뒷면, 진자와 손잡이의 뒷면, 진자의 앞면, 손잡이의 앞면
RCL = 11.4                                            # 그 턱의 반지름

# ═════════════════ 굴대, 바퀴, 닻 ═════════════════
RJF, RJB, GJ = 8.8, 6.5, 0.25                         # 굴대의 앞 받침, 뒤 받침, 틈(한쪽)
RSH = 7.1                                             # 바퀴가 얹히는 굴대
SQ, GSQ = 13.8, 0.15                                  # 닻을 돌리는 네모 굴대, 틈
RCORE, ZLK = 5.1, 4.6                                 # 굴대의 목, 누운 꼬치(굴대가 앞으로 안 빠지게)의 높이
RLIP, ZLIP, RNK = 6.4, 2.15, 2.4                       # 굴대 끝의 턱의 반지름, 턱의 비탈이 시작하는 높이, 목이 굵어지는 데의 둥글림
RH = RSH + GJ + 3.2                                   # 바퀴의 통
RG0, RG1 = 28.0, 33.4                                 # 바퀴의 테
RJ3, RCOL = 16.0, 4.8                                 # 두 장을 잇는 꼬치의 자리, 그 둘레의 살
SPK, RFW = 7.5, 2.5                                   # 살의 폭, 살과 테가 만나는 구석의 둥글림
LH, RBOB = 26.0, 8.0                                  # 진자의 길이(축에서 끝까지), 끝의 반지름
RCR, RCE = 16.3, 7.0                                  # 손잡이 끝의 가운데, 반지름
RTAIL = 31.0                                          # 닻의 꼬리(멈춤에 닿는 데)
AJ = ((-13.0, 0.0), (10.2, 10.2))                     # 닻의 두 다리를 잇는 꼬치(닻 축에서)
WALL_, ROOM = 2.6, 1.6
SLW, SLP, SC0 = 6.2, 8.9, 2.0                                   # 창의 폭과 간격
SK_PEG, SK_BACK, SK_W, SK_A = 55, -7.4, 15, 20
FIL, FILT = 1.0, 0.35                                 # 핀 뿌리의 둥글림(높이와 바퀴의 반지름 쪽, 도는 쪽): 도는 쪽을 좁게 해 바퀴 뒤의 팔레트가 살 사이로 보임
RVOID, RSK = 0.6, 2.65                                # 핀 속의 가는 구멍, 핀을 받치는 살의 반폭(뒤 팔레트가 살 사이로 보이게 핀 뿌리보다 좁힘)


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


def rnd(g, r):
    """안팎의 모서리를 둥글림"""
    return g.buffer(-r, 16).buffer(2 * r, 16).buffer(-r, 16)


def big(g):
    return max(getattr(g, "geoms", [g]), key=lambda p: p.area)


def nip_xy(n, s):
    """물림 자리의 눈금(닻 축이 원점): n 은 가로(바퀴 바깥쪽이 +), s 는 닻 축에서 멀어지는 쪽"""
    a = AF + n / L
    return (L + s) * math.cos(a), (L + s) * math.sin(a)


# ═════════════════ 닻(닻 축이 원점, 진자가 가운데인 자세) ═════════════════
@lru_cache(None)
def pallet(sg):
    """팔레트의 옆모습. sg = 1 앞 팔레트(바퀴 바깥에서 들어옴), -1 뒤 팔레트(안쪽에서)"""
    tip, back = -(LAM + WS), LKB if sg > 0 else LKA
    q = [nip_xy(sg * n, RP) for n in np.linspace(back, -LAM, 60)] + [nip_xy(sg * tip, RP + HS), nip_xy(sg * tip, RP + TP)]
    q += [nip_xy(sg * n, RP + TP) for n in np.linspace(tip + 0.2, tip + XTH, 12)] + [nip_xy(sg * back, RP + TP + FLR * (back - tip - XTH))]
    return Polygon(q).buffer(0).buffer(-RTP).buffer(RTP, 16)


SQH = box(-SQ / 2, -SQ / 2, SQ / 2, SQ / 2).intersection(circ(RJF - 0.2, n=64)).difference(Polygon([(-7.7, 2.0), (-2.0, 7.7), (-7.7, 7.7)]))      # 한 귀를 깎아 한 가지로만 들어감


@lru_cache(None)
def hub_plan():
    """닻 가운데의 살(두 다리를 잇는 꼬치 둘레까지)"""
    return unary_union([circ(11.6), *(LineString([(0, 0), c]).buffer(RCOL + 0.2, 32) for c in AJ)]).buffer(3.0, 24).buffer(-3.0, 24)


@lru_cache(None)
def arm_b():
    g = unary_union([pallet(1), LineString([(0, 0), nip_xy(27.5, 6.0)]).buffer(7.5, 32), Polygon([nip_xy(13.0, RP), nip_xy(28.0, RP), nip_xy(28.0, RP + 10.0), nip_xy(13.0, RP + TP + 4.0)])])
    g = unary_union([g, hub_plan()])
    f = g.buffer(5.0, 24).buffer(-5.0, 24)                                  # 안쪽 구석만 둥글림(잠금면은 안 건드림)
    return Polygon(big(f.difference(unary_union([Polygon([nip_xy(n, RP) for n in np.linspace(-9, LKB - 1.5, 40)] + [nip_xy(LKB - 1.5, -6), nip_xy(-9, -6)])]))).exterior)


@lru_cache(None)
def arm_a():
    g = unary_union([pallet(-1), LineString([(0, 0), nip_xy(-7.0, 5.0)]).buffer(8.5, 32), hub_plan(), tail()])
    return Polygon(big(g.buffer(5.0, 24).buffer(-5.0, 24)).exterior)


def tail():
    return LineString([(0, 0), (-RTAIL, 0)]).buffer(5.0, 32)


def keyhole(z0, z1):
    return K.prism(SQH.buffer(GSQ, join_style=2), z0, z1)


@lru_cache(None)
def back_anchor():
    """뒤 다리: 뒤 팔레트, 두 다리 사이의 기둥, 꼬리가 한 몸(제 높이)"""
    m = K.prism(arm_a(), ZA0, ZA1) + K.prism(pallet(-1), ZA1 - 0.05, ZPA) + K.prism(unary_union([hub_plan(), tail()]).buffer(1.5, 16).buffer(-1.5, 16), ZA1 - 0.05, ZB0)
    return m - keyhole(0.0, 50.0) - unary([_cyl(K.FIT_D / 2, ZB1 - SK_A - 0.3, 50.0, *c, n=48) for c in AJ])


@lru_cache(None)
def front_anchor():
    return K.prism(arm_b(), ZB0, ZB1) - keyhole(0.0, 50.0) - unary([_cyl(K.FIT_D / 2, 0.0, 50.0, *c, n=48) for c in AJ])


# ═════════════════ 바퀴(두 장) ═════════════════
def pin_deg(j):
    return AE / DEG + STEP * j


def pin_plan(j, w=0.0, phi=0.0):
    """핀의 평면 윤곽(바퀴 가운데가 원점): 바퀴의 반지름 쪽으로 길쭉함"""
    return LineString([pol(R - EX, pin_deg(j) + phi), pol(R + EX, pin_deg(j) + phi)]).buffer(RP + w, 16)


def pin_foot(j, k):
    """핀 뿌리의 윤곽: k = 1 이면 면에 닿는 데, 0 이면 핀 그대로"""
    a = pin_deg(j)
    q = LineString([(-EX - (FIL - FILT) * k, 0.0), (EX + (FIL - FILT) * k, 0.0)]).buffer(RP + FILT * k, 16)
    return put(q, a, pol(R, a))


def finger(j):
    """핀을 받치는 살: 핀의 뿌리와 같은 폭으로 테에서 뻗어 나옴"""
    return unary_union([pin_foot(j, 1.0), LineString([pol(RG0 + RP + 1.4, pin_deg(j)), pol(R + EX, pin_deg(j))]).buffer(RSK, 32)]).buffer(0.02)      # 핀의 뿌리와 겉면이 겹치지 않게 조금 넓힘


@lru_cache(None)
def disc_plan(side):
    """side 0 앞 장, 1 뒤 장"""
    ring = circ(RG1, n=128).difference(circ(RG0, n=128))
    sp = [LineString([(0, 0), pol(RG0 + 1.5, pin_deg(0) + 60.0 + 120.0 * i)]).buffer(SPK / 2) for i in range(3)]
    g = unary_union([ring, *sp, circ(RH), *(circ(RCOL, pol(RJ3, pin_deg(0) + 60.0 + 120.0 * i)) for i in range(3))])
    g = unary_union([g, *(finger(j) for j in range(side, NP, 2))])
    return g.buffer(RFW, 16).buffer(-RFW, 16).simplify(0.01)


def pin_solid(j, z, s):
    """뿌리를 둥글린 핀. z 는 바퀴 면, s = 1 앞으로 -1 뒤로"""
    t = np.linspace(0.0, math.pi / 2, 8)
    prof = [(1 - math.sin(a), FIL * (1 - math.cos(a))) for a in t]
    lay = [(pin_foot(j, 1.0), -0.05), *((pin_foot(j, a), b + 0.03) for a, b in prof[1:]), (pin_plan(j), LP - 0.4)]      # 윤곽을 층층이 쌓아 이어 붙임
    out = [mf.Manifold.batch_hull([K.prism(g, z0, z0 + 0.03), K.prism(q, z1, z1 + 0.03)]) for (g, z0), (q, z1) in zip(lay, lay[1:])]
    out.append(mf.Manifold.batch_hull([K.prism(pin_plan(j), LP - 0.43, LP - 0.4), K.prism(pin_plan(j, -0.4), LP - 0.03, LP)]))
    m = unary(out)
    return (m if s > 0 else m.mirror((0.0, 0.0, 1.0))).translate((0.0, 0.0, z))


def disc(side):
    s, z = (1, ZD1) if side == 0 else (-1, ZD0)
    lo, hi = min(ZDM, z), max(ZDM, z)
    m = K.prism(disc_plan(side), lo, hi) + unary([pin_solid(j, z, s) for j in range(side, NP, 2)])
    zh = (ZDM, ZB1) if side == 0 else (ZA0, ZDM)
    m += _cyl(RH, *zh)
    J3 = [pol(RJ3, pin_deg(0) + 60.0 + 120.0 * i) for i in range(3)]
    if side:
        m += unary([_cyl(RCOL, ZD1 - SK_W - 4.4, ZDM, *c, n=48) for c in J3])
    m -= _cyl(RSH + GJ, 0.0, 50.0, n=128)
    m -= unary([_cyl(K.FIT_D / 2, ZD1 - SK_W - 0.3, 50.0, *c, n=48) for c in J3])
    if side:                                                                # 막힌 구멍의 끝은 뽑을 때 뜨지 않게 원뿔로
        m -= unary([_cyl(0.05, ZD1 - SK_W - 0.3 - K.FIT_D / 2, ZD1 - SK_W - 0.29, *c, n=48, r1=K.FIT_D / 2) for c in J3])
    ends = (ZDM, z + s * (LP - 1.8))
    void = lambda c: mf.Manifold.revolve(mf.CrossSection([[(0.0, -1.0), (RVOID, -1.0), (RVOID, abs(ends[1] - ends[0])), (0.0, abs(ends[1] - ends[0]) + RVOID)]]), 12).rotate((0.0 if s > 0 else 180.0, 0.0, 0.0)).translate((*c, ZDM))      # noqa: E731
    m -= unary([void(pol(R, pin_deg(j))) for j in range(side, NP, 2)])
    if side == 0:                                                           # 물림 자리에서 세기 시작하는 핀에 눈금
        m -= unary([groove([(pol(RG0 + 2.9, pin_deg(j)), pol(RG1 + 2.0, pin_deg(j)))], ZD1, 0.7) for j in (0, 10, 20)])
    return m


def groove(seg, z, d=0.8):
    c = lambda p: mf.Manifold.cylinder(d + 0.05, d + 0.05, 0.0, 12).rotate((180.0, 0.0, 0.0)).translate((*p, z + 0.05))      # noqa: E731
    return unary([mf.Manifold.batch_hull([c(a), c(b)]) for a, b in seg])


front_disc = lru_cache(None)(lambda: disc(0))
back_disc = lru_cache(None)(lambda: disc(1))


# ═════════════════ 굴대가 한 몸인 진자와 손잡이(축이 원점, 제 높이) ═════════════════
def shaft_tail():
    """뒤 받침과 누운 꼬치가 걸리는 목 [(반지름, 높이)]"""
    zt = ZLK + 2.75
    neck_ = [(RCORE + RNK * (1 - math.cos(a)), zt - RNK + RNK * math.sin(a)) for a in np.linspace(0.0, math.acos(1 - (RJB - RCORE) / RNK), 10)]
    return [(0.0, 0.5), (RLIP - 0.4, 0.5), (RLIP, 0.9), (RLIP, ZLIP), (RCORE, ZLIP + RLIP - RCORE), *neck_, (RJB, zt), (RJB, ZB + 0.2)]


RF1, HS2, HCH = 0.8, 3.0, 1.0                         # 굴대가 앞 턱과 만나는 구석의 둥글림, 앞 받침에서 가늘어지는 데의 둥글린 길이, 덮개 구멍의 앞 귀를 깎은 크기
RSW, NVW = 9.3, 16                                    # 납작한 머리 속의 바깥 고리: 자리 반지름, 수
RSV, RVV, NVV = 6.0, 0.6, 11                         # 앞 받침 속의 가는 구멍 고리(둘레마다 벽 4겹이 생겨 속까지 단단함): 자리 반지름, 구멍 반지름, 수


def shaft_front():
    """앞 받침의 옆모습 [(반지름, 높이)]: 앞 턱의 둥글림에서 뒤로"""
    return [(RJF + RF1 - RF1 * math.sin(a), ZH0 - RF1 + RF1 * math.cos(a)) for a in np.linspace(0.0, math.pi / 2, 10)]


def shaft_step(r0):
    """앞 받침에서 반지름 r0 으로 가늘어지는 데의 둥글림(덮개 구멍 속) [(반지름, 높이)]"""
    return [(r0 + (RJF - r0) * (1 - math.cos(a)), ZC0 + HS2 * math.sin(a)) for a in np.linspace(0.0, math.pi / 2, 14)]


def ring_voids(z1):
    """앞면에서 뚫어 단차 앞에서 끝나는 가는 구멍들"""
    z0 = ZC0 + HS2 + 1.0
    return unary([_cyl(RVV, z0, z1 + 1.0, *pol(RSV, 360.0 / NVV * i + 15.0), n=12) + _cyl(0.02, z0 - 1.0, z0 + 0.01, *pol(RSV, 360.0 / NVV * i + 15.0), n=12, r1=RVV) for i in range(NVV)] + [_cyl(RVV, ZH1 + 1.2, z1 + 1.0, *pol(RSW, 360.0 / NVW * i + 11.25), n=12) + _cyl(0.02, ZH1 + 0.2, ZH1 + 1.21, *pol(RSW, 360.0 / NVW * i + 11.25), n=12, r1=RVV) for i in range(NVW)])


@lru_cache(None)
def pend_plan():
    return unary_union([circ(12.0), LineString([(0, 0), (0, -LH + RBOB)]).buffer(5.0, 32), circ(RBOB, (0.0, -LH + RBOB))]).buffer(3.0, 24).buffer(-3.0, 24)


@lru_cache(None)
def crank_plan():
    return unary_union([circ(12.0), circ(RCE, (RCR, 0.0)), LineString([(0, 0), (RCR, 0)]).buffer(6.5, 32)]).buffer(3.0, 24).buffer(-3.0, 24)


RBO, ZBO, RBN = 3.2, ZLK + 2.7, 2.2                              # 굴대 속의 구멍(둘레에 벽 4겹이 생겨 속까지 단단함), 그 뒤 끝


def bore(z1):
    """앞에서 뚫린 굵은 구멍과, 목을 지나는 가는 구멍"""
    return _cyl(RBN, 0.0, z1, n=32) + _cyl(RBO, ZBO + RBO - RBN, 99.0, n=48) + _cyl(RBN, ZBO, ZBO + RBO - RBN + 0.01, n=48, r1=RBO)


@lru_cache(None)
def pendulum():
    g = pend_plan()
    m = K.prism(g, ZH1, ZHP) + _cyl(RCL, ZH0, ZH1 + 0.05) + rev([(0.0, ZC0 + HS2 - 0.05), (RJF, ZC0 + HS2 - 0.05), *shaft_front()[::-1], (RJF + RF1, ZH0 + 0.05), (0.0, ZH0 + 0.05)])
    lay = [K.prism(SQH.buffer(r_ - SQ / 2, 8).intersection(circ(max(RJF - 0.2, r_), n=48)).simplify(0.01), z, z + 0.1) for r_, z in shaft_step(SQ / 2)[2::2]]      # 네모에서 둥근 앞 받침으로 둥글게 이어짐
    m += K.prism(SQH.intersection(circ(RJF - 0.2, n=64)), ZB + 0.2, ZC0 + 0.8) + unary([mf.Manifold.batch_hull([u, v]) for u, v in zip(lay, lay[1:])]) + rev([*shaft_tail(), (RJB, ZB + 0.25), (0.0, ZB + 0.25)])
    return m - bore(ZHP) - ring_voids(ZHP) - groove([((0.0, -LH + 3.0), (0.0, -13.0))], ZHP)


@lru_cache(None)
def crank():
    g = crank_plan()
    m = K.prism(g, ZH1, ZHC) + _cyl(RCL, ZH0, ZH1 + 0.05) + rev([(0.0, ZC0), *shaft_step(RSH), *shaft_front()[::-1], (RJF + RF1, ZH0 + 0.05), (0.0, ZH0 + 0.05)]) + _cyl(RSH, ZB + 0.2, ZC0 + 0.05) + rev([*shaft_tail(), (RJB, ZB + 0.25), (0.0, ZB + 0.25)])
    return m - bore(ZHC) - ring_voids(ZHC)


# ═════════════════ 덮개와 받침판 ═════════════════
SLOP = 2.0                                            # 멈춤과 꼬리가 홀쭉하고 굴대가 쏠리면 더 흔들릴 수 있는 각
TOPT = STOP + 2.2                                     # 틈과 오차까지 넣어 닻이 돌 수 있는 가장 큰 각


@lru_cache(None)
def anchor_all():
    return unary_union([arm_a(), arm_b()])


def stops():
    """꼬리의 위아래에서 닻을 멈추는 덮개의 살(제자리 좌표)"""
    t = LineString([(0, 0), (-RTAIL - ROOM, 0)]).buffer(5.0, 32)            # 꼬리의 끝 앞에는 틈을 둠
    ways = unary_union([put(t, a, F0) for a in np.linspace(-STOP, STOP, 41)])
    zone = box(F0[0] - RTAIL - 5.0 - ROOM, F0[1] - 17.0, F0[0] - 26.0, F0[1] + 17.0)
    return zone.difference(ways)


@lru_cache(None)
def cavity():
    free = unary_union([put(anchor_all(), a, F0) for a in np.linspace(-TOPT, TOPT, 41)]).buffer(ROOM, 16)
    free = unary_union([circ(R + EX + RP + FIL + ROOM, W0, 128), free]).buffer(4.0, 24).buffer(-4.0, 24)
    g = Polygon(big(free).exterior).difference(stops())
    return Polygon(big(g.buffer(-1.0, 16).buffer(1.0, 16)).exterior).simplify(0.01)


PEGS = ("E4", "E8", "F2", "F10", "H12", "I12", "Q14", "S13", "T11", "S9", "R8", "Q4", "P2")


@lru_cache(None)
def cover_plan():
    g = unary_union([cavity().buffer(WALL_, 24), *(circ(4.9, K.hole(h)) for h in PEGS), LineString([(F0[0] - 26.0, F0[1] + XLK), (F0[0] + 8.0, F0[1] + XLK)]).buffer(5.5)])      # 끝의 것은 누운 꼬치의 홈 둘레의 살
    return Polygon(big(g.buffer(5.0, 24).buffer(-5.0, 24)).exterior).simplify(0.01)


def slit(sc, n0, n1):
    """물림 자리 앞의 굽은 창: 닻 축을 가운데로 한 호라서 팔레트가 흔들려도 늘 이 창 속에 보임. sc: 창의 가운데 줄이 잠금면 쪽으로 내려온 거리"""
    q = LineString([(F0[0] + x, F0[1] + y) for x, y in (nip_xy(n, sc) for n in np.linspace(n0, n1, 40))]).buffer(SLW / 2, cap_style=2)
    return q


@lru_cache(None)
def windows():
    out = [slit(SC0 + SLP * i, a, b) for i, a, b in ((-3, -14, 18), (-2, -17, 18), (-1, -21, 18), (0, -22, 18), (1, -22, 16), (2, -22, 8))]
    for a0, a1 in ((112, 160), (172, 220), (232, 280)):                     # 핀이 도는 길 위의 굽은 창
        arc = LineString([pol(R, a, W0) for a in np.linspace(a0, a1, 40)]).buffer(SLW / 2, cap_style=2)
        out.append(arc)
    inside = cavity().buffer(-1.0)
    return [big(w.intersection(inside).buffer(-2.0, 16).buffer(2.0, 16)).simplify(0.01) for w in out]


def ticks():
    """진자의 각 눈금: 5도마다"""
    return [(pol(LH + 7.5, -90 + a, F0), pol(LH + (12.0 if a == 0 else 9.5), -90 + a, F0)) for a in (-10, -5, 0, 5, 10)]


@lru_cache(None)
def cover():
    wall = cover_plan().difference(cavity()).buffer(-0.95, 16).buffer(0.95, 16).intersection(cover_plan())
    m = K.prism(cover_plan(), ZC0, ZC1) + K.prism(wall, ZB + 0.05, ZC0 + 0.05) - K.prism(unary_union(windows()), ZC0 - 1.0, ZC1 + 1.0)
    m -= unary([_cyl(RJF + GJ, 0.0, 60.0, *c) for c in (W0, F0)] + [_cyl(K.FIT_D / 2, 0.0, 60.0, *K.hole(h), n=48) for h in PEGS])
    m -= unary([_cyl(RJF + GJ, ZC1 - HCH, ZC1 + 0.05, *c, r1=RJF + GJ + HCH + 0.05) for c in (W0, F0)])      # 굴대의 둥글림이 들어갈 자리
    return m - groove(ticks(), ZC1, 0.5)


XLK = RCORE + K.SKEWER_REF / 2 + 0.25                 # 누운 꼬치의 줄이 굴대 축에서 떨어진 거리


@lru_cache(None)
def lock_lines():
    """누운 꼬치 둘: 받침판 뒤의 홈에 옆에서 끼움 [(왼 끝 x, 오른 끝 x, y)]"""
    out = []
    for c, sy, x1, n in ((W0, -1, W0[0] + 8.0, 75), (F0, 1, F0[0] + 8.0, 55)):
        y = c[1] + sy * XLK
        out.append((x1 - n, x1, y, n))
    return out


@lru_cache(None)
def base():
    p = cover_plan()
    keep = [circ(RJB + 5.5, W0), circ(RJB + 5.5, F0), *(circ(4.9, K.hole(h)) for h in PEGS), *(box(a - 200, y - 5.2, b + 3.2, y + 5.2) for a, b, y, _ in lock_lines())]
    keep += [box(-120, y - 1.3, 120, y + 1.3) for y in (35.0, 52.0, 90.0, 112.0, 130.0)] + [box(x - 1.3, 0, x + 1.3, 200) for x in (-42.0, -20.0, 20.0, 42.0, 62.0)]
    cell = p.buffer(-2.6).difference(unary_union(keep)).buffer(-0.9, 16).buffer(0.9, 16)
    cell = unary_union([q for q in getattr(cell, "geoms", [cell]) if q.area > 25.0])
    m = K.prism(p, 0.0, ZB) - K.prism(cell, -1.0, ZB - 3.4)
    m -= unary([_cyl(RJB + GJ, -1.0, 20.0, *c) for c in (W0, F0)] + [_cyl(K.FIT_D / 2, -1.0, 20.0, *K.hole(h), n=48) for h in PEGS])
    w = K.FIT_D / 2                                                         # 꼭 끼는 폭(빗장 꼬치가 옆으로 저절로 안 빠지게)
    return m - unary([K.prism(box(a - 200, y - w, b + 0.6, y + w), -1.0, ZLK + w) for a, b, y, _ in lock_lines()])


# ═════════════════ 움직임 ═════════════════
def wheel_hits(phi, psi, eP=0.0, eA=0.0, dF=(0.0, 0.0), dW=(0.0, 0.0)):
    """바퀴 phi 도, 닻 psi 도에서 앞 핀과 앞 다리, 뒷 핀과 뒤 팔레트가 겹치는가 ("B", "A" 를 이은 글)"""
    out = ""
    for nm, side in (("B", 0), ("A", 1)):
        e_, a_ = (q[side] if isinstance(q, tuple) else q for q in (eP, eA))      # 앞과 뒤의 오차를 따로 줄 수 있음
        g = _posed(nm, round(psi, 4), a_)
        for j in range(side, NP, 2):
            u, v = W0[0] + dW[0] - dF[0], W0[1] + dW[1] - dF[1]
            p = LineString([(x + u, y + v) for x, y in (pol(R - EX, pin_deg(j) + phi), pol(R + EX, pin_deg(j) + phi))])
            if g.distance(p) < RP + e_ - 1e-5:
                out += nm
                break
    return out


@lru_cache(4000)
def _posed(nm, psi, eA):
    g = arm_b() if nm == "B" else pallet(-1)
    g = put(g.buffer(eA, 16) if eA else g, psi, F0)
    shapely.prepare(g)
    return g


def fall(phi, psi, **kw):
    """바퀴를 시계 방향으로 밀 때 처음 닿는 각과 닿은 팔레트"""
    p, n = phi, 0
    while n < 260:
        if wheel_hits(p - 0.1, psi, **kw):
            break
        p, n = p - 0.1, n + 1
    else:
        return p, "풀림"
    lo, hi = p - 0.1, p
    for _ in range(7):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if wheel_hits(m, psi, **kw) else (lo, m)
    return hi, wheel_hits(hi - 0.012, psi, **kw) or wheel_hits(hi - 0.05, psi, **kw)


def settle(phi, psi, **kw):
    """닻을 psi 로 옮긴 뒤 바퀴가 선 각: 닻이 핀을 밀면 바퀴가 뒤로 비켜남"""
    if wheel_hits(phi, psi, **kw):
        q = next((phi + d for d in np.arange(0.05, 9.0, 0.05) if not wheel_hits(phi + d, psi, **kw)), None)
        if q is None:
            return phi, "낌"
        phi = q
    return fall(phi, psi, **kw)


def swing_angles(step=0.25, amp=STOP):
    a = np.arange(0.0, amp + 1e-9, step)
    return np.concatenate([a, a[::-1], -a[1:], -a[::-1]])


@lru_cache(None)
def track(step=0.25, amp=STOP, eP=0.0, eA=0.0, dF=(0.0, 0.0), dW=(0.0, 0.0)):
    """진자를 한 번 오갈 때 [(진자 각, 바퀴 각, 닿은 팔레트)]"""
    kw = dict(eP=eP, eA=eA, dF=dF, dW=dW)
    phi = next((p for p in sorted(np.arange(-2.0, 5.0, 0.1), key=abs) if not wheel_hits(p, 0.0, **kw)), None)
    if phi is None:
        return [(0.0, 0.0, "낌")]
    phi, out = fall(phi, 0.0, **kw)[0], []
    for a in swing_angles(step, amp):
        phi, w = settle(phi, float(a), **kw)
        out.append((float(a), phi, w))
        if w in ("낌", "풀림"):
            break
    return out


def read_track(t):
    """(한 번 오갈 때 바퀴가 간 각, 두 번 떨어질 때의 진자 각, 떨어지며 간 각, 잠긴 동안 바퀴가 움직인 폭, 모두 A 나 B 에 받쳐졌나)"""
    drop, lock, seg = [], [], [t[0]]
    for a, b in zip(t, t[1:]):
        if a[1] - b[1] > 3.0:
            drop.append((b[0], a[1] - b[1]))
            seg = [b]
            continue
        seg.append(b)
        if len(seg) > 3 and all(abs(q[1] - seg[0][1]) < 0.6 for q in seg):
            lock.append(max(q[1] for q in seg) - min(q[1] for q in seg))
    return t[0][1] - t[-1][1], drop, all(q[2] in ("A", "B", "BA") for q in t)


# ═════════════════ 뽑는 자세와 조립한 모습 ═════════════════
MAKE = {"받침판": (lambda: base(), 180), "뒤 다리": (lambda: back_anchor(), 0), "앞 다리": (lambda: front_anchor(), 0), "바퀴 앞 장": (lambda: front_disc(), 0), "바퀴 뒤 장": (lambda: back_disc(), 180),
        "진자": (lambda: pendulum(), 180), "손잡이": (lambda: crank(), 180), "덮개": (lambda: cover(), 180)}


def make_of(nm):
    f, a = MAKE[nm]
    return lambda: _flat(f().as_original().simplify(0.004).rotate((float(a), 0.0, 0.0)))      # 0.004 mm 보다 잔 세모를 없애야 저장한 파일이 물샐틈없음


def _peg(h):
    return _cyl(K.SKEWER_D / 2, SK_BACK, SK_BACK + SK_PEG, *K.hole(h), n=32)


def lying(a, b, y):
    r_ = K.SKEWER_D / 2
    return mf.Manifold.cylinder(b - a, r_, r_, 32, True).rotate((0.0, 90.0, 0.0)).translate(((a + b) / 2, y, ZLK))


LOCK_NM = ("손잡이 빗장", "진자 빗장")


@lru_cache(None)
def statics():
    d = {"받침판": base(), "덮개": cover()}
    d.update({nm: lying(a, b, y) for nm, (a, b, y, _) in zip(LOCK_NM, lock_lines())})
    d.update({f"받침 꼬치 {h}": _peg(h) for h in PEGS})
    return d


@lru_cache(None)
def board_solid():
    q = box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(unary_union([circ(K.FIT_D / 2, h, 12) for h in K.all_holes()]))
    return K.prism(q, -K.BOARD_T, 0.0)


J3 = [pol(RJ3, AE / DEG + 60.0 + 120.0 * i) for i in range(3)]


@lru_cache(None)
def wheel_pins():
    return unary([_cyl(K.SKEWER_D / 2, ZD1 - SK_W, ZD1, *c, n=32) for c in J3])


@lru_cache(None)
def anchor_pins():
    return unary([_cyl(K.SKEWER_D / 2, ZB1 - SK_A, ZB1, *c, n=32) for c in AJ])


def movers_at(psi, phi, turn=0.0):
    return {"뒤 다리": place(back_anchor(), psi, F0), "앞 다리": place(front_anchor(), psi, F0), "다리 꼬치": place(anchor_pins(), psi, F0), "진자": place(pendulum(), psi, F0),
            "바퀴 앞 장": place(front_disc(), phi, W0), "바퀴 뒤 장": place(back_disc(), phi, W0), "바퀴 꼬치": place(wheel_pins(), phi, W0), "손잡이": place(crank(), turn, W0)}


@lru_cache(None)
def cycle(n=48):
    """한 번 오가는 동안의 자세 [(진자 각, 바퀴 각, 손잡이 각)]"""
    t = track(0.25)
    q = [t[int(round(i * (len(t) - 1) / n))] for i in range(n)]
    return [(a, b + 0.02, -360.0 * i / n) for i, (a, b, _) in enumerate(q)]


# ═════════════════ 손가락 끼임 ═════════════════
def nip_bodies(e=0.0):
    fat = lambda g: g.buffer(e, 16) if e else g                             # noqa: E731
    return {"뒤판": ("fix", box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), 0.0), "바닥판": ("fix", box(-115.0, -10.0, 115.0, K.BASE_TOP), 60.0), "덮개": ("fix", fat(cover_plan()), ZC1),
            "손잡이": ("C", fat(crank_plan()), ZHC), "진자": ("P", fat(pend_plan()), ZHP)}


def nip():
    crk = lambda t, e, s=0.0: {"C": (t, W0), "P": (s, F0)}                   # noqa: E731
    pen = lambda t, e, s=0.0: {"P": (t, F0), "C": (s, W0)}                   # noqa: E731
    j = GJ + 0.1
    plays = {g: [(0.0, j, 0.0), (0.0, -j, 0.0), (0.0, 0.0, j), (0.0, 0.0, -j)] for g in "CP"}
    return X.Pinch(nip_bodies, [
        X.Path("손잡이를 돌림", crk, 0.0, 360.0, "loop", hand=[("C", (RCR + RCE, 0.0))], same="굴대 둘레로 그냥 돎", hold=(-STOP - SLOP, STOP + SLOP, 5, "진자")),
        X.Path("진자를 흔듦", pen, -STOP - SLOP, STOP + SLOP, "swing", hand=[("P", (0.0, -LH))], same="굴대 둘레로 그냥 돎", hold=(0.0, 330.0, 12, "손잡이"))], plays=plays)


def ball_in():
    """지름 7.5 공(눌린 가는 손끝)을 창마다 앞에서 밀어 넣을 때 움직이는 것까지 남는 거리 mm 의 가장 작은 값. 둘레로 0.3 mm 홀쭉하게 뽑힌 창도 봄"""
    r_, out = 3.75, []
    for e in (0.0, 0.3):
        st = K.prism(cover_plan().difference(unary_union([w.buffer(e) for w in windows()])), ZC0, ZC1)
        best = (99.0, "")
        for w in windows():
            pts = [w.centroid, w.representative_point()] + [p for p in (Point(x, y) for x in np.arange(w.bounds[0], w.bounds[2], 2.0) for y in np.arange(w.bounds[1], w.bounds[3], 2.0)) if w.buffer(-SLW / 2 + 1.2).contains(p)]
            for p in pts:
                hi = ZC1 + r_ + 1.0
                b = mf.Manifold.sphere(r_, 48).translate((p.x, p.y, 0.0))
                while hi > 0 and X.hit(b.translate((0.0, 0.0, hi - 0.1)), st) <= 0.01:
                    hi -= 0.1
                if hi - r_ - ZB1 < best[0]:
                    best = (hi - r_ - ZB1, f"{p.x:.0f}, {p.y:.0f}")
        out.append(best)
    return out


# ═════════════════ 바퀴를 떠미는 힘 ═════════════════
RHO, GRAV = 1.24e-6, 9.81


@lru_cache(None)
def mass(nm):
    """(무게 kg, 무게중심 x, y) 속을 꽉 채운 것으로"""
    m = {"바퀴": lambda: front_disc() + back_disc(), "닻": lambda: back_anchor() + front_anchor() + pendulum(), "손잡이": crank, "진자": pendulum}[nm]()
    t = K.to_mesh(m)
    return t.volume * RHO, float(t.center_mass[0]), float(t.center_mass[1])


@lru_cache(None)
def inertia():
    """바퀴의 관성 kg mm2"""
    t = K.to_mesh(front_disc() + back_disc())
    return float(t.moment_inertia[2, 2]) * RHO


FILLS = (0.55, 1.0)                                   # 속 15퍼센트로 뽑은 무게는 꽉 찬 것의 이 사이


def push_of(mu, fill=1.0, e=0.0):
    """굴대가 바퀴를 떠미는 돌림힘 N mm: 바퀴가 제 무게로 굴대에 얹혀 비벼짐(구멍과 굴대가 닿는 데가 마찰각만큼 옆으로 옮겨 감)"""
    return mass("바퀴")[0] * fill * GRAV * math.sin(math.atan(mu)) * (RSH + GJ + e)


LEAN = 3.0                                            # 책상이나 뒤판이 앞이나 뒤로 기운 각


def push_table():
    """{마찰: (떠미는 힘 / 막는 힘)}: 막는 힘은 3도 기울어 바퀴의 통 끝이 덮개나 받침판에 비비는 것과 무게가 0.3 mm 치우친 것"""
    w = 1.0
    return {m: math.sin(math.atan(m)) * (RSH + GJ) * w / (m * math.sin(LEAN * DEG) * RH + math.hypot(*mass("바퀴")[1:]) + 0.3) for m in X.MUS}


def drop_time():
    """핀이 놓인 뒤 다음 핀이 얹힐 때까지의 시간 초 {마찰: 값}: 가장 큰 떨어짐(beats 의 모든 오차 가운데)"""
    d = max(9.2, *(b for v in beats().values() for b in v[2])) * DEG          # 오차를 앞뒤 따로 섞은 64가지를 거칠게 훑은 가장 큰 값 9.2 보다 작게는 안 잡음
    return {m: math.sqrt(2 * d * inertia() * 1e-6 / (push_of(m) * 1e-3 * 0.8)) for m in X.MUS}, d / DEG


LANDK = (300.0, 700.0, 1500.0, 3000.0)                # 닿는 굳기의 눈금


def land(n=1, at=None):
    """핀이 팔레트에 떨어질 때 치는 힘 N: 시간 흉내. 테(핀과 함께)와 통을 살의 굳기로 잇고, 핀과 팔레트가 닿는 굳기를 바꿔 가며, 마찰 0.77 로 굴대가 내내 떠밀고, 구멍은 0.3 크고, 바퀴 속은 꽉 찬 것으로. n: 걸음을 나누는 수
    돌려줌 {닿는 굳기 N/mm: 치는 힘}"""
    T, d = push_of(0.77, 1.0, 0.3), drop_time()[1] * DEG
    I = inertia()                                                           # kg mm2
    Ir, Ih = 0.8 * I, 0.2 * I
    ks = 3 * 12 * 3500.0 * (SPK ** 3 * (ZD1 - ZD0) / 12) / (RG0 - RH) ** 3 * RG0 ** 2      # 살 셋의 비틀림 굳기 N mm/rad
    out = {}
    for k in at or (*LANDK, max(arm_k().values())):
        dt = 0.02 * math.sqrt(Ir * 1e-3 / (k * R * R + ks)) / n             # 초(kg mm2 = 1e-3 N mm s2)
        w = math.sqrt(2 * T * d / (I * 1e-3))
        a, b, wa, wb, best, t = 0.0, 0.0, w, w, 0.0, 0.0
        while t < 0.02:
            F = max(k * a * R, 0.0)
            best = max(best, F)
            wa += dt * (ks * (b - a) - F * R) / (Ir * 1e-3)
            wb += dt * (T - ks * (b - a)) / (Ih * 1e-3)
            a, b, t = a + dt * wa, b + dt * wb, t + dt
            if a < 0 and wa < 0:
                break
        out[k] = best
    return out


# ═════════════════ 힘이 지나가는 길 ═════════════════
F_PIN = X.HOLD * LH / (L - RP)                        # 진자 끝을 50 뉴턴으로 밀 때 팔레트 끝이 핀 옆구리를 미는 힘(지레 비)


def pin_w():
    """핀 단면(5.6 x 9.6)의 굽힘 단면계수: (바퀴의 반지름 쪽으로 밀 때, 도는 쪽으로 밀 때)"""
    A, r_ = math.pi * RP ** 2, RP
    i0 = math.pi * r_ ** 4 / 4
    a = (i0 + A * EX * EX + 2 * EX * A * 4 * r_ / (3 * math.pi) + 2 * r_ * (2 * EX) ** 3 / 12) / (r_ + EX)
    b = (i0 + 2 * EX * (2 * r_) ** 3 / 12) / r_
    return a, b


@lru_cache(None)
def pin_fe():
    """둥근 핀(지름 5.6, 실제보다 가늘다)을 끝에서 1 뉴턴으로 밀 때의 유한 요소: 속 구멍과 뿌리의 둥글림까지"""
    prof = [(RP + FILT - FILT * math.sin(a), FIL - FIL * math.cos(a)) for a in np.linspace(0, math.pi / 2, 13)] + [(RP, LP)]      # 도는 쪽의 좁은 둥글림(실제 모양)
    hb = ZD1 - ZDM
    return X.post_fe(prof, [(-hb, RVOID), (LP - 1.8, RVOID), (LP - 1.2, 0.02), (LP, 0.02)], 0.0, -hb, lambda z: np.maximum(LP - z, 0), {"핀": (0.02, LP - 1.3)}, h=0.15, zone=[(0.0, 20.0, -hb, 0.0)])["핀"]      # 핀을 받친 살은 폭 5 mm 라 양쪽 벽 4겹과 가는 구멍으로 속까지 참


def fe_scaled(r, F, w, lim=X.LIM_X):
    """단위 힘의 유한 요소 값을 힘 F 와 길쭉한 단면의 단면계수 w 로"""
    k = F * (math.pi * RP ** 3 / 4) / w
    t = f"{r['s'] * k:.2f}(고른 재료 {'·'.join(f'{x * k:.2f}' for x in r['solid'])}, 속을 무르게 {'·'.join(f'{x * k:.2f}' for x in r['soft'])}" + ("" if r["conv"] else ", 값이 안 멈춤") + ")"
    return dict(s=r["s"] * k, conv=r["conv"], ok=r["conv"] and r["s"] * k <= lim, lim=lim, text=t)


def arm_fe(nm):
    """다리: 팔레트 끝을 F_PIN 으로 밀고 네모 굴대가 붙듦"""
    g = (arm_b() if nm == "B" else arm_a()).difference(unary_union([circ(K.FIT_D / 2, c, 24) for c in AJ])).difference(SQH.buffer(GSQ, join_style=2).buffer(-0.8).buffer(0.8, 8))
    sg = 1 if nm == "B" else -1
    p, u = nip_xy(-sg * (LAM + WS - 0.6), RP + TP / 2), (-math.sin(AF), math.cos(AF))
    return X.plane_fe(g, [("edge", p, (sg * F_PIN * u[0], sg * F_PIN * u[1]), 1.6)], [(circ(10.0), True, True)], ZB1 - ZB0 if nm == "B" else ZA1 - ZA0)


def one_finger(j):
    """바퀴 앞 장에서 힘을 받는 핀의 살 하나만 남긴 윤곽(다른 살은 힘을 안 받음)"""
    c = [pol(RJ3, pin_deg(0) + 60.0 + 120.0 * i) for i in range(3)]
    sp = [LineString([(0, 0), pol(RG0 + 1.5, pin_deg(0) + 60.0 + 120.0 * i)]).buffer(SPK / 2) for i in range(3)]
    g = unary_union([circ(RG1, n=64).difference(circ(RG0, n=64)), *sp, circ(RH, n=32), *(circ(RCOL, q, 24) for q in c), finger(j)])
    return big(g.buffer(RFW, 12).buffer(-RFW, 12))


def disc_fe(j):
    """바퀴 앞 장: 핀 끝을 바퀴의 반지름 쪽으로 F_PIN 으로 밀 때 살과 테가 앞뒤로 휘는 응력(판 유한 요소. 핀의 돌림힘을 뿌리의 두 점에서 미는 짝힘으로). 뒤 장에 기대는 것은 안 셈. 핀 뿌리 둘레는 핀의 셈에서 봄"""
    q = one_finger(j)
    M, a = F_PIN * (LP + (ZD1 - ZDM) / 2), 2.2
    ld = [(pol(R + a, pin_deg(j)), M / (2 * a), 3.6), (pol(R - a, pin_deg(j)), -M / (2 * a), 3.6)]
    return XP.plate_fe(Polygon(q.exterior), [Polygon(r_) for r_ in q.interiors], ZD1 - ZDM, [("고정", circ(RH - 0.5, n=32))], ld, ban=[circ(RP + FIL + EX, pol(R, pin_deg(j)))])


def ring_fe(j=4):
    """바퀴 앞 장: 같은 힘이 바퀴 면 안에서 테와 살을 미는 응력"""
    u = pol(1.0, pin_deg(j))
    return X.plane_fe(one_finger(j), [("edge", pol(R + EX + RP + FIL, pin_deg(j)), (-F_PIN * u[0], -F_PIN * u[1]), 2.0)], [(circ(RH - 0.5), True, True)], ZD1 - ZDM, ban=[circ(RP + FIL + EX, pol(R, pin_deg(j)))])


def cover_parts():
    """판 셈에 줄 것: 윤곽, 창과 굴대 구멍, 두께, 받침(벽은 밀 때만 받치고 받침 꼬치는 앞뒤로 붙듦)"""
    wall = cover_plan().difference(cavity()).buffer(-0.95, 16).buffer(0.95, 16).intersection(cover_plan().buffer(-0.02))
    seat = wall.buffer(-0.3).buffer(0.25)
    seat = unary_union([p for p in getattr(seat, "geoms", [seat]) if p.area > 4.0])
    return cover_plan(), [*windows(), circ(RJF + GJ + HCH / 2, W0, 32), circ(RJF + GJ + HCH / 2, F0, 32)], ZC1 - ZC0, [("얹힘", seat), *(("받침", Point(*K.hole(h)), 1.5) for h in PEGS)]


def cover_fe():
    return XP.worst_poke(*cover_parts())


def arm_k():
    """핀이 도는 쪽으로 밀 때 다리와 핀의 굳기 N/mm(보 식, 고른 재료 3500 N/mm2): 뒤 다리는 팔레트가 다리 판보다 앞에 있어 앞뒤로 휘고, 앞 다리는 옆으로 치우쳐 휨"""
    E_, w, l_ = 3500.0, 15.0, L - 11.0
    pin = 3 * E_ * (pin_w()[1] * RP) / LP ** 3
    e = (ZPA + ZD0 - LP) / 2 - (ZA0 + ZA1) / 2
    a = E_ * 17.0 * (ZA1 - ZA0) ** 3 / 12 / (e * e * l_)
    b = E_ * (ZB1 - ZB0) * w ** 3 / 12 / (27.5 ** 2 * l_ / 3)
    side = 2500.0                                                          # 뒤 다리가 제 길이로 눌리는 굳기(평면 유한 요소)
    return {"뒤": 1 / (1 / a + 1 / pin + 1 / side), "뒤(다리 끝이 받침판에 기댈 때)": 1 / (0.25 / a + 1 / pin + 1 / side), "앞": 1 / (1 / b + 1 / pin)}


# ═════════════════ 손 힘, 잠김, 응력 ═════════════════
def journal():
    return X.Journal((ZLK + 2.75, ZB), (ZC0 + HS2, ZC1 - HCH), (RJB + GJ, RJF + GJ), front=XLK, back=RCL)


def hands():
    return {"손잡이": X.pushes((RCR, 0.0, ZHC - 5.0), (RCR, 0.0, ZHC), (0.0, 1.0, 0.0)), "진자": X.pushes((0.0, -LH + RBOB, ZHP - 4.5), (0.0, -LH + RBOB, ZHP), (1.0, 0.0, 0.0))}


def lock_table():
    return {k: X.turn_lock(journal(), h) for k, h in hands().items()}


def need_table():
    """맨 끝에 1 뉴턴 짐, 무게, 바퀴와 핀의 비빔을 이기고 천천히 돌리는 손 힘"""
    J, h, out = journal(), hands(), {"손잡이": {}, "진자": {}}
    w, a, c = mass("바퀴")[0] * GRAV, mass("닻"), mass("손잡이")[0] * GRAV
    for m in X.MUS:
        out["손잡이"][m] = X.turn_need(J, m, h["손잡이"], loads=[((0.0, -1.0, 0.0), (RCR + RCE, 0.0, ZHC)), ((0.0, -w, 0.0), (0.0, 0.0, (ZA0 + ZB1) / 2)), ((0.0, -c, 0.0), (0.0, 0.0, ZHC))], torque=push_of(m, e=0.3))
        t = a[0] * GRAV * math.hypot(a[1], a[2]) + push_of(m, e=0.3) / R * m * (L + RP)
        out["진자"][m] = X.turn_need(J, m, h["진자"], loads=[((-1.0, 0.0, 0.0), (0.0, -LH, ZHP)), ((0.0, -a[0] * GRAV, 0.0), (0.0, 0.0, ZB1))], torque=t)
    return out


def stress_rows():
    d, H, out = K.SKEWER_D, X.HOLD, []
    lev = lambda z: (z - (ZLK + 2.75)) / (ZC1 - ZLK - 2.75)                 # noqa: E731  덮개 구멍의 앞 끝에서 뒤 받침까지 고르게 줄어듦
    tip = {"진자": (LH, ZHP), "손잡이": (RCR + RCE, ZHC)}
    for nm, (r_, z) in tip.items():
        M = max(H * (z - ZC1) * 1.0, H * r_, H * (r_ * math.sin(75 * DEG) + (z - ZC1) * math.cos(75 * DEG)), H * math.hypot(r_, z - ZC1))      # 한 손 50 뉴턴이 끝을 어느 쪽으로 밀거나 당기든
        out.append((f"{nm}의 굴대, 덮개 구멍의 앞 끝", X.post_stress(M, RJF, RBO, H, kt=1.5), X.LIM_X))
        if nm == "진자":
            sq = SQH.intersection(circ(RJF - 0.2)).difference(circ(RBO))
            out.append(("진자의 네모 굴대(굽힘)", 1.5 * M * lev(ZC0) / X.zmod_worst(sq), X.LIM_X))
            out.append(("진자의 네모 굴대(비틀림)", 1.5 * H * LH / (0.208 * SQ ** 3 * 0.8), X.LIM_X))
        else:
            out.append(("손잡이의 굴대, 바퀴 자리의 앞 끝", X.post_stress(M * lev(ZC0), RSH, RBO, H, kt=1.5), X.LIM_X))
        rb = M / (ZC1 - ZLK - 2.75)                                         # 뒤 받침이 받는 힘
        out.append((f"{nm}의 굴대 뒤 끝(뒤 받침이 미는 힘 {rb:.0f} 뉴턴)", X.post_stress(rb * (ZB - ZLK - 2.75), RJB, RBN, H, kt=1.5), X.LIM_X))
    rc = XLK - K.SKEWER_D / 2 * math.sin(math.pi / 4)                       # 빗장 꼬치가 턱의 비탈에 닿는 자리
    out.append(("굴대 끝의 턱(한쪽만 빗장 꼬치에 걸림)", 1.5 * H * (rc - RCORE) / ((2 * math.sqrt(RLIP ** 2 - rc ** 2) + 2.0) * (ZLIP + RLIP - RCORE - 0.5) ** 2 / 6), X.LIM_P))
    out.append(("빗장 꼬치", X.skewer(H, 2 * (RJB + GJ), d), X.LIM_SK))
    hub = H * LH / math.hypot(AJ[0][0] - AJ[1][0], AJ[0][1] - AJ[1][1])
    out.append((f"두 다리를 잇는 꼬치(하나에 {hub:.0f} 뉴턴)", X.skewer(hub, 2.0, d, "외팔"), X.LIM_SK))
    for nm, z in (("진자", ZHP), ("손잡이", ZHC)):
        w = {"진자": 10.0, "손잡이": 13.0}[nm]
        out.append((f"{nm}의 납작한 팔(끝을 앞뒤로)", H * (tip[nm][0] - RJF) / X.slab(w, z - ZH1), X.LIM_P))
    st = H * LH / (RTAIL - 8.0)
    out.append((f"닻의 꼬리(멈춤에 {st:.0f} 뉴턴)", 1.5 * st * (RTAIL - 14.0) / X.slab(ZB0 - ZA0, 10.0, X.SKIN, X.WALL), X.LIM_X))
    out.append((f"뒤 팔레트의 선 살(끝에서 {F_PIN:.0f} 뉴턴)", 1.5 * F_PIN * LP * 1.2 / (TP * 14.0 ** 2 / 6), X.LIM_X))
    out.append(("뒤 팔레트의 선 살을 도는 쪽으로(바퀴를 떠미는 힘과 구멍의 비빔)", 1.5 * drag_side() * LP * 1.2 / (6.0 * TP ** 2 / 6), X.LIM_X))
    return out


def neck_fe():
    """굴대의 목: 손잡이나 진자를 50 뉴턴으로 앞으로 당길 때. 빗장 꼬치가 굴대의 한쪽 턱만, 그것도 비스듬한 비탈로 막으므로 목이 휨(옆으로 미는 몫은 가장 미끄러운 마찰 0.2 로). 턱에서 둥글림 끝까지의 유한 요소"""
    zt, rc = ZLK + 2.75, XLK - K.SKEWER_D / 2 * math.sin(math.pi / 4)
    zc = ZLIP + RLIP - rc                                                   # 닿는 높이(제 높이)
    side = math.tan(math.pi / 4 - math.atan(min(X.MUS)))
    up = 3.0                                                                # 뒤 받침에 드는 굵은 데를 셈의 밑동으로 함께 넣음(그 앞은 붙듦)
    pts = [(r_, zt - z) for r_, z in shaft_tail() if ZLIP + RLIP - RCORE - 1e-6 <= z <= zt - 0.02][::-1]
    prof = [(RJB, -0.02), (RJB, up), *((r_, up + t) for r_, t in pts), (RCORE, up + zt + 4.0)]      # 목을 더 길게 이어, 힘을 거는 끝이 보는 자리에서 멀게 함
    q = X.post_fe(prof, [(-2.6, RBO), (up + zt - ZBO - RBO + RBN, RBO), (up + zt - ZBO, RBN), (up + zt + 4.0, RBN)], 0.0, -2.6, lambda z: X.HOLD * (rc + side * np.maximum((zt - z + up) - zc, 0.0)), {"목": (up - 0.3, up + zt - ZLIP - RLIP + RCORE)}, pull=X.HOLD, h=0.3)
    return q["목"]


def shaft_fe():
    """진자와 손잡이의 굴대: 끝을 50 뉴턴으로 어느 쪽으로든 밀거나 당길 때 앞 턱의 구석과 가늘어지는 구석(유한 요소). 진자의 네모는 네모에 드는 둥근 굴대로 세고 단면계수의 비로 옮김"""
    H, zz, out = X.HOLD, ZLK + 2.75, {}
    z0 = lambda z: ZH0 - z                                                  # noqa: E731  앞 턱의 뒷면에서 뒤로 잰 높이
    for nm, r0, l_, zt in (("손잡이", RSH, RCR + RCE, ZHC), ("진자", SQ / 2, LH, ZHP)):
        prof = [*((r_, z0(z)) for r_, z in shaft_front()), *((r_, z0(z)) for r_, z in shaft_step(r0)[::-1]), (r0, z0(24.0))]
        M = H * math.hypot(l_, zt - ZC1)
        mom = lambda t: M * np.minimum((ZH0 - t - zz) / (ZC1 - zz), 1.0)   # noqa: E731, B023
        k = 1.0 if nm == "손잡이" else X.zmod_worst(circ(r0).difference(circ(RBO))) / X.zmod_worst(SQH.intersection(circ(RJF - 0.2)).difference(circ(RBO)))
        r = X.post_fe(prof, [(-(zt - ZH0), RBO), (z0(24.0), RBO)], 0.0, -(zt - ZH0), mom, {"앞 턱의 구석": (0.02, 3.5), "가늘어지는 구석": (z0(ZC0 + HS2), z0(ZC0) + 3.0)}, pull=H, r_out=RCL, h=0.25,
                      zone=[(RSV - RVV - 1.8, RSV + RVV + 1.8, -(zt - ZH0), z0(ZC0 + HS2 + 1.0)), (RSW - RVV - 1.8, RCL, -(zt - ZH0), z0(ZH1 + 1.2))])
        for q, v in r.items():
            c = k if q == "가늘어지는 구석" else 1.0
            out[f"{nm}의 {q}"] = dict(v, s=v["s"] * c, ok=v["conv"] and v["s"] * c <= X.LIM_X, text=f"{v['s'] * c:.2f}(고른 재료 {'·'.join(f'{x * c:.2f}' for x in v['solid'])}, 속을 무르게 {'·'.join(f'{x * c:.2f}' for x in v['soft'])}" + ("" if v["conv"] else ", 값이 안 멈춤") + ")")
    return out


def drag_side():
    """진자를 50 뉴턴으로 밀어 팔레트가 핀을 바퀴 가운데 쪽으로 눌러도, 바퀴는 굴대에 헐겁게 얹혀 있어 도는 쪽으로는 구멍의 비빔만큼만 버팀 N(마찰 0.77)"""
    return (F_PIN * math.sin(math.atan(0.77)) * (RSH + GJ + 0.3) + push_of(0.77, e=0.3)) / R


def land_rows():
    """핀이 떨어져 치는 힘에서 핀 뿌리의 응력(도는 쪽 굽힘, 1.5배): {닿는 굳기: (힘, 응력)}"""
    return {k: (F, fe_scaled(pin_fe(), 1.5 * F, pin_w()[1])["s"]) for k, F in land().items()}


def slam():
    """참고: 바퀴를 떠밀지 않아 핀이 팔레트 옆에 멈춰 있을 때 진자를 50 뉴턴으로 휘둘러 팔레트 끝이 핀을 옆에서 칠 때의 힘 N. 진자가 멈춤에서 핀까지 가는 동안 손이 한 일이 다리의 휨으로 감"""
    b = 3500.0 * (ZB1 - ZB0) * 15.0 ** 3 / 12 * 3 / (L - 12.0) ** 3
    go = (STOP + SLOP - 6.0) * DEG
    return math.sqrt(2 * X.HOLD * LH * go * b)


def pegs_pull():
    return X.anchor_pull(cover_plan(), [K.hole(h) for h in PEGS], {
        "손잡이": [(W0[0] + (RCR + RCE) * math.cos(a), W0[1] + (RCR + RCE) * math.sin(a), ZHC) for a in np.arange(0, 6.28, 0.5)],
        "진자": [(F0[0] + LH * math.sin(a), F0[1] - LH * math.cos(a), ZHP) for a in (-0.17, 0.0, 0.17)],
        "덮개": [(x, y, ZC1) for x, y in shapely.get_coordinates(cover_plan().convex_hull)[::6]]})


# ═════════════════ 틈, 빠짐, 조립 ═════════════════
def over(k):
    st = {**statics(), "뒤판": board_solid()}
    c = cycle(48)[k::2]
    lim = STOP - 0.15
    q = [(max(min(a, lim), -lim), b, t) for a, b, t in c]
    w = X.overlap(st, lambda p: movers_at(*p), q)
    an, wh = ("뒤 다리", "앞 다리", "다리 꼬치"), ("바퀴 앞 장", "바퀴 뒤 장", "바퀴 꼬치")
    dz = lambda p, z, u: {n: m.translate((0.0, 0.0, z if n in an else u if n in wh else 0.0)) for n, m in movers_at(*p).items()}      # noqa: E731
    g = GZ - 0.02
    return w, max(X.overlap(st, lambda p: dz(p, z, u), q[::4])[0] for z, u in ((g, -g), (-g, g)))      # noqa: B023


def sweep_free():
    """바퀴를 온 바퀴 돌리고 닻을 온 각에서: 덮개 벽과의 남는 틈(둘레로 0.3 씩 통통하고 굴대 틈만큼 쏠릴 때)"""
    p, W = GJ * 2 + 0.1, circ(R + EX + RP + FIL, W0, 128)
    cav = cavity().exterior
    arms = min(cav.distance(put(g, a, F0)) for g in (arm_b(), arm_a().difference(tail().buffer(1.0))) for a in np.linspace(-STOP - SLOP, STOP + SLOP, 27))
    end = min(cav.distance(put(circ(5.0, (-RTAIL, 0.0)).intersection(box(-99, -2.5, -RTAIL, 2.5)), a, F0)) for a in np.linspace(-STOP, STOP, 9))
    under = min(_under(psi) for psi in np.arange(-STOP, STOP + 0.1, 0.5))
    return {"바퀴와 덮개 벽": cav.distance(W) - 0.6 - p, "다리와 덮개 벽": arms - 0.6 - p, "꼬리의 끝과 덮개 벽": end - 0.6 - p, "바퀴 구멍과 굴대": GJ - 0.1, "굴대와 받침": GJ - 0.1, "네모 구멍과 네모 굴대": GSQ - 0.1,
            "들어오는 팔레트의 밑과 이미 떨어진 핀": under - 0.6 - 2 * GJ, "핀 끝과 뒤 다리(앞뒤로 다 쏠릴 때)": ZD0 - LP - ZA1 - 2 * GZ, "팔레트와 바퀴 면(앞뒤로 다 쏠릴 때)": GP - 2 * GZ, "앞 핀 끝과 덮개": ZC0 - ZD1 - LP - GZ}


@lru_cache(None)
def _settled():
    return {round(a, 2): b for a, b, _ in track(0.5)}


def _under(psi):
    """그 자세에서 핀을 받치지 않는 쪽 팔레트와 핀들 사이의 가장 작은 거리"""
    best = 9.0
    for a, b, w in track(0.5):
        if abs(a - psi) > 0.01:
            continue
        nm = "A" if w == "B" else "B"
        g = _posed(nm, round(a, 4), 0.0)
        for j in range(0 if nm == "B" else 1, NP, 2):
            best = min(best, g.distance(affinity.translate(pin_plan(j, 0.0, b), *W0)))
    return best


def run_free():
    """진자를 어느 각에 두고 바퀴를 온 바퀴 돌려도 막는 핀이 있는가: {경우: (걸림 없이 갈 수 있는 가장 큰 각, 그때의 진자 각)}. 24도에 이르면 바퀴가 달아남"""
    out = {}
    for nm, kw in {"그린 대로": {}, "둘 다 0.3 홀쭉": dict(eP=-0.3, eA=-0.3), "홀쭉하고 닻이 바퀴에서 멀어짐": dict(eP=-0.3, eA=-0.3, dF=(0.5, 0.3)), "홀쭉하고 닻이 가까워짐": dict(eP=-0.3, eA=-0.3, dF=(-0.5, -0.3))}.items():
        best = (0.0, 0.0)
        for psi in np.arange(-STOP - SLOP, STOP + SLOP + 0.1, 0.7):
            run = m = 0
            for q in [bool(wheel_hits(p, round(float(psi), 3), **kw)) for p in np.arange(0, 24, 0.4)] * 2:
                run = 0 if q else run + 1
                m = max(m, run)
            best = max(best, (m * 0.4, float(psi)))
        out[nm] = best
    return out


ERRS = {"그린 대로": {}, "둘 다 0.3 통통": dict(eP=0.3, eA=0.3), "둘 다 0.3 홀쭉": dict(eP=-0.3, eA=-0.3), "핀만 통통": dict(eP=0.3), "팔레트만 통통": dict(eA=0.3), "핀만 홀쭉": dict(eP=-0.3), "팔레트만 홀쭉": dict(eA=-0.3),
        **{f"통통하고 닻 축이 {n} 쏠림": dict(eP=0.3, eA=0.3, dF=v) for n, v in {"오른쪽 위로": (0.4, 0.3), "왼쪽 아래로": (-0.4, -0.3), "왼쪽 위로": (-0.3, 0.4), "오른쪽 아래로": (0.3, -0.4)}.items()},
        **{f"홀쭉하고 닻 축이 {n} 쏠림": dict(eP=-0.3, eA=-0.3, dF=v) for n, v in {"오른쪽 위로": (0.4, 0.3), "왼쪽 아래로": (-0.4, -0.3)}.items()},
        **{f"앞은 통통, 뒤는 홀쭉하고 닻 축이 {n} 쏠림": dict(eP=(0.3, -0.3), eA=(0.3, -0.3), dF=v) for n, v in {"오른쪽 아래로": (0.3, -0.4), "왼쪽 아래로": (-0.4, -0.3)}.items()}, "앞은 홀쭉, 뒤는 통통": dict(eP=(-0.3, 0.3), eA=(-0.3, 0.3))}


def stop_range():
    """닻이 멈춤에 닿는 각(두 쪽 가운데 가장 작은 것, 가장 큰 것): 꼬리와 멈춤이 둘 다 0.3 mm 통통하고 굴대가 틈만큼 쏠려 일찍 닿을 때와, 홀쭉하고 반대로 쏠려 늦게 닿을 때. 굴대는 받침 틈과 네모 구멍 틈을 더한 만큼 여덟 쪽으로"""
    j, W = GJ + GSQ, Polygon(cavity().exterior)
    lo, hi = 99.0, 0.0
    for e in (0.3, -0.3):
        free, t = W.buffer(-e), tail().buffer(e)
        for k in range(8):
            c = pol(j, 45.0 * k, F0)
            for sg in (1, -1):
                a = next(a for a in np.arange(4.0, 20.0, 0.1) if put(t, sg * a, c).difference(free).area > 1e-3)
                lo, hi = min(lo, a), max(hi, a)
    return float(lo), float(hi)


def beats():
    """{경우: (한 번 오갈 때 간 각, 떨어지는 두 진자 각, 떨어지며 간 각, 늘 받쳐짐)} 진자가 멈춤까지(오차로 더 큰 것까지) 갈 때"""
    out = {}
    for nm, kw in ERRS.items():
        t = track(0.25, STOP + SLOP if nm != "그린 대로" else STOP, **kw)
        g, d, ok = read_track(t)
        out[nm] = (float(g), [float(a) for a, _ in d], [float(b) for _, b in d], ok)
    return out


def still():
    """핀이 잠금면에 얹힌 동안 바퀴가 움직인 폭: (그린 대로일 때, 굴대가 받침 틈 속에서 쏠리는 몫까지, 얹혀 있는 진자의 각 폭, 비탈에서 간 각)"""
    t = track(0.25)
    i = next(k for k in range(1, len(t)) if t[k - 1][1] - t[k][1] > 3.0)
    seg = [q for q in t[i:]]
    n = next(k for k in range(1, len(seg)) if abs(seg[k][1] - seg[0][1]) > 0.1)
    lock = [q[1] for q in seg[:n]]
    top = [fall(track(0.25)[i][1] + 2.0, 5.0, dF=d)[0] for d in ((GJ, 0.0), (-GJ, 0.0))]      # 손이 좌우로 밀 때 닻 축이 쏠림
    m = next(k for k in range(n, len(seg)) if seg[k - 1][1] - seg[k][1] > 3.0)
    return float(max(lock) - min(lock)), float(abs(top[0] - top[1])), float(seg[0][0] - seg[n - 1][0]), float(seg[n - 1][1] - seg[m - 1][1])


def back_up():
    """비탈 위의 핀을 진자로 되밀 때(어느 각에서 되돌려도) 바퀴가 뒤로 비켜날 자리가 있는가: 끼는 경우의 수"""
    bad = n = 0
    for kw in ({}, dict(eP=0.3, eA=0.3)):
        t = track(0.25, **kw)
        for i in range(2, len(t), 6):
            phi = t[i][1]
            for a in np.linspace(t[i][0], -t[i][0], 14):
                phi, w = settle(phi, round(float(a), 3), **kw)
                n += 1
                bad += w in ("낌", "풀림")
    return bad, n


def lean():
    """앞뒤로 쏠리고 기울 때 핀과 팔레트가 앞뒤로 겹친 길이의 남는 몫 mm"""
    th = math.atan(2 * GJ / (ZB1 - ZA0))
    return LP - GP, LP - GP - 2 * GZ - th * R - 0.3, th / DEG


PSI0 = 0.0


def keep_report():
    st, mv = statics(), movers_at(PSI0, 0.02)
    out = {}
    for k, o in (("진자", [st["진자 빗장"]]), ("손잡이", [st["손잡이 빗장"]]), ("앞 다리", [st["덮개"]]), ("바퀴 앞 장", [st["덮개"]])):
        out[k] = X.first_stop(mv[k], o)
    return out


def assembly_path():
    st, mv = statics(), movers_at(PSI0, 0.3)                                 # 조립 글대로 바퀴를 조금 돌려 핀이 팔레트에서 떨어진 자세
    up, side = (0.0, 0.0, 1.0), (-1.0, 0.0, 0.0)
    wheel = X.assembly([back_disc()], [("바퀴 꼬치", wheel_pins(), up, 20.0), ("바퀴 앞 장", front_disc(), up, 20.0)])
    arm = X.assembly([mv["뒤 다리"]], [("다리 꼬치", mv["다리 꼬치"], up, 25.0)])
    w = unary([mv["바퀴 앞 장"], mv["바퀴 뒤 장"], mv["바퀴 꼬치"]])
    a = unary([mv["뒤 다리"], mv["다리 꼬치"]])
    main = X.assembly([board_solid(), st["받침판"]], [("뒤 다리 묶음", a, up, 40.0), ("바퀴 묶음", w, up, 40.0), ("앞 다리", mv["앞 다리"], up, 30.0), ("덮개", st["덮개"], up, 45.0), ("진자", mv["진자"], up, 60.0), ("손잡이", mv["손잡이"], up, 60.0),
                                                                ("진자 빗장", st["진자 빗장"], side, 60.0), ("손잡이 빗장", st["손잡이 빗장"], side, 80.0), ("받침 꼬치", unary([st[f"받침 꼬치 {h}"] for h in PEGS]), up, 60.0)])
    return wheel + arm + main


def wrong_key():
    """진자를 90, 180, 270도 돌려 끼우려 하면 네모 구멍의 깎은 귀에 걸리는 부피"""
    a = back_anchor() + front_anchor()
    return min(X.hit(pendulum().rotate((0.0, 0.0, float(t + u))), a) for t in (90, 180, 270) for u in (-2, 0, 2))


# ═════════════════ 보임 ═════════════════
EYE = X.model_eye((-0.1, 1.65, 5.6), (0.27272, 1.725, 0.03), (E0[0], E0[1], ZDM), 50.0 * R / 47.5)


def _near(phi, side):
    """물림 자리에 가장 가까운 앞 핀(0)이나 뒷 핀(1)의 번호"""
    return min(range(side, NP, 2), key=lambda j: abs((STEP * j + phi + 180.0) % 360.0 - 180.0))


def _face(nm, psi, z):
    """팔레트의 일하는 면(핀이 얹히고 미끄러지는 데): 비탈의 끝에서 진자가 멈춤에 닿을 때 핀이 얹힌 자리까지 온 길이를, 면에서 안쪽으로 두 줄로 고르게"""
    sg, c, s = 1 if nm == "B" else -1, math.cos(psi * DEG), math.sin(psi * DEG)
    out = []
    for n in np.linspace(LAM + WS - 0.4, -STOP * DEG * L, 14):              # n > 0 이 끝 쪽
        su = RP + max(0.0, (n - LAM) * HS / WS)
        for f in (0.26, 0.6):
            x, y = nip_xy(-sg * n, su + f * (RP + TP - su))
            out.append((F0[0] + x * c - y * s, F0[1] + x * s + y * c, z))
    return out


def _pin_pts(phi, side, z):
    j = _near(phi, side)
    a = pin_deg(j) + phi
    c, u = pol(R, a, W0), (math.cos(a * DEG), math.sin(a * DEG))
    return [(c[0] + p * u[0] - q * u[1], c[1] + p * u[1] + q * u[0], z) for p, q in ((0, 0), (2.6, 0), (-2.6, 0), (0, 2.0), (0, -2.0), (1.8, 1.5), (-1.8, 1.5), (1.8, -1.5), (-1.8, -1.5))]


SEE = {
    "앞 핀": lambda p: _pin_pts(p[1], 0, ZD1 + LP + 0.05),
    "앞 팔레트의 일하는 면": lambda p: _face("B", p[0], ZB1 + 0.05),
    "뒷 핀(그 핀을 받친 살의 앞면)": lambda p: _pin_pts(p[1], 1, ZDM + 0.05),
    "뒤 팔레트의 일하는 면(끝의 비탈까지 온 길이)": lambda p: _face("A", p[0], ZPA + 0.05),
    "진자": lambda p: [(F0[0] + r_ * math.sin(p[0] * DEG), F0[1] - r_ * math.cos(p[0] * DEG), ZHP + 0.05) for r_ in (0.0, 8.0, 16.0, 26.0)],
}


def seen_all():
    return X.seen(SEE, lambda p: [*movers_at(*p).values(), *statics().values()], cycle(36), EYE)

# ═════════════════ 부품과 꼬치 ═════════════════
PARTS = [
    dict(file="292-base.stl", label="받침판", count=1, make=make_of("받침판"), pose="평평한 앞면을 바닥에 놓고, 가는 홈이 있는 뒷면이 위로 오게 뽑아요(서포트 없이)"),
    dict(file="292-back-arm.stl", label="뒤 다리(뒤 팔레트와 꼬리가 한 몸)", count=1, make=make_of("뒤 다리"), pose="넓은 면을 바닥에 놓고 네모 구멍의 기둥이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="292-front-arm.stl", label="앞 다리(앞 팔레트가 한 몸)", count=1, make=make_of("앞 다리"), pose="네모 구멍의 깎인 귀가 왼쪽 위로 오게 눕혀 뽑아요(서포트 없이)"),
    dict(file="292-front-wheel.stl", label="바퀴 앞 장(핀 15개가 한 몸, 눈금 3개)", count=1, make=make_of("바퀴 앞 장"), pose="핀이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="292-back-wheel.stl", label="바퀴 뒤 장(핀 15개가 한 몸)", count=1, make=make_of("바퀴 뒤 장"), pose="핀이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="292-pendulum.stl", label="진자(네모 굴대가 한 몸)", count=1, make=make_of("진자"), pose="홈이 있는 납작한 앞면을 바닥에 놓고 굴대가 위로 서게 뽑아요(서포트 없이)"),
    dict(file="292-crank.stl", label="손잡이(둥근 굴대가 한 몸)", count=1, make=make_of("손잡이"), pose="납작한 앞면을 바닥에 놓고 굴대가 위로 서게 뽑아요(서포트 없이)"),
    dict(file="292-cover.stl", label="살창 덮개(각 눈금이 새겨짐)", count=1, make=make_of("덮개"), pose="창이 난 넓은 앞면을 바닥에 놓고 뽑아요(서포트 없이)"),
]
SK_CR, SK_PE = lock_lines()[0][3], lock_lines()[1][3]
SKEWERS = [
    dict(len=SK_PEG, count=len(PEGS), use="받침 꼬치(덮개와 받침판을 뒤판에 붙들어요)", at=list(PEGS)),
    dict(len=SK_CR, count=1, use="손잡이 빗장(손잡이의 굴대가 안 빠지게 뒤에서 가로질러요)", at=["받침판 뒤 아래 홈"]),
    dict(len=SK_PE, count=1, use="진자 빗장(진자의 굴대가 안 빠지게 뒤에서 가로질러요)", at=["받침판 뒤 위 홈"]),
    dict(len=SK_A, count=2, use="두 다리를 잇는 꼬치", at=["뒤 다리"]),
    dict(len=SK_W, count=3, use="바퀴 두 장을 잇는 꼬치", at=["바퀴 뒤 장"]),
]
RINGS = {2: 0, 4: 0}
BUY = []

_n = {}
for _q in SKEWERS:
    _n[_q["len"]] = _n.get(_q["len"], 0) + _q["count"]
CUT_TXT = ", ".join(f"{a} mm {b}개" for a, b in sorted(_n.items()))
GO_, HALF_, OFF1, OFF2 = 24, 15, 6, 6                 # 학생 글의 숫자(검사에서 맞는지 봄)
GUIDE = dict(
    principle="탈진기는 시계 속에서 바퀴를 한 칸씩만 보내 주는 장치예요. 바퀴의 앞과 뒤에는 핀이 15개씩, 번갈아 서 있어요. "
              "닻(진자와 함께 흔들리는 부품)에는 다리가 두 개 있어요. 다리 끝의 납작한 받침을 팔레트라고 해요. 앞 팔레트는 앞의 핀만 받치고, 뒤 팔레트는 뒤의 핀만 받쳐요. "
              "핀이 팔레트에 얹혀 있는 동안에는 바퀴가 멈춰 있어요. 진자가 더 기울면 핀이 팔레트 끝의 비탈을 미끄러져 내려와요. 그때 핀이 비탈을 밀어 진자를 도와줘요. "
              f"핀이 비탈을 떠나면 바퀴가 돌고, 반대쪽 팔레트가 다음 핀을 받아요. 진자가 한 번 오갈 때 바퀴는 {GO_}도를 가요. 그래서 {HALF_}번 오가면 바퀴가 한 바퀴 돌아요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 앞의 핀과 뒤의 핀을 서로 다른 색으로 칠하면 더 잘 보여요.",
        f"바퀴 두 장을 붙여요. 바퀴 뒤 장을 핀이 책상 쪽으로 가게 놓아요. {SK_W} mm 꼬치 3개를 구멍에 끝까지 꽂아요. 그 위에 바퀴 앞 장을 핀이 위로 오게 끼워요. 두 장의 살이 겹치게 맞추면 앞뒤의 핀이 번갈아 서요.",
        f"받침판을 가는 홈이 책상 쪽으로 가게 놓아요. 뒤 다리의 작은 구멍 두 개에 {SK_A} mm 꼬치를 끝까지 꽂아요. 뒤 다리의 네모 구멍을 받침판의 위쪽 구멍에 맞춰 놓아요.",
        "바퀴를 받침판의 아래쪽 구멍에 맞춰 얹어요. 눈금이 있는 쪽이 위예요. 그다음 앞 다리를 뒤 다리의 꼬치 두 개에 끼워 끝까지 눌러요. 핀이 걸리면 바퀴를 조금 돌려요.",
        "살창 덮개(가는 창이 줄지어 난 덮개)를 덮어요. 진자의 네모 굴대를 위쪽 구멍에 넣어요. 네모의 한 귀가 깎여 있어서 진자가 아래로 늘어질 때만 들어가요. 손잡이의 둥근 굴대는 아래쪽 구멍에 넣어요.",
        f"덮개와 받침판을 함께 쥐고 뒤집어요. 받침판 뒤에 홈이 두 개 있어요. 손잡이 쪽 홈에는 {SK_CR} mm 꼬치를, 진자 쪽 홈에는 {SK_PE} mm 꼬치를 옆에서 끝까지 밀어 넣어요. 이제 두 굴대가 앞으로 안 빠져요.",
        f"묶음을 뒤판에 대요. {SK_PEG} mm 꼬치 {len(PEGS)}개를 덮개의 앞에서 꽂아요. 자리는 {', '.join(PEGS)}예요. 덮개, 받침판, 뒤판을 모두 지나게 하고, 꼬치의 앞 끝이 덮개의 앞면과 나란할 때까지 밀어요.",
        "한 손으로 손잡이를 시계 방향으로 천천히 계속 돌려요. 다른 손으로 진자를 좌우로 천천히 흔들어요. 핀이 얹혀 있는 동안에는 손잡이만 헛돌고 바퀴는 멈춰 있어요. 진자가 더 기울면 바퀴가 한 걸음 가요. 진자가 걸리면 밀지 말고 손잡이를 더 돌려요. 진자를 세게 치거나 휘두르면 핀이 부러질 수 있으니 세게 치지 않아요. 창 속으로 꼬치 같은 물건을 넣지 않아요.",
    ],
    ask=["진자가 어디쯤 왔을 때 바퀴가 움직이나요? 진자가 가운데를 지날 때 바퀴는 어떻게 하고 있나요?",
         f"진자가 한 번 오갈 때 바퀴는 {GO_}도를 가요. 앞의 핀과 뒤의 핀을 5개씩 줄여 10개씩으로 만들면 몇 도를 갈까요?"],
    simplify=[
        "이 장치는 스스로 가지 않아요. 진자를 손으로 흔들어요. 모델(책의 그림을 본뜬 3D 설계)에서는 바퀴가 진자를 조금씩 밀어 주어 계속 흔들려요. 출력한 부품은 비빔이 커서 그 힘만으로는 진자가 멈춰요.",
        "바퀴를 돌리는 태엽이나 추가 없어요. 손잡이의 굴대에 바퀴가 헐겁게 얹혀 있고, 굴대가 바퀴를 비벼서 약하게 밀어요. 그래서 핀이 얹혀 있을 때는 손잡이가 헛돌아요. 이렇게 하면 핀이 살살 떨어져서 부러지지 않아요.",
        "팔레트와 핀 사이에 손가락이 끼면 아파요. 그래서 바퀴와 닻을 덮개 속에 넣고, 가는 창으로 들여다보게 했어요. 모델에서는 앞이 트여 있어요.",
        f"핀은 둥글지 않고 바퀴의 가운데 쪽으로 길쭉해요(폭 {2 * RP:.1f} mm, 길이 {2 * (RP + EX):.1f} mm). 길쭉해야 진자를 세게 밀어도 핀이 안 부러져요. 핀이 팔레트에 닿는 아래쪽은 모델처럼 둥글어요.",
        f"진자는 좌우로 {STOP:.0f}도쯤 기울 수 있어요. 모델은 5도예요. 핀과 팔레트가 굵어서 더 많이 기울어야 핀이 떨어져요. 핀은 진자가 왼쪽이나 오른쪽으로 약 {OFF1}도 기울 때 떨어져요. 출력한 크기와 틈에 따라 2도쯤 다를 수 있어요.",
        f"진자는 {LH:.0f} mm로 짧아요. 진자가 길면 손힘이 더 크게 전해져 핀이 다칠 수 있어요.",
        "핀 하나하나를 손가락처럼 뻗은 살이 받쳐요. 모델의 바퀴는 둥근 테에 핀이 서 있어요. 살 사이가 비어 있어야 뒤 팔레트가 앞에서 보여요.",
    ],
    note="여덟 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. "
         "벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트 이상으로 해요. "
         "핀과 굴대에 뚫린 가는 구멍은 부품을 단단하게 하는 것이에요. 그대로 두면 돼요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)

# ═════════════════ 검사 ═════════════════
NIP = X.pinch_jobs("nip()", 2)
OVER = [f"over({i})" for i in range(2)]
FE = {"바퀴 앞 장의 살과 테(한계 13.6, 앞뒤로 휨)": "disc_fe(4)", "살이 있는 자리의 테(한계 13.6)": "disc_fe(0)", "바퀴 앞 장(한계 13.6, 면 안에서)": "ring_fe()", "앞 다리(한계 13.6)": "arm_fe('B')", "뒤 다리(한계 13.6)": "arm_fe('A')",
      "덮개 앞판(한계 13.6, 굴대 구멍 둘레까지 어디든 50 뉴턴으로 누름)": "cover_fe()"}
MOVE = ("beats()", "stop_range()", "run_free()", "still()", "back_up()", "sweep_free()", "lean()", "push_table()", "drop_time()", "land_rows()", "land(2)", "mass('바퀴')", "slam()")
REST = ("need_table()", "lock_table()", "stress_rows()", "pegs_pull()", "keep_report()", "assembly_path()", "wrong_key()", "ball_in()", "pin_fe()", "neck_fe()", "shaft_fe()", "thin_bits()")
JOBS = (*NIP, *OVER, *MOVE, *REST, "seen_all()", *FE.values())
SAME = [MOVE, REST, tuple(NIP), tuple(OVER)]


def thin_bits():
    """출력할 때 사라질 만큼 얇은(1.2 mm 아래) 조각의 가장 큰 넓이 mm2, 부품마다(0.6 mm 노즐 폭 두 줄보다 얇은 데). 홈과 눈금이 있는 겉면 1 mm 는 빼고 봄"""
    out = {}
    for nm in MAKE:
        m, w = make_of(nm)(), 0.0
        b = m.bounding_box()
        for z in np.arange(1.3, b[5] - 0.6, 1.0):
            s = K.D.man_slice(m, float(z)).buffer(0)
            d = s.difference(s.buffer(-0.6).buffer(0.65))
            w = max([w, *(p.area for p in getattr(d, "geoms", [d]) if p.area > 0)])
        out[nm] = float(w)
    return out


def check():
    rows = X.Rows()
    J, cpu = X.run_jobs(__file__, JOBS, groups=SAME)
    x0, y0, x1, y1 = cover_plan().bounds
    lk = lock_lines()
    rows.add("자리: 꼬치가 뒤판 구멍에, 덮개와 빗장이 뒤판 안, 앞으로 60 mm 안", min(x0, *(a[0] for a in lk)) >= K.BOARD_X[0] and x1 <= K.BOARD_X[1] and y0 >= K.BASE_TOP and y1 <= K.BOARD_Y[1] and ZHC < 60.0 and all(cavity().distance(Point(*K.hole(h))) > 4.8 for h in PEGS),
             f"꼬치 {', '.join(PEGS)}. 덮개의 가로 {x0:.0f}~{x1:.0f}, 세로 {y0:.0f}~{y1:.0f} mm, 바닥판에서 {y0 - K.BASE_TOP:.1f} mm 위. 맨 앞(손잡이) {ZHC:.0f} mm")
    rows.add("원본의 비를 지킴: 닻의 팔과 핀 원의 비, 물림 자리의 각, 앞뒤 핀의 수와 간격", abs(L / R - ORG["L"] / ORG["R"]) < 1e-6 and abs(AE / DEG - 30.0) < 0.5 and NP == 30, f"핀 원 반지름 {R:.2f}, 닻의 팔 {L:.2f} mm(비 {L / R:.4f}, 원본 {ORG['L'] / ORG['R']:.4f}), 물림 자리 {AE / DEG:.1f}도(원본 30), 핀은 앞 15개와 뒤 15개가 {STEP:.0f}도마다 번갈아 섬")
    bt = J["beats()"]
    late = max(abs(a) for v in bt.values() for a in v[1])
    low, far = J["stop_range()"]
    rows.add("한 번 오갈 때 핀 하나씩: 앞뒤로 번갈아 두 번 떨어지고 바퀴가 24도 감. 핀과 팔레트가 0.3 mm 통통하거나 홀쭉하고 닻 축이 쏠려도 끼거나 풀리지 않음", all(abs(v[0] - 24.0) < 0.6 and len(v[1]) == 2 and v[3] for v in bt.values()),
             "; ".join(f"{k} {v[0]:.1f}도, 진자 " + "와 ".join(f"{a:.1f}" for a in v[1]) + "도에서 떨어져 " + "와 ".join(f"{b:.1f}" for b in v[2]) + "도 감" for k, v in bt.items()))
    rows.add("진자가 멈춤에 닿기 앞서 핀이 떨어짐: 멈춤과 꼬리가 0.3 mm 씩 통통하고 굴대가 쏠려 가장 덜 흔들릴 때도", low > late and far <= STOP + SLOP, f"가장 덜 흔들릴 때 {low:.2f}도, 가장 늦게 떨어지는 각 {late:.2f}도(그린 멈춤 {STOP}도, 가장 많이 흔들릴 때 {far:.1f}도까지. 그때까지 핀에 안 걸리는 것은 위의 셈에서 함께 봄)")
    rf = J["run_free()"]
    rows.add("바퀴가 풀려 달아나지 않음: 진자를 어느 각에 붙들어도 바퀴가 핀 두 개만큼(24도) 가기 앞서 막힘", max(v[0] for v in rf.values()) < 20.0, ", ".join(f"{k} 가장 멀리 {v[0]:.1f}도(진자 {v[1]:.1f}도일 때)" for k, v in rf.items()))
    sl = J["still()"]
    rows.add("핀이 얹혀 있는 동안 바퀴가 꼼짝 않음: 움직인 각이 0.5도 아래이고 비탈에서만 나아감", sl[0] + sl[1] < 0.5 and sl[2] > 5.0 and sl[3] > 3.0, f"진자가 {sl[2]:.1f}도를 지나는 동안 바퀴는 {sl[0]:.2f}도(굴대가 틈 속에서 쏠리는 몫 {sl[1]:.2f}도를 더해 {sl[0] + sl[1]:.2f}도). 비탈에서는 {sl[3]:.1f}도 나아감")
    bk = J["back_up()"]
    rows.add("진자를 어디서 되돌려도 안 낌: 핀이 비탈에 있으면 바퀴가 뒤로 비켜남", bk[0] == 0, f"{bk[1]}가지 자세에서 끼거나 풀린 것 {bk[0]}")
    ln = J["lean()"]
    rows.add("앞뒤로 쏠리고 기울어도 핀이 팔레트에 걸림: 겹친 길이가 0.9 mm 이상 남음", ln[1] >= 0.9, f"핀과 팔레트가 앞뒤로 겹친 길이 {ln[0]:.1f} mm, 다 쏠리고 {ln[2]:.2f}도 기울고 0.3 mm 짧을 때 {ln[1]:.2f} mm")
    ps, dt = J["push_table()"], J["drop_time()"]
    rows.add("굴대의 비빔이 바퀴를 떠밂: 떠미는 힘이 막는 힘의 마찰 0.5 에서 5배, 0.77 에서 1.1배 이상(3도 기울고 무게가 0.3 mm 치우친 채)", ps[0.5] >= 5.0 and ps[0.77] >= 1.1 and min(ps.values()) > 1.5, ", ".join(f"마찰 {m:g} 에서 {v:.1f}배" for m, v in ps.items()) + f". 바퀴 {1000 * J["mass('바퀴')"][0]:.0f} g. 핀이 놓인 뒤 {dt[1]:.1f}도를 가는 데 " + ", ".join(f"{v:.2f}" for v in dt[0].values()) + "초")
    ov = [J[j] for j in OVER]
    rows.add("겹침 없음: 진자가 한 번 오가는 동안, 닻과 바퀴를 앞뒤로 틈 끝까지 밀어도", max(max(o[0][0], o[1]) for o in ov) <= X.TOL_V, f"{sum(o[0][2] for o in ov)}자세 가장 큰 겹침 {max(o[0][0] for o in ov):.4f}, 앞뒤로 민 자세 {max(o[1] for o in ov):.4f} 세제곱 mm")
    rm = J["sweep_free()"]
    rows.add("0.3 mm 씩 통통하게 뽑히고 놀음이 나쁜 쪽이어도 돎: 남는 틈이 0 보다 큼", min(rm.values()) > 0, ", ".join(f"{k} {v:.2f}" for k, v in rm.items()) + " mm")
    rows.pinch(nip().merge([J[j] for j in NIP]))
    bi = J["ball_in()"]
    rows.add("손끝이 덮개 속으로 안 들어감: 지름 7.5 로 눌린 가는 손끝을 창마다 넣어도 움직이는 것까지 3 mm 넘게 남음", min(v[0] for v in bi) > 3.0, f"그린 창에서 {bi[0][0]:.1f} mm, 0.3 mm 홀쭉하게 뽑힌 창에서 {bi[1][0]:.1f} mm(자리 {bi[1][1]}). 창의 폭 {SLW} mm. 앞에서 덮개 밖에 있는 움직이는 것은 진자와 손잡이뿐")
    lt = J["lock_table()"]
    rows.add(f"안 끼임: 잠기기 시작하는 마찰 계수 {X.LOCK_NEED:.3f} 이상(끝과 가운데를 곧게, 15도 비스듬히 밀 때)", min(v for d in lt.values() for v in d.values()) >= X.LOCK_NEED, ", ".join(f"{k} {min(d.values()):.2f}~{max(d.values()):.2f}" for k, d in lt.items()))
    nd = J["need_table()"]
    rows.add(f"손 힘: 맨 끝에 1 뉴턴 짐을 달고 마찰 0.5 여도 {X.HAND_LIM} 뉴턴 아래, 15도 비스듬히 밀어도", max(max(d[0.5].values()) for d in nd.values()) <= X.HAND_LIM, "; ".join(f"{k} " + ", ".join(f"마찰 {m:g} 에서 {max(v.values()):.2f}" for m, v in d.items()) for k, d in nd.items()) + " 뉴턴")
    rows.stress(J["stress_rows()"], note=f"진자와 손잡이와 덮개를 아무 데나 50 뉴턴으로 밀거나 당김. 진자를 민 힘은 지레 비로 팔레트와 핀에 {F_PIN:.1f} 뉴턴으로 감. 손잡이를 민 힘은 굴대의 두 받침이 받고, 바퀴는 굴대에 헐겁게 얹혀 있어 비빔 말고는 핀으로 안 감")
    pf = fe_scaled(J["pin_fe()"], F_PIN, pin_w()[0])
    nk = J["neck_fe()"]
    sf = J["shaft_fe()"]
    rows.add("굴대의 단차가 안 부러짐(유한 요소, 층 사이 한계 9.09): 손잡이나 진자의 끝을 어느 쪽으로든 50 뉴턴으로 밀거나 당길 때", all(v["ok"] for v in sf.values()), "; ".join(f"{k} {v['text']}" for k, v in sf.items()))
    rows.add("굴대의 목이 안 부러짐(유한 요소, 층 사이 한계 9.09): 앞으로 50 뉴턴으로 당겨 빗장 꼬치가 한쪽 턱만 막을 때", nk["ok"], nk["text"])
    ld, l2 = J["land_rows()"], J["land(2)"]
    kk = arm_k()
    top_ = max(700.0, *kk.values())                                         # 처음 정한 눈금 700 과 어림한 가장 굳은 값 가운데 큰 쪽까지 판정
    hit_ = [v for k, v in ld.items() if k <= top_ + 1e-6]
    rows.add("핀이 안 부러짐(유한 요소, 층 사이 한계 9.09): 진자 끝을 50 뉴턴으로 밀 때, 그리고 핀이 팔레트에 떨어져 칠 때(1.5배)", pf["ok"] and max(v[1] for v in hit_) <= X.LIM_X and all(abs(l2[k] - v[0]) < 0.03 * v[0] for k, v in ld.items()),
             f"밀 때 {pf['text']}. 떨어질 때 " + ", ".join(f"닿는 굳기 {k:.0f} 에서 {v[0]:.1f} 뉴턴에 {v[1]:.2f}" for k, v in sorted(ld.items())) + f"(판정은 {top_:.0f} 까지. 다리가 휘는 것까지 어림한 굳기는 " + ", ".join(f"{k} {v:.0f}" for k, v in kk.items()) + "). 시간 걸음을 반으로 줄여도 값이 같음")
    rows.add("부러지지 않음(유한 요소): 고른 재료와 속을 무르게 본 것 가운데 나쁜 쪽이 한계 아래이고 칸을 줄여도 값이 멈춤", all(J[j]["ok"] for j in FE.values()), "; ".join(f"{k} {J[j]['text']}" for k, j in FE.items()) + ". 바퀴에서 핀 뿌리의 둘레는 핀의 셈에서 따로 봄")
    rows.pegs(J["pegs_pull()"], len(PEGS))
    kp = J["keep_report()"]
    rows.add("당겨도 안 빠짐: 1 mm 안에서 닿고 0.3 세제곱 mm 넘게 걸림", all(a < 1.0 and b > 0.3 for a, b in kp.values()), ", ".join(f"{k} {a:.2f} mm 에서 {b:.1f}" for k, (a, b) in kp.items()))
    asm = J["assembly_path()"]
    rows.add("조립 글의 차례대로 끼울 수 있음(길에서 겹침 없음)", max(v for _, v in asm) <= X.TOL_V, ", ".join(f"{k} {v:.3f}" for k, v in asm))
    rows.add("진자를 틀린 방향으로 끼울 수 없음: 네모 굴대의 깎인 귀가 걸림", J["wrong_key()"] > 0.3, f"90도씩 돌려 끼우면 가장 적게 걸릴 때도 {J['wrong_key()']:.0f} 세제곱 mm")
    X.seen_row(rows, J["seen_all()"])
    base_ = bt["그린 대로"]
    rows.add("학생 글의 숫자가 셈과 맞음", abs(base_[0] - GO_) < 0.6 and GO_ * HALF_ == 360 and abs(abs(base_[1][0]) - OFF1) < 0.6 and abs(abs(base_[1][1]) - OFF2) < 0.6 and all(abs(abs(a) - b) < 1.5 for v in bt.values() for a, b in zip(v[1], (OFF1, OFF2))), f"한 번 오갈 때 {base_[0]:.1f}도, 앞 {abs(base_[1][0]):.2f}도와 뒤 {abs(base_[1][1]):.2f}도에서 떨어짐")
    tb = J["thin_bits()"]
    rows.add("뽑을 때 사라질 만큼 얇은 조각 없음(1.2 mm 아래로 얇은 데가 1 제곱 mm 보다 작음)", max(tb.values()) < 1.0, ", ".join(f"{k} {v:.2f}" for k, v in tb.items()) + " 제곱 mm")
    X.print_rows(rows, PARTS)
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
SKC = ("#c8a165", "#6b4f2a")
COL = {"받침판": ("#fde3c4", "#b45309"), "뒤 다리": ("#86efac", "#15803d"), "앞 다리": ("#93c5fd", "#1e40af"), "바퀴 앞 장": ("#fdba74", "#9a5b06"), "바퀴 뒤 장": ("#fde68a", "#a16207"), "앞 핀": ("#f97316", "#7c2d12"), "뒷 핀": ("#facc15", "#713f12"),
       "진자": ("#c4b5fd", "#6d28d9"), "손잡이": ("#fca5a5", "#b91c1c"), "덮개": ("#dbeafe", "#64748b")}


def cover_face():
    """앞에서 본 덮개: 창이 뚫린 앞판"""
    return cover_plan().difference(unary_union(windows()))


def ticks_flat():
    return unary_union([LineString(q).buffer(0.45) for q in ticks()])


def pins_flat(side, phi):
    return unary_union([affinity.translate(pin_plan(j, 0.0, phi), *W0) for j in range(side, NP, 2)])


def paint_front(f, psi, phi, turn=-40.0, cover=True, hand=True, op=1.0):
    f.path(cover_plan(), *COL["받침판"], 0.9, op)
    f.path(put(arm_a(), psi, F0), *COL["뒤 다리"], 0.9, op)
    f.path(pins_flat(1, phi), *COL["뒷 핀"], 0.8, op)
    f.path(put(pallet(-1), psi, F0), *COL["뒤 다리"], 1.2, op)
    f.path(put(disc_plan(1), phi, W0), *COL["바퀴 뒤 장"], 0.8, op)
    f.path(put(disc_plan(0), phi, W0), *COL["바퀴 앞 장"], 0.8, op)
    f.path(pins_flat(0, phi), *COL["앞 핀"], 0.8, op)
    f.path(put(arm_b(), psi, F0), *COL["앞 다리"], 1.2, op * 0.92)
    if cover:
        f.path(cover_face(), *COL["덮개"], 0.8, 0.86 * op)
        f.path(ticks_flat(), "#334155", "none", 0, op)
    if hand:
        f.path(put(pend_plan(), psi, F0), *COL["진자"], 1.0, op)
        f.path(put(crank_plan(), turn, W0), *COL["손잡이"], 1.0, op)


class _Clip:
    """그림 도구에 그리기 앞서 네모로 자름"""

    def __init__(self, f, b):
        self.f, self.b = f, b

    def path(self, g, *a):
        g = g.intersection(self.b)
        if not g.is_empty:
            self.f.path(g, *a)


def nip_picture(f, psi, phi):
    """물림 자리만 크게: 앞의 것과 뒤의 것을 함께"""
    f.path(put(pallet(-1), psi, F0), *COL["뒤 다리"], 1.2, 1.0)
    f.path(pins_flat(1, phi), *COL["뒷 핀"], 1.0, 1.0)
    f.path(put(arm_b(), psi, F0), *COL["앞 다리"], 1.2, 0.8)
    f.path(pins_flat(0, phi), *COL["앞 핀"], 1.0, 1.0)


def side_cut(f, x):
    """가로 자리 x 를 지나는 세로 단면(가로 앞뒤, 세로 높이)"""
    st, mv = statics(), movers_at(0.0, 0.02, 0.0)
    for k, m in [("받침판", st["받침판"]), ("뒤 다리", mv["뒤 다리"]), ("앞 다리", mv["앞 다리"]), ("바퀴 뒤 장", mv["바퀴 뒤 장"]), ("바퀴 앞 장", mv["바퀴 앞 장"]), ("진자", mv["진자"]), ("손잡이", mv["손잡이"]), ("덮개", st["덮개"]), (None, st["진자 빗장"]), (None, st["손잡이 빗장"])]:
        g = K.D.man_slice(m.translate((-x, 0.0, 0.0)).rotate((0.0, 90.0, 0.0)), 0.0)
        if not g.is_empty:
            f.path(g, *(COL[k] if k else SKC), 0.9, 1.0)


def draw_assembly():
    f = K.Fig(1400, 1040)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "한 손으로 손잡이를 시계 방향으로 돌리고, 다른 손으로 진자를 좌우로 흔들어요. 창 속에서 핀과 팔레트가 만나요", "s", "start", px=True)
    f.at(400, 610, 3.0)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    paint_front(f, 0.0, 0.0)
    for h in PEGS:
        f.path(circ(K.SKEWER_D / 2, K.hole(h), 24), *SKC, 0.8, 1.0)
    f.arc_arrow(W0[0], W0[1], 28.0, 40, -40)
    f.label(*pol(RCR, -40, W0), -92, 44, "손잡이", "middle")
    f.label(F0[0], F0[1] - LH + 8, -94, 150, "진자", "middle")
    f.label(*pol(R, 136, W0), -78, 131, "핀(주황 앞, 노랑 뒤)", "middle")
    f.label(F0[0] + 46, F0[1] - 26, 96, 164, "앞 다리(덮개 속)", "middle")
    f.label(E0[0] - 5, E0[1] - 4.5, 100, 70, "팔레트가 있는 데", "middle")
    f.label(W0[0] + 34, W0[1] - 48, 92, 16, "살창 덮개", "middle")
    f.text(850, 86, "바퀴 가운데의 세로 단면(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(880, 172 * 3.6 + 90, 3.6)
    f.path(box(-K.BOARD_T, 10, 0, 172), "#e8d3b0", "#9a7b4f", 1.0)
    side_cut(_Clip(f, box(-10, 10, 60, 172)), 0.0)
    f.label(50.0, W0[1], 74, 70, "손잡이", "start")
    f.label(28.0, W0[1] + 34, 74, 96, "바퀴 두 장", "start")
    f.label(41.0, W0[1] - 40, 74, 34, "살창 덮개", "start")
    f.label(33.0, W0[1] - R, 74, 20, "앞 핀", "start")
    f.label(51.0, F0[1] + 6, 74, 156, "진자", "start")
    f.label(13.0, F0[1] - 6, 74, 134, "뒤 다리", "start")
    f.label(5.0, W0[1] + 12, 74, 50, "받침판", "start")
    ph = [(0.0, "앞 핀이 얹혀 있어요", "바퀴가 멈춰 있어요"), (5.0, "비탈을 내려와요", "핀이 진자를 밀어 줘요"), (8.0, "뒷 핀이 얹혔어요", "앞 팔레트가 물러났어요"), (-5.5, "뒷 핀이 비탈에 왔어요", "곧 앞 핀이 받쳐져요")]
    t = track(0.25)
    for i, (a, cap, sub) in enumerate(ph):
        n = next(k for k, q in enumerate(t) if abs(q[0] - a) < 0.01)
        x, w = 30 + i * 200, 185
        f.raw(f'<rect x="{x}" y="730" width="{w}" height="190" rx="12" fill="#f8fafc" stroke="#cbd5e1"/>')
        f.at(x + w / 2 - E0[0] * 4.4, 825 + E0[1] * 4.4, 4.4)
        nip_picture(_Clip(f, box(E0[0] - 20.5, E0[1] - 21, E0[0] + 20.5, E0[1] + 21)), t[n][0], t[n][1])
        f.text(x + w / 2, 940, cap, "s", "middle", px=True)
        f.text(x + w / 2, 957, sub, "s", "middle", px=True)
    x0, y0, w, h = 900, 760, 440, 150
    fx, fy = lambda k: x0 + k / (len(t) - 1) * w, lambda v, lo, hi: y0 + h - (v - lo) / (hi - lo) * h      # noqa: E731
    f.raw(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="none" stroke="#cbd5e1"/>')
    f.raw(f'<polyline fill="none" stroke="#6d28d9" stroke-width="2" points="{" ".join(f"{fx(k):.1f},{fy(q[0], -12, 12):.1f}" for k, q in enumerate(t))}"/>')
    f.raw(f'<polyline fill="none" stroke="#c2410c" stroke-width="2.6" points="{" ".join(f"{fx(k):.1f},{fy(-q[1], -1.5, 25.5):.1f}" for k, q in enumerate(t))}"/>')
    f.text(x0, y0 - 10, "진자가 한 번 오가는 동안(왼쪽에서 오른쪽으로 시간이 가요)", "s", "start", px=True)
    f.raw(f'<line x1="{x0}" y1="{y0 + h + 22}" x2="{x0 + 18}" y2="{y0 + h + 22}" stroke="#c2410c" stroke-width="3"/>')
    f.text(x0 + 24, y0 + h + 26, "바퀴가 간 각: 평평한 데가 핀이 얹혀 멈춘 동안이에요(모두 24도)", "s", "start", px=True)
    f.raw(f'<line x1="{x0}" y1="{y0 + h + 40}" x2="{x0 + 18}" y2="{y0 + h + 40}" stroke="#6d28d9" stroke-width="3"/>')
    f.text(x0 + 24, y0 + h + 44, "진자의 각: 위가 오른쪽, 아래가 왼쪽이에요", "s", "start", px=True)
    K.notes(f, 995, ["● 작은 그림 네 개는 핀과 팔레트가 만나는 자리만 크게 그렸어요. 파랑이 앞 팔레트, 초록이 뒤 팔레트, 주황이 앞 핀, 노랑이 뒷 핀이에요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1400, 1080)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)

    def show(nm, S, cx, cy, lines, zs):
        m = make_of(nm)()
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, S)
        g.text(cx, cy - hh * S - 14, nm if nm != "덮개" else "살창 덮개", "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in zs:
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 8 / S, hw, -hh - 8 / S, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate(lines):
            g.text(cx, cy + hh * S + 46 + 15 * i, tx, "s", "middle", px=True)
    show("받침판", 1.9, 200, 230, [f"두께 {ZB:.0f}, 뒤에 빗장 꼬치 홈 두 개"], (ZB - 1.0,))
    show("덮개", 1.9, 570, 230, [f"높이 {ZC1 - ZB:.1f}, 창의 폭 {SLW}(손가락이 안 들어가요)"], (3.0, 20.0))
    show("바퀴 앞 장", 2.4, 920, 215, [f"핀이 도는 반지름 {R:.1f}, 핀의 폭 {2 * RP:.1f}", "바깥으로 뻗은 살마다 핀이 하나씩 서요"], (6.0,))
    show("바퀴 뒤 장", 2.4, 1230, 215, ["앞 장과 12도 엇갈려 핀이 서요"], (6.0,))
    show("뒤 다리", 2.4, 190, 730, [f"높이 {ZB0 - ZA0:.1f}, 네모 구멍 {SQ + 2 * GSQ:.1f}"], (8.0,))
    show("앞 다리", 2.4, 500, 730, [f"두께 {ZB1 - ZB0:.1f}"], (2.0,))
    show("진자", 3.4, 760, 730, [f"높이 {ZHP - 0.5:.0f}, 네모 굴대 {SQ:.1f}"], (20.0,))
    show("손잡이", 3.4, 950, 730, [f"높이 {ZHC - 0.5:.0f}, 바퀴가 얹히는 데 지름 {2 * RSH:.1f}"], (20.0,))
    g.text(1210, 470, "진자 축의 세로 단면(왼쪽 뒤, 오른쪽 앞)", "t", "middle", px=True)
    g.at(1130, 490 + 172 * 2.8, 2.8)
    side_cut(_Clip(g, box(-5, 10, 60, 172)), F0[0])
    K.notes(g, 1010, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
                      "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS) + ".   따로 살 것은 꼬치뿐이에요"])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    desk = [box(-116.0, 3.0, 116.0, 173.0)]                                 # 책상에서 하는 단계는 뒤판을 가림
    on = [(-78.0, 24.0, "책상에 놓고 해요")]
    at = lambda g, c, a=0.0: put(g, a, c)                                   # noqa: E731
    bp = [cover_plan().difference(unary_union([circ(RJB + GJ, W0), circ(RJB + GJ, F0)]))]
    d1, d0 = at(disc_plan(1), W0), at(disc_plan(0), W0)
    pins = lambda cs, c: [circ(K.SKEWER_D / 2, (c[0] + x, c[1] + y), 24) for x, y in cs]      # noqa: E731
    ka = at(arm_a().difference(SQH), F0)
    kb = at(arm_b().difference(SQH), F0)
    flip = lambda g: affinity.scale(g, -1.0, 1.0, origin=(0, 0))            # noqa: E731
    bars = [box(a, y - 2.5, b, y + 2.5) for a, b, y, _ in lock_lines()]
    face = [cover_face().difference(unary_union([circ(RJF + GJ, W0), circ(RJF + GJ, F0)])), ticks_flat()]
    hands_ = [at(pend_plan(), F0), at(crank_plan(), W0, -40.0)]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], old=[*desk, d1], new=[*pins(J3, W0), d0, pins_flat(0, 0.0)], text=on),
        dict(cap=T[2], old=[*desk, *bp], new=[ka, *pins(AJ, F0)], text=on),
        dict(cap=T[3], old=[*desk, *bp, ka], new=[d1, d0, pins_flat(0, 0.0), kb], text=on),
        dict(cap=T[4], old=[*desk, *bp], new=[*face, *hands_], text=on),
        dict(cap=T[5], old=[*desk, flip(cover_plan())], new=[flip(b) for b in bars], text=[(84.0, 24.0, "뒤집어 놓고"), (84.0, 14.0, "뒤에서 본 모습")]),
        dict(cap=T[6], old=[*bp, *face, *hands_], sk=list(PEGS)),
        dict(cap=T[7], old=[*bp, *face, *hands_], spin=[(*W0, 28.0, 40, -40), (*F0, 33.0, -112, -68)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 16), per_row=3, pw=430,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 따로 적지 않은 것은 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, st, mv = GUIDE["steps"], statics(), movers_at(0.0, 0.02, -40.0)
    pr = lambda f_, m: dict(kind="print", file=f"292-{f_}.stl", solid=m)      # noqa: E731
    sk = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)          # noqa: E731
    one = lambda n, z, c, o: _cyl(K.SKEWER_D / 2, z - n, z, o[0] + c[0], o[1] + c[1], n=32)      # noqa: E731
    return dict(turn=0, view=dict(az=-24, el=16, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("back-wheel", mv["바퀴 뒤 장"]), *(sk(SK_W, "바퀴 뒤 장", one(SK_W, ZD1, c, W0)) for c in J3), pr("front-wheel", mv["바퀴 앞 장"])]),
        dict(text=T[2], add=[pr("base", st["받침판"]), pr("back-arm", mv["뒤 다리"]), *(sk(SK_A, "뒤 다리", one(SK_A, ZB1, c, F0)) for c in AJ)]),
        dict(text=T[3], add=[pr("front-arm", mv["앞 다리"])]),
        dict(text=T[4], add=[pr("cover", st["덮개"]), pr("pendulum", mv["진자"]), pr("crank", mv["손잡이"])]),
        dict(text=T[5], add=[sk(SK_CR, "받침판 뒤 아래 홈", st["손잡이 빗장"]), sk(SK_PE, "받침판 뒤 위 홈", st["진자 빗장"])]),
        dict(text=T[6], add=[sk(SK_PEG, h, st[f"받침 꼬치 {h}"]) for h in PEGS]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
