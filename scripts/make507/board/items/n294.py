# 294 원통 탈진기(원통과 바퀴 전체) — 출력만으로 만들기
# 옆의 손잡이가 긴 팔과 이음 막대로 원통(반쯤 깎인 껍질)의 짧은 귀를 밀어 좌우로 돌리고(굳은 이음. 50 뉴턴으로 밀어도 원통에는 지레 비만큼 줄어 이와 껍질이 버팀), 이 12개 바퀴의 쐐기 이가 껍질의 바깥과 안에 번갈아 얹힌다. 한 번 오갈 때 쐐기 비탈이 두 입술을 한 번씩 밀고, 바퀴는 시계 방향으로 이 하나씩 간다.
# 원본(src/mm507/models/m294.ts, kit/k294.ts, docs/mm507-sheets/294.md)과 다르게 한 것(까닭은 GUIDE.simplify): 원통을 손잡이와 이음 막대로 돌림(스스로 가지 않음, 돌림추 바퀴 없음), 태엽통 대신 추와 실, 흔드는 각을 줄이고 이와 기둥을 한 평면에 둠(기둥이 지나는 깊은 통로가 없음),
#   쐐기 비탈을 가파르게, 껍질과 이를 두껍게, 바퀴살 여섯, 벽과 살창 덮개. 이 12개, 이 하나 30도, 껍질이 반 바퀴쯤, 이 끝의 반지름과 원통 자리의 비는 원본에 가깝게.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 바퀴 각과 원통 각은 반시계가 +.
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

NO = 294
NAME = "원통 탈진기"
MODEL = "m294"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k294.ts K294) ═════════════════
OR_RP, OR_RH, OR_RO, OR_RI, OR_SHELL, OR_AMP = 0.9845, 1.0615, 0.1265, 0.1045, 192.0, 110.0      # 이 끝, 비탈 끝의 반지름, 원통 바깥·안 반지름, 껍질의 각, 흔들리는 각
OR_CD = 1.023                                         # 바퀴 축에서 원통 축까지
OR_DROP, OR_PUSH = (2.378, 7.973), (10.05, 9.59)      # 툭 떨어지는 각 둘, 충격 둘에서 바퀴가 가는 각

# ═════════════════ 바퀴와 원통 ═════════════════
NT, PIT = 12, 30.0                                    # 이 수, 이 하나의 각
RP = 68.5                                             # 이 끝(바퀴 축에서)
U = RP / OR_RP                                        # 원본 1 단위의 mm
SLOPE, TH = 44.0, 6.1                                 # 비탈이 둘레 쪽과 이루는 각(어디서나 같음), 비탈의 폭(바퀴 각)
RH = RP * math.exp(math.tan(SLOPE * math.pi / 180) * TH * math.pi / 180)      # 비탈 끝의 반지름
RO, RI = 13.5, 8.6                                    # 껍질의 바깥, 안 반지름
SPAN = 190.0                                          # 껍질의 각
CD = 71.1                                             # 바퀴 축에서 원통 축까지
STEM, STEM_W, NECK_R, CLAW = 5.2, 6.7, 57.0, 1.6      # 기둥 가운데가 이 끝에서 비켜난 각, 폭, 폭을 재는 반지름, 이 끝 밑의 깎임
R_LIP, R_NOSE = 0.8, 0.6                              # 입술과 이의 볼록한 모서리 둥글림
RIM1, RIM0 = 59.0, 52.0                               # 바퀴 테의 바깥, 안 반지름
W = (0.0, 88.8)
C = (0.0, W[1] + CD)
AMP = 44.0                                            # 멈춤까지 도는 각(한쪽)
RD, RF = 13.0, 14.8                                   # 실이 감기는 홈 바닥, 감개 턱의 반지름

# ═════════════════ 앞뒤(뒤판 앞면이 0) ═════════════════
ZB = 5.2                                              # 받침판 두께
ZW0 = 5.9                                             # 감개와 원통의 뒷면
ZS1, ZS2, ZL = 9.6, 13.5, 15.6                        # 되감는 실, 추의 실의 앞뒤 자리, 추의 실이 팔을 넘는 앞뒤 자리(추 통이 뒤판에 안 닿게 조금 앞)
ZT0, ZT1 = 14.9, 19.7                                 # 바퀴의 판과 이
ZG = 13.6                                             # 원통 바닥(뒤 마개)의 앞면
ZC0, ZC1 = 22.4, 31.7                                 # 덮개. 앞면이 손잡이 앞 끝보다 28.2 뒤: 손가락(끝 15 mm)과 13.2 떨어짐
ZR0, ZARM, ZQ, ZA, ZK = 32.6, 44.0, 52.9, 58.7, 60.0      # 손잡이의 뒷면, 손가락이 쥐는 데의 뒤 끝, 손잡이 꼬치, 축의 앞 끝, 손잡이의 앞 끝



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


def sector(r, a0, a1, c=(0.0, 0.0)):
    return Polygon([c, *(pol(r, a, c) for a in np.linspace(a0, a1, max(3, int(abs(a1 - a0) / 2) + 1)))])


# ═════════════════ 바퀴 윤곽(바퀴 축이 원점) ═════════════════
@lru_cache(None)
def tooth():
    """이 하나(이 끝 P 가 90도 자리). 비탈은 어디서나 둘레 쪽과 SLOPE 도를 이루는 곡선, 굽은 곧게 내려오고 이 끝 밑은 안쪽으로 깎여 껍질이 지나감"""
    a = np.linspace(0, TH, 30)
    s = [pol(RP * math.exp(math.tan(SLOPE * DEG) * t * DEG), 90 + t) for t in a]
    c, w = 90 + STEM, STEM_W / 2 / NECK_R / DEG
    g = Polygon([*s, pol(RP - 1.0, 90 + TH), pol(RP - 5, c + w), pol(RIM0 + 3, c + 1.6 * w), pol(RIM0 + 3, c - 1.6 * w), pol(RP - 5, c - w), pol(RP - 1 - CLAW, 90.9)]).buffer(0)
    g = g.buffer(-R_NOSE, 24).buffer(R_NOSE, 24)
    return big(g.buffer(2.0, 24).buffer(-2.0, 24)).simplify(0.002)


@lru_cache(None)
def teeth():
    return [rot(tooth(), PIT * k) for k in range(NT)]


@lru_cache(None)
def wheel_plan():
    rim = circ(RIM1, n=360).difference(circ(RIM0, n=360))
    arms = [rot(box(-4.0, 0, 4.0, RIM0 + 2), 90 + STEM - 90 + 60 * k) for k in range(6)]
    g = unary_union([rim, circ(RF + 0.4, n=180), *arms, *teeth()])
    g = unary_union([g, X.fillet(g, 3.0)])
    return big(g.difference(circ(K.TURN_D / 2, n=64))).simplify(0.004)


# ═════════════════ 원통 윤곽(원통 축이 원점, 가운데 있을 때 껍질이 0~180도로 위를 덮음) ═════════════════
@lru_cache(None)
def arc(a0, a1, r0=RI, r1=RO, r=R_LIP):
    g = circ(r1, n=360).difference(circ(r0, n=360)).intersection(sector(40.0, a0, a1))
    return g.buffer(-r, 24).buffer(r, 24)


PAD_O, BEVEL = 17.0, 42.0                             # 출구 입술의 살은 이가 안 닿는 바깥쪽으로 여기까지 두꺼움, 입구 입술의 끝면이 기운 각


@lru_cache(None)
def shell():
    """이가 닿는 높이의 껍질. 이가 얹히고 비탈이 미는 면(출구 입술의 안쪽, 입구 입술의 바깥쪽)은 둥근 원통 그대로이고, 그 반대쪽만 두꺼움"""
    out = Polygon([pol(RI + 1.0, 0.0), pol(RO, 0.0), pol(PAD_O, 5.0), *(pol(PAD_O, t) for t in range(10, 41, 5)), pol(RO - 0.5, 58.0), pol(RI + 1.0, 58.0)])
    t = pol(RO, SPAN)
    u = pol(1.0, BEVEL)
    cut = Polygon([t, (t[0] + 11 * u[0], t[1] + 11 * u[1]), (t[0] + 11 * u[0], t[1] - 30), (t[0] - 5, t[1] - 30), (t[0] - 5, t[1])])      # 입구 입술의 안쪽 모서리를 비스듬히 물림(원본의 비스듬한 입술)
    g = unary_union([circ(RO, n=360).difference(circ(RI, n=360)).intersection(sector(40.0, 0, SPAN)), out]).difference(cut)
    g = big(g.buffer(-R_LIP, 24).buffer(R_LIP, 24))
    return big(g.buffer(2.0, 24).buffer(-2.0, 24)).simplify(0.002)


LUG_W, LUG_T = 9.0, 22.0                              # 멈춤 혹의 폭, 끝의 반지름


@lru_cache(None)
def lug_plan(top=LUG_T):
    return box(-LUG_W / 2, RO - 1.5, LUG_W / 2, top)


@lru_cache(None)
def cyl_plan():
    """이가 닿는 높이의 원통 단면: 껍질과 멈춤 혹"""
    g = unary_union([shell(), lug_plan()])
    return big(unary_union([g, X.fillet(g, 2.0)])).simplify(0.002)


# ═════════════════ 물려 가는 길(닿는 윤곽끼리 실제로 밀어 풂) ═════════════════
class Mesh2:
    """바퀴와 껍질의 윤곽이 저마다 둘레로 e(껍질은 ea) 통통하고 원통 축이 d 만큼 어긋났을 때의 물림"""

    def __init__(self, e=0.0, d=(0.0, 0.0), ea=None):
        self.w = wheel_plan().buffer(e) if e else wheel_plan()
        self.w = self.w.difference(circ(RIM1 - 2.0, n=64)).intersection(sector(120.0, 28.0, 157.0)).simplify(0.003)      # 원통 둘레의 이만(바퀴 각은 이 하나로 나눈 나머지로 봄)
        self.g, self.d = shell().simplify(0.003).buffer(e if ea is None else ea), d
        shapely.prepare(self.w)

    def at(self, psi):
        return shift(rot(self.g, psi), (self.d[0], CD + self.d[1]))

    def hit(self, phi, at):
        h = rot(at, -((phi + 15.0) % PIT - 15.0))
        return self.w.intersects(h) and self.w.intersection(h).area > 1e-7

    def drive(self, psis, phi=None, way=-1):
        """원통 각이 psis 를 차례로 지나는 동안의 바퀴 각들. 바퀴는 way 쪽으로 늘 밀리다가 껍질에 닿으면 멈추고, 껍질이 밀면 물러남. 끼거나 풀려 달아나면 (까닭, 그때까지)"""
        out = []
        if phi is None:
            a = self.at(psis[0])
            phi = next((float(u) for u in np.arange(0.0, PIT, 0.2) if not self.hit(u, a)), None)
            if phi is None:
                return "들어갈 틈이 없음", out
        for psi in psis:
            a = self.at(psi)
            if self.hit(phi, a):
                s, step = -way, 0.1
                hi = next((k * step for k in range(1, 100) if not self.hit(phi + s * k * step, a)), None)
                if hi is None:
                    return f"원통 {psi:.1f}도에서 낌", out
                lo = hi - step
                for _ in range(11):
                    m = (lo + hi) / 2
                    lo, hi = (m, hi) if self.hit(phi + s * m, a) else (lo, m)
                phi += s * hi
            else:
                k = 1
                while not self.hit(phi + way * 0.4 * k, a):
                    k += 1
                    if k > 1.05 * PIT / 0.4:
                        return f"원통 {psi:.1f}도에서 풀려 달아남", out
                lo, hi = 0.4 * (k - 1), 0.4 * k
                for _ in range(13):
                    m = (lo + hi) / 2
                    lo, hi = (lo, m) if self.hit(phi + way * m, a) else (m, hi)
                phi += way * lo
            out.append(phi)
        return "", out


def sway(lo, hi, n=2, step=1.0):
    """원통을 hi 에서 lo 까지 갔다가 되돌아오기를 n 번"""
    up = np.linspace(lo, hi, int(round((hi - lo) / step)) + 1)
    return np.concatenate([np.concatenate([up[:0:-1], up[:-1]]) for _ in range(n)] + [[hi]])


def lap(e=0.0, d=(0.0, 0.0), amp=(AMP, AMP), way=-1, step=1.0, ea=None):
    """왕복 두 번 가운데 뒤 한 번: dict(나아간 각, 뒤로 간 각의 합, 툭 떨어지는 (각, 그때의 원통 각) 둘(시계로 돌 때, 반시계로 돌 때), 원통 각과 바퀴 각). 안 되면 까닭 글"""
    ps = sway(-amp[0], amp[1], 2, step)
    why, f = Mesh2(e, d, ea).drive(ps, way=way)
    if why:
        return why
    n = (len(ps) - 1) // 2
    p, q = ps[n:], np.array(f[n:]) * way
    s, h = np.diff(q), n // 2
    drop = [(float(s[i].max()), float(p[i][s[i].argmax()])) for i in (slice(0, h), slice(h, n))]
    return dict(go=float(q[-1] - q[0]), back=float(-np.minimum(s, 0).sum()), drop=drop, psi=p, phi=np.array(f[n:]))


# ═════════════════ 받침과 덮개의 치수 ═════════════════
CL = 0.62                                             # 도는 자리의 틈(한쪽): 구멍과 기둥, 손잡이 축과 덮개 구멍
PR, ZP1, PTIP = 6.5, 12.6, 5.1                        # 원통의 뒤 기둥: 반지름, 곧은 데의 끝, 앞 끝의 반지름
P = (-60.0, 160.0)                                    # 흔들 축(손잡이가 달린 지레)의 가운데
RK, RC = 60.0, 15.0                                   # 흔들 축의 팔(긴 쪽)과 원통의 귀(짧은 쪽)의 길이. 긴 팔이 짧은 귀를 밀어 손의 돌림힘이 원통에는 이 비로 줄어 감
LKC = 1.0                                             # 이음 막대의 뒤쪽 모서리를 45도로 깎은 크기
PIN, PH = 3.2, 3.82                                   # 이음 막대의 핀과 그 구멍의 반지름
EAR1, LK0, LK1, LKW, ZPIN = 10.0, 10.2, 12.65, 6.6, 5.75      # 팔과 귀의 앞면, 이음 막대의 앞뒤, 반폭, 핀의 뒤 끝
RFH, ZCH, FLAT = 16.4, 19.0, 11.2                     # 흔들 축 밑동의 반지름, 그것이 끝나는 자리, 축의 앞쪽을 깎은 두 납작한 면까지(손잡이가 헛돌지 않게)
EAR_M, LINK_M = 1.2, 1.2                                # 벽과 귀, 벽과 이음 막대의 틈
RFL, ZCONE = 16.0, 12.0                               # 원통 뒤 마개와 흔들 축 밑동의 반지름, 그 앞의 45도 비탈이 시작하는 자리
PR_H, PQ_H, ZP_L, ZP_M, ZP_H, PT_H = 11.5, 5.05, 9.6, 37.7, 42.1, 2.2                     # 흔들 축의 속 기둥: 뿌리와 앞 끝의 반지름, 가늘어지기 시작하고 끝나는 높이, 곧은 데의 끝, 뾰족한 끝의 반지름. 손잡이를 젖히는 힘을 혼자 다 받음(덮개 구멍에는 안 닿음)
ZSH = 21.8                                            # 껍질과 손잡이 축 턱의 앞 끝
SHAFT, SHO, SHC = 13.0, 16.0, 1.4                                 # 손잡이 축과 그 턱(덮개 뒤에 걸려 앞으로 못 빠짐)의 반지름, 덮개 구멍과의 틈
LB, BR = 22.5, 6.5                                    # 손잡이 가운데까지, 손잡이의 반지름
LEND = LB + BR                                        # 손잡이 축에서 손잡이 끝까지
HUB = 16.6                                            # 손잡이 허브의 반지름
XO, YB, YTOP = 80.6, 8.3, 187.9                       # 상자의 바깥쪽 반폭, 아래 끝, 위 끝
R_ROOM = RH + 1.0                                    # 바퀴가 도는 방의 반지름
WALL_T = 2.7                                          # 가장 얇은 벽
H_B = ["D1", "D2", "E1", "C13", "C14", "D13", "R1", "R2", "R14", "Q1", "Q14", "P15", "O15"]
SK_B, SK_W, SK_H, SK_P = 35, 30, 20, 30               # 받침 꼬치, 바퀴 축 꼬치, 되감기 손잡이, 손잡이 꼬치
LUG_X, LUG_R, LUG_Y = 99.0, 6.0, 145.8                # 실이 넘어가는 팔: 실이 내려오는 자리, 둥근 끝, 팔 윗면의 높이
BAR, GAP, SPOKE = 2.4, 6.2, 2.7                       # 덮개의 둥근 살 폭과 틈, 방사 살 폭
OUTLINE = Polygon([(-XO, YB), (XO, YB), (XO, 158.0), (42.0, YTOP), (-70.0, YTOP), (-87.0, 172.0), (-87.0, 124.0), (-XO, 117.6)])
EYE = X.model_eye((1.3, 2.9, 4.9), (0.0, 2.323, 0.055), (C[0], C[1], (ZT0 + ZT1) / 2), U)      # 원본을 처음 볼 때의 눈

# ═════════════════ 추 ═════════════════
COINS, COIN_G = 5, 5.42                              # 100원 동전 수, 하나의 g
CUP_RI, CUP_RO, CUP_F, CUP_H = 12.6, 14.8, 2.4, 20.0  # 추 통의 안 반지름, 바깥 반지름, 바닥, 높이
LOOP = 8.0                                            # 추 통 위로 실이 모이는 높이
CUP_TOP = LUG_Y - 2 * LUG_R - 13.0 - CUP_H            # 다 감았을 때 추 통의 밑면 높이
CUP_LOW = K.BASE_TOP                                  # 추가 바닥에 닿음
THR_D = 0.5                                           # 실의 굵기
R_EFF = RD + THR_D                                    # 실이 두 겹까지 감길 때의 감개 반지름(평균)
KNOT_R, KNOT_ASM = 8.2, -20.0                         # 매듭 자리의 반지름, 처음 자세에서의 각


# ═════════════════ 입체(조립 좌표) ═════════════════
def tf(m, ex, ey, ez, o=(0.0, 0.0, 0.0)):
    """입체의 세 축이 ex, ey, ez 로, 원점이 o 로"""
    return m.transform([[float(ex[i]), float(ey[i]), float(ez[i]), float(o[i])] for i in range(3)])


def tear(r, up=1.0):
    """위(+세로, up 이 -1 이면 아래)가 45도로 뾰족한 구멍"""
    q = r / math.sqrt(2)
    return affinity.scale(unary_union([circ(r, n=64), Polygon([(-q, q), (0, 2 * q), (q, q), (0, 0)])]), 1.0, up, origin=(0, 0))


def along_x(shape_yz, x0, x1, o=(0.0, 0.0, 0.0)):
    """(세로, 앞뒤) 평면 모양을 가로로 민 것"""
    return tf(K.prism(shape_yz, x0, x1), (0, 1, 0), (0, 0, 1), (1, 0, 0), o)


def lathe(pts, c=(0.0, 0.0), n=180):
    """[(반지름, 높이)] 를 돌린 것"""
    return mf.Manifold.revolve(mf.CrossSection([[(float(a), float(b)) for a, b in pts]], mf.FillRule.NonZero), n).translate((c[0], c[1], 0.0))


@lru_cache(None)
def path0():
    return lap(step=0.5)


def knot_a():
    return KNOT_ASM - float(path0()["phi"][0])


@lru_cache(None)
def mark_plan():
    """이 하나(번호 0) 밑의 테에 뚫린 둥근 구멍. 눈금으로 씀"""
    return circ(2.2, pol((RIM0 + RIM1) / 2, 90.0 + STEM))


@lru_cache(None)
def wheel_local():
    """바퀴 축이 원점, 앞뒤는 조립한 그대로"""
    h = RF - RD
    m = K.prism(wheel_plan(), ZT0, ZT1)
    m = m + lathe([(1.0, ZW0), (RF, ZW0), (RF, ZS1 - h), (RD, ZS1), (RF, ZS1 + h), (RF, ZS2 - h), (RD, ZS2), (RF, ZS2 + h), (RF, ZT0 + 0.5), (1.0, ZT0 + 0.5)])
    m = m - K.prism(circ(K.TURN_D / 2, n=64), 0, 60) - K.prism(circ(2.8, pol(KNOT_R, knot_a())), 0.0, ZS2 + 2.0)
    d = Polygon([(-1.4, -0.3), (0, -1.7), (1.4, -0.3), (1.4, 0.2), (0, 1.6), (-1.4, 0.2)])      # 실 구멍(옆 꼭짓점이 홈의 골과 같은 높이면 STL 에서 면 넷이 한 모서리에 모임)
    for z, y in ((ZS1, -1.2), (ZS2, 1.2)):             # 두 구멍을 옆으로 어긋나게: 사이의 살을 두껍게
        m = m - along_x(d, KNOT_R, RF + 1, (0, y, z)).rotate((0, 0, knot_a()))
    return m - K.prism(mark_plan(), 0, 60)


def wheel_asm(phi):
    return wheel_local().rotate((0, 0, phi)).translate((W[0], W[1], 0))


BORE = [(ZW0 - 1.0, PR + CL + 3.0), (ZW0, PR + CL + 2.0), (ZW0 + 2.0, PR + CL), (ZG + 3.0, PR + CL)]      # 원통의 구멍 [(높이, 반지름)]: 바닥을 꿰뚫음
ZWH = 6.3                                             # 흔들 축의 뒷면(속 기둥의 뿌리 둥글림을 피함)
BORE_H = [(ZWH - 1.0, PR_H + CL + 2.5), (ZWH, PR_H + CL + 1.55), (ZWH + 0.7, PR_H + CL + 0.87), (ZWH + 1.3, PR_H + CL + 0.35), (ZWH + 2.5, PR_H + CL), (ZP_L, PR_H + CL), (ZP_M, PQ_H + CL), (ZP_H + 0.6, PQ_H + CL), (ZP_H + 0.6 + PQ_H + CL - 0.3, 0.3)]      # 흔들 축의 구멍


VOID_R = 0.6                                          # 원통과 흔들 축의 속 기둥 밑에서 낸 가는 구멍: 구멍마다 벽이 둘려 속까지 꽉 참 [(축에서, 수, 꼭대기 높이)]
VOID_C = [*((11.2, 11.8, t, 20.0, VOID_R) for t in (17.8, 35.0)), *((11.05, 11.6, t, 20.0, 0.43) for t in (109.0, 124.5, 140.0, 155.5)), *((10.6, 11.85, t, 13.6, 0.43) for t in (1.0, 170.9))]      # 원통의 껍질에 뒤에서 낸 가는 구멍 [(축에서, 뒤 끝에서는 축에서, 각, 꼭대기 높이, 반지름)]: 구멍마다 벽이 둘려 껍질과 그 밑 바닥의 속이 벽만으로 꽉 참(마지막 둘은 바닥에만). 뒤 끝은 구멍 입구의 비탈을 비켜 바깥에서 비스듬히 시작
ROOT_A, ROOT_B = 1.5, 1.3                             # 껍질 뿌리의 둥글림: 옆으로, 높이로(이의 뒷면 높이에서 끝남)
FOOT_A, FOOT_B = 1.1, 2.2                             # 이음 막대 자리로 파낸 바닥의 모서리 둥글림: 옆으로, 높이로


def bore_cut(b):
    return lathe([(0.0, b[0][0]), *((r, z) for z, r in b), (0.0, b[-1][0])])


@lru_cache(None)
def cyl_local():
    """원통: 뒤 마개, 이음 막대의 핀이 드는 귀, 껍질, 멈춤 혹이 한 몸. 원통 축이 원점, 가운데 있을 때"""
    m = lathe([(1.0, ZW0), (RFL, ZW0), (RFL, ZG), (1.0, ZG)]) + K.prism(ear_plan(), ZW0, EAR1)
    z0 = ZCONE                                        # 뒤 마개의 앞쪽에서부터 45도로 넓어지는 원뿔 속에만: 혹과 두꺼운 입술의 밑이 뜨지 않음
    cone = lathe([(0.0, z0 + 0.3), (RO, z0 + 0.3), (RO + ZSH - z0 - 0.3, ZSH), (0.0, ZSH)])
    m = m + ((K.prism(cyl_plan().simplify(0.01), ZG - 0.1, ZSH) + K.prism(shell().difference(circ(RO - 0.5)), z0, ZG + 0.23)) ^ cone)
    m = m + (K.prism(box(-LUG_W / 2, RO - 0.5, LUG_W / 2, LUG_T), 7.0, ZSH) ^ lathe([(0.0, 7.0), (RFL, 7.0), (RFL + ZSH - 7.0, ZSH), (0.0, ZSH)]))      # 멈춤 혹: 뒤 마개의 옆에서부터 45도로 나와 두꺼움
    floor = circ(RO + ZG - ZCONE - 0.35, n=180).difference(pocket().buffer(0.02))      # 두꺼운 입술 밑의 비탈 안쪽까지
    for k in range(13):                               # 껍질의 뿌리를 0.1 mm 층으로 둥글림(바닥이 있는 데만)
        z = ZG + ROOT_B * k / 13
        g = shell().buffer(ROOT_A * (1 - math.sqrt(1 - (1 - (k + 0.5) / 13) ** 2)), 24).intersection(floor)
        g = big(g.buffer(-0.03).buffer(0.03)).simplify(0.02)
        m = m + K.prism(g, z - 0.05 - 0.003 * k, z + ROOT_B / 13)
    for r, r1, t, z, e in VOID_C:
        m = m - (lathe([(0.0, 8.05), (e, 8.05), (e, z - e), (0.0, z)], pol(r, t), 16) + mf.Manifold.batch_hull([K.prism(circ(e, pol(r1, t), 16), ZW0 - 1.0, ZW0 + 0.1), K.prism(circ(e - 0.02, pol(r, t), 24), 8.0, 8.1)]))
    solid = circ(RFL, n=360).difference(unary_union([pocket(), circ(PR + CL, n=360)]))
    m = m - K.prism(pocket(), EAR1 + FOOT_B, ZT0 - 0.4)
    for k in range(8):                                # 파낸 자리의 바닥 모서리도 둥글림(이음 막대가 스치지 않는 만큼)
        z, h = EAR1 + FOOT_B * k / 8, FOOT_B / 8
        g = pocket().difference(solid.buffer(FOOT_A * (1 - math.sqrt(1 - (1 - (k + 0.5) / 8) ** 2)), 24)).buffer(-0.02).buffer(0.02)
        m = m - K.prism(g.simplify(0.01), z, z + h + 0.01)
    m = m - pin_hole(pol(RC, link0()[0]))
    return (m - bore_cut(BORE)).simplify(0.006)


@lru_cache(None)
def hpul_local():
    """흔들 축: 뒤쪽에 이음 막대를 미는 긴 팔이 달린 축. 가운데가 원점, 원통이 가운데일 때"""
    a = link0()[0]
    m = lathe([(0.0, ZWH), (RFH, ZWH), (RFH, ZCH), (SHO, ZCH + RFH - SHO), (SHO, ZSH), (SHAFT, ZSH), (SHAFT, ZA - 2.0), (SHAFT - 2.0, ZA), (0.0, ZA)]) + K.prism(rock_plan(), ZWH, EAR1)
    for s in (-1, 1):
        m = m - K.prism(box(FLAT, -30, 40, 30) if s > 0 else box(-40, -30, -FLAT, 30), ZR0 - 0.3, 99)
    return m - bore_cut(BORE_H) - pin_hole(pol(RK, a)) - tf(K.prism(tear(K.FIT_D / 2), -20, 20), (0, 1, 0), (0, 0, 1), (1, 0, 0), (0, 0, ZQ))


@lru_cache(None)
def knob_local():
    """손잡이: 축에 끼우는 물방울 꼴 덩이와 앞으로 나온 끝. 위로 세워 그림"""
    g = unary_union([circ(HUB, n=180), circ(BR, (0, LB))]).convex_hull
    hole = lathe([(0.0, 0.0), (SHAFT + 0.2, 0.0), (SHAFT + 0.2, ZA - 1.8), (SHAFT - 0.8, ZA - 0.8), (SHAFT - 0.8, ZK + 1), (0.0, ZK + 1)]) ^ K.prism(box(-FLAT - 0.2, -30, FLAT + 0.2, 30), 0, 99)
    return (K.prism(g, ZR0, ZK) - hole - tf(K.prism(tear(K.FIT_D / 2), -30, 30), (0, 1, 0), (0, 0, 1), (1, 0, 0), (0, 0, ZQ))).simplify(0.01)


def kpin_local():
    return tf(K.prism(circ(K.SKEWER_D / 2, n=32), -SK_P / 2, SK_P / 2), (0, 1, 0), (0, 0, 1), (1, 0, 0), (0, 0, ZQ))


def turn(m, psi, c=C):
    return m.rotate((0, 0, psi)).translate((c[0], c[1], 0.0))


@lru_cache(None)
def link0():
    """원통이 가운데일 때 팔과 귀가 이음 막대와 직각: (그때 두 팔의 각, 이음 막대의 길이)"""
    a = math.degrees(math.atan2(C[1] - P[1], C[0] - P[0])) - math.degrees(math.acos((RK - RC) / math.dist(P, C)))
    return a, math.dist(pol(RK, a, P), pol(RC, a, C))


@lru_cache(None)
def rock(psi):
    """원통이 psi 만큼 돌 때 흔들 축이 도는 각"""
    a, L = link0()
    q = np.array(pol(RC, a + psi, C)) - np.array(P)
    r = float(np.hypot(*q))
    return math.degrees(math.atan2(q[1], q[0]) - math.acos((RK * RK + r * r - L * L) / (2 * RK * r))) - a


def link_ends(psi):
    """이음 막대의 두 핀: (흔들 축 쪽, 원통 쪽)"""
    a = link0()[0]
    return np.array(pol(RK, a + rock(psi), P)), np.array(pol(RC, a + psi, C))


def link_arms(psi):
    """이음 막대의 힘이 흔들 축과 원통을 돌리는 팔 길이: (흔들 축 쪽, 원통 쪽, 막대의 쪽)"""
    p, q = link_ends(psi)
    u = (q - p) / np.hypot(*(q - p))
    return *(abs(u[0] * (c[1] - p[1]) - u[1] * (c[0] - p[0])) for c in (P, C)), u


SWING = [float(v) for v in np.arange(-50.4, 50.5, 1.8)]      # 멈춤이 틈과 뽑기 오차로 밀리는 데까지


def to_link(g, v, back=False):
    """이음 막대에서 본 평면(핀이 (0, 0) 과 +x 쪽)으로 옮김. back 이면 거꾸로"""
    p, q = link_ends(v)
    t = math.degrees(math.atan2(q[1] - p[1], q[0] - p[0]))
    return shift(rot(g, t), tuple(p)) if back else rot(shift(g, (-p[0], -p[1])), -t)


@lru_cache(None)
def link_flat():
    """이음 막대의 평면: 원통 기둥이 스치는 데를 파고, 그만큼 맞은편을 넓힘"""
    L = link0()[1]
    post = unary_union([to_link(circ(PR + 0.9, C), v) for v in SWING])
    s = 1.0 if post.centroid.y > 0 else -1.0
    bar = LineString([(0.0, 0.0), (L, 0.0)]).buffer(LKW)
    cut = bar.intersection(post)
    if cut.is_empty:
        return bar
    x0, _, x1, _ = cut.bounds
    y = max(abs(v) for v in (LKW - (cut.bounds[3] - cut.bounds[1]), 0.0))
    add = LineString([(max(x0, 0.0), -s * (LKW - y)), (min(x1, L), -s * (LKW - y))]).buffer(LKW)
    half = lambda g: shapely.affinity.rotate(g, 180, origin=(L / 2, 0))        # noqa: E731
    g = unary_union([bar, add, half(add)]).convex_hull.difference(post).difference(half(post))      # 두 끝을 바꿔 끼워도 같은 꼴
    return big(g).buffer(-2.0).buffer(4.0).buffer(-2.0).simplify(0.01)


def link_plan(psi, r=0.0):
    return to_link(link_flat(), psi, True).buffer(r)




@lru_cache(None)
def pocket():
    """이음 막대가 지나는 자리(원통에서 본 것): 원통 뒤 마개를 이만큼 파냄. 껍질이 없는 쪽임"""
    p = unary_union([rot(shift(link_plan(v, 0.8), (-C[0], -C[1])), -v) for v in SWING]).difference(shell().buffer(0.3))
    ring = circ(RFL, n=360).difference(circ(PR + CL, n=360))
    return unary_union([p, ring.difference(ring.difference(p).buffer(-1.05).buffer(1.05)).buffer(-0.05).buffer(0.06)]).simplify(0.01)      # 남는 살의 뾰족한 모서리도 걷음


@lru_cache(None)
def ear_plan():
    a = link0()[0]
    return unary_union([circ(9.5), circ(PH + 2.6, pol(RC, a))]).convex_hull


@lru_cache(None)
def rock_plan():
    a = link0()[0]
    return unary_union([circ(RFH - 2.0), circ(PH + 3.2, pol(RK, a))]).convex_hull


def pin_prof(f=0.9):
    """이음 막대 핀의 뿌리: 반지름 f 의 둥글림 [(반지름, 막대 뒷면에서 뒤로 나온 거리)]"""
    return [(PIN + f * (1 - math.cos(t * DEG)), f * (1 - math.sin(t * DEG))) for t in range(90, -1, -15)]


def pin_hole(v):
    """핀이 드는 구멍: 앞 끝은 핀 뿌리의 둥글림을 비키게 넓어짐"""
    return lathe([(0.0, 0.0), (PH, 0.0), (PH, EAR1 - 0.55), (PH + 0.65, EAR1 + 0.1), (PH + 0.65, EAR1 + 1.0), (0.0, EAR1 + 1.0)], v, 64)


@lru_cache(None)
def link_local():
    """이음 막대: 원통이 가운데일 때의 자리 그대로. 두 핀이 뒤로 나옴"""
    m = K.prism(link_plan(0.0), LK0 + LKC, LK1)
    for k in range(5):                                # 뒤쪽 모서리를 45도로 깎음: 원통 바닥의 둥글린 모서리를 비킴
        m = m + K.prism(link_plan(0.0).buffer(LKC * (k / 5 - 1)), LK0 + LKC * k / 5, LK0 + LKC * (k + 1) / 5 + 0.01)
    for v in link_ends(0.0):
        m = m + lathe([(0.0, ZPIN), (PIN - 0.5, ZPIN), (PIN, ZPIN + 0.5), *((r, LK0 - z) for r, z in pin_prof()[::-1]), (pin_prof()[0][0], LK0 + 0.1), (0.0, LK0 + 0.1)], v, 48)
    for v in link_ends(0.0):                           # 핀 가운데의 가는 구멍: 둘레에 벽이 찍혀 핀 속이 꽉 참
        m = m - K.prism(circ(VOID_R, v, 16), 0, LK1 + 1)
    return m


def link_asm(psi):
    a, b, c = link_ends(0.0), link_ends(psi), 0
    t = math.degrees(math.atan2(*(b[1] - b[0])[::-1]) - math.atan2(*(a[1] - a[0])[::-1]))
    return link_local().translate((-a[0][0], -a[0][1], 0)).rotate((0, 0, t)).translate((b[0][0], b[0][1], 0))


@lru_cache(None)
def thread_line():
    """추의 실이 감개 홈의 왼쪽 위에서 오른쪽 팔의 둥근 끝까지 곧게 가는 길: (감개에서 떠나는 점, 팔에 닿는 점, 그 길의 법선 각)"""
    c = np.array([LUG_X - LUG_R, LUG_Y - LUG_R])
    d = c - np.array(W)
    a = math.degrees(math.atan2(d[1], d[0]) + math.acos((RD - LUG_R) / np.hypot(*d)))
    return pol(RD, a, W), pol(LUG_R, a, tuple(c)), a


@lru_cache(None)
def room():
    """바퀴와 원통이 움직이는 방(벽 안쪽)의 평면. 멈춤 혹의 옆면이 AMP 에서 벽에 닿음"""
    sweep = unary_union([rot(box(-LUG_W / 2, 0, LUG_W / 2, LUG_T + 1.3), float(t)) for t in np.linspace(-AMP, AMP, 89)]).buffer(0.02)
    g = unary_union([circ(R_ROOM, W, 360), shift(unary_union([sweep, circ(PAD_O + 1.3, n=180)]), C), circ(RFL + 1.4, C), circ(RFH + 0.9, P),
                     *(shift(rot(ear_plan(), v), C).buffer(EAR_M) for v in SWING), *(shift(rot(rock_plan(), rock(v) + w), P).buffer(1.3) for v in SWING[::2] for w in (-3.0, 3.0)), *(link_plan(v, LINK_M) for v in SWING[::2])])
    wall = OUTLINE.difference(g).buffer(-1.2).buffer(1.2)      # 뾰족하고 얇은 살을 없앰
    return big(OUTLINE.buffer(5).difference(wall).intersection(g.buffer(4.0))).buffer(-0.02).buffer(0.02).simplify(0.004)


def slots():
    """실이 벽을 지나는 틈(앞이 트여 있어 실을 앞에서 넣음): (추의 실, 되감는 실)"""
    p, q, _ = thread_line()
    y = W[1] + RD
    return LineString([p, q]).buffer(1.6).intersection(box(40, 0, XO + 0.1, 200)), box(-XO - 1, y - 1.6, -40, y + 1.6)


@lru_cache(None)
def lug_asm():
    """오른쪽 벽 밖으로 나온 팔: 실이 45도 홈에 앉아 둥근 끝을 넘어 곧게 내려감"""
    c, h = (LUG_X - LUG_R, LUG_Y - LUG_R), 2.4
    p, q, a = thread_line()

    def body(r):                                      # 실의 길에서 r 만큼 바깥까지
        n = np.array(pol(1.0, a))
        t = np.array(q) + (np.array(p) - np.array(q)) * ((XO - 4.0 - q[0]) / (p[0] - q[0])) + r * n
        return unary_union([circ(LUG_R + r, c), Point(*t).buffer(0.01), Point(XO - 4.0, LUG_Y - 29.0).buffer(0.01)]).convex_hull
    s = [(0.0, h), (ZL - h, h), (ZL, 0.0), (ZL + h, h), (ZC0, h)]
    parts = [mf.Manifold.batch_hull([K.prism(body(r0), z0, z0 + 0.01), K.prism(body(r1), z1 - 0.01, z1)]) for (z0, r0), (z1, r1) in zip(s, s[1:])]
    return mf.Manifold.batch_boolean([*parts, K.prism(body(-0.02), 1.0, ZC0 - 0.5)], mf.OpType.Add)


SEAT = 0.4                                            # 받침 바닥에서 도는 것의 뒷면을 받치는 낮은 자리의 높이


def post_prof(r, z1, tip, f=2.4):
    """기둥의 옆모습 [(반지름, 높이)]: 뿌리는 반지름 f 의 둥글림"""
    z = ZB + SEAT
    return [*((r + f * (1 - math.cos(t * DEG)), z + f * (1 - math.sin(t * DEG))) for t in range(90, -1, -9)), (r, z1), (tip, z1 + r - tip)]


POST = post_prof(PR, ZP1, PTIP)
POST_H = [*post_prof(PR_H, ZP_L, PT_H, 3.2)[:-1], (PQ_H, ZP_M), (PQ_H, ZP_H), (PT_H, ZP_H + PQ_H - PT_H)]      # 원통과 흔들 축의 기둥

CORE_C = [(-1.0, 5.5), (ZB + SEAT, 5.5), (ZB + SEAT + 2.4, 3.1), (ZP1 - 2.0, 3.1), (ZP1 + 1.1, 0.0)]      # 두 기둥 속의 구멍 [(높이, 반지름)]: 벽 4겹이 안쪽에도 생겨 기둥이 더 참
VOIDS = [(0.0, 1, 29.5), (4.0, 6, 29.5), (8.0, 12, 13.5), (12.0, 18, 4.2), (16.0, 24, 4.2)]
ZONE = [(0.0, 17.8, 0.0, 4.2), (0.0, 9.8, 0.0, 13.5), (0.0, 5.8, 0.0, 29.5)]      # 그래서 속이 찬 것으로 볼 자리(공통 셈이 0.8 배로 침)


@lru_cache(None)
def base_asm():
    m = K.prism(OUTLINE, 0.0, ZB) + K.prism(OUTLINE.difference(room()), ZB - 0.1, ZC0)
    for c, p, h in ((C, POST, SEAT), (P, POST_H, SEAT + ZWH - ZW0)):
        m = m + lathe([(0, ZB - 0.1), (16.0, ZB - 0.1), (16.0, ZB + h), (0, ZB + h)], c) + lathe([(0, ZB - 0.05), (p[0][0], ZB - 0.05), *p, (0, p[-1][1])], c)
    m = m + K.prism(circ(14.2, W), ZB - 0.1, ZB + 0.4)
    m = m + (lug_asm() - K.prism(room(), ZB, 99))
    s1, s2 = slots()
    m = m - K.prism(s1, ZS2 - 2.6, 60) - K.prism(s2, ZS1 - 2.6, 60)
    for h in H_B:
        m = m - K.prism(circ(K.FIT_D / 2, K.hole(h), 64), -1, 60)
    m = m - lathe([(0.0, CORE_C[0][0]), *((r, z) for z, r in CORE_C)], C)
    m = m - mf.Manifold.batch_boolean([lathe([(0.0, -1.0), (VOID_R, -1.0), (VOID_R, z - VOID_R), (0.0, z)], pol(r, 360.0 * i / n, P), 16) for r, n, z in VOIDS for i in range(n)], mf.OpType.Add)
    return m - K.prism(circ(K.FIT_D / 2, W, 64), -1, 60)


@lru_cache(None)
def windows():
    """덮개 살창의 창들: 바퀴 축을 가운데로 한 둥근 살과 방사 살, 원통 안을 보는 창 둘"""
    near = shift(box(-17.0, -40.0, 17.0, 40.0), C).difference(circ(RIM1 + 0.6, W))      # 원통 둘레는 세로 살
    fix = unary_union([circ(SHAFT + SHC + 3.6, P), circ(19.0, W), *(circ(6.6, K.hole(h)) for h in H_B)])
    base = room().buffer(-1.0).intersection(OUTLINE.buffer(-WALL_T - 0.4)).difference(fix)
    g, out = base.difference(near.buffer(BAR + 0.4)), []

    def put(q):
        for p in getattr(q, "geoms", [q]):
            p = p.buffer(-1.5).buffer(1.5, 16)
            out.extend(v for v in getattr(p, "geoms", [p]) if v.area > 14.0)
    for k in range(13):
        r = RIM1 - 2.0 - GAP - (6 - k) * (BAR + GAP)
        if r < 6.0:
            continue
        n = NT / 2 if r < 24 else NT if r < 60 else 2 * NT
        q = circ(r + GAP, W, 360).difference(circ(r, W, 360)).intersection(g)
        put(q.difference(unary_union([LineString([W, pol(r + GAP + 1, 90 + 360 / n * i, W)]).buffer(SPOKE / 2) for i in range(int(n))])))
    for x in (-16.0, -7.4, 1.2, 9.8):
        put(base.intersection(near).intersection(box(x, C[1] + -60, x + GAP, 300)))
    return out


def bores():
    return unary_union([circ(K.FIT_D / 2, K.hole(h), 64) for h in H_B] + [circ(K.FIT_D / 2, W, 64), circ(SHAFT + SHC, P, 96)])


@lru_cache(None)
def cover_asm():
    m = K.prism(OUTLINE.difference(bores()), ZC0, ZC1)
    k = (EYE[2] - ZC1) / (EYE[2] - ZC0)               # 창의 벽이 원본의 눈 자리를 향함(창이 앞에서 k 배)
    cut = [mf.Manifold.extrude(mf.CrossSection([[(x - EYE[0], y - EYE[1]) for x, y in p.exterior.coords[:-1]]], mf.FillRule.NonZero), ZC1 - ZC0, 0, 0.0, (k, k)).translate((EYE[0], EYE[1], ZC0)) for p in windows()]
    m = m - mf.Manifold.batch_boolean(cut, mf.OpType.Add)
    ring = circ(18.0, W).difference(circ(K.FIT_D / 2 + 0.6, W, 64))      # 바퀴가 앞으로 밀리면 닿는 낮은 고리
    return m + K.prism(ring, ZT1 + 0.6, ZC0 + 0.5)


def cover_fe():
    """덮개의 살을 손끝 50 뉴턴으로 뒤로 누를 때(공통 판 셈). 벽에는 얹히기만 하고 꼬치가 붙듦"""
    wall = OUTLINE.difference(room())
    holes = [*windows(), Polygon(circ(K.FIT_D / 2, W, 64).exterior), Polygon(circ(SHAFT + SHC, P, 96).exterior)]
    pins = [("받침", Point(*K.hole(h)), 1.5) for h in H_B]
    return XP.worst_poke(OUTLINE, holes, ZC1 - ZC0, [("얹힘", wall.buffer(0.0)), *pins])


@lru_cache(None)
def cup_local():
    """추 통: 바닥 가운데가 원점, 위가 +z"""
    m = K.prism(circ(CUP_RO), 0, CUP_H) - K.prism(circ(CUP_RI), CUP_F, 99)
    d = Polygon([(-1.6, 0), (0, -1.6), (1.6, 0), (0, 1.6)])
    return m - along_x(d, -40, 40, (0, 0, CUP_H - 4.0))


def cup_asm(y):
    """추 통의 밑면 높이가 y 일 때"""
    return cup_local().rotate((-90, 0, 0)).translate((LUG_X, y, ZL))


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


def cup_y(i):
    q = path0()["phi"]
    return CUP_TOP - (float(q[0]) - float(q[i])) * DEG * R_EFF


def movers(i):
    """i: 한 왕복의 걸음. 추는 바퀴가 돈 만큼 내려옴"""
    psi, phi = float(path0()["psi"][i]), float(path0()["phi"][i])
    return {"바퀴": wheel_asm(phi), "원통": turn(cyl_local(), psi), "흔들 축": turn(hpul_local(), rock(psi), P), "이음 막대": link_asm(psi), "손잡이": turn(knob_local(), rock(psi), P), "손잡이 꼬치": turn(kpin_local(), rock(psi), P), "추 통": cup_asm(cup_y(i))}


NSTEP = len(sway(-AMP, AMP, 1, 0.5)) - 1
TOOTH_MM = PIT * DEG * R_EFF                          # 이 하나에 추가 내려오는 길이
FALL = int((CUP_TOP - CUP_LOW) / (PIT * DEG * (RD + 2 * THR_D)))      # 추가 바닥에 닿기까지 넘어가는 이의 수(실이 두 겹인 나쁜 쪽)


# ═════════════════ 손잡이가 이음 막대로 원통을 돌리는 힘 ═════════════════
@lru_cache(None)
def turn_max():
    """손잡이 끝을 50 뉴턴으로 밀 때 원통이 받는 가장 큰 돌림힘 N mm: 굳은 이음이므로 지레 비 그대로(모든 자세에서 가장 큰 것, 마찰로 줄지 않는 것으로)"""
    return max(X.HOLD * LEND * b / a for a, b, _ in (link_arms(float(v)) for v in np.arange(-50.5, 50.6, 0.25)))


def link_max():
    """그때 이음 막대가 받는 힘 N"""
    return max(X.HOLD * LEND / link_arms(v)[0] for v in SWING)


# ═════════════════ 바퀴를 50 뉴턴으로 돌리거나 손잡이를 끝까지 비틀 때 이와 입술이 받는 힘 ═════════════════
def wheel_max():
    """바퀴에 걸리는 가장 큰 돌림힘 N mm: 실 하나를 50 뉴턴으로 당기고(실 두 겹일 때의 반지름) 추가 함께 당길 때"""
    return (X.HOLD + 1.0) * (RD + 2 * THR_D)


def contact(phi, psi, way, mu, stop=False):
    """바퀴 각 phi, 원통 각 psi(닿기 직전), 원통이 way 쪽으로 밀림: (닿는 자리(바퀴 축에서), 이가 받는 힘). 힘은 손잡이를 50 뉴턴으로 밀 때 원통에 오는 만큼과 바퀴를 붙든 실이 버티는 만큼 가운데 작은 쪽(어느 하나가 지면 움직여 풀림). stop: 원통이 멈춤에 닿아 있으면 바퀴 쪽만"""
    g, w = shift(rot(shell(), psi), (0.0, CD)), rot(wheel_plan(), phi)
    a, b = (np.array(q.coords[0]) for q in nearest_points(g, w))
    n = (b - a) / np.hypot(*(b - a))
    c = (a + b) / 2
    r = c - np.array([0.0, CD])
    v = way * np.array([-r[1], r[0]]) / np.hypot(*r)
    if v @ n < 0.02 and not stop:
        return None
    s = v - (v @ n) * n
    f = n + mu * s / max(np.hypot(*s), 1e-9)
    one = way * (r[0] * f[1] - r[1] * f[0])           # 힘 1 이 원통을 막는 돌림힘
    back = abs(c[0] * f[1] - c[1] * f[0]) - np.hypot(*f) * K.TURN_D / 2 * math.sin(math.atan(mu))      # 힘 1 이 바퀴를 돌리는 돌림힘
    held = wheel_max() / back if back > 1e-3 else math.inf
    return c, (held if stop else min(turn_max() / max(one, 1e-3), held)) * f


@lru_cache(None)
def bites():
    """바퀴 각 0.25도마다, 원통이 갈 수 있는 모든 자리에서 양쪽으로 밀어 처음 닿는 데와, 원통이 멈춤에 닿은 채 바퀴가 실에 끌려 두 쪽으로 닿는 데: [(바퀴 각, 원통 각, 쪽, 마찰, 자리, 힘)]"""
    out, ps = [], np.linspace(-AMP, AMP, 89)
    M = Mesh2()
    for phi in np.arange(-15.0, 15.0, 0.25):
        free = [not M.hit(phi, M.at(p)) for p in ps]
        for i in range(len(ps) - 1):
            if free[i] == free[i + 1]:
                continue
            lo, hi, way = (ps[i], ps[i + 1], 1) if free[i] else (ps[i + 1], ps[i], -1)
            w = rot(M.w, phi)
            for _ in range(16):
                m = (lo + hi) / 2
                d = shift(rot(M.g, m), (0.0, CD)).distance(w)
                lo, hi = (m, hi) if d > 0.001 else (lo, m)
            lo -= 0.05 * way                          # 0.01 mm 쯤 떨어진 자리에서 닿는 쪽을 읽음
            for mu in (0.0, *X.MUS):
                q = contact(phi, lo, way, mu)
                if q:
                    out.append((float(phi), float(lo), way, mu, *q))
    for psi in (*np.arange(-AMP, AMP + 1, 4.0),):     # 바퀴가 껍질에 얹혀 끌릴 때: 껍질을 거의 곧게 누르면 원통이 안 돌고 버티므로 바퀴 쪽 힘을 다 받음
        a = M.at(psi)
        for way in (-1, 1):
            free = [not M.hit(p, a) for p in np.arange(-30.0, 30.0, 0.25)]
            for i in range(1, len(free) - 1):
                j = i + (1 if way > 0 else -1)
                if free[i] and not free[j]:
                    lo, hi = -30.0 + 0.25 * i, -30.0 + 0.25 * j
                    for _ in range(12):
                        m = (lo + hi) / 2
                        lo, hi = (lo, m) if M.hit(m, a) else (m, hi)
                    lo -= 0.01 * way
                    q = contact(lo, psi, way, 0.0, True)
                    r = q[0] - [0.0, CD]
                    tq = abs(r[0] * q[1][1] - r[1] * q[1][0])      # 원통을 돌리려는 돌림힘: 손잡이를 50 뉴턴으로 붙들어 버티는 만큼(기둥의 마찰 몫 2할을 더함)을 넘으면 원통이 돌아 풀림
                    out.append((lo, float(psi), way, 0.0, q[0], q[1] * (1.0 if abs(abs(psi) - AMP) < 0.01 else min(1.0, 1.2 * turn_max() / max(tq, 1e-9)))))
    return out + impacts()


HIT_K, HIT_S = (200.0, 400.0, 800.0, 1600.0), (1.0, 1.5)      # 부딪는 자리의 굳기 N/mm(번호 292 와 같은 범위), 이·테·기둥이 휘는 굳기의 배(어림의 위아래)


def hit_soft():
    """이 끝을 바퀴가 도는 쪽으로 밀 때 이와 테와 원통 기둥이 휘는 양 mm/N(보 식, 고른 재료 3500 N/mm2)"""
    h, L, a = ZT1 - ZT0, RP - RIM1 - 1.0, RP - (RIM0 + RIM1) / 2
    tooth_ = L ** 3 / (3 * 3500 * h * STEM_W ** 3 / 12) + L / (1300 * 5 / 6 * h * STEM_W)
    rim = a * a * (RIM0 + RIM1) / 2 * math.pi / 3 / (16 * 3500 * h * (RIM1 - RIM0) ** 3 / 12)
    return tooth_ + rim + ((ZT0 + ZT1) / 2 - ZB) ** 3 / (3 * 3500 * math.pi / 4 * PR ** 4)


def hit_force(k, s):
    """이가 툭 떨어져 껍질을 치는 힘 N: 떨어지는 동안 추가 한 일이 모두(마찰을 안 뺌) 휘는 데 들어감"""
    return [math.sqrt(2 * weight() * (RD + 2 * THR_D) * q[0] * DEG / (1 / k + hit_soft() / s)) for q in path0()["drop"]]


@lru_cache(None)
def impacts():
    """툭 떨어져 치는 두 때: bites 와 같은 꼴. 가장 굳은 때의 힘의 1.5배"""
    q, F, out = path0(), hit_force(HIT_K[-1], HIT_S[-1]), []
    s, n = np.diff(q["phi"]), NSTEP // 2
    for (i, f_) in ((int(np.argmin(s[:n])), F[0]), (n + int(np.argmin(s[n:])), F[1])):
        phi, psi = float(q["phi"][i + 1]), float(q["psi"][i + 1])
        c, f = contact(phi + 0.2, psi, -1, 0.0, True)
        out.append((phi, psi, -1, 0.0, c, 1.5 * f_ * f / np.hypot(*f)))
    return out


def shell_load(b):
    """껍질이 받는 되받음을 껍질의 좌표로: (닿는 각, 반지름, 바깥쪽 힘, 둘레 쪽 힘)"""
    p = np.array(rot(Point(b[4][0], b[4][1] - CD), -b[1]).coords[0])
    f = -np.array(rot(Point(*b[5]), -b[1]).coords[0])
    e = p / np.hypot(*p)
    return (math.degrees(math.atan2(p[1], p[0])) + 30.0) % 360.0 - 30.0, float(np.hypot(*p)), float(f @ e), float(f @ np.array([-e[1], e[0]]))


def tooth_moment(b):
    """이의 기둥 뿌리를 옆으로 젖히는 돌림힘"""
    c, f = b[4], b[5]
    t = c * (RIM1 + 1.0) / np.hypot(*c)
    return abs((c - t)[0] * f[1] - (c - t)[1] * f[0])


def fe_tooth(k):
    """바퀴의 이: 가장 세게 젖히는 것(k = 0)과 가장 큰 힘(k = 1)"""
    phi, psi, way, mu, c, f = max(bites(), key=tooth_moment if k == 0 else lambda b: float(np.hypot(*b[5])))
    p, q = rot(Point(*c), -phi).coords[0], rot(Point(*f), -phi).coords[0]
    a = math.degrees(math.atan2(p[1], p[0]))
    g = wheel_plan().difference(unary_union([rot(mark_plan(), PIT * i) for i in range(NT)])).intersection(sector(200.0, a - 24.0, a + 24.0))      # 구멍이 이마다 난 것으로(나쁜 쪽)
    return X.plane_fe(big(g), [("edge", p, q, 0.8)], [(sector(200.0, a - 25.0, a - 20.0), 1, 1), (sector(200.0, a + 20.0, a + 25.0), 1, 1), (circ(RF - 1.0), 1, 1)], ZT1 - ZT0, near=1.0, cells=1900)


def lip_cases():
    """껍질의 네 구역(출구 입술, 출구 쪽 벽, 입구 쪽 벽, 입구 입술)마다 바깥쪽·둘레 쪽 힘이 저마다 가장 큰 것"""
    q, out = [shell_load(b) for b in bites()], []
    for lo, hi in ((-30.0, 12.0), (12.0, 60.0), (120.0, 172.0), (172.0, 330.0)):
        s = [v for v in q if lo <= v[0] < hi]
        for f in (lambda v: abs(v[2]), lambda v: abs(v[3])):
            if s:
                out.append(max(s, key=f))
    out += [shell_load(b) for b in impacts()]
    return [dict(at=(t, r, ZT0, ZT1), f=(a, b)) for t, r, a, b in dict.fromkeys(out)]


LIP_LEV = (0.6, 0.8, 1.1)                             # 껍질 셈의 칸 수의 배(따로 1.35 까지 줄여 본 가장 큰 값: 0.8, 1.1, 1.35 에서 7.05, 7.37, 7.60)


def fe_lip():
    """껍질: 뒤 마개에 선 벽을 입술이나 옆에서 미는 것. 속을 무르게 본 것은 칸 셋, 고른 재료는 칸 둘(늘 더 작음). 가장 고운 칸에서는, 앞에서 커진 만큼의 두 배가 더 커져도 가장 큰 값에 못 미치는 짐은 뺌"""
    cs, out = lip_cases(), []
    for soft, levs in ((False, LIP_LEV[:2]), (True, LIP_LEV)):
        got = [solid_fe(cs, v, soft=soft) for v in levs[:2]]
        keep = list(range(len(cs)))
        if len(levs) > 2:
            keep = [c for c in keep if any(got[1][c][k] + 2 * max(got[1][c][k] - got[0][c][k], 0.0) >= max(g[k] for g in got[1]) for k in (0, 2))]
            got = [[g[c] for c in keep] for g in got] + [solid_fe([cs[c] for c in keep], levs[2], soft=soft)]
        for i, c in enumerate(keep):
            out.append(dict(soft=soft, case=c, at=cs[c]["at"][0], f=cs[c]["f"], lay=[g[i][0] for g in got], lat=got[-1][i][1], vm=[g[i][2] for g in got], vat=got[-1][i][3]))
    return out


# ═════════════════ 원통의 입체 유한 요소(껍질의 두 면과 뿌리 둥글림에 꼭 맞춘 여덟 마디 칸, 헛변형 없는 덧붙임 꼴) ═════════════════
def _hexes(X, R3, E):
    """칸마다(m, 8, 3 자리; R3 마디마다 둘레 좌표로 돌리는 행렬; E 굳기 배) (굳기 (m, 24, 24), 마디에서 변형을 읽는 행렬 (m, 8, 6, 24)). 굽힘에 잠기지 않게 안쪽 자유도 9개를 더해 지움"""
    nu, m = X_NU, len(X)
    D = np.zeros((6, 6))
    D[:3, :3] = nu
    D[range(3), range(3)] = 1 - nu
    D[range(3, 6), range(3, 6)] = (1 - 2 * nu) / 2
    D = D * 3500.0 / ((1 + nu) * (1 - 2 * nu))
    S = np.array([(a, b, c) for c in (-1, 1) for b in (-1, 1) for a in (-1, 1)], float)

    def grad(p):
        q = 1 + S * p
        return np.stack([S[:, 0] * q[:, 1] * q[:, 2], S[:, 1] * q[:, 0] * q[:, 2], S[:, 2] * q[:, 0] * q[:, 1]]) / 8

    def B_of(d):                                      # d (m, 3, k) → (m, 6, 3k)
        k = d.shape[2]
        B = np.zeros((m, 6, 3 * k))
        B[:, 0, 0::3], B[:, 1, 1::3], B[:, 2, 2::3] = d[:, 0], d[:, 1], d[:, 2]
        B[:, 3, 0::3], B[:, 3, 1::3] = d[:, 1], d[:, 0]
        B[:, 4, 1::3], B[:, 4, 2::3] = d[:, 2], d[:, 1]
        B[:, 5, 0::3], B[:, 5, 2::3] = d[:, 2], d[:, 0]
        return B
    J0 = grad(np.zeros(3)) @ X
    i0, d0 = np.linalg.inv(J0), np.linalg.det(J0)

    def parts(p):
        J = grad(p) @ X
        det = np.linalg.det(J)
        return B_of(np.linalg.inv(J) @ grad(p)), B_of(i0 @ np.diag(-2 * p) * (d0 / det)[:, None, None]), det
    Kuu, Kua, Kaa = np.zeros((m, 24, 24)), np.zeros((m, 24, 9)), np.zeros((m, 9, 9))
    for g in S / math.sqrt(3):
        B, A, det = parts(g)
        DB, DA = D @ B, D @ A
        w = (det * E)[:, None, None]
        Kuu += w * (B.transpose(0, 2, 1) @ DB)
        Kua += w * (B.transpose(0, 2, 1) @ DA)
        Kaa += w * (A.transpose(0, 2, 1) @ DA)
    back = -np.linalg.solve(Kaa, Kua.transpose(0, 2, 1))
    K_ = Kuu + Kua @ back
    T = np.zeros((m, 24, 24))
    for i in range(8):
        T[:, 3 * i:3 * i + 3, 3 * i:3 * i + 3] = R3[:, i]
    out = np.empty((m, 8, 6, 24))
    for i, s in enumerate(S):
        B, A, _ = parts(s)
        out[:, i] = D @ (B + A @ back) @ T
    return T.transpose(0, 2, 1) @ K_ @ T, out


X_NU = 0.35


def solve_cg(conn, Ke, F, fixed, tol=1e-4, itmax=9000):
    """켤레 기울기로 여러 짐을 한꺼번에 풂(마디마다 3x3 덩이로 미리 고름)"""
    n, k, m = len(F) // 3, F.shape[1], len(conn)
    dof = (3 * conn[:, :, None] + np.arange(3)).reshape(m, 24)
    flat_, free = dof.ravel(), ~fixed
    B = np.zeros((n, 3, 3))
    for a in range(8):
        np.add.at(B, conn[:, a], Ke[:, 3 * a:3 * a + 3, 3 * a:3 * a + 3])
    f3 = fixed.reshape(n, 3)
    B = B * (~f3)[:, :, None] * (~f3)[:, None, :]
    B[:, np.arange(3), np.arange(3)] += f3
    B = np.linalg.inv(B)
    F = F * free[:, None]
    U, R_, b = np.zeros_like(F), F.copy(), np.linalg.norm(F, axis=0)
    Z = np.matmul(B, R_.reshape(n, 3, k)).reshape(-1, k)
    Q, rz = Z.copy(), (R_ * Z).sum(0)
    for _ in range(itmax):
        v = np.matmul(Ke, Q[dof])
        A = np.stack([np.bincount(flat_, v[:, :, c].ravel(), len(F)) for c in range(k)], 1) * free[:, None]
        al = rz / np.maximum((Q * A).sum(0), 1e-300)
        U += al * Q
        R_ -= al * A
        if (np.linalg.norm(R_, axis=0) < tol * b).all():
            return U
        Z = np.matmul(B, R_.reshape(n, 3, k)).reshape(-1, k)
        new = (R_ * Z).sum(0)
        Q = Z + new / np.maximum(rz, 1e-300) * Q
        rz = new
    raise RuntimeError("껍질 셈이 안 풀림")


def lip_mesh(lev):
    """껍질과 그 밑 바닥의 칸: 각 줄은 껍질의 두 끝에, 반지름 줄은 껍질의 안팎 면(벽 4겹 깊이에도 한 줄)과 뿌리 둥글림에 꼭 맞춤. 멈춤 혹은 뺌(나쁜 쪽). 돌려줌 (마디 자리, 칸, 껍질에 드는 칸)"""
    n_, a_, b_, sh = lambda q: max(1, int(round(q * lev))), ROOT_A, ROOT_B, shell()      # noqa: E731

    def grid(edges, ns):
        return np.concatenate([[edges[0]], *(np.linspace(p, q, n + 1)[1:] for p, q, n in zip(edges, edges[1:], ns))])

    def ray(t):
        g = sh.intersection(LineString([pol(5.0, t), pol(25.0, t)]))
        r = [math.hypot(*p) for h in getattr(g, "geoms", [g]) for p in h.coords] or [0.0, 0.0]
        return min(r), max(r)
    ok = [t for t in np.arange(-5.0, 200.0, 0.25) if np.ptp(ray(t)) > 1.4]
    t0, t1, tb = ok[0], ok[-1], max(ok[-1] + 2.5, 188.0)      # 껍질의 두 끝, 바닥이 이음 막대의 자리에서 끝나는 각
    T = grid([-13.0, -9.0, t0, 16.0, 45.0, 140.0, t1 - 22.0, t1, tb, 347.0], [n_(2), n_(4), n_(12), n_(12), n_(16), n_(8), n_(16), n_(2), n_(12)])
    j0, jc, j2, j1, jb = (int(np.argmin(abs(T - v))) for v in (t0, 16.0, t1 - 22.0, t1, tb))
    ph = np.linspace(0, math.pi / 2, n_(6) + 1)[1:]
    z1 = ZG + b_
    zs = np.concatenate([grid([ZW0, 8.6, EAR1], [n_(2), n_(2)]), EAR1 + FOOT_B * (1 - np.cos(ph)), grid([EAR1 + FOOT_B, 12.6, ZG - 0.35, ZG], [n_(2), n_(4), n_(2)])[1:], ZG + b_ * (1 - np.cos(ph)), grid([z1, 16.5, ZT1, 20.6, ZSH], [n_(4), n_(4), n_(1), n_(1)])[1:]])
    kg, w = int(np.argmin(abs(zs - ZG))), X.WALL / (RO - RI)
    f, e = grid([0.0, w, 1 - w, 1.0], [n_(4), n_(2), n_(4)]), n_(2)
    nr, nt, nz, rb = 2 * e + len(f) - 1, len(T) - 1, len(zs), PR + CL
    P_ = np.empty((nr + 1, nt, nz, 3))
    for j in range(nt):
        ri, ro = ray(min(max(T[j], t0 + 0.01), t1 - 0.01))
        for k, z in enumerate(zs):
            u = 1.0 if z <= ZG else 1 - math.sqrt(max(0.0, 1 - ((z1 - z) / b_) ** 2)) if z < z1 else 0.0
            r1, t, d = min(ro, RO + max(z, ZG) - ZCONE - 0.3), T[j], math.degrees(a_ / 11.0)
            lo, hi = ri - min(a_, ri - rb - 0.25) * u, r1 + min(a_, 15.75 - min(r1, 15.4)) * u
            t += u * (-d * (T[j] - T[0]) / (t0 - T[0]) if j < j0 else -d * (16.0 - T[j]) / (16.0 - t0) if j <= jc else min(d, 1.8) * (T[j] - T[j2]) / (t1 - T[j2]) if j2 <= j <= j1 else min(d, 1.8) * (tb - T[j]) / (tb - t1) if j1 < j < jb else 0.0)
            v = 1.0 if z <= EAR1 else 1 - math.sqrt(max(0.0, 1 - ((EAR1 + FOOT_B - z) / FOOT_B) ** 2)) if z < EAR1 + FOOT_B else 0.0
            v *= math.degrees(FOOT_A / 11.0)              # 바닥이 끝나는 두 줄의 둥글림
            t += -v * (-9.0 - T[j]) / 4.0 if j < 1 or T[j] < -9.0 else v * (T[j] - t1) / (tb - t1) if j1 < j <= jb else 0.0
            r = np.concatenate([np.linspace(rb, lo, e + 1)[:-1], lo + (hi - lo) * f, np.linspace(hi, max(RFL - 0.02, hi + 0.05), e + 1)[1:]])
            P_[:, j, k] = np.stack([r * math.cos(t * DEG), r * math.sin(t * DEG), np.full(len(r), z)], 1)
    I, J_, K_ = np.meshgrid(np.arange(nr), np.arange(nt), np.arange(nz - 1), indexing="ij")
    i, j, k = np.nonzero(np.where(K_ >= kg, (I >= e) & (I < nr - e) & (J_ >= j0) & (J_ < j1), (zs[K_] < EAR1 - 0.01) | (J_ < jb)))
    conn = np.stack([((i + a) * nt + (j + b) % nt) * nz + k + c for c in (0, 1) for b in (0, 1) for a in (0, 1)], 1)
    nd, inv = np.unique(conn, return_inverse=True)
    return P_.reshape(-1, 3)[nd], inv.reshape(conn.shape), k >= kg


def solid_fe(cases, lev=1.0, soft=False):
    """원통의 껍질과 바닥을 풂. cases [{"at": (각, 반지름, 앞뒤 낮은·높은 자리), "f": (바깥쪽 힘, 둘레 쪽 힘)}]. 뒷면을 꼼짝 못 하게 붙듦. soft: 실제 입체의 단면에서 벽 4겹과 위아래 껍데기보다 깊은 속을 무르게(칸마다 여덟 점의 몫으로), 가는 구멍은 빈 것으로.
    돌려줌 [(층을 떼는 응력, 그 자리, 층과 나란한 응력(폰 미제스), 그 자리)]. 짐과 받침이 놓인 자리의 둘레 1.2 mm 는 안 봄"""
    P_, conn, up = lip_mesh(lev)
    S = np.array([(a, b, c) for c in (-1, 1) for b in (-1, 1) for a in (-1, 1)], float)
    q = np.einsum("pn,mnc->mpc", np.prod(1 + 0.5 * S[:, None] * S[None], 2) / 8, P_[conn])
    m, zz, E, fill = cyl_local(), np.round(q[:, :, 2], 1), np.zeros(q.shape[:2]), np.zeros(q.shape[:2])
    for z in np.unique(zz):
        s, z_ = zz == z, float(min(max(z, ZW0 + 0.01), ZSH - 0.01))
        deep = K.D.man_slice(m, z_).buffer(-X.WALL)
        for v in (z_ - X.SKIN, z_ + X.SKIN):
            deep = deep.intersection(K.D.man_slice(m, v)) if ZW0 < v < ZSH else Polygon()
        x, y, hole = q[:, :, 0][s], q[:, :, 1][s], np.zeros(int(s.sum()), bool)
        for r, _, t, zt, e in VOID_C:
            hole |= (np.hypot(x - pol(r, t)[0], y - pol(r, t)[1]) < e) & (z_ < zt - e)
        d = shapely.contains_xy(deep, x, y) if soft else np.zeros(len(x), bool)
        E[s], fill[s] = np.where(hole, 0.0, np.where(d, X.SOFT, 1.0)), ~hole & ~d
    E, hard = np.maximum(E.mean(1), 1e-3), fill.mean(1) > 0.6
    Ke, Sg = _hexes(P_[conn], np.broadcast_to(np.eye(3), (len(conn), 8, 3, 3)), E)
    F, near, R_, Z_ = np.zeros((3 * len(P_), len(cases))), [], np.hypot(P_[:, 0], P_[:, 1]), P_[:, 2]
    top = np.unique(conn[up])
    for c, v in enumerate(cases):
        t, r, z0, z1 = v["at"]
        o, x, y = np.array(pol(1.0, t)), *pol(r, t)
        fx = v["f"][0] * o + v["f"][1] * np.array([-o[1], o[0]])
        zs = np.unique(np.round(Z_[top], 6))
        zs = zs[(zs > z0 - 1e-4) & (zs < z1 + 1e-4)]
        w, on = np.gradient(zs), []
        for z, wt in zip(zs, w / w.sum()):
            n = top[abs(Z_[top] - z) < 1e-5]
            d = np.hypot(P_[n, 0] - x, P_[n, 1] - y)
            i = np.argsort(d)[:4]                     # 가까운 마디 넷에 거리에 거꾸로 나눔
            g = 1 / (d[i] + 0.15)
            F[3 * n[i], c] += wt * fx[0] * g / g.sum()
            F[3 * n[i] + 1, c] += wt * fx[1] * g / g.sum()
            on.append(P_[n[i], :2])
        on = np.unique(np.round(np.concatenate(on), 4), axis=0)
        near.append((np.hypot(P_[:, None, 0] - on[:, 0], P_[:, None, 1] - on[:, 1]).min(1) < 1.3) & (Z_ > z0 - 1.2) & (Z_ < z1 + 1.2))
    U = solve_cg(conn, Ke, F, np.repeat(Z_ < ZW0 + 0.01, 3))
    dof, cn = (3 * conn[hard][:, :, None] + np.arange(3)).reshape(-1, 24), conn[hard].ravel()
    cnt, out = np.bincount(cn, minlength=len(P_)), []
    for c in range(len(cases)):
        g = np.einsum("mnab,mb->mna", Sg[hard], U[dof, c])
        s = np.stack([np.bincount(cn, g[:, :, a].ravel(), len(P_)) for a in range(6)], 1) / np.maximum(cnt, 1)[:, None]
        lay = np.sqrt(s[:, 2] ** 2 + 3 * (s[:, 4] ** 2 + s[:, 5] ** 2))
        vm = np.sqrt(((s[:, 0] - s[:, 1]) ** 2 + (s[:, 1] - s[:, 2]) ** 2 + (s[:, 2] - s[:, 0]) ** 2) / 2 + 3 * (s[:, 3:] ** 2).sum(1))
        bad = near[c] | (cnt == 0) | (Z_ < ZW0 + 1.3)
        row = []
        for v in (lay, vm):
            v[bad] = 0.0
            i = int(v.argmax())
            row += [float(v[i]), (round(float(R_[i]), 1), round(math.degrees(math.atan2(P_[i, 1], P_[i, 0])) % 360), round(float(Z_[i]), 1))]
        out.append(tuple(row))
    return out


RHO, G9 = 1.24e-3, 9.81e-3                            # 플라스틱 1 mm3 의 g, 1 g 의 무게 N


@lru_cache(None)
def mass(name):
    """벽 4겹에 속 15퍼센트(위아래 1 mm 는 꽉 참)일 때의 (무게 N, 무게 중심). 1 mm 마다 자른 단면에서"""
    m, out = {"바퀴": wheel_local, "추 통": cup_local, "원통": cyl_local, "흔들 축": hpul_local, "손잡이": knob_local, "받침": base_asm, "덮개": cover_asm}[name](), np.zeros(4)
    b = m.bounding_box()
    for z in np.arange(b[2] + 0.5, b[5], 1.0):
        g = K.D.man_slice(m, float(z))
        if not g.is_empty:
            a = g.area - (0.0 if min(z - b[2], b[5] - z) < 1.0 else 0.85 * g.buffer(-X.WALL).area)
            out += np.array([a, a * g.centroid.x, a * g.centroid.y, a * z])
    return float(out[0] * RHO * G9), out[1:] / out[0]


def weight():
    return mass("추 통")[0] + COINS * COIN_G * G9


def drive(mu, w=1.0):
    """추가 바퀴를 돌리는 돌림힘과 바퀴 축의 마찰이 막는 돌림힘의 비. 실이 팔의 둥근 끝에서도 같은 마찰로 끌림. w: 바퀴 무게의 배"""
    a = thread_line()[2]
    T = weight() * math.exp(-mu * a * DEG)
    L = math.hypot(T * math.sin(a * DEG), -T * math.cos(a * DEG) - w * mass("바퀴")[0])
    return T * RD / (L * K.TURN_D / 2 * math.sin(math.atan(mu))), T


# ═════════════════ 물림의 확인 ═════════════════
STATES = [("그린 대로", 0.0, (0.0, 0.0), None)]
STATES += [(f"0.3 크게, {a}도 쪽으로 0.5 밀림", 0.3, pol(0.5, a), None) for a in (0, 90, 180, 270)]
STATES += [(f"0.3 작게, {a}도 쪽으로 1.75 밀림", -0.3, pol(1.75, a), None) for a in range(0, 360, 45)]
STATES += [(f"바퀴만 0.3 크게, {a}도 쪽으로 1.2 밀림", 0.3, pol(1.2, a), -0.3) for a in (0, 90, 180, 270)] + [(f"원통만 0.3 크게, {a}도 쪽으로 0.8 밀림", -0.3, pol(0.8, a), 0.3) for a in (0, 90, 180, 270)]


def limit(ef, d, sgn):
    """멈춤 혹이 벽에 닿기까지 원통이 도는 각(혹과 벽이 함께 ef 만큼 크거나 작을 때)"""
    arm, wall = lug_plan().buffer(ef), OUTLINE.buffer(1).difference(room()).buffer(ef)
    shapely.prepare(wall)
    for t in np.arange(30.0, 60.0, 0.25):
        if shift(rot(arm, sgn * t), (C[0] + d[0], C[1] + d[1])).intersection(wall).area > 1e-4:
            return float(t - 0.25)
    return 60.0


def mesh_job(k, of):
    out = []
    for nm, e, d, ea in STATES[k::of]:
        amp = tuple(limit(e if ea is None else ea, d, s) for s in (-1, 1))
        for way in (-1, 1):
            low = lap(e, d, tuple(min(LOW, a) for a in amp), way, 1.0, ea)
            r = lap(e, d, amp, way, 1.0, ea)
            out.append((nm, way, amp, r if isinstance(r, str) else (r["go"], r["back"], [q[0] for q in r["drop"]], [abs(q[1]) for q in r["drop"]]), low if isinstance(low, str) else low["go"], None if isinstance(r, str) else push_lock(r, e, d, ea)))
    return out


LOW = 36.0                                            # 이만큼만 돌려도 이가 넘어감(한쪽 도)


def touches(r, e=0.0, d=(0.0, 0.0), ea=None):
    """원통이 도는 동안 이와 껍질이 닿아 있는 걸음마다 (닿는 자리, 이를 미는 쪽 n, 껍질이 이 위로 미끄러지는 쪽 v, 바퀴가 가려는 쪽 부호, 원통 각, 도는 쪽, 원통 축, 바퀴가 되밀리나)"""
    Q, F = r["psi"], r["phi"]
    s0 = 1.0 if F[-1] > F[0] else -1.0
    M = Mesh2(e, d, ea)
    c = np.array([d[0], CD + d[1]])
    for i in range(1, len(Q)):
        df = (F[i] - F[i - 1]) * s0
        if df > 2.0:                                  # 툭 떨어지는 걸음은 닿지 않음
            continue
        t = (F[i] - s0 * 0.04 + 15.0) % PIT - 15.0
        g, w = M.at(Q[i]), rot(M.w, t)
        a, b = (np.array(q.coords[0]) for q in nearest_points(g, w))
        L = np.hypot(*(b - a))
        if L < 1e-6 or L > 0.2:
            continue
        n, p = (b - a) / L, (a + b) / 2
        q = p - c
        k = Q[i] - Q[i - 1]
        v = np.sign(k) * np.array([-q[1], q[0]]) - (F[i] - F[i - 1]) / abs(k) * np.array([-p[1], p[0]])
        v = v - (v @ n) * n
        yield p, n, v / max(np.hypot(*v), 1e-9), s0, float(Q[i]), float(np.sign(k)), c, df < -0.004


def wheel_arm(p, f, s0, mu, back=True):
    """이가 힘 f 를 받을 때 바퀴를 되돌리는 돌림힘(되밀 때는 바퀴 축의 마찰을 뺌)"""
    return -s0 * (p[0] * f[1] - p[1] * f[0]) - (np.hypot(*f) * K.TURN_D / 2 * math.sin(math.atan(mu)) if back else 0.0)


def push_lock(r, e, d, ea=None):
    """껍질이 이에 닿은 채 돌거나 비탈을 밀어 바퀴를 되돌릴 때 잠기기 시작하는 마찰 계수의 최소와 그때의 원통 각"""
    best = (4.0, 0.0)
    for p, n, v, s0, psi, _, _, back in touches(r, e, d, ea):
        m = next((float(m) for m in np.arange(0.0, 4.0, 0.02) if wheel_arm(p, n + m * v, s0, m, back) <= 0), 4.0)
        best = min(best, (m, psi))
    return best


@lru_cache(None)
def path1():
    """0.1도 걸음으로 촘촘히 본 한 왕복(입술의 둥근 끝이 비탈을 미는 짧은 동안을 놓치지 않게)"""
    return lap(step=0.1)


def pin_drag(mu):
    """핀이 구멍에서 도는 마찰의 팔 길이"""
    return PH * math.sin(math.atan(mu))


@lru_cache(None)
def swing_need(mu, more=0.0):
    """손잡이로 원통을 돌리는 데 드는 돌림힘(흔들 축의 제 마찰은 빼고) N mm, 그때 이음 막대의 힘 N, 막대의 쪽: 이가 껍질을 누르는 모든 자세(추의 당김에 more 뉴턴을 더함)에 원통 기둥·두 핀의 마찰을 더해 가장 큰 것"""
    T, s, out = (weight() + more) * (RD + 2 * THR_D), (PR + CL) * math.sin(math.atan(mu)), []
    for p, n, v, s0, psi, k, c, back in touches(path1()):
        f = n + mu * v
        arm = wheel_arm(p, f, s0, mu, back)
        q, (a, b, u) = p - c, link_arms(psi)
        if arm <= 0 or b - s - pin_drag(mu) <= 0:
            return math.inf, math.inf, u
        N = T / arm
        F = max(N * k * (q[0] * f[1] - q[1] * f[0]) + (N * np.hypot(*f) + mass("원통")[0]) * s, 0.0) / (b - s - pin_drag(mu))
        out.append((F * (a + pin_drag(mu)), F, u))
    return max(out, key=lambda q: q[0])


def link_lock():
    """이음 막대로 미는 것이 마찰로 잠기기 시작하는 마찰 계수: 막대의 힘이 원통 기둥과 핀의 마찰을 못 넘는 때. 흔들리는 끝(멈춤이 밀린 데까지)에서 가장 작음"""
    b = min(link_arms(v)[1] for v in SWING) / (PR + CL + PH)
    return math.tan(math.asin(b)) if b < 1 else 99.0


def journal():
    return X.Journal((ZWH + 2.5, ZP_L), (ZP_M, ZP_H), (PR_H + CL, PQ_H + CL), SHO, RFL)


def hands():
    return X.pushes((0.0, LB, (ZARM + ZK) / 2), (0.0, LB, ZK), (-1.0, 0.0, 0.0))


def hand_need(mu):
    """손잡이를 돌리는 힘: 추에 1 뉴턴과 손잡이 끝에 1 뉴턴을 더함. 이음 막대의 되미는 힘이 흔들 축을 옆으로 누르는 것도 넣음(두 쪽)"""
    q, F, u = swing_need(mu, 1.0)
    out = {}
    for s in (-1.0, 1.0):
        loads = [((s * F * u[0], s * F * u[1], 0.0), (0.0, 0.0, (ZWH + EAR1) / 2)), ((1.0, 0.0, 0.0), (0.0, LEND, ZK))]
        for k, v in X.turn_need(journal(), mu, hands(), loads, q).items():
            out[k] = max(out.get(k, 0.0), v)
    return out


def rewind(mu):
    """되감는 실을 당겨 추(와 1 뉴턴)를 올리는 힘"""
    a = thread_line()[2]
    T = (weight() + 1.0) * math.exp(mu * a * DEG)
    F = T
    for _ in range(20):
        L = math.hypot(T * math.sin(a * DEG) - F, -T * math.cos(a * DEG) - mass("바퀴")[0])
        F = T * (RD + 2 * THR_D) / RD + L * K.TURN_D / 2 * math.sin(math.atan(mu)) / RD
    return F


def fall_time():
    """이를 놓은 바퀴가 추의 힘으로 다음 자리까지 가는 시간(초)"""
    I = 0.5 * mass("바퀴")[0] / 9.81 * (50e-3) ** 2 + weight() / 9.81 * (RD * 1e-3) ** 2
    ratio, T = drive(0.5)
    return math.sqrt(2 * max(q[0] for q in path0()["drop"]) * DEG * I / (T * RD * 1e-3 * (1 - 1 / ratio)))


def self_run(mu):
    """원본처럼 추만으로 원통이 스스로 가는가: 한 왕복에 이가 원통에 주는 일에서 닿는 데와 원통 기둥의 마찰로 잃는 일을 뺀 것 mJ. 손잡이와 이음 막대의 마찰은 안 뺌"""
    T, tot = drive(mu)[1] * RD, 0.0
    h = abs(path0()["psi"][1] - path0()["psi"][0]) * DEG
    for p, n, v, s0, psi, k, c, back in touches(path0()):
        f = n + mu * v
        N = T / max(wheel_arm(p, f, s0, mu, False), 1e-6)
        q = p - c
        tot -= N * (k * (q[0] * f[1] - q[1] * f[0]) + np.hypot(*f) * (PR + CL) * math.sin(math.atan(mu))) * h
    return tot / 1.0 - mass("원통")[0] * (PR + CL) * math.sin(math.atan(mu)) * 4 * AMP * DEG


# ═════════════════ 끼임 ═════════════════
CAGE_H = 0.5


def cage(cover=True, r=4.4):
    """통 안에 손가락이 닿는가: 안 움직이는 입체들을 0.5 mm 칸으로 나누고, 지름 10 손가락 끝(살이 0.3 눌리고 뽑기 오차로 틈이 0.6 넓어질 것까지 쳐서 반지름 4.4 인 공. 3.45 는 벽마다 0.3 넓은 살창에 다 눌린 지름 7.5 손가락)의 가운데가 밖에서부터 이어져 갈 수 있는 자리를 모두 찾음(n272 와 같은 셈).
    돌려줌 (그 자리에서 반지름 5 손가락에 닿는 바퀴·원통·흔들 축·이음 막대의 칸 수, 통 안으로 들어온 가운데의 수, 밖에서 갈 수 있는 자리 수)"""
    lo, n = np.array([-92.0, -4.0, -8.0]), np.array([392, 420, 114])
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
    S = statics()
    fix = [S[k] for k in ("뒤판", "바닥판", "받침") + (("덮개",) if cover else ())] + [turn(hpul_local(), 0.0, P)]      # 손잡이 축은 덮개 구멍을 늘 채움
    free = ~fat(vox(fix), r)
    A_ = np.zeros(n, bool)
    A_[0], A_[-1], A_[:, -1], A_[:, :, -1] = True, True, True, True
    A_ &= free
    was = -1
    while A_.sum() != was:
        was = A_.sum()
        for i in range(3):
            for d in (1, -1):
                U_, V_ = np.moveaxis(A_, i, 0)[::d], np.moveaxis(free, i, 0)[::d]
                for k in range(1, len(U_)):
                    U_[k] |= U_[k - 1] & V_[k]
    mv = vox([m for i in range(0, NSTEP, NSTEP // 6) for m in (lambda v: (v["바퀴"], v["원통"], v["이음 막대"], v["흔들 축"] ^ K.prism(box(-200, -200, 200, 200), 0, ZCONE)))(movers(i))])
    zone = shapely.contains_xy(room().buffer(-1.0).intersection(OUTLINE.buffer(-2.0)), XX, YY)
    ins = A_[:, :, (zs > ZB + 0.5) & (zs < ZC0 - 0.5)][zone].sum()
    return int((mv & fat(A_, 5.0)).sum()), int(ins), int(A_.sum())


def cup_bodies(e):
    """앞에서 본 것: 추 통, 받침의 오른쪽 벽과 팔, 바닥판"""
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    lug = K.D.man_plan(lug_asm())
    return {"추 통": ("C", fat(box(LUG_X - CUP_RO, 0, LUG_X + CUP_RO, CUP_H)), ZS2 + CUP_RO), "받침의 벽과 팔": ("fix", fat(unary_union([OUTLINE, lug])), ZC1), "바닥판": ("fix", fat(box(-115, 0, 115, K.BASE_TOP)), 70.0)}


@lru_cache(None)
def cup_max(e):
    """추 통을 끝까지 올려 팔에 닿기 직전의 밑면 높이"""
    b = cup_bodies(e)
    lo, hi = 40.0, 160.0
    for _ in range(20):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if shift(b["추 통"][1], (0, m)).distance(b["받침의 벽과 팔"][1].intersection(box(76, LUG_Y - 45.0, 200, 200))) > 0.05 else (lo, m)
    return lo


@lru_cache(None)
def nip():
    paths = [X.Path("되감는 실을 당겨 추를 팔에 닿을 때까지 올리고 놓아 바닥까지 내림", lambda t, e: {"C": (0.0, (0, t))}, lambda e: CUP_LOW + abs(e) * 2 + 0.05, cup_max, "swing")]
    return X.Pinch(cup_bodies, paths, no_play={"C": "실에 매달려 옆으로는 그냥 밀려남"})


# ═════════════════ 응력 ═════════════════
def bite_max():
    return max(float(np.hypot(*b[5])) for b in bites())


def post_c(z):
    """원통 뒤 기둥의 굽힘(높이마다): 이가 껍질을 미는 힘(원통이 기울어 구멍의 두 끝 z0, ZP1 로 버팀)과 이음 막대의 힘"""
    z0, zt, F = ZW0 + 2.0, (ZT0 + ZT1) / 2, bite_max()
    tooth_ = np.where(z < z0, F * (zt - z), F * (zt - z0) / (ZP1 - z0) * np.maximum(ZP1 - z, 0.0))
    return tooth_ + link_max() * np.maximum((ZW0 + EAR1) / 2 - z, 0.0)


def tip_force():
    """손잡이 끝을 50 뉴턴으로 밀거나 당길 때 흔들 축의 뒤 끝이 속 기둥을 미는 옆 힘: 구멍의 두 끝(ZWH + 2.5, ZP_H)으로 버팀"""
    return X.HOLD * math.hypot(LEND, ZK - ZP_H) / (ZP_H - ZWH - 2.5)


def post_h(z):
    """흔들 축 속 기둥의 굽힘(높이마다): 손잡이 끝을 가장 나쁜 쪽으로 밀 때와 이음 막대의 힘. 두 버팀 사이에서는 앞 끝까지 곧게 줄어듦"""
    z0 = ZWH + 2.5
    return np.where(z < z0, X.HOLD * np.hypot(LEND, ZK - z), X.HOLD * math.hypot(LEND, ZK - z0) * np.maximum(ZP_H - z, 0.0) / (ZP_H - z0)) + link_max() * np.maximum((ZWH + EAR1) / 2 - z, 0.0)


def post_job():
    t = LK1 - LK0
    q = {f"원통 뒤 기둥의 {k}": v for k, v in X.post_fe(POST, CORE_C, ZB + SEAT, 0.0, post_c, {"뿌리": (ZB + SEAT + 0.3, ZP1 - 0.5)}, r_out=POST[0][0] + 5.0).items()}
    return q | {f"흔들 축 속 기둥의 {k}": v for k, v in X.post_fe(POST_H, [], ZB + SEAT, 0.0, post_h, {"뿌리와 속": (ZB + SEAT + 0.3, ZP_H - 0.5)}, r_out=POST_H[0][0] + 5.0, zone=ZONE).items()} | {f"이음 막대 핀의 {k}": v for k, v in X.post_fe([(r, t + z) for r, z in pin_prof()] + [(PIN, t + LK0 - ZPIN)], [(-1.0, VOID_R), (t + LK0 - ZPIN + 1.0, VOID_R)], t, 0.0, lambda z: link_max() * np.maximum(pin_arm() + t - z, 0.0), {"뿌리": (t + 0.1, t + 3.0)}, h=0.2, r_out=LKW).items()}


def pin_arm():
    """이음 막대가 바퀴에 닿도록 앞으로 와 핀이 덜 걸렸을 때, 막대 뒷면에서 핀을 미는 힘까지의 거리"""
    g = ZT0 - LK1
    return LK0 + g - (ZPIN + g + EAR1) / 2


def stress_rows():
    H, d, n = X.HOLD, K.SKEWER_D, bite_max()
    F, tq = link_max(), H * LEND
    out = [("손잡이 축(속 기둥의 앞 끝에서. 굽힘과 비틀림을 합침)", math.hypot(H * math.hypot(LEND, ZK - ZP_H), math.sqrt(3) / 2 * tq) / X.tube(FLAT, PQ_H + CL), X.LIM_X)]
    w, arm = 2 * (PH + 3.2), pin_arm()
    x = np.linspace(PH + 3.2, RK - RFH, 40)           # 핀에서 축 쪽으로 간 거리마다 팔의 폭
    out.append(("흔들 축의 팔(이음 막대가 끝을 밀 때, 팔의 폭대로 가장 나쁜 데)", float((1.5 * F * x * 6 / ((EAR1 - ZWH) * (w + (2 * RFH - 4.0 - w) * x / RK) ** 2)).max()), X.LIM_P))
    for nm, t, b in (("흔들 축의 팔", EAR1 - ZWH, 3.2), ("원통의 귀", EAR1 - ZW0, 2.6)):
        out.append((f"{nm}의 핀 구멍 둘레", 1.5 * F * (PH + b / 2) / 4 * 6 / (t * b * b) + F / (2 * b * t), X.LIM_P))
    bar = []
    for v in np.arange(0.0, link0()[1], 0.5):          # 이음 막대의 단면마다: 뒤에서 당겨 휘는 것, 당김, 힘줄에서 옆으로 비낀 것을 더함
        g = link_flat().intersection(box(v, -30, v + 0.2, 30))
        lw, t = g.area / 0.2 - 2 * LKC, LK1 - LK0          # 깎은 모서리의 몫을 뺌
        bar.append(F * (arm + t / 2) / X.slab(lw, t) + F / (lw * t) + 6 * F * abs(g.centroid.y) / (t * lw ** 2))
    out.append(("이음 막대(당김과 핀이 뒤에서 당겨 휘는 것, 파인 데에서 힘이 비껴가는 것)", max(bar), X.LIM_P))
    out.append(("흔들 축의 뒤 끝(속 기둥이 옆으로 밀 때, 둥근 벽이 벌어지는 것. 버티는 높이는 뒤 10.6 만)", 1.5 * tip_force() * (PR_H + CL + RFH) / 2 / math.pi * 6 / (10.6 * (RFH - PR_H - CL) ** 2), X.LIM_P))
    out.append(("손잡이 축의 꼬치 구멍", X.hole_stress(H * math.hypot(LEND, ZK - ZQ), SHAFT, 0.0, K.FIT_D, 0.0, H), X.LIM_X))
    out.append(("손잡이 꼬치(앞으로 당기는 힘. 돌림힘은 축의 납작한 두 면이 받음)", X.skewer(H, 2 * SHAFT * 0.6, d, "두 끝"), X.LIM_SK))
    out.append(("손잡이 꼬치가 손잡이를 누름", H / 2 / ((SK_P / 2 - SHAFT) * d), X.LIM_P))
    out.append(("축의 납작한 면을 손잡이가 돌리며 누름", 6 * tq / ((ZA - ZR0) * 4 * (SHAFT ** 2 - FLAT ** 2)), X.LIM_P))
    for nm, rr, F in (("원통", POST[0][0], post_c), ("흔들 축", POST_H[0][0], post_h)):
        out.append((f"받침판({nm} 기둥 둘레)", X.beta_post(float(F(np.array([ZB]))[0]), rr, ZB), X.LIM_P))
    out.append(("바퀴 축 꼬치(실을 50 뉴턴으로 당길 때)", X.skewer(H, ZC0 - ZB, d, "두 끝"), X.LIM_SK))
    out.append(("바퀴 축 꼬치(이가 원통에 걸린 채 실을 당길 때, 긴 허브가 고르게 누름)", X.skewer(H + n, ZC0 - ZB, d, "고르게"), X.LIM_SK))
    out.append(("바퀴 축 꼬치가 덮개 구멍을 누름", (H + n) / ((SK_W - ZC0) * d), X.LIM_P))
    lug = X.shell(box(0, 0, ZC0, 15.0))
    out.append(("실이 넘어가는 팔의 뿌리(앞뒤와 위아래)", 1.5 * H * (LUG_X + LUG_R - XO) / min(X.zmod_axis(lug, 0.0), X.zmod_axis(lug, 90.0)), X.LIM_X))
    box_ = X.shell(OUTLINE.difference(room()))
    out.append(("받침의 벽 전체(덮개를 옆이나 위아래로 밀 때)", 1.5 * H * (ZC1 - ZB) / min(X.zmod_axis(box_, 0.0), X.zmod_axis(box_, 90.0)), X.LIM_X))
    out.append(("받침의 얇은 벽(밖에서 가운데를 누를 때. 받침판과 덮개가 두 끝을 붙듦, 버티는 폭은 높이만큼)", 1.5 * H * (ZC0 - ZB) / 8 / X.slab(ZC0 - ZB, thin_wall()), X.LIM_X))
    out.append(("추 통의 실 구멍 위 살", H / 2 / (2 * (CUP_RO - CUP_RI) * 2.0), X.LIM_X))
    out.append(("감개의 턱(실을 당길 때)", 1.5 * H * (RF - RD) / 2 / X.slab(12.0, ZS1 - ZW0), X.LIM_X))
    return out


@lru_cache(None)
def thin_wall():
    """받침 벽의 가장 얇은 데(움직이는 방의 둘레와 상자 바깥 윤곽 사이)"""
    s1, s2 = slots()
    g = room().intersection(OUTLINE).difference(unary_union([s1, s2]).buffer(1.0))
    return float(OUTLINE.exterior.difference(unary_union([s1, s2]).buffer(4.0)).distance(g))


# ═════════════════ 그 밖의 셈 ═════════════════
def pull():
    """받침 꼬치가 뽑히는 힘"""
    tip = [(P[0] + LEND * math.cos(t * DEG), P[1] + LEND * math.sin(t * DEG), ZK) for t in range(0, 360, 45)]
    cov = [(x, y, ZC1) for x, y in OUTLINE.exterior.coords]
    return X.anchor_pull(OUTLINE.intersection(box(-115, 0, 115, K.BOARD_Y[1])), [K.hole(h) for h in H_B], {"손잡이 끝": tip, "덮개 가장자리": cov, "실이 넘어가는 팔": [(LUG_X + 2.4, LUG_Y, ZC0)]})


def finger():
    """쥔 손가락에서 다른 모든 것(덮개 앞판, 받침, 뒤판, 추 통, 되감기 손잡이)까지. 손잡이는 조금만 흔들리지만 한 바퀴를 다 봄"""
    S = {**{k: statics()[k] for k in ("뒤판", "바닥판", "덮개")}, "받침": statics()["받침"] - K.prism(circ(SHAFT, P), ZC0, 60), "추 통": cup_asm(cup_max(0.0)), "꼬치": mf.Manifold.batch_boolean([statics()[f"꼬치 {h}"] for h in H_B], mf.OpType.Add)}
    return min(X.finger_gap(pol(LB, t, P), BR, ZK, S) for t in range(0, 360, 30))


def over():
    return X.overlap(statics(), movers, sorted({*range(0, NSTEP, 8), *(int(i) for i in np.argsort(np.abs(np.diff(path0()["phi"])))[-4:])}))


def loose():
    """놀음: 바퀴와 원통이 저마다 축에서 앞뒤로 밀리고 기울 때 다른 것까지의 틈. 원통은 기둥의 구멍과 받침 바닥에 닿아 멈추는 데까지"""
    S, m = statics(), movers(24)
    zf, zb = 0.6, ZW0 - ZB - 0.4
    ring = S["덮개"] ^ K.prism(circ(18.2, W), 0, ZC0)
    w = X.tilt_gap(m["바퀴"], (W[0], W[1], (ZW0 + ZT1) / 2), [sk(*W, 0.0, SK_W), ring, S["받침"] ^ K.prism(circ(15.0, W), 0, ZB + 1.0)], {"받침": S["받침"] - K.prism(circ(17.0, W), 0, 30), "덮개": S["덮개"] - ring, "이음 막대": m["이음 막대"], "흔들 축": m["흔들 축"]}, dz=(-zb + 0.05, 0.0, 0.15, 0.3, zf - 0.05))
    bed = S["받침"] ^ K.prism(circ(18.6, C), 0, 30)
    back = X.first_stop(m["원통"], [bed], (0, 0, -1))[0]
    c = X.tilt_gap(m["원통"], (*C, (ZW0 + ZP1) / 2), [bed, S["덮개"]], {"바퀴 테": m["바퀴"] ^ K.prism(circ(RIM1 - 1.0, W), 0, 60)}, dz=(0.05 - back, 0.0, X.first_stop(m["원통"], [S["덮개"]], (0, 0, 1))[0] - 0.05))
    return w, c, CL + math.sin(c[2] * DEG) * ((ZT0 + ZT1) / 2 - (ZW0 + ZP1) / 2)


def stops():
    """안 빠짐: (처음 닿는 거리, 0.4 mm 더 갔을 때 막힌 부피)"""
    S, m = statics(), movers(0)
    unit = m["흔들 축"] + m["손잡이"] + m["손잡이 꼬치"]
    return {"바퀴를 앞으로": X.first_stop(m["바퀴"], [S["덮개"]], (0, 0, 1)), "원통을 앞으로": X.first_stop(m["원통"], [S["덮개"]], (0, 0, 1)), "손잡이와 흔들 축을 앞으로": X.first_stop(unit, [S["덮개"]], (0, 0, 1)), "손잡이만 앞으로": X.first_stop(m["손잡이"], [m["손잡이 꼬치"]], (0, 0, 1)),
            "손잡이와 흔들 축을 뒤로": X.first_stop(unit, [S["받침"]], (0, 0, -1)), "바퀴 축 꼬치를 뒤로": X.first_stop(S["바퀴 축 꼬치"], [S["뒤판"]], (0, 0, -1))}


def wrong():
    """틀리게 끼울 때 막히는 부피"""
    S, m = statics(), movers(0)
    pegs = sum((S[f"꼬치 {h}"] for h in H_B), mf.Manifold())
    ym = (YB + YTOP) / 2
    turn180 = S["덮개"].translate((0, -ym, 0)).rotate((0, 0, 180)).translate((0, ym, 0))
    back = S["덮개"].translate((0, 0, -ZC0)).rotate((0, 180, 0)).translate((0, 0, ZC1))
    flip = lambda a: wheel_local().rotate((0, 0, a)).translate((0, 0, -ZW0)).rotate((0, 180, 0)).translate((W[0], W[1], ZT1 + 0.02))      # noqa: E731
    cyl = lambda a: cyl_local().rotate((0, 180, a)).translate((C[0], C[1], ZSH + ZW0))      # noqa: E731
    knob = lambda a: knob_local().translate((0, 0, -ZR0)).rotate((0, 180, a)).translate((P[0], P[1], 2 * ZQ - ZR0))      # noqa: E731
    lk = lambda v: K.prism(link_plan(v), EAR1, EAR1 + LK1 - LK0) + sum((K.prism(circ(PIN, tuple(q)), EAR1 + LK1 - LK0 - 0.1, EAR1 + LK1 - ZPIN) for q in link_ends(v)), mf.Manifold())      # noqa: E731
    ax = lambda a: hpul_local().rotate((0, 0, a)).translate((C[0], C[1], 0))      # noqa: E731
    low = lambda f, aa, *on: min(sum(X.hit(f(a), o) for o in on) for a in aa)      # noqa: E731
    whl = lambda i: movers(i)["바퀴"]                                          # noqa: E731
    return {"바퀴를 뒤집어 끼움(바퀴 각 6도마다, 원통과 이음 막대에)": low(flip, range(0, 360, 6), m["이음 막대"], m["원통"]), "원통을 뒤집어 끼움(20도마다, 받침·바퀴에)": low(cyl, range(0, 360, 20), S["받침"], m["바퀴"]),
            "원통을 흔들 축 기둥에 끼움(20도마다)": low(lambda a: turn(cyl_local(), a, P), range(0, 360, 20), S["받침"]), "흔들 축을 원통 기둥에 끼움(20도마다, 덮개가 안 닫힘)": low(ax, range(0, 360, 20), S["덮개"]),
            "이음 막대를 뒤집어 끼움(원통 각 11도마다, 안내대로 놓은 바퀴에 앞을 본 핀이 걸림. 바퀴를 다른 각으로 놓으면 핀이 바퀴 살 사이로 들어가기도 하지만, 핀이 구멍에 없어 원통이 안 따라 돌므로 끼우는 단계에서 앎)": min(max(X.hit(lk(v), whl(0)), X.hit(lk(v), S["덮개"])) for v in range(-44, 45, 11)),
            "손잡이를 뒤집어 끼움(좁은 앞 구멍이 축에 걸림. 꼬치 구멍이 맞는 두 자리)": low(lambda a: turn(knob(a), 0.0, (0.0, 0.0)), (0, 180), hpul_asm0()), "덮개를 위아래로 돌려 끼움": X.hit(turn180, pegs), "덮개를 뒤집어 끼움": X.hit(back, pegs)}


def hpul_asm0():
    return turn(hpul_local(), 0.0, P)


def order():
    """조립 순서대로 끼울 때의 겹침"""
    S, m = statics(), movers(0)
    up = (0, 0, 1)
    a = rock(float(path0()["psi"][0])) + 180.0
    todo = [("바퀴 축 꼬치", S["바퀴 축 꼬치"], up, 50.0), ("흔들 축", m["흔들 축"], up, 50.0), ("원통", m["원통"], up, 45.0), ("이음 막대", m["이음 막대"], up, 45.0), ("바퀴", m["바퀴"], up, 45.0), ("덮개", S["덮개"], up, 40.0), *((f"꼬치 {h}", S[f"꼬치 {h}"], up, 45.0) for h in H_B), ("손잡이", m["손잡이"], up, 30.0), ("손잡이 꼬치", m["손잡이 꼬치"], pol(1.0, a) + (0,), 40.0), ("추 통", m["추 통"], (0, 0, 1), 60.0)]
    return X.assembly([S["뒤판"], S["받침"]], todo)


def seen():
    """원본에서 보이는 것: 두 입술, 원통 속에 든 이, 바퀴의 이 모두"""
    q, z = path0(), ZT1 + 0.05

    def pts(g, n=1.0, z=z):
        out = []
        for p in getattr(g, "geoms", [g]):
            if p.is_empty:
                continue
            b = p.bounds
            out += [np.array([x, y, z]) for x in np.arange(b[0] + n / 2, b[2], n) for y in np.arange(b[1] + n / 2, b[3], n) if p.contains(Point(x, y))]
        return out

    def tips(i):
        return unary_union([shift(rot(t, float(q["phi"][i])), W) for t in teeth()]).difference(circ(RIM1 + 1.0, W)).buffer(-0.2)

    def lips(i):
        a, b = (shift(rot(arc(*v).buffer(-0.2), float(q["psi"][i])), C) for v in ((0.0, 24.0), (SPAN - 24.0, SPAN)))
        return pts(unary_union([a, b]), 0.6, ZSH + 0.05)

    def inside(i):
        g = tips(i).intersection(circ(RI, C))
        return pts(g, 0.7) if g.area > 25.0 else []
    al = lambda i: [m for k, m in {**statics(), **movers(i)}.items() if k not in ("뒤판", "바닥판")]      # noqa: E731
    return X.seen({"원통의 두 입술": lips, "원통 속에 든 이": inside, "바퀴의 이 모두": lambda i: pts(tips(i), 1.2)}, al, list(range(0, NSTEP, NSTEP // 16)), EYE)


# ═════════════════ 부품·꼬치 표 ═════════════════
PARTS = [
    dict(file="294-base.stl", label="받침(판과 벽과 두 기둥이 한 몸)", count=1, make=lambda: flat_make(base_asm()), pose="뒤판에 닿는 넓은 면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="294-cover.stl", label="덮개(살창)", count=1, make=lambda: flat_make(cover_asm().rotate((180, 0, 0))), pose="평평한 앞면을 바닥에 놓고 작은 턱이 위로 가게 뽑아요(서포트 없이)"),
    dict(file="294-wheel.stl", label="바퀴(실 감개와 한 몸)", count=1, make=lambda: flat_make(wheel_local().rotate((180, 0, 0))), pose="이가 있는 넓은 면을 바닥에 놓고 감개가 위로 가게 뽑아요(서포트 없이)"),
    dict(file="294-cylinder.stl", label="원통(반쯤 깎인 껍질과 짧은 귀가 한 몸)", count=1, make=lambda: flat_make(cyl_local()), pose="귀가 있는 막힌 쪽을 바닥에 놓고 세워서 뽑아요(서포트 없이)"),
    dict(file="294-rocker.stl", label="흔들 축(긴 팔이 달린 축)", count=1, make=lambda: flat_make(hpul_local()), pose="팔이 있는 쪽을 바닥에 놓고 축이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="294-link.stl", label="이음 막대(핀 두 개가 달림)", count=1, make=lambda: flat_make(link_local().rotate((180, 0, 0))), pose="평평한 면을 바닥에 놓고 두 핀이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="294-knob.stl", label="손잡이", count=1, make=lambda: flat_make(knob_local()), pose="넓은 면을 바닥에 놓고 손잡이가 위로 서게 뽑아요(서포트 없이)"),
    dict(file="294-cup.stl", label="추 통(동전을 담아요)", count=1, make=lambda: flat_make(cup_local()), pose="바닥을 아래로 놓고 세워서 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_B, count=len(H_B), use="받침 꼬치(덮개와 받침을 뒤판에 붙들어요)", at=list(H_B)),
    dict(len=SK_W, count=1, use="바퀴 축 꼬치(바퀴가 이 둘레로 돌아요)", at=["받침 가운데"]),
    dict(len=SK_P, count=1, use="손잡이 꼬치(손잡이와 흔들 축을 묶어요)", at=["손잡이 옆 구멍"]),
    dict(len=SK_H, count=1, use="되감기 손잡이(되감는 실 끝에 묶어요)", at=["되감는 실 끝"]),
]
RINGS = {2: 0, 4: 0}
L_DRIVE, L_REW = 50, 50                               # 실 두 가닥의 길이 cm
BUY = [("면실(굵기 0.5 mm 안팎. 미끄러운 나일론 실은 피해요)", f"{L_DRIVE} cm 2줄"), ("100원 동전", f"{COINS}개")]
WRAP = 211.0 + 360.0                                  # 처음에 추의 실이 감개에 감긴 각(매듭에서 떠나는 점까지)


def thread_need():
    """두 실에 드는 길이 cm(매듭과 묶는 몫 8 cm 를 더함): 추의 실, 되감는 실(다 풀렸을 때)"""
    p, q, a = thread_line()
    one = WRAP * DEG * R_EFF + math.dist(p, q) + a * DEG * LUG_R + (LUG_Y - LUG_R) - CUP_TOP - CUP_H + 2 * CUP_RI
    two = 110.0 * DEG * R_EFF + XO + 14.0 + FALL * TOOTH_MM
    return one / 10 + 8.0, two / 10 + 8.0


# ═════════════════ 학생 글 ═════════════════
def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{L} mm {c}개" for L, c in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()
H1, H2 = [h for h in H_B if h[0] in "CDE"], [h for h in H_B if h[0] in "RQPO"]
H_B = H1 + H2
SKEWERS[0]["at"] = list(H_B)

GUIDE = dict(
    principle="추가 실을 당겨 바퀴를 시계 방향으로 돌리려고 해요. 바퀴의 이는 쐐기 모양이에요. 바퀴 위에는 반쯤 깎아 낸 원통이 있어요. 이 원통의 벽이 이를 막아요. "
              "원통을 좌우로 돌리면 이가 원통의 바깥벽에 걸렸다가, 벽의 끝이 비켜나면 원통 속으로 툭 들어가요. 그리고 안쪽 벽에 다시 걸려요. 원통을 되돌리면 이가 반대쪽 끝으로 빠져나가고, 다음 이가 바깥벽에 걸려요. "
              "이가 들어갈 때와 나갈 때, 이의 비탈이 벽의 끝을 옆으로 밀어요. 그래서 원통이 한 번 갔다 오는 동안 두 번 밀리고, 바퀴는 꼭 이 하나만큼 돌아요. 이렇게 바퀴를 하나씩 놓아 주는 장치를 탈진기라고 해요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 면실은 {L_DRIVE} cm로 2줄 잘라요.",
        f"받침을 책상에 눕혀요. 받침 가운데 구멍에 {SK_W} mm 꼬치 1개를 꽂아요. 왼쪽 위 길고 굵은 기둥에는 흔들 축을 끼우고, 가운데 위 짧은 기둥에는 원통을 끼워요. 흔들 축의 긴 팔과 원통의 짧은 귀에 구멍이 하나씩 있어요. 이음 막대의 두 핀을 아래로 해서 두 구멍에 하나씩 끼워요. 흔들 축을 돌릴 때 원통이 함께 돌면 잘된 거예요.",
        "바퀴의 감개 뒤쪽에 작은 웅덩이가 있어요. 웅덩이에서 감개의 앞쪽 홈과 뒤쪽 홈으로 구멍이 하나씩 나 있어요. 구멍마다 실을 1줄씩 꿰어요. 웅덩이 쪽 끝을 함께 묶고, 매듭을 두 번 더 지어 크게 만들어요. 당겨서 안 빠지면 잘된 거예요.",
        "원통에서 툭 튀어나온 혹이 위를 보게 해요. 바퀴는 감개가 아래로 가게 꼬치에 끼워요. 이가 원통에 걸려 안 들어가면 바퀴를 조금 돌려서 끼워요. 뒤쪽 홈의 실은 되감는 실이에요. 이 실은 홈의 위로 돌려 왼쪽 벽의 틈으로 빼요.",
        "앞쪽 홈의 실은 추를 다는 실이에요. 이 실을 홈의 아래, 왼쪽, 위로 돌려 한 바퀴 반쯤 감아요. 그다음 오른쪽 벽의 틈으로 빼서, 벽 밖으로 나온 팔의 홈에 걸쳐요.",
        f"덮개를 닫아요. 작은 턱이 안쪽을 봐야 하고, 왼쪽 위 구멍으로 흔들 축이 나와야 해요. 덮개와 받침을 함께 뒤판 앞면에 대요. {SK_B} mm 꼬치 {len(H1)}개를 {', '.join(H1)} 구멍에, {SK_B} mm 꼬치 {len(H2)}개를 {', '.join(H2)} 구멍에 꽂아요. 꼬치 끝이 뒤판 뒷면과 나란해질 때까지 밀어요.",
        f"튀어나온 끝이 위로 가게 하고, 축의 납작한 두 면에 맞추어 손잡이를 끼워요. 손잡이 옆의 구멍에 {SK_P} mm 꼬치 1개를 끝까지 밀어 넣어요. 당겨도 안 빠지면 잘된 거예요.",
        f"추 통에 100원 동전 {COINS}개를 넣어요. 오른쪽 실을 추 통의 두 구멍에 꿰어 묶어요. 추 통의 바닥이 뒤판의 9번 줄 높이에 오게 해요. 왼쪽 실 끝에는 {SK_H} mm 꼬치 1개를 묶어요.",
        f"손잡이 끝을 잡고 좌우로 천천히 밀어요. 손잡이는 조금만 움직이고 원통은 크게 돌아요. 원통이 벽에 닿아 멈추면 되돌아와요. 더 세게 밀거나 치지 않아요. 중간에 뻑뻑하면 밀던 쪽으로 조금 더 밀어요. 바퀴 테의 둥근 구멍을 보면, 한 번 갔다 올 때마다 바퀴가 이 하나만큼씩 가는 게 보여요. 추가 바닥에 닿을 때까지 {FALL}번쯤 할 수 있어요. 다 내려오면 왼쪽 실을 살살 당긴 채로 손잡이를 좌우로 돌려요. 그러면 이가 하나씩 되감겨요.",
    ],
    ask=["이 하나를 눈으로 따라가 보세요. 원통이 몇 번 움직여야 그 이가 원통 바깥에서 속으로, 다시 밖으로 나가나요?",
         f"바퀴의 이는 {NT}개예요. 바퀴가 꼭 한 바퀴 돌려면 원통이 몇 번 갔다 와야 할까요?",
         "원통의 벽이 반 바퀴보다 훨씬 짧다면 어떻게 될까요? 이가 속으로 들어온 다음에 무엇이 이를 막아 주는지 생각해 보세요."],
    simplify=[
        "원통이 스스로 가지는 않아요. 손으로 돌려요. 진짜 시계에서는 이의 비탈이 벽의 끝을 밀어 원통이 멈추지 않아요. 그러려면 닿는 면이 보석처럼 매끄러워야 해요. 뽑은 플라스틱은 거칠어서, 밀어 주는 힘보다 비벼져 잃는 힘이 더 커요.",
        "모델(책의 기계를 본뜬 3D 설계)에서는 원통이 돌림추 바퀴와 한 몸이에요. 여기서는 옆에 있는 손잡이가 이음 막대로 원통을 돌려요. 손잡이에 달린 팔은 길고 원통의 귀는 짧아요. 그래서 손잡이를 세게 밀어도 원통에는 4분의 1쯤의 돌리는 힘만 가요. 태엽 대신 동전을 담은 추와 실을 써요.",
        f"모델에서는 원통이 한쪽으로 {OR_AMP:g}도까지 크게 돌아요. 이가 가는 기둥 위에 높이 서 있고, 원통에 기둥이 지나갈 깊은 홈이 있어서예요. 여기서는 이와 기둥을 납작하게 한 판으로 뽑았어요. 그래서 한쪽으로 {AMP:g}도만 돌아요.",
        f"안 부러지고 손으로 뽑을 수 있게 원통의 벽과 이를 두껍게 했어요. 이의 비탈도 더 가파르게 했어요. 이 {NT}개, 반 바퀴쯤 덮은 껍질, 원통 속에 이가 하나만 들어가는 것은 모델과 같아요.",
        "바퀴와 원통을 벽과 살창으로 둘러쌌어요. 이와 원통 사이에 손가락이 끼이지 않게 하려는 거예요. 살창 틈으로 꼬치 같은 것을 넣지 않아요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 받침 뒷면의 굵은 기둥 자리와 원통의 벽, 이음 막대의 핀에는 가는 구멍이 있어요. 구멍 둘레에 플라스틱이 더 찍혀 튼튼해지므로 메우지 않아요. 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트로 해요. 모든 부품이 같아요. "
         "바퀴의 이와 원통 벽의 두 끝에 실오라기나 덩어리가 있으면 사포로 살짝 문질러요. 많이 깎지는 않아요. "
         "바퀴가 저절로 안 돌면 바퀴 구멍과 실이 지나는 홈을 봐요. 실이 벽에 비벼지지 않아야 해요. "
         "손잡이가 뻑뻑하면 이음 막대의 핀과 구멍에 붙은 덩어리를 사포로 문질러요. "
         "걸려 있는 동안에도 바퀴가 앞뒤로 조금 움직일 수 있어요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
def small():
    return dict(need={m: hand_need(m) for m in X.MUS}, rew={m: rewind(m) for m in X.MUS}, lock=X.turn_lock(journal(), hands()), drive=[(m, *drive(m)) for m in (0.3, 0.5, 0.77)], heavy=[drive(m, 1.2)[0] for m in (0.5, 0.77)], time=fall_time(),
                link=link_lock(), swing=[rock(v) for v in (-AMP, AMP)], turn={m: swing_need(m, 1.0)[0] for m in X.MUS}, stress=stress_rows(), pull=pull(), nom=[limit(0.0, (0.0, 0.0), s_) for s_ in (-1, 1)], run=[(m, self_run(m)) for m in X.MUS], force=bite_max(), n=len(bites()),
                mass={k: mass(k)[0] / G9 for k in ("받침", "덮개", "바퀴", "원통", "흔들 축", "손잡이", "추 통")}, tip=tip_force(), hit=[hit_force(a, b) for a in HIT_K for b in HIT_S], dead=dead_zone())


def dead_zone():
    """원통이 이의 꼭대기 모서리에서 꼭 되돌아설 때 뻑뻑한 자리의 폭(원통 각 도): 바퀴를 못 돌아가게 붙든 채(추가 당기는 쪽) 원통을 움직이면 마찰 0.5 로 잠기는 자리"""
    out = []
    for b in bites():
        if b[3] == 0.5:
            c, f = b[4], b[5] / max(np.hypot(*b[5]), 1e-9)
            if abs(c[0] * f[1] - c[1] * f[0]) <= K.TURN_D / 2 * math.sin(math.atan(0.5)) + 1.0:
                out.append((b[0], round(b[1], 1), b[2]))
    return out


def solid_():
    return dict(stops=stops(), wrong=wrong(), fing=finger(), loose=loose())


NMESH = 3
JOBS = ["fe_tooth(0)", "fe_tooth(1)", "fe_lip()", "cover_fe()", "post_job()", *(f"mesh_job({k}, {NMESH})" for k in range(NMESH)), "cage()", "cage(False)", "cage(True, 3.45)", "small()", "solid_()", "over()", "order()", "seen()", *X.pinch_jobs("nip()", 1)]
GROUPS = [("fe_tooth(0)", "fe_tooth(1)", "fe_lip()", "post_job()"), ("cage()", "cage(False)", "cage(True, 3.45)"), ("small()", "solid_()", "over()", "order()"), tuple(f"mesh_job({k}, {NMESH})" for k in range(NMESH))]      # 같은 준비를 나눠 쓰는 것끼리 한 파이썬에서


def lip_rows(got):
    """껍질의 셈에서 가장 나쁜 것 둘(층을 떼는 쪽, 층과 나란한 쪽). 칸을 줄일 때 커지는 중이면 마지막에 커진 만큼을 더하고, 마지막 두 값이 한도의 5퍼센트 넘게 다르면 멈추지 않은 것으로 보아 떨어뜨림"""
    out = []
    for k, at, lim, nm in (("lay", "lat", X.LIM_X, "층을 떼는 쪽"), ("vm", "vat", X.LIM_P, "층과 나란한 쪽까지 합친 것")):
        up = lambda g: g[k][-1] + max(g[k][-1] - g[k][-2], 0.0)               # noqa: E731,B023
        g = max(got, key=up)
        stop = abs(g[k][-1] - g[k][-2]) <= 0.05 * lim
        out.append((f"원통의 껍질({nm}, {'속을 무르게' if g['soft'] else '고른 재료'}. 칸을 줄이며 {', '.join(f'{v:.2f}' for v in g[k])}{'' if stop else ' 값이 안 멈춤'}, 껍질의 {g[at][1]}도 높이 {g[at][2]}. 고른 재료의 가장 큰 값 {max(q[k][-1] for q in got if not q['soft']):.2f})", up(g) if stop else 99.0, lim))
    F, a = turn_max() / (LUG_T - 1.0) + wheel_max() / RP, LUG_T - 1.0 - RO      # 멈춤 혹: 끝을 옆으로 밀 때 뿌리의 굽힘과 바닥에서 떼는 힘(뾰족한 뿌리라 3배)
    out.append(("원통의 멈춤 혹의 뿌리(벽에 닿은 채 밀 때)", 3.0 * max(F * a / X.slab(LUG_W, ZSH - ZG), F * (ZT1 - ZG) / X.zmod_axis(X.shell(box(0, 0, LUG_W, RFL - RO + 4.9)), 90.0)), X.LIM_X))
    return out


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    J, cpu = X.run_jobs(__file__, JOBS, GROUPS)
    s, d, q = J["small()"], J["solid_()"], path0()
    b = [m.bounding_box() for k, m in statics().items() if k in ("받침", "덮개")] + [movers(i)[k].bounding_box() for i in (0, NSTEP // 2) for k in ("손잡이", "추 통")]
    rows.add("자리: 꼬치가 뒤판 구멍에, 모든 것이 뒤판의 가로 폭 안과 바닥판 위", all(K.name_of(*K.hole(h)) == h for h in H_B) and min(v[0] for v in b) >= K.BOARD_X[0] and max(v[3] for v in b) <= K.BOARD_X[1] and min(v[1] for v in b) >= K.BASE_TOP and YTOP <= K.BOARD_Y[1] + 15,
             f"바퀴 가운데 {W[0]:g}, {W[1]:g}, 원통 축 {C[0]:g}, {C[1]:.1f}, 손잡이 축 {P[0]:g}, {P[1]:g}. 받침 꼬치 {'·'.join(H_B)}. 가로 {min(v[0] for v in b):.1f}~{max(v[3] for v in b):.1f}, 받침의 위 끝은 뒤판보다 {YTOP - K.BOARD_Y[1]:.1f} mm 높음(뒤판 위 끝 {K.BOARD_Y[1]:g}). 뽑은 것의 무게 합 {sum(s['mass'].values()):.0f} g")
    go, bk, dr = q["go"], q["back"], q["drop"]
    rows.add(f"요점: 원통이 한 번 오갈 때 이가 바깥벽, 속, 다음 이가 바깥벽으로 옮겨 바퀴가 꼭 이 하나({PIT:g}도)를 시계 방향으로, 반 번마다 한 번씩 툭", abs(go - PIT) < 0.05 and q["phi"][-1] < q["phi"][0] and all(v[0] > 5.0 for v in dr),
             f"닿는 윤곽끼리 밀어 푼 것: 한 왕복에 {go:.2f}도, 비탈이 두 끝을 미는 것까지 쳐서 가장 크게 가는 걸음 {dr[0][0]:.1f}·{dr[1][0]:.1f}도(이 끝에서 {dr[0][0] * DEG * RP:.0f}·{dr[1][0] * DEG * RP:.0f} mm, 뽑기 오차 0.3 의 {min(v[0] for v in dr) * DEG * RP / 0.3:.0f}배. 원본의 툭 떨어지는 각 {OR_DROP[0]:g}·{OR_DROP[1]:g}도), 놓는 때의 원통 각 {dr[0][1]:.0f}·{dr[1][1]:.0f}도, 되밀리는 각의 합 {bk:.1f}도. "
             f"이 {NT}개, 껍질 {SPAN:g}도(원본 {OR_SHELL:g}), 원통 축과 이 끝 반지름의 비 {CD / RP:.3f}(원본 {OR_CD / OR_RP:.3f}), 원통 바깥 반지름과 이 끝 반지름의 비 {RO / RP:.3f}(원본 {OR_RO / OR_RP:.3f}), 비탈의 높이 {RH - RP:.1f} mm(원본 비로 {(OR_RH - OR_RP) * U:.1f}). 원통은 한쪽 {s['nom'][0]:.1f}·{s['nom'][1]:.1f}도에서 벽과 턱에 닿아 멈춤(원본은 {OR_AMP:g}도까지 흔들림)")
    ms = [m for k in range(NMESH) for m in J[f"mesh_job({k}, {NMESH})"]]
    bad = [f"{m[0]}({'감기는 쪽' if m[1] > 0 else '풀리는 쪽'}) {m[3] if isinstance(m[3], str) else m[3][0]} {m[4]}" for m in ms if isinstance(m[3], str) or abs(m[3][0] - PIT) > 0.1 or isinstance(m[4], str) or abs(m[4] - PIT) > 0.1]
    good = [m for m in ms if not isinstance(m[3], str)]
    rows.add("윤곽이 둘레로 0.3 mm 크거나 작고(바퀴나 원통만인 때도), 축 사이가 어긋나고, 축의 틈 끝까지 밀려도 안 끼고 안 달아나고 꼭 이 하나씩(추가 돌릴 때와 되감을 때)", not bad and len(good) == 2 * len(STATES),
             f"{len(STATES)}가지 어긋남을 저마다 두 쪽으로, 멈출 때까지 돌릴 때와 {LOW:g}도까지만 돌릴 때. 가장 크게 가는 걸음 {min(min(m[3][2]) for m in good):.0f}~{max(max(m[3][2]) for m in good):.0f}도, 이를 놓는 원통 각 {max(max(m[3][3]) for m in good):.0f}도까지, 멈추는 각 {min(min(m[2]) for m in ms):.1f}~{max(max(m[2]) for m in ms):.1f}도" + ("" if not bad else ". 틀림: " + "; ".join(bad)))
    lk = [min(m[5] for m in good if m[1] == w) for w in (-1, 1)]
    rows.add(f"껍질의 벽에 이가 얹힌 채 돌거나 껍질이 이의 비탈을 밀어 바퀴를 되돌릴 때 마찰로 잠기지 않음(잠기기 시작하는 마찰 계수 {X.LOCK_NEED:.3f} 이상)", min(lk)[0] >= X.LOCK_NEED, f"모든 어긋남, 닿은 채 도는 모든 자세에서 가장 작은 것: 추가 돌릴 때 {lk[0][0]:.2f}(원통 {lk[0][1]:.0f}도), 되감을 때 {lk[1][0]:.2f}(원통 {lk[1][1]:.0f}도). 바퀴 축에도 같은 마찰")
    rows.add(*X.lock_row({"흔들 축": s["lock"]}, "흔들 축이 속 기둥에서 안 잠김"))
    dv = s["drive"]
    rows.add("추가 바퀴를 돌리는 힘이 막는 마찰의 5배(마찰 0.5), 1.1배(0.77) 이상", dv[1][1] >= 5.0 and dv[2][1] >= 1.1, f"추 {weight() / G9:.0f} g(동전 {COINS}개와 통), 바퀴 {s['mass']['바퀴']:.0f} g. 실이 팔의 둥근 끝에서 끌리는 것까지 쳐서 " + ", ".join(f"마찰 {m:g} 에서 {v:.1f}배" for m, v, _ in dv) + f". 바퀴가 1.2배 무거우면 {s['heavy'][0]:.1f}배·{s['heavy'][1]:.1f}배. 이를 놓은 뒤 다음 자리까지 {s['time']:.2f}초. 벽에 얹힌 이는 원통이 돌리는 손 힘으로 비벼지므로 추가 이길 것이 아님(그 몫은 아래 손 힘에 넣음)")
    rows.add(f"이음 막대로 원통을 돌릴 때 마찰로 잠기지 않음(잠기기 시작하는 마찰 계수 {X.LOCK_NEED:.3f} 이상)", s["link"] >= X.LOCK_NEED,
             f"막대의 힘이 원통 기둥과 두 핀의 마찰을 못 이기기 시작하는 마찰 계수 {s['link']:.2f}(원통이 뽑기 오차로 {SWING[-1]:.0f}도까지 더 간 데서). 팔 {RK:g} 과 귀 {RC:g}, 원통이 한쪽 {AMP:g}도 도는 동안 손잡이는 {abs(s['swing'][0]):.0f}·{abs(s['swing'][1]):.0f}도 돎. 1 뉴턴을 더한 추를 되밀 때 드는 돌림힘(흔들 축에서) " + ", ".join(f"마찰 {m:g} 에서 {v:.0f}" for m, v in s["turn"].items()) + " 뉴턴 mm")
    rows.add("원통은 손으로 돌림(추만으로는 스스로 가지 못함을 확인)", all(v[1] < 0 for v in s["run"]), "손잡이와 이음 막대의 마찰을 안 쳐도 한 왕복에 이가 원통에 주는 일에서 마찰로 잃는 일을 뺀 것: " + ", ".join(f"마찰 {m:g} 에서 {v:.2f}" for m, v in s["run"]) + " 밀리줄. 0 보다 작아 원통을 오히려 멈추므로 학생 글에 스스로 가지 않는다고 적음")
    rows.add("추가 바닥에 닿기까지 바퀴가 한 바퀴 돎, 두 실이 저마다 제 홈에 감김", FALL >= NT and ZS2 - ZS1 >= 2 * (RF - RD), f"이 하나에 추가 {TOOTH_MM:.1f} mm 내려옴, 내려올 길이 {CUP_TOP - CUP_LOW:.0f} mm 에 이 {FALL}개. 홈 깊이 {RF - RD:g} mm 에 실 두 겹")
    tn = thread_need()
    rows.add("실의 길이가 모자라지 않음", tn[0] <= L_DRIVE and tn[1] <= L_REW, f"매듭까지 쳐서 추의 실 {tn[0]:.0f} cm, 되감는 실 {tn[1]:.0f} cm 가 들고 {L_DRIVE} cm 씩 자름")
    rows.add(*X.hand_row({"손잡이(이음 막대를 거쳐. 추의 당김에 1 뉴턴을 더함)": s["need"], "되감는 실(추와 1 뉴턴을 끌어 올릴 때)": {m: {"곧게": float(v)} for m, v in s["rew"].items()}}))
    top = max(cup_max(e_) for e_ in (0.0, 0.3, -0.3))
    e = (weight() + COIN_G * G9) * (top - CUP_LOW)    # 동전을 하나 더 넣고, 되감는 실로 팔에 닿을 때까지 올린 데서 떨어짐
    rows.add(f"떨어지는 추가 손가락을 치는 힘 {X.PINCH_LIM:.1f} 뉴턴 아래", math.sqrt(20.0 * e) < X.PINCH_LIM, f"동전을 하나 더 넣은 추({weight() / G9 + COIN_G:.0f} g)를 되감는 실로 팔에 닿을 때까지 올렸다가(밑면 높이 {top:.0f}) 실이 끊어져 바닥까지 떨어질 때의 에너지 {e:.0f} 밀리줄, 손가락 살이 1 mm 에 10 뉴턴으로 눌릴 때 {math.sqrt(20.0 * e):.1f} 뉴턴. 돌아갈 때는 이 하나에 {TOOTH_MM:.0f} mm 씩만 내려옴")
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 1)]), "손가락 끼임: 추 통과 받침의 벽·팔·바닥판(실을 10 뉴턴으로 당겨 팔에 닿을 때까지)")
    c, c0, c7 = J["cage()"], J["cage(False)"], J["cage(True, 3.45)"]
    rows.add("바퀴와 원통과 이음 막대에는 손가락이 아예 안 닿음(벽과 살창). 손잡이는 평평한 덮개 앞에서만 돎", c[0] == 0 and c[1] == 0 and c7[0] == 0 and c7[1] == 0 and c0[0] > 0 and SK_B - K.BOARD_T <= ZC1 and SK_W <= ZC1,
             f"0.5 mm 칸으로 지름 10 손가락(살이 0.3 눌리고 틈이 0.6 넓게 뽑힌 것까지 쳐 지름 8.8)이 밖에서 이어져 갈 수 있는 자리 {c[2]}칸 가운데 통 안 {c[1]}칸, 닿는 것 {c[0]}칸. 살창이 벽마다 0.3 넓게 뽑힌 데에 다 눌린 가는 손가락(지름 7.5, 그린 살창에는 지름 6.9 로)도 통 안 {c7[1]}칸, 닿는 것 {c7[0]}칸. 덮개를 빼면 {c0[0]}칸이 닿으므로 셈이 살아 있음. 손잡이와 덮개 사이는 늘 {ZR0 - ZC1:.1f} mm 로 좁아지지 않고, 꼬치 끝은 덮개 앞면보다 {ZC1 - SK_B + K.BOARD_T:.1f} mm 안")
    st = [*s["stress"], ("바퀴의 이(가장 세게 젖힐 때)", J["fe_tooth(0)"]), ("바퀴의 이(가장 큰 힘)", J["fe_tooth(1)"]), *lip_rows(J["fe_lip()"]), *J["post_job()"].items()]
    rows.stress(st, note=f"손잡이와 원통은 굳게 이어짐. 손잡이 끝을 50 뉴턴으로 밀 때 원통은 지레 비대로 돌림힘 {turn_max():.0f} 뉴턴 mm 를, 이음 막대는 {link_max():.0f} 뉴턴을 받음(모든 자세에서 가장 큰 것, 마찰로 줄지 않는 것으로). 바퀴는 실을 50 뉴턴으로 당기는 돌림힘({wheel_max():.0f}). 바퀴 각 0.25도마다 원통이 갈 수 있는 모든 자리에서 두 쪽으로 닿는 {s['n']}자리에서 이가 받는 힘은 가장 커야 {s['force']:.0f} 뉴턴. 손잡이 끝(축에서 {LEND:g} mm, 뒤판 앞 {ZK:g})을 밀면 흔들 축의 속 기둥이 혼자 버팀(앞 끝에서 {s['tip']:.0f} 뉴턴을 더 받음). 이가 툭 떨어져 원통을 치는 힘은 닿는 굳기 {HIT_K[0]:.0f}~{HIT_K[-1]:.0f} (1 mm 에 뉴턴) 에서 {min(min(v) for v in s['hit']):.0f}~{max(max(v) for v in s['hit']):.0f} 뉴턴이고(이·테·기둥이 휘는 것을 이음), 가장 큰 것의 1.5배를 이, 껍질, 원통 기둥에 넣음")
    r = J["cover_fe()"]
    rows.stress([("덮개의 살", r)], name="덮개를 손끝으로 눌러도 안 부러짐", note=f"공통 판 셈으로 살 위의 나쁜 자리를 다 찾음. 벽에는 얹히기만 하고 꼬치가 붙듦. 휨 {r['defl']:.2f} mm")
    rows.pegs(s["pull"], len(H_B))
    v, who, n = J["over()"]
    rows.add("실제 입체끼리 겹침 0", v <= X.TOL_V, f"한 왕복의 {n}자세(이가 떨어지는 때를 넣음), 이음 막대까지 모든 짝에서 겹침 최대 {v:.4f} 세제곱 mm{('(' + who + ')') if v > 1e-6 else ''}")
    lw, lc, side = d["loose"]
    rows.add("바퀴와 원통이 틈만큼 앞뒤로 밀리고 기울어도 다른 것에 안 닿고, 원통 껍질이 옆으로 밀리는 거리가 물림을 살핀 1.75 mm 안", lw[0] > 0.2 and lc[0] > 0.2 and side <= 1.75, f"바퀴는 {lw[2]:.1f}도까지 기울고 가장 가까운 것 {lw[1]} {lw[0]:.2f} mm. 원통은 {lc[2]:.1f}도까지 기울고 {lc[1]}까지 {lc[0]:.2f} mm, 이가 닿는 높이에서 옆으로 {side:.2f} mm.")
    sp = d["stops"]
    rows.add("안 빠짐: 모양이 막음(입체를 0.05 mm 씩 움직여 봄)", all(v_[1] > 0.3 and v_[0] < 2.0 for v_ in sp.values()), "처음 닿는 거리와 0.4 mm 더 갔을 때 막힌 부피: " + ", ".join(f"{k} {p:.2f} mm·{w:.1f} 세제곱 mm" for k, (p, w) in sp.items()))
    wr = d["wrong"]
    rows.add("틀린 방향으로는 못 끼움(1 세제곱 mm 넘게 막힘)", min(wr.values()) > 1.0, ", ".join(f"{k} {v_:.0f}" for k, v_ in wr.items()) + " 세제곱 mm")
    fd, fw = d["fing"]
    rows.add("손잡이: 도는 반지름 18 mm 이상, 앞 끝 60 mm 이내, 쥔 손가락이 덮개 앞판을 넣은 모든 것과 13.2 mm 이상", LB >= 18 and fd >= 13.2 and ZK <= 60, f"손잡이 축에서 {LB:g} mm, 지름 {2 * BR:g}, 앞 끝 {ZK:g}. 손가락(지름 16, 끝 15 mm)에서 가장 가까운 것 {fw} {fd:.1f} mm. 손잡이는 조금만 흔들리지만 한 바퀴를 다 봄")
    X.seen_row(rows, J["seen()"])
    od = J["order()"]
    w = max(v_ for _, v_ in od)
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", w <= X.TOL_V, f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {w:.4f} 세제곱 mm")
    rows.add("스치는 짝의 옆 틈: 두 부품이 둘레로 0.3 씩 크게 뽑혀도 남음(0.6 넘음)", CL > 0.6 and PH - PIN > 0.6 and R_ROOM - RH > 0.6 and math.dist(P, W) - SHO - RH > 0.6, f"원통·흔들 축의 구멍과 반지름 틈 {CL:g}, 이음 막대의 핀과 구멍 {PH - PIN:.2f}, 손잡이 축과 덮개 구멍 {SHC:g}(기둥이 버티므로 덮개에는 안 닿음), 바퀴와 벽 {R_ROOM - RH:.1f}, 바퀴와 손잡이 축 {math.dist(P, W) - SHO - RH:.1f}, 두꺼운 입술과 벽 1.3 mm")
    X.print_rows(rows, PARTS)
    rows.add("꼬치 길이 5 mm 단위·15 이상, 앞 끝이 뒤판 앞 60 mm 이내, 받침과 덮개를 모두 꿰뚫음", all(v_["len"] % 5 == 0 and v_["len"] >= 15 for v_ in SKEWERS) and SK_B - K.BOARD_T >= ZC0 + 4.5 and SK_W >= ZC0 + 4.5 and SK_P / 2 < HUB and RINGS == {2: 0, 4: 0},
             f"{CUT_TXT}. 받침 꼬치는 덮개 속으로 {SK_B - K.BOARD_T - ZC0:.1f} mm, 바퀴 축 꼬치는 {SK_W - ZC0:.1f} mm 들어감. 손잡이 꼬치는 손잡이 속에 다 들어감. 꼭 맞는 구멍이 꼬치를 붙듦. 멈춤 고리는 쓰지 않음")
    cut = sorted((int(p), int(c_)) for p, c_ in re.findall(r"(\d+) mm (\d+)개", T[0]))
    used = sorted((int(p), int(c_)) for t_ in T[1:] for p, c_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_))
    tally = sorted((L_, sum(c_ for p, c_ in used if p == L_)) for L_ in {p for p, _ in used})
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [c_["use"] for c_ in SKEWERS] + [v_ for u in BUY for v_ in u]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    holes = [h for t_ in T[1:] for h in re.findall(r"\b[A-U]\d+\b", t_)]
    want = {}
    for c_ in SKEWERS:
        want[c_["len"]] = want.get(c_["len"], 0) + c_["count"]
    ok = not bad and all(c_["count"] == len(c_["at"]) for c_ in SKEWERS) and cut == tally == sorted(want.items()) and 5 <= len(T) <= 9 and holes == list(H_B) and abs(CUP_TOP - K.hole("A9")[1]) < 3.0
    rows.add("학생 글: 기호·어려운 말 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {tally} {holes}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
SKC, THR = ("#c8a165", "#6b4f2a"), "#be123c"
PAL = {"받침": ("#fde3c4", "#b45309"), "덮개": ("#e2e8f0", "#475569"), "바퀴": ("#fb923c", "#9a3412"), "원통": ("#93c5fd", "#1e40af"), "손잡이": ("#86efac", "#15803d"), "흔들 축": ("#bbf7d0", "#15803d"), "이음 막대": ("#f9a8d4", "#9d174d"), "원통의 귀": ("#93c5fd", "#1e40af"), "추 통": ("#fde047", "#854d0e")}


def flat(m):
    return K.D.man_plan(m).buffer(0.02).buffer(-0.02).simplify(0.03)


def threads(i):
    """추의 실과 되감는 실(앞에서 본 줄)"""
    p, q, a = thread_line()
    c, y = (LUG_X - LUG_R, LUG_Y - LUG_R), cup_y(i) + CUP_H
    one = LineString([*[pol(RD, t, W) for t in range(340, int(a), -5)], p, q, *[pol(LUG_R, t, c) for t in range(int(a) - 5, -1, -5)], (LUG_X, y + LOOP), (LUG_X - CUP_RI, y - 4.0), (LUG_X + CUP_RI, y - 4.0), (LUG_X, y + LOOP)])
    two = LineString([*[pol(RD, t, W) for t in range(-20, 91, 5)], (-XO - 14.0, W[1] + RD), (-XO - 14.0, W[1] + RD - 8.0)])
    return [g.buffer(0.45) for g in (one, two)]


def handle():
    return sk(0, 0, 0, SK_H).rotate((0, 90, 0)).translate((-XO - 14.0 - SK_H / 2, W[1] + RD - 9.0, ZS1))


@lru_cache(None)
def front(i):
    """앞에서 본 윤곽들(뒤에 있는 것부터)"""
    d = {**statics(), **movers(i), "되감기 꼬치": handle(), "원통의 귀": turn(K.prism(unary_union([circ(RFL), ear_plan()]), 0, 1), float(path0()["psi"][i]), C)}
    ks = ["받침", "추 통", "흔들 축", "원통의 귀", "이음 막대", "바퀴 축 꼬치", "바퀴", "원통", *(f"꼬치 {h}" for h in H_B), "되감기 꼬치", "덮개", "손잡이 꼬치", "손잡이"]
    v = {k: (flat(d[k]), PAL.get(k, SKC)) for k in ks}
    v["원통"] = (shift(rot(cyl_plan(), float(path0()["psi"][i])), C), PAL["원통"])      # 껍질만 그려 속에 든 이가 보이게
    return v


def swing_graph(f, x0, y0, w, h, psi, phi):
    """왕복 두 번 동안의 원통 각(위)과 바퀴가 시계 방향으로 돈 각(아래)"""
    if w <= 0 or h < 48:
        raise ValueError(f"Need w>0 and h>=48, got w={w}, h={h}")
    ph = (h - 24.0) / 2.0
    out = []
    specs = (
        (0.0, -52.0, 52.0, '#1e40af', np.asarray(psi, dtype=float),
         ((-44.0, '오른쪽 44도'), (0.0, '0도'), (44.0, '왼쪽 44도'))),
        (ph + 24.0, -8.0, 68.0, '#b45309',
         phi[0] - np.asarray(phi, dtype=float),
         ((0.0, '0'), (30.0, '이 1칸'), (60.0, '이 2칸'))),
    )
    for oy, vmin, vmax, stroke, data, grid in specs:
        top = y0 + oy
        out.append(f'<rect x="{x0:g}" y="{top:g}" width="{w:g}"'
                   f' height="{ph:g}" fill="white"/>')
        for k in (1, 2, 3):  # 3 interior lines -> 4 vertical divisions
            gx = x0 + w * k / 4.0
            out.append(f'<line x1="{gx:g}" y1="{top:g}" x2="{gx:g}"'
                       f' y2="{top + ph:g}" stroke="#cbd5e1"/>')
        for val, label in grid:
            gy = top + ph * (vmax - val) / (vmax - vmin)
            out.append(f'<line x1="{x0:g}" y1="{gy:g}"'
                       f' x2="{x0 + w:g}" y2="{gy:g}" stroke="#cbd5e1"/>')
            f.text(x0 - 6, gy + 4, label, 's', 'end', px=True)
        n = len(data)
        xs = x0 + w * np.arange(n) / max(n - 1, 1)
        ys = top + ph * (vmax - data) / (vmax - vmin)
        pts = ' '.join(f'{px:.1f},{py:.1f}' for px, py in zip(xs, ys))
        out.append(f'<polyline points="{pts}" fill="none"'
                   f' stroke="{stroke}" stroke-width="2.5"/>')
    f.raw('\n'.join(out))


def board(f):
    f.path(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.2)
    for c in K.COLS:
        for j in range(1, K.ROWS + 1):
            f.path(Point(*K.hole(f"{c}{j}")).buffer(K.FIT_D / 2, 12), "#fff8ec", "#b08d5c", 0.7)
        f.text(K.hole(f"{c}1")[0], K.BOARD_Y[0] - 4.0, c, "n")
    for j in range(1, K.ROWS + 1):
        f.text(K.BOARD_X[0] - 3.0, K.hole(f"A{j}")[1] - 1.2, str(j), "n", anchor="end")


def draw_assembly():
    f = K.Fig(1400, 900)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "손잡이(초록)를 좌우로 밀면 이음 막대(분홍)가 원통(파랑)을 돌리고, 원통이 바퀴(주황)의 이를 하나씩 놓아 줘요", "s", "start", px=True)
    f.at(450, 800, 3.45)
    board(f)
    v = front(NSTEP // 4)
    for k, (g, c) in v.items():
        f.path(g, *c, 0.9, 0.35 if k == "덮개" else 0.95)
        if k == "바퀴":
            for t in threads(NSTEP // 4):
                f.path(t, THR, THR, 0.5)
    f.label(P[0], P[1] + 20.0, -104, 190, "손잡이", "middle")
    f.label(4.0, C[1] + 11.0, 128, 192, "반쯤 깎인 원통", "start")
    f.label(47.0, 62.0, 128, 60, "바퀴", "start")
    f.label(60.0, 14.0, 128, 24, "살창 덮개", "start")
    f.label(-XO - 14.0, W[1] + RD - 8.0, -100, 60, "되감는 실", "middle")
    f.label(LUG_X + 6.0, cup_y(NSTEP // 4) + 10.0, 128, 122, "추 통", "start")
    f.text(960, 78, "덮개를 떼고 크게 본 모습(차례대로)", "t", "start", px=True)
    q = path0()
    win = box(-34, 128, 34, 186)
    i1 = int(np.argmin(np.diff(q["phi"][:NSTEP // 2]))) + 1
    i2 = NSTEP // 2 + int(np.argmin(np.diff(q["phi"][NSTEP // 2:]))) + 1
    for i, x, y, cap in ((0, 1070, 160, "이가 원통의 바깥벽에 걸림"), (max(i1 - 4, 0), 1290, 160, "벽의 끝이 비켜나기 직전"), (NSTEP // 2, 1070, 318, "이가 원통 속에 걸림"), (i2 + 2, 1290, 318, "이가 나가고 다음 이가 걸림")):
        f.at(x, y + 157.0 * 2.3, 2.3)
        for g, c in ((shift(rot(wheel_plan(), float(q["phi"][i])), W), PAL["바퀴"]), (shift(rot(cyl_plan(), float(q["psi"][i])), C), PAL["원통"])):
            f.path(g.intersection(win), *c, 1.0, 0.95)
        f.text(x, y + 78, cap, "s", "middle", px=True)
    f.text(960, 436, "위는 원통의 각, 아래는 바퀴가 시계 방향으로 돈 각이에요", "t", "start", px=True)
    swing_graph(f, 1050, 452, 320, 310, np.concatenate([q["psi"], q["psi"][1:]]), np.concatenate([q["phi"], q["phi"][1:] - PIT]))
    f.text(1210, 782, "왕복 두 번", "s", "middle", px=True)
    K.notes(f, 816, ["● 원통이 한 번 오갈 때 바퀴는 꼭 이 하나만큼 가요.", "● 갈색 선이 곧게 선 데가 바퀴가 툭 도는 때예요. 한 번 오갈 때 두 번 있어요.", "● 원통 속에는 이가 많아야 하나만 들어가요."], x=960)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1400, 980)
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
    at = {"base": (250, 310, 2.3), "cover": (690, 310, 2.3), "wheel": (1130, 270, 2.3), "cylinder": (160, 720, 3.0), "rocker": (430, 706, 2.9), "link": (710, 720, 3.0), "knob": (950, 720, 3.0), "cup": (1200, 720, 3.0)}
    more = {"base": ["긴 기둥에 흔들 축, 짧은 기둥에 원통을 끼워요"], "cover": [f"살 사이 {GAP:.0f} mm쯤이라 손가락이 안 들어가요"], "wheel": [f"이 {NT}개, 이 끝에서 지름 {2 * RP:g}, 감개 지름 {2 * RD:g}"], "cylinder": [f"껍질 안지름 {2 * RI:.1f}, 바깥지름 {2 * RO:g}"], "rocker": [f"축의 지름 {2 * SHAFT:g}, 팔 길이 {RK:g}"], "link": [f"두 핀 사이 {link0()[1]:.0f}, 핀 지름 {2 * PIN:g}"], "knob": [f"축에서 손잡이까지 {LB:g}"], "cup": [f"100원 동전 {COINS}개가 들어가요"]}
    for p in PARTS:
        k = p["file"][4:-4]
        show(p["make"](), *at[k], p["label"].split("(")[0], more[k])
    K.notes(g, 890, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.", "준비물: " + ", ".join(f"{a.split('(')[0]} {b}" for a, b in BUY) + ".",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    q, T, th = front(0), GUIDE["steps"], threads(0)
    only = lambda *ks: [q[k][0] for k in ks]                                  # noqa: E731
    base, cyl, whl, cov, knob, cup = only("받침"), only("흔들 축", "원통의 귀", "이음 막대", "원통", "바퀴 축 꼬치"), only("바퀴"), only("덮개"), only("손잡이", "손잡이 꼬치"), only("추 통", "되감기 꼬치")
    all_ = base + cyl + whl + th + knob
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=cyl, old=base),
        dict(cap=T[2], new=whl + [g.intersection(circ(44.0, W)) for g in th]),
        dict(cap=T[3], new=whl + th[1:], old=base + cyl, arrows=[(-40, W[1] + RD + 6, -68, W[1] + RD + 6)]),
        dict(cap=T[4], new=th[:1], old=base + cyl + whl + th[1:], arrows=[(20, 122, 52, 148)]),
        dict(cap=T[5], new=cov, old=base + cyl + whl, sk=list(H_B), stack=[("뒤판", K.BOARD_T, "board"), ("받침", ZB, "new"), ("받침의 벽", ZC0 - ZB, "new"), ("덮개", ZC1 - ZC0, "new")], stack_title="받침 꼬치 옆모습"),
        dict(cap=T[6], new=knob, old=base + cyl + whl + cov, sk_old=list(H_B)),
        dict(cap=T[7], new=cup, old=all_, sk_old=list(H_B)),
        dict(cap=T[8], old=all_ + cup, sk_old=list(H_B), arrows=[(P[0] - 6, P[1] - 21, P[0] - 28, P[1] - 21), (P[0] + 6, P[1] - 21, P[0] + 28, P[1] - 21), (LUG_X, 95, LUG_X, 72)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=460,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 받침의 위 끝은 뒤판보다 높아서 그림에서 잘려 보여요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def cord(pts, r=0.6):
    """점들을 잇는 실"""
    out = [mf.Manifold.batch_hull([mf.Manifold.sphere(r, 10).translate(tuple(map(float, p))) for p in (a, b)]) for a, b in zip(pts, pts[1:])]
    return mf.Manifold.batch_boolean(out, mf.OpType.Add)


def cords(cup=True):
    p, q, a = thread_line()
    c, y = (LUG_X - LUG_R, LUG_Y - LUG_R), cup_y(0) + CUP_H
    z = lambda g, h: [(*v, h) for v in g]                                     # noqa: E731
    r = RD + 0.7
    one = z([pol(r, t, W) for t in range(340, int(a), -10)] + [pol(r, a, W)], ZS2) + z([q] + [pol(LUG_R + 0.7, t, c) for t in range(int(a) - 10, -1, -10)] + [(LUG_X + 0.7, y + LOOP)], ZL)
    two = z([pol(r, t, W) for t in range(-20, 91, 10)] + [(-XO - 14.0, W[1] + r)] + ([(-XO - 14.0, W[1] + RD - 6.0)] if cup else []), ZS1)
    ring = z([(LUG_X, y + LOOP), (LUG_X - CUP_RO - 0.8, y - 4.0), (LUG_X, y + LOOP), (LUG_X + CUP_RO + 0.8, y - 4.0)], ZL)
    return cord(one), cord(two), cord(ring)


def coins():
    return K.prism(circ(12.0), CUP_F, CUP_F + 1.8 * COINS).rotate((-90, 0, 0)).translate((LUG_X, cup_y(0), ZL))


def steps3d():
    T, mv, st = GUIDE["steps"], movers(0), statics()
    pr = lambda f_, m: dict(kind="print", file=f"{NO}-{f_}.stl", solid=m)     # noqa: E731
    s_ = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)          # noqa: E731
    one, two, ring = cords()
    return dict(turn=0, view=dict(az=-24, el=16), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침"]), s_(SK_W, "받침 가운데", st["바퀴 축 꼬치"]), pr("rocker", mv["흔들 축"]), pr("cylinder", mv["원통"]), pr("link", mv["이음 막대"])]),
        dict(text=T[2], add=[pr("wheel", mv["바퀴"]), dict(kind="buy", label=f"면실 {L_DRIVE} cm(추의 실)", solid=one), dict(kind="buy", label=f"면실 {L_REW} cm(되감는 실)", solid=two)]),
        dict(text=T[3], add=[]),
        dict(text=T[4], add=[]),
        dict(text=T[5], add=[pr("cover", st["덮개"]), *(s_(SK_B, h, st[f"꼬치 {h}"]) for h in H_B)]),
        dict(text=T[6], add=[pr("knob", mv["손잡이"]), s_(SK_P, "손잡이 옆 구멍", mv["손잡이 꼬치"])]),
        dict(text=T[7], add=[pr("cup", mv["추 통"]), dict(kind="buy", label=f"100원 동전 {COINS}개", solid=coins()), dict(kind="buy", label="추 통에 묶은 실", solid=ring), s_(SK_H, "되감는 실 끝", handle())]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
