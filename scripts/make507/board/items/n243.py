# 243 수평 축에서 수직 축 둘로 — 출력만으로 만들기
# 가운데 돌림 바퀴(수평 축 풀리)를 돌리면 둥근 고무줄 하나가 두 안내 풀리를 넘어 좌우의 세로 축 풀리를 함께 돌려요.
# 풀리마다 들어오는 줄이 그 풀리의 가운데 평면 안에 있게 놓아, 줄이 앞을 보는 평면에서 눕는 평면으로 90도 꺾여도 벗어나지 않아요.
# 원본(src/mm507/models/m243.ts, docs/mm507-sheets/243.md)과 다르게 한 것은 GUIDE.simplify.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 손잡이 각 a(도, 반시계 +)는 가운데 축. 세로 축 풀리의 각은 위에서 보아 반시계 +.
import math
import os
import re
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402

NO = 243
NAME = "수직 축 둘 돌리기"
MODEL = "m243"
DEG = math.pi / 180

# ═════════════════ 치수 ═════════════════
RC, RG, RD = 23.8, 16.5, 17.5                           # 줄 가운데 반지름: 가운데 풀리, 안내 풀리, 세로 축 풀리
XG, YG, XD, YC = 47.0, 101.0, 90.0, 55.0
Y0 = YG + RG                                            # 줄이 지나는 높이(세로 축 풀리의 가운데 평면)
C = (0.0, YC)
GL, GR = (-XG, YG), (XG, YG)
HW = 7.0                                                # 풀리 폭의 반
ROPE_D, ROPE_R = 2.5, (2.0, 3.0)
Z_PL = 4.0                                              # 받침틀 판 앞면
ZD = 26.8                                               # 세로 축의 앞뒤 자리
ZF = ZD + RD                                            # 앞 가닥과 가운데·안내 풀리의 가운데 평면
ZB_ROPE = ZD - RD                                       # 뒤 가닥
# 세로 축 풀리와 안내 풀리(45도 V홈, 한 번에 뽑음)
AL45 = math.pi / 4
FLAT45 = 0.3
VD_D, VD_G = 4.7, 4.0
RIDGE = 0.8                                             # 돋운 금의 높이


def h45(d):
    return d / 2 / math.cos(AL45) - FLAT45


ROD = RD - h45(ROPE_D) + VD_D                           # 세로 축 풀리 바깥 반지름
ROG = RG - h45(ROPE_D) + VD_G
BORE_S = K.TURN_D                                       # 꼬치 둘레를 도는 구멍
# 가운데 풀리(25도 V홈, 두 반쪽)
VD_C = 9.0
ALPHA = math.atan(0.43)
TAN = math.tan(ALPHA)
FLAT = 0.2
MOUTH = FLAT + VD_C * TAN


def rope_h(d):
    return (d / 2 / math.cos(ALPHA) - FLAT) / TAN


ROC = RC - rope_h(ROPE_D) + VD_C
Z0C, Z1C = ZF - HW, ZF + HW
Z_G = Z1C + 7.0                                         # 돌림 바퀴 앞 끝
POSTC, POSTC_F = 7.5, 12.0                              # 가운데 기둥: 가는 곳, 밑동
Z_SH = Z0C - 0.5                                        # 밑동의 앞면(풀리 뒤를 받침)
BORE_C = 2 * POSTC + 0.8
CAP_R, CAP_L, CAP_HOLE, CB_R = 10.0, 10.0, 8.0, 10.6
CAP0 = Z_G - CAP_L - 0.3
Z_POSTC = CAP0 - 0.2
LUG_R0, LUG_R1, LUG_HALF, LUG_H = BORE_C / 2, BORE_C / 2 + 2.1, 35.0, 3.0
LUG_GAP, LUG_AG = 0.2, 1.5
NOTCH_W, NOTCH_D = 3.0, 3.6
# 안내 풀리의 받침(뒤)과 앞 가로대
BOSS_R = 11.0
Z_BOSS = ZF - HW - 0.4
BAR_Z0, BAR_Z1 = 52.5, 62.0
BAR_X, BAR_H = 54.0, 10.0                               # 가로대 반 길이, 반 높이
MIDP = (0.0, YG)
MID_R, KEY, KEY_L = 12.0, 12.0, 4.0                     # 가운데 기둥 반지름, 네모 촉
Z_FLOOR = 2.0                                           # 꼬치 구멍 바닥
Z_FLOOR_C = 4.0                                         # 가운데 축 꼬치 구멍 바닥(마개에 6 mm 물리게)
PAD_R, PAD_Z = 17.0, 6.0                                # 가운데 기둥과 가로대 기둥 밑의 두꺼운 원판(판이 휘지 않게)
# 세로 축 선반
SH_W, SH_Z = 12.0, ZD + 7.0                             # 선반 반 폭, 앞 끝
Y_D0, Y_D1 = Y0 - HW, Y0 + HW                           # 세로 축 풀리의 아래와 위
THR_H, THR_R = 0.5, 5.0                                 # 풀리 밑의 얇은 턱(선반에 닿는 곳)
SHL = (YG, Y_D0 - THR_H)                                # 아래 선반
SHU = (Y_D1 + 0.4, Y_D1 + 10.0)                         # 위 선반
SK_D, SK_C, SK_G, SK_PEG = 30, 50, 60, 10
Y_SKD0 = SHU[1] - SK_D                                  # 세로 꼬치 아래 끝(아래 선반의 막힌 구멍)
# 틀 꼬치
H_PEG = ["A4", "D4", "I4", "M4", "R4", "U4", "A8", "U8", "D12", "I12", "M12", "R12"]
# 고무줄
NAT = (448.0, 468.0)                                    # 묶은 고리의 늘이지 않은 둘레
E_R = (1.0, 3.0)
RELAX = 0.7
MU_ROPE = (0.2, 0.3)
MU_HI = 1.0
RHO, G9 = 1.24e-3, 9.81e-3

# ═════════════════ 줄의 길 ═════════════════
_d = math.dist(C, GR)
THETA = math.atan2(YG - YC, XG) + math.asin((RC + RG) / _d)        # 안내 풀리에 감긴 각
WRAP_G, WRAP_C, WRAP_D = THETA, 2 * THETA, math.pi
T_C = (RC * math.sin(THETA), YC - RC * math.cos(THETA))            # 오른쪽 가닥이 가운데 풀리를 떠나는 곳
T_G = (XG - RG * math.sin(THETA), YG + RG * math.cos(THETA))       # 안내 풀리에 닿는 곳
L_CG = math.dist(T_C, T_G)
L_ROPE = RC * WRAP_C + 2 * L_CG + 2 * RG * WRAP_G + 2 * (XD - XG) + 2 * RD * math.pi + 2 * XD
RATIO_D, RATIO_G = RC / RD, RC / RG                     # 가운데 풀리 한 바퀴에 도는 수


def rope_points(step=1.5):
    """줄 가운데가 지나는 닫힌 선(3차원)과 구간 이름"""
    out = []

    def seg(name, p, q):
        n = max(2, int(math.dist(p, q) / step))
        for i in range(n):
            out.append((name, tuple(a + (b - a) * i / n for a, b in zip(p, q))))

    def arc(name, f, a0, a1, r):
        n = max(3, int(abs(a1 - a0) * r / step))
        for i in range(n):
            out.append((name, f(a0 + (a1 - a0) * i / n)))

    arc("가운데", lambda t: (RC * math.cos(t), YC + RC * math.sin(t), ZF), -math.pi / 2 - THETA, -math.pi / 2 + THETA, RC)
    seg("가운데에서 오른 안내", (T_C[0], T_C[1], ZF), (T_G[0], T_G[1], ZF))
    arc("오른 안내", lambda t: (XG + RG * math.cos(t), YG + RG * math.sin(t), ZF), math.pi / 2 + THETA, math.pi / 2, RG)
    seg("오른 안내에서 오른 세로", (XG, Y0, ZF), (XD, Y0, ZF))
    arc("오른 세로", lambda t: (XD + RD * math.sin(t), Y0, ZD + RD * math.cos(t)), 0.0, math.pi, RD)
    seg("뒤 가닥", (XD, Y0, ZB_ROPE), (-XD, Y0, ZB_ROPE))
    arc("왼 세로", lambda t: (-XD - RD * math.sin(t), Y0, ZD - RD * math.cos(t)), 0.0, math.pi, RD)
    seg("왼 세로에서 왼 안내", (-XD, Y0, ZF), (-XG, Y0, ZF))
    arc("왼 안내", lambda t: (-XG + RG * math.cos(t), YG + RG * math.sin(t), ZF), math.pi / 2, math.pi / 2 - THETA, RG)
    seg("왼 안내에서 가운데", (-T_G[0], T_G[1], ZF), (-T_C[0], T_C[1], ZF))
    return out


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=96):
    return K.prism(circ(r, c, n), z0, z1)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def vprism(g, y0, y1):
    """평면 (x, z) 윤곽 g 를 y0 에서 y1 까지 세운 것"""
    return K.prism(g, -y1, -y0).rotate((90, 0, 0))


def vsk(x, y0, y1):
    return vprism(circ(K.SKEWER_D / 2, (x, ZD), 32), y0, y1)


def revolve(prof):
    pts = [(0.0, prof[0][1]), *prof, (0.0, prof[-1][1])]
    cs = mf.CrossSection([[(float(r), float(z)) for r, z in pts]], mf.FillRule.NonZero)
    return mf.Manifold.revolve(cs, 192)


def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def tidy(m):
    q = m
    for tol in (0.003, 0.005, 0.01, 0.02):
        q = m.as_original().simplify(tol)
        if X.watertight(flat_make(q)):
            break
    return q


def sector(r0, r1, mid, half):
    a = np.radians(np.linspace(mid - half, mid + half, 24))
    return Polygon([(r1 * math.cos(t), r1 * math.sin(t)) for t in a] + [(r0 * math.cos(t), r0 * math.sin(t)) for t in a[::-1]])


def lugs():
    return unary_union([sector(LUG_R0, LUG_R1, m, LUG_HALF) for m in (0.0, 180.0)])


def notches():
    return unary_union([sector(LUG_R0 - 1.0, LUG_R1 + LUG_GAP, m, LUG_HALF + LUG_AG) for m in (0.0, 180.0)])


def teardrop(c, r):
    """(x, z) 평면의 물방울 꼴 구멍: 뽑는 위쪽(+z)이 45도 지붕"""
    x, z = c
    s = r / math.sqrt(2)
    return unary_union([circ(r, c, 64), Polygon([(x - s, z + s), (x + s, z + s), (x, z + r * math.sqrt(2))])])


# ═════════════════ 입체 ═════════════════
PEG_XY = [K.hole(h) for h in H_PEG]


@lru_cache(None)
def frame_outline():
    return box(-102.0, 45.0, 102.0, 130.0).buffer(5.0, 16)


@lru_cache(None)
def frame_asm():
    m = K.prism(frame_outline(), 0.0, Z_PL)
    m += cyl(PAD_R, 0.0, PAD_Z, C) + cyl(PAD_R, 0.0, PAD_Z, MIDP)
    m += cyl(POSTC_F, Z_PL - 0.01, Z_SH, C) + cyl(POSTC, Z_SH - 0.01, Z_POSTC, C)
    for g in (GL, GR):
        m += cyl(BOSS_R, Z_PL - 0.01, Z_BOSS, g)
    m += cyl(MID_R, Z_PL - 0.01, BAR_Z0, MIDP) + K.prism(box(-KEY / 2, YG - KEY / 2, KEY / 2, YG + KEY / 2), BAR_Z0 - 0.01, BAR_Z0 + KEY_L)
    for s in (-1, 1):
        for y0, y1 in (SHL, SHU):
            m += K.prism(box(s * XD - SH_W, y0, s * XD + SH_W, y1), Z_PL - 0.01, SH_Z)
        # 견줄 금: 위 선반 앞면의 돋운 세로 금
        m += K.prism(box(s * XD - 0.8, SHU[0] + 1.0, s * XD + 0.8, SHU[1] - 1.0), SH_Z - 0.01, SH_Z + RIDGE)
        m -= vprism(teardrop((s * XD, ZD), K.FIT_D / 2), Y_SKD0, SHU[1] + 1.0)
    for c, z0 in ((C, Z_FLOOR_C), (GL, Z_FLOOR), (GR, Z_FLOOR), (MIDP, Z_FLOOR)):
        m -= cyl(K.FIT_D / 2, z0, BAR_Z1 + 2, c, 64)
    for c in PEG_XY:
        m -= cyl(K.FIT_D / 2, -1.0, Z_PL + 1.0, c, 64)
    return m


def bar_outline():
    return box(-BAR_X + 6, YG - BAR_H + 6, BAR_X - 6, YG + BAR_H - 6).buffer(6.0, 16)


@lru_cache(None)
def bar_solid():
    m = K.prism(bar_outline(), BAR_Z0, BAR_Z1)
    m -= K.prism(box(-KEY / 2 - 0.1, YG - KEY / 2 - 0.1, KEY / 2 + 0.1, YG + KEY / 2 + 0.1), BAR_Z0 - 1.0, BAR_Z0 + KEY_L + 0.3)
    for c in (GL, GR, MIDP):
        m -= cyl(K.FIT_D / 2, BAR_Z0 - 1, BAR_Z1 + 1, c, 64)
    return m


def prof45(R, vd):
    """45도 V홈 풀리의 옆모습(가운데 면이 z = 0)"""
    mo = FLAT45 + vd
    rb = R - vd
    return [(R, -HW), (R, -mo), (rb, -FLAT45), (rb, FLAT45), (R, mo), (R, HW)]


def guide_mark():
    return box(4.5, -1.1, ROG - 0.5, 1.1)


@lru_cache(None)
def guide_local():
    m = revolve(prof45(ROG, VD_G)) - cyl(BORE_S / 2, -HW - 1, HW + 1, n=64)
    return tidy(m + K.prism(affinity.rotate(guide_mark(), 90, origin=(0, 0)), HW - 0.01, HW + 0.5))


def drum_holes():
    return unary_union([circ(3.75, (9.8 * math.cos(t), 9.8 * math.sin(t)), 48) for t in np.arange(6) * math.pi / 3])


@lru_cache(None)
def drum_local():
    """축이 z(조립하면 위쪽). 밑에 얇은 턱, 위 테에 돋운 금(앞 = -y)"""
    m = revolve(prof45(ROD, VD_D)) - cyl(BORE_S / 2, -HW - 1, HW + 1, n=64) - K.prism(drum_holes(), -HW - 1, HW + 1)
    boss = circ(THR_R, n=96).difference(circ(BORE_S / 2, n=64))
    m += K.prism(boss, -HW - THR_H, -HW + 0.01)
    m += K.prism(box(-1.1, -ROD - RIDGE, 1.1, -ROD + 0.6), FLAT45 + VD_D, HW)
    return tidy(m)


def drum_at(sx, a):
    return drum_local().rotate((0, 0, a)).rotate((-90, 0, 0)).translate((sx * XD, Y0, ZD))


def guide_at(c, a):
    return guide_local().rotate((0, 0, a)).translate((c[0], c[1], ZF))


def bore_back():
    return cyl(BORE_C / 2, Z0C - 1.0, ZF + 1.0)


def flutes():
    return unary_union([circ(1.8, ((ROC + 0.7) * math.cos((i + 0.5) * math.pi / 10), (ROC + 0.7) * math.sin((i + 0.5) * math.pi / 10)), 48) for i in range(20)])


def mark_box(R, ang=90.0):
    return affinity.rotate(box(R - NOTCH_D, -NOTCH_W / 2, R + 2.0, NOTCH_W / 2), ang, origin=(0, 0))


def wheel_outline():
    return circ(ROC, n=256).difference(flutes()).difference(mark_box(ROC))


@lru_cache(None)
def wheel_back():
    rb = ROC - VD_C
    m = revolve([(ROC, Z0C), (ROC, ZF - MOUTH), (rb, ZF - FLAT), (rb, ZF)]) - bore_back()
    return tidy(m + K.prism(lugs(), ZF - 0.01, ZF + LUG_H - 0.2))


@lru_cache(None)
def wheel_front():
    rb = ROC - VD_C
    m = revolve([(rb, ZF), (rb, ZF + FLAT), (ROC, ZF + MOUTH), (ROC, Z_G)])
    m -= K.prism(flutes(), ZF - 1.0, Z_G + 1.0)
    m -= K.prism(mark_box(ROC), ZF - 1.0, Z_G + 1.0)
    z_seat = Z_G - CAP_L - 0.3
    seat = revolve([(BORE_C / 2 - 0.3, z_seat - (CB_R - BORE_C / 2) - 0.3), (CB_R, z_seat), (CB_R, Z_G + 3.0)])
    return tidy(m - cyl(BORE_C / 2, Z0C - 1, Z_G + 3) - seat - K.prism(notches(), ZF - 1.0, ZF + LUG_H))


def put(m, c, a):
    return m.rotate((0, 0, a)).translate((c[0], c[1], 0))


@lru_cache(None)
def cap_solid():
    return cyl(CAP_R, 0.0, CAP_L) - cyl(K.FIT_D / 2, -1.0, CAP_HOLE, n=64)


@lru_cache(None)
def rope_solid(dr=-0.05):
    P = [p for _, p in rope_points()]
    ball = mf.Manifold.sphere(ROPE_D / 2 + dr, 16)
    seg = [mf.Manifold.batch_hull([ball.translate(p), ball.translate(q)]) for p, q in zip(P, P[1:] + P[:1])]
    return mf.Manifold.batch_boolean(seg, mf.OpType.Add)


@lru_cache(None)
def statics():
    holes = unary_union([K.fit_hole(*c) for c in PEG_XY])
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(holes), -K.BOARD_T, 0),
         "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "받침틀": frame_asm(), "앞 가로대": bar_solid(),
         "가운데 축 꼬치": sk(C, Z_FLOOR_C, Z_FLOOR_C + SK_C), "가로대 꼬치": sk(MIDP, Z_FLOOR, Z_FLOOR + SK_G),
         "왼 안내 꼬치": sk(GL, Z_FLOOR, Z_FLOOR + SK_G), "오른 안내 꼬치": sk(GR, Z_FLOOR, Z_FLOOR + SK_G),
         "왼 세로 꼬치": vsk(-XD, Y_SKD0, SHU[1]), "오른 세로 꼬치": vsk(XD, Y_SKD0, SHU[1]),
         "마개": cap_solid().translate((C[0], C[1], CAP0))}
    for h in H_PEG:
        d[f"틀 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_PEG)
    return d


def movers(a):
    return {"돌림 바퀴 뒤": put(wheel_back(), C, a), "돌림 바퀴 앞": put(wheel_front(), C, a),
            "왼 안내 풀리": guide_at(GL, -a * RATIO_G), "오른 안내 풀리": guide_at(GR, -a * RATIO_G),
            "왼 세로 풀리": drum_at(-1, a * RATIO_D), "오른 세로 풀리": drum_at(1, a * RATIO_D), "줄": rope_solid()}


POSES = [float(v) for v in range(0, 360, 8)]
ASM = 0.0


# ═════════════════ 부품, 꼬치 표 ═════════════════
def front_down(m):
    return flat_make(m.rotate((180, 0, 0)))


PARTS = [
    dict(file="243-frame.stl", label="받침틀(넓은 판 + 축 기둥 넷 + 선반 넷, 한 몸)", count=1, make=lambda: flat_make(frame_asm()),
         pose="평평한 뒷면을 바닥에 놓고 기둥과 선반이 위로 서게 뽑아요(서포트 없이). 벽 4겹"),
    dict(file="243-bar.stl", label="앞 가로대(안내 풀리 꼬치의 앞 받침)", count=1, make=lambda: front_down(bar_solid()),
         pose="앞면을 바닥에 놓고 네모 홈이 위를 보게 뽑아요. 벽 4겹"),
    dict(file="243-wheel-back.stl", label="가운데 V홈 풀리 뒤 반쪽", count=1, make=lambda: flat_make(wheel_back()),
         pose="평평한 뒷면을 바닥에 놓고 비탈과 턱이 위를 보게 뽑아요. 벽 4겹, 층 높이 0.12 mm"),
    dict(file="243-wheel-front.stl", label="가운데 V홈 풀리 앞 반쪽(돌림 바퀴와 한 몸)", count=1, make=lambda: front_down(wheel_front()),
         pose="돌림 바퀴의 앞면을 바닥에 놓고 비탈이 위를 보게 뽑아요. 벽 4겹, 층 높이 0.12 mm"),
    dict(file="243-cap.stl", label="마개", count=1, make=lambda: flat_make(cap_solid().rotate((180, 0, 0))), pose="막힌 앞면을 바닥에 놓고 뽑아요"),
    dict(file="243-guide.stl", label="안내 풀리(돋운 금)", count=2, make=lambda: flat_make(guide_local()),
         pose="평평한 뒷면을 바닥에 놓고 돋운 금이 위를 보게 뽑아요. 벽 4겹, 층 높이 0.12 mm"),
    dict(file="243-drum.stl", label="세로 축 풀리(테에 돋운 금)", count=2, make=lambda: flat_make(drum_local().rotate((180, 0, 0))),
         pose="돋운 금이 있는 면을 바닥에, 얇은 턱이 위를 보게 뽑아요. 벽 4겹, 층 높이 0.12 mm, 채움 10퍼센트(가벼워야 잘 돌아요), 밝은 색"),
]
SKEWERS = [
    dict(len=SK_G, count=3, use="안내 풀리 축 둘과 앞 가로대(받침틀 기둥 속으로)", at=[]),
    dict(len=SK_C, count=1, use="가운데 풀리의 축", at=[]),
    dict(len=SK_D, count=2, use="세로 축(위 선반에서 아래로)", at=[]),
    dict(len=SK_PEG, count=len(H_PEG), use="받침틀을 뒤판에", at=list(H_PEG)),
]
RINGS = {2: 0}
BUY = [("둥근 고무줄(고무 끈, 지름 2.5 mm 안팎, 3 mm 까지). 길이 55 cm 를 잘라 둘레 46 cm(45에서 46.5) 고리로 묶어요", "1개(여벌 1개)")]


def _by_len():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return by


CUT_TXT = ", ".join(f"{n} mm {c}개" for n, c in sorted(_by_len().items(), reverse=True))


# ═════════════════ 줄과 힘 ═════════════════
def tension(nat, e, d, extra=0.0):
    v = (L_ROPE + extra) / nat
    return math.pi * d * d / 4 * e / 3 * (v - 1 / v ** 2)


def tensions(extra=0.0):
    return (RELAX * tension(NAT[1], E_R[0], ROPE_D), tension(NAT[0], E_R[1], ROPE_R[1], extra))


@lru_cache(None)
def weights():
    """속이 꽉 찼다고 본 무게(N): 세로 풀리, 안내 풀리, 가운데 풀리"""
    return tuple(v * RHO * G9 for v in (drum_local().volume(), guide_local().volume(), wheel_back().volume() + wheel_front().volume()))


def res(T, wrap):
    return 2 * T * math.sin(wrap / 2)


def drag_drum(T, mu):
    """세로 축 풀리 하나를 돌리는 데 드는 당김 차(N): 줄이 꼬치를 누르는 마찰 + 무게가 얇은 턱에 닿는 마찰"""
    w = weights()[0]
    return mu * (res(T, WRAP_D) * BORE_S / 2 + w * (THR_R + BORE_S / 2) / 2) / RD


def drag_guide(T, mu):
    w = weights()[1]
    return mu * ((res(T, WRAP_G) + w) * BORE_S / 2 + 0.3 * w * 6.0) / RG


def need_c(T, mu):
    return 2 * drag_drum(T, mu) + 2 * drag_guide(T, mu)


def grip_c(T, mu):
    return X.belt_grip(T, math.degrees(WRAP_C), mu / math.sin(ALPHA))


def grip_of(T, mu, wrap):
    return X.belt_grip(T, math.degrees(wrap), mu / math.sin(AL45))


def hand_force(mu):
    T = tensions()[1]
    w = weights()[2]
    own = mu * ((res(T, WRAP_C) + w) * BORE_C / 2 + 0.3 * w * 9.0)
    return (own + need_c(T, mu) * RC) / ROC


def nip_rows():
    T = tensions(16.0)[1]
    out = {}
    for nm, wrap, g in (("가운데 풀리", WRAP_C, grip_c(T, MU_HI)), ("안내 풀리", WRAP_G, grip_of(T, MU_HI, WRAP_G)), ("세로 축 풀리", WRAP_D, grip_of(T, MU_HI, WRAP_D))):
        out[nm] = 2 * (T + g / 2)
    return T, out


def post_bend(F, h, r):
    I = math.pi * (r ** 4 - (K.FIT_D / 2) ** 4) / 4
    return F * h ** 3 / (3 * 2000.0 * I)


def stress_rows():
    H, T = X.HOLD, tensions()[1]
    rc, rg = res(T, WRAP_C), res(T, WRAP_G)
    post = lambda M, r: X.post_stress(M, r, K.FIT_D / 2)                        # noqa: E731
    lug_area = 2 * math.radians(2 * LUG_HALF) * (LUG_R0 + LUG_R1) / 2 * (LUG_R1 - LUG_R0)
    arm = SH_Z - Z_PL
    span_g, span_d = BAR_Z0 - Z_BOSS, SHU[0] - SHL[1]
    return [
        (f"가운데 축 기둥 뿌리(돌림 바퀴 앞 끝을 옆으로 50 뉴턴, 줄이 누르는 {rc:.1f} 뉴턴이 함께)", post(H * (Z_G - Z_PL) + rc * (ZF - Z_PL), POSTC_F), X.LIM_X),
        ("가운데 축 기둥이 가늘어지는 곳(돌림 바퀴 앞 끝 50 뉴턴)", post(H * (Z_G - Z_SH) + rc * (ZF - Z_SH), POSTC), X.LIM_X),
        ("가로대 기둥 뿌리(가로대를 옆이나 위아래로 50 뉴턴, 앞 끝에서)", post(H * (BAR_Z1 - Z_PL) + 2 * rg * (ZF - Z_PL), MID_R), X.LIM_X),
        ("가로대 기둥 뿌리(가로대 한쪽 끝을 앞이나 뒤로 50 뉴턴)", post(H * BAR_X, MID_R), X.LIM_X),
        ("앞 가로대 굽힘(한쪽 끝을 앞뒤로 50 뉴턴)", H * (BAR_X - MID_R) / X.slab(2 * BAR_H, BAR_Z1 - BAR_Z0), X.LIM_P),
        ("안내 풀리 꼬치(풀리를 옆으로 50 뉴턴, 두 받침 사이 한가운데로 봄)", X.skewer(H + rg, span_g, K.SKEWER_D), X.LIM_SK),
        ("안내 풀리 뒤 받침 기둥 뿌리(풀리 가운데를 50 뉴턴 모두 받는다고 봄)", post((H + rg) * (ZF - Z_PL), BOSS_R), X.LIM_X),
        ("세로 꼬치(세로 축 풀리를 옆으로 50 뉴턴, 줄 당김이 함께)", X.skewer(H + 2 * T, span_d, K.SKEWER_D), X.LIM_SK),
        ("세로 축 선반 뿌리(선반 앞 끝을 위아래로 50 뉴턴)", H * arm / X.slab(2 * SH_W, SHL[1] - SHL[0]), X.LIM_X),
        ("세로 축 선반 뿌리(풀리를 옆으로 50 뉴턴, 한 선반이 다 받는다고 봄: 선반 폭 방향)", H * (ZD - Z_PL) / X.slab(SHL[1] - SHL[0], 2 * SH_W), X.LIM_X),
        ("받침틀 판: 가운데 축 기둥 밑(두꺼운 원판 둘레에서 판이 휘는 힘)", X.beta_post(H * (Z_G - Z_PL) + rc * (ZF - Z_PL), PAD_R, Z_PL), X.LIM_P),
        ("받침틀 판: 가로대 기둥 밑", X.beta_post(H * (BAR_Z1 - Z_PL) + 2 * rg * (ZF - Z_PL), PAD_R, Z_PL), X.LIM_P),
        ("받침틀 판: 안내 받침 기둥 밑", X.beta_post((H + rg) * (ZF - Z_PL), BOSS_R, Z_PL), X.LIM_P),
        ("받침틀 판: 선반 밑(선반 뒷면 넓이와 같은 둥근 기둥으로 봄)", X.beta_post(H * arm, math.sqrt(2 * SH_W * (SHL[1] - SHL[0]) / math.pi), Z_PL), X.LIM_P),
        ("가운데 풀리 두 반쪽을 잇는 턱 뿌리(한쪽 반을 잡고 테를 50 뉴턴으로 비틂)", H * ROC / ((LUG_R0 + LUG_R1) / 2) / (lug_area / 2) / 2, X.LIM_X),
    ]


def pull():
    ang = np.arange(0, 2 * math.pi, math.pi / 6)
    pts = {"돌림 바퀴": [(C[0] + ROC * math.cos(a), C[1] + ROC * math.sin(a), Z_G) for a in ang],
           "앞 가로대": [(x, y, BAR_Z1) for x in (-BAR_X, 0.0, BAR_X) for y in (YG - BAR_H, YG + BAR_H)],
           "세로 축 선반": [(s * (XD + d), y, SH_Z) for s in (-1, 1) for d in (-SH_W, SH_W) for y in (SHL[0], SHU[1])],
           "세로 축 풀리": [(s * (XD + ROD * math.sin(a)), Y0, ZD + ROD * math.cos(a)) for s in (-1, 1) for a in ang]}
    return X.anchor_pull(frame_outline(), PEG_XY, pts)


# ═════════════════ 끼임 ═════════════════
def drum_front_rect(s):
    return box(s * XD - ROD - RIDGE, Y_D0 - THR_H, s * XD + ROD + RIDGE, Y_D1)


def pinch_bodies(e):
    """앞에서 본 윤곽. 세로 축 풀리는 돌아도 앞에서 보면 같은 네모(돋운 금까지)라 붙박이로 넣고, 풀리가 끌어가는 끼임은 위에서 본 셈(top_bodies)에서 따로 봄"""
    fat = lambda g: g.buffer(e, 16) if e else g                                 # noqa: E731
    base = unary_union([frame_outline(), *(circ(K.SKEWER_D / 2, c) for c in PEG_XY)])
    vsks = [box(s * XD - K.SKEWER_D / 2, Y_SKD0, s * XD + K.SKEWER_D / 2, SHU[1]) for s in (-1, 1)]
    d = {"돌림 바퀴": ("C", fat(wheel_outline().difference(circ(CB_R))), Z_G),
         "마개": ("fix", fat(circ(CAP_R, C)), CAP0 + CAP_L),
         "가운데 축 기둥 밑동": ("fix", fat(circ(POSTC_F, C)), Z_SH),
         "왼 안내 풀리": ("GL", fat(circ(ROG, n=192)), ZF + HW),
         "오른 안내 풀리": ("GR", fat(circ(ROG, n=192)), ZF + HW),
         "앞 가로대": ("fix", fat(bar_outline()), BAR_Z1),
         "세로 꼬치 둘": ("fix", fat(unary_union(vsks)), ZD + K.SKEWER_D / 2),
         "기둥 꼬치 넷": ("fix", fat(unary_union([circ(K.SKEWER_D / 2, c) for c in (C, GL, GR, MIDP)])), BAR_Z1),
         "가로대 기둥": ("fix", fat(circ(MID_R, MIDP)), BAR_Z0),
         "받침틀 판": ("fix", fat(base), Z_PL),
         "뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
         "바닥판": ("fix", fat(box(K.BOARD_X[0], 0.0, K.BOARD_X[1], K.BASE_TOP)), 63.0)}
    for nm, s in (("왼", -1), ("오른", 1)):
        d[f"{nm} 세로 축 풀리"] = ("fix", fat(drum_front_rect(s)), ZD + ROD)
        d[f"{nm} 아래 선반"] = ("fix", fat(box(s * XD - SH_W, SHL[0], s * XD + SH_W, SHL[1])), SH_Z)
        d[f"{nm} 위 선반"] = ("fix", fat(box(s * XD - SH_W, SHU[0], s * XD + SH_W, SHU[1])), SH_Z)
    return d


def pose_all(a):
    return {"C": (a, C), "GL": (-a * RATIO_G, GL), "GR": (-a * RATIO_G, GR)}


def paths():
    why = "풀리는 모두 꼬치나 기둥 둘레에서 제자리로 돌 뿐이라 물려 푸는 자리가 없음"
    return [X.Path("돌림 바퀴 두 바퀴", lambda a, e: pose_all(a), 0.0, 720.0, "repeat", same=why)]


def plays():
    four = lambda g: [(0.0, g, 0.0), (0.0, -g, 0.0), (0.0, 0.0, g), (0.0, 0.0, -g)]       # noqa: E731
    return {"C": four(0.4), "GL": four(0.2), "GR": four(0.2)}


def finger_solids(path, a, e):
    m = movers(a)
    return [*statics().values(), *(v for k, v in m.items() if k != "줄")]


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, paths(), plays=plays(), rules=True, confirm=X.no_finger(finger_solids))


# ── 위에서 본 끼임(세로 축 풀리): 좌표는 (x, z). 위에서 보아 반시계 = 앞면이 +x 로 = 이 평면에서는 각이 작아지는 쪽 ──
def drum_top_outline():
    ridge = box(-1.1, ROD - 0.6, 1.1, ROD + RIDGE)                       # (x, z) 에서 앞(+z)
    return unary_union([circ(ROD, n=256), ridge])


def top_bodies(e):
    fat = lambda g: g.buffer(e, 16) if e else g                                 # noqa: E731
    d = {"왼 세로 축 풀리": ("DL", fat(drum_top_outline()), Y_D1), "오른 세로 축 풀리": ("DR", fat(drum_top_outline()), Y_D1),
         "받침틀 판과 뒤판": ("fix", fat(box(K.BOARD_X[0], -K.BOARD_T, K.BOARD_X[1], Z_PL)), Y_D1),
         "앞 가로대": ("fix", fat(box(-BAR_X, BAR_Z0, BAR_X, BAR_Z1)), Y_D1),
         "가로대 기둥": ("fix", fat(box(-MID_R, Z_PL, MID_R, BAR_Z0)), Y_D1)}
    for nm, x in (("왼", -XG), ("오른", XG)):
        d[f"{nm} 안내 풀리"] = ("fix", fat(box(x - ROG, ZF - HW, x + ROG, ZF + HW)), Y_D1)
        d[f"{nm} 안내 받침"] = ("fix", fat(box(x - BOSS_R, Z_PL, x + BOSS_R, Z_BOSS)), Y_D1)
    return d


def top_paths():
    why = "세로 축 풀리는 꼬치 둘레에서 제자리로 돌 뿐임"
    return [X.Path("세로 축 풀리 한 바퀴(위에서 봄)", lambda a, e: {"DL": (-a, (-XD, ZD)), "DR": (-a, (XD, ZD))}, 0.0, 360.0, "loop", same=why)]


def top_plays():
    four = [(0.0, 0.2, 0.0), (0.0, -0.2, 0.0), (0.0, 0.0, 0.2), (0.0, 0.0, -0.2)]
    return {"DL": four, "DR": four}


def top_solids(path, a, e):
    """위에서 본 셈의 확인: 조립 좌표 (x, y, z) 를 (x, z, y) 로 옮김"""
    swap = [[1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0]]
    m = movers(a * RD / RC)
    return [v.transform(swap) for v in [*statics().values(), *(q for k, q in m.items() if k != "줄")]]


@lru_cache(None)
def nip_top():
    return X.Pinch(top_bodies, top_paths(), plays=top_plays(), rules=True, confirm=X.no_finger(top_solids))


# ═════════════════ 검사 ═════════════════
def groove_mid(m, x, y, axis):
    """풀리 입체에서 홈의 가운데 평면을 잼: 홈 바닥 바로 위(x, y 를 지나 축과 나란한)의 가는 바늘이 두 비탈에 걸린 사이의 가운데. axis 1 = y 축, 2 = z 축"""
    size = [0.1, 0.1, 0.1]
    size[axis] = 60.0
    at = [x, y, ZD if axis == 1 else ZF]
    at[axis] = (Y0 if axis == 1 else ZF)
    rod = mf.Manifold.cube(size, True).translate(tuple(at))
    parts = sorted((q.bounding_box() for q in (rod ^ m).decompose() if q.volume() > 1e-4), key=lambda b: b[axis])
    mid0 = at[axis]
    lo = max(b[axis + 3] for b in parts if b[axis + 3] <= mid0 + 0.5)
    hi = min(b[axis] for b in parts if b[axis] >= mid0 - 0.5)
    return (lo + hi) / 2


def strand_rule():
    """풀리마다 닿고 떠나는 곧은 가닥이 그 풀리의 홈 가운데 평면에서 벗어난 각과 거리. 홈의 평면은 실제 입체에서 잼"""
    u = math.cos(math.pi / 4)
    rc = ROC - VD_C + 1.2                                   # 홈 바닥 바로 위
    rg, rd = ROG - VD_G + 1.0, ROD - VD_D + 1.0
    wheel = put(wheel_back(), C, 0) + put(wheel_front(), C, 0)
    wheels = {"가운데": (2, groove_mid(wheel, C[0] - rc * u, C[1] - rc * u, 2)),
              "오른 안내": (2, groove_mid(guide_at(GR, 0), GR[0] - rg * u, GR[1] - rg * u, 2)),
              "왼 안내": (2, groove_mid(guide_at(GL, 0), GL[0] - rg * u, GL[1] - rg * u, 2)),
              "오른 세로": (1, groove_mid(drum_at(1, 0), XD + rd, Y0, 1)), "왼 세로": (1, groove_mid(drum_at(-1, 0), -XD - rd, Y0, 1))}
    P = rope_points()
    names = [n for n, _ in P]
    out = []
    for nm, ends in (("가운데에서 오른 안내", ("가운데", "오른 안내")), ("오른 안내에서 오른 세로", ("오른 안내", "오른 세로")),
                     ("뒤 가닥", ("오른 세로", "왼 세로")), ("왼 세로에서 왼 안내", ("왼 세로", "왼 안내")), ("왼 안내에서 가운데", ("왼 안내", "가운데"))):
        idx = [i for i, n in enumerate(names) if n == nm]
        a, b = np.array(P[idx[0]][1]), np.array(P[(idx[-1] + 1) % len(P)][1])
        u = (b - a) / np.linalg.norm(b - a)
        for w in ends:
            axis, plane = wheels[w]
            end = a if math.dist(a, _center(w)) < math.dist(b, _center(w)) else b
            out.append((nm, w, math.degrees(math.asin(min(1.0, abs(u[axis])))), abs(end[axis] - plane), float(np.linalg.norm(b - a))))
    return out


def _center(w):
    return {"가운데": (0.0, YC, ZF), "오른 안내": (XG, YG, ZF), "왼 안내": (-XG, YG, ZF), "오른 세로": (XD, Y0, ZD), "왼 세로": (-XD, Y0, ZD)}[w]


def seen():
    eye = X.model_eye((0.6, 2.9, 5.6), (0.0, 1.85, 0.06), (0.0, 100.0, 20.0), 58.0)

    def ring_pts(a):
        P = np.array([p for _, p in rope_points(6.0)])
        u = np.array(eye) - P
        return P + (ROPE_D / 2 + 0.08) * u / np.linalg.norm(u, axis=1)[:, None]

    def ridge(s):
        def f(a):
            t = a * RATIO_D * DEG
            if math.cos(t) < 0.3:
                return []
            r = ROD + RIDGE + 0.05
            return [(s * XD + r * math.sin(t) + q * math.cos(t), y, ZD + r * math.cos(t) - q * math.sin(t)) for y in np.linspace(Y0 + FLAT45 + VD_D + 0.2, Y_D1 - 0.2, 3) for q in (-0.6, 0.0, 0.6)]
        return f

    def solids(a):
        return [m for n, m in {**statics(), **movers(a)}.items() if n not in ("뒤판", "바닥판", "줄")]
    return X.seen({"둥근 줄": ring_pts, "왼 세로 풀리의 돋운 금": ridge(-1), "오른 세로 풀리의 돋운 금": ridge(1)}, solids, [float(v) for v in range(0, 360, 30)], eye)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    peg_clear = all(circ(K.SKEWER_D / 2 + 0.3, c).distance(unary_union([circ(POSTC_F, C), circ(MID_R, MIDP), circ(BOSS_R, GL), circ(BOSS_R, GR),
                                                                       *(box(s * XD - SH_W, y0, s * XD + SH_W, y1) for s in (-1, 1) for y0, y1 in (SHL, SHU))])) > 0.5 for c in PEG_XY)
    lowest = min(m.bounding_box()[1] for n, m in {**S0, **movers(0.0)}.items() if n not in ("뒤판", "바닥판"))
    rows.add("자리: 틀 꼬치가 뒤판 구멍에, 둘레 살 2 mm 이상, 기둥과 선반에 가리지 않음, 뒤판 안, 바닥판 윗면 아래로 내려가는 것 없음",
             all(K.name_of(*K.hole(h)) == h for h in H_PEG) and all(frame_outline().buffer(0.01).contains(circ(K.FIT_D / 2 + K.MIN_WALL, c)) for c in PEG_XY)
             and peg_clear and frame_outline().bounds[3] <= K.BOARD_Y[1] and XD + ROD + RIDGE < K.BOARD_X[1] and lowest >= K.BASE_TOP - 1e-6,
             f"틀 꼬치 {', '.join(H_PEG)}. 가장 낮은 부품 {lowest:.1f}(바닥판 윗면 {K.BASE_TOP:g}), 돌림 바퀴와 바닥판 사이 {YC - ROC - K.BASE_TOP:.1f} mm, 세로 풀리 끝 {XD + ROD + RIDGE:.1f}(뒤판 끝 {K.BOARD_X[1]:g})")
    rows.add("요점: 수평 축 풀리 하나가 돌면 줄 하나로 세로 축 둘이 같은 쪽으로 같은 빠르기로, 약 1.35배 빨리 돎",
             abs(RATIO_D - 1.36) <= 0.03,
             f"줄 가운데 반지름 가운데 {RC:g}, 세로 {RD:g}, 안내 {RG:g}. 줄의 빠르기가 한가지라 도는 수의 비는 반지름의 거꿀비: 세로 {RATIO_D:.3f}배(원본 1.36), 안내 {RATIO_G:.2f}배(원본 1.7). "
             "앞 접점에서 두 세로 풀리 모두 줄이 오른쪽으로 가므로 위에서 보아 둘 다 반시계(가운데 풀리는 앞에서 보아 반시계, 안내 풀리는 시계). "
             f"감긴 각 가운데 {math.degrees(WRAP_C):.0f}도, 안내 {math.degrees(WRAP_G):.0f}도, 세로 180도(원본 103, 51, 180). 줄 길이 {L_ROPE:.0f}, 늘인 비 {L_ROPE / NAT[1]:.2f}에서 {L_ROPE / NAT[0]:.2f}")
    sr = strand_rule()
    play_d, play_g = 0.4, (BAR_Z0 - (ZF + HW + 0.5)) + (ZF - HW - Z_BOSS)
    worst_play = max(math.degrees(math.atan((play_g if "안내" in w else play_d if "세로" in w else 0.5) / L)) for _, w, _, _, L in sr)
    rows.add("벗겨지지 않는 규칙: 곧은 가닥마다 닿는 두 풀리의 홈 가운데 평면 안(어긋난 각 0.5도 아래, 거리 0.1 mm 아래), 헐거움까지 셈해도 3도 아래",
             max(q[2] for q in sr) < 0.5 and max(q[3] for q in sr) < 0.1 and worst_play < 3.0,
             "; ".join(f"{s} 가닥과 {w} 풀리 {ang:.2f}도, {off:.2f} mm" for s, w, ang, off, _ in sr) + f". 풀리가 앞뒤나 위아래로 헐거운 만큼 밀리면 가장 큰 어긋난 각 {worst_play:.1f}도. 줄이 처지는 것은 셈하지 않음")
    rope = rope_solid(-0.05)
    parts_ = {**{n: m for n, m in S0.items()}, **{n: m for n, m in movers(0.0).items() if n != "줄"}}
    hit_ = {n: X.hit(rope, m) for n, m in parts_.items()}
    near = {n: X.gap_of(rope, m) for n, m in S0.items()}
    rows.add("줄이 홈 바닥에 안 닿고 두 비탈에만 닿으며, 붙박이 부품(기둥, 선반, 가로대, 판)에서 1 mm 이상 떨어짐", max(hit_.values()) < 0.05 and min(near.values()) >= 1.0,
             f"실제 입체의 겹침 최대 {max(hit_.values()):.3f} 세제곱 mm, 붙박이와 가장 가까운 틈 {min(near.values()):.2f} mm({min(near, key=near.get)}). 지름 2와 3의 줄에서 세로 풀리 쪽 줄 반지름 {ROD - VD_D + h45(2.0):.2f}, {ROD - VD_D + h45(3.0):.2f}")
    lo, hi = tensions()
    mus = (0.5, 0.77)
    need = max(need_c(lo, m) for m in mus)
    k3, k2 = grip_c(lo, 0.3) / need, grip_c(lo, 0.2) / need
    rows.add("가운데 풀리에서 줄이 헛돌지 않음: 가장 약한 당김에 줄 마찰 0.3 이면 1.5배 이상, 0.2 이면 1.2배 이상(꼬치 마찰 0.77)", k3 >= 1.5 and k2 >= 1.2,
             f"한 가닥 당김 {lo:.2f}에서 {hi:.2f} 뉴턴(고무 굳기 {E_R[0]:g}에서 {E_R[1]:g}은 가정). 나머지 풀리 넷이 먹는 당김 차 {need:.3f}(세로 하나 {drag_drum(lo, 0.77):.3f}, 안내 하나 {drag_guide(lo, 0.77):.3f}), "
             f"가운데 풀리가 잡는 당김 차: 마찰 0.3 에서 {grip_c(lo, 0.3):.3f}({k3:.2f}배), 0.2 에서 {grip_c(lo, 0.2):.3f}({k2:.2f}배)")
    idle = {nm: (grip_of(lo, 0.3, w) / f(lo, 0.77), grip_of(lo, 0.2, w) / f(lo, 0.77)) for nm, w, f in (("세로 축 풀리", WRAP_D, drag_drum), ("안내 풀리", WRAP_G, drag_guide))}
    rows.add("끌려 도는 풀리에서도 줄이 미끄러지지 않음: 같은 기준", all(a >= 1.5 and b >= 1.2 for a, b in idle.values()),
             ", ".join(f"{k} 마찰 0.3 에서 {a:.1f}배, 0.2 에서 {b:.1f}배" for k, (a, b) in idle.items()))
    hf = {m: hand_force(m) for m in X.MUS}
    rows.add("손 힘: 돌림 바퀴를 돌리는 힘이 마찰 0.77 에서도 6.67 뉴턴 아래(가장 센 줄 당김)", hf[0.77] <= X.HAND_LIM,
             f"바퀴 반지름 {ROC:.1f}: " + ", ".join(f"마찰 {m:g} 에서 {v:.2f}" for m, v in hf.items()) + " 뉴턴")
    T_fin, F = nip_rows()
    rows.add(f"줄이 풀리로 감겨 드는 자리: 손가락 힘 윗값이 {X.PINCH_LIM:.1f} 뉴턴 아래(줄은 휘어서 당김으로 셈)", max(F.values()) <= X.PINCH_LIM,
             f"16 mm 더 늘어난 가장 센 당김 {T_fin:.1f}, 줄 마찰 {MU_HI:g} 로 그 풀리에서 미끄러지기 직전, 두 가닥이 다 눌러도 " + ", ".join(f"{k} {v:.1f}" for k, v in F.items()) + " 뉴턴")
    T2 = res(hi, WRAP_C)
    rows.add("줄 당김에 축이 거의 휘지 않음(기둥 끝 밀림 0.05 mm 아래)", post_bend(T2, ZF - Z_PL, POSTC) < 0.05,
             f"가운데 축 기둥 {post_bend(T2, ZF - Z_PL, POSTC):.4f} mm. 쐐기가 가운데 풀리 반쪽을 벌리는 힘 {hi * WRAP_C / (2 * TAN):.0f} 뉴턴은 뒤의 기둥 턱과 앞의 마개가 받음")
    rows.add("앞으로 당기는 50 뉴턴(셈해 적기만 함)", True,
             f"마개는 지름 {K.SKEWER_D:g} 꼬치 {Z_FLOOR_C + SK_C - CAP0:.1f} mm 에, 앞 가로대는 꼬치 셋과 네모 촉에 눌러 끼운 마찰로만 버팀. 50 뉴턴으로 당기면 빠질 수 있고 그 힘은 셈하지 못함(뽑아서 확인). "
             "빠져도 부러지는 것은 없고 다시 끼움. 세로 축 풀리는 두 선반을 지나는 꼬치에 걸려 앞으로 안 빠짐, 안내 풀리는 앞 가로대에 걸림. 세로 꼬치는 위 끝이 선반과 같은 높이라 잡아 뽑을 데가 없음")
    J_, cpu = X.run_jobs(__file__, [*X.pinch_jobs("nip()", 2), *X.pinch_jobs("nip_top()", 2)])
    rows.pinch(nip().merge([J_[j] for j in X.pinch_jobs("nip()", 2)]), "손가락 끼임(앞에서 봄): 돌림 바퀴, 안내 풀리, 가로대, 선반, 세로 풀리, 기둥, 마개, 판, 뒤판, 바닥판")
    rows.pinch(nip_top().merge([J_[j] for j in X.pinch_jobs("nip_top()", 2)]), "손가락 끼임(위에서 봄): 도는 세로 축 풀리와 안내 풀리, 받침, 가로대, 판")
    rows.stress(stress_rows(), note="잡고 누르거나 미는 힘은 모두 50 뉴턴. 드러난 마개는 돌림 바퀴 속에 0.3 mm 들어가 있어 옆으로 밀 수 없음")
    rows.pegs(pull(), len(PEG_XY))
    v, who, _ = X.overlap(S0, movers, POSES, skip=[])
    rows.add("실제 입체끼리 겹침 0(줄까지)", v <= X.TOL_V, f"겹침 최대 {v:.4f} 세제곱 mm{('(' + who + ')') if v > 1e-6 else ''}")
    m = movers(ASM)
    wheel = m["돌림 바퀴 뒤"] + m["돌림 바퀴 앞"]
    stop = {"돌림 바퀴 앞": X.first_stop(wheel, [S0["마개"]], (0, 0, 1)), "돌림 바퀴 뒤": X.first_stop(wheel, [S0["받침틀"]], (0, 0, -1)),
            "왼 안내 풀리 앞": X.first_stop(m["왼 안내 풀리"], [S0["앞 가로대"]], (0, 0, 1)), "왼 안내 풀리 뒤": X.first_stop(m["왼 안내 풀리"], [S0["받침틀"]], (0, 0, -1)),
            "세로 풀리 위": X.first_stop(m["왼 세로 풀리"], [S0["받침틀"]], (0, 1, 0)), "세로 풀리 아래": X.first_stop(m["왼 세로 풀리"], [S0["받침틀"]], (0, -1, 0)),
            "세로 풀리 옆": X.first_stop(m["왼 세로 풀리"], [S0["왼 세로 꼬치"]], (0, 0, 1))}
    rows.add("안 빠짐: 마개와 턱, 가로대, 선반, 세로 꼬치가 막음", all(w_ > 0.02 and t < 1.6 for t, w_ in stop.values()),
             ", ".join(f"{k} {t:.2f} mm" for k, (t, w_) in stop.items()))
    z, down = (0, 0, 1), (0, 1, 0)
    order = [("받침틀", S0["받침틀"], z, 60), *((f"틀 꼬치 {h}", S0[f"틀 꼬치 {h}"], z, 30) for h in H_PEG),
             ("왼 세로 풀리", m["왼 세로 풀리"], z, 45), ("왼 세로 꼬치", S0["왼 세로 꼬치"], down, 40),
             ("오른 세로 풀리", m["오른 세로 풀리"], z, 45), ("오른 세로 꼬치", S0["오른 세로 꼬치"], down, 40),
             ("가운데 축 꼬치", S0["가운데 축 꼬치"], z, 60), ("돌림 바퀴 뒤", m["돌림 바퀴 뒤"], z, 30), ("돌림 바퀴 앞", m["돌림 바퀴 앞"], z, 30), ("마개", S0["마개"], z, 30),
             ("왼 안내 풀리", m["왼 안내 풀리"], z, 30), ("오른 안내 풀리", m["오른 안내 풀리"], z, 30), ("앞 가로대", S0["앞 가로대"], z, 30),
             ("왼 안내 꼬치", S0["왼 안내 꼬치"], z, 70), ("오른 안내 꼬치", S0["오른 안내 꼬치"], z, 70), ("가로대 꼬치", S0["가로대 꼬치"], z, 70)]
    od = X.assembly([S0["뒤판"], S0["바닥판"]], order)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음(고무줄은 늘려 테를 넘겨 마지막에 걺)", bad_[1] <= X.TOL_V,
             f"{len(od)}가지를 1 mm 씩 옮겨 넣음(세로 꼬치는 위에서): 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    vols = {p_["label"].split("(")[0]: p_["make"]().volume() / 1000 for p_ in PARTS}
    rows.add("출력물 하나가 300 세제곱 cm 아래", max(vols.values()) < 300.0, ", ".join(f"{k} {v_:.0f}" for k, v_ in vols.items()) + " 세제곱 cm")
    ok_len = (all(s_["len"] % 5 == 0 for s_ in SKEWERS) and -K.BOARD_T + SK_PEG <= Z_PL + 1e-6 and CAP0 + 4.0 <= Z_FLOOR_C + SK_C <= CAP0 + CAP_HOLE + 1e-6
              and abs(Z_FLOOR + SK_G - BAR_Z1) < 1e-6 and Y_SKD0 - SHL[0] >= K.MIN_WALL - 1e-6 and SHL[1] - Y_SKD0 >= 4.0)
    rows.add("꼬치 길이 5 mm 단위: 60 mm 는 가로대 앞면과 같은 높이, 50 mm 는 마개 속, 30 mm 는 위 선반과 같은 높이, 틀 꼬치는 판 앞면", ok_len,
             f"{CUT_TXT}. 마개에 물린 길이 {Z_FLOOR_C + SK_C - CAP0:.1f}, 세로 꼬치가 아래 선반에 물린 길이 {SHL[1] - Y_SKD0:.1f}(밑 살 {Y_SKD0 - SHL[0]:.1f})")
    cut = sorted((int(p_), int(c_)) for p_, c_ in re.findall(r"(\d+) mm (\d+)개", T[0].split("예요")[0]))
    used_by = {}
    for t_ in T[1:]:
        for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            used_by[int(x_)] = used_by.get(int(x_), 0) + int(y_)
    used_ = sorted(used_by.items())
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p_["label"] + " " + p_["pose"] for p_ in PARTS] + [c_["use"] for c_ in SKEWERS] + [b_[0] for b_ in BUY]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not bad and cut == used_ == sorted(_by_len().items()) and 5 <= len(T) <= 9 and named == set(H_PEG)
    rows.add("학생 글: 기호와 어려운 말 없음, 꼬치 길이와 개수, 구멍 이름이 표와 같음", ok, "맞음" if ok else f"틀림 {bad} {cut} {used_} {named}")
    rows.build(cpu)
    return rows.rows


GUIDE = dict(
    principle="가운데의 돌림 바퀴는 앞뒤로 누운 축(수평 축)을 중심으로 돌아요. 둥근 고무줄 하나가 그 아래를 감고, 두 안내 풀리를 넘어, 좌우에 똑바로 선 축(수직 축)의 풀리를 돌아 뒤로 이어져요. "
              "줄은 안내 풀리에서는 앞을 보는 평면에, 수직 축 풀리에서는 눕는 평면에 놓여요. 풀리로 들어오는 줄이 늘 그 풀리의 홈과 같은 평면에 있어서, 방향이 90도 꺾여도 벗겨지지 않아요. "
              "두 수직 축은 위에서 볼 때 같은 쪽(반시계)으로 같은 빠르기로 돌고, 가운데 풀리보다 반지름이 작아 더 빨리 돌아요(가운데 3바퀴에 약 4바퀴).",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 둥근 고무줄은 55 cm 를 잘라 둘레가 46 cm 인 고리가 되게 작고 단단하게 묶어요.",
        f"받침틀을 뒤판에 대고 {SK_PEG} mm 꼬치 12개를 {', '.join(H_PEG)} 구멍에 끝까지 꽂아요.",
        f"수직 축 풀리를 얇은 턱이 아래, 돋운 금이 위로 가게 두 선반 사이에 넣고, 위에서 {SK_D} mm 꼬치 2개를 끝까지 꽂아요.",
        f"{SK_C} mm 꼬치 1개를 아래 가운데 기둥에 끝까지 꽂아요. 가운데 풀리 뒤 반쪽, 돌림 바퀴가 달린 앞 반쪽을 턱에 맞춰 끼우고 마개를 바퀴 속에 눌러 끼워요.",
        "앞 가로대를 가운데 기둥의 네모 촉에 끼워요. 좌우 받침 기둥과 가로대 사이에 안내 풀리를 돋운 금이 앞을 보게 하나씩 넣을 수 있게 준비해요.",
        f"{SK_G} mm 꼬치 3개를 가로대의 구멍 셋에 앞에서 끝까지 밀어 넣어요. 좌우는 안내 풀리를 기둥과 가로대 사이에 손으로 받쳐 구멍을 맞추고, 꼬치가 풀리를 지나 기둥에 들어가게 해요. 안내 풀리가 가볍게 돌아야 해요.",
        "고무줄을 걸어요. 가운데 풀리 아래 V홈, 두 안내 풀리 위, 두 수직 축 풀리의 바깥쪽 홈을 지나 뒤의 곧은 가닥이 되게 해요. 손가락을 줄 밑에 두지 않아요.",
        "돌림 바퀴를 천천히 반시계로 돌리고 위에서 내려다봐요. 두 수직 축 풀리의 돋운 금은 어느 쪽으로 돌까요? 선반의 금에 다시 올 때를 세어 견줘요.",
        "돌림 바퀴의 홈 표시가 위에 다시 올 때까지 세 바퀴 돌리며 수직 축 풀리가 몇 바퀴 도는지 세어요. 그다음 거꾸로 돌려 봐요.",
    ],
    ask=["돌림 바퀴를 앞에서 보아 반시계로 돌리면, 위에서 볼 때 왼쪽과 오른쪽 수직 축은 각각 어느 쪽으로 돌까요?",
         "가운데 풀리가 3바퀴 도는 동안 수직 축 풀리는 몇 바퀴 돌까요? 왜 더 많이 돌까요?",
         "줄이 안내 풀리를 지나며 방향이 꺾여도 왜 벗겨지지 않을까요? 안내 풀리가 없다면 어떻게 될까요?"],
    simplify=[
        "3D 모델의 납작한 띠 대신 둥근 고무줄을 써요. 둥근 줄은 넓은 면이 따로 없어 띠의 비틀림은 눈에 보이지 않고, 줄이 놓인 평면이 바뀌는 것으로 나타나요.",
        "3D 모델은 저절로 돌지만, 여기서는 가운데 풀리 앞의 돌림 바퀴를 손으로 돌려요.",
        "수직 축은 돌지 않는 꼬치이고 풀리만 그 둘레를 돌아요. 축 받침은 두 선반이에요.",
        "안내 풀리의 꼬치를 앞에서도 받치는 앞 가로대를 더했어요. 3D 모델에는 없어요.",
        "풀리 크기와 자리는 뽑기와 받침에 맞게 바꿨어요. 수직 축이 도는 비는 약 1.35배로 3D 모델(1.36배)에 가깝고, 안내 풀리는 약 1.4배(3D 모델 1.7배)예요.",
        "가운데 풀리는 줄이 헛돌지 않게 뾰족한 V홈으로 하고, 뒤 반쪽과 앞 반쪽으로 나눠 뽑아요.",
    ],
    note="부품은 모두 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑아요. 벽 4겹, 채움(속을 채우는 정도) 15퍼센트, 수직 축 풀리만 10퍼센트로 해요. 돌아가는 고무줄과 풀리 사이에는 손가락을 넣지 않아요. "
         "고무줄은 사람에게 겨누지 않고, 쓰지 않을 때는 벗겨 둬요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 그림 ═════════════════
COL = {"틀": ("#e9d9bd", "#a08660"), "선반": ("#d6bf94", "#7c6336"), "바퀴": ("#f2cd8a", "#8a5a14"), "안내": ("#b7d9b0", "#3c7a32"),
       "세로": ("#7fb2dd", "#1f4a7a"), "가로대": ("#cbd5e1", "#475569")}
ROPE_COL = "#c2410c"


def front_rope():
    P = [(p[0], p[1]) for _, p in rope_points(1.0)]
    return LineString(P + P[:1]).buffer(ROPE_D / 2, 8)


def front():
    holes = unary_union([K.fit_hole(*c) for c in PEG_XY])
    shelves = unary_union([box(s * XD - SH_W, y0, s * XD + SH_W, y1) for s in (-1, 1) for y0, y1 in (SHL, SHU)])
    drum = []
    for s in (-1, 1):
        drum.append(drum_front_rect(s))
    drums = unary_union(drum)
    lips = unary_union([box(s * XD - ROD, Y0 + t * (FLAT45 + VD_D) - 0.25, s * XD + ROD, Y0 + t * (FLAT45 + VD_D) + 0.25) for s in (-1, 1) for t in (-1, 1)])
    ridges = unary_union([box(s * XD - 1.1, Y0 + FLAT45 + VD_D, s * XD + 1.1, Y_D1) for s in (-1, 1)])
    gmark = [affinity.translate(affinity.rotate(guide_mark(), 90, origin=(0, 0)), *g) for g in (GL, GR)]
    return {"틀": frame_outline().difference(holes), "선반": shelves, "세로": drums, "홈": lips, "금": ridges,
            "안내": unary_union([circ(ROG, g, 192) for g in (GL, GR)]), "안내금": unary_union(gmark),
            "바퀴": affinity.translate(wheel_outline(), *C), "마개": circ(CAP_R, C), "가로대": bar_outline(), "줄": front_rope()}


def draw_assembly():
    f = K.Fig(1600, 900)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "돌림 바퀴를 돌리면 둥근 고무줄 하나가 좌우의 수직 축 풀리를 같은 쪽으로 함께 돌려요", "s", "start", px=True)
    f.at(660, 800, 4.0)
    f.board()
    g = front()
    f.path(g["틀"], *COL["틀"], 1.0, 1.0)
    for h in H_PEG:
        f.skewer_end(*K.hole(h), name="")
    f.path(g["선반"], *COL["선반"], 1.0, 1.0)
    for s in (-1, 1):
        f.skewer_side(s * XD, SHU[0] + 0.5, SHU[1], K.SKEWER_D)
    f.path(g["세로"], *COL["세로"], 1.0, 1.0)
    f.path(g["홈"], "#1f4a7a", "none", 0, 1.0)
    f.path(g["금"], "#0f2a48", "#0f2a48", 0.5, 1.0)
    f.path(g["바퀴"], *COL["바퀴"], 1.0, 1.0)
    f.path(g["마개"], *COL["가로대"], 1.0, 1.0)
    f.path(g["안내"], *COL["안내"], 1.0, 1.0)
    f.path(g["안내금"], "#3c7a32", "#3c7a32", 0.5, 1.0)
    f.path(g["줄"], ROPE_COL, ROPE_COL, 0.5, 1.0)
    f.path(g["가로대"], *COL["가로대"], 1.0, 0.85)
    for c in (GL, MIDP, GR):
        f.skewer_end(*c, name="")
    for h in H_PEG:
        f.text(K.hole(h)[0], K.hole(h)[1] + 5.0, h, "hn", "middle")
    f.arc_arrow(C[0], C[1], ROC + 5.0, 300, 350)
    for s in (-1, 1):
        f.line(s * XD - 9, SHU[1] + 5, s * XD + 9, SHU[1] + 5, "arr", False, True)
    f.label(-XD - 8, Y_D0 + 2, -128, 98, "수직 축 풀리", "end")
    f.label(-XD, SHU[1] - 1, -128, 148, "수직 축(30 mm 꼬치)", "end")
    f.label(-XD - 6, SHL[0] + 2, -128, 72, "선반", "end")
    f.label(-XG, YG - 12, -128, 30, "안내 풀리", "end")
    f.label(XG - 10, YG - BAR_H + 2, 128, 82, "앞 가로대", "start")
    f.label(ROC - 7, YC - 8, 128, 55, "돌림 바퀴(가운데 풀리)", "start")
    f.label(3.0, YC + 2, 128, 30, "마개", "start")
    f.label(68.0, Y0, 128, 150, "둥근 고무줄", "start")
    f.text(1290, 70, "위에서 본 수직 축 풀리와 줄", "t", "start", px=True)
    f.at(1420, 240, 1.15)
    f.path(box(-110, -Z_PL, 110, K.BOARD_T), *COL["틀"], 1.0, 1.0)
    P = [(p[0], -p[2]) for _, p in rope_points(1.0)]
    for s in (-1, 1):
        f.path(circ(ROD, (s * XD, -ZD), 128), *COL["세로"], 1.0, 1.0)
        f.path(box(s * XG - ROG, -ZF - HW, s * XG + ROG, -ZF + HW), *COL["안내"], 1.0, 1.0)
        f.arc_arrow(s * XD, -ZD, ROD + 7.0, 200, 340)
    f.path(LineString(P + P[:1]).buffer(1.2, 8), ROPE_COL, ROPE_COL, 0.5, 1.0)
    f.text(1290, 330, "(그림의 아래쪽이 앞이에요. 두 풀리 모두 앞쪽이 오른쪽으로 가요)", "s", "start", px=True)
    for i, t_ in enumerate((f"꼬치: {CUT_TXT}", "둥근 고무줄(지름 2.5 mm 안팎) 1개", "주황 = 고무줄")):
        f.text(1290, 720 + 26 * i, t_, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1500, 1060)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"frame": (500, 270, 3.4), "bar": (1200, 150, 3.4), "wheel-back": (180, 680, 3.6), "wheel-front": (460, 680, 3.6), "cap": (680, 680, 3.6),
          "guide": (900, 680, 3.6), "drum": (1180, 680, 3.6)}
    names = {"frame": "받침틀", "bar": "앞 가로대", "wheel-back": "가운데 풀리 뒤 반쪽", "wheel-front": "가운데 풀리 앞 반쪽", "cap": "마개", "guide": "안내 풀리", "drum": "수직 축 풀리"}
    for p in PARTS:
        key = p["file"][4:-4]
        m = p["make"]()
        cx, cy, s = at[key]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 30, names[key] + (f" {p['count']}개" if p["count"] > 1 else ""), "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in (b[5] - 0.2, b[2] + 0.3, *((20.0, 40.0) if key == "frame" else ())):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 2, hw, -hh - 2, f"{2 * hw:.0f}", (0, 13))
        g.text(cx, cy + hh * s + 40, f"세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", "s", "middle", px=True)
    K.notes(g, 960, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.", "더 살 것: 둥근 고무줄(지름 2.5 mm 안팎) 55 cm."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    q = front()
    fr = q["틀"].union(q["선반"])
    drums, wheel, guides, bar, rope = q["세로"], q["바퀴"].union(q["마개"]), q["안내"], q["가로대"], q["줄"]
    spin = [(C[0], C[1], ROC + 4, 300, 355)]
    steps = [
        dict(cap=T[0], old=[]),
        dict(cap=T[1], new=[fr], sk=H_PEG),
        dict(cap=T[2], new=[drums], old=[fr], sk_old=H_PEG, arrows=[(-XD, 150, -XD, SHU[1] + 2), (XD, 150, XD, SHU[1] + 2)]),
        dict(cap=T[3], new=[wheel], old=[fr, drums]),
        dict(cap=T[4], new=[bar], old=[fr, drums, wheel]),
        dict(cap=T[5], new=[guides], old=[fr, drums, wheel, bar], text=[(-XG, YG, "꼬치"), (0.0, YG, "꼬치"), (XG, YG, "꼬치")]),
        dict(cap=T[6], new=[rope], old=[fr, drums, wheel, guides, bar]),
        dict(cap=T[7], old=[fr, drums, wheel, guides, bar, rope], spin=spin),
        dict(cap=T[8], old=[fr, drums, wheel, guides, bar, rope], spin=spin),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=400,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S_ = GUIDE["steps"], statics()
    m = movers(ASM)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, at, solid: dict(kind="skewer", len=n, at=at, solid=solid)          # noqa: E731
    return dict(turn=0, view=dict(az=24, el=24), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("frame", S_["받침틀"]), *(sk_(SK_PEG, h, S_[f"틀 꼬치 {h}"]) for h in H_PEG)]),
        dict(text=T[2], add=[pr("drum", m["왼 세로 풀리"]), pr("drum", m["오른 세로 풀리"]), sk_(SK_D, "", S_["왼 세로 꼬치"]), sk_(SK_D, "", S_["오른 세로 꼬치"])]),
        dict(text=T[3], add=[sk_(SK_C, "", S_["가운데 축 꼬치"]), pr("wheel-back", m["돌림 바퀴 뒤"]), pr("wheel-front", m["돌림 바퀴 앞"]), pr("cap", S_["마개"])]),
        dict(text=T[4], add=[pr("bar", S_["앞 가로대"])]),
        dict(text=T[5], add=[pr("guide", m["왼 안내 풀리"]), pr("guide", m["오른 안내 풀리"]), sk_(SK_G, "", S_["왼 안내 꼬치"]), sk_(SK_G, "", S_["오른 안내 꼬치"]), sk_(SK_G, "", S_["가로대 꼬치"])]),
        dict(text=T[6], add=[dict(kind="buy", label="둥근 고무줄", solid=m["줄"])]),
        dict(text=T[7], add=[]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
