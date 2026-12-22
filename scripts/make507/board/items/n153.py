# 153 스터드로 미는 왕복 장치(구멍판 방식) — 도는 원판의 스터드(면에서 솟은 짧은 기둥) 둘이 번갈아 일한다. 위를 지나는 스터드는 가로 막대 아래 돌출부를
# 밀어 막대를 오른쪽으로 보내고, 왼쪽 옆을 올라오는 스터드는 꺾인 지레(벨 크랭크)의 아래팔을 들어 올려 윗팔이 막대 앞 스터드를 쳐서 막대를 왼쪽으로 되보낸다.
# 3D 모델 src/mm507/models/m153.ts, 키트 src/mm507/kit/k153.ts(K153·bell153·studDisc153·bellCrank153·slideBar153), 설계표 docs/mm507-sheets/153.md.
# 좌표(mm) = 모델 × 50 이 바탕. x 오른쪽 +, y 위 +, d = 뒤판 앞면에서 앞으로 잰 거리(뒤판은 d −6~0).
#
# 원본과 같은 것: 원판 반지름 44, 스터드 감는 반지름 37.5·지름 양 끝에 둘, 돌출부 폭 18.5, 막대 높이 14, 막대가 오가는 거리 28.2, 시계 방향, 원판 한 바퀴에 막대 두 번 왕복,
#   스터드가 돌출부와 지레 두 층을 함께 꿰는 앞뒤 순서(원판, 막대·돌출부, 지레), 윗팔 : 아래팔 = 1.45, 아래팔 끝 둥근 패드가 스터드 원 안쪽에서 아래로부터 들려 올라감.
# 출력으로 바꾼 곳(자세한 까닭은 GUIDE.simplify):
#   · 스터드 반지름 3.75 → 5.5(세워 뽑아 옆 힘을 받음 + 손잡이 꼬치 구멍), 막대 앞 스터드 4.5 → 5, 윗팔 끝 3.75 → 5.
#   · 돌출부를 4.5 mm 더 내림(원판 중심에서 38.5 → 34): 원본 치수는 스터드 중심이 돌출부 밑변보다 늘 아래라 모서리에 스치듯 닿는다. 내리면 곧은 옆면을 똑바로 민다.
#   · 두 팔 사이 51 → 약 73도: 윗팔 끝이 막대를 미는 동안 받침점 바로 위를 지나게 해서 막대를 위로 밀지 않고 옆으로 민다(잠김 방지).
#   · 안내 봉 대신 막대의 긴 홈과 뒤판에 세운 꼬치 둘(C13·S13). 지레 받침 자리 E → 구멍 G7(원판 중심과 같은 높이, 80 mm 왼쪽), 팔 길이 0.95배.
#   · 막대가 빨리 돌릴 때 더 미끄러지면 받침틀의 멈춤 벽 둘이 돌출부 양 옆면을 넓게 받아 세움(안내 꼬치에는 안 부딪힘). 끝에서 2 mm 뒤.
#   · 지레를 되돌리는 것: 막대가 오른쪽으로 갈 때 막대 스터드가 윗팔을 밀어 내리고(되돌림이 무게에 기대지 않음), 남은 거리는 제 무게로 내려와 멈춤 기둥에 얹힌다.
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 153
NAME = "스터드로 미는 왕복 장치"
MODEL = "m153"
DEG = math.pi / 180.0

# ═════════════════ 모델 값 ═════════════════
U = K.UNIT
M_O, M_P = (0.0, 1.64 * U), (-1.53 * U, 1.71 * U)
RD = 0.88 * U                      # 원판 반지름 44
RS = 0.75 * U                      # 스터드 감는 반지름 37.5
M_L1, M_L2 = 1.28 * U, 0.88 * U    # 윗팔 64, 아래팔 44
STROKE = 0.564 * U                 # 막대가 오가는 거리 28.2
RECT_W = 0.37 * U                  # 돌출부 폭 18.5
BAR_H = 0.28 * U                   # 막대 높이 14
BAR_HALF0 = 1.86 * U               # 모델 막대 반길이 93

# ═════════════════ 자리 ═════════════════
O_H, P_H, GL_H, GR_H = "O7", "G7", "C13", "S13"
O, P = K.hole(O_H), K.hole(P_H)    # (40, 80) (−40, 80)
GL, GR = K.hole(GL_H), K.hole(GR_H)    # (−80, 140) (80, 140)
YB = GL[1]                         # 막대 가운데 높이

# ═════════════════ 앞에서 본 치수 ═════════════════
R_ST = 5.5                         # 원판 스터드 반지름
R_BS = 5.0                         # 막대 앞 스터드
R_TIP = 5.0                        # 윗팔 끝
R_PAD = 6.0                        # 아래팔 끝 패드(모델 6)
L2 = 42.0
L1 = 60.9                          # 60.9 : 42 = 1.45(모델 64 : 44)
RECT_DY = 34.0                     # 돌출부 밑변이 원판 중심보다 높은 거리
RC = 1.5                           # 돌출부 아래 모서리 둥글림
RHO_LO = R_ST + R_PAD
RHO_HI = R_BS + R_TIP
REST = -4.0                        # 쉬는 아래팔 각(도, 수평에서)
OVER = 4.0                         # 막대가 끝에서 이만큼 더 가야 홈 끝이 꼬치에 닿음(멈춤 벽이 먼저 세우므로 실제로는 안 닿음)
STOP_GAP = 2.0                     # 막대가 끝에서 이만큼 더 가면 돌출부 옆면이 받침틀의 멈춤 벽에 넓게 닿아 섬


def _pt(c, r, deg):
    return (c[0] + r * math.cos(deg * DEG), c[1] + r * math.sin(deg * DEG))


_dOP = math.dist(O, P)
G_TOP = math.degrees(math.acos((L2 ** 2 + _dOP ** 2 - (RS + RHO_LO) ** 2) / (2 * L2 * _dOP)))   # 아래팔이 가장 높이 들린 각
_ALPHA = math.degrees(math.asin(STROKE / 2 / L1))
DEL = 90.0 + _ALPHA - G_TOP        # 두 팔 사이 각


def face_x(cy, dy=RECT_DY):
    """스터드 중심이 원판 중심보다 cy 높을 때, 돌출부 왼 옆면(밑변 dy)이 스터드 중심에서 떨어진 거리. 안 닿는 높이면 None"""
    if cy >= dy + RC:
        return R_ST
    q = (R_ST + RC) ** 2 - (dy + RC - cy) ** 2
    return math.sqrt(q) - RC if q > 0 else None


def _release():
    best = (-1e9, 0.0)
    for k in range(9000):
        u = 90.0 - 0.01 * k
        f_ = face_x(RS * math.sin(u * DEG))
        if f_ is None:
            break
        best = max(best, (RS * math.cos(u * DEG) + f_, u))
    return best


X_R, U_REL = _release()            # 막대가 가장 오른쪽일 때 돌출부 왼 옆면(원판 중심에서), 그때 스터드 각
RFX = O[0] + X_R - STROKE / 2      # 돌출부 왼 옆면(막대 좌표: 막대 가운데 = 오가는 길 가운데)
_tt = _pt(P, L1, G_TOP + DEL)
BSX = _tt[0] - math.sqrt(RHO_HI ** 2 - (_tt[1] - YB) ** 2) + STROKE / 2    # 막대 앞 스터드(막대 좌표)

# ═════════════════ 앞뒤(d) 쌓기 ═════════════════
CLR = 0.3                          # 굴대와 구멍 지름 차
PT = 5.0                           # 받침틀 판
JD = 14.0                          # 두 굴대 지름
BORE = JD + CLR
HUB_R = 12.0
LIP_HOLE = K.SKEWER_D + 1.0
COL_R = 10.5
DB = 6.6                           # 원판 뒤(받침 목 6.3 위)
COL_TOP = DB - 0.3
DT = 5.0
DF = DB + DT                       # 원판 앞 11.6
DH_CYL = 27.0                      # 원판 허브 구멍의 곧은 부분 끝
DH_TOP = 33.0
BB = DF + 2.0                          # 막대 뒤
BT = 5.0
BF = BB + BT                       # 18.6
GB_TOP = BB - 0.3                  # 안내 자리 받침 기둥 앞끝
LB = BF + 1.6                      # 지레 뒤 20.2
LT = 5.0
LF = LB + LT                       # 25.2
LHB = PT + 0.3                     # 지레 허브 뒤
LIP = 2.0
STF = LF + 1.2                     # 스터드 앞끝 26.4
RING_T = 2.0
RG = 0.3
RIMF = LF                          # 막대 양쪽 홈 둘레 돋움 앞면(지레가 막대 스터드를 미는 높이까지 두껍게 해서, 세로 힘을 그 높이에서 바로 꼬치가 받게)
D_RING = {"O": DH_TOP + RG, "P": LF + RG, "GL": RIMF + RG, "GR": RIMF + RG}
OJ_TIP = DH_CYL - 0.3
PJ_TIP = LF - LIP - 0.3

# 손잡이: 스터드 하나의 끝에 꽂는 꼬치
H_LEN = 40
H_D0 = 16.4
H_TIP = H_D0 + H_LEN               # 56.4
SK_BACK = K.BOARD_T + 2.0
SK_LEN = dict(O=50, P=40, GL=40, GR=40)
HAND_N = 10.0
FINGER_D, FINGER_LEN, FINGER_GAP = 16.0, 15.0, 13.2

# 막대
SLOT_R = K.TURN_D / 2
SLOT_L = (GL[0] - STROKE / 2 - OVER, GL[0] + STROKE / 2 + OVER)
SLOT_RR = (GR[0] - STROKE / 2 - OVER, GR[0] + STROKE / 2 + OVER)
END_W = 5.0
BAR_X0, BAR_X1 = SLOT_L[0] - SLOT_R - END_W, SLOT_RR[1] + SLOT_R + END_W

# 멈춤 기둥
STOP_S = 27.0
STOP_R = 5.0

# 멈춤 벽(막대를 세우는 받침틀의 넓은 벽 둘): 원판·스터드가 지나는 원 바로 위, 막대 아랫변 바로 밑에서 돌출부 양 옆면을 받음
WALL_Y = (125.4, 132.0)
WALL_W = 12.0
WALL_TOP = BF + 0.8                # 막대가 앞으로 0.3 밀려도 돌출부 두께가 다 닿음
WALL_L = (RFX - STROKE / 2 - STOP_GAP - WALL_W, RFX - STROKE / 2 - STOP_GAP)
WALL_R = (RFX + RECT_W + STROKE / 2 + STOP_GAP, RFX + RECT_W + STROKE / 2 + STOP_GAP + WALL_W)
RIB_W = 14.0                       # 막대 뒤 등뼈(두 안내 자리와 두 벽을 한 덩어리로 잇는 두꺼운 살)
RIB_TOP = GB_TOP - 0.4
FOOT_TOP = 9.0                     # 벽 밑동과 등뼈를 잇는 살의 앞끝(이보다 앞은 벽만 서서 조금 휘며 부딪힘을 누그러뜨림)


# ═════════════════ 기본 도구 ═════════════════
def circ(r, x=0.0, y=0.0, n=96):
    return Point(x, y).buffer(r, max(8, n // 4))


def _slices(g):
    return [q for q in (g.geoms if hasattr(g, "geoms") else [g]) if not q.is_empty]


def _box3(x0, x1, y0, y1, d0, d1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, d1 - d0)).translate((x0, y0, d0))


def _sk(x, y, d0, d1):
    r = K.SKEWER_D / 2
    return mf.Manifold.cylinder(d1 - d0, r, r, 48).translate((x, y, d0))


def _ring(x, y, d0, t=RING_T):
    return K.prism(circ(K.RING_OD / 2, x, y).difference(circ(K.RING_D / 2, x, y)), d0, d0 + t)


def _cone(x, y, d0, d1, r0, r1, n=96):
    return mf.Manifold.cylinder(d1 - d0, r0, r1, n).translate((x, y, d0))


def _vol(a, b):
    ba, bb = a.bounding_box(), b.bounding_box()
    if any(ba[j] >= bb[j + 3] - 1e-9 or bb[j] >= ba[j + 3] - 1e-9 for j in range(3)):
        return 0.0
    return float((a ^ b).volume())


# ═════════════════ 부품 ═════════════════


def lever_plan():
    """꺾인 지레(받침점 = 원점, 아래팔 = +x 방향): 허브에서 두 끝으로 가늘어지는 두 팔"""
    lo = unary_union([Polygon([(0, HUB_R - 1), (L2 - 6, R_PAD - 0.8), (L2 - 6, -R_PAD + 0.8), (0, -HUB_R + 1)]), circ(R_PAD, L2, 0), box(L2 - 7, -R_PAD + 0.8, L2, R_PAD - 0.8)])
    up = unary_union([Polygon([(0, HUB_R - 1), (L1 - 6, R_TIP - 0.8), (L1 - 6, -R_TIP + 0.8), (0, -HUB_R + 1)]), circ(R_TIP, L1, 0), box(L1 - 7, -R_TIP + 0.8, L1, R_TIP - 0.8)])   # 막대 스터드가 팔 옆면이 아니라 둥근 끝에만 닿게 팔을 끝보다 조금 가늘게
    g = unary_union([lo, affinity.rotate(up, DEL, origin=(0, 0)), circ(HUB_R)])
    return g.buffer(4.0, 16).buffer(-4.0, 16).simplify(0.004)      # 두 팔 사이 안쪽 모서리를 반지름 4 로 둥글게


@lru_cache(None)
def lever_local():
    m = K.prism(lever_plan(), LB, LF) + K.prism(circ(HUB_R - 0.05), LHB, LF - 1.0)
    return m - K.prism(circ(BORE / 2), LHB - 1, LF - LIP) - K.prism(circ(LIP_HOLE / 2), LHB - 1, LF + 1)


def lever_solid(gam, ox=0.0, oy=0.0, dd=0.0):
    return lever_local().rotate((0, 0, gam)).translate((P[0] + ox, P[1] + oy, dd))


def disk_plan():
    g = circ(RD, n=192)
    wins = []
    for a in (90.0, 270.0):
        w = circ(RD - 5.0, n=192).difference(circ(HUB_R + 4.0)).intersection(Polygon([(0, 0), _pt((0, 0), 90, a - 45), _pt((0, 0), 90, a), _pt((0, 0), 90, a + 45)]))
        w = w.difference(LineString([(0, 0), _pt((0, 0), 60, a)]).buffer(4.0))
        wins += [q.buffer(-2.0).buffer(2.0) for q in _slices(w)]
    return g.difference(unary_union(wins))


@lru_cache(None)
def disk_local():
    """원판(축 = 원점, 스터드 A = +x). 허브는 앞으로 길게, 속 끝은 45도 원뿔로 좁아짐(서포트 없이)"""
    m = K.prism(disk_plan(), DB, DF) + K.prism(circ(HUB_R), DF - 0.01, DH_TOP)
    for s in (1, -1):
        m = m + K.prism(circ(R_ST, s * RS, 0), DF - 0.01, STF)
    c1 = DH_CYL + (BORE - LIP_HOLE) / 2
    bore = mf.CrossSection([[(0, DB - 1), (BORE / 2, DB - 1), (BORE / 2, DH_CYL), (LIP_HOLE / 2, c1), (LIP_HOLE / 2, DH_TOP + 1), (0, DH_TOP + 1)]])
    m = m - mf.Manifold.revolve(bore, 96)              # 구멍·원뿔·앞 작은 구멍을 한 번에 돌려 만든 입체로 팜
    return m - K.prism(K.fit_hole(RS, 0), H_D0, STF + 1)


def disk_solid(phi, ox=0.0, oy=0.0, dd=0.0):
    return disk_local().rotate((0, 0, phi)).translate((O[0] + ox, O[1] + oy, dd))


def handle_solid(phi, ox=0.0, oy=0.0):
    x, y = _pt((O[0] + ox, O[1] + oy), RS, phi)
    return _sk(x, y, H_D0, H_TIP)


def rect_plan():
    """돌출부(막대 좌표): 아래 두 모서리만 둥글게"""
    y0 = O[1] + RECT_DY
    b = box(RFX, y0, RFX + RECT_W, YB)
    lo = box(RFX + RC, y0 + RC, RFX + RECT_W - RC, y0 + 2 * RC + 1).buffer(RC, 24)
    return unary_union([lo, box(RFX, y0 + RC, RFX + RECT_W, YB)]).intersection(b)


def bar_plan():
    body = box(BAR_X0 + 3, YB - BAR_H / 2 + 3, BAR_X1 - 3, YB + BAR_H / 2 - 3).buffer(3.0, 16)
    slots = [LineString([(a, YB), (b, YB)]).buffer(SLOT_R, 32) for a, b in (SLOT_L, SLOT_RR)]
    return unary_union([body, rect_plan()]).difference(unary_union(slots))


def rim_plan():
    """두 홈 둘레 돋움"""
    g = [box(BAR_X0 + 3, YB - BAR_H / 2 + 3, SLOT_L[1] + SLOT_R + 1.2, YB + BAR_H / 2 - 3).buffer(3.0, 16),
         box(SLOT_RR[0] - SLOT_R - 1.2, YB - BAR_H / 2 + 3, BAR_X1 - 3, YB + BAR_H / 2 - 3).buffer(3.0, 16)]
    return unary_union(g).difference(unary_union([LineString([(a, YB), (b, YB)]).buffer(SLOT_R, 32) for a, b in (SLOT_L, SLOT_RR)]))


@lru_cache(None)
def bar_local():
    return K.prism(bar_plan(), BB, BF) + K.prism(rim_plan(), BF - 0.01, RIMF) + K.prism(circ(R_BS, BSX, YB), BF - 0.01, STF)


def bar_solid(b, fy=0.0, dd=0.0):
    return bar_local().translate((b, fy, dd))


def stop_center():
    """멈춤 기둥 중심: 쉬는 각의 아래팔 아랫면에 닿게(실제 지레 윤곽에서 STOP_R 떨어진 곳)"""
    g = lever_plan()
    lo, hi = -30.0, 0.0
    for _ in range(50):
        m = (lo + hi) / 2
        if g.distance(Point(STOP_S, m)) >= STOP_R:
            lo = m
        else:
            hi = m
    x, y = STOP_S, lo
    c, s = math.cos(REST * DEG), math.sin(REST * DEG)
    return (P[0] + x * c - y * s, P[1] + x * s + y * c)


STOP_C = stop_center()


def base_plan():
    """받침틀 판: 막대 뒤 위 띠, 두 굴대로 내려가는 다리, 두 굴대를 잇는 아래 띠"""
    g = [LineString([GL, GR]).buffer(8.0), LineString([P, O]).buffer(9.0), LineString([P, (P[0], YB)]).buffer(8.0), LineString([O, (O[0], YB)]).buffer(8.0),
         circ(14.0, *P), circ(14.0, *O), circ(9.0, *STOP_C)]
    g += [box(w[0] - 2.0, WALL_Y[0] - 0.4, w[1] + 2.0, YB + 8.0) for w in (WALL_L, WALL_R)]
    g = unary_union(g).buffer(4.0).buffer(-4.0)
    for h in (P, O, GL, GR):
        g = g.difference(K.fit_hole(*h))
    return g


def rib_plan():
    """막대 뒤 등뼈(막대 뒷면보다 낮음)"""
    return box(GL[0], YB - RIB_W / 2, WALL_R[1], YB + RIB_W / 2).difference(unary_union([K.fit_hole(*GL), K.fit_hole(*GR)]))


def foot_plan():
    """두 멈춤 벽 밑동에서 등뼈까지 잇는 살"""
    return unary_union([box(w[0], WALL_Y[0], w[1], YB) for w in (WALL_L, WALL_R)]).difference(K.fit_hole(*GR))


def walls2d():
    return [box(w[0], WALL_Y[0], w[1], WALL_Y[1]) for w in (WALL_L, WALL_R)]


@lru_cache(None)
def base_solid():
    m = K.prism(base_plan(), 0.0, PT)
    for h in (GL, GR):
        m = m + K.prism(circ(8.0, *h).difference(K.fit_hole(*h)), PT - 0.01, GB_TOP)
    m = m + K.prism(rib_plan(), PT - 0.01, RIB_TOP) + K.prism(foot_plan(), PT - 0.01, FOOT_TOP)
    for w in walls2d():
        m = m + K.prism(w, PT - 0.01, WALL_TOP)
    for c, tip in ((P, PJ_TIP), (O, OJ_TIP)):
        m = m + K.prism(circ(JD / 2, *c).difference(K.fit_hole(*c)), PT - 0.01, tip)
    m = m + K.prism(circ(COL_R, *O).difference(K.fit_hole(*O)), PT - 0.01, COL_TOP)
    return m + K.prism(circ(STOP_R, *STOP_C), PT - 0.01, LF)


def _to_bed(m, flip=False):
    if flip:
        m = m.rotate((180.0, 0.0, 0.0))
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def _base_print():
    return _to_bed(base_solid())


def _disk_print():
    return _to_bed(disk_local())


def _lever_print():
    return _to_bed(lever_local(), flip=True)


def _bar_print():
    return _to_bed(bar_local())


PARTS = [
    dict(file="153-base.stl", label="받침틀(뒤판에 붙는 판 + 굴대 둘 + 멈춤 기둥 + 멈춤 벽 둘, 한 몸)", count=1, make=_base_print, pose="평평한 뒷면을 바닥에 놓고 굴대가 위로 서게 뽑아요(받침(서포트) 없이 뽑혀요)"),
    dict(file="153-disk.stl", label="원판(스터드 둘 + 긴 허브, 한 몸)", count=1, make=_disk_print, pose="평평한 뒷면을 바닥에 놓고 스터드가 위로 서게 뽑아요(받침 없이 뽑혀요)"),
    dict(file="153-bar.stl", label="가로 막대(돌출부 + 막대 스터드, 한 몸)", count=1, make=_bar_print, pose="평평한 뒷면을 바닥에 놓고 막대 스터드가 위로 서게 뽑아요(받침 없이 뽑혀요)"),
    dict(file="153-lever.stl", label="꺾인 지레(두 팔 + 허브, 한 몸)", count=1, make=_lever_print, pose="평평한 앞면(구멍이 작은 쪽)을 바닥에 놓고 허브가 위로 서게 뽑아요(받침 없이 뽑혀요)"),
]
SKEWERS = [
    dict(len=SK_LEN["O"], count=1, use="원판 축 꼬치(굴대 속을 지나 뒤판에 꽂히고 앞 고리를 받쳐요)", at=[O_H]),
    dict(len=SK_LEN["P"], count=1, use="지레 축 꼬치(굴대 속을 지나 뒤판에 꽂히고 앞 고리를 받쳐요)", at=[P_H]),
    dict(len=SK_LEN["GL"], count=2, use="안내 꼬치(받침틀을 지나 뒤판에 꽂히고, 막대의 긴 홈을 지나요)", at=[GL_H, GR_H]),
    dict(len=H_LEN, count=1, use="손잡이(원판 스터드 가운데 구멍에 꽂아요)", at=[]),
]
RINGS = {2: 4, 4: 0}
BUY = []


# ═════════════════ 꼬치·고리·무대 ═════════════════
def skewers():
    return {f"{h} 꼬치": _sk(*K.hole(h), -SK_BACK, SK_LEN[k] - SK_BACK) for k, h in (("O", O_H), ("P", P_H), ("GL", GL_H), ("GR", GR_H))}


def rings():
    return {f"{h} 고리": _ring(*K.hole(h), D_RING[k]) for k, h in (("O", O_H), ("P", P_H), ("GL", GL_H), ("GR", GR_H))}


def board_slab():
    return _box3(K.BOARD_X[0], K.BOARD_X[1], K.BOARD_Y[0], K.BOARD_Y[1], -K.BOARD_T, 0.0)


def base_slab():
    return _box3(-120.0, 120.0, 0.0, K.BASE_TOP, -33.0, 63.0)


@lru_cache(None)
def statics():
    return {"받침틀": base_solid(), **skewers(), **rings(), "뒤판": board_slab(), "바닥판": base_slab()}


def movers(phi, b, g):
    return {"원판": disk_solid(phi), "막대": bar_solid(b), "지레": lever_solid(g), "손잡이 꼬치": handle_solid(phi)}


# ═════════════════ 움직임(접촉을 풀어 한 걸음씩) ═════════════════
MAX_JUMP_B, MAX_JUMP_G = 1.0, 4.0  # 0.5도 한 걸음에 이보다 크게 튀어야 겹침이 풀리면 실제로는 걸린 것


def pads(gam, pp):
    return _pt(pp, L2, gam), _pt(pp, L1, gam + DEL)


def step_pose(phi, bar, gam, fall, forward=True, oo=O, pp=P, fy=0.0, g_stop=REST):
    """스터드 A 각 phi 에서 새 (막대 자리, 아래팔 각, 닿은 곳 집합). 겹침을 풀 수 없으면 None.
    fall True: 지레가 제 무게로 늘 내려앉음(받치는 것이 없으면 멈춤 기둥까지). False: 마찰로 그 자리에 서 있다가 밀릴 때만 움직임"""
    st = [_pt(oo, RS, phi), _pt(oo, RS, phi + 180.0)]
    hit = set()
    yb = YB + fy
    g = g_stop if fall else gam
    # 1 스터드가 아래팔 패드를 들어 올림(거꾸로면 내리누름)
    for i, s in enumerate(st):
        d = math.dist(s, pp)
        c = (L2 * L2 + d * d - RHO_LO ** 2) / (2 * L2 * d)
        if abs(c) >= 1.0:
            continue
        a0, w = math.degrees(math.atan2(s[1] - pp[1], s[0] - pp[0])), math.degrees(math.acos(c))
        lo, hi = a0 - w, a0 + w
        if gam >= (lo + hi) / 2:                 # 지금 패드가 스터드 위쪽에 있음 → 아래로는 hi 까지만
            if g < hi - 1e-12:
                g = hi
                hit.add(("패드", i))
        elif g > lo + 1e-12:                     # 스터드 아래쪽에 있음(거꾸로 돌릴 때) → 위로는 lo 까지만
            g = lo
            hit.add(("패드위", i))
    if g < g_stop - 1e-6 or (("패드위", 0) in hit or ("패드위", 1) in hit) and gam - g > MAX_JUMP_G or g - gam > MAX_JUMP_G:
        return None
    b = bar
    # 2 스터드가 돌출부를 밂
    for i, s in enumerate(st):
        f_ = face_x(s[1] - oo[1], RECT_DY + (O[1] - oo[1]) + fy)
        if f_ is None:
            continue
        l_, r_ = s[0] + f_ - RFX, s[0] - f_ - RFX - RECT_W      # 왼 옆면이 닿는 막대 자리, 오른 옆면이 닿는 막대 자리
        if r_ + 1e-12 < b < l_ - 1e-12:
            if l_ - b <= b - r_:
                b = l_
                hit.add(("돌출부", i))
            else:
                b = r_
                hit.add(("돌출부 오른쪽", i))
            if abs(b - bar) > MAX_JUMP_B:        # 스터드가 돌출부 밑변 밑에서 올라옴: 옆으로 비킬 수 없음 = 걸림
                return None
    # 3 윗팔 끝과 막대 스터드(막대 스터드는 늘 윗팔 끝의 왼쪽)
    t = _pt(pp, L1, g + DEL)
    dy = t[1] - yb
    if abs(dy) < RHO_HI:
        lim = t[0] - math.sqrt(RHO_HI ** 2 - dy * dy) - BSX
        if b > lim + 1e-12:
            pushed = any(h[0] == "돌출부" for h in hit)
            if not pushed:
                b = lim
                hit.add(("윗팔이 막대를",))
            else:                                       # 막대가 오른쪽으로 밀리며 지레를 되돌림
                bs = (BSX + b, yb)
                d = math.dist(bs, pp)
                c = (L1 * L1 + d * d - RHO_HI ** 2) / (2 * L1 * d)
                g2 = math.degrees(math.atan2(bs[1] - pp[1], bs[0] - pp[0])) - math.degrees(math.acos(c)) - DEL
                if any(h[0] == "패드" for h in hit) or g2 < g_stop - 1e-6:
                    return None
                g = g2
                hit.add(("막대가 윗팔을",))
    if abs(b) > STROKE / 2 + STOP_GAP + 1e-9:
        return None
    return b, g, hit


def run(phi0=180.0, bar=0.0, gam=REST, revs=2.0, step=0.5, sgn=-1, **kw):
    out, phi = [], phi0
    for _ in range(int(round(360 * revs / step)) + 1):
        r = step_pose(phi, bar, gam, **kw)
        if r is None:
            return out, (phi, bar, gam)
        bar, gam = r[0], r[1]
        out.append((phi, bar, gam, r[2]))
        phi += sgn * step
    return out, None


@lru_cache(None)
def stop_angle(px, py):
    """지레가 굴대에서 (px, py) 어긋났을 때 멈춤 기둥에 얹혀 쉬는 각"""
    if px == 0.0 and py == 0.0:
        return REST
    g, c = lever_plan(), Point(STOP_C[0] - P[0] - px, STOP_C[1] - P[1] - py)
    lo, hi = REST - 3.0, REST + 3.0
    for _ in range(30):
        m = (lo + hi) / 2
        if affinity.rotate(g, m, origin=(0, 0)).distance(c) < STOP_R:
            lo = m
        else:
            hi = m
    return hi


@lru_cache(None)
def track(fall=True, step=0.5, sgn=-1, ox=0.0, oy=0.0, px=0.0, py=0.0, fy=0.0, revs=2):
    """한 바퀴 돌려 자리를 잡은 뒤의 기록 [(phi, bar, gam, 닿은 곳)] 과 막힌 자리(없으면 None)"""
    r, e = run(phi0=180.0, bar=0.0, gam=20.0, revs=revs, step=step, sgn=sgn, fall=fall, g_stop=stop_angle(px, py), oo=(O[0] + ox, O[1] + oy), pp=(P[0] + px, P[1] + py), fy=fy)
    n = int(round(360 / step))
    return r[-n - 1:-1], e


# ═════════════════ 힘 ═════════════════
Z_L = (LB + LF) / 2                # 스터드·지레·막대 스터드가 닿는 높이
Z_B = (BB + BF) / 2                # 스터드가 돌출부를 미는 높이
Z_G = {"L": (BB, RIMF), "R": (BB, RIMF)}   # 홈 벽이 안내 꼬치를 스치는 높이 범위
ROLL_ARM = BAR_H / 2 + K.RING_OD / 2     # 막대가 가로축 둘레로 기울 때 버티는 두 곳(뒤 받침 기둥·앞 고리) 사이


def _cr(a, b):
    return a[0] * b[1] - a[1] * b[0]


def bar_resist(p, F, z, v, mu):
    """막대에 점 p(세계), 높이 z 에서 힘 F 가 걸리고 v(+1·−1) 쪽으로 미끄러질 때 (미는 쪽으로 남는 힘, 두 안내 꼬치 세로 힘).
    홈 벽이 꼬치 위·아래 가운데 어디에 닿는지는 힘 부호로 정하고, 마찰은 그 닿은 높이에서 작용(돌림힘에도 넣음).
    앞뒤 어긋남: 옆 힘 × (z − 막대 가운데) 는 두 안내 자리의 앞뒤 면이, 세로 힘 몫은 홈 벽 높이 범위로 못 맞춘 만큼을 뒤 기둥·앞 고리가 짝힘으로 버팀"""
    best = None
    h = K.SKEWER_D / 2
    for s1 in (1, -1):
        for s2 in (1, -1):
            # 막대가 받는 세로 힘 r1·s1, r2·s2 (r ≥ 0). 위로 받으면(+) 홈 윗벽이 꼬치 윗면에 얹힌 것: 높이 YB + h
            A = np.array([[s1, s2],
                          [(GL[0] - p[0]) * s1 + v * mu * (YB + s1 * h - p[1]), (GR[0] - p[0]) * s2 + v * mu * (YB + s2 * h - p[1])]], float)
            try:
                r = np.linalg.solve(A, np.array([-F[1], 0.0]))
            except np.linalg.LinAlgError:
                continue
            if r.min() < -1e-9:
                continue
            m = F[1] * z
            for rr, sg, k in ((r[0], s1, "L"), (r[1], s2, "R")):
                m += rr * sg * min(max(z, Z_G[k][0]), Z_G[k][1])
            ax = 2 * abs(m) / ROLL_ARM + 2 * abs(F[0]) * abs(z - Z_B) / (GR[0] - GL[0])
            net = v * F[0] - mu * (r[0] + r[1] + ax)
            if best is None or net > best[0]:
                best = (net, r[0] * s1, r[1] * s2)
    return best


def _fric(n, vrel, mu):
    """법선 n 으로 미는 쪽이 받는 쪽에 주는 힘(법선 1): 미는 쪽이 받는 쪽에 대해 미끄러지는 방향 vrel 로 마찰"""
    t = np.array([-n[1], n[0]])
    s = float(vrel @ t)
    return n + mu * (1.0 if s >= 0 else -1.0) * t


def _geo(phi, bar, gam, i):
    s = np.array(_pt(O, RS, phi + 180.0 * i))
    lo, hi = (np.array(q) for q in pads(gam, P))
    return s, lo, hi, np.array([BSX + bar, YB])


def contacts(tr, k):
    """기록 k 번째 자세에서 힘이 지나가는 접촉들과 속도: [(이름, i, 닿은 점, 법선, 미끄럼 속도, 높이)] — 속도는 스터드 각 1 라디안(시계)마다"""
    n = len(tr)
    phi, bar, gam, hit = tr[k]
    a, b = tr[(k - 1) % n], tr[(k + 1) % n]
    dph = 2 * abs(((tr[k][0] - a[0] + 180) % 360) - 180) * DEG
    vb = np.array([(b[1] - a[1]) / dph, 0.0])
    w = (b[2] - a[2]) * DEG / dph
    out = {}
    P_ = np.array(P)
    rot = lambda om, r: om * np.array([-r[1], r[0]])   # noqa: E731
    for h in hit:
        if h[0] == "돌출부":
            s, *_ = _geo(phi, bar, gam, h[1])
            dy = RECT_DY + RC - (s[1] - O[1])
            nn = np.array([1.0, 0.0])
            if dy > 0:
                nn = np.array([math.sqrt(max((R_ST + RC) ** 2 - dy * dy, 0.0)), dy]) / (R_ST + RC)
            q = s + nn * R_ST
            out["돌출부"] = (q, nn, rot(-1.0, q - np.array(O)) - vb, Z_B)
        elif h[0] == "패드":
            s, lo, hi, bs = _geo(phi, bar, gam, h[1])
            nn = (lo - s) / np.hypot(*(lo - s))
            q = s + nn * R_ST
            out["패드"] = (q, nn, rot(-1.0, q - np.array(O)) - rot(w, q - P_), Z_L)
        elif h[0] in ("윗팔이 막대를", "막대가 윗팔을"):
            _, lo, hi, bs = _geo(phi, bar, gam, 0)
            nn = (bs - hi) / np.hypot(*(bs - hi))
            q = hi + nn * R_TIP
            rel = rot(w, q - P_) - vb
            out[h[0]] = (q, nn, rel, Z_L) if h[0] == "윗팔이 막대를" else (q, -nn, -rel, Z_L)
    return out


def lever_need(q1, f1, q2, f2, mu):
    """지레: 점 q1 에서 힘 N·f1 이 밀고, 점 q2 에서 힘 f2 가 버틸 때 돌기 시작하는 N(굴대 마찰 포함). 잠기면 None"""
    P_ = np.array(P)
    m1, m2 = _cr(q1 - P_, f1), _cr(q2 - P_, f2)
    sg = 1.0 if m1 > 0 else -1.0
    m1, m2 = m1 * sg, m2 * sg
    r = JD / 2
    if m1 - mu * r * np.hypot(*f1) <= 1e-9:
        return None
    N = 0.0
    for _ in range(200):
        N2 = max(0.0, (-m2 + mu * r * float(np.hypot(*(N * f1 + f2)))) / m1)
        if abs(N2 - N) < 1e-10:
            break
        N = N2
    return N


def locked(ct, mu):
    """이 자세의 힘 길이 마찰 mu(모든 접촉 같은 값)에서 잠기는지"""
    if "윗팔이 막대를" in ct:
        q, n, vr, z = ct["윗팔이 막대를"]
        F = _fric(n, vr, mu)
        b = bar_resist(q, F, z, -1, mu)
        if b is None or b[0] <= 0:
            return True
        q1, n1, v1, _ = ct["패드"]
        return lever_need(q1, _fric(n1, v1, mu), q, -F, mu) is None
    if "돌출부" in ct:
        q, n, vr, z = ct["돌출부"]
        F = _fric(n, vr, mu)
        b = bar_resist(q, F, z, 1, mu)
        if b is None or b[0] <= 0:
            return True
        if "막대가 윗팔을" in ct:            # 막대가 지레를 되돌리는 동안: 지레는 굴대 마찰만 버팀 → 되미는 접촉이 지레를 돌릴 수 있으면 됨
            q2, n2, v2, z2 = ct["막대가 윗팔을"]
            f2 = _fric(n2, v2, mu)
            P_ = np.array(P)
            if abs(_cr(q2 - P_, f2)) <= mu * JD / 2 * np.hypot(*f2) or _cr(q2 - P_, f2) * _cr(q2 - P_, n2) <= 0:
                return True
        return False
    if "패드" in ct:
        q1, n1, v1, _ = ct["패드"]
        return lever_need(q1, _fric(n1, v1, mu), q1, np.zeros(2), mu) is None
    return False


@lru_cache(None)
def lock_scan(fall=True, **kw):
    """한 바퀴 0.5도마다 잠기기 시작하는 마찰 계수. {힘 길: (가장 작은 값, 스터드 각, 막대 자리, 지레 각)}"""
    tr, e = track(fall)
    best = {}
    todo = [(tr, k) for k in range(len(tr))]
    if not fall:                          # 지레가 내려오다 마찰로 멈춘 중간 각마다 다음 스터드가 받아 올리는 구간도
        for g in np.linspace(REST, min(r[2] for r in tr), 6):
            r, e = run(phi0=50.0, bar=STROKE / 2 - 0.01, gam=float(g), revs=0.35, fall=False)
            if e is not None:
                return {"막힘": (0.0, e[0], e[1], e[2])}
            todo += [(r, k) for k in range(1, len(r) - 1)]
    for tr, k in todo:
        ct = contacts(tr, k)
        if not ct:
            continue
        nm = "지레가 막대를" if "윗팔이 막대를" in ct else ("막대를 밀며 지레를 되돌림" if "막대가 윗팔을" in ct else ("돌출부를 밂" if "돌출부" in ct else "지레만 들어 올림"))
        lo, hi = 0.0, 3.0
        for _ in range(16):
            m = (lo + hi) / 2
            if locked(ct, m):
                hi = m
            else:
                lo = m
        if nm not in best or lo < best[nm][0]:
            best[nm] = (lo, tr[k][0] % 360, tr[k][1], tr[k][2])
    return best


# ═════════════════ 응력(손 10 뉴턴) ═════════════════
MU_S = (0.2, 0.3, 0.5)
LIM_V, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
KT = 1.5                           # 팔 모서리 응력 집중
W_WALL = (WALL_Y[1] - WALL_Y[0]) * WALL_W ** 2 / 6    # 멈춤 벽 단면계수(가로로 밀 때)


def hand_d():
    return H_TIP - FINGER_LEN / 2


def w_ring(d, di=0.0):
    return math.pi * (d ** 4 - di ** 4) / (32.0 * d)


W_SK = w_ring(K.SKEWER_D)


def arm_sections(poly, a, b, t, ds=2.0):
    """받침점 a 에서 힘 받는 점 b 로 가는 선에 수직인 단면마다 (a 에서 거리, 넓이, 단면계수) — glm 이 짠 함수를 줄여 씀"""
    ux, uy = (b[0] - a[0]) / math.dist(a, b), (b[1] - a[1]) / math.dist(a, b)
    out, s = [], ds
    while s < math.dist(a, b) - ds / 2:
        cx, cy = a[0] + ux * s, a[1] + uy * s
        cut = poly.intersection(LineString([(cx - uy * 16, cy + ux * 16), (cx + uy * 16, cy - ux * 16)]))
        iv = []
        for q in _slices(cut):
            if q.length > 0:
                v = [-(c[0] - cx) * uy + (c[1] - cy) * ux for c in q.coords]
                iv.append((min(v), max(v)))
        if iv:
            tot = sum(h - l for l, h in iv)
            vm = sum((h * h - l * l) / 2 for l, h in iv) / tot
            inertia = t * sum(((h - vm) ** 3 - (l - vm) ** 3) / 3 for l, h in iv)
            out.append((s, t * tot, inertia / max(max(h for _, h in iv) - vm, vm - min(l for l, _ in iv))))
        s += ds
    return out


@lru_cache(None)
def _arm_secs(up):
    g = lever_plan().difference(circ(BORE / 2))
    return arm_sections(g, (0.0, 0.0), _pt((0, 0), L1, DEL) if up else (L2, 0.0), LT)


def arm_sigma(f, up):
    """팔 끝에 팔에 수직인 힘 f_n, 팔 방향 힘 f_a 가 걸릴 때 판 안 굽힘 응력의 가장 큰 값(허브 바깥만)"""
    L = L1 if up else L2
    return max(KT * abs(f[0]) * (L - s) / z + abs(f[1]) / a for s, a, z in _arm_secs(up) if s > BORE / 2 + 1)


@lru_cache(None)
def held_cases():
    """손 10 뉴턴으로 손잡이를 돌리는데 막대(또는 지레 끝)를 다른 손이 꽉 잡은 경우: 한 바퀴 0.5도마다, 마찰 0.2·0.3·0.5.
    [(이름, mu, phi, 스터드 번호, 스터드가 미는 점 q, 힘 F, 높이, 막대가 받는 (점, 힘) 또는 None, 지레 각, 막대 자리)]"""
    T = HAND_N * RS
    out = []
    for fall in (True, False):
        tr, _ = track(fall)
        for k in range(len(tr)):
            ct = contacts(tr, k)
            for nm in ("돌출부", "패드"):
                if nm not in ct:
                    continue
                i = next(h[1] for h in tr[k][3] if h[0] == nm)
                q, n, vr, z = ct[nm]
                vs = np.array([q[1] - O[1], -(q[0] - O[0])])       # 막대·지레가 서 있으므로 스터드 속도(시계)가 곧 미끄럼 속도
                if vs @ n <= 0:                                     # 스터드가 물러나는 자리: 붙잡아도 힘이 안 걸림
                    continue
                for mu in MU_S:
                    f = _fric(n, vs, mu)
                    arm = abs(_cr(q - np.array(O), f))
                    N = T / arm
                    F = N * f
                    barf = (q, F)
                    if nm == "패드":
                        m1 = _cr(q - np.array(P), F)
                        if "윗팔이 막대를" in ct:
                            q2, n2, v2, _z = ct["윗팔이 막대를"]
                            f2 = _fric(n2, v2, mu)
                        else:
                            q2 = np.array(_pt(P, L1, tr[k][2] + DEL))
                            r2 = (q2 - np.array(P)) / L1
                            f2 = np.array([-r2[1], r2[0]])
                        barf = (q2, f2 * m1 / _cr(q2 - np.array(P), f2))
                    out.append((nm, mu, tr[k][0], i, q, F, z, barf, tr[k][2], tr[k][1]))
    return out


@lru_cache(None)
def reverse_cases():
    """원본 방향으로 돌던 자세(5도마다)에서 거꾸로 돌려 걸릴 때까지: [(시작 각, 걸리기까지 헛도는 각, 걸린 (phi, bar, gam), 어디)]"""
    out = []
    for fall in (True, False):
        tr, _ = track(fall)
        for k in range(0, len(tr) // 2, 10):          # 스터드가 반 바퀴마다 같음
            phi, bar, gam, _h = tr[k]
            r, e = run(phi0=phi, bar=bar, gam=gam, revs=1.0, step=0.5, sgn=1, fall=fall)
            if e is None:
                out.append((phi, None, None, "안 걸림"))
                continue
            ph, b, g = e
            where = "돌출부"
            for i in (0, 1):
                s = _pt(O, RS, ph + 180 * i)
                if math.dist(s, pads(g, P)[0]) < RHO_LO + 0.6:
                    where = "아래팔"
            out.append((phi, ph - phi, e, where))
    return out


def reverse_forces():
    """거꾸로 걸린 자리에서 손 10 뉴턴이 만드는 힘 [(이름, mu, phi, i, 닿은 점, 힘, 높이, bar, gam)]"""
    T = HAND_N * RS
    out = []
    seen = set()
    for ph0, free, e, where in reverse_cases():
        if e is None:
            continue
        ph, b, g = e
        key = (round(ph % 180, 1), round(b, 1), round(g, 1))
        if key in seen:
            continue
        seen.add(key)
        poly = affinity.translate(affinity.rotate(lever_plan(), g, origin=(0, 0)), *P) if where == "아래팔" else affinity.translate(bar_plan(), b, 0)
        best = None
        for i in (0, 1):
            s = Point(*_pt(O, RS, ph + 180 * i))
            d = poly.exterior.distance(s)
            if best is None or d < best[0]:
                best = (d, i, s)
        _, i, s = best
        ring = poly.exterior
        c = ring.interpolate(ring.project(s))
        n = np.array([c.x - s.x, c.y - s.y])
        n = n / np.hypot(*n)
        q = np.array([s.x, s.y]) + n * R_ST
        v = np.array([-(q[1] - O[1]), q[0] - O[0]])     # 거꾸로 = 반시계
        for mu in MU_S:
            f = _fric(n, v, mu)
            m = _cr(q - np.array(O), f)
            if abs(m) < 1e-6:
                continue
            out.append((where, mu, ph, i, q, T / abs(m) * f, Z_L if where == "아래팔" else Z_B, b, g))
    return out


@lru_cache(None)
def stress_table():
    """힘 길마다 가장 큰 응력: {이름: (응력, 한도, 어디)}"""
    out = {}

    def put(nm, v, lim, at):
        if nm not in out or v > out[nm][0]:
            out[nm] = (v, lim, at)

    hd = hand_d()
    w_j, w_st = w_ring(JD, K.FIT_D), w_ring(2 * R_ST, K.FIT_D)
    z_rect = BT * RECT_W ** 2 / 6.0
    nmax = 0.0
    y_low = YB - BAR_H / 2

    def disk_side(nm, mu, phi, i, q, F, z, sgn, at):
        hs = _pt((0, 0), 1.0, phi - 90.0 * (-sgn))      # 손 힘 방향(도는 쪽 접선)
        hf = HAND_N * np.array(hs)
        # 스터드·굴대 뿌리: 접촉 반력 -F(높이 z), 손 힘 hf(높이 hd)
        put("원판 굴대 뿌리", np.hypot(*(-F * (z - PT) + hf * (hd - PT))) / w_j, LIM_V, at)
        m = np.hypot(*(-F * (z - DF) + (hf * (hd - DF) if i == 0 else 0)))
        put("스터드 뿌리", m / w_st, LIM_V, at)
        m_max = m + 0.0
        wdt = 2 * (HUB_R + 4.0) * math.tan(45 * DEG)
        put("원판 판(스터드가 비트는 굽힘)", KT * m_max / (wdt * DT ** 2 / 6.0), LIM_P, at)

    def bar_side(q, F, z, at, hold):
        """막대: 돌출부 뿌리, 안내 꼬치. hold True 면 가로 힘은 손이 잡고, 아니면 돌출부 옆면이 멈춤 벽에"""
        if z == Z_B:
            xm = RFX + RECT_W / 2 + bar_now[0]
            put("돌출부 뿌리", KT * (abs(F[0]) * (y_low - q[1]) + abs(F[1]) * abs(q[0] - xm)) / z_rect, LIM_P, at)
        else:
            put("막대 스터드 뿌리", np.hypot(*F) * (z - BF) / w_ring(2 * R_BS), LIM_V, at)
        r2 = -((q[0] - GL[0]) * F[1] - (q[1] - YB) * F[0]) / (GR[0] - GL[0])
        r1 = -F[1] - r2
        for r in (r1, r2):
            put("안내 꼬치", abs(r) * (z - GB_TOP) / W_SK, LIM_SK, at)
            put("막대 홈 옆 살", KT * abs(r) * (SLOT_L[1] - SLOT_L[0] + 2 * SLOT_R) / 8.0 / ((RIMF - BB) * ((BAR_H / 2 - SLOT_R) ** 2) / 6.0), LIM_P, at)
        if not hold:
            put("멈춤 벽 뿌리", abs(F[0]) * (Z_B - FOOT_TOP) / W_WALL, LIM_V, at)

    bar_now = [0.0]
    for nm, mu, phi, i, q, F, z, (q2, F2), g, b in held_cases():
        at = f"막대를 잡고 돌림, 스터드 {phi % 360:.0f}도, 마찰 {mu:g}"
        bar_now[0] = b
        nmax = max(nmax, np.hypot(*F))
        disk_side(nm, mu, phi, i, q, F, z, -1, at)
        bar_side(q2, F2, Z_B if nm == "돌출부" else Z_L, at, True)
        if nm == "패드":
            R = -(F - F2)
            put("지레 굴대 뿌리", np.hypot(*R) * (Z_L - PT) / w_j, LIM_V, at)
            for f_, L_ang, up in ((F, g, False), (-F2, g + DEL, True)):
                e = np.array(_pt((0, 0), 1.0, L_ang))
                put("윗팔" if up else "아래팔", arm_sigma((_cr(e, f_), float(e @ f_)), up), LIM_P, at)
    out["_N"] = (nmax, 0, "")
    rmax = 0.0
    for where, mu, phi, i, q, F, z, b, g in reverse_forces():
        at = f"거꾸로 걸림({where}), 스터드 {phi % 360:.0f}도, 마찰 {mu:g}"
        bar_now[0] = b
        rmax = max(rmax, np.hypot(*F))
        disk_side(where, mu, phi, i, q, F, z, 1, at)
        if where == "아래팔":
            m = abs(_cr(q - np.array(P), F))
            fs = m / STOP_S
            put("멈춤 기둥 뿌리", fs * (Z_L - PT) / w_ring(2 * STOP_R), LIM_V, at)
            put("지레 굴대 뿌리", (np.hypot(*F) + fs) * (Z_L - PT) / w_j, LIM_V, at)
            e = np.array(_pt((0, 0), 1.0, g))
            put("아래팔", arm_sigma((_cr(e, F), float(e @ F)), False), LIM_P, at)
        else:
            bar_side(q, F, z, at, False)
    out["_R"] = (rmax, 0, "")
    put("손잡이 꼬치", HAND_N * (hd - STF) / W_SK, LIM_SK, "손잡이 끝을 옆으로 10 뉴턴")
    dep = STF - H_D0
    put("손잡이 구멍 벽 누름", 6.0 * HAND_N * (hd - STF) / (K.FIT_D * dep ** 2) + HAND_N / (K.FIT_D * dep), LIM_V, "손잡이 끝을 옆으로 10 뉴턴")
    i_sk, i_j = math.pi * K.SKEWER_D ** 4 / 64, math.pi * (JD ** 4 - K.FIT_D ** 4) / 64
    share = 15000.0 * i_sk / (15000.0 * i_sk + 2000.0 * i_j)
    put("굴대 속 꼬치", share * max(out["원판 굴대 뿌리"][0], out["지레 굴대 뿌리"][0]) * w_j / W_SK, LIM_SK, "굴대와 함께 휨")
    return out


# ═════════════════ 받침틀이 들뜨려 할 때 꼬치를 뽑는 힘(n134·n149 와 같은 셈) ═════════════════
PEG_PULL = 15.0
PEGS = [P, O, GL, GR]


def peg_pull_multi(poly, pegs, loads):
    pts = list(orient(poly.convex_hull, 1.0).exterior.coords)[:-1]
    fz = sum(F[2] for _, F in loads)
    best = fz / len(pegs) if fz > 0 else 0.0
    for a, b in zip(pts, pts[1:] + pts[:1]):
        a3, b3 = np.array([*a, 0.0]), np.array([*b, 0.0])
        e = (b3 - a3) / np.linalg.norm(b3 - a3)
        nrm = np.array([-e[1], e[0]])
        M = sum(float(np.dot(e, np.cross(np.array(Q, float) - a3, np.array(F, float)))) for Q, F in loads)
        if M <= 0:
            continue
        ds = [max(float(np.dot(np.array(h) - a3[:2], nrm)), 0.0) for h in pegs]
        best = max(best, M * max(ds) / sum(d * d for d in ds))
    return best


@lru_cache(None)
def peg_worst():
    poly, hd, r = base_plan(), hand_d(), 0.7071
    dirs = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1), (r, r, 0), (-r, r, 0), (r, -r, 0), (-r, -r, 0)]
    per = {}

    def put(nm, loads):
        per[nm] = max(per.get(nm, 0.0), peg_pull_multi(poly, PEGS, loads))
    for k in range(12):
        h = _pt(O, RS, 30.0 * k)
        for dv in dirs:
            put("손잡이에 손 10 뉴턴", [((*h, hd), tuple(HAND_N * np.array(dv, float)))])
    for b in (-STROKE / 2, STROKE / 2):
        for x in (BAR_X0 + b, BAR_X1 + b):
            for dv in dirs:
                put("막대 끝에 손 10 뉴턴", [((x, YB, Z_B), tuple(HAND_N * np.array(dv, float)))])
    for nm, mu, phi, i, q, F, z, (q2, F2), g, b in held_cases():
        h = _pt(O, RS, phi)
        t = HAND_N * np.array(_pt((0, 0), 1.0, phi - 90.0))
        for x in (BAR_X0 + b, BAR_X1 + b):
            put("막대를 잡고 돌림", [((*h, hd), (t[0], t[1], 0.0)), ((x, YB, Z_B), (-F2[0], 0.0, 0.0))])
    return per


# ═════════════════ 닫히는 틈·막대 구간 ═════════════════
def pinch_scan(frames, pairs, dth, t_hand, finger=16.0, nip=12.0):
    """쌍마다 앞에서 본 거리의 가장 작은·큰 값, 손가락이 들어가는 틈이 닫히며 nip(손가락이 4분의 1 눌림)을 지날 때 누르는 힘 = 손 돌림힘 ÷ 틈이 줄어드는 빠르기"""
    out, n = [], len(frames)
    for a, b in pairs:
        d = [fr[a].distance(fr[b]) for fr in frames]
        lo, hi = min(d), max(d)
        kind = "못 들어감" if hi < finger else ("안 닫힘" if lo >= FINGER_GAP else "닫힘")
        f12, at = 0.0, None
        if kind == "닫힘":
            for i in range(n):
                u, v = d[i], d[(i + 1) % n]
                if u > nip >= v and t_hand * dth / (u - v) > f12:
                    f12, at = t_hand * dth / (u - v), i
        out.append(dict(a=a, b=b, min=lo, max=hi, kind=kind, f12=f12, at=at))
    return out


def bar_phases(tr, tol=1e-4):
    """[(막대가 가는 방향 +1·-1·0, 길이(도))] — 한 바퀴로 이어진 기록"""
    n = len(tr)
    st = 360.0 / n
    d = [tr[(i + 1) % n][1] - tr[i][1] for i in range(n)]
    v = [1 if x > tol else (-1 if x < -tol else 0) for x in d]
    k0 = next(i for i in range(n) if v[i] != v[i - 1])
    runs = []
    for i in range(n):
        x = v[(k0 + i) % n]
        if runs and runs[-1][0] == x:
            runs[-1][1] += st
        else:
            runs.append([x, st])
    return [tuple(r) for r in runs]


@lru_cache(None)
def pinch():
    pl = {"막대": bar_plan(), "막대 스터드": circ(R_BS, BSX, YB)}
    lv = lever_plan()
    tr, _ = track(False, step=0.5)
    tr = tr[::4]
    frames = []
    for phi, b, g, _h in tr:
        fr = {"스터드 하나": circ(R_ST, *_pt(O, RS, phi), 48), "스터드 둘": circ(R_ST, *_pt(O, RS, phi + 180), 48), "막대": affinity.translate(pl["막대"], b, 0),
              "막대 스터드": affinity.translate(pl["막대 스터드"], b, 0), "지레": affinity.translate(affinity.rotate(lv, g, origin=(0, 0)), *P),
              "원판 허브": circ(HUB_R, *O), "지레 허브": circ(HUB_R, *P), "멈춤 기둥": circ(STOP_R, *STOP_C), "왼쪽 멈춤 벽": walls2d()[0], "오른쪽 멈춤 벽": walls2d()[1], "돌출부": affinity.translate(rect_plan(), b, 0)}
        for h in (GL_H, GR_H, P_H):
            fr[f"{h} 고리"] = circ(K.RING_OD / 2, *K.hole(h))
        frames.append(fr)
    mv = ["스터드 하나", "스터드 둘", "막대", "막대 스터드", "지레", "돌출부"]
    fx = ["원판 허브", "지레 허브", "멈춤 기둥", "왼쪽 멈춤 벽", "오른쪽 멈춤 벽", f"{GL_H} 고리", f"{GR_H} 고리", f"{P_H} 고리"]
    skip = {("스터드 하나", "스터드 둘"), ("막대", "막대 스터드"), ("지레", "지레 허브"), ("지레", f"{P_H} 고리"), ("막대", f"{GL_H} 고리"), ("막대", f"{GR_H} 고리"), ("막대", "돌출부"), ("막대", "왼쪽 멈춤 벽"), ("막대", "오른쪽 멈춤 벽")}   # 막대 몸은 벽 위를 지나가고, 벽과 마주 닫히는 것은 돌출부
    pairs = [(a, b) for i, a in enumerate(mv) for b in mv[i + 1:] + fx if (a, b) not in skip]
    return pinch_scan(frames, pairs, 2.0 * DEG, HAND_N * RS)


# ═════════════════ 재는 도구 ═════════════════
def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def bridge_span(make, dz=0.4, tol=0.45):
    m = make()
    zt = m.bounding_box()[5]
    worst, at, prev, z = 0.0, 0.0, None, dz / 2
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
                if 2 * lo + 2 * tol > worst:
                    worst, at = 2 * lo + 2 * tol, z
        prev = sl
        z += dz
    return worst, at


def _tilt(m, c, ax_deg, th):
    return m.translate((-c[0], -c[1], -c[2])).rotate((0, 0, -ax_deg)).rotate((th, 0, 0)).rotate((0, 0, ax_deg)).translate(tuple(c))


def _wa(w):
    ch = w[-1]
    return w + ("과" if 0xAC00 <= ord(ch) <= 0xD7A3 and (ord(ch) - 0xAC00) % 28 else "와")


FILL, DENS = 0.4, 1.24e-3


@lru_cache(None)
def lever_weight():
    """지레가 제 무게로 내려오는 힘 대 굴대 마찰(마찰 0.3·0.5), 아래팔 각마다: {mu: [(각, 배)]}, 무게(g)"""
    tm = K.to_mesh(lever_local())
    c = tm.center_mass
    out = {}
    for mu in (0.3, 0.5):
        out[mu] = [(g, (c[0] * math.cos(g * DEG) - c[1] * math.sin(g * DEG)) / (mu * JD / 2)) for g in np.linspace(REST, G_TOP, 8)]
    return out, tm.volume * DENS * FILL


RPS_ALL = (0.25, 0.5, 1.0, 2.0, 3.0, 3.5)    # 안 걸리는지 보는 빠르기(1초에 바퀴)
RPS_HIT = 2.0                      # 부딪히는 힘을 견디는지 보는 빠르기(n128 의 가장 빠른 손과 같음, 글에도 적음)


@lru_cache(None)
def fast_sim(rps, mu, fall, e=0.0, revs=3, step=0.25):
    """1초에 rps 바퀴로 돌릴 때: 막대는 밀리지 않으면 제 빠르기로 미끄러지며 안내 마찰 mu 로 느려지고, 멈춤 벽에 닿으면 빠르기의 e 배로 되튐.
    (막힌 자리, 가장 오른쪽·왼쪽, 오른쪽·왼쪽 멈춤 벽에 부딪힌 가장 큰 빠르기 mm/초)"""
    dt = step / 360.0 / rps
    end = STROKE / 2 + STOP_GAP
    b, g, v, phi = 0.0, 20.0, 0.0, 180.0
    hi, lo, vr, vl = -99.0, 99.0, 0.0, 0.0
    for k in range(int(360 * revs / step)):
        v = math.copysign(max(abs(v) - mu * 9810.0 * dt, 0.0), v)
        bf = b + v * dt
        if abs(bf) >= end:
            if v > 0:
                vr = max(vr, v)
            else:
                vl = max(vl, -v)
            bf = math.copysign(end - 1e-6, bf)
            v = -e * v
        r = step_pose(phi, bf, g, fall)
        if r is None:
            return (phi, b, g), hi, lo, vr, vl
        if k and abs(r[0] - bf) > 1e-12:                  # 밀렸으면 미는 쪽 빠르기로(첫 걸음은 처음 놓은 자리를 맞추는 것이라 빠르기로 안 침)
            v = (r[0] - b) / dt
        b, g = r[0], r[1]
        if k > 360 / step:
            hi, lo = max(hi, b), min(lo, b)
        phi -= step
    return None, hi, lo, vr, vl


def impact_force(v, m, ks):
    """무게 m(톤 단위)이 빠르기 v(mm/초)로 이어진 용수철들에 부딪힐 때 가장 큰 힘(glm 이 짠 함수)"""
    return v * math.sqrt(m / sum(1.0 / k for k in ks))


def t_section(rects):
    """가운데가 같은 직사각형들 [(폭, z0, z1)] 단면의 (도심, 윗면 단면계수, 아랫면 단면계수)(glm 이 짠 함수)"""
    ar = [w * (z1 - z0) for w, z0, z1 in rects]
    zc = sum(a * (z0 + z1) / 2 for a, (_, z0, z1) in zip(ar, rects)) / sum(ar)
    inertia = sum(w * (z1 - z0) ** 3 / 12 + a * ((z0 + z1) / 2 - zc) ** 2 for a, (w, z0, z1) in zip(ar, rects))
    return zc, inertia / (max(r[2] for r in rects) - zc), inertia / (zc - min(r[1] for r in rects))


E_P, NU_P = 2000.0, 0.35


@lru_cache(None)
def impact_table():
    """1초에 RPS_HIT 바퀴로 돌릴 때 부딪히는 세 곳의 힘과 그 힘이 지나가는 곳의 응력. 부품은 속이 꽉 찬 무게, 손과 원판은 안 밀리는 것으로 봄(힘이 크게 나오는 쪽).
    ({이름: 힘}, {이름: (응력, 한도)}, 멈춤 벽에 부딪힐 때 꼬치 하나를 뽑는 힘)"""
    gr = lambda m: K.to_mesh(m).volume * DENS * 1e-6      # noqa: E731
    m_b = gr(bar_local())
    w = 2 * math.pi * RPS_HIT
    shear = E_P / 2 / (1 + NU_P) * 5 / 6
    F, S = {}, {}
    # (가) 막대가 멈춤 벽에: 벽이 휘고 밀리는 것 + 두 면이 눌리는 것(닿는 넓이와 같은 원)
    sims = [fast_sim(RPS_HIT, mu, f_, e) for mu in MU_S for f_ in (True, False) for e in (0.0, 0.5)]
    dy, arm = WALL_Y[1] - WALL_Y[0], Z_B - FOOT_TOP
    a_eq = math.sqrt(dy * BT / math.pi)
    ks = [3 * E_P * (dy * WALL_W ** 3 / 12) / arm ** 3, shear * dy * WALL_W / arm, a_eq * E_P / (1 - NU_P ** 2)]
    pull = 0.0
    _, z_t, z_b = t_section([(16.0, 0.0, PT), (RIB_W, PT, RIB_TOP)])
    for nm, v, x, sg in (("오른쪽 멈춤 벽", max(q[3] for q in sims), WALL_R[0], 1.0), ("왼쪽 멈춤 벽", max(q[4] for q in sims), WALL_L[1], -1.0)):
        f = impact_force(v, m_b, ks) if v > 0 else 0.0
        F[nm] = (f, v)
        pull = max(pull, peg_pull_multi(base_plan(), PEGS, [((x, sum(WALL_Y) / 2, Z_B), (sg * f, 0.0, 0.0))]))
    f = max(q[0] for q in F.values())
    S["멈춤 벽 뿌리"] = (f * arm / W_WALL, LIM_V)
    S["멈춤 벽 밑동(판 바로 위)"] = (f * (Z_B - PT) / ((YB + RIB_W / 2 - WALL_Y[0]) * WALL_W ** 2 / 6), LIM_V)
    S["받침틀 등뼈"] = (KT * f * Z_B / min(z_t, z_b), LIM_P)
    S["돌출부 뿌리(벽에 닿을 때)"] = (KT * f * (YB - BAR_H / 2 - WALL_Y[0]) / (BT * RECT_W ** 2 / 6), LIM_P)
    S["벽과 돌출부가 눌리는 면"] = (f / (dy * BT), LIM_P)
    # (나) 스터드가 서 있는 돌출부에: 스터드가 휘고 밀리는 것 + 둥근 면이 평면을 누르는 것
    w_st = w_ring(2 * R_ST, K.FIT_D)
    i_st, a_st = w_st * R_ST, math.pi * (R_ST ** 2 - K.FIT_D ** 2 / 4)
    k_c = math.pi / 4 * E_P / 2 / (1 - NU_P ** 2)

    def k_stud(z):
        return [3 * E_P * i_st / (z - DF) ** 3, shear * a_st / (z - DF), k_c * BT]
    wdt = 2 * (HUB_R + 4.0)
    y_hit = O[1] + math.sqrt(RS ** 2 - (RFX - STROKE / 2 - STOP_GAP - R_ST - O[0]) ** 2)      # 막대가 왼쪽 멈춤 벽까지 가 있을 때 스터드가 처음 닿는 높이(가장 낮은 자리)
    f = impact_force(RS * w, m_b, k_stud(Z_B))
    F["스터드가 돌출부를 칠 때"] = (f, RS * w)
    S["스터드 뿌리(돌출부)"] = (f * (Z_B - DF) / w_st, LIM_V)
    S["원판 판(돌출부)"] = (KT * f * (Z_B - DF) / (wdt * DT ** 2 / 6), LIM_P)
    S["돌출부 뿌리(칠 때)"] = (KT * f * (YB - BAR_H / 2 - y_hit) / (BT * RECT_W ** 2 / 6), LIM_P)
    # (다) 스터드가 지레 아래팔을, 윗팔이 막대 스터드를: 지레 자체 무게의 부딪힘 + 막대 무게가 두 팔을 휘게 하는 것
    tm = K.to_mesh(lever_local())
    jl = float(tm.moment_inertia[2][2] + tm.volume * (tm.center_mass[0] ** 2 + tm.center_mass[1] ** 2)) * DENS * 1e-6
    tr, _ = track(True)
    dth = 2 * DEG * 360.0 / len(tr)
    vb = max(abs(tr[(k + 1) % len(tr)][1] - tr[k - 1][1]) for k in range(len(tr)) if ("윗팔이 막대를",) in tr[k][3]) / dth * w
    vp = max(tr[(k + 1) % len(tr)][2] - tr[k - 1][2] for k in range(len(tr)) if any(h[0] == "패드" for h in tr[k][3])) * DEG / dth * w * L2
    f1 = impact_force(vp, jl / L2 ** 2, k_stud(Z_L))

    def k_arm(up):
        L, secs = (L1, _arm_secs(True)) if up else (L2, _arm_secs(False))
        return 1.0 / sum(2.0 * (L - s) ** 2 / (E_P * z * math.sqrt(6 * z / LT) / 2) for s, a, z in secs if s > HUB_R)
    ku, kl = k_arm(True), k_arm(False) * (L2 / L1) ** 2
    f2 = impact_force(vb, m_b, [ku, kl])
    f3 = impact_force(vb, jl / L1 ** 2, [k_c * LT])
    F["스터드가 아래팔을 칠 때"] = (f1 + f2 * L1 / L2, vp)
    F["윗팔이 막대 스터드를 칠 때"] = (max(f2, f3), vb)
    fp = f1 + f2 * L1 / L2
    S["스터드 뿌리(아래팔)"] = (fp * (Z_L - DF) / w_st, LIM_V)
    S["원판 판(아래팔)"] = (KT * fp * (Z_L - DF) / (wdt * DT ** 2 / 6), LIM_P)
    S["막대 스터드 뿌리"] = (max(f2, f3) * (Z_L - BF) / w_ring(2 * R_BS), LIM_V)
    S["윗팔(칠 때)"] = (arm_sigma((f2, 0.0), True), LIM_P)
    S["아래팔(칠 때)"] = (arm_sigma((f2 * L1 / L2, 0.0), False), LIM_P)
    return F, S, pull


# ═════════════════ 검사 ═════════════════
def rows_motion():
    rows = []
    rows.append(K.row(f"꼬치 자리가 모두 뒤판 구멍 위(원판 축 {O_H}, 지레 축 {P_H}, 막대 안내 {GL_H}·{GR_H})이고 두 굴대·안내 자리는 받침틀 한 몸이라 서로 어긋나지 않음",
                      [K.name_of(*q) for q in (O, P, GL, GR)] == [O_H, P_H, GL_H, GR_H],
                      f"원판 축에서 지레 축까지 {_dOP:g} mm(모델 {math.dist(M_O, M_P):.1f}), 막대 가운데 높이는 원판 중심 위 {YB - O[1]:g} mm(모델 62)"))
    # 원본 치수(만든 입체를 잘라 잼)
    ds = K.D.man_slice(disk_local(), Z_L)
    studs = [q for q in _slices(ds) if math.hypot(q.centroid.x, q.centroid.y) > 20]
    rst = [math.hypot(q.centroid.x, q.centroid.y) for q in studs]
    bb = disk_local().bounding_box()
    sb = K.D.man_slice(bar_local(), Z_B)
    low = sb.intersection(box(-200, 0, 200, YB - BAR_H / 2 - 2))
    ls = lever_local()
    lsb = K.D.man_slice(ls, Z_L)
    far = [math.dist((0, 0), p_) for g in _slices(lsb) for p_ in g.exterior.coords]
    ok = len(studs) == 2 and all(abs(r - RS) < 0.05 for r in rst) and abs(bb[3] - RD) < 0.05 and abs(low.bounds[2] - low.bounds[0] - RECT_W) < 0.05 and abs(max(far) - L1 - R_TIP) < 0.05 and abs(L1 / L2 - M_L1 / M_L2) < 0.01
    rows.append(K.row("원본과 같은 부품(만든 입체를 잘라 잼): 원판 반지름 44, 스터드 둘이 반지름 37.5 에 마주 봄, 돌출부 폭 18.5, 윗팔과 아래팔 길이의 비 1.45",
                      ok, f"원판 반지름 {bb[3]:.2f}, 스터드 {len(studs)}개 반지름 {', '.join(f'{r:.2f}' for r in rst)}, 돌출부 폭 {low.bounds[2] - low.bounds[0]:.2f}, 윗팔 {L1:g}·아래팔 {L2:g}(비 {L1 / L2:.2f})"))
    # 움직임
    ok, txt = True, []
    for fall, nm in ((True, "지레가 무게로 내려올 때"), (False, "지레가 마찰로 서 있을 때(막대가 밀어 되돌림)")):
        tr, e = track(fall, revs=4)
        t1, _ = track(fall)
        ph = bar_phases(tr)
        bs = [r[1] for r in tr]
        drift = max(abs(a[1] - b[1]) + abs(a[2] - b[2]) for a, b in zip(tr, t1))
        s_ = max(bs) - min(bs)
        ok = ok and e is None and abs(s_ - STROKE) < 0.05 and [p_[0] for p_ in ph].count(1) == 2 and [p_[0] for p_ in ph].count(-1) == 2 and drift < 1e-6
        txt.append(f"{nm}: 오간 거리 {s_:.2f}, 오른쪽 {[p_[0] for p_ in ph].count(1)}번·왼쪽 {[p_[0] for p_ in ph].count(-1)}번, 구간(도) " + ", ".join(f"{'오른쪽' if a > 0 else '왼쪽' if a < 0 else '쉼'} {l:.0f}" for a, l in ph[:4])
                   + f", 두 바퀴째와 네 바퀴째 차 {drift:.6f}")
    rows.append(K.row(f"원판이 한 바퀴 돌면 막대가 두 번 왕복하고 오가는 거리가 원본과 같은 {STROKE:g} mm(0.5도마다 접촉을 풀어 돌림, 네 바퀴), 어긋남이 쌓이지 않음", ok, ". ".join(txt)))
    # 입체와 대조
    worst, gap, wh, n = 0.0, 0.0, "", 0
    for fall in (True, False):
        tr, _ = track(fall)
        for k in range(0, len(tr), 12):
            phi, b, g, hit = tr[k]
            mv = movers(phi, b, g)
            for h in hit:
                a_, b_ = {"패드": ("원판", "지레"), "돌출부": ("원판", "막대")}.get(h[0], ("지레", "막대"))
                d = float(mv[a_].min_gap(mv[b_], 5.0))
                n += 1
                if d > gap:
                    gap, wh = d, f"{a_}·{b_} {phi % 360:.0f}도"
    rest = float(lever_solid(REST).min_gap(base_solid(), 5.0))
    rows.append(K.row("흉내 계산을 실제 입체로 대조: 계산에서 닿았다고 한 두 부품의 입체 사이 틈이 0.03 mm 아래(겹침은 아래 줄에서 따로 잼), 쉬는 지레와 멈춤 기둥도 닿음", gap < 0.03 and rest < 0.03 and n > 100,
                      f"닿은 곳 {n}군데, 틈 가장 큼 {gap:.4f} mm({wh}), 쉬는 지레와 멈춤 기둥 {rest:.4f} mm"))
    # 아무 데서나 시작
    bad, n, dev = [], 0, 0.0
    ref = {fall: {round(r[0] % 180, 1): r for r in track(fall)[0]} for fall in (True, False)}
    s_end = STROKE / 2 + STOP_GAP
    for fall in (True, False):
        for phi in range(0, 180, 15):
            for b in np.linspace(-s_end + 0.01, s_end - 0.01, 7):
                for g in (REST, 3.0, 12.0, 20.0, G_TOP):
                    t = _pt(P, L1, g + DEL)
                    if math.dist(t, (BSX + b, YB)) < RHO_HI and t[0] - (BSX + b) < math.sqrt(max(RHO_HI ** 2 - (t[1] - YB) ** 2, 0)):
                        continue
                    mv = [Point(*_pt(O, RS, phi + 180 * i)).buffer(R_ST - 0.02) for i in (0, 1)]
                    lv = affinity.translate(affinity.rotate(lever_plan(), g, origin=(0, 0)), *P)
                    br = affinity.translate(bar_plan(), b, 0)
                    if t[0] < BSX + b or any(m.intersects(lv) or m.intersects(br) for m in mv):
                        continue
                    r, e = run(phi0=float(phi), bar=float(b), gam=g, revs=1.0, step=0.5, fall=fall)
                    n += 1
                    if e is not None:
                        bad.append((phi, round(float(b), 1), g, fall))
                        continue
                    q = r[-1]
                    dev = max(dev, abs(q[1] - ref[fall][round(q[0] % 180, 1)][1]))
    rows.append(K.row("막대와 지레를 손으로 아무 데나 옮겨 놓고 돌리기 시작해도 안 걸리고 한 바퀴 안에 제 움직임으로 돌아옴(원판 12각, 막대는 양쪽 멈춤 벽까지 7자리, 지레 5각 가운데 놓을 수 있는 모든 짝)",
                      not bad and n > 200 and dev < 0.02, f"{n}가지 가운데 걸린 것 {len(bad)}{bad[:4] if bad else ''}, 한 바퀴 뒤 막대 자리 차 가장 큼 {dev:.3f} mm"))
    # 놀음
    c = CLR / 2
    res = []
    fy_ = (K.TURN_D - K.SKEWER_D) / 2
    for i in range(32):
        sg = [1 if i >> j & 1 else -1 for j in range(5)]
        for fall in (True, False):
            r, e = track(fall, ox=sg[0] * c, oy=sg[1] * c, px=sg[2] * c, py=sg[3] * c, fy=sg[4] * fy_)
            res.append((e, max(x[1] for x in r) - min(x[1] for x in r) if r else 0, max(x[1] for x in r) if r else 0, min(x[1] for x in r) if r else 0))
    ends = max(max(r[2] for r in res), -min(r[3] for r in res))
    rows.append(K.row("구멍 틈만큼 어긋나도 됨: 원판·지레가 굴대에서 가로세로 0.15 mm, 막대가 안내 꼬치에서 위아래 0.2 mm 어긋난 32짝(지레가 내려올 때·서 있을 때)에서 안 걸리고, 막대가 끝에 가도 돌출부가 멈춤 벽에 안 닿음",
                      all(r[0] is None for r in res) and min(r[1] for r in res) > STROKE - 1.5 and ends < s_end - 0.3,
                      f"걸린 것 {sum(r[0] is not None for r in res)}, 오간 거리 {min(r[1] for r in res):.1f}~{max(r[1] for r in res):.1f} mm, 끝에서 멈춤 벽까지 남는 거리 {s_end - ends:.2f} mm"))
    return rows


def rows_force():
    rows = []
    lk = {}
    for fall in (True, False):
        for k, v in lock_scan(fall).items():
            if k not in lk or v[0] < lk[k][0]:
                lk[k] = v
    lm = min(v[0] for v in lk.values())
    rows.append(K.row("안 잠김: 0.5도마다 스터드와 돌출부, 스터드와 아래팔, 윗팔과 막대 스터드, 지레 굴대, 막대 홈과 안내 꼬치, 막대 앞뒤 면의 마찰을 모두 같은 값으로 놓고 힘과 돌림힘의 균형을 풂(지레가 내려오다 마찰로 멈춘 중간 각 여섯에서 받아 올리는 구간도). 잠기기 시작하는 마찰 계수가 0.847 이상",
                      lm >= 0.847, ", ".join(f"{k} {v[0]:.2f}(스터드 {v[1]:.0f}도)" for k, v in lk.items())))
    lw, mass = lever_weight()
    tr, _ = track(False)
    gmin = min(r[2] for r in tr)
    pick = True
    for g in np.linspace(REST, gmin, 12):
        r, e = run(phi0=50.0, bar=STROKE / 2 - 0.01, gam=float(g), revs=0.5, fall=False)
        pick = pick and e is None and abs(min(x[1] for x in r) + STROKE / 2) < 0.05
    rows.append(K.row("지레 되돌리기: 무게만 믿지 않음. 지레가 마찰로 꼼짝 않는다고 쳐도 막대가 오른쪽으로 갈 때 막대 스터드가 윗팔을 밀어 지레를 되돌리고, 그 자리부터 멈춤 기둥까지 어느 각에서 기다리든 다음 스터드가 아래에서 받아 올림",
                      pick and gmin < 6.0, f"막대가 밀어 되돌린 아래팔 각 {gmin:.1f}도(쉬는 각 {REST:g}도까지는 무게로 내려옴). 무게가 굴대 마찰의 몇 배인지: "
                      + "; ".join(f"마찰 {mu:g} 에서 가장 높이 들렸을 때 {v[-1][1]:.1f}배, 거의 내려왔을 때 {v[0][1]:.1f}배" for mu, v in lw.items()) + f"(지레 무게 약 {mass:.0f} g). 들린 자리에서는 무게로 못 내려올 수 있어 막대가 밀어 내림"))
    sims = {(r_, mu, f_, e_): fast_sim(r_, mu, f_, e_) for r_ in RPS_ALL for mu in MU_S for f_ in (True, False) for e_ in (0.0, 0.5)}
    ov = {r_: max(max(v[1], -v[2]) for k, v in sims.items() if k[0] == r_) - STROKE / 2 for r_ in RPS_ALL}
    rows.append(K.row("빨리 돌려 막대가 제 힘으로 더 미끄러져도 안 걸림(1초에 4분의 1바퀴부터 3.5바퀴까지 여섯 빠르기, 안내 마찰 0.2·0.3·0.5, 멈춤 벽에서 안 튈 때와 절반 빠르기로 되튈 때, 지레가 내려올 때와 서 있을 때, 세 바퀴): 멈춤 벽이 막대를 세우고, 거기서도 다음 스터드가 다시 이어받음",
                      all(v[0] is None for v in sims.values()) and len(sims) == 72,
                      f"{len(sims)}가지 가운데 걸린 것 {sum(v[0] is not None for v in sims.values())}. 제 자리보다 더 나간 거리: " + ", ".join(f"1초에 {r_:g}바퀴 {max(o, 0.0):.1f} mm" for r_, o in ov.items()) + f"(멈춤 벽까지 {STOP_GAP:g} mm)"))
    F_, S_, pull_ = impact_table()
    rows.append(K.row(f"1초에 {RPS_HIT:g}바퀴로 돌려 부딪혀도 버팀(속이 꽉 찬 무게, 부딪히는 두 부품과 벽이 휘고 눌리며 다 받는다고 셈): 층을 가로지르는 벽·스터드 9.09, 층과 나란히 굽는 살 13.6 아래, 받침틀 꼬치 하나를 뽑는 힘 13.6 뉴턴 아래",
                      all(v < l for v, l in S_.values()) and pull_ < PEG_PULL / 1.1,
                      ", ".join(f"{k} {f:.0f} 뉴턴(1초에 {v:.0f} mm)" for k, (f, v) in F_.items()) + ". " + ", ".join(f"{k} {v:.1f}" for k, (v, _l) in S_.items()) + f". 꼬치를 뽑는 힘 {pull_:.1f} 뉴턴"))
    # 멈춤 벽이 먼저 받는지(입체): 막대를 벽까지 밀었을 때 벽과 닿고 안내 꼬치에는 안 닿음
    wg = []
    for sg in (1, -1):
        m = bar_solid(sg * (STROKE / 2 + STOP_GAP))
        wg.append((float(m.min_gap(base_solid(), 5.0)), min(float(m.translate((0, 0, 0)).min_gap(st_, 9.0)) for st_ in [_sk(x_, YB, 0, 40) for x_ in (GL[0], GR[0])]),
                   _vol(bar_solid(sg * (STROKE / 2 + STOP_GAP + 0.1), 0, 0.3), base_solid()) / 0.1, _vol(bar_solid(sg * (STROKE / 2 + STOP_GAP + OVER - STOP_GAP - 0.3)), _sk(GL[0], YB, 0, 40) + _sk(GR[0], YB, 0, 40))))
    need = (WALL_Y[1] - WALL_Y[0]) * BT
    rows.append(K.row("막대를 세우는 것은 꼬치가 아니라 받침틀의 멈춤 벽(입체로 잼): 막대를 양 끝으로 밀면 돌출부 옆면이 벽에 넓게 닿고(막대가 앞으로 0.3 mm 밀려도), 그때 홈 끝은 꼬치에서 1.5 mm 이상 떨어짐",
                      all(w_[0] < 0.01 and w_[2] > 0.95 * need and w_[3] < 0.01 for w_ in wg) and OVER - STOP_GAP + (K.TURN_D - K.SKEWER_D) / 2 >= 1.5,
                      f"벽과의 틈 {max(w_[0] for w_ in wg):.4f} mm, 닿는 넓이 {min(w_[2] for w_ in wg):.1f} 제곱 mm(벽 폭과 돌출부 두께의 곱 {need:.1f}), 홈 끝과 꼬치 사이 {OVER - STOP_GAP + (K.TURN_D - K.SKEWER_D) / 2:.1f} mm(1.7 mm 더 밀어도 꼬치와 안 겹침)"))
    rv = reverse_cases()
    fr = [r[1] for r in rv if r[1] is not None]
    rows.append(K.row("거꾸로 돌리면(원본도 한 방향): 얼마쯤 헛돌다가 스터드가 아래팔을 멈춤 기둥 쪽으로 누르거나 돌출부에 걸려 멈춤. 어느 자세에서 시작해도 반드시 멈추고 부품이 엇갈려 빠지지 않음",
                      len(fr) == len(rv) and max(fr) < 180, f"{len(rv)}자세, 헛도는 각 {min(fr):.0f}~{max(fr):.0f}도, 아래팔에서 멈춤 {sum(r[3] == '아래팔' for r in rv)}·돌출부에서 멈춤 {sum(r[3] == '돌출부' for r in rv)}"))
    st = stress_table()
    it = {k: v for k, v in st.items() if k[0] != "_"}
    rows.append(K.row("손 10 뉴턴으로 막대를 꽉 잡은 채 돌리거나 거꾸로 걸린 채 돌려도 힘이 지나가는 길이 모두 버팀(한 바퀴 0.5도마다, 마찰 0.2·0.3·0.5): 층을 가로지르는 굴대·스터드·기둥 9.09, 층과 나란히 굽는 팔·판 13.6, 꼬치 31.8 아래(모두 1 제곱밀리미터당 뉴턴)",
                      all(v[0] < v[1] for v in it.values()),
                      f"스터드가 미는 힘 가장 커서 {st['_N'][0]:.0f} 뉴턴(지레가 거의 다 들렸을 때), 거꾸로 걸릴 때 {st['_R'][0]:.0f} 뉴턴. " + ", ".join(f"{k} {v[0]:.1f}" for k, v in it.items())))
    pk = peg_worst()
    rows.append(K.row("받침틀이 뒤판에서 들뜨지 않음: 받침틀 둘레 어느 변을 축으로 들리려 해도 꼬치 하나를 뽑는 힘이 13.6 뉴턴 아래(손잡이 12자리와 막대 양 끝에 손 10 뉴턴을 10 방향으로, 막대를 잡고 돌릴 때)",
                      max(pk.values()) < PEG_PULL / 1.1, ", ".join(f"{k} {v:.1f}" for k, v in pk.items()) + " 뉴턴. 받침틀을 잡는 꼬치 넷"))
    return rows


def rows_solid():
    rows = []
    st = statics()
    sn = list(st)
    worst, wh, n = 0.0, "", 0

    def scan(mv, tag, skip=()):
        nonlocal worst, wh, n
        nm = list(mv)
        for i, a in enumerate(nm):
            for b_, m in [(b, mv[b]) for b in nm[i + 1:]] + [(b, st[b]) for b in sn]:
                if (a, b_) in skip:
                    continue
                v = _vol(mv[a], m)
                n += 1
                if v > worst:
                    worst, wh = v, f"{_wa(a)} {b_}({tag})"
    for fall in (True, False):
        tr, _ = track(fall)
        for k in range(0, len(tr), 20):
            scan(movers(*tr[k][:3]), f"스터드 {tr[k][0] % 360:.0f}도")
    s_end = STROKE / 2 + STOP_GAP - 0.01
    for b, phi in ((s_end, 38.0), (-s_end, 120.0)):
        if step_pose(phi, b, REST, True)[0] != b:        # 놓을 수 있는 자리인지(스터드와 안 겹치는지) 먼저 확인
            raise ValueError('놓을 수 없는 자리')
        scan(movers(phi, b, REST), f"막대 {b:+.1f}")
    for i, a in enumerate(sn):
        for b in sn[i + 1:]:
            if {a, b} == {"뒤판", "바닥판"} or (a.endswith("꼬치") and b == "뒤판"):
                continue
            v = _vol(st[a], st[b])
            n += 1
            if v > worst:
                worst, wh = v, f"{_wa(a)} {b}"
    rows.append(K.row("부품끼리 겹침 0(쌍마다 따로, 한 바퀴 36자세씩 두 가지 되돌림과 막대가 멈춤 벽에 간 자리)", worst < 0.01, f"{n}쌍, 가장 큰 겹침 {worst:.4f} 세제곱 mm {wh}"))
    worst, wh, n = 0.0, "", 0
    c = CLR / 2 * 0.99
    fy_ = (K.TURN_D - K.SKEWER_D) / 2 * 0.99
    for i in range(8):
        sg = [1 if i >> j & 1 else -1 for j in range(3)]
        ox, oy, px, py, fy = sg[0] * c * 0.7, sg[1] * c * 0.7, -sg[0] * c * 0.7, sg[2] * c * 0.7, sg[1] * fy_
        tr, _ = track(True, ox=ox, oy=oy, px=px, py=py, fy=fy)
        for k in range(0, len(tr), 60):
            phi, b, g, _h = tr[k]
            for dd in (0.29, -0.29):
                mv = {"원판": disk_solid(phi, ox, oy, dd), "막대": bar_solid(b, fy, dd), "지레": lever_solid(g, px, py, -dd), "손잡이 꼬치": handle_solid(phi, ox, oy)}
                scan(mv, f"놀음 {i}", skip=(("원판", "손잡이 꼬치"),))
    rows.append(K.row("놀음이 있어도 안 걸림(입체): 원판·지레가 굴대에서, 막대가 꼬치에서 틈만큼 비스듬히 어긋나고 앞뒤로 0.29 mm 밀린 16짝의 한 바퀴 12자세", worst < 0.01, f"{n}쌍, 가장 큰 겹침 {worst:.4f} 세제곱 mm {wh}"))
    worst, wh, n = 0.0, "", 0
    td, tl = math.degrees(CLR / (OJ_TIP - DB)), math.degrees(CLR / (PJ_TIP - LHB))
    tb = math.degrees(min((K.TURN_D - K.SKEWER_D) / (RIMF - BB), 2 * RG / (BAR_H / 2 + K.RING_OD / 2)))
    BACK_D, BACK_L, BACK_B = 1.5, 0.5, 0.3       # 지금 미는 쌍은 빼지 않고, 미는 쪽을 이만큼 물려 놓고 잼(원판 1.5도, 지레 0.5도, 막대 0.3 mm)
    n_pose, n_touch = 0, 0
    # 기울면 허브 끝이 고리·받침에 먼저 닿으므로 앞뒤로 더 밀릴 수 있는 거리는 그만큼 줄어듦
    sd, sl, sb = (max(0.0, RG - r_ * math.sin(t_ * DEG)) * 0.97 for r_, t_ in ((COL_R, td), (HUB_R, tl), (8.0, tb)))
    for fall in (True, False):
        tr, _ = track(fall)
        for k in range(0, len(tr), 36):
            phi, b, g, hit = tr[k]
            touch = {{"패드": ("원판", "지레"), "돌출부": ("원판", "막대")}.get(h[0], ("지레", "막대")) for h in hit}
            m0 = {"원판": disk_solid(phi), "지레": lever_solid(g), "막대": bar_solid(b)}
            touch |= {(p_, q_) for p_, q_ in (("원판", "지레"), ("원판", "막대"), ("지레", "막대")) if float(m0[p_].min_gap(m0[q_], 1.0)) < 0.02}     # 밀지는 않아도 맞닿아 서 있는 쌍
            n_pose += 1

            def pose(nm, ax, s_, dd, back=False):
                if nm == "원판":
                    return _tilt(disk_solid(phi + (BACK_D if back else 0.0), 0, 0, dd * sd), (*O, (DB + OJ_TIP) / 2), ax, s_ * td * 0.99)
                if nm == "지레":
                    return _tilt(lever_solid(g + (BACK_L if back else 0.0), 0, 0, -dd * sl), (*P, (LHB + PJ_TIP) / 2), ax, -s_ * tl * 0.99)
                return _tilt(bar_solid(b - (BACK_B if back else 0.0), 0.0, dd * sb), (0.0, YB, (BB + RIMF) / 2), 0.0, -s_ * tb * 0.99)
            for ax in (0.0, 45.0, 90.0, 135.0):
                for s_ in (1, -1):
                    for dd in (1, -1):
                        nm = ["원판", "지레", "막대"]
                        mv = {q: pose(q, ax, s_, dd) for q in nm}
                        for i, a in enumerate(nm):
                            for q in nm[i + 1:]:
                                if (a, q) in touch or (q, a) in touch:      # 밀고 있는 쌍: 원판은 되돌려, 막대는 팔에서 물려 놓고 잼
                                    v = _vol(pose("원판", ax, s_, dd, True), mv[q]) if a == "원판" else _vol(mv[a], pose("막대", ax, s_, dd, True))
                                    n_touch += 1
                                else:
                                    v = _vol(mv[a], mv[q])
                                n += 1
                                if v > worst:
                                    worst, wh = v, f"{_wa(a)} {q}({phi % 360:.0f}도)"
                            for q in sn:
                                rest_ = a == "지레" and q == "받침틀" and g <= REST + 0.1     # 멈춤 기둥에 얹힌 지레
                                v = _vol(pose("지레", ax, s_, dd, True) if rest_ else mv[a], st[q])
                                n_touch += rest_
                                n += 1
                                if v > worst:
                                    worst, wh = v, f"{_wa(a)} {q}({phi % 360:.0f}도)"
    eng = min(LF, STF) - LB
    rows.append(K.row("굴대 구멍 틈만큼 기울고 앞뒤로도 끝까지 밀려도 이웃에 안 닿음(입체를 네 방향 양쪽으로 기울이고, 막대는 앞뒤로 기울여 잼. 서로 미는 쌍도 빼지 않고 미는 쪽만 원판 1.5도·막대 0.3 mm, 멈춤 기둥에 얹힌 지레는 0.5도 물려 잼)", worst < 0.01 and n_touch > 100,
                      f"{n_pose}자세 {n}쌍(닿아 있는 쌍 {n_touch}), 가장 큰 겹침 {worst:.4f} 세제곱 mm {wh}. 기울기 원판 {td:.2f}도(구멍 길이 {OJ_TIP - DB:.1f}), 지레 {tl:.2f}도({PJ_TIP - LHB:.1f}), 막대 {tb:.2f}도. 스터드가 지레·돌출부와 앞뒤로 겹치는 두께 {eng:g}·{BT:g} mm"))
    # 앞뒤 쌓기
    fr = {k: SK_LEN[k] - SK_BACK for k in SK_LEN}
    out_ = {k: fr[k] - D_RING[k] - RING_T for k in fr}
    rows.append(K.row("앞뒤 쌓기: 뒤에서 앞으로 받침틀, 원판, 막대와 돌출부, 지레(원본과 같은 차례). 스터드는 막대 층과 지레 층을 모두 꿰고, 꼬치는 고리 앞으로 4 mm 넘게 나오며 뒤판 앞 60 mm 안",
                      DF < BB and BF < LB and STF > LF and min(out_.values()) >= 4.0 and max(max(fr.values()), H_TIP) <= 60.0 and K.RING_OD / 2 - LIP_HOLE / 2 >= 1.5 and K.RING_OD / 2 - SLOT_R >= 1.5,
                      f"받침틀 0~{PT:g}, 원판 {DB:.1f}~{DF:.1f}(허브 ~{DH_TOP:g}), 막대 {BB:.1f}~{BF:.1f}(홈 둘레 ~{RIMF:.1f}), 지레 {LB:.1f}~{LF:.1f}, 스터드 끝 {STF:.1f}. 꼬치 앞끝 " + ", ".join(f"{k_} {v:g}" for k_, v in zip(("원판", "지레", "안내"), (fr['O'], fr['P'], fr['GL'])))
                      + f", 손잡이 {H_TIP:.1f}. 고리 앞으로 나온 길이 {min(out_.values()):.1f}~{max(out_.values()):.1f}"))
    return rows


def rows_hand():
    rows = []
    st = statics()
    best, who, low = 1e9, "", 1e9
    for fall in (True, False):
        tr, _ = track(fall)
        for k in range(0, len(tr), 20):
            phi, b, g, _h = tr[k]
            x, y = _pt(O, RS, phi)
            fz = mf.Manifold.cylinder(FINGER_LEN, FINGER_D / 2, FINGER_D / 2, 48).translate((x, y, H_TIP - FINGER_LEN))
            mv = movers(phi, b, g)
            low = min(low, y - FINGER_D / 2 - K.BASE_TOP)
            for nm, m in [(q, mv[q]) for q in ("원판", "막대", "지레")] + list(st.items()):
                d = float(fz.min_gap(m, 30.0))
                if d < best:
                    best, who = d, f"{nm} {phi % 360:.0f}도"
    rows.append(K.row("손잡이: 축에서 18 mm 이상, 구멍에 8 mm 이상 물림, 꼬치 끝은 뒤판 앞 60 mm 안, 손가락(지름 16 mm 원기둥이 꼬치 끝 15 mm 를 감쌈)이 도는 내내 원판·막대·지레·받침틀·꼬치·고리·뒤판·바닥판에서 13.2 mm 이상",
                      RS >= 18 and STF - H_D0 >= 8 and H_TIP <= 60 and best >= FINGER_GAP and low >= FINGER_GAP,
                      f"축에서 {RS:g} mm, {STF - H_D0:.1f} mm 물림, 꼬치 끝 {H_TIP:.1f}, 가장 가까운 것 {who} {best:.2f} mm, 바닥판 위 {low:.1f} mm"))
    pn = pinch()
    cl = [r for r in pn if r["kind"] == "닫힘"]
    lim = 140.0 / 4 / 1.1
    wr = max(cl, key=lambda r: r["f12"])
    rows.append(K.row("손가락 끼임(지름 16 mm 손가락, 손 10 뉴턴, 앞에서 본 두 부품 사이 거리를 2도마다): 손가락이 들어갈 만큼 벌어졌다 닫히는 틈마다, 손가락이 4분의 1 눌린 자리(틈 12 mm)에서 누르는 힘이 31.8 뉴턴(아파지기 시작하는 힘 140 의 4분의 1 을 1.1 로 나눔) 아래",
                      wr["f12"] < lim, f"닫히는 틈 {len(cl)}곳, 가장 센 곳 {wr['a']}·{wr['b']} {wr['f12']:.1f} 뉴턴. " + ", ".join(f"{r['a']}·{r['b']} {r['f12']:.0f}" for r in sorted(cl, key=lambda r: -r["f12"])[:6])))
    # 조립 길
    phi, b, g = POSE_ASM
    mv = movers(phi, b, g)
    placed, q = {"뒤판": st["뒤판"], "바닥판": st["바닥판"]}, {}
    seq = [("받침틀", st["받침틀"]), (f"{O_H} 꼬치", None), (f"{P_H} 꼬치", None), (f"{GL_H} 꼬치", None), (f"{GR_H} 꼬치", None), ("원판", mv["원판"]), (f"{O_H} 고리", None), ("막대", mv["막대"]), (f"{GL_H} 고리", None), (f"{GR_H} 고리", None),
           ("지레", mv["지레"]), (f"{P_H} 고리", None), ("손잡이 꼬치", mv["손잡이 꼬치"])]
    for nm, m in seq:
        m = st[nm] if m is None else m
        q[nm] = max(_vol(m.translate((0, 0, dz)), o) for dz in (50.0, 35.0, 25.0, 18.0, 12.0, 8.0, 5.0, 3.0, 1.5, 0.5, 0.0) for k_, o in placed.items() if not (nm.endswith("꼬치") and k_ == "뒤판"))
        placed[nm] = m
    rows.append(K.row("조립 순서가 입체 경로로 됨(무대를 눕히고 모두 앞에서 곧게 끼움): 받침틀, 꼬치 넷, 원판과 고리, 막대와 고리 둘, 지레와 고리, 손잡이", max(q.values()) < 0.01,
                      f"경로를 따라 겹친 부피 가장 큼 {max(q.values()):.4f} 세제곱 mm"))
    return rows


def rows_print():
    rows = []
    plans = {"받침틀": base_plan(), "받침틀 등뼈": rib_plan(), "원판": disk_plan().difference(circ(BORE / 2)), "막대": bar_plan(), "막대 홈 둘레": rim_plan(), "지레": lever_plan().difference(circ(BORE / 2))}
    thin = {k: K.D.thin_area(v, 2.0) for k, v in plans.items()}
    mw = {k: K.min_wall(v) for k, v in plans.items()}
    wl = {"받침틀 판": PT, "굴대 벽": (JD - K.FIT_D) / 2, "원판 두께": DT, "허브 벽": HUB_R - BORE / 2, "손잡이 스터드 벽": R_ST - K.FIT_D / 2, "막대 두께": BT, "막대 홈 위아래": BAR_H / 2 - SLOT_R, "막대 홈 끝": END_W, "지레 두께": LT, "지레 앞 막음": LIP, "멈춤 벽": WALL_Y[1] - WALL_Y[0],
          "안내 자리 벽": 8.0 - K.FIT_D / 2, "손잡이 구멍 바닥": H_D0 - DB}
    rows.append(K.row("살 두께 2 mm 이상", min(wl.values()) >= 2.0 and max(thin.values()) < 0.5 and min(mw.values()) >= 2.0,
                      ", ".join(f"{k} {v:.2f}" for k, v in wl.items()) + " mm. 평면에서 가장 얇은 살 " + ", ".join(f"{k} {v:.1f}" for k, v in mw.items())))
    ok, tx = True, []
    for p_ in PARTS:
        m = p_["make"]()
        bb = m.bounding_box()
        w = _watertight(m)
        sz = max(bb[3] - bb[0], bb[4] - bb[1])
        ok = ok and w and sz <= K.BED - 6 and abs(bb[2]) < 1e-6
        tx.append(f"{p_['label'].split('(')[0]} {'예' if w else '아니오'}({sz:.0f} mm)")
    rows.append(K.row("STL 이 물샐틈없음(저장했다 다시 읽어 봄), 256 mm 출력판 안, 바닥 높이 0", ok, ", ".join(tx)))
    br = {p_["label"].split("(")[0]: bridge_span(p_["make"]) for p_ in PARTS}
    rows.append(K.row("받침 없이 뽑힘: 층마다 아래 층 밖으로 나온 부분의 폭이 2 mm 아래(입체를 0.4 mm 마다 잘라 잼. 공중에 걸친 다리 없음)", all(v[0] < 2.0 for v in br.values()),
                      ", ".join(f"{k} {v[0]:.1f}" for k, v in br.items()) + " mm"))
    tot = {}
    for s_ in SKEWERS:
        tot[s_["len"]] = tot.get(s_["len"], 0) + s_["count"]
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상, 자르기 글의 길이·개수가 표와 같음, 뒤판 뒤로 2 mm 나옴", all(k % 5 == 0 and k >= 15 for k in tot) and all(f"{k} mm {v}개" in GUIDE["steps"][0] for k, v in tot.items()),
                      ", ".join(f"{k} mm {v}개" for k, v in sorted(tot.items())) + f", 얇은 고리 {RINGS[2]}개"))
    return rows


def check():
    rows = rows_motion() + rows_force() + rows_solid() + rows_hand() + rows_print()
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [r_[0] + " " + r_[2] for r_ in rows]
    bad = [s for s in ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "e-", "MPa") if any(s in t for t in texts)]
    rows.append(K.row("학생 글(검사 글 포함)에 화살표·곱셈·지름 기호·퍼센트 같은 기호가 없음", not bad, "없음" if not bad else f"있음: {bad}"))
    return rows


# ═════════════════ 자세·숫자 ═════════════════
def _pose_at(phi, fall=True):
    tr, _ = track(fall)
    r = min(tr, key=lambda q: abs(((q[0] - phi + 180) % 360) - 180))
    return r[0] % 360, r[1], r[2]


POSE_ASM = _pose_at(80.0)          # 막대가 가운데쯤, 지레는 쉼, 손잡이 스터드가 맨 위 돌출부 왼쪽 옆에 있는 자리
POSE_FIG = _pose_at(98.0)          # 판화처럼 위 스터드가 돌출부를 막 밀기 시작한 자리
_PH = bar_phases(track(True)[0])
_i = next(i for i, p_ in enumerate(_PH) if p_[0] == 1)
PH_R, PH_RR, PH_L, PH_LR = (_PH[(_i + j) % len(_PH)][1] for j in range(4))    # 오른쪽으로 감, 오른쪽 끝에서 쉼, 왼쪽으로 감, 왼쪽 끝에서 쉼(도)
_REV = [r[1] for r in reverse_cases() if r[1] is not None]
LOCK_MIN = min(v[0] for f_ in (True, False) for v in lock_scan(f_).values())

CUT = f"꼬치를 {SK_LEN['O']} mm 1개, {SK_LEN['P']} mm 4개로 잘라요."
GUIDE = dict(
    principle="원판 앞에는 스터드(면에서 솟은 짧은 기둥)가 둘 있어요. 손잡이를 시계 방향으로 돌리면, 위를 지나는 스터드가 가로 막대 아래로 내민 돌출부를 밀어 막대를 오른쪽으로 보내요. "
              "그다음 왼쪽 옆을 올라오는 스터드가 꺾인 지레(한 점에서 도는, ㄱ자처럼 꺾인 막대. 벨 크랭크라고도 해요)의 아래팔을 들어 올려요. 그러면 윗팔이 막대에 솟은 막대 스터드를 왼쪽으로 밀어 막대를 되돌려 보내요. "
              f"스터드가 둘이라 원판이 한 바퀴 도는 동안 막대는 {STROKE:.0f} mm 를 두 번 오가요. 도는 움직임이 곧게 오가는 움직임으로 바뀌는 거예요.",
    steps=[
        CUT + " 자른 끝은 사포로 매끈하게 다듬어요. 무대는 뒤로 눕혀 뒤판이 위를 보게 놓아요.",
        f"받침틀의 평평한 뒷면을 뒤판에 대고, 굵은 굴대(부품이 끼워져 도는 기둥) 둘을 {P_H}·{O_H} 구멍에, 위쪽 두 구멍을 {GL_H}·{GR_H} 구멍에 맞춰요. {SK_LEN['O']} mm 꼬치는 {O_H}, {SK_LEN['P']} mm 꼬치 셋은 {P_H}·{GL_H}·{GR_H} 에 꼭 끼워요.",
        f"원판을 스터드가 앞으로 오게 들고 {O_H} 굴대에 끼워요. 얇은 고리 하나를 꼬치에 끼워 허브(가운데 긴 통) 앞에 종이 두세 장 틈을 두고 멈춰요. 원판이 가볍게 돌아야 해요.",
        f"원판을 돌려 구멍이 있는 스터드를 맨 위에 둬요. 가로 막대를 막대 스터드가 앞으로, 돌출부가 아래로 오게 들고, 긴 홈 둘을 {GL_H}·{GR_H} 꼬치에 끼워요. 돌출부는 맨 위 스터드의 오른쪽 옆, 받침틀에 솟은 두 멈춤 벽 사이에 와야 해요.",
        "얇은 고리 둘을 두 안내 꼬치에 하나씩 끼워, 막대 앞에 종이 두세 장 틈을 두고 멈춰요. 막대가 좌우로 가볍게 미끄러져야 해요.",
        f"꺾인 지레를 긴 통이 뒤로 가게 들고 {P_H} 굴대에 끼워요. 윗팔 끝은 막대 스터드 오른쪽에 오고, 아래팔은 멈춤 기둥(받침틀에 솟은 짧은 기둥) 위에 얹혀요. 남은 얇은 고리를 {P_H} 꼬치에 끼워 종이 두세 장 틈을 두고 멈춰요.",
        f"{H_LEN} mm 꼬치를 구멍이 있는 원판 스터드에 끝까지 꽂아요. 이 꼬치가 손잡이예요.",
        "무대를 세우고 손잡이를 시계 방향으로 천천히(한 바퀴에 2초쯤) 돌려요. 막대가 오른쪽으로 갔다가 잠깐 쉬고, 지레에 밀려 왼쪽으로 돌아와요. 거꾸로 돌리면 걸려서 멈추니 세게 돌리지 말아요.",
    ],
    ask=["원판을 한 바퀴 돌리는 동안 막대는 몇 번 오가나요? 스터드가 하나뿐이라면 몇 번 오갈까요?",
         "막대가 오른쪽 끝에서 쉬는 동안 두 스터드는 각각 어디를 지나고 있나요? 막대를 왼쪽으로 되돌리는 힘은 어떤 부품을 차례로 지나가나요?"],
    simplify=[
        f"원판 반지름, 스터드가 도는 반지름 {RS:g} mm, 돌출부 폭, 막대의 위아래 폭, 막대가 오가는 거리 {STROKE:g} mm, 두 팔 길이의 비는 3D 모델과 같아요. 지레 축은 구멍 자리에 맞추려고 원판 축과 같은 높이, {_dOP:g} mm 왼쪽으로 옮겼고(모델 {math.dist(M_O, M_P):.0f} mm), 그래서 두 팔은 모델의 0.95배예요. 막대도 구멍 자리에 맞추려고 모델보다 {62 - (YB - O[1]):g} mm 낮은 곳을 지나요.",
        f"스터드는 모델(반지름 3.75 mm)보다 굵은 {R_ST:g} mm 예요. 세워서 뽑는 기둥은 옆으로 미는 힘에 약하고, 하나에는 손잡이 꼬치를 꽂을 구멍도 내야 해서예요. 손잡이는 책과 모델에 없어요.",
        f"돌출부를 모델보다 {38.5 - RECT_DY:g} mm 더 내렸어요. 모델 치수대로면 스터드가 돌출부의 아래 모서리만 스치듯 밀어요. 더 내리면 스터드가 곧은 옆면을 똑바로 밀어요. 책 그림의 돌출부는 이보다 더 길어요.",
        f"두 팔 사이의 각을 모델(51도)보다 넓은 {DEL:.0f}도로 했어요. 윗팔 끝이 받침점 바로 위 근처에서 움직여야 막대를 위로 밀어 올리지 않고 옆으로 밀거든요. 이렇게 하니 마찰 계수(얼마나 안 미끄러지는지 나타내는 수)가 {math.floor(LOCK_MIN * 100) / 100} 정도로 커질 때까지 걸리지 않아요.",
        f"책 그림에는 지레를 제자리로 되돌리는 장치가 없고, 3D 모델도 지레가 저절로 돌아오는 것으로 정해 두었어요. 여기서는 막대가 오른쪽으로 갈 때 막대 스터드가 윗팔을 밀어 지레를 되돌려요. 남은 조금은 지레 무게로 내려와 멈춤 기둥에 얹혀요. 무게로 끝까지 안 내려와도 다음 스터드가 잘 받아 올려요. 멈춤 기둥은 책에 없는 부품이에요.",
        "막대는 책의 둥근 안내 고리 대신, 긴 홈 둘을 뒤판에 세운 꼬치에 끼워 곧게 미끄러지게 했어요. 홈 둘레는 두껍게 해서 지레가 미는 높이까지 꼬치가 받치게 했어요.",
        f"원판을 돌려도 막대가 쉬는 동안이 있어요. 막대가 오른쪽 끝에 닿은 뒤 원판이 약 {PH_RR:.0f}도, 왼쪽 끝에 닿은 뒤 약 {PH_LR:.0f}도 도는 동안은 스터드가 다음 부품까지 가는 중이라 막대가 서 있어요. 고장이 아니에요. 구멍 틈 때문에 이 각은 조금씩 달라져요.",
        f"받침틀에 멈춤 벽 둘을 세웠어요. 책과 모델에 없는 부분이에요. 빨리 돌리면 막대가 밀리던 기세로 조금 더 미끄러지는데, {STOP_GAP:g} mm 더 가면 돌출부 옆면이 멈춤 벽에 닿아 서요. 다음 스터드가 그 자리에서 다시 이어받아요.",
        f"원본처럼 시계 방향으로만 돌아요. 거꾸로 돌리면 {min(_REV):.0f}~{max(_REV):.0f}도쯤 헛돌다가 스터드가 아래팔을 멈춤 기둥에 누르거나 돌출부에 걸려 멈춰요.",
    ],
    note="네 부품 모두 받침(서포트) 없이 뽑혀요. 받침틀·원판·막대는 평평한 뒷면을, 꺾인 지레는 평평한 앞면(가운데 구멍이 작은 쪽)을 바닥에 놓아요. 채움(속을 채우는 비율)은 20퍼센트 이상, 벽 3겹으로 해요. "
         "원판과 지레는 굴대에서 가볍게 돌아야 해요. 빡빡하면 굴대 겉을 사포로 살짝 다듬어요. 스터드 둘레, 돌출부 왼쪽 옆면, 지레 두 끝을 사포로 매끈하게 하면 더 부드러워요. "
         f"1초에 {RPS_HIT:.0f}바퀴보다 빨리 돌리지는 말아요. 막대가 멈춤 벽을 세게 쳐서 부품이 상할 수 있어요.",
)


# ═════════════════ 그림 ═════════════════
C_BASE, C_DISK, C_BAR, C_LEV = ("#d3f0da", "#15803d"), ("#cfe5ff", "#1d4ed8"), ("#fed7aa", "#c2410c"), ("#fde68a", "#a16207")
C_SK, C_RING = ("#d9b47a", "#6b4f2a"), ("#dbe3ec", "#64748b")


def ring2d(h):
    x, y = K.hole(h)
    return circ(K.RING_OD / 2, x, y).difference(circ(K.RING_D / 2, x, y))


def disk2d(phi):
    return affinity.translate(affinity.rotate(disk_plan().difference(circ(LIP_HOLE / 2)), phi, origin=(0, 0)), *O)


def studs2d(phi):
    return [circ(R_ST, *_pt(O, RS, phi)).difference(K.fit_hole(*_pt(O, RS, phi))), circ(R_ST, *_pt(O, RS, phi + 180))]


def lever2d(g):
    return affinity.translate(affinity.rotate(lever_plan().difference(circ(LIP_HOLE / 2)), g, origin=(0, 0)), *P)


def bar2d(b):
    return affinity.translate(bar_plan(), b, 0)


def bstud2d(b):
    return circ(R_BS, BSX + b, YB)


def base2d():
    return base_plan()


def steps_base():
    return [base2d()] + walls2d() + [circ(STOP_R, *STOP_C)]


def draw_motion(f, x0, y0, w, h, angs, bars, levs, marks):
    """막대 자리와 지레 각 그래프(glm 이 짠 함수)"""
    def X(a): return x0 + w * a / 360.0
    def LY(v): return y0 + h * (20.0 - v) / 40.0
    def RY(v): return y0 + h * (40.0 - v) / 50.0
    def pts(vals, Y): return " ".join(f"{X(a):.1f},{Y(v):.1f}" for a, v in zip(angs, vals))
    for a0, a1, t, c in marks:
        f.raw(f'<rect x="{X(a0):.1f}" y="{y0}" width="{X(a1) - X(a0):.1f}" height="{h}" fill="{c}" fill-opacity="0.15"/>')
        f.text((X(a0) + X(a1)) / 2, y0 + 14, t, "s", "middle", px=True)
    for a in range(0, 361, 60):
        f.raw(f'<line x1="{X(a):.1f}" y1="{y0}" x2="{X(a):.1f}" y2="{y0 + h}" stroke="#e2e8f0"/>')
        f.text(X(a), y0 + h + 16, str(a), "s", "middle", px=True)
    f.raw(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="none" stroke="#94a3b8"/>')
    for v in range(-20, 21, 10):
        f.text(x0 - 8, LY(v) + 4, str(v), "s", "end", px=True)
    for v in range(-10, 41, 10):
        f.text(x0 + w + 8, RY(v) + 4, str(v), "s", "start", px=True)
    f.raw(f'<polyline points="{pts(bars, LY)}" fill="none" stroke="#c2410c" stroke-width="2.4"/>')
    f.raw(f'<polyline points="{pts(levs, RY)}" fill="none" stroke="#a16207" stroke-width="1.8" stroke-dasharray="5 3"/>')
    ly = y0 - 12
    f.raw(f'<line x1="{x0}" y1="{ly}" x2="{x0 + 22}" y2="{ly}" stroke="#c2410c" stroke-width="2.4"/>')
    f.text(x0 + 28, ly + 4, "막대 자리(mm, 왼쪽 눈금, 오른쪽으로 가면 위)", "s", "start", px=True)
    lx = x0 + 400
    f.raw(f'<line x1="{lx}" y1="{ly}" x2="{lx + 22}" y2="{ly}" stroke="#a16207" stroke-width="1.8" stroke-dasharray="5 3"/>')
    f.text(lx + 28, ly + 4, "지레 아래팔 각(도, 오른쪽 눈금)", "s", "start", px=True)
    f.text(x0 + w / 2, y0 + h + 34, "원판이 시계 방향으로 돈 각(도, 위 그림 자세가 0)", "s", "middle", px=True)


def _draw_front(f, phi, b, g):
    f.path(base2d(), C_BASE[0], C_BASE[1], 1.0, 0.95)
    f.path(circ(STOP_R, *STOP_C), "#86efac", C_BASE[1], 1.1)
    for w in walls2d():
        f.path(w, "#86efac", C_BASE[1], 1.1)
    f.path(disk2d(phi), C_DISK[0], C_DISK[1], 1.1, 0.92)
    f.path(circ(HUB_R, *O).difference(circ(LIP_HOLE / 2, *O)), "#bfdbfe", C_DISK[1], 0.9)
    f.path(bar2d(b), C_BAR[0], C_BAR[1], 1.2, 0.95)
    f.path(lever2d(g), C_LEV[0], C_LEV[1], 1.2, 0.95)
    for s_ in studs2d(phi):
        f.path(s_, "#60a5fa", C_DISK[1], 1.2)
    f.path(bstud2d(b), "#fb923c", C_BAR[1], 1.2)
    for h in (O_H, P_H, GL_H, GR_H):
        f.path(ring2d(h), C_RING[0], C_RING[1], 0.9)
    hx, hy = _pt(O, RS, phi)
    f.path(circ(K.SKEWER_D / 2, hx, hy), "#c8a165", "#6b4f2a", 1.0)


def draw():
    f = K.Fig(1000, 1000)
    sc = 3.75
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.at(500, 66 + 158.0 * sc, sc)
    f.board(cols=("A", "U"), rows=(2, 14))
    f.path(box(-111.0, YB - 4.0, -108.5, YB + 4.0), "#ffffff", "none", 0)     # 막대에 반쯤 가리는 줄 번호는 지우고 막대 왼쪽에 다시 적음
    phi, b, g = POSE_FIG
    for e in (-STROKE / 2, STROKE / 2):
        f.path(affinity.translate(bar_plan(), e, 0), "none", "#c2410c", 0.7, 0.8, "4 3")
    _draw_front(f, phi, b, g)
    f.text(BAR_X0 - 19.0, YB - 1.2, "13", "s")          # 막대에 가린 줄 번호를 막대 왼쪽에 다시 적음
    for h, dy in ((O_H, -10.5), (P_H, -10.0), (GL_H, 8.5), (GR_H, 8.5)):
        f.skewer_end(*K.hole(h), name=h, dy=dy)
    f.arc_arrow(*O, 25.0, 60, -30)
    f.text(O[0] + 14.0, O[1] - 19.0, "시계 방향", "s")
    s0, s1 = _pt(O, RS, phi), _pt(O, RS, phi + 180)
    f.label(s0[0], s0[1] - 3.0, 14, 100, "미는 스터드와 손잡이", "end")
    f.label(RFX + RECT_W + b, 119.0, 78, 108, "돌출부", "start")
    f.label(s1[0], s1[1] - 2.0, 76, 38, "다음 스터드", "start")
    tl, tu = pads(g, P)
    f.label(tl[0] + 2.0, tl[1] - 3.0, 4, 44, "아래팔 끝", "end")
    f.label(tu[0] + 2.0, tu[1] - 4.0, 0, 122, "윗팔 끝", "start")
    f.label(BSX + b, YB + 3.0, -62, 151, "막대 스터드", "middle")
    f.label(-72.0 + b, YB - 5.0, -96, 118, "긴 홈과 안내 꼬치", "middle")
    f.label(STOP_C[0], STOP_C[1] - 2.0, -36, 52, "멈춤 기둥", "end")
    f.label(sum(WALL_L) / 2, sum(WALL_Y) / 2, 0, 111, "멈춤 벽", "start")
    f.label(P[0] - 10.0, P[1] + 4.0, -66, 98, "꺾인 지레", "end")
    f.line(10.0 - STROKE / 2, 151.5, 10.0 + STROKE / 2, 151.5, "dim", True, True)
    f.text(10.0, 153.5, f"막대가 오가는 거리 {STROKE:g} mm", "s")
    # 옆에서 자른 모습
    y2 = 66 + (158.0 - 22.0) * sc + 30
    f.text(20, y2, "원판 축과 지레 축 높이에서 가로로 자른 모습(아래가 뒤판, 위가 앞). 스터드는 왼쪽·오른쪽에 있는 자세", "t", "start", px=True)
    s2 = 3.75
    f.at(500, y2 + 14 + 57.0 * s2, s2)
    f.path(box(-110.0, -K.BOARD_T, 110.0, 0.0), "#e8d3b0", "#9a7b4f", 1.0)
    tr0 = _pose_at(0.0)

    def cut(m):
        return K.D.man_slice(m.translate((0, -O[1] - 0.05, 0)).rotate((-90.0, 0.0, 0.0)), 0.0)
    for m, c in ((base_solid(), C_BASE), (disk_solid(tr0[0]), C_DISK), (lever_solid(REST), C_LEV)):
        f.path(cut(m), c[0], c[1], 1.0, 0.95)
    for m in list(skewers().values()) + [handle_solid(0.0)]:
        q = cut(m)
        if not q.is_empty:
            f.path(q, C_SK[0], C_SK[1], 0.9)
    for m in rings().values():
        q = cut(m)
        if not q.is_empty:
            f.path(q, C_RING[0], C_RING[1], 0.9)
    f.path(box(RFX + tr0[1], BB, RFX + RECT_W + tr0[1], BF), "none", C_BAR[1], 1.2, 1.0, "5 3")
    f.label(RFX + tr0[1] + 17.0, BF - 1.0, 64, 42, "돌출부(더 위쪽)", "middle", "s")
    f.label(O[0] + RS, 50.0, 88, 50, "손잡이 꼬치", "start", "s")
    f.label(-30.0, LF - 1.0, -24, 38, "지레 아래팔", "middle", "s")
    f.label(O[0] - RS + 3.0, STF - 1.0, 6, 46, "스터드", "middle", "s")
    f.label(P[0] - 13.0, PT - 1.5, -72, 12, "받침틀", "end", "s")
    f.label(O[0] - 8.0, DH_TOP - 2.0, 34, 46, "원판 허브", "middle", "s")
    # 그래프
    y3 = y2 + 14 + 57.0 * s2 + 80
    tr, _ = track(True)
    k0 = min(range(len(tr)), key=lambda k: abs(((tr[k][0] - phi + 180) % 360) - 180))
    rr = [tr[(k0 + i) % len(tr)] for i in range(len(tr))] + [tr[k0]]
    angs = [360.0 * i / len(tr) for i in range(len(tr) + 1)]
    marks = []
    i = 0
    v = [rr[j + 1][1] - rr[j][1] for j in range(len(tr))]
    while i < len(v):
        s_ = 1 if v[i] > 1e-4 else (-1 if v[i] < -1e-4 else 0)
        j = i
        while j < len(v) and (1 if v[j] > 1e-4 else (-1 if v[j] < -1e-4 else 0)) == s_:
            j += 1
        if s_ and j - i > 20:
            marks.append((angs[i], angs[j], "스터드가 밂" if s_ > 0 else "지레가 밂", "#fb923c" if s_ > 0 else "#facc15"))
        i = j
    draw_motion(f, 60, y3, 880, 150, angs, [r[1] for r in rr], [r[2] for r in rr], marks)
    yn = y3 + 150 + 62
    K.notes(f, yn, [
        "초록 = 받침틀(굴대 둘·멈춤 기둥·멈춤 벽 둘 한 몸), 파랑 = 원판과 스터드 둘, 주황 = 가로 막대와 돌출부·막대 스터드, 노랑 = 꺾인 지레, 회색 고리 = 멈춤 고리, 갈색 = 꼬치.",
        f"꼬치 자리(파란 글자): 원판 축 {O_H}, 지레 축 {P_H}, 막대 안내 {GL_H}·{GR_H}. 점선 주황 = 막대가 왼쪽 끝·오른쪽 끝에 간 자리.",
        "그림은 책의 그림처럼 위 스터드가 돌출부를 막 밀기 시작한 자세예요. 시계 방향으로만 돌려요. 그래프의 지레 각은 지레가 제 무게로 내려올 때예요.",
    ], x=20)
    f.h = yn + 3 * 18 + 14
    return [f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림"), draw_parts(), draw_steps()]


def draw_parts():
    f = K.Fig(1000, 860)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(모두 {len(PARTS)}개)와 꼬치 자르기 표", "h", "start", px=True)

    def put(g, x, y, s, col, extra=()):
        c = g.bounds
        cx, cy = (c[0] + c[2]) / 2, (c[1] + c[3]) / 2
        f.at(x - cx * s, y + cy * s, s)
        f.path(g, col[0], col[1], 1.1)
        for e, fl in extra:
            f.path(e, fl, col[1], 1.0)
        return c
    f.text(20, 62, "① 받침틀 1개 (뒷면이 바닥, 굴대 둘이 위)", "t", "start", px=True)
    c = put(base_plan(), 245, 200, 2.4, C_BASE, [(circ(JD / 2, *P).difference(K.fit_hole(*P)), "#86efac"), (circ(JD / 2, *O).difference(K.fit_hole(*O)), "#86efac"), (circ(STOP_R, *STOP_C), "#86efac")] + [(w, "#86efac") for w in walls2d()])
    f.label(sum(WALL_L) / 2, WALL_Y[0] + 1.0, 0, 108, "멈춤 벽 둘", "middle", "s")
    f.dimension(P[0], c[1] - 5, O[0], c[1] - 5, f"두 굴대 사이 {_dOP:g}", (0, 14))
    f.text(245, 354, f"판 두께 {PT:g}, 굴대 지름 {JD:g}, 원판 굴대 높이 {OJ_TIP:g}, 지레 굴대 높이 {PJ_TIP:.1f}, 멈춤 벽 높이 {WALL_TOP:.1f} mm", "s", px=True)
    f.text(560, 62, "② 원판 1개 (뒷면이 바닥, 스터드가 위)", "t", "start", px=True)
    c = put(disk_plan().difference(circ(BORE / 2)), 740, 200, 2.5, C_DISK, [(circ(R_ST, RS, 0).difference(K.fit_hole(RS, 0)), "#60a5fa"), (circ(R_ST, -RS, 0), "#60a5fa"), (circ(HUB_R).difference(circ(BORE / 2)), "#bfdbfe")])
    f.dimension(-RS, -RD - 4, 0, -RD - 4, f"{RS:g}", (0, 14))
    f.label(RS, 3.0, 50, 30, "손잡이 구멍", "start", "s")
    f.text(740, 354, f"지름 {2 * RD:g}, 두께 {DT:g}, 스터드 지름 {2 * R_ST:g}, 구멍 지름 {BORE:g} mm", "s", px=True)
    f.text(20, 400, "③ 가로 막대 1개 (뒷면이 바닥, 막대 스터드가 위)", "t", "start", px=True)
    c = put(bar_plan(), 285, 460, 2.35, C_BAR, [(rim_plan(), "#fdba74"), (circ(R_BS, BSX, YB), "#fb923c")])
    f.dimension(BAR_X0, c[1] - 3, BAR_X1, c[1] - 3, f"{BAR_X1 - BAR_X0:.0f}", (0, 14))
    f.text(285, 542, f"두께 {BT:g}(홈 둘레 {RIMF - BB:.1f}), 돌출부 폭 {RECT_W:g}, 막대 스터드 지름 {2 * R_BS:g} mm", "s", px=True)
    f.text(560, 400, "④ 꺾인 지레 1개 (앞면이 바닥, 통이 위라서 좌우가 뒤집혀 보임)", "t", "start", px=True)
    put(affinity.scale(lever_plan().difference(circ(BORE / 2)), -1, 1, origin=(0, 0)), 740, 500, 2.4, C_LEV, [(circ(HUB_R).difference(circ(BORE / 2)), "#fcd34d")])
    f.label(-L2 / 2 - 8, 0.0, -40, 26, f"아래팔 {L2:g}", "end", "s")
    up = _pt((0, 0), L1 * 0.6, DEL)
    f.label(-up[0], up[1], -40, 44, f"윗팔 {L1:g}", "end", "s")
    f.text(740, 612, f"팔 두께 {LT:g}, 통 길이 {LF - LHB:.1f}, 두 팔 사이 {DEL:.0f}도", "s", px=True)
    y0 = 600
    f.text(20, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 32 + 44 * i
        f.text(28, yy, f"{sk['len']} mm {sk['count']}개: " + (f"{', '.join(sk['at'])} 구멍" if sk["at"] else "원판 스터드의 구멍"), "t", "start", px=True)
        f.text(28, yy + 18, sk["use"], "s", "start", px=True)
    f.text(560, 660, f"멈춤 고리 얇은 것(2 mm): {RINGS[2]}개", "t", "start", px=True)
    f.text(560, 684, "두꺼운 고리와 더 살 것은 없어요.", "t", "start", px=True)
    f.text(560, 708, f"모두 256 mm 출력판 안에 들어가요(가장 큰 것은 막대 {BAR_X1 - BAR_X0:.0f} mm).", "s", "start", px=True)
    f.h = y0 + 32 + 44 * len(SKEWERS) + 14
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    phi, b, g = POSE_ASM
    bs = steps_base()
    dk, br, lv = disk2d(phi), bar2d(b), lever2d(g)
    ds = studs2d(phi)
    hx, hy = _pt(O, RS, phi)
    hand = circ(K.SKEWER_D / 2 + 0.4, hx, hy)
    al = [O_H, P_H, GL_H, GR_H]
    ttl = "옆모습(왼쪽 뒤판, 오른쪽 앞)"
    b0 = [("뒤판", K.BOARD_T, "board"), ("받침틀", PT, "old")]
    steps = [
        dict(cap=CUT + " 무대는 뒤로 눕혀요.", text=[(0.0, 90.0, "뒤판이 위를 봐요")]),
        dict(cap=f"받침틀을 대고 {O_H} 에 {SK_LEN['O']} mm, {P_H}·{GL_H}·{GR_H} 에 {SK_LEN['P']} mm 꼬치를 꼭 끼워요.", new=bs, sk=al),
        dict(cap=f"원판을 스터드가 앞으로 오게 {O_H} 굴대에 끼우고 얇은 고리로 멈춰요.", new=[dk] + ds + [ring2d(O_H)], old=bs, sk_old=al,
             stack=b0 + [("", DB - PT, "gap"), ("원판과 허브", DH_TOP - DB, "new"), ("고리", RING_T, "ring")], stack_title=ttl),
        dict(cap=f"구멍 있는 스터드를 맨 위에 두고, 막대의 긴 홈 둘을 {GL_H}·{GR_H} 꼬치에 끼워요. 돌출부는 그 스터드 오른쪽이에요.", new=[br, bstud2d(b)], old=bs + [dk] + ds, sk_old=al),
        dict(cap="얇은 고리 둘을 안내 꼬치에 끼워요. 막대가 가볍게 미끄러져야 해요.", new=[ring2d(GL_H), ring2d(GR_H)], old=bs + [dk] + ds + [br, bstud2d(b)], sk_old=al,
             stack=b0 + [("받침 자리", GB_TOP - PT, "old"), ("막대 홈 둘레", RIMF - BB, "old"), ("고리", RING_T, "ring")], stack_title=ttl),
        dict(cap=f"꺾인 지레를 긴 통이 뒤로 가게 {P_H} 굴대에 끼우고 얇은 고리로 멈춰요. 윗팔 끝은 막대 스터드 오른쪽이에요.", new=[lv, ring2d(P_H)], old=bs + [dk] + ds + [br, bstud2d(b), ring2d(GL_H), ring2d(GR_H)], sk_old=al,
             stack=b0 + [("지레 통", LB - PT, "new"), ("지레 팔", LT, "new"), ("고리", RING_T, "ring")], stack_title=ttl),
        dict(cap=f"{H_LEN} mm 꼬치를 구멍 있는 스터드에 끝까지 꽂아요. 손잡이예요.", new=[hand], old=bs + [dk] + ds + [br, bstud2d(b), lv] + [ring2d(h) for h in al], sk_old=al),
        dict(cap="무대를 세우고 시계 방향으로 천천히 돌려요. 막대가 오갔다 쉬었다 해요.", old=bs + [dk] + ds + [br, bstud2d(b), lv, hand] + [ring2d(h) for h in al], sk_old=al,
             spin=[(O[0], O[1], 26.0, 60, -40)], arrows=[(-14.0, 152.5, 14.0, 152.5), (14.0, 159.0, -14.0, 159.0)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps, cols=("A", "U"), rows=(2, 15), turn=0, per_row=3, pw=340,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def steps3d():
    phi, b, g = POSE_ASM
    S = GUIDE["steps"]
    sk, rg, mv = skewers(), rings(), movers(phi, b, g)
    skd = lambda k, h: dict(kind="skewer", len=SK_LEN[k], at=h, solid=sk[f"{h} 꼬치"])   # noqa: E731
    rgd = lambda h: dict(kind="ring", t=2, solid=rg[f"{h} 고리"])   # noqa: E731
    return dict(
        turn=0,
        view=dict(az=-28, el=20, zoom=1.12),
        steps=[
            dict(text=S[0], add=[]),
            dict(text=S[1], add=[dict(kind="print", file="153-base.stl", solid=base_solid()), skd("O", O_H), skd("P", P_H), skd("GL", GL_H), skd("GR", GR_H)]),
            dict(text=S[2], add=[dict(kind="print", file="153-disk.stl", solid=mv["원판"]), rgd(O_H)]),
            dict(text=S[3], add=[dict(kind="print", file="153-bar.stl", solid=mv["막대"])]),
            dict(text=S[4], add=[rgd(GL_H), rgd(GR_H)]),
            dict(text=S[5], add=[dict(kind="print", file="153-lever.stl", solid=mv["지레"]), rgd(P_H)]),
            dict(text=S[6], add=[dict(kind="skewer", len=H_LEN, solid=mv["손잡이 꼬치"])]),
            dict(text=S[7], add=[]),
        ])
