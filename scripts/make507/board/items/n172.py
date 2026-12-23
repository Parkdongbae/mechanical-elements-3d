# 172 달걀형 타원 운동 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m172.ts, 키트 kit/k172.ts(K172·four172), 설계표 docs/mm507-sheets/172.md.
# 원문: 달걀 모양의 타원 운동을 얻는 방법. 크랭크와 흔들이(한 바퀴 못 돌고 흔들리기만 하는 팔)를 긴 막대로 잇고, 막대 위의 한 점을 보면 그 점이 달걀 모양으로 한 바퀴 돈다.
#
# 원본 값(모델 1 단위 = 50 mm 자리)에 모두 같은 배율 SC(= 54.17 mm)를 곱해 씀: 두 축의 가로 거리가 꼭 130 mm(구멍 열세 칸)가 되는 배율.
#   그러면 세로 거리는 49.97 mm 라서 50 mm(다섯 칸)로 두고 흔들이 축도 구멍에 맞춤(0.03 mm). 크랭크 0.58, 막대 2.774, 흔들이 0.9, 표시점 비율 0.35 그대로.
# 원본과 다르게 한 것: 손잡이는 크랭크의 굵은 핀 위 손잡이 통(핀 가운데에서 바깥으로 4 mm 비켜 팔 길이를 35.4 로 키움: 끝만 밀어도 잘 안 잠김), 표시점은 막대에서 뒤로 내민 대롱, 달걀 점선은 받침판에 판 달걀 홈.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z -6~0).
# 앞뒤(z) 쌓기: 받침판 0~5(굴대 둘레 6.5) · 크랭크와 흔들이 6.7~19.4(구멍이 굴대를 무는 곳은 15.2 까지) · 그 우물 속 굴대 빗장 15.3~17.8(통 끝 19.4) · 막대 20.5~28.3(대롱은 뒤로 7.0 까지) · 고리 28.6~30.6 · 손잡이 통 28.6~57.
# 크랭크와 흔들이는 굴대 통 끝의 비탈진 홈에 옆으로 밀어 넣은 빗장이 막고, 빗장은 가운데를 지나는 꼬치가 막음(끼움의 뻑뻑함에 기대지 않음).
import io
import itertools
import math
import re
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 172
NAME = "달걀형 타원 운동"
MODEL = "m172"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k172.ts K172) ═════════════════
M_O1, M_O2, M_A, M_C, M_L, M_S = (-1.185, 1.85), (1.215, 0.9275), 0.58, 0.9, 2.774, 0.35
SC = 130.0 / (M_O2[0] - M_O1[0])                  # 54.17 mm / 단위 (50 의 1.083배)
H_O, H_P = "D9", "Q4"
O, P = K.hole(H_O), K.hole(H_P)                   # 크랭크 축, 흔들이 축
CR, L, ROC = M_A * SC, M_L * SC, M_C * SC         # 31.4, 150.3, 48.8
HAN_E = 4.0                                       # 손잡이가 크랭크 핀 가운데에서 바깥으로 비켜난 거리
RH = CR + HAN_E                                   # 축에서 손잡이까지
LT = M_S * L                                      # 막대에서 표시점까지 52.6

# ═════════════════ 앞뒤(z) ═════════════════
Z_BASE, Z_PAD = 5.0, 6.5
W0, TT = 6.7, 15.2                                # 크랭크·흔들이 뒷면, 굴대를 무는 구멍의 앞끝
SLOT0, CAP0, CAP_T, SLOT1 = 15.2, 15.3, 2.5, 17.7 # 빗장 홈 바닥, 빗장 뒷면, 두께, 비탈 시작
HEAD_TOP = 19.4                                   # 굴대 통 끝
ARM_TOP = 19.4                                    # 크랭크·흔들이 앞면(통 끝과 나란함, 빗장은 우물 속에 숨음)
SH = 20.2                                         # 막대가 얹히는 어깨 둘
Z_R = (20.5, 28.3)                                # 막대
PIN_TOP = 23.5                                    # 흔들이 핀 끝(막대 구멍의 앞쪽은 고리가 걸리게 좁음). 크랭크 핀은 막대를 뚫고 지나가지만 막대 구멍이 이 높이부터 넓어져 여기까지만 닿음(핀 힘이 뒤쪽에 걸려 팔이 덜 젖혀짐)
RING_Z = Z_R[1] + 0.3
KNOB0, SPIG_TOP, KNOB_TOP = RING_Z, 38.6, 57.0     # 크랭크 핀 앞끝 = 손잡이 통 뒤끝, 핀 위 가는 기둥 끝, 손잡이 통 앞끝
HB0, EB0 = 15.0, 12.4                              # 손잡이·마개 꼬치 구멍 바닥
SK_BACK = -8.0
SK_HAN, SK_O, SK_CAP, SK_AN = 40, 25, 20, 15
TUBE_Z = 7.0                                      # 표시점 대롱 뒤끝
TIP = 60.0

# ═════════════════ 치수 ═════════════════
CLR = 0.15                                        # 도는 자리의 틈(한쪽, n169 와 같음)
TUBE_R = 9.4                                      # 굴대 통 둘
PIN = 4.8                                         # 흔들이 핀
BOSS_R = 7.2
SPIG_R = 4.8                                      # 크랭크 핀 위 가는 기둥(손잡이 통이 씌워짐)
PINA, BOSS_A = HAN_E + SPIG_R, 11.0               # 크랭크 핀, 그 어깨
RELIEF = 0.3                                      # 막대의 크랭크 쪽 구멍이 앞쪽에서 넓어지는 양
KNOB_R, KNOB_FIT = 7.3, 0.12                      # 손잡이 통 바깥 반지름, 기둥과의 틈(한쪽)
STEP_R, STEP_H = 3.0, 1.2                         # 막대 구멍의 좁은 앞쪽 반지름, 좁아지는 비탈의 높이(앞면을 바닥에 놓고 뽑아 위로 넓어지므로 매달린 곳이 없음)
HUB_R = 15.0                                      # 크랭크·흔들이 가운데
WING = 66.0                                       # 흔들이 날개 모서리 길이(핀에서)
ROD_W, ROD_M, END_X, END_A = 16.4, 14.2, 7.5, 13.0    # 막대 폭(흔들이 쪽 구멍 둘레, 가운데), 둥근 끝(흔들이 쪽, 크랭크 쪽)
TR_R, TR_H = 4.2, 2.1                             # 표시점 대롱 바깥·안 반지름
CAP_R = 10.8
CAP_HW = K.FIT_D / 2 + 2.15
SLOT_HW = CAP_HW + 0.25
CONE = 50.0
WELL_R = CAP_R + 0.3                              # 빗장이 숨는 우물
PAD_R = 18.0                                      # 굴대 둘레 낮은 턱
EGG_W, EGG_D = 2.0, 1.0                           # 달걀 홈 폭, 깊이

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
FING_D, FING_L, FING_NEED = 16.0, 15.0, 12.0 * 1.1
PINCH_LIM = 140.0 / 4 / 1.1
LOCK_NEED = 0.77
TOL_V = 0.01
Z_HAND = KNOB_TOP - FING_L / 2                    # 손가락이 손잡이 끝을 밀 때의 높이
Z_NEAR = Z_R[1] + 0.5 + FING_L / 2                # 손가락이 막대 바로 앞을 밀 때의 높이(n168 과 같음)


# ═════════════════ 기구(닫힌 식, k172.ts four172 와 같은 풀이) ═════════════════
def kin(phi, off=None):
    """크랭크 각 phi(라디안, 반시계). off = {마디: (dx, dy)}: 앞(구멍) 쪽 부품이 뒤 부품의 핀에서 비켜난 양(O 크랭크, A·B 막대 눈, P 흔들이)"""
    g = (lambda k: off.get(k, (0.0, 0.0))) if off else (lambda k: (0.0, 0.0))
    ox, oy = O[0] + g("O")[0], O[1] + g("O")[1]
    px, py = P[0] + g("P")[0], P[1] + g("P")[1]
    ax, ay = ox + CR * math.cos(phi), oy + CR * math.sin(phi)      # 크랭크 핀
    ex, ey = ax + g("A")[0], ay + g("A")[1]                        # 막대 왼쪽 눈
    cx, cy = px + g("B")[0], py + g("B")[1]
    dx, dy = cx - ex, cy - ey
    d = math.hypot(dx, dy)
    x = (L * L - ROC * ROC + d * d) / (2 * d)
    h = math.sqrt(max(0.0, L * L - x * x))
    q = max(((ex + (x * dx + s * h * dy) / d, ey + (x * dy - s * h * dx) / d) for s in (1, -1)), key=lambda v: v[1])     # 위쪽 교점 = 막대 오른쪽 눈
    ux, uy = (q[0] - ex) / L, (q[1] - ey) / L
    b = (q[0] - g("B")[0], q[1] - g("B")[1])                       # 흔들이 핀
    return dict(phi=phi, O=(ox, oy), P=(px, py), A=(ax, ay), H=(ox + RH * math.cos(phi), oy + RH * math.sin(phi)), E=(ex, ey), B=b, F=q, T=(ex + LT * ux, ey + LT * uy), rod=math.atan2(uy, ux), roc=math.atan2(b[1] - py, b[0] - px))


def _wrap(a):
    return (a + math.pi) % (2 * math.pi) - math.pi


@lru_cache(None)
def sweep(n=720):
    return tuple(kin(2 * math.pi * i / n) for i in range(n))


@lru_cache(None)
def egg_poly(n=720):
    return Polygon([t["T"] for t in sweep(n)])


@lru_cache(None)
def kin_stats():
    s = sweep()
    x, y = [t["T"][0] for t in s], [t["T"][1] for t in s]
    r = [t["roc"] / DEG for t in s]
    n = len(s)
    rel = [_wrap(t["rod"] - t["roc"]) / DEG for t in s]
    g = egg_poly()
    # 달걀다움: 긴 지름을 반으로 자른 두 쪽에서, 끝에서 같은 거리(긴 지름의 15%)만큼 들어간 곳의 폭
    ang = math.atan2(*reversed(_long_axis(g)))
    e = affinity.rotate(g, -ang / DEG, origin=(0, 0))
    x0, _, x1, _ = e.bounds
    wid = lambda q: LineString([(q, -999), (q, 999)]).intersection(e).length   # noqa: E731
    k = 0.15 * (x1 - x0)
    return dict(wide=max(x) - min(x), tall=max(y) - min(y), roc=(min(r), max(r)), turns=sum(1 for i in range(n) if (r[(i + 1) % n] - r[i]) * (r[i] - r[i - 1]) < 0), rel=(min(rel), max(rel)),
                ends=(wid(x0 + k), wid(x1 - k)), lng=x1 - x0, area=g.area, convex=g.convex_hull.area - g.area)


def _long_axis(g):
    q = np.array(g.exterior.coords)[::4]
    d = np.linalg.norm(q[:, None] - q[None], axis=2)
    i, j = np.unravel_index(int(np.argmax(d)), d.shape)
    v = q[j] - q[i]
    return v if v[0] > 0 else -v


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _cone(r0, r1, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r0, r1, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return _cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


def _ring(x, y, z0, t=2.0):
    return _cyl(K.RING_OD / 2, z0, z0 + t, x, y, 48) - _cyl(K.RING_D / 2, z0 - 1, z0 + t + 1, x, y, 48)


def _place(m, deg, x, y):
    return m.rotate((0.0, 0.0, deg)).translate((x, y, 0.0))


def up(m, z):
    return m.translate((0.0, 0.0, float(z)))


def _bb_hit(a, b, gap=0.0):
    A, B = a.bounding_box(), b.bounding_box()
    return all(A[i] - gap <= B[i + 3] and B[i] - gap <= A[i + 3] for i in range(3))


def hit(a, b):
    return float((a ^ b).volume()) if _bb_hit(a, b) else 0.0


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _hull(*cs):
    return unary_union([circ(r, c) for r, c in cs]).convex_hull


# ═════════════════ 입체(부품마다 자기 원점) ═════════════════
PHI_ASM = 180.0                                   # 조립할 때의 크랭크 각(도). 흔들이는 막대가 이어질 바로 그 각
ROC_ASM = kin(math.pi)["roc"] / DEG
NOTCH_C, NOTCH_R = 180.0, -ROC_ASM                   # 빗장이 지나는 문의 방향(부품에서). 그때 둘 다 오른쪽을 봄


def arm(plan, r_len, notch, boss, pin, top):
    """크랭크·흔들이: 원점 = 축, 핀이 +x. 두꺼운 팔(뒤는 굴대를 무는 구멍, 앞은 빗장이 숨는 우물과 문), 어깨(반지름 boss), 핀(반지름 pin, 끝 top)"""
    m = K.prism(plan, W0, ARM_TOP) + _cyl(boss - 0.03, ARM_TOP - 0.5, SH, r_len, 0.0, 96) + _cyl(pin, SH - 0.01, top, r_len, 0.0, 96)
    m = m - _cyl(TUBE_R + CLR, W0 - 1, TT + 1, n=96) - _cyl(WELL_R, TT, HEAD_TOP + 1, n=96)
    return m - mf.Manifold.cube((70.0, 2 * CAP_HW + 0.8, 10.0)).translate((0.0, -CAP_HW - 0.4, TT)).rotate((0.0, 0.0, notch))


@lru_cache(None)
def crank_plan():
    return _hull((HUB_R, (0, 0)), (BOSS_A, (CR, 0))).simplify(0.004)


@lru_cache(None)
def rock_plan():
    """흔들이 앞모습: 팔 + 막대 쪽 날개. 날개 모서리는 막대와 흔들이 사이 각이 가장 좁을 때(24.6도) 막대 바로 뒤에 숨어, 둘 사이에 손가락이 낄 좁은 쐐기 틈이 없음"""
    a = 180.0 + kin_stats()["rel"][1]                   # 그때 핀에서 본 막대의 방향(흔들이에서)
    far = (ROC + WING * math.cos(a * DEG), WING * math.sin(a * DEG))
    wing = Polygon([(ROC, 0.0), far, (far[0], 0.0)]).buffer(-1.3).buffer(1.3)
    return unary_union([_hull((HUB_R, (0, 0)), (BOSS_R, (ROC, 0))), wing, circ(12.0, (ROC - 8.0, 4.0))]).buffer(3.0).buffer(-3.0).simplify(0.004)


@lru_cache(None)
def crank_local():
    """크랭크: 굵은 핀이 막대를 뚫고 나오고, 그 위 바깥쪽으로 치우친 가는 기둥에 손잡이 통이 씌워짐. 꼬치 구멍은 기둥 가운데"""
    return arm(crank_plan(), CR, NOTCH_C, BOSS_A, PINA, KNOB0) + _cyl(SPIG_R - 0.03, KNOB0 - 0.5, SPIG_TOP, RH, 0.0, 64) - _cyl(K.FIT_D / 2, HB0, SPIG_TOP + 1, RH, 0.0, 32)


@lru_cache(None)
def knob_local():
    """손잡이 통: 원점 = 손잡이 가운데. 뒤쪽 속은 크랭크의 가는 기둥에 씌워지고, 앞쪽 속은 꼬치에 꼭 낌"""
    return _cyl(KNOB_R, KNOB0, KNOB_TOP, n=96) - _cyl(SPIG_R + KNOB_FIT, KNOB0 - 1, SPIG_TOP + 0.3, n=64) - _cyl(K.FIT_D / 2, SPIG_TOP, KNOB_TOP + 1, n=32)


@lru_cache(None)
def rock_local():
    m = arm(rock_plan(), ROC, NOTCH_R, BOSS_R, PIN, PIN_TOP) - _cyl(K.FIT_D / 2, EB0, PIN_TOP + 1, ROC, 0.0, 32) - K.prism(rock_slits(), W0 - 1, ARM_TOP + 1)
    # 앞면을 핀에서 40 mm 너머부터 조금씩(100 에 3) 낮춤: 팔이 기울어도 막대 뒷면에 안 닿게. 비탈이라 손가락이 걸릴 턱이 없음
    return m - (_cyl(120.0, ARM_TOP - 2.4, ARM_TOP + 1, ROC, 0.0, 96) - _cone(120.0, 40.0, ARM_TOP - 2.4, ARM_TOP, ROC, 0.0, 192) - _cyl(40.0, ARM_TOP - 0.01, ARM_TOP + 1, ROC, 0.0, 192))


SLIT = 4.4                                        # 흔들이를 가볍게 하는 틈새의 폭(5 mm 보다 좁아 아이 손가락 끝도 안 들어감)


@lru_cache(None)
def rock_slits():
    """흔들이를 가볍게 하는 가는 틈새들: 바깥 살 2.6, 사이 살 2.6 mm 를 남김"""
    free = rock_plan().buffer(-2.6).difference(unary_union([circ(WELL_R + 2.6), circ(BOSS_R + 2.0, (ROC, 0.0))]))
    bars = unary_union([box(-40.0, y, 80.0, y + SLIT) for y in np.arange(-31.0, 40.0, SLIT + 2.6)])
    r = SLIT / 2 - 0.01
    g = free.intersection(bars).buffer(-r).buffer(r)
    out = []
    for q in sorted(getattr(g, "geoms", [g]), key=lambda q: -q.area):          # 큰 것부터, 사이 살이 모자라면 뺌
        if q.area > 30.0 and all(q.distance(o) >= 2.5 for o in out):
            out.append(q)
    return unary_union(out)


@lru_cache(None)
def cap_local():
    """굴대 빗장(n157 과 같음): 가운데에 꼬치 구멍. 굴대 통 홈에 오른쪽에서 밀어 넣음"""
    g = circ(CAP_R).intersection(box(-CAP_R, -CAP_HW, CAP_R, CAP_HW))
    return K.prism(g, CAP0, CAP0 + CAP_T) - _cyl(K.FIT_D / 2, CAP0 - 1, CAP0 + CAP_T + 1, 0, 0, 48)


@lru_cache(None)
def rod_plan():
    """막대 앞모습. 흔들이 쪽 끝은 뒤판 밖으로 안 나가게 폭보다 조금 작은 둥근 끝(반지름 END_X), 크랭크 쪽은 굵은 핀을 두르는 큰 둥근 끝(END_A)"""
    e, h, m = 14.0, ROD_W / 2, ROD_M / 2
    g = unary_union([Polygon([(0, -m), (L - 2 * e, -m), (L - e, -h), (L, -h), (L, h), (L - e, h), (L - 2 * e, m), (0, m)]), _hull((END_A, (0, 0)), (m, (2.6 * e, 0.0))), circ(END_X, (L, 0.0))])
    return g.buffer(3.0).buffer(-3.0).buffer(-1.0).buffer(1.0).simplify(0.004)


@lru_cache(None)
def rod_local():
    """막대: 원점 = 크랭크 쪽 구멍, +x 가 흔들이 쪽 구멍. 표시점에서 뒤로 내민 대롱(앞뒤로 뚫림)"""
    m = K.prism(rod_plan(), *Z_R) + _cyl(TR_R, TUBE_Z, Z_R[0] + 0.5, LT, 0.0, 64)
    z1 = PIN_TOP + 0.4
    z2 = z1 + STEP_H
    # 흔들이 쪽: 뒤는 핀이 도는 구멍, 앞은 꼬치만 지나는 좁은 구멍(고리가 걸림), 사이는 비탈. 크랭크 쪽: 핀이 뚫고 지나감. 앞은 조금 넓어 뒤쪽만 닿음
    m = m - _cyl(PIN + CLR, Z_R[0] - 1, z1, L, 0.0, 96) - _cone(PIN + CLR, STEP_R, z1, z2, L, 0.0, 96) - _cyl(STEP_R, z2 - 0.01, Z_R[1] + 1, L, 0.0, 96)
    m = m - _cyl(PINA + CLR, Z_R[0] - 1, PIN_TOP + 0.01, 0.0, 0.0, 96) - _cone(PINA + CLR, PINA + CLR + RELIEF, PIN_TOP, PIN_TOP + 0.4, 0.0, 0.0, 96) - _cyl(PINA + CLR + RELIEF, PIN_TOP + 0.39, Z_R[1] + 1, 0.0, 0.0, 96)
    return m - _cyl(TR_H, TUBE_Z - 1, Z_R[1] + 1, LT, 0.0, 48)


H_ANCH = ("L14", "J2")


@lru_cache(None)
def base_plan():
    """받침판 앞모습: 달걀 홈, 두 굴대 둘레, 받침 꼬치 둘을 모두 감싸는 볼록한 판. 꼬치 쪽으로 가는 팔을 내밀면 막대가 팔 옆을 비스듬히 쓸고 지나가 손가락이 끼므로(76.7 뉴턴) 사이를 모두 메움. 둘레는 굴대 턱보다 0.5 바깥(같은 줄에 겹치면 뽑을 모양에 실구멍이 생김)"""
    return unary_union([egg_poly().buffer(7.0), circ(PAD_R + 0.5, O), circ(PAD_R + 0.5, P)] + [circ(7.0, K.hole(h)) for h in H_ANCH]).convex_hull.simplify(0.01)


def slot_plan():
    """굴대 통 빗장 홈의 단면(위아래, 앞뒤): 바닥에서 곧게, 그 위는 50도 비탈로 좁아져 빗장이 앞으로 못 나옴"""
    dy = (HEAD_TOP + 1.0 - SLOT1) / math.tan(CONE * DEG)
    return Polygon([(-SLOT_HW, SLOT0), (SLOT_HW, SLOT0), (SLOT_HW, SLOT1), (SLOT_HW - dy, HEAD_TOP + 1.0), (-SLOT_HW + dy, HEAD_TOP + 1.0), (-SLOT_HW, SLOT1)])


BAR_UP = SLOT1 + (SLOT_HW - CAP_HW) * math.tan(CONE * DEG) - (CAP0 + CAP_T)      # 빗장이 앞으로 노는 양
CR_FWD = CAP0 + BAR_UP - TT                                                      # 크랭크가 앞으로 노는 양


@lru_cache(None)
def base_asm():
    """받침판(조립 좌표): 판(달걀 홈) + 굴대 통 둘(빗장 홈). 꼬치 구멍"""
    ring = egg_poly().buffer(EGG_W / 2).difference(egg_poly().buffer(-EGG_W / 2))
    m = K.prism(base_plan(), 0.0, Z_BASE) - K.prism(ring.simplify(0.005), Z_BASE - EGG_D, Z_BASE + 1)
    for c in (O, P):
        m = m + _cyl(PAD_R, Z_BASE - 0.01, Z_PAD, *c, 96)
        m = m + (_cyl(TUBE_R, Z_PAD - 0.01, HEAD_TOP, 0, 0, 96) - K.prism(slot_plan(), -15.0, 15.0).rotate((90.0, 0.0, 90.0))).translate((*c, 0.0))
    for h in (H_O, H_P) + H_ANCH:
        m = m - _cyl(K.FIT_D / 2, -1.0, 40.0, *K.hole(h), 32)
    return m


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in (H_O, H_P) + H_ANCH:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


def base_floor():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 60.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))


# ═════════════════ 조립(자세마다) ═════════════════
PEG_NAMES = {h: f"받침 꼬치 {i + 1}" for i, h in enumerate(H_ANCH)}
STATIC = ("받침판", "크랭크 축 꼬치", "흔들이 축 꼬치", "크랭크 빗장", "흔들이 빗장", "뒤판", "바닥판") + tuple(PEG_NAMES.values())


@lru_cache(None)
def statics():
    d = {"받침판": base_asm(), "크랭크 축 꼬치": _sk(*O, SK_BACK, SK_BACK + SK_O), "흔들이 축 꼬치": _sk(*P, SK_BACK, SK_BACK + SK_O)}
    for h, n in PEG_NAMES.items():
        d[n] = _sk(*K.hole(h), SK_BACK, SK_BACK + SK_AN)
    d["크랭크 빗장"], d["흔들이 빗장"] = cap_local().translate((*O, 0.0)), cap_local().translate((*P, 0.0))
    d["뒤판"], d["바닥판"] = board_solid(), base_floor()
    return d


def movers(t):
    """kin 의 자세(놀음 포함)대로 놓은 움직이는 부품"""
    return {"크랭크": _place(crank_local(), t["phi"] / DEG, *t["O"]), "손잡이 꼬치": _sk(*t["H"], HB0, HB0 + SK_HAN), "손잡이 통": knob_local().translate((*t["H"], 0.0)), "흔들이": _place(rock_local(), t["roc"] / DEG, *t["P"]),
            "막대": _place(rod_local(), t["rod"] / DEG, *t["E"]), "마개 꼬치": _sk(*t["B"], EB0, EB0 + SK_CAP), "마개 고리": _ring(*t["B"], RING_Z)}


def all_solids(t):
    d = movers(t)
    d.update(statics())
    return d


def overlaps(d, still=True):
    """모든 쌍의 겹침. still=False 면 안 움직이는 것끼리는 뺌(첫 자세에서 이미 봄)"""
    worst, who = 0.0, ""
    for p, q in itertools.combinations(d, 2):
        if not still and p in STATIC and q in STATIC:
            continue
        if {p, q} == {"뒤판", "바닥판"}:                  # 무대끼리(뒤판이 바닥판 홈에 꽂힘)
            continue
        v = hit(d[p], d[q])
        if v > worst:
            worst, who = v, f"{p}~{q}"
    return worst, who


@lru_cache(None)
def nominal_overlaps():
    worst, who, n = 0.0, "", 0
    for a in range(0, 360, 5):
        v, w = overlaps(all_solids(kin(a * DEG)), a == 0)
        n += 1
        if v > worst:
            worst, who = v, f"{w}(크랭크 {a}도)"
    return worst, who, n


# ═════════════════ 손가락 끼임(점마다) ═════════════════
def nip_bodies():
    """앞에서 손가락이 들어갈 때 만나는 것 모두: 이름 → (무엇과 함께 움직이나, 앞에서 본 윤곽, 앞면 높이)"""
    skr = K.SKEWER_D / 2
    top = circ(TUBE_R).union(circ(CAP_R).intersection(box(-CAP_R, -CAP_HW, CAP_R, CAP_HW)))
    d = {"크랭크": ("phi", crank_plan(), ARM_TOP), "크랭크 핀": ("phi", circ(PINA, (CR, 0.0)), KNOB0), "손잡이": ("phi", circ(KNOB_R, (RH, 0.0)), KNOB_TOP),
         "흔들이": ("roc", rock_plan(), ARM_TOP), "마개 고리": ("roc", circ(K.RING_OD / 2, (ROC, 0.0)), RING_Z + 2.0), "마개 꼬치": ("roc", circ(skr, (ROC, 0.0)), EB0 + SK_CAP),
         "막대": ("rod", rod_plan(), Z_R[1]), "표시점 대롱": ("rod", circ(TR_R, (LT, 0.0)), Z_R[0]),
         "크랭크 굴대 통과 빗장": ("fix", affinity.translate(top, *O), HEAD_TOP), "흔들이 굴대 통과 빗장": ("fix", affinity.translate(top, *P), HEAD_TOP),
         "받침판": ("fix", Polygon(base_plan().exterior), Z_BASE), "바닥판": ("fix", box(K.BOARD_X[0], -20.0, K.BOARD_X[1], K.BASE_TOP), 54.0)}
    for h, nm in PEG_NAMES.items():
        d[nm] = ("fix", circ(skr, K.hole(h)), SK_BACK + SK_AN)
    return d


# 아래 상수와 rim·pinch_ref 는 공통 셈법의 참조 함수를 그대로 옮긴 것(한도와 셈을 여기서 바꾸지 말 것).
# 손가락 끼임: 간격에 흔들리지 않는 셈(참조 함수). 정의·근거·쓰는 법은 PINCH-METHOD.txt.
#
# 손가락을 지름 16 에서 12 까지 눌러 넣는 동안의 정역학(가상 일):
#     P * (dn + m*dt) = 손 10 N * ds         dn = 닫힌 거리, dt = 옆으로 스친 거리, ds = 손이 간 거리
#     m = max(0.2, tan(벌어진 각 / 2))       손가락이 그 자리에 머무는 데 꼭 필요한 마찰(가장 작은 = 가장 센 쪽)
# 손가락은 눌릴수록 굳음  P = F * x**2,  x = (16 - 눌린 지름) / 4.   16 → 12 의 모든 걸음에서 손이 이길 수 있는 가장 큰 F 가 누르는 힘:
#     F = min_{16 → 12} 손 10 N * ds / (x**2 * (dn + m*dt))
# 두 면이 90도 넘게 벌어지면(둘 다 손가락을 같은 쪽으로 밂) 뺌. 다른 몸이 먼저 누른 손가락은 그 짝에서만 셈. 그 밖의 예외 없음.
SQUEEZE, MU_MIN, STIFF, OPEN_MAX = 12.0, 0.2, 2.0, 90.0
FINE = 0.1                                   # 좁은 자리를 다시 볼 때의 점 간격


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


def pinch_ref(bodies, place, n, travel, step=1.0, cyclic=True, skip=(), cover=True, stiff=STIFF, open_max=OPEN_MAX, mu=MU_MIN, squeeze=SQUEEZE, dirs=(1, -1), fine=FINE, first=True, audit=None):
    """bodies: 이름 → (함께 움직이는 무리, 자기 좌표의 윤곽(shapely), 앞면 높이)
    place(무리, k) → (돌린 각 라디안, (x, y)): k 번째 자세, k = 0..n-1
    travel(무리 가, 무리 나) → 길이 n 배열: k 에서 k+1 자세로 가는 동안 손이 간 거리 mm(손 대는 자리가 여럿이면 가장 큰 것)
    cyclic: 마지막 자세 다음이 처음 자세인가.  skip: 볼 필요 없는 짝(frozenset 의 모임)
    cover: 두 몸 가운데 낮은 쪽 앞면보다 앞으로 나온 몸이 손가락 길을 막는 것으로 셈(False 면 안 막음 = 더 엄함)
    dirs: 자세를 따라가는 쪽(오는 길과 가는 길이 다른 기구는 (1,) 만).  first: 다른 몸이 먼저 누른 손가락은 그 짝에서만 셈.  audit: 그렇게 뺀 자리를 담을 목록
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
    half, S, stride, out = squeeze / 2, 6, max(1, round(step / fine)), {}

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
        hits = []
        for v, k, j, dr, rate, arm, ang in sorted(cand, reverse=True):
            if v <= rec["F"]:
                break                                             # 길 전체의 최솟값은 12 를 지날 때의 값을 넘지 못함
            c = at(a, np.array(k), J[j], half)
            cov = [o for o in obs if first and o != a and frozenset((a, o)) not in skip and G[o][k].distance(shapely.points(c)) < half - 0.3]
            if cov:                                               # 다른 몸 o 가 먼저 그 손가락을 누름: (가, o) 짝을 세는 때만 뺌
                if audit is not None:
                    audit.append((a, b, cov, k, J[j], dr, v, ang))
                continue
            back = k - dr * np.arange(n)
            back = back % n if cyclic else back[(back >= 0) & (back < n)]
            shut = np.nonzero(f[back, j] <= 0)[0]
            back = back[:shut[0]] if len(shut) else back
            p16, got = at(a, back, np.full(len(back), J[j]), np.full(len(back), FING_D / 2)), np.ones(len(back), bool)
            for o in [b] + obs:
                got[got] = dist(p16[got], G[o][back[got]]) >= FING_D / 2 - (0.0 if o == b else 0.3)
            if not got.any():
                continue                                          # 지름 16 손가락이 들어간 적이 없음
            back = back[:int(np.argmax(got)) + 1]                 # 마지막으로 들어갈 수 있던 자세부터
            jj, lo, hi = np.full(len(back), J[j]), np.full(len(back), squeeze), np.full(len(back), FING_D)
            for _ in range(12):                                   # 자세마다 손가락이 눌려 있는 지름
                m = (lo + hi) / 2
                ok = dist(at(a, back, jj, m / 2), G[b][back]) >= m / 2 - 1e-7
                lo, hi = np.where(ok, m, lo), np.where(ok, hi, m)
            x, nxt = (FING_D - hi) / (FING_D - squeeze), (back + dr) % n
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


@lru_cache(None)
def pinch(grow=0.0, first=True, n=720):
    """손가락 끼임(공통 셈법): 크랭크를 손잡이에서 10 뉴턴으로 천천히 돌릴 때. grow = 모든 윤곽이 이만큼 크거나 작게 뽑혔을 때. first=False 면 이미 덮인 자리도 뺌 없이 셈.
    돌려줌 (짝 → 값, 덮여서 뺀 자리의 목록)"""
    ts, cov = [kin(2 * math.pi * k / n) for k in range(n)], []
    where = lambda kd, k: {"phi": (ts[k]["phi"], O), "rod": (ts[k]["rod"], ts[k]["E"]), "roc": (ts[k]["roc"], P), "fix": (0.0, (0.0, 0.0))}[kd]   # noqa: E731
    bod = {nm: (kd, g.buffer(grow) if grow else g, z) for nm, (kd, g, z) in nip_bodies().items()}
    return pinch_ref(bod, where, n, lambda a, b: np.full(n, RH * 2 * math.pi / n), step=1.0, first=first, audit=cov), cov


# ═════════════════ 힘(평면 힘 평형 + 앞뒤로 젖히는 몫, 모든 접촉 같은 마찰) ═════════════════
ZR_ = (Z_R[0] + PIN_TOP) / 2                              # 막대가 두 핀을 미는 높이(가운데)
BODY = dict(phi=0, rod=1, roc=2)                  # 크랭크, 막대, 흔들이
RPA, RP, RT = PINA + CLR, PIN + CLR, TUBE_R + CLR
FACE_B = HUB_R                                    # 젖혀질 때 닿는 자리: 뒤는 가운데 통 뒷면 가장자리, 앞은 빗장 옆 가장자리(CAP_HW)


def _x(a, b):
    return a[..., 0] * b[..., 1] - a[..., 1] * b[..., 0]


def _nrm(a):
    return np.linalg.norm(a, axis=-1)


def _perp(p, c):
    """c 둘레로 반시계로 돌 때 p 가 가는 쪽(단위 벡터)"""
    q = np.asarray(p) - np.asarray(c)
    return np.stack([-q[..., 1], q[..., 0]], -1) / _nrm(q)[..., None]


@lru_cache(None)
def frame(key):
    """자세 묶음(도의 튜플) → 점과 빠르기(크랭크 1 라디안마다)"""
    e = 1e-5
    ph = np.array(key) * DEG
    t, a, b = ([kin(float(p + d)) for p in ph] for d in (0.0, -e, e))
    arr = lambda T, k: np.array([q[k] for q in T], float)   # noqa: E731
    f = {k: arr(t, k) for k in ("A", "B", "H", "T", "phi", "rod", "roc")}
    f["w"] = {k: _wrap(arr(b, k) - arr(a, k)) / (2 * e) for k in BODY}
    f["vT"], f["vB"] = (arr(b, "T") - arr(a, "T")) / (2 * e), (arr(b, "B") - arr(a, "B")) / (2 * e)
    return f


def solve(key, mu, dr, loads, drive, za=ZR_, fz=0.0, couple=None, iters=400, stop=False):
    """자세 묶음을 한꺼번에 풂. dr = 도는 방향. loads = [(몸, 점, 힘, 높이)], drive = (몸, 점, 방향, 높이)의 크기 X 를 구함. couple = {몸: 돌림힘}. za = 막대가 핀을 미는 높이, fz = 손 힘 가운데 앞뒤 몫의 비.
    마찰: 핀 둘은 마찰 원. 크랭크와 흔들이는 옆 힘을 굴대 통에 닿는 구멍 앞끝(TT)이 받고, 그 높이에서 잰 젖히는 힘을 뒤 받침 턱과 앞 빗장이 짝으로 받음(face_first 로 확인한 차례): 그 마찰 돌림힘은 젖히는 힘 곱하기 마찰(닿는 반지름과 상관없음, n157).
    돌려줌 X(잠기면 nan), FO·FP(받침→크랭크·흔들이), FA(크랭크→막대), FB(막대→흔들이), MO·MP(젖히는 힘)"""
    t, n = frame(key), len(key)
    w = {k: dr * v for k, v in t["w"].items()}
    A, B = t["A"], t["B"]
    ref = [np.tile(O, (n, 1)), A, np.tile(P, (n, 1))]
    M, b0 = np.zeros((n, 9, 9)), np.zeros((n, 9))
    for bd, c, pt, sg in ((0, 0, ref[0], 1), (0, 2, A, -1), (1, 2, A, 1), (1, 4, B, -1), (2, 4, B, 1), (2, 6, ref[2], 1)):
        q = pt - ref[bd]
        M[:, 3 * bd, c] += sg
        M[:, 3 * bd + 1, c + 1] += sg
        M[:, 3 * bd + 2, c] -= sg * q[:, 1]
        M[:, 3 * bd + 2, c + 1] += sg * q[:, 0]
    db, dp, dv, dz = drive
    k = BODY[db]
    M[:, 3 * k:3 * k + 2, 8] += dv
    M[:, 3 * k + 2, 8] += _x(dp - ref[k], dv)
    for bd, p, f, _ in loads:
        k = BODY[bd]
        b0[:, 3 * k:3 * k + 2] -= f
        b0[:, 3 * k + 2] -= _x(p - ref[k], f)
    for bd, q in (couple or {}).items():
        b0[:, 3 * BODY[bd] + 2] -= q
    Mi, s = np.linalg.inv(M), np.sign
    sO, sP = s(w["phi"]), s(w["roc"])
    sA, sB = s(w["phi"] - w["rod"]), s(w["rod"] - w["roc"])
    u = (A - ref[0]) / CR
    mO = mA = mB = mP = np.zeros(n)
    prev, ok = np.zeros((n, 9)), np.zeros(n, bool)
    for _ in range(iters):
        b = b0.copy()
        b[:, 2] += mu * (mO * sO + mA * sA)
        b[:, 5] += mu * (mB * sB - mA * sA)
        b[:, 8] += mu * (mP * sP - mB * sB)
        x = np.einsum("nij,nj->ni", Mi, b)
        big = np.abs(x).max(-1)
        bad = ~np.isfinite(big) | (big > 1e7)
        if stop and bad.any():
            return None
        x[bad] = 0.0
        FO, FA, FB, FP, X = x[:, 0:2], x[:, 2:4], x[:, 4:6], x[:, 6:8], x[:, 8]
        on = lambda q: sum([f * (z - TT) for bd, _, f, z in loads if bd == q] + ([dv * X[:, None] * (dz - TT)] if db == q else []), np.zeros((n, 2)))   # noqa: E731
        tilt = on("phi") - FA * (za - TT)
        TO = np.stack([-tilt[:, 1], tilt[:, 0]], -1)                      # z 방향 팔 곱하기 옆 힘
        ax = np.abs(X) * fz
        if fz:                                                            # 앞뒤 몫은 손잡이 자리에서 젖힘(축에서 손잡이 쪽으로 난 팔에 직각인 줄 둘레)
            d = np.stack([u[:, 1], -u[:, 0]], -1) * (X * fz * RH)[:, None]
            TO = np.where((_nrm(TO + d) > _nrm(TO - d))[:, None], TO + d, TO - d)
        MO, MP = _nrm(TO), _nrm(on("roc") + FB * (za - TT))
        mO, mP = RT * _nrm(FO) + MO + ax * HUB_R, RT * _nrm(FP) + MP
        mA, mB = RPA * _nrm(FA), RP * _nrm(FB)
        ok = np.abs(x - prev).max(-1) < 1e-7 * (1 + big)
        if (ok | bad).all():
            break
        prev = x
        for q in (mO, mA, mB, mP):
            q[bad] = 0.0
    good = ok & ~bad
    return dict(X=np.where(good, X, np.nan), good=good, FO=FO, FA=FA, FB=FB, FP=FP, MO=MO, MP=MP)


KEY1, KEY2 = tuple(range(360)), tuple(range(0, 360, 3))


@lru_cache(None)
def dead_points():
    """흔들이가 되돌아서는 두 크랭크 각(도)"""
    out, w = [], frame(KEY1)["w"]["roc"]
    for i in range(360):
        a, b = w[i], w[(i + 1) % 360]
        if a * b <= 0:
            out.append(i + a / (a - b))
    return out


KEYF = tuple(sorted(set(float(a) for a in range(0, 360, 2)) | {round((round(c, 1) + 0.1 * k) % 360, 1) for c in dead_points() for k in range(-60, 61)}))    # 되돌아서는 두 곳 둘레 6도는 0.1도마다


def points(key):
    """손이 잡거나 미는 자리: 이름 → (몸, 점, 도는 쪽, 높이)"""
    t = frame(key)
    unit = lambda v: v / np.maximum(_nrm(v), 1e-12)[:, None]   # noqa: E731
    v2 = (t["vT"] * (L - 100.0) + t["vB"] * (100.0 - LT)) / (L - LT)
    sg = np.where(t["w"]["roc"] >= 0, 1.0, -1.0)[:, None]
    return {"흔들이 끝": ("roc", t["B"], _perp(t["B"], P) * sg, (W0 + ARM_TOP) / 2), "막대의 표시점": ("rod", t["T"], unit(t["vT"]), ZR_), "막대의 흔들이 쪽": ("rod", t["A"] + (t["B"] - t["A"]) * 100.0 / L, unit(v2), ZR_)}


def hand(key, dr, deg=0.0, z=Z_NEAR):
    d = dr * _perp(frame(key)["A"], O)
    c, s_ = math.cos(deg * DEG), math.sin(deg * DEG)
    return ("phi", frame(key)["H"], np.stack([c * d[:, 0] - s_ * d[:, 1], s_ * d[:, 0] + c * d[:, 1]], -1), z)


def locked(mu, deg=0.0, fz=0.0, z=Z_NEAR, za=ZR_, key=None):
    key = key or KEY2
    for dr in (1, -1):
        for nm, (bd, p, v, zz) in points(key).items():
            r = solve(key, mu, dr, [(bd, p, -dr * v, zz)], hand(key, dr, deg, z), za=za, fz=fz, stop=True)
            if r is None or (np.nan_to_num(r["X"], nan=-1.0) <= 0).any():
                return nm
    return None


def lock_mu(**kw):
    lo, hi, at = 0.0, 1.6, None
    while hi - lo > 0.008:
        m = (lo + hi) / 2
        a = locked(m, **kw)
        if a:
            hi, at = m, a
        else:
            lo = m
    return lo


C15 = math.tan(15 * DEG)
PUSHES = {"곧게": [{}], "안팎으로 15도": [dict(deg=15.0), dict(deg=-15.0)], "앞뒤로 15도": [dict(fz=C15)], "안팎과 앞뒤로 함께 15도": [dict(deg=d, fz=C15 * math.sqrt(0.5)) for d in (10.6, -10.6)],
          "막대가 핀의 앞이나 뒤 모서리만 밀 때": [dict(za=Z_R[0]), dict(za=PIN_TOP)], "손잡이 끝만 밀 때": [dict(z=Z_HAND)]}


@lru_cache(None)
def locks():
    """잠기기 시작하는 마찰 계수(3도마다 찾고, 0.77 에서는 1도마다 모두 도는지 따로 확인): 짐이 흔들이 끝·막대의 표시점·막대의 흔들이 쪽 어디 걸려도, 두 방향. 손가락은 손잡이의 막대 바로 앞을(마지막 것은 끝을) 옆으로만 밂.
    돌려줌 ({미는 쪽: 값}, 0.77 에서 잠긴 자리)"""
    return ({k: min(lock_mu(**q) for q in v) for k, v in PUSHES.items()}, [(k, a) for k, v in PUSHES.items() for q in v for a in [locked(LOCK_NEED, key=KEY1, **q)] if a])


DIR8 = [(math.cos(k * math.pi / 4), math.sin(k * math.pi / 4)) for k in range(8)]


@lru_cache(None)
def cases():
    """손 10 N 과 붙잡는 힘 HOLD 까지의 모든 경우: [(이름, 마찰, 풀이, 곱하는 수, 붙잡거나 미는 힘 목록(몸, 점, 힘, 높이))].
    가) 손잡이를 10 N 으로 돌리고 다른 부품을 HOLD 까지 붙잡음, 나) 다른 부품을 10 N 으로 밀고(움직이는 쪽과 여덟 방향) 손잡이를 HOLD 까지 붙잡음. 마찰 0·0.2·0.3·0.5, 두 방향"""
    out = []
    t, n = frame(KEYF), len(KEYF)
    for mu in (0.0, 0.2, 0.3, 0.5):
        for dr in (1, -1):
            for nm, (bd, p, v, z) in points(KEYF).items():
                h = hand(KEYF, dr, z=Z_HAND)
                r = solve(KEYF, mu, dr, [(bd, p, -dr * v, z)], h)
                k = np.where(r["good"], np.minimum(HOLD, HAND / np.maximum(np.abs(r["X"]), 1e-9)), 0.0)
                out.append((f"손잡이를 돌리고 {nm} 붙잡음", mu, r, k, [(bd, p, -dr * v * k[:, None], z), ("phi", t["H"], h[2] * (np.nan_to_num(r["X"]) * k)[:, None], Z_HAND)]))
                for u in [dr * v] + [np.tile(d, (n, 1)) for d in DIR8]:
                    h = hand(KEYF, -dr, z=Z_NEAR)
                    r = solve(KEYF, mu, dr, [(bd, p, u, z)], h)
                    k = np.where(r["good"], np.minimum(HAND, HOLD / np.maximum(np.abs(r["X"]), 1e-9)), 0.0)
                    out.append((f"{nm} 밀고 손잡이를 붙잡음", mu, r, k, [(bd, p, u * k[:, None], z), ("phi", t["H"], h[2] * (np.nan_to_num(r["X"]) * k)[:, None], Z_NEAR)]))
    return out


@lru_cache(None)
def peaks():
    """경우마다 자세마다의 힘을 방향대로 더해 가장 큰 값: ({무엇: 값}, {무엇: (경우, 마찰, 크랭크 각)}). KO·KP 굴대 통 뿌리(턱 앞면)의 휨, KA 크랭크 핀 뿌리(어깨)의 휨, ME 막대 안 휨(표시점 자리·흔들이 쪽 자리), N 막대를 누르는 힘"""
    v, at = {}, {}
    ux = (frame(KEYF)["B"] - frame(KEYF)["A"]) / L
    for nm, mu, r, k, ld in cases():
        kk = k[:, None]
        q = {j: _nrm(r[j]) * k for j in ("FO", "FA", "FB", "FP")}
        q["MO"], q["MP"] = r["MO"] * k, r["MP"] * k
        for key, bd, f0 in (("KO", "phi", -r["FA"]), ("KP", "roc", r["FB"])):
            q[key] = _nrm(f0 * kk * (PIN_TOP - Z_PAD) + sum((f * (z - Z_PAD) for b, _, f, z in ld if b == bd), np.zeros_like(f0)))
        q["KA"] = _nrm(-r["FA"] * kk * (PIN_TOP - SH) + ld[1][2] * (ld[1][3] - SH))
        q["KB"] = _nrm(r["FB"]) * k * (PIN_TOP - SH)
        q["N"] = np.maximum((r["FA"] * ux).sum(-1), (r["FB"] * ux).sum(-1)) * k                      # 크랭크가 막대를 흔들이 쪽으로 누르는 몫
        q["ME"] = np.abs(_x(ux, r["FA"])) * k * LT
        q["MF"] = np.abs(_x(ux, r["FB"])) * k * (L - 100.0)
        for j, x in q.items():
            x = np.where(r["good"], x, 0.0)
            i = int(np.argmax(x))
            if x[i] > v.get(j, -1.0):
                v[j], at[j] = float(x[i]), (nm, mu, KEYF[i])
    return v, at


# ═════════════════ 받침판 꼬치 뽑힘(n134 의 peg_pull_multi 그대로) ═════════════════
def peg_pull_multi(poly, pegs, loads):
    """판은 뒤판에 납작이 대여 있고 꼬치만 판을 붙잡음(뽑는 힘만). loads = [((x, y, z), (Fx, Fy, Fz))] 가 함께 걸릴 때
    판 둘레(볼록 껍질)의 변 하나를 축으로 앞이 들리려 하면 꼬치가 받는 뽑는 힘(굳은 판이 도는 비례 나눔)의 최댓값과 그 변"""
    pts = list(orient(poly.convex_hull).exterior.coords)[:-1]
    Fz = sum(F[2] for _, F in loads)
    best = (Fz / len(pegs) if Fz > 0 else 0.0, "앞으로 곧게")
    for k in range(len(pts)):
        a = np.array([pts[k][0], pts[k][1], 0.0])
        b = np.array([pts[(k + 1) % len(pts)][0], pts[(k + 1) % len(pts)][1], 0.0])
        if np.linalg.norm(b - a) < 1e-6:
            continue
        e = (b - a) / np.linalg.norm(b - a)
        nrm = np.array([-e[1], e[0]])
        M = sum(float(np.dot(e, np.cross(np.array(p, float) - a, np.array(F, float)))) for p, F in loads)
        if M <= 0:
            continue
        ds = [max(float(np.dot(np.array(h) - a[:2], nrm)), 0.0) for h in pegs]
        den = sum(x * x for x in ds)
        T = M * max(ds) / den if den > 0 else float("inf")
        if T > best[0]:
            best = (T, f"변 {k}")
    return best


@lru_cache(None)
def anchor_pull():
    """손 10 N(비스듬한 쪽까지 26 방향, 12 자세)이 손잡이 끝이나 다른 부품 끝에 / 두 손이 버티는 모든 경우(cases 의 힘 그대로, 자세는 4개마다)"""
    plan, pegs = base_plan().simplify(0.2), [K.hole(h) for h in (H_O, H_P) + H_ANCH]
    dirs = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    out = {"손잡이": 0.0, "다른 부품 끝": 0.0, "한 손은 붙잡고 한 손은 돌림": 0.0}
    for k in range(12):
        t = kin(2 * math.pi * k / 12)
        for dv in dirs:
            F = tuple(HAND * x for x in dv)
            out["손잡이"] = max(out["손잡이"], peg_pull_multi(plan, pegs, [((*t["H"], Z_HAND), F)])[0])
            for p, z in ((t["B"], EB0 + SK_CAP), (t["T"], Z_R[1])):
                out["다른 부품 끝"] = max(out["다른 부품 끝"], peg_pull_multi(plan, pegs, [((*p, z), F)])[0])
    for nm, mu, r, kk, ld in cases():
        q = [np.concatenate([np.stack([np.column_stack([p, np.full(len(p), z)]) for _, p, f, z in ld], 1), np.stack([np.column_stack([f, np.zeros(len(f))]) for _, p, f, z in ld], 1)], 2)][0]
        out["한 손은 붙잡고 한 손은 돌림"] = max(out["한 손은 붙잡고 한 손은 돌림"], float(peg_pull_many(plan, pegs, q[:, :, :3], q[:, :, 3:]).max()))
    return out


def peg_pull_many(poly, pegs, Pt, F):
    """peg_pull_multi 를 여러 경우에 한꺼번에: Pt·F = (경우, 힘 수, 3). 같은 식이라 값이 같음(검사에서 몇 경우를 대조)"""
    pts = np.array(orient(poly.convex_hull).exterior.coords)[:-1]
    best = np.maximum(F[:, :, 2].sum(1) / len(pegs), 0.0)
    H_ = np.array(pegs)
    for a, b in zip(pts, np.roll(pts, -1, axis=0)):
        ln = np.linalg.norm(b - a)
        if ln < 1e-6:
            continue
        e = np.array([*(b - a) / ln, 0.0])
        ds = np.maximum((H_ - a) @ np.array([-e[1], e[0]]), 0.0)
        M_ = (np.cross(Pt - np.array([*a, 0.0]), F) @ e).sum(1)
        best = np.maximum(best, np.where(M_ > 0, M_ * ds.max() / (ds ** 2).sum(), 0.0))
    return best


# ═════════════════ 응력 ═════════════════
def _w(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def section_props(poly):
    """단면의 (넓이, 가운데 높이, 관성 모멘트, 아래쪽·위쪽 단면 계수) — n157 과 같은 셈"""
    c = np.asarray(orient(poly).exterior.coords, dtype=float)
    x, y, xn, yn = c[:-1, 0], c[:-1, 1], c[1:, 0], c[1:, 1]
    cr = x * yn - xn * y
    area = cr.sum() / 2.0
    cy = ((y + yn) * cr).sum() / 6.0 / area
    ixx = ((y * y + y * yn + yn * yn) * cr).sum() / 12.0 - area * cy * cy
    return area, cy, ixx, ixx / (cy - y.min()), ixx / (y.max() - cy)


FACE_GAP = (W0 - Z_PAD) + CR_FWD                                                 # 크랭크·흔들이가 앞뒤로 노는 양
TILT = FACE_GAP / (HUB_R + CAP_HW)                                               # 젖혀질 때 받침 턱과 빗장에 걸리는 각(빗장이 좁은 쪽, 가장 큼)
BORE_TILT = 2 * CLR / (TT - W0)                                                  # 구멍 두 끝이 굴대 통에 걸리는 각
R_ROC = ROC + BOSS_R                                                             # 흔들이 끝까지


def bar_load(front=None):
    """빗장 하나가 받는 가장 큰 힘: 두 손이 버틸 때의 젖히는 힘(peaks), 손 10 N 이 부품 끝을 앞으로 당기면서 옆으로 밀 때(n157 bar_force) 가운데 큰 것"""
    v, _ = peaks()
    a = HUB_R + (front or CAP_HW)                    # 뒤 가운데 통 가장자리와 앞 빗장의 닿는 자리
    return max(max(v["MO"], v["MP"]) / a, math.hypot(HAND * (R_ROC + HUB_R), HAND * (Z_R[1] - TT)) / a, math.hypot(HAND * (RH + KNOB_R + HUB_R), HAND * (Z_HAND - TT)) / a)


def bar_stress(n1, n2):
    """(굴대 통 끝 두 뿔 뿌리, 빗장 휨): 뿔은 한쪽이 힘을 다 받고, 비탈이 바깥으로 벌리는 몫까지. 빗장은 끝(CAP_R)이 눌리고, 그때 짝의 팔이 길어진 만큼 힘 n2 가 작음(n157)"""
    ar, cy, _, wl, _ = section_props(circ(TUBE_R).intersection(box(-20.0, SLOT_HW, 20.0, 20.0)))
    horn = n1 / ar + n1 * (math.tan(CONE * DEG) * (CAP0 + CAP_T + BAR_UP - SLOT0) + cy - CAP_HW) / wl
    xe = math.sqrt(TUBE_R ** 2 - SLOT_HW ** 2)
    m = n2 * (CAP_R - xe)
    return horn, max(m / (2 * CAP_HW * CAP_T ** 2 / 6), m * TUBE_R / (xe + TUBE_R) / ((2 * CAP_HW - K.FIT_D) * CAP_T ** 2 / 6))


def section_width(plan, c, ang_deg, lim=22.0):
    """판 위 점 c 를 지나 ang_deg 쪽으로 자른 폭(축에서 lim 까지만 함께 버틴다고 봄)"""
    u = (lim * math.cos(ang_deg * DEG), lim * math.sin(ang_deg * DEG))
    return LineString([(c[0] - u[0], c[1] - u[1]), (c[0] + u[0], c[1] + u[1])]).intersection(plan).length


def hold_skewer():
    """다른 부품을 10 N 으로 밀 때 손잡이를 고리 앞에서 붙잡는 손: (버티는 힘의 최댓값, 미는 쪽을 거슬러 억지로 돌리려면 드는 힘의 최댓값). 앞의 것은 붙잡기만 하는 힘, 뒤의 것은 손 10 N 을 넘으면 손이 못 이김"""
    q = [np.nan_to_num(r["X"]) * k * r["good"] for nm, _, r, k, _ in cases() if "밀고" in nm]
    return max(float(x.max()) for x in q), max(float(-x.min()) for x in q)


ROD_T = Z_R[1] - Z_R[0]
ECC = sum(Z_R) / 2 - Z_R[0]                                                     # 핀이 막대 뒤 모서리만 밀 때 막대 가운데와 어긋난 거리(가장 클 때)


def buckle():
    """막대가 휘어지기 시작하는 힘(양 끝 핀, 얇은 쪽, 탄성 2000 MPa). GLM 이 짠 차분 풀이(172_buckle.py)로 고른 막대를 대조한 식"""
    return math.pi ** 2 * 2000.0 * ROD_M * ROD_T ** 3 / 12 / L ** 2


@lru_cache(None)
def stress_rows():
    v, _ = peaks()
    fit = K.FIT_D
    n1 = bar_load()
    h = lambda z: HAND * (Z_HAND - z)   # noqa: E731
    amp = 1.0 / (1.0 - v["N"] / buckle())                                        # 눌린 막대가 휘며 커지는 몫
    ecc = v["N"] * ECC * amp / (ROD_M * ROD_T ** 2 / 6)
    hole = 2 * TR_H
    wi = ROD_T * (ROD_M ** 3 - hole ** 3) / (6 * ROD_M)                          # 표시점 구멍 자리의 판 안 단면 계수
    pull = HAND * LT * (L - LT) / L / ((ROD_M - hole) * ROD_T ** 2 / 6)
    z1 = PIN_TOP + 0.4
    z2 = z1 + STEP_H
    t1, t2 = END_X - PIN - CLR, END_X - STEP_R                                   # 둥근 끝의 살(가장 얇은 곳)
    eye = 2 * (t1 * (z1 - Z_R[0]) + (t1 + t2) / 2 * (z2 - z1) + t2 * (Z_R[1] - z2))     # 구멍 양옆 살의 넓이
    ta = END_A - PINA - CLR
    eye_a = 2 * (ta * ROD_T - RELIEF * (Z_R[1] - PIN_TOP))
    wall = lambda f, e_: 2.5 * f / e_ + f * ECC / (e_ * ROD_T / 6)   # noqa: E731
    bp = base_plan()
    wd = lambda c: min(section_width(bp, c, a, PAD_R) for a in (0, 45, 90, 135)) * Z_PAD ** 2 / 6   # noqa: E731
    ax_o, ax_p = max(v["KO"], HAND * (RH + KNOB_R), h(Z_PAD)), max(v["KP"], HAND * R_ROC)
    hub = 2 * (HUB_R - TUBE_R - CLR) * (TT - W0) ** 2 / 6
    r4 = (K.FIT_D / 2) ** 2 * math.pi
    w_pin = (math.pi / 4 * (PINA ** 4 - (K.FIT_D / 2) ** 4) - r4 * HAN_E ** 2) / (PINA + HAN_E * r4 / (math.pi * PINA ** 2 - r4))     # 치우친 꼬치 구멍을 뺀 굵은 핀
    m_sp = max(h(KNOB0), max(hold_skewer()) * (Z_NEAR - KNOB0))                 # 두 손이 맞서 손잡이를 거슬러 돌리는 힘까지
    s_sp = m_sp / _w(2 * SPIG_R, fit)
    hs, tk = SPIG_TOP - KNOB0, KNOB_R - SPIG_R - KNOB_FIT                       # 손잡이 통이 기둥 두 끝을 짝으로 누름: 트인 뒤끝이 벌어지는 휨
    mouth = 0.318 * HAND * (Z_HAND - SPIG_TOP + hs / 6) / (2 * hs / 3) * (KNOB_R + SPIG_R) / 2 / (2 * hs / 3 * tk ** 2 / 6)
    return [
        ("크랭크 굴대 통 뿌리", ax_o / _w(2 * TUBE_R, fit), LIM_X),
        ("흔들이 굴대 통 뿌리", ax_p / _w(2 * TUBE_R, fit), LIM_X),
        ("크랭크 핀 뿌리", max(v["KA"], h(SH)) / w_pin, LIM_X),
        ("흔들이 핀 뿌리", v["KB"] / _w(2 * PIN, fit), LIM_X),
        ("굴대 통 끝 뿔", bar_stress(n1, bar_load(CAP_R))[0], LIM_X),
        ("빗장 휨", bar_stress(n1, bar_load(CAP_R))[1], LIM_P),
        ("크랭크·흔들이 구멍 둘레", max(v["MO"], v["MP"], HAND * R_ROC) / hub, LIM_P),
        ("막대의 표시점 자리", max(v["ME"], v["MF"]) / wi + ecc + v["N"] / ((ROD_M - hole) * ROD_T), LIM_P),
        ("막대를 앞으로 당길 때", pull, LIM_P),
        ("막대 구멍 벽(굽은 벽이라 2.5배, 치우친 몫 더함)", max(wall(v["FA"], eye_a), wall(v["FB"], eye)), LIM_P),
        ("표시점 대롱 뿌리", HAND * (Z_R[0] - TUBE_Z) / _w(2 * TR_R, 2 * TR_H), LIM_X),
        ("받침판 판(크랭크 굴대 둘레)", ax_o / wd(O), LIM_P),
        ("받침판 판(흔들이 굴대 둘레)", ax_p / wd(P), LIM_P),
        ("손잡이 기둥 뿌리", s_sp, LIM_X),
        ("손잡이 통의 트인 뒤끝", mouth, LIM_P),
        ("손잡이 통(기둥 끝 바로 앞)", h(SPIG_TOP) / _w(2 * KNOB_R, fit), LIM_X),
        ("손잡이 꼬치(기둥과 함께 휨, 대나무가 5배 뻣뻣)", 5 * s_sp * K.SKEWER_D / 2 / SPIG_R, LIM_SK),
    ]


def ring_loads():
    """막대를 앞에서 막는 것(손잡이 통, 마개 고리)이 받는 앞으로 미는 힘. 막대가 기울어 막는 것의 안쪽 가장자리만 닿고 반대쪽 끝은 어깨 바깥 가장자리에 기댄다고 봄(n169 ring_force), 옆으로 미는 몫이 막대를 굴리는 힘은 어깨와 짝으로.
    돌려줌 {경우: 힘}"""
    ka, kb, up_ = HAN_E + KNOB_R, K.RING_OD / 2, HAND * (Z_R[1] - ZR_)
    fa = peaks()[0]["FA"] * (PIN_TOP - Z_R[0]) / L
    tw = HOLD * (sum(Z_R) / 2 - ZR_)
    return {"막대 왼끝을 당길 때 손잡이 통": math.hypot(HAND * (L + BOSS_R + END_A) / (L + BOSS_R - ka), up_ / (BOSS_A + PINA + CLR + RELIEF)), "막대 오른끝을 당길 때 고리": math.hypot(HAND * (L + BOSS_A + END_X) / (L + BOSS_A - kb), up_ / (BOSS_R + kb)),
            f"막대를 {HOLD:g} 뉴턴으로 붙잡고 억지로 돌릴 때 손잡이 통": tw / (BOSS_A + PINA + CLR + RELIEF) + fa, f"막대를 {HOLD:g} 뉴턴으로 붙잡고 억지로 돌릴 때 고리": tw / (BOSS_R + kb) + fa}


# ═════════════════ 빨리 돌리기(n168 의 셈) ═════════════════
@lru_cache(None)
def inertia():
    """부품마다 (무게 g, 무게중심(부품 자리), 무게중심 둘레 관성 g·mm²). 꽉 찬 무게(1.24)"""
    out = {}
    for k, m in (("phi", crank_local() + knob_local().translate((RH, 0.0, 0.0))), ("rod", rod_local()), ("roc", rock_local())):
        q = K.to_mesh(m)
        out[k] = (q.volume * 1.24e-3, np.array(q.center_mass[:2]), float(q.moment_inertia[2][2]) * 1.24e-3)
    return out


@lru_cache(None)
def fast(rps, mu):
    """1초에 rps 바퀴로 고르게 돌릴 때(무게와 빨라짐을 부품마다 실제로 걸어) 손이 내야 하는 가장 큰 힘(N). 빨라짐은 크랭크 각으로 두 번 미분"""
    om, e = 2 * math.pi * rps, 1e-3
    ph = np.array(KEY1) * DEG
    c = {}
    for sh in (-1, 0, 1):
        T = [kin(float(p + sh * e)) for p in ph]
        for k, org in (("phi", "O"), ("rod", "E"), ("roc", "P")):
            a, o, g = np.array([t[k] for t in T]), np.array([t[org] for t in T]), inertia()[k][1]
            c[(k, sh)] = (a, o + np.stack([np.cos(a) * g[0] - np.sin(a) * g[1], np.sin(a) * g[0] + np.cos(a) * g[1]], -1))
    zc = dict(phi=(W0 + ARM_TOP) / 2, rod=sum(Z_R) / 2, roc=(W0 + ARM_TOP) / 2)
    ld, cp = [], {}
    for k in BODY:
        m, _, J = inertia()[k]
        acc = (c[(k, 1)][1] - 2 * c[(k, 0)][1] + c[(k, -1)][1]) / e ** 2 * om ** 2          # mm/s²
        aa = (_wrap(c[(k, 1)][0] - c[(k, 0)][0]) - _wrap(c[(k, 0)][0] - c[(k, -1)][0])) / e ** 2 * om ** 2
        ld.append((k, c[(k, 0)][1], -m * 1e-6 * (acc + np.array([0.0, 9810.0])), zc[k]))
        cp[k] = -J * 1e-6 * aa
    X = 0.0
    for dr in (1, -1):
        r = solve(KEY1, mu, dr, ld, hand(KEY1, dr), couple=cp)
        if not r["good"].all():
            return 1e9
        X = max(X, float(np.abs(r["X"]).max()))
    return X


# ═════════════════ 놀음 ═════════════════
JO = ("O", "A", "B", "P")


def _jac(ph):
    """마디마다 틈 1 mm 가 표시점을 얼마나 옮기나: {마디: 2x2}"""
    h = 1e-4
    T = lambda off: np.array(kin(ph, off)["T"])   # noqa: E731
    return {j: np.stack([(T({j: u}) - T({j: (-u[0], -u[1])})) / (2 * h) for u in ((h, 0.0), (0.0, h))], 1) for j in JO}


def worst_off(ph, sg, k=1.0, u=None):
    """표시점이 u 쪽(없으면 가는 길 쪽)으로 가장 멀리 가게 네 마디의 틈을 모두 쓴 자리"""
    if u is None:
        u = np.array(kin(ph + 1e-5)["T"]) - np.array(kin(ph - 1e-5)["T"])
    out = {}
    for j, m in _jac(ph).items():
        g = m.T @ np.asarray(u, float)
        out[j] = tuple(sg * k * CLR * g / max(np.linalg.norm(g), 1e-12))
    return out


@lru_cache(None)
def backlash():
    """[(크랭크 각, 손잡이를 붙잡았을 때 표시점이 노는 거리 mm(가장 큰 쪽), 표시점을 붙잡았을 때 손잡이가 헛도는 각 도)]"""
    out = []
    for a in range(0, 360, 5):
        ph = a * DEG
        far = 0.0
        for k in range(12):
            u = np.array([math.cos(k * math.pi / 12), math.sin(k * math.pi / 12)])
            far = max(far, float((np.array(kin(ph, worst_off(ph, 1, u=u))["T"]) - np.array(kin(ph, worst_off(ph, -1, u=u))["T"])) @ u))
        v = (np.array(kin(ph + 1e-5)["T"]) - np.array(kin(ph - 1e-5)["T"])) / 2e-5
        s = np.linalg.norm(v)
        w = float((np.array(kin(ph, worst_off(ph, 1))["T"]) - np.array(kin(ph, worst_off(ph, -1))["T"])) @ v / s)
        out.append((a, far, w / s / DEG))
    return out


PAIRS = (("받침판", "크랭크"), ("크랭크", "막대"), ("막대", "흔들이"), ("받침판", "흔들이"))


@lru_cache(None)
def play_solid():
    """놀음 셈을 실제 입체로 확인: 틈의 0.95배를 쓴 자세에서 겹침 0, 1.3배에서는 네 마디가 모두 파고듦. 또 0.95배 두 자세의 막대 입체에서 대롱 구멍의 가운데를 재어 표시점이 간 거리를 셈과 대조.
    돌려줌 (0.95배 겹침 최대, 어디, 1.3배에서 파고든 부피의 최솟값, 잰 거리와 셈의 차이 최댓값)"""
    st, worst, who, bite, dif = statics(), 0.0, "", 1e9, 0.0
    for a in range(0, 360, 30):
        ph, cs = a * DEG, []
        for sg in (1, -1):
            t = kin(ph, worst_off(ph, sg, 0.95))
            d = {**movers(t), "받침판": st["받침판"], "크랭크 빗장": st["크랭크 빗장"], "흔들이 빗장": st["흔들이 빗장"]}
            v, w = overlaps(d)
            if v > worst:
                worst, who = v, f"{w}(크랭크 {a}도)"
            g = K.D.man_slice(d["막대"], 10.0)
            cs.append(np.array(Polygon(max(getattr(g, "geoms", [g]), key=lambda q: q.area).interiors[0]).centroid.coords[0]))
            d = {**movers(kin(ph, worst_off(ph, sg, 1.3))), "받침판": st["받침판"]}
            bite = min([bite] + [hit(d[p], d[q]) for p, q in PAIRS])
        dif = max(dif, abs(float(np.linalg.norm(cs[0] - cs[1])) - math.dist(kin(ph, worst_off(ph, 1, 0.95))["T"], kin(ph, worst_off(ph, -1, 0.95))["T"])))
    return worst, who, bite, dif


# ═════════════════ 안 빠짐 ═════════════════
def tilt_solid(m, th, az, c):
    """점 c 를 가운데로 수평에서 az 도 쪽 축 둘레로 th(라디안)만큼 기울임"""
    m = m.translate((-c[0], -c[1], -c[2])).rotate((0.0, 0.0, -az)).rotate((th / DEG, 0.0, 0.0)).rotate((0.0, 0.0, az))
    return m.translate(tuple(c))


ARMS = (("크랭크", O), ("흔들이", P))


@lru_cache(None)
def hold_bars():
    """빗장 둘: (놀음만큼 갔을 때 겹침, 부품이 더 앞으로 갈 때 빗장과, 빗장이 앞으로 갈 때 굴대 통의 비탈 홈과, 앞으로 뜬 빗장이 옆으로 갈 때 꼬치와 겹치는 부피의 최솟값)"""
    st, out = statics(), []
    for nm, _ in ARMS:
        bar, sk, base = st[nm + " 빗장"], st[nm + " 축 꼬치"], st["받침판"]
        free, d1 = hit(up(bar, BAR_UP - 0.02), base), 1e9
        for a in range(0, 360, 30):
            m = movers(kin(a * DEG))[nm]
            free = max(free, hit(up(m, CR_FWD - 0.02), up(bar, BAR_UP)), hit(up(m, CR_FWD - 0.02), base))
            d1 = min([d1] + [hit(up(m, CR_FWD + z), up(bar, BAR_UP)) for z in (0.3, 1.0, 2.0, 3.0)])
        d2 = min(hit(up(bar, BAR_UP + z), base) for z in (0.2, 0.6, 1.2, 1.8))
        d3 = min(hit(up(bar, BAR_UP).translate((sg * x, 0.0, 0.0)), sk) for sg in (1, -1) for x in (0.4, 1.0, 2.0, 3.0))
        out.append((free, d1, d2, d3))
    return out


@lru_cache(None)
def hold_rod():
    """막대를 앞으로 옮겨(틈 바로 앞과 바로 뒤에서 봄) 손잡이 통과 고리에 처음 닿는 거리(둘 다)와, 거기서 0.5·1.5 더 갔을 때 저마다 걸리는 부피의 최솟값(36자세, 틈을 다 써서 비킨 네 쪽). 또 한쪽 끝만 들어 올릴 때(반대쪽 어깨 가장자리를 붙박이로) 그쪽 것에 걸리는 부피의 최솟값"""
    far, near_, caught, lift = 0.0, 9.0, 1e9, 1e9
    for a in range(0, 360, 10):
        t = kin(a * DEG)
        d = movers(t)
        psi = t["rod"] / DEG
        ux, uy = math.cos(t["rod"]), math.sin(t["rod"])
        for q, end, piv, az in (("손잡이 통", t["A"], (t["B"][0] + BOSS_R * ux, t["B"][1] + BOSS_R * uy, SH), psi + 90.0), ("마개 고리", t["B"], (t["A"][0] - BOSS_A * ux, t["A"][1] - BOSS_A * uy, SH), psi - 90.0)):
            r = (d["막대"] ^ _cyl(16.0, Z_R[1] - 2.0, Z_R[1] + 1, *end))          # 막는 것에 닿을 수 있는 앞쪽 2 mm 만
            stop = d[q].trim_by_plane((0.0, 0.0, -1.0), -(RING_Z + 1.8))
            _ = r.num_tri(), stop.num_tri()                                             # 잘라 낸 모양을 한 번만 셈
            for k in range(4):
                m = r.translate((CLR * 0.95 * math.cos(k * math.pi / 2), CLR * 0.95 * math.sin(k * math.pi / 2), 0.0))
                z = RING_Z - Z_R[1]
                hi = next((q_ for q_ in (z - 0.02, z + 0.03, z + 0.08, z + 0.2) if hit(up(m, q_), stop) > TOL_V), 9.0)      # 처음 닿는 거리(그 앞에서는 안 닿음)
                far, near_ = max(far, hi), min(near_, hi)
                caught = min([caught] + [hit(up(m, hi + e), stop) for e in (0.5, 1.5)])
            th = (RING_Z - SH - (Z_R[1] - Z_R[0]) + 1.0) / L
            lift = min(lift, hit(tilt_solid(r, th, az, piv), stop))
    return far if near_ > RING_Z - Z_R[1] else 9.0, caught, lift


@lru_cache(None)
def face_first():
    """크랭크와 흔들이를 여덟 방향으로 실제로 기울여, 받침 턱과 빗장에 먼저 걸리고 굴대 통에는 안 걸리는지.
    돌려줌 (빗장 긴 쪽에 걸리는 각의 0.95배까지 기울여 앞뒤로 옮길 때 아무 데도 안 닿는 자리의 겹침 최댓값, TILT 의 1.1배로 기울이면 앞뒤 어디서나 받침 턱·빗장에 걸리는 부피의 최솟값)"""
    st, free, stuck = statics(), 0.0, 1e9
    small = FACE_GAP / (PAD_R + CAP_R)
    for nm, c in ARMS:
        bar = up(st[nm + " 빗장"], BAR_UP)
        m = movers(kin(0.7))[nm]
        pad = _cyl(PAD_R, 0.0, Z_PAD, *c, 96)
        for az in range(0, 360, 45):
            sh = np.linspace(-(W0 - Z_PAD), CR_FWD, 15)
            m1, m2 = tilt_solid(m, 0.95 * small, az, (*c, (W0 + TT) / 2)), tilt_solid(m, 1.1 * TILT, az, (*c, (W0 + TT) / 2))
            free = max(free, min(hit(up(m1, z), bar) + hit(up(m1, z), st["받침판"]) for z in sh))
            stuck = min(stuck, min(hit(up(m2, z), pad) + hit(up(m2, z), bar) for z in sh))
    return free, stuck


def _far(plan, u):
    """모양이 u 쪽으로 가장 멀리 뻗은 거리(원점에서)"""
    return max(x * u[0] + y * u[1] for g in getattr(plan, "geoms", [plan]) for x, y in g.exterior.coords)


@lru_cache(None)
def arm_rod_tilt():
    """팔이 틈만큼 가장 많이 기울 때 어깨 밖의 앞면이 막대 뒷면에 닿는지: 열여섯 방향, 20도마다, 두 팔. 기우는 각 = 앞뒤 틈 나누기 (들리는 쪽 빗장 끝까지 + 눌리는 쪽 받침 턱 위 팔 뒷면 끝까지).
    어깨 한가운데를 붙박이로 기울이고, 막대는 기운 어깨 가장자리에 얹힌 높이. 돌려줌 (겹침 최대, 가장 가까운 거리, 가장 큰 각 도)"""
    v, g, top = 0.0, 9.0, 0.0
    bar = circ(CAP_R).intersection(box(-CAP_R, -CAP_HW, CAP_R, CAP_HW))
    for a in range(0, 360, 20):
        t = kin(a * DEG)
        d = movers(t)
        for nm, c, plan, ang, boss in (("크랭크", t["A"], crank_plan(), t["phi"], BOSS_A), ("흔들이", t["B"], rock_plan(), t["roc"], BOSS_R)):
            m = (d[nm] - _cyl(boss + 0.1, ARM_TOP + 0.01, 60.0, *c, 64)).trim_by_plane((0.0, 0.0, 1.0), ARM_TOP - 5.0)     # 막대에 닿을 수 있는 앞쪽만
            foot = affinity.rotate(plan, ang / DEG, origin=(0, 0)).intersection(circ(PAD_R))
            slab = d["막대"].trim_by_plane((0.0, 0.0, -1.0), -(Z_R[0] + 1.0))                                                # 막대의 뒤쪽 1 mm 와 대롱
            _ = m.num_tri(), slab.num_tri()                                             # 잘라 낸 모양을 한 번만 셈
            for k in range(16):
                az = k * 22.5
                u = (math.cos((az + 90.0) * DEG), math.sin((az + 90.0) * DEG))          # 들리는 쪽
                th = FACE_GAP / (_far(bar, u) + _far(foot, (-u[0], -u[1])))
                q, rod = tilt_solid(m, th, az, (*c, SH)), up(slab, -(Z_R[0] - SH - th * boss) + 0.01)
                v, g, top = max(v, hit(q, rod)), min(g, float(q.min_gap(rod, min(g, 3.0)))), max(top, th / DEG)
    return v, g, top


# ═════════════════ 놀음으로 이웃과 닿나 ═════════════════
JOINTS = {frozenset(p) for p in PAIRS} | {frozenset(p) for p in (("크랭크", "크랭크 빗장"), ("흔들이", "흔들이 빗장"), ("막대", "손잡이 꼬치"), ("막대", "마개 꼬치"), ("막대", "손잡이 통"), ("막대", "마개 고리"),
          ("크랭크", "손잡이 꼬치"), ("크랭크", "손잡이 통"), ("흔들이", "마개 꼬치"), ("흔들이", "마개 고리"), ("손잡이 꼬치", "손잡이 통"), ("마개 꼬치", "마개 고리"))}


def back_low():
    """크랭크·흔들이가 뒤로 젖혀질 때 끝 뒷면이 내려오는 높이(받침 턱 가장자리에 걸려 기움): {부품: z}"""
    th = FACE_GAP / (PAD_R + CAP_HW)
    return {"크랭크": Z_PAD - th * (CR + BOSS_A - PAD_R), "흔들이": Z_PAD - th * (R_ROC - PAD_R)}


@lru_cache(None)
def deltas():
    """부품마다 놀음으로 움직일 수 있는 가장 큰 거리(mm): (옆, 앞, 뒤). 기우는 몫은 부품의 먼 끝에서"""
    d = {k: (0.1, 0.1, 0.1) for k in STATIC}
    d["뒤판"] = d["바닥판"] = d["받침판"] = (0.0, 0.0, 0.0)
    for nm, _ in ARMS:
        d[nm + " 빗장"] = (0.3, BAR_UP, 0.1)
    for nm, r, sk, z1 in (("크랭크", RH + KNOB_R, "손잡이", KNOB_TOP), ("흔들이", R_ROC, "마개", EB0 + SK_CAP)):
        th = FACE_GAP / (PAD_R + CAP_HW)
        d[nm] = (CLR + th * (ARM_TOP - W0), CR_FWD + th * r, W0 - back_low()[nm])
        d[sk + " 꼬치"] = d[sk + (" 통" if sk == "손잡이" else " 고리")] = (CLR + th * (z1 - W0), d[nm][1], d[nm][2])
    d["막대"] = (2 * CLR + TILT * (Z_R[1] - W0), RING_Z - Z_R[1] + max(d["크랭크"][1], d["흔들이"][1]), Z_R[0] - SH)
    return d


@lru_cache(None)
def play_hits():
    """맞닿아 움직이는 짝 밖의 모든 쌍, 한 바퀴 10도마다: 두 부품이 저마다 나쁜 쪽으로 움직인 몫을 한 부품에 몰아 실제 입체를 옮겨 봄(옆으로 여덟 방향, 앞뒤로 0·절반·끝까지). 돌려줌 (겹친 부피의 최댓값, 어디, 살펴본 쌍)"""
    dl, worst, who, seen = deltas(), 0.0, "", set()
    for a in range(0, 360, 10):
        d = all_solids(kin(a * DEG))
        for p, q in itertools.combinations(d, 2):
            if frozenset((p, q)) in JOINTS or (p in STATIC and q in STATIC) or not _bb_hit(d[p], d[q], 6.0) or d[p].min_gap(d[q], 6.0) >= 6.0:
                continue
            seen.add((p, q))
            side = dl[p][0] + dl[q][0]
            for fz in (dl[p][1] + dl[q][2], -(dl[p][2] + dl[q][1])):
                for k, z in itertools.product(range(8), (0.0, 0.5, 1.0)):
                    v = hit(d[p].translate((side * math.cos(k * math.pi / 4), side * math.sin(k * math.pi / 4), z * fz)), d[q])
                    if v > worst:
                        worst, who = v, f"{p}~{q}(크랭크 {a}도)"
    return worst, who, sorted(seen)


# ═════════════════ 손가락 자리 ═════════════════
@lru_cache(None)
def finger_scan():
    best, who = 1e9, ""
    tip = KNOB_TOP
    for a in range(0, 360, 5):
        t = kin(a * DEG)
        fz = _cyl(FING_D / 2, tip - FING_L, tip, *t["H"], 48)
        for k, m in all_solids(t).items():
            if k in ("손잡이 꼬치", "손잡이 통", "크랭크") or not _bb_hit(fz, m, 16.0):
                continue
            g = float(fz.min_gap(m, 16.0))
            if g < best:
                best, who = g, k
    return best, who, tip


# ═════════════════ 조립 길 ═════════════════
@lru_cache(None)
def asm_arms():
    """빗장을 끼울 때의 크랭크(핀이 왼쪽)와 흔들이(핀이 위쪽). 막대도 이 자세에서 얹음"""
    m = movers(kin(PHI_ASM * DEG))
    return m["크랭크"], m["흔들이"]


PHI_SHOW = math.radians(150.0)                    # 다 만든 모습을 그리는 크랭크 각


@lru_cache(None)
def assembly_path():
    """조립 순서대로 움직이며 이미 끼운 것과 겹치는 부피의 최댓값: [(이름, 부피)]"""
    st, t = statics(), kin(PHI_ASM * DEG)
    mv, out = movers(t), []
    most = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])   # noqa: E731
    down = lambda m, oth, z0, step=1.0: max(most(up(m, z), oth) for z in np.arange(0.0, z0 + 0.01, step))   # noqa: E731
    cur = [st["뒤판"], st["바닥판"]]
    out.append(("받침판", down(st["받침판"], cur, 30.0, 2.0)))
    cur.append(st["받침판"])
    for n_ in PEG_NAMES.values():
        out.append(("받침 꼬치", down(st[n_], cur, 40.0, 4.0)))
        cur.append(st[n_])
    c0, r0 = asm_arms()
    for nm, m in (("크랭크", c0), ("흔들이", r0)):
        out.append((nm, down(m, cur, 30.0)))
        cur.append(m)
        out.append((nm + " 빗장을 오른쪽에서", max(most(st[nm + " 빗장"].translate((x, 0.0, 0.0)), cur) for x in np.arange(0.0, 36.1, 0.5))))
        cur.append(st[nm + " 빗장"])
        out.append((nm + " 축 꼬치", down(st[nm + " 축 꼬치"], cur, 40.0, 2.0)))
        cur.append(st[nm + " 축 꼬치"])
    for k in ("막대", "마개 꼬치", "마개 고리", "손잡이 통", "손잡이 꼬치"):
        out.append((k, down(mv[k], cur, 45.0)))
        cur.append(mv[k])
    return out


# ═════════════════ 출력 부품(뽑는 자세) ═════════════════
def _flat(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


base_make = lru_cache(None)(lambda: _flat(base_asm()))
crank_make = lru_cache(None)(lambda: _flat(crank_local()))
rock_make = lru_cache(None)(lambda: _flat(rock_local()))
rod_make = lru_cache(None)(lambda: _flat(rod_local().rotate((180.0, 0.0, 0.0))))
knob_make = lru_cache(None)(lambda: _flat(knob_local().rotate((180.0, 0.0, 0.0))))
bar_make = lru_cache(None)(lambda: _flat(cap_local()))

PARTS = [
    dict(file="172-base.stl", label="받침판(굴대 통 둘과 달걀 홈이 있는 판)", count=1, make=base_make,
         pose="뒤판에 닿는 면을 바닥에 놓고 통이 위로 서게 뽑아요. 통 끝의 홈은 비탈이라 서포트 없이 뽑혀요"),
    dict(file="172-crank.stl", label="크랭크(한 바퀴 도는 짧은 팔)", count=1, make=crank_make, pose="납작한 뒷면을 바닥에 놓고 핀이 위로 서게 뽑아요"),
    dict(file="172-rocker.stl", label="흔들이(날개가 달린 팔)", count=1, make=rock_make, pose="납작한 뒷면을 바닥에 놓고 핀이 위로 서게 뽑아요"),
    dict(file="172-rod.stl", label="막대(대롱이 달린 긴 연결 막대)", count=1, make=rod_make, pose="납작한 앞면을 바닥에 놓고 대롱이 위로 서게 뽑아요. 구멍 속이 비탈이라 서포트 없이 뽑혀요"),
    dict(file="172-knob.stl", label="손잡이 통(크랭크의 가는 기둥에 씌우는 둥근 손잡이)", count=1, make=knob_make, pose="속이 넓은 쪽이 위로 오게 세워 뽑아요. 테두리(브림)를 켜면 안 넘어져요"),
    dict(file="172-bar.stl", label="빗장(문빗장처럼 가로질러 막는 작은 막대)", count=2, make=bar_make, pose="납작하게 놓고 뽑아요"),
]
SKEWERS = [
    dict(len=SK_HAN, count=1, use="손잡이 꼬치(손잡이 통과 크랭크 핀 속 끝까지)", at=[]),
    dict(len=SK_O, count=2, use="굴대 꼬치(빗장과 굴대 통을 지나 뒤판에)", at=[H_O, H_P]),
    dict(len=SK_CAP, count=1, use="마개 꼬치(흔들이 핀 속 끝까지)", at=[]),
    dict(len=SK_AN, count=len(H_ANCH), use="받침판 꼬치(받침판을 지나 뒤판에)", at=list(H_ANCH)),
]
RINGS = {2: 1, 4: 0}
BUY = []


def _cut_text():
    return ", ".join(f"{q['len']} mm {q['count']}개" for q in sorted(SKEWERS, key=lambda q: -q["len"]))


_KS, _BL, CUT_TXT = kin_stats(), backlash(), _cut_text()
LASH_T, LASH_H = max(b for _, b, _ in _BL), max(c for _, _, c in _BL)      # 표시점이 노는 거리, 손잡이가 헛도는 각(가장 클 때)
SWING = _KS["roc"][1] - _KS["roc"][0]

GUIDE = dict(
    principle="크랭크는 축 둘레를 한 바퀴 도는 짧은 팔이에요. 흔들이는 한 바퀴를 다 못 돌고 왔다 갔다 흔들리기만 하는 팔이에요. 긴 막대가 두 팔의 끝을 이어요. "
              "막대의 왼쪽 끝은 크랭크를 따라 동그라미를 그리고, 오른쪽 끝은 흔들이를 따라 둥근 길의 한 토막을 왔다 갔다 해요. "
              f"그 사이에 있는 점은 두 움직임이 섞인 길을 가요. 막대의 왼쪽에서 3분의 1쯤 되는 곳을 보면, 그 점은 한쪽이 뭉툭하고 한쪽이 갸름한 달걀 모양을 그려요. 달걀의 긴 쪽은 {_KS['lng']:.0f} mm예요. "
              "이런 점을 표시점이라고 불러요. 크랭크가 한 바퀴 돌면 표시점도 달걀 길을 꼭 한 바퀴 돌아요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 얇은 고리(2 mm)도 {RINGS[2]}개 준비해요. 자른 끝은 사포로 다듬어요.",
        f"받침판을 뒤판 앞에 대요. 굵은 통 둘이 앞을 보고, 하나는 왼쪽 위에, 하나는 오른쪽 아래에 오게 해요. 달걀 모양 홈도 앞에 보여요. 통은 굴대(부품이 끼워져 도는 기둥)예요. {SK_AN} mm 꼬치 {len(H_ANCH)}개를 받침판 구멍을 지나 {'·'.join(H_ANCH)} 구멍에 꽂아요. "
        "꼬치가 뒤판 뒤로 2 mm 나오게 밀어요.",
        "크랭크를 왼쪽 통에 끼워요. 핀(짧은 기둥)이 앞을 보고 왼쪽에 오게 해요. 그러면 크랭크 옆의 트인 곳이 오른쪽을 봐요. 그리로 빗장(문빗장처럼 가로질러 막는 막대)을 통 끝의 홈에 밀어 넣어요. "
        f"{SK_O} mm 꼬치를 빗장 구멍과 {H_O} 구멍에 꽂아요. 남은 꼬치로 눌러 뒤판 뒤로 2 mm 나오게 해요. 이제 크랭크가 안 빠져요.",
        f"흔들이를 오른쪽 통에 끼워요. 핀이 앞을 보고 위쪽에 오게 해요. 남은 빗장을 오른쪽에서 똑같이 밀어 넣어요. {SK_O} mm 꼬치를 빗장 구멍과 {H_P} 구멍에 꽂고 똑같이 눌러요.",
        "막대의 대롱(속이 빈 짧은 관)이 뒤를 보게 들어요. 대롱에 가까운 쪽 구멍은 크랭크 핀에, 먼 쪽 구멍은 흔들이 핀에 끼워요. 크랭크 핀은 막대를 뚫고 앞으로 나와요. 이때 흔들이 핀이 흔들이 통보다 위쪽에 있어야 해요. 아래쪽에 두면 다른 길을 그려요. "
        f"{SK_CAP} mm 꼬치를 오른쪽 구멍으로 끝까지 밀어 넣어요. 얇은 고리를 끼워요. 고리와 막대 사이는 종이 세 장 두께만큼 띄워요.",
        "크랭크 핀 앞에 가는 기둥이 있어요. 손잡이 통의 넓은 구멍을 그 기둥에 씌우고 핀에 닿을 때까지 밀어요. "
        f"{SK_HAN} mm 꼬치를 손잡이 통의 앞 구멍으로 끝까지 밀어 넣어요. 남은 꼬치로 눌러 꼬치 끝이 통 속에 2 mm 쯤 숨게 해요. 이제 막대가 앞으로 안 빠져요.",
        f"손잡이를 막대 가까이에서 두 손가락으로 쥐고 천천히 돌려요. 손잡이 끝만 밀면 크랭크가 기울어 조금 더 뻑뻑해져요. 어느 쪽으로 돌려도 돼요. 구멍마다 틈이 있어서 손잡이는 {LASH_H:.0f}도쯤 헛돌고 나서 대롱을 움직여요. "
        "앞에서 대롱 구멍을 들여다봐요. 구멍이 받침판의 달걀 홈 위를 따라가요. 도는 동안 막대와 팔 사이에는 손가락을 넣지 않아요.",
    ],
    ask=["대롱이 달걀의 뭉툭한 쪽을 지날 때와 갸름한 쪽을 지날 때 흔들이는 어디에 있나요?",
         "막대의 가운데나 오른쪽 끝에 스티커를 붙이면 그 점은 어떤 길을 갈까요? 먼저 짐작해 보고 돌려 보세요."],
    simplify=[
        f"길이의 비율은 모델(책의 기계를 본뜬 3D 설계) 그대로예요. 크기만 이 사이트의 다른 번호보다 {SC / 50:.2f}배로 키웠어요. 흔들이 축은 구멍에 맞추느라 0.03 mm 옮겼어요. 머리카락보다 가는 차이예요.",
        f"책의 그림에는 손잡이가 없어요. 여기서는 크랭크의 핀에 둥근 손잡이를 씌웠어요. 손잡이는 핀 가운데보다 {HAN_E:g} mm 바깥에 있어서 조금 더 쉽게 돌아가요.",
        "책의 그림은 오른쪽 팔도 크랭크처럼 보여요. 하지만 이 길이로는 오른쪽 팔이 한 바퀴를 다 돌 수 없어서 3D 설계가 흔들이로 풀었고, 여기서도 그대로 따랐어요.",
        "달걀 모양의 점선 대신 받침판에 얕은 홈을 팠어요. 막대에는 뒤로 뻗은 대롱을 달아 표시점이 홈 바로 앞을 지나가요. 대롱은 홈에 닿지 않아요. 홈이 길을 이끄는 것이 아니라 두 팔과 막대가 길을 만들어요.",
        "흔들이에 넓은 날개를 달았어요. 막대와 흔들이 사이의 좁은 틈을 뒤에서 메워 손가락이 끼지 않게 해요. 날개의 가는 틈새들은 흔들이를 가볍게 해요. 움직임은 그대로예요.",
        f"구멍마다 틈이 조금씩 있어요. 틈이 모여서 손잡이를 꽉 잡아도 대롱은 많게는 {LASH_T:.1f} mm쯤 놀아요. 달걀 모양은 그대로예요.",
    ],
    note="여섯 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. "
         "굴대와 핀에는 손 힘이 걸려요. 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 30퍼센트 이상으로 해요. "
         "움직임은 모두 막대와 핀이 직접 전해요. 무게에 맡기는 곳은 없어요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
@lru_cache(None)
def extent():
    bs = [m.bounding_box() for a in range(0, 360, 5) for m in movers(kin(a * DEG)).values()] + [base_asm().bounding_box()]
    return min(b[0] for b in bs), max(b[3] for b in bs), min(b[1] for b in bs), max(b[4] for b in bs)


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
    return out


@lru_cache(None)
def solid_kin_error():
    """실제 입체를 잘라: (핀·굴대 넷과 구멍 벽 사이의 틈이 설계한 틈과 어긋나는 최댓값, 대롱 구멍 가운데가 받침판 홈 가운데 줄에서 벗어난 최댓값, 홈 폭의 어긋남) mm. 24자세"""
    worst, off, st = 0.0, 0.0, statics()["받침판"]
    floor = Polygon(base_plan().exterior).difference(K.D.man_slice(st, Z_BASE - EGG_D / 2))           # 홈 높이에서 빈 곳
    ring = max(getattr(floor, "geoms", [floor]), key=lambda q: q.area)
    mid = Polygon(ring.exterior).buffer(-EGG_W / 2).exterior
    wid = abs(2 * ring.area / (ring.exterior.length + ring.interiors[0].length) - EGG_W)
    for a in range(0, 360, 15):
        d = movers(kin(a * DEG))
        t = kin(a * DEG)
        for pin, hole, z, c, r in ((d["크랭크"], d["막대"], ZR_, t["A"], PINA), (d["흔들이"], d["막대"], ZR_, t["B"], PIN), (st, d["크랭크"], 10.0, O, TUBE_R), (st, d["흔들이"], 10.0, P, TUBE_R)):
            p, h = K.D.man_slice(pin, z).intersection(circ(r + 0.1, c)), K.D.man_slice(hole, z)
            full = Polygon(max(getattr(p, "geoms", [p]), key=lambda q: q.area).exterior).area      # 핀 속 꼬치 구멍은 메워서 셈
            worst = max(worst, abs(p.distance(h) - CLR), abs(full / (math.pi * r * r) - 1.0))
        g = K.D.man_slice(d["막대"], TUBE_Z + 0.5)
        off = max(off, mid.distance(Polygon(max(getattr(g, "geoms", [g]), key=lambda q: q.area).interiors[0]).centroid))
    return worst, off, wid


def check():
    rows = []
    ks = _KS
    lo_x, hi_x, lo_y, hi_y = extent()
    holes = (H_O, H_P) + H_ANCH
    ok = all(K.name_of(*K.hole(n)) == n for n in holes) and lo_x >= K.BOARD_X[0] and hi_x <= K.BOARD_X[1] and hi_y <= K.BOARD_Y[1] and lo_y >= K.BASE_TOP
    rows.append(K.row("자리: 꼬치가 뒤판 구멍에, 움직이는 부품과 받침판이 뒤판 안", ok,
                      f"크랭크 축 {H_O}, 흔들이 축 {H_P}, 받침판 꼬치 {'·'.join(H_ANCH)}. 배율 {SC / 50:.3f}. 흔들이 축의 세로 자리만 모델에서 {abs((M_O1[1] - M_O2[1]) * SC - 50.0):.3f} mm 옮김. "
                      f"한 바퀴 동안 가로 {lo_x:.1f}~{hi_x:.1f}, 세로 {lo_y:.1f}~{hi_y:.1f} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}, {K.BASE_TOP:g}~{K.BOARD_Y[1]:g})"))
    err, off, wid = solid_kin_error()
    ok = abs(ks["wide"] / SC - 1.13) < 0.006 and abs(ks["tall"] / SC - 0.80) < 0.01 and ks["turns"] == 2 and ks["convex"] < 0.5 and ks["ends"][0] / ks["ends"][1] > 1.2 and SWING < 180
    rows.append(K.row("원본과 같은 움직임(설계표 값): 크랭크 한 바퀴에 표시점이 달걀 길을 한 바퀴, 흔들이는 한 번 갔다 옴", ok and err < 0.03,
                      f"달걀 폭 {ks['wide']:.2f}·높이 {ks['tall']:.2f} mm, 배율로 나누면 {ks['wide'] / SC:.3f}·{ks['tall'] / SC:.3f}(설계표 1.13·0.80). 긴 쪽 양끝에서 15퍼센트 들어간 곳의 폭 {ks['ends'][0]:.1f} 과 {ks['ends'][1]:.1f} mm 로 한쪽이 뭉툭함. "
                      f"흔들이 {ks['roc'][0]:.1f}~{ks['roc'][1]:.1f}도, 되돌아서는 곳 {ks['turns']}. 실제 입체를 핀 높이에서 잘라 핀·굴대 네 곳의 틈을 잰 어긋남 최대 {err:.3f} mm(24자세)"))
    rows.append(K.row("표시점 대롱이 받침판의 달걀 홈 위를 따라감(입체에서 잼), 홈에 닿지 않음", off < 0.05 and wid < 0.05 and TUBE_Z - deltas()["막대"][2] - Z_BASE > 0.5,
                      f"24자세에서 대롱 구멍의 가운데가 홈 가운데 줄에서 벗어난 거리 최대 {off:.3f} mm(홈 폭 {EGG_W:g}). 대롱 뒤끝은 받침판에서 {TUBE_Z - Z_BASE:.1f} mm 앞, 막대가 뒤로 놀아도 {TUBE_Z - deltas()['막대'][2] - Z_BASE:.1f} mm 뜸"))
    v1, w1, n1 = nominal_overlaps()
    rows.append(K.row("실제 입체끼리 겹침 0(한 바퀴)", v1 <= TOL_V, f"{n1}자세(5도마다) 모든 부품·꼬치·고리·뒤판·바닥판 쌍 겹침 최대 {v1:.4f} 세제곱 mm {('(' + w1 + ')') if v1 > 1e-6 else ''}"))
    dl = deltas()
    hv, hw, hs = play_hits()
    bl = back_low()
    rows.append(K.row("놀음: 두 부품이 저마다 가장 나쁜 쪽으로 움직이고 기울어도 이웃과 맞닿지 않음", hv <= TOL_V and min(bl.values()) >= Z_BASE + 0.15,
                      "움직일 수 있는 거리(옆·앞·뒤 mm): " + ", ".join(f"{k} {v[0]:.1f}·{v[1]:.1f}·{v[2]:.1f}" for k, v in dl.items() if max(v) > 0.15) + f". 두 부품 몫을 더해 입체를 옆 여덟 방향·앞뒤로 옮긴 겹침 최대 {hv:.4f} {hw}. 6 mm 안에 드는 쌍: "
                      + ", ".join(f"{a}~{b}" for a, b in hs) + ". 팔이 받침 턱에 걸려 뒤로 젖혀져도 끝이 받침판에서 뜨는 높이: " + ", ".join(f"{k} {v - Z_BASE:.2f} mm" for k, v in bl.items())))
    av, ag, at_ = arm_rod_tilt()
    rows.append(K.row("크랭크나 흔들이가 틈만큼 기울어도 막대 뒷면에는 어깨만 닿음(입체를 열여섯 방향으로 기울여 봄)", av <= TOL_V and ag > 0.0, f"어깨를 뺀 앞면과 막대 사이 가장 가까운 거리 {ag:.2f} mm, 겹침 {av:.4f} 세제곱 mm({at_:.2f}도까지, 20도마다)"))
    pv, pw, pb, pd = play_solid()
    rows.append(K.row("헛도는 양을 입체로 재고 학생 글에 적음", f"{LASH_H:.0f}도" in GUIDE["steps"][6] and f"{LASH_T:.1f} mm" in GUIDE["simplify"][5] and pv <= TOL_V and pb > TOL_V and pd < 0.02,
                      f"핀·굴대 네 곳의 틈(한쪽 {CLR:g} mm)을 모두 나쁜 쪽으로 옮긴 자세: 손잡이를 붙잡으면 표시점이 {min(b for _, b, _ in _BL):.2f}~{LASH_T:.2f} mm 놀고, 표시점을 붙잡으면 손잡이가 {min(c for _, _, c in _BL):.1f}~{LASH_H:.1f}도 헛돎. "
                      f"틈의 0.95배를 쓴 실제 입체에서 대롱 구멍 가운데가 옮겨 간 거리는 셈과 {pd:.3f} mm 안에서 같고, 그때 겹침 {pv:.4f} {pw}. 1.3배에서는 네 마디가 모두 {pb:.2f} 세제곱 mm 넘게 파고듦"))
    hb, (rf, rc, rt), (ff_, fs), rl = hold_bars(), hold_rod(), face_first(), ring_loads()
    rows.append(K.row("앞으로 안 빠짐: 크랭크와 흔들이는 뻑뻑한 끼움이 아니라 모양이 막음(입체를 움직여 봄)", all(f <= TOL_V and min(a, b, c) > 0.3 for f, a, b, c in hb),
                      "; ".join(f"{nm}: 앞으로 {CR_FWD:.2f} mm 만 놀고(그때 겹침 {f:.4f}) 더 가면 빗장에 {a:.1f}, 빗장은 통의 비탈 홈에 {b:.1f}, 앞으로 뜬 채 옆으로 가면 굴대 꼬치에 {c:.1f} 세제곱 mm 넘게 걸림" for (nm, _), (f, a, b, c) in zip(ARMS, hb))
                      + f". 굴대 꼬치를 앞으로 당기는 부품은 없고 앞 끝이 통 속 {HEAD_TOP - SK_BACK - SK_O:.1f} mm 에 숨어 손에 안 잡힘"))
    rows.append(K.row(f"막대는 손잡이 통과 고리가 막고, 하나가 받는 힘은 꼬치가 붙잡는 {PEG_PULL / 1.1:.1f} 뉴턴 아래", rf < 0.5 and rc > 0.3 and rt > 0.3 and max(rl.values()) <= PEG_PULL / 1.1 and HAN_E + KNOB_R >= PINA + CLR + RELIEF + 1.5,
                      f"막대를 앞으로 옮기면(36자세, 틈만큼 옆으로 비킨 네 쪽) {rf:.2f} mm 놀고 더 가면 손잡이 통과 고리 저마다에 {rc:.1f} 세제곱 mm 넘게 걸림. 한쪽 끝만 들어 올려도 그쪽 것에 {rt:.1f} 넘게 걸림. "
                      f"손잡이 통은 핀 가운데에서 {HAN_E + KNOB_R:.1f} 까지 뻗어 막대 구멍({PINA + CLR + RELIEF:.1f})보다 큼. 받는 힘(기울어 가장자리만 닿는 것 포함): " + ", ".join(f"{k} {v:.1f}" for k, v in rl.items()) + ". 손으로 손잡이 통을 곧게 당기는 10 뉴턴도 그 아래"))
    rows.append(K.row("팔이 기울 때 굴대 통이 아니라 받침 턱과 빗장이 먼저 받음(힘 풀이의 바탕, 입체를 여덟 방향으로 기울여 봄)", ff_ <= TOL_V and fs > TOL_V and TILT < BORE_TILT,
                      f"턱과 빗장에 걸리는 각 {TILT / DEG:.2f}도까지, 구멍이 통에 걸리는 각 {BORE_TILT / DEG:.2f}도. 걸리기 직전까지 기울여도 안 닿는 자리가 있고(겹침 {ff_:.4f}), 1.1배로 기울이면 앞뒤 어디서나 턱이나 빗장에 {fs:.3f} 세제곱 mm 넘게 걸림"))
    lk, l77 = locks()
    rows.append(K.row(f"어느 자리에서도 안 끼임: 손잡이의 막대 가까이나 끝을 한 손가락으로 옆으로만 밀 때 잠기기 시작하는 마찰 계수 {LOCK_NEED:g} 이상", min(lk.values()) >= LOCK_NEED and not l77 and "막대 가까이" in GUIDE["steps"][6],
                      "모든 접촉에 같은 마찰, 짐은 흔들이 끝·막대의 표시점·막대의 흔들이 쪽 어디에 걸려도, 두 방향: " + ", ".join(f"{k} {v:.3f}" for k, v in lk.items())
                      + f". {LOCK_NEED:g} 에서 1도마다 잠긴 자리 {len(l77)}곳. 학생 글에는 더 잘 도는 막대 가까이를 두 손가락으로 쥐라고 적음"))
    e0 = 0.0
    fk = tuple(range(0, 360, 5))
    sp_ = lambda bd, p, v, key: {"roc": np.abs(frame(key)["w"]["roc"]) * ROC, "rod": np.abs((frame(key)["vT"] if np.allclose(p, frame(key)["T"]) else (frame(key)["vT"] * (L - 100.0) + frame(key)["vB"] * (100.0 - LT)) / (L - LT)) * v).sum(-1)}[bd]   # noqa: E731
    for nm, (bd, p, v, z) in points(fk).items():             # 마찰 0: 손이 한 일 = 짐이 받은 일
        r = solve(fk, 0.0, 1, [(bd, p, -v, z)], hand(fk, 1))
        e0 = max(e0, float(np.abs(r["X"] * RH - sp_(bd, p, v, fk)).max()))
    need = {}
    for mu in (0.2, 0.3, 0.5):
        need[mu] = max(float(np.where(np.isfinite(x), x, 1e9).max()) for dr in (1, -1) for bd, p, v, z in points(KEY1).values() for x in [solve(KEY1, mu, dr, [(bd, p, -dr * v, z)], hand(KEY1, dr))["X"]])
    rows.append(K.row("손 10 뉴턴으로 넉넉히 돌아감(마찰 0.5 에서 1.5배 이상)", HAND / need[0.5] >= 1.5 and e0 < 1e-3,
                      "흔들이 끝·표시점·막대의 흔들이 쪽에 저마다 1 뉴턴 짐(움직이는 부품 무게보다 큼)을 걸 때 드는 손 힘의 최댓값: " + ", ".join(f"마찰 {mu:g} 에서 {v:.2f}" for mu, v in need.items())
                      + f" 뉴턴. 마찰 0 일 때 풀이가 일의 양과 어긋나는 값 {e0:.6f} 뉴턴밀리미터"))
    ff = {(r, mu): fast(r, mu) for r in (1.0, 2.0) for mu in (0.3, 0.5)}
    f77 = fast(2.0, LOCK_NEED)
    gm = sum(v[0] for v in inertia().values())
    rows.append(K.row("1초에 두 바퀴로 돌려도, 손가락 하나가 옆으로만 밀어도 돌아감(부품 무게와 빨라짐을 모두 걸고, 여유는 마찰 0.5 에서 5배·0.77 에서 1.1배 이상)", HAND / ff[(2.0, 0.5)] >= 5.0 and HAND / f77 >= 1.1,
                      ", ".join(f"1초 {r:g}바퀴·마찰 {mu:g} 에서 손 {v:.2f}" for (r, mu), v in ff.items()) + f", 1초 2바퀴·마찰 {LOCK_NEED:g} 에서 {f77:.2f} 뉴턴. 움직이는 부품 무게 {gm:.0f} 그램. 무게에 맡겨 내려가는 부품은 없음"))
    st, (pk, pa), pc = stress_rows(), peaks(), buckle()
    rows.append(K.row(f"부러지지 않음(마찰 0·0.2·0.3·0.5): 층 사이 {LIM_X:.2f}, 층과 나란한 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼 아래", all(a <= b for _, a, b in st) and pc >= 3 * pk["N"],
                      f"경우: 손잡이를 10 뉴턴으로 돌리는데 다른 부품을 {HOLD:g} 뉴턴까지 붙잡음 / 다른 부품을 10 뉴턴으로 여덟 방향으로 미는데 손잡이를 {HOLD:g} 뉴턴까지 붙잡음(가만히 버티는 데는 {hold_skewer()[0]:.0f}, 미는 손을 거슬러 억지로 돌리는 데는 {hold_skewer()[1]:.0f} 뉴턴까지 들고, 손잡이도 이 힘까지 셈에 넣음) / 부품 끝을 앞으로 10 뉴턴 당김. 되돌아서는 두 자리 둘레는 0.1도마다. "
                      + "마디 힘 최대: " + ", ".join(f"{nm} {pk[k]:.0f}" for nm, k in (("크랭크 핀", "FA"), ("흔들이 핀", "FB"), ("크랭크 굴대", "FO"), ("흔들이 굴대", "FP"))) + f" 뉴턴(크랭크 {pa['FA'][2]:.1f}도, {pa['FA'][0]}), 빗장 하나 {bar_load():.0f} 뉴턴. "
                      + "; ".join(f"{nm} {a:.1f}(한계 {b:.1f})" for nm, a, b in st) + f"; 막대가 휘어지기 시작하는 힘 {pc:.0f} 뉴턴(걸리는 힘의 {pc / pk['N']:.1f}배)"))
    ap_ = anchor_pull()
    rng = np.random.default_rng(1)
    pts, fs_ = rng.uniform((-100, 40, 10), (60, 140, 50), (20, 2, 3)), rng.uniform(-10, 10, (20, 2, 3))
    plan, pegs = base_plan().simplify(0.2), [K.hole(h) for h in holes]
    same = max(abs(x - peg_pull_multi(plan, pegs, [(p[0], f[0]), (p[1], f[1])])[0]) for x, p, f in zip(peg_pull_many(plan, pegs, pts, fs_), pts, fs_))
    rows.append(K.row(f"받침판 꼬치({'·'.join(holes)})가 안 뽑힘: 꼬치 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈)", max(ap_.values()) <= PEG_PULL / 1.1 and same < 1e-9,
                      "받침판 둘레의 변마다 들리려 할 때 가장 많이 받는 꼬치: " + ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in ap_.items()) + f". 손 10 뉴턴은 비스듬한 쪽까지 26방향·12자세, 손잡이 높이 {Z_HAND:.1f} mm"))
    fd, fw, ftip = finger_scan()
    rows.append(K.row(f"손잡이: 축에서 18 mm 이상, 8 mm 이상 물림, 앞 끝 {TIP:g} mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상", RH >= 18 and KNOB0 - HB0 >= 8 and HB0 + SK_HAN - SPIG_TOP >= 8 and PIN_TOP - EB0 >= 8 and ftip <= TIP and fd >= FING_NEED,
                      f"축에서 {RH:.1f}, 손잡이 꼬치가 크랭크 속에 {SPIG_TOP - HB0:.1f}·손잡이 통 속에 {HB0 + SK_HAN - SPIG_TOP:.1f} 물림, 마개 꼬치 물림 {PIN_TOP - EB0:.1f}, 손잡이 끝 {ftip:.1f}, 한 바퀴(5도마다) 가장 가까운 것 {fw} {fd:.1f} mm"))
    with ThreadPoolExecutor(4) as ex:
        (pn, cov), pm, pp, (px, _) = ex.map(lambda q: pinch(*q), ((0.0,), (-0.3,), (0.3,), (0.0, False)))
    top = lambda r: max((v["F"] for v in r.values()), default=0.0)   # noqa: E731
    xk, xv = max(((k, v) for k, v in px.items()), key=lambda q: q[1]["F"])
    rows.append(K.row(f"손가락 끼임(공통 셈법): 손 10 뉴턴으로 돌릴 때 지름 16 손가락을 12 mm 까지 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래, 모든 부품이 0.3 mm 작거나 크게 뽑혀도", max(top(pn), top(pm[0]), top(pp[0])) < PINCH_LIM,
                      "윤곽의 1 mm 마다(닫히는 경계와 가장 센 자리는 0.1 mm 마다 다시), 0.5도마다, 두 방향. 닫히는 짝: " + "; ".join(f"{a}~{b} {v['F']:.1f}(크랭크 {v['at'][0] * 0.5:g}도, 자리 {v['pt'][0]:g}, {v['pt'][1]:g}, 벌어진 각 {v['ang']:.0f}도)" for (a, b), v in sorted(pn.items(), key=lambda q: -q[1]["F"]))
                      + f". 0.3 mm 작으면 {top(pm[0]):.1f}, 크면 {top(pp[0]):.1f}. 두 면이 {OPEN_MAX:.0f}도 넘게 벌어진 자리는 밀려나는 것으로 봄. 이미 다른 부품에 덮여서 뺀 자리 {len(cov)}곳(그 부품과의 짝을 같은 셈으로 셈), 안 빼고 세면 가장 센 것이 {xk[0]}~{xk[1]} {xv['F']:.1f}. 그 밖에 뺀 것 없음"))
    ap = assembly_path()
    w = max(v for _, v in ap)
    rows.append(K.row("조립 순서대로 끼울 때 걸리는 데 없음", w <= TOL_V, ", ".join(nm for nm, _ in ap) + f": 겹침 최대 {w:.4f} 세제곱 mm"))
    wl = _walls()
    rows.append(K.row(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면)", min(wl.values()) >= K.MIN_WALL, ", ".join(f"{p['label'].split('(')[0]} {wl[p['file']]:.2f}" for p in PARTS if wl[p['file']] < 90)))
    tips = dict(마개=EB0 + SK_CAP - RING_Z - 2.0)
    parts = all_solids(kin(0.0))
    ok = 1.0 <= KNOB_TOP - HB0 - SK_HAN <= 4.0 and all(v >= 1.0 for v in tips.values()) and all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_BACK == -K.BOARD_T - 2.0 \
        and len([k for k in parts if "꼬치" in k]) == sum(q["count"] for q in SKEWERS) and len([k for k in parts if "고리" in k]) == RINGS[2]
    rows.append(K.row("꼬치 길이 5 mm 단위·15 이상, 뒤판 뒤로 2 mm, 고리 앞으로 1 mm 넘게 나옴, 꼬치와 고리 수가 표와 같음", ok,
                      f"{CUT_TXT}; 고리 앞으로 " + ", ".join(f"{k} {v:.1f}" for k, v in tips.items()) + f"; 얇은 고리 {RINGS[2]}개; 손잡이 꼬치는 통 속 {KNOB_TOP - HB0 - SK_HAN:.0f} mm 에 숨음; 받침판 꼬치는 받침판 앞으로 {SK_BACK + SK_AN - Z_BASE:.0f}. 굴대 꼬치는 빗장 두께 {CAP_T:g} 가운데 {SK_BACK + SK_O - CAP0:.1f} mm 를 지나고, 빗장이 앞으로 떠도 {SK_BACK + SK_O - CAP0 - BAR_UP:.1f} mm 물림"))
    msgs, ok = [], True
    for p in PARTS:
        m = p["make"]()
        b, tm = m.bounding_box(), K.to_mesh(m)
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        oh = float(ar[(nz < -0.72) & (zc > 0.05)].sum())
        wt = _watertight(m)
        ok = ok and wt and oh < 1.0 and max(b[3] - b[0], b[4] - b[1]) <= K.BED - 6 and abs(b[2]) < 1e-6 and len(m.decompose()) == 1
        msgs.append(f"{p['label'].split('(')[0]} {b[3] - b[0]:.0f}, {b[4] - b[1]:.0f}, 높이 {b[5]:.1f}(뜬 면 {oh:.2f})" + ("" if wt else " 물샘"))
    rows.append(K.row("출력: 물샐틈없음, 한 덩어리, 45도 넘게 뜬 면 없음, 출력판 안", ok, "; ".join(msgs)))
    cut_ = sorted((int(a), int(b)) for a, b in re.findall(r"(\d+) mm (\d+)개", GUIDE["steps"][0]))
    used = [int(x) for t_ in GUIDE["steps"][1:] for x in re.findall(r"(\d+) mm 꼬치", t_)]
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and all(q["count"] == len(q["at"]) for q in SKEWERS if q["at"]) and f"{SK_AN} mm 꼬치 {len(H_ANCH)}개" in GUIDE["steps"][1] and cut_ == sorted((q["len"], q["count"]) for q in SKEWERS) \
        and sorted(used) == sorted([SK_AN, SK_O, SK_O, SK_CAP, SK_HAN]) and 5 <= len(GUIDE["steps"]) <= 9 and all(h in GUIDE["steps"][1] for h in H_ANCH) and H_O in GUIDE["steps"][2] and H_P in GUIDE["steps"][3]
    rows.append(K.row("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut_} {used}"))
    return rows


# ═════════════════ 그림 ═════════════════
def front_proj(m):
    """앞에서 본 모양"""
    return K.D.man_project(m)


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


SKC, BARC, RGC = ("#c8a165", "#6b4f2a"), ("#dbe3ec", "#64748b"), ("#e2e8f0", "#475569")
COL = {"받침판": ("#fde3c4", "#b45309"), "크랭크": ("#fbbf24", "#92400e"), "흔들이": ("#93c5fd", "#1e40af"), "막대": ("#fca5a5", "#991b1b"), "크랭크 빗장": BARC, "흔들이 빗장": BARC, "손잡이 통": ("#86efac", "#166534"), "마개 고리": RGC}


def horn_fronts(c):
    """앞에서 본 굴대 통 끝의 두 뿔(빗장 옆을 앞에서 덮음)"""
    y = SLOT_HW - (HEAD_TOP - SLOT1) / math.tan(CONE * DEG)
    return [circ(TUBE_R, c).intersection(box(c[0] - 20, c[1] + a, c[0] + 20, c[1] + b)) for a, b in ((y, 20.0), (-20.0, -y))]


def groove():
    return egg_poly().buffer(EGG_W / 2).difference(egg_poly().buffer(-EGG_W / 2))


def slit_front(ang):
    """앞에서 본 흔들이의 가는 틈새들(흔들이 각 라디안)"""
    return affinity.translate(affinity.rotate(rock_slits(), ang, origin=(0, 0), use_radians=True), *P)


def well(m_plan_c):
    """앞에서 본 우물 테두리"""
    return circ(WELL_R, m_plan_c)


def _paint(f, d, proj, op=0.95):
    for k in ("받침판", *PEG_NAMES.values(), "크랭크", "흔들이", "크랭크 빗장", "크랭크 축 꼬치", "흔들이 빗장", "흔들이 축 꼬치", "막대", "마개 고리", "마개 꼬치", "손잡이 통", "손잡이 꼬치"):
        front = proj is front_proj
        f.path(proj(d[k]), *COL.get(k, SKC), 0.9, 0.72 if front and k == "막대" else op)
        if front and k == "받침판":
            f.path(groove(), "#b45309", "#7c2d12", 0.6, 0.9)
        if front and k in ("크랭크", "흔들이"):
            f.path(well(O if k == "크랭크" else P), "none", "#475569", 0.8, 0.9)
        if front and k == "흔들이":
            f.path(slit_front(kin(PHI_SHOW)["roc"]), "#fde3c4", "#1e40af", 0.7, 1.0)
        if front and k.endswith("빗장"):
            for g in horn_fronts(O if k.startswith("크랭크") else P):
                f.path(g, "#fdba74", "#b45309", 0.9, op)


def draw_assembly():
    f = K.Fig(1200, 740)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 파란 이름 = 꼬치 구멍. 갈색 달걀 = 받침판의 홈. 점선 = 크랭크 핀과 흔들이 핀이 지나가는 길", "s", "start", px=True)
    f.at(400, 640, 3.0)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    t = kin(PHI_SHOW)
    d = all_solids(t)
    _paint(f, d, front_proj)
    f.path(LineString([s["A"] for s in sweep()] + [sweep()[0]["A"]]).buffer(0.05), "none", "#92400e", 1.2, 1.0, dash="4 3")
    f.path(LineString([s["B"] for s in sweep()]).buffer(0.05), "none", "#1e40af", 1.2, 1.0, dash="4 3")
    f.path(circ(TR_R, t["T"]), "#fecaca", "#991b1b", 1.0)
    f.path(circ(TR_H, t["T"]), "#ffffff", "#991b1b", 1.0)
    for h in H_ANCH:
        f.skewer_end(*K.hole(h), h, dy=-6.5)
    A, B, T = t["A"], t["B"], t["T"]
    for (px_, py_), tx, ty, s_ in ((t["H"], -108, 160, "손잡이 통"), (T, -60, 166, "표시점 대롱(막대 뒤로 뻗음)"), (((T[0] + B[0]) / 2 + 8, (T[1] + B[1]) / 2), 14, 160, "막대"), (B, 72, 150, "마개 꼬치와 고리"),
                                   ((O[0] + 6, O[1] - 8), -108, 34, f"크랭크와 빗장({H_O})"), ((P[0] + 4, P[1] + 22), 82, 96, "흔들이"), ((P[0], P[1] - 5), 40, 24, f"빗장과 굴대 꼬치({H_P})"), ((-55, 68), -60, 44, "받침판")):
        f.label(px_, py_, tx, ty, s_, "start")
    f.arc_arrow(O[0], O[1], CR + 13, 195, 265)
    f.text(O[0] - 26, O[1] - 46, "돌려요", "s", "end")
    f.text(800, 96, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(860, 640, 3.0)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    _paint(f, d, side_proj, 0.8)
    for px_, py_, tx, ty, s_ in ((50, A[1], 64, A[1] + 14, "손잡이 통"), (24, B[1] + 5, 44, 156, "막대"), (12, P[1] + 20, 44, 78, "흔들이"), (3, 45, 44, 30, "받침판")):
        f.label(px_, py_, tx, ty, s_, "start")
    K.notes(f, 680, [f"● 손잡이를 한 바퀴 돌리면 흔들이가 {SWING:.0f}도 갔다 오고, 표시점은 폭 {_KS['wide']:.0f} mm, 높이 {_KS['tall']:.0f} mm 달걀 길을 한 바퀴 돌아요.",
                     "● 뒤에서 앞으로: 받침판, 크랭크와 흔들이(우물 속에 빗장), 막대, 고리, 손잡이."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    """GLM 이 짠 부품 그림(172_parts.py)의 자리와 글을 고쳐 씀"""
    g = K.Fig(1180, 760)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    S_ = 2.2

    def put(m, cx, cy, title, lines=()):
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, S_)
        g.text(cx, cy - hh * S_ - 14, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(b[2] + 3.3, b[5] - 0.2, 2.0):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate(lines):
            g.text(cx, cy + hh * S_ + 42 + 15 * i, tx, "s", "middle", px=True)

    put(base_make(), 270, 215, "받침판", (f"굴대 통 지름 {2 * TUBE_R:g}, 통 사이 가로 130·세로 50", f"달걀 홈 폭 {EGG_W:g}, 깊이 {EGG_D:g}. 꼬치 구멍 넷"))
    b = base_asm().bounding_box()
    g.path(affinity.translate(groove(), -(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2), "#7c2d12", "#7c2d12", 0.5, 0.9)
    put(crank_make(), 690, 160, "크랭크", (f"축에서 핀까지 {CR:.1f}, 핀 지름 {2 * PINA:g}", f"핀 앞 가는 기둥 지름 {2 * SPIG_R:g}, 속에 손잡이 꼬치 구멍"))
    put(rock_make(), 980, 170, "흔들이", (f"축에서 핀까지 {ROC:.1f}, 핀 지름 {2 * PIN:g}", f"핀 속에 마개 꼬치 구멍, 가볍게 하는 틈새 폭 {SLIT:g}"))
    put(rod_make(), 300, 560, "막대", (f"구멍 사이 {L:.1f}, 폭 {2 * END_A:g}(가운데 {ROD_M:g}), 두께 {ROD_T:.1f}", f"왼쪽 구멍에서 대롱까지 {LT:.1f}, 대롱 지름 {2 * TR_R:g}"))
    put(bar_make(), 760, 560, "빗장(2개)", (f"길이 {2 * CAP_R:.1f}, 폭 {2 * CAP_HW:.1f}, 두께 {CAP_T:g}",))
    put(knob_make(), 1010, 560, "손잡이 통", (f"지름 {2 * KNOB_R:g}, 높이 {KNOB_TOP - KNOB0:.1f}", f"넓은 구멍 깊이 {SPIG_TOP + 0.3 - KNOB0:.1f}"))
    K.notes(g, 710, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 얇은 것(2 mm) {RINGS[2]}개.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}개" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    t = kin(PHI_ASM * DEG)
    d = {k: front_proj(m) for k, m in all_solids(t).items()}
    c0, r0 = d["크랭크"], d["흔들이"]
    pin = lambda c, r=PIN: circ(r, c)   # noqa: E731
    pegs, T = list(H_ANCH), GUIDE["steps"]
    sl = slit_front(t["roc"])
    o2 = [d["받침판"], groove(), circ(TUBE_R, O), circ(TUBE_R, P)]
    n3, n4 = [c0, pin(t["A"], PINA), pin(t["H"], SPIG_R), d["크랭크 빗장"]] + horn_fronts(O), [r0, sl, pin(t["B"]), d["흔들이 빗장"]] + horn_fronts(P)
    o5 = o2 + n3 + n4
    o6 = o5 + [d["막대"], d["마개 고리"], d["마개 꼬치"]]
    o7 = o6 + [d["손잡이 통"], d["손잡이 꼬치"]]
    bar = [("뒤판", K.BOARD_T, "board"), ("받침판", Z_PAD, "old"), ("팔", TT - Z_PAD, "new"), ("빗장", CAP_T, "new")]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=o2, sk=pegs),
        dict(cap=T[2], new=n3, old=o2, sk=[H_O], sk_old=pegs, arrows=[(O[0] + 42, O[1], O[0] + 17, O[1])], stack=bar, stack_title="굴대 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[3], new=n4, old=o2 + n3, sk=[H_P], sk_old=pegs + [H_O], arrows=[(P[0] + 42, P[1], P[0] + 17, P[1])]),
        dict(cap=T[4], new=[d["막대"], pin(t["A"], PINA), circ(TR_R, t["T"]), d["마개 고리"], d["마개 꼬치"]], old=o5, sk_old=pegs + [H_O, H_P],
             stack=[("흔들이 핀", PIN_TOP - EB0, "old"), ("막대", Z_R[1] - PIN_TOP, "new"), ("틈", RING_Z - Z_R[1], "gap"), ("고리", 2.0, "ring")], stack_title="마개 꼬치 옆모습(왼쪽 뒤, 오른쪽 앞)"),
        dict(cap=T[5], new=[d["손잡이 통"], d["손잡이 꼬치"]], old=o6, sk_old=pegs + [H_O, H_P],
             stack=[("크랭크 핀", KNOB0 - HB0, "old"), ("기둥과 통", SPIG_TOP - KNOB0, "new"), ("손잡이 통", KNOB_TOP - SPIG_TOP, "new")], stack_title="손잡이 꼬치 옆모습(왼쪽 뒤, 오른쪽 앞)"),
        dict(cap=T[6], old=o7, sk_old=pegs + [H_O, H_P], spin=[(O[0], O[1], CR + 13, 200, 290)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T = GUIDE["steps"]
    mv, st = movers(kin(PHI_ASM * DEG)), statics()
    pr = lambda f_, m: dict(kind="print", file=f"172-{f_}.stl", solid=m)   # noqa: E731
    sk = lambda L_, at, m: dict(kind="skewer", len=L_, at=at, solid=m)   # noqa: E731
    ring = lambda m: dict(kind="ring", t=2, solid=m)   # noqa: E731
    return dict(turn=0, view=dict(az=-30, el=16, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"])] + [sk(SK_AN, h, st[n]) for h, n in PEG_NAMES.items()]),
        dict(text=T[2], add=[pr("crank", mv["크랭크"]), pr("bar", st["크랭크 빗장"]), sk(SK_O, H_O, st["크랭크 축 꼬치"])]),
        dict(text=T[3], add=[pr("rocker", mv["흔들이"]), pr("bar", st["흔들이 빗장"]), sk(SK_O, H_P, st["흔들이 축 꼬치"])]),
        dict(text=T[4], add=[pr("rod", mv["막대"]), sk(SK_CAP, "흔들이 핀", mv["마개 꼬치"]), ring(mv["마개 고리"])]),
        dict(text=T[5], add=[pr("knob", mv["손잡이 통"]), sk(SK_HAN, "손잡이 통", mv["손잡이 꼬치"])]),
        dict(text=T[6], add=[]),
    ])
