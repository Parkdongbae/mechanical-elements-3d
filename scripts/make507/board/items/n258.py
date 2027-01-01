# 258 V홈 풀리 — 출력만으로 만들기
# 앞의 돌림 바퀴를 돌리면 아래 작은 V홈 풀리가 둥근 고무줄로 위의 큰 V홈 풀리를 같은 쪽으로 느리게 돌려요.
# 둥근 줄은 V홈 바닥에 닿지 않고 두 비탈 사이에 쐐기처럼 끼어, 같은 당김으로도 덜 헛돌아요.
# 바닥이 평평한 홈의 큰 풀리로 바꿔 끼워 견줘요. V홈은 뒤 반쪽과 앞 반쪽으로 나눠 뽑아요(비탈이 서포트 없이 위를 보게).
# 원본(src/mm507/models/m258.ts, docs/mm507-sheets/258.md)과 다르게 한 것은 GUIDE.simplify.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 손잡이 각 a(도, 반시계 +)는 작은 풀리 축에서 돌림 바퀴 쪽.
import math
import os
import re
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import Point, Polygon, box
from shapely.ops import unary_union

if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402

NO = 258
NAME = "V홈 풀리"
MODEL = "m258"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_B, H_D = "K12", "K3"                                  # 큰 풀리 축, 작은 풀리 축
B, D = K.hole(H_B), K.hole(H_D)                         # (0, 130), (0, 40)
C = B[1] - D[1]                                         # 두 축 사이 90(원본 1.30)
SC = C / 1.30                                           # 모델 1 단위
H_PEG = ["G2", "I2", "M2", "O2", "G9", "O9", "G15", "K15", "O15"]

# ═════════════════ 치수 ═════════════════
RB, RD = 36.0, 20.5                                     # 큰 풀리, 작은 풀리의 바깥 반지름
VD = 9.0                                                # 홈 깊이(원본 0.182)
ALPHA = math.atan(0.47)                                 # 홈 비탈의 반각(원본 25.3도)
TAN = math.tan(ALPHA)
FLAT = 0.2                                              # 홈 바닥의 반폭
MOUTH = FLAT + VD * TAN                                 # 홈 입구의 반폭
DW = 14.0                                               # 풀리의 폭(원본 0.34)
ZB = 5.0                                                # 풀리 뒷면
Z1 = ZB + DW                                            # 풀리 앞면
ZC = ZB + DW / 2                                        # 줄 가운데 평면이자 두 반쪽이 만나는 면
# 둥근 고무줄의 지름
ROPE_D, ROPE_R = 2.5, (2.0, 3.0)                        # 기준, 뽑기와 가게 차이를 보는 범위
Z_PL = 4.0                                              # 받침틀 판 앞면
RING_R, Z_RING = 10.0, 4.8                              # 풀리 뒤를 받치는 턱
POST = 6.6                                              # 두 기둥의 반지름
BORE = 2 * POST + 0.8                                   # 풀리 구멍 지름(한쪽 틈 0.4)
POST_F, Z_STEP = 8.0, 10.0                              # 기둥 밑동의 굵은 곳과 그 끝(위로 45도 비탈)
CB_R = 10.6                                             # 작은 풀리 마개가 들어앉는 앞쪽 홈의 반지름(바닥은 45도 비탈)
CAP_R, CAP_L, CAP_HOLE = 10.0, 10.0, 8.0
Z_POST_B, CAP0_B = Z1 - 0.2, Z1 + 0.4                       # 큰 풀리: 마개가 앞면 바로 앞
Z_POST_D, CB_Z_D, CAP0_D = 20.8, 21.0, 21.0             # 작은 풀리: 마개가 돌림 바퀴 속
SK_B, SK_D, SK_PEG = 30, 35, 10
# 두 반쪽을 함께 돌게 하는 턱(뒤 반쪽에서 앞으로) 과 그 홈(앞 반쪽)
LUG_R0, LUG_R1, LUG_HALF, LUG_H = BORE / 2, BORE / 2 + 2.1, 35.0, 4.0
LUG_GAP, LUG_AG = 0.2, 1.5                              # 바깥 틈 mm, 옆 틈 도
# 돌림 바퀴(작은 풀리 앞 반쪽과 한 몸): 곧은 테의 앞 끝
R_G = RD
Z_G = 31.2
NOTCH_W, NOTCH_D = 3.0, 3.6                             # 테에 낸 표시 홈의 폭과 깊이(앞 반쪽을 앞뒤로 다 가름)
NAT = (240.0, 260.0)                                    # 묶은 고리의 늘이지 않은 둘레
E_R = (1.0, 3.0)                                        # 고무줄 굳기(뉴턴 / 제곱밀리미터, 단면 전체로 본 값. 가정)
RELAX = 0.7                                             # 걸어 두어 풀림
MU_ROPE = (0.2, 0.3)                                    # 줄과 출력물 사이의 마찰(낮게 본 값)
MU_HI = 1.0                                             # 줄 물림 셈의 높은 마찰
RHO, G9 = 1.24e-3, 9.81e-3


def rope_h(d):
    """지름 d 인 둥근 줄의 가운데가 V 바닥에서 뜨는 높이"""
    return (d / 2 / math.cos(ALPHA) - FLAT) / TAN


RUB, RDB = RB - VD + rope_h(ROPE_D), RD - VD + rope_h(ROPE_D)          # 줄 가운데가 지나는 반지름
BETA = math.asin((RUB - RDB) / C)
WRAP_B, WRAP_D = math.pi + 2 * BETA, math.pi - 2 * BETA
L_ROPE = WRAP_B * RUB + WRAP_D * RDB + 2 * C * math.cos(BETA)
RATIO = RDB / RUB                                       # 큰 풀리 / 작은 풀리
R_FLOOR = RUB - ROPE_D / 2                              # 평평한 바닥 홈의 바닥 반지름(줄 가운데가 V 와 같은 자리)


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=96):
    return K.prism(circ(r, c, n), z0, z1)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def revolve(prof):
    """[(반지름, z)] 옆모습을 z 축 둘레로 돌린 입체"""
    pts = [(0.0, prof[0][1]), *prof, (0.0, prof[-1][1])]
    cs = mf.CrossSection([[(float(r), float(z)) for r, z in pts]], mf.FillRule.NonZero)
    return mf.Manifold.revolve(cs, 192)


def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def tidy(m):
    """아주 가까운 점을 합침(STL 로 저장할 때 새지 않게)"""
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


# ═════════════════ 입체 ═════════════════
def step_solid(r0, r1, za, z0, top):
    """밑은 반지름 r0, za 부터 45도로 줄어 r1 이 되는 둥근 것(z0 부터 top 까지)"""
    return revolve([(r0, z0), (r0, za), (r1, za + (r0 - r1)), (r1, top)])


def bore_back():
    """뒤 반쪽의 구멍: 기둥 밑동에 맞춘 넓은 뒤쪽과 좁은 앞쪽"""
    return step_solid(POST_F + 0.4, BORE / 2, Z_STEP + 0.4, ZB - 1.0, ZC + 1.0)


def mark_boxes(R, angs):
    return unary_union([affinity.rotate(box(R - NOTCH_D, -NOTCH_W / 2, R + 2.0, NOTCH_W / 2), t, origin=(0, 0)) for t in angs])


def big_marks(vee=True):
    """큰 풀리의 표시 홈: V홈 풀리는 하나(위), 평평한 풀리는 둘"""
    return mark_boxes(RB, (90.0,) if vee else (80.0, 100.0))


def holes_xy():
    return [B, D, *(K.hole(h) for h in H_PEG)]


@lru_cache(None)
def frame_outline():
    return box(-40.0, 14.0, 40.0, 166.0).buffer(5.5, 16)


def notch_boxes():
    return [box(-1.0, B[1] + RB + 1.4, 1.0, frame_outline().bounds[3] + 1.0), box(-1.0, D[1] - R_G - 6.0, 1.0, D[1] - R_G - 1.0)]


@lru_cache(None)
def frame_asm():
    m = K.prism(frame_outline(), 0.0, Z_PL)
    for c, top in ((B, Z_POST_B), (D, Z_POST_D)):
        m += cyl(RING_R, Z_PL - 0.01, Z_RING, c) + step_solid(POST_F, POST, Z_STEP, Z_PL - 0.01, top).translate((c[0], c[1], 0))
    for g in notch_boxes():
        m -= K.prism(g, Z_PL - 1.0, Z_PL + 1.0)
    for c in holes_xy():
        m -= cyl(K.FIT_D / 2, -1.0, 45.0, c, 64)
    return m


def prof_back(R, vee=True):
    """뒤 반쪽의 옆모습(바깥쪽만): 뒷면에서 가운데 면까지"""
    if vee:
        rb = R - VD
        return [(R, ZB), (R, ZC - MOUTH), (rb, ZC - FLAT), (rb, ZC)]
    return [(R, ZB), (R, ZC - MOUTH), (R_FLOOR, ZC - MOUTH), (R_FLOOR, ZC)]


def prof_front(R, top, vee=True):
    if vee:
        rb = R - VD
        return [(rb, ZC), (rb, ZC + FLAT), (R, ZC + MOUTH), (R, top)]
    return [(R_FLOOR, ZC), (R_FLOOR, ZC + MOUTH), (R, ZC + MOUTH), (R, top)]


@lru_cache(None)
def big_back(vee=True):
    m = revolve(prof_back(RB, vee)) - bore_back()
    return tidy(m + K.prism(lugs(), ZC - 0.01, ZC + LUG_H - 0.2))


@lru_cache(None)
def big_front(vee=True):
    m = revolve(prof_front(RB, Z1, vee)) - K.prism(big_marks(vee), ZC - 1.0, Z1 + 1.0)
    return tidy(m - cyl(BORE / 2, ZB - 1, Z1 + 3) - K.prism(notches(), ZC - 1.0, ZC + LUG_H))


def flutes():
    return unary_union([circ(1.6, ((R_G + 0.6) * math.cos((i + 0.5) * math.pi / 8), (R_G + 0.6) * math.sin((i + 0.5) * math.pi / 8)), 48) for i in range(16)])


def grip_outline():
    """돌림 바퀴의 둘레(얕은 골 열여섯: 손끝이 안 미끄러지게)"""
    cut = flutes()
    return circ(R_G, n=192).difference(cut).difference(mark_boxes(R_G, (0.0,)))


@lru_cache(None)
def drive_back():
    m = revolve(prof_back(RD)) - bore_back()
    return tidy(m + K.prism(lugs(), ZC - 0.01, ZC + LUG_H - 0.2))


@lru_cache(None)
def drive_front():
    m = revolve(prof_front(RD, Z_G))
    m -= K.prism(flutes(), ZC - 1.0, Z_G + 1.0)        # 골도 앞 반쪽을 앞뒤로 다 가름(뜬 면 없게)
    m -= K.prism(mark_boxes(R_G, (0.0,)), ZC - 1.0, Z_G + 1.0)
    seat = revolve([(BORE / 2 - 0.3, CB_Z_D - (CB_R - BORE / 2) - 0.3), (CB_R, CB_Z_D), (CB_R, Z_G + 3.0)])
    return tidy(m - cyl(BORE / 2, ZB - 1, Z_G + 3) - seat - K.prism(notches(), ZC - 1.0, ZC + LUG_H))


@lru_cache(None)
def cap_solid():
    return cyl(CAP_R, 0.0, CAP_L) - cyl(K.FIT_D / 2, -1.0, CAP_HOLE, n=64)


def sample_outline(vee):
    """홈 견본의 모양(가로 = 풀리의 앞뒤, 세로 = 반지름 방향, 0 = V 바닥)"""
    w, h = DW / 2, VD
    floor = rope_h(ROPE_D) - ROPE_D / 2
    inner = [(MOUTH, h), (FLAT, 0.0), (-FLAT, 0.0), (-MOUTH, h)] if vee else [(MOUTH, h), (MOUTH, floor), (-MOUTH, floor), (-MOUTH, h)]
    return Polygon([(-w, -5.0), (w, -5.0), (w, h), *inner, (-w, h)])


@lru_cache(None)
def sample(vee):
    g = sample_outline(vee)
    if not vee:                                          # 두 견본을 가르는 표시: 평평한 쪽은 구멍 하나
        g = g.difference(circ(1.0, (0.0, -1.8), 32))
    return K.prism(g, 0.0, 6.0)


def rope_line(d=ROPE_D):
    """줄 가운데가 지나는 닫힌 선"""
    rub, rdb = RB - VD + rope_h(d), RD - VD + rope_h(d)
    return unary_union([circ(rub, B, 384), circ(rdb, D, 192)]).convex_hull.exterior


@lru_cache(None)
def rope_solid(dr=-0.04):
    line = rope_line()
    n = int(line.length / 1.5)
    ball = mf.Manifold.sphere(ROPE_D / 2 + dr, 16)
    pts = [line.interpolate(i / n, normalized=True) for i in range(n)]
    seg = [mf.Manifold.batch_hull([ball.translate((p.x, p.y, ZC)), ball.translate((q.x, q.y, ZC))]) for p, q in zip(pts, pts[1:] + pts[:1])]
    return mf.Manifold.batch_boolean(seg, mf.OpType.Add)


@lru_cache(None)
def statics():
    holes = unary_union([K.fit_hole(*c) for c in holes_xy()])
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(holes), -K.BOARD_T, 0),
         "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "받침틀": frame_asm(),
         "큰 축 꼬치": sk(B, -K.BOARD_T, -K.BOARD_T + SK_B), "작은 축 꼬치": sk(D, -K.BOARD_T, -K.BOARD_T + SK_D),
         "큰 풀리 마개": cap_solid().translate((B[0], B[1], CAP0_B)), "작은 풀리 마개": cap_solid().translate((D[0], D[1], CAP0_D))}
    for h in H_PEG:
        d[f"틀 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_PEG)
    return d


def put(m, c, a):
    return m.rotate((0, 0, a)).translate((c[0], c[1], 0))


def movers(a, vee=True):
    return {"큰 풀리 뒤": put(big_back(vee), B, a * RATIO), "큰 풀리 앞": put(big_front(vee), B, a * RATIO),
            "작은 풀리 뒤": put(drive_back(), D, a), "작은 풀리 앞": put(drive_front(), D, a), "줄": rope_solid()}


POSES = [float(v) for v in range(0, 360, 6)]
ASM = -90.0                                             # 조립 그림의 자세(돌림 바퀴의 표시가 아래)


# ═════════════════ 부품, 꼬치 표 ═════════════════
_BACK = "평평한 뒷면을 바닥에 놓고 비탈과 턱 둘이 위를 보게 뽑아요(서포트 없이). 벽 4겹, 층 높이 0.12 mm 로 곱게"
_FRONT = "앞면을 바닥에 놓고 비탈이 위를 보게 뽑아요(서포트 없이). 벽 4겹, 층 높이 0.12 mm"


def front_print(m):
    """앞 반쪽: 테의 앞 평면을 아래로"""
    return flat_make(m.rotate((180, 0, 0)))


PARTS = [
    dict(file="258-frame.stl", label="받침틀(넓은 판 + 축 기둥 둘, 한 몸)", count=1, make=lambda: flat_make(frame_asm()),
         pose="평평한 뒷면을 바닥에 놓고 기둥 둘이 위로 서게 뽑아요(서포트 없이). 벽 4겹"),
    dict(file="258-big-back.stl", label="큰 V홈 풀리 뒤 반쪽", count=1, make=lambda: flat_make(big_back()), pose=_BACK),
    dict(file="258-big-front.stl", label="큰 V홈 풀리 앞 반쪽(테에 표시 홈 하나)", count=1, make=lambda: front_print(big_front()), pose=_FRONT),
    dict(file="258-flat-back.stl", label="평평한 바닥 홈 풀리 뒤 반쪽(견줌용)", count=1, make=lambda: flat_make(big_back(False)),
         pose="평평한 뒷면을 바닥에 놓고 턱 둘이 위를 보게 뽑아요(서포트 없이). 벽 4겹"),
    dict(file="258-flat-front.stl", label="평평한 바닥 홈 풀리 앞 반쪽(견줌용, 표시 홈 둘)", count=1, make=lambda: front_print(big_front(False)),
         pose="앞면을 바닥에 놓고 뽑아요(서포트 없이). 벽 4겹"),
    dict(file="258-drive-back.stl", label="작은 V홈 풀리 뒤 반쪽", count=1, make=lambda: flat_make(drive_back()), pose=_BACK),
    dict(file="258-drive-front.stl", label="작은 V홈 풀리 앞 반쪽(돌림 바퀴와 한 몸)", count=1,
         make=lambda: front_print(drive_front()), pose="돌림 바퀴의 앞면을 바닥에 놓고 비탈이 위를 보게 뽑아요(서포트 없이). 벽 4겹, 밝은 색"),
    dict(file="258-cap.stl", label="마개", count=2, make=lambda: flat_make(cap_solid().rotate((180, 0, 0))), pose="막힌 앞면을 바닥에 놓고 뽑아요"),
    dict(file="258-sample-v.stl", label="V홈 견본(테를 잘라 본 모양)", count=1, make=lambda: flat_make(sample(True)), pose="눕혀서 뽑아요"),
    dict(file="258-sample-flat.stl", label="평평한 홈 견본(작은 구멍 하나)", count=1, make=lambda: flat_make(sample(False)), pose="눕혀서 뽑아요"),
]
SKEWERS = [
    dict(len=SK_D, count=1, use="작은 풀리의 축(아래 기둥 속)", at=[H_D]),
    dict(len=SK_B, count=1, use="큰 풀리의 축(위 기둥 속)", at=[H_B]),
    dict(len=SK_PEG, count=len(H_PEG), use="받침틀을 뒤판에", at=list(H_PEG)),
]
RINGS = {2: 0}
BUY = [("둥근 고무줄(고무 끈, 지름 2.5 mm 안팎, 3 mm 까지). 길이 32 cm 를 잘라 둘레 25 cm 고리로 묶어요", "1개(여벌 1개)")]


def _by_len():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return by


CUT_TXT = ", ".join(f"{n} mm {c}개" for n, c in sorted(_by_len().items(), reverse=True))


# ═════════════════ 줄과 힘 ═════════════════
def tension(nat, e, d, extra=0.0):
    """고무줄 한 가닥의 당김(뉴턴). 늘인 비 v 에서 응력 E/3 (v 빼기 1/v^2)"""
    v = (L_ROPE + extra) / nat
    return math.pi * d * d / 4 * e / 3 * (v - 1 / v ** 2)


def tensions(extra=0.0):
    """(가장 약한 당김: 지름 2.5, 긴 고리, 무른 줄, 풀림 / 가장 센 당김: 지름 3, 짧은 고리, 굳은 줄)"""
    return (RELAX * tension(NAT[1], E_R[0], ROPE_D), tension(NAT[0], E_R[1], ROPE_R[1], extra))


def mu_v(mu):
    return mu / math.sin(ALPHA)


def slip_limit(T, mu, vee_big=True):
    """작은 풀리와 큰 풀리 가운데 먼저 미끄러지는 곳의 두 가닥 당김 차"""
    big = X.belt_grip(T, math.degrees(WRAP_B), mu_v(mu) if vee_big else mu)
    return min(big, X.belt_grip(T, math.degrees(WRAP_D), mu_v(mu)))


def big_drag(T, mu, vee=True):
    """큰 풀리를 돌리는 데 드는 돌림힘(N mm): 줄 두 가닥과 무게가 기둥을 누르는 마찰 + 턱에 닿는 앞뒤 마찰"""
    w = (big_back(vee).volume() + big_front(vee).volume()) * RHO * G9          # 속이 꽉 찼다고 본 무게
    return mu * ((2 * T * math.cos(BETA) + w) * BORE / 2 + 0.3 * w * 8.0)


def drive_drag(T, mu):
    w = 30.0 * G9
    return mu * ((2 * T * math.cos(BETA) + w) * BORE / 2 + 0.3 * w * 8.0)


def hand_force(mu):
    T = tensions()[1]
    return (drive_drag(T, mu) + big_drag(T, mu) * RATIO) / R_G


def nip_force():
    """줄이 감겨 드는 자리에 낀 손가락이 받는 힘의 윗값(N): 손가락 때문에 줄이 16 mm 더 늘고, 작은 풀리(V홈)에서 미끄러지기 직전까지 팽팽한 가닥이 당긴다고 보고, 두 가닥이 모두 걸린다고 봄"""
    T = tensions(16.0)[1]
    tight = T + X.belt_grip(T, math.degrees(WRAP_D), mu_v(MU_HI)) / 2
    return 2 * tight, T, tight


def post_bend(F):
    """당김 F 로 기둥이 휘는 양(가는 곳 굵기로 처음부터 끝까지 셈한 윗값)"""
    I = math.pi * (POST ** 4 - (K.FIT_D / 2) ** 4) / 4
    return F * (ZC - Z_PL) ** 3 / (3 * 2000.0 * I)


def stress_rows():
    """풀리를 옆으로 미는 힘은 기둥 뿌리에 「힘 × 뿌리에서의 높이」로 걸림"""
    H = X.HOLD
    T2 = 2 * tensions()[1] * math.cos(BETA)
    belt = T2 * (ZC - Z_PL)
    post = lambda M: X.post_stress(M, POST, K.FIT_D / 2)                        # noqa: E731
    lug_area = 2 * math.radians(2 * LUG_HALF) * (LUG_R0 + LUG_R1) / 2 * (LUG_R1 - LUG_R0)
    root = lambda M: X.post_stress(M, POST_F, K.FIT_D / 2)                      # noqa: E731
    step = Z_STEP + POST_F - POST
    neck = lambda top: post(H * (top - step) + max(0.0, T2 * (ZC - step)))       # noqa: E731
    return [(f"위 기둥 뿌리(큰 풀리 마개 앞 끝을 옆으로 50 뉴턴, 줄 당김 {T2:.0f} 뉴턴이 함께)", root(H * (CAP0_B + CAP_L - Z_PL) + belt), X.LIM_X),
            ("아래 기둥 뿌리(돌림 바퀴 앞 끝을 옆으로 50 뉴턴, 줄 당김이 함께)", root(H * (Z_G - Z_PL) + belt), X.LIM_X),
            ("아래 기둥 뿌리(작은 마개 앞 끝을 옆으로 50 뉴턴, 줄 당김이 함께)", root(H * (CAP0_D + CAP_L - Z_PL) + belt), X.LIM_X),
            ("아래 기둥이 가늘어지는 곳(작은 마개 앞 끝이나 돌림 바퀴 앞 끝 50 뉴턴)", neck(max(CAP0_D + CAP_L, Z_G)), X.LIM_X),
            ("두 반쪽을 잇는 턱 뿌리(한쪽 반을 잡고 테를 50 뉴턴으로 비틂)", H * R_G / ((LUG_R0 + LUG_R1) / 2) / (lug_area / 2) / 2, X.LIM_X),
            ("받침틀 판(두 기둥 사이를 줄이 당겨 휘는 힘)", T2 * (ZC - Z_PL / 2) / X.slab(70.0, Z_PL), X.LIM_P)]


def pull():
    pegs = holes_xy()
    ang = np.arange(0, 2 * math.pi, math.pi / 6)
    grip_ = [(D[0] + R_G * math.cos(a), D[1] + R_G * math.sin(a), Z_G) for a in ang]
    rim = [(B[0] + RB * math.cos(a), B[1] + RB * math.sin(a), Z1) for a in ang]
    return X.anchor_pull(frame_outline(), pegs, {"돌림 바퀴": grip_, "큰 풀리 테": rim, "큰 풀리 마개": [(B[0], B[1], CAP0_B + CAP_L)]})


# ═════════════════ 끼임 ═════════════════
def pinch_bodies(e):
    """손가락이 만나는 것 모두(줄은 휘어서 따로 셈). 틀 꼬치는 끝이 판 앞면과 같아 받침틀 판과 한 덩어리"""
    fat = lambda g: g.buffer(e, 16) if e else g                                 # noqa: E731
    base = unary_union([frame_outline(), *(circ(K.SKEWER_D / 2, K.hole(h)) for h in H_PEG)])
    d = {"큰 풀리": ("B", fat(circ(RB, n=256).difference(big_marks())), Z1),
         "작은 풀리": ("D", fat(circ(RD, n=192)), Z1),
         "돌림 바퀴": ("D", fat(grip_outline().difference(circ(CB_R))), Z_G),
         "받침틀 판": ("fix", fat(base), Z_PL),
         "뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
         "바닥판": ("fix", fat(box(K.BOARD_X[0], 0.0, K.BOARD_X[1], K.BASE_TOP)), 63.0)}
    for nm, c, top, z0, L in (("큰", B, Z_POST_B, CAP0_B, SK_B), ("작은", D, Z_POST_D, CAP0_D, SK_D)):
        d[f"{nm} 턱"] = ("fix", fat(circ(RING_R, c)), Z_RING)
        d[f"{nm} 기둥"] = ("fix", fat(circ(POST, c)), top)
        d[f"{nm} 기둥 밑동"] = ("fix", fat(circ(POST_F, c)), Z_STEP + POST_F - POST)
        d[f"{nm} 마개"] = ("fix", fat(circ(CAP_R, c)), z0 + CAP_L)
        d[f"{nm} 축 꼬치"] = ("fix", fat(circ(K.SKEWER_D / 2, c)), -K.BOARD_T + L)
    return d


def paths():
    def hand(a, e):
        return {"D": (a, D), "B": (0.0, B)}

    def rim(a, e):
        return {"D": (0.0, D), "B": (a, B)}
    why = "두 풀리는 꼬치 둘레에서 제자리로 돌 뿐이라 물려 푸는 자리가 없음"
    return [X.Path("돌림 바퀴 한 바퀴", hand, 0.0, 360.0, "loop", same=why),
            X.Path("큰 풀리를 손으로 잡고 한 바퀴", rim, 0.0, 360.0, "loop", same=why)]


def plays():
    g = 0.4
    four = [(0.0, g, 0.0), (0.0, -g, 0.0), (0.0, 0.0, g), (0.0, 0.0, -g)]
    return {"B": four, "D": four}


def finger_solids(path, a, e):
    a_big, a_drv = (a, 0.0) if path.startswith("큰") else (0.0, a)
    return [*statics().values(), put(big_back(), B, a_big), put(big_front(), B, a_big), put(drive_back(), D, a_drv), put(drive_front(), D, a_drv)]


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, paths(), plays=plays(), rules=True, confirm=X.no_finger(finger_solids))


# ═════════════════ 검사 ═════════════════
def seen():
    eye = X.model_eye((3.3, 2.5, 1.6), (0.0, 1.7, 0.2), ((B[0] + D[0]) / 2, (B[1] + D[1]) / 2, ZC), SC)

    def ring_pts(a):
        line, out = rope_line(), []
        for t in np.linspace(0, 1, 90):                   # 줄의 겉면 가운데 눈 쪽을 본 점
            p = line.interpolate(t, normalized=True)
            c = np.array([p.x, p.y, ZC])
            u = np.array(eye) - c
            out.append(c + (ROPE_D / 2 + 0.06) * u / np.linalg.norm(u))
        return out

    def beside(c, R, a, z):
        """표시 홈 양옆의 앞면 점"""
        t = a * DEG
        u, v = np.array([math.cos(t), math.sin(t)]), np.array([-math.sin(t), math.cos(t)])
        return [np.array([*(np.array(c) + r * u + q * v), z + 0.05]) for r in np.linspace(R - NOTCH_D + 0.3, R - 1.4, 5) for q in (-NOTCH_W / 2 - 0.5, NOTCH_W / 2 + 0.5)]

    def solids(a):
        return [m for n, m in {**statics(), **movers(a)}.items() if n not in ("뒤판", "바닥판", "줄")]
    return X.seen({"둥근 줄": ring_pts, "돌림 바퀴의 표시 홈": lambda a: beside(D, R_G, a, Z_G), "큰 풀리의 표시 홈": lambda a: beside(B, RB, a * RATIO + 90.0, Z1)},
                  solids, [float(v) for v in range(0, 360, 60)], eye)


def wedge(d, e):
    """홈 옆면이 가로로 e 만큼 넓게(음수면 좁게) 뽑히고 줄 지름이 d 일 때: (줄 가운데 높이, 줄 밑과 홈 바닥의 틈, 닿는 점 높이, 줄 꼭대기에서 테까지)"""
    flat = FLAT + e
    h = (d / 2 / math.cos(ALPHA) - flat) / TAN
    floor = max(0.0, -flat) / TAN
    return h, h - d / 2 - floor, h - d / 2 * math.sin(ALPHA), VD - h - d / 2


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    rows.add("자리: 축과 꼬치가 뒤판 구멍에, 구멍 둘레 살 2 mm 이상, 두 풀리가 받침틀 판 테 안, 바닥판 아래로 내려가는 것 없음",
             all(K.name_of(*K.hole(h)) == h for h in (H_B, H_D, *H_PEG))
             and all(frame_outline().buffer(0.01).contains(circ(K.FIT_D / 2 + K.MIN_WALL, c)) for c in holes_xy())
             and frame_outline().contains(circ(RB, B)) and frame_outline().bounds[1] >= K.BASE_TOP and D[1] - R_G > K.BASE_TOP + 10.0
             and C - RB - R_G >= 16.0 and frame_outline().bounds[3] <= K.BOARD_Y[1],
             f"축 {H_B}, {H_D}, 틀 꼬치 {', '.join(H_PEG)}. 받침틀 아래 끝 {frame_outline().bounds[1]:.1f}(바닥판 윗면 {K.BASE_TOP:g}), 두 풀리 테 사이 {C - RB - R_G:.1f} mm, 돌림 바퀴와 바닥판 사이 {D[1] - R_G - K.BASE_TOP:.1f} mm(손가락 끼임은 아래 공통 셈으로 봄)")
    rows.add("요점: 작은 풀리가 돌면 둥근 줄이 큰 풀리를 같은 쪽으로 반지름 비만큼 느리게 돌림(엇걸지 않은 줄)",
             abs(RATIO - 0.468) < 0.015,
             f"큰 풀리 지름 {2 * RB:.1f}, 작은 풀리 {2 * RD:.1f}(줄 가운데 반지름 {RUB:.2f}, {RDB:.2f}). 비 {RATIO:.3f}(원본 0.468). "
             f"감긴 각 큰 풀리 {math.degrees(WRAP_B):.1f}도, 작은 풀리 {math.degrees(WRAP_D):.1f}도(원본 206.7, 153.3). 걸린 줄 길이 {L_ROPE:.0f}, 늘인 비 {L_ROPE / NAT[1]:.2f}에서 {L_ROPE / NAT[0]:.2f}")
    got = {(d, e): wedge(d, e) for d in (ROPE_R[0], ROPE_D, ROPE_R[1]) for e in (-0.3, 0.0, 0.3)}
    touch = rope_solid(0.08) ^ (big_back() + big_front()).translate((B[0], B[1], 0))
    free = rope_solid(-0.04) ^ (big_back() + big_front()).translate((B[0], B[1], 0))
    rows.add("쐐기: 둥근 줄(지름 2에서 3)이 홈 바닥에 닿지 않고 두 비탈에만 닿으며 테 밖으로 안 나옴(홈 옆면이 0.3 mm 넓거나 좁게 뽑혀도)",
             all(g > 0.2 and c > 0.2 and top > 1.0 for h, g, c, top in got.values()) and touch.volume() > 0.05 and free.volume() < 0.01,
             f"비탈 반각 {math.degrees(ALPHA):.1f}도, 깊이 {VD:g}, 입구 폭 {2 * MOUTH:.1f}, 바닥 폭 {2 * FLAT:g}. 줄 밑과 바닥의 틈 {min(v[1] for v in got.values()):.2f}에서 {max(v[1] for v in got.values()):.2f}, "
             f"닿는 점은 바닥에서 {min(v[2] for v in got.values()):.2f} 이상 위, 줄 위로 남는 깊이 {min(v[3] for v in got.values()):.1f} 이상. 실제 입체: 줄을 0.08 굵게 하면 겹침 {touch.volume():.2f}(비탈에 붙어 있음), 0.04 가늘게 하면 {free.volume():.4f}. "
             f"지름 2와 3의 줄은 반지름 비가 {(RD - VD + rope_h(2.0)) / (RB - VD + rope_h(2.0)):.3f}, {(RD - VD + rope_h(3.0)) / (RB - VD + rope_h(3.0)):.3f}")
    lo, hi = tensions()
    need = {v: max(big_drag(lo, mu, v) for mu in (0.5, 0.77)) / RUB for v in (True, False)}
    k3, k2 = (slip_limit(lo, m) / need[True] for m in (0.3, 0.2))
    rows.add("줄이 헛돌지 않음: 가장 약한 당김에 줄 마찰 0.3 이면 잡는 힘이 필요한 힘의 1.5배 이상, 0.2 이면 1.2배 이상(기둥 마찰 0.77)", k3 >= 1.5 and k2 >= 1.2,
             f"한 가닥 당김 {lo:.2f}에서 {hi:.2f} 뉴턴(지름 2.5, 고무 굳기 {E_R[0]:g}에서 {E_R[1]:g}로 잡은 가정), V홈에서 잡는 당김 차: 마찰 0.3 에서 {slip_limit(lo, 0.3):.2f}, 0.2 에서 {slip_limit(lo, 0.2):.2f}. "
             f"큰 풀리를 돌리는 데 필요한 당김 차 {need[True]:.2f} 뉴턴, {k3:.2f}배와 {k2:.2f}배")
    r = {m: slip_limit(lo, m) / slip_limit(lo, m, False) for m in MU_ROPE}
    tq = {m: (slip_limit(lo, m) * RUB, slip_limit(lo, m, False) * RUB) for m in MU_ROPE}
    rows.add("V홈이 덜 헛돔: 큰 풀리만 평평한 바닥 홈으로 바꾸면 헛돌기 시작하는 짐이 V홈의 1 나누기 1.4 아래", min(r.values()) >= 1.4,
             f"V홈의 겉보기 마찰 = 마찰 나누기 sin(반각) = 마찰의 {1 / math.sin(ALPHA):.2f}배(256 평 풀리는 마찰 그대로). 헛돌기 시작하는 큰 풀리의 돌림힘(가장 약한 당김): "
             + ", ".join(f"마찰 {m:g} 에서 V홈 {v:.1f}, 평평한 바닥 {f_:.1f} 뉴턴 밀리미터({r[m]:.2f}배)" for m, (v, f_) in tq.items())
             + f". 평평한 큰 풀리도 짐이 없으면 돎(마찰 0.3 에서 {slip_limit(lo, 0.3, False) / need[False]:.2f}배, 0.2 에서는 {slip_limit(lo, 0.2, False) / need[False]:.2f}배). 작은 풀리까지 평평하면 차이는 더 큼")
    hf = {m: hand_force(m) for m in X.MUS}
    rows.add("손 힘: 돌림 바퀴를 돌리는 힘이 마찰 0.77 에서도 6.67 뉴턴 아래(가장 센 줄 당김)", hf[0.77] <= X.HAND_LIM,
             ", ".join(f"마찰 {m:g} 에서 {v:.2f}" for m, v in hf.items()) + " 뉴턴")
    F, T_fin, tight = nip_force()
    rows.add(f"줄이 풀리로 감겨 드는 자리: 손가락 힘 윗값이 {X.PINCH_LIM:.1f} 뉴턴 아래(줄은 휘어서 굳은 몸으로 셈하지 않고 당김으로 셈)", F <= X.PINCH_LIM,
             f"손가락만큼(16 mm) 더 늘어난 가장 센 당김 {T_fin:.1f}, V홈 겉보기 마찰 {mu_v(MU_HI):.2f}(마찰 {MU_HI:g})로 미끄러지기 직전의 팽팽한 가닥 {tight:.1f}, 두 가닥이 다 눌러도 {F:.1f} 뉴턴. "
             f"마찰이 끝없이 커서 안 미끄러진다고 보면 {4 * T_fin:.1f} 뉴턴. 걸린 줄은 테에서 {RB - RUB - ROPE_D / 2:.1f} mm 안쪽이라 홈 속 줄에는 손가락이 잘 닿지 않음(셈에서는 빼지 않음)")
    T2 = 2 * hi * math.cos(BETA)
    axial = hi * WRAP_B / (2 * TAN)
    rows.add("줄 당김에 축이 휘지 않고 두 반쪽이 벌어지지 않음: 기둥 끝 밀림 0.05 mm 아래, 반쪽은 턱 링과 마개 사이에 갇힘", post_bend(T2) < 0.05,
             f"줄 두 가닥 {T2:.1f} 뉴턴에 {post_bend(T2):.4f} mm. 쐐기가 반쪽을 앞뒤로 벌리는 힘은 큰 풀리에서 가장 세게 {axial:.0f} 뉴턴: 뒤 반쪽은 받침 턱(틈 {ZB - Z_RING:.1f}), 앞 반쪽은 마개(큰 풀리 틈 {CAP0_B - Z1:.1f}, 작은 풀리 0.6)가 막고, 마개는 꼬치에 끼운 마찰로만 버팀")
    rows.add("마개를 앞으로 당기는 50 뉴턴(셈해 적기만 함)", True,
             f"마개는 지름 {K.SKEWER_D:g} 꼬치에 {-K.BOARD_T + SK_B - CAP0_B:.1f}, {-K.BOARD_T + SK_D - CAP0_D:.1f} mm 눌러 끼운 마찰로만 버티고, 꼬치도 뒤판 6 mm 에 끼운 마찰로만 버팀. 50 뉴턴으로 당기면 빠질 수 있고 그 힘은 셈하지 못함(뽑아서 확인). 빠져도 부러지는 것은 없고 다시 끼움")
    J_, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 4))
    rows.pinch(nip().merge([J_[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임(줄은 위 줄): 두 풀리, 돌림 바퀴, 받침틀 판(틀 꼬치 합침), 턱, 기둥, 마개, 축 꼬치, 뒤판, 바닥판")
    rows.add("돌림 바퀴를 양옆에서 손끝으로 쥘 자리가 줄보다 앞에 있고 큰 풀리와 떨어짐", Z_G - Z1 >= 10.0 and C - RB - R_G >= 16.0,
             f"작은 풀리 앞면에서 {Z_G - Z1:.1f} mm 앞으로 나온 테, 큰 풀리까지 {C - RB - R_G:.1f} mm(지름 16 손가락이 들어감). 둥근 바퀴라 핀 손잡이의 13.2 mm 셈은 하지 않음")
    rows.stress(stress_rows(), note="잡고 누르거나 미는 힘은 모두 50 뉴턴. 드러난 마개도 셈")
    rows.pegs(pull(), len(holes_xy()))
    res = [X.overlap(statics(), lambda a: movers(a), POSES),
           X.overlap(statics(), lambda a: movers(a, False), POSES[::5])]
    v, who, _ = max(res, key=lambda q: q[0])
    rows.add("실제 입체끼리 겹침 0(V홈 풀리와 평평한 풀리, 줄까지)", v <= X.TOL_V, f"겹침 최대 {v:.4f} 세제곱 mm{('(' + who + ')') if v > 1e-6 else ''}")
    S_, m = statics(), movers(ASM)
    big, drv = m["큰 풀리 뒤"] + m["큰 풀리 앞"], m["작은 풀리 뒤"] + m["작은 풀리 앞"]
    stop = {"큰 풀리 앞": X.first_stop(big, [S_["큰 풀리 마개"]], (0, 0, 1)), "큰 풀리 뒤": X.first_stop(big, [S_["받침틀"]], (0, 0, -1)),
            "작은 풀리 앞": X.first_stop(drv, [S_["작은 풀리 마개"]], (0, 0, 1)), "작은 풀리 뒤": X.first_stop(drv, [S_["받침틀"]], (0, 0, -1))}
    rows.add("안 빠짐: 마개와 받침 턱이 앞뒤를 막음(0.05 mm 씩 옮겨 봄)", all(w_ > 0.02 and t < 1.0 for t, w_ in stop.values()),
             ", ".join(f"{k} {t:.2f} mm" for k, (t, w_) in stop.items()) + ". 마개는 꼬치에 끼운 마찰로 버팀")
    z = (0, 0, 1)
    order = [("받침틀", S_["받침틀"], z, 30), *((f"틀 꼬치 {h}", S_[f"틀 꼬치 {h}"], z, 30) for h in H_PEG),
             ("큰 축 꼬치", S_["큰 축 꼬치"], z, 40), ("작은 축 꼬치", S_["작은 축 꼬치"], z, 50),
             ("큰 풀리 뒤", m["큰 풀리 뒤"], z, 40), ("큰 풀리 앞", m["큰 풀리 앞"], z, 30), ("큰 풀리 마개", S_["큰 풀리 마개"], z, 20),
             ("작은 풀리 뒤", m["작은 풀리 뒤"], z, 50), ("작은 풀리 앞", m["작은 풀리 앞"], z, 45), ("작은 풀리 마개", S_["작은 풀리 마개"], z, 45)]
    od = X.assembly([S_["뒤판"], S_["바닥판"]], order)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 앞에서 끼울 때 걸리는 데 없음(고무줄은 늘려 테를 넘겨 마지막에 걺)", bad_[1] <= X.TOL_V,
             f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    ok_len = all(s_["len"] % 5 == 0 for s_ in SKEWERS) and -K.BOARD_T + SK_PEG <= Z_PL + 1e-6 and all(
        z0 + 4.0 <= -K.BOARD_T + L <= z0 + CAP_HOLE + 1e-6 and CAP_L - CAP_HOLE >= 2.0 for z0, L in ((CAP0_B, SK_B), (CAP0_D, SK_D)))
    rows.add("꼬치 길이 5 mm 단위, 마개에 4 mm 넘게 물리고 끝이 마개 속, 틀 꼬치는 판 앞면과 같은 높이", ok_len,
             f"{CUT_TXT}. 마개에 물린 길이 큰 쪽 {-K.BOARD_T + SK_B - CAP0_B:.1f}, 작은 쪽 {-K.BOARD_T + SK_D - CAP0_D:.1f}, 틀 꼬치 앞 끝 {-K.BOARD_T + SK_PEG:g}")
    cut = sorted((int(p_), int(c_)) for p_, c_ in re.findall(r"(\d+) mm (\d+)개", T[0].split("예요")[0]))
    used_by = {}
    for t_ in T[1:]:
        for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            used_by[int(x_)] = used_by.get(int(x_), 0) + int(y_)
    used_ = sorted(used_by.items())
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p_["label"] + " " + p_["pose"] for p_ in PARTS] + [c_["use"] for c_ in SKEWERS] + [b_[0] for b_ in BUY]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not bad and cut == used_ == sorted(_by_len().items()) and 5 <= len(T) <= 9 and named == {H_B, H_D, *H_PEG}
    rows.add("학생 글: 기호와 어려운 말 없음, 꼬치 길이와 개수, 구멍 이름이 표와 같음", ok, "맞음" if ok else f"틀림 {bad} {cut} {used_} {named}")
    rows.build(cpu)
    return rows.rows


GUIDE = dict(
    principle="작은 풀리 앞의 돌림 바퀴를 돌리면 둥근 고무줄이 따라 움직이며 위의 큰 풀리를 같은 쪽으로 돌려요. 큰 풀리는 둘레가 길어서 천천히 돌아요. 작은 풀리가 두 바퀴 남짓 돌 때 큰 풀리는 한 바퀴예요. "
              "두 풀리의 테에는 V자 홈이 있어요. 둥근 줄은 홈 바닥까지 내려가지 못하고 비스듬한 두 벽 사이에 쐐기처럼 끼어요. "
              "그래서 줄이 당기는 힘은 그대로여도 벽이 줄을 더 세게 눌러, 바닥이 평평한 홈보다 잘 헛돌지 않아요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 둥근 고무줄은 32 cm 를 잘라 둘레가 25 cm 인 고리가 되게 작고 단단하게 묶어요.",
        f"받침틀을 뒤판에 대요. {SK_PEG} mm 꼬치 9개를 {', '.join(H_PEG)} 구멍에 끝까지 꽂아요. 끝이 판보다 튀어나오면 사포로 갈아요.",
        f"{SK_B} mm 꼬치 1개를 위 기둥 속으로 {H_B} 구멍에, {SK_D} mm 꼬치 1개를 아래 기둥 속으로 {H_D} 구멍에 뒤판 뒷면까지 꽂아요.",
        "큰 V홈 풀리의 뒤 반쪽을 위 기둥에 턱이 앞을 보게 끼우고, 앞 반쪽(테의 표시 홈 하나)을 턱에 맞춰 덮어요. 마개를 꼬치 끝에 눌러 끼워요. 표시 홈은 펜으로 칠해 두면 잘 보여요.",
        "작은 V홈 풀리도 뒤 반쪽, 돌림 바퀴가 달린 앞 반쪽 차례로 아래 기둥에 끼우고 마개를 바퀴 속에 눌러 끼워요.",
        "고무줄 고리를 큰 풀리의 V홈에 걸고, 아래로 늘려 작은 풀리의 테를 넘겨 V홈에 넣어요. 손가락을 줄 밑에 두지 않아요.",
        "돌림 바퀴를 돌려요. 큰 풀리의 표시 홈이 위의 눈금에 다시 올 때까지 돌림 바퀴의 표시 홈이 아래 눈금을 몇 번 지나는지 세어요. 두 홈 견본에 고무줄 한 토막을 올려놓고 줄이 어디에 닿는지 옆에서 들여다봐요.",
        "돌림 바퀴를 돌리면서 큰 풀리의 앞면에 손끝을 살짝 대어 조금씩 세게 막아요. 어느 만큼 막아야 줄이 헛돌기 시작하는지 손끝으로 느껴요.",
        "고무줄과 마개를 빼고 큰 풀리를 평평한 바닥 홈 풀리(표시 홈 둘)로 바꿔 끼워요. 같은 고무줄을 걸고 똑같이 막아 보고 V홈과 견줘요.",
    ],
    ask=["돌림 바퀴를 반시계로 돌리면 큰 풀리는 어느 쪽으로 돌까요? 큰 풀리가 한 바퀴 도는 동안 작은 풀리는 몇 바퀴 돌까요?",
         "견본에 올려놓은 줄은 V홈과 평평한 홈에서 각각 몇 군데에 닿나요? 바닥에 닿나요?",
         "같은 고무줄인데 왜 V홈 풀리를 막을 때 손끝에 힘이 더 들까요?"],
    simplify=[
        "3D 모델은 저절로 돌지만, 여기서는 작은 풀리 앞에 붙인 돌림 바퀴를 손으로 돌려요.",
        "V홈의 비탈이 서포트 없이 뽑히도록 풀리를 홈 바닥에서 뒤 반쪽과 앞 반쪽으로 나눴어요. 턱이 맞물려 함께 돌아요.",
        "3D 모델의 잘라 낸 단면은 풀리에 만들지 않고, 테를 잘라 본 모양의 작은 견본 두 개로 대신해요.",
        "견줘 보려고 바닥이 평평한 홈의 큰 풀리를 하나 더 뽑아요. 책에는 없는 부품이에요.",
        "둥근 줄 대신 둥근 고무줄 고리를 써요. 그래서 3D 모델에는 없는 매듭이 하나 있어요.",
        "홈의 크기와 비탈은 3D 모델에 가깝게 했지만 줄은 더 가늘어요. 풀리 크기는 뽑기와 받침에 맞게 조금 바꿨어요.",
    ],
    note="부품은 모두 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑아요. 벽 4겹, 채움(속을 채우는 정도) 15퍼센트로 해요. 돌아가는 고무줄과 풀리 사이에는 손가락을 넣지 않아요. "
         "고무줄은 사람에게 겨누지 않고, 쓰지 않을 때는 벗겨 둬요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 그림 ═════════════════
COL = {"틀": ("#e9d9bd", "#a08660"), "큰": ("#7fb2dd", "#1f4a7a"), "평": ("#b7d9b0", "#3c7a32"), "작": ("#f2cd8a", "#8a5a14"), "마개": ("#cbd5e1", "#475569")}
ROPE_COL = "#c2410c"


def front(a, vee=True):
    """앞에서 본 모양(세계 좌표)"""
    holes = unary_union([K.fit_hole(*c) for c in holes_xy()])
    at = lambda g, t, c: affinity.translate(affinity.rotate(g, t, origin=(0, 0)), *c)          # noqa: E731
    line = rope_line()
    cut = lambda R, g: g.intersection(circ(R, n=256))                          # noqa: E731
    return {"틀": frame_outline().difference(holes),
            "큰": circ(RB, B, 256).difference(at(big_marks(vee), a * RATIO, B)), "표시": at(cut(RB, big_marks(vee)), a * RATIO, B),
            "작": at(grip_outline().difference(circ(CB_R)), a, D), "작표시": at(cut(R_G, mark_boxes(R_G, (0.0,))), a, D),
            "줄": line.buffer(ROPE_D / 2, 8), "마개B": circ(CAP_R, B), "마개D": circ(CAP_R, D)}


def draw_assembly():
    f = K.Fig(1600, 900)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "돌림 바퀴를 돌리면 V홈에 낀 둥근 고무줄이 큰 풀리를 같은 쪽으로 느리게 돌려요", "s", "start", px=True)
    f.at(640, 810, 3.8)
    f.board()
    g = front(ASM)
    f.path(g["틀"], *COL["틀"], 1.0, 1.0)
    for y0, y1 in ((B[1] + RB + 1.4, frame_outline().bounds[3]), (D[1] - R_G - 6.0, D[1] - R_G - 1.0)):
        f.path(box(-1.0, y0, 1.0, y1), "#a08660", "#6b4f2a", 0.6, 1.0)
    for h in H_PEG:
        f.skewer_end(*K.hole(h), name="")
    f.path(g["큰"], *COL["큰"], 1.0, 0.95)
    f.path(g["표시"], "#1f4a7a", "#1f4a7a", 0.5, 1.0)
    f.path(g["작"], *COL["작"], 1.0, 1.0)
    f.path(g["줄"], ROPE_COL, ROPE_COL, 0.6, 1.0)          # 홈 속 줄은 앞 반쪽에 가려지지만 지나는 길을 보이게 위에 그림
    f.path(g["작표시"], "#8a5a14", "#8a5a14", 0.5, 1.0)
    for k_ in ("마개B", "마개D"):
        f.path(g[k_], *COL["마개"], 1.0, 1.0)
    for h in H_PEG:
        f.text(K.hole(h)[0], K.hole(h)[1] + 5.0, h, "hn", "middle")
    f.arc_arrow(D[0], D[1], R_G + 6.0, 195, 250)
    f.arc_arrow(B[0], B[1], RB + 4.0, 20, 55)
    f.label(B[0] - 24, B[1] + 24, -122, 155, "큰 V홈 풀리", "end")
    f.label(B[0] - 6, B[1], -122, 122, f"마개({H_B})", "end")
    f.label(B[0] - 22.0, 87.0, -122, 90, "둥근 고무줄", "end")
    f.label(D[0] - 18.5, D[1] + 3, -122, 58, "작은 풀리의 돌림 바퀴", "end")
    f.label(D[0] + 6, D[1] + 2, 122, 58, f"마개({H_D})", "start")
    f.label(1.0, B[1] + RB + 3, 122, 166, "눈금 홈", "start")
    f.label(1.0, D[1] - R_G - 3, 122, 30, "눈금 홈", "start")
    f.label(38, 100, 122, 100, "받침틀", "start")
    f.text(1280, 100, "테를 잘라 본 모양(홈 견본)", "t", "start", px=True)
    for i, (vee, lab, col) in enumerate(((True, "V홈: 줄이 두 비탈에 닿고 바닥은 비어요", "큰"), (False, "평평한 홈: 줄이 바닥 한 군데에 닿아요", "평"))):
        y = 340 + 240 * i
        f.at(1400, y, 10.0)
        f.path(sample_outline(vee), *COL[col], 1.0, 1.0)
        f.path(circ(ROPE_D / 2, (0.0, rope_h(ROPE_D))), ROPE_COL, ROPE_COL, 0.6, 1.0)
        f.text(1280, y - 130, lab, "s", "start", px=True)
    for i, t_ in enumerate((f"꼬치: {CUT_TXT}", "둥근 고무줄(지름 2.5 mm 안팎) 1개", "주황 = 고무줄")):
        f.text(1280, 700 + 26 * i, t_, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1500, 1000)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"frame": (170, 440, 3.0), "big-back": (480, 240, 3.4), "big-front": (800, 240, 3.4), "flat-back": (480, 600, 3.4), "flat-front": (800, 600, 3.4),
          "drive-back": (1110, 240, 3.8), "drive-front": (1110, 600, 3.8), "cap": (1360, 240, 4.0), "sample-v": (1360, 470, 6.0), "sample-flat": (1360, 700, 6.0)}
    names = {"frame": "받침틀", "big-back": "큰 V홈 풀리 뒤 반쪽", "big-front": "큰 V홈 풀리 앞 반쪽", "flat-back": "평평한 풀리 뒤 반쪽", "flat-front": "평평한 풀리 앞 반쪽",
             "drive-back": "작은 풀리 뒤 반쪽", "drive-front": "작은 풀리 앞 반쪽", "cap": "마개", "sample-v": "V홈 견본", "sample-flat": "평평한 홈 견본"}
    for p in PARTS:
        key = p["file"][4:-4]
        m = p["make"]()
        cx, cy, s = at[key]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 30, names[key] + (f" {p['count']}개" if p["count"] > 1 else ""), "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in (b[5] - 0.2, b[2] + 0.3):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 2, hw, -hh - 2, f"{2 * hw:.0f}", (0, 13))
        g.text(cx, cy + hh * s + 46, f"세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", "s", "middle", px=True)
    K.notes(g, 930, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.", "더 살 것: 둥근 고무줄(지름 2.5 mm 안팎) 32 cm."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    q = front(ASM)
    fr, big, dr, rope = q["틀"], q["큰"], q["작"], q["줄"]
    flat = front(ASM, False)
    flat = flat["큰"]
    steps = [
        dict(cap=T[0], old=[]),
        dict(cap=T[1], new=[fr], sk=H_PEG),
        dict(cap=T[2], old=[fr], sk=[H_B, H_D], sk_old=H_PEG),
        dict(cap=T[3], new=[big, q["마개B"]], old=[fr]),
        dict(cap=T[4], new=[dr, q["마개D"]], old=[fr, big]),
        dict(cap=T[5], new=[rope], old=[fr, big, dr]),
        dict(cap=T[6], old=[fr, big, dr, rope], spin=[(D[0], D[1], R_G + 5, 200, 290), (B[0], B[1], RB + 3, 20, 70)]),
        dict(cap=T[7], old=[fr, big, dr, rope], spin=[(D[0], D[1], R_G + 5, 200, 290)], text=[(0.0, B[1] - 2.0, "여기를 손끝으로")]),
        dict(cap=T[8], new=[flat], old=[fr, dr, rope]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("E", "Q"), rows=(1, 15), per_row=3, pw=360,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S_ = GUIDE["steps"], statics()
    m = movers(ASM)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, at, solid: dict(kind="skewer", len=n, at=at, solid=solid)          # noqa: E731
    stand = lambda vee, x: sample(vee).translate((x, K.BASE_TOP + 5.0, 36.0))   # noqa: E731  바닥판 위에 세움
    aside = (80.0, K.BASE_TOP + RB + 0.5, 0.0)
    return dict(turn=0, view=dict(az=28, el=14), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("frame", S_["받침틀"]), *(sk_(SK_PEG, h, S_[f"틀 꼬치 {h}"]) for h in H_PEG)]),
        dict(text=T[2], add=[sk_(SK_B, H_B, S_["큰 축 꼬치"]), sk_(SK_D, H_D, S_["작은 축 꼬치"])]),
        dict(text=T[3], add=[pr("big-back", m["큰 풀리 뒤"]), pr("big-front", m["큰 풀리 앞"]), pr("cap", S_["큰 풀리 마개"])]),
        dict(text=T[4], add=[pr("drive-back", m["작은 풀리 뒤"]), pr("drive-front", m["작은 풀리 앞"]), pr("cap", S_["작은 풀리 마개"])]),
        dict(text=T[5], add=[dict(kind="buy", label="둥근 고무줄", solid=m["줄"])]),
        dict(text=T[6], add=[pr("sample-v", stand(True, -85.0)), pr("sample-flat", stand(False, -62.0))]),
        dict(text=T[7], add=[]),
        dict(text=T[8], add=[pr("flat-back", big_back(False).translate(aside)), pr("flat-front", big_front(False).translate(aside))]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
