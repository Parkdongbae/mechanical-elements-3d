# 494 돌 집게 — 출력만으로 만들기
# 가위처럼 핀에서 엇갈린 두 팔의 위 끝을 고리 둘(링크)이 고리 쇠에 이어요. 끈을 당겨 고리 쇠를 올리면 위 끝이 모이면서
# 아래 발톱이 오므라들어 출력한 돌의 홈을 물고, 그대로 돌을 들어 올려요. 내려놓아 끈이 풀리면 무거운 고리 쇠가 처지며 발톱이 벌어져요.
# 원본: src/mm507/models/m494.ts, 설계표 docs/mm507-sheets/494.md. 원본과 다른 것은 GUIDE["simplify"].
# 끼임을 피하는 짜임: 가위 핀 둘레를 반지름 17 mm 의 둥근 판으로 메워 핀 가까이에 닫히는 모서리가 없고, 마름모 가운데의 빈 곳은 손가락이 못 들어갈 만큼 작아요.
# 곧게 미끄러지는 안내 없이 집게를 끈에 매달아요.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. al = 팔이 벌어진 각(도, 0 = 문 자세, + = 벌림). P = 가위 핀, T = 위 핀.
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

NO = 494
NAME = "돌 집게"
MODEL = "m494"
DEG = math.pi / 180
RHO, G9 = 1.24e-3, 9.81e-3
MU = 0.35                                               # 도는 곳과 끈의 어림 마찰
MU_ST = 0.3                                             # 발톱과 돌 홈 사이(출력 면)

# ═════════════════ 기구 치수 ═════════════════
ARM, LINK, PHI0 = 25.0, 24.4, 42.8                      # 위팔(P 에서 팔 끝 핀), 링크 핀 사이, 문 자세의 위팔 반각
AL_MIN, AL_MAX = -6.0, 14.0                             # 멈춤 홈이 허락하는 벌림
HUB, ARM_HW, LINK_HW, JAW_HW = 17.0, 5.25, 5.5, 5.5
BOSS_R, SLOT_R, SLOT_HW, BOSS_A = 3.6, 10.5, 3.9, 270.0
TIP = (19.5, -31.0)                                     # 오른쪽 발톱 끝(P 에서)
TIP_POLY = [TIP, (28.0, -25.0), (34.0, -25.0), (33.0, -31.0), (30.0, -36.0)]
JAW_LINE = [(0.0, 0.0), (18.0, -5.0), (27.0, -12.0), (30.5, -21.0), (30.0, -28.0)]
SAG = 0.3                                               # 돌이 발톱에 얹히며 처지는 양
STONE_HW, STONE_TOP, STONE_BOT = 23.5, -17.0, -58.0
X0 = -20.0                                              # 집게 가운데(왼쪽 줄)
P0 = K.BASE_TOP - STONE_BOT                             # 돌이 바닥판에 놓였을 때의 P 높이
LIFT = 12.0                                             # 들어 올리는 높이
STONE_AWAY = 75.0                                       # 돌을 치워 둘 때의 x

# ═════════════════ 앞뒤(뒤판 앞면이 0) ═════════════════
Z_PL = 4.0
ZLR = (5.0, 11.0)                                       # 오른쪽 링크
ZB = (11.6, 20.6)                                       # 뒤 팔
ZA = (21.2, 30.2)                                       # 앞 팔
ZLL = (30.8, 36.8)                                      # 왼쪽 링크
ZS = (ZB[0], ZA[1])                                     # 고리 쇠
ZST = (9.0, 33.0)                                       # 돌
Z_C = (ZB[0] + ZA[1]) / 2                               # 끈의 앞뒤 자리
ZH = (Z_C - 3.0, Z_C + 3.0)                             # 손잡이 고리
RING_T = 2.0
PINS = dict(T=(1.0, 40, (2.6, 37.0)), L=(19.0, 20, (19.0, 37.0)), R=(2.7, 20, (2.7, 20.7)), P=(8.0, 25, (9.4, 30.4)))     # 꼬치 시작 z, 길이, 고리 뒷면 z 둘
SK_PEG = 10

# ═════════════════ 끈과 걸이 ═════════════════
POST_Y, POST_R, FLOOR_R = 150.0, 9.0, 6.75
CORD_D = 1.5
ROPE_R = FLOOR_R + CORD_D / 2
POSTS = [(X0 + ROPE_R, POST_Y), (60.0 - ROPE_R, POST_Y)]
HX = 60.0                                               # 손잡이 줄의 x
H_RO, H_RI = 13.0, 8.0                                  # 손잡이 고리
S_TOP, S_HW, CORD_AT, S_END = 19.0, 5.5, 14.0, 8.5        # 고리 쇠: T 에서 위 끝, 반 폭, 끈 구멍, 아래 눈의 반지름
HOOK_R = 7.0

H_PEG = ["I15", "L15", "O15", "R15", "U15", "I13", "L13", "O13", "R13", "U13", "P10", "P6", "Q6", "S6", "U6", "U7"]


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=96):
    return K.prism(circ(r, c, n), z0, z1)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def rot(p, a):
    c, s = math.cos(a * DEG), math.sin(a * DEG)
    return (c * p[0] - s * p[1], s * p[0] + c * p[1])


def mv(g, a, c):
    return affinity.translate(affinity.rotate(g, a, origin=(0, 0)), *c)


def mir(g):
    return affinity.scale(g, -1.0, 1.0, origin=(0, 0))


def pol(r, a):
    return (r * math.cos(a * DEG), r * math.sin(a * DEG))


# ═════════════════ 움직임 ═════════════════
def phi(al):
    return PHI0 + al


def height(al):
    """T 와 P 사이"""
    f = phi(al) * DEG
    return ARM * math.cos(f) + math.sqrt(LINK ** 2 - (ARM * math.sin(f)) ** 2)


def psi(al):
    """링크가 세로선과 이루는 각"""
    return math.asin(ARM * math.sin(phi(al) * DEG) / LINK) / DEG


T_OPEN = P0 + height(AL_MAX)                            # 끈이 가장 풀렸을 때 T 높이
TRAVEL = P0 + LIFT + height(0.0) - T_OPEN
HY0 = 112.0                                             # 그때의 손잡이 가운데
HOOK_X = 96.0                                           # 걸이 못은 끈 줄의 오른쪽(손잡이가 오르내리는 길 밖)
CORD_HANG = POST_Y - (HY0 - TRAVEL)                     # 돌을 든 때 끈이 감겨 내려온 길이(기둥에서 손잡이 가운데까지)
HOOKED = (HOOK_X, POST_Y - math.sqrt(CORD_HANG ** 2 - (HOOK_X - HX) ** 2))        # 못에 건 손잡이 가운데
HOOK = (HOOK_X, HOOKED[1] - (H_RI - HOOK_R))            # 걸이 못(손잡이 구멍의 윗가장자리가 못에 얹힘)
NEAR_X = HOOK_X - HOOK_R - H_RO                         # 걸기 전에 못에 닿는 곳까지 옆으로 옮긴 손잡이


def state(al, py=P0, sx=X0, sy=None):
    """al, P 높이 → 핀 자리와 링크 각. 돌은 (sx, sy)(P 처럼 재는 기준)"""
    T = (X0, py + height(al))
    L = (X0 - ARM * math.sin(phi(al) * DEG), py + ARM * math.cos(phi(al) * DEG))
    R = (2 * X0 - L[0], L[1])
    return dict(al=al, P=(X0, py), T=T, L=L, R=R, al_l=math.atan2(L[1] - T[1], L[0] - T[0]) / DEG,
                al_r=math.atan2(R[1] - T[1], R[0] - T[0]) / DEG, stone=(sx, P0 if sy is None else sy), hy=HY0 - (T[1] - T_OPEN), hx=HX)


def lifted(d):
    """돌을 d mm 올린 자세(d = 0 은 바닥에 놓고 문 자세)"""
    return state(0.0, P0 + d, X0, P0 + max(d - SAG, 0.0))


def empty(al, py=P0 + LIFT):
    return state(al, py, STONE_AWAY)


ASM = state(AL_MAX)


# ═════════════════ 평면 윤곽 ═════════════════
L0 = (-ARM * math.sin(PHI0 * DEG), ARM * math.cos(PHI0 * DEG))     # 문 자세의 앞 팔 위 핀(P 에서)
R0 = (-L0[0], L0[1])


def jaw():
    return unary_union([LineString(JAW_LINE).buffer(JAW_HW, 32), Polygon(TIP_POLY)])


def slot_plan():
    """앞 팔 좌표의 멈춤 홈: 뒤 팔의 혹은 앞 팔에서 보면 BOSS_A - 2 al 에 옴"""
    return LineString([pol(SLOT_R, BOSS_A - 2 * a) for a in np.linspace(AL_MIN, AL_MAX, 40)]).buffer(SLOT_HW, 32)


@lru_cache(None)
def arm_front_outline():
    return unary_union([circ(HUB), LineString([(0.0, 0.0), L0]).buffer(ARM_HW, 32), jaw()])


@lru_cache(None)
def arm_back_outline():
    return mir(arm_front_outline())


@lru_cache(None)
def tip_front():
    """발톱 끝의 두꺼운 곳(두 팔의 층을 다 덮어 돌이 앞뒤로 안 젖혀지게)"""
    return Polygon(TIP_POLY)


def arm_front_plan():
    return arm_front_outline().difference(unary_union([K.turn_hole(0, 0), K.turn_hole(*L0), slot_plan()]))


def arm_back_plan():
    return arm_back_outline().difference(unary_union([K.turn_hole(0, 0), K.turn_hole(*R0)]))


def link_outline():
    return LineString([(0.0, 0.0), (LINK, 0.0)]).buffer(LINK_HW, 32)


def link_plan():
    return link_outline().difference(unary_union([K.turn_hole(0, 0), K.turn_hole(LINK, 0)]))


def shackle_outline():
    """위 핀을 가운데로 한 둥근 눈(링크가 돌아도 겉이 안 움직여 손가락이 안 조여짐) 위에 좁고 곧은 추"""
    return unary_union([circ(S_END), box(-S_HW + 2.0, 0.0, S_HW - 2.0, S_TOP - 2.0).buffer(2.0, 16)])


def shackle_plan():
    return shackle_outline().difference(unary_union([K.turn_hole(0, 0), circ(1.6, (0.0, CORD_AT), 48)]))


@lru_cache(None)
def stone_outline():
    right = [(15.0, STONE_TOP), (STONE_HW, -23.5), (STONE_HW, TIP[1] + 4.3), (TIP[0] - 0.3, TIP[1]), (STONE_HW, TIP[1] - 4.3), (STONE_HW, STONE_BOT)]
    return Polygon(right + [(-x, y) for x, y in right[::-1]])


def stone_marks():
    g = unary_union([LineString([(x, y), (x + 5.0, y + 5.0)]).buffer(0.5, 4) for x in (-17.0, -5.0, 8.0) for y in (-52.0, -39.0)])
    return g.intersection(stone_outline().buffer(-2.5))


def handle_plan():
    return circ(H_RO).difference(circ(H_RI))


@lru_cache(None)
def plate_outline():
    g = unary_union([box(-29.0, 133.0, 108.0, 169.0), box(42.0, 62.0, 108.0, 169.0)])
    return g.buffer(-4.0).buffer(4.0, 16)


def peg_xy():
    return [K.hole(h) for h in H_PEG]


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def post_solid():
    """끈이 걸리는 홈 기둥(제 좌표: 축 = z). 45도 비탈의 홈"""
    d = POST_R - FLOOR_R
    prof = [(0.0, Z_PL - 0.01), (POST_R, Z_PL - 0.01), (POST_R, Z_C - 0.8 - d), (FLOOR_R, Z_C - 0.8), (FLOOR_R, Z_C + 0.8),
            (POST_R, Z_C + 0.8 + d), (POST_R, Z_C + 1.4 + d), (0.0, Z_C + 1.4 + d)]
    cs = mf.CrossSection([[(float(r), float(z)) for r, z in prof]], mf.FillRule.NonZero)
    return mf.Manifold.revolve(cs, 128)


HOOK_Z = ZH[1] + 0.6


@lru_cache(None)
def frame_asm():
    m = K.prism(plate_outline(), 0.0, Z_PL)
    for c in POSTS:
        m += post_solid().translate((c[0], c[1], 0))
    m += cyl(HOOK_R, Z_PL - 0.01, HOOK_Z, HOOK)
    for c in peg_xy():
        m -= cyl(K.FIT_D / 2, -1.0, 45.0, c, 64)
    return m


@lru_cache(None)
def arm_front_local():
    m = K.prism(arm_front_plan(), *ZA)
    return m + K.prism(tip_front(), ZB[0], ZA[0] + 0.01)


@lru_cache(None)
def arm_back_local():
    m = K.prism(arm_back_plan(), *ZB)
    m += K.prism(mir(tip_front()), ZB[1] - 0.01, ZA[1])
    return m + cyl(BOSS_R, ZB[1] - 0.01, ZA[0] + 6.0, pol(SLOT_R, BOSS_A), 64)


@lru_cache(None)
def link_local():
    return K.prism(link_plan(), 0.0, ZLR[1] - ZLR[0])


@lru_cache(None)
def shackle_local():
    return K.prism(shackle_plan(), *ZS)


@lru_cache(None)
def stone_local():
    return K.prism(stone_outline(), *ZST) - K.prism(stone_marks(), ZST[1] - 0.8, ZST[1] + 1.0)


@lru_cache(None)
def handle_local():
    return K.prism(handle_plan(), *ZH)


def place(m, a, c, z=0.0):
    return m.rotate((0, 0, a)).translate((c[0], c[1], z))


def rope_pts(s):
    """끈 가운데 선(고리 쇠 위 끝 → 기둥 둘 → 손잡이 고리 위 끝)"""
    a0, a1 = POSTS
    pts = [(X0, s["T"][1] + S_TOP)]
    pts += [(a0[0] + ROPE_R * math.cos(a * DEG), a0[1] + ROPE_R * math.sin(a * DEG)) for a in np.linspace(180.0, 90.0, 16)]
    pts += [(a1[0] + ROPE_R * math.cos(a * DEG), a1[1] + ROPE_R * math.sin(a * DEG)) for a in np.linspace(90.0, 0.0, 16)]
    return pts + [(s["hx"], s["hy"] + H_RO)]


def cord_solid(s):
    g = LineString(rope_pts(s)).buffer((CORD_D - 0.1) / 2, 8)
    g = g.difference(unary_union([box(-200, -200, 200, s["T"][1] + S_TOP + 0.05), circ(H_RO + 0.05, (s["hx"], s["hy"]))]))
    return K.prism(g, Z_C - 0.7, Z_C + 0.7)


def pin_solid(name, s):
    z0, n, _ = PINS[name]
    return sk(s[name], z0, z0 + n)


def ring_solid(name, i, s):
    z = PINS[name][2][i]
    return cyl(K.RING_OD / 2, z, z + RING_T, s[name], 64) - cyl(K.RING_D / 2, z - 1, z + RING_T + 1, s[name], 64)


RING_KEYS = [(n, i) for n in PINS for i in (0, 1)]


@lru_cache(None)
def statics():
    holes = unary_union([K.fit_hole(*c) for c in peg_xy()])
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(holes), -K.BOARD_T, 0),
         "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "받침틀": frame_asm()}
    for h in H_PEG:
        d[f"틀 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_PEG)
    return d


def near(x):
    """돌을 든 채 손잡이를 걸이 못 쪽으로 옮김"""
    return dict(lifted(LIFT), hx=x)


def movers(s):
    m = {"앞 팔": place(arm_front_local(), s["al"], s["P"]), "뒤 팔": place(arm_back_local(), -s["al"], s["P"]),
         "왼쪽 링크": place(link_local(), s["al_l"], s["T"], ZLL[0]), "오른쪽 링크": place(link_local(), s["al_r"], s["T"], ZLR[0]),
         "고리 쇠": place(shackle_local(), 0.0, s["T"]), "돌": place(stone_local(), 0.0, s["stone"]), "손잡이 고리": place(handle_local(), 0.0, (s["hx"], s["hy"]))}
    for n in PINS:
        m[f"{n} 핀"] = pin_solid(n, s)
    for n, i in RING_KEYS:
        m[f"{n} 고리 {i}"] = ring_solid(n, i, s)
    return m


def low_y(al):
    return min(mv(arm_front_outline(), al, (0, 0)).bounds[1], mv(arm_back_outline(), -al, (0, 0)).bounds[1])


HY_MAX = POST_Y - POST_R - H_RO - 0.1                   # 손잡이 고리가 끈 기둥에 걸리는 높이


def p_low(al):
    """빈 집게를 내릴 수 있는 가장 낮은 P: 손잡이가 기둥에 걸리거나 발톱이 바닥판에 닿을 때까지"""
    return max(K.BASE_TOP - low_y(al) + 0.3, T_OPEN - (HY_MAX - HY0) - height(al))


def poses():
    out = [state(float(a)) for a in np.linspace(AL_MAX, 0.0, 15)]
    out += [lifted(float(d)) for d in np.linspace(0.0, LIFT, 9)]
    out += [empty(float(a)) for a in np.linspace(AL_MIN, AL_MAX, 11)]
    out += [near(float(x)) for x in np.linspace(HX, NEAR_X, 4)]
    out += [empty(a, float(y)) for a in (AL_MIN, AL_MAX) for y in np.linspace(p_low(a), P0 + LIFT, 6)]
    return out


# ═════════════════ 무게와 힘 ═════════════════
def mass_props(m, full=False):
    """벽 4겹에 속 15퍼센트일 때의 (무게 g, x, y). full: 속을 꽉 채움"""
    b = m.bounding_box()
    tot = mx = my = 0.0
    for z in np.arange(b[2] + 0.25, b[5], 0.5):
        g = K.D.man_slice(m, float(z))
        if g.is_empty:
            continue
        parts = [(g, 1.0)]
        if not full and min(z - b[2], b[5] - z) >= 1.2:
            inner = g.buffer(-X.WALL)
            if not inner.is_empty:
                parts.append((inner, -0.85))
        for q, w in parts:
            for p in getattr(q, "geoms", [q]):
                dv = w * p.area * 0.5 * RHO
                c = p.centroid
                tot, mx, my = tot + dv, mx + dv * c.x, my + dv * c.y
    return tot, mx / tot, my / tot


@lru_cache(None)
def weights():
    ring_g = math.pi * (K.RING_OD ** 2 - K.RING_D ** 2) / 4 * RING_T * RHO
    pin_g = {n: math.pi * K.SKEWER_D ** 2 / 4 * PINS[n][1] * 0.7e-3 for n in PINS}                  # 대나무 0.7 g/cm3
    return dict(front=mass_props(arm_front_local()), back=mass_props(arm_back_local()), link=mass_props(link_local())[0],
                shackle=mass_props(shackle_local(), True), stone=mass_props(stone_local(), True), handle=mass_props(handle_local())[0],
                joint={n: pin_g[n] + 2 * ring_g for n in PINS})


def energy(al):
    """돌 위에 P 가 얹힌 채 벌림 al 일 때의 위치 에너지(N mm). 손잡이 고리 무게는 끈 반대쪽"""
    W, s = weights(), state(al)
    T, L, R = s["T"], s["L"], s["R"]
    e = W["front"][0] * (P0 + rot(W["front"][1:], al)[1]) + W["back"][0] * (P0 + rot(W["back"][1:], -al)[1])
    e += W["link"] * ((T[1] + L[1]) / 2 + (T[1] + R[1]) / 2)
    e += (W["shackle"][0] + W["joint"]["T"]) * T[1] + W["shackle"][0] * W["shackle"][2]
    e += W["joint"]["L"] * L[1] + W["joint"]["R"] * R[1] + W["handle"] * s["hy"]
    return e * G9


def tongs_g():
    W = weights()
    return W["front"][0] + W["back"][0] + 2 * W["link"] + W["shackle"][0] + sum(W["joint"].values())


def release_rows():
    """끈을 풀 때: 무게가 집게를 벌리는 돌림힘(벌림 1 라디안에 N mm)과 마찰. al 마다 (무게 몫, 마찰 몫)"""
    W = weights()
    W_T = (W["shackle"][0] + W["joint"]["T"] + W["link"] - W["handle"]) * G9
    out = []
    for al in np.linspace(0.0, AL_MAX - 0.1, 29):
        h = 0.05
        push = -(energy(al + h) - energy(al - h)) / (2 * h * DEG)
        fl = max(W_T, 0) / (2 * math.cos(psi(al) * DEG))
        dpsi = abs(psi(al + h) - psi(al - h)) / (2 * h)
        r = K.SKEWER_D / 2
        fric = MU * r * (tongs_g() * G9 * 2.0 + 2 * fl * (1 + dpsi) + 2 * fl * dpsi)
        fric += MU * W["handle"] * G9 * abs(state(al + h)["hy"] - state(al - h)["hy"]) / (2 * h * DEG)          # 끈이 기둥에 스치는 몫(어림)
        out.append((float(al), float(push), float(fric)))
    return out


def grip(stone_scale=1.0):
    """돌을 들고 멈춘 자세: 발톱 하나가 안으로 미는 힘 N, 받치는 힘 V"""
    W = weights()
    ws = W["stone"][0] * stone_scale * G9
    Fc = ws + tongs_g() * G9
    U = Fc - (W["shackle"][0] + W["joint"]["T"] + W["link"]) * G9
    ps, f = psi(0.0) * DEG, PHI0 * DEG
    fl = U / (2 * math.cos(ps))
    V = ws / 2
    cmx = W["front"][1]                                                       # 앞 팔 무게중심의 x(P 에서)
    wl = (W["link"] / 2 + W["joint"]["L"]) * G9                                # 팔 위 끝에 실리는 링크와 핀 무게
    tau = -fl * ARM * math.sin(f + ps) - cmx * W["front"][0] * G9 - L0[0] * wl   # 반시계가 +
    N = (TIP[0] * V - tau) / (-TIP[1])
    return dict(N=N, V=V, ws=ws, Fc=Fc, fl=fl, ratio=N / ws)


# ═════════════════ 부품, 꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    m = m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))
    for tol in (0.001, 0.002, 0.004, 0.008, 0.012):
        q = m.as_original().simplify(tol)
        if X.watertight(q):
            return q
    return m


PARTS = [
    dict(file="494-frame.stl", label="받침틀(끈 기둥 둘과 걸이 못이 한 몸)", count=1, make=lambda: flat_make(frame_asm()),
         pose="평평한 뒷면을 바닥에 놓고 기둥이 위로 서게 뽑아요(서포트 없이). 벽 4겹, 밝은 회색"),
    dict(file="494-arm-front.stl", label="앞 팔(파랑, 멈춤 홈)", count=1, make=lambda: flat_make(arm_front_local().rotate((180, 0, 0))),
         pose="앞면을 바닥에 놓고 발톱의 두꺼운 끝이 위로 가게 뽑아요(서포트 없이). 벽 4겹, 파란색"),
    dict(file="494-arm-back.stl", label="뒤 팔(주황, 멈춤 혹)", count=1, make=lambda: flat_make(arm_back_local()),
         pose="뒷면을 바닥에 놓고 혹과 발톱 끝이 위로 가게 뽑아요(서포트 없이). 벽 4겹, 주황색"),
    dict(file="494-link.stl", label="링크", count=2, make=lambda: flat_make(link_local()), pose="눕혀서 뽑아요(서포트 없이). 벽 4겹, 초록색과 보라색"),
    dict(file="494-shackle.stl", label="고리 쇠(무거운 추 노릇)", count=1, make=lambda: flat_make(shackle_local()),
         pose="눕혀서 뽑아요. 채움 100퍼센트(무거워야 집게가 풀려요), 짙은 회색"),
    dict(file="494-stone.stl", label="돌(옆에 홈)", count=1, make=lambda: flat_make(stone_local()), pose="평평한 뒷면을 바닥에 놓고 뽑아요. 채움 100퍼센트, 회색"),
    dict(file="494-handle.stl", label="손잡이 고리", count=1, make=lambda: flat_make(handle_local()), pose="눕혀서 뽑아요. 채움 15퍼센트, 나무색"),
]
PIN_TXT = {"T": "위 핀(링크 둘과 고리 쇠)", "L": "왼쪽 핀(왼쪽 링크와 앞 팔)", "R": "오른쪽 핀(오른쪽 링크와 뒤 팔)", "P": "가위 핀(두 팔)"}
SKEWERS = [dict(len=40, count=1, use=PIN_TXT["T"], at=["위 핀"]), dict(len=25, count=1, use=PIN_TXT["P"], at=["가위 핀"]),
           dict(len=20, count=2, use="왼쪽 핀, 오른쪽 핀", at=["왼쪽 핀", "오른쪽 핀"]),
           dict(len=SK_PEG, count=len(H_PEG), use="받침틀을 뒤판에", at=list(H_PEG))]
RINGS = {2: 8}
CORD = 30                                                # cm
BUY = [("끈(지름 1.5 mm 안팎의 안 늘어나는 면실 끈)", f"{CORD} cm 1줄")]
CUT_TXT = f"40 mm 1개, 25 mm 1개, 20 mm 2개, {SK_PEG} mm {len(H_PEG)}개"

GUIDE = dict(
    principle="두 팔은 가위처럼 가위 핀에서 엇갈려요. 끈을 당겨 고리 쇠를 올리면 링크 둘이 두 팔의 위 끝을 서로 가까이 당기고, 엇갈린 아래의 발톱도 함께 오므라들어 돌의 홈을 물어요. "
              "그 다음에도 끈을 당기면 돌이 들려요. 돌이 무거울수록 매단 끈이 더 세게 당기고, 그 힘이 링크를 거쳐 위 끝을 모으므로 발톱이 돌을 더 세게 물어요. "
              "돌을 내려놓고 끈을 늦추면 무거운 고리 쇠가 처지면서 위 끝을 벌려 발톱이 홈에서 빠져요.",
    steps=[
        f"지름 5 mm 대나무 꼬치를 {CUT_TXT}로 잘라요. 자른 끝은 사포로 다듬어요. 끈은 {CORD} cm 한 줄이에요.",
        f"받침틀을 뒤판에 대고 {SK_PEG} mm 꼬치 {len(H_PEG)}개를 {', '.join(H_PEG)} 구멍에 끝까지 꽂아요.",
        "책상 위에서 집게를 맞춰요. 오른쪽 링크, 주황 뒤 팔, 파란 앞 팔의 차례로 겹쳐요. 뒤 팔의 둥근 혹이 앞 팔의 굽은 홈에 들어가야 해요. "
        "뒤끝에 2 mm 고리를 먼저 끼운 25 mm 꼬치 1개를 두 팔 가운데 구멍(가위 핀)에 뒤에서 앞으로 꿰고, 앞에도 2 mm 고리를 1개 눌러요.",
        "20 mm 꼬치 1개로 오른쪽 링크와 뒤 팔의 위 끝을, 20 mm 꼬치 1개로 앞 팔의 위 끝과 왼쪽 링크를 이어요. 이번에도 꼬치마다 2 mm 고리를 뒤에 1개, 앞에 1개 끼워요. 고리는 잘 돌 만큼만 눌러요.",
        "뒤끝에 2 mm 고리를 끼운 40 mm 꼬치 1개에 오른쪽 링크, 고리 쇠, 왼쪽 링크를 차례로 꿰고(위 핀), 앞에 2 mm 고리를 1개 눌러요.",
        "끈 한쪽 끝을 고리 쇠 위의 작은 구멍에 묶어요. 두 기둥의 홈 위로 넘기고 다른 끝에 손잡이 고리를 묶어요. 매듭은 다음에 길이를 맞춘 뒤 꼭 조여요.",
        "돌을 집게 바로 아래 바닥판에 놓고 끈을 늦춰요. 가위 핀의 둥근 판이 돌 위에 얹히고 발톱이 벌어져요. 이때 손잡이 고리의 가운데가 10번 줄 높이에 오게 끈 길이를 맞춰요.",
        "손잡이를 잡아 천천히 내려요. 발톱이 먼저 홈을 물고 그 다음에 돌이 들려요. 손잡이를 앞으로 조금 빼서 옆의 둥근 못에 걸면 돌이 매달린 채 있어요. 다시 천천히 올려 돌을 내려놓고 발톱이 벌어지는지 봐요.",
    ],
    ask=["끈을 당길 때 고리 쇠, 두 팔의 위 끝, 아래 발톱은 저마다 어느 쪽으로 움직일까요?",
         "돌이 두 배 무거우면 발톱이 돌을 미는 힘은 어떻게 될까요? 왜 떨어뜨리지 않을까요?",
         "돌을 내려놓으면 왜 저절로 풀릴까요? 고리 쇠가 아주 가볍다면 어떻게 될까요?"],
    simplify=[
        "원래 그림은 위의 고리 쇠를 당기는 것까지만 보여요. 여기서는 기둥 둘을 넘는 끈, 손잡이 고리, 걸이 못이 있는 받침틀을 더했어요.",
        "원래 그림의 발톱은 돌 겉을 찌르지만, 여기서는 돌 양옆에 홈을 파고 발톱을 걸었어요. 출력한 면은 미끄러워서 누르는 힘의 마찰만으로는 돌을 들 수 없기 때문이에요.",
        "가위 핀 둘레를 둥근 판으로 크게 하고, 뒤 팔의 혹과 앞 팔의 홈으로 벌어지는 끝을 정했어요. 손가락이 끼지 않고 집게가 너무 벌어지지 않게 하려는 것이에요.",
        "화면의 모형은 손으로 집게를 벌리지만, 여기서는 끈을 늦추면 고리 쇠 무게로 벌어져요.",
    ],
    note="모든 부품은 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 팔, 링크, 받침틀은 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트면 되고, 고리 쇠와 돌은 채움 100퍼센트로 뽑아요. "
         "발톱 끝과 돌의 홈, 도는 구멍의 거스러미를 다듬어야 잘 풀려요. 돌이 들려 있을 때는 돌 밑에 손을 두지 마세요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 끼임 ═════════════════
def pinch_bodies(e):
    """손가락이 만나는 것 모두. 핀의 고리(반지름 5)는 그 부품의 둥근 끝(반지름 5.5 이상) 안이라 부품 윤곽에 들어 있고, 꼬치는 고리 밖 앞 끝이 고리 안쪽"""
    fat = lambda g: g.buffer(e, 8) if e else g                                   # noqa: E731
    front = unary_union([arm_front_outline().difference(slot_plan()), circ(K.RING_OD / 2), circ(K.RING_OD / 2, L0)])
    back = unary_union([arm_back_outline(), circ(K.RING_OD / 2), circ(K.RING_OD / 2, R0)])
    return {"뒤판과 받침틀": ("fix", fat(unary_union([box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), plate_outline()])), Z_PL),
            "바닥판": ("fix", fat(box(K.BOARD_X[0], -10.0, K.BOARD_X[1], K.BASE_TOP)), 63.0),
            "끈 기둥": ("fix", fat(unary_union([circ(POST_R, c) for c in POSTS])), Z_C + 1.4 + POST_R - FLOOR_R),
            "걸이 못": ("fix", fat(circ(HOOK_R, HOOK)), HOOK_Z),
            "앞 팔": ("A", fat(front), ZA[1]),
            "뒤 팔": ("B", fat(back), ZB[1]),
            "왼쪽 링크": ("LL", fat(link_outline()), ZLL[1]),
            "오른쪽 링크": ("LR", fat(link_outline()), ZLR[1]),
            "고리 쇠": ("S", fat(shackle_outline()), ZS[1]),
            "돌": ("R", fat(stone_outline()), ZST[1]),
            "손잡이 고리": ("H", fat(handle_plan()), ZH[1])}


def groups_of(s):
    return {"A": (s["al"], s["P"]), "B": (-s["al"], s["P"]), "LL": (s["al_l"], s["T"]), "LR": (s["al_r"], s["T"]),
            "S": (0.0, s["T"]), "R": (0.0, s["stone"]), "H": (0.0, (s["hx"], s["hy"]))}


SAME = "핀은 꼬치, 핀 사이는 구멍 가운데 사이라 윤곽 오차에 안 바뀜. 돌은 발톱에 닿는 0.3 mm 만 따라 처짐"


def path_states():
    return [("끈으로 오므리고 늦추기(돌은 바닥, 팔을 손으로 모으고 벌리기도 같음)", lambda t: state(t), 0.0, AL_MAX),
            ("돌을 들어 올리고 내리기", lifted, 0.0, LIFT),
            ("빈 집게를 손으로 오므리고 벌리기", empty, AL_MIN, AL_MAX),
            ("돌을 든 채 손잡이를 걸이 못 쪽으로 옮기기", near, HX, NEAR_X),
            ("벌린 빈 집게를 끝까지 내리기", lambda t: empty(AL_MAX, t), p_low(AL_MAX), P0 + LIFT),
            ("오므린 빈 집게를 끝까지 내리기", lambda t: empty(AL_MIN, t), p_low(AL_MIN), P0 + LIFT)]


def paths():
    return [X.Path(n, (lambda f: lambda t, e: groups_of(f(t)))(f), a, b, "swing", same=SAME) for n, f, a, b in path_states()]


def plays():
    q = [(0.0, 0.2, 0.0), (0.0, -0.2, 0.0), (0.0, 0.0, 0.2), (0.0, 0.0, -0.2)]
    return {g: q for g in ("A", "B", "LL", "LR", "S")}


def finger_solids(path, t, e):
    for n, f, a, b in path_states():
        if path == n:
            m = movers(f(min(max(t, a), b)))
            return [*statics().values(), *m.values()]
    raise KeyError(path)


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, paths(), plays=plays(), no_play={"R": "바닥판에 놓이거나 발톱에 얹힘", "H": "끈에 매달림"}, rules=True, confirm=X.no_finger(finger_solids))


N_JOB = 4


# ═════════════════ 검사 ═════════════════
def stress_rows():
    H = X.HOLD
    W = weights()
    tz = ZA[1] - ZA[0]
    tip_r = math.hypot(*TIP)
    jaw_w = 2 * JAW_HW
    fl = H / (2 * math.cos(psi(0.0) * DEG))                                  # 손잡이를 50 N 으로 당길 때 링크 하나
    n_claw = fl * ARM * math.sin((PHI0 + psi(0.0)) * DEG) / -TIP[1]          # 돌이 걸려 발톱이 안 움직일 때
    f_boss = fl * ARM * math.sin((phi(AL_MIN) + psi(AL_MIN)) * DEG) / SLOT_R  # 빈 집게가 멈춤까지 오므라진 채
    zsk = math.pi * K.SKEWER_D ** 3 / 32
    tlk = ZLR[1] - ZLR[0]
    rows = [("팔의 발톱 끝을 앞뒤로 50 뉴턴(둥근 판 가장자리의 턱 단면, 폭 11, 두께 9)", H * (tip_r - HUB) / X.slab(jaw_w, tz), X.LIM_P),
            ("팔의 발톱 끝을 벌리거나 모으는 쪽으로 50 뉴턴(같은 단면, 판 안 굽힘)", H * (tip_r - HUB) / X.slab(tz, jaw_w, X.SKIN, X.WALL), X.LIM_P),
            ("위팔 끝을 앞뒤로 50 뉴턴", H * (ARM + ARM_HW - HUB) / X.slab(2 * ARM_HW, tz), X.LIM_P),
            (f"돌이 걸린 채 손잡이를 50 뉴턴(발톱 미는 힘 {n_claw:.0f} 뉴턴, 턱 단면)", n_claw * (math.hypot(*TIP) - HUB) / X.slab(tz, jaw_w, X.SKIN, X.WALL), X.LIM_P),
            (f"빈 채 손잡이를 50 뉴턴: 멈춤 혹 뿌리(혹에 {f_boss:.0f} 뉴턴, 층 사이)", f_boss * (ZA[0] - ZB[1] + 3.2) / X.wmod(2 * BOSS_R), X.LIM_X),
            ("왼쪽, 오른쪽 핀 꼬치(같은 힘, 두 층 사이의 굽힘)", fl * (0.6 + (tlk + tz) / 4) / zsk, X.LIM_SK),
            ("위 핀 꼬치(같은 힘, 고리 쇠 양옆의 링크)", fl * (0.6 + tlk / 2 + 3.0) / zsk, X.LIM_SK),
            ("가위 핀 꼬치(50 뉴턴, 두 팔 사이의 굽힘)", H * (0.6 + tz / 2) / zsk, X.LIM_SK),
            ("링크 가운데를 앞뒤로 50 뉴턴", H * LINK / 4 / X.slab(2 * LINK_HW, tlk), X.LIM_P),
            ("링크 구멍 둘레(50 뉴턴으로 당김)", X.KT_HOLE * H / ((2 * LINK_HW - K.TURN_D) * tlk), X.LIM_P),
            ("고리 쇠 끈 구멍 둘레(50 뉴턴)", X.KT_HOLE * H / ((S_TOP - CORD_AT - 1.6) * 2 * (ZS[1] - ZS[0])), X.LIM_P),
            ("끈 기둥 뿌리(50 뉴턴으로 당긴 끈이 누르는 71 뉴턴, 층 사이)", X.post_stress(H * math.sqrt(2) * (Z_C - Z_PL), POST_R), X.LIM_X),
            ("끈 기둥 끝을 옆으로 50 뉴턴(층 사이)", X.post_stress(H * (Z_C + 1.4 + POST_R - FLOOR_R - Z_PL), POST_R), X.LIM_X),
            ("걸이 못 끝을 옆으로 50 뉴턴(층 사이)", X.post_stress(H * (HOOK_Z - Z_PL), HOOK_R), X.LIM_X),
            ("돌의 홈 윗벽(발톱 하나에 50 뉴턴의 눌림)", H / (2.0 * (ZA[1] - ZB[0])), X.LIM_P),
            ("손잡이 고리(양쪽을 잡고 50 뉴턴: 반 고리의 굽힘)", H * (H_RO + H_RI) / 2 / math.pi / X.slab(ZH[1] - ZH[0], H_RO - H_RI, X.SKIN, X.WALL), X.LIM_P)]
    return rows


def anchors():
    tip = lambda c, z: (c[0], c[1], z)                                        # noqa: E731
    pts = {"끈 기둥 끝": [tip(c, Z_C + 1.4 + POST_R - FLOOR_R) for c in POSTS], "걸이 못 끝": [tip(HOOK, HOOK_Z)],
           "받침틀 가장자리": [(x, y, Z_PL) for x, y in ((-27.0, 167.0), (-27.0, 135.0), (106.0, 64.0), (44.0, 64.0), (106.0, 167.0))]}
    cord = [[((X0, POST_Y, Z_C), (50.0, -50.0, 0.0)), ((HX, POST_Y, Z_C), (-50.0, -50.0, 0.0))]]
    return X.anchor_pull(plate_outline(), peg_xy(), pts, more={"끈을 50 뉴턴으로 당김": cord})


def seen():
    def front_(s):
        return [np.array((*(mv(Point(*p), s["al"], s["P"]).coords[0]), ZA[1] + 0.05)) for p in ((-8.0, 9.0), (-13.0, 14.0), (22.0, -8.0), (30.0, -18.0), (30.0, -28.0), (25.0, -29.0))]

    def back_(s):
        return [np.array((*(mv(Point(*p), -s["al"], s["P"]).coords[0]), ZB[1] + 0.05)) for p in ((15.0, 16.0), (-22.0, -8.0), (-30.0, -18.0), (-30.0, -28.0))] \
            + [np.array((*(mv(Point(-25.0, -29.0), -s["al"], s["P"]).coords[0]), ZA[1] + 0.05))]

    def stone_(s):
        return [np.array((s["stone"][0] + dx, s["stone"][1] + dy, ZST[1] + 0.05)) for dx in (-14.0, 0.0, 14.0) for dy in (-30.0, -45.0, -54.0)]

    def solids(s):
        return [m for n, m in {**statics(), **movers(s)}.items() if n not in ("뒤판", "바닥판")]
    eye = X.model_eye((0.02, 1.75, 5.30), (0.02, 1.66, 0.0), (X0 + 25.0, 90.0, Z_C), 50.0)
    return X.seen({"파란 앞 팔": front_, "주황 뒤 팔": back_, "돌": stone_}, solids, [ASM, state(7.0), state(0.0), lifted(LIFT)], eye)


def st_all(s):
    return [*statics().values(), *(q for n, q in movers(s).items() if n != "손잡이 고리")]


def check():
    rows, Tx = X.Rows(), GUIDE["steps"]
    S0 = statics()
    W = weights()
    P_ = poses()
    top = max(s["T"][1] + S_TOP for s in P_)
    post_low = POST_Y - POST_R
    rows.add("자리: 틀 꼬치가 뒤판 구멍에, 구멍 둘레 살 2 mm 이상, 틀이 뒤판 안, 모든 부품이 바닥판 윗면보다 위, 고리 쇠가 끈 기둥 아래",
             all(K.name_of(*K.hole(h)) == h for h in H_PEG) and all(plate_outline().contains(circ(K.FIT_D / 2 + K.MIN_WALL, c)) for c in peg_xy())
             and plate_outline().bounds[3] <= K.BOARD_Y[1] and top < post_low - 4.0
             and min(q.bounding_box()[1] for s in P_ for q in movers(s).values()) >= K.BASE_TOP - 1e-6,
             f"틀 꼬치 {', '.join(H_PEG)}. 고리 쇠 가장 높은 곳 {top:.1f}, 끈 기둥 아래 끝 {post_low:g}. 돌이 바닥판에 놓이면 가위 핀 높이 {P0:g}, 손잡이가 {TRAVEL:.1f} mm 내려감")
    # 요점 1: 위 핀과 가위 핀이 멀어지면 위 끝이 모이고 발톱이 오므라듦
    wid = lambda al: 2 * ARM * math.sin(phi(al) * DEG)                        # noqa: E731
    tipx = lambda al: rot(TIP, al)[0]                                        # noqa: E731
    mono = all(np.diff([height(a) for a in np.linspace(AL_MAX, 0, 29)]) > 0) and all(np.diff([tipx(a) for a in np.linspace(AL_MAX, 0, 29)]) < 0)
    rows.add("요점 1: 고리 쇠가 올라가면(위 핀과 가위 핀이 멀어지면) 두 팔의 위 끝 사이가 좁아지고 발톱도 오므라들어 홈에 듦",
             mono and tipx(AL_MAX) - STONE_HW >= 2.0 and abs(tipx(0.0) - TIP[0]) < 1e-9 and STONE_HW - tipx(0.0) >= 3.5,
             f"위 핀과 가위 핀 사이 {height(AL_MAX):.1f} 에서 {height(0):.1f} mm, 위 끝 사이 {wid(AL_MAX):.1f} 에서 {wid(0):.1f} mm, 발톱 끝 사이 {2 * tipx(AL_MAX):.1f} 에서 {2 * tipx(0):.1f} mm(돌 너비 {2 * STONE_HW:g}, 홈 깊이 {STONE_HW - TIP[0] + 0.3:.1f} mm)")
    g1, g2 = grip(), grip(2.0)
    lim = math.tan(45 * DEG + math.atan(MU_ST))
    ftest = 2 * MU_ST * g1["N"] / g1["ws"]
    rows.add("요점 2(물림): 홈의 45도 윗벽에 걸린 발톱이 돌을 놓치지 않음. 마찰이 0 이어도 버티고, 돌이 두 배면 미는 힘도 커짐",
             g1["V"] <= g1["N"] * 1.0 and g1["V"] <= g1["N"] * lim and g2["N"] >= 1.6 * g1["N"],
             f"돌 {W['stone'][0]:.0f} g(무게 {g1['ws']:.2f} 뉴턴), 집게 {tongs_g():.0f} g. 발톱 하나가 안으로 미는 힘 {g1['N']:.2f} 뉴턴(돌 무게의 {g1['ratio']:.2f} 배), 받치는 힘 {g1['V']:.2f}. "
             f"45도 윗벽은 마찰 0 에서 미는 힘만큼, 마찰 {MU_ST:g} 에서 {lim:.2f} 배까지 받침(여유 {g1['N'] / g1['V']:.1f}배에서 {g1['N'] * lim / g1['V']:.1f}배). "
             f"평평한 옆면의 마찰만으로는 돌 무게의 {ftest:.2f} 배밖에 못 받쳐 홈이 필요함. 돌이 두 배 무거우면 미는 힘 {g2['N']:.2f} 뉴턴({g2['N'] / g1['N']:.2f} 배)")
    hooked = dict(lifted(LIFT), hx=HOOKED[0], hy=HOOKED[1])
    side = g1["Fc"] * (HOOK_X - HX) / CORD_HANG
    hv = max(X.hit(movers(hooked)["손잡이 고리"], o) for o in st_all(hooked))
    rows.add("걸기: 든 손잡이를 앞으로 빼서 옆의 걸이 못에 끼우면 돌이 매달린 채 있음(끈 길이가 같아 높이가 그대로)", hv <= X.TOL_V and side < 1.0,
             f"못 가운데 ({HOOK[0]:.0f}, {HOOK[1]:.1f}). 건 손잡이가 다른 부품과 겹침 {hv:.4f} 세제곱 mm, 끈이 못을 옆으로 당기는 힘 {side:.2f} 뉴턴(고리 안쪽이 못에 걸림)")
    R = release_rows()
    worst = min(R, key=lambda q: q[1] / q[2])
    rows.add("요점 3(풀림): 돌을 내려놓고 끈을 늦추면 고리 쇠 무게로 저절로 벌어짐(벌어지는 동안 무게의 돌림힘이 마찰의 1.5 배 이상)",
             all(p > 1.5 * f for _, p, f in R),
             f"가장 빠듯한 곳 벌림 {worst[0]:.0f}도: 무게 {worst[1]:.2f}, 마찰 {worst[2]:.2f} 뉴턴 mm. 고리 쇠 {W['shackle'][0]:.1f} g, 손잡이 고리 {W['handle']:.1f} g, 링크 하나 {W['link']:.1f} g")
    # 끈을 당기면 들기 전에 먼저 오므라듦
    close_need = max(W["shackle"][0] * G9 + p / abs((height(a + 0.05) - height(a - 0.05)) / (0.1 * DEG)) + f / abs((height(a + 0.05) - height(a - 0.05)) / (0.1 * DEG)) for a, p, f in R)
    lift_need = tongs_g() * G9
    rows.add("먼저 물고 나서 들림: 발톱을 오므리는 데 드는 끈 힘이 집게를 드는 데 드는 힘보다 작음", close_need < lift_need,
             f"오므리는 데 가장 큰 끈 힘 {close_need:.2f} 뉴턴, 집게를 드는 데 {lift_need:.2f}(돌까지 {g1['Fc']:.2f}) 뉴턴")
    pull = g1["Fc"] * math.exp(MU * math.pi)
    rows.add("손 힘: 손잡이를 당겨 돌을 드는 힘이 6.67 뉴턴 아래", pull <= 6.67, f"매달린 무게 {g1['Fc']:.2f} 뉴턴, 끈이 두 기둥에 스치며(감긴 각 합 180도, 마찰 {MU:g}) {pull:.2f} 뉴턴")
    J_, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", N_JOB))
    rows.pinch(nip().merge([J_[j] for j in X.pinch_jobs("nip()", N_JOB)]),
               "손가락 끼임: 뒤판과 받침틀, 바닥판, 끈 기둥, 걸이 못, 앞 팔, 뒤 팔, 두 링크, 고리 쇠, 돌, 손잡이 고리(핀 고리와 꼬치는 부품 윤곽 안, 끈은 다음 줄)")
    cord_f = 2 * 10.0 * math.sin(45 * DEG)                                   # 90도 꺾인 끈의 두 가닥이 모은 힘
    stone_drop = W["stone"][0] * 1e-3 * 9.81 * (LIFT * 1e-3) / 0.002
    rows.add(f"끈과 기둥 사이, 떨어지는 돌 밑의 손가락: {X.PINCH_LIM:.1f} 뉴턴 아래", cord_f <= X.PINCH_LIM and stone_drop <= X.PINCH_LIM,
             f"손이 10 뉴턴으로 당길 때 끈이 손가락을 기둥에 누르는 힘은 {cord_f:.1f} 뉴턴(반대쪽 끈은 더 약함). 돌 {W['stone'][0]:.0f} g 이 {LIFT:g} mm 떨어져 손가락이 2 mm 눌리며 멈추면 {stone_drop:.1f} 뉴턴")
    rows.stress(stress_rows(), note="잡고 누르거나 밀고 당기는 힘은 50 뉴턴. 매달린 집게를 앞으로 당기면 끈이 따라와 받침틀이 받음")
    rows.pegs(anchors(), len(H_PEG))
    st = dict(S0)
    v, who, n = X.overlap(st, movers, P_)
    cv = max(X.hit(cord_solid(s), o) for s in (ASM, state(0.0), lifted(LIFT)) for o in [*st.values(), *movers(s).values()])
    rows.add("실제 입체끼리 겹침 0(오므리기, 들기, 빈 집게, 끝까지 내리기, 끈)", max(v, cv) <= X.TOL_V,
             f"{n}자세, 겹침 최대 {v:.4f}{('(' + who.split('(자세')[0] + ')') if v > 1e-6 else ''}, 끈 {cv:.4f} 세제곱 mm")
    slot_end = [X.hit(place(arm_front_local(), a, (0, 0)), place(arm_back_local(), -a, (0, 0))) for a in (AL_MIN + 0.2, AL_MAX - 0.2, AL_MIN - 3.0, AL_MAX + 3.0)]
    rows.add("멈춤: 굽은 홈의 두 끝이 벌림을 -6도와 14도에서 세움", max(slot_end[:2]) <= X.TOL_V and min(slot_end[2:]) > 0.3,
             f"끝 안쪽 겹침 {max(slot_end[:2]):.3f}, 3도 넘기면 {min(slot_end[2:]):.1f} 세제곱 mm 막힘")
    m = movers(ASM)
    gaps = dict(T=(ZLR[0] - (PINS["T"][2][0] + RING_T), PINS["T"][2][1] - ZLL[1]), L=(ZA[0] - (PINS["L"][2][0] + RING_T), PINS["L"][2][1] - ZLL[1]),
                R=(ZLR[0] - (PINS["R"][2][0] + RING_T), PINS["R"][2][1] - ZB[1]), P=(ZB[0] - (PINS["P"][2][0] + RING_T), PINS["P"][2][1] - ZA[1]))
    seat = all(z0 <= PINS[k][2][0] + 0.01 and z0 + n_ >= PINS[k][2][1] + RING_T - 0.01 for k, (z0, n_, _) in PINS.items())
    rows.add("안 빠짐: 핀마다 앞뒤 고리가 부품을 막고, 꼬치가 두 고리를 다 지남. 뒤 팔의 혹은 앞 팔 홈을 지나 앞뒤로 함께 묶임",
             seat and all(0.05 <= a <= 0.6 and 0.05 <= b <= 0.6 for a, b in gaps.values()),
             ", ".join(f"{k} 핀 뒤 {a:.1f}, 앞 {b:.1f} mm" for k, (a, b) in gaps.items()) + ". 고리는 꼬치에 끼운 마찰로 버팀")
    z = (0, 0, 1)
    order = [("받침틀", S0["받침틀"], z, 40), *((f"틀 꼬치 {h}", S0[f"틀 꼬치 {h}"], z, 40) for h in H_PEG)]
    order += [(nm, m[nm], z, 45) for nm in ("P 고리 0", "R 고리 0", "L 고리 0", "T 고리 0", "오른쪽 링크", "뒤 팔", "앞 팔", "고리 쇠", "왼쪽 링크",
                                            "P 핀", "R 핀", "L 핀", "T 핀", "P 고리 1", "R 고리 1", "L 고리 1", "T 고리 1", "돌", "손잡이 고리")]
    od = X.assembly([S0["뒤판"], S0["바닥판"]], order)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 앞에서 끼울 때 걸리는 데 없음(집게는 책상에서 맞춰 끈에 매닮)", bad_[1] <= X.TOL_V,
             f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    ok_len = all(s_["len"] % 5 == 0 for s_ in SKEWERS) and RINGS == {2: len(RING_KEYS)} and -K.BOARD_T + SK_PEG <= Z_PL
    rows.add("꼬치 길이 5 mm 단위, 고리 개수, 틀 꼬치는 앞으로 안 튀어나옴", ok_len, f"{CUT_TXT}. 고리 2 mm {RINGS[2]}개")
    cut = sorted((int(p_), int(c_)) for p_, c_ in re.findall(r"(\d+) mm (\d+)개", Tx[0]))
    used_by = {}
    for t_ in Tx[1:]:
        for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            used_by[int(x_)] = used_by.get(int(x_), 0) + int(y_)
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    texts = [GUIDE["principle"], GUIDE["note"], *Tx, *GUIDE["ask"], *GUIDE["simplify"], *[p_["label"] + " " + p_["pose"] for p_ in PARTS], *[c_["use"] for c_ in SKEWERS], *[b_[0] for b_ in BUY]]
    bad = [c_ for c_ in (*X.Rows.BAD, "뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    named = {h for t_ in Tx for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not bad and cut == sorted(used_by.items()) == sorted(by.items()) and 5 <= len(Tx) <= 9 and named == set(H_PEG) and f"{CORD} cm" in Tx[0]
    rows.add("학생 글: 기호와 어려운 말 없음, 꼬치 길이와 개수, 끈 길이, 구멍 이름이 표와 같음", ok, "맞음" if ok else f"틀림 {bad} {cut} {used_by} {named}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = {"틀": ("#dbe1e8", "#64748b"), "앞": ("#3b6fc4", "#173a73"), "뒤": ("#e8912e", "#8a4b08"), "왼": ("#37a86f", "#14633c"), "오": ("#9457b0", "#55286d"),
       "쇠": ("#6b7280", "#1f2937"), "돌": ("#c3bdb0", "#6a6357"), "손": ("#e3c58a", "#92400e"), "고리": ("#dbe3ec", "#475569")}
ROPE_COL = "#8a6a2e"


def front(s):
    """앞에서 본 모양(세계 좌표)"""
    holes = unary_union([K.fit_hole(*c) for c in peg_xy()])
    ring = lambda p: circ(K.RING_OD / 2, p).difference(circ(K.RING_D / 2, p))  # noqa: E731
    return {"틀": plate_outline().difference(holes), "기둥": unary_union([circ(POST_R, c) for c in POSTS] + [circ(HOOK_R, HOOK)]),
            "오": mv(link_plan(), s["al_r"], s["T"]), "뒤": mv(arm_back_plan(), -s["al"], s["P"]), "혹": circ(BOSS_R, mv(Point(*pol(SLOT_R, BOSS_A)), -s["al"], s["P"]).coords[0]),
            "앞": mv(arm_front_plan(), s["al"], s["P"]), "쇠": mv(shackle_plan(), 0.0, s["T"]), "왼": mv(link_plan(), s["al_l"], s["T"]),
            "고리": unary_union([ring(s[n]) for n in PINS]), "핀": unary_union([circ(K.SKEWER_D / 2, s[n]) for n in PINS]),
            "돌": mv(stone_outline(), 0.0, s["stone"]), "결": mv(stone_marks(), 0.0, s["stone"]), "손": mv(handle_plan(), 0.0, (s["hx"], s["hy"])),
            "끈": LineString(rope_pts(s)).buffer(CORD_D / 2 + 0.1, 8)}


def draw_front(f, g, keys=("돌", "오", "뒤", "앞", "혹", "쇠", "왼", "고리", "끈", "손")):
    for k in keys:
        if k == "혹":
            f.path(g[k], *COL["뒤"], 1.0, 1.0)
        elif k == "끈":
            f.path(g[k], ROPE_COL, ROPE_COL, 0.6, 1.0)
        else:
            f.path(g[k], *COL[k], 1.0, 0.97)
        if k == "돌":
            f.path(g["결"], COL["돌"][1], "none", 0)
    if "고리" in keys:
        f.path(g["핀"], "#c8a165", "#6b4f2a", 0.8)


def draw_assembly():
    f = K.Fig(1800, 1000)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 50, "손잡이를 내리면 고리 쇠가 올라가며 발톱이 오므라들어 돌의 홈을 물고 들어 올려요. 끈을 늦추면 고리 쇠 무게로 벌어져요.", "s", "start", px=True)
    f.at(720, 920, 4.6)
    f.board()
    f.path(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    g = front(state(0.0))
    f.path(g["틀"], *COL["틀"], 1.0, 0.95)
    f.path(g["기둥"], "#cbd5e1", "#475569", 1.0)
    op = front(ASM)
    for k in ("앞", "뒤", "손"):
        f.path(op[k], "none", "#475569", 0.8, 0.6)
    draw_front(f, g)
    for h in H_PEG:
        f.skewer_end(*K.hole(h), name="")
        f.text(K.hole(h)[0], K.hole(h)[1] + 5.0, h, "hn", "middle")
    s = state(0.0)
    f.line(HX + 18, s["hy"] + 14, HX + 18, s["hy"] - 4, "arr", False, True)
    f.line(X0 - 14, s["T"][1] + 4, X0 - 14, s["T"][1] + 18, "arr", False, True)
    f.label(X0 - 4, s["T"][1] + 12, -122, 128, "고리 쇠", "end")
    f.label((s["T"][0] + s["L"][0]) / 2 - 2, (s["T"][1] + s["L"][1]) / 2, -122, 108, "왼쪽 링크", "end")
    f.label((s["T"][0] + s["R"][0]) / 2 + 2, (s["T"][1] + s["R"][1]) / 2, 122, 108, "오른쪽 링크", "start")
    f.label(X0 - 8, P0 + 9, -122, 90, "파란 앞 팔의 위 끝", "end")
    f.label(X0 + 3, P0 + 1, 122, 62, "가위 핀", "start")
    f.label(X0 - 22, P0 - 29, -122, 45, "발톱 끝(주황)", "end")
    f.label(X0, P0 - 48, -122, 22, "돌", "end")
    f.label(X0 + ROPE_R + 6, POST_Y + ROPE_R, -122, 162, "끈", "end")
    f.label(POSTS[1][0], POST_Y - 6, 122, 135, "끈 기둥", "start")
    f.label(HX + 10, s["hy"] - 6, 122, 90, "손잡이 고리", "start")
    f.label(HOOK[0], HOOK[1] - 4, 122, 76, "걸이 못", "start")
    f.text(1440, 120, "옆에서 본 앞뒤 차례(왼쪽이 뒤판)", "t", "start", px=True)
    k, x0, y = 7.0, 1470, 210
    fx = lambda z_: x0 + (z_ + 6) * k                                                         # noqa: E731
    for i, (a, b, lab, hh) in enumerate(((-6, 0, "뒤판", 44), (*ZLR, "오른쪽 링크", 30), (*ZB, "뒤 팔", 40), (*ZA, "앞 팔", 40), (*ZLL, "왼쪽 링크", 30))):
        f.raw(f'<rect x="{fx(a):.1f}" y="{y - hh}" width="{(b - a) * k:.1f}" height="{2 * hh}" fill="#e2e8f0" fill-opacity="0.75" stroke="#475569"/>')
        f.raw(f'<text x="{fx((a + b) / 2):.1f}" y="{y + 66 + 16 * (i % 3)}" text-anchor="middle" font-size="12" fill="#334155">{lab}</text>')
    for i, t_ in enumerate((f"꼬치: {CUT_TXT}", f"끈: {CORD} cm, 멈춤 고리 2 mm 8개", "흐린 선은 끈을 늦춰 벌어진 모습", "고리 쇠는 두 팔과 같은 앞뒤 자리")):
        f.text(1440, 350 + 24 * i, t_, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1500, 1000)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"frame": (220, 320, 2.6), "arm-front": (600, 300, 4.6), "arm-back": (990, 300, 4.6), "link": (1320, 300, 5.0),
          "shackle": (200, 740, 5.0), "stone": (600, 740, 4.4), "handle": (990, 740, 5.0)}
    for p in PARTS:
        key = p["file"][4:-4]
        m = p["make"]()
        cx, cy, s = at[key]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 34, p["label"].split("(")[0] + (f" {p['count']}개" if p["count"] > 1 else ""), "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in (b[5] - 0.2, b[2] + 0.3):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 2, hw, -hh - 2, f"{2 * hw:.0f}", (0, 13))
        g.text(cx, cy + hh * s + 36, f"세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", "s", "middle", px=True)
    K.notes(g, 940, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 2 mm 8개.", f"링크만 2개, 나머지는 하나씩 뽑아요. 더 살 것: 끈 {CORD} cm."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    Tx = GUIDE["steps"]
    q, g0, up = front(ASM), front(state(0.0)), front(lifted(LIFT))
    fr = [q["틀"], q["기둥"]]
    t1 = [q["오"], q["뒤"], q["앞"]]
    pr = lambda n: unary_union([circ(K.RING_OD / 2, ASM[n]).difference(circ(1.0, ASM[n]))])   # noqa: E731
    tongs = [*t1, q["쇠"], q["왼"], q["고리"]]
    steps = [
        dict(cap=Tx[0], old=[]),
        dict(cap=Tx[1], new=fr, sk=H_PEG),
        dict(cap=Tx[2], old=fr, sk_old=H_PEG, new=[*t1, pr("P")], text=[(30, 60, "25 mm 꼬치와 고리 2개")]),
        dict(cap=Tx[3], old=[*fr, *t1, pr("P")], sk_old=H_PEG, new=[q["왼"], pr("L"), pr("R")], text=[(30, 60, "20 mm 꼬치 2개와 고리 4개")]),
        dict(cap=Tx[4], old=[*fr, *t1, q["왼"], pr("P"), pr("L"), pr("R")], sk_old=H_PEG, new=[q["쇠"], pr("T")], text=[(30, 60, "40 mm 꼬치와 고리 2개")]),
        dict(cap=Tx[5], old=[*fr, *tongs], sk_old=H_PEG, new=[q["끈"], q["손"]]),
        dict(cap=Tx[6], old=[*fr, *tongs, q["끈"], q["손"]], sk_old=H_PEG, new=[q["돌"]]),
        dict(cap=Tx[7], old=[*fr, up["돌"], up["오"], up["뒤"], up["앞"], up["쇠"], up["왼"], up["고리"], up["끈"]], sk_old=H_PEG, new=[up["손"]],
             arrows=[(HX + 18, HY0 + 8, HX + 18, HY0 - 18), (X0 - 44, P0 - 40, X0 - 44, P0 - 22)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=2, pw=520,
                        note=["주황 빗금 = 이번에 끼우는 것, 회색 = 이미 놓은 것, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 정면에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    Tx, S_ = GUIDE["steps"], statics()
    m = movers(ASM)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, at, solid: dict(kind="skewer", len=n, at=at, solid=solid)         # noqa: E731
    rg = lambda nm: [dict(kind="ring", t=2, solid=m[f"{nm} 고리 {i}"]) for i in (0, 1)]   # noqa: E731
    return dict(turn=0, view=dict(az=22, el=12), steps=[
        dict(text=Tx[0], add=[]),
        dict(text=Tx[1], add=[pr("frame", S_["받침틀"]), *(sk_(SK_PEG, h, S_[f"틀 꼬치 {h}"]) for h in H_PEG)]),
        dict(text=Tx[2], add=[pr("link", m["오른쪽 링크"]), pr("arm-back", m["뒤 팔"]), pr("arm-front", m["앞 팔"]), sk_(25, "가위 핀", m["P 핀"]), *rg("P")]),
        dict(text=Tx[3], add=[pr("link", m["왼쪽 링크"]), sk_(20, "오른쪽 핀", m["R 핀"]), sk_(20, "왼쪽 핀", m["L 핀"]), *rg("R"), *rg("L")]),
        dict(text=Tx[4], add=[pr("shackle", m["고리 쇠"]), sk_(40, "위 핀", m["T 핀"]), *rg("T")]),
        dict(text=Tx[5], add=[pr("handle", m["손잡이 고리"]), dict(kind="buy", label=f"끈 {CORD} cm", solid=cord_solid(ASM))]),
        dict(text=Tx[6], add=[pr("stone", m["돌"])]),
        dict(text=Tx[7], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
