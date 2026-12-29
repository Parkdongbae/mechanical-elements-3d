# 303 정지(데드비트) 추 탈진기 — 출력만으로 만들기
# 닻을 진자처럼 흔들면 추가 시계 방향으로 돌리려는 바퀴가 이 하나씩 놓여난다. 왼쪽 팔레트 D 의 바깥 면과 오른쪽 팔레트 E 의 안쪽 면이 닻 축을 가운데로 한 원호라서, 이가 잡혀 있는 동안에는 닻이 더 가도 바퀴가 꼼짝하지 않는다(정지).
# 설계표 docs/mm507-sheets/303.md 끝의 「변경(사용자 지적)」과 원본 src/mm507/models/m303.ts 대로 진자와 닻이 같은 축에서 한 몸으로 흔들린다(목발·포크·따로 매단 축 없음). 원본이 289 의 거울이므로 이 파일도 n289.py 의 거울 꼴이다.
# 원본과 다르게 한 것(까닭은 GUIDE.simplify): 진자가 제힘으로 가지 않고 손으로 흔듦, 태엽통 대신 추와 실, 팔레트와 이끝의 두께(뽑기 오차와 틈을 견디게 떨어지는 틈을 넓힘),
#   충격면이 걸친 각 2 → 2.4도, 이의 뿌리 두께, 잠그는 깊이, 닻이 흔들리는 각 4 → 5.6도, 짧은 진자, 살창 덮개.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 바퀴 각과 닻 각은 반시계가 +(바퀴는 빼기 쪽으로 돎).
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

NO = 303
NAME = "정지(데드비트) 추 탈진기"
MODEL = "m303"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k303.ts K303, 윤곽은 kit/k289.ts 의 거울) ═════════════════
NT, PIT = 30, 12.0                                    # 이 수, 이 하나의 각
OR_RATIO = math.sqrt(2)                               # 축 사이 / 이끝 반지름
OR_LAM, OR_AMP, OR_SPAN = 2.0, 4.0, 90.0              # 충격면이 걸친 각, 흔들리는 각, 두 팔레트가 벌어진 각

# ═════════════════ 바퀴와 닻 ═════════════════
R, RHO_T, T_H = 65.0, 1.0, 12.0                       # 이끝 반지름, 이끝의 둥글림(이끝 두께 2), 이 높이
T_F, T_B = 0.5, 7.5                                   # 이 앞면과 등면의 뿌리가 이끝보다 뒤처진 각
G_FIL = 2.8                                           # 이뿌리의 둥글림
W = (0.0, 74.6)
DC = 0.35                                             # 축 사이를 원본 비보다 늘린 양(떨어지는 틈 둘이 같아지게)
CEN = R * OR_RATIO + DC
A = (0.0, W[1] + CEN)
PW, LAM, DEP, P_RND = 2.0, 2.4, 3.1, 0.7              # 팔레트 끝의 두께, 충격면이 걸친 각, 가운데 자리에서 이끝 너머로 들어간 각, 끝 모서리의 둥글림
P_FIL = 3.5                                           # 팔레트와 팔이 만나는 안쪽 모서리의 둥글림(이가 가장 깊이 얹히는 데보다 뿌리 쪽)
FLARE, FL0, TAIL = 0.42, 2.5, 13.0                     # 팔레트가 뿌리로 갈수록 두꺼워지는 몫, 두꺼워지기 시작하는 자리, 팔 속까지의 각
AMP = 5.6                                             # 멈춤까지 흔들리는 각(한쪽)
AMP_X = 7.2                                           # 틈과 오차로 더 갈 수 있는 각까지 친 것
ARM_A, ARM_R, ARM_W = -28.0, 62.0, 14.0               # 닻 팔의 각, 길이, 폭
RIM, WIN0, WIN1 = R - T_H, 23.0, 45.0                 # 바퀴 테의 바깥 반지름(이뿌리), 바퀴 창의 반지름 둘
R_S, R_FL = 15.5, 17.5                                # 실이 감기는 홈 바닥, 앞 턱의 반지름
MARK = 60                                             # 바퀴의 표시 사이의 각(이 다섯 개)

# ═════════════════ 앞뒤(뒤판 앞면이 0) ═════════════════
ZB = 6.0                                              # 받침판 두께
ZW0, ZW1 = 6.5, 15.5                                  # 바퀴와 닻
ZG = 18.9                                             # 실 홈의 앞 끝(여기서 45도로 앞 턱이 됨)
ZF1 = 21.3                                            # 앞 턱과 닻 발의 앞면
ZH0, ZH1 = 21.8, 30.8                                 # 덮개 앞판
ZL0, ZL1 = 31.6, 43.2                                 # 진자 막대
ZK = 59.2                                             # 진자 손잡이의 앞 끝
Z_TH = 17.1                                           # 실의 앞뒤 자리
ZQ = 36.6                                             # 진자 꼬치의 앞뒤 자리

# ═════════════════ 닻 발(덮개를 지나 진자에 끼는 네모 기둥)과 진자 ═════════════════
ST_X, ST_Y0, ST_Y1 = 26.0, 8.5, 25.5                  # 폭, 닻 축에서 아래로
GR = 3.5                                              # 통 앞면과 네모 기둥이 만나는 안쪽 모서리의 둥글림(홈의 반지름)
SLITS = tuple(3.55 * k for k in (-2.5, -1.5, -0.5, 0.5, 1.5, 2.5))      # 기둥 속의 0.5 mm 틈 여섯(사이가 3.05 라 벽 4겹씩으로 꽉 참)
PIT_Z, TIP_A = 1.0, -40.0                             # 팔레트 끝 뒤에 받침판을 얕게 판 깊이, 판 자리가 끝나는 각(닻에서)
RIB_H = 5.3                                           # 닻 팔 앞의 등뼈 높이(앞뒤로 휘지 않게)
TOP_L = 1.0                                           # 진자 위 끝(닻 축에서)
ST_CL = 0.25                                          # 진자 구멍과의 틈(한쪽)
BOSS = 8.0                                            # 닻 통의 바깥 반지름
LB, KR, ROD_W = 47.0, 10.0, 18.0                      # 진자 길이(닻 축에서 손잡이 가운데), 손잡이 반지름, 막대 폭
LEND = LB + KR
SK_W, SK_A, SK_L, SK_B = 30, 30, 45, 35               # 바퀴 꼬치, 닻 꼬치, 진자 꼬치, 받침 꼬치
GUARD = (0.0, 24.15, 4.0, 16.8)                      # 덮개 안쪽의 작은 턱(가로, 높이, 반폭, 끝의 앞뒤 자리): 바퀴를 뒤집으면 테에 걸림
PAD = (46.0, 3.6)                                     # 닻 팔 앞의 발(닻 축에서 거리, 반지름)

# ═════════════════ 받침과 덮개 ═════════════════
XO, YB, YT = 75.3, 8.3, 179.4                         # 덮개의 바깥 반폭, 아래 끝, 위 끝
CL_W, CL_A = 4.0, 1.2                                 # 바퀴와 벽, 닻과 벽의 틈
H_B = [K.name_of(x, y) for y in (20, 30, 40, 140, 150, 160) for x in (-70, 70)]
LUG, LUG_R, LUG_RO = (90.0, 120.0), 7.0, 10.0        # 실이 넘어가는 둥근 기둥: 가운데, 실이 닿는 반지름, 턱의 반지름
H_L = K.name_of(*LUG)
ARM_Z, ARM_IN = 10.0, 65.0                           # 실 기둥을 받치는 팔의 두께(앞면), 덮개 밑으로 들어간 끝의 가로 자리
Z_L = (13.0, 16.0, 20.0, 23.0)                        # 기둥의 뒤 턱 끝, 홈의 앞뒤, 앞 끝
GUIDE_B, GUIDE_R, GUIDE_Z = (84.0, 110.0, 102.0, 116.0), 1.6, 31.5   # (셋째는 토막의 앞면: 추 통의 위 테두리를 앞까지 덮어서 통이 기울며 더 올라가지 못하게 함) 실 기둥 아래의 실 구멍 토막(앞에서 본 네모)과 실 구멍의 반지름. 실이 여기로 곧게 내려와서, 되감는 실을 세게 당겨도 추 통이 기둥을 타고 넘어 올라가지 못함
SK_G = 25                                             # 실 기둥 꼬치
LOW_X = 29.0                                          # 빈 곳의 아래 트인 데의 반폭(바퀴 둘레의 둥근 벽이 아래 끝에서 칼날처럼 얇아지지 않게 넓힘)
SL_IN = 1.4                                           # 살창 구멍이 빈 곳의 벽에서 떨어진 거리
BAR, GAP = 2.2, 6.5                                   # 살창의 살 폭과 틈
GX = ((23.1, 35.7), (37.8, 50.4), (52.5, 67.4))       # 구멍의 가로 자리(가운데에서). 사이가 세로 살
GX_LOW, Y_LOW = ((-6.3, 6.3), (8.4, 21.0), *GX), 62.0      # 바퀴 축 아래쪽은 가운데까지 뚫음
LOW, Y_ROW = 6.0, 20.45                                           # 맨 아래 줄의 높이(바닥판까지는 0.3 더), 그 위 다섯 줄이 시작하는 높이
GY = 119.5                                            # 살 사이의 가운데가 지나는 높이(이가 물리는 높이)

# ═════════════════ 추 ═════════════════
COINS, COIN_G, COIN_T = 11, 5.42, 1.85                # 100원 동전 수, 하나의 g, 두께(넉넉히)
CUP_RI, CUP_RO, CUP_F, CUP_H = 12.7, 14.9, 2.4, 40.0  # 추 통의 안 반지름, 바깥 반지름, 바닥, 높이
LOOP, CUP_Y = 9.0, 64.0                               # 추 통 위로 실이 모이는 높이, 다 감았을 때 추 통 바닥의 높이


DROP1 = (R_S + 0.5) * PIT * math.pi / 180             # 이 하나에 추가 내려가는 길이(실 굵기의 반까지)
N_TOOTH = int((CUP_Y - K.BASE_TOP) / DROP1)
CUP_TOP = LUG[1] - LUG_RO - CUP_H - 0.5               # 실을 끝까지 당기면 추 통이 받침판의 팔에 닿는 높이(무게 중심이 오르는 길이는 lift 가 입체로 잼)


# ═════════════════ 도우미 ═════════════════
def pol(r, a, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG))


def circ(r, c=(0.0, 0.0), n=128):
    return Point(*c).buffer(r, n // 4)


def rot(g, a):
    return affinity.rotate(g, a, origin=(0, 0))


def shift(g, c):
    return affinity.translate(g, *c)


def big(g):
    return max(getattr(g, "geoms", [g]), key=lambda q: q.area)


def tf(m, ex, ey, ez, o=(0.0, 0.0, 0.0)):
    """입체의 세 축이 ex, ey, ez 로, 원점이 o 로"""
    return m.transform([[float(ex[i]), float(ey[i]), float(ez[i]), float(o[i])] for i in range(3)])


def cone(r0, r1, z0, z1, c=(0.0, 0.0), n=128):
    return mf.Manifold.cylinder(z1 - z0, r0, r1, n).translate((c[0], c[1], z0))


def turned(pts, c=(0.0, 0.0), n=128):
    """[(반지름, 높이)] 옆모습을 세운 축으로 한 바퀴 돌린 입체"""
    return K.CM.cross_section(Polygon([(0.0, pts[0][1]), *pts, (0.0, pts[-1][1])])).revolve(n).translate((*c, 0.0))


def tear(r, n=64):
    """+y 쪽이 45도로 뾰족한 구멍"""
    h = r / math.sqrt(2)
    return unary_union([circ(r, n=n), Polygon([(-h, h), (0, 2 * h), (h, h), (0, 0)])])


def sk(c, z0, z1):
    return K.prism(circ(K.SKEWER_D / 2, c, 32), z0, z1)


# ═════════════════ 바퀴 윤곽(바퀴 축이 원점) ═════════════════
@lru_cache(None)
def tooth(e=0.0):
    """이 하나: 이끝의 둥근 가운데가 90도 자리"""
    f, b = pol(RIM, 90 + T_F), pol(RIM, 90 + T_B)
    g = unary_union([circ(RHO_T, (0, R - RHO_T)), circ(0.5, (f[0] - 0.5, f[1])), circ(0.5, b)]).convex_hull
    return g.buffer(e, 24) if e else g


@lru_cache(None)
def teeth(e=0.0):
    return [rot(tooth(e), PIT * k) for k in range(NT)]


@lru_cache(None)
def wheel_plan():
    g = X.fillet(unary_union([circ(RIM + 0.3, n=360), *teeth()]), G_FIL)
    for j in range(4):
        a = np.radians(np.linspace(90 * j + 11, 90 * j + 79, 40))
        s = Polygon([(WIN1 * math.cos(t), WIN1 * math.sin(t)) for t in a] + [(WIN0 * math.cos(t), WIN0 * math.sin(t)) for t in a[::-1]])
        g = g.difference(s.buffer(-3.0).buffer(3.0, 16))
    return g.simplify(0.01)


# ═════════════════ 닻 윤곽(닻 축이 원점, 닻이 가운데 있을 때) ═════════════════
@lru_cache(None)
def pallet(which, e=0.0):
    """팔레트. D(왼쪽): 바깥 면이 잠금면(닻 축을 가운데로 한 원호), E(오른쪽): 안쪽 면이 잠금면. 끝의 비탈이 충격면"""
    s = 1.0 if which == "D" else -1.0
    ang = (lambda a: -180.0 - a) if s > 0 else (lambda a: a)
    lk, ex, a0 = R + s * PW / 2, R - s * PW / 2, -OR_SPAN / 2
    ae, al = a0 - DEP, a0 - DEP + LAM
    lock = [pol(lk, ang(a)) for a in np.linspace(al, a0 + TAIL, 60)]
    ext = [pol(ex - s * FLARE * max((a - ae) * DEG * R - FL0, 0.0), ang(a)) for a in np.linspace(a0 + TAIL, ae, 60)]
    g = Polygon(lock + ext).buffer(0).buffer(-P_RND).buffer(P_RND, 16)
    return g.buffer(e, 16) if e else g


@lru_cache(None)
def anchor_plan():
    """닻(통, 팔 둘, 팔레트 둘이 한 몸). 축 구멍은 안 뺌"""
    arms = [LineString([(0, 0), pol(ARM_R, a)]).buffer(ARM_W / 2, 32) for a in (ARM_A, -180 - ARM_A)]
    body = X.fillet(unary_union([circ(BOSS), *arms, foot_plan()]), 10.0)
    raw = unary_union([body, pallet("D"), pallet("E")])
    return big(raw.buffer(P_FIL, 24).buffer(-P_FIL, 24).union(raw).buffer(0.01).buffer(-0.01)).simplify(0.004)


def stem_plan(e=0.0):
    w = ST_X / 2                                      # 아래가 좁아서 진자를 거꾸로는 못 끼움
    g = Polygon([(-w, -ST_Y0), (w, -ST_Y0), (w - 2.0, -ST_Y1), (2.0 - w, -ST_Y1)])
    low = g.buffer(-3.2).buffer(3.2, 16).intersection(box(-60, -60, 60, -ST_Y0 - 6))      # 진자 구멍의 아래 모서리가 안 갈라지게 크게 둥글림
    return g.buffer(-3.0).buffer(3.0, 24).intersection(box(-60, -ST_Y0 - 6.01, 60, 0)).union(low).buffer(0.02).buffer(e - 0.02, 16)


def foot_plan():
    """네모 기둥 뿌리의 45도 덧살이 앉는 자리(바퀴 쪽으로는 안 나옴)"""
    return stem_plan(5.0).intersection(box(-60, -ST_Y1, 60, 8))


# ═════════════════ 물려 가는 길(닿는 윤곽끼리 실제로 밀어 풂) ═════════════════
class Mesh2:
    """이와 팔레트의 윤곽이 저마다 둘레로 et, ep 통통하고 닻 축이 바퀴 축에서 d 만큼 어긋났을 때의 물림. 바퀴 각 0 은 이 하나가 곧게 위를 보는 자리"""

    def __init__(self, et=0.0, ep=0.0, d=(0.0, 0.0), whole=False):
        self.t, self.d, self.p = [g.simplify(0.0015) for g in teeth(et)], d, [pallet(k, ep).simplify(0.0015) for k in "DE"]
        if whole:                                     # 바퀴의 테와 닻의 팔, 둥글린 뿌리까지 넣은 온 윤곽
            w = wheel_plan().intersection(Polygon([(0, 0), *(pol(99.0, a) for a in (85, 91, 97))])).difference(circ(WIN1 + 2.0)).buffer(et)
            self.t = [rot(w, PIT * k) for k in range(NT)]                      # 이도 둥글린 뿌리와 테까지
            self.p = [anchor_plan().intersection(box(min(20 * s, 99 * s), -99, max(20 * s, 99 * s), 99)).buffer(ep) for s in (-1, 1)]

    def at(self, psi):
        out = []
        for g in self.p:
            q = shift(rot(g, psi), (self.d[0], CEN + self.d[1]))
            out.append((q, math.degrees(math.atan2(q.centroid.y, q.centroid.x)) - 90))
        return out

    def hit(self, phi, at):
        for q, a in at:
            h, k0 = rot(q, -phi), round((a - phi) / PIT)
            for k in range(k0 - 3, k0 + 4):
                if self.t[k % NT].intersects(h) and self.t[k % NT].intersection(h).area > 1e-7:
                    return True
        return False

    def drive(self, psis, phi=None, way=-1):
        """닻 각이 psis 를 차례로 지나는 동안의 바퀴 각들. 바퀴는 way 쪽으로 늘 밀리다가 팔레트에 닿으면 멈추고, 팔레트가 밀면 물러남. 끼거나 풀려 달아나면 (까닭, 그때까지)"""
        out = []
        if phi is None:
            a = self.at(psis[0])
            phi = next((float(u) for u in np.arange(0.0, PIT, 0.05) if not self.hit(u, a)), None)
            if phi is None:
                return "들어갈 틈이 없음", out
        for psi in psis:
            a, h = self.at(psi), self.hit(phi, self.at(psi))
            s, step, top = (-way, 0.05, 100) if h else (way, 0.1, 130)          # 겹쳤으면 물러나고, 아니면 닿을 때까지 나아감
            k = 1
            while self.hit(phi + s * k * step, a) == h:
                k += 1
                if k > top:
                    return f"닻 {psi:.1f}도에서 " + ("낌" if h else "풀려 달아남"), out
            lo, hi = step * (k - 1), step * k
            for _ in range(11):
                m = (lo + hi) / 2
                lo, hi = (m, hi) if self.hit(phi + s * m, a) == h else (lo, m)
            phi += s * (hi if h else lo)
            out.append(phi)
        return "", out


def sway(lo, hi, n=2, step=0.2):
    """닻을 lo 에서 hi 까지 n 번 왕복"""
    up = np.linspace(lo, hi, int(round((hi - lo) / step)) + 1)
    return np.concatenate([np.concatenate([up[:-1], up[:0:-1]]) for _ in range(n)] + [[lo]])


# ═════════════════ 바퀴 입체(뽑는 자세 = 조립 자세: 뒷면이 바닥) ═════════════════
def notch(z):
    """실 끝의 매듭이 들어가는 홈(앞 턱을 지나 실 홈까지)"""
    return K.prism(box(-0.8, -R_FL - 1, 0.8, 2.0 - R_S), z - 2.0, 99) + K.prism(box(-2.6, -R_FL - 1, 2.6, 2.8 - R_S), z + 1.2, 99)


@lru_cache(None)
def wheel_make():
    m = K.prism(wheel_plan(), 0.0, ZW1 - ZW0) + turned([(R_S, 1.0), (R_S, ZG - ZW0), (R_FL, ZG - ZW0 + R_FL - R_S), (R_FL, ZF1 - ZW0)]) - K.prism(circ(K.TURN_D / 2, n=64), -1, 99)
    for a in range(0, 360, MARK):                     # 이 다섯 개마다 테에 판 표시. 하나는 살까지 길게
        q = box(-0.9, 26.0 if a == 0 else 47.2, 0.9, RIM - 2.2)
        m = m - K.prism(rot(q, a), ZW1 - ZW0 - 0.8, 99)
    return clean(m - notch(ZG - ZW0) - notch(ZG - ZW0).rotate((0, 0, 180)))


# ═════════════════ 닻 입체 ═════════════════
def rib_plan(k, w):
    """닻 팔 앞의 등뼈: 축에서 k 부터 뻗은 폭 2 w 의 길쭉한 꼴 둘"""
    return [LineString([pol(k, a), pol(ARM_R - 7.0 - (24.5 - k) * 0.1, a)]).buffer(w, 24) for a in (ARM_A, -180 - ARM_A)]


@lru_cache(None)
def anchor_make():
    t, f = ZW1 - ZW0, ZF1 - ZW0
    top = circ(BOSS).intersection(box(-60, -5.0, 60, 60))                     # 통의 앞쪽: 네모 기둥 쪽은 잘라 내어 안쪽 모서리를 둥글림
    m = K.prism(anchor_plan(), 0.0, t) + K.prism(circ(BOSS), 0.0, f - GR) + K.prism(top, 0.0, f) + K.prism(stem_plan(), 0.0, ZL1 - 0.4 - ZW0)
    m = m + K.prism(box(-BOSS, -ST_Y0 - 3, BOSS, 0), 0.0, f - GR)
    a = np.linspace(0, math.pi / 2, 10)
    g = Polygon([(-ST_Y0 - 0.5, f - GR - 0.5), (-ST_Y0 + GR, f - GR - 0.5)] + [(-ST_Y0 + GR - GR * math.sin(u), f - GR * math.cos(u)) for u in a] + [(-ST_Y0 - 0.5, f)])
    m = m + tf(K.prism(g, -BOSS, BOSS), (0, 1, 0), (0, 0, 1), (1, 0, 0))
    lay = [(stem_plan(5.0 * (1 - math.sin(u))).intersection(box(-60, -ST_Y1, 60, 8)), t + (f - t) * (1 - math.cos(u))) for u in a]      # 뿌리를 크게 둥글림(타원의 넷 중 하나)
    m = m + K.prism(lay[0][0], t - 0.5, t)
    for (p, z0), (q, z1) in zip(lay, lay[1:]):
        m = m + mf.Manifold.hull(K.prism(p, z0 - 0.02, z0) + K.prism(q, z1 - 0.02, z1))
    for lo, hi in zip(rib_plan(20.5, 5.5), rib_plan(24.5, 4.0)):
        m = m + (mf.Manifold.hull(K.prism(lo, t - 0.5, t) + K.prism(hi, t + RIB_H - 0.02, t + RIB_H)) ^ K.prism(anchor_plan(), 0.0, 99))
    for a_ in (ARM_A, -180 - ARM_A):
        m = m + K.prism(circ(PAD[1], pol(PAD[0], a_), 48), 0.0, f)
    m = m - K.prism(circ(K.TURN_D / 2, n=64), -1, 99) - K.prism(unary_union([box(x - 0.25, -ST_Y1 + 2.6, x + 0.25, -ST_Y0 - 2.6) for x in SLITS]), 3.0, 99)
    pin = tf(K.prism(tear(K.FIT_D / 2), -99, 99), (0, 1, 0), (0, 0, 1), (1, 0, 0), (0, -(ST_Y0 + ST_Y1) / 2, ZQ - ZW0))
    return clean(m - pin)


# ═════════════════ 진자 ═════════════════
@lru_cache(None)
def slot_plan(e=0.0):
    """덮개에서 닻 발이 지나는 구멍(닻 축이 원점)"""
    return unary_union([rot(stem_plan(0.9), a) for a in np.linspace(-AMP_X, AMP_X, 13)]).buffer(e)


def lever_plan():
    c = slot_plan().bounds
    top = box(-22.4, c[1] - 5.0, 22.4, TOP_L)
    g = unary_union([top.buffer(-3).buffer(3, 16), box(-ROD_W / 2, -LB, ROD_W / 2, -10), circ(KR, (0, -LB))])
    return g.buffer(4, 16).buffer(-4, 16)


@lru_cache(None)
def lever_make():
    m = K.prism(lever_plan(), 0.0, ZL1 - ZL0) + K.prism(circ(KR, (0, -LB)), 0.0, ZK - ZL0 - 1.5) + cone(KR, KR - 1.5, ZK - ZL0 - 1.51, ZK - ZL0, (0, -LB))
    m = m - K.prism(stem_plan(ST_CL), -1, 99)
    pin = tf(K.prism(tear(K.FIT_D / 2), -99, 99), (0, 1, 0), (0, 0, 1), (1, 0, 0), (0, -(ST_Y0 + ST_Y1) / 2, ZQ - ZL0))
    return clean(m - pin)


# ═════════════════ 덮개와 받침 ═════════════════
@lru_cache(None)
def outline():
    return box(-XO, YB, XO, YT).buffer(-4).buffer(4, 24)


def thread_dir():
    """실의 바깥 접선: 감개의 닿는 점, 기둥의 닿는 점(앞에서 본 좌표)"""
    a, b = np.array(W), np.array(LUG)
    d = b - a
    L = float(np.hypot(*d))
    t = math.atan2(d[1], d[0]) - math.asin((R_S - LUG_R) / L)
    n = np.array([-math.sin(t), math.cos(t)])
    n = n if n[1] > 0 else -n
    return a + R_S * n, b + LUG_R * n


@lru_cache(None)
def cavity():
    """바퀴와 닻이 도는 빈 곳. 닻 팔의 위쪽 가장자리만 멈춤 각까지 딱 맞게 파서 팔이 거기에 닿아 멈춤"""
    g = shift(anchor_plan(), (0, 0))
    sweep = lambda q, a, e: unary_union([rot(q, t) for t in np.linspace(-a, a, 33)]).buffer(e, 16)      # noqa: E731
    tight, loose = sweep(g, AMP, 0.0), sweep(g, AMP_X, CL_A)
    stop = []
    for s in (1, -1):                                 # 멈춤 자리: 팔 위쪽 가장자리의 바깥 반
        a = ARM_A + AMP
        p = [pol(ARM_W / 2, a + 90), pol(ARM_W / 2 + 40, a + 90)]
        u = np.array(pol(1.0, a))
        q = Polygon([tuple(np.array(v) + k * u) for v, k in ((p[0], 42.0), (p[0], 60.0), (p[1], 60.0), (p[1], 42.0))])
        stop.append(q if s > 0 else affinity.scale(q, -1, 1, origin=(0, 0)))
    st = unary_union(stop)
    anchor_room = unary_union([tight, loose.difference(st), circ(BOSS + CL_A)])
    c = unary_union([shift(anchor_room, A), circ(R + CL_W, W, 360), box(-LOW_X, 0, LOW_X, 20), box(-62, 96, -38, 139), box(38, 96, 62, 139)])      # 팔레트 옆은 잘 보이게 더 넓힘
    c = c.buffer(1.3, 16).buffer(-1.3, 16).difference(unary_union([circ(K.FIT_D / 2 + 2.2, K.hole(h), 64) for h in H_B]))      # 받침 꼬치 구멍 둘레의 살은 2.2 넘게 남김
    return Polygon(big(c.buffer(0)).simplify(0.01).exterior)


def slits():
    """살창의 구멍들(앞에서 본 좌표)"""
    pads = unary_union([circ(PAD[1] + 3.0, pol(PAD[0], a + t, A), 24) for a in (ARM_A, -180 - ARM_A) for t in (-AMP, 0, AMP)])      # 닻 발이 안에서 미는 자리는 막아 둠
    room, out = cavity().buffer(-SL_IN).difference(pads), []
    for y in [Y_ROW + k * (BAR + GAP) for k in range(5)] + [GY + k * (BAR + GAP) for k in range(-6, 4)]:
        for s in (1, -1):
            for x0, x1 in (GX_LOW[s < 0:] if y < Y_LOW else ((13.4, 21.0), *GX) if 105 < y < 130 else GX):      # 진자 막대 양옆의 짧은 구멍
                b = box(x0, y - GAP / 2, x1, y + GAP / 2)
                b = b if s > 0 else affinity.scale(b, -1, 1, origin=(0, 0))
                q = b.intersection(room).buffer(-2.0)
                if y - GAP / 2 > YB + 4 and not q.is_empty and big(q).area > 4.0:
                    out.append(big(q).buffer(2.0, 6))
    low = box(-40, -9, 40, YB + LOW).intersection(room.union(box(-20, -20, 20, 9))).buffer(-2.0).buffer(2.0, 6)      # 맨 아래 한 줄: 바닥판과 살 사이가 그대로 틈
    return [*out, big(low)]


EYE = X.model_eye((0.0, 1.8, 5.2), (0.0, 1.72, 0.0), (*W, (ZW0 + ZW1) / 2), R / 0.85)      # 원본을 처음 볼 때의 눈 자리


def slit_cut(g):
    """살창 구멍 하나를 눈 자리 쪽으로 모이게(앞이 조금 좁게) 뚫는 입체. 살의 옆면이 눈길과 나란해서 덜 가림"""
    zm = (ZH0 + ZH1) / 2
    k = lambda z: (EYE[2] - z) / (EYE[2] - zm)                                # noqa: E731
    z0, z1 = float(ZH0 - 0.5), float(ZH1 + 0.5)
    c = affinity.scale(affinity.translate(g, -EYE[0], -EYE[1]), k(z0), k(z0), origin=(0, 0))
    q = float(k(z1) / k(z0))
    return K.CM.cross_section(c).extrude(z1 - z0, 0, 0.0, (q, q)).translate((float(EYE[0]), float(EYE[1]), z0))


@lru_cache(None)
def face_plan():
    """덮개 앞판"""
    g = outline().difference(unary_union(slits())).difference(shift(slot_plan(), A))
    return g.difference(unary_union([circ(K.FIT_D / 2, c, 64) for c in (A, W)])).difference(unary_union([circ(K.FIT_D / 2, K.hole(h), 64) for h in H_B]))


def needle():
    """바늘: 오른쪽 살창 구멍 옆 앞면에 판 세모. 구멍으로 바퀴의 표시가 지나감"""
    y = GY - 5 * (BAR + GAP)
    return [(GX[2][1] + 2.1, y), (XO - 2.1, y + 3.4), (XO - 2.1, y - 3.4)]


@lru_cache(None)
def hood_asm(e=0.0):
    """덮개. e: 구멍과 홈의 벽마다 넓어진 양(폭 전체로는 2 e)"""
    m = K.prism(outline(), ZB, ZH1) - K.prism(cavity(), 0, ZH0) + K.prism(box(-GUARD[2], GUARD[1] - BAR / 2, GUARD[2], GUARD[1] + BAR / 2), GUARD[3], ZH0 + 0.5)
    p, q = thread_dir()
    d = (q - p) / np.hypot(*(q - p))
    slot = LineString([tuple(q - 45 * d), tuple(q + 5 * d)]).buffer(2.2 + e, cap_style=2)      # 실이 지나는 길: 오른쪽은 추의 실, 왼쪽은 되감는 실
    m = m - K.prism(slot.union(affinity.scale(slot, -1, 1, origin=(0, 0))), 0, Z_TH + 4.0 + 2 * e)
    m = m - mf.Manifold.batch_boolean([slit_cut(g.buffer(e, 6) if e else g) for g in slits()], mf.OpType.Add) - K.prism(unary_union([shift(slot_plan(e), A), circ(K.FIT_D / 2, A, 64), circ(K.FIT_D / 2, W, 64)]), ZH0 - 0.01, 99) - K.prism(unary_union([circ(K.FIT_D / 2, K.hole(h), 64) for h in H_B]), 0, 99)
    m = m - K.prism(rib_arm(0.3).union(box(ARM_IN - 6.0, LUG[1] + 6.0, ARM_IN + 1.0, LUG[1] + 13.3)), 0.0, ARM_Z + 0.4)      # 받침판의 두꺼운 팔이 들어오는 자리(닻 자리와의 사이가 얇아지는 끝은 터 놓음)
    return m - mf.Manifold.hull_points([*((*v, ZH1 + 0.1) for v in needle()), (XO - 4.4, needle()[0][1], ZH1 - 2.6)])


def guide_plan():
    """실 기둥 아래의 실 구멍 토막(오른쪽 모서리는 둥글림)"""
    return box(*GUIDE_B).buffer(-1.5).buffer(1.5, 12).union(box(GUIDE_B[0], GUIDE_B[1], GUIDE_B[0] + 9, GUIDE_B[3]))


@lru_cache(None)
def base_plan():
    """받침판(실 기둥이 서는 팔의 뿌리는 반지름 6 으로 둥글림)"""
    return unary_union([outline(), LineString([(60, LUG[1]), LUG]).buffer(LUG_RO, 32), guide_plan()]).buffer(6, 24).buffer(-6, 24)


@lru_cache(None)
def tip_pits():
    """팔레트 끝 뒤의 얕은 자리: 닻이 뒤로 기울 때 가는 팔레트 끝이 아니라 굵은 데가 받침판에 닿게 함"""
    q = [pallet(k).intersection(Polygon([(0, 0), *(pol(90.0, (t if k == "E" else -180 - t)) for t in np.linspace(-60, TIP_A, 9))])) for k in "DE"]
    return [shift(unary_union([rot(g, t) for t in np.linspace(-AMP_X, AMP_X, 13)]).buffer(1.2).simplify(0.02), A) for g in q]


def rib_arm(d=0.0):
    """팔을 앞으로 두껍게 한 자리. 덮개 밑으로 들어가는 데는 덮개에 그만큼 자리를 팜(d 는 틈)"""
    out = base_plan().intersection(box(XO + 0.35, LUG[1] - 13.0, 150, LUG[1] + 13.0))
    return unary_union([out.buffer(d), box(ARM_IN - d, LUG[1] - 13.0 - d, XO + 1.0, LUG[1] + 13.0 + d)])


@lru_cache(None)
def base_asm():
    m = K.prism(base_plan(), 0.0, ZB)
    q = rib_arm()
    m = m + K.prism(q.intersection(box(ARM_IN + 4.0, 0, 150, 200)), 0.0, ARM_Z) + mf.Manifold.hull(K.prism(q.intersection(box(ARM_IN, 0, ARM_IN + 5.0, 200)), ZB - 0.5, ZB) + K.prism(q.intersection(box(ARM_IN + 4.0, 0, ARM_IN + 5.0, 200)), ARM_Z - 0.02, ARM_Z))
    m = m - K.prism(unary_union(tip_pits()), ZB - PIT_Z, 99)
    r, (z0, z1, z2, z3), d = LUG_RO, Z_L, LUG_RO - LUG_R
    m = m + turned([(r - 0.03, 1.0), (r - 0.03, z0), (LUG_R, z0 + d), (LUG_R, z2), (r, z2 + d), (r, z3 + 0.6)], LUG)
    m = m + K.prism(guide_plan(), 0.0, GUIDE_Z)
    m = m - tf(K.prism(tear(GUIDE_R, 32), GUIDE_B[1] - 5, GUIDE_B[3] + 0.5), (1, 0, 0), (0, 0, 1), (0, 1, 0), (cup_x() + 0.3, 0.0, Z_TH))      # 실 구멍(위아래로 곧게)
    hs = [circ(K.FIT_D / 2, K.hole(h), 64) for h in (*H_B, H_L)] + [circ(K.FIT_D / 2, c, 64) for c in (W, A)]
    return m - K.prism(unary_union(hs), -1, 99)


# ═════════════════ 추 ═════════════════
def cup_make():
    m = K.prism(circ(CUP_RO), 0, CUP_H) - K.prism(circ(CUP_RI), CUP_F, 99)
    h = tf(K.prism(tear(1.3, 32), -99, 99), (0, 1, 0), (0, 0, 1), (1, 0, 0), (0, 0, CUP_H - 4.0))
    return m - h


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


def hood_make():
    """뽑는 자세: 앞면이 바닥"""
    return clean(flat_make(hood_asm().rotate((180.0, 0.0, 0.0))))


# ═════════════════ 움직임(그린 대로의 한 왕복) ═════════════════
def cycle(psi, phi, way=-1):
    """두 왕복 가운데 뒤의 것: 한 왕복에 바퀴가 간 각, 가장 크게 되돌아간 각, 닻이 끝까지 가 있는 동안 바퀴가 움직인 각, 한 번에 툭 떨어진 가장 큰 각"""
    n, psi, phi = len(phi) // 2, np.asarray(psi), np.asarray(phi)
    p, q = psi[n:], phi[n:] * way
    dw = []
    for on in (p > 0.6 * p.max(), p < 0.6 * p.min()):
        k = np.nonzero(on)[0]
        dw += [float(np.ptp(q[g])) for g in np.split(k, np.nonzero(np.diff(k) > 1)[0] + 1)]
    return dict(adv=float(phi[-1] - phi[-1 - n]), back=float((np.maximum.accumulate(q) - q).max()), dwell=max(dw), drop=float(np.diff(q).max()))


@lru_cache(None)
def beat():
    """그린 대로의 (닻 각들, 바퀴 각들) 한 왕복. 첫 바퀴 각을 0~12 사이로"""
    p = sway(-AMP, AMP, 2, 0.1)
    why, f = Mesh2().drive(p)
    if why:
        raise RuntimeError(why)
    n = len(p) // 2
    return p[n:], np.array(f[n:])


def state(s):
    """한 왕복을 1 로 본 자리 s 에서 (닻 각, 바퀴 각). 바퀴는 시계 방향으로 돌고 닿기 0.02도 앞"""
    p, f = beat()
    i = int(round((s % 1.0) * (len(p) - 1)))
    return float(p[i]), float(f[i]) + 0.02 - PIT * math.floor(s)


SKN = K.SKEWER_D / 2
Y_PIN = -(ST_Y0 + ST_Y1) / 2


def wheel_asm(phi):
    return wheel_make().rotate((0, 0, phi)).translate((*W, ZW0))


def anchor_asm(psi):
    return anchor_make().rotate((0, 0, psi)).translate((*A, ZW0))


def lever_asm(psi):
    return lever_make().rotate((0, 0, psi)).translate((*A, ZL0))


def lpin_asm(psi):
    m = tf(sk((0, 0), -SK_L / 2, SK_L / 2), (0, 1, 0), (0, 0, 1), (1, 0, 0), (0, Y_PIN, ZQ))
    return m.rotate((0, 0, psi)).translate((*A, 0))


def cup_x():
    return LUG[0] + LUG_R


def cup_asm(y):
    """추 통(바닥의 높이 y)"""
    return tf(cup_make(), (1, 0, 0), (0, 0, -1), (0, 1, 0), (cup_x(), y, Z_TH))


@lru_cache(None)
def statics():
    b = K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), -K.BOARD_T, 0.0)
    for h in (*H_B, H_L):
        b = b - K.prism(circ(K.FIT_D / 2, K.hole(h), 64), -20, 20)
    d = {"뒤판": b, "바닥판": mf.Manifold.cube((240, K.BASE_TOP, 96)).translate((-120, 0, -33)), "받침판": base_asm(), "덮개": hood_asm()}
    d.update({f"꼬치 {h}": sk(K.hole(h), -K.BOARD_T, SK_B - K.BOARD_T) for h in H_B})
    d.update({"실 기둥 꼬치": sk(LUG, -K.BOARD_T, SK_G - K.BOARD_T), "바퀴 꼬치": sk(W, 0.0, SK_W), "닻 꼬치": sk(A, 0.0, SK_A)})
    return d


def movers(s):
    psi, phi = state(s)
    return {"바퀴": wheel_asm(phi), "닻": anchor_asm(psi), "진자": lever_asm(psi), "진자 꼬치": lpin_asm(psi), "추 통": cup_asm(CUP_Y - DROP1 * s)}




# ═════════════════ 물림 검사(뽑기 오차와 틈의 가장 나쁜 때) ═════════════════
OFF = 0.4                                             # 닻 축과 바퀴 축이 저마다 꼬치 구멍의 틈만큼 반대로 밀릴 때(0.2 + 0.2)


def mesh_run(et, ep, way=-1, off=OFF):
    """이가 et, 팔레트가 ep 만큼 둘레로 통통할 때, 축이 여덟 쪽으로 밀리고 끝까지 덜 흔들거나 더 흔들 때: [(경우, 까닭 또는 "", 한 왕복의 값)]"""
    out, q = [], off / math.sqrt(2)
    for d in ((0, 0), (off, 0), (-off, 0), (0, off), (0, -off), *(() if way > 0 else ((q, q), (q, -q), (-q, q), (-q, -q)))):      # 되감을 때는 다섯 쪽만
        for a in (AMP - 0.6, AMP_X):
            p = sway(-a, a, 2, 0.2)
            why, f = Mesh2(et, ep, d).drive(p, way=way)
            out.append((f"이 {et:g}, 팔레트 {ep:g}, {d[0]:.2f}, {d[1]:.2f} 밀림, {a:.1f}도", why, {} if why else cycle(p, f, way)))
    return out


def whole_run():
    """팔레트만이 아니라 팔과 둥글린 뿌리까지 넣은 닻으로 끝까지 흔들 때"""
    out, p = [], sway(-AMP_X, AMP_X, 2, 0.2)
    for et, ep, d in ((0.0, 0.0, (0, 0)), *((0.3, 0.3, d) for d in ((0, 0), (OFF, 0), (-OFF, 0), (0, OFF), (0, -OFF)))):
        why, f = Mesh2(et, ep, d, True).drive(p)
        out.append((f"{et:g}, {ep:g}, {d}", why, {} if why else cycle(p, f)))
    return out


FAR = 1.25                                            # 그린 대로의 이와 팔레트에서 축 사이가 이만큼(뽑기 오차 0.3 의 4배 넘게) 틀려도 되는지 봄


def jam():
    """바퀴를 0.25도마다 세워 두고 진자를 흔들어 팔레트가 이에 막히는 자세를 모두 찾아, 닿는 자리에 걸리는 가장 큰 힘(N, 자세). 닻은 진자 끝의 50 N 을, 바퀴는 실을 당기는 50 N 을 넘으면 돌아가 버리므로
    힘은 두 돌림힘을 저마다 지레 팔로 나눈 것의 작은 쪽. 마찰 0.77 까지의 비스듬한 쪽을 다 봄"""
    best, n, H, Q = (0.0, ""), 0, STOP, X.HOLD * (R_S + 0.5)
    for et, ep in ((0.0, 0.0), (0.3, 0.3), (-0.3, -0.3), (0.3, -0.3), (-0.3, 0.3)):
        M = Mesh2(et, ep)
        psis = np.arange(-AMP_X, AMP_X + 0.01, 0.1)
        for phi in np.arange(0.0, PIT, 0.25):
            on = [M.hit(phi, M.at(u)) for u in psis]
            for i in range(len(psis) - 1):
                if on[i] == on[i + 1]:
                    continue
                lo, hi = (psis[i], psis[i + 1]) if on[i + 1] else (psis[i + 1], psis[i])      # lo 는 안 닿는 쪽
                for _ in range(12):
                    m = (lo + hi) / 2
                    lo, hi = (lo, m) if M.hit(phi, M.at(m)) else (m, hi)
                lo += math.copysign(0.02, lo - hi)     # 조금 떼어 놓고 가장 가까운 두 점으로 닿는 자리와 미는 쪽을 봄
                near = min(((q.distance(t), q, t) for q, _ in M.at(lo) for t in (rot(g, phi) for g in M.t)), key=lambda v: v[0])
                a, b = (np.array(v.coords[0]) for v in nearest_points(near[2], near[1]))
                d = b - a
                if np.hypot(*d) < 1e-9:
                    continue
                t0, n = math.atan2(d[1], d[0]), n + 1
                for t in t0 + np.linspace(-math.atan(0.77), math.atan(0.77), 31):
                    f = np.array([math.cos(t), math.sin(t)])
                    hw, ha = abs(a[0] * f[1] - a[1] * f[0]), abs(a[0] * f[1] - (a[1] - CEN) * f[0])
                    F = min(H / max(ha, 1e-9), Q / max(hw, 1e-9))
                    best = max(best, (F, f"바퀴 {phi:.2f}도, 닻 {lo:.2f}도"))
    return best, n


def dead_spot():
    """잠긴 이에서 마찰이 바퀴를 돌리는 팔과 누르는 힘이 바퀴를 돌리는 팔의 비(가장 큰 것), 바퀴가 저절로 도는 가장 큰 마찰"""
    p, f = beat()
    out = 0.0
    for psi, phi in ((max(p), f[int(np.argmax(p))]), (min(p), f[int(np.argmin(p))])):
        for k in range(NT):
            c = np.array(pol(R - RHO_T, 90 + phi + PIT * k))
            v = c - np.array([0.0, CEN])
            L = float(np.hypot(*v))
            for lk, sg in ((R + PW / 2, -1), (R - PW / 2, 1)):      # 이가 D 의 바깥, E 의 안쪽에 닿음
                if abs(L + sg * RHO_T - lk) < 0.06 and abs(c[0]) < 60 and c[1] > 0:
                    n = v / L
                    P = c + sg * RHO_T * n
                    out = max(out, abs(P @ n) / abs(P[0] * n[1] - P[1] * n[0]))
    return out


# ═════════════════ 힘 ═════════════════
DROP_MAX = 6.0                                        # 이가 한 번에 툭 떨어지는 각의 셈에 쓰는 값(물림 셈에서 나온 가장 큰 값이 이보다 작은지 검사에서 봄)
E_PLA, G_PLA = 3500.0, 1300.0                         # 뽑은 플라스틱의 가장 굳은 쪽 값 N/mm2


def soft(g, at, along, n=160):
    """끝 at 에서 along 쪽으로 갈수록 뿌리인 가느다란 꼴 g 의 끝을 옆으로 밀 때의 무르기 mm/N(폭이 바뀌는 보: 굽힘과 전단. 속까지 꽉 찬 것으로 보아 굳은 쪽)"""
    u = np.array(along) / np.hypot(*along)
    v, L, c = np.array([-u[1], u[0]]), float(np.hypot(*along)), 0.0
    for y in (np.arange(n) + 0.5) * L / n:
        p = np.array(at) + y * u
        w = max(LineString([tuple(p - 9 * v), tuple(p + 9 * v)]).intersection(g).length, 0.3)
        c += L / n * (y * y / (E_PLA * (ZW1 - ZW0) * w ** 3 / 12) + 1.2 / (G_PLA * (ZW1 - ZW0) * w))
    return c


@lru_cache(None)
def knock():
    """이가 떨어져 팔레트를 치는 힘(굳은 쪽 끝, 무른 쪽 끝, 저마다의 굳기). 추와 실이 그동안 한 일이 모두 이와 팔레트의 휨으로 가는 것으로 봄. 굳은 쪽: 이와 팔레트만 휘고 닻 팔·꼬치·받침은 안 휨. 무른 쪽: 그 넷 중 하나"""
    root = (np.array(pol(RIM, 90 + T_F)) + np.array(pol(RIM, 90 + T_B))) / 2
    a = -45.0 - DEP + LAM + 1.0
    p, q = np.array(pol(R, a)), np.array(pol(R, a + 10.0))
    k = 1 / (soft(tooth(), (0.0, R - 0.3), root - np.array([0.0, R - 0.3])) + min(soft(pallet(w).union(anchor_plan()) if w == "E" else affinity.scale(pallet(w).union(anchor_plan()), -1, 1, origin=(0, 0)), p, q - p) for w in "DE"))
    E = weight() * (R_S + 0.5) * DROP_MAX * DEG
    F0 = weight() * (R_S + 0.5) / R
    f = lambda k_: F0 + math.sqrt(F0 * F0 + 2 * k_ * E)      # noqa: E731
    return f(k), f(k / 4), k


RHO_G, G9 = 1.24e-3, 9.81e-3                          # 플라스틱 1 mm3 의 g, 1 g 의 무게 N


@lru_cache(None)
def mass(name):
    """벽 4겹에 속 15퍼센트일 때의 무게 N"""
    m, v = {"바퀴": wheel_make, "추 통": cup_make, "닻": anchor_make, "진자": lever_make}[name](), 0.0
    for z in np.arange(0.25, m.bounding_box()[5], 0.5):
        g = K.D.man_slice(m, float(z))
        v += 0.0 if g.is_empty else 0.5 * (g.area - 0.85 * g.buffer(-X.WALL).area)
    return v * RHO_G * G9


def weight():
    return mass("추 통") + COINS * COIN_G * G9


def lift():
    """되감는 실을 50 N 으로 당겨도 동전을 하나 더 넣은 추의 무게 중심이 바닥에 놓인 때보다 높이 오를 수 있는 가장 큰 길이. 실의 매듭까지 실 구멍을 지난다고 보고(가장 높이 오름),
    추 통의 두 실 구멍을 잇는 선의 가운데가 실 구멍의 아래 끝까지 끌려 올라갈 때, 통을 여러 쪽으로 기울여 보며 받침판·덮개·뒤판과 안 겹치는 가장 높은 자리를 입체로 찾음. 거의 같은 높이(0.15 mm 안)의 자세 가운데 무게 중심이 가장 높은 것"""
    n, h = COINS + 1, 4.0                             # 동전 수, 통의 위 끝에서 실 구멍까지
    v, u = CUP_RO ** 2 * CUP_F, (CUP_RO ** 2 - CUP_RI ** 2) * (CUP_H - CUP_F)
    c = (mass("추 통") * (v * CUP_F / 2 + u * (CUP_H + CUP_F) / 2) / (v + u) + n * COIN_G * G9 * (CUP_F + n * COIN_T / 2)) / (mass("추 통") + n * COIN_G * G9)
    S, lo = statics(), CUP_TOP - 12.0
    fix = (S["받침판"] + S["덮개"] + S["뒤판"]) ^ mf.Manifold.cube((120, 100, 140)).translate((60, lo - 20.0, -30))
    cup = (K.prism(circ(CUP_RO, n=64), 0, CUP_H) - K.prism(circ(CUP_RI, n=64), CUP_F, 99)).translate((0, 0, h - CUP_H))
    out, q, top = [], GUIDE_R - 0.5, 0.0
    for dx, dz in ((0, 0), (q, 0), (-q, 0), (0, q), (0, -q)):                 # 실이 구멍 속에서 쏠리는 자리
        for t in (0, 1, 2, 4, 8, 16, 30, 45, 60):
            for a in range(0, 360, 30) if t else (0,):
                d = np.array([math.sin(t * DEG) * math.cos(a * DEG), math.cos(t * DEG), math.sin(t * DEG) * math.sin(a * DEG)])
                e = np.cross([0.3, 0.2, 1.0], d)
                e /= np.linalg.norm(e)
                m = tf(cup, e, np.cross(d, e), d, (cup_x() + 0.3 + dx, 0.0, Z_TH + dz))
                y = max(top - 0.15, GUIDE_B[1] - 12)   # 여기서 이미 겹치면 이제까지의 가장 높은 자리보다 낮은 자세
                while y <= GUIDE_B[1] and X.hit(m.translate((0, y, 0)), fix) <= 0.01:
                    y += 0.1
                    top = max(top, y - 0.1)
                    out.append((y - 0.1, min(y, GUIDE_B[1]) - (CUP_H - h - c) * math.cos(t * DEG) - K.BASE_TOP - c))
    return max(o[1] for o in out if o[0] > top - 0.2)


def wrap():
    """실이 기둥을 감는 각(라디안)"""
    p, q = thread_dir()
    return math.acos(float(np.dot((q - p) / np.hypot(*(q - p)), (0.0, -1.0))))


def pull_of(mu):
    """실이 감개를 당기는 힘 N(기둥에서 미끄러질 때)"""
    return weight() * math.exp(-mu * wrap())


def drive_ratio(mu, e=0.0):
    """추가 바퀴를 돌리는 돌림힘이 축 마찰의 몇 배인가"""
    p, q = thread_dir()
    d, T = (q - p) / np.hypot(*(q - p)), pull_of(mu)
    J = X.Journal((ZW0, ZW0 + 3.0), (ZF1 - 3.0, ZF1), (K.TURN_D / 2,) * 2, R_FL, 20.0)
    J2 = [((0.0, -mass("바퀴"), 0.0), (0.0, 0.0, 11.0)), ((T * d[0], T * d[1], 0.0), (0.0, 0.0, Z_TH))]
    return T * (R_S - abs(e)) / (mu * J.drag(J2, abs(e)))


def self_run(mu):
    """저절로 가는가: 진자가 한 번 넘어갈 때 충격면에서 얻는 일과 잠금면에서 잃는 일(바퀴의 돌림힘 1 N mm 가 1도 돌 때를 1로)"""
    x, y = PW, LAM * DEG * R                          # 이가 옆으로 가는 길, 팔레트가 비키는 길
    a, f = math.atan2(y, x), math.atan(mu)
    eff = math.tan(a) / math.tan(a + f) if a + f < math.pi / 2 - 1e-9 else 0.0
    return PW / R / DEG * eff, mu * 2.0 * LAM


PADS = tuple(pol(PAD[0], a) for a in (ARM_A, -180 - ARM_A))


def swing(way=1, g=1.0):
    """닻과 진자가 닿을 수 있는 자리 전체(닻 축이 원점)"""
    r, P = K.TURN_D / 2, []
    for z in (ZW0, ZF1):
        P += [((r * math.cos(a), r * math.sin(a), z), (-math.cos(a), -math.sin(a), 0.0), 0.2) for a in np.radians(np.arange(0, 360, 22.5))]
    P += [((*p, ZF1), (0, 0, -1), ZH0 - ZF1) for p in PADS]
    for a in np.radians(np.arange(0, 360, 45)):
        P += [((BOSS * math.cos(a), max(BOSS * math.sin(a), -5.0), ZF1), (0, 0, -1), ZH0 - ZF1), ((BOSS * math.cos(a), BOSS * math.sin(a), ZW0), (0, 0, 1), ZW0 - ZB)]
    P += [((x, y, ZW0), (0, 0, 1), ZW0 - ZB) for x, y in (pol(R, TIP_A), pol(R, -180 - TIP_A), (54, -34), (-54, -34))]
    P += [((x, y, ZL0), (0, 0, 1), ZL0 - ZH1) for x, y in ((-22.4, TOP_L), (22.4, TOP_L), (-22.4, -29), (22.4, -29), (-KR, -LB), (KR, -LB), (0, -LEND))]
    return X.Contacts(P, load=((-way * 1.0, 0, 0), (0, -LB, ZL0)), turn=(0, 0, way))


def hands(way=1):
    return X.pushes((0, -LB, ZK - 7.5), (0, -LB, ZK), (way, 0, 0))


def swing_rows():
    """(잠기는 마찰, 마찰마다의 손 힘): 진자 끝에 1 N 짐, 이가 잠금면을 누르는 힘과 닻·진자의 무게까지"""
    lock, need = {}, {}
    w = mass("닻") + mass("진자")
    for way, nm in ((1, "오른쪽으로"), (-1, "왼쪽으로")):
        C = swing(way)
        lock[f"진자를 {nm}"] = C.lock(hands(way))
        need[f"진자를 {nm}"] = {}
        for m in X.MUS:
            N = pull_of(0.0) * (R_S + 0.5) / R         # 잠긴 이가 팔레트를 누르는 힘(실이 안 미끄러질 때, 가장 셈)
            ld = [((-way * 1.0, 0, 0), (0, -LB, ZK)), ((0, -w, 0), (0, -25.0, 24.0)), ((-way * m * N, 0, 0), (0, -R, 11.0))]
            need[f"진자를 {nm}"][m] = C.need(m, hands(way), ld)
    return lock, need


# ═════════════════ 끼임 ═════════════════
def nip_bodies(e):
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    cup = unary_union([box(-CUP_RO, 0, CUP_RO, CUP_H), Polygon([(-CUP_RI, CUP_H - 5), (CUP_RI, CUP_H - 5), (0.5, CUP_H - 4 + LOOP), (-0.5, CUP_H - 4 + LOOP)])])
    arm = base_plan().intersection(box(60, 0, 150, 200))
    return {"추 통": ("C", fat(cup), Z_TH + CUP_RO), "받침판의 팔과 실 기둥": ("fix", fat(arm), Z_L[3] + 0.6), "실 구멍 토막": ("fix", fat(guide_plan()), GUIDE_Z), "바닥판": ("fix", box(-120, -40, 120, K.BASE_TOP), 63.0),
            "덮개": ("fix", fat(outline()), ZH1), "진자": ("L", fat(lever_plan()), ZK)}


@lru_cache(None)
def nip():
    x = cup_x()
    paths = [X.Path("되감는 실을 당겨 추를 올렸다 내림", lambda t, e: {"C": (0.0, (x, t)), "L": (0.0, A), "손": (0.0, (500.0, t))}, lambda e: K.BASE_TOP + max(e, 0.0) + 0.1, lambda e: CUP_TOP - 2 * max(e, 0.0), "swing", hand=[("손", (0.0, 0.0))], same="실에 매달려 곧게 오르내림"),
             X.Path("진자를 흔듦", lambda t, e: {"C": (0.0, (x, 40.0)), "L": (t, A), "손": (0.0, (500.0, 0.0))}, -AMP_X, AMP_X, "swing", hand=[("L", (0.0, -LEND))], same="멈춤에서 멈춤까지 꼬치 둘레로 그냥 돎")]
    return X.Pinch(nip_bodies, paths, plays={"L": [(0, 0.2, 0), (0, -0.2, 0), (0, 0, 0.2), (0, 0, -0.2)], "C": [(0, 5.0, 0), (0, -5.0, 0)]},
                   no_play={"손": "손 자체(몸이 없음)"}, skip={frozenset(("진자", "덮개")): "진자는 덮개의 평평한 앞면 앞 0.8 mm 를 나란히 스침. 앞면에 솟은 것이 없음"})


CAGE_H = 0.5


def cage(cover=True, r=3.75, e=0.3):
    """살창 덮개 안에 손가락이 닿는가: 안 움직이는 것과 진자를 0.5 mm 칸으로 나누고, 다 눌린 가는 손가락 끝(지름 7.5 인 공)의 가운데가 밖에서 이어져 갈 수 있는 자리를 모두 찾음.
    돌려줌 (그 자리에서 반지름 5 손가락에 닿는 바퀴·닻의 칸 수, 덮개 안으로 들어온 가운데의 수, 밖에서 갈 수 있는 자리 수). 덮개는 창과 홈의 폭 전체가 2 e 넓게 뽑힌 것으로. 진자를 가운데와 두 끝에 세워 저마다"""
    lo, n = np.array([-82.0, 0.0, -1.0]), np.array([328, 376, 96])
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
    S, tot = statics(), np.zeros(3, int)
    still = vox([*(S[k] for k in S if k != "덮개"), *([hood_asm(e)] if cover else [])])
    room = shapely.contains_xy(cavity(), XX, YY)[:, :, None] & (zs < ZH0)
    turning = vox([wheel_asm(a) for a in (0.0, 4.0, 8.0)])
    for psi in ((-AMP_X, 0.0, AMP_X) if cover else (0.0,)):
        free = ~fat(still | vox([lever_asm(psi), anchor_asm(psi) ^ mf.Manifold.cube((400, 400, 99)).translate((-200, 0, ZH0))]), r)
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
        mv = turning | vox([anchor_asm(psi)]) & (zs < ZH0)
        tot += np.array([(mv & fat(at, 5.0)).sum(), (at & room).sum(), at.sum()])
    return tuple(int(v) for v in tot)


def openings():
    """덮개의 트인 데를 입체에서 바로 잼: (앞판을 0.5 mm 마다 자른 단면에서 진자 구멍을 뺀 구멍들의 가장 큰 내접원 지름을 가장 좁은 단면에서, 옆벽에서 실이 나오는 홈의 폭, 진자가 구멍을 못 가리는 넓이).
    공이 판을 지나려면 어느 단면에서나 제 지름만 한 원이 구멍에 들어야 함. 진자 구멍은 진자(그 네모 구멍은 함께 도는 네모 기둥이 채움)가 0.8 mm 앞에서 덮음"""
    m, best = hood_asm(), 99.0
    for z in np.arange(ZH0 + 0.05, ZH1, 0.5):
        g = unary_union([outline(), box(-LOW_X, K.BASE_TOP, LOW_X, 20)]).difference(K.D.man_slice(m, float(z)).buffer(0.001))
        best = min(best, max(2 * shapely.maximum_inscribed_circle(q.simplify(0.002), 0.005).length + 0.02 for q in getattr(g, "geoms", [g]) if q.area > 0.5 and not q.contains(Point(0, A[1] - 17.0))))
    side = 0.0
    for z in np.arange(ZB + 0.25, ZH0, 0.5):
        g = K.D.man_slice(m, float(z))
        for x in (-XO + 1.0, XO - 1.0):
            c = LineString([(x, YB + 5), (x, YT - 5)]).difference(g)
            side = max([side, *(q.length for q in getattr(c, "geoms", [c]))]) if z > ARM_Z + 0.4 or x < 0 else side
    bare = max(rot(slot_plan(0.3), 0).difference(rot(lever_plan(), t)).area for t in np.linspace(-AMP_X, AMP_X, 25))
    return best, side, bare


# ═════════════════ 덮개 앞판의 굽힘(공통 판 셈) ═════════════════
PAD_P = 80.0                                          # 닻 발 하나가 앞판을 미는 힘(닻이 버티는 평형에서 나온 값이 이보다 작은지 검사에서 봄)


def face_args():
    """앞판의 윤곽(맨 아래 트인 줄까지 뺌), 창들, 두께, 받침(벽과 한 몸인 자리: 벽 안쪽 선을 앞뒤로만 붙듦)"""
    g = big(outline().difference(slits()[-1]).buffer(-1.5).buffer(1.5, 16))
    holes = slits()[:-1] + [shift(slot_plan(), A)] + [circ(K.FIT_D / 2, c, 48) for c in (A, W, *(K.hole(h) for h in H_B))]
    wall = LineString(cavity().exterior.coords).intersection(g.buffer(-0.2))
    return g, holes, ZH1 - ZH0, [("받침", q) for q in getattr(wall, "geoms", [wall]) if q.length > 1]


def face_poke():
    """살창을 손끝으로 50 N 누를 때"""
    return XP.worst_poke(*face_args(), zone=cavity().buffer(-1.0))


def face_push(k):
    """0 닻의 두 발이 안에서 앞으로 함께 밀 때, 1 오른쪽 발만·왼쪽 발만·진자가 뒤로 밀릴 때를 하나씩 따로"""
    p = [((x, A[1] + y), PAD_P, 2 * PAD[1]) for x, y in PADS]
    return XP.plate_fe(*face_args(), p if k == 0 else [*p, ((0.0, A[1] - LB), X.HOLD, 12.0)], each=k == 1)


# ═════════════════ 부러지지 않는가 ═════════════════
def vm(g, M, T=0.0):
    """단면 g(벽만)의 굽힘 M 과 비틀림 T 를 합친 응력"""
    a = g.buffer(-X.SKIN / 2).area
    return math.hypot(M / X.zmod_worst(X.shell(g)), math.sqrt(3) * T / (2 * a * X.SKIN))


STOP = X.HOLD * LEND                                  # 진자 끝을 옆으로 밀 때 닻을 돌리는 돌림힘
TOOTH = X.HOLD * (R_S + 0.5) / R                      # 되감는 실이나 추를 50 N 으로 당길 때 이 하나가 옆으로 받는 힘
JAM = 1.07                                            # 걸리는 자세를 모두 훑어 나온 가장 큰 힘이 위 두 힘을 합친 것보다 큰 몫(검사에서 봄)


def fe_anchor(k):
    """앞에서 본 닻(평면). 네모 기둥(진자가 끼는 데)을 붙들고: 0 과 3 은 오른쪽(왼쪽) 팔이 멈춤 벽에 닿은 채 진자를 밀 때, 1 과 2 는 이끝에 막힌 D(E) 팔레트를 그대로 누르며 실도 당길 때, 5 와 4 는 이가 떨어져 D(E) 의 잠금면을 치는 힘의 1.5배"""
    hold = [(box(-ST_X / 2, -ST_Y1, ST_X / 2, -ST_Y0 - 3), 1, 1)]
    side = 1 if k in (0, 2, 4) else -1                   # 오른쪽 1, 왼쪽 빼기 1
    if k in (0, 3):
        u = np.array(pol(1.0, ARM_A if side > 0 else -180 - ARM_A))
        n = side * np.array([-u[1], u[0]])
        at, f = 51.0 * u + ARM_W / 2 * n, -STOP / 51.0 * n
    else:
        a = -45.0 - DEP + LAM / 2
        u = np.array(pol(1.0, a if side > 0 else -180 - a))
        t = np.array([-u[1], u[0]]) * side            # 둘레를 따라 팔 쪽으로(이끝이 밀어 올림)
        if k in (4, 5):
            at, f = pol(R + (0.99 if side < 0 else -0.99), (lambda b: b if side > 0 else -180 - b)(-45.0 - DEP + LAM + 1.0)), 1.5 * knock()[0] * side * u
            half = big(anchor_plan().intersection(box(min(26 * side, 99 * side), -99, max(26 * side, 99 * side), 99)))      # 치는 쪽 팔의 바깥 반만 떼어 팔의 자른 끝을 붙듦(팔의 뿌리는 1·2 가 더 센 힘으로 봄)
            hold = [(box(min(25 * side, 29 * side), -99, max(25 * side, 29 * side), 99), 1, 1)]
            return X.plane_fe(half, [("edge", tuple(at), tuple(f), 1.0)], hold, ZW1 - ZW0, near=1.5, cells=2000)
        at, f = R * u, JAM * (STOP / R * t + TOOTH * side * u)      # 이는 D 를 안쪽으로, E 를 바깥쪽으로 밂
    return X.plane_fe(anchor_plan(), [("edge", tuple(at), tuple(f), 1.0)], hold, ZW1 - ZW0, near=1.5, cells=1200)


def fe_wheel(way):
    """바퀴의 살 사이 이 하나: 이끝을 팔레트가 가운데 쪽으로 누르고 옆으로도 밀 때(way 1, 빼기 1)"""
    a = 138.0
    g = wheel_plan().intersection(Polygon([(0, 0), *(pol(120.0, t) for t in np.linspace(a - 53, a + 47, 21))])).difference(circ(37.0))
    ends = [(LineString([pol(38.0, t), pol(50.0, t)]).buffer(2.0), 1, 1) for t in (a + 45, a - 51)]
    wedge = Polygon([(0, 0), *(pol(99.0, t_) for t_ in np.linspace(a - 17, a + 17, 9))])
    g = g.difference(circ(99.0).difference(circ(RIM + 0.3, n=360)).difference(wedge))      # 먼 이들은 떼어 냄(힘을 안 받고, 없으면 테가 조금 더 약함)
    u = np.array(pol(1.0, a))
    t = np.array([-u[1], u[0]])
    f = JAM * (-STOP / R * u + way * TOOTH * t)
    f = 1.5 * knock()[0] * t if way == 2 else f       # 2: 이가 떨어져 칠 때(바퀴가 도는 반대쪽으로 되밀림)
    return X.plane_fe(big(g), [("edge", pol(R, a), tuple(f), 0.9)], ends, ZW1 - ZW0, near=2.0, cells=3000)


def fe_lever():
    """앞에서 본 진자: 끝을 옆으로 밀 때(네모 기둥의 두 옆면이 위아래로 엇갈려 버팀)"""
    lo, hi = ST_Y1 - 2.5, ST_Y0 + 2.5
    q = X.HOLD * (LB - lo) / (lo - hi)
    g = lever_plan().difference(stem_plan(ST_CL))
    w = lambda y: ST_X / 2 - 2.0 * (y - ST_Y0) / (ST_Y1 - ST_Y0) + ST_CL      # noqa: E731
    return X.plane_fe(g, [("edge", (KR, -LB), (X.HOLD, 0.0), 3.0), ("edge", (w(lo), -lo), (-X.HOLD - q, 0.0), 2.0), ("edge", (-w(hi), -hi), (q, 0.0), 2.0)], [], ZL1 - ZL0, near=1.0, cells=3000)


TIP_P = 50.0                                          # 닻이 뒤로 기울 때 팔레트 뿌리께가 받침판을 누르는 힘(평형에서 나온 값이 이보다 작은지 검사에서 봄)


def fe_out(k):
    """닻의 팔이 앞뒤로 휠 때(공통 판 셈): 0 과 2 는 오른쪽(왼쪽) 발이 덮개를 밀 때, 1 과 3 은 오른쪽(왼쪽) 팔레트 끝이 받침판을 누를 때. 네모 기둥 자리를 붙듦"""
    m = (lambda q: q) if k < 2 else (lambda q: affinity.scale(q, -1, 1, origin=(0, 0)))      # 왼쪽 팔은 거울로 뒤집어 같은 자리에서 셈
    g = big(m(anchor_plan()).intersection(box(8, -70, 80, 30)))
    cut = lambda x: LineString([(x, -60), (x, 30)]).intersection(g.buffer(-0.05))      # noqa: E731
    p = (PADS[0], PAD_P, 2 * PAD[1]) if k % 2 == 0 else (pol(R, TIP_A), TIP_P, 3.0)
    return XP.plate_fe(g, [], [(None, ZW1 - ZW0), (rib_plan(24.5, 4.0)[0], ZW1 - ZW0 + RIB_H)], [("고정", cut(9.5)), ("받침", cut(17.0))], [p], ban=[box(0, -70, 11.5, 30)])


def fe_arm():
    """받침판의 팔: 실 기둥의 가장 바깥 끝(실 구멍 토막)을 앞으로 50 N 당길 때(공통 판 셈). 오른쪽 받침 꼬치 여섯과 먼 왼쪽만 붙듦(실 기둥 꼬치와 덮개가 돕는 몫은 안 셈)"""
    g = base_plan().intersection(box(20, 0, 200, 200))
    pegs = [("받침", Point(*K.hole(h))) for h in H_B if K.hole(h)[0] > 0]
    t = [(None, ZB), (rib_arm().intersection(box(ARM_IN + 2.0, 0, 150, 200)), ARM_Z), (circ(LUG_RO - 0.05, LUG, 64).union(guide_plan().buffer(-0.05)), 3 * ZB), (tip_pits()[1], ZB - PIT_Z)]
    return XP.plate_fe(g, [], t, [*pegs, ("받침", LineString([(21, 12), (21, 176)]))], [((GUIDE_B[2] - 1.0, (GUIDE_B[1] + GUIDE_B[3]) / 2), X.HOLD, 2.0)])


def fe_stem(k):
    """닻의 네모 기둥을 옆에서 본 평면. 0 진자를 옆으로 밀 때(가로로 본 모습, 비틀림까지 합침), 1 위아래로 밀 때(옆모습, 통 앞의 둥근 홈), 2 진자를 앞으로 당길 때의 꼬치 구멍 둘레(구멍 벽이 앞뒤로 엇갈려 누름. 기둥 속이 틈 여섯으로 꽉 찼으므로 고른 재료 값)"""
    t, f, top, H = ZW1 - ZW0, ZF1 - ZW0, ZL1 - 0.4 - ZW0, X.HOLD
    a, M = np.linspace(0, math.pi / 2, 10), H * (ZK - ZL1 + 0.4)
    if k == 0:
        w = ST_X / 2
        q = [(w + 5.0 * (1 - math.sin(u)), t + (f - t) * (1 - math.cos(u))) for u in a]
        g = unary_union([box(-40, 0, 40, t), box(-w, 1, w, top), Polygon([(-w - 5, t - 0.5), (w + 5, t - 0.5), *q, *[(-x, y) for x, y in q[::-1]]])]).buffer(0.001).simplify(0.002)
        c = M / (2 * w - 4)
        r = X.plane_fe(g, [("edge", (-w, top - 3), (H, 0.0), 2.0), ("edge", (2 - w, top), (0.0, c), 1.5), ("edge", (w - 2, top), (0.0, -c), 1.5)], [(box(-40, 0, -34, t), 1, 1), (box(34, 0, 40, t), 1, 1)], ST_Y1 - ST_Y0, lim=X.LIM_X, ban=[box(-40, -1, 40, t - 0.1), box(-w - 1, top - 8, w + 1, top + 1)], cells=1000)
        tw = 1.15 * vm(affinity.translate(stem_plan(), 0, -Y_PIN), 0.0, H * (LEND + Y_PIN))      # 비틀림의 몫(둥글린 뿌리에서 모이는 배 1.15)
        s = math.hypot(r["s"], tw)
        return {**r, "s": s, "ok": r["conv"] and s <= X.LIM_X, "text": f"{s:.2f}(비틀림 {tw:.2f} 를 합침. 굽힘 {r['text']})"}
    g = unary_union([box(-ST_Y1, 0, -ST_Y0, top), box(-ST_Y0 - 0.5, 0, BOSS, f)])
    g = g.difference(Polygon([(-ST_Y0 + GR - GR * math.sin(u), f - GR * math.cos(u)) for u in a] + [(-ST_Y0, f + 1), (-5.0, f + 1)]))
    if k == 2:
        g = g.difference(affinity.translate(tear(K.FIT_D / 2), Y_PIN, ZQ - ZW0))
    g = g.buffer(0.001).simplify(0.002)
    if k == 1:
        c = M / (ST_Y1 - ST_Y0 - 3)
        return X.plane_fe(g, [("edge", (-ST_Y1, top - 3), (H, 0.0), 2.0), ("edge", (1.5 - ST_Y1, top), (0.0, c), 1.2), ("edge", (-ST_Y0 - 1.5, top), (0.0, -c), 1.2)], [(box(-26, 0, 8, 3), 1, 1)], lambda x, y: np.where(np.asarray(x) < -ST_Y0, ST_X, 2 * BOSS), lim=X.LIM_X, ban=[box(-26, top - 8, -8, top + 1)], cells=1000)
    z = ZL0 - ZW0
    q = H * (LB + KR + Y_PIN) / (top - z - 1.6)
    r = X.plane_fe(g, [("edge", (-ST_Y0, z + 0.8), (-q, 0.0), 0.8), ("edge", (-ST_Y1, top - 0.8), (q, 0.0), 0.8), ("edge", (Y_PIN, ZQ - ZW0 + 3.0), (0.0, H), 2.0)], [(box(-26, 0, 8, 3), 1, 1)], lambda x, y: np.where(np.asarray(x) < -ST_Y0, ST_X - 0.5 * len(SLITS), 2 * BOSS), lim=X.LIM_X, cells=1000)
    v = r["solid"]
    s, ok = v[-1] + max(v[-1] - v[-2], 0.0), abs(v[-1] - v[-2]) <= 0.05 * v[-1]
    return {**r, "s": s, "conv": ok, "ok": ok and s <= X.LIM_X, "text": f"{s:.2f}(고른 재료 {'·'.join(f'{x:.2f}' for x in v)}, 구멍 벽이 저마다 {q:.0f} 뉴턴" + ("" if ok else ", 값이 안 멈춤") + ")"}


def fe_bar():
    """진자의 네모 구멍 위 살: 앞으로 당길 때 네모 기둥이 구멍의 위아래 벽을 엇갈려 누름"""
    q = X.HOLD * (LB + KR + Y_PIN) / (ZL1 - 0.4 - ZL0 - 1.6)
    g = lever_plan().difference(stem_plan(ST_CL))
    return X.plane_fe(g, [("edge", (0.0, ST_CL - ST_Y0), (0.0, q), ST_X / 2 - 3.5), ("edge", (0.0, -ST_Y1 - ST_CL), (0.0, -q), ST_X / 2 - 4.5)], [], ZL1 - ZL0, near=1.0, cells=2700)


def pad_push():
    """진자 끝을 26방향으로 50 N 밀고 당길 때 (닻의 발 하나가 덮개를 미는, 팔레트 끝 하나가 받침판을 누르는) 가장 큰 힘. 닻이 버티는 자리들의 평형에서 발의 몫이 가장 큰 때(선형 계획)"""
    pts = [((*p, ZF1), -1.0) for p in PADS] + [((x, y, ZF1), -1.0) for x, y in ((0, BOSS), (0, -5.0), (BOSS, 0), (-BOSS, 0))]
    pts += [((x, y, ZW0), 1.0) for x, y in ((0, BOSS), (0, -BOSS), (BOSS, 0), (-BOSS, 0), pol(R, TIP_A), pol(R, -180 - TIP_A), (54, -34), (-54, -34))]
    P = np.array([q for q, _ in pts])
    sg = np.array([v for _, v in pts])
    best, tip = 0.0, 0.0
    for d in X.DIRS:
        F = X.HOLD * np.array(d)
        for x, y in ((-KR, -LB), (0.0, -LB), (KR, -LB), (0.0, -LEND)):
            p = np.array([x, y, ZK])
            need = np.array([-F[2], -(p[1] * F[2] - p[2] * F[1]) - 14.4 * F[1], -(p[2] * F[0] - p[0] * F[2]) + 14.4 * F[0]])      # 앞뒤 힘, 가로축과 세로축 둘레(꼬치는 구멍 가운데 높이에서 옆 힘만 받음)
            Aeq = np.stack([sg, P[:, 1] * sg, -P[:, 0] * sg])
            q = X.lp_min(np.ones(len(P)), Aeq, need) if hasattr(X, "lp_min") else None
            if q is not None and q[0] is not None:
                best, tip = max(best, float(np.max(q[0][:2]))), max(tip, float(np.max(q[0][10:12])))
    return best, tip


def stress_rows():
    H, d = X.HOLD, K.SKEWER_D
    out = []
    st = affinity.translate(stem_plan(), 0, -Y_PIN)
    out.append(("닻의 네모 기둥 뿌리(굽힘과 비틀림)", 1.5 * vm(st, H * (ZK - ZF1), H * (LEND + Y_PIN)), X.LIM_X))
    holed = st.difference(box(-20, -K.FIT_D / 2, 20, K.FIT_D / 2))
    out.append(("네모 기둥의 꼬치 구멍 가장자리", X.KT_HOLE * H * (ZK - ZQ) / X.zmod_worst(X.shell(holed)), X.LIM_X))
    out.append(("네모 기둥의 꼬치 구멍 앞 살(진자를 당길 때)", H * K.FIT_D / 8 / X.slab(ST_X - 2, ZL1 - 0.4 - ZQ - K.FIT_D / math.sqrt(2)), X.LIM_P))
    b = lever_plan().bounds
    sw = (b[2] - b[0]) / 2 - ST_X / 2 - ST_CL
    out.append(("진자의 두 옆 살(앞으로 당길 때, 꼬치 구멍 자리)", 1.5 * H * (LEND + Y_PIN) / (2 * sw * ((ZL1 - ZL0) ** 3 - K.FIT_D ** 3) / 6 / (ZL1 - ZL0)), X.LIM_P))
    out.append(("진자 막대(앞으로 당길 때)", 1.3 * H * (LEND - ST_Y1) / X.slab(ROD_W, ZL1 - ZL0), X.LIM_P))
    out.append(("진자 손잡이 뿌리", X.post_stress(H * (ZK - ZL1), KR), X.LIM_X))
    out.append(("진자 꼬치(진자를 당길 때)", X.skewer(H, ST_X + sw, d, "고르게"), X.LIM_SK))
    out.append(("바퀴 꼬치(실을 당길 때)", X.skewer(H, ZH0 - ZB + 2.0, d, "두 끝"), X.LIM_SK))
    out.append(("바퀴 꼬치(이가 막힌 채 진자를 밀 때)", X.skewer(JAM * math.hypot(STOP / R, TOOTH), ZH0 - ZB + 2.0, d, "두 끝"), X.LIM_SK))
    out.append(("닻 꼬치(팔이 멈춤 벽에 닿은 채 밀 때, 닻의 통이 고르게 누름)", X.skewer(H + STOP / 42.0, ZH0 - ZB + 2.0, d, "고르게"), X.LIM_SK))
    out.append(("감개의 앞 턱(비스듬히 당긴 실이 밀 때, 실 폭의 네 배만 버팀)", 1.5 * 0.2 * H * (R_FL - R_S) / X.slab(4.0, ZF1 - ZG), X.LIM_X))
    f = 2 * H * math.sin(wrap() / 2)
    out.append(("실 기둥의 뿌리", X.post_stress(f * (Z_TH - ZB), LUG_RO, K.FIT_D / 2), X.LIM_X))
    out.append(("실 기둥의 홈", X.post_stress(f * (Z_TH - Z_L[0]), LUG_R, K.FIT_D / 2), X.LIM_X))
    gd = circ(LUG_R, LUG).difference(circ(K.FIT_D / 2, LUG)).union(guide_plan())
    out.append(("실 구멍 토막의 뿌리(토막의 앞 끝을 옆으로 밀 때)", X.KT_ROOT * H * (GUIDE_Z - Z_L[0]) / X.zmod_worst(X.shell(gd)), X.LIM_X))
    out.append(("덮개의 가로 살(위아래로 밀 때)", H * (GX[2][1] - GX[2][0]) / 8 / ((ZH1 - ZH0) * BAR ** 2 / 6), X.LIM_P))
    out.append(("추 통의 실 구멍 위 살", 1.5 * (H / 2) / (2 * (CUP_RO - CUP_RI) * (4.0 - 1.3 * math.sqrt(2))), X.LIM_X))
    return out


def pull():
    """받침 꼬치가 뽑히는 힘"""
    foot = base_plan()
    q = lambda a, x, y: (A[0] + x * math.cos(a * DEG) - y * math.sin(a * DEG), A[1] + x * math.sin(a * DEG) + y * math.cos(a * DEG), ZK)      # noqa: E731
    lev = [q(a, x, y) for a in (-AMP_X, 0, AMP_X) for x, y in ((0, -LEND), (KR, -LB), (-KR, -LB), (0, -LB + KR))]
    return X.anchor_pull(foot, [K.hole(h) for h in (*H_B, H_L)], {"진자 끝": lev, "덮개의 가장자리": [(x, y, ZH1) for x in (-XO, XO) for y in (YB, 94, YT)], "실 기둥": [(LUG[0] + LUG_RO, LUG[1], Z_L[3]), (GUIDE_B[2], GUIDE_B[1], GUIDE_Z)]})


# ═════════════════ 입체로 보는 것 ═════════════════
def finger():
    S = {k: m for k, m in statics().items() if k in ("뒤판", "바닥판", "받침판", "덮개")}
    best = (40.0, "")
    for a in (-AMP_X, 0.0, AMP_X):
        c = pol(LB, -90 + a, A)
        best = min(best, X.finger_gap(c, KR, ZK, {**S, "추 통": cup_asm(CUP_Y)}))
    return best


def over():
    S = {k: m for k, m in statics().items() if k != "바닥판"}
    a = X.overlap(S, movers, [i / 24 for i in range(25)] + [N_TOOTH / 2, N_TOOTH - 0.2])
    b = X.overlap({"바닥판": statics()["바닥판"]}, lambda s: {**movers(s), "받침판": S["받침판"], "덮개": S["덮개"]}, [0.0, 0.25, 0.5, 0.75, N_TOOTH])
    return a, b


def limits():
    """(팔이 멈춤 벽에 닿는 각, 0.4도 더 갔을 때 막힌 부피) 두 쪽"""
    out = []
    for s in (1, -1):
        t = next((float(a) for a in np.arange(AMP - 1.5, AMP_X, 0.05) if X.hit(anchor_asm(s * a), statics()["덮개"]) > 1e-2), 99.0)
        out.append((t, X.hit(anchor_asm(s * (t + 0.4)), statics()["덮개"])))
    return out


def room():
    """닻을 물림을 확인한 각까지 기울였을 때 두 팔 끝과 덮개 벽(받침 꼬치 구멍 곁까지) 사이의 가장 좁은 틈"""
    g = cavity().boundary
    return min(g.distance(shift(rot(anchor_plan(), a), A).intersection(q)) for a in (-AMP_X, 0.0, AMP_X) for q in (box(50, 0, 99, 150), box(-99, 0, -50, 150)))


def stops():
    """안 빠짐: (처음 닿는 거리, 0.4 mm 더 갔을 때 막힌 부피)"""
    S, M = statics(), movers(0.0)
    f = X.first_stop
    return {"바퀴를 앞으로": f(M["바퀴"], [S["덮개"]]), "바퀴를 뒤로": f(M["바퀴"], [S["받침판"]], (0, 0, -1)), "닻을 앞으로": f(M["닻"], [S["덮개"]]), "닻을 뒤로": f(M["닻"], [S["받침판"]], (0, 0, -1)),
            "진자를 앞으로": f(M["진자"], [M["진자 꼬치"]]), "진자를 아래로": f(M["진자"], [M["닻"]], (0, -1, 0)), "덮개를 위로": f(S["덮개"], [S[f"꼬치 {h}"] for h in H_B], (0, 1, 0))}


def wrong():
    """틀리게 끼울 때 막히는 부피"""
    S, M = statics(), movers(0.0)
    zm = ZW0 + ZF1
    flip = lambda m, y: m.translate((0, -y, 0)).rotate((0, 180, 0)).translate((0, y, 0))      # noqa: E731
    lev = lever_make().rotate((0, 0, 180)).translate((A[0], A[1] + 2 * Y_PIN, ZL0))
    hood = S["덮개"].translate((0, -(YB + YT) / 2, 0)).rotate((0, 0, 180)).translate((0, (YB + YT) / 2, 0))
    return {"바퀴를 뒤집어": X.hit(flip(M["바퀴"], W[1]).translate((0, 0, zm)), S["받침판"]) + X.hit(flip(M["바퀴"], W[1]).translate((0, 0, zm)), S["덮개"]),
            "닻을 뒤집어": X.hit(flip(anchor_asm(0.0), A[1]).translate((0, 0, zm)), S["받침판"]), "진자를 거꾸로 세워": X.hit(lev, anchor_asm(0.0)),
            "진자를 앞뒤로 뒤집어": X.hit(flip(lever_asm(0.0), A[1]).translate((0, 0, ZL0 + ZL1)), S["덮개"]), "덮개를 위아래로 뒤집어": sum(X.hit(hood, S[k]) for k in S if k.startswith("꼬치")) + X.hit(hood, anchor_asm(0.0))}


def order():
    """조립 순서대로 끼울 때의 겹침"""
    S, M = statics(), movers(0.0)
    z = (0, 0, 1)
    todo = [("받침판", S["받침판"], z, 40.0)] + [(f"꼬치 {h}", S[f"꼬치 {h}"], z, 40.0) for h in H_B] + [("실 기둥 꼬치", S["실 기둥 꼬치"], z, 30.0)]
    todo += [("바퀴 꼬치", S["바퀴 꼬치"], z, 40.0), ("닻 꼬치", S["닻 꼬치"], z, 40.0), ("바퀴", M["바퀴"], z, 40.0), ("닻", M["닻"], z, 40.0), ("덮개", S["덮개"], z, 60.0)]
    todo += [("진자", M["진자"], z, 40.0), ("진자 꼬치", M["진자 꼬치"], (math.cos(M_PSI * DEG), math.sin(M_PSI * DEG), 0), 60.0), ("추 통", M["추 통"], z, 40.0)]
    return X.assembly([S["뒤판"]], todo)


M_PSI = -AMP                                          # movers(0) 의 닻 각
def seen():
    """원본에서 보이는 것이 살창 사이로 보이는 몫"""
    def bite(k):
        g = pallet(k).intersection(circ(9.0, pol(R, -45 - DEP if k == "E" else -135 + DEP)))      # 일하는 면: 이가 얹히는 끝과 비탈 둘레
        b = g.buffer(-0.2)
        dots = [(x, y) for x in np.arange(b.bounds[0], b.bounds[2], 0.8) for y in np.arange(b.bounds[1], b.bounds[3], 0.8) if b.contains(Point(x, y))]

        def f(s):
            psi, phi = state(s)
            c, n = math.cos(psi * DEG), math.sin(psi * DEG)
            P = [np.array([A[0] + c * x - n * y, A[1] + n * x + c * y, ZW1 + 0.05]) for x, y in dots]
            t0 = 45.0 if k == "E" else 135.0
            for j in range(NT):
                a = (90 + phi + PIT * j) % 360
                if abs(a - t0) < 9:
                    P += [np.array([*pol(r, a, W), ZW1 + 0.05]) for r in np.arange(58.0, R - 0.3, 1.0)]
            return P
        return f

    def teeth_(s):
        return [np.array([*pol(r, 90 + state(s)[1] + PIT * j, W), ZW1 + 0.05]) for j in range(NT) for r in (56.0, 59.0, 62.0, 64.0)]

    def mark(s):
        y = GY - 5 * (BAR + GAP)
        P = [np.array([x, y + d, ZH1 + 0.05]) for x in (XO - 2.6,) for d in (-2.0, 0.0, 2.0)]
        for j in range(0, 360, MARK):
            a = 90 + state(s)[1] + j
            P += [np.array([*pol(r, a + d, W), ZW1 - 0.75]) for r in (47.6, 48.8, 49.9) for d in (-0.6, 0.6)]
        return P

    def rod(s):
        psi = state(s)[0]
        return [np.array([*pol(r, -90 + psi + d, A), ZL1 + 0.05]) for r in (28.0, 31.0, 34.0) for d in (-4, 0, 4)] + [np.array([*pol(LB, -90 + psi, A), ZK + 0.05])]
    al = lambda s: [m for k, m in {**statics(), **movers(s)}.items() if k not in ("뒤판", "바닥판")]      # noqa: E731
    return X.seen({"왼쪽 팔레트 D 가 이를 무는 자리": bite("D"), "오른쪽 팔레트 E 가 이를 무는 자리": bite("E"), "바퀴의 이": teeth_, "바퀴의 표시와 바늘": mark, "흔들리는 진자": rod}, al, [i / 12 for i in range(12)], EYE)


# ═════════════════ 부품·꼬치 표 ═════════════════
PARTS = [
    dict(file="303-base.stl", label="받침판(실이 넘어가는 둥근 기둥과 한 몸)", count=1, make=lambda: clean(flat_make(base_asm())), pose="넓은 면을 바닥에 놓고 둥근 기둥이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="303-hood.stl", label="살창 덮개", count=1, make=hood_make, pose="살창이 있는 앞면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="303-wheel.stl", label="탈진 바퀴(실이 감기는 통과 한 몸)", count=1, make=wheel_make, pose="이가 있는 넓은 면을 바닥에 놓고 통이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="303-anchor.stl", label="닻(팔레트 둘과 네모 기둥이 한 몸)", count=1, make=anchor_make, pose="넓은 면을 바닥에 놓고 네모 기둥이 위로 서게 뽑아요(서포트 없이). 네모 기둥 속의 가는 틈 여섯은 기둥을 튼튼하게 하려고 일부러 낸 것이에요"),
    dict(file="303-lever.stl", label="진자(손잡이와 한 몸)", count=1, make=lever_make, pose="네모 구멍이 있는 넓은 면을 바닥에 놓고 손잡이가 위로 서게 뽑아요(서포트 없이)"),
    dict(file="303-cup.stl", label="추 통", count=1, make=cup_make, pose="막힌 쪽을 바닥에 놓고 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_L, count=1, use="진자 꼬치(진자를 닻의 네모 기둥에 묶어요)", at=["진자 옆 구멍"]),
    dict(len=SK_B, count=len(H_B), use="받침 꼬치(받침판과 덮개를 뒤판에 붙들어요)", at=list(H_B)),
    dict(len=SK_W, count=1, use="바퀴 꼬치(탈진 바퀴가 이 둘레로 돌아요)", at=["받침판 가운데 구멍"]),
    dict(len=SK_A, count=1, use="닻 꼬치(닻이 이 둘레로 흔들려요)", at=["받침판 위쪽 구멍"]),
    dict(len=SK_G, count=1, use="실 기둥 꼬치(실 기둥을 뒤판에 붙들어요)", at=[H_L]),
]
RINGS = {2: 0, 4: 0}
STR1, STR2 = 40, 30                                   # 추의 실, 되감는 실의 길이 cm(매듭 몫까지 넉넉히)
BUY = [("면실(굵기 1 mm 안팎. 미끄러운 나일론 실은 피해요)", f"{STR1} cm 1줄과 {STR2} cm 1줄"), ("추: 100원 동전", f"{COINS}개")]


# ═════════════════ 학생 글 ═════════════════
def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{L} mm {c}개" for L, c in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()
H1, H2 = list(H_B[:6]), list(H_B[6:])

GUIDE = dict(
    principle="추는 바퀴를 시곗바늘이 도는 쪽으로 계속 돌리려고 해요. 그런데 닻이 바퀴의 이를 붙잡고 있어요. 닻에는 팔레트가 두 개 있어요. 팔레트는 이를 막았다가 놓아주는 갈고리예요. "
              "닻이 한쪽으로 기울면 한 팔레트가 이를 놓아주고, 곧 다른 팔레트가 다음 이를 붙잡아요. 그래서 진자가 한 번 갔다 오면 바퀴는 꼭 이 하나만큼만 돌아요. "
              "이렇게 조금씩 놓아주는 장치를 탈진기라고 해요. 왼쪽 팔레트는 바깥 면으로, 오른쪽 팔레트는 안쪽 면으로 이를 막아요. 두 면은 닻의 축을 가운데로 그린 둥근 면이에요. 그래서 이가 잡혀 있을 때 진자가 더 기울어도 바퀴는 뒤로 밀리지 않고 가만히 있어요. 그래서 이름이 정지 탈진기예요. 진자와 닻은 같은 축에서 한 몸으로 흔들려요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 면실은 {STR1} cm 1줄과 {STR2} cm 1줄로 잘라요.",
        f"받침판을 뒤판 앞면에 대요. 둥근 기둥이 오른쪽 위에 오게 해요. {SK_B} mm 꼬치 {len(H1)}개를 받침판 구멍을 지나 {', '.join(H1)} 구멍에 꽂아요. 꼬치 끝이 뒤판 뒷면과 나란해질 때까지 밀어요.",
        f"{SK_B} mm 꼬치 {len(H2)}개를 {', '.join(H2)} 구멍에 똑같이 꽂아요. 둥근 기둥에는 {SK_G} mm 꼬치 1개를 {H_L} 구멍까지 꽂아요.",
        f"탈진 바퀴의 통에는 작은 홈이 두 개 있어요. 실 끝에 매듭을 짓고 홈마다 실을 하나씩 끼워요. 긴 실이 추의 실이에요. 추의 실 끝을 잡고 앞에서 볼 때 시곗바늘이 도는 쪽으로 통에 한 바퀴 반 감아요. 짧은 실은 감지 않아요. 받침판 가운데 구멍에 {SK_W} mm 꼬치 1개를 꽂고 바퀴를 끼워요. 통이 앞을 보게 해요.",
        f"추의 실은 통의 위쪽에서 나와 오른쪽 위의 둥근 기둥에 걸치고, 짧은 실은 왼쪽 위로 빼요. 위쪽 구멍에 {SK_A} mm 꼬치 1개를 꽂고 닻을 끼워요. 네모 기둥이 앞을 보고 두 팔레트가 바퀴의 이에 걸리게 해요.",
        "덮개의 구멍을 꼬치들에 맞춰 끝까지 밀어 끼워요. 두 실이 덮개 양옆의 홈으로 나오게 해요. 덮개가 받침판에 딱 붙으면 잘된 거예요.",
        f"진자의 네모 구멍을 닻의 네모 기둥에 끼워요. 구멍의 좁은 쪽이 아래로 가야 들어가요. 진자 옆 구멍에 {SK_L} mm 꼬치 1개를 끝까지 꽂아요. 진자를 살짝 흔들어 봐요. 가볍게 흔들리면 잘된 거예요.",
        f"추 통에 100원 동전 {COINS}개를 넣어요. 추의 실을 둥근 기둥에 걸치고, 기둥 오른쪽 아래의 작은 구멍에 위에서 아래로 꿰어요. 그다음 추 통의 두 구멍에 꿰어 묶어요. 추 통은 그 구멍 가까이 매달려요. 짧은 실 끝에는 큰 매듭을 지어요.",
        f"진자 손잡이를 잡고 왼쪽과 오른쪽으로 천천히 끝까지 흔들어요. 한 번 갔다 올 때마다 바퀴가 이 하나만큼 시곗바늘이 도는 쪽으로 돌고 추가 {DROP1:.0f} mm쯤 내려가요. 덮개 오른쪽의 세모가 바늘이에요. 바퀴에 판 표시는 이 다섯 개마다 하나씩 있어요. 진자가 다섯 번 갔다 오면 다음 표시가 바늘 앞에 와요. 추가 바닥에 닿으면 진자를 흔들면서 왼쪽 실을 살살 당겨 다시 감아요. 진자를 세게 치지 않아요. 살창 구멍에는 아무것도 넣지 않아요.",
    ],
    ask=["바퀴의 이는 30개예요. 진자가 몇 번 갔다 와야 바퀴가 한 바퀴 돌까요?",
         "이가 잡힌 다음에 진자를 끝까지 더 기울여 보세요. 바퀴가 움직이나요?", "정지 탈진기(289번)와 견주어 보세요. 바퀴가 도는 쪽이 왜 반대일까요? 이가 기운 쪽과 두 팔레트의 막는 면을 살펴보세요."],
    simplify=[
        "진자가 스스로 가지는 않아요. 손으로 흔들어요. 진짜 시계에서는 이가 팔레트를 밀어 주는 힘으로 진자가 계속 흔들려요. 뽑은 플라스틱은 거칠어서, 미는 힘보다 비벼지며 잃는 힘이 더 커요.",
        "모델(책의 기계를 본뜬 3D 설계)에서는 바퀴 뒤의 태엽통이 바퀴를 돌려요. 태엽은 돌돌 감긴 얇은 쇠띠예요. 여기서는 동전을 넣은 추와 실로 돌려요. 왼쪽의 짧은 실은 다시 감을 때 써요.",
        f"바퀴가 시곗바늘이 도는 쪽으로 도는 것, 이 30개, 두 팔레트가 벌어진 각 90도, 왼쪽은 바깥 면이 막고 오른쪽은 안쪽 면이 막는 것, 진자와 닻이 한 축에 있는 것은 모델과 같아요. 정지 탈진기(289번)와는 왼쪽과 오른쪽이 뒤바뀐 꼴이에요. 바퀴와 닻의 거리는 이끝까지 반지름의 {OR_RATIO:.3f}배에서 {CEN / R:.3f}배로 아주 조금 늘렸어요. 팔레트 끝의 비탈은 {OR_LAM:g}도에서 {LAM:g}도로 넓혔어요. 이끝은 둥글게, 팔레트 끝은 조금 얇게 했어요. 뽑을 때 크기가 조금 달라져도 걸리지 않게 하려는 거예요. 이의 뿌리는 부러지지 않게 더 통통하게 했어요.",
        f"모델의 진자는 한쪽으로 4도씩 흔들려요. 여기서는 {AMP:g}도씩 흔들려요. 진자가 가운데 있을 때 팔레트가 이끝보다 {DEP:g}도만큼 깊이 들어가 있게 해서, 이를 놓치지 않게 했어요.",
        "모델의 진자는 길어요. 여기서는 손으로 잡기 좋게 짧게 하고 끝에 손잡이를 달았어요.",
        "바퀴와 닻 앞에 살창 덮개를 씌웠어요. 이와 팔레트 사이에 손가락이 끼이지 않게 하려는 거예요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트로 해요. "
         f"추를 끝까지 감으면 진자를 {N_TOOTH}번쯤 흔들 수 있어요. 바퀴가 안 돌면 꼬치에 바퀴가 잘 도는지 먼저 봐요. 그다음 이끝과 팔레트의 거친 데를 사포로 살살 문질러요. 기름은 바르지 않아요. "
         "추 통을 손으로 세게 당기지 않아요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
def small():
    return dict(knock=knock(), dead=dead_spot(), lift=lift(), ratio={(m, e): drive_ratio(m, e) for m in (0.2, 0.5, 0.77) for e in (0.0, 0.3)}, run={m: self_run(m) for m in (0.2, 0.3, 0.5, 0.77)}, swing=swing_rows(), pad=pad_push(), stress=stress_rows(), pull=pull())


def solid_():
    return dict(room=room(), limits=limits(), stops=stops(), wrong=wrong(), fing=finger(), over=over(), order=order())


JOBS = ["fe_anchor(0)", "fe_anchor(1)", "fe_anchor(2)", "fe_anchor(4)", "fe_anchor(5)", "fe_wheel(2)", "fe_wheel(1)", "fe_wheel(-1)", "fe_lever()", "fe_out(0)", "fe_out(1)", "fe_out(2)", "fe_out(3)", "fe_arm()", "fe_stem(0)", "fe_stem(1)", "fe_stem(2)", "fe_bar()", "face_poke()", "face_push(0)", "face_push(1)", "cage()", "openings()", "small()", "solid_()", "seen()",
        "jam()", "whole_run()", "mesh_run(0.0, 0.0, -1, FAR)", *(f"mesh_run({a}, {b})" for a in (0.0, 0.3, -0.3) for b in (0.0, 0.3, -0.3)), *(f"mesh_run({e}, {e}, 1)" for e in (0.0, 0.3, -0.3)), *X.pinch_jobs("nip()", 2)]


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    J, cpu = X.run_jobs(__file__, JOBS, groups=[*((f"mesh_run({a}, 0.0)", f"mesh_run({a}, 0.3)", f"mesh_run({a}, -0.3)", f"mesh_run({a}, {a}, 1)") for a in (0.0, 0.3, -0.3)), ("jam()", "whole_run()", "mesh_run(0.0, 0.0, -1, FAR)", "fe_arm()"), ("small()", "seen()", "openings()"), ("face_push(0)", "face_push(1)"), ("fe_anchor(0)", "fe_anchor(1)", "fe_anchor(2)", "fe_lever()", "fe_bar()"), ("fe_out(0)", "fe_out(1)", "fe_out(2)", "fe_out(3)"), ("fe_stem(0)", "fe_stem(1)", "fe_stem(2)"), ("fe_wheel(1)", "fe_wheel(-1)", "fe_wheel(2)"), ("fe_anchor(4)", "fe_anchor(5)")])
    s, d = J["small()"], J["solid_()"]
    b = [statics()[k].bounding_box() for k in ("받침판", "덮개")]
    cx = cup_x()
    rows.add("자리: 꼬치가 뒤판 구멍에, 받침판과 추 통이 뒤판 폭 안", all(K.name_of(*K.hole(h)) == h for h in (*H_B, H_L)) and min(q[0] for q in b) >= K.BOARD_X[0] and max(q[3] for q in b) <= K.BOARD_X[1] and cx + CUP_RO < K.BOARD_X[1] and Z_TH - CUP_RO > 1.0,
             f"바퀴 축 높이 {W[1]:g}, 닻 축 높이 {A[1]:.2f}. 받침 꼬치 {'·'.join(H_B)}, 실 기둥 {H_L}. 덮개는 뒤판보다 {b[1][4] - K.BOARD_Y[1]:.1f} mm 위로 나옴. 추 통의 오른쪽 끝 {cx + CUP_RO:.1f}(뒤판 끝 {K.BOARD_X[1]:g}), 추 통과 뒤판 사이 {Z_TH - CUP_RO:.1f} mm")
    E3 = (0.0, 0.3, -0.3)
    allm = [(et, *q) for et in E3 for ep in E3 for q in J[f"mesh_run({et}, {ep})"]]
    bad = [q for q in allm if q[2] or abs(q[3]["adv"] + PIT) > 0.05]
    val = [q[3] for q in allm if not q[2]]
    rows.add("요점: 진자가 한 번 갔다 오면 바퀴가 시계 방향으로 꼭 이 하나(12도)만 감. 걸리거나 풀려 달아나지 않음", not bad, f"이와 팔레트가 둘레로 저마다 따로 0.3 mm 통통하거나 홀쭉할 때까지 섞고, 축 사이가 여덟 쪽으로 {OFF:g} mm 까지 어긋나고(구멍 틈만큼 처진 채) 흔들림이 {AMP - 0.6:.1f}도와 {AMP_X:g}도일 때 모두 {len(allm)}가지를 윤곽끼리 밀어 풂: 시계 방향으로 {min(0 - v['adv'] for v in val):.2f}~{max(0 - v['adv'] for v in val):.2f}도" + (f". 틀린 것 {[(q[0], q[1], q[2]) for q in bad][:4]}" if bad else ""))
    n0 = J["mesh_run(0.0, 0.0)"][0][2]
    rows.add("요점: 잡혀 있는 동안 진자가 더 가도 바퀴가 되튀지 않음(스스로의 한도 0.5도 아래)", max(v["back"] for v in val) < 0.5, f"D 의 바깥 면과 E 의 안쪽 면이 닻 축을 가운데로 한 원호(반지름 {R + PW / 2:g}과 {R - PW / 2:g})라서 그린 대로는 되돌아간 각 {n0['back']:.3f}도, 뽑기 오차와 틈이 가장 나쁘게 겹칠 때 {max(v['back'] for v in val):.3f}도. 되튐 탈진기는 여기서 바퀴가 눈에 띄게 뒤로 밀림")
    B = [(e, *q) for e in E3 for q in J[f"mesh_run({e}, {e}, 1)"]]
    badb = [q for q in B if q[2] or abs(q[3]["adv"] - PIT) > 0.05]
    rows.add("되감기: 진자를 흔들며 되감는 실을 당기면 한 번에 이 하나씩 거꾸로 돎", not badb, f"둘 다 통통하거나 홀쭉한 {len(B)}가지에서 " + ("모두 12도씩 되돌아감" if not badb else f"틀린 것 {[(q[0], q[1], q[2]) for q in badb][:4]}"))
    far, whole = J["mesh_run(0.0, 0.0, -1, FAR)"], J["whole_run()"]
    badf = [q[:2] for q in (*far, *whole) if q[1] or abs(q[2]["adv"] + PIT) > 0.05 or q[2]["back"] > 0.5]
    rows.add("물림의 여유: 축 사이가 뽑기 오차 0.3 의 4배 넘게 틀려도, 닻의 팔까지 넣어 끝까지 흔들어도 이 하나씩", not badf, f"그린 대로의 이와 팔레트에서 축이 여덟 쪽으로 {FAR:g} mm 어긋난 {len(far)}가지, 바퀴의 테와 닻의 팔, 둥글린 뿌리까지 넣은 온 윤곽으로 {AMP_X:g}도까지 흔든 {len(whole)}가지" + (f". 틀린 것 {badf[:4]}" if badf else ""))
    (jf, jw), jn = J["jam()"]
    rows.add("팔레트가 이에 막히는 자세를 모두 찾아 가장 큰 힘으로 셈", jn > 100 and jf <= JAM * math.hypot(STOP / R, TOOTH), f"바퀴를 0.25도마다 세워 두고 진자를 끝까지 흔들어 찾은 막힌 자세 {jn}가지(이와 팔레트가 0.3 통통하거나 홀쭉할 때까지). 진자 끝과 실의 50 뉴턴이 지레로 전해져 닿는 자리에 걸리는 가장 큰 힘 {jf:.1f} 뉴턴({jw}), 응력 셈에 쓴 힘 {JAM * math.hypot(STOP / R, TOOTH):.1f} 뉴턴")
    kn, dm = s["knock"], max(v["drop"] for v in val)
    rows.add("이가 떨어져 팔레트를 치는 힘을 굳은 쪽으로 잡음", dm < DROP_MAX, f"한 번에 툭 떨어지는 각은 섞은 {len(allm)}가지에서 많아야 {dm:.1f}도이고 {DROP_MAX:g}도로 셈. 추가 한 일이 모두 휨으로 갈 때 이와 팔레트만 휘면(굳기 1 mm 에 {kn[2]:.0f} 뉴턴) {kn[0]:.1f} 뉴턴, 닻 팔과 꼬치까지 휘어 네 배 무르면 {kn[1]:.1f} 뉴턴. 응력 셈에는 굳은 쪽의 1.5배를 씀")
    rt = s["ratio"]
    rows.add("추가 바퀴를 돌리는 힘이 막는 마찰의 5배(마찰 0.5), 1.1배(0.77) 이상", all(rt[0.5, e] >= 5.0 and rt[0.77, e] >= 1.1 for e in (0.0, 0.3)), f"추 {weight() / G9:.0f} g(동전 {COINS}개), 실이 기둥에 {math.degrees(wrap()):.0f}도 감겨 미끄러지며 잃는 힘까지 셈: " + ", ".join(f"마찰 {m:g} 에서 {rt[m, 0.0]:.1f}배(감개가 0.3 작고 구멍이 0.3 클 때 {rt[m, 0.3]:.1f}배)" for m in (0.2, 0.5, 0.77)))
    rows.add("잡힌 이에서 비벼지는 힘이 바퀴를 못 돌림", s["dead"] * 0.77 < 0.2, f"닿는 자리에서 마찰이 바퀴를 돌리는 팔은 누르는 힘의 팔의 {s['dead']:.3f}배뿐. 마찰 0.77 이어도 {100 * 0.77 * s['dead']:.0f}퍼센트")
    ru = s["run"]
    rows.add("진자가 스스로 가지 않고 손으로 흔드는 까닭(판가름)", ru[0.5][0] < ru[0.5][1], "이가 충격면을 밀어 진자에 주는 일과 잠금면에서 비벼지며 잃는 일(바퀴의 돌림힘이 1도 돌 때를 1로, 가장 작게 흔들릴 때): " + ", ".join(f"마찰 {m:g} 에서 {v[0]:.2f} 대 {v[1]:.2f}" for m, v in ru.items()) + ". 뽑은 플라스틱의 마찰 0.2~0.77 가운데 멈추는 데가 있으므로 스스로 가는 것으로 만들지 않음")
    up = s["lift"]
    e = (weight() + COIN_G * G9) * up
    rows.add(f"떨어지는 추가 손가락을 치는 힘 {X.PINCH_LIM:.1f} 뉴턴 아래, 바닥까지 이 {N_TOOTH}개", math.sqrt(20.0 * e) < X.PINCH_LIM and N_TOOTH >= 15, f"동전을 하나 더 넣은 추({weight() / G9 + COIN_G:.0f} g)를 되감는 실로 끝까지 올렸다가(추 통의 위 테두리가 실 구멍 토막에 걸릴 때까지. 통을 여러 쪽으로 기울여 보며 입체로 찾은 가장 높은 자리. 실이 토막의 구멍을 지나므로 추 통이 기둥을 타고 넘지 못함) 실이 끊어져 바닥까지 무게 중심이 {up:.1f} mm 떨어질 때의 에너지 {e:.1f} 밀리줄, 살이 1 mm 에 10 뉴턴으로 눌릴 때 {math.sqrt(20.0 * e):.1f} 뉴턴. 이 하나에 {DROP1:.2f} mm 내려감")
    lk, nd = s["swing"]
    rows.add(*X.lock_row(lk))
    rows.add(*X.hand_row(nd))
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 2)]))
    c, (o1, o2, o3) = J["cage()"], J["openings()"]
    rows.add("바퀴·닻·팔레트에는 손가락이 아예 안 닿음(살창 덮개 속)", c[0] == 0 and c[1] == 0 and c[2] > 0 and max(o1, o2) + 0.6 < 7.5 and o3 < 0.01,
             f"입체에서 바로 잰 살창 구멍의 내접원(가장 좁은 단면에서 가장 큰 구멍) {o1:.2f} mm, 실이 나오는 홈의 길이 {o2:.2f} mm 라 0.6 넓게 뽑혀도 7.5 아래. 진자 구멍은 흔들리는 내내 진자가 0.8 mm 앞에서 덮음(안 덮인 넓이 {o3:.2f}). 창과 홈의 폭 전체가 0.6 넓게 뽑힌 덮개를 넣고, 0.5 mm 칸으로 다 눌린 가는 손가락(지름 7.5)이 밖에서 이어져 갈 수 있는 자리 {c[2]}칸 가운데 덮개 안 {c[1]}칸, 거기서 닿는 바퀴와 닻 {c[0]}칸(진자가 가운데와 두 끝에 있을 때). 끼임 셈에서 이와 팔레트는 이 까닭으로 뺌")
    fe = [("닻의 팔(멈춤 벽에 닿은 채. 두 팔이 거울 꼴이라 오른쪽만)", J["fe_anchor(0)"]), ("왼쪽 팔레트 D", J["fe_anchor(1)"]), ("오른쪽 팔레트 E", J["fe_anchor(2)"]), ("바퀴의 이(실이 당기는 쪽)", J["fe_wheel(-1)"]), ("바퀴의 이(반대쪽)", J["fe_wheel(1)"]), ("이가 떨어져 칠 때의 바퀴 이(1.5배)", J["fe_wheel(2)"]), ("이가 떨어져 칠 때의 왼쪽 팔레트 D(1.5배)", J["fe_anchor(5)"]), ("이가 떨어져 칠 때의 오른쪽 팔레트 E(1.5배)", J["fe_anchor(4)"]), ("진자의 네모 구멍 둘레", J["fe_lever()"]), ("진자의 네모 구멍 위 살(앞으로 당길 때)", J["fe_bar()"]),
          *((f"닻의 {n} 팔이 앞뒤로 휠 때({w_})", J[f"fe_out({k})"]) for k, n, w_ in ((0, "오른쪽", "발이 덮개를 밀 때"), (2, "왼쪽", "발이 덮개를 밀 때"), (1, "오른쪽", "팔레트 끝이 받침판을 누를 때"), (3, "왼쪽", "팔레트 끝이 받침판을 누를 때"))), ("네모 기둥 뿌리(진자를 옆으로 밀 때)", J["fe_stem(0)"]), ("네모 기둥 뿌리(위아래로 밀 때)", J["fe_stem(1)"]), ("네모 기둥의 꼬치 구멍 둘레(앞으로 당길 때)", J["fe_stem(2)"]), ("받침판의 팔(실 기둥을 앞으로 당길 때)", J["fe_arm()"]),
          ("덮개의 살창을 손끝으로 누를 때", J["face_poke()"]), ("덮개를 닻의 두 발이 안에서 밀 때", J["face_push(0)"]), ("덮개를 한 발만 밀 때와 진자가 뒤로 누를 때 가운데 큰 것", J["face_push(1)"])]
    rows.stress([*s["stress"], *fe], note=f"진자 끝을 26방향으로 밀고 당길 때, 팔레트가 이끝에 막혀 지레로 받는 힘 {JAM * STOP / R:.0f} 뉴턴, 추나 되감는 실을 50 뉴턴으로 당겨 이가 옆으로 받는 힘 {JAM * TOOTH:.0f} 뉴턴. 덮개 속 부품도 손이 닿는 진자와 실의 50 뉴턴이 지레 비로 전해진 힘 그대로 셈. 닻 발 하나가 덮개를 미는 힘은 많아야 {s['pad'][0]:.0f} 뉴턴이고 {PAD_P:g} 으로 셈")
    rows.add("닻 발과 팔레트 끝이 덮개와 받침판을 미는 힘을 넉넉히 잡음", 0 < s["pad"][0] <= PAD_P and 0 < s["pad"][1] <= TIP_P, f"평형에서 나온 가장 큰 값과 셈에 쓴 값: 발 {s['pad'][0]:.1f} 과 {PAD_P:g}, 팔레트 끝 {s['pad'][1]:.1f} 과 {TIP_P:g} 뉴턴")
    rows.pegs(s["pull"], len(H_B) + 1)
    (v1, w1, n1), (v2, w2, n2) = d["over"]
    rows.add("실제 입체끼리 겹침 0", max(v1, v2) <= X.TOL_V, f"한 왕복의 {n1}자세와 바닥판까지 넣은 {n2}자세, 모든 짝에서 겹침 최대 {max(v1, v2):.4f} 세제곱 mm")
    lm = d["limits"]
    rows.add("진자가 멈춤 벽에서 멈춤: 이를 놓아주는 각보다 크고, 물림을 확인한 각보다 작음", all(DEP + 1.0 < a < AMP_X - 1.0 and v > 5 for a, v in lm), "왼쪽과 오른쪽 " + ", ".join(f"{a:.1f}도(0.4도 더 가면 {v:.0f} 세제곱 mm 막힘)" for a, v in lm) + f". 이를 놓아주는 각 {DEP:g}도쯤, 물림은 {AMP_X:g}도까지 확인")
    sp = d["stops"]
    rows.add("안 빠짐: 모양이 막음(입체를 0.05 mm 씩 움직여 봄)", all(v[1] > 0.3 and v[0] < 2.0 for v in sp.values()), "처음 닿는 거리와 0.4 mm 더 갔을 때 막힌 부피: " + ", ".join(f"{k} {p:.2f} mm·{w_:.1f} 세제곱 mm" for k, (p, w_) in sp.items()))
    wr = d["wrong"]
    rows.add("틀린 방향으로는 못 끼움(1 세제곱 mm 넘게 막힘)", min(wr.values()) > 1.0, ", ".join(f"{k} {v:.0f}" for k, v in wr.items()) + " 세제곱 mm")
    fd, fw = d["fing"]
    rows.add("손잡이: 앞 끝 60 mm 이내, 쥔 손가락이 다른 것과 13.2 mm 이상", fd >= 13.2 and ZK <= 60, f"지름 {2 * KR:g}, 뒤판 앞 {ZK:g} mm. 손가락(지름 16, 끝 15 mm)에서 가장 가까운 것 {fw} {fd:.1f} mm")
    X.seen_row(rows, J["seen()"])
    w = max(v for _, v in d["order"])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", w <= X.TOL_V, f"{len(d['order'])}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {w:.4f} 세제곱 mm")
    rows.add("스치는 짝의 옆 틈: 두 부품이 둘레로 0.3 씩 크게 뽑혀도 남음(0.6 넘음)", min(CL_W, d["room"], ZL0 - ZH1) > 0.6, f"바퀴와 덮개 벽 {CL_W:g}, 닻의 팔 끝과 덮개 벽 {d['room']:.2f}(멈춤 벽은 일부러 닿음), 진자와 덮개 앞면 {ZL0 - ZH1:.1f} mm. 바퀴와 닻은 앞뒤로 {ZW0 - ZB:g} mm 씩 놂")
    X.print_rows(rows, PARTS)
    rows.add("꼬치 길이 5 mm 단위·15 이상, 앞 끝이 뒤판 앞 60 mm 이내", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_B - K.BOARD_T <= ZH1 and SK_W <= ZH1 + 0.5 and SK_W > ZH0 + 5 and RINGS == {2: 0, 4: 0},
             f"{CUT_TXT}. 받침 꼬치는 뒤판·받침판·덮개를 함께 꿰고 덮개 앞면보다 {ZH1 - SK_B + K.BOARD_T:.1f} mm 안쪽에서 끝남. 바퀴와 닻의 꼬치는 받침판과 덮개가 양쪽에서 붙듦. 멈춤 고리는 쓰지 않음")
    cut = sorted((int(p), int(c_)) for p, c_ in re.findall(r"(\d+) mm (\d+)개", T[0]))
    used = [(int(p), int(c_)) for t_ in T[1:] for p, c_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_)]
    tally = sorted((L_, sum(c_ for p, c_ in used if p == L_)) for L_ in {p for p, _ in used})
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [c_["use"] for c_ in SKEWERS] + [x for q in BUY for x in q]
    wrong_ = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    holes = [h for t_ in T[1:] for h in re.findall(r"\b[A-U]\d+\b", t_)]
    want = {}
    for c_ in SKEWERS:
        want[c_["len"]] = want.get(c_["len"], 0) + c_["count"]
    ok = not wrong_ and all(c_["count"] == len(c_["at"]) for c_ in SKEWERS) and cut == tally == sorted(want.items()) and 5 <= len(T) <= 9 and holes == [*H_B, H_L]
    rows.add("학생 글: 기호·어려운 말 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {wrong_} {cut} {tally} {holes}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
SKC = ("#c8a165", "#6b4f2a")
PAL = {"받침판": ("#fde3c4", "#b45309"), "덮개": ("#e2e8f0", "#475569"), "바퀴": ("#fb923c", "#9a3412"), "닻": ("#93c5fd", "#1e40af"), "진자": ("#86efac", "#15803d"), "추 통": ("#fde047", "#854d0e")}
RGB = {"뒤판": (232, 211, 176), "받침판": (240, 190, 130), "덮개": (205, 210, 218), "바퀴": (250, 140, 60), "닻": (110, 165, 245), "진자": (110, 205, 120), "추 통": (250, 225, 70)}


def flat(m):
    return K.D.man_plan(m).buffer(0.02).buffer(-0.02).simplify(0.03)


def threads(y):
    """앞에서 본 두 실의 길(추 통 바닥의 높이 y)"""
    p, q = thread_dir()
    a0, a1 = math.atan2(q[1] - LUG[1], q[0] - LUG[0]), 0.0
    arc = [(LUG[0] + LUG_R * math.cos(a), LUG[1] + LUG_R * math.sin(a)) for a in np.linspace(a0, a1, 12)]
    x, t = cup_x(), y + CUP_H - 4.0
    one = LineString([tuple(p), tuple(q), *arc, (x, t + LOOP), (x - CUP_RI, t), (x + CUP_RI, t), (x, t + LOOP)])
    m = lambda v: (-v[0], v[1])                                               # noqa: E731
    e = p + (q - p) * (XO + 3.0 - p[0]) / (q[0] - p[0])
    two = LineString([m(p), m(e), (-XO - 7.0, e[1] - 8), (-XO - 8.0, e[1] - 30)])
    return one, two


def front(s):
    d = {**statics(), **movers(s)}
    ks = ["받침판", "실 기둥 꼬치", "바퀴 꼬치", "닻 꼬치", "바퀴", "닻", *(f"꼬치 {h}" for h in H_B), "추 통", "덮개", "진자", "진자 꼬치"]
    return {k: (flat(d[k]), PAL.get(k, SKC)) for k in ks}


def iso(f, names, s, x0, y0, sc, az, el, mid=(10.0, 95.0, 15.0)):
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


def swing_graph(f, x0, y0, w, h, psi, phi):
    """닻 각과 바퀴 각을 시간 차례로 위아래 두 칸에(glm 이 쓴 것을 줄임)"""
    n, pad, lm = len(psi), 10, 34
    h1, h2 = 0.40 * h, 0.52 * h
    y2, dx = y0 + h1 + 0.08 * h, (w - lm - 2 * pad) / (n - 1)
    for y, q, tx in ((y0, h1, "닻이 기운 각(도)"), (y2, h2, "바퀴가 시계 방향으로 돈 각(도)")):
        f.raw(f'<rect x="{x0}" y="{y:.1f}" width="{w}" height="{q:.1f}" fill="#fff" stroke="#94a3b8"/>')
        f.text(x0 + w / 2, y - 4, tx, "s", "middle", px=True)

    def curve(vals, y, q, lo, hi, marks, color):
        at = lambda v: y + pad + (hi - v) * (q - 2 * pad) / (hi - lo)         # noqa: E731
        for v in marks:
            f.raw(f'<line x1="{x0 + lm}" y1="{at(v):.1f}" x2="{x0 + w - pad}" y2="{at(v):.1f}" stroke="#cbd5e1"/>')
            f.text(x0 + lm - 4, at(v) + 4, str(v).replace("-", "빼기 ") if v >= 0 else "", "s", "end", px=True)
        pts = " ".join(f"{x0 + lm + i * dx:.1f},{at(v):.1f}" for i, v in enumerate(vals))
        f.raw(f'<polyline points="{pts}" fill="none" stroke="{color}" stroke-width="2.5"/>')
    curve(psi, y0, h1, -7, 7, (0,), "#15803d")
    curve(phi, y2, h2, 0, 24, (0, 6, 12, 18, 24), "#b45309")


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
    f.text(20, 48, "추(노랑)가 바퀴(주황)를 시계 방향으로 돌리려 하고, 닻(파랑)이 이를 하나씩 놓아줘요. 진자(초록)를 손으로 흔들어요", "s", "start", px=True)
    f.at(400, 690, 3.25)
    board(f)
    S = 0.12
    for k, (g, c) in front(S).items():
        f.path(g, *c, 0.9, 0.55 if k == "덮개" else 0.6 if k == "진자" else 0.95)
    f.path(Polygon(needle()), "#dc2626", "#7f1d1d", 0.6)
    for t in threads(CUP_Y - DROP1 * S):
        f.path(t.buffer(0.5), "#1f2937", "#1f2937", 0.4)
    f.label(LUG[0], LUG[1] + 4.0, 112, 168, "둥근 기둥", "start")
    f.label(cup_x(), CUP_Y + 8, 118, 40, "추 통(동전)", "start")
    f.label(46.0, 122.5, 112, 186, "오른쪽 팔레트(E)", "start")
    f.label(-46.0, 122.5, -112, 186, "왼쪽 팔레트(D)", "start")
    f.label(35.0, 155.0, 40, 192, "닻", "start")
    f.label(8.0, A[1] - LB, 118, 140, "진자 손잡이", "start")
    f.label(-XO - 7.8, 97.0, -112, -10, "되감는 실", "start")
    f.label(needle()[0][0] + 3.0, needle()[0][1], 118, 66, "바늘", "start")
    f.label(-50.0, 45.0, -62, -10, "탈진 바퀴", "start")
    f.label(70.0, 30.0, 118, 14, "살창 덮개", "start")
    f.text(1130, 74, "덮개를 떼고 본 모습", "t", "middle", px=True)
    for ks in (("받침판",), ("바퀴 꼬치", "닻 꼬치", "바퀴"), ("닻",), ("진자", "진자 꼬치", "추 통")):
        iso(f, ks, S, 1140, 300, 2.3, 24, 16)
    p, q = beat()
    p2, q2 = [float(v) for v in p[::3]] + [float(v) for v in p[::3]], [0.0 - float(v) for v in q[::3]] + [PIT - float(v) for v in q[::3]]
    f.text(1130, 545, "진자가 두 번 갔다 올 때", "t", "middle", px=True)
    swing_graph(f, 930, 575, 400, 220, p2, [v - q2[0] for v in q2])
    K.notes(f, 830, ["● 바퀴의 선이 납작한 동안에는 진자가 더 기울어도 바퀴가 가만히 있어요.", "● 선이 올라가는 때가 이를 놓아주는 때예요."], x=880)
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
            g.text(cx, cy + hh * s + 46 + 15 * i, tx, "s", "middle", px=True)
    at = {"base": (225, 300, 2.3), "hood": (640, 300, 2.3), "wheel": (1010, 250, 2.3), "anchor": (1240, 520, 2.0), "lever": (900, 620, 2.6), "cup": (1080, 640, 2.6)}
    more = {"base": [f"판 두께 {ZB:g}. 둥근 기둥에 실이 지나는 홈과 작은 구멍이 있어요"], "hood": [f"살 사이 {GAP:g}라서 손가락이 안 들어가요. 앞판 두께 {ZH1 - ZH0:g}"], "wheel": [f"이 {NT}개, 이끝까지 반지름 {R:g}, 두께 {ZW1 - ZW0:g}"], "anchor": ["두 팔레트가 벌어진 각 90도"], "lever": [f"손잡이 지름 {2 * KR:g}"], "cup": [f"안지름 {2 * CUP_RI:g}"]}
    for p in PARTS:
        k = p["file"][4:-4]
        show(p["make"](), *at[k], p["label"].split("(")[0], more[k])
    K.notes(g, 800, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS) + ".   사 올 것: " + ", ".join(f"{a.split('(')[0].split('.')[0]} {n}" for a, n in BUY)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    q, T = front(0.0), GUIDE["steps"]
    only = lambda *ks: [q[k][0] for k in ks]                                  # noqa: E731
    base, whl, anc, hood, lev, cup = only("받침판"), only("바퀴", "바퀴 꼬치"), only("닻", "닻 꼬치"), only("덮개"), only("진자", "진자 꼬치"), only("추 통")
    t1, t2 = (t.buffer(0.6) for t in threads(CUP_Y))
    side = [("뒤판", K.BOARD_T, "board"), ("받침판", ZB, "new")]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=base, sk=H1, stack=side, stack_title="받침 꼬치 옆모습"),
        dict(cap=T[2], old=base, sk=[*H2, H_L], sk_old=H1),
        dict(cap=T[3], new=[*whl, t2], old=base, sk_old=[*H_B, H_L]),
        dict(cap=T[4], new=[*anc, t1], old=base + whl, sk_old=[*H_B, H_L]),
        dict(cap=T[5], new=hood, old=base + whl + anc, sk_old=[*H_B, H_L]),
        dict(cap=T[6], new=lev, old=base + whl + anc + hood, sk_old=[*H_B, H_L], arrows=[(A[0] + 52, A[1] - 17, A[0] + 28, A[1] - 17)]),
        dict(cap=T[7], new=[*cup, t1, t2], old=base + whl + anc + hood + lev, sk_old=[*H_B, H_L]),
        dict(cap=T[8], new=[t1, t2], old=base + whl + anc + hood + lev + cup, sk_old=[*H_B, H_L], arrows=[(-14, A[1] - LB - 16, 14, A[1] - LB - 16), (cup_x() + 6, 70, cup_x() + 6, 45)]),
    ]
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
        dict(text=T[1], add=[pr("base", st["받침판"]), *(s_(SK_B, h, st[f"꼬치 {h}"]) for h in H1)]),
        dict(text=T[2], add=[*(s_(SK_B, h, st[f"꼬치 {h}"]) for h in H2), s_(SK_G, H_L, st["실 기둥 꼬치"])]),
        dict(text=T[3], add=[s_(SK_W, "받침판 가운데 구멍", st["바퀴 꼬치"]), pr("wheel", mv["바퀴"])]),
        dict(text=T[4], add=[s_(SK_A, "받침판 위쪽 구멍", st["닻 꼬치"]), pr("anchor", mv["닻"])]),
        dict(text=T[5], add=[pr("hood", st["덮개"])]),
        dict(text=T[6], add=[pr("lever", mv["진자"]), s_(SK_L, "진자 옆 구멍", mv["진자 꼬치"])]),
        dict(text=T[7], add=[pr("cup", mv["추 통"])]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
