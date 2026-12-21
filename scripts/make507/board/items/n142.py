# 142 변하는 이송 거리 장치(구멍판 방식) — 받침(가운데 굴대 + 고정 피니언 + 안내 둘 한 몸) · 원판(유성 굴대 한 몸) · 유성 기어(크랭크 핀 한 몸) · 연결 막대 · 안내 막대 · 손잡이 바퀴
# 3D 모델 src/mm507/models/m142.ts, 키트 src/mm507/kit/k142.ts, 설계표 docs/mm507-sheets/142.md. 좌표 mm = 모델 × 50(옮기지 않음).
#   x 오른쪽 +, y 위 +(책상 0), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z −6~0).
# 원리(모델과 같음): 큰 원판이 가운데 굴대 둘레를 돌며, 원판에 실린 유성 기어(이 16)가 굴대 끝에 붙박인 피니언(이 8)에 물려
#   원판 한 바퀴에 1.5 바퀴 돌아요(원판에 대해서는 반 바퀴). 유성 기어의 크랭크 핀(축에서 4.5)이 연결 막대(42.5)로 안내 막대를 오르내리게 해요.
#   크랭크 핀이 원판 가운데에 가까워졌다 멀어졌다 해서, 한 바퀴 오르내림 폭이 바퀴마다 달라지고 2 바퀴마다 되풀이돼요.
# 출력으로 바꾼 곳:
#   · 연결 막대가 한 주기 동안 원판 앞면의 모든 자리를 지나가서(실제로 재어 봄) 원판에는 손잡이 꼬치를 세울 수 없어요.
#     그래서 원판 테에 이(31개)를 내고, 왼쪽 위에 같은 크기의 손잡이 바퀴(이 31개)를 물렸어요(손잡이 한 바퀴 = 원판 한 바퀴).
#   · 고정 피니언은 받침의 가운데 굴대 끝과 한 몸이에요(이 8개 피니언은 너무 작아 따로 뽑아 끼울 구멍을 낼 수 없어요).
#     원판 구멍은 피니언보다 커서 피니언 위로 넘어가 굴대에 끼워져요.
#   · 안내 둘은 받침과 한 몸인 홈(뒤 받침면 · 바깥 벽 · 45도 턱)이고, 안내 막대 양 끝은 키가 큰 미끄럼 발(높이 42)로 바꾸었어요(끼임 때문에).
import io
import math
from functools import lru_cache

import core as K
import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

NO = 142
NAME = "변하는 이송 거리 장치"
MODEL = "m142"

DEG = math.pi / 180
TAU = 2 * math.pi

# ═════════════════ 모델 값(× 50) ═════════════════
S50 = 50.0
O = (0.0 * S50, 1.9 * S50)                 # 원판 중심 = 고정 피니언 축 (0, 95)
ECC = 0.3 * S50                            # 유성 기어 편심 15
ZP, ZS = 8, 16                             # 고정 피니언 · 유성 기어 잇수
MOD = 0.025 * S50                          # 모듈 1.25
RPP, RPS = ZP * MOD / 2, ZS * MOD / 2      # 피치 반지름 5, 10
CR = 0.09 * S50                            # 크랭크 반지름 4.5
CRANK_DEG = 158.75                         # 크랭크의 기어 위 각(모델)
L_ROD = 0.85 * S50                         # 연결 막대 42.5
R_DISK = 0.62 * S50                        # 원판 반지름 31
BAR_HALF = 0.8 * S50                       # 안내 막대 반 길이 40
BAR_TOP, BAR_BOT = 0.025 * S50, -12.75         # 막대 몸 위·아래(볼트 점 기준) 1.25(모델), −12.75(모델 −6.75 보다 6 깊게: 미끄럼 발이 벽을 미는 힘에 굽지 않게)
GUIDE_X = 0.78 * S50                       # 안내 자리 ±39
PERIOD = 2                                 # 원판 2 바퀴마다 같은 움직임(유성 16 : 피니언 8)

# ── 보충: 손잡이 바퀴 ──
ZD = 31                                    # 원판 테 이(피치 반지름 31 = 원판 반지름)
MOD_D = 2.0
ZH = 31                                    # 손잡이 바퀴 이(원판과 같음 → 1 : 1)
PHI_H = 140 * DEG                          # 원판에서 본 손잡이 바퀴 방향
CD_H = (ZD + ZH) * MOD_D / 2               # 62
H = (O[0] + CD_H * math.cos(PHI_H), O[1] + CD_H * math.sin(PHI_H))
R_H = 18.0                                 # 손잡이 꼬치 자리(바퀴 축에서): 18 이 하한. 짧을수록 막대가 막혔을 때 불어나는 힘이 작아요

# ═════════════════ 부품 치수 ═════════════════
PLAY = 0.2                                 # 굴대·구멍 한쪽 틈
GEAR_BL = 0.15
BEAR_D = 14.0                              # 원판이 도는 굴대 지름(피니언 이끝 13.5 보다 굵음)
STUD_D = 11.0                              # 유성 굴대(따로 눕혀 뽑아 원판 구멍에 꽂음): 가늘수록 잠김에 강하고(유성 기어 둘레 마찰), 굵을수록 굽힘에 강해요
AX_Z0 = 5.0                                # 원판의 유성 굴대 구멍 바닥(원판 뒷면 4.5 위 0.5 막힘)
AX_FIT = 0.075                             # 유성 굴대 구멍 한쪽 틈(꼬치 꼭 끼움 구멍과 같은 틈: 꼭 끼워 움직이지 않음)
AX_FLAT = 0.15                             # 유성 굴대를 눕혀 뽑을 때 바닥에 닿는 납작한 면 깊이(원판 안에서는 둘레 방향 +x 쪽을 봄, 돌지 않게 구멍도 같은 모양)
STUD_BOSS_R = 8.0
HSH_D = 10.0                               # 손잡이 바퀴 굴대
PIN_D = 7.0                                # 막대 핀(안내 막대와 한 몸, 세워 뽑힘)
CPIN_D = 8.0                               # 크랭크 핀(유성 기어와 한 몸, 세워 뽑힘): 막대가 막혔을 때 가장 큰 힘을 받아 굵게
PIN_HOLE = PIN_D + 2 * PLAY
CPIN_HOLE = CPIN_D + 2 * PLAY
EYE_R = PIN_HOLE / 2 + 2.3                 # 연결 막대 눈(막대 핀) 바깥 반지름 6.0
CEYE_R = CPIN_HOLE / 2 + 2.3               # 연결 막대 눈(크랭크 핀) 바깥 반지름 6.5
ROD_W = 8.0
HUB_RD = 9.5                               # 원판 굴대 통 바깥 반지름
HUB_RH = 7.5                               # 손잡이 바퀴 통
POST_R = 5.5                               # 손잡이 기둥
WASH_R = 5.6                               # 가운데 막이 고리 바깥 반지름(유성 기어 이끝을 막음)
SHOE_X0 = 34.0                             # 미끄럼 발 안쪽 끝(바깥 끝 = 막대 끝 40)
SHOE_HB = 21.0                             # 미끄럼 발 반 높이(높을수록 덜 끼임)
PAD_X0 = 33.5                              # 안내 받침면 안쪽 끝
WALL_X0, WALL_X1 = BAR_HALF + 0.3, BAR_HALF + 3.3     # 안내 바깥 벽
LIP_IN = 38.0                              # 턱 안쪽 끝
GUIDE_Y = (13.0, 94.0)                     # 안내 세로 범위
LIP_Y1 = 60.0                              # 턱은 이 높이 아래만(위는 막대를 앞에서 넣는 창)
MOUNTS = ["G2", "O2", "K13", "O10", "N15"]        # 받침을 거는 꼬치 자리
MOUNT_BOSS = ["K13", "O10", "N15"]
# 맞물림 열쇠(앞쪽 2.5 mm): 피니언은 이 하나(조립 자세에서 유성 기어 쪽)만 남기고, 유성 기어는 그 이가 들어갈 이 사이 둘(반 바퀴 떨어짐)만 남기고 막음
KEY_Z0, KEY_FULL = 28.0, 30.5

# ── 앞뒤(z) 쌓기(뒤판 앞면 0) ──
Z_PL = (0.0, 4.0)                          # 받침판
Z_COL = 4.5                                # 받침 턱(원판·손잡이 바퀴가 얹힘)
Z_D = (4.5, 8.5)                           # 원판 · 손잡이 바퀴 판
Z_DHUB = 12.0                              # 원판 굴대 통 · 유성 굴대 받침 윗면
Z_BEAR = 12.0                              # 원판 굴대 윗면(여기서 피니언)
Z_G = (12.3, 30.5)                         # 유성 기어 · 고정 피니언
Z_STUD = 23.4                              # 유성 굴대 원기둥 끝(그 위는 45도 뾰족)
Z_BORE = 24.0                              # 유성 기어 구멍 원기둥 끝(그 위는 45도)
Z_WASH = (30.8, 32.8)                      # 가운데 막이 고리
Z_CTIP = 33.0                              # 가운데 굴대 끝
Z_ROD = (33.3, 37.3)                       # 연결 막대
Z_RING = (37.6, 39.6)                      # 크랭크 핀 · 막대 핀 고리
Z_PTIP = 39.8                              # 핀 끝
Z_BAR = (29.0, 33.0)                       # 안내 막대(연결 막대 뒤)
Z_PAD = 28.7                               # 안내 받침면
Z_LIP0, Z_WALL = 31.3, 36.0                # 턱 시작, 벽 위끝
Z_HHUB = 17.6                              # 손잡이 바퀴 통 끝(앞쪽은 꼬치 굵기 구멍만 남은 턱)
Z_HCONE = 14.6                             # 통 구멍이 45도로 좁아지기 시작
Z_HSH = 14.4                               # 손잡이 굴대(지름 10) 끝
Z_HRING = (17.9, 19.9)
Z_HTIP = 20.1
Z_POST = 42.0                              # 손잡이 기둥 끝
Z_SKB = 30.0                               # 손잡이 꼬치 구멍 바닥
SK_HAND = 30
Z_HAND = (Z_SKB, Z_SKB + SK_HAND)          # 손잡이 꼬치 30~60
Z_MB = 10.0
SK_MOUNT = (15, -6.0, 9.0)
Z_ROD_MID = (Z_ROD[0] + Z_ROD[1]) / 2
Z_GMID = (Z_G[0] + KEY_Z0) / 2

HAND_N = 10.0
MU_LOW = 0.2                               # 출력한 플라스틱끼리 마찰의 흔한 하한(0.2~0.4)
MU_FORCE = (MU_LOW, 0.3, 0.5)              # 막대가 막힌 채 억지로 돌릴 때 힘이 불어나는 양을 셀 마찰(낮을수록 크게 불어나요). 0.2 = 다듬은 출력 플라스틱끼리의 흔한 하한
TOL_V = 0.01
LOCK_MU_MIN = 0.77
LIM_X = 10.0 / 1.1                         # 층을 가로지르는 굽힘 한도(세워 뽑은 굴대·핀)
LIM_P = 15.0 / 1.1                         # 층과 나란한 굽힘 한도(이뿌리·판)
LIM_K = 35.0 / 1.1                         # 꼬치(대나무) 굽힘 한도
FINGER_D, FINGER_LEN = 16.0, 15.0
FINGER_MIN = 12.0 * 1.1
RHO, FILL = 1.24e-3, 0.55

U_A = math.pi                              # 조립 자세: 유성 굴대가 원판 가운데 바로 위
BAR_ENTRY = 81.5                           # 막대를 앞에서 넣는 높이(턱 위, 피니언 아래)

SKEWERS = [
    dict(len=SK_MOUNT[0], count=len(MOUNTS), use=f"받침 걸이 꼬치({', '.join(MOUNTS)}) — 뒤판에 먼저 꽂고 받침을 끼워요", at=list(MOUNTS)),
    dict(len=SK_HAND, count=1, use="손잡이(손잡이 기둥 끝 구멍 바닥까지 꼭 끼워요)", at=[]),
]
RINGS = {2: 3, 4: 0}
BUY = [("(고리가 핀에서 헐렁할 때만) 종이테이프 또는 마스킹테이프", "조금")]


# ═════════════════ 움직임(모델의 닫힌 식) ═════════════════
def _spur(u):
    """모델 planet142 의 평기어 자전 각(라디안). u = 원판 각(판화 자세 0, 반시계 +)"""
    a = u - math.pi / 2
    s1, s2 = TAU / ZP, TAU / ZS
    return a + math.pi - s2 - (s2 / s1) * (s1 / 2 - a)


def kin(u, ecc=ECC, cr=CR, L=L_ROD):
    S = (O[0] + ecc * math.sin(u), O[1] - ecc * math.cos(u))
    psi = _spur(u) + CRANK_DEG * DEG
    pin = (S[0] + cr * math.cos(psi), S[1] + cr * math.sin(psi))
    tilt = math.asin(max(-1.0, min(1.0, -pin[0] / L)))
    bar_y = pin[1] - math.sqrt(max(0.0, L * L - pin[0] * pin[0]))
    return dict(S=S, pin=pin, tilt=tilt, barY=bar_y, psi=psi, R=math.dist(pin, O))


# ═════════════════ 기어 윤곽 ═════════════════
# 작은 피니언(이 8개)은 이뿌리가 가늘어서, 이 두께를 유성 기어에서 0.1 mm 옮겨 오고 이끝·이뿌리를 0.2 모듈 바깥으로 옮겼어요
# (유성 기어는 같은 만큼 안쪽으로, 가운데 거리 15 는 그대로). 피니언 이끝은 0.3 깎아 뾰족하지 않게 했어요.
GEAR_D, GEAR_X, GEAR_TRIM = 0.1, 0.2, 0.3


def gear_r(z, m):
    """(이끝 반지름, 이뿌리 반지름, 피치원 이 두께)"""
    rp = z * m / 2
    if (z, m) == (ZP, MOD):
        return rp + m + GEAR_X * m - GEAR_TRIM, rp - 1.25 * m + GEAR_X * m, math.pi * m / 2 + GEAR_D - GEAR_BL / 2
    if (z, m) == (ZS, MOD):
        return rp + m - GEAR_X * m, rp - 1.25 * m - GEAR_X * m, math.pi * m / 2 - GEAR_D - GEAR_BL / 2
    return rp + m, rp - 1.25 * m, math.pi * m / 2 - GEAR_BL


@lru_cache(None)
def _outline(z, m):
    ra, rf, s = gear_r(z, m)
    return K.CM.involute_gear(z, m, s=s, ra=ra, rf=rf)


def _put(g, ang, c):
    return affinity.translate(affinity.rotate(g, ang, origin=(0, 0), use_radians=True), *c)


def _free_mid(ga, gb_of, step, n=240):
    free = [not ga.intersects(gb_of(-step / 2 + step * k / n)) for k in range(n)]
    best, run, start = (0, 0), 0, 0
    for k in range(2 * n):
        if free[k % n]:
            if run == 0:
                start = k
            run += 1
            if run > best[0]:
                best = (run, start)
        else:
            run = 0
    mid = best[1] + (best[0] - 1) / 2
    return -step / 2 + step * (mid % n) / n


@lru_cache(None)
def _fix():
    """유성 기어(모델 식 + 고친 각)·손잡이 바퀴(−u + 각)가 이 사이 한가운데에 오게 하는 작은 각"""
    S = kin(0.0)["S"]
    gp = _outline(ZP, MOD)
    fp = _free_mid(_put(gp, 0.0, O), lambda c: _put(_outline(ZS, MOD), _spur(0.0) + c, S), TAU / ZS)
    gd = _put(_outline(ZD, MOD_D), 0.0, O)
    fh = _free_mid(gd, lambda c: _put(_outline(ZH, MOD_D), c, H), TAU / ZH)
    return fp, fh


def planet_ang(u):
    return _spur(u) + _fix()[0]


def handle_ang(u):
    return -u * ZD / ZH + _fix()[1]


CRANK_LOC = None                           # 기어 자기 좌표의 크랭크 각(라디안) — 아래에서 정함


def _crank_loc():
    return CRANK_DEG * DEG - _fix()[0]


def crank_xy():
    a = _crank_loc()
    return CR * math.cos(a), CR * math.sin(a)


POST_LOC = None


def _post_loc():
    """손잡이 기둥의 바퀴 자기 좌표 각: 조립 자세에서 원판 반대쪽(바깥)을 봄"""
    return PHI_H - handle_ang(U_A)


def post_xy(u):
    a = handle_ang(u) + _post_loc()
    return H[0] + R_H * math.cos(a), H[1] + R_H * math.sin(a)


# ── 맞물림 열쇠 ──
KEY_KEEP = 2                               # 열쇠 층에 남기는 피니언 이(조립 자세에서 유성 기어 쪽, 위): 틀리게 끼우면 바로 이 이에 막혀 끝까지 안 들어가요
KEY_KS = tuple(k for k in range(ZP) if k != KEY_KEEP)   # 열쇠 층에서 뺀 피니언 이


@lru_cache(None)
def key_gaps():
    """피니언 이 k 가 유성 기어 쪽을 볼 때(원판 각 90 + 45k 도와 그 한 바퀴 뒤) 그 이를 마주 보는 유성 기어 이 사이"""
    st = TAU / ZS
    out = []
    for k in KEY_KS:
        for extra in (0.0, TAU):
            u = (90 + 45 * k) * DEG + extra
            S = kin(u)["S"]
            th = planet_ang(u)
            a_to_o = math.atan2(O[1] - S[1], O[0] - S[0])
            out.append(int(round(((a_to_o - th) / st - 0.5))) % ZS)
    return tuple(sorted(set(out)))


def _fan(a0, a1, r):
    n = max(2, int(abs(a1 - a0) / DEG) + 1)
    return Polygon([(0.0, 0.0)] + [(r * math.cos(a0 + (a1 - a0) * k / n), r * math.sin(a0 + (a1 - a0) * k / n)) for k in range(n + 1)])


def _circ(x, y, r, n=64):
    return Point(x, y).buffer(r, n)


def _ann(x, y, ro, ri):
    return _circ(x, y, ro).difference(_circ(x, y, ri))


def _clean(g):
    g = shapely.set_precision(g.buffer(0.02, 8).buffer(-0.02, 8), 0.001)
    polys = [p for p in getattr(g, "geoms", [g]) if p.geom_type == "Polygon" and p.area > 0.01]
    return max(polys, key=lambda p: p.area) if len(polys) == 1 else unary_union(polys)


@lru_cache(None)
def pinion_key():
    """열쇠 층의 피니언: 이 KEY_KS 를 이뿌리 원까지 깎음"""
    o = _outline(ZP, MOD)
    st = TAU / ZP
    rf = gear_r(ZP, MOD)[1]
    cut = unary_union([_fan(st * (k - 0.5) + 1e-4, st * (k + 0.5) - 1e-4, RPP + MOD + 5) for k in KEY_KS]).difference(_circ(0, 0, rf + 0.05, 256))
    return o.difference(cut)


@lru_cache(None)
def planet_key(grow):
    """열쇠 층의 유성 기어: 피니언의 빠진 이를 만나는 이 사이(열넷)를 이 옆면에서 grow 만큼 메움(45도로 차오름, 끝은 이끝 원)"""
    o = _outline(ZS, MOD)
    if grow <= 0:
        return o
    st = TAU / ZS
    tip = _circ(0, 0, gear_r(ZS, MOD)[0], 256)
    grown = o.buffer(grow, 16)
    fills = [_fan(st * j, st * (j + 1), RPS + MOD + 5).intersection(tip).intersection(grown).difference(o) for j in key_gaps()]
    fills = [shapely.set_precision(f, 0.001) for f in fills]
    fills = [p for f in fills for p in getattr(f, "geoms", [f]) if p.geom_type == "Polygon" and p.area > 0.02]
    return unary_union([o] + [p.buffer(0.01, 4) for p in fills])


# ═════════════════ 평면 모양 ═════════════════
def _hole_pts():
    return [K.hole(n) for n in MOUNTS]


@lru_cache(None)
def guide_plan(s):
    """안내 하나(받침면 + 바깥 벽)의 평면"""
    return box(min(s * PAD_X0, s * WALL_X1), GUIDE_Y[0], max(s * PAD_X0, s * WALL_X1), GUIDE_Y[1])


MOUNT_PAD = ["G2", "O2"]                   # 안내 받침면 속 걸이 꼬치(둘레를 반지름 5.5 로 넓힘)
Z_HOLE = SK_MOUNT[2] + 0.5                 # 받침면 속 꼬치 구멍 끝(그 위는 45도로 막음)
UNDER_R = 34.5                             # 원판·손잡이 바퀴 아래 받침판을 얇게(원판이 기울어도 안 닿게)
Z_UNDER = 3.0


@lru_cache(None)
def frame_plan():
    gl, gr = (-GUIDE_X, 88.0), (GUIDE_X, 88.0)
    k13, o10 = K.hole("K13"), K.hole("O10")
    parts = [_circ(*O, 20.0), K.stadium(O, H, 14), _circ(*H, 10.0), K.stadium(O, k13, 12), K.stadium(O, o10, 12), K.stadium(k13, K.hole("N15"), 12), K.stadium(o10, K.hole("N15"), 12),
             K.stadium(O, gl, 12), K.stadium(O, gr, 12), guide_plan(-1), guide_plan(1),
             _circ(*k13, 5.5), _circ(*o10, 5.5)] + [_circ(*K.hole(n), 5.5) for n in MOUNT_PAD]
    g = unary_union(parts).buffer(1.0, 16).buffer(-1.0, 16)
    for n in MOUNTS:
        g = g.difference(K.fit_hole(*K.hole(n)))
    return g


@lru_cache(None)
def under_zone():
    """받침판을 z 0~3 으로 얇게 하는 곳: 원판·손잡이 바퀴 아래(턱 둘레와 안내·꼬치 돋을은 뺌)"""
    z = unary_union([_circ(*O, UNDER_R), _circ(*H, UNDER_R)]).difference(_circ(*O, 12.0)).difference(_circ(*H, 8.5))
    keep = unary_union([guide_plan(-1), guide_plan(1)] + [_circ(*K.hole(n), 6.5) for n in MOUNTS]).buffer(0.5)
    return z.difference(keep)


def _pad_plan(s):
    return unary_union([box(min(s * PAD_X0, s * WALL_X1), GUIDE_Y[0], max(s * PAD_X0, s * WALL_X1), GUIDE_Y[1]),
                        _circ(*K.hole(MOUNT_PAD[0 if s < 0 else 1]), 5.5)])


def _lip_layers(s):
    """45도 턱(아래 면이 막대 발의 모따기와 나란, 틈 0.3)"""
    L = []
    z = Z_LIP0
    while z < Z_WALL - 1e-9:
        xi = max(LIP_IN, WALL_X0 - (z - Z_LIP0))
        z1 = min(z + 0.5, Z_WALL)
        if xi < WALL_X0 - 0.05:
            g = box(min(s * xi, s * WALL_X1), GUIDE_Y[0], max(s * xi, s * WALL_X1), LIP_Y1)
            L.append((g, z - 0.01, z1))
        z = z1
    return L


@lru_cache(None)
def frame_layers():
    pl = frame_plan()
    uz = under_zone()
    L = [(pl.difference(uz), Z_PL[0], Z_PL[1]), (pl.intersection(uz), Z_PL[0], Z_UNDER)]
    for s in (-1, 1):
        pad = _pad_plan(s)
        wall = box(min(s * WALL_X0, s * WALL_X1), GUIDE_Y[0], max(s * WALL_X0, s * WALL_X1), GUIDE_Y[1])
        hx, hy = K.hole(MOUNT_PAD[0 if s < 0 else 1])
        L.append((pad.difference(K.fit_hole(hx, hy)), Z_PL[1] - 0.01, Z_HOLE))
        z, r = Z_HOLE, K.FIT_D / 2
        while r > 0.3:
            r -= 0.5
            L.append((pad if r <= 0.3 else pad.difference(_circ(hx, hy, r, 32)), z - 0.01, z + 0.5))
            z += 0.5
        L += [(pad, z - 0.01, Z_PAD), (wall, Z_PAD - 0.01, Z_WALL)]
        L += _lip_layers(s)
    for n in MOUNT_BOSS:
        x, y = K.hole(n)
        L.append((_circ(x, y, 5.5).difference(K.fit_hole(x, y)), Z_PL[1] - 0.01, Z_MB))
    # 가운데: 턱 · 원판 굴대 · 고정 피니언(앞 2.5 mm 는 이 하나만 남김) · 꼬치 굵기 끝
    L += [(_circ(*O, 11.0), Z_PL[1] - 0.01, Z_COL), (_circ(*O, BEAR_D / 2), Z_COL - 0.01, Z_BEAR),
          (_put(_outline(ZP, MOD), 0.0, O), Z_BEAR - 0.01, KEY_Z0 - 0.02), (_put(pinion_key(), 0.0, O), KEY_Z0 - 0.03, Z_G[1]),
          (_circ(*O, K.SKEWER_D / 2, 32), Z_G[1] - 0.01, Z_CTIP)]
    # 손잡이 바퀴 굴대
    L += [(_circ(*H, 7.5), Z_PL[1] - 0.01, Z_COL), (_circ(*H, HSH_D / 2), Z_COL - 0.01, Z_HSH),
          (_circ(*H, K.SKEWER_D / 2, 32), Z_HSH - 0.01, Z_HTIP)]
    return L


# ── 원판(자기 좌표: 중심 원점, 유성 굴대는 (0, −15)) ──
STUD_LOC = (0.0, -ECC)


@lru_cache(None)
def _windows(r0, r1, keep, spokes):
    """바퀴살 창: r0~r1 고리에서 keep(원 목록) 둘레와 살(각 목록, 폭 5)을 뺀 것"""
    w = _ann(0, 0, r1, r0)
    for (x, y, r) in keep:
        w = w.difference(_circ(x, y, r))
    for a in spokes:
        w = w.difference(LineString([(0, 0), (40 * math.cos(a * DEG), 40 * math.sin(a * DEG))]).buffer(2.5, 16))
    return w


@lru_cache(None)
def disk_plan():
    g = _outline(ZD, MOD_D).difference(_circ(0, 0, BEAR_D / 2 + PLAY))
    win = _windows(HUB_RD + 2.0, ZD * MOD_D / 2 - 1.25 * MOD_D - 2.5, ((*STUD_LOC, STUD_BOSS_R + 2.5),), (30, 90, 150, 210, 330))
    return _clean(g.difference(win))


@lru_cache(None)
def axle_sec(grow=0.0):
    """유성 굴대 단면(원판 자기 좌표, 유성 굴대 자리 가운데): 원에서 +x 쪽 AX_FLAT 만큼 납작. grow = 구멍 틈"""
    sx, sy = STUD_LOC
    r = STUD_D / 2 + grow
    return _circ(sx, sy, r, 96).difference(box(sx + STUD_D / 2 - AX_FLAT + grow, sy - r - 1, sx + r + 1, sy + r + 1))


@lru_cache(None)
def disk_print_layers():
    """원판 출력 모양(유성 굴대 구멍, 굴대는 따로)"""
    bore = _circ(0, 0, BEAR_D / 2 + PLAY)
    sx, sy = STUD_LOC
    hole = axle_sec(AX_FIT)
    def polys(g):
        return unary_union([q for q in getattr(g, "geoms", [g]) if q.geom_type == "Polygon" and q.area > 0.01])
    return ((disk_plan(), Z_D[0], AX_Z0), (polys(disk_plan().difference(hole)), AX_Z0 - 0.01, Z_D[1]),
            (polys(unary_union([_circ(0, 0, HUB_RD).difference(bore), _circ(sx, sy, STUD_BOSS_R)]).difference(hole)), Z_D[1] - 0.01, Z_DHUB))


@lru_cache(None)
def axle_layers():
    """유성 굴대(원판 자기 좌표, 조립 높이)"""
    return ((axle_sec(), AX_Z0, Z_STUD),)


@lru_cache(None)
def disk_layers():
    """움직임·겹침·그림에 쓰는 원판(유성 굴대를 끼운 채): 원판 출력 모양 + 유성 굴대"""
    return disk_print_layers() + axle_layers()


# ── 유성 기어(자기 좌표: 중심 원점) ──
@lru_cache(None)
def planet_layers():
    bore_r = STUD_D / 2 + PLAY
    L = [(_outline(ZS, MOD).difference(_circ(0, 0, bore_r)), Z_G[0], Z_BORE)]
    z = Z_BORE
    while z < Z_G[1] - 1e-9:
        z1 = min(z + 0.5, Z_G[1])
        r = bore_r - (z - Z_BORE)
        if z >= KEY_FULL - 1e-9:
            o = planet_key(50.0)
        elif z >= KEY_Z0 - 1e-9:
            o = planet_key(round(z1 - KEY_Z0, 3))
        else:
            o = _outline(ZS, MOD)
        g = o if r <= 0.3 else o.difference(_circ(0, 0, r, 64))
        L.append((g, z - 0.01, z1))
        z = z1
    px, py = crank_xy()
    L += [(_circ(px, py, CPIN_D / 2), Z_G[1] - 0.01, Z_ROD[1]), (_circ(px, py, K.SKEWER_D / 2, 48), Z_ROD[1] - 0.01, Z_PTIP)]
    return tuple(L)


# ── 손잡이 바퀴(자기 좌표: 축 원점) ──
@lru_cache(None)
def hwheel_plan():
    a = _post_loc()
    px, py = R_H * math.cos(a), R_H * math.sin(a)
    g = _outline(ZH, MOD_D).difference(_circ(0, 0, HSH_D / 2 + PLAY))
    win = _windows(HUB_RH + 2.0, ZH * MOD_D / 2 - 1.25 * MOD_D - 2.5, ((px, py, POST_R + 2.5),),
                   tuple(round(math.degrees(a) + d, 3) for d in (60, 120, 180, 240, 300)))
    return _clean(g.difference(win))


@lru_cache(None)
def hwheel_layers():
    a = _post_loc()
    px, py = R_H * math.cos(a), R_H * math.sin(a)
    bore = _circ(0, 0, HSH_D / 2 + PLAY)
    post = _circ(px, py, POST_R)
    L = [(hwheel_plan(), Z_D[0], Z_D[1]), (_circ(0, 0, HUB_RH).difference(bore), Z_D[1] - 0.01, Z_HCONE)]
    z, r = Z_HCONE, HSH_D / 2 + PLAY
    while r - 0.5 > K.TURN_D / 2 - 1e-9:
        r -= 0.5
        L.append((_ann(0, 0, HUB_RH, r), z - 0.01, z + 0.5))
        z += 0.5
    L.append((_ann(0, 0, HUB_RH, K.TURN_D / 2), z - 0.01, Z_HHUB))
    return tuple(L) + (
            (post, Z_D[1] - 0.01, Z_SKB), (post.difference(K.fit_hole(px, py)), Z_SKB - 0.01, Z_POST))


# ── 연결 막대(자기 좌표: 윗눈 원점, 아래로 L) ──
@lru_cache(None)
def rod_plan():
    g = unary_union([K.stadium((0, 0), (0, -L_ROD), ROD_W), _circ(0, 0, CEYE_R), _circ(0, -L_ROD, EYE_R)])
    return g.difference(_circ(0, 0, CPIN_HOLE / 2)).difference(_circ(0, -L_ROD, PIN_HOLE / 2))


def rod_layers():
    return ((rod_plan(), Z_ROD[0], Z_ROD[1]),)


# ── 안내 막대(자기 좌표: 볼트 점 원점) ──
@lru_cache(None)
def bar_plan():
    shoes = [box(SHOE_X0, -SHOE_HB, BAR_HALF, SHOE_HB), box(-BAR_HALF, -SHOE_HB, -SHOE_X0, SHOE_HB)]
    return unary_union([box(-BAR_HALF, BAR_BOT, BAR_HALF, BAR_TOP), _circ(0, 0, PIN_D / 2 + 2.3)] + shoes)


@lru_cache(None)
def bar_layers():
    L = [(bar_plan(), Z_BAR[0], Z_BAR[1] - 2.0)]
    z = Z_BAR[1] - 2.0
    while z < Z_BAR[1] - 1e-9:
        d = z + 0.5 - (Z_BAR[1] - 2.0)
        L.append((bar_plan().intersection(box(-(BAR_HALF - d), -50, BAR_HALF - d, 50)), z - 0.01, z + 0.5))
        z += 0.5
    L += [(_circ(0, 0, PIN_D / 2), Z_BAR[1] - 0.01, Z_ROD[1]), (_circ(0, 0, K.SKEWER_D / 2, 48), Z_ROD[1] - 0.01, Z_PTIP)]
    return tuple(L)


def _ring2d():
    return _ann(0, 0, K.RING_OD / 2, K.RING_D / 2)


def _wash2d():
    return _ann(0, 0, WASH_R, K.RING_D / 2)


def _sk2d():
    return _circ(0, 0, K.SKEWER_D / 2, 32)


# ═════════════════ 자세마다 놓기 ═════════════════
def _tr(layers, deg, x, y):
    return [(affinity.translate(affinity.rotate(g, deg, origin=(0, 0)), x, y), z0, z1) for g, z0, z1 in layers]


@lru_cache(None)
def statics():
    d = {"받침": frame_layers()}
    for n in MOUNTS:
        x, y = K.hole(n)
        d[f"걸이 꼬치 {n}"] = [(affinity.translate(_sk2d(), x, y), SK_MOUNT[1], SK_MOUNT[2])]
    d["가운데 막이 고리"] = [(affinity.translate(_wash2d(), *O), Z_WASH[0], Z_WASH[1])]
    d["손잡이 굴대 고리"] = [(affinity.translate(_ring2d(), *H), Z_HRING[0], Z_HRING[1])]
    return d


@lru_cache(None)
def _lay(key):
    if key == "disk":
        return disk_layers()
    if key == "planet":
        return planet_layers()
    if key == "hw":
        return hwheel_layers()
    if key == "hsk":
        return ((_sk2d(), Z_HAND[0], Z_HAND[1]),)
    if key == "rod":
        return rod_layers()
    if key == "bar":
        return bar_layers()
    if key == "ring":
        return ((_ring2d(), Z_RING[0], Z_RING[1]),)
    raise KeyError(key)


@lru_cache(None)
def _plan(key):
    L = _lay(key)
    return unary_union([g for g, _, _ in L]), min(z0 for _, z0, _ in L), max(z1 for _, _, z1 in L)


def placements(u, bar_y=None):
    """움직이는 부품마다 (층 열쇠, 돌림 각(도), x, y). bar_y 를 주면 막대만 그 높이(조립 중)"""
    k = kin(u)
    S, pin = k["S"], k["pin"]
    d = {"원판": ("disk", math.degrees(u), *O),
         "유성 기어": ("planet", math.degrees(planet_ang(u)), *S),
         "손잡이 바퀴": ("hw", math.degrees(handle_ang(u)), *H),
         "손잡이 꼬치": ("hsk", 0.0, *post_xy(u)),
         "연결 막대": ("rod", math.degrees(k["tilt"]), *pin),
         "안내 막대": ("bar", 0.0, 0.0, k["barY"] if bar_y is None else bar_y),
         "크랭크 핀 고리": ("ring", 0.0, *pin),
         "막대 핀 고리": ("ring", 0.0, 0.0, k["barY"])}
    return d


def moving(u):
    return {nm: _tr(_lay(key), deg, x, y) for nm, (key, deg, x, y) in placements(u).items()}


def scene(u):
    d = dict(statics())
    d.update(moving(u))
    return d


def to_solid(layers):
    return K.layers(layers)


@lru_cache(None)
def _solid_own(key):
    return to_solid(list(_lay(key)))


def moving_solids(u, bar_y=None):
    return {nm: _solid_own(key).rotate((0.0, 0.0, deg)).translate((x, y, 0.0)) for nm, (key, deg, x, y) in placements(u, bar_y).items()}


@lru_cache(None)
def static_solids():
    return {nm: to_solid(L) for nm, L in statics().items()}


# ═════════════════ 출력 부품(뽑는 자세, 바닥 z=0) ═════════════════
def _shift(layers, dz):
    return [(g, z0 + dz, z1 + dz) for g, z0, z1 in layers]


POCKET_W = 2.0                             # 안내 받침 기둥 속을 비울 때 남기는 벽 두께


@lru_cache(None)
def pocket_layers(s):
    """안내 받침 기둥 속 빈 곳(뒤판 쪽으로 열림, 천장은 45도 지붕이라 서포트 없이 뽑혀요). 걸이 꼬치 둘레는 남겨요"""
    x0, x1 = PAD_X0 + POCKET_W, WALL_X1 - POCKET_W
    hx, hy = K.hole(MOUNT_PAD[0 if s < 0 else 1])
    keep = _circ(hx, hy, 5.5 + POCKET_W)
    top = Z_PAD - POCKET_W
    L, half, z = [], (x1 - x0) / 2, -0.5
    zr = top - half
    L.append((box(min(s * x0, s * x1), GUIDE_Y[0] + POCKET_W, max(s * x0, s * x1), GUIDE_Y[1] - POCKET_W).difference(keep), z, zr))
    z = zr
    while z < top - 0.3:
        d = z - zr + 0.5
        a0, a1 = x0 + d, x1 - d
        if a1 - a0 < 0.4:
            break
        L.append((box(min(s * a0, s * a1), GUIDE_Y[0] + POCKET_W + d, max(s * a0, s * a1), GUIDE_Y[1] - POCKET_W - d).difference(keep.buffer(d)), z - 0.01, z + 0.5))
        z += 0.5
    return L


def frame_make():
    return to_solid(frame_layers()) - to_solid(pocket_layers(-1) + pocket_layers(1))


def disk_make():
    return to_solid(_shift(disk_print_layers(), -Z_D[0]))


def axle_make():
    """유성 굴대를 납작한 면이 바닥에 오게 눕힌 출력 모양(층 결이 굴대를 따라감)"""
    sx, sy = STUD_LOC
    g = affinity.rotate(affinity.translate(axle_sec(), -sx, -sy), 90, origin=(0, 0))      # 납작한 면이 −y 쪽
    m = to_solid([(g, 0.0, Z_STUD - AX_Z0)]).rotate((-90.0, 0.0, 0.0))
    b = m.bounding_box()
    return m.translate((-b[0], -b[1], -b[2]))


def planet_make():
    return to_solid(_shift(planet_layers(), -Z_G[0]))


def hwheel_make():
    return to_solid(_shift(hwheel_layers(), -Z_D[0]))


def rod_make():
    return to_solid(_shift(rod_layers(), -Z_ROD[0]))


def bar_make():
    return to_solid(_shift(bar_layers(), -Z_BAR[0]))


def wash_make():
    return to_solid([(_wash2d(), 0.0, Z_WASH[1] - Z_WASH[0])])


PARTS = [
    dict(file="142-frame.stl", label="받침(가운데 굴대 + 고정 피니언(이 8개, 앞쪽에는 이 하나만) + 손잡이 바퀴 굴대 + 안내 둘, 한 몸)", count=1, make=frame_make,
         pose="판을 바닥에 눕히고 굴대·피니언·안내가 위로 서게 뽑아요(안내 턱은 45도라 받침 없어요)"),
    dict(file="142-disk.stl", label="원판(테에 이 31개 + 유성 굴대 구멍)", count=1, make=disk_make, pose="원판을 바닥에 눕히고 굴대 통이 위로 서게 뽑아요"),
    dict(file="142-axle.stl", label=f"유성 굴대(지름 {STUD_D:g}, 길이 {Z_STUD - AX_Z0:g} 원기둥, 한쪽이 조금 납작)", count=1, make=axle_make,
         pose="납작한 면을 바닥에 대고 눕혀 뽑아요. 층 결이 굴대를 따라가서, 세워 뽑을 때보다 굽힘에 1.5배 강해요"),
    dict(file="142-planet.stl", label="유성 기어(이 16개 + 크랭크 핀, 앞쪽에는 이 사이 둘만 열림, 한 몸)", count=1, make=planet_make,
         pose="기어 뒷면(구멍이 열린 면)을 바닥에 놓고 핀이 위로 서게 뽑아요(구멍 끝이 45도라 받침 없어요)"),
    dict(file="142-wheel.stl", label="손잡이 바퀴(이 31개 + 손잡이 기둥, 한 몸)", count=1, make=hwheel_make, pose="바퀴를 바닥에 눕히고 기둥이 위로 서게 뽑아요"),
    dict(file="142-rod.stl", label="연결 막대(눈 둘)", count=1, make=rod_make, pose="납작하게 눕혀 뽑아요"),
    dict(file="142-bar.stl", label="안내 막대(양 끝 미끄럼 발 + 가운데 핀)", count=1, make=bar_make,
         pose="뒷면을 바닥에 놓고 핀이 위로 서게 뽑아요(발 끝 모따기가 위로)"),
    dict(file="142-cap.stl", label="가운데 막이 고리(보통 고리보다 큰 것)", count=1, make=wash_make, pose="납작하게 눕혀 뽑아요"),
]


# ═════════════════ 겹침 검사 도구 ═════════════════
def _items(d):
    out = []
    for nm, layers in d.items():
        for g, z0, z1 in layers:
            if not g.is_empty:
                out.append((nm, g, z0, z1, g.bounds))
    return out


def overlap2d(d):
    it = _items(d)
    n = len(it)
    if n < 2:
        return 0.0, ""
    bb = np.array([t[4] for t in it])
    zz = np.array([(t[2], t[3]) for t in it])
    m = ((bb[:, None, 0] < bb[None, :, 2]) & (bb[None, :, 0] < bb[:, None, 2]) & (bb[:, None, 1] < bb[None, :, 3]) & (bb[None, :, 1] < bb[:, None, 3])
         & (zz[:, None, 0] < zz[None, :, 1] - 0.02) & (zz[None, :, 0] < zz[:, None, 1] - 0.02))
    worst, who = 0.0, ""
    for i in range(n):
        for j in np.nonzero(m[i, i + 1:])[0] + i + 1:
            a, b = it[i], it[int(j)]
            if a[0] == b[0] or not a[1].intersects(b[1]):
                continue
            ar = a[1].intersection(b[1]).area
            if ar > 0:
                v = ar * (min(a[3], b[3]) - max(a[2], b[2]))
                if v > worst:
                    worst, who = v, f"{a[0]}~{b[0]}"
    return worst, who


def _bbox(m):
    return m.bounding_box()


def _bb_overlap(p, q, pad=0.0):
    return all(p[k] < q[k + 3] + pad and q[k] < p[k + 3] + pad for k in range(3))


def inter_vol(a, b):
    return float((a ^ b).volume()) if _bb_overlap(_bbox(a), _bbox(b)) else 0.0


def overlap3d(sol, skip=()):
    ks = list(sol)
    bb = {k: _bbox(sol[k]) for k in ks}
    worst, who = 0.0, ""
    for i in range(len(ks)):
        for j in range(i + 1, len(ks)):
            a, b = ks[i], ks[j]
            if (a, b) in skip or (b, a) in skip or not _bb_overlap(bb[a], bb[b]):
                continue
            v = float((sol[a] ^ sol[b]).volume())
            if v > worst:
                worst, who = v, f"{a}~{b}"
    return worst, who


def _slice(m, z):
    return K.D.man_slice(m, z)


def _part_at(m, z, x, y):
    s = _slice(m, z)
    comp = [p for p in getattr(s, "geoms", [s]) if Polygon(p.exterior).buffer(0.01).contains(Point(x, y))]
    return max(comp, key=lambda q: q.area) if comp else None


def _modulus(g):
    g = affinity.translate(g, -g.centroid.x, -g.centroid.y)
    best = 1e9
    for a in range(0, 180, 15):
        r = affinity.rotate(g, a, origin=(0, 0))
        inertia = 0.0
        for p in getattr(r, "geoms", [r]):
            p = orient(p)
            for ring in [p.exterior] + list(p.interiors):
                c = list(ring.coords)
                for (x0, y0), (x1, y1) in zip(c, c[1:]):
                    inertia += (x0 * y1 - x1 * y0) * (y0 * y0 + y0 * y1 + y1 * y1) / 12.0
        best = min(best, inertia / max(abs(r.bounds[1]), abs(r.bounds[3])))
    return best


def overhang_worst(make):
    m = make()
    zt = m.bounding_box()[5]
    worst, at = 0.0, 0.0
    prev = None
    z = 0.2
    while z < zt - 0.05:
        s = _slice(m, z)
        if prev is not None:
            a = s.difference(prev.buffer(1.0)).area
            if a > worst:
                worst, at = a, z
        prev = s
        z += 0.4
    return worst, at


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


# ═════════════════ 움직임 표 ═════════════════
N_TAB = PERIOD * 360                       # 원판 1도마다 2 바퀴


@lru_cache(None)
def table():
    """원판 1도마다: u, 핀 x, 핀 y, 막대 높이, 기울기"""
    rows = []
    for k in range(N_TAB + 1):
        u = k * DEG
        q = kin(u)
        rows.append((u, q["pin"][0], q["pin"][1], q["barY"], q["tilt"], q["R"]))
    return np.array(rows)


def strokes(by):
    """막대 높이 열(1도마다, 2 바퀴 + 1)에서 한 바퀴(360도) 창의 오르내림 폭: 모든 출발 각"""
    ext = np.concatenate([by[:-1], by[:-1]])
    out = []
    for s in range(N_TAB):
        seg = ext[s:s + 361]
        out.append(float(seg.max() - seg.min()))
    return np.array(out)


# ═════════════════ 힘(잠김·응력) — 모든 접촉에 같은 마찰 ═════════════════
ALPHA = 20 * DEG
BODIES = ["손잡이 바퀴", "원판", "유성 기어", "연결 막대", "안내 막대"]


def _unit(a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]
    ln = math.hypot(dx, dy)
    return dx / ln, dy / ln


def _path_e(z1, z2, m):
    """이 한 쌍이 혼자 힘을 받는 구간의 끝(맞물림 길 위, 피치점에서 거리). 맞물림 길의 두 끝은 실제 이끝 반지름으로 재고,
    한 끝에서 기초 피치만큼 들어온 곳까지는 두 쌍이 함께 받으므로, 혼자 받는 구간 끝 = 기초 피치 - (반대쪽 끝까지 거리).
    접점이 피치점 앞쪽·뒤쪽 어디에 있든 둘 다 시험하도록(_model 의 es) 두 끝 가운데 먼 쪽을 돌려줘요"""
    ends = []
    for za in (z1, z2):
        rp = za * m / 2
        ra = gear_r(za, m)[0]
        ends.append(math.sqrt(ra ** 2 - (rp * math.cos(ALPHA)) ** 2) - rp * math.sin(ALPHA))
    pb = math.pi * m * math.cos(ALPHA)
    return max(pb - ends[0], pb - ends[1])


def _mesh(a, b, Ga, Gb, ra, wa, wb, fl, e):
    ux, uy = _unit(Ga, Gb)
    tx, ty = -uy, ux
    nx, ny = fl * tx * math.cos(ALPHA) - ux * math.sin(ALPHA), fl * ty * math.cos(ALPHA) - uy * math.sin(ALPHA)
    cx, cy = Ga[0] + ra * ux + e * nx, Ga[1] + ra * uy + e * ny
    va = (-wa * (cy - Ga[1]), wa * (cx - Ga[0]))
    vb = (-wb * (cy - Gb[1]), wb * (cx - Gb[0]))
    return dict(a=a, b=b, x=cx, y=cy, nx=nx, ny=ny, v=(va[0] - vb[0]) * (-ny) + (va[1] - vb[1]) * nx)


def _kin_rates(k):
    t = table()
    u = t[k, 0]
    h = 1e-6
    p, m_ = kin(u + h), kin(u - h)
    return kin(u), {"손잡이 바퀴": -ZD / ZH, "원판": 1.0, "유성 기어": 1.5, "연결 막대": (p["tilt"] - m_["tilt"]) / (2 * h), "안내 막대": 0.0}, (p["barY"] - m_["barY"]) / (2 * h)


CORNERS = [(-1, 1), (-1, -1), (1, 1), (1, -1)]           # 미끄럼 발 모서리(왼·오른, 위·아래)
CONFS = [(0, 3), (1, 2), (0, 1), (2, 3)]  # 벽에 닿는 두 모서리: 대각 둘 · 한쪽 벽 둘(같은 높이 둘은 막대 돌림을 못 막아 힘이 정해지지 않음)


def _model(k, dirn, W=1.0, fl=(1, 1), conf=0, es=(1, 1)):
    """한 자세의 힘 모형. 이음 5(굴대 2 + 유성 굴대 + 핀 2), 접촉 4(이 맞물림 둘 + 미끄럼 발 모서리 둘), 미지수 손잡이 토크.
    conf: 미끄럼 발이 벽에 닿는 두 모서리(CONFS). 왼쪽 벽은 막대를 오른쪽으로만, 오른쪽 벽은 왼쪽으로만 밀 수 있어요(검사는 _consistent)"""
    q, w, vb = _kin_rates(k)
    Wv = {kk: x * dirn for kk, x in w.items()}
    V = vb * dirn
    S, P = q["S"], q["pin"]
    Bp = (0.0, q["barY"])
    pins = [dict(a="손잡이 바퀴", b="ground", x=H[0], y=H[1], r=HSH_D / 2, w=Wv["손잡이 바퀴"]),
            dict(a="원판", b="ground", x=O[0], y=O[1], r=BEAR_D / 2, w=Wv["원판"]),
            dict(a="유성 기어", b="원판", x=S[0], y=S[1], r=STUD_D / 2, w=Wv["유성 기어"] - Wv["원판"]),
            dict(a="연결 막대", b="유성 기어", x=P[0], y=P[1], r=CPIN_D / 2, w=Wv["연결 막대"] - Wv["유성 기어"]),
            dict(a="안내 막대", b="연결 막대", x=Bp[0], y=Bp[1], r=PIN_D / 2, w=-Wv["연결 막대"])]
    cont = [_mesh("원판", "손잡이 바퀴", O, H, ZD * MOD_D / 2, Wv["원판"], Wv["손잡이 바퀴"], fl[0], es[0] * _path_e(ZD, ZH, MOD_D)),
            _mesh("유성 기어", "ground", S, O, RPS, Wv["유성 기어"], 0.0, fl[1], es[1] * _path_e(ZP, ZS, MOD))]
    for c in CONFS[conf]:
        sx, sy = CORNERS[c]
        cont.append(dict(a="안내 막대", b="ground", x=sx * BAR_HALF, y=Bp[1] + sy * SHOE_HB, nx=1.0, ny=0.0, v=V, wall=sx))
    load = [("안내 막대", 0.0, -W if V >= 0 else W, Bp[0], Bp[1])]
    return pins, cont, ("손잡이 바퀴", 1 if Wv["손잡이 바퀴"] > 0 else -1), load


def _consistent(vec, npins, cont, tol=1e-6):
    """접촉 힘이 밀기만 하는지: 이 맞물림은 0 이상, 왼쪽 벽은 0 이상(오른쪽으로 밂), 오른쪽 벽은 0 이하"""
    N_ = vec[2 * npins:2 * npins + len(cont)]
    sc = max(float(np.max(np.abs(vec[:-1]))), 1e-12)
    for j, c in enumerate(cont):
        sgn = 1.0 if c.get("wall", -1) == -1 else -1.0
        if sgn * N_[j] < -tol * sc:
            return False
    return True


def _build(pins, cont, inp, load, nhat=None, sgn=None):
    bi = {b: k for k, b in enumerate(BODIES)}
    n = 2 * len(pins) + len(cont) + 1
    A0, A1, b = np.zeros((n, n)), np.zeros((n, n)), np.zeros(n)
    nhat = np.tile([1.0, 0.0], (len(pins), 1)) if nhat is None else nhat
    sgn = np.ones(len(cont)) if sgn is None else sgn

    def add(M, body, col, fx, fy, x, y, m=0.0, s=1.0):
        if body != "ground":
            r = 3 * bi[body]
            M[r, col] += s * fx
            M[r + 1, col] += s * fy
            M[r + 2, col] += s * (x * fy - y * fx + m)
    for j, p in enumerate(pins):
        for col, (fx, fy) in ((2 * j, (1, 0)), (2 * j + 1, (0, 1))):
            add(A0, p["a"], col, fx, fy, p["x"], p["y"])
            add(A0, p["b"], col, fx, fy, p["x"], p["y"], s=-1)
            kk = -p["r"] * (1.0 if p["w"] >= 0 else -1.0) * nhat[j][col - 2 * j]
            add(A1, p["a"], col, 0, 0, 0, 0, m=kk)
            add(A1, p["b"], col, 0, 0, 0, 0, m=-kk)
    for j, c in enumerate(cont):
        col = 2 * len(pins) + j
        add(A0, c["a"], col, c["nx"], c["ny"], c["x"], c["y"])
        add(A0, c["b"], col, c["nx"], c["ny"], c["x"], c["y"], s=-1)
        kk = -(1.0 if c["v"] >= 0 else -1.0) * sgn[j]
        add(A1, c["a"], col, -kk * c["ny"], kk * c["nx"], c["x"], c["y"])
        add(A1, c["b"], col, -kk * c["ny"], kk * c["nx"], c["x"], c["y"], s=-1)
    add(A0, inp[0], n - 1, 0, 0, 0, 0, m=1.0)
    for body, fx, fy, x, y in load:
        r = 3 * bi[body]
        b[r] -= fx
        b[r + 1] -= fy
        b[r + 2] -= x * fy - y * fx
    return A0, A1, b


def _dirs(vec, nhat, sgn, npins, ncont):
    F = vec[:2 * npins].reshape(npins, 2)
    mag = np.linalg.norm(F, axis=1)
    for j in np.nonzero(mag >= 1e-12)[0]:
        nhat[j] = F[j] / mag[j]
    N_ = vec[2 * npins:2 * npins + ncont]
    sgn[:] = np.where(N_ != 0, np.sign(N_), 1.0)


def _lock_mu(build_fn, npins, cont, tsign, mu_max=3.0, iters=30):
    """처음 잠기는 마찰 계수: (A0 + mu A1) v = 0 의 양수 mu 를 작은 것부터 고윳값으로 찾고, 그 모드의 힘 방향으로 마찰 방향을 고쳐 되풀이.
    접촉 힘이 밀기만 하는(_consistent) 모드만 인정(손잡이 토크가 미는 쪽)"""
    ncont = len(cont)
    nhat0 = np.tile([1.0, 0.0], (npins, 1))
    sgn0 = np.ones(ncont)
    A0, _, b = build_fn(nhat0, sgn0)
    _dirs(np.linalg.solve(A0, b), nhat0, sgn0, npins, ncont)
    A0, A1, b = build_fn(nhat0, sgn0)
    lam, _ = np.linalg.eig(-np.linalg.solve(A0, A1))
    ok = (lam.real > 1e-9) & (np.abs(lam.imag) <= 1e-6 * np.abs(lam))
    cands = sorted(1.0 / lam.real[ok]) if ok.any() else []
    for target in cands[:6]:
        if target >= mu_max:
            break
        nhat, sgn = nhat0.copy(), sgn0.copy()
        mu, v, mu_prev = target, None, np.inf
        for it in range(iters):
            A0, A1, b = build_fn(nhat, sgn)
            lam, Wm = np.linalg.eig(-np.linalg.solve(A0, A1))
            okk = (lam.real > 1e-9) & (np.abs(lam.imag) <= 1e-6 * np.abs(lam))
            if not okk.any():
                break
            inv = np.full(lam.shape, np.inf)
            inv[okk] = 1.0 / lam.real[okk]
            i = int(np.argmin(np.abs(inv - mu)))
            mu, v = float(inv[i]), Wm[:, i].real
            v = v / np.max(np.abs(v))
            if v[-1] * tsign < 0:
                v = -v
            nh0, sg0 = nhat.copy(), sgn.copy()
            _dirs(v, nhat, sgn, npins, ncont)
            if abs(mu - mu_prev) < 1e-7 and np.allclose(nhat, nh0) and np.array_equal(sgn, sg0):
                break
            mu_prev = mu
        if v is None or mu >= mu_max:
            continue
        A0, A1, _ = build_fn(nhat, sgn)                  # 마찰 방향을 그 모드 자신의 힘으로 다시 세워도 평형인지(방향이 엇갈린 가짜 모드 버림)
        res = np.linalg.norm((A0 + mu * A1) @ v) / max(np.linalg.norm(A0 @ v), 1e-12)
        if res < 1e-6 and _consistent(v, npins, cont):
            return mu, v
    return mu_max, None


def _solve_mu(build_fn, npins, ncont, mu, iters=60):
    nhat = np.tile([1.0, 0.0], (npins, 1))
    sgn = np.ones(ncont)
    x = None
    for _ in range(iters):
        A0, A1, b = build_fn(nhat, sgn)
        try:
            xn = np.linalg.solve(A0 + mu * A1, b)
        except np.linalg.LinAlgError:
            return None, False
        if x is not None and np.linalg.norm(xn - x) / max(np.linalg.norm(xn), 1e-300) < 1e-10:
            return xn, True
        x = xn
        _dirs(x, nhat, sgn, npins, ncont)
    return x, False


ES = [(1, 1), (1, -1), (-1, 1), (-1, -1)]   # 두 맞물림의 접점이 혼자 받는 구간의 앞 끝·뒤 끝


@lru_cache(None)
def _setup(k, dirn, conf, es=(1, 1)):
    pins, cont, inp, load = _model(k, dirn, conf=conf, es=es)
    A0, _, b = _build(pins, cont, inp, load)
    x = np.linalg.solve(A0, b)
    nm = 2 * len(pins)
    fl = tuple(1 if x[nm + j] >= 0 else -1 for j in range(2))
    pins, cont, inp, load = _model(k, dirn, fl=fl, conf=conf, es=es)
    return pins, cont, inp, load, (lambda nh, sg: _build(pins, cont, inp, load, nh, sg))


@lru_cache(None)
def lock_one(k, dirn):
    """한 자세·한 방향: 네 가지 발 닿음 × 두 맞물림 접점의 앞·뒤(ES) 가운데 밀기만 하는 모드로 처음 잠기는 계수의 가장 작은 값"""
    best = (3.0, -1)
    for conf in range(len(CONFS)):
        for es in ES:
            pins, cont, inp, load, fn = _setup(k, dirn, conf, es)
            mu = _lock_mu(fn, len(pins), cont, inp[1])[0]
            if mu < best[0]:
                best = (mu, conf)
    return best


@lru_cache(None)
def lock_scan():
    """2 바퀴를 원판 4도마다 두 방향, 가장 나쁜 다섯 곳 둘레는 1도마다"""
    res = {}
    for k in range(0, N_TAB, 4):
        for dirn in (1, -1):
            res[(k, dirn)] = lock_one(k, dirn)
    for (k, dirn), _ in sorted(res.items(), key=lambda kv: kv[1][0])[:5]:
        for kk in range(max(0, k - 4), min(N_TAB, k + 5)):
            res[(kk, dirn)] = lock_one(kk, dirn)
    (k, dirn), (mu, conf) = min(res.items(), key=lambda kv: kv[1][0])
    return mu, k, dirn, conf, len(res)


def _solve_cons(k, dirn, mu):
    """마찰 mu 에서 힘 평형: 밀기만 하는 발 닿음 × 맞물림 접점 앞·뒤(여럿이면 모두). 밀기만 하는 해가 없으면 그 자세는 빼요(잠김은 따로 검사)"""
    out = []
    for conf in range(len(CONFS)):
        for es in ES:
            pins, cont, inp, load, fn = _setup(k, dirn, conf, es)
            x, ok = _solve_mu(fn, len(pins), len(cont), mu)
            if x is None or not np.all(np.isfinite(x)):
                continue
            if _consistent(x, len(pins), cont, 1e-6):
                out.append((conf, x))
    return out


@lru_cache(None)
def force_scan():
    """가) 막대가 막힌 채(손으로 붙잡거나 무엇이 끼어) 손잡이를 HAND_N 으로 억지로 돌릴 때(마찰 MU_FORCE): 막대 힘 = 손잡이 토크 / 막대 1 뉴턴당 토크
    (막대는 손 전체로 쥘 수 있어서 붙잡는 힘으로 자르지 않아요). 나) 손잡이를 붙잡고 막대를 손으로 HAND_N 만큼 밀 때(마찰 0).
    2 바퀴 원판 3도마다 두 방향, 밀기만 하는 발 닿음·맞물림 접점 모두"""
    rows = []
    T0 = HAND_N * R_H
    for k in range(0, N_TAB, 3):
        for dirn in (1, -1):
            for mu in (0.0,) + MU_FORCE:
                for conf, x in _solve_cons(k, dirn, mu):
                    Wf = T0 / max(abs(x[-1]), 1e-9)
                    W = HAND_N if mu == 0.0 else Wf
                    rows.append((k, dirn, conf, mu, W, x * W, Wf))
    return rows


def _pf(x, j):
    return np.array([x[2 * j], x[2 * j + 1]])


def _lewis_meas(z, m, Ft, b):
    """이뿌리 굽힘(실제 윤곽): 이끝에 접선 힘 Ft. 이 하나를 잘라 반지름마다 현의 길이 t 로 6 Ft h / (b t²) 의 가장 큰 값"""
    o = _outline(z, m)
    rp = z * m / 2
    ra, rf, _ = gear_r(z, m)
    half = math.pi / z
    arc = np.linspace(-half, half, 33)
    wedge = Polygon([(0.0, 0.0)] + [((ra + 1) * math.cos(a), (ra + 1) * math.sin(a)) for a in arc])
    tooth = o.intersection(wedge)
    best = 0.0
    for r in np.linspace(rf, ra - 0.05, 60):
        ch = LineString([(r, -ra), (r, ra)]).intersection(tooth)
        t = 0.0 if ch.is_empty else ch.length
        if t > 0.01:
            best = max(best, 6.0 * Ft * (ra - r) / (b * t * t))
    return best


@lru_cache(None)
def stress_table(mus=(0.0, 0.2, 0.3, 0.5)):
    """mus: 셀 마찰들(0 은 손으로 막대를 미는 경우, 0.2·0.3·0.5 는 막대가 막힌 채 억지로 돌리는 경우)"""
    fs = [r for r in force_scan() if r[3] in mus]
    fr = frame_make()
    pl = planet_make()
    dk = disk_make()
    hw = hwheel_make()
    z_bear = _modulus(_part_at(fr, Z_COL + 0.3, *O))
    z_pin_sec = _modulus(_part_at(fr, Z_BEAR + 0.3, *O))
    z_hsh = _modulus(_part_at(fr, Z_COL + 0.3, *H))
    z_stud = _modulus(axle_sec())                                    # 눕혀 뽑은 유성 굴대: 층과 나란한 굽힘
    z_boss = _modulus(_part_at(dk, Z_D[1] - Z_D[0] + 0.3, *STUD_LOC))  # 원판의 굴대 받침(구멍 둘레 고리, 세워 뽑음): 굽힘을 모두 받는다고 셈
    z_cp = _modulus(_part_at(pl, Z_G[1] - Z_G[0] + 0.3, *crank_xy()))
    a = _post_loc()
    z_post = _modulus(_part_at(hw, Z_D[1] - Z_D[0] + 0.3, R_H * math.cos(a), R_H * math.sin(a)))
    z_bar = (Z_BAR[1] - Z_BAR[0]) * (BAR_TOP - BAR_BOT) ** 2 / 6
    z_f = Z_HAND[1] - FINGER_LEN / 2
    W = {}

    def put(name, v, lim):
        if v > W.get(name, (0.0, lim))[0]:
            W[name] = (v, lim)
    Nmax = np.zeros(4)
    Fmax = np.zeros(5)
    Tmax = 0.0
    for k, dirn, conf, mu, Wb, x, _ in fs:
        F = np.hypot(x[0:10:2], x[1:10:2])
        N_ = np.abs(x[10:14])
        Fmax, Nmax, Tmax = np.maximum(Fmax, F), np.maximum(Nmax, N_), max(Tmax, abs(x[14]))
        f_rod_on_p = -_pf(x, 3)                          # 연결 막대가 크랭크 핀을 미는 힘
        f_mesh_on_p = -_pf(x, 2) - f_rod_on_p            # 피니언이 유성 기어를 미는 힘(마찰 포함)
        f_meshh_on_d = -_pf(x, 1) + _pf(x, 2)            # 손잡이 바퀴가 원판을 미는 힘
        f_on_h = -f_meshh_on_d                           # 원판이 손잡이 바퀴를 미는 힘
        m_stud = np.hypot(*(f_rod_on_p * (Z_ROD_MID - Z_DHUB) + f_mesh_on_p * (Z_GMID - Z_DHUB)))
        m_boss = np.hypot(*(f_rod_on_p * (Z_ROD_MID - Z_D[1]) + f_mesh_on_p * (Z_GMID - Z_D[1])))
        put(f"유성 굴대(지름 {STUD_D:g}, 눕혀 뽑음) 원판 구멍 어귀", m_stud / z_stud, LIM_P)
        put("유성 굴대 받침 뿌리", m_boss / z_boss, LIM_X)
        put(f"크랭크 핀(지름 {CPIN_D:g}) 뿌리", F[3] * (Z_ROD_MID - Z_G[1]) / z_cp, LIM_X)
        put(f"막대 핀(지름 {PIN_D:g}) 뿌리", F[4] * (Z_ROD_MID - Z_BAR[1]) / (math.pi * PIN_D ** 3 / 32), LIM_X)
        m_bear = np.hypot(*(f_rod_on_p * (Z_ROD_MID - Z_COL) + f_meshh_on_d * ((Z_D[0] + Z_D[1]) / 2 - Z_COL)))
        put(f"가운데 굴대(지름 {BEAR_D:g}) 뿌리", m_bear / z_bear, LIM_X)
        put("고정 피니언(이뿌리 원 둘레 단면)", np.hypot(*f_mesh_on_p) * (Z_GMID - Z_BEAR) / z_pin_sec, LIM_X)
        fh = abs(x[14]) / R_H
        put(f"손잡이 바퀴 굴대(지름 {HSH_D:g}) 뿌리", (fh * (z_f - Z_COL) + np.hypot(*f_on_h) * ((Z_D[0] + Z_D[1]) / 2 - Z_COL)) / z_hsh, LIM_X)
        put("손잡이 기둥 뿌리", fh * (z_f - Z_D[1]) / z_post, LIM_X)
        put("손잡이 꼬치(바퀴 기둥 밖)", fh * (Z_HAND[1] - Z_POST) / (math.pi * K.SKEWER_D ** 3 / 32), LIM_K)
        n1, n2 = abs(x[12]), abs(x[13])
        put("안내 막대 가운데 굽힘", max(n * (SHOE_HB + mu * (BAR_HALF - PIN_D / 2 - 2.3)) for n in (n1, n2)) / z_bar, LIM_P)
    out = dict(W)
    out["유성 기어 이뿌리(피니언과)"] = (_lewis_meas(ZS, MOD, Nmax[1] * math.cos(ALPHA), Z_G[1] - Z_G[0]), LIM_P)
    out["고정 피니언 이뿌리"] = (_lewis_meas(ZP, MOD, Nmax[1] * math.cos(ALPHA), KEY_Z0 - Z_G[0]), LIM_P)
    out["원판·손잡이 바퀴 이뿌리"] = (_lewis_meas(ZD, MOD_D, Nmax[0] * math.cos(ALPHA), Z_D[1] - Z_D[0]), LIM_P)
    out["연결 막대 눈(당김)"] = (Fmax[3] / (2 * min(EYE_R - PIN_HOLE / 2, CEYE_R - CPIN_HOLE / 2) * (Z_ROD[1] - Z_ROD[0])), LIM_P)
    return out, Fmax, Nmax, Tmax


# ═════════════════ 받침 걸이 꼬치가 뽑히는 힘(n134 와 같은 방법) ═════════════════
PEG_PULL = 15.0                            # 꼭 끼운 꼬치 하나가 뽑히기 시작하는 힘(뉴턴, n134 와 같음)


def peg_pull_multi(hull, pegs, loads):
    """판은 뒤판에 납작이 대여 있고 꼬치만 판을 붙잡음(뽑는 힘만). loads = [((x, y, z), (Fx, Fy, Fz))] 가 함께 걸릴 때
    판 둘레(볼록 껍질 hull, 반시계)의 변 하나를 축으로 앞이 들리려 하면 꼬치가 받는 뽑는 힘(굳은 판이 도는 비례 나눔)의 최댓값과 그 변(-1 = 앞으로 곧게).
    n134 의 peg_pull_multi 와 같은 셈을 모든 변에 한꺼번에(무작위 하중 300 가지로 n134 식과 같음을 확인)"""
    P = np.array([ld[0] for ld in loads], float).reshape(-1, 3)
    F = np.array([ld[1] for ld in loads], float).reshape(-1, 3)
    fz = F[:, 2].sum()
    a = hull
    ev = np.roll(hull, -1, axis=0) - a
    e = ev / np.linalg.norm(ev, axis=1, keepdims=True)
    nrm = np.stack([-e[:, 1], e[:, 0]], axis=1)
    dx = P[None, :, 0] - a[:, None, 0]
    dy = P[None, :, 1] - a[:, None, 1]
    cx = dy * F[None, :, 2] - P[None, :, 2] * F[None, :, 1]
    cy = P[None, :, 2] * F[None, :, 0] - dx * F[None, :, 2]
    M = (e[:, 0:1] * cx + e[:, 1:2] * cy).sum(axis=1)
    best = (fz / len(pegs) if fz > 0 else 0.0, -1)
    m = M > 0
    if m.any():
        ds = np.maximum(((pegs[None] - a[m][:, None]) * nrm[m][:, None]).sum(-1), 0.0)
        den = (ds * ds).sum(1)
        T = np.where(den > 0, M[m] * ds.max(1) / np.where(den > 0, den, 1.0), np.inf)
        j = int(np.argmax(T))
        if T[j] > best[0]:
            best = (float(T[j]), int(np.flatnonzero(m)[j]))
    return best


@lru_cache(None)
def peg_worst():
    """가) 손잡이 꼬치 끝에 손 HAND_N(8 자리 × 13 방향, 앞으로 당김 포함). 나) 막대가 막힌 채 억지로 돌릴 때(마찰 MU_LOW·0.3·0.5): 막대를 쥔 손이 막대 힘을
    막대 가운데·양쪽(층 가운데 높이)에 위아래로 주고, 손잡이에는 손 HAND_N 이 바퀴 접선으로. 두 경우의 가장 큰 뽑는 힘"""
    poly = frame_plan()
    poly = max(getattr(poly, "geoms", [poly]), key=lambda g: g.area)
    pts = list(Polygon(list(poly.exterior.coords)).convex_hull.exterior.coords)[:-1]
    pp = np.array(pts[::-1] if not Polygon(pts).exterior.is_ccw else pts, float)
    pegs = np.array(_hole_pts(), float)
    dirs = [(math.cos(a), math.sin(a), 0.0) for a in np.radians(range(0, 360, 45))]
    dirs += [(0.0, 0.0, 1.0)] + [(0.7071 * c, 0.7071 * d, 0.7071) for c, d in ((1, 0), (-1, 0), (0, 1), (0, -1))]
    hand = (0.0, -1)
    for k in range(8):
        a = k * math.pi / 4
        P = (H[0] + R_H * math.cos(a), H[1] + R_H * math.sin(a), Z_HAND[1])
        for d in dirs:
            T, e = peg_pull_multi(pp, pegs, [(P, tuple(HAND_N * c for c in d))])
            hand = max(hand, (T, e))
    wk = {}
    for r in force_scan():
        if r[3] >= MU_LOW:
            wk[r[0]] = max(wk.get(r[0], 0.0), r[6])
    jam = (0.0, -1)
    zb = sum(Z_BAR) / 2
    for k, W in wk.items():
        by = kin(k * DEG)["barY"]
        for a in range(0, 360, 45):
            th = math.radians(a)
            P2 = (H[0] + R_H * math.cos(th), H[1] + R_H * math.sin(th), Z_HAND[1])
            for gx in (-25.0, 0.0, 25.0):
                for sW in (1, -1):
                    for sh in (1, -1):
                        F2 = (-sh * HAND_N * math.sin(th), sh * HAND_N * math.cos(th), 0.0)
                        T, e = peg_pull_multi(pp, pegs, [((gx, by, zb), (0.0, sW * W, 0.0)), (P2, F2)])
                        jam = max(jam, (T, e))
    return hand, jam, max(wk.values())


# ═════════════════ 맞물림 열쇠 검사 ═════════════════
def _key_overlap(u, o=0.0):
    """열쇠 층(앞쪽)에서 피니언(이 하나만 남음)과 유성 기어(이 사이 둘만 열림, 다 찬 모양)가 겹친 넓이. o = 유성 기어를 어긋나게 끼운 각"""
    S = kin(u)["S"]
    gp = _put(pinion_key(), 0.0, O)
    gs = _put(planet_key(50.0), planet_ang(u) + o, S)
    return gp.intersection(gs).area


def _key_gap(u):
    """맞게 끼웠을 때 열쇠 층의 피니언·유성 기어 사이 가장 짧은 거리와, 같은 자세 보통 이(열쇠 층 뒤)끼리의 가장 짧은 거리"""
    S = kin(u)["S"]
    gk = _put(pinion_key(), 0.0, O).distance(_put(planet_key(50.0), planet_ang(u), S))
    gn = _put(_outline(ZP, MOD), 0.0, O).distance(_put(_outline(ZS, MOD), planet_ang(u), S))
    return gk, gn


@lru_cache(None)
def key_check():
    """맞게: 2 바퀴를 원판 0.25도마다 열쇠 층 겹침, 1도마다 열쇠 층 틈(보통 이 틈과 견줌).
    틀리게(유성 기어 1~7 칸 어긋남): 조립 자세에서 막히는지, 막히는 원판 각 범위, 다른 원판 각에서 끼웠다면 몇 도 안에 막히는지"""
    ok_worst = max(_key_overlap(k * 0.25 * DEG) for k in range(N_TAB * 4))
    gaps = [_key_gap(k * DEG) for k in range(N_TAB)]
    gk = min(g[0] for g in gaps)
    gn = min(g[1] for g in gaps)
    st = TAU / ZS
    wrong = range(1, ZS // 2)
    seat = [s for s in wrong if _key_overlap(U_A, s * st) > 0.5]

    def blocked_all(u):
        return all(_key_overlap(u, s * st) > 0.5 for s in wrong)
    win = [0, 0]
    for i, sg in enumerate((1, -1)):
        d = 0
        while d < 90 and blocked_all(U_A + sg * (d + 1) * DEG):
            d += 1
        win[i] = d
    jam = 0
    for a0 in range(0, 360, 30):
        u0 = U_A + a0 * DEG
        for s in wrong:
            if _key_overlap(u0, s * st) > 0.5:
                continue
            hits = []
            for sg in (1, -1):
                hit = 999
                for d in range(2, 721, 2):
                    if _key_overlap(u0 + sg * d * DEG, s * st) > 0.5:
                        hit = d
                        break
                hits.append(hit)
            jam = max(jam, max(hits))
    return ok_worst, seat, (win[1], win[0]), jam, gk, gn


def wrong_strokes():
    """유성 기어를 s 칸 어긋나게 끼웠을 때(열쇠가 없다면) 한 바퀴 오르내림 폭의 범위 — 움직임 순서가 달라지는지"""
    out = {}
    base = None
    for s in range(0, ZS // 2):
        by = []
        for k in range(N_TAB + 1):
            u = k * DEG
            S = (O[0] + ECC * math.sin(u), O[1] - ECC * math.cos(u))
            psi = _spur(u) + CRANK_DEG * DEG + s * TAU / ZS
            p = (S[0] + CR * math.cos(psi), S[1] + CR * math.sin(psi))
            by.append(p[1] - math.sqrt(L_ROD ** 2 - p[0] ** 2))
        by = np.array(by)
        base = by if base is None else base
        st = strokes(by)
        out[s] = (float(st.min()), float(st.max()), float(st[0]), float(st[360]), float(np.max(np.abs(by - base))))
    return out


# ═════════════════ 조립 ═════════════════
ORDER = [
    ("걸이 꼬치 다섯", [f"걸이 꼬치 {n}" for n in MOUNTS]),
    ("받침", ["받침"]),
    ("원판", ["원판"]),
    ("손잡이 바퀴와 고리", ["손잡이 바퀴", "손잡이 굴대 고리"]),
    ("안내 막대(앞에서 넣고 아래로 밀기)", ["안내 막대"]),
    ("유성 기어와 가운데 막이 고리", ["유성 기어", "가운데 막이 고리"]),
    ("연결 막대와 핀 고리 둘", ["연결 막대", "크랭크 핀 고리", "막대 핀 고리"]),
    ("손잡이 꼬치", ["손잡이 꼬치"]),
]


def assembly_paths():
    """순서대로 앞(60 mm)에서 2 mm 씩 밀어 넣으며 앞서 끼운 부품과의 겹침. 안내 막대는 턱 위(BAR_ENTRY)에서 앞으로 넣고
    조립 자세 높이까지 1 mm 씩 내려요"""
    st = static_solids()
    mv = moving_solids(U_A)
    sol = dict(st)
    sol.update(mv)
    bar_e = moving_solids(U_A, BAR_ENTRY)["안내 막대"]
    y_a = kin(U_A)["barY"]
    placed = {}
    worst, who = 0.0, ""

    def hit(m, tag):
        nonlocal worst, who
        b0 = _bbox(m)
        v = sum(float((m ^ pm).volume()) for pm in placed.values() if _bb_overlap(b0, _bbox(pm)))
        if v > worst:
            worst, who = v, tag
    for _, keys in ORDER:
        for kname in keys:
            if kname.startswith("걸이 꼬치"):
                continue
            m = bar_e if kname == "안내 막대" else sol[kname]
            for dz in range(0, 61, 2):
                hit(m.translate((0, 0, float(dz))), f"{kname}(앞 {dz} mm)")
            if kname == "안내 막대":
                y = BAR_ENTRY
                while y > y_a:
                    hit(m.translate((0, y - BAR_ENTRY, 0)), f"안내 막대(내림 {y:.1f})")
                    y -= 1.0
        for kname in keys:
            placed[kname] = sol[kname]
    return worst, who


# ═════════════════ 맞물림 · 움직임 재기 ═════════════════
def _mesh_scan(za, ma, ca, ang_a, zb, mb, cb, ang_b, n=24):
    """한 이 간격 동안 n 자세: 두 윤곽 겹친 넓이와 이 사이 틈(피치원 위, 가장 작은~큰). ang_a(t), ang_b(t): t = 0~1"""
    ga0, gb0 = _outline(za, ma), _outline(zb, mb)
    inter, bl = 0.0, [9.0, 0.0]
    for k in range(n):
        t = k / n
        ga = _put(ga0, ang_a(t), ca)
        inter = max(inter, ga.intersection(_put(gb0, ang_b(t), cb)).area)
        if k % 4 == 0:
            side = []
            for sg in (1, -1):
                lo, hi = 0.0, 0.2
                for _ in range(26):
                    mid = (lo + hi) / 2
                    if ga.intersects(_put(gb0, ang_b(t) + sg * mid, cb)):
                        hi = mid
                    else:
                        lo = mid
                side.append(lo)
            arc = (side[0] + side[1]) * zb * mb / 2
            bl = [min(bl[0], arc), max(bl[1], arc)]
    return inter, bl


def _count_teeth(m, z, c, ra):
    s = _slice(m, z).intersection(_ann(c[0], c[1], ra + 1, ra - 0.4))
    return len(getattr(s, "geoms", [s]))


@lru_cache(None)
def measured():
    """뽑을 입체를 잘라 잰 값: 원판 편심, 크랭크 반지름, 연결 막대 길이, 잇수, 굴대 자리"""
    fr, dk, pl, hw, rd = frame_make(), disk_make(), planet_make(), hwheel_make(), rod_make()
    c_o = _part_at(fr, Z_COL + 1.0, *O).centroid
    c_h = _part_at(fr, Z_COL + 1.0, *H).centroid
    s_ax = _slice(dk, Z_D[1] - Z_D[0] + 1.0)
    hb = [Polygon(r).bounds for p in getattr(s_ax, "geoms", [s_ax]) for r in p.interiors if Polygon(r).contains(Point(*STUD_LOC))][0]
    st = Point(hb[0] + STUD_D / 2 + AX_FIT, (hb[1] + hb[3]) / 2)       # 유성 굴대 구멍(둥근 쪽 끝 + 반지름) 가운데
    s_bore = [Polygon(r) for p in getattr(_slice(dk, 2.0), "geoms", [_slice(dk, 2.0)]) for r in p.interiors]
    bore = [q for q in s_bore if q.contains(Point(0, 0))][0].centroid
    pin = _slice(pl, Z_ROD[0] - Z_G[0]).centroid
    rs = _slice(rd, 2.0)
    holes = sorted([Polygon(r).centroid for p in getattr(rs, "geoms", [rs]) for r in p.interiors], key=lambda q: q.y)
    teeth = dict(pinion=_count_teeth(fr, (Z_G[0] + KEY_Z0) / 2, O, gear_r(ZP, MOD)[0]), planet=_count_teeth(pl, 3.0, (0, 0), gear_r(ZS, MOD)[0]),
                 disk=_count_teeth(dk, 2.0, (0, 0), gear_r(ZD, MOD_D)[0]), wheel=_count_teeth(hw, 2.0, (0, 0), gear_r(ZH, MOD_D)[0]))
    return dict(O=(c_o.x, c_o.y), H=(c_h.x, c_h.y), ecc=math.dist((st.x, st.y), (bore.x, bore.y)), cr=math.hypot(pin.x, pin.y),
                L=math.dist((holes[0].x, holes[0].y), (holes[-1].x, holes[-1].y)), teeth=teeth)


@lru_cache(None)
def motion_stats():
    """잰 치수(편심·크랭크·막대 길이·잇수)로 원판 2 바퀴를 1도마다: 막대 높이, 바퀴마다 오르내림 폭, 모든 출발 각의 한 바퀴 창"""
    me = measured()
    ratio = me["teeth"]["pinion"] / me["teeth"]["planet"]
    by = []
    for k in range(N_TAB + 361):
        u = k * DEG
        S = (O[0] + me["ecc"] * math.sin(u), O[1] - me["ecc"] * math.cos(u))
        a = u - math.pi / 2
        s1, s2 = TAU / me["teeth"]["pinion"], TAU / me["teeth"]["planet"]
        psi = a + math.pi - s2 - ratio * (s1 / 2 - a) + CRANK_DEG * DEG
        p = (S[0] + me["cr"] * math.cos(psi), S[1] + me["cr"] * math.sin(psi))
        by.append(p[1] - math.sqrt(me["L"] ** 2 - p[0] ** 2))
    by = np.array(by)
    one = by[:N_TAB + 1]
    win = np.array([one[s:s + 361].max() - one[s:s + 361].min() if s + 361 <= N_TAB + 1 else 0 for s in range(N_TAB)])
    win = np.array([by[s:s + 361].max() - by[s:s + 361].min() for s in range(N_TAB)])
    turn1 = float(one[:361].max() - one[:361].min())
    turn2 = float(one[360:721].max() - one[360:721].min())
    rep2 = float(np.max(np.abs(by[360:360 + 361] - by[:361])))     # 1 바퀴 뒤와의 차이
    rep4 = float(np.max(np.abs(by[N_TAB:N_TAB + 361] - by[:361])))  # 2 바퀴 뒤와의 차이
    return dict(by=one, lo=float(one.min()), hi=float(one.max()), turn1=turn1, turn2=turn2, wmin=float(win.min()), wmax=float(win.max()),
                rep1=rep2, rep2=rep4, ratio=ratio)


# ═════════════════ 헛도는 양 ═════════════════
@lru_cache(None)
def play_stats():
    """손잡이를 붙잡았을 때 막대가 노는 양(모든 틈이 한쪽으로 몰린 가장 나쁜 경우, 한쪽). 크랭크 핀을 옮기는 틈: 가운데 굴대·유성 굴대·크랭크 핀 구멍 각 PLAY(유성 굴대는 납작한 면 AX_FLAT 더),
    유성 기어 이 틈(피치원 위 bl)만큼 유성 기어가 피니언 맞물림점 둘레로 돎. 원판을 돌리는 틈: 손잡이 바퀴 이 틈 + 손잡이 굴대 틈(피치원 위). 막대 핀 구멍 PLAY"""
    bl_p = _mesh_scan(ZP, MOD, O, lambda t: 0.0, ZS, MOD, kin(0.0)["S"], lambda t: planet_ang(0.0), n=4)[1][1]
    bl_h = _mesh_scan(ZD, MOD_D, O, lambda t: 0.0, ZH, MOD_D, H, lambda t: handle_ang(0.0), n=4)[1][1]
    du = (bl_h + 2 * PLAY) / (ZD * MOD_D / 2)
    worst, at, parts = 0.0, 0, {}
    for k in range(0, N_TAB, 2):
        u = k * DEG
        q = kin(u)
        P, S = q["pin"], q["S"]
        sq = math.sqrt(L_ROD ** 2 - P[0] ** 2)
        g = math.hypot(P[0] / sq, 1.0)
        C = (O[0] + (S[0] - O[0]) * RPP / ECC, O[1] + (S[1] - O[1]) * RPP / ECC)
        rot = bl_p / RPS * math.dist(P, C)
        h = 1e-5
        dbu = abs(kin(u + h)["barY"] - kin(u - h)["barY"]) / (2 * h)
        terms = {"굴대·핀 틈": g * (3 * PLAY + AX_FLAT) + PLAY, "유성 기어 이 틈": g * rot, "손잡이 바퀴 이 틈·굴대 틈": dbu * du}
        tot = sum(terms.values())
        if tot > worst:
            worst, at = tot, k
        for kk, v in terms.items():
            parts[kk] = max(parts.get(kk, 0.0), v)
    return dict(max=worst, k=at, parts=parts, bl_p=bl_p, bl_h=bl_h, idle=math.degrees(du))


# ═════════════════ 손가락 · 물림 ═════════════════
PAIN = 140.0                               # 손가락이 아파지기 시작하는 힘(뉴턴, n130·n148 과 같은 값)


def _tangent_centres(c1, r1, c2, r2, r):
    """반지름 r 원이 두 원(c1 r1, c2 r2)에 바깥으로 닿는 중심(0~2개)"""
    dx, dy = c2[0] - c1[0], c2[1] - c1[1]
    d = math.hypot(dx, dy)
    a, b = r1 + r, r2 + r
    if d == 0 or d > a + b or d < abs(a - b):
        return []
    ex = (dx / d, dy / d)
    x = (d * d + a * a - b * b) / (2 * d)
    y = math.sqrt(max(a * a - x * x, 0.0))
    px, py = c1[0] + x * ex[0], c1[1] + x * ex[1]
    if y == 0.0:
        return [(px, py)]
    return [(px - y * ex[1], py + y * ex[0]), (px + y * ex[1], py - y * ex[0])]


@lru_cache(None)
def nip_stats():
    """이가 물려 들어가는 두 곳(원판~손잡이 바퀴, 유성 기어~고정 피니언)에 4분의 1 눌린 손가락(지름 12)이 두 이끝 원 사이에 끼었을 때,
    손 돌림힘(손 HAND_N × 손잡이 반지름 R_H)으로 이끝이 손가락을 누르는 힘. 힘 = 돌림힘이 하는 일 / 손가락 자리의 미끄럼 빠르기(순간 중심에서의 거리)"""
    T = HAND_N * R_H
    fd = 0.75 * FINGER_D
    out = {}
    # 원판~손잡이 바퀴: 손잡이 바퀴가 손가락을 미는 힘 = T / (손가락 닿는 점까지 거리), 원판도 1 : 1 이라 같은 식
    ra_d, ra_h = gear_r(ZD, MOD_D)[0], gear_r(ZH, MOD_D)[0]
    f1 = 0.0
    for c in _tangent_centres(O, ra_d, H, ra_h, fd / 2):
        f1 = max(f1, T / ra_h, T / ra_d)
    out["원판~손잡이 바퀴"] = f1
    # 유성 기어~피니언: 원판 돌림힘 T(1 : 1), 유성 기어는 피니언 맞물림점 C 둘레로 원판의 1.5 배 빠르기로 돎
    f2 = 0.0
    for k in range(0, 360, 10):
        q = kin(k * DEG)
        S = q["S"]
        C = (O[0] + (S[0] - O[0]) * RPP / ECC, O[1] + (S[1] - O[1]) * RPP / ECC)
        ra_s, ra_p = gear_r(ZS, MOD)[0], gear_r(ZP, MOD)[0]
        for c in _tangent_centres(S, ra_s, O, ra_p, fd / 2):
            tp = (S[0] + (c[0] - S[0]) * ra_s / math.dist(c, S), S[1] + (c[1] - S[1]) * ra_s / math.dist(c, S))
            f2 = max(f2, T / (1.5 * max(math.dist(tp, C), 1e-6)))
    out["유성 기어~고정 피니언"] = f2
    return out


@lru_cache(None)
def finger_stats():
    """손가락(지름 16 원기둥이 손잡이 꼬치 끝 15 mm 를 감쌈)과 손잡이 바퀴·꼬치를 뺀 모든 부품의 가장 가까운 거리, 2 바퀴 원판 6도마다"""
    hand_names = ("손잡이 바퀴", "손잡이 꼬치")
    zf0 = Z_HAND[1] - FINGER_LEN
    fmin, fw, fk = 9e9, "", 0
    fb = 9e9
    zmax = 0.0
    for k in range(0, N_TAB, 6):
        u = k * DEG
        c = Point(*post_xy(u))
        for nm, L in scene(u).items():
            if nm in hand_names:
                continue
            for g, z0, z1 in L:
                zmax = max(zmax, z1)
                dz = max(0.0, zf0 - z1, z0 - Z_HAND[1])
                dxy = max(0.0, g.distance(c) - FINGER_D / 2)
                dd = math.hypot(dxy, dz)
                if dd < fmin:
                    fmin, fw, fk = dd, nm, k
        hy = post_xy(u)[1]
        hx = post_xy(u)[0]
        fb = min(fb, zf0, hy - FINGER_D / 2 - K.BASE_TOP)            # 뒤판 앞면(z 0), 바닥판 윗면
    return dict(min=fmin, who=fw, k=fk, board=fb, zmax=zmax)


# ═════════════════ 기울기 ═════════════════
def _tilted(m, pivot, axis_deg, phi):
    a = math.radians(axis_deg)
    return m.translate((-pivot[0], -pivot[1], -pivot[2])).rotate((phi * math.cos(a), phi * math.sin(a), 0.0)).translate(pivot)


@lru_cache(None)
def tilt_stats():
    """굴대 둘레 놀음만큼 가장 많이 기울였을 때(뒷면이 받침 턱 가장자리에 얹힌 채 여덟 방향) 둘레 부품과 겹침.
    앞의 고리·막이 고리에 먼저 닿으면 그 각에서 멈춤(반으로 나눠 찾음). 굴대를 가진 부품은 그 굴대 둘레(구멍 반지름 + 0.05)를,
    맞물린 기어는 이끝 원 안을 빼고 셈(이끼리 닿는 것은 mesh_tilt 에서 따로 잼)"""
    u = U_A
    st = static_solids()
    mv = moving_solids(u)
    out = {}
    S = kin(u)["S"]
    cases = [("원판", O, BEAR_D / 2 + PLAY, Z_D[0], Z_DHUB - Z_D[0], 11.0, ["받침", "안내 막대"], [], "받침", (H, gear_r(ZH, MOD_D)[0], "손잡이 바퀴")),
             ("유성 기어", S, STUD_D / 2 + PLAY, Z_G[0], Z_BORE - Z_G[0], STUD_BOSS_R, ["원판", "안내 막대"], ["가운데 막이 고리"], "원판", (O, gear_r(ZP, MOD)[0], "받침")),
             ("손잡이 바퀴", H, HSH_D / 2 + PLAY, Z_D[0], Z_HSH - Z_D[0], 7.5, ["받침"], ["손잡이 굴대 고리"], "받침", (O, gear_r(ZD, MOD_D)[0], "원판"))]
    for nm, c, br, z0, blen, rpiv, others, stops, host, mesh in cases:
        phi0 = math.degrees(math.atan(2 * PLAY / blen))
        part = mv[nm]
        oth = {o: (st.get(o) or mv.get(o)) for o in others}
        cut = to_solid([(_circ(c[0], c[1], br + 0.05), -10.0, 80.0)])
        mcut = to_solid([(_circ(mesh[0][0], mesh[0][1], mesh[1] + 0.05), Z_D[0] - 0.5, Z_G[1] + 0.5)])
        mo = st.get(mesh[2]) or mv.get(mesh[2])
        oth[host] = (oth.get(host) or st.get(host) or mv.get(host)) - cut
        oth["맞물린 " + mesh[2]] = mo - mcut if mesh[2] != host else oth[host] - mcut
        if mesh[2] == host:
            oth[host] = oth.pop("맞물린 " + mesh[2])
        stop_m = [st.get(o) or mv.get(o) for o in stops]
        worst, who, phis = 0.0, "", []
        for az in range(0, 360, 45):
            a = math.radians(az)
            pv = (c[0] + rpiv * math.cos(a - math.pi / 2), c[1] + rpiv * math.sin(a - math.pi / 2), z0)
            phi = phi0
            if stop_m and any(inter_vol(_tilted(part, pv, az, phi0), sm) > TOL_V for sm in stop_m):
                lo, hi = 0.0, phi0
                for _ in range(12):
                    mid = (lo + hi) / 2
                    if any(inter_vol(_tilted(part, pv, az, mid), sm) > TOL_V for sm in stop_m):
                        hi = mid
                    else:
                        lo = mid
                phi = lo
            phis.append(phi)
            m = _tilted(part, pv, az, phi)
            for o, om in oth.items():
                v = inter_vol(m, om)
                if v > worst:
                    worst, who = v, f"{o}({az}도 쪽)"
        out[nm] = (phi0, blen, worst, who, max(phis))
    return out


@lru_cache(None)
def mesh_tilt():
    """기울 때 맞물린 상대 기어(이끝 원 안도 그대로)에 처음 닿는 각(여덟 방향 중 가장 작은 것)과 닿은 곳의 높이·상대 이 폭.
    닿은 곳이 상대 이의 옆면(이 폭 안)이면 이 옆면끼리 받치는 것이고, 그 면은 이가 움직이는 방향과 나란해 돌다가 걸릴 모서리가 없어요"""
    u = U_A
    st = static_solids()
    mv = moving_solids(u)
    S = kin(u)["S"]
    cases = [("유성 기어", S, STUD_D / 2 + PLAY, Z_G[0], Z_BORE - Z_G[0], STUD_BOSS_R, "받침", "고정 피니언", Z_G),
             ("원판", O, BEAR_D / 2 + PLAY, Z_D[0], Z_DHUB - Z_D[0], 11.0, "손잡이 바퀴", "손잡이 바퀴", Z_D),
             ("손잡이 바퀴", H, HSH_D / 2 + PLAY, Z_D[0], Z_HSH - Z_D[0], 7.5, "원판", "원판", Z_D)]
    out = {}
    for nm, c, br, z0, blen, rpiv, mate, mname, zr in cases:
        phi0 = math.degrees(math.atan(2 * PLAY / blen))
        mo = st.get(mate) or mv.get(mate)
        mo = mo - to_solid([(_circ(c[0], c[1], br + 0.05), -10.0, 80.0)])
        best = (phi0, None)
        for az in range(0, 360, 45):
            a = math.radians(az)
            pv = (c[0] + rpiv * math.cos(a - math.pi / 2), c[1] + rpiv * math.sin(a - math.pi / 2), z0)
            if inter_vol(_tilted(mv[nm], pv, az, phi0), mo) <= TOL_V:
                continue
            lo, hi = 0.0, phi0
            for _ in range(10):
                mid = (lo + hi) / 2
                if inter_vol(_tilted(mv[nm], pv, az, mid), mo) > TOL_V:
                    hi = mid
                else:
                    lo = mid
            if hi < best[0]:
                ov = _tilted(mv[nm], pv, az, min(phi0, hi + 0.1)) ^ mo
                b = ov.bounding_box()
                best = (hi, (b[2], b[5]))
        out[nm] = (phi0, mname, best[0], best[1], zr)
    return out


# ═════════════════ 검사 ═════════════════
def _handle_impossible():
    """원판 앞면 어디에 손잡이 꼬치(지름 5.2 + 손가락)를 세워도 2 바퀴 안에 연결 막대가 그 위를 지나가는지: 원판 반지름 4~30 을 1 mm·10도마다"""
    t = table()
    worst = 0.0
    for r in range(4, 31):
        for a in range(0, 360, 10):
            dmin = 9e9
            for k in range(0, N_TAB, 2):
                u = t[k, 0]
                q = kin(u)
                ang = u + math.radians(a)
                p = (O[0] + r * math.sin(ang), O[1] - r * math.cos(ang))
                bar_c = (0.0, q["barY"])
                dmin = min(dmin, LineString([q["pin"], bar_c]).distance(Point(p)))
            worst = max(worst, dmin)
    return worst


def check():
    rows = []
    me = measured()
    ms = motion_stats()
    # 1 자리와 치수(입체를 잘라 잼)
    ok_h = all(K.name_of(*K.hole(n)) == n for n in MOUNTS)
    dO, dH = math.dist(me["O"], O), math.dist(me["H"], H)
    rows.append(K.row("자리·치수: 받침 굴대 둘(원판·손잡이 바퀴) 자리, 원판 편심, 크랭크 반지름, 연결 막대 길이가 모델과 같음(뽑을 입체를 잘라 잼), 걸이 꼬치는 뒤판 구멍 위",
                      ok_h and dO < 0.02 and dH < 0.02 and abs(me["ecc"] - ECC) < 0.02 and abs(me["cr"] - CR) < 0.02 and abs(me["L"] - L_ROD) < 0.02
                      and abs(math.dist(me["O"], me["H"]) - CD_H) < 0.02,
                      f"원판 굴대 ({me['O'][0]:.2f}, {me['O'][1]:.2f})(모델 0, 95), 손잡이 바퀴 굴대까지 {math.dist(me['O'], me['H']):.2f}(이 31·31 모듈 2 = 62). "
                      f"원판 편심 {me['ecc']:.2f}(모델 15), 크랭크 {me['cr']:.2f}(모델 4.5), 연결 막대 {me['L']:.2f}(모델 42.5). 걸이 꼬치 {', '.join(MOUNTS)}"))
    tt = me["teeth"]
    rows.append(K.row("잇수(입체를 잘라 셈): 고정 피니언 8, 유성 기어 16(모델과 같음), 원판 테 31, 손잡이 바퀴 31(보충)",
                      tt == dict(pinion=ZP, planet=ZS, disk=ZD, wheel=ZH),
                      f"피니언 {tt['pinion']}, 유성 기어 {tt['planet']}, 원판 테 {tt['disk']}, 손잡이 바퀴 {tt['wheel']}. 피니언·유성 기어 모듈 {MOD:g}(가운데 거리 {RPP + RPS:g} = 모델 편심), "
                      f"원판·손잡이 바퀴 모듈 {MOD_D:g}. 피니언 이를 가늘지 않게 이 두께 {GEAR_D:g} mm 를 유성 기어에서 옮기고 이끝·이뿌리를 {GEAR_X:g} 모듈 바깥으로(유성 기어는 안쪽으로), 피니언 이끝 {GEAR_TRIM:g} 깎음"))
    # 2 맞물림
    S0 = kin(0.0)["S"]
    st_p = TAU / ZP
    i1, b1 = _mesh_scan(ZP, MOD, O, lambda t: 0.0, ZS, MOD, S0, lambda t: planet_ang(0.0), n=4)
    inter_p, bl_p = 0.0, [9.0, 0.0]
    for k in range(24):
        u = st_p / 1.5 * k / 24                                   # 원판이 이 한 칸(유성 기어 기준) 도는 동안
        S = kin(u)["S"]
        ii, bb = _mesh_scan(ZP, MOD, O, lambda t: 0.0, ZS, MOD, S, lambda t, u=u: planet_ang(u), n=1)
        inter_p = max(inter_p, ii)
        bl_p = [min(bl_p[0], bb[0]), max(bl_p[1], bb[1])]
    st_d = TAU / ZD
    inter_h, bl_h = _mesh_scan(ZD, MOD_D, O, lambda t: st_d * t, ZH, MOD_D, H, lambda t: handle_ang(st_d * t), n=24)
    rows.append(K.row("기어 맞물림: 한 이 간격 동안 24 자세에서 이끼리 안 겹치고, 이 사이 틈(피치원 위)이 0.1~0.6 mm",
                      max(inter_p, inter_h) < 1e-6 and all(0.1 <= a and b <= 0.6 for a, b in (bl_p, bl_h)),
                      f"겹친 넓이 가장 큰 것 {max(inter_p, inter_h):.6f} 제곱 mm. 이 사이 틈: 피니언~유성 기어 {bl_p[0]:.2f}~{bl_p[1]:.2f}, 원판~손잡이 바퀴 {bl_h[0]:.2f}~{bl_h[1]:.2f} mm. "
                      f"유성 기어는 원판에 대해 반 바퀴(8 : 16), 땅에 대해 1.5 바퀴 돌아요"))
    # 3 열쇠
    ok_w, seat, win, jam, gk, gn = key_check()
    ws = wrong_strokes()
    differs = [s for s in range(1, ZS // 2) if ws[s][4] > 0.5]
    rows.append(K.row(f"유성 기어를 틀리게 끼울 수 없음(모양으로): 앞쪽 {Z_G[1] - KEY_Z0:g} mm 에서 피니언은 이 하나만 남고 유성 기어는 그 이가 들어갈 이 사이 둘만 열려 있어, 조립 자세에서 한 칸이라도 어긋나면 바로 막혀 끝까지 안 들어감. "
                      "맞게 끼우면 2 바퀴 내내 열쇠 층이 안 닿음(틈이 보통 이 틈보다 좁지 않음). 한 칸 어긋나면 움직임이 바뀌므로 막아야 함",
                      ok_w < 1e-6 and len(seat) == ZS // 2 - 1 and min(win) >= 10 and jam <= 360 and len(differs) == ZS // 2 - 1 and gk >= min(gn, 0.25),
                      f"맞게 끼우면 2 바퀴 동안 원판 0.25도마다 열쇠 층 겹침 {ok_w:.4f} 제곱 mm, 열쇠 층 가장 좁은 틈 {gk:.2f} mm(보통 이끼리 {gn:.2f} mm). "
                      f"1~7칸 어긋나게 끼우면 오르내림 폭이 바뀌어요(첫 바퀴·둘째 바퀴: 맞게 {ws[0][2]:.1f}·{ws[0][3]:.1f}, "
                      + ", ".join(f"{s}칸 {ws[s][2]:.1f}·{ws[s][3]:.1f}" for s in range(1, ZS // 2)) + " mm; 같은 손잡이 각에서 막대 높이 차이 가장 작은 것 "
                      + f"{min(ws[s][4] for s in range(1, ZS // 2)):.1f} mm). "
                      f"조립 자세(유성 굴대가 12시)에서 {len(seat)}가지 모두 남은 피니언 이에 막혀요. 유성 굴대가 12시에서 시계 쪽 {win[1]}도, 반대쪽 {win[0]}도까지 벗어나도 모두 막혀요. "
                      f"원판을 다른 각에 두고 끼웠다면 들어가지만 손잡이를 어느 쪽으로든 {jam}도 안에 돌리면 걸려요(글: 끝까지 안 들어가거나 돌리다 걸리면 억지로 돌리지 말고 빼서 다시 끼워요). "
                      "8칸(반 바퀴) 어긋남은 한 바퀴 늦게 시작한 것과 같아 움직임이 같아요"))
    # 4 움직임(잰 치수로)
    model1, model2 = 0.7285 * S50, 0.5254 * S50
    rows.append(K.row("막대 움직임을 잰 치수로 셈: 바퀴마다 오르내림 폭이 다르고(원판 2 바퀴마다 되풀이), 모델 식의 값과 같음",
                      abs(ms["turn1"] - model1) < 0.05 and abs(ms["turn2"] - model2) < 0.05 and ms["rep2"] < 0.01 and ms["rep1"] > 1.0,
                      f"막대 볼트 높이 {ms['lo']:.1f}~{ms['hi']:.1f} mm. 첫 바퀴 오르내림 {ms['turn1']:.2f}, 둘째 바퀴 {ms['turn2']:.2f} mm(모델 식 {model1:.2f}·{model2:.2f}). "
                      f"아무 데서나 한 바퀴를 재면 {ms['wmin']:.1f}~{ms['wmax']:.1f} mm. 2 바퀴 뒤 막대 자리 차이 {ms['rep2']:.1e} mm(같은 모양), 1 바퀴 뒤 차이는 가장 클 때 {ms['rep1']:.1f} mm. "
                      f"되풀이 주기 = 유성 기어 잇수 ÷ 피니언 잇수 = {ZS} ÷ {ZP} = 2 바퀴"))
    # 5 겹침
    w2, who2 = 0.0, ""
    xs, ys = [9e9, -9e9], [9e9, -9e9]
    for k in range(0, N_TAB, 3):
        d = scene(k * DEG)
        v, w = overlap2d(d)
        if v > w2:
            w2, who2 = v, f"{w}(원판 {k}도)"
        for nm, L in d.items():
            if nm.startswith("걸이 꼬치"):
                continue
            for g, _, _ in L:
                b = g.bounds
                xs = [min(xs[0], b[0]), max(xs[1], b[2])]
                ys = [min(ys[0], b[1]), max(ys[1], b[3])]
    st_sol = static_solids()
    ks = list(range(0, N_TAB, N_TAB // 24))
    mv_sols = {k: moving_solids(k * DEG) for k in ks}
    box_mv = {}
    for ms_ in mv_sols.values():
        for nm, m in ms_.items():
            b_ = _bbox(m)
            o = box_mv.get(nm, b_)
            box_mv[nm] = tuple(min(o[q], b_[q]) for q in range(3)) + tuple(max(o[q], b_[q]) for q in range(3, 6))
    crop = {}
    fr = st_sol["받침"]
    for mn, mb_ in box_mv.items():
        lo = [mb_[q] - 1.0 for q in range(3)]
        hi = [mb_[q + 3] + 1.0 for q in range(3)]
        crop[mn] = fr ^ mf.Manifold.cube([hi[q] - lo[q] for q in range(3)]).translate(lo)
    w3, who3 = overlap3d(st_sol)
    for k, ms_ in mv_sols.items():
        names = list(ms_)
        for i, a in enumerate(names):
            ba = _bbox(ms_[a])
            for b in names[i + 1:] + [s for s in st_sol]:
                if b == "받침":
                    bm = crop[a]
                else:
                    bm = ms_.get(b) or st_sol[b]
                if not _bb_overlap(ba, _bbox(bm)):
                    continue
                v = float((ms_[a] ^ bm).volume())
                if v > w3:
                    w3, who3 = v, f"{a}~{b}(원판 {k}도)"
    rows.append(K.row("부품끼리 겹침 0: 원판 2 바퀴(한 주기)를 3도마다 층 모양으로, 24 자세는 입체끼리 직접(0.01 세제곱 mm 이하)", w2 <= TOL_V and w3 <= TOL_V,
                      f"층 모양 {N_TAB // 3} 자세 가장 큰 겹침 {w2:.4f} 세제곱 mm {who2}; 입체 24 자세 {w3:.4f} 세제곱 mm {who3}. "
                      f"층: 받침판 0~{Z_PL[1]:g}, 원판·손잡이 바퀴 {Z_D[0]:g}~{Z_D[1]:g}, 유성 기어·피니언 {Z_G[0]:g}~{Z_G[1]:g}, 안내 막대 {Z_BAR[0]:g}~{Z_BAR[1]:g}(유성 기어·크랭크 핀과 늘 위아래로 떨어져 같은 층), "
                      f"연결 막대 {Z_ROD[0]:g}~{Z_ROD[1]:g}, 고리 {Z_RING[0]:g}~{Z_RING[1]:g}, 손잡이 꼬치 {Z_HAND[0]:g}~{Z_HAND[1]:g}"))
    rows.append(K.row("뒤판·바닥판 안에 들어감(2 바퀴 내내 가장자리에서 2 mm 이상, 바닥판 위 4 mm 이상)",
                      xs[0] >= K.BOARD_X[0] + 2 and xs[1] <= K.BOARD_X[1] - 2 and ys[0] >= K.BASE_TOP + 4 and ys[1] <= K.BOARD_Y[1] - 2,
                      f"가로 {xs[0]:.1f}~{xs[1]:.1f}(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}), 세로 {ys[0]:.1f}~{ys[1]:.1f}(바닥판 윗면 {K.BASE_TOP:g}, 뒤판 위 끝 {K.BOARD_Y[1]:g})"))
    # 6 잠김
    mu_l, k_l, d_l, c_l, n_l = lock_scan()
    rows.append(K.row(f"잠김 없음: 굴대 둘·유성 굴대·핀 둘·이 맞물림 둘·미끄럼 발 둘에 같은 마찰 계수를 넣었을 때 처음 잠기는 값이 {LOCK_MU_MIN} 이상(2 바퀴, 두 방향, 발이 벽에 닿는 네 가지, 이 맞물림 접점 앞·뒤)",
                      mu_l >= LOCK_MU_MIN,
                      f"가장 나쁜 곳 {mu_l:.2f}(원판 {k_l}도, {'정' if d_l > 0 else '역'}방향, 발 닿음 {['대각(왼쪽 위·오른쪽 아래)', '대각(왼쪽 아래·오른쪽 위)', '왼쪽 벽 둘', '오른쪽 벽 둘'][c_l]}; {n_l} 자세). "
                      f"핀·굴대는 마찰 원(반지름 = 핀 반지름 × 계수)으로 힘줄을 옮기고, 이 맞물림 접점은 이 한 쌍이 혼자 힘을 받는 구간의 끝(피치점에서 유성~피니언 {_path_e(ZP, ZS, MOD):.2f}, 원판~손잡이 {_path_e(ZD, ZH, MOD_D):.2f} mm)을 "
                      f"피치점 앞쪽·뒤쪽 둘 다 시험(한쪽만 보면 덜 나쁜 쪽만 보게 돼요), 미끄럼 발은 높이 {2 * SHOE_HB:g} mm 의 두 모서리가 벽을 밂. "
                      f"벽은 막대를 밀기만 하므로 힘 부호가 맞는 모드만 셌고, 그 모드 자신의 힘 방향으로 마찰 방향을 다시 세워 평형인지 확인했어요. "
                      f"가장 크게 걸리는 것은 유성 굴대(지름 {STUD_D:g})와 유성~피니언 맞물림의 마찰이에요(미끄럼 발·핀 지름은 거의 안 바뀜)"))
    # 7 응력
    st, Fm, Nm, Tm = stress_table()
    xs_ = {k: v for k, (v, lim) in st.items() if lim == LIM_X}
    ps_ = {k: v for k, (v, lim) in st.items() if lim == LIM_P}
    ks_ = {k: v for k, (v, lim) in st.items() if lim == LIM_K}
    wf = {mu: max(r[6] for r in force_scan() if r[3] == mu) for mu in MU_FORCE}
    rows.append(K.row(f"응력: 막대가 막힌 채(손 전체로 쥐거나 무엇이 끼어) 손잡이를 {HAND_N:g} 뉴턴으로 억지로 돌릴 때(마찰 {MU_LOW:g}·0.3·0.5)와 손잡이를 붙잡고 막대를 손으로 {HAND_N:g} 뉴턴 밀 때(마찰 0), 가장 나쁜 방향 조합. "
                      f"층을 가로지르는 굽힘(세워 뽑은 굴대·핀) {LIM_X:.1f}, 층과 나란한 굽힘(이뿌리·막대) {LIM_P:.1f}, 꼬치 {LIM_K:.1f} 메가파스칼(10·15·35 의 1.1배 여유) 아래",
                      max(xs_.values()) < LIM_X and max(ps_.values()) < LIM_P and max(ks_.values()) < LIM_K,
                      f"막대 힘 = 손잡이 토크 {HAND_N * R_H:g} 뉴턴밀리미터(손잡이 반지름 {R_H:g})를 그 자세의 막대 1 뉴턴당 토크로 나눈 값으로, 붙잡는 힘으로 자르지 않아요(막대 가운데는 뒤가 비어 손 전체로 쥘 수 있어요). "
                      f"크랭크가 막대와 일직선에 가까운 곳에서 불어나 마찰 {MU_LOW:g} 에서 {wf[MU_LOW]:.0f}, 0.3 에서 {wf[0.3]:.0f}, 0.5 에서 {wf[0.5]:.0f} 뉴턴까지 가요. "
                      f"마찰 하한 {MU_LOW:g} 는 다듬은 출력 플라스틱끼리의 흔한 하한이에요(0.2~0.4). 기름을 바르면 더 낮아지므로 글에서 바르지 말라고 해요. "
                      f"유성 굴대는 따로 눕혀 뽑아 층 결이 굴대를 따라가므로 층과 나란한 한도를 써요. "
                      f"2 바퀴 원판 3도마다 두 방향, 발 닿음 네 가지·맞물림 접점 앞뒤 중 밀기만 하는 것. 가장 큰 힘: 손잡이 굴대 {Fm[0]:.0f}, 가운데 굴대 {Fm[1]:.0f}, 유성 굴대 {Fm[2]:.0f}, 크랭크 핀 {Fm[3]:.0f}, 막대 핀 {Fm[4]:.0f}, "
                      f"이 맞물림 원판~손잡이 {Nm[0]:.0f}·유성~피니언 {Nm[1]:.0f}, 미끄럼 발 {Nm[2]:.0f}·{Nm[3]:.0f} 뉴턴, 손잡이 토크 {Tm:.0f} 뉴턴밀리미터. "
                      "층을 가로지름: " + ", ".join(f"{k} {v:.1f}" for k, v in xs_.items()) + ". 층과 나란함: " + ", ".join(f"{k} {v:.1f}" for k, v in ps_.items())
                      + ". 꼬치: " + ", ".join(f"{k} {v:.1f}" for k, v in ks_.items()) + f" 메가파스칼. 이뿌리는 실제 이 윤곽을 잘라 이끝에 힘을 걸어 셈(피니언은 열쇠 층 {Z_G[1] - KEY_Z0:g} mm 를 뺀 이 폭 {KEY_Z0 - Z_G[0]:g} mm)"))
    # 7-1 걸이 꼬치 뽑힘
    (t_h, _), (t_j, _), w_j = peg_worst()
    rows.append(K.row(f"받침 걸이 꼬치 하나가 뽑히는 힘 {PEG_PULL / 1.1:.1f} 뉴턴 아래(꼭 끼운 꼬치가 뽑히기 시작하는 힘 {PEG_PULL:g} 의 1.1배 여유, n134 와 같은 방법)",
                      max(t_h, t_j) < PEG_PULL / 1.1,
                      f"받침은 뒤판에 납작이 대여 있고 꼬치 다섯({', '.join(MOUNTS)})만 붙잡아요. 받침 둘레(볼록 껍질)의 변 하나를 축으로 앞이 들리려 할 때 꼬치가 거리에 비례해 받는 힘. "
                      f"가) 손잡이 꼬치 끝(뒤판 앞 {Z_HAND[1]:g})에 손 {HAND_N:g} 뉴턴(8 자리 × 앞으로 당김 포함 13 방향): {t_h:.1f} 뉴턴. "
                      f"나) 막대가 막힌 채 손잡이를 억지로 돌릴 때(마찰 {MU_LOW:g}·0.3·0.5): 막대를 쥔 손이 막대에 위아래로 가장 크게 {w_j:.0f} 뉴턴(막대 가운데·양쪽, 층 가운데 높이 {sum(Z_BAR) / 2:g}) + 손잡이에 접선 {HAND_N:g} 뉴턴: {t_j:.1f} 뉴턴"))
    # 8 기울기
    ts = tilt_stats()
    rows.append(K.row("굴대 둘레 놀음만큼 가장 많이 기울어도(뒷면이 턱 가장자리에 얹힌 채 여덟 방향) 둘레 부품에 안 닿음(받침 길이 약 7~12 mm)",
                      all(v[2] <= TOL_V for v in ts.values()),
                      "; ".join(f"{k} {v[0]:.2f}도(구멍 틈 {2 * PLAY:g} ÷ 받침 길이 {v[1]:.1f}; 고리에 닿아 멈추면 {v[4]:.2f}도), 겹침 {v[2]:.4f}{(' ' + v[3]) if v[3] else ''}" for k, v in ts.items())
                      + ". 맞물린 기어의 이끝 원 안은 여기서 빼고, 이끼리 닿는 것은 다음 줄에서 따로 재요"))
    mt = mesh_tilt()
    side = all(v[3] is None or (v[3][0] >= v[4][0] - 0.3 and v[3][1] <= v[4][1] + 0.3) for v in mt.values())
    rows.append(K.row("기울 때 맞물린 기어의 이에 닿는 곳은 이 옆면(이 폭 안): 돌다가 걸릴 모서리가 아님(n140 처럼 면에 받쳐지는지 모서리에 걸리는지 나눔)",
                      side,
                      "; ".join(f"{k} → {v[1]}: 놀음 끝 {v[0]:.2f}도 중 {v[2]:.2f}도에서 처음 닿음" + (f", 닿은 곳 높이 {v[3][0]:.1f}~{v[3][1]:.1f}(이 폭 {v[4][0]:g}~{v[4][1]:g})" if v[3] else " (안 닿음)") for k, v in mt.items())
                      + ". 유성 기어는 굴대 놀음만으로도 이 사이 틈(백래시)이 거의 다 닫혀 조금만 기울어도 이 옆면끼리 높이 전체로 닿아요 — 이 옆면은 이가 움직이는 방향과 나란한 면이라 "
                        "기울기를 받쳐 줄 뿐 걸리지 않아요. 원판·손잡이 바퀴는 이 앞쪽 끝이 상대 이 옆면 앞 끝에 닿아요(힘이 이 끝에 몰리는 것은 실제 출력에서 볼 것). "
                        "유성 굴대를 더 길게 물리는 것은 서포트 없는 원뿔 천장과 크랭크 핀 자리 때문에 어렵고, 원판 굴대 통은 유성 기어 이끝이 가운데에서 4 mm 까지 와서 더 높일 수 없어요"))
    # 9 헛도는 양
    ps = play_stats()
    rows.append(K.row("헛도는 양: 손잡이를 붙잡았을 때 막대가 노는 양(모든 틈이 한쪽으로 몰린 가장 나쁜 경우, 한쪽) 2.5 mm 아래, 까닭별로 나눔",
                      ps["max"] < 2.5,
                      f"가장 클 때 {ps['max']:.2f} mm(원판 {ps['k']}도). 까닭별 가장 큰 몫: " + ", ".join(f"{k} {v:.2f}" for k, v in ps["parts"].items())
                      + f" mm(굴대·핀 구멍 한쪽 틈 {PLAY:g}, 이 틈 피니언~유성 {ps['bl_p']:.2f}·원판~손잡이 {ps['bl_h']:.2f}). 손잡이를 거꾸로 돌리면 원판이 안 움직이는 각 {ps['idle']:.1f}도"))
    # 10 손잡이·손가락·물림
    fs = finger_stats()
    nip = nip_stats()
    imp = _handle_impossible()
    rows.append(K.row(f"손잡이: 꼬치 구멍이 바퀴 축에서 18 mm 이상, 8 mm 이상 물림, 끝이 뒤판 앞 60 mm 이내이고 모든 부품보다 앞, 손가락(지름 16 원기둥이 끝 15 mm 를 감쌈)이 다른 부품·뒤판·바닥판에서 {FINGER_MIN:.1f} mm 이상",
                      R_H >= 18 and Z_POST - Z_SKB >= 8 and Z_HAND[1] <= 60 and Z_HAND[1] > fs["zmax"] and fs["min"] >= FINGER_MIN and fs["board"] >= FINGER_MIN,
                      f"손잡이 자리 바퀴 축에서 {R_H:g} mm, 꼬치 {SK_HAND} mm 중 {Z_POST - Z_SKB:g} mm 가 기둥 구멍에 물리고 끝은 뒤판 앞 {Z_HAND[1]:g}(다른 부품 가장 앞 {fs['zmax']:.1f}). "
                      f"손가락은 손잡이 바퀴·꼬치를 뺀 가장 가까운 부품({fs['who']}, 원판 {fs['k']}도)에서 {fs['min']:.1f} mm, 뒤판·바닥판에서 {fs['board']:.1f} mm(2 바퀴 원판 6도마다)"))
    rows.append(K.row(f"원판 위에는 손잡이를 세울 수 없음(그래서 손잡이 바퀴를 보충): 원판 앞면 어느 자리든 2 바퀴 안에 연결 막대 가운데 줄이 그 바로 위를 지나감",
                      imp < K.SKEWER_D / 2 + FINGER_D / 2,
                      f"원판 반지름 4~30 mm, 10도마다 모든 자리에서 연결 막대 가운데 줄까지 가장 가까울 때의 거리 가운데 가장 큰 것 {imp:.2f} mm — 손잡이 꼬치와 손가락 반지름 합 {K.SKEWER_D / 2 + FINGER_D / 2:.1f} 보다 작아 늘 부딪혀요"))
    rows.append(K.row(f"이가 물려 들어가는 곳 손가락 안전: 4분의 1 눌린 손가락(지름 12)이 두 이끝 원 사이에 끼어도 손 돌림힘으로 이가 누르는 힘이 아파지는 힘의 4분의 1({PAIN / 4:g} 뉴턴) 아래(1.1배 여유, n148 방식)",
                      all(v * 1.1 <= PAIN / 4 for v in nip.values()),
                      ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in nip.items()) + f". 손 돌림힘 {HAND_N * R_H:g} 뉴턴밀리미터. 원판~손잡이 바퀴는 1 : 1 이라 이끝 반지름 33 에서 나누고, "
                      "유성 기어는 피니언과 맞물린 점을 축으로 원판의 1.5배 빠르기로 돌아 그 점에서 먼 이끝일수록 힘이 작아요(원판 10도마다 가장 가까운 곳)"))
    # 11 조립
    wp, who = assembly_paths()
    rows.append(K.row("조립 순서대로 앞쪽에서 곧게 밀어 넣어짐(60 mm 앞에서 2 mm 씩, 앞서 끼운 것과 안 부딪힘). 안내 막대는 턱 위 창으로 넣고 아래로 밀어 내림",
                      wp <= TOL_V, f"가장 큰 겹침 {wp:.4f} 세제곱 mm {who}. 막대 넣는 높이 {BAR_ENTRY:g}(턱 위 끝 {LIP_Y1:g} + 발 반 높이 {SHOE_HB:g}, 피니언 아래). 순서: " + " / ".join(n for n, _ in ORDER)))
    # 12 앞뒤 쌓기
    stack_ok = (Z_PL[1] < Z_COL <= Z_D[0] and Z_D[1] < Z_DHUB <= Z_G[0] and KEY_Z0 > Z_G[0] + 10 and Z_G[1] < Z_WASH[0] and Z_WASH[1] < Z_CTIP < Z_ROD[0]
                and Z_ROD[1] < Z_RING[0] and Z_RING[1] < Z_PTIP and Z_BAR[1] <= Z_ROD[0] and Z_PAD < Z_BAR[0] and Z_LIP0 > Z_BAR[1] - 2.0
                and Z_HSH < Z_HCONE and Z_HHUB < Z_HRING[0] and Z_HRING[1] < Z_HTIP and SK_MOUNT[2] - SK_MOUNT[1] == SK_MOUNT[0] and SK_MOUNT[2] < Z_MB
                and abs(Z_HAND[1] - Z_HAND[0] - SK_HAND) < 1e-9 and WASH_R > ECC - gear_r(ZS, MOD)[0] + 1.0 and WASH_R < ECC - CR - CPIN_D / 2 - 0.5)
    rows.append(K.row("앞뒤(z) 쌓기: 원판·유성 기어·막이 고리·연결 막대·고리 차례와 안내 막대·손잡이 바퀴 고리 자리가 맞고, 막이 고리가 유성 기어를 막되 크랭크 핀에 안 닿음",
                      stack_ok,
                      f"받침판 0~{Z_PL[1]:g}, 턱 ~{Z_COL:g}, 원판 {Z_D[0]:g}~{Z_D[1]:g}(굴대 통 ~{Z_DHUB:g}), 유성 기어 {Z_G[0]:g}~{Z_G[1]:g}(열쇠 층 {KEY_Z0:g}~), 막이 고리 {Z_WASH[0]:g}~{Z_WASH[1]:g}(가운데 끝 {Z_CTIP:g}), "
                      f"연결 막대 {Z_ROD[0]:g}~{Z_ROD[1]:g}, 핀 고리 {Z_RING[0]:g}~{Z_RING[1]:g}(핀 끝 {Z_PTIP:g}), 안내 막대 {Z_BAR[0]:g}~{Z_BAR[1]:g}(받침면 {Z_PAD:g}, 턱 {Z_LIP0:g}~{Z_WALL:g}), "
                      f"손잡이 바퀴 {Z_D[0]:g}~{Z_HHUB:g}(굴대 ~{Z_HSH:g}), 고리 {Z_HRING[0]:g}~{Z_HRING[1]:g}(끝 {Z_HTIP:g}). 막이 고리 반지름 {WASH_R:g}: 유성 기어 이끝이 원판 축에서 {ECC - gear_r(ZS, MOD)[0]:.2f} 까지 오고, "
                      f"크랭크 핀 가장자리는 {ECC - CR - CPIN_D / 2:.1f} 밖. 걸이 꼬치 앞끝 {SK_MOUNT[2]:g} < 돋을 윗면 {Z_MB:g}"))
    # 13 살 두께·뽑기
    plans = {"받침판": frame_plan(), "원판": disk_plan(), "원판 굴대 통": _ann(0, 0, HUB_RD, BEAR_D / 2 + PLAY), "유성 기어": _outline(ZS, MOD).difference(_circ(0, 0, STUD_D / 2 + PLAY)),
             "손잡이 바퀴": hwheel_plan(), "손잡이 기둥": hwheel_layers()[-1][0], "연결 막대": rod_plan(), "안내 막대": bar_plan(), "막이 고리": _wash2d()}
    walls = {k: K.min_wall(g) for k, g in plans.items()}
    wmin = min(v for v in walls.values() if v is not None)
    thin = max(K.D.thin_area(g) for k, g in plans.items() if "기어" not in k and "원판" != k and "손잡이 바퀴" != k)
    rows.append(K.row("살 두께 2 mm 이상(구멍 둘레)과 얇은 곳 없음", wmin >= K.MIN_WALL - 1e-6 and thin < 1.0,
                      f"가장 얇은 구멍 둘레 {wmin:.2f} mm, 2 mm 보다 얇은 넓이 {thin:.2f} 제곱 mm; " + ", ".join(f"{k} {v:.1f}" for k, v in walls.items() if v is not None)))
    oh = {p["file"]: overhang_worst(p["make"]) for p in PARTS}
    rows.append(K.row("받침 없이 뽑힘(층마다 아래 층 둘레 1 mm 밖으로 나온 넓이 1 제곱 mm 아래)", all(v[0] < 1.0 for v in oh.values()),
                      ", ".join(f"{k.replace('142-', '').replace('.stl', '')} {v[0]:.2f}" for k, v in oh.items())))
    wt = {p["file"]: _watertight(p["make"]()) for p in PARTS}
    fits = {}
    for p in PARTS:
        b = p["make"]().bounding_box()
        fits[p["file"]] = (b[3] - b[0], b[4] - b[1], b[5] - b[2], b[2])
    rows.append(K.row("STL 이 물샐틈없고(저장했다 다시 읽음) 출력판(256 mm) 안, 바닥 z 0", all(wt.values()) and all(max(f[0], f[1]) <= K.BED - 6 and abs(f[3]) < 1e-6 for f in fits.values()),
                      ", ".join(f"{k.replace('142-', '').replace('.stl', '')} {'예' if wt[k] else '아니오'}" for k in wt)
                      + f". 가장 큰 것 받침 {fits['142-frame.stl'][0]:.0f}x{fits['142-frame.stl'][1]:.0f}x{fits['142-frame.stl'][2]:.0f} mm"))
    # 14 꼬치·고리·글
    n_rings = 3
    sk_ok = all(s["len"] % 5 == 0 and s["len"] >= 15 for s in SKEWERS) and RINGS[2] == n_rings and len(PARTS) == 8
    words = " ".join([GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [s["text"] for s in steps3d_text()])
    bad_w = [c for c in ("→", "×", "±", "Ø", "뉴턴", "MPa", "메가파스칼") if c in words]
    sk_txt = ", ".join(f"{s['len']} mm {s['count']}개" for s in SKEWERS)
    lens_in_text = all(f"{s['len']} mm" in GUIDE["steps"][0] for s in SKEWERS)
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상, 고리 수가 쓰는 곳과 같음, 학생 글에 기호·어려운 단위 없음, 꼬치 길이가 글과 표에서 같음",
                      sk_ok and not bad_w and lens_in_text,
                      f"출력 부품 {len(PARTS)}개, 꼬치 {sk_txt}, 고리(2 mm) {RINGS[2]}개 = 크랭크 핀 1 + 막대 핀 1 + 손잡이 바퀴 굴대 1. "
                      f"걸이 꼬치 외팔 {SK_MOUNT[2]:g}, 손잡이 끝 {Z_HAND[1]:g} mm(60 이내). 걸린 글자 {bad_w or '없음'}"))
    return rows


# ═════════════════ 안내 글 ═════════════════
GUIDE = dict(
    principle="큰 원판이 가운데 굴대 둘레를 돌아요. 원판에는 작은 유성 기어(이 16개)가 실려 있는데, 이 기어는 굴대 끝에 붙박인 피니언(이 8개, 작은 기어)에 물려 있어서 "
              "원판이 한 바퀴 돌 때 스스로 한 바퀴 반을 돌아요. 이렇게 해(가운데 기어) 둘레를 돌면서 스스로도 도는 기어를 유성 기어라고 해요. "
              "유성 기어의 크랭크 핀(기어 축에서 조금 떨어진 핀)이 연결 막대로 아래의 안내 막대를 밀고 당겨 오르내리게 해요. "
              "크랭크 핀이 원판 가운데에 가까워졌다 멀어졌다 해서, 막대가 한 바퀴에 오르내리는 거리(이송 거리)가 바퀴마다 달라져요. 원판을 두 바퀴 돌리면 처음과 같은 움직임이 다시 나와요.",
    steps=[], ask=[], simplify=[], note="",
)


def _fill_guide():
    ms = motion_stats()
    ps = play_stats()
    mt = ", ".join(MOUNTS)
    GUIDE["steps"] = [
        f"지름 5 mm 꼬치를 표대로 잘라요({SK_MOUNT[0]} mm {len(MOUNTS)}개, {SK_HAND} mm 1개). 끝은 사포로 매끈하게 다듬어요. "
        f"{SK_MOUNT[0]} mm 꼬치 {len(MOUNTS)}개를 뒤판 구멍 {mt} 에 앞쪽에서 꼭 끼우고 뒤끝을 뒤판 뒷면과 나란히 맞춰요.",
        "받침의 구멍 다섯 개를 그 꼬치에 맞추어 뒤판에 꼭 눌러 붙여요. 가운데 굴대(끝에 이 8개 피니언), 왼쪽 위 손잡이 바퀴 굴대, 아래 양쪽 안내 홈이 앞을 봐요.",
        "유성 굴대(굵은 원기둥)를 원판 앞면의 구멍에 끝까지 꼭 눌러 끼워요. 굴대 옆의 납작한 면을 구멍의 납작한 쪽에 맞춰야 들어가요. "
        "원판의 가운데 구멍을 피니언 위로 넘겨 가운데 굴대에 끼워요. 유성 굴대가 위(12시)에 오게 돌려 두어요.",
        "손잡이 바퀴를 왼쪽 위 굴대에 끼워 원판 테의 이와 맞물려요. 손잡이 기둥이 바깥(왼쪽 위)을 보게 해요. 굴대 끝에 얇은 고리(2 mm)를 끼워요.",
        f"안내 막대를 핀이 앞을 보게 하고, 양 끝 미끄럼 발이 안내 홈의 턱 위(빈 창)에 오도록 앞에서 넣어요. 그리고 아래로 밀어 내려 발을 턱 뒤로 넣어요. 막대가 홈을 따라 부드럽게 오르내리는지 봐요.",
        "유성 굴대가 12시에 있는지 다시 봐요. 유성 기어를 크랭크 핀이 앞을 보고 위(12시)를 향하게 들고 유성 굴대에 끼워 피니언과 맞물려요. 피니언 앞쪽에는 이가 하나(위쪽)만 있고, "
        "유성 기어 앞쪽에는 이 사이가 둘만 열려 있어요. 그 열린 이 사이에 피니언의 이가 들어가야만 끝까지 들어가요. 끝까지 안 들어가고 2~3 mm 떠 있으면 빼서 한 칸 돌려 다시 끼워요. "
        "끝까지 들어가면 큰 막이 고리를 가운데 굴대 끝에 끼워 유성 기어가 빠지지 않게 해요.",
        "연결 막대의 한 눈을 크랭크 핀에, 다른 눈을 안내 막대 핀에 끼우고 두 핀 끝에 얇은 고리를 하나씩 끼워요.",
        f"{SK_HAND} mm 꼬치를 손잡이 기둥 끝 구멍 바닥까지 꽂아요. 손잡이를 천천히 돌려 봐요. 첫 바퀴에는 막대가 {ms['turn1']:.0f} mm 쯤, 다음 바퀴에는 {ms['turn2']:.0f} mm 쯤 오르내려요. "
        "두 바퀴마다 같은 움직임이 되풀이돼요.",
    ]
    GUIDE["ask"] = [
        "손잡이를 한 바퀴씩 돌리며 막대가 가장 높을 때와 가장 낮을 때를 종이에 표시해 보세요. 첫 바퀴와 둘째 바퀴의 오르내림 거리가 어떻게 다른가요?",
        "유성 기어 이 16개, 피니언 이 8개예요. 원판이 몇 바퀴 돌아야 크랭크 핀이 처음과 같은 자리·같은 방향으로 돌아올까요? 이 수로 맞혀 보고 돌려서 확인해 보세요.",
    ]
    GUIDE["simplify"] = [
        "모델의 원판 앞에는 손잡이를 달 수 없어요. 두 바퀴 동안 연결 막대가 원판 앞면의 거의 모든 자리를 지나가서, 원판에 세운 손잡이와 손가락이 연결 막대에 부딪혀요. "
        "그래서 원판 테에 이 31개를 내고, 왼쪽 위에 같은 크기의 손잡이 바퀴(이 31개)를 물려 손잡이를 달았어요. 손잡이 한 바퀴가 원판 한 바퀴예요(돌리는 쪽은 반대).",
        "고정 피니언은 받침의 가운데 굴대 끝과 한 몸으로 뽑았어요. 이 8개짜리 작은 기어라 따로 뽑으면 끼울 구멍을 낼 자리가 없기 때문이에요. 원판 구멍은 피니언보다 커서 피니언 위로 넘겨 끼워요. "
        "피니언 이가 가늘어 부러지지 않게, 이 두께를 유성 기어에서 조금 옮겨 오고 피니언과 유성 기어의 앞뒤 두께를 모델보다 두껍게(18 mm) 했어요.",
        "유성 굴대는 따로 눕혀 뽑아 원판 구멍에 꽂아요. 세워 뽑으면 층과 층 사이가 굽힘에 약한데, 눕혀 뽑으면 층 결이 굴대를 따라가서 막대가 막혔을 때의 큰 힘에도 버텨요. "
        "유성 기어를 한 칸이라도 어긋나게 끼우면 바퀴마다의 오르내림 거리가 달라져서, 앞쪽의 피니언 이 하나와 유성 기어의 열린 이 사이 둘이 열쇠처럼 맞아야만 끝까지 끼워지게 했어요. "
        "원판을 다른 자리에 두고 끼우면 들어갈 수도 있지만 손잡이를 돌리다 걸려요. 그때는 억지로 돌리지 말고 유성 기어를 빼서 다시 끼워요(앞쪽 이는 얇아서 억지로 돌리면 부러질 수 있어요).",
        "모델의 안내 막대는 양 끝이 기둥을 따라 미끄러져요. 여기서는 받침과 한 몸인 안내 홈 둘을 쓰고, 막대 양 끝에 높은 미끄럼 발(높이 42 mm)을 달았어요. "
        "발이 낮으면 연결 막대가 비스듬히 밀 때 막대가 홈 속에서 비틀려 끼어요(서랍이 비뚤게 밀리면 걸리는 것과 같아요). 막대 몸도 모델보다 아래로 6 mm 두껍게 해 휘지 않게 했어요.",
        "모델은 앞뒤로 얇게 겹쳐 있지만, 출력 부품은 두께가 있어 층을 나누었어요. 뒤에서부터 받침판, 원판, 유성 기어, 안내 막대, 연결 막대 차례예요. 안내 막대는 유성 기어와 늘 위아래로 떨어져 있어 같은 층을 써요. "
        "원판 반지름, 편심(15 mm), 크랭크 반지름, 연결 막대 길이, 잇수, 안내 자리는 모델과 같아요.",
    ]
    GUIDE["note"] = ("막대를 손으로 꽉 붙잡은 채 손잡이를 억지로 돌리지 말아요. 크랭크가 막대와 일직선에 가까울 때는 힘이 크게 불어나요. "
                     "이음에 기름이나 윤활제를 바르지 말아요. 미끄러울수록 막대가 막혔을 때 힘이 더 크게 불어나요. 모든 부품이 서포트(받침) 없이 뽑혀요. "
                     "받침·원판·손잡이 바퀴는 판을 바닥에, 유성 기어는 뒷면을 바닥에, 연결 막대·막이 고리는 납작하게, 안내 막대는 뒷면을 바닥에, 유성 굴대는 납작한 면을 바닥에 눕혀 뽑아요. 채움 20% 이상, 벽 3겹 이상. "
                     "굴대 끝과 핀 끝은 꼬치와 같은 굵기라 고리가 꼬치에 끼듯 끼어요. 고리가 안 들어가면 사포로 살짝 다듬고, 헐렁하면 종이테이프를 한 겹 감아요. "
                     f"이음마다 구멍과 핀 사이에 종이 몇 장 두께의 틈이 있어서, 손잡이를 붙잡고 막대를 흔들면 가장 많을 때 {ps['max']:.1f} mm 쯤 움직여요. "
                     f"손잡이를 거꾸로 돌리면 {ps['idle']:.1f}도쯤은 원판이 안 움직여요(기어 이 사이 틈과 굴대 틈 때문이에요).")


_fill_guide()


# ═════════════════ 그림 ═════════════════
Fig = K.Fig
notes = K.notes
COL = {"받침": ("#e2e8f0", "#64748b"), "원판": ("#fbbf77", "#b45309"), "손잡이 바퀴": ("#fde68a", "#a16207"), "유성 기어": ("#93c5fd", "#1d4ed8"),
       "연결 막대": ("#fca5a5", "#b91c1c"), "안내 막대": ("#f9a8d4", "#be185d"), "막이": ("#86efac", "#15803d")}


def _plan_of(layers):
    return unary_union([g for g, z0, z1 in layers])


def _scene2d(f, u):
    d = scene(u)
    f.path(frame_plan(), *COL["받침"], 1.0, 1.0)
    for s_ in (-1, 1):
        f.path(guide_plan(s_), "#cbd5e1", "#475569", 1.0, 1.0)
    f.path(_plan_of(d["원판"][:1]), *COL["원판"], 1.0, 1.0)
    f.path(_plan_of(d["손잡이 바퀴"][:1]), *COL["손잡이 바퀴"], 1.0, 1.0)
    f.path(_plan_of(d["손잡이 바퀴"][-1:]), "#fcd34d", "#92400e", 1.0, 1.0)
    f.path(_plan_of(d["안내 막대"][:1]), *COL["안내 막대"], 1.0, 0.85)
    f.path(_plan_of(d["유성 기어"][:1]), *COL["유성 기어"], 1.0, 0.9)
    f.path(_put(_outline(ZP, MOD), 0.0, O), "#94a3b8", "#334155", 0.9, 1.0)
    f.path(_plan_of(d["가운데 막이 고리"]), *COL["막이"], 1.0, 0.9)
    f.path(_plan_of(d["연결 막대"]), *COL["연결 막대"], 1.0, 0.85)
    q = kin(u)
    for p in (q["pin"], (0.0, q["barY"])):
        f.path(_circ(*p, K.SKEWER_D / 2, 16), "#fde68a", "#92400e", 0.8)
    f.skewer_end(*post_xy(u), name="")
    return q


def draw():
    out = []
    ms = motion_stats()
    f = Fig(1300, 960)
    f.text(20, 28, f"{NO:03d} 변하는 이송 거리 장치 조립 — 받침 걸이 꼬치 {', '.join(MOUNTS)}", "h", "start", px=True)
    s = 2.6
    f.at(40 + 118 * s, 60 + 175 * s, s)
    f.board(cols=("A", "U"), rows=(1, 15))
    q = _scene2d(f, U_A)
    for n in MOUNTS:
        f.skewer_end(*K.hole(n), name=n)
    f.label(O[0] + 24, O[1] + 18, 70, 150, "원판(테에 이 31개)", "start")
    f.label(H[0] - 20, H[1] - 20, -98, 92, "손잡이 바퀴(이 31개)", "start")
    f.label(*post_xy(U_A), -98, 104, "손잡이", "start")
    f.label(q["S"][0] + 8, q["S"][1] + 6, 60, 135, "유성 기어(이 16개)", "start")
    f.label(O[0] + 3, O[1] - 3, 55, 78, "고정 피니언(이 8개, 받침과 한 몸)", "start")
    f.label((q["pin"][0]) / 2 - 2, (q["pin"][1] + q["barY"]) / 2, 50, 95, "연결 막대", "start")
    f.label(20, q["barY"] - 8, 55, 52, "안내 막대", "start")
    f.label(GUIDE_X + 3, 22, 55, 30, "안내 홈(받침과 한 몸)", "start")
    f.arc_arrow(H[0], H[1], 30, 200, 140)
    # 오른쪽: 열쇠 층(조립 자세)
    f.at(1060, 300, 5.0)
    Sa = kin(U_A)["S"]
    th = planet_ang(U_A)
    gp = pinion_key()
    gs = _put(planet_key(50.0), th, (Sa[0] - O[0], Sa[1] - O[1]))
    f.printed(gs.difference(_circ(Sa[0] - O[0], Sa[1] - O[1], STUD_D / 2 + PLAY)), 1.0, "hp", 1.0)
    f.path(_put(planet_key(50.0).difference(_outline(ZS, MOD)), th, (Sa[0] - O[0], Sa[1] - O[1])), "#1e3a8a", "#1e3a8a", 0.8)
    f.printed(gp, 1.0, "hp2", 1.0)
    f.path(_outline(ZP, MOD).difference(gp), "#ffffff", "#dc2626", 1.2)
    px, py = crank_xy()
    f.path(_put(_circ(px, py, CPIN_D / 2, 24), th, (Sa[0] - O[0], Sa[1] - O[1])), "#fde68a", "#92400e", 1.0)
    f.text(1060, 160, "유성 기어와 피니언의 앞쪽(열쇠 층)을 크게 — 조립 자세", "t", "middle", px=True)
    f.text(1060, 400, "피니언 앞쪽에 하나 남은 이가 유성 기어의 열린 이 사이에 들어가야", "s", "middle", px=True)
    f.text(1060, 417, "끝까지 끼워져요(진한 파랑 = 막힌 이 사이, 빨간 테 = 빠진 이). 유성 굴대는 12시, 크랭크 핀도 위.", "s", "middle", px=True)
    # 막대 높이 곡선(원판 2 바퀴)
    gx0, gy0, gw, gh = 70, 590, 1180, 190
    f.at(0, 0, 1.0)
    by = ms["by"]
    lo, hi = ms["lo"] - 2, ms["hi"] + 2
    f.raw(f'<rect x="{gx0}" y="{gy0}" width="{gw}" height="{gh}" fill="#f8fafc" stroke="#94a3b8"/>')
    for k in range(0, PERIOD * 4 + 1):
        X = gx0 + gw * k / (PERIOD * 4)
        f.raw(f'<line x1="{X:.1f}" y1="{gy0}" x2="{X:.1f}" y2="{gy0 + gh}" stroke="{"#94a3b8" if k % 4 == 0 else "#e2e8f0"}"/>')
        f.text(X, gy0 + gh + 15, f"{k / 4:g}", "s", "middle", px=True)
    for v in (ms["lo"], ms["hi"]):
        Y = gy0 + gh - gh * (v - lo) / (hi - lo)
        f.raw(f'<line x1="{gx0}" y1="{Y:.1f}" x2="{gx0 + gw}" y2="{Y:.1f}" stroke="#cbd5e1" stroke-dasharray="4 3"/>')
    pts_ = " ".join(f"{gx0 + gw * k / N_TAB:.1f},{gy0 + gh - gh * (v - lo) / (hi - lo):.1f}" for k, v in enumerate(by))
    f.raw(f'<polyline points="{pts_}" fill="none" stroke="#be185d" stroke-width="1.6"/>')
    for t_, (a, b) in enumerate(((0, 360), (360, 720))):
        seg = by[a:b + 1]
        X = gx0 + gw * (a + 180) / N_TAB
        f.text(X, gy0 + gh + 50, f"{t_ + 1}번째 바퀴: {seg.max() - seg.min():.1f} mm 오르내림", "t", "middle", px=True)
    f.text(gx0 + gw / 2, gy0 + gh + 32, "손잡이(원판)를 돌린 바퀴 수 — 2 바퀴마다 같은 모양", "s", "middle", px=True)
    f.text(gx0, gy0 - 8, f"안내 막대 높이(핀 가운데, 뒤판 아래 끝에서): 가장 높을 때 {ms['hi']:.0f} mm, 가장 낮을 때 {ms['lo']:.0f} mm — 부품 입체를 재어 얻은 치수로 그렸어요", "t", "start", px=True)
    y = notes(f, 870, [
        "색: 회색 = 받침과 안내 홈, 주황 = 원판, 노랑 = 손잡이 바퀴(진한 노랑은 손잡이 기둥), 파랑 = 유성 기어, 초록 = 막이 고리, 빨강 = 연결 막대, 분홍 = 안내 막대. 노란 점은 부품과 한 몸인 핀이에요.",
        f"한 바퀴에 오르내리는 거리는 첫 바퀴 {ms['turn1']:.1f} mm, 둘째 바퀴 {ms['turn2']:.1f} mm 예요(모델 식으로 셈한 값과 같아요). 어느 자리에서 세기 시작해도 한 바퀴는 {ms['wmin']:.0f}~{ms['wmax']:.0f} mm 사이예요.",
    ])
    f.h = y + 10
    out.append(f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 변하는 이송 거리 장치 조립 그림"))

    # ── 부품 그림 ──
    f = Fig(1300, 720)
    f.text(20, 30, f"{NO:03d} 변하는 이송 거리 장치 — 출력 부품 {len(PARTS)}개 (앞에서 본 모양)", "h", "start", px=True)
    s1 = 2.3
    f.at(40 + 100 * s1, 50 + 160 * s1, s1)
    f.printed(frame_plan(), 1.0, "hp", 1.0)
    for s_ in (-1, 1):
        f.printed(guide_plan(s_), 1.0, "hp2", 1.0)
    f.printed(_put(_outline(ZP, MOD), 0.0, O), 1.0, "hp2", 1.0)
    f.path(_circ(*H, HSH_D / 2), "#ffffff", "#334155", 0.9)
    f.text(0, 4, "받침(가운데 굴대 + 피니언, 손잡이 바퀴 굴대, 안내 홈 둘)", "t")
    f.dimension(O[0], O[1] - 30, H[0], H[1] - 30 + (H[1] - O[1]) * 0, f"{CD_H:g}", off=(0, 0))
    sg = 2.3
    f.at(620, 175, sg)
    f.printed(disk_plan(), 1.0, "hp", 1.0)
    f.path(axle_sec(AX_FIT), "#ffffff", "#334155", 0.9)
    f.text(0, -38, "원판(이 31개, 굴대 구멍)", "t")
    f.dimension(0, 0, 0, -ECC, f"{ECC:g}", off=(10, 0))
    f.at(800, 175, sg)
    f.printed(hwheel_plan(), 1.0, "hp", 1.0)
    f.printed(hwheel_layers()[-1][0], 1.0, "hp2", 1.0)
    f.text(0, -38, "손잡이 바퀴(이 31개 + 기둥)", "t")
    f.at(990, 175, 4.0)
    f.printed(_outline(ZS, MOD).difference(_circ(0, 0, STUD_D / 2 + PLAY)), 1.0, "hp", 1.0)
    f.path(planet_key(50.0).difference(_outline(ZS, MOD)), "#1e3a8a", "#1e3a8a", 0.8)
    f.path(_circ(*crank_xy(), CPIN_D / 2, 24), "#fde68a", "#92400e", 1.0)
    f.text(0, -15, "유성 기어(이 16개 + 크랭크 핀)", "t")
    f.at(1170, 175, 4.0)
    f.printed(_wash2d(), 1.0, "hp", 1.0)
    f.text(0, -10, "막이 고리", "t")
    f.at(1200, 450, 3.0)
    f.printed(box(-(Z_STUD - AX_Z0) / 2, -STUD_D / 2, (Z_STUD - AX_Z0) / 2, STUD_D / 2 - AX_FLAT), 1.0, "hp", 1.0)
    f.text(0, -12, "유성 굴대(옆모습)", "t")
    f.text(0, 16, f"지름 {STUD_D:g}, 길이 {Z_STUD - AX_Z0:g}, 납작한 면 아래", "s")
    f.at(560, 470, 2.4)
    f.printed(affinity.rotate(rod_plan(), 90, origin=(0, 0)), 1.0, "hp", 1.0)
    f.text(L_ROD / 2, 10, f"연결 막대(눈 사이 {L_ROD:g})", "s")
    f.at(980, 470, 2.4)
    f.printed(bar_plan(), 1.0, "hp", 1.0)
    f.path(_circ(0, 0, PIN_D / 2, 24), "#fde68a", "#92400e", 1.0)
    f.text(0, SHOE_HB + 6, f"안내 막대(발 높이 {2 * SHOE_HB:g}, 끝 모따기 45도)", "s")
    f.text(450, 330, f"진한 파랑 = 유성 기어 앞쪽 {Z_G[1] - KEY_Z0:g} mm 의 막힌 이 사이(열린 곳은 둘). 피니언 앞쪽 {Z_G[1] - KEY_Z0:g} mm 에는 이가 하나만 있어요(열쇠).", "s", "start", px=True)
    y0 = 600
    f.text(20, y0, "꼬치 자르기 (지름 5 mm 대나무 꼬치)", "t", "start", px=True)
    y = notes(f, y0 + 18, [
        f"{SK_MOUNT[0]} mm {len(MOUNTS)}개: 받침 걸이 {', '.join(MOUNTS)}.   {SK_HAND} mm 1개: 손잡이.   멈춤 고리: 얇은 것(2 mm) {RINGS[2]}개(크랭크 핀, 막대 핀, 손잡이 바퀴 굴대).   노란 동그라미 = 부품과 한 몸인 핀.",
    ])
    f.h = y + 10
    out.append(f.save(f"{NO:03d}-parts.svg", f"{NO:03d} 변하는 이송 거리 장치 부품 그림"))
    out.append(draw_steps())
    return out


def draw_steps():
    u = U_A
    d = scene(u)
    q = kin(u)
    P = lambda nm, n=None: _plan_of(d[nm][:n] if n else d[nm])   # noqa: E731
    ring = lambda x, y: _ann(x, y, K.RING_OD / 2, K.RING_D / 2)   # noqa: E731
    fr = P("받침")
    dk, hw, pl, rd = P("원판", 1), P("손잡이 바퀴"), P("유성 기어", 1), P("연결 막대")
    bar_e = affinity.translate(P("안내 막대", 1), 0, BAR_ENTRY - q["barY"])
    bar = P("안내 막대", 1)
    wash = P("가운데 막이 고리")
    sk = list(MOUNTS)
    base = [("뒤판", K.BOARD_T, "board")]
    stt = "꼬치 옆모습(왼쪽이 뒤판, 오른쪽이 앞)"
    steps = [
        dict(cap=f"꼬치를 잘라 {SK_MOUNT[0]} mm {len(MOUNTS)}개를 {', '.join(MOUNTS)} 에 꼭 끼워요.", sk=sk, stack=base + [(f"앞 {SK_MOUNT[2]:g}", SK_MOUNT[2], "gap")], stack_title=stt),
        dict(cap="받침을 다섯 꼬치에 맞추어 뒤판에 붙여요.", new=[fr], sk_old=sk),
        dict(cap="유성 굴대를 원판 구멍에 꽂고, 원판을 피니언 위로 넘겨 가운데 굴대에 끼워요. 유성 굴대가 위로.", new=[dk], old=[fr], sk_old=sk),
        dict(cap="손잡이 바퀴를 끼워 원판과 물리고 고리로 막아요.", new=[hw, ring(*H)], old=[fr, dk], sk_old=sk,
             stack=base + [("받침판", Z_PL[1], "old"), ("", Z_D[0] - Z_PL[1], "gap"), ("바퀴", Z_HHUB - Z_D[0], "new"), ("", Z_HRING[0] - Z_HHUB, "gap"), ("고리2", 2, "ring")], stack_title=stt),
        dict(cap="안내 막대를 턱 위 창에 넣고 아래로 밀어 내려요.", new=[bar_e], old=[fr, dk, hw], sk_old=sk,
             arrows=[(BAR_HALF + 6, BAR_ENTRY, BAR_HALF + 6, q["barY"])]),
        dict(cap="유성 기어를 열쇠가 맞는 자리에 끼우고 막이 고리로 막아요.", new=[pl, wash], old=[fr, dk, hw, bar], sk_old=sk),
        dict(cap="연결 막대를 두 핀에 끼우고 고리 둘로 막아요.", new=[rd, ring(*q["pin"]), ring(0.0, q["barY"])], old=[fr, dk, hw, bar, pl, wash], sk_old=sk),
        dict(cap=f"{SK_HAND} mm 손잡이 꼬치를 꽂고 돌려 바퀴마다 다른 오르내림을 봐요.", new=[_circ(*post_xy(u), 3.2)], old=[fr, dk, hw, bar, pl, wash, rd], sk_old=sk,
             spin=[(H[0], H[1], 30.0, 200, 140)], arrows=[(14, q["barY"] - 10, 14, q["barY"] - 30)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 변하는 이송 거리 장치 — 만드는 순서(앞에서 본 모양)", steps,
                        cols=("A", "U"), rows=(1, 15), turn=0, per_row=4, pw=330,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 꼬치(파란 글자 = 구멍 이름)."])


# ═════════════════ 입체 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d_text():
    g = GUIDE["steps"]
    return [dict(text=t) for t in ["무대를 똑바로 세워요. " + g[0]] + g[1:]]


def steps3d():
    sol = dict(static_solids())
    sol.update(moving_solids(U_A))
    g = GUIDE["steps"]
    pr = lambda f, k: dict(kind="print", file=f, solid=sol[k])   # noqa: E731
    rg = lambda k: dict(kind="ring", t=2, solid=sol[k])          # noqa: E731
    return dict(
        turn=0,
        view=dict(az=-24, el=18, zoom=1.15),
        steps=[
            dict(text="무대를 똑바로 세워요. " + g[0], add=[dict(kind="skewer", len=SK_MOUNT[0], at=n, solid=sol[f"걸이 꼬치 {n}"]) for n in MOUNTS]),
            dict(text=g[1], add=[pr("142-frame.stl", "받침")]),
            dict(text=g[2], add=[dict(kind="print", file="142-axle.stl", solid=to_solid(_tr(axle_layers(), math.degrees(U_A), *O))),
                                 dict(kind="print", file="142-disk.stl", solid=to_solid(_tr(disk_print_layers(), math.degrees(U_A), *O)))]),
            dict(text=g[3], add=[pr("142-wheel.stl", "손잡이 바퀴"), rg("손잡이 굴대 고리")]),
            dict(text=g[4], add=[pr("142-bar.stl", "안내 막대")]),
            dict(text=g[5], add=[pr("142-planet.stl", "유성 기어"), pr("142-cap.stl", "가운데 막이 고리")]),
            dict(text=g[6], add=[pr("142-rod.stl", "연결 막대"), rg("크랭크 핀 고리"), rg("막대 핀 고리")]),
            dict(text=g[7], add=[dict(kind="skewer", len=SK_HAND, at="손잡이", solid=sol["손잡이 꼬치"])]),
        ])
