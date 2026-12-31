# 256 평 풀리 — 출력만으로 만들기
# 아래 작은 풀리의 손잡이를 돌리면 납작한 고무줄 띠가 마찰로 위의 큰 풀리를 같은 쪽으로 느리게 돌려요.
# 큰 풀리의 테는 턱도 홈도 없이 매끈하고 가운데가 볼록해서, 옆으로 밀어 놓은 띠가 돌면서 가운데로 돌아오는지 평평한 풀리와 바꿔 끼워 견줘요.
# 원본(src/mm507/models/m256.ts, docs/mm507-sheets/256.md)과 다르게 한 것은 GUIDE.simplify.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 손잡이 각 a(도, 반시계 +)는 작은 풀리 축에서 손잡이 쪽.
import math
import os
import re
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import Point, box
from shapely.ops import unary_union

if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402

NO = 256
NAME = "평 풀리"
MODEL = "m256"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_B, H_D = "K12", "K5"                                  # 큰 풀리 축, 작은 풀리 축
B, D = K.hole(H_B), K.hole(H_D)                         # (0, 130), (0, 60)
C = B[1] - D[1]                                         # 두 축 사이 70(원본 1.30)
SC = C / 1.30                                           # 모델 1 단위
H_PEG = ["G2", "K2", "O2", "G9", "O9", "G15", "K15", "O15"]

# ═════════════════ 치수 ═════════════════
RB, RD = 33.4, 11.85                                    # 큰 풀리(볼록 꼭대기, 원본 0.62), 작은 풀리(원본 0.22)
DW = 16.0                                               # 두 풀리의 폭(원본 0.30)
CROWN = 1.2                                             # 가운데가 테 끝보다 높은 만큼(원본 0.008 = 0.4 mm 를 키움)
ZB = 5.0                                                # 풀리 뒷면
Z1 = ZB + DW                                            # 풀리 앞면
ZC = ZB + DW / 2                                        # 띠 가운데 평면
Z_PL = 4.0                                              # 받침틀 판 앞면
RING_R, Z_RING = 10.0, 4.8                               # 풀리 뒤를 받치는 턱
POST_B, POST_D = 6.6, 8.1                               # 위(큰 풀리)·아래(작은 풀리) 기둥 반지름
BORE_B, BORE_D = 2 * POST_B + 0.8, 2 * POST_D + 0.8     # 풀리 구멍 지름(한쪽 틈 0.4)
CB_R = 10.6                                             # 마개가 들어앉는 앞쪽 홈의 반지름
# 기둥 끝, 홈 바닥, 마개 뒤(큰 풀리는 낮게: 마개를 옆으로 밀 때 기둥에 걸리는 돌림힘이 작게)
Z_POST_B, CB_Z_B, CAP0_B = 13.8, 14.0, 14.4
Z_POST_D, CB_Z_D, CAP0_D = 22.8, 23.0, 23.4
CAP_R, CAP_L = 10.0, 9.0
SK_B, SK_D, SK_PEG = 25, 35, 10
CAP_HOLE = 7.0                                          # 마개의 막힌 구멍 깊이(두 마개 같은 부품)
# 돌림 바퀴(작은 풀리 앞에 한 몸): 반지름, 곧은 부분 시작, 앞 끝
R_G = 17.0
Z_GS, Z_G = Z1 + (R_G - RD), 32.8
MARK_H = 1.0                                            # 앞면 표시의 돋움
# 띠(고무줄 64번: 눌러 편 길이 8.9 cm, 폭 약 6 mm, 두께 약 1 mm)
BW, BT = 6.0, 1.0
BW_R, BT_R = (5.5, 6.5), (0.8, 1.2)
NAT = (178.0, 218.0)                                    # 늘이지 않은 둘레
E_R = (1.0, 2.0)                                        # 고무 굳기(뉴턴 / 제곱밀리미터, n255 와 같음)
RELAX = 0.7                                             # 오래 걸어 두어 풀림
MU_BELT = 0.3                                           # 띠와 출력물 사이의 낮은 마찰
MU_HI = 1.0                                             # 띠 물림 셈의 높은 마찰
PUSH = 4.0                                              # 시험에서 띠를 옆으로 미는 양
RHO, G9 = 1.24e-3, 9.81e-3

RUB, RDB = RB + BT / 2, RD + BT / 2
BETA = math.asin((RUB - RDB) / C)
WRAP_B, WRAP_D = math.pi + 2 * BETA, math.pi - 2 * BETA
L_BELT = WRAP_B * RUB + WRAP_D * RDB + 2 * C * math.cos(BETA)
RATIO = RDB / RUB                                       # 큰 풀리 / 작은 풀리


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


def rim_r(z, crown=CROWN):
    """큰 풀리 테의 반지름(높이 z)"""
    return RB - crown * ((z - ZC) / (DW / 2)) ** 2


# ═════════════════ 입체 ═════════════════
def holes_xy():
    return [B, D, *(K.hole(h) for h in H_PEG)]


@lru_cache(None)
def frame_outline():
    return box(-40.0, 14.0, 40.0, 162.0).buffer(5.5, 16)


@lru_cache(None)
def frame_asm():
    m = K.prism(frame_outline(), 0.0, Z_PL)
    for c, top, pr_ in ((B, Z_POST_B, POST_B), (D, Z_POST_D, POST_D)):
        m += cyl(RING_R, Z_PL - 0.01, Z_RING, c) + cyl(pr_, Z_PL - 0.01, top, c)
    # 눈금 홈: 큰 풀리 위, 작은 풀리 아래
    for g in (box(-1.0, B[1] + RB + 1.6, 1.0, frame_outline().bounds[3] + 1.0), box(-1.0, D[1] - R_G - 8.0, 1.0, D[1] - R_G - 1.0)):
        m -= K.prism(g, Z_PL - 1.0, Z_PL + 1.0)
    for c in holes_xy():
        m -= cyl(K.FIT_D / 2, -1.0, 45.0, c, 64)
    return m


def marks(n):
    """큰 풀리 앞면의 돋운 표시(제 좌표, +y 쪽). n: 줄 수"""
    xs = (0.0,) if n == 1 else (-3.2, 3.2)
    return unary_union([box(x - 1.5, CB_R + 3.0, x + 1.5, RB - 4.0) for x in xs])


@lru_cache(None)
def big_local(crown=CROWN):
    """큰 풀리(원점 = 축). crown = 0 이면 평평한 견줌용(표시 두 줄)"""
    zz = np.linspace(ZB, Z1, 49)
    m = revolve([(rim_r(z, crown), z) for z in zz]) + K.prism(marks(1 if crown else 2), Z1 - 0.01, Z1 + MARK_H)
    return tidy(m - cyl(BORE_B / 2, ZB - 1, Z1 + 3) - cyl(CB_R, CB_Z_B, Z1 + 3))


def grip_outline():
    """돌림 바퀴의 둘레(얕은 골 열둘: 손끝이 안 미끄러지게)"""
    cut = unary_union([circ(1.6, ((R_G + 0.6) * math.cos(i * math.pi / 6), (R_G + 0.6) * math.sin(i * math.pi / 6)), 48) for i in range(12)])
    return circ(R_G, n=192).difference(cut)


def grip_mark():
    return box(CB_R + 1.4, -1.2, R_G - 2.0, 1.2)


@lru_cache(None)
def drive_local():
    """작은 풀리 + 앞의 돌림 바퀴(한 몸, 원점 = 축, 표시가 +x)"""
    cone = revolve([(RD, ZB), (RD, Z1), (R_G, Z_GS), (R_G, Z_G)])      # 뒤의 띠 자리와 비탈, 돌림 테를 한 옆모습으로
    cone -= K.prism(circ(R_G + 2.0).difference(grip_outline()), Z_GS + 0.13, Z_G + 1.0)      # 골은 곧은 테에만
    m = cone + K.prism(grip_mark(), Z_G - 0.01, Z_G + MARK_H)
    return tidy(m - cyl(BORE_D / 2, ZB - 1, Z_G + 3) - cyl(CB_R, CB_Z_D, Z_G + 3))


@lru_cache(None)
def cap_solid():
    return cyl(CAP_R, 0.0, CAP_L) - cyl(K.FIT_D / 2, -1.0, CAP_HOLE, n=64)


def belt_outline(t0=0.0, t1=BT):
    def hull(t):
        return unary_union([circ(RB + t, B, 384), circ(RD + t, D, 192)]).convex_hull
    return hull(t1).difference(hull(t0))


def belt_solid(dz=0.0, w=BW):
    return K.prism(belt_outline(0.02, BT), ZC - w / 2 + dz, ZC + w / 2 + dz)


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


def big_at(a, crown=CROWN):
    return big_local(crown).rotate((0, 0, a * RATIO)).translate((B[0], B[1], 0))


def drive_at(a):
    return drive_local().rotate((0, 0, a)).translate((D[0], D[1], 0))


def movers(a, crown=CROWN, dz=0.0):
    return {"큰 풀리": big_at(a, crown), "작은 풀리": drive_at(a), "띠": belt_solid(dz)}


POSES = [float(v) for v in range(0, 360, 6)]
ASM = -90.0                                             # 조립 그림의 자세(돌림 바퀴의 표시가 아래)


# ═════════════════ 부품, 꼬치 표 ═════════════════
PARTS = [
    dict(file="256-frame.stl", label="받침틀(넓은 판 + 축 기둥 둘, 한 몸)", count=1, make=lambda: flat_make(frame_asm()),
         pose="평평한 뒷면을 바닥에 놓고 기둥 둘이 위로 서게 뽑아요(서포트 없이). 벽 4겹"),
    dict(file="256-pulley-crown.stl", label="볼록 큰 풀리(표시 한 줄)", count=1, make=lambda: flat_make(big_local(CROWN)),
         pose="표시 홈이 위로 가게 평평한 뒷면을 바닥에 놓고 뽑아요(서포트 없이). 벽 4겹, 층 높이 0.12 mm 로 곱게"),
    dict(file="256-pulley-flat.stl", label="평평한 큰 풀리(견줌용, 표시 두 줄)", count=1, make=lambda: flat_make(big_local(0.0)),
         pose="표시 홈이 위로 가게 평평한 뒷면을 바닥에 놓고 뽑아요(서포트 없이). 벽 4겹"),
    dict(file="256-pulley-drive.stl", label="작은 풀리(앞의 돌림 바퀴와 한 몸)", count=1, make=lambda: flat_make(drive_local()),
         pose="평평한 뒷면을 바닥에 놓고 돌림 바퀴가 위로 가게 뽑아요(서포트 없이). 벽 4겹, 밝은 색"),
    dict(file="256-cap.stl", label="마개", count=2, make=lambda: flat_make(cap_solid().rotate((180, 0, 0))), pose="막힌 앞면을 바닥에 놓고 뽑아요"),
]
SKEWERS = [
    dict(len=SK_D, count=1, use="작은 풀리의 축(아래 기둥 속)", at=[H_D]),
    dict(len=SK_B, count=1, use="큰 풀리의 축(위 기둥 속)", at=[H_B]),
    dict(len=SK_PEG, count=len(H_PEG), use="받침틀을 뒤판에", at=list(H_PEG)),
]
RINGS = {2: 0}
BUY = [("납작한 고무줄 64번(눌러 편 길이 8.9 cm 안팎, 폭 6 mm 안팎, 두께 1 mm 안팎. 둥근 고무줄은 안 돼요)", "1개(여벌 1개)")]


def _by_len():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return by


CUT_TXT = ", ".join(f"{n} mm {c}개" for n, c in sorted(_by_len().items(), reverse=True))


# ═════════════════ 띠와 힘 ═════════════════
def tension(nat, e, a, extra=0.0):
    """띠 한 가닥의 당김(뉴턴). 늘인 비 v 에서 응력 E/3 (v 빼기 1/v^2)"""
    v = (L_BELT + extra) / nat
    return a * e / 3 * (v - 1 / v ** 2)


def tensions(extra=0.0):
    """(가장 약한 당김, 가장 센 당김)"""
    return (RELAX * tension(NAT[1], E_R[0], BW_R[0] * BT_R[0]), tension(NAT[0], E_R[1], BW_R[1] * BT_R[1], extra))


def grip(T, mu, wrap=WRAP_D):
    """작은 풀리에서 띠가 미끄러지기 전까지의 두 가닥 당김 차(두 가닥의 합은 2T)"""
    return 2 * T * math.tanh(mu * wrap / 2)


def big_drag(T, mu):
    """큰 풀리를 돌리는 데 드는 돌림힘(N mm): 띠 두 가닥과 무게가 기둥을 누르는 마찰 + 턱에 닿는 앞뒤 마찰"""
    w = big_local().volume() * RHO * G9                         # 속이 꽉 찼다고 본 무게
    return mu * ((2 * T * math.cos(BETA) + w) * BORE_B / 2 + 0.3 * w * 8.0)


def drive_drag(T, mu):
    w = 20.0 * G9
    return mu * ((2 * T * math.cos(BETA) + w) * BORE_D / 2 + 0.3 * w * 8.0)


def hand_force(mu):
    T = tensions()[1]
    return (drive_drag(T, mu) + big_drag(T, mu) * RATIO) / R_G


def nip_force():
    """띠가 감겨 드는 자리에 낀 손가락이 받는 힘의 윗값(N): 손가락 때문에 띠가 16 mm 더 늘고, 작은 풀리에서 미끄러지기 직전까지 팽팽한 가닥이 당긴다고 보고,
    손가락에는 들어오는 쪽과 나가는 쪽 두 가닥이 같은 방향으로 모두 걸린다고 봄"""
    T = tensions(16.0)[1]
    tight = T + grip(T, MU_HI) / 2
    return 2 * tight, T, tight


def post_bend(F):
    """띠 당김 F 로 기둥(속 꼬치는 셈하지 않음)이 휘는 양 mm"""
    I = math.pi * (POST_B ** 4 - (K.FIT_D / 2) ** 4) / 4
    return F * (ZC - Z_PL) ** 3 / (3 * 2000.0 * I)


def stress_rows():
    """풀리를 옆으로 미는 힘은 구멍의 두 끝을 거쳐 기둥 뿌리에 「힘 × 뿌리에서의 높이」로 걸림"""
    H = X.HOLD
    T2 = 2 * tensions()[1] * math.cos(BETA)
    belt = T2 * (ZC - Z_PL)
    post = lambda M, r: X.post_stress(M, r, K.FIT_D / 2)                        # noqa: E731
    Zg = math.pi * (RD ** 4 - (BORE_D / 2) ** 4) / (4 * RD)
    return [(f"위 기둥 뿌리(큰 풀리 마개 앞 끝을 옆으로 50 뉴턴, 띠 당김 {T2:.0f} 뉴턴이 함께)", post(H * (CAP0_B + CAP_L - Z_PL) + belt, POST_B), X.LIM_X),
            ("아래 기둥 뿌리(돌림 바퀴 앞 끝을 옆으로 50 뉴턴, 띠 당김이 함께)", post(H * (Z_G + MARK_H - Z_PL) + belt, POST_D), X.LIM_X),
            ("아래 기둥 뿌리(작은 마개 앞 끝을 옆으로 50 뉴턴, 띠 당김이 함께)", post(H * (CAP0_D + CAP_L - Z_PL) + belt, POST_D), X.LIM_X),
            ("작은 풀리 목(돌림 바퀴 앞 끝을 50 뉴턴, 속 구멍 둘레까지 통으로 침)", H * (Z_G - Z1) / Zg, X.LIM_X),
            ("받침틀 판(두 기둥 사이를 띠가 당겨 휘는 힘)", T2 * (ZC - Z_PL / 2) / X.slab(70.0, Z_PL), X.LIM_P)]


def pull():
    pegs = holes_xy()
    ang = np.arange(0, 2 * math.pi, math.pi / 6)
    grip_ = [(D[0] + R_G * math.cos(a), D[1] + R_G * math.sin(a), Z_G) for a in ang]
    rim = [(B[0] + RB * math.cos(a), B[1] + RB * math.sin(a), Z1) for a in ang]
    return X.anchor_pull(frame_outline(), pegs, {"돌림 바퀴": grip_, "큰 풀리 테": rim, "큰 풀리 마개": [(B[0], B[1], CAP0_B + CAP_L)]})


# ═════════════════ 끼임 ═════════════════
def pinch_bodies(e):
    """손가락이 만나는 것 모두(띠는 휘어서 따로 셈). 틀 꼬치는 끝이 판 앞면과 같아 받침틀 판과 한 덩어리"""
    fat = lambda g: g.buffer(e, 16) if e else g                                 # noqa: E731
    base = unary_union([frame_outline(), *(circ(K.SKEWER_D / 2, K.hole(h)) for h in H_PEG)])
    d = {"큰 풀리": ("B", fat(circ(RB, n=256)), Z1 + MARK_H),
         "작은 풀리": ("D", fat(circ(RD, n=192)), Z1),
         "돌림 바퀴": ("D", fat(grip_outline().difference(circ(CB_R))), Z_G + MARK_H),
         "받침틀 판": ("fix", fat(base), Z_PL),
         "뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
         "바닥판": ("fix", fat(box(K.BOARD_X[0], 0.0, K.BOARD_X[1], K.BASE_TOP)), 63.0)}
    for nm, c, top, z0, L in (("큰", B, Z_POST_B, CAP0_B, SK_B), ("작은", D, Z_POST_D, CAP0_D, SK_D)):
        d[f"{nm} 턱"] = ("fix", fat(circ(RING_R, c)), Z_RING)
        d[f"{nm} 기둥"] = ("fix", fat(circ(POST_B if nm == "큰" else POST_D, c)), top)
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
    if path.startswith("큰"):
        m = {"큰 풀리": big_local().rotate((0, 0, a)).translate((B[0], B[1], 0)), "작은 풀리": drive_at(0.0)}
    else:
        m = {"큰 풀리": big_local().translate((B[0], B[1], 0)), "작은 풀리": drive_at(a)}
    return [*statics().values(), *m.values()]


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, paths(), plays=plays(), rules=True, confirm=X.no_finger(finger_solids))


# ═════════════════ 검사 ═════════════════
def seen():
    def ring_pts(a):
        line = unary_union([circ(RUB, B, 384), circ(RDB, D, 192)]).convex_hull.exterior
        return [np.array([p.x, p.y, ZC + BW / 2 + 0.06]) for p in (line.interpolate(t, normalized=True) for t in np.linspace(0, 1, 70))]

    def knob(a):
        t = a * DEG
        return [np.array([D[0] + r * math.cos(t + q), D[1] + r * math.sin(t + q), Z_G + MARK_H + 0.05]) for r in (12.5, 13.5, 14.5) for q in (-0.05, 0.0, 0.05)]

    def mark(a):
        t = (a * RATIO + 90.0) * DEG
        return [np.array([B[0] + r * math.cos(t), B[1] + r * math.sin(t), Z1 + MARK_H + 0.05]) for r in np.linspace(CB_R + 4, RB - 5, 12)]

    def solids(a):
        return [m for n, m in {**statics(), **movers(a)}.items() if n not in ("뒤판", "바닥판")]
    eye = X.model_eye((3.3, 2.5, 1.6), (0.0, 1.7, 0.2), ((B[0] + D[0]) / 2, (B[1] + D[1]) / 2, ZC), SC)
    return X.seen({"띠": ring_pts, "돌림 바퀴의 표시": knob, "큰 풀리의 표시": mark}, solids, [float(v) for v in range(0, 360, 60)], eye)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    rows.add("자리: 축과 꼬치가 뒤판 구멍에, 구멍 둘레 살 2 mm 이상, 두 풀리가 받침틀 판 테 안, 바닥판 아래로 내려가는 것 없음",
             all(K.name_of(*K.hole(h)) == h for h in (H_B, H_D, *H_PEG))
             and all(frame_outline().buffer(0.01).contains(circ(K.FIT_D / 2 + K.MIN_WALL, c)) for c in holes_xy())
             and frame_outline().contains(circ(RB, B)) and frame_outline().bounds[1] >= K.BASE_TOP and D[1] - R_G > K.BASE_TOP + 16.0,
             f"축 {H_B}, {H_D}, 틀 꼬치 {', '.join(H_PEG)}. 받침틀 아래 끝 {frame_outline().bounds[1]:.1f}(바닥판 윗면 {K.BASE_TOP:g})")
    rows.add("요점: 작은 풀리가 돌면 납작한 띠가 마찰로 큰 풀리를 같은 쪽으로 지름 비만큼 느리게 돌림(엇걸지 않은 띠)",
             abs(1 / RATIO - 2.75) < 0.05 and WRAP_D > 2.0,
             f"큰 풀리 지름 {2 * RB:.1f}, 작은 풀리 {2 * RD:.1f}(띠 가운데 반지름 {RUB:.2f}, {RDB:.2f}). 작은 풀리 {1 / RATIO:.2f}바퀴에 큰 풀리 1바퀴(원본 2.74). "
             f"감긴 각 큰 풀리 {math.degrees(WRAP_B):.1f}도, 작은 풀리 {math.degrees(WRAP_D):.1f}도(원본 215.8, 144.2). 띠 길이 {L_BELT:.0f}, 늘인 비 {L_BELT / NAT[1]:.2f}에서 {L_BELT / NAT[0]:.2f}")
    edge = PUSH + BW_R[1] / 2
    slope = math.degrees(math.atan(2 * CROWN / (DW / 2)))
    rows.add("띠는 넓은 면이 테를 감싸고, 옆으로 4 mm 밀어도 띠 전체가 테 위에 있음. 큰 풀리에 턱도 홈도 없음",
             edge < DW / 2 and abs(rim_r(ZB) - (RB - CROWN)) < 1e-6,
             f"띠 폭 방향이 축 방향(폭 {BW_R[0]:g}에서 {BW_R[1]:g}, 두께 {BT_R[0]:g}에서 {BT_R[1]:g}), 민 뒤 띠 옆 끝 {edge:.2f}, 테 반폭 {DW / 2:g}. "
             f"볼록: 가운데가 끝보다 {CROWN:g} 높음(원본 비율이면 0.4, 고무줄에 효과를 주려고 키움), 끝의 비탈 {slope:.0f}도. 볼록이 띠를 가운데로 되돌리는 것 자체는 셈하지 않았고 뽑아서 확인해야 함")
    lo, hi = tensions()
    need = max((big_drag(lo, mu) / RUB for mu in (0.5, 0.77)))
    low = X.belt_grip(lo, math.degrees(WRAP_D), 0.2) / need
    rows.add("띠가 헛돌지 않음: 가장 약한 당김에 띠 마찰 0.3 이어도 잡는 힘이 필요한 힘의 1.5배 이상(기둥 마찰 0.77)", grip(lo, MU_BELT) >= 1.5 * need,
             f"한 가닥 당김 {lo:.2f}에서 {hi:.2f} 뉴턴, 작은 풀리에서 잡는 당김 차 {grip(lo, MU_BELT):.2f}, 큰 풀리를 돌리는 데 필요한 당김 차 {need:.2f} 뉴턴({grip(lo, MU_BELT) / need:.2f}배). "
             f"띠 마찰 0.2 로 더 낮게 보면 {low:.2f}배로 1.5배에 못 미침(가장 길고 얇고 무른 고무줄이 3할 풀린 때). 가운데 고무줄(둘레 198, 폭 6, 두께 1, 굳기 1.5)의 당김은 {tension(198.0, 1.5, 6.0):.1f} 뉴턴")
    hf = {m: hand_force(m) for m in X.MUS}
    rows.add("손 힘: 돌림 바퀴(반지름 17)를 돌리는 힘이 마찰 0.77 에서도 6.67 뉴턴 아래(가장 센 띠 당김)", hf[0.77] <= X.HAND_LIM,
             ", ".join(f"마찰 {m:g} 에서 {v:.2f}" for m, v in hf.items()) + " 뉴턴")
    F, T_fin, tight = nip_force()
    rows.add(f"띠가 풀리로 감겨 드는 자리: 손가락 힘 윗값이 {X.PINCH_LIM:.1f} 뉴턴 아래(띠는 휘어서 굳은 몸으로 셈하지 않고 당김으로 셈)", F <= X.PINCH_LIM,
             f"손가락만큼(16 mm) 더 늘어난 가장 센 당김 {T_fin:.1f}, 띠 마찰 {MU_HI:g} 로 미끄러지기 직전의 팽팽한 가닥 {tight:.1f}(작은 풀리에서 미끄러짐이 윗값), 두 가닥이 다 눌러도 {F:.1f} 뉴턴. "
             f"손 힘을 10 뉴턴이나 50 뉴턴으로 해도 띠가 먼저 미끄러짐. 마찰이 끝없이 커서 안 미끄러진다고 보면 {4 * T_fin:.1f} 뉴턴")
    T2 = 2 * hi * math.cos(BETA)
    rows.add("띠 당김에 축이 휘지 않음: 기둥 끝 밀림 0.05 mm 아래", post_bend(T2) < 0.05,
             f"띠 두 가닥 {T2:.1f} 뉴턴에 {post_bend(T2):.4f} mm(속 꼬치를 빼고, 굳기 2000 으로). 풀리 구멍 틈 {(BORE_B - 2 * POST_B) / 2:.1f}, 당김이 구멍 길이 안(높이 {ZC:g}, 구멍 {ZB:g}에서 {CB_Z_B:g})에 걸려 풀리가 기울지 않음. 두 기둥이 한 판이라 띠 당김은 받침 꼬치를 뽑지 않음")
    J_, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 4))
    rows.pinch(nip().merge([J_[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임(띠는 위 줄): 두 풀리, 돌림 바퀴, 받침틀 판(틀 꼬치 합침), 턱, 기둥, 마개, 축 꼬치, 뒤판, 바닥판")
    belt_front = ZC + BW_R[1] / 2 + PUSH
    rows.add("돌림 바퀴가 띠보다 앞에 있고, 양옆에서 손끝으로 쥐는 자리의 안쪽에 다른 것이 없음", Z_GS - belt_front >= 4.0 and (C - RB) - R_G >= 16.0 and Z_G - Z1 >= 10.0,
             f"비탈 시작 {Z1:g}, 곧은 테 {Z_GS:.1f}에서 {Z_G:g}(폭 {Z_G - Z_GS:.1f}, 비탈까지 {Z_G - Z1:.1f}), 띠 앞 끝(4 mm 밀었을 때) {belt_front:.2f}. 큰 풀리까지 {(C - RB) - R_G:.1f} mm(지름 16 손가락이 들어감). 핀 손잡이의 「다른 것과 13.2 mm」 셈은 둥근 바퀴라 하지 않음")
    rows.stress(stress_rows(), note="잡고 누르거나 미는 힘은 모두 50 뉴턴. 드러난 마개도 셈")
    rows.pegs(pull(), len(holes_xy()))
    res = [X.overlap(statics(), lambda a: movers(a), POSES),
           X.overlap(statics(), lambda a: movers(a, 0.0), POSES[::5]),
           X.overlap(statics(), lambda a: movers(a, CROWN, PUSH), POSES[::10]),
           X.overlap(statics(), lambda a: movers(a, CROWN, -PUSH), POSES[::10])]
    v, who, _ = max(res, key=lambda q: q[0])
    rows.add("실제 입체끼리 겹침 0(볼록 풀리, 평평한 풀리, 띠를 앞뒤로 4 mm 민 것까지)", v <= X.TOL_V, f"겹침 최대 {v:.4f} 세제곱 mm{('(' + who + ')') if v > 1e-6 else ''}")
    S_, m = statics(), movers(ASM)
    stop = {"큰 풀리 앞": X.first_stop(m["큰 풀리"], [S_["큰 풀리 마개"]], (0, 0, 1)), "큰 풀리 뒤": X.first_stop(m["큰 풀리"], [S_["받침틀"]], (0, 0, -1)),
            "작은 풀리 앞": X.first_stop(m["작은 풀리"], [S_["작은 풀리 마개"]], (0, 0, 1)), "작은 풀리 뒤": X.first_stop(m["작은 풀리"], [S_["받침틀"]], (0, 0, -1))}
    rows.add("안 빠짐: 마개와 받침 턱이 앞뒤를 막음(0.05 mm 씩 옮겨 봄)", all(w_ > 0.02 and t < 1.0 for t, w_ in stop.values()),
             ", ".join(f"{k} {t:.2f} mm" for k, (t, w_) in stop.items()) + ". 마개는 꼬치에 끼운 마찰로 버팀")
    z = (0, 0, 1)
    order = [("받침틀", S_["받침틀"], z, 30), *((f"틀 꼬치 {h}", S_[f"틀 꼬치 {h}"], z, 30) for h in H_PEG),
             ("큰 축 꼬치", S_["큰 축 꼬치"], z, 40), ("작은 축 꼬치", S_["작은 축 꼬치"], z, 50),
             ("큰 풀리", m["큰 풀리"], z, 30), ("큰 풀리 마개", S_["큰 풀리 마개"], z, 20),
             ("작은 풀리", m["작은 풀리"], z, 45), ("작은 풀리 마개", S_["작은 풀리 마개"], z, 45)]
    od = X.assembly([S_["뒤판"], S_["바닥판"]], order)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 앞에서 끼울 때 걸리는 데 없음(고무줄은 늘려서 마지막에 걺)", bad_[1] <= X.TOL_V,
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
    principle="작은 풀리 앞의 돌림 바퀴를 손끝으로 돌리면, 납작한 고무줄 띠가 풀리 테에 붙어서(마찰) 같이 움직이고, 띠가 다시 위의 큰 풀리를 돌려요. 두 풀리는 같은 쪽으로 돌아요. "
              "큰 풀리는 둘레가 길어서 천천히 돌아요. 작은 풀리가 두 바퀴 하고 사분의 삼을 돌 때 큰 풀리는 한 바퀴예요. "
              "큰 풀리에는 턱도 홈도 없지만 테의 가운데가 살짝 볼록해요. 납작한 띠는 볼록한 곳 쪽으로 올라가려고 해서 가운데를 지켜요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 납작한 고무줄 1개도 준비해요.",
        f"받침틀을 뒤판에 대요. {SK_PEG} mm 꼬치 8개를 {', '.join(H_PEG)} 구멍에 끝까지 꽂아요. 끝이 판보다 튀어나오면 사포로 갈아요.",
        f"{SK_B} mm 꼬치 1개를 위의 짧은 기둥 속으로 {H_B} 구멍에, {SK_D} mm 꼬치 1개를 아래의 긴 기둥 속으로 {H_D} 구멍에 뒤판 뒷면까지 꽂아요.",
        "볼록 큰 풀리(표시가 한 줄)를 위 기둥에 표시가 앞에 보이게 끼우고, 마개를 꼬치 끝에 눌러 끼워요.",
        "돌림 바퀴가 달린 작은 풀리를 아래 기둥에 끼우고(돌림 바퀴가 앞), 마개를 바퀴 속에 눌러 끼워요.",
        "고무줄을 큰 풀리에 납작하게 걸고, 아래로 늘려 작은 풀리의 뒤쪽 좁은 곳에 걸어요(돌림 바퀴 위로 넘겨요). 꼬이지 않게 넓은 면이 풀리에 닿아야 해요. 고무줄에 펜으로 점 하나를 찍어요.",
        "돌림 바퀴를 돌려요. 큰 풀리의 표시가 위의 눈금에 다시 올 때까지 돌림 바퀴의 표시가 아래 눈금을 몇 번 지나는지 세어 봐요.",
        "멈춘 다음 곧은 띠의 가운데를 손끝으로 앞으로 살짝 밀어 띠를 옆으로 옮겨요. 손을 떼고 천천히 열 바퀴쯤 돌리며 띠가 어디로 가는지 봐요. 그다음 고무줄을 벗기고 큰 풀리를 앞으로 당겨 마개와 함께 뺀 뒤, 평평한 큰 풀리(표시 두 줄)로 바꿔 똑같이 해 봐요.",
    ],
    ask=["돌림 바퀴를 반시계로 돌리면 큰 풀리는 어느 쪽으로 돌까요? 고무줄을 한 번 꼬아 걸면 어떻게 될까요?",
         "큰 풀리가 한 바퀴 도는 동안 작은 풀리는 몇 바퀴 돌까요? 두 풀리의 지름과 견줘 봐요.",
         "옆으로 민 띠는 볼록한 풀리와 평평한 풀리에서 어떻게 다를까요? 턱이 없는데 왜 안 벗겨질까요?"],
    simplify=[
        "3D 모델과 책의 납작한 가죽 띠 대신 납작한 고무줄을 써요. 둥근 줄이 아니라 납작한 띠여야 해요.",
        "볼록한 정도를 3D 모델보다 세 배쯤 키웠어요(가운데가 1.2 mm 높음). 작은 모형의 부드러운 고무줄에서도 차이가 보이게 하려는 것이에요.",
        "견줘 보려고 테가 평평한 큰 풀리를 하나 더 뽑아요. 책에는 없는 부품이에요.",
        "3D 모델의 잘라 낸 단면은 만들지 않았어요. 볼록한 테는 풀리를 옆에서 보면 보여요.",
        "3D 모델은 저절로 돌지만, 여기서는 작은 풀리 앞에 붙인 돌림 바퀴를 손으로 돌려요. 띠는 그 뒤의 좁은 곳에 걸어요.",
        "손가락이 끼지 않게 풀리에는 살 사이 구멍을 뚫지 않았고, 뒤에 넓은 받침판을 깔았어요.",
    ],
    note="부품은 모두 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑아요. 벽 4겹, 채움(속을 채우는 정도) 15퍼센트로 해요. 돌아가는 고무줄과 풀리 사이에는 손가락을 넣지 않아요. "
         "고무줄은 사람에게 겨누지 않고, 오래 두지 말고 쓰지 않을 때는 벗겨 둬요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 그림 ═════════════════
COL = {"틀": ("#e9d9bd", "#a08660"), "큰": ("#7fb2dd", "#1f4a7a"), "평": ("#b7d9b0", "#3c7a32"), "작": ("#f2cd8a", "#8a5a14"), "마개": ("#cbd5e1", "#475569")}
BELT_COL = "#c2410c"


def front(a, crown=CROWN):
    """앞에서 본 모양(세계 좌표)"""
    holes = unary_union([K.fit_hole(*c) for c in holes_xy()])
    at = lambda g, t, c: affinity.translate(affinity.rotate(g, t, origin=(0, 0)), *c)          # noqa: E731
    return {"틀": frame_outline().difference(holes),
            "큰": circ(RB, B, 256).difference(circ(CB_R, B)), "표시": at(marks(1 if crown else 2), a * RATIO, B),
            "작": at(grip_outline().difference(circ(CB_R)), a, D), "작표시": at(grip_mark(), a, D),
            "띠": belt_outline(0.0, BT), "마개B": circ(CAP_R, B), "마개D": circ(CAP_R, D)}


def side_profile(crown):
    """큰 풀리 옆모습(가로 = 앞뒤 z, 세로 = 반지름 방향) 위쪽 테"""
    zz = np.linspace(ZB, Z1, 49)
    from shapely.geometry import Polygon
    return Polygon([(z - ZC, rim_r(z, crown) - RB) for z in zz] + [(Z1 - ZC, -9.0), (ZB - ZC, -9.0)])


def draw_assembly():
    f = K.Fig(1500, 900)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "작은 풀리의 돌림 바퀴를 돌리면 납작한 고무줄 띠가 큰 풀리를 같은 쪽으로 느리게 돌려요", "s", "start", px=True)
    f.at(600, 850, 3.6)
    f.board()
    g = front(ASM)
    f.path(g["틀"], *COL["틀"], 1.0, 1.0)
    for y0, y1 in ((B[1] + RB + 1.6, frame_outline().bounds[3]), (D[1] - R_G - 8.0, D[1] - R_G - 1.0)):
        f.path(box(-1.0, y0, 1.0, y1), "#a08660", "#6b4f2a", 0.6, 1.0)
    for h in H_PEG:
        f.skewer_end(*K.hole(h), name="")
    f.path(g["큰"], *COL["큰"], 1.0, 0.95)
    f.path(g["표시"], "#1f4a7a", "#1f4a7a", 0.5, 1.0)
    f.path(g["작"], *COL["작"], 1.0, 1.0)
    f.path(g["띠"], BELT_COL, BELT_COL, 0.6, 1.0)
    f.path(g["작표시"], "#8a5a14", "#8a5a14", 0.5, 1.0)
    for k_ in ("마개B", "마개D"):
        f.path(g[k_], *COL["마개"], 1.0, 1.0)
    for h in H_PEG:
        f.text(K.hole(h)[0], K.hole(h)[1] + 5.0, h, "hn", "middle")
    f.arc_arrow(D[0], D[1], R_G + 7.0, 195, 255)
    f.arc_arrow(B[0], B[1], RB + 5.0, 25, 60)
    f.label(B[0] - 24, B[1] + 14, -122, 155, "볼록 큰 풀리", "end")
    f.label(B[0] - 6, B[1], -122, 122, f"마개({H_B})", "end")
    f.label(B[0] - 22.0, 90.0, -122, 92, "납작 고무줄 띠", "end")
    f.label(D[0] - 13, D[1] + 4, -122, 62, "작은 풀리의 돌림 바퀴", "end")
    f.label(D[0] + 6, D[1] + 2, 66, 62, f"마개({H_D})", "start")
    f.label(1.0, B[1] + RB + 3, 66, 166, "눈금 홈", "start")
    f.label(1.0, D[1] - R_G - 3, 66, 42, "눈금 홈", "start")
    f.label(30, 110, 66, 110, "받침틀", "start")
    f.text(1020, 100, "큰 풀리를 옆에서 본 테의 모양", "t", "start", px=True)
    for i, (crown, lab, col) in enumerate(((CROWN, "볼록 큰 풀리: 가운데가 끝보다 1.2 mm 높아요", "큰"), (0.0, "평평한 큰 풀리: 처음부터 끝까지 같은 높이", "평"))):
        y = 220 + 200 * i
        f.at(1180, y, 14.0)
        f.path(side_profile(crown), *COL[col], 1.0, 1.0)
        f.path(box(-BW / 2, 0.02, BW / 2, BT), BELT_COL, BELT_COL, 0.6, 1.0)
        f.text(1020, y - 34, lab, "s", "start", px=True)
    for i, t_ in enumerate((f"꼬치: {CUT_TXT}", "고무줄 64번(폭 6 mm 안팎) 1개", "주황 띠 = 고무줄")):
        f.text(1020, 620 + 26 * i, t_, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1500, 900)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"frame": (250, 420, 3.2), "pulley-crown": (690, 250, 4.0), "pulley-flat": (1050, 250, 4.0), "pulley-drive": (740, 600, 5.0), "cap": (1100, 600, 5.0)}
    for p in PARTS:
        key = p["file"][4:-4]
        m = p["make"]()
        cx, cy, s = at[key]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 34, p["label"] + (f" {p['count']}개" if p["count"] > 1 else ""), "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in (b[5] - 0.2, b[2] + 0.3):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 2, hw, -hh - 2, f"{2 * hw:.0f}", (0, 13))
        g.text(cx, cy + hh * s + 46, f"세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", "s", "middle", px=True)
    K.notes(g, 800, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.", "더 살 것: 납작한 고무줄 64번 1개."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    q = front(ASM)
    fr, big, dr, belt = q["틀"], q["큰"].difference(q["표시"]), q["작"].difference(q["작표시"]), q["띠"]
    flat = front(ASM, 0.0)
    flat = flat["큰"].difference(flat["표시"])
    steps = [
        dict(cap=T[0], old=[]),
        dict(cap=T[1], new=[fr], sk=H_PEG),
        dict(cap=T[2], old=[fr], sk=[H_B, H_D], sk_old=H_PEG),
        dict(cap=T[3], new=[big, q["마개B"]], old=[fr]),
        dict(cap=T[4], new=[dr, q["마개D"]], old=[fr, big]),
        dict(cap=T[5], new=[belt], old=[fr, big, dr]),
        dict(cap=T[6], old=[fr, big, dr, belt], spin=[(D[0], D[1], R_G + 6, 200, 290), (B[0], B[1], RB + 4, 20, 70)]),
        dict(cap=T[7], new=[flat], old=[fr, dr, belt], arrows=[(-34, 92, -19, 92)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("E", "Q"), rows=(1, 15), per_row=4, pw=330,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S_ = GUIDE["steps"], statics()
    m = movers(ASM)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, at, solid: dict(kind="skewer", len=n, at=at, solid=solid)          # noqa: E731
    return dict(turn=0, view=dict(az=28, el=14), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("frame", S_["받침틀"]), *(sk_(SK_PEG, h, S_[f"틀 꼬치 {h}"]) for h in H_PEG)]),
        dict(text=T[2], add=[sk_(SK_B, H_B, S_["큰 축 꼬치"]), sk_(SK_D, H_D, S_["작은 축 꼬치"])]),
        dict(text=T[3], add=[pr("pulley-crown", m["큰 풀리"]), pr("cap", S_["큰 풀리 마개"])]),
        dict(text=T[4], add=[pr("pulley-drive", m["작은 풀리"]), pr("cap", S_["작은 풀리 마개"])]),
        dict(text=T[5], add=[dict(kind="buy", label="납작한 고무줄 64번", solid=m["띠"])]),
        dict(text=T[6], add=[]),
        dict(text=T[7], add=[pr("pulley-flat", big_local(0.0).translate((80.0, K.BASE_TOP + RB + 0.5, 20.0)))]),      # 바꿔 끼울 것은 옆에 세워 보임
    ])


if __name__ == "__main__":
    X.job_main(globals())
