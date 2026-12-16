# 065 탭핏 구동 간헐 회전 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m065.ts(kit/k065.ts), 설계표 docs/mm507-sheets/065.md.
# 계속 도는 구동 바퀴 C 에 탭핏(돌기 팔)이 붙어 있어요. C 가 한 바퀴 돌 때마다 탭핏이 스터드 바퀴 D 의 스터드(핀) 하나를 쳐서
# D 를 한 칸(36° = 1/10 바퀴)만 돌려요. 나머지 시간에는 정지 레버의 코가 스터드 두 개 사이에 끼어 D 를 꽉 잡고 있어요.
#   · 구동 바퀴 C: 테두리에 홈이 하나. 정지 레버의 꼬리가 C 테두리 밑에 닿아 있어요.
#       꼬리가 테두리에 받쳐 있으면 레버의 코는 내려갈 수 없어서 D 가 잠겨요. C 의 홈이 꼬리 위에 오면 꼬리가 홈으로 올라갈 수 있어서
#       스터드가 코를 밀어 내리고 지나가요(D 가 풀리는 때).
#   · 정지 레버: 꼬리 쪽에 무게(두꺼운 덩어리 + 100원 동전 3개 칸)를 달아 코가 늘 위로, 스터드 사이로 눌려요(무게로 누르는 멈춤쇠).
#       스터드가 코를 넘을 때는 이 무게를 이기고 밀어 내려야 하고(딸깍), 코가 올라온 뒤에는 홈을 빠져나오는 C 테두리 비탈이 꼬리를 눌러 마저 맞춰 줘요.
#   · 손잡이는 C 의 축(탭핏 축)에 얹은 「탭핏 + 손잡이 팔」 부품 끝에 꽂은 꼬치예요. 이 부품은 C 앞면의 D 모양 돌기에 끼워 함께 돌아요.
#
# 좌표(mm): x 오른쪽 +, y 위 +, z 앞 +. 이 파일의 입체는 모두 조립 좌표: 뒤판 앞면 z = 0(뒤판은 z −6~0).
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
import trimesh
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 65
NAME = "탭핏 구동 간헐 회전"
MODEL = "m065"

DEG = math.pi / 180

# ═════════════════ 자리(구멍) ═════════════════
HOLE_C, HOLE_D, HOLE_P = "F9", "P9", "K4"        # 구동 바퀴 축, 스터드 바퀴 축, 정지 레버 받침점
CX, CY = K.hole(HOLE_C)                          # (−50, 100)
DX, DY = K.hole(HOLE_D)                          # ( 50, 100)
PX, PY = K.hole(HOLE_P)                          # (  0,  50)
S_CD = DX - CX                                   # 두 바퀴 축 사이 100 mm(3D 모델 95 mm 에서 격자에 맞춰 늘림)

# ═════════════════ 바퀴 ═════════════════
RC = 46.0                                        # 구동 바퀴 C 반지름(3D 모델 0.92 × 50)
RD = 46.0                                        # 스터드 바퀴 D 반지름
NS = 10                                          # 스터드 수
STEP = 360.0 / NS                                # 36°
RING = 41.5                                      # 스터드가 놓인 반지름(0.83 × 50)
STUD_R = 2.5                                     # 스터드 반지름(0.05 × 50)
ZC0, ZC1 = 0.0, 9.0                              # C 바퀴 판 z 범위
ZB1 = 15.5                                       # C 앞면의 D 모양 돌기 끝(탭핏 부품이 앉는 곳 9.5~15.5)
ZD0, ZD1 = 0.0, 3.0                              # 스터드 바퀴 판(가볍게 3 mm: 마찰을 줄여 무게가 코로 바퀴를 밀어 맞추기 쉽게)
ZD_HUB = 6.0                                     # D 허브 앞면
ZS1 = 16.0                                       # 스터드 윗면(판 앞면 4 위로 12)
ZL0, ZL1 = 4.5, 8.5                              # 정지 레버 판(스터드 구간 안, D 판에서 0.5 띄움)
ZL_BLK0 = 0.5                                    # 꼬리 무게 덩어리 뒤끝
ZT0, ZT1 = 9.5, 15.5                             # 탭핏 + 손잡이 팔 부품(C 판·레버에서 0.5~1 띄움, 스터드 구간 안)

HUB_C = 14.0                                     # C 허브 반지름
WIN_C = 33.0                                     # C 창 바깥 반지름
HUB_D = 12.0
WIN_D = 37.0
SPOKES = 5
SPOKE_W = 6.0
BOSS_R, BOSS_FLAT = 8.0, 6.0                     # D 모양 돌기: 반지름 8, 평평한 면이 가운데에서 6
BOSS_DEG = 200.0                                 # 평평한 면이 있는 쪽의 각(C 자기 좌표)
FIT_GAP = 0.2                                    # 돌기와 탭핏 부품 구멍 사이 한쪽 틈

# 홈(C 자기 좌표 각)
NU, NFLAT, NRAMP, NDEPTH = 15.0, 18.0, 12.0, 8.0

# 탭핏(C 자기 좌표)
TAP_DEG = 88.0                                   # 탭핏 축선 각
TAP_L, TAP_H0, TAP_H1 = 64.0, 4.25, 1.5          # 길이, 허브 쪽 반폭, 끝 반폭(쐐기)
CRK_DEG = TAP_DEG + 180.0                        # 손잡이 팔 각(탭핏 반대쪽)
CRK_R = 26.0                                     # 손잡이 꼬치 구멍이 축에서 떨어진 거리(18 mm 이상)
CRK_W = 11.0                                     # 손잡이 팔 폭
HUB_T = 14.0                                     # 탭핏 부품 허브 반지름
HOLE_BLIND = 4.0                                 # 손잡이 구멍 깊이(바닥 2 mm 남김: 6 − 4)

# 정지 레버(받침점 P 기준 좌표, 레버 각 0 = 막대가 수평)
LV_XN = DX - PX                                  # 코가 있는 가로 자리(D 바로 아래) 50
LV_YT = (DY - RING) - PY + 3.0                   # 코 끝 높이: D 링 맨 아래보다 3 mm 안쪽 → 11.5
LV_TIPW, LV_NOSE_H, LV_BASE_HW = 1.5, 8.0, 15.0  # 코 끝 반폭, 코 높이, 밑변 반폭
LV_BAR_W = 8.0
LV_HUB = 9.0
LV_BLK = (-48.0, -14.0, -26.0, 5.4)              # 꼬리 무게 덩어리(x0, x1, y0, y1): 100원 동전 칸이 들어가게 아래로 키움
COIN_D, COIN_T, COIN_G = 24.0, 1.75, 5.42        # 100원 동전(019 와 같은 값)
N_COIN = 3                                       # 꼬리 동전 칸에 넣는 동전 수
POCKET_R = COIN_D / 2 + 0.4                      # 동전 칸 반지름(한쪽 0.4 여유)
POCKET_C = ((LV_BLK[0] + LV_BLK[1]) / 2, (LV_BLK[2] + LV_BLK[3]) / 2)   # 동전 칸 가운데(받침점 기준)
POCKET_Z1 = 0.5 + N_COIN * COIN_T + 0.45         # 동전 칸 바닥(앞쪽 벽 뒷면). 칸은 뒤판 쪽으로 열려 있어 끼우면 뒤판이 뚜껑이 돼요
INFILL_MIN = 0.3                                 # 출력 무게를 낮게 잡는 몫(채움 20% + 벽 3겹이면 꽉 찬 것의 약 30~50%)

# 꼬치·고리
SK_C, SK_D, SK_P, SK_H = 30, 20, 25, 30          # 꼬치 길이: C 축, D 축, 레버 받침, 손잡이
SK_BACK = 2.0                                    # 뒤판 뒤로 나오는 길이
RING_T2, RING_T4 = 2.0, 4.0
Z_RING_C = (ZB1 + 0.5, ZB1 + 0.5 + RING_T2)      # C 축 앞 고리 16~18
Z_RING_D = (ZD_HUB + 0.5, ZD_HUB + 0.5 + RING_T2)  # D 축 앞 고리 6.5~8.5
Z_RING_P = (ZL1 + 0.5, ZL1 + 0.5 + RING_T2)      # 레버 앞 고리 9~11
Z_SPACER_P = (0.0, RING_T4)                      # 레버 뒤 4 mm 고리 0~4

# 한 바퀴 풀이
E_PLA = 3500.0
MU = 0.4                                         # 출력물 마찰 계수
RHO_PLA = 1.24e-3                                # g/mm³


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def pol(r, deg, cx=0.0, cy=0.0):
    return (cx + r * math.cos(deg * DEG), cy + r * math.sin(deg * DEG))


def smooth(x):
    return 0.0 if x <= 0 else 1.0 if x >= 1 else x * x * (3 - 2 * x)


def cyl_z(x, y, z0, z1, r, seg=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, seg).translate((x, y, z0))


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def rotz(m, deg):
    return m.rotate((0.0, 0.0, deg))


def spokes_cut(r_out, n=SPOKES, w=SPOKE_W, ph=0.0):
    return unary_union([affinity.rotate(box(0, -w / 2, r_out + 2, w / 2), ph + 360.0 * k / n, origin=(0, 0)) for k in range(n)])


# ═════════════════ 2D 모양(부품 자기 좌표, 축이 원점) ═════════════════
@lru_cache(None)
def c_outline():
    """구동 바퀴 C 바깥 윤곽(홈 포함). 홈 가운데가 자기 좌표 NU 도"""
    pts = []
    n = 480
    for i in range(n):
        a = 360.0 * i / n
        d = abs(((a - NU + 180.0) % 360.0) - 180.0)
        r = RC - NDEPTH * (1.0 - smooth((d - NFLAT) / NRAMP))
        pts.append(pol(r, a))
    return Polygon(pts)


@lru_cache(None)
def boss_plan(gap=0.0):
    """C 앞면의 D 모양 돌기(gap 만큼 키우면 탭핏 부품의 구멍)"""
    circ = Point(0, 0).buffer(BOSS_R + gap, 96)
    cut = affinity.rotate(box(BOSS_FLAT + gap, -BOSS_R - 3, BOSS_R + 3, BOSS_R + 3), BOSS_DEG, origin=(0, 0))
    return circ.difference(cut)


@lru_cache(None)
def c_plan():
    wins = Point(0, 0).buffer(WIN_C, 128).difference(Point(0, 0).buffer(HUB_C, 64)).difference(spokes_cut(WIN_C, ph=NU + 36.0))
    wins = wins.buffer(-1.5, join_style=1).buffer(1.5, join_style=1)
    return c_outline().difference(wins).difference(K.turn_hole())


@lru_cache(None)
def tap_wedge():
    """탭핏 쐐기(허브 쪽이 넓고 끝이 가늘어요). 축선이 +x"""
    xe = TAP_L - TAP_H1
    pts = [(0, -TAP_H0), (xe, -TAP_H1)]
    for k in range(1, 12):
        b = -math.pi / 2 + math.pi * k / 12
        pts.append((xe + TAP_H1 * math.cos(b), TAP_H1 * math.sin(b)))
    pts += [(xe, TAP_H1), (0, TAP_H0)]
    return Polygon(pts)


def tap_poly_c():
    """C 자기 좌표의 탭핏"""
    return affinity.rotate(tap_wedge(), TAP_DEG, origin=(0, 0))


@lru_cache(None)
def crank_hole_pos():
    return pol(CRK_R, CRK_DEG)


@lru_cache(None)
def tap_part_plan():
    """탭핏 + 손잡이 팔 부품(C 자기 좌표, 조립 자세)"""
    crank = LineString([(0, 0), pol(CRK_R, CRK_DEG)]).buffer(CRK_W / 2, 48)
    g = unary_union([Point(0, 0).buffer(HUB_T, 96), tap_poly_c(), crank])
    g = g.buffer(-1.0, join_style=1).buffer(1.0, join_style=1)       # 안쪽 모서리 둥글게
    return g.difference(boss_plan(FIT_GAP))


@lru_cache(None)
def d_plan():
    """스터드 바퀴 D(판): 자기 좌표 0° 에 스터드 0 번"""
    wins = Point(0, 0).buffer(WIN_D, 128).difference(Point(0, 0).buffer(HUB_D, 64)).difference(spokes_cut(WIN_D, ph=18.0))
    wins = wins.buffer(-1.5, join_style=1).buffer(1.5, join_style=1)
    return Point(0, 0).buffer(RD, 160).difference(wins).difference(K.turn_hole())


def stud_pts():
    return [pol(RING, STEP * i) for i in range(NS)]


@lru_cache(None)
def lever_main():
    """정지 레버 막대·코·허브(받침점 기준, 레버 각 0)"""
    wedge = Polygon([(LV_XN - LV_BASE_HW, LV_YT - LV_NOSE_H), (LV_XN - LV_TIPW, LV_YT), (LV_XN + LV_TIPW, LV_YT), (LV_XN + LV_BASE_HW, LV_YT - LV_NOSE_H)])
    sw = LV_BAR_W / 2
    bar = box(-48.0, -sw, LV_XN + LV_BASE_HW, LV_YT - LV_NOSE_H + 0.5)
    hub = Point(0, 0).buffer(LV_HUB, 64)
    return unary_union([wedge, bar, hub])


@lru_cache(None)
def lever_blk():
    x0, x1, y0, y1 = LV_BLK
    return box(x0, y0, x1, y1).buffer(-3.0, join_style=1).buffer(3.0, join_style=1)


@lru_cache(None)
def lever_all():
    return unary_union([lever_main(), lever_blk()])


# ═════════════════ 2D 로 푸는 한 바퀴(그림·계산용) ═════════════════
class Tol:
    """공차·어긋남: 부품 자리를 조금씩 옮겨 봐요"""
    def __init__(self, c=(0.0, 0.0), d=(0.0, 0.0), p=(0.0, 0.0), tap=0.0):
        self.c, self.d, self.p, self.tap = c, d, p, tap


T0 = Tol()


def c_world(tau, tol=T0):
    g = affinity.rotate(c_outline(), -tau, origin=(0, 0))
    return affinity.translate(g, CX + tol.c[0], CY + tol.c[1])


def tap_world(tau, tol=T0):
    g = affinity.rotate(tap_poly_c(), -tau + tol.tap, origin=(0, 0))
    return affinity.translate(g, CX + tol.c[0], CY + tol.c[1])


def studs_world(g, tol=T0):
    out = []
    for i in range(NS):
        a = 180.0 + STEP * i + g
        x, y = pol(RING, a, DX + tol.d[0], DY + tol.d[1])
        out.append(Point(x, y).buffer(STUD_R, 32))
    return out


def lever_world(a, tol=T0, plan=None):
    g = affinity.rotate(lever_all() if plan is None else plan, a, origin=(0, 0))
    return affinity.translate(g, PX + tol.p[0], PY + tol.p[1])


def _first_hit(clear, lo, hi, step):
    """lo 에서 위로 올라가며 처음 막히기 직전 값(lo 가 막혀 있으면 None)"""
    if not clear(lo):
        return None
    a = lo
    while a < hi:
        if not clear(min(a + step, hi)):
            l, h = a, min(a + step, hi)
            for _ in range(22):
                m = (l + h) / 2
                if clear(m):
                    l = m
                else:
                    h = m
            return l
        a += step
    return hi


def a_stud(g, tol=T0):
    """D 가 g 도 돌아 있을 때 레버 코가 스터드에 안 닿고 올라갈 수 있는 가장 큰 각(도)"""
    S = studs_world(g, tol)

    def clear(a):
        L = lever_world(a, tol)
        return not any(L.intersects(s) for s in S)
    return _first_hit(clear, -20.0, 20.0, 0.25)


def a_rim(tau, tol=T0):
    """C 가 tau 도 돌았을 때 꼬리가 테두리를 안 파고들려면 코가 올라 있어야 하는 최소 각(도)"""
    C = c_world(tau, tol)

    def clear(a):
        return not lever_world(a, tol).intersects(C)
    lo, hi = -20.0, 20.0
    if not clear(hi):
        return None
    for _ in range(26):
        m = (lo + hi) / 2
        if clear(m):
            hi = m
        else:
            lo = m
    return hi


def tap_clear(tau, g, tol=T0):
    T = tap_world(tau, tol)
    return not any(T.intersects(s) for s in studs_world(g, tol))


def solve_tap(tau, gprev, tol=T0):
    """탭핏이 스터드를 미는 만큼 D 가 가야 하는 각: gprev 이상에서 처음 안 닿는 g"""
    if tap_clear(tau, gprev, tol):
        return gprev
    g, step = gprev, 0.1
    while g < gprev + 40:
        g += step
        if tap_clear(tau, g, tol):
            lo, hi = g - step, g
            for _ in range(20):
                m = (lo + hi) / 2
                if tap_clear(tau, m, tol):
                    hi = m
                else:
                    lo = m
            return hi
    return None


@lru_cache(None)
def _a_stud_tab(tolkey):
    tol = Tol(*tolkey)
    xs = [i * 0.25 for i in range(0, 145)]            # 0° ~ 36°
    return xs, [a_stud(x, tol) for x in xs]


def a_stud_fast(g, tol=T0):
    """a_stud 를 표에서 읽기(D 는 36° 마다 같은 모양이라 g 를 36° 로 나눈 나머지만 써요)"""
    xs, ys = _a_stud_tab((tol.c, tol.d, tol.p, 0.0))
    gm = g % STEP
    i = min(int(gm / 0.25), len(xs) - 2)
    t = (gm - xs[i]) / 0.25
    return ys[i] * (1 - t) + ys[i + 1] * t


def simulate(dtau=1.0, tau0=0.0, tau1=360.0, g0=0.0, tol=T0, mode="rim"):
    """C 를 시계로 돌려 가며 (tau, D 이동각 g, 레버 각 a, 림이 요구하는 최소 각, 표시) 목록.
    mode "rim": 무게가 없다고 보고 탭핏이 미는 만큼 + 테두리 비탈이 코를 밀어 올리는 만큼만 D 가 가요(가장 느린 쪽).
    mode "snap": 스터드가 코의 가운데를 지나면 무게가 코를 올려 D 를 끝까지 밀어 줘요(가장 빠른 쪽)."""
    out = []
    g = g0
    tau = tau0
    xs, ys = _a_stud_tab((tol.c, tol.d, tol.p, 0.0))
    gmid = xs[min(range(len(xs)), key=lambda i: ys[i])]          # 코가 스터드 가운데에 걸린 자리(약 18°)
    while tau <= tau1 + 1e-9:
        gt = solve_tap(tau, g, tol)
        ar = a_rim(tau, tol)
        flag = ""
        if gt is None:
            out.append((tau, None, None, ar, "탭핏막힘", False))
            break
        g2 = gt
        pushed = gt > g + 1e-6
        gm = g2 % STEP
        if mode == "snap" and gm > gmid + 0.05:
            g2 = g2 - gm + STEP
            flag = "무게로 끝까지"
        ast = a_stud_fast(g2, tol)
        if ar is not None and ast < ar - 1e-6:
            gg = g2
            ok = False
            while gg < g2 + STEP:
                gg += 0.1
                if a_stud_fast(gg, tol) >= ar - 1e-6:
                    ok = True
                    break
            if ok and (gg % STEP) > gmid - 0.5 or ok and gg % STEP < 3.0:
                g2 = gg
                ast = a_stud_fast(g2, tol)
                flag = "테두리가 밀어 줌"
            else:
                flag = "걸림"
        out.append((tau, g2, ast, ar, flag, pushed))
        g = g2
        tau += dtau
    return out


def simulate_rev(dtau=0.5, tau1=-720.0, tol=T0):
    """손잡이를 거꾸로(반시계) 돌릴 때: (tau, g, 막힘) 목록. 무게가 없다고 보고 탭핏이 미는 만큼 + 테두리가 꼬리를 눌러 코가 미는 만큼만 가요.
    막힘 = 코가 스터드를 피할 수 없고 테두리도 꼬리를 못 올리게 할 때(손잡이가 더 안 돌아감)"""
    out, g, tau = [], 0.0, 0.0
    while tau >= tau1 - 1e-9:
        if not tap_clear(tau, g, tol):
            gg = g
            while not tap_clear(tau, gg, tol) and gg > g - 40.0:
                gg -= 0.05
            g = gg
        ar = a_rim(tau, tol)
        jam = False
        if ar is not None and a_stud_fast(g, tol) < ar - 1e-6:
            gg = g
            while gg > g - STEP and a_stud_fast(gg, tol) < ar - 1e-6:
                gg -= 0.05
            if a_stud_fast(gg, tol) >= ar - 1e-6 and tap_clear(tau, gg, tol):
                g = gg
            else:
                jam = True
        out.append((tau, g, jam))
        if jam or not tap_clear(tau, g, tol):
            out[-1] = (tau, g, True)
            break
        tau -= dtau
    return out


# ═════════════════ 입체(조립 좌표, 축이 원점인 부품 자기 자리) ═════════════════
def _noh(plan, hole=None):
    return plan


def ring_solid(x, y, z0, t):
    return (mf.Manifold.cylinder(t, K.RING_OD / 2, K.RING_OD / 2, 64)
            - mf.Manifold.cylinder(t + 2.0, K.RING_D / 2, K.RING_D / 2, 64).translate((0.0, 0.0, -1.0))).translate((x, y, z0))


def skewer_solid(x, y, z0, z1):
    return cyl_z(x, y, z0, z1, K.SKEWER_D / 2, 48)


@lru_cache(None)
def c_solid():
    """구동 바퀴 C(홈 + 창 + 허브) + 앞면 D 모양 돌기. 축 = 원점, 자기 좌표 각 0(홈 가운데 NU)"""
    wins = Point(0, 0).buffer(WIN_C, 128).difference(Point(0, 0).buffer(HUB_C, 64)).difference(spokes_cut(WIN_C, ph=NU + 36.0))
    wins = wins.buffer(-1.5, join_style=1).buffer(1.5, join_style=1)
    disk = c_outline().difference(wins)
    m = K.prism(disk, ZC0, ZC1) + K.prism(boss_plan(0.0), ZC1 - 0.1, ZB1)
    return m - K.prism(K.turn_hole(), ZC0 - 1.0, ZB1 + 1.0)


@lru_cache(None)
def tap_solid():
    """탭핏 + 손잡이 팔(한 몸). 손잡이 꼬치 구멍은 앞에서 4 mm 깊이(바닥 2 mm)"""
    m = K.prism(tap_part_plan(), ZT0, ZT1)
    hx, hy = crank_hole_pos()
    return m - K.prism(K.fit_hole(hx, hy), ZT1 - HOLE_BLIND, ZT1 + 1.0)


@lru_cache(None)
def d_solid():
    """스터드 바퀴 D(판 + 허브 + 스터드 10개). 스터드 0 번이 자기 좌표 0°"""
    wins = Point(0, 0).buffer(WIN_D, 128).difference(Point(0, 0).buffer(HUB_D, 64)).difference(spokes_cut(WIN_D, ph=18.0))
    wins = wins.buffer(-1.5, join_style=1).buffer(1.5, join_style=1)
    plate = Point(0, 0).buffer(RD, 160).difference(wins)
    m = K.prism(plate, ZD0, ZD1) + K.prism(Point(0, 0).buffer(8.0, 64), ZD1 - 0.1, ZD_HUB)
    for x, y in stud_pts():
        m = m + cyl_z(x, y, ZD1 - 0.1, ZS1, STUD_R, 32)
    return m - K.prism(K.turn_hole(), ZD0 - 1.0, ZD_HUB + 1.0)


@lru_cache(None)
def lever_solid():
    """정지 레버(받침점이 원점, 레버 각 0): 판 z 4.5~8.5 + 꼬리 무게 덩어리 z 0.5~8.5.
    꼬리 덩어리 뒤쪽(뒤판 쪽)에 100원 동전 칸(동전 N_COIN 개)이 열려 있어요. 꼬치에 끼우면 뒤판이 칸의 뚜껑이 돼요"""
    m = K.prism(lever_all(), ZL0, ZL1) + K.prism(lever_blk(), ZL_BLK0, ZL0 + 0.1)
    m = m - K.prism(Point(*POCKET_C).buffer(POCKET_R, 96), ZL_BLK0 - 1.0, POCKET_Z1)
    return m - K.prism(K.turn_hole(), ZL_BLK0 - 1.0, ZL1 + 1.0)


def coins_local():
    """동전 칸에 든 동전(받침점 기준, 레버 각 0). 칸 아래쪽 벽에 얹혀 있어요"""
    cx, cy = POCKET_C
    cy = cy - (POCKET_R - COIN_D / 2 - 0.05)
    z0 = ZL_BLK0 + 0.2
    return K.prism(Point(cx, cy).buffer(COIN_D / 2, 64), z0, z0 + N_COIN * COIN_T)


def coins_at(a, tol=None):
    tol = tol or T0
    return rotz(coins_local(), a).translate((PX + tol.p[0], PY + tol.p[1], 0.0))


def c_at(tau, tol=T0):
    return rotz(c_solid(), -tau).translate((CX + tol.c[0], CY + tol.c[1], 0.0))


def tap_at(tau, tol=T0):
    return rotz(tap_solid(), -tau).translate((CX + tol.c[0], CY + tol.c[1], 0.0))


def handle_at(tau, tol=T0):
    hx, hy = crank_hole_pos()
    a = -tau * DEG
    x = CX + tol.c[0] + hx * math.cos(a) - hy * math.sin(a)
    y = CY + tol.c[1] + hx * math.sin(a) + hy * math.cos(a)
    return cyl_z(x, y, ZT1 - HOLE_BLIND, ZT1 - HOLE_BLIND + SK_H, K.SKEWER_D / 2, 32)


def d_at(g, tol=T0):
    return rotz(d_solid(), 180.0 + g).translate((DX + tol.d[0], DY + tol.d[1], 0.0))


def lever_at(a, tol=T0):
    return rotz(lever_solid(), a).translate((PX + tol.p[0], PY + tol.p[1], 0.0))


def statics():
    S = dict(board=bx(-115, 115, 3, 173, -K.BOARD_T, 0.0), base=bx(-120, 120, 0, K.BASE_TOP, -48, 48))
    S["꼬치C"] = skewer_solid(CX, CY, -K.BOARD_T - SK_BACK, -K.BOARD_T - SK_BACK + SK_C)
    S["꼬치D"] = skewer_solid(DX, DY, -K.BOARD_T - SK_BACK, -K.BOARD_T - SK_BACK + SK_D)
    S["꼬치P"] = skewer_solid(PX, PY, -K.BOARD_T - SK_BACK, -K.BOARD_T - SK_BACK + SK_P)
    S["고리C"] = ring_solid(CX, CY, Z_RING_C[0], RING_T2)
    S["고리D"] = ring_solid(DX, DY, Z_RING_D[0], RING_T2)
    S["고리P앞"] = ring_solid(PX, PY, Z_RING_P[0], RING_T2)
    S["고리P뒤"] = ring_solid(PX, PY, Z_SPACER_P[0], RING_T4)
    return S


def movers(tau, g, a, tol=T0):
    return dict(C=c_at(tau, tol), 탭핏=tap_at(tau, tol), 손잡이=handle_at(tau, tol), D=d_at(g, tol), 레버=lever_at(a, tol), 동전=coins_at(a, tol))


NM = dict(C="구동 바퀴", 탭핏="탭핏 + 손잡이 팔", 손잡이="손잡이 꼬치", D="스터드 바퀴", 레버="정지 레버", 동전="꼬리 동전")


def _bb(m):
    return m.bounding_box()


def _near(a, b):
    ba, bb = _bb(a), _bb(b)
    return not (ba[3] < bb[0] or bb[3] < ba[0] or ba[4] < bb[1] or bb[4] < ba[1] or ba[5] < bb[2] or bb[5] < ba[2])


# ═════════════════ 뽑는 부품 ═════════════════
def make_drive():
    return c_solid()


def make_tappet():
    return tap_solid().translate((0.0, 0.0, -ZT0))


def make_studwheel():
    return d_solid()


def make_lever():
    """앞면(레버 판 앞쪽)을 바닥에 놓도록 뒤집어요: 꼬리 덩어리가 위로 서요"""
    return lever_solid().rotate((180.0, 0.0, 0.0)).translate((0.0, 0.0, ZL1))


PARTS = [
    dict(file="065-drive.stl", label="구동 바퀴(테두리 홈 + 납작면 돌기, 한 몸)", count=1, make=make_drive,
         pose="뒤판에 닿는 면을 바닥에 놓고 납작면 돌기가 위로 오게 뽑아요. 받침 필요 없음"),
    dict(file="065-tappet.stl", label="탭핏 + 손잡이 팔(한 몸)", count=1, make=make_tappet,
         pose="뒤판 쪽 면을 바닥에 놓아요(손잡이 꼬치 구멍이 위로 열려요). 받침 필요 없음"),
    dict(file="065-studwheel.stl", label="스터드 바퀴(스터드 10개, 한 몸)", count=1, make=make_studwheel,
         pose="판을 바닥에 놓고 스터드가 위로 서게 뽑아요. 받침 필요 없음"),
    dict(file="065-lever.stl", label="정지 레버(꼬리 무게 덩어리 + 동전 칸, 한 몸)", count=1, make=make_lever,
         pose="뒤집어서 얇은 판 쪽을 바닥에 놓아요(꼬리의 두꺼운 덩어리와 동전 칸 입구가 위로 와요). 받침 필요 없음"),
]
SKEWERS = [
    dict(len=SK_C, count=1, use="구동 바퀴 축(앞 끝에 2 mm 고리)", at=[HOLE_C]),
    dict(len=SK_D, count=1, use="스터드 바퀴 축(앞 끝에 2 mm 고리)", at=[HOLE_D]),
    dict(len=SK_P, count=1, use="정지 레버 받침(뒤에 4 mm 고리, 앞 끝에 2 mm 고리)", at=[HOLE_P]),
    dict(len=SK_H, count=1, use="손잡이(탭핏 팔 끝 구멍에 앞에서 꽂아요)", at=[]),
]
RINGS = {2: 3, 4: 1}
BUY = [(f"100원 동전(정지 레버 꼬리의 동전 칸에 넣는 무게)", f"{N_COIN}개")]

# ═════════════════ 풀이·계산 ═════════════════
def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지"""
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _overhang(m):
    """바닥(z=0)에서 떠 있는 아랫면(아래를 보는 면) 넓이(mm²) — 서포트가 필요한 곳"""
    tm = K.to_mesh(m)
    nz = tm.face_normals[:, 2]
    zc = tm.triangles_center[:, 2]
    sel = (nz < -0.5) & (zc > 0.05)
    return float(tm.area_faces[sel].sum())


def _sections(res):
    """한 바퀴 풀이에서 구간을 뽑아요: 탭핏이 미는 τ 범위, D 가 움직이는 τ 범위"""
    pushed = [r[0] for r in res if r[5]]
    moved = [r[0] for i, r in enumerate(res) if i and r[1] is not None and abs(r[1] - res[i - 1][1]) > 1e-3]
    return (min(pushed), max(pushed)) if pushed else None, (min(moved), max(moved)) if moved else None


def _contact_count(tau, g, tol=T0):
    """탭핏 가장자리에 거의 닿은(0.02 mm 이내) 스터드 수"""
    T = tap_world(tau, tol)
    return sum(1 for s in studs_world(g, tol) if T.distance(s) < 0.02)


def _lever_props():
    """(레버+동전 무게 g, 출력 레버 무게 g, 출력 레버 무게 중심 x, 동전 무게 중심 x, 코를 올리는 모멘트 N·mm(꽉 찬 출력), 같은 모멘트(채움을 낮게 잡음))"""
    tm = K.to_mesh(lever_solid())
    m_pla = tm.volume * RHO_PLA                          # g(꽉 찬 출력이라고 볼 때)
    x_pla = float(tm.center_mass[0])
    cm = K.to_mesh(coins_local())
    m_coin = N_COIN * COIN_G
    x_coin = float(cm.center_mass[0])
    up_pla = -m_pla * 9.81e-3 * x_pla                   # 출력 레버 무게가 코를 위로 누르는 모멘트(N·mm, + 가 코를 올림)
    up_coin = -m_coin * 9.81e-3 * x_coin                # 동전이 코를 위로 누르는 모멘트
    full = up_pla + up_coin
    low = min(up_pla * INFILL_MIN, up_pla) + up_coin    # 출력 무게를 채움에 따라 30% 만 친 쪽(코 쪽이 무거우면 그대로)
    return m_pla + m_coin, m_pla, x_pla, x_coin, full, low


def _flank_deg():
    return math.degrees(math.atan2(LV_NOSE_H, LV_BASE_HW - LV_TIPW))


def _play_range(a_lock):
    """레버가 a_lock 아래로 못 내려가게 잠겨 있을 때 D 가 36° 칸 한가운데 근처에서 노는 각(±)"""
    xs, ys = _a_stud_tab((T0.c, T0.d, T0.p, 0.0))
    lo = 0.0
    for x, y in zip(xs, ys):
        if x > STEP / 2:
            break
        if y >= a_lock:
            lo = x
    return lo


def check():
    rows = []
    mass, m_pla, xcm, x_coin, m_up, m_up_low = _lever_props()
    hole_ok = (K.name_of(CX, CY) == HOLE_C and K.name_of(DX, DY) == HOLE_D and K.name_of(PX, PY) == HOLE_P)
    rows.append(K.row("축 자리가 뒤판 구멍 위(두 바퀴·레버 받침)", hole_ok and CY == DY and S_CD == 100.0,
                      f"구동 바퀴 {HOLE_C}({CX:.0f}, {CY:.0f}), 스터드 바퀴 {HOLE_D}({DX:.0f}, {DY:.0f}), 정지 레버 받침 {HOLE_P}({PX:.0f}, {PY:.0f}). "
                      f"두 바퀴 축 사이 {S_CD:.0f} mm(3D 모델의 95 mm 를 구멍 격자에 맞춰 5 mm 늘렸어요), 바퀴 반지름 {RC:g}·{RD:g}: 틈 {S_CD - RC - RD:.0f} mm, 스터드 {NS}개가 반지름 {RING:g} mm 원 위(3D 모델과 같아요)"))
    # ── 한 바퀴 풀이: 칸 수·각 ──
    r3 = simulate(dtau=2.0, tau1=1080.0, mode="rim")
    r3s = simulate(dtau=2.0, tau1=1080.0, mode="snap")

    def at_tau(res, t):
        return min(res, key=lambda r: abs(r[0] - t))[1]
    gains = [at_tau(r3, 360.0 * k) - (at_tau(r3, 360.0 * (k - 1)) if k > 1 else 0.0) for k in (1, 2, 3)]
    gains_s = [at_tau(r3s, 360.0 * k) - (at_tau(r3s, 360.0 * (k - 1)) if k > 1 else 0.0) for k in (1, 2, 3)]
    tot3 = at_tau(r3, 1080.0)
    # 첫 바퀴는 레버가 코를 올려 맞추는 쪽에서 끝나므로 다음 바퀴에서 36° 로 같아져요
    g_after = [at_tau(r3, 360.0 * k) for k in (1, 2, 3)]
    inc = [g_after[1] - g_after[0], g_after[2] - g_after[1]]
    inc_s = [at_tau(r3s, 720.0) - at_tau(r3s, 360.0), at_tau(r3s, 1080.0) - at_tau(r3s, 720.0)]
    ok_step = all(abs(v - STEP) < 0.15 for v in inc + inc_s) and all(r[4] != "걸림" for r in r3 + r3s)
    rows.append(K.row("구동 한 바퀴(360°)에 스터드 바퀴는 정확히 한 칸(36° = 1/10 바퀴)", ok_step,
                      f"구동 바퀴를 세 바퀴(1080°) 돌렸더니 스터드 바퀴는 {tot3:.1f}° 가요. 바퀴마다 늘어나는 각: 테두리 비탈이 코를 밀어 올리는 쪽(무게가 없다고 볼 때) {inc[0]:.2f}°·{inc[1]:.2f}°, "
                      f"무게가 코를 끝까지 올리는 쪽 {inc_s[0]:.2f}°·{inc_s[1]:.2f}°: 한 바퀴에 한 칸(속도 비 1 : 10)이에요. 구동 바퀴는 시계, 스터드 바퀴는 반시계"))
    # ── 구동 각: 미는 동안 / 쉬는 동안 ──
    fine = simulate(dtau=0.25, tau0=40.0, tau1=180.0, mode="rim")
    push, move = _sections(fine)
    g_push_end = next(r[1] for r in fine if r[0] >= push[1] - 1e-9)
    g_final = fine[-1][1]
    fine_s = simulate(dtau=0.25, tau0=40.0, tau1=180.0, mode="snap")
    push_s, move_s = _sections(fine_s)
    rest_deg = 360.0 - (move[1] - move[0])
    arc_ok = 12.0 <= push[1] - push[0] <= 40.0 and 22.0 <= g_push_end <= 31.0 and rest_deg >= 300.0
    multi = max(_contact_count(r[0], r[1]) for r in fine if r[5])
    rows.append(K.row("구동 각: 탭핏이 미는 동안과 쉬는 동안", arc_ok and multi <= 1,
                      f"구동 바퀴가 {push[0]:.1f}°~{push[1]:.1f}°({push[1] - push[0]:.1f}° 동안)에서 탭핏이 스터드 하나를 쳐서 스터드 바퀴를 {g_push_end:.1f}° 밀어요(스터드 하나만 닿아요, 동시 최대 {multi}개). "
                      f"그 뒤 정지 레버 코가 올라오며 나머지 {STEP - g_push_end:.1f}° 를 맞춰 {move[1]:.1f}° 에서 스터드 바퀴가 멈춰요(스터드 바퀴가 움직이는 동안 구동 바퀴는 {move[1] - move[0]:.1f}°, 무게가 끝까지 밀 때는 {move_s[1] - move_s[0]:.1f}°). "
                      f"나머지 {rest_deg:.0f}° 동안 스터드 바퀴는 서 있어요(쉬는 동안)"))
    # ── 부품 겹침 0(입체로 한 바퀴) ──
    S = statics()
    worst = [0.0, ""]
    n_state = [0]

    def pairs(tau, g, a, tol=T0, tag=""):
        mv = movers(tau, g, a, tol)
        names = list(mv)
        n_state[0] += 1
        for i, x in enumerate(names):
            for y in names[i + 1:]:
                if _near(mv[x], mv[y]):
                    v = vol(mv[x] ^ mv[y])
                    if v > worst[0]:
                        worst[0], worst[1] = v, f"{NM[x]}와 {NM[y]} {tag}구동 바퀴 {tau:.1f}°"
            for k, s in S.items():
                if _near(mv[x], s):
                    v = vol(mv[x] ^ s)
                    if v > worst[0]:
                        worst[0], worst[1] = v, f"{NM[x]}와 {k} {tag}구동 바퀴 {tau:.1f}°"

    def scan(res, taus, tag):
        by = {round(r[0], 2): r for r in res}
        for t in taus:
            r = by.get(round(t, 2))
            if r is None or r[1] is None:
                continue
            a_hi = r[2]
            a_lo = max(r[3], -20.0) if r[3] is not None else a_hi
            for a in {round(a_hi, 3), round(min(a_lo, a_hi), 3)}:
                pairs(t, r[1], a, T0, tag)
    full_r = simulate(dtau=3.0, tau1=357.0, mode="rim")
    full_s = simulate(dtau=3.0, tau1=357.0, mode="snap")
    scan(full_r, [r[0] for r in full_r], "")
    scan(full_s, [r[0] for r in full_s], "무게로 ")
    n_full = n_state[0]
    inout_r = simulate(dtau=0.5, tau0=60.0, tau1=150.0, mode="rim")
    inout_s = simulate(dtau=0.5, tau0=60.0, tau1=150.0, mode="snap")
    scan(inout_r, [r[0] for r in inout_r], "")
    scan(inout_s, [r[0] for r in inout_s], "무게로 ")
    rows.append(K.row("부품 겹침 0(실제 입체를 한 바퀴 돌려 가며, 탭핏이 들어오고 나가는 순간 0.5° 마다)", worst[0] < 1e-3,
                      f"한 바퀴를 3° 마다 + 탭핏이 스터드에 닿기 전후 60°~150° 를 0.5° 마다, 두 가지 풀이(테두리가 밀 때·무게가 밀 때)에서 레버를 가장 높은 자리와 테두리에 받친 가장 낮은 자리에 두고 "
                      f"모두 {n_state[0]}자세를 쟀어요(구동 바퀴·탭핏 + 손잡이 꼬치·스터드 바퀴·레버·꼬리 동전 서로, 그리고 뒤판·바닥판·꼬치 셋·고리 넷). 가장 큰 겹침 {worst[0]:.5f} mm³ {worst[1]}"))
    # ── 거꾸로 돌리면 ──
    rv = simulate_rev(dtau=0.5, tau1=-720.0)
    rv_jam = any(r[2] for r in rv)
    g_rev = {k: min(rv, key=lambda r: abs(r[0] + 360.0 * k))[1] for k in (1, 2)}
    rv_move = [r[0] for i, r in enumerate(rv) if i and abs(r[1] - rv[i - 1][1]) > 1e-6 and r[0] > -360.0]
    worst[0], worst[1], n0 = 0.0, "", n_state[0]
    for i, (t, g_, _) in enumerate(rv):
        if i % 12 and not (rv_move and min(rv_move) - 2.0 <= t <= max(rv_move) + 2.0 and t > -360.0):
            continue
        a_hi = a_stud_fast(g_)
        ar_ = a_rim(t)
        for a in {round(a_hi, 3), round(max(ar_ if ar_ is not None else a_hi, -20.0), 3)}:
            if a <= a_hi + 1e-6:
                pairs(t, g_, a, T0, "거꾸로 ")
    n_rev = n_state[0] - n0
    rows.append(K.row("손잡이를 거꾸로(반시계) 돌려도 걸리거나 부서지지 않음: 스터드 바퀴가 한 칸씩 거꾸로 돌아요", (not rv_jam) and abs(g_rev[2] - g_rev[1] + STEP) < 0.3 and worst[0] < 1e-3,
                      f"손잡이를 반시계로 두 바퀴(720°) 돌리는 풀이(무게 없이 테두리 비탈만 코를 올린다고 봄): 걸리는 자세 {'있음' if rv_jam else '없음'}. "
                      f"탭핏이 스터드를 반대쪽에서 쳐서, 홈이 꼬리 위에 온 때(구동 바퀴 {-max(rv_move) if rv_move else 0:.0f}°~{-min(rv_move) if rv_move else 0:.0f}° 사이)에 스터드 바퀴가 시계 방향으로 돌아요. "
                      f"첫 바퀴 {g_rev[1]:.1f}°, 둘째 바퀴까지 {g_rev[2]:.1f}°: 한 바퀴에 {g_rev[2] - g_rev[1]:.1f}°(한 칸 거꾸로). "
                      f"그동안 {n_rev}자세에서 실제 입체 겹침 가장 큰 값 {worst[0]:.5f} mm³ {worst[1]}"))
    # ── 틈 ──
    st_ring = {k: S[k] for k in ("고리P앞", "고리P뒤", "고리D", "고리C", "꼬치P", "꼬치D")}
    g_tl = min(tap_at(t).min_gap(lever_at(2.0), 6.0) for t in (60.0, 75.0, 90.0, 100.0, 110.0, 130.0, 300.0))
    # 탭핏 끝이 지나는 곳에 있는 레버 받침 고리와의 틈(가장 가까운 자세)
    g_tr = min(tap_at(t).min_gap(st_ring["고리P앞"], 8.0) for t in range(0, 360, 6))
    rows.append(K.row("탭핏이 레버·고리를 스치지 않고 지나가요(앞뒤·옆 틈)", g_tl >= 0.45 and g_tr >= 1.0,
                      f"탭핏 부품 뒷면 z {ZT0:g} 와 레버 앞면 z {ZL1:g} 사이 {ZT0 - ZL1:.1f} mm, 한 바퀴 돌 때 탭핏과 레버 사이 가장 가까운 틈 {g_tl:.2f} mm, "
                      f"탭핏 끝과 레버 받침의 앞 고리 사이 가장 가까운 틈 {g_tr:.1f} mm"))
    # ── 멈춤쇠(정지 레버) ──
    a_seat = a_stud_fast(0.0)
    a_lock = a_rim(0.0)
    arm_tail = abs(LV_BLK[0] + 3.0)
    gap_seat = (a_seat - a_lock) * DEG * 45.0                       # 코가 자리에 앉았을 때 꼬리와 테두리 사이(mm, 꼬리 쪽 팔 약 45 mm)
    play = _play_range(a_lock)
    lock_frac = sum(1 for t in range(360) if (a_rim(float(t)) or -99) >= a_stud_fast(4.0)) / 360.0
    beta = _flank_deg()
    phi = math.degrees(math.atan(MU))
    fric_p = MU * mass * 9.81e-3 * (K.TURN_D / 2)                   # 레버 받침 마찰 모멘트(N·mm, 동전 포함)
    f_v = m_up / LV_XN                                              # 코를 위로 누르는 힘(N, 출력 무게를 꽉 차게 쳤을 때 = 가장 무거울 때)
    f_v_low = (m_up_low - fric_p) / LV_XN                           # 같은 힘, 출력 무게를 30% 만 치고 받침 마찰을 뺀 가장 약할 때
    # 코 옆면은 가로에서 beta 만큼 선 비탈이고 스터드는 코 앞에서 거의 가로로 움직여요(빗면):
    f_over = f_v * math.tan((beta + phi) * DEG)                     # 스터드가 코를 밀어 내리며 넘으려면 가로로 밀어야 하는 힘(N, 마찰 포함)
    f_snap = f_v_low * math.tan((beta - phi) * DEG)                 # 무게가 코를 올리며 스터드를 가로로 밀어 주는 힘(N, 마찰 빼고, 가장 약할 때)
    d_mass = K.to_mesh(d_solid()).volume * RHO_PLA
    fric_d = MU * d_mass * 9.81e-3 * (K.TURN_D / 2) / RING          # 스터드 바퀴가 꼬치 위에서 돌 때 마찰을 스터드 자리 힘으로 바꾼 값(N)
    sw, th = LV_BAR_W, ZL1 - ZL0
    z_bar = th * sw ** 2 / 6.0                                       # 레버 막대 단면계수(판 안쪽 힘): 두께 × 폭² / 6
    f_v_max = 25.0 * z_bar / LV_XN                                   # 막대가 25 N/mm² 에서 버티는 코 위의 힘
    f_hold = f_v_max * math.tan(beta * DEG)                          # 스터드가 옆에서 밀어도 잠금이 버티는 힘(마찰 없이)
    snap_x = f_snap / fric_d
    ok_det = (play < 3.0 and gap_seat >= 0.8 and lock_frac >= 0.7 and m_up_low > 4 * fric_p and f_hold > 10 * f_over and beta > phi and snap_x >= 3.0)
    rows.append(K.row("멈춤쇠(정지 레버): 꼬리 무게(동전)로 코를 누르고, 테두리가 꼬리를 위에서 막아 잠가요", ok_det,
                      f"출력 레버 {m_pla:.1f} g(꽉 찬 출력일 때, 무게 중심 받침점에서 {'꼬리' if xcm < 0 else '코'} 쪽 {abs(xcm):.1f} mm) + 꼬리 칸의 100원 동전 {N_COIN}개 {N_COIN * COIN_G:.1f} g(받침점에서 꼬리 쪽 {abs(x_coin):.1f} mm). "
                      f"코를 위로 누르는 모멘트 {m_up:.2f} N·mm, 출력 무게를 채움 때문에 {INFILL_MIN * 100:.0f}% 만 쳐도 {m_up_low:.2f} N·mm(받침 마찰 {fric_p:.2f} N·mm 의 {m_up_low / fric_p:.1f}배). "
                      f"코 옆면은 가로에서 {beta:.0f}° 선 비탈이라(마찰각 {phi:.0f}°) 스터드가 코를 밀어 내리려면 가로로 {f_over:.3f} N 이 들고(탭핏 힘으로 충분), "
                      f"코가 무게로 올라오며 스터드를 밀어 주는 힘은 가장 약할 때도 {f_snap:.3f} N 으로 스터드 바퀴 마찰 {fric_d:.4f} N 의 {snap_x:.1f}배예요. "
                      f"구동 바퀴 한 바퀴 중 {lock_frac * 100:.0f}% 는 테두리가 꼬리를 위에서 막아 코가 못 내려가요: 이때 스터드 바퀴는 앉은 자리에서 ±{play:.1f}° 만 놀고(꼬리와 테두리 사이 {gap_seat:.1f} mm), "
                      f"그 이상 돌리려면 레버 막대(25 N/mm² 까지)가 버티는 스터드 옆 힘 {f_hold:.0f} N 을 넘어야 해요(스터드 바퀴 축 둘레 {f_hold * RING / 1000:.2f} N·m). "
                      f"무게가 모자라도 홈을 빠져나오는 테두리 비탈이 꼬리를 눌러 코를 올려 줘요(위 「테두리가 밀어 주는 쪽」 풀이)"))
    # ── 공차·어긋남 ──
    tol_cases = {"C 축 ±0.4 mm": [Tol(c=(0.4, 0)), Tol(c=(-0.4, 0)), Tol(c=(0, 0.4)), Tol(c=(0, -0.4))],
                 "D 축 ±0.4 mm": [Tol(d=(0.4, 0)), Tol(d=(-0.4, 0)), Tol(d=(0, 0.4)), Tol(d=(0, -0.4))],
                 "레버 받침 ±0.4 mm": [Tol(p=(0.4, 0)), Tol(p=(-0.4, 0)), Tol(p=(0, 0.4)), Tol(p=(0, -0.4))],
                 "탭핏 방향 ±5°": [Tol(tap=5.0), Tol(tap=-5.0)]}
    tol_bad, tol_min, tol_gain = 0, 99.0, []
    for nm, lst in tol_cases.items():
        for tl in lst:
            rs = simulate(dtau=2.0, tau1=720.0, tol=tl, mode="rim")
            tol_bad += sum(1 for r in rs if r[4] in ("걸림", "탭핏막힘"))
            ar0 = a_rim(0.0, tl)
            tol_min = min(tol_min, a_stud_fast(0.0, tl) - ar0)
            tol_gain.append(at_tau(rs, 720.0) - at_tau(rs, 360.0))
    rows.append(K.row("부품 자리가 ±0.4 mm 어긋나도, 탭핏 방향이 ±5° 틀어져도 걸리지 않고 한 바퀴에 한 칸", tol_bad == 0 and tol_min > 0.1 and all(abs(v - STEP) < 0.3 for v in tol_gain),
                      f"구동 바퀴 축·스터드 바퀴 축·레버 받침을 위아래·좌우로 0.4 mm, 탭핏을 ±5° 옮긴 14가지로 두 바퀴씩 풀었더니 걸리는 자세 {tol_bad}개, "
                      f"코가 앉은 자리와 테두리 잠금 사이 여유가 가장 작을 때 {tol_min:.2f}°, 한 바퀴에 늘어나는 각 {min(tol_gain):.2f}°~{max(tol_gain):.2f}°"))
    # ── 힘(손) ──
    t_hand = f_over * RING + fric_d * RING + K.SKEWER_D  # 단순히 D 쪽에서 필요한 모멘트(N·mm)
    f_tip = (f_over + fric_d) * RING / 58.5                     # 스터드 자리에서 탭핏이 미는 힘이 약 이 정도(N)
    f_hand = (f_tip * 58.5 + MU * (K.to_mesh(c_solid()).volume + K.to_mesh(tap_solid()).volume) * RHO_PLA * 9.81e-3 * (K.TURN_D / 2)) / CRK_R
    # 응력
    d_st = 2 * STUD_R
    sig_stud = 32.0 * 5.0 * ((ZT0 + ZT1) / 2 - ZD1) / (math.pi * d_st ** 3)
    w_root = 2 * (TAP_H0 - (TAP_H0 - TAP_H1) * HUB_T / (TAP_L - TAP_H1))
    sig_tap = 5.0 * (58.5 - HUB_T) / (((ZT1 - ZT0) * w_root ** 2) / 6.0)
    sig_crank = 20.0 * (CRK_R - 10.0) / (((ZT1 - ZT0) * CRK_W ** 2) / 6.0)
    ok_str = sig_stud < 15.0 and sig_tap < 30.0 and sig_crank < 30.0
    rows.append(K.row("손으로 돌리는 힘과 부품 강도(계산)", ok_str and f_hand < 3.0,
                      f"탭핏이 스터드를 미는 힘은 약 {f_tip:.3f} N, 손잡이에서 {f_hand:.2f} N 이면 돌아가요(꼬치 마찰 포함). 손으로 20 N 까지 눌러도 손잡이 팔 뿌리 응력 {sig_crank:.1f} N/mm². "
                      f"스터드(지름 {d_st:g}, 층 사이로 당겨지는 방향)는 탭핏이 5 N 으로 밀어도 {sig_stud:.1f} N/mm²(층 접착 약 15 이하 기준), 탭핏 뿌리(판 안쪽 힘) 5 N 에서 {sig_tap:.1f} N/mm²(30 이하)"))
    # ── 살 두께 ──
    plans = dict(구동바퀴=c_plan(), 탭핏부품=tap_part_plan(), 스터드바퀴=d_plan(), 레버=lever_all().difference(K.turn_hole()))
    thin = {k: K.D.thin_area(g, K.MIN_WALL) for k, g in plans.items()}
    mw = {k: K.min_wall(g) for k, g in plans.items()}
    rim_wall = RC - NDEPTH - WIN_C
    walls = dict(구동림=rim_wall, 구동살=SPOKE_W, 스터드림=RD - WIN_D, 스터드살=SPOKE_W, 레버막대=LV_BAR_W / 2, 탭핏끝=2 * TAP_H1, 손잡이팔=(CRK_W - K.FIT_D) / 2,
                 돌기구멍=BOSS_FLAT - K.TURN_D / 2, 손잡이바닥=ZT1 - ZT0 - HOLE_BLIND)
    wmin, wname = min(walls.values()), min(walls, key=walls.get)
    ok_wall = wmin >= K.MIN_WALL and all(v < 2.0 for v in thin.values()) and all(v is None or v >= 2.0 for v in mw.values())
    rows.append(K.row("살 두께 2 mm 이상(속을 비운 큰 바퀴)", ok_wall,
                      f"가장 얇은 곳 {wmin:.1f} mm({wname}). 얇은 곳 넓이(두께 2 mm 미만): " + ", ".join(f"{k} {v:.2f} mm²" for k, v in thin.items())
                      + ". 구멍 사이 가장 가까운 곳: " + ", ".join(f"{k} {v:.1f} mm" for k, v in mw.items() if v is not None)))
    # ── STL ──
    wt = {p["file"]: _watertight(p["make"]()) for p in PARTS}
    oh = {p["file"]: _overhang(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(저장했다 다시 읽어 확인)", all(wt.values()), ", ".join(f"{f}: {'물샐틈없음' if v else '구멍 있음'}" for f, v in wt.items())))
    rows.append(K.row("서포트 없는 자세(뽑는 자세의 입체를 재서)", all(v < 3.0 for v in oh.values()),
                      "바닥에서 떠 있는 아랫면 넓이: " + ", ".join(f"{f.replace('065-', '')} {v:.1f} mm²" for f, v in oh.items())))
    # ── 손잡이 ──
    hx, hy = crank_hole_pos()
    h_arm = math.hypot(hx, hy)
    sw_hand = [handle_at(float(t)) for t in range(0, 360, 15)]
    hb = [m.bounding_box() for m in sw_hand]
    front_z = ZT1                       # 손잡이 팔 앞면
    others_front = max(ZS1, Z_RING_C[1])
    h_end = ZT1 - HOLE_BLIND + SK_H
    min_y = min(b[1] for b in hb)
    hand_bad = 0.0
    for t in range(0, 360, 15):
        h = handle_at(float(t))
        for k, s in S.items():
            if k in ("board", "base") or _near(h, s):
                hand_bad = max(hand_bad, vol(h ^ s))
        for nm_, mm_ in (("C", c_at(float(t))), ("D", d_at(0.0)), ("레버", lever_at(2.0))):
            if _near(h, mm_):
                hand_bad = max(hand_bad, vol(h ^ mm_))
    ok_h = (h_arm >= 18.0 and front_z - 0.0 >= 12.0 and h_end <= 60.0 and min_y - K.BASE_TOP >= 12.0 and hand_bad < 1e-3 and abs(h_arm - CRK_R) < 1e-6)
    rows.append(K.row("손잡이 규칙(축에서 18 mm 이상, 앞쪽, 어느 각에서도 안 닿음)", ok_h,
                      f"손잡이 꼬치 구멍이 구동 바퀴 축에서 {h_arm:.0f} mm(탭핏 축에 얹은 팔 끝), 손잡이 팔 앞면이 뒤판 앞면에서 {front_z:g} mm 앞(손가락 자리: 꼬치가 이 앞으로 {h_end - front_z:g} mm 서요), "
                      f"꼬치 끝이 뒤판 앞면에서 {h_end:g} mm(60 이내), 돌릴 때 가장 낮은 곳이 바닥판 윗면에서 {min_y - K.BASE_TOP:.0f} mm 위. "
                      f"24자세로 돌려 손잡이 꼬치와 다른 부품의 겹침 {hand_bad:.4f} mm³. 손잡이 팔 앞면 z {ZT1:g} 와 앞 고리 뒷면 z {Z_RING_C[0]:g} 사이 {Z_RING_C[0] - ZT1:g} mm"))
    # ── 꼬치 길이·외팔 ──
    ends = dict(C=-K.BOARD_T - SK_BACK + SK_C, D=-K.BOARD_T - SK_BACK + SK_D, P=-K.BOARD_T - SK_BACK + SK_P)
    ring_front = dict(C=Z_RING_C[1], D=Z_RING_D[1], P=Z_RING_P[1])
    ok_sk = (all(v <= 60.0 for v in ends.values()) and all(ends[k] - ring_front[k] >= 1.0 for k in ends) and all(x % 5 == 0 for x in (SK_C, SK_D, SK_P, SK_H)))
    rows.append(K.row("꼬치 길이 5 mm 단위, 외팔 60 mm 이내, 고리 앞으로 1 mm 이상", ok_sk,
                      f"구동 바퀴 축 {SK_C} mm: 뒤판 앞으로 {ends['C']:.0f} mm(고리 앞 {ends['C'] - ring_front['C']:.0f} mm), 스터드 바퀴 축 {SK_D} mm: {ends['D']:.0f} mm({ends['D'] - ring_front['D']:.0f}), "
                      f"레버 받침 {SK_P} mm: {ends['P']:.0f} mm({ends['P'] - ring_front['P']:.0f}), 손잡이 {SK_H} mm"))
    # ── 높이 쌓기 ──
    bb = lambda m: m.bounding_box()
    zc, zt, zd, zl = bb(c_solid()), bb(tap_solid()), bb(d_solid()), bb(lever_solid())
    gaps = dict(D판_레버=zl[2] if False else ZL0 - ZD1, 레버_탭핏=ZT0 - ZL1, C판_탭핏=ZT0 - ZC1, D허브_고리=Z_RING_D[0] - ZD_HUB, 레버_고리=Z_RING_P[0] - ZL1,
                탭핏_고리=Z_RING_C[0] - ZT1, 레버뒤_고리=ZL0 - Z_SPACER_P[1])
    ov_z = dict(탭핏과_스터드=min(zt[5], ZS1) - max(zt[2], ZD1), 레버와_스터드=min(zl[5], ZS1) - max(zl[2], ZD1), 꼬리와_C테두리=min(zl[5], zc[5]) - max(ZL0, zc[2]))
    ok_z = all(v >= 0.5 - 1e-9 for v in gaps.values()) and all(v >= 3.0 for v in ov_z.values()) and abs(zt[2] - ZT0) < 1e-6 and abs(zl[5] - ZL1) < 1e-6 and abs(zd[5] - ZS1) < 1e-6
    rows.append(K.row("높이(앞뒤) 쌓기: 닿아야 할 곳은 같은 높이, 도는 면끼리는 0.5 mm 이상 띄움", ok_z,
                      f"스터드 바퀴 판 z {ZD0:g}~{ZD1:g}, 레버 z {ZL0:g}~{ZL1:g}(꼬리 덩어리 {ZL_BLK0:g}~), 구동 바퀴 판 z {ZC0:g}~{ZC1:g}, 탭핏 부품 z {ZT0:g}~{ZT1:g}, 스터드 윗면 z {ZS1:g}. "
                      f"탭핏과 스터드가 겹치는 높이 {ov_z['탭핏과_스터드']:.1f} mm, 레버 코와 스터드 {ov_z['레버와_스터드']:.1f} mm, 레버 꼬리와 구동 바퀴 테두리 {ov_z['꼬리와_C테두리']:.1f} mm. "
                      f"띄움: 레버와 스터드 바퀴 판 {gaps['D판_레버']:g}, 탭핏과 레버 {gaps['레버_탭핏']:g}, 탭핏과 구동 바퀴 판 {gaps['C판_탭핏']:g}, 고리들 {gaps['D허브_고리']:g}·{gaps['레버_고리']:g}·{gaps['탭핏_고리']:g} mm"))
    # 납작면 돌기 ↔ 탭핏 부품 구멍: 돌기를 구멍 안에서 돌려 처음 닿는 각(놀이), 돌기를 0.2 mm 키우면(출력이 커지면) 안 들어가는지
    hole_p = boss_plan(FIT_GAP)

    def _fits(deg, grow=0.0):
        b = affinity.rotate(boss_plan(0.0).buffer(grow, 64) if grow else boss_plan(0.0), deg, origin=(0, 0))
        return b.difference(hole_p).area < 1e-3
    lo_, hi_ = 0.0, 30.0
    for _ in range(30):
        m_ = (lo_ + hi_) / 2
        lo_, hi_ = (m_, hi_) if _fits(m_) else (lo_, m_)
    boss_play = lo_
    tip_slop = TAP_L * math.radians(boss_play)
    fit_ok = _fits(0.0) and boss_play <= 5.0
    rows.append(K.row("구멍 크기·납작면 돌기 끼움 여유", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05 and fit_ok,
                      f"도는 구멍(구동 바퀴·스터드 바퀴·레버) Ø{K.TURN_D}, 꼭 끼는 구멍(뒤판·손잡이 꼬치 구멍) Ø{K.FIT_D}, 꼬치 Ø{K.SKEWER_D}. "
                      f"납작면 돌기와 탭핏 부품 구멍 사이는 한쪽 {FIT_GAP} mm 라 손으로 밀어 끼워져요. 구멍 안에서 돌기가 놀 수 있는 각은 ±{boss_play:.1f}°(탭핏 끝에서 {tip_slop:.1f} mm)인데, "
                      f"탭핏은 늘 같은 쪽으로 스터드를 밀어서 이 놀이는 한쪽으로 붙은 채 돌아요. 탭핏 방향이 ±5° 틀어져도 되는 것은 위 공차 풀이에서 확인했어요. "
                      f"출력이 부풀어 안 들어가면 납작면을 사포로 문질러요"))
    return rows


# ═════════════════ 학생 글 ═════════════════
GUIDE = dict(
    principle="구동 바퀴를 한 방향으로 계속 돌리면, 구동 바퀴에 붙은 탭핏이 한 바퀴에 한 번 스터드 바퀴의 스터드 하나를 툭 쳐서 스터드 바퀴를 한 칸만 돌려요. "
              "구동 바퀴가 한 바퀴 돌 때 스터드 바퀴는 열 칸 중 한 칸(1/10 바퀴)만 가서 쉬엄쉬엄 돌아요. "
              "스터드 바퀴가 쉬는 동안에는 정지 레버의 뾰족한 코가 스터드 두 개 사이에 끼어 바퀴를 꽉 잡고 있어요. "
              "코를 위로 올려 주는 힘은 레버 꼬리에 넣은 100원 동전 3개의 무게예요. 코가 내려가려면 꼬리가 올라가야 하는데, 구동 바퀴 테두리가 꼬리 바로 위에 있어서 꼬리가 못 올라가고 코도 내려가지 못해요. "
              "구동 바퀴의 홈이 꼬리 위에 오는 짧은 동안에만 잠금이 풀려서, 탭핏에 밀린 스터드가 코를 눌러 내리고 지나가요. "
              "(말 풀이: 탭핏 = 바퀴와 함께 돌면서 다른 부품을 툭 치는 돌기 팔, 스터드 = 바퀴 앞면에 박힌 짧은 기둥, "
              "정지 레버 = 시소처럼 받침점에서 기울어지며 바퀴를 잡았다 놓았다 하는 막대, 납작면 돌기 = 둥근 돌기의 한쪽을 평평하게 깎아 끼운 부품이 헛돌지 않게 한 것.)",
    steps=[
        f"꼬치를 잘라요: {SK_C} mm 1개, {SK_D} mm 1개, {SK_P} mm 1개, {SK_H} mm 1개. 자른 끝은 사포로 다듬어요. 무대는 똑바로 세워 둬요.",
        f"스터드 바퀴: {HOLE_D} 구멍에 {SK_D} mm 꼬치를 뒤에서 꼭 끼워요. 스터드 바퀴를 스터드가 앞으로 나오게 꼬치에 끼우고, 꼬치 끝에 2 mm 고리를 밀어 넣어요.",
        f"정지 레버: {HOLE_P} 구멍에 {SK_P} mm 꼬치를 꼭 끼우고 4 mm 고리를 뒤판 앞면까지 밀어 넣어요. 레버를 동전 칸 입구가 위로 오게 놓고, 꼬리의 동전 칸에 100원 동전 {N_COIN}개를 포개 넣어요. "
        "칸 입구를 손가락으로 막은 채 레버를 뒤집어, 동전 칸이 뒤판 쪽, 두꺼운 꼬리가 왼쪽 아래로 가게 꼬치에 끼우고 뒤판 쪽으로 밀어요. 이제 뒤판이 동전 칸의 뚜껑이 돼요. 2 mm 고리를 꼬치 끝에 밀어 넣어요.",
        "스터드 바퀴를 손으로 돌려 레버의 뾰족한 코가 스터드 두 개 사이에 들어가게 해요. 코는 스터드 바퀴 바로 아래에 와요.",
        f"구동 바퀴: {HOLE_C} 구멍에 {SK_C} mm 꼬치를 꼭 끼우고 구동 바퀴를 납작면 돌기가 앞으로 오게 끼워요. 레버 꼬리 윗면이 바퀴 테두리 바로 아래(1 mm 쯤 틈)에 와요.",
        "탭핏 + 손잡이 팔을 구동 바퀴 앞면의 납작면 돌기에 끼워요. 평평한 면끼리 맞추면 한 방향으로만 들어가요. 그 앞에 2 mm 고리를 밀어 넣어요.",
        f"{SK_H} mm 꼬치를 손잡이 팔 끝 구멍에 앞에서 끝까지 꽂아 손잡이로 써요. 손잡이를 시계 방향으로 천천히 돌려요. 한 바퀴 돌 때마다 탭핏이 스터드를 치고, 스터드 바퀴가 딱 한 칸 돌고 멈춰요. "
        "스터드 하나에 마커펜으로 점을 찍어 두면 칸 수를 세기 쉬워요. 거꾸로(반시계 방향) 돌려도 부서지지 않아요. 그러면 탭핏이 스터드를 반대쪽에서 쳐서 스터드 바퀴가 한 칸씩 거꾸로 돌아요.",
    ],
    ask=[
        "손잡이를 열 바퀴 돌리면 스터드 바퀴는 몇 바퀴 돌까요? 손잡이를 돌리는 동안 스터드 바퀴가 서 있는 때가 더 길까요, 움직이는 때가 더 길까요?",
        "정지 레버의 꼬리를 손가락으로 위로 살짝 밀어 올리고 스터드 바퀴를 돌려 보세요. 평소에는 안 돌아가던 바퀴가 왜 돌아갈까요? 구동 바퀴의 홈은 무슨 일을 할까요?",
    ],
    simplify=[
        "두 바퀴 축 사이를 3D 모델의 95 mm 에서 구멍 격자에 맞춰 100 mm 로 늘렸어요(F9 와 P9). 스터드가 놓인 원의 크기와 바퀴 크기는 그대로예요. 레버 받침점은 3D 모델의 자리에서 가장 가까운 K4 구멍이에요.",
        "책에 있는 원리 그대로 탭핏이 스터드를 치고 정지 레버가 잡아 주는데, 탭핏이 미는 것은 한 칸의 약 79%(28°)까지고 나머지 약 8° 는 코가 올라오며 맞춰 줘요(3D 모델과 같아요).",
        "3D 모델의 바퀴살 5개 판을 창을 낸 판으로 만들었어요. 탭핏은 따로 뽑아 구동 바퀴의 납작면 돌기에 끼워요(한 몸으로 뽑으면 받침이 많이 필요해서요). 손잡이 팔은 이 탭핏 부품에 한 몸으로 붙어 있어요(3D 모델에는 없어요).",
        f"정지 레버의 꼬리에 무게 덩어리와 100원 동전 {N_COIN}개를 넣는 칸을 달았어요(3D 모델에는 없어요). 출력 부품에는 용수철이 없어서 이 무게가 코를 스터드 사이로 올려 줘요. "
        "출력한 덩어리는 채움에 따라 무게가 달라서 무게는 주로 동전으로 내요.",
        f"정지 레버의 코는 3D 모델의 곧은 막대 + 쐐기를 그대로 따랐고, 꼬리는 둥근 모서리의 덩어리예요. 구동 바퀴 테두리 홈은 3D 모델보다 조금 깊은 {NDEPTH:g} mm 예요. 스터드 바퀴 판은 가볍게 돌도록 3 mm 로 얇게 하고 창을 넓혔어요.",
    ],
    note="네 부품 모두 받침 없이 뽑아요. 채움 20% 이상, 벽 3겹 이상. 스터드는 층이 쌓이는 방향으로 서 있어서 세게 비틀면 부러질 수 있어요. "
         "정지 레버는 꼬치에 걸리지 않고 가볍게 돌아야 해요(끼워서 손가락으로 돌려 봐요). 레버 꼬리가 구동 바퀴 테두리에 닿는 면과 코 옆면은 사포로 매끈하게 해 주세요. "
         "납작면 돌기가 너무 꽉 끼거나 헐거우면 평평한 면을 사포로 살짝 문질러요. 동전 칸은 뒤판 쪽으로 열려 있어서 레버를 빼면 동전이 빠져요.",
)


# ═════════════════ 그림 ═════════════════
def _state(tau):
    """그림용: C 가 tau 도일 때 (g, a)"""
    r = simulate(dtau=0.5, tau0=0.0, tau1=tau, mode="rim")
    r = r[-1]
    return r[1], min(r[2], 20.0)


def _world(tau, g, a):
    c = affinity.translate(affinity.rotate(c_plan(), -tau, origin=(0, 0)), CX, CY)
    d = affinity.translate(affinity.rotate(d_plan(), 180.0 + g, origin=(0, 0)), DX, DY)
    t = affinity.translate(affinity.rotate(tap_part_plan(), -tau, origin=(0, 0)), CX, CY)
    lv = affinity.translate(affinity.rotate(lever_all().difference(K.turn_hole()), a, origin=(0, 0)), PX, PY)
    studs = studs_world(g)
    return c, d, t, lv, studs


def _draw_board(f, tau, g, a, opaque=True):
    c, d, t, lv, studs = _world(tau, g, a)
    f.printed(d, 1.0)
    f.printed(c, 1.0)
    f.printed(lv, 1.0)
    for s in studs:
        f.path(s, "#fde68a", "#92400e", 1.0)
    f.printed(t, 1.0)
    hx, hy = crank_hole_pos()
    ca = -tau * DEG
    x, y = CX + hx * math.cos(ca) - hy * math.sin(ca), CY + hx * math.sin(ca) + hy * math.cos(ca)
    return x, y


def draw_assembly():
    f = K.Fig(1020, 800)
    f.at(510, 640, 3.5)
    f.text(20, 26, f"{NO:03d} 탭핏 구동 간헐 회전 — 뒤판 앞에서 본 모습(탭핏이 스터드를 밀고 있는 때)", "h", "start", px=True)
    f.text(20, 46, "주황 빗금 = 출력 부품, 노란 원 = 스터드(앞으로 튀어나옴), 회색 점선 = 꼬리 뒤쪽 칸의 100원 동전, 파란 이름 = 꼬치를 꽂는 구멍. 구동 바퀴는 시계, 스터드 바퀴는 반시계로 돌아요", "s", "start", px=True)
    f.board(cols=("A", "U"), rows=(1, 13))
    f.path(box(-120, 0, 120, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    tau = 93.0
    g, a = _state(tau)
    hx_, hy_ = _draw_board(f, tau, g, a)
    coin = affinity.translate(affinity.rotate(Point(*POCKET_C).buffer(COIN_D / 2, 64), a, origin=(0, 0)), PX, PY)
    f.path(coin, "#e5e7eb", "#475569", 1.0, 0.6, dash="4 3")
    for hole in (HOLE_C, HOLE_D, HOLE_P):
        x, y = K.hole(hole)
        f.path(Point(x, y).buffer(K.RING_OD / 2, 48), "#ffffff", "#c2410c", 1.0, 0.9)
        f.skewer_end(x, y, hole, dy=-8.0)
    f.skewer_end(hx_, hy_, None, dy=0)
    f.arc_arrow(CX, CY, RC + 4, 150, 50)
    f.arc_arrow(DX, DY, RD + 4, 40, 140)
    f.text(CX, CY + RC + 7.5, "시계 방향", "s")
    f.text(DX, DY + RD + 7.5, "반시계 방향", "s")
    f.label(CX - 30, CY - 36, CX - 60, -6.0, "구동 바퀴(테두리 홈)", anchor="start")
    f.label(*pol(52, TAP_DEG - tau, CX, CY), CX + 10, CY + 58, "탭핏", anchor="start")
    f.label(hx_, hy_, -108.0, CY + 46, "손잡이 꼬치", anchor="end")
    f.label(DX + 30, DY - 14, DX + 14, -6.0, "스터드 바퀴(스터드 10개)", anchor="start")
    f.label(PX + 38, PY + 8, PX + 40, PY - 24, "정지 레버의 코", anchor="start")
    f.label(PX - 40, PY + 1, PX - 80, PY - 31, f"꼬리(무게 덩어리 + 100원 동전 {N_COIN}개)", anchor="start")
    x0, y = 60, 690
    f.text(x0 - 20, y - 5, "꼬치 자르기 / 고리", "t", "start", px=True)
    for i, ln in enumerate([f"{SK_C} mm 1개 (구동 바퀴 축, {HOLE_C})", f"{SK_D} mm 1개 (스터드 바퀴 축, {HOLE_D})", f"{SK_P} mm 1개 (레버 받침, {HOLE_P})", f"{SK_H} mm 1개 (손잡이)",
                            f"2 mm 고리 {RINGS[2]}개, 4 mm 고리 {RINGS[4]}개", f"100원 동전 {N_COIN}개 (정지 레버 꼬리 칸)"]):
        f.text(x0 - 20, y + 16 + 18 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 탭핏 구동 간헐 회전 조립")


def draw_parts():
    f = K.Fig(1020, 1000)
    f.text(20, 26, f"{NO:03d} 탭핏 구동 간헐 회전 — 뽑을 부품과 치수(mm)", "h", "start", px=True)
    # 구동 바퀴
    f.at(230, 250, 2.0)
    f.text(230, 75, "구동 바퀴 앞모습", "t", "middle", px=True)
    f.printed(c_plan())
    f.path(boss_plan(0.0).difference(K.turn_hole()), "#fed7aa", "#9a3412", 1.0)
    f.dimension(-RC, -RC - 5, RC, -RC - 5, f"Ø{2 * RC:g}", off=(0, 13))
    f.label(*pol(RC - NDEPTH / 2, NU), *pol(RC + 14, NU + 24), f"홈 깊이 {NDEPTH:g}", anchor="start")
    f.text(0, -RC - 33, f"앞면의 연한 주황 = 납작면 돌기(반지름 {BOSS_R:g}, 평평한 면이 가운데에서 {BOSS_FLAT:g})", "s")
    f.text(0, -RC - 21, f"축 구멍 Ø{K.TURN_D:g}, 두께 {ZC1 - ZC0:g} + 돌기 {ZB1 - ZC1:g}", "s")
    # 탭핏 부품
    f.at(770, 490, 2.0)
    f.text(770, 75, "탭핏 + 손잡이 팔 앞모습", "t", "middle", px=True)
    tp = tap_part_plan()
    f.printed(affinity.rotate(tp, -TAP_DEG + 90, origin=(0, 0)).difference(Point(0, 0).buffer(0.01)))
    hx, hy = crank_hole_pos()
    hxr, hyr = pol(CRK_R, CRK_DEG - TAP_DEG + 90)
    f.path(Point(hxr, hyr).buffer(K.FIT_D / 2, 32), "#ffffff", "#9a3412", 1.0)
    f.dimension(16, 0, 16, TAP_L, f"길이 {TAP_L:g}", off=(30, 0))
    f.label(hxr, hyr, -14, -36, f"손잡이 꼬치 구멍 Ø{K.FIT_D:g}(축에서 {CRK_R:g})", anchor="end")
    f.text(0, -CRK_R - 26, f"두께 {ZT1 - ZT0:g}, 끝 폭 {2 * TAP_H1:g}", "s")
    # 스터드 바퀴
    f.at(230, 700, 2.0)
    f.text(230, 520, "스터드 바퀴 앞모습", "t", "middle", px=True)
    f.printed(d_plan())
    for x, y in stud_pts():
        f.path(Point(x, y).buffer(STUD_R, 24), "#fde68a", "#92400e", 1.0)
    f.dimension(-RD, -RD - 5, RD, -RD - 5, f"Ø{2 * RD:g}", off=(0, 13))
    f.label(*stud_pts()[2], 52, 52, f"스터드 Ø{2 * STUD_R:g}(링 반지름 {RING:g})", anchor="start")
    # 정지 레버
    f.at(640, 755, 3.0)
    f.text(640, 640, "정지 레버 앞모습", "t", "middle", px=True)
    f.printed(lever_all().difference(K.turn_hole()))
    f.path(Point(*POCKET_C).buffer(POCKET_R, 64), "#ffffff", "#9a3412", 1.0, 0.5, dash="4 3")
    f.dimension(0, -32, LV_XN, -32, f"받침점에서 코까지 {LV_XN:g}", off=(0, 13))
    f.label(-40, 2, -52, 22, f"꼬리 무게 덩어리(두께 {ZL1 - ZL_BLK0:g})", anchor="end")
    f.label(*POCKET_C, -52, -2, f"뒤쪽 동전 칸 Ø{2 * POCKET_R:.1f}, 깊이 {POCKET_Z1 - ZL_BLK0:.1f}", anchor="end")
    f.text(-52 - 0.0, -8, f"(100원 동전 {N_COIN}개, 뒤판 쪽으로 열림)", "s", "end")
    f.label(LV_XN, LV_YT - 1, 28, 24, f"코(옆면 {_flank_deg():.0f}°)", anchor="start")
    f.text(0, 14, "받침점", "s")
    y = 870
    lines = ["꼬치 자르기 (지름 5 mm 대나무 꼬치)", f"{SK_C} mm 1개: 구동 바퀴 축,  {SK_D} mm 1개: 스터드 바퀴 축", f"{SK_P} mm 1개: 정지 레버 받침,  {SK_H} mm 1개: 손잡이",
             "자른 끝은 사포로 다듬어요", f"멈춤 고리(공용): 4 mm {RINGS[4]}개, 2 mm {RINGS[2]}개",
             "뽑을 부품: 구동 바퀴, 탭핏 + 손잡이 팔, 스터드 바퀴, 정지 레버 각 1개 (모두 받침 필요 없음)", f"더 준비할 것: 100원 동전 {N_COIN}개(정지 레버 꼬리 칸에 넣는 무게)"]
    for i, ln in enumerate(lines):
        f.text(30, y + 18 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} 탭핏 구동 간헐 회전 부품")


def draw_steps():
    tau0 = 20.0
    g0, a0 = 0.0, a_stud_fast(0.0)
    c, d, t, lv, studs = _world(tau0, g0, a0)
    base = box(-120, 5.5, 120, K.BASE_TOP)
    stud_u = unary_union(studs)
    ringD = Point(DX, DY).buffer(K.RING_OD / 2, 48)
    ringP = Point(PX, PY).buffer(K.RING_OD / 2, 48)
    ringC = Point(CX, CY).buffer(K.RING_OD / 2, 48)
    ringsAll = [ringD, ringP, ringC]
    ax = [("뒤판", K.BOARD_T, "board")]
    steps = [
        dict(stack_title="꼬치 옆모습(왼쪽이 뒤판, 오른쪽이 앞)", cap=f"{HOLE_D} 에 {SK_D} mm 꼬치를 꽂고 스터드 바퀴를 끼운 뒤 2 mm 고리를 끼워요.", new=[d, stud_u], old=[base], sk=[HOLE_D],
             stack=ax + [("바퀴", ZD_HUB, "new"), ("", 0.5, "gap"), ("고리2", 2, "new")]),
        dict(stack_title="꼬치 옆모습(왼쪽이 뒤판, 오른쪽이 앞)", cap=f"{HOLE_P} 에 {SK_P} mm 꼬치, 4 mm 고리를 끼워요. 레버 꼬리 칸에 100원 동전 {N_COIN}개를 넣고 칸이 뒤판 쪽으로 가게 레버를 끼운 뒤 2 mm 고리를 끼워요. 코는 스터드 사이로 들어가요.", new=[lv, ringP], old=[base, d, stud_u], sk=[HOLE_P], sk_old=[HOLE_D],
             stack=ax + [("고리4", 4, "ring"), ("", 0.5, "gap"), ("레버", 4, "new"), ("", 0.5, "gap"), ("고리2", 2, "new")]),
        dict(cap=f"{HOLE_C} 에 {SK_C} mm 꼬치를 꽂고 구동 바퀴를 납작면 돌기가 앞으로 오게 끼워요. 레버 꼬리는 테두리 바로 밑에 와요.", new=[c], old=[base, d, stud_u, lv], sk=[HOLE_C], sk_old=[HOLE_D, HOLE_P]),
        dict(stack_title="꼬치 옆모습(왼쪽이 뒤판, 오른쪽이 앞)", cap="탭핏 + 손잡이 팔을 납작면 돌기에 끼우고 2 mm 고리를 끼워요(평평한 면끼리 맞춰요).", new=[t, ringC], old=[base, d, stud_u, lv, c], sk_old=[HOLE_D, HOLE_P, HOLE_C],
             stack=ax + [("바퀴", ZC1, "old"), ("", 0.5, "gap"), ("탭핏", 6, "new"), ("", 0.5, "gap"), ("고리2", 2, "new")]),
        dict(cap=f"{SK_H} mm 꼬치를 손잡이 팔 끝 구멍에 앞에서 끝까지 꽂아요.", new=[Point(*pol(CRK_R, CRK_DEG - tau0, CX, CY)).buffer(K.SKEWER_D / 2 + 0.4, 32)],
             old=[base, d, stud_u, lv, c, t] + ringsAll, sk_old=[HOLE_D, HOLE_P, HOLE_C]),
        dict(cap="손잡이를 시계 방향으로 천천히 돌려요. 한 바퀴에 스터드 바퀴가 한 칸씩 돌고 멈춰요. 거꾸로 돌리면 한 칸씩 거꾸로 가요.", old=[base, d, stud_u, lv, c, t] + ringsAll, sk_old=[HOLE_D, HOLE_P, HOLE_C],
             spin=[(CX, CY, RC + 4, 150, 50), (DX, DY, RD + 4, 40, 140)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 탭핏 구동 간헐 회전 — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("A", "U"), rows=(1, 13), turn=0, per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    S = statics()
    tau0 = 20.0
    g0 = 0.0
    a0 = a_stud_fast(0.0)
    mv = movers(tau0, g0, a0)
    return dict(
        turn=0,
        view=dict(az=-28, el=20, zoom=1.15),
        steps=[
            dict(text="무대를 똑바로 세워 둬요. 뒤판이 서고 바닥판이 바닥에 깔려요. 꼬치를 잘라 놓아요.", add=[]),
            dict(text=f"스터드 바퀴 축: {HOLE_D} 구멍에 {SK_D} mm 꼬치를 뒤에서 꼭 끼워요. 스터드가 앞으로 나오게 스터드 바퀴를 끼우고 2 mm 고리를 밀어 넣어요.",
                 add=[dict(kind="skewer", len=SK_D, at=HOLE_D, solid=S["꼬치D"]), dict(kind="print", file="065-studwheel.stl", solid=mv["D"]),
                      dict(kind="ring", t=2, solid=S["고리D"])]),
            dict(text=f"정지 레버 받침: {HOLE_P} 구멍에 {SK_P} mm 꼬치를 꼭 끼우고 4 mm 고리를 뒤판까지 밀어 넣어요. 레버 꼬리의 동전 칸에 100원 동전 {N_COIN}개를 넣고, 칸 입구를 손가락으로 막은 채 칸이 뒤판 쪽으로 가게 레버를 끼워 밀어요. 뒤판이 칸의 뚜껑이 돼요. 2 mm 고리를 밀어 넣어요. 코가 스터드 두 개 사이에 들어가요.",
                 add=[dict(kind="skewer", len=SK_P, at=HOLE_P, solid=S["꼬치P"]), dict(kind="ring", t=4, solid=S["고리P뒤"]),
                      dict(kind="buy", label=f"100원 동전 {N_COIN}개(꼬리 칸)", solid=mv["동전"]),
                      dict(kind="print", file="065-lever.stl", solid=mv["레버"]), dict(kind="ring", t=2, solid=S["고리P앞"])]),
            dict(text=f"구동 바퀴 축: {HOLE_C} 구멍에 {SK_C} mm 꼬치를 꼭 끼우고 구동 바퀴를 납작면 돌기가 앞으로 오게 끼워요. 레버 꼬리는 테두리 바로 밑에 와요.",
                 add=[dict(kind="skewer", len=SK_C, at=HOLE_C, solid=S["꼬치C"]), dict(kind="print", file="065-drive.stl", solid=mv["C"])]),
            dict(text="탭핏 + 손잡이 팔을 납작면 돌기에 끼워요. 평평한 면끼리 맞추면 한 방향으로만 들어가요. 그 앞에 2 mm 고리를 밀어 넣어요.",
                 add=[dict(kind="print", file="065-tappet.stl", solid=mv["탭핏"]), dict(kind="ring", t=2, solid=S["고리C"])]),
            dict(text=f"{SK_H} mm 꼬치를 손잡이 팔 끝 구멍에 앞에서 끝까지 꽂아 손잡이로 써요.",
                 add=[dict(kind="skewer", len=SK_H, at="손잡이", solid=mv["손잡이"])]),
            dict(text="손잡이를 시계 방향으로 천천히 돌려요. 한 바퀴에 탭핏이 스터드를 한 번 쳐서 스터드 바퀴가 한 칸 돌고 멈춰요. 거꾸로 돌려도 부서지지 않고 한 칸씩 거꾸로 가요.", add=[]),
        ])
