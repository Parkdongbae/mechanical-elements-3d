# 351 톱니 빠진 피니언 스탬프 — 출력만으로 만들기
# 손잡이로 톱니바퀴를 시계 방향으로 돌리면, 한쪽에만 있는 이 세 개가 막대의 곧은 톱니(랙)를 밀어 올리고,
# 마지막 이가 빠져나가는 순간 막대가 제 무게로 뚝 떨어져 머리가 모루를 친다.
# 원본(src/mm507/models/m351.ts, docs/mm507-sheets/351.md)과 다르게 한 것은 GUIDE.simplify.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 톱니바퀴 각 a 는 첫 이(가장 먼저 무는 이)가 있는 방향(반시계가 +). 시계로 돌면 a 가 줄어든다.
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
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402

NO = 351
NAME = "톱니 빠진 피니언 스탬프"
MODEL = "m351"
DEG = math.pi / 180

# ═════════════════ 톱니 ═════════════════
MOD, ZT = 3.0, 20                                      # 모듈, 온 바퀴라면 있을 이 수
RP = MOD * ZT / 2                                      # 30
PIT = math.pi * MOD                                    # 9.42
TH_P = PIT / 2 - 0.75                                  # 피치에서 잰 이 두께(맞물림 헐거움 1.5)
TAN = math.tan(20 * DEG)
NT = 3                                                 # 톱니바퀴의 이 수
NR = 7                                                 # 랙의 이 수
R_BLANK = RP - 1.3 * MOD                               # 이 없는 쪽 테 반지름
ADD, PADD = 3.0, 3.0                                   # 랙 이와 톱니바퀴 이가 피치선 밖으로 나온 길이
R_TIP = RP + PADD
PADD0 = 0.0                                            # 첫 이의 이끝(짧게 깎음)

# ═════════════════ 자리 ═════════════════
H_AX = "M11"
H_G = ["I9", "I13"]                                    # 막대 안내 꼬치(아래, 위)
H_FR = ["E1", "H1", "M1", "E2", "M2", "E9", "E15", "Q8", "Q15", "M7", "M15", "F15", "P15", "F9", "P8"]   # 틀(모루, 살창) 꼬치
C = K.hole(H_AX)                                       # (20, 120)
G1, G2 = K.hole(H_G[0]), K.hole(H_G[1])
XR = G1[0]                                             # 막대 가운데선 x = -20
PX = C[0] - RP                                         # 랙 피치선 x = -10
X_ROOT = PX - 1.25 * MOD                               # 랙 이뿌리 x = -13.75
X_TIPR = PX + ADD                                      # 랙 이끝
YT = 113.0                                             # 쉴 때 맨 위 랙 이의 가운데 높이
ROD_X0 = XR - 10.0
AN_X0, AN_X1, AN_TOP = -66.0, 26.0, 26.0
WING_TOP, WING_GAP = 36.0, 4.0                         # 모루 양 날개 높이, 머리와의 옆 틈
HEAD_HW, HEAD_H = 15.0, 14.0
Y_HEAD = AN_TOP + HEAD_H                               # 40(막대 아래 끝)
ROD_TOP = G2[1] + 8.0
HMAX = 53.0                                            # 긴 홈이 허락하는 오름
SLOT_W = K.SKEWER_D + 0.5
HR = 23.5                                              # 손잡이: 축에서 거리
KN_R = 5.0
KN_LOC = 220.0                                        # 첫 이에서 잰 손잡이 방향(도)
A0 = 232.0                                             # 조립과 그림의 자세(첫 이가 아직 안 닿음)

# ═════════════════ 앞뒤(뒤판 앞면이 0) ═════════════════
Z_B = 0.3                                              # 톱니바퀴, 막대의 뒷면
Z_F = 6.3                                              # 앞면
Z_HD = Z_F                                             # 머리 앞면(막대와 같음: 살창 뒤를 지남)
Z_CV0, Z_CV1 = 6.6, 9.6                                # 살창 앞판
Z_AN = Z_CV1                                           # 모루 앞면(틀의 앞면과 같은 평면)
Z_SP = 0.0                                             # 틀 왼쪽 기둥의 뒷면(뒤판에 닿음)
Z_HX0, Z_HX1 = 9.8, 16.0                               # 톱니바퀴 축통의 육각 부분 = 크랭크 팔
Z_HXS = 13.0                                           # 톱니바퀴 육각의 앞면(그 앞은 45도 모자)
Z_R0, Z_R1 = 16.2, 18.2                                # 크랭크 앞 고리
Z_KN1 = 48.0                                           # 손잡이 끝
HUB_R, HEX_AF = 6.0, 10.0                              # 축통(살창 구멍 속) 반지름, 육각 마주 보는 변
HOLE_R = HUB_R + 0.3
CAP_R = 3.0                                            # 크랭크 앞 구멍(꼬치가 지나고 고리가 누름)
SK_AX, SK_G, SK_FR = 25, 15, 15
RHO, G9 = 1.24e-3, 9.81e-3
MU_T = 0.3                                             # 톱니끼리의 마찰(잠김 셈)

# ═════════════════ 틀의 살창(맞물리는 데에 손가락이 못 들어가게) ═════════════════
CV_X0, CV_X1 = -67.0, 67.0
CV_Y0, CV_Y1 = 78.0, 167.0
SP_X1 = -44.0                                          # 왼쪽 기둥(모루와 살창을 잇는 곳)의 오른쪽 끝
SLIT, BAR, RIB = 7.0, 4.0, 4.0                         # 살창 틈(지름 10 손가락이 못 듦), 가로 살, 세로 살
SL_Y0 = 88.0
RIBS = (-36.0, -8.0, 20.0, 50.0)                       # 세로 살의 가운데


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=64):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=64):
    return K.prism(circ(r, c, n), z0, z1)


def ring(c, z=Z_R0, t=2.0):
    return cyl(K.RING_OD / 2, z, z + t, c) - cyl(K.RING_D / 2, z - 1, z + t + 1, c)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def wedge(r, a0, a1):
    a = np.radians(np.linspace(a0, a1, 48))
    return Polygon([(0, 0)] + [(r * math.cos(t), r * math.sin(t)) for t in a])


# ═════════════════ 평면 윤곽 ═════════════════
@lru_cache(None)
def pinion_local():
    """축이 원점, 첫 이가 0도 방향. 이 셋(0, 18, 36도)과 나머지는 민 테"""
    g = K.CM.involute_gear(ZT, MOD, s=TH_P, ra=RP + PADD)
    teeth = unary_union([g.intersection(wedge(RP + 12, -9.0, 9.0)).intersection(circ(RP + PADD0, n=256)), g.intersection(wedge(RP + 12, 9.0, 18.0 * (NT - 1) + 9.0))])
    return unary_union([teeth, circ(R_BLANK, n=192)]).buffer(0)


def knob_local():
    return (HR * math.cos(KN_LOC * DEG), HR * math.sin(KN_LOC * DEG))


def pinion_plan():
    return pinion_local().difference(K.turn_hole())


def hex_local(extra=0.0):
    return K.hex_shape(0.0, 0.0, HEX_AF + extra, 0.0)


def crank_outline():
    return unary_union([K.stadium((0.0, 0.0), knob_local(), 11.0), circ(9.0)]).simplify(0.01)


def crank_plan():
    """크랭크 팔(축이 원점): 육각 구멍, 손잡이 자리"""
    k = knob_local()
    return crank_outline().difference(hex_local(0.15))


def rack_teeth():
    hr = TH_P / 2 + 1.25 * MOD * TAN
    ht = TH_P / 2 - ADD * TAN
    out = []
    for i in range(NR):
        y = YT - i * PIT
        out.append(Polygon([(X_ROOT - 0.05, y - hr), (X_TIPR, y - ht), (X_TIPR, y + ht), (X_ROOT - 0.05, y + hr)]))
    return out


@lru_cache(None)
def rod_outline():
    """쉬는 자리의 막대와 랙(홈 없이)"""
    return unary_union([box(ROD_X0, Y_HEAD - 0.01, X_ROOT, ROD_TOP), *rack_teeth()]).buffer(0)


def slot():
    return K.stadium((XR, G1[1] - HMAX), (XR, G2[1]), SLOT_W)


def rod_plan():
    return rod_outline().difference(slot())


def head_plan():
    return box(XR - HEAD_HW, AN_TOP, XR + HEAD_HW, Y_HEAD)


def anvil_outline():
    return unary_union([box(AN_X0, K.BASE_TOP, AN_X1, AN_TOP), box(AN_X0, AN_TOP - 0.1, XR - HEAD_HW - WING_GAP, WING_TOP),
                        box(XR + HEAD_HW + WING_GAP, AN_TOP - 0.1, AN_X1, WING_TOP)])


def lattice():
    """살창 앞판: 가로 틈과 세로 살, 가운데는 톱니바퀴 축통이 지나는 둥근 구멍"""
    slits = []
    for a, b in zip(RIBS, RIBS[1:]):
        slits += [box(a + RIB / 2, y, b - RIB / 2, y + SLIT) for y in np.arange(SL_Y0, CV_Y1 - 6.0 - SLIT + 0.01, SLIT + BAR)]
    keep = unary_union([circ(10.0, C), *(circ(6.5, g) for g in (G1, G2))])
    return box(CV_X0, CV_Y0, CV_X1, CV_Y1).difference(unary_union(slits).difference(keep)).difference(circ(HOLE_R, C, 128))


def spine():
    return box(AN_X0, WING_TOP - 0.1, SP_X1, CV_Y0 + 0.1)


def posts():
    return unary_union([circ(6.0, K.hole(h)) for h in H_FR if K.hole(h)[1] > WING_TOP])


def frame_holes():
    return unary_union([K.fit_hole(*K.hole(h)) for h in (*H_FR, *H_G)])


def frame_outline():
    return unary_union([anvil_outline(), lattice(), spine(), posts().difference(circ(HOLE_R, C))])


# ═════════════════ 움직임: 톱니가 미는 높이를 실제 윤곽으로 풂 ═════════════════
def place_pin(g, a):
    return affinity.translate(affinity.rotate(g, a, origin=(0, 0)), *C)


@lru_cache(None)
def lift(e):
    """윤곽이 e 통통할 때: (a 내림차순 표, h 표, 들리기 시작하는 a, 놓는 a)"""
    pin = pinion_local().buffer(e, 8) if e else pinion_local()
    rod = rod_outline().buffer(e, 8) if e else rod_outline()
    ts = np.linspace(0.0, 170.0, 851)
    f = X.follow(pin, lambda t: (A0 - t, C), rod, lambda u: (0.0, (0.0, u)), ts, 0.0, (0.0, 70.0), 1, step=0.12)
    H = np.array([f(t) for t in ts])
    k = int(np.argmin(np.diff(H)))                                   # 놓는 걸음
    i = int(np.argmax(H > 0.02))
    return (A0 - ts[:k + 1]), H[:k + 1], float(A0 - ts[i - 1]), float(A0 - ts[k])


def h_of(a, e=0.0):
    """손으로 돌릴 때의 막대 높이(놓인 뒤는 0). a 는 아무 값이나(한 바퀴 되풀이)"""
    A, H, a_s, a_r = lift(e)
    a = a_r + (a - a_r) % 360.0
    if a > a_s or a < a_r:
        return 0.0
    return float(np.interp(a, A[::-1], H[::-1]))


@lru_cache(None)
def free_range(e=0.3):
    """이가 랙의 길 밖에 있어 막대를 손으로 아무 높이나 둘 수 있는 톱니바퀴 각 (처음, 끝): a 가 처음에서 끝까지 커짐"""
    sweep = unary_union([affinity.translate(rod_outline(), 0, float(h)) for h in np.arange(0.0, HMAX + 0.5, 0.5)]).buffer(e, 8)
    pin = pinion_local().buffer(e, 8)
    shapely.prepare(sweep)
    a_r = lift(0.0)[3]
    ok = [a for a in np.arange(a_r - 8.0, a_r - 8.0 + 360.0, 0.5) if not sweep.intersects(place_pin(pin, float(a)))]
    runs, cur = [], [ok[0]]
    for a in ok[1:]:
        if a - cur[-1] < 0.6:
            cur.append(a)
        else:
            runs.append(cur)
            cur = [a]
    runs.append(cur)
    r = max(runs, key=len)
    return float(r[0]), float(r[-1])


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def pinion_solid():
    """축이 원점: 톱니바퀴, 살창 구멍을 지나는 둥근 축통, 크랭크가 끼는 육각"""
    bore = circ(K.TURN_D / 2)
    return (K.prism(pinion_plan(), Z_B, Z_F) + K.prism(circ(HUB_R, n=128).difference(bore), Z_F - 0.01, Z_HX0)
            + K.prism(hex_local().difference(bore), Z_HX0 - 0.01, Z_HXS))


@lru_cache(None)
def crank_solid():
    """축이 원점: 크랭크 팔과 손잡이"""
    body = K.prism(crank_outline(), Z_HX0, Z_HX1)
    rc = (HEX_AF + 0.15) / math.sqrt(3)                # 육각 꼭짓점까지
    r0 = CAP_R
    top = Z_HXS + 0.05
    socket = K.prism(hex_local(0.15), Z_HX0 - 1.0, top)
    z0, r1 = top - 0.12, rc + 0.1                      # 모서리가 육각 꼭짓점에 딱 붙지 않게
    cone = mf.Manifold.cylinder(r1 - r0 + 0.5, r1, r0 - 0.5, 90).translate((0, 0, z0))
    hole = K.prism(circ(r0, n=64), z0 + r1 - r0 - 0.4, Z_HX1 + 1.0)
    return body - socket - cone - hole + cyl(KN_R, Z_HX1 - 0.01, Z_KN1, knob_local(), n=96)


@lru_cache(None)
def rod_solid():
    head = head_plan()
    return K.prism(rod_plan(), Z_B, Z_F) + K.prism(head, Z_B, Z_HD)


@lru_cache(None)
def frame_solid():
    h = frame_holes()
    hub = circ(HOLE_R, C, 128)
    return (K.prism(anvil_outline().difference(h), 0.0, Z_AN) + K.prism(lattice().difference(h), Z_CV0, Z_CV1)
            + K.prism(spine().difference(h), Z_SP, Z_CV1) + K.prism(posts().difference(h).difference(hub), 0.0, Z_CV1))


def board_holes():
    return unary_union([K.fit_hole(*K.hole(h)) for h in (H_AX, *H_G, *H_FR)])


@lru_cache(None)
def statics():
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(board_holes()), -K.BOARD_T, 0),
         "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "틀": frame_solid(), "축 꼬치": sk(C, -K.BOARD_T, -K.BOARD_T + SK_AX), "축 고리": ring(C)}
    for h, c in zip(H_G, (G1, G2)):
        d[f"안내 꼬치 {h}"] = sk(c, -K.BOARD_T, -K.BOARD_T + SK_G)
    for h in H_FR:
        d[f"틀 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_FR)
    return d


def movers(pose):
    """pose = (a, h)"""
    a, h = pose
    turn = lambda m: m.rotate((0, 0, a)).translate((C[0], C[1], 0))             # noqa: E731
    return {"톱니바퀴": turn(pinion_solid()), "크랭크": turn(crank_solid()), "막대": rod_solid().translate((0, h, 0))}


def pose(a, e=0.0):
    return (a, h_of(a, e))


ASM = (A0, 0.0)


def cycle_poses(n=60):
    a_r = lift(0.0)[3]
    return [pose(float(a)) for a in np.linspace(a_r, a_r + 360.0, n, endpoint=False)] + [(a_r, float(lift(0.0)[1][-1]))]


# ═════════════════ 부품, 꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


PARTS = [
    dict(file="351-pinion.stl", label="톱니바퀴(이 셋, 축통과 한 몸)", count=1, make=lambda: flat_make(pinion_solid()),
         pose="평평한 뒷면을 바닥에 놓고 축통이 위로 서게 뽑아요(서포트 없이). 눈에 띄는 색이 좋아요. 벽을 6겹으로 해요"),
    dict(file="351-crank.stl", label="크랭크(손잡이와 한 몸)", count=1, make=lambda: flat_make(crank_solid()),
         pose="팔을 바닥에 놓고 손잡이가 위로 서게 뽑아요(서포트 없이). 벽을 6겹으로 해요"),
    dict(file="351-rod.stl", label="톱니 막대(머리와 한 몸)", count=1, make=lambda: flat_make(rod_solid()),
         pose="평평한 뒷면을 바닥에 눕혀 뽑아요(서포트 없이). 톱니바퀴와 다른 색이 좋아요. 벽을 6겹으로 해요"),
    dict(file="351-frame.stl", label="틀(모루와 살창이 한 몸)", count=1, make=lambda: flat_make(frame_solid().rotate((180, 0, 0))),
         pose="평평한 앞면을 바닥에 놓고 모루와 기둥이 위로 서게 뽑아요(서포트 없이). 막대와 다른 색이 좋아요"),
]
SKEWERS = [
    dict(len=SK_AX, count=1, use="톱니바퀴 축", at=[H_AX]),
    dict(len=SK_G, count=2, use="막대 안내(긴 홈을 꿰어요)", at=list(H_G)),
    dict(len=SK_FR, count=len(H_FR), use="틀을 뒤판에", at=list(H_FR)),
]
RINGS = {2: 1}
BUY = []


def _by_len():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return by


CUT_TXT = ", ".join(f"{n} mm {c}개" for n, c in sorted(_by_len().items(), reverse=True))

GUIDE = dict(
    principle="톱니바퀴에는 한쪽에만 이가 세 개 있어요. 크랭크를 시계 방향으로 돌리면 이가 막대의 톱니를 하나씩 밀어 막대를 들어 올려요. "
              "마지막 이가 빠져나가면 막대를 받치는 것이 없어져서 막대가 제 무게로 뚝 떨어지고, 아래 머리가 모루를 때려요. "
              "이가 없는 쪽이 지나가는 동안 막대는 모루 위에서 쉬어요. 그래서 천천히 올리고 빠르게 때리는 움직임이 되풀이돼요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 톱니바퀴의 이와 막대의 긴 홈에 거스러미가 있으면 깎아요.",
        f"{SK_G} mm 꼬치 2개를 {H_G[0]} 구멍과 {H_G[1]} 구멍에 뒤판 뒷면까지 꽂아요. 막대가 타고 오르내릴 안내예요.",
        "톱니 막대를 톱니가 오른쪽으로 가게 들고, 긴 홈에 두 안내 꼬치를 함께 꿰어요. 막대는 위 꼬치에 걸려 있으면 돼요.",
        f"{SK_AX} mm 꼬치 1개를 {H_AX} 구멍에 뒤판 뒷면까지 꽂아요. 톱니바퀴가 돌 축이에요.",
        "톱니바퀴를 축통이 앞으로, 이가 왼쪽 아래에 오게 축에 끼워요. 막대 톱니와 겹치지 않게 넣어요.",
        f"막대를 살짝 든 채 틀을 앞에서 씌워요. 축통은 둥근 구멍으로, 안내 꼬치 끝은 작은 구멍으로 들어가요. 아래 받침(모루)은 바닥판에 닿고 막대 머리 바로 밑에 와요. {SK_FR} mm 꼬치 {len(H_FR)}개를 {', '.join(H_FR)} 구멍에 끝까지 꽂아요.",
        "크랭크를 손잡이가 앞으로 가게 육각에 끼우고, 축 꼬치 끝에 2 mm 멈춤 고리를 1개 끼워요. 고리는 크랭크에 닿을 만큼만 밀어요.",
        "손잡이를 잡고 시계 방향으로 천천히 돌려요. 살창 사이로 톱니를 보세요. 막대가 올라가다가 뚝 떨어져 모루를 치면 돼요. 거꾸로는 돌리지 말아요.",
    ],
    ask=["막대가 올라가는 시간과 떨어지는 시간은 어느 쪽이 길까요? 손잡이를 빨리 돌리면 어떻게 달라질까요?",
         "톱니바퀴의 이가 한 개 더 있으면 막대는 얼마나 더 높이 올라갈까요? 톱니 사이 거리를 재어 생각해 봐요."],
    simplify=[
        "3D 모델과 책 그림은 이가 더 많지만(모델은 다섯), 여기서는 뽑기 쉽게 크게 만든 이 세 개만 두었어요. 막대가 올라가는 높이는 약 5 cm로 모델과 비슷해요.",
        "안내 막대 두 개와 기둥 대신, 막대에 긴 홈을 뚫어 꼬치 둘에 꿰었어요.",
        "톱니가 맞물리는 곳에 손가락이 끼지 않게 살창을 덮었어요. 살창 사이로 톱니를 볼 수 있어요. 살창과 모루는 한 몸인 틀이에요.",
        "육각 머리 대신 네모난 머리를 막대와 한 몸으로 만들었어요.",
        "돌리는 크랭크는 책 그림에 없어요. 살창 앞으로 나온 육각에 끼웠어요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 벽 4겹(톱니바퀴, 크랭크, 막대는 6겹), 채움(속을 채우는 비율) 15퍼센트로 해요. "
         "톱니 첫 층이 옆으로 퍼졌으면 그 테두리를 꼭 깎아요. 막대가 잘 안 떨어지면 긴 홈 안쪽과 막대 앞뒤 면을 사포로 문질러요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 힘: 톱니가 밀 때의 안내 반력 ═════════════════
def face(g, c):
    """윤곽 g 에서 점 c 에 가장 가까운 변의 바깥 방향과, c 에서 가장 가까운 모서리(15도 넘게 꺾인 점)까지 거리"""
    g = orient(g)
    xy = np.array(g.exterior.coords)[:-1]
    xy = xy[np.linalg.norm(np.roll(xy, -1, 0) - xy, axis=1) > 1e-6]
    d = np.roll(xy, -1, 0) - xy
    u = np.clip(((c - xy) * d).sum(1) / (d * d).sum(1), 0, 1)
    k = int(np.argmin(np.linalg.norm(xy + d * u[:, None] - c, axis=1)))
    t = d[k] / np.linalg.norm(d[k])
    an = np.arctan2(d[:, 1], d[:, 0])
    turn = np.abs((an - np.roll(an, 1) + math.pi) % (2 * math.pi) - math.pi)
    return np.array([t[1], -t[0]]), float(np.linalg.norm(xy[turn > 15 * DEG] - c, axis=1).min())


def contact(a):
    """자세 a 에서 닿는 점들 [(점, 막대가 밀리는 방향)], 막대 높이. 막대를 0.08 내려 겹치는 조각마다 하나.
    방향은 모서리가 아닌 쪽(평평하거나 매끈한 면)의 것: 톱니바퀴 면이면 그 바깥 방향, 랙 면이면 그 안쪽 방향"""
    h = h_of(a)
    pin = place_pin(pinion_local(), a)
    rod = affinity.translate(rod_outline(), 0, h)
    both = pin.intersection(affinity.translate(rod_outline(), 0, h - 0.08))
    out = []
    parts = sorted((g for g in getattr(both, "geoms", [both]) if not g.is_empty), key=lambda g: -g.area)
    for g in parts[:1]:                                              # 가장 깊이 겹치는 곳 = 실제로 받치는 이
        if g.area < 2e-3:
            continue
        c = np.array(g.centroid.coords[0])
        (np_, dp), (nr, dr) = face(pin, c), face(rod, c)
        out.append((c, np_ if dp >= dr else -nr))
    return out, h


@lru_cache(None)
def contacts():
    A, H, a_s, a_r = lift(0.0)
    out = []
    for a in np.linspace(a_s - 1.0, a_r + 0.6, 120):
        if min(h_of(float(a) - 1.0) - h_of(float(a)), h_of(float(a)) - h_of(float(a) + 1.0)) > 0.05:     # 막대가 실제로 올라가는 자세만(이끝 원호 위에 얹혀 높이가 그대로인 끝 구간은 올릴 일이 없음)
            cs, h = contact(float(a))
            out += [(float(a), c, n, h) for c, n in cs if n[1] > 0.0]
    return out


def solve(c, n, mu_g, mu_t):
    """접촉 힘 1 당 (올리는 힘, 안내 두 곳의 옆 힘, 접촉 힘 벡터)"""
    rel = np.array([-(c[1] - C[1]), c[0] - C[0]]) * -1.0 - np.array([0.0, RP])     # 시계로 도는 톱니바퀴 점의 속도 빼기 막대 속도(돈 각 1 당)
    tau = np.array([-n[1], n[0]])
    s = 0.0 if abs(rel @ tau) < 1e-9 else math.copysign(1.0, rel @ tau)
    F = n + mu_t * s * tau
    y1, y2 = G1[1], G2[1]                                            # 막대의 홈을 꿰는 꼬치(움직이지 않음)
    R2 = ((c[0] - XR) * F[1] - (c[1] - y1) * F[0]) / (y2 - y1)
    R1 = -F[0] - R2
    return F[1], abs(R1) + abs(R2), F


def lock_mu():
    """안내 마찰이 얼마가 되면 톱니가 밀어도 막대가 안 올라가나(톱니끼리 마찰 0.3)"""
    lo, hi = 0.0, 3.0
    for _ in range(30):
        m = (lo + hi) / 2
        ok = all(solve(c, n, m, MU_T)[0] - m * solve(c, n, m, MU_T)[1] > 0 for _, c, n, _ in contacts())
        lo, hi = (m, hi) if ok else (lo, m)
    return lo


def mass_g(m):
    """벽 4겹에 속 15퍼센트(위아래 1 mm 는 꽉 참)일 때의 무게 g"""
    b, out = m.bounding_box(), 0.0
    for z in np.arange(b[2] + 0.25, b[5], 0.5):
        g = K.D.man_slice(m, float(z))
        if not g.is_empty:
            out += (g.area - (0.0 if min(z - b[2], b[5] - z) < 1.0 else 0.85 * g.buffer(-X.WALL).area)) * 0.5
    return out * RHO


def hand_need(mu, slant):
    """손잡이 끝을 도는 쪽으로 미는 힘 N(가장 센 자리). 머리에 1 N 짐, 톱니와 안내와 축의 마찰이 모두 mu"""
    W = mass_g(rod_solid()) * G9 + 1.0
    worst = 0.0
    for _, c, n, _ in contacts():
        fy, rs, F = solve(c, n, mu, mu)
        den = fy - mu * rs
        if den <= 0:
            return math.inf
        N = W / den
        r = c - np.array(C)
        T = abs(r[0] * F[1] - r[1] * F[0]) * N + mu * np.linalg.norm(F) * N * K.TURN_D / 2
        worst = max(worst, T / HR)
    return float(worst / math.cos(slant * DEG))


# ═════════════════ 응력, 뽑힘 ═════════════════
def stress_rows():
    d, H = K.SKEWER_D, X.HOLD
    root = TH_P + 2 * 1.25 * MOD * TAN                               # 랙 이뿌리 두께
    wall_l, wall_r = XR - SLOT_W / 2 - ROD_X0, X_ROOT - XR - SLOT_W / 2
    arm = G1[1] - AN_TOP                                             # 아래 안내에서 머리까지
    hub = math.pi * ((HEX_AF / 2) ** 4 - (K.TURN_D / 2) ** 4) / (4 * HEX_AF / 2)
    return [("손잡이 뿌리(앞 끝을 10 뉴턴으로 밀 때)", X.post_stress(10.0 * (Z_KN1 - Z_HX1), KN_R), X.LIM_X),
            ("톱니바퀴 육각 축통(손잡이 앞 끝을 10 뉴턴으로 밀 때, 살창 구멍에서 꺾임)", X.KT_ROOT * 10.0 * (Z_KN1 - (Z_CV0 + Z_CV1) / 2) / hub, X.LIM_X),
            ("축 꼬치(톱니바퀴를 50 뉴턴으로 밀 때)", X.skewer(H, (Z_B + Z_F) / 2, d, "외팔"), X.LIM_SK),
            ("안내 꼬치(막대를 50 뉴턴으로 밀 때)", X.skewer(H, (Z_B + Z_F) / 2, d, "외팔"), X.LIM_SK),
            ("랙 이 뿌리(이 끝을 50 뉴턴으로 누를 때)", 6 * H * (X_TIPR - X_ROOT) / ((Z_F - Z_B) * root ** 2), X.LIM_P),
            ("막대 아래쪽(머리를 옆으로 10 뉴턴으로 밀 때)", 6 * 10.0 * arm / ((Z_F - Z_B) * (wall_l + wall_r) ** 2), X.LIM_P),
            ("막대 아래쪽(머리를 앞에서 10 뉴턴으로 누를 때)", 6 * 10.0 * arm / ((wall_l + wall_r) * (Z_F - Z_B) ** 2), X.LIM_P),
            ("살창의 살(가운데를 10 뉴턴으로 누를 때)", 6 * 10.0 * max(b - a for a, b in zip(RIBS, RIBS[1:])) / 4 / (BAR * (Z_CV1 - Z_CV0) ** 2), X.LIM_P)]


def pull():
    pegs = [K.hole(h) for h in H_FR]
    pts = {"모루": [(x, y, Z_CV1) for x in (AN_X0, XR, AN_X1) for y in (K.BASE_TOP, WING_TOP)],
           "살창": [(x, y, Z_CV1) for x in (CV_X0, C[0], CV_X1) for y in (CV_Y0, C[1], CV_Y1)],
           "손잡이 끝": [(C[0] + HR * math.cos(t), C[1] + HR * math.sin(t), Z_KN1) for t in np.arange(0.0, 6.2, 0.5)]}
    return X.anchor_pull(unary_union([circ(6.0, p) for p in pegs]), pegs, pts)


# ═════════════════ 끼임 ═════════════════
WHY_PLAY = "축 구멍과 긴 홈의 놀음은 0.3 mm 안이라 윤곽 오차 0.3 mm 안에 듦"


def pinch_bodies(e):
    """손가락이 만나는 것 모두(뒤판, 바닥판, 꼬치, 고리, 모루까지)"""
    fat = lambda g: g.buffer(e, 8) if e else g                                 # noqa: E731
    at = lambda g: affinity.translate(g, *C)                                   # noqa: E731
    out = {"톱니바퀴": ("P", fat(pinion_plan()), Z_F),
           "크랭크": ("P", fat(crank_plan()), Z_HX1),
           "손잡이": ("P", fat(circ(KN_R, knob_local())), Z_KN1),
           "톱니 막대": ("R", fat(rod_plan()), Z_F),
           "막대 머리": ("R", fat(head_plan()), Z_HD),
           "틀": ("fix", fat(frame_outline()), Z_CV1),
           "축 고리": ("fix", fat(circ(K.RING_OD / 2, C)), Z_R1),
           "축 꼬치": ("fix", fat(circ(K.SKEWER_D / 2, C)), -K.BOARD_T + SK_AX),
           "안내 꼬치": ("fix", fat(unary_union([circ(K.SKEWER_D / 2, G1), circ(K.SKEWER_D / 2, G2)])), -K.BOARD_T + SK_G),
           "뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
           "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0)}
    # 톱니바퀴 무리의 윤곽은 제 축이 원점
    return out


def rod_at(t, e):
    return (0.0, (0.0, float(t)))


def turn_path(kind):
    """손잡이를 돌리는 길. t = 시계로 돈 각(A0 에서)"""
    if kind == "올림":
        def fn(t, e):
            a = A0 - t
            return {"P": (a, C), "R": (0.0, (0.0, h_of(a, e)))}
        return X.Path("손잡이를 돌려 막대를 올림", fn, lambda e: A0 - lift(e)[2], lambda e: A0 - lift(e)[3] - 0.25, "swing",
                      hand=[("P", knob_local()), ("R", (XR, AN_TOP))], mates=(("톱니바퀴", "톱니 막대"),), mate_gap=(0.15, 1.5))

    def fn(t, e):
        return {"P": (A0 - t, C), "R": (0.0, (0.0, 0.0))}
    return X.Path("이가 없는 쪽이 지나감", fn, lambda e: A0 - lift(e)[3], lambda e: A0 - lift(e)[2] + 360.0, "oneway",
                  hand=[("P", knob_local())], same="막대는 모루 위에 있고 톱니바퀴가 축 둘레로 돌 뿐")


def hand_path():
    def fn(t, e, s):
        return {"P": (s, C), "R": (0.0, (0.0, t * HMAX))}
    a0, a1 = free_range()
    return X.Path("손으로 막대를 올렸다 놓음", fn, 0.0, 1.0, "swing", hand=[("R", (XR, AN_TOP))],
                  same="이가 랙의 길 밖일 때라 막대는 긴 홈만 따라 감", hold=(a0, a1, 6, "톱니바퀴 각"))


def paths():
    return [turn_path("올림"), turn_path("빔"), hand_path()]


@lru_cache(None)
def paths_c():
    return tuple(paths())


def finger_solids(path, t, e):
    """끼임 셈의 길 t 자세를 입체로. 막대를 손으로 올리는 길은 이름에 톱니바퀴 각이 들어 있음"""
    m = re.match(r"손으로 막대를 올렸다 놓음\(톱니바퀴 각 (-?[\d.]+)\)", path)
    if m:
        ps = (float(m.group(1)), t * HMAX)
    elif path.startswith("손으로"):
        ps = (free_range()[0], t * HMAX)
    else:
        a = A0 - t
        ps = (a, h_of(a, e) if path.startswith("손잡이를 돌려") else 0.0)
    return [*statics().values(), *movers(ps).values()]


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, list(paths_c()), no_play={g: WHY_PLAY for g in "PR"}, rules=True, confirm=X.no_finger(finger_solids))


# ═════════════════ 검사 ═════════════════
def seen():
    a_s, a_r = lift(0.0)[2:]

    def rack_(p):
        h = p[1]
        return [np.array([x, YT - i * PIT + h, Z_F + 0.05]) for i in range(NR) for x in (X_ROOT - 1.5, X_ROOT + 1.5, PX + 0.5) for _ in (0,)]

    def gear_(p):
        a = p[0]
        return [np.array([C[0] + r * math.cos((a + d) * DEG), C[1] + r * math.sin((a + d) * DEG), Z_F + 0.05]) for d in (0.0, 18.0, 36.0) for r in (27.0, 29.5, 31.5)]

    def head_(p):
        return [np.array([x, AN_TOP + p[1] + y, Z_HD + 0.05]) for x in range(-32, -5, 5) for y in (2.0, 7.0, 12.0)]

    def solids(p):
        return [m for k, m in {**statics(), **movers(p)}.items() if k not in ("뒤판", "바닥판")]
    eye = X.model_eye((0.1, 1.72, 4.4), (0.1, 1.72, 0.0), (0.0, 100.0, 5.0), 50.0)
    poses = [pose(float(a)) for a in np.linspace(a_r, a_r + 360.0, 9, endpoint=False)]
    return X.seen({"톱니 막대의 이": rack_, "톱니바퀴의 이": gear_, "막대 머리": head_}, solids, poses, eye)


def fall_check():
    """놓인 뒤 떨어지는 막대가 도는 톱니바퀴에 걸리지 않는지(손잡이를 1초에 반의 반 바퀴에서 한 바퀴까지)"""
    pin = pinion_local()
    worst, t_fall = 0.0, 0.0
    for e in (0.0, 0.3, -0.3):
        A, H, _, a_r = lift(e)
        p = pin.buffer(e, 8) if e else pin
        r = rod_outline().buffer(e, 8) if e else rod_outline()
        h0 = float(H[-1])
        tf = math.sqrt(2 * h0 / 9810.0)
        t_fall = max(t_fall, tf)
        for w in (90.0, 180.0, 360.0):
            for tau in np.linspace(0.0, tf, 60):
                h = max(h0 - 4905.0 * tau * tau, 0.0)
                worst = max(worst, place_pin(p, a_r - 0.25 - w * tau).intersection(affinity.translate(r, 0, h)).area)
    return worst, t_fall


def rest_check():
    """놓인 뒤부터 다시 물기 전까지 막대가 모루 위에 있을 때 톱니바퀴와 겹친 넓이"""
    pin = pinion_local()
    worst = (0.0, 0.0, 0.0)
    for e in (0.0, 0.3, -0.3):
        a_s, a_r = lift(e)[2:]
        p = pin.buffer(e, 8) if e else pin
        r = rod_outline().buffer(e, 8) if e else rod_outline()
        for a in np.arange(a_s, a_r + 360.0 - 0.25, 1.0):
            worst = max(worst, (place_pin(p, float(a)).intersection(r).area, e, float(a) - 360.0))
    return worst


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    rows.add("자리: 꼬치가 뒤판 구멍에, 틀이 바닥판 위", all(K.name_of(*K.hole(h)) == h for h in (H_AX, *H_G, *H_FR)) and frame_outline().bounds[1] >= K.BASE_TOP - 1e-6
             and all(frame_outline().buffer(0.01).contains(circ(K.FIT_D / 2 + K.MIN_WALL, K.hole(h))) for h in H_FR),
             f"축 {H_AX}, 안내 {', '.join(H_G)}, 틀 {', '.join(H_FR)}. 틀 꼬치 구멍 둘레 살 {K.MIN_WALL:g} 이상")
    got = {e: lift(e) for e in (0.0, 0.3, -0.3)}
    mono = all(np.diff(g[1]).min() > -0.05 and np.diff(g[1]).max() < 0.6 for g in got.values())
    rows.add("요점: 이가 밀어 막대가 끊기지 않고 올라가다가, 마지막 이가 빠지면 한 번에 0 으로 떨어짐(그린 대로와 윤곽 0.3 크고 작게)",
             mono and min(g[1][-1] for g in got.values()) >= 40 and max(g[1].max() for g in got.values()) <= HMAX - 1,
             "; ".join(f"윤곽 {e:+g}: {g[2] - g[3]:.0f}도 도는 동안 {g[1][-1]:.1f} mm 오름" for e, g in got.items()) + f". 홈이 허락하는 오름 {HMAX:g}")
    worst, tf = fall_check()
    rows.add("떨어지는 막대가 도는 톱니바퀴에 안 걸림(손잡이를 1초에 반의 반, 반, 한 바퀴로 돌릴 때)", worst < 0.02, f"겹친 넓이 최대 {worst:.4f} 제곱 mm, 떨어지는 데 {tf:.2f}초(마찰 없을 때)")
    rw = rest_check()
    rows.add("막대가 쉬는 동안 톱니바퀴의 이와 민 테가 랙에 안 닿음", rw[0] < 0.02, f"겹친 넓이 최대 {rw[0]:.4f} 제곱 mm(윤곽 {rw[1]:+g}, 각 {rw[2]:.0f}도)")
    rows.add("두 안내 꼬치가 늘 긴 홈 속, 막대 앞은 살창이 막음",
             G1[1] - HMAX - SLOT_W / 2 > Y_HEAD + 2 and ROD_TOP > G2[1] + SLOT_W / 2 + 2 and Z_CV0 - Z_F >= 0.2,
             f"홈 아래 끝과 머리 사이 살 {G1[1] - HMAX - SLOT_W / 2 - Y_HEAD:.1f}, 막대와 살창 사이 {Z_CV0 - Z_F:.1f} mm, 안내 사이 {G2[1] - G1[1]:g}")
    far = (99.0, "")
    A, _, _, a_r = lift(0.0)
    for a in np.linspace(a_r, a_r + 360.0, 36, endpoint=False):
        p = pose(float(a))
        others = {**S0, "막대": movers(p)["막대"], "톱니바퀴": movers(p)["톱니바퀴"]}
        kx, ky = knob_local()
        c, s = math.cos(p[0] * DEG), math.sin(p[0] * DEG)
        g = X.finger_gap((C[0] + kx * c - ky * s, C[1] + kx * s + ky * c), KN_R, Z_KN1, others)
        far = min(far, g)
    rows.add("손잡이가 맨 앞, 쥔 손가락이 다른 것과 떨어짐", Z_KN1 >= Z_R1 + X.FING_L and far[0] >= X.FING_NEED,
             f"손잡이 끝이 고리보다 {Z_KN1 - Z_R1:.1f} mm 앞, 손가락 거리 {far[0]:.1f} mm({far[1] or '없음'}), 필요한 거리 {X.FING_NEED:g}")
    mk = lock_mu()
    rows.add("안내가 안 잠김: 톱니끼리 마찰 0.3 일 때 안내 마찰이 0.847 을 넘어야 막대가 못 올라감(자세마다 접촉 점과 방향을 윤곽에서 잼)", mk >= X.LOCK_NEED, f"안내 마찰 {mk:.2f} 까지 올라감")
    need = {m: {"바로": hand_need(m, 0.0), "15도 비스듬히": hand_need(m, 15.0)} for m in X.MUS}
    rows.add(*X.hand_row({"손잡이 돌리기": need}))
    J, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 4))
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임: 톱니바퀴, 크랭크, 손잡이, 톱니 막대, 머리, 틀(모루와 살창), 고리, 꼬치, 뒤판, 바닥판(뺀 짝 없음, 떨어지는 길은 손으로 올렸다 놓는 길로 봄)")
    rows.stress(stress_rows(), note="손으로 미는 힘은 10 뉴턴, 잡고 누르는 힘은 50 뉴턴. 손잡이는 앞 끝에서 밀었음")
    rows.pegs(pull(), len(H_FR))
    v, who, n = X.overlap(statics(), movers, cycle_poses(48))
    rows.add("실제 입체끼리 겹침 0", v <= X.TOL_V, f"{n}자세(한 바퀴와 놓기 직전), 모든 짝에서 겹침 최대 {v:.4f} 세제곱 mm{('(' + who + ')') if v > 1e-6 else ''}")
    S, m = statics(), movers(ASM)
    f_, b_ = (0, 0, 1), (0, 0, -1)
    stop = {"막대 앞": X.first_stop(m["막대"], [S["틀"]], f_), "막대 뒤": X.first_stop(m["막대"], [S["뒤판"]], b_),
            "톱니바퀴 앞": X.first_stop(m["톱니바퀴"], [S["틀"]], f_), "크랭크 앞": X.first_stop(m["크랭크"], [S["축 고리"]], f_), "톱니바퀴 뒤": X.first_stop(m["톱니바퀴"], [S["뒤판"]], b_),
            "막대 왼쪽": X.first_stop(m["막대"], [S[f"안내 꼬치 {H_G[0]}"], S[f"안내 꼬치 {H_G[1]}"]], (-1, 0, 0)),
            "막대 오른쪽": X.first_stop(m["막대"], [S[f"안내 꼬치 {H_G[0]}"], S[f"안내 꼬치 {H_G[1]}"]], (1, 0, 0))}
    rows.add("안 빠짐: 고리, 뒤판, 꼬치가 막음(0.05 mm 씩 옮겨 봄)", all(w > 0.02 and t < 1.0 for t, w in stop.values()), ", ".join(f"{k} {t:.2f} mm" for k, (t, w) in stop.items()))
    z = (0, 0, 1)
    todo = [*((f"안내 꼬치 {h}", S[f"안내 꼬치 {h}"], z, 30) for h in H_G), ("톱니 막대", m["막대"], z, 30), ("축 꼬치", S["축 꼬치"], z, 30),
            ("톱니바퀴", m["톱니바퀴"], z, 45), ("틀", S["틀"], z, 45), *((f"틀 꼬치 {h}", S[f"틀 꼬치 {h}"], z, 30) for h in H_FR),
            ("크랭크", m["크랭크"], z, 45), ("축 고리", S["축 고리"], z, 45)]
    od = X.assembly([S["뒤판"], S["바닥판"]], todo)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", bad_[1] <= X.TOL_V, f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    ok_len = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and -K.BOARD_T + SK_AX >= Z_R1 and Z_CV0 + 2 <= -K.BOARD_T + min(SK_G, SK_FR) <= Z_CV1
    rows.add("꼬치 길이 5 mm 단위, 15 mm 이상, 고리와 살창까지 닿고 앞으로 안 나옴", ok_len,
             f"{CUT_TXT}. 축 꼬치 끝 {-K.BOARD_T + SK_AX:g}(고리 앞면 {Z_R1:g}), 안내와 틀 꼬치 끝 {-K.BOARD_T + SK_FR:g}(살창 {Z_CV0:g}에서 {Z_CV1:g})")
    cut = sorted((int(p_), int(c_)) for p_, c_ in re.findall(r"(\d+) mm (\d+)개", T[0].split("예요")[0]))
    body = [T[0].split("다듬어요.")[1], *T[1:]]
    used_ = [(int(x_), int(y_)) for t_ in body for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_)]
    tally = sorted((n_, sum(c_ for p_, c_ in used_ if p_ == n_)) for n_ in {p_ for p_, _ in used_})
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p_["label"] + " " + p_["pose"] for p_ in PARTS] + [c_["use"] for c_ in SKEWERS]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not bad and cut == tally == sorted(_by_len().items()) and 5 <= len(T) <= 9 and named == {H_AX, *H_G, *H_FR}
    rows.add("학생 글: 기호와 어려운 말 없음, 꼬치 길이와 개수, 구멍 이름이 표와 같음, 단계 5에서 9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {tally} {named}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = {"바퀴": ("#d6a94a", "#7c5a10"), "막대": ("#94a3b8", "#334155"), "모루": ("#64748b", "#1e293b"), "손잡이": ("#f87171", "#991b1b")}


def front(a, h):
    return {"바퀴": place_pin(pinion_plan(), a), "크랭크": place_pin(crank_plan(), a), "손잡이": place_pin(circ(KN_R, knob_local()), a),
            "막대": affinity.translate(rod_plan().union(head_plan()), 0, h), "틀": frame_outline().difference(frame_holes())}


def draw_assembly():
    f = K.Fig(1500, 940)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(막대가 쉬는 자세)", "h", "start", px=True)
    f.text(20, 48, "손잡이를 시계 방향으로 돌리면 이가 막대를 들어 올리고, 이가 끝나면 막대가 떨어져 모루를 쳐요", "s", "start", px=True)
    f.at(520, 790, 3.6)
    f.board(cols=("D", "R"), rows=(1, 15))
    f.path(box(-90, 0, 90, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    g = front(A0, 0.0)
    f.path(g["막대"], *COL["막대"], 1.1, 1.0)
    f.path(g["바퀴"], *COL["바퀴"], 1.1, 1.0)
    f.path(g["틀"], *COL["모루"], 1.0, 0.45)
    f.path(g["크랭크"], *COL["손잡이"], 1.0, 0.9)
    f.path(g["손잡이"], *COL["손잡이"], 1.0, 1.0)
    for c, nm in ((C, H_AX), (G1, H_G[0]), (G2, H_G[1]), *((K.hole(h), h) for h in H_FR)):
        f.skewer_end(*c, name="")
        f.text(c[0], c[1] + 5.0, nm, "hn")
    f.arc_arrow(C[0], C[1], 40.0, 100.0, 20.0)
    f.line(XR - 24, 30.0, XR - 24, 80.0, "arr", True, True)
    kx, ky = knob_local()
    ka = (C[0] + kx * math.cos(A0 * DEG) - ky * math.sin(A0 * DEG), C[1] + kx * math.sin(A0 * DEG) + ky * math.cos(A0 * DEG))
    f.label(ka[0] + 3, ka[1] + 3, 90, 158, "손잡이", "start")
    f.label(C[0] + 24, C[1] - 6, 90, 104, "톱니바퀴(이 셋)", "start")
    f.label(X_TIPR - 1, YT - 2 * PIT, 90, 70, "막대의 톱니(랙)", "start")
    f.label(ROD_X0 + 1, ROD_TOP - 4, -84, 172, "톱니 막대", "end")
    f.label(XR - 3, G2[1] - 3, -84, 140, "안내 꼬치(살창 뒤)", "end")
    f.label(XR - HEAD_HW + 2, AN_TOP + 8, -84, 50, "막대 머리", "end")
    f.label(AN_X0 + 2, 18, -84, 18, "모루(틀 아래)", "end")
    f.label(CV_X0 + 2, 118, -84, 100, "살창(틀)", "end")
    f.text(1090, 90, "옆에서 본 앞뒤 차례(왼쪽이 뒤판)", "t", "start", px=True)
    k, x0 = 9.0, 1100
    rows_ = [("톱니바퀴 축", [(-6, 0, "뒤판"), (Z_B, Z_F, "바퀴"), (Z_CV0, Z_CV1, "살창"), (Z_HX0, Z_HX1, "크랭크"), (Z_R0, Z_R1, "고리")], 170),
             ("안내 꼬치", [(-6, 0, "뒤판"), (Z_B, Z_F, "막대"), (Z_CV0, Z_CV1, "살창")], 310),
             ("틀 꼬치", [(-6, 0, "뒤판"), (0.0, Z_CV1, "틀")], 450)]
    for nm, seg, y in rows_:
        f.raw(f'<text x="{x0}" y="{y - 34}" font-size="14" font-weight="bold" fill="#16202e">{nm}</text>')
        f.raw(f'<rect x="{x0}" y="{y - 3}" width="{(seg[-1][1] + 6) * k:.1f}" height="6" fill="#d9b47a" stroke="#6b4f2a"/>')
        for i, (a, b, lab) in enumerate(seg):
            f.raw(f'<rect x="{x0 + (a + 6) * k:.1f}" y="{y - 14}" width="{(b - a) * k:.1f}" height="28" fill="#e2e8f0" fill-opacity="0.85" stroke="#475569"/>')
            ty = y + 30 if i % 2 == 0 else y + 46
            f.raw(f'<text x="{x0 + ((a + b) / 2 + 6) * k:.1f}" y="{ty}" text-anchor="middle" font-size="12" fill="#334155">{lab}</text>')
    for i, t_ in enumerate((f"막대가 오르는 높이 약 {lift(0.0)[1][-1] / 10:.0f} cm", f"꼬치: {CUT_TXT}", "멈춤 고리: 2 mm 1개")):
        f.text(1090, 570 + 24 * i, t_, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1300, 840)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"pinion": (210, 260, 4.2), "crank": (230, 570, 4.2), "rod": (600, 390, 3.6), "frame": (1010, 390, 3.6)}
    more = {"pinion": [f"이 {NT}개, 육각 {HEX_AF:g}", f"민 테 지름 {2 * R_BLANK:.0f}, 두께 {Z_F - Z_B:g}"],
            "crank": [f"손잡이 지름 {2 * KN_R:g}, 길이 {Z_KN1 - Z_HX1:g}", f"손잡이는 축에서 {HR:g}"],
            "rod": [f"두께 {Z_F - Z_B:g}", f"긴 홈 폭 {SLOT_W:.1f}"], "frame": [f"두께 {Z_CV1:g}, 구멍 {len(H_FR)}개", f"살창 틈 {SLIT:g}, 살 {BAR:g}"]}
    for p in PARTS:
        k = p["file"][4:-4]
        m = p["make"]()
        cx, cy, s = at[k]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 30, p["label"].split("(")[0], "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in (b[5] - 0.2, b[2] + 0.3):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 2, hw, -hh - 2, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate([f"세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", *more[k]]):
            g.text(cx, cy + hh * s + 30 + 16 * i, tx, "s", "middle", px=True)
    K.notes(g, 760, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 2 mm 1개.", "네 가지를 하나씩 뽑아요. 더 살 것은 없어요."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    q = front(*ASM)
    pin, rod, fr, kn, cr = q["바퀴"], q["막대"], q["틀"], q["손잡이"], q["크랭크"]
    rg = circ(K.RING_OD / 2, C).difference(circ(K.SKEWER_D / 2, C))
    steps = [
        dict(cap=T[0], new=[], text=[(0.0, 90.0, f"꼬치 {len(H_FR) + 3}개 자르기")]),
        dict(cap=T[1], sk=H_G),
        dict(cap=T[2], new=[rod], sk_old=H_G),
        dict(cap=T[3], old=[rod], sk=[H_AX], sk_old=H_G),
        dict(cap=T[4], new=[pin], old=[rod], sk_old=[H_AX, *H_G]),
        dict(cap=T[5], new=[fr], old=[rod, pin], sk=H_FR),
        dict(cap=T[6], new=[cr, kn, rg], old=[rod, pin, fr], sk_old=H_FR),
        dict(cap=T[7], old=[rod, pin, fr, cr, kn, rg], spin=[(C[0], C[1], 34.0, 100.0, 20.0)], arrows=[(XR - 24, 30.0, XR - 24, 70.0)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("D", "R"), rows=(1, 15), per_row=4, pw=350,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S = GUIDE["steps"], statics()
    m = movers(ASM)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, at, solid: dict(kind="skewer", len=n, at=at, solid=solid)          # noqa: E731
    rg = lambda t, solid: dict(kind="ring", t=t, solid=solid)                          # noqa: E731
    return dict(turn=0, view=dict(az=30, el=14), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[sk_(SK_G, h, S[f"안내 꼬치 {h}"]) for h in H_G]),
        dict(text=T[2], add=[pr("rod", m["막대"])]),
        dict(text=T[3], add=[sk_(SK_AX, H_AX, S["축 꼬치"])]),
        dict(text=T[4], add=[pr("pinion", m["톱니바퀴"])]),
        dict(text=T[5], add=[pr("frame", S["틀"]), *(sk_(SK_FR, h, S[f"틀 꼬치 {h}"]) for h in H_FR)]),
        dict(text=T[6], add=[pr("crank", m["크랭크"]), rg(2, S["축 고리"])]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
