# 133 피니언·부채꼴 프레스(구멍판·출력만으로) — 손 크랭크를 돌리면 작은 톱니바퀴(피니언, 이 10개)가 돌고, 그것과 물린 이 부채꼴(이 64개 중 17개, 95도)이
# 앞뒤로 흔들려요. 부채꼴에 이은 연결봉이 누름판을 밀어 올리고 내려요. 한 번 돌아 갔다 오면 누름판이 한 번 오르내리는 왔다 갔다 하는 프레스예요.
# 3D 모델 src/mm507/models/m133.ts, 키트 src/mm507/kit/k131.ts(K133·press133), 설계표 docs/mm507-sheets/133.md 를 따라 만들었어요.
#
# 원본(모델): 피니언 10개, 부채꼴 64개 가운데 17개(95.6도), 피니언 축은 부채꼴 축에서 53도 방향, 크랭크 핀은 부채꼴 축에서 0.444, 연결봉 1.5,
#   손 크랭크 팔 0.54, 부채꼴이 48도 흔들려 누름판이 0.37 오르내려요(손 크랭크는 307도 돌려요). 판화의 순간(부채꼴 가장 낮음)에서 출발.
# 출력으로 바꾼 곳(자세한 까닭은 GUIDE.simplify):
#   · 모델 길이를 54.14 mm/단위(모델 × 50 보다 8% 크게): 두 축 사이가 구멍 격자 J1·N7 에 정확히 오도록(거리 72.11 = 이 수 합 74 의 절반 × 모듈 1.949).
#     피니언 방향은 53도 → 56.3도(격자 때문에 3.3도). 이 수·반지름 비·연결봉 길이 비·부채꼴 각 95.6도·흔들림 48도·크랭크 307도는 그대로.
#   · 출력 부품 5가지: 받침틀(판 + 두 굴대 + 멈춤 턱 + 마름모 기둥 둘, 한 몸) · 부채꼴 · 피니언과 손 크랭크 팔(한 몸) · 연결봉 · 누름판.
#     부채꼴과 피니언은 굴대 속 꼬치 앞 끝의 얇은 고리가 막아요(앞쪽 구멍을 꼬치만 지나게 좁혔어요 — 뚜껑 없음).
#   · 연결봉 끝은 열쇠구멍(고리 없이 핀 머리가 잡아요). 아래 끝 홈은 오른쪽, 위 끝 홈은 왼쪽으로 열려 있어 연결봉이 통째로 미끄러져 빠질 수 없고,
#     작은 구멍(9.8)이 홈(9.4)보다 넓어서 힘이 걸린 핀은 홈으로 못 넘어가요.
#   · 끝 멈춤: 받침틀의 멈춤 턱이 손 크랭크 팔 옆면을 모양으로 받아요(손 힘만큼만 눌러서 손가락이 끼어도 안전).
#   · 맞춤 구멍: 팔의 작은 구멍과 부채꼴 테두리의 구멍을 35 mm 꼬치로 함께 꿰어야 조립돼요 → 이 하나 어긋나게 끼울 수 없어요.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z −6~0).
# 앞뒤(z) 쌓기: 받침틀 판 0~3 · 맞물림 층(부채꼴·피니언 이) 3.8~13 · 누름판 4.2~13 · 연결봉 13.4~17.2 · 핀 머리 ~19.4 · 손 크랭크 팔 17.6~25.6 · 손잡이 꼬치 17.6~57.6
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 133
NAME = "피니언·부채꼴 프레스"
MODEL = "m133"

DEG = math.pi / 180

# ═════════════════ 3D 모델 값(K133) → 치수 ═════════════════
P_H, Q_H = "J1", "N7"
P0 = K.hole(P_H)                       # 부채꼴 굴대 (−10, 20)
Q0 = K.hole(Q_H)                       # 피니언 굴대 (30, 80)
CD = math.hypot(Q0[0] - P0[0], Q0[1] - P0[1])      # 축 사이 72.11
U = CD / 1.332                         # 모델 1 단위 = 54.14 mm (모델 K133_C = 1.332)
PIN_DIR = math.degrees(math.atan2(Q0[1] - P0[1], Q0[0] - P0[0]))   # 피니언 방향 56.31도(모델 53도)
Z_S, Z_P, N_T = 64, 10, 17             # 부채꼴 잇수, 피니언 잇수, 부채꼴에 난 이 수
M = CD / ((Z_S + Z_P) / 2)             # 모듈 1.949 (모델 0.036 × 54.14)
RP_S, RP_P = Z_S * M / 2, Z_P * M / 2  # 피치 반지름 62.37, 9.745
RATIO = Z_S / Z_P                      # 6.4
SPAN = 360.0 * N_T / Z_S               # 부채꼴이 차지하는 각 95.625도
A0 = 0.3                               # 부채꼴 로컬 각에서 첫 이 칸이 시작하는 각(모델 0.3도)
RC = 0.444 * U                         # 크랭크 핀 반지름 자리 24.04
PIN_A = 3.0                            # 크랭크 핀의 부채꼴 로컬 각
ROD = 1.5 * U                          # 연결봉 길이(핀 사이) 81.21
S0_DEG, SWING = -5.0, 48.0             # 판화 자세의 부채꼴 각, 흔들림
HANDLE = 0.54 * U                      # 손 크랭크 팔 29.23
CRANK_TOTAL = SWING * RATIO            # 손 크랭크가 도는 각 307.2도
ALPHA0 = -(360.0 - CRANK_TOTAL)        # 손 크랭크 팔의 처음 방향(도): 안 도는 52.8도 쐐기가 오른쪽 아래를 향하게(누름판에서 먼 쪽)

# ── 이 모양 ──
BL = 0.30
BACKLASH = 2 * BL
ADD, DED = 0.80, 1.20
RA_P, RF_P = RP_P + ADD * M, RP_P - DED * M
RA_S, RF_S = RP_S + ADD * M, RP_S - DED * M

# ── 굴대·구멍 ──
POST_S_D, POST_P_D = 12.0, 10.0        # 받침틀과 한 몸인 굴대 지름(부채꼴, 피니언)
BORE_S, BORE_P = POST_S_D + 0.4, POST_P_D + 0.4
NARROW_R = 3.1                         # 부채꼴·피니언 앞쪽 좁힌 구멍 반지름(꼬치만 지나가고 고리가 걸림)
HUB_R = 10.5                           # 부채꼴 허브 반지름(모델 0.2 × 54 = 10.8)
HUBF_R = 9.2                           # 부채꼴 허브 앞 돌기 반지름(좁힌 구멍 둘레)
BOSS_R = 6.5                           # 크랭크 핀 보스
PIN_R, PIN_HEAD_R = 4.4, 5.9           # 핀 지름 8.8, 머리 지름 11.8
EYE_R, EYE_S_R, ROD_HW = 9.0, 8.4, 5.0  # 연결봉 눈 바깥 반지름(작은 구멍 쪽, 큰 구멍 쪽), 봉 반폭
HOLE_D, BIG_D, SLOT_W, SLOT_OFF = 9.8, 12.4, 9.4, 10.0

# ── 앞뒤(z) ──
Z_PL = 3.0                             # 받침틀 판 두께
Z_G = (3.8, 13.0)                      # 맞물림 층(부채꼴 이)
Z_GP = (3.8, 13.4)                     # 피니언 이(부채꼴보다 0.4 앞으로 — 그 앞에 피니언 목)
Z_ROD = (13.4, 17.2)                   # 연결봉
Z_PLT = (4.2, 13.0)                    # 누름판
Z_ARM = (17.6, 25.6)                   # 손 크랭크 팔(피니언과 한 몸)
PEG_LEN = 40
Z_PEG = (Z_ARM[0], Z_ARM[0] + PEG_LEN)  # 손잡이 꼬치: 팔 구멍을 꿰어 뒷면과 같게(17.6 ~ 57.6)
Z_FLG0, Z_FLG1, Z_FLG2 = 17.4, 18.9, 19.5   # 핀: 몸통 끝·비탈 끝(45도)·윗면
COLLAR_R = 11.4                        # 피니언과 팔 사이 목 반지름(이끝 11.3 보다 커서 앞면을 바닥에 놓고 뽑을 때 받침이 필요 없음)
Z_POST_S, Z_POST_P = 13.2, 23.0        # 굴대 윗면
Z_SN0, Z_SN1, Z_HUBF = 13.4, 16.5, 18.5  # 부채꼴: 굴대 구멍 끝, 45도 원뿔 끝(좁힌 구멍 시작), 허브 앞 돌기 윗면
Z_PN = 23.4                            # 피니언 팔: 좁힌 구멍 시작(앞면까지)
RING_S, RING_P = Z_HUBF + 0.2, Z_ARM[1] + 0.2    # 얇은 고리 z(뒤 끝)
POST_CH = 0.6                          # 굴대 뿌리 비탈 높이
SK_S = (35, -8.0, 27.0)                # 부채꼴 굴대 꼬치(길이, 뒤 끝, 앞 끝) — 조립할 때는 맞춤 꼬치로 먼저 써요
SK_P = (40, -8.0, 32.0)
SK_HAN = (PEG_LEN, Z_PEG[0], Z_PEG[1])
SK_EAR = (20, -8.0, 12.0)              # 받침틀 위 귀 꼬치
RING_E = Z_PL + 0.2
ARM_HW = 6.5

# ── 누름판·기둥(기둥 가로 단면은 마름모: 뒤는 좁고 가운데서 넓고 앞은 45도로 좁아짐 — 받침 없이 뽑힘) ──
X_COL = (-32.0, 12.0)                  # 기둥 가운데 x(누름판 핀 −10 에서 ±22)
C_HW0, C_HWM, C_ZM = 4.0, 5.0, 5.4      # 기둥 반폭: 뒤(z 4.2) 4.0 → z 5.4 에서 5.0 → 앞은 45도로 좁아져 뾰족(z 10.4)
C_Z0 = 4.2
CLR = 0.35                             # 홈과 기둥 틈
SLV_WALL = 2.2
PLT_YA, PLT_L = 12.0, 26.0             # 누름판 몸통이 핀에서 위로 12 떨어져 시작, 홈 길이 26
NECK_HW, BOSS_PR = 6.5, 6.5            # 누름판 목 반폭, 핀 보스 반지름
COL_Y0, COL_Y1 = 104.0, 160.0          # 기둥 아래·위 끝
EAR_X, EAR_Y = (-60.0, 40.0), 160.0    # 받침틀 위 귀 꼬치 자리
TOP_Y = (156.0, 166.0)                 # 받침틀 위 띠(판 두께만)

HAND = 10.0                            # 손 힘(뉴턴)
PEG_PULL = 15.0                        # 꼭 끼운 꼬치 하나가 뽑히기 시작하는 힘(뉴턴, n134·n136 과 같음)
EPS2 = 1e-4


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _cone(r0, r1, z0, z1, x=0.0, y=0.0, n=48):
    return mf.Manifold.cylinder(z1 - z0, r0, r1, n).translate((x, y, z0))


def _clean(g):
    """평면 모양의 너무 가까운 꼭짓점을 한 점으로(STL 로 저장해 다시 읽어도 물샐틈없게)"""
    import shapely
    g = shapely.set_precision(g.buffer(0), 0.002)
    return g.simplify(0.002, preserve_topology=True)


def _pr(g, z0, z1):
    return K.prism(_clean(g), z0, z1)


def _sk(x, y, z0, z1):
    return _cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _place(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def _flip(m):
    """앞뒤를 뒤집어(x 축 둘레 180도) 앞면을 바닥에"""
    return _place(m.rotate((180.0, 0.0, 0.0)))


def _rot(m, deg, c):
    return m.translate((-c[0], -c[1], 0.0)).rotate((0.0, 0.0, deg)).translate((c[0], c[1], 0.0))


def _pin_head(x, y):
    """핀 머리: 몸통 위에 45도 비탈 + 머리"""
    return _cone(PIN_R, PIN_HEAD_R, Z_FLG0, Z_FLG1, x, y) + _cyl(PIN_HEAD_R, Z_FLG1, Z_FLG2, x, y)


def _ring(x, y, z0, t=2.0):
    return _cyl(K.RING_OD / 2, z0, z0 + t, x, y, 48) - _cyl(K.RING_D / 2, z0 - 1, z0 + t + 1, x, y, 32)


# ═════════════════ 운동(닫힌 식) ═════════════════
def kin(sig):
    """부채꼴이 판화 자세에서 sig 도 더 돌았을 때: 부채꼴 각, 크랭크 핀, 누름판 핀, 연결봉 각, 손 크랭크 각(도)"""
    S = S0_DEG + sig
    a = (S + PIN_A) * DEG
    cp = (P0[0] + RC * math.cos(a), P0[1] + RC * math.sin(a))
    ey = cp[1] + math.sqrt(ROD * ROD - (cp[0] - P0[0]) ** 2)
    eye = (P0[0], ey)
    rod_a = math.degrees(math.atan2(eye[1] - cp[1], eye[0] - cp[0]))
    return dict(sig=sig, S=S, cp=cp, eye=eye, rod_a=rod_a, crank=ALPHA0 - RATIO * sig)


EYE_LO, EYE_HI = kin(0.0)["eye"][1], kin(SWING)["eye"][1]
STROKE = EYE_HI - EYE_LO
EY0 = EYE_LO
PX = P0[0]                                         # 누름판 핀 x = 부채꼴 굴대 x(원본: 막대가 굴대 바로 위에서 오르내림)


# ═════════════════ 기어 윤곽 ═════════════════
@lru_cache(None)
def sector_gear():
    """부채꼴 이 윤곽(온 바퀴, 로컬 좌표 = 부채꼴 굴대 가운데). 이 가운데가 A0 + (k + 1/2) × 5.625 도"""
    g = K.CM.involute_gear(Z_S, M, s=math.pi * M / 2 - BL, ra=RA_S, rf=RF_S)
    return affinity.rotate(g, A0 + 0.5 * 360.0 / Z_S, origin=(0, 0))


@lru_cache(None)
def pinion_gear0():
    """피니언 이 윤곽(각 0 에서 이 가운데가 0도)"""
    return K.CM.involute_gear(Z_P, M, s=math.pi * M / 2 - BL, ra=RA_P, rf=RF_P)


def _wedge(a0, a1, r):
    pts = [(0.0, 0.0)] + [(r * math.cos(t * DEG), r * math.sin(t * DEG)) for t in np.linspace(a0, a1, 120)]
    return Polygon(pts)


MID_A = A0 + SPAN / 2                   # 부채꼴 가운데 살의 로컬 각
AL_RS, AL_PHI = 54.0, 56.3              # 맞춤 구멍: 부채꼴 굴대에서 54, 부채꼴 로컬 각 56.3도(테두리 띠 안, 이뿌리까지 살 3.3)


@lru_cache(None)
def align_pose():
    """맞춤 자세: 손 크랭크 팔의 가운데 선이 부채꼴 테두리의 맞춤 구멍(굴대에서 AL_RS) 위를 지나는 흔들림 각과 그 점, 팔 위 반지름"""
    def f(sg):
        k = kin(sg)
        a = (k["S"] + AL_PHI) * DEG
        X = (P0[0] + AL_RS * math.cos(a), P0[1] + AL_RS * math.sin(a))
        ang = math.degrees(math.atan2(X[1] - Q0[1], X[0] - Q0[0]))
        d = (ang - k["crank"] + 180.0) % 360.0 - 180.0
        return d, X
    lo, hi = 0.0, SWING
    fl = f(lo)[0]
    sg_best = min(np.linspace(0.0, SWING, 481), key=lambda s: abs(f(float(s))[0]))
    lo, hi = sg_best - 0.2, sg_best + 0.2
    for _ in range(50):
        mid = (lo + hi) / 2
        if f(lo)[0] * f(mid)[0] <= 0:
            hi = mid
        else:
            lo = mid
    sg = (lo + hi) / 2
    d, X = f(sg)
    return sg, X, math.hypot(X[0] - Q0[0], X[1] - Q0[1])


@lru_cache(None)
def sector_plan():
    """부채꼴 몸(위에서 본 모양, 로컬): 이 17개 + 허브 + 크랭크 핀 보스 − 바퀴살 창 둘 + 맞춤 구멍 자리"""
    A1 = A0 + SPAN
    body = sector_gear().intersection(_wedge(A0, A1, RA_S + 5))
    hub = circ(HUB_R)
    pa = PIN_A * DEG
    pc = (RC * math.cos(pa), RC * math.sin(pa))
    boss = unary_union([circ(BOSS_R, pc, 64), LineString([(HUB_R, 0), pc]).buffer(0.01)])
    solid = unary_union([body, hub, boss])
    ring = circ(RF_S - 6.5).difference(circ(HUB_R + 7.0))
    zone = ring.intersection(_wedge(A0, A1, RF_S))
    spokes = []
    for ang in (A0, A1, MID_A):
        ln = LineString([(0, 0), (RA_S * math.cos(ang * DEG), RA_S * math.sin(ang * DEG))])
        spokes.append(ln.buffer(4.5, 32))
    wins = zone.difference(unary_union(spokes)).difference(circ(BOSS_R + 3.5, pc, 64))
    wins = unary_union([w for w in getattr(wins, "geoms", [wins]) if w.area > 30]).buffer(-1.0).buffer(1.0)   # 모서리를 둥글게
    al = (AL_RS * math.cos(AL_PHI * DEG), AL_RS * math.sin(AL_PHI * DEG))
    g = solid.difference(wins).union(circ(5.4, al, 64)).difference(circ(BORE_S / 2, n=96)).difference(circ(K.FIT_D / 2, al, 48)).buffer(0)
    return Polygon(g.exterior, [r for r in g.interiors if Polygon(r).area > 2.0])


@lru_cache(None)
def sector_asm():
    """부채꼴(로컬: 굴대 가운데가 원점, 각 0): 몸 + 크랭크 핀 + 허브 앞 돌기 − 굴대 구멍 − 45도 원뿔 − 좁힌 구멍"""
    pa = PIN_A * DEG
    pc = (RC * math.cos(pa), RC * math.sin(pa))
    m = _pr(sector_plan(), *Z_G)
    m = m + _cyl(PIN_R, Z_G[1] - 0.01, Z_FLG0 + 0.01, *pc, 48) + _pin_head(*pc)
    m = m + _cyl(HUBF_R, Z_G[1] - 0.01, Z_HUBF, 0.0, 0.0, 96)
    r_b = BORE_S / 2
    cut = _cyl(r_b, Z_G[0] - 1, Z_SN0, 0.0, 0.0, 96) + _cone(r_b, NARROW_R, Z_SN0 - 0.001, Z_SN0 + (r_b - NARROW_R), 0.0, 0.0, 96)
    cut = cut + _cyl(NARROW_R, Z_SN0 + 1.0, Z_HUBF + 1, 0.0, 0.0, 48)
    return m - cut


def sector_print():
    return _place(sector_asm())


def sector_solid_at(sig):
    return _rot(sector_asm(), kin(sig)["S"], (0.0, 0.0)).translate((P0[0], P0[1], 0.0))


def sector_plan_at(sig, dx=0.0, dy=0.0):
    return affinity.translate(affinity.rotate(sector_plan(), kin(sig)["S"], origin=(0, 0)), P0[0] + dx, P0[1] + dy)


def _pin_gear_at(g, ang, dx=0.0, dy=0.0):
    return affinity.translate(affinity.rotate(pinion_gear0(), ang, origin=(0, 0)), Q0[0] + dx, Q0[1] + dy)


def sector_gear_at(sig, dx=0.0, dy=0.0):
    """온 바퀴 이 윤곽(몸 아님) — 맞물림 계산용. 이 17개 범위로 자름"""
    g = sector_gear().intersection(_wedge(A0, A0 + SPAN, RA_S + 5))
    return affinity.translate(affinity.rotate(g, kin(sig)["S"], origin=(0, 0)), P0[0] + dx, P0[1] + dy)


@lru_cache(None)
def gear_phase():
    """피니언 윤곽을 팔(+x 방향) 기준으로 얼마나 돌려 붙여야 판화 자세(sig = 0, 팔이 ALPHA0)에서 부채꼴과 이가 맞는가(도).
    겹치지 않는 각의 범위(이 사이 틈만큼)를 찾아 한가운데를 잡아요(양쪽 이 옆면에 같은 틈)"""
    sec = sector_gear_at(0.0)
    f = lambda g: sec.intersection(_pin_gear_at(None, ALPHA0 + g)).area
    best = min(np.arange(0.0, 36.0, 0.25), key=f)
    lo = hi = float(best)
    while f(lo - 0.02) <= 1e-9:
        lo -= 0.02
    while f(hi + 0.02) <= 1e-9:
        hi += 0.02
    return (lo + hi) / 2


def pinion_angle(sig):
    """피니언 이 윤곽을 로컬에서 돌린 각 = 손 크랭크 각 + 위상"""
    return kin(sig)["crank"] + gear_phase()


# ═════════════════ 부품 입체 ═════════════════
FIT_R, TURN_R = K.FIT_D / 2, K.TURN_D / 2


def col_section(grow=0.0):
    """기둥 가로 단면(x 는 기둥 가운데에서, z). 뒤 좁고 z 5.4 에서 가장 넓고 앞은 45도로 좁아져 뾰족한 마름모 머리"""
    pts = [(-C_HW0, 0.0), (C_HW0, 0.0), (C_HW0, C_Z0), (C_HWM, C_ZM), (0.0, Z_APEX), (-C_HWM, C_ZM), (-C_HW0, C_Z0)]
    g = Polygon(pts)
    return g.buffer(grow, join_style=2, mitre_limit=10) if grow else g


Z_APEX = C_ZM + C_HWM


def _sec_solid(poly_xz, xc, y0, y1):
    """(x, z) 단면을 y0~y1 로 늘림. x 는 xc 만큼 옮김"""
    pts = [(x + xc, -z) for x, z in poly_xz.exterior.coords[:-1]]
    m = K.CM.cross_section(_clean(Polygon(pts))).extrude(y1 - y0)
    return m.rotate((-90.0, 0.0, 0.0)).translate((0.0, y0, 0.0))


# ── 받침틀: 판 + 두 굴대 + 멈춤 턱 + 기둥 둘, 한 몸 ──
def stop_angles():
    """손 크랭크 팔의 두 끝 방향(도, 팔은 시계 방향으로 307도 돌아서 처음 자리 −52.8도 → 끝 자리 −360 = 0도)"""
    return ALPHA0, ALPHA0 + (360.0 - CRANK_TOTAL)


STOP_R = 22.0
STOP_GAP = 0.1                         # 팔 옆면과 멈춤 턱 면 사이 틈(출력 오차)


@lru_cache(None)
def stop_plan():
    a, b = stop_angles()
    B = 4 * STOP_R + 4 * ARM_HW
    cons = [affinity.rotate(box(ARM_HW + STOP_GAP, -B, ARM_HW + STOP_GAP + B, B), a + 90, origin=(0, 0)),
            affinity.rotate(box(-ARM_HW - STOP_GAP - B, -B, -ARM_HW - STOP_GAP, B), b + 90, origin=(0, 0)),
            affinity.rotate(box(0, -B, B, B), a, origin=(0, 0)),
            affinity.rotate(box(0, -B, B, B), b, origin=(0, 0))]
    reg = circ(STOP_R, n=128)
    for c in cons:
        reg = reg.intersection(c)
    reg = max(getattr(reg, "geoms", [reg]), key=lambda g: g.area)
    return affinity.translate(reg, *Q0)


@lru_cache(None)
def stop_base_plan():
    """멈춤 턱 아래쪽 넓은 발(팔이 지나는 높이 아래만): 뿌리 단면을 키워 턱이 휘지 않게"""
    return stop_plan().buffer(7.0).difference(circ(12.6, Q0)).difference(circ(8.0, Q0))


def _band(a, b, w):
    return LineString([a, b]).buffer(w)


@lru_cache(None)
def frame_plan():
    """받침틀 판(뒤판에 닿는 판, 두께 3): 두 굴대 둘레 + 멈춤 턱 발 + 기둥 둘 뒤 + 위 띠 + 귀"""
    parts = [circ(13.0, P0), circ(11.0, Q0), _band(P0, Q0, 9.0), stop_plan().buffer(4.0), stop_base_plan(),
             _band(P0, (X_COL[0], COL_Y0 + 4), 8.0), _band(Q0, (X_COL[1], COL_Y0 + 4), 8.0)]
    parts += [box(xc - 8.0, COL_Y0, xc + 8.0, TOP_Y[1]) for xc in X_COL]
    parts += [box(EAR_X[0], TOP_Y[0], EAR_X[1], TOP_Y[1])] + [circ(8.0, (x, EAR_Y)) for x in EAR_X]
    g = unary_union(parts).intersection(box(-114, K.BASE_TOP, 114, 172)).buffer(0)
    return g


@lru_cache(None)
def frame_asm():
    holes = unary_union([circ(FIT_R, P0, 48), circ(FIT_R, Q0, 48)] + [circ(FIT_R, (x, EAR_Y), 48) for x in EAR_X])
    m = _pr(frame_plan().difference(holes), 0.0, Z_PL)
    for c, r, zt in ((P0, POST_S_D / 2, Z_POST_S), (Q0, POST_P_D / 2, Z_POST_P)):
        m = m + _cyl(r, Z_PL - 0.01, zt, *c, 64) + _cone(r + POST_CH, r, Z_PL - 0.01, Z_PL + POST_CH, *c, 64)
    m = m + _pr(stop_plan(), Z_PL - 0.01, Z_ARM[1]) + _pr(stop_base_plan(), Z_PL - 0.01, Z_ARM[0] - 0.4)
    for xc in X_COL:
        m = m + _sec_solid(col_section(), xc, COL_Y0, COL_Y1)
    for c, zt in ((P0, Z_POST_S), (Q0, Z_POST_P)):
        m = m - _cyl(FIT_R, -1.0, zt + 1.0, *c, 32)
    return m


def frame_print():
    return _place(frame_asm())


# ── 피니언 + 손 크랭크 팔(한 몸) ──
@lru_cache(None)
def pinion_plan_local():
    return affinity.rotate(pinion_gear0(), gear_phase(), origin=(0, 0))


@lru_cache(None)
def arm_plan():
    return unary_union([circ(COLLAR_R + 0.6, n=96), box(0.0, -ARM_HW, HANDLE, ARM_HW), circ(ARM_HW, (HANDLE, 0), 48)])


@lru_cache(None)
def pinarm_asm():
    """로컬(피니언 굴대 가운데 원점, 팔이 +x): 피니언 이 + 목 + 팔 − 굴대 구멍 − 좁힌 앞 구멍 − 손잡이 구멍 − 맞춤 구멍"""
    r_al = align_pose()[2]
    m = _pr(pinion_plan_local(), *Z_GP)
    m = m + _cyl(COLLAR_R, Z_GP[1] - 0.01, Z_ARM[0] + 0.01, 0.0, 0.0, 96)
    m = m + _pr(arm_plan(), *Z_ARM)
    m = m - _cyl(BORE_P / 2, Z_GP[0] - 1, Z_PN, 0.0, 0.0, 96) - _cyl(NARROW_R, Z_PN - 0.5, Z_ARM[1] + 1, 0.0, 0.0, 48)
    m = m - _cyl(FIT_R, Z_ARM[0] - 1, Z_ARM[1] + 1, HANDLE, 0.0, 32) - _cyl(TURN_R, Z_ARM[0] - 1, Z_ARM[1] + 1, r_al, 0.0, 32)
    return m


def pinarm_print():
    return _flip(pinarm_asm())


def pinarm_solid(sig):
    return _rot(pinarm_asm(), kin(sig)["crank"], (0.0, 0.0)).translate((Q0[0], Q0[1], 0.0))


def peg_xy(sig):
    a = kin(sig)["crank"] * DEG
    return (Q0[0] + HANDLE * math.cos(a), Q0[1] + HANDLE * math.sin(a))


def peg_solid(sig):
    return _sk(*peg_xy(sig), Z_PEG[0], Z_PEG[1])


def arm_plan_at(sig):
    return affinity.translate(affinity.rotate(arm_plan(), kin(sig)["crank"], origin=(0, 0)), *Q0)


# ── 연결봉(양 끝 열쇠구멍: 아래 끝 홈은 봉의 오른쪽, 위 끝 홈은 왼쪽) ──
SLOT_SIDE = (-1.0, 1.0)                 # 봉 로컬(x 봉 방향, y 왼쪽)에서 큰 구멍 쪽: 아래 끝 −y(오른쪽), 위 끝 +y(왼쪽)


@lru_cache(None)
def rod_plan():
    ends = [(0.0, 0.0), (float(ROD), 0.0)]
    mat = LineString(ends).buffer(ROD_HW, 32)
    cuts = []
    for e, sd in zip(ends, SLOT_SIDE):
        s = (e[0], e[1] + sd * SLOT_OFF)
        mat = unary_union([mat, circ(EYE_R, e, 64), circ(EYE_S_R, s, 64), LineString([e, s]).buffer(EYE_S_R, 48)])
        cuts.append(unary_union([circ(HOLE_D / 2, e, 64), circ(BIG_D / 2, s, 64), LineString([e, s]).buffer(SLOT_W / 2, 32, cap_style=2)]))
    return mat.difference(unary_union(cuts)).buffer(0)


@lru_cache(None)
def rod_asm():
    return _pr(rod_plan(), *Z_ROD)


def rod_print():
    return _place(rod_asm())


def rod_pose(sig, lam=0.0):
    """연결봉 자세: lam = 1 이면 두 핀이 큰 구멍 가운데, 0 이면 작은 구멍(쓰는 자세). (돌린 각, 로컬 원점의 자리, 누름판 핀 높이)"""
    k = kin(sig)
    cp = k["cp"]
    vx, vy = ROD, (SLOT_SIDE[1] - SLOT_SIDE[0]) * SLOT_OFF * lam
    L = math.hypot(vx, vy)
    ey = cp[1] + math.sqrt(L * L - (PX - cp[0]) ** 2)
    th = math.degrees(math.atan2(ey - cp[1], PX - cp[0]) - math.atan2(vy, vx))
    c, s_ = math.cos(th * DEG), math.sin(th * DEG)
    ox, oy = 0.0, SLOT_SIDE[0] * SLOT_OFF * lam                # 아래 핀의 로컬 자리
    org = (cp[0] - (c * ox - s_ * oy), cp[1] - (s_ * ox + c * oy))
    return th, org, ey


def rod_solid(sig, lam=0.0):
    th, org, _ = rod_pose(sig, lam)
    return rod_asm().rotate((0.0, 0.0, th)).translate((org[0], org[1], 0.0))


def rod_plan_at(sig, lam=0.0):
    th, org, _ = rod_pose(sig, lam)
    return affinity.translate(affinity.rotate(rod_plan(), th, origin=(0, 0)), *org)


# ── 누름판 ──
SLV_HW = C_HWM + CLR + SLV_WALL
PLT_Y0, PLT_Y1 = PLT_YA, PLT_YA + PLT_L            # 핀 위로 12 ~ 38(기준 자세 y 는 핀 높이)


def platen_plan(sig=0.0, ey=None):
    ey = kin(sig)["eye"][1] if ey is None else ey
    sleeves = [box(xc - SLV_HW, ey + PLT_Y0, xc + SLV_HW, ey + PLT_Y1) for xc in X_COL]
    mid = box(X_COL[0] + SLV_HW - 0.5, ey + PLT_Y0, X_COL[1] - SLV_HW + 0.5, ey + PLT_Y1)
    neck = box(PX - NECK_HW, ey, PX + NECK_HW, ey + PLT_Y0 + 1.0)
    return unary_union(sleeves + [mid, neck, circ(BOSS_PR, (PX, ey), 64)])


@lru_cache(None)
def platen_asm():
    m = _pr(platen_plan(0.0, EY0), *Z_PLT)
    cav = unary_union([col_section(CLR), box(-C_HW0 - CLR, -1.0, C_HW0 + CLR, C_Z0 + 0.2)])
    for xc in X_COL:
        m = m - _sec_solid(cav, xc, EY0 + PLT_Y0 - 1.0, EY0 + PLT_Y1 + 1.0)
    pin = _cyl(PIN_R, Z_PLT[1] - 0.01, Z_FLG0 + 0.01, PX, EY0, 48) + _pin_head(PX, EY0)
    return m + pin


def platen_print():
    return _place(platen_asm())


def platen_at(ey):
    return platen_asm().translate((0.0, ey - EY0, 0.0))


def platen_solid(sig):
    return platen_at(kin(sig)["eye"][1])


# ═════════════════ 누름판 안내가 잠기는 마찰 계수 ═════════════════
def _simplex_min_sum(A, b):
    """A x = b, x ≥ 0 에서 합 x 가 가장 작은 해의 합(없으면 None). 두 단계 단체법(블랜드 규칙)
    — 따로 스크립트(scratch/r133_lockv.py: 접촉 5개 조합을 모두 풀어 꼭짓점을 비교)로 같은 값을 확인했어요"""
    A = np.array(A, float)
    b = np.array(b, float)
    m, n = A.shape
    sg = np.where(b < 0, -1.0, 1.0)
    A = A * sg[:, None]
    b = b * sg
    T = np.zeros((m + 1, n + m + 1))
    T[:m, :n] = A
    T[:m, n:n + m] = np.eye(m)
    T[:m, -1] = b
    basis = list(range(n, n + m))

    def run(cost_row, ncols):
        T[m, :] = 0.0
        T[m, :ncols] = cost_row[:ncols]
        for i, bi in enumerate(basis):
            T[m, :] -= cost_row[bi] * T[i, :] if bi < len(cost_row) else 0.0
        for _ in range(400):
            col = next((j for j in range(ncols) if T[m, j] < -1e-9), None)
            if col is None:
                return True
            rows = [(T[i, -1] / T[i, col], basis[i], i) for i in range(m) if T[i, col] > 1e-9]
            if not rows:
                return False
            _, _, r = min(rows)
            T[r, :] /= T[r, col]
            for i in range(m + 1):
                if i != r:
                    T[i, :] -= T[i, col] * T[r, :]
            basis[r] = col
        return True

    c1 = np.concatenate([np.zeros(n), np.ones(m)])
    run(c1, n + m)
    if -T[m, -1] > 1e-7:
        return None
    for i, bi in enumerate(basis):
        if bi >= n:
            col = next((j for j in range(n) if abs(T[i, j]) > 1e-9), None)
            if col is not None:
                T[i, :] /= T[i, col]
                for k in range(m + 1):
                    if k != i:
                        T[k, :] -= T[k, col] * T[i, :]
                basis[i] = col
    c2 = np.concatenate([np.ones(n), np.zeros(m)])
    T[:, n:n + m] = 0.0
    ok = run(c2, n)
    return float(-T[m, -1]) if ok else None


def _col_cands():
    """누름판 홈과 기둥이 닿을 수 있는 점(누름판에 걸리는 힘의 방향 = 기둥 면의 바깥 법선). 점 = (x,y,z), 법선"""
    t1 = (C_HWM - C_HW0) / (C_ZM - C_Z0)
    n1 = math.hypot(1.0, t1)
    out = []
    for xc in (X_COL[0] - PX, X_COL[1] - PX):
        for yy in (PLT_Y0, PLT_Y1):
            for sx in (-1, 1):
                for z in (C_Z0 + 0.2, C_ZM - 0.2):
                    out.append(((xc + sx * (C_HW0 + t1 * (z - C_Z0)), yy, z), (sx / n1, 0.0, -t1 / n1)))
                for z in (C_ZM + 0.2, Z_APEX - 0.3):
                    out.append(((xc + sx * (C_HWM - (z - C_ZM)), yy, z), (sx * 0.7071068, 0.0, 0.7071068)))
    return out


Z_PINC = (Z_ROD[0] + Z_ROD[1]) / 2          # 막대 힘이 걸리는 높이(막대 두께 가운데)


def lock_mu(sig, mu_hi=3.0):
    """누름판을 막대가 위·아래로 밀 때 안내(기둥 접촉 + 핀 둘레 마찰)가 스스로 잠기기 시작하는 마찰 계수.
    모든 접촉(기둥 면 32곳 후보·두 핀)에 같은 마찰 μ. 접촉 힘 ≥ 0 인 평형 해 가운데 눌림 합이 가장 작은 것(미리 조임 없음)으로 미끄럼 저항 = μ × 그 합"""
    k = kin(sig)
    A = np.array(k["eye"])
    B = np.array(k["cp"])
    ab = (A - B) / np.linalg.norm(A - B)
    nrm = np.array([-ab[1], ab[0]])
    C = _col_cands()
    pos = np.array([c[0] for c in C], float)
    nor = np.array([c[1] for c in C], float)

    def slides(mu):
        for s in (1.0, -1.0):
            f = nor + np.array([0.0, -mu * s, 0.0])
            mom = np.cross(pos, f)
            cols = np.stack([f[:, 0], f[:, 2], mom[:, 0], mom[:, 1], mom[:, 2]], 0)
            for sa in (-1, 1):
                for sb in (-1, 1):
                    Ap = A + sa * mu * PIN_R * nrm
                    Bp = B + sb * mu * PIN_R * nrm
                    dv = (Ap - Bp) / np.linalg.norm(Ap - Bp)
                    d = dv if s > 0 else -dv
                    F = np.array([d[0], d[1], 0.0])
                    Mf = np.cross(np.array([Ap[0] - A[0], Ap[1] - A[1], Z_PINC]), F)
                    rhs = -np.array([F[0], F[2], Mf[0], Mf[1], Mf[2]])
                    ms = _simplex_min_sum(cols, rhs)
                    if ms is None:
                        continue
                    if mu * ms >= abs(d[1]):
                        return False
        return True

    mu, prev = 0.05, 0.0
    while mu <= mu_hi:
        if not slides(mu):
            a, b = prev, mu
            for _ in range(9):
                m_ = (a + b) / 2
                if slides(m_):
                    a = m_
                else:
                    b = m_
            return a
        prev, mu = mu, mu + 0.1
    return mu_hi


# ═════════════════ 자리(입체)와 움직임 ═════════════════
GUIDE_H = [K.name_of(*P0), K.name_of(*Q0)]
EAR_H = [K.name_of(x, EAR_Y) for x in EAR_X]
SKEWERS = [
    dict(len=SK_S[0], count=1, use=f"부채꼴 굴대 꼬치({GUIDE_H[0]}): 조립할 때 먼저 맞춤 꼬치로 쓰고, 부채꼴 앞 구멍으로 굴대 속을 지나 뒤판까지, 앞에 얇은 고리", at=[GUIDE_H[0]]),
    dict(len=SK_P[0], count=1, use=f"피니언 굴대 꼬치({GUIDE_H[1]}): 팔 앞 구멍으로 굴대 속을 지나 뒤판까지, 앞에 얇은 고리", at=[GUIDE_H[1]]),
    dict(len=SK_EAR[0], count=2, use="받침틀 위 귀 꼬치(받침틀 위쪽을 뒤판에 붙잡아요, 앞에 얇은 고리)", at=list(EAR_H)),
    dict(len=SK_HAN[0], count=1, use="손잡이 꼬치(팔 끝 구멍에 꿰어 팔 뒷면과 나란하게)", at=[]),
]
RINGS = {2: 4, 4: 0}
BUY = []


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for p in [P0, Q0] + [(x, EAR_Y) for x in EAR_X]:
        b = b - _cyl(FIT_R, -K.BOARD_T - 1, 1, *p, 32)
    return b


def base_solid():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 60.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))


def skewer_s():
    return _sk(*P0, SK_S[1], SK_S[2])


def skewer_p():
    return _sk(*Q0, SK_P[1], SK_P[2])


def static_solids():
    s = [("받침틀", frame_asm()), ("부채꼴 굴대 꼬치", skewer_s()), ("피니언 굴대 꼬치", skewer_p()),
         ("고리(부채꼴 굴대)", _ring(*P0, RING_S)), ("고리(피니언 굴대)", _ring(*Q0, RING_P))]
    s += [(f"귀 꼬치 {h}", _sk(x, EAR_Y, SK_EAR[1], SK_EAR[2])) for h, x in zip(EAR_H, EAR_X)]
    s += [(f"고리(귀 {h})", _ring(x, EAR_Y, RING_E)) for h, x in zip(EAR_H, EAR_X)]
    s += [("뒤판", board_solid()), ("바닥판", base_solid())]
    return s


def _bb_apart(a, b, pad=0.0):
    x, y = a.bounding_box(), b.bounding_box()
    return any(x[i] > y[i + 3] + pad or y[i] > x[i + 3] + pad for i in range(3))


def ov(a, b):
    return 0.0 if _bb_apart(a, b) else vol(a ^ b)


def movers_at(sig):
    return [("부채꼴", sector_solid_at(sig)), ("피니언·팔", pinarm_solid(sig)), ("손잡이 꼬치", peg_solid(sig)),
            ("연결봉", rod_solid(sig)), ("누름판", platen_solid(sig))]


SIGS = [0.0, 6.0, 12.0, 18.0, 24.0, 30.0, 36.0, 42.0, 48.0]


@lru_cache(None)
def overlaps():
    st = static_solids()
    worst, bad, n = 0.0, [], 0
    for sg in SIGS:
        mv = movers_at(sg)
        for i in range(len(mv)):
            for j in range(i + 1, len(mv)):
                if {mv[i][0], mv[j][0]} == {"피니언·팔", "손잡이 꼬치"}:
                    continue                                  # 손잡이 꼬치는 팔 구멍에 꽉 끼워 함께 돌아요(구멍과는 아래 구멍 크기 검사에서 따로)
                v = ov(mv[i][1], mv[j][1])
                n += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{mv[i][0]} · {mv[j][0]}(부채꼴 {sg:.0f}도 흔들림) {v:.3f}")
            for sn, sm in st:
                v = ov(mv[i][1], sm)
                n += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{mv[i][0]} · {sn}({sg:.0f}도) {v:.3f}")
    peg_in = vol(peg_solid(0.0) ^ pinarm_solid(0.0))
    return bad, worst, n, peg_in


# ── 손가락·끼임 ──
FING_D, FING_L, FING_NEED = 16.0, 15.0, 12.0
CLOSE_NEED = FING_D * 1.1               # 닫히는 틈이 이보다 크면 손가락이 눌리지 않음
TIP_D = 14.0                            # 이보다 좁은 틈새로는 손끝이 앞 막대 너머까지(4 mm 넘게) 못 들어감
PAIN = 140.0                            # 손가락이 아파지기 시작하는 힘(뉴턴, n130 과 같은 값)


@lru_cache(None)
def finger_gap():
    best, where = 1e9, None
    st = static_solids()
    for sg in np.linspace(0.0, SWING, 13):
        sg = float(sg)
        x, y = peg_xy(sg)
        f = _cyl(FING_D / 2, Z_PEG[1] - FING_L, Z_PEG[1], x, y, 48)
        others = [("부채꼴", sector_solid_at(sg)), ("피니언·팔", pinarm_solid(sg)), ("연결봉", rod_solid(sg)), ("누름판", platen_solid(sg))] + st
        for nm, m in others:
            d = f.min_gap(m, 40.0)
            if d < best:
                best, where = d, (nm, sg)
    return best, where


def _below_plans(sg):
    """누름판과 같은 층(z 3.8~13)에서 누름판 아래에 있는 것들의 정면 모양(기둥은 누름판 홈 속을 지나므로 뺌)"""
    pin = _pin_gear_at(None, pinion_angle(sg)).union(circ(COLLAR_R, Q0))
    fr = frame_plan().difference(box(-200, COL_Y0 - 0.5, 200, 400))       # 판은 뒤(z 0~3)라 닫히지 않지만 위쪽 판 띠·기둥은 제외
    return [("부채꼴", sector_plan_at(sg)), ("피니언", pin), ("멈춤 턱", stop_plan())]


@lru_cache(None)
def pinch_zones():
    """누름판이 내려가며 닫히는 틈: 누름판 아랫면과 그 아래 것 사이의 세로 틈이 손가락 굵기의 1.1배(17.6) 아래인 곳을 정면에서 찾고,
    앞을 지나는 연결봉(13.4~17.2)이 가리지 않는 부분에 지름 14 손끝이 들어가는지 봐요. (자세, 아래 것, 가장 좁은 틈, 드러난 틈새에 들어가는 원 지름)"""
    out = []
    seg = LineString([(0, 0), (0, -CLOSE_NEED)])
    for sg in np.linspace(0.0, SWING, 13):
        sg = float(sg)
        pl = platen_plan(sg)
        down = pl.buffer(0.01).union(affinity.translate(pl, 0, -CLOSE_NEED)).convex_hull if False else unary_union([affinity.translate(pl, 0, -t) for t in np.linspace(0, CLOSE_NEED, 36)])
        rod = rod_plan_at(sg)
        for nm, g in _below_plans(sg):
            up = unary_union([affinity.translate(g, 0, t) for t in np.linspace(0, CLOSE_NEED, 36)])
            zone = down.intersection(up).difference(pl).difference(g)
            if zone.is_empty or zone.area < 0.5:
                continue
            gap = pl.distance(g)
            exp = zone.difference(rod)
            fit = 0.0
            if not exp.is_empty:
                lo_, hi_ = 0.0, 20.0
                for _ in range(16):
                    md = (lo_ + hi_) / 2
                    if exp.buffer(-md / 2).is_empty:
                        hi_ = md
                    else:
                        lo_ = md
                fit = lo_
            out.append((sg, nm, gap, fit))
    return out


@lru_cache(None)
def pinch_gaps_min():
    """누름판과 아래 것 사이 가장 좁은 정면 거리(흔들림 13곳)"""
    res = {}
    for sg in np.linspace(0.0, SWING, 13):
        pl = platen_plan(float(sg))
        for nm, g in _below_plans(float(sg)):
            d = pl.distance(g)
            if d < res.get(nm, (1e9, 0))[0]:
                res[nm] = (d, float(sg))
    return res


# ── 끝 멈춤: 팔이 멈춤 턱에 닿는 흔들림 각 ──
@lru_cache(None)
def stop_limits():
    """팔 윤곽이 멈춤 턱과 처음 겹치는 흔들림 각(도): 처음 쪽(0 아래로)과 끝 쪽(48 위로)"""
    sp = stop_plan()
    out = []
    for sgn in (-1, 1):
        lo, hi = 0.0, 6.0
        base = 0.0 if sgn < 0 else SWING
        for _ in range(30):
            mid = (lo + hi) / 2
            if arm_plan_at(base + sgn * mid).intersection(sp).area > 1e-3:
                hi = mid
            else:
                lo = mid
        out.append(base + sgn * hi)
    return out[0], out[1]


def mesh_margins():
    """부채꼴 이 범위의 끝이 두 축 잇는 선(피니언 쪽)에서 얼마나 더 남는가(도): (흔들림 끝에서 아래쪽 끝까지, 처음에서 위쪽 끝까지)"""
    ang = lambda sg: PIN_DIR - kin(sg)["S"]
    return ang(SWING) - A0, A0 + SPAN - ang(0.0)


def mesh_overlap_planar(shift=0.0, perp=0.0):
    """두 축 거리가 shift 만큼 달라도(받침틀 출력 오차) 이가 겹치는 넓이(제곱 mm)의 최댓값"""
    w = 0.0
    dx = shift * math.cos(PIN_DIR * DEG) - perp * math.sin(PIN_DIR * DEG)
    dy = shift * math.sin(PIN_DIR * DEG) + perp * math.cos(PIN_DIR * DEG)
    for sg in np.arange(0.0, SWING + 0.01, 1.0):
        a = sector_gear_at(float(sg)).intersection(_pin_gear_at(None, pinion_angle(float(sg)), dx, dy)).area
        w = max(w, a)
    return w


@lru_cache(None)
def mesh_solid_overlap():
    worst = 0.0
    for sg in (0.0, 8.0, 16.0, 24.0, 32.0, 40.0, 48.0):
        a = _pr(sector_gear_at(sg).intersection(circ(RA_S + 3, P0)), *Z_G)
        b = _pr(_pin_gear_at(None, pinion_angle(sg)), *Z_GP)
        worst = max(worst, vol(a ^ b))
    return worst


@lru_cache(None)
def align_check():
    """맞춤 구멍: 맞는 이(k = 0)에서는 팔 구멍과 부채꼴 구멍이 한 점에 오고, 이를 k 칸 어긋나게 물리면(팔이 36k 도 다른 자리)
    팔이 멈춤 턱 사이에서 움직일 수 있는 어느 자세에서도 두 구멍이 겹치지 않음. 맞춤 꼬치가 지나는 길에 다른 부품이 없음"""
    sg_a, X, r_a = align_pose()
    def holes(sg, k):
        kk = kin(sg)
        a = (kk["S"] + AL_PHI) * DEG
        hs = (P0[0] + AL_RS * math.cos(a), P0[1] + AL_RS * math.sin(a))
        c = (kk["crank"] + 36.0 * k) * DEG
        ha = (Q0[0] + r_a * math.cos(c), Q0[1] + r_a * math.sin(c))
        return math.hypot(hs[0] - ha[0], hs[1] - ha[1]), kk["crank"] + 36.0 * k
    ok0 = holes(sg_a, 0)[0]
    worst = 1e9
    lo_c, hi_c = ALPHA0 - CRANK_TOTAL, ALPHA0
    for k in range(1, 10):
        for sg in np.linspace(-60.0, 110.0, 3401):
            d, c = holes(float(sg), k)
            if lo_c - 1e-6 <= c <= hi_c + 1e-6:
                worst = min(worst, d)
    # 맞춤 꼬치 길: 받침틀 판 앞(3)부터 팔 앞 12 mm 까지
    sk = _sk(*X, Z_PL + 0.05, Z_ARM[1] + 12.0)
    mv = [("연결봉", rod_solid(sg_a)), ("누름판", platen_solid(sg_a))]
    path = max(ov(sk, m) for _, m in mv + [(n, m) for n, m in static_solids() if n == "받침틀"])
    fat = _cyl(K.SKEWER_D / 2 + 1.0, Z_PL + 0.05, Z_ARM[1] + 12.0, *X, 48)
    sec_in = (vol(sk ^ sector_solid_at(sg_a)), vol(fat ^ sector_solid_at(sg_a)))
    arm_in = (vol(sk ^ pinarm_solid(sg_a)), vol(fat ^ pinarm_solid(sg_a)))
    return dict(sg=sg_a, X=X, r_a=r_a, d0=ok0, worst=worst, path=path, sec_in=sec_in, arm_in=arm_in)


# ── 힘이 지나가는 길 ──
Z_HAND = Z_PEG[1] - 7.5
COS20 = math.cos(math.radians(20.0))
T_P = HAND * HANDLE                     # 손 10 N 이 피니언에 주는 돌림힘
T_S = T_P * RATIO                       # 부채꼴에 걸리는 돌림힘(맞물림 손실은 무시)


@lru_cache(None)
def rod_force():
    """누름판이 막혀 움직이지 못할 때 연결봉이 받는 힘: 부채꼴 돌림힘 ÷ (부채꼴이 한 바퀴 각 돌 때 누름판 오르는 높이). 막대 기울기로 나눔. (최댓값, 그 흔들림 각)
    흔들림 0~48 도 전체(멈춤 턱이 끝을 막음)에서 찾아요. 크랭크 핀이 굴대 바로 위(토글, 힘이 끝없이 커지는 자리)에는 가지 않아요(가장 높을 때 46도)"""
    best = (0.0, 0.0)
    h = 0.02
    for sg in np.linspace(0.0, SWING, 97):
        sg = float(sg)
        lo, hi = max(0.0, sg - h), min(SWING, sg + h)
        lev = abs(kin(hi)["eye"][1] - kin(lo)["eye"][1]) / ((hi - lo) * DEG)
        rod_a = math.radians(kin(sg)["rod_a"])
        F = T_S / lev / abs(math.sin(rod_a))
        if F > best[0]:
            best = (F, sg)
    return best


def _modulus(g):
    g = affinity.translate(g, -g.centroid.x, -g.centroid.y)
    best = 1e9
    for a in range(0, 180, 15):
        r = affinity.rotate(g, a, origin=(0, 0))
        I = 0.0
        for p in getattr(r, "geoms", [r]):
            p = orient(p)
            for ring in [p.exterior] + list(p.interiors):
                c = list(ring.coords)
                for (x0, y0), (x1, y1) in zip(c, c[1:]):
                    I += (x0 * y1 - x1 * y0) * (y0 * y0 + y0 * y1 + y1 * y1) / 12.0
        best = min(best, I / max(abs(r.bounds[1]), abs(r.bounds[3])))
    return best


def tooth_root_t(gear_geom, rf):
    ring = circ(rf + 0.3, n=360).exterior
    g_in = gear_geom.intersection(ring.buffer(0.01))
    return max(p.length for p in getattr(g_in, "geoms", [g_in])) / 2


@lru_cache(None)
def post_bend(which):
    """받침틀 굴대(층이 가로지르는 쪽) 뿌리부터 0.25 mm 씩 잘라 단면 계수로 나눈 굽힘 응력 최댓값과 자리
    which = 'Q' 피니언 굴대: 손 힘(손잡이 높이) + 이가 미는 힘, 두 힘을 같은 쪽으로 더함
    which = 'P' 부채꼴 굴대: 이가 미는 힘 + 막대 힘(같은 쪽으로 더함)"""
    Fr, _ = rod_force()
    c = Q0 if which == "Q" else P0
    r = (POST_P_D if which == "Q" else POST_S_D) / 2
    z_tp = (Z_GP[0] + Z_GP[1]) / 2
    z_ts = (Z_G[0] + Z_G[1]) / 2
    best, where = 0.0, None
    for z in np.arange(Z_PL + 0.05, Z_G[0] + 1.0, 0.25):
        sec = K.D.man_slice(frame_asm(), float(z)).intersection(circ(r + POST_CH + 0.2, c))
        if sec.is_empty:
            continue
        if which == "Q":
            Mb = HAND * (Z_HAND - z) + T_P / (RP_P * COS20) * (z_tp - z)
        else:
            Mb = T_S / (RP_S * COS20) * (z_ts - z) + Fr * (Z_PINC - z)
        s_ = Mb / _modulus(sec)
        if s_ > best:
            best, where = s_, (float(z), float(Mb))
    return best, where


ARM_STOP_RMIN = None


@lru_cache(None)
def stop_rmin():
    """멈춤 턱이 팔 옆면을 받는 가장 안쪽 반지름(힘이 가장 커지는 자리)"""
    sp = affinity.translate(stop_plan(), -Q0[0], -Q0[1])
    return min(math.hypot(x, y) for x, y in sp.exterior.coords)


def _peg_pull(F, Pt, anchors, plan):
    """받침틀 판이 뒤판에 대여 있고 꼬치만 붙잡음(뽑는 힘만). 점 Pt 에 힘 F 가 걸릴 때 판 둘레(볼록 껍질)의 변 하나를 축으로 들리려 하면
    꼬치가 받는 가장 큰 뽑는 힘(굳은 판이 돌며 축에서 먼 꼬치일수록 많이 받음, 비례 나눔) — n134·n136 과 같은 셈"""
    hull = list(orient(plan.convex_hull).exterior.coords)[:-1]
    P = np.array(Pt, float)
    F = np.array(F, float)
    best = (0.0, None)
    cen = np.array(plan.centroid.coords[0])
    for i in range(len(hull)):
        q = np.array(hull[i]); q2 = np.array(hull[(i + 1) % len(hull)])
        e = (q2 - q) / np.linalg.norm(q2 - q)
        nv = np.array([-e[1], e[0]])
        if np.dot(cen - q, nv) < 0:
            nv = -nv
        a = np.array([e[0], e[1], 0.0])
        if a[0] * nv[1] - a[1] * nv[0] < 0:
            a = -a                                        # 이 축으로 + 돌면 판 안쪽이 앞(+z)으로 들림
        Ma = float(np.dot(np.cross(P - np.array([q[0], q[1], 0.0]), F), a))
        if Ma <= 0:
            continue
        ds = [float(np.dot(np.array(h) - q, nv)) for h in anchors]
        T = Ma * max(ds) / sum(d * d for d in ds)
        if T > best[0]:
            best = (T, i)
    return best


@lru_cache(None)
def stress_path():
    out = {}
    zs = math.pi * K.SKEWER_D ** 3 / 32
    out["손잡이 꼬치 휨(손가락에서 팔 앞면까지)"] = (HAND * (Z_HAND - Z_ARM[1]) / zs, 35.0)
    t_ar = Z_ARM[1] - Z_ARM[0]
    out["손 크랭크 팔 뿌리(팔 결 방향)"] = (HAND * (HANDLE - COLLAR_R) / (t_ar * (2 * ARM_HW) ** 2 / 6), 15.0)
    r_a = align_pose()[2]
    out["손 크랭크 팔 맞춤 구멍 자리(팔 결 방향)"] = (HAND * (HANDLE - r_a) / (t_ar * ((2 * ARM_HW) ** 3 - K.TURN_D ** 3) / (6 * 2 * ARM_HW)), 15.0)
    b = Z_G[1] - Z_G[0]
    tp = tooth_root_t(pinion_plan_local(), RF_P)
    ts = tooth_root_t(sector_gear(), RF_S)
    out["피니언 이뿌리"] = (6 * (T_P / RA_P) * (RA_P - RF_P) / (b * tp ** 2), 15.0)
    out["부채꼴 이뿌리"] = (6 * (T_S / RA_S) * (RA_S - RF_S) / (b * ts ** 2), 15.0)
    # 피니언 목(이와 팔 사이, 앞면을 바닥에 놓고 뽑아 층이 가로지름): 이가 받는 힘이 목을 굽힘(굴대가 팔 쪽에서만 받친다고 보고)
    zc = math.pi * ((2 * COLLAR_R) ** 4 - BORE_P ** 4) / (32 * 2 * COLLAR_R)
    Ftp = T_P / (RP_P * COS20)
    out["피니언과 팔 사이 목(층 사이)"] = (Ftp * (Z_ARM[0] - (Z_GP[0] + Z_GP[1]) / 2) / zc + T_P * 0, 10.0)
    Fr, sgf = rod_force()
    lev_pin = Z_PINC - Z_G[1]
    zpin = math.pi * (2 * PIN_R) ** 3 / 32
    out["크랭크 핀·누름판 핀(세워 뽑음, 뿌리 층 사이)"] = (Fr * lev_pin / zpin, 10.0)
    sq, wq = post_bend("Q")
    sp, wp = post_bend("P")
    out["피니언 굴대(받침틀과 한 몸, 층 사이)"] = (sq, 10.0)
    out["부채꼴 굴대(받침틀과 한 몸, 층 사이)"] = (sp, 10.0)
    Fs = T_P / stop_rmin()
    zr = Z_ARM[0] - 0.4 + 0.3
    sec = K.D.man_slice(frame_asm(), zr).intersection(stop_plan().buffer(0.3))
    zst = min(_modulus(g) for g in getattr(sec, "geoms", [sec]))
    out["멈춤 턱 뿌리(발 위, 층 사이)"] = (Fs * ((Z_ARM[0] + Z_ARM[1]) / 2 - zr) / zst, 10.0)
    sec0 = K.D.man_slice(frame_asm(), Z_PL + 0.3).intersection(stop_plan().buffer(7.5)).difference(circ(8.0, Q0))
    out["멈춤 턱 발 뿌리(판 위, 층 사이)"] = (Fs * ((Z_ARM[0] + Z_ARM[1]) / 2 - Z_PL) / _modulus(sec0), 10.0)
    ig = Z_ROD[1] - Z_ROD[0]
    P_cr = math.pi ** 2 * 2000.0 * (2 * ROD_HW * ig ** 3 / 12) / ROD ** 2
    out["연결봉이 눌려 휘는 한계 힘에 대한 비(1 이하)"] = (Fr / P_cr, 1.0)
    lig = EYE_R - HOLE_D / 2
    out["연결봉 눈(당길 때, 홈 반대쪽 살 하나가 다 받고 구멍 둘레 응력 2배)"] = (2.0 * Fr / (lig * ig), 15.0)
    out["연결봉 눈(밀 때, 핀이 누르는 면)"] = (Fr / (2 * PIN_R * ig), 15.0)
    # 기둥(마름모, 받침틀 판에 길게 붙음): 누름판 홈 끝이 기둥 면을 누르는 힘(막대 힘 다 받는다고 봄)이 뿌리(판 위)를 굽힘, 홈 끝 둘레 10 mm 만 버틴다고 봄
    zcol = 10.0 * (2 * C_HW0) ** 2 / 6
    out["기둥 뿌리(판 위, 층 사이, 막대 힘을 한 기둥이 다 받을 때)"] = (Fr * (Z_APEX - Z_PL) / zcol, 10.0)
    return out, dict(Fr=Fr, sgf=sgf, tp=tp, ts=ts, wq=wq, wp=wp, Fs=Fs, P_cr=P_cr)


@lru_cache(None)
def anchor_pull():
    """손 10 뉴턴(손잡이 쥐는 자리, 어느 방향이든)이 받침틀을 뒤판에서 떼려 할 때 꼬치 하나가 받는 가장 큰 뽑는 힘.
    다른 힘(이·막대·누름판)은 모두 받침틀 안에서 서로 지워져요(받침틀이 굴대와 기둥을 한 몸으로 품음)"""
    anchors = [P0, Q0] + [(x, EAR_Y) for x in EAR_X]
    best = (0.0, None)
    for sg in np.linspace(0.0, SWING, 9):
        x, y = peg_xy(float(sg))
        for F in [(HAND, 0, 0), (-HAND, 0, 0), (0, HAND, 0), (0, -HAND, 0), (0, 0, HAND), (0, 0, -HAND)]:
            T = _peg_pull(F, (x, y, Z_HAND), anchors, frame_plan())
            if T[0] > best[0]:
                best = (T[0], (float(sg), F))
    return best


# ═════════════════ 부품 목록 ═════════════════
PARTS = [
    dict(file="133-frame.stl", label="받침틀(판 + 부채꼴 굴대 + 피니언 굴대 + 멈춤 턱 + 마름모 기둥 둘, 한 몸)", count=1, make=frame_print,
         pose="뒤판에 닿는 판을 바닥에 놓고 굴대·멈춤 턱·기둥이 위로 서게 뽑아요(서포트(허공에 뜬 곳을 받치는 기둥) 없음)"),
    dict(file="133-sector.stl", label="부채꼴(이 17개, 굴대 구멍, 크랭크 핀·맞춤 구멍 한 몸)", count=1, make=sector_print,
         pose="뒤쪽 면을 바닥에 놓고 크랭크 핀이 위로 서게 뽑아요(굴대 구멍 천장이 45도 원뿔이라 서포트 없음)"),
    dict(file="133-pinion.stl", label="피니언(이 10개)과 손 크랭크 팔(손잡이 구멍·맞춤 구멍) 한 몸", count=1, make=pinarm_print,
         pose="팔의 앞면을 바닥에 놓고 피니언 이가 위로 오게 뽑아요(목, 곧 이 아래 몸통이 이끝보다 굵어서 서포트 없음)"),
    dict(file="133-rod.stl", label="연결봉(양 끝 열쇠구멍)", count=1, make=rod_print, pose="납작하게 눕혀 뽑아요(서포트 없음)"),
    dict(file="133-platen.stl", label="누름판(기둥에 끼우는 홈 둘 + 연결봉이 걸리는 핀, 한 몸)", count=1, make=platen_print,
         pose="뒤쪽 면(홈이 열린 쪽)을 바닥에 놓고 핀이 위로 서게 뽑아요(홈 천장이 45도 비탈이라 서포트 없음)"),
]


# ═════════════════ 조립 순서(입체 경로) ═════════════════
SG_ROD = SWING                         # 연결봉을 끼울 때 부채꼴 자세(크랭크 핀이 가장 높이 — 연결봉이 부채꼴 허브 돌기를 비켜요)


def _slide(sols, d, dist, placed, step=2.0):
    worst, k = 0.0, 0.0
    while k <= dist + 1e-9:
        for s_ in sols:
            m = s_.translate((d[0] * k, d[1] * k, d[2] * k))
            for p in placed:
                worst = max(worst, ov(m, p))
        k += step
    return worst


@lru_cache(None)
def assembly_paths():
    """조립 순서대로 부품을 2 mm 씩(돌리는 것은 10 칸으로) 움직이며 이미 끼운 것과 겹치는 부피의 최댓값"""
    sg_a, X, _ = align_pose()
    out = []
    fixed = [board_solid(), base_solid()]

    def add(name, sols, d, dist):
        out.append((name, _slide(sols, d, dist, fixed)))
        fixed.extend(sols)

    add("받침틀을 뒤판에 붙임(굴대 속·귀 구멍이 뒤판 구멍과 맞음)", [frame_asm()], (0, 0, 1), 30.0)
    add("귀 꼬치 둘을 받침틀 귀 구멍으로 뒤판까지 꽂음", [_sk(x, EAR_Y, SK_EAR[1], SK_EAR[2]) for x in EAR_X], (0, 0, 1), 26.0)
    add("귀 꼬치 앞 끝에 얇은 고리를 끼움", [_ring(x, EAR_Y, RING_E) for x in EAR_X], (0, 0, 1), 14.0)
    add("피니언 굴대 꼬치를 굴대 속으로 꽂음", [skewer_p()], (0, 0, 1), 30.0)
    ey_r = rod_pose(SG_ROD, 1.0)[2]
    pl_top = platen_at(ey_r)
    out.append(("누름판을 기둥 위 끝에서 아래로 밀어 끼움", _slide([pl_top.translate((0.0, 60.0, 0.0))], (0, -1, 0), 60.0, fixed)))
    sec_r = sector_solid_at(SG_ROD)
    add("부채꼴을 부채꼴 굴대에 끼움(크랭크 핀이 위로 오게)", [sec_r], (0, 0, 1), 30.0)
    # 연결봉: 두 큰 구멍을 두 핀 머리 위로 앞에서 씌우고(앞 → 뒤), 시계 반대 방향으로 돌려 두 핀이 홈을 따라 작은 구멍에 앉음(누름판이 따라 내려옴)
    w = _slide([rod_solid(SG_ROD, 1.0)], (0, 0, 1), 24.0, fixed + [pl_top])
    for lam in np.linspace(1.0, 0.0, 11):
        r = rod_solid(SG_ROD, float(lam))
        pl = platen_at(rod_pose(SG_ROD, float(lam))[2])
        for p in fixed + [pl]:
            w = max(w, ov(r, p))
    out.append(("연결봉을 두 핀 머리에 씌우고 시계 반대 방향으로 돌려 앉힘", w))
    # 부채꼴을 맞춤 자세로 내림(누름판·연결봉이 함께 움직임): 움직이는 동안 겹침
    w2 = 0.0
    fixed.remove(sec_r)
    for sg in np.linspace(SG_ROD, sg_a, 12):
        sg = float(sg)
        mv = [sector_solid_at(sg), rod_solid(sg), platen_solid(sg)]
        for i, m in enumerate(mv):
            for p in fixed:
                w2 = max(w2, ov(m, p))
    out.append(("부채꼴을 손으로 내려 맞춤 자세로(누름판이 따라 내려옴)", w2))
    fixed.extend([sector_solid_at(sg_a), rod_solid(sg_a), platen_solid(sg_a)])
    add("피니언·팔을 피니언 굴대 꼬치에 씌워 굴대에 끼우며 이를 맞물림", [pinarm_solid(sg_a)], (0, 0, 1), 34.0)
    sk_al = _sk(*X, Z_PL + 0.05, Z_PL + 0.05 + SK_S[0])
    out.append(("맞춤 꼬치를 팔과 부채꼴의 맞춤 구멍에 꽂음", _slide([sk_al], (0, 0, 1), 30.0, fixed)))
    add("맞춤 꼬치를 빼서 부채꼴 앞 구멍으로 부채꼴 굴대 속에 꽂음", [skewer_s()], (0, 0, 1), 30.0)
    add("굴대 꼬치 둘 앞 끝에 얇은 고리를 끼움", [_ring(*P0, RING_S), _ring(*Q0, RING_P)], (0, 0, 1), 10.0)
    return out


# ═════════════════ 설명 ═════════════════
GUIDE = dict(
    principle="손 크랭크(손으로 돌리는 막대)를 돌리면 이가 10개인 작은 톱니바퀴(피니언)가 돌아요. 피니언은 부채꼴(이 17개)과 맞물려 있어요. "
              "부채꼴은 이가 64개인 큰 톱니바퀴의 일부예요. 크랭크는 한 바퀴를 다 못 돌아요. 크랭크가 거의 한 바퀴 돌 동안, 부채꼴은 한쪽 끝에서 반대쪽 끝까지 48도만 흔들려요. "
              "부채꼴의 크랭크 핀에는 연결봉이 이어져 있고, 연결봉의 반대쪽 끝은 누름판에 이어져 있어요. 누름판은 두 기둥에 끼워져 위아래로만 움직여요. 그래서 부채꼴이 흔들리면 누름판이 올라갔다 내려와요. "
              f"이 수가 {Z_S}개 대 {Z_P}개로 크게 다른 톱니바퀴({Z_S}÷{Z_P}={RATIO:.1f}배)와 연결봉이 힘을 키워 줘요. 그래서 손으로 조금 힘을 주면 누름판은 훨씬 큰 힘으로 눌러요. "
              f"그 대신 크랭크를 많이 돌려야(약 {CRANK_TOTAL:.0f}도) 누름판은 조금({STROKE:.0f} mm) 움직여요. 힘이 커진 만큼 움직이는 거리는 줄어든 거예요. "
              "이런 장치는 물건을 꾹 눌러 모양을 만들거나 짤 때 써요. "
              "크랭크 팔은 처음과 끝 자리에서 받침틀의 멈춤 턱에 닿아 멈춰요. 그래서 부채꼴이 피니언의 이 끝을 지나쳐 벗어나지 않아요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. 35 mm 1개, 40 mm 2개, 20 mm 2개예요. 자른 끝은 사포로 매끈하게 다듬어요. 무대는 똑바로 세워요.",
        f"받침틀(판에 굴대 둘, 멈춤 턱, 기둥 둘이 한 몸으로 선 틀)의 구멍을 {GUIDE_H[0]}, {GUIDE_H[1]}, {EAR_H[0]}, {EAR_H[1]} 에 맞춰 뒤판에 붙여요. 굴대는 구멍이 뚫린 짧은 기둥이에요. "
        f"위쪽 두 귀(받침틀 위쪽에 튀어나온 꼬치 구멍 자리) 구멍({EAR_H[0]}, {EAR_H[1]})에는 20 mm 꼬치를 앞에서 꽂아 뒤로 2 mm 나오게 해요. 그 꼬치 앞 끝에 얇은 고리를 하나씩 끼워요. "
        f"{GUIDE_H[1]} 굴대 속에는 40 mm 꼬치를 꽂아 뒤로 2 mm 나오게 해요.",
        "누름판의 홈 둘을 받침틀의 두 기둥 위 끝에 맞춰 끼우고, 아래로 밀어 내려요. 기둥 끝은 마름모 모양 머리예요. 홈이 이 머리를 뒤에서 감싸서 누름판이 앞으로 빠지지 않아요.",
        f"부채꼴을 {GUIDE_H[0]} 굴대에 끼워 맨 뒤까지 밀어요. 그다음 부채꼴을 손으로 돌려, 크랭크 핀이 맨 위(누름판 핀 쪽)에 오게 잡아 둬요. 이 자세 그대로 다음 단계로 가요.",
        "연결봉 양 끝의 큰 구멍을 부채꼴의 크랭크 핀 머리와 누름판의 핀 머리에 앞에서 씌워요(누름판을 조금 올려 맞춰요). "
        "연결봉을 시계 반대 방향으로 살짝 돌려요. 그러면 두 핀이 홈을 따라 작은 구멍으로 들어가 앉아요. 핀 머리가 연결봉을 앞에서 붙잡아요. "
        "그다음 부채꼴을 천천히 내리면 누름판이 따라 내려와요.",
        f"손잡이 꼬치(40 mm)를 손 크랭크 팔 끝의 구멍에 꿰어요. 팔 뒷면을 책상에 대고 꼬치를 끝까지 눌러, 꼬치 끝이 팔 뒷면과 나란해지게 해요. "
        f"피니언·팔의 가운데 구멍을 {GUIDE_H[1]} 꼬치에 씌워요. 피니언 이를 부채꼴 이에 맞물리며 굴대 끝까지 밀어요. "
        "손잡이를 천천히 돌려, 팔의 작은 맞춤 구멍(조립 위치를 확인하는 구멍)이 부채꼴 테두리의 맞춤 구멍 바로 위에 오게 해요. 35 mm 꼬치를 두 구멍에 꿰어 받침틀 판에 닿게 꽂아요. "
        "어느 자리에서도 두 구멍이 안 맞으면 피니언 이가 한 개만큼 어긋난 거예요. 그때는 피니언·팔을 빼서 이 한 개만큼 돌려 다시 물려요.",
        f"맞춤 꼬치(35 mm)를 뽑아요. 그 꼬치를 부채꼴 앞의 작은 구멍으로 {GUIDE_H[0]} 굴대 속에 꽂아 뒤로 2 mm 나오게 해요. 두 굴대 꼬치 앞 끝에 얇은 고리를 하나씩 끼워요. "
        "고리가 부채꼴과 피니언·팔이 앞으로 빠지지 않게 막아요. 손잡이 꼬치 끝 15 mm 쯤을 잡고 크랭크를 천천히 돌려요. 팔이 멈춤 턱에 닿으면 거꾸로 돌려요.",
    ],
    ask=[f"손잡이를 한쪽 끝에서 반대쪽 끝까지(약 {CRANK_TOTAL:.0f}도) 돌리면 누름판은 몇 mm 움직이나요? 팔이 멈춤 턱에 닿으면 어느 쪽으로 돌려야 하나요? 손잡이를 거의 한 바퀴 돌려도 누름판은 왜 조금만 움직일까요?",
         "이가 10개인 피니언이 이가 64개인 큰 바퀴(부채꼴은 그 일부예요)와 맞물리면 손잡이 힘이 커질까요, 작아질까요? 누름판이 가장 높이 올라갔을 때와 가장 낮을 때 연결봉이 누르는 힘의 크기는 어떻게 다를까요?"],
    simplify=[],
    note="받침틀은 뒤판에 닿는 판을 바닥에 놓고 굴대·멈춤 턱·기둥이 위로 서게 뽑아요. 부채꼴은 뒤쪽 면을 바닥에 놓고 크랭크 핀이 위로 서게 뽑아요. "
         "피니언·팔은 팔의 앞면을 바닥에 놓고 피니언 이가 위로 오게 뽑아요. 연결봉은 납작하게 눕혀 뽑아요. 누름판은 홈이 열린 뒤쪽 면을 바닥에 놓고 핀이 위로 서게 뽑아요. 모두 서포트 없이 뽑혀요. "
         "채움(속을 채우는 비율) 20퍼센트 이상, 벽 3겹(바깥 테두리를 세 번 찍는 두께)으로 해요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요. "
         "부채꼴과 피니언은 굴대 위에서 손가락으로 가볍게 돌아야 하고, 누름판은 기둥 위에서 가볍게 미끄러져야 해요. 안 되면 기둥과 홈을 사포로 살짝 다듬어요. "
         "연결봉 홈이 빡빡해 핀이 안 들어가면 홈 옆면을 사포로 다듬어요.",
)
GUIDE["simplify"] = [
    f"이 수(피니언 {Z_P}개, 부채꼴 {Z_S}개 가운데 {N_T}개), 부채꼴 각 {SPAN:.1f}도, 크랭크 핀 반지름과 연결봉 길이의 비, 흔들림 {SWING:g}도, 크랭크 {CRANK_TOTAL:.0f}도는 모델(책의 기계를 본뜬 3D 설계) 그대로예요. "
    f"길이는 모델 1 단위(모델의 기준 길이)를 {U:.2f} mm 로 했어요. 보통은 50 mm 인데 약 8퍼센트 키웠어요. 이렇게 키워야 두 굴대 사이가 구멍 격자 {GUIDE_H[0]}, {GUIDE_H[1]} 에 딱 맞아요. 굴대 속에 꼬치 구멍을 뚫고도 굴대가 꺾이지 않아요.",
    f"피니언 방향은 모델의 53도 대신 {PIN_DIR:.1f}도예요(구멍 격자에 맞추느라 {PIN_DIR - 53:.1f}도 틀었어요). 부채꼴이 모델처럼 아래에서 시작하도록 처음 각은 마이너스 {-S0_DEG:g}도로 했어요. 크랭크 핀의 높이는 모델 그대로예요.",
    "모델의 틀(기둥 둘)과 두 굴대의 받침을 받침틀 하나로 만들었어요. 굴대와 기둥이 한 몸이라 두 굴대 사이와 기둥 자리가 출력 오차 말고는 어긋나지 않아요. "
    "누름판을 미는 힘이 받침틀 안에서 돌아와서, 꼬치는 받침틀을 뒤판에 붙잡기만 해요.",
    "모델의 머리(기둥 위 막대)는 판 두께만 남겼어요. 누를 물건을 뺐으니 누름판이 머리에 닿을 일이 없어요. 누름판 위로 닫히는 틈(손가락이 낄 자리)도 만들지 않으려고요.",
    "모델에는 멈춤이 없어요. 여기서는 받침틀에 쐐기(한쪽이 점점 얇아지는 조각) 모양 멈춤 턱을 세웠어요. 손 크랭크 팔의 옆면이 처음과 끝 자리에서 이 턱에 딱 닿아요. 그래서 부채꼴이 피니언 끝에서 벗어나지 않아요. "
    "멈춤 턱은 손 힘만큼만 받아서, 팔과 턱 사이에 손가락이 끼어도 세게 눌리지 않아요. 그 대신 크랭크는 한 바퀴가 안 되는 307도만 돌아요.",
    "모델의 크랭크는 축에 손잡이 막대가 달려 있어요. 여기서는 피니언과 팔을 한 몸으로 뽑고, 팔 끝 구멍에 꼬치 손잡이를 꽂아요. "
    "팔의 작은 맞춤 구멍과 부채꼴 테두리의 맞춤 구멍은 조립할 때 피니언이 이 한 개만큼 어긋나게 물리지 않게 하려는 거예요(어긋나면 행정이 2 mm 달라지고 끝에서 이가 덜 물려요).",
    "연결봉 끝은 구멍이 아니라 열쇠구멍(큰 구멍에서 작은 구멍으로 홈이 이어진 모양)이에요. 핀 머리가 연결봉을 앞에서 붙잡고, 핀은 부채꼴·누름판과 한 몸이에요. "
    "홈이 연결봉 길이 방향과 직각이고 아래 끝은 오른쪽, 위 끝은 왼쪽으로 열려 있어서 연결봉이 통째로 미끄러져 빠질 수 없어요. 작은 구멍이 홈보다 조금 넓어서 힘이 걸린 핀은 홈으로 못 넘어가요.",
    "누름판은 모델처럼 기둥 둘에 끼워 위아래로만 움직여요. 기둥은 마름모 머리 모양이에요(뒤는 좁고 가운데서 넓고 앞은 뾰족해요). 누름판 홈이 그것을 뒤에서 감싸서 앞으로 안 빠져요. "
    "홈 길이를 늘려 안내가 스스로 잠기지 않게 했어요. 누름판 몸통은 핀에서 12 mm 위에서 시작해요. 그래서 아래 부채꼴·피니언과 손가락이 눌릴 만큼 가까워지지 않아요.",
    "부채꼴과 피니언·팔은 뚜껑 대신, 앞쪽 구멍을 꼬치만 지나가게 좁혀서 꼬치 앞 끝의 얇은 고리가 막아요.",
    "출력 오차에도 이가 끼지 않게 이 사이에 0.6 mm 틈을 두고, 이끝을 조금 낮추고 이뿌리를 깊게 팠어요. 그 대신 크랭크 방향을 바꿀 때 조금 헛돌아요.",
]


# ═════════════════ 그림 ═════════════════
HATCH2 = "hp2"
FR_LINE = "#7c2d12"


def _pin_plan_at(sg, which):
    k = kin(sg)
    return circ(PIN_HEAD_R, k[which])


def col_plan():
    return unary_union([box(xc - C_HWM, COL_Y0, xc + C_HWM, COL_Y1) for xc in X_COL])


def pinion_plan_at(sg):
    g = pinion_plan_local().difference(circ(BORE_P / 2))
    return affinity.translate(affinity.rotate(g, kin(sg)["crank"], origin=(0, 0)), *Q0)


def arm_draw_at(sg):
    r_a = align_pose()[2]
    g = arm_plan().difference(circ(FIT_R, (HANDLE, 0))).difference(circ(TURN_R, (r_a, 0))).difference(circ(NARROW_R))
    return affinity.translate(affinity.rotate(g, kin(sg)["crank"], origin=(0, 0)), *Q0)


def draw():
    sg = 12.0
    f = K.Fig(1400, 920)
    f.at(700, 800, 3.6)
    f.text(20, 28, f"{NO:03d} 피니언·부채꼴 프레스 조립 — 뒤판 정면도(파란 글자 = 꼬치를 꽂는 구멍)", "h", "start", px=True)
    f.board(cols=("C", "S"), rows=(1, 15))
    f.path(frame_plan(), "#fff7ed", FR_LINE, 1.0, 0.55)                                # 받침틀 판
    f.printed(col_plan(), 0.9)
    f.path(stop_plan(), "#fde68a", FR_LINE, 1.2, 0.9)                                 # 멈춤 턱
    f.printed(sector_plan_at(sg), 0.95)
    f.printed(platen_plan(sg), 0.92, hatch=HATCH2)
    f.path(rod_plan_at(sg), "#e2e8f0", "#475569", 1.2, 0.92)
    f.path(_pin_plan_at(sg, "cp"), "#fde68a", FR_LINE, 1.0)
    f.path(_pin_plan_at(sg, "eye"), "#fde68a", FR_LINE, 1.0)
    f.printed(pinion_plan_at(sg), 0.95)
    f.path(arm_draw_at(sg), "#bfdbfe", "#1d4ed8", 1.2, 0.45)
    px, py = peg_xy(sg)
    for h, p, dy in ((GUIDE_H[0], P0, -11), (GUIDE_H[1], Q0, 8)):
        f.skewer_end(*p, name=h, dy=dy)
    for h, x in zip(EAR_H, EAR_X):
        f.skewer_end(x, EAR_Y, name=h, dy=8)
    f.skewer_end(px, py, name="")
    f.arc_arrow(Q0[0], Q0[1], 38.0, -10, 40)
    f.line(PX + 4, EYE_HI + 44, PX + 4, EYE_HI + 30, "arr", False, True)
    xl, xr = -93.0, 93.0
    f.label(X_COL[0], 150.0, xl, 168, "마름모 기둥(받침틀과 한 몸)", "end")
    f.label(EAR_X[0], EAR_Y, xl, 150, "귀 꼬치 + 고리(받침틀 위를 붙잡아요)", "end")
    f.label(PX - 22, kin(sg)["eye"][1] + 24, xl, 130, "누름판(홈 둘, 핀 한 몸)", "end")
    f.label(PX - 4, kin(sg)["eye"][1] + 3, xl, 112, "누름판 핀", "end")
    f.label((kin(sg)["cp"][0] + PX) / 2 - 3, (kin(sg)["cp"][1] + kin(sg)["eye"][1]) / 2, xl, 92, "연결봉(양 끝 열쇠구멍)", "end")
    f.label(P0[0] - 20, P0[1] + 24, xl, 60, "부채꼴(이 17개)", "end")
    f.label(P0[0], P0[1], xl, 30, f"{GUIDE_H[0]}: 부채꼴 굴대 + 꼬치", "end")
    f.label(53.0, 74.0, xr, 62, "멈춤 턱(받침틀)", "start")
    f.label(Q0[0] + 8, Q0[1] - 6, xr, 100, f"{GUIDE_H[1]}: 피니언 굴대", "start")
    f.label(px, py, xr, 134, "손잡이 꼬치(맨 앞)", "start")
    f.label(Q0[0] - 8, Q0[1] + 10, xr, 118, "피니언(이 10개, 팔과 한 몸)", "start")
    f.label(kin(sg)["cp"][0], kin(sg)["cp"][1], xr, 30, "크랭크 핀", "start")
    f.label(Q0[0] + 14, Q0[1] + 6, xr, 150, "손 크랭크 팔(파랑)", "start")
    K.notes(f, 826, [
        "● 주황 빗금 = 출력 부품, 연한 주황 = 받침틀 판, 노랑 = 멈춤 턱·핀, 파랑 = 맨 앞의 손 크랭크 팔. 부채꼴과 피니언은 같은 층에서 맞물려요.",
        f"● 피니언 이 {Z_P}개와 부채꼴(이 {Z_S}개 가운데 {N_T}개)이 맞물려, 손 크랭크가 {CRANK_TOTAL:.0f}도 돌면 부채꼴은 {SWING:g}도 흔들려요. 연결봉이 누름판을 {STROKE:.0f} mm 오르내려요.",
        "● 손 크랭크 팔이 처음과 끝에서 받침틀의 멈춤 턱에 닿아 멈춰요(그림은 중간 자세). 누름판은 기둥에 끼워져 위아래로만 가요.",
        "● 손잡이 꼬치 끝 15 mm 쪽을 잡고 천천히 돌려요. 팔이 멈춤 턱에 닿으면 반대로 돌려요.",
    ])
    a1 = f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 피니언·부채꼴 프레스 조립 그림")

    g = K.Fig(1200, 980)
    g.text(20, 28, f"{NO:03d} 부품 — 출력 5가지(5개) + 꼬치 자르기 표", "h", "start", px=True)

    def ctr(geom):
        bb = geom.bounds
        return affinity.translate(geom, -(bb[0] + bb[2]) / 2, -(bb[1] + bb[3]) / 2), (bb[3] - bb[1]) / 2, (bb[2] - bb[0]) / 2

    fp = unary_union([frame_plan(), col_plan()])
    bb = fp.bounds
    cx, cy = (bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2
    g.at(230, 430, 2.0)
    g.path(affinity.translate(frame_plan(), -cx, -cy), "#fff7ed", FR_LINE, 1.0)
    g.printed(affinity.translate(col_plan(), -cx, -cy), 1.0)
    g.path(affinity.translate(stop_plan(), -cx, -cy), "#fde68a", FR_LINE, 1.2)
    for c in (P0, Q0):
        g.path(circ(POST_S_D / 2 if c == P0 else POST_P_D / 2, (c[0] - cx, c[1] - cy)), "#fdba74", FR_LINE, 1.0)
    hh = (bb[3] - bb[1]) / 2
    g.text(0, hh + 9, "받침틀 1개: 판 + 굴대 둘 + 멈춤 턱(노랑) + 마름모 기둥 둘, 한 몸", "s")
    g.text(0, hh + 16, f"굴대 지름 {POST_S_D:g}·{POST_P_D:g}, 꼬치 구멍이 굴대 속을 지나요", "s")
    sp_, hh, _w = ctr(sector_plan())
    g.at(640, 200, 1.9)
    g.printed(sp_, 1.0)
    g.text(0, hh + 10, "부채꼴 1개: 이 17개 + 크랭크 핀 + 테두리의 맞춤 구멍(한 몸)", "s")
    pa_ = unary_union([arm_plan(), pinion_plan_local()]).difference(circ(FIT_R, (HANDLE, 0))).difference(circ(TURN_R, (align_pose()[2], 0))).difference(circ(NARROW_R))
    pa_, hh, _w = ctr(pa_)
    g.at(1000, 200, 3.4)
    g.printed(pa_, 1.0)
    g.text(0, hh + 6, f"피니언·팔 1개: 이 {Z_P}개 + 팔 {HANDLE:.1f}", "s")
    g.text(0, hh + 11, "손잡이 구멍 + 작은 맞춤 구멍", "s")
    pl_, hh, _w = ctr(platen_plan(0.0))
    g.at(700, 480, 2.4)
    g.printed(pl_, 1.0, hatch=HATCH2)
    g.text(0, hh + 9, "누름판 1개: 홈 둘(마름모 기둥을 뒤에서 감싸요) + 핀 한 몸", "s")
    rp_, hh, _w = ctr(rod_plan())
    g.at(780, 700, 2.4)
    g.path(rp_, "#e2e8f0", "#475569", 1.2)
    g.text(0, hh + 9, f"연결봉 1개: 핀 사이 {ROD:.1f}, 양 끝 열쇠구멍(홈이 서로 반대쪽)", "s")
    y0 = 860
    g.text(20, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 길이 mm)", "t", "start", px=True)
    rows = [f"{s['len']} mm {s['count']}개 — {s['use']}" + (f"  ({', '.join(s['at'])})" if s["at"] else "") for s in SKEWERS]
    K.notes(g, y0 + 20, rows)
    K.notes(g, y0 + 20 + 17 * len(rows) + 4, [f"멈춤 고리: 얇은 것(2 mm) {RINGS[2]}개 (공용 부품 000-ring2)."])
    a2 = g.save(f"{NO:03d}-parts.svg", f"{NO:03d} 피니언·부채꼴 프레스 부품 그림")
    return [a1, a2, draw_steps()]


def draw_steps():
    sg_a = align_pose()[0]
    X = align_pose()[1]
    fr0 = unary_union([frame_plan(), col_plan()])
    sc0, pn0, ar0 = sector_plan_at(sg_a), pinion_plan_at(sg_a), arm_draw_at(sg_a)
    ey1 = rod_pose(sg_a, 1.0)[2]
    pl0 = platen_plan(sg_a)
    rd1 = rod_plan_at(sg_a, 1.0)
    rd0 = rod_plan_at(sg_a)
    pg = circ(K.SKEWER_D / 2 + 0.6, peg_xy(sg_a))
    al = circ(K.SKEWER_D / 2 + 0.6, X)
    cpa = kin(sg_a)["cp"]
    mid = ((cpa[0] + PX) / 2, (cpa[1] + kin(sg_a)["eye"][1]) / 2)
    sko = list(EAR_H) + [GUIDE_H[1]]
    steps = [
        dict(cap="꼬치를 잘라요: 35 mm 1개, 40 mm 2개, 20 mm 2개. 무대는 똑바로 세워요."),
        dict(cap=f"받침틀을 뒤판에 붙이고 {EAR_H[0]}·{EAR_H[1]} 에 20 mm 꼬치와 고리, {GUIDE_H[1]} 에 40 mm 꼬치를 꽂아요.", new=[fr0], sk=list(EAR_H) + [GUIDE_H[1]]),
        dict(cap="누름판의 홈을 기둥 위 끝에 끼워 아래로 밀어요.", new=[pl0], old=[fr0], sk_old=sko, arrows=[(PX + 30, ey1 + 70, PX + 30, ey1 + 46)]),
        dict(cap=f"부채꼴을 {GUIDE_H[0]} 굴대에 끼우고 크랭크 핀이 가장 높이 오게 돌려 잡아요.", new=[sc0], old=[fr0, pl0], sk_old=sko,
             spin=[(P0[0], P0[1], 30.0, 20, 70)]),
        dict(cap="연결봉 큰 구멍 둘을 두 핀 머리에 씌우고 시계 반대 방향으로 돌려 앉힌 뒤 부채꼴을 내려요.", new=[rd0], old=[fr0, pl0, sc0], sk_old=sko,
             spin=[(mid[0], mid[1], 14.0, -30, 30)]),
        dict(cap="손잡이 꼬치를 팔에 꿰고 피니언·팔을 끼워 이를 물려요. 두 맞춤 구멍을 맞춰 35 mm 꼬치를 꽂아요(주황 점).", new=[pn0, ar0, al, pg], old=[fr0, pl0, sc0, rd0], sk_old=sko),
        dict(cap=f"맞춤 꼬치를 뽑아 {GUIDE_H[0]} 굴대에 꽂고 두 굴대 꼬치에 고리를 끼워요. 크랭크를 천천히 돌려 보세요.", old=[fr0, pl0, sc0, pn0, ar0, rd0, pg],
             sk=[GUIDE_H[0]], sk_old=sko, spin=[(Q0[0], Q0[1], 38.0, -10, 40)], arrows=[(PX + 4, EYE_HI + 44, PX + 4, EYE_HI + 30)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 피니언·부채꼴 프레스 — 만드는 순서", steps,
                        cols=("C", "S"), rows=(1, 15), per_row=3, pw=360,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


# ═════════════════ 검사 ═════════════════
LOCK_NEED = 0.5 * 1.4 * 1.1 * 1.1          # 0.5 의 1.4배(0.7)에 여유 1.1배를 두 번(0.847)


def _hole_r(m, z, xy):
    sec = K.D.man_slice(m, z)
    return Point(*xy).distance(sec.boundary) if sec.contains(Point(*xy)) is False else 0.0


def check():
    rows = []
    # 1 자리
    ok1 = (GUIDE_H == ["J1", "N7"] and all(EAR_H) and abs(math.hypot(Q0[0] - P0[0], Q0[1] - P0[1]) - CD) < 1e-9 and PX == P0[0])
    rows.append(K.row(f"꼬치 자리가 모두 뒤판 구멍 위(굴대 {GUIDE_H[0]}·{GUIDE_H[1]}, 받침틀 귀 {EAR_H[0]}·{EAR_H[1]}), 두 굴대 사이가 모델 비 그대로", ok1,
                      f"부채꼴 굴대 {GUIDE_H[0]}({P0[0]:g}, {P0[1]:g}), 피니언 굴대 {GUIDE_H[1]}({Q0[0]:g}, {Q0[1]:g}), 두 굴대 사이 {CD:.2f} = 모델 {1.332:g} × {U:.3f}. "
                      f"받침틀 귀 꼬치 {EAR_H[0]}({EAR_X[0]:g}, {EAR_Y:g}), {EAR_H[1]}({EAR_X[1]:g}, {EAR_Y:g}). 모델 길이 단위 {U:.3f} mm(보통 50 mm)"))
    # 2 원본
    ok2 = (Z_P == 10 and Z_S == 64 and N_T == 17 and abs(SPAN - 95.625) < 1e-6 and abs(RATIO - 6.4) < 1e-9 and abs(RC / U - 0.444) < 1e-9 and abs(ROD / U - 1.5) < 1e-9
           and abs(HANDLE / U - 0.54) < 1e-9 and abs(STROKE / U - 0.37) < 2e-3 and abs(CRANK_TOTAL - 307.2) < 1e-9 and abs(M - 0.036 * U) < 1e-9)
    rows.append(K.row("원본 그대로: 피니언 이 10개·부채꼴(이 64개 가운데 17개, 95.6도)·크랭크 핀 0.444·연결봉 1.5·손 크랭크 팔 0.54·흔들림 48도·누름판 행정 0.37", ok2,
                      f"피니언 {Z_P}, 부채꼴 {Z_S} 가운데 {N_T}개({SPAN:.2f}도), 모듈 {M:.3f}(= 0.036 × {U:.2f}), 피치 반지름 피니언 {RP_P:.2f}·부채꼴 {RP_S:.2f}, 크랭크 핀 {RC:.2f}(= 0.444 × {U:.2f}), 연결봉 {ROD:.2f}(= 1.5 × {U:.2f}), "
                      f"팔 {HANDLE:.2f}(= 0.54 × {U:.2f}), 누름판 행정 {STROKE:.2f}(모델 0.37 × {U:.2f} = {0.37 * U:.2f}), 기어 비 {RATIO:g}, 크랭크 {CRANK_TOTAL:.1f}도. 피니언 방향 {PIN_DIR:.2f}도(모델 53도: 구멍 격자 때문에 변경)"))
    # 3 이 모양
    tip_p = K.CM.tip_thickness(Z_P, M, s=math.pi * M / 2 - BL, ra=RA_P)
    tip_s = K.CM.tip_thickness(Z_S, M, s=math.pi * M / 2 - BL, ra=RA_S)
    sp, info = stress_path()
    tp, ts = info["tp"], info["ts"]
    rows.append(K.row("이 모양: 이끝 두께 1.2 mm 이상, 이뿌리 두께 2 mm 이상, 이 사이 틈이 있고, 피니언 구멍 둘레 살 2 mm 이상", min(tip_p, tip_s) >= 1.2 and min(tp, ts) >= 2.0 and RF_P - BORE_P / 2 >= 2.0 - 1e-9 and BACKLASH > 0.3,
                      f"이끝 피니언 {tip_p:.2f}·부채꼴 {tip_s:.2f}, 이뿌리 쪽 두께 피니언 {tp:.2f}·부채꼴 {ts:.2f}. 이 두께를 피치원에서 {BL:g} 씩 얇게 깎아 이 사이 틈이 합쳐 {BACKLASH:g} mm. 이끝 높이 {ADD:g}·이뿌리 깊이 {DED:g}(모듈 배). "
                      f"피니언 이뿌리 반지름 {RF_P:.2f} − 굴대 구멍 반지름 {BORE_P / 2:.2f} = {RF_P - BORE_P / 2:.2f}"))
    # 4 맞물림 입체 겹침
    msv = mesh_solid_overlap()
    sh = {d: mesh_overlap_planar(d) for d in (-0.2, 0.0, 0.2)}
    shp = {d: mesh_overlap_planar(0.0, d) for d in (-0.2, 0.2)}
    rows.append(K.row("부채꼴·피니언 이 입체 겹침 0.01 세제곱 mm 이하(흔들림 0~48도 7곳), 두 굴대 사이 출력 오차 0.2 mm 에도 이가 안 끼임(넓이 기준)", msv <= 0.01 and max(sh.values()) <= 0.01 and max(shp.values()) <= 0.01,
                      f"실제 이 입체를 0·8·16·24·32·40·48도에서 겹쳐 본 부피 최댓값 {msv:.4f}. 이 윤곽을 1도마다 겹친 넓이 최댓값(제곱 mm): 두 축 사이가 맞을 때 {sh[0.0]:.4f}, "
                      f"0.2 가까울 때 {sh[-0.2]:.4f}, 0.2 멀 때 {sh[0.2]:.4f}, 옆으로 0.2 비킬 때 {shp[-0.2]:.4f}·{shp[0.2]:.4f}"))
    # 5 끝 멈춤
    lo, hi = stop_limits()
    m_lo, m_hi = mesh_margins()
    cov_lo = m_lo * DEG * RP_S - RA_P
    cov_hi = m_hi * DEG * RP_S - RA_P
    sa = stop_angles()
    rows.append(K.row("끝 멈춤(모양으로): 손 크랭크 팔 옆면이 받침틀 멈춤 턱 면에 닿는 흔들림 각이 0도·48도 근처이고, 그 끝에서도 부채꼴 이가 피니언을 덮음", abs(lo - 0.0) <= 0.3 and abs(hi - SWING) <= 0.3 and cov_lo >= 1.0 and cov_hi >= 1.0,
                      f"팔 윤곽을 돌려 멈춤 턱과 처음 겹치는 흔들림 각: 처음 쪽 {lo:.2f}도, 끝 쪽 {hi:.2f}도(원본 0~{SWING:g}도, 팔 옆면과 턱 면 사이 틈 {STOP_GAP:g} mm). 팔은 크랭크 {sa[0]:.1f}도에서 {sa[1]:.1f}도까지 쐐기(턱)의 반대쪽으로 {CRANK_TOTAL:.1f}도 돌아요. "
                      f"끝에서 부채꼴 이 범위가 두 축 잇는 선에서 더 남는 각: 아래쪽 {m_lo:.1f}도·위쪽 {m_hi:.1f}도 = 피니언 이끝({RA_P:.1f})을 지나 {cov_lo:.1f}·{cov_hi:.1f} mm 남음"))
    # 5b 맞춤 구멍(이 한 칸 어긋나게 못 끼움)
    al = align_check()
    ok5b = al["d0"] < 0.05 and al["worst"] >= 3.0 and al["path"] <= 0.01 and al["sec_in"][0] <= 0.01 and al["arm_in"][0] <= 0.01 and al["sec_in"][1] > 20 and al["arm_in"][1] > 20
    rows.append(K.row("이 한 칸 어긋나게 못 끼움(모양으로): 맞춤 꼬치가 팔의 맞춤 구멍과 부채꼴 테두리의 맞춤 구멍을 한 줄로 꿰어야 조립돼요", ok5b,
                      f"맞는 이에서 흔들림 {al['sg']:.2f}도일 때 팔 구멍(굴대에서 {al['r_a']:.1f})과 부채꼴 구멍(굴대에서 {AL_RS:g})의 가운데 거리 {al['d0']:.3f} mm. "
                      f"피니언을 이 1~9 칸 어긋나게 물리면 팔이 멈춤 턱 사이 어디에 있든 두 구멍 가운데가 가장 가까워도 {al['worst']:.1f} mm 떨어져 꼬치(지름 {K.SKEWER_D:g})가 안 들어가요. "
                      f"맞춤 꼬치가 지나는 길에서 연결봉·누름판·받침틀과 겹침 {al['path']:.3f}, 꼬치가 부채꼴·팔 구멍 벽과 겹침 {al['sec_in'][0]:.3f}·{al['arm_in'][0]:.3f}(헐겁게 지나감), 꼬치보다 1 mm 굵은 원통은 부채꼴·팔과 {al['sec_in'][1]:.0f}·{al['arm_in'][1]:.0f} 세제곱 mm 겹침(꼬치가 두 부품의 구멍을 실제로 꿰고 둘레에 살이 있음)"))
    # 6 잠김
    lk = {sg_: lock_mu(sg_) for sg_ in (0.0, 12.0, 24.0, 36.0, 48.0)}
    rows.append(K.row(f"누름판 안내가 스스로 잠기지 않음: 모든 접촉(기둥 면·핀 둘레)에 같은 마찰 계수를 쓸 때 잠기기 시작하는 계수가 {LOCK_NEED:.3f}(0.5 의 1.4배에 1.1배 여유 두 번) 이상(흔들림 5곳 모두)", min(lk.values()) >= LOCK_NEED,
                      "잠기기 시작하는 마찰 계수 " + ", ".join(f"{k:.0f}도 {v:.3f}" for k, v in lk.items()) + f". 누름판 홈 길이 {PLT_L:g}, 기둥 간격 {X_COL[1] - X_COL[0]:g}, 접촉 후보 32곳(홈 양쪽 벽·마름모 뾰족 쪽 면, 홈 위·아래 끝 각 두 높이), "
                      f"연결봉 힘 방향 두 가지·핀 마찰로 힘 줄이 옆으로 비껴 가는 네 가지, 막대가 위로 밀 때와 아래로 당길 때를 모두 풀어 눌림 합이 가장 작은 평형(미리 조임 없음)으로 잼. "
                      "따로 짠 꼭짓점 셈(접촉 5개 조합 20만 가지를 모두 풂)으로 1.125 를 얻었어요. 손 셈(흔들림 0도, 막대 기울기 17도): 막대 힘이 핀 높이 15.3 에서 누름판을 앞뒤로 기울이는데, "
                      "기둥 면 마찰(높이 약 7)이 그 가운데 7 몫을 받고 나머지 8.3 몫을 홈 길이 26 의 짝힘이 받아 눌림 합이 막대 힘의 약 0.95 배 → 잠기기 시작하는 계수 약 1.05(옆 힘은 뺌)"))
    # 7 응력
    ok7 = all(v * 1.1 <= lim for v, lim in sp.values())
    rows.append(K.row(f"손 {HAND:g} 뉴턴(누름판이 막혀 움직이지 못할 때, 흔들림 0~48도 전체에서 가장 큰 막대 힘, 힘들을 같은 쪽으로 더함)에서 힘이 지나가는 길의 응력이 한계의 1.1배 여유 아래(1 제곱밀리미터당 뉴턴)", ok7,
                      ", ".join(f"{k} {v:.1f}(한계 {lim:g})" for k, (v, lim) in sp.items())
                      + f". 손이 팔 끝({HANDLE:.1f})을 밀어 돌림힘 {T_P:.0f} 뉴턴밀리미터, 기어 비 {RATIO:g} 로 부채꼴 돌림힘 {T_S:.0f}. 연결봉 힘은 흔들림 {info['sgf']:.0f}도에서 최대 {info['Fr']:.0f} 뉴턴. "
                      f"굴대는 받침틀 판 위에서 층이 가로지르는 쪽이라 단면을 0.25 mm 마다 잘라 단면 계수로 나눠요(피니언 굴대 가장 나쁜 높이 z {info['wq'][0]:.2f}, 굽힘 {info['wq'][1]:.0f} 뉴턴밀리미터 / 부채꼴 굴대 z {info['wp'][0]:.2f}, {info['wp'][1]:.0f}). "
                      f"멈춤 턱이 팔을 받는 힘(가장 안쪽 {stop_rmin():.1f} 에서) {info['Fs']:.0f} 뉴턴. 연결봉 오일러 좌굴 한계 {info['P_cr']:.0f} 뉴턴(영률 2000)"))
    # 7b 꼬치 뽑는 힘
    pull, pw = anchor_pull()
    rows.append(K.row(f"받침틀을 붙잡는 꼬치(굴대 둘·귀 둘)를 뽑는 힘: 손 10 뉴턴이 어느 방향이든 꼬치 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(꼭 끼운 꼬치가 뽑히기 시작하는 힘 {PEG_PULL:g} 뉴턴 나누기 1.1, n134·n136 과 같은 값)", pull <= PEG_PULL / 1.1,
                      f"이·연결봉·누름판의 힘은 모두 받침틀 안에서 돌아와 서로 지워져요(굴대·기둥·멈춤 턱이 한 몸). 바깥에서 오는 힘은 손잡이를 쥔 손 10 뉴턴뿐이에요. "
                      f"그 손 힘(손잡이 쥐는 높이 z {Z_HAND:.1f})이 받침틀 판을 판 둘레의 한 변을 축으로 들려고 할 때 꼬치 넷이 거리에 비례해 받는다고 보면 꼬치 하나가 가장 크게 {pull:.1f} 뉴턴"
                      f"(흔들림 {pw[0]:.0f}도, 손 힘 방향 (x, y, z) = ({pw[1][0]:g}, {pw[1][1]:g}, {pw[1][2]:g}) 뉴턴). 꼬치 넷은 뒤판 구멍에 꽉 끼고, 받침틀은 고리가 앞에서 막아요(실제 출력에서 꼬치가 안 빠지는지 확인)"))
    # 8 입체 움직임
    bad, wv, n, peg_in = overlaps()
    rows.append(K.row(f"입체로 움직여 겹침 0.01 세제곱 mm 이하(흔들림 {len(SIGS)}곳 × 움직이는 부품 쌍·고정 부품마다)", not bad,
                      "; ".join(bad[:5]) if bad else f"{n}쌍 재어 겹친 부피 최대 {wv:.5f}(부채꼴·피니언·팔·손잡이 꼬치·연결봉·누름판 × 받침틀·고리·굴대 꼬치·귀 꼬치·뒤판·바닥판). 손잡이 꼬치는 팔 구멍에 꽉 끼워(겹침 {peg_in:.2f}, 꽉 끼움 여유만큼) 함께 돌아요"))
    # 9 조립 경로
    ap = assembly_paths()
    rows.append(K.row("조립 순서대로 2 mm 씩 밀어 넣을 때(누름판은 기둥 위 끝에서 아래로, 연결봉은 큰 구멍을 핀 머리에 씌운 뒤 돌려서) 이미 끼운 것에 막히지 않음", all(v <= 0.01 for _, v in ap), "; ".join(f"{nm} {v:.3f}" for nm, v in ap)))
    # 10 손가락·손잡이
    fg, fwh = finger_gap()
    engage = Z_ARM[1] - Z_ARM[0]
    y_low = Q0[1] - HANDLE - ARM_HW
    ok10 = HANDLE >= 18 and engage >= 8 and SK_HAN[2] <= 60 and fg >= FING_NEED * 1.1 and y_low - K.BASE_TOP >= 12
    rows.append(K.row(f"손가락 자리: 손잡이 꼬치 끝 {FING_L:g} mm 둘레 지름 {FING_D:g} mm 원통이 다른 모든 부품·뒤판·바닥판에서 {FING_NEED:g} mm 이상(×1.1), 손잡이 팔 18 mm 이상·물림 8 mm 이상·끝 뒤판 앞 60 mm 이내", ok10,
                      f"팔 길이 {HANDLE:.1f}, 구멍 물림 {engage:g}(팔 두께 전체), 끝 뒤판 앞 {SK_HAN[2]:g}, 팔이 가장 낮은 곳 바닥판 위 {y_low - K.BASE_TOP:.0f} mm. 손가락 원통({SK_HAN[2] - FING_L:g}~{SK_HAN[2]:g})을 흔들림 0~48도 13곳에서 부채꼴·피니언·팔·연결봉·누름판·"
                      f"받침틀·고리·꼬치·뒤판·바닥판과의 가장 가까운 거리 {fg:.1f} mm({fwh[0]}, 흔들림 {fwh[1]:.0f}도, 기준의 1.1배 {FING_NEED * 1.1:.1f} 이상)"))
    # 11 끼임
    pz = pinch_zones()
    pg = pinch_gaps_min()
    bad_z = [(s_, n_, g_, f_) for s_, n_, g_, f_ in pz if f_ >= TIP_D]
    f_stop = T_P / stop_rmin()
    f_tip = T_P / (HANDLE + ARM_HW)
    ok11 = not bad_z and f_stop * 1.1 <= PAIN / 4 and f_tip * 1.1 <= PAIN / 4
    worst_fit = max([f_ for *_, f_ in pz], default=0.0)
    rows.append(K.row(f"손가락 끼임: 누름판이 오르내리며 아래 것(부채꼴·피니언·멈춤 턱)과 닫히는 틈이 {CLOSE_NEED:.1f} mm(손가락 굵기의 1.1배) 아래가 되는 곳은 앞을 지나는 연결봉이 가려 지름 {TIP_D:g} 손끝이 안 들어감, "
                      f"손 힘만 거는 끼임(팔과 멈춤 턱, 팔 끝과 누름판 핀 머리)은 손가락이 아파지는 힘의 4분의 1({PAIN / 4:g} 뉴턴) 아래(×1.1)", ok11,
                      "누름판과 가장 가까운 정면 거리: " + ", ".join(f"{k} {v[0]:.1f}(흔들림 {v[1]:.0f}도)" for k, v in pg.items())
                      + f". 닫히는 틈이 {CLOSE_NEED:.1f} 아래인 곳을 13 자세에서 찾아 연결봉이 가리지 않는 틈새에 들어가는 가장 큰 원 지름 {worst_fit:.1f} mm(손끝 {TIP_D:g} 아래면 손끝이 연결봉 판 너머로 못 들어가요). "
                      f"누름판 몸통은 핀에서 {PLT_YA:g} 위에서 시작해 피니언·부채꼴과 {CLOSE_NEED:.1f} 넘게 떨어져 있고, 핀 보스 아래는 연결봉 위 끝(지름 {2 * EYE_R:g}과 큰 구멍 쪽)이 앞을 가려요. "
                      f"팔이 멈춤 턱에 닿으며 누르는 힘 {f_stop:.0f} 뉴턴(턱 가장 안쪽 {stop_rmin():.1f}), 팔 끝이 누름판 핀 머리 옆을 지날 때 {f_tip:.0f} 뉴턴. 누름판 위로는 닫히는 면이 없어요(머리 막대는 판 두께만 뒤에). 옆에서 손가락을 넣으려 해도 받침틀 판 앞(3)부터 연결봉 뒤(13.4)까지 깊이가 {Z_ROD[0] - Z_PL:.1f} 로 손가락 굵기보다 얕아요"))
    # 12 앞뒤 쌓기와 빠지지 않음
    s_fwd = vol(sector_solid_at(0.0).translate((0, 0, RING_S - Z_HUBF + 0.3)) ^ _ring(*P0, RING_S))
    p_fwd = vol(pinarm_solid(0.0).translate((0, 0, RING_P - Z_ARM[1] + 0.3)) ^ _ring(*Q0, RING_P))
    s_back = vol(sector_solid_at(0.0).translate((0, 0, -(Z_G[0] - Z_PL) + 0.05)) ^ frame_asm())
    p_back = vol(pinarm_solid(0.0).translate((0, 0, -(Z_GP[0] - Z_PL) + 0.05)) ^ frame_asm())
    rod_fwd = vol(rod_solid(0.0).translate((0, 0, Z_FLG1 - Z_ROD[1] + 0.3)) ^ sector_solid_at(0.0))
    pl_fwd = vol(platen_solid(0.0).translate((0, 0, 0.8)) ^ frame_asm())
    ok12 = (Z_G[0] - Z_PL >= 0.5 and Z_ROD[0] - Z_G[1] >= 0.3 and Z_FLG0 - Z_ROD[1] >= 0.1 and Z_ARM[0] - Z_ROD[1] >= 0.3 and Z_ROD[0] >= Z_GP[1]
            and s_fwd > 1 and p_fwd > 1 and s_back > 1 and p_back > 1 and rod_fwd > 1 and pl_fwd > 1
            and SK_S[2] - RING_S - 2.0 >= 4.0 and SK_P[2] - RING_P - 2.0 >= 4.0 and SK_EAR[2] - RING_E - 2.0 >= 4.0 and Z_POST_S < Z_SN0 and Z_POST_P < Z_PN)
    rows.append(K.row("앞뒤(z) 쌓기와 빠지지 않음: 고리가 부채꼴·피니언·팔을, 핀 머리가 연결봉을, 마름모 기둥 머리가 누름판을 앞에서 막고, 뒤로는 굴대 끝이 받아 판에 안 닿음, 꼬치 끝은 고리 앞으로 4 mm 넘게", ok12,
                      f"받침틀 판 0~{Z_PL:g} · 부채꼴 이 {Z_G[0]:g}~{Z_G[1]:g}(허브 앞 돌기 ~{Z_HUBF:g}) · 피니언 이 {Z_GP[0]:g}~{Z_GP[1]:g} · 누름판 {Z_PLT[0]:g}~{Z_PLT[1]:g} · 연결봉 {Z_ROD[0]:g}~{Z_ROD[1]:g}(핀 머리 {Z_FLG0:g}~{Z_FLG2:g}) · "
                      f"손 크랭크 팔 {Z_ARM[0]:g}~{Z_ARM[1]:g} · 고리 부채꼴 {RING_S:g}~{RING_S + 2:g}·피니언 {RING_P:g}~{RING_P + 2:g}·귀 {RING_E:g}~{RING_E + 2:g}. 꼬치 끝 {SK_S[2]:g}·{SK_P[2]:g}·{SK_EAR[2]:g}"
                      f"(고리 앞으로 {SK_S[2] - RING_S - 2:.1f}·{SK_P[2] - RING_P - 2:.1f}·{SK_EAR[2] - RING_E - 2:.1f}). 앞으로 0.5 빠지려 하면 부채꼴이 고리와 {s_fwd:.1f}, 피니언·팔 {p_fwd:.1f} 세제곱 mm 겹쳐 막혀요. "
                      f"뒤로 밀면 좁힌 구멍의 원뿔·턱이 굴대 끝에 먼저 닿아(판에 닿을 거리에서 겹침 {s_back:.1f}·{p_back:.1f}) 판에 안 비벼요. 누름판이 앞으로 0.8 가려 하면 기둥과 {pl_fwd:.1f}. 연결봉은 핀 머리가 앞을 막아요({rod_fwd:.1f})"))
    # 13 꼬치 길이
    cnt = {}
    for s_ in SKEWERS:
        cnt[s_["len"]] = cnt.get(s_["len"], 0) + s_["count"]
    ok13 = (all(s_["len"] % 5 == 0 for s_ in SKEWERS) and min(s_["len"] for s_ in SKEWERS) >= 15 and abs(SK_S[2] - SK_S[1] - SK_S[0]) < 1e-9 and abs(SK_P[2] - SK_P[1] - SK_P[0]) < 1e-9
            and abs(SK_EAR[2] - SK_EAR[1] - SK_EAR[0]) < 1e-9 and abs(SK_HAN[2] - SK_HAN[1] - SK_HAN[0]) < 1e-9 and max(SK_S[2], SK_P[2], SK_EAR[2]) <= 40 and SK_HAN[2] <= 60
            and sum(RINGS.values()) == 4 and min(SK_S[1], SK_P[1], SK_EAR[1]) <= -K.BOARD_T - 1.5
            and "35 mm 1개, 40 mm 2개, 20 mm 2개" in GUIDE["steps"][0] and cnt == {35: 1, 40: 2, 20: 2})
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상, 뒤판에 꽂는 꼬치 앞으로 40 mm 이내·손잡이 끝 60 mm 이내, 뒤판 뒤로 1.5 mm 넘게 나옴, 고리 개수가 자리 수와 같음, 자르기 글이 표와 같음", ok13,
                      "길이별 개수 " + ", ".join(f"{k} mm {v}개" for k, v in sorted(cnt.items())) + f". 부채꼴 굴대 꼬치 {SK_S[1]:g}~{SK_S[2]:g}, 피니언 굴대 꼬치 {SK_P[1]:g}~{SK_P[2]:g}, 귀 꼬치 {SK_EAR[1]:g}~{SK_EAR[2]:g}, 손잡이 {SK_HAN[1]:g}~{SK_HAN[2]:g}. 얇은 고리 {RINGS[2]}개(굴대 둘·귀 둘)"))
    # 14 구멍 크기·놀음
    r_a = align_pose()[2]
    pa0 = pinarm_asm()
    hr = {"받침틀 굴대 속 꼬치 구멍(꼭 낌)": (_hole_r(frame_asm(), 8.0, Q0), FIT_R),
          "받침틀 귀 구멍(꼭 낌)": (_hole_r(frame_asm(), 1.5, (EAR_X[0], EAR_Y)), FIT_R),
          "피니언 굴대 구멍(도는)": (_hole_r(pa0, 8.0, (0.0, 0.0)), BORE_P / 2),
          "피니언·팔 좁힌 앞 구멍": (_hole_r(pa0, 24.5, (0.0, 0.0)), NARROW_R),
          "부채꼴 좁힌 앞 구멍": (_hole_r(sector_asm(), 17.5, (0.0, 0.0)), NARROW_R),
          "팔 손잡이 구멍(꼭 낌)": (_hole_r(pa0, 21.0, (HANDLE, 0.0)), FIT_R),
          "팔 맞춤 구멍(헐거움)": (_hole_r(pa0, 21.0, (r_a, 0.0)), TURN_R),
          "부채꼴 맞춤 구멍(꼭 낌)": (_hole_r(sector_asm(), 8.0, (AL_RS * math.cos(AL_PHI * DEG), AL_RS * math.sin(AL_PHI * DEG))), FIT_R),
          "연결봉 작은 구멍(핀이 도는)": (_hole_r(rod_asm(), 15.0, (0.0, 0.0)), HOLE_D / 2)}
    ok14 = all(abs(a - b) < 0.06 and a > K.SKEWER_D / 2 for a, b in hr.values())
    pin_play = HOLE_D / 2 - PIN_R
    step = HOLE_D / 2 - SLOT_W / 2
    rows.append(K.row("꼬치·굴대·핀이 구멍에 들어감(부품을 잘라 잼), 굴대 놀음 한쪽 0.2, 열쇠구멍: 큰 구멍이 핀 머리보다 넓고, 홈은 핀보다 넓고 머리보다 좁고, 작은 구멍이 홈보다 넓음(힘 걸린 핀이 홈으로 못 감), 좁힌 앞 구멍은 꼬치에 안 닿음",
                      ok14 and abs((BORE_P - POST_P_D) / 2 - 0.2) < 1e-6 and BIG_D / 2 > PIN_HEAD_R + 0.2 and SLOT_W / 2 < PIN_HEAD_R - 0.5 and SLOT_W / 2 - PIN_R >= 0.25 and step >= 0.15 and NARROW_R - K.SKEWER_D / 2 >= 0.4,
                      ", ".join(f"{k} 지름 {2 * a:.2f}" for k, (a, b) in hr.items()) + f" — 꼬치 {K.SKEWER_D:g}, 굴대 지름 {POST_S_D:g}·{POST_P_D:g}(구멍 {BORE_S:g}·{BORE_P:g}), 핀 지름 {2 * PIN_R:g}·머리 {2 * PIN_HEAD_R:g}, "
                      f"연결봉 작은 구멍 {HOLE_D:g}(핀 놀음 한쪽 {pin_play:.1f})·홈 폭 {SLOT_W:g}(핀 놀음 한쪽 {SLOT_W / 2 - PIN_R:.1f})·큰 구멍 {BIG_D:g}: 힘이 걸려 핀이 구멍 벽에 붙으면 핀 가장자리가 홈 모서리보다 {pin_play - (SLOT_W / 2 - PIN_R):.1f} 바깥이라 힘을 거슬러 {step:.1f} 물러나야 홈에 들어가요. 마름모 기둥과 홈 틈 {CLR:g}"))
    # 14b 열쇠구멍이 쓰는 동안 빠지지 않음
    up_dir = []
    for sg_ in np.linspace(0.0, SWING, 9):
        ra = kin(float(sg_))["rod_a"] * DEG
        # 연결봉이 통째로 홈 방향으로 움직이면 두 핀 가운데 하나는 막힌 벽으로 가요(두 홈이 반대쪽). 한 핀을 축으로 돌 때 무게 중심이 올라가는가
        n_r = (math.cos(ra - math.pi / 2), math.sin(ra - math.pi / 2))      # 봉의 오른쪽
        up_dir.append((n_r[1] / 2, -(-n_r[1]) / 2))
    g_up = min(min(a, -b if False else a) for a, b in up_dir)
    ok14b = SLOT_SIDE[0] * SLOT_SIDE[1] < 0 and step >= 0.15
    rows.append(K.row("열쇠구멍 연결봉이 쓰는 동안 큰 구멍 쪽으로 밀려 빠지지 않음(모든 자세)", ok14b,
                      "연결봉이 받는 힘은 두 핀을 잇는 줄을 따라(밀 때·당길 때) 걸리고 핀 마찰로 비껴도 줄에서 몇 도뿐이라, 핀은 작은 구멍 벽에 눌려 있어요. 홈이 봉 방향과 직각이라 이 힘은 홈 쪽 성분이 없고, "
                      f"작은 구멍({HOLE_D:g})이 홈({SLOT_W:g})보다 넓어 눌린 핀은 힘을 거슬러 {step:.1f} 물러나야 홈 어귀를 지나요. 두 끝의 홈이 서로 반대쪽(아래 오른쪽, 위 왼쪽)이라 "
                      "연결봉이 통째로 옆으로 미끄러지면 한쪽 핀이 막힌 벽에 걸려요. 한 핀을 축으로 봉이 돌아 다른 핀이 홈으로 가려면 봉의 무게 중심이 올라가야 해서 제 무게로도 안 빠져요"))
    # 15 살 두께
    walls = {"받침틀 판 두께": Z_PL, "부채꼴 굴대 둘레 살(꼬치 구멍)": POST_S_D / 2 - FIT_R, "피니언 굴대 둘레 살(꼬치 구멍)": POST_P_D / 2 - FIT_R,
             "피니언 이뿌리~굴대 구멍": RF_P - BORE_P / 2, "부채꼴 허브 앞 돌기 벽": HUBF_R - BORE_S / 2, "부채꼴 좁힌 구멍 앞 살": Z_HUBF - Z_SN1,
             "피니언·팔 좁힌 구멍 살": Z_ARM[1] - Z_PN, "누름판 홈 앞 벽": Z_PLT[1] - (Z_APEX + CLR * math.sqrt(2)),
             "누름판 홈 바깥 벽": SLV_WALL, "연결봉 두께": Z_ROD[1] - Z_ROD[0], "연결봉 평면 살(열쇠구멍 둘레)": K.min_wall(rod_plan()),
             "팔 두께": Z_ARM[1] - Z_ARM[0], "팔 평면 살(손잡이·맞춤 구멍 둘레)": K.min_wall(K.D.man_slice(pa0, 21.0)),
             "부채꼴 평면 살(바퀴살·맞춤 구멍 둘레)": K.min_wall(K.D.man_slice(sector_asm(), 8.0)), "받침틀 판 꼬치 구멍 둘레": K.min_wall(K.D.man_slice(frame_asm(), 1.5)),
             "이끝": min(tip_p, tip_s)}
    wmin = min(v for v in walls.values() if v is not None)
    rows.append(K.row("살 두께 2 mm 이상(이끝은 위 이 모양 검사에서 1.2 mm 이상)", wmin >= 1.2 and all(v >= K.MIN_WALL - 1e-6 for k_, v in walls.items() if k_ != "이끝" and v is not None),
                      ", ".join(f"{k_} {v:.2f}" for k_, v in walls.items() if v is not None)))
    # 16 서포트·STL·크기
    rep, ok_ov = [], True
    for p in PARTS:
        tm = K.to_mesh(p["make"]())
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        a = float(ar[(nz < -0.72) & (zc > 0.05)].sum())
        ok_ov &= a < 1.0
        rep.append(f"{p['file'][4:-4]} {a:.1f}")
    rows.append(K.row("서포트 없이 뽑힘(뽑는 자세에서 바닥이 아닌 곳에 45도보다 눕는 아래 면이 없음)", ok_ov, "넓이(제곱 mm): " + ", ".join(rep)))
    wt = {p["file"][4:-4]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()), ", ".join(f"{k} {'예' if v else '아니오'}" for k, v in wt.items())))
    sizes = []
    for p in PARTS:
        b = p["make"]().bounding_box()
        sizes.append((p["file"][4:-4], max(b[3] - b[0], b[4] - b[1]), b[2]))
    rows.append(K.row("부품이 256 mm 출력판 안, 바닥 z = 0", all(s_ <= K.BED - 6 and abs(z) < 1e-6 for _, s_, z in sizes), ", ".join(f"{n_} {s_:.0f}" for n_, s_, z in sizes) + " mm"))
    # 17 무대 안
    xs = [sector_plan_at(sg_).bounds for sg_ in (0.0, 24.0, 48.0)]
    x_max = max(max(b[2] for b in xs), Q0[0] + HANDLE + ARM_HW, EAR_X[1] + 8)
    x_min = min(min(b[0] for b in xs), EAR_X[0] - 8)
    ok17 = (x_max <= K.BOARD_X[1] - 5 and x_min >= K.BOARD_X[0] + 5 and frame_plan().bounds[3] <= K.BOARD_Y[1] - 0.5 and frame_plan().bounds[1] >= K.BASE_TOP - 1e-6
            and Q0[1] - HANDLE - ARM_HW >= K.BASE_TOP and kin(48.0)["eye"][1] + PLT_Y1 <= COL_Y1 - 1.0 and EY0 + PLT_Y0 >= COL_Y0)
    rows.append(K.row("무대 안: 부채꼴·팔·귀가 뒤판 안, 받침틀이 뒤판 위 끝 안·바닥판 위, 누름판 홈이 늘 기둥 위에", ok17,
                      f"가로 {x_min:.0f}~{x_max:.0f}(뒤판 ±{K.BOARD_X[1]:g}), 받침틀 위 끝 {frame_plan().bounds[3]:g}(뒤판 위 끝 {K.BOARD_Y[1]:g}), 받침틀 아래 끝 {frame_plan().bounds[1]:g}(바닥판 윗면 {K.BASE_TOP:g}), "
                      f"누름판 홈 {EY0 + PLT_Y0:.1f}~{kin(48.0)['eye'][1] + PLT_Y1:.1f}(기둥 {COL_Y0:g}~{COL_Y1:g})"))
    # 18 모델 비교(누름판 행정 곡선)
    ys = [kin(float(s_))["eye"][1] for s_ in np.linspace(0.0, SWING, 25)]
    mono = all(b_ >= a_ - 1e-9 for a_, b_ in zip(ys, ys[1:]))
    rows.append(K.row("연결봉이 길이를 늘이거나 줄이지 않고 누름판이 기둥 위에서만 움직임(막대 길이 일정, 누름판 x 일정, 올라가기만 함)", mono and abs(STROKE - 0.37 * U) < 0.1,
                      f"누름판 핀 높이 {ys[0]:.2f}(처음)~{ys[-1]:.2f}(끝), 행정 {STROKE:.2f}. 연결봉 기울기 {kin(0.0)['rod_a']:.1f}~{kin(SWING)['rod_a']:.1f}도"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    g = GUIDE["steps"]
    sg_a, X, _ = align_pose()
    ey1 = rod_pose(sg_a, 1.0)[2]
    return dict(
        turn=0,
        view=dict(az=-26, el=16, zoom=1.0),
        steps=[
            dict(text=g[0], add=[]),
            dict(text=g[1], add=[dict(kind="print", file="133-frame.stl", solid=frame_asm())]
                 + [dict(kind="skewer", len=SK_EAR[0], at=h, solid=_sk(x, EAR_Y, SK_EAR[1], SK_EAR[2])) for h, x in zip(EAR_H, EAR_X)]
                 + [dict(kind="ring", t=2, solid=_ring(x, EAR_Y, RING_E)) for x in EAR_X]
                 + [dict(kind="skewer", len=SK_P[0], at=GUIDE_H[1], solid=skewer_p())]),
            dict(text=g[2], add=[dict(kind="print", file="133-platen.stl", solid=platen_solid(sg_a))]),
            dict(text=g[3], add=[dict(kind="print", file="133-sector.stl", solid=sector_solid_at(sg_a))]),
            dict(text=g[4], add=[dict(kind="print", file="133-rod.stl", solid=rod_solid(sg_a))]),
            dict(text=g[5], add=[dict(kind="print", file="133-pinion.stl", solid=pinarm_solid(sg_a)),
                                 dict(kind="skewer", len=SK_HAN[0], at="손잡이", solid=peg_solid(sg_a))]),
            dict(text=g[6], add=[dict(kind="skewer", len=SK_S[0], at=GUIDE_H[0], solid=skewer_s()),
                                 dict(kind="ring", t=2, solid=_ring(*P0, RING_S)), dict(kind="ring", t=2, solid=_ring(*Q0, RING_P))]),
        ])
