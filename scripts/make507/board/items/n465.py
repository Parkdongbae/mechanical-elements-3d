# 465 시소식 펌프 한 쌍 — 출력만으로 만들기
# 가운데가 받쳐진 긴 막대의 양 끝(공)을 번갈아 누르면, 받침점에서 같은 거리에 달린 두 피스톤이 서로 반대로 오르내려요.
# 눈금으로 두 피스톤의 높이를 읽으면 두 수의 합이 늘 같아요. 물과 밸브는 만들지 않고, 통과 관은 판에 새긴 금이에요.
# 원본: src/mm507/models/m465.ts, 설계표 docs/mm507-sheets/465.md. 원본과 다른 것은 GUIDE["simplify"].
# 끼임을 피하는 짜임: 원본은 피스톤이 통 벽 사이를 미끄러지지만(고정 모서리를 스치는 꼴), 여기서는 긴 막대 아래에 같은 길이의 짝 막대를 하나 더 두고
# 피스톤 막대를 두 막대에 핀으로 걸어 평행 사변형 링크를 만들었어요. 그러면 피스톤이 벽 없이도 늘 곧게 서서 오르내려요.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 모든 자세는 막대 각 th(도, 반시계가 +; + 면 오른쪽 끝이 올라감) 하나로 정해짐.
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
import checks_pinch as CP  # noqa: E402
import stroke_font as SF  # noqa: E402

NO = 465
NAME = "시소식 펌프 한 쌍"
MODEL = "m465"
DEG = math.pi / 180
RHO, G9 = 1.24e-3, 9.81e-3

# ═════════════════ 자리 ═════════════════
H_U, H_D = "K12", "K6"                                  # 긴 막대 축, 짝 막대 축
PU, PD = K.hole(H_U), K.hole(H_D)                       # (0, 130), (0, 70)
H_PEG = ["A2", "A8", "A15", "F15", "P15", "U2", "U8", "U15", "F1", "P1"]
HH = PU[1] - PD[1]                                      # 두 축 사이(= 핀 사이) 60
D_PIN = 55.0                                            # 축에서 피스톤 핀까지
STROKE = 15.0                                           # 피스톤이 가운데에서 오르내리는 높이
A = math.degrees(math.asin(STROKE / D_PIN))             # 막대 각의 끝 15.83도
L_END = 97.0                                            # 축에서 공 가운데까지
TIP, TIP_HH = 25.0, 5.0                                 # 피스톤 머리의 눈금 가리킴 끝(아래 핀 높이), 그 반높이
R_STOP = 30.0                                           # 멈춤 기둥까지(축 바로 위)
DISC = 22.0                                             # 피스톤 머리(아래 핀의 둥근 판) 반지름
MOON = 30.0                                             # 긴 막대 핀 아래의 반달 귀 반지름(피스톤 줄기와 막대 사이의 구석을 핀에서 멀리)
H_BALL = 3.0                                            # 공을 막대 축보다 내려 단 높이(위의 멈춤 귀와 무게를 맞춤)

# ═════════════════ 앞뒤 ═════════════════
PAN_T, GROOVE = 4.0, 0.8
Z0, Z1 = 4.6, 15.6                                      # 긴 막대, 짝 막대
ZP0 = Z1 + 0.3                                          # 피스톤 막대 15.9
ZP1 = ZP0 + 9.0                                         # 24.9
ZPR = (ZP1 + 0.2, ZP1 + 2.2)                            # 핀 고리
POST_R, BORE = 6.6, 14.0                                # 축 기둥, 막대의 큰 구멍
STOP_R, STOP_A = 3.8, 5.0                               # 홈은 손가락(지름 10)이 못 드는 폭
SLOT_W = 8.6
POST_TOP = Z1 + 0.5
CAP_Z0, CAP_Z1, CAP_R = Z1 + 0.6, Z1 + 5.6, 9.5
SK_AX, SK_PIN, SK_PEG = 25, 20, 10
AX_END = -K.BOARD_T + SK_AX                             # 19
PIN_SINK = Z0 + 3.0                                     # 핀 구멍 바닥 7.6
Z_PIN = (PIN_SINK, PIN_SINK + SK_PIN)                   # 7.6 ~ 27.6
BP_R, BALL_R, BALL_HOLE, BALL_H, BALL_R0 = 6.0, 14.0, 12.6, 22.0, 9.0
BALL_Z0 = Z1 + 0.4
BALL_Z1 = BALL_Z0 + BALL_H                              # 38.0


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=96):
    return K.prism(circ(r, c, n), z0, z1)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def rounded(x0, y0, x1, y1, r=2.0):
    return box(x0 + r, y0 + r, x1 - r, y1 - r).buffer(r, 16)


def uv(deg):
    return (math.cos(deg * DEG), math.sin(deg * DEG))


def seg(p, q, w):
    return LineString([p, q]).buffer(w / 2, 32)


# ═════════════════ 움직임 ═════════════════
def upin(s, th):
    """긴 막대의 s 쪽(-1 왼쪽, 1 오른쪽) 피스톤 핀"""
    u = uv(th)
    return (PU[0] + s * D_PIN * u[0], PU[1] + s * D_PIN * u[1])


def lpin(s, th):
    x, y = upin(s, th)
    return (x, y - HH)


def head_y(s, th):
    """피스톤 머리 가운데(아래 핀) 높이"""
    return lpin(s, th)[1]


def turned(x, y, th):
    """긴 막대 제 좌표의 점 → 세계"""
    u = uv(th)
    return (PU[0] + x * u[0] - y * u[1], PU[1] + x * u[1] + y * u[0])


def ball_at(s, th):
    return turned(s * L_END, -H_BALL, th)


def at_u(g, th):
    return affinity.translate(affinity.rotate(g, th, origin=(0, 0)), *PU)


def at_d(g, th):
    return affinity.translate(affinity.rotate(g, th, origin=(0, 0)), *PD)


def at_r(g, s, th):
    return affinity.translate(g, *upin(s, th))


POSES = [float(v) for v in np.linspace(-A, A, 17)]
ASM = 0.0

# ═════════════════ 멈춤 홈(축 바로 위의 귀) ═════════════════
STOP_D = math.degrees(STOP_A / R_STOP)
S_HALF = A + STOP_D - math.degrees((SLOT_W / 2 - STOP_R) / R_STOP)


def slot_plan():
    pts = [(R_STOP * uv(90.0 + t)[0], R_STOP * uv(90.0 + t)[1]) for t in np.linspace(-S_HALF, S_HALF, 33)]
    return LineString(pts).buffer(SLOT_W / 2, 32)


@lru_cache(None)
def stop_outline():
    """멈춤 기둥(세계 좌표, 홈의 둥근 길을 따라 길쭉함)"""
    pts = [(PU[0] + R_STOP * uv(90.0 + t)[0], PU[1] + R_STOP * uv(90.0 + t)[1]) for t in np.linspace(-STOP_D, STOP_D, 9)]
    return LineString(pts).buffer(STOP_R, 32)


# ═════════════════ 평면 윤곽 ═════════════════
@lru_cache(None)
def beam_outline():
    """긴 막대(축이 원점): 위에 멈춤 홈이 난 귀, 양 끝은 공 기둥이 서는 아래로 내린 자리"""
    ear = unary_union([circ(12.0), slot_plan().buffer(4.5, 32)]).convex_hull
    bar = unary_union([box(-L_END, -8.0, L_END, 8.0),                  # 아래 변은 곧게 두고(피스톤과의 구석), 넓히는 것은 위로만
                       Polygon([(-44.0, 0.0), (44.0, 0.0), (44.0, 8.0), (32.0, 17.0), (-32.0, 17.0), (-44.0, 8.0)])])
    ends = [unary_union([box(s * 78.0, -8.0, s * 79.0, 8.0) if s > 0 else box(-79.0, -8.0, -78.0, 8.0), circ(9.5, (s * L_END, -H_BALL))]).convex_hull for s in (-1, 1)]
    moons = [circ(MOON, (s * D_PIN, 0.0)).intersection(box(s * D_PIN - MOON - 1, -MOON - 1, s * D_PIN + MOON + 1, 0.0)) for s in (-1, 1)]
    return unary_union([bar, ear, *ends, *moons, *(circ(9.5, (s * D_PIN, 0.0)) for s in (-1, 1))])


def beam_cut():
    return unary_union([circ(BORE / 2), slot_plan()])


def beam_plan():
    return beam_outline().difference(unary_union([beam_cut(), *(K.fit_hole(s * D_PIN, 0.0) for s in (-1, 1))]))


def arrow_down(x, y, h=10.0, w=7.0):
    return unary_union([box(x - 1.0, y - h / 2 + 3.5, x + 1.0, y + h / 2), Polygon([(x - w / 2, y - h / 2 + 4.5), (x + w / 2, y - h / 2 + 4.5), (x, y - h / 2)])])


def beam_marks():
    """손가락으로 누르는 곳(아래 화살표)"""
    return unary_union([arrow_down(s * 78.0, 0.0, 11.0, 6.0) for s in (-1, 1)])


@lru_cache(None)
def link_outline():
    """짝 막대(축이 원점)"""
    return unary_union([box(-D_PIN, -7.0, D_PIN, 7.0), circ(12.0), *(circ(8.5, (s * D_PIN, 0.0)) for s in (-1, 1))])


def link_plan():
    return link_outline().difference(unary_union([circ(BORE / 2), *(K.fit_hole(s * D_PIN, 0.0) for s in (-1, 1))]))


@lru_cache(None)
def rod_outline():
    """피스톤(윗핀이 원점, 곧게 섬): 위 핀의 작은 고리, 곧은 줄기, 아래 핀을 가운데로 한 둥근 머리(양옆 뾰족한 끝이 눈금을 가리킴)"""
    y = -HH
    tips = [Polygon([(s * TIP, y), (s * (DISC - 3.0), y - TIP_HH), (s * (DISC - 3.0), y + TIP_HH)]) for s in (-1, 1)]
    return unary_union([box(-6.0, y, 6.0, 0.0), circ(8.5), circ(DISC, (0.0, y)), *tips])


def rod_plan():
    return rod_outline().difference(unary_union([K.turn_hole(0, 0), K.turn_hole(0, -HH)]))


@lru_cache(None)
def panel_outline():
    return rounded(-112.0, K.BASE_TOP + 1.0, 112.0, 172.0, 6.0)


def panel_holes():
    return [PU, PD, *(K.hole(h) for h in H_PEG)]


def panel_plan():
    return panel_outline().difference(unary_union([K.fit_hole(*c) for c in panel_holes()]))


Y_MID = head_y(1, 0.0)                                  # 70
TICK_X0, TICK_X1, NUM_X = 81.0, 85.0, 89.5          # 홀수 숫자는 NUM_X + 6


def num_y(k):
    return Y_MID + (k - 3) * STROKE / 3


def digit(k, x, y):
    """새기는 숫자: 닫힌 속(0, 4, 6)은 아래로 가는 틈을 내어 속에 얇은 섬이 안 남게"""
    g = SF.text_shape(str(k), 3.4, x, y - 1.7, anchor="middle", stroke=0.9)
    for q in getattr(g, "geoms", [g]):
        for ring in q.interiors:
            c = Polygon(ring).representative_point()
            g = g.difference(box(c.x - 0.25, c.y - 4.0, c.x + 0.25, c.y))
    return g


@lru_cache(None)
def engraving():
    ln = lambda pts, w=1.4: LineString(pts).buffer(w / 2, 4)         # noqa: E731
    g = []
    for s in (-1, 1):
        x = s * D_PIN
        g.append(ln([(x - 25, 96), (x - 25, 29), (x + 25, 29), (x + 25, 96)], 1.8))                     # 통
        g.append(ln([(x - 28.5, 96), (x - 21.5, 96)]))
        g.append(ln([(x + 21.5, 96), (x + 28.5, 96)]))
        g.append(ln([(x + s * 7, 29), (x + s * 7, 17.5)]))                                              # 빨아올리는 관(본 꼬치를 비켜 바깥쪽)
        g.append(ln([(x + s * 15, 29), (x + s * 15, 17.5)]))
        for k in range(7):
            y = num_y(k)
            g.append(ln([(s * TICK_X0, y), (s * TICK_X1, y)], 1.0))
            g.append(digit(k, s * (NUM_X + 6.0 * (k % 2)), y))
        g.append(ln([(x - s * 25, 34), (s * 10, 34), (s * 3.5, 41)], 1.6))                               # 내보내는 관(안쪽 아래에서 가운데로)
    g.append(ln([(-3.5, 41), (-3.5, 54), (14, 58), (22, 58)], 1.6))
    g.append(ln([(3.5, 41), (3.5, 48), (22, 51)], 1.6))
    wave = [(x, 13.0 + 1.0 * math.sin(x / 9.0 * 2 * math.pi)) for x in np.arange(-84.0, 84.1, 1.5)]
    g.append(ln(wave, 1.2))
    u = unary_union(g)
    keep = unary_union([circ(CAP_R + 1.0, PU), circ(CAP_R + 1.0, PD), stop_outline().buffer(1.5), *(circ(5.0, K.hole(h)) for h in H_PEG)])
    return u.difference(keep).intersection(panel_outline().buffer(-2.0))


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def panel_local():
    m = K.prism(panel_outline(), 0.0, PAN_T) - K.prism(engraving(), PAN_T - GROOVE, PAN_T + 1.0)
    for c in (PU, PD):
        m += cyl(POST_R, PAN_T - 0.01, POST_TOP, c)
    m += K.prism(stop_outline(), PAN_T - 0.01, Z1)
    for c in panel_holes():
        m -= cyl(K.FIT_D / 2, -1.0, 40.0, c, 64)
    return m


@lru_cache(None)
def beam_local():
    """긴 막대 + 공 끼우는 기둥(한 몸)"""
    m = K.prism(beam_outline().difference(beam_cut()), Z0, Z1)
    for s in (-1, 1):
        m -= K.prism(K.fit_hole(s * D_PIN, 0.0), PIN_SINK, Z1 + 1.0)
    m -= K.prism(beam_marks(), Z1 - GROOVE, Z1 + 1.0)
    for s in (-1, 1):
        m += cyl(BP_R, Z1 - 0.01, BALL_Z1, (s * L_END, -H_BALL))
    return m


@lru_cache(None)
def link_local():
    m = K.prism(link_outline().difference(circ(BORE / 2)), Z0, Z1)
    for s in (-1, 1):
        m -= K.prism(K.fit_hole(s * D_PIN, 0.0), PIN_SINK, Z1 + 1.0)
    return m


@lru_cache(None)
def rod_local():
    return K.prism(rod_plan(), ZP0, ZP1)


@lru_cache(None)
def ball_local():
    """공 추(뽑는 좌표: 가운데 원점, 바닥 z = 0): 아래는 45도로 깎은 둥근 덩이, 가운데 구멍"""
    r45 = BALL_R / math.sqrt(2)
    zt = r45 - BALL_R0                                               # 아래 45도 원뿔이 구에 닿는 높이
    zc = zt + r45                                                    # 구의 가운데 높이
    prof = [(0.0, 0.0), (BALL_R0, 0.0), (r45, zt)]
    for z in np.linspace(zt, BALL_H, 40)[1:]:
        prof.append((math.sqrt(max(BALL_R ** 2 - (z - zc) ** 2, 0.0)), float(z)))
    prof.append((0.0, BALL_H))
    body = K.CM.cross_section(Polygon(prof)).revolve(128)
    return body - cyl(BALL_HOLE / 2, -1.0, BALL_H + 1.0, n=96)


@lru_cache(None)
def cap_solid():
    return cyl(CAP_R, 0.0, CAP_Z1 - CAP_Z0) - cyl(K.FIT_D / 2, -1.0, AX_END + 0.2 - CAP_Z0, n=64)


def beam_at(th):
    return beam_local().rotate((0, 0, th)).translate((PU[0], PU[1], 0))


def link_at(th):
    return link_local().rotate((0, 0, th)).translate((PD[0], PD[1], 0))


def rod_at(s, th):
    c = upin(s, th)
    return rod_local().translate((c[0], c[1], 0))


def ball_solid(s, th):
    c = ball_at(s, th)
    return ball_local().translate((c[0], c[1], BALL_Z0))


def ring_at(p):
    return cyl(K.RING_OD / 2, ZPR[0], ZPR[1], p) - cyl(K.RING_D / 2, ZPR[0] - 1, ZPR[1] + 1, p)


@lru_cache(None)
def board_solid():
    plate = box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])
    return K.prism(plate.difference(unary_union([K.fit_hole(x, y) for x, y in K.all_holes()])), -K.BOARD_T, 0.0)


def base_solid():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0))


@lru_cache(None)
def statics():
    d = {"뒤판": board_solid(), "바닥판": base_solid(), "본": panel_local(),
         "윗축 꼬치": sk(PU, -K.BOARD_T, AX_END), "아랫축 꼬치": sk(PD, -K.BOARD_T, AX_END),
         "윗 마개": cap_solid().translate((PU[0], PU[1], CAP_Z0)), "아랫 마개": cap_solid().translate((PD[0], PD[1], CAP_Z0))}
    for h in H_PEG:
        d[f"본 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_PEG)
    return d


SIDE = {-1: "왼", 1: "오른"}


def movers(th, balls=True):
    d = {"긴 막대": beam_at(th), "짝 막대": link_at(th)}
    for s in (-1, 1):
        n = SIDE[s]
        d[f"{n} 피스톤"] = rod_at(s, th)
        d[f"{n} 윗핀"] = sk(upin(s, th), *Z_PIN)
        d[f"{n} 아랫핀"] = sk(lpin(s, th), *Z_PIN)
        d[f"{n} 윗고리"] = ring_at(upin(s, th))
        d[f"{n} 아랫고리"] = ring_at(lpin(s, th))
        if balls:
            d[f"{n} 공"] = ball_solid(s, th)
    return d


# ═════════════════ 무게 ═════════════════
def mass_props(m, full=False):
    """벽 4겹에 속 15퍼센트(위아래 1.2 mm 는 꽉 참)일 때의 (무게 g, x, y, 가운데 축 둘레의 관성 g mm2)"""
    b = m.bounding_box()
    tot = mx = my = ii = 0.0
    step = 0.4
    for z in np.arange(b[2] + step / 2, b[5], step):
        g = K.D.man_slice(m, float(z))
        if g.is_empty:
            continue
        parts = [(g, 1.0)]
        if not full and min(z - b[2], b[5] - z) >= X.SKIN:
            inner = g.buffer(-X.WALL)
            if not inner.is_empty:
                parts.append((inner, -0.85))
        for q, w in parts:
            for p in getattr(q, "geoms", [q]):
                dv = w * p.area * step * RHO
                c = p.centroid
                x0, y0, x1, y1 = p.bounds
                tot, mx, my = tot + dv, mx + dv * c.x, my + dv * c.y
                ii += dv * (c.x ** 2 + c.y ** 2 + p.area / (2 * math.pi))
    return tot, mx / tot, my / tot, ii


@lru_cache(None)
def weights():
    pin_g = math.pi * K.SKEWER_D ** 2 / 4 * SK_PIN * 0.7e-3
    ring_g = math.pi / 4 * (K.RING_OD ** 2 - K.RING_D ** 2) * 2 * RHO
    return dict(beam=mass_props(beam_local()), link=mass_props(link_local()), rod=mass_props(rod_local()),
                ball=mass_props(ball_local(), True), pin=pin_g + ring_g)


def inertia(balls=True):
    """긴 막대 각에 대한 움직임의 관성 g mm2: 막대 둘(제 축) + 피스톤 둘(곧게 오르내림: 질량 곱하기 핀 거리 제곱) + 핀 + 공"""
    w = weights()
    i = w["beam"][3] + w["link"][3] + 2 * (w["rod"][0] + 2 * w["pin"]) * D_PIN ** 2
    if balls:
        m, _, _, ii = w["ball"]
        i += 2 * (m * L_END ** 2 + ii)
    return i


def fric_torque(balls=True, mu=0.3):
    """축과 핀의 마찰 돌림힘 N mm(무게로 눌린 것만)"""
    w = weights()
    pist = w["rod"][0] + 2 * w["pin"]
    beam = w["beam"][0] + (2 * w["ball"][0] if balls else 0.0) + pist * 2
    return mu * G9 * (beam * BORE / 2 + w["link"][0] * BORE / 2 + 2 * 2 * pist / 2 * K.SKEWER_D / 2 * 0.0)


def coast(balls, omega=60.0):
    """막대가 가운데를 초속 omega 도로 지날 때 손을 놓으면 마찰만으로 더 가는 각(도)"""
    w = omega * DEG
    e = 0.5 * inertia(balls) * 1e-9 * w * w                # J (g mm2 = 1e-9 kg m2)
    return e / (fric_torque(balls) * 1e-3) / DEG


def hand_force(mu=0.3):
    """공(끝)에서 막대를 천천히 누를 때 드는 힘 N: 마찰(축 둘, 핀 넷 옆 힘은 작아 놀음 몫으로 두 배) / 팔 길이"""
    return 2 * fric_torque(True, mu) / (L_END * math.cos(A * DEG))


def unbalance():
    """공을 끼운 채 막대 무게 중심이 축에서 벗어나 생기는 돌림힘 N mm(막대 각 끝까지에서 가장 큰 것)"""
    w = weights()
    mb, xb, yb, _ = w["beam"]
    ml, xl, yl, _ = w["link"]
    mball = w["ball"][0]
    mx = mb * xb + ml * xl
    my = mb * yb - 2 * mball * H_BALL + ml * yl
    return max(abs(mx * math.cos(a * DEG) - my * math.sin(a * DEG)) for a in (-A, 0.0, A)) * G9


# ═════════════════ 끼임 ═════════════════
PIN_R = 11.0
SAME = "축은 굵은 기둥, 핀 사이는 구멍 가운데 사이라 윤곽 오차에 안 바뀜. 끝 각은 홈 끝이 멈춤 기둥에 닿는 자리이고 둘레 오차로는 1도 안쪽만 바뀜"
ROD_G = {-1: "a", 1: "b"}


def pinch_bodies(e, balls=True):
    fat = lambda g: g.buffer(e, 8) if e else g                                   # noqa: E731
    d = lambda c, r: fat(circ(r, c, 48))                                           # noqa: E731
    out = {"뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
           "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0),
           "본": ("fix", fat(panel_outline()), PAN_T),
           "윗축 기둥": ("fix", d(PU, POST_R), POST_TOP), "윗 마개": ("fix", d(PU, CAP_R), CAP_Z1),
           "아랫축 기둥": ("fix", d(PD, POST_R), POST_TOP), "아랫 마개": ("fix", d(PD, CAP_R), CAP_Z1),
           "멈춤 기둥": ("fix", fat(stop_outline()), Z1),
           "긴 막대": ("u", fat(beam_outline().difference(beam_cut())), Z1),
           **{f"{SIDE[s]} 공 기둥": ("u", d((s * L_END, -H_BALL), BP_R), BALL_Z1) for s in (-1, 1)},
           **{f"{SIDE[s]} 윗고리": ("u", d((s * D_PIN, 0.0), K.RING_OD / 2), ZPR[1]) for s in (-1, 1)},
           "짝 막대": ("l", fat(link_outline().difference(circ(BORE / 2))), Z1),
           **{f"{SIDE[s]} 아랫고리": ("l", d((s * D_PIN, 0.0), K.RING_OD / 2), ZPR[1]) for s in (-1, 1)},
           **{f"{SIDE[s]} 피스톤": (ROD_G[s], fat(rod_outline()), ZP1) for s in (-1, 1)}}
    if balls:
        out.update({f"{SIDE[s]} 공": ("u", d((s * L_END, -H_BALL), BALL_R), BALL_Z1) for s in (-1, 1)})
    return out


def fn_path(th, e):
    return {"u": (th, PU), "l": (th, PD), "a": (0.0, upin(-1, th)), "b": (0.0, upin(1, th))}


def swing_path():
    return X.Path("긴 막대, 공, 짝 막대, 피스톤 아무 데나 잡고 끝에서 끝까지 움직이기", fn_path, -A, A, "swing", same=SAME)


def pinch_plays():
    ends = lambda g: [(0.0, g, 0.0), (0.0, -g, 0.0), (0.0, 0.0, g), (0.0, 0.0, -g)]       # noqa: E731
    g = (BORE - 2 * POST_R) / 2
    return {"u": ends(g), "l": ends(g), "a": ends(g + 0.2), "b": ends(g + 0.2)}


def own_skip():
    own = "제 축 기둥에 끼운 짝(마개 포함)"
    ring = "제 핀에 끼운 고리"
    out = {frozenset(("긴 막대", n)): own for n in ("윗축 기둥", "윗 마개")}
    out.update({frozenset(("짝 막대", n)): own for n in ("아랫축 기둥", "아랫 마개")})
    out.update({frozenset((f"{n} 피스톤", f"{n} {k}")): ring for n in SIDE.values() for k in ("윗고리", "아랫고리")})
    return out


LINKS = {0: "긴 막대", 1: "짝 막대"}


def pinch_skip():
    return {**own_skip(), **{frozenset((a, f"{n} 피스톤")): "핀으로 이어진 짝: 따로 셈" for a in LINKS.values() for n in SIDE.values()}}


def pinch_solids(balls):
    def fn(path, t, e):
        return [*statics().values(), *movers(min(max(t, -A), A), balls).values()]
    return fn


@lru_cache(None)
def nip(balls=True):
    return X.Pinch(lambda e: pinch_bodies(e, balls), [swing_path()], plays=pinch_plays(), skip=pinch_skip(), rules=True,
                   confirm=X.no_finger(pinch_solids(balls)))


class PinShape(CP.Shape):
    def __init__(self, g, pin):
        self.pin, self.full = pin, g.simplify(0.01)
        super().__init__(g.difference(Point(*pin).buffer(PIN_R, 48)))

    def rim(self, h, squeeze):
        if (h, squeeze) not in self._rim:
            self._rim[h, squeeze] = CP.rim(self.full, h, squeeze)
        return self._rim[h, squeeze]

    def fits(self, h, finger):
        k = "fit", h, finger
        if k not in self._rim:
            P_, N = self.rim(h, finger[1])
            far = np.hypot(*(P_ - np.array(self.pin)).T) >= PIN_R
            self._rim[k] = far & (self.dist(P_ + finger[0] / 2 * N) >= finger[0] / 2 - 0.3)
        return self._rim[k]


@lru_cache(None)
def pin_pinch(i, s, cut=True):
    """핀으로 이어진 짝(i: 0 긴 막대, 1 짝 막대, s: 왼쪽 -1, 오른쪽 1). cut=False 면 핀 둘레를 안 자르고 통째로"""
    a, b = LINKS[i], f"{SIDE[s]} 피스톤"
    pins = ((s * D_PIN, 0.0), (0.0, 0.0) if i == 0 else (0.0, -HH))

    def bodies(e):
        all_ = pinch_bodies(e, True)
        return {a: all_[a], b: all_[b]}
    g = "u" if i == 0 else "l"
    plays = {k: v for k, v in pinch_plays().items() if k in (g, ROD_G[s])}
    Q = X.Pinch(bodies, [swing_path()], plays=plays, rules=True, confirm=X.no_finger(pinch_solids(True)))
    if cut:
        for er in Q.errors:
            for nm, pin in zip((a, b), pins):
                Q._S[nm, er] = PinShape(Q.body(er)[nm][1], pin)
    return Q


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
    dict(file="465-panel.stl", label="본(펌프 통, 관, 눈금을 새긴 판, 축 기둥 둘과 멈춤 기둥 하나가 한 몸)", count=1, make=lambda: flat_make(panel_local()),
         pose="평평한 뒷면을 바닥에 놓고 새긴 면이 위로 가게 뽑아요(서포트 없이). 벽 4겹"),
    dict(file="465-beam.stl", label="긴 막대(공 끼우는 기둥이 한 몸)", count=1, make=lambda: flat_make(beam_local()),
         pose="눕힌 채 기둥이 위로 서게 뽑아요(서포트 없이). 벽 4겹, 채움 15퍼센트"),
    dict(file="465-link.stl", label="짝 막대(피스톤을 곧게 세워 주는 아래 막대)", count=1, make=lambda: flat_make(link_local()),
         pose="눕혀 뽑아요(서포트 없이). 벽 4겹"),
    dict(file="465-piston.stl", label="피스톤(막대와 머리가 한 몸, 왼쪽 오른쪽 같은 것)", count=2, make=lambda: flat_make(rod_local()),
         pose="눕혀 뽑아요(서포트 없이). 벽 4겹, 빨간색"),
    dict(file="465-ball.stl", label="공 추(뺐다 끼웠다 해요)", count=2, make=lambda: flat_make(ball_local()),
         pose="평평한 면을 바닥에 놓고 뽑아요(서포트 없이). 채움 100퍼센트, 검은색"),
    dict(file="465-cap.stl", label="마개", count=2, make=lambda: flat_make(cap_solid().rotate((180, 0, 0))), pose="막힌 앞면을 바닥에 놓고 뽑아요"),
]
SKEWERS = [
    dict(len=SK_AX, count=2, use="긴 막대와 짝 막대의 축(본의 축 기둥 속)", at=[H_U, H_D]),
    dict(len=SK_PIN, count=4, use="피스톤을 거는 핀", at=["긴 막대", "짝 막대"]),
    dict(len=SK_PEG, count=len(H_PEG), use="본을 뒤판에", at=list(H_PEG)),
]
RINGS = {2: 4}
BUY = []
CUT_TXT = f"{SK_AX} mm 2개, {SK_PIN} mm 4개, {SK_PEG} mm {len(H_PEG)}개"

# ═════════════════ 학생 글 ═════════════════
STROKE_TXT = f"{2 * STROKE:.0f}"
GUIDE = dict(
    principle="긴 막대는 가운데 축을 중심으로 시소처럼 기울어요. 피스톤 둘은 축에서 똑같은 거리에 걸려 있어서, 한쪽이 내려간 만큼 다른 쪽이 올라가요. "
              "그래서 두 피스톤의 눈금 수를 더하면 늘 6이에요. 진짜 펌프에서는 내려가는 피스톤이 물을 밀어내고 올라가는 피스톤이 물을 빨아들여, 두 펌프가 번갈아 일해 물이 거의 끊이지 않고 나와요. "
              "아래의 짝 막대는 긴 막대와 늘 나란히 움직여서 피스톤이 기울지 않고 곧게 서게 해 줘요.",
    steps=[
        f"지름 5 mm 대나무 꼬치를 {CUT_TXT}로 잘라요. 자른 끝은 사포로 다듬어요. 본을 뒤판에 대고 {SK_PEG} mm 꼬치 {len(H_PEG)}개를 {', '.join(H_PEG)} 구멍에 끝까지 꽂아요.",
        f"{SK_AX} mm 꼬치 2개를 {H_U}(위), {H_D}(아래) 구멍의 둥근 기둥 속에 뒤판 뒷면까지 꽂아요.",
        f"짝 막대를 {H_D} 기둥에 끼우고, 긴 막대를 {H_U} 기둥에 끼워요. 긴 막대 위쪽의 둥근 홈에는 작은 멈춤 기둥이 들어가요. 두 기둥 끝에 마개를 눌러 끼워요.",
        f"긴 막대와 짝 막대의 작은 구멍 4곳에 {SK_PIN} mm 꼬치 4개를 바닥까지 꽂아요. 이것이 네 핀이에요.",
        "피스톤의 두 구멍을 한쪽의 위 핀과 아래 핀에 함께 끼우고, 핀마다 2 mm 고리를 1개씩 눌러요. 반대쪽 피스톤도 똑같이 해요. 고리는 잘 돌 만큼만 눌러요.",
        "공 추를 긴 막대의 두 끝 기둥에 하나씩 끼워요. 공 옆의 화살표를 손끝으로 번갈아 눌러 시소처럼 흔들어요. 한 피스톤이 올라갈 때 다른 피스톤은 내려가는지 봐요.",
        "막대를 여러 자리에서 멈추고, 두 피스톤 뾰족한 끝이 가리키는 눈금 수를 읽어 더해 보세요. 공을 빼고 같은 세기로 톡 밀어, 공을 끼웠을 때와 움직이는 느낌을 견주어요.",
    ],
    ask=["왼쪽 피스톤이 눈금 1을 가리킬 때 오른쪽 피스톤은 몇을 가리킬까요? 왜 그럴까요?",
         "펌프가 하나뿐이라면 물은 어떻게 나올까요? 둘이 번갈아 일하면 무엇이 좋을까요?",
         "공 추를 끼우면 막대를 움직이기 시작할 때와 멈출 때 느낌이 어떻게 달라질까요?"],
    simplify=[
        "물과 밸브(물이 한쪽으로만 지나게 여닫는 덮개)는 만들지 않았어요. 진짜 펌프는 밸브가 있어야 물을 한 방향으로 보내요. 펌프 통과 물 나가는 관은 뒤의 본에 새긴 금이라 진짜 물은 흐르지 않아요.",
        "원래 그림의 펌프 통 속 피스톤은 벽 사이를 미끄러지지만, 손가락이 끼지 않게 벽을 없애고 아래에 짝 막대를 하나 더 두어 피스톤을 곧게 세웠어요.",
        "원래 그림의 사람(막대에 올라서서 손잡이를 잡고 좌우로 몸을 옮기는 모습)은 만들지 않았어요. 대신 손끝으로 양 끝의 화살표를 번갈아 눌러요.",
        "긴 막대의 핀 아래에 있는 큰 반달 모양과 피스톤의 둥근 머리는 손가락이 끼지 않게 넓힌 것이에요.",
        "막대가 너무 가지 않게 둥근 홈과 멈춤 기둥을 더했어요. 그래서 기우는 각은 원래 그림보다 조금 작아요.",
        "공 추는 막대를 저절로 계속 흔들어 주지는 않아요. 움직이기 시작한 막대가 조금 더 이어 가려는 버릇을 키워 주어요.",
    ],
    note="모든 부품은 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 공 추는 속을 꽉 채워야(채움 100퍼센트) 무거워요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요. "
         "핀의 고리를 너무 꽉 누르면 막대가 뻑뻑해져요.",
)


# ═════════════════ 부러짐 ═════════════════
def stress_rows():
    H = X.HOLD
    zm = (Z0 + Z1) / 2 - PAN_T
    T = Z1 - Z0
    f_stop = H * L_END / R_STOP
    piv = math.hypot(f_stop, H)
    x_fan, w_fan = 44.0, 16.0                       # 넓은 뿌리가 끝나는 자리(폭 16)
    m_in = H * (L_END - x_fan)
    x_mid, w_mid = 18.0, 25.0                       # 귀 옆의 넓은 자리(아래 8, 위 17)
    m_mid = H * (L_END - x_mid)
    zout = lambda w, t: (w * t ** 3 - max(w - 2 * X.WALL, 0) * max(t - 2 * X.SKIN, 0) ** 3) / (6 * t)      # noqa: E731
    zin = lambda h, t: (t * h ** 3 - max(t - 2 * X.SKIN, 0) * max(h - 2 * X.WALL, 0) ** 3) / (6 * h)      # noqa: E731
    arm_pin = (ZP0 + ZP1) / 2 - Z1
    f_pin = H * (1.0 + DISC / HH)
    return [(f"축 기둥 뿌리(막대 끝을 50 뉴턴으로 눌러 멈춤에 걸림: 축에 {piv:.0f} 뉴턴)", X.post_stress(piv * zm, POST_R, K.FIT_D / 2), X.LIM_X),
            (f"멈춤 기둥 뿌리({f_stop:.0f} 뉴턴, 길쭉한 단면 속 네모, 뿌리 몫 1.5배)", 1.5 * f_stop * zm / (2 * STOP_R * math.cos(30 * DEG) * (2 * STOP_A + STOP_R) ** 2 / 6), X.LIM_X),
            ("긴 막대(끝을 50 뉴턴, 넓은 뿌리가 끝나는 자리, 판 안)", m_in / zin(w_fan, T), X.LIM_P),
            ("긴 막대(끝을 앞뒤로 50 뉴턴, 같은 자리)", m_in / zout(w_fan, T), X.LIM_P),
            ("긴 막대(끝을 앞뒤로 50 뉴턴, 축 가까이 넓은 자리)", m_mid / zout(w_mid, T), X.LIM_P),
            ("멈춤 홈 귀(위 끝을 앞뒤로 50 뉴턴, 홈 아래 폭 24 자리)", H * (R_STOP + 10.0 - 22.0) / zout(24.0, T), X.LIM_P),
            ("긴 막대 핀 구멍 자리(핀 구멍이 판 안으로 뚫린 단면, 끝을 앞뒤로 50 뉴턴)", H * (L_END - D_PIN) / zout(19.0 - K.FIT_D, T), X.LIM_P),
            ("짝 막대(피스톤에서 앞뒤로 50 뉴턴)", H * (D_PIN - 12.0) / zout(14.0, T), X.LIM_P),
            ("공 기둥 뿌리(공을 50 뉴턴)", X.post_stress(H * (BALL_Z0 + BALL_H / 2 - Z1), BP_R), X.LIM_X),
            (f"핀 꼬치(피스톤 머리 아래 끝을 옆으로 50 뉴턴: 아래 핀에 {f_pin:.0f} 뉴턴)", X.skewer(f_pin, arm_pin, K.SKEWER_D, "외팔"), X.LIM_SK),
            ("핀 구멍 벽 눌림(같은 힘)", f_pin / (K.SKEWER_D * (Z1 - PIN_SINK)), X.LIM_P),
            ("피스톤 줄기(머리를 옆으로 50 뉴턴, 머리와 만나는 자리)", H * DISC / HH * (HH - DISC) / zin(12.0, ZP1 - ZP0), X.LIM_P),
            ("피스톤 줄기(머리를 앞뒤로 50 뉴턴, 머리와 만나는 자리)", H * DISC / HH * (HH - DISC) / zout(12.0, ZP1 - ZP0), X.LIM_P)]


def anchors():
    pegs = [PU, PD, *(K.hole(h) for h in H_PEG)]
    balls = [(*ball_at(s, a), BALL_Z1) for s in (-1, 1) for a in (-A, A)]
    heads = [(upin(s, a)[0], head_y(s, a), ZP1) for s in (-1, 1) for a in (-A, A)]
    stops = [(PU[0], PU[1] + R_STOP, Z1)]
    caps = [(*PU, CAP_Z1), (*PD, CAP_Z1)]
    return X.anchor_pull(panel_outline(), pegs, {"공": balls, "피스톤 머리": heads, "멈춤 기둥": stops, "마개": caps})


# ═════════════════ 검사 ═════════════════
def seen():
    def rod_(th):
        return [np.array((upin(s, th)[0] + dx, head_y(s, th) + dy, ZP1 + 2.3)) for s in (-1, 1) for dx in (-14.0, 0.0, 14.0) for dy in (-12.0, 0.0, 12.0)]

    def beam_(th):
        return [np.array((*(PU[0] + x * uv(th)[0] - v * uv(th)[1], PU[1] + x * uv(th)[1] + v * uv(th)[0]), Z1 + 0.05)) for x in (-70.0, -30.0, 30.0, 70.0) for v in (-5.0, 5.0)]

    def ball_(th):
        return [np.array((ball_at(s, th)[0] + 10 * math.cos(a), ball_at(s, th)[1] + 10 * math.sin(a), BALL_Z1 + 0.05)) for s in (-1, 1) for a in np.linspace(0, 2 * math.pi, 9)[:-1]]

    def solids(th):
        return [m for n, m in {**statics(), **movers(th)}.items() if n != "뒤판"]
    eye = X.model_eye((0.1, 1.80, 6.2), (0.1, 1.65, 0.15), (0.0, 100.0, Z1), 50.0)
    return X.seen({"긴 막대": beam_, "피스톤": rod_, "공 추": ball_}, solids, [float(v) for v in np.linspace(-A, A, 4)], eye)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    holes = [H_U, H_D, *H_PEG]
    ext = []
    for th in POSES:
        ext.append(at_u(beam_outline(), th).bounds)
        ext.append(at_d(link_outline(), th).bounds)
        for s in (-1, 1):
            ext.append(at_r(rod_outline(), s, th).bounds)
            ext.append(circ(BALL_R, ball_at(s, th)).bounds)
    e = (min(q[0] for q in ext), min(q[1] for q in ext), max(q[2] for q in ext), max(q[3] for q in ext))
    po = panel_outline().bounds
    rows.add("자리: 축과 꼬치가 뒤판 구멍에, 구멍 둘레 살 2 mm 이상, 본은 바닥판 윗면 위, 움직이는 것은 바닥판에서 18 mm 넘게 위이고 뒤판 안",
             all(K.name_of(*K.hole(h)) == h for h in holes) and po[1] >= K.BASE_TOP and po[3] <= K.BOARD_Y[1]
             and all(panel_outline().contains(circ(K.FIT_D / 2 + K.MIN_WALL, c)) for c in panel_holes())
             and e[1] - K.BASE_TOP >= 18.0 and e[0] >= K.BOARD_X[0] and e[2] <= K.BOARD_X[1] and e[3] <= K.BOARD_Y[1],
             f"축 {H_U}, {H_D}, 본 꼬치 {', '.join(H_PEG)}. 움직이는 것 가로 {e[0]:.1f}에서 {e[2]:.1f}, 세로 {e[1]:.1f}에서 {e[3]:.1f} mm(바닥판 윗면 {K.BASE_TOP:g})")
    sums = [head_y(-1, a) + head_y(1, a) for a in POSES]
    vert = max(abs(math.dist(upin(s, a), lpin(s, a)) - HH) + abs(upin(s, a)[0] - lpin(s, a)[0]) for a in POSES for s in (-1, 1))
    rise = head_y(1, A) - head_y(1, -A)
    stop_in = [float((movers(a)["긴 막대"] ^ K.prism(stop_outline(), PAN_T, Z1)).volume()) for a in (-A + 0.1, A - 0.1, -A - 1.5, A + 1.5)]
    rows.add("요점: 막대가 기울면 두 피스톤이 서로 반대로 오르내리고 두 높이의 합이 늘 같음. 피스톤은 늘 곧게 섬. 홈 끝이 멈춤 기둥에 닿아 멎음",
             max(sums) - min(sums) < 1e-9 and abs(rise - 2 * STROKE) < 1e-9 and vert < 1e-9 and head_y(-1, A) < head_y(1, A)
             and max(stop_in[:2]) <= X.TOL_V and min(stop_in[2:]) > 0.3,
             f"막대 각 위아래 {A:.2f}도, 피스톤 저마다 {rise:.1f} mm 오르내림(눈금 6칸), 두 머리 높이 합 {sums[0]:.2f}(달라짐 {max(sums) - min(sums):.2g}) mm. "
             f"두 핀이 위아래에서 어긋남 {vert:.2g}. 끝 0.1도 안쪽 겹침 {max(stop_in[:2]):.3f}, 1.5도 넘어가면 {min(stop_in[2:]):.1f} 세제곱 mm 로 막힘")
    reads = [((head_y(-1, a) - Y_MID) / (STROKE / 3) + 3, (head_y(1, a) - Y_MID) / (STROKE / 3) + 3) for a in POSES]
    tip_gap = min(TICK_X0 - (upin(1, a)[0] + TIP) for a in POSES)
    rows.add("눈금: 뾰족한 끝이 눈금 0에서 6 사이를 가리키고 두 수의 합이 6, 눈금 금에서 0.5에서 7.5 mm 떨어짐",
             all(abs(a + b - 6) < 1e-9 and -1e-9 <= a <= 6 + 1e-9 for a, b in reads) and 0.5 <= tip_gap and TICK_X0 - (D_PIN * math.cos(A * DEG) + TIP) <= 7.5,
             f"끝과 눈금 금 사이 가로 {tip_gap:.1f}에서 {TICK_X0 - (D_PIN * math.cos(A * DEG) + TIP):.1f} mm, 눈금 한 칸 {STROKE / 3:g} mm")
    wt = weights()
    c_on, c_off = coast(True), coast(False)
    i_on, i_off = inertia(True), inertia(False)
    hf, ub = hand_force(), unbalance()
    rows.add("공의 구실: 공을 끼우면 같은 빠르기에서 손을 놓아도 더 멀리 이어 감. 저절로 흔들리지는 않음(시소처럼 평형이라 되돌리는 힘이 없음)",
             i_on > 2.0 * i_off and c_on > c_off and abs(ub) / (L_END) < hf,
             f"공 하나 {wt['ball'][0]:.1f} 그램. 움직임의 관성 공 있음 {i_on / 1000:.0f}, 없음 {i_off / 1000:.0f}(천 그램 제곱 mm). 초속 60도에서 손을 놓으면 마찰(0.3, 축 무게만)로 더 가는 각 공 있음 {c_on:.1f}, 없음 {c_off:.1f}도. "
             f"되돌리는 힘이 없어 손을 놓은 뒤 왕복 흔들림은 0번. 끝에서 누르는 손 힘 약 {hf:.2f} 뉴턴, 좌우 무게 어긋남 {abs(ub):.2f} 뉴턴 mm")
    gap_b = min(circ(BALL_R, ball_at(s, a)).distance(at_r(rod_outline(), s, a)) for a in POSES for s in (-1, 1))
    gap_h = min(at_r(rod_outline(), -1, a).distance(at_r(rod_outline(), 1, a)) for a in POSES)
    gap_l = [at_u(beam_outline(), a).distance(at_d(link_outline(), a)) for a in POSES]
    rows.add("공과 피스톤, 두 피스톤 사이에 손가락 굵기(16 mm)보다 넓은 틈. 긴 막대의 반달 귀와 짝 막대 사이는 가는 손가락(10 mm)보다 좁아지지 않음",
             min(gap_b, gap_h) >= 16.0 and min(gap_l) >= 10.0,
             f"가장 가까울 때 공과 피스톤 {gap_b:.1f}, 두 피스톤 {gap_h:.1f} mm. 반달 귀와 짝 막대 {min(gap_l):.1f}에서 {max(gap_l):.1f} mm")
    jobs = [*X.pinch_jobs("nip(True)", 4), *X.pinch_jobs("nip(False)", 2)]
    jobs += [j for i in (0, 1) for c in (True, False) for j in X.pinch_jobs(f"pin_pinch({i}, 1, {c})", 1)]
    J, cpu = X.run_jobs(__file__, jobs)
    rows.pinch(nip(True).merge([J[j] for j in X.pinch_jobs("nip(True)", 4)]), "손가락 끼임(공을 끼움): 뒤판, 바닥판, 본, 축 기둥과 마개, 멈춤 기둥, 긴 막대와 공 기둥과 공, 짝 막대, 피스톤 둘, 핀 고리")
    rows.pinch(nip(False).merge([J[j] for j in X.pinch_jobs("nip(False)", 2)]), "손가락 끼임(공을 뺌: 드러난 공 기둥)")
    mirror = max(beam_outline().symmetric_difference(affinity.scale(beam_outline(), -1, 1, origin=(0, 0))).area,
                 link_outline().symmetric_difference(affinity.scale(link_outline(), -1, 1, origin=(0, 0))).area,
                 rod_outline().symmetric_difference(affinity.scale(rod_outline(), -1, 1, origin=(0, 0))).area)
    rows.add("좌우 대칭: 긴 막대, 짝 막대, 피스톤이 거울로 같아 핀 짝 끼임은 오른쪽만 셈", mirror < 0.01, f"뒤집어 겹쳤을 때 다른 넓이 {mirror:.4f} 제곱 mm")
    for i in (0, 1):
        whole = pin_pinch(i, 1, False).merge([J[j] for j in X.pinch_jobs(f"pin_pinch({i}, 1, False)", 1)])
        cut = pin_pinch(i, 1, True).merge([J[j] for j in X.pinch_jobs(f"pin_pinch({i}, 1, True)", 1)])
        rows.pinch(cut, f"손가락 끼임: {LINKS[i]}와 피스톤, 핀에서 {PIN_R:g} mm 밖(자르지 않은 통째 값: 지름 16 {whole['F16']:.1f}, 가는 손가락 {whole['F10']:.1f} 뉴턴)")
    rows.stress(stress_rows(), note="잡고 누르거나 밀고 당기는 힘은 모두 50 뉴턴. 막대를 뒤로 밀면 0.6 mm 뒤의 본이 받고, 앞으로 당기면 마개와 고리가 빠짐")
    rows.pegs(anchors(), len(H_PEG) + 2)
    v, who, n = X.overlap(statics(), lambda a: movers(a), POSES)
    rows.add("실제 입체끼리 겹침 0(17자세)", v <= X.TOL_V, f"겹침 최대 {v:.4f}{'(' + who + ')' if v > 1e-6 else ''} 세제곱 mm")
    rows.add("스치는 틈: 막대 뒤와 본 0.6, 피스톤과 막대 0.3, 고리와 피스톤 0.2, 큰 구멍 한쪽 0.4, 마개",
             Z0 - PAN_T >= 0.4 and ZP0 - Z1 >= 0.29 and ZPR[0] - ZP1 >= 0.19 and (BORE / 2 - POST_R) >= 0.3 and CAP_Z0 - Z1 >= 0.3 and BALL_Z0 - Z1 >= 0.3,
             f"본과 {Z0 - PAN_T:.1f}, 피스톤 {ZP0 - Z1:.1f}, 고리 {ZPR[0] - ZP1:.1f}, 구멍 {BORE / 2 - POST_R:.1f}, 마개 {CAP_Z0 - Z1:.1f}, 공 {BALL_Z0 - Z1:.1f} mm")
    m = movers(ASM)
    z = (0, 0, 1)
    order = [("본", S0["본"], z, 40.0), *((f"본 꼬치 {h}", S0[f"본 꼬치 {h}"], z, 40.0) for h in H_PEG), ("윗축 꼬치", S0["윗축 꼬치"], z, 40.0),
             ("아랫축 꼬치", S0["아랫축 꼬치"], z, 40.0), ("짝 막대", m["짝 막대"], z, 30.0), ("긴 막대", m["긴 막대"], z, 30.0),
             ("아랫 마개", S0["아랫 마개"], z, 20.0), ("윗 마개", S0["윗 마개"], z, 20.0),
             *((f"{n_} {k}", m[f"{n_} {k}"], z, 30.0) for n_ in SIDE.values() for k in ("윗핀", "아랫핀")),
             *((f"{n_} 피스톤", m[f"{n_} 피스톤"], z, 30.0) for n_ in SIDE.values()),
             *((f"{n_} {k}", m[f"{n_} {k}"], z, 15.0) for n_ in SIDE.values() for k in ("윗고리", "아랫고리")),
             *((f"{n_} 공", m[f"{n_} 공"], z, 40.0) for n_ in SIDE.values())]
    od = X.assembly([S0["뒤판"], S0["바닥판"]], order)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 앞에서 끼울 때 걸리는 데 없음", bad_[1] <= X.TOL_V, f"{len(od)}가지, 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    ok_len = (all(s_["len"] % 5 == 0 for s_ in SKEWERS) and AX_END - CAP_Z0 >= 2.0 and AX_END <= CAP_Z1 - 0.8 and Z_PIN[1] >= ZPR[1]
              and Z1 - PIN_SINK >= 7.0 and -K.BOARD_T + SK_PEG <= PAN_T and RINGS == {2: 4})
    rows.add("꼬치 길이 5 mm 단위, 마개에 2 mm 넘게 물리고 끝이 마개 속, 핀이 막대 속 7 mm 이상, 본 꼬치는 앞으로 안 튀어나옴", ok_len,
             f"{CUT_TXT}. 축 앞 끝 {AX_END:g}, 핀 {Z_PIN[1]:g}, 본 꼬치 {-K.BOARD_T + SK_PEG:g}. 핀이 막대 속 {Z1 - PIN_SINK:.1f} mm, 고리 2 mm 4개")
    used = {}
    for t_ in T[1:]:
        for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            used[int(x_)] = used.get(int(x_), 0) + int(y_)
    for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", T[0]):
        used[int(x_)] = used.get(int(x_), 0) + int(y_)
    want = {}
    for s_ in SKEWERS:
        want[s_["len"]] = want.get(s_["len"], 0) + s_["count"]
    texts = [GUIDE["principle"], GUIDE["note"], *T, *GUIDE["ask"], *GUIDE["simplify"], *[q["label"] + " " + q["pose"] for q in PARTS], *[q["use"] for q in SKEWERS]]
    wrong = [q for q in (*X.Rows.BAD, "뉴턴", "파스칼") if any(q in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not wrong and used == want and 4 <= len(T) <= 9 and named == set(holes)
    rows.add("학생 글: 기호와 어려운 단위 없음, 꼬치 길이와 개수, 구멍 이름이 표와 같음", ok, "맞음" if ok else f"틀림 {wrong} {used} {want} {named}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = dict(beam=("#6ea8fe", "#1d4ed8"), link=("#93c5fd", "#1e40af"), rod=("#fca5a5", "#b91c1c"), ball=("#a8a29e", "#44403c"), cap=("#cbd5e1", "#475569"))


def front(th):
    d = dict(beam=at_u(beam_plan(), th), marks=at_u(beam_marks(), th), link=at_d(link_plan(), th),
             posts=unary_union([circ(POST_R, PU), circ(POST_R, PD), stop_outline()]),
             caps=unary_union([circ(CAP_R, PU), circ(CAP_R, PD)]),
             rods=unary_union([at_r(rod_plan(), s, th) for s in (-1, 1)]),
             balls=unary_union([circ(BALL_R, ball_at(s, th)).difference(circ(BALL_HOLE / 2, ball_at(s, th))) for s in (-1, 1)]),
             bposts=unary_union([circ(BP_R, ball_at(s, th)) for s in (-1, 1)]))
    d["pins"] = unary_union([circ(K.RING_OD / 2, p) for s in (-1, 1) for p in (upin(s, th), lpin(s, th))])
    d["pinsk"] = unary_union([circ(K.SKEWER_D / 2, p) for s in (-1, 1) for p in (upin(s, th), lpin(s, th))])
    return d


def draw_panel(f):
    f.path(panel_plan(), "#f1f5f9", "#64748b", 1.0)
    f.path(engraving(), "#64748b", "none", 0)
    for h in H_PEG:
        f.skewer_end(*K.hole(h), name="")


def draw_mech(f, g):
    f.path(g["link"], *COL["link"], 1.0, 0.95)
    f.path(g["beam"], *COL["beam"], 1.0, 0.95)
    f.path(g["marks"], "#1e3a8a", "none", 0)
    f.path(g["rods"], *COL["rod"], 1.0, 0.93)
    f.path(g["pins"], "#99d6cc", "#0f766e", 1.0)
    f.path(g["pinsk"], "#c8a165", "#6b4f2a", 0.9)
    f.path(g["caps"], *COL["cap"], 1.0)
    f.path(g["balls"], *COL["ball"], 1.0, 0.96)
    f.path(g["bposts"], "#c7d2fe", "#1d4ed8", 0.9)


def draw_assembly():
    f = K.Fig(1500, 1040)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 52, "흐린 선은 왼쪽 끝을 다 누른 자리와 오른쪽 끝을 다 누른 자리예요. 두 눈금 수를 더하면 늘 6이에요.", "s", "start", px=True)
    f.at(750, 930, 4.6)
    f.board()
    f.path(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    draw_panel(f)
    g = front(ASM)
    f.path(g["posts"], "#e2e8f0", "#475569", 1.0)
    for a in (-A, A):
        q = front(a)
        for k in ("beam", "rods", "balls"):
            f.path(q[k], "none", "#64748b", 0.8)
    draw_mech(f, g)
    f.label(-30, PU[1] + 6, -124, 172, "긴 막대", "end", "s")
    f.label(-L_END - 8, PU[1], -126, 150, "공 추(뺄 수 있어요)", "end", "s")
    f.label(-30, PD[1], -124, 90, "짝 막대", "end", "s")
    f.label(-D_PIN - 14, Y_MID - 10, -124, 60, "피스톤", "end", "s")
    f.label(-D_PIN - 25, 34, -124, 34, "펌프 통(새긴 금)", "end", "s")
    f.label(PU[0] + 5, PU[1] - 5, 124, 172, f"축 기둥과 마개({H_U}, {H_D})", "start", "s")
    f.label(3, PU[1] + R_STOP, 30, 186, "멈춤 기둥", "start", "s")
    f.label(D_PIN, PU[1] - 4, 124, 112, "핀과 고리", "start", "s")
    f.label(TICK_X1, num_y(4), 124, 88, "눈금", "start", "s")
    f.label(20, 55, 124, 52, "물 나가는 관(새긴 금)", "start", "s")
    f.label(D_PIN + 15, 19, 124, 16, "빨아올리는 관과 물(새긴 금)", "start", "s")
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1600, 1400)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = dict(panel=(450, 360, 3.4), beam=(1200, 220, 3.4), link=(1200, 500, 3.4), piston=(1020, 850, 3.8), ball=(1300, 820, 5.0), cap=(1470, 820, 5.0))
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
    K.notes(f, 1300, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 2 mm 4개.",
                      "공 추는 속을 꽉 채워(채움 100퍼센트) 뽑아요. 피스톤 2개와 공 추 2개, 마개 2개."])
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    Tx = GUIDE["steps"]
    g = front(ASM)
    pan = panel_plan()
    posts = g["posts"]
    ax = [H_U, H_D]
    linkbeam = [g["link"], g["beam"], g["caps"]]
    steps = [
        dict(cap=Tx[0], new=[pan, posts], sk=H_PEG),
        dict(cap=Tx[1], old=[pan, posts], sk_old=H_PEG, sk=ax),
        dict(cap=Tx[2], old=[pan], sk_old=[*H_PEG, *ax], new=linkbeam),
        dict(cap=Tx[3], old=[pan, *linkbeam], sk_old=[*H_PEG, *ax], new=[g["pinsk"]]),
        dict(cap=Tx[4], old=[pan, *linkbeam], sk_old=[*H_PEG, *ax], new=[g["rods"], g["pins"]]),
        dict(cap=Tx[5], old=[pan, *linkbeam, g["rods"], g["pins"]], sk_old=[*H_PEG, *ax], new=[g["balls"]],
             arrows=[(-78, 160, -78, 141), (78, 160, 78, 141)]),
        dict(cap=Tx[6], old=[pan, *linkbeam, g["rods"], g["pins"], g["balls"]], sk_old=[*H_PEG, *ax], text=[(0, 40, "두 눈금의 합은 6")]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=2, pw=520,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S_ = GUIDE["steps"], statics()
    m = movers(ASM)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, h, solid: dict(kind="skewer", len=n, at=h, solid=solid)           # noqa: E731
    rg = lambda solid: dict(kind="ring", t=2, solid=solid)                              # noqa: E731
    return dict(turn=0, view=dict(az=22, el=12), steps=[
        dict(text=T[0], add=[pr("panel", S_["본"]), *(sk_(SK_PEG, h, S_[f"본 꼬치 {h}"]) for h in H_PEG)]),
        dict(text=T[1], add=[sk_(SK_AX, H_U, S_["윗축 꼬치"]), sk_(SK_AX, H_D, S_["아랫축 꼬치"])]),
        dict(text=T[2], add=[pr("link", m["짝 막대"]), pr("beam", m["긴 막대"]), pr("cap", S_["아랫 마개"]), pr("cap", S_["윗 마개"])]),
        dict(text=T[3], add=[sk_(SK_PIN, "긴 막대", m["왼 윗핀"]), sk_(SK_PIN, "긴 막대", m["오른 윗핀"]), sk_(SK_PIN, "짝 막대", m["왼 아랫핀"]), sk_(SK_PIN, "짝 막대", m["오른 아랫핀"])]),
        dict(text=T[4], add=[pr("piston", m["왼 피스톤"]), pr("piston", m["오른 피스톤"]), *(rg(m[f"{n} {k}"]) for n in SIDE.values() for k in ("윗고리", "아랫고리"))]),
        dict(text=T[5], add=[pr("ball", m["왼 공"]), pr("ball", m["오른 공"])]),
        dict(text=T[6], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
