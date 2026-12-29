# 321 해리슨의 가는 통 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m321.ts, 키트 kit/k321.ts, 설계표 docs/mm507-sheets/321.md.
# 원문: 큰 래칫(걸쇠 R 이 붙음)은 스프링 S, S' 로 큰 바퀴 G 와 이어진다. 감느라 추의 힘이 빠지면 틀에 축이 박힌 걸쇠 T 가 큰 래칫이 뒤로 못 가게 하고, 눌려 있던 스프링이 G 를 계속 민다(여기서는 늘어난 고무줄이 G 를 끈다).
# 원본과 같은 것: 같은 축의 네 바퀴(큰 바퀴 G 48 이, 큰 래칫 20 이, 작은 래칫 20 이, 감는 통), 걸쇠 T(틀)와 걸쇠 R(큰 래칫), 탄성체 S(큰 래칫의 S 핀에서 G 의 S' 핀까지), 통의 줄과 추, 감는 방향.
# 다르게 한 것(까닭은 GUIDE.simplify): 탈진기 대신 손가락, 미는 스프링 대신 당기는 고무줄, 늘고 주는 폭 18도를 24도로, 걸쇠 R 의 스프링은 걸쇠와 한 몸, 감는 열쇠 대신 손잡이.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0). 바퀴·걸쇠의 윤곽은 가운데 축 A(K11)가 원점인 좌표.
# 돌림 각(도, 반시계 +): phi = 큰 바퀴 G, e = 큰 래칫이 G 보다 앞선 각(0 = 고무줄이 가장 늘어남, -TRAVEL = 가장 덜 늘어남), psi = 통이 큰 래칫에 대해 돈 각(감으면 줄어듦).
# 앞뒤(z): 받침판 0~4 · G 4.4~10.4 · 큰 래칫·걸쇠 T 10.8~16.8 · 고무줄 층 17.2~21.2 · 작은 래칫·걸쇠 R 21.6~25.6 · 통 25.6~46.4 · 손잡이 판 41.8~46.8 · 큰 마개 47.2~51.2.
import io
import math
import re
import sys
from functools import lru_cache
import os

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

if __name__ == "__main__":                            # 검사에서 셈을 나눠 돌릴 때(run_jobs)
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import checks as X  # noqa: E402
import core as K  # noqa: E402

NO = 321
NAME = "해리슨의 가는 통"
MODEL = "m321"
DEG = math.pi / 180

# ═════════════════ 자리와 치수 ═════════════════
H_A, H_T = "K11", "Q15"                                # 가운데 축, 걸쇠 T 축
HOLDS = ("A1", "U1", "A15", "U15", "G15", "O15")       # 받침판의 여섯 팔을 붙드는 구멍(손잡이를 세게 밀어도 안 뽑힘)
HOLD_TXT = ", ".join(HOLDS)
A = K.hole(H_A)
PT = (K.hole(H_T)[0] - A[0], K.hole(H_T)[1] - A[1])   # (60, 40)

N_G, M_G = 48, 2.04                                   # 큰 바퀴 이 수, 모듈(이끝 51.0)
R_GT = M_G * (N_G + 2) / 2
N_L, LRT, LRR, LDRAW = 20, 42.25, 38.25, 0.8          # 큰 래칫: 이 수, 이끝, 이뿌리, 곧은 면이 골 위로 기운 각
L_A0 = 90.0                                           # 큰 래칫 면 하나의 자리(phi = 0, e = 0 일 때 걸쇠 T 바로 왼쪽)
N_S, SRT, SRR, SDRAW = 20, 24.5, 21.7, 0.9            # 작은 래칫
TRAVEL = 24.0                                         # 고무줄이 늘고 주는 폭(도)

Z_BASE = 4.0
ZG = (4.4, 10.4)
ZL = (10.8, 16.8)
ZB = (17.2, 21.2)                                     # 고무줄 S 가 걸리는 층
ZF = (21.6, 25.6)                                     # 작은 래칫, 걸쇠 R
Z_DR = (27.0, 32.0)                                   # 통의 줄 홈
Z_HEX = (37.0, 46.4)
ZC = (41.8, 46.8)                                     # 손잡이 판
ZCAP = (47.2, 51.2)
ZCAPT = (17.6, 21.6)
BORE = 8.2                                            # 바퀴가 도는 가운데 구멍 반지름
POST_R = 8.0                                          # 가운데 기둥 반지름
POSTZ = 47.0
HUB_R = 10.2                                          # 큰 래칫 앞의 턱(고무줄이 그 밖으로 지남)
TPOST_R, TBORE = 6.0, 6.25
CAP_R, CAPT_R = 16.0, 9.0
DR_R, FL_R = 18.0, 21.5                               # 통 몸, 통 테
CORD_R = DR_R + 0.5
HEX_AF, HEX_G = 24.0, 0.1                             # 통 끝의 육각(맞은 면 사이), 손잡이 판 구멍의 틈(한쪽)
HAND_R, HAND_A = 34.0, 90.0                           # 손잡이 꼬치 구멍의 반지름(축에서), 처음 방향
BOSS_H, BOSS_Z = 6.0, 54.8
SK_HAN, HAN_IN = 30, 10.0                             # 손잡이 꼬치, 박히는 깊이
PIN_R_S = K.SKEWER_D / 2
BLIND = 5.0                                           # 꼬치를 박는 막힌 구멍 깊이

SPR_R = 32.0                                          # S' 핀과 S 핀의 반지름
TH_C = 170.0                                          # S' 핀의 방향(큰 래칫 좌표), 고무줄이 가장 늘어난 때
S_ANG = 295.0                                         # 큰 래칫에 꽂는 S 핀의 방향
SLOT_W = K.SKEWER_D + 1.0
BAND_C, BAND_D = 111.0, 1.5                           # 고무줄의 늘이지 않은 둘레, 굵기
BAND_EA, BAND_EA_LO, BAND_EA_HI = 1.8, 1.2, 2.5       # 한 가닥이 늘어난 몫 1 에 당기는 힘 N(어림)

R_PIV = 33.0                                          # 걸쇠 R 축(큰 래칫 위의 꼬치)의 반지름
R_PA = 50.0                                           # 그 방향
R_NA = R_PA - 46.0                                    # 코가 앉는 방향
STOP_R, STOP_A = 29.0, 120.0                          # 걸쇠 R 의 꼬리가 기대는 꼬치
TAIL_T, TAIL_PRE = 0.75, 0.5                           # 꼬리 두께, 끼웠을 때 미리 휘는 양

CUP_X = -CORD_R
CUP_Z = (17.3, 45.3)
CUP_W, CUP_H, CUP_LUG = 54.6, 20.0, 8.0               # 폭, 몸 높이, 위 고리 높이
WELL_R, WELL_D = 12.5, 17.0
COINS, COIN_G, COIN_T = 18, 5.42, 1.85
CUP_TOP0 = 70.0                                       # 그림의 추 통 고리 꼭대기 y
CUP_TOP_MAX, CUP_TOP_MIN = 85.0, K.BASE_TOP + CUP_H + CUP_LUG + 1.0

RHO = 1.24e-3 * 0.8                                   # g / mm3 (벽과 채움을 섞은 어림)
G9 = 9.81e-3
E_SPR = 2500.0                                        # 뽑은 플라스틱의 굳기 MPa


# ═════════════════ 도우미 ═════════════════
def pol(r, a, c=(0.0, 0.0)):
    return c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG)


def circ(r, c=(0.0, 0.0), n=64):
    return Point(*c).buffer(r, n // 4)


def rot(g, a, o=(0.0, 0.0)):
    return affinity.rotate(g, a, origin=o)


def shift(g, d):
    return affinity.translate(g, d[0], d[1])


def pr(g, z0, z1):
    return K.prism(g, z0, z1)


def cyl(r, z0, z1, c=(0.0, 0.0), n=64):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((c[0], c[1], z0))


def cone(r0, r1, z0, z1, n=64):
    return mf.Manifold.cylinder(z1 - z0, r0, r1, n).translate((0.0, 0.0, z0))


def skw(x, y, z0, z1):
    return cyl(PIN_R_S, z0, z1, (x, y), 32)


def at_axis(m):
    return m.translate((A[0], A[1], 0.0))


def hexagon(af, deg=0.0):
    return Polygon([pol(af / math.sqrt(3), deg + 60 * i) for i in range(6)])


# ═════════════════ 평면 윤곽 ═════════════════
@lru_cache(None)
def great_plan():
    """큰 바퀴(축이 원점). 살 여섯, 이 두 개를 깎아 낸 표시 자리"""
    g = K.gear(N_G, M_G)
    wins = [Polygon([pol(r, a) for r, a in [(16.0, 60 * i + 14), *[(40.0, 60 * i + 7 + 46 * j / 8) for j in range(9)], (16.0, 60 * i + 46)]]) for i in range(6)]
    pin = circ(9.0, pol(SPR_R, TH_C))                                       # S' 핀 자리는 메움
    mark = Polygon([pol(r, a) for r, a in ((46.6, -8.0), (55.0, -8.0), (55.0, 0.0), (55.0, 8.0), (46.6, 8.0), (46.6, 0.0))])
    return g.difference(unary_union(wins).difference(pin)).difference(mark).difference(circ(BORE, n=96))


def ratchet_outline(n, rt, rr, a0, draw, sense):
    """래칫 둘레. sense = +1: 반시계로 갈수록 낮아지는 이(큰 래칫), -1: 반시계로 갈수록 높아지는 이(작은 래칫). 곧은 면은 골 위로 draw 도 기움"""
    pit, pts = 360.0 / n, []
    for k in range(n):
        a = a0 + pit * k
        if sense > 0:                                                       # 면: 이뿌리(a) → 이끝(a - draw) → 비탈로 내려가 다음 뿌리
            pts += [pol(rr, a), pol(rt, a - draw)]
            pts += [pol(rt - (rt - rr) * i / 8, a - draw + (pit + draw) * i / 8) for i in range(1, 8)]
        else:                                                               # 비탈: 뿌리(a) → 이끝(a + pit + draw) → 면으로 다음 뿌리(a + pit)
            pts += [pol(rr + (rt - rr) * i / 8, a + (pit + draw) * i / 8) for i in range(9)]
    return Polygon(pts).buffer(0)


@lru_cache(None)
def ratchet_L():
    return ratchet_outline(N_L, LRT, LRR, L_A0, LDRAW, 1)


@lru_cache(None)
def ratchet_S():
    return ratchet_outline(N_S, SRT, SRR, R_NA, SDRAW, -1)


def slot_plan():
    """S' 핀이 지나는 긴 홈(큰 래칫 좌표). 양 끝이 멈춤: e = 0 과 e = -TRAVEL"""
    add = (SLOT_W - K.SKEWER_D) / 2 / SPR_R / DEG
    arc = LineString([pol(SPR_R, TH_C + add + (TRAVEL - 2 * add) * i / 40) for i in range(41)])
    return arc.buffer(SLOT_W / 2, 24)


def lr_pins():
    """큰 래칫의 막힌 꼬치 구멍 {이름: 자리}"""
    return {"S 핀": pol(SPR_R, S_ANG), "R 핀": pol(R_PIV, R_PA), "멈춤 핀": pol(STOP_R, STOP_A)}


def lr_windows():
    """큰 래칫의 창(뒤의 큰 바퀴가 도는 것이 보임)"""
    def sec(a0, a1):
        return Polygon([*(pol(34.0, a0 + (a1 - a0) * i / 12) for i in range(13)), *(pol(15.0, a1 - (a1 - a0) * i / 8) for i in range(9))])
    return [sec(122.0, 152.0), sec(214.0, 284.0), sec(322.0, 372.0)]


@lru_cache(None)
def lr_plan():
    g = ratchet_L().difference(unary_union([slot_plan(), circ(BORE, n=96), *lr_windows()]))
    return g.union(unary_union([circ(4.6, p) for p in lr_pins().values()])).difference(unary_union([circ(BORE, n=96), slot_plan()]))


def t_design():
    """걸쇠 T(축 좌표, 쉼 자리 어림). 코의 왼쪽 면이 이의 곧은 면을 받음"""
    arm = Polygon([(1.0, 38.7), (2.1, 38.5), (8.8, 43.6), (16.0, 44.6), (34.0, 45.0), (52.0, 34.0), (64.0, 34.0), (68.0, 40.0), (60.0, 49.0), (34.0, 53.5), (14.0, 53.0), (2.4, 50.5), (2.1, 43.0)])
    return arm.buffer(0.3).buffer(-0.3).union(circ(10.0, PT))


@lru_cache(None)
def t_plan():
    """걸쇠 T(제 축이 원점)"""
    return shift(t_design(), (-PT[0], -PT[1])).difference(circ(TBORE))


def r_frame(u, v):
    """걸쇠 R 코 자리의 좌표(u: 바깥, v: 반시계)"""
    c, s = math.cos(R_NA * DEG), math.sin(R_NA * DEG)
    return u * c - v * s, u * s + v * c


PR = pol(R_PIV, R_PA)


def r_arm():
    nose = [r_frame(*p) for p in ((21.95, 0.75), (21.95, 1.7), (25.0, 7.4), (27.0, 12.0))]
    top = [r_frame(*p) for p in ((34.0, 13.0), (34.0, 4.5), (29.0, 1.8), (24.9, 1.7))]
    return Polygon([*nose, (PR[0] - 1.0, PR[1] - 5.0), (PR[0] + 4.0, PR[1] + 1.0), *top]).buffer(0).buffer(0.3).buffer(-0.3).union(circ(5.6, PR))


# 걸쇠 R 의 꼬리(스프링): 축 둘레에서 반시계 쪽으로 뻗어 멈춤 핀의 바깥쪽에 기댐
def tail_line(lift=0.0):
    """꼬리의 가운데 선(큰 래칫 좌표, 걸쇠가 안 돈 자세). lift: 끝이 바깥(축에서 먼 쪽)으로 휜 양"""
    ps = pol(STOP_R + K.SKEWER_D / 2 + TAIL_T / 2 - TAIL_PRE, STOP_A)
    root = (PR[0] + 3.5 * -math.sin(R_PA * DEG), PR[1] + 3.5 * math.cos(R_PA * DEG))
    end = (ps[0] + (ps[0] - root[0]) * 0.14, ps[1] + (ps[1] - root[1]) * 0.14)
    ux, uy = end[0] - root[0], end[1] - root[1]
    L = math.hypot(ux, uy)
    n = (uy / L, -ux / L)                                                   # 바깥쪽
    out = []
    for i in range(33):
        s = i / 32
        d = lift * (3 * s * s - s ** 3) / 2
        out.append((root[0] + ux * s + n[0] * d, root[1] + uy * s + n[1] * d))
    return LineString(out), L


@lru_cache(None)
def tail_lift(sig):
    """걸쇠가 sig 도 들린 자세에서 꼬리가 멈춤 핀에 닿으려면 끝이 휘어야 하는 양(mm, 걸쇠 좌표)"""
    pin = Point(*pol(STOP_R, STOP_A))
    need = K.SKEWER_D / 2 + TAIL_T / 2
    pin_local = rot(pin, -sig, PR)
    lo, hi = -1.0, 8.0
    for _ in range(30):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if tail_line(m)[0].distance(pin_local) < need else (lo, m)
    return hi


def r_plan(sig=None):
    """걸쇠 R(큰 래칫 좌표, 안 돈 자세). sig 를 주면 그 자세에서 꼬리가 멈춤 핀에 기댄 꼴, None 이면 뽑는 빈 꼴"""
    lift = 0.0 if sig is None else tail_lift(round(sig, 2))
    line = tail_line(lift)[0]
    return unary_union([r_arm(), line.buffer(TAIL_T / 2, 8)]).difference(circ(K.TURN_D / 2, PR, 32))


def r_placed(sig):
    return rot(r_plan(sig), sig, PR)


# ═════════════════ 고무줄 S(S 핀과 S' 핀 사이) ═════════════════
def band_state(e, ea=BAND_EA):
    """큰 래칫이 큰 바퀴보다 e 도 앞선 때(0 = 가장 늘어남): (두 핀 가운데 사이 mm, 핀을 당기는 힘 N, 축 둘레 돌림힘 N mm, 늘어난 몫)"""
    a, b = np.array(pol(SPR_R, TH_C - e)), np.array(pol(SPR_R, S_ANG))
    c = float(np.linalg.norm(b - a))
    strain = max(0.0, (2 * c + math.pi * (K.SKEWER_D + BAND_D) - BAND_C) / BAND_C)
    F = 2 * ea * strain
    u = (b - a) / c
    return c, F, float((a[0] * u[1] - a[1] * u[0]) * F), strain


def band_line(e):
    """고무줄 가운데 선(큰 래칫 좌표): 두 핀을 감은 고리"""
    a, b = pol(SPR_R, TH_C - e), pol(SPR_R, S_ANG)
    rr = PIN_R_S + BAND_D / 2
    return LineString([a, b]).buffer(rr, 24).exterior


def band_plan(e):
    return band_line(e).buffer(BAND_D / 2, 8)


def band_solid(e):
    return pr(band_plan(e), 18.3, 18.3 + BAND_D)


# ═════════════════ 입체(축 좌표, z 는 조립 높이) ═════════════════
@lru_cache(None)
def base_solid():
    """받침판 + 가운데 기둥 + 걸쇠 T 기둥(뒤판 좌표)"""
    pa, pt = A, K.hole(H_T)
    plan = base_solid_plan()
    m = pr(plan, 0.0, Z_BASE)
    m += cyl(13.0, Z_BASE, ZG[0] - 0.0, pa) - cyl(POST_R, 0, 9, pa)
    m += cyl(POST_R, Z_BASE, POSTZ, pa, 96)
    m += cyl(9.0, Z_BASE, ZL[0], pt) + cyl(TPOST_R, ZL[0] - 0.01, ZCAPT[0] - 0.4, pt)
    for h, z1 in ((H_A, POSTZ), (H_T, ZCAPT[0]), *[(h, Z_BASE) for h in HOLDS]):
        m -= cyl(K.FIT_D / 2, -1, z1 + 1, K.hole(h), 48)
    return m


@lru_cache(None)
def great_solid():
    m = pr(great_plan(), *ZG)
    m = (m + cyl(13.0, ZG[1] - 0.01, ZL[0], n=96)) - cyl(BORE + 0.003, 0, 20, n=96)
    return m - cyl(K.FIT_D / 2, ZG[1] - BLIND, ZG[1] + 1, pol(SPR_R, TH_C), 48)


@lru_cache(None)
def lr_solid():
    m = pr(lr_plan(), *ZL)
    m = (m + cyl(HUB_R, ZL[1] - 0.01, ZF[0], n=96)) - cyl(BORE + 0.003, 0, 30, n=96)
    for p in lr_pins().values():
        m -= cyl(K.FIT_D / 2, ZL[1] - BLIND, ZL[1] + 1, p, 48)
    pv = lr_pins()["R 핀"]                                                   # R 핀 둘레의 턱: 꼬치가 짧게 나옴
    return m + cyl(5.2, ZL[1] - 0.01, ZF[0] - 0.3, pv, 48) - cyl(K.FIT_D / 2, ZL[1] - BLIND, ZF[0] + 1, pv, 48)


CORD_HOLE = pol(19.8, 25.0)


@lru_cache(None)
def barrel_solid():
    m = pr(ratchet_S(), *ZF)
    m += cyl(FL_R, ZF[1] - 0.01, Z_DR[0])
    m += cyl(DR_R, Z_DR[0] - 0.01, Z_DR[1])
    m += cone(DR_R, FL_R, Z_DR[1] - 0.01, 36.0) + cyl(FL_R, 35.99, 37.0)
    m += pr(hexagon(HEX_AF), 36.99, Z_HEX[1])
    m -= cyl(BORE, 0, 60, n=96)
    return m - cyl(1.1, ZF[0] - 1, Z_DR[0] + 0.5, CORD_HOLE, 24)


@lru_cache(None)
def crank_solid():
    """손잡이 판(축 좌표, 처음 손잡이 방향 HAND_A)"""
    h = pol(HAND_R, HAND_A)
    plan = unary_union([circ(19.0), LineString([(0, 0), h]).buffer(BOSS_H + 1.0), circ(BOSS_H + 1.0, h)])
    m = pr(plan, *ZC) + cyl(BOSS_H, ZC[1] - 0.01, BOSS_Z, h)
    m -= pr(hexagon(HEX_AF + 2 * HEX_G), ZC[0] - 1, ZC[1] + 1)
    return m - cyl(K.FIT_D / 2, BOSS_Z - HAN_IN, BOSS_Z + 1, h, 48)


def cap_solid(r, z):
    return cyl(r, *z) - cyl(K.FIT_D / 2, z[0] - 1, z[1] + 1, n=48)


@lru_cache(None)
def t_solid():
    """걸쇠 T(제 축이 원점)"""
    return pr(t_plan(), *ZL)


@lru_cache(None)
def r_solid(sig):
    return pr(r_placed(sig), *ZF)


def r_solid_free():
    return pr(r_plan(None), *ZF)


def cup_body():
    """추 통(고리 꼭대기가 y = 0, 가운데 x = 0, z = 0 이 가운데). 동전 우물 둘은 위가 열림"""
    d = CUP_Z[1] - CUP_Z[0]
    y1 = -CUP_LUG
    y0 = y1 - CUP_H
    m = pr(box(-CUP_W / 2, y0, CUP_W / 2, y1), -d / 2, d / 2)
    for x in (-13.3, 13.3):
        w = mf.Manifold.cylinder(WELL_D + 1, WELL_R, WELL_R, 64).rotate((-90.0, 0.0, 0.0)).translate((x, y1 - WELL_D, 0.0))
        m -= w
    lug = pr(box(-3.0, y1 - 0.01, 3.0, 0.0).union(circ(3.0, (0.0, -3.0))).intersection(box(-3.0, y1 - 0.01, 3.0, 0.0)), -2.5, 2.5)
    hole = cyl(1.5, -5, 5, (0.0, -3.0), 24)
    return (m + lug) - hole


def cup_asm(top):
    return cup_body().translate((A[0] + CUP_X, top, (CUP_Z[0] + CUP_Z[1]) / 2))


def place(m, deg):
    return at_axis(m.rotate((0.0, 0.0, deg)))


# ═════════════════ 움직임 풀이 ═════════════════
def _seek(hit_fn, lift, into, step=0.5):
    """lift 자세에서 into 쪽으로 돌려 처음 닿는 각"""
    s = lift
    while not hit_fn(s + into * step):
        s += into * step
        if abs(s - lift) > 60:
            break
    lo, hi = s, s + into * step
    for _ in range(12):
        m = (lo + hi) / 2
        lo, hi = (lo, m) if hit_fn(m) else (m, hi)
    return lo


@lru_cache(None)
def t_sig(phi_l, e=0.0):
    """큰 래칫이 phi_l 도 돈 때 걸쇠 T 가 제 무게로 내려앉는 각(반시계가 내려앉는 쪽). e: 두 윤곽이 통통한 양"""
    L = rot(lr_plan(), phi_l)
    T = t_design().difference(circ(TBORE, PT))
    if e:
        L, T = L.buffer(e), T.buffer(e)
    shapely.prepare(L)
    return round(_seek(lambda s: L.intersection(rot(T, s, PT)).area > 1e-4, -14.0, 1), 3)


@lru_cache(None)
def r_sig(psi, e=0.0):
    """통이 큰 래칫에 대해 psi 도 돈 때 걸쇠 R 의 각(시계가 내려앉는 쪽, + 가 들림)"""
    S = rot(ratchet_S(), psi)
    R = r_arm().difference(circ(K.TURN_D / 2, PR))
    if e:
        S, R = S.buffer(e), R.buffer(e)
    shapely.prepare(S)
    return round(_seek(lambda s: S.intersection(rot(R, s, PR)).area > 1e-4, 16.0, -1), 3)


@lru_cache(None)
def r_max():
    """감는 동안 걸쇠 R 이 가장 많이 들리는 각"""
    return max(r_sig(round(float(p), 2)) for p in np.arange(0.0, 18.0, 0.5))


def cup_top(phi_b):
    """통의 절대 각 phi_b 에서 추 통 고리 꼭대기 y(감긴 줄 길이만큼, 끝에서 멈춤)"""
    return min(max(CUP_TOP0 - CORD_R * phi_b * DEG, CUP_TOP_MIN), CUP_TOP_MAX)


def state(phi, e=0.0, psi=0.0):
    """자세: 큰 바퀴 phi, 큰 래칫 phi + e, 통 phi + e + psi"""
    phi_l = phi + e
    return dict(phi=phi, e=e, psi=psi, phi_l=phi_l, phi_b=phi_l + psi, pin=TH_C - e, t=t_sig(round(phi_l % 18.0, 2)), r=r_sig(round(psi % 18.0, 2)), cup=cup_top(phi_l + psi))


def statics():
    pt = K.hole(H_T)
    z = dict(axle=60, t=30, b=15)
    return {"받침판": base_solid(), "축 꼬치": skw(*A, -6.0, -6.0 + z["axle"]), "T 꼬치": skw(*pt, -8.0, -8.0 + z["t"]), **{f"{h} 꼬치": skw(*K.hole(h), -6.0, -6.0 + z["b"]) for h in HOLDS},
            "큰 마개": at_axis(cap_solid(CAP_R, ZCAP)), "작은 마개": cap_solid(CAPT_R, ZCAPT).translate((pt[0], pt[1], 0)),
            "뒤판": pr(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(unary_union([K.fit_hole(*K.hole(h)) for h in (H_A, H_T, *HOLDS)])), -K.BOARD_T, -0.001),
            "바닥판": mf.Manifold.cube((240.0, K.BASE_T - 0.01, 96.0)).translate((-120.0, 0.0, -63.0))}


def lr_parts(s):
    """큰 래칫과 함께 도는 것(축 좌표)"""
    d = {"큰 래칫": lr_solid(), "고무줄 S": band_solid(round(s["e"], 2)), "걸쇠 R": r_solid(s["r"])}
    d["S 핀"] = skw(*lr_pins()["S 핀"], ZL[1] - BLIND, ZL[1] - BLIND + 15.0)
    for nm in ("R 핀", "멈춤 핀"):
        d[nm] = skw(*lr_pins()[nm], ZL[1] - BLIND, ZL[1] - BLIND + 20.0)
    for nm, k, z in (("S 고리", "S 핀", ZF[0]), ("R 고리", "R 핀", ZF[1] + 0.4)):
        p = lr_pins()[k]
        d[nm] = cyl(K.RING_OD / 2, z, z + 4.0, p) - cyl(K.RING_D / 2, 0, 60, p, 48)
    return d


def s_pin_solid():
    """S' 핀과 고리(큰 바퀴 좌표)"""
    p = pol(SPR_R, TH_C)
    return skw(*p, ZG[1] - BLIND, ZG[1] - BLIND + 20.0), cyl(K.RING_OD / 2, ZF[0], ZF[0] + 4.0, p) - cyl(K.RING_D / 2, 0, 60, p, 48)


def movers(s):
    pt = K.hole(H_T)
    h = pol(HAND_R, HAND_A + s["phi_b"])
    pin, ring = s_pin_solid()
    d = {"큰 바퀴": place(great_solid(), s["phi"]), "S' 핀": place(pin, s["phi"]), "S' 고리": place(ring, s["phi"])}
    for nm, m in lr_parts(s).items():
        d[nm] = place(m, s["phi_l"])
    d["감는 통"] = place(barrel_solid(), s["phi_b"])
    d["손잡이 판"] = place(crank_solid(), s["phi_b"])
    d["손잡이 꼬치"] = skw(A[0] + h[0], A[1] + h[1], BOSS_Z - HAN_IN, BOSS_Z - HAN_IN + SK_HAN)
    d["걸쇠 T"] = t_solid().rotate((0, 0, s["t"])).translate((pt[0], pt[1], 0))
    d["추 통"] = cup_asm(s["cup"])
    return d


def poses():
    """한 번 가고 감고 따라잡는 차례"""
    out = [state(float(p)) for p in np.arange(0.0, 36.1, 3.0)]
    for i in range(1, 9):
        out.append(state(36.0 + 24.0 * i / 8 * 0.5, -12.0 * i / 8 * 1.0, -72.0 * i / 8))
    out += [state(48.0, -float(q), -72.0) for q in (16, 20, 22, TRAVEL)]
    out += [state(48.0, -float(q), -72.0) for q in (18, 9, 0)]
    out += [state(float(p), 0.0, -72.0) for p in (54.0, 63.0, 72.0)]
    return out


def overlaps():
    st = statics()
    worst, who, n = 0.0, "없음", 0
    skip = {frozenset(("고무줄 S", k)) for k in ("S 핀", "S' 핀", "S 고리", "S' 고리")}     # 고무줄은 핀에 감겨 닿음
    for s in poses():
        mv = movers(s)
        items = list(mv.items())
        n += 1
        for i, (a, ma) in enumerate(items):
            for b, mb in [*items[i + 1:], *st.items()]:
                v = 0.0 if frozenset((a, b)) in skip else X.hit(ma, mb)
                if v > worst:
                    worst, who = v, f"{a}와 {b}(G {s['phi']:.0f}, 차 {s['e']:.0f}, 감음 {s['psi']:.0f})"
    cup = cup_asm(CUP_TOP_MAX)
    for ph in range(0, 360, 6):                                 # 추가 가장 높을 때 큰 래칫이 어느 각이어도 안 닿음
        for a, ma in lr_parts(state(float(ph % 36))).items():
            v = X.hit(place(ma, float(ph)), cup)
            if v > worst:
                worst, who = v, f"{a}와 추 통(추가 맨 위, 큰 래칫 {ph})"
    items = list(st.items())
    for i, (a, ma) in enumerate(items):
        for b, mb in items[i + 1:]:
            v = 0.0 if {a, b} == {"뒤판", "바닥판"} else X.hit(ma, mb)     # 뒤판은 바닥판 홈에 꽂힘
            if v > worst:
                worst, who = v, f"{a}와 {b}"
    return worst, who, n


# ═════════════════ 셈 ═════════════════
def volume(m):
    return float(m.volume())


def cup_mass():
    return volume(cup_body()) * RHO + COINS * COIN_G


def torques():
    """(추의 돌림힘, 고무줄 가장 늘어남, 가장 덜 늘어남, 걸쇠 R 이 감을 때 막는 돌림힘) N mm"""
    w = cup_mass() * G9 * CORD_R
    tc, te = band_state(0.0)[2], band_state(-TRAVEL)[2]
    L = tail_line()[1]
    lift = tail_lift(round(r_max() + 0.5, 2))
    F = 3 * E_SPR * (ZF[1] - ZF[0]) * TAIL_T ** 3 / 12 / L ** 3 * lift       # 코가 이끝에 올라간 때 꼬리의 힘
    arm_t = math.hypot(STOP_R * math.cos(STOP_A * DEG) - PR[0], STOP_R * math.sin(STOP_A * DEG) - PR[1])
    nose = F * arm_t / math.hypot(r_frame(22.0, 1.0)[0] - PR[0], r_frame(22.0, 1.0)[1] - PR[1])
    ramp = math.atan((SRT - SRR) / (SRR * 18.0 * DEG))
    drag = nose * math.tan(ramp + math.atan(0.5)) * SRT
    return w, tc, te, drag


def g_friction(mu):
    """큰 바퀴가 기둥에서 도는 마찰 돌림힘 N mm(바퀴 무게 + 고무줄이 당기는 힘)"""
    m = volume(great_solid()) * RHO
    return mu * (m * G9 + band_state(-TRAVEL)[1]) * BORE


def click_moment(kind):
    """걸린 면이 걸쇠를 미는 힘의, 걸쇠 축 둘레 모멘트(힘 1 N 당, + = 더 물림, 마찰 없이)"""
    if kind == "T":
        p0, p1, piv, sense, tang = np.array(pol(LRR, L_A0)), np.array(pol(LRT, L_A0 - LDRAW)), np.array(PT), 1.0, -1.0
    else:
        p0, p1, piv, sense, tang = np.array(pol(SRR, R_NA)), np.array(pol(SRT, R_NA + SDRAW)), np.array(PR), -1.0, 1.0
    d = (p1 - p0) / np.linalg.norm(p1 - p0)
    n = np.array([-d[1], d[0]])
    mid = (p0 + p1) / 2
    ccw = np.array([-mid[1], mid[0]]) / np.linalg.norm(mid)
    if float(n @ ccw) * tang < 0:
        n = -n
    r = mid - piv
    return float(r[0] * n[1] - r[1] * n[0]) * sense


def backlash():
    """감기 시작할 때 큰 래칫이 걸쇠 T 에 잡히기까지 뒤로 가는 각: (가장 큰 값, 막히지 않는 자리 수). 면은 18도마다 있음"""
    body = t_design().difference(circ(TBORE, PT))
    worst, bad = 0.0, 0
    for p in np.arange(0.5, 18.0, 1.5):
        T = rot(body, t_sig(round(float(p), 2)), PT)
        d = next((float(d) for d in np.arange(0.3, 19.0, 0.3) if rot(lr_plan(), float(p - d)).intersection(T).area > 0.01), None)
        if d is None:
            bad += 1
        else:
            worst = max(worst, d)
    return worst, bad


def arm_stress(plan_line, F, w, b):
    """걸쇠 팔: 코에서 축까지 누를 때 가운데선이 힘의 선에서 벗어난 만큼의 굽힘 + 누름"""
    p0, p1 = np.array(plan_line[0]), np.array(plan_line[-1])
    u = (p1 - p0) / np.linalg.norm(p1 - p0)
    ecc = max(abs(float((np.array(q) - p0)[0] * u[1] - (np.array(q) - p0)[1] * u[0])) for q in plan_line)
    return F * ecc / (b * w * w / 6) + F / (b * w)


T_CENTER = [(0.8, 40.0), (6.0, 47.0), (24.0, 49.0), (43.0, 46.0), PT]


def r_center():
    return [r_frame(23.0, 1.2), r_frame(29.0, 7.0), r_frame(31.5, 12.0), PR]


def stresses():
    """[(이름, 응력, 한계)]"""
    H = X.HOLD
    d = K.SKEWER_D
    torque = H * HAND_R                                                     # 손잡이를 한 손으로 세게
    f_r, f_s = torque / SRR, torque / SPR_R
    wpost = math.pi * ((2 * POST_R) ** 4 - K.FIT_D ** 4) / (32 * 2 * POST_R)
    wt = math.pi * ((2 * TPOST_R) ** 4 - K.FIT_D ** 4) / (32 * 2 * TPOST_R)
    f_t = H * R_GT / LRR                                                    # 큰 바퀴를 거꾸로 세게 돌릴 때 걸쇠 T
    tail = tail_lift(round(r_max() + 0.5, 2))
    Lt = tail_line()[1]
    return [
        ("가운데 기둥 뿌리(손잡이 판 앞 끝을 옆으로 밂, 층 사이)", 1.5 * H * (POSTZ - Z_BASE) / wpost, X.LIM_X),
        ("걸쇠 T 기둥 뿌리(층 사이)", 1.5 * f_t * (ZL[1] - ZL[0]) / wt, X.LIM_X),
        ("S' 핀 꼬치(큰 바퀴를 붙잡고 손잡이를 거꾸로 세게)", X.skewer(f_s, ZL[0] + 3.0 - ZG[1], d, "외팔"), X.LIM_SK),
        ("걸쇠 R 축 꼬치", X.skewer(f_r, (ZF[0] + ZF[1]) / 2 - (ZF[0] - 0.3), d, "외팔"), X.LIM_SK),
        ("걸쇠 R 팔", arm_stress(r_center(), f_r, 10.0, ZF[1] - ZF[0]), X.LIM_P),
        ("걸쇠 T 팔", arm_stress(T_CENTER, f_t, 8.0, ZL[1] - ZL[0]), X.LIM_P),
        ("큰 래칫 이(뿌리 눕힌 판)", f_t * (LRT - LRR) / ((ZL[1] - ZL[0]) * (LRR * 18 * DEG) ** 2 / 6), X.LIM_P),
        ("작은 래칫 이", f_r * (SRT - SRR) / ((ZF[1] - ZF[0]) * (SRR * 18 * DEG) ** 2 / 6), X.LIM_P),
        ("손잡이 꼬치 휨(10 뉴턴으로 돌릴 때)", X.skewer(10.0, BOSS_Z - HAN_IN + SK_HAN - 6.0 - BOSS_Z, d, "외팔"), X.LIM_SK),
        ("걸쇠 R 꼬리(코가 이끝에 오를 때)", 1.5 * E_SPR * TAIL_T * tail / Lt ** 2, X.LIM_P),
    ]


def locks():
    """손잡이로 감을 때: 마찰이 얼마가 되어야 걸리는가, 손 힘"""
    J = X.Journal((ZF[0], ZF[1] + 4), (Z_DR[1], POSTZ), (BORE, BORE), 13.0, 13.0)
    h = pol(HAND_R, HAND_A)
    mid = (h[0], h[1], BOSS_Z + 6.0)
    end = (h[0], h[1], BOSS_Z - HAN_IN + SK_HAN - 2.0)
    hands = X.pushes(mid, end, (-1.0, 0.0, 0.0))
    lk = X.turn_lock(J, hands)
    w, tc, te, drag = torques()
    cord = (np.array((0.0, -cup_mass() * G9, 0.0)), np.array((CUP_X, 0.0, (Z_DR[0] + Z_DR[1]) / 2)))
    need = X.turn_need(J, 0.5, hands, loads=[cord], torque=drag)
    return lk, need


# ═════════════════ 손가락 끼임 ═════════════════
def nip_bodies(e):
    G = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    pt = K.hole(H_T)
    base = base_solid_plan().difference(circ(R_GT + 0.5, A))                 # 큰 바퀴(반지름 51) 뒤에 가려진 팔은 손가락이 못 감
    d = {
        "받침판": ("fix", G(base), Z_BASE),
        "큰 바퀴": ("G", G(great_plan()), ZG[1]),
        "큰 래칫": ("L", G(lr_plan()), ZL[1]),
        "걸쇠 R": ("R", G(shift(r_placed(r_sig(0.0)), (-PR[0], -PR[1])).union(circ(K.RING_OD / 2))), ZF[1]),
        "감는 통": ("B", G(unary_union([ratchet_S(), circ(FL_R)])), Z_HEX[1]),
        "손잡이 판": ("B", G(unary_union([circ(19.0), LineString([(0, 0), pol(HAND_R, HAND_A)]).buffer(BOSS_H + 1.0)])), BOSS_Z),
        "걸쇠 T": ("T", G(t_plan()), ZL[1]),
    }
    return d


def nip_pose(phi, ee, psi, e, sig=None):
    phi_l = phi + ee
    pt = K.hole(H_T)
    sig_t = t_sig(round(phi_l % 18.0, 2), e)
    sig_r = r_sig(round(psi % 18.0, 2), e) if sig is None else sig
    pr_w = pol(R_PIV, R_PA + phi_l, A)
    return {"G": (phi, A), "L": (phi_l, A), "R": (phi_l + sig_r, pr_w), "B": (phi_l + psi, A), "T": (sig_t, pt)}


@lru_cache(None)
def r_top(e=0.0):
    """감기 시작에서 걸쇠 R 이 가장 높이 들리는 감은 각"""
    return float(max(np.arange(0.0, 18.0, 0.1), key=lambda t: r_sig(round(float(-t % 18.0), 2), e)))


def r_hi(e=0.0):
    return r_sig(round(-r_top(e) % 18.0, 2), e)


def tail_moment():
    """코가 이끝에 오른 때 꼬리가 걸쇠 R 을 누르는 돌림힘 N mm"""
    L = tail_line()[1]
    F = 3 * E_SPR * (ZF[1] - ZF[0]) * TAIL_T ** 3 / 12 / L ** 3 * tail_lift(round(r_max() + 0.5, 2))
    return F * math.hypot(STOP_R * math.cos(STOP_A * DEG) - PR[0], STOP_R * math.sin(STOP_A * DEG) - PR[1])


class Nip(X.Pinch):
    pass


def nip():
    turn = "꼬치와 기둥 둘레로 도는 것은 윤곽이 통통해져도 자리가 안 바뀜(걸쇠는 통통한 윤곽끼리 닿는 각을 풂)"
    paths = [
        X.Path("추가 내려가며 감(큰 바퀴, 큰 래칫, 통이 함께)", lambda t, e: nip_pose(t, 0.0, 0.0, e), 0.0, 18.0, "swing", weight={"B": torques()[0]}, same=turn),
        X.Path("손잡이로 감음(통만 거꾸로, 걸쇠 R 은 들린 자리)", lambda t, e: nip_pose(0.0, 0.0, -t, e, r_hi(e)), 0.0, 72.0, "swing", hand=[("B", pol(HAND_R, HAND_A))], same=turn),
        X.Path("감는 손이 걸쇠 R 을 이 하나만큼 밀어 올림", lambda t, e: nip_pose(0.0, 0.0, -t, e), 0.0, lambda e: r_top(e), "oneway", hand=[("B", pol(HAND_R, HAND_A))], same=turn),
        X.Path("걸쇠 R 이 꼬리의 힘만으로 떨어짐", lambda t, e: nip_pose(0.0, 0.0, -r_top(e), e, r_hi(e) + t * (r_sig(0.0, e) - r_hi(e))), 0.0, 1.0, "oneway", weight={"R": tail_moment()}, same=turn),
        X.Path("고무줄이 줄어듦(큰 바퀴가 큰 래칫보다 앞섬)", lambda t, e: nip_pose(t, -t, -72.0, e), 0.0, TRAVEL, "swing", hand=[("G", (R_GT - 1.0, 0.0))], same=turn),
    ]
    play = [(0, 0.25, 0), (0, 0, -0.25)]
    deep = "걸쇠 R 은 큰 래칫 이끝(반지름 42) 안에서 큰 래칫 앞을 돌고, 그 사이를 큰 래칫 판이 막음"
    skip = {frozenset(("걸쇠 R", "큰 바퀴")): deep, frozenset(("걸쇠 R", "받침판")): deep,
            frozenset(("걸쇠 R", "손잡이 판")): f"앞뒤로 {ZC[0] - ZF[1]:.1f} mm 떨어져 지름 16 손가락이 둘에 함께 닿지 못함"}
    return Nip(nip_bodies, paths, plays={"G": play, "L": play, "B": play, "T": play, "R": play}, skip=skip)


# ═════════════════ 뽑는 자세 ═════════════════
def _flat(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def make_base():
    return _flat(base_solid())


def make_t():
    return _flat(t_solid())


def make_cup():
    return _flat(cup_body().rotate((90.0, 0.0, 0.0)))


PARTS = [
    dict(file="321-base.stl", label="받침판과 기둥(한 몸)", count=1, make=make_base, pose="판을 바닥에 두고 기둥이 위로 서게 뽑아요"),
    dict(file="321-great.stl", label="큰 바퀴 G", count=1, make=lambda: _flat(great_solid()), pose="구멍이 있는 앞면이 위로 오게 눕혀 뽑아요"),
    dict(file="321-ratchet.stl", label="큰 래칫", count=1, make=lambda: _flat(lr_solid()), pose="막힌 구멍이 있는 앞면이 위로 오게 눕혀 뽑아요"),
    dict(file="321-click-r.stl", label="걸쇠 R(꼬리 스프링 한 몸)", count=1, make=lambda: _flat(r_solid_free()), pose="눕혀 뽑아요"),
    dict(file="321-barrel.stl", label="감는 통(작은 래칫 한 몸)", count=1, make=lambda: _flat(barrel_solid()), pose="작은 래칫을 바닥에 두고 세워 뽑아요"),
    dict(file="321-crank.stl", label="감는 손잡이 판", count=1, make=lambda: _flat(crank_solid()), pose="판을 바닥에 두고 뽑아요"),
    dict(file="321-click-t.stl", label="걸쇠 T", count=1, make=make_t, pose="눕혀 뽑아요"),
    dict(file="321-cap.stl", label="큰 마개", count=1, make=lambda: _flat(cap_solid(CAP_R, ZCAP)), pose="눕혀 뽑아요"),
    dict(file="321-cap-t.stl", label="작은 마개", count=1, make=lambda: _flat(cap_solid(CAPT_R, ZCAPT)), pose="눕혀 뽑아요"),
    dict(file="321-cup.stl", label="추 통(동전 칸 둘)", count=1, make=make_cup, pose="동전 칸이 위로 열리게 뽑아요"),
]
SKEWERS = [
    dict(len=60, count=1, use="가운데 축(받침판 기둥 속으로)", at=[H_A]),
    dict(len=30, count=1, use="걸쇠 T 축", at=[H_T]),
    dict(len=30, count=1, use="감는 손잡이", at=["손잡이 판"]),
    dict(len=20, count=1, use="S' 핀", at=["큰 바퀴"]),
    dict(len=20, count=1, use="걸쇠 R 축", at=["큰 래칫"]),
    dict(len=20, count=1, use="걸쇠 R 꼬리가 기대는 핀", at=["큰 래칫"]),
    dict(len=15, count=1, use="S 핀", at=["큰 래칫"]),
    dict(len=15, count=len(HOLDS), use="받침판 팔 끝", at=list(HOLDS)),
]
RINGS = {2: 0, 4: 3}
BUY = [("면실(굵기 1 mm 안팎)", "30 cm 1줄"), ("작은 고무줄(납작하게 폈을 때 약 55 mm, 굵기 1.5 mm 안팎)", "1개(여분 1개)"), ("추: 100원 동전", f"{COINS}개")]
CUT_TXT = "60 mm 1개, 30 mm 2개, 20 mm 3개, 15 mm 7개"

GUIDE = dict(
    principle="추가 감는 통을 돌리면 걸쇠 R 이 큰 래칫을 끌고, 큰 래칫은 고무줄 S 를 늘이며 큰 바퀴 G 를 끌어요. 추를 다시 감는 동안에는 걸쇠 T 가 큰 래칫을 붙잡고, 늘었던 고무줄이 줄어들며 큰 바퀴를 계속 돌려요.",
    steps=[
        f"받침판을 뒤판에 대고 {H_A} 구멍에 60 mm 꼬치, {H_T} 구멍에 30 mm 꼬치, {HOLD_TXT} 구멍에 15 mm 꼬치를 하나씩 꽂아요.",
        "큰 바퀴 G 에 20 mm 꼬치(S' 핀)를 앞에서 꽂고 가운데 기둥에 끼워요.",
        "큰 래칫에 15 mm 꼬치(S 핀) 1개와 20 mm 꼬치 2개를 앞에서 꽂아요. 큰 래칫의 긴 홈에 S' 핀이 지나가게 기둥에 끼워요.",
        "고무줄을 S' 핀과 S 핀에 걸고 4 mm 고리를 하나씩 눌러요. 걸쇠 R 은 R 핀에 얹고 4 mm 고리를 눌러요. 꼬리는 멈춤 핀 바깥에 기대요.",
        "감는 통에 30 cm 실을 묶고 가운데 기둥에 끼워요. 실은 통의 왼쪽으로 내려요. 손잡이 판을 끼우고 큰 마개를 눌러요.",
        "손잡이 판에 30 mm 꼬치를 꽂아요. 걸쇠 T 를 기둥에 끼워 작은 마개를 누르고, 코는 큰 래칫 이에 얹어요.",
        "추 통의 두 칸에 100원 동전을 9개씩 넣고 실 끝을 고리에 묶어요. 손가락을 큰 바퀴에 살짝 대고 손잡이를 시계 방향으로 감아요.",
    ],
    ask=["손잡이를 감는 동안에도 큰 바퀴의 이 빠진 자리가 같은 쪽으로 가는 것은 무엇 때문일까요?", "걸쇠 T 를 손끝으로 살짝 들고 감으면 큰 바퀴는 어떻게 될까요?"],
    simplify=[
        "모델은 큰 바퀴의 빠르기를 시계의 탈진기가 정해요. 여기에는 탈진기가 없어서 손가락을 큰 바퀴에 살짝 대어 천천히 가게 해요.",
        "바퀴가 모인 축은 모델보다 22.5 mm 위(K11)예요. 걸쇠 T 의 축은 Q15 로, 코가 닿는 곳이 위쪽 가운데예요.",
        "모델의 철사 스프링 S 는 고무줄로 바꿨어요. 늘어났다가 줄어들며 큰 바퀴를 끌어요. 핀 자리도 고무줄에 맞게 옮겼어요.",
        "고무줄이 늘고 주는 폭은 18도에서 24도로 늘렸어요. 큰 래칫이 이 하나(18도)만큼 뒤로 밀려도 큰 바퀴가 더 가게 하려는 거예요.",
        "모델의 걸쇠 R 을 누르는 판 스프링은 걸쇠와 한 몸인 꼬리로 만들었어요. 큰 바퀴의 이 두 개를 깎아 도는 표시로 삼았어요.",
        "모델의 네모 굴대(열쇠로 감는 곳) 대신 손잡이를 달았고, 추는 동전을 넣은 통이에요.",
    ],
    note="걸쇠 R 의 얇은 꼬리는 조심해서 떼어요. 가운데 기둥과 바퀴 구멍은 뽑은 뒤 한 번 문질러 다듬어요. 고무줄이 너무 굵으면 큰 래칫이 큰 바퀴보다 앞서지 못하니 가는 것을 써요.",
)


def draw_assembly():
    f = K.Fig(1180, 760)
    f.text(20, 28, f"{NO} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 50, "추가 감는 통, 큰 래칫, 고무줄 S 를 거쳐 큰 바퀴를 반시계로 돌려요. 손잡이를 시계 방향으로 감는 동안에는 걸쇠 T 가 큰 래칫을 붙잡아요.", "s", "start", px=True)
    f.at(560, 700, 3.6)
    f.board(cols=("A", "U"), rows=(1, 15))
    s = state(0.0)

    def draw(g, fill, line, op=0.95, c=A):
        f.path(shift(g, c), fill, line, 0.9, op)
    pt = K.hole(H_T)
    draw(base_solid_plan(), "#fde3c4", "#b45309", 0.9, (0, 0))
    draw(great_plan(), "#fdba74", "#b45309")
    draw(lr_plan(), "#cbd5e1", "#334155", 0.95)
    draw(band_plan(0.0), "#2563eb", "#1e3a8a", 1.0)
    draw(r_placed(s["r"]), "#fca5a5", "#b91c1c")
    draw(ratchet_S().difference(circ(BORE)), "#fde047", "#a16207", 0.9)
    draw(circ(FL_R).difference(circ(BORE)), "#fef9c3", "#a16207", 0.75)
    draw(rot(crank_plan(), s["phi_b"]), "#86efac", "#15803d", 0.55)
    draw(circ(CAP_R), "#e2e8f0", "#475569")
    draw(rot(t_plan(), s["t"]), "#a78bfa", "#5b21b6", 0.95, pt)
    draw(circ(CAPT_R), "#e2e8f0", "#475569", 1.0, pt)
    top = s["cup"]
    f.line(A[0] + CUP_X, A[1], A[0] + CUP_X, top - 3.0, "dim")
    f.path(box(A[0] + CUP_X - CUP_W / 2, top - CUP_LUG - CUP_H, A[0] + CUP_X + CUP_W / 2, top - CUP_LUG), "#fde047", "#a16207", 1.0, 0.95)
    f.path(box(A[0] + CUP_X - 3, top - CUP_LUG, A[0] + CUP_X + 3, top), "#fde047", "#a16207", 1.0, 0.95)
    for p in [pol(SPR_R, TH_C, A), pol(SPR_R, S_ANG, A), pol(R_PIV, R_PA, A), pol(STOP_R, STOP_A, A)]:
        f.skewer_end(*p, name="")
    for h in (H_A, H_T, *HOLDS):
        f.skewer_end(*K.hole(h), name=h, dy=8.0)
    h = pol(HAND_R, HAND_A, A)
    f.skewer_end(*h, name="")
    f.arc_arrow(A[0], A[1], 58.0, 205.0, 250.0)
    f.arc_arrow(A[0], A[1], 32.0, 130.0, 60.0)
    f.label(*pol(R_GT - 2, 205, A), -130, 116, "큰 바퀴 G", "start")
    f.label(*pol(47.5, 0, A), 116, 118, "이 빠진 표시", "start")
    f.label(*pol(40, 135, A), -130, 158, "큰 래칫", "start")
    f.label(*pol(26.0, 235, A), -130, 176, "고무줄 S", "start")
    f.label(*pol(SPR_R, TH_C, A), -130, 140, "S' 핀", "start")
    f.label(*pol(SPR_R, S_ANG, A), 116, 56, "S 핀", "start")
    f.label(pt[0] - 28, pt[1] + 9, 116, 170, "걸쇠 T", "start")
    f.label(*(A[0] + r_frame(28, 6)[0], A[1] + r_frame(28, 6)[1]), 116, 74, "걸쇠 R", "start")
    f.label(A[0] + 11, A[1] - 18, 116, 96, "감는 통", "start")
    f.label(h[0], h[1], 116, 150, "감는 손잡이", "start")
    f.label(A[0] + CUP_X - 8, top - CUP_LUG - 9, -130, 56, "추 통(동전)", "start")
    K.notes(f, 724, ["● 왼쪽 굽은 화살표: 큰 바퀴가 가는 쪽. 손잡이 위 화살표: 감는 쪽(시계 방향)."])
    return f.save(f"{NO}-assembly.svg", f"{NO} {NAME} 조립 그림")


def base_solid_plan():
    pt = K.hole(H_T)
    arms = [LineString([A, K.hole(h)]).buffer(6.0) for h in HOLDS]
    return unary_union([circ(18.0, A), circ(11.0, pt), LineString([A, pt]).buffer(8.0), *arms, *[circ(8.0, K.hole(h)) for h in HOLDS]])


def crank_plan():
    h = pol(HAND_R, HAND_A)
    return unary_union([circ(19.0), LineString([(0, 0), h]).buffer(BOSS_H + 1.0)])


def draw_parts():
    g = K.Fig(1400, 1000)
    g.text(20, 28, f"{NO} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"base": (150, 290, 1.2), "great": (450, 250, 2.4), "ratchet": (740, 250, 2.4), "click-r": (1060, 250, 3.0),
          "barrel": (150, 680, 2.6), "crank": (400, 680, 2.6), "click-t": (650, 680, 2.4), "cap": (840, 680, 2.6), "cap-t": (940, 680, 2.6), "cup": (1180, 680, 2.6)}
    more = {"base": [f"기둥 둘(굵은 것 지름 {2 * POST_R:g})"], "great": ["이 48개, 이끝 반지름 51"], "ratchet": ["이 20개, 긴 홈은 S' 핀의 멈춤"],
            "click-r": [f"꼬리 두께 {TAIL_T:g}"], "barrel": ["작은 래칫 이 20개, 육각 24"], "crank": [f"손잡이 구멍은 축에서 {HAND_R:g}"], "click-t": ["축 구멍 지름 12.5"],
            "cap": [f"지름 {2 * CAP_R:g}"], "cap-t": [f"지름 {2 * CAPT_R:g}"], "cup": [f"칸 지름 {2 * WELL_R:g}, 깊이 {WELL_D:g}"]}
    for p in PARTS:
        k = p["file"][4:-4]
        m = p["make"]()
        cx, cy, s = at[k]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 16, p["label"].split("(")[0], "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        g.path(K.D.man_slice(m, float(b[5] - 0.3)), "none", K.D.C["part_s"], 0.8, 0.9)
        g.dimension(-hw, -hh - 3, hw, -hh - 3, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate([f"높이 {b[5]:.0f}", *more[k]]):
            g.text(cx, cy + hh * s + 38 + 15 * i, tx, "s", "middle", px=True)
    K.notes(g, 900, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 4 mm 3개.",
                     "사 올 것: 면실 30 cm 1줄, 작은 고무줄 1개, 100원 동전 18개."])
    return g.save(f"{NO}-parts.svg", f"{NO} {NAME} 부품 그림")


STEP_CAPS = [s for s in GUIDE["steps"]]


def draw_steps():
    pt = K.hole(H_T)
    s = state(0.0)
    mv = lambda g, c=A: shift(g, c)                                         # noqa: E731
    base = [base_solid_plan()]
    great = [mv(great_plan())]
    lr_loose = [mv(lr_plan())]
    band = [mv(band_plan(0.0)), mv(r_placed(s["r"]))]
    barrel = [mv(ratchet_S().difference(circ(BORE)))]
    crank = [mv(crank_plan()), mv(circ(CAP_R))]
    tk = [mv(rot(t_plan(), s["t"]), pt), mv(circ(CAPT_R), pt)]
    cup = [box(A[0] + CUP_X - CUP_W / 2, s["cup"] - CUP_LUG - CUP_H, A[0] + CUP_X + CUP_W / 2, s["cup"] - CUP_LUG), box(A[0] + CUP_X - 3, s["cup"] - CUP_LUG, A[0] + CUP_X + 3, s["cup"])]
    cord = [LineString([(A[0] + CUP_X, A[1]), (A[0] + CUP_X, s["cup"] - 3)]).buffer(0.6)]
    T = GUIDE["steps"]
    pegs = [H_A, H_T, *HOLDS]
    steps = [
        dict(cap=T[0], new=base, sk=pegs),
        dict(cap=T[1], new=great, old=base, sk_old=pegs),
        dict(cap=T[2], new=lr_loose, old=base + great, sk_old=pegs),
        dict(cap=T[3], new=band, old=base + great + lr_loose, sk_old=pegs),
        dict(cap=T[4], new=[*barrel, *crank, *cord], old=base + great + lr_loose + band, sk_old=pegs),
        dict(cap=T[5], new=tk, old=base + great + lr_loose + band + barrel + crank, sk_old=pegs),
        dict(cap=T[6], new=[*cup, *cord], old=base + great + lr_loose + band + barrel + crank + tk, sk_old=pegs, arrows=[(A[0] - 24, A[1] + 26, A[0] - 8, A[1] + 42)]),
    ]
    return K.step_sheet(f"{NO}-steps.svg", f"{NO} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=4, pw=330,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def thin_rows():
    """2 mm 살 검사(일부러 얇은 걸쇠 꼬리는 빼고 따로 적음)"""
    plans = {"큰 바퀴": great_plan(), "큰 래칫": lr_plan(), "걸쇠 T": t_plan(), "걸쇠 R 몸": r_arm().difference(circ(K.TURN_D / 2, PR)),
             "작은 래칫": ratchet_S().difference(circ(BORE))}
    return {nm: K.min_wall(g) for nm, g in plans.items()}


def assembly_rows():
    st = statics()
    s = state(0.0)
    mv = movers(s)
    cur = [st["뒤판"], st["바닥판"], st["받침판"], st["축 꼬치"], st["T 꼬치"], *[st[f"{h} 꼬치"] for h in HOLDS]]
    z = (0.0, 0.0, 1.0)
    lr_pre = [mv[k] for k in ("큰 래칫", "S 핀", "R 핀", "멈춤 핀")]
    lr_all = lr_pre[0]
    for m in lr_pre[1:]:
        lr_all += m
    hooks = [mv["고무줄 S"], mv["S 고리"], mv["걸쇠 R"], mv["R 고리"], mv["S' 고리"]]
    todo = [("큰 바퀴와 S' 핀", mv["큰 바퀴"] + mv["S' 핀"], z, 45.0), ("큰 래칫과 꼬치", lr_all, z, 45.0), ("S' 고리", hooks[4], z, 25.0), ("S 고리", hooks[1], z, 25.0),
            ("걸쇠 R", hooks[2], z, 25.0), ("R 고리", hooks[3], z, 25.0), ("감는 통", mv["감는 통"], z, 40.0),
            ("손잡이 판", mv["손잡이 판"], z, 15.0), ("큰 마개", st["큰 마개"], z, 12.0), ("손잡이 꼬치", mv["손잡이 꼬치"], z, 15.0),
            ("걸쇠 T", mv["걸쇠 T"], z, 16.0), ("작은 마개", st["작은 마개"], z, 12.0), ("추 통", mv["추 통"], z, 30.0)]
    return X.assembly(cur, todo)


def kept():
    """앞으로 빠지지 않음: 부품마다 앞으로 옮겨 처음 걸리는 거리"""
    st = statics()
    s = state(0.0)
    mv = movers(s)
    out = {}
    pairs = {"큰 바퀴": [mv["큰 래칫"]], "큰 래칫": [mv["감는 통"]], "감는 통": [mv["손잡이 판"], st["큰 마개"]], "손잡이 판": [st["큰 마개"]],
             "걸쇠 T": [st["작은 마개"]], "걸쇠 R": [mv["R 고리"]], "고무줄 S": [mv["S 고리"], mv["S' 고리"]]}
    for nm, ob in pairs.items():
        t, v = X.first_stop(mv[nm], ob)
        out[nm] = (t, v)
    return out


def visibility():
    eye = X.model_eye((0.12, 1.68, 5.7), (0.12, 1.66, 0.0), (A[0] + 6.0, A[1] - 14.5, 15.0), 50.0)

    def front_pts(g, z, c=A, step=2.4):
        x0, y0, x1, y1 = g.bounds
        xx, yy = np.meshgrid(np.arange(x0 + 0.7, x1, step), np.arange(y0 + 0.7, y1, step))
        on = shapely.contains_xy(g.buffer(-0.2), xx, yy)
        return np.stack([xx[on] + c[0], yy[on] + c[1], np.full(on.sum(), z + 0.06)], 1)
    pt = K.hole(H_T)
    items = {
        "큰 바퀴의 이": lambda s: front_pts(rot(great_plan().difference(circ(LRT + 0.6)), s["phi"]), ZG[1]),
        "큰 래칫의 이": lambda s: front_pts(rot(lr_plan().difference(circ(LRR - 2)), s["phi_l"]), ZL[1]),
        "걸쇠 T 코": lambda s: front_pts(rot(t_plan(), s["t"]).intersection(box(-62, -12, -42, 14)), ZL[1], pt),
        "S' 핀 고리(홈을 따라 움직임)": lambda s: front_pts(circ(K.RING_OD / 2, pol(SPR_R, TH_C + s["phi"])).difference(circ(K.RING_D / 2, pol(SPR_R, TH_C + s["phi"]))), ZF[0] + 4.0, step=1.0),
        "S 핀 고리(고무줄 끝)": lambda s: front_pts(circ(K.RING_OD / 2, pol(SPR_R, S_ANG + s["phi_l"])).difference(circ(K.RING_D / 2, pol(SPR_R, S_ANG + s["phi_l"]))), ZF[0] + 4.0, step=1.0),
        "걸쇠 R": lambda s: front_pts(rot(r_placed(s["r"]).difference(circ(K.RING_OD / 2, PR)), s["phi_l"]), ZF[1]),    # 축 자리는 제 고리가 덮음
    }

    def solids(s):
        return [*movers(s).values(), *[m for k, m in statics().items() if k not in ("뒤판", "바닥판")]]
    ps = [state(0.0), state(18.0), state(30.0, -6.0, -36.0), state(48.0, -18.0, -72.0), state(48.0, -TRAVEL, -72.0), state(54.0, 0.0, -72.0)]
    return X.seen(items, solids, ps, eye)


JOBS = ("overlaps()", "visibility()")
NIP_N = 2


def run_jobs():
    jobs = [*JOBS, *X.pinch_jobs("nip()", NIP_N)]
    return X.run_jobs(__file__, jobs)


def check():
    rows = X.Rows()
    got, cpu = run_jobs()
    w, who, n = got["overlaps()"]
    rows.add(f"부품끼리 겹침 0(가고, 감고, 따라잡는 {n}가지 자세의 입체)", w <= X.TOL_V, f"가장 큰 겹침 {w:.3f} 세제곱 mm({who})")
    th = thin_rows()
    rows.add(f"살 두께 {K.MIN_WALL:g} mm 이상(일부러 얇은 걸쇠 꼬리 {TAIL_T:g} 는 따로)", min(th.values()) >= K.MIN_WALL,
             ", ".join(f"{k} {v:.1f}" for k, v in th.items()) + f". 꼬리는 벽 두 줄로 찍는 판 {TAIL_T:g}")

    holes = [H_A, H_T, *HOLDS]
    on = all(K.name_of(*K.hole(h)) == h for h in holes)
    rows.add("축 자리가 뒤판 구멍 위, 모델의 배치(한 축의 네 바퀴, 오른쪽 위의 걸쇠 T 축, 통의 왼쪽에서 곧게 내려가는 줄)", on and PT == (60.0, 40.0),
             f"가운데 축 {H_A}, 걸쇠 T 축 {H_T}(가운데에서 가로 {PT[0]:.0f} 세로 {PT[1]:.0f}), 줄은 x {A[0] + CUP_X:.1f}. 모델 (61.5, 54.6)과 다름")
    rows.add("꼬치 외팔 60 mm 이내, 길이는 5 mm 단위", POSTZ + 4.2 <= 60 and all(s["len"] % 5 == 0 and s["len"] >= 15 for s in SKEWERS),
             f"가운데 축 꼬치는 뒤판 앞 {ZCAP[1]:.1f} mm 이지만 {POSTZ - Z_BASE:.1f} mm 를 지름 {2 * POST_R:g} 기둥이 감쌈(힘은 기둥이 받음). 길이 {CUT_TXT}")

    rows.add("원본과 같은 이 수와 크기: 큰 바퀴 48, 래칫 둘 20, 큰 래칫 이끝 42.25 뿌리 38.25, 작은 래칫 24.5 이끝", N_G == 48 and N_L == 20 and N_S == 20 and abs(R_GT - 51) < 0.1 and abs(LRT - 0.845 * 50) < 0.01 and abs(SRT - 0.49 * 50) < 0.1,
             f"큰 바퀴 이끝 {R_GT:.1f}(모델 51.0), 줄 홈 반지름 {CORD_R:g}(모델 14, 추의 힘을 키우려고 크게), 작은 래칫 뿌리 {SRR:g}(모델 22)")
    # 움직임
    pin_in = []
    for e in (0.0, -TRAVEL / 2, -TRAVEL):
        hole = rot(slot_plan(), 0).contains(Point(*pol(SPR_R, TH_C - e)).buffer(K.SKEWER_D / 2 - 0.02))
        over = X.hit(place(lr_solid(), 0.0), place(skw(*pol(SPR_R, TH_C - e), ZG[1] - BLIND, ZG[1] + 9), 0.0))
        pin_in.append(hole and over < 0.01)
    add = (SLOT_W - K.SKEWER_D) / 2 / SPR_R / DEG
    out = [X.hit(place(lr_solid(), 0.0), place(skw(*pol(SPR_R, TH_C - e), ZG[1] - BLIND, ZG[1] + 9), 0.0)) for e in (1.6, -TRAVEL - 1.6)]
    rows.add(f"고무줄이 늘고 주는 폭 {TRAVEL:g}도: S' 핀이 긴 홈의 두 끝 사이를 다니고 두 끝에서 막힘", all(pin_in) and min(out) > 0.5,
             f"홈 안 세 자리에서 안 겹침, 끝에서 1.6도 더 가면 {out[0]:.1f}, {out[1]:.1f} 세제곱 mm 겹침(홈의 놀음 {2 * add:.1f}도). 모델은 18도")
    tsw = [t_sig(round(float(p), 2)) for p in np.arange(0.0, 18.0, 0.5)]
    drop = max(tsw[i] - tsw[i - 1] for i in range(len(tsw)))
    rows.add("큰 바퀴와 함께 큰 래칫이 반시계로 돌면 걸쇠 T 가 이를 하나씩 타고 넘어 떨어짐(한 바퀴에 20번)", max(tsw) - min(tsw) >= 2.0 and abs(drop) >= 2.0,
             f"걸쇠 T 각 {min(tsw):.1f} 에서 {max(tsw):.1f}도, 한 번에 {drop:.1f}도 떨어짐")
    bl, bad = backlash()
    rows.add("감는 동안 걸쇠 T 가 큰 래칫을 붙잡고, 뒤로 밀려도 고무줄이 주는 폭이 남음", bad == 0 and bl <= 18.0 and TRAVEL - bl >= 6.0,
             f"뒤로 가는 각은 가장 커야 {bl:.1f}도(이 하나 18도 안), 큰 바퀴가 그 뒤에도 가는 각 {TRAVEL - bl:.1f}도 이상(고르게 따지면 {TRAVEL - 9:.0f}도)")
    rsw = [r_sig(round(float(p), 2)) for p in np.arange(0.0, 18.0, 0.5)]
    R0 = rot(r_arm().difference(circ(K.TURN_D / 2, PR)), r_sig(0.0), PR)
    blocked = rot(ratchet_S(), 3.0).intersection(R0).area > 0.01
    rows.add("통을 시계 방향으로 감으면 걸쇠 R 이 작은 래칫 이를 넘고, 반시계(추의 쪽)는 걸림", max(rsw) - min(rsw) >= 2.0 and blocked,
             f"걸쇠 R 각 {min(rsw):.1f} 에서 {max(rsw):.1f}도. 이 자리에서 통을 반시계로 3도 안에 돌리면 이가 코에 걸림. 면은 18도마다")
    mt, mr = click_moment("T"), click_moment("R")
    rows.add("걸린 걸쇠가 이에 밀려도 저절로 빠지지 않음(면이 미는 힘이 코를 더 물리는 쪽)", mt > 0 and mr > 0,
             f"마찰 없이 이가 미는 힘 1 뉴턴의 축 둘레 모멘트 걸쇠 T {mt:.1f}, 걸쇠 R {mr:.1f} 뉴턴 mm(더 물리는 쪽이 더하기). 마찰은 코가 빠지려 할 때 막는 쪽")
    cg = t_plan().centroid
    rows.add("걸쇠 T 는 제 무게로 래칫에 얹힘(무게 중심이 축의 왼쪽)", cg.x < -10.0, f"무게 중심이 축에서 왼쪽 {-cg.x:.0f} mm")

    wq, tc, te, drag = torques()
    f5, f8 = g_friction(0.5), g_friction(0.77)
    lo_e, hi_e = band_state(-TRAVEL, BAND_EA_LO), band_state(0.0, BAND_EA_HI)
    rows.add("추가 고무줄을 끝까지 늘이고 남으며, 다 줄어든 고무줄도 큰 바퀴 마찰보다 셈(고무줄 굵기 어림 범위 모두)", wq >= 1.25 * hi_e[2] and lo_e[2] >= 1.2 * f5,
             f"추 {cup_mass():.0f} g(동전 {COINS}개)이 {wq:.1f} 뉴턴 mm, 고무줄은 늘었을 때 {tc:.1f}(가장 굵게 {hi_e[2]:.1f}), 줄었을 때 {te:.1f}(가장 가늘게 {lo_e[2]:.1f}). 큰 바퀴 마찰 {f5:.1f}(마찰 0.5), {f8:.1f}(0.77). 고무줄 늘어난 몫 {100 * band_state(0)[3]:.0f}퍼센트에서 {100 * band_state(-TRAVEL)[3]:.0f}퍼센트")
    clear = min(Point(0, 0).distance(band_line(e)) - BAND_D / 2 for e in (0.0, -TRAVEL / 2, -TRAVEL))
    rows.add("고무줄이 큰 래칫 앞의 턱 밖으로 지남(0.3 mm 이상)", clear - HUB_R >= 0.3, f"축에서 고무줄 안쪽까지 {clear:.1f}, 턱 반지름 {HUB_R:g}")
    lo = CORD_R * 72 * DEG
    room = CUP_TOP_MAX - CUP_TOP_MIN
    rows.add("추가 감은 만큼 오르내릴 자리", room >= 2 * lo, f"72도 감으면 {lo:.1f} mm, 추 통이 다니는 자리 {room:.0f} mm(통 {room / CORD_R / DEG:.0f}도)")
    inner = 2 * WELL_R - 24.0
    rows.add("100원 동전이 칸에 들어감", inner >= 0.8 and COINS / 2 * COIN_T <= WELL_D, f"칸 지름 {2 * WELL_R:g}(동전 24), 한 칸에 {COINS // 2}개 높이 {COINS / 2 * COIN_T:.1f} mm, 깊이 {WELL_D:g}")

    nipper = nip()
    rows.pinch(nipper.merge([got[j] for j in X.pinch_jobs("nip()", NIP_N)]), "손가락 끼임(뒤판, 바닥판, 걸쇠와 통 축 마개, 줄에 매달린 추, 받침 꼬치, 평면에서 큰 바퀴와 큰 래칫 윤곽 안에 있고 다른 것과 30 mm 넘게 떨어진 S 고리 둘은 빼고)")
    lk, need = locks()
    rows.add(f"손잡이를 비스듬히 밀어도 안 걸림(마찰 {X.LOCK_NEED:.2f} 까지)", min(lk.values()) >= X.LOCK_NEED, f"걸리기 시작하는 마찰의 가장 작은 값 {min(lk.values()):.2f}")
    rows.add(f"손 힘 {X.HAND_LIM:g} 뉴턴 아래(추를 올리며 걸쇠 R 을 넘김, 마찰 0.5)", max(need.values()) <= X.HAND_LIM, f"가장 큰 손 힘 {max(need.values()):.2f} 뉴턴")
    rows.stress(stresses(), note=f"손잡이를 {X.HOLD:g} 뉴턴으로 거꾸로 밀고 큰 바퀴를 붙잡는 경우를 봄. 고무줄은 사는 것이라 빼고 셈")

    kp = kept()
    rows.add("조립한 뒤 앞으로 안 빠짐", all(t < 2.0 and v > 0.01 for t, v in kp.values()), ", ".join(f"{k} {t:.2f} mm 에서 걸림" for k, (t, v) in kp.items()))
    asm = assembly_rows()
    rows.add("조립 순서대로 앞에서 끼워짐(고무줄은 핀을 다 꽂은 뒤 검)", max(v for _, v in asm) <= X.TOL_V, ", ".join(f"{k} {v:.2f}" for k, v in asm) + " 세제곱 mm")
    pull = X.anchor_pull(base_solid_plan(), [K.hole(h) for h in holes],
                         {"가운데 기둥 끝": [(A[0], A[1], POSTZ)], "손잡이 끝": [(*pol(HAND_R, HAND_A, A), BOSS_Z - HAN_IN + SK_HAN)], "걸쇠 T 기둥": [(*K.hole(H_T), ZL[1])]})
    rows.pegs(pull, len(holes))

    g_pairs = {"큰 바퀴와 걸쇠 T(앞뒤)": ZL[0] - ZG[1], "큰 래칫과 고무줄(앞뒤)": 18.3 - ZL[1], "고무줄과 작은 래칫(앞뒤)": ZF[0] - 18.3 - BAND_D, "손잡이 판과 큰 마개(앞뒤)": ZCAP[0] - ZC[1], "추 통과 큰 래칫(앞뒤)": CUP_Z[0] - ZL[1]}
    rows.add("스쳐 지나는 짝의 틈 0.3 mm 이상", min(g_pairs.values()) >= 0.3, ", ".join(f"{k} {v:.1f}" for k, v in g_pairs.items()))
    sv = got["visibility()"]
    X.seen_row(rows, sv)

    txt = [GUIDE["principle"], *GUIDE["steps"], *GUIDE["ask"], *GUIDE["simplify"], GUIDE["note"], *[t for t, *_ in step_texts()]]
    bad = [c for t in txt for c in ("→", "×", "÷", "°", "%", "≥", "≤", "Ø", "±") if c in t]
    names = set(re.findall(r"\b([A-U](?:1[0-5]|[1-9]))\b(?! 핀)", " ".join(GUIDE["steps"])))
    lens = set(int(v) for v in re.findall(r"(\d+) mm 꼬치", " ".join(GUIDE["steps"])))
    rows.add("학생 글: 기호 없음, 구멍 이름과 꼬치 길이가 표와 같음", not bad and names <= {H_A, H_T, *HOLDS} and lens <= {s["len"] for s in SKEWERS},
             f"구멍 {sorted(names)}, 꼬치 길이 {sorted(lens)}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def step_texts():
    return [
        ("뒤판을 세우고 받침판을 뒤판에 대요.",),
        (f"{H_A} 구멍에 60 mm, {H_T} 구멍에 30 mm, {HOLD_TXT} 구멍에 15 mm 꼬치를 하나씩 꽂아 받침판을 붙들어요.",),
        ("큰 바퀴에 20 mm 꼬치(S' 핀)를 앞에서 꽂고 가운데 기둥에 끼워요.",),
        ("큰 래칫에 15 mm 꼬치 1개와 20 mm 꼬치 2개를 앞에서 꽂고, 긴 홈에 S' 핀이 지나가게 기둥에 끼워요.",),
        ("고무줄을 S' 핀과 S 핀에 걸고 4 mm 고리를 눌러요.",),
        ("걸쇠 R 을 핀에 얹고 4 mm 고리로 눌러요. 얇은 꼬리는 멈춤 핀 바깥에 기대요.",),
        ("감는 통에 실을 묶어 끼운 뒤 손잡이 판과 큰 마개, 30 mm 손잡이 꼬치를 차례로 끼워요.",),
        ("걸쇠 T 를 기둥에 끼우고 작은 마개를 눌러요. 코는 큰 래칫 이에 얹어요.",),
        ("동전을 9개씩 넣은 추 통에 실 끝을 묶어요. 손가락을 큰 바퀴에 살짝 대고 감아 봐요.",),
    ]


def steps3d():
    T = [t for t, in step_texts()]
    s = state(0.0)
    mv, st = movers(s), statics()
    pr_ = lambda f_, m: dict(kind="print", file=f"{NO}-{f_}.stl", solid=m)      # noqa: E731
    s_ = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)            # noqa: E731
    ring = lambda m: dict(kind="ring", t=4, solid=m)                            # noqa: E731
    return dict(turn=0, view=dict(az=24, el=18), steps=[
        dict(text=T[0], add=[pr_("base", st["받침판"])]),
        dict(text=T[1], add=[s_(60, H_A, st["축 꼬치"]), s_(30, H_T, st["T 꼬치"]), *[s_(15, h, st[f"{h} 꼬치"]) for h in HOLDS]]),
        dict(text=T[2], add=[pr_("great", mv["큰 바퀴"]), s_(20, "큰 바퀴의 구멍", mv["S' 핀"])]),
        dict(text=T[3], add=[pr_("ratchet", mv["큰 래칫"]), s_(15, "큰 래칫", mv["S 핀"]), s_(20, "큰 래칫", mv["R 핀"]), s_(20, "큰 래칫", mv["멈춤 핀"])]),
        dict(text=T[4], add=[dict(kind="buy", label="작은 고무줄", solid=mv["고무줄 S"]), ring(mv["S 고리"]), ring(mv["S' 고리"])]),
        dict(text=T[5], add=[pr_("click-r", mv["걸쇠 R"]), ring(mv["R 고리"])]),
        dict(text=T[6], add=[pr_("barrel", mv["감는 통"]), pr_("crank", mv["손잡이 판"]), pr_("cap", st["큰 마개"]), s_(30, "손잡이 판", mv["손잡이 꼬치"])],
             extra=[dict(kind="buy", label="면실", n=1)]),
        dict(text=T[7], add=[pr_("click-t", mv["걸쇠 T"]), pr_("cap-t", st["작은 마개"])]),
        dict(text=T[8], add=[pr_("cup", mv["추 통"])], extra=[dict(kind="buy", label="100원 동전", n=COINS)]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
