# 341 메뚜기 빔 기관 — 출력만으로 만들기
# 빔의 오른쪽 끝(기둥 핀)은 바닥에서 선 흔들 기둥 A 꼭대기가, 빔 가운데(가운데 핀)는 반지름 막대 B 가 잡는다.
# B 와 빔의 두 토막 길이가 모두 70 mm 라서 빔 왼쪽 끝(피스톤 핀)은 거의 곧은 세로선을 오르내리고, 가운데 핀에서 내려온 연결 막대가 크랭크를 따라 돌린다.
# 손으로는 B 를 왼쪽으로 늘린 손잡이만 움직인다. 크랭크는 따라 도는 것(왔다 갔다)이며 피스톤의 두 멈춤 때문에 죽은 점에 닿지 않는다.
# 크랭크를 손으로 돌리는 방식은 시험에서 핀 관절 끼임이 100 N 안팎으로 한도를 넘어 쓰지 않았다(그래서 손잡이가 크랭크에 없다).
# 원본(src/mm507/models/m341.ts, kit/k341.ts, docs/mm507-sheets/341.md)과 다르게 한 것은 GUIDE.simplify.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 모든 자세는 B 와 빔의 기울기 phi(도) 하나로 정해진다.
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

NO = 341
NAME = "메뚜기 빔 기관"
MODEL = "m341"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_O, H_A, H_STOP = "D14", "Q2", "D3"                   # 반지름 막대 벽 핀, 흔들 기둥 아래 핀, 피스톤 아래 멈춤
H_WALL = ["C8", "E8", "C10", "E10"]                    # 실린더 벽 몫(아래 두 개는 위 멈춤)
H_ST = ["H1", "J1", "L1", "N1", "H2", "N2", "H3", "N3", "H4", "J4", "L4", "N4"]   # 크랭크 받침을 거는 꼬치(한 손 50 N 에 안 뽑히게 열두 개)
OO, AA, STOP = K.hole(H_O), K.hole(H_A), K.hole(H_STOP)
CC = K.hole("K2")                                      # 크랭크 축(받침에 한 몸인 굵은 기둥이 섬)
XC = OO[0]                                             # 피스톤이 지나는 곧은 선
LB = 70.0                                              # 반지름 막대 길이 = 빔의 두 토막 길이
PL = 120.0                                             # 흔들 기둥 길이
CR, ROD = 25.0, 102.0                                  # 크랭크 반지름, 연결 막대 길이
HR = 40.5                                              # 벽 핀에서 손잡이까지

# ═════════════════ 앞뒤(뒤판 앞면이 0) ═════════════════
Z10, Z11 = 2.6, 7.2                                    # 첫째 층: 반지름 막대, 흔들 기둥, 피스톤
Z20, Z21 = 9.35, 13.95                                 # 둘째 층: 빔, 크랭크
Z30, Z31 = 16.1, 20.7                                  # 셋째 층: 연결 막대
ST_T = 4.0                                             # 크랭크 받침 판 앞면
Z_CB = ST_T + 0.15                                     # 크랭크 뒤 통의 뒤 끝(긴 축받이)
Z_BOSS = 16.0                                          # 벽 핀 둘레 통의 앞 끝(긴 축받이)
Z_HEND = 34.5                                          # 손잡이 기둥의 앞 끝
SK_O, SK_FIX, SK_Q, SK_PIN, SK_P, SK_W, SK_ST = 25, 15, 25, 15, 15, 15, 15   # SK_O: D14 벽 핀(긴 통 앞의 고리까지 걸림)
Z_PIN0, Z_P0 = 0.2, 9.4                                # 움직이는 핀 꼬치의 뒤 끝(피스톤·기둥·가운데 핀, 크랭크 핀)

# ═════════════════ 모양 치수 ═════════════════
W_B, R_BO, R_BQ = 8.0, 7.0, 18.0                       # 반지름 막대 폭, 벽 핀 눈, 가운데 핀 쪽 둥근 판
W_HA, R_HA = 14.0, 7.0                                 # 손잡이 쪽 팔 폭, 끝 둥글기
Z_ARM = 6.2                                            # 손잡이 쪽 팔의 앞면(1 mm 낮춰 쥔 손가락 자리를 냄. 대신 팔을 넓힘)
H_POST = 12.0                                          # 손잡이 기둥 지름
R_BE, R_BR, R_BM, BELLY = 9.0, 18.0, 26.0, 20.0        # 빔의 피스톤 끝 눈, 기둥 끝 눈, 가운데 둥근 판, 가운데가 아래로 불룩한 만큼
W_P, R_PA, R_PR = 10.0, 8.0, 11.0                       # 흔들 기둥
W_R, R_RP, R_RQ = 7.0, 7.0, 26.0                       # 연결 막대, 위쪽 둥근 판
W_C, R_CC, R_CP = 10.0, 8.0, 7.0                       # 크랭크
POST_D = 9.4                                           # 크랭크가 도는 받침 기둥
R_BOSS = 7.0                                           # 크랭크 뒤 통
BORE_C = POST_D + 0.4
PIS_HW = 10.0 - 1.5 - K.SKEWER_D / 2                   # 피스톤 반폭(꼬치 굵기에 따라)
FL_HW, FL_H = 9.0, 7.0                                 # 피스톤 아래 테(멈춤)
PIS_L = 52.0                                           # 피스톤 핀에서 테 아래 끝까지
PIS_EYE = 7.0
PLATE = (-36.0, 12.0, 36.0, 56.0)                      # 크랭크 받침 판
RHO, G9 = 1.24e-3, 9.81e-3


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=64):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=64):
    return K.prism(circ(r, c, n), z0, z1)


def ang(p, q):
    return math.atan2(q[1] - p[1], q[0] - p[0]) / DEG


def mv(g, a, c):
    return affinity.translate(affinity.rotate(g, a, origin=(0, 0)), *c)


# ═════════════════ 움직임(닫힌 식) ═════════════════
def cross(c0, r0, c1, r1, key):
    dx, dy = c1[0] - c0[0], c1[1] - c0[1]
    d = math.hypot(dx, dy)
    a = (r0 * r0 - r1 * r1 + d * d) / (2 * d)
    h = math.sqrt(r0 * r0 - a * a)
    m = (c0[0] + a * dx / d, c0[1] + a * dy / d)
    return max([(m[0] - h * dy / d, m[1] + h * dx / d), (m[0] + h * dy / d, m[1] - h * dx / d)], key=key)


def linkage(phi):
    """크랭크를 뺀 링크: 가운데 핀 Q, 기둥 핀 R, 피스톤 핀 E"""
    Q = (OO[0] + LB * math.cos(phi * DEG), OO[1] - LB * math.sin(phi * DEG))
    R = cross(Q, LB, AA, PL, lambda p: p[1])
    return Q, R, (2 * Q[0] - R[0], 2 * Q[1] - R[1])


def state(phi):
    """기울기 phi(도) → 가운데 핀 Q, 기둥 핀 R, 피스톤 핀 E, 크랭크 핀 P, 손잡이 H, 크랭크 각 th"""
    Q, R, E = linkage(phi)
    d = math.dist(CC, Q)
    th = math.atan2(Q[1] - CC[1], Q[0] - CC[0]) + math.acos((CR * CR + d * d - ROD * ROD) / (2 * CR * d))
    P = (CC[0] + CR * math.cos(th), CC[1] + CR * math.sin(th))
    H = (OO[0] - HR * math.cos(phi * DEG), OO[1] + HR * math.sin(phi * DEG))
    return dict(Q=Q, R=R, E=E, P=P, H=H, th=th / DEG, phi=phi)


def _solve_phi(f, lo=2.0, hi=40.0):
    for _ in range(60):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if f(m) > 0 else (lo, m)
    return (lo + hi) / 2


# 두 끝: 피스톤 테가 벽 아래 꼬치(위 멈춤)와 아래 멈춤 꼬치에 닿는 자세
EY_HI = K.hole(H_WALL[0])[1] - K.SKEWER_D / 2 + PIS_L - FL_H
EY_LO = STOP[1] + K.SKEWER_D / 2 + PIS_L
PHI0 = _solve_phi(lambda p: linkage(p)[2][1] - EY_HI) + 0.002
PHI1 = _solve_phi(lambda p: linkage(p)[2][1] - EY_LO) - 0.002
FINE = [state(float(t)) for t in np.linspace(PHI0, PHI1, 241)]
STROKE = FINE[0]["E"][1] - FINE[-1]["E"][1]
POSES = [float(t) for t in np.linspace(PHI0, PHI1, 13)]
ASM = 15.0
RX0, RX1 = min(s["R"][0] for s in FINE), max(s["R"][0] for s in FINE)
TH0, TH1 = FINE[0]["th"], FINE[-1]["th"]


def dead_phi():
    """크랭크의 두 죽은 점(크랭크와 연결 막대가 한 줄)이 되는 기울기"""
    def gap(p, length):
        q = (OO[0] + LB * math.cos(p * DEG), OO[1] - LB * math.sin(p * DEG))
        return math.dist(CC, q) - length
    return _solve_phi(lambda p: gap(p, ROD + CR), -10.0, 60.0), _solve_phi(lambda p: gap(p, ROD - CR), -10.0, 60.0)


# ═════════════════ 평면 윤곽(저마다의 좌표) ═════════════════
def b_outline():
    """반지름 막대(벽 핀 O 가 원점, +x 가 가운데 핀, 반대쪽이 손잡이)"""
    return unary_union([K.stadium((0, 0), (LB, 0), W_B), K.stadium((-HR, 0), (0, 0), W_HA), circ(R_BO), circ(R_BQ, (LB, 0)), circ(R_HA, (-HR, 0))])


def b_plan():
    return b_outline().difference(unary_union([K.turn_hole(0, 0), K.turn_hole(LB, 0)]))


def beam_outline():
    """빔(피스톤 핀 E 가 원점, +x 가 기둥 핀 R)"""
    body = Polygon([(0, R_BE - 1), (2 * LB, R_BE - 1), (2 * LB, -R_BE + 1), (LB, -BELLY), (0, -R_BE + 1)])
    return unary_union([body, circ(R_BE), circ(R_BM, (LB, 0)), circ(R_BR, (2 * LB, 0))])


def beam_plan():
    return beam_outline().difference(unary_union([K.fit_hole(0, 0), K.fit_hole(LB, 0), K.fit_hole(2 * LB, 0)]))


def pillar_outline():
    return unary_union([K.stadium((0, 0), (PL, 0), W_P), circ(R_PA), circ(R_PR, (PL, 0))])


def pillar_plan():
    return pillar_outline().difference(unary_union([K.turn_hole(0, 0), K.turn_hole(PL, 0)]))


def rod_outline():
    """연결 막대(크랭크 핀 P 가 원점, +x 가 가운데 핀)"""
    return unary_union([K.stadium((0, 0), (ROD, 0), W_R), circ(R_RP), circ(R_RQ, (ROD, 0))])


def rod_plan():
    return rod_outline().difference(unary_union([K.turn_hole(0, 0), K.turn_hole(ROD, 0)]))


def crank_outline():
    return unary_union([K.stadium((0, 0), (CR, 0), W_C), circ(R_CC), circ(R_CP, (CR, 0))])


def crank_plan():
    return crank_outline().difference(unary_union([circ(BORE_C / 2), K.fit_hole(CR, 0)]))


def piston_outline():
    """피스톤(핀 E 가 원점, 아래로)"""
    return unary_union([circ(PIS_EYE), box(-PIS_HW, -PIS_L + FL_H - 0.5, PIS_HW, 0), box(-FL_HW, -PIS_L, FL_HW, -PIS_L + FL_H)])


def piston_plan():
    return piston_outline().difference(K.turn_hole(0, 0))


def st_xy():
    return [K.hole(h) for h in H_ST]


def wall_xy():
    return [K.hole(h) for h in H_WALL]


def plate_outline():
    return box(*PLATE).buffer(-3.0).buffer(3.0, 8)


def plate_plan():
    return plate_outline().difference(unary_union([K.fit_hole(*c) for c in st_xy()]))


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def b_body():
    """손잡이 기둥을 뺀 반지름 막대(손잡이 쪽 팔은 앞면이 낮음)"""
    return K.prism(b_plan(), Z10, Z11) - K.prism(box(-HR - R_HA - 1.0, -20.0, -10.0, 20.0), Z_ARM, Z11 + 1.0)


@lru_cache(None)
def b_local():
    m = b_body()
    m += cyl(R_BO, Z11 - 0.01, Z_BOSS) - cyl(K.TURN_D / 2, Z11 - 1, Z_BOSS + 1)
    return m + cyl(H_POST / 2, Z_ARM - 0.01, Z_HEND, (-HR, 0), 128)


@lru_cache(None)
def beam_local():
    return K.prism(beam_plan(), Z20, Z21)


@lru_cache(None)
def pillar_local():
    return K.prism(pillar_plan(), Z10, Z11)


@lru_cache(None)
def rod_local():
    return K.prism(rod_plan(), Z30, Z31)


@lru_cache(None)
def crank_local():
    """크랭크: 팔과, 뒤로 뻗은 통(받침 기둥을 길게 감싸 덜 기울게)"""
    return K.prism(crank_plan(), Z20, Z21) + K.prism(circ(R_BOSS).difference(circ(BORE_C / 2)), Z_CB, Z20 + 0.01)


@lru_cache(None)
def piston_local():
    return K.prism(piston_plan(), Z10, Z11)


@lru_cache(None)
def stand_asm():
    """크랭크 받침: 판 + 크랭크가 도는 굵은 기둥(한 몸)"""
    return K.prism(plate_plan(), 0.0, ST_T) + cyl(POST_D / 2, ST_T - 0.01, Z21, CC, 128)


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
    holes = [OO, AA, STOP, *wall_xy(), *st_xy()]
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(unary_union([K.fit_hole(*c) for c in holes])), -K.BOARD_T, 0),
         "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "크랭크 받침": stand_asm(),
         "벽 핀 꼬치": board_sk(OO, SK_O), "벽 핀 뒤 고리": ring(OO, 0.1), "벽 핀 앞 고리": ring(OO, Z_BOSS + 0.05),
         "기둥 밑 꼬치": board_sk(AA, SK_FIX), "기둥 밑 뒤 고리": ring(AA, 0.1), "기둥 밑 앞 고리": ring(AA, Z11 + 0.05),
         "멈춤 꼬치": board_sk(STOP, SK_W)}
    for h, c in zip(H_WALL, wall_xy()):
        d[f"벽 꼬치 {h}"] = board_sk(c, SK_W)
    for h, c in zip(H_ST, st_xy()):
        d[f"받침 꼬치 {h}"] = board_sk(c, SK_ST)
    return d


def movers(phi):
    s = state(phi)
    Q, R, E, P = s["Q"], s["R"], s["E"], s["P"]
    return {"반지름 막대": place(b_local(), -phi, OO), "빔": place(beam_local(), ang(E, R), E), "흔들 기둥": place(pillar_local(), ang(AA, R), AA),
            "연결 막대": place(rod_local(), ang(P, Q), P), "크랭크": place(crank_local(), s["th"], CC), "피스톤": place(piston_local(), 0.0, E),
            "가운데 핀 꼬치": sk(Q, Z_PIN0, Z_PIN0 + SK_Q), "가운데 뒤 고리": ring(Q, 0.1), "가운데 사이 고리": ring(Q, Z11 + 0.05),
            "가운데 빔 앞 고리": ring(Q, Z21 + 0.05), "가운데 앞 고리": ring(Q, Z31 + 0.05),
            "기둥 핀 꼬치": sk(R, Z_PIN0, Z_PIN0 + SK_PIN), "기둥 핀 뒤 고리": ring(R, 0.1), "기둥 핀 사이 고리": ring(R, Z11 + 0.05),
            "피스톤 핀 꼬치": sk(E, Z_PIN0, Z_PIN0 + SK_PIN), "피스톤 핀 뒤 고리": ring(E, 0.1), "피스톤 핀 사이 고리": ring(E, Z11 + 0.05),
            "크랭크 핀 꼬치": sk(P, Z_P0, Z_P0 + SK_P), "크랭크 핀 사이 고리": ring(P, Z21 + 0.05), "크랭크 핀 앞 고리": ring(P, Z31 + 0.05)}


# ═════════════════ 부품, 꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


FLAT = "눕혀서 뽑아요(서포트 없이)"
PARTS = [
    dict(file="341-beam.stl", label="빔(가운데가 둥근 긴 막대)", count=1, make=lambda: flat_make(beam_local()), pose=FLAT),
    dict(file="341-radius.stl", label="반지름 막대 B(손잡이 기둥과 벽 핀 통이 한 몸)", count=1, make=lambda: flat_make(b_local()), pose="평평한 뒷면을 바닥에 놓고 손잡이 기둥과 통이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="341-pillar.stl", label="흔들 기둥 A", count=1, make=lambda: flat_make(pillar_local()), pose=FLAT),
    dict(file="341-rod.stl", label="연결 막대", count=1, make=lambda: flat_make(rod_local()), pose=FLAT),
    dict(file="341-crank.stl", label="크랭크(뒤에 긴 통이 한 몸)", count=1, make=lambda: flat_make(crank_local().rotate((180, 0, 0))), pose="평평한 앞면을 바닥에 놓고 통이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="341-piston.stl", label="피스톤(아래 테가 멈춤)", count=1, make=lambda: flat_make(piston_local()), pose=FLAT),
    dict(file="341-stand.stl", label="크랭크 받침(굵은 기둥이 한 몸)", count=1, make=lambda: flat_make(stand_asm()), pose="판을 바닥에 놓고 기둥이 위로 서게 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_Q, count=1, use="가운데 핀(빔, 반지름 막대, 연결 막대)", at=["빔 가운데"]),
    dict(len=SK_O, count=1, use="반지름 막대의 벽 핀", at=[H_O]),
    dict(len=SK_FIX, count=1, use="기둥 밑 핀", at=[H_A]),
    dict(len=SK_PIN, count=2, use="기둥 핀과 피스톤 핀", at=["빔 끝"]),
    dict(len=SK_P, count=1, use="크랭크 핀", at=["크랭크"]),
    dict(len=SK_W, count=5, use="피스톤 양옆 벽과 아래 멈춤", at=[*H_WALL, H_STOP]),
    dict(len=SK_ST, count=len(H_ST), use="크랭크 받침", at=list(H_ST)),
]
RINGS = {2: 14, 4: 0}
BUY = []


def _by_len():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return by


CUT_TXT = ", ".join(f"{n} mm {c}개" for n, c in sorted(_by_len().items(), reverse=True))

GUIDE = dict(
    principle="빔의 오른쪽 끝은 흔들 기둥 A가 받치고, 빔 가운데는 반지름 막대 B가 붙잡아요. B와 빔의 반쪽 길이가 같아서, 기둥이 메뚜기 다리처럼 좌우로 흔들리는 동안 빔 왼쪽 끝은 거의 곧게 오르내려요. 빔 가운데에서 내려온 연결 막대는 크랭크를 돌려요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 크랭크 받침을 뒤판에 대고 15 mm 꼬치 12개를 {', '.join(H_ST)} 구멍에 뒤판 뒷면과 나란하게 앞에서 꽂아요.",
        f"15 mm 꼬치 5개를 {', '.join(H_WALL)}, {H_STOP} 구멍에 뒤판 뒷면과 나란하게 꽂아요. 피스톤의 벽과 아래 멈춤이에요.",
        f"25 mm 꼬치 1개를 {H_O} 구멍에, 15 mm 꼬치 1개를 {H_A} 구멍에 뒤판 뒷면과 나란하게 꽂고, 2 mm 멈춤 고리를 1개씩 끼워 뒤판에 닿게 밀어요.",
        "책상에서 이어요. 빔 가운데 구멍에 25 mm 꼬치 1개를 꼭 끼워요. 뒤에는 2 mm 멈춤 고리, 반지름 막대 B, 2 mm 멈춤 고리 순서가 되게, 앞에는 2 mm 멈춤 고리, 연결 막대, 2 mm 멈춤 고리 순서가 되게 끼워요.",
        "빔의 양 끝 구멍에 15 mm 꼬치 1개씩 꼭 끼워요. 오른쪽 끝 뒤에는 2 mm 멈춤 고리, 흔들 기둥 A, 2 mm 멈춤 고리를, 왼쪽 끝 뒤에는 2 mm 멈춤 고리, 피스톤, 2 mm 멈춤 고리를 끼워요.",
        "크랭크의 작은 구멍에 15 mm 꼬치 1개를 꼭 끼우고 앞쪽에 2 mm 멈춤 고리를 1개 끼워요. 크랭크를 통이 뒤로 가게 하여 큰 구멍을 받침의 굵은 기둥에 씌워요.",
        f"이어 놓은 빔을 앞에서 대어 B를 {H_O} 꼬치에, 흔들 기둥을 {H_A} 꼬치에 끼우고, 피스톤은 벽 꼬치 사이에 넣고, 연결 막대의 아래 구멍은 크랭크 핀에 끼워요. {H_O}, {H_A}, 크랭크 핀의 앞에 2 mm 멈춤 고리를 1개씩 끼워요.",
        "왼쪽 위 손잡이 기둥만 잡고 천천히 올렸다 내렸다 해요. 빔이 끄덕이고 기둥이 좌우로 흔들려요. 피스톤은 곧게 오르내리고 크랭크는 왔다 갔다 돌아요. 크랭크는 손으로 돌리지 않아요.",
    ],
    ask=["손잡이를 움직일 때 빔의 오른쪽 끝과 왼쪽 끝은 각각 어떤 길을 갈까요? 눈으로 따라가 비교해 봐요.",
         "진짜 기관의 크랭크는 무거운 바퀴와 함께 계속 돌아요. 우리 크랭크가 왔다 갔다만 하는 까닭은 무엇일까요?"],
    simplify=[
        "김(증기)은 빼고, 손으로 반지름 막대의 손잡이를 움직여요. 원본에는 없는 손잡이예요.",
        "원본은 크랭크가 계속 돌지만 여기서는 반 바퀴가 안 되게 왔다 갔다 해요. 크랭크가 한 줄로 펴지는 자리까지 가면 무거운 바퀴가 없어 멈출 수 있어서, 피스톤 테가 그 앞에서 멈추게 했어요. 크랭크를 손으로 돌리면 막대 사이에서 손가락이 세게 눌릴 수 있어요.",
        f"구멍 격자에 맞춰 벽 핀은 {H_O}, 기둥 밑 핀은 {H_A}, 크랭크 축은 K2로 옮겼어요. 모델에서 벽 핀은 3.5 mm, 기둥 밑 핀은 9.7 mm, 크랭크 축은 8.2 mm 옮긴 거예요. 반지름 막대와 빔의 반쪽은 {LB:g} mm(모델 67.5에서 70), 기둥은 {PL:g} mm, 연결 막대는 {ROD:g} mm, 크랭크 반지름은 {CR:g} mm(모델 11, 크랭크가 잠기지 않게 늘림)예요.",
        "실린더와 뚜껑, 십자머리, 피스톤 막대는 뺐어요. 피스톤 하나가 꼬치 네 개로 세운 벽 사이를 오르내리고, 아래 테가 벽의 아래 꼬치와 맨 아래 꼬치에 닿아 멈춰요.",
        f"빔의 가운데와 막대 끝에 둥근 판을 크게 붙였어요. 막대 사이가 가위처럼 좁아지는 곳에 손가락이 끼지 않게 하려는 거예요. 빔 아랫선도 원본의 둥근 배 대신 곧은 두 변이에요.",
        "피스톤의 길은 아주 조금(1 mm보다 훨씬 작게) 휘어요. 벽 꼬치와의 틈은 한쪽 1.5 mm예요.",
        "손을 놓으면 그 자리에 멈추거나 무게 때문에 빔 왼쪽이 천천히 내려갈 수 있어요.",
        "흔들 기둥과 빔을 앞뒤로 겹치고, 연결 막대를 맨 앞에 두었어요. 원본의 나사와 받침 고리 대신 꼬치와 멈춤 고리를 써요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트로 해요. "
         "막대가 뻑뻑하면 구멍 안을 꼬치로 몇 번 돌려 다듬어요. 크랭크가 받침 기둥에서 뻑뻑하면 크랭크의 큰 구멍을 사포로 다듬어요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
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
    for nm, m, pl in (("B", b_local(), b_plan()), ("beam", beam_local(), beam_plan()), ("pillar", pillar_local(), pillar_plan()),
                      ("rod", rod_local(), rod_plan()), ("crank", crank_local(), crank_plan()), ("piston", piston_local(), piston_plan())):
        out[nm] = (mass_g(m) * G9, (pl.centroid.x, pl.centroid.y))
    return out


BODIES = ["B", "beam", "pillar", "rod", "crank"]
# 관절: (+ 힘을 받는 몸, - 힘을 받는 몸(None 은 고정), 마찰 반지름). E 는 늘어진 피스톤의 핀
JOINTS = {"O": ("B", None), "QB": ("beam", "B"), "QN": ("beam", "rod"), "R": ("beam", "pillar"), "P": ("rod", "crank"), "A0": ("pillar", None), "C": ("crank", None)}
JOINT_K = 3.0                                          # 핀이 앞뒤로 어긋난 비틀림까지 쳐서 관절 마찰을 3배로 봄


def angles(s):
    return {"B": -s["phi"] * DEG, "beam": ang(s["E"], s["R"]) * DEG, "pillar": ang(AA, s["R"]) * DEG, "rod": ang(s["P"], s["Q"]) * DEG, "crank": s["th"] * DEG, None: 0.0}


def solve(phi, mu, way, extra=1.0, weigh=True):
    """평면 평형(마찰 되풀이). way: +1 기울기가 커짐(손잡이 올림, 피스톤 내려감), -1 반대. extra: 피스톤이 가는 쪽을 막는 짐 N.
    벽 핀(O)의 마찰은 빼고 셈(따로). 돌려줌 (반지름 막대에 way 쪽으로 드는 돌림힘 N mm, 가운데 핀이 B 에 주는 힘). 안 풀리면(잠김) (inf, None)"""
    s, W = state(phi), weights()
    at = {"O": OO, "QB": s["Q"], "QN": s["Q"], "R": s["R"], "P": s["P"], "A0": AA, "C": CC}
    rad = {j: (BORE_C / 2 if j == "C" else K.TURN_D / 2) for j in JOINTS}
    a0, a1 = angles(s), angles(state(phi + 1e-4))
    om = {b: (a1[b] - a0[b]) / 1e-4 * way for b in a0}
    vE = (state(phi + 1e-4)["E"][1] - s["E"][1]) * way
    hang = (W["piston"][0] if weigh else 0.0) + math.copysign(extra, vE)        # 피스톤 핀이 빔을 아래로 당기는 힘
    org = {"B": OO, "beam": s["E"], "pillar": AA, "rod": s["P"], "crank": CC}
    js, fr, frE = list(JOINTS), {j: 0.0 for j in JOINTS}, 0.0
    for it in range(400):
        M, q = np.zeros((15, 2 * len(js) + 1)), np.zeros(15)

        def add(body, col, F, p):
            i = 3 * BODIES.index(body)
            M[i:i + 3, col] += (F[0], F[1], (p[0] * F[1] - p[1] * F[0]) / 50.0)

        def load(body, F, p):
            i = 3 * BODIES.index(body)
            q[i:i + 3] -= (F[0], F[1], (p[0] * F[1] - p[1] * F[0]) / 50.0)

        def twist(body, m):
            q[3 * BODIES.index(body) + 2] -= m / 50.0
        for k, j in enumerate(js):
            b1, b2 = JOINTS[j]
            for c, F in ((0, (1.0, 0.0)), (1, (0.0, 1.0))):
                add(b1, 2 * k + c, F, at[j])
                if b2:
                    add(b2, 2 * k + c, (-F[0], -F[1]), at[j])
        M[2, -1] = 1.0 / 50.0                          # 반지름 막대에 거는 돌림힘
        if weigh:
            for body in BODIES:
                c, r = W[body][1], a0[body]
                load(body, (0, -W[body][0]), (org[body][0] + c[0] * math.cos(r) - c[1] * math.sin(r), org[body][1] + c[0] * math.sin(r) + c[1] * math.cos(r)))
        load("beam", (0, -hang), s["E"])
        twist("beam", -math.copysign(frE, om["beam"]))
        for j in js:
            b1, b2 = JOINTS[j]
            m = -math.copysign(fr[j], om[b1] - om[b2] if b2 else om[b1])
            twist(b1, m)
            if b2:
                twist(b2, -m)
        x = np.linalg.solve(M, q)
        new = {j: (0.0 if j == "O" else mu * JOINT_K * math.hypot(x[2 * k], x[2 * k + 1]) * rad[j]) for k, j in enumerate(js)}
        nE = mu * JOINT_K * abs(hang) * K.TURN_D / 2
        diff = max(max(abs(new[j] - fr[j]) for j in js), abs(nE - frE))
        fr = {j: (fr[j] + new[j]) / 2 for j in js}
        frE = (frE + nE) / 2
        if not np.isfinite(x).all() or abs(x[-1]) > 1e5:
            return math.inf, None
        if it > 8 and diff < 1e-6:
            k = js.index("QB")
            return -way * float(x[-1]), (-float(x[2 * k]), -float(x[2 * k + 1]))
    return math.inf, None


def linkage_lock():
    """손잡이를 움직이는 힘이 끝없이 커지기 시작하는 마찰 계수(가장 나쁜 자세, 피스톤 짐 1 N 과 제 무게: 따라 도는 크랭크는 제 무게만 받아도 스스로 잠길 수 있음): (값, 기울기)"""
    worst = (4.0, 0.0)
    for t in np.linspace(PHI0, PHI1, 15):
        for way in (1.0, -1.0):
            base = solve(float(t), 0.0, way)[0]
            lo, hi = 0.0, 4.0
            for _ in range(9):
                m = (lo + hi) / 2
                T = solve(float(t), m, way)[0]
                ok = math.isfinite(T) and 0 < T < 20 * max(abs(base), HR)
                lo, hi = (m, hi) if ok else (lo, m)
            if lo < worst[0]:
                worst = (lo, float(t))
    return worst


J_O = X.Journal((Z10, Z10 + 2.0), (Z_BOSS - 2.0, Z_BOSS), (K.TURN_D / 2, K.TURN_D / 2), 5.0, 5.0)


def hands(way=1.0):
    return X.pushes((HR, 0.0, Z_HEND - 7.5), (HR, 0.0, Z_HEND), (0.0, way, 0.0))


@lru_cache(None)
def hand_table():
    """마찰마다 {경우: 손 힘}(기울기 13자세, 두 방향 가운데 가장 큰 값). 벽 핀 마찰은 손 힘과 함께 셈"""
    out = {}
    for mu in X.MUS:
        worst = {}
        for t in POSES:
            for way in (1.0, -1.0):
                T, F = solve(t, mu, way)
                if F is None:
                    return {m: {"잠김": math.inf} for m in X.MUS}
                a = (t - 180.0) * DEG                                   # 손잡이를 +x 로 놓은 좌표로
                c, sn = math.cos(a), math.sin(a)
                f = (c * F[0] - sn * F[1], sn * F[0] + c * F[1], 0.0)
                got = X.turn_need(J_O, mu, hands(-way), loads=[(f, (0.0, 0.0, (Z10 + Z11) / 2))], torque=max(T, 0.0))
                for k, v in got.items():
                    worst[k] = max(worst.get(k, 0.0), v)
        out[mu] = worst
    return out


def stress_rows():
    d, H = K.SKEWER_D, X.HOLD
    mid1, mid2, mid3 = (Z10 + Z11) / 2, (Z20 + Z21) / 2, (Z30 + Z31) / 2
    sk_w = math.pi * d ** 3 / 32
    push = 10.0
    tube = lambda D: math.pi * D ** 3 / 32                                  # noqa: E731
    out = [("손잡이 기둥 밑동(10 뉴턴으로 끝에서 밀 때)", push * (Z_HEND - Z_ARM) / tube(H_POST), X.LIM_X),
           ("손잡이 팔 앞뒤 굽힘(손잡이를 10 뉴턴으로 뒤로 누를 때)", push * HR / (W_HA * (Z_ARM - Z10) ** 2 / 6), X.LIM_P),
           ("벽 핀 꼬치(손잡이를 10 뉴턴으로 끝에서 밀 때)", push * Z_HEND / sk_w, X.LIM_SK),
           ("벽 핀 꼬치(반지름 막대를 50 뉴턴으로 누를 때)", X.skewer(H, mid1, d, "외팔"), X.LIM_SK),
           ("기둥 밑 꼬치(흔들 기둥을 50 뉴턴으로 누를 때)", X.skewer(H, mid1, d, "외팔"), X.LIM_SK),
           ("벽과 멈춤 꼬치(피스톤을 50 뉴턴으로 밀 때)", X.skewer(H, mid1, d, "외팔"), X.LIM_SK),
           ("가운데 핀(빔과 옆 층 사이 50 뉴턴)", X.skewer(H, max(mid2 - mid1, mid3 - mid2), d, "외팔"), X.LIM_SK),
           ("기둥 핀과 피스톤 핀(두 층 사이 50 뉴턴)", X.skewer(H, mid2 - mid1, d, "외팔"), X.LIM_SK),
           ("크랭크 핀(두 층 사이 50 뉴턴)", X.skewer(H, mid3 - mid2, d, "외팔"), X.LIM_SK),
           ("크랭크 받침 기둥 밑동(크랭크를 50 뉴턴으로 누를 때)", X.post_stress(H * (mid2 - ST_T), POST_D / 2), X.LIM_X),
           ("크랭크 받침 판(기둥이 판을 굽힘, 크랭크를 50 뉴턴으로 누를 때)", X.beta_post(H * (mid2 - ST_T), POST_D / 2, ST_T), X.LIM_P)]
    for nm, ln, w, t in (("반지름 막대", LB, W_B, Z11 - Z10), ("빔", 2 * LB, 2 * R_BE - 2, Z21 - Z20), ("흔들 기둥", PL, W_P, Z11 - Z10), ("연결 막대", ROD, W_R, Z31 - Z30)):
        out.append((f"{nm} 앞뒤 굽힘(가운데를 10 뉴턴으로 누를 때)", 10.0 * ln / 4 / (w * t ** 2 / 6), X.LIM_P))
    for nm, w, t in (("빔 끝 눈", 2 * R_BE - K.FIT_D, Z21 - Z20), ("흔들 기둥 눈", 2 * R_PA - K.TURN_D, Z11 - Z10), ("연결 막대 아래 눈", 2 * R_RP - K.TURN_D, Z31 - Z30),
                     ("피스톤 눈", 2 * PIS_EYE - K.TURN_D, Z11 - Z10), ("크랭크 핀 눈", 2 * R_CP - K.FIT_D, Z21 - Z20)):
        out.append((f"{nm} 핀 구멍 둘레(50 뉴턴으로 당길 때)", X.KT_HOLE * H / (w * t), X.LIM_P))
    out.append(("피스톤 몸 당김(50 뉴턴)", H / (2 * PIS_HW * (Z11 - Z10)), X.LIM_P))
    return out


def pulls():
    pl = plate_outline()
    x0, y0, x1, y1 = pl.bounds
    pts = [(CC[0], CC[1], Z21), *[(x, y, ST_T) for x in (x0, x1) for y in (y0, y1)]]
    return X.anchor_pull(pl, st_xy(), {"크랭크 받침": pts})


# ═════════════════ 끼임 ═════════════════
PIN_R = 11.0                                           # 핀으로 이어진 짝은 핀 가운데에서 이 반지름 안만 뺌


def pinch_bodies(e):
    fat = lambda g: g.buffer(e, 8) if e else g                                 # noqa: E731
    out = {"반지름 막대": ("B", fat(b_outline()), Z11),
           "손잡이 기둥": ("B", fat(circ(H_POST / 2, (-HR, 0))), Z_HEND),
           "벽 핀 통": ("B", fat(circ(R_BO)), Z_BOSS),
           "빔": ("M", fat(beam_outline()), Z21),
           "흔들 기둥": ("P", fat(pillar_outline()), Z11),
           "피스톤": ("H", fat(piston_outline()), Z11),
           "연결 막대": ("N", fat(rod_outline()), Z31),
           "크랭크": ("K", fat(crank_outline()), Z21),
           "크랭크 받침": ("fix", fat(plate_outline()), ST_T),
           "크랭크 뒤 통": ("K", fat(circ(R_BOSS)), Z21),
           "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0)}
    for h, c in zip([*H_WALL, H_STOP], [*wall_xy(), STOP]):
        out[f"꼬치 {h}"] = ("fix", fat(circ(K.SKEWER_D / 2, c)), -K.BOARD_T + SK_W)
    return out


# 핀으로 이어진 짝: (핀 이름, (몸, 그 좌표의 핀 자리) 둘). 핀 둘레 반지름 PIN_R 안을 두 몸에서 도려내고 따로 셈
PINNED = [("가운데 핀", ("반지름 막대", (LB, 0.0)), ("빔", (LB, 0.0))),
          ("가운데 핀", ("빔", (LB, 0.0)), ("연결 막대", (ROD, 0.0))),
          ("가운데 핀", ("반지름 막대", (LB, 0.0)), ("연결 막대", (ROD, 0.0))),
          ("기둥 핀", ("빔", (2 * LB, 0.0)), ("흔들 기둥", (PL, 0.0))),
          ("피스톤 핀", ("빔", (0.0, 0.0)), ("피스톤", (0.0, 0.0))),
          ("크랭크 핀", ("연결 막대", (0.0, 0.0)), ("크랭크", (CR, 0.0)))]


def pinch_skip():
    out = {frozenset((q[1][0], q[2][0])): "핀으로 이어진 짝: 따로 셈(핀 둘레 반지름 11 만 뺌)" for q in PINNED}
    return out


def loop_path():
    def fn(t, e):
        s = state(t)
        return {"B": (-t, OO), "M": (ang(s["E"], s["R"]), s["E"]), "P": (ang(AA, s["R"]), AA), "H": (0.0, s["E"]), "N": (ang(s["P"], s["Q"]), s["P"]), "K": (s["th"], CC)}
    return X.Path("손잡이를 끝에서 끝까지 올렸다 내림", fn, PHI0, PHI1, "swing", hand=[("B", (-HR, 0.0))], same="핀 사이 길이로만 정해지고 뽑기 오차에 안 바뀜")


WHY_PLAY = "핀 구멍 놀음 0.2 mm 는 윤곽 오차 0.3 mm 안"


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, [loop_path()], skip=pinch_skip(), no_play={g: WHY_PLAY for g in "BMPHNK"})


@lru_cache(None)
def pin_pinch(i):
    _, (a, pa), (b, pb) = PINNED[i]

    def bodies(e):
        all_ = pinch_bodies(e)
        return {n: (all_[n][0], all_[n][1].difference(circ(PIN_R, p)), all_[n][2]) for n, p in ((a, pa), (b, pb))}
    return X.Pinch(bodies, [loop_path()], no_play={g: WHY_PLAY for g in "BMPHNK"})


# ═════════════════ 검사 ═════════════════
def seen():
    def top(part, pts, z):
        def f(t):
            s = state(t)
            a, c = {"B": (-t, OO), "M": (ang(s["E"], s["R"]), s["E"]), "P": (ang(AA, s["R"]), AA), "H": (0.0, s["E"]), "N": (ang(s["P"], s["Q"]), s["P"]), "K": (s["th"], CC)}[part]
            return [np.array([*mv(Point(*p), a, c).coords[0], z + 0.05]) for p in pts]
        return f

    def solids(t):
        return [m for k, m in {**statics(), **movers(t)}.items() if k not in ("뒤판", "바닥판")]
    eye = X.model_eye((-0.1, 1.8, 5.9), (-0.1, 1.7, 0.1), (-5.0, 85.0, 12.0), 50.0)
    items = {"빔": top("M", [(x, y) for x in np.arange(15.0, 2 * LB - 10, 10.0) for y in (-4.0, 4.0)], Z21),
             "흔들 기둥": top("P", [(x, y) for x in np.arange(15.0, PL - 10, 10.0) for y in (-3.0, 3.0)], Z11),
             "반지름 막대": top("B", [(x, y) for x in np.arange(10.0, LB - 18, 6.0) for y in (-2.5, 2.5)], Z11),
             "연결 막대": top("N", [(x, y) for x in np.arange(12.0, ROD - 20, 8.0) for y in (-2.0, 2.0)], Z31),
             "크랭크": top("K", [(5.0, 4.0), (5.0, -4.0), (-6.0, 0.0), (0.0, 6.5), (0.0, -6.5)], Z21),
             "피스톤": top("H", [(x, -y) for x in (-3.5, 0.0, 3.5) for y in (14.0, 24.0, 34.0, 47.0)], Z11)}
    return X.seen(items, solids, [float(t) for t in np.linspace(PHI0, PHI1, 5)], eye)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    used = [H_O, H_A, H_STOP, *H_WALL, *H_ST]
    S0 = statics()
    rows.add("자리: 꼬치가 뒤판 구멍에(겹치는 구멍 없음), 크랭크 받침이 바닥판 위이고 크랭크 축이 구멍 격자 위(받침 전용)",
             all(K.name_of(*K.hole(h)) == h for h in used) and len(set(used)) == len(used) and plate_outline().bounds[1] >= K.BASE_TOP + 2.0
             and all(plate_outline().contains(K.fit_hole(*c).buffer(K.MIN_WALL - 0.01)) for c in st_xy()),
             f"벽 핀 {H_O}, 기둥 밑 {H_A}, 벽 {', '.join(H_WALL)}, 멈춤 {H_STOP}, 받침 {', '.join(H_ST)}, 크랭크 축 K2")
    lens = max(max(abs(math.dist(OO, s["Q"]) - LB), abs(math.dist(s["Q"], s["E"]) - LB), abs(math.dist(s["Q"], s["R"]) - LB), abs(math.dist(AA, s["R"]) - PL),
                   abs(math.dist(s["P"], s["Q"]) - ROD), abs(math.dist(CC, s["P"]) - CR)) for s in FINE)
    dev = max(abs(s["E"][0] - XC) for s in FINE)
    rows.add("요점: 빔 끝 E 는 거의 곧은 세로선, 빔 오른쪽 끝은 흔들 기둥 꼭대기에서 좌우로 흔들림", lens < 1e-9 and dev < 0.5 and STROKE >= 30 and RX1 - RX0 >= 8,
             f"길이 어긋남 {lens:.1e} mm({len(FINE)}자세). 피스톤 핀이 곧은 선에서 벗어남 최대 {dev:.2f} mm, 오르내림 {STROKE:.1f} mm, 기둥 꼭대기는 좌우로 {RX1 - RX0:.1f} mm")
    d0, d1 = dead_phi()
    rows.add("요점: 연결 막대가 크랭크를 눈에 띄게 돌리고, 크랭크가 죽은 점에 닿지 않음", abs(TH1 - TH0) >= 40 and PHI0 - d0 >= 3 and d1 - PHI1 >= 0.8,
             f"크랭크가 {min(TH0, TH1):.0f}도에서 {max(TH0, TH1):.0f}도까지 {abs(TH1 - TH0):.0f}도 왔다 갔다. 손잡이 기울기 {PHI0:.1f}에서 {PHI1:.1f}도, 죽은 점은 {d0:.1f}도와 {d1:.1f}도")
    stops = [K.prism(circ(K.SKEWER_D / 2, c), -K.BOARD_T, -K.BOARD_T + SK_W) for c in (wall_xy()[0], wall_xy()[1], STOP)]
    pis = lambda y: place(piston_local(), 0.0, (XC, y))                        # noqa: E731
    up, dn = sum(X.hit(pis(EY_HI + 0.6), o) for o in stops[:2]), X.hit(pis(EY_LO - 0.6), stops[2])
    rows.add("두 끝의 멈춤: 피스톤 테가 위아래 꼬치에 닿아 더 못 감", up > 0.05 and dn > 0.05 and all(X.hit(movers(t)["피스톤"], o) < X.TOL_V for t in (PHI0, PHI1) for o in stops),
             f"위 {H_WALL[0]}, {H_WALL[1]}, 아래 {H_STOP}. 끝에서 0.6 mm 더 가면 {up:.2f}, {dn:.2f} 세제곱 mm 겹침")
    wall_gap = 10.0 - K.SKEWER_D / 2 - PIS_HW - dev - (K.TURN_D - K.SKEWER_D) / 2
    rows.add("곧은 길과 핀 놀음을 넣어도 피스톤 몸이 벽 꼬치에 안 닿음", wall_gap > 0.6, f"남는 틈 한쪽 {wall_gap:.2f} mm(뽑기 오차 몫 0.3 두 곳). 피스톤 폭 {2 * PIS_HW:.1f}")
    worst = (99.0, "")
    for t in POSES:
        others = {k: v for k, v in {**S0, **movers(t)}.items() if k != "반지름 막대"}
        others["반지름 막대 몸"] = place(b_body(), -t, OO)
        g = X.finger_gap(state(t)["H"], H_POST / 2, Z_HEND, others)
        worst = min(worst, g)
    rows.add("손잡이가 축에서 18 mm 이상이고 맨 앞, 쥔 손가락이 다른 것과 떨어짐", HR >= 18 and Z_HEND >= Z31 + 10 and worst[0] >= X.FING_NEED,
             f"반지름 {HR:g} mm, 앞 끝 {Z_HEND:g}(다른 것의 가장 앞 {Z31 + 2.05:g}), 손가락 거리 {worst[0]:.1f} mm({worst[1] or '없음'}), 필요한 거리 {X.FING_NEED:g}")
    tl = {**{f"올림 {k}": v for k, v in X.turn_lock(J_O, hands(1.0)).items()}, **{f"내림 {k}": v for k, v in X.turn_lock(J_O, hands(-1.0)).items()}}
    lk = linkage_lock()
    rows.add(*X.lock_row({"벽 핀(손 힘의 비틀림)": tl, "링크와 크랭크(관절 마찰 3배)": {f"기울기 {lk[1]:.0f}도": lk[0]}}))
    rows.add(*X.hand_row({"손잡이 올리고 내리기(1 뉴턴 짐은 피스톤에)": hand_table()}))
    pj = [f"pin_pinch({i}).run(0, 1)" for i in range(len(PINNED))]
    J, cpu = X.run_jobs(__file__, [*X.pinch_jobs("nip()", 4), *pj])
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임: 막대, 빔, 피스톤, 벽 꼬치, 받침, 바닥판")
    for i, (pin_, (a_, _), (b2, _)) in enumerate(PINNED):
        rows.pinch(pin_pinch(i).merge([J[pj[i]]]), f"손가락 끼임, {pin_}으로 이어진 {a_}과 {b2}(핀 둘레 반지름 {PIN_R:g} 만 뺌)")
    rows.stress(stress_rows(), note="손잡이를 움직이는 힘은 10 뉴턴, 잡고 누르는 힘은 50 뉴턴, 가는 막대를 손가락으로 누르는 힘은 10 뉴턴")
    rows.pegs(pulls(), len(H_ST))
    v, who, n = X.overlap(statics(), movers, [float(t) for t in np.linspace(PHI0, PHI1, 27)])
    rows.add("실제 입체끼리 겹침 0", v <= X.TOL_V, f"{n}자세, 모든 짝에서 겹침 최대 {v:.4f} 세제곱 mm{('(' + who + ')') if v > 1e-6 else ''}")
    S, m = statics(), movers(ASM)
    f, b_ = (0, 0, 1), (0, 0, -1)
    stop = {"B 앞": X.first_stop(m["반지름 막대"], [S["벽 핀 앞 고리"], m["가운데 사이 고리"]], f), "B 뒤": X.first_stop(m["반지름 막대"], [S["벽 핀 뒤 고리"], m["가운데 뒤 고리"]], b_),
            "기둥 앞": X.first_stop(m["흔들 기둥"], [S["기둥 밑 앞 고리"], m["기둥 핀 사이 고리"]], f), "기둥 뒤": X.first_stop(m["흔들 기둥"], [S["기둥 밑 뒤 고리"], m["기둥 핀 뒤 고리"]], b_),
            "피스톤 앞": X.first_stop(m["피스톤"], [m["피스톤 핀 사이 고리"]], f), "피스톤 뒤": X.first_stop(m["피스톤"], [m["피스톤 핀 뒤 고리"]], b_),
            "빔 앞": X.first_stop(m["빔"], [m["가운데 빔 앞 고리"]], f), "빔 뒤": X.first_stop(m["빔"], [m["가운데 사이 고리"], m["기둥 핀 사이 고리"], m["피스톤 핀 사이 고리"]], b_),
            "연결 막대 앞": X.first_stop(m["연결 막대"], [m["가운데 앞 고리"], m["크랭크 핀 앞 고리"]], f), "연결 막대 뒤": X.first_stop(m["연결 막대"], [m["가운데 빔 앞 고리"], m["크랭크 핀 사이 고리"]], b_),
            "크랭크 뒤": X.first_stop(m["크랭크"], [S["크랭크 받침"]], b_), "크랭크 앞": X.first_stop(m["크랭크"], [m["크랭크 핀 사이 고리"]], f)}
    rows.add("안 빠짐: 고리와 턱이 앞뒤를 모두 막음(크랭크는 크랭크 핀의 고리를 거쳐 연결 막대가 붙잡음, 0.05 mm 씩 옮겨 봄)", all(w > 0.02 and t < 1.0 for t, w in stop.values()),
             ", ".join(f"{k} {t:.2f} mm" for k, (t, w) in stop.items()))
    # 조립
    z, back = (0, 0, 1), (0, 0, -1)
    hand1 = X.assembly([m["빔"]], [("가운데 꼬치", m["가운데 핀 꼬치"], z, 30), ("가운데 사이 고리", m["가운데 사이 고리"], back, 30), ("반지름 막대", m["반지름 막대"], back, 40),
                                   ("가운데 뒤 고리", m["가운데 뒤 고리"], back, 40), ("가운데 빔 앞 고리", m["가운데 빔 앞 고리"], z, 30), ("연결 막대", m["연결 막대"], z, 30),
                                   ("가운데 앞 고리", m["가운데 앞 고리"], z, 30), ("기둥 핀 꼬치", m["기둥 핀 꼬치"], z, 20), ("기둥 사이 고리", m["기둥 핀 사이 고리"], back, 30),
                                   ("흔들 기둥", m["흔들 기둥"], back, 30), ("기둥 뒤 고리", m["기둥 핀 뒤 고리"], back, 30), ("피스톤 핀 꼬치", m["피스톤 핀 꼬치"], z, 20),
                                   ("피스톤 사이 고리", m["피스톤 핀 사이 고리"], back, 30), ("피스톤", m["피스톤"], back, 30), ("피스톤 뒤 고리", m["피스톤 핀 뒤 고리"], back, 30)])
    hand2 = X.assembly([m["크랭크"]], [("크랭크 핀 꼬치", m["크랭크 핀 꼬치"], z, 25), ("크랭크 핀 사이 고리", m["크랭크 핀 사이 고리"], z, 25)])
    unit = m["빔"]
    for k in ("가운데 핀 꼬치", "가운데 사이 고리", "반지름 막대", "가운데 뒤 고리", "가운데 빔 앞 고리", "연결 막대", "가운데 앞 고리", "기둥 핀 꼬치", "기둥 핀 사이 고리", "흔들 기둥",
              "기둥 핀 뒤 고리", "피스톤 핀 꼬치", "피스톤 핀 사이 고리", "피스톤", "피스톤 핀 뒤 고리"):
        unit += m[k]
    crank_unit = m["크랭크"] + m["크랭크 핀 꼬치"] + m["크랭크 핀 사이 고리"]
    todo = [("크랭크 받침", S["크랭크 받침"], z, 30), *((f"받침 꼬치 {h}", S[f"받침 꼬치 {h}"], z, 30) for h in H_ST),
            *((f"벽 꼬치 {h}", S[f"벽 꼬치 {h}"], z, 30) for h in H_WALL), ("멈춤 꼬치", S["멈춤 꼬치"], z, 30),
            ("벽 핀 꼬치", S["벽 핀 꼬치"], z, 30), ("벽 핀 뒤 고리", S["벽 핀 뒤 고리"], z, 30), ("기둥 밑 꼬치", S["기둥 밑 꼬치"], z, 30), ("기둥 밑 뒤 고리", S["기둥 밑 뒤 고리"], z, 30),
            ("크랭크 묶음", crank_unit, z, 40), ("이어 놓은 빔", unit, z, 45), ("벽 핀 앞 고리", S["벽 핀 앞 고리"], z, 30), ("기둥 밑 앞 고리", S["기둥 밑 앞 고리"], z, 30),
            ("크랭크 핀 앞 고리", m["크랭크 핀 앞 고리"], z, 30)]
    od = hand1 + hand2 + X.assembly([S["뒤판"], S["바닥판"]], todo)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음(손에 들고 잇는 순서와 뒤판에 거는 순서)", bad_[1] <= X.TOL_V, f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    proud = {"가운데 핀": Z_PIN0 + SK_Q, "벽 핀": SK_O - K.BOARD_T, "기둥 밑 핀": SK_FIX - K.BOARD_T, "벽과 멈춤": SK_W - K.BOARD_T, "크랭크 핀": Z_P0 + SK_P, "받침": SK_ST - K.BOARD_T}
    cover = {"벽 핀": SK_O - K.BOARD_T >= Z_BOSS + 2.05, "기둥 밑 핀": SK_FIX - K.BOARD_T >= Z11 + 1.5, "가운데": Z_PIN0 <= 0.5 and Z_PIN0 + SK_Q >= Z31 + 2.05, "기둥과 피스톤": Z_PIN0 <= 0.5 and Z_PIN0 + SK_PIN >= Z21,
             "크랭크 핀": Z_P0 <= Z20 + 0.1 and Z_P0 + SK_P >= Z31 + 2.05, "벽": Z11 <= SK_W - K.BOARD_T <= Z20 - 0.3, "받침": ST_T + 1.5 <= SK_ST - K.BOARD_T <= Z20 - 0.3}
    rows.add("꼬치 길이 5 mm 단위, 15 mm 이상, 뒤판 앞으로 나온 꼬치 40 mm 이내, 고리와 부품에 끝까지 걸리고 지나가는 막대에 안 닿음",
             all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and max(proud.values()) <= 40 and all(cover.values()),
             f"{CUT_TXT}. 뒤판 앞으로 " + ", ".join(f"{k} {v:g} mm" for k, v in proud.items()) + (". 틀림 " + ",".join(k for k, v in cover.items() if not v) if not all(cover.values()) else ""))
    cut = sorted((int(p_), int(c_)) for p_, c_ in re.findall(r"(\d+) mm (\d+)개", T[0].split("예요")[0]))
    body = [T[0].split("다듬어요.")[1], *T[1:]]
    used_ = [(int(a_), int(b)) for t_ in body for a_, b in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_)]
    # 「1개씩」은 앞에 적은 자리 수만큼
    used_ = []
    for t_ in body:
        for m_ in re.finditer(r"(\d+) mm 꼬치 (\d+)개(씩)?", t_):
            used_.append((int(m_[1]), int(m_[2]) * (2 if m_[3] else 1)))
    tally = sorted((n_, sum(c_ for p_, c_ in used_ if p_ == n_)) for n_ in {p_ for p_, _ in used_})
    rings_n = 0
    for t_ in body:
        for m_ in re.finditer(r"2 mm 멈춤 고리(?:를 (\d+)개(씩)?)?", t_):
            rings_n += int(m_[1] or 1) * (1 if not m_[2] else 2)
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p_["label"] + " " + p_["pose"] for p_ in PARTS] + [c_["use"] for c_ in SKEWERS]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts if "모델" not in t_)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not bad and cut == tally == sorted(_by_len().items()) and 5 <= len(T) <= 9 and named == set(used)
    rows.add("학생 글: 기호와 어려운 말 없음, 꼬치 길이와 개수, 구멍 이름이 표와 같음, 단계 5에서 9개", ok,
             "맞음" if ok else f"틀림 {bad} {cut} {tally} {named ^ set(used)} 고리 말 {rings_n}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = {"B": ("#93c5fd", "#1e3a8a"), "빔": ("#fde68a", "#92400e"), "기둥": ("#e5e7eb", "#111827"), "연결": ("#fbcfe8", "#9d174d"),
       "크랭크": ("#bbf7d0", "#166534"), "피스톤": ("#ddd6fe", "#4c1d95"), "받침": ("#e7e5e4", "#57534e")}
ORDER = ("받침", "B", "기둥", "피스톤", "빔", "크랭크", "연결")


def front(t):
    """앞에서 본 모양"""
    s = state(t)
    return {"B": mv(b_plan(), -t, OO), "빔": mv(beam_plan(), ang(s["E"], s["R"]), s["E"]), "기둥": mv(pillar_plan(), ang(AA, s["R"]), AA),
            "연결": mv(rod_plan(), ang(s["P"], s["Q"]), s["P"]), "크랭크": mv(crank_plan(), s["th"], CC), "피스톤": mv(piston_plan(), 0, s["E"]), "받침": plate_plan()}


def draw_assembly():
    f = K.Fig(1300, 1040)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "왼쪽 위 손잡이를 올렸다 내리면 빔이 끄덕이고, 기둥 A 꼭대기는 좌우로 흔들리고, 피스톤은 곧게 움직여요. 흐린 모양은 두 끝 자세예요", "s", "start", px=True)
    s_ = 4.6
    f.at(600, 960, s_)
    f.board(cols=("A", "U"), rows=(1, 15))
    f.path(box(-108, 0, 108, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    for t in (PHI0, PHI1):
        g = front(t)
        for k in ("B", "빔", "기둥", "연결", "피스톤"):
            f.path(g[k], *COL[k], 0.8, 0.2)
    g = front(ASM)
    for k in ORDER:
        f.path(g[k], *COL[k], 1.0, 0.55 if k == "연결" else 0.92)          # 맨 앞 연결 막대는 비치게(둥근 판 뒤의 빔과 B 가 보이게)
    st = state(ASM)
    f.path(circ(POST_D / 2, CC), "#a8a29e", "#44403c", 1.2)
    f.path(circ(H_POST / 2, st["H"]), "#93c5fd", "#1e3a8a", 1.6)
    for name, (x, y) in [(H_O, OO), (H_A, AA), (H_STOP, STOP), *zip(H_WALL, wall_xy()), *zip(H_ST, st_xy())]:
        f.skewer_end(x, y, name="")
        dx = -8 if name in ("C8", "C10", "H1", "H2", "H3", "H4") else (8 if name in ("E8", "E10", "N1", "N2", "N3", "N4") else 0)
        f.text(x + dx, y - 1.2 if dx else y + 5.0, name, "hn")
    for k in ("Q", "R", "E", "P"):
        f.skewer_end(*st[k], name="")
    Q, R, E = st["Q"], st["R"], st["E"]
    f.line(XC - 17, FINE[-1]["E"][1], XC - 17, FINE[0]["E"][1], "arr", True, True)
    f.line(RX0, R[1] + 16, RX1, R[1] + 16, "arr", True, True)
    f.arc_arrow(CC[0], CC[1], 24, min(TH0, TH1), max(TH0, TH1))
    f.label(st["H"][0], st["H"][1] + 3, -88, 186, "손잡이 기둥", "start")
    f.label((OO[0] + Q[0]) / 2, (OO[1] + Q[1]) / 2 + 2, -45, 186, "반지름 막대 B", "start")
    f.label((Q[0] + R[0]) / 2, (Q[1] + R[1]) / 2 + 4, 15, 186, "빔", "start")
    f.label(AA[0] + 1, 90, 75, 80, "흔들 기둥 A", "start")
    f.label((st["P"][0] + Q[0]) / 2, 85, 15, 70, "연결 막대", "start")
    f.label(CC[0] - 7, CC[1], -40, 62, "크랭크(따라 돌아요)", "start")
    f.label(XC, E[1] - 30, -45, 100, "피스톤", "start")
    f.label(wall_xy()[0][0], wall_xy()[0][1], -108, 70, "벽 꼬치", "start")
    f.label(CC[0] + 20, 17, 45, 22, "크랭크 받침", "start")
    for i, t in enumerate((f"B = 빔의 반쪽 = {LB:g} mm", f"피스톤이 {STROKE:.0f} mm 곧게 오르내림", f"크랭크가 {abs(TH1 - TH0):.0f}도 왔다 갔다", f"꼬치: {CUT_TXT}", "멈춤 고리: 2 mm 14개")):
        f.text(20, 70 + 16 * i, t, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1300, 1120)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"beam": (380, 170, 3.8), "radius": (990, 170, 3.8), "pillar": (330, 450, 3.8), "rod": (880, 470, 3.8), "crank": (130, 770, 4.5), "piston": (380, 810, 4.0), "stand": (750, 800, 4.0)}
    more = {"beam": [f"구멍 사이 {LB:g}, {LB:g}"], "radius": [f"벽 핀에서 가운데 핀 {LB:g}, 손잡이 {HR:g}"], "pillar": [f"구멍 사이 {PL:g}"], "rod": [f"구멍 사이 {ROD:g}"],
            "crank": [f"구멍 사이 {CR:g}, 큰 구멍 {BORE_C:g}"], "piston": [f"몸 폭 {2 * PIS_HW:.1f}, 테 {2 * FL_HW:g}"], "stand": [f"기둥 지름 {POST_D:g}"]}
    for p in PARTS:
        k = p["file"][4:-4]
        m = p["make"]()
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
            g.text(cx, cy + hh * s + 40 + 15 * i, tx, "s", "middle", px=True)
    K.notes(g, 1060, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 2 mm 14개.", "더 살 것은 없어요. 뽑을 부품은 하나씩 일곱 가지예요."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    q = front(ASM)
    s = state(ASM)
    unit = [q["B"], q["빔"], q["연결"], q["기둥"], q["피스톤"]]
    a2 = [*H_ST, *H_WALL, H_STOP]
    a3 = [*a2, H_O, H_A]
    steps = [
        dict(cap=T[0], new=[q["받침"]], sk=H_ST),
        dict(cap=T[1], old=[q["받침"]], sk=[*H_WALL, H_STOP], sk_old=H_ST),
        dict(cap=T[2], old=[q["받침"]], sk=[H_O, H_A], sk_old=a2),
        dict(cap=T[3], new=[q["빔"], q["B"], q["연결"]]),
        dict(cap=T[4], new=[q["기둥"], q["피스톤"]], old=[q["빔"], q["B"], q["연결"]]),
        dict(cap=T[5], new=[q["크랭크"]], old=[q["받침"]], sk_old=a3),
        dict(cap=T[6], new=unit, old=[q["받침"], q["크랭크"]], sk_old=a3),
        dict(cap=T[7], old=[q["받침"], q["크랭크"], *unit], sk_old=a3,
             arrows=[(XC - 17, FINE[-1]["E"][1], XC - 17, FINE[0]["E"][1]), (RX0 - 2, s["R"][1] + 15, RX1 + 2, s["R"][1] + 15), (s["H"][0] + 14, s["H"][1] - 22, s["H"][0] + 14, s["H"][1] + 4)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "T"), rows=(1, 15), per_row=4, pw=400,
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
    return dict(turn=0, view=dict(az=28, el=18), steps=[
        dict(text=T[0], add=[pr("stand", S["크랭크 받침"]), *[sk_(SK_ST, h, S[f"받침 꼬치 {h}"]) for h in H_ST]]),
        dict(text=T[1], add=[*[sk_(SK_W, h, S[f"벽 꼬치 {h}"]) for h in H_WALL], sk_(SK_W, H_STOP, S["멈춤 꼬치"])]),
        dict(text=T[2], add=[sk_(SK_O, H_O, S["벽 핀 꼬치"]), rg(S["벽 핀 뒤 고리"]), sk_(SK_FIX, H_A, S["기둥 밑 꼬치"]), rg(S["기둥 밑 뒤 고리"])]),
        dict(text=T[3], add=[pr("beam", m["빔"]), sk_(SK_Q, "가운데", m["가운데 핀 꼬치"]), rg(m["가운데 사이 고리"]), pr("radius", m["반지름 막대"]), rg(m["가운데 뒤 고리"]),
                             rg(m["가운데 빔 앞 고리"]), pr("rod", m["연결 막대"]), rg(m["가운데 앞 고리"])]),
        dict(text=T[4], add=[sk_(SK_PIN, "기둥 핀", m["기둥 핀 꼬치"]), rg(m["기둥 핀 사이 고리"]), pr("pillar", m["흔들 기둥"]), rg(m["기둥 핀 뒤 고리"]),
                             sk_(SK_PIN, "피스톤 핀", m["피스톤 핀 꼬치"]), rg(m["피스톤 핀 사이 고리"]), pr("piston", m["피스톤"]), rg(m["피스톤 핀 뒤 고리"])]),
        dict(text=T[5], add=[sk_(SK_P, "크랭크 핀", m["크랭크 핀 꼬치"]), pr("crank", m["크랭크"]), rg(m["크랭크 핀 사이 고리"])]),
        dict(text=T[6], add=[rg(S["벽 핀 앞 고리"]), rg(S["기둥 밑 앞 고리"]), rg(m["크랭크 핀 앞 고리"])]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
