# 315 원뿔 진자 — 출력만으로 만들기
# 위 받침의 우묵한 자리에 공 모양 머리로 매달린 진자 막대(추와 한 몸)의 아래 끝이, 세운 축 꼭대기의 팔 끝 고리에 끼여 수평 원을 그리며 끌려 돈다. 막대는 매단 점을 꼭짓점으로 하는 원뿔 면을 쓴다.
# 세운 축은 같은 크기의 베벨 기어 한 쌍(이 12개씩)으로 오른쪽 손잡이가 돌린다. 손잡이 한 바퀴 = 축 한 바퀴.
# 원본(src/mm507/models/m315.ts, kit/k315.ts, docs/mm507-sheets/315.md)과 다르게 한 것(까닭은 GUIDE.simplify): 철사 대신 공 머리를 우묵한 자리에 얹음, 구동 축이 뒤가 아니라 오른쪽에서 옴, 기어와 막대와 추를 굵게, 두 축을 앞뒤로 갈라지는 상자가 받치고 기어 앞에 살창을 둠.
#   원뿔의 반각(12.6도)과 비 1 대 1, 이 12개, 축 기어의 이가 아래를 보는 것은 원본 그대로.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y, 오른쪽이 +x.
# 「축 좌표」(u, v, w): 세운 축은 (XS + u, w, ZC - v), 구동 축은 두 축이 만나는 점에서 (XS + w, YD + u, ZC + v).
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

if __name__ == "__main__":                            # 검사에서 셈을 나눠 돌릴 때
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402
import checks_plate as XP  # noqa: E402


def _one_thread():
    """일꾼으로 불렸을 때 입체 셈(manifold)이 실 하나로만 돌게: 처음 셈할 때 보이는 코어 수로 실의 수가 정해지므로, 잠깐 코어 하나만 보이게 하고 한 번 셈한 뒤 되돌림. 값은 그대로이고 헛도는 CPU 만 줄어듦"""
    if sys.platform != "win32":
        return
    import ctypes
    k = ctypes.WinDLL("kernel32")
    k.GetCurrentProcess.restype = ctypes.c_void_p
    a, b = ctypes.c_size_t(), ctypes.c_size_t()
    h = ctypes.c_void_p(k.GetCurrentProcess())
    if k.GetProcessAffinityMask(h, ctypes.byref(a), ctypes.byref(b)) and k.SetProcessAffinityMask(h, ctypes.c_size_t(a.value & -a.value)):
        try:
            _ = (mf.Manifold.sphere(9.0, 256) - mf.Manifold.sphere(9.0, 256).translate((3.0, 1.0, 0.0))).volume()
        finally:                                      # 셈이 잘못되어도 코어를 꼭 되돌림
            k.SetProcessAffinityMask(h, a)


if sys.argv[1:2] == ["--job"]:
    _one_thread()
NO = 315
NAME = "원뿔 진자"
MODEL = "m315"
DEG = math.pi / 180
ST = math.sqrt(0.5)

# ═════════════════ 원본 값(kit/k315.ts K315, 모델 단위) ═════════════════
OR_S, OR_ARM, OR_R, OR_L, OR_BOB = 3.15, 1.00, 0.48, 2.202930, 1.80      # 매단 점의 높이, 팔의 높이, 팔 끝이 도는 반지름, 매단 점에서 막대 끝과 추까지
ALPHA = math.degrees(math.atan(OR_R / (OR_S - OR_ARM)))                   # 원뿔의 반각 12.585도

# ═════════════════ 자리 ═════════════════
XS, ZC, YD = -10.0, 35.8, 47.8                         # 세운 축의 가로 자리와 뒤판에서의 거리, 구동 축의 높이
S = (XS, 160.0, ZC)                                   # 매단 점(공 머리의 가운데)

# ═════════════════ 베벨 기어(둘이 같은 꼴) ═════════════════
ZT, MOD, PA_ = 12, 4.4, 25.0                          # 이의 수(원본 그대로), 바깥쪽 끝의 모듈, 압력각
RP = ZT * MOD / 2                                     # 바깥쪽 끝의 피치 반지름
TOE = 0.65                                            # 안쪽 끝은 바깥쪽 끝의 몇 배인가(두 축이 만나는 점에서)
ADD, DED = 0.75 * MOD, 1.00 * MOD                     # 이끝과 이뿌리의 높이(바깥쪽 끝)
FR = 0.45                                             # 이뿌리의 둥근 살이 시작하는 높이(모듈의 배)
BL = 0.90                                             # 이 하나의 두께에서 뺀 양
CROWN, S_MID = 0.25, 0.86                             # 이의 두 끝에서 옆면마다 더 깎은 양과, 가장 볼록한 자리: 축이 조금 기울어도 이의 가운데가 닿게
OFF = 1.20                                            # 두 기어를 만나는 점에서 저마다 물러 놓은 양
AX = 0.60                                             # 두 축이 길이 쪽으로 노는 양
CV = 1.0                                              # 기어와 상자 벽의 틈
# ═════════════════ 세운 축과 팔 ═════════════════
RJ, RB = 17.0, 7.0                                    # 위 목과 아래 목의 반지름
JC = 0.30                                             # 목과 구멍의 틈(한쪽)
R_CORE, F_C = 11.5, 2.0                               # 아래 목이 기어와 만나는 데의 반지름과 둥글림
Y_FOOT, Y_LID1 = 11.5, 92.0                           # 아래 끝이 얹히는 바닥, 위 받침의 위
YA0, YA1 = 97.0, 109.5                                # 팔의 아래와 위
Y_NK, R_NK = 91.8, 18.4                               # 목이 팔 밑에서 원뿔로 굵어지기 시작하는 높이와 팔에 닿는 반지름(고리 구멍의 오므라든 바닥을 살 속에 품게)
Y_J = Y_NK - 2.1                                      # 상자 위쪽 목 받침의 위 끝(그 위는 원뿔을 따라 넓게 비움)
YA = (YA0 + YA1) / 2                                  # 고리의 가운데 높이
R = (S[1] - YA) * math.tan(ALPHA * DEG)               # 팔 끝 고리가 도는 반지름
RO, RI, FLARE = 9.1, 5.4, 0.35                        # 고리의 바깥 반지름, 구멍의 가장 좁은 데(가운데 높이)의 반지름, 위아래로 벌어지는 비
HUB = 18.8                                            # 팔이 축에 붙은 데의 반지름
# ═════════════════ 진자(매단 점이 원점, 막대가 -w) ═════════════════
RH, RN, RT = 11.0, 4.5, 4.4                           # 공 머리, 목, 아래 끝의 반지름
RR = 5.5                                              # 막대의 반지름
C_TIP, C_R = 2.6, 3.0                                 # 막대 끝을 뾰족하게 깎은 길이와 줄어든 반지름(고리 구멍이 얕아도 되게)
L_TIP = (S[1] - YA + 4.2) / math.cos(ALPHA * DEG)     # 매단 점에서 아래 끝까지
L_BOB, BOB_R, BOB_H = 44.0, 8.7, 12.0                 # 매단 점에서 추까지, 추의 반지름과 길이
CUT0, CUT1 = 7.0, 3.1                                 # 바닥에 눕히려고 깎은 면이 막대 가운데에서 떨어진 거리(머리, 아래 끝)
# ═════════════════ 구동 축 ═════════════════
DJ2, X_CN = 9.0, (107.5, 116.0)                       # 구동 축이 앞쪽 받침에서 굵어진 반지름과 굵어지는 자리(받침은 이 끝까지)
DJ = 7.8                                              # 구동 축의 반지름
XW, XW1, R_TH = 119.8, 120.3, 15.4                    # 상자의 오른쪽 끝, 거기서 손잡이가 닿는 낮은 턱의 끝과 바깥 반지름
W_J1, W_J2 = 53.0, 105.0                              # 구동 축이 닿는 두 자리 사이(여기는 구멍을 넓힘)
RG, XD0, XK = 18.5, 120.6, 148.7                      # 손잡이(축과 한 몸인 둥근 통)의 반지름, 안쪽 면과 끝
NG, G_R, G_D = 10, 3.0, 1.2                           # 손잡이 둘레의 손끝 골: 수, 반지름, 깊이
# ═════════════════ 상자(두 쪽) ═════════════════
F_D, B_D, B_D2 = 4.6, 4.5, 5.9                        # 구동 축이 손잡이와 만나는 뿌리의 둥글림, 축 속의 구멍 반지름(벽 4겹씩으로 살이 꽉 차게)
ZF, FACE = 74.8, 7.8                                  # 앞면, 앞 살창의 두께
ZH0 = ZF - FACE                                       # 앞 살창의 속 면
BOX = [(-48.0, 8.3), (XW, 8.3), (XW, 76.0), (56.0, 76.0), (46.5, 86.0), (38.0, Y_LID1), (-48.0, Y_LID1)]
POCKET = [(-23.5, 19.5), (34.0, 19.5), (34.0, 70.0), (22.0, 83.5), (-29.0, 83.5), (-38.0, 73.0), (-38.0, 60.5), (-27.5, 58.5), (-23.5, 54.0)]      # 앞 쪽 상자에서 살창 뒤로 비운 자리(기어가 보이게)
H_BOX = ("G1", "H1", "S1", "T1", "U1", "G3", "H3", "G4", "H4", "Q6", "R6", "T6", "U6", "G7", "O7")      # 상자 꼬치
SK_BOX = 80
Z_FT = 63.7                                           # 앞 상자의 발: 바닥판 앞 끝(63)보다 앞에서 책상 가까이까지 내려가 앞으로 안 넘어지게 버팀
FOOT = [(-48.0, 2.5), (-46.0, 0.5), (XW - 2.0, 0.5), (XW, 2.5), (XW, 14.0), (-48.0, 14.0)]
# ═════════════════ 위 받침 ═════════════════
BR_T = 9.0                                            # 뒤쪽 판의 두께
BR_Y0, BR_Y1 = 94.0, 178.5                            # 판의 아래와 위
BR_X, BR_W = (-57.0, 37.0), 24.0                      # 판의 왼쪽과 오른쪽, 진자 뒤로 비운 창의 반폭
BB_X, BB_Z, BB_Y0 = 20.0, 56.0, 148.0                 # 공을 감싸는 몸통의 반폭, 앞 끝, 아래 끝
CH = 0.7                                              # 공과 방 벽의 틈
LIP = 2.2                                             # 공이 앞으로 안 밀리게 우묵한 자리의 앞턱을 높인 양(들어서 넘김)
Y_CEIL = 160.0 + RH + 1.0 + LIP                       # 방의 천장
LOCK_Z = ZC + RH + 0.9 + 2.65                         # 공 앞을 막는 가로 꼬치
SK_LK, SK_BR = 40, 15
H_BR = ("F15", "G15", "M15", "N15", "F14", "G14", "M14", "N14", "F9", "G9", "M9", "N9")


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=128):
    return Point(*c).buffer(r, n // 4)


def big(g):
    return max(getattr(g, "geoms", [g]), key=lambda q: q.area)


def tf(m, ex, ey, ez, o=(0.0, 0.0, 0.0)):
    """입체의 세 축이 ex, ey, ez 로, 원점이 o 로"""
    return m.transform([[float(ex[i]), float(ey[i]), float(ez[i]), float(o[i])] for i in range(3)])


def turned(pts, n=128):
    """[(반지름, 높이)] 옆모습을 세운 축으로 한 바퀴 돌린 입체"""
    return K.CM.cross_section(Polygon([(0.0, pts[0][1]), *pts, (0.0, pts[-1][1])]).buffer(0)).revolve(n)


def sk(c, z0, z1):
    return K.prism(circ(K.SKEWER_D / 2, c, 32), z0, z1)


def clean(m):
    """한 평면의 자잘한 세모를 합쳐 STL 로 적어도 물샐틈없게"""
    for tol in (0.001, 0.002, 0.004, 0.008, 0.012, 0.016, 0.02, 0.025, 0.03):
        q = m.as_original().simplify(tol)
        if X.watertight(q):
            return q
    return m


def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def to_s(m, ang=0.0, d=(0.0, 0.0, 0.0)):
    """세운 축 좌표 → 뒤판 좌표. ang: 위에서 보아 반시계로 돈 각"""
    return tf(m.rotate((0, 0, ang)), (1, 0, 0), (0, 0, -1), (0, 1, 0), (XS + d[0], d[1], ZC + d[2]))


def to_d(m, ang=0.0, d=(0.0, 0.0, 0.0)):
    """구동 축 좌표 → 뒤판 좌표. ang: 오른쪽에서 보아 반시계로 돈 각"""
    return tf(m.rotate((0, 0, ang)), (0, 1, 0), (0, 0, 1), (1, 0, 0), (XS + d[0], YD + d[1], ZC + d[2]))


# ═════════════════ 베벨 이 ═════════════════
def tooth_line(s, e=0.0, nf=7, nt=8):
    """만나는 점에서 s 배 되는 자리의 이 반쪽(뒷원뿔 위에 편 평기어, 바깥쪽 끝의 크기로): [(반지름, 이 가운데에서의 각)] 이뿌리 가운데에서 이끝까지, 이 하나의 각"""
    rv, al = RP / math.cos(math.pi / 4), PA_ * DEG
    rb, step = rv * math.cos(al), 2 * math.pi * math.cos(math.pi / 4) / ZT
    inv = lambda a: math.tan(a) - a                                           # noqa: E731
    cut = BL + 2 * CROWN * ((s - S_MID) / ((1 - TOE) / 2)) ** 2 - 2 * e / math.cos(al)
    ra, rf = rv + ADD + e / s, rv - DED + e / s
    psi = lambda r: (math.pi * MOD / 2 - cut / s) / (2 * rv) + inv(al) - inv(math.acos(min(1.0, rb / max(r, rb))))      # noqa: E731
    r0 = max(rb + 0.02, rf + FR * MOD)
    f = step / 2 - psi(r0)                            # 이 사이 바닥은 옆면에서 옆면까지 한 줄로 둥글게
    out = [(r0 - (r0 - rf) * math.sin(q), psi(r0) + f * (1 - math.cos(q))) for q in np.linspace(math.pi / 2, 0, nf)]
    return out + [(float(r), psi(r)) for r in np.linspace(r0, ra, nt)[1:]], step


def cone_pt(r, p, s):
    """뒷원뿔 위의 자리(반지름 r, 각 p)를 만나는 점에서 s 배로 줄인 축 좌표"""
    c, wq = math.cos(math.pi / 4), 2 * RP
    return np.array([r * c * math.cos(p / c), r * c * math.sin(p / c), wq - r * c]) * s


@lru_cache(None)
def teeth(e=0.0):
    """만나는 점이 원점, 축 +w 인 베벨 이 12개(가운데까지 꽉 참). 뒷원뿔 위에 편 평기어의 이를 만나는 점으로 줄이고, 두 끝으로 갈수록 옆면을 조금 더 깎음. e: 둘레로 통통한 양"""
    rows = []
    for s in np.linspace(TOE, 1.0, 9):
        half, step = tooth_line(float(s), e)
        one = [(r, -p) for r, p in half] + [(half[-1][0], q * half[-1][1]) for q in (-0.5, 0.0, 0.5)] + half[::-1][:-1]
        rows.append([cone_pt(r, p + step * i, s) for i in range(ZT) for r, p in one])
    V = np.array(rows)
    m_, n = V.shape[:2]
    wt, wh = (cone_pt(tooth_line(q, e)[0][0][0], 0.0, q)[2] for q in (TOE, 1.0))
    ends = [[cone_pt(tooth_line(q, e)[0][0][0] - 0.001, math.atan2(*V[k, i, 1::-1]) * math.cos(math.pi / 4), q) for i in range(n)] for k, q in ((0, TOE), (-1, 1.0))]      # 두 끝 면은 뒷원뿔을 따라 이뿌리까지, 그 안은 평평하게
    V = np.vstack([V.reshape(-1, 3), *ends, [[0, 0, wt]], [[0, 0, wh]]])
    c0, c1 = m_ * n, m_ * n + n
    F = [f for k in range(m_ - 1) for i in range(n) for j in [(i + 1) % n] for f in ((k * n + i, k * n + j, k * n + n + j), (k * n + i, k * n + n + j, k * n + n + i))]
    F += [f for i in range(n) for j in [(i + 1) % n] for f in ((c0 + i, j, i), (c0 + i, c0 + j, j), (c1 + n, c0 + j, c0 + i), (c1 + i, c0 - n + i, c0 - n + j), (c1 + i, c0 - n + j, c1 + j), (c1 + n + 1, c1 + i, c1 + j))]
    m = mf.Manifold(mf.Mesh(vert_properties=V.astype(np.float32), tri_verts=np.array(F, dtype=np.uint32)))
    if m.status() != mf.Error.NoError or m.volume() <= 0:
        raise ValueError(f"베벨 이가 닫힌 입체가 아님 {m.status()} {m.volume()}")
    return m


W_HEEL = RP + DED * ST                                # 이뿌리의 바깥쪽 끝의 w
R_HEEL = RP - DED * ST                                # 그 반지름
R_TIP, W_TIP = RP + ADD * ST, RP - ADD * ST           # 이끝의 바깥쪽 끝


def back_cone(r1, w1):
    """이의 뒤: 이뿌리의 바깥쪽 끝에서 이의 뒷면과 한 면으로 이어지며 45도로 줄어들어 반지름 r1 의 목으로, w1 까지"""
    return turned([(R_HEEL - 0.002, W_HEEL - 2.0), (R_HEEL - 0.002, W_HEEL + 0.002), (r1, 2 * RP - r1), (r1, w1)])


# ═════════════════ 부품 ═════════════════
GA = 180.0 / ZT                                       # 반 칸(도): 한 기어의 이가 다른 기어의 이 사이에 오게


@lru_cache(None)
def arm_plan():
    """팔(세운 축 좌표의 위에서 본 윤곽)"""
    g = unary_union([circ(HUB), circ(RO, (R, 0.0))])
    return g.buffer(6.0, 32).buffer(-6.0, 32)


K_HI = 4.2                                            # 이만큼 위부터는 더 안 넓어짐(둘레 살을 남기려고)
K_LO = 3.2                                            # 고리 구멍이 가운데에서 이만큼 내려간 뒤 오므라듦


@lru_cache(None)
def ring_hole(e=0.0):
    """팔 끝 고리의 구멍(축 좌표): 가운데 높이가 가장 좁고 위아래로 벌어지며(위로는 K_HI 까지), 바닥은 45도로 오므라듦(뒤집어 뽑을 때 뜬 면이 없게). e: 좁아진 양"""
    h, k = YA1 - YA + 1.0, K_LO
    r = RI + FLARE * k - e
    return turned([(0.06, YA - k - r + 0.06), (r, YA - k), (RI - e, YA), (RI + FLARE * K_HI - e, YA + K_HI), (RI + FLARE * K_HI - e, YA + h)]).translate((R, 0, 0))


@lru_cache(None)
def spindle_make(e=0.0):
    """세운 축(축 좌표, w = 높이 y): 팔, 목, 기어(이가 아래), 아래 목이 한 몸"""
    g = teeth(e).translate((0, 0, YD + OFF)) + back_cone(RJ, YA0 + 0.5 - YD - OFF).translate((0, 0, YD + OFF))
    m = g + turned([(RB - 0.5, Y_FOOT), (RB, Y_FOOT + 0.5), (RB, 21.0), (R_CORE, 40.0), (R_CORE, YD + OFF + TOE * W_HEEL - F_C), *((R_CORE + F_C * (1 - math.cos(a)), YD + OFF + TOE * W_HEEL - F_C + F_C * math.sin(a)) for a in np.linspace(0, math.pi / 2, 6)), (R_CORE + F_C, YD + OFF + TOE * W_HEEL + 1.0)])
    m = m + turned([(RJ, Y_NK), (R_NK, YA0), (R_NK, YA0 + 0.5)])
    f = 2.6                                           # 고리 밑이 목과 만나는 안쪽 모서리의 둥근 살(팔의 윤곽 안에서만)
    m = m + (turned([(R_NK - 1.0, YA0 - f), *((R_NK + f * (1 - math.cos(a)), YA0 - f + f * math.sin(a)) for a in np.linspace(0, math.pi / 2, 9)), (R_NK + f, YA0 + 0.5)]) ^ K.prism(arm_plan(), YA0 - f - 1.0, YA0 + 0.5))
    return m + K.prism(arm_plan(), YA0, YA1) - ring_hole()


def grip_plan(cut=0.0):
    """손잡이의 윤곽(구동 축 좌표): 둘레에 손끝이 걸리는 얕은 골"""
    g = circ(RG - cut)
    for i in range(NG):
        a = (2 * i + 1) * math.pi / NG
        g = g.difference(circ(G_R, ((RG - G_D + G_R) * math.cos(a), (RG - G_D + G_R) * math.sin(a)), 64))
    return g.buffer(-0.8).buffer(0.8)


@lru_cache(None)
def drive_make(e=0.0):
    """구동 축(축 좌표, w = 만나는 점에서 오른쪽으로): 기어, 축, 둥근 손잡이가 한 몸. 반 칸 돌려 놓음"""
    x0, x1 = XD0 - XS, XK - XS
    m = teeth(e).rotate((0, 0, GA)).translate((0, 0, OFF)) + back_cone(DJ, x0 + 0.5 - OFF).translate((0, 0, OFF))
    m = m + turned([(DJ, X_CN[0] - XS), *((DJ2 + F_D * (1 - math.cos(a)), x0 - F_D + F_D * math.sin(a)) for a in np.linspace(0, math.pi / 2, 13)), (DJ2 + F_D, x0 + 0.5)])
    m = m + (K.prism(grip_plan(), x0, x1) ^ turned([(RG - 1.0, x0), (RG + 0.3, x0 + 1.3), (RG + 0.3, x1 - 1.3), (RG - 1.0, x1)]))
    return m - turned([(0.0, 2 * RP + OFF - 12.0), (B_D, 2 * RP + OFF - 12.0 + B_D), (B_D, X_CN[1] - XS - 3.0), (B_D2, X_CN[1] - XS - 3.0 + B_D2 - B_D), (B_D2, 999.0)])


def rod_section(w):
    """막대의 반지름(매단 점에서 아래로 w)"""
    return float(np.interp(w, (0.0, 14.0, 26.0, L_TIP - 24.0, L_TIP - 14.0, L_TIP), (RN, RN, RR, RR, RT, RT)))


def cut_at(w):
    return CUT0 + (CUT1 - CUT0) * w / L_TIP


@lru_cache(None)
def pend_make():
    """진자: 공 머리, 막대, 추가 한 몸(매단 점이 원점, 막대가 -w, 깎은 면이 -v 쪽)"""
    q = [w for w in np.r_[0.0, np.arange(12.0, L_TIP - C_TIP, 2.0), L_TIP - C_TIP]]
    prof = [(RT - C_R, -L_TIP), *((rod_section(w), -w) for w in q[::-1])]
    m = turned(prof) + mf.Manifold.sphere(RH, 96)
    m = m + turned([(BOB_R - 1.0, -L_BOB - BOB_H / 2), (BOB_R, -L_BOB - BOB_H / 2 + 1.0), (BOB_R, -L_BOB + BOB_H / 2 - 1.0), (BOB_R - 1.0, -L_BOB + BOB_H / 2)])
    # 막대 밑의 45도 치마: 눕혀 뽑을 때 뜬 면이 없게
    hull = []
    for a, b in ((9.33, L_TIP - C_TIP - 0.3),):
        n = 24
        for i in range(n):
            w0, w1 = a + (b - a) * i / n, a + (b - a) * (i + 1) / n
            pts = []
            for w in (w0, w1):
                r, c = rod_section(w), cut_at(w)
                t = max(r * math.sqrt(2) - c, 0.6) + 0.2
                pts += [(s * r * ST, -r * ST, -w) for s in (-1, 1)] + [(s * t, -c, -w) for s in (-1, 1)]
            hull.append(mf.Manifold.hull_points(np.array(pts)))
    m = m + mf.Manifold.batch_boolean(hull, mf.OpType.Add)
    big_ = mf.Manifold.cube((60, 60, 300)).translate((-30, 0, -200))          # 깎은 면 위만 남김
    t = math.degrees(math.atan((CUT0 - CUT1) / L_TIP))
    return m ^ big_.rotate((t, 0, 0)).translate((0, -CUT0, 0))


def pend_flat():
    """뽑는 자세(깎은 면이 바닥)"""
    return flat_make(pend_make().rotate((90.0 - math.degrees(math.atan((CUT0 - CUT1) / L_TIP)), 0, 0)))


def pend_dir(phi, a=ALPHA):
    """막대가 가리키는 쪽(뒤판 좌표). phi: 위에서 보아 반시계로 돈 각"""
    return np.array([math.sin(a * DEG) * math.cos(phi * DEG), -math.cos(a * DEG), -math.sin(a * DEG) * math.sin(phi * DEG)])


def pend_asm(phi, a=ALPHA, spin=0.0, d=(0.0, 0.0, 0.0)):
    """진자는 제 축으로 돌지 않고(spin 이 0) 기우는 쪽만 돎"""
    m = pend_make().rotate((0, 0, spin - phi)).rotate((0, 0.0 - a, 0)).rotate((0, 0, phi))
    return tf(m, (1, 0, 0), (0, 0, -1), (0, 1, 0), (S[0] + d[0], S[1] + d[1], S[2] + d[2]))


def spindle_asm(phi, d=(0.0, 0.0, 0.0)):
    return to_s(spindle_make(), phi, d)


def drive_asm(phi, d=(0.0, 0.0, 0.0)):
    """세운 축이 위에서 보아 반시계로 phi 돌 때의 구동 축"""
    return to_d(drive_make(), way() * phi, d)


def way():
    return -1.0                                       # 이가 만나는 자리에서 두 기어가 같은 쪽으로 가려면 거꾸로


# ═════════════════ 상자와 위 받침 ═════════════════
def pegs(hs):
    return [K.hole(h) for h in hs]


@lru_cache(None)
def rotor_room():
    """두 축과 기어가 도는 자리(틈까지)"""
    w0 = YD + OFF
    c, d = 2 * RP + AX, 1.2                           # 45도 뒷면이 길이 쪽으로 AX 놀 수 있게. 바깥쪽은 d 더 비워 목 가까운 데서만 닿게
    a = [(RB + JC, Y_FOOT), (RB + JC, 20.0), (15.0, 20.0), (15.0, w0 + TOE * W_TIP - 1.4), (R_TIP + CV, w0 + TOE * W_TIP - 1.4), (R_TIP + CV, w0 + c + d - R_TIP - CV), (RJ + JC, w0 + c - RJ - JC), (RJ + JC, Y_J), (R_NK + 2.4, Y_J + 1.2), (R_NK + 2.4, Y_J + 1.8), (R_NK + 9.0, YA0)]
    x0 = OFF + TOE * W_TIP - 1.4
    b = [(R_TIP + CV, x0), (R_TIP + CV, OFF + c + d - R_TIP - CV), (DJ + JC, OFF + c - DJ - JC), (DJ + JC, W_J1), (DJ + 0.9, W_J1 + 0.6), (DJ + 0.9, W_J2 - 0.6), (DJ + JC, W_J2), (DJ + JC, X_CN[0] - XS), (DJ2 + JC, X_CN[1] - XS), *((DJ2 + 0.5 + F_D * (1 - math.cos(a)), XD0 - XS - F_D + F_D * math.sin(a) - 0.9) for a in np.linspace(math.asin(0.9 / F_D), math.pi / 2, 9)), (DJ2 + F_D + 0.8, XW1 - XS), (DJ2 + F_D + 0.8, 199.0)]
    return to_s(turned(a)) + to_d(turned(b)) + K.prism(box(XS + 10.0, YD + 10.0, XS + 23.0, YD + 23.0), ZC - 28.0, ZC + 28.0) + K.prism(box(XS + 12.0, 20.0, XS + 18.0, YD + 12.0), ZC - 7.5, ZC + 1.0)      # 두 방이 만나는 모서리와 두 방 사이의 얇은 살을 없앰


@lru_cache(None)
def box_half(rear, e=0.0):
    """상자의 뒤쪽(True)과 앞쪽. 두 축을 앞뒤에서 감싸 받침. e: 살창 구멍의 벽마다 넓어진 양"""
    m = K.prism(Polygon(BOX).buffer(-3.0).buffer(3.0), 0.0 if rear else ZC, ZC if rear else ZF)
    ring = tf(turned([(R_TH + 0.5, XW - XS - 1.0), (R_TH + 0.5, XW - XS), (R_TH, XW1 - XS)]), (0, 1, 0), (0, 0, 1), (1, 0, 0), (XS, YD, ZC))
    m = m + (ring ^ mf.Manifold.cube((300, 300, 100)).translate((-100, 0, ZC - 100.0 if rear else ZC))) - rotor_room()
    if not rear:
        m = m + K.prism(Polygon(FOOT), Z_FT, ZF)
        m = m - K.prism(Polygon(POCKET).buffer(-3.0).buffer(3.0), ZC - 1.0, ZH0) - mf.Manifold.batch_boolean([slit_cut(g.buffer(e, 6) if e else g) for g in slits()], mf.OpType.Add)
    return m - K.prism(unary_union([circ(K.FIT_D / 2, c, 64) for c in pegs(H_BOX)]), -1, 99)


EYE = X.model_eye((1.2, 2.3, 4.7), (0.0, 1.62, 0.2), (XS, YA + (1.62 - OR_ARM) * (S[1] - YA) / (OR_S - OR_ARM), ZC), (S[1] - YA) / (OR_S - OR_ARM))      # 원본을 처음 볼 때의 눈 자리


EYE_S = (EYE[0], EYE[1], (ZH0 + ZF) / 2 + 125.0)          # 살창 구멍이 모이는 자리: 원본의 눈 자리에서 앞으로 조금 물러난 데(구멍의 벽이 45도 넘게 뜨지 않게)
Y_RIB = 34.0                                          # 살창 구멍의 아래 끝(이보다 아래로는 원본의 눈 자리에서 기어가 안 보임)
GAP, BAR = 6.2, 2.6                                   # 살창 구멍의 폭과 살의 폭


@lru_cache(None)
def slits():
    """앞 살창의 구멍(세로로 긴 줄: 눈이 위에서 내려다보므로 살이 이를 덜 가림. 판 가운데 깊이에서의 윤곽)"""
    q = (EYE_S[2] - (ZH0 + ZF) / 2) / (EYE_S[2] - ZH0 + 0.5)      # 구멍은 뒤로 갈수록 눈 자리에서 멀어지며 넓어지므로, 뒤 끝에서도 벽을 안 파먹게
    p_ = Polygon(POCKET).buffer(-3.0).buffer(3.0)
    room = affinity.scale(p_, q, q, origin=(EYE_S[0], EYE_S[1])).buffer(-0.15).intersection(p_)
    out, p = [], GAP + BAR
    for i in range(-6, 7):
        x = XS + 2.8 + (i + 0.5) * p
        g = box(x - GAP / 2, Y_RIB + 1.5, x + GAP / 2, 199.0).intersection(room).buffer(-1.5)
        if not g.is_empty and big(g).area > 3.0:
            out.append(big(g).buffer(1.5, 12))
    return out


def slit_cut(g):
    """살창 구멍 하나를 눈 자리 쪽으로 모이게(앞이 조금 좁게) 뚫는 입체"""
    zm = (ZH0 + ZF) / 2
    k = lambda z: (EYE_S[2] - z) / (EYE_S[2] - zm)                                # noqa: E731
    z0, z1 = float(ZH0 - 0.5), float(ZF + 0.5)
    c = affinity.scale(affinity.translate(g, -EYE_S[0], -EYE_S[1]), k(z0), k(z0), origin=(0, 0))
    q = float(k(z1) / k(z0))
    return K.CM.cross_section(c).extrude(z1 - z0, 0, 0.0, (q, q)).translate((float(EYE_S[0]), float(EYE_S[1]), z0))


def bracket_plan():
    """위 받침의 뒤쪽 판"""
    (a, b), c, w = BR_X, 4.0, BR_W
    g = Polygon([(a + c, BR_Y0), (XS - w - c, BR_Y0), (XS - w, BR_Y0 + c), (XS - w, BB_Y0 + 4 - 2 * c), (XS - w + c, BB_Y0 + 4 - c), (XS + w - c, BB_Y0 + 4 - c), (XS + w, BB_Y0 + 4 - 2 * c), (XS + w, BR_Y0 + c), (XS + w + c, BR_Y0), (b - c, BR_Y0), (b, BR_Y0 + c), (b, BR_Y1 - c), (b - c, BR_Y1), (a + c, BR_Y1), (a, BR_Y1 - c), (a, BR_Y0 + c)])
    return g.union(box(XS - BB_X, BB_Y0, XS + BB_X, BR_Y1)).buffer(8.0, 32).buffer(-8.0, 32)      # 창의 안쪽 모서리와 몸통이 만나는 데를 반지름 8 로 둥글림


@lru_cache(None)
def ball_room(e=0.0):
    """공 머리가 앉는 방(매단 점이 원점, w 가 높이, 앞은 -v): 45도 우묵한 자리, 그 위의 방, 막대가 기우는 아래 구멍. 앞으로 트임"""
    r, c = RH + CH, RH / ST
    d = (c - RN / math.cos(ALPHA * DEG) - 0.7) / (1 + math.tan(ALPHA * DEG))      # 우묵한 자리가 끝나는 깊이
    lo = BB_Y0 - S[1] - 1.0
    pr = [(c - d + (-d - lo) * 0.7, lo), (c - d, -d), (r, r - c), (r, Y_CEIL - S[1])]
    m = turned(pr)
    p2 = [pr[0], pr[1], (c - d, LIP - d), (r, r - c + LIP), pr[3]]      # 앞으로 난 길은 LIP 만큼 높아서 공이 우묵한 자리로 떨어져 앉음
    side = Polygon([(-q[0], q[1]) for q in p2] + [q for q in p2[::-1]])
    way_ = tf(K.prism(side, 0.0, 60.0), (1, 0, 0), (0, 0, 1), (0, -1, 0))
    return m + way_


@lru_cache(None)
def bracket_make():
    """위 받침(뒤판 좌표)"""
    b = Polygon([(XS - BB_X, BB_Y0), (XS + BB_X, BB_Y0), (XS + BB_X, BR_Y1), (XS - BB_X, BR_Y1)])
    m = K.prism(bracket_plan(), 0.0, BR_T) + K.prism(b, 0.0, BB_Z)
    f = 7.0                                           # 몸통과 판이 만나는 데의 빗면 살(양옆과 아래)
    m = m + tf(K.prism(Polygon([(-BB_X - f, BR_T - 1), (-BB_X - f, BR_T), (-BB_X, BR_T + f), (BB_X, BR_T + f), (BB_X + f, BR_T), (BB_X + f, BR_T - 1)]), BB_Y0, BR_Y1), (1, 0, 0), (0, 0, 1), (0, -1, 0), (XS, BB_Y0 + BR_Y1, 0.0))
    m = m - tf(ball_room(), (1, 0, 0), (0, 0, -1), (0, 1, 0), S)
    m = m - lock_bore()
    return m - K.prism(unary_union([drop(c, K.FIT_D / 2) for c in pegs(H_BR)]), -1, 99)


LOCK_Y = 160.0


def drop(c, r):
    """세워 뽑을 때 위(-y)가 될 쪽을 45도로 뾰족하게 한 둥근 구멍(뜬 면이 없게)"""
    q = r * ST
    return circ(r, c, 64).union(Polygon([(c[0] - q, c[1] - q), (c[0] + q, c[1] - q), (c[0], c[1] - 2 * q)]))


def lock_bore(r=None):
    """공 앞을 막는 가로 꼬치의 구멍(오른쪽에서 들어가 왼쪽 벽 속 2.5 mm 앞에서 막힘)"""
    x0 = XS - BB_X + 2.5
    g = circ(r, (0, 0), 48) if r else affinity.rotate(drop((0, 0), K.FIT_D / 2), -90, origin=(0, 0))
    return tf(K.prism(g, 0.0, float(SK_LK) if r else 99.0), (0, 1, 0), (0, 0, 1), (1, 0, 0), (x0, LOCK_Y, LOCK_Z))


@lru_cache(None)
def statics():
    b = K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), -K.BOARD_T, 0.0)
    b = b - K.prism(unary_union([circ(K.FIT_D / 2, c, 64) for c in pegs((*H_BOX, *H_BR))]), -20, 20)
    d = {"뒤판": b, "바닥판": mf.Manifold.cube((240, K.BASE_TOP, 96)).translate((-120, 0, -33)), "뒤 상자": box_half(True), "앞 상자": box_half(False), "위 받침": bracket_make()}
    d.update({f"상자 꼬치 {h}": sk(K.hole(h), -K.BOARD_T, SK_BOX - K.BOARD_T) for h in H_BOX})
    d.update({f"받침 꼬치 {h}": sk(K.hole(h), -K.BOARD_T, SK_BR - K.BOARD_T) for h in H_BR})
    return {**d, "가로 꼬치": lock_bore(K.SKEWER_D / 2)}


def movers(s):
    """s 바퀴 돌렸을 때(손잡이를 오른쪽에서 보아 시곗바늘 쪽으로 돌리면 팔이 위에서 보아 반시계로)"""
    a = 360.0 * s
    return {"세운 축": spindle_asm(a), "구동 축": drive_asm(a), "진자": pend_asm(a)}


# ═════════════════ 힘 ═════════════════
H50 = X.HOLD
RHO_G, G9 = 1.24e-3, 9.81e-3                          # 재료의 무게 g/mm3, 1 g 의 무게 N
T_KNOB, T_ARM = H50 * RG, H50 * (R + RO)              # 한 손이 손잡이의 둘레나 팔 끝을 50 N 으로 돌릴 때의 돌림힘
T50 = max(T_KNOB, T_ARM)
KINDS = {"세운 축": spindle_make, "구동 축": drive_make, "진자": pend_make, "뒤 상자": lambda: box_half(True), "앞 상자": lambda: box_half(False), "위 받침": lambda: bracket_make().rotate((-90, 0, 0))}


@lru_cache(None)
def heavy(name):
    """벽 4겹에 속 15퍼센트일 때의 무게 N"""
    m, v = KINDS[name](), 0.0
    b = m.bounding_box()
    for z in np.arange(b[2] + 0.5, b[5], 1.0):
        g = K.D.man_slice(m, float(z))
        v += g.area - 0.85 * g.buffer(-X.WALL).area
    return v * RHO_G * G9


def gear_push(T, w_side=1.0):
    """이가 맞물려 돌림힘 T 를 넘길 때 구동 축이 받는 힘(구동 축 좌표): 이 폭 가운데에서 둘레 쪽·벌리는 쪽"""
    al, r_ = PA_ * DEG, RP * (1 + TOE) / 2
    f = T / r_
    return np.array([0.0, f, 0.0]) + f * math.tan(al) * ST * np.array([-1.0, 0.0, 1.0]), np.array([r_, 0.0, r_ + OFF])


JD = X.Journal((2 * RP + OFF - DJ + 1.0, W_J1), (X_CN[1] - 6.0 - XS, X_CN[1] - XS), (DJ, DJ2), (DJ + 1.0) / ST, R_TH)      # 구동 축(축 좌표)
JS = X.Journal((Y_FOOT, 20.0), (YD + OFF + 2 * RP - RJ + 1.0, Y_J), (RB, RJ), (RJ + 1.0) / ST, RB)      # 세운 축
MESH_LOSS = 0.4                                       # 이가 미끄러지며 잃는 몫 = 이만큼 곱하기 마찰


def crank_hands():
    """손잡이의 둘레 한쪽만 미는 경우들(구동 축 좌표, 미는 자리가 +u)"""
    return X.pushes((RG, 0.0, (XD0 + XK) / 2 - XS), (RG, 0.0, XK - XS), (0.0, 1.0, 0.0))


def crank(load=1.0):
    """(잠기기 시작하는 마찰들, 마찰마다의 손 힘): 팔 끝 고리를 1 N 으로 붙들 때와 진자·축의 무게까지"""
    lock = {f"손잡이 {k}": v for k, v in X.turn_lock(JD, crank_hands()).items()}
    y = np.array([(R, 0.0, YA)])
    gp, pt = gear_push(1.0)
    a, one = pt[0], np.array([gp[0], gp[1], -gp[2]])      # 세운 축에는 반대로: 축을 위로 들고 옆으로 밂
    lock.update({f"세운 축을 기어가 밀 때(구멍 오차 {e:g})": min(9.0, 1.0 / max(JS.drag([(one, np.array([a, 0.0, YD + OFF + a]))], e), 1e-9)) for e in (0.0, 0.3)})
    need = {}
    for mu in X.MUS:
        Tg, ld = 0.0, [(np.array([0.0, load, 0.0]), y[0]), (np.array([0.0, 0.0, -(heavy("세운 축") + 0.3 * heavy("진자"))]), np.array([0.0, 0.0, 50.0]))]
        for _ in range(60):                           # 기어가 미는 힘과 그 때문에 커지는 축 마찰을 함께
            Tg = load * R + mu * JS.drag([*ld, (one * Tg, np.array([a, 0.0, YD + OFF + a]))], 0.3)
        Td = Tg * (1 + MESH_LOSS * mu)
        g, p = gear_push(Td)
        q = X.turn_need(JD, mu, crank_hands(), [(np.array([g[0], 0.0, g[2]]), p), (np.array([0.0, g[1], 0.0]), np.array([0.0, 0.0, p[2]])), (np.array([-heavy("구동 축"), 0.0, 0.0]), np.array([0.0, 0.0, 60.0]))], Td)
        need[mu] = q
    return lock, need


def pull():
    """받침 꼬치가 뽑히는 힘. 상자: 손잡이의 둘레, 팔 끝, 살창 앞면. 위 받침: 공 머리와 막대, 받침의 앞 끝"""
    kn = [(x, YD + RG * math.sin(a), ZC + RG * math.cos(a)) for x in (XD0, XK) for a in np.linspace(0, 2 * math.pi, 9)[:-1]]
    arm = [(XS + (R + RO) * math.cos(a), y, ZC + (R + RO) * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 9)[:-1] for y in (YA0, YA1)]
    foot = Polygon(BOX).intersection(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]))
    a = X.anchor_pull(foot, pegs(H_BOX), {"손잡이": kn, "팔 끝": arm, "앞 살창의 가장자리와 발": [(x, y, ZF) for x, y in (*BOX, *FOOT)]})
    b = X.anchor_pull(bracket_plan().intersection(box(-200, 0, 200, K.BOARD_Y[1])), pegs(H_BR), {"진자 머리와 막대": [S, (XS, S[1] - 14.0, ZC + 5.0), (XS, S[1] - 14.0, ZC - 5.0)], "위 받침의 앞 끝": [(x, y, BB_Z) for x in (XS - BB_X, XS + BB_X) for y in (BB_Y0, BR_Y1)]})
    return a, b


# ═════════════════ 부러지지 않는가 ═════════════════
def tooth_fe():
    """베벨 이 하나가 돌림힘을 다 받을 때(두 기어가 같은 꼴). 이의 두 끝을 덜어 냈으므로 닿는 자리는 이 폭의 가운데 둘레: 가운데와, 축이 기울어 양쪽으로 이 폭의 10퍼센트 옮겨 간 자리"""
    out = {}
    for core in (1.0, X.SOFT):
        for at in (-0.1, 0.0, 0.1):
            out[core, at] = [tooth_run(n, core, at, T50) for n in ((1, 2) if core == 1.0 or at else (1, 2, 3))]
    res = []
    for j, lim in ((0, X.LIM_X), (1, X.LIM_P)):
        s = max(v[-1][j] + max(v[-1][j] - v[-2][j], 0.0) for v in out.values())
        v = out[X.SOFT, 0.0]
        res.append(dict(s=s, conv=abs(v[2][j] - v[1][j]) <= 0.05 * v[2][j], lim=lim, ok=s <= lim and abs(v[2][j] - v[1][j]) <= 0.05 * v[2][j], text=f"{s:.2f}(닿는 힘 {v[-1][2]:.0f} 뉴턴. 모양을 따라 나눈 칸을 1·2·3배로: 속을 무르게 {'·'.join(f'{q[j]:.2f}' for q in v)}; 그 밖의 자리와 고른 재료(1·2배) " + ", ".join("·".join(f"{q[j]:.2f}" for q in w) for k, w in out.items() if k != (X.SOFT, 0.0)) + ". 가장 큰 마지막 값에 마지막으로 커진 만큼을 더함)"))
    return tuple(res)


def shaft_fe():
    """구동 축이 손잡이와 만나는 뿌리에서 받침까지(뽑는 자세: 손잡이 바깥 면이 바닥). 손잡이 끝을 옆으로 50 N 밀 때의 굽힘"""
    h0, h1 = XK - XD0, XK - X_CN[1]                   # 뿌리와 받침의 앞 끝의 높이
    prof = [(DJ2 + F_D * (1 - math.cos(a)), h0 + F_D - F_D * math.sin(a)) for a in np.linspace(math.pi / 2, 0, 13)] + [(DJ2, h1 + 0.5), (DJ, XK - X_CN[0]), (DJ, h0 + 40.0)]
    far = XK - XS - W_J1
    mom = lambda z: H50 * np.where(z < h1, z, h1 * np.clip((far - z) / (far - h1), 0, 1))      # noqa: E731
    return X.post_fe(prof, [(-1.0, B_D2), (XK - X_CN[1] + 3.0 - B_D2 + B_D, B_D2), (XK - X_CN[1] + 3.0, B_D), (h0 + 60.0, B_D)], h0, 0.0, mom, {"뿌리": (h0, h0 + 25.0)}, pull=H50 * 0.26, r_out=RG - G_D, h=0.25)["뿌리"]


def foot_load():
    """이가 T50 을 넘길 때 세운 축의 아래 목이 받는 힘과 위 목이 받는 힘"""
    g, p = gear_push(T50)
    q = JS.react([(np.array([g[0], g[1], -g[2]]), np.array([p[0], 0.0, YD + OFF + p[0]]))])
    return max(math.hypot(*a[0]) for a in q), max(math.hypot(*a[1]) for a in q)


def spindle_rows():
    """세운 축의 둥근 단면을 높이마다: 이가 미는 힘 때문의 굽힘과 비틀림, 팔 끝을 50 N 으로 밀 때의 굽힘"""
    f, _ = foot_load()
    y0, out = (Y_FOOT + 20.0) / 2, []
    for y in np.arange(21.0, YD + OFF + TOE * W_HEEL - F_C, 1.0):
        rr = float(np.interp(y, (21.0, 40.0), (RB, R_CORE)))
        out.append(X.post_stress(f * (y - y0), rr))
    kt = X.shoulder_kt(2 * (R_CORE + F_C), 2 * R_CORE, F_C)
    out.append(X.post_stress(f * (YD + OFF + TOE * W_HEEL - y0), R_CORE, kt=kt))
    m = H50 * (YA1 - (YD + OFF + 2 * RP - RJ))        # 팔 꼭대기를 옆으로
    top = math.hypot(X.post_stress(m, RJ), math.sqrt(3) * T50 / (2 * X.tube(RJ)))
    return max(out), top


def grip_fe(way_):
    """손잡이와 축의 뿌리(뽑는 자세, 입체): 손잡이 끝의 둘레 한쪽을 50 N 으로 밂. way_ 0 둘레 쪽으로(굽힘과 비틀림이 함께), 1 바깥으로 당김(한쪽만). 구동 축을 받침에서 붙듦.
    손잡이는 뿌리에서 15 mm 떨어진 데까지만 셈에 넣고, 그 아래에서 미는 힘은 잘린 면에 같은 힘과 같은 돌림힘으로 옮겨 줌(손끝은 바닥에서 3 mm 높이)"""
    h0 = XK - XD0
    m = tf(drive_make(), (1, 0, 0), (0, -1, 0), (0, 0, -1), (0, 0, XK - XS))
    lo, hi = (-RG - 0.3, 0.0 if way_ else -RG - 0.3, h0 - 15.0), (RG + 0.3, RG + 0.3, h0 + 9.0)

    def push(C, full, h):
        on = full & (C[2] < lo[2] + 2 * h)
        side = (on & (C[0] > RG - 4.0)).astype(float)
        if way_:
            return [(side, np.array([0.0, 0.0, -H50 / 2]))]      # 앞뒤가 같으므로 반쪽에 반의 힘
        z0, up = float(C[2][on].mean()), on & (C[1] > 8.0)
        f = H50 * (z0 - 3.0) / (2 * float(C[1][up].mean()))
        return [(side, np.array([0.0, H50, 0.0])), (up.astype(float), np.array([0.0, 0.0, f])), ((on & (C[1] < -8.0)).astype(float), np.array([0.0, 0.0, -f]))]

    def hold(x, y, z):
        q = z > hi[2] - 0.01
        return np.stack([q, q | (y < 1e-6), q], -1) if way_ else q
    return solid_fe(m, lo, hi, hold, push, hs=(0.75, 0.62, 0.53), zone=lambda x, y, z: (z < hi[2] - 2.5) & (z > lo[2] + 6.0))      # 힘을 건 면과 붙든 면의 바로 곁만 뺌


def bracket_fe(way_):
    """위 받침: 앞 끝을 50 N 으로 (0 옆, 1 아래와 위, 2 앞으로) 밀 때. 1 과 2 는 좌우가 같으므로 가로 구멍이 있는 오른쪽 반만 풂. 꼬치 구멍 둘레의 뒤쪽 테만 붙든 것으로(판이 뒤판에 기대는 도움은 안 셈)"""
    m = tf(bracket_make(), (1, 0, 0), (0, 0, -1), (0, 1, 0), (0, 0, BR_Y1))      # 뽑는 자세: (x, -z, BR_Y1 - y) 꼴
    b = m.bounding_box()
    d, half = [(1, 0, 0), (0, 0, 1), (0, -1, 0)][way_], way_ > 0
    lo = (XS, *b[1:3]) if half else b[:3]
    ps = [(x, BR_Y1 - y) for x, y in pegs(H_BR)]
    s = 1.0 if b[4] > 1.0 else -1.0                   # 앞쪽이 어느 쪽인가

    def hold(x, y, z):
        near = np.min([np.hypot(x - px, z - pz) for px, pz in ps], axis=0) < K.FIT_D / 2 + 1.6
        q = near & (np.abs(y) < 2.5)
        return np.stack([q | (x < XS + 1e-6), q, q], -1) if half else q

    def push(C, full, h):
        w = (np.abs(C[1] * s - (BB_Z - 3.0)) < 3.0) & (np.abs(C[2] - (BR_Y1 - S[1])) < 12.0)
        return [(w.astype(float), np.array([d[0], d[1] * s * -1.0, d[2]]) * H50 * (0.5 if half else 1.0))]
    near = lambda x, y, z: np.min([np.hypot(x - px, z - pz) for px, pz in ps], axis=0) > K.FIT_D / 2 + 3.0      # noqa: E731
    return solid_fe(m, lo, b[3:], hold, push, hs=(1.3, 1.1, 0.95) if way_ == 1 else (2.0, 1.6, 1.3), both=way_ == 1, zone=lambda x, y, z: near(x, y, z) & (np.abs(y) < BB_Z - 8.0))


def rod_plan(w):
    """막대의 단면(w 아래, 깎은 면이 아래쪽)"""
    r_, c = rod_section(w), cut_at(w)
    if abs(w - L_BOB) < BOB_H / 2:
        r_ = BOB_R
    return circ(r_).intersection(box(-30, -c, 30, 30))


def rod_stress():
    """막대를 두 끝(공 머리와 고리)이 받친 채 어디서나 50 N 으로 밀 때의 굽힘. 껍데기만 셈"""
    L = (S[1] - YA) / math.cos(ALPHA * DEG)
    return max(H50 * w * (L - w) / L / X.zmod_worst(X.shell(rod_plan(w))) for w in np.arange(8.0, L - 2.0, 1.0))


def ring_fe(way_):
    """팔 끝 고리(뽑는 자세, 입체): 막대가 구멍 벽을 안에서 50 N 으로 밂. way_ 0 바깥으로, 1 옆으로, 2 고리를 위아래로. 세운 축의 목에서 붙듦"""
    m = spindle_make().rotate((180, 0, 0)).translate((0, 0, YA1))
    d = [(1.0, 0.0, 0.0), (0.0, 1.0, 0.0), (0.0, 0.0, 1.0)][way_]
    lo, hi = (-HUB - 0.5, -HUB - 0.5, 0.0), (R + RO + 0.2, HUB + 1.0, YA1 - YA0 + 6.0)

    def push(C, full, h):
        x, y, z = C[0] - R, C[1], C[2] - (YA1 - YA)
        q = np.hypot(x, y)
        a = (x * d[0] + y * d[1]) / np.maximum(q, 1e-9) if way_ < 2 else x / np.maximum(q, 1e-9)
        on = (q < RI + FLARE * 2.5 + 1.0 + 0.5 * h) & (np.abs(z) < 2.5) if way_ < 2 else (q > RI + 0.5) & (C[2] < 2.0)
        return [((on & (a > 0.8)).astype(float), np.array(d) * H50)]
    return solid_fe(m, lo, hi, lambda x, y, z: z > hi[2] - 0.01, push, hs=(1.1, 0.8, 0.6), zone=lambda x, y, z: z < hi[2] - 2.0)


def face_args():
    """앞 살창의 윤곽, 구멍들, 두께, 받침(벽과 한 몸인 자리: 벽 안쪽 선을 앞뒤로만 붙듦)"""
    p_ = Polygon(POCKET).buffer(-3.0).buffer(3.0)
    out = p_.buffer(6.0)
    return out, slits(), [(None, FACE)], [("받침", LineString(p_.exterior.coords))]


def face_poke():
    """살창을 손끝으로 50 N 누를 때"""
    return XP.worst_poke(*face_args(), zone=Polygon(POCKET).buffer(-2.0))


def stress_rows():
    d, out = K.SKEWER_D, []
    f, up = foot_load()
    lo, top = spindle_rows()
    out.append(("세운 축의 아래쪽(이가 옆으로 밀 때)", lo, X.LIM_X))
    out.append(("세운 축의 위쪽(팔 꼭대기를 옆으로 밀 때)", top, X.LIM_X))
    out.append(("팔의 뿌리(고리를 위아래로 밀 때)", X.KT_ROOT * H50 * (R + RO - RJ) / X.slab(2 * RO, YA1 - YA0), X.LIM_P))
    out.append(("진자 막대(어디서나 옆으로 밀 때)", rod_stress(), X.LIM_P))
    out.append(("공 앞을 막는 가로 꼬치(막대를 앞으로 당길 때)", X.skewer(H50, 2 * (RH + CH) + 2.0, d), X.LIM_SK))
    w = BB_X - RH - CH                                # 공이 든 방의 옆벽
    a = BB_Z - (ZC - RH - CH)
    out.append(("공이 든 방의 옆벽(공을 옆으로 밀 때)", X.KT_ROOT * H50 * (BB_Z - ZC + RH) / X.slab(Y_CEIL - BB_Y0, w), X.LIM_P))
    out.append(("방의 천장(막대를 위로 밀 때)", X.KT_ROOT * H50 * 2 * (RH + CH) / 4 / X.slab(a, BR_Y1 - Y_CEIL), X.LIM_P))
    out.append(("상자 위쪽 목 받침의 앞 벽(팔을 옆으로 밀거나 이가 밀 때)", X.KT_ROOT * max(up, H50 * 1.2) * 2 * RJ / 4 / X.slab(Y_J - 84.0, ZF - ZC - RJ - JC), X.LIM_P))
    out.append(("상자 아래쪽 목 받침의 앞 벽", X.KT_ROOT * f * 2 * RB / 4 / X.slab(20.0 - Y_FOOT, ZF - ZC - RB - JC), X.LIM_P))
    return out


# ═════════════════ 손가락 끼임(위에서 본 평면: 가로 x, 세로 = 뒤판에서의 거리에 빼기) ═════════════════
def top_xy(x, z):
    """위에서 본 평면의 자리"""
    return np.array([x, -z])


@lru_cache(None)
def arm_top():
    return arm_plan().union(circ(RO, (R, 0.0)))


def nip_bodies(e):
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    wall = box(-120, 0.0, 120, 40.0)                  # 뒤판
    b = {"뒤판": ("fix", wall, 200.0), "팔": ("A", fat(arm_top()), 300.0)}
    for y in (S[1] - L_BOB, 126.0, 135.0, 146.0):     # 막대와 추를 여러 높이에서
        d = S[1] - y
        q = d * math.tan(ALPHA * DEG)
        rr_ = BOB_R if abs(d - L_BOB) < 1 else rod_section(d / math.cos(ALPHA * DEG))
        b[f"막대(높이 {y:.0f})" if rr_ < BOB_R else "추"] = ("A", affinity.translate(affinity.scale(circ(rr_ + e), 1 / math.cos(ALPHA * DEG), 1.0), q, 0.0), 300.0)
    for nm, (x0, x1) in {"위 받침의 왼쪽 다리": (BR_X[0], XS - BR_W), "위 받침의 오른쪽 다리": (XS + BR_W, BR_X[1])}.items():
        b[nm] = ("fix", fat(box(x0, -BR_T, x1, 0.0)), 200.0)
    return b


@lru_cache(None)
def nip():
    c = tuple(top_xy(XS, ZC))
    p = X.Path("손잡이를 돌려 팔과 진자가 돎", lambda t, e: {"A": (t, c)}, 0.0, 360.0, "loop", hand=[("A", (R + RO, 0.0))], same="한 바퀴마다 같은 자리")
    return X.Pinch(nip_bodies, [p], plays={"A": [(0, 0.6, 0), (0, -0.6, 0), (0, 0, 0.6), (0, 0, -0.6)]})


# ═════════════════ 요점: 막대 끝과 고리, 두 기어의 물림 ═════════════════
E3 = (0.0, 0.3, -0.3)


def ring_room(P, E, up, r_min, half, r_rod, low):
    """매단 점 P 를 지나는 곧은 막대(반지름 r_rod)가 고리 구멍(가운데 E, 축 up, 가운데 반지름 r_min, 높이 h 만큼 떨어지면 FLARE h 넓어지고 K_LO 아래로는 45도로 오므라듦. 막대는 가운데 아래로 low 까지, 끝 C_TIP 은 뾰족하게 깎임)에 안 닿고 들어가는 가장 좋은 자세의 틈 mm. 막대가 구멍 가운데 평면을 지나는 자리를 바꿔 가며 찾음"""
    P, E, up = (np.asarray(v, float) for v in (P, E, up))
    u1 = np.cross(up, (0.0, 0.0, 1.0))
    u1 = u1 / np.linalg.norm(u1)
    u2, hs, a = np.cross(up, u1), np.unique(np.r_[np.linspace(-low, half, 25), -K_LO]), np.linspace(0, 2 * math.pi, 73)[:-1]
    rho = r_min + np.where(hs < -K_LO, K_LO * FLARE + K_LO + hs, np.minimum(np.abs(hs), K_HI) * FLARE)
    r_rod = r_rod - C_R / C_TIP * np.clip(C_TIP - (hs + low), 0.0, C_TIP)[:, None, None]

    def gap(q):
        v = P - E - q[0] * u1 - q[1] * u2
        c = float(v @ up) / float(np.linalg.norm(v))
        s = np.array([v @ u1, v @ u2]) / float(v @ up)      # 높이 1 마다 옆으로 가는 양
        n = np.hypot(*s)
        w = s / n if n > 1e-9 else np.array([1.0, 0.0])
        p = q + hs[:, None, None] * s + r_rod * (np.cos(a)[:, None] * w / c + np.sin(a)[:, None] * np.array([-w[1], w[0]]))
        return float((rho - np.hypot(p[..., 0], p[..., 1]).max(1)).min())
    q, step = np.zeros(2), 1.0
    best = gap(q)
    while step > 0.004:
        got = [(gap(q + d), tuple(q + d)) for d in step * np.array([(1, 0), (-1, 0), (0, 1), (0, -1)])]
        if max(got)[0] > best:
            best, q = max(got)[0], np.array(max(got)[1])
        else:
            step /= 2
    return best


def ring_run():
    """막대 끝이 고리에 안 끼고 안 빠지는가. 구멍과 막대가 0.3 씩, 매단 점이 네 쪽과 위아래로, 세운 축이 틈만큼 기울고 위아래로, 도는 여덟 자리. 돌려줌 (경우 수, 가장 좁은 틈, 고리의 가장 좁은 데보다 막대 끝이 더 내려간 가장 짧은 길이, 막대를 끝까지 들어도 고리 속에 남는 길이, 막대가 제 굵기로 남아 있는 데가 고리의 가장 좁은 데보다 내려간 가장 짧은 길이)"""
    n, best, deep, keep, full = 0, 9.0, 9.0, 9.0, 9.0
    tilt = 2 * (JC + 0.3) / (Y_J - Y_FOOT)         # 두 목이 구멍 틈 끝까지 반대로 밀릴 때
    for eh in E3:
        for er in E3:
            for off in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
                for dy in (-0.6, AX + 0.6):
                    for a in range(0, 360, 90):
                        d = np.array([math.cos(a * DEG), 0.0, -math.sin(a * DEG)])
                        side = np.array([off[0], 0.0, off[1]], float)
                        up = np.array([side[0] * tilt, 1.0, side[2] * tilt])
                        up = up / np.linalg.norm(up)
                        E = np.array([XS, YA + dy, ZC]) + d * R + side * (JC + 0.3 + tilt * 6.0)
                        P = np.array(S) - side * 0.6
                        L = float(np.linalg.norm(P - E))
                        g = ring_room(P, E, up, RI - eh, YA1 - YA, RT + er, L_TIP + 0.3 - L)
                        n, best = n + 1, min(best, g)
                        deep = min(deep, L_TIP - 0.3 - L)
                        full = min(full, L_TIP - C_TIP - 0.3 - L)
                        keep = min(keep, L_TIP - 0.3 - L + (YA1 - YA) - (Y_CEIL - S[1] - RH + 0.6))
    return n, best, deep, keep, full


def tooth_pair(e1, e2):
    return teeth(e1).translate((0, 0, YD + OFF)), teeth(e2).rotate((0, 0, GA)).translate((0, 0, OFF))


def mesh_run(e1, e2):
    """두 기어의 물림: 이가 둘레로 e1, e2 통통할 때, 축이 구멍 틈만큼 밀리고 길이 쪽으로 노는 여러 자리, 한 이 안의 네 각. 세운 축을 세워 두고 구동 축을 양쪽으로 돌려 닿을 때까지의 각. 돌려줌 [(처음 겹침 없음, 한쪽 각, 반대쪽 각)]"""
    A0, B0 = tooth_pair(e1, e2)
    out, q = [], JC + 0.3
    near, far = -0.3, AX + 0.3
    cases = [((0, 0, 0), (0, 0, 0)), ((-q, near, 0), (near - 0.2, -q, 0)), ((q, far, 0), (far, q, 0)), ((0, near, q), (near - 0.2, 0, -q)), ((0, far, -q), (far, 0, q)), ((-q, far, 0), (near - 0.2, q, 0)), ((q, near, 0), (far, -q, 0)), ((q, near, q), (near - 0.2, q, -q))]
    for ds, dd in cases:
        for p in (0.0, 7.5, 15.0, 22.5):
            A = to_s(A0, p, ds)
            hit = lambda u: X.hit(A, to_d(B0, way() * p + u, dd)) > 1e-4      # noqa: E731,B023
            mid = next((u for u in np.linspace(0, 3.0, 13) for u in (u, -u) if not hit(u)), None)
            if mid is None:
                out.append((False, 0.0, 0.0))
                continue
            ends = []
            for s in (1, -1):
                lo, hi = 0.0, 0.5
                while hi < 20 and not hit(mid + s * hi):
                    lo, hi = hi, hi + 0.5
                for _ in range(6):
                    m = (lo + hi) / 2
                    lo, hi = (lo, m) if hit(mid + s * m) else (m, hi)
                ends.append(lo)
            out.append((True, float(mid + ends[0]), float(ends[1] - mid)))
    return out


# ═════════════════ 입체로 보는 것 ═════════════════
CAGE_H = 0.5


def cage(e=0.3, r=3.75):
    """살창 뒤에 손가락이 닿는가: 0.5 mm 칸으로 나누고, 다 눌린 가는 손가락 끝(지름 7.5 인 공)의 가운데가 앞에서 이어져 갈 수 있는 자리를 모두 찾음. 돌려줌 (그 자리에서 반지름 5 손가락에 닿는 기어의 칸 수, 앞판 속 면보다 안으로 들어온 가운데의 수, 갈 수 있는 자리 수). 앞 상자는 구멍의 벽마다 e 넓게 뽑힌 것으로"""
    lo, n = np.array([XS - 45.0, 5.0, ZC]), np.array([210, 180, 100])
    xs, ys, zs = (lo[i] + CAGE_H * (np.arange(n[i]) + 0.5) for i in range(3))
    XX, YY = np.meshgrid(xs, ys, indexing="ij")

    def vox(ms):
        V = np.zeros(n, bool)
        for m in ms:
            b = m.bounding_box()
            for k in np.nonzero((zs > b[2]) & (zs < b[5]))[0]:
                g = K.D.man_slice(m, float(zs[k]))
                if not g.is_empty:
                    V[:, :, k] |= shapely.contains_xy(g, XX, YY)
        return V

    def fat(V, r_):
        q = int(math.ceil(r_ / CAGE_H))
        g = np.arange(-q, q + 1) * CAGE_H
        B = (g[:, None, None] ** 2 + g[None, :, None] ** 2 + g[None, None, :] ** 2) <= r_ * r_
        good = sorted(2 ** a * 3 ** b * 5 ** c for a in range(1, 10) for b in range(4) for c in range(3))
        sh, ax_ = [next(s for s in good if s >= int(a) + 2 * q) for a in n], (0, 1, 2)
        F = np.fft.irfftn(np.fft.rfftn(V.astype(np.float32), sh, ax_) * np.fft.rfftn(B.astype(np.float32), sh, ax_), sh, ax_)
        return F[q:q + n[0], q:q + n[1], q:q + n[2]] > 0.5
    free = ~fat(vox([box_half(False, e)]), r)
    at = np.zeros(n, bool)
    at[:, :, -1] = free[:, :, -1]
    was = -1
    while at.sum() != was:
        was = at.sum()
        for i in range(3):
            for d in (1, -1):
                P, Q = np.moveaxis(at, i, 0)[::d], np.moveaxis(free, i, 0)[::d]
                for k in range(1, len(P)):
                    P[k] |= P[k - 1] & Q[k]
    room = shapely.contains_xy(Polygon(POCKET).buffer(4.0), XX, YY)[:, :, None] & (zs < ZH0)
    mv = vox([f(a) for a in (0.0, 10.0, 20.0) for f in (spindle_asm, drive_asm)]) & (zs < ZF) & (YY[:, :, None] < Y_LID1 - 4)
    return int((mv & fat(at, 5.0)).sum()), int((at & room).sum()), int(at.sum())


def openings():
    """앞 살창 구멍의 가장 큰 내접원 지름(가장 좁은 단면에서)"""
    m, best, out = box_half(False), 99.0, Polygon(BOX).buffer(-3.0).buffer(3.0)
    for z in np.arange(ZH0 + 0.05, ZF, 0.5):
        g = out.difference(K.D.man_slice(m, float(z)).buffer(0.001))
        best = min(best, max(2 * shapely.maximum_inscribed_circle(q.simplify(0.002), 0.005).length + 0.02 for q in getattr(g, "geoms", [g]) if q.area > 0.5))
    return best


def finger():
    """손잡이를 쥔 손가락(지름 16, 끝 15 mm)과 다른 것 사이. 무대가 놓인 책상(높이 0, 끝없이 넓음)까지. 손잡이가 오른쪽을 보므로 오른쪽이 위가 되게 돌려서 셈"""
    turn = lambda m: tf(m, (0, 0, 1), (1, 0, 0), (0, 1, 0))                   # noqa: E731  x→z, y→x, z→y
    S0 = {k: turn(statics()[k]) for k in ("뒤판", "바닥판", "뒤 상자", "앞 상자")}
    table = turn(mf.Manifold.cube((900, 5, 900)).translate((-400, -5, -400)))
    return min(X.finger_gap((YD, ZC), RG, XK, {k: m}) for k, m in {**S0, "책상": table}.items())


def over():
    S0 = {k: m for k, m in statics().items()}
    S1 = {k: m for k, m in S0.items() if k not in ("뒤판", "바닥판")}
    a = X.overlap(S1, movers, [i / 24 for i in range(24)] + [i / 96 for i in range(1, 8)])
    b = X.overlap({"바닥판": S0["바닥판"].translate((0, 0, 0)) - S0["뒤판"], "뒤판": S0["뒤판"]}, lambda s: {**movers(s), "뒤 상자": S0["뒤 상자"], "앞 상자": S0["앞 상자"], "위 받침": S0["위 받침"]}, [0.0, 0.25, 0.5, 0.75])
    return a, b


def join(ms):
    return mf.Manifold.batch_boolean(list(ms), mf.OpType.Add)


def stops():
    """안 빠짐: (처음 닿는 거리, 0.4 mm 더 갔을 때 막힌 부피)"""
    S0, M, f = statics(), movers(0.0), X.first_stop
    bx = [S0["뒤 상자"], S0["앞 상자"]]
    br = [S0["위 받침"], S0["가로 꼬치"]]
    out = {"세운 축 위로": f(M["세운 축"], bx, (0, 1, 0)), "세운 축 아래로": f(M["세운 축"], bx, (0, -1, 0)), "구동 축 오른쪽으로": f(M["구동 축"], bx, (1, 0, 0)), "구동 축 왼쪽으로": f(M["구동 축"], bx, (-1, 0, 0))}
    for nm, d in (("위로", (0, 1, 0)), ("앞으로", (0, 0, 1)), ("뒤로", (0, 0, -1)), ("아래로", (0, -1, 0)), ("왼쪽으로", (-1, 0, 0)), ("오른쪽으로", (1, 0, 0))):
        out["진자 머리 " + nm] = f(M["진자"], br, d)
    return out


def wrong():
    """틀리게 끼울 때 막히는 부피"""
    S0, out = statics(), {}
    half = lambda m, c: m.translate((-c[0], -c[1], 0)).rotate((0, 0, 180)).translate((c[0], c[1], 0))      # noqa: E731
    pk = join(S0[k] for k in S0 if k.startswith("상자 꼬치"))
    c = ((BOX[0][0] + XW) / 2, (BOX[0][1] + Y_LID1) / 2)
    out["앞 상자를 위아래로 돌려"] = X.hit(half(S0["앞 상자"], c), pk)
    out["뒤 상자를 위아래로 돌려"] = X.hit(half(S0["뒤 상자"], c), pk)
    out["위 받침을 위아래로 돌려"] = X.hit(half(S0["위 받침"], (sum(BR_X) / 2, (BR_Y0 + BR_Y1) / 2)), join(S0[k] for k in S0 if k.startswith("받침 꼬치")))
    sp, dr = movers(0.0)["세운 축"], movers(0.0)["구동 축"]
    out["세운 축을 거꾸로"] = X.hit(sp.translate((-XS, -(Y_FOOT + YA1) / 2, -ZC)).rotate((0, 0, 180)).translate((XS, (Y_FOOT + YA1) / 2, ZC)), S0["뒤 상자"])
    out["구동 축을 거꾸로"] = X.hit(dr.translate((-(XS + XK) / 2, -YD, -ZC)).rotate((0, 180, 0)).translate(((XS + XK) / 2, YD, ZC)), S0["뒤 상자"])
    out["두 축을 바꿔서: 구동 축을 세운 자리에"] = X.hit(to_s(drive_make()), S0["뒤 상자"])
    out["두 축을 바꿔서: 세운 축을 누운 자리에"] = X.hit(to_d(spindle_make()), S0["뒤 상자"])
    return out


def pend_in(d):
    """진자를 거는 동안: 고리가 앞에 와 있고(팔이 앞을 봄) 막대 끝은 고리 속에, 머리는 매단 점에서 앞으로 d 나와 있을 때"""
    E = np.array([XS, YA, ZC + R])
    up = 0.2 + LIP * min(d / 1.5, 1.0)                # 앞턱을 넘을 만큼 들고 밀어 넣은 뒤 내려놓음
    P = np.array([S[0], S[1] + up, S[2] + d])
    v = E - P
    a = math.degrees(math.atan2(abs(v[2]), -v[1]))
    return pend_asm(-90.0 if v[2] > 0 else 90.0, a, 0.0, (0.0, up, d))


def order():
    """조립 순서대로 끼울 때의 겹침"""
    S0, z = statics(), (0, 0, 1)
    pk, pb = (join(S0[k] for k in S0 if k.startswith(q)) for q in ("상자 꼬치", "받침 꼬치"))
    out = []
    spin = -90.0                                      # 팔이 앞을 보는 자세
    q = [spindle_asm(spin), drive_asm(spin)]
    out += X.assembly([S0["뒤판"]], [("위 받침", S0["위 받침"], z, 40.0), ("받침 꼬치들", pb, z, 60.0), ("뒤 상자", S0["뒤 상자"], z, 40.0), ("상자 꼬치들", pk, z, 90.0)])
    now = [S0["뒤판"], S0["위 받침"], pb, S0["뒤 상자"], pk]
    out.append(("함께 물린 두 축", max(X.slide_in(m, now, z, 60.0) for m in q)))
    now += q
    out += X.assembly(now, [("앞 상자", S0["앞 상자"], z, 80.0)])
    now += [S0["앞 상자"]]
    out.append(("고리에 끝을 넣고 머리를 뒤로 미는 진자", max(X.hit(pend_in(d), m) for d in np.arange(0.0, 36.1, 1.5) for m in now)))
    now.append(pend_in(0.0))
    return out + X.assembly(now, [("가로 꼬치", S0["가로 꼬치"], (1, 0, 0), 50.0)])


def seen():
    """원본에서 보이는 일하는 면이 보이는 몫"""
    cone = lambda s, d, r_: [np.array(S) + pend_dir(360 * s) * d + r_ * np.array([math.sin(b), 0.0, math.cos(b)]) for b in (-0.7, 0.0, 0.7)]      # noqa: E731

    def rod(s):
        return [p for d in np.arange(18.0, L_TIP - 10.0, 4.0) for p in cone(s, d, (BOB_R if abs(d - L_BOB) <= BOB_H / 2 else rod_section(d) / math.cos(ALPHA * DEG)) + 0.3)]

    def ring(s):
        a = 360 * s * DEG
        c = np.array([XS + R * math.cos(a), YA1 + 0.05, ZC - R * math.sin(a)])
        return [c + (RO - 1.0) * np.array([math.cos(b), 0.0, math.sin(b)]) for b in np.linspace(0, 2 * math.pi, 13)[:-1]] + [c + np.array([(RO + 0.1) * math.sin(b), -4.0, (RO + 0.1) * math.cos(b)]) for b in (-0.8, -0.4, 0.0, 0.4, 0.8)]

    def teeth_of(which):                              # 앞을 보는 이들의 이끝(넓은 끝에서 좁은 끝까지)과 넓은 끝의 가운데
        def f(s):
            out = []
            for i in range(ZT):
                a = 360.0 * i / ZT + (0.0 if which == "축" else GA)
                for q in (0.7, 0.8, 0.9, 0.99):
                    p = cone_pt(tooth_line(q)[0][-1][0] + 0.1, 0.0, q)
                    m = (p[0] * math.cos(a * DEG), p[0] * math.sin(a * DEG), p[2] + OFF)
                    b = (360 * s if which == "축" else way() * 360 * s) * DEG
                    u, v, w = m[0] * math.cos(b) - m[1] * math.sin(b), m[0] * math.sin(b) + m[1] * math.cos(b), m[2]
                    if which == "축" and v < -8.0:
                        out.append(np.array([XS + u, YD + w, ZC - v]))
                    if which != "축" and v > 8.0:
                        out.append(np.array([XS + w, YD + u, ZC + v]))
            # 원본에서도 그 눈 자리에서는 제 기어의 몸에 가려 안 보이는 자리만 뺌(규칙: 원본에서도 안 보이는 것은 항목이 아님). 다른 기어나 상자가 가리는 것은 모두 가려진 것으로 셈
            return [p for p, k in zip(out, X.visible(out, [spindle_asm(360 * s) if which == "축" else drive_asm(360 * s)], EYE)) if k]
        return f
    al = lambda s: [m for k, m in {**statics(), **movers(s)}.items() if k not in ("뒤판", "바닥판")]      # noqa: E731
    return X.seen({"원뿔을 그리는 막대와 추": rod, "막대 끝을 끄는 팔 끝의 고리": ring, "세운 축의 베벨 기어(앞을 보는 이의 이끝에서, 원본에서도 제 몸에 가려지는 데만 빼고)": teeth_of("축"), "구동 축의 베벨 기어(앞을 보는 이의 이끝에서, 원본에서도 제 몸에 가려지는 데만 빼고)": teeth_of("구동")}, al, [i / 16 for i in range(16)], EYE)


def tip_over():
    """손잡이를 그냥 돌릴 때(짐은 제 무게뿐) 무대가 안 넘어짐: (손 힘 N, 앞으로 넘어뜨리는 돌림힘, 뽑은 부품들의 무게만으로 버티는 돌림힘, 오른쪽으로 넘어뜨리는 돌림힘, 버티는 돌림힘) N mm. 넘어가는 줄은 앞 상자의 발 끝. 판과 바닥판의 무게는 빼고 셈"""
    H = max(crank(0.0)[1][0.77].values())
    w, m = 0.0, np.zeros(2)
    for k, s in {**movers(0.0), **{q: statics()[q] for q in ("뒤 상자", "앞 상자", "위 받침")}}.items():
        b = s.bounding_box()
        c = np.array([sum(K.D.man_slice(s, float(z)).area * f for z, f in ((z, z) for z in np.arange(b[2] + 0.5, b[5], 1.0))), 0.0]) / max(sum(K.D.man_slice(s, float(z)).area for z in np.arange(b[2] + 0.5, b[5], 1.0)), 1e-9)
        x = np.average([K.D.man_slice(s, float(z)).centroid.x for z in np.arange(b[2] + 0.5, b[5], 1.0)])
        w += heavy(k)
        m += heavy(k) * np.array([c[0], x])
    return H, H * (YD + RG), w * ZF - m[0], H * (XK - 120.0), w * 120.0 - m[1]


# ═════════════════ 벽돌 유한 요소(정육면체 칸) ═════════════════
def brick_unit(nu=0.35):
    """한 변 1 인 정육면체 요소: (강성, 가우스 점마다의 응력 행렬 8x6x24). 굽힘을 바로 보는 안쪽 변형 셋을 넣은 8점 요소"""
    lam, mu = nu / ((1 + nu) * (1 - 2 * nu)), 0.5 / (1 + nu)
    D = np.diag([2 * mu] * 3 + [mu] * 3)
    D[:3, :3] += lam
    Q8 = np.array([[i, j, k] for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)], float)
    row = lambda g: np.array([[g[0], 0, 0], [0, g[1], 0], [0, 0, g[2]], [g[1], g[0], 0], [0, g[2], g[1]], [g[2], 0, g[0]]])      # noqa: E731
    B, Q = [], []
    for p in Q8 / math.sqrt(3):
        B.append(np.hstack([row([s[c] / 4 * np.prod([1 + s[m] * p[m] for m in range(3) if m != c]) for c in range(3)]) for s in Q8]))
        Q.append(np.hstack([row(np.eye(3)[c] * -4 * p[c]) for c in range(3)]))
    B, Q = np.array(B), np.array(Q)
    dot = lambda a, b: np.einsum("gki,kl,glj->ij", a, D, b) / 8               # noqa: E731
    A = np.linalg.solve(dot(Q, Q), dot(Q, B))
    return dot(B, B) - dot(B, Q) @ A, np.einsum("kl,gli->gki", D, B - Q @ A)


def lumps(KE, e, con, dof, free, xyz, size):
    """풀이를 빨리 모이게 하는 거친 풀이: 마디를 한 변 size 의 덩이로 묶고, 덩이마다 옮기고 도는 여섯 움직임으로만 본 작은 식의 답을 줌(답은 그대로이고 되풀이만 줄어듦). 돌려줌 남은 힘 → 고칠 양"""
    _, g = np.unique((np.floor(xyz / size)).astype(int), axis=0, return_inverse=True)
    g = g.ravel()
    m, cnt = int(g.max()) + 1, np.bincount(g)
    c = np.stack([np.bincount(g, xyz[:, i]) / cnt for i in range(3)], 1)
    q = (xyz - c[g]) / size
    R = np.zeros((len(xyz), 3, 6))
    R[:, (0, 1, 2), (0, 1, 2)] = 1.0
    R[:, 0, 4], R[:, 0, 5], R[:, 1, 3], R[:, 1, 5], R[:, 2, 3], R[:, 2, 4] = q[:, 2], -q[:, 1], -q[:, 2], q[:, 0], q[:, 1], -q[:, 0]
    R *= free.reshape(-1, 3)[:, :, None]
    A, step = np.zeros((m * m, 36)), 40000
    for s in range(0, len(con), step):
        k = con[s:s + step]
        Rk, gk = R[k], g[k]
        for b in range(8):
            Kb = np.einsum("ij,njk->nik", KE[:, 3 * b:3 * b + 3].astype(float), Rk[:, b]) * e[s:s + step, None, None]
            for a in range(8):
                v = np.einsum("nij,nik->njk", Rk[:, a], Kb[:, 3 * a:3 * a + 3]).reshape(-1, 36)
                key, inv = np.unique(gk[:, a].astype(np.int64) * m + gk[:, b], return_inverse=True)
                A[key] += np.stack([np.bincount(inv.ravel(), v[:, i], len(key)) for i in range(36)], 1)
    A = A.reshape(m, m, 6, 6).transpose(0, 2, 1, 3).reshape(6 * m, 6 * m)
    d = np.diag(A).copy()
    A[np.diag_indices(6 * m)] += np.where(d > 1e-9 * d.max(), 1e-7 * d, d.max())
    Ai = np.linalg.inv((A + A.T) / 2)
    at = (g[:, None] * 6 + np.arange(6)).ravel()

    def fix_(r):
        b = np.bincount(at, np.einsum("nij,ni->nj", R, r.reshape(-1, 3)).ravel(), 6 * m)
        return np.einsum("nij,nj->ni", R, (Ai @ b).reshape(m, 6)[g]).ravel()
    return fix_


def brick_fe(E, h, fix, F, tol=1e-4, both=False):
    """칸(한 변 h)마다의 굳기 E 로 이루어진 입체를 fix 마디에서 붙들고 마디 힘 F 를 걸 때: 칸마다 (층 사이 응력, 폰 미제스)의 가장 큰 가우스 점 값과 칸 번호. fix 는 마디마다 하나 또는 셋(가로·세로·높이). both: 힘이 거꾸로일 때까지 함께 봄(곧은 셈이라 부호만 바뀜)"""
    KE, SB = brick_unit()
    KE, SB = KE.astype(np.float32), SB.astype(np.float32)
    I, J, L = np.nonzero(E > 0)
    shape = F.shape[:3]
    e, ids = E[I, J, L].astype(np.float32), np.arange(np.prod(shape)).reshape(shape)
    con = np.stack([ids[I + i, J + j, L + k] for i in (0, 1) for j in (0, 1) for k in (0, 1)], 1)
    use, inv = np.unique(con, return_inverse=True)
    con = inv.reshape(-1, 8)
    dof = (con[:, :, None] * 3 + np.arange(3)).reshape(len(e), 24).astype(np.int32)
    del inv
    n = 3 * len(use)
    free = ~(fix.reshape(-1, 3)[use].ravel() if fix.ndim == 4 else np.repeat(fix.ravel()[use], 3))
    flat_ = dof.ravel()
    add = lambda q: np.bincount(flat_, q.ravel(), n)                          # noqa: E731
    f = F.reshape(-1, 3)[use].ravel() * free
    Mi = free / np.maximum(add(np.diag(KE)[None] * e[:, None]), 1e-30)
    xyz = np.stack(np.unravel_index(use, shape), 1) * h
    big_ = lumps(KE, e, con, dof, free, xyz, max(3.5, 1.02 * (len(use) * h ** 3 / 420.0) ** (1 / 3)))
    u, r = np.zeros(n), f.copy()
    z = Mi * r + big_(r)
    p, rz, stop_ = z.copy(), r @ z, tol * np.linalg.norm(f)
    for _ in range(8000):
        q = add((p.astype(np.float32)[dof] @ KE) * e[:, None]) * free
        a = rz / (p @ q)
        u += a * p
        r -= a * q
        if np.linalg.norm(r) < stop_:
            break
        z = Mi * r + big_(r)
        rz, old = r @ z, rz
        p = z + rz / old * p
    lay, vm = np.zeros(len(e)), np.zeros(len(e))
    for g in range(8):
        s = (u.astype(np.float32)[dof] @ SB[g].T) * e[:, None] / h ** 2
        lay = np.maximum(lay, np.sqrt(np.maximum(s[:, 2], -s[:, 2] if both else 0) ** 2 + 3 * (s[:, 4] ** 2 + s[:, 5] ** 2)))
        vm = np.maximum(vm, np.sqrt(((s[:, 0] - s[:, 1]) ** 2 + (s[:, 1] - s[:, 2]) ** 2 + (s[:, 2] - s[:, 0]) ** 2) / 2 + 3 * (s[:, 3:] ** 2).sum(1)))
    return lay, vm, (I, J, L)


def hex_fe(P, con, E, fixed, F, nu=0.35, tol=1e-5):
    """모양을 따라 휜 육면체 요소(안쪽 변형 셋을 넣은 8점): 마디 P, 요소의 마디 con(가로·세로·높이 차례로 0, 1), 굳기 E, 붙든 마디, 마디 힘 F. 돌려줌 요소마다 가우스 점 여덟의 응력"""
    lam, mu = nu / ((1 + nu) * (1 - 2 * nu)), 0.5 / (1 + nu)
    D = np.diag([2 * mu] * 3 + [mu] * 3)
    D[:3, :3] += lam
    Q8, m, XE = np.array([[i, j, k] for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)], float), len(con), P[con]
    dN = lambda g: np.array([[s[c] / 8 * np.prod([1 + s[q] * g[q] for q in range(3) if q != c]) for c in range(3)] for s in Q8])      # noqa: E731

    def rows(G):
        o = np.zeros((*G.shape[:2], 6, 3))
        for a, b, c in ((0, 0, 0), (1, 1, 1), (2, 2, 2), (3, 0, 1), (3, 1, 0), (4, 1, 2), (4, 2, 1), (5, 0, 2), (5, 2, 0)):
            o[:, :, a, b] = G[..., c]
        return o.transpose(0, 2, 1, 3).reshape(m, 6, -1)
    J0 = np.einsum("ac,mad->mcd", dN((0, 0, 0)), XE)
    Ji0, d0 = np.linalg.inv(J0), np.linalg.det(J0)
    KBB, KQB, KQQ, Bs = np.zeros((m, 24, 24)), np.zeros((m, 9, 24)), np.zeros((m, 9, 9)), []
    for g in Q8 / math.sqrt(3):
        J = np.einsum("ac,mad->mcd", dN(g), XE)
        det = np.linalg.det(J)
        if det.min() <= 0:
            raise ValueError("뒤집힌 요소가 있음")
        B = rows(np.einsum("mdc,ac->mad", np.linalg.inv(J), dN(g)))
        Q = rows(np.stack([Ji0[:, :, c] * (-2 * g[c]) for c in range(3)], 1) * (d0 / det)[:, None, None])
        KBB += np.einsum("mki,mkj,m->mij", B, D @ B, det)
        KQB += np.einsum("mki,mkj,m->mij", Q, D @ B, det)
        KQQ += np.einsum("mki,mkj,m->mij", Q, D @ Q, det)
        Bs.append((B, Q))
    A = np.linalg.solve(KQQ, KQB)
    KE = (KBB - np.einsum("mki,mkj->mij", KQB, A)) * E[:, None, None]
    dof, n, free = (con[:, :, None] * 3 + np.arange(3)).reshape(m, 24), P.size, ~np.repeat(fixed, 3)
    add = lambda q: np.bincount(dof.ravel(), q.ravel(), n)                    # noqa: E731
    f = F.ravel() * free
    Mi = free / np.maximum(add(np.einsum("mii->mi", KE)), 1e-30)
    u, r_ = np.zeros(n), f.copy()
    z = Mi * r_
    p, rz = z.copy(), r_ @ z
    for _ in range(9000):
        q = add((KE @ p[dof][:, :, None])[:, :, 0]) * free
        a = rz / (p @ q)
        u += a * p
        r_ -= a * q
        if np.linalg.norm(r_) < tol * np.linalg.norm(f):
            break
        z = Mi * r_
        rz, old = r_ @ z, rz
        p = z + rz / old * p
    ue = u[dof][:, :, None]
    return np.stack([((B @ ue - Q @ (A @ ue))[:, :, 0]) @ D for B, Q in Bs], 1) * E[:, None, None]


def two(s):
    """응력 여섯에서 (층 사이 응력, 폰 미제스). 층은 w 에 수직"""
    lay = np.sqrt(np.maximum(s[..., 2], 0) ** 2 + 3 * (s[..., 4] ** 2 + s[..., 5] ** 2))
    return lay, np.sqrt(((s[..., 0] - s[..., 1]) ** 2 + (s[..., 1] - s[..., 2]) ** 2 + (s[..., 2] - s[..., 0]) ** 2) / 2 + 3 * (s[..., 3:] ** 2).sum(-1))


def tooth_run(n, core, at, T, spr=1.5):
    """베벨 이 하나(이 사이 가운데에서 가운데까지)를 모양을 따라 나눈 요소로 풂. n: 나눔의 곱, core: 벽 4겹 속의 굳기(벽과 속 사이 한 줄 폭 0.4 mm 에서 고르게 바뀜), at: 닿는 자리의 가운데(이 폭의 몇 배, 가운데가 0), T: 돌림힘. 이 하나가 이끝에서 spr mm 안에 힘을 다 받고, 이 폭의 가운데 60퍼센트에 볼록하게 나뉨.
    돌려줌 (층 사이 응력의 최대, 폰 미제스의 최대, 닿는 힘)"""
    nx, nf, nt, nd, ns = 6 * n, 6 * n, 5 * n, 3 * n, 8 * n
    ss, lay3 = np.linspace(TOE, 1.0, ns + 1), []
    xi = np.linspace(-1, 1, 2 * nx + 1)
    xi = np.sign(xi) * (1 - (1 - np.abs(xi)) ** 1.35)
    dip = 0.5 * MOD * (1 - np.abs(xi) ** 4)
    for s in ss:
        line, step = tooth_line(float(s), 0.0, nf + 1, nt + 1)
        rf = line[0][0]
        rw = [(rf - 6.0 * (1 - i / nd), step / 2, i / nd) for i in range(nd)] + [(r_, w_, max(0.0, 1 - j / (nf + 2))) for j, (r_, w_) in enumerate(line)]
        lay3.append([[cone_pt(r_ - q * d, x * w_, s) for x, d in zip(xi, dip)] for r_, w_, q in rw])
    G = np.array(lay3)
    ids = np.arange(G[..., 0].size).reshape(G.shape[:3])
    a, b, c = (k - 1 for k in ids.shape)
    con = np.stack([ids[i:a + i, j:b + j, k:c + k].ravel() for i in (0, 1) for j in (0, 1) for k in (0, 1)], 1)
    P = G.reshape(-1, 3)
    e0 = P[con[0]]
    if np.linalg.det(np.array([e0[4] - e0[0], e0[2] - e0[0], e0[1] - e0[0]])) < 0:
        con = con[:, [1, 0, 3, 2, 5, 4, 7, 6]]
    mid = P[con].mean(1)
    sur = np.concatenate([q.reshape(-1, 3) for q in (G[:, nd:, 0], G[:, nd:, -1], G[:, -1], G[0], G[-1])])
    dist = np.concatenate([np.sqrt(((mid[i:i + 200, None] - sur[None]) ** 2).sum(-1).min(1)) for i in range(0, len(mid), 200)])
    fixed = np.zeros(ids.shape, bool)
    fixed[:, 0], fixed[:, :nd, 0], fixed[:, :nd, -1] = True, True, True
    w = np.zeros(ids.shape[:2])
    w[:, nd + np.nonzero(np.array([q[0] for q in line]) > line[-1][0] - spr)[0]] = 1.0
    w *= np.maximum(0.0, 1 - ((ss - (1 + TOE) / 2 - at * (1 - TOE)) / ((1 - TOE) * 0.3)) ** 2)[:, None]
    rm = float((np.hypot(G[:, :, -1, 0], G[:, :, -1, 1]) * w).sum() / w.sum())
    al = PA_ * DEG
    f, F = T / rm / math.cos(al), np.zeros((*ids.shape, 3))
    F[:, :, -1] = (w / w.sum())[..., None] * f * np.array([-math.sin(al) * ST, -math.cos(al), math.sin(al) * ST])
    la, vm = two(hex_fe(P, con, 1.0 - (1.0 - core) * np.clip((dist - X.WALL) / 0.4 + 0.5, 0.0, 1.0), fixed.ravel(), F.reshape(-1, 3)))
    hot = P[np.abs(F.reshape(-1, 3)).sum(1) > 0]
    far = np.concatenate([((mid[i:i + 200, None] - hot[None]) ** 2).sum(-1).min(1) for i in range(0, len(mid), 200)]) > 1.0      # 힘을 건 점들에서 1 mm 안은 눌린 자국이라 뺌(checks_fe 의 plane_fe 와 같은 규칙)
    return float(la[far].max()), float(vm[far].max()), f


def cells(solid, lo, hi, h, core):
    """뽑는 자세의 입체를 lo~hi 상자 안에서 한 변 h 의 칸으로: (칸 가운데 좌표 셋, 꽉 찬 데, 굳기). 벽 4겹과 위아래 껍데기 1.2 mm 밖의 속은 core"""
    x, y, z = (np.arange(int(round((b - a) / h))) * h + a + h / 2 for a, b in zip(lo, hi))
    XX, YY = np.meshgrid(x, y, indexing="ij")
    q = int(math.ceil(X.SKIN / h - 0.01))
    zz = np.r_[z[0] - h * np.arange(q, 0, -1), z, z[-1] + h * np.arange(1, q + 1)]      # 껍데기를 볼 때는 상자의 위아래 밖까지
    clip = box(lo[0] - 9, lo[1] - 9, hi[0] + 9, hi[1] + 9)
    gs = [K.D.man_slice(solid, float(v)).intersection(clip) for v in zz]
    full = np.stack([shapely.contains_xy(g, XX, YY) for g in gs], -1)
    deep = np.stack([shapely.contains_xy(g.buffer(-X.WALL), XX, YY) if not g.is_empty else np.zeros(XX.shape, bool) for g in gs], -1)
    raw = full.copy()
    for d in range(1, q + 1):
        deep[:, :, d:] &= raw[:, :, :-d]
        deep[:, :, :-d] &= raw[:, :, d:]
    full, deep = full[:, :, q:-q], deep[:, :, q:-q]
    return (x, y, z), full, np.where(full, np.where(deep, core, 1.0), 0.0)


def spread(load, w, F):
    """칸 무게 w(칸마다)에 비례해 힘 F 를 마디에 나눔"""
    I, J, L = np.nonzero(w)
    v = w[I, J, L] / w.sum() / 8
    for i in (0, 1):
        for j in (0, 1):
            for k in (0, 1):
                for m in range(3):
                    if F[m]:
                        np.add.at(load, (I + i, J + j, L + k, m), F[m] * v)


def solid_fe(solid, lo, hi, hold, push, hs=(0.8, 0.6, 0.45), lims=None, zone=None, both=False):
    """뽑는 자세의 입체 토막을 벽돌 칸으로 풂. hold(XX, YY, ZZ 마디 좌표) → 붙들린 마디(참 거짓, 마지막 축 셋이면 방향마다), push(칸 가운데 좌표, 꽉 찬 데, h) → [(칸 무게, 힘)].
    칸을 줄여 가며, 고른 재료(첫 칸에서만)와 속이 무른 것 가운데 나쁜 쪽. zone(칸 가운데 좌표) → 볼 칸(붙든 면의 바로 곁만 뺄 때). 돌려줌 (층 사이 응력, 폰 미제스)의 결과 둘"""
    out, spot = {}, None
    for core in (1.0, X.SOFT):
        for h in hs if core < 1.0 else hs[:1]:
            hi_ = tuple(a + h * math.ceil((b - a) / h - 1e-6) for a, b in zip(lo, hi))
            (x, y, z), full, E = cells(solid, lo, hi_, h, core)
            n = tuple(a + 1 for a in E.shape)
            nx = np.meshgrid(*(np.r_[a - h / 2, a[-1] + h / 2] for a in (x, y, z)), indexing="ij")
            fix, load = hold(*nx), np.zeros((*n, 3))
            C = np.meshgrid(x, y, z, indexing="ij")
            for w, F in push(C, full, h):
                spread(load, w * full, F)
            lay, vm, at = brick_fe(E, h, fix, load, both=both)
            if zone is not None:
                k = zone(*(c[at] for c in C))
                lay, vm = np.where(k, lay, 0.0), np.where(k, vm, 0.0)
            out.setdefault(core, []).append((float(lay.max()), float(vm.max())))
            if core < 1.0:
                spot = [tuple(round(float(q[a[int(v.argmax())]]), 1) for q, a in zip((x, y, z), at)) for v in (lay, vm)]
    res = []
    for j, lim in enumerate(lims or (X.LIM_X, X.LIM_P)):
        v = [q[j] for q in out[X.SOFT]]
        grow = max(v[-1] - v[-2], 0.0)
        s = max(*v, v[-1] + grow, out[1.0][0][j])     # 내려간 마지막 값만 쓰지 않고 모든 칸의 가장 큰 값, 커지는 중이면 커진 만큼을 더함
        conv = grow <= 0.05 * v[-1] or 2 * max(v) <= lim      # 값이 멈추지 않으면 두 배를 해도 한도 안일 때만
        res.append(dict(s=s, conv=conv, ok=s <= lim and conv, lim=lim, spot=spot[j], text=f"{s:.2f}(벽돌 칸 {'·'.join(f'{h:g}' for h in hs)} mm: 고른 재료(첫 칸) {out[1.0][0][j]:.2f}, 속을 무르게 {'·'.join(f'{q:.2f}' for q in v)}" + (f", 아직 {100 * grow / v[-1]:.0f}퍼센트 커져서 그만큼 더함" if grow > 0.05 * v[-1] else "") + ")"))
    return tuple(res)


def side_gap():
    """안 닿아야 하는 데의 틈 mm: 팔과 고리와 원뿔 목(상자의 뚜껑·뒤판·위 받침까지), 매단 공 아래의 막대와 추(위 받침·뒤판·가로 꼬치까지)"""
    S0, out = statics(), {}
    al = mf.Manifold.cube((400, 400, 400))
    for a in range(0, 360, 15):
        arm = spindle_asm(a) ^ al.translate((-200, Y_NK, -200))
        rod = pend_asm(a) ^ al.translate((-200, -400 + BB_Y0 - 1.0, -200))
        for nm, m, ks in (("팔과 상자 뚜껑", arm, ("뒤 상자", "앞 상자")), ("팔과 뒤판·위 받침", arm, ("뒤판", "위 받침")), ("추·막대와 뒤판·위 받침", rod, ("뒤판", "위 받침"))):
            out[nm] = min([out.get(nm, 9.0), *(float(m.min_gap(S0[k], 9.0)) for k in ks)])
    return out


def ball_drag():
    """막대를 끄는 힘이 공 머리의 마찰에 이기는가: 끄는 힘의 팔 길이 / (마찰 0.77 x 공 반지름 / 자리의 기울기). 1 보다 크게 넘으면 아무리 세게 끌어도 안 잠김"""
    return (S[1] - YA) / math.cos(ALPHA * DEG) / (0.77 * RH / ST)


# ═════════════════ 부품과 준비물 ═════════════════
PARTS = [
    dict(file="315-rear.stl", label="뒤 상자", count=1, make=lambda: clean(flat_make(box_half(True))), pose="뒤판에 닿을 평평한 면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="315-front.stl", label="앞 상자(살창이 있어요)", count=1, make=lambda: clean(flat_make(box_half(False).rotate((180, 0, 0)))), pose="살창이 있는 앞면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="315-spindle.stl", label="세운 축(베벨 기어와 팔이 한 몸)", count=1, make=lambda: clean(flat_make(spindle_make().rotate((180, 0, 0)))), pose="팔의 평평한 윗면을 바닥에 놓고 거꾸로 세워 뽑아요(서포트 없이). 바닥에 테두리(브림)를 둘러요"),
    dict(file="315-drive.stl", label="구동 축(베벨 기어와 둥근 손잡이가 한 몸)", count=1, make=lambda: clean(flat_make(drive_make().rotate((180, 0, 0)))), pose="손잡이의 평평한 끝을 바닥에 놓고 세워 뽑아요(서포트 없이). 바닥에 테두리(브림)를 둘러요"),
    dict(file="315-bracket.stl", label="위 받침", count=1, make=lambda: clean(flat_make(bracket_make().rotate((-90, 0, 0)))), pose="윗면을 바닥에 놓고 거꾸로 뽑아요(서포트 없이)"),
    dict(file="315-pendulum.stl", label="진자(공 머리와 추가 한 몸)", count=1, make=lambda: clean(pend_flat()), pose="깎은 면을 바닥에 놓고 눕혀 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_BOX, count=len(H_BOX), use="상자 꼬치(두 상자를 뒤판에 붙들어요)", at=list(H_BOX)),
    dict(len=SK_LK, count=1, use="가로 꼬치(공 머리가 앞으로 못 나오게 막아요)", at=["위 받침 오른쪽 옆 구멍"]),
    dict(len=SK_BR, count=len(H_BR), use="받침 꼬치(위 받침을 뒤판에 붙들어요)", at=list(H_BR)),
]
RINGS = {2: 0, 4: 0}
BUY = []


# ═════════════════ 학생 글 ═════════════════
CUT_TXT = ", ".join(f"{s_['len']} mm {s_['count']}개" for s_ in SKEWERS)

GUIDE = dict(
    principle="진자가 앞뒤로 흔들리지 않고 둥글게 돌아요. 진자의 맨 위에는 공이 있고, 공은 위 받침의 우묵한 자리에 얹혀 어느 쪽으로든 기울 수 있어요. 진자의 아래 끝은 팔 끝의 고리에 들어 있어요. "
              "세운 축이 돌면 팔이 고리를 끌고, 고리가 막대 끝을 끌어 둥근 길을 한 바퀴 돌게 해요. 맨 위는 한 점에 머물고 아래 끝만 둥글게 도니까 막대가 지나간 자리는 원뿔(고깔) 모양이 돼요. "
              "세운 축은 눕힌 구동 축이 돌려요. 두 축은 베벨 기어(원뿔을 잘라 이를 낸 기어)로 물려 있어서 도는 방향이 직각으로 꺾여요. 두 기어의 이가 똑같이 12개라서 손잡이를 한 바퀴 돌리면 진자도 꼭 한 바퀴 돌아요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        f"뒤판을 눕혀 놓아요. 위 받침을 뒤판 앞면에 대요. 우묵한 방이 있는 쪽이 위로 가요. {SK_BR} mm 꼬치 {len(H_BR)}개를 {', '.join(H_BR)} 구멍에 꽂아요. 꼬치 끝이 뒤판 뒷면과 나란해질 때까지 밀어요.",
        f"뒤 상자를 위 받침 아래에 대요. 긴 쪽이 오른쪽으로 가요. {SK_BOX} mm 꼬치 {len(H_BOX)}개를 {', '.join(H_BOX)} 구멍에 꽂아요. 꼬치 끝이 뒤판 뒷면과 나란해질 때까지 밀어요. 긴 꼬치들이 앞으로 똑바로 서요.",
        "세운 축과 구동 축을 뒤 상자의 홈에 눕혀요. 세운 축은 팔이 위로 가고, 구동 축은 둥근 손잡이가 오른쪽 바깥으로 가요. 두 기어의 이가 서로 엇갈려 물리게 놓아요. 손으로 살짝 돌려 봐서 함께 돌면 잘된 거예요.",
        "앞 상자를 긴 꼬치들에 맞춰 끝까지 밀어 끼워요. 두 상자가 딱 붙으면 잘된 거예요. 손잡이를 돌려 팔이 부드럽게 도는지 봐요. 이제 뒤판을 세워 바닥판에 꽂아요.",
        f"팔을 앞으로 돌려 놓아요. 진자의 가는 끝을 팔 끝의 고리에 넣어요. 공 머리를 조금 들고 위 받침의 방으로 밀어 넣은 다음 내려놓아요. 공이 우묵한 자리에 쏙 앉아요. 위 받침 오른쪽 옆의 구멍에 {SK_LK} mm 꼬치 1개를 끝까지 밀어 넣어 공 앞을 막아요.",
        "오른쪽의 둥근 손잡이를 손끝으로 쥐고 천천히 돌려요. 막대가 원뿔을 그리며 도는 것과 살창 속에서 두 기어가 물리는 것을 봐요. 세게 치지 않아요. 살창에 아무것도 넣지 않아요.",
    ],
    ask=["손잡이를 두 바퀴 돌리면 진자는 몇 바퀴 돌까요? 왜 그럴까요?",
         "막대의 어느 데가 가장 크게 돌고, 어느 데가 가만히 있나요?",
         "구동 축의 기어를 이가 24개인 것으로 바꾸면 진자는 어떻게 돌까요?"],
    simplify=[
        "모델(책의 기계를 본뜬 3D 설계)은 진자를 가는 철사로 매달았어요. 여기서는 막대 끝의 공을 우묵한 자리에 얹었어요. 실이나 철사는 여러 바퀴 돌면 꼬일 수 있는데, 공은 얼마든지 돌아도 안 꼬여요.",
        "모델에서는 구동 축이 뒤에서 와요. 여기서는 오른쪽에서 와요. 뒤에는 뒤판이 있어서 손잡이를 돌릴 수 없기 때문이에요. 두 축이 직각으로 만나고 이가 12개씩인 것은 모델과 같아요.",
        f"원뿔이 벌어진 정도는 모델과 같은 {ALPHA:.1f}도예요. 팔이 도는 반지름은 {R:.1f} mm예요.",
        f"모델의 추는 막대의 아래쪽에 멀리 있어요. 여기서도 매단 점에서 막대 끝까지 가운데 아래쪽에 두었어요. 추는 지름 {2 * BOB_R:.0f} mm예요. 더 크면 도는 추와 위 받침 사이에 손가락이 끼일 수 있어요.",
        "기어의 이는 모델보다 크고, 이와 이 사이를 넉넉히 비웠어요. 뽑은 기어가 조금 통통해도 안 끼게 하려는 거예요. 그래서 손잡이를 거꾸로 돌리기 시작할 때 조금 헛돌아요. 이의 가운데를 살짝 부풀려 두 축이 조금 기울어도 이의 끝이 안 걸리게 했어요.",
        "진짜 원뿔 진자는 빠르기에 따라 벌어진 정도가 달라져요. 빨리 돌면 더 벌어져요. 여기서는 팔이 벌어진 정도를 정해 줘서 천천히 돌려도 똑같은 원뿔을 그려요.",
        "기어 앞에 살창을 씌웠어요. 이와 이 사이에 손가락이 끼이지 않게 하려는 거예요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트로 해요. "
         "세운 축과 구동 축은 키가 크니 바닥에 잘 붙었는지 처음 몇 층을 지켜봐요. 두 축이 뻑뻑하면 축의 둥근 자리를 사포로 살살 문질러요. 진자의 공은 거친 데를 사포로 다듬어요. 기름은 바르지 않아요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
def small():
    return dict(ring=ring_run(), crank=crank(), pull=pull(), stress=stress_rows(), shaft=shaft_fe(), gap=side_gap(), tip=tip_over(), stops=stops(), wrong=wrong(), fing=finger(), over=over(), order=order())


JOBS = ["tooth_fe()", *(f"grip_fe({i})" for i in range(2)), *(f"ring_fe({i})" for i in range(3)), *(f"bracket_fe({i})" for i in range(3)), "face_poke()", "cage()", "openings()", "small()", "seen()", *(f"mesh_run({a}, {b})" for a in E3 for b in E3), *X.pinch_jobs("nip()", 2)]


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    J, cpu = X.run_jobs(__file__, JOBS, groups=[tuple(f"mesh_run({a}, {b})" for a in E3 for b in E3), ("small()", "seen()", "cage()", "openings()", "face_poke()"), ("grip_fe(0)", "grip_fe(1)"), ("ring_fe(0)", "ring_fe(1)", "ring_fe(2)")])
    d = J["small()"]
    b = [statics()[k].bounding_box() for k in ("뒤 상자", "앞 상자", "위 받침")]
    pegs_ = (*H_BOX, *H_BR)
    rows.add("자리: 꼬치가 뒤판 구멍에, 상자와 위 받침이 뒤판 폭 안", all(K.name_of(*K.hole(h)) == h for h in pegs_) and len(set(pegs_)) == len(pegs_) and min(q[0] for q in b) >= K.BOARD_X[0] and max(q[3] for q in b) <= 120.5 and b[0][1] > K.BASE_TOP,
             f"세운 축은 가로 {XS:g}, 뒤판에서 앞으로 {ZC:g}. 구동 축의 높이 {YD:g}, 매단 점의 높이 {S[1]:g}. 상자의 오른쪽 끝 {b[0][3]:.1f}(바닥판 끝 120). 상자 꼬치 {'·'.join(H_BOX)}, 받침 꼬치 {'·'.join(H_BR)}")
    n, g_, deep, keep, full = d["ring"]
    rows.add("요점: 막대 끝이 고리에 안 끼고 안 빠지며 한 바퀴를 돎", g_ > 0 and deep > 1.0 and full > 0.0 and keep > 1.0 and n >= 100,
             f"고리 구멍과 막대가 저마다 0.3 통통하거나 홀쭉하고, 매단 점과 세운 축이 서로 반대쪽 네 방향으로 밀리고 기울고, 세운 축이 위아래로 놀고, 도는 네 자리를 섞은 {n}가지: 곧은 막대가 고리에 안 닿고 들어가는 자세가 늘 있음(가장 좁을 때 틈 {g_:.2f} mm). 막대 끝은 고리의 가장 좁은 데보다 늘 {deep:.1f} mm 넘게 내려가 있고(뾰족하게 깎은 끝을 빼도 {full:.1f} mm), 공을 방의 천장까지 들어도 고리 속에 {keep:.1f} mm 남음. 원뿔의 반각 {ALPHA:.2f}도(원본과 같음)")
    al = [q for a in E3 for c in E3 for q in J[f"mesh_run({a}, {c})"]]
    ply = [q[1] + q[2] for q in al]
    rows.add("요점: 두 베벨 기어가 1:1 로 물려 안 끼고 이를 안 건너뜀", all(q[0] for q in al) and min(ply) > 0.5 and max(ply) < 20.0 and len(al) >= 100,
             f"이 {ZT}개씩. 두 기어의 윤곽이 저마다 0.3 통통하거나 홀쭉하고, 두 축이 구멍 틈과 오차만큼({JC + 0.3:g} mm) 밀리고 길이 쪽으로 놀고, 한 이 안의 네 각을 섞은 {len(al)}가지를 입체로 돌려 봄: 끼는 데 없음, 헛도는 각 {min(ply):.1f}~{max(ply):.1f}도(이 하나는 {360 / ZT:g}도라 이를 건너뛰려면 이만큼 헛돌아야 함). 늘 이가 이에 닿아 멈춤")
    rows.add("공 머리: 어느 쪽으로든 기울고, 도는 것이 쌓여도 안 꼬이며, 끄는 힘이 마찰에 안 잠김", ball_drag() > 3.0, f"실이 아니라 공이라 꼬일 것이 없음. 마찰 0.77 에서도 끄는 힘의 팔 길이가 공의 마찰이 버티는 길이의 {ball_drag():.1f}배")
    lk, nd = d["crank"]
    rows.add(*X.lock_row({nm: {k: v for k, v in lk.items() if k.startswith(nm)} for nm in ("손잡이", "세운 축")}))
    rows.add(*X.hand_row({"손잡이": nd}))
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 2)]))
    c, o = J["cage()"], J["openings()"]
    rows.add("기어에는 손가락이 아예 안 닿음(살창 뒤)", c[0] == 0 and c[1] == 0 and c[2] > 0 and o + 0.6 < 7.5,
             f"입체에서 바로 잰 살창 구멍의 내접원 {o:.2f} mm 라 0.6 넓게 뽑혀도 7.5 아래. 구멍이 0.6 넓게 뽑힌 앞 상자를 넣고, 0.5 mm 칸으로 다 눌린 가는 손가락(지름 7.5)이 앞에서 이어져 갈 수 있는 {c[2]}칸 가운데 살창 뒤 {c[1]}칸, 거기서 닿는 기어 {c[0]}칸. 끼임 셈에서 기어는 이 까닭으로 뺌")
    tf_ = J["tooth_fe()"]
    fe = [("베벨 기어의 이(층 사이)", tf_[0]), ("베벨 기어의 이", tf_[1]), ("구동 축과 손잡이의 뿌리", d["shaft"])]
    for nm, f, ks in (("손잡이와 축의 뿌리, 입체", "grip_fe", ("둘레를 옆으로", "둘레 한쪽을 바깥으로")), ("팔 끝의 고리", "ring_fe", ("바깥으로", "옆으로", "위아래로"))):
        for i, k in enumerate(ks):
            q = J[f"{f}({i})"]
            fe += [(f"{nm}({k}, 층 사이)", q[0]), (f"{nm}({k})", q[1])]
    for i, k in enumerate(("옆으로", "아래로와 위로", "앞으로")):
        q = J[f"bracket_fe({i})"]
        fe += [(f"위 받침({k}, 층 사이)", q[0]), (f"위 받침({k})", q[1])]
    fe.append(("살창을 손끝으로 누를 때", J["face_poke()"]))
    rows.stress([*d["stress"], *fe], note=f"한 손 50 뉴턴이 손잡이의 둘레에 걸리고 팔이 붙들렸을 때, 또는 팔 끝에 걸리고 손잡이가 붙들렸을 때의 돌림힘 가운데 큰 {T50 / 1000:.2f} 뉴턴미터가 이 하나에 다 걸리는 것으로 셈. 고리는 막대가 구멍 벽을, 위 받침은 앞 끝을 50 뉴턴으로 밀 때")
    rows.pegs({**d["pull"][0], **d["pull"][1]}, len(pegs_))
    (v1, w1, n1), (v2, w2, n2) = d["over"]
    rows.add("실제 입체끼리 겹침 0", max(v1, v2) <= X.TOL_V, f"한 바퀴의 {n1}자세와 바닥판까지 넣은 {n2}자세, 모든 짝에서 겹침 최대 {max(v1, v2):.4f} 세제곱 mm")
    sp = d["stops"]
    rows.add("안 빠짐: 모양이 막음(입체를 0.05 mm 씩 움직여 봄)", all(v[1] > 0.3 and v[0] < (LIP + 1.2 if "머리 위로" in k else 2.0) for k, v in sp.items()), "처음 닿는 거리와 0.4 mm 더 갔을 때 막힌 부피: " + ", ".join(f"{k} {p:.2f} mm·{w_:.1f} 세제곱 mm" for k, (p, w_) in sp.items()) + f". 진자 머리는 앞턱 {LIP:g} mm 를 넘겨 끼우려고 위로 더 들리게 했고, 끝까지 들어도 막대 끝이 고리에 남음")
    wr = d["wrong"]
    rows.add("틀린 방향으로는 못 끼움(1 세제곱 mm 넘게 막힘)", min(wr.values()) > 1.0, "막힌 부피: " + ", ".join(f"{k} {v:.0f}" for k, v in wr.items()) + " 세제곱 mm")
    fd, fw = d["fing"]
    rows.add("손잡이: 쥔 손가락이 책상까지 다른 모든 것과 13.2 mm 이상, 손잡이가 뒤판 앞 60 mm 이내", fd >= 13.2 and ZC + RG <= 60.0, f"축과 한 몸인 둥근 통, 지름 {2 * RG:g}, 길이 {XK - XD0:.1f}. 뒤판 앞 {ZC - RG:.1f}~{ZC + RG:.1f} mm. 손가락(지름 16, 끝 15 mm)에서 가장 가까운 것 {fw} {fd:.1f} mm(무대를 넓은 책상 어디에 놓아도)")
    X.seen_row(rows, J["seen()"])
    w = max(v for _, v in d["order"])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", w <= X.TOL_V, f"{len(d['order'])}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {w:.4f} 세제곱 mm")
    H, a1, a2, b1, b2 = d["tip"]
    rows.add("무대가 안 넘어짐", a2 > 1.2 * a1 and b2 > 1.2 * b1, f"마찰 0.77 로 뻑뻑해도 손잡이를 {H:.1f} 뉴턴으로 돌릴 때: 앞으로 넘어뜨리는 돌림힘 {a1:.0f} 에 뽑은 부품의 무게만으로 {a2:.0f}, 오른쪽으로 {b1:.0f} 에 {b2:.0f} 뉴턴 mm 버팀(뒤판과 바닥판의 무게는 뺌. 앞 상자의 발이 책상까지 내려와 받침)")
    gp = d["gap"]
    rows.add("안 닿아야 하는 데의 틈: 두 부품이 둘레로 0.3 씩 크게 뽑히고 축이 놀아도 남음", min(gp.values()) > 1.5 and CV >= 0.9, ", ".join(f"{k} {v:.1f}" for k, v in gp.items()) + f", 두 기어와 상자 {CV:g} mm(도는 24자세)")
    X.print_rows(rows, PARTS)
    rows.add("꼬치 길이 5 mm 단위·15 이상·세 가지, 앞 끝이 상자 앞면 안", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and len(SKEWERS) <= 3 and SK_BOX - K.BOARD_T <= ZF and RINGS == {2: 0, 4: 0} and SK_LK >= 2 * BB_X - 2.5 - 1.0,
             f"{CUT_TXT}. 상자 꼬치는 뒤판과 두 상자를 함께 꿰고 앞면보다 {ZF - SK_BOX + K.BOARD_T:.1f} mm 안쪽에서 끝남. 멈춤 고리는 쓰지 않음")
    cut = sorted((int(p), int(c_)) for p, c_ in re.findall(r"(\d+) mm (\d+)개", T[0]))
    used = sorted((int(p), int(c_)) for t_ in T[1:] for p, c_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_))
    want = sorted((q["len"], q["count"]) for q in SKEWERS)
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [c_["use"] for c_ in SKEWERS]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    holes = [h for t_ in T[1:3] for h in re.findall(r"\b[A-U]\d+\b", t_)]
    ok = not bad and all(c_["count"] == len(c_["at"]) for c_ in SKEWERS) and cut == used == want and 5 <= len(T) <= 9 and holes == [*H_BR, *H_BOX]
    rows.add("학생 글: 기호·어려운 말 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {used} {holes}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
SKC = ("#c8a165", "#6b4f2a")
PAL = {"뒤 상자": ("#fde3c4", "#b45309"), "앞 상자": ("#e2e8f0", "#475569"), "세운 축": ("#fb923c", "#9a3412"), "구동 축": ("#93c5fd", "#1e40af"), "위 받침": ("#c4b5fd", "#5b21b6"), "진자": ("#86efac", "#15803d")}
RGB = {"뒤판": (232, 211, 176), "뒤 상자": (240, 190, 130), "앞 상자": (205, 210, 218), "세운 축": (250, 140, 60), "구동 축": (110, 165, 245), "위 받침": (165, 140, 240), "진자": (110, 205, 120)}


def flat(m):
    return K.D.man_plan(m).buffer(0.02).buffer(-0.02).simplify(0.03)


def front(s):
    d = {**statics(), **movers(s)}
    ks = ["위 받침", "뒤 상자", "세운 축", "구동 축", "앞 상자", "진자", "가로 꼬치"]
    return {k: (flat(d[k]), PAL.get(k, SKC)) for k in ks}


def iso(f, names, s, x0, y0, sc, az, el, mid=(20.0, 90.0, 30.0)):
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


def cone_picture(f, x0, y0, w, h, alpha, H, R, bob, ring):
    """막대가 그리는 원뿔을 옆에서 본 그림(왼쪽 위 x0, y0 에서 폭 w, 높이 h px)"""
    cx, py = x0 + w / 2.0, y0 + 0.10 * h
    s = 0.8 * h / H
    ry = max(0.18 * R * s, 6.0)
    ex, ey = cx - R * s, py + H * s
    L = math.hypot(R, H)
    c, sn = R / L, H / L
    by = py + bob * H * s
    bx = bob * R * s

    def line(x1, y1, x2, y2, col, wd, dash=None):
        dd = f' stroke-dasharray="{dash}"' if dash else ''
        f.raw(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{col}" stroke-width="{wd}"{dd}/>')

    def ell(ccx, ccy, rrx, rry, col, dash=None):
        dd = f' stroke-dasharray="{dash}"' if dash else ''
        f.raw(f'<ellipse cx="{ccx:.1f}" cy="{ccy:.1f}" rx="{rrx:.1f}" ry="{rry:.1f}" fill="none" stroke="{col}" stroke-width="2"{dd}/>')

    line(cx, py - 6, cx, ey + ry + 12, '#9ca3af', 1.5, '6,5')
    line(cx, py, ex, ey, '#15803d', 5)
    line(cx, py, cx + R * s, ey, '#86efac', 5)
    ell(cx, ey, R * s, ry, '#6b7280')
    ell(cx, by, max(bx, 1.0), max(bob * ry, 3.0), '#f59e0b', '4,4')
    for px_ in (cx - bx, cx + bx):
        f.raw(f'<circle cx="{px_:.1f}" cy="{by:.1f}" r="9" fill="#facc15" stroke="#854d0e" stroke-width="2"/>')

    fy = ey + ry
    f.raw(f'<polygon points="{cx:.1f},{fy:.1f} {cx - 12:.1f},{fy - 5:.1f} {cx - 12:.1f},{fy + 5:.1f}" fill="#6b7280"/>')

    r_a = 34.0
    th = math.atan2(R, H)
    f.raw(f'<path d="M {cx:.1f} {py + r_a:.1f} A {r_a:.1f} {r_a:.1f} 0 0 1 {cx - r_a * c:.1f} {py + r_a * sn:.1f}" fill="none" stroke="#dc2626" stroke-width="1.5"/>')
    f.text(cx - R * s * 0.55 - 14, py + r_a + 8, f'벌어진 각 {alpha:.1f}도', 's', 'end', px=True)
    f.text(cx + 12, py - 8, '매단 점', 's', 'start', px=True)
    f.text(cx + R * s + 12, ey + 4, ring, 's', 'start', px=True)
    return None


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
    f.text(20, 48, "오른쪽 손잡이를 돌리면 구동 축(파랑)이 베벨 기어로 세운 축(주황)을 돌리고, 팔 끝의 고리가 진자(초록)의 아래 끝을 끌어 원뿔을 그려요", "s", "start", px=True)
    f.at(400, 750, 3.25)
    board(f)
    S_ = 0.1
    for k, (g, c) in front(S_).items():
        f.path(g, *c, 0.9, 0.35 if k == "앞 상자" else 0.6 if k == "위 받침" else 0.95)
    f.label(XS, 160.0, 118, 166, "공 머리(매단 점)", "start")
    f.label(XS + BB_X - 2.0, 158.0, 118, 152, "가로 꼬치", "start")
    f.label(XS + 6.0, 116.0, 118, 124, "추", "start")
    f.label(XS + 10.0, 101.0, 118, 108, "팔 끝의 고리", "start")
    f.label(XS - 40.0, 130.0, -84, 200, "위 받침", "end")
    f.label(XS - 16.0, 100.0, -84, 184, "세운 축", "end")
    f.label(XS - 18.0, 70.0, -72, -10, "베벨 기어 둘", "start")
    f.label(70.0, YD, 40, -10, "구동 축", "start")
    f.label(130.0, YD - 15.0, 100, -10, "둥근 손잡이", "start")
    f.text(1130, 74, "앞 상자를 떼고 본 모습", "t", "middle", px=True)
    for ks in (("뒤 상자", "위 받침"), ("세운 축", "구동 축", "진자", "가로 꼬치")):
        iso(f, ks, S_, 1130, 300, 2.1, 24, 20)
    f.text(1130, 545, "막대가 그리는 원뿔", "t", "middle", px=True)
    cone_picture(f, 960, 565, 330, 235, ALPHA, S[1] - YA, R, L_BOB / ((S[1] - YA) / math.cos(ALPHA * DEG)), "팔 끝이 도는 길")
    K.notes(f, 840, ["● 손잡이 한 바퀴에 진자도 한 바퀴예요.", "● 공 머리는 제자리에서 기울기만 해요."], x=880)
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
    at = {"rear": (240, 220, 2.2), "front": (690, 220, 2.2), "bracket": (1140, 220, 2.4), "spindle": (180, 590, 2.6), "drive": (500, 590, 2.6), "pendulum": (850, 590, 2.6)}
    more = {"rear": ["두 축이 눕는 홈이 있어요"], "front": [f"살 사이 {GAP:g}라서 손가락이 안 들어가요"], "bracket": [f"공이 앉는 방의 폭 {2 * (RH + CH):.1f}"], "spindle": [f"이 {ZT}개, 목 지름 {2 * RJ:g}"], "drive": [f"이 {ZT}개, 손잡이 지름 {2 * RG:.0f}"], "pendulum": [f"공 지름 {2 * RH:g}, 추 지름 {2 * BOB_R:.0f}"]}
    for p in PARTS:
        k = p["file"][4:-4]
        show(p["make"](), *at[k], p["label"].split("(")[0], more[k])
    K.notes(g, 800, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS) + ". 꼬치 말고 더 살 것은 없어요."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    q, T = front(0.0), GUIDE["steps"]
    q25 = front(-0.25)
    only = lambda q_, *ks: [q_[k][0] for k in ks]                             # noqa: E731
    br, rear, sh, fr, pe = only(q, "위 받침"), only(q, "뒤 상자"), only(q25, "세운 축", "구동 축"), only(q, "앞 상자"), only(q25, "진자", "가로 꼬치")
    side = [("뒤판", K.BOARD_T, "board"), ("뒤 상자", ZC, "new")]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=br, sk=list(H_BR), stack=[("뒤판", K.BOARD_T, "board"), ("위 받침", BR_T, "new")], stack_title="받침 꼬치 옆모습"),
        dict(cap=T[2], new=rear, old=br, sk=list(H_BOX), sk_old=list(H_BR), stack=side, stack_title="상자 꼬치 옆모습"),
        dict(cap=T[3], new=sh, old=br + rear, sk_old=[*H_BR, *H_BOX]),
        dict(cap=T[4], new=fr, old=br + rear + sh, sk_old=[*H_BR, *H_BOX]),
        dict(cap=T[5], new=pe, old=br + rear + sh + fr, sk_old=[*H_BR, *H_BOX]),
        dict(cap=T[6], old=br + rear + sh + fr + pe, sk_old=[*H_BR, *H_BOX]),
    ]
    at, raw = K.Fig.at, K.Fig.raw
    side_ = {h: "end" for h in ("F15", "F14", "F9", "M15", "M14", "M9", "G4", "G3", "G1", "Q6", "S1")} | {h: "start" for h in ("G15", "G14", "G9", "N15", "N14", "N9", "H4", "H3", "H1", "U6", "U1")}

    def aside(f, s):                                  # 옆으로 바로 붙은 구멍들의 이름이 안 겹치게 바깥쪽으로 밀어 씀
        m = re.search(r'text-anchor="middle"(.*)>([A-U]\d+)</text>', s)
        if not m or m[2] not in side_:
            return raw(f, s)
        s = re.sub(r'x="([\d.]+)"', lambda q: f'x="{float(q[1]) + (-7 if side_[m[2]] == "end" else 7):.1f}"', s, count=1)
        return raw(f, s.replace('text-anchor="middle"', f'text-anchor="{side_[m[2]]}"'))
    K.Fig.raw = aside
    K.Fig.at = lambda f, x, y, q_: at(f, x - 28, y - 22, 0.84 * q_)      # 뒤판 오른쪽으로 나온 손잡이가 칸 끝에 안 잘리게 이 그림만 조금 작게
    try:
        return step_sheet(steps)
    finally:
        K.Fig.at, K.Fig.raw = at, raw


def step_sheet(steps):
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=430,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, mv, st = GUIDE["steps"], movers(-0.25), statics()
    pr = lambda f_, m: dict(kind="print", file=f"{NO}-{f_}.stl", solid=m)     # noqa: E731
    s_ = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)          # noqa: E731
    return dict(turn=0, view=dict(az=28, el=22), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("bracket", st["위 받침"]), *(s_(SK_BR, h, st[f"받침 꼬치 {h}"]) for h in H_BR)]),
        dict(text=T[2], add=[pr("rear", st["뒤 상자"]), *(s_(SK_BOX, h, st[f"상자 꼬치 {h}"]) for h in H_BOX)]),
        dict(text=T[3], add=[pr("spindle", mv["세운 축"]), pr("drive", mv["구동 축"])]),
        dict(text=T[4], add=[pr("front", st["앞 상자"])]),
        dict(text=T[5], add=[pr("pendulum", mv["진자"]), s_(SK_LK, "위 받침 오른쪽 옆 구멍", st["가로 꼬치"])]),
        dict(text=T[6], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
