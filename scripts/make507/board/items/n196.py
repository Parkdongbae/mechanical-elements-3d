# 196 흔들리는 팔의 기어 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m196.ts, 키트 kit/k196.ts, 설계표 docs/mm507-sheets/196.md.
# 원문: 피니언 B 는 고정된 축을 중심으로 돌고, 바퀴 A 를 단 팔에 불규칙한 진동 운동을 준다.
#
# 원본(k196.ts) 값에 모두 같은 배율 SC(1 단위 = 56 mm)를 곱해 씀: 피니언 12이, 바퀴 30이, 땅콩꼴 피치 곡선의 네 원호, 팔 길이, 두 축 사이가 모두 같은 비율. 동력은 피니언(한 방향), 팔은 왕복.
# 원본과 다르게 한 것(까닭은 GUIDE.simplify)
#   1) 안내 홈: 피니언 축의 꼬치가 바퀴 뒷판의 홈을 따라감. 원본은 바퀴가 무게로 얹혀 있음. 마찰 0 에서도 무게만으로는 한 주기의 8퍼센트, 테를 1 N 으로 막으면 절반 넘는 자리에서 이가 떨어지려 함(홈이 당기는 힘의 부호로 확인).
#   2) 이 모양: 피니언 이는 피치원 바깥에만, 바퀴 이는 피치선 안쪽에만. 물림점에 다가오며 닿는 이가 0.05마디만 있어도 마찰 0.5 에서 잠김(확인).
#   3) 앞틀: 피니언 축을 앞에서 받침(바퀴 뒷판이 앞뒤를 가르므로 뒤판에서 축을 못 냄).
#   4) 팔은 바퀴 뒤로 지남(원본은 앞). 바퀴 앞이 비어 손가락이 낄 자리가 없고 맞물림이 다 보임. 바퀴는 팔 끝 핀을 가로지른 꼬치가 막음.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0).
import io
import itertools
import math
import os
import pickle
import re
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, MultiPoint, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402

NO = 196
NAME = "흔들리는 팔의 기어"
MODEL = "m196"
DEG = math.pi / 180
TAU = 2 * math.pi
SK_R = K.SKEWER_D / 2

# ═════════════════ 원본 값(k196.ts) ═════════════════
ZP, ZW, M_PITCH = 12, 30, 0.13
M_P, M_B, M_LP = (0.75, 1.95), (-0.81, 1.29), 1.68
M_R1, M_C2, M_R2, M_RT, M_RB = 0.4, (0.76, 0.14), 0.35, 0.4, 0.7      # 땅콩꼴: 두 볼록한 원호와 두 오목한 원호
SC = 56.0
H_P = "R8"
P = np.array(K.hole(H_P))                         # 팔의 축
B = P - SC * np.array([M_P[0] - M_B[0], M_P[1] - M_B[1]])      # 피니언 축(뒤판 구멍을 안 씀)
RP = ZP * M_PITCH / TAU * SC                      # 피니언 피치 반지름
M = 2 * RP / ZP
LP = M_LP * SC                                    # 팔 길이
L_C = ZW * M_PITCH * SC                           # 피치 곡선 둘레

# ═════════════════ 이 ═════════════════
PA = 30 * DEG
RB = RP * math.cos(PA)
S_P = 0.7 * math.pi * M                          # 피치원에서 피니언 이 두께
PB = math.pi * M * math.cos(PA)                    # 이 한 마디(닿는 줄을 따라). 다음 이가 닿을 때까지는 이 끝 모서리가 밀므로 잠김은 여기까지 봄
TIP_W = 0.82                                      # 피니언 이 끝의 두께(노즐 두 줄)


def _tip_radius():
    """피니언 이 끝이 TIP_W 두께가 되는 반지름"""
    inv, lo, hi = (lambda a: math.tan(a) - a), RP, RP + 2 * M
    for _ in range(50):
        r = (lo + hi) / 2
        lo, hi = (r, hi) if 2 * r * (S_P / 2 / RP + inv(PA) - inv(math.acos(RB / r))) > TIP_W else (lo, r)
    return lo


RA = _tip_radius()
X_C = math.sqrt(RA ** 2 - RB ** 2) - RB * math.tan(PA)      # 물림점에서 이가 닿는 가장 먼 곳까지
RF = RP - 0.5
CLR_T = 0.15

# ═════════════════ 앞뒤(z) ═════════════════
T0, A0, A1 = 0.4, 0.4, 5.9                         # 팔: 뒤끝(통과 핀도), 판
W0, W1, W2, W3 = 6.2, 10.9, 12.7, 19.0           # 바퀴: 뒷면, 홈 바닥, 홈 벽 앞면(이의 뒤), 이 앞면
SKIRT = 1.0                                       # 바퀴 이의 밑동 비탈
WH = W3                                           # 바퀴 가운데 앞면(팔 끝 꼬치가 여기를 막음)
PIN0 = 11.45                                      # 피니언 꼬치 뒤끝
G0, G1 = 13.85, 17.8                              # 피니언 이
ZB_A, ZB_P = 7.5, 6.0                             # 바퀴 구멍과 팔 통 구멍은 이보다 앞에서만 닿음(뒤쪽을 넓힘): 두 힘이 거의 같은 높이를 지나 바퀴와 팔이 덜 기욺
F0, F2 = 19.35, 27.0                              # 앞틀 뒷면, 앞면
HUB_Z = F0 - 0.55                                 # 팔 통 앞끝
B1 = F2 - 2.1                                     # 굴대 턱이 도는 방의 천장(앞은 굴대 구멍)
COL1 = B1 - 0.3                                   # 굴대 턱 앞면
D0 = F2 + 0.3                                     # 크랭크 뒷면
D_ARM = D0 + 3.7                                  # 크랭크 팔 앞면
SK_BACK = -8.0
SK_PEG, SK_COT, SK_PIN, SK_TIP = 35, 25, 15, 15
TIP = 55.4                                        # 손잡이 앞끝(끝 15 mm 를 쥔 손가락이 앞틀과 팔 끝 핀에서 13.2 mm 넘게 떨어짐)


# ═════════════════ 치수 ═════════════════
PIN_CLR = 0.10                                    # 피니언 꼬치 ↔ 안내 홈(한쪽)
WALL = 4.0                                        # 홈 바깥벽
FO = K.FIT_D / 2 - 0.075 + PIN_CLR + WALL         # 피니언 축이 지나는 길에서 바퀴 테까지
PIN_A, CLR_A = 5.2, 0.15                          # 팔 끝 핀, 바퀴 구멍 틈(한쪽)
POST_R, CLR_P, HUB_R = 5.5, 0.15, 8.2             # 앞틀의 축 기둥, 팔 통 구멍 틈, 팔 통 바깥
RIM_MIN = 42.3                                    # 바퀴 축에서 테까지의 가장 짧은 거리보다 조금 작게(check 가 확인)
DISC_R = 38.0                                     # 팔 끝 둥근 판: 바퀴를 뒤에서 받침(늘 바퀴 판 뒤에 숨음)
SH_R, SH_CLR = 5.7, 0.2                           # 피니언 굴대
COL_R, COL_CLR = SH_R + 1.95, 0.4                 # 굴대 턱
KEY_F, KEY_ALLOW = SH_R - 0.9, 0.12
R_H = 22.4                                        # 손잡이가 축에서 떨어진 거리
CR_HUB, HAN_R, CR_W = 12.5, 5.5, 6.5              # 크랭크 가운데, 손잡이 기둥, 크랭크 팔의 반폭
COT_BITE = 1.4
COT_U = -(KEY_F - COT_BITE + K.FIT_D / 2)
COT_Z = D0 + 2.0 + K.FIT_D / 2
D_HUB = COT_Z + K.FIT_D / 2 * math.sqrt(2) + 2.0
LEG_R = 6.0
BOSS_R, STALK_W = 12.5, 8.0                       # 피니언 축을 받치는 둥근 자리와 그 기둥의 반폭(아래로 갈수록 좁아 바퀴 테가 손가락을 밀어냄)
PAD_R = 8.0                                       # 팔의 축 앞 둥근 자리
BAR_L, BAR_R = 25.2, 18.0                         # 바닥 가로대 윗면: 피니언 기둥까지, 그 오른쪽(바퀴 테 밑에 손가락 자리가 남게 낮춤)
COL_X = (91.0, 109.0)                             # 오른쪽 기둥
H_ALL = ("A1", "B1", "I1", "U1", H_P, "U12", "U14")

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
LOCK_NEED, SIDE_NEED = 0.5 * 1.4 * 1.1 * 1.1, 0.77
FING_D, FING_L, FING_NEED = 16.0, 15.0, 12.0 * 1.1
SQUEEZE, PINCH_LIM = 12.0, 140.0 / 4 / 1.1
MU_MIN, STIFF, OPEN_MAX = 0.2, 2.0, 90.0
FINE = 0.1                                        # 끼임: 좁은 자리를 다시 볼 때의 점 간격
TOL_V = 0.01
MUS = (0.0, 0.2, 0.3, 0.5)


# ═════════════════ 피치 곡선과 움직임(k196.ts wavyPitch196·swingSolver196 과 같은 식) ═════════════════
def _fillet(r1, c, r2, rho, s):
    dx, dy = c
    d, a1, a2 = math.hypot(dx, dy), r1 + rho, r2 + rho
    x = (a1 * a1 - a2 * a2 + d * d) / (2 * d)
    h = math.sqrt(a1 * a1 - x * x)
    return (x * dx - s * h * dy) / d, (x * dy + s * h * dx) / d


def _segs():
    ft, fb, o = _fillet(M_R1, M_C2, M_R2, M_RT, 1), _fillet(M_R1, M_C2, M_R2, M_RB, -1), (0.0, 0.0)
    ang = lambda c, p: math.atan2(p[1] - c[1], p[0] - c[0])   # noqa: E731
    out = []
    for c, r, a0, a1, sg in ((M_C2, M_R2, ang(M_C2, fb), ang(M_C2, ft), 1), (ft, M_RT, ang(ft, M_C2), ang(ft, o), -1), (o, M_R1, ang(o, ft), ang(o, fb), 1), (fb, M_RB, ang(fb, o), ang(fb, M_C2), -1)):
        d = (a1 - a0) % TAU
        out.append((c, r, a0, d if sg > 0 else d - TAU))
    k = L_C / sum(r * abs(d) for _, r, _, d in out)
    return [(np.array(c) * k, r * k, a, d) for c, r, a, d in out]


SEGS = _segs()
SEG_L = [r * abs(d) for _, r, _, d in SEGS]


def pitch_at(s):
    """바퀴에서 본 피치 곡선의 점과 바깥쪽 직각 방향(여럿 한꺼번에)"""
    s = np.atleast_1d(np.asarray(s, float)) % L_C
    p, n, s0 = np.zeros((len(s), 2)), np.zeros((len(s), 2)), 0.0
    for i, ((c, r, a, d), ln) in enumerate(zip(SEGS, SEG_L)):
        q = (s >= s0 - 1e-12) & ((s < s0 + ln) | (i == 3))
        b = a + np.sign(d) * (s[q] - s0) / r
        e = np.stack([np.cos(b), np.sin(b)], 1)
        p[q], n[q] = c + r * e, e * np.sign(d)
        s0 += ln
    return p, n


@lru_cache(None)
def table(m=20000):
    """한 주기 표: 호 길이 → 팔 각, 바퀴 각, 피니언 각(미끄럼 없이 구름), 두 축 사이"""
    s = np.linspace(0.0, L_C, m + 1)
    p, n = pitch_at(s)
    b = p + RP * n
    D = np.hypot(b[:, 0], b[:, 1])
    d = B - P
    dd = math.hypot(*d)
    aa = (LP ** 2 - D ** 2 + dd ** 2) / (2 * dd)
    hh = np.sqrt(LP ** 2 - aa ** 2)
    A = [P + aa[:, None] * d / dd + sg * hh[:, None] * np.array([-d[1], d[0]]) / dd for sg in (1, -1)]
    A = np.where((A[0][:, 1] >= A[1][:, 1])[:, None], A[0], A[1])
    al = np.arctan2(A[:, 1] - P[1], A[:, 0] - P[0]) % TAU
    be = np.unwrap(np.arctan2(B[1] - A[:, 1], B[0] - A[:, 0]) - np.arctan2(b[:, 1], b[:, 0]))
    th = np.unwrap(be + np.arctan2(n[:, 1], n[:, 0]) + math.pi) + s / RP
    return dict(s=s, al=al, be=be, th=th - th[0], th0=float(th[0]), D=D)


PER = float(table()["th"][-1])                    # 한 주기의 피니언 각(= 2.5바퀴)
TURNS = PER / TAU


def at(th):
    """피니언이 th 만큼 돈 때(표의 처음부터)의 팔 각·바퀴 각·호 길이"""
    t = table()
    k = np.floor(np.asarray(th, float) / PER)
    u = th - k * PER
    f = lambda a: np.interp(u, t["th"], t[a])   # noqa: E731
    return dict(al=f("al"), be=f("be") - k * TAU, s=f("s"), D=f("D"))


def pose(th):
    """(팔 각, 바퀴 각, 피니언 각) 도, 바퀴 가운데"""
    q = at(th)
    A = P + LP * np.array([math.cos(q["al"]), math.sin(q["al"])])
    # 피니언: 이 사이 가운데가 물림점의 호 길이 0 자리와 만나도록 반 이 돌림
    return float(q["al"]) / DEG, float(q["be"]) / DEG, (float(th) + table()["th0"]) / DEG, A


# ═════════════════ 입체 도구 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((float(x), float(y), z0))


def _cone(r0, r1, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r0, r1, n).translate((float(x), float(y), z0))


def _bore(r, z, z1, more=0.4):
    """z 보다 뒤에서는 more 만큼 넓은 구멍(사이는 45도)"""
    return mf.Manifold.revolve(mf.CrossSection([[(0.0, -1.0), (r + more, -1.0), (r + more, z - more), (r, z), (r, z1), (0.0, z1)]]), 96)


def _sk(x, y, z0, z1):
    return _cyl(SK_R, z0, z1, x, y, 32)


def _place(m, deg, x=0.0, y=0.0):
    return m.rotate((0.0, 0.0, deg)).translate((float(x), float(y), 0.0))


def _bb_hit(a, b, gap=0.0):
    A, B_ = a.bounding_box(), b.bounding_box()
    return all(A[i] - gap <= B_[i + 3] and B_[i] - gap <= A[i + 3] for i in range(3))


def hit(a, b):
    return float((a ^ b).volume()) if _bb_hit(a, b) else 0.0


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _clean(g):
    return shapely.set_precision(g.simplify(0.01), 0.01).buffer(0)


def _big(g):
    return max(getattr(g, "geoms", [g]), key=lambda q: q.area)


# ═════════════════ 바퀴 A(팔 끝 축 = 원점) ═════════════════
@lru_cache(None)
def gear_plan(buf=0.0):
    g = K.CM.involute_gear(ZP, M, PA / DEG, S_P, RA, RF, 12)
    return g.buffer(buf, 4) if buf else g


@lru_cache(None)
def lines():
    """(피치 곡선, 피니언 축이 지나는 길)의 점들"""
    p, n = pitch_at(np.arange(1000) * L_C / 1000)
    return p, p + RP * n


@lru_cache(None)
def path_ring():
    b = lines()[1]
    return LineString(np.vstack([b, b[:1]]))


@lru_cache(None)
def rim_plan():
    return _clean(Polygon(Polygon(lines()[1]).union(path_ring().buffer(FO, 32)).exterior))


@lru_cache(None)
def tooth_plan():
    """이 층: 피치 곡선 안쪽에서 피니언이 지나간 자리를 뺌"""
    n = int(L_C / 0.3)
    s = np.arange(n) * L_C / n
    p, nn = pitch_at(s)
    psi = np.arctan2(nn[:, 1], nn[:, 0]) + math.pi
    g0 = gear_plan(CLR_T).simplify(0.004)
    gs = [affinity.translate(affinity.rotate(g0, psi[i] + s[i] / RP, origin=(0, 0), use_radians=True), *(p[i] + RP * nn[i])) for i in range(n)]
    cut = unary_union([unary_union(gs[i:i + 24]) for i in range(0, n, 24)])
    return _clean(_big(Polygon(lines()[0]).difference(cut)))


BEV = 0.5
HOLE_R = 4.7                                      # 바퀴를 가볍게 하는 구멍(지름 12 로 눌린 손가락도 못 들어감)


@lru_cache(None)
def light_holes():
    """바퀴 한가운데 두꺼운 살에 뚫는 구멍들의 가운데: 이 뿌리와 안내 홈, 축 구멍에서 멀리"""
    c = np.array(SEGS[0][0])
    return [tuple(c + 6.6 * np.array([math.cos(a), math.sin(a)])) for a in np.arange(3) * TAU / 3 + 10.0 * DEG]


@lru_cache(None)
def wheel_local():
    """바퀴: 뒤판(안내 홈) + 이 + 가운데 구멍"""
    m = K.prism(rim_plan(), W0, W2) + K.prism(tooth_plan(), W2 - 0.5, W3)
    for i in range(5):                             # 이 밑동은 45도 비탈로 넓힘(이가 뒤판에서 안 떨어지게)
        m = m + K.prism(_clean(tooth_plan().buffer(SKIRT * (1 - i / 5)).intersection(Polygon(lines()[0]).buffer(-0.06 - 0.03 * i))), W2 - 0.5, W2 + SKIRT * (i + 1) / 5)
    r = SK_R + PIN_CLR
    for z, e in ((W1, 0.5), (W1 + 0.125, 0.375), (W1 + 0.25, 0.25), (W1 + 0.375, 0.125), (W1 + 0.5, 0.0)):      # 홈 바닥 모서리는 비탈(벽 뿌리를 굵게)
        m = m - K.prism(_clean(path_ring().buffer(r - e, 32)), z, W3 + 1 if e == 0 else W2 + 0.01)
    for i in range(4):                             # 벽 위 모서리는 비탈로 깎아 꼬치가 뿌리 쪽에서만 닿음
        m = m - K.prism(_clean(path_ring().buffer(r + 0.125 * (i + 1), 32)), W2 - BEV + 0.125 * i, W2 + 0.01)
    for c in light_holes():
        m = m - _cyl(HOLE_R, -1.0, W3 + 1, *c)
    return (m - _bore(PIN_A + CLR_A, ZB_A, W3 + 1)).simplify(0.004)


# ═════════════════ 팔(팔 축 = 원점, 바퀴 쪽이 +x. 이 좌표에서 아래가 +y) ═════════════════
ARM_UP, ARM_DN = ((12.0, 11.0), (43.0, 12.0)), ((12.0, 12.5), (20.0, 16.0), (45.0, 24.0))      # 팔 위쪽·아래쪽 선이 꺾이는 자리(축에서 거리, 가운데 선에서 거리)


@lru_cache(None)
def arm_plan():
    """바퀴 뒤로 지나는 팔: 축의 통에서 바퀴 쪽으로 넓어지고 끝은 둥근 판"""
    g = Polygon([(0, 0.35 - HUB_R)] + [(x, -y) for x, y in ARM_UP] + [(LP, -ARM_UP[-1][1]), (LP, ARM_DN[-1][1])] + list(ARM_DN[::-1]) + [(0, HUB_R - 0.35)])
    return _clean(unary_union([g, circ(HUB_R), circ(DISC_R, (LP, 0.0))]))


@lru_cache(None)
def arm_holes():
    """팔 끝 둥근 판을 가볍게 하는 구멍의 가운데(늘 바퀴 뒤에 숨음)"""
    return [(LP + 16.0 * math.cos(a), 16.0 * math.sin(a)) for a in np.arange(5) * 60.0 * DEG - 120.0 * DEG]


@lru_cache(None)
def arm_local():
    m = K.prism(arm_plan().difference(unary_union([circ(5.5, c) for c in arm_holes()])), A0, A1) + _cyl(HUB_R, A0, HUB_Z, n=96)
    zc, r = WH + 0.25 + SK_R, K.FIT_D / 2
    top = zc + r * math.sqrt(2) + 1.3
    m = m + _cyl(PIN_A, A0 + 0.5, top - 0.6, LP, 0.0, 96) + _cone(PIN_A, PIN_A - 0.6, top - 0.61, top, LP, 0.0, 96)
    return m - _bore(POST_R + CLR_P, ZB_P, HUB_Z + 1) - _side_hole(30.0).rotate((0.0, 0.0, 90.0)).translate((LP, 0.0, zc))


TIP_Z = WH + 0.25 + SK_R + K.FIT_D / 2 * math.sqrt(2) + 1.3      # 팔 끝 핀 꼭대기


def tip_local():
    """팔 끝 꼬치: 팔 끝 핀을 가로질러(팔과 나란히) 바퀴가 앞으로 못 나오게 막음"""
    return _cyl(SK_R, -SK_TIP / 2, SK_TIP / 2, n=32).rotate((0.0, 90.0, 0.0)).translate((LP, 0.0, WH + 0.25 + SK_R))


# ═════════════════ 피니언(굴대 한 몸)·크랭크(축 = 원점) ═════════════════
def dd(grow=0.0):
    f = KEY_F + grow / 2
    return circ(SH_R + grow / 2, n=24).intersection(box(-f, -20, f, 20))


def _side_hole(L):
    """y 쪽으로 뚫린 가로 구멍: 아래는 둥글고 위는 45도 지붕(서포트 없이)"""
    r = K.FIT_D / 2
    g = unary_union([circ(r, n=12), Polygon([(-r / math.sqrt(2), r / math.sqrt(2)), (0.0, r * math.sqrt(2)), (r / math.sqrt(2), r / math.sqrt(2))])])
    return K.prism(g, -L / 2, L / 2).rotate((90.0, 0.0, 0.0))


def _cot_hole(L=60.0):
    return _side_hole(L).translate((COT_U, 0.0, COT_Z))


@lru_cache(None)
def pinion_local():
    e, zc = 0.02, COL1 - 2.0
    prof = [(0.0, G1 - 1.0), (SH_R, G1 - 1.0), (SH_R, zc - COL_R + SH_R), (COL_R, zc), (COL_R, COL1), (SH_R, COL1), (SH_R, D0 - 0.5), (0.0, D0 - 0.5)]
    m = K.prism(gear_plan(), G0, G1) + mf.Manifold.revolve(mf.CrossSection([prof]), 96)
    m = m + K.prism(dd(), D0 - 1.0, D_HUB)
    zt, r = PIN0 + SK_PIN, K.FIT_D / 2                    # 막힌 구멍의 천장은 원뿔
    return (m - _cyl(r, G0 - 1, zt + e, n=48) - _cone(r + e, 0.0, zt, zt + r + e, n=48) - _cot_hole()).simplify(0.004)


@lru_cache(None)
def crank_plan():
    w = K.FIT_D / 2 + 2.1
    hub = unary_union([circ(CR_HUB), box(COT_U - w, -SK_COT / 2, COT_U + w, SK_COT / 2)])
    return hub, unary_union([hub, LineString([(0, 0), (R_H, 0)]).buffer(CR_W, 48)]).buffer(6).buffer(-6)


@lru_cache(None)
def crank_local():
    hub, g = crank_plan()
    hub = hub.difference(box(8.5, -20.0, 14.0, 20.0))      # 손잡이를 쥔 손가락이 걸리지 않게 가운데 덩이의 손잡이 쪽을 비움
    m = K.prism(g, D0, D_ARM) + K.prism(hub, D_ARM - 0.5, D_HUB) + _cyl(HAN_R, D_ARM - 0.5, TIP - 0.8, R_H, 0.0, 96) + _cone(HAN_R, HAN_R - 0.8, TIP - 0.81, TIP, R_H, 0.0, 96)
    r = K.FIT_D / 2
    a, w = (COT_U - r / math.sqrt(2), COT_Z + r / math.sqrt(2)), 3.0
    roof = K.prism(Polygon([a, (COT_U, COT_Z), (COT_U, COT_Z - r + 0.05), (-1.0, COT_Z - r + 0.05), (-1.0, a[1] - 1.0 - a[0])]), -w, w).rotate((90.0, 0.0, 0.0))
    m = m - roof
    return (m - K.prism(dd(KEY_ALLOW), D0 - 1, D_HUB + 1) - _cot_hole()).simplify(0.004)


def cot_local():
    return _cyl(SK_R, -SK_COT / 2, SK_COT / 2, n=32).rotate((90.0, 0.0, 0.0)).translate((COT_U, 0.0, COT_Z))


# ═════════════════ 멈춘 것(뒤판 좌표) ═════════════════
@lru_cache(None)
def sweeps(n=240):
    """한 주기 동안 (바퀴 테, 팔)이 지나는 자리"""
    w, a = [], []
    rp, ap = rim_plan().simplify(0.05), arm_plan().simplify(0.05)
    for k in range(n):
        al, be, _, A = pose(PER * k / n)
        w.append(affinity.translate(affinity.rotate(rp, be, origin=(0, 0)), *A))
        a.append(affinity.translate(affinity.rotate(ap, al, origin=(0, 0)), *P))
    return unary_union(w), unary_union(a)


@lru_cache(None)
def frame_plan():
    """앞틀의 앞모습: 바닥 가로대, 피니언 축을 받치는 기둥, 오른쪽 기둥과 팔의 축 자리"""
    q = {h: K.hole(h) for h in H_ALL}
    y0 = K.BASE_TOP + 0.3
    g = unary_union([box(q["A1"][0] - LEG_R, y0, B[0] + STALK_W, BAR_L), box(B[0], y0, COL_X[1], BAR_R), box(COL_X[0] - 6.0, y0, COL_X[1], BAR_L), box(COL_X[0], y0, COL_X[1], q["U14"][1] + LEG_R + 1.0),
                     Polygon([(B[0] - STALK_W, 15.0), (B[0] + STALK_W, 15.0), (B[0] + BOSS_R, B[1]), (B[0] - BOSS_R, B[1])]), circ(BOSS_R, B), circ(PAD_R, P), box(P[0], P[1] - PAD_R, COL_X[1], P[1] + PAD_R)])
    return _clean(g.buffer(3.0).buffer(-6.0).buffer(3.0))


@lru_cache(None)
def frame_solid():
    p = frame_plan()
    m = K.prism(p.difference(circ(COL_R + COL_CLR, B)), F0, B1 + 0.02) + K.prism(p.difference(circ(SH_R + SH_CLR, B)), B1, F2)
    for h in H_ALL:
        x, y = K.hole(h)
        m = m + (_cyl(POST_R, 0.0, F0 + 0.5, x, y, 96) if h == H_P else K.prism(circ(LEG_R, (x, y)).intersection(p), 0.0, F0 + 0.5))
    for h in H_ALL:
        m = m - _cyl(K.FIT_D / 2, -1.0, F2 + 1, *K.hole(h), 48)
    return m


# ═════════════════ 자세 ═════════════════
MOVING = ("팔", "팔 끝 꼬치", "바퀴", "피니언", "피니언 꼬치", "크랭크", "가로 꼬치")
PINION, ARMS = MOVING[3:], MOVING[:2]
LOCAL = {"바퀴": wheel_local, "팔": arm_local, "팔 끝 꼬치": tip_local, "피니언": pinion_local, "피니언 꼬치": lambda: _sk(0.0, 0.0, PIN0, PIN0 + SK_PIN), "크랭크": crank_local, "가로 꼬치": cot_local}


@lru_cache(None)
def board_solid():
    g = box(K.BOARD_X[0], K.BASE_TOP, K.BOARD_X[1], K.BOARD_Y[1]).difference(unary_union([circ(K.FIT_D / 2, K.hole(h), 32) for h in H_ALL]))
    return K.prism(g, -K.BOARD_T, 0.0)


@lru_cache(None)
def statics():
    d = {"앞틀": frame_solid(), "뒤판": board_solid(), "바닥판": mf.Manifold.cube((230.0, K.BASE_TOP, 90.0)).translate((-115.0, 0.0, -20.0))}
    for h in H_ALL:
        d[f"꼬치 {h}"] = _sk(*K.hole(h), SK_BACK, SK_BACK + SK_PEG)
    return d


def movers(th, off=None, names=MOVING):
    """피니언이 th 돈 때 움직이는 부품들. off = {이름: (dx, dy, dz, 도)}"""
    al, be, t, A = pose(th)
    out = {}
    for k in names:
        dx, dy, dz, da = (off or {}).get(k, (0.0, 0.0, 0.0, 0.0))
        a, c = {"바퀴": (be, A), "팔": (al, P), "팔 끝 꼬치": (al, P)}.get(k, (t, B))
        out[k] = _place(LOCAL[k](), a + da, c[0] + dx, c[1] + dy).translate((0.0, 0.0, dz))
    return out


def all_solids(th):
    return {**statics(), **movers(th)}


@lru_cache(None)
def nominal_overlaps(n=150):
    """한 주기 n 자세에서 모든 쌍의 겹침 부피 최댓값(멈춘 것끼리·한 몸끼리는 한 번)"""
    st, best = statics(), (0.0, "")
    for a, b in itertools.combinations(st, 2):
        best = max(best, (hit(st[a], st[b]), f"{a}~{b}"))
    for k in range(n):
        th = PER * (k + 0.37) / n
        mv = movers(th)
        for a, b in list(itertools.combinations(mv, 2)) + [(a, b) for a in mv for b in st]:
            if k and ({a, b} <= set(PINION) or {a, b} <= set(ARMS)):
                continue
            best = max(best, (hit(mv[a], mv.get(b) or st[b]), f"{a}~{b}, 손잡이 {th / DEG:.0f}도"))
    return best + (n,)


def _flat(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


_ROT = (180.0, 0.0, 0.0)
wheel_make = lru_cache(None)(lambda: _flat(wheel_local()))
arm_make = lru_cache(None)(lambda: _flat(arm_local()))
pinion_make = lru_cache(None)(lambda: _flat(pinion_local()))
crank_make = lru_cache(None)(lambda: _flat(crank_local()))
frame_make = lru_cache(None)(lambda: _flat(frame_solid().rotate(_ROT)))


# ═════════════════ 힘(판 위 평형, 모든 접촉에 같은 마찰) ═════════════════
# 바퀴: 피니언 이(작용선 24.4도), 안내 홈 속 꼬치(피치 곡선에 직각, 두 벽 가운데 어느 쪽이든), 팔 끝 핀, 무게, 짐·붙잡는 손. 팔: 핀 둘, 무게, 짐. 피니언: 굴대 구멍.
# 힘이 지나는 높이가 서로 달라 생기는 기울이는 짝힘은 바퀴 앞뒤 면·굴대 턱이 받고, 그 마찰 돌림힘 = 마찰 곱하기 짝힘(n157 과 같은 셈)으로 넣음.
Z_PIN, Z_GEAR, Z_LIP = (PIN0 + W2 - BEV) / 2, (G0 + G1) / 2, (B1 + F2) / 2
Z_A, Z_P = (ZB_A + WH) / 2, (ZB_P + HUB_Z) / 2
Z_HAND = TIP - FING_L / 2                 # 손잡이 끝 15 mm 의 가운데
Z_NEAR = D_ARM + 0.5 + FING_D / 2                # 손가락(지름 16)을 크랭크 앞 0.5 mm 에 대고 밀 때
XCS = (0.01, max(X_C, PB) / 2, max(X_C, PB))                        # 이가 닿는 자리(물림점에서): 이 모양 때문에 늘 물림점을 지난 쪽
R_PINA, R_POST = PIN_A + CLR_A, POST_R + CLR_P
RHO = 1.24e-6                                     # 킬로그램 / 세제곱 mm


def _cr(a, b):
    return a[..., 0] * b[..., 1] - a[..., 1] * b[..., 0]


def _pp(a):
    return np.stack([-a[..., 1], a[..., 0]], -1)


@lru_cache(None)
def mass():
    """속까지 꽉 채운 무게: (바퀴 kg, 무게 가운데, 가운데 둘레 관성), (팔 …). 입체를 0.5 mm 마다 잘라 더함"""
    out = []
    for m in (wheel_local(), arm_local()):
        b, V, S_, J = m.bounding_box(), 0.0, np.zeros(2), 0.0
        for z in np.arange(b[2] + 0.25, b[5], 0.5):
            a, cx, cy, j = polar_moment(K.D.man_slice(m, float(z)))
            V, S_, J = V + a * 0.5, S_ + 0.5 * a * np.array([cx, cy]), J + 0.5 * j
        c = S_ / V
        out.append((V * RHO, c, (J - V * float(c @ c)) * RHO))
    return tuple(out)


def polar_moment(g):
    """(넓이, 가운데 x, y, 원점 둘레 극단면 2차 모멘트). GLM 이 짠 함수(n193 에서 가져옴)"""
    A = Cx = Cy = J = 0.0
    for q in getattr(g, "geoms", [g]):
        for sg, r in [(1.0, q.exterior)] + [(-1.0, i) for i in q.interiors]:
            p = np.array(r.coords)
            x, y, u, v = p[:-1, 0], p[:-1, 1], p[1:, 0], p[1:, 1]
            c = x * v - u * y
            s = sg * (1.0 if c.sum() > 0 else -1.0)
            A += s * c.sum() / 2
            Cx += s * ((x + u) * c).sum() / 6
            Cy += s * ((y + v) * c).sum() / 6
            J += s * ((x * x + x * u + u * u + y * y + y * v + v * v) * c).sum() / 12
    return A, Cx / A, Cy / A, J


@lru_cache(None)
def turn_angles():
    """팔이 돌아서거나, 멈췄다가(둥근 덩이가 닿는 동안) 다시 움직이는 피니언 각들"""
    a = at(np.arange(3000) * PER / 3000)["al"]
    d = np.append(a, a[0])
    d = np.diff(d)
    d = np.where(np.abs(d) < 1e-7, 0.0, np.sign(d))
    return [float(i * PER / 3000) for i in range(3000) if d[i - 1] != d[i]]


@lru_cache(None)
def state_angles(step=2.5, fine=True):
    """한 주기 step 도마다 + 팔이 돌아서는 자리 둘레 2도는 0.1도마다"""
    a = [k * step * DEG for k in range(int(PER / DEG / step))]
    return np.array(sorted(a + ([c + 0.1 * k * DEG for c in turn_angles() for k in range(-20, 21)] if fine else [])))


class Geo:
    """자세 여럿의 기하(배열). rep 로 짐 경우만큼 되풀이"""

    def __init__(s, T, rep=1):
        T = np.repeat(np.asarray(T, float), rep)
        q, h = at(T), 1e-3
        dv = lambda k: (at(T + h)[k] - at(T - h)[k]) / (2 * h)   # noqa: E731
        s.T, s.n, s.al, s.be = T, len(T), q["al"], q["be"]
        _, nw = pitch_at(q["s"])
        c, d = np.cos(s.be), np.sin(s.be)
        s.nn = np.stack([c * nw[:, 0] - d * nw[:, 1], d * nw[:, 0] + c * nw[:, 1]], 1)
        s.ra = LP * np.stack([np.cos(s.al), np.sin(s.al)], 1)
        s.A, s.Q = P + s.ra, B - RP * s.nn
        s.da, s.db = dv("al"), dv("be")
        s.da = np.where(np.abs(s.da) < 1e-5, 0.0, s.da)      # 멈춘 동안

    def pick(s, q):
        """자세의 일부만"""
        o = Geo.__new__(Geo)
        o.__dict__ = {k: v[q] if isinstance(v, np.ndarray) else v for k, v in s.__dict__.items()}
        o.n = int(q.sum())
        return o

    def rot(s, v, a):
        c, d = np.cos(a), np.sin(a)
        return np.stack([c * v[..., 0] - d * v[..., 1], d * v[..., 0] + c * v[..., 1]], -1)


def _lin(m, rhs):
    good = np.abs(np.linalg.det(m)) > 1e-7
    x = np.linalg.solve(np.where(good[:, None, None], m, np.eye(4)), rhs[..., None])[..., 0]
    return np.where(good[:, None], x, np.nan)


def solve(g, mu, dirn, xc, sG, fl, Fw, Mw, Mp, hold=None, it=8, rest=0.0):
    """바퀴에 힘 Fw 와 A 둘레 돌림힘 Mw, 팔에 P 둘레 돌림힘 Mp 가 걸릴 때 [이 힘 T, 홈 힘 N, 팔 끝 핀이 바퀴를 미는 힘 A(둘)].
    hold = (힘 방향, 바퀴 A 둘레 팔, 팔 P 둘레 팔): 이 힘 대신 그 자리를 붙잡은 손의 힘을 구함(피니언은 자유). rest = 팔이 멈춘 자세에서 축 마찰이 드는 비율(-1~1: 멈춘 마찰은 그 안의 아무 값). 돌려줌 (x, 이 방향, 홈 방향, 피니언에 드는 돌림힘(굴대 마찰 빼고))"""
    n, st = g.nn, math.sin(math.atan(mu))
    a = np.stack([n[:, 1], -n[:, 0]], 1) * dirn * fl * math.cos(PA) - n * math.sin(PA)
    X, Xg = g.Q + xc * a, B + sG * SK_R * n
    ft, fg = a + mu * dirn * (1.0 if xc > 0 else -1.0) * _pp(a), sG * n + mu * dirn * _pp(n)
    sw, sr, sp = -np.sign(dirn * g.db), -np.sign(dirn * (g.db - g.da)), np.where(g.da == 0.0, rest, -np.sign(dirn * g.da))
    m = np.zeros((g.n, 4, 4))
    if hold is None:
        m[:, 0, 0], m[:, 1, 0], m[:, 2, 0] = ft[:, 0], ft[:, 1], _cr(X - g.A, ft) + mu * sw * abs(Z_A - Z_GEAR)
    else:
        m[:, 0, 0], m[:, 1, 0], m[:, 2, 0], m[:, 3, 0] = hold[0][:, 0] * hold[3], hold[0][:, 1] * hold[3], hold[1], hold[2]
    m[:, 0, 1], m[:, 1, 1], m[:, 2, 1] = fg[:, 0], fg[:, 1], _cr(Xg - g.A, fg) + mu * sw * abs(Z_A - Z_PIN)
    m[:, 0, 2] = m[:, 1, 3] = 1.0
    m[:, 3, 2], m[:, 3, 3] = g.ra[:, 1], -g.ra[:, 0]
    rhs = -np.column_stack([Fw, Mw, Mp])
    x = _lin(m, rhs)
    for _ in range(it if mu else 0):                     # 핀 마찰 돌림힘은 핀 힘의 크기에 비례: 뉴턴 풀이
        A_ = np.nan_to_num(x[:, 2:])
        u = A_ / np.maximum(np.hypot(A_[:, 0], A_[:, 1]), 1e-9)[:, None]
        j = m.copy()
        j[:, 2, 2:] += (st * R_PINA * sr)[:, None] * u
        j[:, 3, 2:] += ((st * R_POST + mu * abs(Z_P - Z_A)) * sp - st * R_PINA * sr)[:, None] * u
        x = _lin(j, rhs)
    q = (x[:, 0] * _cr(X - B, ft) if hold is None else 0.0) * dirn + x[:, 1] * _cr(Xg - B, fg) * dirn
    return x, ft, fg, q


def shaft_drag(x, ft, fg, mu):
    """굴대가 구멍에서 받는 마찰 돌림힘: 옆으로 미는 힘 + 기울이는 짝힘"""
    a, b = ft * x[:, :1], fg * x[:, 1:2]
    c = a * (Z_LIP - Z_GEAR) + b * (Z_LIP - Z_PIN)
    return mu * SH_R * np.hypot(*(a + b).T) + mu * np.hypot(*c.T)


def drive(g, mu, dirn, Fw, Mw, Mp):
    """짐을 이기고 도는 데 드는 피니언 돌림힘(이가 닿는 세 자리 × 자세). 답이 없으면(잠김) nan. 팔이 멈춘 자세는 축의 멈춘 마찰을 여러 값으로 두고 가장 큰 것"""
    still = g.da == 0.0
    if mu and still.any() and not still.all():           # 멈춘 자세만 다섯 번 풀어 시간을 아낌(값은 같음)
        out = np.full((len(XCS), g.n), np.nan)
        for q in (still, ~still):
            out[:, q] = drive(g.pick(q), mu, dirn, Fw[q], np.broadcast_to(Mw, g.n)[q], np.broadcast_to(Mp, g.n)[q])
        return out
    worst = np.full((len(XCS), g.n), np.nan)
    for rest in (0.0, 0.5, -0.5, 1.0, -1.0):
        best = np.full((len(XCS), g.n), np.nan)
        for i, xc in enumerate(XCS):
            for fl, sG in itertools.product((1, -1), (1, -1)):          # 무게가 앞서 끌면 이의 뒷면이 닿음
                x, ft, fg, q = solve(g, mu, dirn, xc, sG, fl, Fw, Mw, Mp, it=14, rest=rest)
                q = q + shaft_drag(x, ft, fg, mu)
                up = (x[:, 0] >= -1e-9) & (x[:, 1] >= -1e-9) & np.isfinite(x).all(1) & (np.abs(x) < 1e4).all(1) & ~(best[i] >= q)
                best[i][up] = q[up]
        worst = np.fmax(worst, np.where(g.da == 0.0, best, best if rest == 0.0 else np.nan))
        if not (g.da == 0.0).any() or not mu:
            break
    return worst


def weights(g, fast=0.0, dirn=1):
    """무게(와 빨리 돌 때의 관성)가 바퀴에 주는 힘·A 둘레 돌림힘, 팔에 주는 P 둘레 돌림힘. fast = 피니언이 1초에 도는 바퀴 수"""
    (mw, cw, jw), (ma, ca, ja) = mass()
    w2, h = (TAU * fast) ** 2, 0.02
    cg = lambda t: (lambda q: (P + LP * np.stack([np.cos(q.al), np.sin(q.al)], 1) + q.rot(np.broadcast_to(cw, (q.n, 2)), q.be), q.al, q.be))(_lite(t))   # noqa: E731
    (p0, a0, b0), (p1, a1, b1), (p2, a2, b2) = cg(g.T - h), cg(g.T), cg(g.T + h)
    acc = (p0 - 2 * p1 + p2) / h ** 2 * w2
    F = np.array([0.0, -mw * 9.81]) - mw * acc * 1e-3
    Mw = _cr(p1 - g.A, F) - jw * (b0 - 2 * b1 + b2) / h ** 2 * w2 * 1e-3
    ca_ = g.rot(np.broadcast_to(ca, (g.n, 2)), g.al)
    Mp = _cr(ca_, np.array([0.0, -ma * 9.81])) - (ja + ma * float(ca @ ca)) * (a0 - 2 * a1 + a2) / h ** 2 * w2 * 1e-3
    return F, Mw, Mp


class _lite:
    def __init__(s, T):
        q = at(T)
        s.al, s.be, s.n = q["al"], q["be"], len(T)
    rot = Geo.rot


def _lock_scan(g, W, mu):
    """바퀴 돌림힘·팔 짐·둘 다를 막는 쪽으로 50 걸고(무게 없을 때와 있을 때, 두 방향) 드는 피니언 돌림힘의 가장 큰 값(자세마다). 답이 없으면 무한대"""
    top = np.zeros(g.n)
    for dr, (a, b), w in itertools.product((1, -1), ((1.0, 0.0), (0.0, 1.0), (1.0, 1.0)), (0.0, 1.0)):
        r = drive(g, mu, dr, W[0] * w, W[1] * w - 50.0 * a * np.sign(dr * g.db), W[2] * w - 50.0 * b * np.sign(dr * g.da))
        top = np.maximum(top, np.where(np.isfinite(r), r, np.inf).max(0))
    return top


LOCK_MUS = (0.3, 0.4, 0.5, 0.6, 0.7, 0.77, 0.8, 0.82, 0.84, *(round(0.85 + 0.01 * k, 2) for k in range(26)))


@lru_cache(None)
def lock_wheel(part=0, parts=1):
    """잠기기 시작하는 마찰: 어느 자리에서든 피니언 돌림힘이 짐의 100배 안으로 풀리는 가장 큰 값. 한 주기 전체를 손잡이 0.5도마다(팔이 돌아서는 자리 둘레는 0.1도마다), 마찰을 아래에서 위로 올려 가며 처음 막히는 데를 찾음.
    돌려줌 (안 막힌 가장 큰 마찰, 그다음에 막힌 자리, 본 자세 수). 자세를 parts 몫으로 나눠 셈"""
    T = np.array_split(state_angles(0.5), parts)[part]
    g, ok = Geo(T), 0.0
    W = weights(g)
    for mu in LOCK_MUS:
        r = _lock_scan(g, W, mu)
        if (r > 5000.0).any():
            return ok, round(float(T[int(np.argmax(r))]) / DEG), len(T)
        ok = mu
    return ok, -1, len(T)


@lru_cache(None)
def drive_need(mu, fast=0.0, load=1.0):
    """무게를 들고, 그 무게만큼 뒤판에 눌려 비비고, 팔 끝에 load 뉴턴 짐이 움직임을 막을 때 드는 피니언 돌림힘의 최댓값"""
    g = Geo(state_angles())
    best = 0.0
    for dr in (1, -1):
        F, Mw, Mp = weights(g, fast)
        w = mass()[0][0] * 9.81
        r = drive(g, mu, dr, F, Mw - mu * w * 60.0 * np.sign(dr * g.db), Mp - (load + mu * w) * LP * np.sign(dr * g.da))
        best = max(best, float(r.max())) if np.isfinite(r).all() else float("inf")
    return best


def side_lock(z, tilt=0.0):
    """손가락 하나가 높이 z 에서 옆으로만 밀 때 굴대가 잠기기 시작하는 마찰"""
    return R_H * math.cos(tilt * DEG) / (z - Z_LIP + SH_R)


def hand_torque(z, mu, tilt=0.0):
    return HAND * (R_H * math.cos(tilt * DEG) - mu * (z - Z_LIP + SH_R))


# ═════════════════ 힘이 큰 경우 ═════════════════
@lru_cache(None)
def grips():
    """손이 닿는 자리: 바퀴 테 열둘(바퀴 좌표), 팔의 셋(팔 축에서 거리)"""
    p, n = pitch_at(np.arange(12) * L_C / 12)
    return [("w", v) for v in p + (RP + FO) * n] + [("a", r) for r in (HUB_R + 12.0, 45.0, LP)]


def _grip(g, k, f):
    """잡은 자리의 (바퀴에 주는 힘, A 둘레 돌림힘, P 둘레 돌림힘(팔에 직접), 빠르기 방향), f = 힘"""
    kd, v = grips()[k]
    if kd == "w":
        r = g.rot(np.broadcast_to(v, (g.n, 2)), g.be)
        return f, _cr(r, f), 0.0 * g.al
    return 0.0 * f, 0.0 * g.al, _cr(g.ra * v / LP, f)


def _vel(g, k):
    kd, v = grips()[k]
    if kd == "w":
        return g.da[:, None] * _pp(g.ra) + g.db[:, None] * _pp(g.rot(np.broadcast_to(v, (g.n, 2)), g.be))
    return g.da[:, None] * _pp(g.ra) * v / LP


@lru_cache(None)
def force_cases(mus=MUS):
    """가) 자리 하나를 50 N 까지 붙잡고(움직이는 쪽을 막음, n169 와 같음) 손잡이를 10 N 으로 돌림, 나) 손잡이를 붙잡고 열다섯 자리를 10 N 으로 열두 쪽으로 밂,
    다) 손잡이는 놓고 한 자리를 50 N 까지 붙잡고 다른 자리를 10 N 으로 열두 쪽으로 밂. 마찰 네 가지, 두 방향. 필요한 양의 최댓값 {이름: (값, 경우, 각)}"""
    ks, th = range(len(grips())), np.arange(12) * TAU / 12
    out = {}

    def arm_ext(g, k, F):
        """자리 k 에 준 힘 F 가운데 팔에 직접 걸리는 것과, 팔의 단면(SECS)마다 옆으로 휘는 모멘트"""
        kd, v = grips()[k]
        t = _cr(np.broadcast_to(g.ra / LP, F.shape), F)
        return (0 * F, np.zeros((len(SECS), g.n))) if kd == "w" else (F, np.array([t * max(v - c[0], 0.0) for c in SECS]))

    ne, ce = _tip_edges()

    def pull(P_, a, b, extra):
        """팔 핀과 피니언이 앞틀을 옆으로 미는 힘이 앞틀을 넘기려 할 때 가장 센 꼬치의 뽑는 힘(손잡이를 쥔 손 10 N 은 가장 나쁜 쪽으로 더함)"""
        G = P_ * Z_P + a * Z_GEAR + b * Z_PIN
        return ((np.maximum(-G @ ne.T, 0.0) + extra) * ce).max(1)

    def put(tag, g, x, ft, fg, Fp, Mn, k, T=True, xc=0.01):
        """x 를 k 배(붙잡은 손이 미끄러짐)해서 최댓값 모으기. Fp = 팔에 직접 주는 힘, Mn = 그것이 팔의 단면마다 옆으로 휘는 모멘트"""
        ok = np.isfinite(x).all(1) & (x[:, 1] >= -1e-9) & (np.abs(x) < 2000).all(1) & ((x[:, 0] >= -1e-9) | (not T))
        x = x * k[:, None]
        tt, A_ = (x[:, 0] if T else 0.0 * k), x[:, 2:]
        u, nrm = g.ra / LP, _pp(g.ra / LP)
        a, b = ft * tt[:, None], fg * x[:, 1:2]
        M_ = a * (B1 - Z_GEAR) + b * (B1 - Z_PIN)
        P_ = A_ - Fp * k[:, None]
        an, au, amp = (A_ * nrm).sum(1), np.abs((A_ * u).sum(1)), np.hypot(*A_.T)
        arm = np.max([amp * abs(Z_A - (A0 + A1) / 2) / wo + au / ar + np.abs(-an * (LP - c) + mn * k) / wi for (c, wo, wi, ar), mn in zip(SECS, Mn)], 0)      # 핀 힘이 판보다 앞을 지나는 짝힘 + 당김 + 옆 굽힘
        for nm, v in ((f"T{XCS.index(xc)}", tt), ("N", x[:, 1]), ("A", np.hypot(*A_.T)), ("P", np.hypot(*P_.T)), ("shaft", np.hypot(*M_.T)), ("root", np.hypot(*(a * (G1 + 1.0 - Z_GEAR) + b * (G1 + 1.0 - Z_PIN)).T)), ("S", np.hypot(*(a + b).T)), ("pull", pull(P_, a, b, HAND * TIP if T else 0.0)), ("arm", arm)):
            v = np.where(ok, v, -1.0)
            i = int(np.argmax(v))
            if v[i] > out.get(nm, (0.0,))[0]:
                out[nm] = (float(v[i]), tag, g.T[i] / DEG)
    g1 = Geo(state_angles(5.0, False), 12)
    g0 = Geo(state_angles())
    F1 = HAND / math.cos(TAU / 24) * np.stack([np.cos(np.tile(th, g1.n // 12)), np.sin(np.tile(th, g1.n // 12))], 1)
    W0_, W1_ = weights(g0), weights(g1)
    one = np.ones(g1.n)
    for mu in mus:
        for dr in ((1, -1) if mu else (1,)):
            for sG in (1, -1):
                for xc in XCS:
                    for k in ks:                                     # 가) — 짐의 크기를 손 돌림힘에 맞춤
                        v = -_vel(g0, k) * dr
                        e = v / np.maximum(np.hypot(*v.T), 1e-9)[:, None]
                        f, m1, m2 = _grip(g0, k, e)
                        q0 = solve(g0, mu, dr, xc, sG, 1, *W0_, it=5)[3]
                        q1 = solve(g0, mu, dr, xc, sG, 1, W0_[0] + 10 * f, W0_[1] + 10 * m1, W0_[2] + 10 * m2, it=5)[3]
                        h = np.where(q1 - q0 > 1e-6, 10 * (HAND * R_H - q0) / np.maximum(q1 - q0, 1e-6), HOLD).clip(0.0, HOLD)
                        x, ft, fg, q = solve(g0, mu, dr, xc, sG, 1, W0_[0] + f * h[:, None], W0_[1] + m1 * h, W0_[2] + m2 * h, it=6)
                        put(f"{_gn(k)} 붙잡고 손잡이를 돌림, 마찰 {mu:g}", g0, x, ft, fg, *arm_ext(g0, k, e * h[:, None]), np.minimum(1.0, HAND * R_H / np.maximum(q, 1e-6)) if mu else np.ones(g0.n), True, xc)
                    for fl in (1, -1):                               # 나)
                        for k in ks:
                            f, m1, m2 = _grip(g1, k, F1)
                            x, ft, fg, q = solve(g1, mu, dr, xc, sG, fl, W1_[0] + f, W1_[1] + m1, W1_[2] + m2, it=5)
                            put(f"손잡이를 붙잡고 {_gn(k)} 밂, 마찰 {mu:g}", g1, x, ft, fg, *arm_ext(g1, k, F1), one, True, xc)
                for k in ks:                                         # 다)
                    v = _vel(g1, k)
                    sp = np.hypot(*v.T)
                    e = v / np.maximum(sp, 1e-9)[:, None]
                    f, m1, m2 = _grip(g1, k, e)
                    for kk in ks:
                        if kk == k:
                            continue
                        f2, n1, n2 = _grip(g1, kk, F1)
                        x, ft, fg, _ = solve(g1, mu, dr, 0.01, sG, 1, W1_[0] + f2, W1_[1] + n1, W1_[2] + n2, hold=(e, m1, m2, 1.0 if grips()[k][0] == "w" else 0.0), it=4)
                        c = np.minimum(1.0, HOLD / np.maximum(np.abs(x[:, 0]), 1e-9)) * (sp > 0.5)
                        (p1, q1), (p2, q2) = arm_ext(g1, kk, F1), arm_ext(g1, k, e * x[:, :1])
                        put(f"{_gn(k)} 붙잡고 {_gn(kk)} 밂, 마찰 {mu:g}", g1, x, ft, fg, p1 + p2, q1 + q2, c, False)
    return out


def _gn(k):
    return f"바퀴 테 {k + 1}번을" if k < 12 else ("팔의 축 쪽을", "팔 가운데를", "팔 끝을")[k - 12]


def _secs():
    """팔 판의 단면마다 (축에서 거리, 앞뒤로 휠 때 단면 계수, 옆으로 휠 때, 넓이): 통 바로 바깥부터 끝 둥근 판까지. 구멍은 뺀 폭으로"""
    out, t = [], A1 - A0
    g = arm_plan().difference(unary_union([circ(5.5, c) for c in arm_holes()]))
    for x in (HUB_R + 0.5, 14.0, 20.0, 30.0, 40.0, 50.0, 60.0, 66.0, 72.0, 78.0, 86.0):
        c = g.intersection(LineString([(x, -60.0), (x, 60.0)]))
        ys = [sorted(q[1] for q in p.coords) for p in getattr(c, "geoms", [c])]
        w, y0 = sum(b - a for a, b in ys), sum((b * b - a * a) / 2 for a, b in ys) / sum(b - a for a, b in ys)
        i = sum((b - y0) ** 3 - (a - y0) ** 3 for a, b in ys) / 3
        out.append((x, w * t * t / 6, t * i / max(ys[-1][1] - y0, y0 - ys[0][0], y0 - min(a for a, _ in ys), max(b for _, b in ys) - y0), w * t))
    return out


SECS = _secs()


# ═════════════════ 세기 ═════════════════
# 짧고 두꺼운 이와 얇은 홈 바닥은 막대 식이 안 맞아, 실제 치수(아래 FE_FOR)를 정육면체 칸으로 쪼갠 입체 유한 요소 셈으로 힘 1 N 의 응력(단면을 막힘과 굽힘으로 편 값, MPa)을 재어 둠. 치수를 바꾸면 다시 재야 하므로 check 가 치수를 대조.
# 칸을 줄여 본 값: 이 뿌리 눕힌 굽힘 0.129(0.2 mm)·0.126(0.15), 이 밑동 층 사이 0.086·0.076, 1 mm 띠로 고르게 하면 0.068·0.070·0.067(0.12). 힘을 준 줄 바로 옆(0.2 mm 아래)은 칸을 줄이면 커지므로(점 하중) 뺌. 홈 바닥 0.102(0.25)·0.111(0.17). 아래 값은 여기에 여유를 더함
FE_FOR = (6.2, 10.9, 12.7, 19.0, 13.85, 17.8, 4.0, 0.7, 30, 1.0)
FE_NOW = (W0, W1, W2, W3, G0, G1, WALL, round(S_P / math.pi / M, 4), round(PA / DEG, 4), SKIRT)
FE_TOOTH, FE_TOOTH_X, FE_FLOOR, FE_WALL = 0.135, 0.092, 0.114, 0.014


def _w(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def worst(k):
    return force_cases()[k][0]


def pinion_tooth():
    """피니언 이: 닿는 세 자리마다 뿌리 쪽 단면을 0.1 mm 마다 막대로 셈(물리는 이가 하나일 때)"""
    inv, best = (lambda a: math.tan(a) - a), 0.0
    g = gear_plan()
    for xc, T in zip(XCS, (worst("T0"), worst("T1"), worst("T2"))):
        r = min(math.hypot(RB, RB * math.tan(PA) + xc), RA)      # 이 끝을 지나면 끝 모서리가 밂
        al = math.acos(RB / r)
        psi = S_P / 2 / RP + inv(PA) - inv(al)
        x, y, f = r * math.cos(psi), r * math.sin(psi), (T * math.sin(psi - al), -T * math.cos(psi - al))
        for u in np.arange(RF + 0.2, x - 0.15, 0.1):
            w = 2 * max(q.bounds[3] for q in [g.intersection(LineString([(u, -M * 1.6), (u, M * 1.6)]))])
            m = abs((x - u) * f[1] - y * f[0])
            best = max(best, m / ((G1 - G0) * w * w / 6))      # 이를 따라 누르는 몫은 당겨지는 쪽을 덜어 주므로 빼지도 더하지도 않음
    return best


@lru_cache(None)
def tip_section():
    """팔 끝 핀에서 꼬치 구멍이 지나는 자리: (남은 넓이, 꼬치와 나란한 쪽으로 휠 때의 단면 계수)"""
    g = circ(PIN_A).difference(box(-9.0, -K.FIT_D / 2, 9.0, K.FIT_D / 2))
    i = 0.0
    for q in g.geoms:
        y = np.arange(q.bounds[1], q.bounds[3], 0.01) + 0.005
        i += float((2 * np.sqrt(np.maximum(PIN_A ** 2 - y * y, 0.0)) ** 3 / 3 * 0.01).sum())
    return g.area, i / g.bounds[2]


@lru_cache(None)
def pull_forward():
    """바퀴 테의 어디든 앞으로 10 N 당김(한 주기 120자세, 72방향). 바퀴와 팔이 한 덩어리로 들리면 먼저 이가 피니언 둘레의 앞틀에 닿고(틈 0.35), 그 자리와 팔의 축을 잇는 줄 둘레로 돌려는 몫은 팔의 통이 기둥에서 버팀.
    돌려줌 {꼬치가 받는 힘, 앞틀이 받는 힘, 통이 버티는 돌림힘, 팔의 단면에서 (굽힘, 비틀림)을 합친 응력, 가장 멀리 당긴 자리들}"""
    hull = rim_plan().convex_hull
    out, spots, t = dict(tip=0.0, stop=0.0, hub=0.0, arm=0.0), [], A1 - A0
    back = DISC_R + SK_TIP / 2 - 1.0
    for k in range(120):
        al, be, _, A = pose(PER * k / 120)
        h = affinity.rotate(hull, be, origin=(0, 0))
        u = np.array([math.cos(al * DEG), math.sin(al * DEG)])
        for a in np.arange(72) * TAU / 72:
            d = np.array([math.cos(a), math.sin(a)])
            far = LineString([(0, 0), tuple(200 * d)]).intersection(h).length
            X = A + far * d
            along = abs(d @ u) * (SK_TIP / 2 - 1.0) + K.SKEWER_D / 2 * 0.0      # 꼬치 끝이 당긴 쪽으로 나온 만큼
            out["tip"] = max(out["tip"], HAND * (far + DISC_R) / (DISC_R + along))
            spots.append(tuple(X))
            s = (B - P) / np.linalg.norm(B - P)
            fs = max(HAND * float((X - P) @ s) / float((B - P) @ s), 0.0)       # 앞틀(피니언 자리)이 막는 힘
            out["stop"], out["hub"] = max(out["stop"], fs), max(out["hub"], HAND * abs(float(_cr(s, X - P))))
            for x, wo, _, ar in SECS:
                c = P + x * u
                m = HAND * (X - c) - (fs * (B - c) if float((B - P) @ u) > x else 0.0)
                bend, tw = abs(float(m @ u)), abs(float(_cr(u, m)))
                sb, st = bend / wo, tw / (2 * wo)                               # 네모 단면의 비틀림: 폭 t 제곱 나누기 3
                out["arm"] = max(out["arm"], sb / 2 + math.hypot(sb / 2, st))
    out["spots"] = list(MultiPoint(spots).convex_hull.exterior.coords)
    return out


@lru_cache(None)
def stress_rows():
    wk, bore, cr = _w(K.SKEWER_D), K.FIT_D, CR_HUB + COL_R
    sh = worst("shaft") * (CR_HUB / cr / _w(2 * SH_R, bore) + 1.0 / cr / (math.pi * (SH_R ** 2 - bore ** 2 / 4)))
    ax = worst("shaft") / cr                              # 굴대 턱과 크랭크가 앞틀을 앞뒤에서 무는 힘
    q = {h: K.hole(h) for h in H_ALL}
    stalk = min(frame_plan().intersection(box(B[0] - 25, y - 0.05, B[0] + 25, y + 0.05)).area / 0.1 for y in np.arange(BAR_L + 1.0, B[1] - COL_R, 0.5))
    pf, (ta, tw), t = pull_forward(), tip_section(), F2 - F0
    wc, wn = t * (COL_X[1] - COL_X[0]) ** 2 / 6, t * (2 * PAD_R) ** 2 / 6
    span = q["U12"][1] - q["U1"][1]
    side = worst("P") * ((q["U12"][1] - P[1]) * (P[1] - q["U1"][1]) / span / wc)
    neck = worst("P") * (COL_X[0] - P[0]) / wn
    wp = _w(2 * POST_R, bore)
    dw = 2 * SH_R * (2 * KEY_F - COT_BITE) ** 2 / 6 * 0.8
    return [("바퀴 이", worst("T0") * FE_TOOTH, LIM_P), ("바퀴 이 밑동", worst("T0") * FE_TOOTH_X, LIM_X), ("안내 홈 바닥", worst("N") * FE_FLOOR, LIM_P), ("안내 홈 벽 뿌리", worst("N") * FE_WALL, LIM_X),
            ("피니언 이", pinion_tooth(), LIM_P), ("피니언 굴대(턱 앞)", sh, LIM_X), ("굴대 뿌리(이 앞)", worst("root") / _w(2 * SH_R, bore), LIM_X), ("굴대 앞끝(가로 꼬치 자리)", HAND * (Z_HAND - D0) / dw, LIM_X),
            ("팔", worst("arm"), LIM_P), ("팔(앞으로 당김)", pf["arm"], LIM_P), ("팔 끝 핀 뿌리", worst("A") * (Z_A - A1) / _w(2 * PIN_A), LIM_X), ("팔 끝 핀의 꼬치 구멍(앞으로 당김)", pf["tip"] * (1.0 / ta + (SK_TIP / 2 - 1.0) / tw), LIM_X),
            ("팔 끝 꼬치(앞으로 당김)", pf["tip"] * (SK_TIP / 2 - 1.0 - PIN_A + 1.0) / wk, LIM_SK), ("손잡이 뿌리", HAND * (TIP - D_ARM) / _w(2 * HAN_R), LIM_X), ("크랭크 팔", HAND * (TIP - D0) / (2 * CR_W * (D_ARM - D0) ** 2 / 6), LIM_P),
            ("앞틀: 피니언 받침 기둥", worst("S") * (B[1] - BAR_L) / (t * stalk ** 2 / 6) + pf["stop"] * (B[1] - BAR_L) / (stalk * t * t / 6), LIM_P), ("앞틀: 오른쪽 기둥", side, LIM_P), ("앞틀: 팔의 축 자리", neck, LIM_P),
            ("앞틀: 팔의 축 기둥", worst("P") * Z_P * (F0 - Z_P) / F0 / wp, LIM_X), ("앞틀: 팔의 축 기둥(앞으로 당김)", pf["hub"] * max(Z_P, F0 - Z_P) / F0 / wp, LIM_X),
            ("팔 축의 꼬치", worst("P") * (F0 - Z_P) / F0 * 1.5 / wk, LIM_SK), ("피니언 꼬치", worst("N") * (G0 + 0.5 - Z_PIN) / wk, LIM_SK), ("가로 꼬치", ax / 2 * 3.0 / wk, LIM_SK)]


# ═════════════════ 꼬치 뽑힘 ═════════════════
def legs_hull():
    return unary_union([circ(LEG_R if h != H_P else POST_R, K.hole(h), 16) for h in H_ALL]).convex_hull


def _tip_edges():
    """앞틀이 뒤판을 짚는 둘레(볼록 껍질)의 변마다 (바깥쪽 방향, 옆으로 미는 돌림힘 1 이 만드는 가장 센 꼬치의 뽑는 힘)"""
    pts, out = np.array(orient(legs_hull()).exterior.coords)[:-1], []
    for a, b in zip(pts, np.roll(pts, -1, 0)):
        L = np.linalg.norm(b - a)
        if L > 1e-6:
            e = (b - a) / L
            ds = [max(float((np.array(K.hole(h)) - a) @ np.array([-e[1], e[0]])), 0.0) for h in H_ALL]
            out.append(((e[1], -e[0]), max(ds) / sum(x * x for x in ds)))
    return np.array([o[0] for o in out]), np.array([o[1] for o in out])


def peg_pull_multi(poly, pegs, loads):
    """n134 와 같은 셈: 판 둘레(볼록 껍질)의 변 하나를 축으로 앞이 들리려 하면 꼬치가 받는 뽑는 힘의 최댓값"""
    pts = np.array(orient(poly.convex_hull).exterior.coords)[:-1]
    Fz = sum(F[2] for _, F in loads)
    best = Fz / len(pegs) if Fz > 0 else 0.0
    for a, b in zip(pts, np.roll(pts, -1, 0)):
        L = np.linalg.norm(b - a)
        if L < 1e-6:
            continue
        e = np.array([*(b - a) / L, 0.0])
        M_ = sum(float(e @ np.cross(np.array(p, float) - np.array([*a, 0.0]), np.array(F, float))) for p, F in loads)
        ds = [max(float((np.array(h) - a) @ np.array([-e[1], e[0]])), 0.0) for h in pegs]
        if M_ > 0:
            best = max(best, M_ * max(ds) / max(sum(x * x for x in ds), 1e-9))
    return best


@lru_cache(None)
def anchor_pull():
    """앞틀 꼬치 일곱: 손잡이를 26 방향(12 각)으로 / 바퀴를 앞으로 당김(팔 끝이 앞틀을 밂) / 붙잡고 억지로 미는 모든 경우(force_cases)"""
    plan, pegs = legs_hull(), [K.hole(h) for h in H_ALL]
    dirs = [np.array(v) / math.sqrt(sum(x * x for x in v)) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    han = max(peg_pull_multi(plan, pegs, [((B[0] + R_H * math.cos(a), B[1] + R_H * math.sin(a), TIP), HAND * v)]) for a in np.arange(12) * TAU / 12 for v in dirs)
    fwd = max(peg_pull_multi(plan, pegs, [((*c, F0), (0.0, 0.0, HAND))]) for c in pull_forward()["spots"])
    return {"손잡이": han, "바퀴를 앞으로 당김": fwd, "붙잡고 억지로 밂": worst("pull")}


# ═════════════════ 손가락 ═════════════════
@lru_cache(None)
def finger_scan():
    """손잡이 끝을 쥔 손가락(지름 16, 끝 15 mm)과 다른 부품의 가장 가까운 거리(5도마다). 크랭크와 굴대는 손잡이와 한 덩어리로 돌아 끼지 않으므로 따로 잼(안 겹치면 됨, n172·n178 과 같음): 돌려줌 (거리, 이름, 크랭크까지)"""
    best = (1e9, "")
    rest = crank_local() - _cyl(HAN_R + 0.01, D_ARM, TIP + 1, R_H, 0.0)
    fz = _cyl(FING_D / 2, TIP - FING_L, TIP, R_H, 0.0, 48)
    own = min(float(fz.min_gap(m, 30.0)) for m in (rest, cot_local(), pinion_local()))
    for a in range(0, 360, 5):
        f = _place(fz, a, *B)
        for k, m in {**statics(), **movers(TH_ASM, names=("바퀴", "팔", "팔 끝 꼬치"))}.items():
            if _bb_hit(f, m, 30.0):
                best = min(best, (float(f.min_gap(m, 30.0)), k))
    return (*best, own)


def rim(g, h):
    """둘레 점, 바깥쪽 방향, 고리 번호. 간격 h 는 12 mm 손가락 가운데가 지나는 길로 잼(볼록한 모서리에서는 점은 그대로, 방향만 돎)"""
    P, N, R = [], [], []
    for r in [r for q in getattr(g, "geoms", [g]) if not q.is_empty for q in [orient(q)] for r in (q.exterior, *q.interiors)]:
        c = shapely.get_coordinates(r)
        c = c[:-1][np.linalg.norm(np.diff(c, axis=0), axis=1) > 1e-6]
        t = np.roll(c, -1, axis=0) - c
        ln, an = np.linalg.norm(t, axis=1), np.arctan2(t[:, 1], t[:, 0])
        turn = np.maximum((np.roll(an, -1) - an + math.pi) % (2 * math.pi) - math.pi, 0.0)      # 변 i 끝 꼭짓점에서 도는 각
        e = np.concatenate([[0.0], np.cumsum(np.stack([ln, SQUEEZE / 2 * turn], 1).ravel())])
        s = (np.arange(max(8, int(e[-1] / h))) + 0.5) * e[-1] / max(8, int(e[-1] / h))
        k = np.searchsorted(e, s, side="right") - 1
        i, on, u = k // 2, k % 2 == 0, s - e[k]
        a = an[i] + np.where(on, 0.0, u / (SQUEEZE / 2))
        P.append(np.where(on[:, None], c[i] + t[i] / ln[i][:, None] * u[:, None], np.roll(c, -1, axis=0)[i]))
        N.append(np.stack([np.sin(a), -np.cos(a)], 1))
        R.append(np.full(len(s), len(R)))
    return np.concatenate(P), np.concatenate(N), np.concatenate(R)


def pinch_ref(bodies, place, n, travel, step=1.0, cyclic=True, skip=(), cover=True, stiff=STIFF, open_max=OPEN_MAX, mu=MU_MIN, squeeze=SQUEEZE, dirs=(1, -1), fine=FINE, first=True, audit=None, fing=FING_D):
    """bodies: 이름 → (함께 움직이는 무리, 자기 좌표의 윤곽(shapely), 앞면 높이)
    place(무리, k) → (돌린 각 라디안, (x, y)): k 번째 자세, k = 0..n-1
    travel(무리 가, 무리 나) → 길이 n 배열: k 에서 k+1 자세로 가는 동안 손이 간 거리 mm(손 대는 자리가 여럿이면 가장 큰 것)
    cyclic: 마지막 자세 다음이 처음 자세인가.  skip: 볼 필요 없는 짝(frozenset 의 모임)
    cover: 두 몸 가운데 낮은 쪽 앞면보다 앞으로 나온 몸이 손가락 길을 막는 것으로 셈(False 면 안 막음 = 더 엄함)
    dirs: 자세를 따라가는 쪽(오는 길과 가는 길이 다른 기구는 (1,) 만).  first: 다른 몸이 먼저 누른 손가락은 그 짝에서만 셈.  audit: 다른 몸 때문에 뺀 자리를 담을 목록(값은 안 바뀜).  fing: 들어가는 손가락 지름
    돌려줌 {(가, 나): dict(F 누르는 힘, rate 옛 셈(틈 빠르기), arm 팔 길이 셈, at (자세, 방향), pt 점, ang 벌어진 각, path 길)}"""
    T = {gr: [place(gr, k) for k in range(n)] for gr in {v[0] for v in bodies.values()}}
    A, C = {g: np.array([v[0] for v in t], float) for g, t in T.items()}, {g: np.array([v[1] for v in t], float) for g, t in T.items()}
    G, E, mv = {}, {}, {}
    for nm, (gr, g, _) in bodies.items():
        g = g.simplify(0.01)
        still = np.ptp(A[gr]) == 0 and np.ptp(C[gr], axis=0).max() == 0
        h = [affinity.translate(affinity.rotate(g, a, origin=(0, 0), use_radians=True), *c) for a, c in (T[gr][:1] if still else T[gr])]
        shapely.prepare(h)
        G[nm], E[nm] = np.array(h * (n if still else 1), dtype=object), rim(g, fine)
        far = max(math.hypot(*q) for q in shapely.get_coordinates(g)) + 8.0
        mv[nm] = np.abs((np.roll(A[gr], -1) - A[gr] + math.pi) % (2 * math.pi) - math.pi) * far + np.linalg.norm(np.roll(C[gr], -1, axis=0) - C[gr], axis=1)
    dist = lambda q, g: shapely.distance(shapely.points(q), g)   # noqa: E731

    def at(nm, k, j, d):
        """k 자세에서 둘레 점 j 의 바깥쪽 d 만큼 떨어진 자리"""
        a, c = A[bodies[nm][0]][k], C[bodies[nm][0]][k]
        q = E[nm][0][j] + np.asarray(d, float)[..., None] * E[nm][1][j]
        co, si = np.cos(a), np.sin(a)
        return np.stack([co * q[..., 0] - si * q[..., 1] + c[..., 0], si * q[..., 0] + co * q[..., 1] + c[..., 1]], -1)

    def carry(nm, k, k2, q):
        """몸 nm 에 붙은 점 q 가 k → k2 에서 가는 자리"""
        g = bodies[nm][0]
        co, si, r = np.cos(A[g][k2] - A[g][k]), np.sin(A[g][k2] - A[g][k]), q - C[g][k]
        return np.stack([co * r[:, 0] - si * r[:, 1], si * r[:, 0] + co * r[:, 1]], 1) + C[g][k2]

    def closing(a, b, k, k2, j, d):
        """지름 d 로 눌린 채 가 에 붙어 있는 손가락에 k → k2 에서 나 의 면이 (다가온 거리, 스친 거리), 두 면이 벌어진 각의 cos"""
        c = at(a, k, j, d / 2)
        q = shapely.get_coordinates(shapely.shortest_line(shapely.points(c), G[b][k]))[1::2]
        u = (q - c) / np.maximum(np.linalg.norm(q - c, axis=1), 1e-9)[:, None]
        rel = carry(b, k, k2, q) - carry(a, k, k2, q)
        cs = np.clip(((c - at(a, k, j, 0 * d)) * u).sum(1) / (d / 2), -1.0, 1.0)
        return d / 2 - dist(at(a, k2, j, d / 2), G[b][k2]), np.linalg.norm(rel - (rel * u).sum(1)[:, None] * u, axis=1), cs
    fric = lambda cs: np.maximum(mu, np.sqrt((1 - cs) / np.maximum(1 + cs, 1e-9)))   # noqa: E731  tan(벌어진 각 / 2)
    half, S, stride, out = squeeze / 2, max(6, n // 120), max(1, round(step / fine)), {}

    def slack(a, b, J, near, cum):
        """자세마다 지름 12 손가락을 점 J 에 댔을 때 남는 틈(성기게 훑고, 0 을 지날 수 있는 곳만 촘촘히)"""
        f, kc = np.full((n, len(J)), 50.0), np.arange(0, n, S)
        co = [dist(at(a, k, J, np.full(len(J), half)), G[b][k]) - half for k in kc]
        for i, k in enumerate(kc):
            e = min(k + S, n)
            f[k:e] = co[i]
            c1 = co[(i + 1) % len(kc)] if e < n or cyclic else np.zeros(len(J))
            jj = np.nonzero(np.minimum(np.abs(co[i]), np.abs(c1)) < cum[e] - cum[k] + 1e-6)[0]
            for q in range(k, e) if len(jj) else ():
                f[q, jj] = dist(at(a, q, J[jj], np.full(len(jj), half)), G[b][q]) - half
        return f

    def look(a, b, J, f, rec):
        tip = min(bodies[a][2], bodies[b][2])
        obs = [a] + [o for o in bodies if cover and bodies[o][2] >= tip and o not in (a, b)]
        ds, cand = travel(bodies[a][0], bodies[b][0]), []
        for dr in dirs:
            nx = np.roll(f, -dr, axis=0)
            k, j = np.nonzero((f > 0) & (nx <= 0))
            if not cyclic:
                q = (k + dr >= 0) & (k + dr < n)
                k, j = k[q], j[q]
            if len(k):
                _, vt, cs = closing(a, b, k, (k + dr) % n, J[j], np.full(len(k), squeeze))
                w, vn = HAND * ds[k if dr == 1 else k - 1], np.maximum(f[k, j] - nx[k, j], 1e-9)
                cand += [c for c in zip((w / (vn + fric(cs) * vt)).tolist(), k.tolist(), j.tolist(), [dr] * len(k), (w / vn).tolist(), (w / np.hypot(vn, vt)).tolist(), np.degrees(np.arccos(cs)).tolist()) if c[-1] <= open_max]

        def room(k, j, dr):
            """(뺀 자리를 적을 때만) 닫히기 앞서 다른 몸을 무시하면 지름 16 이 두 몸 사이에 들어가는 자세들, 그 점, 바깥쪽 방향"""
            q = k - dr * np.arange(n)
            q = q % n if cyclic else q[(q >= 0) & (q < n)]
            z = np.nonzero(f[q, j] <= 0)[0]
            q = q[:z[0]] if len(z) else q
            jj = np.full(len(q), J[j])
            q = q[dist(at(a, q, jj, np.full(len(q), fing / 2)), G[b][q]) >= fing / 2]
            return [(int(i), at(a, np.array(i), J[j], 0.0), at(a, np.array(i), J[j], 1.0)) for i in (*q, k)]
        hits = []
        for v, k, j, dr, rate, arm, ang in sorted(cand, reverse=True):
            if v <= rec["F"]:
                break                                             # 길 전체의 최솟값은 12 를 지날 때의 값을 넘지 못함
            c = at(a, np.array(k), J[j], half)
            cov = [o for o in obs if first and o != a and frozenset((a, o)) not in skip and G[o][k].distance(shapely.points(c)) < half - 0.3]
            if cov:                                               # 다른 몸 o 가 먼저 그 손가락을 누름: (가, o) 짝을 세는 때만 뺌
                if audit is not None:
                    audit.append((v, a, b, cov, k, dr, room(k, j, dr)))
                continue
            back = k - dr * np.arange(n)
            back = back % n if cyclic else back[(back >= 0) & (back < n)]
            shut = np.nonzero(f[back, j] <= 0)[0]
            back = back[:shut[0]] if len(shut) else back
            got, at0 = np.zeros(len(back), bool), 0
            while at0 < len(back) and not got.any():              # 가까운 자세부터 토막토막 봄(처음 들어갈 수 있던 자세만 쓰므로 값은 같음)
                bk = back[at0:at0 + 60]
                p16, g_ = at(a, bk, np.full(len(bk), J[j]), np.full(len(bk), fing / 2)), np.ones(len(bk), bool)
                for o in [b] + obs:
                    g_[g_] = dist(p16[g_], G[o][bk[g_]]) >= fing / 2 - (0.0 if o == b else 0.3)
                got[at0:at0 + 60] = g_
                at0 += 60
            if not got.any():
                if audit is not None:
                    audit.append((v, a, b, [], k, dr, room(k, j, dr)))
                continue                                          # 지름 16 손가락이 들어간 적이 없음
            back = back[:int(np.argmax(got)) + 1]                 # 마지막으로 들어갈 수 있던 자세부터
            jj, lo, hi = np.full(len(back), J[j]), np.full(len(back), squeeze), np.full(len(back), fing)
            for _ in range(12):                                   # 자세마다 손가락이 눌려 있는 지름
                m = (lo + hi) / 2
                ok = dist(at(a, back, jj, m / 2), G[b][back]) >= m / 2 - 1e-7
                lo, hi = np.where(ok, m, lo), np.where(ok, hi, m)
            x, nxt = (fing - hi) / (fing - squeeze), (back + dr) % n
            vn, vt, cs = closing(a, b, back, nxt, jj, lo)
            w = HAND * ds[back if dr == 1 else (back - 1) % n]
            q = (vn > 1e-6) & (x > 1e-3) & (back != k)
            F = min(v, float((w[q] / (x[q] ** stiff * (vn[q] + fric(cs[q]) * vt[q]))).min()) if q.any() else v)
            rec["rate"], rec["armmax"] = max(rec["rate"], rate), max(rec["armmax"], arm)
            if F > rec["F"]:
                hits.append(j)
                rec.update(F=F, at=(k, dr), pt=tuple(np.round(at(a, np.array(k), J[j], 0.0), 1).tolist()), ang=round(ang, 1), who=(a, b), last=v, r=rate, arm=arm,
                           path=np.stack([back, lo, vn, vt, w], 1)[::-1])
        return hits
    for a, b in itertools.permutations(bodies, 2):
        if bodies[a][0] == bodies[b][0] or frozenset((a, b)) in skip or not (mv[a].any() or mv[b].any()):
            continue
        near = shapely.distance(G[a], G[b])
        if near.min() >= squeeze:
            continue
        cum, m, ring = np.concatenate([[0.0], np.cumsum(mv[a] + mv[b])]), len(E[a][0]), E[a][2]
        rec = out.setdefault(tuple(sorted((a, b))), dict(F=0.0, rate=0.0, armmax=0.0))
        J = np.arange(0, m, stride)
        f = slack(a, b, J, near, cum)
        hits = look(a, b, J, f, rec)
        # 닫히는 점과 안 닫히는 점의 경계, 그리고 가장 센 자리 둘레는 0.1 mm 마다 다시
        shut = (f <= 0).any(axis=0)
        edge = np.nonzero(shut != np.roll(shut, -1))[0]
        J2 = {(J[i] + t) % m for i in edge for t in range(stride + 1)} | {(J[i] + t) % m for i in hits[-3:] for t in range(-stride, stride + 1)}
        if len(J2) and stride > 1:
            J2 = np.array(sorted(J2))
            look(a, b, J2, slack(a, b, J2, near, cum), rec)
    return {k: v for k, v in out.items() if v["F"] > 0}

NIP_N, NIP_T = 720, 7200                           # 두 주기(손잡이 다섯 바퀴)를 나누는 수: 2.5도, 톱니가 든 짝은 0.25도


def nip_bodies(grow=0.0):
    """이름 → (함께 움직이는 무리, 앞에서 본 윤곽, 앞면 높이). 톱니는 실제 윤곽. 손잡이 기둥은 크랭크 윤곽 속에 있음. 팔 판은 늘 바퀴 뒷판에 가려지는 둥근 자리(반지름 RIM_MIN)를 뺌(둘 다 check 가 확인)"""
    g = lambda q: q.simplify(0.02).buffer(grow)   # noqa: E731
    tip = circ(PIN_A).union(box(-SK_TIP / 2, -SK_R, SK_TIP / 2, SK_R))
    return {"바퀴 테": ("w", g(rim_plan()), W2), "바퀴 이": ("w", g(tooth_plan()), W3), "팔": ("a", g(arm_plan().difference(circ(RIM_MIN, (LP, 0.0)))), A1), "팔의 통": ("a", circ(HUB_R + grow), HUB_Z),
            "팔 끝 핀과 꼬치": ("a", g(affinity.translate(tip, LP, 0.0)), TIP_Z), "피니언": ("b", g(gear_plan()), G1), "크랭크와 손잡이": ("b", g(crank_plan()[1]), TIP),
            "앞틀": ("f", g(frame_plan()), F2), "바닥판": ("f", box(-115.0, -20.0, 115.0, K.BASE_TOP + grow), 70.0)}


NIP_SIZE = ((0.0, 16.0, 12.0), (0.3, 16.0, 12.0), (-0.3, 16.0, 12.0), (0.0, 10.0, 7.5))      # (윤곽이 커진 양, 들어가는 손가락, 눌린 손가락)
NIP_SKIP = {frozenset(("바퀴 이", "팔"))}              # 이에 닿은 손가락은 지름 16 이 다 바퀴 뒷판 위에 있어 뒤의 팔에 못 닿음(check 가 이와 테 가장자리 사이로 확인)


def pinch_pairs(size, tooth, part, parts):
    """공통 셈(PINCH-METHOD)을 짝마다 따로: 다른 몸이 덮거나 먼저 누르는 예외를 하나도 안 씀. {짝: 값}. 톱니가 든 짝(tooth)은 0.5 mm·0.25도, 다른 짝은 1 mm·2.5도(가장 센 자리는 둘 다 0.1 mm 마다 다시)"""
    grow, fing, squeeze = NIP_SIZE[size]
    bod, out = nip_bodies(grow), {}
    where = lambda g, i: {"w": (q["be"][i], tuple(A[i])), "a": (q["al"][i], tuple(P)), "b": (th[i], tuple(B)), "f": (0.0, (0.0, 0.0))}[g]   # noqa: E731
    prs = [c for c in itertools.combinations(bod, 2) if bod[c[0]][0] != bod[c[1]][0] and frozenset(c) not in NIP_SKIP and ("바퀴 이" in c) == tooth]
    for c in prs[part::parts]:
        two = 2 if "b" in (bod[c[0]][0], bod[c[1]][0]) else 1      # 손잡이는 두 주기 만에 제자리, 바퀴와 팔은 한 주기
        n = (NIP_T if tooth else NIP_N) * two // 2
        T = np.arange(n) * two * PER / n
        q = at(T)
        A, th = P + LP * np.stack([np.cos(q["al"]), np.sin(q["al"])], 1), T + table()["th0"]
        r = pinch_ref({k: bod[k] for k in c}, where, n, lambda a, b: np.full(n, R_H * T[1]), step=0.5 if tooth else 1.0, cover=False, first=False, fing=fing, squeeze=squeeze)
        out[c] = max((dict(F=float(v["F"]), pt=v["pt"], ang=float(v["ang"]), th=float(T[v["at"][0]] / DEG) % (360.0 * TURNS)) for v in r.values()), key=lambda v: v["F"], default=dict(F=0.0))
    return out


# ═════════════════ 헛도는 양·안 빠짐·조립(입체) ═════════════════
def _crop(m, c, r, z0, z1):
    return m ^ mf.Manifold.cube((2 * r, 2 * r, z1 - z0)).translate((c[0] - r, c[1] - r, z0))


@lru_cache(None)
def backlash():
    """바퀴를 붙잡고 피니언만 앞뒤로 돌려 이가 처음 파고드는 각(실제 입체), 바퀴가 홈 틈만큼 밀린 다섯 자리의 합. [손잡이가 헛도는 각(도)] 자세마다"""
    hand = []
    z = (G0 + G1) / 2
    pin, wh = _crop(pinion_local(), (0.0, 0.0), 30.0, z, z + 1), _crop(wheel_local(), (0.0, 0.0), 90.0, z, z + 1)
    for s in (0.04, 0.17, 0.3, 0.43, 0.56, 0.69, 0.82, 0.95):
        _, be, t, A = pose(s * PER)

        def lim(sg, dx, dy):
            lo, hi, w = 0.0, 10.0, _place(wh, be, A[0] + dx, A[1] + dy)
            while hi - lo > 0.02:
                a = (lo + hi) / 2
                lo, hi = (a, hi) if hit(_place(pin, t + sg * a, *B), w) <= TOL_V else (lo, a)
            return lo
        off = [(0.0, 0.0)] + [(0.9 * PIN_CLR * x, 0.9 * PIN_CLR * y) for x, y in ((1, 0), (-1, 0), (0, 1), (0, -1))]
        hand.append(max(lim(1, *o) for o in off) + max(lim(-1, *o) for o in off))
    return hand


@lru_cache(None)
def pull_out():
    """부품마다 앞으로(꼬치는 뒤로도) 0.05 씩 옮겨 막는 부품에 처음 닿는 거리와, 거기서 0.5·1·2 더 갔을 때 걸리는 부피의 최솟값"""
    st, out = statics(), {}
    plan = (("바퀴", ("팔 끝 꼬치",), 1, ()), ("팔", ("앞틀",), 1, ("팔 끝 꼬치",)), ("피니언", ("앞틀",), 1, ()), ("피니언", ("앞틀",), -1, ("크랭크",)), ("피니언 꼬치", ("피니언",), 1, ()), ("피니언 꼬치", ("바퀴",), -1, ()), ("크랭크", ("피니언",), 1, ("가로 꼬치",)))
    for s in (0.05, 0.25, 0.45, 0.65, 0.85):
        d = {**st, **movers(s * PER)}
        for nm, bl, sg, with_ in plan:
            grp = [d[nm]] + [d[w] for w in with_]
            q = [d[b] for b in bl]
            f = lambda z: sum(hit(m.translate((0.0, 0.0, sg * float(z))), o) for m in grp for o in q)   # noqa: E731,B023
            z = 0.0
            while z < 4.0 and f(z + 0.05) <= TOL_V:
                z += 0.05
            v = min(f(z + e) for e in (0.5, 1.0, 2.0))
            k = nm + ("" if sg > 0 else "(뒤로)")
            p = out.get(k, (0.0, 1e9))
            out[k] = (max(p[0], z), min(p[1], v))
    return out


TH_ASM = 0.9 * PER                                # 조립하는 자세: 팔이 거의 수평, 바퀴의 긴 쪽이 오른쪽(판화처럼)


@lru_cache(None)
def assembly_path():
    """조립 순서대로 옮기며 이미 끼운 것과 겹치는 부피의 최댓값: [(이름, 부피)]"""
    st, mv = statics(), movers(TH_ASM)
    cur, out = [st["뒤판"], st["바닥판"]], []

    def go(nm, ms, length, step=1.0, d=(0.0, 0.0, 1.0), onto=None):
        w = 0.0
        for z in np.arange(0.0, length + 0.01, step):
            for m in ms:
                q = m.translate(tuple(float(z * x) for x in d))
                w = max([w] + [hit(q, o) for o in (cur if onto is None else onto)])
        out.append((nm, w))
        if onto is None:
            cur.extend(ms)
    u = pose(TH_ASM)[0] * DEG
    go("팔", [mv["팔"]], 30.0, 1.0)
    go("바퀴", [mv["바퀴"]], 24.0, 0.5)
    go("팔 끝 꼬치", [mv["팔 끝 꼬치"]], 60.0, 1.0, (math.cos(u), math.sin(u), 0.0))
    go("피니언 꼬치(책상)", [mv["피니언 꼬치"]], 16.0, 1.0, (0.0, 0.0, -1.0), [mv["피니언"]])
    go("피니언", [mv["피니언"], mv["피니언 꼬치"]], 14.0, 0.5)
    go("앞틀", [st["앞틀"]], 24.0, 0.5)
    go("앞틀 꼬치", [st[f"꼬치 {h}"] for h in H_ALL], 32.0, 2.0)
    go("크랭크", [mv["크랭크"]], 14.0, 0.5)
    a = pose(TH_ASM)[2] * DEG
    go("가로 꼬치", [mv["가로 꼬치"]], 40.0, 2.0, (-math.sin(a), math.cos(a), 0.0))
    return out


_SPLIT = [(k, t, i, n) for k in range(len(NIP_SIZE)) for t, n in ((False, 1), (True, 3)) for i in range(n)]
JOBS = {"끼임": [f"pinch_pairs{q}" for q in _SPLIT], "힘": [f"force_cases(({m},))" for m in MUS], "잠김": [f"lock_wheel({i}, 6)" for i in range(6)], "겹침": ["nominal_overlaps()"],
        "돌림": ["[drive_need(0.2), drive_need(0.3), drive_need(0.5), drive_need(0.3, 2.0), drive_need(0.5, 2.0), drive_need(0.3, 0.0, 0.0), drive_need(0.5, 0.0, 0.0)]"]}


@lru_cache(None)
def run_jobs():
    """오래 걸리는 셈을 다른 파이썬에 나눠 맡김(셈과 범위는 그대로, n199 처럼)"""
    env = {**os.environ, "PYTHONIOENCODING": "utf-8", "OPENBLAS_NUM_THREADS": "1", "MM507_SKEWER": f"{K.SKEWER_D:g}"}

    def go(j):
        r = subprocess.run([sys.executable, os.path.abspath(__file__), "--job", j], stdout=subprocess.PIPE, env=env)
        if r.returncode:
            raise RuntimeError("나눠 맡긴 셈이 멈춤: " + j)
        return pickle.loads(r.stdout)
    with ThreadPoolExecutor(min(12, os.cpu_count() or 4)) as ex:
        f = {k: [ex.submit(go, j) for j in v] for k, v in JOBS.items()}
        d = {k: [q.result() for q in v] for k, v in f.items()}
    force = {}
    for r in d["힘"]:
        for k, v in r.items():
            force[k] = max(force.get(k, (-1.0,)), v, key=lambda q: q[0])
    nip = [{} for _ in NIP_SIZE]
    for (k, *_), r in zip(_SPLIT, d["끼임"]):
        nip[k].update(r)
    lk = min(d["잠김"], key=lambda q: q[0])
    return dict(힘=force, 끼임=nip, 잠김=(lk[0], lk[1], sum(q[2] for q in d["잠김"])), 겹침=d["겹침"][0], 돌림=d["돌림"][0])


if __name__ == "__main__" and sys.argv[1:2] == ["--job"]:                       # 나눠 맡은 셈은 여기까지의 함수만 씀(아래 학생 글·그림은 필요 없음)
    sys.stdout.buffer.write(pickle.dumps(eval(sys.argv[2])))
    sys.exit()


def _walls():
    out = {}
    for p in PARTS:
        m = p["make"]()
        top, w, z = m.bounding_box()[5], 99.0, 0.25
        while z < top:
            sl = K.D.man_slice(m, z)
            if not sl.is_empty:
                w = min(w, K.min_wall(sl) or 99.0)
            z += 0.5
        out[p["file"]] = w
    out["196-wheel.stl"] = min(out["196-wheel.stl"], W1 - W0)      # 안내 홈 밑에 남은 살
    return out


def tooth_tips():
    """실제 입체를 이 높이에서 잘라 잰 이 끝의 두께의 최솟값(피니언, 바퀴): 이 끝에서 0.05 mm 안쪽의 줄이 이를 지나는 길이"""
    out = []
    for m, z, ln in ((pinion_local(), Z_GEAR, circ(RA - 0.05, n=720).exterior), (wheel_local(), (W2 + SKIRT + W3) / 2, Polygon(lines()[0]).buffer(-0.05).exterior)):
        c = K.D.man_slice(m, z).intersection(ln)
        c = shapely.line_merge(c) if c.geom_type == "MultiLineString" else c
        out.append((min(q.length for q in getattr(c, "geoms", [c])), len(getattr(c, "geoms", [c]))))
    return out


# ═════════════════ 학생에게 ═════════════════
PARTS = [
    dict(file="196-wheel.stl", label="바퀴(땅콩 모양 톱니바퀴, 테에 안내 홈)", count=1, make=wheel_make, pose="넓은 판을 바닥에 놓고 이가 위를 보게 뽑아요"),
    dict(file="196-arm.stl", label="팔(바퀴를 다는 핀과 둥근 판, 통 한 몸)", count=1, make=arm_make, pose="넓은 면을 바닥에 놓고 핀과 통이 위로 서게 뽑아요"),
    dict(file="196-pinion.stl", label="피니언(작은 톱니바퀴와 굴대 한 몸)", count=1, make=pinion_make, pose="톱니를 바닥에 놓고 굴대가 위로 서게 뽑아요"),
    dict(file="196-crank.stl", label="크랭크(손잡이 한 몸)", count=1, make=crank_make, pose="넓은 면을 바닥에 놓고 손잡이가 위로 서게 뽑아요. 옆 구멍은 천장이 뾰족해서 서포트가 필요 없어요"),
    dict(file="196-frame.stl", label="앞틀(팔의 축과 발 한 몸)", count=1, make=frame_make, pose="앞면을 바닥에 놓고 발이 위로 서게 뽑아요"),
]
SKEWERS = [
    dict(len=SK_PEG, count=len(H_ALL), use="앞틀 꼬치(앞틀을 지나 뒤판에)", at=list(H_ALL)),
    dict(len=SK_COT, count=1, use="가로 꼬치(크랭크 옆구멍에 질러 굴대에 거는 빗장)", at=[]),
    dict(len=SK_PIN, count=1, use="피니언 뒤끝(안내 홈을 따라가는 꼬치)", at=[]),
    dict(len=SK_TIP, count=1, use="팔 끝 꼬치(팔 끝 핀 옆구멍에 질러 바퀴를 막는 빗장)", at=[]),
]
RINGS = {2: 0, 4: 0}
BUY = []


def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{L} mm {c}개" for L, c in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()
_TB = table()
AL_LO, AL_HI = float(_TB["al"].min()) / DEG, float(_TB["al"].max()) / DEG
RISE = LP * (math.sin(AL_LO * DEG) - math.sin(AL_HI * DEG))
_q = at(np.linspace(0.0, PER, 4001)[:-1])["al"]
STILL = float((np.abs(_q - _q.max()) < 0.002).mean())     # 한 주기에서 팔이 멈춰 있는 몫
LASH = 3                                          # 손잡이가 헛도는 각(도, check 에서 입체로 잰 값과 대조)

GUIDE = dict(
    principle="피니언(작은 톱니바퀴)은 제자리에서 한 방향으로만 돌아요. 바퀴는 동그랗지 않고 땅콩처럼 생겼어요. 바퀴는 팔 끝에 달려 있어요. "
              "바퀴의 축에서 피니언까지의 거리가 자리마다 달라요. 그래서 바퀴가 피니언 둘레를 구르면 팔이 밀려 올라갔다가 내려와요. "
              f"바퀴가 한 바퀴 도는 동안 팔은 {AL_HI - AL_LO:.0f}도쯤 한 번 오르내려요. 바퀴의 둥근 쪽이 피니언에 닿아 있는 동안에는 팔이 가만히 있어요. "
              "피니언 뒤에 나온 꼬치는 바퀴에 파인 안내 홈을 따라가요. 안내 홈이 두 톱니바퀴가 떨어지지 않게 붙잡아 줘요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 뒤판은 책상에 눕혀 놓아요.",
        "팔을 뒤판 위에 놓아요. 둥근 판이 왼쪽에, 핀과 통이 앞을 보게 해요. 통은 뒤판의 R8 구멍 위에 오게 해요.",
        "바퀴를 팔 위에 얹어요. 바퀴의 구멍을 팔 끝의 핀에 끼워요. 이가 앞을 보고, 바퀴의 긴 쪽이 오른쪽을 봐요.",
        f"{SK_TIP} mm 꼬치 1개를 팔 끝 핀의 옆구멍에 질러 넣어요. 핀 양쪽으로 똑같이 나오게 해요. 이 꼬치가 바퀴를 막아서 바퀴가 앞으로 안 빠져요.",
        f"책상에서 피니언 뒤 구멍에 {SK_PIN} mm 꼬치 1개를 끝까지 밀어 넣어요. 톱니 뒤로 {G0 - PIN0:.1f} mm 남아요.",
        "피니언을 바퀴 아래쪽에 내려놓아요. 피니언의 꼬치 끝을 안내 홈에 넣고, 두 톱니바퀴의 이를 맞물려요.",
        f"앞틀을 덮어요. 앞틀의 축은 팔의 통으로, 피니언의 굴대는 앞틀의 둥근 구멍으로 들어가요. {SK_PEG} mm 꼬치 7개를 A1, B1, I1, U1, R8, U12, U14 구멍에 꽂아요. 꼬치가 뒤판 뒤로 2 mm 나오게 밀어요. 앞은 앞틀과 같아져요.",
        f"크랭크를 굴대 앞끝에 끼워요. 굴대의 납작한 두 면을 구멍에 맞춰요. {SK_COT} mm 꼬치 1개를 크랭크의 옆구멍에 질러 넣어요. 이 꼬치가 굴대의 파인 자리에 걸려서 크랭크가 안 빠져요.",
        f"뒤판을 세워요. 손잡이를 두 손가락으로 쥐고 천천히 돌려요. 두 바퀴 반을 돌리면 바퀴가 한 바퀴 돌아요. 팔 끝은 {RISE:.0f} mm 쯤 오르내려요. "
        f"이와 이 사이에 틈이 있어서 손잡이는 {LASH}도쯤 헛돌아요. 바퀴가 도는 동안 바퀴와 팔을 손으로 붙잡지 않아요.",
    ],
    ask=["손잡이를 같은 빠르기로 돌려요. 팔이 올라갈 때와 내려갈 때, 가만히 있을 때의 시간을 재 봐요. 어느 때가 가장 길까요?",
         f"바퀴의 이는 {ZW}개이고 피니언의 이는 {ZP}개예요. 바퀴가 한 바퀴 도는 동안 손잡이는 몇 바퀴 돌까요? 세어 봐요.",
         "바퀴가 동그랗고 축이 한가운데 있다면 팔은 어떻게 움직일까요?"],
    simplify=[
        f"모든 길이를 같은 비율로 키웠어요. 다른 번호는 모델의 1을 50 mm 로 하는데 여기서는 {SC:g} mm 로 했어요. 이를 굵고 튼튼하게 하려고요. 바퀴의 땅콩 모양, 팔 길이, 두 축의 자리, 이의 수는 모두 같은 비율이에요.",
        "안내 홈과 피니언 뒤의 꼬치는 원래 그림에 없어요. 원래는 바퀴가 제 무게로 피니언 위에 얹혀 있어요. 그런데 어떤 자리에서는 피니언이 바퀴를 거의 옆으로 밀어요. 그때는 무게만으로 이를 붙여 둘 수 없어서 홈으로 붙잡았어요.",
        f"톱니 모양을 바꿨어요. 피니언의 이는 {RA - RP:.1f} mm 로 길고, 바퀴의 이는 그만큼 깊게 파였어요. 이렇게 하면 이가 서로 밀며 멀어질 때만 닿아서 뻑뻑해져도 안 걸려요.",
        "원래 그림에서는 팔이 바퀴 앞을 지나가요. 여기서는 팔을 바퀴 뒤로 보냈어요. 그래서 두 톱니바퀴가 맞물린 자리가 잘 보여요. 바퀴 앞에 손가락이 낄 틈도 없어요. 팔은 원래 곧은 막대인데 여기서는 아래쪽을 부르게 했어요. 바퀴 쪽 끝은 둥근 판이에요. 이 판이 바퀴를 뒤에서 받쳐요.",
        "원래 그림의 받침은 바닥에 놓인 덩어리예요. 여기서는 앞틀로 바꿔 뒤판에 꽂았어요. 바퀴의 넓은 판이 피니언 뒤를 지나가서 피니언의 축을 뒤판에서 낼 수 없어요. 그래서 앞틀이 앞에서 피니언의 굴대를 받쳐요. 앞틀은 팔의 통이 앞으로 빠지지 않게도 막아요.",
        "바퀴 가운데의 둥근 구멍 셋도 원래 그림에 없어요. 바퀴를 가볍게 해서 덜 힘들게 돌리려고 뚫었어요.",
        "크랭크와 손잡이는 원래 그림에 없어요. 손으로 돌리려고 달았어요. 팔 끝 핀을 가로지른 꼬치도 원래 그림에 없어요. 바퀴가 앞으로 빠지지 않게 꽂았어요.",
    ],
    note="서포트는 필요 없어요. 앞틀과 바퀴는 넓어서 모서리가 들뜨기 쉬워요. 가장자리 테(브림)를 켜면 좋아요. 속 채움은 15퍼센트면 돼요. 벽은 네 줄로 뽑아요. "
         "바퀴가 뻑뻑하면 안내 홈 속과 이 사이의 실밥을 떼요.",
)


# ═════════════════ 검사 ═════════════════
@lru_cache(None)
def solid_kin_error():
    """실제 입체를 잘라 피니언 축과 안내 홈 가운데가 어긋난 거리, 팔 끝 핀과 바퀴 구멍 가운데가 어긋난 거리(24자세)"""
    w, sl = 0.0, K.D.man_slice(wheel_local(), (W1 + 0.5 + W2 - BEV) / 2)
    pin = K.D.man_slice(arm_local(), Z_A)
    for k in range(24):
        al, be, _, A = pose(PER * (k + 0.5) / 24)
        g = affinity.translate(affinity.rotate(sl, be, origin=(0, 0)), *A)
        w = max(w, abs(g.distance(Point(*B)) - SK_R - PIN_CLR))
        tip = max(getattr(pin, "geoms", [pin]), key=lambda q: q.centroid.x)
        c = affinity.translate(affinity.rotate(tip, al, origin=(0, 0)), *P).centroid
        w = max(w, math.hypot(c.x - A[0], c.y - A[1]))
    return w


def check():
    rows, job = [], run_jobs()
    globals()["force_cases"] = lambda: job["힘"]
    bs = [m.bounding_box() for k in range(48) for m in movers(PER * k / 48).values()] + [frame_solid().bounding_box()]
    lo_x, hi_x, lo_y, hi_y = min(b[0] for b in bs), max(b[3] for b in bs), min(b[1] for b in bs), max(b[4] for b in bs)
    ok = all(K.name_of(*K.hole(n)) == n for n in H_ALL) and lo_x >= K.BOARD_X[0] and hi_x <= K.BOARD_X[1] and hi_y <= K.BOARD_Y[1] and lo_y >= K.BASE_TOP
    rows.append(K.row("자리: 꼬치가 뒤판 구멍에, 모든 부품이 뒤판 안", ok, f"앞틀 {'·'.join(H_ALL)}(팔의 축은 {H_P}). 한 주기 동안 가로 {lo_x:.1f}~{hi_x:.1f}, 세로 {lo_y:.1f}~{hi_y:.1f} mm"))
    err = solid_kin_error()
    mono = bool((np.diff(_TB["th"]) > 0).all())
    ok = abs(TURNS - ZW / ZP) < 1e-6 and mono and err < 0.03 and abs(LP / math.hypot(*(P - B)) - M_LP / math.hypot(M_P[0] - M_B[0], M_P[1] - M_B[1])) < 1e-9 and 155.0 < AL_LO < 156.5 and 180.0 < AL_HI < 182.0
    rows.append(K.row("원본과 같은 움직임: 피니언은 한 방향으로 돌고 팔은 불규칙하게 오르내림", ok,
                      f"팔의 각 {AL_LO:.1f}~{AL_HI:.1f}도(원본 기록 156~181), 한 주기에 피니언 {TURNS:.2f}바퀴와 바퀴 1바퀴({ZW}이 나누기 {ZP}이), 팔이 멈춰 있는 몫 {STILL * 100:.0f}퍼센트, 바퀴 축과 피니언 축 사이 {_TB['D'].min():.1f}~{_TB['D'].max():.1f} mm. "
                      f"피치 곡선·팔 길이·두 축 사이는 원본의 {SC:g}배로 비가 같음. 입체를 잘라 잰 안내 홈·팔 끝 핀의 어긋남 최대 {err:.3f} mm(24자세)"))
    v1, w1, n1 = job["겹침"]
    rows.append(K.row("실제 입체끼리 겹침 0(한 주기)", v1 <= TOL_V, f"{n1}자세 모든 부품·꼬치·뒤판·바닥판 쌍 겹침 최대 {v1:.4f} 세제곱 mm {('(' + w1 + ')') if v1 > 1e-6 else ''}"))
    hb = backlash()
    rows.append(K.row("헛도는 양을 입체로 재고 학생 글에 적음", max(hb) <= LASH + 1.0 and max(hb) >= LASH - 1.0 and min(hb) > 0.3 and f"{LASH}도쯤 헛돌" in GUIDE["steps"][8],
                      f"바퀴를 붙잡으면 손잡이가 {min(hb):.1f}~{max(hb):.1f}도 놂(여덟 자세, 바퀴가 홈 틈만큼 옆·위아래로 밀린 다섯 자리)"))
    po = pull_out()
    rows.append(K.row("안 빠짐: 앞뒤로 옮겨 보면 모양이 막음", all(z < 3.0 and v > 0.3 for z, v in po.values()), "; ".join(f"{k} {z:.2f} mm 가서 닿고 {v:.1f} 세제곱 mm 넘게 걸림" for k, (z, v) in po.items()) + ". 바퀴는 팔 끝 꼬치가, 팔은 앞틀이, 앞틀은 꼬치 일곱이 잡음"))
    lm, at_, nl = job["잠김"]
    sd = {k: (side_lock(z), side_lock(z, 15.0)) for k, z in (("크랭크 가까이", Z_NEAR), ("손잡이 끝", Z_HAND))}
    rows.append(K.row(f"안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상(손잡이 끝만 비스듬히 옆으로 밀 때도 {SIDE_NEED:g} 이상)", lm >= LOCK_NEED and all(v >= SIDE_NEED for q in sd.values() for v in q),
                      f"이·안내 홈·팔 끝 핀·팔 축에 같은 마찰, 이가 닿는 자리 셋, 두 방향, 바퀴 짐과 팔 짐. 한 주기 전체 {nl}자세(손잡이 0.5도마다)에서 마찰을 0.01 씩 올려 가며 풀어 {lm:.2f} 까지 어디서도 안 막힘(그 위에서 가장 먼저 막히는 손잡이 각 {at_}도). 손가락 하나로 손잡이를 옆으로만 밀 때 잠기기 시작하는 마찰: "
                      + ", ".join(f"{k} {a:.3f}(15도 비스듬히 {b:.3f})" for k, (a, b) in sd.items())))
    a = job["돌림"]
    th = HAND * R_H
    g = Geo(state_angles(5.0, False))
    q0 = np.nanmin(drive(g, 0.0, 1, np.zeros((g.n, 2)), -50.0 * np.sign(g.db), 0.0 * g.al), 0)
    e0 = float(np.max(np.abs(q0 - 50.0 * np.abs(g.db))))
    rows.append(K.row("손 10 뉴턴으로 넉넉히 돌아감(마찰 0.5 에서 1.5배 이상)", th / a[2] >= 1.5 and e0 < 0.5,
                      f"손 돌림힘 {th:.0f} 뉴턴밀리미터. 바퀴({mass()[0][0] * 1000:.0f} 그램)와 팔({mass()[1][0] * 1000:.0f} 그램, 속을 꽉 채운 값)의 무게를 들고, 그 무게로 뒤판에 비비고, 팔 끝에 1 뉴턴 짐이 막을 때 드는 돌림힘: 마찰 0.2 {a[0]:.0f}, 0.3 {a[1]:.0f}, 0.5 {a[2]:.0f}({th / a[2]:.2f}배). 마찰 0 일 때 풀이와 일의 양이 어긋나는 값 {e0:.3f}"))
    hn, ht = ({mu: hand_torque(z, mu) for mu in (0.3, 0.5)} for z in (Z_NEAR, Z_HAND))
    fr = {0.3: a[5], 0.5: a[6]}
    rows.append(K.row("1초에 두 바퀴로 돌려도 돌아가고, 손가락 하나가 옆으로만 밀어도 천천히 돌아감(1.1배 넘게)", th >= 1.1 * a[4] and all(hn[m] >= 1.1 * fr[m] for m in fr) and ht[0.3] >= 1.1 * fr[0.3],
                      f"1초에 두 바퀴일 때 드는 돌림힘 마찰 0.3 {a[3]:.0f}, 0.5 {a[4]:.0f}(손 {th:.0f}). 옆으로 밀 때 굴대 마찰을 빼고 남는 돌림힘과, 바퀴와 팔의 무게를 들고 비비며 도는 데 드는 돌림힘: "
                      + ", ".join(f"마찰 {m:g} 에서 크랭크 가까이 {hn[m]:.0f}·손잡이 끝 {ht[m]:.0f}, 드는 것 {fr[m]:.0f}" for m in fr) + ". 크랭크 가까이는 둘 다, 손잡이 끝은 마찰 0.3 에서 1.1배를 봄(n157 은 가까이만 봄)"))
    st = stress_rows()
    rows.append(K.row(f"부러지지 않음(마찰 0·0.2·0.3·0.5): 층 사이 {LIM_X:.2f}, 눕힌 판 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼 아래", all(s <= l_ for _, s, l_ in st) and FE_NOW == FE_FOR,
                      f"경우: 바퀴 테 열두 자리와 팔 세 자리에서, 하나를 {HOLD:g} 뉴턴까지 붙잡고 손잡이를 10 뉴턴으로 돌림, 손잡이를 붙잡고 10 뉴턴으로 열두 방향으로 밂, 하나를 {HOLD:g} 뉴턴까지 붙잡고 다른 곳을 10 뉴턴으로 밂. "
                      f"힘 최대: 이 {worst('T2'):.0f}, 안내 홈 {worst('N'):.0f}, 팔 끝 핀 {worst('A'):.0f} 뉴턴. " + "; ".join(f"{nm} {s:.1f}(한계 {l_:.1f}){'' if s <= l_ else ' 넘음'}" for nm, s, l_ in st)
                      + ". 바퀴 이와 안내 홈은 이 치수로 따로 푼 입체 유한 요소 셈의 값을 씀" + ("" if FE_NOW == FE_FOR else "(치수가 달라져 다시 재야 함)")))
    ap_ = anchor_pull()
    rows.append(K.row(f"앞틀 꼬치가 안 뽑힘: 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈)", max(ap_.values()) <= PEG_PULL / 1.1, ", ".join(f"{k} {v:.1f}" for k, v in ap_.items()) + " 뉴턴. 손 10 뉴턴은 비스듬한 쪽까지 26방향·12자세"))
    fd, fw, fo = finger_scan()
    rows.append(K.row(f"손잡이: 축에서 18 mm 이상, 끝 60 mm 이내, 손가락과 다른 것 사이 {FING_NEED:.1f} mm 이상", R_H >= 18 and TIP <= 60 and fd >= FING_NEED and fo > 0.5, f"축에서 {R_H:.1f}, 손잡이 끝 {TIP:.1f}, 가장 가까운 것 {fw} {fd:.1f} mm(5도마다). 함께 도는 크랭크까지 {fo:.1f}"))
    nip, top = job["끼임"], lambda r: max(r.items(), key=lambda q: q[1]["F"])   # noqa: E731
    say = lambda k, v: f"{k[0]}~{k[1]} {v['F']:.1f} 뉴턴(벌어진 각 {v['ang']:.0f}도, 자리 {v['pt'][0]:.0f}, {v['pt'][1]:.0f}, 손잡이 {v['th']:.0f}도)"   # noqa: E731
    rp, tp = rim_plan(), tooth_plan()
    geo = rp.contains(circ(RIM_MIN)) and rp.contains(tp.buffer(FING_D)) and crank_plan()[1].contains(circ(HAN_R, (R_H, 0.0))) and tip_local().bounding_box()[5] < TIP_Z
    over = [k for r in nip for k, v in r.items() if v["F"] >= PINCH_LIM]
    rows.append(K.row(f"손가락 끼임(공통 셈법): 지름 16 손가락을 12 mm 까지 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래, 0.3 mm 크거나 작게 뽑혀도, 가는 손가락도", not over and geo,
                      f"모든 짝을 따로 셈(다른 몸에 덮였거나 먼저 눌린 자리를 하나도 안 뺌, 뺀 자리 0곳). 톱니는 실제 윤곽으로 0.5 mm·0.25도, 나머지는 1 mm·2.5도, 센 자리는 0.1 mm 마다 다시. "
                      + "; ".join(f"{nm} {say(*top(r))}" for nm, r in zip(("설계 치수", "윤곽이 0.3 mm 크게", "0.3 mm 작게", "가는 손가락(지름 10 이 들어가 7.5 까지 눌림)"), nip))
                      + ". 설계 치수의 다음 값: " + ", ".join(f"{k[0]}~{k[1]} {v['F']:.1f}" for k, v in sorted(nip[0].items(), key=lambda q: -q[1]["F"])[1:5]) + f". {PINCH_LIM:.1f} 을 넘는 자리 " + (", ".join(f"{a_}~{b_}" for a_, b_ in over) if over else "없음(그래서 벌어진 각이 내내 90도 아래였는지 따로 볼 자리도 없음)")
                      + f". 이에 닿은 손가락은 다 바퀴 뒷판 위에 있어(이에서 뒷판 가장자리까지 {tp.distance(rp.exterior):.1f} mm) 뒤의 팔과는 못 낌"))
    ap = assembly_path()
    w = max(v for _, v in ap)
    rows.append(K.row("조립 순서대로 끼울 때 걸리는 데 없음", w <= TOL_V, ", ".join(nm for nm, _ in ap) + f": 겹침 최대 {w:.4f} 세제곱 mm"))
    wl = _walls()
    tt = tooth_tips()
    rows.append(K.row(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면), 이 끝은 0.8 mm 이상(노즐 두 줄)", min(wl.values()) >= K.MIN_WALL and all(w_ >= 0.8 for w_, _ in tt) and [c for _, c in tt] == [ZP, ZW], f"이 끝을 입체에서 잘라 잰 가장 얇은 값 피니언 {tt[0][0]:.2f}({tt[0][1]}개), 바퀴 {tt[1][0]:.2f}({tt[1][1]}개). 살 두께 " + ", ".join(f"{p['label'].split('(')[0]} {wl[p['file']]:.2f}" for p in PARTS)))
    ok = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and SK_BACK == -K.BOARD_T - 2.0 and SK_BACK + SK_PEG >= F2 - 1e-9
    rows.append(K.row("꼬치 길이 5 mm 단위·15 이상, 뒤판 뒤로 2 mm", ok, CUT_TXT))
    msgs, ok = [], True
    for p in PARTS:
        m = p["make"]()
        b, tm = m.bounding_box(), K.to_mesh(m)
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        oh, wt = float(ar[(nz < -0.72) & (zc > 0.05)].sum()), _watertight(m)
        ok = ok and wt and oh < 1.0 and max(b[3] - b[0], b[4] - b[1]) <= K.BED - 6 and abs(b[2]) < 1e-6 and len(m.decompose()) == 1
        msgs.append(f"{p['label'].split('(')[0]} {b[3] - b[0]:.0f}, {b[4] - b[1]:.0f}, 높이 {b[5]:.1f}(뜬 면 {oh:.2f})" + ("" if wt else " 물샘"))
    rows.append(K.row("출력: 물샐틈없음, 한 덩어리, 45도 넘게 뜬 면 없음, 출력판 안", ok, "; ".join(msgs)))
    cut = sorted((int(x), int(y)) for x, y in re.findall(r"(\d+) mm (\d+)개", GUIDE["steps"][0]))
    by = {}
    for t_ in GUIDE["steps"][1:]:
        for x, y in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            by[int(x)] = by.get(int(x), 0) + int(y)
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and all(q["count"] == len(q["at"]) for q in SKEWERS if q["at"]) and cut == sorted(by.items()) and 5 <= len(GUIDE["steps"]) <= 9 and all(h in GUIDE["steps"][6] for h in H_ALL)
    rows.append(K.row("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {by}"))
    return rows


# ═════════════════ 그림 ═════════════════
def front_proj(m):
    return K.D.man_project(m)


@lru_cache(None)
def fronts(th):
    return {k: front_proj(m) for k, m in all_solids(th).items()}


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


SKC = ("#c8a165", "#6b4f2a")
COL = {"앞틀": ("#fde3c4", "#b45309"), "팔": ("#fca5a5", "#991b1b"), "바퀴": ("#bfdbfe", "#1e40af"), "피니언": ("#86efac", "#166534"), "크랭크": ("#fbbf24", "#92400e")}
ORDER = ("팔", "바퀴", "팔 끝 꼬치", "피니언", "앞틀", "크랭크", "가로 꼬치")


def _teeth(th):
    _, be, _, A = pose(th)
    return affinity.translate(affinity.rotate(tooth_plan().difference(unary_union([circ(HOLE_R, c) for c in light_holes()])), be, origin=(0, 0)), *A)


def draw_assembly():
    f = K.Fig(1240, 760)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 파란 이름 = 꼬치 구멍. 팔은 바퀴 뒤로 지나가요. 앞틀은 뒤가 비쳐 보이게 그렸어요. 점선 = 팔이 가장 높이 올라갔을 때", "s", "start", px=True)
    f.at(420, 650, 3.1)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 6, 0, xb + 6, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    d, fr = all_solids(TH_ASM), fronts(TH_ASM)
    for k in ORDER:
        f.path(fr[k], *COL.get(k, SKC), 0.9, 0.62 if k == "앞틀" else 0.95)
        if k == "바퀴":
            f.path(_teeth(TH_ASM), "#93c5fd", "#1e40af", 0.8, 0.95)
    hi = float(_TB["th"][int(np.argmin(_TB["al"]))])
    up = movers(hi, names=("바퀴", "팔"))
    for k, m in up.items():
        f.path(front_proj(m), "none", COL[k][1], 0.8, 0.6, dash="4 4")
    for h in H_ALL:
        f.skewer_end(*K.hole(h), h, dy=-9.5)
    A = pose(TH_ASM)[3]
    f.label(A[0] - 14, A[1] + 12, -112, 128, "바퀴(땅콩 모양)", "start")
    f.label(P[0] - 8, P[1] - 7, 76, 66, "팔", "start")
    f.label(P[0] + 12, 125, 84, 134, "앞틀", "start")
    f.label(B[0] + 12, B[1] - 9, 24, 40, "피니언(크랭크 뒤)", "start")
    a = pose(TH_ASM)[2] * DEG
    f.label(B[0] + R_H * math.cos(a), B[1] + R_H * math.sin(a), -112, 74, "크랭크 손잡이", "start")
    f.arc_arrow(*B, R_H + HAN_R + 6, 200, 300)
    f.text(850, 96, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(900, 650, 3.1)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    for k in ORDER[:3] + ("피니언 꼬치",) + ORDER[3:]:
        f.path(side_proj(d[k]), *COL.get(k, SKC), 0.9, 0.75)
    f.label(9, A[1] + 38, 34, 140, "바퀴", "start")
    f.label(F2 - 1, 145, 34, 154, "앞틀", "start")
    f.label(3, A[1] + 20, 34, 112, "팔(바퀴 뒤)", "start")
    f.label(30, B[1] + 8, 42, 92, "크랭크", "start")
    f.label(50, B[1] + R_H * math.sin(a), 56, 52, "손잡이", "start")
    K.notes(f, 700, [f"● 손잡이를 {TURNS:.1f}바퀴 돌리면 바퀴가 한 바퀴 돌고, 팔 끝이 {RISE:.0f} mm 쯤 올라갔다가 내려와요. 한 주기의 {STILL * 100:.0f}퍼센트쯤은 팔이 가만히 있어요.",
                     "● 뒤에서 앞으로: 팔, 바퀴, 피니언, 앞틀, 크랭크. 멈춤 고리는 하나도 안 써요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1240, 880)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    S = 2.2

    def put(m, cx, cy, title, lines=()):
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, S)
        g.text(cx, cy - hh * S - 14, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(b[2] + 1.1, b[5] - 0.2, 2.5):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate(lines):
            g.text(cx, cy + hh * S + 42 + 15 * i, tx, "s", "middle", px=True)

    put(wheel_make(), 190, 200, "바퀴", [f"이 {ZW}개, 두께 {W3 - W0:.1f}. 둘레를 따라 안내 홈", f"안내 홈 폭 {2 * (SK_R + PIN_CLR):.1f}, 가운데 구멍 지름 {2 * (PIN_A + CLR_A):.1f}"])
    put(arm_make(), 560, 180, "팔", [f"두 축 사이 {LP:.1f}, 판 두께 {A1 - A0:.1f}", f"핀 지름 {2 * PIN_A:g}, 통 구멍 지름 {2 * (POST_R + CLR_P):.1f}"])
    put(pinion_make(), 860, 170, "피니언", [f"이 {ZP}개, 바깥지름 {2 * RA:.1f}, 높이 {D_HUB - G0:.1f}", "앞끝은 두 면이 납작해요"])
    put(crank_make(), 1080, 170, "크랭크", [f"손잡이는 축에서 {R_H:g}, 높이 {TIP - D0:.1f}", "옆구멍에 가로 꼬치"])
    put(frame_make(), 420, 570, "앞틀", [f"높이 {F2:.1f}. 피니언 구멍 지름 {2 * (SH_R + SH_CLR):.1f}, 팔의 축 지름 {2 * POST_R:g}"])
    K.notes(g, 830, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 없음.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    d = fronts(TH_ASM)
    T = GUIDE["steps"]
    pin = lambda c: circ(SK_R, c)   # noqa: E731
    wh, hs = [d["바퀴"].difference(_teeth(TH_ASM)), _teeth(TH_ASM)], list(H_ALL)
    o3 = [d["팔"]] + wh + [d["팔 끝 꼬치"]]
    o5 = o3 + [d["피니언"]]
    o6 = o5 + [d["앞틀"]]
    o7 = o6 + [d["크랭크"], d["가로 꼬치"]]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=[d["팔"]]),
        dict(cap=T[2], new=wh, old=[d["팔"]]),
        dict(cap=T[3], new=[d["팔 끝 꼬치"]], old=[d["팔"]] + wh),
        dict(cap=T[4], new=[affinity.translate(front_proj(pinion_local().rotate((180.0, 0.0, 0.0))), 0.0, 90.0), pin((0.0, 90.0))], text=[(0, 120, "책상에서(뒤에서 본 모습)")]),
        dict(cap=T[5], new=[d["피니언"]], old=o3),
        dict(cap=T[6], new=[d["앞틀"]], old=o5, sk=hs, stack=[("뒤판", 6.0, "board"), ("발", F0, "new"), ("앞판", F2 - F0, "new")], stack_title="앞틀 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[7], new=[d["크랭크"], d["가로 꼬치"]], old=o6, sk_old=hs),
        dict(cap=T[8], old=o7, sk_old=hs, spin=[(*B, R_H + HAN_R + 6, 200, 300)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요.", "5단계는 판 위에 그렸지만 책상에서 해요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T = GUIDE["steps"]
    mv, st = movers(TH_ASM), statics()
    pr = lambda f_, m: dict(kind="print", file=f"196-{f_}.stl", solid=m)   # noqa: E731
    sk = lambda n, at_, m: dict(kind="skewer", len=n, at=at_, solid=m)   # noqa: E731
    return dict(turn=0, view=dict(az=-30, el=16, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("arm", mv["팔"])]),
        dict(text=T[2], add=[pr("wheel", mv["바퀴"])]),
        dict(text=T[3], add=[sk(SK_TIP, "팔 끝 핀 옆구멍", mv["팔 끝 꼬치"])]),
        dict(text=T[4], add=[pr("pinion", mv["피니언"]), sk(SK_PIN, "피니언 뒤", mv["피니언 꼬치"])]),
        dict(text=T[5], add=[]),
        dict(text=T[6], add=[pr("frame", st["앞틀"])] + [sk(SK_PEG, h, st[f"꼬치 {h}"]) for h in H_ALL]),
        dict(text=T[7], add=[pr("crank", mv["크랭크"]), sk(SK_COT, "크랭크 옆구멍", mv["가로 꼬치"])]),
        dict(text=T[8], add=[]),
    ])
