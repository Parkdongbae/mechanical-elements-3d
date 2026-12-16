# 094 가변 크랭크 (구멍판·출력만으로) — 같은 축에서 도는 둥근 판 두 장: 뒤판에는 나선 홈, 앞판에는 방사 홈 여섯.
# 두 홈이 만나는 곳에 꿴 크랭크 핀은 두 판을 서로 돌리면 축에서 멀어지거나 가까워져요(크랭크 반지름이 바뀜).
# 따라 만든 3D 모델: src/mm507/models/m094.ts, 키트 src/mm507/kit/k092.ts(K94), 설계표: docs/mm507-sheets/094.md
#
# 모델 값 × 50 mm: 판 반지름 55, 방사 홈 양끝 중심 20·45(로컬 0°·60°…300°), 나선 홈 안쪽 끝 21(로컬 95°)에서 시계 방향으로
#   두 바퀴, 한 바퀴에 11.5 씩 커져 44 까지. 볼트(크랭크 핀)는 앞판 240° 홈에 꽂히고, 판화 자세에서 나선 575° 자리(반지름 39.35).
#   모델 시간표는 큰 반지름 39.35 ↔ 작은 반지름 22.1(두 판을 서로 1.5바퀴 돌림)을 오가요.
# 여기서는:
#   · 축 = K8 꼬치(돌지 않음). 나선 홈 판이 꼬치 둘레를 돌고, 나선 홈 판과 한 몸인 굴대(지름 12)에 방사 홈 판이 얹혀 돌아요
#     (두 판의 중심이 한쪽 0.2 mm 안에서 맞아야 핀이 두 홈에 함께 들어가요).
#   · 크랭크 핀 = 출력 핀(지름 6): 꼬리는 나선 홈 속, 테(지름 10)는 두 판 사이, 몸통은 방사 홈을 지나 앞으로 7 mm 나와요.
#     테가 방사 홈(폭 6.4)보다 넓어 앞으로 못 빠지고, 꼬리는 나선 홈 바닥에 막혀 뒤로 못 가요.
#   · 나선의 기울기가 작아 핀을 반지름 쪽으로 밀어도 판은 안 돌아요(스스로 잠김). 그러나 한 판만 돌리면 다른 판은 끌려오지
#     않고 미끄러져요(check 에서 셈). 그래서 손잡이 꼬치를 방사 홈 판(꼭 끼움)과 나선 홈 판의 잠금 구멍(12개, 30° 마다)에 함께
#     꿰어 두 판을 붙잡아요. 손잡이를 4 mm 당겨 빼면 풀리고, 돌리개로 나선 홈 판을 돌려 반지름을 바꿔요.
#   · 돌리개 = 따로 뽑는 짧은 팔. 나선 홈 판 굴대의 앞쪽 육각에 끼워 핀보다 앞에서 돌아요. 돌리개 꼬치는 축에서 26 mm 라서
#     손잡이 꼬치(52.5 mm)와 손가락 자리가 겹치지 않고, 바닥판·뒤판 가장자리에서도 멀어요(판 가장자리 혹은 손가락 자리가 모자랐음).
#
# 층(뒤판 앞면 = 0, 앞으로 +, mm)
#   뒤 고리(두꺼운 것) 0~4 · 나선 홈 판 4~9(홈 6~9) · 두 판 사이 9~13.5(핀 테·손잡이 돋을) · 방사 홈 판 13.5~19.5(굴대가 꿰뚫음)
#   핀 몸통 끝 26.5 · 돌리개 허브 20~40.5, 팔 27.5~40.5(육각 굴대 ~38.2) · 앞 고리 41~43 · 가운데 꼬치 끝 47
#   손잡이 꼬치 6.2~56.2 · 돌리개 꼬치 32.7~57.7
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 94
NAME = "가변 크랭크"
MODEL = "m094"

# ═════════════════ 자리 ═════════════════
H_C = "K8"
AX, AY = K.hole(H_C)                            # (0, 90)
MODEL_C = K.model_xy(0.0, 1.75)                 # (0, 87.5)

# ═════════════════ 3D 모델 값(× 50) ═════════════════
MODEL_R = 1.1 * K.UNIT                          # 55: 두 판 반지름
SLOT_R0, SLOT_R1 = 0.4 * K.UNIT, 0.9 * K.UNIT   # 20, 45: 방사 홈 양끝 중심
N_SLOT = 6
PIN_SLOT = 4                                    # 240° 홈
R_IN = 0.42 * K.UNIT                            # 21: 나선 안쪽 끝
PITCH = 0.23 * K.UNIT                           # 11.5: 한 바퀴에 커지는 반지름
TURNS = 2
PHI0 = 95.0                                     # 나선 안쪽 끝의 판 로컬 각(도)
S_BIG = PHI0 - 240.0 + 360.0 * TURNS            # 575°: 판화 자세의 나선 자리
S_SMALL = S_BIG - 540.0                         # 35°
R_BIG_M = R_IN + PITCH * S_BIG / 360.0          # 39.35
R_SMALL_M = R_IN + PITCH * S_SMALL / 360.0      # 22.1
MODEL_HALF = 0.0425 * K.UNIT                    # 2.125: 모델의 홈 반폭
MODEL_BOLT_R = 0.038 * K.UNIT                   # 1.9

# ═════════════════ 출력 치수 ═════════════════
R_F = 58.0                                      # 방사 홈 판 반지름(잠금 구멍 둘레 때문에 모델보다 3 mm 큼)
R_S = 58.0                                      # 나선 홈 판 반지름
PIN_D = 6.0                                     # 크랭크 핀 지름(꼬리·몸통)
PIN_R = PIN_D / 2
CH_W = PIN_D + 0.4                              # 두 홈 폭(한쪽 0.2 mm)
FL_R = 5.0                                      # 핀 테 반지름
SPOKE_W = CH_W + 2 * 2.3                        # 방사 홈을 품은 바퀴살 폭 11
WIN_RI, WIN_RO = 16.0, 46.0                     # 방사 홈 판 창(바퀴살 사이) 안·바깥 반지름
J_R = 6.0                                       # 나선 판 굴대 반지름
J_BORE_R = J_R + 0.2                            # 방사 홈 판 굴대 자리(한쪽 0.2)

# 잠금(손잡이) · 돌리개
R_H = 52.5                                      # 손잡이 꼬치 구멍(방사 홈 판)·잠금 구멍(나선 판) 반지름
A_H = 30.0                                      # 손잡이 자리(방사 홈 판 로컬 각): 0°·60° 바퀴살 사이
N_LOCK = 12                                     # 나선 판 잠금 구멍(30° 마다)
BOSS_R = K.FIT_D / 2 + 2.2                      # 손잡이 돋을 반지름
RIM_RI = R_F - 2.5                              # 방사 홈 판 뒤 돋을 테 안 반지름(테 폭 2.5): 판이 굴대 위에서 기울어 핀이 빠지는 것을 막음
R_K = 26.0                                      # 돌리개 꼬치 반지름(축에서): 손잡이 꼬치와 26.5 mm 떨어져 두 손가락 자리가 안 겹침
A_K = 90.0                                      # 돌리개 팔 방향(나선 판 로컬 각; 육각이라 60° 마다 끼울 수 있음)
KB_R = K.FIT_D / 2 + 2.3                        # 돌리개 팔 끝 둥근 끝 반지름
HUB_R = 8.6                                     # 돌리개 허브 반지름
HEX_R = J_R                                     # 굴대 앞쪽 육각(꼭짓점 반지름 = 굴대 반지름이라 방사 홈 판 굴대 자리를 지나감)
HEX_HOLE_R = HEX_R + 0.2 / math.cos(math.radians(30.0))   # 돌리개 육각 구멍(면 틈 한쪽 0.2)
KH_DEPTH = 8.0                                  # 돌리개 꼬치 구멍 깊이
KH_CONE = 1.1 * K.FIT_D / 2                     # 구멍 천장 원뿔 높이(앞면을 바닥에 두고 뽑을 때 받침 없이 닫히게)

# 층(z)
RING_T = 2.0                                    # 앞 고리(얇은 것)
BRING_T = 4.0                                   # 뒤 고리(두꺼운 것): 큰 판이 꼬치 놀음만큼 기울어도 뒤판에 안 닿게
Z_S = (BRING_T, BRING_T + 5.0)                  # 나선 홈 판(뒤 고리 위에 얹힘)
G_DEPTH = 3.0
Z_G0 = Z_S[1] - G_DEPTH                         # 홈 바닥 6
GAP = 4.5                                       # 두 판 사이
Z_F = (Z_S[1] + GAP, Z_S[1] + GAP + 6.0)        # 방사 홈 판 13.5~19.5
Z_HB0 = Z_S[1] + 0.5                            # 손잡이 돋을 뒤끝(나선 판 앞면에서 0.5)
Z_PIN = (Z_G0 + 0.5, Z_S[1], Z_S[1] + 2.2, Z_S[1] + 4.2, Z_F[1] + 7.0)   # 핀: 꼬리 바닥, 꼬리 끝(원뿔 시작), 테 시작, 테 끝, 몸통 끝
Z_BRING = (0.0, BRING_T)                        # 뒤 고리(뒤판과 나선 홈 판 사이)
Z_KN = (Z_PIN[4] + 1.0, Z_PIN[4] + 14.0)       # 돌리개 팔(핀 몸통 끝보다 1 mm 앞) 27.5~40.5: 구멍 8 + 원뿔 2.9 + 바닥 2 이상
Z_HUB0 = Z_F[1] + 0.5                           # 돌리개 허브 뒤끝(방사 홈 판 앞면에서 0.5: 방사 홈 판이 앞으로 못 빠지게 막음)
Z_WEB = 2.0                                     # 돌리개 앞 막음(육각 구멍 앞, 가운데 꼬치 구멍만)
Z_J1 = Z_KN[1] - Z_WEB - 0.3                    # 굴대(육각) 앞끝
Z_RING = (Z_KN[1] + 0.5, Z_KN[1] + 0.5 + RING_T)   # 41~43
SK_BACK = 2.0
SK_LEN = 55
SK_Z = (-K.BOARD_T - SK_BACK, SK_LEN - K.BOARD_T - SK_BACK)     # (-8, 27)
HANDLE_LEN = 50
HANDLE_Z0 = Z_G0 + 0.2                          # 손잡이 꼬치 뒤끝(잠금 구멍 바닥 위 0.2)
HANDLE_Z1 = HANDLE_Z0 + HANDLE_LEN
PULL = 4.0                                      # 풀 때 당겨 빼는 길이
KNOB_LEN = 25
KNOB_Z0 = Z_KN[1] - KH_DEPTH + 0.2
KNOB_Z1 = KNOB_Z0 + KNOB_LEN

MU = (0.3, 0.5)                                 # 마찰계수(낮게·높게)
PUSH_N = 10.0                                   # 핀 끝을 옆으로 미는 손 힘(N)


# ═════════════════ 도구 ═════════════════
def vol(m):
    return float(m.volume())


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def rev(pts, seg=96):
    return mf.Manifold.revolve(mf.CrossSection([[tuple(p) for p in pts]]), seg)


def pol(r, deg):
    a = math.radians(deg)
    return (r * math.cos(a), r * math.sin(a))


def rot(g, deg):
    return affinity.rotate(g, deg, origin=(0, 0))


def at(m, deg=0.0, x=AX, y=AY):
    return m.rotate((0.0, 0.0, deg)).translate((x, y, 0.0))


def circ(r, x=0.0, y=0.0, n=64):
    return Point(x, y).buffer(r, n)


# ═════════════════ 홈 윤곽 ═════════════════
def spiral_r(s):
    """나선 홈 가운데 선의 반지름: s = 안쪽 끝에서 잰 감긴 각(도)"""
    return R_IN + PITCH * s / 360.0


@lru_cache(None)
def groove_poly():
    """나선 홈(나선 판 로컬): 가운데 선(각 PHI0 − s, 반지름 spiral_r(s))을 폭 CH_W 로 넓힌 모양, 양끝 둥긂"""
    pts = [pol(spiral_r(s), PHI0 - s) for s in np.arange(0.0, 360.0 * TURNS + 0.01, 0.5)]
    return LineString(pts).buffer(CH_W / 2, 32)


def slot_poly(k):
    a = 360.0 * k / N_SLOT
    return K.stadium(pol(SLOT_R0, a), pol(SLOT_R1, a), CH_W)


@lru_cache(None)
def slots_all():
    return unary_union([slot_poly(k) for k in range(N_SLOT)])


@lru_cache(None)
def free_groove():
    """핀 가운데가 갈 수 있는 곳(나선 홈을 핀 반지름만큼 좁힘)"""
    return groove_poly().buffer(-PIN_R, 32)


@lru_cache(None)
def free_slot():
    return slot_poly(PIN_SLOT).buffer(-PIN_R, 32)


def free_regions(delta, dxy=(0.0, 0.0)):
    """방사 홈 판 각 0, 나선 판 각 delta(도)일 때 핀 가운데가 갈 수 있는 곳(조각 목록). dxy = 방사 홈 판을 옆으로 민 양"""
    sl = affinity.translate(free_slot(), *dxy)
    g = rot(free_groove(), delta).intersection(sl.buffer(1.0))
    inter = sl.intersection(g)
    return [p for p in K.D.polys(inter) if p.area > 1e-6]


@lru_cache(None)
def pin_path(step=1.0):
    """판화 자세(delta = 0)에서 시작해 나선 판을 서로 돌리며(delta) 핀 가운데를 이어서 따라감(실제 윤곽의 교집합).
    돌아갈 수 있는 끝(홈 끝에 막힘)에서 멈춤. 돌려줌: {delta: (x, y)}"""
    out = {}
    start = pol(R_BIG_M, 240.0)
    regs = free_regions(0.0)
    c0 = min((r.centroid for r in regs), key=lambda c: math.dist((c.x, c.y), start))
    out[0.0] = (c0.x, c0.y)
    for sgn in (1, -1):
        prev = out[0.0]
        d = 0.0
        while True:
            d += sgn * step
            regs = free_regions(d)
            if not regs:
                break
            c = min((r.centroid for r in regs), key=lambda c: math.dist((c.x, c.y), prev))
            if math.dist((c.x, c.y), prev) > 1.0:      # 다른 바퀴로 뛰면 끝(이어진 길이 끊김)
                break
            out[round(d, 3)] = (c.x, c.y)
            prev = (c.x, c.y)
    return dict(sorted(out.items()))


def pin_xy(delta):
    p = pin_path()
    key = min(p, key=lambda k: abs(k - delta))
    return p[key]


def lock_deltas():
    p = pin_path()
    lo, hi = min(p), max(p)
    return [d for d in range(-720, 721, 30) if lo <= d <= hi]


# ═════════════════ 부품 입체(축이 원점, z = 조립 높이) ═════════════════
def hexagon(r):
    return Polygon([pol(r, 60.0 * k) for k in range(6)])


def arm_shape():
    return unary_union([circ(HUB_R, n=96), circ(KB_R, *pol(R_K, A_K))]).convex_hull


@lru_cache(None)
def spiral_body():
    """나선 홈 판: 판 + 굴대(방사 홈 판 자리는 둥글고 그 앞은 육각) − 나선 홈 − 잠금 구멍 − 꼬치 구멍. 조립 자세"""
    m = K.prism(circ(R_S, n=192), *Z_S)
    m = m + K.prism(circ(J_R, n=96), Z_S[1] - 0.1, Z_F[1])
    m = m + K.prism(hexagon(HEX_R), Z_F[1] - 0.1, Z_J1)
    m = m - K.prism(groove_poly(), Z_G0, Z_S[1] + 1.0)
    locks = unary_union([K.turn_hole(*pol(R_H, A_H + 360.0 * k / N_LOCK)) for k in range(N_LOCK)])
    m = m - K.prism(locks, Z_G0, Z_S[1] + 1.0)
    return m - K.prism(K.turn_hole(), Z_S[0] - 1.0, Z_J1 + 1.0)


@lru_cache(None)
def knob_body():
    """돌리개: 팔(허브~꼬치 구멍) + 허브 − 육각 구멍(앞 막음 2 mm) − 꼬치 구멍 − 돌리개 꼬치 구멍(천장 원뿔). 조립 자세(나선 판 로컬)"""
    m = K.prism(arm_shape(), *Z_KN)
    m = m + K.prism(circ(HUB_R, n=96), Z_HUB0, Z_KN[0] + 0.1)
    m = m - K.prism(hexagon(HEX_HOLE_R), Z_HUB0 - 1.0, Z_KN[1] - Z_WEB)
    m = m - K.prism(K.turn_hole(), Z_HUB0 - 1.0, Z_KN[1] + 1.0)
    kx, ky = pol(R_K, A_K)
    hole = K.prism(K.fit_hole(kx, ky), Z_KN[1] - KH_DEPTH - 0.02, Z_KN[1] + 1.0)
    rr = K.FIT_D / 2 + 0.15                      # 구멍보다 살짝 굵게: 뽑는 자세에서 턱이 위를 보게(아래를 보는 턱 없음)
    cone = mf.Manifold.cylinder(KH_CONE, 0.0, rr, 48).translate((kx, ky, Z_KN[1] - KH_DEPTH - KH_CONE + 0.03))
    return m - hole - cone


@lru_cache(None)
def windows():
    ring = circ(WIN_RO, n=192).difference(circ(WIN_RI, n=128))
    spokes = unary_union([rot(box(0.0, -SPOKE_W / 2, R_F + 5.0, SPOKE_W / 2), 360.0 * k / N_SLOT) for k in range(N_SLOT)])
    return ring.difference(spokes).buffer(-2.0, 32).buffer(2.0, 32)


@lru_cache(None)
def front_plan():
    return circ(R_F, n=192).difference(windows()).difference(slots_all())


@lru_cache(None)
def front_body():
    """방사 홈 판: 판(창 6·방사 홈 6) + 뒤쪽 손잡이 돋을·가장자리 돋을 테 − 굴대 자리(꿰뚫음) − 손잡이 구멍. 조립 자세"""
    m = K.prism(front_plan(), *Z_F)
    hc = pol(R_H, A_H)
    m = m + K.prism(circ(BOSS_R, *hc), Z_HB0, Z_F[0] + 0.1)
    m = m + K.prism(circ(R_F, n=192).difference(circ(RIM_RI, n=192)), Z_HB0, Z_F[0] + 0.1)
    m = m - K.prism(circ(J_BORE_R, n=96), Z_F[0] - 1.0, Z_F[1] + 1.0)
    return m - K.prism(K.fit_hole(*hc), Z_HB0 - 1.0, Z_F[1] + 1.0)


@lru_cache(None)
def pin_body():
    """크랭크 핀(축이 z): 꼬리 · 원뿔(받침 없이 뽑히게 42°) · 테 · 몸통. 조립 높이"""
    z0, z1, z2, z3, z4 = Z_PIN
    return rev([(0.0, z0), (PIN_R, z0), (PIN_R, z1), (FL_R, z2), (FL_R, z3), (PIN_R, z3), (PIN_R, z4), (0.0, z4)], 64)


def make_spiral():
    return spiral_body().translate((0, 0, -Z_S[0]))


def make_front():
    return front_body().rotate((180.0, 0.0, 0.0)).translate((0.0, 0.0, Z_F[1]))


def make_pin():
    return pin_body().translate((0, 0, -Z_PIN[0]))


def make_knob():
    return knob_body().rotate((180.0, 0.0, 0.0)).translate((0.0, 0.0, Z_KN[1]))


# ═════════════════ 조립 상태 ═════════════════
def sk_solid(x, y, z0, z1):
    return K.prism(Point(x, y).buffer(K.SKEWER_D / 2, 32), z0, z1)


def ring_solid(x, y, z0, t=RING_T):
    return K.prism(Point(x, y).buffer(K.RING_OD / 2, 48).difference(Point(x, y).buffer(K.RING_D / 2, 48)), z0, z0 + t)


def handle_xy(phi):
    x, y = pol(R_H, phi + A_H)
    return AX + x, AY + y


def knob_xy(phi, delta):
    x, y = pol(R_K, phi + delta + A_K)
    return AX + x, AY + y


def handle_solid(phi, pulled=0.0):
    return sk_solid(*handle_xy(phi), HANDLE_Z0 + pulled, HANDLE_Z1 + pulled)


def knob_solid(phi, delta):
    return sk_solid(*knob_xy(phi, delta), KNOB_Z0, KNOB_Z1)


def pin_center(phi, delta):
    x, y = pin_xy(delta)
    c, s = math.cos(math.radians(phi)), math.sin(math.radians(phi))
    return x * c - y * s, x * s + y * c


def state(phi=0.0, delta=0.0, pulled=0.0):
    """phi = 방사 홈 판 각, delta = 나선 판이 방사 홈 판보다 더 돈 각(도). pulled = 손잡이를 당겨 뺀 길이"""
    px, py = pin_center(phi, delta)
    return dict(나선판=at(spiral_body(), phi + delta), 홈판=at(front_body(), phi),
                핀=pin_body().translate((AX + px, AY + py, 0.0)),
                손잡이=handle_solid(phi, pulled), 돌리개판=at(knob_body(), phi + delta), 돌리개=knob_solid(phi, delta))


def statics():
    return dict(board=bx(-115, 115, 3, 173, -K.BOARD_T, 0), base=bx(-120, 120, 0, K.BASE_TOP, -48, 48),
                꼬치=sk_solid(AX, AY, *SK_Z), 고리=ring_solid(AX, AY, Z_RING[0]), 뒤고리=ring_solid(AX, AY, Z_BRING[0], BRING_T))


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="094-spiral.stl", label="나선 홈 판(뒤): 나선 홈 + 잠금 구멍 12 + 굴대(앞쪽은 육각), 한 몸", count=1, make=make_spiral,
         pose="뒷면(평평한 면)을 바닥에 놓고 나선 홈과 굴대가 위를 보게 뽑아요. 받침은 필요 없어요"),
    dict(file="094-slot.stl", label="방사 홈 판(앞): 방사 홈 6 + 창 6 + 손잡이 돋을 + 뒤 가장자리 돋을 테, 한 몸", count=1, make=make_front,
         pose="앞면(평평한 면)을 바닥에 놓고 손잡이 돋을·가장자리 테와 굴대 자리가 위를 보게 뽑아요. 받침은 필요 없어요"),
    dict(file="094-pin.stl", label="크랭크 핀(꼬리·테·몸통)", count=1, make=make_pin,
         pose="가는 꼬리를 바닥에 세워 뽑아요. 테 아래는 42도로 기울어진 면이라 받침은 필요 없어요(바닥이 좁으니 테두리 띠를 켜요)"),
    dict(file="094-knob.stl", label="돌리개: 육각 구멍 허브 + 팔 + 꼬치 구멍, 한 몸", count=1, make=make_knob,
         pose="앞면(평평한 면)을 바닥에 놓고 허브가 위를 보게 뽑아요. 꼬치 구멍 윗면은 원뿔 모양이라 받침은 필요 없어요"),
]
SKEWERS = [
    dict(len=SK_LEN, count=1, use="가운데 축(나선 홈 판·방사 홈 판·돌리개가 이 둘레를 돌아요), 뒤로 2 mm, 뒤판 앞에 두꺼운 고리(4 mm), 맨 앞(돌리개 앞)에 얇은 고리", at=[H_C]),
    dict(len=HANDLE_LEN, count=1, use="손잡이(방사 홈 판 구멍에 꽂아 나선 홈 판 잠금 구멍까지 밀어 넣어요)", at=[]),
    dict(len=KNOB_LEN, count=1, use="돌리개 꼬치(돌리개 팔 끝 구멍에 꽂아요)", at=[]),
]
RINGS = {2: 1, 4: 1}
BUY = []

GUIDE = dict(
    principle=("둥근 판 두 장이 같은 축에서 돌아요. 뒤쪽의 나선 홈 판에는 달팽이 껍데기처럼 돌면서 점점 바깥으로 나가는 나선 홈이 파여 있고, "
               "앞쪽의 방사 홈 판에는 가운데에서 바깥으로 곧게 뻗은 방사 홈(긴 구멍) 여섯 개가 뚫려 있어요. 크랭크 핀(축 둘레를 도는 팔 끝의 핀)은 "
               "나선 홈과 방사 홈이 만나는 곳에 꿰여 있어요. 방사 홈 판을 붙잡고 나선 홈 판만 돌리면 나선 홈이 핀을 방사 홈을 따라 밀어서, "
               "핀이 축에서 멀어지거나 가까워져요. 크랭크 반지름(축에서 핀까지)이 바뀌는 거예요. "
               "손잡이 꼬치를 두 판에 함께 꿰어 잠그고 돌리면 두 판이 함께 돌고, 핀은 그 반지름으로 원을 그려요."),
    steps=[
        f"꼬치를 {SK_LEN} mm, {HANDLE_LEN} mm, {KNOB_LEN} mm 하나씩 잘라 끝을 사포로 다듬어요. 뒤판 뒤에서 {H_C} 구멍에 {SK_LEN} mm 꼬치를 꼭 끼워요. 뒤끝은 뒤판 뒷면에서 2 mm 나와요.",
        f"{H_C} 꼬치에 두꺼운 고리(4 mm) 1개를 뒤판에 닿을 때까지 밀어 넣어요.",
        "나선 홈 판을 홈과 굴대(판 가운데에서 앞으로 솟은 기둥, 방사 홈 판이 이 둘레를 돌아요)가 앞을 보게 꼬치에 끼워 두꺼운 고리에 닿게 밀어요. 두꺼운 고리 덕분에 큰 판이 뒤판에 닿아 긁히지 않고 돌아요.",
        "크랭크 핀의 가는 꼬리를 나선 홈의 가장 바깥 줄에 넣어요. 핀의 테(핀 둘레의 넓은 턱)가 판 앞면에 얹혀요. 떨어지지 않게 손가락으로 살짝 받쳐요.",
        "방사 홈 판을 평평한 면이 앞을 보게 들고, 핀 몸통이 방사 홈 하나를 지나게 맞춰 굴대에 끼워요.",
        "돌리개(손으로 돌리는 팔이 달린 부품)의 육각 구멍(여섯 모가 난 구멍)을 굴대 앞쪽의 육각에 맞춰 끼워요(평평한 면이 앞). 돌리개가 방사 홈 판을 막아 판과 핀이 앞으로 빠지지 않아요. 앞에 얇은 고리 1개를 끼워요.",
        f"돌리개 팔 끝 구멍에 {KNOB_LEN} mm 돌리개 꼬치를 막힐 때까지 꽂아요.",
        f"방사 홈 판의 손잡이 구멍에 {HANDLE_LEN} mm 손잡이 꼬치를 꽂고, 나선 홈 판을 살짝 돌려 가며 밀어요. 잠금 구멍(나선 홈 판에 30도마다 뚫린 12개의 구멍)에 맞으면 꼬치가 {Z_S[1] - HANDLE_Z0:.0f} mm 쯤 쑥 더 들어가요. 이제 두 판이 잠겼어요.",
        "손잡이로 돌려요. 두 판과 핀이 함께 돌아요. 핀이 그리는 원의 지름이 크랭크 반지름의 두 배예요. 이것이 핀이 오가는 거리(행정)예요.",
        f"반지름 바꾸기: 손잡이를 {PULL:g} mm 쯤 당겨 잠금을 풀어요(끝까지 뽑지는 않아요). 손잡이를 붙잡아 방사 홈 판을 고정한 채 돌리개 꼬치를 잡고 시계 방향으로 돌리면(돌리개와 나선 홈 판은 육각으로 함께 돌아요) 핀이 방사 홈을 따라 안쪽으로 움직여요(반대로 돌리면 바깥쪽으로 가요). "
        "원하는 곳에서 손잡이를 다시 밀어 넣어 잠가요. 잠금 구멍은 30도마다 있어서 반지름이 약 1 mm 씩 바뀌어요.",
    ],
    ask=["손잡이를 붙잡고 돌리개를 시계 방향으로 돌리면 핀은 안쪽으로 갈까요, 바깥쪽으로 갈까요? 한 바퀴 돌리면 몇 mm 움직일까요?",
         "잠금을 풀고 핀을 손가락으로 바깥쪽으로 세게 밀어 보아요. 판이 돌아가나요? 이번에는 잠금을 푼 채 손잡이로 방사 홈 판만 돌려 보아요. 핀과 나선 홈 판은 어떻게 되나요? 크랭크로 쓸 때 왜 잠가야 할까요?"],
    simplify=[
        f"축 자리는 모델의 높이 {MODEL_C[1]:g} mm 에서 가장 가까운 구멍 {H_C}(높이 {AY:g} mm)로 {AY - MODEL_C[1]:g} mm 옮겼어요.",
        f"두 홈의 폭은 모델의 {2 * MODEL_HALF:g} mm 에서 {CH_W:g} mm 로, 나사(볼트) 굵기는 {2 * MODEL_BOLT_R:g} mm 에서 크랭크 핀 {PIN_D:g} mm 로 키웠어요(3D 프린터로 뽑은 핀이 부러지지 않게). "
        "나선이 가운데에서 시작하는 거리·한 바퀴에 커지는 양·바퀴 수, 방사 홈의 길이와 여섯 방향은 모델 그대로예요.",
        f"판 반지름은 모델의 {MODEL_R:g} mm 에서 {R_F:g} mm 로 키웠어요(나선 홈 바깥에 잠금 구멍 둘레를 넣으려고). 두께는 나선 홈 판 5 mm, 방사 홈 판 6 mm 예요.",
        "모델의 나사(볼트)와 너트(나사를 조이는 부품)는 크랭크 핀(넓은 테가 두 판 사이에 끼는 핀)으로 바꿨어요. 너트로 조이는 대신 손잡이 꼬치를 두 판의 구멍에 함께 꿰어 잠가요. "
        "그래서 반지름은 30도마다 한 칸(약 1 mm)씩 바뀌어요.",
        "방사 홈은 모델과 책 그림처럼 여섯 개이고, 핀은 그 가운데 하나(모델처럼 왼쪽 아래 방사 홈)에만 꽂아요. 나선 홈은 방사 홈 여섯 개와 모두 만나서, "
        "핀을 다른 방사 홈에 꽂아도 똑같이 움직여요. 핀은 하나면 되니 나머지 다섯 홈은 비어 있어요. 책 그림도 홈은 여섯, 볼트는 하나예요.",
        "모델의 반투명 앞쪽 판 대신 방사 홈 판 바퀴살 사이에 창을 뚫어 뒤의 나선 홈과 핀이 보이게 했어요.",
        "방사 홈 판 뒷면 가장자리에 둘레에 낮은 턱(돋을 테)을 둘렀어요. 판이 굴대 위에서 기울어 핀이 나선 홈에서 빠지지 않게 하려는 거예요. "
        "나선 홈 판 뒤에는 두꺼운 고리를 끼워 큰 판이 뒤판에 닿아 긁히지 않게 했어요. 둘 다 모델에는 없어요.",
        "손잡이 꼬치와 돌리개(가운데 육각에 끼우는 팔)는 모델에 없어요(모델은 판을 돌리는 수단을 그리지 않았어요). 모델처럼 연결봉은 달지 않았어요. "
        "돌리개를 판 가장자리가 아니라 가운데에 둔 것은, 손잡이와 돌리개를 잡은 손가락이 꼬치나 바닥판에 부딪히지 않게 하려는 거예요.",
        "모델은 두 판이 함께 돌다가 방사 홈 판은 멈추고 나선 홈 판만 돌아 스스로 반지름을 바꾸지만, 여기서는 손으로 잠금을 풀고 돌리개로 바꿔요.",
    ],
    note="네 부품 모두 받침 없이 뽑혀요. 크랭크 핀은 0.12~0.16 mm 층, 벽 3겹 이상, 바닥이 좁으니 테두리 띠(브림)를 켜요. "
         "핀이 홈에 빡빡하면 홈 벽이나 핀을 사포로 살짝 문질러요. 판은 채움 20퍼센트 이상이면 충분해요.",
)


# ═════════════════ 그림 ═════════════════
COL_SP = ("#fde68a", "#b45309")
COL_FR = ("#bfdbfe", "#1d4ed8")
COL_PIN = ("#fca5a5", "#b91c1c")
COL_KN = ("#bbf7d0", "#15803d")


def _tr(g, deg, x=AX, y=AY):
    return affinity.translate(rot(g, deg), x, y)


@lru_cache(None)
def spiral_plan():
    return circ(R_S, n=192).difference(K.turn_hole())


@lru_cache(None)
def knob_plan():
    return arm_shape().difference(K.turn_hole()).difference(K.fit_hole(*pol(R_K, A_K)))


def _front_view(f, phi, delta, op_f=0.8):
    sp = phi + delta
    f.path(_tr(spiral_plan(), sp), COL_SP[0], COL_SP[1], 1.0, 0.95)
    f.path(_tr(groove_poly(), sp), "#b45309", "#78350f", 0.8, 0.55)
    for k in range(N_LOCK):
        f.path(_tr(K.turn_hole(*pol(R_H, A_H + 30.0 * k)), sp), "#ffffff", "#78350f", 0.6)
    f.path(_tr(circ(J_R), sp), COL_SP[0], COL_SP[1], 0.8)
    f.path(_tr(front_plan(), phi), COL_FR[0], COL_FR[1], 1.1, op_f)
    px, py = pin_center(phi, delta)
    f.path(Point(AX + px, AY + py).buffer(PIN_R, 32), COL_PIN[0], COL_PIN[1], 1.2)
    f.path(_tr(knob_plan(), sp), COL_KN[0], COL_KN[1], 1.1, 0.95)
    hx, hy = handle_xy(phi)
    f.path(Point(hx, hy).buffer(K.SKEWER_D / 2 + 0.3, 32), "#c8a165", "#6b4f2a", 1.0)
    kx, ky = knob_xy(phi, delta)
    f.path(Point(kx, ky).buffer(K.SKEWER_D / 2 + 0.3, 32), "#c8a165", "#6b4f2a", 1.0)
    return (AX + px, AY + py), (hx, hy), (kx, ky)


def section_of(m, dy=0.013):
    """x = 0 평면으로 자른 단면(가로 = 뒤판에서 앞으로, 세로 = y)"""
    return K.D.man_slice(m.rotate((0.0, 90.0, 0.0)), dy)


def draw_assembly():
    f = K.Fig(1100, 900)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습(구멍판)과 옆에서 자른 모습", "h", "start", px=True)
    sc = 2.9
    f.at(290, 70 + 170 * sc, sc)
    f.board(cols=("C", "S"), rows=(1, 15))
    pin, hnd, knb = _front_view(f, 0.0, 0.0)
    f.skewer_end(AX, AY, H_C, dy=-12.0)
    f.arc_arrow(AX, AY, R_F + 15.0, 60, 20)
    f.arc_arrow(AX, AY, R_F + 15.0, 200, 160)
    xr = 92.0
    f.label(*hnd, xr, 140, "손잡이 꼬치(두 판을 꿰어 잠금)", "start")
    f.label(*knb, xr, 160, "돌리개 꼬치(초록 돌리개 팔 끝)", "start")
    f.label(*pol_off(HUB_R + 6.0, A_K - 30.0), xr, 120, "돌리개(초록, 굴대 육각에 끼움)", "start")
    f.label(AX + 50.0, AY - 20.0, xr, 60, "방사 홈 판(앞, 파랑)", "start")
    f.label(*pol_off(R_BIG_M - 11.5, 240.0 + 23.0), xr, 40, "나선 홈 판(뒤, 노랑)과 나선 홈", "start")
    f.label(*pin, xr, 22, f"크랭크 핀(빨강) 반지름 {math.hypot(pin[0] - AX, pin[1] - AY):.1f} mm", "start")
    f.label(AX + 2, AY + 2, xr, 100, f"가운데 축 {H_C}", "start")
    base = 70 + 170 * sc + 40
    lines = [
        "노랑 = 나선 홈 판(뒤), 진한 띠 = 나선 홈, 흰 점 = 잠금 구멍 12개, 파랑 = 방사 홈 판(앞),",
        "빨강 = 크랭크 핀, 초록 = 돌리개, 갈색 = 꼬치. 방사 홈 판의 바퀴살 사이 창으로 뒤의 나선 홈이 보여요.",
        f"그림은 3D 모델과 같은 자세예요: 핀이 왼쪽 아래(240°) 홈의 바깥쪽에 있어요(반지름 {R_BIG_M:.1f} mm 자리).",
        "손잡이를 당겨 잠금을 풀고 돌리개로 나선 홈 판만 돌리면 핀이 방사 홈을 따라 안팎으로 움직여요(돌리개는 핀보다 앞에서 돌아 핀에 안 닿아요).",
        f"꼬치 {SK_LEN} mm({H_C}) 1개, 손잡이 {HANDLE_LEN} mm 1개, 돌리개 {KNOB_LEN} mm 1개, 두꺼운 고리 1개(뒤), 얇은 고리 1개(앞).",
    ]
    K.notes(f, base, lines)
    # 옆에서 자른 모습(핀이 바로 아래에 오게 판을 30° 돌린 자세)
    sx = 3.4
    f.at(820, 330 + AY * sx, sx)                 # 가로 = 앞뒤(뒤판 앞면이 820 px), 축 높이가 화면 330 px
    f.text(760, 62, "옆에서 자른 모습(핀이 바로 아래에 오게 돌린 자세)", "t", "start", px=True)
    f.path(box(-K.BOARD_T, AY - 75, 0, AY + 75), "#e8d3b0", "#9a7b4f", 1.0)
    f.text(-K.BOARD_T / 2, AY - 81, "뒤판", "s")
    phi = 30.0
    s0 = state(phi, 0.0)
    f.path(box(SK_Z[0], AY - K.SKEWER_D / 2, SK_Z[1], AY + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    f.path(section_of(s0["나선판"]), COL_SP[0], COL_SP[1], 0.9, 0.95)
    f.path(section_of(s0["홈판"]), COL_FR[0], COL_FR[1], 0.9, 0.9)
    f.path(section_of(s0["핀"]), COL_PIN[0], COL_PIN[1], 0.9, 0.95)
    f.path(section_of(s0["돌리개판"]), COL_KN[0], COL_KN[1], 0.9, 0.95)
    f.printed(box(Z_RING[0], AY - K.RING_OD / 2, Z_RING[1], AY + K.RING_OD / 2), 1.0, sw=0.8)
    f.printed(box(Z_BRING[0], AY - K.RING_OD / 2, Z_BRING[1], AY + K.RING_OD / 2), 1.0, sw=0.8)
    px, py = pin_center(phi, 0.0)
    f.label(Z_PIN[4], AY + py, 30, AY - 52, "크랭크 핀", "start", "s")
    f.label(Z_PIN[2] + 0.5, AY + py + FL_R - 0.5, 30, AY - 64, "핀 테(두 판 사이)", "start", "s")
    f.label(Z_PIN[0] + 1.0, AY + py, 6, AY - 80, "나선 홈 속 꼬리", "start", "s")
    f.label(Z_S[0] + 1.5, AY + 50.0, 26, AY + 64, "나선 홈 판", "start", "s")
    f.label(Z_F[1] - 1.0, AY + 52.0, 26, AY + 54, "방사 홈 판", "start", "s")
    f.label(Z_F[1] + 3.0, AY + J_R - 1.0, 26, AY + 30, "굴대(나선 홈 판과 한 몸, 앞쪽 육각)", "start", "s")
    f.label(Z_KN[1] - 1.0, AY + HUB_R - 1.0, 46, AY + 42, "돌리개 허브", "start", "s")
    f.label(Z_RING[1], AY + 4.0, 46, AY + 18, "얇은 고리", "start", "s")
    f.label(Z_BRING[1] - 1.0, AY - 4.0, 26, AY - 20, "두꺼운 고리(4 mm)", "start", "s")
    f.label(SK_Z[1], AY - 1.0, 46, AY + 6, f"꼬치 {SK_LEN} mm", "start", "s")
    f.h = base + 18 * len(lines) + 10
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def pol_off(r, deg):
    x, y = pol(r, deg)
    return AX + x, AY + y


def draw_parts():
    f = K.Fig(1060, 880)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 4개와 꼬치 자르기 표", "h", "start", px=True)
    s1 = 2.5
    # ① 나선 홈 판
    f.text(200, 62, "① 나선 홈 판 1개(앞에서 본 모습)", "t", px=True)
    f.at(200, 250, s1)
    f.printed(spiral_plan(), 0.95)
    f.path(groove_poly(), "#78350f", "#78350f", 0.6, 0.45)
    for k in range(N_LOCK):
        f.path(K.turn_hole(*pol(R_H, A_H + 30.0 * k)), "#ffffff", "#78350f", 0.6)
    f.path(circ(J_R), "#fde68a", "#b45309", 0.8)
    f.path(hexagon(HEX_R), "#fde68a", "#b45309", 0.8)
    f.path(K.turn_hole(), "#ffffff", "#78350f", 0.6)
    f.dimension(-R_S, -R_S - 6, R_S, -R_S - 6, f"지름 {2 * R_S:g}", (0, 13))
    f.text(200, 470, f"두께 {Z_S[1] - Z_S[0]:g}, 나선 홈 폭 {CH_W:g}·깊이 {G_DEPTH:g}(반지름 {R_IN:g}에서 {R_IN + PITCH * TURNS:g}까지 두 바퀴)", "s", px=True)
    f.text(200, 486, f"잠금 구멍 {N_LOCK}개(반지름 {R_H:g}, 30° 마다, 깊이 {G_DEPTH:g}), 굴대 지름 {2 * J_R:g}·높이 {Z_J1 - Z_S[1]:.1f}", "s", px=True)
    f.text(200, 502, f"굴대 앞 {Z_J1 - Z_F[1]:.1f} mm 는 육각(맞변 {HEX_R * math.sqrt(3):.1f}). 뒷면이 바닥", "s", px=True)
    # ② 방사 홈 판
    f.text(560, 62, "② 방사 홈 판 1개(앞에서 본 모습)", "t", px=True)
    f.at(560, 250, s1)
    f.printed(K.D.man_plan(front_body()), 0.95)
    f.dimension(-R_F, -R_F - 6, R_F, -R_F - 6, f"지름 {2 * R_F:g}", (0, 13))
    f.label(*pol(R_H, A_H), R_F + 4, R_F + 4, "손잡이 구멍", "start", "s")
    f.text(560, 470, f"두께 {Z_F[1] - Z_F[0]:g}, 방사 홈 폭 {CH_W:g}(중심 반지름 {SLOT_R0:g}~{SLOT_R1:g}), 바퀴살 사이 창 6개", "s", px=True)
    f.text(560, 486, f"가운데 굴대 자리 지름 {2 * J_BORE_R:g}(꿰뚫음), 손잡이 구멍은 축에서 {R_H:g} mm(뒤에 돋을 {Z_F[0] - Z_HB0:g})", "s", px=True)
    f.text(560, 502, "앞면이 바닥(뒤집어 뽑아요)", "s", px=True)
    # ③ 핀(옆모습)
    f.text(910, 62, "③ 크랭크 핀 1개", "t", px=True)
    f.at(910, 250, 5.0)
    side = section_of(make_pin()).intersection(box(-1, -20, 40, 20))
    g = affinity.rotate(side, 90, origin=(0, 0))
    f.printed(g, 0.95)
    f.text(910, 300, f"꼬리 지름 {PIN_D:g}·길이 {Z_PIN[1] - Z_PIN[0]:g}", "s", px=True)
    f.text(910, 316, f"테 지름 {2 * FL_R:g}·두께 {Z_PIN[3] - Z_PIN[2]:g}", "s", px=True)
    f.text(910, 332, f"몸통 지름 {PIN_D:g}, 전체 {Z_PIN[4] - Z_PIN[0]:g}", "s", px=True)
    f.text(910, 348, "꼬리가 바닥(세워 뽑아요)", "s", px=True)
    # ④ 돌리개
    f.text(910, 384, "④ 돌리개 1개(앞에서 본 모습)", "t", px=True)
    f.at(910, 450, 2.2)
    kp = affinity.rotate(knob_plan(), -A_K, origin=(0, 0))
    f.printed(affinity.translate(kp, -R_K / 2, 0.0), 0.95)
    f.path(affinity.translate(hexagon(HEX_HOLE_R), -R_K / 2, 0.0), "#ffffff", "#15803d", 0.6)
    f.text(910, 512, f"팔 두께 {Z_KN[1] - Z_KN[0]:g}, 허브 지름 {2 * HUB_R:g}·길이 {Z_KN[1] - Z_HUB0:g}", "s", px=True)
    f.text(910, 528, f"꼬치 구멍은 축에서 {R_K:g} mm·깊이 {KH_DEPTH:g}, 육각 구멍 앞 막음 {Z_WEB:g}", "s", px=True)
    f.text(910, 544, "앞면이 바닥(허브가 위)", "s", px=True)
    x0, y0 = 40, 580
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 28 + 36 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개" + (f", 꽂는 구멍 {', '.join(sk['at'])}" if sk["at"] else ""), "t", "start", px=True)
        f.text(x0 + 8, yy + 17, sk["use"], "s", "start", px=True)
    yy = y0 + 28 + 36 * len(SKEWERS) + 6
    f.text(x0, yy, f"멈춤 고리(공용) 얇은 것 2 mm {RINGS[2]}개(가운데 꼬치 맨 앞, 돌리개 앞), 두꺼운 것 4 mm {RINGS[4]}개(뒤판과 나선 홈 판 사이).", "t", "start", px=True)
    f.text(x0, yy + 24, "더 살 것: 없어요.", "t", "start", px=True)
    f.text(x0, yy + 46, f"모두 256 mm 출력판 안에 들어가요(가장 큰 것은 나선 홈 판, 지름 {2 * R_S:.0f} mm).", "s", "start", px=True)
    f.h = yy + 70
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    sp = _tr(spiral_plan(), 0.0)
    gr = _tr(groove_poly(), 0.0)
    fr = _tr(front_plan(), 0.0)
    px, py = pin_center(0.0, 0.0)
    pin = Point(AX + px, AY + py).buffer(FL_R, 32)
    pin_s = Point(AX + px, AY + py).buffer(PIN_R, 32)
    rg = Point(AX, AY).buffer(K.RING_OD / 2 - 0.2, 48)
    hc = Point(*handle_xy(0.0)).buffer(K.SKEWER_D / 2 + 0.4, 32)
    kc = Point(*knob_xy(0.0, 0.0)).buffer(K.SKEWER_D / 2 + 0.4, 32)
    kn = _tr(knob_plan(), 0.0)
    d2 = -270.0
    sp2 = _tr(spiral_plan(), d2)
    gr2 = _tr(groove_poly(), d2)
    p2x, p2y = pin_center(0.0, d2)
    pin2 = Point(AX + p2x, AY + p2y).buffer(PIN_R, 32)
    kc2 = Point(*knob_xy(0.0, d2)).buffer(K.SKEWER_D / 2 + 0.4, 32)
    kn2 = _tr(knob_plan(), d2)
    ax = [("뒤판", K.BOARD_T, "board")]
    sk = [H_C]
    steps = [
        dict(cap=f"{H_C} 구멍에 꼬치 {SK_LEN} mm 를 뒤에서 꽂아요. 뒤끝은 뒤판 뒷면에서 2 mm 나와요.",
             sk=sk, stack=ax + [(f"앞으로 {SK_Z[1]:g}", SK_Z[1], "gap")], stack_title="꼬치 옆모습"),
        dict(cap="두꺼운 고리를 뒤판까지 밀어 넣고, 나선 홈 판을 홈과 굴대(앞으로 솟은 기둥)가 앞을 보게 끼워요.",
             new=[sp, gr], sk_old=sk,
             stack=ax + [("고리 4", BRING_T, "ring"), (f"나선 판 {Z_S[1] - Z_S[0]:g}", Z_S[1] - Z_S[0], "new"), (f"굴대 {Z_J1 - Z_S[1]:.1f}", Z_J1 - Z_S[1], "new")], stack_title="가운데 축 옆모습"),
        dict(cap="크랭크 핀의 꼬리를 나선 홈의 가장 바깥 줄에 넣어요. 손가락으로 받쳐 두어요.",
             new=[pin], old=[sp, gr], sk_old=sk),
        dict(cap="방사 홈 판(평평한 면이 앞)을 핀 몸통이 방사 홈을 지나게 굴대에 끼워요.",
             new=[fr], old=[sp, gr], sk_old=sk),
        dict(cap=f"돌리개(팔 달린 부품)를 굴대 육각에 끼우고 얇은 고리를 끼워요. 팔 끝 구멍에 돌리개 꼬치 {KNOB_LEN} mm 를 꽂아요.",
             new=[kn, rg, kc], old=[sp, gr, fr, pin_s], sk_old=sk,
             stack=ax + [("고리 4", BRING_T, "ring"), ("나선 판", Z_S[1] - Z_S[0], "old"), ("사이", GAP, "gap"), ("방사 홈 판", Z_F[1] - Z_F[0], "old"),
                         ("", Z_HUB0 - Z_F[1], "gap"), (f"돌리개 {Z_KN[1] - Z_HUB0:g}", Z_KN[1] - Z_HUB0, "new"), ("", Z_RING[0] - Z_KN[1], "gap"), ("고리 2", RING_T, "ring")],
             stack_title="가운데 축 옆모습"),
        dict(cap=f"손잡이 꼬치 {HANDLE_LEN} mm 를 손잡이 구멍에 꽂고, 나선 홈 판을 살짝 돌려 꼬치가 잠금 구멍에 쑥 들어가게 밀어요.",
             new=[hc], old=[sp, gr, fr, pin_s, kn, kc, rg], sk_old=sk),
        dict(cap="손잡이로 돌려요. 두 판과 핀, 돌리개가 함께 돌아요.",
             old=[sp, gr, fr, pin_s, kn, kc, rg, hc], sk_old=sk, spin=[(AX, AY, R_F + 8.0, 60, 15)]),
        dict(cap=f"손잡이를 {PULL:g} mm 당겨 풀고(뽑지는 않아요), 손잡이를 잡은 채 돌리개를 돌려요. 핀이 안쪽으로 와요(그림: 3/4 바퀴 돌린 모습).",
             new=[pin2, kn2, kc2], old=[sp2, gr2, fr, rg, hc], sk_old=sk, spin=[(AX, AY, R_K + 14.0, 150, 60)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("C", "S"), rows=(1, 15), turn=0, per_row=4, pw=280,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def _bb_overlap(a, b, eps=0.05):
    ba, bb = a.bounding_box(), b.bounding_box()
    return all(ba[i] <= bb[i + 3] + eps and bb[i] <= ba[i + 3] + eps for i in range(3))


def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지"""
    import io
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


def _ov(a, b):
    return vol(a ^ b) if _bb_overlap(a, b) else 0.0


def _mw(m, z):
    w = K.D.min_wall(K.D.man_slice(m, z))
    return 99.0 if w is None else w


def _thick_at(m, x, y, dz=0.05):
    """(x, y) 에서 아래부터 처음 만나는 살의 두께(실제 입체를 0.05 mm 마다 잘라 잼)"""
    z0, z1 = _zbox(m)
    run, started = 0, False
    for z in np.arange(z0 + dz / 2, z1, dz):
        inside = K.D.man_slice(m, float(z)).contains(Point(x, y))
        if inside:
            run += 1
            started = True
        elif started:
            break
    return run * dz


def _zbox(m):
    bb = m.bounding_box()
    return (round(float(bb[2]), 3), round(float(bb[5]), 3))


def _free_lock(d0, which="spiral"):
    """잠근 자세에서 나선 판만 조금씩 돌려 손잡이 꼬치에 닿기 시작하는 각(도, + 쪽·− 쪽)"""
    out = []
    hs = handle_solid(0.0)
    for sgn in (1, -1):
        lo, hi = 0.0, 3.0
        for _ in range(18):
            mid = (lo + hi) / 2
            if vol(at(spiral_body(), d0 + sgn * mid) ^ hs) > 1e-4:
                hi = mid
            else:
                lo = mid
        out.append(hi)
    return out


def check():
    rows = []
    S = statics()
    # 1 축 자리
    rows.append(K.row("축 자리가 뒤판 구멍 위", K.name_of(AX, AY) == H_C,
                      f"가운데 축은 {H_C}(높이 {AY:g} mm). 3D 모델의 축 높이 {MODEL_C[1]:g} mm 에서 {AY - MODEL_C[1]:g} mm 옮겼어요."))
    # 2 핀 반지름 범위(실제 윤곽: 두 홈을 핀 반지름만큼 좁혀 겹치는 곳을 따라감)
    path = pin_path()
    rr = {d: math.hypot(*p) for d, p in path.items()}
    dlo, dhi = min(path), max(path)
    rmin, rmax = min(rr.values()), max(rr.values())
    locks = lock_deltas()
    r_lock = [math.hypot(*pin_xy(d)) for d in locks]
    steps_ = np.diff(sorted(r_lock))
    r0, r540 = math.hypot(*pin_xy(0.0)), math.hypot(*pin_xy(-540.0))
    rows.append(K.row("판을 서로 돌릴 때 핀 반지름 범위(실제 홈 윤곽으로 잼)와 모델 두 자리",
                      rmin <= R_SMALL_M - 0.5 and rmax >= R_BIG_M + 0.5 and abs(r0 - R_BIG_M) < 0.3 and abs(r540 - R_SMALL_M) < 0.3 and len(locks) >= 20,
                      f"나선 판을 방사 홈 판보다 {dhi:+.0f}°에서 {dlo:+.0f}°까지(모두 {dhi - dlo:.0f}°, 거의 두 바퀴) 돌릴 수 있고 그 끝에서 핀이 나선 홈 끝에 막혀요. "
                      f"핀 가운데 반지름 {rmin:.2f}~{rmax:.2f} mm(행정 {2 * rmin:.1f}~{2 * rmax:.1f} mm). "
                      f"3D 모델의 큰 반지름 {R_BIG_M:.2f} 자리에서 {r0:.2f}, 작은 반지름 {R_SMALL_M:.2f} 자리(서로 1.5바퀴 돌림)에서 {r540:.2f} mm. "
                      f"잠글 수 있는 자리 {len(locks)}곳, 한 칸에 {steps_.min():.2f}~{steps_.max():.2f} mm 씩 바뀌어요"))
    # 3 핀이 늘 두 홈 안에, 한 곳에만(이어진 길)
    widths = []
    for d in list(path)[::10]:
        if d < dlo + 3.0 or d > dhi - 3.0:          # 홈 끝에 닿는 마지막 몇 도는 자리가 점으로 줄어듦(막힘)
            continue
        regs = free_regions(d)
        c = Point(*path[d])
        reg = min(regs, key=lambda r: r.distance(c))
        widths.append(reg.area ** 0.5)
    rows.append(K.row("핀이 어느 자리에서나 두 홈에 함께 들어감(실제 윤곽의 겹친 곳이 늘 있음)",
                      len(path) > 600 and min(widths) > 0.2,
                      f"{len(path)}곳(1° 마다) 모두에서 방사 홈과 나선 홈을 핀 반지름 {PIN_R:g} mm 만큼 좁힌 띠가 겹쳐요(끊김 없는 한 길). "
                      f"홈 끝 3° 앞까지 겹친 곳 크기 {min(widths):.2f}~{max(widths):.2f} mm(핀이 노는 양, 홈 폭 {CH_W:g}·핀 {PIN_D:g}), 그 뒤로는 점으로 줄어 홈 끝에 막혀요"))
    # 4 스스로 잠김(핀을 반지름 쪽으로 밀 때) · 한 판만 돌리면 미끄러짐 → 잠금 필요
    ds = sorted(path)
    tans = []
    for a_, b_ in zip(ds[:-1], ds[1:]):
        r1, r2 = rr[a_], rr[b_]
        tans.append(abs(r2 - r1) / math.radians(abs(b_ - a_)) / ((r1 + r2) / 2))
    tmax, tmin = max(tans), min(tans)
    # 핀을 반지름 쪽으로 밀 때: 나선 벽이 판을 돌리려는 힘 = 미는 힘 곱하기 기울기, 막는 마찰 = 미는 힘 곱하기 마찰계수 → 기울기 < 마찰이면 안 돎
    back = {mu: tmax < mu for mu in MU}
    # 한 판이 다른 판을 핀으로 끌고 가려 할 때: 나선 벽이 핀을 옆으로 미는 힘 T 를 내려면 벽에 수직인 힘 N 이 있어야 하고
    #   T = N (sin a + mu cos a), 핀을 방사 홈 따라 밀어내는 힘 R = N (cos a − mu sin a). 방사 홈 벽 마찰이 막는 힘은 mu T.
    #   R > mu T 이면 핀이 홈을 따라 미끄러져 판이 끌려가지 않음. R / (mu T) 는 기울기가 클수록 작아지므로 가장 가파른 곳(tmax)에서 잼
    slip = {mu: (1.0 - mu * tmax) / (tmax + mu) / mu for mu in MU}
    rows.append(K.row("나선 기울기: 핀을 반지름 쪽으로 밀어도 판이 안 돌아감(스스로 잠김). 그러나 핀은 두 판 사이에 돌리는 힘을 전하지 못해서, 잠그지 않으면 크랭크로 돌릴 때 반지름이 저절로 바뀜",
                      all(back.values()) and all(v > 1.0 for v in slip.values()),
                      f"실제 핀 길에서 잰 나선 기울기(1도 돌 때 반지름 변화 나누기 그만큼의 둘레 길이) {tmin:.3f}~{tmax:.3f}(비탈 각 {math.degrees(math.atan(tmin)):.1f}~{math.degrees(math.atan(tmax)):.1f}도). "
                      f"마찰계수 {MU[0]}·{MU[1]} 보다 훨씬 작아서 핀을 밀어도 판은 안 돌아요. "
                      f"그런데 한 판이 핀으로 다른 판을 끌고 가려 하면, 핀을 방사 홈 따라 밀어내는 힘이 그걸 막는 마찰보다 가장 가파른 곳에서도 마찰 {MU[0]} 에서 {slip[MU[0]]:.1f}배, {MU[1]} 에서 {slip[MU[1]]:.1f}배 커서 "
                      "핀이 홈을 따라 미끄러져요. 그래서 크랭크로 쓸 때는 손잡이 꼬치로 두 판을 함께 꿰어 잠가요(다음 검사)"))
    # 5 잠금: 손잡이 꼬치가 두 판을 붙잡음
    fl = []
    for d in (0.0, -270.0, -540.0):
        fl.append(_free_lock(d))
    fmax = max(max(v) for v in fl)
    dr_lock = PITCH * fmax / 360.0
    ov_f = max(vol(at(front_body(), e) ^ handle_solid(0.0)) for e in (0.3, -0.3))
    rows.append(K.row("잠그면 두 판이 함께 돎(손잡이 꼬치가 두 판의 구멍에 꿰임)", fmax < 0.6 and ov_f > 1e-3 and dr_lock < 0.05,
                      f"잠근 채 나선 판만 돌려 보면 {fmax:.2f}° 만에 손잡이 꼬치에 막혀요(세 자리에서 잼). 그 사이 핀 반지름 변화는 {dr_lock:.3f} mm 뿐. "
                      f"방사 홈 판도 0.3° 만 돌려도 손잡이 꼬치와 겹쳐요(꼭 끼움). 손잡이로 어느 쪽으로 몇 바퀴를 돌려도 두 판의 사이 각이 그대로라 어긋남이 쌓이지 않아요"))
    # 6 겹침 0(잠근 자세 여러 개 × 돌린 각, 풀고 돌리는 중)
    worst, where, n_ = 0.0, "", 0
    poses = [(phi, d, 0.0) for d in (0.0, -90.0, -270.0, -540.0, 120.0) for phi in (0.0, 77.0, 190.0, -60.0)]
    poses += [(phi, d, PULL) for d in (-15.0, -200.0, -404.0, 133.0, -560.0) for phi in (0.0, 150.0)]
    for phi, d, pl in poses:
        s_ = state(phi, d, pl)
        keys = list(s_)
        for i, a_ in enumerate(keys):
            for b_ in keys[i + 1:]:
                v = _ov(s_[a_], s_[b_])
                if v > worst:
                    worst, where = v, f"{a_}와 {b_}"
            for b_, mb in S.items():
                v = _ov(s_[a_], mb)
                if v > worst:
                    worst, where = v, f"{a_}와 {b_}"
        n_ += 1
    rows.append(K.row("부품 겹침 0(잠근 자세 20가지, 풀고 돌리는 중 10가지; 꼬치·고리·뒤판·바닥판 포함)", worst < 0.01,
                      f"{n_}가지 자세에서 가장 큰 겹침 {worst:.4f} mm 세제곱" + (f"({where})" if worst >= 0.01 else "")))
    # 7 꼬치 놀음: 방사 홈 판이 굴대 틈만큼 옆으로 밀려도 핀이 두 홈에 들어감
    sh_ok, sh_min = True, 9.0
    for d in (0.0, -270.0, -540.0, 120.0):
        for dx, dy in ((0.2, 0.0), (-0.2, 0.0), (0.0, 0.2), (0.0, -0.2)):
            regs = free_regions(d, (dx, dy))
            c = Point(*pin_xy(d))
            near = [r for r in regs if r.distance(c) < 0.5]
            sh_ok &= bool(near)
            if near:
                sh_min = min(sh_min, max(r.area for r in near) ** 0.5)
    sk_play = (K.TURN_D - K.SKEWER_D) / 2
    rows.append(K.row("꼬치·굴대 놀음에도 핀이 두 홈에 들어감", sh_ok and J_BORE_R - J_R <= 0.2 + 1e-9,
                      f"두 판은 꼬치 둘레에서 함께 {sk_play:.2f} mm 놀지만, 방사 홈 판은 나선 판 굴대에 얹혀 있어 두 판 사이 어긋남은 굴대 틈 {J_BORE_R - J_R:.1f} mm 뿐이에요. "
                      f"방사 홈 판을 위아래·좌우로 {J_BORE_R - J_R:.1f} mm 민 16가지에서도 핀 자리가 남아요(가장 좁을 때 {sh_min:.2f} mm)"))
    # 8 핀이 빠지지 않음
    s0 = state(0.0, 0.0)
    pin = s0["핀"]
    fwd_ov = vol(pin.translate((0, 0, 0.6)) ^ s0["홈판"])
    back_ov = vol(pin.translate((0, 0, -0.6)) ^ s0["나선판"])
    out_ov = vol(pin.translate((0, 0, Z_PIN[1] - Z_PIN[0] + 0.5)) ^ s0["홈판"])
    play_f = Z_F[0] - Z_PIN[3]
    engage = (Z_PIN[1] - Z_PIN[0]) - play_f
    rows.append(K.row("크랭크 핀이 두 홈에 꿰여 빠지지 않음(실제 입체를 밀어 봄)", fwd_ov > 0.1 and back_ov > 0.1 and out_ov > 1.0 and engage >= 2.0,
                      f"핀을 앞으로 0.6 mm 밀면 테가 방사 홈 판 뒷면에 {fwd_ov:.1f} mm 세제곱 겹쳐 막히고(테 지름 {2 * FL_R:g}, 홈 폭 {CH_W:g}), 뒤로 0.6 mm 밀면 원뿔이 나선 홈 가장자리에 {back_ov:.2f} 겹쳐 막혀요. "
                      f"앞으로 놀 수 있는 양 {play_f:.1f} mm 를 다 가도 꼬리가 나선 홈에 {engage:.1f} mm 들어가 있어요(홈 깊이 {G_DEPTH:g})"))
    # 8-2 방사 홈 판이 굴대 위에서 기울어도 핀이 나선 홈에서 안 빠짐(실제 입체를 기울여 봄).
    #     핀이 바로 아래(270도)에 오게 판을 30도 돌린 자세에서, 방사 홈 판을 앞으로 a 만큼 밀고 가로축 둘레로 핀 쪽이 앞으로 가게 기울여
    #     나선 판·굴대·돌리개·꼬치·앞 고리에 닿기 전까지 가장 크게 기울인 각을 찾고, 그때 핀 자리에서 판 뒷면이 앞으로 나온 만큼 핀이 뜰 수 있다고 봄
    phi_t = 30.0
    st_t = state(phi_t, 0.0)
    pxy = pin_center(phi_t, 0.0)
    r_pin = math.hypot(*pxy)
    blockers = [st_t["나선판"], st_t["돌리개판"], S["꼬치"], S["고리"]]
    zc = (Z_F[0] + Z_F[1]) / 2

    def tilted(a, th, psi):
        """가로축을 psi 도 돌린 축 둘레로 th 도 기울이고 앞으로 a 민 방사 홈 판"""
        return (at(front_body(), phi_t).translate((-AX, -AY, -zc)).rotate((0.0, 0.0, -psi)).rotate((-th, 0.0, 0.0))
                .rotate((0.0, 0.0, psi)).translate((AX, AY, zc + a)))

    def lifted(a, th, psi):
        """핀 자리의 판 뒷면 점이 앞으로 나온 양(같은 변환을 점에 적용)"""
        x, y, z = pxy[0], pxy[1], Z_F[0] - zc
        c, s_ = math.cos(math.radians(-psi)), math.sin(math.radians(-psi))
        x, y = x * c - y * s_, x * s_ + y * c
        c, s_ = math.cos(math.radians(-th)), math.sin(math.radians(-th))
        y, z = y * c - z * s_, y * s_ + z * c
        return (z + zc + a) - Z_F[0]

    best_lift, best = 0.0, (0.0, 0.0, 0.0)
    for psi in (-60.0, -30.0, 0.0, 30.0, 60.0):
        for a in (0.0, 0.2, 0.4):
            if max(_ov(tilted(a, 0.0, psi), b_) for b_ in blockers) > 0.01:
                continue
            lo, hi = 0.0, 8.0
            for _ in range(11):
                mid = (lo + hi) / 2
                if max(_ov(tilted(a, mid, psi), b_) for b_ in blockers) > 0.01:
                    hi = mid
                else:
                    lo = mid
            lift = lifted(a, lo, psi)
            if lift > best_lift:
                best_lift, best = lift, (a, lo, psi)
    tail_left = (Z_PIN[1] - Z_PIN[0]) - (play_f + best_lift)
    rows.append(K.row("방사 홈 판이 굴대 위에서 기울어도 핀 꼬리가 나선 홈에 남음(뒤 돋을 테가 나선 판에 닿아 기울기를 막음, 실제 입체를 기울여 잼)",
                      tail_left >= 1.0,
                      f"핀이 바로 아래에 있을 때 방사 홈 판을 앞으로 0~0.4 mm 밀고 기울기 축 다섯 방향으로 기울여 보니, 가장 나쁠 때(앞으로 {best[0]:g} mm, 축 {best[2]:+.0f}도) {best[1]:.2f}도 기울면 나선 판·굴대·돌리개 허브에 닿아요. 그때 핀 자리에서 판 뒷면이 {best_lift:.2f} mm 앞으로 나와, "
                      f"핀이 테 놀음 {play_f:.1f} mm 까지 다 떠도 꼬리가 나선 홈에 {tail_left:.2f} mm 남아요(꼬리 길이 {Z_PIN[1] - Z_PIN[0]:g})"))
    # 8-3 나선 홈 판이 꼬치 놀음만큼 기울어도 가장자리가 뒤판에 안 닿음(실제 입체를 꼬치에 닿을 때까지 기울여 잼)
    zb = (Z_S[0] + Z_J1) / 2
    sp_gap, sp_th = 9e9, 0.0
    for psi in (0.0, 45.0, 90.0, 135.0):
        def sp_tilt(th):
            return (at(spiral_body(), 0.0).translate((-AX, -AY, -zb)).rotate((0.0, 0.0, -psi)).rotate((th, 0.0, 0.0))
                    .rotate((0.0, 0.0, psi)).translate((AX, AY, zb)))
        lo, hi = 0.0, 6.0
        for _ in range(12):
            mid = (lo + hi) / 2
            if _ov(sp_tilt(mid), S["꼬치"]) > 0.01:
                hi = mid
            else:
                lo = mid
        for sg in (1.0, -1.0):
            mt = sp_tilt(sg * lo)
            sp_gap = min(sp_gap, float(mt.min_gap(S["board"], 20.0)))
        sp_th = max(sp_th, lo)
    rows.append(K.row("나선 홈 판이 꼬치 둘레에서 놀음만큼 기울어도 가장자리가 뒤판에 안 닿음(뒤 고리로 띄움, 실제 입체를 기울여 잼)",
                      sp_gap >= 0.5,
                      f"나선 홈 판은 꼬치 둘레에서 가장 크게 {sp_th:.2f}도 기울 수 있어요(구멍 길이 {Z_J1 - Z_S[0]:.1f} mm, 놀음 {K.TURN_D - K.SKEWER_D:.1f} mm). "
                      f"그래도 뒤판과 {sp_gap:.2f} mm 떨어져요(뒤 고리 두께 {BRING_T:g} mm). 판이 뒤판을 비비지 않고 뒤 고리에만 기대어 돌아요"))
    # 9 살 두께
    walls = {
        "나선 판(홈·잠금 구멍)": _mw(spiral_body(), Z_G0 + 1.0),
        "나선 판 바닥(홈 아래)": _thick_at(spiral_body(), *pol(spiral_r(300.0), PHI0 - 300.0)),
        "굴대 둥근 곳(꼬치 구멍 둘레)": _mw(spiral_body(), (Z_S[1] + Z_F[1]) / 2),
        "굴대 육각(꼬치 구멍 둘레)": _mw(spiral_body(), (Z_F[1] + Z_J1) / 2),
        "돌리개 허브(육각 구멍 둘레)": _mw(knob_body(), (Z_HUB0 + Z_KN[0]) / 2),
        "돌리개 팔(육각·꼬치 구멍)": _mw(knob_body(), Z_KN[1] - 1.0),
        "돌리개 꼬치 구멍 바닥(원뿔 끝 뒤)": Z_KN[1] - KH_DEPTH - KH_CONE - Z_KN[0],
        "돌리개 앞 막음": Z_WEB,
        "잠금 구멍 바닥": _thick_at(spiral_body(), *pol(R_H, A_H)),
        "방사 홈 판(홈·창·굴대 자리)": _mw(front_body(), Z_F[0] + 1.0),
        "방사 홈 판 앞쪽": _mw(front_body(), Z_F[1] - 1.0),
        "손잡이 돋을": _mw(front_body(), (Z_HB0 + Z_F[0]) / 2),
        "핀 테 두께(가장자리)": _thick_at(pin_body(), FL_R - 0.1, 0.0),
        "핀 지름": PIN_D,
    }
    wmin = min(walls.values())
    rows.append(K.row("살 두께 2 mm 이상(실제 입체 단면)", wmin >= K.MIN_WALL - 1e-6,
                      ", ".join(f"{k} {v:.2f}" for k, v in walls.items()) + " (mm)"))
    # 10 손잡이·돌리개
    hx, hy = handle_xy(0.0)
    low_h = AY - R_H - K.SKEWER_D / 2 - K.BASE_TOP
    low_k = AY - R_K - K.SKEWER_D / 2 - K.BASE_TOP
    front_parts = max(Z_PIN[4], Z_RING[1], Z_F[1], SK_Z[1], Z_KN[1])
    gap_boss = Z_HB0 - Z_S[1]
    arm_out = R_K + KB_R                                  # 돌리개 팔이 닿는 가장 바깥 반지름
    hk_clear = (R_H - K.SKEWER_D / 2) - arm_out
    pin_kn = Z_KN[0] - Z_PIN[4]
    rows.append(K.row("손잡이·돌리개: 축에서 18 mm 이상, 꼬치 끝이 뒤판 앞 60 mm 이내, 8 mm 이상 물림, 꼬치와 바닥판 12 mm 이상, 돌리개 팔이 손잡이·핀에 안 닿음",
                      R_H >= 18 and R_K >= 18 and HANDLE_Z1 <= 60 and KNOB_Z1 <= 60 and HANDLE_Z1 > front_parts + 5 and KNOB_Z1 > front_parts + 5 and (Z_F[1] - Z_HB0) >= 8.0 and KH_DEPTH >= 8.0
                      and low_h >= 12 and low_k >= 12 and gap_boss >= 0.5 and hk_clear > 3.0 and pin_kn >= 0.8,
                      f"손잡이 꼬치는 축에서 {R_H:g} mm, 뒤판 앞 {HANDLE_Z0:g}~{HANDLE_Z1:g} mm(다른 부품은 {front_parts:g} mm 까지라 {HANDLE_Z1 - front_parts:.1f} mm 더 나와요), "
                      f"방사 홈 판에 {Z_F[1] - Z_HB0:g} mm 물려요. 가장 낮을 때 바닥판 위 {low_h:.1f} mm. 손잡이 돋을과 나선 판 앞면 사이 {gap_boss:g} mm. "
                      f"돌리개 꼬치는 축에서 {R_K:g} mm, 뒤판 앞 {KNOB_Z0:.1f}~{KNOB_Z1:.1f} mm, 돌리개 팔에 {KH_DEPTH:g} mm 물리고, 가장 낮을 때 바닥판 위 {low_k:.1f} mm. "
                      f"돌리개 팔은 축에서 {arm_out:.1f} mm 까지라 손잡이 꼬치와 늘 {hk_clear:.1f} mm 떨어져 지나가고, 핀 몸통 끝보다 {pin_kn:g} mm 앞에서 돌아요"))
    # 11 풀기: 손잡이를 당겨 빼면 나선 판이 자유롭게 돎, 그래도 방사 홈 판에 물림
    pm = 0.0
    hp = handle_solid(0.0, PULL)
    for d in np.arange(-570.0, 141.0, 5.0):
        pm = max(pm, vol(at(spiral_body(), float(d)) ^ hp))
    eng_pulled = Z_F[1] - max(Z_HB0, HANDLE_Z0 + PULL)
    rows.append(K.row("손잡이를 당기면 잠금이 풀려 나선 판이 돌고, 손잡이는 방사 홈 판에 그대로 물림",
                      pm < 1e-3 and eng_pulled >= 8.0 and HANDLE_Z0 + PULL > Z_S[1] + 0.5,
                      f"손잡이를 {PULL:g} mm 당기면 꼬치 끝이 나선 판 앞면보다 {HANDLE_Z0 + PULL - Z_S[1]:.1f} mm 앞이라, 나선 판을 {143} 자리(5° 마다) 돌려도 겹침 {pm:.4f}. 그때도 방사 홈 판에 {eng_pulled:.1f} mm 물려요"))
    # 11-2 손가락 자리: 지름 16 mm 손가락 원기둥이 꼬치 끝 15 mm 를 감쌀 때 다른 부품·뒤판·바닥판에서 12 mm 이상(실제 입체 사이 거리)
    FR, FL = 8.0, 15.0

    def finger(x, y, z1):
        return K.prism(Point(x, y).buffer(FR, 48), z1 - FL, z1)
    g_hand, w_hand, g_knob, w_knob = 9e9, "", 9e9, ""
    for d in lock_deltas():                                   # 잠그고 크랭크로 돌릴 때(잠글 수 있는 24자리 모두)
        s_ = state(0.0, float(d))
        fg = finger(*handle_xy(0.0), HANDLE_Z1)
        for nm_, m_ in [(k_, s_[k_]) for k_ in ("나선판", "홈판", "핀", "돌리개판", "돌리개")] + [(k_, S[k_]) for k_ in ("꼬치", "고리")]:
            g = float(fg.min_gap(m_, 30.0))
            if g < g_hand:
                g_hand, w_hand = g, nm_
    for d in np.arange(-570.0, 141.0, 15.0):                  # 풀고 반지름을 바꿀 때(나선 판을 −570~+140°, 15° 마다; 손잡이는 4 mm 당긴 채)
        s_ = state(0.0, float(d), PULL)
        fk = finger(*knob_xy(0.0, float(d)), KNOB_Z1)
        for nm_, m_ in [(k_, s_[k_]) for k_ in ("나선판", "홈판", "핀", "손잡이")] + [(k_, S[k_]) for k_ in ("꼬치", "고리")]:
            g = float(fk.min_gap(m_, 30.0))
            if g < g_knob:
                g_knob, w_knob = g, nm_
    g_floor = 9e9
    for phi in range(0, 360, 15):                             # 어느 각에서도 손가락이 뒤판·바닥판에서 멀리
        for z1, (x, y) in ((HANDLE_Z1, handle_xy(float(phi))), (HANDLE_Z1 + PULL, handle_xy(float(phi))), (KNOB_Z1, knob_xy(float(phi), 0.0))):
            fg = finger(x, y, z1)
            g_floor = min(g_floor, float(fg.min_gap(S["board"], 30.0)), float(fg.min_gap(S["base"], 30.0)))
    rows.append(K.row("손가락 자리: 지름 16 mm 손가락 원기둥이 꼬치 끝 15 mm 를 감쌀 때 다른 부품·뒤판·바닥판에서 12 mm 이상 "
                      "(손잡이: 잠근 24자리 모두, 돌리개: 풀고 반지름을 바꾸는 범위 전체를 15° 마다, 뒤판·바닥판: 한 바퀴 15° 마다)",
                      g_hand >= 12.0 and g_knob >= 12.0 and g_floor >= 12.0,
                      f"손잡이를 잡은 손가락은 가장 가까운 부품({w_hand})에서 {g_hand:.1f} mm, "
                      f"돌리개를 잡은 손가락은 가장 가까운 부품({w_knob})에서 {g_knob:.1f} mm, 두 손가락 모두 뒤판·바닥판에서 {g_floor:.1f} mm 떨어져요. "
                      f"돌리개는 반지름을 바꿀 때만 쓰지만 그 범위 전체(나선 판을 방사 홈 판에 대해 −570~+140°)에서 쟀어요"))
    # 12 꼬치 길이·외팔·층
    lens_ok = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS)
    zs = {k: _zbox(v) for k, v in dict(나선=spiral_body(), 홈판=front_body(), 핀=pin_body(), 돌리개=knob_body()).items()}
    rows.append(K.row("꼬치 길이(5 mm 단위)·외팔·앞뒤 쌓기",
                      lens_ok and SK_Z[1] <= 60 and SK_Z[1] - Z_RING[1] >= 1.5 and Z_RING[0] - Z_KN[1] >= 0.3 and Z_KN[1] - Z_WEB - Z_J1 >= 0.2 and Z_HUB0 - Z_F[1] >= 0.3
                      and abs(Z_S[0] - Z_BRING[1]) < 1e-9 and Z_BRING[0] >= 0.0,
                      f"가운데 꼬치 {SK_LEN} mm: 앞으로 {SK_Z[1]:g} mm(외팔, 60 mm 안; 돌리개 팔이 핀 앞에서 돌아야 해서 권장 40 보다 길어요. 굴대가 {Z_J1 - Z_S[0]:.1f} mm 를 감싸 받쳐요), 고리 끝 {Z_RING[1]:g} 보다 {SK_Z[1] - Z_RING[1]:.1f} mm 더 나와요. "
                      f"나선 판 {zs['나선'][0]:g}~{zs['나선'][1]:g}, 방사 홈 판 {zs['홈판'][0]:g}~{zs['홈판'][1]:g}, 핀 {zs['핀'][0]:g}~{zs['핀'][1]:g}, 돌리개 {zs['돌리개'][0]:g}~{zs['돌리개'][1]:g} mm(뒤판 앞면에서). "
                      f"방사 홈 판과 돌리개 허브 사이 {Z_HUB0 - Z_F[1]:.1f} mm, 굴대 앞끝과 돌리개 앞 막음 사이 {Z_KN[1] - Z_WEB - Z_J1:.1f} mm, 고리와 돌리개 사이 {Z_RING[0] - Z_KN[1]:.1f} mm, "
                      f"나선 판은 뒤 고리(두께 {BRING_T:g}) 위에 얹혀 뒤판에서 {Z_S[0]:g} mm 떠요(판이 기울어도 뒤판에 안 닿는지는 따로 잼)"))
    # 13 핀 층 사이 응력(세워 뽑음)
    pinp = make_pin()
    z_cut = Z_F[1] - Z_PIN[0]
    sl = K.D.man_slice(pinp, z_cut)
    dd = sl.bounds[2] - sl.bounds[0]
    zmod = math.pi * dd ** 3 / 32
    arm = Z_PIN[4] - Z_F[1]
    sig = PUSH_N * arm / zmod
    rows.append(K.row("세워 뽑은 크랭크 핀이 층 사이로 안 부러짐: 핀 끝을 옆으로 10 뉴턴(1 킬로그램짜리 물건 무게쯤)으로 밀 때 층 사이 1 제곱밀리미터에 걸리는 힘이 12 뉴턴 미만", sig < 12.0,
                      f"방사 홈 판 앞면에서 자른 핀 지름 {dd:.2f} mm, 거기서 핀 끝까지 {arm:g} mm. 핀 끝을 옆으로 {PUSH_N:g} 뉴턴으로 밀면 층 사이에 1 제곱밀리미터마다 {sig:.1f} 뉴턴이 걸려요(한계 12)"))
    # 14 조립 길
    s1 = state(0.0, 0.0)
    p1 = max(_ov(s1["나선판"].translate((0, 0, dz)), S["꼬치"]) for dz in (0.0, 5.0, 15.0, 30.0))
    p2 = max(max(_ov(s1["홈판"].translate((0, 0, dz)), m_) for m_ in (s1["나선판"], s1["핀"], S["꼬치"])) for dz in (0.0, 1.0, 3.0, 6.0, 10.0, 20.0, 30.0))
    p4 = max(max(_ov(s1["돌리개판"].translate((0, 0, dz)), m_) for m_ in (s1["나선판"], s1["홈판"], s1["핀"], S["꼬치"])) for dz in (0.0, 1.0, 5.0, 10.0, 20.0, 30.0))
    p_hex = _ov(at(knob_body(), 30.0), s1["나선판"])
    p3 = max(max(_ov(s1["손잡이"].translate((0, 0, dz)), m_) for m_ in (s1["나선판"], s1["홈판"], s1["핀"])) for dz in (0.0, 3.0, 10.0, 30.0))
    p_bad = _ov(at(front_body(), 8.0), s1["핀"])
    rows.append(K.row("조립 순서대로 끼울 수 있음(나선 판, 핀, 방사 홈 판, 돌리개, 손잡이를 앞에서 밀어 넣음)", max(p1, p2, p3, p4) < 0.01 and p_bad > 1.0 and p_hex > 1.0,
                      f"나선 판을 꼬치에 밀 때 {p1:.3f}, 방사 홈 판을 핀 몸통이 홈을 지나게 맞춰 굴대(육각 포함)에 밀 때 {p2:.3f}, 돌리개를 육각에 밀 때 {p4:.3f}, 손잡이를 밀 때 {p3:.3f} mm 세제곱(0 이면 안 걸려요). "
                      f"대조: 홈을 핀에서 8° 비켜 놓으면 {p_bad:.1f} 겹치고, 돌리개를 육각에서 30° 비켜 놓으면 {p_hex:.1f} 겹쳐요(육각이 돌리개와 나선 판을 함께 돌려요)"))
    # 15 서포트
    sup_ok, sup_txt = True, []
    for p in PARTS:
        mm = K.to_mesh(p["make"]())
        nz, ar, zc_ = mm.face_normals[:, 2], mm.area_faces, mm.triangles_center[:, 2]
        bad = (nz < -0.72) & (zc_ > 0.05)
        sup_ok &= (not bad.any()) and "받침은 필요 없어요" in p["pose"]
        sup_txt.append(f"{p['file'][4:-4]} {float(ar[bad].sum()):.1f}")
    rows.append(K.row("서포트(받침) 없이 뽑힘: 아래를 보는 가파른 면 없음", sup_ok,
                      "부품마다 아래를 보는 가파른 면 넓이(mm 제곱): " + ", ".join(sup_txt) + ". 핀 테 아래는 42도 기울어진 면, 돌리개 꼬치 구멍 윗면은 46도 원뿔이에요"))
    # 16 STL
    wt, sz, z0 = {}, {}, {}
    for p in PARTS:
        m_ = p["make"]()
        wt[p["file"]] = _watertight(m_)
        bb = m_.bounding_box()
        sz[p["file"]] = (bb[3] - bb[0], bb[4] - bb[1], bb[5] - bb[2])
        z0[p["file"]] = bb[2]
    rows.append(K.row("STL 이 물샐틈없고 출력판(256 mm 네모) 안, 바닥이 z=0",
                      all(wt.values()) and all(max(v) <= K.BED - 6 for v in sz.values()) and all(abs(v) < 1e-6 for v in z0.values()),
                      f"{len(PARTS)}개 중 물샐틈없음 {sum(wt.values())}개, 가장 큰 것 {max(max(v) for v in sz.values()):.1f} mm, 바닥 높이 {max(abs(v) for v in z0.values()):.3f} mm"))
    # 17 구멍
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05 and abs(J_BORE_R - J_R - 0.2) < 1e-9 and abs((CH_W - PIN_D) / 2 - 0.2) < 1e-9,
                      f"도는 구멍(나선 판 가운데·잠금 구멍·돌리개 가운데) {K.TURN_D}, 꼭 끼는 구멍(손잡이·돌리개 꼬치) {K.FIT_D}, 꼬치 {K.SKEWER_D}. 굴대 {2 * J_R:g}·굴대 자리 {2 * J_BORE_R:g}, 핀 {PIN_D:g}·홈 폭 {CH_W:g}(모두 한쪽 0.2 mm)"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    s = state(0.0, 0.0)
    st = statics()
    return dict(
        turn=0,
        view=dict(az=-30, el=18, zoom=1.1),
        steps=[
            dict(text=f"무대는 세워서 써요. 꼬치를 {SK_LEN} mm, {HANDLE_LEN} mm, {KNOB_LEN} mm 하나씩 잘라요. {H_C} 구멍에 {SK_LEN} mm 꼬치를 뒤에서 꽂고, 뒤끝이 뒤판 뒷면에서 2 mm 쯤 나오게 꾹 눌러요.",
                 add=[dict(kind="skewer", len=SK_LEN, at=H_C, solid=st["꼬치"])]),
            dict(text=f"{H_C} 꼬치에 두꺼운 고리(4 mm)를 뒤판에 닿게 밀어 넣어요. 나선 홈 판을 홈과 굴대(판 가운데에서 앞으로 솟은 기둥)가 앞을 보게 꼬치에 끼워 두꺼운 고리에 닿게 밀어요.",
                 add=[dict(kind="ring", t=4, solid=st["뒤고리"]), dict(kind="print", file="094-spiral.stl", solid=s["나선판"])]),
            dict(text="크랭크 핀의 가는 꼬리를 나선 홈의 가장 바깥 줄(왼쪽 아래)에 넣어요. 핀의 테(핀 둘레의 넓은 턱)가 판 앞면에 얹혀요. 떨어지지 않게 손가락으로 살짝 받쳐요.",
                 add=[dict(kind="print", file="094-pin.stl", solid=s["핀"])]),
            dict(text="방사 홈 판을 평평한 면이 앞을 보게 들고, 핀 몸통이 방사 홈 하나를 지나게 맞춰 굴대에 끼워요. 굴대 앞쪽 육각도 가운데 구멍을 지나가요.",
                 add=[dict(kind="print", file="094-slot.stl", solid=s["홈판"])]),
            dict(text=f"돌리개(손으로 돌리는 팔이 달린 부품)의 육각 구멍을 굴대 육각에 맞춰 끼우고(평평한 면이 앞), 앞에 얇은 고리(2 mm) 1개를 끼워요. 팔 끝 구멍에 {KNOB_LEN} mm 돌리개 꼬치를 막힐 때까지 꽂아요. 돌리개가 방사 홈 판을 막아 앞으로 안 빠져요.",
                 add=[dict(kind="print", file="094-knob.stl", solid=s["돌리개판"]), dict(kind="ring", t=2, solid=st["고리"]),
                      dict(kind="skewer", len=KNOB_LEN, at="돌리개", solid=s["돌리개"])]),
            dict(text=f"방사 홈 판의 손잡이 구멍에 {HANDLE_LEN} mm 손잡이 꼬치를 꽂아요. 나선 홈 판을 살짝 돌려 가며 밀면 꼬치가 잠금 구멍에 쑥 들어가요. 이제 두 판이 잠겼어요.",
                 add=[dict(kind="skewer", len=HANDLE_LEN, at="손잡이", solid=s["손잡이"])]),
            dict(text="손잡이로 돌려요. 두 판과 핀, 돌리개가 함께 돌고, 핀이 큰 원을 그려요. 거꾸로 돌려도 똑같이 돌아요.", add=[]),
            dict(text=f"반지름 바꾸기: 손잡이를 {PULL:g} mm 쯤 당겨 잠금을 풀어요(뽑지는 않아요). 손잡이를 붙잡은 채 돌리개 꼬치를 잡고 시계 방향으로 돌리면 핀이 방사 홈을 따라 안쪽으로 와요. 다시 손잡이를 밀어 넣어 잠그고 돌리면 핀이 작은 원을 그려요.", add=[]),
        ])
