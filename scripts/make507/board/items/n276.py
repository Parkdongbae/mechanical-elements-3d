# 276 세 갈래 정폭 캠 — 출력만으로 만들기
# 세 갈래 캠의 갈래를 손끝으로 잡고 돌리면, 캠 양쪽에 닿은 둥근 돋움(롤러) 둘이 달린 막대가 곧게 오가요. 캠 한 바퀴에 막대는 세 번 왕복해요.
# 원본: src/mm507/models/m276.ts, 설계표 docs/mm507-sheets/276.md. 원본과 다른 것은 GUIDE["simplify"].
# 막대 안내: 고정 벽 없이, 막대 두 끝의 긴 홈을 고정 꼬치 둘에 걸어 곧게 미끄러지게 함. 롤러는 돌지 않고 막대와 한 몸.
# (링크에 매다는 짜임은 캠이 막다른 자리 근처에서 지레 힘이 커져 핀 구석 끼임이 약 140 뉴턴이라 버림.)
# 캠 축은 뒤의 본에 선 굵은 기둥(속에 꼬치). 막대의 창으로 기둥이 지나가고, 창은 어느 자세에서나 캠 뒤에 가려짐.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 모든 자세는 캠 각 phi(도, 반시계가 +) 하나로 정해짐.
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
from shapely.ops import unary_union

if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402

NO = 276
NAME = "세 갈래 정폭 캠"
MODEL = "m276"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_C, H_P = "K7", {-1: "C7", 1: "S7"}                      # 캠 축, 막대를 거는 두 고정 꼬치
H_PEG = ["J5", "K5", "L5", "E7", "I7", "M7", "Q7", "J9", "K9", "L9"]
C = K.hole(H_C)                                           # (0, 80)
PV = {s: K.hole(h) for s, h in H_P.items()}               # (∓80, 80)
R0, AMP, HALF = 33.0, 11.0, 33.0                          # 설계표: 0.66, 0.22 (1 단위 50 mm)
RR = 4.5                                                  # 롤러 반지름(설계표 3.5 에서 키움: 뿌리 튼튼함)
GAP = 0.4                                                 # 롤러와 캠 사이에 비워 둔 틈(한쪽)
PIN_X = 80.0                                              # 막대 가운데에서 긴 홈 가운데까지
DISC_R, END_H = 40.0, 9.0                                 # 막대 가운데 둥근 판의 반지름(캠이 늘 그 안), 두 팔의 반높이
GUIDE_A = AMP + 0.6                                       # 긴 홈: 두 끝 둥근 자리 가운데까지
END_X = PIN_X + GUIDE_A + 2.0                             # 막대 끝 둥근 자리 가운데
POST_R = 6.6                                              # 캠 축 기둥
SLOT_H = POST_R + 0.65                                    # 창 반높이(틈 0.65)
SLOT_A = AMP + SLOT_H                                     # 창 반길이(둥근 끝까지)
CAP_R = 10.0
DOT = (30.0, 0.0)                                         # 캠 갈래 하나의 표시 홈

# ═════════════════ 앞뒤 ═════════════════
PAN_T = 4.0
BZ = (4.6, 13.6)                                          # 왕복 막대
CZ = (14.2, 22.2)                                         # 캠, 롤러는 막대 앞면에서 CZ[1] 까지
RZ = (13.9, 15.9)                                         # 고정 꼬치 앞의 고리
ROLL_Z = CZ[1] - 1.0                                      # 롤러는 캠 앞면보다 1 mm 낮음(캠이 덮음)
POST_TOP = CZ[1] + 0.2
CAP_Z = (CZ[1] + 0.4, CZ[1] + 7.8)
SK_AX, SK_PV, SK_PEG = 35, 25, 10
AX_END = -K.BOARD_T + SK_AX                               # 29
PV_END = -K.BOARD_T + SK_PV                               # 19


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=96):
    return K.prism(circ(r, c, n), z0, z1)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def move(g, x, y, deg=0.0):
    return affinity.translate(affinity.rotate(g, deg, origin=(0, 0)) if deg else g, x, y)


# ═════════════════ 캠 윤곽과 움직임 ═════════════════
def pitch_points(n=1440):
    """롤러 가운데가 지나는 길(캠 좌표): rho = R0 + AMP cos 3 psi (설계표)"""
    psi = np.linspace(0, 2 * math.pi, n, endpoint=False)
    rho = R0 + AMP * np.cos(3 * psi)
    return np.stack([rho * np.cos(psi), rho * np.sin(psi)], 1)


@lru_cache(None)
def cam_outline():
    """캠 = 롤러 길을 (롤러 반지름 + 틈) 만큼 안으로 줄인 곡선"""
    return Polygon(pitch_points()).buffer(-(RR + GAP), 64).simplify(0.005)


def gaps_at(phi, x):
    """캠 각 phi(도 배열), 막대 가로 x(배열)에서 (왼쪽 틈, 오른쪽 틈)"""
    cam = cam_outline()
    ring = cam.exterior
    shapely.prepare(cam)
    y = 0.0 * x
    co, si = np.cos(phi * DEG), np.sin(phi * DEG)
    out = []
    for s in (-1, 1):
        px = x + s * HALF
        q = shapely.points(co * px + si * y, co * y - si * px)
        d = shapely.distance(q, ring)
        d = np.where(shapely.contains(cam, q), -d, d)
        out.append(d - RR)
    return out


@lru_cache(None)
def table():
    """캠 각 0.25도 간격: 두 틈이 같아지는 막대 자리 x"""
    phi = np.linspace(0.0, 360.0, 1441)
    lo, hi = np.full(len(phi), -AMP - 3.0), np.full(len(phi), AMP + 3.0)
    for _ in range(26):
        m = (lo + hi) / 2
        gl, gr = gaps_at(phi, m)
        up = gr < gl                                      # 오른쪽 틈이 좁으면 막대를 오른쪽으로
        lo, hi = np.where(up, m, lo), np.where(up, hi, m)
    x = (lo + hi) / 2
    gl, gr = gaps_at(phi, x)
    return phi, x, gl, gr


def bar_x(phi):
    p, x, _, _ = table()
    return float(np.interp(phi % 360.0, p, x))


def bar_pos(phi):
    return (bar_x(phi), C[1])


ASM = 0.0
POSES = [float(v) for v in np.linspace(0.0, 360.0, 37)[:-1]] + [15.0, 45.0, 75.0]


# ═════════════════ 평면 윤곽 ═════════════════
@lru_cache(None)
def bar_outline():
    """왕복 막대(가운데가 원점): 캠이 늘 그 안에 드는 가운데 둥근 판(길쭉한 원)과 두 끝이 둥근 곧은 팔.
    캠 둘레가 막대 가장자리를 넘나들지 않아, 캠과 막대 사이에 손가락이 끼는 자리가 없음"""
    disc = LineString([(-AMP, 0.0), (AMP, 0.0)]).buffer(DISC_R, 64)
    arms = LineString([(-END_X, 0.0), (END_X, 0.0)]).buffer(END_H, 32)
    return unary_union([disc, arms])


def slot_plan():
    return LineString([(SLOT_H - SLOT_A, 0.0), (SLOT_A - SLOT_H, 0.0)]).buffer(SLOT_H, 32)


def guide_slots():
    """고정 꼬치가 지나는 두 긴 홈(손가락이 못 드는 폭)"""
    return unary_union([LineString([(s * PIN_X - GUIDE_A, 0.0), (s * PIN_X + GUIDE_A, 0.0)]).buffer(K.TURN_D / 2, 32) for s in (-1, 1)])


def bar_plan():
    return bar_outline().difference(unary_union([slot_plan(), guide_slots()]))


def roller(s):
    return circ(RR, (s * HALF, 0.0))


def cam_bore():
    return circ((2 * POST_R + K.TURN_D - K.SKEWER_D) / 2)


def cam_plan():
    return cam_outline().difference(cam_bore())


@lru_cache(None)
def panel_outline():
    """본: 가운데 둥근 판과 두 고정 꼬치까지의 좁은 띠. 어느 자세에서나 막대 뒤에 다 숨음"""
    return unary_union([circ(28.0, C), box(-86.0, C[1] - 7.0, 86.0, C[1] + 7.0)])


def panel_holes():
    return [C, *PV.values(), *(K.hole(h) for h in H_PEG)]


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def panel_local():
    m = K.prism(panel_outline(), 0.0, PAN_T)
    m += cyl(POST_R, PAN_T - 0.01, POST_TOP, C)
    for c in panel_holes():
        m -= cyl(K.FIT_D / 2, -1.0, 40.0, c, 64)
    return m


@lru_cache(None)
def bar_local():
    m = K.prism(bar_outline().difference(unary_union([slot_plan(), guide_slots()])), *BZ)
    for s in (-1, 1):
        m += cyl(RR, BZ[1] - 0.01, ROLL_Z, (s * HALF, 0.0))
    return m


@lru_cache(None)
def cam_local():
    return K.prism(cam_plan(), *CZ) - cyl(2.5, CZ[1] - 0.8, CZ[1] + 1.0, DOT)


@lru_cache(None)
def cap_solid():
    return cyl(CAP_R, 0.0, CAP_Z[1] - CAP_Z[0]) - cyl(K.FIT_D / 2, -1.0, AX_END + 0.2 - CAP_Z[0], n=64)


def bar_at(phi):
    x, y = bar_pos(phi)
    return bar_local().translate((x, y, 0))


def cam_at(phi):
    return cam_local().rotate((0, 0, phi)).translate((C[0], C[1], 0))


def ring_solid(p, z0, z1):
    return cyl(K.RING_OD / 2, z0, z1, p) - cyl(K.RING_D / 2, z0 - 1, z1 + 1, p)


@lru_cache(None)
def board_solid():
    plate = box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])
    return K.prism(plate.difference(unary_union([K.fit_hole(x, y) for x, y in K.all_holes()])), -K.BOARD_T, 0.0)


def base_solid():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0))


SIDE = {-1: "왼", 1: "오른"}


@lru_cache(None)
def statics():
    d = {"뒤판": board_solid(), "바닥판": base_solid(), "본": panel_local(), "캠 축 꼬치": sk(C, -K.BOARD_T, AX_END),
         "축 마개": cap_solid().translate((C[0], C[1], CAP_Z[0]))}
    for s, n in SIDE.items():
        d[f"{n} 고정 꼬치"] = sk(PV[s], -K.BOARD_T, PV_END)
        d[f"{n} 앞 고리"] = ring_solid(PV[s], *RZ)
    for h in H_PEG:
        d[f"본 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_PEG)
    return d


def movers(phi):
    return {"왕복 막대": bar_at(phi), "캠": cam_at(phi)}


# ═════════════════ 끼임 ═════════════════
SAME = "막대 자리는 두 롤러 틈이 같아지는 곳이라 윤곽 오차(두 쪽이 함께 커짐)에 안 바뀌고, 캠은 축 기둥 둘레로 돎"


def pinch_bodies(e):
    fat = lambda g: g.buffer(e, 8) if e else g                                   # noqa: E731
    d = lambda c, r: fat(circ(r, c, 48))                                           # noqa: E731
    both = lambda f: unary_union([f(s) for s in (-1, 1)])                          # noqa: E731
    return {"뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
            "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0),
            "본": ("fix", fat(panel_outline()), PAN_T),
            "축 기둥": ("fix", d(C, POST_R), POST_TOP), "축 마개": ("fix", d(C, CAP_R), CAP_Z[1]),
            "고정 꼬치 고리 둘": ("fix", both(lambda s: d(PV[s], K.RING_OD / 2)), RZ[1]),
            "왕복 막대": ("bar", fat(bar_outline().difference(unary_union([slot_plan(), guide_slots()]))), BZ[1]),
            "롤러 둘": ("bar", both(lambda s: fat(roller(s))), ROLL_Z),
            "캠": ("cam", fat(cam_outline().difference(cam_bore())), CZ[1])}


def fn_path(phi, e):
    return {"bar": (0.0, bar_pos(phi)), "cam": (phi, C)}


def paths():
    """캠은 120도마다 같은 모양이라 repeat(0에서 180도까지 봄). 손은 캠의 가장 먼 점(갈래 끝) 또는 막대"""
    return [X.Path("캠 갈래를 잡고 돌리기", fn_path, 0.0, 120.0, "repeat", same=SAME),
            X.Path("막대를 손으로 밀고 당기기(캠이 따라 돎)", fn_path, 0.0, 120.0, "repeat", hand=[("bar", (0.0, 0.0))], same=SAME)]


def pinch_plays():
    ends = lambda gx, gy: [(0.0, gx, 0.0), (0.0, -gx, 0.0), (0.0, 0.0, gy), (0.0, 0.0, -gy)]       # noqa: E731
    p = (K.TURN_D - K.SKEWER_D) / 2                                    # 도는 구멍의 놀음
    return {"bar": ends(GAP, p), "cam": ends(p, p)}


def pinch_skip():
    return {}


def pinch_solids(path, t, e):
    return [*statics().values(), *movers(t % 360.0).values()]


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, paths(), plays=pinch_plays(), skip=pinch_skip(), rules=True, confirm=X.no_finger(pinch_solids))


# ═════════════════ 부품, 꼬치 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    m = m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))
    for tol in (0.001, 0.002, 0.004, 0.008, 0.012, 0.016, 0.02, 0.03):
        q = m.as_original().simplify(tol)
        if X.watertight(q):
            return q
    return m


PARTS = [
    dict(file="276-panel.stl", label="본(캠 축 기둥이 한 몸인 판)", count=1, make=lambda: flat_make(panel_local()),
         pose="평평한 뒷면을 바닥에 놓고 기둥이 위로 서게 뽑아요(서포트 없이). 벽 4겹, 채움 15퍼센트"),
    dict(file="276-cam.stl", label="세 갈래 캠", count=1, make=lambda: flat_make(cam_local()),
         pose="평평한 뒷면을 바닥에 놓고 작은 표시 홈이 위로 가게 뽑아요(서포트 없이). 벽 4겹, 빨간색"),
    dict(file="276-bar.stl", label="왕복 막대(둥근 돋움 롤러 둘이 한 몸)", count=1, make=lambda: flat_make(bar_local()),
         pose="눕힌 채 롤러가 위로 서게 뽑아요(서포트 없이). 벽 4겹, 롤러는 속까지 꽉 채움"),
    dict(file="276-cap.stl", label="축 마개", count=1, make=lambda: flat_make(cap_solid().rotate((180, 0, 0))), pose="막힌 앞면을 바닥에 놓고 뽑아요"),
]
SKEWERS = [
    dict(len=SK_PEG, count=len(H_PEG), use="본을 뒤판에", at=list(H_PEG)),
    dict(len=SK_AX, count=1, use="캠 축(본의 가운데 기둥 속)", at=[H_C]),
    dict(len=SK_PV, count=2, use="왕복 막대가 걸려 미끄러지는 고정 꼬치", at=list(H_P.values())),
]
RINGS = {2: 2}
BUY = []
CUT_TXT = f"{SK_PEG} mm {len(H_PEG)}개, {SK_AX} mm 1개, {SK_PV} mm 2개"

# ═════════════════ 학생 글 ═════════════════
GUIDE = dict(
    principle="세 갈래 캠이 돌면 캠 양쪽에 닿은 둥근 돋움 둘이 번갈아 밀려서 막대가 좌우로 오가요. 이 캠은 돋움 가운데가 지나는 길의 폭이 어느 쪽으로 재도 같아서, "
              "한쪽이 밀려나는 만큼 맞은편이 따라 들어와요. 그래서 고무줄 같은 당기는 것이 없어도 두 돋움이 늘 캠에 붙어 있어요. 캠이 한 바퀴 돌면 막대는 세 번 왕복해요.",
    steps=[
        f"지름 5 mm 대나무 꼬치를 {CUT_TXT}로 잘라요. 자른 끝은 사포로 다듬어요. 본을 뒤판에 대고 {SK_PEG} mm 꼬치 {len(H_PEG)}개를 {', '.join(H_PEG)} 구멍에 끝까지 꽂아요.",
        f"{SK_AX} mm 꼬치 1개를 {H_C} 구멍의 가운데 기둥 속에, {SK_PV} mm 꼬치 2개를 {H_P[-1]}, {H_P[1]} 구멍에 뒤판 뒷면까지 꽂아요. 옆의 두 꼬치가 막대를 걸어 둘 곳이에요.",
        "왕복 막대를 앞에서 끼워요. 가운데 긴 창은 가운데 기둥에, 두 끝의 긴 홈은 옆의 두 꼬치에 걸어요. 두 꼬치 끝에 2 mm 고리를 1개씩 눌러요. 막대가 좌우로 술술 미끄러질 만큼만 눌러요.",
        "캠의 가운데 구멍을 가운데 기둥에 끼워 두 돋움 사이에 넣어요. 잘 안 들어가면 막대를 좌우로 조금 움직여 맞춰요. 축 끝에 마개를 눌러 끼워요.",
        "캠의 튀어나온 갈래를 손끝으로 잡고 천천히 돌려요. 표시 홈이 한 바퀴 도는 동안 막대가 몇 번 오가는지 세어 보고, 두 돋움이 캠에 붙어 있는지 살펴봐요.",
    ],
    ask=["캠이 한 바퀴 도는 동안 막대는 몇 번 왕복할까요? 캠의 갈래가 다섯이라면 몇 번일까요?",
         "왼쪽 돋움이 캠의 오목한 골에 들어갔을 때, 오른쪽 돋움은 캠의 어디에 닿아 있나요? 왜 그럴까요?"],
    simplify=[
        "원래 그림의 작은 바퀴(롤러)는 핀에 끼워 구르지만, 여기서는 막대와 한 몸인 둥근 돋움이라 구르지 않고 캠 위를 미끄러져요. 그리고 튼튼하도록 반지름을 3.5 mm 에서 4.5 mm 로 키웠고, 캠은 그만큼 작게 했어요.",
        "원래 그림에는 막대를 받치는 것이 보이지 않아요. 벽 사이를 미끄러지게 하면 손가락이 끼기 쉬워서, 막대 두 끝에 긴 홈을 내어 옆의 고정 꼬치 둘에 걸었어요.",
        "돋움과 캠 사이에는 뻑뻑해지지 않게 한쪽에 0.4 mm 쯤 틈을 두었어요. 손으로 막대를 흔들면 그만큼 조금 달각거려요.",
        "캠 자체의 폭은 재는 쪽에 따라 조금 달라요. 늘 같은 것은 돋움 가운데가 지나는 길의 폭 66 mm 예요.",
        "캠 가운데는 가는 축 대신 굵은 기둥에 끼워 돌고, 막대의 창은 그 기둥이 지나가는 자리예요. 창은 늘 캠 뒤에 숨어 있어요.",
        "원래 그림의 가는 막대는 캠 뒤의 가운데 부분을 큰 둥근 판으로 넓혔어요. 캠 둘레와 막대 가장자리가 엇갈리면 손가락이 끼기 때문이에요.",
        "원래 그림은 축이 저절로 돌지만, 여기서는 캠의 갈래를 손으로 잡고 돌려요.",
    ],
    note="모든 부품은 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 막대를 앞으로 세게 당기면 옆 고리가 빠질 수 있어요(부러지지는 않아요). 빠지면 다시 끼워요. "
         "캠이 돋움 사이에서 뻑뻑하면 돋움 옆면을 사포로 아주 조금 다듬어요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 부러짐 ═════════════════
def press_max():
    """압력각(롤러에 눌리는 힘이 막대 방향에서 벗어난 각)의 최대"""
    psi = np.linspace(0, 2 * math.pi, 3601)
    rho, drho = R0 + AMP * np.cos(3 * psi), -3 * AMP * np.sin(3 * psi)
    return float(np.degrees(np.arctan(np.abs(drho) / rho)).max())


TIP = R0 + AMP - RR - GAP                                 # 캠 갈래 끝


def stress_rows():
    H = X.HOLD
    al = math.radians(press_max())
    zc = (CZ[0] + CZ[1]) / 2 - BZ[1]                                            # 롤러에 캠이 닿는 높이
    f_roll = H / math.cos(al)
    T = BZ[1] - BZ[0]
    zin = lambda h, t: (t * h ** 3 - max(t - 2 * X.SKIN, 0) * max(h - 2 * X.WALL, 0) ** 3) / (6 * h)        # noqa: E731
    zout = lambda w, t: (w * t ** 3 - max(w - 2 * X.WALL, 0) * max(t - 2 * X.SKIN, 0) ** 3) / (6 * t)      # noqa: E731
    span = 2 * PIN_X
    strip = DISC_R - SLOT_H
    end_strip = END_H - K.TURN_D / 2
    x_arm = AMP + DISC_R                                                        # 팔이 둥근 판과 만나는 자리
    zm = (BZ[0] + BZ[1]) / 2 - PAN_T
    return [(f"롤러 뿌리(막대를 50 뉴턴으로 밀고 캠을 붙잡음: 압력각 {press_max():.0f}도라 롤러에 {f_roll:.0f} 뉴턴)", X.post_stress(f_roll * zc, RR), X.LIM_X),
            ("캠 축 기둥 뿌리(같은 때, 캠 가운데 높이에 50 뉴턴)", X.post_stress(H * ((CZ[0] + CZ[1]) / 2 - PAN_T), POST_R, K.FIT_D / 2), X.LIM_X),
            ("캠 축 기둥 뿌리(캠을 돋움 쪽으로 눌러 롤러가 받칠 때 73 뉴턴)", X.post_stress(f_roll * ((CZ[0] + CZ[1]) / 2 - PAN_T), POST_R, K.FIT_D / 2), X.LIM_X),
            ("왕복 막대(가운데를 위아래로 50 뉴턴, 창 위아래 두 살만 셈)", H * span / 4 / (2 * zin(strip, T)), X.LIM_P),
            ("왕복 막대(가운데 창 자리를 앞뒤로 50 뉴턴, 두 살만 셈)", H * span / 4 / (2 * zout(strip, T)), X.LIM_P),
            ("왕복 막대(팔과 둥근 판이 만나는 자리를 앞뒤로 50 뉴턴)", H * (PIN_X - x_arm) * (PIN_X + x_arm) / span / zout(2 * END_H, T), X.LIM_P),
            ("왕복 막대(같은 자리를 위아래로 50 뉴턴)", H * (PIN_X - x_arm) * (PIN_X + x_arm) / span / zin(2 * END_H, T), X.LIM_P),
            ("왕복 막대 끝(꼬치 바깥 끝을 앞뒤로 50 뉴턴, 홈 옆의 두 살)", H * (END_X + END_H - PIN_X) / (2 * zout(end_strip, T)), X.LIM_P),
            ("고정 꼬치(막대를 아래로 50 뉴턴: 꼬치마다 25 뉴턴, 본 앞면에서 막대 가운데까지)", X.skewer(H / 2, zm, K.SKEWER_D, "외팔"), X.LIM_SK),
            ("고정 꼬치(한 끝을 아래로 50 뉴턴)", X.skewer(H, zm, K.SKEWER_D, "외팔"), X.LIM_SK),
            ("홈 벽 눌림(50 뉴턴)", H / (K.SKEWER_D * (BZ[1] - BZ[0])), X.LIM_P)]


def anchors():
    pegs = [C, *PV.values(), *(K.hole(h) for h in H_PEG)]
    zc = (CZ[0] + CZ[1]) / 2
    cam = [(C[0] + TIP * math.cos(a), C[1] + TIP * math.sin(a), zc) for a in np.linspace(0, 2 * math.pi, 13)[:-1]]
    ends = [(x + s * PIN_X, C[1], BZ[1]) for s in (-1, 1) for x in (-AMP, AMP)]
    return X.anchor_pull(panel_outline(), pegs, {"캠": cam, "막대 끝": ends, "축 마개": [(*C, CAP_Z[1])]})


# ═════════════════ 검사 ═════════════════
def seen():
    def rollers(phi):
        x, y = bar_pos(phi)
        return [np.array((x + s * HALF + 3.0 * math.cos(a), y + 3.0 * math.sin(a), ROLL_Z + 0.05)) for s in (-1, 1) for a in np.linspace(0, 2 * math.pi, 9)[:-1]]

    def bar_(phi):
        x, y = bar_pos(phi)
        return [np.array((x + v, y + dy, BZ[1] + 0.05)) for v in (-70.0, -52.0, 52.0, 70.0) for dy in (-5.0, 5.0)]

    def cam_(phi):
        co, si = math.cos(phi * DEG), math.sin(phi * DEG)
        pts = []
        for k in range(12):
            a = k * 30 * DEG
            r = (R0 + AMP * math.cos(3 * a)) - RR - 3.0
            pts.append(np.array((C[0] + r * math.cos(a) * co - r * math.sin(a) * si, C[1] + r * math.cos(a) * si + r * math.sin(a) * co, CZ[1] + 0.05)))
        return pts

    def solids(phi):
        return [m for n, m in {**statics(), **movers(phi)}.items() if n != "뒤판"]
    eye = X.model_eye((0.3, 2.0, 5.0), (0.0, 1.55, 0.0), (0.0, 75.0, CZ[1]), 50.0)
    return X.seen({"캠": cam_, "롤러": rollers, "왕복 막대": bar_}, solids, [0.0, 30.0, 60.0, 90.0], eye)


def reversals(x, h=0.5):
    """방향 바꿈 수: 끝값에서 h mm 넘게 되돌아갈 때만 셈(계산의 0.001 mm 잔떨림은 안 셈)"""
    n, way, ext = 0, 0, x[0]
    for v in x:
        if way >= 0 and v > ext or way <= 0 and v < ext:
            if way == 0 and abs(v - ext) < h:
                continue
            way, ext = (way or (1 if v > ext else -1)), v
        elif way and abs(v - ext) > h:
            n, way, ext = n + 1, -way, v
    return n


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    phi, x, gl, gr = table()
    holes = [H_C, *H_P.values(), *H_PEG]
    ext = []
    for p in POSES:
        bx, by = bar_pos(p)
        ext.append(move(bar_outline(), bx, by).bounds)
        ext.append(move(cam_outline(), *C, deg=p).bounds)
    e = (min(q[0] for q in ext), min(q[1] for q in ext), max(q[2] for q in ext), max(q[3] for q in ext))
    po = panel_outline().bounds
    rows.add("자리: 축과 꼬치가 뒤판 구멍에, 구멍 둘레 살 2 mm 이상, 본은 바닥판 윗면 위, 움직이는 것은 바닥판에서 18 mm 넘게 위이고 뒤판 안",
             all(K.name_of(*K.hole(h)) == h for h in holes) and po[1] >= K.BASE_TOP and po[3] <= K.BOARD_Y[1]
             and all(panel_outline().contains(circ(K.FIT_D / 2 + K.MIN_WALL, c)) for c in panel_holes())
             and e[1] - K.BASE_TOP >= 18.0 and e[0] >= K.BOARD_X[0] and e[2] <= K.BOARD_X[1] and e[3] <= K.BOARD_Y[1],
             f"캠 축 {H_C}, 고정 꼬치 {', '.join(H_P.values())}, 본 꼬치 {', '.join(H_PEG)}. 움직이는 것 가로 {e[0]:.1f}에서 {e[2]:.1f}, 세로 {e[1]:.1f}에서 {e[3]:.1f} mm")
    turns = reversals(x)
    err = float(np.abs(x - AMP * np.cos(3 * phi * DEG)).max())
    rows.add("요점: 캠 한 바퀴에 막대 3번 왕복, 왕복 폭 22 mm", turns in (5, 6) and abs(x.max() - AMP) < 0.5 and abs(x.min() + AMP) < 0.5,
             f"막대 가로 {x.min():.2f}에서 {x.max():.2f} mm, 한 바퀴에 방향 바꿈 {turns}번(처음 자리의 것 빼고). 설계표의 11 곱하기 cos 3phi 와 가장 크게 {err:.2f} mm 다름")
    total = gl + gr
    rows.add(f"두 롤러가 늘 캠에 붙음: 캠 한 바퀴 1440자세에서 한쪽 틈 0.1에서 {GAP + 0.5:g} mm(겹침 없음, 설계 틈 {GAP:g})",
             float(min(gl.min(), gr.min())) >= 0.1 and float(max(gl.max(), gr.max())) <= GAP + 0.5,
             f"왼쪽 틈 {gl.min():.3f}에서 {gl.max():.3f}, 오른쪽 틈 {gr.min():.3f}에서 {gr.max():.3f} mm, 두 틈의 합 {total.min():.2f}에서 {total.max():.2f} mm. "
             + " ".join(f"캠 {p:g}도 {np.interp(p, phi, gl):.2f}와 {np.interp(p, phi, gr):.2f}." for p in (0, 15, 30, 45, 60, 75, 90, 105)))
    loose = K.TURN_D - K.SKEWER_D
    rows.add("놀음과 뽑기 오차: 윤곽이 한쪽 0.15 mm 까지 커도 틈이 남음(0.3 mm 커지면 끼므로 사포질)",
             float(min(gl.min(), gr.min())) - 2 * 0.15 > 0.0,
             f"0.15 mm 큰 출력이면 틈 {min(gl.min(), gr.min()) - 0.3:.2f}부터, 0.3 mm 큰 출력이면 {min(gl.min(), gr.min()) - 0.6:.2f}(음수는 눌림), 0.3 mm 작으면 {max(gl.max(), gr.max()) + 0.6:.2f}까지. "
             f"여기에 구멍 놀음(지름 차 {loose:.2f}) 이 긴 홈과 캠 구멍에서 더해짐")
    glen = 2 * GUIDE_A + K.TURN_D
    rows.add("곧은 안내: 두 고정 꼬치가 긴 홈에 늘 들어 있고 홈 끝에 닿지 않음, 홈 폭은 가는 손가락(10 mm)이 못 드는 폭",
             GUIDE_A - float(np.abs(x).max()) >= 0.5 and K.TURN_D < 10.0,
             f"홈 길이 {glen:.1f}, 폭 {K.TURN_D:.2f} mm, 왕복 끝에서 홈 끝 여유 {GUIDE_A - float(np.abs(x).max()):.2f} mm. 막대는 위아래 {K.TURN_D - K.SKEWER_D:.2f} mm 놀음 안에서 곧게 미끄러짐(링크 원호 없음)")
    out_cam = max(affinity.rotate(cam_outline(), float(p), origin=(0, 0)).difference(move(bar_outline(), float(q), 0.0)).area for p, q in zip(phi, x))
    cam_in = min(move(bar_outline(), float(q), 0.0).exterior.distance(affinity.rotate(cam_outline(), float(p), origin=(0, 0))) for p, q in zip(phi, x))
    out_pan = max(affinity.translate(panel_outline(), 0.0, -C[1]).difference(move(bar_outline(), float(q), 0.0)).area for q in x[::8])
    rows.add("캠과 본은 어느 자세에서나 막대의 앞뒤 그림자 안: 캠 둘레와 막대 가장자리가 엇갈리는 자리가 없음",
             out_cam < 0.01 and out_pan < 0.01 and cam_in >= 0.5,
             f"막대 밖으로 나간 캠 {out_cam:.3f}, 본 {out_pan:.3f} 제곱 mm. 캠 둘레와 막대 가장자리 가장 가까울 때 {cam_in:.2f} mm")
    mu = 0.3
    rows.add("캠이 막대를 밀 때 잠기지 않음: 압력각이 마찰 0.3 의 잠김 각보다 작음(옆 안내 벽이 없음)", press_max() < math.degrees(math.atan(1 / mu)),
             f"압력각 최대 {press_max():.1f}도, 잠김 각 {math.degrees(math.atan(1 / mu)):.0f}도")
    slot_in = [float((bar_at(p) ^ (cyl(POST_R, *BZ, C))).volume()) for p in POSES]
    gap_post = min(bar_outline().difference(slot_plan()).distance(circ(POST_R, (-float(q), 0.0))) for q in x[::8])
    show = max(move(slot_plan(), float(q), 0.0).difference(affinity.rotate(cam_outline(), float(p), origin=(0, 0))).area for p, q in zip(phi, x))
    inner = min(affinity.rotate(cam_outline(), float(p), origin=(0, 0)).exterior.distance(move(slot_plan(), float(q), 0.0)) for p, q in zip(phi, x))
    rows.add("막대 창: 축 기둥이 창에 닿지 않고, 창은 캠 한 바퀴 어느 자세에서도 캠 뒤에 다 가려짐(손가락이 앞에서 못 듦)",
             max(slot_in) <= X.TOL_V and show < 0.01 and gap_post >= 0.6,
             f"창 반길이 {SLOT_A:.1f}, 반높이 {SLOT_H:.1f}, 기둥 반지름 {POST_R:g}. 기둥과 창 가장자리 틈 가장 좁을 때 {gap_post:.2f} mm, 캠 밖으로 드러나는 창 넓이 {show:.3f} 제곱 mm, 창 가장자리에서 캠 둘레까지 가장 가까울 때 {inner:.1f} mm")
    J, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 2))
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 2)]), "손가락 끼임(캠 돌리기와 막대 밀기): 뒤판, 바닥판, 본, 캠 축 기둥과 마개, 고정 꼬치 고리, 막대와 롤러, 캠")
    rows.stress(stress_rows(), note="잡고 누르거나 밀고 당기는 힘은 모두 50 뉴턴. 막대를 뒤로 밀면 0.6 mm 뒤의 본이 받고, 앞으로 당기면 옆 고리가 빠짐. 손잡이 꼬치는 없음(캠의 갈래를 잡고 돌림)")
    rows.pegs(anchors(), len(H_PEG) + 3)
    v, who, n = X.overlap(statics(), movers, POSES)
    rows.add(f"실제 입체끼리 겹침 0({len(POSES)}자세)", v <= X.TOL_V, f"겹침 최대 {v:.4f}{'(' + who + ')' if v > 1e-6 else ''} 세제곱 mm")
    rows.add("스치는 틈: 막대와 본 0.6, 막대와 캠 0.6, 막대와 옆 고리 0.3, 마개와 캠 0.4",
             BZ[0] - PAN_T >= 0.59 and CZ[0] - BZ[1] >= 0.59 and RZ[0] - BZ[1] >= 0.29 and CAP_Z[0] - CZ[1] >= 0.39,
             f"본 {BZ[0] - PAN_T:.1f}, 캠 {CZ[0] - BZ[1]:.1f}, 고리 {RZ[0] - BZ[1]:.1f}, 마개 {CAP_Z[0] - CZ[1]:.1f} mm")
    m = movers(ASM)
    z = (0, 0, 1)
    order = [("본", S0["본"], z, 40.0), *((f"본 꼬치 {h}", S0[f"본 꼬치 {h}"], z, 40.0) for h in H_PEG), ("캠 축 꼬치", S0["캠 축 꼬치"], z, 40.0),
             *((f"{n_} 고정 꼬치", S0[f"{n_} 고정 꼬치"], z, 40.0) for n_ in SIDE.values()), ("왕복 막대", m["왕복 막대"], z, 40.0),
             *((f"{n_} 앞 고리", S0[f"{n_} 앞 고리"], z, 15.0) for n_ in SIDE.values()),
             ("캠", m["캠"], z, 30.0), ("축 마개", S0["축 마개"], z, 20.0)]
    od = X.assembly([S0["뒤판"], S0["바닥판"]], order)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 앞에서 끼울 때 걸리는 데 없음", bad_[1] <= X.TOL_V, f"{len(od)}가지, 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    ok_len = (all(s_["len"] % 5 == 0 for s_ in SKEWERS) and CAP_Z[0] + 2.0 <= AX_END <= CAP_Z[1] - 0.8 and PV_END >= RZ[1]
              and -K.BOARD_T + SK_PEG <= PAN_T and RINGS == {2: 2})
    rows.add("꼬치 길이 5 mm 단위, 마개에 2 mm 넘게 물리고 끝이 마개 속, 고리가 꼬치에 다 물림, 본 꼬치는 앞으로 안 튀어나옴", ok_len,
             f"{CUT_TXT}. 캠 축 앞 끝 {AX_END:g}, 고정 꼬치 {PV_END:g}")
    used = {}
    for t_ in T:
        for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            used[int(x_)] = used.get(int(x_), 0) + int(y_)
    want = {s_["len"]: s_["count"] for s_ in SKEWERS}
    texts = [GUIDE["principle"], GUIDE["note"], *T, *GUIDE["ask"], *GUIDE["simplify"], *[q["label"] + " " + q["pose"] for q in PARTS], *[q["use"] for q in SKEWERS]]
    wrong = [q for q in (*X.Rows.BAD, "뉴턴", "파스칼") if any(q in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not wrong and used == want and 4 <= len(T) <= 9 and named == set(holes)
    rows.add("학생 글: 기호와 어려운 단위 없음, 꼬치 길이와 개수, 구멍 이름이 표와 같음", ok, "맞음" if ok else f"틀림 {wrong} {used} {want} {named}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = dict(bar=("#93c5fd", "#1d4ed8"), link=("#cbd5e1", "#475569"), cam=("#fca5a5", "#b91c1c"), roll=("#fcd34d", "#b45309"), cap=("#a8a29e", "#44403c"))


def front(phi):
    x, y = bar_pos(phi)
    d = dict(bar=move(bar_plan(), x, y), cam=move(cam_plan(), *C, deg=phi), rolls=unary_union([move(roller(s), x, y) for s in (-1, 1)]),
             dot=move(circ(2.5, DOT), *C, deg=phi), cap=circ(CAP_R, C), posts=circ(POST_R, C))
    d["rings"] = unary_union([circ(K.RING_OD / 2, p) for p in PV.values()])
    d["pins"] = unary_union([circ(K.SKEWER_D / 2, p) for p in PV.values()])
    return d


def draw_panel(f):
    f.path(panel_outline().difference(unary_union([K.fit_hole(*c) for c in panel_holes()])), "#f1f5f9", "#64748b", 1.0)
    for h in H_PEG:
        f.skewer_end(*K.hole(h), name="")


def draw_mech(f, g):
    f.path(g["bar"], *COL["bar"], 1.0, 0.95)
    f.path(g["cam"], *COL["cam"], 1.1, 0.93)
    f.path(g["dot"], "#fef08a", "#a16207", 1.0)
    f.path(g["rolls"], *COL["roll"], 1.1)
    f.path(g["rings"], "#99d6cc", "#0f766e", 1.0)
    f.path(g["pins"], "#c8a165", "#6b4f2a", 0.9)
    f.path(g["cap"], *COL["cap"], 1.0)


def draw_assembly():
    f = K.Fig(1500, 1060)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 52, "흐린 선은 막대가 왼쪽 끝에 갔을 때(캠 60도)예요. 캠의 갈래를 잡고 돌리면 막대가 좌우로 오가요.", "s", "start", px=True)
    f.at(750, 940, 4.4)
    f.board()
    f.path(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    draw_panel(f)
    g, q = front(ASM), front(60.0)
    draw_mech(f, g)
    for k in ("bar", "rolls"):
        f.path(q[k], "none", "#334155", 0.8)
    f.arc_arrow(C[0], C[1], 47.0, 105, 150)
    x, y = bar_pos(ASM)
    f.label(x - HALF, y, -128, 140, "롤러(둥근 돋움)", "end", "s")
    f.label(PV[-1][0], PV[-1][1] + 4, -128, 108, f"고정 꼬치와 고리({H_P[-1]}, {H_P[1]})", "end", "s")
    f.label(x - 62, y - 6, -128, 56, "왕복 막대", "end", "s")
    f.label(C[0] - 9, C[1] + 24, -45, 192, "세 갈래 정폭 캠", "middle", "s")
    f.label(C[0] + 24, C[1] - 30, 128, 16, "본(막대 뒤에 가려짐)", "start", "s")
    f.label(C[0] + DOT[0], C[1], 128, 132, "표시 홈", "start", "s")
    f.label(C[0] + 5, C[1] - 7, 128, 34, f"축 기둥과 마개({H_C})", "start", "s")
    f.label(PV[1][0] + 8, C[1], 128, 100, "긴 홈", "start", "s")
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1600, 1500)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = dict(panel=(800, 185, 3.6), bar=(800, 630, 6.0), cam=(500, 1150, 5.0), cap=(1100, 1150, 8.0))
    for p in PARTS:
        key = p["file"][4:-4]
        m = p["make"]()
        cx, cy, s = at[key]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        f.at(cx, cy, s)
        f.text(cx, cy - hh * s - 30, p["label"].split("(")[0] + (f" {p['count']}개" if p["count"] > 1 else ""), "t", "middle", px=True)
        f.printed(K.D.man_plan(m), 1.0)
        for z in (b[5] - 0.2, b[2] + 0.3):
            f.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        f.dimension(-hw, -hh - 2, hw, -hh - 2, f"{2 * hw:.0f}", (0, 13))
        f.text(cx, cy + hh * s + 44, f"세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", "s", "middle", px=True)
    K.notes(f, 1420, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 2 mm 2개."])
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    Tx = GUIDE["steps"]
    g = front(30.0)                                                       # 막대가 가운데인 자세(카드 밖으로 안 나감)
    pan = panel_outline().difference(unary_union([K.fit_hole(*c) for c in panel_holes()]))
    ax = [H_C, *H_P.values()]
    bar = g["bar"].union(g["rolls"])
    steps = [
        dict(cap=Tx[0], new=[pan, g["posts"]], sk=H_PEG),
        dict(cap=Tx[1], old=[pan, g["posts"]], sk_old=H_PEG, sk=ax),
        dict(cap=Tx[2], old=[pan], sk_old=[*H_PEG, *ax], new=[g["bar"], g["rolls"], g["rings"]]),
        dict(cap=Tx[3], old=[pan, bar, g["rings"]], sk_old=[*H_PEG, *ax], new=[g["cam"], g["cap"]]),
        dict(cap=Tx[4], old=[pan, bar, g["rings"], g["cam"], g["cap"]], spin=[(C[0], C[1], 46.0, 100, 160)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=2, pw=560,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S_ = GUIDE["steps"], statics()
    m = movers(ASM)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, h, solid: dict(kind="skewer", len=n, at=h, solid=solid)           # noqa: E731
    rg = lambda t, solid: dict(kind="ring", t=t, solid=solid)                          # noqa: E731
    return dict(turn=0, view=dict(az=22, el=12), steps=[
        dict(text=T[0], add=[pr("panel", S_["본"]), *(sk_(SK_PEG, h, S_[f"본 꼬치 {h}"]) for h in H_PEG)]),
        dict(text=T[1], add=[sk_(SK_AX, H_C, S_["캠 축 꼬치"]), *(sk_(SK_PV, H_P[s], S_[f"{n} 고정 꼬치"]) for s, n in SIDE.items())]),
        dict(text=T[2], add=[pr("bar", m["왕복 막대"]), *(rg(2, S_[f"{n} 앞 고리"]) for n in SIDE.values())]),
        dict(text=T[3], add=[pr("cam", m["캠"]), pr("cap", S_["축 마개"])]),
        dict(text=T[4], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
