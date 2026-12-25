# 285 선반 심압대 — 출력 부품 여섯 개와 대나무 꼬치만으로 만들기.
# 원본: src/mm507/models/m285.ts, 치수와 움직임 kit/k285.ts(K285·state285), 설계표 docs/mm507-sheets/285.md.
# 원문: By turning the wheel to the right, motion is communicated to the screw, producing rectilinear motion of the spindle in the end of which the center is fixed.
# 원본과 같은 것(1 단위 = 66.7 mm): 가로 축, 오른쪽 손잡이 바퀴와 한 몸으로 도는 한 줄 오른나사, 한 바퀴에 0.12(8 mm), 네 바퀴에 0.48(32 mm), 앞 반쪽을 잘라 낸 너트와 스핀들, 긴 홈과 잠금 턱, 왼쪽 끝의 센터.
# 원본과 다르게 한 것(까닭은 GUIDE.simplify): 나사와 스핀들이 굵음, 나사를 길이로 갈라 뽑음, 상자와 살창 뚜껑(센터가 나오는 데까지 덮음), 잠금 나사 대신 뚜껑의 턱, 둥근 센터 끝, 끝 멈춤, 눈금.
# 좌표(mm): x 오른쪽 +(뒤판 가운데 0), y 위 +(책상 0), z 앞 +(뒤판 앞면 0). 나사 축은 (YA, ZA)에 가로. 축 좌표 (x, a, b) = (x, y - YA, z - ZA).
# 나사 로컬: 축 = z(오른쪽), (a, b, h) → 조립 (h, YA + a, ZA + b). 돈 각은 위(+a)에서 앞(+b)으로 +. 스핀들 로컬: u 는 센터 뿌리(왼쪽 끝면)에서 오른쪽으로.
import itertools
import math
import os
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

if __name__ == "__main__":                            # 검사에서 셈을 나눠 돌릴 때(run_jobs)
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402
import checks_plate as XP  # noqa: E402

NO = 285
NAME = "선반 심압대"
MODEL = "m285"
DEG = math.pi / 180

# ═════════════════ 나사와 너트 ═════════════════
P = 8.0                                               # 나사 한 칸 = 한 바퀴에 스핀들이 가는 거리(원본 0.12)
SC = P / 0.12                                         # 원본 1 단위 = 66.7 mm
S1 = P / (2 * math.pi)
TURNS = 4.0                                           # 끝에서 끝까지(원본도 네 바퀴)
TRAVEL = P * TURNS                                    # 32 mm(원본 0.48)
RC, RR = 15.2, 11.9                                   # 나사산 끝, 골
GW, NW, RT, RT2 = 5.68, 4.25, 1.7, 1.5                 # 나사 골의 폭, 너트 산의 두께(나사산은 2.3), 뿌리의 둥글림(나사, 너트)
RN, RB = 12.6, 15.9                                   # 너트 산의 끝, 스핀들 속 반지름
FS, FE = 180.0, 720.0                                 # 너트 산이 시작하고 끝나는 각(앞 반쪽은 잘라 내 뒤쪽 반 바퀴씩 두 줄). 멈출 때 스핀들은 곧게 뒤로, 나사는 곧게 앞으로 밀려 상자와 뚜껑이 받음
A0, A1 = FS - 360.0 * TURNS, FE                       # 나사 골의 두 끝: 너트 산의 끝이 여기 닿아 멈춤
TOUCH = ((180.0, 203.0), (249.0, 291.0), (337.0, 360.0))      # 너트 산에서 나사산에 닿는 데. 그 사이는 옆면을 RLF 씩 깎아 안 닿음: 비스듬히 미는 힘이 없어져 덜 낌
RLF = 0.6
G0 = 56.0                                              # 나사 골 가운데의 x(각 0)

# ═════════════════ 자리 ═════════════════
YA, ZA = 110.0, 26.9                                  # 축
W, ZB, WK, WT = 25.0, 23.0, 3.0, 3.0                  # 스핀들 바닥판: 반폭, 축에서 바닥까지, 아래 모서리와 위 모서리의 모따기. 윗면(어깨)은 축 높이
GAP = 0.65                                            # 상자와 스핀들 사이의 틈
LOW = -1.6                                            # 뚜껑이 어깨 옆 비스듬한 모서리를 감싸 내려가는 데(축에서). 끝의 두께 0.8 mm
DW, BF = 18.0, 14.0                                   # 등(어깨 위로 솟은 데)의 반폭, 앞면(축에서)
BXL, WL = -126.0, 5.0                                 # 상자의 왼쪽 끝과 그 벽의 두께: 센터가 끝까지 나와도 상자 안에 있음(나오는 막대와 직각인 면 사이에 손가락이 끼지 않게)
BX0, BX1 = -60.0, 123.0                               # 뚜껑의 왼쪽 안내가 시작하는 데, 상자의 오른쪽 끝
YI, YO = W + GAP, 35.0                                # 옆벽의 안쪽과 바깥쪽(축에서)
XL1, XR0 = -46.9, 100.0                                # 왼쪽 받침의 끝, 오른쪽 받침의 시작
XS0 = -64.0                                           # 처음 자세의 스핀들 왼쪽 끝면
LS = 162.0                                            # 스핀들 길이(센터 빼고)
U_CAV, U_NUT = 82.7, 118.0                            # 등이 끝나고 속이 비기 시작하는 데, 너트가 시작하는 데
SLOT, SLW, SLF = (33.5, 80.4), 9.65, 4.0              # 긴 홈: u 범위, 반폭, 바닥(축에서)
KEY, KYW, KYT = (-29.0, -17.0), 9.0, 5.2              # 잠금 턱: x 범위, 반폭, 끝(축에서)
KYR = 4.5                                             # 잠금 턱 뿌리의 둥글림
KEY_N = 4                                             # 잠금 턱을 가는 틈으로 나눈 수
XSAD = (20.3, 26.3)                                   # 나사 왼쪽 끝을 앞에서 막는 턱
XGD = (15.0, 26.3)                                    # 스핀들의 어깨를 앞에서 막는 둘째 안내(가로 꼬치가 지나감)
POST, PY = ((-10.0, -6.0), (43.2, 47.2), (61.0, 65.0), (78.8, 82.8), (95.0, XR0)), 20.9      # 어깨를 앞에서 막는 뚜껑의 다리들: x 범위, 안쪽 끝(축에서)
AX = 1.3                                              # 나사가 앞뒤로(축 쪽으로) 노는 양
RL, RP, R2, CJ = 20.3, 20.95, 11.2, 0.65              # 붙드는 턱의 반지름, 그 방의 반지름, 축 자리의 반지름, 틈
H_L, H_C0, H_C1, H_J = 104.0, 104.65, 108.65, 109.3   # 방의 왼쪽 면, 턱의 왼쪽 면과 오른쪽 면, 방의 오른쪽 면
ZS = ZA + 0.2                                         # 뚜껑 덩이의 뒤 끝
Z_K = ZA + RC + CJ + 2.05 + K.SKEWER_REF / 2 + 0.2    # 가로 꼬치의 앞뒤 자리 47.9
X_K = (-115.8, -51.7, 20.6, 114.5)
XBL = (BXL + WL + 0.3, -110.9)                        # 뚜껑의 왼쪽 끝 덩이(가로 꼬치가 지나감). 아래 끝은 센터보다 앞
Z_BL = Z_K - 4.7
Z_L, Z_F = 48.8, 57.8                                 # 뚜껑 판의 뒷면, 앞면
FL = 6.0                                              # 받침 날개 두께
H_B = ["A15", "A14", "K14", "O14", "U14", "U15", "A6", "U6", "E3", "K3", "O3", "U3"]
ROWS_Y = [(8.8 * i - 3.1, 8.8 * i + 3.1) for i in range(-2, 3)]      # 살창의 가로 칸(축에서). 폭 6.2
WR = 1.5                                              # 칸의 네 귀 둥글림
COLS_X = [(-109.3, -94.6), (-92.0, -77.3), (-74.7, -60.1), (-44.5, -30.8), (-15.2, -1.2), (1.4, 12.5), (29.0, 44.0), (46.5, 61.7), (64.2, 79.5), (82.0, 97.5)]      # 칸의 뒷면 x 범위
# 바퀴
H_SQ = BX1 + 2.2                                      # 네모 끝이 시작하는 x
D0, D1 = H_SQ + 0.4, H_SQ + 11.4                      # 바퀴 판의 안쪽 면, 바깥 면
H_TOP = D1 - 0.3
SQ, RQ = 16.0, 1.5                                    # 네모 끝의 한 변, 뿌리의 둥글림
RK = 22.7                                             # 손잡이 자리(원본 0.33)
KR, KRR, KH = 9.0, 10.0, 15.0                         # 손잡이 반지름, 뿌리, 높이
RD = RK + KRR                                         # 바퀴 반지름
D_PIN = D0 + 4.9
PIN_B = (-17.3, 32.7)
H_DOW = (33.0, 106.65)                                 # 두 쪽을 맞추는 꼬치
SKR = K.SKEWER_D / 2
L_AN, L_CR, L_PIN, L_DOW = 20, 70, 50, 15
SK_BACK = -8.0
KNOB_T = D1 + KH                                      # 손잡이 끝의 x


def circ(r, c=(0.0, 0.0), n=48):
    return Point(*c).buffer(r, n)


def tidy(m):
    return m.simplify(1e-3)


def drop(r, n=16):
    """둥근 구멍 위에 45도 지붕(가로로 뚫는 구멍). 지붕은 +y"""
    t = r / math.sqrt(2.0)
    return circ(r, n=n).union(Polygon([(-t, t), (t, t), (0.0, 2 * t)]))


M_AX = np.array([[0.0, 0, 1.0, 0], [1.0, 0, 0, 0], [0, 1.0, 0, 0]])      # (a, b, h) → (h, a, b)


def xbar(g, x0, x1):
    """(a, b) 평면 윤곽을 x0~x1 로 가로로 눕힘(축이 원점)"""
    return K.prism(g, x0, x1).transform(M_AX)


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def yhole(r, x, z, up):
    """y 쪽으로 뚫는 가로 구멍(축에서 -60~60). up: 뽑을 때 위쪽이 +z 면 1, -z 면 -1"""
    m = K.prism(drop(r), -60.0, 60.0).rotate((90.0, 0.0, 0.0))      # 지붕이 +z, 축이 y
    return (m if up > 0 else m.rotate((0.0, 180.0, 0.0))).translate((x, 0.0, z))


# ═════════════════ 나선 ═════════════════
def sweep(sec, a0, a1, at):
    """단면 sec [(반지름, 축 쪽)](각마다 다르면 함수) 을 각 a0~a1 도로 감음. 높이 = at + P 각 / 360. 두 끝은 축을 지나는 평면"""
    n = int(math.ceil((a1 - a0) / 4.7))               # 원기둥의 마디(3.75도)와 겹치지 않는 간격
    f = sec if callable(sec) else (lambda a: sec)
    pts, tri, j0 = [], [], len(f(a0))
    for i in range(n + 1):
        a = a0 + (a1 - a0) * i / n
        for r, z in f(a):
            pts.append((r * math.cos(a * DEG), r * math.sin(a * DEG), at + P * a / 360 + z))
    for i in range(n):
        q, w = j0 * i, j0 * (i + 1)
        for j in range(j0):
            k = (j + 1) % j0
            tri += [(q + j, q + k, w + k), (q + j, w + k, w + j)]
    e, cap = j0 * n, mf.triangulate([[(float(a), float(b)) for a, b in f(a0)]])
    tri += [(a, c, b) for a, b, c in cap] + [(e + a, e + b, e + c) for a, b, c in cap]
    m = mf.Manifold(mf.Mesh(np.array(pts, np.float32), np.array(tri, np.uint32)))
    return m if m.volume() > 0 else mf.Manifold(mf.Mesh(np.array(pts, np.float32), np.array(tri, np.uint32)[:, ::-1]))


def ccw(p):
    return p if Polygon(p).exterior.is_ccw else p[::-1]


def groove_sec():
    """나사 골의 단면(바닥 모서리를 반지름 RT 로 둥글림)"""
    q, h = np.linspace(0, math.pi / 2, 5), GW / 2
    s = [(RC + 1.5, h + 1.25), (RC - 1.0, h)] + [(RR + RT - RT * math.sin(t), h - RT + RT * math.cos(t)) for t in q]
    return ccw(s + [(r, -z) for r, z in s[::-1]])


def ridge_sec(w=NW, n=6):
    """너트 산의 단면(두께 w): 뿌리(반지름 RB)를 RT2 로, 끝을 1 로 둥글림"""
    q, h, k = np.linspace(0, math.pi / 2, n), w / 2, min(1.0, w / 2 - 0.1)
    s = [(RB + 0.8, h + RT2)] + [(RB - RT2 + RT2 * math.cos(t), h + RT2 - RT2 * math.sin(t)) for t in q] + [(RN + k - k * math.sin(t), h - k + k * math.cos(t)) for t in q]
    return ccw(s + [(r, -z) for r, z in s[::-1]])


def ridge_w(a):
    """각 a 에서 너트 산의 두께: 닿는 데는 NW, 그 사이는 10도에 걸쳐 가늘어짐"""
    d = min(max(p + k - a, a - q - k, 0.0) for p, q in TOUCH for k in (-360.0, 0.0, 360.0, 720.0))
    d = 0.0 if a < FS or a > FE else d
    return NW - 2 * RLF * min(d / 10.0, 1.0)


# ═════════════════ 나사(로컬) ═════════════════
def square(q):
    return box(3 - q, 3 - q, q - 3, q - 3).buffer(3.0, 12)


RJ = 1.5                                              # 턱과 축 자리 사이의 둥글림


@lru_cache(None)
def screw_blank():
    """골을 파기 전"""
    t = np.linspace(0, math.pi / 2, 7)
    prof = [(0, XSAD[0]), (RC - 1, XSAD[0]), (RC, XSAD[0] + 1), (RC, H_C0 - RJ)] + [(RC + RJ - RJ * math.cos(a), H_C0 - RJ + RJ * math.sin(a)) for a in t[1:]] + [(RL - 0.6, H_C0), (RL, H_C0 + 0.6), (RL, H_C1 - 0.6), (RL - 0.6, H_C1)]
    prof += [(R2 + RJ - RJ * math.sin(a), H_C1 + RJ - RJ * math.cos(a)) for a in t] + [(R2, H_SQ), (0, H_SQ)]
    m = mf.CrossSection([[(float(a), float(b)) for a, b in prof]]).revolve(96)
    q = lambda s: RQ - math.sqrt(max(RQ * RQ - (RQ - s) ** 2, 0.0))      # noqa: E731  네모 끝의 뿌리를 둥글림
    ts = np.linspace(0.1, RQ, 6)
    for a, b in zip(ts, ts[1:]):
        m = m + mf.Manifold.batch_hull([K.prism(square(SQ / 2).buffer(q(a), 12), H_SQ + a - 0.12, H_SQ + a), K.prism(square(SQ / 2).buffer(q(b), 12), H_SQ + b - 0.01, H_SQ + b)])
    return m + K.prism(square(SQ / 2), H_SQ - 0.5, H_TOP)


@lru_cache(None)
def screw_half(k):
    """가른 반쪽(로컬). k: 1 이면 b 가 + 쪽(멈춤 턱이 되는 쪽), -1 이면 - 쪽"""
    m = screw_blank() ^ (bx(-30, 30, 0, 30, 0, 260) if k > 0 else bx(-30, 30, -30, 0, 0, 260))
    m = m - (sweep(groove_sec(), A0 + 173, A1 - 173, G0) if k > 0 else sweep(groove_sec(), A0 - 7, A1 + 7, G0))      # 골의 두 끝은 가른 면: 앞쪽 반의 평평한 면이 골을 막는 턱이 됨
    r = K.FIT_D / 2
    cone = mf.CrossSection([[(0, -0.1), (r, -0.1), (r, 7.8), (0, 7.8 + r)]]).revolve(48).rotate((-90.0 * k, 0.0, 0.0))
    for h in H_DOW:
        m = m - cone.translate((0.0, 0.0, h))
    m = m - X.cyl(K.TURN_D / 2, -20, 20).rotate((90.0, 0.0, 0.0)).translate((0.0, 0.0, D_PIN))
    return tidy(m)


# ═════════════════ 스핀들(축이 원점, x = u) ═════════════════
RTIP = 4.2                                            # 센터 끝의 둥근 반지름
RCN = ZB + 0.4                                        # 센터 원뿔의 뿌리 반지름(바닥까지보다 조금 큼)
U_TIP = -(RCN + RTIP - RTIP * math.sqrt(2.0))         # 센터 끝
HALF = 30.0                                           # 센터 앞쪽 반의 반각(원본 23도): 원본처럼 뾰족해서 옆면이 앞에서 다 보임. 뒤쪽 반은 45도(서포트 없이 뽑으려고)


def cone_r(u):
    """센터 앞쪽 반의 반지름(끝의 둥근 데를 지난 뒤)"""
    a = HALF * DEG
    return RTIP * math.cos(a) + (u - (U_TIP + RTIP - RTIP * math.sin(a))) * math.tan(a)


def base():
    """바닥판과 어깨의 단면"""
    return Polygon([(-W + WK, -ZB), (W - WK, -ZB), (W, -ZB + WK), (W, -WT), (W - WT, 0.0), (-W + WT, 0.0), (-W, -WT), (-W, -ZB + WK)])


def back():
    """등까지 붙은 단면"""
    c = BF - 9.0
    return base().union(Polygon([(-DW, -1.0), (DW, -1.0), (DW, BF - c), (DW - c, BF), (-DW + c, BF), (-DW, BF - c)]))


def ticks():
    """눈금의 u: 긴 줄은 한 바퀴(8 mm)마다, 짧은 줄은 그 반"""
    return [(BX0 - XS0 + P / 2 * i, i % 2 == 0) for i in range(7)]


@lru_cache(None)
def spindle_local():
    a = np.linspace(0, math.pi / 4, 8)
    tip = [(RTIP * math.sin(t), U_TIP + RTIP - RTIP * math.cos(t)) for t in a]
    prof = [(0.0, 1.0), *[(float(r), float(h)) for r, h in tip], (RCN + 1.0, 1.0)]
    slim = [(0.0, 1.0)] + [(float(RTIP * math.sin(math.pi / 2 - v)), float(U_TIP + RTIP - RTIP * math.cos(math.pi / 2 - v))) for v in np.linspace(math.pi / 2, HALF * DEG, 12)] + [(float(cone_r(1.0)), 1.0)]
    body = lambda p: mf.CrossSection([p]).revolve(96).transform(M_AX)      # noqa: E731
    m = (xbar(base(), U_TIP - 1, LS) + xbar(back(), U_TIP - 2, U_CAV)) ^ ((body(prof) ^ bx(-60, 2, -60, 60, -60, 0.0)) + (body(slim) ^ bx(-60, 2, -60, 60, -0.01, 60)) + bx(0.0, LS + 1, -60, 60, -60, 60))
    m = m - xbar(circ(RB, n=48), U_CAV, LS + 1)
    fl = box(SLOT[0], -SLW, SLOT[1], SLW).buffer(-1.0).buffer(1.0, 12)
    m = m - K.prism(fl, SLF, 40.0)
    q = sweep(lambda a: ridge_sec(ridge_w(a)), FS - 7, FE + 7, G0 - XS0)
    m = m + (q.transform(M_AX) ^ xbar(circ(RB + 1.5), 0, LS) ^ bx(0, LS, -40, 40, -40, 0.0))
    g = unary_union([box(u - 0.4, -11.0 if big else -5.0, u + 0.4, 11.0 if big else 5.0) for u, big in ticks()])
    return tidy(m - K.prism(g, BF - 0.6, BF + 1))


# ═════════════════ 상자와 뚜껑(y 는 축에서, z 는 뒤판에서) ═════════════════
def bore(r, x0, x1, top=99.0):
    g = circ(r, n=48)
    return xbar(g.intersection(box(-40, -40, 40, top)), x0, x1).translate((0, 0, ZA))


@lru_cache(None)
def bores():
    q, h = RC + CJ, H_J
    prof = [(0, XR0 - 1), (q, XR0 - 1), (q, H_L - 1.7), (q + 1.7, H_L), (RP, H_L), (RP, h), (R2 + CJ + 1.7, h), (R2 + CJ, h + 1.7), (R2 + CJ, BX1 + 1), (0, BX1 + 1)]      # 턱의 방. 둥근 어깨를 비키는 모따기까지
    right = mf.CrossSection([[(float(a), float(b)) for a, b in prof]]).revolve(96).transform(M_AX).translate((0, 0, ZA))
    k = 0.27                                               # 모따기한 면끼리도 GAP 만큼 떨어지게 하는 양
    g = Polygon([(-YI + WK + k, -ZB - GAP), (YI - WK - k, -ZB - GAP), (YI, -ZB - GAP + WK + k), (YI, 60.0), (-YI, 60.0), (-YI, -ZB - GAP + WK + k)])
    return right, xbar(g, BXL + WL, XR0).translate((0, 0, ZA))


def lid_bore():
    """뚜껑 덩이에서 스핀들의 등과 어깨가 지나가는 데"""
    c = BF - 9.0
    k = GAP * math.tan(math.pi / 8)
    low = Polygon([(-W - 5, -40.0), (W + 5, -40.0), (W + 5, -5 - WT + GAP + k), (W - WT + k, GAP), (-W + WT - k, GAP), (-W - 5, -5 - WT + GAP + k)])      # 어깨와 그 비스듬한 모서리를 GAP 만큼 비킴
    g = low.union(Polygon([(-DW, -1.0), (DW, -1.0), (DW, BF - c), (DW - c, BF), (-DW + c, BF), (-DW, BF - c)]).buffer(GAP, join_style="mitre"))
    return xbar(g, BX0 - 1, XL1 + 0.01).translate((0, 0, ZA)) + xbar(low, XL1, XR0).translate((0, 0, ZA))


def foot():
    """뒤판에 붙는 날개: 심압대 몸체의 옆모습(팔각 창이 난 다리)"""
    g = Polygon([(-70, -78), (113, -78), (113, -34), (108, -20), (-59, -20), (-59, -27.5), (-70, -27.5)]).union(box(-112, 20, 113, 57)).union(box(-112, -50, -59, -20))
    c, w, h, k = 20.0, 66.0, 12.0, 6.0
    win = Polygon([(c - w + k, -50 - h), (c + w - k, -50 - h), (c + w, -50 - h + k), (c + w, -50 + h - k), (c + w - k, -50 + h), (c - w + k, -50 + h), (c - w, -50 + h - k), (c - w, -50 - h + k)])
    return g.buffer(-3).buffer(3).difference(win)


@lru_cache(None)
def frame_asm():
    m = bx(BXL, BX1, -YO, YO, 0.0, ZA - 0.2) + K.prism(foot(), 0.0, FL)
    m = m + bx(BXL, BX1, YI - 2, YO, 1.0, Z_F) + bx(BXL, BX1, -YO, 2 - YI, 1.0, Z_F) + bx(BXL, BXL + WL, -YO, YO, 1.0, Z_F)
    m = m - bores()[0] - bores()[1] - bx(XR0 - 1, BX1 + 1, 0.03 - YI, YI - 0.03, ZA - 0.2, 99)
    for x in X_K:
        m = m - yhole(K.FIT_D / 2 + 0.05, x, Z_K, 1)
    for h in H_B:
        x, y = K.hole(h)
        m = m - X.cyl(K.FIT_D / 2, -1, 20, x, y - YA, 48)
    return tidy(m)


YL = YI - 0.3                                         # 뚜껑의 반폭


def eye():
    """원본 모델의 눈 자리. 맞춘 점: 처음 자세의 너트 가운데"""
    return X.model_eye((2.2, 2.5, 5.4), (0.43, 2.1, 0.18), (G0 + P * (FS + FE) / 720, YA, ZA), SC)


def window_solid(w=0.0):
    """살창의 칸들: 원본의 눈 쪽으로 비스듬히 뚫음. w: 둘레로 넓어진 양"""
    e, out = eye(), []
    for (x0, x1), (y0, y1) in itertools.product(COLS_X, ROWS_Y):
        k, ky = (e[0] - (x0 + x1) / 2) / (e[2] - Z_L), (e[1] - YA - (y0 + y1) / 2) / (e[2] - Z_L)
        g = box(x0 - w, y0 - w, x1 + w, y1 + w).buffer(-WR).buffer(WR, 8)
        a = lambda z, t: K.prism(affinity.translate(g, k * (z - Z_L), ky * (z - Z_L)), z, z + t)      # noqa: E731,B023
        out.append(mf.Manifold.batch_hull([a(Z_L - 0.02, 0.01), a(Z_F + 0.02, 0.01)]))
    return mf.Manifold.batch_boolean(out, mf.OpType.Add)


@lru_cache(None)
def lid_asm():
    m = bx(XBL[0], BX1, -YL, YL, Z_L, Z_F)
    m = m + bx(*XBL, -YL + 0.02, YL - 0.02, Z_BL, Z_L + 1)
    m = m + bx(BX0, XL1, -YL + 0.02, YL - 0.02, ZA + LOW, Z_L + 1) + bx(XR0, BX1, -YL + 0.02, YL - 0.02, ZS, Z_L + 1)
    m = m - window_solid()
    for s in (1, -1):
        y0, y1 = sorted((s * 18.9, s * (YL - 0.02)))
        m = m + bx(*XGD, y0, y1, ZA + LOW, Z_F)
        y0, y1 = sorted((s * PY, s * (YL - 0.03)))
        for a, b in POST:
            m = m + bx(a, b, y0, y1, ZA + LOW, Z_F)
        y0, y1 = sorted((s * (RP + 2.2), s * (YL - 0.01)))
        m = m + bx(XL1 - 1, XR0 + 1, y0, y1, ZA + 8.0, Z_F) + bx(XBL[1] - 1, BX0 + 1, y0, y1, ZA + 8.0, Z_F)      # 옆 치마: 뚜껑이 앞으로 휘지 않게
    m = m - bores()[0] - lid_bore()
    m = m + (bx(*XSAD, -11.8, 11.8, ZA + 12.7, Z_L + 1) - bore(RC + CJ, XSAD[0] - 1, XSAD[1] + 1)) + bx(XGD[0], XSAD[0] + 1, -11.8, 11.8, ZA + RC + CJ + 0.05, Z_L + 1.1)
    r, y = KYR, np.linspace(0, math.pi / 2, 9)           # 잠금 턱: 뿌리를 둥글림
    side = [(KYW - 0.8, ZA + KYT), (KYW, ZA + KYT + 0.8)] + [(KYW + r - r * math.cos(t), Z_L + 0.02 - r + r * math.sin(t)) for t in y] + [(KYW + r, Z_L + 1)]
    m = m + xbar(Polygon(side + [(-a, b) for a, b in side[::-1]]), *KEY)
    for i in range(1, KEY_N):                             # 가는 틈: 둘레마다 벽 4겹이 생겨 턱의 속이 꽉 참
        x = KEY[0] + (KEY[1] - KEY[0]) * i / KEY_N
        m = m - bx(x - 0.15, x + 0.15, -KYW + 2.5, KYW - 2.5, ZA + KYT - 1, Z_L + 2.5)
    for x in X_K:
        m = m - yhole(K.FIT_D / 2, x, Z_K, -1)
    return tidy(m)


# ═════════════════ 바퀴(로컬: 나사 로컬과 같은 축) ═════════════════
def knob_prof():
    d, h = KRR - KR, 3.2                              # 뿌리의 둥글림: 옆으로 d, 높이로 h 인 타원
    return [(KR + d - d * math.sin(q), h - h * math.cos(q)) for q in np.linspace(0, math.pi / 2, 10)] + [(KR, KH - 0.8), (KR - 0.8, KH)]


@lru_cache(None)
def wheel_local():
    m = K.prism(circ(RD + 0.03, n=64), D0, D1)          # 손잡이 뿌리의 원과 테가 한 점에서 맞닿지 않게 0.03 크게
    m = m + mf.CrossSection([[(0.0, -0.2), (KRR, -0.2)] + [(float(a), float(b)) for a, b in knob_prof()] + [(0.0, KH)]]).revolve(64).translate((RK, 0.0, D1))
    m = m - K.prism(square(SQ / 2 + 0.35), D0 - 1, D1 + 1)
    q = square(SQ / 2 + 0.35).buffer(RQ + 0.9, 12)
    m = m - mf.Manifold.batch_hull([K.prism(q, D0 - 0.6, D0 - 0.5), K.prism(square(SQ / 2 + 0.35), D0 + RQ + 0.6, D0 + RQ + 0.7)])
    h = K.prism(drop(K.FIT_D / 2), -PIN_B[1] - 5, -PIN_B[0] + 1.5).rotate((90.0, 0.0, 0.0)).translate((0.0, 0.0, D_PIN))
    return tidy(m - h)


# ═════════════════ 조립 ═════════════════
M_UP = np.array([[0.0, 0, 1.0, 0], [1.0, 0, 0, YA], [0, 1.0, 0, ZA]])      # 로컬 (a, b, h) → 조립
LASH = GW - NW                                        # 나사산과 너트 산 사이에서 노는 양


def theta(t):
    """처음에서 t 바퀴 돌렸을 때 바퀴의 각(도). 위쪽이 앞으로 옴"""
    return 360.0 * t


def spin_x(t):
    """그때 스핀들 왼쪽 끝면의 x(너트 산이 골 한가운데)"""
    return XS0 - P * t


def up(m, th):
    return m.rotate((0.0, 0.0, th)).transform(M_UP)


def pin_local():
    return X.cyl(SKR, -PIN_B[1], -PIN_B[0]).rotate((90.0, 0.0, 0.0)).translate((0.0, 0.0, D_PIN))


def dowel_local(h):
    return X.cyl(SKR, -L_DOW / 2, L_DOW / 2).rotate((90.0, 0.0, 0.0)).translate((0.0, 0.0, h))


def movers(t, dth=0.0, dx=0.0):
    q = theta(t) + dth
    return {"나사 앞쪽 반": up(screw_half(1), q), "나사 뒤쪽 반": up(screw_half(-1), q), "바퀴": up(wheel_local(), q), "바퀴 핀": up(pin_local(), q),
            **{f"맞춤 꼬치 {i + 1}": up(dowel_local(h), q) for i, h in enumerate(H_DOW)}, "스핀들": spindle_local().translate((spin_x(t) + dx, YA, ZA))}


def screw_all(m):
    return m["나사 앞쪽 반"] + m["나사 뒤쪽 반"]


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in H_B:
        b = b - X.cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h))
    return b


@lru_cache(None)
def statics():
    st = {"상자": frame_asm().translate((0, YA, 0)), "살창 뚜껑": lid_asm().translate((0, YA, 0)), "뒤판": board_solid(), "바닥판": bx(-115, 115, 0, K.BASE_TOP, -30, 63)}
    st.update({f"받침 꼬치 {h}": X.cyl(SKR, SK_BACK, SK_BACK + L_AN, *K.hole(h)) for h in H_B})
    st.update({f"가로 꼬치 {i + 1}": X.cyl(SKR, -YO, -YO + L_CR).rotate((-90.0, 0.0, 0.0)).translate((x, YA, Z_K)) for i, x in enumerate(X_K)})
    return st


# ═════════════════ 뽑는 자세 ═════════════════
def flat(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


frame_print = lru_cache(None)(lambda: flat(frame_asm()))
lid_print = lru_cache(None)(lambda: flat(lid_asm().rotate((0.0, 180.0, 0.0))))
spindle_print = lru_cache(None)(lambda: flat(spindle_local()))
wheel_print = lru_cache(None)(lambda: flat(wheel_local()))
half_print = lru_cache(None)(lambda k: flat(screw_half(k).rotate((90.0 * k, 0.0, 0.0))))
PARTS = [
    dict(file="285-frame.stl", label="상자(심압대 몸체)", count=1, make=frame_print, pose="넓은 뒷면을 바닥에"),
    dict(file="285-lid.stl", label="살창 뚜껑", count=1, make=lid_print, pose="살창 면을 바닥에"),
    dict(file="285-spindle.stl", label="스핀들(미끄러지는 막대)", count=1, make=spindle_print, pose="눈금이 위로"),
    dict(file="285-screw-a.stl", label="나사 반쪽 하나", count=1, make=lambda: half_print(1), pose="가른 면을 바닥에"),
    dict(file="285-screw-b.stl", label="나사 반쪽 둘", count=1, make=lambda: half_print(-1), pose="가른 면을 바닥에"),
    dict(file="285-wheel.stl", label="손잡이 바퀴", count=1, make=wheel_print, pose="넓은 면을 바닥에"),
]


# ═════════════════ 손가락이 못 들어감 ═════════════════
def biggest_hole(g):
    """평면 모양의 빈 데에 들어가는 가장 큰 원의 지름"""
    out = 0.0
    for q in getattr(g, "geoms", [g]):
        if q.geom_type == "Polygon" and q.area > 1e-3:
            out = max(out, 2 * shapely.maximum_inscribed_circle(q, tolerance=0.01).length)
    return out


def closed(e):
    """살창의 모든 열의 위, 가운데, 아래 칸에서 뒷면의 여섯 자리(가운데와 가장자리)에 지름 7.5 공(살이 0.3 눌림)을 33방향으로 넣어 보기. 둘레 25 mm 의 뚜껑과 상자 옆벽까지. e: 살이 둘레로 가늘어진 양. (넣어 본 자리 수, 들어간 자리 수, 모든 칸에서 공이 지나는 폭의 최대)"""
    lid = lid_asm() - window_solid(e) if e else lid_asm()
    lid, eye_, n, bad = lid + bx(BXL, BX1, YI, YO, 0, Z_F) + bx(BXL, BX1, -YO, -YI, 0, Z_F) + bx(BXL, BXL + WL, -YO, YO, 0, Z_F), eye(), 0, 0
    wide = max((y1 - y0 + 2 * e) * math.cos(math.atan2(eye_[1] - YA - (y0 + y1) / 2, eye_[2] - Z_L)) for y0, y1 in ROWS_Y)
    for x0, x1 in COLS_X:
        part = lid ^ bx(x0 - 25, x1 + 25, -60, 60, Z_L - 8, Z_F)
        test = X.no_finger(lambda *_: [part])      # noqa: B023
        for (y0, y1), x, y in itertools.product(ROWS_Y[::2], np.linspace(x0, x1, 3), (0.5, 1.0)):
            n, bad = n + 1, bad + (not test(dict(d=7.5, path="", tin=0, e=0, center=(x, y0 + (y1 - y0) * y), tip=Z_L)))
    return n, bad, wide


def ends():
    """상자의 양 끝에서 스핀들과 나사 둘레의 빈 데에 들어가는 가장 큰 원 {면: (그린 대로, 저마다 0.3 가늘 때)}"""
    st, m, out = statics(), movers(2.0), {}
    turn = np.linalg.inv(np.vstack([np.array([[0.0, 0, 1.0, 0], [1.0, 0, 0, 0], [0, 1.0, 0, 0]]), [0, 0, 0, 1.0]]))[:3]      # (x, y, z) → (y, z, x)
    for nm, x, q in (("왼쪽 끝의 벽과 뚜껑 사이", BXL + WL + 0.15, m["스핀들"]), ("오른쪽 끝의 축 둘레", BX1 - 2.0, screw_all(m))):
        g = [K.D.man_slice(k.transform(turn), x).buffer(0) for k in (st["상자"], st["살창 뚜껑"], q)]
        win = box(YA - YO, 0, YA + YO, Z_F)
        if x < 0:                                         # 왼쪽은 막혀 있음: 앞에서 본 뚜껑 둘레의 틈
            g, win = [K.D.man_slice(st[k], (Z_L + Z_F) / 2).buffer(0) for k in ("상자", "살창 뚜껑")], box(BXL, YA - YO, XBL[1] - 0.5, YA + YO)
        out[nm] = tuple(biggest_hole(win.difference(unary_union([k.buffer(-e) if e else k for k in g]))) for e in (0.0, 0.3))
    return out


def outside():
    """상자 오른쪽 밖에서 도는 것: (손잡이가 쓸고 가는 반지름, 바퀴 판의 높이보다 오른쪽에 있는 안 움직이는 것의 부피, 바퀴와 상자·뒤판 사이)"""
    zone = bx(D0 - 0.6, 300, -50, 300, -100, 200)
    v = sum(X.hit(zone, m) for m in statics().values())
    q = K.to_mesh(wheel_local()).vertices
    w = up(wheel_local(), 0.0)
    return float(np.hypot(q[:, 0], q[:, 1]).max()), v, min(float(X.gap_of(w, statics()[k])) for k in ("상자", "살창 뚜껑", "뒤판", "바닥판"))


# ═════════════════ 손 힘과 잠김 ═════════════════
RM = (RN + RC) / 2                                    # 나사산이 닿는 데의 가운데 반지름
LAM = math.atan(S1 / RM)
RHO = 1.24e-6 * 9.81                                  # 무게(속까지 꽉 찬 것으로) N/mm3


def spin_contacts(t, e=0.0):
    """스핀들이 닿을 수 있는 자리 [(자리(축에서), 스핀들을 미는 법선, 틈)]"""
    x1, out, g, q = spin_x(t) + LS, [], GAP - 2 * e, math.sqrt(0.5)

    def add(x, y, z, a, b):
        for s in (1, -1):
            out.append(((x, s * y, z), (0, s * a, b), g))
    for x in (spin_x(t) + 1.0, x1):                               # 상자의 바닥, 옆벽, 그 사이의 비스듬한 면
        add(x, W - WK, -ZB, 0, 1)
        add(x, W, -ZB + WK, -1, 0)
        add(x, W, -WT, -1, 0)
        add(x, W - WK, -ZB, -q, q)
        add(x, W, -ZB + WK, -q, q)
    for x in {BX0, XL1, *XGD, *[v for k in POST for v in k]}:      # 뚜껑이 어깨를 앞에서 막는 데
        if x <= x1:
            add(x, W - WT, 0.0, 0, -1)
            add(x, PY, 0.0, 0, -1)
            add(x, W - WT, 0.0, -q, -q)
            add(x, W - WT - LOW + 0.46, LOW - 0.46, -q, -q)      # 뚜껑 끝이 닿는 데
    for x, z, s in itertools.product(KEY, (KYT, BF), (1, -1)):      # 긴 홈의 옆면과 잠금 턱
        out.append(((x, s * SLW, z), (0, s, 0), SLW - KYW - 2 * e))
    return out


def drive(d, mu, x, phi, r=RM):
    """나사산이 너트를 미는 힘(누르는 힘 1 뉴턴). d: +1 나올 때(왼쪽으로), -1 들어갈 때. phi: 닿는 각"""
    lam, a = math.atan(S1 / r), phi * DEG
    ax, tan = np.array([1.0, 0, 0]), np.array([0.0, -math.sin(a), math.cos(a)])
    n = d * (-math.cos(lam) * ax + math.sin(lam) * tan)
    f = d * (math.sin(lam) * ax + math.cos(lam) * tan)
    return np.array([x, r * math.cos(a), r * math.sin(a)]), n + mu * f


def drive_cases(t):
    x = spin_x(t) - XS0 + G0
    return [(x + P * (p + q) / 360, p) for p in sorted({*np.linspace(*TOUCH[0], 3), *np.linspace(*TOUCH[1], 5), *np.linspace(*TOUCH[2], 3)}) for q in (0.0, 360.0)]


def spin_solver(t, d, e=0.0):
    return X.Contacts(spin_contacts(t, e), load=((d, 0, 0), (spin_x(t) + U_TIP, 0.0, 0.0)), slide=(-d, 0, 0))


def spin_weight(t):
    return (np.array([0.0, -RHO * spindle_local().volume(), 0.0]), (spin_x(t) + LS * 0.45, 0.0, 0.0))


def spin_lock(e=0.0):
    """스핀들이 통 속에서 끼기 시작하는 마찰 {경우: 값}"""
    out = {}
    for d, t in itertools.product((1, -1), (0.0, TURNS / 2, TURNS)):
        C = spin_solver(t, d, e)
        k = ("나올 때" if d > 0 else "들어갈 때") + f" {t:.0f}바퀴 자리"
        for x, p in drive_cases(t):
            for r in (RN, RC):
                def ok(m):
                    q, f = drive(d, m, x, p, r)           # noqa: B023
                    return C.spare(m, [(f, q)]) > 0       # noqa: B023
                out[k] = min(out.get(k, 9.0), X.first_lock(ok))
    return out


def spin_push(mu, d, load, e=0.0):
    """센터 끝의 짐 load N 과 무게의 마찰을 이기는 데 드는 나사산의 누르는 힘: (가장 큰 값, (자리, 힘 벡터))"""
    best = (0.0, None)
    for t in (0.0, TURNS):
        C = spin_solver(t, d, e)
        L = [(np.array([d * load, 0.0, 0.0]), (spin_x(t) + U_TIP, 0.0, 0.0)), spin_weight(t)]
        for x, p in drive_cases(t):
            q, f = drive(d, mu, x, p, RC)
            N = C.need(mu, {"": (q, f)}, L)[""]
            if N > best[0]:
                best = (N, (q, f))
    return best


X_S, X_J = sum(XSAD) / 2, (H_J + BX1) / 2             # 나사를 받치는 두 데의 가운데
J = X.Journal(XSAD, (H_J, BX1), (RC, R2), front=(R2 + CJ + 1.7 + RL) / 2, back=(RC + CJ + 1.7 + RL) / 2)


def loc(v):
    """축에서 잰 조립 좌표 (x, y, z) → 나사 로컬 (a, b, h)"""
    return np.array([v[1], v[2], v[0]])


def hands():
    return X.pushes((RK, 0.0, KNOB_T - 7.5), (RK, 0.0, KNOB_T), (0.0, 1.0, 0.0))


def screw_weight():
    v = sum(m.volume() for m in (screw_half(1), screw_half(-1), wheel_local())) * RHO
    return [(np.array([-v, 0.0, 0.0]), (0.0, 0.0, 95.0))]


def hand_need(mu, load=1.0, e=0.0):
    """센터 끝에 load N 을 걸고 천천히 돌리는 손 힘 {경우: 값}(나올 때와 들어갈 때 가운데 큰 것)"""
    out = {}
    for d in (1, -1):
        N, q = spin_push(mu, d, load, e)
        if not math.isfinite(N):
            return {"스핀들이 낌": math.inf}
        L = screw_weight() + ([(loc(-N * q[1]), tuple(loc(q[0])))] if q is not None else [])
        for k, v in X.turn_need(J, mu, hands(), loads=L, e=max(e, 0.0)).items():
            out[k] = max(out.get(k, 0.0), v)
    return out


THREAD = tuple(itertools.product((180.0, 192.0, 203.0, 249.0, 270.0, 291.0, 337.0, 349.0, 360.0), (0.0, 360.0), (RN, RC)))
PUSH = [(d, t, th, tilt, phi) for d in (1, -1) for t in (0.0, TURNS) for th in range(0, 360, 30) for tilt, phi in [(0.0, 0.0), *[(15.0, 60.0 * k) for k in range(6)]]]


def wrench(F, p):
    F, p = np.asarray(F, float), np.asarray(p, float)
    return np.concatenate([F, np.cross(p - np.array([60.0, 0.0, 0.0]), F) / 60.0])


def twin(t, d, mu, e=0.0):
    """나사와 스핀들 두 몸의 접촉 모두 (열마다 스핀들의 힘 여섯과 나사의 힘 여섯, 틈). 나사의 왼쪽 끝은 앞에서만 뚜껑의 턱이 받고, 뒤에서는 스핀들 속에 얹힘. 모든 접촉에 같은 마찰"""
    A, G, no = [], [], np.zeros(6)
    vs, w, x0 = np.array([-S1 * d, 0.0, 0.0]), np.array([float(d), 0.0, 0.0]), spin_x(t)
    ray = lambda a: np.array([0.0, math.cos(a * DEG), math.sin(a * DEG)])      # noqa: E731

    def rub(n, v):
        v = v - v @ n * n
        k = np.linalg.norm(v)
        return n - mu * v / k if k > 1e-9 else n
    for p, n, g in spin_contacts(t, e):
        n = np.array(n, float) / np.linalg.norm(n)
        A.append(np.r_[wrench(rub(n, vs), p), no])
        G.append(g)
    for xs, R, angs in ((XSAD, RC, np.linspace(53.0, 127.0, 7)), ((XR0, H_L), RC, range(0, 360, 15)), ((H_J, BX1), R2, range(0, 360, 15))):      # 나사를 둘레로 받치는 데
        for x, a in itertools.product(xs, angs):
            p = np.array([x, 0.0, 0.0]) + R * ray(a)
            A.append(np.r_[no, wrench(rub(-ray(a), np.cross(w, p)), p)])
            G.append(CJ - 2 * e)
    for s, x, R in ((1.0, H_C0, J.back), (-1.0, H_C1, J.front)):      # 붙드는 턱의 두 면
        for a in range(0, 360, 30):
            p = np.array([x, 0.0, 0.0]) + R * ray(a)
            A.append(np.r_[no, wrench(rub(np.array([s, 0.0, 0.0]), np.cross(w, p)), p)])
            G.append(AX / 2 - 2 * e)
    inner = [(x, RC, RB - RC, a) for x in (max(XSAD[0], x0 + U_CAV), x0 + LS) for a in range(180, 361, 15)]
    inner += [(x0 - XS0 + G0 + P * (a + k) / 360, RR, RN - RR, a) for a in range(180, 361, 15) for k in (0, 360)]
    for x, R, g, a in inner:                              # 나사가 스핀들 속에 얹히는 데
        p = np.array([x, 0.0, 0.0]) + R * ray(a)
        f = rub(ray(a), vs - np.cross(w, p))
        A.append(np.r_[wrench(f, p), wrench(-f, p)])
        G.append(g - 2 * e)
    for a, k, R in THREAD:                                # 나사산이 너트를 미는 데: 어디가 닿는지는 셈이 고름
        p, f = drive(d, mu, x0 - XS0 + G0 + P * (a + k) / 360, a, R)
        A.append(np.r_[wrench(f, p), wrench(-f, p)])
        G.append(0.0)
    return np.array(A).T, np.maximum(G, 0.0) + 1e-6, np.r_[wrench((d, 0.0, 0.0), (x0 + U_TIP, 0.0, 0.0)), no]


def twin_spare(B, case, H, load):
    """손잡이 끝을 H 뉴턴으로 밀 때 센터 끝의 짐을 몇 뉴턴까지 더 미나(빼기면 잠김). load: 무게를 넣나"""
    d, t, th, tilt, phi = case
    u, v = np.array([0.0, math.cos(th * DEG), math.sin(th * DEG)]), np.array([0.0, -math.sin(th * DEG), math.cos(th * DEG)]) * d
    f = math.cos(tilt * DEG) * v + math.sin(tilt * DEG) * (math.cos(phi * DEG) * u + math.sin(phi * DEG) * np.array([1.0, 0.0, 0.0]))
    b = np.r_[np.zeros(6), H * wrench(f, RK * u + np.array([KNOB_T, 0.0, 0.0]))]
    if load:
        b = b + np.r_[wrench(*spin_weight(t)), wrench((0.0, screw_weight()[0][0][0], 0.0), (95.0, 0.0, 0.0))]
    q = X.lp_min(np.r_[B[1], 0.0, 0.0], np.column_stack([B[0], B[2], -B[2]]), -b)
    return -math.inf if q is None or q[0] is None else q[0][-2] - q[0][-1]


def twin_find(bad, lo, hi, tol, up):
    """672가지 가운데 하나라도 나쁘면 나쁨. up: 클수록 나쁨(마찰), 아니면 작을수록 나쁨(손 힘). (경계, 가장 나쁜 경우)"""
    left = PUSH
    while hi - lo > tol:
        m = (lo + hi) / 2
        q = [c for c in left if bad(m, c)]
        left = q or left
        lo, hi = ((lo, m) if q else (m, hi)) if up else ((m, hi) if q else (lo, m))
    return (lo if up else hi), left[0]


def twin_lock(e):
    get = lru_cache(None)(lambda t, d, mu: twin(t, d, mu, e))
    return twin_find(lambda mu, c: twin_spare(get(c[1], c[0], mu), c, 1.0, False) <= 0, 0.3, 1.3, 0.003, True)


def twin_hand(mu, e, top=300.0):
    get = lru_cache(None)(lambda t, d: twin(t, d, mu, e))
    return twin_find(lambda H, c: twin_spare(get(c[1], c[0]), c, H, True) < 1.0, 0.0, top if mu > 0.6 else 20.0, 0.02, False)


def twin_jobs():
    return dict(lock={e: twin_lock(e) for e in (0.0, 0.3, -0.3)}, hand={(m, e): twin_hand(m, e) for m, e in [*[(m, 0.0) for m in X.MUS], (0.5, 0.3), (0.5, -0.3)]})


def force_jobs():
    d = {}
    d["lock"] = {"손잡이": X.turn_lock(J, hands()), "스핀들": spin_lock()}
    d["lock_e"] = {e: min(spin_lock(e).values()) for e in (0.3, -0.3)}
    d["need"] = {"손잡이": {m: hand_need(m) for m in X.MUS}}
    d["need_e"] = {e: max(max(hand_need(m, 1.0, e).values()) for m in (0.2, 0.5)) for e in (0.3, -0.3)}
    return d


# ═════════════════ 힘 균형: 멈춘 채 바퀴 테에 50 뉴턴 ═════════════════
F_ = X.HOLD
T_, T_K = F_ * RD, F_ * RK                            # 바퀴 테를 잡고, 손잡이를 밀 때의 돌림힘
N_STOP = T_ / RM                                      # 너트 산의 끝 면이 고르게 받는 힘(뒤로)
N_KEY = T_ / BF                                       # 스핀들을 잠금 턱 혼자 막는다고 볼 때 긴 홈의 앞 모서리가 턱을 미는 힘(실제로는 바닥판이 먼저 받음)


def stop_axial():
    """멈춘 채 T_ 로 계속 돌릴 때 나사산 옆면이 스핀들을 미는 가장 큰 힘(마찰 0.02~0.77). 스핀들은 너트 산의 끝에서 곧게 뒤로 밀리고(y = RM), 바닥판이 그 양옆(y = 22 까지)에서 같은 힘으로 받음. 멈춤 면과 바닥의 마찰이 모두 스핀들을 붙든다고 보고, 돌림힘을 멈춤 면과 옆면이 나눠 받는 힘 균형"""
    out = []
    for mu in np.arange(0.02, 0.771, 0.01):
        out.append(mu * 2 * N_STOP / (1 + mu * math.tan(LAM + math.atan(mu))))
    return max(out)


N_AX = stop_axial()


# ═════════════════ 부러지지 않음 ═════════════════
def half_section(kind):
    if kind == "네모":
        q = SQ / 2
        return square(q).intersection(box(-q, 0, q, q))
    return circ(kind, n=64).intersection(box(-50, 0, 50, 50))


def shaft(kind, M, T, kt=1.5, hole=0.0, share=0.5):
    """두 쪽이 서로 안 붙은 것으로 보고 굽힘 M 은 반씩, 비틀림 T 는 share 만큼 받는 반쪽의 폰 미제스 응력. 벽 4겹만"""
    g = X.shell(half_section(kind))
    if hole:
        g = g.difference(box(-hole / 2, -1, hole / 2, 60))
    z = 2 * min(X.zmod_axis(g, a) for a in range(0, 180, 15))
    w = SQ / 2 if kind == "네모" else kind
    tau = T * share / ((0.246 * 2 * w * w * w) if kind == "네모" else 0.35 * w ** 3) / (1.0 if not hole else 0.6)
    return kt * math.sqrt((M / z) ** 2 + 3 * tau ** 2)


def knob_moment(x):
    """손잡이 끝을 옆으로 50 뉴턴 밀 때 x 자리에서 나사가 받는 굽힘"""
    return F_ * (KNOB_T - x) if x >= X_J else F_ * (KNOB_T - X_J) * max(x - X_S, 0.0) / (X_J - X_S)


def stop_moment(x):
    """멈춤 면이 나사를 앞으로 밀 때의 굽힘: 왼쪽 턱과 오른쪽 축 자리가 받침(가까운 둘레 턱은 안 셈)"""
    a, b = X_S, X_J
    return max(N_STOP * ((b - s) * (x - a) if x < s else (s - a) * (b - x)) / (b - a) for s in (G0 + P * A0 / 360, G0 + P * A1 / 360) if a < x < b)


def st_shaft():
    M, S = knob_moment, stop_moment
    kj = X.shoulder_kt(2 * RL, 2 * R2, RJ)
    xs = np.linspace(G0 + P * A0 / 360, G0 + P * A1 / 360, 12)
    return [("손잡이 둘레의 판", X.beta_post(F_ * KH, KRR, D1 - D0), X.LIM_P), ("나사의 네모 끝(두 쪽이 따로 버팀)", max(shaft("네모", M(H_SQ), T_K), shaft("네모", F_ * (D1 - H_SQ), T_)), X.LIM_P),
            ("나사의 축 자리", max(shaft(R2, M(X_J), T_K), shaft(R2, F_ * (D1 - X_J), T_)), X.LIM_P), (f"붙드는 턱의 뿌리(둥글림 {RJ:g}, 모이는 배 {kj:.2f})", max(shaft(R2, M(H_C1), T_K, kj), shaft(R2, S(H_C1), T_, kj)), X.LIM_P),
            ("나사의 골(손잡이를 옆으로 밀며)", max(shaft(RR, M(x) + S(x) * T_K / T_, T_K) for x in xs), X.LIM_P), ("나사의 골(테를 돌려 멈춤에서)", max(shaft(RR, S(x), T_) for x in xs), X.LIM_P),
            ("나사 반쪽 하나가 돌림힘을 다 받을 때", max(shaft(RR, S(x), T_, share=1.0) for x in xs[:4]), X.LIM_P),
            ("맞춤 꼬치 구멍 가장자리(평균의 3배)", max(shaft(RR if h < XR0 else R2, M(h) + S(h) * T_K / T_, T_K, 3.0, K.FIT_D) if h < XR0 else shaft(RL, max(M(h), S(h)), T_, 3.0, K.FIT_D) for h in H_DOW), X.LIM_P),
            ("너트 산의 끝 면(멈춤에서 눌림)", N_STOP / ((RC - RN) * NW - 0.28), X.LIM_P), ("받침 날개", X.PEG_LIM * 15.0 / X.slab(10.0, FL), X.LIM_P)]


def spin_section(u):
    m = spindle_local().transform(np.linalg.inv(np.vstack([M_AX, [0, 0, 0, 1.0]]))[:3])
    return K.D.man_slice(m, u).buffer(0)


def st_spin():
    """센터 끝을 50 뉴턴으로 위아래나 앞뒤로 밀 때(가장 많이 나온 자세) 스핀들의 굽힘"""
    tip, out = spin_x(TURNS) + U_TIP, []
    M0, end = F_ * (BX0 + 5.0 - tip), spin_x(TURNS) + LS
    for nm, u0, u1, kt in (("눈금이 있는 데", 5.0, 32.0, 1.5), ("긴 홈이 있는 데", 35.0, 75.0, 1.5), ("속이 빈 데", 82.0, 112.0, 1.5), ("너트", 116.0, 156.0, 1.5)):
        v = 0.0
        for u in np.linspace(u0, u1, 5):
            g = X.shell(spin_section(float(u)))
            x = spin_x(TURNS) + u
            v = max(v, kt * M0 * min(1.0, max(end - x, 0.0) / (end - BX0 - 5.0)) / min(X.zmod_axis(g, a) for a in (0.0, 90.0)))
        out.append((f"스핀들의 {nm}", v, X.LIM_P))
    return out


def st_pin():
    """네모 끝의 핀 구멍과 둥근 뿌리: 나사 반쪽 하나를 넓은 쪽에서 본 윤곽으로. 손잡이 끝을 50 뉴턴으로 옆으로 밀 때 두 쪽이 반씩. 바퀴가 도와주는 것은 안 셈"""
    q, y0 = SQ / 2, H_SQ - 16.0
    t = np.linspace(0, math.pi / 2, 9)
    side = [(R2, y0), (R2, H_SQ)] + [(q + RQ - RQ * math.sin(a), H_SQ + RQ - RQ * math.cos(a)) for a in t] + [(q, KNOB_T)]
    g = Polygon(side + [(-x, y) for x, y in side[::-1]]).buffer(0).difference(circ(K.TURN_D / 2, (0.0, D_PIN)))

    def thick(x, y):
        x = np.abs(x)
        return np.where(y < H_SQ, np.sqrt(np.maximum(R2 ** 2 - x ** 2, 16.0)), np.where(x > q - 3, q - 3 + np.sqrt(np.maximum(9.0 - np.minimum(x - q + 3, 3.0) ** 2, 0.0)), q))
    return X.plane_fe(g, [("edge", (0.0, KNOB_T), (F_ / 2, 0.0), 8.0)], [(box(-R2 - 1, y0 - 1, R2 + 1, y0 + 0.01), 1, 1)], thick, lim=X.LIM_P, cells=3000)


def st_disc():
    """나사의 네모 끝이 바퀴 판을 비틀 때(테를 50 뉴턴으로): 네 면이 돌림힘을 나눠 밀고 둘레가 버팀(구멍 둘레를 잘게 보려고 반지름 24 까지만 자름). 핀 구멍만큼 얇음"""
    q = SQ / 2 + 0.35
    f, a = T_ / 4 / 5.0, 5.0
    L = [("edge", (q, a), (f, 0.0), 1.0), ("edge", (-q, -a), (-f, 0.0), 1.0), ("edge", (-a, q), (0.0, f), 1.0), ("edge", (a, -q), (0.0, -f), 1.0)]
    return X.plane_fe(circ(24.0, n=64).difference(square(q)), L, [(circ(25.0).difference(circ(23.95)), 1, 1)], lambda x, y: (D1 - D0) - np.where(np.abs(x) < K.FIT_D / 2, K.FIT_D, 0.0), lim=X.LIM_P, cells=2400)


def st_knob():
    prof = [(a, b + 5.0) for a, b in [(KRR, 0.0)] + knob_prof()[1:-1]]
    return X.post_fe(prof, [], 5.0, 0.0, lambda z: F_ * (5.0 + KH - z), {"뿌리": (5.0, 12.0)}, pull=F_)["뿌리"]


def reach(r):
    """한 줄에서 힘을 받는 데의 길이(반지름 r): 닿는 데마다 양옆으로 산 높이의 반씩만 퍼진다고 봄"""
    return sum(b - a for a, b in TOUCH) * DEG * r + 4 * (RC - RR) / 2


def st_thread():
    """나사산 뿌리: 멈출 때 옆면의 힘을 한 줄의 닿는 데만 다 받음"""
    h, t2 = RC - RR, (P - GW) / 2
    a = np.linspace(0, math.pi / 2, 9)
    top = [(RR + RT - RT * math.sin(t), t2 + RT - RT * math.cos(t)) for t in a[::-1]]
    g = Polygon([(RR - 6, -8), (RR, -8)] + [(x, -y) for x, y in top] + [(RC, -t2), (RC, t2)] + top[::-1] + [(RR, 8), (RR - 6, 8)])
    return X.plane_fe(g, [("edge", ((RN + RC) / 2 + h / 4, t2), (0.0, -N_AX), 0.6)], [(box(RR - 6.1, -8, RR - 5.5, 8), 1, 1)], lambda x, y: reach(np.maximum(x, 5.0)), skin=False, lim=X.LIM_P, cells=700)


def st_ridge():
    """너트 산 뿌리: 같은 힘을 한 줄의 닿는 데(깎지 않은 데)만 다 받음"""
    g = Polygon(ridge_sec(n=17)).union(box(RB, -9, ZB, 9)).buffer(0)
    return X.plane_fe(g, [("edge", (RN + 1.2, NW / 2), (0.0, -N_AX), 0.6)], [(box(RB - 0.1, 8.5, ZB + 1, 9.1), 1, 1), (box(RB - 0.1, -9.1, ZB + 1, -8.5), 1, 1)], lambda x, y: sum(b - a for a, b in TOUCH) * DEG * x, skin=False, lim=X.LIM_X, cells=900)


def st_stop():
    """멈출 때 너트 산의 끝 면이 뒤로 눌림: 스핀들 너트 자리의 단면(산은 제 두께, 몸은 산의 양옆으로 4 mm 씩). 산의 맨 끝 4 mm 는 곧게 눌리기만 해 끝 면의 눌림으로 따로 봄"""
    g = base().difference(circ(RN))
    return X.plane_fe(g, [("edge", (-RM, 0.0), (0.0, -N_STOP), (RC - RN) / 2)], [(box(-W, -ZB - 1, W, -ZB + 0.01), 1, 1)], lambda x, y: np.where(np.hypot(x, y) < RB, NW, NW + 8.0), lim=X.LIM_X, near=(RC - RN) / 2, ban=[box(-RB, -4.0, 0, 0)], cells=900)


def st_key():
    """잠금 턱: 긴 홈의 앞 모서리가 옆으로 밂."""
    r, w = KYR, KYW
    y = np.linspace(0, math.pi / 2, 9)
    side = [(w - 0.8, KYT), (w, KYT + 0.8)] + [(w + r - r * math.cos(t), Z_L - ZA - r + r * math.sin(t)) for t in y] + [(24.5, Z_L - ZA), (24.5, Z_F - ZA)]
    g = Polygon(side + [(-a, b) for a, b in side[::-1]]).buffer(0)
    L, one = KEY[1] - KEY[0] - 0.3 * (KEY_N - 1), 2.4      # 틈으로 나뉜 살은 저마다 3 mm 아래라 벽 4겹으로 꽉 참: 그 두께에서 2.4 mm 만큼과 그 몫의 힘으로 풂
    return X.plane_fe(g, [("edge", (w, BF), (-N_KEY * one / L, 0.0), 1.0)], [(box(24.0, 0, 26, 40), 1, 1), (box(-26, 0, -24.0, 40), 1, 1)],
                      one, lim=X.LIM_X, cells=2800)


def lid_plate():
    """살창을 손끝 50 뉴턴으로 아무 데나 누름(공통 판 셈). 뚜껑은 가로 꼬치에만 걸려 있어서 받침은 꼬치가 덩이를 지나는 줄뿐. 옆 치마와 다리는 도와주지만 세지 않음(판의 두께만). 양 끝 덩이와 가운데 안내는 꼬치까지 이어진 두꺼운 살"""
    y = YL - 0.05
    out = box(XBL[0], -y, BX1, y)
    win = K.D.man_slice(window_solid(), (Z_L + Z_F) / 2)
    win = [g for g in getattr(win, "geoms", [win])]
    t, k = Z_F - Z_L, Z_F - Z_K + K.FIT_D / 2 + 2.0
    thick = [(None, t), (box(BX0 + 0.5, -y, XL1, y), k), (box(XR0, -y, BX1, y), k), (box(XBL[0], -y, XBL[1], y), k)]
    line = lambda x, a, b: ("받침", LineString([(x, a), (x, b)]))      # noqa: E731
    sup = [line(X_K[0], -y, y), line(X_K[1], -y, y), line(X_K[3], -y, y), line(X_K[2], -y, -18.9), line(X_K[2], 18.9, y)]      # 가운데 안내는 꼬치의 한가운데라 꼬치가 휘므로 받침으로 안 셈
    return out, win, thick, sup


def st_poke():
    return XP.worst_poke(*lid_plate(), lim=X.LIM_P)


def st_more():
    """덧붙인 셈: 상자 왼쪽 벽을 손끝으로 밀 때, 멈춤에서 나사가 뚜껑을 안에서 밀 때, 멈춤에서 너트 산의 끝을 산 끝까지 다 볼 때"""
    y, z0 = YI, ZA - ZB - GAP
    side = [("받침", LineString([(-y, Z_F), (-y, z0), (y, z0), (y, Z_F)]))]
    wall = max((XP.plate_fe(box(-y, z0, y, Z_F), [], WL, side, [(c, F_, 10.0)], lim=X.LIM_X) for c in ((0.0, Z_F - 5), (18.0, Z_F - 5), (0.0, 35.0))), key=lambda q: q["s"])
    out, win, thick, sup = lid_plate()
    push = [XP.plate_fe(out, win, thick, sup, [(q, N_STOP)], lim=X.LIM_P) for q in (box(*XSAD[:1], -11.8, XSAD[1], 11.8), box(XR0 + 0.2, -9.0, H_L, 9.0))]
    tip = X.plane_fe(base().difference(circ(RN)), [("edge", (-RM, 0.0), (0.0, -N_STOP), (RC - RN) / 2)], [(box(-W, -ZB - 1, W, -ZB + 0.01), 1, 1)], lambda a, b: np.where(np.hypot(a, b) < RB, NW, NW + 8.0), lim=X.LIM_P, cells=900)
    return dict(wall=wall, push=max(push, key=lambda q: q["s"]), tip=tip)


def lid_loads():
    """뚜껑을 앞으로 미는 힘 {경우: (힘, x)}: 멈춤에서 나사가(왼쪽 턱, 오른쪽 받침의 왼쪽 끝), 손잡이 끝과 센터 끝을 앞으로 당길 때"""
    tip, end = spin_x(TURNS) + U_TIP, spin_x(TURNS) + LS
    return {"나온 끝에서 멈춤": (N_STOP, X_S), "들어간 끝에서 멈춤": (N_STOP, XR0 + 2.0), "손잡이를 당김": (F_ * (KNOB_T - X_S) / (X_J - X_S), X_J), "센터를 당김": (F_ * (end - tip) / (end - BX0), BX0 + 1.0)}


def pin_shares():
    """앞으로 미는 힘을 가까운 두 가로 꼬치가 나눔: (꼬치 하나의 가장 큰 힘, 뚜껑의 가장 큰 굽힘)"""
    F = M = 0.0
    for f, x in lid_loads().values():
        i = min(max(int(np.searchsorted(X_K, x)), 1), len(X_K) - 1)
        a, b = X_K[i - 1], X_K[i]
        ra, rb = f * (b - x) / (b - a), f * (x - a) / (b - a)
        F = max(F, abs(ra), abs(rb))
        M = max(M, f * abs((b - x) * (x - a)) / (b - a) if a <= x <= b else f * min(abs(x - a), abs(x - b)))
    return F, M


def wall_load():
    """가로 꼬치의 한쪽 끝이 옆벽을 앞으로 당기는 가장 큰 힘: 앞으로 미는 힘의 반(센터를 당길 때는 한쪽 모서리에 다 걸리는 것까지), 또는 잠금 턱이 옆으로 밀려 뚜껑이 뒤집히려는 힘"""
    F, _ = pin_shares()
    return max(F * (YO + 13.0) / (2 * YO), N_KEY * (Z_F - ZA - BF) / (2 * YI))


def st_box():
    m = lid_asm().transform(np.linalg.inv(np.vstack([M_AX, [0, 0, 0, 1.0]]))[:3])
    zs = [x for x in np.arange(XL1 + 3, XR0 - 1, 3.0)]
    z = min(X.zmod_axis(X.shell(K.D.man_slice(m, float(h)).buffer(0)), 0.0) for h in zs)
    F, M = pin_shares()
    return [("뚜껑 전체(앞으로 밀 때)", 1.5 * M / z, X.LIM_P), ("가로 꼬치", X.skewer(wall_load(), 0.3 + 0.35 + 2.0, K.SKEWER_D, "외팔"), X.LIM_SK)]


def st_wall():
    """가로 꼬치가 옆벽의 구멍을 앞으로 밂(벽은 세워 뽑음). 45도 지붕의 꼭대기는 노즐이 남기는 둥글림 0.5. 둥근 데가 지붕으로 바뀌는 두 자리는 짐이 뚝 끊겨 값이 안 멈추는 눌린 자국이라 둘레 0.6 mm 를 안 봄(꼭대기와 옆은 봄)"""
    a = K.FIT_D / 2 + 0.05
    q = affinity.translate(drop(a, 64).buffer(-0.5, 16).buffer(0.5, 16), 0.0, Z_K)
    t = a / math.sqrt(2.0)
    return X.plane_fe(box(-8.3, Z_K - 9, 9, Z_F).difference(q), [("bore", (0.0, Z_K), (0.0, wall_load()), a)], [(box(-9, Z_K - 10, 10, Z_K - 8), 1, 1)], YO - YI, skin=False, lim=X.LIM_X, near=0.5,
                      ban=[circ(0.1, (s * (t - 0.2), Z_K + t + 0.2)) for s in (1, -1)], cells=1500)


# ═════════════════ 움직임, 헛도는 양, 멈춤 ═════════════════
def touch(m, others, d):
    """축을 따라 d 쪽으로 옮겨 겹치기 시작하는 거리(0.01 mm 까지)"""
    lo, hi = 0.0, 3.0
    while hi - lo > 0.01:
        t = (lo + hi) / 2
        lo, hi = (lo, t) if sum(X.hit(m.translate((d * t, 0.0, 0.0)), o) for o in others) > 1e-4 else (t, hi)
    return lo


def measure():
    out = []
    for t in np.linspace(0.02, TURNS - 0.02, 14):
        m = movers(float(t))
        w = [m["나사 앞쪽 반"], m["나사 뒤쪽 반"]]
        out.append((float(t), spin_x(t) - touch(m["스핀들"], w, -1.0), spin_x(t) + touch(m["스핀들"], w, 1.0)))
    stop = {}
    for nm, t, s in (("들어간 끝", 0.0, -1), ("나온 끝", TURNS, 1)):
        q = []
        for dx in (-0.6, 0.0, 0.6):
            hit = []
            for a in (-4.0, -2.0, 2.0, 6.0):
                m = movers(t, s * a, dx)
                hit.append(X.hit(m["스핀들"], m["나사 앞쪽 반"]) + X.hit(m["스핀들"], m["나사 뒤쪽 반"]))
            q.append(hit)
        stop[nm] = q
    w = screw_all(movers(0.0))
    st = [statics()["상자"], statics()["살창 뚜껑"]]
    p = spindle_local().translate((spin_x(2.0), YA, ZA))
    turn = [0.0, 0.0]
    for i, s in enumerate((1, -1)):                      # 잠금 턱이 막을 때까지 스핀들이 도는 각
        lo, hi = 0.0, 20.0
        while hi - lo > 0.02:
            q = (lo + hi) / 2
            r = p.translate((0, -YA, -ZA)).rotate((s * q, 0.0, 0.0)).translate((0, YA, ZA))
            lo, hi = (lo, q) if X.hit(r, st[0]) + X.hit(r, st[1]) > 1e-3 else (q, hi)
        turn[i] = lo
    lo, hi = 0.0, 20.0                                   # 바닥판이 없다고 보고 잠금 턱만으로
    key = st[1] ^ bx(KEY[0] - 1, KEY[1] + 1, YA - KYW - 0.2, YA + KYW + 0.2, 0.0, ZA + BF + 2)
    while hi - lo > 0.02:
        q = (lo + hi) / 2
        lo, hi = (lo, q) if X.hit(p.translate((0, -YA, -ZA)).rotate((q, 0.0, 0.0)).translate((0, YA, ZA)), key) > 1e-3 else (q, hi)
    return dict(rows=out, stop=stop, axial=(touch(w, st, -1.0), touch(w, st, 1.0)), turn=turn, key=lo)


def plans():
    """둘레로 0.3 씩 통통할 때 스치는 짝: 앞에서, 위에서, 옆에서 자른 윤곽"""
    st, out = statics(), {}
    top = lambda m, y: K.D.man_slice(m.rotate((90.0, 0.0, 0.0)), y).buffer(0)          # noqa: E731  (x, -z)
    front = lambda m, z: K.D.man_slice(m, z).buffer(0)      # noqa: E731
    turn = np.array([[0.0, 1.0, 0, 0], [0, 0, 1.0, 0], [1.0, 0, 0, 0]])
    side = lambda m, x: K.D.man_slice(m.transform(turn), x).buffer(0)      # noqa: E731  (y, z)
    fix = lambda f, a: unary_union([f(st["상자"], a), f(st["살창 뚜껑"], a)])           # noqa: E731
    add = lambda k, a, b: out.setdefault(k, []).append((a, b)) if not (a.is_empty or b.is_empty) else None          # noqa: E731
    for t in np.linspace(0, TURNS, 9) + 0.0:
        m = movers(float(t))
        w = screw_all(m)
        for f, vals in ((front, (ZA - 12.3, ZA - 6.0, ZA - 0.6, ZA + 6.0, ZA + 11.0)), (top, (YA - 14.0, YA - 8.0, YA, YA + 6.0, YA + 14.0)), (side, (-116.0, -85.0, -55.0, -23.0, 15.0, 21.0, 43.0, 60.0, 98.0, 102.5, 115.0))):
            for v in vals:
                a, b, c = f(w, v), f(m["스핀들"], v), fix(f, v)
                add("나사와 상자, 뚜껑", a, c)
                add("스핀들과 상자, 뚜껑", b, c)
                if f is not side and 0.0 < t < TURNS:
                    add("나사와 스핀들", a, b)
        add("바퀴와 상자, 뒤판", top(m["바퀴"], YA + 3.0), unary_union([fix(top, YA + 3.0), top(st["뒤판"], YA + 3.0)]))
    return X.side_gap(out), {k: min(a.distance(b) for a, b in q) for k, q in out.items()}


# ═════════════════ 끼임(앞에서 본 모습): 밖에서 움직이는 것은 바퀴와 손잡이뿐. 스핀들과 센터는 끝까지 나와도 상자와 살창 속(closed 와 센터 자리 검사) ═════════════════
def nip_bodies(e):
    fat = lambda g: g.buffer(e) if e else g      # noqa: E731
    out = {"바퀴": ("W", fat(box(D0, -RD, D1, RD)), ZA + RD), "손잡이": ("W", fat(box(D1 - 0.5, -RK - KRR, KNOB_T, RK + KRR)), ZA + RK + KR),
           "상자와 뚜껑의 위": ("fix", fat(box(BXL, W + 0.6, BX1, YO)), Z_F), "상자와 뚜껑의 아래": ("fix", fat(box(BXL, -YO, BX1, -W - 0.6)), Z_F),
           "뚜껑 앞면": ("fix", fat(box(BXL, -YO, BX1, YO)), Z_F), "받침 날개": ("fix", fat(foot()), FL),
           "뒤판": ("fix", fat(box(K.BOARD_X[0], K.BASE_TOP - YA, K.BOARD_X[1], K.BOARD_Y[1] - YA)), 0.0), "바닥판": ("fix", box(-115, -YA, 115, K.BASE_TOP - YA), 63.0)}
    for i, x in enumerate(X_K):
        out[f"가로 꼬치 {i + 1}"] = ("fix", box(x - SKR, -YO, x + SKR, -YO + L_CR), Z_K + SKR)
    return out


def nip():
    ln = lambda e: max(AX - 2 * e, 0.1)      # noqa: E731
    tilt = lambda e: max(math.degrees(2 * (CJ - 2 * e) / (X_J - X_S)), 0.02)      # noqa: E731
    paths = [X.Path("바퀴를 당겼다 밀었다 함", lambda t, e: {"W": (0.0, (t, 0.0))}, 0.0, ln, "swing", hand=[("W", (KNOB_T, 0.0))], same="축의 놀음만큼 곧게 오감"),
             X.Path("손잡이를 옆으로 밀어 나사가 기욺", lambda t, e: {"W": (t, (0.0, 0.0))}, lambda e: -tilt(e), tilt, "swing", hand=[("W", (KNOB_T, 0.0))], same="축 받침의 틈만큼 기욺")]
    return X.Pinch(nip_bodies, paths, no_play={"W": "놀음과 기울기를 길 자체로 봄"})


# ═════════════════ 보임, 받침 꼬치, 조립 ═════════════════
def see():
    def crest(t):
        out = []
        for a in np.arange(A0, A1 - 360, 5.0):            # 나사산은 골보다 반 칸 오른쪽
            q = (a + theta(t)) * DEG
            if math.sin(q) > 0.4:
                out.append((G0 + P * a / 360 + P / 2, YA + (RC + 0.05) * math.cos(q), ZA + (RC + 0.05) * math.sin(q)))
        return out

    def nut(t):
        x = spin_x(t)
        out = [(x + u, YA + s * y, ZA + 0.05) for u in np.arange(U_NUT + 1, LS, 2.0) for y in (16.7, 18.0, 19.3) for s in (1, -1)]
        return out + [(x - XS0 + G0 + P * p / 360 + d, YA + s * r, ZA + 0.05) for p, s in ((180, -1), (540, -1), (360, 1), (720, 1)) for d in (-1.2, 0.0, 1.2) for r in (13.0, 14.2, 15.2)]

    def slot(t):
        return [(spin_x(t) + u, YA + s * y, ZA + BF + 0.05) for u in np.arange(SLOT[0] + 1, SLOT[1], 1.5) for y in (10.1, 10.9) for s in (1, -1)]

    def center(t):
        return [(spin_x(t) + u, YA + (cone_r(u) + 0.05) * math.cos(a * DEG), ZA + (cone_r(u) + 0.05) * math.sin(a * DEG)) for u in np.arange(-15.0, -10.0, 1.0) for a in range(30, 151, 15)]

    def knob(t):
        q = theta(t) * DEG
        c = (YA + RK * math.cos(q), ZA + RK * math.sin(q))
        return [(KNOB_T + 0.05, c[0] + r * math.cos(a), c[1] + r * math.sin(a)) for r in (3.0, 7.0) for a in np.radians(range(0, 360, 45))]
    sol = lambda t: [v for k, v in statics().items() if k not in ("뒤판", "바닥판") and not k.startswith("받침")] + list(movers(t).values())      # noqa: E731
    return X.seen({"나사산": crest, "너트의 잘린 면": nut, "긴 홈의 가장자리": slot, "센터": center, "바퀴의 손잡이": knob}, sol, np.linspace(0.0, TURNS, 9), eye())


def pulls():
    P_ = [(KNOB_T, YA + (RK + KR) * math.cos(a), ZA + (RK + KR) * math.sin(a)) for a in np.radians(range(0, 360, 15))]
    x0 = spin_x(TURNS) + U_TIP
    f = affinity.translate(foot().union(box(BXL, -YO, BX1, YO)), 0.0, YA)
    return X.anchor_pull(f, [K.hole(h) for h in H_B], {"손잡이 끝": P_, "센터 끝": [(x0, YA, ZA)], "뚜껑의 네 귀": [(a, YA + b, Z_F) for a in (BXL, BX1) for b in (-YO, YO)]})


def solids_rows():
    st, m = statics(), movers(1.0)
    board = [v for k, v in st.items() if k in ("뒤판", "바닥판")]
    pegs = [v for k, v in st.items() if k.startswith("받침")]
    asm = X.assembly(board, [("상자", st["상자"], (0, 0, 1), 60.0), *[(f"받침 꼬치 {h}", st[f"받침 꼬치 {h}"], (0, 0, 1), 40.0) for h in H_B]])
    s, sp = screw_all(m), m["스핀들"]
    asm += X.assembly([sp], [("나사를 스핀들에", s, (0, 0, 1), 40.0)])
    asm += X.assembly([*board, *pegs, st["상자"]], [("나사와 스핀들을 함께", s + sp, (0, 0, 1), 60.0), ("뚜껑", st["살창 뚜껑"], (0, 0, 1), 60.0),
                                                     *[(f"가로 꼬치 {i + 1}", st[f"가로 꼬치 {i + 1}"], (0, 1, 0), 64.0) for i in range(len(X_K))], ("바퀴", m["바퀴"], (1, 0, 0), 30.0)])
    q = up(X.cyl(0.1, 0, 1, 0.0, 1.0), theta(1.0)).bounding_box(), up(X.cyl(0.1, 0, 1, 0.0, 0.0), theta(1.0)).bounding_box()
    d = tuple(np.array(q[0][:3]) - np.array(q[1][:3]))
    asm.append(("바퀴 핀", X.slide_in(m["바퀴 핀"], [m["바퀴"], m["나사 앞쪽 반"], m["나사 뒤쪽 반"], st["상자"], st["뒤판"], st["바닥판"]], d, 60.0)))
    box_ = [st["상자"], st["살창 뚜껑"]]
    keep = {"뚜껑이 앞으로": X.first_stop(st["살창 뚜껑"], [st[f"가로 꼬치 {i + 1}"] for i in range(len(X_K))]), "나사가 오른쪽으로": X.first_stop(s, box_, (1, 0, 0)), "나사가 왼쪽으로": X.first_stop(s, box_, (-1, 0, 0)),
            "나사가 앞으로": X.first_stop(s, [st["살창 뚜껑"]]), "스핀들이 앞으로": X.first_stop(sp, [st["살창 뚜껑"]]), "스핀들이 왼쪽으로": X.first_stop(sp, [s], (-1, 0, 0)), "스핀들이 오른쪽으로": X.first_stop(sp, [s], (1, 0, 0)),
            "바퀴가 오른쪽으로": X.first_stop(m["바퀴"], [m["바퀴 핀"]], (1, 0, 0))}
    fg = min(grip(float(t)) for t in np.linspace(0, 1, 13)[:-1])
    ov = X.overlap(st, movers, [float(t) for t in np.linspace(0, TURNS, 33)], skip=[{"뒤판", "바닥판"}])
    return dict(asm=asm, keep=keep, grip=fg, ov=ov)


def grip(t):
    """손잡이를 쥔 손가락과 안 움직이는 것의 거리: 축이 z 인 좌표 (y, z, x) 로 돌려서 잼"""
    turn, a = np.array([[0.0, 1.0, 0, 0], [0, 0, 1.0, 0], [1.0, 0, 0, 0]]), theta(t) * DEG
    k = (YA + RK * math.cos(a), ZA + RK * math.sin(a))
    return X.finger_gap(k, KR, KNOB_T, {n: v.transform(turn) for n, v in statics().items() if n in ("상자", "살창 뚜껑", "뒤판", "바닥판")})


# ═════════════════ 꼬치와 준비물 ═════════════════
SKEWERS = [
    dict(len=L_CR, count=len(X_K), use="가로 꼬치(살창 뚜껑을 상자에 붙들어요)", at=["상자 윗면의 구멍"]),
    dict(len=L_PIN, count=1, use="바퀴 핀(바퀴를 나사에 붙들어요)", at=["바퀴 테의 구멍"]),
    dict(len=L_AN, count=len(H_B), use="받침 꼬치(상자를 뒤판에 붙들어요)", at=list(H_B)),
    dict(len=L_DOW, count=len(H_DOW), use="맞춤 꼬치(나사의 두 반쪽을 맞춰요)", at=["나사 반쪽의 가른 면"]),
]
RINGS = {2: 0, 4: 0}
BUY = []
CUT_TXT = ", ".join(f"{q['len']} mm {q['count']}개" for q in SKEWERS)

# ═════════════════ 학생 글 ═════════════════
GUIDE = dict(
    principle="심압대는 선반(물건을 돌려 가며 깎는 기계)에서 긴 물건의 한쪽 끝을 받쳐 주는 부분이에요. 물건에 닿는 뾰족한 끝을 센터라고 하고, 센터가 달린 미끄러지는 막대를 스핀들이라고 해요. "
              "바퀴를 돌리면 나사가 함께 돌아요. 나사는 양쪽이 상자에 막혀서 앞으로도 뒤로도 못 가고 제자리에서 돌기만 해요. "
              "스핀들 속에는 너트(나사산에 맞물리는 안쪽 나선)가 있어요. 스핀들은 나사를 따라 돌려고 하지만 못 돌아요. 스핀들의 넓은 바닥이 상자의 길고 네모난 홈에 꼭 맞게 앉아 있기 때문이에요. 스핀들 앞면의 긴 홈에도 뚜껑의 턱이 들어가 한 번 더 막아요. 그래서 스핀들은 홈을 따라 곧게 미끄러지기만 해요. "
              f"나사산이 한 줄이라 바퀴가 한 바퀴 돌면 스핀들은 꼭 나사산 한 칸, {P:g} mm만 가요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        f"상자를 뒤판 앞에 대요. 열린 쪽이 앞이고, 둥근 방이 있는 쪽이 오른쪽이에요. {L_AN} mm 꼬치 {len(H_B)}개를 {', '.join(H_B)} 구멍에 꽂아요. 모두 뒤판 뒤로 2 mm 나오게 밀어요.",
        f"나사의 한쪽 반을 가른 면이 위로 오게 놓아요. 구멍 2개에 {L_DOW} mm 꼬치 {len(H_DOW)}개를 하나씩 끝까지 꽂아요. 다른 반쪽을 위에서 맞춰 눌러요. 네모난 끝끼리 같은 쪽이에요.",
        "뒤판을 책상에 눕혀요. 나사를 스핀들의 열린 쪽에 내려놓아요. 너트의 볼록한 줄이 나사의 골에 들어가게 나사를 조금씩 돌려요. 둘을 함께 상자에 내려놓아요. 센터가 왼쪽 벽을 보고, 네모난 끝이 오른쪽으로 나와요. 나사의 둥근 턱은 상자 오른쪽의 둥근 방에 앉아요. 안 앉으면 나사를 돌려 맞춰요.",
        f"살창 뚜껑을 덮어요. 안쪽으로 튀어나온 턱이 스핀들의 긴 홈에 들어가요. {L_CR} mm 꼬치 {len(X_K)}개를 상자 윗면의 구멍 {len(X_K)}개에 하나씩 밀어 넣어요. 꼬치 끝이 상자 윗면과 나란해지면 멈춰요. 뺄 때는 다른 꼬치로 아래에서 밀어 올려요.",
        f"뒤판을 세워요. 바퀴를 나사의 네모난 끝에 끼워요. 손잡이가 바깥쪽이에요. 바퀴 테의 구멍과 나사의 구멍이 한 줄이 되게 해요. 손잡이를 위로 두면 테의 구멍이 앞을 봐요. {L_PIN} mm 꼬치 1개를 테의 구멍에 끝까지 밀어 넣어요. 꼬치 끝이 테와 나란해지면 다 들어간 거예요.",
        f"살창으로 스핀들 앞면의 눈금을 봐요. 긴 줄은 {P:g} mm마다, 짧은 줄은 {P / 2:g} mm마다 있어요. 왼쪽에서 셋째 세로줄의 칸을 들여다보면 오른쪽에 뚜껑 안쪽 덩이의 모서리가 보여요. 긴 줄이 그 모서리에 오게 바퀴를 돌려요. 눈은 움직이지 않아요. 그 자리에서 같은 쪽으로 꼭 한 바퀴 더 돌려요. 다음 긴 줄이 같은 자리에 와요.",
        "바퀴를 오른쪽 끝에서 보아 시계 반대 방향으로 돌리면 센터가 왼쪽으로 나와요. 시계 방향으로 돌리면 들어가요. 끝에서 끝까지 네 바퀴예요. 살창으로 들여다보면 나사는 돌기만 하고 스핀들은 가기만 해요. 끝에 닿으면 바퀴가 멈춰요. 멈추면 더 돌리지 말고 반대로 돌려요.",
    ],
    ask=["바퀴를 세 바퀴 돌리면 센터는 몇 mm 나올까요? 눈금으로 재어 보세요.",
         "스핀들이 못 돌게 막는 것이 없다면 바퀴를 돌릴 때 어떻게 될까요? 상자의 네모난 홈과 스핀들의 긴 홈을 보며 생각해 보세요."],
    simplify=[
        f"나사 한 칸은 모델(책의 기계를 본뜬 3D 설계)을 {SC:.1f}배로 키운 {P:g} mm예요. 네 바퀴에 {TRAVEL:g} mm 나오는 것도 모델과 같은 비율이에요. 나사가 제자리에서 돌고 스핀들이 곧게 나오는 것도 같아요.",
        "모델의 스핀들은 둥근 막대이고 긴 홈과 핀만으로 못 돌게 막아요. 여기서는 스핀들에 넓은 바닥을 더해서 상자의 네모난 홈이 먼저 막아요. 긴 홈과 턱은 두 번째로 막아요. 둥근 막대는 나사가 비틀 때 턱에 걸려 끼기 쉬운데, 바닥이 넓으면 부드럽게 미끄러져요.",
        f"센터 끝은 뾰족하지 않게 지름 {2 * RTIP:.0f} mm가 넘는 공처럼 둥글렸어요. 뾰족하면 찔려서 다칠 수 있어요. 센터의 뒤쪽 반은 앞쪽 반보다 통통해요. 눕혀 뽑을 때 받치는 기둥이 없어도 되게 하려는 거예요. 센터는 끝까지 나와도 상자 안에 있어요. 나사는 바퀴를 살살 돌려도 스핀들을 아주 세게 밀어요. 스핀들이 밖으로 나오면 상자나 뒤판과의 사이에 손가락이 낄 수 있어서 모두 살창 속에 넣었어요. 살창으로 꼬치나 막대를 넣지 않아요.",
        "모델에는 다 나온 스핀들을 조이는 잠금 나사가 있어요. 여기서는 넣지 않았어요. 나사산이 완만해서 센터를 밀어도 바퀴가 돌지 않아요.",
        "모델보다 나사와 스핀들을 굵게 했어요. 나사는 길이로 갈라 두 쪽으로 눕혀 뽑아요. 그래야 받치는 기둥이 필요 없고, 돌릴 때 부러지지 않아요.",
        "너트의 볼록한 줄은 세 군데만 두껍고 그 사이는 조금 얇아요. 나사산이 스핀들을 비스듬히 밀지 않게 해서 덜 끼게 하려는 거예요.",
        "모델은 앞을 잘라 속을 보여 줘요. 여기서는 상자에 넣고 살창 뚜껑을 덮었어요. 살창의 칸은 손가락이 못 들어갈 만큼 좁아요. 눈금과 끝에서 멈추는 턱도 모델에는 없어요.",
    ],
    note="부품 여섯 개 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. "
         "벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 15퍼센트 이상으로 해요. "
         "뚜껑의 턱에 있는 가는 틈은 벽을 더 만들어 튼튼하게 하려고 일부러 낸 거예요. 메우지 않아요. "
         "나사산과 너트에 거스러미가 있으면 사포로 살살 다듬어요. 스핀들의 바닥과 옆면, 상자의 안쪽도 매끈하게 문질러요. "
         "@HAND@"
         f"나사산과 너트 사이에는 {GW - NW:.1f} mm의 틈이 있고, 나사도 왼쪽과 오른쪽으로 {AX:g} mm쯤 놀아요. 그래서 돌리는 쪽을 바꾸면 센터가 안 움직인 채 바퀴만 도는 구간이 있어요. 3분의 1바퀴쯤이고, 틈이 크게 뽑히면 3분의 2바퀴쯤까지 늘어요. 거리를 잴 때는 늘 같은 쪽으로 돌려요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)
GUIDE["note"] = GUIDE["note"].replace("@HAND@", "잘 다듬으면 살살 밀어도 돌아요. 면이 아주 거칠면 물 7리터를 드는 만큼 힘이 들어서 손으로는 못 돌려요. 그때는 억지로 돌리지 말고 뚜껑을 열어 미끄러지는 면을 다시 문질러요. ")


# ═════════════════ 검사 ═════════════════
JOBS = ["nip().run(0, 1)", "force_jobs()", "twin_jobs()", "st_more()", "st_knob()", "st_thread()", "st_ridge()", "st_wall()", "st_pin()", "st_disc()", "st_stop()", "st_key()", "st_shaft() + st_spin() + st_box()", "st_poke()", "solids_rows()", "see()", "closed(0.0)", "closed(0.3)", "measure()"]


def self_lock():
    """센터를 밀 때 나사가 저절로 돌려면 마찰이 이보다 작아야 함(축 받침의 마찰을 0 으로 봄)"""
    return math.tan(math.atan(S1 / RN))


def check():
    rows = X.Rows()
    J_, cpu = X.run_jobs(__file__, JOBS)
    g = lambda q: J_[q]      # noqa: E731
    m, F, S = g("measure()"), g("force_jobs()"), g("solids_rows()")
    mid = [(t, (a + b) / 2) for t, a, b in m["rows"]]
    step = np.polyfit([t for t, _ in mid], [x for _, x in mid], 1)
    off = max(abs(x - np.polyval(step, t)) for t, x in mid)
    lash = [b - a for _, a, b in m["rows"]]
    ax = sum(m["axial"])
    rows.add(f"한 바퀴에 꼭 한 칸: 입체를 맞물려 재면 스핀들이 {P:g} mm 왼쪽으로 나옴(원본 0.12 의 {SC:.1f}배)", abs(step[0] + P) < 0.02 and off < 0.05, f"자세 {len(mid)}가지에서 스핀들이 놀 수 있는 두 끝의 가운데를 재어 한 바퀴에 {-step[0]:.3f} mm, 곧은 줄에서 벗어난 것 {off:.3f} mm. 나사가 한 줄이라 몇 바퀴를 돌아도 어긋남이 안 쌓임. 네 바퀴에 {TRAVEL:g} mm(원본 0.48)")
    rows.add("헛도는 양: 그린 대로와 윤곽이 0.3 mm 클 때도 틈이 남음", min(lash) - 1.2 > 0.05 and ax - 1.2 > 0.05, f"나사산과 너트 산 사이 {min(lash):.2f}~{max(lash):.2f} mm(바퀴로 {min(lash) / P * 360:.0f}도), 나사의 앞뒤 놀음 {ax:.2f} mm 까지 더하면 {(max(lash) + ax) / P * 360:.0f}도. 0.3 mm 작게 뽑히면 {(max(lash) + ax + 2.4) / P * 360:.0f}도, 크게 뽑히면 {(max(lash) + ax - 2.4) / P * 360:.0f}도. 안내문에 적음")
    ok = all(q[0] < 1e-3 and q[1] < 1e-3 and q[2] > 0.05 and q[3] > q[2] for v in m["stop"].values() for q in v)
    rows.add("끝에서 멈춤: 너트 산의 끝 면이 나사 앞쪽 반의 평평한 면에 닿음(닿기 2도 전에는 안 겹치고 2도 더 돌리면 겹침)", ok, f"끝에서 끝까지 {TURNS:g}바퀴, {TRAVEL:g} mm. 스핀들이 왼쪽과 오른쪽으로 0.6 mm 노는 데에서도 같음. 50 뉴턴으로 계속 돌리면 멈춤 면이 {N_STOP:.0f} 뉴턴을 받음(아래 부러지지 않음에서 셈)")
    rows.add("스핀들은 안 돎: 넓은 바닥판이 상자의 네모난 홈에서 막히고, 긴 홈과 잠금 턱이 한 번 더 막음", max(m["turn"]) < 3.0, f"입체를 돌려 보면 앞뒤로 {m['turn'][0]:.1f}도, {m['turn'][1]:.1f}도에서 바닥판과 어깨가 막힘. 바닥판이 없다고 보면 잠금 턱이 {m['key']:.1f}도에서 막음")
    v = S["ov"]
    rows.add(f"겹침 없음(자세 {v[2]}가지, 꼬치와 뒤판까지 모든 짝)", v[0] < 0.01, f"최대 {v[0]:.4f} 세제곱 mm. 뒤판과 바닥판은 무대의 홈에 끼운 것이라 뺌")
    (w, nm), base_ = plans()
    rows.add("윤곽이 저마다 둘레로 0.3 mm 통통해도 안 걸림(앞, 위, 옆에서 자른 단면 21가지, 자세 9가지)", w > 0, f"남는 틈 {w:.2f} mm({nm}). 그린 대로의 틈: " + ", ".join(f"{k} {x:.2f}" for k, x in base_.items()))
    rows.pinch(nip().merge([g("nip().run(0, 1)")]))
    c, d, en = g("closed(0.0)"), g("closed(0.3)"), ends()
    rows.add("맞물리는 데에 손가락이 못 들어감: 살창의 칸에 지름 7.5 공(살이 0.3 mm 눌림)을 33방향으로 넣어 보아 하나도 안 들어가고, 상자 양 끝의 빈 데에 들어가는 가장 큰 원이 지름 6 mm 아래", c[1] == 0 and d[1] == 0 and d[2] < 6.9 and max(b for _, b in en.values()) < 6.0, f"살창은 {c[0]}자리 가운데 {c[1]}자리, 살이 0.3 mm 가늘게 뽑혀도 {d[1]}자리. 공이 지나는 폭은 {c[2]:.1f} mm(가늘게 뽑히면 {d[2]:.1f}). " + ", ".join(f"{k} {a:.1f}(가늘게 뽑히면 {b:.1f})" for k, (a, b) in en.items()) + ". 스핀들과 센터는 끝까지 나와도 이 상자 안")
    left = spin_x(TURNS) + U_TIP - (max(lash) + ax) / 2 - (BXL + WL)
    rows.add("센터가 상자 밖으로 안 나오고 왼쪽 벽에도 안 닿음(놀음이 다 왼쪽으로 쏠려도, 0.3 mm 작게 뽑혀 더 놀아도)", left - 1.2 > 0, f"남는 틈 {left:.2f} mm, 0.3 mm 작게 뽑히면 {left - 1.2:.2f} mm. 밖에는 바퀴와 손잡이만 있음")
    rows.add("꼬치 길이 5 mm 단위, 15 mm 이상", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS), CUT_TXT)
    o = outside()
    rows.add("밖에서 도는 것은 바퀴뿐: 바퀴보다 오른쪽에 안 움직이는 것이 없어 손잡이와 만나는 짝이 없음", o[1] < 1e-6 and o[0] <= RD + 1.0, f"바퀴와 손잡이가 쓸고 가는 반지름 {o[0]:.1f}, 바퀴 핀의 끝 {PIN_B[1]:.1f}, 바퀴 오른쪽에 있는 안 움직이는 것 {o[1]:.2f} 세제곱 mm, 바퀴와 상자 사이 {o[2]:.1f} mm(손가락이 못 들어감)")
    rows.add("손잡이: 손가락(지름 16, 끝 15 mm)이 안 움직이는 것과 13.2 mm 이상", S["grip"][0] >= 13.2, f"{S['grip'][0]:.1f} mm({S['grip'][1]}). 손잡이 반지름 {KR:g}, 도는 반지름 {RK:g}, 높이 {KH:g} mm")
    rows.add(f"센터 끝이 둥긂: 지름 {2 * RTIP:.1f} mm", RTIP > 2.0, "찔리지 않게 함")
    rows.add(*X.lock_row(F["lock"]))
    rows.add("0.3 mm 크거나 작게 뽑혀도 스핀들이 안 낌: 마찰 0.77 이상까지", min(F["lock_e"].values()) >= 0.77, ", ".join(f"{k:+.1f} mm 에서 {x:.3f}".replace("+", "더하기 ") for k, x in F["lock_e"].items()))
    rows.add(*X.hand_row(F["need"]))
    rows.add("0.3 mm 크거나 작게 뽑혀도 손 힘 6.67 뉴턴 아래(마찰 0.5, 센터 끝에 1 뉴턴)", max(F["need_e"].values()) <= X.HAND_LIM, ", ".join(f"{k:+.1f} mm 에서 {x:.2f}".replace("+", "더하기 ") for k, x in F["need_e"].items()))
    T2 = g("twin_jobs()")
    rows.add("나사와 스핀들을 함께 풀어도 안 잠김: 손잡이 끝을 옆으로 밀 때 나사 왼쪽 끝이 스핀들 속을 누르는 힘까지. 잠기기 시작하는 마찰 0.847 이상(0.3 mm 크거나 작으면 0.77 이상)", T2["lock"][0.0][0] >= X.LOCK_NEED and min(v[0] for v in T2["lock"].values()) >= 0.77,
             ", ".join(f"{'그린 대로' if e == 0 else '더하기 0.3' if e > 0 else '빼기 0.3'} {v[0]:.3f}" for e, v in T2["lock"].items()) + f". 두 몸의 힘 균형, 두 방향, 두 끝, 손잡이 각 30도마다, 곧게와 15도 비스듬히 여섯 쪽({len(PUSH)}가지). 모든 닿는 자리에 같은 마찰")
    rows.add("나사와 스핀들을 함께 풀어도 손 힘 6.67 뉴턴 아래(마찰 0.5, 센터 끝에 1 뉴턴)", max(v[0] for (m_, _), v in T2["hand"].items() if m_ == 0.5) <= X.HAND_LIM, ", ".join(f"마찰 {m_:g}{'' if e == 0 else ' 더하기 0.3 mm' if e > 0 else ' 빼기 0.3 mm'} 에서 {v[0]:.1f}" for (m_, e), v in T2["hand"].items()) + " 뉴턴")
    rows.add("센터를 밀어도 나사가 안 돎: 마찰 0.2~0.77 에서 늘 그대로 있음", self_lock() < 0.2, f"축 받침의 마찰을 0 으로 보아도 나사가 돌려면 마찰이 {self_lock():.3f} 보다 작아야 함")
    rows.stress([*g("st_shaft() + st_spin() + st_box()"), ("뚜껑의 살창을 손끝으로 아무 데나 누를 때", g("st_poke()")), ("네모 끝의 핀 구멍과 뿌리", g("st_pin()")), ("네모 구멍 둘레의 바퀴 판", g("st_disc()")), ("손잡이 뿌리", g("st_knob()")), ("나사산 뿌리", g("st_thread()")), ("너트 산 뿌리", g("st_ridge()")), ("너트 자리의 단면(멈춤에서)", g("st_stop()")), ("잠금 턱의 뿌리", g("st_key()")), ("상자 옆벽의 꼬치 구멍", g("st_wall()")), ("상자 왼쪽 벽을 손끝으로 밀 때", g("st_more()")["wall"]), ("멈춤에서 나사가 뚜껑을 안에서 밀 때", g("st_more()")["push"]), ("멈춤에서 눌리는 너트 산의 끝(산 끝까지)", g("st_more()")["tip"])],
                note=f"손잡이 끝과 센터 끝을 저마다 50 뉴턴으로 옆으로 밀고, 멈춤에 닿은 채 바퀴 테를 잡고 50 뉴턴으로 계속 돌림. 멈춤 면이 {N_STOP:.0f} 뉴턴, 나사산 한 줄이 {N_AX:.0f} 뉴턴(마찰 0.02~0.77 가운데 가장 큰 힘 균형), 잠금 턱 혼자 막을 때 {N_KEY:.0f} 뉴턴, 가로 꼬치의 한쪽 벽이 {wall_load():.0f} 뉴턴을 받는다고 봄. 살창은 손끝 50 뉴턴")
    rows.pegs(pulls(), len(H_B))
    rows.add("조립: 순서대로 넣는 길에서 안 걸림", max(x for _, x in S["asm"]) < 0.01, ", ".join(f"{k} {x:.2f}" for k, x in S["asm"] if not k.startswith("받침")) + " 세제곱 mm. 나사는 스핀들에 앞에서 넣고, 둘을 함께 상자에 앞에서 넣음")
    rows.add("안 빠짐: 모양이 막음(0.05 mm 씩 옮겨 봄)", all(a <= 1.5 and b > 0.3 for a, b in S["keep"].values()), ", ".join(f"{k} {a:.2f} mm 에서 닿음" for k, (a, b) in S["keep"].items()))
    X.seen_row(rows, g("see()"))
    X.print_rows(rows, PARTS)
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = {"상자": ("#cbd5e1", "#475569"), "살창 뚜껑": ("#e2e8f0", "#475569"), "나사": ("#fdba74", "#9a3412"), "스핀들": ("#fde047", "#854d0e"), "바퀴": ("#fca5a5", "#991b1b")}
SKC = ("#c8a165", "#6b4f2a")
U_FIG = 1.0                                           # 그림의 자세: 손잡이가 위쪽, 바퀴 핀의 끝이 앞쪽
VIEW = box(-127, 0, 150, K.BOARD_Y[1])


def front(m):
    return K.D.evenodd(m.project().to_polygons())


def thread_lines(t):
    """앞에서 보이는 나사산의 띠"""
    quads, w = [], (P - GW) / 2
    for a in np.arange(A0, A1 - 360.0 + 1, 5.0):
        q = [(a + d + theta(t)) * DEG for d in (0, 5)]
        if min(math.sin(v) for v in q) >= -0.01:
            x = [G0 + P / 2 + P * (a + d) / 360 for d in (0, 5)]
            y = [YA + RC * math.cos(v) for v in q]
            quads.append(Polygon([(x[0] - w, y[0]), (x[0] + w, y[0]), (x[1] + w, y[1]), (x[1] - w, y[1])]))
    return unary_union([q.buffer(0.02) for q in quads])


def marks(t):
    return unary_union([box(spin_x(t) + u - 0.4, YA - (11 if big else 5), spin_x(t) + u + 0.4, YA + (11 if big else 5)) for u, big in ticks()])


def slot_plan(t):
    return box(spin_x(t) + SLOT[0], YA - SLW, spin_x(t) + SLOT[1], YA + SLW)


@lru_cache(None)
def shapes(t):
    """앞에서 본 윤곽 {이름: 윤곽}"""
    m, st = movers(t), statics()
    win = K.D.man_slice(window_solid(), (Z_L + Z_F) / 2)
    return {"상자": front(st["상자"]), "살창 뚜껑": box(XBL[0], YA - YL, BX1, YA + YL).difference(affinity.translate(win, 0, YA)), "나사": front(screw_all(m)).buffer(0), "나사산": thread_lines(t), "스핀들": front(m["스핀들"]),
            "눈금": marks(t), "홈": slot_plan(t), "바퀴": front(m["바퀴"]), "가로 꼬치": unary_union([front(st[f"가로 꼬치 {i + 1}"]) for i in range(len(X_K))]), "바퀴 핀": front(m["바퀴 핀"])}


def _inside(f, d):
    f.path(d["스핀들"], *COL["스핀들"], 1.0)
    f.path(d["홈"], "#ca8a04", "#854d0e", 0.7)
    f.path(d["눈금"], "#854d0e", "none", 0)
    f.path(d["나사"], *COL["나사"], 1.0)
    f.path(d["나사산"], "#fb923c", "#9a3412", 0.7)


def key_plan():
    return box(KEY[0], YA - KYW, KEY[1], YA + KYW)


def _stage(f, d):
    f.path(box(-115, 0, 115, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.board()


def draw_assembly():
    f = K.Fig(1480, 1010)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽 위), 뚜껑을 벗긴 모습(오른쪽 위), 축을 따라 위에서 자른 모습(아래)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 노란색이 스핀들, 주황색이 나사예요", "s", "start", px=True)
    d = shapes(U_FIG)
    for cx, lid in ((345, True), (1075, False)):
        f.at(cx, 530, 2.35)
        _stage(f, d)
        f.path(d["상자"], *COL["상자"], 1.0)
        for h in H_B:
            f.skewer_end(*K.hole(h), name="")
        _inside(f, d)
        if lid:
            f.path(d["가로 꼬치"], *SKC, 0.8)
            f.path(d["살창 뚜껑"], *COL["살창 뚜껑"], 0.9, 0.97)
        else:
            f.path(key_plan(), *COL["살창 뚜껑"], 0.9)
        f.path(d["바퀴"], *COL["바퀴"], 1.0)
        f.path(circ(SKR, (D_PIN, YA)), *SKC, 0.8)
        if lid:
            f.label(D1 + 8, YA + RK, 134, 182, "손잡이", "middle")
            f.label((D0 + D1) / 2, YA - 24, 124, 60, "바퀴", "middle")
            f.label(D_PIN, YA, 140, 92, "바퀴 핀", "start")
            f.label(40, YA + 22, 48, 182, "살창 뚜껑", "middle")
            f.label(spin_x(U_FIG) + 12, YA + 8, -86, 160, "눈금", "middle")
            f.label(spin_x(U_FIG) - 14, YA - 3, -110, 62, "센터", "middle")
            f.label(X_K[1], YA + YO + 0.6, 5, 182, "가로 꼬치", "middle")
        else:
            f.label(70, YA + 12, 78, 182, "나사", "middle")
            f.label(spin_x(U_FIG) + U_NUT + 6, YA - 18, 60, 48, "너트의 잘린 면", "middle")
            f.label(spin_x(U_FIG) + SLOT[1] - 3, YA + 6, 10, 182, "긴 홈", "middle")
            f.label(sum(KEY) / 2, YA - 4, -30, 48, "뚜껑의 잠금 턱", "middle")
            f.label(spin_x(U_FIG) + 4, YA + 22, -75, 182, "스핀들", "middle")
            f.line(-86, YA + 42, -112, YA + 42, "arr", False, True)
    # 위에서 자른 모습: 가로 = x, 세로 = 앞이 아래
    m, st = movers(U_FIG), statics()
    cut = lambda q: affinity.scale(K.D.man_slice(q.translate((0, -YA, 0)).rotate((90.0, 0.0, 0.0)), 0.0), 1, 1, origin=(0, 0))      # noqa: E731  (x, y, z) → (x, 빼기 z, y)
    f.at(700, 610, 3.6)
    f.path(box(-115, 0, 115, K.BOARD_T), "#e8d3b0", "#9a7b4f", 1.0)
    for q, c in ((st["상자"], COL["상자"]), (st["살창 뚜껑"], COL["살창 뚜껑"]), (m["스핀들"], COL["스핀들"]), (screw_all(m), COL["나사"]), (m["바퀴"], COL["바퀴"])):
        f.path(cut(q), *c, 1.0)
    for i, x in enumerate(X_K):
        f.path(circ(SKR, (x, -Z_K)), *SKC, 0.9)
    for i in range(len(H_DOW)):
        f.path(cut(m[f"맞춤 꼬치 {i + 1}"]), *SKC, 0.9)
    f.label(0, K.BOARD_T / 2, 0, 16, "뒤판", "middle")
    f.label(spin_x(U_FIG) + 20, -ZA, -92, -66, "스핀들", "middle")
    f.label(sum(KEY) / 2, -Z_L + 3, -40, -70, "잠금 턱(긴 홈 속)", "middle")
    f.label(sum(XSAD) / 2, -Z_L + 2, 26, -70, "나사 왼쪽 끝을 막는 턱", "middle")
    f.label(75, -ZA, 80, -70, "나사", "middle")
    f.label((H_C0 + H_C1) / 2, -ZA - RL + 3, 112, -70, "나사의 둥근 턱", "start")
    K.notes(f, 985, [f"● 바퀴를 오른쪽 끝에서 보아 시계 반대 방향으로 한 바퀴 돌리면 센터가 {P:g} mm 나와요. 나사는 제자리에서 돌기만 하고, 스핀들은 홈에 막혀 못 돌고 곧게 가기만 해요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1500, 1080)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}개(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    s = 2.1
    at = {"285-frame.stl": (290, 240), "285-lid.stl": (850, 170), "285-spindle.stl": (850, 390), "285-screw-a.stl": (1330, 170), "285-screw-b.stl": (1330, 390), "285-wheel.stl": (190, 650)}
    more = {"285-frame.stl": "뒷면이 바닥에 가게", "285-lid.stl": "살창 면이 바닥에 가게", "285-spindle.stl": "눈금이 위로 가게", "285-screw-a.stl": "가른 면이 바닥에 가게", "285-screw-b.stl": "가른 면이 바닥에 가게", "285-wheel.stl": "넓은 면이 바닥에 가게"}
    for p in PARTS:
        m, (cx, cy) = p["make"](), at[p["file"]]
        if "screw" in p["file"]:
            m = flat(m.rotate((0.0, 0.0, -90.0)))
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 14, p["label"], "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(b[2] + 3.3, b[5] - 0.2, 4.0):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.6, 0.8)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, t in enumerate([f"폭 {2 * hh:.0f}, 높이 {b[5]:.0f}", more[p["file"]]]):
            g.text(cx, cy + hh * s + 40 + 15 * i, t, "s", "middle", px=True)
    # 맞물린 데를 크게
    g.text(400, 560, "나사와 너트가 맞물린 데를 위에서 자른 모습(크게)", "t", "start", px=True)
    t = 0.75
    m, x0 = movers(t), spin_x(t) - XS0 + G0 + P * 270 / 360
    win = box(-18, -30, 22, 2)
    cut = lambda q: affinity.translate(K.D.man_slice(q.translate((0, -YA, 0)).rotate((90.0, 0.0, 0.0)), 0.0), -x0, ZA).intersection(affinity.translate(win, 0, 28))      # noqa: E731
    g.at(600, 860, 8.0)
    g.path(cut(m["스핀들"]), *COL["스핀들"], 1.0)
    g.path(cut(screw_all(m)), *COL["나사"], 1.0)
    g.text(-14, 4, "나사", "t")
    g.text(-13, 19.5, "너트", "t")
    g.line(0, 26, P, 26, "dim", True, True)
    g.text(P / 2, 27.5, f"한 칸 {P:g}", "s", "middle")
    for i, v in enumerate((f"나사산 끝의 반지름 {RC:g}", f"너트 산의 두께 {NW:g}", f"나사산과 너트 산 사이의 틈은 양옆 {LASH / 2:.1f}씩", "한 줄 나사라 한 바퀴에 한 칸 움직여요")):
        g.text(830, 700 + 24 * i, v, "s", "start", px=True)
    K.notes(g, 1010, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.", "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS) + ".   따로 사 올 것은 없어요."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    """만드는 순서. 바퀴가 뒤판보다 오른쪽으로 나와서 K.step_sheet 대신 칸을 직접 그림"""
    T, d, pw, sc, per = GUIDE["steps"], shapes(U_FIG), 340, 1.17, 4
    cap = [K._wrap(t, int((pw - 16) / 11.5)) for t in T]
    top = 262
    ph = [26 + top + 15 * max(len(c) for c in cap[i:i + per]) + 16 for i in range(0, len(T), per)]
    f = K.Fig(per * (pw + 12) + 12, 64 + sum(h + 12 for h in ph))
    f.text(16, 28, f"{NO:03d} {NAME} — 만드는 순서", "h", "start", px=True)
    f.text(16, 48, "주황 빗금은 이번에 하는 것, 회색은 이미 끼운 부품, 갈색은 꼬치예요. 첫째와 셋째 칸 말고는 앞에서 본 모습이에요.", "s", "start", px=True)
    old = lambda *g: [f.path(q, K.STEP_OLD_FILL, K.STEP_OLD_LINE, 0.8) for q in g]      # noqa: E731
    for k in range(len(T)):
        px, py = 12 + (k % per) * (pw + 12), 60 + sum(h + 12 for h in ph[:k // per])
        f.raw(f'<rect x="{px}" y="{py}" width="{pw}" height="{ph[k // per]}" rx="10" fill="#f8fafc" stroke="#cbd5e1"/><circle cx="{px + 18}" cy="{py + 17}" r="11" fill="#2563eb"/>'
              f'<text x="{px + 18}" y="{py + 21.5}" text-anchor="middle" font-size="13" font-weight="bold" fill="#fff">{k + 1}</text>')
        if k == 0:
            y = py + 50
            for q in SKEWERS:
                f.raw(f'<rect x="{px + 24}" y="{y}" width="{q["len"] * 2.6:.0f}" height="13" fill="{SKC[0]}" stroke="{SKC[1]}"/>')
                f.text(px + 36 + q["len"] * 2.6, y + 11, f"{q['len']} mm {q['count']}개", "s", "start", px=True)
                y += 50
        elif k == 2:
            for j, h in enumerate((1, -1)):
                m = flat(half_print(h).rotate((0.0, 0.0, 90.0 if j == 0 else -90.0)))
                f.at(px + pw / 2, py + (90 if j else 205), 2.2)
                f.printed(K.D.man_plan(m), 0.95)
                if j == 0:
                    b = screw_half(h).bounding_box()
                    for v in H_DOW:
                        x = v - (b[2] + b[5]) / 2
                        f.path(circ(SKR, (x, 0)), *SKC, 0.9)
            f.line(0, -27, 0, -36, "arr", False, True)
        else:
            f.at(px + pw / 2 - 14, py + 26 + top - 12, sc)
            f.path(box(-115, 0, 115, K.BASE_TOP), "#cdb18a", "#9a7b4f", 0.8)
            f.path(box(-115, K.BASE_TOP, 115, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 0.8)
            if k == 1:
                f.printed(d["상자"], 0.95)
            else:
                old(d["상자"])
            for h in H_B:
                f.path(circ(SKR + (0.4 if k == 1 else 0), K.hole(h)), *(SKC if k == 1 else ("#e7d6b8", "#a08660")), 0.8)
            if k == 1:
                for h in H_B:
                    x, y = K.hole(h)
                    f.text(x + 5, y - 1.6, h, "n", "start", color="#1d4ed8")
            if k == 3:
                f.printed(d["스핀들"], 0.95)
                f.path(d["홈"], "none", "#9a3412", 0.7)
                f.printed(d["나사"], 0.95)
                f.path(d["나사산"], "none", "#9a3412", 0.7)
            elif k > 3:
                old(d["스핀들"])
                f.path(d["홈"], "none", K.STEP_OLD_LINE, 0.6)
                old(d["나사"])
                f.path(d["나사산"], "none", K.STEP_OLD_LINE, 0.6)
                f.path(d["눈금"], "#334155", "none", 0)
            if k == 4:
                f.path(d["가로 꼬치"], *SKC, 0.9)
                f.printed(d["살창 뚜껑"], 0.95)
                for x in X_K:
                    f.line(x, YA + 66, x, YA + 40, "arr", False, True)
            elif k > 4:
                old(d["가로 꼬치"], d["살창 뚜껑"])
            if k == 5:
                f.printed(d["바퀴"], 0.95)
                f.path(circ(SKR + 0.4, (D_PIN, YA)), *SKC, 0.9)
                f.line(152, YA + 44, 126, YA + 44, "arr", False, True)
            elif k > 5:
                old(d["바퀴"])
                f.path(circ(SKR, (D_PIN, YA)), "#e7d6b8", "#a08660", 0.8)
            if k == 6:
                f.path(box(BX0 - 0.7, YA - 22, BX0 + 0.7, YA + 22), "#ea580c", "none", 0)
                f.line(BX0 - 22, YA + 52, BX0 - 2, YA + 38, "arr", False, True)
                f.text(BX0 - 22, YA + 56, "여기서 읽어요", "s", "middle")
            if k == 7:
                f.line(-84, YA + 36, -112, YA + 36, "arr", False, True)
                f.text(-88, YA + 42, "센터가 왼쪽으로", "s", "middle")
        for i, t in enumerate(cap[k]):
            f.text(px + 10, py + 26 + top + 14 + 15 * i, t, "s", "start", px=True)
    return f.save(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서")


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, m, st, th = GUIDE["steps"], movers(U_FIG), statics(), theta(U_FIG)
    pr = lambda f_, q: dict(kind="print", file=f"285-{f_}.stl", solid=q)      # noqa: E731
    sk = lambda n, at, q: dict(kind="skewer", len=n, at=at, solid=q)          # noqa: E731
    return dict(turn=0, view=dict(az=14, el=18, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("frame", st["상자"]), *(sk(L_AN, h, st[f"받침 꼬치 {h}"]) for h in H_B)]),
        dict(text=T[2], add=[pr("screw-a", m["나사 앞쪽 반"]), *(sk(L_DOW, "나사 반쪽의 가른 면", m[f"맞춤 꼬치 {i + 1}"]) for i in range(len(H_DOW))), pr("screw-b", m["나사 뒤쪽 반"])]),
        dict(text=T[3], add=[pr("spindle", m["스핀들"])]),
        dict(text=T[4], add=[pr("lid", st["살창 뚜껑"]), *(sk(L_CR, "상자 윗면의 구멍", st[f"가로 꼬치 {i + 1}"]) for i in range(len(X_K)))]),
        dict(text=T[5], add=[pr("wheel", m["바퀴"]), sk(L_PIN, "바퀴 테의 구멍", m["바퀴 핀"])]),
        dict(text=T[6], add=[]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
