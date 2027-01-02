# 278 오티스의 승강기 안전 정지 장치 — 출력만으로 만들기(구멍판, 세운 뒤판 정면 그대로)
# 승강대를 실로 매달아 올리고 내려요. 실이 팽팽하면 당김 막대(핀 b)가 위에 있고, 팔꿈치 레버 둘이 폴 둘을 안으로 당겨 둬요.
# 실을 놓으면 고무줄(스프링 c)이 당김 막대를 아래로 당기고, 레버가 돌며 폴이 양옆 톱니로 나가 톱니 윗면에 얹혀요.
# 스프링 c 를 고무줄로 한 까닭: 떨어지는 동안에는 막대와 추의 제 무게가 승강대와 함께 떨어져 막대를 밀지 못해요(무게추로 바꾸면 오개념).
# 원본: src/mm507/models/m278.ts, 설계표 docs/mm507-sheets/278.md.
# 좌표(mm): 뒤판 앞면 z = 0, 앞이 +z, 위가 +y. Y: 승강대 기준 높이, u: 당김 막대가 승강대에 대해 내려간 양(0 ~ 9).
import math
import os
import re
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402

NO = 278
NAME = "오티스의 승강기 안전 정지 장치"
MODEL = "m278"
DEG = math.pi / 180
RHO, G9 = 1.24e-3, 9.81e-3                              # g/mm3, N/g

# ═════════════════ 자리 ═════════════════
H_FR = ["C2", "C4", "C8", "C13", "C15", "S2", "S4", "S8", "S13", "S15"]           # 틀(기둥) 꼬치
H_GD = ["H11", "N11"]                                     # 승강대를 거는 위 꼬치 둘(세로 긴 홈, 앞에 고리)
H_LOW = "K7"                                            # 아래 꼬치 하나(판 속에서 끝남: 고리 없음, 당김 막대 뒤)
SK_LOW = 10
UMAX = 8.0
Y_LO, Y_HI = 82.0, 105.0                                # 실로 올리고 내리는 범위
SL_LO, SL_HI = 81.0, 106.0                              # 승강대 긴 홈이 허락하는 범위

# 톱니: 윗면 높이, 이 간격, 끝과 뿌리
XT, XR_, PIT = 67.0, 72.5, 9.0
TOPF = 165.0
TOPS = (34.0, 43.0, 52.0, 61.0, 70.0)
W_T = XR_ - XT

# 레버(왼쪽, 승강대 좌표)
PIV = (-41.0, -18.0)
ARM_I, ARM_D, A_I, A_D = 28.0, 23.0, 8.0, -82.0      # 옆 팔을 짧게: 두 레버 끝 사이가 손가락(16)보다 넓음

# 폴
PW_L, PW_H, PW_Y = 34.0, 12.0, -48.0                    # 길이, 높이, 밑면(승강대 좌표)
TIP_IN = -65.3
PS_X = -54.0                                            # 폴 꼬치(승강대 좌표)
PS_Y = -42.0

# 당김 막대
BAR_W = 18.5
BS = ((0.0, 7.0), (0.0, -34.0))                         # 막대를 거는 두 꼬치(승강대 좌표)
EYE_Y = 35.0
POST_B = (0.0, 25.0)                                    # 막대의 고무줄 기둥
POST_P = (0.0, -54.0)                                   # 승강대의 고무줄 기둥
POST_R = 5.0
# 고무줄(가정): 걸지 않고 접은 길이와 세기
BAND_L0, BAND_K, BAND_KS = 60.0, 0.02, (0.01, 0.035)    # mm, N/mm(보통), N/mm(약한 것, 센 것)

# ═════════════════ 앞뒤 ═════════════════
PL = (0.6, 5.6)                                         # 승강대 판
MID = (5.9, 10.9)                                       # 당김 막대, 폴
FR_T = 11.0                                             # 틀 두께
BOSS_Z = 11.2                                           # 레버 받침 통 앞
LV = (11.4, 15.9)                                       # 레버
PEG_Z0 = 7.0
PEG_R = 2.5
POST_Z = 22.0
GRV_Z = 19.5
RING_T = 2.0
SK, SK_PIV = 15, 20


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=96):
    return K.prism(circ(r, c, n), z0, z1)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def mirx(g):
    return affinity.scale(g, -1.0, 1.0, origin=(0, 0))


# ═════════════════ 연결 장치 ═════════════════
def theta(u):
    """당김 막대가 u 내려갔을 때 왼쪽 레버가 시계로 돈 각(도)"""
    return A_I - math.degrees(math.asin((ARM_I * math.sin(A_I * DEG) - u) / ARM_I))


def pt_i(u):
    a = (A_I - theta(u)) * DEG
    return (PIV[0] + ARM_I * math.cos(a), PIV[1] + ARM_I * math.sin(a))


def pt_d(u):
    a = (A_D - theta(u)) * DEG
    return (PIV[0] + ARM_D * math.cos(a), PIV[1] + ARM_D * math.sin(a))


D_OFF = pt_d(0.0)[0] - TIP_IN                           # 폴 끝에서 D 핀까지


def tip_x(u):
    """왼쪽 폴 끝 x"""
    return pt_d(u)[0] - D_OFF


OUT = TIP_IN - tip_x(UMAX)                              # 폴이 나가는 거리


# ═════════════════ 평면 윤곽 ═════════════════
@lru_cache(None)
def upright_left():
    pts = [(-87.5, K.BASE_TOP), (-XR_, K.BASE_TOP)]
    for y in TOPS:
        pts += [(-XR_, y - PIT), (-XT, y)]
        if y != TOPS[-1]:
            pts.append((-XR_, y))
    pts += [(-XT, TOPF), (-87.5, TOPF)]
    return Polygon(pts)


def fr_holes():
    return [K.hole(h) for h in H_FR]


@lru_cache(None)
def frame_outline():
    u = upright_left()
    return unary_union([u, mirx(u), box(-87.5, 150.0, 87.5, TOPF)])


def frame_plan():
    return frame_outline().difference(unary_union([K.fit_hole(*c) for c in fr_holes()]))


@lru_cache(None)
def plate_outline():
    return Polygon([(-57.0, -60.0), (57.0, -60.0), (63.5, -53.5), (63.5, 37.0), (56.5, 44.0), (-56.5, 44.0), (-63.5, 37.0), (-63.5, -53.5)])


def guide_rel(h):
    """고정 꼬치가 지나는 긴 홈(승강대 좌표)"""
    x, y = K.hole(h)
    return LineString([(x, y - SL_HI), (x, y - SL_LO)]).buffer(K.TURN_D / 2, 32)


@lru_cache(None)
def plate_slots():
    return unary_union([guide_rel(h) for h in (*H_GD, H_LOW)])


def plate_fit_holes():
    return [*BS, (PS_X, PS_Y), (-PS_X, PS_Y), PIV, (-PIV[0], PIV[1])]


def plate_plan():
    return plate_outline().difference(unary_union([plate_slots(), *(circ(K.FIT_D / 2, c, 64) for c in plate_fit_holes())]))


def rails_left():
    return [box(-60.0, PW_Y - 4.3, -36.0, PW_Y - 0.3), box(-58.0, PW_Y + PW_H + 0.3, -36.0, PW_Y + PW_H + 4.3)]


@lru_cache(None)
def rails():
    r = unary_union(rails_left())
    return unary_union([r, mirx(r)])


def bosses():
    return unary_union([circ(5.0, PIV), circ(5.0, (-PIV[0], PIV[1]))])


def eye_plan():
    return unary_union([box(-6.0, 27.0, 6.0, EYE_Y), circ(6.0, (0.0, EYE_Y))])


def bar_slots():
    """세로 긴 홈 둘(고정 꼬치)과 레버 핀이 가는 가로 홈"""
    v = [LineString([(c[0], c[1]), (c[0], c[1] + UMAX)]).buffer(K.TURN_D / 2, 32) for c in BS]
    iy = pt_i(0.0)[1]
    x0, x1 = -(PIV[0] + ARM_I), -pt_i(0.0)[0]                                 # 레버 핀 x 가 오가는 범위(13.0 ~ 13.3)
    return unary_union([*v, *(LineString([(k * x0, iy), (k * x1, iy)]).buffer(2.7, 32) for k in (-1, 1))])


@lru_cache(None)
def bar_outline():
    return unary_union([box(-BAR_W, -39.0, BAR_W, 31.0), eye_plan()])


def bar_plan():
    return bar_outline().difference(unary_union([bar_slots(), circ(1.8, (0.0, EYE_Y), 32)]))


@lru_cache(None)
def lever_left():
    """왼쪽 레버(받침이 원점, u = 0)"""
    i = (ARM_I * math.cos(A_I * DEG), ARM_I * math.sin(A_I * DEG))
    d = (ARM_D * math.cos(A_D * DEG), ARM_D * math.sin(A_D * DEG))
    return unary_union([LineString([(0, 0), i]).buffer(4.5, 24), LineString([(0, 0), d]).buffer(4.5, 24), circ(6.0), circ(4.5, i, 48), circ(4.5, d, 48)])


def lever_plan(s=-1):
    g = lever_left()
    return (g if s < 0 else mirx(g)).difference(circ(K.TURN_D / 2, n=64))


def d_slot():
    """폴의 D 핀 구멍(폴 좌표): D 핀은 거의 옆으로만 가고 높이가 조금 달라짐"""
    ys = [pt_d(float(u))[1] - PW_Y for u in np.linspace(0, UMAX, 40)]
    return LineString([(D_OFF, min(ys)), (D_OFF, max(ys))]).buffer(2.7, 32)


def pawl_slot():
    a, b = PS_X - TIP_IN, PS_X - (TIP_IN - OUT)
    return LineString([(a, PS_Y - PW_Y), (b, PS_Y - PW_Y)]).buffer(K.TURN_D / 2, 32)


BEVEL = PW_H * W_T / PIT


def pawl_outline():
    """왼쪽 폴(끝이 원점, 밑면 y 0): 끝 윗면은 톱니 비탈과 같은 기울기"""
    return Polygon([(0, 0), (PW_L, 0), (PW_L, PW_H), (BEVEL, PW_H)])


def pawl_plan(s=-1):
    g = pawl_outline().difference(unary_union([d_slot(), pawl_slot()]))
    return g if s < 0 else mirx(g)


# ═════════════════ 자세 ═════════════════
def pawl_poly(Y, u, s=-1, e=0.0):
    g = affinity.translate(pawl_outline(), tip_x(u), Y + PW_Y)
    g = g if s < 0 else mirx(g)
    return g.buffer(e, 8) if e else g


@lru_cache(None)
def frame_fat(e):
    return frame_outline().buffer(e, 8) if e else frame_outline()


@lru_cache(20000)
def umax(Y, e=0.0):
    """승강대가 Y 에 있을 때 폴이 톱니에 안 박히고 나갈 수 있는 u 의 끝"""
    f = frame_fat(e)
    bad = lambda u: pawl_poly(Y, u, -1, e).intersection(f).area > 5e-4        # noqa: E731
    if not bad(UMAX):
        return UMAX
    if bad(0.0):
        return 0.0
    lo, hi = 0.0, UMAX
    for _ in range(12):
        m = (lo + hi) / 2
        lo, hi = (lo, m) if bad(m) else (m, hi)
    return lo


CATCH = tuple(t - PW_Y + 0.02 for t in TOPS)            # 폴이 톱니 윗면에 얹힌 승강대 높이
ASM_Y = CATCH[1]                                        # 조립 그림: 둘째 이에 얹힘(폴 나감)


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def frame_local():
    m = K.prism(frame_plan(), 0.0, FR_T)
    return m - K.prism(box(-1.6, 149.0, 1.6, TOPF + 1.0), 3.0, FR_T + 1.0)          # 실이 지나는 홈(앞이 트임)


def post(c, z0):
    """고무줄 기둥: 45도 V 홈에 고무줄을 걸어요"""
    pts = [(0.0, z0), (POST_R, z0), (POST_R, GRV_Z - 1.2), (POST_R - 1.2, GRV_Z), (POST_R, GRV_Z + 1.2), (POST_R, POST_Z), (0.0, POST_Z)]
    return mf.CrossSection([pts]).revolve(96).translate((c[0], c[1], 0.0))


@lru_cache(None)
def platform_local():
    m = K.prism(plate_outline().difference(plate_slots()), *PL)
    m += K.prism(rails(), PL[1] - 0.01, MID[1])
    m += K.prism(bosses(), PL[1] - 0.01, BOSS_Z)
    m += post(POST_P, PL[1] - 0.01)
    for c in plate_fit_holes():
        m -= cyl(K.FIT_D / 2, -1.0, POST_Z + 1.0, c, 64)
    return m


@lru_cache(None)
def bar_local():
    m = K.prism(bar_plan(), *MID)
    return m + post(POST_B, MID[1] - 0.01)


@lru_cache(None)
def lever_local(s):
    i = (ARM_I * math.cos(A_I * DEG), ARM_I * math.sin(A_I * DEG))
    d = (ARM_D * math.cos(A_D * DEG), ARM_D * math.sin(A_D * DEG))
    m = K.prism(lever_plan(s), *LV)
    for p in (i, d):
        m += cyl(PEG_R, PEG_Z0, LV[0] + 0.01, (p[0] * -s, p[1]), 48)
    return m


@lru_cache(None)
def pawl_local(s):
    return K.prism(pawl_plan(s), *MID)


def ring_solid(c, z0):
    return cyl(K.RING_OD / 2, z0, z0 + RING_T, c) - cyl(K.RING_D / 2, z0 - 1, z0 + RING_T + 1, c)


@lru_cache(None)
def board_solid():
    holes = unary_union([K.fit_hole(x, y) for x, y in K.all_holes()])
    return K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(holes), -K.BOARD_T, 0.0)


Z_RG = PL[1] + 0.3                                      # 승강대 고정 꼬치 고리
Z_RB = MID[1] + 0.3                                     # 막대, 폴 꼬치 고리
Z_RP = LV[1] + 0.3                                      # 레버 꼬치 고리
Z_PIN = PL[0]                                           # 승강대에 꽂는 꼬치의 뒤 끝


@lru_cache(None)
def statics():
    d = {"뒤판": board_solid(), "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "틀": frame_local()}
    for h in H_FR:
        d[f"틀 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK)
    for h in H_GD:
        d[f"안내 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK)
        d[f"안내 고리 {h}"] = ring_solid(K.hole(h), Z_RG)
    d[f"안내 꼬치 {H_LOW}"] = sk(K.hole(H_LOW), -K.BOARD_T, -K.BOARD_T + SK_LOW)
    return d


SIDE = {-1: "왼", 1: "오른"}


def moving_parts(Y, u):
    """움직이는 것 하나하나(승강대에 딸린 꼬치와 고리까지)"""
    at = lambda m, dy=0.0: m.translate((0.0, Y - dy, 0.0))                     # noqa: E731
    d = {"승강대": at(platform_local()), "당김 막대": at(bar_local(), u)}
    for s, n in SIDE.items():
        d[f"{n} 레버"] = lever_local(s).rotate((0.0, 0.0, s * theta(u))).translate((-s * PIV[0], Y + PIV[1], 0.0))
        d[f"{n} 폴"] = pawl_local(s).translate((-s * tip_x(u), Y + PW_Y, 0.0))
        pv, ps = (-s * PIV[0], Y + PIV[1]), (-s * PS_X, Y + PS_Y)
        d[f"{n} 레버 꼬치"] = sk(pv, Z_PIN, Z_PIN + SK_PIV)
        d[f"{n} 레버 고리"] = ring_solid(pv, Z_RP)
        d[f"{n} 폴 꼬치"] = sk(ps, Z_PIN, Z_PIN + SK)
        d[f"{n} 폴 고리"] = ring_solid(ps, Z_RB)
    for k, c in enumerate(BS, 1):
        d[f"막대 꼬치 {k}"] = sk((c[0], Y + c[1]), Z_PIN, Z_PIN + SK)
        d[f"막대 고리 {k}"] = ring_solid((c[0], Y + c[1]), Z_RB)
    return d


def movers(s):
    return moving_parts(*s)


def poses():
    """(Y, u): 실로 올리고 내리기, 놓고 나서 폴이 나가기(높이마다), 놓은 채 들어 올리기(폴이 비탈을 탐)"""
    out = [(float(y), 0.0) for y in np.linspace(Y_LO, Y_HI, 13)]
    out += [(float(y), float(t * umax(round(float(y), 3)))) for y in np.linspace(87.0, Y_HI, 10) for t in (0.25, 0.5, 0.75, 1.0)]
    out += [(float(y), float(umax(round(float(y), 3)))) for y in np.linspace(CATCH[0], Y_HI, 47)]
    out += [(float(y), float(UMAX)) for y in CATCH[:3]]
    return out


# ═════════════════ 끼임 ═════════════════
def pinch_bodies(e):
    fat = lambda g: g.buffer(e, 8) if e else g                                  # noqa: E731
    gr = unary_union([circ(K.RING_OD / 2, K.hole(h), 48) for h in H_GD])
    prings = unary_union([*(circ(K.RING_OD / 2, (-s * PIV[0], PIV[1]), 48) for s in (-1, 1)), *(circ(K.RING_OD / 2, (-s * PS_X, PS_Y), 48) for s in (-1, 1)),
                          *(circ(K.RING_OD / 2, c, 48) for c in BS)])
    d = {"뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
         "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0),
         "틀": ("fix", fat(frame_outline()), FR_T),
         "안내 고리": ("fix", fat(gr), Z_RG + RING_T),
         "승강대 판": ("P", fat(plate_outline().difference(plate_slots())), PL[1]),
         "승강대 돌기": ("P", fat(unary_union([rails(), bosses(), circ(POST_R, POST_P)])), POST_Z),
         "승강대 고리": ("P", fat(prings), Z_RP + RING_T),
         "당김 막대": ("B", fat(bar_plan()), MID[1]),
         "막대 기둥": ("B", fat(circ(POST_R, POST_B)), POST_Z)}
    for s, n in SIDE.items():
        d[f"{n} 레버"] = (f"L{s}", fat(lever_plan(s)), LV[1])
        d[f"{n} 폴"] = (f"W{s}", fat(pawl_plan(s)), MID[1])
    return d


def pose(Y, u):
    d = {"P": (0.0, (0.0, Y)), "B": (0.0, (0.0, Y - u))}
    for s in (-1, 1):
        d[f"L{s}"] = (s * theta(u), (-s * PIV[0], Y + PIV[1]))
        d[f"W{s}"] = (0.0, (-s * tip_x(u), Y + PW_Y))
    return d


HOLD_Y = (87.0, Y_HI, 4)
SAME_A = "실로 올리고 내릴 때는 막대가 긴 홈 끝(u = 0)에 있어 윤곽 오차에 안 바뀜"
SAME_B = "u 는 긴 홈 끝으로 정해지고, 폴이 톱니에 걸리는 높이에서만 윤곽 오차마다 달라짐"


def pinch_paths():
    def hoist(t, e):
        return pose(t, 0.0)

    def drop(t, e, s):
        return pose(s, t * umax(round(float(s), 3), e))
    def lift(t, e):
        return pose(t, umax(round(float(t), 3), e))
    return [X.Path("놓은 채 승강대를 잡고 들어 올리기", lift, CATCH[0], Y_HI, "oneway", hand=[("P", (0.0, 0.0))], same=SAME_B),
            X.Path("실로 올리고 내리기", hoist, Y_LO, Y_HI, "swing", hand=[("B", (0.0, EYE_Y))], same=SAME_A),
            X.Path("실을 놓아 폴이 나갔다가 다시 당기기", drop, 0.0, 1.0, "swing", hand=[("B", (0.0, EYE_Y))], hold=(*HOLD_Y, "승강대 높이"), same=SAME_B)]


def pinch_plays():
    p = (K.TURN_D - K.SKEWER_D) / 2
    ends = lambda gx, gy: [(0.0, gx, 0.0), (0.0, -gx, 0.0), (0.0, 0.0, gy), (0.0, 0.0, -gy)]      # noqa: E731
    d = {"P": ends(p, 0.0), "B": ends(p, 0.0)}
    for s in (-1, 1):
        d[f"L{s}"] = ends(p, p)
        d[f"W{s}"] = ends(0.0, 0.3)
    return d


def finger_solids(path, t, e):
    if path.startswith("실로"):
        Y, u = t, 0.0
    elif path.startswith("놓은 채"):
        Y, u = t, umax(round(t, 3), e)
    else:
        Y = float(path.split("승강대 높이 ")[1].rstrip(")"))
        u = t * umax(round(Y, 3), e)
    return [*statics().values(), *moving_parts(Y, u).values()]


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, pinch_paths(), plays=pinch_plays(), rules=True, confirm=X.no_finger(finger_solids))


# ═════════════════ 힘 ═════════════════
@lru_cache(None)
def masses():
    """꽉 채워 뽑는 것으로 본 무게(g)"""
    g = lambda m: float(m.volume()) * RHO                                       # noqa: E731
    return dict(plate=g(platform_local()), bar=g(bar_local()), lever=g(lever_local(-1)), pawl=g(pawl_local(-1)))


def band(u, k=BAND_K):
    """고무줄이 막대를 아래로 당기는 힘 N"""
    return k * (POST_B[1] - POST_P[1] - u - BAND_L0)


def total_mass():
    m = masses()
    return m["plate"] + m["bar"] + 2 * m["lever"] + 2 * m["pawl"]


def fall(Y0, k=BAND_K, fric=0.05, mu=0.4, dt=2e-4):
    """Y0 에서 실을 놓음: 승강대는 g 로 떨어지고, 고무줄이 막대를 승강대에 대해 내려 폴이 나감. fric: 막대 쪽 마찰 합 N.
    돌려줌 (걸린 높이까지 떨어진 거리 mm, 걸릴 때 u) — 못 걸리면 None"""
    m = masses()
    M = m["plate"]
    mr = m["bar"] + 2 * m["pawl"] * (OUT / UMAX) ** 2 + 2 * m["lever"] * 0.5
    red = mr * M / (mr + M) / 1000.0                                            # kg
    u = v = t = 0.0
    Y = Y0
    while Y > SL_LO - 4.0:
        t += dt
        a = max(band(u, k) - fric, 0.0) / red * 1000.0                           # mm/s2
        v += a * dt
        u2 = min(u + v * dt, UMAX)
        Y2 = Y0 - 0.5 * 9810.0 * t * t
        # 폴이 이 옆에 있으면 비탈이 막음
        lim = umax(round(Y2 * 4) / 4)
        if u2 > lim:
            u2, v = max(lim, u), 0.0
        for top in TOPS:
            c = top - PW_Y
            if Y >= c > Y2 and XT * -1.0 - tip_x(u2) >= 0.8:                     # 끝이 톱니 끝 선을 0.8 넘게 지남
                return Y0 - c, u2
        u, Y = u2, Y2
    return None


# ═════════════════ 부품, 꼬치 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    m = m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))
    for tol in (0.001, 0.002, 0.004, 0.008, 0.012, 0.016, 0.02):
        q = m.as_original().simplify(tol)
        if X.watertight(q):
            return q
    return m


def flip(m):
    return m.rotate((180.0, 0.0, 0.0))


PARTS = [
    dict(file="278-frame.stl", label="틀(톱니 기둥 둘과 위 가름대)", count=1, make=lambda: flat_make(frame_local()), pose="평평한 뒷면을 바닥에 놓고 눕혀 뽑아요(서포트 없이). 벽 4겹, 채움 30퍼센트, 짙은 색"),
    dict(file="278-platform.stl", label="승강대", count=1, make=lambda: flat_make(platform_local()), pose="평평한 뒷면을 바닥에 놓고 기둥이 위로 가게 뽑아요(서포트 없이). 벽 4겹, 채움 100퍼센트(무거워야 해요), 밝은 색"),
    dict(file="278-bar.stl", label="당김 막대(핀 b)", count=1, make=lambda: flat_make(bar_local()), pose="평평한 뒷면을 바닥에 놓고 뽑아요. 벽 4겹, 채움 100퍼센트, 노란색"),
    dict(file="278-lever-l.stl", label="왼쪽 팔꿈치 레버", count=1, make=lambda: flat_make(flip(lever_local(-1))), pose="평평한 앞면을 바닥에 놓고 작은 핀 둘이 위로 서게 뽑아요. 채움 100퍼센트, 파란색"),
    dict(file="278-lever-r.stl", label="오른쪽 팔꿈치 레버", count=1, make=lambda: flat_make(flip(lever_local(1))), pose="왼쪽 레버와 같이 뽑아요"),
    dict(file="278-pawl-l.stl", label="왼쪽 폴", count=1, make=lambda: flat_make(pawl_local(-1)), pose="눕혀 뽑아요. 채움 100퍼센트, 빨간색"),
    dict(file="278-pawl-r.stl", label="오른쪽 폴", count=1, make=lambda: flat_make(pawl_local(1)), pose="왼쪽 폴과 같이 뽑아요"),
]
SKEWERS = [
    dict(len=SK, count=len(H_FR), use="틀을 뒤판에", at=list(H_FR)),
    dict(len=SK, count=len(H_GD), use="승강대를 거는 위 꼬치", at=list(H_GD)),
    dict(len=SK_LOW, count=1, use="승강대 아래 안내 꼬치", at=[H_LOW]),
    dict(len=SK, count=4, use="승강대에 꽂는 막대 꼬치 둘과 폴 꼬치 둘", at=[]),
    dict(len=SK_PIV, count=2, use="승강대에 꽂는 레버 꼬치", at=[]),
]
N_SK15, N_SK20, N_RING = len(H_FR) + len(H_GD) + 4, 2, len(H_GD) + 6
RINGS = {2: N_RING}
BUY = [("실(굵은 면실)", "40 cm"), ("가는 고무줄", "1개(납작하게 접은 길이 6 cm 안팎)")]


# ═════════════════ 학생 글 ═════════════════
GUIDE = dict(
    principle="승강대는 실에 매달려 있어요. 실이 팽팽하면 실이 당김 막대를 위로 끌어 고무줄이 늘어나고, 팔꿈치 레버 둘이 폴을 안으로 당겨 둬요. "
              "실을 놓으면 늘어났던 고무줄이 막대를 아래로 당겨요. 그러면 레버가 돌면서 폴 둘이 양옆으로 나가 톱니 윗면에 얹히고, 승강대가 멈춰요. "
              "떨어지는 동안에도 고무줄은 계속 당기기 때문에 안전 장치가 움직여요. 오늘날 엘리베이터 비상 멈춤의 시작이에요.",
    steps=[
        f"꼬치를 {SK} mm 로 {N_SK15}개, {SK_PIV} mm 로 {N_SK20}개, {SK_LOW} mm 로 1개 잘라 끝을 사포로 다듬고, 2 mm 멈춤 고리 {N_RING}개를 뽑아 둬요. 실 40 cm 를 당김 막대 위 구멍에 묶어요.",
        f"승강대를 책상에 눕혀 놓고, 뒤에서 {SK} mm 꼬치 4개를 가운데 막대 자리 둘과 폴 자리 둘에 꽂아요. {SK_PIV} mm 꼬치 2개는 둥근 받침 통 두 곳에 꽂아요. 꼬치 끝이 뒷면과 나란하면 돼요.",
        "당김 막대의 긴 홈을 가운데 꼬치 둘에 걸고, 두 폴을 아래 선반 사이에 끼워 가로 홈을 폴 꼬치에 걸어요. 폴의 뾰족한 끝이 바깥을 보고, 비스듬한 면이 위예요. 네 꼬치에 고리를 하나씩 눌러요.",
        "레버 둘을 받침 통 꼬치에 끼워요. 옆으로 누운 팔 끝의 작은 핀은 당김 막대의 가로 홈에, 아래로 내린 팔 끝의 핀은 폴의 둥근 구멍에 넣어요. 고리 2개로 눌러요.",
        "고무줄을 납작하게 접어 당김 막대의 기둥 홈과 승강대 아래 기둥 홈에 걸어요. 막대를 위로 밀었다 놓으면 저절로 내려오며 폴이 나와야 해요.",
        f"틀을 뒤판에 대고 {SK} mm 꼬치 {len(H_FR)}개를 {', '.join(H_FR)} 구멍에 앞에서 끝까지 꽂아요. {SK_LOW} mm 꼬치 1개는 {H_LOW} 구멍에 뒤판 뒷면과 나란할 때까지만 꽂아 앞으로 4 mm 남겨요. 실은 위 가름대의 홈에 앞에서 넣어요.",
        f"승강대를 틀 사이에 앞에서 대고 아래 긴 홈을 남겨 둔 꼬치에 끼워요. {SK} mm 꼬치 2개를 위의 긴 홈 둘을 지나 {', '.join(H_GD)} 구멍에 끝까지 꽂고 고리를 1개씩 눌러요. 폴이 톱니 사이에 들어가게 높이를 맞춰요.",
        "실을 손으로 잡고 천천히 위아래로 움직여 봐요. 폴이 들어가 있어 톱니에 안 닿아요. 이번에는 실을 확 놓아 보세요. 폴이 튀어나와 톱니에 걸려요. 다시 실을 당기면 폴이 들어가요.",
    ],
    ask=["실이 팽팽할 때와 놓았을 때, 당김 막대와 폴은 어디에 있나요?",
         "고무줄을 빼면 실을 놓았을 때 폴이 나올까요? 떨어지는 동안 막대의 무게는 왜 막대를 밀지 못할까요?",
         "톱니의 윗면은 평평하고 아랫면은 비스듬해요. 위로 다시 올릴 때 폴은 어떻게 지나갈까요?"],
    simplify=[
        "원본의 휘어진 판 스프링은 출력하면 부러지기 쉬워 고무줄로 바꿨어요. 당김 막대를 위에서 누르는 대신 아래에서 당기지만 하는 일은 같아요.",
        "원본의 줄과 핀과 고리는 실과 당김 막대 하나로 합쳤어요. 줄이 끊어지는 것은 실을 손에서 놓는 것으로 흉내 내요.",
        "원본의 기둥을 감싸는 안내 대신, 승강대의 세로 긴 홈을 뒤판의 꼬치 셋(위 둘, 아래 하나)에 걸었어요.",
        "레버 끝의 작은 핀이 막대의 가로 홈과 폴의 구멍에 들어가게 했어요. 그림에는 끝이 그냥 닿아 있어요.",
        "레버와 폴은 앞뒤로 겹치고, 톱니는 아래쪽 절반에만 만들었어요. 위쪽 기둥은 매끈해요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 실을 너무 천천히 늦추면 폴이 안 나와요. 확 놓아야 해요. "
         "실을 당겨도 폴이 다 안 들어가면 더 약한 고무줄로, 놓아도 폴이 안 나오면 더 센 고무줄로 바꿔요. 승강대를 앞으로 세게 당기면 고리가 빠질 수 있어요.",
)


# ═════════════════ 부러짐 ═════════════════
def zrect(b, h):
    return b * h * h / 6.0


def stress_rows():
    H = X.HOLD
    m = masses()
    zsk = math.pi * K.SKEWER_D ** 3 / 32
    # 걸린 채 승강대를 50 N 으로 누름: 폴 하나가 다 받는다고 봄
    x_tooth = (-XT + tip_x(UMAX)) / 2.0                                        # 얹힌 자리 가운데
    arm = -60.0 - x_tooth                                                      # 아래 선반 끝에서
    slot_h = K.TURN_D
    zp = (MID[1] - MID[0]) * (PW_H ** 3 - slot_h ** 3) / (6.0 * PW_H)
    fz = (FR_T / 2)
    rows = [(f"폴(걸린 승강대를 50 뉴턴으로 누름, 선반 끝에서 팔 {arm:.1f} mm, 가로 홈 자리)", H * arm / zp, X.LIM_P),
            ("폴 선반(폴이 선반을 50 뉴턴으로 누름, 판 앞면에서 폴 가운데까지)", H * ((MID[0] + MID[1]) / 2 - PL[1]) / zrect(24.0, 4.0), X.LIM_X),
            ("톱니 이(50 뉴턴이 이 끝에)", H * W_T / 2 / zrect(FR_T, PIT), X.LIM_P),
            ("틀 꼬치 하나(50 뉴턴을 꼬치 둘만 나눠 받는다고 침, 뒤판 앞면에서 틀 가운데까지)", H / 2 * fz / zsk, X.LIM_SK),
            ("당김 막대 꼬치(실을 50 뉴턴으로 당겨 긴 홈 끝이 받음, 꼬치 둘)", H / 2 * ((MID[0] + MID[1]) / 2 - PL[1]) / zsk, X.LIM_SK),
            ("당김 막대 가로 홈 자리(실 50 뉴턴 당김, 홈 양옆 살)", H / (2 * (BAR_W + pt_i(0.0)[0] - 2.7) * (MID[1] - MID[0])), X.LIM_P),
            ("실 구멍 둘레(50 뉴턴)", X.KT_HOLE * H / ((12.0 - 3.6) * (MID[1] - MID[0])), X.LIM_P),
            ("레버 팔(옆 팔 가운데를 50 뉴턴으로 누름, 두 끝이 받침)", H * ARM_I / 4 / zrect(LV[1] - LV[0], 9.0), X.LIM_P),
            ("레버 핀(폴을 50 뉴턴으로 밀 때는 폴 가로 홈 끝이 받아 핀에는 고무줄 힘만: 10 뉴턴으로 셈)", 10.0 * (LV[0] - (MID[0] + MID[1]) / 2) / (math.pi * (2 * PEG_R) ** 3 / 32), X.LIM_X),
            ("고무줄 기둥 뿌리(기둥 끝을 50 뉴턴)", H * (POST_Z - MID[1]) / (math.pi * (2 * POST_R) ** 3 / 32), X.LIM_X),
            ("승강대 아래 고무줄 기둥 뿌리(홈에 10 뉴턴)", 10.0 * (GRV_Z - PL[1]) / (math.pi * (2 * POST_R) ** 3 / 32), X.LIM_X),
            ("안내 꼬치(승강대를 옆으로 50 뉴턴, 꼬치 둘)", H / 2 * (PL[0] + PL[1]) / 2 / zsk, X.LIM_SK)]
    v = math.sqrt(2 * 9810.0 * PIT * 2)
    impact = m["plate"] * 1e-3 * (v / 1000) ** 2 / (2 * 0.0003) / 2
    rows.append((f"폴이 이에 떨어져 걸릴 때(이 두 칸 {2 * PIT:g} mm, 눌림 0.3 mm 로 어림: 폴 하나 {impact:.0f} 뉴턴) 폴 가로 홈 자리", impact * arm / zp, X.LIM_P))
    return rows


def anchors():
    zf = FR_T
    pts = {"위 가름대": [(0.0, TOPF, zf), (-87.5, TOPF, zf), (87.5, TOPF, zf)],
           "톱니 끝": [(s * XT, float(y), zf) for s in (-1, 1) for y in TOPS]}
    return X.anchor_pull(frame_outline(), fr_holes(), pts)


# ═════════════════ 검사 ═════════════════
def seen():
    def tips(s):
        Y, u = s
        x = tip_x(u)
        return [np.array((sg * (x + dx), Y + PW_Y + 2.5, MID[1] + 0.05)) for sg in (1, -1) for dx in (5.0, 7.0, 9.0)]

    def levers(s):
        Y, u = s
        out = []
        for sg in (1, -1):
            for p in (pt_i(u), pt_d(u)):
                for k in (0.3, 0.5, 0.7):
                    out.append(np.array((sg * (PIV[0] + (p[0] - PIV[0]) * k), Y + PIV[1] + (p[1] - PIV[1]) * k, LV[1] + 0.05)))
        return out

    def bar_(s):
        Y, u = s
        return [np.array((x, Y - u + y, MID[1] + 0.05)) for x, y in ((0.0, EYE_Y - 4.0), (-9.0, 0.0), (9.0, 0.0), (-9.0, -22.0), (9.0, -22.0), (-9.0, 15.0), (9.0, 15.0))]

    def teeth(s):
        return [np.array((sg * (XT + 2.0), y - 2.0, FR_T + 0.05)) for sg in (1, -1) for y in TOPS]

    def solids(s):
        return [m for n, m in {**statics(), **movers(s)}.items() if n != "뒤판"]
    eye = X.model_eye((0.0, 1.8, 7.0), (0.0, 1.7, 0.0), (0.0, 85.0, 10.0), 50.0)
    return X.seen({"폴 끝": tips, "레버": levers, "당김 막대": bar_, "톱니": teeth}, solids, [(ASM_Y, 0.0), (ASM_Y, UMAX), (Y_HI, 0.0), (Y_LO + 9, 4.5)], eye)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    holes = [*H_FR, *H_GD, H_LOW]
    m = masses()
    allm = [movers(s) for s in [(Y_LO, 0.0), (Y_HI, 0.0), (CATCH[0], UMAX), (CATCH[2], UMAX)]]
    low = min(v.bounding_box()[1] for d in allm for v in d.values())
    high = max(v.bounding_box()[4] for d in allm for v in d.values())
    rows.add("자리: 꼬치가 뒤판 구멍에, 움직이는 것은 바닥판 위 14 mm 넘게, 틀은 바닥판 윗면에서 뒤판 안",
             all(K.name_of(*K.hole(h)) == h for h in holes) and low - K.BASE_TOP >= 14.0 and frame_outline().bounds[1] >= K.BASE_TOP and frame_outline().bounds[3] <= K.BOARD_Y[1] and high < 150.0,
             f"틀 꼬치 {', '.join(H_FR)}, 승강대 꼬치 {', '.join((*H_GD, H_LOW))}. 움직이는 것 높이 {low:.1f}에서 {high:.1f} mm(가름대 밑 150)")
    gap_in = -tip_x(0.0) * -1.0
    gap_in = abs(tip_x(0.0)) and (XT - abs(tip_x(0.0)))
    over = abs(tip_x(UMAX)) - XT
    root = XR_ - abs(tip_x(UMAX))
    rows.add("요점 1: 실이 팽팽하면 폴이 톱니 끝보다 안쪽, 실을 놓아 막대가 8 mm 내려가면 폴이 톱니 윗면 위로 나감",
             gap_in >= 0.6 and over >= 3.0 and root >= 0.3,
             f"레버가 {theta(UMAX):.1f}도 돌아 폴이 {OUT:.2f} mm 이동. 들어갔을 때 톱니 끝과 틈 {gap_in:.2f}, 나갔을 때 톱니에 얹힘 {over:.2f}(뿌리와 틈 {root:.2f}) mm")
    catch = [(float(pawl_poly(c - 0.4, UMAX).intersection(frame_outline()).area), float(pawl_poly(c - 0.4, 0.0).intersection(frame_outline()).area)) for c in CATCH[:3]]
    rows.add("요점 2: 걸린 높이에서 0.4 mm 아래로 가려 하면 나간 폴은 톱니에 막히고 들어간 폴은 지나감",
             all(a > 0.5 and b < 1e-6 for a, b in catch), ", ".join(f"높이 {c:.0f}: 겹칠 넓이 나감 {a:.1f}, 들어감 {b:.1f} 제곱 mm" for c, (a, b) in zip(CATCH, catch)))
    # 떨어지는 모의
    starts = [float(v) for v in np.linspace(CATCH[1] + 0.3, Y_HI, 47)]
    info, ok = [], True
    for k, fr in ((BAND_K, 0.05), (BAND_KS[0], 0.05), (BAND_KS[1], 0.05), (BAND_KS[0], 0.08)):
        got = [fall(y, k, fr) for y in starts]
        miss = sum(g is None for g in got)
        far = max((g[0] for g in got if g), default=99.0)
        ok &= miss == 0 and far <= 2 * PIT
        info.append(f"고무줄 세기 {k * 1000:g} 밀리뉴턴/mm, 마찰 {fr:g}: 못 걸림 {miss}곳, 가장 멀리 {far:.1f} mm")
    rows.add("요점 3: 아무 높이에서 실을 놓아도 이 두 칸(18 mm) 안에 걸림(떨어짐 모의 47곳씩, 무게는 안 돕고 고무줄만 폴을 밀어냄)", ok, "; ".join(info))
    W = total_mass() * G9
    f_pawl = 0.4 * m["pawl"] * G9 * 2 * OUT / UMAX
    rows.add("고무줄 힘 범위: 매달린 승강대 무게가 고무줄보다 1.3배 넘어 실을 들면 폴이 들어가고, 놓으면 고무줄이 폴 마찰의 3배를 넘음",
             W >= 1.3 * band(0.0, BAND_KS[1]) and band(UMAX, BAND_KS[0]) >= 3 * f_pawl,
             f"움직이는 것 {total_mass():.0f} g = {W:.2f} 뉴턴. 고무줄(접은 길이 {BAND_L0:g} mm 가정)은 막대가 올라간 자리에서 {band(0.0, BAND_KS[0]):.2f}에서 {band(0.0, BAND_KS[1]):.2f}, 내려간 자리에서 {band(UMAX, BAND_KS[0]):.2f}에서 {band(UMAX, BAND_KS[1]):.2f} 뉴턴. 폴 무게의 마찰을 막대로 옮기면 {f_pawl:.3f} 뉴턴")
    # 걸린 채 다시 당겨 풀기
    N = W / 2
    need = band(UMAX, BAND_KS[1]) + m["bar"] * G9 + 2 * 0.4 * N * OUT / UMAX
    rows.add("다시 당기면 풀림: 폴에 승강대가 얹힌 채로도 실 당김이 승강대 무게를 넘기 전에 막대가 올라가 폴이 들어감(마찰 0.4)",
             need < W, f"막대를 올리는 데 드는 당김 {need:.2f} 뉴턴(센 고무줄), 승강대를 드는 당김 {W:.2f} 뉴턴. 못 올라가도 승강대가 먼저 들리면 폴은 비탈을 타고 들어감")
    up = [pawl_poly(float(y), float(umax(round(float(y), 3)))).intersection(frame_outline()).area for y in np.linspace(CATCH[0], Y_HI, 47)]
    ride = [umax(round(float(y), 3)) for y in np.linspace(CATCH[0], Y_HI, 47)]
    rows.add("놓은 채 들어 올리면 폴이 이의 비탈을 타고 들어갔다가 다시 나옴(한 번 딸깍)", max(up) < 0.01 and min(ride) < 0.4 * UMAX and max(ride) >= UMAX - 1e-6,
             f"들어 올리는 동안 막대 위치 {min(ride):.1f}에서 {max(ride):.1f} mm, 톱니와 겹침 {max(up):.4f} 제곱 mm")
    J, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 3))
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 3)]), "손가락 끼임(실로 올리고 내리기, 놓고 다시 당기기, 놓은 채 잡고 들어 올리기): 뒤판, 바닥판, 틀, 안내 고리, 승강대와 선반과 고리, 막대, 레버 둘, 폴 둘")
    rows.stress(stress_rows(), note="한 손 50 뉴턴. 실은 사서 쓰는 것이라 셈하지 않음")
    rows.pegs(anchors(), len(H_FR))
    mvs = poses()
    v, who, n = X.overlap(S0, movers, mvs)
    rows.add("실제 입체끼리 겹침 0(올리고 내리기, 놓기, 걸린 자리, 들어 올리기)", v <= X.TOL_V, f"{n}자세, 겹침 최대 {v:.4f}{'(' + who + ')' if v > 1e-6 else ''} 세제곱 mm")
    gaps = {"레버와 선반": LV[0] - MID[1], "레버와 받침 통": LV[0] - BOSS_Z, "막대와 안내 고리(옆)": 30.0 - K.RING_OD / 2 - BAR_W, "판과 뒤판": PL[0], "막대와 판": MID[0] - PL[1]}
    rows.add("스치는 틈 0.2 mm 이상", min(gaps.values()) >= 0.2 - 1e-9, ", ".join(f"{k} {v_:.2f}" for k, v_ in gaps.items()) + " mm")
    mm = movers((ASM_Y, 0.0))
    z = (0, 0, 1)
    sub = ["승강대", "막대 꼬치 1", "막대 꼬치 2", "왼 폴 꼬치", "오른 폴 꼬치", "왼 레버 꼬치", "오른 레버 꼬치", "당김 막대", "왼 폴", "오른 폴",
           "막대 고리 1", "막대 고리 2", "왼 폴 고리", "오른 폴 고리", "왼 레버", "오른 레버", "왼 레버 고리", "오른 레버 고리"]
    a1 = X.assembly([], [(k, mm[k], (0, 0, -1) if "꼬치" in k else z, 25.0) for k in sub])
    order = [("틀", S0["틀"], z, 30.0), *((f"틀 꼬치 {h}", S0[f"틀 꼬치 {h}"], z, 20.0) for h in H_FR),
             (f"안내 꼬치 {H_LOW}", S0[f"안내 꼬치 {H_LOW}"], z, 20.0),
             ("승강대 묶음", mf.Manifold.batch_boolean(list(mm.values()), mf.OpType.Add), z, 40.0),
             *((f"안내 꼬치 {h}", S0[f"안내 꼬치 {h}"], z, 30.0) for h in H_GD), *((f"안내 고리 {h}", S0[f"안내 고리 {h}"], z, 20.0) for h in H_GD)]
    od = a1 + X.assembly([S0["뒤판"], S0["바닥판"]], order)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", bad_[1] <= 0.3, f"{len(od)}가지, 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    st = {"승강대 앞": X.first_stop(mm["승강대"], [S0[f"안내 고리 {h}"] for h in H_GD], z), "막대 앞": X.first_stop(mm["당김 막대"], [mm["막대 고리 1"], mm["막대 고리 2"]], z),
          "왼 폴 앞": X.first_stop(mm["왼 폴"], [mm["왼 폴 고리"], mm["왼 레버"]], z), "왼 레버 앞": X.first_stop(mm["왼 레버"], [mm["왼 레버 고리"]], z)}
    rows.add("안 빠짐: 고리가 승강대, 막대, 폴, 레버를 막음", all(t < 2.0 and w > 0.02 for t, w in st.values()), ", ".join(f"{k} {t:.2f} mm" for k, (t, w) in st.items()) + ". 꼬치와 고리는 마찰로 버팀")
    rows.add("참고: 판정에 넣지 않은 값(합격 기준 아님)", True, "승강대나 폴을 앞으로 50 뉴턴으로 잡아당기면 마찰로만 버티는 꼬치나 고리가 빠질 수 있음(부러지거나 끼는 일은 아님)")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    vol = {p["label"].split("(")[0]: p["make"]().volume() / 1000 for p in PARTS}
    rows.add("출력물 합이 300 세제곱 cm 아래", sum(vol.values()) < 300, ", ".join(f"{k} {v_:.0f}" for k, v_ in vol.items()) + f", 합 {sum(vol.values()):.0f}")
    rows.add("꼬치 길이 5 mm 단위, 고리 속까지 닿음", -K.BOARD_T + SK >= Z_RG + RING_T and Z_PIN + SK >= Z_RB + RING_T and Z_PIN + SK_PIV >= Z_RP + RING_T and PL[0] + 3.0 <= -K.BOARD_T + SK_LOW <= PL[1],
             f"{SK} mm {N_SK15}개: 틀 끝 {-K.BOARD_T + SK:g}, 안내 끝 {-K.BOARD_T + SK:g}(고리 {Z_RG:g}에서 {Z_RG + RING_T:g}), 승강대 쪽 끝 {Z_PIN + SK:g}(고리 {Z_RB:g}에서 {Z_RB + RING_T:g}). {SK_PIV} mm {N_SK20}개 끝 {Z_PIN + SK_PIV:g}. {SK_LOW} mm 1개 끝 {-K.BOARD_T + SK_LOW:g}(승강대 판 {PL[0]:g}에서 {PL[1]:g} 속)")
    used = {}
    for t_ in (T[1], T[5], T[6]):
        for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            used[int(x_)] = used.get(int(x_), 0) + int(y_)
    want = {SK: N_SK15, SK_PIV: N_SK20, SK_LOW: 1}
    texts = [GUIDE["principle"], GUIDE["note"], *T, *GUIDE["ask"], *GUIDE["simplify"], *[q["label"] + " " + q["pose"] for q in PARTS], *[q["use"] for q in SKEWERS], *[b[0] + b[1] for b in BUY]]
    wrong = [q for q in (*X.Rows.BAD, "뉴턴", "파스칼") if any(q in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    okt = not wrong and used == want and 5 <= len(T) <= 9 and named == set(holes) and sum(s_["count"] for s_ in SKEWERS if s_["len"] == SK) == N_SK15
    rows.add("학생 글: 기호와 어려운 단위 없음, 꼬치 길이와 개수, 구멍 이름이 표와 같음", okt, "맞음" if okt else f"틀림 {wrong} {used} {want} {named}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = dict(frame=("#a8835c", "#5a4028"), plate=("#e8d3a8", "#8a6a3a"), rail=("#d6bd8a", "#8a6a3a"), bar=("#f4d35e", "#8a6a1a"), lever=("#6fa8dc", "#1e3a5f"),
           pawl=("#e06a52", "#7f1d1d"), ring=("#dbe3ec", "#64748b"), band=("#22a06b", "#14603f"), post=("#cbd5e1", "#475569"))


def front(Y, u):
    at = lambda g, dy=0.0: affinity.translate(g, 0.0, Y - dy)                   # noqa: E731
    d = {"frame": frame_plan(), "plate": at(plate_plan()), "rail": at(unary_union([rails(), bosses()])), "bar": at(bar_plan(), u),
         "posts": unary_union([at(circ(POST_R, POST_P)), at(circ(POST_R, POST_B), u)])}
    band_ = []
    for x in (-3.8, 3.8):
        band_.append(LineString([(x, Y + POST_P[1]), (x, Y - u + POST_B[1])]).buffer(1.1, 8))
    d["band"] = unary_union(band_)
    for s in (-1, 1):
        d[f"L{s}"] = affinity.translate(affinity.rotate(lever_plan(s), s * theta(u), origin=(0, 0)), -s * PIV[0], Y + PIV[1])
        d[f"W{s}"] = affinity.translate(pawl_plan(s), -s * tip_x(u), Y + PW_Y)
    d["rings"] = unary_union([*(circ(K.RING_OD / 2, (-s * PIV[0], Y + PIV[1])) for s in (-1, 1)), *(circ(K.RING_OD / 2, (-s * PS_X, Y + PS_Y)) for s in (-1, 1)),
                              *(circ(K.RING_OD / 2, (c[0], Y + c[1])) for c in BS), *(circ(K.RING_OD / 2, K.hole(h)) for h in H_GD)]).difference(
        unary_union([circ(K.SKEWER_D / 2, p) for p in [*((-s * PIV[0], Y + PIV[1]) for s in (-1, 1)), *((-s * PS_X, Y + PS_Y) for s in (-1, 1)), *((c[0], Y + c[1]) for c in BS), *(K.hole(h) for h in H_GD)]]))
    d["string"] = box(-0.6, Y - u + EYE_Y, 0.6, 172.0)
    return d


def draw_mech(f, g, keys=("frame", "plate", "rail", "W-1", "W1", "bar", "L-1", "L1", "posts", "band", "rings", "string")):
    for k in keys:
        col = COL["lever"] if k[0] == "L" else COL["pawl"] if k[0] == "W" else COL["band"] if k in ("band", "string") else COL["post"] if k == "posts" else COL["ring" if k == "rings" else k]
        if k == "string":
            col = ("#c9b48a", "#7a6a44")
        f.path(g[k], *col, 1.0)


def draw_assembly():
    f = K.Fig(1700, 1060)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습(실을 놓아 폴이 톱니에 걸린 때)", "h", "start", px=True)
    f.text(20, 52, "실이 팽팽하면 폴이 안으로 들어가고, 실을 놓으면 고무줄이 막대를 당겨 폴이 톱니 위로 나가요(흐린 선: 실을 당긴 때).", "s", "start", px=True)
    f.at(850, 950, 5.0)
    f.board()
    f.path(box(-115, 0, 115, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    g, q = front(ASM_Y, UMAX), front(ASM_Y, 0.0)
    draw_mech(f, g, ("frame", "plate", "rail"))
    f.skewer_end(*K.hole(H_LOW), name="")
    draw_mech(f, g, ("W-1", "W1", "bar", "L-1", "L1", "posts", "band", "rings", "string"))
    for k in ("W-1", "W1", "L-1", "L1", "bar"):
        f.path(q[k], "none", "#475569", 0.6)
    for h in (*H_FR, *H_GD):
        f.skewer_end(*K.hole(h), name="")
    Y = ASM_Y
    L, R = -122.0, 122.0
    f.label(0.0, 168.0, L, 170, "실(줄 a): 손으로 잡아요", "end", "s")
    f.label(-80.0, 140.0, L, 150, "톱니 기둥(A)", "end", "s")
    f.label(-58.0, Y + 12.0, L, 118, "승강대(B)", "end", "s")
    f.label(-70.0, 55.0, L, 70, "톱니(이)", "end", "s")
    f.label(tip_x(UMAX) + 10.0, Y + PW_Y + 4.0, L, 30, "왼쪽 폴(d)", "end", "s")
    f.label(6.0, Y - UMAX + 13.0, R, 150, "당김 막대(핀 b)", "start", "s")
    f.label(30.0, Y + PIV[1] + 1.0, R, 125, "팔꿈치 레버", "start", "s")
    f.label(4.0, Y - 40.0, R, 30, "고무줄(스프링 c)", "start", "s")
    f.label(-tip_x(UMAX) - 8.0, Y + PW_Y + 10.0, R, 55, "오른쪽 폴(d)", "start", "s")
    f.label(34.0, 120.0, R, 100, f"승강대 거는 꼬치({', '.join((*H_GD, H_LOW))})", "start", "s")
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1600, 1500)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}개(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"frame": (450, 400, 4.0), "platform": (1190, 340, 5.0), "bar": (1000, 900, 5.0), "lever-l": (1220, 860, 5.0), "lever-r": (1450, 860, 5.0),
          "pawl-l": (1060, 1240, 6.0), "pawl-r": (1350, 1240, 6.0)}
    for p in PARTS:
        key = p["file"][4:-4]
        m = p["make"]()
        cx, cy, s = at[key]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        f.at(cx, cy, s)
        f.text(cx, cy - hh * s - 30, p["label"].split("(")[0], "t", "middle", px=True)
        f.printed(K.D.man_plan(m), 1.0)
        for zz in (b[5] - 0.2, b[2] + 0.3):
            f.path(K.D.man_slice(m, float(zz)), "none", K.D.C["part_s"], 0.7, 0.9)
        f.dimension(-hw, -hh - 2, hw, -hh - 2, f"{2 * hw:.0f}", (0, 13))
        f.text(cx, cy + hh * s + 40, f"세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", "s", "middle", px=True)
    K.notes(f, 1420, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {SK} mm {N_SK15}개, {SK_PIV} mm {N_SK20}개, {SK_LOW} mm 1개.   멈춤 고리 2 mm {N_RING}개.", "더 살 것: 실 40 cm, 가는 고무줄 1개."])
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    Y = ASM_Y
    g = front(Y, UMAX)
    sk_in = [(0.0, Y + c[1]) for c in BS] + [(s * PS_X, Y + PS_Y) for s in (-1, 1)] + [(s * PIV[0], Y + PIV[1]) for s in (-1, 1)]
    dots = [circ(K.SKEWER_D / 2 + 0.4, p) for p in sk_in]
    frame = [g["frame"]]
    plate = [g["plate"], g["rail"]]
    a2 = [*plate, g["W-1"], g["W1"], g["bar"]]
    a3 = [*a2, g["L-1"], g["L1"]]
    unit = [*a3, g["posts"], g["band"]]
    steps = [
        dict(cap=T[0], new=[]),
        dict(cap=T[1], new=[*plate, *dots]),
        dict(cap=T[2], old=plate, new=[g["bar"], g["W-1"], g["W1"]]),
        dict(cap=T[3], old=a2, new=[g["L-1"], g["L1"]]),
        dict(cap=T[4], old=a3, new=[g["posts"], g["band"]]),
        dict(cap=T[5], new=frame, sk=[*H_FR, H_LOW]),
        dict(cap=T[6], old=frame, sk_old=[*H_FR, H_LOW], new=unit, sk=list(H_GD)),
        dict(cap=T[7], old=[*frame, *unit], sk_old=[*H_FR, *H_GD, H_LOW], arrows=[(12.0, Y + 30.0, 12.0, Y + 55.0)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=2, pw=560,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 놓은 것, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 뒤판 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S_ = GUIDE["steps"], statics()
    m = movers((ASM_Y, UMAX))
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, h, solid: dict(kind="skewer", len=n, at=h, solid=solid)           # noqa: E731
    rg = lambda solid: dict(kind="ring", t=RING_T, solid=solid)                        # noqa: E731
    buy = lambda lab, solid: dict(kind="buy", label=lab, solid=solid)                  # noqa: E731
    Y = ASM_Y
    string = mf.Manifold.cylinder(172.0 - (Y - UMAX + EYE_Y), 0.6, 0.6, 12).rotate((-90, 0, 0)).translate((0.0, Y - UMAX + EYE_Y, (MID[0] + MID[1]) / 2))
    z = GRV_Z
    bandm = mf.Manifold.batch_boolean([mf.Manifold.cube((1.8, POST_B[1] - POST_P[1] - UMAX, 1.8)).translate((x - 0.9, Y + POST_P[1], z - 0.9)) for x in (-4.9, 4.9)], mf.OpType.Add)
    return dict(turn=0, view=dict(az=26, el=12), steps=[
        dict(text=T[0], add=[buy("실 40 cm", string)]),
        dict(text=T[1], add=[pr("platform", m["승강대"]), sk_(SK, "승강대", m["막대 꼬치 1"]), sk_(SK, "승강대", m["막대 꼬치 2"]), sk_(SK, "승강대", m["왼 폴 꼬치"]), sk_(SK, "승강대", m["오른 폴 꼬치"]),
                             sk_(SK_PIV, "승강대", m["왼 레버 꼬치"]), sk_(SK_PIV, "승강대", m["오른 레버 꼬치"])]),
        dict(text=T[2], add=[pr("bar", m["당김 막대"]), pr("pawl-l", m["왼 폴"]), pr("pawl-r", m["오른 폴"]), *(rg(m[k]) for k in ("막대 고리 1", "막대 고리 2", "왼 폴 고리", "오른 폴 고리"))]),
        dict(text=T[3], add=[pr("lever-l", m["왼 레버"]), pr("lever-r", m["오른 레버"]), rg(m["왼 레버 고리"]), rg(m["오른 레버 고리"])]),
        dict(text=T[4], add=[buy("가는 고무줄", bandm)]),
        dict(text=T[5], add=[pr("frame", S_["틀"]), *(sk_(SK, h, S_[f"틀 꼬치 {h}"]) for h in H_FR), sk_(SK_LOW, H_LOW, S_[f"안내 꼬치 {H_LOW}"])]),
        dict(text=T[6], add=[*(sk_(SK, h, S_[f"안내 꼬치 {h}"]) for h in H_GD), *(rg(S_[f"안내 고리 {h}"]) for h in H_GD)]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
