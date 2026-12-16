# 090 편심 요크 변형(구멍판 방식) — 둥근 편심 원판이 길쭉한 요크(긴 구멍이 뚫린 틀) 안에서 위아래로 미끄러지고,
# 요크와 막대는 고정 안내 두 곳을 지나며 흔들림 없이 가로로만 왕복한다.
# 3D 모델 src/mm507/models/m090.ts, 키트 src/mm507/kit/k089.ts(eccentricSheave·slotYoke·rodGuide), 설계표 docs/mm507-sheets/090.md.
# 좌표(mm) = 모델 × 50. x 오른쪽 +, y 위 +, d = 뒤판 앞면에서 앞으로 잰 거리(뒤판은 d −6~0).
#
# 원본과 같은 것: 원판 반지름 25(모델 0.5), 편심량 12.5(0.25), 긴 구멍의 곧은 옆벽 반길이 21(0.42), 요크 테 폭 7.5(0.15),
#   막대 높이 7(0.14), 좌우 막대 하나씩, 원판은 구멍의 왼쪽·오른쪽 안벽만 밀고 위아래로는 헛돌아서 요크는 가로로만 움직인다.
#   왕복 거리는 편심량의 2배(25)다. 틈은 모델 0.1 mm 를 출력에 맞게 0.3 mm 로 키웠다(양쪽 합).
# 출력으로 바꾼 곳:
#   · 축 자리 K8(모델 y 87.5 → 90, 2.5 mm), 안내 두 곳은 구멍 격자에 맞춰 x ±55 → ±60(5 mm). 안내는 구멍 둘(위·아래 10 mm)로 뒤판에 꽂는다.
#   · 원판 앞쪽에 요크 구멍보다 넓은 테(앞 테 지름 58)를 붙여, 요크가 원판에서 앞으로 빠지지 않게 했다. 안내의 터널은 앞뒤 0.3 mm 만 놀게 한다.
#   · 손잡이는 모델에 없다. 원판 앞 테에 꼬치 손잡이를 꽂는 구멍(축에서 25 mm, 요크 앞으로 나온다)을 냈다.
#   · 원판은 앞 테를 바닥에 놓고 뽑는다(속은 뒤쪽이 열린 칸이라 받침이 필요 없고 가볍다).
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

NO = 90
NAME = "편심 요크 변형"
MODEL = "m090"

# ═════════════════ 모델 값 → 치수 ═════════════════
M_AX = (0.0, 87.5)                 # 모델 축 (0, 1.75) × 50
R = 0.5 * K.UNIT                   # 편심 원판 반지름 25
E = 0.25 * K.UNIT                  # 편심량 12.5
STROKE_MODEL = 2 * E               # 행정 25 = 편심량의 2배
SLOT_GAP = 0.3                     # 원판과 긴 구멍 안벽 사이 틈(양쪽 합). 모델은 0.1 mm
HW = R + SLOT_GAP / 2              # 긴 구멍 반폭 25.15
HS = 0.42 * K.UNIT                 # 긴 구멍 곧은 옆벽 반길이 21
BAND = 0.15 * K.UNIT               # 요크 테 폭 7.5
HWO = HW + BAND                    # 요크 바깥 반폭
ROD_H = 0.14 * K.UNIT              # 막대 높이 7
M_GUIDE_X = 1.1 * K.UNIT           # 모델의 안내 자리 ±55

AX_H = "K8"
AX = K.hole(AX_H)                  # (0, 90)
GUIDE_HOLES = (("E7", "E9"), ("Q7", "Q9"))
GUIDE_X = [K.hole(a)[0] for a, _ in GUIDE_HOLES]          # −60, 60
GUIDE_Y = [(K.hole(a)[1], K.hole(b)[1]) for a, b in GUIDE_HOLES]

# ── 앞뒤(d) 쌓기 ──
Y0, Y1 = 4.0, 10.0                 # 요크 뒷면·앞면(두께 6)
T_Y = Y1 - Y0
PL0 = 4.0                          # 원판 몸통(테두리 고리) 뒷면
PL1 = Y1 + 0.6                     # 원판 몸통 앞면 = 앞 테 뒷면(요크 앞면에서 0.6 띄움)
FL_T = 3.0                         # 앞 테 두께
D_FR = PL1 + FL_T                  # 원판 앞면 13.6
D_BOSS = 0.0                       # 원판 뒤 돋을이 뒤판에 닿음
COL_R, D_COL = 7.0, 1.0            # 손잡이 구멍을 받치는 기둥(뒤판에서 1 mm 띄움, 구멍 막힌 끝 두께 2.6)
R_FL = 29.0                        # 앞 테 반지름
RIM_W = 2.5                        # 원판 가장자리 고리 두께
HUB_R = 6.0
RIB_W = 3.0
HANDLE_SK, HANDLE_FREE = 40, 30    # 손잡이 꼬치 40 mm: 10 mm 는 구멍 속, 30 mm 가 앞으로
HANDLE_DEPTH = HANDLE_SK - HANDLE_FREE
HANDLE_BOT = D_FR - HANDLE_DEPTH   # 3.6
HANDLE_R = 2 * E                   # 손잡이가 축에서 떨어진 거리 25
RING_T = 2.0
RING_GAP = 0.4                     # 고리와 부품 사이 놀음
AX_SK = 25                         # 축 꼬치 길이(뒤 2 + 뒤판 6 + 앞 17)
SK_BACK = K.BOARD_T + 2.0          # 꼬치가 뒤판 앞면에서 뒤로 나간 길이 8
SK_FRONT = AX_SK - SK_BACK         # 앞끝 d = 17
AX_RING_D0 = D_FR + RING_GAP       # 앞 고리 14.0~16.0

# ── 요크(막대) ──
ROD_L = 90.0                       # 요크 가운데에서 막대 끝까지
# ── 안내 ──
G_L = 24.0                         # 안내 앞뒤(가로) 길이
G_W = 31.0                         # 위아래 폭
G_H = 13.0                         # 높이(뒤판에서 앞으로)
G_DY = 10.0                        # 꼬치 구멍이 터널 가운데에서 떨어진 거리
TUN_H = ROD_H + 0.8                # 터널 높이(위아래) 7.8
TUN_D0, TUN_D1 = Y0 - 0.3, Y1 + 0.3  # 터널 앞뒤 3.7~10.3
G_RING_D0 = G_H + RING_GAP         # 안내 꼬치 고리 13.4~15.4
FINGER_D, FINGER_LEN = 16.0, 15.0  # 손가락 굵기(지름)와 꼬치 끝을 감싸 쥐는 길이

# ── 꼬치 ──
SKEWERS = [
    dict(len=AX_SK, count=1, use="원판 축(원판이 이 둘레를 돌아요)", at=[AX_H]),
    dict(len=25, count=4, use="안내 꼬치(안내 하나에 둘)", at=[h for ab in GUIDE_HOLES for h in ab]),
    dict(len=HANDLE_SK, count=1, use="손잡이(원판 앞 테의 작은 구멍에 꽂음)", at=[]),
]
RINGS = {2: 5, 4: 0}
BUY = []

MU_LIST = (0.3, 0.5)
HAND_N = 10.0                      # 손잡이 꼬치 끝을 옆으로 미는 힘


# ═════════════════ 기본 도구 ═════════════════
def circ(r, n=128, x=0.0, y=0.0):
    return Point(x, y).buffer(r, n // 4)


def stadium(hw, hs):
    return LineString([(0.0, -hs), (0.0, hs)]).buffer(hw, 64)


def cyl_d(r, d0, d1, x=0.0, y=0.0, n=48):
    return K.prism(circ(r, n, x, y), d0, d1)


# ═════════════════ 요크 ═════════════════
def yoke_plan():
    """요크를 앞에서 본 모양(원점 = 긴 구멍 가운데): 스타디움 테 + 좌우 막대"""
    frame = stadium(HWO, HS).difference(stadium(HW, HS))
    rods = unary_union([box(-ROD_L, -ROD_H / 2, -HWO + 1.0, ROD_H / 2), box(HWO - 1.0, -ROD_H / 2, ROD_L, ROD_H / 2)])
    return unary_union([frame, rods])


@lru_cache(None)
def yoke_local():
    return K.prism(yoke_plan(), Y0, Y1)


@lru_cache(None)
def yoke_frame_local():
    return K.prism(stadium(HWO, HS).difference(stadium(HW, HS)), Y0, Y1)


def yoke_frame_solid(xy=0.0, dy=0.0):
    return yoke_frame_local().translate((AX[0] + xy, AX[1] + dy, 0.0))


def yoke_solid(xy=0.0, dy=0.0, dd=0.0):
    return yoke_local().translate((AX[0] + xy, AX[1] + dy, dd))


def yoke_print():
    return yoke_local().translate((0.0, 0.0, -Y0))


# ═════════════════ 편심 원판(로컬: 원점 = 축, 원판 가운데 = (E, 0)) ═════════════════
def disc_cavity_plan():
    """뒤쪽이 열린 칸(속 비움): 가장자리 고리 안쪽 − 축 둘레 통 − 손잡이 기둥 − 가로·세로 살"""
    inner = circ(R - RIM_W, 128, E, 0.0)
    solid = unary_union([circ(HUB_R, 64, 0.0, 0.0), circ(COL_R, 64, 2 * E, 0.0),
                         box(0.0, -RIB_W / 2 - 0.5, 2 * E, RIB_W / 2 + 0.5),
                         box(E - RIB_W / 2, -R, E + RIB_W / 2, R)])
    return inner.difference(solid)


def disc_body_plan():
    """원판 몸통(앞 테 뒤쪽)을 뒤에서 본 모양: 둥근 판 − 칸"""
    return circ(R, 128, E, 0.0).difference(disc_cavity_plan())


@lru_cache(None)
def disc_local():
    body = K.prism(disc_body_plan(), PL0, PL1 + 0.01)
    boss = cyl_d(HUB_R, D_BOSS, PL0 + 0.01, 0.0, 0.0, 64)
    col = cyl_d(COL_R, D_COL, PL0 + 0.01, 2 * E, 0.0, 64)
    fl = K.prism(circ(R_FL, 128, E, 0.0), PL1, D_FR)
    m = body + boss + col + fl
    m = m - K.prism(K.turn_hole(0.0, 0.0), D_BOSS - 1.0, D_FR + 1.0)
    m = m - K.prism(K.fit_hole(2 * E, 0.0), HANDLE_BOT, D_FR + 1.0)
    return m


def disc_solid(theta, ox=0.0, oy=0.0):
    return disc_local().rotate((0, 0, theta)).translate((AX[0] + ox, AX[1] + oy, 0.0))


def disc_print():
    """앞면이 바닥(앞 테가 먼저 깔림), 뒤쪽이 위로 열린 칸"""
    return disc_local().rotate((180.0, 0.0, 0.0)).translate((0.0, 0.0, D_FR))


def handle_local():
    return mf.Manifold.cylinder(HANDLE_SK, K.SKEWER_D / 2, K.SKEWER_D / 2, 32).translate((2 * E, 0.0, HANDLE_BOT))


def handle_solid(theta, ox=0.0, oy=0.0):
    return handle_local().rotate((0, 0, theta)).translate((AX[0] + ox, AX[1] + oy, 0.0))


def handle_pos(theta):
    return (AX[0] + HANDLE_R * math.cos(math.radians(theta)), AX[1] + HANDLE_R * math.sin(math.radians(theta)))


# ═════════════════ 안내 ═════════════════
def guide_plan():
    return box(-G_L / 2, -G_W / 2, G_L / 2, G_W / 2).difference(unary_union([K.fit_hole(0.0, -G_DY), K.fit_hole(0.0, G_DY)]))


# (안내 하나의 가로 길이는 G_L. 구멍 둘은 위아래 G_DY 씩 떨어진 곳에 있다.)
@lru_cache(None)
def guide_local():
    m = K.prism(guide_plan(), 0.0, G_H)
    # 터널은 안내를 가로로 꿰뚫는다(위에서 보면 네모: 가로 G_L, 위아래 TUN_H, 앞뒤 TUN_D0~TUN_D1)
    tun = mf.Manifold.cube((G_L + 2.0, TUN_H, TUN_D1 - TUN_D0)).translate((-G_L / 2 - 1.0, -TUN_H / 2, TUN_D0))
    return m - tun


def guide_solid(i, dx=0.0, dy=0.0):
    return guide_local().translate((GUIDE_X[i] + dx, AX[1] + dy, 0.0))


def guide_print():
    return guide_local()


# ═════════════════ 부품 표 ═════════════════
PARTS = [
    dict(file="090-yoke.stl", label="길쭉한 요크(긴 구멍 틀 + 좌우 막대, 한 몸)", count=1, make=yoke_print,
         pose="납작하게 눕혀 뽑아요(받침 없어요)"),
    dict(file="090-disc.stl", label="편심 원판(원판 + 앞 테 + 손잡이 구멍, 한 몸)", count=1, make=disc_print,
         pose="앞 테(넓은 면)를 바닥에 놓고 뽑아요. 뒤쪽이 위로 열린 칸이라 받침 없어요"),
    dict(file="090-guide.stl", label="안내(가로 터널 + 꼬치 구멍 둘)", count=2, make=guide_print,
         pose="뒤판에 닿는 면을 바닥에 놓고 뽑아요(터널은 7.8 mm 폭이라 받침 없어요)"),
]


# ═════════════════ 무대·꼬치·고리 입체(조립 좌표) ═════════════════
def _box3(x0, x1, y0, y1, d0, d1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, d1 - d0)).translate((x0, y0, d0))


def _sk(x, y, d0, d1, r=None):
    r = K.SKEWER_D / 2 if r is None else r
    return mf.Manifold.cylinder(d1 - d0, r, r, 32).translate((x, y, d0))


def _ring(x, y, d0, t=RING_T):
    g = circ(K.RING_OD / 2, 64, x, y).difference(circ(K.RING_D / 2, 48, x, y))
    return K.prism(g, d0, d0 + t)


def axis_skewer():
    return _sk(AX[0], AX[1], -SK_BACK, SK_FRONT)


def axis_ring():
    return _ring(AX[0], AX[1], AX_RING_D0)


def guide_skewers(i):
    return [_sk(*K.hole(h), -SK_BACK, SK_FRONT) for h in GUIDE_HOLES[i]]


def guide_rings(i):
    return [_ring(*K.hole(h), G_RING_D0) for h in GUIDE_HOLES[i]]


def board_slab():
    return _box3(-115.0, 115.0, 3.0, 173.0, -K.BOARD_T, 0.0)


def base_slab():
    return _box3(-120.0, 120.0, 0.0, K.BASE_TOP, -33.0, 63.0)


def statics(dxs=(0.0, 0.0), dys=(0.0, 0.0)):
    """움직이지 않는 것(안내는 꼬치 놀음만큼 비킬 수 있음). 이름 → 입체"""
    st = {"뒤판": board_slab(), "바닥판": base_slab(), "축 꼬치": axis_skewer(), "앞 고리": axis_ring()}
    for i, nm in enumerate(("왼쪽", "오른쪽")):
        st[f"{nm} 안내"] = guide_solid(i, dxs[i], dys[i])
    return st


def fixed_extras():
    """안내 꼬치·고리(안내와 함께 움직이지 않는 뒤판 쪽 부품)"""
    out = {}
    for i, nm in enumerate(("왼쪽", "오른쪽")):
        for j, s in enumerate(guide_skewers(i)):
            out[f"{nm} 안내 꼬치{j + 1}"] = s
        for j, s in enumerate(guide_rings(i)):
            out[f"{nm} 안내 고리{j + 1}"] = s
    return out


# ═════════════════ 움직임(실제 입체로 요크를 원판에 밀려 따라가게 함) ═════════════════
def _vol(a, b):
    ba, bb = a.bounding_box(), b.bounding_box()
    if any(ba[j] >= bb[j + 3] - 1e-9 or bb[j] >= ba[j + 3] - 1e-9 for j in range(3)):
        return 0.0
    return float((a ^ b).volume())


def follow(xy_prev, theta, ox=0.0, oy=0.0):
    """원판이 theta 도에 있을 때, 요크(가로로만 움직임)가 원판 벽에 밀려 있는 자리. 겹치면 입체로 이분해서 닿는 곳까지 되돌림"""
    d = disc_solid(theta, ox, oy)
    xd = ox + E * math.cos(math.radians(theta))
    if _vol(d, yoke_solid(xy_prev)) <= 1e-3:
        return xy_prev
    sg = 1.0 if xy_prev > xd else -1.0
    lo, hi = 0.0, abs(xy_prev - xd)
    for _ in range(24):
        mid = (lo + hi) / 2
        if _vol(d, yoke_solid(xd + sg * mid)) > 1e-3:
            hi = mid
        else:
            lo = mid
    return xd + sg * lo


@lru_cache(None)
def simulate(direction=1, revs=3, step=2.0):
    """원판을 direction(+1 반시계, −1 시계)으로 revs 바퀴 돌리며 요크 자리를 입체로 따라감. [(각, 요크 x)]"""
    n = int(round(360.0 * revs / step))
    xy, out = 0.0, []
    for k in range(n + 1):
        th = direction * step * k
        xy = follow(xy, th)
        out.append((th, xy))
    return tuple(out)


def motion_stats():
    fw = simulate(1)
    bw = simulate(-1)
    per = int(round(360.0 / 2.0))
    xs = [x for _, x in fw[per:]]                 # 첫 바퀴는 자리잡는 동안이라 뺌
    xb = [x for _, x in bw[per:]]
    st = dict(lo=min(xs), hi=max(xs), stroke=max(xs) - min(xs), b_lo=min(xb), b_hi=max(xb), b_stroke=max(xb) - min(xb))
    st["rev_diff"] = max(abs(fw[per * r][1] - fw[per][1]) for r in (2, 3))        # 0도 자리에서 바퀴마다 요크 자리가 얼마나 어긋나는지
    st["rev_diff_b"] = max(abs(bw[per * r][1] - bw[per][1]) for r in (2, 3))
    # 방향 바꾸는 곳에서 요크가 가만히 있는 원판 각(헛걸음): 2도 걸음에서 요크가 안 움직인 걸음 수
    idle = []
    for seq in (fw, bw):
        run, runs = 0, []
        for i in range(per, len(seq)):
            if abs(seq[i][1] - seq[i - 1][1]) < 1e-3:
                run += 1
            else:
                if run:
                    runs.append(run)
                run = 0
        runs.append(run)
        idle.append(runs)
    st["idle"] = [r * 2.0 for r in idle[0] if r]
    st["idle_b"] = [r * 2.0 for r in idle[1] if r]
    # 매 걸음 겹침: 원판·요크 사이(세로로는 안 닿음)
    worst = 0.0
    for seq in (fw[::3], bw[::3]):
        for th, x in seq:
            worst = max(worst, _vol(disc_solid(th), yoke_solid(x)))
    st["overlap"] = worst
    return st


def yoke_x_at(theta_deg):
    """그림용: 원판이 반시계로 theta 도일 때(막 지나온 방향 = 줄어드는 쪽 기준) 요크 가운데 x"""
    xd = E * math.cos(math.radians(theta_deg))
    return xd + (SLOT_GAP / 2 if math.sin(math.radians(theta_deg)) > 0 else -SLOT_GAP / 2)


# ═════════════════ 끼임(기울어 끼임) 계산 ═════════════════
def _tunnel_ends(span_g=None, gl=None):
    """두 터널의 가로 끝 네 곳(왼쪽 터널 바깥·안쪽, 오른쪽 터널 안쪽·바깥)의 x"""
    span_g = abs(GUIDE_X[1]) if span_g is None else span_g
    gl = G_L if gl is None else gl
    return [-(span_g + gl / 2), -(span_g - gl / 2), (span_g - gl / 2), (span_g + gl / 2)]


def jam_modes(rod_h=ROD_H, tun_h=TUN_H):
    """막대가 두 터널 속에서 닿을 수 있는 짝을 입체 치수로 가려냄. 막대 안쪽·바깥 끝 네 곳 × 위·아래 면 = 여덟 곳 중 두 곳이 동시에 닿는 24가지를
    하나씩 놓아 보고, 그 자세에서 네 터널 끝 모두에서 막대가 터널 밖으로 나가지 않는 것만 남긴다.
    돌려주는 값: [(닿는 곳 둘, 막대 기울기(라디안), 막대 높이 어긋남)]"""
    c = (tun_h - rod_h) / 2
    ends = _tunnel_ends()
    cts = [(k, sg) for k in range(4) for sg in (1, -1)]      # sg = +1 천장, −1 바닥
    out = []
    for (k1, s1), (k2, s2) in itertools.combinations(cts, 2):
        if k1 == k2:
            continue
        x1, x2 = ends[k1], ends[k2]
        if s1 == s2:
            phi, y0 = 0.0, s1 * c
        else:
            phi = (s2 * c - s1 * c) / (x2 - x1)
            y0 = s1 * c - phi * x1
        if all(abs(y0 + phi * xe) <= c + 1e-9 for xe in ends):
            out.append((((k1, s1), (k2, s2)), phi, y0))
    return out


def jam_capacity(mu_g, mu_d, hs=E, rod_h=ROD_H):
    """요크를 한쪽으로 밀 때 안내 마찰이 막을 수 있는 힘이 미는 힘의 몇 배인지(1 미만이면 안 끼임).
    요크가 받는 힘: 원판이 긴 구멍 벽을 미는 힘 P(원판 가운데 높이 h 에서) + 벽을 타고 미끄러지는 마찰 mu_d·P(세로) + 터널 모서리에서 받는 수직 반력 N 과 마찰 mu_g·N(가로).
    jam_modes 로 가려낸 자세(두 곳이 닿는 짝)마다 힘·돌림힘 균형으로 N 을 풀고(음수면 그 자세는 못 버팀), 마찰이 가장 큰 경우를 돌려준다.
    한 면에 납작 붙은 자세는 수직 반력 합이 mu_d·P 로 정해져 마찰이 mu_g·mu_d·P 를 넘지 못한다."""
    best = mu_g * mu_d
    ends = _tunnel_ends()
    modes = jam_modes(rod_h)
    for xy in np.linspace(-E, E, 6):
        for h in np.linspace(-hs, hs, 11):
            for s in (1, -1):
                for v in (1, -1):
                    fyl = s * mu_d
                    b = -np.array([fyl, v * HW * fyl - h * v])
                    for ((k1, s1), (k2, s2)), _, _ in modes:
                        cols = []
                        for k, sg in ((k1, s1), (k2, s2)):
                            fy, fx, yk = -sg, -v * mu_g, sg * rod_h / 2
                            cols.append([fy, (ends[k] - xy) * fy - yk * fx])
                        try:
                            n = np.linalg.solve(np.array(cols).T, b)
                        except np.linalg.LinAlgError:
                            continue
                        if (n < -1e-9).any():
                            continue
                        best = max(best, mu_g * float(n.sum()))
    return best


# ═════════════════ 안내 글 ═════════════════
IDLE_DEG = math.degrees(math.acos(1 - SLOT_GAP / E))          # 방향을 바꿀 때마다 요크가 서 있는 원판 각(계산)
STROKE_OUT = 2 * E - SLOT_GAP                                 # 틈 때문에 실제로 오가는 거리

GUIDE = dict(
    principle="편심 원판은 축이 한가운데에서 12.5 mm 비켜 있는 둥근 판이에요(축이 비킨 것을 편심이라고 해요). 이 원판이 요크 안에서 돌아요. "
              "요크는 가운데에 세로로 긴 구멍이 뚫린 틀이에요. 원판이 돌면 긴 구멍의 왼쪽 안벽과 오른쪽 안벽을 번갈아 밀어서 요크가 좌우로 움직여요. "
              "원판이 위아래로 오르내리는 움직임은 긴 구멍 안에서 미끄러져 없어져요. 그래서 요크와 거기 달린 막대는 옆으로 흔들리지 않고 가로로만 왕복해요. "
              "89번은 둥근 띠에 막대가 달려서 막대가 옆으로 흔들렸는데, 90번은 길쭉한 요크로 바꿔서 흔들림이 없어요. "
              "왕복하는 거리는 비킨 거리의 2배(25 mm)예요. 막대는 고정된 안내(막대가 지나가는 네모 터널) 두 곳을 지나가요.",
    steps=[
        "꼬치를 표대로 잘라요. 25 mm 5개와 40 mm 1개예요. 자른 끝은 사포로 매끈하게 다듬어요. 무대는 세워 놓아요.",
        f"뒤판 {AX_H} 구멍에 25 mm 꼬치를 뒤에서 꼭 끼워요. 앞으로 17 mm 나오고 뒤로 2 mm 남아요.",
        "원판을 앞 테(넓은 면)가 바닥으로 가게 놓고, 요크의 긴 구멍을 원판 위에서 씌워요. 원판 앞 테가 요크를 막아 줘서 요크가 앞으로 빠지지 않아요. "
        f"그다음 원판의 가운데 구멍을 {AX_H} 꼬치 앞끝에 맞춰 둘을 함께 끼우고, 원판 뒤쪽 가운데의 동그란 돋을(볼록한 자리)이 뒤판에 닿을 때까지 밀어요. 막대 둘이 좌우로 뻗어요.",
        "꼬치 앞끝에 얇은 고리 1개를 끼워 원판이 빠지지 않게 해요. 원판이 가볍게 돌아야 해요.",
        f"왼쪽 막대 끝에서 안내를 끼워 밀어, 안내의 꼬치 구멍 둘을 {GUIDE_HOLES[0][0]}, {GUIDE_HOLES[0][1]} 에 맞춰요. 25 mm 꼬치 둘을 안내 구멍에 앞에서 끼워 뒤판 구멍까지 꼭 밀고, "
        "꼬치 끝마다 얇은 고리를 끼워요. 막대가 터널 속에서 매끄럽게 미끄러져야 해요.",
        f"오른쪽도 같게 해요. 오른쪽 막대 끝에서 안내를 끼워 {GUIDE_HOLES[1][0]}, {GUIDE_HOLES[1][1]} 에 맞추고, 25 mm 꼬치 둘과 얇은 고리 둘을 끼워요.",
        "40 mm 꼬치를 원판 앞 테의 작은 구멍에 10 mm 깊이로 끝까지 꽂아요. 손잡이예요. 요크 앞으로 나와서 손가락으로 잡기 좋아요.",
        "손잡이를 잡고 천천히 돌려요. 요크가 좌우로 오가요. 반대 방향으로도 돌려 봐요.",
    ],
    ask=["원판이 한 바퀴 돌면 요크는 몇 번 오가나요? 요크가 가장 오른쪽에 있을 때 원판의 가운데는 축에서 어느 쪽에 있나요?",
         "요크가 맨 끝에서 방향을 바꿀 때 손잡이를 조금 돌려도 요크가 가만히 있어요. 왜 그럴까요? 반대 방향으로 돌리면 요크의 움직임은 어떻게 달라지나요?"],
    simplify=[
        "원판 반지름 25 mm, 비킨 거리 12.5 mm, 긴 구멍의 곧은 옆벽 반길이 21 mm, 요크 테 폭 7.5 mm, 막대 높이 7 mm, 좌우 막대 하나씩은 모델과 같아요. 왕복 거리는 비킨 거리의 2배예요.",
        f"원판과 긴 구멍 벽 사이 틈은 모델 0.1 mm 를 {SLOT_GAP:g} mm 로 키웠어요(출력이 조금 틀려도 돌아가게). 그래서 방향을 바꿀 때 원판이 약 {IDLE_DEG:.0f}도 헛돌고 그동안 요크가 서 있어요. "
        "원판 가운데는 맨 끝에서 옆으로 아주 천천히 움직여서, 0.3 mm 비키는 데도 그만큼 돌아야 하기 때문이에요. "
        f"왕복 거리도 틈만큼 줄어 {STROKE_OUT:.1f} mm 가 돼요.",
        f"원판 축 {AX_H} 는 모델보다 2.5 mm 위(모델 87.5 mm, 여기 90 mm)예요. 안내 두 곳은 구멍 격자에 맞춰 모델의 가로 55 mm 를 60 mm 로 옮겼어요. "
        "안내는 꼬치 둘로 뒤판에 꽂는 네모 터널이고, 모델의 기둥 대신이에요. 안내를 옮겨서 막대는 양쪽 같은 길이(90 mm)로 했어요. 모델은 왼쪽 75 mm, 오른쪽 82.5 mm 예요.",
        "원판 앞에 요크의 긴 구멍보다 넓은 테(지름 58 mm)를 붙였어요. 요크가 원판에서 앞으로 빠지지 않게 하려는 거예요. 모델에는 없어요. "
        "뒤쪽은 안내 터널이 요크를 앞뒤 0.3 mm 만 놀게 잡아요.",
        "손잡이는 모델에 없어요. 앞 테에 꼬치를 꽂는 구멍을 축에서 25 mm 떨어진 곳에 냈어요. 손잡이가 요크보다 앞으로 나와서 손가락 자리가 있어요.",
        "원판 속은 뒤쪽이 열린 칸으로 비웠어요. 가볍고 받침 없이 뽑혀요. 원판 뒤쪽 가운데 돋을이 뒤판에 닿아서 별도 고리는 필요 없어요.",
    ],
    note="요크는 눕혀서, 원판은 앞 테(넓은 면)를 바닥에 놓아서, 안내는 뒤판에 닿는 면을 바닥에 놓아서 뽑아요. 모두 받침(서포트) 없이 뽑혀요. "
         "원판과 긴 구멍 사이 틈이 0.3 mm 로 좁아서, 원판이 꽉 끼면 원판 가장자리를 사포로 살짝 다듬어요. 채움 20퍼센트 이상, 벽 3겹으로 해요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지"""
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


def _dist(a, b, search=30.0):
    return float(a.min_gap(b, search))


def _grip(theta, lo_d, hi_d):
    hx, hy = handle_pos(theta)
    return _sk(hx, hy, lo_d, hi_d)


def _slices(g):
    return list(g.geoms) if hasattr(g, "geoms") else [g]


def _follow_fast(prev, xd, ge):
    """입체로 잰 반틈 ge 를 쓰는 빠른 따라가기(놀음 조합 검사용)"""
    return min(max(prev, xd - ge), xd + ge)


def _modulus(g):
    """단면(shapely)의 굽힘 단면 계수의 최솟값(굽히는 방향을 15 도씩 돌려 가며). mm 세제곱"""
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
    """손잡이 꼬치 끝을 옆으로 HAND_N 밀 때, 꼬치가 구멍 입구와 바닥 두 곳에서 받쳐지므로 바닥 쪽 반력 = HAND_N × (꼬치가 나온 길이 / 구멍 깊이).
    이 힘이 구멍 바닥에서 기둥을 앞 테 쪽으로 구부리는 돌림힘을, 기둥을 d 0.5 mm 마다 실제 입체에서 잘라(서 뽑는 층이 기둥을 가로지르므로 층 사이 응력)
    기둥 둘레만 잰 단면 계수로 나눈 값 중 가장 큰 것. 단위 메가파스칼"""
    m = disc_local()
    reac = HAND_N * HANDLE_FREE / HANDLE_DEPTH
    best = None
    d = HANDLE_BOT + 0.3
    while d <= PL1 - 0.2:
        sl = K.D.man_slice(m, d)
        g = sl.intersection(circ(COL_R + 0.02, 64, 2 * E, 0.0))
        comp = [q for q in _slices(g) if q.area > 1.0 and Polygon(q.exterior).contains(Point(2 * E, 0.0))]
        if comp:
            q = max(comp, key=lambda t: t.area)
            sig = reac * (d - HANDLE_BOT) / _modulus(q)
            if best is None or sig > best[0]:
                best = (sig, d, q.bounds[2] - q.bounds[0])
        d += 0.5
    return best


def bridge_span(make, dz=0.4, tol=0.45):
    """층마다 바로 아래 층(tol 둘레 넓힘: 45도 안팎까지는 받침 없이 쌓임) 밖으로 나온 부분의 가장 넓은 폭 = 공중에 걸친 다리 길이(mm).
    0 이면 공중에 뜬 곳이 없음. 입체를 0.4 mm 마다 실제로 잘라 잼"""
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


def check():
    rows = []
    ms = motion_stats()
    ge = (2 * E - ms["stroke"]) / 2
    # 1 자리
    pts = [AX] + [K.hole(h) for ab in GUIDE_HOLES for h in ab]
    names = [K.name_of(*p) for p in pts]
    sh_ax = math.hypot(AX[0] - M_AX[0], AX[1] - M_AX[1])
    rows.append(K.row("꼬치 자리가 모두 뒤판 구멍 위(원판 축 K8, 안내 E7·E9·Q7·Q9), 안내 구멍 둘은 막대 높이에서 위아래 10 mm 씩",
                      all(names) and names[0] == AX_H and abs(GUIDE_Y[0][0] - (AX[1] - G_DY)) < 1e-9 and abs(GUIDE_Y[0][1] - (AX[1] + G_DY)) < 1e-9
                      and abs(GUIDE_X[0] + GUIDE_X[1]) < 1e-9,
                      f"{', '.join(str(n) for n in names)} (축은 모델에서 {sh_ax:.1f} mm, 안내는 가로로 {abs(GUIDE_X[1]) - M_GUIDE_X:.0f} mm 옮김)"))
    # 2 원본 치수(입체를 잘라 잼)
    sl = K.D.man_slice(disc_local(), (PL0 + PL1) / 2)
    r_meas = max(math.hypot(x - E, y) for g in _slices(sl) for x, y in g.exterior.coords)
    ys = K.D.man_slice(yoke_local(), (Y0 + Y1) / 2)
    ring = max((r_ for g in _slices(ys) for r_ in g.interiors), key=lambda r_: Polygon(r_).area)
    rb = ring.bounds
    hole_w, hole_h = (rb[2] - rb[0]) / 2, (rb[3] - rb[1]) / 2
    rod = ys.intersection(box(-ROD_L - 1, -20, -60, 20)).bounds
    band_seg = ys.intersection(LineString([(0.0, 15.0), (60.0, 15.0)])).bounds
    rod_h_meas, band_meas = rod[3] - rod[1], band_seg[2] - band_seg[0]
    ok2 = (abs(r_meas - R) < 0.03 and abs(hole_w - HW) < 0.02 and abs(hole_h - (HW + HS)) < 0.05 and abs(rod_h_meas - ROD_H) < 0.02
           and abs(band_meas - BAND) < 0.05 and abs(E - 0.25 * K.UNIT) < 1e-9)
    rows.append(K.row("원본 치수와 같음: 원판 반지름 25, 비킨 거리 12.5, 긴 구멍 곧은 옆벽 반길이 21, 요크 테 7.5, 막대 높이 7 (만든 입체를 잘라서 잼)", ok2,
                      f"원판 반지름 {r_meas:.2f}, 긴 구멍 반폭 {hole_w:.2f}(= 25 + 틈 {SLOT_GAP / 2:g}), 긴 구멍 반높이 {hole_h:.2f}(= 반폭 + 곧은 반길이 {hole_h - hole_w:.1f}), "
                      f"테 {band_meas:.2f}, 막대 높이 {rod_h_meas:.2f}, 비킨 거리 {E:g}"))
    # 3 움직임(입체)
    rows.append(K.row("왕복 거리 = 비킨 거리의 2배(25)에서 틈만큼만 모자람: 원판을 반시계로 3바퀴 돌리며 요크를 입체로 밀려 따라가게 해 잼", abs(ms["stroke"] - STROKE_OUT) < 0.03 and 0.2 < 2 * E - ms["stroke"] < 0.4,
                      f"요크 가로 {ms['lo']:+.2f} ~ {ms['hi']:+.2f}, 오간 거리 {ms['stroke']:.2f} mm (비킨 거리의 2배 {2 * E:g} − 틈 {SLOT_GAP:g} = {STROKE_OUT:.1f})"))
    rows.append(K.row("원판은 긴 구멍의 왼쪽·오른쪽 벽만 밀고 위아래로는 헛돎: 3바퀴 내내 원판과 요크가 겹치지 않고, 요크는 위아래·앞뒤로 안 움직임",
                      ms["overlap"] < 0.01,
                      f"2도 걸음 {len(simulate(1)) + len(simulate(-1))}자리 중 3걸음마다 재어 겹친 부피 가장 큼 {ms['overlap']:.4f} 세제곱 mm, 원판 가운데는 요크 안에서 위아래로 {E:g} mm 씩 오르내림(구멍 곧은 부분 위아래 {HS:g} mm 안)"))
    rows.append(K.row("이어 돌려도 어긋남이 쌓이지 않음: 세 바퀴째까지 같은 각에서 요크 자리가 매번 같음", ms["rev_diff"] < 0.01 and ms["rev_diff_b"] < 0.01,
                      f"한 바퀴 뒤 요크 자리 차이 가장 큼 {max(ms['rev_diff'], ms['rev_diff_b']):.4f} mm"))
    rows.append(K.row("거꾸로(시계 방향) 돌려도 같은 왕복: 오간 거리·자리가 같음, 방향만 바뀜", abs(ms["b_stroke"] - ms["stroke"]) < 0.03 and abs(ms["b_hi"] - ms["hi"]) < 0.03 and abs(ms["b_lo"] - ms["lo"]) < 0.03,
                      f"시계 방향 가로 {ms['b_lo']:+.2f} ~ {ms['b_hi']:+.2f}, 오간 거리 {ms['b_stroke']:.2f} mm"))
    full = ms["idle"][1:-1] if len(ms["idle"]) > 2 else ms["idle"]
    fullb = ms["idle_b"][1:-1] if len(ms["idle_b"]) > 2 else ms["idle_b"]
    allidle = full + fullb
    rows.append(K.row("방향을 바꾸는 곳마다 틈만큼 헛걸음(원판이 돌아도 요크가 서 있음)", bool(allidle) and all(abs(v - IDLE_DEG) < 4.5 for v in allidle),
                      f"입체 시험에서 서 있는 원판 각 {min(allidle):.0f}~{max(allidle):.0f}도(계산 {IDLE_DEG:.0f}도) — 틈 {SLOT_GAP:g} mm 가 크면 헛걸음도 커져요"))
    # 4 부품 겹침(여러 자세)
    fw = simulate(1)
    per = 180
    st0 = statics()
    st0.update(fixed_extras())
    worst, where, npair = 0.0, "", 0
    for k in range(per, per * 2, 15):
        th, xy = fw[k]
        dyn = {"요크": yoke_solid(xy), "원판": disc_solid(th), "손잡이 꼬치": handle_solid(th)}
        dn = list(dyn)
        for i_, a_ in enumerate(dn):
            others = [(b_, dyn[b_]) for b_ in dn[i_ + 1:]] + list(st0.items())
            for b_, m_ in others:
                if a_ == "원판" and b_ == "손잡이 꼬치":
                    pass
                v = _vol(dyn[a_], m_)
                npair += 1
                if v > worst:
                    worst, where = v, f"{a_}와 {b_}({th % 360:.0f}도)"
    rows.append(K.row(f"부품끼리 겹침 0: 요크·원판·손잡이와 안내·꼬치·고리·뒤판·바닥판, 서로 맞닿는 것도 쌍마다 따로 ({npair}쌍, 한 바퀴 24자세)", worst < 0.01,
                      f"가장 큰 겹침 {worst:.4f} 세제곱 mm {where}".rstrip()))
    # 5 꼬치 놀음 ±0.3
    PL = 0.3
    worst_p, where_p, npp, gap_min, gap_rod = 0.0, "", 0, 9e9, 9e9
    g_combos = [((dxl, dxr), (dyl, dyr)) for dxl, dxr in ((PL, PL), (-PL, -PL), (PL, -PL), (-PL, PL)) for dyl, dyr in ((PL, PL), (-PL, -PL), (PL, -PL), (-PL, PL))]
    for ox, oy in ((PL, PL), (-PL, PL), (PL, -PL), (-PL, -PL)):
        for dxs, dys in g_combos:
            gl_ = [guide_solid(0, dxs[0], dys[0]), guide_solid(1, dxs[1], dys[1])]
            ydy = (dys[0] + dys[1]) / 2
            xy = 0.0
            for k in range(0, 48):
                th = 15.0 * k
                xd = ox + E * math.cos(math.radians(th))
                xy = _follow_fast(xy, xd, ge)
                y_ = yoke_solid(xy, ydy)
                for nm_, m_ in (("원판", disc_solid(th, ox, oy)), ("왼쪽 안내", gl_[0]), ("오른쪽 안내", gl_[1]), ("축 꼬치", _sk(AX[0] + ox, AX[1] + oy, -SK_BACK, SK_FRONT))):
                    v = _vol(y_, m_)
                    npp += 1
                    if v > worst_p:
                        worst_p, where_p = v, f"요크와 {nm_}"
                if k >= 24 and k % 6 == 0:
                    fr_ = yoke_frame_solid(xy, ydy)
                    gap_min = min(gap_min, _dist(fr_, gl_[0], 10.0), _dist(fr_, gl_[1], 10.0))
                    gap_rod = min(gap_rod, _dist(y_, gl_[0], 10.0), _dist(y_, gl_[1], 10.0))
    rows.append(K.row("꼬치 자리가 0.3 mm 씩 어긋나도 걸리지 않음(원판 축 4가지, 안내 가로 4가지, 안내 세로 4가지를 모두 짝지음 — 안내 둘이 서로 반대로 어긋나는 것까지)", worst_p < 0.01 and gap_min >= 2.0 and gap_rod >= 0.05,
                      f"{npp}쌍 재어 겹친 부피 가장 큼 {worst_p:.4f} 세제곱 mm {where_p}, 요크 테와 안내 사이 가장 가까이 {gap_min:.1f} mm, 막대와 터널 사이 {gap_rod:.2f} mm"))
    # 6 끼임(기울어 끼임)
    caps = {(a, b): jam_capacity(a, b) for a in MU_LIST for b in MU_LIST}
    modes = jam_modes()
    delta = (TUN_H - ROD_H) / 2
    tilt = math.degrees(2 * delta / (2 * abs(GUIDE_X[1]) + G_L))
    wedge = [m_ for m_ in modes if m_[0][0][1] != m_[0][1][1]]
    ok_wedge = all({m_[0][0][0], m_[0][1][0]} == {0, 3} for m_ in wedge) and len(wedge) == 2 and abs(max(abs(m_[1]) for m_ in wedge) - math.radians(tilt)) < 1e-6
    rows.append(K.row("안 끼임: 안내 마찰 0.3·0.5, 원판 벽 마찰 0.3·0.5 모든 짝에서, 안내가 막을 수 있는 마찰이 요크를 미는 힘보다 작음(1 미만, 기준 0.5)",
                      max(caps.values()) < 0.5 and ok_wedge,
                      "막을 수 있는 마찰이 미는 힘의 몇 배인지 = " + ", ".join(f"안내 {a:g}·벽 {b:g}: {v:.2f}" for (a, b), v in caps.items())
                      + f" / 터널 끝 네 곳의 천장·바닥 여덟 곳 가운데 두 곳이 닿는 24가지를 입체 치수로 하나씩 놓아 봄: 터널 밖으로 안 나가는 자세는 {len(modes)}가지"
                      f"(한 면에 납작 붙는 {len(modes) - len(wedge)}가지와 안내 바깥 끝 둘이 반대 면에 닿아 기우는 {len(wedge)}가지뿐). "
                      f"가장 크게 기울어도 {tilt:.2f}도(안내 바깥 끝 둘이 {2 * abs(GUIDE_X[1]) + G_L:g} mm 떨어져 있음)"))
    # 7 안내 두 곳이 늘 막대를 감쌈
    lim = ms["hi"] + PL
    ok7, g_in, ov7 = True, 9e9, 0.0
    gl2 = [guide_solid(0), guide_solid(1)]
    for xy in (-lim, -lim / 2, 0.0, lim / 2, lim):
        y_ = yoke_solid(xy)
        bb = y_.bounding_box()
        ok7 = ok7 and bb[0] <= GUIDE_X[0] - G_L / 2 - 3.0 and bb[3] >= GUIDE_X[1] + G_L / 2 + 3.0
        for g_ in gl2:
            ov7 = max(ov7, _vol(y_, g_))
    for xy in (-lim, lim):
        for g_ in gl2:
            g_in = min(g_in, _dist(yoke_frame_solid(xy), g_, 10.0))
    rows.append(K.row("막대 양쪽이 늘 안내를 끝까지 꿰고 있고, 요크 테는 안내에 안 닿음(요크가 가장 멀리 가도 0.3 mm 더)", ok7 and ov7 < 0.01 and g_in >= 2.0,
                      f"막대 끝이 안내 바깥면보다 {min(-(yoke_solid(lim).bounding_box()[0] - (GUIDE_X[0] - G_L / 2)), yoke_solid(-lim).bounding_box()[3] - (GUIDE_X[1] + G_L / 2)):.1f} mm 이상 더 나가 있음, "
                      f"요크 테와 안내 사이 가장 가까이 {g_in:.1f} mm, 막대와 터널 겹침 {ov7:.4f} 세제곱 mm"))
    # 8 요크가 앞뒤로 안 빠짐
    ov_area, d_rad = 9e9, 9e9
    for k in range(per, per * 2, 15):
        th, xy = fw[k]
        cx = AX[0] + E * math.cos(math.radians(th))
        cy = AX[1] + E * math.sin(math.radians(th))
        fl = circ(R_FL, 128, cx, cy)
        yp = affinity.translate(yoke_plan(), AX[0] + xy, AX[1])
        for sgn in (-1, 1):
            half = box(AX[0] + xy + (HW if sgn > 0 else -HWO), -999, AX[0] + xy + (HWO if sgn > 0 else -HW), 999)
            ov_area = min(ov_area, fl.intersection(yp).intersection(half).area)
        d_rad = min(d_rad, R_FL - (abs(cx - (AX[0] + xy)) + HW))
    # 요크가 터널 놀음만큼 기울고 안내가 0.3 mm 어긋나도 앞 테가 요크 테를 덮고 있음(실제 윤곽을 돌려 놓고 잼)
    phi_deg = math.degrees(max(abs(m_[1]) for m_ in jam_modes()))
    ov_tilt, ov_flat = 9e9, 9e9
    for k in range(per, per * 2, 15):
        th, xy = fw[k]
        cx = AX[0] + E * math.cos(math.radians(th))
        cy = AX[1] + E * math.sin(math.radians(th))
        fl = circ(R_FL, 128, cx, cy)
        for tl_ in (-phi_deg, 0.0, phi_deg):
            for dx_ in (-0.3, 0.0, 0.3):
                yp = affinity.rotate(affinity.translate(yoke_plan(), AX[0] + xy + dx_, AX[1]), tl_, origin=(AX[0] + xy + dx_, AX[1]))
                for sgn in (-1, 1):
                    half = box(cx + (-1e3 if sgn < 0 else 0.0), -999, cx + (0.0 if sgn < 0 else 1e3), 999)
                    a_ = fl.intersection(yp).intersection(half).intersection(box(-999, AX[1] - HS - 1, 999, AX[1] + HS + 1)).area
                    ov_tilt = min(ov_tilt, a_)
                    if tl_ == 0.0 and dx_ == 0.0:
                        ov_flat = min(ov_flat, a_)
    th_b, xy_b = fw[per + 15]                       # 원판 30도 자리, 요크는 원판에 밀려 따라온 자리
    d_b = disc_solid(th_b)
    y_f, y_b = yoke_solid(xy_b, 0.0, 1.0), yoke_solid(xy_b, 0.0, -1.0)
    blocked_f = _vol(y_f, d_b) > 1.0 and min(_vol(y_f, g_) for g_ in gl2) > 1.0
    blocked_b = min(_vol(y_b, g_) for g_ in gl2) > 1.0
    free_ok = all(_vol(yoke_solid(xy_b, 0.0, dd), m_) < 0.01 for dd in (-PL, PL) for m_ in [d_b] + gl2)
    rows.append(K.row("요크가 앞뒤로 빠지지 않음: 앞 테가 요크 테를 덮고, 안내 터널이 앞뒤 0.3 mm 만 놀게 잡음(앞으로 1 mm 밀면 앞 테·터널에, 뒤로 1 mm 밀면 터널에 막힘)",
                      blocked_f and blocked_b and free_ok and d_rad > 2.0 and ov_area > 60.0 and PL1 - Y1 >= 0.3 and ov_tilt >= 0.8 * ov_flat,
                      f"앞 테가 요크 테를 덮는 넓이 한쪽 {ov_area:.0f} 제곱 mm 이상, 긴 구멍 벽에서 앞 테 가장자리까지 {d_rad:.1f} mm 이상, 요크 앞면과 앞 테 사이 {PL1 - Y1:.1f} mm, 터널 놀음 앞뒤 {PL:g} mm. "
                      f"요크가 터널 놀음만큼 {phi_deg:.2f}도 기울고 안내가 0.3 mm 어긋나도 덮는 넓이 한쪽 {ov_tilt:.0f} 제곱 mm 이상(안 기울고 안 어긋났을 때 {ov_flat:.0f})"))
    # 9 앞뒤(d) 쌓기
    dsk = disc_solid(0.0)
    bbd = dsk.bounding_box()
    ring_ = axis_ring()
    ov9 = _vol(dsk, board_slab())
    rows.append(K.row("앞뒤 쌓기: 원판 뒤 돋을이 뒤판에 닿고, 요크는 뒤판에서 4 mm 앞에서 터널과 같은 높이, 앞 고리는 원판 앞면에서 0.4 mm 띄우고 꼬치 앞끝보다 안쪽",
                      abs(bbd[2] - 0.0) < 1e-6 and ov9 < 0.01 and abs(ring_.bounding_box()[2] - bbd[5] - RING_GAP) < 1e-6 and ring_.bounding_box()[5] <= SK_FRONT - 0.5
                      and abs((TUN_D0 + TUN_D1) / 2 - (Y0 + Y1) / 2) < 1e-9 and Y1 < PL1 < D_FR,
                      f"원판 {bbd[2]:g}~{bbd[5]:g}(요크 {Y0:g}~{Y1:g}, 앞 테 {PL1:g}~{D_FR:g}), 앞 고리 {ring_.bounding_box()[2]:g}~{ring_.bounding_box()[5]:g}, 꼬치 앞끝 {SK_FRONT:g}, "
                      f"안내 {G_H:g} 높이에 터널 {TUN_D0:g}~{TUN_D1:g}, 안내 꼬치 고리 {G_RING_D0:g}~{G_RING_D0 + RING_T:g}"))
    # 10 손잡이: 손가락(지름 16 mm 원기둥)이 꼬치 끝 15 mm 를 감싸 쥠. 손잡이가 한 바퀴 도는 36자세마다 입체로 잼
    hole_r = HANDLE_R
    hg, hf, hb = 9e9, 9e9, 9e9
    base_ = base_slab()
    tip = D_FR + HANDLE_FREE
    for k in range(per, per * 2, 10):
        th, xy = fw[k]
        hx, hy = handle_pos(th)
        finger = mf.Manifold.cylinder(FINGER_LEN, FINGER_D / 2, FINGER_D / 2, 48).translate((hx, hy, tip - FINGER_LEN))
        free = _grip(th, D_FR, tip)
        y_ = yoke_solid(xy)
        for o in [y_] + gl2 + [ring_, axis_skewer(), board_slab(), base_] + guide_rings(0) + guide_rings(1) + guide_skewers(0) + guide_skewers(1):
            hg = min(hg, _dist(finger, o, 30.0))
            hf = min(hf, _dist(free, o, 30.0))
        hb = min(hb, hy - K.BASE_TOP)
    rows.append(K.row("손잡이: 축에서 18 mm 이상, 구멍 깊이 8 mm 이상(막힌 끝 2 mm 이상), 꼬치 끝은 뒤판에서 60 mm 이내, 손가락(지름 16 mm 원기둥이 꼬치 끝 15 mm 를 감쌈)이 요크·안내·고리·꼬치·뒤판·바닥판에서 12 mm 이상(36자세)",
                      hole_r >= 18.0 and HANDLE_DEPTH >= 8.0 and HANDLE_BOT - D_COL >= 2.0 and tip <= 60.0 and hg >= 12.0 and hf >= 3.0 and hb >= 12.0,
                      f"구멍이 축에서 {hole_r:g} mm, 구멍 깊이 {HANDLE_DEPTH:g}(막힌 끝 {HANDLE_BOT - D_COL:.1f}), 꼬치 끝 뒤판에서 {tip:.1f} mm, "
                      f"손가락 굵기 원기둥(꼬치 끝 {FINGER_LEN:g} mm 둘레)은 가장 가까운 부품에서 {hg:.1f} mm 떨어짐"
                      f"(원기둥 아래 끝은 뒤판에서 {tip - FINGER_LEN:.1f} mm, 가장 앞 고리 끝은 {D_FR + RING_GAP + RING_T:.1f} mm), "
                      f"꼬치가 앞으로 나온 30 mm 전체로는 요크 앞면에서 {hf:.1f} mm 이상, 바닥판 위 {hb:.0f} mm"))
    # 11 힘
    vol_c = (yoke_local().volume()) / 1000.0
    w_n = vol_c * 1.24 * 0.5 * 1e-3 * 9.8           # 요크 무게(뉴턴): PLA 1.24 g/cm3, 채움 포함 속 평균 절반
    th_idle = math.radians(IDLE_DEG)
    p_hand = 3.0 * HANDLE_R / (E * math.sin(th_idle))
    f_fric = max(MU_LIST) * w_n + max(MU_LIST) * 0.0
    rows.append(K.row("손 힘으로 충분히 밀림: 요크 무게가 안내 마찰로 걸리는 힘보다, 손잡이를 3 뉴턴으로 돌릴 때 벽을 미는 힘(헛걸음 끝, 가장 불리한 자리)이 훨씬 큼",
                      p_hand >= 10 * max(f_fric, 1e-6),
                      f"요크 무게 약 {w_n:.2f} 뉴턴, 안내 마찰 최대 {f_fric:.2f} 뉴턴 / 손잡이 3 뉴턴이 헛걸음 끝({IDLE_DEG:.0f}도)에서 벽을 미는 힘 {p_hand:.0f} 뉴턴 (마찰의 {p_hand / max(f_fric, 1e-6):.0f}배)"))
    # 12 조립 경로(입체)
    sk_ax = axis_skewer()
    st_r = (0.0, ms["hi"])                      # 원판 0도, 요크는 원판에 밀려 가장 오른쪽
    st_l = (180.0, ms["lo"])                    # 원판 180도, 요크 가장 왼쪽
    ds, yk = disc_solid(st_r[0]), yoke_solid(st_r[1])
    p1 = max(_vol(yoke_solid(st_r[1], 0.0, -s_), ds) for s_ in (0.0, 5.0, 10.0, 20.0, 30.0, 40.0))
    p2 = 0.0
    for dz in (60.0, 45.0, 30.0, 20.0, 10.0, 5.0, 0.0):
        p2 = max(p2, _vol(ds.translate((0, 0, dz)), sk_ax), _vol(yk.translate((0, 0, dz)), sk_ax), _vol(yk.translate((0, 0, dz)), ds.translate((0, 0, dz))))
    p3 = 0.0
    for th_, xy_ in (st_r, st_l):
        y_, d_ = yoke_solid(xy_), disc_solid(th_)
        for i, sg in enumerate((-1, 1)):
            x_far = sg * (ROD_L + G_L + 5.0)
            for s_ in np.linspace(0.0, 1.0, 21):
                gx = x_far + (GUIDE_X[i] - x_far) * s_
                g_ = guide_local().translate((gx, AX[1], 0.0))
                p3 = max(p3, _vol(g_, y_), _vol(g_, d_), _vol(g_, sk_ax))
    p4 = 0.0
    for i in range(2):
        for s_ in guide_skewers(i):
            for dz in (40.0, 25.0, 10.0, 0.0):
                p4 = max(p4, _vol(s_.translate((0, 0, dz)), guide_solid(i)), _vol(s_.translate((0, 0, dz)), yk))
    p5 = 0.0
    for dz in (30.0, 15.0, 0.0):
        p5 = max(p5, _vol(axis_ring().translate((0, 0, dz)), sk_ax), _vol(axis_ring().translate((0, 0, dz)), ds), _vol(axis_ring().translate((0, 0, dz)), yk))
    p6 = 0.0
    for dz in (30.0, 20.0, 10.0, 0.0):
        hh = handle_solid(st_r[0]).translate((0, 0, dz))
        p6 = max(p6, _vol(hh, ds), _vol(hh, yk), _vol(hh, axis_ring()))
    pmax = max(p1, p2, p3, p4, p5, p6)
    rows.append(K.row("조립 순서가 입체 경로로 됨: ① 요크를 원판에 뒤에서 씌움 ② 둘을 함께 꼬치에 끼움 ③ 안내를 막대 끝에서 밀어 넣음 ④ 안내 꼬치를 앞에서 꽂음 ⑤ 앞 고리 ⑥ 손잡이",
                      pmax < 0.01,
                      f"경로를 따라 겹친 부피 가장 큼 {pmax:.4f} 세제곱 mm (요크 씌우기 {p1:.3f}, 꼬치에 끼우기 {p2:.3f}, 안내 밀기 {p3:.3f}, 안내 꼬치 {p4:.3f}, 고리 {p5:.3f}, 손잡이 {p6:.3f})"))
    # 13 살 두께
    cav = K.min_wall(disc_body_plan())
    walls = {"요크 테": K.min_wall(yoke_plan()), "요크 두께": T_Y, "막대 높이": ROD_H, "원판 가장자리 고리": RIM_W, "원판 칸 사이 살": cav,
             "축 통": HUB_R - K.TURN_D / 2, "손잡이 기둥": COL_R - K.FIT_D / 2, "앞 테": FL_T, "손잡이 구멍 막힌 끝": HANDLE_BOT - D_COL,
             "안내: 터널 아래": TUN_D0, "안내: 터널 위": G_H - TUN_D1, "안내: 터널~꼬치 구멍": G_DY - TUN_H / 2 - K.FIT_D / 2,
             "안내: 구멍~가장자리": G_W / 2 - G_DY - K.FIT_D / 2, "안내: 구멍~끝": G_L / 2 - K.FIT_D / 2}
    walls = {k: v for k, v in walls.items() if v is not None}
    rows.append(K.row("살 두께 2 mm 이상(요크 테·막대, 원판 고리·살·통·기둥·앞 테·손잡이 구멍 끝, 안내 벽)", min(walls.values()) >= 2.0 - 1e-9,
                      ", ".join(f"{k} {v:.1f}" for k, v in walls.items()) + " mm"))
    # 14 STL·출력판
    wt = {p["file"]: _watertight(p["make"]()) for p in PARTS}
    sizes = {p["file"]: max(max(p["make"]().bounding_box()[3] - p["make"]().bounding_box()[0], p["make"]().bounding_box()[4] - p["make"]().bounding_box()[1]), 0) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄), 256 mm 출력판 안", all(wt.values()) and all(v <= K.BED - 6 for v in sizes.values()),
                      ", ".join(f"{k.replace('090-', '').replace('.stl', '')} {'예' if v else '아니오'}({sizes[k]:.0f} mm)" for k, v in wt.items())))
    br = {p["file"]: bridge_span(p["make"]) for p in PARTS}
    rows.append(K.row("받침 없이 뽑힘: 층마다 아래 층 밖으로 나온 부분(공중에 걸친 다리)의 가장 넓은 폭이 10 mm 이하(입체를 0.4 mm 마다 잘라 잼)",
                      all(v[0] <= 10.0 for v in br.values()),
                      ", ".join(f"{k.replace('090-', '').replace('.stl', '')} {v[0]:.1f} mm(뽑는 높이 {v[1]:.1f})" for k, v in br.items())
                      + f" — 안내의 가로 터널 천장({TUN_H:g} mm 폭)과 손잡이 구멍 막힌 끝({K.FIT_D:g} mm)이 다리예요"))
    hs_ = handle_stress()
    rows.append(K.row("손잡이 기둥 굵기(옆으로 10 뉴턴에 12 메가파스칼 미만, 층 사이 응력)", hs_ is not None and hs_[0] < 12.0,
                      f"손잡이를 옆으로 {HAND_N:g} 뉴턴 밀면 구멍 바닥에서 기둥이 받는 힘 {HAND_N * HANDLE_FREE / HANDLE_DEPTH:.0f} 뉴턴, 가장 센 곳 {hs_[0]:.2f} 메가파스칼(원판 뒷면에서 {hs_[1]:.1f} mm, 기둥 지름 {hs_[2]:.1f} mm)"))
    # 15 꼬치
    lens_ok = all(s_["len"] % 5 == 0 for s_ in SKEWERS)
    over = max(SK_FRONT, tip)
    rows.append(K.row("꼬치 길이 5 mm 단위, 뒤판에서 앞으로 내민 길이 60 mm 이내(축·안내 꼬치 17 mm, 손잡이 끝 43.6 mm)", lens_ok and over <= 60.0 and AX_SK >= K.BOARD_T + SK_FRONT and HANDLE_SK % 5 == 0,
                      f"축 꼬치 {AX_SK} mm(앞 {SK_FRONT:g}), 안내 꼬치 25 mm 넷, 손잡이 {HANDLE_SK} mm(구멍 속 {HANDLE_DEPTH:g}, 앞으로 {HANDLE_FREE:g})"))
    rows.append(K.row("뒤판·바닥판 안: 요크 위·아래 끝과 막대 끝이 뒤판 안, 손잡이가 바닥판 위",
                      AX[1] - HWO - HS > K.BASE_TOP and AX[1] + HWO + HS < K.BOARD_Y[1] and lim + ROD_L < K.BOARD_X[1],
                      f"요크 위아래 {AX[1] - HWO - HS:.1f}~{AX[1] + HWO + HS:.1f} mm, 막대 끝 가로 {lim + ROD_L:.1f} mm 까지"))
    # 16 학생 글에 기호 없음
    bad = [s for s in ("→", "↔", "×", "÷", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤") if any(s in t for t in [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"])]
    rows.append(K.row("학생 글에 화살표·곱셈·지름 기호·세제곱·퍼센트 같은 기호가 없음", not bad, "없음" if not bad else f"있음: {bad}"))
    return rows


# ═════════════════ 그림 ═════════════════
C_DISC = ("#cfe5ff", "#1d4ed8")      # 편심 원판: 파랑
C_GUIDE = ("#d3f0da", "#15803d")     # 안내: 초록
C_SK = ("#d9b47a", "#6b4f2a")        # 꼬치: 갈색
C_RING = ("#dbe3ec", "#64748b")      # 고리: 회색
TH_FIG = 55.0                        # 그림 자세: 원판 55도(모델 t = 1.6 장면)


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


def yoke2d(xy=0.0):
    return affinity.translate(yoke_plan(), AX[0] + xy, AX[1])


def frame2d(xy=0.0):
    return affinity.translate(stadium(HWO, HS), AX[0] + xy, AX[1])


def flange2d(theta):
    return circ(R_FL, 128, AX[0] + E * math.cos(math.radians(theta)), AX[1] + E * math.sin(math.radians(theta)))


def plate2d(theta):
    return circ(R, 128, AX[0] + E * math.cos(math.radians(theta)), AX[1] + E * math.sin(math.radians(theta)))


def guide2d(i):
    return affinity.translate(guide_plan(), GUIDE_X[i], AX[1])


def ring2d(x, y):
    return circ(K.RING_OD / 2, 48, x, y).difference(circ(K.RING_D / 2, 32, x, y))


def side_sec(m):
    """y = 축 높이에서 자른 모습: 가로 = x, 세로 = 앞뒤(d, 위가 앞)"""
    return K.D.man_slice(m.translate((0.0, -AX[1], 0.0)).rotate((-90.0, 0.0, 0.0)), 0.0)


def _clip(g, x0, x1, y0, y1):
    return g.intersection(box(x0, y0, x1, y1))


def draw():
    out = []
    ge = (SLOT_GAP / 2)
    # ───────── 조립 그림 ─────────
    f = K.Fig(940, 1010)
    sc = 3.55
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(위)과 가운데를 가로로 자른 모습(아래)", "h", "start", px=True)
    top = 56
    oy = top + 168.0 * sc
    f.at(470, oy, sc)
    f.board(cols=None, rows=(2, 15))
    xy_f = yoke_x_at(TH_FIG)
    for i in range(2):
        _kind(f, guide2d(i), "guide", 0.95)
        f.path(box(GUIDE_X[i] - G_L / 2, AX[1] - TUN_H / 2, GUIDE_X[i] + G_L / 2, AX[1] + TUN_H / 2), "none", C_GUIDE[1], 0.9, 1.0, "3 2")
    for xe in (-(E - ge), E - ge):                     # 요크가 가장 멀리 간 자리(점선)
        f.path(frame2d(xe), "none", "#d97706", 1.0, 1.0, "5 3")
    _kind(f, yoke2d(xy_f), "yoke", 0.93)
    _kind(f, flange2d(TH_FIG), "disc", 0.62)
    f.path(plate2d(TH_FIG), "none", C_DISC[1], 0.9, 1.0, "3 2")
    f.path(circ(HANDLE_R, 128, *AX), "none", "#94a3b8", 0.8, 1.0, "2 3")
    hx, hy = handle_pos(TH_FIG)
    f.path(circ(K.SKEWER_D / 2 + 0.3, 32, hx, hy), C_SK[0], C_SK[1], 1.2)
    f.path(ring2d(*AX), C_RING[0], C_RING[1], 1.0)
    for i in range(2):
        for h in GUIDE_HOLES[i]:
            f.path(ring2d(*K.hole(h)), C_RING[0], C_RING[1], 1.0)
    f.skewer_end(*AX, name=AX_H, dy=-12.0)
    for i in range(2):
        for h in GUIDE_HOLES[i]:
            p = K.hole(h)
            f.skewer_end(p[0], p[1], name=h, dy=(8.5 if p[1] > AX[1] else -12.5))
    f.arc_arrow(AX[0], AX[1], 45.0, 120, 165)
    c55 = (AX[0] + E * math.cos(math.radians(TH_FIG)), AX[1] + E * math.sin(math.radians(TH_FIG)))
    f.label(c55[0] - R_FL * math.cos(math.radians(150)) * -1 + 0.0, c55[1] + R_FL * math.sin(math.radians(150)), -108, 152, "편심 원판의 앞 테(파랑)가 요크 위를 덮어요", "start")
    f.label(AX[0] + xy_f - HW - BAND / 2, AX[1] + 38.0, -108, 136, "길쭉한 요크(주황, 긴 구멍이 뚫린 틀)", "start")
    f.label(GUIDE_X[0] - G_L / 2 + 2.0, AX[1] + 14.0, -108, 120, "안내(초록, 막대가 지나는 네모 터널)", "start")
    f.label(hx, hy, 40, 152, "손잡이 꼬치(앞으로 나와요)", "start")
    f.label(GUIDE_X[1] + 30, AX[1] + 3.5, 50, 128, "막대(가로로만 오가요)", "start")
    f.dimension(-(E - ge), 157.0, E - ge, 157.0, f"요크가 {STROKE_OUT:.1f} mm 오가요", (0, -6))
    f.line(-(E - ge), 154.0, -(E - ge), 160.0, "dim")
    f.line(E - ge, 154.0, E - ge, 160.0, "dim")
    # 옆 자름면(가운데 부분을 크게)
    top2 = oy - 22.0 * sc + 52
    f.text(20, top2, "가운데(축 높이)를 가로로 자른 모습: 위가 앞(손 쪽), 아래가 뒤판. 원판이 가장 오른쪽에 있을 때 (막대는 더 길어요)", "h", "start", px=True)
    s2 = 5.6
    d_top = 48.0
    oy2 = top2 + 20 + d_top * s2
    f.at(470, oy2, s2)
    xl = 80.0
    th0, xy0 = 0.0, E - ge
    clipx = lambda g_: _clip(g_, -xl, xl, -20.0, 60.0)
    f.path(box(-xl, -K.BOARD_T, xl, 0), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.FIT_D / 2, -K.BOARD_T, K.FIT_D / 2, 0), "#fff8ec", "#b08d5c", 0.7)
    f.path(box(-K.SKEWER_D / 2, -SK_BACK, K.SKEWER_D / 2, SK_FRONT), C_SK[0], C_SK[1], 1.0)
    for g_ in _slices(side_sec(guide_solid(0))) + _slices(side_sec(guide_solid(1))):
        _kind(f, clipx(g_), "guide", 0.95)
    for g_ in _slices(side_sec(yoke_solid(xy0))):
        _kind(f, clipx(g_), "yoke", 0.95)
    for g_ in _slices(side_sec(disc_solid(th0))):
        _kind(f, clipx(g_), "disc", 0.95)
    f.path(side_sec(handle_solid(th0)), C_SK[0], C_SK[1], 1.0)
    f.path(side_sec(axis_ring()), C_RING[0], C_RING[1], 1.0)
    f.path(box(-K.SKEWER_D / 2, D_FR, K.SKEWER_D / 2, SK_FRONT), C_SK[0], C_SK[1], 1.0)
    f.label(-60.0, -K.BOARD_T / 2, -78, -9.5, "뒤판", "start", "s")
    f.label(0.0, 2.0, -48, -4.5, "원판 뒤 돋을(뒤판에 닿아요)", "start", "s")
    f.label(xy0 - (HW + BAND / 2), (Y0 + Y1) / 2, -78, 22, "요크 테", "start", "s")
    f.label(xy0 + 66.0, (Y0 + Y1) / 2, 50, -10.5, "요크 막대", "start", "s")
    f.label(R_FL * 0.5 + E + 8.0, (PL1 + D_FR) / 2, 42, 20, "원판 앞 테(요크 위를 덮음)", "start", "s")
    f.label(2 * E, D_FR + 20, 30, 40, "손잡이 꼬치 40 mm(10 mm 는 구멍 속)", "start", "s")
    f.label(GUIDE_X[1] - 4, (TUN_D0 + TUN_D1) / 2 + 3.5, 52, 34, "안내(초록)의 터널로 막대가 지나가요", "start", "s")
    f.label(0.0, AX_RING_D0 + 1, -22, 34, "앞 고리", "end", "s")
    y_note = oy2 + 12 * s2 + 20
    K.notes(f, y_note, [
        "주황 빗금 = 요크(막대 포함), 파랑 = 편심 원판(앞 테가 요크의 긴 구멍 가장자리를 덮어요), 초록 = 안내, 회색 동그라미 = 멈춤 고리, 갈색 = 꼬치.",
        f"갈색 동그라미 = 꼬치 끝(파란 글자 = 꽂는 구멍): 원판 축 {AX_H}(25 mm), 안내 꼬치 E7·E9·Q7·Q9(25 mm 넷), 손잡이 꼬치(40 mm, 원판 앞 테의 구멍).",
        "점선 주황 = 요크가 가장 왼쪽·가장 오른쪽에 간 자리. 점선 동그라미 = 손잡이가 도는 길(축에서 25 mm).",
        f"원판이 돌면 긴 구멍의 왼쪽·오른쪽 벽만 밀어요. 오르내림은 구멍 안에서 미끄러져 없어져요. 오간 거리 = 비킨 거리 12.5 의 2배에서 틈 {SLOT_GAP:g} 만큼 모자란 {STROKE_OUT:.1f} mm.",
    ], x=20)
    f.h = y_note + 4 * 18 + 24
    out.append(f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림"))
    out.append(draw_parts())
    out.append(draw_steps())
    return out


def _vdim(f, x, y0, y1, s, tx, ty, anchor="end"):
    """세로 치수선(화살 둘)과 글자(글자 자리는 mm)"""
    f.line(x, y0, x, y1, "dim", True, True)
    f.text(tx, ty, s, "s", anchor)


def draw_parts():
    f = K.Fig(940, 1000)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(모두 {sum(p['count'] for p in PARTS)}개)와 꼬치 자르기 표", "h", "start", px=True)
    # ① 요크
    s1 = 2.15
    f.text(20, 58, "① 길쭉한 요크 1개 (납작하게 눕혀 뽑아요)", "t", "start", px=True)
    f.at(235, 100 + s1 * (HWO + HS) + 26, s1)
    f.printed(yoke_plan(), 0.95)
    yb = HWO + HS
    f.dimension(-ROD_L, -yb - 5, ROD_L, -yb - 5, f"막대 끝에서 끝 {2 * ROD_L:g}", (0, 13))
    _vdim(f, -HWO - 8, -yb, yb, "", -HWO - 10, 46.0)
    f.text(-HWO - 10, 44.0, f"높이 {2 * yb:.1f}", "s", "end")
    f.dimension(-HW, yb + 8, HW, yb + 8, f"긴 구멍 폭 {2 * HW:.2f}", (0, -5))
    f.label(HWO - BAND / 2, -22.0, 52, -44, f"테 폭 {BAND:g}", "start", "s")
    f.label(-ROD_L + 8, ROD_H / 2, -78, 30, f"막대 높이 {ROD_H:g}, 두께 {T_Y:g}", "start", "s")
    f.label(HW, -HS, HWO + 8, -HS - 9, f"긴 구멍 곧은 부분 위아래 {2 * HS:g}", "start", "s")
    f.text(235, 100 + 2 * s1 * yb + 26 + 38, f"두께 {T_Y:g} mm. 긴 구멍은 앞뒤로 뚫려 있어요", "s", px=True)
    # ② 편심 원판(뽑는 자세를 위에서 본 모습 = 뒤쪽이 보임)
    s2 = 3.0
    f.text(500, 58, "② 편심 원판 1개 (앞 테가 바닥, 뒤쪽이 위로 열린 칸)", "t", "start", px=True)
    f.at(700, 100 + s2 * R_FL + 26, s2)
    f.path(circ(R_FL, 128, E, 0.0), "#e6f1ff", C_DISC[1], 0.9, 1.0, "4 3")
    f.path(disc_body_plan(), C_DISC[0], C_DISC[1], 1.2)
    f.path(circ(HUB_R, 64), "none", C_DISC[1], 0.9, 1.0, "2 2")
    f.path(circ(K.TURN_D / 2, 48), "#ffffff", C_DISC[1], 1.0)
    f.path(circ(K.FIT_D / 2, 48, 2 * E, 0.0), "#ffffff", C_DISC[1], 1.0)
    f.dimension(E - R_FL, R_FL + 3, E + R_FL, R_FL + 3, f"앞 테 지름 {2 * R_FL:g}", (0, -5))
    f.dimension(E - R, -R_FL - 3, E + R, -R_FL - 3, f"원판 지름 {2 * R:g}", (0, 13))
    f.dimension(0.0, -R_FL - 12, 2 * E, -R_FL - 12, f"축에서 손잡이 구멍까지 {2 * E:g}", (0, 13))
    f.label(0.0, 0.0, -48, 24, f"축 구멍 지름 {K.TURN_D:g}", "end", "s")
    f.label(2 * E, 0.0, 33, -12, f"손잡이 꼬치 구멍 {K.FIT_D:g}", "start", "s")
    f.label(E - R + RIM_W / 2, -9.0, -50, -22, f"가장자리 고리 {RIM_W:g}", "end", "s")
    f.label(E + 1.5, 14.0, 36, 24, f"살 {RIB_W:g}(가로·세로)", "start", "s")
    f.text(700, 100 + 2 * s2 * R_FL + 26 + 84, f"높이 {D_FR - D_BOSS:g} = 뒤 돋을 {PL0 - D_BOSS:g} + 칸 {PL1 - PL0:.1f} + 앞 테 {FL_T:g}", "s", px=True)
    # ③ 원판 옆 자름면
    y3 = 460
    f.text(20, y3, "③ 원판을 가로로 자른 모습(위가 앞)", "t", "start", px=True)
    s3 = 4.6
    f.at(165, y3 + 24 + s3 * D_FR, s3)
    for g_ in _slices(side_sec(disc_solid(0.0))):
        f.path(affinity.translate(g_, -AX[0], 0.0), C_DISC[0], C_DISC[1], 1.0)
    f.dimension(-22, D_BOSS, -22, D_FR, "", (0, 0))
    f.text(-24, 6.0, f"높이 {D_FR - D_BOSS:g}", "s", "end")
    f.label(2 * E, HANDLE_BOT + 2, 47, 4.0, f"손잡이 구멍 깊이 {HANDLE_DEPTH:g}", "start", "s")
    f.label(2 * E + 4.0, D_FR - FL_T / 2, 47, 12.0, f"앞 테 두께 {FL_T:g}", "start", "s")
    f.label(0.0, 1.0, -12, -3.5, "뒤 돋을", "end", "s")
    # ④ 안내
    f.text(450, y3, "④ 안내 2개 (뒤판에 닿는 면이 바닥)", "t", "start", px=True)
    s4 = 4.2
    f.at(560, y3 + 44 + s4 * G_W / 2, s4)
    f.path(guide_plan(), C_GUIDE[0], C_GUIDE[1], 1.2)
    f.path(box(-G_L / 2, -TUN_H / 2, G_L / 2, TUN_H / 2), "none", C_GUIDE[1], 0.9, 1.0, "3 2")
    f.dimension(-G_L / 2, -G_W / 2 - 3, G_L / 2, -G_W / 2 - 3, f"{G_L:g}", (0, 12))
    f.dimension(-G_L / 2 - 4, -G_W / 2, -G_L / 2 - 4, G_W / 2, "", (0, 0))
    f.text(-G_L / 2 - 6, 0.0, f"{G_W:g}", "s", "end")
    f.text(560, y3 + 44 + s4 * G_W + 44, f"높이 {G_H:g}, 꼬치 구멍 둘(간격 {2 * G_DY:g})", "s", px=True)
    # ⑤ 안내 옆 자름면
    f.text(700, y3, "⑤ 안내를 가로로 자른 모습", "t", "start", px=True)
    s5 = 7.0
    f.at(790, y3 + 40 + s5 * G_H, s5)
    sec = K.D.man_slice(guide_local().rotate((-90.0, 0.0, 0.0)), 0.0)
    for g_ in _slices(sec):
        f.path(g_, C_GUIDE[0], C_GUIDE[1], 1.2)
    f.path(box(-G_L / 2, Y0, G_L / 2, Y1), "#fde7c8", "#d97706", 0.9, 0.85)
    f.dimension(G_L / 2 + 2.0, TUN_D0, G_L / 2 + 2.0, TUN_D1, "", (0, 0))
    f.text(G_L / 2 + 4.0, (TUN_D0 + TUN_D1) / 2 - 0.5, f"터널 {TUN_D1 - TUN_D0:.1f}", "s", "start")
    f.text(790, y3 + 40 + s5 * G_H + 24, f"주황 = 막대(앞뒤 틈 한쪽 {(TUN_D1 - TUN_D0 - T_Y) / 2:.1f}, 위아래 한쪽 {(TUN_H - ROD_H) / 2:.1f})", "s", px=True)
    # 꼬치 표
    x0, y0 = 30, 700
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 30 + 40 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개" + (f": {', '.join(sk['at'])} 구멍" if sk["at"] else ": 원판 앞 테의 작은 구멍"), "t", "start", px=True)
        f.text(x0 + 8, yy + 17, sk["use"], "s", "start", px=True)
    x1 = 520
    f.text(x1, y0 + 30, f"멈춤 고리(공용) 얇은 것 2 mm: {RINGS[2]}개(원판 앞 1, 안내 꼬치 끝 4)", "t", "start", px=True)
    f.text(x1, y0 + 52, f"두꺼운 것 4 mm: {RINGS[4]}개. 더 살 것: 없음(고무줄·끈 안 써요).", "t", "start", px=True)
    f.text(x1, y0 + 74, f"모두 256 mm 출력판 안에 들어가요(가장 긴 요크 {2 * ROD_L:g} mm).", "s", "start", px=True)
    f.h = y0 + 30 + 40 * len(SKEWERS) + 24
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    xy = yoke_x_at(TH_FIG)
    yk = yoke2d(xy)
    disc_new = flange2d(TH_FIG)
    yk_vis = yk.difference(disc_new)
    ring_g = ring2d(*AX)
    hx, hy = handle_pos(TH_FIG)
    hd = circ(K.SKEWER_D / 2 + 0.6, 32, hx, hy)
    gl, gr = guide2d(0), guide2d(1)
    gsk = [h for ab in GUIDE_HOLES for h in ab]
    st_title = "꼬치 옆모습(왼쪽이 뒤판, 오른쪽이 앞)"
    base_stack = [("뒤판", K.BOARD_T, "board")]
    steps = [
        dict(cap="꼬치를 표대로 잘라요(25 mm 5개, 40 mm 1개). 무대를 세워 놓아요.", text=[(0.0, 100.0, "뒤판이 앞을 봐요")]),
        dict(cap=f"{AX_H} 구멍에 25 mm 꼬치를 꽂아요. 앞으로 17 mm 나와요.", sk=[AX_H], stack=base_stack + [("꼬치 앞으로 17", SK_FRONT, "gap")], stack_title=st_title),
        dict(cap="원판 위로 요크의 긴 구멍을 씌우고(앞 테가 요크를 막아요), 둘을 함께 꼬치에 끼워 뒤판까지 밀어요.",
             new=[yk_vis, disc_new], sk_old=[AX_H], text=[(AX[0] - 62, AX[1] + 9, "요크"), (AX[0] + 7, AX[1] - 6, "원판")],
             stack=base_stack + [("원판", D_FR, "new")], stack_title=st_title),
        dict(cap="꼬치 앞끝에 얇은 고리 1개를 끼워요. 원판이 가볍게 돌아야 해요.", new=[ring_g], old=[yk_vis, disc_new], sk_old=[AX_H],
             stack=base_stack + [("원판", D_FR, "old"), ("", RING_GAP, "gap"), ("고리2", RING_T, "ring")], stack_title=st_title),
        dict(cap=f"왼쪽 막대 끝에서 안내를 끼워 {GUIDE_HOLES[0][0]}·{GUIDE_HOLES[0][1]} 에 맞추고, 25 mm 꼬치 둘과 얇은 고리 둘을 끼워요.",
             new=[gl] + [ring2d(*K.hole(h)) for h in GUIDE_HOLES[0]], old=[yk_vis, disc_new, ring_g], sk=list(GUIDE_HOLES[0]), sk_old=[AX_H],
             stack=base_stack + [("안내", G_H, "new"), ("", RING_GAP, "gap"), ("고리2", RING_T, "ring")], stack_title=st_title),
        dict(cap=f"오른쪽도 같게: 안내를 {GUIDE_HOLES[1][0]}·{GUIDE_HOLES[1][1]} 에 맞추고 25 mm 꼬치 둘, 얇은 고리 둘을 끼워요.",
             new=[gr] + [ring2d(*K.hole(h)) for h in GUIDE_HOLES[1]], old=[yk_vis, disc_new, ring_g, gl] + [ring2d(*K.hole(h)) for h in GUIDE_HOLES[0]],
             sk=list(GUIDE_HOLES[1]), sk_old=[AX_H] + list(GUIDE_HOLES[0]),
             stack=base_stack + [("안내", G_H, "new"), ("", RING_GAP, "gap"), ("고리2", RING_T, "ring")], stack_title=st_title),
        dict(cap="40 mm 꼬치를 원판 앞 테의 작은 구멍에 10 mm 끝까지 꽂아요. 손잡이예요.", new=[hd],
             old=[yk_vis, disc_new, ring_g, gl, gr] + [ring2d(*K.hole(h)) for h in gsk], sk_old=[AX_H] + gsk),
        dict(cap="손잡이를 돌려요. 요크가 좌우로 오가요. 반대로도 돌려 봐요.", old=[yk_vis, disc_new, ring_g, gl, gr, hd] + [ring2d(*K.hole(h)) for h in gsk],
             sk_old=[AX_H] + gsk, spin=[(AX[0], AX[1], 46.0, 120, 165)], arrows=[(AX[0] + 16, AX[1] + 62, AX[0] - 16, AX[1] + 62), (AX[0] - 16, AX[1] + 70, AX[0] + 16, AX[1] + 70)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("A", "U"), rows=(2, 15), turn=0, per_row=3, pw=310,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    """조립 좌표(x·y 뒤판, d 는 뒤판 앞면에서 앞). 요크·원판은 그림 자세(원판 55도)"""
    xy = yoke_x_at(TH_FIG)
    sk = lambda h: dict(kind="skewer", len=25, at=h, solid=_sk(*K.hole(h), -SK_BACK, SK_FRONT))
    rg = lambda h: dict(kind="ring", t=2, solid=_ring(*K.hole(h), G_RING_D0))
    return dict(
        turn=0,
        view=dict(az=-30, el=17, zoom=1.12),
        steps=[
            dict(text="무대는 세워서 써요. 뒤판이 앞을 보고 바닥판이 아래에 깔려 있어요. "
                      "꼬치를 표대로 잘라요: 25 mm 5개, 40 mm 1개예요.", add=[]),
            dict(text=f"25 mm 꼬치를 뒤에서 {AX_H} 구멍에 꼭 끼워요. 앞으로 17 mm 나오고 뒤로 2 mm 남아요. 원판의 축이 돼요.",
                 add=[dict(kind="skewer", len=AX_SK, at=AX_H, solid=axis_skewer())]),
            dict(text="원판을 앞 테가 바닥으로 가게 놓고 요크의 긴 구멍을 위에서 씌워요. 앞 테가 요크를 막아 줘요. "
                      "둘을 함께 꼬치에 끼우고, 원판 뒤쪽 가운데의 돋을(볼록한 자리)이 뒤판에 닿게 밀어요.",
                 add=[dict(kind="print", file="090-disc.stl", solid=disc_solid(TH_FIG)),
                      dict(kind="print", file="090-yoke.stl", solid=yoke_solid(xy))]),
            dict(text="꼬치 앞끝에 얇은 고리 1개를 끼워 원판이 빠지지 않게 해요. 원판이 가볍게 돌아야 해요.",
                 add=[dict(kind="ring", t=2, solid=axis_ring())]),
            dict(text=f"왼쪽 막대 끝에서 안내를 끼워 밀어 {GUIDE_HOLES[0][0]}, {GUIDE_HOLES[0][1]} 에 맞춰요. 25 mm 꼬치 둘을 앞에서 끼워 뒤판 구멍까지 밀고, 끝마다 얇은 고리를 끼워요.",
                 add=[dict(kind="print", file="090-guide.stl", solid=guide_solid(0))] + [sk(h) for h in GUIDE_HOLES[0]] + [rg(h) for h in GUIDE_HOLES[0]]),
            dict(text=f"오른쪽 막대 끝에서도 안내를 끼워 {GUIDE_HOLES[1][0]}, {GUIDE_HOLES[1][1]} 에 맞춰요. 25 mm 꼬치 둘과 얇은 고리 둘을 같게 끼워요.",
                 add=[dict(kind="print", file="090-guide.stl", solid=guide_solid(1))] + [sk(h) for h in GUIDE_HOLES[1]] + [rg(h) for h in GUIDE_HOLES[1]]),
            dict(text="40 mm 꼬치를 원판 앞 테의 작은 구멍에 10 mm 끝까지 꽂아요. 손잡이예요.",
                 add=[dict(kind="skewer", len=HANDLE_SK, solid=handle_solid(TH_FIG))]),
            dict(text="손잡이를 잡고 천천히 돌려요. 요크와 막대가 좌우로만 오가요. 반대 방향으로도 돌려 봐요.", add=[]),
        ])
