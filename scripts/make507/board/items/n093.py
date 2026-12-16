# 093 홈 요크 크랭크(구멍판 방식) — 크랭크 핀이 요크(가로로 긴 홈이 파인 틀) 속을 옆으로 미끄러지며,
# 연결봉 없이 요크와 막대를 위아래로 곧게 왕복시킨다(스카치 요크).
# 3D 모델 src/mm507/models/m093.ts, 키트 src/mm507/kit/k092.ts(K93·crankDisc·slotYoke·rodGuideY), 설계표 docs/mm507-sheets/093.md.
# 좌표(mm) = 모델 × 50. x 오른쪽 +, y 위 +, d = 뒤판 앞면에서 앞으로 잰 거리(뒤판은 d −6~0).
#
# 원본과 같은 것: 크랭크 반지름 20(모델 0.4), 가로로 긴 홈이 파인 요크 + 위·아래로 뻗은 막대 한 몸, 안내 위·아래 두 곳,
#   핀이 홈 속을 옆으로 미끄러지고 요크는 위아래로만 움직임, 요크 높이 = 크랭크 반지름 × 사인(각)(왕복 거리 = 반지름의 2배 = 40).
# 출력으로 바꾼 곳:
#   · 핀은 원판과 한 몸인 굵은 기둥(지름 10, 모델은 7.5). 기둥 끝에 꼬치 손잡이 구멍을 냈다(축에서 20 mm). 손잡이는 모델에 없다.
#     (요크가 원판 바로 앞을 지나가서, 손잡이를 원판의 다른 자리에 꽂으면 요크 테에 부딪친다. 그래서 핀 자리가 곧 손잡이 자리.)
#   · 홈은 폭 10.4(핀 지름 10 + 한쪽 0.3 틈, 모델은 0.003 틈), 안내는 막대가 지나가는 세로 터널(꼬치 둘로 뒤판에 꽂음).
#   · 축 자리 K8(모델 y 86 → 90), 안내 자리는 구멍 격자에 맞춰 y 130·50(모델 118.5·53.5). 원판 반지름 26 → 27.
#   · 요크가 앞뒤로 빠지는 것은 안내 터널(앞뒤 0.3 mm 놀음)이 잡는다. 원판은 요크와 뒤판 사이에 끼어 고리가 필요 없다.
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

NO = 93
NAME = "홈 요크 크랭크"
MODEL = "m093"

# ═════════════════ 모델 값 → 치수 ═════════════════
M_AX = (0.0, 86.0)                 # 모델 축 (0, 1.72) × 50
M_GUIDE_Y = (118.5, 53.5)          # 모델 안내 자리(위·아래) × 50
R_CR = 0.4 * K.UNIT                # 크랭크 반지름 20
STROKE_MODEL = 2 * R_CR            # 왕복 거리 40
POST_R = 5.0                       # 핀(기둥) 반지름
SIDE_GAP = 0.3                     # 핀과 홈 사이 한쪽 틈(구멍이 0.15~0.2 작게 나오는 프린터에서도 끼지 않게 0.3. 세워 쓰면 요크가 핀에 얹혀 헛걸음이 없고, 눕혀 쓸 때만 방향을 바꿀 때 약 14도 헛돈다)
SLOT_HW = POST_R + SIDE_GAP        # 홈 반폭 5.2
SLOT_C = 22.0                      # 홈 곧은 부분 반길이(양 끝 둥근 부분 중심까지)
BAND = 2.2                         # 요크 테 폭
FR_HH = SLOT_HW + BAND             # 요크 테 반높이 7.2
ROD_W = 7.0                        # 막대 폭
TUN_W = ROD_W + 1.0                # 안내 터널 폭
LUP, LD = 62.0, 59.0               # 요크 가운데에서 막대 위 끝·아래 끝까지

AX_H = "K8"
AX = K.hole(AX_H)                  # (0, 90)
GUIDE_HOLES = (("J12", "L12"), ("J4", "L4"))        # 위 안내, 아래 안내(꼬치 구멍 둘씩)
GUIDE_Y = [K.hole(a)[1] for a, _ in GUIDE_HOLES]    # 130, 50
G_DX = K.hole("L12")[0]            # 안내 꼬치 구멍이 막대 가운데에서 떨어진 가로 거리 10

# ── 앞뒤(d) 쌓기 ──
PLATE_T = 6.0                      # 원판 두께(뒷면이 뒤판에 닿음)
Y0, Y1 = 6.6, 12.6                 # 요크 뒷면·앞면(두께 6). 원판 앞면에서 0.6 띄움
T_Y = Y1 - Y0
POST_TOP = 18.0                    # 핀 기둥 끝(요크 앞면에서 5.4 더 나옴)
HANDLE_SK, HANDLE_DEPTH = 40, 10.0
HANDLE_BOT = POST_TOP - HANDLE_DEPTH      # 8.0
HANDLE_FREE = HANDLE_SK - HANDLE_DEPTH    # 30
HANDLE_R = R_CR
HUB_R = 8.0
DISC_R = 27.0
RIM_W = 3.0
SPOKE_W = (12.0, 6.0, 6.0)         # 살 폭: 핀 쪽, 나머지 둘
AX_SK = 15                         # 축 꼬치 길이
SK_BACK = K.BOARD_T + 3.5          # 꼬치가 뒤판 앞면에서 뒤로 나간 길이 9.5
AX_FRONT = AX_SK - SK_BACK         # 앞끝 d = 5.5(원판 앞면 6 아래, 요크 뒷면 6.6 앞에 닿지 않음)
RING_T = 2.0
RING_GAP = 0.4
GD_SK = 30                         # 안내 꼬치 길이
GD_BACK = K.BOARD_T + 2.0
GD_FRONT = GD_SK - GD_BACK         # 22
TUN_D0, TUN_D1 = Y0 - 0.3, Y1 + 0.3          # 터널 앞뒤 6.3~12.9
G_L, G_W = 19.0, 31.0              # 안내 세로(막대 방향) 길이, 가로 폭
G_H = TUN_D1 + 2.5                 # 15.4
G_RING_D0 = G_H + RING_GAP
FINGER_D, FINGER_LEN = 16.0, 15.0

SKEWERS = [
    dict(len=AX_SK, count=1, use="원판 축(원판이 이 둘레를 돌아요)", at=[AX_H]),
    dict(len=GD_SK, count=4, use="안내 꼬치(안내 하나에 둘)", at=[h for ab in GUIDE_HOLES for h in ab]),
    dict(len=HANDLE_SK, count=1, use="손잡이(핀 기둥 끝의 작은 구멍에 꽂음)", at=[]),
]
RINGS = {2: 4, 4: 0}
BUY = []

MU_LIST = (0.3, 0.5)
HAND_N = 10.0


# ═════════════════ 기본 도구 ═════════════════
def circ(r, n=128, x=0.0, y=0.0):
    return Point(x, y).buffer(r, n // 4)


def stadium(hw, hs):
    """가로로 긴 둥근 끝 모양: 곧은 부분 반길이 hs, 반폭 hw"""
    return LineString([(-hs, 0.0), (hs, 0.0)]).buffer(hw, 64)


def cyl_d(r, d0, d1, x=0.0, y=0.0, n=48):
    return K.prism(circ(r, n, x, y), d0, d1)


def _box3(x0, x1, y0, y1, d0, d1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, d1 - d0)).translate((x0, y0, d0))


def _vol(a, b):
    ba, bb = a.bounding_box(), b.bounding_box()
    if any(ba[j] >= bb[j + 3] - 1e-9 or bb[j] >= ba[j + 3] - 1e-9 for j in range(3)):
        return 0.0
    return float((a ^ b).volume())


def _dist(a, b, search=30.0):
    return float(a.min_gap(b, search))


def _slices(g):
    return list(g.geoms) if hasattr(g, "geoms") else [g]


# ═════════════════ 요크(홈 + 위·아래 막대, 한 몸) ═════════════════
def yoke_plan():
    """요크를 앞에서 본 모양(원점 = 홈 가운데): 홈이 파인 둥근 테 + 위·아래 막대"""
    frame = stadium(FR_HH, SLOT_C).difference(stadium(SLOT_HW, SLOT_C))
    rods = unary_union([box(-ROD_W / 2, FR_HH - 1.0, ROD_W / 2, LUP), box(-ROD_W / 2, -LD, ROD_W / 2, -(FR_HH - 1.0))])
    return unary_union([frame, rods])


@lru_cache(None)
def yoke_local():
    return K.prism(yoke_plan(), Y0, Y1)


@lru_cache(None)
def yoke_frame_local():
    return K.prism(stadium(FR_HH, SLOT_C).difference(stadium(SLOT_HW, SLOT_C)), Y0, Y1)


def yoke_solid(dy=0.0, dd=0.0, dx=0.0):
    """dy = 요크 가운데가 축 높이에서 위로 얼마나 올라갔는지"""
    return yoke_local().translate((AX[0] + dx, AX[1] + dy, dd))


def yoke_frame_solid(dy=0.0):
    return yoke_frame_local().translate((AX[0], AX[1] + dy, 0.0))


def yoke_print():
    return yoke_local().translate((0.0, 0.0, -Y0))


# ═════════════════ 크랭크 원판(로컬: 원점 = 축, 핀 = (+20, 0)) ═════════════════
def disc_plate_plan():
    outer = circ(DISC_R, 128)
    inner = circ(DISC_R - RIM_W, 128)
    spokes = unary_union([affinity.rotate(box(0.0, -w / 2, DISC_R, w / 2), a, origin=(0, 0)) for w, a in zip(SPOKE_W, (0.0, 120.0, 240.0))])
    win = inner.difference(circ(HUB_R, 64)).difference(spokes)
    win = win.buffer(-1.0, join_style=1).buffer(1.0, join_style=1)
    return outer.difference(win).difference(K.turn_hole(0.0, 0.0))


@lru_cache(None)
def disc_local():
    plate = K.prism(disc_plate_plan(), 0.0, PLATE_T)
    post = cyl_d(POST_R, PLATE_T - 0.01, POST_TOP, R_CR, 0.0, 64)
    m = plate + post
    return m - K.prism(K.fit_hole(R_CR, 0.0), HANDLE_BOT, POST_TOP + 1.0)


@lru_cache(None)
def post_local():
    """핀 기둥만(원판 판 위로 솟은 부분)"""
    return disc_local() ^ _box3(-60.0, 60.0, -60.0, 60.0, PLATE_T + 0.001, POST_TOP + 5.0)


def disc_solid(theta, ox=0.0, oy=0.0):
    return disc_local().rotate((0, 0, theta)).translate((AX[0] + ox, AX[1] + oy, 0.0))


def post_solid(theta, ox=0.0, oy=0.0):
    return post_local().rotate((0, 0, theta)).translate((AX[0] + ox, AX[1] + oy, 0.0))


def disc_print():
    return disc_local()


def pin_pos(theta, ox=0.0, oy=0.0):
    return (AX[0] + ox + R_CR * math.cos(math.radians(theta)), AX[1] + oy + R_CR * math.sin(math.radians(theta)))


handle_pos = pin_pos


def handle_solid(theta, ox=0.0, oy=0.0, d0=None):
    d0 = HANDLE_BOT if d0 is None else d0
    x, y = pin_pos(theta, ox, oy)
    return mf.Manifold.cylinder(HANDLE_SK, K.SKEWER_D / 2, K.SKEWER_D / 2, 32).translate((x, y, d0))


# ═════════════════ 안내(세로 터널 + 꼬치 구멍 둘) ═════════════════
def guide_plan():
    return box(-G_W / 2, -G_L / 2, G_W / 2, G_L / 2).difference(unary_union([K.fit_hole(-G_DX, 0.0), K.fit_hole(G_DX, 0.0)]))


@lru_cache(None)
def guide_local():
    m = K.prism(guide_plan(), 0.0, G_H)
    tun = mf.Manifold.cube((TUN_W, G_L + 2.0, TUN_D1 - TUN_D0)).translate((-TUN_W / 2, -G_L / 2 - 1.0, TUN_D0))
    return m - tun


def guide_solid(i, dx=0.0, dy=0.0):
    return guide_local().translate((AX[0] + dx, GUIDE_Y[i] + dy, 0.0))


def guide_print():
    return guide_local()


# ═════════════════ 부품 표 ═════════════════
PARTS = [
    dict(file="093-yoke.stl", label="홈 요크(가로 홈 틀 + 위·아래 막대, 한 몸)", count=1, make=yoke_print,
         pose="납작하게 눕혀 뽑아요(받침 없어요)"),
    dict(file="093-disc.stl", label="크랭크 원판(원판 + 핀 기둥 + 손잡이 구멍, 한 몸)", count=1, make=disc_print,
         pose="뒤쪽 납작한 면을 바닥에 놓고 핀 기둥이 위로 서게 뽑아요(받침 없어요)"),
    dict(file="093-guide.stl", label="안내(세로 터널 + 꼬치 구멍 둘)", count=2, make=guide_print,
         pose="뒤판에 닿는 면을 바닥에 놓고 뽑아요(터널 윗면은 8 mm 폭이라 받침 없어요)"),
]


# ═════════════════ 무대·꼬치·고리 입체(조립 좌표) ═════════════════
def _sk(x, y, d0, d1, r=None):
    r = K.SKEWER_D / 2 if r is None else r
    return mf.Manifold.cylinder(d1 - d0, r, r, 32).translate((x, y, d0))


def _ring(x, y, d0, t=RING_T):
    g = circ(K.RING_OD / 2, 64, x, y).difference(circ(K.RING_D / 2, 48, x, y))
    return K.prism(g, d0, d0 + t)


def axis_skewer(ox=0.0, oy=0.0):
    return _sk(AX[0] + ox, AX[1] + oy, -SK_BACK, AX_FRONT)


def guide_skewers(i):
    return [_sk(*K.hole(h), -GD_BACK, GD_FRONT) for h in GUIDE_HOLES[i]]


def guide_rings(i):
    return [_ring(*K.hole(h), G_RING_D0) for h in GUIDE_HOLES[i]]


def board_slab():
    return _box3(-115.0, 115.0, 3.0, 173.0, -K.BOARD_T, 0.0)


def base_slab():
    return _box3(-120.0, 120.0, 0.0, K.BASE_TOP, -33.0, 63.0)


def statics():
    """움직이지 않는 것. 이름 → 입체"""
    st = {"뒤판": board_slab(), "바닥판": base_slab(), "축 꼬치": axis_skewer()}
    for i, nm in enumerate(("위", "아래")):
        st[f"{nm} 안내"] = guide_solid(i)
        for j, s in enumerate(guide_skewers(i)):
            st[f"{nm} 안내 꼬치{j + 1}"] = s
        for j, s in enumerate(guide_rings(i)):
            st[f"{nm} 안내 고리{j + 1}"] = s
    return st


# ═════════════════ 움직임(실제 입체로 요크가 핀에 얹히거나 밀려 따라가게 함) ═════════════════
def rest_dy(theta, ox=0.0, oy=0.0):
    """무대를 세워 쓸 때: 요크가 제 무게로 내려와 핀 위에 얹힌 자리(입체를 맞대어 이분해서 찾음). 요크 가운데 높이(축 기준)"""
    p = post_solid(theta, ox, oy)
    py = oy + R_CR * math.sin(math.radians(theta))
    lo, hi = py - 2.0, py                    # lo 는 겹침, hi(핀 높이에 가운데를 맞춤)는 안 겹침
    for _ in range(14):
        mid = (lo + hi) / 2
        if _vol(p, yoke_frame_solid(mid)) > 1e-3:
            lo = mid
        else:
            hi = mid
    return hi


def follow(dy_prev, theta, ox=0.0, oy=0.0):
    """무대를 눕혔거나 요크가 뜰 때(무게 없음): 요크는 핀에 밀릴 때만 움직임. 겹치면 입체로 이분해서 닿는 곳까지 되돌림"""
    p = post_solid(theta, ox, oy)
    if _vol(p, yoke_frame_solid(dy_prev)) <= 1e-3:
        return dy_prev
    py = oy + R_CR * math.sin(math.radians(theta))
    sg = 1.0 if dy_prev > py else -1.0
    lo, hi = 0.0, abs(dy_prev - py)
    for _ in range(14):
        mid = (lo + hi) / 2
        if _vol(p, yoke_frame_solid(py + sg * mid)) > 1e-3:
            hi = mid
        else:
            lo = mid
    return py + sg * lo


@lru_cache(None)
def simulate(mode="rest", direction=1, revs=3, step=1.0):
    """원판을 direction(+1 반시계, −1 시계)으로 revs 바퀴 돌리며 요크 자리를 입체로 따라감. [(각, 요크 높이)]"""
    n = int(round(360.0 * revs / step))
    dy, out = 0.0, []
    for k in range(n + 1):
        th = direction * step * k
        dy = rest_dy(th) if mode == "rest" else follow(dy, th)
        out.append((th, dy))
    return tuple(out)


def _runs(seq, per, step):
    runs, run = [], 0
    for i in range(per, len(seq)):
        if abs(seq[i][1] - seq[i - 1][1]) < 1e-3:
            run += 1
        else:
            if run:
                runs.append(run)
            run = 0
    return [r * step for r in runs if r]


def motion_stats():
    st = {}
    per = 360
    for mode in ("rest", "flat"):
        for dr, tag in ((1, ""), (-1, "_b")):
            seq = simulate(mode, dr)
            ys = [y for _, y in seq[per:]]
            st[f"{mode}{tag}"] = dict(lo=min(ys), hi=max(ys), stroke=max(ys) - min(ys),
                                      diff=max(abs(seq[per * r][1] - seq[per][1]) for r in (2, 3)),
                                      idle=_runs(seq, per, 1.0))
    return st


# ═════════════════ 끼임(기울어 끼임) 계산 ═════════════════
def _contacts(yc):
    """요크 가운데 높이 yc(절대 y)에서 막대와 안내 터널이 닿을 수 있는 높이들(터널 입구·출구, 막대 끝이 터널 속이면 막대 끝)"""
    lo, hi = yc - LD, yc + LUP
    pts = []
    for i in range(2):
        a, b = max(GUIDE_Y[i] - G_L / 2, lo), min(GUIDE_Y[i] + G_L / 2, hi)
        if b - a > 1.0:
            pts += [a, b]
    return pts


def jam_capacity(mu_g, mu_d, step=10):
    """핀이 홈 벽을 미는 힘 P(축에서 옆으로 비킨 자리)가 막대를 비틀려고 하는 것을 안내 두 곳이 받아 낼 때, 그 안내 마찰이 막을 수 있는 힘이 P 의 몇 배인지(1 미만이면 안 끼임).
    핀이 홈의 위 벽(올릴 때)·아래 벽(내릴 때)을 밀고, 핀이 홈 속을 옆으로 미끄러지며 mu_d 만큼 옆 마찰도 준다. 터널 입구·출구(막대 끝이 터널 속이면 막대 끝)의 닿을 수 있는 점들 가운데
    두 곳이 동시에 닿는 자세를 모두 놓아 보고, 그 자세에서 모든 점이 터널 안에 드는 것만 남겨 힘·돌림힘 균형으로 수직 반력을 푼다(음수면 그 자세는 못 버팀)."""
    c = (TUN_W - ROD_W) / 2
    best, info = 0.0, None
    for ang in range(0, 360, step):
        a = math.radians(ang)
        xp, dyp = R_CR * math.cos(a), R_CR * math.sin(a)
        for v in (1, -1):                        # v = +1 위로 올리는 중(핀이 위 벽을 밂), −1 내리는 중
            yc = AX[1] + dyp - v * SIDE_GAP
            yw = yc + v * SLOT_HW                # 핀이 미는 홈 벽의 높이
            pts = _contacts(yc)
            if len(pts) < 2:
                continue
            for sd in (1, -1):                   # 핀이 홈 속을 오른쪽(+1)·왼쪽(−1)으로 미끄러짐 → 요크가 받는 옆 마찰 방향
                for (k1, s1), (k2, s2) in itertools.combinations([(k, s) for k in range(len(pts)) for s in (1, -1)], 2):
                    if k1 == k2:
                        continue
                    p1, p2 = pts[k1], pts[k2]
                    if abs(p2 - p1) < 1.0:
                        continue
                    phi = (s2 * c - s1 * c) / (p2 - p1)
                    x0 = s1 * c - phi * (p1 - yc)
                    if not all(abs(x0 + phi * (p - yc)) <= c + 1e-9 for p in pts):
                        continue
                    cols, rhs_fx = [], -sd * mu_d
                    for k, s in ((k1, s1), (k2, s2)):
                        xk = s * TUN_W / 2
                        cols.append([-s, -xk * v * mu_g + (pts[k] - yc) * s])
                    rhs = np.array([rhs_fx, -(xp * v - (yw - yc) * sd * mu_d)])
                    try:
                        n = np.linalg.solve(np.array(cols).T, rhs)
                    except np.linalg.LinAlgError:
                        continue
                    if (n < -1e-9).any():
                        continue
                    cap = mu_g * float(n.sum())
                    if cap > best:
                        best, info = cap, (ang, v, abs(p2 - p1), math.degrees(abs(phi)))
    return best, info


def jam_modes_at(yc):
    """yc 에서 터널 안에 들면서 두 곳이 닿는 자세의 수와 막대 기울기 최댓값(도)"""
    c = (TUN_W - ROD_W) / 2
    pts = _contacts(yc)
    n, tmax = 0, 0.0
    for (k1, s1), (k2, s2) in itertools.combinations([(k, s) for k in range(len(pts)) for s in (1, -1)], 2):
        if k1 == k2 or abs(pts[k2] - pts[k1]) < 1.0:
            continue
        phi = (s2 * c - s1 * c) / (pts[k2] - pts[k1])
        x0 = s1 * c - phi * (pts[k1] - yc)
        if all(abs(x0 + phi * (p - yc)) <= c + 1e-9 for p in pts):
            n += 1
            tmax = max(tmax, math.degrees(abs(phi)))
    return n, tmax


# ═════════════════ 안내 글 ═════════════════
IDLE_DEG = math.degrees(math.acos(1 - 2 * SIDE_GAP / R_CR))          # 눕혀 쓸 때 방향을 바꿀 때마다 요크가 서 있는 원판 각(계산)
STROKE_FLAT = 2 * R_CR - 2 * SIDE_GAP

GUIDE = dict(
    principle="크랭크는 축에서 비껴 있는 핀을 손잡이로 돌려, 도는 움직임을 곧은 왕복 움직임으로 바꾸는 장치예요. "
              "92번(보통의 크랭크)은 핀과 블록 사이를 연결봉이 이어서, 연결봉이 옆으로 흔들리고 블록은 갈 때와 올 때 속도가 달라요. "
              "93번은 연결봉이 없어요. 대신 요크(가로로 긴 홈이 파인 틀)가 있고, 핀이 그 홈 속을 옆으로 미끄러져요. "
              "핀이 원을 그려도 옆으로 움직이는 부분은 홈 안에서 미끄러지기만 하고 요크를 밀지 않아요. 위아래로 움직이는 부분만 요크를 밀어요. "
              "그래서 요크와 막대는 옆으로 흔들리지 않고 곧게 위아래로만 오가요. 오르내림이 물결처럼 완만하게 올라갔다 내려오는 곡선(사인 곡선)이라 속도도 물결처럼 서서히 바뀌어요. "
              f"오가는 거리는 크랭크 반지름(핀이 축에서 떨어진 거리 {R_CR:g} mm)의 2배, 곧 {2 * R_CR:g} mm 예요. "
              "막대는 고정된 안내(막대가 지나는 네모 터널) 위아래 두 곳을 지나가요.",
    steps=[
        f"꼬치를 표대로 잘라요. {AX_SK} mm 1개, {GD_SK} mm 4개, {HANDLE_SK} mm 1개예요. 자른 끝은 사포로 매끈하게 다듬어요. 무대는 세워 놓아요.",
        f"{AX_H} 구멍에 {AX_SK} mm 꼬치를 앞에서 꽂아요. 뒤판을 지나 뒤로 3.5 mm 나오도록 밀어 넣어요. 앞으로는 5.5 mm 나와요.",
        f"크랭크 원판의 가운데 구멍을 {AX_H} 꼬치에 끼워 뒤판에 닿게 밀어요. 핀 기둥이 앞으로 서요. 원판이 가볍게 돌아야 해요.",
        "요크의 위 막대 끝에 안내 하나를, 아래 막대 끝에 안내 하나를 끼워요(터널이 막대를 감싸요). 안내는 막대를 따라 미끄러져요.",
        f"요크를 안내 둘과 함께 앞에서 밀어, 요크의 긴 홈을 핀 기둥에 씌우고 안내 둘을 뒤판에 붙여요. 위 안내는 {GUIDE_HOLES[0][0]}·{GUIDE_HOLES[0][1]} 높이, 아래 안내는 {GUIDE_HOLES[1][0]}·{GUIDE_HOLES[1][1]} 높이에 와야 해요.",
        f"위 안내의 꼬치 구멍 둘({GUIDE_HOLES[0][0]}, {GUIDE_HOLES[0][1]})에 {GD_SK} mm 꼬치를 앞에서 끼워 뒤판 구멍까지 꼭 밀고, 꼬치 앞끝마다 얇은 고리를 끼워요.",
        f"아래 안내도 위 안내와 같은 방법으로 꽂아요. 꼬치 구멍 둘({GUIDE_HOLES[1][0]}, {GUIDE_HOLES[1][1]})에 {GD_SK} mm 꼬치를 앞에서 뒤판 구멍까지 꼭 밀고, 꼬치 앞끝마다 얇은 고리를 끼워요. 막대가 터널 속에서 매끄럽게 미끄러져야 해요.",
        f"{HANDLE_SK} mm 꼬치를 핀 기둥 끝의 작은 구멍에 바닥에 닿을 때까지 꽂아요({HANDLE_DEPTH:g} mm 가 들어가요). 손잡이예요.",
        "손잡이를 잡고 천천히 돌려요. 요크가 위아래로 곧게 오가요. 반대 방향으로도 돌려 봐요.",
    ],
    ask=["손잡이가 한 바퀴 돌면 요크는 몇 번 오르내리나요? 요크가 맨 위에 있을 때 핀은 홈의 어디에 있나요? 92번의 연결봉과 비교하면 막대의 움직임은 어떻게 달라 보이나요?",
         "요크가 맨 위나 맨 아래에서 방향을 바꿀 때 손잡이의 느낌은 어떤가요? 무대를 눕혀서 돌리면 느낌이 달라질까요? 왜 그럴까요?"],
    simplify=[
        f"크랭크 반지름 {R_CR:g} mm, 가로로 긴 홈이 파인 요크와 위·아래 막대가 한 몸인 것, 안내 위·아래 두 곳, 요크 높이가 크랭크 반지름에 맞춰 부드러운 물결 모양(사인 곡선)으로 오르내리는 것은 모델과 같아요. 오가는 거리는 반지름의 2배예요.",
        f"핀은 원판과 한 몸인 굵은 기둥(지름 {2 * POST_R:g} mm, 모델은 7.5 mm)이에요. 가늘면 꼬치 손잡이 구멍을 낼 벽이 모자라서요. 홈 폭은 {2 * SLOT_HW:g} mm 로 핀과 한쪽 {SIDE_GAP:g} mm 틈을 뒀어요(모델은 0.15 mm). "
        f"틈 때문에 무대를 눕혀 쓰면 방향을 바꿀 때 원판이 약 {IDLE_DEG:.0f}도 제자리에서 헛돌고 오가는 거리도 {STROKE_FLAT:g} mm 로 조금 줄어요. 세워 쓰면 요크가 제 무게로 핀 위에 얹혀서 헛돌지 않아요.",
        "손잡이는 모델에 없어요. 요크가 원판 바로 앞을 지나가서 원판의 다른 곳에 손잡이를 꽂으면 요크의 가장자리 틀(테)에 부딪쳐요. 그래서 핀 기둥 끝에 꼬치를 꽂는 구멍을 내서 핀이 곧 손잡이가 돼요(축에서 20 mm).",
        f"축 자리 {AX_H} 는 모델보다 4 mm 위(모델 86 mm, 여기 90 mm)예요. 안내는 구멍 격자에 맞춰 모델의 높이(위 118.5 mm, 아래 53.5 mm)를 위 130 mm, 아래 50 mm 높이로 옮겼어요. 원판 반지름은 26 mm 에서 27 mm 로 키웠어요(핀 기둥 둘레 벽을 위해). "
        "모델의 안내는 뒤판에서 나온 팔 끝의 고리인데, 여기서는 꼬치 둘로 꽂는 네모 터널이에요.",
        "축 꼬치는 원판 앞면 아래에서 끝나요(요크 테가 축 자리를 지나가기 때문이에요). 원판은 요크와 뒤판 사이에 끼어서 앞으로 빠지지 않고, 요크는 안내 터널이 앞뒤로 0.3 mm 만 움직이게 잡아서 고리가 따로 필요 없어요.",
        "원판은 살(가운데에서 둘레로 뻗은 막대)과 창으로 속을 비웠어요. 가볍고 받침 없이 뽑혀요.",
    ],
    note="요크는 눕혀서, 원판은 뒤쪽 납작한 면을 바닥에 놓고 핀 기둥이 위로 서게, 안내는 뒤판에 닿는 면을 바닥에 놓아서 뽑아요. 모두 받침(서포트) 없이 뽑혀요. "
         "핀 기둥은 서서 뽑히니까 채움 20퍼센트 이상, 벽 3겹으로 해요. 핀과 홈 사이 틈이 한쪽 0.3 mm 로 좁아서 핀이 꽉 끼면 기둥을 사포로 살짝 다듬어요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요. 너무 빠르게(1초에 세 바퀴쯤 이상) 돌리면 요크가 핀에서 떠서 덜컥거려요.",
)


# ═════════════════ 검사 ═════════════════
def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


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
    """손잡이 꼬치 끝을 옆으로 HAND_N 밀 때, 꼬치는 구멍 입구와 바닥 두 곳에서 받쳐진다(입구 반력 = 힘 × (나온 길이 + 깊이) / 깊이, 바닥 반력 = 힘 × 나온 길이 / 깊이, 서로 반대).
    기둥이 받는 돌림힘을 기둥을 0.5 mm 마다 실제 입체에서 잘라(서 뽑는 층이 기둥을 가로지르므로 층 사이 응력) 둘레만 잰 단면 계수로 나눈 값 중 가장 큰 것. 단위 메가파스칼"""
    m = disc_local()
    f_open = HAND_N * (HANDLE_FREE + HANDLE_DEPTH) / HANDLE_DEPTH
    f_bot = HAND_N * HANDLE_FREE / HANDLE_DEPTH
    best = None
    d = PLATE_T + 0.3
    while d <= POST_TOP - 0.2:
        sl = K.D.man_slice(m, d)
        g = sl.intersection(circ(POST_R + 0.02, 64, R_CR, 0.0))
        comp = [q for q in _slices(g) if q.area > 1.0 and Polygon(q.exterior).contains(Point(R_CR, 0.0))]
        if comp:
            q = max(comp, key=lambda t: t.area)
            mom = f_open * (POST_TOP - d) - (f_bot * (HANDLE_BOT - d) if d < HANDLE_BOT else 0.0)
            sig = abs(mom) / _modulus(q)
            if best is None or sig > best[0]:
                best = (sig, d, q.bounds[2] - q.bounds[0])
        d += 0.5
    return best


def bridge_span(make, dz=0.4, tol=0.45):
    """층마다 바로 아래 층(tol 둘레 넓힘) 밖으로 나온 부분의 가장 넓은 폭 = 공중에 걸친 다리 길이(mm). 0 이면 공중에 뜬 곳 없음. 입체를 0.4 mm 마다 실제로 잘라 잼"""
    m = make()
    zt = m.bounding_box()[5]
    worst, at = 0.0, 0.0
    prev = None
    z = dz / 2
    while z < zt:
        sl = K.D.man_slice(m, z)
        if prev is not None:
            u = sl.difference(prev.buffer(tol)).buffer(-0.05)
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


def _thin(g, t=2.0):
    return K.D.thin_area(g, t)


def check():
    rows = []
    ms = motion_stats()
    rest, flat = ms["rest"], ms["flat"]
    rel = [rest_dy(a) - R_CR * math.sin(math.radians(a)) for a in (0.0, 60.0, 120.0, 200.0, 300.0)]
    rest_off = float(np.mean(rel))                       # 요크 가운데가 핀 높이보다 낮은 만큼(−0.2)
    ge = (2 * R_CR - flat["stroke"]) / 2
    # 1 자리
    pts = [AX] + [K.hole(h) for ab in GUIDE_HOLES for h in ab]
    names = [K.name_of(*p) for p in pts]
    sh_ax = math.hypot(AX[0] - M_AX[0], AX[1] - M_AX[1])
    rows.append(K.row("꼬치 자리가 모두 뒤판 구멍 위(원판 축 K8, 위 안내 J12·L12, 아래 안내 J4·L4), 안내 구멍 둘은 막대 가운데에서 가로로 10 mm 씩",
                      all(names) and names[0] == AX_H and abs(K.hole(GUIDE_HOLES[0][0])[0] + G_DX) < 1e-9 and abs(K.hole(GUIDE_HOLES[1][1])[0] - G_DX) < 1e-9
                      and all(abs(K.hole(a)[1] - K.hole(b)[1]) < 1e-9 for a, b in GUIDE_HOLES) and abs(AX[0]) < 1e-9,
                      f"{', '.join(str(n) for n in names)} (축은 모델에서 {sh_ax:.1f} mm, 안내는 모델에서 위 {GUIDE_Y[0] - M_GUIDE_Y[0]:+.1f}, 아래 {GUIDE_Y[1] - M_GUIDE_Y[1]:+.1f} mm 옮김)"))
    # 2 원본 치수(입체를 잘라 잼)
    sl = K.D.man_slice(disc_local(), PLATE_T - 1.0)
    r_meas = max(math.hypot(x, y) for g in _slices(sl) for x, y in g.exterior.coords)
    po = K.D.man_slice(post_local(), (Y0 + Y1) / 2)
    pb = po.bounds
    post_d = (pb[2] - pb[0])
    pin_r = max(math.hypot(x - R_CR, y) for g in _slices(po) for x, y in g.exterior.coords)
    pin_at = ((pb[0] + pb[2]) / 2, (pb[1] + pb[3]) / 2)
    ys = K.D.man_slice(yoke_local(), (Y0 + Y1) / 2)
    ring = max((r_ for g in _slices(ys) for r_ in g.interiors), key=lambda r_: Polygon(r_).area)
    rb = ring.bounds
    slot_w, slot_l = rb[3] - rb[1], rb[2] - rb[0]
    rod = ys.intersection(box(-20, FR_HH + 3, 20, 200)).bounds
    rod_w = rod[2] - rod[0]
    ok2 = (abs(pin_at[0] - R_CR) < 0.05 and abs(pin_at[1]) < 0.05 and abs(post_d - 2 * POST_R) < 0.05 and abs(slot_w - 2 * SLOT_HW) < 0.02
           and abs(rod_w - ROD_W) < 0.02 and abs(R_CR - 0.4 * K.UNIT) < 1e-9 and abs(r_meas - DISC_R) < 0.05 and slot_l > 2 * R_CR + 2 * POST_R + 2.0)
    rows.append(K.row("원본 치수와 같음: 크랭크 반지름 20, 핀 기둥이 축에서 20, 홈 폭 = 핀 지름 + 한쪽 0.3 틈, 막대 폭 7 (만든 입체를 잘라서 잼)", ok2,
                      f"핀 기둥 가운데가 축에서 {math.hypot(*pin_at):.2f}, 지름 {post_d:.2f}, 홈 폭 {slot_w:.2f}(= {post_d:.1f} + 틈 {SIDE_GAP:g} 의 두 배), 홈 전체 길이 {slot_l:.1f}(핀이 오가는 폭 {2 * R_CR + 2 * POST_R:g}보다 {slot_l - 2 * R_CR - 2 * POST_R:.1f} 길다), "
                      f"막대 폭 {rod_w:.2f}, 원판 반지름 {r_meas:.2f}"))
    # 3 움직임(입체)
    rows.append(K.row("세워 쓸 때 왕복 거리 = 크랭크 반지름의 2배(40): 원판을 반시계로 3바퀴 돌리며 요크가 제 무게로 핀에 얹히는 자리를 입체로 찾아 잼",
                      abs(rest["stroke"] - STROKE_MODEL) < 0.03 and abs(rest_off + SIDE_GAP) < 0.02,
                      f"요크 가운데가 축 높이에서 {rest['lo']:+.2f} ~ {rest['hi']:+.2f}, 오간 거리 {rest['stroke']:.2f} mm (핀 높이보다 늘 {-rest_off:.2f} 낮게 얹힘). 시계 방향 {rest['lo']:+.2f}"
                      f" ~ {rest['hi']:+.2f} 와 같은 범위"))
    rows.append(K.row("이어 돌려도 어긋남이 쌓이지 않음, 거꾸로(시계 방향) 돌려도 같은 왕복: 세워 쓸 때와 눕혀 쓸 때 모두",
                      max(rest["diff"], ms["rest_b"]["diff"], flat["diff"], ms["flat_b"]["diff"]) < 0.01
                      and abs(ms["rest_b"]["stroke"] - rest["stroke"]) < 0.03 and abs(ms["flat_b"]["stroke"] - flat["stroke"]) < 0.03
                      and abs(ms["rest_b"]["hi"] - rest["hi"]) < 0.03 and abs(ms["flat_b"]["hi"] - flat["hi"]) < 0.03,
                      f"한 바퀴 뒤 요크 자리 차이 가장 큼 {max(rest['diff'], ms['rest_b']['diff'], flat['diff'], ms['flat_b']['diff']):.4f} mm, "
                      f"시계 방향 오간 거리 세워 {ms['rest_b']['stroke']:.2f} · 눕혀 {ms['flat_b']['stroke']:.2f} mm (반시계 {rest['stroke']:.2f} · {flat['stroke']:.2f})"))
    idl = flat["idle"][1:-1] if len(flat["idle"]) > 2 else flat["idle"]
    idl_b = ms["flat_b"]["idle"][1:-1] if len(ms["flat_b"]["idle"]) > 2 else ms["flat_b"]["idle"]
    allidle = idl + idl_b
    rows.append(K.row("눕혀 쓸 때(무게가 요크를 안 눌러 줄 때) 방향을 바꾸는 곳마다 틈만큼 헛걸음: 입체로 잰 서 있는 원판 각이 계산(핀 높이가 틈 0.6 mm 만큼 내려오는 각)과 같음",
                      bool(allidle) and all(abs(v - IDLE_DEG) < 2.5 for v in allidle) and abs(flat["stroke"] - STROKE_FLAT) < 0.03
                      and all(len(x) == 0 or max(x) < 1.0 for x in [ms["rest"]["idle"][2:-1]]),
                      f"눕혀 돌릴 때 요크가 서 있는 원판 각 {min(allidle):.1f}~{max(allidle):.1f}도(계산 {IDLE_DEG:.1f}도), 오간 거리 {flat['stroke']:.1f} mm(= 40 빼기 틈 {2 * SIDE_GAP:g}). "
                      f"세워 돌릴 때는 서 있는 곳이 없음(요크가 늘 핀에 얹힘: 3바퀴 1도 걸음 가운데 요크가 안 움직인 걸음 "
                      f"{sum(1 for k in range(361, 1081) if abs(simulate('rest', 1)[k][1] - simulate('rest', 1)[k - 1][1]) < 1e-3)}번)"))
    # 4 부품 겹침(여러 자세)
    st0 = statics()
    worst, where, npair = 0.0, "", 0
    for k in range(0, 360, 15):
        th = float(k)
        dy = simulate("rest", 1)[360 + k][1]
        dyn = {"요크": yoke_solid(dy), "원판": disc_solid(th), "손잡이 꼬치": handle_solid(th)}
        dn = list(dyn)
        for i_, a_ in enumerate(dn):
            others = [(b_, dyn[b_]) for b_ in dn[i_ + 1:]] + list(st0.items())
            for b_, m_ in others:
                if a_ == "원판" and b_ == "뒤판":
                    continue
                v = _vol(dyn[a_], m_)
                npair += 1
                if v > worst:
                    worst, where = v, f"{a_}와 {b_}({th:.0f}도)"
    rows.append(K.row(f"부품끼리 겹침 0: 요크·원판·손잡이와 안내·꼬치·고리·뒤판·바닥판, 서로 맞닿는 것도 쌍마다 따로 ({npair}쌍, 한 바퀴 24자세)", worst < 0.01,
                      f"가장 큰 겹침 {worst:.4f} 세제곱 mm {where}".rstrip()))
    # 5 꼬치 놀음 ±0.3
    PL = 0.3
    worst_p, where_p, npp, gap_min = 0.0, "", 0, 9e9
    g_off = [((a, b), (c, d)) for a, b in ((PL, PL), (-PL, -PL), (PL, -PL), (-PL, PL)) for c, d in ((PL, PL), (-PL, -PL), (PL, -PL), (-PL, PL))]
    for ox, oy in ((PL, PL), (-PL, PL), (PL, -PL), (-PL, -PL)):
        for dxs, dys in g_off:
            gl_ = [guide_solid(0, dxs[0], dys[0]), guide_solid(1, dxs[1], dys[1])]
            for k in range(0, 360, 30):
                th = float(k)
                dy = oy + R_CR * math.sin(math.radians(th)) + rest_off
                y_ = yoke_solid(dy)
                for nm_, m_ in (("원판", disc_solid(th, ox, oy)), ("위 안내", gl_[0]), ("아래 안내", gl_[1]), ("축 꼬치", axis_skewer(ox, oy))):
                    v = _vol(y_, m_)
                    npp += 1
                    if v > worst_p:
                        worst_p, where_p = v, f"요크와 {nm_}"
                if k in (90, 270):
                    fr_ = yoke_frame_solid(dy)
                    gap_min = min(gap_min, _dist(fr_, gl_[0], 10.0), _dist(fr_, gl_[1], 10.0))
    rows.append(K.row("꼬치 자리가 0.3 mm 씩 어긋나도 걸리지 않음(원판 축 4가지, 안내 가로 4가지, 안내 세로 4가지를 모두 짝지음 — 안내 둘이 서로 반대로 어긋나는 것까지)", worst_p < 0.01 and gap_min >= 2.0,
                      f"{npp}쌍 재어 겹친 부피 가장 큼 {worst_p:.4f} 세제곱 mm {where_p}, 요크 테와 안내 사이 가장 가까이 {gap_min:.1f} mm"))
    # 6 끼임(기울어 끼임)
    caps = {(a, b): jam_capacity(a, b) for a in MU_LIST for b in MU_LIST}
    worst_cap = max(v[0] for v in caps.values())
    ycs = [AX[1] + R_CR * math.sin(math.radians(a)) + rest_off for a in range(0, 360, 10)]
    modes = [jam_modes_at(y) for y in ycs]
    tilt = max(m_[1] for m_ in modes)
    eng = []
    for y in (min(ycs), max(ycs)):
        pts_ = _contacts(y)
        eng.append(min(pts_[1] - pts_[0], pts_[3] - pts_[2]))
    span = GUIDE_Y[0] - GUIDE_Y[1]
    rows.append(K.row("안 끼임: 안내 마찰 0.3·0.5, 핀과 홈 벽 마찰 0.3·0.5 모든 짝에서, 안내가 막을 수 있는 마찰이 핀이 미는 힘보다 작음(1 미만, 기준 0.5). 핀이 막대 가운데선에서 옆으로 비켜 밀어 생기는 비틀림을 안내 두 곳이 받음",
                      worst_cap < 0.5 and min(eng) >= 8.0,
                      "막을 수 있는 마찰이 미는 힘의 몇 배인지 = " + ", ".join(f"안내 {a:g}·벽 {b:g}: {v[0]:.2f}" for (a, b), v in caps.items())
                      + f" / 막대가 터널 속에서 닿을 수 있는 두 곳을 입체 치수(터널 폭 {TUN_W:g}, 막대 폭 {ROD_W:g})로 하나씩 놓아 보고 터널 안에 드는 자세만 남김: 가장 크게 기울어도 {tilt:.2f}도. "
                      f"안내 가운데 사이 {span:g} mm, 막대가 가장 덜 꽂힌 자리에서도 터널 속 길이 {min(eng):.1f} mm(터널 길이 {G_L:g})"))
    # 7 안내가 늘 막대를 감쌈, 요크 테는 안 닿음, 막대 끝이 판 안
    lo_y, hi_y = AX[1] + rest["lo"] - PL, AX[1] + rest["hi"] + PL
    g_in = min(_dist(yoke_frame_solid(hi_y - AX[1]), guide_solid(0), 10.0), _dist(yoke_frame_solid(lo_y - AX[1]), guide_solid(1), 10.0))
    top_end, bot_end = hi_y + LUP, lo_y - LD
    ov7 = 0.0
    for y in (lo_y, hi_y):
        ov7 = max(ov7, _vol(yoke_solid(y - AX[1]), guide_solid(0)), _vol(yoke_solid(y - AX[1]), guide_solid(1)))
    rows.append(K.row("막대가 늘 두 안내에 걸쳐 있고(터널 속 8 mm 이상), 요크 테는 안내에 안 닿고(0.3 mm 더 가도 2 mm 이상), 막대 끝이 뒤판 위 끝 안·바닥판 위",
                      ov7 < 0.01 and g_in >= 2.0 and top_end <= K.BOARD_Y[1] and bot_end >= K.BASE_TOP + 2.0,
                      f"요크 테와 안내 사이 가장 가까이 {g_in:.1f} mm, 막대 위 끝 가장 높이 {top_end:.1f}(뒤판 위 끝 {K.BOARD_Y[1]:g}), 아래 끝 가장 낮이 {bot_end:.1f}(바닥판 윗면 {K.BASE_TOP:g}), 막대와 터널 겹침 {ov7:.4f} 세제곱 mm"))
    # 8 요크·원판이 앞뒤로 안 빠짐
    th_b = 30.0
    dyb = simulate("rest", 1)[360 + 30][1]
    y_f, y_b = yoke_solid(dyb, 1.0), yoke_solid(dyb, -1.0)
    gl2 = [guide_solid(0), guide_solid(1)]
    blocked_f = min(_vol(y_f, g_) for g_ in gl2) > 0.5
    blocked_b = _vol(y_b, disc_solid(th_b)) > 0.5 and min(_vol(y_b, g_) for g_ in gl2) > 0.5
    free_ok = all(_vol(yoke_solid(dyb, 0.0, dd), m_) < 0.01 for dd in (-PL, PL) for m_ in [disc_solid(th_b)] + gl2)
    d_f = disc_solid(th_b).translate((0.0, 0.0, 1.0))
    disc_blocked = _vol(d_f, yoke_solid(dyb)) > 0.5
    disc_free = _vol(disc_solid(th_b).translate((0.0, 0.0, Y0 - PLATE_T - 0.01)), yoke_solid(dyb)) < 0.01
    rows.append(K.row("앞뒤로 안 빠짐: 요크를 앞으로 1 mm 밀면 안내 터널에, 뒤로 1 mm 밀면 원판·터널에 막히고(앞뒤 0.3 mm 만 놂), 원판을 앞으로 1 mm 밀면 요크에 막힘(원판은 요크와 뒤판 사이에 끼임). 핀 기둥은 요크 앞면보다 앞으로 나옴",
                      blocked_f and blocked_b and free_ok and disc_blocked and disc_free and POST_TOP > Y1 + 0.3,
                      f"요크 앞으로 1 mm: 터널에 막힘 {'예' if blocked_f else '아니오'}, 뒤로 1 mm: 원판·터널에 막힘 {'예' if blocked_b else '아니오'}, 놀음 0.3 mm 안에서는 안 겹침 {'예' if free_ok else '아니오'}, "
                      f"원판 앞으로 1 mm: 요크에 막힘 {'예' if disc_blocked else '아니오'}, 핀 기둥 끝 {POST_TOP:g} > 요크 앞면 {Y1:g}"))
    # 9 앞뒤(d) 쌓기
    dsk = disc_solid(0.0)
    bbd = dsk.bounding_box()
    ax_b = axis_skewer().bounding_box()
    ov9 = _vol(dsk, board_slab())
    ok9 = (abs(bbd[2]) < 1e-6 and ov9 < 0.01 and Y0 - PLATE_T >= 0.5 and ax_b[5] < PLATE_T and ax_b[5] < Y0 - 0.5 and ax_b[5] >= PLATE_T - 2.0
           and abs((TUN_D0 + TUN_D1) / 2 - (Y0 + Y1) / 2) < 1e-9 and PLATE_T < Y0 and Y1 < POST_TOP)
    rows.append(K.row("앞뒤 쌓기: 원판 뒷면이 뒤판에 닿고, 요크는 원판 앞면에서 0.6 mm 띄워 터널과 같은 높이, 축 꼬치 끝은 원판 앞면 안쪽이라 요크 테에 안 걸림",
                      ok9,
                      f"원판 {bbd[2]:g}~{PLATE_T:g}(핀 기둥 끝 {POST_TOP:g}), 요크 {Y0:g}~{Y1:g}, 터널 {TUN_D0:g}~{TUN_D1:g}, 축 꼬치 앞끝 {ax_b[5]:g}(꼬치 {AX_SK} mm: 뒤로 {SK_BACK - K.BOARD_T:g}, 판 {K.BOARD_T:g}, 앞 {AX_FRONT:g}), "
                      f"안내 높이 {G_H:g}, 안내 꼬치 고리 {G_RING_D0:g}~{G_RING_D0 + RING_T:g}(꼬치 앞끝 {GD_FRONT:g})"))
    # 10 손잡이
    hg, hf, hb = 9e9, 9e9, 9e9
    base_ = base_slab()
    tip = HANDLE_BOT + HANDLE_SK
    for k in range(0, 360, 10):
        th = float(k)
        hx, hy = pin_pos(th)
        dy = simulate("rest", 1)[360 + k][1]
        finger = mf.Manifold.cylinder(FINGER_LEN, FINGER_D / 2, FINGER_D / 2, 48).translate((hx, hy, tip - FINGER_LEN))
        free = _sk(hx, hy, POST_TOP, tip)
        y_ = yoke_solid(dy)
        for o in [y_] + gl2 + [axis_skewer(), board_slab(), base_] + guide_rings(0) + guide_rings(1) + guide_skewers(0) + guide_skewers(1):
            hg = min(hg, _dist(finger, o, 30.0))
            hf = min(hf, _dist(free, o, 30.0))
        hb = min(hb, hy - K.BASE_TOP)
    ring_top = G_RING_D0 + RING_T
    rows.append(K.row("손잡이: 축에서 18 mm 이상, 구멍 깊이 8 mm 이상(막힌 끝 2 mm 이상), 꼬치 끝은 뒤판에서 60 mm 이내, 손가락(지름 16 mm 원기둥이 꼬치 끝 15 mm 를 감쌈)이 요크·안내·고리·꼬치·뒤판·바닥판에서 12 mm 이상(36자세), 핀 기둥 끝은 이웃 고리 높이와 0.5 mm 이상 다름",
                      HANDLE_R >= 18.0 and HANDLE_DEPTH >= 8.0 and HANDLE_BOT - PLATE_T >= 2.0 and tip <= 60.0 and hg >= 12.0 and hf >= 3.0 and hb >= 12.0 and abs(POST_TOP - ring_top) >= 0.15,
                      f"구멍이 축에서 {HANDLE_R:g} mm, 구멍 깊이 {HANDLE_DEPTH:g}(막힌 끝 {HANDLE_BOT - PLATE_T:g}), 꼬치 끝 뒤판에서 {tip:g} mm, "
                      f"손가락 굵기 원기둥(꼬치 끝 {FINGER_LEN:g} mm 둘레)은 가장 가까운 부품에서 {hg:.1f} mm 떨어짐(원기둥 아래 끝은 뒤판에서 {tip - FINGER_LEN:g} mm), "
                      f"꼬치가 앞으로 나온 30 mm 전체로는 가장 가까운 부품에서 {hf:.1f} mm 이상, 바닥판 위 {hb:.0f} mm, 가장 앞 고리 끝 {ring_top:g} mm"))
    # 11 힘
    vol_c = yoke_local().volume() / 1000.0
    w_n = vol_c * 1.24 * 0.5 * 1e-3 * 9.8           # 요크 무게(뉴턴): PLA 1.24 g/cm3, 채움 포함 속 평균 절반
    cap_max = worst_cap
    f_fric = cap_max * w_n
    w_net = w_n - f_fric
    om = math.sqrt(max(w_net, 0.0) / (w_n / 9.8) * 1000.0 / R_CR)      # 핀 위에 얹혀 있을 수 있는 가장 빠른 각속도(rad/s): 핀 가속도 = w² r 이 (무게 − 안내 마찰)의 가속도 이하
    rev_s = om / (2 * math.pi)
    p_hand = 3.0
    rows.append(K.row("제 무게로 내려옴·손 힘: 요크 무게가 안내 마찰(마찰 0.5 두 곳 모두, 가장 불리한 자리)의 3배 이상이라 세워 쓸 때 핀 위에 얹혀 내려오고, 손잡이를 3 뉴턴으로 돌리면 요크를 밀 힘이 무게와 마찰의 합보다 훨씬 큼. 손으로 한 바퀴 1초로 돌려도 요크가 안 뜸",
                      w_n >= 3.0 * f_fric and p_hand >= 10 * (w_n + f_fric) and rev_s >= 2.0,
                      f"요크 무게 약 {w_n:.3f} 뉴턴, 안내 마찰 가장 클 때 {f_fric:.3f} 뉴턴({w_n / max(f_fric, 1e-9):.1f}배 차이) / 손잡이 3 뉴턴은 무게+마찰의 {p_hand / (w_n + f_fric):.0f}배 / "
                      f"요크가 핀에서 안 뜨는 가장 빠른 속도 1초에 약 {rev_s:.1f}바퀴(손으로 돌리는 빠르기 1초에 1바퀴의 {rev_s:.1f}배)"))
    # 12 조립 경로(입체)
    sk_ax = axis_skewer()
    th_a = 50.0
    dya = rest_dy(th_a)
    ds = disc_solid(th_a)
    yk = yoke_solid(dya)
    gu = [guide_solid(0), guide_solid(1)]
    p1 = 0.0
    for dz in (60.0, 45.0, 30.0, 20.0, 10.0, 5.0, 0.0):
        mv = (0, 0, dz)
        for m_ in [ds, sk_ax] + [board_slab(), base_slab()]:
            if m_ is board_slab:
                continue
        p1 = max(p1, _vol(yk.translate(mv), ds), _vol(yk.translate(mv), sk_ax), _vol(gu[0].translate(mv), ds), _vol(gu[1].translate(mv), ds),
                 _vol(gu[0].translate(mv), sk_ax), _vol(gu[1].translate(mv), sk_ax), _vol(yk.translate(mv), board_slab()), _vol(yk.translate(mv), base_slab()),
                 _vol(gu[0].translate(mv), board_slab()) if dz > 0.5 else 0.0, _vol(gu[1].translate(mv), base_slab()))
    p2 = 0.0
    for i in range(2):
        for s_ in guide_skewers(i):
            for dz in (40.0, 25.0, 10.0, 0.0):
                p2 = max(p2, _vol(s_.translate((0, 0, dz)), gu[i]), _vol(s_.translate((0, 0, dz)), yk), _vol(s_.translate((0, 0, dz)), ds))
        for r_ in guide_rings(i):
            for dz in (30.0, 15.0, 0.0):
                p2 = max(p2, _vol(r_.translate((0, 0, dz)), yk), _vol(r_.translate((0, 0, dz)), gu[i]))
    p3 = 0.0
    for dz in (30.0, 20.0, 10.0, 0.0):
        hh = handle_solid(th_a).translate((0, 0, dz))
        p3 = max(p3, _vol(hh, ds) if dz > 0 else 0.0, _vol(hh, yk), _vol(hh, gu[0]), _vol(hh, gu[1]))
    # 안내를 막대에 먼저 끼운 채 앞에서 밀어 넣기: 안내가 막대를 따라 그 높이까지 와 있어야 하므로, 요크와 안내가 같이 움직일 때 서로 겹치지 않는지는 위 p1 에서 잼.
    # 막대 끝에서 안내를 끼우는 길(요크를 판에서 떼어 둔 채): 안내를 막대 끝 밖에서 제 높이까지 막대를 따라 밀 때 요크 테와 안 부딪침
    p4 = 0.0
    for i, sgn in ((0, 1), (1, -1)):
        for t in np.linspace(0.0, 1.0, 21):
            far = (hi_y + LUP + G_L) if sgn > 0 else (lo_y - LD - G_L)
            gy = far + (GUIDE_Y[i] - far) * t
            g_ = guide_local().translate((AX[0], gy, 0.0))
            p4 = max(p4, _vol(g_, yoke_solid(dya)))
    pmax = max(p1, p2, p3, p4)
    rows.append(K.row("조립 순서가 입체 경로로 됨: ① 축 꼬치 ② 원판 ③ 요크 막대 끝에서 안내 둘을 끼워 막대를 따라 밀기 ④ 안내를 끼운 채 앞에서 밀어 홈을 핀에 씌우고 안내를 뒤판에 붙이기 ⑤ 안내 꼬치·고리 ⑥ 손잡이",
                      pmax < 0.01,
                      f"경로를 따라 겹친 부피 가장 큼 {pmax:.4f} 세제곱 mm (앞에서 밀어 넣기 {p1:.3f}, 안내 꼬치·고리 {p2:.3f}, 손잡이 {p3:.3f}, 막대를 따라 안내 밀기 {p4:.3f})"))
    # 13 살 두께
    thin = {"요크": _thin(yoke_plan()), "원판": _thin(disc_plate_plan()), "안내": _thin(guide_plan())}
    walls = {"요크 테 폭": BAND, "막대 폭": ROD_W, "요크 두께": T_Y, "원판 가장자리 고리": RIM_W, "원판 살(가장 가는 것)": min(SPOKE_W),
             "원판 통(축 구멍 둘레)": HUB_R - K.TURN_D / 2, "핀 기둥 벽(손잡이 구멍 둘레)": POST_R - K.FIT_D / 2, "원판 판 두께": PLATE_T,
             "안내: 터널 아래": TUN_D0, "안내: 터널 위": G_H - TUN_D1, "안내: 터널~꼬치 구멍": G_DX - TUN_W / 2 - K.FIT_D / 2,
             "안내: 구멍~가장자리": G_W / 2 - G_DX - K.FIT_D / 2, "안내: 구멍~끝": G_L / 2 - K.FIT_D / 2}
    cavw = K.min_wall(disc_plate_plan())
    if cavw is not None:
        walls["원판 창 사이 살"] = cavw
    rows.append(K.row("살 두께 2 mm 이상(요크 테·막대, 원판 고리·살·통·핀 기둥·창 사이, 안내 벽), 얇게 남는 곳 없음", min(walls.values()) >= 2.0 - 1e-9 and max(thin.values()) < 1.5,
                      ", ".join(f"{k} {v:.1f}" for k, v in walls.items()) + f" mm / 두께 2 mm 보다 얇게 남는 넓이: " + ", ".join(f"{k} {v:.2f}" for k, v in thin.items()) + " 제곱 mm"))
    # 14 STL·출력판
    wt = {p["file"]: _watertight(p["make"]()) for p in PARTS}
    sizes = {}
    for p in PARTS:
        bb = p["make"]().bounding_box()
        sizes[p["file"]] = max(bb[3] - bb[0], bb[4] - bb[1])
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄), 256 mm 출력판 안", all(wt.values()) and all(v <= K.BED - 6 for v in sizes.values()),
                      ", ".join(f"{k.replace('093-', '').replace('.stl', '')} {'예' if v else '아니오'}({sizes[k]:.0f} mm)" for k, v in wt.items())))
    br = {p["file"]: bridge_span(p["make"]) for p in PARTS}
    rows.append(K.row("받침 없이 뽑힘: 층마다 아래 층 밖으로 나온 부분(공중에 걸친 다리)의 가장 넓은 폭이 10 mm 이하(입체를 0.4 mm 마다 잘라 잼)",
                      all(v[0] <= 10.0 for v in br.values()),
                      ", ".join(f"{k.replace('093-', '').replace('.stl', '')} {v[0]:.1f} mm(뽑는 높이 {v[1]:.1f})" for k, v in br.items())
                      + f" — 안내의 세로 터널 천장({TUN_W:g} mm 폭)이 다리예요"))
    hs_ = handle_stress()
    rows.append(K.row("핀 기둥 굵기(손잡이를 옆으로 10 뉴턴 밀 때 12 메가파스칼 미만, 층 사이 응력)", hs_ is not None and hs_[0] < 12.0,
                      f"손잡이 끝을 옆으로 {HAND_N:g} 뉴턴 밀면 가장 센 곳 {hs_[0]:.2f} 메가파스칼(원판 앞면 위 {hs_[1] - PLATE_T:.1f} mm, 기둥 지름 {hs_[2]:.1f} mm)"))
    # 15 꼬치
    lens_ok = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS)
    over = max(GD_FRONT, AX_FRONT, tip)
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상, 뒤판에서 앞으로 내민 길이 60 mm 이내(축 꼬치 5.5 mm, 안내 꼬치 22 mm, 손잡이 끝 48 mm)", lens_ok and over <= 60.0 and AX_SK >= K.BOARD_T + AX_FRONT,
                      f"축 꼬치 {AX_SK} mm(앞 {AX_FRONT:g}), 안내 꼬치 {GD_SK} mm 넷(앞 {GD_FRONT:g}), 손잡이 {HANDLE_SK} mm(구멍 속 {HANDLE_DEPTH:g}, 앞으로 {HANDLE_FREE:g}, 끝 d {tip:g})"))
    # 16 학생 글에 기호 없음
    bad = [s for s in ("→", "↔", "×", "÷", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤") if any(s in t for t in [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"])]
    rows.append(K.row("학생 글에 화살표·곱셈·지름 기호·세제곱·퍼센트 같은 기호가 없음", not bad, "없음" if not bad else f"있음: {bad}"))
    return rows


# ═════════════════ 그림 ═════════════════
C_DISC = ("#cfe5ff", "#1d4ed8")      # 크랭크 원판: 파랑
C_GUIDE = ("#d3f0da", "#15803d")     # 안내: 초록
C_SK = ("#d9b47a", "#6b4f2a")        # 꼬치: 갈색
C_RING = ("#dbe3ec", "#64748b")      # 고리: 회색
TH_FIG = 50.0                        # 그림 자세: 원판 50도


def _kind(f, geom, kind, op=1.0, dash=None, sw=1.2):
    if kind == "yoke":
        f.printed(geom, op, "hp", sw, dash)
    elif kind == "disc":
        f.path(geom, C_DISC[0], C_DISC[1], sw, op, dash)
    elif kind == "guide":
        f.path(geom, C_GUIDE[0], C_GUIDE[1], sw, op, dash)
    elif kind == "ring":
        f.path(geom, C_RING[0], C_RING[1], sw, op, dash)
    else:
        f.path(geom, C_SK[0], C_SK[1], sw, op, dash)


def fig_dy(theta=TH_FIG):
    """그림용: 요크가 핀 위에 얹힌 자리(세워 쓸 때)"""
    return R_CR * math.sin(math.radians(theta)) - SIDE_GAP


def yoke2d(dy=0.0):
    return affinity.translate(yoke_plan(), AX[0], AX[1] + dy)


def frame2d(dy=0.0):
    return affinity.translate(stadium(FR_HH, SLOT_C), AX[0], AX[1] + dy)


def plate2d(theta):
    return affinity.translate(affinity.rotate(disc_plate_plan(), theta, origin=(0, 0)), AX[0], AX[1])


def post2d(theta):
    x, y = pin_pos(theta)
    return circ(POST_R, 64, x, y)


def guide2d(i):
    return affinity.translate(guide_plan(), AX[0], GUIDE_Y[i])


def ring2d(x, y):
    return circ(K.RING_OD / 2, 48, x, y).difference(circ(K.RING_D / 2, 32, x, y))


def side_sec(m):
    """x = 0(막대 가운데선)에서 자른 모습: 가로 = 앞뒤(d, 오른쪽이 앞), 세로 = y"""
    return K.D.man_slice(m.rotate((0.0, 90.0, 0.0)), 0.0)


def draw():
    out = []
    dy_f = fig_dy()
    # ───────── 조립 그림 ─────────
    f = K.Fig(940, 960)
    sc = 3.95
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 막대 가운데를 세로로 자른 모습(오른쪽)", "h", "start", px=True)
    top = 56
    oy = top + 173.0 * sc
    f.at(340, oy, sc)
    f.board(cols=("D", "R"), rows=None)
    for i in range(2):
        _kind(f, guide2d(i), "guide", 0.95)
        f.path(box(AX[0] - TUN_W / 2, GUIDE_Y[i] - G_L / 2, AX[0] + TUN_W / 2, GUIDE_Y[i] + G_L / 2), "none", C_GUIDE[1], 0.9, 1.0, "3 2")
    f.path(plate2d(TH_FIG), C_DISC[0], C_DISC[1], 1.0, 0.95)
    for dyx in (R_CR - SIDE_GAP, -R_CR - SIDE_GAP):                   # 요크가 가장 높이·낮게 간 자리(점선)
        f.path(frame2d(dyx), "none", "#d97706", 1.0, 1.0, "5 3")
    _kind(f, yoke2d(dy_f), "yoke", 0.93)
    px_, py_ = pin_pos(TH_FIG)
    f.path(post2d(TH_FIG), C_DISC[0], C_DISC[1], 1.2)
    f.path(circ(HANDLE_R, 128, *AX), "none", "#94a3b8", 0.8, 1.0, "2 3")
    f.path(circ(K.SKEWER_D / 2 + 0.3, 32, px_, py_), C_SK[0], C_SK[1], 1.2)
    for i in range(2):
        for h in GUIDE_HOLES[i]:
            f.path(ring2d(*K.hole(h)), C_RING[0], C_RING[1], 1.0)
    for i in range(2):
        for h in GUIDE_HOLES[i]:
            p = K.hole(h)
            f.skewer_end(p[0], p[1], name=h, dy=(8.5 if i == 0 else -12.5))
    f.arc_arrow(AX[0], AX[1], 31.0, 200, 245)
    f.label(AX[0] - 29.0, AX[1] + 6 + dy_f, -76, 106.0, "홈 요크(주황)", "start")
    f.label(AX[0] - 20.0, AX[1] - 18.0, -76, 74.0, "크랭크 원판(파랑)", "start")
    f.label(px_ + 2.0, py_ + 4.0, 22, 134.0, "핀 기둥 + 손잡이 꼬치", "start")
    f.label(AX[0] - G_W / 2, GUIDE_Y[0] + 4.0, -76, 150.0, "위 안내(초록, 막대가 지나는 터널)", "start")
    f.label(AX[0] - G_W / 2, GUIDE_Y[1] - 4.0, -76, 28.0, "아래 안내", "start")
    f.dimension(48.0, AX[1] - R_CR + dy_f * 0 - SIDE_GAP, 48.0, AX[1] + R_CR - SIDE_GAP, "", (0, 0))
    f.text(50.0, AX[1] - 1.0, f"요크가 {STROKE_MODEL:g} mm 오가요", "s", "start")
    f.line(44.0, AX[1] - R_CR - SIDE_GAP, 52.0, AX[1] - R_CR - SIDE_GAP, "dim")
    f.line(44.0, AX[1] + R_CR - SIDE_GAP, 52.0, AX[1] + R_CR - SIDE_GAP, "dim")
    # 옆 자름면
    s2 = 3.95
    f.at(690, oy, s2)
    f.text(690 - 6 * s2 - 6, top - 22, "세로로 자른 모습: 오른쪽이 앞(손 쪽), 왼쪽이 뒤판", "s", "start", px=True)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0.0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T - 6, 0.0, 40.0, K.BASE_TOP), "#d9c9aa", "#9a7b4f", 1.0)
    f.path(box(-SK_BACK, AX[1] - K.SKEWER_D / 2, AX_FRONT, AX[1] + K.SKEWER_D / 2), C_SK[0], C_SK[1], 1.0)
    for g_ in _slices(side_sec(guide_solid(0))) + _slices(side_sec(guide_solid(1))):
        _kind(f, g_, "guide", 0.95)
    for g_ in _slices(side_sec(disc_solid(TH_FIG))):
        _kind(f, g_, "disc", 0.95)
    for g_ in _slices(side_sec(yoke_solid(dy_f))):
        _kind(f, g_, "yoke", 0.95)
    f.label(Y0 + T_Y / 2, AX[1] + dy_f + 36.0, 20, AX[1] + dy_f + 52.0, "요크 막대", "start", "s")
    f.label(PLATE_T / 2, AX[1] - 22.0, 18, AX[1] - 36.0, "원판", "start", "s")
    f.label(G_H / 2, GUIDE_Y[0] + 8.0, 18, GUIDE_Y[0] + 20.0, "안내 터널", "start", "s")
    f.label(-K.BOARD_T / 2, 30.0, -26, 24.0, "뒤판", "start", "s")
    y_note = oy - 8.0 * sc + 36
    K.notes(f, y_note, [
        "주황 빗금 = 요크(막대 포함), 파랑 = 크랭크 원판과 핀 기둥, 초록 = 안내, 회색 동그라미 = 멈춤 고리, 갈색 = 꼬치.",
        f"갈색 동그라미 = 꼬치 끝(파란 글자 = 꽂는 구멍): 안내 꼬치 J12·L12·J4·L4({GD_SK} mm 넷), 원판 축 {AX_H}({AX_SK} mm, 요크 뒤에 숨어요), 손잡이 꼬치({HANDLE_SK} mm, 핀 기둥 끝의 구멍).",
        f"점선 주황 = 요크가 가장 높이·가장 낮게 간 자리. 점선 동그라미 = 핀·손잡이가 도는 길(축에서 {R_CR:g} mm).",
        f"핀은 원을 그려도 홈 속에서 옆으로 미끄러져, 요크는 위아래로만 오가요. 오간 거리 = 크랭크 반지름 {R_CR:g} 의 2배 = {STROKE_MODEL:g} mm.",
    ], x=20)
    f.h = y_note + 4 * 18 + 24
    out.append(f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림"))
    out.append(draw_parts())
    out.append(draw_steps())
    return out


def draw_parts():
    f = K.Fig(940, 1040)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(모두 {sum(p['count'] for p in PARTS)}개)와 꼬치 자르기 표", "h", "start", px=True)
    # ① 요크
    s1 = 2.55
    f.text(20, 58, "① 홈 요크 1개 (납작하게 눕혀 뽑아요)", "t", "start", px=True)
    f.at(178, 80 + LUP * s1 + 8, s1)
    f.printed(yoke_plan(), 0.95)
    xb = SLOT_C + FR_HH
    f.dimension(-xb, -LD - 4, xb, -LD - 4, f"요크 가로 {2 * xb:.1f}", (0, 13))
    f.dimension(xb + 8, -LD, xb + 8, LUP, "", (0, 0))
    f.text(xb + 10, 0.0, f"세로 {LD + LUP:g}", "s", "start")
    f.dimension(-SLOT_C - SLOT_HW, -FR_HH - 4, SLOT_C + SLOT_HW, -FR_HH - 4, "", (0, 0))
    f.text(-6.0, -FR_HH - 11.0, f"홈 길이 {2 * (SLOT_C + SLOT_HW):.1f}", "s", "end")
    f.label(-SLOT_C, SLOT_HW, -52, 22.0, f"홈 폭 {2 * SLOT_HW:g}", "start", "s")
    f.label(0.0, LUP - 2, 12, LUP - 3, f"막대 폭 {ROD_W:g}, 두께 {T_Y:g}", "start", "s")
    f.label(SLOT_C + SLOT_HW + BAND / 2, FR_HH / 2, xb + 6, 20.0, f"테 폭 {BAND:g}", "start", "s")
    # ② 크랭크 원판
    s2 = 3.7
    f.text(470, 58, "② 크랭크 원판 1개 (뒤쪽 납작한 면이 바닥, 핀 기둥이 위로)", "t", "start", px=True)
    f.at(690, 90 + DISC_R * s2 + 6, s2)
    f.path(disc_plate_plan(), C_DISC[0], C_DISC[1], 1.2)
    f.path(circ(POST_R, 64, R_CR, 0.0), "#9ec5ff", C_DISC[1], 1.0)
    f.path(circ(K.FIT_D / 2, 48, R_CR, 0.0), "#ffffff", C_DISC[1], 1.0)
    f.path(circ(K.TURN_D / 2, 48), "#ffffff", C_DISC[1], 1.0)
    f.dimension(-DISC_R, DISC_R + 3, DISC_R, DISC_R + 3, f"원판 지름 {2 * DISC_R:g}", (0, -5))
    f.dimension(0.0, -DISC_R - 5, R_CR, -DISC_R - 5, f"축에서 핀·손잡이 구멍까지 {R_CR:g}", (0, 13))
    f.label(0.0, 0.0, -34, -20, f"축 구멍 지름 {K.TURN_D:g}", "end", "s")
    f.label(R_CR, 0.0, 30, -18, f"손잡이 꼬치 구멍 {K.FIT_D:g}", "start", "s")
    f.label(R_CR + POST_R * 0.7, POST_R * 0.7, 30, 14, f"핀 기둥 지름 {2 * POST_R:g}", "start", "s")
    f.label(-DISC_R + RIM_W / 2, 6.0, -DISC_R - 4, 6.0, f"가장자리 {RIM_W:g}", "end", "s")
    f.text(690, 90 + 2 * s2 * DISC_R + 6 + 50, f"판 두께 {PLATE_T:g}, 핀 기둥 끝까지 높이 {POST_TOP:g}", "s", px=True)
    # ③ 원판 옆 자름면
    y3 = 470
    f.text(20, y3, "③ 원판과 핀 기둥을 가로로 자른 모습(위가 앞)", "t", "start", px=True)
    s3 = 7.0
    f.at(290, y3 + 28 + s3 * POST_TOP, s3)
    sec = K.D.man_slice(disc_local().rotate((-90.0, 0.0, 0.0)), 0.0)
    for g_ in _slices(sec):
        f.path(g_, C_DISC[0], C_DISC[1], 1.0)
    f.dimension(-DISC_R - 3, 0.0, -DISC_R - 3, POST_TOP, "", (0, 0))
    f.text(-DISC_R - 5, 8.0, f"높이 {POST_TOP:g}", "s", "end")
    f.label(R_CR, HANDLE_BOT + 2, -24, 14.0, f"손잡이 구멍 깊이 {HANDLE_DEPTH:g}", "start", "s")
    f.label(12.0, PLATE_T / 2, -24, 9.0, f"판 두께 {PLATE_T:g}", "start", "s")
    # ④ 안내
    f.text(470, y3, "④ 안내 2개 (뒤판에 닿는 면이 바닥)", "t", "start", px=True)
    s4 = 5.0
    f.at(620, y3 + 30 + s4 * G_L / 2 + 6, s4)
    f.path(guide_plan(), C_GUIDE[0], C_GUIDE[1], 1.2)
    f.path(box(-TUN_W / 2, -G_L / 2, TUN_W / 2, G_L / 2), "none", C_GUIDE[1], 0.9, 1.0, "3 2")
    f.dimension(-G_W / 2, -G_L / 2 - 3, G_W / 2, -G_L / 2 - 3, f"{G_W:g}", (0, 12))
    f.dimension(G_W / 2 + 4, -G_L / 2, G_W / 2 + 4, G_L / 2, "", (0, 0))
    f.text(G_W / 2 + 6, 0.0, f"{G_L:g}", "s", "start")
    f.text(620, y3 + 30 + s4 * G_L + 52, f"높이 {G_H:g}, 꼬치 구멍 둘(간격 {2 * G_DX:g}), 터널 폭 {TUN_W:g}", "s", px=True)
    # ⑤ 안내 옆 자름면
    f.text(745, y3, "⑤ 안내를 세로로 자른 모습", "t", "start", px=True)
    s5 = 7.0
    f.at(770, y3 + 30 + s5 * G_H, s5)
    sec = K.D.man_slice(guide_local().rotate((0.0, 90.0, 0.0)), 0.0)
    for g_ in _slices(sec):
        f.path(g_, C_GUIDE[0], C_GUIDE[1], 1.2)
    f.text(810, y3 + 30 + s5 * G_H + 100, f"터널 앞뒤 {TUN_D1 - TUN_D0:.1f}", "s", px=True)
    f.text(810, y3 + 30 + s5 * G_H + 116, f"(막대 두께 {T_Y:g}, 한쪽 0.3 놂)", "s", px=True)
    # 꼬치 표
    x0, y0 = 30, 760
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 30 + 40 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개" + (f": {', '.join(sk['at'])} 구멍" if sk["at"] else ": 핀 기둥 끝의 작은 구멍"), "t", "start", px=True)
        f.text(x0 + 8, yy + 17, sk["use"], "s", "start", px=True)
    x1 = 520
    f.text(x1, y0 + 30, f"멈춤 고리(공용) 얇은 것 2 mm: {RINGS[2]}개(안내 꼬치 끝마다 1개)", "t", "start", px=True)
    f.text(x1, y0 + 52, f"두꺼운 것 4 mm: {RINGS[4]}개. 더 살 것: 없음(고무줄·끈 안 써요).", "t", "start", px=True)
    f.text(x1, y0 + 74, f"모두 256 mm 출력판 안에 들어가요(가장 긴 요크 {LD + LUP:g} mm).", "s", "start", px=True)
    f.h = y0 + 30 + 40 * len(SKEWERS) + 24
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    dy = fig_dy()
    yk = yoke2d(dy)
    disc_new = plate2d(TH_FIG)
    post_new = post2d(TH_FIG)
    ring_g = lambda hs: [ring2d(*K.hole(h)) for h in hs]
    px_, py_ = pin_pos(TH_FIG)
    hd = circ(K.SKEWER_D / 2 + 0.6, 32, px_, py_)
    gl, gr = guide2d(0), guide2d(1)
    gsk = [h for ab in GUIDE_HOLES for h in ab]
    st_title = "꼬치 옆모습(왼쪽이 뒤판, 오른쪽이 앞)"
    base_stack = [("뒤판", K.BOARD_T, "board")]
    steps = [
        dict(cap=f"꼬치를 표대로 잘라요({AX_SK} mm 1개, {GD_SK} mm 4개, {HANDLE_SK} mm 1개). 무대를 세워 놓아요.", text=[(0.0, 100.0, "뒤판이 앞을 봐요")]),
        dict(cap=f"{AX_H} 구멍에 {AX_SK} mm 꼬치를 꽂아요. 앞으로 5.5 mm 나와요.", sk=[AX_H],
             stack=base_stack + [("꼬치 앞으로 5.5", AX_FRONT, "gap")], stack_title=st_title),
        dict(cap="크랭크 원판의 가운데 구멍을 꼬치에 끼워 뒤판에 닿게 밀어요. 핀 기둥이 앞으로 서요.", new=[disc_new, post_new], sk_old=[AX_H],
             stack=base_stack + [("원판", PLATE_T, "new")], stack_title=st_title),
        dict(cap="요크 막대 끝에서 안내를 끼워 막대를 따라 밀고, 요크와 안내를 함께 밀어 홈을 핀 기둥에 씌워 안내를 뒤판에 붙여요.",
             new=[yk, gl, gr], old=[disc_new], sk_old=[AX_H],
             stack=base_stack + [("", 0.6, "gap"), ("요크·안내", G_H, "new")], stack_title=st_title),
        dict(cap=f"위 안내의 {GUIDE_HOLES[0][0]}·{GUIDE_HOLES[0][1]} 에 {GD_SK} mm 꼬치 둘을 꽂고, 꼬치 앞끝마다 얇은 고리를 끼워요.",
             new=ring_g(GUIDE_HOLES[0]), old=[disc_new, yk, gl, gr], sk=list(GUIDE_HOLES[0]), sk_old=[AX_H],
             stack=base_stack + [("안내", G_H, "old"), ("", RING_GAP, "gap"), ("고리2", RING_T, "ring")], stack_title=st_title),
        dict(cap=f"아래 안내도 위와 같은 방법으로: {GUIDE_HOLES[1][0]}·{GUIDE_HOLES[1][1]} 에 {GD_SK} mm 꼬치 둘을 꽂고 꼬치 앞끝마다 얇은 고리를 끼워요.",
             new=ring_g(GUIDE_HOLES[1]), old=[disc_new, yk, gl, gr] + ring_g(GUIDE_HOLES[0]), sk=list(GUIDE_HOLES[1]), sk_old=[AX_H] + list(GUIDE_HOLES[0]),
             stack=base_stack + [("안내", G_H, "old"), ("", RING_GAP, "gap"), ("고리2", RING_T, "ring")], stack_title=st_title),
        dict(cap=f"{HANDLE_SK} mm 꼬치를 핀 기둥 끝의 작은 구멍에 바닥에 닿을 때까지 꽂아요({HANDLE_DEPTH:g} mm 가 들어가요). 손잡이예요.", new=[hd],
             old=[disc_new, yk, gl, gr] + ring_g(gsk), sk_old=[AX_H] + gsk),
        dict(cap="손잡이를 돌려요. 요크가 위아래로 곧게 오가요. 반대로도 돌려 봐요.", old=[disc_new, yk, gl, gr, hd] + ring_g(gsk),
             sk_old=[AX_H] + gsk, spin=[(AX[0], AX[1], 31.0, 120, 165)], arrows=[(AX[0] + 40, AX[1] - 8, AX[0] + 40, AX[1] + 8), (AX[0] + 46, AX[1] + 8, AX[0] + 46, AX[1] - 8)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("D", "R"), rows=(1, 15), turn=0, per_row=4, pw=240,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    """조립 좌표(x·y 뒤판, d 는 뒤판 앞면에서 앞). 요크·원판은 그림 자세(원판 50도, 요크는 핀에 얹힌 자리)"""
    dy = rest_dy(TH_FIG)
    sk = lambda h: dict(kind="skewer", len=GD_SK, at=h, solid=_sk(*K.hole(h), -GD_BACK, GD_FRONT))
    rg = lambda h: dict(kind="ring", t=2, solid=_ring(*K.hole(h), G_RING_D0))
    return dict(
        turn=0,
        view=dict(az=-28, el=18, zoom=1.1),
        steps=[
            dict(text="무대는 세워서 써요. 뒤판이 앞을 보고 바닥판이 아래에 깔려 있어요. "
                      f"꼬치를 표대로 잘라요: {AX_SK} mm 1개, {GD_SK} mm 4개, {HANDLE_SK} mm 1개예요.", add=[]),
            dict(text=f"{AX_SK} mm 꼬치를 {AX_H} 구멍에 꼭 끼워요. 뒤로 3.5 mm 나오고 앞으로 5.5 mm 나와요. 원판의 축이 돼요.",
                 add=[dict(kind="skewer", len=AX_SK, at=AX_H, solid=axis_skewer())]),
            dict(text="크랭크 원판의 가운데 구멍을 꼬치에 끼워 뒤판에 닿게 밀어요. 핀 기둥이 앞으로 서요. 원판이 가볍게 돌아야 해요.",
                 add=[dict(kind="print", file="093-disc.stl", solid=disc_solid(TH_FIG))]),
            dict(text="요크의 위 막대 끝에 안내 하나, 아래 막대 끝에 안내 하나를 끼워 막대를 따라 밀어요. 그다음 요크와 안내를 함께 앞에서 밀어 긴 홈을 핀 기둥에 씌우고 안내 둘을 뒤판에 붙여요.",
                 add=[dict(kind="print", file="093-yoke.stl", solid=yoke_solid(dy)),
                      dict(kind="print", file="093-guide.stl", solid=guide_solid(0)),
                      dict(kind="print", file="093-guide.stl", solid=guide_solid(1))]),
            dict(text=f"위 안내의 꼬치 구멍 {GUIDE_HOLES[0][0]}, {GUIDE_HOLES[0][1]} 에 {GD_SK} mm 꼬치 둘을 앞에서 끼워 뒤판 구멍까지 밀고, 꼬치 앞끝마다 얇은 고리를 끼워요.",
                 add=[sk(h) for h in GUIDE_HOLES[0]] + [rg(h) for h in GUIDE_HOLES[0]]),
            dict(text=f"아래 안내도 위와 같은 방법으로 해요. {GUIDE_HOLES[1][0]}, {GUIDE_HOLES[1][1]} 에 {GD_SK} mm 꼬치 둘을 앞에서 끼워 뒤판 구멍까지 밀고, 꼬치 앞끝마다 얇은 고리를 끼워요. 막대가 터널 속에서 매끄럽게 미끄러져야 해요.",
                 add=[sk(h) for h in GUIDE_HOLES[1]] + [rg(h) for h in GUIDE_HOLES[1]]),
            dict(text=f"{HANDLE_SK} mm 꼬치를 핀 기둥 끝의 작은 구멍에 바닥에 닿을 때까지 꽂아요({HANDLE_DEPTH:g} mm 가 들어가요). 손잡이예요.",
                 add=[dict(kind="skewer", len=HANDLE_SK, solid=handle_solid(TH_FIG))]),
            dict(text="손잡이를 잡고 천천히 돌려요. 요크와 막대가 위아래로 곧게 오가요. 반대 방향으로도 돌려 봐요.", add=[]),
        ])
