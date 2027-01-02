# 198 이음 맹글 랙 — 출력만으로 만들기
# 앞의 손잡이로 작은 피니언(이 8)을 제자리에서 돌리면, 안쪽에 이 줄이 난 랙 틀이 좌우로 오가다가 끝에서 들리거나 내려와 피니언이 반대편 이 줄을 물어요.
# 랙 틀에는 섬 둘레를 도는 닫힌 홈이 있고 피니언 축(꼬치 끝)이 그 홈 속에 들어 있어요. 막대 둘이 랙 틀을 미끄럼 틀(롤러 넷 사이)에 이어 달아나지 않게 해요.
# 원본: src/mm507/models/m198.ts, kit/k198.ts, 설계표 docs/mm507-sheets/198.md. 원본과 다른 것은 GUIDE["simplify"].
# 좌표(mm): 뒤판 앞면 z = 0, 앞이 +z, 위가 +y. 각은 도, 반시계가 +. s = 축이 홈 중심선을 따라간 길이, th = 손잡이(피니언)가 돈 각.
import math
import os
import re
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402

NO = 198
NAME = "이음 맹글 랙"
MODEL = "m198"
DEG = math.pi / 180

# ═════════════════ 랙과 피니언 ═════════════════
MOD, NT, NE, NS = 2.5, 8, 10, 6                           # 모듈, 피니언 이, 끝 반원의 이, 곧은 줄의 이
RP = MOD * NT / 2                                         # 10
H = NE * MOD - RP                                         # 홈 중심선 끝 반원 반지름 15
LH = NS * math.pi * MOD / 2                               # 곧은 줄 반길이 23.6
LS = 4 * LH + 2 * math.pi * H                             # 홈 중심선 한 바퀴
TH_LOOP = LS / RP / DEG                                   # 한 바퀴에 피니언이 도는 각(1080도)
SHIFT = 0.3                                               # 피니언 전위(이뿌리를 두껍게)
RA, RF = RP + (1 + SHIFT - 0.1) * MOD, RP - (1.25 - SHIFT) * MOD   # 13.0, 7.6
TOOTH_S = MOD * (math.pi / 2 + 2 * SHIFT * math.tan(20 * DEG))
CLEAR = 0.6                                              # 랙을 깎을 때 피니언을 부풀린 값
TIP = RF + 0.9                                            # 랙 이끝: 홈 중심선에서 8.5(피니언 이뿌리와 0.9)
PR = 38.0                                                 # 랙 틀 바깥 반원 반지름
GW = K.TURN_D + 0.2                                       # 안내 홈 폭

# ═════════════════ 자리 ═════════════════
YC = 90.0                                                 # 피니언 축 높이
PIN_S = (67.8, 41.0)                                      # 미끄럼 틀의 막대 핀(위 왼쪽, 아래 오른쪽)
PIN_F = (45.0, 41.0)                                      # 랙 틀의 막대 핀(위 오른쪽, 아래 왼쪽)
LR = PIN_S[0] + PIN_F[0]                                  # 막대 핀 사이
SW, SH = 72.6, 64.2                                       # 미끄럼 틀 반폭, 반높이
ROLL_H = ["I1", "M1", "I15", "M15"]
RR, RFL = 5.5, 7.0                                        # 롤러 굴림 면, 테
H_PEG = ["A1", "E1", "G1", "O1", "Q1", "U1", "A15", "E15", "G15", "O15", "Q15", "U15"]
CX, CY0, CY1, WT = 115.0, 9.0, 171.0, 2.2                 # 덮개
POST_R = 4.8

# ═════════════════ 앞뒤 ═════════════════
Z_S = (0.2, 5.2)                                          # 미끄럼 틀
Z_PL = (5.4, 11.0)                                        # 랙 틀 바닥 판
Z_FLOOR = 7.6                                             # 안내 홈 바닥
Z_R = (11.0, 21.5)                                        # 이 줄 층
Z_P = (11.4, 21.0)                                        # 피니언 이
Z_ROD = (21.9, 24.9)                                      # 막대
Z_RG = (25.1, 27.1)                                       # 막대 앞 고리
Z0, Z1 = 28.0, 31.6                                       # 덮개 앞판
Z_KN = (32.0, 37.8)                                       # 손잡이 팔
Z_GRIP = 47.6                                             # 손잡이 알 앞 끝
R_KN, GRIP_R = 11.0, 5.2
HUB_R, HOLE_R, BOSS_R = 6.0, 6.2, 8.5
HEX = 10.0
SK_STUB, SK_SP, SK_FP, SK_ROLL, SK_POST = 30, 25, 20, 20, 35
STUB_Z = (Z_KN[1] - SK_STUB, Z_KN[1])                     # 7.8 에서 37.8
SP_Z = (Z_RG[1] - SK_SP, Z_RG[1])
FP_Z = (Z_RG[1] - SK_FP, Z_RG[1])
Z_RR = (8.0, 10.0)                                        # 롤러 앞 고리
SLOT_W, RIB, TIE, TIE_L = 6.16, 2.02, 2.1, 44.0
RHO = 1.24e-3 * 9.81e-3                                   # PLA 1 세제곱 mm 의 무게 N


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=64):
    return K.prism(circ(r, c, n), z0, z1)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def ring_solid(p, z0, z1):
    return cyl(K.RING_OD / 2, z0, z1, p) - cyl(K.RING_D / 2, z0 - 1, z1 + 1, p)


def pol(r, a, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG))


def put(g, a, c):
    return affinity.translate(affinity.rotate(g, a, origin=(0, 0)), *c)


def xsec_rot(m, deg, c):
    return m.rotate((0.0, 0.0, deg)).translate((c[0], c[1], 0.0))


def rot(p, f):
    return (math.cos(f) * p[0] - math.sin(f) * p[1], math.sin(f) * p[0] + math.cos(f) * p[1])


# ═════════════════ 운동 ═════════════════
def path(s):
    """홈 중심선(랙 틀 좌표): (x, y, 바깥 법선 각 rad, 토막 0 위 1 오른쪽 2 아래 3 왼쪽). s 는 시계 방향 길이"""
    s %= LS
    if s < 2 * LH:
        return (-LH + s, H, math.pi / 2, 0)
    u = s - 2 * LH
    if u < math.pi * H:
        a = math.pi / 2 - u / H
        return (LH + H * math.cos(a), H * math.sin(a), a, 1)
    u -= math.pi * H
    if u < 2 * LH:
        return (LH - u, -H, -math.pi / 2, 2)
    u -= 2 * LH
    a = -math.pi / 2 - u / H
    return (-LH + H * math.cos(a), H * math.sin(a), a, 3)


@lru_cache(maxsize=4096)
def pose(s):
    """축(0, YC)이 홈 중심선의 s 에 있을 때: 두 막대 길이 LR 로 랙 틀 기울기 phi(rad), 원점 (X, Y), 미끄럼 틀 x"""
    cx, cy, _, _ = path(s)

    def F(phi):
        rc = rot((cx, cy), phi)
        X_, Y_ = -rc[0], YC - rc[1]
        bt, bb = rot((PIN_F[0], PIN_F[1]), phi), rot((-PIN_F[0], -PIN_F[1]), phi)
        dyt = Y_ + bt[1] - (YC + PIN_S[1])
        dyb = Y_ + bb[1] - (YC - PIN_S[1])
        x1 = X_ + bt[0] + PIN_S[0] - math.sqrt(LR * LR - dyt * dyt)
        x2 = X_ + bb[0] - PIN_S[0] + math.sqrt(LR * LR - dyb * dyb)
        return x1 - x2, (x1 + x2) / 2, X_, Y_

    phi = 0.0
    for _ in range(30):
        a = F(phi)[0]
        if abs(a) < 1e-11:
            break
        phi -= a / ((F(phi + 1e-6)[0] - a) / 1e-6)
    _, xs, X_, Y_ = F(phi)
    return (phi, X_, Y_, xs)


def solve(th):
    """손잡이가 th 도 돈 때의 s (th = s / RP + phi)"""
    t = th * DEG
    s = RP * t
    for _ in range(12):
        s = RP * (t - pose(s)[0])
    return s


def state_s(s):
    phi, X_, Y_, xs = pose(s)
    return dict(s=s, th=(s / RP + phi) / DEG, phi=phi / DEG, X=X_, Y=Y_, xs=xs, seg=path(s)[3])


def state(th):
    return state_s(solve(th))


S_ASM = 0.5 * LH                                          # 조립 그림: 축이 위 곧은 홈 가운데 왼쪽
ASM = state_s(S_ASM)


# ═════════════════ 평면 윤곽 ═════════════════
def offs(off, n=720):
    """홈 중심선에서 바깥으로 off 띄운 닫힌 곡선"""
    out = []
    for i in range(n):
        x, y, b, _ = path(LS * i / n)
        out.append((x + math.cos(b) * off, y + math.sin(b) * off))
    return Polygon(out)


@lru_cache(None)
def pinion_plan():
    """피니언 이 윤곽(축이 원점, 돌림 0)"""
    return K.CM.involute_gear(NT, MOD, s=TOOTH_S, ra=RA, rf=RF)


@lru_cache(None)
def rack_hole():
    """이 줄 구멍: 이끝 선 안쪽과, 피니언(CLEAR 만큼 부풀림)이 홈을 따라 구르며 지나간 자리를 합친 것"""
    g = pinion_plan().buffer(CLEAR, 4)
    swept = []
    for s in np.linspace(0.0, LS, 1600, endpoint=False):
        x, y, _, _ = path(float(s))
        swept.append(put(g, float(s) / RP / DEG, (x, y)))
    u = unary_union([offs(TIP), *swept])
    return Polygon(u.exterior).simplify(0.01)


@lru_cache(None)
def frame_outline():
    return LineString([(-LH, 0.0), (LH, 0.0)]).buffer(PR, 64)


def rack_ring():
    return frame_outline().difference(rack_hole()).buffer(-0.4, 8).buffer(0.4, 8)


def ears():
    """막대 핀 귀 둘(바닥 판에서 앞면까지). 막대가 이 줄 테 위를 가리지 않게 테 바깥에 둠"""
    return unary_union([LineString([(k * 38.0, k * 31.0), (k * PIN_F[0], k * PIN_F[1])]).buffer(5.2, 32) for k in (1, -1)]).difference(rack_hole())


def groove_plan():
    return offs(GW / 2).difference(offs(-GW / 2))


def frame_pins():
    return [(PIN_F[0], PIN_F[1]), (-PIN_F[0], -PIN_F[1])]


def slide_pins():
    return [(-PIN_S[0], PIN_S[1]), (PIN_S[0], -PIN_S[1])]


def slide_plan():
    """미끄럼 틀(가운데가 원점): 위아래 가장자리 막대, 가운데 살 둘, 양쪽 기둥"""
    bars = [box(-SW, SH - 9.5, SW, SH), box(-SW, -SH, SW, -SH + 9.5), box(-SW, 17.0, SW, 23.0), box(-SW, -23.0, SW, -17.0),
            box(-SW, -SH, -SW + 10.0, SH), box(SW - 10.0, -SH, SW, SH)]
    return unary_union(bars).buffer(-1.0, 8).buffer(1.0, 8)


def rod_plan():
    """막대(첫 구멍이 원점, +x 로 LR)"""
    g = unary_union([circ(5.6), circ(5.6, (LR, 0.0)), box(0.0, -2.4, LR, 2.4)])
    return g.difference(unary_union([K.turn_hole(), K.turn_hole(LR, 0.0)]))


def knob_plan():
    """손잡이 팔(축이 원점, 알이 +x)"""
    return unary_union([circ(8.2), circ(GRIP_R + 0.3, (R_KN, 0.0)), box(0.0, -4.8, R_KN, 4.8)])


# ── 덮개 ──
def foot_plan():
    return box(-CX, CY0, CX, CY1)


def post_ties():
    out = []
    for h in H_PEG:
        x, y = K.hole(h)
        out.append(box(x - 2.5, CY0 + 0.5, x + 2.5, y) if y < YC else box(x - 2.5, y, x + 2.5, CY1 - 0.5))
    return out


def window_keep():
    keep = box(-CX + WT + 1.6, CY0 + WT + 1.6, CX - WT - 1.6, CY1 - WT - 1.6)
    stop = [circ(BOSS_R + 0.8, (0.0, YC)), *[circ(POST_R + 1.5, K.hole(h)) for h in H_PEG], *[t.buffer(1.2, 4) for t in post_ties()]]
    return keep.difference(unary_union(stop))


@lru_cache(None)
def windows():
    """앞판의 가로 좁은 창(폭 6), 44 mm 마다 살을 남김"""
    keep = window_keep()
    out, i, y = [], 0, CY0 + WT + 4.6
    while y < CY1 - WT - 4.0:
        g = box(-CX, y - SLOT_W / 2, CX, y + SLOT_W / 2).intersection(keep)
        ties = [box(x - TIE / 2, y - 5, x + TIE / 2, y + 5) for x in np.arange(-CX + (TIE_L / 2 if i % 2 else TIE_L), CX, TIE_L)]
        g = g.difference(unary_union(ties)).buffer(-1.5, 8).buffer(1.5, 8)
        out += [q for q in getattr(g, "geoms", [g]) if q.area > 30.0]
        y += SLOT_W + RIB
        i += 1
    return tuple(out)


def plate_plan():
    holes = [circ(HOLE_R, (0.0, YC)), *[K.fit_hole(*K.hole(h)) for h in H_PEG]]
    return foot_plan().buffer(-2.0, 8).buffer(2.0, 8).difference(unary_union([*windows(), *holes]))


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def cover():
    ring = foot_plan().buffer(-2.0, 8).buffer(2.0, 8).difference(foot_plan().buffer(-WT, 8))
    posts = unary_union([circ(POST_R, K.hole(h)) for h in H_PEG])
    walls = K.prism(unary_union([ring, posts, *post_ties()]).difference(unary_union([K.fit_hole(*K.hole(h)) for h in H_PEG])), 0.0, Z0 + 0.01)
    m = walls + K.prism(plate_plan(), Z0, Z1)
    m += cyl(BOSS_R, Z_R[1] + 0.2, Z0 + 0.01, (0.0, YC), 96) - cyl(HOLE_R, 0.0, Z1 + 1, (0.0, YC), 96)
    return m


@lru_cache(None)
def slide_local():
    """미끄럼 틀: 판과 막대 핀 통(앞으로)"""
    m = K.prism(slide_plan(), *Z_S)
    for p in slide_pins():
        m += cyl(4.8, Z_S[1] - 0.01, Z_ROD[0] - 0.2, p, 48)
    for p in slide_pins():
        m -= cyl(K.FIT_D / 2, SP_Z[0], 60.0, p, 48)
    return m


@lru_cache(None)
def frame_local():
    """랙 틀: 바닥 판(앞면에 깊이 3.4 의 닫힌 홈) + 이 줄 테. 섬은 홈 바닥 살로 판과 한 몸"""
    m = K.prism(unary_union([frame_outline(), ears()]), Z_PL[0], Z_PL[1]) - K.prism(groove_plan(), Z_FLOOR, Z_PL[1] + 1.0)
    m += K.prism(unary_union([rack_ring(), ears()]), Z_PL[1] - 0.01, Z_R[1])
    for p in frame_pins():
        m -= cyl(K.FIT_D / 2, 0.0, 60.0, p, 48)
    return m


@lru_cache(None)
def pinion_local():
    """피니언(축이 원점): 이, 둥근 통(덮개에서 돎), 육각 끝. 축 꼬치 구멍이 끝까지 뚫림"""
    m = K.prism(pinion_plan(), *Z_P)
    m += cyl(HUB_R, Z_P[1] - 0.01, Z_KN[0], n=96) + K.prism(K.hex_shape(0, 0, HEX), Z_KN[0] - 0.01, Z_KN[1])
    return m - cyl(K.FIT_D / 2, 0.0, 60.0)


@lru_cache(None)
def knob_local():
    """손잡이 팔: 육각 구멍(뚫림)과 손잡이 알"""
    m = K.prism(knob_plan().difference(K.hex_shape(0, 0, HEX + 0.15)), *Z_KN)
    return m + cyl(GRIP_R, Z_KN[1] - 0.01, Z_GRIP, (R_KN, 0.0), 64)


@lru_cache(None)
def rod_local():
    return K.prism(rod_plan(), *Z_ROD)


@lru_cache(None)
def roller_local():
    """롤러(축이 원점): 굴림 통 + 앞 테(45도 비탈)"""
    m = cyl(RR, 0.1, 5.31, n=96)
    m += mf.Manifold.cylinder(1.5, RR, RFL, 96).translate((0.0, 0.0, 5.3)) + cyl(RFL, 6.79, 7.3, n=96)
    return m - cyl(K.TURN_D / 2, -1.0, 12.0)


def board_solid():
    plate = box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])
    return K.prism(plate.difference(unary_union([K.fit_hole(x, y) for x, y in K.all_holes()])), -K.BOARD_T, 0.0) \
        - K.prism(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP), -K.BOARD_T - 1, 1.0)


def base_solid():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0))


@lru_cache(None)
def statics():
    d = {"뒤판": board_solid(), "바닥판": base_solid(), "덮개": cover()}
    for h in ROLL_H:
        d[f"롤러 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_ROLL)
        d[f"롤러 고리 {h}"] = ring_solid(K.hole(h), *Z_RR)
    for h in H_PEG:
        d[f"덮개 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_POST)
    return d


def frame_point(s, p):
    r = rot(p, s["phi"] * DEG)
    return (s["X"] + r[0], s["Y"] + r[1])


def rod_ends(s):
    """[(위 막대 첫 핀, 끝 핀), (아래 막대 첫 핀, 끝 핀)]"""
    sp = [(s["xs"] + x, YC + y) for x, y in slide_pins()]
    fp = [frame_point(s, p) for p in frame_pins()]
    return [(sp[0], fp[0]), (fp[1], sp[1])]


def movers(s):
    xs, th = s["xs"], s["th"]
    d = {"미끄럼 틀": slide_local().translate((xs, YC, 0.0)),
         "랙 틀": xsec_rot(frame_local(), s["phi"], (s["X"], s["Y"])),
         "피니언": xsec_rot(pinion_local(), th, (0.0, YC)),
         "손잡이": xsec_rot(knob_local(), th, (0.0, YC)),
         "축 꼬치": sk((0.0, YC), *STUB_Z)}
    for k, h in enumerate(ROLL_H):
        x, y = K.hole(h)
        d[f"롤러 {h}"] = xsec_rot(roller_local(), (1 if y < YC else -1) * xs / RR / DEG, (x, y))
    for nm, (a, b), pin_s, pin_f in zip(("위", "아래"), rod_ends(s), slide_pins(), frame_pins()):
        d[f"{nm} 막대"] = xsec_rot(rod_local(), math.degrees(math.atan2(b[1] - a[1], b[0] - a[0])), a)
        ps = (xs + pin_s[0], YC + pin_s[1])
        pf = frame_point(s, pin_f)
        d[f"{nm} 미끄럼 핀"] = sk(ps, *SP_Z)
        d[f"{nm} 틀 핀"] = sk(pf, *FP_Z)
        d[f"{nm} 미끄럼 고리"] = ring_solid(ps, *Z_RG)
        d[f"{nm} 틀 고리"] = ring_solid(pf, *Z_RG)
    return d


def run_poses():
    return [state_s(float(s)) for s in np.linspace(0.0, LS, 121)]


# ═════════════════ 끼임 ═════════════════
def pinch_bodies(e):
    """덮개 밖에서 손가락이 만나는 것: 뒤판, 바닥판, 덮개, 손잡이. 덮개 안의 것은 좁은 창 검사로 대신함"""
    fat = lambda g: g.buffer(e, 8) if e else g                                   # noqa: E731
    return {"뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
            "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0),
            "덮개": ("fix", fat(foot_plan()), Z1),
            "손잡이": ("k", fat(knob_plan()), Z_GRIP)}


def path_turn(t, e):
    return {"k": (t, (0.0, YC))}


def pinch_paths():
    return [X.Path("손잡이 한 바퀴", path_turn, 0.0, 360.0, "oneway", hand=[("k", (R_KN, 0.0))], same="손잡이는 제 축에서 돌기만 함")]


@lru_cache(None)
def nip():
    p = (K.TURN_D - K.SKEWER_D) / 2
    ends = [(0.0, p, 0.0), (0.0, -p, 0.0), (0.0, 0.0, p), (0.0, 0.0, -p)]
    return X.Pinch(pinch_bodies, pinch_paths(), plays={"k": ends}, rules=True, confirm=X.no_finger(finger_solids))


def finger_solids(path_name, t, e):
    s = dict(ASM)
    s["th"] = t
    return [*statics().values(), *movers(s).values()]


def window_probe():
    """창마다 손가락 끝(가는 손가락이 눌린 지름 7.5 에서 살 0.3 을 뺀 공)을 앞에서 밀어 넣어 가장 깊이 가는 z. 창은 0.3 mm 크게 뚫린 것으로 봄"""
    plate = K.prism(plate_plan().buffer(-0.3, 8), Z0, Z1)
    r = 7.5 / 2 - 0.3
    pts = []
    for w in windows():
        core = w.buffer(-2.6)
        for g in getattr(core, "geoms", [core]):
            if not g.is_empty:
                pts += [g.exterior.interpolate(s) for s in np.arange(0.0, g.exterior.length, 9.0)]
    ball = mf.Manifold.sphere(r, 24)
    deep = 99.0
    for p in pts:
        lo, hi = Z0 - r, Z1 + r + 0.1
        for _ in range(10):
            m = (lo + hi) / 2
            if (ball.translate((p.x, p.y, m)) ^ plate).volume() > 0.01:
                lo = m
            else:
                hi = m
        deep = min(deep, hi - r)
    rad = 0.0
    for w in windows():
        a, b = 0.0, 8.0
        for _ in range(12):
            m = (a + b) / 2
            a, b = (a, m) if w.buffer(-m).is_empty else (m, b)
        rad = max(rad, b)
    return deep, rad, r, len(pts)


# ═════════════════ 맞물림과 힘 ═════════════════
def play_at(ring, s, e=0.0, shift=0.0):
    """랙 틀은 그대로 두고 피니언만 앞뒤로 돌려 안 겹치는 폭(도). e: 피니언 윤곽 오차, shift: 축이 홈 안에서 법선 쪽으로 밀린 양. 처음부터 겹치면 -1"""
    x, y, b, _ = path(s)
    c = (x + shift * math.cos(b), y + shift * math.sin(b))
    g = pinion_plan()
    if e:
        g = g.buffer(e, 4)
    bad = lambda d: ring.intersects(put(g, s / RP / DEG + d, c))        # noqa: E731
    if bad(0.0):
        return -1.0
    side = []
    for sg in (1, -1):
        ok = 0.0
        while ok < 45.0 and not bad(sg * (ok + 0.5)):
            ok += 0.5
        on = ok + 0.5
        for _ in range(7):
            m = (ok + on) / 2
            ok, on = (ok, m) if bad(sg * m) else (m, on)
        side.append(ok)
    return side[0] + side[1]


@lru_cache(None)
def play_table():
    ring = rack_ring()
    shapely.prepare(ring)
    out = {}
    for key, e, shift, n in (("그대로", 0.0, 0.0, 240), ("통통", 0.3, 0.0, 120), ("홀쭉", -0.3, 0.0, 120), ("밖으로", 0.0, 0.5, 120), ("안으로", 0.0, -0.5, 120)):
        v = [play_at(ring, float(s), e, shift) for s in np.linspace(0.0, LS, n, endpoint=False)]
        out[key] = (min(v), max(v))
    return out


def weights():
    return (float(frame_local().volume()) * RHO, float(slide_local().volume()) * RHO)


def forces(mu, n=240):
    """축이 홈을 두 방향으로 한 바퀴 돌 때의 힘 균형(느린 움직임). 모르는 것: 이 힘 F, 홈 벽 힘 lam, 두 막대의 힘 T1 T2.
    랙 틀 가로·세로·돌림 셋과 미끄럼 틀 가로 하나. 풀리지 않거나 F 가 음수뿐이면 잠김. 돌려줌 (잠긴 자리 수, 손잡이 알의 힘 최대, 이 힘 최대, 막대 힘 최대)"""
    wf, ws = weights()
    rpin, rhub, c20, s20 = K.SKEWER_D / 2, HUB_R, math.cos(20 * DEG), math.sin(20 * DEG)
    locks, hand_max, f_max, t_max = 0, 0.0, 0.0, 0.0
    for way in (1, -1):                                          # +1: 손잡이 반시계
        for s in np.linspace(0.0, LS, n, endpoint=False):
            s = float(s) + 0.013
            st = state_s(s)
            b = path(s)[2] + st["phi"] * DEG
            nv = np.array((math.cos(b), math.sin(b)))
            tv = np.array((-nv[1], nv[0]))                        # 반시계 피니언이 이 줄을 미는 방향
            slip = -tv * way                                     # 축이 랙 틀에 대해 가는 방향(마찰이 틀에 주는 힘)
            vx = (state_s(s + way * 0.05)["X"] - state_s(s - way * 0.05)["X"]) / 0.1
            vx = 0.0 if abs(vx) < 0.05 else math.copysign(1.0, vx)
            o = np.array((st["X"], st["Y"]))
            pin = np.array((0.0, YC))
            cp = pin + RP * nv                                   # 이가 닿는 자리
            ends = rod_ends(st)
            u = []
            for k, (a, bb) in enumerate(ends):
                fp, sp = (np.array(bb), np.array(a)) if k == 0 else (np.array(a), np.array(bb))
                u.append(((sp - fp) / np.linalg.norm(sp - fp), fp))
            best = None
            for flank in (1, -1):
                f = tv * way * flank * c20 + nv * s20
                for sl in (1.0, -1.0):
                    R = mu * ws
                    sol = None
                    for _ in range(30):
                        A = np.zeros((4, 4))
                        rhs = np.zeros(4)
                        cw = pin + sl * rpin * nv                 # 축이 홈 벽에 닿는 자리
                        cols = [(f, cp), (sl * nv + mu * slip, cw), (u[0][0], u[0][1]), (u[1][0], u[1][1])]
                        for j, (v, p) in enumerate(cols):
                            r = p - o
                            A[0, j], A[1, j] = v[0], v[1]
                            A[2, j] = r[0] * v[1] - r[1] * v[0]
                        A[3, 2], A[3, 3] = u[0][0][0], u[1][0][0]
                        rhs[1] = wf
                        rhs[3] = -vx * R
                        try:
                            q = np.linalg.solve(A, rhs)
                        except np.linalg.LinAlgError:
                            break
                        R2 = mu * abs(ws - q[2] * u[0][0][1] - q[3] * u[1][0][1])
                        if abs(R2 - R) < 1e-6:
                            sol = q
                            break
                        R = 0.5 * (R + R2)
                    if sol is None or sol[0] < -1e-9 or sol[1] < -1e-9:
                        continue
                    F, N = float(sol[0]), float(sol[1])
                    react = np.linalg.norm(F * f + N * (sl * nv + mu * slip))
                    tau = F * c20 * RP * flank + mu * N * math.hypot(1.0, mu) * rpin + mu * react * rhub
                    hand = abs(tau) / R_KN
                    if best is None or hand < best[0]:
                        best = (hand, F, float(max(abs(sol[2]), abs(sol[3]))))
            if best is None:
                locks += 1
            else:
                hand_max, f_max, t_max = max(hand_max, best[0]), max(f_max, best[1]), max(t_max, best[2])
    return locks, hand_max, f_max, t_max


# ═════════════════ 부품, 꼬치 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    m = m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))
    for tol in (0.002, 0.004, 0.008, 0.012, 0.02, 0.03):
        q = m.as_original().simplify(tol)
        if X.watertight(q):
            return q
    return m


def flip(m):
    return m.rotate((180.0, 0.0, 0.0))


PARTS = [
    dict(file="198-frame.stl", label="랙 틀(닫힌 홈과 안쪽 이 줄이 한 몸)", count=1, make=lambda: flat_make(frame_local()), pose="평평한 뒷면을 바닥에 놓고 뽑아요(서포트 없이). 벽 4겹, 채움 40퍼센트, 밝은 색"),
    dict(file="198-pinion.stl", label="피니언(이 8개, 둥근 통과 육각 끝)", count=1, make=lambda: flat_make(pinion_local()), pose="이가 바닥에 닿게 세워 뽑아요(서포트 없이). 속까지 꽉 채움, 노란색"),
    dict(file="198-knob.stl", label="손잡이(팔과 알)", count=1, make=lambda: flat_make(knob_local()), pose="평평한 팔을 바닥에 놓고 알이 위로 서게 뽑아요(서포트 없이). 속까지 꽉 채움, 빨간색"),
    dict(file="198-rod.stl", label="붙듦 막대", count=2, make=lambda: flat_make(rod_local()), pose="눕혀 뽑아요(서포트 없이). 속까지 꽉 채움, 파란색"),
    dict(file="198-slide.stl", label="미끄럼 틀(핀 통 둘과 한 몸)", count=1, make=lambda: flat_make(slide_local()), pose="평평한 뒷면을 바닥에 놓고 통이 위로 서게 뽑아요(서포트 없이). 벽 4겹, 짙은 색"),
    dict(file="198-roller.stl", label="롤러(앞 테가 비탈)", count=4, make=lambda: flat_make(roller_local()), pose="통 쪽을 바닥에 놓고 넓은 테가 위로 가게 뽑아요(서포트 없이). 벽 4겹"),
    dict(file="198-cover.stl", label="덮개(좁은 창 앞판, 벽, 받침 통, 꼬치 기둥 한 몸)", count=1, make=lambda: flat_make(flip(cover())), pose="앞면을 바닥에 놓고 벽이 위로 서게 뽑아요(서포트 없이). 벽 3겹, 채움 15퍼센트, 밝은 색"),
]
SKEWERS = [
    dict(len=SK_POST, count=len(H_PEG), use=f"덮개 {len(H_PEG)}개", at=[*H_PEG]),
    dict(len=SK_STUB, count=1, use="피니언 축", at=["피니언"]),
    dict(len=SK_SP, count=2, use="미끄럼 틀의 막대 핀", at=["미끄럼 틀"]),
    dict(len=SK_FP, count=2 + len(ROLL_H), use="랙 틀의 막대 핀 2개, 롤러 4개", at=["랙 틀", *ROLL_H]),
]
RINGS = {2: 8}
BUY = []
CUT_TXT = f"{SK_POST} mm 꼬치 {len(H_PEG)}개, {SK_STUB} mm 꼬치 1개, {SK_SP} mm 꼬치 2개, {SK_FP} mm 꼬치 {2 + len(ROLL_H)}개"

# ═════════════════ 학생 글 ═════════════════
GUIDE = dict(
    principle="피니언은 제자리에서 돌기만 해요. 랙 틀에는 섬 둘레를 한 바퀴 도는 홈이 있고 피니언의 축 끝이 그 홈 속에 들어 있어서, 틀은 홈 모양대로만 움직일 수 있어요. "
              "곧은 홈에서는 틀이 옆으로 가고, 둥근 끝 홈에 이르면 틀이 둥글게 돌아 들리거나 내려와 피니언이 반대편 이 줄을 물어요. 그러면 틀은 반대쪽으로 돌아가요. "
              "막대 둘은 틀이 달아나거나 기울지 않게 미끄럼 틀에 이어 주고, 미끄럼 틀은 롤러 넷 사이에서 옆으로 오가요.",
    steps=[
        f"지름 5 mm 대나무 꼬치를 {CUT_TXT}로 잘라요. 자른 끝은 사포로 다듬어요. 2 mm 멈춤 고리 8개도 준비해요.",
        f"{SK_FP} mm 꼬치 4개를 {', '.join(ROLL_H)} 구멍에 뒤판 뒷면까지 꽂아요. 미끄럼 틀을 통이 앞으로 가게 뒤판에 대고, 롤러 4개를 통 쪽부터 끼워 틀의 위아래를 물게 한 뒤 고리를 하나씩 끼워요.",
        f"{SK_SP} mm 꼬치 2개를 미끄럼 틀의 두 통 구멍에 끝까지 눌러 끼워요. {SK_FP} mm 꼬치 2개는 랙 틀의 두 작은 구멍에 끝까지 눌러 끼워요.",
        "랙 틀을 미끄럼 틀 앞에 대고, 막대 2개를 통 꼬치와 틀 꼬치에 걸어요. 네 꼬치에 고리를 하나씩 끼워요. 틀이 위아래로 부드럽게 움직여야 해요.",
        "피니언을 랙 틀의 이 줄 안에 넣어 왼쪽 위에서 위 이 줄에 맞물려요. 피니언 가운데 구멍이 홈 바로 위에 와야 해요.",
        f"덮개를 씌우면서 피니언의 둥근 통을 가운데 구멍에 넣어요. {SK_POST} mm 꼬치 {len(H_PEG)}개를 {', '.join(H_PEG)} 구멍에 끝까지 눌러 꽂아요.",
        f"덮개 앞에서 손잡이를 육각 끝에 끼워요. {SK_STUB} mm 꼬치 1개를 손잡이 가운데에 밀어 넣어 손잡이 앞면과 나란하게 맞춰요. 뒤 끝이 홈 속에 들어가요.",
        "손잡이를 천천히 돌려요. 창으로 틀이 옆으로 가다가 끝에서 들리거나 내려오는 것을 지켜봐요. 손잡이를 거꾸로 돌려도 돼요.",
    ],
    ask=["피니언은 같은 쪽으로만 도는데 틀은 왜 갔다가 돌아올까요?",
         "홈이 곧은 줄 하나뿐이라면 틀은 끝에서 어떻게 될까요?",
         "막대가 하나뿐이면 틀은 어떻게 움직일까요?"],
    simplify=[
        "원본은 피니언 축이 뒤에서 나오고 섬을 가운데 띠쇠가 붙들어요. 손으로 앞에서 돌리려고, 홈을 막힌 홈으로 파서 섬을 바닥과 한 몸으로 하고 띠쇠는 없앴어요. 피니언 축은 앞의 덮개가 받쳐요.",
        "원본에는 없는 손잡이와 좁은 창 덮개를 달았어요. 덮개 안에 손가락이 끼지 않아요.",
        "이 줄의 곧은 부분은 원본보다 짧아요(이 6개씩).",
    ],
    note="모든 부품은 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 덮개를 벗긴 채로는 손잡이를 돌리지 않아요. 손잡이가 안 돌면 억지로 돌리지 말고 홈과 막대를 다시 확인해요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 부러짐, 받침 ═════════════════
def thick_at(g, r, a0, a1):
    return LineString([pol(r, a) for a in np.linspace(a0, a1, 400)]).intersection(g).length


def stress_rows():
    H_, d = X.HOLD, K.SKEWER_D
    Ft = H_ * R_KN / RP                                   # 틀이 걸린 채 손잡이를 비틀 때 이에 걸리는 접선 힘
    b = min(Z_P[1] - Z_P[0], Z_R[1] - Z_R[0])
    tp = thick_at(pinion_plan(), RF + 0.4, -22.5, 22.5)
    arm = RA - 1.0 - (RF + 0.4)
    ring = rack_ring()
    # 랙 이 뿌리: 위 곧은 줄의 이 하나를 뿌리 가까이에서 자른 길이
    yr = H + RA - 1.2
    cut = LineString([(-LH, yr), (LH, yr)]).intersection(ring)
    tr = min(g.length for g in getattr(cut, "geoms", [cut]) if g.length > 1.0)
    zhex = math.pi * HEX ** 3 / 16 * (1 - (K.FIT_D / HEX) ** 4)
    return [(f"피니언 이 뿌리(틀이 걸린 채 손잡이를 비틂, 이 하나, 뿌리 두께 {tp:.1f}, 폭 {b:.1f})", Ft * arm / (b * tp ** 2 / 6), X.LIM_P),
            (f"랙 이 뿌리(같은 힘, 두께 {tr:.1f})", Ft * (yr - (H + TIP + 0.8)) / (b * tr ** 2 / 6), X.LIM_P),
            ("손잡이 알 뿌리(앞 끝을 옆으로 밂)", X.post_stress(H_ * (Z_GRIP - Z_KN[1]), GRIP_R), X.LIM_X),
            ("피니언 둥근 통(손잡이 알 앞 끝을 옆으로 밂, 덮개 앞면에서)", X.post_stress(H_ * (Z_GRIP - Z1), HUB_R, K.FIT_D / 2), X.LIM_X),
            ("육각 끝 비틀림(손잡이 알을 비틂)", H_ * R_KN / zhex, X.LIM_X),
            ("손잡이 팔(알을 앞에서 누름)", H_ * R_KN / (9.6 * (Z_KN[1] - Z_KN[0]) ** 2 / 6), X.LIM_P),
            ("축 꼬치 홈 끝(피니언 뒷면에서 외팔, 이 힘을 홈 벽이 모두 받음)", Ft / math.cos(20 * DEG) * (Z_P[0] - (Z_FLOOR + Z_PL[1]) / 2) / (math.pi * d ** 3 / 32), X.LIM_SK),
            ("덮개 창 사이 살(44 mm 살을 10 뉴턴으로 누름)", 10.0 * TIE_L / 4 / (2 * RIB * (Z1 - Z0) ** 2 / 6), X.LIM_P),
            ("덮개 꼬치(옆으로 50 뉴턴을 둘이 나눔)", X.skewer(H_ / 2, 1.0, d, "외팔"), X.LIM_SK)]


def pull():
    pts = {"손잡이 앞 끝": [(R_KN * math.cos(a * DEG), YC + R_KN * math.sin(a * DEG), Z_GRIP) for a in range(0, 360, 45)],
           "덮개 모서리": [(x, y, Z1) for x in (-CX, CX) for y in (CY0, CY1)]}
    return X.anchor_pull(foot_plan(), [K.hole(h) for h in H_PEG], pts)


# ═════════════════ 검사 ═════════════════
def seen():
    def frame_(s):
        pts = []
        for x in np.arange(-60.0, 61.0, 6.0):
            for y in (-37.0, -33.0, 33.0, 37.0):
                pts.append((*frame_point(s, (x, y)), Z_R[1] + 0.05))
        return [np.array(p) for p in pts]

    def rods_(s):
        return [np.array((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Z_ROD[1] + 0.05)) for a, b in rod_ends(s) for t in np.linspace(0.05, 0.95, 19)]

    def pinion_(s):
        return [np.array((*pol(r, s["th"] + 45.0 * j + d, (0.0, YC)), Z_P[1] + 0.05)) for j in range(NT) for r in (10.0, 11.5) for d in (-4.0, 4.0)]

    def groove_(s):
        return [np.array((*frame_point(s, path(float(u))[:2]), Z_FLOOR + 0.05)) for u in np.linspace(0.0, LS, 60, endpoint=False)]

    def solids(s):
        return [m for n, m in {**statics(), **movers(s)}.items() if n not in ("뒤판", "바닥판")]
    eye = X.model_eye((0.0, 1.75, 6.0), (0.0, 1.72, 0.0), (0.0, YC - 1.5, 15.0), 50.0)
    return X.seen({"랙 틀": frame_, "붙듦 막대": rods_, "피니언 이": pinion_, "안내 홈": groove_}, solids, [state_s(float(v)) for v in np.linspace(0.0, LS, 12, endpoint=False)], eye)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    fine = [state_s(float(s)) for s in np.linspace(0.0, LS, 721)]
    xs_max = max(abs(s["xs"]) for s in fine)
    half = ears().bounds[3]                              # 막대 핀 귀까지의 반높이
    y_lo, y_hi = min(s["Y"] for s in fine) - half, max(s["Y"] for s in fine) + half
    rows.add("자리: 꼬치가 뒤판 구멍, 움직이는 것이 덮개 벽, 꼬치 기둥, 롤러 테에 안 닿음",
             all(K.name_of(*K.hole(h)) == h for h in (*ROLL_H, *H_PEG)) and CY0 > K.BASE_TOP and xs_max + SW < CX - WT - 0.3
             and y_lo > YC - (K.hole("I15")[1] - YC) + RFL and y_hi < K.hole("I15")[1] - RFL and YC - SH > K.hole("A1")[1] + POST_R and YC + SH < K.hole("A15")[1] - POST_R,
             f"롤러 {', '.join(ROLL_H)}, 덮개 {', '.join(H_PEG)}. 미끄럼 틀 가로 끝 {xs_max + SW:.1f}(덮개 안쪽 {CX - WT:g}), 랙 틀(귀까지) 높이 {y_lo:.1f}에서 {y_hi:.1f}")
    # 요점
    err = 0.0
    for s in fine:
        p = path(s["s"])
        q = frame_point(s, p[:2])
        err = max(err, math.hypot(q[0], q[1] - YC))
    Xs, Ys = [s["X"] for s in fine], [s["Y"] - YC for s in fine]
    rows.add("요점 1: 피니언은 제자리, 축은 늘 홈 한가운데, 랙 틀이 홈 모양대로 가로로 오가고 오르내림",
             err < 1e-6 and max(Xs) > LH + H - 0.5 and min(Xs) < -LH - H + 0.5 and max(Ys) > H - 0.5 and min(Ys) < -H + 0.5,
             f"축과 홈 가운데 어긋남 {err:.6f} mm. 틀 가로 {min(Xs):.1f}에서 {max(Xs):.1f}, 높이 {min(Ys):.1f}에서 {max(Ys):.1f} mm. 한 바퀴에 손잡이 {TH_LOOP / 360:.2f} 바퀴")
    ths = [s["th"] for s in fine]
    top = [s for s in fine[:-1] if s["seg"] == 0]
    bot = [s for s in fine[:-1] if s["seg"] == 2]
    rows.add("요점 2: 손잡이를 같은 쪽으로 돌리면 위 줄에서는 왼쪽, 아래 줄에서는 오른쪽, 끝에서 반대편 줄로 넘어감",
             all(b > a for a, b in zip(ths, ths[1:])) and all(b["X"] < a["X"] for a, b in zip(top, top[1:])) and all(b["X"] > a["X"] for a, b in zip(bot, bot[1:])),
             f"위 줄 {len(top)}자세 왼쪽으로, 아래 줄 {len(bot)}자세 오른쪽으로, 손잡이 각은 줄지 않음")
    rl = max(abs(math.dist(a, b) - LR) for s in fine for a, b in rod_ends(s))
    phi = max(abs(s["phi"]) for s in fine)
    rows.add("막대 둘이 랙 틀을 붙듦: 두 핀 사이가 그대로이고 틀 기울기 2도 아래", rl < 1e-6 and phi < 2.0, f"길이 어긋남 {rl:.6f} mm, 틀 기울기 최대 {phi:.2f}도")
    P = play_table()
    rows.add("맞물림: 한 바퀴 어디서도 이가 맞서거나 빠지지 않음(윤곽 오차 0.3, 홈 놀음 0.5 포함)",
             P["그대로"][0] > 0.5 and P["그대로"][1] < 10.0 and all(P[k][0] >= 0.0 for k in P) and max(v[1] for v in P.values()) < 22.5,
             "피니언이 헐겁게 도는 각(도): " + ", ".join(f"{k} {a:.1f}에서 {b:.1f}" for k, (a, b) in P.items()) + ". 이 간격 45도의 절반보다 작으면 이를 못 넘음")
    res = {mu: forces(mu) for mu in (0.2, 0.5, 0.85)}
    wf, ws = weights()
    rows.add(f"힘: 두 방향 모두 마찰 0.85 까지 잠기는 자리 없음, 마찰 0.5 에서 손잡이 알의 힘 {X.HAND_LIM:g} 뉴턴 아래",
             all(v[0] == 0 for v in res.values()) and res[0.5][1] <= X.HAND_LIM,
             f"랙 틀 {wf:.2f}, 미끄럼 틀 {ws:.2f} 뉴턴. 480자리씩: " + ", ".join(f"마찰 {mu:g} 잠김 {v[0]}곳, 손잡이 {v[1]:.2f}, 이 {v[2]:.2f}, 막대 {v[3]:.2f} 뉴턴" for mu, v in res.items()))
    deep, rad, br, npt = window_probe()
    rows.add("덮개 안으로 손가락이 못 듦: 창 어디에 밀어 넣어도 덮개 뒷면까지 못 가고, 벽은 뒤판까지",
             deep > Z0 and rad <= 3.1,
             f"창 {len(windows())}개(폭 {SLOT_W:g}), 창에 드는 가장 큰 원의 반지름 {rad:.2f}. 가는 손가락 끝(반지름 {br:.2f}), 창이 0.3 mm 크게 뚫렸을 때 {npt}자리에서 가장 깊은 곳 z {deep:.1f}(덮개 뒷면 {Z0:g}). 가운데 구멍은 피니언 통이 막음(틈 {HOLE_R - HUB_R:.1f})")
    J, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 2))
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 2)]), "손가락 끼임(덮개 밖: 뒤판, 바닥판, 덮개, 손잡이. 덮개 안은 앞의 창 검사)")
    rows.stress(stress_rows(), note=f"틀이 걸린 채 손잡이를 50 뉴턴으로 비틀면 이에 {X.HOLD * R_KN / RP:.0f} 뉴턴")
    rows.pegs(pull(), len(H_PEG))
    poses = run_poses()
    v, who, n = X.overlap(S0, lambda i: movers(poses[i]), list(range(len(poses))))
    rows.add("실제 입체끼리 겹침 0(손잡이를 돌리는 동안)", v <= X.TOL_V, f"{len(poses)}자세(홈 한 바퀴): 겹침 최대 {v:.4f}{'(' + who + ')' if v > 1e-6 else ''} 세제곱 mm")
    z = (0.0, 0.0, 1.0)
    m = movers(ASM)
    order = [*((f"롤러 꼬치 {h}", S0[f"롤러 꼬치 {h}"], z, 30.0) for h in ROLL_H), ("미끄럼 틀", m["미끄럼 틀"], z, 40.0),
             *((f"롤러 {h}", m[f"롤러 {h}"], z, 25.0) for h in ROLL_H), *((f"롤러 고리 {h}", S0[f"롤러 고리 {h}"], z, 15.0) for h in ROLL_H),
             *((f"{n_} 미끄럼 핀", m[f"{n_} 미끄럼 핀"], z, 40.0) for n_ in ("위", "아래")),
             ("랙 틀과 틀 핀", m["랙 틀"] + m["위 틀 핀"] + m["아래 틀 핀"], z, 40.0),
             *((f"{n_} 막대", m[f"{n_} 막대"], z, 25.0) for n_ in ("위", "아래")),
             *((f"{n_} {k} 고리", m[f"{n_} {k} 고리"], z, 20.0) for n_ in ("위", "아래") for k in ("미끄럼", "틀")),
             ("피니언", m["피니언"], z, 35.0), ("덮개", S0["덮개"], z, 45.0), *((f"덮개 꼬치 {h}", S0[f"덮개 꼬치 {h}"], z, 35.0) for h in H_PEG),
             ("손잡이", m["손잡이"], z, 25.0), ("축 꼬치", m["축 꼬치"], z, 35.0)]
    od = X.assembly([S0["뒤판"], S0["바닥판"]], order)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 앞에서 끼울 때 걸리는 데 없음", bad_[1] <= X.TOL_V, f"{len(od)}가지, 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    rings = [m[f"{n_} {k} 고리"] for n_ in ("위", "아래") for k in ("미끄럼", "틀")]
    stop = {"피니언 앞": X.first_stop(m["피니언"], [S0["덮개"]], z), "피니언 뒤": X.first_stop(m["피니언"], [m["랙 틀"]], (0.0, 0.0, -1.0)),
            "랙 틀 앞": X.first_stop(m["랙 틀"], [m["위 막대"], m["아래 막대"], S0["덮개"]], z), "미끄럼 틀 앞": X.first_stop(m["미끄럼 틀"], [m[f"롤러 {h}"] for h in ROLL_H], z),
            "막대 앞": X.first_stop(m["위 막대"] + m["아래 막대"], rings, z), "롤러 앞": X.first_stop(m["롤러 I1"], [S0["롤러 고리 I1"]], z)}
    rows.add("안 빠짐: 덮개, 막대, 고리, 롤러 테가 막음", all(w > 1e-3 and t_ < 2.0 for t_, w in stop.values()),
             ", ".join(f"{k} {t_:.2f} mm" for k, (t_, _) in stop.items()) + ". 손잡이, 축 꼬치, 고리는 마찰로 붙음(손잡이를 아주 세게 당기면 빠질 수 있음)")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    vols = [float(p["make"]().volume()) / 1000 * p["count"] for p in PARTS]
    rows.add("출력물 부피 300 세제곱 센티미터 아래", sum(vols) < 300, f"모두 {sum(vols):.0f}, " + ", ".join(f"{p['file']} {v_:.0f}" for p, v_ in zip(PARTS, vols)))
    ok_len = (all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and STUB_Z[0] > Z_FLOOR and STUB_Z[0] < Z_PL[1] - 2.0
              and SP_Z[0] >= Z_S[0] and FP_Z[0] >= Z_PL[0] and -K.BOARD_T + SK_ROLL <= Z0 and -K.BOARD_T + SK_POST <= Z1)
    used = {}
    for t_ in T[1:]:
        for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            used[int(x_)] = used.get(int(x_), 0) + int(y_)
    want = {s_["len"]: s_["count"] for s_ in SKEWERS}
    rows.add("꼬치 길이 5 mm 단위, 끝이 밖으로 안 나옴, 만드는 순서의 개수가 표와 같음", ok_len and used == want,
             f"{CUT_TXT}. 축 꼬치 뒤 끝 z {STUB_Z[0]:.1f}(홈 바닥 {Z_FLOOR:g}, 홈에 {Z_PL[1] - STUB_Z[0]:.1f} 잠김)")
    texts = [GUIDE["principle"], GUIDE["note"], *T, *GUIDE["ask"], *GUIDE["simplify"], *[p_["label"] + " " + p_["pose"] for p_ in PARTS], *[c_["use"] for c_ in SKEWERS]]
    bad = [c_ for c_ in (*X.Rows.BAD, "뉴턴", "파스칼") if any(c_ in t_ for t_ in texts)]
    rows.add("학생 글: 기호와 어려운 단위 없음, 단계 5에서 9개", not bad and 5 <= len(T) <= 9, "맞음" if not bad else f"틀림 {bad}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
C_COVER, C_KNOB = ("#cbd5e1", "#475569"), ("#dc4a3a", "#7f1d1d")
COL = dict(slide=("#8b95a5", "#334155"), frame=("#e7c873", "#8a6a16"), plate=("#e2e8f0", "#64748b"), pin=("#fde047", "#854d0e"),
           rod=("#93c5fd", "#1e40af"), roll=("#c8a46a", "#7c5a1e"), groove=("#475569", "#1e293b"))


def front(s_=None):
    s = ASM if s_ is None else s_
    fr = lambda g: put(g, s["phi"], (s["X"], s["Y"]))                              # noqa: E731
    rods = [put(rod_plan(), math.degrees(math.atan2(b[1] - a[1], b[0] - a[0])), a) for a, b in rod_ends(s)]
    rollers = [circ(RFL, K.hole(h)).difference(circ(K.TURN_D / 2, K.hole(h))) for h in ROLL_H]
    return dict(s=s, slide=affinity.translate(slide_plan(), s["xs"], YC), rollers=rollers,
                inner=fr(frame_outline().difference(unary_union([rack_ring(), ears(), groove_plan()]))), groove=fr(groove_plan()), ring=fr(unary_union([rack_ring(), ears()])),
                pin=put(pinion_plan().difference(circ(K.TURN_D / 2)), s["th"], (0.0, YC)), rods=rods,
                knob=put(knob_plan().difference(circ(K.TURN_D / 2)), s["th"], (0.0, YC)),
                pins=[p for a, b in rod_ends(s) for p in (a, b)])


def paint_inside(f, g, rods=True, pinion=True):
    f.path(g["slide"], *COL["slide"], 1.0, 1.0)
    for r in g["rollers"]:
        f.path(r, *COL["roll"], 1.0, 1.0)
    f.path(g["inner"], *COL["plate"], 1.0, 1.0)
    f.path(g["groove"], *COL["groove"], 1.0, 1.0)
    f.path(g["ring"], *COL["frame"], 1.0, 1.0)
    if pinion:
        f.path(g["pin"], *COL["pin"], 1.0, 1.0)
    if rods:
        for r in g["rods"]:
            f.path(r, *COL["rod"], 1.0, 0.95)


def draw_assembly():
    f = K.Fig(2560, 1000)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 52, "피니언은 제자리에서 돌고, 랙 틀이 홈을 따라 옆으로 가다가 끝에서 들리거나 내려와 반대편 이 줄을 물어요.", "s", "start", px=True)
    for ox, openit, title in ((680, False, "덮개를 씌운 모습"), (1880, True, "덮개를 벗긴 속(돌리지 않아요)")):
        f.at(ox, 900, 4.0)
        f.board()
        f.path(box(-115, 0, 115, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
        f.text(0, -14, title, "t")
        g = front()
        paint_inside(f, g)
        if openit:
            for p in g["pins"]:
                f.skewer_end(*p, name="")
            f.skewer_end(0.0, YC, name="")
            for h in ROLL_H:
                f.skewer_end(*K.hole(h), name="")
        else:
            f.path(plate_plan(), *C_COVER, 1.0, 0.85)
            f.path(g["knob"], *C_KNOB, 1.2, 1.0)
            f.skewer_end(0.0, YC, name="")
            f.path(circ(GRIP_R, pol(R_KN, g["s"]["th"], (0.0, YC))), "#fca5a5", "#7f1d1d", 1.0, 1.0)
            for h in H_PEG:
                f.skewer_end(*K.hole(h), name="")
    g = front()
    s = g["s"]
    L, R = -132.0, 132.0
    for ox, items in ((680, (((pol(R_KN, s["th"], (0.0, YC))), (L, 120.0), "손잡이", "end"), ((-100.0, 140.0), (L, 172.0), "덮개(좁은 창)", "end"), ((100.0, 20.0), (R, 30.0), "덮개 꼬치", "start"))),
                      (1880, (((s["xs"] - 67.8, 70.0), (L, 55.0), "미끄럼 틀", "end"), ((s["X"] - 55.0, s["Y"] + 26.0), (L, 140.0), "랙 틀(안쪽 이 줄)", "end"),
                              (frame_point(s, (LH + H, 0.0)), (R, 70.0), "안내 홈", "start"), ((0.0, YC - 8.0), (R, 45.0), "피니언(제자리)", "start"),
                              (((g["pins"][0][0] + g["pins"][1][0]) / 2, (g["pins"][0][1] + g["pins"][1][1]) / 2), (R, 140.0), "붙듦 막대", "start"),
                              ((K.hole("I15")[0], K.hole("I15")[1]), (L, 172.0), "롤러", "end")))):
        f.at(ox, 900, 4.0)
        for (px, py), (tx, ty), s_, side in items:
            f.label(px, py, tx, ty, s_, side, "s")
    f.text(1280, 975, f"꼬치: {CUT_TXT}. 멈춤 고리 2 mm 8개.", "s", "middle", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1600, 1420)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    s = 3.0
    at = {"frame": (260, 240), "slide": (830, 280), "pinion": (1190, 180), "knob": (1380, 180), "roller": (1200, 360), "rod": (1360, 360), "cover": (620, 900)}
    at["rod"] = (1300, 500)
    for p in PARTS:
        key = p["file"][4:-4]
        m = p["make"]()
        cx, cy = at[key]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        sc = 1.6 if key == "rod" else s
        f.at(cx, cy, sc)
        f.text(cx, cy - hh * sc - 22, p["label"].split("(")[0] + (f" {p['count']}개" if p["count"] > 1 else ""), "t", "middle", px=True)
        f.printed(K.D.man_plan(m), 1.0)
        for zz in (b[5] - 0.2, b[2] + 0.3):
            f.path(K.D.man_slice(m, float(zz)), "none", K.D.C["part_s"], 0.7, 0.9)
        f.text(cx, cy + hh * sc + 22, f"가로 {2 * hw:.0f}, 세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", "s", "middle", px=True)
    K.notes(f, 1360, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.", "멈춤 고리(2 mm) 8개. 더 살 것은 없어요."])
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    g = front()
    frame = [g["inner"], g["groove"], g["ring"]]
    a1 = [g["slide"], *g["rollers"]]
    a3 = [*a1, *frame, *g["rods"]]
    a4 = [*a3, g["pin"]]
    plate = plate_plan()
    knob = [g["knob"]]
    sp = [(g["s"]["xs"] + x, YC + y) for x, y in slide_pins()] + [frame_point(g["s"], p) for p in frame_pins()]
    steps = [
        dict(cap=T[0], old=[]),
        dict(cap=T[1], new=a1, sk=ROLL_H),
        dict(cap=T[2], old=a1, new=[g["ring"]], sk_old=ROLL_H),
        dict(cap=T[3], old=a1, new=[*frame, *g["rods"]]),
        dict(cap=T[4], old=a3, new=[g["pin"]]),
        dict(cap=T[5], old=a4, new=[plate], sk=H_PEG),
        dict(cap=T[6], old=[plate], new=knob, sk_old=H_PEG),
        dict(cap=T[7], old=[plate], new=knob, spin=[(0.0, YC, R_KN + 12, 200.0, 320.0)]),
    ]
    del sp
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=420,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 놓은 것, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S_ = GUIDE["steps"], statics()
    m = movers(ASM)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, h, solid: dict(kind="skewer", len=n, at=h, solid=solid)           # noqa: E731
    rg = lambda solid: dict(kind="ring", t=2, solid=solid)                            # noqa: E731
    return dict(turn=0, view=dict(az=28, el=12), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[*(sk_(SK_ROLL, h, S_[f"롤러 꼬치 {h}"]) for h in ROLL_H), pr("slide", m["미끄럼 틀"]),
                             *(pr("roller", m[f"롤러 {h}"]) for h in ROLL_H), *(rg(S_[f"롤러 고리 {h}"]) for h in ROLL_H)]),
        dict(text=T[2], add=[*(sk_(SK_SP, "미끄럼 틀", m[f"{n} 미끄럼 핀"]) for n in ("위", "아래")), *(sk_(SK_FP, "랙 틀", m[f"{n} 틀 핀"]) for n in ("위", "아래"))]),
        dict(text=T[3], add=[pr("frame", m["랙 틀"]), *(pr("rod", m[f"{n} 막대"]) for n in ("위", "아래")),
                             *(rg(m[f"{n} {k} 고리"]) for n in ("위", "아래") for k in ("미끄럼", "틀"))]),
        dict(text=T[4], add=[pr("pinion", m["피니언"])]),
        dict(text=T[5], add=[pr("cover", S_["덮개"]), *(sk_(SK_POST, h, S_[f"덮개 꼬치 {h}"]) for h in H_PEG)]),
        dict(text=T[6], add=[pr("knob", m["손잡이"]), sk_(SK_STUB, "손잡이 가운데", m["축 꼬치"])]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
