# 309 머지 중력 탈진기 — 출력만으로 만들기
# 바퀴 위에 따로 달린 두 팔(팔레트)을 바퀴의 이가 조금 들어 올려 걸리고, 진자가 그 팔을 더 들어 바퀴를 풀고, 돌아올 때 팔이 진자에 얹혀 내려오며 제 무게로 진자를 민다.
# 원본(src/mm507/models/m309.ts, kit/k309.ts, docs/mm507-sheets/309.md)과 다르게 한 것(까닭은 GUIDE.simplify): 진자를 손으로 흔듦, 태엽통 대신 추와 실(두 홈 도르래로 이어 줌), 두 팔의 축 사이를 넓힘,
#   바퀴와 축 사이를 조금 줄임(이가 팔레트를 미는 각은 원본과 같음), 팔레트 비탈을 눕힘, 걸리는 깊이, 진자가 흔들리는 각 4 → 5.4도, 받침 핀 하나 대신 추 밑의 받침 둘, 살창 덮개.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 바퀴 각과 진자 각은 반시계가 +. 팔의 들림은 바퀴에서 멀어지는 쪽이 +.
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
from shapely.ops import nearest_points, unary_union

if __name__ == "__main__":                            # 검사에서 셈을 나눠 돌릴 때
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402
import checks_plate as XP  # noqa: E402

NO = 309
NAME = "머지 중력 탈진기"
MODEL = "m309"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k309.ts K309, 모델 단위) ═════════════════
OR_R, OR_CY, OR_CX, OR_SY, OR_PY = 0.8024, 1.475, 0.0885, 1.65, -0.9792      # 이끝 반지름, 바퀴 축에서 두 팔 축까지(위, 옆), 진자 축, 포크 핀
OR_LIFT, OR_LOCK, OR_AMP = 1.8, 1.0, 4.0              # 바퀴가 팔을 드는 각, 진자가 더 드는 각, 진자가 흔들리는 각

# ═════════════════ 바퀴와 두 팔 ═════════════════
NT, PIT = 20, 18.0                                    # 이 수, 이 하나의 각(원본 그대로)
R, RT, T_H = 52.0, 1.0, 7.5                           # 이끝 반지름, 이끝의 둥글림, 이 높이
LEAN, BACK = 2.9, 6.4                                 # 이 앞면의 뿌리가 이끝보다 뒤처진 각, 뿌리의 폭(각)
RIM, RC = R - T_H, R - RT
W = (0.0, 73.0)                                       # 바퀴 축
CX, CH = 10.0, 87.0                                   # 두 팔의 축: 바퀴 축에서 옆으로, 위로
S_UP = 19.8                                           # 진자 축: 두 팔 축에서 위로
S = (0.0, W[1] + CH + S_UP)
KS, SG = "AB", {"A": 1, "B": -1}                      # 오른팔(A), 왼팔(B)과 들리는 쪽(반시계 +)
TH = {"A": 40.5, "B": 139.5}                          # 이가 걸리는 각(원본 그대로)
CO = {"A": (CX, CH), "B": (-CX, CH)}                  # 팔의 축(바퀴 축에서)
CA = {k: (CO[k][0], W[1] + CH) for k in KS}           # 팔의 축(뒤판에서)
LIFT, D0, DLEAD = 1.8, 7.0, 2.2                       # 바퀴가 팔레트를 드는 길이, 드는 동안 바퀴가 도는 각, 비탈의 들머리 각
E_L, HOOK, HOOK_OUT = 2.0, 2.2, {"A": 0.6, "B": 1.6}  # 홈의 깊이(이끝의 가운데에서), 갈고리의 두께, 갈고리 바깥면이 위로 갈수록 벌어지는 양
PAL_H = 4.0                                           # 팔레트의 살 두께(비탈 위로)
HUB, ARM_W, STR_W = 6.3, 10.0, 7.0                    # 팔의 통 반지름, 팔의 폭, 추 막대의 폭
WT, WT_R = (52.0, -26.0), 9.0                         # 둥근 추의 자리(팔 축에서), 반지름
ROD_W, ROD_X, PIN_R, PIN_X, PIN_Y = 10.0, 1.0, 4.3, 7.9, -57.6     # 긴 막대의 폭, 팔 축에서 바깥으로 비킨 양, 포크 핀의 반지름, 자리(바퀴 축에서)
POST_R, POST_Z = 4.2, 18.0                            # 추 밑의 받침 기둥의 반지름, 앞 끝
R_S, R_FL = 12.0, 14.0                                # 실이 감기는 홈 바닥, 뒤 턱의 반지름
AMP, AMP_X = 5.4, 6.0                                 # 진자의 멈춤까지의 각(한쪽), 오차까지 친 각
B_X = 7.0                                             # 팔이 들릴 수 있는 가장 큰 각까지 넉넉히(덮개 속의 빈 곳)
MARK = 90                                             # 바퀴의 표시 사이의 각(이 다섯 개)

# ═════════════════ 앞뒤(뒤판 앞면이 0) ═════════════════
ZB, ZP = 6.0, 3.0                                     # 받침판 두께, 바퀴와 도르래 뒤에 얕게 판 자리의 앞면
ZD0, ZW0, ZW1 = 3.5, 8.5, 16.0                        # 감개의 뒤 끝, 바퀴의 뒤와 앞
Z_TH = 7.5                                            # 바퀴 실의 앞뒤 자리
ZA0, ZA1 = 9.0, 21.3                                  # 팔(통과 팔레트)
ZA_B = 13.5                                           # 팔의 나머지(팔, 추 막대, 둥근 추)의 뒷면: 무게를 줄여 바퀴가 가볍게 듦
ZR0 = 17.8                                            # 바퀴 앞을 지나는 긴 막대의 뒷면(바퀴와 팔이 앞뒤로 0.5 mm 씩 놀아도 0.6 넘게 떨어짐)
ZH0, ZH1 = 21.8, 30.8                                 # 덮개 앞판
ZL0, ZL1 = 31.6, 43.8                                 # 진자 막대
ZK = 59.2                                             # 손잡이의 앞 끝
Z_CUP = 16.7                                          # 추 실의 앞뒤 자리

# ═════════════════ 진자 ═════════════════
RJ, F_R = 14.7, 3.5                                   # 진자 축통의 반지름, 막대와 만나는 뿌리의 둥글림
SLITS = tuple(3.55 * k for k in range(-4, 5))         # 축통 속과 막대 아래쪽의 0.5 mm 틈(사이가 3.05 라 벽 4겹씩으로 꽉 참)
FAN, FAN_Y = 11, -103.5                                 # 축과 손잡이 사이의 막대: 아래로 좁아지는 폭을 살 11개로 고르게 나누는 틈들, 그 아래 끝
HUB_CUT = RJ + 1.4                                      # 막대 속에서 축통 틈의 바깥 반지름(부챗살 틈과 3.0 mm 떨어짐)
Z_R = 0.6                                             # 축통의 뒤 끝
J_CL = 0.3                                            # 축통과 구멍의 틈(한쪽)
EAR_R, EAR_A, EAR_Z, EAR_T = 16.5, 20.0, 22.1, 1.3                 # 빠지지 않게 하는 귀: 바깥 반지름, 반 각, 뒤 끝(덮개 앞판을 뒤에서 파낸 자리 속), 곧은 옆면의 두께
LT = -(PIN_Y - CH - S_UP)                             # 진자 축에서 진자 꼬치까지
LB, KR = 112.0, 10.0                                  # 진자 축에서 손잡이까지, 손잡이 반지름
LV_W1, LV_WM, LV_W2, LV_S, LV_K = 38.0, 28.0, 12.0, 20.0, 44.0     # 진자의 폭(위 끝, 손잡이 위, 아래 끝. 곧게 좁아짐), 축 둘레 반지름, 손잡이 자리의 폭
LEND = LT + LV_W2 / 2                                 # 진자의 맨 아래 끝
SPG, SPG_CL = 16.0, 0.2                               # 손잡이의 둥근 촉의 지름, 틈(한쪽)
ZQ = 37.8                                             # 손잡이 꼬치의 앞뒤 자리
ZT0 = ZL1 - 30.0                                      # 진자 꼬치의 뒤 끝

# ═════════════════ 받침과 덮개 ═════════════════
XO, YB, YT, S_DOME = 78.0, 8.3, 168.5, 26.0
CL_W, CL_A = 4.0, 1.4                                 # 바퀴와 벽, 팔과 벽의 틈
PL = (90.0, 110.0)                                    # 두 홈 도르래의 축
RP, RP_F, PL_CL = 9.7, 11.7, 1.2                     # 도르래 홈 바닥, 턱의 반지름, 벽과의 틈
PL_T = 17.6                                           # 도르래의 두께
WING = (60.0, 93.8, 106.5, 126.2)                      # 덮개가 도르래를 덮는 자리
H_B = ["D1", "D2", "D3", "D15", "F15", "R1", "R2", "R3", "P15", "R15"]
H_C, H_P = {k: K.name_of(*CA[k]) for k in KS}, K.name_of(*PL)
BAR, GAP = 2.1, 6.5
SK_W, SK_C, SK_P, SK_B, SK_T, SK_K = 25, 35, 35, 35, 30, 30      # 바퀴, 팔, 도르래, 받침, 진자, 손잡이 꼬치

# ═════════════════ 추 ═════════════════
COINS, COIN_G, COIN_T = 9, 5.42, 1.85                # 100원 동전 수, 하나의 g, 두께(넉넉히)
CUP_RI, CUP_RO, CUP_F, CUP_H = 12.5, 14.6, 2.4, 26.0
LOOP, CUP_Y = 9.0, 60.0                               # 추 통 위로 실이 모이는 높이, 다 감았을 때 추 통 바닥의 높이
DROP1 = (R_S + 0.5) * PIT * DEG * (RP + 0.5) / (RP + 0.5)      # 이 하나에 추가 내려가는 길이(도르래의 두 홈이 같은 크기)
FALL = CUP_Y - K.BASE_TOP
N_TOOTH = int(FALL / DROP1)


# ═════════════════ 도우미 ═════════════════
def pol(r, a, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG))


def circ(r, c=(0.0, 0.0), n=128):
    return Point(*c).buffer(r, n // 4)


def rot(g, a, c=(0.0, 0.0)):
    return affinity.rotate(g, a, origin=c)


def shift(g, c):
    return affinity.translate(g, *c)


def big(g):
    return max(getattr(g, "geoms", [g]), key=lambda q: q.area)


def tf(m, ex, ey, ez, o=(0.0, 0.0, 0.0)):
    """입체의 세 축이 ex, ey, ez 로, 원점이 o 로"""
    return m.transform([[float(ex[i]), float(ey[i]), float(ez[i]), float(o[i])] for i in range(3)])


def turned(pts, c=(0.0, 0.0), n=128):
    """[(반지름, 높이)] 옆모습을 세운 축으로 한 바퀴 돌린 입체"""
    return K.CM.cross_section(Polygon([(0.0, pts[0][1]), *pts, (0.0, pts[-1][1])])).revolve(n).translate((*c, 0.0))


def tear(r, n=64):
    """+y 쪽이 45도로 뾰족한 구멍"""
    h = r / math.sqrt(2)
    return unary_union([circ(r, n=n), Polygon([(-h, h), (0, 2 * h), (h, h), (0, 0)])])


def sk(c, z0, z1):
    return K.prism(circ(K.SKEWER_D / 2, c, 32), z0, z1)


def clean(m):
    """한 평면의 자잘한 세모를 합쳐 STL 로 적어도 물샐틈없게"""
    for tol in (0.001, 0.002, 0.004, 0.008, 0.012, 0.016, 0.02):
        q = m.as_original().simplify(tol)
        if X.watertight(q):
            return q
    return m


def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def face_down(m):
    """앞면이 바닥에 오는 뽑는 자세"""
    return clean(flat_make(m.rotate((180.0, 0.0, 0.0))))


# ═════════════════ 바퀴 윤곽(바퀴 축이 원점, 이 하나의 끝이 90도) ═════════════════
@lru_cache(None)
def tooth(e=0.0):
    """이 하나: 끝이 시계 방향 쪽으로 앞선 갈고리 이"""
    f, b = pol(RIM, 90 + LEAN), pol(RIM, 90 + LEAN + BACK)
    g = unary_union([circ(RT, (0, RC)), circ(0.05, f), circ(0.05, b)]).convex_hull
    return g.buffer(e, 16) if e else g


@lru_cache(None)
def wheel_plan():
    g = X.fillet(unary_union([circ(RIM, n=360), *(rot(tooth(), PIT * k) for k in range(NT))]), 2.5)
    for j in range(4):                                # 살 넷(원본 그대로)
        a = np.radians(np.linspace(90 * j + 14, 90 * j + 76, 40))
        s = Polygon([(36.0 * math.cos(t), 36.0 * math.sin(t)) for t in a] + [(19.0 * math.cos(t), 19.0 * math.sin(t)) for t in a[::-1]])
        g = g.difference(s.buffer(-3.0).buffer(3.0, 16))
    return g.simplify(0.01)


# ═════════════════ 팔 윤곽(바퀴 축이 원점, 팔이 받침에 쉬는 자세 = 들림 0) ═════════════════
def turn_pt(p, a, c):
    x, y, q = p[0] - c[0], p[1] - c[1], a * DEG
    return np.array([c[0] + x * math.cos(q) - y * math.sin(q), c[1] + x * math.sin(q) + y * math.cos(q)])


R_T = math.dist(pol(RC, TH["A"]), CO["A"])            # 팔의 축에서 걸리는 자리까지
B_LIFT = LIFT / R_T / DEG                             # 바퀴가 팔을 드는 각


def lift_of(d):
    """걸리기까지 바퀴가 d 도 남았을 때 팔레트가 들려 있을 각(비탈의 생김새)"""
    return B_LIFT * (1 - d / D0) if d <= D0 else D0 - d


@lru_cache(None)
def pallet(k, e=0.0):
    """팔레트 끝: 이끝이 미는 비탈 + 이끝이 걸리는 홈(팔 축을 가운데로 한 원호 면) + 갈고리"""
    c, s, w = CO[k], SG[k], 1 if k == "A" else -1     # A 는 이가 팔 축에서 멀어지며 걸리고 B 는 다가가며 걸림
    q = np.array([turn_pt(pol(RC, TH[k] + d), -s * lift_of(d), c) for d in np.linspace(D0 + DLEAD, 0, 60)])
    t = np.gradient(q, axis=0)
    u = q[-1] - np.array(c)
    L = float(np.linalg.norm(u))
    u = u / L
    v = np.array([-u[1], u[0]]) * s                   # 들리는 쪽
    n = np.stack([-t[:, 1], t[:, 0]], 1) / np.linalg.norm(t, axis=1)[:, None]
    ramp = q + RT * n * np.sign(n @ v)[:, None]
    a0, rl = math.atan2(u[1], u[0]), L + w * RT
    lock = [(c[0] + rl * math.cos(a0 + s * h / L), c[1] + rl * math.sin(a0 + s * h / L)) for h in np.linspace(RT, -E_L, 12)]
    P = lambda a, b: tuple(q[-1] + a * u + b * v)                             # noqa: E731
    top, rel = max((p - q[-1]) @ v for p in ramp) + PAL_H, HOOK * math.tan((25 if k == "A" else 8) * DEG)      # A 의 갈고리 끝은 원본처럼 25도 비스듬(빠지는 이가 긁지 않게)
    out = [P(w * (RT + HOOK), rel - E_L), P(w * (RT + HOOK + HOOK_OUT[k]), top), P((ramp[0] - q[-1]) @ u, top)]
    g = Polygon([tuple(p) for p in ramp if w * ((p - q[-1]) @ u) < RT - 0.02] + lock + out).buffer(0)
    g = g.buffer(0.85, 16).buffer(-1.25, 16).buffer(0.4, 16)                  # 홈의 안쪽 모서리와 바깥 모서리를 둥글림
    return g.buffer(e, 16) if e else g


@lru_cache(None)
def arm_plan(k):
    """팔 하나(통, 팔, 팔레트, 추 막대와 둥근 추, 긴 막대와 포크 핀이 한 몸). 축 구멍은 안 뺌"""
    c, s = CO[k], SG[k]
    T = np.array(pol(RC, TH[k]))
    u = (T - np.array(c)) / R_T
    v = np.array([-u[1], u[0]]) * s
    pal = pallet(k)
    arm = LineString([c, tuple(T + 7.7 * v - 2.0 * u)]).buffer(ARM_W / 2, 24)
    wt = (c[0] + s * WT[0], c[1] + WT[1])
    y0 = wt[1]
    x0 = c[0] + s * 16.0
    body = unary_union([circ(HUB, c), arm, LineString([(x0, y0), wt]).buffer(STR_W / 2, 16), circ(WT_R, wt)])
    x1, x2 = sorted((s * PIN_X, c[0] + s * (ROD_X + ROD_W / 2)))
    rod = unary_union([LineString([(c[0] + s * ROD_X, c[1]), (c[0] + s * ROD_X, PIN_Y)]).buffer(ROD_W / 2, cap_style=2), circ(PIN_R, (s * PIN_X, PIN_Y)), box(x1, PIN_Y - PIN_R, x2, PIN_Y + PIN_R).buffer(-1.5).buffer(1.5, 8)])
    g = X.fillet(unary_union([body, rod]), 3.0)
    g = unary_union([g, pal])
    return big(g.buffer(1.2, 16).buffer(-1.2, 16).union(pal).difference(tooth_way(k)).buffer(0.01).buffer(-0.01)).simplify(0.004)


@lru_cache(None)
def tooth_way(k):
    """둥글림이 홈과 비탈을 메우지 않게 지키는 자리: 팔레트에서 1.5 mm 안의 바깥(비탈과 홈 쪽)"""
    c, s = CO[k], SG[k]
    return unary_union([rot(circ(RT, pol(RC, TH[k] + d)), -s * lift_of(d), c) for d in np.linspace(D0 + DLEAD - 0.6, 0, 40)]).buffer(-0.01)


def low_part():
    """긴 막대가 바퀴 앞을 지나느라 얇은 자리"""
    return circ(R + 1.6)


# ═════════════════ 바퀴 입체(바퀴 축이 원점, 감개의 뒤 끝이 z = 0) ═════════════════
@lru_cache(None)
def wheel_make():
    t = ZW0 - ZD0
    m = turned([(R_FL, 0.0), (R_FL, 1.0), (R_S, 1.0 + R_FL - R_S), (R_S, t + 0.5)]) + K.prism(wheel_plan(), t, ZW1 - ZD0) - K.prism(circ(K.TURN_D / 2, n=64), -1, 99)
    m = m - K.prism(unary_union([rot(box(-1.0, 30.0 if a else 20.0, 1.0, RIM - 3.5).buffer(-0.5).buffer(0.5, 8), a) for a in range(0, 360, MARK)]), t - 1, 99)      # 이 다섯 개마다 살에 뚫은 표시. 하나는 길게
    for a in (0, 180):                                # 실 끝의 매듭이 들어가는 홈
        m = m - K.prism(rot(unary_union([box(-0.8, -R_FL - 1, 0.8, 2.6 - R_S)]), a), -1, t - 0.6) - K.prism(rot(box(-2.4, -R_FL - 1, 2.4, 3.0 - R_S), a), -1, 1.6)
    return clean(m)


def wheel_asm(phi):
    return wheel_make().rotate((0, 0, phi)).translate((*W, ZD0))


# ═════════════════ 팔 입체(조립 자리에서 바로) ═════════════════
@lru_cache(None)
def arm_raw(k):
    """들림 0 인 팔(뒤판 좌표)"""
    g = arm_plan(k)
    far = g.difference(low_part())
    pin = unary_union([circ(PIN_R, (SG[k] * PIN_X, PIN_Y)), box(-40, PIN_Y - PIN_R, 40, PIN_Y + PIN_R + 1.0).intersection(g)]).intersection(g).difference(circ(R + 1.0))
    pal = unary_union([pallet(k), g.intersection(pallet(k).buffer(3.0))])
    m = K.prism(g, ZR0, ZA1) + K.prism(far.intersection(box(-99, 0, 99, 200)).buffer(0.001), ZA_B, ZR0 + 0.5) + K.prism(unary_union([circ(HUB, CO[k]).intersection(g), pal]).buffer(0.001), ZA0, ZR0 + 0.5) + K.prism(pin, ZB + 0.6, ZR0 + 0.5)
    m = m.translate((*W, 0)) - K.prism(circ(K.TURN_D / 2, CA[k], 64), -1, 99)
    return clean(m)


def arm_asm(k, b):
    x, y = CA[k]
    return arm_raw(k).translate((-x, -y, 0)).rotate((0, 0, SG[k] * b)).translate((x, y, 0))


# ═════════════════ 진자(진자 축이 원점, 앞뒤는 뒤판 좌표) ═════════════════
def lever_plan():
    q = [(LV_W1 / 2, -14.0), (LV_WM / 2, -LB + 10.0), (9.5, -LB - 10.0), (LV_W2 / 2, -LT + 12.0), (LV_W2 / 2, -LT)]
    g = unary_union([circ(LV_S), Polygon(q + [(-x, y) for x, y in q[::-1]]), box(-LV_K / 2, -LB - 12, LV_K / 2, -LB + 12).buffer(-3).buffer(3, 16), circ(LV_W2 / 2, (0, -LT))])
    return X.fillet(g, 5.0)


def ear_plan(r, a, mid=90.0):
    t = np.radians(np.linspace(mid - a, mid + a, 25))
    return Polygon([(0, 0), *((r * math.cos(q), r * math.sin(q)) for q in t)])


def bar_slits():
    """진자 막대 속의 0.5 mm 틈들의 윤곽(진자 축이 원점): 살이 저마다 3.2 mm 보다 얇아 벽 4겹씩으로 꽉 참. 겉과 구멍 둘레에서 2.1 mm 를 남김"""
    g = lever_plan().buffer(-2.1).difference(unary_union([circ(SPG / 2 + SPG_CL + 2.3, (0, -LB)), circ(K.FIT_D / 2 + 2.2, (0, -LT))]))
    half = lambda y: LV_W1 / 2 + (LV_WM - LV_W1) / 2 * (y + 14.0) / (24.0 - LB)       # noqa: E731
    out = []
    for i in range(1, FAN):                           # 축과 손잡이 사이: 두 옆선을 따라 부챗살로
        f, y0, y1 = 2 * i / FAN - 1, -10.0, FAN_Y
        q = LineString([(f * half(y0), y0), (f * half(y1), y1)]).buffer(0.25, cap_style=2)
        out.append(q.intersection(g).difference(circ(HUB_CUT + 3.0)))
    side = [SPG / 2 + SPG_CL + 3.3 + 3.55 * k for k in range(3)]                      # 손잡이 구멍의 두 옆
    for x, y0, y1 in [(s * x, -300.0, -LB + 16.0) for x in side for s in (1, -1)] + [(x, -300.0, -LB - 5.0) for x in SLITS]:
        near = unary_union([q for q in out if not q.is_empty]).buffer(2.1)
        out.append(box(x - 0.25, y0, x + 0.25, y1).intersection(g).difference(near))
    return [q for v in out for q in getattr(v, "geoms", [v]) if q.geom_type == "Polygon" and max(q.bounds[2] - q.bounds[0], q.bounds[3] - q.bounds[1]) > 3.0]


@lru_cache(None)
def bar_gain():
    """막대를 앞으로 당길 때 실제 단면(가는 틈, 벽 4겹과 위아래 1.2 mm 밖의 무른 속)의 응력이 속까지 찬 단면의 몇 배인가: 축통에서 손잡이까지 1 mm 마다의 가장 큰 값"""
    t, h, gs = ZL1 - ZL0, 0.05, unary_union(bar_slits())
    g, x, z = bar_plan(), np.arange(-23, 23, 0.05) + 0.025, np.arange(0, t, 0.1) + 0.05
    back, best = g.difference(gs), 1.0
    lay = [(q, q.buffer(-X.WALL)) for q in (back, g)]
    for y in np.arange(FAN_Y + 4.0, -HUB_CUT - 3.0, 1.0):
        p = shapely.points(x, np.full_like(x, y))
        m = [(shapely.contains(a, p), shapely.contains(b, p)) for a, b in lay]
        E = np.array([np.where(m[int(v > t - 2.0)][1] & (X.SKIN < v < t - X.SKIN), X.SOFT, 1.0) * m[int(v > t - 2.0)][0] for v in z]).sum(1) * h * 0.1
        c = (E * z).sum() / E.sum()
        best = max(best, max(c, t - c) / (E * (z - c) ** 2).sum() * m[1][0].sum() * h * t * t / 6)
    return float(best)


FULL = 3.55 / 3.05                                    # 틈이 벽을 촘촘히 낸 막대: 꽉 찬 재료의 응력을 틈이 뺀 만큼 키워 봄(실제 단면으로 센 bar_gain 이 더 크면 그것)


def packed(r, lim=X.LIM_P):
    """속이 틈으로 꽉 찬 부품의 유한 요소 결과: 고른 재료 값 x FULL"""
    v, full = r["solid"], max(FULL, bar_gain())
    s, ok = (v[-1] + max(v[-1] - v[-2], 0.0)) * full, abs(v[-1] - v[-2]) <= 0.05 * v[-1]
    return {**r, "s": s, "conv": ok, "ok": ok and s <= lim, "text": f"{s:.2f}(고른 재료 {'·'.join(f'{x:.2f}' for x in v)}, 가는 틈이 뺀 몫 {full:.2f}배" + ("" if ok else ", 값이 안 멈춤") + ")"}


@lru_cache(None)
def lever_make():
    """진자 막대와 축통이 한 몸. 축통은 덮개의 구멍을 지나 받침판의 구멍까지"""
    f = F_R                                           # 축통 뿌리의 둥글림(덮개 구멍의 앞 모서리를 그만큼 깎아 둠)
    a = np.linspace(0, math.pi / 2, 9)
    root = [(RJ + f * (1 - math.sin(u)), ZL0 - f * (1 - math.cos(u))) for u in a]
    prof = [(RJ, Z_R), *root[::-1], (RJ + f, ZL0 + 0.5)]
    m = turned(prof) + K.prism(lever_plan(), ZL0, ZL1)
    ear = turned([(EAR_R, EAR_Z), (EAR_R, EAR_Z + EAR_T), (RJ - 0.5, EAR_Z + EAR_T + EAR_R - RJ + 0.5)])      # 귀: 앞면이 45도(덮개 구멍의 깎은 면에 걸림)
    ear = ear ^ K.prism(ear_plan(40.0, EAR_A), 0, 99)
    cut = lambda r: [(x, h) for x, h in ((x, math.sqrt(max(r * r - (abs(x) + 0.25) ** 2, 0.0))) for x in SLITS) if h > 1.0]      # noqa: E731
    m = m + ear - K.prism(unary_union([box(x - 0.25, -h, x + 0.25, h) for x, h in cut(RJ - 2.1)]), -1, ZL0 + 2.0)
    for e in (F_R + 0.5, 2.2, 1.6, 1.1, 0.7, 0.3, 0.0, -0.3, -0.9):      # 뿌리의 둥글린 자리에서 겉 살 2.1 mm 를 남기며 틈이 차츰 넓어짐(뜬 면이 없게 끝은 뾰족하게). 축통 바깥의 두 틈은 위쪽 머리 끝까지 열어 갇힌 빈 데가 없게 함
        z = ZL0 - e
        rr = RJ + F_R * (1 - math.sqrt(max(1 - (1 - max(e + 0.3, 0.0) / F_R) ** 2, 0.0))) if e + 0.3 < F_R else RJ
        for x, h in cut(min(rr - 2.1, HUB_CUT)):
            if abs(x) > RJ - 2.1 and e > -0.5:
                continue
            _, up = min(cut(LV_S - 2.1), key=lambda v: abs(v[0] - x))
            m = m - tf(K.prism(Polygon([(x - 0.25, ZL1 - 2.0), (x + 0.25, ZL1 - 2.0), (x + 0.25, z), (x, z - 0.3), (x - 0.25, z)]), -h, (up if abs(x) < RJ - 2.1 else 40.0) if e < -0.5 else h), (1, 0, 0), (0, 0, 1), (0, 1, 0))
    m = m - K.prism(unary_union(bar_slits()), ZL0 - 0.3, ZL1 - 2.0)
    m = m - K.prism(circ(SPG / 2 + SPG_CL, (0, -LB), 64), 0, 99) - K.prism(circ(K.FIT_D / 2, (0, -LT), 64), 0, 99)
    pin = tf(K.prism(rot(tear(K.FIT_D / 2), 180), -99, 99), (0, 1, 0), (0, 0, 1), (1, 0, 0), (0, -LB, ZQ))
    return clean(m - pin)


@lru_cache(None)
def knob_make():
    """손잡이(손잡이 가운데가 원점, 앞뒤는 뒤판 좌표)"""
    m = turned([(KR, ZL1), (KR, ZK - 1.5), (KR - 1.5, ZK)]) + K.prism(circ(SPG / 2, n=64), ZL0 + 0.4, ZL1 + 0.5)
    pin = tf(K.prism(rot(tear(K.FIT_D / 2), 180), -99, 99), (0, 1, 0), (0, 0, 1), (1, 0, 0), (0, 0, ZQ))
    return clean(m - pin)


def swing(m, psi, at=(0.0, 0.0)):
    return m.translate((*at, 0)).rotate((0, 0, psi)).translate((*S, 0))


def tongue_asm(psi):
    return swing(sk((0, -LT), ZT0, ZL1), psi)


def kpin_asm(psi):
    return swing(tf(sk((0, 0), -SK_K / 2, SK_K / 2), (0, 1, 0), (0, 0, 1), (1, 0, 0), (0, -LB, ZQ)), psi)


# ═════════════════ 도르래(뒤 끝이 ZD0) ═════════════════
@lru_cache(None)
def pulley_make():
    d = RP_F - RP
    pr = [(RP_F, 0.0), (RP_F, 1.0), (RP, 1.0 + d), (RP, 5.0), (RP_F, 5.0 + d), (RP_F, 8.0), (RP, 8.0 + d), (RP, PL_T - 1.0 - d), (RP_F, PL_T - 1.0), (RP_F, PL_T)]
    m = turned(pr) - K.prism(circ(K.TURN_D / 2, n=64), -1, 99)
    key = unary_union([circ(1.7, (6.6, 0), 32), box(6.6, -0.8, 20, 0.8)])      # 실 끝의 매듭이 들어가는 열쇠 구멍 꼴의 홈 둘(실을 끝에서 밀어 넣음)
    return clean(m - K.prism(unary_union([key, rot(key, 180)]), -1, 99))


def pulley_asm(phi):
    return pulley_make().rotate((0, 0, phi * (R_S + 0.5) / (RP + 0.5))).translate((*PL, ZD0))


# ═════════════════ 덮개와 받침 ═════════════════
@lru_cache(None)
def outline():
    g = unary_union([box(-XO, YB, XO, YT).buffer(-4).buffer(4, 24), circ(S_DOME, S), box(*WING).buffer(-4).buffer(4, 24)])
    return g.buffer(6, 24).buffer(-6, 24).intersection(box(-200, YB, 200, 300))


@lru_cache(None)
def slot_plan(e=0.0, a=None):
    """진자 꼬치가 지나는 덮개의 홈(진자 축이 원점). 끝에서 꼬치가 멈춤"""
    a = AMP if a is None else a
    t = np.linspace(-90 - a, -90 + a, 41)
    return LineString([pol(LT, q) for q in t]).buffer(K.SKEWER_D / 2 + e, 24)


SLOT_W = 6.5                                          # 홈의 높이(꼬치가 5.3 이어도 위아래 0.6 씩 틈, 손가락은 안 들어감)


def tongue_slot():
    """홈: 위아래로는 틈이 있고 두 끝은 꼬치가 AMP 에서 딱 닿게"""
    lo = SLOT_W / 2
    d = (lo - K.SKEWER_D / 2) / LT / DEG
    t = np.linspace(-90 - AMP + d, -90 + AMP - d, 41)
    return LineString([pol(LT, q) for q in t]).buffer(lo, 24)


@lru_cache(None)
def cavity():
    """바퀴·두 팔·도르래가 움직이는 빈 곳"""
    sweep = [shift(unary_union([rot(arm_plan(k), SG[k] * t, CO[k]) for t in np.linspace(-0.8, B_X, 27)]).buffer(CL_A, 16), W) for k in KS]
    p, q = thread_dir()
    sweep += [shift(circ(WT_R + 4.5, (CO[k][0] + SG[k] * WT[0], CO[k][1] + WT[1])), W) for k in KS]      # 둥근 추 둘레는 살창으로 보이게 조금 더 넓힘
    c = unary_union([*sweep, circ(R + CL_W, W, 360), circ(EAR_R + 1.4, S), *(circ(POST_R + 3.0, q_) for q_ in rest_posts()), circ(RP_F + PL_CL, PL), LineString([tuple(p), tuple(q)]).buffer(5.0), box(-34, 0, 34, 20)])
    return Polygon(c.buffer(2.5, 16).buffer(-2.5, 16).buffer(-1.5).buffer(1.5, 16).simplify(0.01).exterior)


def thread_dir():
    """바퀴 감개의 위에서 도르래의 위로 가는 실의 두 끝(앞에서 본 좌표, 실의 가운데)"""
    a, b, ra, rb = np.array(W), np.array(PL), R_S + 0.5, RP + 0.5
    d = b - a
    L = float(np.hypot(*d))
    t = math.atan2(d[1], d[0]) - math.asin((rb - ra) / L) * -1
    n = np.array([-math.sin(t), math.cos(t)])
    return a + ra * n, b + rb * n


def rewind_dir():
    """되감는 실: 감개의 위에서 왼쪽 위로"""
    p, q = thread_dir()
    m = lambda v: np.array([-v[0], v[1]])                                     # noqa: E731
    return m(p), m(q)


EYE = X.model_eye((0.0, 1.75, 6.2), (0.0, 1.75, 0.0), (0.0, W[1] + 0.25 * R / OR_R, (ZW0 + ZA1) / 2), R / OR_R)      # 원본을 처음 볼 때의 눈 자리
YS = [16.2 + (BAR + GAP) * k for k in range(20)]      # 살창 구멍 줄의 가운데 높이
XS = ((1.05, 14.7), (16.8, 30.45), (32.55, 46.2), (48.3, 61.95), (64.05, 77.0))      # 구멍의 가로 자리: 두 팔 앞
XS_W, Y_W = ((1.05, 17.4), (19.5, 36.0), (38.1, 57.0)), 108.0      # 바퀴 앞, 두 배열이 바뀌는 높이


def solid_spots():
    """덮개에서 막아 두는 자리: 진자 축, 두 팔의 꼬치, 바퀴 축, 도르래, 진자 꼬치 홈 둘레"""
    return unary_union([circ(EAR_R + 4.4, S), *(circ(5.8, CA[k]) for k in KS), circ(7.2, W), box(76.0, 80, 130, 130), shift(tongue_slot(), S).buffer(2.9), LineString([CA["A"], CA["B"]]).buffer(4.0)])


@lru_cache(None)
def slits():
    room, out = cavity().buffer(-1.5).difference(solid_spots()), []
    for y in YS:
        for s in (1, -1):
            rows = []
            for xs in (XS, XS_W) if y < Y_W else (XS,):                       # 바퀴 앞에서는 두 배열 가운데 더 넓게 뚫리는 쪽
                qs = [box(min(s * x0, s * x1), y - GAP / 2, max(s * x0, s * x1), y + GAP / 2).intersection(room).buffer(-2.0) for x0, x1 in xs]
                rows.append([big(q).buffer(2.0, 6) for q in qs if not q.is_empty and big(q).area > 1.0])
            out += max(rows, key=lambda v: sum(q.area for q in v))
    return out


def slit_cut(g):
    """살창 구멍 하나를 눈 자리 쪽으로 모이게(앞이 조금 좁게) 뚫는 입체"""
    zm = (ZH0 + ZH1) / 2
    k = lambda z: (EYE[2] - z) / (EYE[2] - zm)                                # noqa: E731
    z0, z1 = float(ZH0 - 0.5), float(ZH1 + 0.5)
    c = affinity.scale(affinity.translate(g, -EYE[0], -EYE[1]), k(z0), k(z0), origin=(0, 0))
    q = float(k(z1) / k(z0))
    return K.CM.cross_section(c).extrude(z1 - z0, 0, 0.0, (q, q)).translate((float(EYE[0]), float(EYE[1]), z0))


def key_hole():
    """진자 축통의 구멍과 귀가 지나가는 자리(진자를 거꾸로 세워야만 들어감)"""
    return unary_union([circ(RJ + J_CL), ear_notch()])


@lru_cache(None)
def ear_notch():
    """귀가 지나가는 자리(구멍의 원 안쪽까지, 진자를 거꾸로 세웠을 때의 아래쪽). 모서리는 반지름 1.2 로 둥글림"""
    return unary_union([circ(RJ - 0.4), ear_plan(EAR_R + 0.5, EAR_A + 2.5, -90.0)]).buffer(-1.2).buffer(1.2, 12).buffer(1.2, 12).buffer(-1.2, 12)


def pegs_all():
    return [K.hole(h) for h in (*H_B, *H_C.values(), H_P)]


@lru_cache(None)
def face_plan():
    """덮개 앞판"""
    g = outline().difference(unary_union(slits())).difference(shift(tongue_slot(), S)).difference(shift(key_hole(), S))
    return g.difference(unary_union([circ(K.FIT_D / 2, c, 64) for c in (*pegs_all(), W)]))


@lru_cache(None)
def hood_asm(e=0.0):
    """덮개. e: 창과 홈의 벽마다 넓어진 양(폭 전체로는 2 e)"""
    m = K.prism(outline(), ZB, ZH1) - K.prism(cavity(), 0, ZH0)
    m = m + K.prism(circ(4.8, W), ZW1 + 0.5, ZH0 + 0.5) + K.prism(circ(4.8, PL), ZD0 + PL_T + 0.5, ZH0 + 0.5)
    m = m - mf.Manifold.batch_boolean([slit_cut(g.buffer(e, 6) if e else g) for g in slits()], mf.OpType.Add) - K.prism(shift(tongue_slot().buffer(e), S), ZH0 - 0.5, 99) - K.prism(shift(ear_notch(), S), ZH0 - 0.5, 99)
    f, r = F_R, RJ + J_CL
    m = m - turned([(r, ZH0 - 0.5), (r, ZH1 - f + 0.8), (r + f, ZH1 + 0.8)], S)      # 축통의 구멍과 앞 모서리의 깎은 면
    z = EAR_Z + EAR_T + 0.7                           # 귀가 도는 자리: 앞판을 뒤에서 파내고 끝은 45도
    m = m - turned([(EAR_R + 0.5, ZH0 - 1.0), (EAR_R + 0.5, z), (r - 0.5, z + EAR_R + 1.0 - r)], S, 100)
    m = m - K.prism(unary_union([circ(K.FIT_D / 2, c_, 64) for c_ in (*pegs_all(), W)]), 0, 99)
    p, q = rewind_dir()
    d = (q - p) / np.hypot(*(q - p))
    m = m - K.prism(LineString([tuple(p + 40 * d), tuple(p + 100 * d)]).buffer(1.7 + e, cap_style=2), 0, Z_TH + 2.2 + e)      # 되감는 실이 나가는 홈(왼쪽)
    x = PL[0] + RP + 0.5
    return m - K.prism(box(x - 2.0 - e, YB, x + 2.0 + e, PL[1]), 0, Z_CUP + 3.2 + e)      # 추의 실이 내려가는 홈


def rest_posts():
    """추 밑의 받침: 팔이 들림 0 에서 얹히는 기둥"""
    out = []
    for k in KS:
        w = np.array([SG[k] * WT[0], WT[1]])
        t = np.array([w[1], -w[0]]) * SG[k] / np.hypot(*w)                    # 팔이 내려오는 쪽
        out.append(tuple(np.array(CA[k]) + w + (WT_R + POST_R) * t))
    return out


@lru_cache(None)
def base_asm():
    m = K.prism(outline(), 0.0, ZB)
    m = m - K.prism(circ(R_FL + 1.5, W), ZP, 99) - K.prism(circ(RP_F + PL_CL, PL), ZP, 99)
    for k in KS:
        m = m + K.prism(circ(5.6, CA[k]), ZB - 0.5, ZA0 - 0.5)
    for c in rest_posts():
        m = m + turned([(POST_R + 2.0, ZB - 0.5), (POST_R + 2.0, ZB), (POST_R, ZB + 2.0), (POST_R, POST_Z)], c)
    m = m - K.prism(circ(RJ + J_CL, S), -1, 99)
    return m - K.prism(unary_union([circ(K.FIT_D / 2, c, 64) for c in (*pegs_all(), W)]), -1, 99)


# ═════════════════ 추 ═════════════════
def cup_make():
    m = K.prism(circ(CUP_RO), 0, CUP_H) - K.prism(circ(CUP_RI), CUP_F, 99)
    return m - tf(K.prism(tear(1.3, 32), -99, 99), (0, 1, 0), (0, 0, 1), (1, 0, 0), (0, 0, CUP_H - 4.0))


def cup_x():
    return PL[0] + RP + 0.5


def cup_asm(y):
    return tf(cup_make(), (1, 0, 0), (0, 0, -1), (0, 1, 0), (cup_x(), y, Z_CUP))


# ═════════════════ 움직임: 윤곽끼리 닿는 자리를 칸(바퀴 각 0.1도, 들림 0.05도)으로 풂 ═════════════════
DP, DB, B0, B1 = 0.1, 0.05, -2.0, 9.0
NB, NP = int(round((B1 - B0) / DB)) + 1, int(round(PIT / DP))
GRIP = 2                                              # 바퀴가 한 칸(이끝 0.09 mm) 갈 때 팔이 들릴 수 있는 칸 수. 팔레트 비탈이 이보다 가파르면(마찰 0.85 에서 잠기는 49도) 막힌 것으로 봄


@lru_cache(None)
def block_map(k, et=0.0, ep=0.0, dw=(0.0, 0.0)):
    """[바퀴 각 칸, 들림 칸] 에서 팔 k 의 팔레트와 바퀴의 이가 겹치는가. et, ep: 이와 팔레트가 둘레로 통통한 양, dw: 바퀴 축이 밀린 양. 바퀴 각 칸 0 은 이 하나가 이 팔의 잠금 각에 온 때"""
    pts, c, s = shapely.get_coordinates(tooth(et).simplify(0.004).exterior), CO[k], SG[k]
    g = pallet(k, ep).simplify(0.004).buffer(-0.01)
    shapely.prepare(g)
    a, q = (TH[k] - 90 + np.arange(-NP, NP) * DP) * DEG, -s * (B0 + DB * np.arange(NB)) * DEG
    px = pts[:, 0] * np.cos(a)[:, None] - pts[:, 1] * np.sin(a)[:, None] + dw[0] - c[0]
    py = pts[:, 0] * np.sin(a)[:, None] + pts[:, 1] * np.cos(a)[:, None] + dw[1] - c[1]
    H = []
    for i in range(0, 2 * NP, 60):
        x = px[i:i + 60, None] * np.cos(q)[None, :, None] - py[i:i + 60, None] * np.sin(q)[None, :, None] + c[0]
        y = px[i:i + 60, None] * np.sin(q)[None, :, None] + py[i:i + 60, None] * np.cos(q)[None, :, None] + c[1]
        H.append(shapely.intersects(g, shapely.polygons(np.stack([x, y], -1))))
    H = np.concatenate(H)
    return H[:NP] | H[NP:]


def pin_lift(psi, k, more=0.0):
    """진자가 psi 도 기울었을 때 진자 꼬치가 팔 k 의 포크 핀을 밀어 든 각(안 닿으면 빼기). more: 꼬치와 핀 사이가 벌어진 양(오차)"""
    s = SG[k]
    p = np.array(pol(LT, -90 + psi, (0.0, CH + S_UP)))
    lo, hi = -6.0, 12.0
    for _ in range(40):
        m = (lo + hi) / 2
        q = turn_pt((s * PIN_X, PIN_Y), s * m, CO[k])
        lo, hi = (lo, m) if s * (q[0] - p[0]) > 0 and math.dist(p, q) >= K.SKEWER_D / 2 + PIN_R - more else (m, hi)
    return hi


class Beat:
    """바퀴(추에 밀려 way 쪽으로 늘 돌려고 함)와 두 팔(제 무게로 내려오려 함), 진자의 차례 풀이"""

    def __init__(self, et=0.0, ep=0.0, dw=(0.0, 0.0), rest=0.0, more=0.0):
        self.m = {k: block_map(k, et, ep, dw) for k in KS}
        self.off = {k: int(round((90 - TH[k]) / DP)) for k in KS}
        self.rest, self.more = self.ib(rest), more

    @staticmethod
    def ib(b):
        return int(round((b - B0) / DB))

    def hit(self, k, p, b):
        return b >= NB or self.m[k][(p + self.off[k]) % NP, b]

    def drop(self, k):
        while self.b[k] > self.goal[k] and not self.hit(k, self.p, self.b[k] - 1):
            self.b[k] -= 1

    def spin(self, way):
        """막힐 때까지 바퀴를 돌림. 한 바퀴의 이 하나 반을 넘게 가면 거짓(달아남)"""
        for _ in range(int(1.5 * NP)):
            n = {}
            for k in KS:
                u = next((u for u in range(GRIP + 1) if not self.hit(k, self.p + way, self.b[k] + u)), None)
                if u is None:
                    return True
                n[k] = self.b[k] + u
            self.b.update(n)
            self.p += way
            for k in KS:
                self.drop(k)
        return False

    def run(self, psis, way=-1, log=None):
        """진자 각을 psis 로 차례로 옮김. (까닭 또는 "", 바퀴 각들, 놓아준 들림들, 되밀린 각의 최대)"""
        self.b, self.goal = {k: NB - 2 for k in KS}, {k: self.rest for k in KS}
        self.p = -self.off["A"] + (30 if way < 0 else 60)
        for k in KS:
            self.drop(k)
        if not self.spin(way):
            return "처음에 안 걸림", [], [], 0.0
        out, rel, back, far = [], [], 0.0, self.p
        for psi in psis:
            for k in KS:
                g = max(self.rest, self.ib(max(pin_lift(psi, k, self.more), B0)))
                self.goal[k] = g
                while self.b[k] < g:                  # 진자가 팔을 듦. 이가 끼면 바퀴가 물러남
                    self.b[k] += 1
                    n = 0
                    while self.hit(k, self.p, self.b[k]):
                        self.p -= way
                        n += 1
                        if n > 15:
                            return f"진자 {psi:.1f}도에서 낌", out, rel, back
                self.drop(k)
            p0 = self.p
            if not self.spin(way):
                return f"진자 {psi:.1f}도에서 풀려 달아남", out, rel, back
            if abs(self.p - p0) > 0.3 * NP:
                rel.append(max(self.b[k] for k in KS if self.goal[k] > self.rest) * DB + B0 if any(self.goal[k] > self.rest for k in KS) else 0.0)
            far = min(far, self.p) if way < 0 else max(far, self.p)
            back = max(back, abs(self.p - far) * DP)
            out.append(self.p * DP)
            if log is not None:
                log.append((psi, self.p * DP, *(self.b[k] * DB + B0 for k in KS)))
        return "", out, rel, back


def sway(a, n=2, step=0.2):
    """진자를 한쪽 a 도까지 n 번 왕복(가운데에서 오른쪽으로 떠남)"""
    m = int(round(a / step))
    one = np.concatenate([np.linspace(0, a, m + 1)[:-1], np.linspace(a, -a, 2 * m + 1)[:-1], np.linspace(-a, 0, m + 1)[:-1]])
    return np.concatenate([np.tile(one, n), [0.0]])


@lru_cache(None)
def beat():
    """그린 대로의 한 왕복: (진자 각, 바퀴 각, 오른팔 들림, 왼팔 들림)의 줄. 가운데에서 떠나 두 번째 왕복"""
    log, p = [], sway(AMP - 0.05, 2, 0.05)
    why, *_ = Beat().run(p, log=log)
    if why:
        raise RuntimeError(why)
    return log[len(log) // 2:]


def state(s):
    """한 왕복을 1 로 본 자리 s 에서 (진자 각, 바퀴 각, 오른팔 들림, 왼팔 들림). 닿기 조금 앞"""
    q = beat()
    i = int(round((s % 1.0) * (len(q) - 1)))
    psi, phi, a, b = q[i]
    f = lambda k, v: max(v + (0.06 if v > 0.01 else 0.02), pin_lift(psi, k) + 0.02)      # noqa: E731
    return psi, phi + 0.08 - PIT * math.floor(s), f("A", a), f("B", b)


# ═════════════════ 조립된 모습 ═════════════════
@lru_cache(None)
def statics():
    b = K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), -K.BOARD_T, 0.0)
    b = b - K.prism(unary_union([circ(K.FIT_D / 2, c, 64) for c in pegs_all()]), -20, 20)
    d = {"뒤판": b, "바닥판": mf.Manifold.cube((240, K.BASE_TOP, 96)).translate((-120, 0, -33)), "받침판": base_asm(), "덮개": hood_asm()}
    d.update({f"꼬치 {h}": sk(K.hole(h), -K.BOARD_T, SK_B - K.BOARD_T) for h in H_B})
    d.update({f"팔 꼬치 {H_C[k]}": sk(CA[k], -K.BOARD_T, SK_C - K.BOARD_T) for k in KS})
    d.update({"도르래 꼬치": sk(PL, -K.BOARD_T, SK_P - K.BOARD_T), "바퀴 꼬치": sk(W, 0.0, SK_W)})
    return d


def movers(s):
    psi, phi, a, b = state(s)
    return {"바퀴": wheel_asm(phi), "오른팔": arm_asm("A", a), "왼팔": arm_asm("B", b), "진자": swing(lever_make(), psi), "진자 꼬치": tongue_asm(psi), "손잡이": swing(knob_make(), psi, (0.0, -LB)), "손잡이 꼬치": kpin_asm(psi),
            "도르래": pulley_asm(phi), "추 통": cup_asm(CUP_Y - DROP1 * s)}


# ═════════════════ 물림 검사(뽑기 오차와 틈의 가장 나쁜 때) ═════════════════
OFF, REST_E, PIN_E = 0.4, 0.6, 0.6                    # 두 축이 구멍 틈만큼 반대로 밀린 양, 받침에 쉬는 각의 오차(도), 진자 꼬치와 핀 사이의 오차(mm)
FAR = 1.25                                            # 그린 대로의 이와 팔레트에서 축 사이가 이만큼(뽑기 오차 0.3 의 4배 넘게) 틀려도 되는지 봄


def mesh_run(et, ep, off=OFF):
    """이가 et, 팔레트가 ep 만큼 둘레로 통통할 때, 바퀴 축이 네 쪽으로 off 밀리고, 두 팔이 쉬는 각과 핀의 틈이 틀리고, 덜 흔들거나 더 흔들 때: [(경우, 까닭 또는 "", 한 왕복에 간 각, 되밀린 각, 놓아준 들림들)]"""
    out = []
    for d in ((0, 0), (off, 0), (-off, 0), (0, off), (0, -off)):
        for rest, more, a in ((-REST_E, PIN_E, AMP - 0.4), (REST_E, -PIN_E, AMP_X), (REST_E, PIN_E, AMP - 0.4), (-REST_E, -PIN_E, AMP_X)) if off == OFF else ((0.0, 0.0, AMP - 0.4), (0.0, 0.0, AMP_X)):
            p = sway(a, 2, 0.2)
            why, f, rel, back = Beat(et, ep, d, rest, more).run(p)
            out.append((f"이 {et:g}, 팔레트 {ep:g}, {d[0]:g}, {d[1]:g} 밀림, 받침 {rest:g}도, 핀 {more:g}, {a:.1f}도", why, 0.0 if why else f[-1] - f[len(f) // 2], back, rel))
    return out


def rewind_run(et, ep):
    """진자를 오른쪽 끝에 밀어 둔 채 바퀴를 거꾸로 당길 때 막힘없이 도는가: [(경우, 도는가)]"""
    out = []
    for d in ((0, 0), (OFF, 0), (-OFF, 0), (0, OFF), (0, -OFF)):
        for rest, more in ((-REST_E, PIN_E), (REST_E, -PIN_E)):
            why = Beat(et, ep, d, rest, more).run(np.arange(0, AMP + 0.01, 0.2), 1)[0]
            out.append((f"{et:g}, {ep:g}, {d}, {rest:g}, {more:g}", "달아남" in why, why))
    return out


def held():
    """바퀴를 0.1도마다 세워 두고(이와 팔레트가 0.3 통통하거나 홀쭉할 때까지) 진자가 팔을 끝까지 들 때 이가 팔을 위에서 막는 자세를 모두 셈: (막히는 바퀴 자리의 수, 본 자리의 수, 바퀴가 비켜 주면 풀리는 데 드는 가장 큰 각)"""
    n, tot, far = 0, 0, 0.0
    for et, ep in ((0.0, 0.0), (0.3, 0.3), (-0.3, -0.3), (0.3, -0.3), (-0.3, 0.3)):
        for k in KS:
            m, lo, hi = block_map(k, et, ep), Beat.ib(-REST_E), Beat.ib(6.6)
            for i in range(NP):
                free = ~m[i, lo:hi]
                j = np.nonzero(free)[0]
                tot += 1
                if len(j) and not free[j[0]:].all():
                    n += 1
                    b = lo + j[0] + int(np.argmin(free[j[0]:]))      # 여기서 위로 막힘
                    u = next((u for u in range(1, NP) if not m[(i + u) % NP, b]), NP)
                    far = max(far, u * DP)
    return n, tot, far


# ═════════════════ 무게와 추 ═════════════════
RHO_G, G9 = 1.24e-3, 9.81e-3                          # 플라스틱 1 mm3 의 g, 1 g 의 무게 N
E_PLA, G_PLA = 3500.0, 1300.0                         # 뽑은 플라스틱의 가장 굳은 쪽 값 N/mm2
KINDS = {"바퀴": wheel_make, "추 통": cup_make, "오른팔": lambda: arm_raw("A"), "왼팔": lambda: arm_raw("B"), "진자": lever_make, "손잡이": knob_make, "도르래": pulley_make}


@lru_cache(None)
def heavy(name):
    """벽 4겹에 속 15퍼센트일 때의 (무게 N, 무게 중심 셋)"""
    m, v = KINDS[name](), np.zeros(4)
    b = m.bounding_box()
    for z in np.arange(b[2] + 0.25, b[5], 0.5):
        g = K.D.man_slice(m, float(z))
        for q, s in ((g, 1.0), (g.buffer(-X.WALL), -0.85)):
            if not q.is_empty:
                v += 0.5 * s * q.area * np.array([1.0, q.centroid.x, q.centroid.y, z])
    return float(v[0]) * RHO_G * G9, tuple(v[1:] / v[0])


def mass(name):
    return heavy(name)[0]


def weight():
    return mass("추 통") + COINS * COIN_G * G9


def arm_turn(k, b=0.0):
    """팔 k 가 b 도 들렸을 때 제 무게가 팔을 내리는 돌림힘 N mm"""
    w, c = heavy("오른팔" if k == "A" else "왼팔")
    x, y = c[0] - CA[k][0], c[1] - CA[k][1]
    q = SG[k] * b * DEG
    return w * SG[k] * (x * math.cos(q) - y * math.sin(q))


def arm_drag(k, e=0.0, more=()):
    """팔이 꼬치 둘레로 돌 때 마찰 1 의 돌림힘 N mm. more: 더 걸리는 힘들 [(힘, 자리)](팔 축이 원점)"""
    w, c = heavy("오른팔" if k == "A" else "왼팔")
    J = X.Journal((ZA0, ZA0 + 2.0), (ZA1 - 2.0, ZA1), (K.TURN_D / 2,) * 2, HUB, HUB)
    return J.drag([((0.0, -w, 0.0), (0.0, 0.0, c[2])), *more], e)


def fall_ratio(mu, e=0.0):
    """팔의 무게가 팔을 내리는 돌림힘이 축 마찰의 몇 배인가(두 팔과 들린 각 전체에서 가장 작은 것)"""
    return min(arm_turn(k, b) / (mu * arm_drag(k, e)) for k in KS for b in (0.0, 3.0, 6.0))


def pull_of(mu, e=0.0):
    """추의 무게가 도르래의 마찰을 지나 바퀴 실에 남는 당김 N"""
    p, q = thread_dir()
    d, W0, T = (p - q) / np.hypot(*(p - q)), weight(), weight()
    J = X.Journal((ZD0, ZD0 + 3.0), (ZD0 + PL_T - 3.0, ZD0 + PL_T), (K.TURN_D / 2,) * 2, RP_F, RP_F)
    for _ in range(40):                               # 당김과 마찰이 서로 매여 있어 되풀이해 풂
        ld = [((0.0, -W0, 0.0), (0.0, 0.0, Z_CUP)), ((T * d[0], T * d[1], 0.0), (0.0, 0.0, Z_TH)), ((0.0, -mass("도르래"), 0.0), (0.0, 0.0, 12.5))]
        T = max(W0 - mu * J.drag(ld, abs(e)) / (RP + 0.5 - abs(e)), 0.0)
    return T


@lru_cache(None)
def ramp_lever(k, mu):
    """이끝이 비탈을 밀어 팔을 들 때, 팔의 돌림힘 1 을 이기는 데 드는 바퀴의 돌림힘(실제로 닿는 점과 그 자리의 법선으로, 마찰까지. 걸리기까지 남은 각 6.5도에서 0 까지 가운데 가장 큰 값)"""
    c, best = np.array(CO[k]), 0.0
    for d in np.linspace(D0 - 0.5, 0.05, 27):
        o = np.array(pol(RC, TH[k] + d))
        p = np.array(nearest_points(rot(pallet(k), SG[k] * lift_of(d), CO[k]), Point(*o))[0].coords[0])
        n = (p - o) / np.hypot(*(p - o))
        t = np.array([-n[1], n[0]])
        F, q = n + mu * t * np.sign(t @ np.array([o[1], -o[0]])), p - c      # 팔레트가 받는 힘(누르는 힘 1 에)
        lift = (q[0] * F[1] - q[1] * F[0]) * SG[k]
        best = max(best, (p[1] * F[0] - p[0] * F[1]) / lift if lift > 0 else math.inf)
    return best


def drive_ratio(mu, e=0.0):
    """추가 바퀴를 돌리는 돌림힘이 (바퀴 축 마찰의, 축 마찰에 팔레트를 들어 올리는 몫까지 더한 것의) 몇 배인가"""
    p, q = thread_dir()
    d, T = (q - p) / np.hypot(*(q - p)), pull_of(mu, e)
    J = X.Journal((ZD0, ZD0 + 3.0), (ZW1 - 3.0, ZW1), (K.TURN_D / 2,) * 2, R_FL, R_FL)
    fr = mu * J.drag([((0.0, -mass("바퀴"), 0.0), (0.0, 0.0, 11.0)), ((T * d[0], T * d[1], 0.0), (0.0, 0.0, Z_TH))], abs(e))
    up = max((arm_turn(k) + mu * arm_drag(k, abs(e))) * ramp_lever(k, mu) for k in KS)
    t = T * (R_S + 0.5 - abs(e))
    return t / fr, t / (fr + up)


def self_run(mu):
    """저절로 가는가: 한 왕복에 두 팔이 진자를 미는 일(바퀴가 든 각만큼 무게가 더 내려가며 한 일)과 진자 축에서 비벼지며 잃는 일 N mm"""
    gain = sum(arm_turn(k) * B_LIFT * DEG for k in KS)
    w = mass("진자") + mass("손잡이")
    return gain, mu * w * RJ * 4 * AMP * DEG


# ═════════════════ 이가 떨어져 치는 힘 ═════════════════
def soft(g, at, along, th, n=160):
    """끝 at 에서 along 쪽으로 갈수록 뿌리인 가느다란 꼴 g 의 끝을 옆으로 밀 때의 무르기 mm/N(폭이 바뀌는 보: 굽힘과 전단. 속까지 꽉 찬 것으로 보아 굳은 쪽)"""
    u = np.array(along) / np.hypot(*along)
    v, L, c = np.array([-u[1], u[0]]), float(np.hypot(*along)), 0.0
    for y in (np.arange(n) + 0.5) * L / n:
        p = np.array(at) + y * u
        w = max(LineString([tuple(p - 7 * v), tuple(p + 7 * v)]).intersection(g).length, 0.3)
        c += L / n * (y * y / (E_PLA * th * w ** 3 / 12) + 1.2 / (G_PLA * th * w))
    return c


def lock_at(k):
    """이끝이 홈의 벽을 누르는 자리와 벽을 미는 쪽(바퀴 축이 원점, 팔이 바퀴에 들린 만큼 내려온 자세 = 들림 0 의 팔 좌표)"""
    c, w = np.array(CO[k]), 1 if k == "A" else -1
    p = np.array(turn_pt(pol(RC, TH[k]), 0.0, c))
    u = (p - c) / np.hypot(*(p - c))
    v = np.array([-u[1], u[0]]) * SG[k]
    return p + w * RT * u - 0.3 * v, w * u, v


@lru_cache(None)
def knock():
    """이가 9도 떨어져 홈의 벽을 치는 힘(굳은 쪽 끝, 네 배 무른 쪽 끝, 굳은 쪽의 굳기, 추가 한 일). 추가 그동안 한 일이 모두 휨으로 가는 것으로 봄. 굳은 쪽: 이와 팔레트의 갈고리만 휘고 팔·꼬치·실은 안 늘어남"""
    root = (np.array(pol(RIM, 90 + LEAN)) + np.array(pol(RIM, 90 + LEAN + BACK))) / 2
    th = ZW1 - ZW0
    s = []
    for k in KS:
        p, _, v = lock_at(k)
        s.append(soft(pallet(k), tuple(p + v * 0.0), 3.5 * v, th))
    k_ = 1 / (soft(tooth(), (0.0, RC), root - np.array([0.0, RC]), th) + min(s))
    E = weight() * (R_S + 0.5) * 10.0 * DEG           # 떨어지는 각은 넉넉히 10도로
    F0 = weight() * (R_S + 0.5) / R
    f = lambda q: F0 + math.sqrt(F0 * F0 + 2 * q * E)                         # noqa: E731
    return f(k_), f(k_ / 4), k_, E


def bounce(mu, k, ia=1.0):
    """시간 흉내: 추·실·바퀴와 팔 하나. 이가 떨어져 비탈을 타고 팔을 들어 홈의 벽을 칠 때 팔이 튀어 오르는 길이 mm(홈의 깊이보다 작아야 안 놓침). k: 벽을 칠 때의 굳기 N/mm, ia: 팔의 관성을 늘린 배"""
    W0, rd, dt, D = weight(), R_S + 0.5, 5e-6, D0 * DEG * RC
    w, c = heavy("오른팔")
    Ia = ia * w / 9.81 * ((c[0] - CA["A"][0]) ** 2 + (c[1] - CA["A"][1]) ** 2 + 600.0) * 1e-6
    Iw, Ta, ks, ze = mass("바퀴") / 9.81 * (0.7 * R * 1e-3) ** 2, arm_turn("A"), 20.0, 0.15
    mc, mw, ma, ga = W0 / 9.81e3, Iw / (R * 1e-3) ** 2 * 1e-3, Ia / (R_T * 1e-3) ** 2 * 1e-3, Ta / R_T
    s, vs, h, vh, x, vx, q, peak, t, t1 = -9.0 * DEG * RC, 0.0, 0.0, 0.0, 0.0, 0.0, rd / R, 0.0, 0.0, None
    s0, st0, kr, c1 = s, W0 / ks, 2000.0, max(1 - 0.35 * mu, 0.5)
    while t < 0.3 and (t1 is None or t < t1 + 0.06):
        Tn = max(ks * (x - (s - s0) * q + st0) + 2 * ze * math.sqrt(ks * mc) * (vx - vs * q), 0.0)
        F = Tn * c1 * q - mu * 2.8 / R * (Tn * c1 + mass("바퀴")) * (1 if vs > 0 else -1 if vs < 0 else 0)
        A = -ga
        if -D - 1 < s < 1.0:
            pen = LIFT * (1 + min(s, 0.0) / D) - h
            if pen > 0:
                sl = LIFT / D if s < 0 else 0.0
                N = max(kr * pen + 0.4 * math.sqrt(kr * ma) * (sl * vs - vh), 0.0)
                fr = mu * N * math.tanh(vs / 2.0)
                F, A = F - N * sl - fr, A + N - fr * sl
        if s > 0 and h < LIFT + E_L:
            N = max(k * s + 2 * ze * math.sqrt(k * mw) * vs, 0.0)
            F, A, t1 = F - N, A - mu * N * math.tanh(vh / 2.0), t1 or t
        elif s > 0.5:
            return 99.0
        vs += F / mw * dt
        s += vs * dt
        vh += A / ma * dt
        h += vh * dt
        vx += (W0 - Tn) / mc * dt
        x += vx * dt
        if h < 0:
            h, vh = 0.0, max(vh, 0.0)
        if s > -0.5:
            peak = max(peak, h - LIFT)
        t += dt
    return peak if t1 is not None else 98.0


def lift():
    """되감는 실을 50 N 으로 당겨도 동전을 하나 더 넣은 추의 무게 중심이 바닥에 놓인 때보다 높이 오를 수 있는 가장 큰 길이. 추 통의 두 실 구멍을 잇는 선의 가운데가 덮개의 실 홈 입구까지 끌려 올라갈 때,
    통을 여러 쪽으로 기울여 보며 받침판·덮개·뒤판과 안 겹치는 가장 높은 자리를 입체로 찾음(거의 같은 높이 0.15 mm 안의 자세 가운데 무게 중심이 가장 높은 것)"""
    n, h = COINS + 1, 4.0                             # 동전 수, 통의 위 끝에서 실 구멍까지
    v, u = CUP_RO ** 2 * CUP_F, (CUP_RO ** 2 - CUP_RI ** 2) * (CUP_H - CUP_F)
    c = (mass("추 통") * (v * CUP_F / 2 + u * (CUP_H + CUP_F) / 2) / (v + u) + n * COIN_G * G9 * (CUP_F + n * COIN_T / 2)) / (mass("추 통") + n * COIN_G * G9)
    S0, lo = statics(), CUP_TOP - 12.0
    fix = (S0["받침판"] + S0["덮개"] + S0["뒤판"]) ^ mf.Manifold.cube((110, 110, 140)).translate((58, lo - 20.0, -30))
    cup = (K.prism(circ(CUP_RO, n=64), 0, CUP_H) - K.prism(circ(CUP_RI, n=64), CUP_F, 99)).translate((0, 0, h - CUP_H))
    out, q, top = [], 1.5, 0.0
    for dx, dz in ((0, 0), (q, 0), (-q, 0), (0, q), (0, -q)):                 # 실이 홈 속에서 쏠리는 자리
        for t in (0, 1, 2, 4, 8, 16, 30, 45, 60):
            for a in range(0, 360, 30) if t else (0,):
                d = np.array([math.sin(t * DEG) * math.cos(a * DEG), math.cos(t * DEG), math.sin(t * DEG) * math.sin(a * DEG)])
                e = np.cross([0.3, 0.2, 1.0], d)
                e /= np.linalg.norm(e)
                m = tf(cup, e, np.cross(d, e), d, (cup_x() + dx, 0.0, Z_CUP + dz))
                y = max(top - 0.15, WING[1] - 12)
                while y <= WING[1] + 8.0 and X.hit(m.translate((0, y, 0)), fix) <= 0.01:
                    y += 0.1
                    top = max(top, y - 0.1)
                    out.append((y - 0.1, y - 0.1 - (CUP_H - h - c) * math.cos(t * DEG) - K.BASE_TOP - c))
    return max(o[1] for o in out if o[0] > top - 0.2)


# ═════════════════ 손 힘 ═════════════════
Z_F = ZL0 - F_R                                       # 진자 축통이 받쳐지는 가장 앞


def tongue_load(mu, T=None):
    """팔 하나를 들어 이를 놓아줄 때 진자 꼬치가 받는 옆 힘 N: 팔의 무게, 팔 축의 마찰, 이가 홈의 벽을 누르며 비벼지는 힘. T: 바퀴 실의 당김(안 주면 추의 무게)"""
    N = (weight() if T is None else T) * (R_S + 0.5) / RC
    out = 0.0
    for k in KS:
        p, f, _ = lock_at(k)
        ld = [((N * f[0], N * f[1], 0.0), (p[0] - CO[k][0], p[1] - CO[k][1], (ZW0 + ZW1) / 2))]
        out = max(out, (arm_turn(k) + mu * (arm_drag(k, 0.3, ld) + N * (R_T + RT))) / (CH - PIN_Y))
    return out


def swing_contacts(way=1):
    """진자가 닿을 수 있는 자리 전체(진자 축이 원점)"""
    P = []
    for z, r in ((Z_R, RJ), (ZB, RJ), (ZH0, RJ), (Z_F, RJ)):
        P += [((r * math.cos(a), r * math.sin(a), z), (-math.cos(a), -math.sin(a), 0.0), J_CL) for a in np.radians(np.arange(0, 360, 22.5))]
    P += [((x, y, ZL0), (0, 0, 1), ZL0 - ZH1) for x, y in ((-LV_S, 0), (LV_S, 0), (0, LV_S), (-LV_K / 2, -LB), (LV_K / 2, -LB), (-LV_W2 / 2, -LT), (LV_W2 / 2, -LT), (0, -LEND))]
    P += [((RJ * math.cos(a), RJ * math.sin(a), Z_R), (0, 0, 1), Z_R) for a in np.radians((-20, -50, -90, -130, -160))]
    P += [(((EAR_R - 0.8) * math.cos(a), (EAR_R - 0.8) * math.sin(a), EAR_Z + EAR_T + 0.8), (0, 0, -1), 0.7) for a in np.radians((90 - EAR_A, 90, 90 + EAR_A))]
    return X.Contacts(P, load=((-way * 1.0, 0, 0), (0, -LT, ZT0)), turn=(0, 0, way))


def swing_rows():
    """(잠기는 마찰, 마찰마다의 손 힘): 진자 꼬치 끝에 1 N 짐, 팔 하나를 들어 이를 놓아주는 힘과 진자의 무게까지"""
    lock, need = {}, {}
    w = [((0, -mass(k), 0), (heavy(k)[1][0], heavy(k)[1][1] - (LB if k == "손잡이" else 0.0), heavy(k)[1][2])) for k in ("진자", "손잡이")]
    for way, nm in ((1, "오른쪽으로"), (-1, "왼쪽으로")):
        C, h = swing_contacts(way), X.pushes((0, -LB, ZK - 7.5), (0, -LB, ZK), (way, 0, 0))
        lock[f"진자를 {nm}"] = C.lock(h)
        need[f"진자를 {nm}"] = {m: C.need(m, h, [((-way * (1.0 + tongue_load(m)), 0, 0), (0, -LT, ZT0)), *w]) for m in X.MUS}
    return lock, need


# ═════════════════ 끼임 ═════════════════
CUP_TOP = WING[1] - CUP_H - 0.5                       # 되감는 실을 끝까지 당기면 추 통이 덮개의 도르래 집에 닿는 높이


def nip_bodies(e):
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    cup = unary_union([box(-CUP_RO, 0, CUP_RO, CUP_H), Polygon([(-CUP_RI, CUP_H - 5), (CUP_RI, CUP_H - 5), (0.5, CUP_H - 4 + LOOP), (-0.5, CUP_H - 4 + LOOP)])])
    return {"추 통": ("C", fat(cup), Z_CUP + CUP_RO), "덮개와 받침판": ("fix", fat(outline()), ZH1), "바닥판": ("fix", box(-120, -40, 120, K.BASE_TOP), 63.0), "진자": ("L", fat(lever_plan()), ZK)}


@lru_cache(None)
def nip():
    x = cup_x()
    paths = [X.Path("되감는 실을 당겨 추를 올렸다 내림", lambda t, e: {"C": (0.0, (x, t)), "L": (0.0, S), "손": (0.0, (500.0, t))}, lambda e: K.BASE_TOP + max(e, 0.0) + 0.1, lambda e: CUP_TOP - 2 * max(e, 0.0), "swing", hand=[("손", (0.0, 0.0))], same="실에 매달려 곧게 오르내림"),
             X.Path("진자를 흔듦", lambda t, e: {"C": (0.0, (x, 40.0)), "L": (t, S), "손": (0.0, (500.0, 0.0))}, -AMP_X, AMP_X, "swing", hand=[("L", (0.0, -LT))], same="멈춤에서 멈춤까지 축 둘레로 그냥 돎")]
    return X.Pinch(nip_bodies, paths, plays={"L": [(0, 0.3, 0), (0, -0.3, 0), (0, 0, 0.3), (0, 0, -0.3)], "C": [(0, 5.0, 0), (0, -5.0, 0)]},
                   no_play={"손": "손 자체(몸이 없음)"}, skip={frozenset(("진자", "덮개와 받침판")): "진자는 덮개의 평평한 앞면 앞 0.8 mm 를 나란히 스침. 앞면에 솟은 것이 없음"})


CAGE_H = 0.5


def cage(e=0.3, r=3.75):
    """살창 덮개 안에 손가락이 닿는가: 안 움직이는 것과 진자를 0.5 mm 칸으로 나누고, 다 눌린 가는 손가락 끝(지름 7.5 인 공)의 가운데가 밖에서 이어져 갈 수 있는 자리를 모두 찾음.
    돌려줌 (그 자리에서 반지름 5 손가락에 닿는 바퀴·팔·도르래의 칸 수, 덮개 안으로 들어온 가운데의 수, 밖에서 갈 수 있는 자리 수). 덮개는 창과 홈의 벽마다 e 넓게 뽑힌 것으로. 진자를 가운데와 두 끝에 세워 저마다"""
    lo, n = np.array([-82.0, 0.0, -1.0]), np.array([384, 408, 96])
    xs, ys, zs = (lo[i] + CAGE_H * (np.arange(n[i]) + 0.5) for i in range(3))
    XX, YY = np.meshgrid(xs, ys, indexing="ij")

    def vox(ms):
        V = np.zeros(n, bool)
        for m in ms:
            b = m.bounding_box()
            for k in np.nonzero((zs > b[2]) & (zs < b[5]))[0]:
                g = K.D.man_slice(m, float(zs[k]))
                if not g.is_empty:
                    V[:, :, k] |= shapely.contains_xy(g, XX, YY)      # 칸의 가운데가 살 속일 때만 막힌 것으로(틈을 좁게 보지 않게)
        return V

    def fat(V, r_):
        q = int(math.ceil(r_ / CAGE_H))
        g = np.arange(-q, q + 1) * CAGE_H
        B = (g[:, None, None] ** 2 + g[None, :, None] ** 2 + g[None, None, :] ** 2) <= r_ * r_
        sh, ax_ = [int(a + 2 * q + (a % 2)) for a in n], (0, 1, 2)
        F = np.fft.irfftn(np.fft.rfftn(V.astype(np.float32), sh, ax_) * np.fft.rfftn(B.astype(np.float32), sh, ax_), sh, ax_)
        return F[q:q + n[0], q:q + n[1], q:q + n[2]] > 0.5
    S0, tot = statics(), np.zeros(3, int)
    still = vox([*(S0[k] for k in S0 if k != "덮개"), hood_asm(e)])
    room = shapely.contains_xy(cavity(), XX, YY)[:, :, None] & (zs < ZH0)
    turning = vox([*(wheel_asm(a) for a in (0.0, 6.0, 12.0)), pulley_asm(0.0)])
    for s in (0.0, 0.25, 0.75):                       # 가운데, 오른쪽 끝, 왼쪽 끝
        q = movers(s)
        free = ~fat(still | vox([q["진자"], q["진자 꼬치"], q["손잡이"]]), r)
        at = np.zeros(n, bool)
        at[0], at[-1], at[:, -1], at[:, :, -1] = True, True, True, True
        at &= free
        was = -1
        while at.sum() != was:
            was = at.sum()
            for i in range(3):
                for d in (1, -1):
                    P, Q = np.moveaxis(at, i, 0)[::d], np.moveaxis(free, i, 0)[::d]
                    for k in range(1, len(P)):
                        P[k] |= P[k - 1] & Q[k]
        mv = turning | vox([q["오른팔"], q["왼팔"]])
        tot += np.array([(mv & fat(at, 5.0)).sum(), (at & room).sum(), at.sum()])
    return tuple(int(v) for v in tot)


def openings():
    """덮개의 트인 데를 입체에서 바로 잼: (앞판을 0.5 mm 마다 자른 단면에서 진자 축통 구멍을 뺀 구멍들의 가장 큰 내접원 지름을 가장 좁은 단면에서, 벽에서 실이 나오는 홈의 폭의 최대, 진자가 축통 구멍을 못 가리는 넓이)"""
    m, best = hood_asm(), 99.0
    for z in np.arange(ZH0 + 0.05, ZH1, 0.5):
        g = outline().difference(K.D.man_slice(m, float(z)).buffer(0.001))
        best = min(best, max(2 * shapely.maximum_inscribed_circle(q.simplify(0.002), 0.005).length + 0.02 for q in getattr(g, "geoms", [g]) if q.area > 0.5 and not q.contains(Point(*S))))
    side, x = 0.0, cup_x()
    for z in np.arange(ZB + 0.25, ZH0, 0.5):
        g = K.D.man_slice(m, float(z))
        for c in (LineString([(1.0 - XO, YB + 5), (1.0 - XO, YT - 5)]), LineString([(XO + 5.0, WING[1] + 1.0), (WING[2] - 1.0, WING[1] + 1.0)])):
            c = c.difference(g)
            side = max([side, *(q.length for q in getattr(c, "geoms", [c]))])
    bare = max(key_hole().buffer(0.3).difference(rot(lever_plan(), t)).area for t in np.linspace(-AMP_X, AMP_X, 13))
    return best, side, bare


# ═════════════════ 부러지지 않는가 ═════════════════
H50 = X.HOLD
SIDE = Z_F - Z_R                                      # 축통의 두 받침 사이
M_TIP = H50 * math.hypot(LEND, ZL1 - Z_F, LV_W2 / 2)     # 진자의 맨 아래 끝(옆 모서리)을 앞으로, 가장 나쁘게 비스듬히 당길 때 축통 뿌리의 굽힘(두 축 둘레를 합침)
TOOTH = H50 * (R_S + 0.5) / RC                        # 추나 되감는 실을 50 N 으로 당길 때 이 하나가 받는 힘


def hub_gain(lo, hi):
    """축통의 층 단면(가는 틈, 벽 4겹 밖의 무른 속)을 입체에서 잘라, 앞으로 당기는 굽힘의 응력이 속까지 찬 단면의 몇 배인가: 높이 lo~hi 에서 가장 큰 값"""
    m, best = lever_make(), 1.0
    q = np.arange(-RJ - F_R, RJ + F_R, 0.05) + 0.025
    x, y = np.meshgrid(q, q)
    for z in np.arange(lo, hi, 0.3):
        g = K.D.man_slice(m, float(z))
        full = unary_union([Polygon(v.exterior) for v in getattr(g, "geoms", [g])]).intersection(circ(RJ + F_R))
        g = g.intersection(full)
        E = np.where(shapely.contains_xy(g, x, y), np.where(shapely.contains_xy(g.buffer(-X.WALL), x, y), X.SOFT, 1.0), 0.0)
        best = max(best, float((shapely.contains_xy(full, x, y) * y * y).sum() / (E * y * y).sum()))
    return best


def fe_hub():
    """진자 축통(층 사이): 진자의 맨 아래 끝을 앞으로 당길 때. 굽힘은 덮개 구멍의 앞 모서리까지 그대로이고 거기서 뒤 받침까지 곧게 줄어듦. 축통 속과 막대 위 끝(축에서 위아래로)은 가는 틈이 벽을 촘촘히 내어 꽉 참"""
    f, a = F_R, np.linspace(0, math.pi / 2, 9)
    u0 = ZL1 - ZL0
    prof = [(RJ + f * (1 - math.sin(t)), u0 + f * (1 - math.cos(t))) for t in a] + [(RJ, ZL1 - Z_R)]
    M = lambda u: M_TIP * np.clip((ZL1 - np.asarray(u, float) - Z_R) / SIDE, 0.0, 1.0)      # noqa: E731
    r = X.post_fe(prof, [], u0, 0.0, M, {"뿌리": (u0, u0 + 6.0), "축통": (u0 + 6.0, ZL1 - Z_R - 2.0)}, pull=H50, zone=[(0.0, LV_S, 2.0, u0 + f), (0.0, RJ, u0, ZL1 - Z_R)])
    out = []
    for nm, lo, hi in (("뿌리", ZL1 - u0 - 6.0, ZL0), ("축통", Z_R + 2.0, ZL1 - u0 - 6.0)):      # 유한 요소는 속까지 찬 기둥이라, 틈과 무른 속이 빼는 몫을 실제 단면으로 곱함
        v, k = r[nm], hub_gain(lo, hi)
        s = v["s"] * k
        out.append({**v, "s": s, "ok": v["conv"] and s <= X.LIM_X, "text": f"{s:.2f}(속까지 찬 축통 {v['text']}, 가는 틈과 무른 속이 뺀 몫 {k:.2f}배)"})
    return tuple(out)


def bar_plan():
    return big(lever_plan().difference(circ(SPG / 2 + SPG_CL, (0, -LB), 64)).difference(circ(K.FIT_D / 2, (0, -LT), 64)))


def fe_bar(k):
    """진자 막대: 0 맨 아래 끝을 앞으로 당길 때(판 셈), 1 손잡이를 옆으로 밀 때(평면, 꼬치가 홈 끝에 막힘), 2 진자 꼬치 구멍 둘레(맨 아래 끝을 옆으로 밀 때 꼬치가 비스듬히 버티며 앞쪽 반 두께를 누름)"""
    t = ZL1 - ZL0
    if k == 0:
        cut = lambda g: big(g.intersection(box(-60, -300, 60, -RJ - F_R + 1.0)))      # noqa: E731
        g, y = cut(lever_plan()), -RJ - F_R + 1.0
        return packed(XP.plate_fe(g, [circ(SPG / 2 + SPG_CL, (0, -LB), 48)], t, [("고정", LineString([(-40, y), (40, y)]).intersection(g))], [((0.0, -LT), H50 * LEND / LT, 10.0)], ban=[box(-60, y - 1.5, 60, 0)]))
    if k == 1:
        return packed(X.plane_fe(bar_plan(), [("edge", (SPG / 2 + SPG_CL, -LB), (H50, 0.0), 4.0), ("bore", (0.0, -LT), (0.0 - H50 * LB / LT, 0.0), K.FIT_D / 2)], [(circ(RJ), 1, 1)], t, near=1.5))
    F = H50 * LEND / LT
    M = F * (ZL0 - ZH1 + 2.0 + t / 2)
    g = big(bar_plan().intersection(box(-30, -LEND - 1, 30, -LT + 13.0)))
    return X.plane_fe(g, [("bore", (0.0, -LT), (F / 2 + M / (2 * t / 3), 0.0), K.FIT_D / 2)], [(box(-30, -LT + 11.0, 30, -LT + 14.0), 1, 1)], t / 2, near=1.5, cells=1500)


def fe_tooth():
    """바퀴의 이 하나(살 사이의 가장 약한 데): 떨어져 칠 때(1.5배). 추나 되감는 실을 당기는 힘은 이보다 약하고 쪽만 다름"""
    g = rot(wheel_plan(), 9.0)                        # 살 사이의 가운데(45도 곁)에 이가 오게
    a = min((90 + 9 + PIT * j for j in range(-5, 5)), key=lambda q: abs(q - 45.0))
    wedge = Polygon([(0, 0), *(pol(120.0, q) for q in np.linspace(a - 27, a + 27, 21))])
    g = big(g.intersection(wedge).difference(circ(30.0)))
    ends = [(LineString([pol(30.0, q), pol(RIM, q)]).buffer(1.0), 1, 1) for q in (a - 26.5, a + 26.5)]
    t = np.array(pol(1.0, a + 90))
    f = max(TOOTH, 1.5 * knock()[0]) * t
    return X.plane_fe(g, [("edge", pol(RC, a - 0.9 / RC / DEG), tuple(f), 0.9)], ends, ZW1 - ZW0, near=2.0, cells=2500)


def fe_pallet(k):
    """팔레트의 홈 벽과 갈고리: 이가 떨어져 칠 때(1.5배. 추나 실을 50 N 으로 당길 때보다 셈)"""
    p, f, _ = lock_at(k)
    c = pol(RC, TH[k])
    g = big(arm_plan(k).intersection(circ(20.0, c)))
    far = arm_plan(k).intersection(circ(20.5, c).difference(circ(17.5, c)))
    F = max(1.5 * knock()[0], TOOTH)
    return X.plane_fe(g, [("edge", tuple(p), tuple(F * f), 1.0)], [(far, 1, 1)], ZW1 - ZW0, near=1.5, cells=2000)


def fe_rod(k):
    """팔과 긴 막대: 이가 50 N 으로 당겨져 홈 벽을 누르는 채 진자가 핀을 밀어 팔을 들 때(마찰 0.77)"""
    F = tongue_load(0.77, H50)
    g = arm_plan(k).difference(circ(K.TURN_D / 2, CO[k], 64))
    thin, deep = low_part(), unary_union([circ(HUB, CO[k]), pallet(k).buffer(3.0)])
    shapely.prepare(thin)
    shapely.prepare(deep)
    at = lambda q, x, y: shapely.contains_xy(q, np.asarray(x, float), np.asarray(y, float))      # noqa: E731
    th = lambda x, y: np.where(at(deep, x, y), ZA1 - ZA0, np.where(at(thin, x, y) | (np.asarray(y) < 0), ZA1 - ZR0, ZA1 - ZA_B))      # noqa: E731
    s = SG[k]
    return X.plane_fe(g, [("edge", (s * (PIN_X - PIN_R), PIN_Y), (s * F, 0.0), 1.5)], [(circ(HUB - 0.5, CO[k]), 1, 1)], th, near=1.0, cells=2500)


def fe_ring(k):
    """진자의 맨 아래 끝을 앞으로 당길 때 축통이 0 덮개 앞판의 구멍을 위로, 1 받침판의 구멍을 아래로 미는 힘을 구멍 둘레가 버팀"""
    F = M_TIP / SIDE
    cut = box(-32, S[1] - 34.0, 32, 260)
    if k == 0:
        g = big(outline().difference(shift(key_hole(), S)).difference(unary_union([circ(K.FIT_D / 2, CA[q], 64) for q in KS])).intersection(cut))
        return X.plane_fe(g, [("bore", S, (0.0, F), RJ + J_CL)], [(box(-60, S[1] - 36.0, 60, S[1] - 31.0), 1, 1)], ZH1 - F_R - ZH0, near=1.5, cells=2000)
    g = big(outline().difference(circ(RJ + J_CL, S)).difference(unary_union([circ(K.FIT_D / 2, CA[q], 64) for q in KS])).intersection(cut))
    return X.plane_fe(g, [("bore", S, (0.0, 0.0 - F), RJ + J_CL)], [(box(-60, S[1] - 36.0, 60, S[1] - 31.0), 1, 1)], ZB, near=1.5, cells=2000)


def face_args():
    """덮개 앞판의 윤곽, 창들, 두께, 받침(벽과 한 몸인 자리: 벽 안쪽 선을 앞뒤로만 붙듦)"""
    holes = [*slits(), shift(tongue_slot(), S), shift(key_hole(), S)] + [circ(K.FIT_D / 2, c, 48) for c in (W, *pegs_all())]
    wall = LineString(cavity().exterior.coords).intersection(outline().buffer(-0.2))
    return outline(), holes, ZH1 - ZH0, [("받침", q) for q in getattr(wall, "geoms", [wall]) if q.length > 1]


def face_poke():
    """살창을 손끝으로 50 N 누를 때(덮개가 거울 꼴이 아니라 온 판으로)"""
    return XP.worst_poke(*face_args(), zone=cavity().buffer(-1.0))


def ear_lip():
    """진자를 앞으로 당겨 귀가 앞판 구멍 둘레의 턱을 안에서 밀 때. 턱은 앞뒤가 모두 45도로 깎여 구멍 쪽으로 얇아지므로 여러 단면에서 세어 가장 큰 응력.
    (앞판 전체의 굽힘은 살창을 손끝으로 50 N 누르는 fe 가 구멍 둘레까지 봄)"""
    r, z = RJ + J_CL, EAR_Z + EAR_T + 0.7
    w, out = 2 * RJ * math.sin(EAR_A * DEG), []
    for x in np.linspace(0.3, EAR_R + 0.5 - r, 9):    # 구멍의 가장자리에서 바깥으로 x 간 단면
        t = min(ZH1, ZH1 - F_R + 0.8 + x) - (z + EAR_R + 0.5 - r - x)
        out.append(1.5 * H50 * x / X.slab(w, t) + H50 / (w * t))
    return max(out)


def stress_rows():
    d, out = K.SKEWER_D, []
    kn = 1.5 * knock()[0]
    sq = circ(SPG / 2)
    out.append(("손잡이의 촉 뿌리", X.KT_ROOT * H50 * (ZK - ZL1) / X.zmod_worst(X.shell(sq)) + H50 / sq.area, X.LIM_X))
    holed = sq.difference(box(-20, -K.FIT_D / 2, 20, K.FIT_D / 2))
    dep = (ZQ - ZL0 - 0.4) / (ZL1 - ZL0 - 0.4)        # 촉이 진자 구멍의 앞 모서리와 뒤 끝에서 버티므로 굽힘은 뒤로 갈수록 곧게 줄어듦
    out.append(("촉의 꼬치 구멍 가장자리(옆으로 밀며 앞으로 당길 때, 가장 나쁜 비스듬한 각)", X.KT_HOLE * H50 * math.hypot((ZK - ZL1) * dep / X.zmod_worst(X.shell(holed)), 1 / X.shell(holed).area), X.LIM_X))
    out.append(("촉의 꼬치 구멍 뒤 살(손잡이를 당길 때)", 1.5 * H50 * K.FIT_D / 8 / X.slab(SPG, ZQ - ZL0 - 0.4 - K.FIT_D / math.sqrt(2)), X.LIM_P))
    side = (LV_K - SPG) / 2 - SPG_CL
    out.append(("손잡이 꼬치(손잡이를 당길 때)", X.skewer(H50, SPG + 4.0, d, "고르게"), X.LIM_SK))
    out.append(("손잡이 자리의 꼬치 구멍 앞 살(손잡이를 당길 때)", 1.5 * (H50 / 2) * K.FIT_D / 8 / X.slab(side - 2, ZL1 - ZQ - K.FIT_D / math.sqrt(2)), X.LIM_P))
    F = H50 * LEND / LT
    out.append(("진자 꼬치(진자의 맨 아래 끝을 옆으로 밀어 홈 끝에 막힐 때)", X.skewer(F, ZL0 - ZH1 + 2.0 + 2.0, d, "외팔"), X.LIM_SK))
    out.append(("진자의 귀(앞으로 당길 때)", 1.5 * H50 * (EAR_R - RJ) / X.slab(2 * RJ * math.sin(EAR_A * DEG), EAR_T + EAR_R - RJ), X.LIM_P))
    out.append(("덮개 구멍의 턱(진자의 귀가 안에서 밀 때)", ear_lip(), X.LIM_X))
    out.append(("바퀴 꼬치(실을 당길 때)", X.skewer(H50 + max(TOOTH, kn), ZW1 + 0.5 - ZP + 1.0, d, "두 끝"), X.LIM_SK))
    ring = circ(4.8).difference(circ(K.FIT_D / 2))    # 바퀴 꼬치를 앞에서 받치는 덮개 안쪽의 턱: 한쪽 받침이 힘을 다 받는 것으로
    out.append(("덮개 안쪽의 바퀴 꼬치 받침 턱(실을 당길 때)", X.KT_ROOT * (H50 + max(TOOTH, kn)) * (ZH0 - ZW1 - 0.5) / X.zmod_worst(ring), X.LIM_X))
    out.append(("팔 꼬치(이가 떨어져 치고 실도 당길 때)", X.skewer(max(kn, TOOTH) + tongue_load(0.77, H50), ZA1 - ZA0 + 2.0, d, "두 끝"), X.LIM_SK))
    p, q = thread_dir()
    e = (p - q) / np.hypot(*(p - q))
    out.append(("도르래 꼬치(추를 당길 때 두 실이 함께)", X.skewer(H50 * math.hypot(e[0], e[1] - 1.0), PL_T + 2.0, d, "고르게"), X.LIM_SK))
    out.append(("핀 P·Q(긴 막대 뒤로 뻗은 끝을 진자 꼬치가 밀 때)", X.post_stress(tongue_load(0.77, H50) * (ZR0 - ZT0), PIN_R), X.LIM_X))
    E = max(arm_turn(k) for k in KS) * AMP_X * DEG
    fall = math.sqrt(2 * 600.0 * E) * 1.5             # 들린 팔을 놓아 받침 기둥에 떨어질 때(굳기 1 mm 에 600 N)
    out.append(("추 밑의 받침 기둥(들린 팔이 떨어질 때 1.5배)", X.post_stress(fall * (POST_Z - ZB), POST_R), X.LIM_X))
    out.append(("감개의 턱(비스듬히 당긴 실이 밀 때, 실 폭의 네 배만 버팀)", 1.5 * 0.2 * H50 * (R_FL - R_S) / X.slab(4.0, 1.0 + R_FL - R_S), X.LIM_X))
    out.append(("도르래의 턱(비스듬히 당긴 실이 밀 때)", 1.5 * 0.2 * H50 * (RP_F - RP) / X.slab(4.0, 1.0 + R_FL - R_S), X.LIM_X))
    out.append(("추 통의 실 구멍 위 살", 1.5 * (H50 / 2) / (2 * (CUP_RO - CUP_RI) * (4.0 - 1.3 * math.sqrt(2))), X.LIM_X))
    return out


def pull():
    """받침 꼬치가 뽑히는 힘"""
    q = lambda a, x, y: (S[0] + x * math.cos(a * DEG) - y * math.sin(a * DEG), S[1] + x * math.sin(a * DEG) + y * math.cos(a * DEG))      # noqa: E731
    lev = [(*q(a, x, y), z) for a in (-AMP_X, 0, AMP_X) for x, y, z in ((0, -LEND, ZL1), (KR, -LB, ZK), (-KR, -LB, ZK), (0, -LB - KR, ZK), (0, LV_S, ZL1))]
    return X.anchor_pull(outline().intersection(box(*K.BOARD_X[:1], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), pegs_all(), {"진자 끝": lev, "덮개의 가장자리": [(x, y, ZH1) for x in (-XO, XO) for y in (YB, 94, YT)] + [(0, S[1] + S_DOME, ZH1), (WING[2], WING[1], ZH1), (WING[2], WING[3], ZH1)]})


# ═════════════════ 입체로 보는 것 ═════════════════
def finger():
    S0 = {k: statics()[k] for k in ("뒤판", "바닥판", "받침판", "덮개")}
    best = (40.0, "")
    for a in (-AMP_X, 0.0, AMP_X):
        for y in (CUP_Y, CUP_Y / 2, K.BASE_TOP):
            best = min(best, X.finger_gap(pol(LB, -90 + a, S), KR, ZK, {**S0, "추 통": cup_asm(y)}))
    return best


def over():
    S0 = {k: m for k, m in statics().items() if k != "바닥판"}
    a = X.overlap(S0, movers, [i / 24 for i in range(25)] + [N_TOOTH / 2, N_TOOTH - 0.2])
    b = X.overlap({"바닥판": statics()["바닥판"]}, lambda s: {**movers(s), "받침판": S0["받침판"], "덮개": S0["덮개"]}, [0.0, 0.25, 0.5, 0.75, N_TOOTH])
    return a, b


def limits():
    """(진자 꼬치가 덮개 홈의 끝에 닿는 각, 0.4도 더 갔을 때 막힌 부피) 두 쪽"""
    out = []
    for s in (1, -1):
        t = next((float(a) for a in np.arange(AMP - 1.0, AMP_X, 0.05) if X.hit(tongue_asm(s * a), statics()["덮개"]) > 1e-2), 99.0)
        out.append((t, X.hit(tongue_asm(s * (t + 0.4)), statics()["덮개"])))
    return out


def room():
    """두 팔을 6.6도까지 들었을 때 덮개 벽까지의 가장 좁은 틈, 바퀴 앞을 지나는 긴 막대와 덮개의 바퀴 받침 사이의 틈, 진자 축통과 두 팔의 통 사이의 틈, 두 팔끼리의 틈"""
    g, q = cavity().boundary, [[shift(rot(arm_plan(k), SG[k] * b, CO[k]), W) for b in (0.0, 2.0, 4.0, 6.6)] for k in KS]
    return (min(g.distance(a) for z in q for a in z), min(circ(4.8, W).distance(a) for z in q for a in z), min(circ(RJ, S).distance(a) for z in q for a in z), q[0][0].distance(q[1][0]))


def stops():
    """안 빠짐: (처음 닿는 거리, 0.4 mm 더 갔을 때 막힌 부피)"""
    S0, M, f, up, dn = statics(), movers(0.0), X.first_stop, (0, 0, 1), (0, 0, -1)
    out = {}
    for nm in ("바퀴", "오른팔", "왼팔", "도르래"):
        out[f"{nm} 앞으로"], out[f"{nm} 뒤로"] = f(M[nm], [S0["덮개"]], up), f(M[nm], [S0["받침판"]], dn)
    return {**out, "진자 앞으로": f(M["진자"], [S0["덮개"]], up), "진자 뒤로": f(M["진자"], [S0["덮개"], S0["뒤판"]], dn), "손잡이 앞으로": f(M["손잡이"], [M["손잡이 꼬치"]], up), "덮개 위로": f(S0["덮개"], [S0[f"꼬치 {h}"] for h in H_B], (0, 1, 0))}


def wrong():
    """틀리게 끼울 때 막히는 부피(돌려 가며 여러 자세로 넣어 보아 가장 덜 막히는 것)"""
    S0, out = statics(), {}
    flip = lambda m, c, z: m.translate((-c[0], -c[1], 0)).rotate((0, 180, 0)).translate((*c, z))      # noqa: E731
    turn = lambda m, c, a: m.translate((-c[0], -c[1], 0)).rotate((0, 0, a)).translate((*c, 0))       # noqa: E731
    fix = lambda m, no="": X.hit(m, S0["받침판"]) + X.hit(m, S0["덮개"]) + (0.0 if no else X.hit(m, wheel_asm(0.0)))                                     # noqa: E731
    w = flip(wheel_asm(0.0), W, ZD0 + ZW1)
    out["바퀴를 뒤집어"] = min(fix(turn(w, W, a), "바퀴") for a in range(0, 360, 15))
    for k, nm in (("A", "오른팔"), ("B", "왼팔")):
        o = CA["B" if k == "A" else "A"]
        m = arm_asm(k, 0.02)
        out[f"{nm}을 뒤집어 제자리에"] = min(fix(turn(flip(m, CA[k], ZA0 + ZA1), CA[k], a)) for a in range(0, 360, 5))
        out[f"{nm}을 뒤집어 반대쪽에"] = min(fix(turn(flip(m, CA[k], ZA0 + ZA1).translate((o[0] - CA[k][0], 0, 0)), o, a)) for a in range(0, 360, 5))
        out[f"{nm}을 그대로 반대쪽에"] = min(fix(turn(m.translate((o[0] - CA[k][0], 0, 0)), o, a)) for a in range(0, 360, 5))
    lev = lever_make().translate((*S, 0))
    out["진자를 거꾸로 세우지 않고"] = min(X.hit(turn(lev, S, a).translate((0, 0, 5.0)), S0["덮개"]) for a in range(-160, 161, 20))
    y = (YB + YT) / 2
    hood = S0["덮개"].translate((0, -y, 0)).rotate((0, 0, 180)).translate((0, y, 0))
    out["덮개를 위아래로 뒤집어"] = sum(X.hit(hood, S0[k]) for k in S0 if "꼬치" in k)
    return out


def order():
    """조립 순서대로 끼울 때의 겹침"""
    S0, M, z = statics(), movers(0.0), (0, 0, 1)
    one = [("받침판", S0["받침판"], z, 40.0)] + [(k, S0[k], z, 40.0) for k in S0 if "꼬치" in k]
    one += [("바퀴", M["바퀴"], z, 40.0), ("도르래", M["도르래"], z, 40.0), ("오른팔", M["오른팔"], z, 40.0), ("왼팔", M["왼팔"], z, 40.0), ("덮개", S0["덮개"], z, 60.0)]
    out = X.assembly([S0["뒤판"]], one)
    now = [S0["뒤판"], *(S0[k] for k in S0 if "꼬치" in k), S0["받침판"], S0["덮개"], M["바퀴"], M["도르래"], M["오른팔"], M["왼팔"]]
    lev = lambda a: swing(lever_make(), a)                                    # noqa: E731
    out.append(("거꾸로 세운 진자", X.slide_in(lev(180), now, z, 45.0)))
    out.append(("진자를 아래로 돌림", max(X.hit(lev(a), m) for a in range(0, 181, 6) for m in now)))
    now.append(M["진자"])
    return out + X.assembly(now, [("진자 꼬치", M["진자 꼬치"], z, 40.0), ("손잡이", M["손잡이"], z, 30.0), ("손잡이 꼬치", M["손잡이 꼬치"], (1, 0, 0), 60.0), ("추 통", M["추 통"], z, 40.0)])


def seen():
    """원본에서 보이는 일하는 면이 살창 사이로 보이는 몫"""
    def grid(g, d=0.8):
        b = g.buffer(-0.2)
        return [(x, y) for x in np.arange(b.bounds[0], b.bounds[2], d) for y in np.arange(b.bounds[1], b.bounds[3], d) if b.contains(Point(x, y))]

    def arm_pts(k, dots, s):
        q = state(s)[2 if k == "A" else 3]
        return [np.array([*(turn_pt(p, SG[k] * q, CO[k]) + np.array(W)), ZA1 + 0.05]) for p in dots]

    def bite(k):
        dots = grid(pallet(k).intersection(circ(9.0, pol(RC, TH[k]))))       # 이가 걸리는 홈과 비탈

        def f(s):
            P, phi = arm_pts(k, dots, s), state(s)[1]
            for j in range(NT):
                a = (90 + phi + PIT * j) % 360
                if abs(a - TH[k]) < PIT / 2:
                    P += [np.array([*pol(r, a, W), ZW1 + 0.05]) for r in np.arange(RIM, R - 0.3, 1.0)]
            return P
        return f

    def pin(k):
        dots = grid(circ(PIN_R, (SG[k] * PIN_X, PIN_Y)), 1.0)
        return lambda s: arm_pts(k, dots, s)

    def bob(s):
        out = []
        for k in KS:
            c = (CO[k][0] + SG[k] * WT[0], CO[k][1] + WT[1])
            out += arm_pts(k, grid(circ(WT_R, c), 1.6), s)
        return out

    def teeth_(s):
        return [np.array([*pol(r, 90 + state(s)[1] + PIT * j, W), ZW1 + 0.05]) for j in range(NT) for r in (46.0, 48.0, 50.0, 51.5)]

    def rod(s):
        psi = state(s)[0]
        return [np.array([*pol(r, -90 + psi + d, S), ZL1 + 0.05]) for r in (30.0, 50.0, 70.0, 90.0, 130.0, 145.0) for d in (-2, 0, 2)]
    al = lambda s: [m for k, m in {**statics(), **movers(s)}.items() if k not in ("뒤판", "바닥판")]      # noqa: E731
    return X.seen({"오른쪽 팔레트가 이를 무는 자리": bite("A"), "왼쪽 팔레트가 이를 무는 자리": bite("B"), "바퀴의 이": teeth_, "오른팔의 핀": pin("A"), "왼팔의 핀": pin("B"), "두 팔의 둥근 추": bob, "흔들리는 진자": rod}, al, [i / 16 for i in range(16)], EYE)


# ═════════════════ 부품·꼬치 표 ═════════════════
PARTS = [
    dict(file="309-base.stl", label="받침판(추를 받치는 기둥 둘과 한 몸)", count=1, make=lambda: clean(flat_make(base_asm())), pose="넓은 면을 바닥에 놓고 두 기둥이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="309-hood.stl", label="살창 덮개", count=1, make=lambda: face_down(hood_asm()), pose="살창이 있는 앞면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="309-wheel.stl", label="탈진 바퀴(실이 감기는 통과 한 몸)", count=1, make=lambda: face_down(wheel_make()), pose="이가 있는 넓은 면을 바닥에 놓고 통이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="309-arm-right.stl", label="오른팔(팔레트, 둥근 추, 긴 막대가 한 몸)", count=1, make=lambda: face_down(arm_raw("A")), pose="긴 막대의 평평한 면을 바닥에 놓고 핀이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="309-arm-left.stl", label="왼팔(팔레트, 둥근 추, 긴 막대가 한 몸)", count=1, make=lambda: face_down(arm_raw("B")), pose="긴 막대의 평평한 면을 바닥에 놓고 핀이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="309-lever.stl", label="진자(굵은 축과 한 몸)", count=1, make=lambda: face_down(lever_make()), pose="막대의 앞면을 바닥에 놓고 굵은 축이 위로 서게 뽑아요(서포트 없이). 막대 뒷면과 축 속의 가는 틈은 진자를 튼튼하게 하려고 일부러 낸 것이에요"),
    dict(file="309-knob.stl", label="손잡이", count=1, make=lambda: face_down(knob_make()), pose="둥근 손잡이 쪽을 바닥에 놓고 가는 쪽이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="309-pulley.stl", label="도르래(홈이 두 줄)", count=1, make=pulley_make, pose="평평한 면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="309-cup.stl", label="추 통", count=1, make=lambda: clean(cup_make()), pose="막힌 쪽을 바닥에 놓고 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_B, count=len(H_B), use="받침 꼬치(받침판과 덮개를 뒤판에 붙들어요)", at=list(H_B)),
    dict(len=SK_C, count=3, use="두 팔과 도르래의 꼬치(두 팔과 도르래가 이 둘레로 돌아요)", at=[H_C["B"], H_C["A"], H_P]),
    dict(len=SK_T, count=2, use="진자 꼬치와 손잡이 꼬치(하나는 두 팔의 핀을 밀고, 하나는 손잡이를 묶어요)", at=["진자 아래 구멍", "진자 옆 구멍"]),
    dict(len=SK_W, count=1, use="바퀴 꼬치(탈진 바퀴가 이 둘레로 돌아요)", at=["받침판 가운데 구멍"]),
]
RINGS = {2: 0, 4: 0}
STR1, STR2, STR3 = 35, 35, 30                         # 바퀴와 도르래를 잇는 실, 추의 실, 되감는 실의 길이 cm(매듭 몫까지 넉넉히)
BUY = [("면실(굵기 1 mm 안팎. 미끄러운 나일론 실은 피해요)", f"{STR1} cm 2줄과 {STR3} cm 1줄"), ("추: 100원 동전", f"{COINS}개")]


# ═════════════════ 학생 글 ═════════════════
def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{L} mm {c}개" for L, c in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()
H1, H2 = list(H_B), [H_C["B"], H_C["A"], H_P]

GUIDE = dict(
    principle="바퀴 위에 팔이 두 개 있어요. 팔 끝에는 팔레트가 있어요. 팔레트는 바퀴의 이를 붙잡는 갈고리예요. 추가 바퀴를 돌리면 이가 팔레트를 조금 들어 올리고 홈에 걸려 멈춰요. "
              "진자가 오른쪽으로 가면 오른팔의 핀을 밀어 오른팔을 더 들어요. 그러면 이가 홈에서 빠지고 바퀴가 조금 돌아요. 이번에는 다른 이가 왼쪽 팔레트를 들어 올리고 걸려요. "
              "진자가 돌아올 때 오른팔은 진자에 기대어 함께 내려와요. 오른팔은 들어 올려진 데보다 더 낮은 데까지 내려오면서 제 무게로 진자를 밀어 줘요. 왼쪽에서도 똑같은 일이 일어나요. "
              "그래서 바퀴는 진자를 바로 밀지 않아요. 바퀴는 팔을 들어 올리기만 하고, 진자를 미는 것은 늘 같은 팔의 무게예요. 이렇게 무게로 진자를 미는 장치를 중력 탈진기라고 해요. 진자가 한 번 갔다 오면 바퀴는 이 하나만큼 돌아요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 면실은 {STR1} cm 2줄과 {STR3} cm 1줄로 잘라요.",
        f"받침판을 뒤판 앞면에 대요. 넓게 튀어나온 쪽이 오른쪽에 오게 해요. {SK_B} mm 꼬치 {len(H1)}개를 받침판 구멍을 지나 {', '.join(H1)} 구멍에 꽂아요. 꼬치 끝이 뒤판 뒷면과 나란해질 때까지 밀어요. {SK_C} mm 꼬치 3개는 {', '.join(H2)} 구멍에 똑같이 꽂아요.",
        f"탈진 바퀴의 통에는 작은 홈이 두 개 있어요. 실 끝에 매듭을 짓고 홈마다 실을 하나씩 끼워요. 하나는 {STR1} cm 실이고 하나는 {STR3} cm 실이에요. 긴 실은 앞에서 볼 때 시곗바늘이 도는 쪽으로 통에 한 바퀴 반 감아요. 짧은 실은 감지 않아요. 받침판 가운데 구멍에 {SK_W} mm 꼬치 1개를 꽂고 바퀴를 끼워요. 통이 뒤로 가게 해요.",
        f"도르래의 홈마다 실을 하나씩 매듭으로 걸어요. 뒤쪽 홈에는 바퀴에서 온 긴 실의 끝을, 앞쪽 홈에는 남은 {STR1} cm 실의 끝을 걸어요. 앞쪽 실은 시곗바늘이 도는 쪽으로 한 바퀴 반 감아 오른쪽 아래로 늘어뜨려요. 도르래를 {H_P} 꼬치에 끼워요. 바퀴에서 온 실은 도르래의 위쪽에 닿게 해요.",
        f"왼팔을 {H_C['B']} 꼬치에, 오른팔을 {H_C['A']} 꼬치에 끼워요. 둥근 추가 바깥쪽에 오고 핀이 뒤를 보게 해요. 팔을 손으로 살짝 들었다 놓아 봐요. 스르르 내려와 기둥에 얹히면 잘된 거예요. 짧은 실은 왼쪽 위로 빼요.",
        "덮개의 구멍을 꼬치들에 맞춰 끝까지 밀어 끼워요. 짧은 실은 덮개 왼쪽의 홈으로, 추의 실은 오른쪽 아래의 홈으로 나오게 해요. 덮개가 받침판에 딱 붙으면 잘된 거예요.",
        f"진자를 거꾸로 세워 긴 쪽이 위로 가게 해요. 굵은 축을 덮개 위쪽의 큰 구멍에 끝까지 밀어 넣고, 반 바퀴 돌려 긴 쪽이 아래로 오게 해요. 이제 진자가 앞으로 빠지지 않아요. 진자를 곧게 세우고 맨 아래 구멍에 {SK_T} mm 꼬치 1개를 끝까지 밀어 넣어요. 꼬치가 두 팔의 핀 사이로 들어가요. 손잡이를 큰 구멍에 끼우고 진자 옆 구멍에 {SK_K} mm 꼬치 1개를 꽂아 묶어요.",
        f"추 통에 100원 동전 {COINS}개를 넣어요. 추의 실을 추 통의 두 구멍에 꿰어 묶어요. 추 통이 덮개 바로 아래에 매달리게 길이를 맞춰요. 짧은 실 끝에는 큰 매듭을 지어요.",
        f"손잡이를 잡고 진자를 오른쪽 끝과 왼쪽 끝까지 천천히 흔들어요. 한 번 갔다 올 때마다 바퀴가 이 하나만큼 시곗바늘이 도는 쪽으로 돌고 추가 {DROP1:.0f} mm쯤 내려가요. 바퀴에 뚫은 가는 틈은 이 다섯 개마다 하나씩 있어요. 추가 바닥에 닿으면 진자를 오른쪽 끝까지 밀어 둔 채 왼쪽 실을 살살 당겨 다시 감아요. 진자를 세게 치지 않아요. 살창 구멍에는 아무것도 넣지 않아요.",
    ],
    ask=["바퀴의 이는 20개예요. 진자가 몇 번 갔다 와야 바퀴가 한 바퀴 돌까요?",
         "팔이 들려 올라간 높이와 진자에 기대어 내려온 높이를 견주어 보세요. 어느 쪽이 더 길까요?",
         "추에 동전을 더 넣으면 바퀴는 더 세게 돌아요. 그래도 팔이 진자를 미는 힘은 그대로예요. 왜 그럴까요?"],
    simplify=[
        "진자가 스스로 가지는 않아요. 손으로 흔들어요. 진짜 시계에서는 팔의 무게가 밀어 주는 힘으로 진자가 계속 흔들려요. 뽑은 플라스틱은 거칠어서, 팔이 밀어 주는 힘보다 진자 축에서 비벼지며 잃는 힘이 더 커요.",
        "모델(책의 기계를 본뜬 3D 설계)에는 바퀴를 돌리는 힘이 나와 있지 않아요. 여기서는 동전을 넣은 추와 실로 돌려요. 실은 두 줄 홈 도르래를 거쳐 앞쪽으로 옮겨 가요. 왼쪽의 짧은 실은 다시 감을 때 써요.",
        f"바퀴의 이 20개, 시곗바늘이 도는 쪽, 이가 걸리는 두 자리의 각, 이가 팔을 들어 올리는 각이 모델과 거의 같아요. 두 팔의 축 사이는 모델보다 넓혔고, 바퀴 축에서 두 팔의 축까지는 이끝 반지름의 {OR_CY / OR_R:.2f}배에서 {CH / R:.2f}배로 줄였어요. 팔레트의 비탈은 더 눕히고 홈은 더 깊게 했어요. 뽑을 때 크기가 조금 달라져도 이가 안 끼고 안 빠지게 하려는 거예요.",
        f"모델의 진자는 한쪽으로 4도씩 흔들려요. 여기서는 {AMP:g}도씩 흔들려요. 진자가 팔을 넉넉히 들어 이를 꼭 놓아주게 하려는 거예요.",
        "모델에서는 두 핀 사이로 진자 막대가 지나가요. 여기서는 진자 끝에 꽂은 꼬치가 두 핀 사이에 들어가서 핀을 밀어요. 진자의 축은 두 팔의 축보다 조금 더 위에 있어요. 팔이 쉬는 자리에는 기둥을 하나씩 세워 둥근 추를 받쳐요.",
        "바퀴와 두 팔 앞에 살창 덮개를 씌웠어요. 이와 팔레트 사이에 손가락이 끼이지 않게 하려는 거예요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트로 해요. "
         f"추를 끝까지 감으면 진자를 {N_TOOTH}번쯤 흔들 수 있어요. 바퀴가 안 돌면 꼬치에 바퀴와 도르래가 잘 도는지 먼저 봐요. 팔이 스르르 안 내려오면 팔의 구멍을 사포로 살살 넓혀요. 이끝과 팔레트의 거친 데도 사포로 문질러요. 기름은 바르지 않아요. "
         "추 통을 손으로 세게 당기지 않아요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
def small():
    return dict(knock=knock(), fall={(m, e): fall_ratio(m, e) for m in (0.2, 0.5, 0.77) for e in (0.0, 0.3)}, ratio={(m, e): drive_ratio(m, e) for m in (0.2, 0.5, 0.77) for e in (0.0, 0.3)}, run={m: self_run(m) for m in X.MUS},
                bounce={(m, k, a): bounce(m, k, a) for m in (0.1, 0.2, 0.5, 0.77) for k in (50.0, 200.0, 2000.0) for a in (1.0, 1.5)}, swing=swing_rows(), stress=stress_rows(), pull=pull(), lift=lift(), rod=[tongue_load(0.77, H50), tongue_load(0.5)])


def solid_():
    return dict(room=room(), limits=limits(), stops=stops(), wrong=wrong(), fing=finger(), over=over(), order=order())


E3 = (0.0, 0.3, -0.3)
JOBS = ["fe_hub()", "fe_bar(0)", "fe_bar(1)", "fe_bar(2)", "fe_tooth()", "fe_pallet('A')", "fe_pallet('B')", "fe_rod('A')", "fe_ring(0)", "fe_ring(1)", "face_poke()", "cage()", "openings()", "small()", "solid_()", "seen()", "held()",
        "mesh_run(0.0, 0.0, FAR)", *(f"mesh_run({a}, {b})" for a in E3 for b in E3), *(f"rewind_run({a}, {b})" for a in E3 for b in E3), *X.pinch_jobs("nip()", 2)]


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    J, cpu = X.run_jobs(__file__, JOBS, groups=[*(tuple(f"{f}({a}, {b})" for b in E3 for f in ("mesh_run", "rewind_run")) for a in E3), ("held()", "mesh_run(0.0, 0.0, FAR)", "small()", "openings()", "seen()"), ("fe_hub()", "fe_bar(0)", "fe_bar(1)"), ("fe_ring(0)", "fe_ring(1)")])
    s, d = J["small()"], J["solid_()"]
    b = [statics()[k].bounding_box() for k in ("받침판", "덮개")]
    pegs = (*H_B, *H_C.values(), H_P)
    rows.add("자리: 꼬치가 뒤판 구멍에, 받침판과 추 통이 뒤판 폭 안", all(K.name_of(*K.hole(h)) == h for h in pegs) and all(math.dist(K.hole(H_C[k]), CA[k]) < 1e-6 for k in KS) and math.dist(K.hole(H_P), PL) < 1e-6 and min(q[0] for q in b) >= K.BOARD_X[0] and max(q[3] for q in b) <= K.BOARD_X[1] and cup_x() + CUP_RO < K.BOARD_X[1] and Z_CUP - CUP_RO > 1.0,
             f"바퀴 축 높이 {W[1]:g}, 두 팔 축 높이 {CA['A'][1]:g}(구멍 {H_C['B']}와 {H_C['A']}), 진자 축 높이 {S[1]:g}(뒤판 위로 나온 받침판과 덮개가 앞뒤에서 붙듦). 받침 꼬치 {'·'.join(H_B)}. 덮개는 뒤판보다 {b[1][4] - K.BOARD_Y[1]:.1f} mm 위로 나옴. 추 통의 오른쪽 끝 {cup_x() + CUP_RO:.1f}(뒤판 끝 {K.BOARD_X[1]:g}), 추 통과 뒤판 사이 {Z_CUP - CUP_RO:.1f} mm")
    allm = [q for et in E3 for ep in E3 for q in J[f"mesh_run({et}, {ep})"]]
    bad = [q for q in allm if q[1] or abs(q[2] + PIT) > 0.05]
    rows.add("요점: 진자가 한 번 갔다 오면 바퀴가 시계 방향으로 꼭 이 하나(18도)만 감. 걸리거나 풀려 달아나지 않음", not bad and len(allm) >= 100,
             f"이와 팔레트가 둘레로 저마다 따로 0.3 mm 통통하거나 홀쭉하고, 축 사이가 네 쪽으로 {OFF:g} mm 까지 어긋나고, 팔이 쉬는 각이 {REST_E:g}도, 진자 꼬치와 핀의 틈이 {PIN_E:g} mm 틀리고, 진자가 {AMP - 0.4:g}도까지만 가거나 {AMP_X:g}도까지 갈 때를 섞은 {len(allm)}가지를 윤곽끼리 밀어 풂: 시계 방향으로 {min(0 - q[2] for q in allm):.2f}~{max(0 - q[2] for q in allm):.2f}도, 되밀린 각은 많아야 {max(q[3] for q in allm):.2f}도" + (f". 틀린 것 {bad[:4]}" if bad else ""))
    far = J["mesh_run(0.0, 0.0, FAR)"]
    badf = [q for q in far if q[1] or abs(q[2] + PIT) > 0.05]
    rows.add("물림의 여유: 축 사이가 뽑기 오차 0.3 의 4배 넘게 틀려도 이 하나씩", not badf, f"그린 대로의 이와 팔레트에서 바퀴 축이 네 쪽으로 {FAR:g} mm 어긋난 {len(far)}가지" + (f". 틀린 것 {badf[:4]}" if badf else ""))
    both = max(min(pin_lift(p, "A", PIN_E), pin_lift(p, "B", PIN_E)) for p in np.arange(-AMP_X, AMP_X + 0.01, 0.1))
    rel = [v for q in allm for v in q[4]]
    rows.add("두 팔을 함께 들어 이를 둘 다 놓는 자리가 없음", both < 0.0, f"진자 꼬치가 한 팔의 핀을 밀 때 다른 팔의 핀과는 늘 떨어져 있음(핀 둘이 다 0.6 mm 안으로 와도 두 팔 가운데 덜 들린 쪽이 쉬는 자리보다 {-both:.2f}도 아래 = 안 닿음). 앞의 {len(allm)}가지에서도 한 팔이 놓은 이를 늘 다른 팔이 받음")
    rows.add("홈의 깊이가 뽑기 오차 0.3 의 3배를 넘고, 진자가 멈춤까지 가면 꼭 놓아줌", min(E_L, (min(rel) - B_LIFT) * DEG * R_T) > 0.9 and max(rel) + 0.3 < min(pin_lift(AMP, "A", PIN_E), pin_lift(-AMP, "B", PIN_E)),
             f"홈의 깊이 {E_L:g} mm. 바퀴가 팔을 드는 각 {B_LIFT:.2f}도, 이를 놓아주는 들린 각은 오차를 섞어 {min(rel):.2f}~{max(rel):.2f}도(가장 얕을 때도 팔레트가 {(min(rel) - B_LIFT) * DEG * R_T:.2f} mm 더 들려야 놓임). 진자가 멈춤 {AMP:g}도까지 가면 핀의 틈이 0.6 벌어져도 {min(pin_lift(AMP, 'A', PIN_E), pin_lift(-AMP, 'B', PIN_E)):.2f}도 들림")
    rw = [q for et in E3 for ep in E3 for q in J[f"rewind_run({et}, {ep})"]]
    rows.add("되감기: 진자를 오른쪽 끝에 밀어 둔 채 되감는 실을 당기면 바퀴가 막힘없이 거꾸로 돎", all(q[1] for q in rw), f"이와 팔레트의 오차, 축의 밀림, 쉬는 각, 핀의 틈을 섞은 {len(rw)}가지에서 " + ("모두 왼팔이 톱니처럼 넘으며 돎" if all(q[1] for q in rw) else f"틀린 것 {[q for q in rw if not q[1]][:4]}"))
    fr = s["fall"]
    rows.add("팔이 제 무게로 내려옴: 무게의 돌림힘이 축 마찰의 5배(마찰 0.5), 1.1배(0.77) 이상", all(fr[0.5, e] >= 5.0 and fr[0.77, e] >= 1.1 for e in (0.0, 0.3)), "두 팔과 들린 각 전체에서 가장 작은 값: " + ", ".join(f"마찰 {m:g} 에서 {fr[m, 0.0]:.1f}배(구멍이 0.3 클 때 {fr[m, 0.3]:.1f}배)" for m in (0.2, 0.5, 0.77)) + f". 오른팔 {mass('오른팔') / G9:.0f} g, 왼팔 {mass('왼팔') / G9:.0f} g")
    rt = s["ratio"]
    rows.add("추가 바퀴를 돌리는 힘이 바퀴 축 마찰의 5배(마찰 0.5), 1.1배(0.77) 이상이고, 팔레트를 들어 올리는 몫까지 더해도 1.5배(0.5), 1.1배(0.77) 이상", all(rt[0.5, e][0] >= 5.0 and rt[0.77, e][0] >= 1.1 and rt[0.5, e][1] >= 1.5 and rt[0.77, e][1] >= 1.1 for e in (0.0, 0.3)),
             f"추 {weight() / G9:.0f} g(동전 {COINS}개), 도르래 축의 마찰로 잃는 힘까지 셈: " + ", ".join(f"마찰 {m:g} 에서 {rt[m, 0.0][0]:.1f}배와 {rt[m, 0.0][1]:.2f}배(구멍이 0.3 크고 감개가 0.3 작을 때 {rt[m, 0.3][0]:.1f}배와 {rt[m, 0.3][1]:.2f}배)" for m in (0.2, 0.5, 0.77)))
    ru = s["run"]
    rows.add("진자가 스스로 가지 않고 손으로 흔드는 까닭(판가름)", ru[0.5][0] < ru[0.5][1], "한 왕복에 두 팔의 무게가 진자를 미는 일과 진자 축에서 비벼지며 잃는 일: " + ", ".join(f"마찰 {m:g} 에서 {v[0]:.2f} 대 {v[1]:.2f} 밀리줄" for m, v in ru.items()) + ". 뽑은 플라스틱의 마찰에서는 늘 잃는 쪽이 크므로 스스로 가는 것으로 만들지 않음")
    kn, bo = s["knock"], s["bounce"]
    rows.add("이가 떨어져 홈을 칠 때 팔이 튀어 올라도 이를 안 놓침(튀는 길이가 홈 깊이보다 0.3 넘게 작음)", max(bo.values()) + 0.3 < E_L, f"추·실·바퀴·팔이 함께 움직이는 시간 흉내 {len(bo)}가지(마찰 0.1~0.77, 치는 자리의 굳기 1 mm 에 50~2000 뉴턴, 팔의 관성이 1.5배일 때까지): 많아야 {max(bo.values()):.2f} mm 튀어 오름. 홈의 깊이 {E_L:g} mm")
    up = s["lift"]
    e = (weight() + COIN_G * G9) * up
    rows.add(f"떨어지는 추가 손가락을 치는 힘 {X.PINCH_LIM:.1f} 뉴턴 아래, 다 감으면 이 {N_TOOTH}개", math.sqrt(20.0 * e) < X.PINCH_LIM and N_TOOTH >= 10, f"동전을 하나 더 넣은 추({weight() / G9 + COIN_G:.0f} g)를 되감는 실로 끝까지 올렸다가(추 통이 덮개에 걸릴 때까지. 통을 여러 쪽으로 기울여 보며 입체로 찾은 가장 높은 자리) 실이 끊어져 바닥까지 무게 중심이 {up:.1f} mm 떨어질 때의 에너지 {e:.1f} 밀리줄, 살이 1 mm 에 10 뉴턴으로 눌릴 때 {math.sqrt(20.0 * e):.1f} 뉴턴. 이 하나에 {DROP1:.2f} mm 내려감")
    lk, nd = s["swing"]
    rows.add(*X.lock_row(lk))
    rows.add(*X.hand_row(nd))
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 2)]))
    c, (o1, o2, o3) = J["cage()"], J["openings()"]
    rows.add("바퀴·두 팔·도르래에는 손가락이 아예 안 닿음(살창 덮개 속)", c[0] == 0 and c[1] == 0 and c[2] > 0 and max(o1, o2) + 0.6 < 7.5 and o3 < 0.01,
             f"입체에서 바로 잰 살창 구멍과 진자 꼬치 홈의 내접원(가장 좁은 단면에서 가장 큰 구멍) {o1:.2f} mm, 실이 나오는 홈의 폭 {o2:.2f} mm 라 0.6 넓게 뽑혀도 7.5 아래. 진자 축의 구멍은 흔들리는 내내 진자가 0.8 mm 앞에서 덮음(안 덮인 넓이 {o3:.2f}). 창과 홈의 폭 전체가 0.6 넓게 뽑힌 덮개를 넣고, 0.5 mm 칸으로 다 눌린 가는 손가락(지름 7.5)이 밖에서 이어져 갈 수 있는 자리 {c[2]}칸 가운데 덮개 안 {c[1]}칸, 거기서 닿는 바퀴와 팔 {c[0]}칸(진자가 가운데와 두 끝에 있을 때). 끼임 셈에서 이와 팔레트는 이 까닭으로 뺌")
    hb, tt = J["fe_hub()"], J["fe_tooth()"]
    fe = [("진자 축의 뿌리", hb[0]), ("진자 축의 뿌리에서 뒤쪽", hb[1]), ("진자 막대(맨 아래 끝을 앞으로 당길 때)", J["fe_bar(0)"]), ("진자 막대(손잡이를 옆으로 밀 때)", J["fe_bar(1)"]), ("진자 꼬치 구멍 둘레", J["fe_bar(2)"]), ("바퀴의 이(떨어져 칠 때 1.5배)", tt), ("오른쪽 팔레트의 홈과 갈고리(1.5배)", J["fe_pallet('A')"]), ("왼쪽 팔레트의 홈과 갈고리(1.5배)", J["fe_pallet('B')"]),
          ("팔의 긴 막대(두 팔이 거울 꼴이라 오른쪽만)", J["fe_rod('A')"]), ("덮개의 진자 축 구멍 둘레", J["fe_ring(0)"]), ("받침판의 진자 축 구멍 둘레", J["fe_ring(1)"]), ("덮개의 살창을 손끝으로 누를 때", J["face_poke()"])]
    rows.stress([*s["stress"], *fe], note=f"손잡이뿐 아니라 진자의 맨 아래 끝을 50 뉴턴으로 옆으로 밀고 앞으로 당길 때(축에서 {LEND:.0f} mm 떨어져 축의 뿌리에 {M_TIP / 1000:.1f} 뉴턴미터, 두 구멍에 저마다 {M_TIP / SIDE:.0f} 뉴턴), 추나 되감는 실을 50 뉴턴으로 당길 때(이 하나에 {TOOTH:.1f} 뉴턴), 이가 떨어져 홈을 칠 때(추가 한 일 {kn[3]:.2f} 밀리줄이 모두 이와 갈고리의 휨으로 가면 {kn[0]:.1f} 뉴턴, 네 배 무르면 {kn[1]:.1f} 뉴턴. 굳은 쪽의 1.5배로 셈. 실을 당기는 힘보다 셈). 긴 막대와 핀이 받는 가장 큰 힘은 실이 50 뉴턴으로 당겨진 이를 마찰 0.77 로 놓아줄 때의 {s['rod'][0]:.1f} 뉴턴")
    hn, ht, hf = J["held()"]
    rows.add("진자가 팔을 들 때 이가 위에서 막는 자세가 없어, 진자의 50 뉴턴이 팔에 걸리지 않고 덮개 홈의 끝에서 멈춤", hf <= 0.3 and d["room"][0] > 0.6, f"바퀴를 0.1도마다 세워 두고 이와 팔레트의 오차 다섯 가지로 두 팔을 6.6도까지 들어 본 {ht}자리 가운데 위로 막히는 데 {hn}자리, 바퀴가 {hf:.1f}도 비켜나면 풀림(윤곽을 0.1도 칸으로 본 결의 끝). 팔을 6.6도까지 들어도 덮개 벽까지 {d['room'][0]:.2f} mm 남음")
    rows.pegs(s["pull"], len(pegs))
    (v1, w1, n1), (v2, w2, n2) = d["over"]
    rows.add("실제 입체끼리 겹침 0", max(v1, v2) <= X.TOL_V, f"한 왕복의 {n1}자세와 바닥판까지 넣은 {n2}자세, 모든 짝에서 겹침 최대 {max(v1, v2):.4f} 세제곱 mm")
    lm = d["limits"]
    rows.add("진자가 덮개 홈의 끝에서 멈춤: 이를 놓아주는 각보다 크고, 물림을 확인한 각보다 작음", all(AMP - 0.4 < a < AMP_X - 0.3 and v > 5 for a, v in lm), "오른쪽과 왼쪽 " + ", ".join(f"{a:.1f}도(0.4도 더 가면 {v:.0f} 세제곱 mm 막힘)" for a, v in lm) + f". 멈춤은 팔을 거치지 않고 진자 꼬치가 덮개에 바로 닿음. 물림은 {AMP - 0.4:g}도와 {AMP_X:g}도에서 확인")
    sp = d["stops"]
    rows.add("안 빠짐: 모양이 막음(입체를 0.05 mm 씩 움직여 봄)", all(v[1] > 0.3 and v[0] < 2.0 for v in sp.values()), "처음 닿는 거리와 0.4 mm 더 갔을 때 막힌 부피: " + ", ".join(f"{k} {p:.2f} mm·{w_:.1f} 세제곱 mm" for k, (p, w_) in sp.items()))
    wr = d["wrong"]
    rows.add("틀린 방향으로는 못 끼움(1 세제곱 mm 넘게 막힘)", min(wr.values()) > 1.0, "돌려 가며 넣어 보아 가장 덜 막힌 값: " + ", ".join(f"{k} {v:.0f}" for k, v in wr.items()) + " 세제곱 mm. 도르래는 뒤집어 끼워도 두 홈의 자리가 같아 그대로 됨")
    fd, fw = d["fing"]
    rows.add("손잡이: 앞 끝 60 mm 이내, 쥔 손가락이 다른 것과 13.2 mm 이상", fd >= 13.2 and ZK <= 60, f"지름 {2 * KR:g}, 뒤판 앞 {ZK:g} mm. 손가락(지름 16, 끝 15 mm)에서 가장 가까운 것 {fw} {fd:.1f} mm")
    X.seen_row(rows, J["seen()"])
    w = max(v for _, v in d["order"])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", w <= X.TOL_V, f"{len(d['order'])}가지를 1 mm 씩 옮겨 넣고, 거꾸로 세워 끼운 진자를 6도씩 아래로 돌려 봄: 겹침 최대 {w:.4f} 세제곱 mm")
    r4 = d["room"]
    rows.add("스치는 짝의 옆 틈: 두 부품이 둘레로 0.3 씩 크게 뽑혀도 남음(0.6 넘음)", min(CL_W, PL_CL, ZL0 - ZH1, ZR0 - ZW1 - 1.0, *r4) > 0.6, f"바퀴와 덮개 벽 {CL_W:g}, 도르래와 벽 {PL_CL:g}, 팔과 덮개 벽 {r4[0]:.2f}, 긴 막대와 바퀴 받침 {r4[1]:.2f}, 진자 축과 팔의 통 {r4[2]:.2f}, 두 팔 사이 {r4[3]:.2f}, 진자와 덮개 앞면 {ZL0 - ZH1:.1f}, 긴 막대와 바퀴 앞면 {ZR0 - ZW1:.1f} mm(앞뒤 놀음이 바퀴와 팔에 저마다 0.5 mm 라 가장 나쁠 때 {ZR0 - ZW1 - 1.0:.1f} mm)")
    X.print_rows(rows, PARTS)
    rows.add("꼬치 길이 5 mm 단위·15 이상, 앞 끝이 뒤판 앞 60 mm 이내", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_B == SK_C == SK_P and SK_T == SK_K and SK_B - K.BOARD_T <= ZH1 and ZH0 + 5 < SK_B - K.BOARD_T and ZH0 + 3 < SK_W <= ZH1 + 0.5 and RINGS == {2: 0, 4: 0},
             f"{CUT_TXT}. 받침 꼬치는 뒤판·받침판·덮개를 함께 꿰고 덮개 앞면보다 {ZH1 - SK_B + K.BOARD_T:.1f} mm 안쪽에서 끝남. 바퀴와 두 팔, 도르래의 꼬치는 받침판과 덮개가 양쪽에서 붙듦. 멈춤 고리는 쓰지 않음")
    cut = sorted((int(p), int(c_)) for p, c_ in re.findall(r"(\d+) mm (\d+)개", T[0]))
    used = [(int(p), int(c_)) for t_ in T[1:] for p, c_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_)]
    tally = sorted((L_, sum(c_ for p, c_ in used if p == L_)) for L_ in {p for p, _ in used})
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [c_["use"] for c_ in SKEWERS] + [x for q in BUY for x in q]
    wrong_ = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    holes = [h for t_ in T[1:3] for h in re.findall(r"\b[A-U]\d+\b", t_)]
    want = {}
    for c_ in SKEWERS:
        want[c_["len"]] = want.get(c_["len"], 0) + c_["count"]
    ok = not wrong_ and all(c_["count"] == len(c_["at"]) for c_ in SKEWERS) and cut == tally == sorted(want.items()) and 5 <= len(T) <= 9 and holes == [*H1, *H2]
    rows.add("학생 글: 기호·어려운 말 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {wrong_} {cut} {tally} {holes}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
SKC = ("#c8a165", "#6b4f2a")
PAL = {"받침판": ("#fde3c4", "#b45309"), "덮개": ("#e2e8f0", "#475569"), "바퀴": ("#fb923c", "#9a3412"), "오른팔": ("#93c5fd", "#1e40af"), "왼팔": ("#c4b5fd", "#5b21b6"), "진자": ("#86efac", "#15803d"), "손잡이": ("#4ade80", "#166534"), "도르래": ("#fca5a5", "#991b1b"), "추 통": ("#fde047", "#854d0e")}
RGB = {"뒤판": (232, 211, 176), "받침판": (240, 190, 130), "덮개": (205, 210, 218), "바퀴": (250, 140, 60), "오른팔": (110, 165, 245), "왼팔": (165, 140, 240), "진자": (110, 205, 120), "손잡이": (70, 190, 100), "도르래": (240, 130, 130), "추 통": (250, 225, 70)}


def flat(m):
    return K.D.man_plan(m).buffer(0.02).buffer(-0.02).simplify(0.03)


def threads(y):
    """앞에서 본 세 실의 길(추 통 바닥의 높이 y): 바퀴와 도르래를 잇는 실, 추의 실, 되감는 실"""
    p, q = thread_dir()
    x, t = cup_x(), y + CUP_H - 4.0
    two = LineString([*(pol(RP + 0.5, a, PL) for a in np.linspace(60, 0, 8)), (x, t + LOOP), (x - CUP_RI, t), (x + CUP_RI, t), (x, t + LOOP)])
    a, b = rewind_dir()
    e = a + (b - a) * (XO + 3.0 + a[0]) / (a[0] - b[0])
    return LineString([tuple(p), tuple(q)]), two, LineString([tuple(a), tuple(e), (-XO - 7.0, e[1] - 8), (-XO - 8.0, e[1] - 30)])


PEG_KEYS = [*(f"꼬치 {h}" for h in H_B), *(f"팔 꼬치 {H_C[k]}" for k in KS), "도르래 꼬치"]


def front(s):
    d = {**statics(), **movers(s)}
    ks = ["받침판", "바퀴 꼬치", *PEG_KEYS, "바퀴", "도르래", "오른팔", "왼팔", "추 통", "덮개", "진자 꼬치", "진자", "손잡이 꼬치", "손잡이"]
    return {k: (flat(d[k]), PAL.get(k, SKC)) for k in ks}


def iso(f, names, s, x0, y0, sc, az, el, mid=(12.0, 100.0, 15.0)):
    """입체를 비스듬히 본 그림(먼 삼각형부터 그림)"""
    d = {**statics(), **movers(s)}
    a, e = az * DEG, el * DEG
    eye = np.array([math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e)])
    rt = np.array([math.cos(a), 0.0, -math.sin(a)])
    up, L, out = np.cross(eye, rt), np.array([0.35, 0.6, 0.75]) / np.linalg.norm([0.35, 0.6, 0.75]), []
    for nm in names:
        t = K.to_mesh(d[nm])
        P, N = np.asarray(t.triangles) - np.array(mid), np.asarray(t.face_normals)
        k = (N @ eye > 0.02) & (np.asarray(t.area_faces) > 0.004)
        for tri, n in zip(P[k], N[k]):
            sh = 0.45 + 0.55 * max(0.0, float(n @ L))
            c = "#" + "".join(f"{int(v * sh):02x}" for v in RGB.get(nm, (170, 120, 70)))
            out.append((float((tri @ eye).max() + (tri @ eye).mean()), c, " ".join(f"{x0 + sc * (v @ rt):.1f},{y0 - sc * (v @ up):.1f}" for v in tri)))
    out.sort(key=lambda q: q[0])
    f.raw("".join(f'<polygon points="{p}" fill="{c}" stroke="{c}" stroke-width="0.5"/>' for _, c, p in out))


def beat_graph(f, x0, y0, w, h, rows):
    """진자 각, 두 팔이 들린 각, 바퀴 각을 시간 차례로 위아래 세 칸에"""
    n = max(len(rows) - 1, 1)
    ts = [i * w / n for i in range(len(rows))]
    hs = (0.26, 0.26, 0.36)
    spec = [
        ('진자가 기운 각', [('#15803d', [r[0] for r in rows])], -7, 7, ()),
        ('두 팔이 들린 각(파랑 오른팔, 보라 왼팔)',
         [('#1d4ed8', [r[2] for r in rows]), ('#7c3aed', [r[3] for r in rows])], -0.5, 7, ()),
        ('바퀴가 시계 방향으로 돈 각(도)',
         [('#b45309', [rows[0][1] - r[1] for r in rows])], -1, 20, (0, 9, 18)),
    ]
    y = y0
    for (title, series, lo, hi, grid), hh in zip(spec, hs):
        ph = hh * h  # 칸 세로 길이
        f.raw(f"<rect x='{x0}' y='{y}' width='{w}' height='{ph}' fill='#ffffff' stroke='#94a3b8'/>")
        f.text(x0 + w / 2, y - 4, title, 's', 'middle', px=True)
        py = lambda v, y=y, ph=ph, lo=lo, hi=hi: y + ph - (v - lo) / (hi - lo) * ph      # noqa: E731
        for g in grid:  # 기준 선과 왼쪽 눈금 글자
            f.raw(f"<line x1='{x0}' y1='{py(g)}' x2='{x0 + w}' y2='{py(g)}' stroke='#cbd5e1' stroke-width='1'/>")
            f.text(x0 + 4, py(g) - 3, str(g), 's', 'start', px=True)
        for color, vals in series:  # 곡선은 polyline 하나
            pts = ' '.join(f"{x0 + t:.1f},{py(v):.1f}" for t, v in zip(ts, vals))
            f.raw(f"<polyline points='{pts}' fill='none' stroke='{color}' stroke-width='2.5'/>")
        y += ph + 0.06 * h


def board(f):
    f.path(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.2)
    for c in K.COLS:
        for j in range(1, K.ROWS + 1):
            f.path(Point(*K.hole(f"{c}{j}")).buffer(K.FIT_D / 2, 12), "#fff8ec", "#b08d5c", 0.7)
    for j in range(1, K.ROWS + 1):
        f.text(K.BOARD_X[0] - 3.0, K.hole(f"A{j}")[1] - 1.2, str(j), "n", anchor="end")


def draw_assembly():
    f = K.Fig(1400, 900)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "추(노랑)가 바퀴(주황)를 시계 방향으로 돌리려 하고, 바퀴는 두 팔(파랑, 보라)을 조금 들어 올리고 걸려요. 진자(초록)가 팔을 더 들어 바퀴를 놓아줘요", "s", "start", px=True)
    f.at(400, 750, 3.25)
    board(f)
    S_ = 0.1
    for k, (g, c) in front(S_).items():
        f.path(g, *c, 0.9, 0.35 if k == "덮개" else 0.55 if k == "진자" else 0.95)
    for t in threads(CUP_Y - DROP1 * S_):
        f.path(t.buffer(0.5), "#1f2937", "#1f2937", 0.4)
    f.label(PL[0], PL[1] + 6.0, 118, 160, "도르래", "start")
    f.label(cup_x(), CUP_Y + 8, 119, 40, "추 통(동전)", "start")
    f.label(41.0, 107.0, 118, 190, "오른쪽 팔레트", "start")
    f.label(-41.0, 107.0, -92, 190, "왼쪽 팔레트", "end")
    f.label(62.0, 137.0, 118, 176, "둥근 추", "start")
    f.label(-34.0, 125.0, -92, 178, "왼팔", "end")
    f.label(6.0, S[1] - LB + 4, 119, 78, "진자 손잡이", "start")
    f.label(-XO - 7.8, 78.0, -112, -10, "되감는 실", "start")
    f.label(-50.0, 45.0, -62, -10, "탈진 바퀴", "start")
    f.label(-9.0, W[1] + PIN_Y, -10, -10, "두 팔의 핀", "start")
    f.label(70.0, 30.0, 119, 14, "살창 덮개", "start")
    f.text(1130, 74, "덮개를 떼고 본 모습", "t", "middle", px=True)
    for ks in (("받침판",), ("도르래 꼬치", "바퀴 꼬치", "도르래", "바퀴"), ("오른팔", "왼팔"), ("진자 꼬치", "진자", "손잡이", "추 통")):
        iso(f, ks, S_, 1140, 290, 2.0, 24, 16)
    q = beat()[::4]
    f.text(1130, 515, "진자가 한 번 갔다 올 때", "t", "middle", px=True)
    beat_graph(f, 930, 545, 400, 265, [tuple(float(v) for v in r) for r in q])
    K.notes(f, 840, ["● 팔이 바퀴에 들린 높이보다 더 낮은 데까지 내려오며 진자를 밀어요.", "● 바퀴의 선이 올라가는 때가 이를 놓아주는 때예요."], x=880)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1400, 900)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)

    def show(m, cx, cy, s, title, lines=()):
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        m = m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, 0))
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 14, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(b[2] + 3.3, b[5] - 0.2, 4.0):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate([f"높이 {b[5]:.0f}", *lines]):
            g.text(cx, cy + hh * s + 40 + 15 * i, tx, "s", "middle", px=True)
    at = {"base": (170, 270, 1.6), "hood": (490, 270, 1.6), "wheel": (770, 180, 1.7), "arm-right": (960, 230, 1.7), "arm-left": (1100, 230, 1.7), "lever": (1270, 260, 1.7), "knob": (700, 560, 2.6), "pulley": (850, 560, 2.6), "cup": (1010, 560, 2.6)}
    more = {"base": [f"판 두께 {ZB:g}. 둥근 추를 받치는 기둥이 둘"], "hood": [f"살 사이 {GAP:g}라서 손가락이 안 들어가요. 앞판 두께 {ZH1 - ZH0:g}"], "wheel": [f"이 {NT}개, 이끝까지 반지름 {R:g}, 두께 {ZW1 - ZW0:g}"], "arm-right": [f"홈 깊이 {E_L:g}"], "arm-left": ["오른팔의 거울 꼴"], "lever": [f"축 지름 {2 * RJ:g}"], "knob": [f"손잡이 지름 {2 * KR:g}"], "pulley": ["홈 두 줄"], "cup": [f"안지름 {2 * CUP_RI:g}"]}
    for p in PARTS:
        k = p["file"][4:-4]
        show(p["make"](), *at[k], p["label"].split("(")[0], more[k])
    K.notes(g, 780, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS) + ".",
                     "사 올 것: " + ", ".join(f"{a.split('(')[0].split('.')[0]} {n}" for a, n in BUY)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    q, T = front(0.0), GUIDE["steps"]
    only = lambda *ks: [q[k][0] for k in ks]                                  # noqa: E731
    base, whl, pul, arm, hood = only("받침판"), only("바퀴", "바퀴 꼬치"), only("도르래"), only("왼팔", "오른팔"), only("덮개")
    lev, cup = only("진자", "진자 꼬치", "손잡이", "손잡이 꼬치"), only("추 통")
    t1, t2, t3 = (t.buffer(0.6) for t in threads(CUP_Y))
    side, pegs = [("뒤판", K.BOARD_T, "board"), ("받침판", ZB, "new")], [*H1, *H2]
    old = base + whl + pul + arm + hood
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=base, sk=pegs, stack=side, stack_title="받침 꼬치 옆모습"),
        dict(cap=T[2], new=[*whl, t3], old=base, sk_old=pegs),
        dict(cap=T[3], new=[*pul, t1], old=base + whl, sk_old=pegs),
        dict(cap=T[4], new=arm, old=base + whl + pul, sk_old=pegs),
        dict(cap=T[5], new=hood, old=base + whl + pul + arm, sk_old=pegs),
        dict(cap=T[6], new=lev, old=old, sk_old=pegs, spin=[(S[0], S[1], 62.0, 197.0, 250.0)]),
        dict(cap=T[7], new=[*cup, t2, t3], old=old + lev, sk_old=pegs),
        dict(cap=T[8], new=[t2, t3], old=old + lev + cup, sk_old=pegs, arrows=[(-16, S[1] - LB - 18, 16, S[1] - LB - 18), (cup_x() - 20, 70, cup_x() - 20, 45)]),
    ]
    at = K.Fig.at
    K.Fig.at = lambda f, x, y, q: at(f, x, y, 0.86 * q)      # 뒤판 위로 나온 진자와 추 통이 칸 끝에 안 잘리게 이 그림만 조금 작게
    try:
        return step_sheet(steps)
    finally:
        K.Fig.at = at


def step_sheet(steps):
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=430,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, mv, st = GUIDE["steps"], movers(0.0), statics()
    pr = lambda f_, m: dict(kind="print", file=f"{NO}-{f_}.stl", solid=m)     # noqa: E731
    s_ = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)          # noqa: E731
    return dict(turn=0, view=dict(az=28, el=22), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"]), *(s_(SK_B, h, st[f"꼬치 {h}"]) for h in H1), *(s_(SK_C, H_C[k], st[f"팔 꼬치 {H_C[k]}"]) for k in "BA"), s_(SK_P, H_P, st["도르래 꼬치"])]),
        dict(text=T[2], add=[s_(SK_W, "받침판 가운데 구멍", st["바퀴 꼬치"]), pr("wheel", mv["바퀴"])]),
        dict(text=T[3], add=[pr("pulley", mv["도르래"])]),
        dict(text=T[4], add=[pr("arm-left", mv["왼팔"]), pr("arm-right", mv["오른팔"])]),
        dict(text=T[5], add=[pr("hood", st["덮개"])]),
        dict(text=T[6], add=[pr("lever", mv["진자"]), s_(SK_T, "진자 아래 구멍", mv["진자 꼬치"]), pr("knob", mv["손잡이"]), s_(SK_K, "진자 옆 구멍", mv["손잡이 꼬치"])]),
        dict(text=T[7], add=[pr("cup", mv["추 통"])]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
