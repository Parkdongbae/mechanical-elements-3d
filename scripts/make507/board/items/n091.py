# 091 삼각 편심(구멍판 방식) — 둥근 세모(뢸로 삼각형) 캠이 꼭짓점에 꿰인 축 둘레를 돌며 네모 틀의 위·아래 곧은 띠 사이에서
# 틀과 위·아래 막대를 위아래로 왕복시키고, 한 바퀴에 두 번(맨 위·맨 아래) 60도씩 쉬게 한다.
# 3D 모델 src/mm507/models/m091.ts, 키트 src/mm507/kit/k089.ts(triCamOutline·triCamLift·camFrame·rodGuide), 설계표 docs/mm507-sheets/091.md.
# 좌표(mm) = 모델 × 50. x 오른쪽 +, y 위 +, d = 뒤판 앞면에서 앞으로 잰 거리(뒤판은 d −6~0).
#
# 원본과 같은 것: 뢸로 폭 25(모델 0.5) = 행정, 축이 꼭짓점에 꿰임, 위아래 띠 사이 간격 = 캠 폭 + 틈, 위·아래 막대 하나씩,
#   한 바퀴 = 위에서 멈춤 60도, 내려감 120도, 아래에서 멈춤 60도, 올라감 120도. 틀 테 폭 6.5, 띠 두께 2(둘을 한 몸으로 8.5), 옆변 볼록 2.
# 출력으로 바꾼 곳:
#   · 모서리 둥글림 4.5 → 5 mm. 축 구멍 둘레 살을 2 mm 넘게 하려고. 행정·쉬는 각은 둥글림과 상관없다.
#   · 틈(양쪽 합) 0.2 → 0.8 mm, 틀 창 반폭 30.5 → 32(놀음이 쌓여도 옆벽에 안 닿게). 막대 지름 5 → 폭 7·두께 6 네모, 길이 38.5 → 40.
#   · 축 K8(모델 y 87.5 → 90, 2.5 mm). 안내는 모델의 133·42 자리 대신 구멍 J13·L13, J3·L3(140·40)에 꼬치 둘씩으로 꽂는다.
#   · 캠 앞에 캠보다 3 mm 큰 세모 테(앞 테)를 붙여 틀이 앞으로 빠지지 않게 했다. 뒤쪽은 안내 터널이 앞뒤 0.3 mm 만 놀게 잡는다.
#   · 손잡이는 모델에 없다. 앞 테의 대칭축 위, 축에서 20 mm 에 꼬치 손잡이 구멍을 냈다.
#   · 무대는 세워 쓴다. 틀은 제 무게로 윗 띠가 캠에 얹혀 내려온다. 틀이 걸려도 캠이 아랫 띠를 밀어 내리므로(틈만큼 헛돈 뒤) 멈추지 않는다.
import io
import itertools
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 91
NAME = "삼각 편심"
MODEL = "m091"

# ═════════════════ 모델 값 → 치수 ═════════════════
M_AX = (0.0, 87.5)                 # 모델 축 (0, 1.75) × 50
W = 0.5 * K.UNIT                   # 뢸로 폭 25 = 행정
RHO_M = 0.09 * K.UNIT              # 모델 모서리 둥글림 4.5
RHO = 5.0                          # 출력 모서리 둥글림
GAP_M = 0.004 * K.UNIT             # 모델 틈(양쪽 합) 0.2
GAP = 0.8                          # 출력 틈(양쪽 합, 한쪽 0.4: 구멍이 0.15~0.2 작게 나오는 프린터에서도 안 낌. 무게로 얹혀 움직임은 틈과 상관없음)
HG = (W + 2 * RHO + GAP) / 2       # 띠 사이 반간격 17.7
HWIN = 32.0                        # 창 반폭(모델 30.5)
HWIN_M = 0.61 * K.UNIT
BAR = (0.04 + 0.13) * K.UNIT       # 위·아래 띠 + 테 = 8.5
SIDE = 0.13 * K.UNIT               # 옆 테 6.5
BOW = 0.04 * K.UNIT                # 옆변 볼록 2
HO = HG + BAR                      # 틀 바깥 반높이 26.2
ROD_W, ROD_T = 7.0, 6.0            # 막대 폭(가로)·두께(앞뒤)
ROD_L = 40.0                       # 틀 바깥면에서 막대 끝까지(모델 38.5)
ROD_L_M = 0.77 * K.UNIT

AX_H = "K8"
AX = K.hole(AX_H)                  # (0, 90)
GUIDE_HOLES = (("J13", "L13"), ("J3", "L3"))     # 위 안내, 아래 안내
GUIDE_Y = [K.hole(a)[1] for a, _ in GUIDE_HOLES]  # 140, 40
GUIDE_DX = abs(K.hole("J13")[0])                  # 꼬치 구멍이 막대에서 옆으로 10
M_GUIDE_Y = (2.66 * K.UNIT, 0.84 * K.UNIT)        # 모델 안내 자리 133, 42

# ── 앞뒤(d) 쌓기 ──
F0, F1 = 4.5, 10.5                 # 틀 뒷면·앞면(두께 6)
C0, C1 = 4.0, 11.0                 # 캠 몸통 뒷면·앞면(틀 두께를 넉넉히 덮음)
D_BOSS = 0.0                       # 캠 뒤 돋을(축 둘레)이 뒤판에 닿음
HUB_R = RHO                        # 돋을 반지름 = 모서리 둥글림(틀 띠가 돋을 위를 지나가게)
LIP = 3.5                          # 앞 테가 캠 윤곽보다 큰 양(틈 0.8 을 빼도 띠를 2.7 mm 덮음)
LIP_T = 3.0
D_FR = C1 + LIP_T                  # 캠 앞면 14
RIM_W = 2.5                        # 캠 가장자리 살
RIB_W = 3.0
HUB_SOLID = 5.4                    # 축 둘레 통(칸 비움에서 남김)
HR = 20.0                          # 손잡이 구멍이 축에서 떨어진 거리(대칭축 위)
COL_R, D_COL = 6.5, 1.5            # 손잡이 구멍 기둥(뒤판에서 1.5 띄움)
HANDLE_SK, HANDLE_FREE = 40, 30
HANDLE_DEPTH = HANDLE_SK - HANDLE_FREE
HANDLE_BOT = D_FR - HANDLE_DEPTH   # 4.0
RING_T = 2.0
RING_GAP = 0.4
AX_SK = 25
SK_BACK = K.BOARD_T + 2.0
SK_FRONT = AX_SK - SK_BACK         # 17
AX_RING_D0 = D_FR + RING_GAP

# ── 안내 ──
G_HX = 16.0                        # 안내 반폭(가로)
G_IN = 5.25                        # 꼬치 구멍 줄에서 틀 쪽 끝까지
G_OUT = 18.0                       # 꼬치 구멍 줄에서 바깥쪽 끝까지(터널을 길게: 기울어 끼는 지렛대가 길어짐. 아래 안내를 바닥판 위에서 끼울 수 있는 길이)
G_LEN = G_IN + G_OUT
B_SLIDE = 11.0                     # 아래 안내를 아래에서 밀어 올리기 시작하는 거리(틀이 맨 위일 때 막대 끝 아래, 바닥판 위)
G_H = 13.0                         # 뒤판에서 앞으로
TUN_W = ROD_W + 0.8                # 터널 폭 7.8
TUN_D0, TUN_D1 = F0 - 0.3, F1 + 0.3
G_RING_D0 = G_H + RING_GAP
FINGER_D, FINGER_LEN = 16.0, 15.0

SKEWERS = [
    dict(len=AX_SK, count=1, use="캠 축(캠이 이 둘레를 돌아요)", at=[AX_H]),
    dict(len=25, count=4, use="안내 꼬치(안내 하나에 둘)", at=[h for ab in GUIDE_HOLES for h in ab]),
    dict(len=HANDLE_SK, count=1, use="손잡이(캠 앞 테의 작은 구멍에 꽂음)", at=[]),
]
RINGS = {2: 5, 4: 0}
BUY = []

MU_LIST = (0.3, 0.5)
HAND_N = 10.0
TH_FIG = 55.0                      # 그림 자세(모델 t = 1.6 장면)


# ═════════════════ 기본 도구 ═════════════════
def circ(r, n=128, x=0.0, y=0.0):
    return Point(x, y).buffer(r, n // 4)


def tri_outline(w=W, rho=RHO, n=120):
    """부풀린 뢸로 삼각형(키트 triCamOutline 과 같은 식). 원점 = 축이 꿰인 꼭짓점, 대칭축 +y(큰 호가 위)"""
    v = [(0.0, 0.0), (w * math.cos(math.radians(120)), w * math.sin(math.radians(120))),
         (w * math.cos(math.radians(60)), w * math.sin(math.radians(60)))]
    seg = [(0, rho, 240, 300), (1, w + rho, 300, 360), (2, rho, 0, 60), (0, w + rho, 60, 120), (1, rho, 120, 180), (2, w + rho, 180, 240)]
    pts = []
    for k, r, a0, a1 in seg:
        c = v[k]
        for i in range(n):
            a = math.radians(a0 + (a1 - a0) * i / n)
            pts.append((c[0] + r * math.cos(a), c[1] + r * math.sin(a)))
    return Polygon(pts)


def model_lift(th_deg):
    """원본 키트 triCamLift(w, θ) 그대로: 축에서 위 닿는 면까지 높이 − ρ (0 ~ w)"""
    d = ((th_deg % 360.0) + 540.0) % 360.0
    psi = abs(d - 180.0)
    if psi <= 30:
        return W
    if psi <= 90:
        return W * math.cos(math.radians(psi - 30))
    if psi <= 150:
        return W * math.cos(math.radians(psi + 30)) + W
    return 0.0


def bowed(hx, hy, bow, n=24):
    """네모(반폭 hx, 반높이 hy), 옆변만 바깥으로 bow 볼록"""
    p = [(hx + bow * (1 - (-hy + 2 * hy * i / n) ** 2 / hy ** 2), -hy + 2 * hy * i / n) for i in range(n + 1)]
    p += [(-hx - bow * (1 - (hy - 2 * hy * i / n) ** 2 / hy ** 2), hy - 2 * hy * i / n) for i in range(n + 1)]
    return Polygon(p)


# ═════════════════ 틀(원점 = 창 가운데) ═════════════════
def window_plan():
    return bowed(HWIN, HG, BOW)


def frame_ring_plan():
    return bowed(HWIN + SIDE, HO, BOW).difference(window_plan())


def frame_plan():
    rods = unary_union([box(-ROD_W / 2, HO - 1.0, ROD_W / 2, HO + ROD_L), box(-ROD_W / 2, -HO - ROD_L, ROD_W / 2, -HO + 1.0)])
    return unary_union([frame_ring_plan(), rods])


@lru_cache(None)
def frame_local():
    return K.prism(frame_plan(), F0, F1)


def frame_solid(f=0.0, dx=0.0, dd=0.0):
    """f = 틀 가운데가 축보다 높은 양"""
    return frame_local().translate((AX[0] + dx, AX[1] + f, dd))


def frame_print():
    return frame_local().translate((0.0, 0.0, -F0))


# ═════════════════ 삼각 캠(원점 = 축, 대칭축 +y) ═════════════════
def cam_cavity_plan():
    inner = tri_outline().buffer(-RIM_W, 64)
    solid = unary_union([circ(HUB_SOLID, 64), circ(COL_R, 64, 0.0, HR), box(-RIB_W / 2, 0.0, RIB_W / 2, HR)])
    return inner.difference(solid)


def cam_body_plan():
    return tri_outline().difference(cam_cavity_plan())


def lip_plan():
    return tri_outline().buffer(LIP, 64)


@lru_cache(None)
def cam_local():
    body = K.prism(cam_body_plan(), C0, C1 + 0.01)
    boss = K.prism(circ(HUB_R, 96), D_BOSS, C0 + 0.01)
    col = K.prism(circ(COL_R, 96, 0.0, HR), D_COL, C0 + 0.01)
    lip = K.prism(lip_plan(), C1, D_FR)
    m = body + boss + col + lip
    m = m - K.prism(K.turn_hole(0.0, 0.0), D_BOSS - 1.0, D_FR + 1.0)
    m = m - K.prism(K.fit_hole(0.0, HR), HANDLE_BOT, D_FR + 1.0)
    return m


def cam_solid(theta, ox=0.0, oy=0.0):
    return cam_local().rotate((0, 0, theta)).translate((AX[0] + ox, AX[1] + oy, 0.0))


def cam_print():
    """앞 테(앞면)가 바닥, 뒤쪽 칸이 위로 열림"""
    return cam_local().rotate((180.0, 0.0, 0.0)).translate((0.0, 0.0, D_FR))


def handle_local():
    return mf.Manifold.cylinder(HANDLE_SK, K.SKEWER_D / 2, K.SKEWER_D / 2, 32).translate((0.0, HR, HANDLE_BOT))


def handle_solid(theta, ox=0.0, oy=0.0):
    return handle_local().rotate((0, 0, theta)).translate((AX[0] + ox, AX[1] + oy, 0.0))


def handle_pos(theta):
    t = math.radians(theta)
    return (AX[0] - HR * math.sin(t), AX[1] + HR * math.cos(t))


# ═════════════════ 안내(원점 = 꼬치 구멍 줄 가운데, +y = 틀에서 먼 쪽) ═════════════════
def guide_plan():
    return box(-G_HX, -G_IN, G_HX, G_OUT).difference(unary_union([K.fit_hole(-GUIDE_DX, 0.0), K.fit_hole(GUIDE_DX, 0.0)]))


@lru_cache(None)
def guide_local():
    m = K.prism(guide_plan(), 0.0, G_H)
    tun = mf.Manifold.cube((TUN_W, G_LEN + 2.0, TUN_D1 - TUN_D0)).translate((-TUN_W / 2, -G_IN - 1.0, TUN_D0))
    return m - tun


def guide_span(i):
    """안내 i 의 (아래 끝, 위 끝) 높이. 위 안내는 위로, 아래 안내는 아래로 길게 뻗음"""
    y = GUIDE_Y[i]
    return (y - G_IN, y + G_OUT) if i == 0 else (y - G_OUT, y + G_IN)


def guide_solid(i, dx=0.0, dy=0.0):
    g = guide_local() if i == 0 else guide_local().rotate((0.0, 0.0, 180.0))
    return g.translate((AX[0] + dx, GUIDE_Y[i] + dy, 0.0))


def guide_print():
    return guide_local()


PARTS = [
    dict(file="091-frame.stl", label="네모 틀(위아래 띠 + 위·아래 막대, 한 몸)", count=1, make=frame_print,
         pose="납작하게 눕혀 뽑아요(받침 없어요)"),
    dict(file="091-cam.stl", label="삼각 편심(세모 캠 + 앞 테 + 손잡이 구멍, 한 몸)", count=1, make=cam_print,
         pose="앞 테(넓은 면)를 바닥에 놓고 뽑아요. 뒤쪽이 위로 열린 칸이라 받침 없어요"),
    dict(file="091-guide.stl", label="안내(세로 터널 + 꼬치 구멍 둘)", count=2, make=guide_print,
         pose="뒤판에 닿는 면을 바닥에 놓고 뽑아요(터널은 7.8 mm 폭이라 받침 없어요)"),
]


# ═════════════════ 무대·꼬치·고리(조립 좌표) ═════════════════
def _box3(x0, x1, y0, y1, d0, d1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, d1 - d0)).translate((x0, y0, d0))


def _sk(x, y, d0, d1, r=None):
    r = K.SKEWER_D / 2 if r is None else r
    return mf.Manifold.cylinder(d1 - d0, r, r, 32).translate((x, y, d0))


def _ring(x, y, d0, t=RING_T):
    g = circ(K.RING_OD / 2, 64, x, y).difference(circ(K.RING_D / 2, 48, x, y))
    return K.prism(g, d0, d0 + t)


def axis_skewer(ox=0.0, oy=0.0):
    return _sk(AX[0] + ox, AX[1] + oy, -SK_BACK, SK_FRONT)


def axis_ring():
    return _ring(AX[0], AX[1], AX_RING_D0)


def guide_skewers(i):
    return [_sk(*K.hole(h), -SK_BACK, SK_FRONT) for h in GUIDE_HOLES[i]]


def guide_rings(i):
    return [_ring(*K.hole(h), G_RING_D0) for h in GUIDE_HOLES[i]]


def board_slab():
    return _box3(K.BOARD_X[0], K.BOARD_X[1], K.BOARD_Y[0], K.BOARD_Y[1], -K.BOARD_T, 0.0)


def base_slab():
    return _box3(-120.0, 120.0, 0.0, K.BASE_TOP, -33.0, 63.0)


def statics():
    st = {"뒤판": board_slab(), "바닥판": base_slab(), "축 꼬치": axis_skewer(), "앞 고리": axis_ring()}
    for i, nm in enumerate(("위", "아래")):
        st[f"{nm} 안내"] = guide_solid(i)
        for j, s in enumerate(guide_skewers(i)):
            st[f"{nm} 안내 꼬치{j + 1}"] = s
        for j, s in enumerate(guide_rings(i)):
            st[f"{nm} 안내 고리{j + 1}"] = s
    return st


# ═════════════════ 움직임(실제 캠 단면을 돌려 잼) ═════════════════
def _vol(a, b):
    ba, bb = a.bounding_box(), b.bounding_box()
    if any(ba[j] >= bb[j + 3] - 1e-9 or bb[j] >= ba[j + 3] - 1e-9 for j in range(3)):
        return 0.0
    return float((a ^ b).volume())


def _slices(g):
    return list(g.geoms) if hasattr(g, "geoms") else [g]


@lru_cache(None)
def cam_section():
    """만든 캠 입체를 틀 두께 가운데에서 잘라 얻은 바깥 윤곽 점(축 기준)"""
    sl = K.D.man_slice(cam_local(), (F0 + F1) / 2)
    g = max(_slices(sl), key=lambda p: p.area)
    return np.asarray(g.exterior.coords)


@lru_cache(None)
def window_half():
    """만든 틀 입체를 잘라 잰 창의 반높이·반폭(가운데 세로줄에서 띠 사이, 가운데 가로줄에서 옆벽 사이)"""
    sl = K.D.man_slice(frame_local(), (F0 + F1) / 2)
    ring = max((r_ for g in _slices(sl) for r_ in g.interiors), key=lambda r_: Polygon(r_).area)
    wp = Polygon(ring)
    v = wp.intersection(LineString([(0.0, -60.0), (0.0, 60.0)])).bounds
    h = wp.intersection(LineString([(-60.0, 0.0), (60.0, 0.0)])).bounds
    return (v[3] - v[1]) / 2, (h[2] - h[0]) / 2


def cam_extent(theta, ox=0.0, oy=0.0):
    """캠을 theta 도 돌렸을 때 축 기준 (가장 아래 y, 가장 위 y, 가장 왼쪽 x, 가장 오른쪽 x, 가장 위 점 x, 가장 아래 점 x)"""
    p = cam_section()
    t = math.radians(theta)
    c, s = math.cos(t), math.sin(t)
    x = p[:, 0] * c - p[:, 1] * s + ox
    y = p[:, 0] * s + p[:, 1] * c + oy
    it, ib = int(np.argmax(y)), int(np.argmin(y))
    return float(y[ib]), float(y[it]), float(x.min()), float(x.max()), float(x[it]), float(x[ib])


def grav_f(theta, ox=0.0, oy=0.0):
    """세운 무대: 틀이 제 무게로 내려와 윗 띠가 캠 꼭대기에 얹힌 자리(틀 가운데의 높이, 축 기준)"""
    hg, _ = window_half()
    return cam_extent(theta, ox, oy)[1] - hg


def push_f(prev, theta):
    """무게 없이(틀이 안내에 걸려 서 있을 때): 캠이 위 띠나 아래 띠를 밀 때만 움직임"""
    hg, _ = window_half()
    lo_y, hi_y = cam_extent(theta)[:2]
    return min(max(prev, hi_y - hg), lo_y + hg)


@lru_cache(None)
def simulate(direction=1, revs=3, step=0.25, mode="grav"):
    n = int(round(360.0 * revs / step))
    out, f = [], 0.0
    for k in range(n + 1):
        th = direction * step * k
        f = grav_f(th) if mode == "grav" else push_f(f, th)
        out.append((th, f))
    return tuple(out)


def _runs(vals, cond):
    """한 바퀴(원형)에서 cond 가 참인 이어진 구간 길이(걸음 수) 목록"""
    n = len(vals)
    flags = [cond(v) for v in vals]
    if all(flags):
        return [n]
    k0 = flags.index(False)
    runs, run = [], 0
    for i in range(1, n + 1):
        if flags[(k0 + i) % n]:
            run += 1
        elif run:
            runs.append(run)
            run = 0
    if run:
        runs.append(run)
    return runs


TOL = 0.005


def motion_stats():
    step = 0.25
    per = int(round(360.0 / step))
    out = {}
    for mode in ("grav", "push"):
        for dr in (1, -1):
            seq = simulate(dr, 3, step, mode)
            fs = [f for _, f in seq[per:2 * per]]
            hi, lo = max(fs), min(fs)
            top = _runs(fs, lambda v: v >= hi - TOL)
            bot = _runs(fs, lambda v: v <= lo + TOL)
            drift = max(abs(seq[per * r + j][1] - seq[per + j][1]) for r in (1, 2) for j in range(0, per, 40))
            out[(mode, dr)] = dict(hi=hi, lo=lo, stroke=hi - lo, top=[r * step for r in top], bot=[r * step for r in bot], drift=drift)
    # 원본 식과 견줌(무게로 얹힌 틀): 틀 높이 − 원본 높이가 늘 같은 값
    dev = []
    for k in range(0, 1440):
        th = 0.25 * k
        dev.append(grav_f(th) - (model_lift(th) - W / 2))
    out["model_dev"] = max(dev) - min(dev)
    out["model_off"] = (max(dev) + min(dev)) / 2
    return out


# ═════════════════ 끼임(안내 속 막대가 기울어 걸림) ═════════════════
def tunnel_ends(f):
    """틀 가운데 기준으로, 막대가 실제로 들어 있는 두 터널의 위·아래 끝 높이 네 곳"""
    yc = AX[1] + f
    top_end, bot_end = yc + HO + ROD_L, yc - HO - ROD_L
    (t0, t1), (b0, b1) = guide_span(0), guide_span(1)
    ends = [t0, min(t1, top_end), max(b0, bot_end), b1]
    return [e - yc for e in ends]


def jam_modes(ends, c=None):
    """두 터널 속 막대가 닿을 수 있는 두 곳 짝: 끝 네 곳 × 왼쪽·오른쪽 벽 여덟 곳 가운데 둘을 놓아 보고, 그 자세로 다른 끝에서 터널 밖으로 안 나가는 것만"""
    c = (TUN_W - ROD_W) / 2 if c is None else c
    cts = [(k, w) for k in range(4) for w in (1, -1)]
    out = []
    for (k1, w1), (k2, w2) in itertools.combinations(cts, 2):
        if k1 == k2:
            continue
        y1, y2 = ends[k1], ends[k2]
        if w1 == w2:
            phi, a = 0.0, w1 * c
        else:
            phi = (w2 * c - w1 * c) / (y2 - y1)
            a = w1 * c - phi * y1
        if all(abs(a + phi * ye) <= c + 1e-9 for ye in ends):
            out.append(((k1, w1), (k2, w2)))
    return out


def jam_solve(mode, ends, xc, yc, nd, v, mu_g, mu_c, sg, weight):
    """틀의 힘·돌림힘 균형. 캠이 (xc, yc)에서 세로로 nd·N, 가로로 sg·mu_c·N 을 줌. 안내 벽 반력 n(가로)과 마찰 mu_g·n(움직임 반대).
    weight=0 이면 N = 1 로 두고 막는 마찰의 합을, weight=1 이면 [N, n1, n2] 를 돌려줌. 맞지 않으면 None"""
    rw = ROD_W / 2
    cols = []
    for k, w in mode:
        xk, yk = w * rw, ends[k]
        cols.append((-w, -v * mu_g, xk * (-v * mu_g) - yk * (-w)))
    if weight == 0:
        a = np.array([[cols[0][0], cols[1][0]], [cols[0][2], cols[1][2]]])
        b = -np.array([sg * mu_c, xc * nd - yc * sg * mu_c])
        try:
            n = np.linalg.solve(a, b)
        except np.linalg.LinAlgError:
            return None
        if (n < -1e-9).any():
            return None
        return mu_g * float(n.sum())
    a = np.array([[sg * mu_c, cols[0][0], cols[1][0]], [nd, cols[0][1], cols[1][1]], [xc * nd - yc * sg * mu_c, cols[0][2], cols[1][2]]])
    b = np.array([0.0, 1.0, 0.0])
    try:
        x = np.linalg.solve(a, b)
    except np.linalg.LinAlgError:
        return None
    if x[0] <= 0 or (x[1:] < -1e-9).any():
        return None
    return x


def jam_report():
    """한 바퀴 2도마다(무게로 얹힌 자리) 세 경우를 마찰 0.3·0.5 모든 짝으로 품:
    ① 캠이 윗 띠를 밀어 올림(무게 빼고, 막는 마찰 ÷ 미는 힘) ② 틀이 걸렸을 때 캠이 아랫 띠를 밀어 내림(같게) ③ 틀이 제 무게로 내려옴(막는 마찰 ÷ 무게)"""
    hg, _ = window_half()
    res = {}
    xs = 0.0
    for mu_g in MU_LIST:
        for mu_c in MU_LIST:
            up = dn = gr = 0.0
            gr_ok = True
            for k in range(0, 180):
                th = 2.0 * k
                f = grav_f(th)
                lo_y, hi_y, _, _, xt, xb = cam_extent(th)
                ends = tunnel_ends(f)
                modes = jam_modes(ends)
                rising = model_lift(th + 0.5) > model_lift(th - 0.5) + 1e-9
                falling = model_lift(th + 0.5) < model_lift(th - 0.5) - 1e-9
                xs = max(xs, abs(xt), abs(xb))
                for sg in (1, -1):
                    vals = [jam_solve(m, ends, xt, hg, 1, 1, mu_g, mu_c, sg, 0) for m in modes]
                    vals = [q for q in vals if q is not None]
                    if vals:
                        up = max(up, min(vals))
                    vals = [jam_solve(m, ends, xb, -hg, -1, -1, mu_g, mu_c, sg, 0) for m in modes]
                    vals = [q for q in vals if q is not None]
                    if vals:
                        dn = max(dn, min(vals))
                    if falling or rising:
                        sols = [jam_solve(m, ends, xt, hg, 1, -1, mu_g, mu_c, sg, 1) for m in modes]
                        sols = [q for q in sols if q is not None]
                        if not sols:
                            gr_ok = False
                        else:
                            gr = max(gr, min(mu_g * float(q[1:].sum()) for q in sols))
            res[(mu_g, mu_c)] = (up, dn, gr, gr_ok)
    return res, xs


# ═════════════════ 안내 글 ═════════════════
IDLE_DEG = math.degrees(math.acos(1 - GAP / W))   # 틀이 걸렸을 때 방향을 바꾸며 헛도는 각(계산)

GUIDE = dict(
    principle="삼각 편심은 세 변이 모두 바깥으로 볼록한 둥근 세모 모양 캠이에요(뢸로 삼각형이라고 해요. 캠은 돌면서 다른 부품을 미는 모양 판이고, "
              "편심은 축이 한가운데가 아닌 곳에 있다는 뜻이에요). 축은 세모의 한 꼭짓점에 꿰여 있어요. "
              "이 모양은 어느 쪽으로 재도 폭이 같아서, 네모 틀의 위·아래 곧은 띠(가로로 곧게 뻗은 판) 사이에 꼭 맞은 채로 돌아요. "
              "캠이 돌면 틀과 위·아래 막대가 위아래로 오가요. 그런데 축을 중심으로 하는 둥근 면이 띠에 닿는 동안은 틀이 움직이지 않아요. "
              "그래서 한 바퀴에 맨 위에서 60도, 맨 아래에서 60도씩 쉬어요. 이렇게 쉬었다 움직이는 것을 간헐 운동이라고 해요. 옛날에 물을 끓인 김(증기)으로 움직이던 기계도 밸브를 열고 닫을 때 이런 장치를 썼어요.",
    steps=[
        "꼬치를 표대로 잘라요. 25 mm 5개와 40 mm 1개예요. 자른 끝은 사포로 매끈하게 다듬어요. 무대는 세워 놓아요.",
        f"뒤판 {AX_H} 구멍에 25 mm 꼬치를 뒤에서 꼭 끼워요. 앞으로 17 mm 나오고 뒤로 2 mm 남아요.",
        "캠을 앞 테(캠 앞쪽에 붙은 넓은 판)가 바닥으로 가게 놓아요. 앞 테가 틀을 막아 줘서 틀이 앞으로 빠지지 않아요.",
        "틀의 네모 창을 캠 위에서 씌워요. 막대 둘이 위아래로 뻗어요.",
        f"캠 꼭짓점의 구멍을 {AX_H} 꼬치 앞끝에 맞춰 둘을 함께 끼우고, 캠 뒤 동그란 돋을(볼록한 자리)이 뒤판에 닿을 때까지 밀어요.",
        "꼬치 앞끝에 얇은 고리 1개를 끼워 캠이 빠지지 않게 해요. 캠이 가볍게 돌아야 해요.",
        f"위 막대 끝에 안내를 위에서 끼워 내려, 안내의 꼬치 구멍 둘을 {GUIDE_HOLES[0][0]}, {GUIDE_HOLES[0][1]} 에 맞춰요.",
        "25 mm 꼬치 둘을 안내 구멍에 앞에서 끼워 뒤판 구멍까지 꼭 밀어요. 꼬치 앞끝마다 얇은 고리를 끼워요.",
        f"캠을 손으로 돌려 틀을 맨 위로 올려 두고, 아래 막대 끝에 안내를 아래에서 끼워 올려 {GUIDE_HOLES[1][0]}, {GUIDE_HOLES[1][1]} 에 맞춰요.",
        "위 안내와 같은 방법으로 25 mm 꼬치 둘을 앞에서 뒤판 구멍까지 꼭 밀고, 꼬치 앞끝마다 얇은 고리를 끼워요.",
        "40 mm 꼬치를 캠 앞 테의 작은 구멍에 꽂아요. 구멍 바닥에 닿을 때까지, 10 mm 가 들어가요. 손잡이예요. 틀 앞으로 나와서 손가락으로 잡기 좋아요.",
        "손잡이를 잡고 천천히 돌려요. 틀이 올라가고, 쉬고, 내려가고, 쉬어요. 반대 방향으로도 돌려 봐요.",
    ],
    ask=["손잡이를 한 바퀴 돌리는 동안 틀은 몇 번 쉬나요? 쉬는 동안 캠의 어느 부분이 위 띠와 아래 띠에 닿아 있나요?",
         "캠을 어느 방향으로 돌려도 틀이 위아래 띠 사이에 꼭 맞아요. 둥근 세모가 아니라 뾰족한 세모(정삼각형)나 네모라면 어떻게 될까요?"],
    simplify=[
        "세모 캠의 폭 25 mm(틀이 오가는 거리와 같아요), 축이 꼭짓점에 꿰인 것, 한 바퀴에 60도씩 두 번 쉬는 것, 위·아래 막대 하나씩은 모델과 같아요.",
        f"모서리를 둥글게 깎은 반지름은 모델 4.5 mm 를 {RHO:g} mm 로 키웠어요. 축 구멍 둘레 벽을 2 mm 넘게 하려는 거예요. 오가는 거리와 쉬는 각은 둥글림과 상관없어요.",
        f"캠과 띠 사이 틈(위아래 틈을 합한 값)은 모델 0.2 mm 를 {GAP:g} mm 로 키웠어요. 출력이 조금 틀려도 돌아가게 하려는 거예요. 틀 창의 가로 반폭(가운데에서 한쪽 끝까지의 너비)도 30.5 mm 를 {HWIN:g} mm 로 넓혔어요. "
        f"무대를 세우면 틀이 제 무게로 캠에 얹혀서 틈이 있어도 원본과 같이 움직여요. 틀이 안내에 걸려 서 있으면 방향을 바꿀 때 캠이 약 {IDLE_DEG:.0f}도 제자리에서 헛돌고 나서 아래 띠를 밀어 내려요. "
        "그때는 맨 위·맨 아래에서 쉬는 각이 60도보다 조금 길어져요. 틈을 더 좁히면 헛도는 각은 줄지만, 구멍이 작게 나오는 프린터에서 캠이 띠 사이에 낄 수 있어요.",
        f"캠 축 {AX_H} 는 모델보다 2.5 mm 위(모델 87.5 mm, 여기 90 mm)예요. 모델의 안내는 높이 133 mm·42 mm 의 작은 받침인데, 여기서는 구멍 격자에 맞춰 "
        f"높이 140 mm 와 40 mm 에 있는 구멍 줄(위 안내 J13·L13, 아래 안내 J3·L3)의 꼬치 둘로 꽂는 네모 터널로 했어요. 터널은 {G_LEN:g} mm 로 길게 해서 막대가 기울어 끼지 않게 했어요. 막대는 지름 5 mm 둥근 막대 대신 폭 7 mm·두께 6 mm 네모 막대이고, 길이는 38.5 mm 를 {ROD_L:g} mm 로 늘렸어요(언제나 안내를 8 mm 넘게 꿰도록).",
        f"캠 앞에 캠보다 {LIP:g} mm 큰 세모 테를 붙였어요. 틀이 캠에서 앞으로 빠지지 않게 하려는 거예요. 모델에는 없어요. 뒤쪽은 안내 터널이 틀을 앞뒤로 0.3 mm 만 움직이게 잡아요.",
        f"손잡이는 모델에 없어요. 앞 테에 꼬치를 꽂는 구멍을 축에서 {HR:g} mm 떨어진 곳(세모의 대칭선 위)에 냈어요. 캠 속은 뒤쪽이 열린 칸으로 비웠어요.",
    ],
    note="틀은 눕혀서, 캠은 앞 테(넓은 면)를 바닥에 놓아서, 안내는 뒤판에 닿는 면을 바닥에 놓아서 뽑아요. 모두 받침(서포트) 없이 뽑혀요. "
         f"캠과 띠 사이 틈은 위아래 합해 {GAP:g} mm 예요. 그래도 캠이 어느 자리에서 꽉 끼면 캠 가장자리를 사포로 살짝 다듬어요. "
         "틀이 제 무게로 잘 안 내려오면 안내 터널 속과 막대를 사포로 매끄럽게 해요. 채움 20퍼센트 이상, 벽 3겹으로 해요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


def _dist(a, b, search=30.0):
    return float(a.min_gap(b, search))


def _modulus(g):
    g = affinity.translate(g, -g.centroid.x, -g.centroid.y)
    best = 1e9
    for a in range(0, 180, 15):
        r = affinity.rotate(g, a, origin=(0, 0))
        inertia = 0.0
        for p in getattr(r, "geoms", [r]):
            p = orient(p)
            for ring in [p.exterior] + list(p.interiors):
                c = list(ring.coords)
                for (x0, y0), (x1, y1) in zip(c, c[1:]):
                    inertia += (x0 * y1 - x1 * y0) * (y0 * y0 + y0 * y1 + y1 * y1) / 12.0
        best = min(best, inertia / max(abs(r.bounds[1]), abs(r.bounds[3])))
    return best


def handle_stress():
    """손잡이 꼬치 끝을 옆으로 HAND_N 밀 때 구멍 바닥 쪽 반력이 기둥을 구부리는 응력(층 사이). 기둥을 0.5 mm 마다 실제 입체에서 잘라 잼"""
    m = cam_local()
    reac = HAND_N * HANDLE_FREE / HANDLE_DEPTH
    best = None
    d = HANDLE_BOT + 0.3
    while d <= C1 - 0.2:
        sl = K.D.man_slice(m, d)
        g = sl.intersection(circ(COL_R + 0.02, 64, 0.0, HR))
        comp = [q for q in _slices(g) if q.area > 1.0 and Polygon(q.exterior).contains(Point(0.0, HR))]
        if comp:
            q = max(comp, key=lambda t: t.area)
            sig = reac * (d - HANDLE_BOT) / _modulus(q)
            if best is None or sig > best[0]:
                best = (sig, d, q.bounds[2] - q.bounds[0])
        d += 0.5
    return best


def bridge_span(make, dz=0.4, tol=0.45):
    m = make()
    zt = m.bounding_box()[5]
    worst, at = 0.0, 0.0
    prev = None
    z = dz / 2
    while z < zt:
        sl = K.D.man_slice(m, z)
        if prev is not None:
            u = sl.difference(prev.buffer(tol))
            u = u.buffer(-0.05)
            if not u.is_empty and u.area > 0.3:
                lo, hi = 0.0, 40.0
                for _ in range(14):
                    mid = (lo + hi) / 2
                    if u.buffer(-mid).is_empty:
                        hi = mid
                    else:
                        lo = mid
                span = 2 * lo + 2 * tol
                if span > worst:
                    worst, at = span, z
        prev = sl
        z += dz
    return worst, at


def frame_weight_n():
    return frame_local().volume() / 1000.0 * 1.24 * 0.5 * 1e-3 * 9.8


def check():
    rows = []
    ms = motion_stats()
    hg, hw = window_half()
    g1, g2 = ms[("grav", 1)], ms[("grav", -1)]
    p1, p2 = ms[("push", 1)], ms[("push", -1)]
    # 1 자리
    pts = [AX] + [K.hole(h) for ab in GUIDE_HOLES for h in ab]
    names = [K.name_of(*p) for p in pts]
    rows.append(K.row("꼬치 자리가 모두 뒤판 구멍 위(캠 축 K8, 위 안내 J13·L13, 아래 안내 J3·L3), 안내 구멍 둘은 막대 양옆 10 mm 씩",
                      all(names) and names[0] == AX_H and all(abs(abs(K.hole(h)[0] - AX[0]) - GUIDE_DX) < 1e-9 for ab in GUIDE_HOLES for h in ab),
                      f"{', '.join(str(n) for n in names)} (축은 모델에서 {math.hypot(AX[0] - M_AX[0], AX[1] - M_AX[1]):.1f} mm 위, "
                      f"안내는 모델 높이 {M_GUIDE_Y[0]:g}·{M_GUIDE_Y[1]:g} 대신 {GUIDE_Y[0]:g}·{GUIDE_Y[1]:g})"))
    # 2 원본 치수(입체를 잘라 잼)
    p = cam_section()
    rad = np.hypot(p[:, 0], p[:, 1])
    widths = []
    for k in range(0, 360, 3):
        e = cam_extent(float(k))
        widths.append(e[1] - e[0])
    vrt = [math.hypot(*q) for q in ((W * math.cos(math.radians(60)), W * math.sin(math.radians(60))),)]
    ok2 = (abs(rad.max() - (W + RHO)) < 0.02 and max(widths) - min(widths) < 0.02 and abs(np.mean(widths) - (W + 2 * RHO)) < 0.02
           and abs(2 * hg - (W + 2 * RHO + GAP)) < 0.02 and abs(hw - (HWIN + BOW)) < 0.02 and abs(vrt[0] - W) < 1e-9)
    rows.append(K.row("원본과 같은 둥근 세모: 축(꼭짓점)에서 가장 먼 곳 = 폭 25 + 둥글림, 어느 방향으로 재도 폭이 같음(3도마다 120방향), 띠 사이 = 그 폭 + 틈 (만든 입체를 잘라 잼)", ok2,
                      f"축에서 가장 먼 곳 {rad.max():.2f}(= {W:g} + {RHO:g}), 폭 {min(widths):.3f}~{max(widths):.3f}(= {W:g} + 둥글림 둘 {2 * RHO:g}), "
                      f"띠 사이 {2 * hg:.2f}(틈 {2 * hg - np.mean(widths):.2f}), 창 반폭 가운데 {hw:.2f}(모서리 {HWIN:g} + 볼록 {BOW:g}), 꼭짓점 사이 {vrt[0]:g}"))
    # 3 움직임 = 원본
    rows.append(K.row("세운 무대에서 틀 높이가 원본 식(키트 triCamLift)과 같음: 캠을 0.25도마다 한 바퀴 돌려 실제 윤곽의 꼭대기에 틀을 얹어 잼",
                      ms["model_dev"] < 0.02 and abs(g1["stroke"] - W) < 0.02,
                      f"틀 높이 − 원본 높이가 늘 {ms['model_off']:+.2f} mm(어긋남 폭 {ms['model_dev']:.4f}), 오간 거리 {g1['stroke']:.3f} mm(= 폭 {W:g})"))
    exp_dw = 60.0 + 2 * math.degrees(math.acos(1 - TOL / W))
    dw = g1["top"] + g1["bot"] + g2["top"] + g2["bot"]
    rows.append(K.row(f"쉬는 각이 원본과 같음: 맨 위·맨 아래에서 틀이 {TOL:g} mm 안에 서 있는 캠 각이 각각 60도(+ 잴 때 허용으로 생기는 양쪽 {exp_dw / 2 - 30:.1f}도)",
                      len(g1["top"]) == 1 and len(g1["bot"]) == 1 and all(abs(v - exp_dw) < 1.0 for v in dw),
                      f"반시계 위 {g1['top'][0]:.2f}도·아래 {g1['bot'][0]:.2f}도, 시계 위 {g2['top'][0]:.2f}도·아래 {g2['bot'][0]:.2f}도(기대 {exp_dw:.2f}). "
                      f"그래서 한 바퀴의 3분의 1은 쉬고 3분의 2는 움직여요"))
    rows.append(K.row("거꾸로 돌려도, 이어 돌려도 같음: 시계 방향 오간 거리·자리가 같고 세 바퀴째까지 같은 각에서 틀 자리가 같음",
                      abs(g2["stroke"] - g1["stroke"]) < 0.01 and abs(g2["hi"] - g1["hi"]) < 0.01 and max(g1["drift"], g2["drift"], p1["drift"], p2["drift"]) < 0.01,
                      f"시계 {g2['lo']:+.2f}~{g2['hi']:+.2f}, 반시계 {g1['lo']:+.2f}~{g1['hi']:+.2f}, 바퀴마다 어긋남 가장 큼 {max(g1['drift'], g2['drift'], p1['drift'], p2['drift']):.4f} mm"))
    a_tol = math.degrees(math.acos(1 - TOL / W))
    lost = [v + a_tol for v in ((p1["top"][0] - g1["top"][0]), (p1["bot"][0] - g1["bot"][0]), (p2["top"][0] - g2["top"][0]), (p2["bot"][0] - g2["bot"][0]))]
    exp_lost = math.degrees(math.acos(1 - (GAP + TOL) / W))
    rows.append(K.row(f"틈 {GAP:g} mm 의 헛걸음: 틀이 안내에 걸려 무게로 안 내려와도, 캠이 방향을 바꿀 때 약 {IDLE_DEG:.0f}도 더 헛돈 뒤 반대 띠를 밀어 계속 움직임(무게 없이 밀릴 때만 따라가게 해 잼)",
                      all(abs(v - exp_lost) < 0.5 for v in lost) and abs(p1["stroke"] - (W - GAP)) < 0.02 and abs(exp_lost - IDLE_DEG) < 0.2,
                      f"틀이 서 있는 각이 늘어난 양으로 잰 헛도는 각 {min(lost):.2f}~{max(lost):.2f}도(계산 {IDLE_DEG:.2f}), 쉬는 각 {p1['top'][0]:.2f}도, "
                      f"오간 거리 {p1['stroke']:.3f} mm(= {W:g} − 틈 {GAP:g})"))
    # 4 부품 겹침
    st0 = statics()
    worst, where, npair = 0.0, "", 0
    for k in range(0, 24):
        th = 15.0 * k
        f = grav_f(th) + 0.01
        dyn = {"틀": frame_solid(f), "캠": cam_solid(th), "손잡이 꼬치": handle_solid(th)}
        dn = list(dyn)
        for i_, a_ in enumerate(dn):
            others = [(b_, dyn[b_]) for b_ in dn[i_ + 1:] if not (a_ == "캠" and b_ == "손잡이 꼬치")] + [x for x in st0.items() if not (a_ == "캠" and x[0] == "축 꼬치")]
            for b_, m_ in others:
                v = _vol(dyn[a_], m_)
                npair += 1
                if v > worst:
                    worst, where = v, f"{a_}와 {b_}({th:.0f}도)"
    cam_sk = max(_vol(cam_solid(15.0 * k), axis_skewer()) for k in range(0, 24, 4))
    hd_cam = max(_vol(handle_solid(15.0 * k), cam_solid(15.0 * k)) for k in range(0, 24, 4))
    rows.append(K.row(f"부품끼리 겹침 0: 틀·캠·손잡이와 안내·꼬치·고리·뒤판·바닥판, 쌍마다 따로({npair}쌍, 한 바퀴 24자세, 틀은 무게로 얹힌 자리)",
                      worst < 0.01 and cam_sk < 0.01 and hd_cam < 0.01,
                      f"가장 큰 겹침 {worst:.4f} 세제곱 mm {where}, 캠 구멍과 축 꼬치 {cam_sk:.4f}, 손잡이 꼬치와 캠 구멍 {hd_cam:.4f}".rstrip()))
    # 5 꼬치 놀음
    PL = 0.3
    sag = (K.TURN_D - K.SKEWER_D) / 2
    worst_p, where_p, npp, side_min = 0.0, "", 0, 9e9
    sides = frame_ring_plan().intersection(unary_union([box(-99, -HG + 0.01, -HWIN + 0.01, HG - 0.01), box(HWIN - 0.01, -HG + 0.01, 99, HG - 0.01)]))
    for ox, oy in ((PL, PL), (-PL, PL), (PL, -PL - sag), (-PL, -PL - sag)):
        for dxt, dxb in ((PL, PL), (-PL, -PL), (PL, -PL), (-PL, PL)):
            for dyg in (PL, -PL):
                gl_ = [guide_solid(0, dxt, dyg), guide_solid(1, dxb, -dyg)]
                fx = (dxt + dxb) / 2
                for k in range(0, 24, 2):
                    th = 15.0 * k
                    f = grav_f(th, ox, oy) + 0.01
                    fr = frame_solid(f, fx)
                    for nm_, m_ in (("캠", cam_solid(th, ox, oy)), ("위 안내", gl_[0]), ("아래 안내", gl_[1]), ("축 꼬치", axis_skewer(ox, oy))):
                        v = _vol(fr, m_)
                        npp += 1
                        if v > worst_p:
                            worst_p, where_p = v, f"틀과 {nm_}"
                    cp = affinity.translate(affinity.rotate(tri_outline(), th, origin=(0, 0)), ox, oy)
                    side_min = min(side_min, cp.distance(affinity.translate(sides, fx, f)))
    rows.append(K.row("꼬치 자리가 0.3 mm 씩 어긋나고 캠이 축 꼬치 위에 놀음만큼 처져도 걸리지 않음(축 4가지 × 위·아래 안내 가로 4가지 × 세로 2가지, 안내 둘이 반대로 어긋나는 것까지)",
                      worst_p < 0.01 and side_min >= 0.5,
                      f"{npp}쌍 재어 겹친 부피 가장 큼 {worst_p:.4f} 세제곱 mm {where_p}, 캠과 틀 옆벽 사이 가장 가까이 {side_min:.2f} mm"))
    # 6 끼임
    jr, xs = jam_report()
    ok6 = all(v[0] < 0.5 and v[1] < 0.5 for v in jr.values())
    rows.append(K.row("안 끼임(캠이 밀 때): 띠가 평평해서 캠이 미는 힘은 늘 위아래(압력각 0도)지만, 미는 자리가 축에서 옆으로 비켜 틀을 기울이려 해요. "
                      "안내 마찰 0.3·0.5와 캠 마찰 0.3·0.5 모든 짝, 2도마다, 안내 터널 끝 여덟 곳 가운데 두 곳이 닿는 자세로 힘·돌림힘 균형을 풀어 "
                      "막는 마찰이 캠이 미는 힘(위 띠를 올림·아래 띠를 내림)의 0.5배 미만",
                      ok6,
                      f"미는 자리가 축에서 옆으로 가장 멀리 {xs:.1f} mm. " + ", ".join(
                          f"안내 {a:g}·캠 {b:g}: 올림 {v[0]:.2f}, 내림 {v[1]:.2f}" for (a, b), v in jr.items())))
    # 6-2 제 무게로 따라 내려옴. 캠이 띠 위를 옆으로 미끄러지는 마찰(캠 마찰 곱하기 누르는 힘)을 안내가 받아야 해서,
    #     안내를 아무리 길게 해도 막는 마찰은 무게의 (안내 마찰 곱하기 캠 마찰) 나누기 (1 + 그 곱) 보다 작아질 수 없음(바닥값).
    floor = {k: k[0] * k[1] / (1.0 + k[0] * k[1]) for k in jr}
    grav_ok = {k: v[3] and (v[2] < 0.2 or (floor[k] >= 0.2 and v[2] - floor[k] < 0.005)) for k, v in jr.items()}
    rows.append(K.row("제 무게로 따라 내려옴(무게가 막는 마찰의 5배 이상): 마찰이 0.3 인 짝은 모두 5배 넘음. 안내·캠 마찰이 둘 다 0.5 이면 "
                      "캠이 띠 위를 옆으로 미끄러지는 마찰만으로 바닥값 0.2(꼭 5배)가 생겨 안내 모양으로는 더 줄일 수 없어요. 이때 틀이 걸려도 "
                      "캠이 아래 띠를 밀어 내리므로(헛걸음 검사) 움직임은 무게에 기대지 않아요",
                      all(grav_ok.values()) and ok6,
                      ", ".join(f"안내 {a:g}·캠 {b:g}: 막는 마찰이 무게의 {v[2]:.3f}배(바닥값 {floor[(a, b)]:.3f})" for (a, b), v in jr.items())))
    # 7 막대가 늘 안내를 꿰고, 틀은 안내에 안 닿음
    fs = [f for _, f in simulate(1, 3, 0.25, "grav")]
    fmax, fmin = max(fs) + 0.0, min(fs) - sag
    (t0, t1), (b0, b1) = guide_span(0), guide_span(1)
    eng_top = (AX[1] + fmin + HO + ROD_L) - t0
    eng_bot = b1 - (AX[1] + fmax - HO - ROD_L)
    gap_top = t0 - (AX[1] + fmax + HO)
    gap_bot = (AX[1] + fmin - HO) - b1
    base_gap = AX[1] + fmin - HO - ROD_L - K.BASE_TOP
    top_in = AX[1] + fmax + HO + ROD_L
    g_base = b0 - PL - K.BASE_TOP
    g_top = K.BOARD_Y[1] - (t1 + PL)
    rows.append(K.row("막대가 늘 안내 터널을 8 mm 넘게 꿰고, 틀은 안내에서 4 mm 넘게 떨어지고, 아래 막대 끝·아래 안내는 바닥판 위, 위 막대 끝·위 안내는 뒤판 안",
                      eng_top >= 8.0 and eng_bot >= 8.0 and gap_top >= 4.0 and gap_bot >= 4.0 and base_gap >= 2.0 and top_in <= K.BOARD_Y[1]
                      and g_base >= 2.0 and g_top >= 2.0,
                      f"꿰인 길이 위 {eng_top:.1f}·아래 {eng_bot:.1f} mm, 틀과 안내 사이 위 {gap_top:.1f}·아래 {gap_bot:.1f} mm, 아래 막대 끝이 바닥판 위 {base_gap:.1f} mm, "
                      f"위 막대 끝 가장 높이 {top_in:.1f} mm(뒤판 끝 {K.BOARD_Y[1]:g}). 안내 길이 {G_LEN:g} mm: 위 안내 {t0:g}~{t1:g}, 아래 안내 {b0:g}~{b1:g} mm, "
                      f"아래 안내와 바닥판 사이 {g_base:.1f}, 위 안내와 뒤판 위 끝 사이 {g_top:.1f} mm(꼬치 놀음 0.3 넣고)"))
    # 8 틀이 앞뒤로 안 빠짐
    def _depth(g):
        """겹친 곳의 가장 두꺼운 폭(안에 들어가는 가장 큰 원의 지름)"""
        if g.is_empty:
            return 0.0
        lo, hi = 0.0, 10.0
        for _ in range(12):
            mid = (lo + hi) / 2
            if g.buffer(-mid).is_empty:
                hi = mid
            else:
                lo = mid
        return 2 * lo
    ov_min, dep_min = 9e9, 9e9
    lat = (TUN_W - ROD_W) / 2 + 0.3 + sag      # 틀이 캠에 대해 옆으로 비킬 수 있는 양(터널 놀음 + 안내 꼬치 + 캠 꼬치)
    for k in range(0, 72):
        th = 5.0 * k
        lp = affinity.rotate(lip_plan(), th, origin=(0, 0))
        for f in (grav_f(th), grav_f(th) + GAP):     # 무게로 얹힘 / 틀이 걸려 아래 띠가 캠에 닿음
            for dx in (-lat, 0.0, lat):
                fr = affinity.translate(frame_ring_plan(), dx, f)
                for sgn in (1, -1):
                    half = box(-99, 0.0, 99, 99) if sgn > 0 else box(-99, -99, 99, 0.0)
                    ov = lp.intersection(fr).intersection(affinity.translate(half, 0.0, f))
                    ov_min = min(ov_min, ov.area)
                    dep_min = min(dep_min, _depth(ov))
    f0 = grav_f(30.0)
    fr_f, fr_b = frame_solid(f0, 0.0, 1.0), frame_solid(f0, 0.0, -1.0)
    cs = cam_solid(30.0)
    gl2 = [guide_solid(0), guide_solid(1)]
    blocked_f = _vol(fr_f, cs) > 1.0 and min(_vol(fr_f, g_) for g_ in gl2) > 1.0
    blocked_b = min(_vol(fr_b, g_) for g_ in gl2) > 1.0
    free_ok = all(_vol(frame_solid(f0 + 0.01, 0.0, dd), m_) < 0.01 for dd in (-0.29, 0.29) for m_ in [cs] + gl2)
    rows.append(K.row("틀이 앞뒤로 빠지지 않음: 캠 앞 테가 위·아래 띠를 늘 2 mm 넘게 덮고(틀이 무게로 얹혔을 때와 틈만큼 떠 있을 때, 옆으로 놀음만큼 비켰을 때), "
                      "안내 터널이 앞뒤 0.3 mm 만 놀게 잡음(앞으로 1 mm 밀면 앞 테·터널에, 뒤로 1 mm 밀면 터널에 막힘)",
                      blocked_f and blocked_b and free_ok and dep_min >= 2.0 and C1 - F1 >= 0.3,
                      f"앞 테가 위 띠·아래 띠 하나를 덮는 폭 가장 좁을 때 {dep_min:.2f} mm, 넓이 {ov_min:.0f} 제곱 mm(5도마다 72자세 × 높이 2 × 옆 {lat:.1f} 비킴 3), "
                      f"틀 앞면과 앞 테 사이 {C1 - F1:.1f} mm, 터널 놀음 앞뒤 0.3 mm"))
    # 9 앞뒤 쌓기
    cb = cam_solid(0.0).bounding_box()
    rg = axis_ring().bounding_box()
    rows.append(K.row("앞뒤 쌓기: 캠 뒤 돋을이 뒤판에 닿고, 캠 몸통이 틀 두께를 앞뒤로 덮고, 틀과 터널이 같은 높이, 앞 고리는 캠 앞면에서 0.4 mm 띄우고 꼬치 앞끝보다 안쪽",
                      abs(cb[2]) < 1e-6 and C0 <= F0 - 0.4 and C1 >= F1 + 0.4 and abs((TUN_D0 + TUN_D1) / 2 - (F0 + F1) / 2) < 1e-9
                      and abs(rg[2] - cb[5] - RING_GAP) < 1e-6 and rg[5] <= SK_FRONT - 0.5 and G_RING_D0 + RING_T <= SK_FRONT - 0.5,
                      f"캠 {cb[2]:g}~{cb[5]:g}(몸통 {C0:g}~{C1:g}, 앞 테 {C1:g}~{D_FR:g}), 틀 {F0:g}~{F1:g}, 터널 {TUN_D0:g}~{TUN_D1:g}, "
                      f"앞 고리 {rg[2]:g}~{rg[5]:g}, 안내 고리 {G_RING_D0:g}~{G_RING_D0 + RING_T:g}, 꼬치 앞끝 {SK_FRONT:g}"))
    # 10 손잡이
    hg_, hf_, hb_ = 9e9, 9e9, 9e9
    tip = D_FR + HANDLE_FREE
    others = [board_slab(), base_slab(), axis_ring(), axis_skewer()] + gl2 + guide_rings(0) + guide_rings(1) + guide_skewers(0) + guide_skewers(1)
    for k in range(0, 36):
        th = 10.0 * k
        hx, hy = handle_pos(th)
        finger = mf.Manifold.cylinder(FINGER_LEN, FINGER_D / 2, FINGER_D / 2, 48).translate((hx, hy, tip - FINGER_LEN))
        free = _sk(hx, hy, D_FR, tip)
        fr = frame_solid(grav_f(th))
        for o in [fr] + others:
            hg_ = min(hg_, _dist(finger, o, 30.0))
            hf_ = min(hf_, _dist(free, o, 30.0))
        hb_ = min(hb_, hy - K.BASE_TOP)
    rows.append(K.row("손잡이: 축에서 18 mm 이상, 구멍 깊이 8 mm 이상(막힌 끝 2 mm 이상), 꼬치 끝은 뒤판에서 60 mm 이내, 손가락(지름 16 mm 원기둥이 꼬치 끝 15 mm 를 감쌈)이 틀·안내·고리·꼬치·뒤판·바닥판에서 12 mm 이상(36자세)",
                      HR >= 18.0 and HANDLE_DEPTH >= 8.0 and HANDLE_BOT - D_COL >= 2.0 and tip <= 60.0 and hg_ >= 12.0 and hf_ >= 3.0 and hb_ >= 12.0,
                      f"구멍이 축에서 {HR:g} mm, 깊이 {HANDLE_DEPTH:g}(막힌 끝 {HANDLE_BOT - D_COL:.1f}), 꼬치 끝 뒤판에서 {tip:g} mm, 손가락 원기둥은 가장 가까운 부품에서 {hg_:.1f} mm, "
                      f"앞으로 나온 꼬치 전체는 {hf_:.1f} mm 이상 떨어짐(앞 테 앞면 {D_FR:g}, 고리 끝 {AX_RING_D0 + RING_T:g}), 바닥판 위 {hb_:.0f} mm"))
    # 11 손 힘
    w_n = frame_weight_n()
    up_max = max(v[0] for v in jr.values())
    n_up = w_n / max(1e-6, 1.0 - up_max)
    torque = n_up * (xs + max(MU_LIST) * (W + RHO))
    rows.append(K.row("손 힘이 작음: 틀을 들어 올리는 데 드는 손잡이 힘(틀 무게, 안내 마찰, 캠 마찰 0.5 를 넣어 가장 불리하게)",
                      torque / HR < 1.0,
                      f"틀 무게 약 {w_n:.2f} 뉴턴(1 뉴턴은 100 g 짜리 물건 무게쯤), 캠이 미는 힘 가장 커도 {n_up:.2f} 뉴턴, 손잡이에서 {torque / HR:.2f} 뉴턴이면 돼요"))
    # 12 조립 경로
    sk_ax = axis_skewer()
    th_a = 0.0
    f_a = grav_f(th_a) + 0.01
    ca, fa = cam_solid(th_a), frame_solid(f_a)
    q1 = max(_vol(frame_solid(f_a, 0.0, -s_), ca) for s_ in (0.0, 3.0, 6.0, 10.0, 20.0, 30.0))
    q2 = 0.0
    for dz in (60.0, 45.0, 30.0, 20.0, 10.0, 5.0, 0.0):
        q2 = max(q2, _vol(ca.translate((0, 0, dz)), sk_ax), _vol(fa.translate((0, 0, dz)), sk_ax), _vol(fa.translate((0, 0, dz)), ca.translate((0, 0, dz))))
    q3 = 0.0
    for s_ in np.linspace(0.0, 1.0, 21):
        gt = guide_solid(0, 0.0, 45.0 * (1 - s_))
        gb = guide_solid(1, 0.0, -B_SLIDE * (1 - s_))
        for g_ in (gt, gb):
            q3 = max(q3, _vol(g_, fa), _vol(g_, ca), _vol(g_, sk_ax), _vol(g_, base_slab()))
    q4 = 0.0
    for i in range(2):
        for s_ in guide_skewers(i):
            for dz in (40.0, 25.0, 10.0, 0.0):
                q4 = max(q4, _vol(s_.translate((0, 0, dz)), guide_solid(i)), _vol(s_.translate((0, 0, dz)), fa))
    q5 = max(_vol(axis_ring().translate((0, 0, dz)), m_) for dz in (30.0, 15.0, 0.0) for m_ in (sk_ax, ca, fa))
    q6 = max(_vol(handle_solid(th_a).translate((0, 0, dz)), m_) for dz in (30.0, 20.0, 10.0, 0.0) for m_ in (ca, fa, axis_ring()))
    qmax = max(q1, q2, q3, q4, q5, q6)
    tip_lo = AX[1] + f_a - HO - ROD_L                  # 틀이 맨 위일 때 아래 막대 끝
    tip_hi = AX[1] + f_a + HO + ROD_L
    (t0_, _), (b0_, b1_) = guide_span(0), guide_span(1)
    st_room = (tip_lo - (b1_ - B_SLIDE), (b0_ - B_SLIDE) - K.BASE_TOP, (t0_ + 45.0) - tip_hi)
    rows.append(K.row("조립 순서가 입체 경로로 됨: ① 틀을 캠에 뒤에서 씌움 ② 둘을 함께 꼬치에 끼움 ③ 위 안내를 위에서, 아래 안내를 아래에서(틀이 맨 위일 때) 막대에 끼움 ④ 안내 꼬치 ⑤ 앞 고리 ⑥ 손잡이",
                      qmax < 0.01 and min(st_room) >= 0.5,
                      f"경로를 따라 겹친 부피 가장 큼 {qmax:.4f} 세제곱 mm (씌우기 {q1:.3f}, 꼬치에 끼우기 {q2:.3f}, 안내 밀기 {q3:.3f}, 안내 꼬치 {q4:.3f}, 고리 {q5:.3f}, 손잡이 {q6:.3f}). "
                      f"아래 안내는 막대 끝보다 {st_room[0]:.1f} mm 아래, 바닥판보다 {st_room[1]:.1f} mm 위에서 밀어 올리기 시작해요(위 안내는 막대 끝보다 {st_room[2]:.0f} mm 위에서)"))
    # 13 살 두께
    body_h = cam_body_plan().difference(unary_union([K.turn_hole(0.0, 0.0), K.fit_hole(0.0, HR)]))
    walls = {"틀 옆 테": K.min_wall(frame_plan()), "틀 두께": F1 - F0, "막대 폭": ROD_W, "막대 두께": ROD_T, "캠 몸통(구멍·칸 사이)": K.min_wall(body_h),
             "축 구멍~캠 가장자리": RHO - K.TURN_D / 2, "뒤 돋을": HUB_R - K.TURN_D / 2, "손잡이 기둥": COL_R - K.FIT_D / 2, "앞 테": LIP_T,
             "손잡이 구멍 막힌 끝": HANDLE_BOT - D_COL, "안내: 터널 아래": TUN_D0, "안내: 터널 위": G_H - TUN_D1,
             "안내: 터널~꼬치 구멍": GUIDE_DX - TUN_W / 2 - K.FIT_D / 2, "안내: 구멍~옆 끝": G_HX - GUIDE_DX - K.FIT_D / 2, "안내: 구멍~틀 쪽 끝": G_IN - K.FIT_D / 2}
    rows.append(K.row("살 두께 2 mm 이상(틀 테·막대, 캠 가장자리·통·기둥·앞 테·손잡이 구멍 끝, 안내 벽)", min(walls.values()) >= 2.0 - 1e-9,
                      ", ".join(f"{k} {v:.1f}" for k, v in walls.items()) + " mm"))
    # 14 STL·출력판·받침
    wt = {p_["file"]: _watertight(p_["make"]()) for p_ in PARTS}
    sizes = {}
    for p_ in PARTS:
        bb = p_["make"]().bounding_box()
        sizes[p_["file"]] = (max(bb[3] - bb[0], bb[4] - bb[1]), bb[2])
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄), 256 mm 출력판 안, 바닥 높이 0", all(wt.values()) and all(v[0] <= K.BED - 6 and abs(v[1]) < 1e-6 for v in sizes.values()),
                      ", ".join(f"{k.replace('091-', '').replace('.stl', '')} {'예' if v else '아니오'}({sizes[k][0]:.0f} mm)" for k, v in wt.items())))
    br = {p_["file"]: bridge_span(p_["make"]) for p_ in PARTS}
    rows.append(K.row("받침 없이 뽑힘: 층마다 아래 층 밖으로 나온 부분(공중에 걸친 다리)의 가장 넓은 폭이 10 mm 이하(입체를 0.4 mm 마다 잘라 잼)",
                      all(v[0] <= 10.0 for v in br.values()),
                      ", ".join(f"{k.replace('091-', '').replace('.stl', '')} {v[0]:.1f} mm(뽑는 높이 {v[1]:.1f})" for k, v in br.items())
                      + f" — 안내 터널 천장({TUN_W:g} mm 폭)과 손잡이 구멍 막힌 끝이 다리예요"))
    hs_ = handle_stress()
    rows.append(K.row("손잡이 기둥 굵기: 손잡이 끝을 옆으로 10 뉴턴(1 킬로그램짜리 물건 무게쯤)으로 밀어도 층 사이가 안 갈라짐(층 사이 1 제곱밀리미터에 걸리는 힘이 12 뉴턴 미만)", hs_ is not None and hs_[0] < 12.0,
                      f"손잡이를 옆으로 {HAND_N:g} 뉴턴 밀면 구멍 바닥 쪽 힘 {HAND_N * HANDLE_FREE / HANDLE_DEPTH:.0f} 뉴턴, 층 사이 1 제곱밀리미터에 걸리는 힘이 가장 센 곳에서 {hs_[0]:.2f} 뉴턴"
                      f"(뒤판에서 {hs_[1]:.1f} mm, 단면 폭 {hs_[2]:.1f} mm)" if hs_ else "단면을 못 찾음"))
    # 15 꼬치
    lens_ok = all(s_["len"] % 5 == 0 for s_ in SKEWERS)
    rows.append(K.row("꼬치 길이 5 mm 단위, 뒤판에서 앞으로 내민 길이 60 mm 이내(축·안내 꼬치 17 mm, 손잡이 끝 44 mm)",
                      lens_ok and max(SK_FRONT, tip) <= 60.0 and AX_SK >= K.BOARD_T + SK_FRONT,
                      f"축 꼬치 {AX_SK} mm(앞 {SK_FRONT:g}), 안내 꼬치 25 mm 넷, 손잡이 {HANDLE_SK} mm(구멍 속 {HANDLE_DEPTH:g}, 앞으로 {HANDLE_FREE:g})"))
    # 16 글
    bad = [s for s in ("→", "↔", "×", "÷", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤") if any(s in t for t in [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"])]
    rows.append(K.row("학생 글에 화살표·곱셈·지름 기호·세제곱·퍼센트 같은 기호가 없음", not bad, "없음" if not bad else f"있음: {bad}"))
    return rows


# ═════════════════ 그림 ═════════════════
C_CAM = ("#cfe5ff", "#1d4ed8")
C_GUIDE = ("#d3f0da", "#15803d")
C_SK = ("#d9b47a", "#6b4f2a")
C_RING = ("#dbe3ec", "#64748b")


def cam2d(theta, lip=False):
    g = lip_plan() if lip else tri_outline()
    return affinity.translate(affinity.rotate(g, theta, origin=(0, 0)), *AX)


def frame2d(f):
    return affinity.translate(frame_plan(), AX[0], AX[1] + f)


def guide2d(i):
    g = guide_plan() if i == 0 else affinity.rotate(guide_plan(), 180.0, origin=(0, 0))
    return affinity.translate(g, AX[0], GUIDE_Y[i])


def ring2d(x, y):
    return circ(K.RING_OD / 2, 48, x, y).difference(circ(K.RING_D / 2, 32, x, y))


def side_sec(m):
    """x = 0(가운데 세로줄)에서 자른 모습: 가로 = 앞뒤 d(오른쪽이 앞), 세로 = y"""
    return K.D.man_slice(m.rotate((0.0, 90.0, 0.0)), 0.0)


def draw():
    out = []
    f = K.Fig(1000, 1060)
    sc = 3.1
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 가운데를 세로로 자른 모습(오른쪽)", "h", "start", px=True)
    oy = 60 + 178.0 * sc
    f.at(410, oy, sc)
    f.board(cols=("D", "R"), rows=(1, 15))
    ff = grav_f(TH_FIG)
    for fe in (grav_f(0.0), grav_f(180.0)):
        f.path(affinity.translate(bowed(HWIN + SIDE, HO, BOW), AX[0], AX[1] + fe), "none", "#d97706", 1.0, 1.0, "5 3")
    f.printed(frame2d(ff), 0.93)
    for i in range(2):
        f.path(guide2d(i), C_GUIDE[0], C_GUIDE[1], 1.2, 0.8)
        f.path(box(-TUN_W / 2, guide_span(i)[0], TUN_W / 2, guide_span(i)[1]), "none", C_GUIDE[1], 0.9, 1.0, "3 2")
    f.path(cam2d(TH_FIG, True), C_CAM[0], C_CAM[1], 1.0, 0.55)
    f.path(cam2d(TH_FIG), "none", C_CAM[1], 1.0, 1.0, "3 2")
    f.path(circ(HR, 128, *AX), "none", "#94a3b8", 0.8, 1.0, "2 3")
    hx, hy = handle_pos(TH_FIG)
    f.path(circ(K.SKEWER_D / 2 + 0.3, 32, hx, hy), C_SK[0], C_SK[1], 1.2)
    f.path(ring2d(*AX), C_RING[0], C_RING[1], 1.0)
    for ab in GUIDE_HOLES:
        for h in ab:
            f.path(ring2d(*K.hole(h)), C_RING[0], C_RING[1], 1.0)
    f.skewer_end(*AX, name=AX_H, dy=-11.0)
    for ab in GUIDE_HOLES:
        for h in ab:
            p = K.hole(h)
            f.skewer_end(p[0], p[1], name=h, dy=(8.5 if p[1] > AX[1] else -11.5))
    f.arc_arrow(AX[0], AX[1], 9.0, -60, 200)
    f.label(-28.0, AX[1] + 20.0, -92, 120, "삼각 편심", "end")
    f.label(hx, hy, -92, 106, "손잡이 꼬치", "end")
    f.label(-HWIN - SIDE / 2 - 1, AX[1] + ff - 10.0, -92, 70, "네모 틀", "end")
    f.label(-G_HX + 1, GUIDE_Y[0] + 3.0, -92, 150, "위 안내", "end")
    f.label(-G_HX + 1, GUIDE_Y[1] - 3.0, -92, 30, "아래 안내", "end")
    f.label(2.0, AX[1] + ff + HO + 4, 84, 155, "위 막대", "start")
    f.label(2.0, AX[1] + ff - HO - 20, 84, 25, "아래 막대", "start")
    ytop = AX[1] + grav_f(0.0) + HO
    ybot = AX[1] + grav_f(180.0) + HO
    f.line(84, ybot, 84, ytop, "dim", True, True)
    f.text(86, (ytop + ybot) / 2 + 2, f"{W:g} mm", "s", "start")
    f.text(86, (ytop + ybot) / 2 - 3, "오가요", "s", "start")
    # 옆 자름면
    s2 = 3.1
    f.at(790, oy, s2)
    d0 = -K.BOARD_T
    f.text(735, 60, "가운데 세로줄에서 자른 모습", "t", "start", px=True)
    f.text(735, 78, "(왼쪽이 뒤판, 오른쪽이 앞)", "s", "start", px=True)
    f.path(box(d0, 15.0, 0.0, 172.0), "#e8d3b0", "#9a7b4f", 1.0)
    th0 = 0.0
    f0 = grav_f(th0)
    for g_ in _slices(side_sec(guide_solid(0))) + _slices(side_sec(guide_solid(1))):
        f.path(g_, C_GUIDE[0], C_GUIDE[1], 1.0, 0.95)
    for g_ in _slices(side_sec(frame_solid(f0))):
        f.printed(g_, 0.95)
    for g_ in _slices(side_sec(cam_solid(th0))):
        f.path(g_, C_CAM[0], C_CAM[1], 1.0, 0.95)
    f.path(side_sec(handle_solid(th0)), C_SK[0], C_SK[1], 1.0)
    f.path(box(-SK_BACK, AX[1] - K.SKEWER_D / 2, SK_FRONT, AX[1] + K.SKEWER_D / 2), C_SK[0], C_SK[1], 1.0)
    f.path(side_sec(axis_ring()), C_RING[0], C_RING[1], 1.0)
    f.label(-3.0, 30.0, 15, 22, "뒤판", "start", "s")
    f.label(D_FR - 1, AX[1] + HR + 8, 30, 140, "캠 앞 테", "start", "s")
    f.label((F0 + F1) / 2, AX[1] + f0 + HG + 4, 30, 128, "틀 위 띠", "start", "s")
    f.label(D_FR + 20, AX[1] + HR, 30, 105, "손잡이 꼬치", "start", "s")
    f.label(G_H - 1, GUIDE_Y[0] + 3, 30, 152, "안내 터널", "start", "s")
    f.label(SK_FRONT - 1, AX[1], 30, 80, "축 꼬치·고리", "start", "s")
    f.label((F0 + F1) / 2, AX[1] + f0 - HG - 4, 30, 64, "틀 아래 띠", "start", "s")
    f.label(2.0, AX[1] - 2, 20, 50, "캠 뒤 돋을", "start", "s")
    y_note = oy + 20
    K.notes(f, y_note, [
        "주황 빗금 = 네모 틀(위·아래 막대 포함), 파랑 = 삼각 편심(앞 테. 점선이 틀에 닿는 캠 몸통), 초록 = 안내, 회색 동그라미 = 멈춤 고리, 갈색 = 꼬치.",
        f"갈색 동그라미 = 꼬치 끝(파란 글자 = 꽂는 구멍): 캠 축 {AX_H}(25 mm), 안내 꼬치 {', '.join(h for ab in GUIDE_HOLES for h in ab)}(25 mm 넷), 손잡이 꼬치(40 mm, 앞 테의 구멍).",
        "점선 주황 = 틀이 맨 위·맨 아래에 간 자리. 점선 동그라미 = 손잡이가 도는 길(축에서 20 mm). 그림은 캠이 55도 돌아 틀이 내려가는 중이에요.",
        "한 바퀴: 맨 위에서 60도 쉬고, 120도 동안 내려가고, 맨 아래에서 60도 쉬고, 120도 동안 올라가요. 틀은 제 무게로 윗 띠가 캠에 얹혀 있어요.",
    ], x=20)
    f.h = y_note + 4 * 18 + 20
    out.append(f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림"))
    out.append(draw_parts())
    out.append(draw_steps())
    return out


def draw_parts():
    f = K.Fig(940, 1000)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(모두 {sum(p['count'] for p in PARTS)}개)와 꼬치 자르기 표", "h", "start", px=True)
    # ① 틀
    s1 = 2.4
    f.text(20, 58, "① 네모 틀 1개 (납작하게 눕혀 뽑아요)", "t", "start", px=True)
    yt = HO + ROD_L
    f.at(200, 90 + s1 * yt, s1)
    f.printed(frame_plan(), 0.95)
    f.dimension(-HWIN, 0.0, HWIN, 0.0, f"창 폭 {2 * HWIN:g}", (0, -5))
    f.line(HWIN + SIDE + BOW + 6, -HG, HWIN + SIDE + BOW + 6, HG, "dim", True, True)
    f.text(HWIN + SIDE + BOW + 8, -1.0, f"띠 사이 {2 * HG:.1f}", "s", "start")
    f.line(-HWIN - SIDE - BOW - 6, -yt, -HWIN - SIDE - BOW - 6, yt, "dim", True, True)
    f.text(-HWIN - SIDE - BOW - 8, -1.0, f"전체 {2 * yt:.1f}", "s", "end")
    f.label(ROD_W / 2, HO + ROD_L * 0.6, 22, HO + ROD_L * 0.6, f"막대 폭 {ROD_W:g}, 길이 {ROD_L:g}", "start", "s")
    f.label(0.0, HG + BAR / 2, 24, HG + BAR + 6, f"위 띠 두께 {BAR:g}", "start", "s")
    f.label(HWIN + SIDE / 2, -HG, HWIN + 4, -HO - 10, f"옆 테 {SIDE:g}", "start", "s")
    f.text(200, 90 + 2 * s1 * yt + 26, f"두께 {F1 - F0:g} mm. 창은 앞뒤로 뚫려 있어요", "s", px=True)
    # ② 캠(뽑는 자세를 위에서 = 뒤쪽이 보임)
    s2 = 3.6
    f.text(470, 58, "② 삼각 편심 1개 (뒤에서 본 모습: 뒤쪽 칸이 보여요)", "t", "start", px=True)
    f.at(660, 100 + s2 * (W + RHO + LIP) + 6, s2)
    f.path(lip_plan(), "#e6f1ff", C_CAM[1], 0.9, 1.0, "4 3")
    f.path(cam_body_plan(), C_CAM[0], C_CAM[1], 1.2)
    f.path(circ(HUB_R, 64), "none", C_CAM[1], 0.9, 1.0, "2 2")
    f.path(circ(K.TURN_D / 2, 48), "#ffffff", C_CAM[1], 1.0)
    f.path(circ(K.FIT_D / 2, 48, 0.0, HR), "#ffffff", C_CAM[1], 1.0)
    vx = W * math.cos(math.radians(60))
    vy = W * math.sin(math.radians(60))
    f.line(-vx, vy, -vx, W + RHO + LIP + 4, "dim")
    f.line(vx, vy, vx, W + RHO + LIP + 4, "dim")
    f.dimension(-vx, W + RHO + LIP + 3, vx, W + RHO + LIP + 3, f"꼭짓점 사이 {W:g}", (0, -5))
    f.line(-W - RHO - LIP - 4, -RHO, -W - RHO - LIP - 4, W + RHO, "dim", True, True)
    f.text(-W - RHO - LIP - 6, (W) / 2 - 2, f"폭 {W + 2 * RHO:g}", "s", "end")
    f.label(0.0, -K.TURN_D / 2, 22, -RHO - 4, f"축 구멍 지름 {K.TURN_D:g}(꼭짓점)", "start", "s")
    f.label(0.0, HR - K.FIT_D / 2, 26, 12.0, f"손잡이 구멍(축에서 {HR:g})", "start", "s")
    f.label(-vx - RHO * 0.7, vy + RHO * 0.7, -W - 8, W + RHO + LIP + 4, f"앞 테(캠보다 {LIP:g} 큼)", "end", "s")
    f.label(vx * 0.75, 6.5, 30, 3.0, f"가장자리 살 {RIM_W:g}", "start", "s")
    f.text(660, 100 + s2 * (W + RHO + LIP) + 6 + s2 * (RHO + LIP) + 52, f"높이 {D_FR:g} = 뒤 돋을 {C0:g} + 몸통 {C1 - C0:g} + 앞 테 {LIP_T:g}", "s", px=True)
    # ③ 캠 옆 자름면
    y3 = 480
    f.text(470, y3, "③ 캠을 대칭선에서 자른 모습(오른쪽이 앞)", "t", "start", px=True)
    s3 = 3.6
    f.at(560, y3 + 40 + s3 * (W + RHO + LIP), s3)
    for g_ in _slices(side_sec(cam_local())):
        f.path(g_, C_CAM[0], C_CAM[1], 1.0)
    f.label(D_FR - 1.0, HR + 5, 22, HR + 9, f"손잡이 구멍 깊이 {HANDLE_DEPTH:g}", "start", "s")
    f.label(D_FR - LIP_T / 2, -RHO - LIP + 1, 22, -8, f"앞 테 두께 {LIP_T:g}", "start", "s")
    f.label(1.0, -2.0, -8, -10, "뒤 돋을", "end", "s")
    f.label(2.0, 0.0, 22, 2.0, "축 구멍", "start", "s")
    # ④ 안내
    f.text(20, y3, "④ 안내 2개 (뒤판에 닿는 면이 바닥)", "t", "start", px=True)
    s4 = 4.4
    f.at(130, y3 + 45 + s4 * G_OUT, s4)
    f.path(guide_plan(), C_GUIDE[0], C_GUIDE[1], 1.2)
    f.path(box(-TUN_W / 2, -G_IN, TUN_W / 2, G_OUT), "none", C_GUIDE[1], 0.9, 1.0, "3 2")
    f.dimension(-G_HX, -G_IN - 3, G_HX, -G_IN - 3, f"{2 * G_HX:g}", (0, 13))
    f.line(-G_HX - 3, -G_IN, -G_HX - 3, G_OUT, "dim", True, True)
    f.text(-G_HX - 4.5, (G_OUT - G_IN) / 2 - 1.0, f"{G_LEN:g}", "s", "end")
    f.text(130, y3 + 45 + s4 * G_LEN + 40, f"높이 {G_H:g}, 꼬치 구멍 둘(간격 {2 * GUIDE_DX:g})은 틀 쪽 끝 가까이", "s", px=True)
    # ⑤ 안내 자름면
    f.text(260, y3, "⑤ 안내를 가로로 자른 모습", "t", "start", px=True)
    s5 = 5.5
    f.at(340, y3 + 40 + s5 * G_H, s5)
    sec = K.D.man_slice(guide_local().rotate((-90.0, 0.0, 0.0)), 0.0)
    for g_ in _slices(sec):
        f.path(g_, C_GUIDE[0], C_GUIDE[1], 1.2)
    f.path(box(-ROD_W / 2, F0, ROD_W / 2, F1), "#fde7c8", "#d97706", 0.9, 0.85)
    f.text(340, y3 + 40 + s5 * G_H + 24, f"주황 = 막대(틈 앞뒤 한쪽 0.3, 옆 한쪽 {(TUN_W - ROD_W) / 2:.1f})", "s", px=True)
    # 꼬치 표
    x0, y0 = 30, 790
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 30 + 40 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개" + (f": {', '.join(sk['at'])} 구멍" if sk["at"] else ": 캠 앞 테의 작은 구멍"), "t", "start", px=True)
        f.text(x0 + 8, yy + 17, sk["use"], "s", "start", px=True)
    x1 = 520
    f.text(x1, y0 + 30, f"멈춤 고리(공용) 얇은 것 2 mm: {RINGS[2]}개(캠 앞 1, 안내 꼬치 끝 4)", "t", "start", px=True)
    f.text(x1, y0 + 52, f"두꺼운 것 4 mm: {RINGS[4]}개. 더 살 것: 없음.", "t", "start", px=True)
    f.text(x1, y0 + 74, f"모두 256 mm 출력판 안에 들어가요(가장 긴 틀 {2 * (HO + ROD_L):.0f} mm).", "s", "start", px=True)
    f.h = y0 + 30 + 40 * len(SKEWERS) + 24
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    ff = grav_f(TH_FIG)
    fr = frame2d(ff)
    lip = cam2d(TH_FIG, True)
    fr_vis = fr.difference(lip)
    lip_top = cam2d(0.0, True)                       # 틀이 맨 위(캠 대칭선이 위)일 때
    fr_top = frame2d(grav_f(0.0)).difference(lip_top)
    ring_g = ring2d(*AX)
    hx, hy = handle_pos(TH_FIG)
    hd = circ(K.SKEWER_D / 2 + 0.6, 32, hx, hy)
    gt, gb = guide2d(0), guide2d(1)
    gsk = [h for ab in GUIDE_HOLES for h in ab]
    rgs = lambda i: [ring2d(*K.hole(h)) for h in GUIDE_HOLES[i]]
    st_title = "꼬치 옆모습(왼쪽이 뒤판, 오른쪽이 앞)"
    base_stack = [("뒤판", K.BOARD_T, "board")]
    steps = [
        dict(cap="꼬치를 표대로 잘라요(25 mm 5개, 40 mm 1개). 무대를 세워 놓아요.", text=[(0.0, 100.0, "뒤판이 앞을 봐요")]),
        dict(cap=f"{AX_H} 구멍에 25 mm 꼬치를 꽂아요. 앞으로 17 mm 나와요.", sk=[AX_H], stack=base_stack + [("꼬치 앞으로 17", SK_FRONT, "gap")], stack_title=st_title),
        dict(cap="캠 위로 틀의 창을 씌우고(앞 테가 틀을 막아요), 둘을 함께 꼬치에 끼워 뒤판까지 밀어요.",
             new=[fr_vis, lip], sk_old=[AX_H], text=[(-22, AX[1] + ff + HG + 2.5, "틀"), (12, AX[1] - 22, "캠")],
             stack=base_stack + [("캠", D_FR, "new")], stack_title=st_title),
        dict(cap="꼬치 앞끝에 얇은 고리 1개를 끼워요. 캠이 가볍게 돌아야 해요.", new=[ring_g], old=[fr_vis, lip], sk_old=[AX_H],
             stack=base_stack + [("캠", D_FR, "old"), ("", RING_GAP, "gap"), ("고리2", RING_T, "ring")], stack_title=st_title),
        dict(cap=f"위 막대에 안내를 위에서 끼워 {GUIDE_HOLES[0][0]}·{GUIDE_HOLES[0][1]} 에 맞추고, 25 mm 꼬치 둘과 얇은 고리 둘을 끼워요.",
             new=[gt] + rgs(0), old=[fr_vis, lip, ring_g], sk=list(GUIDE_HOLES[0]), sk_old=[AX_H],
             arrows=[(-30, 165, -30, 147)],
             stack=base_stack + [("안내", G_H, "new"), ("", RING_GAP, "gap"), ("고리2", RING_T, "ring")], stack_title=st_title),
        dict(cap=f"캠을 돌려 틀을 맨 위로 올리고, 아래 막대에 안내를 아래에서 끼워 {GUIDE_HOLES[1][0]}·{GUIDE_HOLES[1][1]} 에 맞춰요. 꼬치 둘, 고리 둘도요.",
             new=[gb] + rgs(1), old=[fr_top, lip_top, ring_g, gt] + rgs(0), sk=list(GUIDE_HOLES[1]), sk_old=[AX_H] + list(GUIDE_HOLES[0]),
             arrows=[(-30, 18, -30, 34)],
             stack=base_stack + [("안내", G_H, "new"), ("", RING_GAP, "gap"), ("고리2", RING_T, "ring")], stack_title=st_title),
        dict(cap="40 mm 꼬치를 캠 앞 테의 작은 구멍에 바닥에 닿을 때까지 꽂아요(10 mm 가 들어가요). 손잡이예요.", new=[hd],
             old=[fr_vis, lip, ring_g, gt, gb] + rgs(0) + rgs(1), sk_old=[AX_H] + gsk),
        dict(cap="손잡이를 돌려요. 틀이 오르내리다 맨 위·맨 아래에서 쉬어요. 반대로도 돌려 봐요.",
             old=[fr_vis, lip, ring_g, gt, gb, hd] + rgs(0) + rgs(1), sk_old=[AX_H] + gsk,
             spin=[(AX[0], AX[1], 38.0, 120, 200)], arrows=[(48, AX[1] - 12, 48, AX[1] + 12), (56, AX[1] + 12, 56, AX[1] - 12)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("E", "Q"), rows=(1, 15), turn=0, per_row=4, pw=230,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


# ═════════════════ 입체 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    th3 = 0.0                                        # 틀이 맨 위(아래 안내를 끼우는 자세)
    ff = grav_f(th3)
    sk = lambda h: dict(kind="skewer", len=25, at=h, solid=_sk(*K.hole(h), -SK_BACK, SK_FRONT))
    rg = lambda h: dict(kind="ring", t=2, solid=_ring(*K.hole(h), G_RING_D0))
    return dict(
        turn=0,
        view=dict(az=-32, el=16, zoom=1.15),
        steps=[
            dict(text="무대는 세워서 써요. 뒤판이 앞을 보고 바닥판이 아래에 깔려 있어요. "
                      "꼬치를 표대로 잘라요: 25 mm 5개, 40 mm 1개예요.", add=[]),
            dict(text=f"25 mm 꼬치를 뒤에서 {AX_H} 구멍에 꼭 끼워요. 앞으로 17 mm 나오고 뒤로 2 mm 남아요. 캠의 축이 돼요.",
                 add=[dict(kind="skewer", len=AX_SK, at=AX_H, solid=axis_skewer())]),
            dict(text="캠을 앞 테(캠 앞쪽의 넓은 판)가 바닥으로 가게 놓고 틀의 네모 창을 위에서 씌워요. 앞 테가 틀을 막아 줘요. "
                      "둘을 함께 꼬치에 끼우고, 캠 뒤 동그란 돋을(볼록한 자리)이 뒤판에 닿게 밀어요.",
                 add=[dict(kind="print", file="091-cam.stl", solid=cam_solid(th3)),
                      dict(kind="print", file="091-frame.stl", solid=frame_solid(ff))]),
            dict(text="꼬치 앞끝에 얇은 고리 1개를 끼워 캠이 빠지지 않게 해요. 캠이 가볍게 돌아야 해요.",
                 add=[dict(kind="ring", t=2, solid=axis_ring())]),
            dict(text=f"위 막대 끝에 안내를 위에서 끼워 내려 {GUIDE_HOLES[0][0]}, {GUIDE_HOLES[0][1]} 에 맞춰요. 25 mm 꼬치 둘을 앞에서 끼워 뒤판 구멍까지 밀고, 꼬치 앞끝마다 얇은 고리를 끼워요.",
                 add=[dict(kind="print", file="091-guide.stl", solid=guide_solid(0))] + [sk(h) for h in GUIDE_HOLES[0]] + [rg(h) for h in GUIDE_HOLES[0]]),
            dict(text=f"캠을 손으로 돌려 틀을 맨 위로 올려 두고, 아래 막대 끝에 안내를 아래에서 끼워 올려 {GUIDE_HOLES[1][0]}, {GUIDE_HOLES[1][1]} 에 맞춰요. 위 안내처럼 25 mm 꼬치 둘을 앞에서 뒤판 구멍까지 밀고, 꼬치 앞끝마다 얇은 고리를 끼워요.",
                 add=[dict(kind="print", file="091-guide.stl", solid=guide_solid(1))] + [sk(h) for h in GUIDE_HOLES[1]] + [rg(h) for h in GUIDE_HOLES[1]]),
            dict(text="40 mm 꼬치를 캠 앞 테의 작은 구멍에 바닥에 닿을 때까지 꽂아요(10 mm 가 들어가요). 손잡이예요.",
                 add=[dict(kind="skewer", len=HANDLE_SK, solid=handle_solid(th3))]),
            dict(text="손잡이를 잡고 천천히 돌려요. 틀이 오르내리다 맨 위와 맨 아래에서 잠깐씩 쉬어요. 반대 방향으로도 돌려 봐요.", add=[]),
        ])
