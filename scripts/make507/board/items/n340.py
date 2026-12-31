# 340 흔들 기둥 평행 운동 — 출력만으로 만들기
# 빔 D·C 의 받침점 B 는 고정되어 있지 않고, F 를 축으로 흔들리는 기둥 꼭대기에 있다. 오른쪽 벽의 반지름 막대 E·A 가 빔의 A 점을 붙잡아
# 기둥을 알맞게 흔들어 주어서, 빔 끝 C(피스톤 막대 머리)가 곧은 세로선을 따라 오르내린다.
# 원본(src/mm507/models/m340.ts, kit/k340.ts, docs/mm507-sheets/340.md)과 다르게 한 것은 GUIDE.simplify.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 모든 자세는 빔의 기울기 t(도, C 쪽이 올라가면 +) 하나로 정해진다.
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

NO = 340
NAME = "흔들 기둥 평행 운동"
MODEL = "m340"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_F, H_E = "J1", "T11"                                  # 흔들 기둥의 축 F, 반지름 막대의 고정점 E
H_RU = ["P4", "R4", "P6", "R6", "P7", "R7"]             # 곧은 자: 피스톤 양옆에 세로 두 줄로 꽂는 꼬치
H_UP, H_DN = "F13", "F9"                                # 빔 왼팔의 위 멈춤, 아래 멈춤
H_EAR = ["S5", "S6", "S7", "S8", "S14", "S15", "U6", "U7", "U8", "U14", "U15"]   # 벽 귀 E 의 판을 잡는 꼬치(오른쪽 S, U 두 줄)
FF, EE = K.hole(H_F), K.hole(H_E)
L = 100.0                                               # 기둥 F에서 B
AB = 42.09                                              # 빔 B에서 A
CB = 71.48                                              # 빔 B에서 C
RE = 59.39                                              # 반지름 막대 E에서 A
HD = 60.0                                               # 빔 B에서 손잡이 D
XC = 60.0                                               # C 가 지나는 곧은 선(F 에서 오른쪽 70)

# ═════════════════ 앞뒤(뒤판 앞면이 0) ═════════════════
Z10, Z11 = 2.2, 6.6                                     # 뒤 층: 기둥, 피스톤
Z20, Z21 = 8.75, 13.75                                  # 가운데 층: 빔(두껍게: 손잡이 팔 굽힘)
Z30, Z31 = 15.9, 20.3                                   # 앞 층: 반지름 막대(층 가운데 사이 6.85: 가장 가는 꼬치도 50 뉴턴에 안 부러지게)
Z_PL, Z_POST = 6.0, 15.8                                # 벽 귀 E 의 판 앞면, 둥근 기둥의 앞 끝
Z_HEND = 43.0                                           # 손잡이 기둥의 앞 끝
Z_A0, Z_B0, Z_C0 = 6.6, 0.2, 0.2                        # A, B, C 핀 꼬치의 뒤 끝
SK_F, SK_E, SK_A, SK_B, SK_C, SK_HA, SK_RU, SK_ST, SK_EAR = 15, 30, 15, 20, 15, 30, 15, 20, 15

# ═════════════════ 모양 치수 ═════════════════
W_P, R_F, R_PB = 12.0, 7.3, 7.0                         # 기둥 폭, F 눈, B 눈
W_B, R_BB, R_BA, R_BC, R_BD = 11.0, 17.0, 6.5, 16.0, 7.0  # 빔 폭, B 와 C 눈은 크게 둥글려 막대 사이에 손가락이 안 끼게
W_R, R_R = 8.0, 6.0                                     # 반지름 막대 폭, 눈 반지름
H_POST = 12.0                                           # 손잡이 기둥 지름
EAR_R = 6.5                                             # 벽 귀의 둥근 기둥 반지름
GAP = 1.5                                               # 피스톤과 곧은 자 꼬치 사이
RU_X = 10.0                                             # C 의 곧은 선에서 곧은 자 꼬치까지
PIS_HW = RU_X - GAP - K.SKEWER_D / 2                    # 피스톤 반폭(꼬치 굵기에 따라)
ROD_W = 7.0                                             # 피스톤 막대 폭
PIS_Y0, PIS_Y1 = -62.0, -42.0                           # 피스톤 아래, 위(C 에서)
RHO, G9 = 1.24e-3, 9.81e-3


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=64):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=64):
    return K.prism(circ(r, c, n), z0, z1)


def mv(g, a, c):
    return affinity.translate(affinity.rotate(g, a, origin=(0, 0)), *c)


def pt(p, a, c):
    """제 좌표의 점 p 를 각 a 도, 가운데 c 로 놓은 자리"""
    co, sn = math.cos(a * DEG), math.sin(a * DEG)
    return (c[0] + p[0] * co - p[1] * sn, c[1] + p[0] * sn + p[1] * co)


# ═════════════════ 움직임(닫힌 식) ═════════════════
def psi_of(t, l=L, ab=AB, re_=RE):
    """빔 기울기 t(도) → 기둥이 곧은 위에서 오른쪽으로 기운 각(라디안). |A - E| = 반지름 막대 길이에서"""
    wx = FF[0] + ab * math.cos(t * DEG) - EE[0]
    wy = FF[1] + ab * math.sin(t * DEG) - EE[1]
    w = math.hypot(wx, wy)
    kk = (re_ * re_ - w * w - l * l) / (2 * l)
    d, q = math.atan2(wx, wy), math.acos(max(-1.0, min(1.0, kk / w)))
    got = [(v + math.pi) % (2 * math.pi) - math.pi for v in (d + q, d - q)]
    return min(got, key=abs)


def state(t):
    """기울기 t(도) → B, A, C, D, 기둥 각 psi, 막대 각"""
    ps = psi_of(t)
    B = (FF[0] + L * math.sin(ps), FF[1] + L * math.cos(ps))
    u = (math.cos(t * DEG), math.sin(t * DEG))
    A = (B[0] + AB * u[0], B[1] + AB * u[1])
    C = (B[0] + CB * u[0], B[1] + CB * u[1])
    D = (B[0] - HD * u[0], B[1] - HD * u[1])
    return dict(B=B, A=A, C=C, D=D, psi=ps / DEG, pa=90.0 - ps / DEG, ra=math.atan2(A[1] - EE[1], A[0] - EE[0]) / DEG % 360.0, th=t)


# ═════════════════ 평면 윤곽(저마다의 좌표) ═════════════════
def pillar_outline():
    """흔들 기둥(F 가 원점, +x 가 B)"""
    return unary_union([K.stadium((0, 0), (L, 0), W_P), circ(R_F), circ(R_PB, (L, 0))])


def pillar_plan():
    return pillar_outline().difference(unary_union([K.turn_hole(0, 0), K.turn_hole(L, 0)]))


def beam_outline():
    """빔 D·C(B 가 원점, +x 가 C)"""
    return unary_union([K.stadium((-HD, 0), (CB, 0), W_B), circ(R_BB), circ(R_BA, (AB, 0)), circ(R_BC, (CB, 0)), circ(R_BD, (-HD, 0))])


def beam_plan():
    return beam_outline().difference(unary_union([K.turn_hole(0, 0), K.turn_hole(AB, 0), K.fit_hole(CB, 0), K.fit_hole(-HD, 0)]))


def rbar_outline():
    """반지름 막대(E 가 원점, +x 가 A)"""
    return unary_union([K.stadium((0, 0), (RE, 0), W_R), circ(R_R), circ(R_R, (RE, 0))])


def rbar_plan():
    return rbar_outline().difference(unary_union([K.turn_hole(0, 0), K.fit_hole(RE, 0)]))


def piston_outline():
    """피스톤 막대와 피스톤(C 가 원점)"""
    return unary_union([circ(PIS_HW), box(-ROD_W / 2, PIS_Y1 - 0.5, ROD_W / 2, 0), box(-PIS_HW + 1, PIS_Y0 + 1, PIS_HW - 1, PIS_Y1 - 1).buffer(1.0, 8)])


def piston_plan():
    return piston_outline().difference(K.turn_hole(0, 0))


def ear_xy():
    return [K.hole(h) for h in H_EAR]


def ear_outline():
    """벽 귀 E 의 판(뒤판 좌표): 오른쪽 세로 띠에서 아래위 팔과 E 다리가 뻗음. 반지름 막대가 지나는 E 왼쪽은 비워 손가락이 안 끼게 함"""
    xl, xr = K.hole("S5")[0] - 5.0, K.hole("U5")[0] + 5.0
    lo0, lo1 = K.hole("S5")[1] - 5.0, K.hole("S8")[1] + 5.0
    hi0, hi1 = K.hole("S14")[1] - 5.0, K.hole("S15")[1] + 5.0
    return unary_union([box(xl, lo0, xr, lo1), box(xl, hi0, xr, hi1), box(xr - 11.0, lo0, xr, hi1), box(EE[0], EE[1] - EAR_R, xr, EE[1] + EAR_R), circ(EAR_R, EE)])


def ear_plan():
    return ear_outline().difference(unary_union([K.fit_hole(*c) for c in [*ear_xy(), EE]]))


def ru_xy():
    return [K.hole(h) for h in H_RU]


def stop_xy():
    return [K.hole(H_UP), K.hole(H_DN)]


def stop_limit(hole, sign):
    """멈춤 꼬치에 빔이 닿는 기울기(도). sign: +1 이면 t 가 커지는 쪽"""
    dot = circ(K.SKEWER_D / 2, hole, 128)
    lo, hi = 0.0, 25.0
    for _ in range(30):
        m = (lo + hi) / 2
        s = state(sign * m)
        lo, hi = (lo, m) if mv(beam_outline(), sign * m, s["B"]).intersects(dot) else (m, hi)
    return sign * lo


T1 = stop_limit(K.hole(H_DN), 1)                        # C 가 가장 높을 때(손잡이가 아래 멈춤에 닿음)
T0 = stop_limit(K.hole(H_UP), -1)                       # C 가 가장 낮을 때(손잡이가 위 멈춤에 닿음)
FINE = [state(float(t)) for t in np.linspace(T0, T1, 301)]
CY_LO, CY_HI = state(T0)["C"][1], state(T1)["C"][1]
STROKE = CY_HI - CY_LO
B_MOVE = float(np.ptp([s["B"][0] for s in FINE]))
PSI_LO, PSI_HI = min(s["psi"] for s in FINE), max(s["psi"] for s in FINE)
DEV = max(abs(s["C"][0] - XC) for s in FINE)
SAG = CB * (1 - math.cos(max(T1, -T0) * DEG))           # 기둥이 안 흔들리면 C 가 옆으로 비끼는 양
POSES = [float(t) for t in np.linspace(T0, T1, 14)]
ASM = 0.0


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def ear_asm():
    m = K.prism(ear_outline(), 0.0, Z_PL) + cyl(EAR_R, Z_PL - 0.01, Z_POST, EE, 128)
    return m - K.prism(unary_union([K.fit_hole(*c) for c in [*ear_xy(), EE]]), -1.0, Z_POST + 1.0)


@lru_cache(None)
def pillar_local():
    return K.prism(pillar_plan(), Z10, Z11)


@lru_cache(None)
def beam_body():
    return K.prism(beam_outline(), Z20, Z21)


@lru_cache(None)
def beam_local():
    m = beam_body() + cyl(H_POST / 2, Z21 - 0.01, Z_HEND, (-HD, 0), 128)
    m -= cyl(K.TURN_D / 2, Z20 - 1, Z21 + 1) + cyl(K.TURN_D / 2, Z20 - 1, Z21 + 1, (AB, 0)) + cyl(K.FIT_D / 2, Z20 - 1, Z21 + 1, (CB, 0))
    return m - cyl(K.FIT_D / 2, Z_HEND - SK_HA, Z_HEND + 1, (-HD, 0))


@lru_cache(None)
def rbar_local():
    return K.prism(rbar_plan(), Z30, Z31)


@lru_cache(None)
def piston_local():
    return K.prism(piston_plan(), Z10, Z11)


def ring(c, z, t=2.0):
    return cyl(K.RING_OD / 2, z, z + t, c) - cyl(K.RING_D / 2, z - 1, z + t + 1, c)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def board_sk(c, length):
    return sk(c, -K.BOARD_T, -K.BOARD_T + length)


def place(m, a, c):
    return m.rotate((0, 0, a)).translate((c[0], c[1], 0))


@lru_cache(None)
def statics():
    holes = [FF, EE, *ru_xy(), *stop_xy(), *ear_xy()]
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(unary_union([K.fit_hole(*c) for c in holes])), -K.BOARD_T, 0),
         "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "F 꼬치": board_sk(FF, SK_F), "F 뒤 고리": ring(FF, 0.0), "F 앞 고리": ring(FF, Z11 + 0.05),
         "벽 귀 E": ear_asm(), "E 꼬치": board_sk(EE, SK_E), "E 앞 고리": ring(EE, Z31 + 0.05)}
    for h, c in zip(H_EAR, ear_xy()):
        d[f"벽 귀 꼬치 {h}"] = board_sk(c, SK_EAR)
    for h, c in zip(H_RU, ru_xy()):
        d[f"곧은 자 꼬치 {h}"] = board_sk(c, SK_RU)
    for h, c in zip((H_UP, H_DN), stop_xy()):
        d[f"멈춤 꼬치 {h}"] = board_sk(c, SK_ST)
    return d


def movers(t):
    s = state(t)
    B, A, C, D = s["B"], s["A"], s["C"], s["D"]
    return {"흔들 기둥": place(pillar_local(), s["pa"], FF), "빔": place(beam_local(), t, B), "반지름 막대": place(rbar_local(), s["ra"], EE),
            "피스톤": place(piston_local(), 0.0, C), "손잡이 속심": sk(D, Z_HEND - SK_HA, Z_HEND),
            "B 핀 꼬치": sk(B, Z_B0, Z_B0 + SK_B), "B 뒤 고리": ring(B, 0.15), "B 사이 고리": ring(B, Z11 + 0.1), "B 앞 고리": ring(B, Z21 + 0.05),
            "A 핀 꼬치": sk(A, Z_A0, Z_A0 + SK_A), "A 뒤 고리": ring(A, Z11 + 0.1), "A 사이 고리": ring(A, Z21 + 0.05),
            "C 핀 꼬치": sk(C, Z_C0, Z_C0 + SK_C), "C 뒤 고리": ring(C, 0.15), "C 사이 고리": ring(C, Z11 + 0.1)}


# ═════════════════ 부품, 꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


FLAT = "눕혀서 뽑아요(서포트 없이)"
PARTS = [
    dict(file="340-beam.stl", label="빔 D·C(손잡이 기둥이 한 몸)", count=1, make=lambda: flat_make(beam_local()), pose="평평한 뒷면을 바닥에 놓고 손잡이 기둥이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="340-pillar.stl", label="흔들 기둥 B·F", count=1, make=lambda: flat_make(pillar_local()), pose=FLAT),
    dict(file="340-rbar.stl", label="반지름 막대 E·A", count=1, make=lambda: flat_make(rbar_local()), pose=FLAT),
    dict(file="340-piston.stl", label="피스톤 막대(피스톤이 한 몸)", count=1, make=lambda: flat_make(piston_local()), pose=FLAT),
    dict(file="340-ear.stl", label="벽 귀 E(판과 둥근 기둥이 한 몸)", count=1, make=lambda: flat_make(ear_asm()), pose="평평한 뒷면을 바닥에 놓고 둥근 기둥이 위로 서게 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_RU, count=len(H_RU), use="곧은 자", at=list(H_RU)),
    dict(len=SK_HA, count=1, use="손잡이 속심", at=["손잡이 기둥"]),
    dict(len=SK_B, count=1, use="B 핀", at=["B"]),
    dict(len=SK_ST, count=2, use="빔 멈춤", at=[H_UP, H_DN]),
    dict(len=SK_F, count=1, use="F 고정 핀", at=[H_F]),
    dict(len=SK_E, count=1, use="E 고정 핀", at=[H_E]),
    dict(len=SK_A, count=1, use="A 핀", at=["A"]),
    dict(len=SK_C, count=1, use="C 핀", at=["C"]),
    dict(len=SK_EAR, count=len(H_EAR), use="벽 귀 판", at=list(H_EAR)),
]
RINGS = {2: 10, 4: 0}
BUY = []


def _by_len():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return by


CUT_TXT = ", ".join(f"{n} mm {c}개" for n, c in sorted(_by_len().items(), reverse=True))

GUIDE = dict(
    principle="빔의 받침점 B는 흔들리는 기둥 꼭대기에 있어요. 오른쪽의 반지름 막대 E·A가 빔의 A를 붙잡아 기둥을 알맞게 흔들어 주어서, 빔 끝 C와 피스톤은 곧은 선을 따라 오르내려요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 15 mm 꼬치 6개를 {', '.join(H_RU)} 구멍에, 20 mm 꼬치 2개를 {H_UP}, {H_DN} 구멍에 뒤판 뒷면과 나란하게 꽂아요.",
        f"15 mm 꼬치 1개를 {H_F} 구멍에 꽂고 2 mm 멈춤 고리를 1개 끼워요. 벽 귀 E를 대고 30 mm 꼬치 1개를 {H_E} 구멍에, 15 mm 꼬치 {len(H_EAR)}개를 {', '.join(H_EAR)} 구멍에 꽂아요.",
        "책상에서 B를 이어요. 20 mm 꼬치 1개에 2 mm 멈춤 고리, 흔들 기둥의 위 구멍, 2 mm 멈춤 고리, 빔의 큰 둥근 곳 구멍, 2 mm 멈춤 고리를 차례로 끼워요.",
        "A를 이어요. 15 mm 꼬치 1개를 반지름 막대의 끝 구멍에 앞으로 1 mm쯤만 나오게 꼭 끼우고, 뒤로 나온 꼬치에 2 mm 멈춤 고리, 빔의 가운데 작은 구멍, 2 mm 멈춤 고리 순서가 되게 끼워요.",
        "30 mm 꼬치 1개를 손잡이 기둥에 끝까지 꽂아요. 15 mm 꼬치 1개에 2 mm 멈춤 고리(꼬치 끝에 맞춰요), 피스톤 막대, 2 mm 멈춤 고리를 끼우고, 빔 뒤에서 C 끝 구멍에 꼭 꽂아요.",
        f"이어 놓은 것을 앞에서 걸어요. 기둥 아래는 {H_F} 꼬치에, 반지름 막대는 {H_E} 꼬치에 끼우고, 피스톤은 곧은 자 두 줄 사이에, 빔은 두 멈춤 꼬치 사이에 넣어요.",
        f"{H_E} 꼬치 앞에 2 mm 멈춤 고리를 1개 끼워요. {H_F} 꼬치의 기둥 앞에도 2 mm 멈춤 고리를 1개 끼워요.",
        "왼쪽 손잡이를 잡고 천천히 올렸다 내렸다 해요. 기둥이 살짝 흔들리고, 피스톤은 꼬치 두 줄과 같은 틈을 지키며 곧게 오르내려요.",
    ],
    ask=["손잡이를 움직일 때 기둥 꼭대기 B는 어느 쪽으로 움직이나요?",
         f"기둥을 못 흔들게 붙잡으면 C는 어떤 길을 갈까요? 그때 C는 약 {SAG:.0f} mm 옆으로 비껴요."],
    simplify=[
        "김(증기), 실린더, 누르개와 D 아래의 펌프는 뺐어요. 빔의 D 끝을 손잡이로 써서 직접 올렸다 내려요.",
        f"구멍 격자에 맞춰 F는 {H_F}, E는 {H_E}로 정하고 길이를 다시 셈했어요. 기둥 {L:g}, B에서 A {AB:g}, B에서 C {CB:g}, 반지름 막대 {RE:g} mm예요(모델은 차례로 95, 36, 65, 42 mm).",
        f"곧은 길이 잘 보이게 빔을 더 많이 기울여요(모델 14도, 여기서는 {T1:.0f}도). 그래서 피스톤은 {STROKE:.0f} mm, 기둥 꼭대기는 옆으로 {B_MOVE:.1f} mm 움직여요.",
        "판화의 벽 대신 벽 귀 E만 뽑아 뒤판에 붙여요. 반지름 막대는 빔보다 앞에, 흔들 기둥과 피스톤은 빔보다 뒤에 두었어요.",
        "실린더 대신 피스톤 양옆에 꼬치를 세로 두 줄로 꽂아 곧은 자로 써요. 꼬치는 피스톤에 닿지 않아요(한쪽 틈 1.5 mm).",
        "판화에 없는 멈춤 꼬치 2개를 더해 빔이 너무 많이 기울지 않게 했어요.",
        "핀 구멍에는 조금씩 놀이가 있어 피스톤이 옆으로 1 mm 안쪽에서 흔들릴 수 있어요. 손을 놓으면 피스톤 무게 때문에 내려가 멈춤 꼬치에 닿아요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트로 해요. "
         "막대가 뻑뻑하면 구멍 안을 꼬치로 몇 번 돌려 다듬어요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 무게와 힘 ═════════════════
def mass_g(m):
    """벽 4겹에 속 15퍼센트(위아래 1 mm 는 꽉 참)일 때의 무게 g"""
    b, out = m.bounding_box(), 0.0
    for z in np.arange(b[2] + 0.25, b[5], 0.5):
        g = K.D.man_slice(m, float(z))
        if not g.is_empty:
            out += (g.area - (0.0 if min(z - b[2], b[5] - z) < 1.0 else 0.85 * g.buffer(-X.WALL).area)) * 0.5
    return out * RHO


@lru_cache(None)
def weights():
    """몸마다 (무게 N, 제 좌표의 무게중심)"""
    out = {}
    for nm, m, pl in (("beam", beam_local(), beam_plan()), ("pillar", pillar_local(), pillar_plan()), ("rbar", rbar_local(), rbar_plan()), ("piston", piston_local(), piston_plan())):
        out[nm] = (mass_g(m) * G9, (pl.centroid.x, pl.centroid.y))
    return out


BODIES = ["beam", "pillar", "rbar"]
JOINT_K = 3.0                                           # 핀이 앞뒤로 어긋난 비틀림까지 쳐서 관절 마찰을 3배로 봄
R_J = K.TURN_D / 2


def rates(t):
    """빔이 1 돌 때 (기둥, 반지름 막대)가 도는 비"""
    a, b = state(t - 0.01), state(t + 0.01)
    return (b["pa"] - a["pa"]) / 0.02, (b["ra"] - a["ra"]) / 0.02


def solve(t, mu, way, extra=1.0, weigh=True):
    """평면 평형(마찰 되풀이). way: +1 C 를 올림, -1 내림. extra: C 가 가는 쪽을 막는 짐 N.
    돌려줌 (빔에 way 쪽으로 드는 돌림힘 N mm, A 핀이 빔에 주는 힘, C 에 걸린 세로 힘). 안 풀리면(잠김) (inf, None, 0)"""
    s, W = state(t), weights()
    wp, wr = rates(t)
    om = {"beam": way, "pillar": wp * way, "rbar": wr * way, "fix": 0.0}
    at = {"beam": s["B"], "pillar": FF, "rbar": EE}
    an = {"beam": t, "pillar": s["pa"], "rbar": s["ra"]}
    hang = (-W["piston"][0] if weigh else 0.0) - math.copysign(extra, way)
    fr = dict(A=0.0, B=0.0, F=0.0, E=0.0)
    joints = dict(A=("beam", "rbar"), B=("beam", "pillar"), F=("pillar", "fix"), E=("rbar", "fix"))
    for it in range(400):
        M, q = np.zeros((9, 9)), np.zeros(9)

        def add(body, col, F, p):
            i = 3 * BODIES.index(body)
            M[i:i + 3, col] += (F[0], F[1], (p[0] * F[1] - p[1] * F[0]) / 50.0)

        def load(body, F, p):
            i = 3 * BODIES.index(body)
            q[i:i + 3] -= (F[0], F[1], (p[0] * F[1] - p[1] * F[0]) / 50.0)

        def torque(body, m):
            if body != "fix":
                q[3 * BODIES.index(body) + 2] -= m / 50.0
        add("beam", 0, (1, 0), s["A"])
        add("beam", 1, (0, 1), s["A"])
        add("rbar", 0, (-1, 0), s["A"])
        add("rbar", 1, (0, -1), s["A"])
        add("beam", 2, (1, 0), s["B"])
        add("beam", 3, (0, 1), s["B"])
        add("pillar", 2, (-1, 0), s["B"])
        add("pillar", 3, (0, -1), s["B"])
        add("pillar", 4, (1, 0), FF)
        add("pillar", 5, (0, 1), FF)
        add("rbar", 6, (1, 0), EE)
        add("rbar", 7, (0, 1), EE)
        M[2, 8] = 1.0 / 50.0                            # 빔에 거는 돌림힘
        if weigh:
            for body in BODIES:
                load(body, (0, -W[body][0]), pt(W[body][1], an[body], at[body]))
        load("beam", (0, hang), s["C"])
        torque("beam", -math.copysign(mu * JOINT_K * abs(hang) * R_J, way))        # 피스톤은 안 돌고 빔만 돎
        for k, (i, j) in joints.items():
            d = -math.copysign(fr[k], om[i] - om[j])
            torque(i, d)
            torque(j, -d)
        x = np.linalg.solve(M, q)
        if not np.isfinite(x).all() or abs(x[8]) > 1e5:
            return math.inf, None, 0.0
        new = {k: mu * JOINT_K * math.hypot(x[n], x[n + 1]) * R_J for k, n in (("A", 0), ("B", 2), ("F", 4), ("E", 6))}
        diff = max(abs(new[k] - fr[k]) for k in fr) / 10
        fr = {k: (fr[k] + new[k]) / 2 for k in fr}
        if it > 5 and diff < 1e-7:
            return way * float(x[8]), (float(x[0]), float(x[1])), hang
    return math.inf, None, 0.0


def linkage_lock():
    """빔을 움직이는 힘이 끝없이 커지기 시작하는 마찰 계수(가장 나쁜 자세, 손 짐 1 N 만 보고 무게는 뺌): (값, 기울기)"""
    worst = (4.0, 0.0)
    for t in np.linspace(T0, T1, 27):
        for way in (1.0, -1.0):
            base = solve(float(t), 0.0, way, weigh=False)[0]
            lo, hi = 0.0, 4.0
            for _ in range(10):
                m = (lo + hi) / 2
                T = solve(float(t), m, way, weigh=False)[0]
                ok = math.isfinite(T) and 0 < T < 20 * max(abs(base), HD)
                lo, hi = (m, hi) if ok else (lo, m)
            if lo < worst[0]:
                worst = (lo, float(t))
    return worst


J_B = X.Journal((Z20, Z20 + 2.0), (Z21 - 2.0, Z21), (K.TURN_D / 2, K.TURN_D / 2), 5.0, 5.0)


def hands(way=1.0):
    """손잡이를 +x 로 놓은 좌표(빔을 반 바퀴 돌린 것). way: +1 이면 빔이 반시계"""
    return X.pushes((HD, 0.0, Z_HEND - 7.5), (HD, 0.0, Z_HEND), (0.0, way, 0.0))


@lru_cache(None)
def hand_table():
    """마찰마다 {경우: 손 힘}(기울기 14자세, 두 방향 가운데 가장 큰 값)"""
    out = {}
    for mu in X.MUS:
        worst = {}
        for t in POSES:
            for way in (1.0, -1.0):
                T, F, hang = solve(t, mu, way)
                if F is None:
                    return {m: {"잠김": math.inf} for m in X.MUS}
                c, sn = math.cos((180.0 - t) * DEG), math.sin((180.0 - t) * DEG)
                rot = lambda f: (c * f[0] - sn * f[1], sn * f[0] + c * f[1], 0.0)      # noqa: E731,B023
                got = X.turn_need(J_B, mu, hands(way), loads=[(rot(F), (-AB, 0.0, (Z30 + Z31) / 2)), (rot((0.0, hang)), (-CB, 0.0, (Z10 + Z11) / 2))], torque=max(T, 0.0))
                for k, v in got.items():
                    worst[k] = max(worst.get(k, 0.0), v)
        out[mu] = worst
    return out


def stress_rows():
    d, H = K.SKEWER_D, X.HOLD
    mid1, mid2, mid3 = (Z10 + Z11) / 2, (Z20 + Z21) / 2, (Z30 + Z31) / 2
    push = 10.0
    tube = lambda D, di: math.pi * (D ** 4 - di ** 4) / (32 * D)                # noqa: E731
    stop = push * HD / 40.0                             # 손잡이를 밀어 멈춤 꼬치(B 에서 40)에 닿았을 때
    out = [("손잡이 기둥 밑동(10 뉴턴으로 끝에서 밀 때, 속 꼬치는 안 셈)", push * (Z_HEND - Z21) / tube(H_POST, K.FIT_D), X.LIM_X),
           ("빔 손잡이 팔 앞뒤 굽힘(손잡이를 10 뉴턴으로 뒤로 누를 때)", push * HD / (W_B * (Z21 - Z20) ** 2 / 6), X.LIM_P),
           ("F 꼬치(기둥을 50 뉴턴으로 누를 때)", X.skewer(H, mid1, d, "외팔"), X.LIM_SK),
           ("벽 귀 둥근 기둥 밑동(반지름 막대를 50 뉴턴으로 누를 때, 속 꼬치는 안 셈)", X.post_stress(H * (mid3 - Z_PL), EAR_R, K.FIT_D / 2), X.LIM_X),
           ("E 꼬치(기둥 앞에서 막대 가운데까지 50 뉴턴)", X.skewer(H, mid3 - Z_POST, d, "외팔"), X.LIM_SK),
           ("A 핀(두 층 사이 50 뉴턴)", X.skewer(H, mid3 - mid2, d, "외팔"), X.LIM_SK),
           ("B 핀(두 층 사이 50 뉴턴)", X.skewer(H, mid2 - mid1, d, "외팔"), X.LIM_SK),
           ("C 핀(두 층 사이 50 뉴턴)", X.skewer(H, mid2 - mid1, d, "외팔"), X.LIM_SK),
           ("멈춤 꼬치(손잡이를 10 뉴턴으로 밀어 닿았을 때)", X.skewer(stop, mid2, d, "외팔"), X.LIM_SK),
           ("곧은 자 꼬치(피스톤이 옆으로 10 뉴턴 밀 때)", X.skewer(push, mid1, d, "외팔"), X.LIM_SK)]
    for nm, ln, w, t in (("흔들 기둥", L, W_P, Z11 - Z10), ("반지름 막대", RE, W_R, Z11 - Z10), ("빔", HD + CB, W_B, Z21 - Z20)):
        out.append((f"{nm} 앞뒤 굽힘(가운데를 10 뉴턴으로 누를 때)", push * ln / 4 / (w * t ** 2 / 6), X.LIM_P))
    for nm, w in (("흔들 기둥 B 눈", 2 * R_PB - K.TURN_D), ("반지름 막대 눈", 2 * R_R - K.TURN_D), ("빔 A 눈", 2 * R_BA - K.TURN_D), ("피스톤 막대 눈", 2 * PIS_HW - K.TURN_D)):
        out.append((f"{nm} 핀 구멍 둘레(50 뉴턴으로 당길 때)", X.KT_HOLE * H / (w * (Z11 - Z10)), X.LIM_P))
    out.append(("피스톤 막대 당김(50 뉴턴)", H / (ROD_W * (Z11 - Z10)), X.LIM_P))
    return out


# ═════════════════ 끼임 ═════════════════
PIN_R = 11.0                                            # 핀으로 이어진 짝은 핀 가운데에서 이 반지름 안만 뺌


def pulls():
    x0, y0, x1, y1 = ear_outline().bounds
    pts = [(x, y, Z_PL) for x in (x0, x1) for y in (y0, y1)]
    return X.anchor_pull(ear_outline(), ear_xy(), {"벽 귀 기둥(막대를 잡거나 누를 때)": [(EE[0], EE[1], (Z30 + Z31) / 2)], "판 귀퉁이를 잡을 때": pts})


def pinch_bodies(e):
    fat = lambda g: g.buffer(e, 8) if e else g                                 # noqa: E731
    r_ = circ(K.RING_OD / 2)
    at = lambda x: affinity.translate(r_, x, 0.0)                              # noqa: E731
    return {"흔들 기둥": ("P", fat(pillar_outline()), Z11),
            "반지름 막대": ("R", fat(rbar_outline()), Z31),
            "빔": ("M", fat(beam_outline()), Z21),
            "손잡이 기둥": ("M", fat(circ(H_POST / 2, (-HD, 0))), Z_HEND),
            "B 앞 고리": ("M", fat(r_), Z21 + 2.05),
            "A 사이 고리": ("M", fat(at(AB)), Z21 + 2.05),
            "피스톤": ("H", fat(piston_outline()), Z11),
            "곧은 자": ("fix", fat(unary_union([circ(K.SKEWER_D / 2, c) for c in ru_xy()])), -K.BOARD_T + SK_RU),
            "멈춤 꼬치": ("fix", fat(unary_union([circ(K.SKEWER_D / 2, c) for c in stop_xy()])), -K.BOARD_T + SK_ST),
            "F 앞 고리": ("fix", fat(circ(K.RING_OD / 2, FF)), Z11 + 2.05),
            "E 앞 고리": ("fix", fat(circ(K.RING_OD / 2, EE)), Z31 + 2.05),
            "벽 귀 판": ("fix", fat(ear_outline()), Z_PL),
            "벽 귀 기둥": ("fix", fat(circ(EAR_R, EE)), Z_POST),
            "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0)}


# 핀으로 이어진 짝: (몸, 그 좌표의 핀 자리) 둘. 핀 둘레 반지름 PIN_R 안을 두 몸에서 도려내고 따로 셈
PINNED = [("B 핀", ("흔들 기둥", (L, 0.0)), ("빔", (0.0, 0.0))),
          ("A 핀", ("빔", (AB, 0.0)), ("반지름 막대", (RE, 0.0))),
          ("C 핀", ("빔", (CB, 0.0)), ("피스톤", (0.0, 0.0))),
          ("E 핀", ("반지름 막대", (0.0, 0.0)), ("벽 귀 판", EE))]                 # 반지름 막대는 벽 귀의 E 핀에 이어짐(벽 귀는 안 움직여 뒤판 좌표)
OWN = (("B 앞 고리", "빔"), ("A 사이 고리", "빔"), ("F 앞 고리", "흔들 기둥"), ("E 앞 고리", "반지름 막대"), ("벽 귀 기둥", "반지름 막대"), ("손잡이 기둥", "빔"))


def pinch_skip():
    out = {frozenset(q[1:][i][0] for i in (0, 1)): "핀으로 이어진 짝: 따로 셈(핀 둘레 반지름 11 만 뺌)" for q in PINNED}
    for q in OWN:
        out[frozenset(q)] = "제 축에 끼운 고리, 제 몸에 한 몸인 기둥"
    return out


def loop_path():
    def fn(t, e):
        s = state(t)
        return {"P": (s["pa"], FF), "R": (s["ra"], EE), "M": (t, s["B"]), "H": (0.0, s["C"])}
    return X.Path("손잡이를 멈춤에서 멈춤까지 올렸다 내림", fn, T0, T1, "swing", hand=[("M", (-HD, 0.0))], same="핀 사이 길이로만 정해지고 뽑기 오차에 안 바뀜")


WHY_PLAY = "핀 구멍 놀음 0.2 mm 는 윤곽 오차 0.3 mm 안"


def solids_for_finger(path, t, e):
    return [*statics().values(), *movers(min(max(t, T0), T1)).values()]


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, [loop_path()], skip=pinch_skip(), no_play={g: WHY_PLAY for g in "PRMH"}, rules=True, confirm=X.no_finger(solids_for_finger))


@lru_cache(None)
def pin_pinch(i):
    _, (a, pa), (b, pb) = PINNED[i]

    def bodies(e):
        all_ = pinch_bodies(e)
        return {n: (all_[n][0], all_[n][1].difference(circ(PIN_R, p)), all_[n][2]) for n, p in ((a, pa), (b, pb))}
    return X.Pinch(bodies, [loop_path()], no_play={g: WHY_PLAY for g in "PRMH"}, rules=True, confirm=X.no_finger(solids_for_finger))


# ═════════════════ 검사 ═════════════════
def seen():
    def along(kind, xs, ys, z):
        def f(t):
            s = state(t)
            c, a = {"beam": (s["B"], t), "rbar": (EE, s["ra"]), "pillar": (FF, s["pa"])}[kind]
            return [np.array([*pt((x, y), a, c), z + 0.05]) for x in xs for y in ys]
        return f

    def pis(t):
        C = state(t)["C"]
        return [np.array([C[0] + x, C[1] + y, Z11 + 0.05]) for x in (-4.5, -2.0, 0.0, 2.0, 4.5) for y in np.arange(PIS_Y0 + 2.0, -6.0, 4.0)]

    def rulers(t):
        return [np.array([c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG), -K.BOARD_T + SK_RU + 0.05]) for c in ru_xy() for r in (0.8, 1.8) for a in range(0, 360, 45)]

    def solids(t):
        return [m for k, m in {**statics(), **movers(t)}.items() if k not in ("뒤판", "바닥판")]
    eye = X.model_eye((-0.1, 1.55, 6.9), (-0.1, 1.55, 0.1), (0.0, 80.0, 12.0), 50.0)
    items = {"피스톤": pis, "곧은 자 꼬치": rulers, "흔들 기둥": along("pillar", np.arange(12.0, L - 18, 8.0), (-4.0, 4.0), Z11),
             "반지름 막대": along("rbar", np.arange(8.0, RE - 8, 6.0), (-2.5, 2.5), Z31), "빔": along("beam", np.arange(-44.0, 30.0, 8.0), (-3.5, 3.5), Z21)}
    return X.seen(items, solids, [float(t) for t in np.linspace(T0, T1, 5)], eye)


def play_dev():
    """핀 구멍의 놀음만큼 길이가 달라질 때 C 가 곧은 선에서 벗어나는 가장 큰 값 mm(C 핀 놀음도 더함)"""
    p, worst = (K.TURN_D - K.SKEWER_D) / 2, 0.0
    for t in POSES:
        for dl in (-p, p):
            for da in (-p, p):
                for dr in (-p, p):
                    ps = psi_of(t, L + dl, AB + da, RE + dr)
                    worst = max(worst, abs(FF[0] + (L + dl) * math.sin(ps) + CB * math.cos(t * DEG) - XC))
    return worst + p


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    used = [H_F, H_E, *H_RU, H_UP, H_DN, *H_EAR]
    S0 = statics()
    rows.add("자리: 꼬치가 뒤판 구멍에(겹치는 구멍 없음)", all(K.name_of(*K.hole(h)) == h for h in used) and len(set(used)) == len(used),
             f"F {H_F}, E {H_E}, 곧은 자 {', '.join(H_RU)}, 빔 멈춤 {H_UP}, {H_DN}, 벽 귀 판 {', '.join(H_EAR)}")
    ls = max(max(abs(math.dist(FF, s["B"]) - L), abs(math.dist(s["B"], s["A"]) - AB), abs(math.dist(s["B"], s["C"]) - CB), abs(math.dist(EE, s["A"]) - RE)) for s in FINE)
    rows.add("요점: C(피스톤 머리)가 곧은 세로선을 따라감(네 길이는 늘 같음)", ls < 1e-9 and DEV < 0.05 and STROKE >= 30,
             f"C 는 {STROKE:.1f} mm 오르내리고(높이 {CY_LO:.1f}에서 {CY_HI:.1f}) 곧은 선 x {XC:g} 에서 가장 많이 {DEV:.3f} mm 벗어남({len(FINE)}자세). 빔 기울기 {T0:.1f}에서 {T1:.1f}도")
    rows.add("요점: 기둥이 흔들려야 곧음(안 흔들리면 피스톤이 곧은 자에 닿음)", SAG > GAP + 1.0 and B_MOVE > 2.0,
             f"기둥 각 {PSI_LO:.2f}에서 {PSI_HI:.2f}도, B 는 옆으로 {B_MOVE:.1f} mm. 기둥을 못 흔들게 하면 C 가 {SAG:.1f} mm 비껴 꼬치 틈 {GAP:g} mm 를 넘음")
    mo = min(X.hit(place(beam_body(), t + d, state(t + d)["B"]), S0[f"멈춤 꼬치 {h}"]) for t, d, h in ((T1, 0.6, H_DN), (T0, -0.6, H_UP)))
    rows.add("빔이 두 멈춤 꼬치에 막힘(0.6도 더 가면 겹침)", mo > 0.05, f"C 가 가장 높을 때 {H_DN}, 가장 낮을 때 {H_UP} 에 닿음. 더 가면 {mo:.2f} 세제곱 mm 이상 겹침")
    pd = play_dev()
    rows.add("놀음을 넣어도 피스톤이 곧은 자 꼬치에 안 닿음", pd + 0.3 < GAP, f"핀 구멍 {(K.TURN_D - K.SKEWER_D) / 2:.2f} mm 놀음이 다 나쁜 쪽이면 옆으로 최대 {pd:.2f} mm, 꼬치 틈 {GAP:g}(뽑기 오차 몫 0.3 을 남김)")
    pb = [CY_LO + PIS_Y0, CY_HI + PIS_Y1]
    ys = [c[1] for c in ru_xy()]
    rows.add("피스톤은 바닥판에 안 닿고 곧은 자 꼬치가 왕복 전체를 덮음", pb[0] - K.BASE_TOP >= 5.0 and min(ys) <= pb[0] + 14 and max(ys) >= pb[1] + PIS_Y0 - PIS_Y1,
             f"피스톤 아래 끝 가장 낮을 때 {pb[0]:.1f}(바닥판 윗면 {K.BASE_TOP:g}), 위 끝 가장 높을 때 {pb[1]:.1f}, 꼬치 높이 {min(ys):g}에서 {max(ys):g}. 피스톤 폭 {2 * PIS_HW:.1f}")
    worst = (99.0, "")
    for t in POSES:
        others = {k: v for k, v in {**S0, **movers(t)}.items() if k not in ("손잡이 속심", "빔")}
        others["빔 몸"] = place(beam_body(), t, state(t)["B"])
        g = X.finger_gap(state(t)["D"], H_POST / 2, Z_HEND, others)
        worst = min(worst, g)
    rows.add("손잡이가 축에서 18 mm 이상이고 맨 앞, 쥔 손가락이 다른 것과 떨어짐", HD >= 18 and Z_HEND >= -K.BOARD_T + SK_E + 10 and worst[0] >= X.FING_NEED,
             f"반지름 {HD:g} mm, 앞 끝 {Z_HEND:g}(다른 것의 가장 앞 {-K.BOARD_T + SK_E:g}), 손가락 거리 {worst[0]:.1f} mm({worst[1] or '없음'}), 필요한 거리 {X.FING_NEED:g}")
    tl = {**{f"올림 {k}": v for k, v in X.turn_lock(J_B, hands(1.0)).items()}, **{f"내림 {k}": v for k, v in X.turn_lock(J_B, hands(-1.0)).items()}}
    lk = linkage_lock()
    rows.add(*X.lock_row({"B 축(손 힘의 비틀림)": tl, "링크(관절 마찰 3배)": {f"기울기 {lk[1]:.0f}도": lk[0]}}))
    rows.add(*X.hand_row({"손잡이 올리고 내리기(1 뉴턴 짐은 피스톤에)": hand_table()}))
    pj = [f"pin_pinch({i}).run(0, 1)" for i in range(len(PINNED))]
    J, cpu = X.run_jobs(__file__, [*X.pinch_jobs("nip()", 4), *pj])
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임: 막대, 곧은 자, 멈춤 꼬치, 고리, 바닥판")
    for i, (pin_, (a_, _), (b2, _)) in enumerate(PINNED):
        rows.pinch(pin_pinch(i).merge([J[pj[i]]]), f"손가락 끼임, {pin_}으로 이어진 {a_}{'와' if (ord(a_[-1]) - 0xAC00) % 28 == 0 else '과'} {b2}(핀 둘레 반지름 {PIN_R:g} 만 뺌)")
    rows.stress(stress_rows(), note="손잡이를 움직이는 힘은 10 뉴턴, 잡고 누르는 힘은 50 뉴턴, 가는 막대를 손가락으로 누르는 힘은 10 뉴턴")
    rows.pegs(pulls(), len(H_EAR))
    v, who, n = X.overlap(statics(), movers, [float(t) for t in np.linspace(T0, T1, 27)])
    rows.add("실제 입체끼리 겹침 0", v <= X.TOL_V, f"{n}자세, 모든 짝에서 겹침 최대 {v:.4f} 세제곱 mm{('(' + who + ')') if v > 1e-6 else ''}")
    S, m = statics(), movers(ASM)
    f, b_ = (0, 0, 1), (0, 0, -1)
    stop = {"기둥 앞": X.first_stop(m["흔들 기둥"], [S["F 앞 고리"], m["B 사이 고리"]], f), "기둥 뒤": X.first_stop(m["흔들 기둥"], [S["F 뒤 고리"], m["B 뒤 고리"]], b_),
            "반지름 막대 앞": X.first_stop(m["반지름 막대"], [S["E 앞 고리"]], f), "반지름 막대 뒤": X.first_stop(m["반지름 막대"], [S["벽 귀 E"], m["A 사이 고리"]], b_),
            "빔 앞": X.first_stop(m["빔"], [m["B 앞 고리"], m["A 사이 고리"]], f), "빔 뒤": X.first_stop(m["빔"], [m["B 사이 고리"], m["A 뒤 고리"], m["C 사이 고리"]], b_),
            "피스톤 앞": X.first_stop(m["피스톤"], [m["C 사이 고리"]], f), "피스톤 뒤": X.first_stop(m["피스톤"], [m["C 뒤 고리"]], b_)}
    rows.add("안 빠짐: 고리가 앞뒤를 모두 막음(0.05 mm 씩 옮겨 봄)", all(w > 0.02 and t < 0.8 for t, w in stop.values()), ", ".join(f"{k} {t:.2f} mm" for k, (t, w) in stop.items()))
    # 조립
    z, back = (0, 0, 1), (0, 0, -1)
    hand1 = X.assembly([m["B 핀 꼬치"]], [("B 뒤 고리", m["B 뒤 고리"], z, 30), ("흔들 기둥", m["흔들 기둥"], z, 30), ("B 사이 고리", m["B 사이 고리"], z, 30),
                                     ("빔", m["빔"], z, 30), ("B 앞 고리", m["B 앞 고리"], z, 30)])
    hand2 = X.assembly([m["반지름 막대"]], [("A 꼬치", m["A 핀 꼬치"], back, 30), ("A 사이 고리", m["A 사이 고리"], back, 30), ("빔", m["빔"], back, 30), ("A 뒤 고리", m["A 뒤 고리"], back, 30)])
    hand3 = X.assembly([m["C 핀 꼬치"]], [("C 뒤 고리", m["C 뒤 고리"], z, 30), ("피스톤", m["피스톤"], z, 30), ("C 사이 고리", m["C 사이 고리"], z, 30), ("빔", m["빔"], z, 30)])
    hand3 += X.assembly([m["빔"]], [("손잡이 속심", m["손잡이 속심"], z, 30)])
    unit = m["흔들 기둥"]
    for k in ("B 핀 꼬치", "B 뒤 고리", "B 사이 고리", "빔", "B 앞 고리", "반지름 막대", "A 핀 꼬치", "A 뒤 고리", "A 사이 고리", "손잡이 속심", "C 핀 꼬치", "C 뒤 고리", "C 사이 고리", "피스톤"):
        unit += m[k]
    todo = [*((f"곧은 자 꼬치 {h}", S[f"곧은 자 꼬치 {h}"], z, 30) for h in H_RU), *((f"멈춤 꼬치 {h}", S[f"멈춤 꼬치 {h}"], z, 30) for h in (H_UP, H_DN)),
            ("F 꼬치", S["F 꼬치"], z, 30), ("F 뒤 고리", S["F 뒤 고리"], z, 30), ("벽 귀 E", S["벽 귀 E"], z, 30), ("E 꼬치", S["E 꼬치"], z, 40),
            *((f"벽 귀 꼬치 {h}", S[f"벽 귀 꼬치 {h}"], z, 30) for h in H_EAR),
            ("이어 놓은 링크", unit, z, 45), ("F 앞 고리", S["F 앞 고리"], z, 30), ("E 앞 고리", S["E 앞 고리"], z, 30)]
    od = hand1 + hand2 + hand3 + X.assembly([S["뒤판"], S["바닥판"]], todo)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음(손에 들고 잇는 순서와 뒤판에 거는 순서)", bad_[1] <= X.TOL_V, f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    proud = {"손잡이": Z_HEND, "곧은 자": SK_RU - K.BOARD_T, "멈춤": SK_ST - K.BOARD_T, "F": SK_F - K.BOARD_T, "E": SK_E - K.BOARD_T, "벽 귀": SK_EAR - K.BOARD_T}
    cover = {"F": Z11 + 2.05 <= SK_F - K.BOARD_T <= Z11 + 3, "E": Z31 + 2.05 <= SK_E - K.BOARD_T <= Z31 + 4, "A": Z11 <= Z_A0 <= Z20 - 2.0 and Z31 <= Z_A0 + SK_A <= Z31 + 2,
             "B": Z_B0 >= 0 and Z_B0 + SK_B >= Z21 + 2.05, "C": Z_C0 >= 0 and Z21 <= Z_C0 + SK_C <= Z30 - 0.3, "손잡이": Z20 <= Z_HEND - SK_HA <= Z21,
             "곧은 자": Z11 + 2 <= SK_RU - K.BOARD_T <= Z11 + 3, "멈춤": Z20 + 3 <= SK_ST - K.BOARD_T <= Z30 - 0.3, "벽 귀": Z_PL <= SK_EAR - K.BOARD_T <= Z_PL + 3}
    rows.add("꼬치 길이 5 mm 단위, 15 mm 이상, 뒤판 앞 60 mm 이내, 고리와 부품에 끝까지 걸리고 지나가는 막대에 안 닿음",
             all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and max(proud.values()) <= 60 and all(cover.values()),
             f"{CUT_TXT}. 뒤판 앞으로 " + ", ".join(f"{k} {v:g} mm" for k, v in proud.items()) + (". 틀림 " + ",".join(k for k, v in cover.items() if not v) if not all(cover.values()) else ""))
    cut = sorted((int(p_), int(c_)) for p_, c_ in re.findall(r"(\d+) mm (\d+)개", T[0].split("예요")[0]))
    used_ = [(int(a_), int(b)) for t_ in [T[0].split("예요.", 1)[1], *T[1:]] for a_, b in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_)]
    tally = sorted((n_, sum(c_ for p_, c_ in used_ if p_ == n_)) for n_ in {p_ for p_, _ in used_})
    n_ring = sum("고리" in k for k in {**S0, **movers(ASM)})
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p_["label"] + " " + p_["pose"] for p_ in PARTS] + [c_["use"] for c_ in SKEWERS]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts if "모델" not in t_)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not bad and cut == tally == sorted(_by_len().items()) and 5 <= len(T) <= 9 and named == set(used) and n_ring == RINGS[2]
    rows.add("학생 글: 기호와 어려운 말 없음, 꼬치 길이와 개수, 구멍 이름이 표와 같음, 단계 5에서 9개", ok,
             "맞음" if ok else f"틀림 {bad} {cut} {tally} {named ^ set(used)} 고리 {n_ring}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = {"기둥": ("#c7d2fe", "#3730a3"), "반지름": ("#fca5a5", "#7f1d1d"), "빔": ("#fde68a", "#92400e"), "피스톤": ("#e5e7eb", "#111827")}
ORDER = ("기둥", "피스톤", "빔", "반지름")                  # 뒤에서 앞으로


def front(t):
    """앞에서 본 모양"""
    s = state(t)
    return {"기둥": mv(pillar_plan(), s["pa"], FF), "반지름": mv(rbar_plan(), s["ra"], EE), "빔": mv(beam_plan(), t, s["B"]), "피스톤": mv(piston_plan(), 0, s["C"])}


def draw_assembly():
    f = K.Fig(1300, 1060)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "왼쪽 손잡이를 올렸다 내리면 기둥이 살짝 흔들리고, C와 피스톤은 곧게 위아래로 움직여요. 흐린 모양은 두 끝 자세예요", "s", "start", px=True)
    s_ = 4.6
    f.at(620, 940, s_)
    f.board(cols=("B", "U"), rows=(1, 15))
    f.path(box(-95, 0, 105, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    for t in (T0, T1):
        g = front(t)
        for k in ("빔", "피스톤"):
            f.path(g[k], *COL[k], 1.0, 0.22)
    f.path(ear_plan(), "#bbf7d0", "#166534", 1.0, 0.95)
    f.path(circ(EAR_R, EE).difference(circ(K.SKEWER_D / 2, EE)), "#86efac", "#166534", 1.0, 0.95)
    g = front(ASM)
    for k in ORDER:
        f.path(g[k], *COL[k], 1.0, 0.95)
    st = state(ASM)
    f.path(circ(H_POST / 2, st["D"]).difference(circ(K.SKEWER_D / 2, st["D"])), "#fde68a", "#92400e", 1.6)
    for name, (x, y) in [(H_F, FF), (H_E, EE), *zip(H_RU, ru_xy()), (H_UP, stop_xy()[0]), (H_DN, stop_xy()[1])]:
        f.skewer_end(x, y, name="")
        dx = -7 if name in H_RU[0::2] else (7 if name in H_RU else 0)
        if name in H_RU[1::2]:                          # 오른쪽 줄은 벽 귀 꼬치에 안 가리게 점 아래에
            dx = 0
        f.text(x + dx, y - 1.2 if dx else (y - 6.5 if name in H_RU else y - 8), name, "hn")
    for x, y in [*ear_xy(), *(st[k] for k in "ABCD")]:
        f.skewer_end(x, y, name="")
    B, A, C, D = st["B"], st["A"], st["C"], st["D"]
    f.text(B[0], B[1] + 20, "B", "t")
    f.text(A[0], A[1] + 10, "A", "t")
    f.text(C[0], C[1] + 21, "C", "t")
    f.text(D[0] - 11, D[1], "D", "t")
    f.text(FF[0] - 11, FF[1] + 2, "F", "t")
    f.text(EE[0] + 9, EE[1] + 4, "E", "t")
    f.line(XC + 22, CY_LO, XC + 22, CY_HI, "arr", True, True)
    f.line(B[0] - 9, B[1] - 24, B[0] + 9, B[1] - 24, "arr", True, True)
    f.label(D[0], D[1] - 7, -92, 68, "손잡이 기둥", "start")
    f.label(FF[0], 60, -75, 45, "흔들 기둥 B·F", "start")
    f.label((A[0] + EE[0]) / 2 + 12, EE[1], 34, 163, "반지름 막대 E·A", "start")
    f.label(-30, B[1] + 4, -45, 160, "빔 D·C", "start")
    f.label(C[0] + 3, C[1] - 50, 8, 40, "피스톤 막대와 피스톤", "end")
    f.label(ru_xy()[0][0], ru_xy()[0][1], 20, 22, "곧은 자(꼬치 두 줄)", "end")
    f.label(*stop_xy()[0], -92, 154, "멈춤 꼬치", "start")
    f.label(101, 105, 112, 105, "벽 귀 E", "start")
    for i, t in enumerate((f"피스톤이 {STROKE:.0f} mm 곧게 오르내림", f"기둥 꼭대기 B 는 옆으로 {B_MOVE:.1f} mm 흔들림", f"기둥이 안 흔들리면 C 가 {SAG:.1f} mm 비낌",
                           f"꼬치: {CUT_TXT}", f"멈춤 고리: 2 mm {RINGS[2]}개", f"벽 귀 판의 꼬치: {', '.join(H_EAR)}")):
        f.text(20, 962 + 16 * i, t, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1300, 820)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"beam": (400, 200, 4.2), "pillar": (980, 190, 4.2), "rbar": (250, 500, 4.6), "piston": (680, 500, 4.0), "ear": (1090, 530, 4.0)}
    more = {"beam": [f"D에서 B {HD:g}, B에서 A {AB:g}, B에서 C {CB:g}", f"손잡이 지름 {H_POST:g}"], "pillar": [f"F에서 B {L:g}"], "rbar": [f"E에서 A {RE:g}"],
            "piston": [f"피스톤 폭 {2 * PIS_HW:.1f}"], "ear": [f"둥근 기둥 지름 {2 * EAR_R:g}, 높이 {Z_POST:g}"]}
    for p in PARTS:
        k = p["file"][4:-4]
        m = p["make"]()
        if k == "piston":
            m = flat_make(m.rotate((0, 0, 90)))
        cx, cy, s = at[k]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 14, p["label"].split("(")[0], "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in (b[5] - 0.2, b[2] + 0.3):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 3, hw, -hh - 3, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate([f"세로 {2 * hh:.0f}, 높이 {b[5] - b[2]:.1f}", *more[k]]):
            g.text(cx, cy + hh * s + 46 + 15 * i, tx, "s", "middle", px=True)
    K.notes(g, 750, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 2 mm {RINGS[2]}개.",
                     "더 살 것은 없어요. 뽑을 부품은 하나씩 다섯 가지예요."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    q = front(ASM)
    s = state(ASM)
    link = [q["기둥"], q["피스톤"], q["빔"], q["반지름"]]
    ear = ear_plan()
    a1 = [*H_RU, H_UP, H_DN]
    a2 = [*a1, H_F, H_E, *H_EAR]
    steps = [
        dict(cap=T[0], sk=a1),
        dict(cap=T[1], new=[ear], sk=[H_F, H_E, *H_EAR], sk_old=a1),
        dict(cap=T[2], new=[q["기둥"], q["빔"]], old=[ear], sk_old=a2),
        dict(cap=T[3], new=[q["반지름"]], old=[ear, q["기둥"], q["빔"]], sk_old=a2),
        dict(cap=T[4], new=[q["피스톤"]], old=[ear, q["기둥"], q["빔"], q["반지름"]], sk_old=a2),
        dict(cap=T[5], new=link, old=[ear], sk_old=a2),
        dict(cap=T[6], old=[ear, *link], sk_old=a2),
        dict(cap=T[7], old=[ear, *link], sk_old=a2,
             arrows=[(s["D"][0] - 10, s["D"][1] - 18, s["D"][0] - 10, s["D"][1] + 18), (XC + 16, CY_LO, XC + 16, CY_HI), (s["B"][0] - 12, s["B"][1] - 24, s["B"][0] + 12, s["B"][1] - 24)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("B", "U"), rows=(1, 15), per_row=4, pw=400,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S = GUIDE["steps"], statics()
    m = movers(ASM)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, at, solid: dict(kind="skewer", len=n, at=at, solid=solid)          # noqa: E731
    rg = lambda solid: dict(kind="ring", t=2, solid=solid)                             # noqa: E731
    return dict(turn=0, view=dict(az=26, el=18), steps=[
        dict(text=T[0], add=[*[sk_(SK_RU, h, S[f"곧은 자 꼬치 {h}"]) for h in H_RU], *[sk_(SK_ST, h, S[f"멈춤 꼬치 {h}"]) for h in (H_UP, H_DN)]]),
        dict(text=T[1], add=[sk_(SK_F, H_F, S["F 꼬치"]), rg(S["F 뒤 고리"]), pr("ear", S["벽 귀 E"]), sk_(SK_E, H_E, S["E 꼬치"]),
                             *[sk_(SK_EAR, h, S[f"벽 귀 꼬치 {h}"]) for h in H_EAR]]),
        dict(text=T[2], add=[sk_(SK_B, "B 핀", m["B 핀 꼬치"]), rg(m["B 뒤 고리"]), pr("pillar", m["흔들 기둥"]), rg(m["B 사이 고리"]), pr("beam", m["빔"]), rg(m["B 앞 고리"])]),
        dict(text=T[3], add=[sk_(SK_A, "A 핀", m["A 핀 꼬치"]), pr("rbar", m["반지름 막대"]), rg(m["A 사이 고리"]), rg(m["A 뒤 고리"])]),
        dict(text=T[4], add=[sk_(SK_HA, "손잡이", m["손잡이 속심"]), sk_(SK_C, "C 핀", m["C 핀 꼬치"]), rg(m["C 뒤 고리"]), pr("piston", m["피스톤"]), rg(m["C 사이 고리"])]),
        dict(text=T[5], add=[]),
        dict(text=T[6], add=[rg(S["E 앞 고리"]), rg(S["F 앞 고리"])]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
