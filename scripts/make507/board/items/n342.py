# 342 옛 대기압 빔 양수 기관 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m342.ts, 키트 kit/k342.ts, 설계표 docs/mm507-sheets/342.md.
# 빔이 K12 꼬치 둘레에서 시소처럼 흔들리고, 양 끝 활꼴(아치) 머리에 면실이 감겼다 풀린다. 실이 활꼴을 떠나는 점은 늘 빔 축과 같은 높이라
# 왼쪽 피스톤과 오른쪽 펌프 막대는 곧은 세로선으로 오르내린다. 증기는 없고 손이 왼쪽 손잡이를 눌러 대기압 노릇을 하며, 놓으면 펌프 추가 내려가 피스톤이 올라간다.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 빔 각은 반시계가 +(왼쪽 끝이 내려감), 0도는 수평. 원본과 다르게 한 것은 GUIDE.simplify.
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

NO = 342
NAME = "옛 대기압 빔 양수 기관"
MODEL = "m342"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_O, H_K = "K12", "K2"                                   # 빔 축, 틀 가운데 벽의 아래 꼬치
H_BR = ["J3", "L3", "J7", "L7", "J9", "L9", "J10", "L10", "K14", "K15"]    # 앞 받침(아래 여덟은 틀 가운데 벽을 함께 붙듦)
H_WL = ["B1", "F1", "B4", "F4", "P1", "T1", "P4", "T4"]  # 실린더와 펌프 통의 벽
OO = K.hole(H_O)
R = 70.0                                                 # 실 가운데의 반지름(모델 1.5 단위)
XL, XR = OO[0] - R, OO[0] + R                            # 두 실이 곧게 내려오는 세로선
AMP = 11.0                                               # 빔이 흔들리는 각(양쪽, 모델 11도)
ROPE_R = 0.5                                             # 면실 굵기의 반
ALPHA = 160.0                                            # 왼쪽 실 끝을 묶는 각(빔에서), 오른쪽은 180 - ALPHA
STROKE = R * 2 * AMP * DEG
HR = 52.0                                                # 손잡이(빔 축에서 왼쪽)
H_POST = 14.0

# 앞뒤(뒤판 앞면이 0)
Z_PL = 3.8                                               # 가운데 벽 앞면
ZB0, ZB1 = 8.0, 15.0                                     # 빔(활꼴 머리)
ZR = (ZB0 + ZB1) / 2                                     # 실의 높이 11.5
Z_HUB = 22.0                                             # 빔 통 앞 끝
Z_BR0, Z_BR1 = 24.4, 29.4                                # 앞 받침 판
Z_HEND = 44.0                                            # 손잡이 앞 끝
Z_W = 21.0                                               # 실린더와 펌프 통의 앞면

# 통
FLOOR = 11.0                                             # 통 바닥 윗면(바닥판 8 위 3 mm)
CLEAR = 17.0                                             # 피스톤이 가장 낮을 때 바닥에서 뜬 높이(손가락이 안 눌림)
RIM = 59.0                                               # 벽 위 끝
C_IN, P_IN, W_OUT = 15.0, 9.0, 25.0                      # 실린더 안 반폭, 펌프 통 안 반폭, 벽 바깥
LIP = 3.0                                                # 벽 앞 테가 안으로 나온 길이

# 멈춤 기둥
ST_R = 7.0
ST_DX, ST_DY = 30.0, -22.0                               # 빔 축에서
_c, _s = math.cos(AMP * DEG), math.sin(AMP * DEG)
ST_XB = -ST_DX * _c + ST_DY * _s                         # 빔 좌표에서 왼쪽 멈춤의 자리
LOW_W = -(ST_DX * _s + ST_DY * _c) - ST_R - 0.02         # 그 자리에서 빔 아래쪽 반폭(AMP 에서 닿음)

# 피스톤 토막, 펌프 막대(원점: 아래 끝 가운데)
H_L, H_R = 34.0, 52.0                                    # 높이
PIS_HW, BKT_HW = 14.0, 8.0                               # 피스톤, 펌프 막대의 반폭
ZP0, ZP1 = 7.5, 15.5                                     # 펌프 막대의 앞뒤(가운데가 실 높이 11.5)
HOLE_R = 1.2                                             # 실 구멍
SIGHT = {"L": "D6", "R": "R8"}                           # 빔이 수평일 때 실 구멍이 겹쳐 보이는 뒤판 구멍(묶을 때 눈금)

SK_O, SK_BR, SK_WL, SK_K, SK_HA = 35, 35, 30, 15, 25
TOP_FOOT = (-8.0, 142.8, 8.0, 167.0)                    # 앞 받침의 위 다리(빔 위)
RHO, G9 = 1.24e-3, 9.81e-3

WRAP0 = 180.0 - ALPHA                                    # 빔이 수평일 때 감긴 각 20도


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=64):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=64):
    return K.prism(circ(r, c, n), z0, z1)


def pol(r, a, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG))


def along_y(shape_xz, y0, y1):
    """(x, z) 윤곽을 y 로 늘인 입체"""
    return K.prism(shape_xz, y0, y1).transform([[1.0, 0, 0, 0], [0, 0, 1.0, 0], [0, 1.0, 0, 0]])


def sector(r0, r1, a0, a1, c=(0.0, 0.0), step=0.5):
    n = max(2, int((a1 - a0) / step) + 1)
    a = np.linspace(a0, a1, n)
    return Polygon([pol(r1, t, c) for t in a] + [pol(r0, t, c) for t in a[::-1]])


# ═════════════════ 움직임(닫힌 식) ═════════════════
def bot_l(psi):
    """피스톤 토막 아래 끝의 높이"""
    return FLOOR + CLEAR + R * (AMP - psi) * DEG


def bot_r(psi):
    """펌프 막대 아래 끝(물 푸는 판)의 높이"""
    return FLOOR + CLEAR + R * (AMP + psi) * DEG


def wrap(side, psi):
    return WRAP0 - psi if side == "L" else WRAP0 + psi


def head_y(side, psi):
    return bot_l(psi) + H_L if side == "L" else bot_r(psi) + H_R


def rope_len(side):
    return R * wrap(side, 0.0) * DEG + OO[1] - head_y(side, 0.0)


def straight(side, psi):
    """활꼴을 떠나 곧게 내려온 실의 길이(실 길이는 그대로)"""
    return rope_len(side) - R * wrap(side, psi) * DEG


def rope_points(side, psi, z=ZR, step=3.0):
    w = wrap(side, psi)
    x = XL if side == "L" else XR
    a0 = 180.0 - w if side == "L" else w
    n = max(2, int(w / step) + 1)
    if side == "L":
        arc = [pol(R, a0 + w * k / (n - 1), OO) for k in range(n)]
    else:
        arc = [pol(R, a0 - w * k / (n - 1), OO) for k in range(n)]
    anchor = (ALPHA + psi) if side == "L" else (180.0 - ALPHA + psi)
    head = head_y(side, psi) + ROPE_R + 0.02
    m = max(2, int((OO[1] - head) / 6.0) + 1)
    down = [(x, OO[1] - (OO[1] - head) * k / m) for k in range(1, m + 1)]
    return [(*p, z) for p in [pol(65.0, anchor, OO), *arc, *down]]


def cord(pts, r=ROPE_R):
    out = [mf.Manifold.batch_hull([mf.Manifold.sphere(r, 8).translate(tuple(map(float, p))) for p in (a, b)]) for a, b in zip(pts, pts[1:]) if math.dist(a, b) > 1e-6]
    return mf.Manifold.batch_boolean(out, mf.OpType.Add)


POSES = [float(a) for a in np.linspace(-AMP, AMP, 12)]


# ═════════════════ 빔 ═════════════════
ARCH_L = (155.0, 196.0)
ARCH_R = (-16.0, 25.0)
R_IN = 61.0
RF_BACK, RF_FRONT = R + 1.6, R + 1.6
R_BOT = R - ROPE_R - 0.05
GD = RF_BACK - R_BOT                                     # 홈 깊이
WINDOWS = [(162.0, 170.0), (171.5, 182.0), (183.5, 197.0)]     # 앞 테의 창(왼쪽, 빔 좌표)


def lug_plan(sgn=-1):
    x = ST_XB
    g = Polygon([(x - 11.0, 0.0), (x - 6.0, -LOW_W), (x + 6.0, -LOW_W), (x + 11.0, 0.0)])
    return g if sgn < 0 else affinity.scale(g, -1.0, 1.0, origin=(0, 0))


def bar_plan():
    body = Polygon([(-64.0, -6.0), (-20.0, -9.0), (0.0, -10.0), (20.0, -9.0), (64.0, -6.0), (64.0, 7.0), (0.0, 10.0), (-64.0, 7.0)])
    return unary_union([body, lug_plan(-1), lug_plan(1), circ(11.0)])


def beam_outline():
    """앞에서 본 빔(빔 축이 원점)"""
    return unary_union([bar_plan(), sector(R_IN, RF_BACK, *ARCH_L), sector(R_IN, RF_BACK, *ARCH_R)])


def arch_solid(a0, a1):
    """V 홈이 바깥에 난 활꼴. 반지름 방향 단면을 돌려 만듦"""
    zm0, zm1 = ZR - 0.5, ZR + 0.5
    prof = [(R_IN, ZB0), (RF_BACK, ZB0), (RF_BACK, zm0 - GD), (R_BOT, zm0), (R_BOT, zm1), (RF_FRONT, zm1 + GD), (RF_FRONT, ZB1), (R_IN, ZB1)]
    m = mf.Manifold.revolve(mf.CrossSection([[(float(a), float(b)) for a, b in prof]], mf.FillRule.NonZero), 360, a1 - a0)
    return m.rotate((0, 0, a0))


@lru_cache(None)
def beam_local():
    """빔(축이 원점, 조립 높이 z 그대로)"""
    m = K.prism(bar_plan(), ZB0, ZB1) + arch_solid(*ARCH_L) + arch_solid(*ARCH_R)
    cuts = []
    for a0, a1 in WINDOWS:
        for lo, hi in ((a0, a1), (180.0 - a1, 180.0 - a0)):
            cuts.append(K.prism(sector(R_BOT - 0.1, RF_FRONT + 1.0, lo, hi), ZR + 0.47, ZB1 + 1.0))
    for a in (ALPHA, 180.0 - ALPHA):                      # 실 끝을 묶는 구멍과 홈(앞뒤로 뚫림)
        cuts.append(K.prism(unary_union([circ(1.3, pol(65.0, a)), K.stadium(pol(65.0, a), pol(74.0, a), 1.4)]), ZB0 - 1, ZB1 + 1))
    for c in cuts:
        m -= c
    m += cyl(8.0, ZB1 - 0.01, Z_HUB)
    post = (-HR, 0.0)
    m += cyl(H_POST / 2, ZB1 - 0.01, Z_HEND, post, 96)
    m -= cyl(K.TURN_D / 2, ZB0 - 1, Z_HUB + 1)
    return m - cyl(K.FIT_D / 2, Z_HEND - SK_HA, Z_HEND + 1, post)


# ═════════════════ 틀, 앞 받침, 토막 ═════════════════
def wall_xz(inner, outer, sgn):
    """통 벽의 단면(x 는 통 가운데에서, z 앞뒤). 앞 테는 45도로 안쪽으로 나옴"""
    g = Polygon([(inner, 0.0), (outer, 0.0), (outer, Z_W), (inner - LIP, Z_W), (inner - LIP, Z_W - 2.0), (inner, Z_W - 2.0 - LIP)])
    return g if sgn > 0 else affinity.scale(g, -1.0, 1.0, origin=(0, 0))


def stop_c():
    return [(OO[0] + s * ST_DX, OO[1] + ST_DY) for s in (-1, 1)]


def plate_plan():
    return unary_union([box(-18, 8, 18, 116), box(-37, 98, 37, 116), box(-12, 100, 12, 138)])


def frame_holes():
    return [K.hole(h) for h in (H_O, H_K, *H_BR, *H_WL)]        # K14, K15 는 틀 위라 뒤판에만 뚫림


@lru_cache(None)
def frame_asm():
    m = K.prism(box(-95, K.BASE_TOP, 95, FLOOR), 0.0, 6.0) + K.prism(plate_plan(), 0.0, Z_PL)
    for x, inner in ((XL, C_IN), (XR, P_IN)):
        m += K.prism(box(x - W_OUT, K.BASE_TOP, x + W_OUT, FLOOR), 0.0, Z_W)
        for sgn in (-1, 1):
            m += along_y(wall_xz(inner, W_OUT, sgn), FLOOR - 0.01, RIM).translate((x, 0, 0))
    for c in stop_c():
        m += cyl(ST_R, Z_PL - 0.01, ZB1, c, 96)
    for c in frame_holes():
        m -= cyl(K.FIT_D / 2, -1, 60, c)
    return m


def legs_plan():
    """가운데 벽 앞에 닿는 두 다리"""
    return unary_union([box(-15, FLOOR, -5, 117.0), box(5, FLOOR, 15, 117.0)])


def strap_plan():
    return unary_union([legs_plan(), box(-15, 80, 15, 117.0), Polygon([(-15, 116.5), (15, 116.5), (10, OO[1]), (-10, OO[1])]), circ(10.0, OO),
                        box(-8, OO[1], 8, TOP_FOOT[3])])


@lru_cache(None)
def bearing_asm():
    m = K.prism(legs_plan(), Z_PL, Z_BR0 + 0.01) + K.prism(box(*TOP_FOOT), 0.0, Z_BR0 + 0.01) + K.prism(unary_union([strap_plan(), box(*TOP_FOOT)]), Z_BR0, Z_BR1)
    for h in (H_O, H_K, *H_BR):
        m -= cyl(K.FIT_D / 2, -1, 60, K.hole(h))
    return m


def hole_h(side):
    """토막 아래 끝에서 실 구멍까지의 높이: 빔이 수평일 때 뒤판 구멍 SIGHT 의 높이에 옴"""
    return K.hole(SIGHT[side])[1] - (bot_l(0.0) if side == "L" else bot_r(0.0))


def piston_plan(e=0.0):
    g = unary_union([box(-PIS_HW, 0, PIS_HW, 14), box(-4, 13, 4, 27), box(-7, 26, 7, H_L)]).difference(unary_union([circ(HOLE_R, (0, hole_h("L"))), circ(3.5, (-7, 7)), circ(3.5, (7, 7))]))
    return g.buffer(e, 8) if e else g


def pump_plan(e=0.0):
    g = box(-BKT_HW, 0, BKT_HW, H_R).difference(circ(HOLE_R, (0, hole_h("R"))))
    return g.buffer(e, 8) if e else g


@lru_cache(None)
def piston_local():
    return K.prism(piston_plan(), ZB0, ZB1)


@lru_cache(None)
def pump_local():
    """곧은 무거운 막대. 앞면의 얕은 홈으로 아래 물 푸는 판, 가는 막대, 위 추를 나타냄(윤곽에는 턱이 없어 손가락이 안 걸림)"""
    cut = unary_union([box(s * 3.0, 9.0, s * 9.0, 22.0) for s in (-1, 1)])
    return K.prism(pump_plan(), ZP0, ZP1) - K.prism(cut, ZP1 - 1.0, ZP1 + 1.0)


# ═════════════════ 놓인 입체 ═════════════════
def ring(c, z, t=2.0):
    return cyl(K.RING_OD / 2, z, z + t, c) - cyl(K.RING_D / 2, z - 1, z + t + 1, c)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def board_sk(c, length):
    return sk(c, -K.BOARD_T, -K.BOARD_T + length)


@lru_cache(None)
def statics():
    holes = frame_holes()
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(unary_union([K.fit_hole(*c) for c in holes])), -K.BOARD_T, 0),
         "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "틀": frame_asm(), "앞 받침": bearing_asm(),
         "빔 축 꼬치": board_sk(OO, SK_O), "빔 뒤 고리": ring(OO, Z_PL, 4.0), "빔 앞 고리": ring(OO, Z_HUB + 0.2),
         "벽 꼬치 K2": board_sk(K.hole(H_K), SK_K)}
    for h in H_BR:
        d[f"받침 꼬치 {h}"] = board_sk(K.hole(h), SK_BR)
    for h in H_WL:
        d[f"통 꼬치 {h}"] = board_sk(K.hole(h), SK_WL)
    return d


def place(m, ang, c):
    return m.rotate((0, 0, ang)).translate((c[0], c[1], 0))


def hand_at(psi):
    return pol(HR, 180.0 + psi, OO)


def movers(psi, ropes=True):
    d = {"빔": place(beam_local(), psi, OO), "손잡이 속심": sk(hand_at(psi), Z_HEND - SK_HA, Z_HEND),
         "피스톤 막대": piston_local().translate((XL, bot_l(psi), 0)), "펌프 막대": pump_local().translate((XR, bot_r(psi), 0))}
    if ropes:
        d["왼쪽 실"] = cord(rope_points("L", psi))
        d["오른쪽 실"] = cord(rope_points("R", psi))
    return d


# ═════════════════ 무게 ═════════════════
def mass_of(m, infill=0.15):
    """벽 4겹(위아래 1 mm 는 꽉 참)과 속 infill 일 때의 무게 g"""
    b, out = m.bounding_box(), 0.0
    for z in np.arange(b[2] + 0.25, b[5], 0.5):
        g = K.D.man_slice(m, float(z))
        if not g.is_empty:
            solid = 0.0 if min(z - b[2], b[5] - z) < 1.0 else (1.0 - infill) * g.buffer(-X.WALL).area
            out += (g.area - solid) * 0.5
    return out * RHO


def com_of(m):
    """z 조각으로 잰 무게 가운데(속이 고르게 찬 것으로)"""
    b, sx, sy, a = m.bounding_box(), 0.0, 0.0, 0.0
    for z in np.arange(b[2] + 0.25, b[5], 0.5):
        g = K.D.man_slice(m, float(z))
        if not g.is_empty:
            c = g.centroid
            sx, sy, a = sx + c.x * g.area, sy + c.y * g.area, a + g.area
    return sx / a, sy / a


@lru_cache(None)
def weights():
    """(피스톤 토막, 펌프 막대(채움 100), 빔, 손잡이 속심) g"""
    return (mass_of(piston_local()), mass_of(pump_local(), 1.0), mass_of(beam_local()), math.pi * (K.SKEWER_D / 2) ** 2 * SK_HA * 0.7e-3)


def beam_com():
    return com_of(beam_local())


def balance(psi, mu, m_l=None):
    """빔을 오른쪽(펌프 쪽)으로 내리려는 돌림힘과 축 마찰 돌림힘 N mm"""
    ml, mr, mb, mh = weights()
    ml = ml if m_l is None else m_l
    cx, cy = beam_com()
    bx = cx * math.cos(psi * DEG) - cy * math.sin(psi * DEG)
    hx = -HR * math.cos(psi * DEG)
    T = -(mr * R - ml * R + mb * bx + mh * hx) * G9          # 반시계가 +: 오른쪽이 무거우면 빼기
    fr = (ml + mr + mb + mh) * G9 * mu / math.hypot(1.0, mu) * K.TURN_D / 2
    return -T, fr


def drag(W, mu):
    """토막이 벽이나 테에 무게의 몇 도(5도) 기울어 닿을 때의 끌림"""
    return mu * W * math.tan(5.0 * DEG)


J_O = X.Journal((ZB0, ZB0 + 2.0), (Z_HUB - 2.0, Z_HUB), (K.TURN_D / 2, K.TURN_D / 2), 5.0, 5.0)


def hands(psi, way):
    a = 180.0 + psi
    mid = (HR * math.cos(a * DEG), HR * math.sin(a * DEG), Z_HEND - 7.5)
    end = (mid[0], mid[1], Z_HEND)
    d = (-way * math.sin(psi * DEG), way * math.cos(psi * DEG), 0.0)
    return X.pushes(mid, end, d)


@lru_cache(None)
def hand_table():
    ml, mr, mb, mh = weights()
    cx, cy = beam_com()
    out = {}
    for mu in X.MUS:
        worst = {}
        for psi in (-AMP, 0.0, AMP):
            c, s = math.cos(psi * DEG), math.sin(psi * DEG)
            loads = [((0.0, -ml * G9, 0.0), (-R, 0.0, ZR)), ((0.0, -(mr * G9 + 1.0), 0.0), (R, 0.0, ZR)),
                     ((0.0, -mb * G9, 0.0), (cx * c - cy * s, cx * s + cy * c, ZR))]
            for way in (1.0, -1.0):
                for k, v in X.turn_need(J_O, mu, hands(psi, way), loads=loads).items():
                    worst[k] = max(worst.get(k, 0.0), v)
        out[mu] = worst
    return out


# ═════════════════ 부품, 꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


PARTS = [
    dict(file="342-beam.stl", label="빔(활꼴 머리 두 개와 손잡이 기둥이 한 몸)", count=1, make=lambda: flat_make(beam_local()), pose="평평한 뒷면을 바닥에 놓고 손잡이 기둥이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="342-frame.stl", label="틀(실린더, 펌프 통, 가운데 벽, 멈춤 기둥이 한 몸)", count=1, make=lambda: flat_make(frame_asm()), pose="평평한 뒷면을 바닥에 놓고 통 벽이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="342-bearing.stl", label="앞 받침(빔 축의 앞 끝을 붙드는 다리 셋 판)", count=1, make=lambda: flat_make(bearing_asm().rotate((180, 0, 0))), pose="판의 앞면을 바닥에 놓고 다리 셋이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="342-piston.stl", label="피스톤 토막(피스톤, 막대, 머리가 한 몸)", count=1, make=lambda: flat_make(piston_local()), pose="눕혀서 뽑아요(서포트 없이)"),
    dict(file="342-pump.stl", label="펌프 막대(물 푸는 판, 막대, 추가 한 몸)", count=1, make=lambda: flat_make(pump_local()), pose="홈이 있는 면이 위로 가게 눕혀서 채움 100퍼센트로 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_O, count=1, use="빔 축 꼬치", at=[H_O]),
    dict(len=SK_BR, count=len(H_BR), use="앞 받침 꼬치", at=list(H_BR)),
    dict(len=SK_WL, count=len(H_WL), use="실린더와 펌프 통 꼬치", at=list(H_WL)),
    dict(len=SK_HA, count=1, use="손잡이 속심 꼬치", at=["손잡이 기둥"]),
    dict(len=SK_K, count=1, use="가운데 벽 아래 꼬치", at=[H_K]),
]
RINGS = {2: 1, 4: 1}
ROPE_CM = int(math.ceil((rope_len("L") + rope_len("R") + 2 * 60.0) / 50.0)) * 5
BUY = [("면실(굵기 1 mm 안팎, 미끄러운 나일론 실은 피해요)", f"{ROPE_CM} cm 1줄")]


def _by_len():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return by


CUT_TXT = ", ".join(f"{n} mm {c}개" for n, c in sorted(_by_len().items(), reverse=True))

GUIDE = dict(
    principle="빔 끝의 활꼴 머리는 빔 축을 가운데로 둥근 모양이라, 빔이 흔들려도 실이 활꼴을 떠나는 자리는 늘 같은 높이, 같은 자리예요. "
              "그래서 실이 활꼴에 감기고 풀리는 만큼 피스톤과 펌프 막대가 곧게 오르내려요. 실은 당기기만 하니까 매단 무게가 늘 팽팽하게 해요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 면실 {ROPE_CM} cm를 준비해 반으로 잘라요.",
        f"틀을 뒤판 앞에 대고 {SK_WL} mm 꼬치 4개를 B1, F1, B4, F4 구멍에 꽂아요.",
        f"{SK_WL} mm 꼬치 4개를 P1, T1, P4, T4 구멍에 더 꽂아요. 가운데 벽 아래 K2 구멍에는 {SK_K} mm 꼬치 1개를 꽂아요.",
        f"K12 구멍에 {SK_O} mm 꼬치 1개를 가운데 벽을 지나 뒤판까지 꽂아요. 4 mm 멈춤 고리, 빔, 2 mm 멈춤 고리를 차례로 끼워요.",
        f"앞 받침을 K12 꼬치 끝에 끼우고, {SK_BR} mm 꼬치 6개를 J3, L3, J7, L7, J9, L9 구멍에 앞에서 꽂아요.",
        f"{SK_BR} mm 꼬치 4개를 J10, L10, K14, K15 구멍에 더 꽂아요. {SK_HA} mm 꼬치 1개는 손잡이 기둥에 끝까지 꽂아요.",
        "빔 왼쪽 끝을 들고 피스톤 토막을 왼쪽 통에 위에서 넣어요. 실 끝에 매듭을 두 번 지어 왼쪽 활꼴의 작은 구멍 뒤에서 앞으로 빼고 테 홈에 걸어요. 빔을 12번 줄과 나란하게 잡고, 머리의 실 구멍이 D6 구멍 앞에 겹치게 팽팽하게 묶어요. 친구가 빔을 잡아 주면 쉬워요.",
        "빔 오른쪽 끝을 들고 펌프 막대를 오른쪽 통에 넣어요. 오른쪽 실도 같은 방법으로 걸고, 빔을 수평으로 잡은 채 막대의 실 구멍이 R8 구멍 앞에 겹치게 팽팽하게 묶어요.",
        "손을 놓으면 무거운 펌프 막대가 내려가고 피스톤이 올라가요. 왼쪽 손잡이를 천천히 눌러 대기압이 피스톤을 누르는 것처럼 펌프 막대를 들어 올려요.",
    ],
    ask=["활꼴 머리가 없이 빔 끝에 실을 바로 묶으면 피스톤 막대는 어떤 길로 움직일까요?",
         "손을 놓으면 왜 늘 피스톤 쪽이 올라갈까요? 실이 헐거워지면 어떤 일이 생길까요?"],
    simplify=[
        "증기, 찬물 분사, 밸브, 보일러는 만들지 않았어요. 진짜 기관에서는 바깥 공기가 피스톤을 누르지만 여기서는 손이 손잡이를 눌러요.",
        "원본의 쇠사슬은 면실로 바꿨어요. 면실이 홈에서 보이게 활꼴 앞 테에 창을 냈어요.",
        f"구멍 격자에 맞춰 빔 축을 K12에 두고 실이 내려오는 선을 축에서 {R:g} mm로 했어요. 원본 모델의 1.5를 그대로 옮기면 75 mm라 5 mm 줄였어요.",
        f"실린더와 펌프 통은 둥근 통 대신 앞이 트인 벽이에요. 앞 테가 토막이 빠지지 않게 막아요. 피스톤 아래는 손가락이 눌리지 않게 {CLEAR:g} mm 넘게 띄웠어요.",
        "펌프 막대, 추, 물 푸는 판은 곧은 막대 하나로 뽑아 채움을 꽉 채워요. 통 밖으로 턱이 나오면 손가락이 걸려서 앞면 홈으로만 나눴어요.",
        "원본의 왕기둥과 엇갈린 버팀대는 뺐어요. 그 자리에 앞 받침의 위 다리가 서서 받침이 뒤판에서 안 뽑혀요.",
        "원본의 벽과 뒤 베어링은 가운데 벽 판 하나로, 앞 베어링은 두 다리 판으로 바꿨어요. 건물 들보는 뒤판이 대신해요.",
        "원본에는 없는 손잡이를 빔 왼쪽에 달고, 빔이 11도까지만 흔들리게 멈춤 기둥 두 개를 넣었어요.",
    ],
    note="모든 부품이 서포트 없이 뽑혀요. 벽 4겹, 채움 15퍼센트로 해요. 펌프 막대만 채움 100퍼센트로 뽑아요. "
         "활꼴 홈에 실오라기나 덩어리가 있으면 사포로 살짝 문질러요. 실이 헐거우면 다시 묶어요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 끼임 ═════════════════
def pinch_bodies(e):
    fat = lambda g: g.buffer(e, 8) if e else g                                  # noqa: E731
    walls = [box(x + s * inner, K.BASE_TOP, x + s * W_OUT, RIM) if s > 0 else box(x - W_OUT, K.BASE_TOP, x - inner, RIM) for x, inner in ((XL, C_IN), (XR, P_IN)) for s in (-1, 1)]
    floors = [box(x - W_OUT, K.BASE_TOP, x + W_OUT, FLOOR) for x in (XL, XR)]
    return {"빔": ("B", fat(beam_outline()), ZB1),
            "손잡이 기둥": ("B", fat(circ(H_POST / 2, (-HR, 0))), Z_HEND),
            "빔 통": ("B", fat(circ(8.0)), Z_HUB),
            "피스톤 막대": ("L", piston_plan(e), ZB1),
            "펌프 막대": ("R", pump_plan(e), 19.0),
            "통 벽과 바닥": ("fix", fat(unary_union([*walls, *floors, box(-95, K.BASE_TOP, 95, FLOOR)])), Z_W),
            "멈춤 기둥": ("fix", fat(unary_union([circ(ST_R, c) for c in stop_c()])), ZB1),
            "앞 받침": ("fix", fat(strap_plan()), Z_BR1),
            "앞 받침 위 다리": ("fix", fat(box(*TOP_FOOT)), Z_BR1),
            "앞 고리": ("fix", fat(circ(K.RING_OD / 2, OO)), Z_HUB + 2.2),
            "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0),
            "통 앞 테": ("fix", fat(unary_union([box(min(x + s * (i - LIP), x + s * i), FLOOR, max(x + s * (i - LIP), x + s * i), RIM) for x, i in ((XL, C_IN), (XR, P_IN)) for s in (-1, 1)])), Z_W),
            "통 꼬치 끝": ("fix", fat(unary_union([circ(K.SKEWER_D / 2, K.hole(h)) for h in H_WL])), SK_WL - K.BOARD_T),
            "벽 꼬치 끝": ("fix", fat(circ(K.SKEWER_D / 2, K.hole(H_K))), SK_K - K.BOARD_T),
            "받침 꼬치 끝": ("fix", fat(unary_union([circ(K.SKEWER_D / 2, K.hole(h)) for h in (H_O, *H_BR)])), SK_BR - K.BOARD_T),
            "가운데 벽 판": ("fix", fat(plate_plan()), Z_PL),
            "뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0)}


PINCH_SKIP = {frozenset(("빔", "앞 고리")): "제 축에 끼운 고리",
              frozenset(("빔 통", "앞 고리")): "제 축에 끼운 고리",
              frozenset(("빔", "앞 받침")): f"앞 받침 판은 빔 앞면에서 {Z_BR0 - ZB1:g} mm 앞에 있고 다리와 위 다리는 빔과 같은 높이라 아래 다리 짝으로 따로 셈",
              frozenset(("빔 통", "앞 받침")): "빔 통 앞 끝과 받침 판 사이는 고리 하나 2.4 mm 라 손가락이 못 들어감"}


def loop_path():
    def fn(t, e):
        return {"B": (t, OO), "L": (0.0, (XL, bot_l(t))), "R": (0.0, (XR, bot_r(t)))}
    return X.Path("손잡이를 눌렀다 놓음", fn, -AMP, AMP, "swing", hand=[("B", (-HR, 0.0))], same="실 길이와 빔 각으로만 정해지고 뽑기 오차에 안 바뀜")


def solids_for_finger(path, t, e):
    return [*statics().values(), *movers(min(max(t, -AMP), AMP), ropes=False).values()]


WHY_PLAY = {"B": "꼬치를 도는 틈 0.2 mm 라 윤곽 오차 0.3 mm 안", "L": "실에 매달려 있어 손가락이 밀면 옆으로 그냥 비켜남", "R": "실에 매달려 있어 손가락이 밀면 옆으로 그냥 비켜남"}


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, [loop_path()], skip=PINCH_SKIP, no_play=WHY_PLAY, rules=True, confirm=X.no_finger(solids_for_finger))


@lru_cache(None)
def legs_nip():
    """빔과 앞 받침 다리(판을 뺀 것)"""
    def bodies(e):
        b = pinch_bodies(e)
        g = unary_union([legs_plan(), box(*TOP_FOOT)])
        return {"빔": b["빔"], "앞 받침 다리": ("fix", g.buffer(e, 8) if e else g, Z_BR1)}
    return X.Pinch(bodies, [loop_path()], no_play=WHY_PLAY, rules=True, confirm=X.no_finger(solids_for_finger))


# ═════════════════ 요점 보임 ═════════════════
def seen():
    def rope(side):
        def f(t):
            x = XL if side == "L" else XR
            head = head_y(side, t)
            out = [np.array([x, y, ZR + ROPE_R + 0.05]) for y in np.arange(head + 1.0, OO[1] - 1.0, 2.0)]
            w = wrap(side, t)
            for d in np.arange(1.0, w, 1.5):
                a = 180.0 - d if side == "L" else d
                out.append(np.array([*pol(R, a, OO), ZR + ROPE_R + 0.05]))
            return out
        return f

    def plate(x, fn, hw, y0, y1, z):
        return lambda t: [np.array([x + dx, fn(t) + dy, z]) for dx in np.linspace(-hw, hw, 5) for dy in np.linspace(y0, y1, 4)]

    items = {"왼쪽 실(감긴 곳과 곧은 곳)": rope("L"), "오른쪽 실(감긴 곳과 곧은 곳)": rope("R"), "피스톤": plate(XL, bot_l, 9.0, 2.0, 12.0, ZB1 + 0.05),
             "펌프 추": plate(XR, bot_r, 6.0, H_R - 18, H_R - 8, ZP1 + 0.05)}

    def solids(t):
        return [m for k, m in {**statics(), **movers(t)}.items() if k not in ("뒤판", "바닥판", "왼쪽 실", "오른쪽 실")]
    eye = X.model_eye((0.0, 1.95, 6.2), (0.0, 1.70, 0.15), (0.0, 85.0, ZR), 50.0)
    return X.seen(items, solids, [float(t) for t in np.linspace(-AMP, AMP, 5)], eye)


# ═════════════════ 받침과 응력 ═════════════════
def pulls():
    foot = unary_union([plate_plan(), box(-95, K.BASE_TOP, 95, FLOOR), box(XL - W_OUT, K.BASE_TOP, XL + W_OUT, RIM), box(XR - W_OUT, K.BASE_TOP, XR + W_OUT, RIM)])
    pts = [(x + s * W_OUT, RIM, Z_W) for x in (XL, XR) for s in (-1, 1)] + [(c[0], c[1], ZB1) for c in stop_c()]
    a = X.anchor_pull(foot, [K.hole(h) for h in (H_K, *H_WL, *H_BR) if h not in ("K14", "K15")], {"통 벽 위 끝과 멈춤 기둥": pts})
    b = X.anchor_pull(unary_union([legs_plan(), box(*TOP_FOOT)]), [K.hole(h) for h in H_BR], {"앞 받침의 축 자리와 위 끝": [(OO[0], OO[1], Z_BR1), (0.0, TOP_FOOT[3], Z_BR1)]})
    return {**a, **b}


def axle_stress():
    """손잡이를 50 뉴턴으로 누를 때(힘은 손잡이 앞쪽, 빔 통 두 끝이 꼬치를 누름) 뒤판과 앞 받침 두 곳에 걸친 빔 축 꼬치의 굽힘 응력"""
    F, zf, z1, z2, zc = X.HOLD, Z_HEND - 7.5, ZB0, Z_HUB, (Z_BR0 + Z_BR1) / 2
    r2 = F * (zf - z1) / (z2 - z1)
    r1 = F - r2
    c = (r2 * z2 + r1 * z1) / zc
    b = F - c
    M = max(abs(b * z1), abs(b * z2 - r1 * (z2 - z1)), abs(c * (zc - z2)))
    return M / (math.pi * K.SKEWER_D ** 3 / 32)


def arm_stress():
    """빔 팔: 활꼴 끝을 50 뉴턴으로 누르고 멈춤 자리에서 막힐 때, 활꼴에서 멈춤까지 1 mm 마다 잘라 판 안에서 굽는 응력의 가장 큰 값"""
    plan, worst = bar_plan(), 0.0
    for x in np.arange(-61.0, -abs(ST_XB) + 0.5, 1.0):
        h = plan.intersection(box(x - 0.05, -40, x + 0.05, 40)).area / 0.1
        worst = max(worst, X.HOLD * (x + R) / X.slab(ZB1 - ZB0, h))
    return worst


def stress_rows():
    H, d = X.HOLD, K.SKEWER_D
    Fs = H * HR / ST_DX                                                      # 손잡이를 누른 채 멈춤에 닿을 때
    out = [("빔 축 꼬치(손잡이를 누를 때, 앞 받침과 뒤판에 걸침)", axle_stress(), X.LIM_SK),
           ("빔 팔(활꼴 끝을 누르고 멈춤에서 막힐 때, 판 안에서 굽음)", arm_stress(), X.LIM_P),
           ("빔 가운데(손잡이를 누르고 반대쪽이 막힐 때)", H * HR / X.slab(ZB1 - ZB0, 20.0), X.LIM_P),
           ("멈춤 기둥 뿌리(손잡이를 세게 눌러 멈춤에 닿을 때)", X.post_stress(Fs * (ZR - Z_PL), ST_R), X.LIM_X),
           ("손잡이 기둥 뿌리(앞 끝을 옆으로 밀 때, 속에 꼬치)", X.post_stress(H * (Z_HEND - ZB1 - 7.5), H_POST / 2, K.FIT_D / 2), X.LIM_X),
           ("통 벽을 옆으로 밀 때(벽 뿌리)", H * (RIM - FLOOR) / X.slab(Z_W, W_OUT - C_IN), X.LIM_P),
           ("통 벽을 앞으로 당길 때(층 사이)", H * (RIM - FLOOR) / X.slab(W_OUT - C_IN, Z_W), X.LIM_X),
           ("앞 받침 목(옆으로 밀 때, 아래 다리까지)", H * (OO[1] - 117.0) / X.slab(Z_BR1 - Z_BR0, 20.0), X.LIM_P),
           ("앞 받침 꼬치 구멍(빔 축이 누름)", 1.5 * H / (d * (Z_BR1 - Z_BR0)), X.LIM_P)]
    return out


# ═════════════════ 검사 ═════════════════
def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    used = [H_O, H_K, *H_BR, *H_WL]
    bb = [m.bounding_box() for m in (frame_asm(), bearing_asm())] + [v.bounding_box() for t in (-AMP, AMP) for v in movers(t).values()]
    rows.add("자리: 꼬치가 뒤판 구멍에(겹치는 구멍 없음), 모든 것이 뒤판 가로 폭 안이고 바닥판 위", all(K.name_of(*K.hole(h)) == h for h in used) and len(set(used)) == len(used)
             and min(b[0] for b in bb) >= K.BOARD_X[0] and max(b[3] for b in bb) <= K.BOARD_X[1] and min(b[1] for b in bb) >= K.BASE_TOP - 1e-6 and max(b[4] for b in bb) <= K.BOARD_Y[1],
             f"빔 축 {H_O}, 앞 받침 {', '.join(H_BR)}, 통 {', '.join(H_WL)}. 가로 {min(b[0] for b in bb):.0f}에서 {max(b[3] for b in bb):.0f}, 높이 {min(b[1] for b in bb):.0f}에서 {max(b[4] for b in bb):.0f}")

    # 요점
    ts = [float(a) for a in np.linspace(-AMP, AMP, 45)]
    ang_ok = all(ARCH_L[0] < 180 - t < ARCH_L[1] and ARCH_R[0] < -t < ARCH_R[1] for t in ts)
    tangent_dev = max(abs(pol(R, 180.0, OO)[0] - XL), abs(pol(R, 0.0, OO)[0] - XR))
    lens = [(R * wrap(s, t) * DEG + straight(s, t)) - rope_len(s) for s in "LR" for t in ts]
    head = [OO[1] - straight(s, t) - head_y(s, t) for s in "LR" for t in ts]
    st_min = min(straight(s, t) for s in "LR" for t in ts)
    rows.add("요점: 빔이 흔들려도 실이 활꼴을 떠나는 점이 그대로라 피스톤과 펌프 막대가 곧은 세로선으로 오르내림", ang_ok and tangent_dev < 1e-9 and max(map(abs, lens)) < 1e-9 and max(map(abs, head)) < 1e-9 and st_min > 5,
             f"떠나는 점 (가로 {XL:g}, {XR:g}, 높이 {OO[1]:g})이 늘 그대로, 활꼴이 그 점을 늘 덮음. 실 길이 어긋남 {max(map(abs, lens)):.1e} mm, 곧은 가닥이 가장 짧을 때 {st_min:.1f} mm")
    rows.add("요점: 감기고 풀리는 만큼 오르내리고 두 쪽이 반대로 움직임", STROKE >= 25 and all(bot_l(a) > bot_l(b) and bot_r(a) < bot_r(b) for a, b in zip(ts, ts[1:])) and wrap("L", AMP) >= 5,
             f"빔 {AMP:g}도씩 흔들면 피스톤과 펌프 막대가 {STROKE:.1f} mm 오르내림. 왼쪽 감긴 각 {wrap('L', AMP):g}에서 {wrap('L', -AMP):g}도, 오른쪽은 반대")

    ml, mr, mb, mh = weights()
    a_hand = R * AMP * DEG * (2 * math.pi / 1.0) ** 2                      # 1초에 한 번 흔들 때의 가장 큰 가속도 mm/s2
    tension = {nm: W * G9 * (1 - a_hand / 9810.0) - drag(W * G9, 0.77) for nm, W in (("왼쪽", ml), ("오른쪽", mr))}
    gaps = min(min(X.gap_of(movers(t, ropes=False)["피스톤 막대"], S0["틀"], 3.0), X.gap_of(movers(t, ropes=False)["펌프 막대"], S0["틀"], 3.0)) for t in POSES)
    rows.add("실이 늘 팽팽: 무게가 벽에 스치는 끌림과 1초에 한 번 흔드는 가속을 이김", min(tension.values()) > 0 and gaps >= 0.8,
             f"피스톤 토막 {ml:.1f} g, 펌프 막대 {mr:.1f} g(채움 100). 실 당김 가장 작은 값 왼쪽 {tension['왼쪽'] * 1000:.0f}, 오른쪽 {tension['오른쪽'] * 1000:.0f} 밀리뉴턴(마찰 0.77, 5도 기울어 닿는 것으로). 벽과 앞 테까지 틈 {gaps:.1f} mm")
    rets = {mu: min(T_ / f for T_, f in (balance(t, mu) for t in ts)) for mu in (0.5, 0.77)}
    full = min(T_ / f for T_, f in (balance(t, 0.77, mass_of(piston_local(), 1.0)) for t in ts))
    rows.add("손을 놓으면 펌프 추가 내려가며 피스톤이 올라감(축 마찰의 1.5배 넘게)", min(rets.values()) >= 1.5 and full >= 1.5,
             f"돌리는 힘이 축 마찰의 마찰 0.5 에서 {rets[0.5]:.1f}배, 0.77 에서 {rets[0.77]:.1f}배. 피스톤 토막을 채움 100으로 잘못 뽑아도 {full:.1f}배")

    # 멈춤
    S = statics()
    stop_hit = [X.hit(place(beam_local(), s * (AMP + 0.6), OO), S["틀"]) for s in (-1, 1)]
    free = [X.hit(place(beam_local(), s * (AMP - 0.2), OO), S["틀"]) for s in (-1, 1)]
    rows.add("멈춤 기둥이 빔을 양쪽 11도에서 멈춤", min(stop_hit) > 0.05 and max(free) <= X.TOL_V,
             f"0.6도 더 돌리면 기둥과 {stop_hit[0]:.1f}, {stop_hit[1]:.1f} 세제곱 mm 겹침(막힘), 0.2도 앞에서는 {max(free):.3f}")
    low = bot_l(AMP) - FLOOR, bot_r(-AMP) - FLOOR
    high = bot_l(-AMP) + 0.0, bot_r(AMP) + 0.0
    rows.add("바닥 틈과 벽: 가장 낮을 때 바닥에서 손가락 굵기(16) 넘게 뜨고, 가장 높을 때도 아래 끝이 통 안(걸릴 턱이 없음)", min(low) >= CLEAR - 1e-6 and max(high) <= RIM - 4.0,
             f"피스톤 밑 {low[0]:.1f}, 펌프 막대 밑 {low[1]:.1f} mm. 둘 다 가장 높을 때 밑 {max(high):.1f}(벽 위 {RIM:g})")

    # 손잡이
    worst = (99.0, "")
    for t in POSES:
        others = {k: v for k, v in {**S0, **movers(t, ropes=False)}.items() if k not in ("손잡이 속심", "빔")}
        others["빔 몸"] = place(beam_local() - cyl(H_POST / 2 + 0.01, ZB1 + 0.01, Z_HEND + 1, (-HR, 0)), t, OO)
        g = X.finger_gap(hand_at(t), H_POST / 2, Z_HEND, others)
        worst = min(worst, g)
    rows.add("손잡이가 축에서 18 mm 이상이고 맨 앞, 쥔 손가락이 다른 것과 떨어짐", HR >= 18 and Z_HEND >= Z_BR1 + 10 and worst[0] >= X.FING_NEED,
             f"반지름 {HR:g} mm, 앞 끝 {Z_HEND:g}(다른 것의 가장 앞 {Z_BR1:g}), 손가락 거리 {worst[0]:.1f} mm({worst[1] or '없음'}), 필요한 거리 {X.FING_NEED:g}")
    tl = {**{f"누름 {k}": v for k, v in X.turn_lock(J_O, hands(0.0, -1.0)).items()}, **{f"올림 {k}": v for k, v in X.turn_lock(J_O, hands(0.0, 1.0)).items()}}
    rows.add(*X.lock_row({"빔 축(손 힘의 비틀림)": tl}))
    rows.add(*X.hand_row({"손잡이 누르고 올리기(1 뉴턴 짐은 펌프에)": hand_table()}))

    # 끼임, 응력, 뽑힘
    J, cpu = X.run_jobs(__file__, [*X.pinch_jobs("nip()", 4), "legs_nip().run(0, 1)"])
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임: 빔, 피스톤 토막, 펌프 막대, 통, 멈춤 기둥, 바닥판")
    rows.pinch(legs_nip().merge([J["legs_nip().run(0, 1)"]]), "손가락 끼임: 빔과 앞 받침 다리")
    rows.stress(stress_rows(), note="손은 손잡이를 50 뉴턴으로 누름. 실은 토막 무게만 받아 0.2 뉴턴 아래")
    rows.pegs(pulls(), len(H_WL) + len(H_BR) + 1)

    v, who, n = X.overlap(statics(), movers, [float(t) for t in np.linspace(-AMP, AMP, 13)])
    rows.add("실제 입체끼리 겹침 0(실까지)", v <= X.TOL_V, f"{n}자세, 모든 짝에서 겹침 최대 {v:.4f} 세제곱 mm{('(' + who + ')') if v > 1e-6 else ''}")
    at_ = {"L": (XL, bot_l(0.0)), "R": (XR, bot_r(0.0))}
    off = max(math.dist((x, y + hole_h(s_)), K.hole(SIGHT[s_])) for s_, (x, y) in at_.items())
    rows.add("실을 묶는 눈금: 빔이 수평일 때 두 실 구멍이 뒤판 구멍 D6, R8 앞에 겹침", off < 1e-6,
             f"어긋남 {off:.1e} mm. 아래 끝에서 실 구멍까지 왼쪽 {hole_h('L'):.1f}, 오른쪽 {hole_h('R'):.1f} mm")

    f, b_ = (0, 0, 1), (0, 0, -1)
    m = movers(0.0, ropes=False)
    stop = {"빔 앞": X.first_stop(m["빔"], [S["빔 앞 고리"]], f), "빔 뒤": X.first_stop(m["빔"], [S["빔 뒤 고리"]], b_),
            "앞 고리 앞": X.first_stop(S["빔 앞 고리"], [S["앞 받침"]], f), "피스톤 앞": X.first_stop(m["피스톤 막대"], [S["틀"]], f, 8.0),
            "펌프 앞": X.first_stop(m["펌프 막대"], [S["틀"]], f, 8.0), "피스톤 뒤": X.first_stop(m["피스톤 막대"], [S["뒤판"]], b_, 10.0), "펌프 뒤": X.first_stop(m["펌프 막대"], [S["뒤판"]], b_, 10.0)}
    rows.add("안 빠짐: 고리, 앞 테, 뒤판이 앞뒤를 막음(0.05 mm 씩 옮겨 봄)", all(w > 0.02 and t < 9.0 for t, w in stop.values()) and stop["빔 앞"][0] < 1.0 and stop["빔 뒤"][0] < 1.0,
             ", ".join(f"{k} {t:.2f} mm" for k, (t, w) in stop.items()))

    # 조립
    z, up = (0, 0, 1), (0, 1, 0)
    todo = [("틀", S["틀"], z, 40), *((f"통 꼬치 {h}", S[f"통 꼬치 {h}"], z, 35) for h in H_WL), ("벽 꼬치 K2", S["벽 꼬치 K2"], z, 35),
            ("빔 축 꼬치", S["빔 축 꼬치"], z, 40), ("빔 뒤 고리", S["빔 뒤 고리"], z, 40), ("빔", m["빔"], z, 40), ("빔 앞 고리", S["빔 앞 고리"], z, 40),
            ("앞 받침", S["앞 받침"], z, 40), *((f"받침 꼬치 {h}", S[f"받침 꼬치 {h}"], z, 40) for h in H_BR), ("손잡이 속심", m["손잡이 속심"], z, 30)]
    od = X.assembly([S["뒤판"], S["바닥판"]], todo)
    built = [*S.values()]
    for nm, x, local, psi in (("피스톤 막대", XL, piston_local(), -AMP), ("펌프 막대", XR, pump_local(), AMP)):   # 그쪽 빔 끝을 든 채
        cur = built + [v_ for k_, v_ in movers(psi, ropes=False).items() if k_ in ("빔", "손잡이 속심")]
        high_ = local.translate((x, RIM + 2.0, 0))
        od += X.assembly(cur, [(f"{nm} 앞에서", high_, z, 45)])
        od += X.assembly(cur, [(f"{nm} 위에서 내림", local.translate((x, FLOOR, 0)), up, RIM + 2.0 - FLOOR)])
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음(피스톤 막대와 펌프 막대는 그쪽 빔 끝을 들고 앞에서 통 위로, 다시 아래로)", bad_[1] <= X.TOL_V, f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)

    proud = {"빔 축": SK_O - K.BOARD_T, "앞 받침": SK_BR - K.BOARD_T, "통": SK_WL - K.BOARD_T, "벽 아래": SK_K - K.BOARD_T}
    cover = {"빔 축": SK_O - K.BOARD_T >= Z_BR0 + 3, "앞 받침": SK_BR - K.BOARD_T >= Z_BR0 + 3, "통": SK_WL - K.BOARD_T >= Z_W, "벽 아래": SK_K - K.BOARD_T >= Z_PL + 2,
             "손잡이": Z_HEND - SK_HA >= ZB1}
    rows.add("꼬치 길이 5 mm 단위, 15 mm 이상, 뒤판 앞 60 mm 이내, 부품에 걸림", all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and max(proud.values()) <= 60 and all(cover.values()),
             f"{CUT_TXT}. 뒤판 앞으로 " + ", ".join(f"{k} {v_:g} mm" for k, v_ in proud.items()) + ". 멈춤 고리 2 mm 1개와 4 mm 1개")
    cut = sorted((int(p), int(c_)) for p, c_ in re.findall(r"(\d+) mm (\d+)개", T[0]))
    used_ = [(int(a_), int(b)) for t_ in T[1:] for a_, b in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_)]
    tally = sorted((n_, sum(c_ for p_, c_ in used_ if p_ == n_)) for n_ in {p_ for p_, _ in used_})
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p_["label"] + " " + p_["pose"] for p_ in PARTS] + [c_["use"] for c_ in SKEWERS] + [v_ for u in BUY for v_ in u]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not bad and cut == tally == sorted(_by_len().items()) and 5 <= len(T) <= 9 and named == set(used) | set(SIGHT.values()) and all(s_["count"] == len(s_["at"]) for s_ in SKEWERS)
    rows.add("학생 글: 기호와 어려운 말 없음, 꼬치 길이와 개수, 구멍 이름이 표와 같음, 단계 5에서 9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {tally} {named ^ (set(used) | set(SIGHT.values()))}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = {"빔": ("#fdba74", "#9a3412"), "틀": ("#e2e8f0", "#475569"), "받침": ("#bbf7d0", "#166534"), "피스톤": ("#fde68a", "#92400e"), "펌프": ("#93c5fd", "#1e3a8a")}
THR = "#be123c"


def front(psi):
    """앞에서 본 모양(뒤에 있는 것부터)"""
    wallplan = K.D.man_plan(frame_asm()).buffer(0.02).buffer(-0.02).simplify(0.05)
    beam = affinity.translate(affinity.rotate(unary_union([beam_outline(), circ(8.0), circ(H_POST / 2, (-HR, 0))]).difference(circ(K.TURN_D / 2)), psi, origin=(0, 0)), *OO)
    pis = affinity.translate(piston_plan(), XL, bot_l(psi))
    pmp = affinity.translate(pump_plan(), XR, bot_r(psi))
    return {"틀": wallplan, "빔": beam, "피스톤": pis, "펌프": pmp, "받침": K.D.man_plan(bearing_asm()).simplify(0.05)}


def thread(side, psi):
    pts = [(p[0], p[1]) for p in rope_points(side, psi)]
    return LineString(pts).buffer(0.7)


ORDER = ("틀", "피스톤", "펌프", "빔", "받침")


def draw_assembly():
    f = K.Fig(1400, 1000)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "왼쪽 손잡이를 누르면 오른쪽 펌프 막대가 올라가요. 손을 놓으면 펌프 막대가 내려가고 피스톤이 올라가요. 실은 늘 곧게 내려와요", "s", "start", px=True)
    f.at(700, 960, 4.4)
    f.board(cols=("A", "U"), rows=(1, 15))
    f.path(box(-115, 0, 115, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    g0 = front(0.0)
    for t in (-AMP, AMP):
        g = front(t)
        for k in ("빔", "피스톤", "펌프"):
            f.path(g[k], *COL[k], 1.0, 0.16)
    for k in ORDER:
        f.path(g0[k], *COL[k], 1.0, 0.55 if k == "받침" else 0.95)
    for s in "LR":
        f.path(thread(s, 0.0), THR, THR, 0.6)
    for h in (H_O, H_K, *H_BR, *H_WL):
        x, y = K.hole(h)
        f.skewer_end(x, y, name="")
        f.text(x, y + 4.6, h, "hn")
    for x in (XL, XR):
        f.path(circ(1.1, (x, OO[1])), "#1d4ed8", "#1d4ed8", 0.5)
    f.line(XL - 30, bot_l(AMP) + 7, XL - 30, bot_l(-AMP) + 7, "arr", True, True)
    f.line(XR + 29, bot_r(-AMP) + 40, XR + 29, bot_r(AMP) + 40, "arr", True, True)
    hx, hy = hand_at(0.0)
    f.path(circ(H_POST / 2, (hx, hy)).difference(circ(K.FIT_D / 2, (hx, hy))), *COL["빔"], 1.4)
    f.arc_arrow(OO[0], OO[1], HR + 9, 170, 196)
    f.label(hx, hy, -52, 178, "손잡이(누르는 곳)", "start")
    f.label(pol(R, 162, OO)[0], pol(R, 162, OO)[1], -120, 150, "왼쪽 활꼴 머리", "end")
    f.label(pol(R, 15, OO)[0], pol(R, 15, OO)[1], 62, 184, "오른쪽 활꼴 머리", "start")
    f.label(20.0, 137.0, 14, 184, "빔", "start")
    f.label(XL, 100.0, -122, 108, "면실", "end")
    f.label(XL - 10, bot_l(0.0) + 7, -122, 40, "피스톤", "end")
    f.label(XL - 22, 26.0, -122, 22, "열린 실린더", "end")
    f.label(XR + 7, bot_r(0.0) + H_R - 12, 105, 90, "펌프 막대(추)", "start")
    f.label(XR + 22, 26.0, 105, 36, "펌프 통", "start")
    f.label(14.0, 60.0, 22, 66, "앞 받침", "start")
    f.label(-30.0, 108.0, -46, 82, "멈춤 기둥", "end")
    for i, t in enumerate((f"파란 점 = 실이 활꼴을 떠나는 점(늘 그 자리)", f"빔이 {AMP:g}도씩 흔들리면 양쪽이 {STROKE:.0f} mm 오르내림",
                           f"꼬치: {CUT_TXT}", "멈춤 고리: 2 mm 1개, 4 mm 1개")):
        f.text(20, 70 + 16 * i, t, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1400, 1000)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"beam": (350, 230, 3.6), "frame": (960, 280, 3.0), "bearing": (170, 640, 2.2), "piston": (480, 640, 4.0), "pump": (720, 650, 4.0)}
    more = {"beam": [f"실 가운데 반지름 {R:g}", f"손잡이는 축에서 {HR:g}"], "frame": [f"벽 위 끝 {RIM - K.BASE_TOP:g}, 앞 테 {LIP:g}"], "bearing": ["다리 셋과 목"],
            "piston": [f"피스톤 폭 {2 * PIS_HW:g}"], "pump": [f"폭 {2 * BKT_HW:g}, 채움 100퍼센트"]}
    for p in PARTS:
        k = p["file"][4:-4]
        m = p["make"]()
        cx, cy, s = at[k]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 14, p["label"].split("(")[0] + (f" {p['count']}개" if p["count"] > 1 else ""), "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in (b[5] - 0.3,):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 3, hw, -hh - 3, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate([f"세로 {2 * hh:.0f}, 높이 {b[5] - b[2]:.1f}", *more[k]]):
            g.text(cx, cy + hh * s + 46 + 15 * i, tx, "s", "middle", px=True)
    K.notes(g, 900, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 2 mm 1개, 4 mm 1개.",
                     "준비물: " + ", ".join(f"{a.split('(')[0]} {b}" for a, b in BUY) + ". 펌프 막대는 채움 100퍼센트로 뽑아요."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    q = front(0.0)
    frame, beam, brg = q["틀"], q["빔"], q["받침"]
    tl, tr = thread("L", 0.0), thread("R", 0.0)
    peg1 = [*H_WL, H_K]
    half = H_WL[:4]
    early = [*peg1, H_O, *H_BR]
    base = [frame, beam, brg]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=[frame], sk=half),
        dict(cap=T[2], old=[frame], sk=[*H_WL[4:], H_K], sk_old=half),
        dict(cap=T[3], new=[beam], old=[frame], sk=[H_O], sk_old=peg1),
        dict(cap=T[4], new=[brg], old=[frame, beam], sk=H_BR[:6], sk_old=[*peg1, H_O]),
        dict(cap=T[5], old=base, sk=H_BR[6:], sk_old=[*peg1, H_O, *H_BR[:6]]),
        dict(cap=T[6], new=[q["피스톤"], tl], old=base, sk_old=early),
        dict(cap=T[7], new=[q["펌프"], tr], old=[*base, q["피스톤"], tl], sk_old=early),
        dict(cap=T[8], old=[*base, q["피스톤"], q["펌프"], tl, tr],
             arrows=[(XL - 21, bot_l(-AMP) + 7, XL - 21, bot_l(AMP) + 7), (XR + 29, bot_r(-AMP) + 40, XR + 29, bot_r(AMP) + 40)],
             spin=[(OO[0], OO[1], HR + 9, 170, 196)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("B", "T"), rows=(1, 15), per_row=4, pw=400,
                        note=["주황 빗금 = 이번에 끼우는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S = GUIDE["steps"], statics()
    m = movers(0.0, ropes=False)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, at, solid: dict(kind="skewer", len=n, at=at, solid=solid)          # noqa: E731
    rg = lambda t, solid: dict(kind="ring", t=t, solid=solid)                          # noqa: E731
    buy = lambda solid: dict(kind="buy", label=f"면실 {ROPE_CM} cm", solid=solid)       # noqa: E731
    brg = [sk_(SK_BR, h, S[f"받침 꼬치 {h}"]) for h in H_BR]
    return dict(turn=0, view=dict(az=24, el=18), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("frame", S["틀"]), *[sk_(SK_WL, h, S[f"통 꼬치 {h}"]) for h in H_WL[:4]]]),
        dict(text=T[2], add=[*[sk_(SK_WL, h, S[f"통 꼬치 {h}"]) for h in H_WL[4:]], sk_(SK_K, H_K, S["벽 꼬치 K2"])]),
        dict(text=T[3], add=[sk_(SK_O, H_O, S["빔 축 꼬치"]), rg(4, S["빔 뒤 고리"]), pr("beam", m["빔"]), rg(2, S["빔 앞 고리"])]),
        dict(text=T[4], add=[pr("bearing", S["앞 받침"]), *brg[:6]]),
        dict(text=T[5], add=[*brg[6:], sk_(SK_HA, "손잡이", m["손잡이 속심"])]),
        dict(text=T[6], add=[pr("piston", m["피스톤 막대"]), buy(cord(rope_points("L", 0.0), 0.8))]),
        dict(text=T[7], add=[pr("pump", m["펌프 막대"]), buy(cord(rope_points("R", 0.0), 0.8))]),
        dict(text=T[8], add=[]),
    ])

if __name__ == "__main__":
    X.job_main(globals())
