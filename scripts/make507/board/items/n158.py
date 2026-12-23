# 158 발판과 원판 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m158.ts, 키트 src/mm507/kit/k158.ts(K158·treadle158), 설계표 docs/mm507-sheets/158.md.
# 원문: 발판의 왕복 곡선 운동이 원판에 원운동을 줘요. 원판 대신 크랭크를 써도 돼요.
#
# 원본(모델 × 50 mm) 크기 그대로: 원판 반지름 40, 크랭크 33, 연결봉 47.25, 발판 받침 핀에서 봉 핀까지 86.75(막대 가운데 줄에서 4.5 아래), 발판 길이 124,
#   두 축 사이 (50, 62.5). 발판은 -3.0~45.7도 흔들려요. 자리만 통째로 22.5 mm 올렸어요(원판 축이 구멍 K10 에 오고, 내려온 발판과 바닥판 사이에 손가락이 끼지 않게).
# 부품 여섯 개: 받침(종 모양 받침대 + 받침판 + 발판 기둥 + 가림턱 한 몸) · 원판(크랭크 기둥·핀 한 몸, 앞면 주머니에 동전) · 발판 · 연결봉 · 큰 빗장판 · 작은 누름판.
#   · 원본처럼 발판이 원판을 돌려요. 맨 위·맨 아래(죽은 점)는 원판이 돌던 기세로 넘어야 하므로 100원 동전 10개로 원판을 무겁게 했어요.
#   · 크랭크 핀 속 꼬치는 덤 손잡이(돌리기 시작할 때·죽은 점에 섰을 때). 발판 끝 꼬치가 미는 손잡이.
#   · 앞으로 안 빠지는 것은 모두 모양으로: 원판은 큰 빗장판(받침 관 끝 비탈 홈에 옆에서 밀어 넣고 원판 축 꼬치로 잠금, 동전도 덮음), 발판은 기둥을 가로지르는 꼬치,
#     연결봉 아래는 돌려 거는 귀. 연결봉 위의 작은 누름판만 꼬치 끼움이고, 손잡이를 당기는 힘은 거기로 가지 않아요.
#   · 손가락 끼임(점마다 잼) 때문에: 연결봉은 넓은 판, 발판 뿌리는 위아래로 넓힘, 받침에 가림턱(원판 오른쪽 아래 테 밑을 막아 손가락이 못 들어감), 받침판은 낮게.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0).
# 앞뒤(z) 쌓기(원본과 같은 차례: 받침대, 원판, 발판, 연결봉): 받침 0~2.4(원판 밖은 0~6, 가림턱 0~15) · 원판 2.8~10.4 · 큰 빗장판 10.65~16.9 · 발판 19.2~24.2 · 연결봉 25~28.6 · 작은 누름판 29~31.4
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 158
NAME = "발판과 원판"
MODEL = "m158"
DEG = math.pi / 180

# ═════════════════ 원본 값(모델 × 50) ═════════════════
U = K.UNIT
R_D, CR, ROD = 0.8 * U, 0.66 * U, 0.945 * U              # 40, 33, 47.25
LA, LE, BAR = 1.735 * U, 0.09 * U, 2.48 * U              # 86.75, 4.5, 124
D_OQ = (1.0 * U, -1.25 * U)                              # (50, -62.5)
LB_ = math.hypot(LA, LE)                                 # 발판 축 ~ 봉 핀 86.87
B_E = math.atan2(LE, LA)
H_O = "K10"
O = K.hole(H_O)                                          # (0, 110)
Q = (O[0] + D_OQ[0], O[1] + D_OQ[1])                     # (50, 47.5)
H_ANCHOR = ("I1", "P2", "S3")                            # 받침을 뒤판에 붙잡는 짧은 꼬치
HX = 118.0                                               # 발판 손잡이 꼬치 자리(발판 축에서)

# ═════════════════ 앞뒤(z) ═════════════════
Z_B, Z_T = 2.4, 6.0                     # 받침: 원판 뒤, 그 밖
D0, D1 = 2.8, 10.4                      # 원판
POCK = 3.9                              # 동전 주머니 깊이(동전 두 장 3.5)
CAP_T, CAP_R = 4.6, 23.5                # 큰 빗장판(원판 축, 동전도 덮음): 가운데 혀 두께, 반지름
CAPA_R, CAPA_T = 10.0, 2.4              # 작은 누름판(크랭크 핀)
SLOT0, SLOT1, HEAD_TOP = 10.6, 15.2, 16.9   # 받침 관 끝 빗장 홈: 바닥, 비탈이 시작하는 높이, 관 끝(= 빗장판 윗면)
ZC_O = 10.65                            # 빗장판 아랫면
B0, B1 = 19.2, 24.2                     # 발판
R0, R1 = 25.0, 28.6                     # 연결봉
SH_A = 24.4                             # 크랭크 기둥 어깨
A_TOP = 29.0                            # 크랭크 핀 윗끝 = 작은 누름판 아랫면
HUB_T = 37.2                            # 발판 허브 윗면
Q_SH = 18.9                             # 발판 기둥 어깨
QS_Z = 40.0                             # 발판 기둥을 가로지르는 꼬치의 가운데 높이(허브 앞 0.2)
Q_TOP = 46.0                            # 발판 기둥 윗끝(가로 구멍 천장 위로 살 2 넘게)
HB0 = 5.0                               # 크랭크 핀 속 꼬치 구멍 바닥
HT_TOP = 27.7                           # 발판 끝 손잡이 돋을 윗면
SK_BACK = -8.0

# ═════════════════ 치수 ═════════════════
TUBE_R, PIN_A, PIN_T, POST_Q = 8.2, 5.0, 4.0, 6.0
TONG_HW, SLOT_HW = 4.9, 5.05            # 빗장판 혀 반폭, 관 끝 홈 반폭
LANE_HW, LANE_X = TUBE_R + 0.5, -7.8     # 빗장판에서 관의 두 뿔이 지나가는 길(반폭, 왼쪽 끝)
CLR, CLR_Q = 0.15, 0.15                 # 도는 구멍 한쪽 틈
BOSS_A = 7.0
BAR_W, ROD_W = 12.0, 22.0
BAR_DEEP, BAR_HIGH = 11.0, 11.0         # 발판 축 쪽 아랫변·윗변(가운데 줄에서): 손잡이를 앞으로 당겨도 안 부러지게 뿌리를 넓힘
HUB_Q, PED_Q, PAD_Q = 10.0, 9.0, 13.0
LUG_T, HT_R = 7.2, 6.0
EYE_A = 13.0                            # 연결봉을 넓은 판으로: 크랭크 핀 쪽 끝에서 발판과 오므라들 때 손가락을 누르는 힘이 작아지게
GUARD_T = 15.5                          # 연결봉 아래 눈을 둥글게 키운 반지름: 발판과 연결봉 사이 가위 틈 안쪽에 손가락이 못 들어가게
BELL_R, BELL_W = 26.0, 22.0             # 종 모양 받침대 머리 반지름(원판 뒤에 숨음), 허리 반폭(원본 12.5보다 넓게 — 원판 뒤 얇은 판이 버티게)
STRIP = 10.0                            # 받침판 높이(발판이 내려와도 손가락이 안 끼게 낮게)
GUARD = (41.0, 59.0, -88.0, -58.0)      # 가림턱(원판 축에서 안·밖 반지름, 각): 원판 테 밑과 발판 사이로 손가락이 못 들어가게
Z_GD = 15.0                             # 가림턱 앞면
CONE = 50.0
EAR_OUT, EAR_W, KEY_ALLOW = 1.6, 5.0, 0.35
COIN_D, COIN_T, COIN_G = 24.0, 1.75, 5.42
CO_R, CO_HR, CO_STEP = 25.7, 12.25, 62.6
N_POCK, N_STACK = 5, 2
N_COIN = N_POCK * N_STACK

SK_O, SK_AN, SK_Q, SK_HT, SK_HA = 25, 15, 20, 40, 55
TIP = 60.0
HAND = 10.0
MUS = (0.2, 0.3, 0.5)
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
PEG_LIM = 15.0 / 1.1
LOCK_NEED = 0.77 * 1.1
SIDE_NEED = 0.77                        # 손가락 하나로 옆으로만 밀 때(n157 과 같음)
FING_D, FING_L, FING_GAP = 16.0, 15.0, 13.2
PINCH_LIM = 140.0 / 4 / 1.1
RHO, FILL = 1.24e-3, 0.5
G_ = 9.81e-3
TOL_V = 0.01

SKEWERS = [
    dict(len=SK_HA, count=1, use="원판 손잡이(크랭크 핀 속 구멍 끝까지)", at=[]),
    dict(len=SK_HT, count=1, use="발판 손잡이(발판 끝 구멍, 뒤끝이 발판 뒷면과 나란하게)", at=[]),
    dict(len=SK_O, count=1, use="원판 축(큰 빗장판과 받침 관 속을 지나 뒤판에)", at=[H_O]),
    dict(len=SK_Q, count=1, use="발판 빗장(발판 기둥을 옆으로 가로질러)", at=[]),
    dict(len=SK_AN, count=len(H_ANCHOR), use="받침 붙잡기(받침을 지나 뒤판에)", at=list(H_ANCHOR)),
]
RINGS = {2: 0, 4: 0}
BUY = [("100원 동전(집에 있는 것, 원판을 무겁게)", f"{N_COIN}개")]


# ═════════════════ 기구(정확한 닫힌 식 — 원본 treadle158 과 같은 해) ═════════════════
def kin(phi, off=None):
    """원판 각 phi(라디안, 반시계). off = {마디: (dx, dy)} 놀음. A 크랭크 핀, T 봉 핀, tilt 발판 왼끝이 올라간 각"""
    g = (lambda k: off.get(k, (0.0, 0.0))) if off else (lambda k: (0.0, 0.0))
    ox, oy = O[0] + g("O")[0], O[1] + g("O")[1]
    ax, ay = ox + CR * math.cos(phi), oy + CR * math.sin(phi)
    rx, ry = ax + g("A")[0] + g("T")[0], ay + g("A")[1] + g("T")[1]
    qx, qy = Q[0] + g("Q")[0], Q[1] + g("Q")[1]
    dx, dy = qx - rx, qy - ry
    d = math.hypot(dx, dy)
    a = (ROD * ROD - LB_ * LB_ + d * d) / (2 * d)
    h = math.sqrt(max(0.0, ROD * ROD - a * a))
    tx, ty = rx + a * dx / d + h * dy / d, ry + a * dy / d - h * dx / d
    tilt = math.pi - (math.atan2(ty - qy, tx - qx) % (2 * math.pi) - B_E)
    return dict(phi=phi, O=(ox, oy), A=(ax, ay), T=(tx, ty), Q=(qx, qy), tilt=tilt, rod=math.atan2(ty - ry, tx - rx),
                gam=math.acos(max(-1.0, min(1.0, (ROD * ROD + LB_ * LB_ - d * d) / (2 * ROD * LB_)))),
                H=(qx - HX * math.cos(tilt), qy + HX * math.sin(tilt)))


@lru_cache(None)
def sweep(n=720):
    return tuple(kin(2 * math.pi * i / n) for i in range(n))


def _wrap(a):
    return (a + math.pi) % (2 * math.pi) - math.pi


@lru_cache(None)
def rates(i, n=720):
    """원판이 1 rad/s(반시계)로 돌 때 연결봉·발판의 각속도(반시계 +)와 발판이 오르는 각속도"""
    p, e = 2 * math.pi * i / n, 1e-5
    a, b = kin(p - e), kin(p + e)
    return _wrap(b["rod"] - a["rod"]) / (2 * e), -(b["tilt"] - a["tilt"]) / (2 * e)


@lru_cache(None)
def dead_points():
    """발판이 맨 위·맨 아래인 원판 각(도)"""
    s = sweep()
    ts = [t["tilt"] for t in s]
    return ts.index(max(ts)) / 2, ts.index(min(ts)) / 2


TILT_LO, TILT_HI = min(t["tilt"] for t in sweep()) / DEG, max(t["tilt"] for t in sweep()) / DEG


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n // 4)


def polar(r, deg, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(deg * DEG), c[1] + r * math.sin(deg * DEG))


def _cyl(r, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _cone(r0, r1, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r0, r1, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return _cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


def _place(m, deg, x, y):
    return m.rotate((0.0, 0.0, deg)).translate((x, y, 0.0))


def _bb_hit(a, b, gap=0.0):
    A, B = a.bounding_box(), b.bounding_box()
    return all(A[i] - gap <= B[i + 3] and B[i] - gap <= A[i + 3] for i in range(3))


def hit(a, b):
    return max(0.0, float((a ^ b).volume())) if _bb_hit(a, b) else 0.0


def _tilt(m, c, ax_deg, th):
    return m.translate((-c[0], -c[1], -c[2])).rotate((0, 0, -ax_deg)).rotate((th, 0, 0)).rotate((0, 0, ax_deg)).translate(tuple(c))


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def bell_plan(cx, y_top, y_bot, r_top, waist, foot, flare_h):
    """종 모양 받침대 윤곽(GLM 이 짠 함수를 줄임): 위는 원, 아래로 갈수록 넓어지는 발"""
    n = max(1, int(math.ceil(y_top - y_bot)))
    ys = [y_bot + (y_top - y_bot) * i / n for i in range(n + 1)]
    hw = [waist if y >= y_bot + flare_h else waist + (foot - waist) * (1.0 - (y - y_bot) / flare_h) ** 2 for y in ys]
    pts = [(cx - h, y) for y, h in zip(ys, hw)] + [(cx + h, y) for y, h in zip(ys[::-1], hw[::-1])]
    return unary_union([Polygon(pts), circ(r_top, (cx, y_top))])


# ═════════════════ 돌려 거는 귀(n145 방식) ═════════════════
def ear_top(z0):
    return z0 + EAR_OUT * math.tan(CONE * DEG) + 1.0


def ear(r_pin, ang, z0, x=0.0, y=0.0):
    """핀 끝에서 ang 방향으로 EAR_OUT 나온 혀. 밑면은 50도 비탈(서포트 없이 뽑힘)"""
    top, tn = ear_top(z0), math.tan(CONE * DEG)
    zb = z0 - 0.5 * tn
    cone = _cone(r_pin - 0.5, r_pin - 0.5 + (top - zb) / tn, zb, top, 0, 0, 96)
    tab = mf.Manifold.cube((r_pin + EAR_OUT, EAR_W, top - z0 + 2.0)).translate((0.0, -EAR_W / 2, z0 - 1.0))
    return (tab ^ cone).rotate((0.0, 0.0, ang)).translate((x, y, 0.0))


def key_hole(r_pin, ang, c=(0.0, 0.0)):
    g = box(0.0, -(EAR_W / 2 + KEY_ALLOW), r_pin + EAR_OUT + KEY_ALLOW, EAR_W / 2 + KEY_ALLOW)
    return affinity.translate(unary_union([circ(r_pin + CLR), affinity.rotate(g, ang, origin=(0, 0))]), *c)


Z_EAR = R1 + 0.5
T_NOTCH = 180.0                         # 연결봉 아래 눈 열쇠 홈(연결봉에서, 크랭크 쪽)
# 귀 방향(발판 위에서): 연결봉이 일하는 각들의 한가운데에서 꼭 반대쪽
_REL = [math.degrees(t["rod"]) + T_NOTCH - (180.0 - t["tilt"] / DEG) for t in sweep()]
_REL = [_REL[0] + math.degrees(_wrap((r - _REL[0]) * DEG)) for r in _REL]
T_REL = (min(_REL), max(_REL))          # 일하는 동안 열쇠 홈 방향(발판에서 잰 각)
T_KEY = (sum(T_REL) / 2 + 180.0) % 360.0


# ═════════════════ 입체(부품마다 자기 원점) ═════════════════
def pocket_angles():
    return [180.0 + CO_STEP * (k - (N_POCK - 1) / 2) for k in range(N_POCK)]


@lru_cache(None)
def disk_local():
    """원판: 원점 = 축, 크랭크 핀이 +x. 앞면에 동전 주머니, 크랭크 기둥(어깨)·핀, 핀 속에 손잡이 꼬치 구멍"""
    m = _cyl(R_D, D0, D1, 0, 0, 192) + _cyl(BOSS_A, D1 - 0.01, SH_A, CR, 0.0) + _cyl(PIN_A, SH_A - 0.01, A_TOP, CR, 0.0)
    m = m - _cyl(TUBE_R + CLR, D0 - 1, D1 + 1, 0, 0, 96) - _cyl(K.FIT_D / 2, HB0, A_TOP + 1, CR, 0.0, 32)
    for a in pocket_angles():
        m = m - _cyl(CO_HR, D1 - POCK, D1 + 1, *polar(CO_R, a), 96)
    return m


def coins_local():
    return [_cyl(COIN_D / 2, D1 - POCK + (COIN_T + 0.02) * j + 0.02, D1 - POCK + (COIN_T + 0.02) * (j + 1), *polar(CO_R, a), 64)
            for a in pocket_angles() for j in range(N_STACK)]


def bar_plan():
    """발판: 원점 = 발판 축, 왼끝이 +x(조립 때 반 바퀴 돌려 놓음), 봉 핀 귀는 +y 쪽(조립하면 아래). 뿌리는 아래(BAR_DEEP)·위(BAR_HIGH)로 넓힘"""
    lug = unary_union([circ(LUG_T, (LA, LE)), K.stadium((LA - 9.0, 0), (LA + 9.0, 0), BAR_W)]).convex_hull
    low = Polygon([(-5.0, -BAR_W / 2), (BAR - HT_R, -BAR_W / 2), (BAR - HT_R, BAR_W / 2), (60.0, BAR_W / 2), (-5.0, BAR_DEEP + 0.9)]).buffer(-5.0).buffer(5.0)
    up = Polygon([(-6.0, -BAR_HIGH), (26.0, -BAR_HIGH), (52.0, -BAR_W / 2), (52.0, 0.0), (-6.0, 0.0)])
    return unary_union([low, up, K.stadium((60.0, 0), (HX, 0), BAR_W), circ(HUB_Q), lug.intersection(box(LA - 14, -BAR_W / 2, LA + 14, 20))]).buffer(-3.0).buffer(3.0)


@lru_cache(None)
def bar_local():
    m = K.prism(bar_plan(), B0, B1) + _cyl(HUB_Q - 0.05, B1 - 0.01, HUB_T, 0, 0, 96) + _cyl(HT_R - 0.05, B1 - 0.01, HT_TOP, HX, 0.0)
    m = m - _cyl(POST_Q + CLR_Q, B0 - 1, HUB_T + 1, 0, 0, 96) - _cyl(K.FIT_D / 2, B0 - 1, HT_TOP + 1, HX, 0.0, 32)
    return m + _cyl(PIN_T, B1 - 0.01, ear_top(Z_EAR), LA, LE) + ear(PIN_T, T_KEY, Z_EAR, LA, LE)


@lru_cache(None)
def rod_local():
    """연결봉: 원점 = 크랭크 쪽 눈, 발판 쪽 눈(열쇠 홈)이 +x"""
    g = unary_union([K.stadium((0, 0), (ROD, 0), ROD_W), circ(EYE_A), circ(GUARD_T, (ROD, 0.0))])
    return K.prism(g.difference(circ(PIN_A + CLR)).difference(key_hole(PIN_T, T_NOTCH, (ROD, 0.0))), R0, R1)


@lru_cache(None)
def cap_plans():
    """큰 빗장판의 (몸통, 혀): 몸통은 왼쪽이 이어진 갈퀴 모양이고, 두 길로 받침 관의 두 뿔이 지나감"""
    disc = circ(CAP_R, n=128)
    return disc.difference(box(LANE_X, -LANE_HW, CAP_R + 1, LANE_HW)), disc.intersection(box(LANE_X - 1.0, -TONG_HW, CAP_R + 1, TONG_HW))


@lru_cache(None)
def cap_local():
    """큰 빗장판: 원판과 동전을 앞에서 덮는 판. 가운데 혀가 받침 관 끝의 비탈 홈에 왼쪽에서 들어가고, 혀 구멍을 원판 축 꼬치가 지나 잠금"""
    body, tong = cap_plans()
    return K.prism(body, 0.0, HEAD_TOP - ZC_O) + K.prism(tong, 0.0, CAP_T) - _cyl(K.FIT_D / 2, -1, CAP_T + 1, 0, 0, 32)


@lru_cache(None)
def capa_local():
    """작은 누름판(크랭크 핀. 손가락 자리를 비우려고 목이 없음)"""
    return _cyl(CAPA_R, 0.0, CAPA_T, 0, 0, 96) - _cyl(K.FIT_D / 2, -1, CAPA_T + 1, 0, 0, 32)


Y_BOT = K.BASE_TOP + 0.6                # 받침 아랫면(바닥판 위 0.6 — 종이 여섯 장)
Y_THICK = O[1] - R_D - 2.0              # 이 아래는 원판 밖이라 두껍게


def slot_solid():
    """받침 관 끝을 가로(x)로 지나는 빗장 홈: 곧게 올라가다 50도 비탈로 좁아져 빗장판 혀가 앞으로 못 나옴"""
    dy = (HEAD_TOP + 1.0 - SLOT1) / math.tan(CONE * DEG)
    g = Polygon([(-SLOT_HW, SLOT0), (SLOT_HW, SLOT0), (SLOT_HW, SLOT1), (SLOT_HW - dy, HEAD_TOP + 1.0), (-SLOT_HW + dy, HEAD_TOP + 1.0), (-SLOT_HW, SLOT1)])
    return K.prism(g, -15.0, 15.0).rotate((90.0, 0.0, 90.0))


BAR_UP = SLOT1 + (SLOT_HW - TONG_HW) * math.tan(CONE * DEG) - (ZC_O + CAP_T)     # 빗장판이 앞으로 밀려 비탈에 걸릴 때까지
DISC_FWD = ZC_O + BAR_UP - D1                                                    # 원판이 앞으로 노는 거리


def cross_hole():
    """발판 기둥을 가로(x)로 지나는 꼬치 구멍: 천장을 45도 지붕 모양으로 해서 서포트 없이 뽑힘"""
    r = K.FIT_D / 2
    g = unary_union([circ(r, (0.0, QS_Z), 64), Polygon([(-r * math.sqrt(0.5), QS_Z + r * math.sqrt(0.5)), (r * math.sqrt(0.5), QS_Z + r * math.sqrt(0.5)), (0.0, QS_Z + r * math.sqrt(2.0))])])
    return K.prism(g, -15.0, 15.0).rotate((90.0, 0.0, 90.0))


def _arc_band(r0, r1, a0, a1, c):
    a = np.radians(np.linspace(a0, a1, 40))
    return Polygon([(c[0] + r1 * math.cos(x), c[1] + r1 * math.sin(x)) for x in a] + [(c[0] + r0 * math.cos(x), c[1] + r0 * math.sin(x)) for x in a[::-1]])


GUARD_PL = _arc_band(*GUARD, O)


@lru_cache(None)
def base_plan():
    """종 모양 받침대 + 긴 받침판 + 발판 기둥 자리 + 가림턱"""
    s3 = K.hole(H_ANCHOR[2])
    return unary_union([bell_plan(O[0], O[1], Y_BOT, BELL_R, BELL_W, 0.52 * U, 27.5), box(-0.66 * U, Y_BOT, 88.0, Y_BOT + STRIP), circ(PAD_Q, Q), box(Q[0] - PAD_Q, Y_BOT, Q[0] + PAD_Q, Q[1]),
                        box(s3[0] - 6.0, Y_BOT, s3[0] + 6.5, s3[1]), GUARD_PL] + [circ(6.5, K.hole(h)) for h in H_ANCHOR]).buffer(2.0).buffer(-2.0)


def thick_plan():
    return base_plan().intersection(box(-200, 0, 200, Y_THICK))


@lru_cache(None)
def base_solid():
    m = K.prism(base_plan(), 0.0, Z_B) + K.prism(thick_plan(), Z_B - 0.01, Z_T) + K.prism(GUARD_PL.buffer(-0.05), Z_B - 0.5, Z_GD)
    m = m + (_cyl(TUBE_R, Z_B - 0.01, HEAD_TOP, 0, 0, 96) - slot_solid()).translate((*O, 0.0))
    m = m + _cyl(PED_Q, Z_T - 0.01, Q_SH, *Q, 96) + _cyl(POST_Q, Q_SH - 0.01, Q_TOP, *Q, 96) - cross_hole().translate((*Q, 0.0))
    for h in (H_O,) + H_ANCHOR:
        m = m - _cyl(K.FIT_D / 2, -1.0, HEAD_TOP + 1, *K.hole(h), 32)
    return m


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in (H_O,) + H_ANCHOR:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


def floor_solid():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 60.0 + K.BOARD_T)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))


# ═════════════════ 조립 ═════════════════
STATIC = ("받침", "원판 축 꼬치", "붙잡는 꼬치 1", "붙잡는 꼬치 2", "붙잡는 꼬치 3", "발판 빗장 꼬치", "큰 빗장판", "뒤판", "바닥판")


@lru_cache(None)
def statics():
    d = {"받침": base_solid(), "원판 축 꼬치": _sk(*O, SK_BACK, SK_BACK + SK_O)}
    for i, h in enumerate(H_ANCHOR):
        d[f"붙잡는 꼬치 {i + 1}"] = _sk(*K.hole(h), SK_BACK, SK_BACK + SK_AN)
    d["발판 빗장 꼬치"] = _cyl(K.SKEWER_D / 2, -SK_Q / 2, SK_Q / 2, 0, 0, 32).rotate((0.0, 90.0, 0.0)).translate((*Q, QS_Z))
    d["큰 빗장판"] = cap_local().translate((*O, ZC_O))
    d["뒤판"], d["바닥판"] = board_solid(), floor_solid()
    return d


def movers(t):
    a = t["phi"] / DEG
    d = {"원판": _place(disk_local(), a, *t["O"]), "발판": _place(bar_local(), 180.0 - t["tilt"] / DEG, *t["Q"]),
         "연결봉": _place(rod_local(), t["rod"] / DEG, *t["A"]), "원판 손잡이 꼬치": _sk(*t["A"], HB0, HB0 + SK_HA),
         "작은 누름판": capa_local().translate((*t["A"], A_TOP)), "발판 손잡이 꼬치": _sk(*t["H"], B0, B0 + SK_HT)}
    for i, c in enumerate(coins_local()):
        d[f"동전 {i + 1}"] = _place(c, a, *t["O"])
    return d


def all_solids(t):
    d = movers(t)
    d.update(statics())
    return d


# ═════════════════ 무게 ═════════════════
def _rings(g):
    for p in getattr(g, "geoms", [g]):
        if not p.is_empty:
            p = orient(p)
            yield from [p.exterior] + list(p.interiors)


def mass_props(m, dz=0.5, fill=FILL):
    """(무게 g, 무게중심 x, y, 원점 둘레 관성 g·mm²) — GLM 이 짠 단면 적분을 줄임"""
    b = m.bounding_box()
    M = X = Y = J = 0.0
    n = max(1, round((b[5] - b[2]) / dz))
    h = (b[5] - b[2]) / n
    for k in range(n):
        for r in _rings(K.D.man_slice(m, b[2] + (k + 0.5) * h)):
            c = list(r.coords)
            for (x0, y0), (x1, y1) in zip(c, c[1:]):
                cr = x0 * y1 - x1 * y0
                M += cr / 2
                X += (x0 + x1) * cr / 6
                Y += (y0 + y1) * cr / 6
                J += cr * (x0 * x0 + x0 * x1 + x1 * x1 + y0 * y0 + y0 * y1 + y1 * y1) / 12
    q = RHO * fill * h
    return M * q, X / M, Y / M, J * q


@lru_cache(None)
def weights():
    """움직이는 부품 무게(g)·무게중심: 원판은 동전·손잡이 꼬치·누름판까지, 발판은 손잡이 꼬치까지. 원판 관성은 축 둘레"""
    sk = lambda L: math.pi * (K.SKEWER_D / 2) ** 2 * L * 0.65e-3      # 대나무 0.65 g/cm³   # noqa: E731
    dm, dx, _, dj = mass_props(disk_local())
    cap = mass_props(capa_local())[0]
    coin = N_COIN * COIN_G
    cx = sum(polar(CO_R, a)[0] for a in pocket_angles()) / N_POCK
    ha = sk(SK_HA) + cap
    M = dm + coin + ha
    J = dj + coin * (CO_R ** 2 + (COIN_D / 2) ** 2 / 2) + ha * CR ** 2
    bm, bx_, by_, _ = mass_props(bar_local())
    ht = sk(SK_HT)
    rm, rx, _, _ = mass_props(rod_local())
    return dict(disk=M, disk_x=(dm * dx + coin * cx + ha * CR) / M, J=J, coin_J=coin * (CO_R ** 2 + 72.0), plain_J=dj + ha * CR ** 2,
                bar=bm + ht, bar_x=(bm * bx_ + ht * HX) / (bm + ht), bar_y=bm * by_ / (bm + ht), rod=rm, rod_x=rx)


# ═════════════════ 힘(마찰 원, 모든 접촉 같은 마찰, 무게 포함) ═════════════════
N_F = 720
RJ = dict(O=TUBE_R + CLR, A=PIN_A + CLR, T=PIN_T + CLR, Q=POST_Q + CLR_Q)


def _s(x):
    return math.copysign(1.0, x) if abs(x) > 1e-12 else 0.0


def _c(a, b):
    return a[0] * b[1] - a[1] * b[0]


@lru_cache(None)
def _geo(i):
    t = kin(2 * math.pi * i / N_F)
    w = weights()
    A, T, Q_ = np.array(t["A"]), np.array(t["T"]), np.array(t["Q"])
    r, q, s = T - A, T - Q_, A - np.array(t["O"])
    c, n = math.cos(math.pi - t["tilt"]), math.sin(math.pi - t["tilt"])
    gb = (w["bar_x"] * c - w["bar_y"] * n)                       # 발판 무게중심의 가로 자리(발판 축에서)
    ar = np.array(t["H"]) - Q_
    ph = t["phi"]
    return r, q, s, gb, ar, np.array([-math.sin(ph), math.cos(ph)]), w["rod_x"] / ROD * r[0], w["disk_x"] * math.cos(ph)


def balance(i, mu, dr, mode, F, grav=True, iters=400):
    """자세 i(0.5도마다), 마찰 mu, 원판 도는 방향 dr.
    mode 'crank': 손이 크랭크 핀을 접선으로 밀어 원판을 돌리고, 발판 손잡이에 F(발판 움직임을 막는 쪽). 'treadle': 손이 발판 손잡이를 F 로 발판 움직임 쪽으로 밀고, 원판은 돌림힘 T 로 붙잡힘.
    돌려줌 dict: T = 원판에 밖에서 줘야 하는 돌림힘(dr 쪽 +), H = 크랭크 손 힘, fA(원판 → 연결봉), fT(연결봉 → 발판), fQ(기둥 → 발판), fO(받침 관 → 원판), Fh(발판 손 힘). 못 풀면 None"""
    r, q, s, gb, ar, tan, rg, dg = _geo(i)
    wr, wb = (dr * x for x in rates(i))
    ww = float(dr)
    w = weights()
    Wd, Wr, Wb = ((w[k] * G_ if grav else 0.0) for k in ("disk", "rod", "bar"))
    sb = _s(wb) or 1.0
    na = np.array([-ar[1], ar[0]]) / HX                          # 발판 손잡이가 반시계로 갈 때 방향
    Fh = na * F * (sb if mode == "treadle" else -sb)
    f = np.zeros(2)
    fO, fA, fQ = np.zeros(2), np.zeros(2), np.zeros(2)
    B = np.array([[r[1], -r[0]], [-q[1], q[0]]])
    if abs(np.linalg.det(B)) < 1e-9:
        return None
    Bi = np.linalg.inv(B)
    T = 0.0
    for k in range(iters):
        nA, nT, nO = (math.hypot(*v) for v in (fA, f, fO))
        # 기울어 닿는 면의 마찰: 원판은 봉이 앞에서 밀어 젖혀지며 받침 앞면과 빗장판을 짝으로 누름(마찰 = 마찰 계수 곱하기 젖히는 돌림힘), 발판 허브는 구멍 두 끝이 따로 눌림
        nO += nA * (Z_RM - D1) / RJ["O"]
        top = (f * (Z_RM - B0) + Fh * (Z_HT - B0)) / (HUB_T - B0)
        nQ = math.hypot(*top) + math.hypot(*(fQ + top))
        tA, tT = mu * RJ["A"] * nA, mu * RJ["T"] * nT
        b = np.array([tA * _s(wr - ww) + tT * _s(wr - wb) + rg * Wr,
                      -(_c(ar, Fh) - gb * Wb - tT * _s(wb - wr) - mu * RJ["Q"] * nQ * _s(wb))])
        fn = Bi @ b
        fA = fn + np.array([0.0, Wr])
        fQ = -fn - Fh + np.array([0.0, Wb])
        Tn = -(_c(s, -fA) - mu * RJ["O"] * nO * _s(ww) - tA * _s(ww - wr) - dg * Wd)
        Hv = tan * (Tn / CR) if mode == "crank" else np.zeros(2)
        fO = fA + np.array([0.0, Wd]) - Hv
        if not np.isfinite(fn).all() or np.abs(fn).max() > 1e6:
            return None
        done = np.abs(fn - f).max() < 1e-10 * (1 + np.abs(fn).max()) and abs(Tn - T) < 1e-10 * (1 + abs(Tn))
        f, T = fn, Tn
        if done:
            return dict(T=T * dr, H=Hv, fA=fA, fT=f, fQ=fQ, fO=fO, Fh=Fh)
    return None


def locked(mu):
    for dr in (1, -1):
        for i in range(N_F):
            s = balance(i, mu, dr, "crank", HAND, grav=False)
            if s is None or s["T"] <= 0:
                return True
    return False


@lru_cache(None)
def lock_mu():
    lo, hi = 0.0, 3.0
    if not locked(hi):
        return hi
    while hi - lo > 0.005:
        mid = (lo + hi) / 2
        lo, hi = (lo, mid) if locked(mid) else (mid, hi)
    return lo


@lru_cache(None)
def dead_zone(mu, F=HAND):
    """발판을 F 로 밀어도 원판이 앞으로 안 도는 원판 각의 넓이(도): {(방향, 위·아래): 넓이}"""
    out = {}
    for dr in (1, -1):
        bad = []
        for i in range(N_F):
            s = balance(i, mu, dr, "treadle", F)
            bad.append(s is None or s["T"] >= 0)
        for nm, c in zip(("맨 위", "맨 아래"), dead_points()):
            out[(dr, nm)] = sum(bad[j] for j in range(N_F) if abs(_wrap((j / 2 - c) * DEG)) < 90 * DEG) / 2
    return out


@lru_cache(None)
def drive_table(mu, dr, F):
    """원판 각마다 원판을 앞으로 미는 순 돌림힘(N·mm). 발판을 F 로 밀면 오히려 원판을 붙잡는 자리(죽은 점 둘레)에서는 손이 힘을 뺌(무게·마찰만)"""
    out = []
    for i in range(N_F):
        s = [balance(i, mu, dr, "treadle", f) for f in (F, 0.0)]
        out.append(max(-x["T"] if x else -1e6 for x in s))
    return tuple(out)


def least_start(tab, dr, J):
    """어느 자리(0.5도마다)에서 돌기 시작해도 끊기지 않을 가장 작은 빠르기(초당 바퀴): 거기서부터 세 바퀴 동안 잃는 일의 가장 큰 값 = 원판이 도는 기세. 한 바퀴 일이 남지 않으면 None"""
    h = 2 * math.pi / N_F
    e = np.array([tab[(dr * k) % N_F] for k in range(3 * N_F)]) * h
    if e[:N_F].sum() <= 0:
        return None
    c = np.concatenate([[0.0], np.cumsum(e)])
    low = np.minimum.accumulate(c[::-1])[::-1]                      # 그 뒤로 가장 낮은 값
    return math.sqrt(2e6 * float((c - low)[:N_F].max()) / J) / (2 * math.pi)


@lru_cache(None)
def need_speed(F=2.0, coin=True):
    """발판만으로 끊기지 않고 이어 돌려면 돌고 있어야 하는 빠르기(초당 바퀴): 마찰마다 두 방향, 어느 자리에서든 가장 큰 값"""
    w = weights()
    J = w["J"] if coin else w["plain_J"]
    out = {}
    for mu in MUS:
        v = 0.0
        for dr in (1, -1):
            tab = drive_table(mu, dr, F)
            v = max(v, least_start(tab, dr, J) or 1e9)
        out[mu] = v
    return out


# ═════════════════ 힘이 지나가는 길 ═════════════════
Z_RM = (R0 + R1) / 2                    # 연결봉 높이
Z_BM = (B0 + B1) / 2                    # 발판 판 높이 21.7
Z_HA = HB0 + SK_HA - FING_L / 2         # 원판 손잡이 손 높이 52.3
Z_HT = B0 + SK_HT - FING_L / 2          # 발판 손잡이 손 높이 51.7
Z_DM = (D0 + D1) / 2                    # 원판이 받침 관에 걸리는 높이 6.6
Z_NEAR = A_TOP + CAPA_T + FING_L / 2    # 손가락이 작은 누름판에 붙어 원판 손잡이를 잡을 때의 높이 38.7
R_RIM = (BELL_R, R_D)                   # 젖혀질 때 원판 뒷면이 받침을 딛는 자리(옆·위쪽은 종 머리 가장자리, 아래쪽은 원판 가장자리)
DIRS = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1), (0.7071, 0.7071, 0), (-0.7071, 0.7071, 0), (0.7071, -0.7071, 0), (-0.7071, -0.7071, 0)]


@lru_cache(None)
def held_cases():
    """한 손이 다른 손을 막을 때의 힘 묶음. 원판을 손 10 N 으로 돌리는데 발판 손잡이를 손이 버틸 때, 발판을 밀고 원판 손잡이를 손이 버틸 때.
    두 손 가운데 먼저 10 N 이 되는 쪽에서 멈춰요. 마찰 0(가장 큰 배력)·0.2·0.3·0.5, 두 방향, 1도마다. 무게는 뺌(1 N 아래)"""
    out = []
    for mu in (0.0,) + MUS:
        for mode in ("crank", "treadle"):
            for dr in (1, -1):
                for i in range(0, N_F, 2):
                    s = balance(i, mu, dr, mode, 1.0, grav=False)
                    if s is None:
                        continue
                    if mode == "treadle" and s["T"] >= 0:
                        continue                              # 죽은 점 둘레: 발판을 밀어도 원판이 안 움직이는 자리는 아래에서 따로
                    q = min(HAND, HAND * CR / max(abs(s["T"]), 1e-9))
                    H = s["H"] if mode == "crank" else _geo(i)[5] * (-dr * abs(s["T"]) / CR)
                    out.append((i, q * s["fA"], q * s["fT"], q * s["Fh"], q * H, mu, mode))
    for i in range(0, N_F, 2):                                 # 죽은 점: 발판을 10 N 으로 밀어도 봉이 축을 향해 버티기만 함
        for sg in (1, -1):
            r, q_, _, _, ar, tan, _, _ = _geo(i)
            u = r / np.linalg.norm(r)
            Fh = sg * HAND * np.array([-ar[1], ar[0]]) / HX
            f = -(_c(ar, Fh) / _c(q_, u)) * u
            h = _c(_geo(i)[2], f) / CR
            if abs(h) <= HAND:
                out.append((i, f, f, Fh, tan * h, 0.0, "treadle"))
    return out


def _mom(loads, c):
    """loads [((x, y, z), (Fx, Fy, Fz))] 가 점 c 둘레에 만드는 돌림힘"""
    m = np.zeros(3)
    for p, f in loads:
        m += np.cross(np.array(p, float) - np.array(c, float), np.array(f, float))
    return m


def disk_loads(i, fA, H):
    t = kin(2 * math.pi * i / N_F)
    A = t["A"]
    return [((*A, Z_RM), (-fA[0], -fA[1], 0.0)), ((*A, Z_HA), (H[0], H[1], 0.0))]


def bar_loads(i, fT, Fh):
    t = kin(2 * math.pi * i / N_F)
    return [((*t["T"], Z_RM), (fT[0], fT[1], 0.0)), ((*t["H"], Z_HT), (Fh[0], Fh[1], 0.0))]


def hand_cases():
    """손 10 N 을 바로: 원판 손잡이 12자리, 발판 손잡이 한 바퀴 12자리, 10 방향"""
    for k in range(12):
        t = kin(2 * math.pi * k / 12)
        for dv in DIRS:
            F = tuple(HAND * np.array(dv, float))
            yield "disk", k * 60, [((*t["A"], Z_HA), F)]
            yield "bar", k * 60, [((*t["H"], Z_HT), F)]


def cap_pull(loads):
    """원판이 젖혀지며 큰 빗장판(반지름 CAP_R)을 앞으로 밀고 반대쪽(반지름 R_RIM)으로 받침을 딛는다고 볼 때(받침 관이 하나도 안 도와주는 나쁜 셈) 빗장판이 받는 힘"""
    m = _mom(loads, (*O, Z_DM))
    M, Fz = math.hypot(m[0], m[1]), sum(f[2] for _, f in loads)
    return max([Fz, 0.0] + [(M + Fz * r) / (CAP_R + r) for r in R_RIM])


def section_props(poly):
    """단면의 (넓이, 가운데 높이, 관성 모멘트, 아래쪽·위쪽 단면 계수) — n157 과 같은 셈"""
    c = np.asarray(orient(poly).exterior.coords, dtype=float)
    x, y, xn, yn = c[:-1, 0], c[:-1, 1], c[1:, 0], c[1:, 1]
    cr = x * yn - xn * y
    area = cr.sum() / 2.0
    cy = ((y + yn) * cr).sum() / 6.0 / area
    ixx = ((y * y + y * yn + yn * yn) * cr).sum() / 12.0 - area * cy * cy
    return area, cy, ixx, ixx / (cy - y.min()), ixx / (y.max() - cy)


@lru_cache(None)
def latch_stress():
    """큰 빗장판이 받는 가장 큰 힘(cap_worst)이 판 가장자리 어디에 걸려도: (관 끝 뿔 뿌리, 빗장판 혀, 빗장판 갈래).
    뿔은 한쪽이 힘을 다 받고 비탈이 바깥으로 벌리는 몫까지 더함(n157). 혀는 왼쪽 뿌리에서 굽힘과 비틀림"""
    p = cap_worst()[0]
    ar, cy, _, wl, _ = section_props(circ(TUBE_R).intersection(box(-20.0, SLOT_HW, 20.0, 20.0)))
    horn = p / ar + p * (math.tan(CONE * DEG) * (SLOT1 - SLOT0) + cy - TONG_HW) / wl
    t2, w2 = HEAD_TOP - ZC_O, 2 * TONG_HW
    tong = prong = 0.0
    root = cap_plans()[0].intersection(box(LANE_X - 0.05, 0.0, LANE_X + 0.05, 40.0))
    wp = root.bounds[3] - LANE_HW
    for k in range(0, 360, 5):
        x, y = CAP_R * math.cos(k * DEG), CAP_R * math.sin(k * DEG)
        mb, mt = p * abs(x - LANE_X), p * abs(y)
        sg, tau = mb / (w2 * CAP_T ** 2 / 6), mt * (3 + 1.8 * CAP_T / w2) / (w2 * CAP_T ** 2)
        tong = max(tong, math.sqrt(sg * sg + 3 * tau * tau), mb / 2 / ((w2 - K.FIT_D) * CAP_T ** 2 / 6))      # 꼬치 구멍 자리: 뿔 두 끝이 나눠 버텨 굽힘이 절반
        if x > LANE_X:
            sg, tau = mb / (wp * t2 ** 2 / 6), p * abs(abs(y) - LANE_HW - wp / 2) * (3 + 1.8 * t2 / wp) / (wp * t2 ** 2)
            prong = max(prong, math.sqrt(sg * sg + 3 * tau * tau))
    return horn, tong, prong


def _w(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def _bar_half(x):
    """발판 가운데 줄에서 아랫변까지(입체 윤곽에서 잼)·폭"""
    sec = bar_plan().difference(circ(POST_Q + CLR_Q)).intersection(box(x - 0.05, -40, x + 0.05, 40))
    return sum(g.bounds[3] - g.bounds[1] for g in getattr(sec, "geoms", [sec]))


@lru_cache(None)
def stress_rows():
    fit, best = K.FIT_D, {}

    def put(nm, v, lim):
        if v > best.get(nm, (0.0, lim))[0]:
            best[nm] = (v, lim)
    t_b = B1 - B0
    xs = [HUB_Q + 0.5] + list(range(15, 118, 5))
    wx = {x: _bar_half(x) for x in xs}

    def on_disk(loads):
        for nm, z, d in (("원판 축 관 뿌리", Z_B, 2 * TUBE_R),):
            m = _mom(loads, (*O, z))
            put(nm, math.hypot(m[0], m[1]) / _w(d, fit), LIM_X)
        A = loads[0][0][:2]
        for nm, z, d in (("크랭크 기둥 뿌리", D1, 2 * BOSS_A), ("크랭크 핀 뿌리", SH_A, 2 * PIN_A)):
            m = _mom(loads, (*A, z))
            put(nm, math.hypot(m[0], m[1]) / _w(d, fit), LIM_X)

    def on_bar(loads, i):
        for nm, z, d, b in (("발판 기둥 뿌리", Z_T, 2 * PED_Q, 0.0), ("발판 축 뿌리(어깨)", Q_SH, 2 * POST_Q, 0.0)):
            m = _mom(loads, (*Q, z))
            put(nm, math.hypot(m[0], m[1]) / _w(d, b), LIM_X)
        tl = kin(2 * math.pi * i / N_F)["tilt"]
        ex = np.array([-math.cos(tl), math.sin(tl), 0.0])
        for x in xs:
            c = np.array([*Q, Z_BM]) + ex * x
            m = _mom([(p, f) for p, f in loads if np.dot(np.array(p) - c, ex) > 0], c)
            mz, mo, mt = abs(m[2]), abs(np.dot(m, np.cross([0, 0, 1.0], ex))), abs(np.dot(m, ex))
            w = wx[x]
            tau = mt * (3 + 1.8 * t_b / w) / (w * t_b ** 2)                     # 네모 막대 비틀림
            sg = mz / (t_b * w * w / 6) + mo / (w * t_b ** 2 / 6)
            put("발판 판(두 방향 굽힘과 비틀림)", math.sqrt(sg * sg + 3 * tau * tau), LIM_P)
    for i, fA, fT, Fh, H, mu, mode in held_cases():
        on_disk(disk_loads(i, fA, H))
        on_bar(bar_loads(i, fT, Fh), i)
        n = math.hypot(*fT)
        put("봉 핀 뿌리", n * (Z_RM - B1) / _w(2 * PIN_T), LIM_X)
        for ro, ri in ((EYE_A, PIN_A + CLR), (GUARD_T, PIN_T + EAR_OUT + KEY_ALLOW)):          # 두 눈(아래 눈은 열쇠 홈 끝까지를 구멍으로 봄)
            put("연결봉 눈 옆살", 1.5 * n * (ro + ri) / 2 * 2 / 8 / ((R1 - R0) * (ro - ri) ** 2 / 6) + n / (2 * (ro - ri) * (R1 - R0)), LIM_P)
    for who, i, loads in hand_cases():
        if who == "disk":
            on_disk(loads)
        else:
            on_bar(loads, i)
    zs = _w(K.SKEWER_D)
    put("원판 손잡이 꼬치", HAND * (Z_HA - A_TOP) / zs, LIM_SK)
    put("발판 손잡이 꼬치", HAND * (Z_HT - HT_TOP) / zs, LIM_SK)
    horn, tong, prong = latch_stress()
    put("받침 관 끝의 뿔(빗장판을 막음)", horn, LIM_X)
    put("큰 빗장판 혀", tong, LIM_P)
    put("큰 빗장판 갈래", prong, LIM_P)
    leg = circ(POST_Q).intersection(box(-20.0, K.FIT_D / 2, 20.0, 20.0))                          # 발판 기둥에서 가로 구멍 옆에 남는 두 살(허브가 꼬치 한쪽만 밀 때)
    put("발판 기둥 가로 구멍 옆살", HAND / (2 * leg.area) + HAND * HUB_Q / (2 * section_props(affinity.rotate(leg, 90, origin=(0, 0)))[3]), LIM_X)
    put("발판 빗장 꼬치", HAND * (HUB_Q - POST_Q) / zs, LIM_SK)
    put("받침 관 둘레 얇은 판", best["원판 축 관 뿌리"][0] * _w(2 * TUBE_R, fit) / (math.pi * TUBE_R ** 2) * 6 / Z_B ** 2, LIM_P)
    put("받침대 허리(원판 뒤 얇은 판)", peg_worst()["_N"] / (waist_w() * Z_B ** 2 / 6), LIM_P)
    put("봉 핀 귀(연결봉을 앞으로 당길 때)", HAND * (CLR + (EAR_OUT - CLR) / 2) / (EAR_W * (ear_top(Z_EAR) - Z_EAR) ** 2 / 6), LIM_X)
    return [(k, v, lim) for k, (v, lim) in best.items()]


def waist_w():
    """원판 뒤 얇은 판이 두꺼운 곳(받침 아래쪽과 가림턱)에서 갈라져 나오는 자리 바로 위의 폭"""
    b = base_plan().intersection(box(-60.0, O[1] - 34.0, 60.0, O[1] - 33.9)).bounds
    return b[2] - b[0]


@lru_cache(None)
def cap_worst():
    """큰 빗장판이 받는 가장 큰 힘과 그때"""
    b = (0.0, "")
    for i, fA, fT, Fh, H, mu, mode in held_cases():
        v = cap_pull(disk_loads(i, fA, H))
        if v > b[0]:
            b = (v, f"발판과 원판을 두 손이 서로 버틸 때(원판 {i / 2:.0f}도)")
    for who, i, loads in hand_cases():
        if who == "disk":
            v = cap_pull(loads)
            if v > b[0]:
                b = (v, "원판 손잡이를 앞으로 당길 때" if loads[0][1][2] > 0 else "원판 손잡이를 옆으로 밀 때")
    return b


def peg_pull_multi(poly, pegs, loads):
    """n134 의 셈: 판은 뒤판에 대여 있고 꼬치만 판을 붙잡음. 판 둘레(볼록 껍질)의 변 하나를 축으로 앞이 들리려 할 때 꼬치가 받는 가장 큰 뽑는 힘과 첫 꼬치(원판 축)의 몫"""
    pts = list(orient(Polygon(poly).convex_hull).exterior.coords)[:-1]
    Fz = sum(F[2] for _, F in loads)
    best = Fz / len(pegs) if Fz > 0 else 0.0
    first = best
    for k in range(len(pts)):
        a, b = np.array([*pts[k], 0.0]), np.array([*pts[(k + 1) % len(pts)], 0.0])
        e = (b - a) / np.linalg.norm(b - a)
        nrm = np.array([-e[1], e[0]])
        M = sum(float(np.dot(e, np.cross(np.array(P, float) - a, np.array(F, float)))) for P, F in loads)
        if M <= 0:
            continue
        ds = [max(float(np.dot(np.array(h) - a[:2], nrm)), 0.0) for h in pegs]
        den = sum(d * d for d in ds)
        best = max(best, M * max(ds) / den if den > 0 else float("inf"))
        first = max(first, M * ds[0] / den if den > 0 else 0.0)
    return best, first


@lru_cache(None)
def peg_worst():
    poly = Polygon(base_plan().convex_hull.simplify(0.2))
    pegs = [K.hole(h) for h in (H_O,) + H_ANCHOR]
    per = {}

    def put(nm, loads):
        v, k1 = peg_pull_multi(poly, pegs, loads)
        up = [(p, f) for p, f in loads if nm[0] == "원"]                 # 받침대 허리 위쪽(원판)에 걸리는 힘
        mx = _mom(up, (0.0, Y_THICK, 0.0))[0] if up else 0.0
        per["_N"] = max(per.get("_N", 0.0), mx - k1 * (O[1] - Y_THICK) if mx > 0 else 0.0, k1 * (O[1] - Y_THICK))
        per[nm] = max(per.get(nm, 0.0), v)
        per["_K"] = max(per.get("_K", 0.0), k1)
    for who, i, loads in hand_cases():
        put("원판 손잡이에 손 10 뉴턴" if who == "disk" else "발판 손잡이에 손 10 뉴턴", loads)
    for c in held_cases()[::3]:
        i, fA, fT, Fh, H = c[:5]
        put("두 손이 서로 버틸 때", disk_loads(i, fA, H) + bar_loads(i, fT, Fh))
    return per


# ═════════════════ 놀음 ═════════════════
CLR_J = dict(O=CLR, A=CLR, T=CLR, Q=CLR_Q)


def _notch_slack(ang):
    """연결봉 아래 눈(열쇠 홈이 있음)에서 봉 핀이 ang(도, 연결봉에서 잰 각) 쪽으로 갈 수 있는 거리(n157 의 셈)"""
    solid = circ(PIN_T + 6.0).difference(key_hole(PIN_T, T_NOTCH))
    lo, hi = 0.0, 1.0
    for _ in range(14):
        m = (lo + hi) / 2
        lo, hi = (lo, m) if solid.intersection(circ(PIN_T, (m * math.cos(ang * DEG), m * math.sin(ang * DEG)))).area > 1e-3 else (m, hi)
    return lo


def worst_off(p, sg):
    """원판 각을 붙잡고 발판 손잡이가 sg 쪽(+1 위)으로 가장 멀리 가게 마디 넷마다 틈을 준 어긋남"""
    h, off, t0 = 1e-4, {}, kin(p)
    n = np.array([-(t0["H"][1] - Q[1]), t0["H"][0] - Q[0]]) / HX * -1.0                         # 발판이 올라가는 쪽
    for j, c in CLR_J.items():
        g = [float((np.array(kin(p, {j: u})["H"]) - np.array(kin(p, {j: (-u[0], -u[1])})["H"])) @ n) / (2 * h) for u in ((h, 0.0), (0.0, h))]
        m = math.hypot(*g) or 1.0
        if j == "T":
            c = _notch_slack(math.degrees(math.atan2(sg * g[1], sg * g[0]) - t0["rod"]))
        off[j] = (sg * c * g[0] / m, sg * c * g[1] / m)
    return off


@lru_cache(None)
def backlash():
    """원판을 꽉 잡고 발판 끝을 위아래로 흔들 때 손잡이 자리가 움직이는 거리(mm, 원판 각)의 한 바퀴 최댓값·최솟값. 틈을 준 자세 둘 사이의 실제 거리"""
    vals = []
    for i in range(0, 360, 5):
        a, b = (kin(i * DEG, worst_off(i * DEG, sg))["H"] for sg in (1, -1))
        vals.append((math.dist(a, b), i))
    return max(vals), min(vals)


def free_top(ok, hi, x0, step, tol=0.004):
    """ok(x0) 는 참. 위로 step 씩 가다 처음 거짓이 되는 자리를 반씩 좁혀 아직 참인 가장 큰 값(GLM 이 짠 함수를 줄임)"""
    x = x0
    while x < hi and ok(x + step):
        x += step
    lo, up = x, x + step
    while up - lo > tol:
        m = (lo + up) / 2
        lo, up = (m, up) if ok(m) else (lo, m)
    return lo


@lru_cache(None)
def play_solid():
    """헛도는 양을 입체로 잼(30도마다): 원판 각을 붙잡고, 발판이 위로·아래로 가장 멀리 가는 쪽으로 부품 넷의 입체를 어디든 파고들 때까지 실제로 옮긴 다음, 두 끝 자세의 발판 입체에서 손잡이 돋을 자리를 잼.
    돌려줌: ([(거리, 각)], 셈과 가장 크게 다른 값, 걸릴 때까지 쓴 틈의 몫 최소·최대)"""
    st, out, dif, ks = statics(), [], 0.0, []
    knob = _cyl(HT_R - 0.05, HT_TOP - 2.0, HT_TOP - 0.5, HX, 0.0)
    prs = (("받침", "원판"), ("원판", "연결봉"), ("발판", "연결봉"), ("받침", "발판"), ("원판", "발판"))

    def pose(p, k, off):
        o = {j: (k * u[0], k * u[1]) for j, u in off.items()}
        t = kin(p, o)
        a, h = 180.0 - t["tilt"] / DEG, t["O"]
        return {"원판": _place(disk_local(), p / DEG, *h), "발판": _place(bar_local(), a, *t["Q"]), "받침": st["받침"],
                "연결봉": _place(rod_local(), t["rod"] / DEG, t["A"][0] + o["A"][0], t["A"][1] + o["A"][1]), "돋을": _place(knob, a, *t["Q"])}
    for a in range(0, 360, 30):
        ends = []
        for sg in (1, -1):
            off = worst_off(a * DEG, sg)
            ok = lambda k: (lambda d: all(hit(d[x], d[y]) < 1e-3 for x, y in prs))(pose(a * DEG, k, off))   # noqa: E731, B023
            k = free_top(ok, 2.0, 0.6, 0.2)
            ks.append(k)
            b = pose(a * DEG, k, off)["돋을"].bounding_box()
            ends.append(((b[0] + b[3]) / 2, (b[1] + b[4]) / 2))
        out.append((math.dist(*ends), a))
        dif = max(dif, abs(out[-1][0] - math.dist(*(kin(a * DEG, worst_off(a * DEG, sg))["H"] for sg in (1, -1)))))
    return out, dif, min(ks), max(ks)


TILT_Q = math.degrees(2 * CLR_Q / (HUB_T - B0))                                                 # 발판: 허브 길이로 정해짐
UP_Q, DN_Q = QS_Z - K.SKEWER_D / 2 - HUB_T, B0 - Q_SH                                                            # 발판이 앞·뒤로 노는 거리
TILT_R = math.degrees((A_TOP - SH_A - (R1 - R0)) / (BOSS_A + CAPA_R))                            # 연결봉: 어깨와 얇은 누름판 사이에서


# ═════════════════ 손가락·끼임 ═════════════════
def finger_at(xy, tip):
    return _cyl(FING_D / 2, tip - FING_L, tip, *xy, 48)


@lru_cache(None)
def finger_scan(step=5):
    out = {}
    for a in range(0, 360, step):
        t = kin(a * DEG)
        d = all_solids(t)
        fa, ft = finger_at(t["A"], HB0 + SK_HA), finger_at(t["H"], B0 + SK_HT)
        for nm, fz, own in (("원판 손잡이", fa, ("원판 손잡이 꼬치",)), ("발판 손잡이", ft, ("발판 손잡이 꼬치",))):
            for k, m in list(d.items()) + [("다른 손가락", ft if nm[0] == "원" else fa)]:
                if k in own or k.startswith("동전") or not _bb_hit(fz, m, 40.0):
                    continue
                g = float(fz.min_gap(m, 40.0))
                if g < out.get(nm, (1e9,))[0]:
                    out[nm] = (g, k, a)
    return out


FING_TRAP = 53.0                         # 손가락 양쪽 면이 이보다 크게 벌어지면(두 면 마찰 0.5 의 각 두 배) 손가락이 밀려 나와 안 끼임
NIP_MU = 0.2                             # 끼임 힘을 셀 때 마디 마찰(작을수록 센 쪽)


def nip_force(i, dr, loads, mode, mu=NIP_MU, iters=300):
    """자세 i(0.5도마다)에서 dr 쪽으로 돌 때, 낀 손가락이 부품을 1 뉴턴으로 버티면(loads = {'bar'·'rod': [(Fx, Fy, x, y)]}) 손이 내야 하는 힘으로 나눈 손 10 뉴턴의 누르는 힘. mode: 손이 'crank' 원판 손잡이 / 'treadle' 발판 손잡이"""
    r, q, s, _, _, tan, _, _ = _geo(i)
    wr, wb = (dr * x for x in rates(i))
    t = sweep()[i]

    def tot(L, c):
        return np.array([sum(v[0] for v in L), sum(v[1] for v in L)], float), sum((v[2] - c[0]) * v[1] - (v[3] - c[1]) * v[0] for v in L)
    (Fb, mb), (Fr, mr) = tot(loads.get("bar", []), Q), tot(loads.get("rod", []), t["A"])
    (Fd, md) = tot(loads.get("disc", []), O)
    na = np.array(t["H"]) - np.array(Q)
    na = np.array([-na[1], na[0]]) / HX
    f, fO, fA, fQ, T = np.zeros(2), np.zeros(2), np.zeros(2), np.zeros(2), 0.0
    for _ in range(iters):
        nA, nT, nO, nQ = (math.hypot(*v) for v in (fA, f, fO, fQ))
        tA, tT = mu * RJ["A"] * nA, mu * RJ["T"] * nT
        b1 = tA * _s(wr - dr) + tT * _s(wr - wb) - mr
        if mode == "crank":
            B, b2 = np.array([[r[1], -r[0]], [-q[1], q[0]]]), -(mb - tT * _s(wb - wr) - mu * RJ["Q"] * nQ * _s(wb))
        else:
            B, b2 = np.array([[r[1], -r[0]], [s[1], -s[0]]]), -_c(s, Fr) + mu * RJ["O"] * nO * dr + tA * _s(dr - wr) - md
        if abs(np.linalg.det(B)) < 1e-9:
            return 0.0
        fn = np.linalg.solve(B, np.array([b1, b2]))
        fA = fn - Fr
        if mode == "crank":
            Tn = -(_c(s, -fA) - mu * RJ["O"] * nO * dr - tA * _s(dr - wr) + md)
            fO, fQ = fA - Fd - tan * (Tn / CR), -fn - Fb
        else:
            Tn = -(_c(q, fn) + mb - tT * _s(wb - wr) - mu * RJ["Q"] * nQ * _s(wb)) / HX
            fO, fQ = fA - Fd, -fn - Fb - na * Tn
        if not np.isfinite(fn).all() or np.abs(fn).max() > 1e6:
            return 0.0                                          # 마찰 때문에 손 힘으로 못 움직임(잠김)
        done = np.abs(fn - f).max() < 1e-8 * (1 + np.abs(fn).max()) and abs(Tn - T) < 1e-8 * (1 + abs(Tn))
        f, T = fn, Tn
        if done:
            v = T * dr if mode == "crank" else T * (_s(wb) or 1.0)
            return 999.0 if v <= 1e-4 else min(999.0, (HAND * CR if mode == "crank" else HAND) / v)
    return 0.0


def _edge(g, step):
    """윤곽 위 점들과 바깥쪽 법선"""
    P_, N_ = [], []
    for r in _rings(g):
        n = max(8, int(r.length / step))
        for k in range(n):
            a, p, b = (r.interpolate((r.length * k / n + e) % r.length) for e in (-0.05, 0.0, 0.05))
            h = math.hypot(b.x - a.x, b.y - a.y) or 1.0
            P_.append((p.x, p.y))
            N_.append(((b.y - a.y) / h, -(b.x - a.x) / h))
    return np.array(P_), np.array(N_)


def nip_bodies():
    """앞에서 손가락이 들어갈 때 만나는 것: 이름 → (무엇과 함께 움직이나, 앞에서 본 윤곽, 앞면 높이). 제 축 둘레로만 도는 둥근 것은 멈춘 것으로 봄"""
    pj = lambda m: K.D.man_project(m).simplify(0.05)   # noqa: E731
    return {"발판": ("bar", bar_plan(), B1), "연결봉": ("rod", pj(rod_local()), R1), "크랭크 기둥": ("disc", circ(BOSS_A, (CR, 0.0)), A_TOP), "작은 누름판": ("disc", circ(CAPA_R, (CR, 0.0)), A_TOP + CAPA_T),
            "원판 손잡이": ("disc", circ(K.SKEWER_D / 2, (CR, 0.0)), HB0 + SK_HA), "발판 손잡이": ("bar", circ(K.SKEWER_D / 2, (HX, 0.0)), B0 + SK_HT), "원판": ("fix", circ(R_D, O), D1),
            "큰 빗장판": ("fix", circ(CAP_R, O), HEAD_TOP), "원판 축 꼬치": ("fix", circ(K.SKEWER_D / 2, O), SK_BACK + SK_O), "발판 허브": ("fix", circ(HUB_Q, Q), HUB_T),
            "발판 빗장": ("fix", unary_union([circ(POST_Q, Q), box(Q[0] - SK_Q / 2, Q[1] - K.SKEWER_D / 2, Q[0] + SK_Q / 2, Q[1] + K.SKEWER_D / 2)]), Q_TOP), "가림턱": ("fix", GUARD_PL, Z_GD),
            "받침": ("fix", base_plan(), Z_T), "바닥판": ("fix", box(K.BOARD_X[0], -20.0, K.BOARD_X[1], K.BASE_TOP), 70.0)}


@lru_cache(None)
def pinch(n=360, step=2.0):
    """손가락 끼임을 점마다: 부품 윤곽의 점마다(2 mm) 거기 옆면을 댄 손가락(뒤판 쪽으로 세운 원기둥)이 맞은편 부품에 닿을 때까지의 지름을 한 바퀴 따라감.
    지름 16 손가락이 다른 것에 안 걸리고 들어간 뒤 그 점의 틈이 12 로 닫히면, 그 손가락이 두 부품을 버틸 때의 힘 평형(마디 마찰 0.2)으로 누르는 힘을 구함. 두 방향, 두 손잡이 가운데 센 쪽.
    손가락 끝은 두 부품 가운데 낮은 쪽 앞면까지 들어간다고 보고, 그보다 앞으로 나온 것은 모두 길을 막는 것으로 셈. 돌려줌 {(가, 나): (끼이는 자리 수, 가장 센 힘, 원판 각)}"""
    bod = nip_bodies()
    ts = [kin(2 * math.pi * k / n) for k in range(n)]
    where = lambda kd, t: {"disc": (t["phi"], O), "rod": (t["rod"], t["A"]), "bar": (math.pi - t["tilt"], Q), "fix": (0.0, (0.0, 0.0))}[kd]   # noqa: E731
    G, E = {}, {}
    for nm, (kd, g, _) in bod.items():
        E[nm], G[nm] = _edge(g, step), []
        for t in (ts if kd != "fix" else ts[:1]):
            a, c = where(kd, t)
            h = affinity.translate(affinity.rotate(g, a, origin=(0, 0), use_radians=True), *c)
            shapely.prepare(h)
            G[nm].append(h)
        G[nm] = G[nm] * (n if kd == "fix" else 1)
    GA = {nm: np.array(v, dtype=object) for nm, v in G.items()}
    one = ({"발판 허브", "발판 빗장"}, {"발판", "발판 빗장"}, {"발판", "발판 허브"}, {"가림턱", "받침"})
    out = {}
    for a in bod:
        for b in bod:
            if bod[a][0] == bod[b][0] or {a, b} in one:
                continue
            P0, N0 = E[a]
            tip = min(bod[a][2], bod[b][2])
            obs = [o for o in bod if bod[o][2] >= tip]
            f12, Pa, Na = np.zeros((n, len(P0))), [], []
            for k, t in enumerate(ts):
                an, c = where(bod[a][0], t)
                rot = np.array([[math.cos(an), math.sin(an)], [-math.sin(an), math.cos(an)]])
                p, nn = P0 @ rot + np.array(c), N0 @ rot
                Pa.append(p)
                Na.append(nn)
                f12[k] = shapely.distance(shapely.points(p + nn * 6.0), G[b][k]) - 6.0
            PA, NA = np.array(Pa), np.array(Na)
            for dr in (1, -1):
                for k, j in zip(*np.where((f12 > 0) & (np.roll(f12, -dr, axis=0) <= 0))):
                    ks = (k - dr * np.arange(n)) % n                 # 거슬러 올라가며 틈이 열려 있던 동안
                    shut = np.where(f12[ks, j] <= 0)[0]
                    ks = ks[:shut[0]] if len(shut) else ks
                    pt = shapely.points(PA[ks, j] + NA[ks, j] * FING_D / 2)
                    ok = shapely.distance(pt, GA[b][ks]) >= FING_D / 2
                    ks, pt = ks[ok], pt[ok]
                    for o in obs:
                        if not len(ks):
                            break
                        ok = shapely.distance(pt, GA[o][ks]) >= FING_D / 2 - 0.3
                        ks, pt = ks[ok], pt[ok]
                    if not len(ks):
                        continue
                    c = Pa[k][j] + Na[k][j] * 6.0
                    qq = np.array(shapely.shortest_line(Point(*c), G[b][k]).coords[1])
                    u = (qq - c) / np.linalg.norm(qq - c)
                    if math.degrees(math.acos(max(-1.0, min(1.0, float(u @ Na[k][j]))))) > FING_TRAP or any(G[o][k].distance(Point(*c)) < 5.7 for o in obs if o not in (a, b)):
                        continue                                  # 벌어진 쐐기라 밀려 나오거나, 이미 다른 부품이 그 자리를 쓸고 지나감
                    L = {}
                    L.setdefault(bod[a][0], []).append((*(-Na[k][j]), *Pa[k][j]))
                    L.setdefault(bod[b][0], []).append((*u, *qq))
                    v = max(nip_force(int(k * N_F / n), dr, L, md) for md in ("crank", "treadle"))
                    key = tuple(sorted((a, b)))
                    m, w, at = out.get(key, (0, 0.0, 0))
                    out[key] = (m + 1, max(w, v), int(k * 360 / n) if v > w else at)
    return out


# ═════════════════ 손가락 하나로 옆으로만 밀 때(n157 의 셈) ═════════════════
def side_arm(z):
    """원판 손잡이를 높이 z 에서 옆으로만 밀 때, 마찰 계수 1 마다 손 힘 1 뉴턴이 만드는 막는 돌림힘(mm): 원판이 기울어 구멍 앞끝이 관에 닿고, 기울이는 힘은 받침 앞면과 빗장판이 짝으로 받음"""
    return (z - D1) + TUBE_R + CLR


def side_lock(z):
    """옆으로만 밀 때 잠기기 시작하는 마찰 계수"""
    return CR / side_arm(z)


def side_lock_bar():
    """발판 손잡이를 끝에서 옆으로만(발판 도는 쪽) 밀 때: 허브 구멍 두 끝이 따로 눌림"""
    top = (Z_HT - B0) / (HUB_T - B0)
    return HX / ((POST_Q + CLR_Q) * (top + abs(1 - top)))


@lru_cache(None)
def side_need(mu, rps=2.0):
    """원판 손잡이로 돌릴 때 무게·마찰과, 1초에 rps 바퀴로 돌며 발판·연결봉을 빠르게 하는 데 드는 가장 큰 돌림힘(뉴턴밀리미터)과 그때 발판 끝이 빨라지는 정도(미터 매 초 매 초)"""
    w, om = weights(), 2 * math.pi * rps
    J = w["bar"] * (HX ** 2) / 3.0 + w["rod"] * LB_ ** 2                                          # 넉넉하게: 발판은 고른 막대, 연결봉은 통째로 봉 핀에
    best = acc = 0.0
    for i in range(N_F):
        tl = [sweep()[(i + k) % N_F]["tilt"] for k in (-1, 0, 1)]
        d1, d2 = (tl[2] - tl[0]) / (2 * math.pi / 360), (tl[2] - 2 * tl[1] + tl[0]) / (math.pi / 360) ** 2
        acc = max(acc, abs(d2) * om * om * HX / 1000.0)
        for dr in (1, -1):
            s = balance(i, mu, dr, "crank", 0.0)
            best = max(best, (s["T"] if s else 1e6) + abs(d1 * d2) * om * om * J * 1e-6)
    return best, acc


# ═════════════════ 귀 ═════════════════
@lru_cache(None)
def ear_report():
    """귀: 끼우는 각에서 겹침 부피(들어감)와, 일하는 한 바퀴 내내 연결봉을 앞으로 1 mm 당길 때 귀에 걸리는 부피(가장 작은 값) — 실제 입체"""
    b = bar_local()
    ins = max(hit(_place(rod_local().translate((-ROD, 0.0, z)), T_KEY - T_NOTCH, LA, LE), b) for z in np.arange(0.0, 9.0, 0.5))
    w = 1e9
    for k in range(0, 720, 20):
        t = kin(k * DEG / 2)
        rel = t["rod"] / DEG - (180.0 - t["tilt"] / DEG)
        w = min(w, hit(_place(rod_local().translate((-ROD, 0.0, 1.0)), rel, LA, LE), b))
    return ins, w


# ═════════════════ 조립 길 ═════════════════
PHI_ASM = 60.0 * DEG
ZS = (45.0, 30.0, 20.0, 14.0, 10.0, 7.0, 5.0, 3.5, 2.5, 1.5, 0.8, 0.3, 0.0)


@lru_cache(None)
def assembly_path():
    st, mv = statics(), movers(kin(PHI_ASM))
    out = []

    def drop(nm, m, others, skip=()):
        out.append((nm, max(hit(m.translate((0, 0, z)), o) for z in ZS for k, o in others.items() if k not in skip)))
    coins = {k: v for k, v in mv.items() if k.startswith("동전")}
    cur = {"뒤판": st["뒤판"], "바닥판": st["바닥판"]}
    for nm in ("받침", "붙잡는 꼬치 1", "붙잡는 꼬치 2", "붙잡는 꼬치 3", "원판", "동전", "큰 빗장판", "원판 축 꼬치"):
        if nm == "큰 빗장판":                                  # 왼쪽에서 원판 앞으로 내려놓고 오른쪽으로 밀어 넣음
            out.append((nm, max(hit(st[nm].translate((-x, 0, z)), o) for x, z in [(70.0, z) for z in ZS] + [(float(x), 0.0) for x in range(0, 71, 2)] for o in cur.values())))
            cur[nm] = st[nm]
            continue
        for k, m in (coins.items() if nm == "동전" else [(nm, mv[nm] if nm == "원판" else st[nm])]):
            drop(k, m, cur)
            cur[k] = m
    # 책상: 연결봉을 발판 봉 핀에 끼우고 돌림
    b = bar_local()
    out.append(("연결봉을 봉 핀에", ear_report()[0]))
    end = sum(T_REL) / 2
    rot = [hit(_place(rod_local().translate((-ROD, 0.0, 0.0)), T_KEY - T_NOTCH + s, LA, LE), b) for s in np.linspace(0.0, (end - T_KEY) % 360.0, 37)]
    out.append(("연결봉 돌리기", max(rot)))
    drop("발판 손잡이 꼬치", mv["발판 손잡이 꼬치"], {"발판": mv["발판"], "연결봉": mv["연결봉"]})
    drop("발판과 연결봉 한 덩이", mv["발판"] + mv["연결봉"] + mv["발판 손잡이 꼬치"], cur)
    cur.update({k: mv[k] for k in ("발판", "연결봉", "발판 손잡이 꼬치")})
    m = st["발판 빗장 꼬치"]                                       # 오른쪽 옆에서 밀어 넣음
    out.append(("발판 빗장 꼬치", max(hit(m.translate((float(x), 0, 0)), o) for x in range(0, 61, 2) for o in cur.values())))
    cur["발판 빗장 꼬치"] = m
    for nm, m in (("원판 손잡이 꼬치", mv["원판 손잡이 꼬치"]), ("작은 누름판", mv["작은 누름판"])):
        drop(nm, m, cur)
        cur[nm] = m
    return out


# ═════════════════ 재는 도구 ═════════════════
def bridge_span(m, dz=0.4, tol=0.45):
    """0.4 mm 층마다 아래 층 밖으로 나온 부분의 가장 넓은 폭(n153 방식)"""
    zt, worst, at, prev, z = m.bounding_box()[5], 0.0, 0.0, None, dz / 2
    while z < zt:
        sl = K.D.man_slice(m, z)
        if prev is not None:
            u = sl.difference(prev.buffer(tol)).buffer(-0.05)
            if not u.is_empty and u.area > 0.3:
                lo, hi = 0.0, 40.0
                for _ in range(14):
                    mid = (lo + hi) / 2
                    lo, hi = (lo, mid) if u.buffer(-mid).is_empty else (mid, hi)
                if 2 * lo + 2 * tol > worst:
                    worst, at = 2 * lo + 2 * tol, z
        prev = sl
        z += dz
    return worst, at


def thin_scan(m):
    """0.5 mm 높이마다: 2 mm 보다 얇은 곳의 넓이(가장 큰 층), 구멍 둘레 가장 얇은 살"""
    z, top, ta, mw = 0.25, m.bounding_box()[5], 0.0, 99.0
    while z < top:
        s = K.D.man_slice(m, z)
        if not s.is_empty:
            ta = max(ta, K.D.thin_area(s.simplify(0.01), 2.0))
            mw = min(mw, K.min_wall(s) or 99.0)
        z += 0.5
    return ta, mw


def _holes_at(m, z):
    """단면의 둥근 구멍들: (가운데, 지름)"""
    out = []
    for p in getattr(K.D.man_slice(m, z), "geoms", [K.D.man_slice(m, z)]):
        for r in p.interiors:
            q = Polygon(r)
            out.append(((q.centroid.x, q.centroid.y), 2 * math.sqrt(q.area / math.pi)))
    return out


@lru_cache(None)
def measured():
    """만든 입체를 잘라 잰 치수(모델 단위로 나눔)"""
    pin = K.D.man_slice(disk_local(), (SH_A + A_TOP) / 2).centroid
    hd = sorted(_holes_at(disk_local(), D1 - 0.5), key=lambda h: math.hypot(*h[0]))[0][0]
    rb = K.D.man_slice(disk_local(), D1 - 0.5).bounds
    rh = max(_holes_at(rod_local(), Z_RM), key=lambda h: h[1] if abs(h[0][0]) < 1 else 0)[0]
    tpin = K.D.man_slice(bar_local(), (R0 + R1) / 2)
    tp = min(getattr(tpin, "geoms", [tpin]), key=lambda g: math.hypot(g.centroid.x - LA, g.centroid.y - LE)).centroid
    # 연결봉 아래 눈: 열쇠 홈 반대쪽 반원에서 가운데를 잼
    hole = unary_union([Polygon(r) for p in getattr(K.D.man_slice(rod_local(), Z_RM), "geoms", [K.D.man_slice(rod_local(), Z_RM)]) for r in p.interiors if Polygon(r).centroid.x > ROD / 2])
    ex = hole.bounds[2] - (PIN_T + CLR)
    bh = max(_holes_at(bar_local(), HUB_T - 1), key=lambda h: h[1])[0]
    bb = K.D.man_slice(bar_local(), Z_BM).bounds
    bs = base_solid()
    ob = min(_holes_at(bs, 8.0), key=lambda h: math.dist(h[0], O))[0]
    qs = K.D.man_slice(bs, 21.0).centroid
    return {"원판 반지름": (rb[2] - rb[0]) / 2 / U, "크랭크 반지름": math.dist((pin.x, pin.y), hd) / U, "연결봉 구멍 사이": (ex - rh[0]) / U, "발판 축에서 봉 핀": math.dist((tp.x, tp.y), bh) / U,
            "봉 핀이 막대 줄 아래로": (tp.y - bh[1]) / U, "발판 길이": (bb[2] - bh[0]) / U, "두 축 가로": (qs.x - ob[0]) / U, "두 축 세로": (ob[1] - qs.y) / U}


MODEL_DIM = {"원판 반지름": 0.8, "크랭크 반지름": 0.66, "연결봉 구멍 사이": 0.945, "발판 축에서 봉 핀": math.hypot(1.735, 0.09), "봉 핀이 막대 줄 아래로": 0.09, "발판 길이": 2.48, "두 축 가로": 1.0, "두 축 세로": 1.25}


# ═════════════════ 출력 부품 ═════════════════
def _bed(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


@lru_cache(None)
def base_make():
    return _bed(base_solid())


@lru_cache(None)
def disk_make():
    return _bed(disk_local())


@lru_cache(None)
def bar_make():
    return _bed(bar_local())


@lru_cache(None)
def rod_make():
    return _bed(rod_local())


@lru_cache(None)
def cap_make():
    return _bed(cap_local())


@lru_cache(None)
def capa_make():
    return _bed(capa_local())


PARTS = [
    dict(file="158-base.stl", label="받침(종 모양 받침대, 원판 축 관, 발판 기둥, 가림턱, 한 몸)", count=1, make=base_make, pose="뒤판에 닿는 면을 바닥에 놓고 기둥이 위로 서게 뽑아요"),
    dict(file="158-disk.stl", label="원판(동전 주머니 다섯, 크랭크 기둥과 핀, 손잡이 구멍, 한 몸)", count=1, make=disk_make, pose="민 뒷면을 바닥에 놓고 크랭크 기둥이 위로 서게 뽑아요"),
    dict(file="158-treadle.stl", label="발판(허브, 봉 핀과 귀, 손잡이 구멍, 한 몸)", count=1, make=bar_make, pose="뒷면을 바닥에 놓고 허브와 핀이 위로 서게 뽑아요(귀 밑면이 50도 비탈)"),
    dict(file="158-rod.stl", label="연결봉(한쪽 눈에 열쇠 홈)", count=1, make=rod_make, pose="납작하게 눕혀 뽑아요"),
    dict(file="158-cap.stl", label="큰 빗장판(원판과 동전이 못 빠지게 막는 판)", count=1, make=cap_make, pose="편평한 뒷면을 바닥에 놓고 뽑아요"),
    dict(file="158-smallcap.stl", label="작은 누름판(크랭크 핀)", count=1, make=capa_make, pose="납작하게 눕혀 뽑아요"),
]


# ═════════════════ 학생에게 ═════════════════
def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{L} mm {c}개" for L, c in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()
BL_TXT = (round(backlash()[1][0], 1), round(backlash()[0][0], 1))
SWING = TILT_HI - TILT_LO
DZ = dead_zone(0.3)
DZ_TXT = (5 * round(max(v for (d, n), v in DZ.items() if n == "맨 위") / 5), 5 * round(max(v for (d, n), v in DZ.items() if n == "맨 아래") / 5))
SP, SP0 = need_speed(), need_speed(coin=False)

GUIDE = dict(
    principle="발판(발로 밟는 긴 막대)이 오르내리면 원판이 빙글빙글 돌아요. 옛날 발재봉틀이나 물레를 돌리던 방법이에요. "
              "발판과 원판 사이를 연결봉(두 부품을 잇는 짧은 막대)이 이어 줘요. 연결봉 한쪽은 원판의 크랭크 핀(축에서 비껴난 곳에 달린 핀)에, 다른 쪽은 발판 가운데 핀에 걸려 있어요. "
              f"발판이 한 번 오르내리면 원판은 꼭 한 바퀴 돌아요. 발판은 {SWING:.0f}도쯤 크게 흔들려요. "
              "그런데 발판이 맨 위와 맨 아래에 온 순간에는 연결봉이 원판 축 쪽으로 곧게 밀거나 당겨요. 그래서 아무리 밀어도 원판이 돌지 않아요. 이 자리를 죽은 점이라고 해요. "
              "무거운 원판이 돌던 기세로 죽은 점을 넘겨 줘요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 100원 동전 {N_COIN}개도 준비해요.",
        f"무대를 뒤로 눕혀요. 받침을 뒤판에 대요. {SK_AN} mm 꼬치 3개를 {'·'.join(H_ANCHOR)} 구멍에 꽂아요. 꼬치가 뒤판 뒤로 2 mm 나오게 밀어요. 받침의 굵고 둥근 관 속은 아직 비워 둬요.",
        f"원판을 받침 관에 끼워요. 크랭크 핀이 위를 봐요. 원판의 둥근 주머니 다섯 곳에 100원 동전을 {N_STACK}개씩 포개 넣어요.",
        f"큰 빗장판(문빗장처럼 가로질러 막는 판)을 원판 왼쪽에 놓아요. 트인 쪽이 오른쪽을 보고, 편평한 면이 원판을 보게 해요. 오른쪽으로 밀어 받침 관 끝의 홈에 끼워요. 가운데 구멍이 맞으면 {SK_O} mm 꼬치를 넣어 {H_O} 구멍에 꽂아요. 뒤판 뒤로 2 mm 나오게 밀어요. "
        "이제 빗장판도 원판도 동전도 빠지지 않아요. 원판이 가볍게 도는지 봐요.",
        f"책상에서 해요. 발판을 허브(볼록한 통)가 위로 오게 놓아요. {SK_HT} mm 꼬치를 발판 끝 구멍에 책상에 닿을 때까지 꽂아요. 이제 연결봉을 끼워요. 발판을 허브가 오른쪽에 오게 놓고, 연결봉이 핀에서 아래로 뻗게 들어요. "
        "이 방향에서만 연결봉의 열쇠 홈(열쇠 구멍처럼 옆으로 파인 홈)이 핀 끝의 귀(작은 혀)를 지나요. 끝까지 내린 다음, 연결봉을 허브 쪽을 지나 위로 돌려요. 이제 빠지지 않아요.",
        "발판과 연결봉을 함께 들어 무대로 옮겨요. 발판의 허브 구멍은 받침의 발판 기둥에, 연결봉의 위 구멍은 원판의 크랭크 핀에 맞춰요. 원판을 조금씩 돌리면 두 구멍이 함께 맞아요. 앞에서 뒤로 곧게 밀어 끼워요.",
        f"{SK_Q} mm 꼬치를 발판 기둥 끝의 옆 구멍에 오른쪽에서 밀어 넣어요. 기둥 양쪽으로 똑같이 나오게 해요. 이 꼬치가 빗장이 되어 발판이 앞으로 빠지지 않아요.",
        f"{SK_HA} mm 꼬치를 크랭크 핀 구멍에 끝까지 꽂아요. 작은 누름판을 끼워 핀 끝에 닿을 때까지 눌러요. 이 꼬치는 원판을 손으로 돌리는 손잡이예요. 무대를 다시 세워요.",
        "먼저 원판 손잡이를 작은 누름판 가까이에서 두 손가락으로 쥐고 천천히 돌려요. 꼬치 끝을 옆으로만 밀면 원판이 기울어 뻑뻑해요. 원판이 돌면 발판이 저절로 오르내려요. 이제 손잡이를 힘껏 돌려 놓고 손을 떼요. 곧바로 발판 끝 꼬치를 잡고 원판 움직임에 맞춰 위아래로 가볍게 밀어요. 맨 위와 맨 아래에서는 힘을 빼요. "
        f"1초에 {max(1, round(SP[0.2])):d}바퀴에서 {round(SP[0.3]):d}바퀴쯤으로 빠르게 돌아야 끊기지 않아요. 멈추면 원판 손잡이로 다시 돌려요. 도는 동안 발판과 연결봉과 원판 사이에 손가락을 넣지 않아요.",
    ],
    ask=["발판을 아주 천천히 밀어 보세요. 어디에서 원판이 멈추나요? 그때 연결봉과 크랭크 핀과 원판 축은 어떤 모양으로 놓여 있나요?",
         "동전을 모두 빼고 다시 해 보세요. 발판으로 돌리기가 더 쉬운가요, 어려운가요? 진짜 발재봉틀의 바퀴는 왜 무거울까요?"],
    simplify=[
        f"크기는 모델(책의 기계를 본뜬 3D 설계)과 같아요. 모델 값에 50 mm 를 곱했어요. 원판 지름은 80 mm, 크랭크 반지름은 33 mm, 연결봉은 47.25 mm, 발판은 124 mm 예요. 다만 전체를 {O[1] - 1.75 * U:g} mm 올렸어요. 원판 축을 구멍에 맞추고, 내려온 발판과 바닥판 사이에 손가락이 끼지 않게 하려고요.",
        f"출력한 원판은 가벼워요. 그래서 원판에 주머니를 파고 100원 동전 {N_COIN}개를 넣었어요. 계산해 보면 발판만으로 죽은 점을 넘으려면 1초에 {SP[0.2]:.1f}바퀴에서 {SP[0.5]:.1f}바퀴로 돌고 있어야 해요. 동전이 없으면 {SP0[0.2]:.1f}바퀴에서 {SP0[0.5]:.1f}바퀴로 더 빨라야 해요. 원래 그림의 원판은 앞이 민 판이에요.",
        "원래 그림에는 손잡이가 없어요. 발로 밟는 자리에 꼬치를 꽂아 손으로 밀게 했어요. 크랭크 핀에도 꼬치를 꽂았어요. 돌리기 시작할 때나 죽은 점에서 멈췄을 때 쓰는 손잡이예요.",
        "종 모양 받침대의 목은 원래보다 넓어요. 원판 뒤에 들어가는 얇은 판이라 넓어야 튼튼해요. 대부분 원판에 가려져요.",
        "원래 그림에서는 발판 축을 앞에서 귀(고리 달린 작은 받침)가 잡아요. 여기서는 받침과 한 몸인 기둥에 발판을 끼우고, 꼬치 하나를 기둥에 가로질러 막았어요. 기둥을 길게 해서 발판 끝을 앞으로 당겨도 덜 기울어요.",
        "연결봉은 원래 그림보다 훨씬 넓은 판이에요. 발판과 연결봉은 가위처럼 벌어졌다 오므라들어요. 연결봉이 넓으면 가위 안쪽 깊은 곳에 손가락이 못 들어가고, 바깥쪽에서도 세게 물리지 않아요. 받침에는 원판 오른쪽 아래를 두르는 가림턱(손가락을 막는 두꺼운 턱)을 더했어요. 원판과 발판 사이로 손가락이 들어가지 않게 하려고요.",
        f"구멍과 핀 사이에는 종이 한두 장만큼 틈이 있어요. 그래서 원판을 꽉 잡고 있어도 발판 끝은 위아래로 {BL_TXT[0]:g}에서 {BL_TXT[1]:g} mm 쯤 헛돌아요. 작은 틈 네 곳이 긴 발판 끝에서 커져 보이는 거예요.",
    ],
    note="모든 부품은 그림의 자세 그대로 뽑아요. 서포트(허공에 뜬 곳을 받치는 기둥)는 필요 없어요. 핀과 기둥에 손 힘이 걸려요. 그래서 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 30퍼센트 이상으로 해요. "
         "꼬치 굵기가 가게마다 달라요. 먼저 시험 조각으로 구멍을 골라요. 누름판이 헐거우면 꼬치에 실 한 가닥을 감아 끼워요.",
)


# ═════════════════ 검사 ═════════════════
def pairs_worst(d, skip=lambda a, b: False):
    ks, w, wh, n = list(d), 0.0, "", 0
    for i, a in enumerate(ks):
        for b in ks[i + 1:]:
            if {a, b} == {"뒤판", "바닥판"} or skip(a, b):       # 뒤판은 바닥판 홈에 꽂혀 있음(무대 부품)
                continue
            n += 1
            v = hit(d[a], d[b])
            if v > w:
                w, wh = v, f"{a}·{b}"
    return w, wh, n


def _shift(p, c, ax, th):
    """점 p 가 점 c 를 지나는 ax 방향 축 둘레로 th 도 기울 때 옮겨 가는 거리"""
    u = np.array([math.cos(ax * DEG), math.sin(ax * DEG), 0.0])
    v = np.array(p, float) - np.array(c, float)
    t = th * DEG
    return v * math.cos(t) + np.cross(u, v) * math.sin(t) + u * np.dot(u, v) * (1 - math.cos(t)) - v


@lru_cache(None)
def lean_statics():
    """큰 빗장판이 앞으로 밀려 관 끝 비탈에 걸린 모습(원판이 가장 많이 기울 수 있는 때)"""
    d = dict(statics())
    d["큰 빗장판"] = d["큰 빗장판"].translate((0.0, 0.0, BAR_UP - 0.02))
    return d


@lru_cache(None)
def disk_lean(a, ax, sd):
    """원판(각 a 도)이 ax 방향 축 둘레로 실제로 기울 수 있는 끝: 앞뒤로 어디에 놓아도 받침 앞면이나 큰 빗장판 뒷면에 걸리기 바로 앞까지(입체로 반씩 좁혀 찾음). 돌려줌 (각, 앞뒤 자리)"""
    cd, st, d0 = (*O, Z_DM), lean_statics(), _place(disk_local(), a, *O)
    lo, hi, z0 = 0.0, math.degrees(2 * CLR / (D1 - D0)), 0.0
    for _ in range(7):
        th = (lo + hi) / 2
        m = _tilt(d0, cd, ax, sd * th)
        z1, z2 = -(D0 - Z_B), DISC_FWD + 0.2                              # 받침에서 막 떨어지는 앞뒤 자리를 찾고, 거기서 빗장판에 안 걸리면 됨
        for _k in range(8):
            z = (z1 + z2) / 2
            z1, z2 = (z1, z) if hit(m.translate((0, 0, z)), st["받침"]) < TOL_V / 10 else (z, z2)
        ok = z2 if hit(m.translate((0, 0, z2)), st["큰 빗장판"]) < TOL_V / 10 else None
        if ok is None:
            hi = th
        else:
            lo, z0 = th, ok
    return lo, z0


def tilted(phi, ax_d, th_d, ax_b, th_b, dz_b):
    """원판과 발판이 구멍 틈만큼 기운 모습. 연결봉은 옮겨 간 두 핀을 이어 다시 놓고, 두 핀의 앞뒤 차이만큼 기울임(봉 핀에서 노는 0.35 는 뺌)"""
    cd, cb = (*O, Z_DM), (*Q, (B0 + HUB_T) / 2)
    dz_d = disk_lean(round(phi / DEG), ax_d, 1 if th_d > 0 else -1)[1]
    t0 = kin(phi)
    sh = _shift((*t0["A"], Z_RM), cd, ax_d, th_d)
    t = kin(phi, {"O": (sh[0], sh[1])})
    m = movers(t0)
    d = {k: _tilt(v, cd, ax_d, th_d).translate((0, 0, dz_d)) for k, v in m.items() if k.startswith("동전") or k in ("원판", "원판 손잡이 꼬치", "작은 누름판")}
    for k in ("발판", "발판 손잡이 꼬치"):
        d[k] = _tilt(movers(t)[k], cb, ax_b, th_b).translate((0, 0, dz_b))
    za = sh[2] + dz_d
    dz = _shift((*t["T"], Z_RM), cb, ax_b, th_b)[2] + dz_b - za
    st = lean_statics()
    best = (1e9, None, 0.0, "")
    # 연결봉은 두 끝에서 앞뒤로(up: 크랭크 핀 쪽) 조금 놀므로(어깨·누름판·귀 사이) 스스로 놓일 수 있는 자리를 찾음: 끝에서 뒤처지는 양과 제 길이 둘레로 비틀린 각
    poses = [(up, lag, roll) for up in (0.0, 0.1, -0.1, 0.2, -0.2, 0.3, -0.3) for lag in (0.1, 0.2, 0.3, 0.0, 0.4, -0.1, -0.2, 0.45, -0.3, -0.4, -0.45) for roll in (0.0, 0.5, -0.5, 1.0, -1.0, 1.5, -1.5, 2.0, -2.0)]
    for up, lag, roll in poses:
        sl = math.degrees(math.asin((dz - up - math.copysign(lag, dz)) / ROD))
        if abs(sl) > TILT_R:
            continue
        r = _place(rod_local().translate((0, 0, -Z_RM)).rotate((roll, 0, 0)).rotate((0, -sl, 0)).translate((0, 0, Z_RM + za + up)), t["rod"] / DEG, *t["A"])
        v, k = max((hit(r, m_), k_) for k_, m_ in list(d.items()) + list(st.items()))
        if v < best[0]:
            best = (v, r, abs(sl), k)
        if v < TOL_V / 10:
            break
    d["연결봉"] = best[1]
    return d, best[2]


JOINTS = {frozenset(p) for p in (("원판", "받침"), ("원판", "큰 빗장판"), ("발판", "받침"), ("발판", "발판 빗장 꼬치"), ("연결봉", "발판"), ("연결봉", "원판"), ("연결봉", "작은 누름판"), ("원판", "원판 손잡이 꼬치"),
                                       ("원판", "작은 누름판"), ("작은 누름판", "원판 손잡이 꼬치"), ("발판", "발판 손잡이 꼬치"), ("연결봉", "원판 손잡이 꼬치"))}     # 본디 맞닿는 짝


@lru_cache(None)
def tilt_scan():
    """돌려줌: (가장 큰 겹침, 어디, 자세 수, 연결봉 기울기 최대, 맞닿는 짝 밖에서 가장 가까운 거리, 어디)"""
    st = lean_statics()
    w, wh, n, rmax, near, nw = 0.0, "", 0, 0.0, 9.0, ""
    k = 0.97
    for a in range(0, 360, 30):
        for ax in (0.0, 45.0, 90.0, 135.0):
            for sd in (1, -1):
                for sb in (1, -1):
                    d, r = tilted(a * DEG, ax, sd * disk_lean(a, ax, sd)[0], ax, sb * TILT_Q * k, (UP_Q - DN_Q) / 2)
                    rmax = max(rmax, r)
                    mv = [x for x in d if not x.startswith("동전")]
                    for i, x in enumerate(mv):
                        for y in mv[i + 1:] + list(st):
                            q = d.get(y) or st[y]
                            if frozenset((x, y)) not in JOINTS and _bb_hit(d[x], q, 2.0):
                                g = float(d[x].min_gap(q, 2.0))
                                if g < near:
                                    near, nw = g, f"{x}·{y}({a}도)"
                    d.update(st)
                    v, q, m = pairs_worst(d, lambda x, y: (x in STATIC and y in STATIC) or (x.startswith("동전") and y.startswith("동전")))
                    n += 1
                    if v > w:
                        w, wh = v, f"{q}({a}도)"
    return w, wh, n, rmax, near, nw


@lru_cache(None)
def play_scan():
    """축 둘이 틈의 거의 끝(0.13)까지 옆으로 어긋나고 부품이 앞뒤로 끝까지 밀린 모습"""
    st, w, wh, n = statics(), 0.0, "", 0
    e = CLR - 0.02
    for a in range(0, 360, 30):
        for k in range(8):
            u = polar(e, 45.0 * k)
            v = polar(e, 45.0 * k + 180.0 * (k % 2))
            t = kin(a * DEG, {"O": u, "Q": v})
            d = movers(t)
            s = 1 if k % 2 else -1
            zd, zb = (ZC_O - D1 if s > 0 else D0 - Z_B) - 0.02, (UP_Q if s < 0 else DN_Q) - 0.02
            for q in list(d):
                d[q] = d[q].translate((0, 0, -s * zb if q.startswith("발판") else s * zd * (1 if q != "연결봉" else 0.5)))
            d.update(st)
            x, y, _ = pairs_worst(d, lambda p, q: p in STATIC and q in STATIC)
            n += 1
            if x > w:
                w, wh = x, f"{y}({a}도)"
    return w, wh, n


@lru_cache(None)
def hold_report():
    """앞으로 당겨도 모양으로 막히는지(n157 방식, 한 바퀴 30도마다 입체를 실제로 옮김). 돌려줌: ({무엇: 걸리는 부피의 최솟값}, 동전이 기울 수 있는 각, 놀음만큼 갔을 때의 겹침)"""
    st, out = statics(), {}
    up = lambda m, z: m.translate((0.0, 0.0, float(z)))   # noqa: E731
    lat, bas, axl, crs = st["큰 빗장판"], st["받침"], st["원판 축 꼬치"], st["발판 빗장 꼬치"]
    free = max(hit(up(lat, BAR_UP - 0.02), bas), hit(up(lat, BAR_UP - 0.02), axl))

    def low(key, *v):
        out[key] = min(out.get(key, 1e9), *v)
    for a in range(0, 360, 30):
        m = movers(kin(a * DEG))
        free = max(free, hit(up(m["원판"], DISC_FWD - 0.02), up(lat, BAR_UP)), hit(up(m["원판"], DISC_FWD - 0.02), bas), hit(up(m["발판"], UP_Q - 0.02), crs), hit(up(m["발판"], UP_Q - 0.02), bas))
        low("원판이 앞으로 가면 큰 빗장판에", *(hit(up(m["원판"], DISC_FWD + z), up(lat, BAR_UP)) for z in (0.3, 1.0, 2.0)))
        low("발판이 앞으로 가면 가로지른 꼬치에", *(hit(up(m["발판"], UP_Q + z), crs) for z in (0.3, 1.0, 2.0)))
        low("연결봉 위가 앞으로 가면 작은 누름판에", hit(up(m["연결봉"], 1.0), m["작은 누름판"]))
        low("연결봉 아래가 앞으로 가면 봉 핀 귀에", hit(up(m["연결봉"], 1.2), m["발판"]))
    low("빗장판이 앞으로 가면 관 끝 비탈에", *(hit(up(lat, BAR_UP + z), bas) for z in (0.2, 0.6, 1.2, 1.8)))
    low("빗장판이 옆으로 가면 원판 축 꼬치에", *(hit(lat.translate((x, 0.0, 0.0)), axl) for x in (0.4, 1.0, 2.0, 3.0, -0.4, -1.0, -2.0, -3.0)))
    low("가로지른 꼬치가 앞으로 가면 기둥 구멍에", *(hit(up(crs, z), bas) for z in (0.3, 1.0, 2.0)))
    # 동전: 맨 앞 동전을 바깥으로 붙이고, 누름판 가장자리를 딛고 바깥쪽이 들리게 가장 크게 기울인 다음 바깥으로 1 mm 밀어 봄
    # 빗장판은 멈춰 있고 동전은 돌므로, 빗장판의 뚫린 길이 동전 앞에 올 때까지 여러 각에서 봄
    d, base = disk_local(), coins_local()[(N_POCK // 2) * N_STACK]
    c1, th_max, stay = _cyl(COIN_D / 2, 0.0, COIN_T, 0, 0, 96), 0.0, 1e9
    for turn in (0, 90, 150, 165, 180, 195, 270):
        cap = cap_local().rotate((0.0, 0.0, float(turn))).translate((0, 0, ZC_O + BAR_UP))
        best = (0.0, 1e9)
        for th in np.arange(0.0, 30.0, 0.5):
            ok = False
            for z in np.arange(D1 - POCK, D1 + 4.0, 0.1):
                c = c1.translate((0, 0, -COIN_T / 2)).rotate((0, th, 0)).translate((-(CO_R + 0.2), 0, z))
                if hit(c, d) + hit(c, cap) + hit(c, base) < 1e-3:
                    ok, best = True, (th, hit(c.translate((-1.0, 0, 0)), d))
            if not ok:
                break
        th_max, stay = max(th_max, best[0]), min(stay, best[1])
    out["동전이 기울어 바깥으로 가면 주머니 벽에"] = stay
    return out, th_max, free


def rows_motion():
    rows = []
    holes = (H_O,) + H_ANCHOR
    lo = [1e9, 1e9]
    hi = [-1e9, -1e9]
    for a in range(0, 360, 5):
        for m in [*movers(kin(a * DEG)).values(), base_solid()]:
            b = m.bounding_box()
            lo, hi = [min(lo[i], b[i]) for i in (0, 1)], [max(hi[i], b[i + 3]) for i in (0, 1)]
    ok = all(K.name_of(*K.hole(h)) == h for h in holes) and lo[0] > K.BOARD_X[0] and hi[0] < K.BOARD_X[1] and hi[1] < K.BOARD_Y[1] and lo[1] > K.BASE_TOP
    rows.append(K.row("자리: 받침을 붙잡는 꼬치 넷이 뒤판 구멍 위에 있고, 도는 내내 모든 부품이 뒤판 안, 바닥판 위", ok,
                      f"원판 축 {H_O}({O[0]:g}, {O[1]:g}), 발판 축은 받침 한 몸 기둥({Q[0]:g}, {Q[1]:g}), 붙잡는 꼬치 {'·'.join(H_ANCHOR)}. 가로 {lo[0]:.1f}에서 {hi[0]:.1f}, 세로 {lo[1]:.1f}에서 {hi[1]:.1f}(뒤판 양쪽 115, 위 173, 바닥판 윗면 8)"))
    ms = measured()
    rows.append(K.row("원본과 같은 치수(만든 입체를 잘라 재어 50 으로 나눔, 모델 단위 0.003 이내)", all(abs(v - MODEL_DIM[k]) < 0.003 for k, v in ms.items()),
                      ", ".join(f"{k} {v:.3f}(모델 {MODEL_DIM[k]:.3f})" for k, v in ms.items())))
    s = sweep()
    d = [s[(i + 1) % N_F]["tilt"] - s[i]["tilt"] for i in range(N_F)]
    turns = sum(1 for i in range(N_F) if d[i] * d[i - 1] < 0)
    gap = max(abs(math.dist(t["A"], t["T"]) - ROD) + abs(math.dist(t["T"], Q) - LB_) for t in s)
    up, dn = dead_points()
    rows.append(K.row("원본과 같은 움직임: 원판 한 바퀴에 발판이 꼭 한 번 오르내리고, 흔들리는 폭이 모델 값(아래로 3.0도에서 위로 45.7도)과 0.1도 안에서 같음. 한 바퀴 내내 막히지 않음(연결봉과 발판이 일직선이 되지 않음)",
                      turns == 2 and abs(TILT_LO + 2.99) < 0.1 and abs(TILT_HI - 45.71) < 0.1 and gap < 1e-6 and min(t["gam"] for t in s) > 15 * DEG and max(t["gam"] for t in s) < 165 * DEG,
                      f"발판 기울기 {TILT_LO:.2f}도에서 {TILT_HI:.2f}도, 방향이 바뀌는 곳 {turns}곳(원판 {up:.1f}도와 {dn:.1f}도), 연결봉과 발판 사이 각 {min(t['gam'] for t in s) / DEG:.1f}도에서 {max(t['gam'] for t in s) / DEG:.1f}도, 마디 이음 어긋남 {gap:.1e}".replace("e-", " 곱하기 10의 마이너스 ")))
    return rows


def rows_force():
    rows = []
    lm = lock_mu()
    rows.append(K.row(f"원판 손잡이로 돌릴 때 잠기지 않음: 네 마디(원판 축, 크랭크 핀, 봉 핀, 발판 축) 모두 같은 마찰 계수(봉이 밀어 젖혀진 원판이 받침 앞면과 빗장판에 닿는 마찰, 발판 허브 구멍 두 끝이 따로 눌리는 마찰까지), 발판 끝을 손 10 뉴턴이 거스를 때, 두 방향 한 바퀴 0.5도마다. 잠기기 시작하는 값이 {LOCK_NEED:.3f} 이상", lm >= LOCK_NEED, f"잠기기 시작하는 마찰 계수 {lm:.2f}"))
    # 발판이 원판을 돌림
    w = weights()
    txt, ok = [], True
    for mu in MUS:
        dz = dead_zone(mu)
        gain = min(sum(drive_table(mu, dr, 2.0)) * 2 * math.pi / N_F for dr in (1, -1))
        ok = ok and gain > 0 and SP[mu] < SP0[mu]
        txt.append(f"마찰 {mu:g}: 안 도는 자리 맨 위 둘레 {max(v for (d_, n), v in dz.items() if n == '맨 위'):.0f}도·맨 아래 둘레 {max(v for (d_, n), v in dz.items() if n == '맨 아래'):.0f}도, 넘는 데 드는 빠르기 1초에 {SP[mu]:.2f}바퀴(동전 없으면 {SP0[mu]:.2f}), 한 바퀴에 남는 일 {gain:.0f} 뉴턴mm")
    in_txt = f"{SP[0.2]:.1f}바퀴에서 {SP[0.5]:.1f}바퀴" in GUIDE["simplify"][1]
    rows.append(K.row(f"원본처럼 발판이 원판을 돌림: 손이 발판 끝을 2 뉴턴으로 밀고, 밀면 오히려 원판을 붙잡는 자리(맨 위·맨 아래 둘레)에서는 힘을 뺀다고 볼 때(무게와, 젖혀진 원판이 비비는 마찰까지), 원판이 도는 기세로 죽은 점을 넘고 한 바퀴마다 얻는 일이 잃는 일보다 큼. 동전이 필요한 빠르기를 낮춤. 학생 글의 숫자와 같음", ok and in_txt,
                      "; ".join(txt) + f". 원판 무게 {w['disk']:.0f} g(동전 {N_COIN * COIN_G:.0f} g), 관성 {w['J']:.0f} g 제곱mm(동전 몫 {w['coin_J']:.0f}). 천천히 밀면 죽은 점에서 멈추므로 원판 손잡이로 넘김(원본도 원판의 기세에 기댐)"))
    st = stress_rows()
    rows.append(K.row(f"부러지지 않음: 한 손이 원판(또는 발판)을 10 뉴턴으로 돌리는데 다른 손이 10 뉴턴까지 버틸 때(마찰 0·0.2·0.3·0.5, 두 방향, 1도마다, 죽은 점 포함)와 두 손잡이에 손 10 뉴턴을 10 방향으로 바로 댈 때. 한도: 층 사이 {LIM_X:.2f}, 층과 나란한 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f}(1 제곱mm 에 뉴턴)",
                      all(v <= lim for _, v, lim in st), ", ".join(f"{k} {v:.1f}(한도 {lim:.1f})" for k, v, lim in st)))
    cp, cw = cap_worst()
    ok = HAND < PEG_LIM and 2 * HUB_Q * math.tan(TILT_Q * DEG) < UP_Q + DN_Q
    rows.append(K.row(f"손잡이를 앞으로 10 뉴턴으로 당기는 힘의 길에 마찰로만 버티는 곳은 손잡이 꼬치 끼움뿐(뽑히기 시작하는 힘을 1.1 로 나눈 {PEG_LIM:.1f} 뉴턴 아래)", ok,
                      f"원판 손잡이: 꼬치 끼움 10 뉴턴, 원판, 큰 빗장판(가장 나쁘게 젖혀질 때 {cp:.1f} 뉴턴, {cw}), 받침 관 끝 비탈, 받침, 뒤판 꼬치 넷. 발판 손잡이: 꼬치 끼움 10 뉴턴, 발판, 기둥을 가로지른 꼬치, 받침. "
                      f"발판이 구멍 틈만큼 기울어도 허브 앞뒤가 움직이는 거리 {2 * HUB_Q * math.tan(TILT_Q * DEG):.2f} mm 가 앞뒤 놀음 {UP_Q + DN_Q:.2f} mm 보다 작아서, 젖히는 힘은 기둥이 받고 가로지른 꼬치는 앞으로 당기는 힘만 받음. 작은 누름판은 연결봉만 막아서 손 힘이 안 감"))
    pg = {k: v for k, v in peg_worst().items() if k[0] != "_"}
    rows.append(K.row(f"받침이 뒤판에서 안 들뜸: 받침 둘레의 어느 변을 축으로 들리려 해도 꼬치 하나를 뽑는 힘이 {PEG_LIM:.1f} 뉴턴 아래(두 손잡이 12자리씩 10 방향, 두 손이 서로 버틸 때)", max(pg.values()) < PEG_LIM, ", ".join(f"{k} {v:.1f}" for k, v in pg.items()) + " 뉴턴"))
    (b1, a1), (b0, a0) = backlash()
    ps, dif, k0, k1 = play_solid()
    rows.append(K.row("헛도는 양을 입체로 재고 학생 글에 같은 숫자를 적음(원판을 꽉 잡고 발판 끝을 위아래로 밀 때, 마디 넷의 틈을 가장 나쁜 쪽으로 다 씀)", dif < 0.4 and f"{b0:.1f}에서 {b1:.1f} mm".replace(".0", "") in GUIDE["simplify"][6].replace(".0", ""),
                      f"입체를 어디든 파고들 때까지 옮겨 잰 거리(30도마다) {min(ps)[0]:.1f} mm(원판 {min(ps)[1]}도)에서 {max(ps)[0]:.1f} mm(원판 {max(ps)[1]}도), 셈한 값과 가장 크게 {dif:.2f} mm 다름(셈한 틈의 {k0:.2f}배에서 {k1:.2f}배까지 가서 걸림). "
                      f"5도마다 셈하면 {b0:.1f} mm(원판 {a0}도)에서 {b1:.1f} mm(원판 {a1}도). 틈은 한쪽 {CLR:g} mm, 열쇠 홈 쪽으로는 {_notch_slack(T_NOTCH):.2f} mm"))
    need = {mu: side_need(mu) for mu in (0.3, 0.5)}
    push = {mu: HAND * (CR - mu * side_arm(Z_NEAR)) for mu in need}
    rows.append(K.row(f"손가락 하나로 원판 손잡이를 옆으로만 밀어 원판이 기울어도 안 잠김(작은 누름판 가까이를 밀 때 잠기기 시작하는 마찰 {SIDE_NEED:g} 이상), 1초에 두 바퀴로 돌릴 힘이 남음(마찰 0.3·0.5)",
                      side_lock(Z_NEAR) >= SIDE_NEED and all(push[mu] > 1.1 * need[mu][0] for mu in need) and side_lock_bar() >= SIDE_NEED and "누름판 가까이" in GUIDE["steps"][8],
                      f"잠기기 시작하는 마찰: 누름판 가까이(높이 {Z_NEAR:.1f} mm) {side_lock(Z_NEAR):.3f}, 꼬치 끝({Z_HA:.1f} mm) {side_lock(Z_HA):.3f}, 발판 손잡이 끝 {side_lock_bar():.2f}. 원판 꼬치 끝 값은 {SIDE_NEED:g} 에 못 미쳐서 학생 글에 누름판 가까이를 두 손가락으로 쥐라고 적음. "
                      f"누름판 가까이를 10 뉴턴으로 밀 때 남는 돌림힘 {push[0.3]:.0f}·{push[0.5]:.0f}, 무게·마찰과 1초 두 바퀴의 빨라짐(발판 끝 {need[0.3][1]:.0f} 미터 매 초 매 초)에 드는 돌림힘 {need[0.3][0]:.0f}·{need[0.5][0]:.0f} 뉴턴밀리미터"))
    return rows


def rows_solid():
    rows = []
    w, wh, n = 0.0, "", 0
    for a in range(0, 360, 10):
        v, q, m = pairs_worst(all_solids(kin(a * DEG)))
        n = m
        if v > w:
            w, wh = v, f"{q}({a}도)"
    rows.append(K.row("부품끼리 겹침 0: 부품·동전·꼬치·뒤판·바닥판을 쌍마다 따로(한 바퀴 10도마다)", w < TOL_V, f"한 자세에 {n}쌍, 가장 큰 겹침 {w:.4f} 세제곱 mm {wh}"))
    w, wh, n = play_scan()
    rows.append(K.row("축이 틈의 끝까지 옆으로 어긋나고(원판·발판이 같은 쪽과 반대쪽, 8방향) 앞뒤로도 끝까지 밀려도 어디에도 안 닿음(마디 쌍도 빼지 않음)", w < TOL_V, f"{n}자세, 가장 큰 겹침 {w:.4f} 세제곱 mm {wh}"))
    w, wh, n, r, near, nw = tilt_scan()
    rows.append(K.row("틈만큼 기울어도 본디 맞닿는 짝 밖의 부품끼리는 0.3 mm 이상 떨어지고, 맞닿는 짝은 파고들지 않음(원판은 받침 앞면이나 큰 빗장판에 닿아 더 못 기우는 데까지, 발판은 허브 구멍 틈의 끝까지 네 방향 양쪽으로 함께 또는 반대로 실제로 기울이고, 연결봉은 옮겨 간 두 핀을 잇고 앞뒤로 노는 범위 안에서 놓일 자리를 찾음)", w < TOL_V and r < TILT_R and near >= 0.3,
                      f"{n}자세, 맞닿는 짝 밖에서 가장 가까운 거리 {near:.2f} mm {nw}(2 mm 넘게 먼 것은 안 셈), 가장 큰 겹침 {w:.4f} 세제곱 mm {wh}. 기울기 원판 {max(disk_lean(a, x, s_)[0] for a in range(0, 360, 30) for x in (0.0, 45.0, 90.0, 135.0) for s_ in (1, -1)):.2f}도, 발판 {TILT_Q:.2f}도(허브 길이 {HUB_T - B0:g}), "
                      f"연결봉 {r:.2f}도(핀 구멍에서 걸리기 전까지 기울 수 있는 {TILT_R:.2f}도 안이라 핀에 안 박힘). 닿아 도는 면의 마찰은 잠김 셈에 넣음"))
    ho, th, fr = hold_report()
    ins, ew = ear_report()
    rows.append(K.row("손으로 당기거나 젖혀도 안 빠짐: 뻑뻑한 끼움이 아니라 모양이 막음(입체를 실제로 앞으로·옆으로 옮겨 봄, 한 바퀴 30도마다). 연결봉 귀는 일하는 각에서 멀리 떨어진 각에서만 빠지고 조립한 뒤에는 그 각에 갈 수 없음",
                      min(ho.values()) > 0.3 and fr < TOL_V and ins < TOL_V and ew > 0.05 and min(abs(_wrap((T_KEY - r_) * DEG)) for r_ in T_REL) > 60 * DEG,
                      f"원판은 앞으로 {DISC_FWD:.1f} mm, 발판은 {UP_Q:.1f} mm 만 놀고(그때 겹침 {fr:.4f}) 더 가면 걸림(걸리는 부피의 가장 작은 값, 세제곱 mm): " + ", ".join(f"{k} {v:.1f}" for k, v in ho.items()) + f". 연결봉을 끼우는 각은 일하는 각의 끝에서 {min(abs(_wrap((T_KEY - r_) * DEG)) for r_ in T_REL) / DEG:.0f}도 떨어짐, 그 각에서 걸리는 부피 {ins:.4f}. 동전이 기울 수 있는 각 {th:.1f}도"))
    tips = {"원판 축": SK_BACK + SK_O, "붙잡는 꼬치": SK_BACK + SK_AN, "원판 손잡이": HB0 + SK_HA, "발판 손잡이": B0 + SK_HT}
    ok = max(tips.values()) <= TIP and tips["원판 축"] < B0 - 1.5 and tips["원판 축"] >= ZC_O + CAP_T + 1.0 and SK_Q / 2 >= POST_Q + 3.0 and tips["붙잡는 꼬치"] < Q_SH - 4 and D1 < B0 and B1 < R0
    rows.append(K.row("앞뒤 쌓기가 원본과 같은 차례(받침대, 원판, 발판, 연결봉)이고 꼬치 끝은 뒤판 앞 60 mm 안. 발판이 원판 축 꼬치 앞을 지나감", ok,
                      f"원판 {D0:g}에서 {D1:g}, 큰 빗장판 {ZC_O:g}에서 {HEAD_TOP:g}, 발판 {B0:g}에서 {B1:g}, 연결봉 {R0:g}에서 {R1:g}. 꼬치 앞끝 " + ", ".join(f"{k} {v:.1f}" for k, v in tips.items())))
    ap = assembly_path()
    rows.append(K.row("조립 순서가 입체 경로로 됨(무대를 눕히고 모두 위에서 곧게 내려 끼움, 연결봉은 책상에서 끼운 뒤 허브 쪽을 지나 돌림)", max(v for _, v in ap) < TOL_V, ", ".join(dict.fromkeys(k.split(" 1")[0] if k.startswith("동전") else k for k, _ in ap)).replace("동전 2, 동전 3, 동전 4, 동전 5, 동전 6, 동전 7, 동전 8, 동전 9, ", "") + f": 겹침 가장 큼 {max(v for _, v in ap):.4f} 세제곱 mm"))
    return rows


def rows_hand():
    rows = []
    fs = finger_scan()
    gr = {"원판 손잡이": (CR, A_TOP - HB0, HB0 + SK_HA), "발판 손잡이": (HX, HT_TOP - B0, B0 + SK_HT)}
    rows.append(K.row(f"손잡이 둘: 축에서 18 mm 이상, 구멍에 8 mm 이상 물림, 꼬치 끝은 뒤판 앞 60 mm 안, 손가락(지름 16 mm 원기둥이 꼬치 끝 15 mm 를 감쌈)이 한 바퀴 내내(5도마다) 모든 부품·꼬치·뒤판·바닥판·다른 손가락에서 {FING_GAP:g} mm 이상",
                      all(v[0] >= 18 and v[1] >= 8 and v[2] <= TIP for v in gr.values()) and min(v[0] for v in fs.values()) >= FING_GAP,
                      "; ".join(f"{k}: 축에서 {gr[k][0]:g}, 물림 {gr[k][1]:.1f}, 끝 {gr[k][2]:.1f}, 가장 가까운 것 {fs[k][1]} {fs[k][0]:.1f}" for k in gr)))
    pn = pinch()
    top = sorted(pn.items(), key=lambda e: -e[1][1])
    rows.append(K.row(f"손가락 끼임(지름 16 mm 손가락, 손 10 뉴턴, n130 의 기준을 점마다): 부품 윤곽의 모든 점에서, 거기 들어갈 수 있던 손가락이 닫히는 틈에 4분의 1 눌린 자리(틈 12 mm)에서 누르는 힘이 {PINCH_LIM:.1f} 뉴턴(아파지기 시작하는 140 의 4분의 1 을 1.1 로 나눔) 아래",
                      top[0][1][1] < PINCH_LIM, f"윤곽 점 2 mm 마다, 1도마다, 두 방향, 두 손잡이 가운데 센 쪽, 마디 마찰 {NIP_MU:g}. 손가락이 끼일 수 있는 짝마다 가장 센 힘(뉴턴): " + ", ".join(f"{a}·{b} {v:.0f}(원판 {at}도)" for (a, b), (_, v, at) in top)
                      + f". 끼일 수 있는 자리는 모두 {sum(v[0] for v in pn.values())}곳. 나머지 짝은 손가락이 못 들어가거나 틈이 12 아래로 안 닫힘"))
    return rows


def rows_print():
    rows, wl = [], {}
    for p in PARTS:
        wl[p["label"].split("(")[0]] = thin_scan(p["make"]())
    fl = {"원판 주머니 바닥": D1 - POCK - D0, "손잡이 구멍 바닥": HB0 - D0, "받침 얇은 판": Z_B, "큰 빗장판 혀": CAP_T, "혀 구멍 옆": TONG_HW - K.FIT_D / 2, "작은 누름판": CAPA_T, "연결봉": R1 - R0, "발판": B1 - B0, "발판 기둥 가로 구멍 옆": POST_Q - K.FIT_D / 2, "발판 기둥 가로 구멍 위": Q_TOP - QS_Z - K.FIT_D / math.sqrt(2)}
    rows.append(K.row("살 두께 2 mm 이상(부품마다 0.5 mm 높이로 자른 단면에서 2 mm 보다 얇은 곳의 넓이와 구멍 둘레 살, 바닥 두께)", all(a < 0.5 and w >= K.MIN_WALL for a, w in wl.values()) and min(fl.values()) >= K.MIN_WALL - 1e-9,
                      "구멍 둘레 가장 얇은 살 " + ", ".join(f"{k} {w:.2f}" for k, (a, w) in wl.items()) + ". 두께 " + ", ".join(f"{k} {v:.2f}" for k, v in fl.items())))
    ok, tx = True, []
    for p in PARTS:
        m = p["make"]()
        b = m.bounding_box()
        wt, one = _watertight(m), len(m.decompose()) == 1
        ok = ok and wt and one and max(b[3] - b[0], b[4] - b[1]) <= K.BED - 6 and abs(b[2]) < 1e-6
        tx.append(f"{p['label'].split('(')[0]} {b[3] - b[0]:.0f}·{b[4] - b[1]:.0f}·{b[5]:.1f}{'' if wt and one else ' 물샘'}")
    rows.append(K.row("STL 이 물샐틈없고 한 덩이(저장했다 다시 읽어 봄), 256 mm 출력판 안, 바닥 높이 0", ok, "가로·세로·높이 mm: " + ", ".join(tx)))
    br = {p["label"].split("(")[0]: bridge_span(p["make"]()) for p in PARTS}
    rows.append(K.row("서포트 없이 뽑힘: 층마다 아래 층 밖으로 나온 부분의 폭이 2 mm 아래(입체를 0.4 mm 마다 잘라 잼)", all(v[0] < 2.0 for v in br.values()), ", ".join(f"{k} {v[0]:.1f}" for k, v in br.items()) + " mm"))
    tot = {}
    for s_ in SKEWERS:
        tot[s_["len"]] = tot.get(s_["len"], 0) + s_["count"]
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상, 자르기 글의 길이·개수가 표와 같음, 뒤판 뒤로 2 mm 나옴, 단계 5에서 9개", all(k % 5 == 0 and k >= 15 for k in tot) and all(f"{k} mm {v}개" in GUIDE["steps"][0] for k, v in tot.items()) and SK_BACK == -K.BOARD_T - 2 and 5 <= len(GUIDE["steps"]) <= 9,
                      f"{CUT_TXT}, 고리 없음(빗장판과 가로지른 꼬치가 대신함), 단계 {len(GUIDE['steps'])}개"))
    return rows


def check():
    rows = rows_motion() + rows_force() + rows_solid() + rows_hand() + rows_print()
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + p["pose"] for p in PARTS] + [r_[0] + " " + r_[2] for r_ in rows]
    bad = [s for s in ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "e-", "MPa") if any(s in t for t in texts)]
    rows.append(K.row("학생 글과 검사 글에 화살표·곱셈·지름 기호·퍼센트 같은 기호가 없음", not bad, "없음" if not bad else f"있음: {bad}"))
    return rows


# ═════════════════ 그림 ═════════════════
PHI_FIG = -146.0 * DEG                   # 판화의 순간(핀이 왼쪽 아래, 발판이 거의 수평)
SKC, CPC, BASEC, DISKC, BARC, RODC, COINC = ("#c8a165", "#6b4f2a"), ("#dbe3ec", "#475569"), ("#fde3c4", "#b45309"), ("#fbbf77", "#b45309"), ("#a7d8c8", "#0f766e"), ("#bfd3f7", "#1d4ed8"), ("#d4d8dd", "#6b7280")


def front(m):
    """앞에서 본 모양: 높이마다 자른 단면의 합"""
    b = m.bounding_box()
    zs = list(np.arange(b[2] + 0.3, b[5] - 0.1, 1.0)) + [b[5] - 0.15]
    return unary_union([K.D.man_slice(m, float(z)) for z in zs])


def side(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


def draw_assembly():
    f = K.Fig(1200, 760)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "책 그림과 같은 순간이에요. 점선 = 발판이 가장 높이 올라간 때. 파란 이름 = 꼬치 구멍", "s", "start", px=True)
    f.at(400, 650, 3.05)
    xa, _, xb, _ = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 8, 2.4, "바닥판", "s", "end")
    t = kin(PHI_FIG)
    d = all_solids(t)
    f.path(front(d["받침"]), *BASEC, 1.0, 0.95)
    for h in H_ANCHOR:
        f.skewer_end(*K.hole(h), h, dy=-8.5 if h != "S3" else 5.0)
    f.path(front(d["원판"]), *DISKC, 1.1, 0.97)
    for i in range(N_POCK):
        f.path(front(d[f"동전 {i * N_STACK + 2}"]), *COINC, 0.8)
    f.path(front(d["큰 빗장판"]), *CPC, 0.9, 0.93)
    f.skewer_end(*O, H_O, dy=5.0)
    tm = max(sweep(), key=lambda q: q["tilt"])
    f.path(affinity.translate(affinity.rotate(K.D.man_project(bar_local()), 180.0 - tm["tilt"] / DEG, origin=(0, 0)), *Q), "none", "#0f766e", 1.0, 0.9, dash="5 4")
    f.path(front(d["발판"]), *BARC, 1.1, 0.95)
    f.path(front(d["연결봉"]), *RODC, 1.1, 0.92)
    f.path(front(d["작은 누름판"]), *CPC, 0.9)
    for k in ("원판 손잡이 꼬치", "발판 손잡이 꼬치", "발판 빗장 꼬치"):
        f.path(front(d[k]), *SKC, 0.8)
    A, T, H = t["A"], t["T"], t["H"]
    f.label(A[0], A[1], -78, 118, "원판 손잡이(꼬치)", "end")
    f.label(O[0] + 27, O[1] + 27, 50, 156, "원판(앞에 동전 주머니)", "start")
    f.label(O[0] + 8, O[1] + 18, 50, 142, "큰 빗장판(동전을 덮음)", "start")
    f.label(O[0] + 48 * math.cos(-62 * DEG), O[1] + 48 * math.sin(-62 * DEG), 50, 86, "가림턱(손가락을 막음)", "start")
    f.label((A[0] + T[0]) / 2, (A[1] + T[1]) / 2, -86, 78, "연결봉", "end")
    f.label(H[0], H[1], -79, 62, "발판 손잡이(꼬치)", "end")
    f.label(8, t["Q"][1] + 1, 50, 100, "발판", "start")
    f.label(Q[0], Q[1], 64, 70, "발판 축·가로지른 꼬치", "start")
    f.label(20, 16, 24, 11.5, "받침(한 몸)", "start")
    f.label(T[0], T[1], -76, 32, "봉 핀(귀로 잡힘)", "end")
    f.arc_arrow(O[0], O[1], R_D + 5, 100, 160)
    f.arc_arrow(Q[0], Q[1], HX + 8, 180 - TILT_LO - 6, 180 - TILT_HI + 6)
    f.text(-88, 134, "발판이 오르내려요", "s", "middle")
    f.text(820, 92, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(880, 650, 3.05)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    for k in ("원판 축 꼬치", "붙잡는 꼬치 1", "붙잡는 꼬치 2", "붙잡는 꼬치 3", "원판 손잡이 꼬치", "발판 손잡이 꼬치", "발판 빗장 꼬치"):
        f.path(side(d[k]), *SKC, 0.8)
    for k, c in (("받침", BASEC), ("원판", DISKC), ("큰 빗장판", CPC), ("발판", BARC), ("연결봉", RODC), ("작은 누름판", CPC)):
        f.path(side(d[k]), *c, 0.9, 0.93)
    f.label((D0 + D1) / 2, O[1] + 34, 24, 158, "원판", "start")
    f.label(ZC_O + 1, O[1] + 22, 24, 142, "큰 빗장판", "start")
    f.label(Z_RM, 78, 42, 118, "연결봉", "start")
    f.label(HUB_T - 3, Q[1] + 6, 48, 66, "발판(허브가 앞으로 길어요)", "start")
    f.label(1.2, 60, -10, 60, "받침", "end")
    K.notes(f, 700, [f"● 발판이 한 번 오르내리면 연결봉이 크랭크 핀을 밀고 당겨 원판이 한 바퀴 돌아요. 발판은 {SWING:.0f}도쯤 흔들려요.",
                     "● 뒤에서 앞으로: 받침, 원판(동전과 큰 빗장판), 발판, 연결봉. 맨 위와 맨 아래(죽은 점)는 무거운 원판의 기세로 넘어요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1180, 800)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    S = 2.1

    def put(m, cx, cy, title, lines=()):
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, S)
        g.text(cx, cy - hh * S - 12, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(b[2] + 2.6, b[5] - 0.2, 2.0):                   # 위로 선 관·기둥·핀·귀와 주머니의 윤곽
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 14))
        for i, tx in enumerate(lines):
            g.text(cx, cy + hh * S + 40 + 15 * i, tx, "s", "middle", px=True)

    put(base_make(), 190, 220, "받침 1개", [f"관 지름 {2 * TUBE_R:g}, 발판 기둥 지름 {2 * PED_Q:g}(끝은 {2 * POST_Q:g})", "꼬치가 지나는 구멍 넷"])
    put(disk_make(), 500, 170, "원판 1개", [f"크랭크 핀은 축에서 {CR:g}, 높이 {A_TOP - D0:g}", f"동전 주머니 다섯(지름 {2 * CO_HR:g}, 깊이 {POCK:g})"])
    put(cap_make(), 780, 170, "큰 빗장판 1개", [f"두께 {HEAD_TOP - ZC_O:.1f}, 가운데 혀는 {CAP_T:g}", "트인 두 길로 받침 관 끝이 지나감"])
    put(capa_make(), 1010, 170, "작은 누름판 1개", [f"두께 {CAPA_T:g}"])
    put(bar_make(), 280, 560, "발판 1개", [f"발판 축에서 끝까지 {BAR:g}, 봉 핀까지 {LA:g}", f"허브 높이 {HUB_T - B0:g}, 봉 핀 끝에 귀"])
    put(rod_make(), 720, 560, "연결봉 1개", [f"구멍 사이 {ROD:g}, 두께 {R1 - R0:.1f}", "큰 눈 구멍 옆에 열쇠 홈"])
    K.notes(g, 720, [
        f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 안 써요.   100원 동전 {N_COIN}개.",
        "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}개" for p in PARTS),
    ])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


SHORT = [
    f"꼬치를 잘라요: {CUT_TXT}. 100원 동전 {N_COIN}개를 준비해요.",
    f"받침을 뒤판에 대고 {SK_AN} mm 꼬치 3개를 {'·'.join(H_ANCHOR)}에 꽂아요.",
    f"원판을 받침 관에 끼우고, 주머니마다 동전을 {N_STACK}개씩 넣어요.",
    f"큰 빗장판을 왼쪽에서 밀어 관 끝 홈에 끼우고, {SK_O} mm 꼬치를 {H_O}에 꽂아 잠가요.",
    f"책상에서: 발판 끝에 {SK_HT} mm 꼬치를 꽂아요. 연결봉을 아래로 뻗게 끼운 뒤, 허브 쪽을 지나 위로 돌려요.",
    "발판과 연결봉을 함께 들어 발판 기둥과 크랭크 핀에 끼워요.",
    f"{SK_Q} mm 꼬치를 발판 기둥 끝 옆 구멍에 오른쪽에서 밀어 넣어요.",
    f"{SK_HA} mm 꼬치를 크랭크 핀에 꽂고 작은 누름판을 끼워요.",
    "손잡이로 원판을 돌려 놓고, 발판 끝 꼬치를 위아래로 가볍게 밀어요.",
]


def draw_steps():
    t = kin(PHI_ASM)
    mv, st = movers(t), statics()
    P = lambda k: front(mv[k] if k in mv else st[k])   # noqa: E731
    base, dk, cap, bar, rod = P("받침"), P("원판"), P("큰 빗장판"), P("발판"), P("연결봉")
    coins = [P(f"동전 {i * N_STACK + 2}") for i in range(N_POCK)]
    hb, ha, sq, ca = P("발판 손잡이 꼬치"), P("원판 손잡이 꼬치"), P("발판 빗장 꼬치"), P("작은 누름판")
    sks0 = list(H_ANCHOR)
    sks = [H_O] + sks0
    # 5단계(책상): 발판을 눕혀 놓고 연결봉을 끼우는 각과 돌린 뒤
    bx0, by0 = 50.0, 100.0
    b5 = affinity.translate(affinity.rotate(front(bar_local()), 180.0, origin=(0, 0)), bx0, by0)
    T5 = (bx0 - LA, by0 - LE)
    r0 = lambda dg: affinity.translate(affinity.rotate(affinity.translate(front(rod_local()), -ROD, 0), dg, origin=(0, 0)), *T5)   # noqa: E731
    k5 = 180.0 + T_KEY - T_NOTCH
    e5 = 180.0 + sum(T_REL) / 2 - T_NOTCH
    h5 = circ(K.SKEWER_D / 2, (bx0 - HX, by0))
    arrow0 = k5 + 180.0
    turn = (e5 - k5) % 360.0
    old = [base, dk, *coins, cap]
    steps = [
        dict(cap=SHORT[0]),
        dict(cap=SHORT[1], new=[base], sk=sks0),
        dict(cap=SHORT[2], new=[dk, *coins], old=[base], sk_old=sks0),
        dict(cap=SHORT[3], new=[cap], old=[base, dk, *coins], sk=[H_O], sk_old=sks0,
             stack=[("뒤판", 6.0, "board"), ("받침", Z_B, "old"), ("틈", D0 - Z_B, "gap"), ("원판", D1 - D0, "old"), ("틈", ZC_O - D1, "gap"), ("큰 빗장판", HEAD_TOP - ZC_O, "new")], stack_title="원판 축 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=SHORT[4], new=[r0(k5), h5], old=[b5, r0(e5)], spin=[(T5[0], T5[1], 34.0, arrow0 + 12, arrow0 + turn - 14)]),
        dict(cap=SHORT[5], new=[bar, rod, hb], old=old, sk_old=sks),
        dict(cap=SHORT[6], new=[sq], old=old + [bar, rod, hb], sk_old=sks),
        dict(cap=SHORT[7], new=[ca, ha], old=old + [bar, rod, hb, sq], sk_old=sks),
        dict(cap=SHORT[8], old=old + [bar, rod, hb, sq, ca, ha], sk_old=sks, spin=[(Q[0], Q[1], HX + 8, 172, 140), (O[0], O[1], R_D + 5, 80, 130)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("B", "T"), rows=(1, 15), per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 앞(위)에서 본 모습이에요.",
                              "5단계는 책상에서 해요(판은 자리 비교용). 연결봉은 아래로 뻗은 방향에서만 끼워지고, 돌린 뒤에는 빠지지 않아요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    S = GUIDE["steps"]
    mv, st = movers(kin(PHI_ASM)), statics()
    pr = lambda f, m: dict(kind="print", file=f, solid=m)   # noqa: E731
    sk = lambda L, at, m: dict(kind="skewer", len=L, at=at, solid=m)   # noqa: E731
    coins = [mf.Manifold.batch_boolean([mv[f"동전 {i * N_STACK + j + 1}"] for j in range(N_STACK)], mf.OpType.Add) for i in range(N_POCK)]
    return dict(
        turn=0,
        view=dict(az=-28, el=18, zoom=1.05),
        steps=[
            dict(text=S[0], add=[]),
            dict(text=S[1], add=[pr("158-base.stl", st["받침"]), *[sk(SK_AN, h, st[f"붙잡는 꼬치 {i + 1}"]) for i, h in enumerate(H_ANCHOR)]]),
            dict(text=S[2], add=[pr("158-disk.stl", mv["원판"])] + [dict(kind="buy", label="100원 동전 2개", solid=c) for c in coins]),
            dict(text=S[3], add=[pr("158-cap.stl", st["큰 빗장판"]), sk(SK_O, H_O, st["원판 축 꼬치"])]),
            dict(text=S[4] + " 이 그림은 무대에 끼운 뒤의 모습이에요.", add=[pr("158-treadle.stl", mv["발판"]), pr("158-rod.stl", mv["연결봉"]), dict(kind="skewer", len=SK_HT, solid=mv["발판 손잡이 꼬치"])]),
            dict(text=S[5], add=[]),
            dict(text=S[6], add=[dict(kind="skewer", len=SK_Q, solid=st["발판 빗장 꼬치"])]),
            dict(text=S[7], add=[dict(kind="skewer", len=SK_HA, solid=mv["원판 손잡이 꼬치"]), pr("158-smallcap.stl", mv["작은 누름판"])]),
            dict(text=S[8], add=[]),
        ])
