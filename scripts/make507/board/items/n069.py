# 069 한 톱니 정지 바퀴(구멍판·출력만으로) — 손가락(톱니) 하나가 달린 작은 구동 바퀴가 한 바퀴 돌 때마다
# 톱니 28개짜리 큰 정지 바퀴를 톱니 하나만큼만 밀고, 나머지 시간에는 둥근 가장자리가 두 톱니 사이에 끼어 정지 바퀴를 잡아요.
# 따라 만든 3D 모델: src/mm507/models/m069.ts, kit/k069.ts, 설계표: docs/mm507-sheets/069.md
#
# 모델 치수 × 50 mm: 정지 바퀴 톱니 28개(이끝 반지름 60, 이뿌리 53, 뾰족한 삼각 톱니), 구동 바퀴 둥근 판 반지름 8.5 + 손가락 하나
# (손가락 양옆 ±50° 는 도려 냄), 두 축 사이 67 mm. (모델은 손가락이 판 밖으로 10 mm 까지 나와요.)
# 여기서는 두 축을 구멍 I7 과 O10(가로 6칸 세로 3칸, 거리 67.08 mm)에 맞췄어요.
#
# 움직임은 「실제 모양을 한 바퀴 내내 굴려 보며」 알아냈어요: 구동 바퀴 모양을 1° 씩 돌리며, 정지 바퀴가 손가락에 밀려 겹치지 않는 가장 작은 자리로 가요.
# 손가락 길이(모델 10 mm → 10.75 mm)는 이렇게 굴려 보고 골랐어요: 10 mm 는 정지 바퀴가 쉬는 자리에 따라 손가락이 톱니를 못 밀고 지나가는 때가 있고,
# 11.5 mm 이상은 축이 0.3 mm 만 가까워져도 톱니 둘을 밀어요. 10.75 mm 는 축 사이가 0.5 mm 달라져도 늘 톱니 하나만 밀어요.
#
# 층(뒤판 앞면 = z 0, 앞으로 +):
#   정지 바퀴 0~5 · 받침(허브) 5~8 · 고리 8.5~10.5 · 꼬치 앞끝 12                (축 I7, 꼬치 20 mm)
#   구동 바퀴 판 0~5.5 · 손잡이 팔 5.5~12.5(속 막힌 손잡이 구멍) · 고리 13~15 · 꼬치 앞끝 17   (축 O10, 꼬치 25 mm)
#   손잡이 꼬치 6.5~41.5(30 mm 가 아니라 35 mm). 팔은 정지 바퀴 앞면(5)보다 0.5 mm 앞에서 지나가요.
import io
import math
from functools import lru_cache

import manifold3d as mf
import trimesh
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 69
NAME = "한 톱니 정지 바퀴"
MODEL = "m069"

TAU = 2 * math.pi
DEG = 180 / math.pi

# ═════════════════ 3D 모델 값(× 50 mm) ═════════════════
MODEL_A = K.model_xy(-0.3, 1.5)                   # (-15, 75)
MODEL_DIST = 1.34 * K.UNIT                        # 67
MODEL_DIR = 29.5
MODEL_B = (MODEL_A[0] + MODEL_DIST * math.cos(math.radians(MODEL_DIR)), MODEL_A[1] + MODEL_DIST * math.sin(math.radians(MODEL_DIR)))
N_T = 28                                          # 정지 바퀴 톱니 수
R_TIP, R_ROOT = 1.2 * K.UNIT, 1.06 * K.UNIT       # 60, 53
RB = 0.17 * K.UNIT                                # 구동 바퀴 판 반지름 8.5
MODEL_FINGER = 0.20 * K.UNIT                      # 모델 손가락 길이 10
WC = 50.0                                         # 손가락 양옆을 도려 낸 각
STEP = 360.0 / N_T                                # 톱니 한 칸 12.857°

# ═════════════════ 구멍판 위 자리 ═════════════════
HOLE_A, HOLE_B = "I7", "O10"
PA, PB = K.hole(HOLE_A), K.hole(HOLE_B)           # (-20, 80), (40, 110)
BC = (PB[0] - PA[0], PB[1] - PA[1])               # 정지 바퀴 중심에서 본 구동 바퀴 중심 (60, 30)
DIST = math.hypot(*BC)                            # 67.08
DIR = math.degrees(math.atan2(BC[1], BC[0]))      # 26.57°

# ═════════════════ 만든 치수 ═════════════════
TIP_R = 0.4                                       # 이끝·이뿌리를 둥글린 반지름(뾰족한 끝이 꺾이지 않게)
A_T = 5.0                                         # 정지 바퀴 두께(모델 0.1 × 50)
HUB_A_R, HUB_A_Z1 = 7.0, 8.0                      # 정지 바퀴 앞의 받침(허브)
N_WIN, WIN_AT, WIN_R = 6, 0.58 * R_ROOT, 0.2 * R_ROOT   # 모델과 같은 둥근 창 6개
DIM_R = 46.5                                      # 눈금 점이 놓인 반지름
DIM_D = 1.5                                       # 눈금 점 깊이
FINGER_L, FINGER_W = 10.75, 2.4                   # 손가락 길이(축에서)·너비
NOTCH_R = 5.2                                     # 손가락 둘레 도려 낸 곳이 시작하는 반지름
B_T = 5.5                                         # 구동 바퀴 판 두께(정지 바퀴보다 0.5 mm 앞까지)
ARM_Z0, ARM_Z1 = B_T, 12.5                        # 손잡이 팔: 정지 바퀴 앞면(5)보다 0.5 mm 앞
ARM_L = 22.0                                      # 손잡이 구멍은 축에서 22 mm(18 mm 이상)
ARM_HUB_R, ARM_W, PAD_R = 12.5, 11.0, 5.5
HOLE_FLOOR = 1.0                                  # 손잡이 구멍 바닥(막힌 쪽) 두께
ARM_ANG = 180.0                                   # 손잡이 팔은 손가락 반대쪽(구동 바퀴 몸 좌표)
H_Z0 = ARM_Z0 + HOLE_FLOOR                        # 손잡이 꼬치 뒤끝 6.5
HANDLE_LEN = 35
H_Z1 = H_Z0 + HANDLE_LEN                          # 41.5
RING_T = 2.0
GAP = 0.5
Z_RING_A = (HUB_A_Z1 + GAP, HUB_A_Z1 + GAP + RING_T)     # 8.5~10.5
Z_RING_B = (ARM_Z1 + GAP, ARM_Z1 + GAP + RING_T)         # 13~15
SK_BACK = 2.0
SKA_LEN, SKB_LEN = 20, 25
SKA_Z = (-K.BOARD_T - SK_BACK, SKA_LEN - K.BOARD_T - SK_BACK)    # (-8, 12)
SKB_Z = (-K.BOARD_T - SK_BACK, SKB_LEN - K.BOARD_T - SK_BACK)    # (-8, 17)
PLAY = (K.TURN_D - K.SKEWER_D) / 2

REL_LOCK = -100.0                                 # 그림에서 「잠긴」 자세(손가락이 정지 바퀴 반대쪽, 도)
REL_PUSH = -10.0                                  # 그림에서 「미는」 자세


# ═════════════════ 모양 ═════════════════
@lru_cache(None)
def outline_a():
    """정지 바퀴 바깥 윤곽: 뾰족한 삼각 톱니 28개(0번 톱니 끝이 +x). 끝·뿌리는 0.4 mm 로 둥글려 꺾이지 않게"""
    pts = []
    P = TAU / N_T
    for i in range(N_T):
        c = i * P
        pts.append((R_ROOT * math.cos(c - P / 2), R_ROOT * math.sin(c - P / 2)))
        pts.append((R_TIP * math.cos(c), R_TIP * math.sin(c)))
    g = Polygon(pts).buffer(0)
    g = g.buffer(-TIP_R, 16).buffer(TIP_R, 16)
    return g.buffer(TIP_R, 16).buffer(-TIP_R, 16).simplify(0.002)


def dimple_pts():
    """눈금 점 28개: 톱니 하나에 하나(톱니 끝 방향, 반지름 46.5)"""
    return [(DIM_R * math.cos(i * TAU / N_T), DIM_R * math.sin(i * TAU / N_T)) for i in range(N_T)]


def dimple_r(i):
    """0번 = 큰 점(출발), 7·14·21번 = 중간 점(4분의 1 바퀴마다), 나머지 = 작은 점"""
    return 2.2 if i == 0 else (1.6 if i % 7 == 0 else 1.0)


def dimples():
    return unary_union([Point(*p).buffer(dimple_r(i), 24) for i, p in enumerate(dimple_pts())])


def windows_a():
    return [Point(WIN_AT * math.cos((k + 0.5) * TAU / N_WIN), WIN_AT * math.sin((k + 0.5) * TAU / N_WIN)).buffer(WIN_R, 48) for k in range(N_WIN)]


@lru_cache(None)
def plan_a():
    """정지 바퀴 판(바깥 윤곽 − 창 − 도는 구멍)"""
    g = outline_a().difference(unary_union(windows_a())).difference(K.turn_hole())
    return g


def boss_a_plan():
    return Point(0, 0).buffer(HUB_A_R, 64).difference(K.turn_hole())


@lru_cache(None)
def outline_b():
    """구동 바퀴 판 바깥 윤곽: 반지름 8.5 의 둥근 판, 손가락(+x) 양옆 ±50° 는 도려 냄. 손가락 길이 FINGER_L, 너비 FINGER_W"""
    wc = math.radians(WC)
    x0 = math.sqrt(NOTCH_R ** 2 - (FINGER_W / 2) ** 2)
    pts = [(FINGER_L, -FINGER_W / 2), (FINGER_L, FINGER_W / 2), (x0, FINGER_W / 2), (RB * math.cos(wc), RB * math.sin(wc))]
    seg = 48
    for k in range(1, seg):
        a = wc + (TAU - 2 * wc) * k / seg
        pts.append((RB * math.cos(a), RB * math.sin(a)))
    pts += [(RB * math.cos(TAU - wc), RB * math.sin(TAU - wc)), (x0, -FINGER_W / 2)]
    return Polygon(pts).buffer(0)


def plan_b():
    return outline_b().difference(K.turn_hole())


def arm_hole_pt():
    a = math.radians(ARM_ANG)
    return (ARM_L * math.cos(a), ARM_L * math.sin(a))


def arm_outline():
    hx, hy = arm_hole_pt()
    g = unary_union([Point(0, 0).buffer(ARM_HUB_R, 64), LineString([(0, 0), (hx, hy)]).buffer(ARM_W / 2, 48), Point(hx, hy).buffer(PAD_R, 48)])
    return g


def arm_plan(hole=True):
    g = arm_outline().difference(K.turn_hole())
    return g.difference(K.fit_hole(*arm_hole_pt())) if hole else g


# ═════════════════ 입체 ═════════════════
def wheel_a_solid():
    """뽑는 자세: 뒷면(허브 반대쪽)이 바닥, 앞면에 눈금 점 28개(깊이 1.5), 가운데 앞에 받침"""
    m = K.prism(plan_a(), 0.0, A_T)
    m = m - K.prism(dimples(), A_T - DIM_D, A_T + 1.0)
    m = m + K.prism(boss_a_plan(), A_T - 0.01, HUB_A_Z1)
    return m


def driver_b_solid():
    """조립 자세(z 는 뒤판 앞면에서 앞으로): 판 0~5.5, 팔 5.5~12.5(손잡이 구멍은 6.5 부터 12.5 까지 열림)"""
    m = K.prism(plan_b(), 0.0, ARM_Z0 + 0.01)
    m = m + K.prism(arm_plan(False), ARM_Z0, H_Z0)
    m = m + K.prism(arm_plan(True), H_Z0 - 0.01, ARM_Z1)
    return m


def driver_b_print():
    """뽑는 자세: 팔 앞면(손잡이 구멍이 열린 쪽)이 바닥, 판이 위로 — 판이 팔 허브 위에 완전히 얹혀 받침이 필요 없어요"""
    return driver_b_solid().rotate((180.0, 0.0, 0.0)).translate((0.0, 0.0, ARM_Z1))


def wheel_a_at(a, shift=(0.0, 0.0)):
    return wheel_a_solid().rotate((0.0, 0.0, -a)).translate((PA[0] + shift[0], PA[1] + shift[1], 0.0))


def driver_b_at(rel):
    return driver_b_solid().rotate((0.0, 0.0, DIR + 180.0 + rel)).translate((PB[0], PB[1], 0.0))


def sk_solid(x, y, z0, z1):
    return K.prism(Point(x, y).buffer(K.SKEWER_D / 2, 32), z0, z1)


def ring_solid(x, y, z0, t=RING_T):
    return K.prism(Point(x, y).buffer(K.RING_OD / 2, 48).difference(Point(x, y).buffer(K.RING_D / 2, 48)), z0, z0 + t)


def handle_pt(rel):
    a = math.radians(DIR + 180.0 + rel + ARM_ANG)
    return (PB[0] + ARM_L * math.cos(a), PB[1] + ARM_L * math.sin(a))


def handle_solid(rel):
    return sk_solid(*handle_pt(rel), H_Z0, H_Z1)


# ═════════════════ 움직임(실제 모양을 굴려 알아냄) ═════════════════
# 정지 바퀴 중심을 원점에 두고, 정지 바퀴가 시계 방향으로 a 도 돌았을 때 모양과 구동 바퀴(rel 도, 반시계 +)를 겹쳐 본다.
# rel = 0 은 손가락이 정지 바퀴 중심을 향할 때. 정지 바퀴는 오직 손가락(또는 둥근 가장자리)에 밀려서만 시계 방향으로 간다.
def _a_poly(a):
    return affinity.rotate(outline_a(), -a, origin=(0, 0))


def _b_poly(rel, sh=(0.0, 0.0)):
    g = affinity.rotate(outline_b(), DIR + 180.0 + rel, origin=(0, 0))
    return affinity.translate(g, BC[0] + sh[0], BC[1] + sh[1])


def _free(a, bg):
    return _a_poly(a).intersection(bg).area < 1e-3


def _push(a, bg, sg=1, st=0.05, lim=14.0):
    """정지 바퀴를 sg 방향(+ = 시계)으로 겹침이 없는 가장 가까운 자리까지 민다. 못 풀면 None"""
    if _free(a, bg):
        return a
    x = a
    while abs(x - a) < lim:
        x += sg * st
        if _free(x, bg):
            lo, hi = x - sg * st, x
            for _ in range(22):
                m = (lo + hi) / 2
                if _free(m, bg):
                    hi = m
                else:
                    lo = m
            return hi
    return None


def _run(a, sh=(0.0, 0.0), drel=1.0, sg=1, rec=None):
    """구동 바퀴를 한 바퀴(sg = 1 앞으로: −180 → 180, −1 거꾸로: 180 → −180) 돌리며 정지 바퀴를 밀어 간 끝 각. 겹침을 못 풀면 None"""
    n = int(round(360.0 / drel))
    for k in range(n + 1):
        rel = (-180.0 + k * drel) if sg > 0 else (180.0 - k * drel)
        na = _push(a, _b_poly(rel, sh), sg)
        if na is None:
            return None
        a = na
        if rec is not None:
            rec.append((rel, a))
    return a


@lru_cache(None)
def motion():
    """꾸준한 상태(세 번째 바퀴)의 (rel, a) 표(1° 간격, a 는 정지 바퀴가 시계 방향으로 돈 각)"""
    a = 5.0
    for _ in range(2):
        a = _run(a)
    rec = []
    _run(a, rec=rec)
    return rec


def a_of(rel):
    """구동 바퀴가 rel(−180 ~ 180)일 때 정지 바퀴의 각(그 바퀴 안에서, 시계 방향 +) — 표를 1° 간격으로 이어 읽음"""
    tab = motion()
    i = min(max(int(math.floor(rel + 180.0)), 0), len(tab) - 2)
    f = min(max(rel - tab[i][0], 0.0), 1.0)
    return tab[i][1] + (tab[i + 1][1] - tab[i][1]) * f


def a_rest():
    return motion()[0][1]


def _window(a, bg):
    """정지 바퀴가 이 자리 둘레로 닿기 전에 시계·반시계로 더 돌 수 있는 각(도)(lo, hi)"""
    out = []
    for sg in (-1, 1):
        x = a
        while abs(x - a) < 14.0 and _free(x + sg * 0.05, bg):
            x += sg * 0.05
        lo, hi = x, x + sg * 0.05
        for _ in range(18):
            m = (lo + hi) / 2
            if _free(m, bg):
                lo = m
            else:
                hi = m
        out.append(lo - a)
    return out[0], out[1]


@lru_cache(None)
def play_table():
    """쉬는 구간(손가락이 정지 바퀴에서 멀 때)에서 정지 바퀴가 놀 수 있는 각: (rel, 반시계쪽, 시계쪽)"""
    tab = dict((round(r), a) for r, a in motion())
    out = []
    for rel in list(range(-180, -59, 10)) + list(range(60, 181, 10)):
        a = tab[rel]
        lo, hi = _window(a, _b_poly(rel))
        out.append((rel, lo, hi))
    return out


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="069-wheel-stop.stl", label=f"정지 바퀴(톱니 {N_T}개 + 눈금 점)", count=1, make=wheel_a_solid,
         pose="뒷면(받침이 없는 쪽)을 바닥에 놓고 납작하게 뽑아요. 서포트는 필요 없어요"),
    dict(file="069-wheel-driver.stl", label="한 톱니 구동 바퀴 + 손잡이 팔(한 몸)", count=1, make=driver_b_print,
         pose="손잡이 구멍이 열린 팔 앞면을 바닥에 대고 엎어서, 둥근 판이 위로 오게 뽑아요. 서포트는 필요 없어요"),
]
SKEWERS = [
    dict(len=SKA_LEN, count=1, use="정지 바퀴 축(바퀴가 이 둘레를 돌아요, 뒤로 2 mm, 앞에 얇은 고리)", at=[HOLE_A]),
    dict(len=SKB_LEN, count=1, use="구동 바퀴 축(뒤로 2 mm, 앞에 얇은 고리)", at=[HOLE_B]),
    dict(len=HANDLE_LEN, count=1, use="손잡이(구동 바퀴 팔 끝 구멍에 끝까지 꽂아요)", at=[]),
]
RINGS = {2: 2, 4: 0}
BUY = []

_FACTS = {}


def facts():
    """글에 넣을 숫자(움직임을 굴려 알아낸 값)"""
    if not _FACTS:
        tab = motion()
        pl = play_table()
        _FACTS.update(adv=tab[-1][1] - tab[0][1], play_lo=min(-p[1] for p in pl), play_hi=max(p[2] for p in pl),
                      play_sum=[p[2] - p[1] for p in pl])
    return _FACTS


def _ft():
    f = facts()
    return f["adv"], min(f["play_sum"]), max(f["play_sum"])


# ═════════════════ 안내 글 ═════════════════
GUIDE = dict(
    principle=f"작은 구동 바퀴에는 손가락처럼 튀어나온 톱니가 딱 하나 있어요. 구동 바퀴를 한 바퀴 돌리면 손가락이 큰 정지 바퀴의 톱니 하나를 밀어서, "
              f"정지 바퀴가 톱니 한 칸({STEP:.1f}°)만큼만 돌아요. 손가락이 지나가고 나면 구동 바퀴의 둥근 가장자리가 두 톱니 사이에 끼어서 정지 바퀴를 붙잡아 줘요. "
              f"그래서 정지 바퀴는 한 칸씩 돌고 나머지 시간에는 멈춰 있어요. 정지 바퀴는 톱니가 {N_T}개라서 구동 바퀴를 {N_T}바퀴 돌려야 정지 바퀴가 한 바퀴 돌아요. "
              "(말 풀이: 구동 바퀴 = 손으로 돌려 주는 바퀴, 정지 바퀴 = 쉬었다가 한 칸씩 가는 바퀴, 눈금 점 = 정지 바퀴 앞면에 파 놓은 작은 점, "
              "허브 = 바퀴 가운데의 굵은 부분, 외팔 = 뒤판 밖으로 나온 꼬치의 길이.)",
    steps=[
        f"꼬치를 {SKA_LEN} mm 1개, {SKB_LEN} mm 1개, {HANDLE_LEN} mm 1개로 잘라요. 자른 끝은 사포로 다듬어요.",
        f"뒤판 뒤에서 {HOLE_A} 구멍에 {SKA_LEN} mm 꼬치를, {HOLE_B} 구멍에 {SKB_LEN} mm 꼬치를 꼭 끼워요. 꼬치 뒤끝은 뒤판 뒷면에서 2 mm 나와요.",
        f"정지 바퀴(톱니 {N_T}개)를 {HOLE_A} 꼬치에 끼워요. 가운데 굵은 부분이 앞으로 오게 하고 뒤판에 닿을 때까지 밀어요. 손으로 돌려 보면 가볍게 돌아요.",
        f"얇은 고리 1개를 {HOLE_A} 꼬치에 밀어 넣어요. 바퀴와 0.5 mm 쯤 띄워요.",
        f"구동 바퀴(팔이 달린 것)를 {HOLE_B} 꼬치에 끼워요. 둥근 가장자리가 정지 바퀴의 두 톱니 사이에 들어가게 하고, 손가락은 정지 바퀴 중심 쪽을 향하지 않고 비켜 있게 해요(그림의 「잠김」 모습처럼). 팔은 정지 바퀴 앞을 지나가요.",
        f"얇은 고리 1개를 {HOLE_B} 꼬치에 밀어 넣어요. 구동 바퀴가 빠지지 않아요.",
        f"{HANDLE_LEN} mm 꼬치를 팔 끝 구멍에 앞에서 끝까지 꽂아 손잡이로 써요.",
        f"손잡이를 반시계 방향으로 천천히 돌려요. 구동 바퀴가 한 바퀴 돌 때마다 정지 바퀴가 톱니 하나만큼 시계 방향으로 가요. 정지 바퀴 앞면의 눈금 점이 하나 지나가면 구동 바퀴를 한 바퀴 돌린 거예요. 큰 점이 처음 자리로 돌아오면 {N_T}바퀴예요. 처음 한 바퀴는 정지 바퀴가 한 칸보다 적게 갈 수 있어요. 처음 놓은 자리가 조금 뒤쪽이면 손가락이 그 모자란 만큼만 밀고 지나가기 때문이에요. 둘째 바퀴부터는 꼭 한 칸씩 가요.",
    ],
    ask=[f"구동 바퀴를 {N_T}바퀴 돌리면 정지 바퀴는 몇 바퀴 돌까요? 구동 바퀴가 쉬는 동안 정지 바퀴를 손가락으로 살짝 돌려 보면 어떻게 되나요? 왜 그럴까요?",
         "구동 바퀴의 둥근 가장자리를 깎아 없애 버리면 정지 바퀴는 어떻게 움직일까요? 손가락을 하나 더 달면 한 바퀴에 정지 바퀴가 몇 칸 갈까요?"],
    simplify=[
        f"모델은 정지 바퀴 축이 가로 {MODEL_A[0]:.1f} mm·높이 {MODEL_A[1]:.1f} mm, 구동 바퀴 축이 가로 {MODEL_B[0]:.1f} mm·높이 {MODEL_B[1]:.1f} mm 이고 두 축 사이가 {MODEL_DIST:g} mm 예요. 구멍 격자에 맞추려고 두 축을 {HOLE_A} 와 {HOLE_B} 로 옮겼어요. "
        f"정지 바퀴 축은 {math.hypot(PA[0] - MODEL_A[0], PA[1] - MODEL_A[1]):.1f} mm, 구동 바퀴 축은 {math.hypot(PB[0] - MODEL_B[0], PB[1] - MODEL_B[1]):.1f} mm 옮겼고, "
        f"두 축 사이는 {DIST:.2f} mm({MODEL_DIST:g} mm 와 거의 같아요), 구동 바퀴가 정지 바퀴의 위쪽 {DIR:.1f}° 쪽에 있어요(모델은 {MODEL_DIR}°).",
        f"손가락 길이를 모델의 {MODEL_FINGER:g} mm 에서 {FINGER_L:g} mm 로, 너비를 2 mm 에서 {FINGER_W:g} mm 로 조금 키웠어요. 모델 치수 그대로는 정지 바퀴가 쉬는 자리에 따라 "
        f"손가락이 톱니를 못 밀고 지나가는 때가 있어서, 실제 모양을 굴려 보며 골랐어요(너무 길면 톱니를 둘 밀어요). 축 사이가 0.5 mm 달라져도 한 바퀴에 톱니 하나만 밀어요. 톱니 수 28 과 바퀴 크기는 그대로예요.",
        "이끝과 이뿌리를 0.4 mm 로 둥글렸어요(출력하면 어차피 둥글어져요). 정지 바퀴 속은 모델처럼 둥근 창 6개로 비웠어요.",
        "모델에 없는 것을 더했어요: 구동 바퀴를 손으로 돌릴 손잡이 팔(구동 바퀴 앞에 한 몸)과 손잡이 꼬치, 정지 바퀴 앞면의 눈금 점 28개(톱니 하나에 점 하나, 큰 점은 출발 자리). 모델의 전시대·화살표·이름표는 없어요.",
        f"정지 바퀴는 쉬는 동안에도 아주 조금 헐거워서 손으로 살짝 돌릴 수 있어요(둥근 가장자리가 톱니 사이에 끼는 폭이 정해져 있어서 모델도 같아요). 헐거운 각은 약 {_ft()[1]:.1f}~{_ft()[2]:.1f}° 예요. "
        "그래도 손가락이 지나가면 같은 자리로 가요. 모델 치수 그대로 재어 봐도 헐거운 각이 같은 값이라, 모델이 원래 그래요.",
        "모델은 바퀴가 축에 끼어 같이 돌아요. 여기서는 꼬치가 뒤판에 꼭 끼어 멈춰 있고 바퀴가 그 둘레를 돌아요(바퀴 구멍은 꼬치보다 한쪽 0.2 mm 헐거워요).",
    ],
    note="정지 바퀴는 뒷면을 바닥에 놓고 납작하게, 구동 바퀴는 팔 앞면(손잡이 구멍이 열린 쪽)을 바닥에 대고 엎어서, 둥근 판이 위로 오게 뽑아요. 서포트 없이 뽑혀요. "
         "톱니와 손가락이 가늘어서 채움 20% 이상, 벽 3겹 이상을 권해요. 손가락 옆면과 톱니 옆면을 사포로 살짝 문질러 매끈하게 하면 더 잘 밀려요. "
         "정지 바퀴 뒷면과 뒤판이 닿는 면에 초를 문지르면 더 잘 돌아요.",
)


# ═════════════════ 그림 ═════════════════
def _a2d(a, hole=True):
    g = affinity.rotate(plan_a() if hole else outline_a(), -a, origin=(0, 0))
    return affinity.translate(g, *PA)


def _boss2d(a=0.0):
    return affinity.translate(boss_a_plan(), *PA)


def _dim2d(a):
    return affinity.translate(affinity.rotate(dimples(), -a, origin=(0, 0)), *PA)


def _b2d(rel):
    return affinity.translate(affinity.rotate(plan_b(), DIR + 180.0 + rel, origin=(0, 0)), *PB)


def _arm2d(rel):
    return affinity.translate(affinity.rotate(arm_plan(True), DIR + 180.0 + rel, origin=(0, 0)), *PB)


def _hd2d(rel):
    return Point(*handle_pt(rel)).buffer(K.SKEWER_D / 2 + 0.4, 32)


def _ring2d(p):
    return Point(*p).buffer(K.RING_OD / 2 - 0.2, 48)


def _scene(f, rel, title, sub):
    a = a_of(rel)
    f.board(cols=("B", "Q"), rows=(1, 14))
    f.printed(_a2d(a), 0.92)
    f.path(_dim2d(a), "#ffffff", "#c2410c", 0.7, 0.95)
    f.printed(_b2d(rel), 0.95)
    f.printed(_arm2d(rel), 0.5, "hp2", 1.0)
    f.path(_hd2d(rel), "#c8a165", "#6b4f2a", 1.0)
    f.path(_ring2d(PA), "#ffffff", "#0f766e", 1.0, 0.95)
    f.path(_ring2d(PB), "#ffffff", "#0f766e", 1.0, 0.95)
    f.skewer_end(*PA, HOLE_A, dy=-13.0)
    f.skewer_end(*PB, HOLE_B, dy=-14.0)
    f.arc_arrow(PB[0], PB[1], ARM_HUB_R + 6, 10, 80)
    f.arc_arrow(PA[0], PA[1], R_TIP + 5, 105, 70)
    X, _ = f.xy(0, 0)
    f.text(X, 96, title, "t", px=True)
    f.text(X, 112, sub, "s", px=True)


def _side(f, ox, oy, sc, which):
    """옆모습(가로 = 앞으로 z, 세로 = 위로): 축 자리를 지나는 자름면"""
    f.at(ox, oy, sc)
    f.path(box(-K.BOARD_T, -22, 0, 30), "#e8d3b0", "#9a7b4f", 1.2)
    if which == "a":
        f.printed(box(0, -22, A_T, 30), 0.5)
        f.printed(box(A_T, -HUB_A_R, HUB_A_Z1, HUB_A_R), 0.95)
        f.printed(box(Z_RING_A[0], -K.RING_OD / 2, Z_RING_A[1], K.RING_OD / 2), 1.0, sw=0.9)
        sz = SKA_Z
    else:
        f.printed(box(0, -RB, B_T, RB), 0.95)
        f.printed(box(ARM_Z0, -ARM_HUB_R, ARM_Z1, ARM_HUB_R), 0.6, "hp2", 1.0)
        f.printed(box(ARM_Z0, ARM_L - PAD_R, ARM_Z1, ARM_L + PAD_R), 0.9, "hp2", 1.0)
        f.path(box(H_Z0, ARM_L - K.SKEWER_D / 2, H_Z1, ARM_L + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
        f.printed(box(Z_RING_B[0], -K.RING_OD / 2, Z_RING_B[1], K.RING_OD / 2), 1.0, sw=0.9)
        sz = SKB_Z
    f.path(box(sz[0], -K.SKEWER_D / 2, sz[1], K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    return sz


def _graph(f, x0, y0, w, h):
    """한 바퀴 동안 정지 바퀴가 간 각(도)"""
    tab = motion()
    base = tab[0][1]
    f.raw(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="#f8fafc" stroke="#cbd5e1"/>')
    for v in (0.0, STEP / 2, STEP):
        yy = y0 + h - h * v / STEP
        f.raw(f'<line x1="{x0}" y1="{yy:.1f}" x2="{x0 + w}" y2="{yy:.1f}" stroke="#e2e8f0" stroke-width="1"/>')
        f.text(x0 - 6, yy + 4, f"{v:.1f}°", "s", "end", px=True)
    for d in range(-180, 181, 60):
        xx = x0 + w * (d + 180) / 360.0
        f.text(xx, y0 + h + 16, f"{d}°", "s", px=True)
    pts = " ".join(f"{x0 + w * (r + 180) / 360.0:.1f},{y0 + h - h * (a - base) / STEP:.1f}" for r, a in tab)
    f.raw(f'<polyline points="{pts}" fill="none" stroke="#c2410c" stroke-width="2.4"/>')


def _zoom(f, k, px, py, pw, ph, s, rel, title):
    """손가락과 톱니가 만나는 곳을 크게 본 칸"""
    a = a_of(rel)
    cx = PB[0] - 13.0 * math.cos(math.radians(DIR))
    cy = PB[1] - 13.0 * math.sin(math.radians(DIR))
    f.raw(f'<clipPath id="zm{k}"><rect x="{px}" y="{py}" width="{pw}" height="{ph}"/></clipPath><g clip-path="url(#zm{k})">')
    f.raw(f'<rect x="{px}" y="{py}" width="{pw}" height="{ph}" fill="#e8d3b0"/>')
    f.at(px + pw / 2 - s * cx, py + ph / 2 + s * cy, s)
    f.printed(_a2d(a), 0.92)
    f.printed(_b2d(rel), 0.95)
    f.printed(_arm2d(rel), 0.35, "hp2", 1.0)
    f.path(_ring2d(PB), "#ffffff", "#0f766e", 1.0, 0.9)
    f.raw('</g>')
    f.raw(f'<rect x="{px}" y="{py}" width="{pw}" height="{ph}" fill="none" stroke="#9a7b4f" stroke-width="1.2"/>')
    f.text(px + pw / 2, py + ph + 18, title, "s", px=True)


def draw_assembly():
    f = K.Fig(1020, 1700)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습(구멍판)", "h", "start", px=True)
    f.text(20, 50, "주황 빗금 = 출력 바퀴(손잡이 팔은 반투명), 흰 고리 = 얇은 고리, 갈색 원 = 꼬치 끝, 빨간 화살표 = 도는 방향, 파란 글자 = 꽂는 구멍 이름.", "s", "start", px=True)
    f.text(20, 68, f"정지 바퀴 앞면의 흰 점 {N_T}개 = 눈금 점(톱니 하나에 점 하나, 큰 점 = 출발 자리). 구동 바퀴가 한 바퀴 돌면 점이 하나 지나가요.", "s", "start", px=True)
    sc = 2.55
    oy = 150 + sc * 150
    f.at(30 + sc * 95, oy, sc)
    _scene(f, REL_LOCK, "잠긴 때: 구동 바퀴의 둥근 가장자리가 두 톱니 사이에 끼어요", "정지 바퀴는 꼼짝 못 해요(손가락은 멀리 있어요)")
    f.at(528 + sc * 95, oy, sc)
    _scene(f, REL_PUSH, "미는 때: 손가락이 톱니 하나를 밀어요", "정지 바퀴가 시계 방향으로 한 칸 가요")
    zy = oy + 40
    f.text(20, zy, "손가락과 톱니가 만나는 곳을 크게 본 모습(구동 바퀴의 각은 손가락이 정지 바퀴 중심을 향할 때가 0도)", "h", "start", px=True)
    zs, zw, zh = 3.4, 240, 235
    for k, (rl, tt) in enumerate([(-100.0, "잠김: 가장자리가 톱니 사이에 끼어요"), (-52.0, "손가락이 톱니에 막 닿아요"),
                                  (-5.0, "손가락이 톱니를 밀어요"), (48.0, "다 밀고 가장자리가 다시 끼어요")]):
        _zoom(f, k, 14 + k * (zw + 12), zy + 14, zw, zh, zs, rl, f"{tt}({rl:.0f}도)")
    gy0 = zy + zh + 70
    f.text(20, gy0, "구동 바퀴가 한 바퀴 돌 때 정지 바퀴가 돈 각(손가락이 정지 바퀴를 향할 때가 0도)", "h", "start", px=True)
    gx, gw, gh = 90, 880, 150
    gtop = gy0 + 24
    _graph(f, gx, gtop, gw, gh)
    f.text(gx + gw / 2, gtop + gh + 38, f"왼쪽·오른쪽 끝은 쉬는 구간(둥근 가장자리가 잡고 있어요), 가운데에서만 {STEP:.2f}° 가요. 이 한 칸이 톱니 하나의 각 360 나누기 {N_T} 와 같아요.", "s", px=True)
    top = gtop + gh + 80
    f.text(20, top, "옆모습: 축 자리를 지나는 자름면 (왼쪽 = 뒤판, 오른쪽 = 앞, 숫자는 두께 mm)", "h", "start", px=True)
    sv = 6.0
    oy2 = top + 36 + sv * 30
    ox = 40 + sv * K.BOARD_T
    _side(f, ox, oy2, sv, "a")
    f.text(40, oy2 + sv * 22 + 22, f"정지 바퀴 축 {HOLE_A}: 바퀴 {A_T:g}, 받침 {HUB_A_Z1 - A_T:g}, 고리 {RING_T:g}", "t", "start", px=True)
    f.text(40, oy2 + sv * 22 + 40, f"꼬치 {SKA_LEN} mm(뒤로 2, 앞으로 {SKA_Z[1]:g})", "s", "start", px=True)
    ox2 = 440 + sv * K.BOARD_T
    _side(f, ox2, oy2, sv, "b")
    f.text(440, oy2 + sv * 22 + 22, f"구동 바퀴 축 {HOLE_B}: 판 {B_T:g}, 팔 {ARM_Z1 - ARM_Z0:g}, 고리 {RING_T:g}", "t", "start", px=True)
    f.text(440, oy2 + sv * 22 + 40, f"꼬치 {SKB_LEN} mm(앞으로 {SKB_Z[1]:g}). 위쪽 긴 꼬치 = 손잡이 꼬치 {HANDLE_LEN} mm(앞으로 {H_Z1:g})", "s", "start", px=True)
    f.h = oy2 + sv * 22 + 70
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1020, 1100)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 2개와 꼬치 자르기 표", "h", "start", px=True)
    s1 = 3.3
    f.at(335, 290, s1)
    f.text(335, 62, f"① 정지 바퀴 1개(톱니 {N_T}개)", "t", px=True)
    f.printed(plan_a(), 0.95)
    f.path(dimples(), "#ffffff", "#c2410c", 0.8, 0.95)
    f.dimension(-R_TIP, -R_TIP - 6, R_TIP, -R_TIP - 6, f"이끝 지름 {2 * R_TIP:g}", (0, 16))
    f.label(WIN_AT * math.cos(math.radians(30)), WIN_AT * math.sin(math.radians(30)), 40, 68, f"창 6개(지름 {2 * WIN_R:.1f})", "start")
    f.label(dimple_pts()[0][0], 0, R_TIP + 6, 8, "큰 점 = 출발 자리", "start")
    f.label(-HUB_A_R * 0.5, 0, -R_TIP - 6, 18, f"꼬치 구멍 Ø{K.TURN_D:g}", "end")
    f.text(335, 290 + s1 * R_TIP + 48, f"두께 {A_T:g}(눈금 점은 앞면에 깊이 {DIM_D:g}), 앞에 받침(지름 {2 * HUB_A_R:g}, 높이 {HUB_A_Z1 - A_T:g}). 이뿌리 지름 {2 * R_ROOT:g}", "s", px=True)
    # 구동 바퀴: 팔 달린 모습
    s2 = 6.2
    f.at(740, 200, s2)
    f.text(790, 62, "② 구동 바퀴 + 손잡이 팔 1개(한 몸)", "t", px=True)
    f.printed(arm_plan(True), 0.55, "hp2", 1.0)
    f.printed(plan_b(), 0.95)
    f.label(FINGER_L, 0, 12, -14, f"손가락 길이 {FINGER_L:g}, 너비 {FINGER_W:g}", "start")
    f.label(arm_hole_pt()[0], arm_hole_pt()[1], -30, -20, f"손잡이 구멍 Ø{K.FIT_D:g}(축에서 {ARM_L:g})", "start")
    f.dimension(-RB, ARM_HUB_R + 3, RB, ARM_HUB_R + 3, f"판 지름 {2 * RB:g}", (0, -6))
    f.text(790, 200 + s2 * ARM_HUB_R + 70, f"판 두께 {B_T:g}, 팔 두께 {ARM_Z1 - ARM_Z0:g}(손잡이 구멍 바닥 {HOLE_FLOOR:g}), 팔 허브 지름 {2 * ARM_HUB_R:g}", "s", px=True)
    # 판만(손가락 모습)
    s3 = 14.0
    f.at(790, 600, s3)
    f.text(790, 450, "판의 모습(팔을 빼고)", "t", px=True)
    f.printed(plan_b(), 0.95)
    f.label(-RB * math.cos(math.radians(40)), RB * math.sin(math.radians(40)), -RB - 3, RB + 3, f"둥근 가장자리 반지름 {RB:g}", "end")
    f.label(0, -RB, -4, -RB - 5, f"꼬치 구멍 Ø{K.TURN_D:g}", "end")
    f.text(790, 600 + s3 * RB + 40, f"손가락 양옆 ±{WC:g}° 는 도려 냈어요(톱니 끝이 지나가요)", "s", px=True)
    # 표
    x0, y0 = 40, 820
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 28 + 36 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm 짜리 {sk['count']}개" + (f"  구멍 {', '.join(sk['at'])}" if sk["at"] else "  (팔 끝 구멍)"), "t", "start", px=True)
        f.text(x0 + 8, yy + 17, sk["use"], "s", "start", px=True)
    yy = y0 + 28 + 36 * len(SKEWERS) + 8
    f.text(x0, yy, f"멈춤 고리(공용) 얇은 것 2 mm: {RINGS[2]}개(꼬치마다 1개, 손잡이 꼬치는 없음). 두꺼운 것(4 mm) {RINGS[4]}개. 더 살 것: 없음.", "t", "start", px=True)
    f.text(x0, yy + 24, f"모두 256 mm 출력판 안에 들어가요(정지 바퀴 지름 {2 * R_TIP:g} mm). 구동 바퀴는 팔 앞면이 바닥이 되게 뒤집어 뽑아요.", "s", "start", px=True)
    f.h = yy + 50
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    a = a_of(REL_LOCK)
    wa, dm = _a2d(a), _dim2d(a)
    bb, arm = _b2d(REL_LOCK), _arm2d(REL_LOCK)
    hd = _hd2d(REL_LOCK)
    ra, rb = _ring2d(PA), _ring2d(PB)
    sk = [HOLE_A, HOLE_B]
    ax = [("뒤판", K.BOARD_T, "board")]
    steps = [
        dict(cap=f"{HOLE_A} 구멍에 꼬치 {SKA_LEN} mm, {HOLE_B} 구멍에 꼬치 {SKB_LEN} mm 를 뒤에서 꽂아요. 뒤끝은 뒤판 뒷면에서 2 mm 나와요.",
             sk=sk, stack=ax + [("앞으로 12 / 17", 17, "gap")], stack_title="꼬치 옆모습"),
        dict(cap=f"정지 바퀴를 가운데 굵은 부분이 앞으로 오게 {HOLE_A} 꼬치에 끼워 뒤판에 닿게 밀어요.",
             new=[wa, _boss2d()], sk_old=sk,
             stack=ax + [(f"바퀴 {A_T:g}", A_T, "new"), (f"받침 {HUB_A_Z1 - A_T:g}", HUB_A_Z1 - A_T, "new")], stack_title="정지 바퀴 옆모습"),
        dict(cap=f"얇은 고리를 {HOLE_A} 꼬치에 끼워요. 받침과 0.5 mm 띄워요.",
             new=[ra], old=[wa], sk_old=sk,
             stack=ax + [("바퀴+받침", HUB_A_Z1, "old"), ("", GAP, "gap"), ("고리 2", RING_T, "new")], stack_title="정지 바퀴 쪽 옆모습"),
        dict(cap=f"구동 바퀴를 {HOLE_B} 꼬치에 끼워요. 둥근 가장자리가 정지 바퀴의 두 톱니 사이에 들어가게 해요.",
             new=[bb, arm], old=[wa, ra], sk_old=sk,
             stack=ax + [(f"판 {B_T:g}", B_T, "new"), (f"팔 {ARM_Z1 - ARM_Z0:g}", ARM_Z1 - ARM_Z0, "new")], stack_title="구동 바퀴 쪽 옆모습"),
        dict(cap=f"얇은 고리를 {HOLE_B} 꼬치에 끼워요. 구동 바퀴가 빠지지 않아요.",
             new=[rb], old=[wa, ra, bb, arm], sk_old=sk,
             stack=ax + [("판+팔", ARM_Z1, "old"), ("", GAP, "gap"), ("고리 2", RING_T, "new")], stack_title="구동 바퀴 쪽 옆모습"),
        dict(cap=f"꼬치 {HANDLE_LEN} mm 를 팔 끝 구멍에 앞에서 끝까지 꽂아 손잡이로 써요.",
             new=[hd], old=[wa, ra, bb, arm, rb], sk_old=sk,
             stack=[("팔", ARM_Z1 - H_Z0 + HOLE_FLOOR, "old"), (f"손잡이 꼬치 앞으로 {H_Z1 - ARM_Z1:g}", H_Z1 - ARM_Z1, "new")], stack_title="손잡이 꼬치 옆모습", rod=False),
        dict(cap="손잡이를 반시계로 돌려요. 한 바퀴에 정지 바퀴가 톱니 하나만큼 가요.",
             old=[wa, dm, bb, arm, hd, ra, rb], sk_old=sk,
             spin=[(PB[0], PB[1], ARM_HUB_R + 6, 10, 80), (PA[0], PA[1], R_TIP + 5, 105, 70)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("B", "Q"), rows=(1, 14), turn=0, per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def _watertight(m):
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


def _bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def _tooth_width(depth):
    """톱니 끝에서 depth mm 안쪽의 톱니 너비(가장 가는 톱니)"""
    r = R_TIP - depth
    ring = affinity.rotate(Point(0, 0).buffer(r, 512).exterior, 360.0 / N_T / 2, origin=(0, 0))      # 시작점이 톱니 사이에 오게
    arcs = ring.intersection(outline_a())
    segs = [arcs] if arcs.geom_type == "LineString" else list(arcs.geoms)
    return min(s.length for s in segs)


def check():
    rows = []
    f = facts()
    # ── 자리 ──
    na, nb = K.name_of(*PA), K.name_of(*PB)
    rows.append(K.row("두 축이 뒤판 구멍 위, 축 사이가 모델(67 mm)과 거의 같음", na == HOLE_A and nb == HOLE_B and abs(DIST - MODEL_DIST) < 0.2,
                      f"정지 바퀴 축 {na}, 구동 바퀴 축 {nb}. 축 사이 {DIST:.2f} mm(모델 {MODEL_DIST:g} mm), 방향 {DIR:.1f}°(모델 {MODEL_DIR}°). "
                      f"모델 자리에서 {math.hypot(PA[0] - MODEL_A[0], PA[1] - MODEL_A[1]):.1f} mm·{math.hypot(PB[0] - MODEL_B[0], PB[1] - MODEL_B[1]):.1f} mm 옮겼어요"))
    # ── 한 바퀴에 정지 바퀴가 도는 각 ──
    tab = motion()
    adv = tab[-1][1] - tab[0][1]
    rows.append(K.row("구동 한 바퀴에 정지 바퀴가 톱니 하나만큼(360 나누기 28)만 돎, 속도 비 28 대 1",
                      abs(adv - STEP) < 0.1 and abs(360.0 / adv - N_T) < 0.2,
                      f"실제 모양을 1° 씩 굴려 쟀더니 구동 바퀴 한 바퀴에 정지 바퀴가 {adv:.3f}°(톱니 한 칸 {STEP:.3f}°) 돌아요. 구동 바퀴 28바퀴면 {adv * 28:.1f}° 로 정지 바퀴 한 바퀴예요"))
    seg = [r for (r, a), (r2, a2) in zip(tab, tab[1:]) if a2 - a > 1e-6]
    rest_lo, rest_hi = min(seg), max(seg)
    rows.append(K.row("미는 구간(구동 바퀴 각)과 쉬는 구간: 정지 바퀴가 가는 때와 서 있는 때가 나뉨",
                      rest_hi - rest_lo < 200 and (180 - rest_hi) + (rest_lo + 180) > 100,
                      f"정지 바퀴는 구동 바퀴 각 {rest_lo:.0f}° ~ {rest_hi:.0f}°({rest_hi - rest_lo:.0f}°, 한 바퀴의 {100 * (rest_hi - rest_lo) / 360:.0f}%)에서만 가고, "
                      f"나머지 {360 - (rest_hi - rest_lo):.0f}° 동안은 둥근 가장자리가 잡고 서 있어요(모델은 84° 에서 밀어요)"))
    # ── 쉬는 동안 노는 각 ──
    pt = play_table()
    ws = [hi - lo for _, lo, hi in pt]
    rows.append(K.row("쉬는 동안 정지 바퀴가 놀 수 있는 각이 톱니 한 칸의 3분의 2 보다 작음(톱니를 건너뛸 수 없고, 둥근 가장자리가 잡고 있음)",
                      0.3 < min(ws) and max(ws) < STEP * 2 / 3,
                      f"구동 바퀴가 쉬는 자리 {len(pt)}곳에서 쟀더니 정지 바퀴가 손가락 없이 움직일 수 있는 각은 {min(ws):.2f}° ~ {max(ws):.2f}°(톱니 끝에서 {math.radians(min(ws)) * R_TIP:.1f} ~ {math.radians(max(ws)) * R_TIP:.1f} mm). "
                      f"톱니 한 칸 {STEP:.2f}° 의 3분의 2 는 {STEP * 2 / 3:.2f}°. 놀 수 있는 각이 넓은 곳은 손가락이 막 떠나거나 막 닿으려는 자리예요"))
    # ── 처음 자리가 어디든 꾸준히 한 칸씩 ──
    lo0, hi0 = _window(a_rest(), _b_poly(-150.0))
    starts = [a_rest() + lo0 + 0.15, a_rest() + 0.5 * (lo0 + hi0), a_rest() + hi0 - 0.15]
    seqs = []
    for a0 in starts:
        a, ads = a0, []
        for _ in range(3):
            s = a
            a = _run(a, drel=2.0)
            ads.append(None if a is None else a - s)
        seqs.append(ads)
    ok_s = all(all(v is not None for v in ads) and all(abs(v - STEP) < 0.2 for v in ads[1:]) for ads in seqs)
    rows.append(K.row("쉬는 자리의 아래·가운데·위 끝에서 시작해도 둘째 바퀴부터 한 바퀴에 꼭 톱니 한 칸",
                      ok_s, "정지 바퀴가 쉬는 창의 세 곳(" + ", ".join(f"{s:.1f}°" for s in starts) + ")에서 시작해 세 바퀴씩 굴린 한 바퀴 이동각: "
                      + " / ".join(", ".join("막힘" if v is None else f"{v:.2f}" for v in ads) for ads in seqs) + "°(첫 바퀴는 손가락이 닿는 자리를 찾는 바퀴)"))
    # ── 거꾸로 ──
    a1 = tab[-1][1]
    rec = []
    b = _run(a1, sg=-1, rec=rec)
    back = None if b is None else a1 - b
    rows.append(K.row("구동 바퀴를 거꾸로 한 바퀴 돌려도 정지 바퀴가 톱니 하나 뒤로 가거나 부서지지 않음(안 풀리고 같은 자리에 머묾)",
                      b is not None and -0.01 <= back < STEP / 2,
                      f"거꾸로 한 바퀴 돌리면 정지 바퀴가 반시계로 {back:.2f}° 만 밀려 같은 톱니 사이에 남아요(앞으로는 {adv:.2f}° 가요). 그래서 구동 바퀴는 반시계로만 돌려요"
                      if b is not None else "거꾸로 돌릴 때 걸려요"))
    # ── 축이 놀아도 ──
    bad, worst_adv = [], []
    for k in range(8):
        ang = math.radians(45 * k)
        sh = (0.3 * math.cos(ang), 0.3 * math.sin(ang))
        a, ads = a_rest(), []
        for _ in range(3):
            s = a
            a = _run(a, sh, 2.0)
            if a is None:
                ads.append(None)
                break
            ads.append(a - s)
        if len(ads) < 3 or None in ads or any(abs(v - STEP) > 0.2 for v in ads[1:]):
            bad.append((45 * k, ads))
        else:
            worst_adv.append(ads[-1])
    rows.append(K.row("축이 ±0.3 mm 놀아도(8방향) 한 바퀴에 톱니 하나만 밀고, 걸리거나 둘 밀지 않음", not bad,
                      f"두 축 사이가 8방향으로 0.3 mm 달라질 때 한 바퀴 이동각 {min(worst_adv):.2f}° ~ {max(worst_adv):.2f}°" if not bad else f"안 되는 방향 {bad}"))
    # 설계 여유: 0.5 mm
    bad5 = 0
    for k in range(8):
        ang = math.radians(45 * k)
        sh = (0.5 * math.cos(ang), 0.5 * math.sin(ang))
        a = a_rest()
        ads = []
        for _ in range(3):
            s = a
            a = _run(a, sh, 2.0)
            if a is None:
                ads.append(None)
                break
            ads.append(a - s)
        if len(ads) < 3 or None in ads or any(abs(v - STEP) > 0.2 for v in ads[1:]):
            bad5 += 1
    rows.append(K.row("손가락 길이 여유: 축 사이가 0.5 mm 달라져도 안 걸리고 톱니 둘을 안 밂", bad5 == 0,
                      f"8방향 0.5 mm 모두 한 바퀴에 톱니 하나({'통과' if bad5 == 0 else f'{bad5}방향 실패'}). 손가락 길이 {FINGER_L:g} mm 는 모델 10 mm 와 11.5 mm 사이에서 고른 값"))
    # ── 입체 겹침 0 ──
    stat = dict(
        뒤판=_bx(-115, 115, 3, 173, -K.BOARD_T, 0.0), 바닥판=_bx(-120, 120, 0, K.BASE_TOP, -48, 48),
        꼬치정지=sk_solid(*PA, *SKA_Z), 꼬치구동=sk_solid(*PB, *SKB_Z),
        고리정지=ring_solid(*PA, Z_RING_A[0]), 고리구동=ring_solid(*PB, Z_RING_B[0]),
    )
    rels = sorted(set([float(r) for r in range(-180, 180, 6)] + [float(r) for r in range(-60, 61, 3)]))
    worst, where, cnt = 0.0, "", 0
    for rel in rels:
        ma, mb, mh = wheel_a_at(a_of(rel)), driver_b_at(rel), handle_solid(rel)
        movs = dict(정지바퀴=ma, 구동바퀴=mb, 손잡이꼬치=mh)
        for an, am in movs.items():
            for bn, bm in list(stat.items()) + [(k2, v2) for k2, v2 in movs.items() if k2 != an and (an, k2) < (k2, an)]:
                v = float((am ^ bm).volume())
                cnt += 1
                if v > worst:
                    worst, where = v, f"{an}와 {bn}, 구동 바퀴 {rel:.0f}° 에서"
    rows.append(K.row(f"부품 겹침 0(구동 바퀴 {len(rels)}곳, 한 바퀴 내내·손가락이 미는 구간은 3° 간격: 바퀴 둘·손잡이·꼬치·고리·뒤판·바닥판)", worst < 0.05,
                      f"{cnt}쌍을 입체로 겹쳐 봤어요. 가장 큰 겹침 {worst:.4f} mm³ {where}".rstrip()))
    # 손잡이 꼬치·고리는 따로 구멍에 들어감
    hole_ok = K.FIT_D > K.SKEWER_D and K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and abs(PLAY - 0.2) < 1e-9
    probe = float((sk_solid(*handle_pt(0), H_Z0, H_Z1) ^ driver_b_at(0)).volume())
    full = float(sk_solid(*handle_pt(0), H_Z0, ARM_Z1).volume())
    # 손잡이 구멍 안: 구멍(fit) 크기만큼 비어 꼬치 몸이 구멍 밖과 안 겹침(구멍 지름 > 꼬치 지름)
    rows.append(K.row("꼬치가 구멍에 실제로 들어감(구멍 지름 > 꼬치 지름): 손잡이 구멍·도는 구멍·꼬치 구멍", hole_ok and probe < 0.01 * full,
                      f"꼭 끼는 구멍 Ø{K.FIT_D}, 도는 구멍 Ø{K.TURN_D}, 꼬치 Ø{K.SKEWER_D}(한쪽 여유 {PLAY:.2f} mm). 손잡이 꼬치가 팔과 겹친 부피 {probe:.4f} mm³"))
    # ── 살 두께 ──
    wa = K.min_wall(plan_a())
    wb = K.min_wall(plan_b())
    wa_arm = K.min_wall(arm_plan(True))
    tw2, tw3 = _tooth_width(2.0), _tooth_width(3.0)
    neck = FINGER_W
    walls = dict(손가락=neck, 둥근가장자리_구멍=RB - K.TURN_D / 2, 노치_구멍=NOTCH_R - K.TURN_D / 2, 정지바퀴허브=HUB_A_R - K.TURN_D / 2,
                 팔구멍둘레=PAD_R - K.FIT_D / 2, 정지바퀴_창_바깥=wa if wa is not None else 99)
    wn = min(walls, key=walls.get)
    rows.append(K.row("힘을 받는 살 2 mm 이상: 손가락(미는 곳)·둥근 가장자리(잠그는 곳)·톱니·허브·팔 구멍 둘레, 바퀴는 한 덩어리",
                      walls[wn] >= 2.0 and wb >= 2.0 and (wa_arm or 99) >= 2.0 and tw2 >= 2.0
                      and len(K.D.polys(plan_a())) == 1 and len(K.D.polys(plan_b())) == 1 and len(K.D.polys(arm_plan(True))) == 1,
                      f"손가락 너비 {neck:g}, 둥근 가장자리에서 꼬치 구멍까지 {walls['둥근가장자리_구멍']:.2f}, 손가락 뿌리 옆 도려 낸 곳에서 구멍까지 {walls['노치_구멍']:.2f}, "
                      f"정지 바퀴 허브 {walls['정지바퀴허브']:.2f}, 팔 구멍 둘레 {walls['팔구멍둘레']:.2f}, 창에서 이뿌리까지 {wa:.2f} mm. "
                      f"톱니는 끝에서 2 mm 안쪽에서 너비 {tw2:.1f} mm, 3 mm 안쪽에서 {tw3:.1f} mm 예요(너비 2 mm 가 안 되는 곳은 끝 1.5 mm 쯤뿐이고, 끝은 {TIP_R:g} mm 로 둥글렸어요)"))
    # ── 눈금 ──
    pts = dimple_pts()
    floor_t = A_T - DIM_D
    min_d = min(math.hypot(x - u, y - v) - dimple_r(i) - dimple_r(j) for i, (x, y) in enumerate(pts) for j, (u, v) in enumerate(pts) if i < j)
    wind_gap = min(Point(*p).distance(unary_union(windows_a())) - dimple_r(i) for i, p in enumerate(pts))
    root_gap = min(R_ROOT - (math.hypot(*p) + dimple_r(i)) for i, p in enumerate(pts))
    cnt_d = len(K.D.polys(dimples()))
    rows.append(K.row("정지 바퀴 눈금: 톱니마다 점 1개(28개), 구동 한 바퀴에 점 하나가 지나감, 바닥 살 2 mm 이상",
                      cnt_d == N_T and floor_t >= 2.0 and min_d >= 2.0 and wind_gap >= 2.0 and root_gap >= 2.0 and abs(360.0 / N_T - adv) < 0.1,
                      f"점 {cnt_d}개(큰 점 1개, 4분의 1 바퀴마다 중간 점 3개), 점 바닥 살 {floor_t:g} mm, 점 사이 {min_d:.1f} mm, 창까지 {wind_gap:.1f}, 이뿌리까지 {root_gap:.1f} mm. "
                      f"구동 바퀴 한 바퀴에 정지 바퀴가 {adv:.2f}° 가서 점 하나({360.0 / N_T:.2f}°)가 지나가요"))
    # ── 손잡이 ──
    reach = ARM_L + K.SKEWER_D / 2
    dmin = min(math.hypot(handle_pt(r)[0] - PA[0], handle_pt(r)[1] - PA[1]) for r in range(-180, 181, 6))
    base_gap = min(handle_pt(r)[1] for r in range(-180, 181, 6)) - K.SKEWER_D / 2 - K.BASE_TOP
    rows.append(K.row("손잡이: 축에서 18 mm 이상, 팔·바퀴보다 앞, 꼬치 앞끝 뒤판 앞 60 mm 이내, 꼬치와 뒤판·바닥판 사이 12 mm 이상, 팔이 정지 바퀴 앞면에서 0.3 mm 이상 띄움",
                      ARM_L >= 18 and H_Z1 <= 60 and ARM_Z1 >= 12 and base_gap >= 12 and ARM_Z0 - A_T >= 0.3 and H_Z1 > Z_RING_B[1] + 10
                      and dmin - reach > K.RING_OD / 2 + 5,
                      f"손잡이 구멍은 축에서 {ARM_L:g} mm, 꼬치는 뒤판 앞 {H_Z0:g}~{H_Z1:g} mm(팔 앞면 {ARM_Z1:g}, 고리 앞면 {Z_RING_B[1]:g}). 손으로 쥘 부분은 뒤판에서 {ARM_Z1:g} mm 이상 떨어져요. "
                      f"꼬치와 바닥판 사이는 가장 가까울 때 {base_gap:.0f} mm, 팔은 정지 바퀴 앞면(앞으로 {A_T:g})보다 {ARM_Z0 - A_T:g} mm 앞에서 지나가요, 정지 바퀴 축까지 가장 가까운 거리 {dmin:.1f} mm"))
    # ── 높이 쌓기 ──
    gaps = {"정지 바퀴 허브와 고리": Z_RING_A[0] - HUB_A_Z1, "구동 바퀴 팔과 고리": Z_RING_B[0] - ARM_Z1,
            "정지 바퀴 고리 앞 꼬치": SKA_Z[1] - Z_RING_A[1], "구동 바퀴 고리 앞 꼬치": SKB_Z[1] - Z_RING_B[1]}
    rows.append(K.row("높이 쌓기: 두 바퀴 판이 같은 높이(둘 다 뒤판에 닿게 0 부터), 고리와 바퀴 0.3 mm 이상 띄움, 고리 앞으로 꼬치 1 mm 이상",
                      gaps["정지 바퀴 허브와 고리"] >= 0.3 and gaps["구동 바퀴 팔과 고리"] >= 0.3 and gaps["정지 바퀴 고리 앞 꼬치"] >= 1.0 and gaps["구동 바퀴 고리 앞 꼬치"] >= 1.0,
                      f"두 바퀴 판은 뒤판 앞 0~{A_T:g}(정지)·0~{B_T:g}(구동) mm, " + ", ".join(f"{k} {v:.1f}" for k, v in gaps.items()) + " mm"))
    rows.append(K.row("꼬치 길이 5 mm 단위, 외팔(뒤판 앞으로 나온 길이) 40 mm 이내, 손잡이 꼬치는 60 mm 이내",
                      all(s["len"] % 5 == 0 for s in SKEWERS) and max(SKA_Z[1], SKB_Z[1]) <= 40 and H_Z1 <= 60,
                      f"축 꼬치 {SKA_LEN}·{SKB_LEN} mm: 앞끝 {SKA_Z[1]:g}·{SKB_Z[1]:g} mm, 손잡이 꼬치 {HANDLE_LEN} mm: 앞끝 {H_Z1:g} mm"))
    # ── 출력 ──
    plate_on_arm = plan_b().difference(arm_outline()).area
    boss_in = boss_a_plan().difference(outline_a()).area
    rows.append(K.row("출력: 서포트 없이 뽑힘(정지 바퀴는 뒷면이 바닥, 구동 바퀴는 판이 팔 허브 위에 완전히 얹힘)",
                      plate_on_arm < 1e-6 and boss_in < 1e-6 and FINGER_L < ARM_HUB_R and K.FIT_D < 6.0,
                      f"구동 바퀴 판이 팔 허브 밖으로 나온 넓이 {plate_on_arm:.4f} mm², 받침이 바퀴 밖으로 나온 넓이 {boss_in:.4f} mm². "
                      f"손잡이 구멍 바닥 {HOLE_FLOOR:g} mm 는 지름 {K.FIT_D:g} mm 구멍을 건너는 짧은 다리예요"))
    wt = {p["file"]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()),
                      ", ".join(f"{k.replace('069-', '').replace('.stl', '')} {'예' if v else '아니오'}" for k, v in wt.items())))
    z0s = [float(p["make"]().bounding_box()[2]) for p in PARTS]
    rows.append(K.row("뽑는 자세에서 바닥이 z = 0, 256 mm 출력판 안", all(abs(z) < 1e-6 for z in z0s) and 2 * R_TIP + 6 <= K.BED,
                      f"정지 바퀴 지름 {2 * R_TIP:g} mm, 구동 바퀴+팔 길이 약 {ARM_L + PAD_R + FINGER_L:.0f} mm"))
    # ── 뒤판·바닥판 안 ──
    xmin = PA[0] - R_TIP
    ymin = PA[1] - R_TIP
    ymax = max(PA[1] + R_TIP, PB[1] + ARM_HUB_R, PB[1] + ARM_L + PAD_R)
    xmax = max(PB[0] + ARM_L + PAD_R, PB[0] + ARM_HUB_R)
    rows.append(K.row("바퀴·팔이 뒤판 안, 바닥판 위", xmin > K.BOARD_X[0] + 5 and xmax < K.BOARD_X[1] - 5 and ymin > K.BASE_TOP + 5 and ymax < K.BOARD_Y[1] - 5,
                      f"가로 {xmin:.0f} ~ {xmax:.0f} mm, 세로 {ymin:.0f}(바닥판 윗면 {K.BASE_TOP:g}) ~ {ymax:.0f} mm"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    rel = REL_LOCK
    a = a_of(rel)
    return dict(
        turn=0,
        view=dict(az=-24, el=18, zoom=1.1),
        steps=[
            dict(text=f"무대는 세워서 써요. 꼬치를 표대로 잘라요: {SKA_LEN} mm, {SKB_LEN} mm, {HANDLE_LEN} mm 각각 1개예요.", add=[]),
            dict(text=f"{HOLE_A} 구멍에 {SKA_LEN} mm 꼬치를, {HOLE_B} 구멍에 {SKB_LEN} mm 꼬치를 뒤에서 꽂아요. 뒤끝이 뒤판 뒷면에서 2 mm 쯤 나오게 꾹 눌러요.",
                 add=[dict(kind="skewer", len=SKA_LEN, at=HOLE_A, solid=sk_solid(*PA, *SKA_Z)),
                      dict(kind="skewer", len=SKB_LEN, at=HOLE_B, solid=sk_solid(*PB, *SKB_Z))]),
            dict(text=f"정지 바퀴(톱니 {N_T}개)를 가운데 굵은 부분이 앞으로 오게 {HOLE_A} 꼬치에 끼워요. 뒤판에 닿을 때까지 밀어요.",
                 add=[dict(kind="print", file="069-wheel-stop.stl", solid=wheel_a_at(a))]),
            dict(text=f"얇은 고리 1개를 {HOLE_A} 꼬치에 밀어 넣어요. 바퀴와 0.5 mm 띄워 가볍게 돌게 해요.",
                 add=[dict(kind="ring", t=2, solid=ring_solid(*PA, Z_RING_A[0]))]),
            dict(text=f"구동 바퀴(팔이 달린 것)를 {HOLE_B} 꼬치에 끼워요. 둥근 가장자리가 정지 바퀴의 두 톱니 사이에 들어가게 해요.",
                 add=[dict(kind="print", file="069-wheel-driver.stl", solid=driver_b_at(rel))]),
            dict(text=f"얇은 고리 1개를 {HOLE_B} 꼬치에 밀어 넣어요. 구동 바퀴가 빠지지 않아요.",
                 add=[dict(kind="ring", t=2, solid=ring_solid(*PB, Z_RING_B[0]))]),
            dict(text=f"{HANDLE_LEN} mm 꼬치를 팔 끝 구멍에 앞에서 끝까지 꽂아 손잡이로 써요.",
                 add=[dict(kind="skewer", len=HANDLE_LEN, at="손잡이", solid=handle_solid(rel))]),
            dict(text=f"손잡이를 반시계로 천천히 돌려요. 구동 바퀴가 한 바퀴 돌 때마다 정지 바퀴가 톱니 하나만큼 가요. 정지 바퀴의 눈금 점을 세어 봐요.", add=[]),
        ])
