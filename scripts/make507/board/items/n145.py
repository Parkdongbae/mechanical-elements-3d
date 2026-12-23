# 145 빔과 크랭크, 플라이휠 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m145.ts, 설계표 docs/mm507-sheets/145.md(키트 없음).
# 원문: 빔(흔들리는 막대)의 왕복이 연결봉·지레를 거쳐 크랭크 핀을 밀어 플라이휠(관성바퀴)을 돌려요. 지레의 한 끝이 달린 작은 받침대는 가로로 오가요.
#
# 원본(모델 × 50 mm): 플라이휠 반지름 44(테 안 37, 살 4개), 크랭크 14.5, 지레 110(크랭크 핀 A ~ 받침대 핀 B, 연결봉 자리 M 은 A 에서 63),
#   연결봉 82.5(M ~ 빔 끝 E), 빔 팔 62.5(받침 축 P ~ E)·꼬리 15, 두 축 사이 P − O = (111, 83). 받침대는 플라이휠 축 높이의 줄을 따라 가로로 29 mm 왕복.
#   빔은 위아래로 6.2도씩 흔들려요(아래 kin 으로 잰 값). 크기·축 사이 거리는 모두 원본 그대로예요(축은 받침판 한 몸이라 구멍 격자에 맞출 까닭이 없어요).
# 검토에서 다시 짠 것(Sonnet 설계 부품 8·꼬치 12·고리 6 → 부품 6·꼬치 7·고리 2):
#   · 받침판 둘 + 터널 + 받침대 블록 → 한 몸 받침판(플라이휠 굴대 관, 빔 굴대, 받침대 바닥) 하나. 받침대는 n128·n135 처럼 뒤판에 꽂은 꼬치 둘(N4·Q6)을
#     긴 홈 둘로 타고 가로로만 미끄러져요. 그 꼬치 둘과 굴대 꼬치(D5)·받침 꼬치(O12)가 받침판도 뒤판에 붙잡아요.
#   · 핀은 모두 부품과 한 몸. 받침대 핀(B)·연결봉 아래 핀(M)·빔 굴대(P)는 돌려 거는 귀(일하는 각에서 멀리 떨어진 각에서만 빠짐)로 고리 없이 잡혀요.
#     고리는 꼭 필요한 둘뿐: 손잡이(크랭크 핀 A), 빔 끝 핀(E) — 받침대·지레·연결봉 한 덩이를 끼울 때 함께 닫히는 마디라서.
#   · 플라이휠은 한 바퀴 다 돌아 귀를 못 써요. 굴대 관 끝을 가로지르는 빗장 꼬치(15 mm)가 앞을 막아요. 빗장은 관의 위가 좁아지는 홈에 옆에서 들어가 앞으로는 못 나와요.
#     (처음에는 굴대 꼬치 끝 고리로 막는다고 했지만 고리 반지름 5.0 이 바퀴 구멍 6.2 를 그대로 지나갔어요. 구멍을 고리보다 좁혀도 바퀴가 기울 때
#      고리를 미는 힘이 32 N 까지 커져 꼬치 마찰 한계 13.6 N 을 넘어서, 마찰에 기대지 않는 빗장으로 바꿨어요.)
#   · 손잡이 꼬치는 크랭크 핀(지름 10, 한 몸) 속 구멍에 꽂혀 손잡이로만 써요(힘은 출력 핀이 받아요).
#   · 동전 칸·동전·빔 손잡이 꼬치(덤) 뺌: 빔으로 돌리려면 플라이휠이 1초에 7바퀴 넘게 돌아야 해서(check 의 계산) 손으로는 안 돼요.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z −6~0).
# 앞뒤(z) 쌓기: 받침판 0~3(빔 받침 자리 0~6) · 플라이휠 3.4~9.4(가운데 허브 ~12.0, 빗장 꼬치 12.3~17.5, 굴대 관 끝 17.8) · 받침대 3.4~12.4(돋을 ~18.6)
#   · 지레·빔 19~23 · 연결봉 23.4~27.4 · 고리: 손잡이 27.2~29.2, 빔 끝 31.6~33.6. 손잡이 꼬치 끝 59.8.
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

NO = 145
NAME = "빔과 크랭크, 플라이휠"
MODEL = "m145"

DEG = math.pi / 180

# ═════════════════ 원본 값(모델 × 50) ═════════════════
CR, LV, LM = 0.29 * K.UNIT, 2.2 * K.UNIT, 1.26 * K.UNIT          # 14.5, 110, 63
ROD, BEAM, TAIL = 1.65 * K.UNIT, 1.25 * K.UNIT, 0.3 * K.UNIT     # 82.5, 62.5, 15
R_W, R_WIN = 0.88 * K.UNIT, 0.74 * K.UNIT                        # 44, 37
MODEL_O, MODEL_P = (-0.85 * K.UNIT, 1.1 * K.UNIT), (1.37 * K.UNIT, 2.76 * K.UNIT)   # (−42.5, 55), (68.5, 138)
D_OP = (MODEL_P[0] - MODEL_O[0], MODEL_P[1] - MODEL_O[1])       # (111, 83)

# 자리: 플라이휠 축 O 는 굴대 꼬치가 지나는 D5. 빔 축 P 는 받침판 한 몸 굴대라 O 에서 원본 그대로 (111, 83)
H_O = "D5"
O = K.hole(H_O)
P = (O[0] + D_OP[0], O[1] + D_OP[1])                             # (41, 143)
H_GUIDE = ("N4", "Q6")                                           # 받침대 안내 꼬치(받침대 핀 줄 y 60 의 아래·위 10 mm)
H_ANCHOR = "O12"                                                 # 빔 받침 옆 받침판 꼬치

# ═════════════════ 앞뒤(z) ═════════════════
Z_BASE, Z_PAD = 3.0, 6.0                # 받침판 두께, 빔 받침 둘레만 6
W0, W1 = 3.4, 9.4                       # 플라이휠 판
BAR_Z, HEAD_TOP = 14.9, 17.8            # 빗장 꼬치 축 높이, 굴대 관 윗면(빗장 홈의 두 뿔 끝)
HUB_TOP, HUB_R = round(BAR_Z - K.FIT_D / 2 - 0.2, 2), 12.0       # 플라이휠 허브 윗면(빗장 홈 바닥보다 0.2 아래)·반지름
TUBE_R = 6.0                            # 플라이휠 굴대 관 반지름(속에 꼬치)
BASE_R = 21.0                           # 받침판이 굴대 둘레에서 플라이휠 뒤를 받치는 반지름(넓을수록 빗장이 받는 힘이 작음)
BOSS_CUT = 9.6                          # 크랭크 돋을에서 빗장 끝이 지나가게 깎은 반지름(플라이휠 축에서)
SH = 18.6                               # 지레가 얹히는 어깨(크랭크 돋을 윗면·받침대 돋을 윗면)
Z_L = (19.0, 23.0)                      # 지레·빔
Z_R = (23.4, 27.4)                      # 연결봉
S0, S1 = 3.4, 12.4                      # 받침대 판
A_TOP = 27.0                            # 지레 A 돋을 윗면(손잡이 고리가 얹혀요)
RING_A = A_TOP + 0.2
E_TOP = 31.4                            # 연결봉 E 돋을 윗면
RING_E = E_TOP + 0.2
HB0 = 4.8                               # 크랭크 핀 속 손잡이 꼬치 구멍 바닥
EB0 = 20.0                              # 빔 끝 핀 속 마개 꼬치 구멍 바닥
BHUB_TOP = 25.0                         # 빔 허브 윗면
SK_BACK = -8.0                          # 뒤판에 꽂는 꼬치 뒤끝(뒤판 뒤로 2 mm)

# ═════════════════ 치수 ═════════════════
PIN_A, PIN_B, PIN_M, PIN_E, SHAFT_P = 5.0, 5.0, 4.0, 5.0, 6.0   # 핀·굴대 반지름
CLR = 0.2                               # 도는 구멍 반지름 틈(지름 0.4)
BOSS_R = 7.0                            # 크랭크·받침대 돋을 반지름(어깨)
EYE_R = 8.0                             # 지레·연결봉 눈 반지름(돋을)
LEV_W, ROD_W = 16.0, 14.0
HUB_BR = 10.6                           # 빔 허브 반지름(열쇠 홈 모서리까지 살 2 넘게)
PED_R = 9.0                             # 빔 굴대 밑동
STEP_R = 3.2                            # 고리 받침 층 구멍 반지름(꼬치가 지남)
CONE = 50.0                             # 받침 없이 뽑히는 비탈(수평에서)
EAR_OUT, EAR_W, KEY_ALLOW = 1.6, 5.0, 0.35   # 귀: 핀 밖으로 1.6, 폭 5, 열쇠 홈은 귀보다 0.35(폭은 양쪽 0.35)
SPOKE_W = 10.0
SL_HW = 15.8                            # 받침대 반폭(y)
SL_X = (-30.3, 40.3)                    # 받침대 x 범위(핀 기준) — 아래 check 에서 홈 끝 살 확인
H_SK_Y = 10.0                           # 안내 꼬치는 핀 줄에서 아래·위 10
SK_HAN, SK_O, SK_GD, SK_AN, SK_CAP, SK_BAR = 55, 20, 20, 15, 15, 15
TIP = 60.0

HAND = 10.0                             # 손 힘(N)
HOLD = 50.0                             # 빔을 손으로 붙잡아 버티는 한계(n125 와 같은 근거: 손가락 두 곳 × 마찰 0.5 × 집는 힘 50 N)
PEG_PULL = 15.0                         # 꼭 끼운 꼬치 하나가 뽑히기 시작하는 힘(n133·n134 와 같음)
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1      # 층을 가로지름 · 층 안 · 대나무 꼬치 휨(n133 과 같은 값)
LOCK_NEED = 0.5 * 1.4 * 1.1 * 1.1       # 0.847(n133 과 같음)
FING_D, FING_L, FING_NEED = 16.0, 15.0, 12.0 * 1.1
CLOSE_NEED, PAIN = FING_D * 1.1, 140.0
RHO, FILL = 1.24e-3, 0.55
COIN_M, COIN_R, COIN_D = 5.4, 28.0, 24.0    # 100원 동전(무게 g, 붙인다면 축에서 거리, 지름) — 붙이지 않음, 계산에만
TOL_V = 0.01

SKEWERS = [
    dict(len=SK_HAN, count=1, use="손잡이(크랭크 핀 속 구멍에 끝까지, 지레 돋을 구멍과 고리를 지나 앞으로)", at=[]),
    dict(len=SK_O, count=1, use="굴대 관 속 꼬치(받침판 굴대 관 속을 지나 뒤판에)", at=[H_O]),
    dict(len=SK_BAR, count=1, use="빗장 꼬치(굴대 관 끝을 위아래로 가로질러 플라이휠을 막아요)", at=[]),
    dict(len=SK_GD, count=2, use="받침대 안내 꼬치(받침판을 지나 뒤판에, 받침대의 긴 홈이 타고 미끄러져요)", at=list(H_GUIDE)),
    dict(len=SK_AN, count=1, use="받침판 꼬치(빔 받침 옆, 받침판을 지나 뒤판에)", at=[H_ANCHOR]),
    dict(len=SK_CAP, count=1, use="빔 끝 핀 마개(핀 속 구멍에 끝까지, 연결봉 돋을 구멍과 고리를 지나)", at=[]),
]
RINGS = {2: 2, 4: 0}
BUY = []


# ═════════════════ 기구(정확한 닫힌 식) ═════════════════
def kin(phi, off=None):
    """크랭크 각 phi(라디안, 반시계). off = {마디: (dx, dy)} 마디 놀음(O 굴대, A·B·M·E 핀, G 안내 줄, P 굴대)"""
    g = (lambda k: off.get(k, (0.0, 0.0))) if off else (lambda k: (0.0, 0.0))
    ox, oy = O[0] + g("O")[0], O[1] + g("O")[1]
    ax, ay = ox + CR * math.cos(phi) + g("A")[0], oy + CR * math.sin(phi) + g("A")[1]
    yb = O[1] + g("G")[1] + g("B")[1]
    bx = ax + math.sqrt(LV * LV - (ay - yb) ** 2)
    f = LM / LV
    mx, my = ax + f * (bx - ax) + g("M")[0], ay + f * (yb - ay) + g("M")[1]
    px, py = P[0] + g("P")[0], P[1] + g("P")[1]
    cx, cy = mx + g("E")[0], my + g("E")[1]
    dx, dy = px - cx, py - cy
    d = math.hypot(dx, dy)
    a = (ROD * ROD - BEAM * BEAM + d * d) / (2 * d)
    h = math.sqrt(max(0.0, ROD * ROD - a * a))
    c1 = (cx + a * dx / d - h * dy / d, cy + a * dy / d + h * dx / d)
    c2 = (cx + a * dx / d + h * dy / d, cy + a * dy / d - h * dx / d)
    e = c1 if c1[0] < c2[0] else c2
    return dict(phi=phi, A=(ax, ay), B=(bx - g("B")[0], yb - g("B")[1]), Bl=(bx, yb), M=(mx, my), E=e, O=(ox, oy), P=(px, py), d=d,
                lev=math.atan2(yb - ay, bx - ax), rod=math.atan2(e[1] - cy, e[0] - cx), beam=math.atan2(e[1] - py, e[0] - px))


@lru_cache(None)
def sweep(n=720):
    return tuple(kin(2 * math.pi * i / n) for i in range(n))


@lru_cache(None)
def stroke_range():
    xs = [t["B"][0] for t in sweep()]
    return min(xs), max(xs)


def _wrap(a):
    return (a + math.pi) % (2 * math.pi) - math.pi


@lru_cache(None)
def kin_stats():
    s = sweep()
    b = [(t["beam"] / DEG) % 360.0 for t in s]
    xs = [t["B"][0] for t in s]
    dx = [xs[(i + 1) % len(xs)] - xs[i] for i in range(len(xs))]
    turns = sum(1 for i in range(len(dx)) if dx[i] * dx[i - 1] < 0)
    rel_lr = [(_wrap(t["rod"] - t["lev"])) / DEG for t in s]
    rel_rb = [(_wrap(t["beam"] - t["rod"])) / DEG for t in s]
    return dict(stroke=max(xs) - min(xs), turns=turns, beam_lo=min(b), beam_hi=max(b),
                lev=max(abs(t["lev"]) for t in s) / DEG, rod=(min(t["rod"] for t in s) / DEG, max(t["rod"] for t in s) / DEG),
                rel_lr=(min(rel_lr), max(rel_lr)), rel_rb=(min(rel_rb), max(rel_rb)),
                dmin=min(t["d"] for t in s), dmax=max(t["d"] for t in s),
                ey=(min(t["E"][1] for t in s), max(t["E"][1] for t in s)), by=max(abs(t["B"][1] - O[1]) for t in s))


AMP = (kin_stats()["beam_hi"] - kin_stats()["beam_lo"]) / 2
B_LO, B_HI = stroke_range()


@lru_cache(None)
def rates(i, n=360):
    """크랭크 1 rad/s 일 때 각 몸의 각속도와 받침대 속도"""
    phi, e = 2 * math.pi * i / n, 1e-6
    t0, t1 = kin(phi - e), kin(phi + e)
    w = lambda k: _wrap(t1[k] - t0[k]) / (2 * e)   # noqa: E731
    return w("lev"), w("rod"), w("beam"), (t1["B"][0] - t0["B"][0]) / (2 * e)


@lru_cache(None)
def dead_points():
    """빔이 크랭크를 돌릴 때(원본) 빔 끝을 밀어도 크랭크가 안 도는 자리 = 빔 각속도 0(빔이 맨 위·맨 아래). (크랭크 각 도, 빔 각 도)"""
    out = []
    for i in range(360):
        a, b = rates(i)[2], rates((i + 1) % 360)[2]
        if a * b <= 0:
            t = kin(2 * math.pi * (i + a / (a - b)) / 360)
            out.append((i + a / (a - b), (t["beam"] / DEG) % 360))
    return out


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n)


def polar(r, deg, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(deg * DEG), c[1] + r * math.sin(deg * DEG))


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


def _bb_hit(a, b, gap=0.0):
    A, B = a.bounding_box(), b.bounding_box()
    return all(A[i] - gap <= B[i + 3] and B[i] - gap <= A[i + 3] for i in range(3))


def hit(a, b):
    return float((a ^ b).volume()) if _bb_hit(a, b) else 0.0


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def ear_top(z0):
    return z0 + EAR_OUT * math.tan(CONE * DEG) + 1.0


def ear(r_pin, ang, z0, x=0.0, y=0.0):
    """돌려 거는 귀: 핀 끝에서 ang 방향으로 EAR_OUT 나온 혀. 밑면은 50도 원뿔(받침 없이 뽑힘): 반지름 r_pin 에서 높이 z0, 밖으로 갈수록 올라가요"""
    top = ear_top(z0)
    tn = math.tan(CONE * DEG)
    zb = z0 - 0.5 * tn
    cone = _cone(r_pin - 0.5, r_pin - 0.5 + (top - zb) / tn, zb, top, 0, 0, 96)
    tab = mf.Manifold.cube((r_pin + EAR_OUT, EAR_W, top - z0 + 2.0)).translate((0.0, -EAR_W / 2, z0 - 1.0))
    return (tab ^ cone).rotate((0.0, 0.0, ang)).translate((x, y, 0.0))


def ear_plan(r_pin, ang, c=(0.0, 0.0)):
    g = box(r_pin - 0.3, -EAR_W / 2, r_pin + EAR_OUT, EAR_W / 2)
    return affinity.translate(affinity.rotate(g, ang, origin=(0, 0)), *c)


def key_hole(r_pin, ang, c=(0.0, 0.0)):
    """핀이 도는 구멍 + 귀가 지나는 열쇠 홈(ang 방향)"""
    g = box(0.0, -(EAR_W / 2 + KEY_ALLOW), r_pin + EAR_OUT + KEY_ALLOW, EAR_W / 2 + KEY_ALLOW)
    g = unary_union([circ(r_pin + CLR), affinity.rotate(g, ang, origin=(0, 0))])
    return affinity.translate(g, *c)


def _step_bore(x, y, r_pin, z_pin_top, z_top):
    """고리 받침 층이 있는 눈 구멍(아래 = 핀이 도는 구멍, 위 = 꼬치만 지나는 구멍, 사이는 50도 원뿔 천장)"""
    rb = r_pin + CLR
    z1 = z_pin_top + 0.4
    z2 = z1 + (rb - STEP_R) * math.tan(CONE * DEG)
    return _cyl(rb, -50.0, z1, x, y) + _cone(rb, STEP_R, z1, z2, x, y) + _cyl(STEP_R, z2 - 0.01, z_top + 1, x, y, 48)


# ═════════════════ 입체(부품마다 자기 원점) ═════════════════
B_KEY = 90.0                    # 받침대 핀 귀 방향(받침대에서)
B_NOTCH = 180.0                 # 지레 B 눈 열쇠 홈(지레에서, A 쪽)
M_KEY = 270.0                   # 지레 M 핀 귀 방향(지레에서)
M_NOTCH = 0.0                   # 연결봉 M 눈 열쇠 홈(연결봉에서, E 쪽)
P_KEY = 90.0                    # 빔 굴대 귀 방향(받침판에서)
P_NOTCH = 0.0                   # 빔 허브 열쇠 홈(빔에서, 팔 쪽)
Z_EAR_B = Z_L[1] + 0.4
Z_EAR_M = Z_R[1] + 0.4
Z_EAR_P = BHUB_TOP + 0.4


@lru_cache(None)
def wheel_plan():
    spokes = [affinity.rotate(box(0, -SPOKE_W / 2, R_WIN + 1, SPOKE_W / 2), 90 * k, origin=(0, 0)) for k in range(4)]
    keep = unary_union(spokes + [circ(HUB_R + 4.0), circ(BOSS_R + 1.5, (CR, 0.0))])
    win = circ(R_WIN, n=192).difference(keep).buffer(-2.5).buffer(2.5)
    return circ(R_W, n=192).difference(win)


@lru_cache(None)
def wheel_local():
    """플라이휠: 원점 = 축, 크랭크 핀이 +x. 허브 앞은 빗장 꼬치, 크랭크 돋을(어깨) 위로 핀(지름 10), 핀 속에 손잡이 꼬치 구멍"""
    m = K.prism(wheel_plan(), W0, W1) + _cyl(HUB_R, W1 - 0.01, HUB_TOP)
    boss = _cyl(BOSS_R, W1 - 0.01, SH, CR, 0.0) - _cyl(BOSS_CUT, HUB_TOP - 0.01, 18.01, n=128) - _cone(BOSS_CUT, 9.45, 18.0, SH + 0.01, n=128)     # 멈춰 있는 빗장 끝이 지나갈 자리
    m = m + boss + _cyl(PIN_A, SH - 0.01, Z_L[1], CR, 0.0)
    m = m - _cyl(TUBE_R + CLR, W0 - 1, HUB_TOP + 1)
    return m - _cyl(K.FIT_D / 2, HB0, Z_L[1] + 1, CR, 0.0, 32)


@lru_cache(None)
def slider_plan():
    lo, hi = B_LO, B_HI
    g = box(SL_X[0], -SL_HW, SL_X[1], SL_HW).buffer(-3.0).buffer(3.0)
    for (hx, hy) in [K.hole(h) for h in H_GUIDE]:
        g = g.difference(K.stadium((hx - hi, hy - O[1]), (hx - lo, hy - O[1]), K.TURN_D))
    return g


@lru_cache(None)
def slider_local():
    """받침대: 원점 = 핀 B. 판(긴 홈 둘) + 돋을(어깨) + 핀(지름 10) + 귀"""
    m = K.prism(slider_plan(), S0, S1) + _cyl(BOSS_R, S1 - 0.01, SH) + _cyl(PIN_B, SH - 0.01, ear_top(Z_EAR_B))
    return m + ear(PIN_B, B_KEY, Z_EAR_B)


@lru_cache(None)
def lever_local():
    """지레: 원점 = A, B 는 +x 110, 한 몸 핀 M 은 +x 63(귀 달림). A 눈은 돋을 + 고리 받침 층, B 눈은 열쇠 홈"""
    g = K.stadium((0, 0), (LV, 0), LEV_W).difference(key_hole(PIN_B, B_NOTCH, (LV, 0.0)))
    m = K.prism(g, *Z_L) + _cyl(EYE_R - 0.05, Z_L[1] - 0.01, A_TOP)        # 판 끝 둥근 면과 겹치지 않게 0.05 안쪽
    m = m - _step_bore(0.0, 0.0, PIN_A, Z_L[1], A_TOP)
    m = m + _cyl(PIN_M, Z_L[1] - 0.01, ear_top(Z_EAR_M), LM, 0.0) + ear(PIN_M, M_KEY, Z_EAR_M, LM, 0.0)
    return m


@lru_cache(None)
def rod_local():
    """연결봉: 원점 = M(열쇠 홈 구멍), E 는 +x 82.5(돋을 + 고리 받침 층)"""
    g = unary_union([K.stadium((0, 0), (ROD, 0), ROD_W), circ(EYE_R, (ROD, 0.0))]).difference(key_hole(PIN_M, M_NOTCH))
    m = K.prism(g, *Z_R) + _cyl(EYE_R - 0.05, Z_R[1] - 0.01, E_TOP, ROD, 0.0)
    return m - _step_bore(ROD, 0.0, PIN_E, Z_R[1], E_TOP)


@lru_cache(None)
def beam_plan():
    arm = Polygon([(0, -9.5), (BEAM, -6.5), (BEAM, 6.5), (0, 9.5)])
    tail = K.stadium((-TAIL + 6.5, 0), (0, 0), 13.0)
    return unary_union([arm, tail, circ(HUB_BR), circ(7.0, (BEAM, 0))])


@lru_cache(None)
def beam_local():
    """빔: 원점 = 받침 축(허브, 열쇠 홈), 팔이 +x. 끝 핀(지름 10) 한 몸, 핀 속에 마개 꼬치 구멍"""
    kh = key_hole(SHAFT_P, P_NOTCH)
    m = K.prism(beam_plan().difference(kh), *Z_L) + K.prism(circ(HUB_BR - 0.05).difference(kh), Z_L[1] - 0.01, BHUB_TOP)
    m = m + _cyl(PIN_E, Z_L[1] - 0.01, Z_R[1], BEAM, 0.0)
    return m - _cyl(K.FIT_D / 2, EB0, Z_R[1] + 1, BEAM, 0.0, 32)


@lru_cache(None)
def base_plan():
    xs0, xs1 = B_LO + SL_X[0] - 1.0, B_HI + SL_X[1] + 1.0
    parts = [circ(BASE_R, O), box(O[0], O[1] - 7.0, xs0 + 2, O[1] + 7.0),
             box(xs0, O[1] - SL_HW - 0.7, xs1, O[1] + SL_HW + 0.7),
             box(P[0] - 11.0, O[1], P[0] + 11.0, P[1]), circ(14.0, P), circ(6.5, K.hole(H_ANCHOR))]
    return unary_union(parts).buffer(3.0).buffer(-3.0)


def slot_plan():
    """굴대 관 빗장 홈의 단면(가로, 앞뒤 높이 − BAR_Z): 아래는 꼭 끼는 둥근 구멍, 위는 50도 비탈로 좁아지다 열려 빗장이 앞으로 못 나옴"""
    rh, a = K.FIT_D / 2, CONE * DEG
    x, y, top = rh * math.sin(a), rh * math.cos(a), HEAD_TOP - BAR_Z + 1.0
    w = max(0.3, x - (HEAD_TOP - BAR_Z - y) / math.tan(a))        # 관 윗면에서 열린 반폭
    return unary_union([circ(rh, n=29), Polygon([(-x, y), (x, y), (w, HEAD_TOP - BAR_Z), (w, top), (-w, top), (-w, HEAD_TOP - BAR_Z)])])


def bar_slot():
    """빗장 홈(위아래로 관을 가로지름), 굴대 축이 원점"""
    return K.prism(slot_plan(), -15.0, 15.0).rotate((90.0, 0.0, 0.0)).translate((0.0, 0.0, BAR_Z))


# 빗장이 홈 안에서 비탈에 닿을 때까지 앞으로 노는 양, 그때까지 플라이휠이 앞으로 노는 양
BAR_UP = (K.FIT_D - K.SKEWER_D) / 2 / math.cos(CONE * DEG)
DISC_FWD = BAR_Z - K.SKEWER_D / 2 + BAR_UP - HUB_TOP


@lru_cache(None)
def base_asm():
    """받침판(조립 좌표 그대로): 판 + 플라이휠 굴대 관(끝에 빗장 홈) + 빔 받침 자리(두께 6)·밑동·굴대·귀. 꼬치 구멍 넷"""
    m = K.prism(base_plan(), 0.0, Z_BASE)
    m = m + K.prism(unary_union([circ(14.0, P), circ(6.5, K.hole(H_ANCHOR))]).intersection(base_plan()), Z_BASE - 0.01, Z_PAD)
    m = m + (_cyl(TUBE_R, Z_BASE - 0.01, HEAD_TOP, n=96) - bar_slot()).translate((*O, 0.0))
    m = m + _cyl(PED_R, Z_PAD - 0.01, SH, *P) + _cyl(SHAFT_P, SH - 0.01, ear_top(Z_EAR_P), *P) + ear(SHAFT_P, P_KEY, Z_EAR_P, *P)
    for h in (H_O,) + H_GUIDE + (H_ANCHOR,):
        m = m - _cyl(K.FIT_D / 2, -1.0, BAR_Z - 0.4 if h == H_O else HUB_TOP, *K.hole(h), 32)
    return m


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in (H_O,) + H_GUIDE + (H_ANCHOR,):
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


def base_floor():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 60.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))


# ═════════════════ 조립(자세마다) ═════════════════
STATIC = ("받침판", "굴대 꼬치", "안내 꼬치 1", "안내 꼬치 2", "받침 꼬치", "빗장 꼬치", "뒤판", "바닥판")


@lru_cache(None)
def statics():
    d = {"받침판": base_asm(), "굴대 꼬치": _sk(*O, SK_BACK, SK_BACK + SK_O)}
    for i, h in enumerate(H_GUIDE):
        d[f"안내 꼬치 {i + 1}"] = _sk(*K.hole(h), SK_BACK, SK_BACK + SK_GD)
    d["받침 꼬치"] = _sk(*K.hole(H_ANCHOR), SK_BACK, SK_BACK + SK_AN)
    d["빗장 꼬치"] = _cyl(K.SKEWER_D / 2, -SK_BAR / 2, SK_BAR / 2, n=32).rotate((90.0, 0.0, 0.0)).translate((*O, BAR_Z))
    d["뒤판"] = board_solid()
    d["바닥판"] = base_floor()
    return d


def movers(t):
    d = {}
    d["플라이휠"] = _place(wheel_local(), t["phi"] / DEG, *t["O"])
    d["손잡이 꼬치"] = _sk(*t["A"], HB0, HB0 + SK_HAN)
    d["받침대"] = slider_local().translate((t["B"][0], t["B"][1], 0.0))
    d["지레"] = _place(lever_local(), t["lev"] / DEG, *t["A"])
    d["손잡이 고리"] = _ring(*t["A"], RING_A)
    d["연결봉"] = _place(rod_local(), t["rod"] / DEG, *t["M"])
    d["빔"] = _place(beam_local(), t["beam"] / DEG, *t["P"])
    d["마개 꼬치"] = _sk(*t["E"], EB0, EB0 + SK_CAP)
    d["빔 끝 고리"] = _ring(*t["E"], RING_E)
    return d


def all_solids(t):
    d = movers(t)
    d.update(statics())
    return d


# 맞닿아 움직이는 짝(마디·받침): 겹침이 아니라 놀음 틈으로 따로 확인
JOINTS = {frozenset(p) for p in [
    ("받침판", "굴대 꼬치"), ("받침판", "안내 꼬치 1"), ("받침판", "안내 꼬치 2"), ("받침판", "받침 꼬치"), ("받침판", "빗장 꼬치"), ("굴대 꼬치", "빗장 꼬치"),
    ("뒤판", "굴대 꼬치"), ("뒤판", "안내 꼬치 1"), ("뒤판", "안내 꼬치 2"), ("뒤판", "받침 꼬치"),
    ("받침판", "플라이휠"), ("빗장 꼬치", "플라이휠"), ("받침판", "받침대"), ("안내 꼬치 1", "받침대"), ("안내 꼬치 2", "받침대"),
    ("플라이휠", "지레"), ("플라이휠", "손잡이 꼬치"), ("지레", "손잡이 꼬치"), ("지레", "손잡이 고리"), ("손잡이 꼬치", "손잡이 고리"),
    ("받침대", "지레"), ("지레", "연결봉"), ("연결봉", "빔"), ("받침판", "빔"), ("빔", "마개 꼬치"), ("연결봉", "마개 꼬치"),
    ("연결봉", "빔 끝 고리"), ("마개 꼬치", "빔 끝 고리"), ("받침판", "뒤판"), ("플라이휠", "손잡이 고리"), ("빔", "빔 끝 고리")]}


def overlaps(d, skip=()):
    keys = list(d)
    worst, who = 0.0, ""
    for i in range(len(keys)):
        for j in range(i + 1, len(keys)):
            if keys[i] in STATIC and keys[j] in STATIC and frozenset((keys[i], keys[j])) not in JOINTS:
                continue
            if frozenset((keys[i], keys[j])) in skip:
                continue
            v = hit(d[keys[i]], d[keys[j]])
            if v > worst:
                worst, who = v, f"{keys[i]}~{keys[j]}"
    return worst, who


@lru_cache(None)
def nominal_overlaps():
    worst, who, n = 0.0, "", 0
    for a in range(0, 360, 10):
        v, w = overlaps(all_solids(kin(math.radians(a))))
        n += 1
        if v > worst:
            worst, who = v, f"{w}(크랭크 {a}도)"
    return worst, who, n


# ═════════════════ 힘(마찰 원, 모든 접촉 같은 마찰) ═════════════════
N_F = 360
R_J = dict(O=TUBE_R + CLR, A=PIN_A + CLR, B=PIN_B + CLR, M=PIN_M + CLR, E=PIN_E + CLR, P=SHAFT_P + CLR)
H_TIP = (Z_L[0] + Z_L[1]) / 2 - S0          # 지레가 받침대 핀을 미는 높이 ~ 받침대 뒷면
L_SL = SL_X[1] - SL_X[0]


@lru_cache(None)
def _geom(i):
    t = kin(2 * math.pi * i / N_F)
    rA = (t["A"][0] - t["O"][0], t["A"][1] - t["O"][1])
    dB = (t["B"][0] - t["A"][0], t["B"][1] - t["A"][1])
    dM = (t["M"][0] - t["A"][0], t["M"][1] - t["A"][1])
    dE = (t["E"][0] - t["M"][0], t["E"][1] - t["M"][1])
    rE = (t["E"][0] - t["P"][0], t["E"][1] - t["P"][1])
    a = np.zeros((12, 12))
    a[0, 0], a[0, 2] = 1, -1
    a[1, 1], a[1, 3] = 1, -1
    a[2, 11], a[2, 2], a[2, 3] = 1, rA[1], -rA[0]
    a[3, 2], a[3, 5] = 1, -1
    a[4, 3], a[4, 4], a[4, 6] = 1, 1, -1
    a[5, 4], a[5, 5], a[5, 6] = dB[0], dM[1], -dM[0]
    a[6, 5], a[6, 7] = 1, -1
    a[7, 6], a[7, 8] = 1, -1
    a[8, 7], a[8, 8] = dE[1], -dE[0]
    a[9, 7], a[9, 9] = 1, 1
    a[10, 8], a[10, 10] = 1, 1
    a[11, 7], a[11, 8] = -rE[1], rE[0]
    sk = [(K.hole(h)[0] - t["B"][0], K.hole(h)[1] - t["B"][1]) for h in H_GUIDE]
    return np.linalg.inv(a), dB, rE, sk


def _sg(x):
    return math.copysign(1.0, x) if abs(x) > 1e-12 else 0.0


def solve(i, mu, Q, dirn, qmode, iters=500):
    """자세 i(크랭크 i 도), 마찰 mu, 빔 끝에 빔과 직각으로 Q(qmode +1: 빔 움직임을 막는 쪽 = 짐, −1: 돕는 쪽 = 빔이 미는 원본).
    돌려줌: (u, Bx, N1, N2) — u = [Ox,Oy, Ax,Ay(바퀴 → 지레), By(받침대 → 지레), Mx,My(지레 → 연결봉), Ex,Ey(연결봉 → 빔), Px,Py(받침 → 빔), T(손 돌림힘)]. 막히면 None"""
    Mi, dB, rE, sk = _geom(i)
    wl, wr, wb, vs = (dirn * x for x in rates(i))
    ww = float(dirn)
    nb = (-rE[1] / BEAM, rE[0] / BEAM)
    sgb = _sg(wb) or 1.0
    qv = (-qmode * sgb * Q * nb[0], -qmode * sgb * Q * nb[1])
    u = np.zeros(12)
    bx, n1, n2 = 0.0, 0.0, 0.0
    sv = _sg(vs) or 1.0
    for _ in range(iters):
        fO, fA, fM = math.hypot(u[0], u[1]), math.hypot(u[2], u[3]), math.hypot(u[5], u[6])
        fE, fP, fB = math.hypot(u[7], u[8]), math.hypot(u[9], u[10]), math.hypot(bx, u[4])
        # 받침대: 꼬치 둘이 홈 옆면을 미는 힘 N1·N2(세로), 홈 마찰·바닥 마찰(가로). 받침대가 받는 힘 = −(지레가 받는 힘)
        by = u[4]
        f_ = [-sv * mu * abs(n1), -sv * mu * abs(n2)]
        (r1x, r1y), (r2x, r2y) = sk
        n2 = (r1y * f_[0] + r2y * f_[1] - r1x * by) / (r2x - r1x)
        n1 = by - n2
        fb = -sv * mu * abs(bx) * H_TIP / (L_SL / 2)
        bx_new = -sv * mu * (abs(n1) + abs(n2)) + fb           # 지레가 받는 가로 힘 = 받침대에 걸린 마찰 합(받침대 평형)
        tW = -mu * R_J["O"] * fO * _sg(ww) - mu * R_J["A"] * fA * _sg(ww - wl)
        tL = -mu * R_J["A"] * fA * _sg(wl - ww) - mu * R_J["B"] * fB * _sg(wl) - mu * R_J["M"] * fM * _sg(wl - wr)
        tR = -mu * R_J["M"] * fM * _sg(wr - wl) - mu * R_J["E"] * fE * _sg(wr - wb)
        tB = -mu * R_J["E"] * fE * _sg(wb - wr) - mu * R_J["P"] * fP * _sg(wb)
        b = np.zeros(12)
        b[2] = -tW
        b[3] = -bx_new
        b[5] = dB[1] * bx_new - tL
        b[8] = -tR
        b[9], b[10] = -qv[0], -qv[1]
        b[11] = -(rE[0] * qv[1] - rE[1] * qv[0]) - tB
        un = Mi @ b
        if not np.all(np.isfinite(un)) or np.abs(un).max() > 1e6 * max(Q, 1.0):
            return None
        done = np.abs(un - u).max() < 1e-9 * (1 + np.abs(un).max()) and abs(bx_new - bx) < 1e-9 * (1 + abs(bx))
        u, bx = un, bx_new
        if done:
            return u, bx, n1, n2
    return None


def locked(mu):
    for dirn in (1, -1):
        for i in range(N_F):
            s = solve(i, mu, 1.0, dirn, 1)
            if s is None or s[0][11] * dirn <= 0:
                return True
    return False


@lru_cache(None)
def lock_mu():
    lo, hi = 0.0, 0.2
    while hi < 3.0 and not locked(hi):
        lo, hi = hi, hi + 0.2
    if hi >= 3.0:
        return 3.0
    while hi - lo > 0.005:
        mid = (lo + hi) / 2
        if locked(mid):
            hi = mid
        else:
            lo = mid
    return lo


@lru_cache(None)
def hold_forces():
    """빔을 붙잡을 때 마디 힘의 한 바퀴 최댓값(N). 가) 손잡이·플라이휠을 붙잡고 빔을 HOLD 로 밀 때(마찰 0),
    나) 빔을 HOLD 까지 붙잡은 채 손잡이를 손 10 N 으로 억지로 돌릴 때(마찰 0.3·0.5): 빔 힘 = min(HOLD, 손 돌림힘 / 빔 1 N 당 돌림힘).
    마찰 원 풀이는 힘에 비례하므로 빔 1 N 으로 풀어 곱해요"""
    keys = dict(O=0.0, A=0.0, B=0.0, M=0.0, E=0.0, P=0.0, N=0.0, T=0.0, Qmin=HOLD)
    t_hand = HAND * CR
    for mu in (0.0, 0.3, 0.5):
        for dirn in (1, -1):
            for qm in (1, -1):
                for i in range(N_F):
                    s = solve(i, mu, 1.0, dirn, qm)
                    if s is None:
                        continue
                    u, bx, n1, n2 = s
                    q = HOLD if mu == 0.0 else min(HOLD, t_hand / max(abs(u[11]), 1e-9))
                    if mu > 0:
                        keys["Qmin"] = min(keys["Qmin"], q)
                    v = dict(O=math.hypot(u[0], u[1]), A=math.hypot(u[2], u[3]), B=math.hypot(bx, u[4]), M=math.hypot(u[5], u[6]),
                             E=math.hypot(u[7], u[8]), P=math.hypot(u[9], u[10]), N=max(abs(n1), abs(n2)), T=abs(u[11]))
                    for k_, x in v.items():
                        keys[k_] = max(keys[k_], x * q)
    return keys


@lru_cache(None)
def drive_torque():
    """빔 끝에 1 N 짐을 걸고 손잡이를 돌릴 때 드는 돌림힘의 한 바퀴 최댓값(N·mm), 마찰 0.3·0.5"""
    out = {}
    for mu in (0.3, 0.5):
        w = 0.0
        for dirn in (1, -1):
            for i in range(N_F):
                s = solve(i, mu, 1.0, dirn, 1)
                w = max(w, abs(s[0][11]) if s else 1e9)
        out[mu] = w
    return out


@lru_cache(None)
def wheel_inertia():
    """플라이휠 관성 모멘트(g·mm²)·무게(g): 0.5 mm 마다 자른 단면의 ∫ r² dA, 속 채움 비율 반영"""
    m = wheel_local()
    j = v = 0.0
    z = W0 + 0.25
    top = m.bounding_box()[5]
    while z < top:
        for p in getattr(K.D.man_slice(m, z), "geoms", [K.D.man_slice(m, z)]):
            if p.is_empty:
                continue
            p = orient(p)
            for ring in [p.exterior] + list(p.interiors):
                c = list(ring.coords)
                for (x0, y0), (x1, y1) in zip(c, c[1:]):
                    cr = x0 * y1 - x1 * y0
                    j += 0.5 * cr * (x0 * x0 + x0 * x1 + x1 * x1 + y0 * y0 + y0 * y1 + y1 * y1) / 12.0
            v += 0.5 * p.area
        z += 0.5
    return j * RHO * FILL, v * RHO * FILL


@lru_cache(None)
def beam_drive():
    """원본처럼 빔 끝을 손 10 N 으로(빔 움직임 쪽으로) 밀어 크랭크를 돌릴 때, 빔이 미는 것만으로 모자라는 일(마찰 0.3): ∫ max(0, 필요한 손잡이 돌림힘) dφ.
    그 일을 플라이휠의 움직임 에너지 ½ I ω² 가 메워야 해요 → 필요한 빠르기"""
    worst = 0.0
    for dirn in (1, -1):
        w = 0.0
        for i in range(N_F):
            s = solve(i, 0.3, HAND, dirn, -1)
            t_ = s[0][11] * dirn if s else 1e9
            w += max(0.0, t_) * 2 * math.pi / N_F
        worst = max(worst, w)
    ii, mass = wheel_inertia()
    omega = math.sqrt(2 * worst * 1e6 / ii)            # N·mm = 1e-3 J, g·mm² = 1e-9 kg·m²
    i_coin = 2 * COIN_M * (COIN_R ** 2 + (COIN_D / 2) ** 2 / 2)
    return worst, ii, mass, omega, math.sqrt(2 * worst * 1e6 / (ii + i_coin)), i_coin


# ═════════════════ 놀음 ═════════════════
CLR_J = dict(O=CLR, A=CLR, B=CLR, M=CLR, E=CLR, P=CLR, G=(K.TURN_D - K.SKEWER_D) / 2 + (K.FIT_D - K.SKEWER_D) / 2)


def play_sensitivity(chain, phi, clear, h=1e-4):
    """마디마다 따로 놀음을 줄 때 빔 각이 바뀌는 양의 합(라디안, 한쪽). GLM 이 짠 함수(검토해 씀)"""
    parts = {}
    for j, c in clear.items():
        dadx = (chain(phi, {j: (h, 0.0)}) - chain(phi, {j: (-h, 0.0)})) / (2 * h)
        dady = (chain(phi, {j: (0.0, h)}) - chain(phi, {j: (0.0, -h)})) / (2 * h)
        parts[j] = c * math.hypot(dadx, dady)
    return sum(parts.values()), parts


@lru_cache(None)
def backlash():
    """손잡이를 꽉 잡았을 때 빔 끝이 흔들리는 양: 마디 놀음 일곱(굴대 O·핀 A·B·M·E·굴대 P·안내 꼬치)을 따로따로 가장 나쁜 쪽으로 준 합의 한 바퀴 최댓값"""
    chain = lambda ph, off: kin(ph, off)["beam"]   # noqa: E731
    best = (0.0, 0.0, {})
    for i in range(0, 360, 5):
        tot, parts = play_sensitivity(chain, math.radians(i), CLR_J)
        if tot > best[0]:
            best = (tot, i, parts)
    return best


def wheel_tilt():
    return min(2 * CLR / (HUB_TOP - W0), (W0 - Z_BASE + DISC_FWD) / BASE_R)


def _deltas():
    """부품마다 놀음으로 움직일 수 있는 가장 큰 거리(mm): (옆으로, 앞으로, 뒤로). 받치는 부품이 움직인 만큼 더해요(받치는 것과 따로 가장 나쁜 쪽).
    플라이휠 기울기는 굴대 관 틈 ÷ 관 길이와, 받침판 가장자리(반지름 BASE_R)와 빗장에 앞뒤로 닿을 때까지 중 작은 값. 빔 기울기는 허브 틈 ÷ 허브 길이"""
    tw = wheel_tilt()
    tb = 2 * CLR / (BHUB_TOP - Z_L[0])
    g = CLR_J["G"]
    d = {k: (0.1, 0.1, 0.1) for k in ("받침판", "굴대 꼬치", "안내 꼬치 1", "안내 꼬치 2", "받침 꼬치", "빗장 꼬치")}
    d["뒤판"] = d["바닥판"] = (0.0, 0.0, 0.0)
    back = W0 - Z_BASE
    d["플라이휠"] = (CLR + tw * (HUB_TOP - W0), DISC_FWD + tw * R_W, back + tw * (R_W - BASE_R))
    w_a = (d["플라이휠"][0] + tw * (Z_L[1] - HUB_TOP), DISC_FWD + tw * (CR + EYE_R), back + tw * max(0.0, CR + BOSS_R - BASE_R))    # 크랭크 핀 자리
    d["손잡이 꼬치"] = (d["플라이휠"][0] + tw * (TIP - HUB_TOP), w_a[1], w_a[2])
    d["손잡이 고리"] = d["손잡이 꼬치"]
    d["받침대"] = (g + 2 * g / (2 * H_SK_Y + 10.0) * (L_SL / 2), 2 * 0.4, S0 - Z_BASE)
    roll = 2 * CLR / (Z_L[1] - Z_L[0])
    d["지레"] = (CLR + max(w_a[0], d["받침대"][0]), 0.4 + max(w_a[1], d["받침대"][1]) + roll * LEV_W / 2,
                 max(w_a[2], d["받침대"][2]) + roll * (LEV_W / 2 - BOSS_R))
    d["빔"] = (CLR + tb * (BHUB_TOP - Z_L[0]), 0.4 + tb * (BEAM + 7.0), (Z_L[0] - SH) + tb * (BEAM + 7.0))
    d["마개 꼬치"] = d["빔 끝 고리"] = d["빔"]
    d["연결봉"] = (CLR + max(d["지레"][0], d["빔"][0]), 0.4 + max(d["지레"][1], d["빔"][1]), 0.4 + max(d["지레"][2], d["빔"][2]))
    return d


@lru_cache(None)
def play_margins():
    """맞닿아 움직이는 짝(마디) 밖의 모든 쌍, 한 바퀴 10도마다: 앞에서 봐서 겹치면(앞뒤로 떨어진 쌍) 앞 부품의 뒤로 + 뒤 부품의 앞으로,
    안 겹치면(옆으로 떨어진 쌍) 두 옆으로 놀음의 합을 가장 가까운 거리에서 뺀 값. 가장 빠듯한 셋"""
    dl = _deltas()
    best = {}
    for a in range(0, 360, 10):
        d = all_solids(kin(math.radians(a)))
        d["손잡이 꼬치"] = d["손잡이 꼬치"].trim_by_plane((0.0, 0.0, 1.0), Z_L[1])       # 크랭크 핀 속에 묻힌 부분은 플라이휠과 한 몸으로 움직임
        names = list(d)
        for i, p in enumerate(names):
            for q in names[i + 1:]:
                if frozenset((p, q)) in JOINTS or (p in STATIC and q in STATIC):
                    continue
                if not _bb_hit(d[p], d[q], 8.0):
                    continue
                g = float(d[p].min_gap(d[q], 8.0))
                if g >= 8.0:
                    continue
                bp, bq = d[p].bounding_box(), d[q].bounding_box()
                over = min(bp[3], bq[3]) - max(bp[0], bq[0]) > 0 and min(bp[4], bq[4]) - max(bp[1], bq[1]) > 0 and \
                    K.D.man_project(d[p]).intersection(K.D.man_project(d[q])).area > 0.5
                if over:
                    lo, hi = (p, q) if bp[2] + bp[5] < bq[2] + bq[5] else (q, p)
                    need = dl[lo][1] + dl[hi][2]
                else:
                    need = dl[p][0] + dl[q][0]
                m = g - need
                if m < best.get((p, q), (1e9,))[0]:
                    best[(p, q)] = (m, g, need, a)
    return sorted(best.items(), key=lambda kv: kv[1][0])[:3], dl


# ═════════════════ 플라이휠이 앞으로 빠지지 않음 ═════════════════
@lru_cache(None)
def wheel_hold():
    """지레·연결봉 없이 플라이휠만 끼운 채 입체를 실제로 옮김(한 바퀴 12자세).
    돌려줌: (놀음만큼 앞으로 갔을 때 겹침, 플라이휠이 더 가서 5 mm 까지 갈 때 빗장과 겹침의 최솟값, 빗장이 더 가서 3 mm 까지 갈 때 굴대 관과의 최솟값,
    빗장이 옆으로 0.4~3 갈 때 굴대 관과의 최솟값, 플라이휠이 놀음만큼 기울고 빗장이 길이 쪽으로 0.8 치우친 채 한 바퀴 돌 때 빗장 끝과 크랭크 돋을의 가장 가까운 거리)"""
    st = statics()
    bar, base = st["빗장 꼬치"], st["받침판"]
    up = lambda m, z: m.translate((0.0, 0.0, float(z)))   # noqa: E731
    free, d1 = hit(up(bar, BAR_UP - 0.02), base), 1e9
    for a in range(0, 360, 30):
        w = _place(wheel_local(), a, *O)
        free = max(free, hit(up(w, DISC_FWD - 0.02), up(bar, BAR_UP)), hit(up(w, DISC_FWD - 0.02), base))
        d1 = min([d1] + [hit(up(w, DISC_FWD + z), up(bar, BAR_UP)) for z in (0.3, 1.0, 2.0, 3.0, 5.0)])
    d2 = min(hit(up(bar, BAR_UP + z), base) for z in (0.2, 0.6, 1.2, 2.0, 3.0))
    d3 = min(hit(bar.translate((sg * x, 0.0, 0.0)), base) for sg in (1, -1) for x in (0.4, 1.0, 2.0, 3.0))
    boss = wheel_local() ^ _cyl(BOSS_R + 0.01, HUB_TOP + 0.02, SH, CR, 0.0)
    side = CLR + wheel_tilt() * (BAR_Z + K.SKEWER_D / 2 + BAR_UP - (W0 + HUB_TOP) / 2)
    gap = 9.0
    for a in range(0, 360, 5):
        b = _place(boss.translate((-side, 0.0, 0.0)), a, *O)          # 돋을이 축 쪽으로 가장 많이 다가온 자리
        for s_ in (0.8, -0.8):
            gap = min(gap, float(b.min_gap(bar.translate((0.0, s_, 0.0)), 9.0)))
    return free, d1, d2, d3, gap


@lru_cache(None)
def bar_loads():
    """손 10 N 이 플라이휠을 가장 나쁘게 기울일 때 앞을 막는 것이 받는 힘. 뒤는 받침판 가장자리, 앞은 막는 것에 닿고 굴대 관은 옆으로만 버틴다고 봄(실제로는 관도 돌림을 나눠 받아 더 작음).
    기우는 방향 5도마다, 크랭크는 가장 나쁜 자리, 앞으로 당기는 몫과 옆으로 미는 몫도 가장 나쁘게 섞음.
    돌려줌: (빗장이 받는 힘, 빗장 끝(관 밖)에 걸리는 몫, 견줌: 구멍을 좁혀 반지름 5 고리로 막았다면 고리가 받을 힘)"""
    g = affinity.translate(base_plan(), -O[0], -O[1]).intersection(circ(R_W))
    pts = np.array(g.exterior.coords)
    arm = Z_HAND - (W0 + HUB_TOP) / 2
    best = tip = ring = 0.0
    for k in range(0, 360, 5):
        u = np.array([math.cos(k * DEG), math.sin(k * DEG)])
        rb = float((pts @ u).max())
        num = HAND * math.hypot(CR + rb, arm)
        f = SK_BAR / 2 * abs(u[1])
        best, ring = max(best, num / (rb + f)), max(ring, num / (rb + K.RING_OD / 2))
        if f > TUBE_R:
            tip = max(tip, num / (rb + f))
    return best, tip, ring


def section_props(poly):
    """단면의 (넓이, 가운데 x, 왼쪽 끝(안쪽)의 단면 계수)"""
    c = np.asarray(orient(poly).exterior.coords, dtype=float)
    x, y, xn, yn = c[:-1, 0], c[:-1, 1], c[1:, 0], c[1:, 1]
    cr = x * yn - xn * y
    area = cr.sum() / 2.0
    cx = ((x + xn) * cr).sum() / 6.0 / area
    iyy = ((x * x + x * xn + xn * xn) * cr).sum() / 12.0 - area * cx * cx
    return area, cx, iyy / (cx - x.min())


@lru_cache(None)
def bar_stress():
    """(굴대 관 끝 빗장 홈의 한쪽 뿔 뿌리, 빗장 꼬치 휨). 두 비탈이 빗장을 마주 보고 막아 반씩 받되, 플라이휠이 빗장을 옆으로 끄는 마찰(0.5)만큼 한쪽이 더 받음.
    뿔은 비탈이 바깥으로 벌리는 몫과 닿는 자리가 안쪽으로 치우친 몫을 더함. 뿌리는 홈이 가장 넓은 높이(관이 가장 얇은 곳)"""
    f, tip, _ = bar_loads()
    a = CONE * DEG
    v = f * (0.5 + 0.5 / (2 * math.tan(a)))
    ar, cx, wi = section_props(circ(TUBE_R).intersection(box(K.FIT_D / 2, -20.0, 20.0, 20.0)))
    rs = K.SKEWER_D / 2
    h, xc = rs * math.cos(a) + BAR_UP, rs * math.sin(a)
    horn = v / ar + v * (math.tan(a) * h + cx - xc) / wi
    # 빗장: 관 밖으로 나온 끝에 걸릴 때 관 가장자리에서 꺾임, 관 가운데에 걸릴 때 두 뿔 사이(가장자리끼리)에서 꺾임 중 큰 것
    edge = math.sqrt(TUBE_R ** 2 - xc ** 2)
    return horn, max(tip * (SK_BAR / 2 - edge), f * edge / 2) / _w(K.SKEWER_D), v


def lever_slack():
    """(크랭크 핀 자리가 앞으로 갈 수 있는 가장 큰 거리, 지레·연결봉·빔 끝 고리에 힘이 걸리기 시작하는 크랭크 핀 자리의 거리): 앞이 작으면 당기는 힘은 빗장이 받음.
    지레는 받침대 핀을 끝으로 기울어 가운데 핀 자리는 (LV − LM)/LV 만큼만 앞으로 감"""
    move = DISC_FWD + wheel_tilt() * (CR + BOSS_R)
    slack = (Z_L[0] - SH) + ((Z_R[0] - Z_L[1]) + (RING_E - E_TOP)) * LV / (LV - LM)
    return move, slack


# ═════════════════ 귀(돌려 거는 고정) ═════════════════
@lru_cache(None)
def ear_report():
    """귀 셋: 끼우는 각에서는 귀가 열쇠 홈 안(걸리는 넓이 0), 일하는 한 바퀴 내내 귀가 상대 판을 덮는 넓이(가장 작은 값, mm²)"""
    out = {}
    s = sweep()

    def cover(eg, plate):
        return eg.intersection(plate).area

    # B: 받침대 귀(받침대 좌표 B_KEY) ↔ 지레 B 눈(지레 좌표, 열쇠 홈 B_NOTCH)
    lev_eye = circ(EYE_R, (LV, 0.0)).difference(key_hole(PIN_B, B_NOTCH, (LV, 0.0)))
    def lev_plate(t):
        return affinity.translate(affinity.rotate(lev_eye, t["lev"] / DEG, origin=(0, 0)), *t["A"])
    key_t = dict(lev=(B_KEY - B_NOTCH) * DEG, A=(O[0] - LV * math.cos((B_KEY - B_NOTCH) * DEG), O[1] - LV * math.sin((B_KEY - B_NOTCH) * DEG)), B=O)
    eg = lambda t: ear_plan(PIN_B, B_KEY, t["B"])   # noqa: E731
    out["받침대 핀 B"] = (cover(eg(key_t), lev_plate(key_t)), min(cover(eg(t), lev_plate(t)) for t in s[::4]))
    # M: 지레 귀(지레 좌표 M_KEY) ↔ 연결봉 M 눈(연결봉 좌표 M_NOTCH)
    rod_eye = circ(ROD_W / 2).difference(key_hole(PIN_M, M_NOTCH))
    def rod_plate(t):
        return affinity.translate(affinity.rotate(rod_eye, t["rod"] / DEG, origin=(0, 0)), *t["M"])
    def m_ear(t):
        return ear_plan(PIN_M, t["lev"] / DEG + M_KEY, t["M"])
    kt = dict(lev=0.0, rod=(M_KEY - M_NOTCH) * DEG, M=(0.0, 0.0))
    out["지레 핀 M"] = (cover(m_ear(kt), rod_plate(kt)), min(cover(m_ear(t), rod_plate(t)) for t in s[::4]))
    # P: 받침판 귀(P_KEY) ↔ 빔 허브(빔 좌표 P_NOTCH)
    hub = circ(HUB_BR).difference(key_hole(SHAFT_P, P_NOTCH))
    def hub_plate(t):
        return affinity.translate(affinity.rotate(hub, t["beam"] / DEG, origin=(0, 0)), *P)
    pe = ear_plan(SHAFT_P, P_KEY, P)
    kt = dict(beam=(P_KEY - P_NOTCH) * DEG)
    out["빔 굴대 P"] = (cover(pe, hub_plate(kt)), min(cover(pe, hub_plate(t)) for t in s[::4]))
    return out


# ═════════════════ 출력 부품(뽑는 자세) ═════════════════
def _flat(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


@lru_cache(None)
def base_make():
    return _flat(base_asm())


@lru_cache(None)
def wheel_make():
    return _flat(wheel_local())


@lru_cache(None)
def slider_make():
    return _flat(slider_local())


@lru_cache(None)
def lever_make():
    return _flat(lever_local())


@lru_cache(None)
def rod_make():
    return _flat(rod_local())


@lru_cache(None)
def beam_make():
    return _flat(beam_local())


PARTS = [
    dict(file="145-base.stl", label="받침판(플라이휠 굴대 관(바퀴가 도는 통, 끝에 빗장 홈), 빔 굴대와 귀, 꼬치 구멍 넷, 한 몸)", count=1, make=base_make,
         pose="뒤판에 닿는 면을 바닥에 놓고 굴대가 위로 서게 뽑아요(귀 밑면이 50도 비탈이라 서포트 없이 뽑혀요)"),
    dict(file="145-wheel.stl", label="플라이휠(바퀴살(가운데에서 테로 뻗은 살) 4개, 크랭크 핀과 손잡이 구멍 한 몸)", count=1, make=wheel_make,
         pose="뒷면을 바닥에 놓고 크랭크 핀이 위로 서게 뽑아요"),
    dict(file="145-slider.stl", label="받침대(긴 홈 둘, 핀과 귀 한 몸)", count=1, make=slider_make,
         pose="뒷면을 바닥에 놓고 핀이 위로 서게 뽑아요(귀 밑면이 50도 비탈)"),
    dict(file="145-lever.stl", label="지레(크랭크 쪽 고리 받침 돋을(볼록 솟은 곳), 받침대 쪽 열쇠 홈, 가운데 핀과 귀 한 몸)", count=1, make=lever_make,
         pose="뒷면을 바닥에 놓아요(돋을 속 천장이 50도 원뿔이라 서포트 없이 뽑혀요)"),
    dict(file="145-rod.stl", label="연결봉(아래 열쇠 홈 구멍, 위 고리 받침 돋을(볼록 솟은 곳))", count=1, make=rod_make,
         pose="뒷면을 바닥에 놓아요(돋을 속 천장이 50도 원뿔이라 서포트 없이 뽑혀요)"),
    dict(file="145-beam.stl", label="빔(허브 열쇠 홈, 끝 핀과 마개 꼬치 구멍 한 몸)", count=1, make=beam_make,
         pose="뒷면을 바닥에 놓고 끝 핀이 위로 서게 뽑아요"),
]


# ═════════════════ 받침판 꼬치 뽑힘(n133 과 같은 셈) ═════════════════
def _peg_pull_edges(loads, anchors, plan):
    """loads: [(종류, 점 (x, y), 높이 h, 힘 크기)] — 'xy' 는 판과 나란한 힘(어느 방향이든: 들어 올리는 돌림은 h × 힘),
    'z' 는 앞으로 당기는 힘(판 가장자리에서 그 점까지 거리 × 힘). 판 둘레(볼록 껍질)의 변마다 들리려 할 때 꼬치 하나가 받는 가장 큰 뽑는 힘"""
    hull = list(orient(plan.convex_hull).exterior.coords)[:-1]
    cen = np.array(plan.centroid.coords[0])
    best = (0.0, None)
    for i in range(len(hull)):
        q, q2 = np.array(hull[i]), np.array(hull[(i + 1) % len(hull)])
        e = (q2 - q) / np.linalg.norm(q2 - q)
        nv = np.array([-e[1], e[0]])
        if np.dot(cen - q, nv) < 0:
            nv = -nv
        ma = 0.0
        for kind, pt, h, f in loads:
            if kind == "xy":
                ma += h * f
            else:
                ma += max(0.0, float(np.dot(np.array(pt) - q, nv))) * f
        ds = [float(np.dot(np.array(a) - q, nv)) for a in anchors]
        tpull = ma * max(ds) / sum(x * x for x in ds)
        if tpull > best[0]:
            best = (tpull, i)
    return best


Z_HAND = TIP - FING_L / 2


@lru_cache(None)
def _hull_edges():
    """받침판 둘레(볼록 껍질)의 변: (변 위 점, 바깥쪽 단위 법선, 꼬치들의 변까지 거리)"""
    plan = base_plan().simplify(0.3)
    hull = list(orient(plan.convex_hull).exterior.coords)[:-1]
    cen = np.array(plan.centroid.coords[0])
    anchors = [O] + [K.hole(x) for x in H_GUIDE] + [K.hole(H_ANCHOR)]
    out = []
    for i in range(len(hull)):
        q, q2 = np.array(hull[i]), np.array(hull[(i + 1) % len(hull)])
        if np.linalg.norm(q2 - q) < 1e-6:
            continue
        e = (q2 - q) / np.linalg.norm(q2 - q)
        nin = np.array([-e[1], e[0]])
        if np.dot(cen - q, nin) < 0:
            nin = -nin
        out.append((q, -nin, [float(np.dot(np.array(a_) - q, nin)) for a_ in anchors]))
    return out


def _pull_of(loads):
    """loads: [(종류, 점, 높이, 힘)] — 'v' = 판과 나란한 힘 벡터(그 방향 그대로), 'xy' = 크기만(가장 나쁜 방향), 'z' = 앞으로 당기는 힘.
    변마다 판을 들어 올리는 돌림(바깥쪽으로 미는 힘 × 높이, 앞으로 당김 × 변에서 거리)을 꼬치가 변에서 먼 만큼 나눠 받을 때 꼬치 하나의 가장 큰 힘(n133 과 같은 셈)"""
    best = 0.0
    for q, nout, ds in _hull_edges():
        ma = 0.0
        for kind, pt, h, f in loads:
            if kind == "v":
                ma += h * float(np.dot(np.array(f), nout))
            elif kind == "xy":
                ma += h * f
            else:
                ma += max(0.0, float(np.dot(np.array(pt) - q, -nout))) * f
        if ma > 0:
            best = max(best, ma * max(ds) / sum(x * x for x in ds))
    return best


@lru_cache(None)
def anchor_pull():
    """세 경우 중 가장 나쁜 것: 가) 빔을 붙잡고 손잡이를 억지로 돌림 — 자세·마찰·방향마다 굴대 관 O 와 빔 굴대 P 에 걸리는 실제 힘(방향 그대로) +
    손잡이 손 10 N(옆으로 가장 나쁜 방향, 앞으로 당김), 나) 빔을 허브 가까이에서 HOLD 로 밂(빔 굴대에 HOLD, 가장 나쁜 방향), 다) 손잡이만 손 10 N"""
    zw = (W0 + HUB_TOP) / 2
    zb = (Z_L[0] + BHUB_TOP) / 2
    hand = [("xy", O, Z_HAND, HAND), ("z", (O[0] + CR, O[1]), 0.0, HAND)]
    t_hand = HAND * CR
    worst1 = 0.0
    for mu in (0.0, 0.3, 0.5):
        for dirn in (1, -1):
            for qm in (1, -1):
                for i in range(0, N_F, 3):
                    s_ = solve(i, mu, 1.0, dirn, qm)
                    if s_ is None:
                        continue
                    u = s_[0]
                    q = HOLD if mu == 0.0 else min(HOLD, t_hand / max(abs(u[11]), 1e-9))
                    ld = [("v", O, zw, (-u[0] * q, -u[1] * q)), ("v", P, zb, (-u[9] * q, -u[10] * q))] + hand
                    worst1 = max(worst1, _pull_of(ld))
    out = {"빔 붙잡고 손잡이 돌림": worst1, "빔을 허브 가까이에서 밂": _pull_of([("xy", P, zb, HOLD)]), "손잡이만 당김": _pull_of(hand)}
    worst = max(out, key=out.get)
    return out[worst], worst, out


# ═════════════════ 응력 ═════════════════
def _w(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def boss_cut_w():
    """깎은 크랭크 돋을 단면(실제 입체를 자름)의 가장 작은 단면 계수(5도마다 도는 굽힘 방향)"""
    sec = K.D.man_slice(wheel_local(), (HUB_TOP + SH) / 2)
    out = 1e9
    for k in range(0, 360, 5):
        q = affinity.rotate(sec, k, origin=(0, 0))
        full, hole_ = Polygon(q.exterior), Polygon(q.interiors[0])
        a0, c0, _ = section_props(full)
        a1, c1, _ = section_props(hole_)
        i0 = _iyy(full)
        i1 = _iyy(hole_)
        cx = (a0 * c0 - a1 * c1) / (a0 - a1)
        ii = i0 - i1 - (a0 - a1) * cx * cx
        out = min(out, ii / max(cx - q.bounds[0], q.bounds[2] - cx))
    return out


def _iyy(poly):
    """x = 0 줄에 대한 단면 2차 모멘트"""
    a, cx, w = section_props(poly)
    return w * (cx - poly.bounds[0]) + a * cx * cx


@lru_cache(None)
def stress_rows():
    """(이름, 응력 N/mm², 한계). 힘은 hold_forces 의 최댓값, 손잡이 손 10 N 은 손잡이 쥐는 자리 높이에서 더해요"""
    h = hold_forces()
    zl, zr = sum(Z_L) / 2, sum(Z_R) / 2
    zw = (W0 + HUB_TOP) / 2
    zb = (Z_L[0] + BHUB_TOP) / 2
    fit = K.FIT_D
    rows = [
        ("플라이휠 굴대 관 뿌리(지름 12, 속 꼬치 구멍)", (h["O"] * (zw - Z_BASE) + HAND * (Z_HAND - Z_BASE)) / _w(2 * TUBE_R, fit), LIM_X),
        ("크랭크 돋을 뿌리(지름 14, 속 구멍)", (h["A"] * (zl - W1) + HAND * (Z_HAND - W1)) / _w(2 * BOSS_R, fit), LIM_X),
        ("크랭크 돋을의 깎은 자리(빗장 끝이 지나는 곳, 속 구멍)", (h["A"] * (zl - HUB_TOP) + HAND * (Z_HAND - HUB_TOP)) / boss_cut_w(), LIM_X),
        ("굴대 관 끝 빗장 홈의 뿔 뿌리", bar_stress()[0], LIM_X),
        ("크랭크 핀 뿌리(지름 10, 속 구멍)", (h["A"] * (zl - SH) + HAND * (Z_HAND - SH)) / _w(2 * PIN_A, fit), LIM_X),
        ("받침대 돋을 뿌리(지름 14)", h["B"] * (zl - S1) / _w(2 * BOSS_R), LIM_X),
        ("받침대 핀 뿌리(지름 10)", h["B"] * (zl - SH) / _w(2 * PIN_B), LIM_X),
        ("지레 핀 M 뿌리(지름 8)", h["M"] * (zr - Z_L[1]) / _w(2 * PIN_M), LIM_X),
        ("빔 끝 핀 뿌리(지름 10, 속 구멍)", h["E"] * (zr - Z_L[1]) / _w(2 * PIN_E, fit), LIM_X),
        ("빔 굴대 밑동 뿌리(지름 18, 빔을 HOLD 로 밀 때)", HOLD * (zb - Z_PAD) / _w(2 * PED_R), LIM_X),
        ("빔 굴대 뿌리(지름 12)", HOLD * (zb - SH) / _w(2 * SHAFT_P), LIM_X),
        ("빔 받침 자리 판(두께 6, 폭 28)", HOLD * zb / (28.0 * Z_PAD ** 2 / 6), LIM_P),
        ("지레 가운데(폭 16 두께 4, 판 안 굽힘)", h["M"] * LM * (LV - LM) / LV / (Z_L[1] - Z_L[0]) / LEV_W ** 2 * 6, LIM_P),
    ]
    # 빔 팔: 손이 빔을 반지름 r 에서 HOLD 로 붙잡을 때 굽힘 HOLD·r·(팔 − r)/팔 가 가장 큰 r = 팔/2. 그 자리 폭은 입체에서 잼
    sec = K.D.man_slice(beam_local(), sum(Z_L) / 2).intersection(box(BEAM / 2 - 0.2, -30, BEAM / 2 + 0.2, 30))
    wid = sec.bounds[3] - sec.bounds[1]
    rows.append(("빔 팔 가운데(손이 그 자리를 붙잡을 때)", HOLD * BEAM / 4 / ((Z_L[1] - Z_L[0]) * wid ** 2 / 6), LIM_P))
    zs = _w(K.SKEWER_D)
    rows.append(("손잡이 꼬치 휨(손가락 가운데 ~ 크랭크 핀 윗끝)", HAND * (Z_HAND - Z_L[1]) / zs, LIM_SK))
    rows.append(("빗장 꼬치 휨", bar_stress()[1], LIM_SK))
    rows.append(("안내 꼬치 휨(받침대 가운데 ~ 받침판 윗면)", h["N"] * ((S0 + S1) / 2 - Z_BASE) / zs, LIM_SK))
    return rows


def rod_buckle():
    ii = ROD_W * (Z_R[1] - Z_R[0]) ** 3 / 12.0
    return math.pi ** 2 * 2000.0 * ii / ROD ** 2


# ═════════════════ 손가락·끼임 ═════════════════
@lru_cache(None)
def finger_scan():
    best, who = 1e9, ""
    tip = HB0 + SK_HAN
    for a in range(0, 360, 30):
        t = kin(math.radians(a))
        d = all_solids(t)
        fz = _cyl(FING_D / 2, tip - FING_L, tip, *t["A"], 48)
        for k, m in d.items():
            if k in ("손잡이 꼬치",):
                continue
            if not _bb_hit(fz, m, FING_NEED + 1.0):
                continue
            g = float(fz.min_gap(m, FING_NEED + 1.0))
            if g < best:
                best, who = g, k
    return best, who, tip


def closing_gaps(frames, pairs, need):
    """자세마다 두 부품 앞모습 사이 거리(마디 둘레 excl 은 빼고). 가장 작은 값이 need 아래이고 0.5 넘게 변하는 쌍만. GLM 이 짠 함수(검토해 줄여 씀)"""
    out = []
    for a, b, excl in pairs:
        ds = []
        for i, fr in enumerate(frames):
            ga, gb = fr[a], fr[b]
            ex = [e[i] if isinstance(e, (list, tuple)) else e for e in excl]
            if ex:
                bl = unary_union(ex)
                ga, gb = ga.difference(bl), gb.difference(bl)
            if ga.is_empty or gb.is_empty:
                ds.append(None)
                continue
            ds.append(float(ga.distance(gb)))
        vals = [x for x in ds if x is not None]
        if vals and min(vals) < need and max(vals) - min(vals) > 0.5:
            out.append(dict(a=a, b=b, g=ds, min=min(vals), max=max(vals)))
    return out


@lru_cache(None)
def _plans():
    def pj(m):
        return K.D.man_project(m).simplify(0.15)
    return dict(wheel=pj(wheel_local()), slider=pj(slider_local()), lever=pj(lever_local()), rod=pj(rod_local()), beam=pj(beam_local()),
                skewer=circ(K.SKEWER_D / 2, n=24), ring=circ(K.RING_OD / 2, n=32))


def _front(t):
    pl = _plans()
    rot = lambda g, deg, c: affinity.translate(affinity.rotate(g, deg, origin=(0, 0)), *c)   # noqa: E731
    fr = {"플라이휠": rot(pl["wheel"], t["phi"] / DEG, t["O"]), "받침대": affinity.translate(pl["slider"], *t["B"]),
          "지레": rot(pl["lever"], t["lev"] / DEG, t["A"]), "연결봉": rot(pl["rod"], t["rod"] / DEG, t["M"]), "빔": rot(pl["beam"], t["beam"] / DEG, t["P"]),
          "손잡이": affinity.translate(pl["ring"], *t["A"]), "빔 끝 고리": affinity.translate(pl["ring"], *t["E"]),
          "빗장 꼬치": affinity.translate(unary_union([circ(TUBE_R), box(-K.SKEWER_D / 2, -SK_BAR / 2, K.SKEWER_D / 2, SK_BAR / 2)]), *O)}
    for i, h in enumerate(H_GUIDE):
        fr[f"안내 꼬치 {i + 1}"] = affinity.translate(pl["skewer"], *K.hole(h))
    fr["받침 꼬치"] = affinity.translate(pl["skewer"], *K.hole(H_ANCHOR))
    fr["받침판 굴대"] = circ(PED_R, P)
    return fr


PINCH_STEP = 2


@lru_cache(None)
def pinch():
    """손가락(지름 16, 뒤판 쪽으로 세워 넣음)이 끼는 틈: 앞에서 본 두 부품 사이 거리가 한 바퀴 동안 CLOSE_NEED(17.6) 아래로 닫히는 쌍.
    틈이 16 넘게 벌어지는 때가 있으면(손가락이 들어감) 틈이 12(손가락 4분의 1 눌림)를 지날 때 누르는 힘 = 손 돌림힘 ÷ (틈이 줄어드는 빠르기, mm/rad)"""
    n = 360 // PINCH_STEP
    ts = [kin(2 * math.pi * i / n) for i in range(n)]
    frames = [_front(t) for t in ts]
    mov = ["플라이휠", "받침대", "지레", "연결봉", "빔", "손잡이", "빔 끝 고리"]
    fixed = ["안내 꼬치 1", "안내 꼬치 2", "받침 꼬치", "빗장 꼬치", "받침판 굴대"]
    jr = 11.0
    jo = {("플라이휠", "지레"): "A", ("받침대", "지레"): "B", ("지레", "연결봉"): "M", ("연결봉", "빔"): "E", ("빔", "받침판 굴대"): "P",
          ("플라이휠", "빗장 꼬치"): "O", ("지레", "손잡이"): "A", ("플라이휠", "손잡이"): "A", ("연결봉", "빔 끝 고리"): "E", ("빔", "빔 끝 고리"): "E",
          ("받침대", "안내 꼬치 1"): "S", ("받침대", "안내 꼬치 2"): "S"}
    pairs = []
    for i, a in enumerate(mov):
        for b in mov[i + 1:] + fixed:
            j = jo.get((a, b)) or jo.get((b, a))
            if j == "S":
                continue
            ex = []
            if j:
                ex = [[circ(jr, t[j] if j in t else t["O"]) for t in ts]]
            pairs.append((a, b, ex))
    res = closing_gaps(frames, pairs, CLOSE_NEED)
    out = []
    t_hand = HAND * CR
    for r in res:
        g = r["g"]
        f12 = 0.0
        if r["max"] >= FING_D and r["min"] < 12.0:
            for i in range(n):
                a, b = g[i], g[(i + 1) % n]
                if a is None or b is None:
                    continue
                if (a - 12.0) * (b - 12.0) <= 0 and abs(a - b) > 1e-9:
                    rate = abs(a - b) / (2 * math.pi / n)
                    f12 = max(f12, t_hand / rate)
        out.append((r["a"], r["b"], r["min"], r["max"], f12))
    return out


# ═════════════════ 조립 길 ═════════════════
def _slide_clear(m, others, z0, step=1.0):
    worst, at = 0.0, z0
    z = z0
    while z >= -1e-9:
        mm = m.translate((0.0, 0.0, z))
        for k, o in others.items():
            if _bb_hit(mm, o):
                v = hit(mm, o)
                if v > worst:
                    worst, at = v, f"{k} 높이 {z:g}"
        z -= step
    return worst, at


PHI_ASM = 0.0


@lru_cache(None)
def assembly_path():
    """조립 순서대로 곧게 끼우기(그리고 귀 돌리기)에서 이미 끼운 것과 겹치는 부피 최댓값"""
    out = []
    st = statics()
    t = kin(PHI_ASM)
    mv = movers(t)
    cur = {"뒤판": st["뒤판"], "바닥판": st["바닥판"]}
    for k in ("굴대 꼬치", "안내 꼬치 1", "안내 꼬치 2", "받침 꼬치"):
        cur[k] = st[k]
    out.append(("받침판", *_slide_clear(st["받침판"], {k: v for k, v in cur.items() if "꼬치" not in k}, 30.0)))
    cur["받침판"] = st["받침판"]
    out.append(("플라이휠", *_slide_clear(mv["플라이휠"], {k: v for k, v in cur.items() if k != "굴대 꼬치"}, 30.0)))
    cur["플라이휠"] = mv["플라이휠"]
    worst_b = max(hit(st["빗장 꼬치"].translate((0.0, float(y), 0.0)), o) for y in range(0, 41) for o in cur.values())
    out.append(("빗장 꼬치(위에서 아래로)", worst_b, "위 40 mm 에서"))
    cur["빗장 꼬치"] = st["빗장 꼬치"]
    # 빔: 귀 각(팔이 위)으로 끼우고 일하는 각까지 돌림
    bk = _place(beam_local(), P_KEY - P_NOTCH, *P)
    out.append(("빔(팔을 위로)", *_slide_clear(bk, cur, 30.0)))
    worst_r = 0.0
    a0, a1 = P_KEY - P_NOTCH, t["beam"] / DEG % 360
    for k_ in range(0, 21):
        b = _place(beam_local(), a0 + (a1 - a0) * k_ / 20, *P)
        worst_r = max(worst_r, max(hit(b, o) for o in cur.values()))
    out.append(("빔 돌려 내리기", worst_r, "귀 각에서 일하는 각까지"))
    cur["빔"] = mv["빔"]
    # 책상에서: 연결봉을 지레 핀에(귀 각), 돌려 일하는 각으로. 지레를 받침대 핀에(귀 각), 돌려 지레를 눕힘
    lev0 = lever_local()
    rk = _place(rod_local(), M_KEY - M_NOTCH, LM, 0.0)
    out.append(("연결봉을 지레 핀에(책상)", *_slide_clear(rk, {"지레": lev0}, 12.0)))
    rel = (t["rod"] - t["lev"]) / DEG
    a0 = M_KEY - M_NOTCH - 360.0
    worst_r = 0.0
    for k_ in range(0, 25):
        r = _place(rod_local(), a0 + (rel - a0) * k_ / 24, LM, 0.0)
        worst_r = max(worst_r, hit(r, lev0))
    out.append(("연결봉 돌리기(지레 B 쪽으로 지나감)", worst_r, f"{a0:.0f}도에서 {rel:.0f}도"))
    unit = lev0 + _place(rod_local(), rel, LM, 0.0)
    sl0 = slider_local()
    ku = _place(unit.translate((-LV, 0.0, 0.0)), B_KEY - B_NOTCH, 0.0, 0.0)
    out.append(("지레를 받침대 핀에(책상)", *_slide_clear(ku, {"받침대": sl0}, 12.0)))
    worst_r = 0.0
    a0, a1 = B_KEY - B_NOTCH, 180.0 + t["lev"] / DEG
    for k_ in range(0, 21):
        u_ = _place(unit.translate((-LV, 0.0, 0.0)), a0 + (a1 - a0) * k_ / 20, 0.0, 0.0)
        worst_r = max(worst_r, hit(u_, sl0))
    out.append(("지레 돌려 눕히기", worst_r, "귀 각에서 일하는 각까지"))
    grp = mv["받침대"] + mv["지레"] + mv["연결봉"]
    out.append(("받침대·지레·연결봉 한 덩이", *_slide_clear(grp, cur, 30.0)))
    cur["받침대"], cur["지레"], cur["연결봉"] = mv["받침대"], mv["지레"], mv["연결봉"]
    for k in ("손잡이 꼬치", "손잡이 고리", "마개 꼬치", "빔 끝 고리"):
        out.append((k, *_slide_clear(mv[k], {kk: vv for kk, vv in cur.items() if not (k.startswith("손잡이") and kk == "손잡이 꼬치") and not (k == "빔 끝 고리" and kk == "마개 꼬치")}, 20.0)))
        cur[k] = mv[k]
    return out


# ═════════════════ 학생에게 ═════════════════
def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{L} mm {c}개" for L, c in sorted(by.items(), reverse=True))


_KS = kin_stats()
CUT_TXT = _cut_text()
_DP = dead_points()
RPS_TXT = int(beam_drive()[3] / (2 * math.pi))
RPS_C = int(beam_drive()[4] / (2 * math.pi))

GUIDE = dict(
    principle="빔(흔들리는 막대)과 크랭크(축에서 비껴난 곳에 핀이 달려 도는 팔)는 증기 기관 같은 오래된 기계에서 쓴 짝이에요. "
              "지레(긴 판)의 한 끝은 플라이휠(한번 돌면 계속 돌려는 무거운 바퀴)의 크랭크 핀에 매여 있어요. 다른 끝은 가로로만 오가는 받침대에 매여 있어요. "
              "지레 가운데 핀에서 연결봉(지레와 빔을 잇는 막대)이 빔 끝까지 이어져요. "
              f"크랭크가 한 바퀴 돌면 받침대는 크랭크 반지름의 두 배인 {_KS['stroke']:.0f} mm 를 갔다 오고, 지레 가운데가 오르내려 빔이 위아래로 약 {AMP:.1f}도씩 흔들려요. "
              "원래 그림에서는 반대로, 빔이 크랭크를 돌려요. 그런데 빔이 맨 위나 맨 아래에 닿는 두 자리(죽은 점)에서는 빔을 밀어도 크랭크가 돌지 않아요. "
              "진짜 기계는 무거운 플라이휠이 돌던 기세로 이 자리를 넘겨요. 출력한 플라이휠은 가벼워요. 그래서 여기서는 손잡이로 크랭크를 돌려 빔을 흔들어요. 크랭크가 미는 쪽은 막히는 자리가 없어요. "
              "받침대는 뒤판에 꽂은 꼬치 두 개를 긴 홈으로 타고 가로로만 미끄러져요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 얇은 고리(2 mm) {RINGS[2]}개도 준비해요. 자른 끝은 사포로 다듬어요.",
        f"받침판을 뒤판 앞에 대요. {SK_O} mm 꼬치를 받침판 굴대 관(바퀴가 끼워져 도는 통) 속으로 넣어 {H_O} 구멍에 꽂아요. {SK_GD} mm 꼬치 2개는 {H_GUIDE[0]}·{H_GUIDE[1]} 구멍에 꽂아요. "
        f"{SK_AN} mm 꼬치 1개는 {H_ANCHOR} 구멍에 꽂아요. 꼬치는 모두 받침판을 지나 뒤판에 꽂아요. 꼬치가 뒤판 뒤로 2 mm 나오게 밀어요.",
        f"플라이휠을 받침판 굴대 관에 끼워요. 크랭크 핀이 오른쪽을 보게 돌려요. {SK_BAR} mm 꼬치 1개가 빗장(문을 가로질러 잠그는 막대)이에요. 이 꼬치를 굴대 관 끝의 홈에 위에서 아래로 밀어 넣어요. "
        "관의 위와 아래로 꼬치가 똑같이 조금씩 나오게 해요. 이제 플라이휠은 앞으로 빠지지 않아요. 플라이휠을 한 바퀴 돌려 빗장 끝에 안 닿는지 봐요.",
        "빔의 허브 구멍 옆에는 작은 홈(열쇠 홈, 열쇠처럼 생긴 좁은 홈)이 있어요. 이 홈을 빔 굴대 위의 귀(작은 혀)에 맞춰요. 그러려면 빔 팔을 위로 세워야 해요. 그대로 굴대에 끼워요. 그다음 팔을 왼쪽으로 내려 눕혀요. 이제 빔은 빠지지 않아요.",
        "책상에서 해요. 연결봉을 지레와 직각으로 아래로 놓아요. 연결봉 끝의 열쇠 홈 구멍을 지레 가운데 핀의 귀(작은 혀)에 맞춰 끼워요. 그다음 연결봉을 지레 끝(받침대 쪽) 위를 지나 위로 돌려 세워요.",
        "책상에서 해요. 지레를 받침대와 직각으로 놓아요. 지레 끝의 열쇠 홈 구멍을 받침대 핀의 귀에 맞춰 끼워요. 그다음 지레를 받침대와 나란히 눕혀요. 플라이휠의 크랭크 핀이 오른쪽을 보게 돌려 놓아요. "
        "받침대와 지레와 연결봉은 한 덩이가 되었어요. 이 한 덩이를 앞에서 뒤판 쪽으로 밀어 끼워요. 받침대의 긴 홈 두 개는 안내 꼬치에, 지레 끝 큰 구멍은 크랭크 핀에, 연결봉 위 큰 구멍은 빔 끝 핀에 한꺼번에 들어가요. 세 곳을 눈으로 맞춘 뒤 밀어요.",
        f"{SK_HAN} mm 꼬치를 지레 돋을(볼록 솟은 곳) 구멍으로 넣어요. 크랭크 핀 속 끝까지 밀어 넣어요. 이 꼬치가 손잡이예요. 얇은 고리를 끼워요. 고리와 돋을 사이는 종이 두 장 두께만큼 띄워요.",
        f"{SK_CAP} mm 꼬치를 연결봉 위 돋을 구멍으로 넣어요. 빔 끝 핀 속 끝까지 밀어 넣어요. 얇은 고리를 끼워요.",
        f"손잡이 꼬치를 잡고 천천히 돌려요. 한 바퀴에 받침대는 {_KS['stroke']:.0f} mm 를 갔다 오고 빔은 한 번 오르내려요. 받침대와 플라이휠 사이에 손가락을 넣지 않아요.",
    ],
    ask=["손잡이를 한 바퀴 돌리는 동안 받침대가 끝에서 멈췄다 되돌아오는 자리는 크랭크가 어느 방향일 때인가요? 빔이 맨 위나 맨 아래에서 멈추는 자리와 같은가요?",
         "빔 끝을 손가락으로 위아래로 밀어 플라이휠을 돌려 보세요. 빔이 맨 위·맨 아래일 때 어떻게 되나요? 진짜 기계의 플라이휠은 왜 무거울까요?"],
    simplify=[
        "원래 그림은 빔이 크랭크를 돌려요. 여기서는 반대로 손잡이를 돌려 빔이 흔들리게 했어요. 빔이 맨 위·맨 아래일 때(죽은 점)에는 빔으로 크랭크를 밀 수 없어요. 그래서 플라이휠의 기세가 이 자리를 넘겨 줘야 해요. "
        f"계산해 보면 출력 플라이휠은 1초에 {RPS_TXT}바퀴 넘게 돌아야 해요. 빔을 손으로 밀 때 모자라는 일을 플라이휠의 기세로 메우려면 이만큼 빨라야 하기 때문이에요. "
        f"100원 동전 두 개를 붙여 무겁게 해도 {RPS_C}바퀴 넘게 돌아야 해서 손으로는 따라갈 수 없어요. 그래서 동전 칸(동전을 붙이는 자리)은 만들지 않았어요.",
        "크기는 모델(책의 기계를 본뜬 3D 설계) 그대로예요. 모델 값에 50 mm 를 곱한 크기예요. 플라이휠 지름은 88 mm, 크랭크 반지름은 14.5 mm 예요. 지레는 110 mm, 연결봉은 82.5 mm 예요. "
        "빔 팔은 62.5 mm 이고 꼬리는 15 mm 예요. 두 축 사이는 가로 111 mm, 세로 83 mm 예요. "
        f"받침대가 오가는 거리는 {_KS['stroke']:.0f} mm 예요. 빔은 위아래로 약 {AMP:.1f}도 흔들려요. 이 값도 그대로예요.",
        "손잡이는 크랭크 핀 속에 꽂은 꼬치예요. 축에서 14.5 mm 밖에 안 떨어져 있어요. 다른 번호의 손잡이는 보통 축에서 18 mm 떨어져 있어서, 이 손잡이는 그보다 짧아요. 더 멀리 달면 지레가 한 바퀴마다 손잡이를 가로질러서 달 수 없어요. "
        "대신 손잡이 끝을 앞으로 길게 빼서 손가락이 지레·고리에서 넉넉히 떨어지게 했어요.",
        "받침대 레일(미끄러지는 길) 대신 뒤판에 꽂은 꼬치 두 개를 받침대의 긴 홈이 타고 미끄러져요. 두 꼬치는 받침대 핀의 아래·위, 왼쪽·오른쪽에 엇갈려 있어요. 그래서 받침대가 비틀리지 않아요.",
        "핀과 굴대는 모두 부품과 한 몸이에요. 받침대 핀·지레 가운데 핀·빔 굴대는 끝에 작은 귀가 있어요. 귀는 끼울 때만 쓰는 각에서만 빠져요. 일할 때는 절대 가지 않는 각이에요. 플라이휠은 한 바퀴를 다 돌아서 귀를 쓸 수 없어요. 그래서 굴대 관 끝에 빗장 꼬치를 가로질러 막았어요. 고리는 둘뿐이에요.",
    ],
    note="부품은 모두 뒷면을 바닥에 놓고 뽑아요. 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. 귀 밑면과 돋을 속 천장이 50도 비탈이기 때문이에요. "
         "핀·굴대에는 손 힘이 걸려요. 그래서 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 30퍼센트 이상으로 해요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
@lru_cache(None)
def extent():
    lo_x, hi_x, lo_y, hi_y = 1e9, -1e9, 1e9, -1e9
    for a in range(0, 360, 10):
        for k, m in movers(kin(math.radians(a))).items():
            b = m.bounding_box()
            lo_x, hi_x, lo_y, hi_y = min(lo_x, b[0]), max(hi_x, b[3]), min(lo_y, b[1]), max(hi_y, b[4])
    b = base_asm().bounding_box()
    return min(lo_x, b[0]), max(hi_x, b[3]), min(lo_y, b[1]), max(hi_y, b[4])


def _walls():
    out = {}
    for p in PARTS:
        m = p["make"]()
        top = m.bounding_box()[5]
        w, z = 99.0, 0.25
        while z < top:
            sl = K.D.man_slice(m, z)
            if not sl.is_empty:
                w = min(w, K.min_wall(sl) or 99.0)
            z += 0.5
        out[p["file"]] = w
    return out


def check():
    rows = []
    ks = _KS
    # 1 자리
    lo_x, hi_x, lo_y, hi_y = extent()
    holes = (H_O,) + H_GUIDE + (H_ANCHOR,)
    pos_ok = all(K.name_of(*K.hole(n)) == n for n in holes) and abs(P[0] - O[0] - D_OP[0]) < 1e-9 and abs(P[1] - O[1] - D_OP[1]) < 1e-9
    inside = lo_x >= K.BOARD_X[0] and hi_x <= K.BOARD_X[1] and hi_y <= K.BOARD_Y[1] and lo_y >= K.BASE_TOP
    rows.append(K.row("자리: 꼬치가 뒤판 구멍에, 두 축 사이가 원본 그대로, 움직이는 부품·받침판이 뒤판 안", pos_ok and inside,
                      f"플라이휠 축 {H_O}{O}, 빔 축 P {P}(축 사이 {P[0] - O[0]:g}, {P[1] - O[1]:g} = 모델 {D_OP[0]:g}, {D_OP[1]:g}), 안내 꼬치 {H_GUIDE[0]}·{H_GUIDE[1]}, 받침 꼬치 {H_ANCHOR}. "
                      f"한 바퀴 동안 x {lo_x:.1f}~{hi_x:.1f}(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}), y {lo_y:.1f}~{hi_y:.1f}(바닥판 윗면 {K.BASE_TOP:g}, 뒤판 위 {K.BOARD_Y[1]:g})"))
    # 2 원본 움직임
    ok2 = abs(ks["stroke"] - 2 * CR) < 0.05 and ks["turns"] == 2 and abs(AMP - 6.16) < 0.05 and ks["by"] < 1e-9
    dp = ", ".join(f"크랭크 {a:.0f}도(빔 {b - 180:+.1f}도)" for a, b in _DP)
    rows.append(K.row("원본과 같은 움직임: 받침대 행정 = 크랭크 두 배, 한 바퀴에 한 번 오감, 빔 흔들림 모델 값(위아래 6.2도)", ok2,
                      f"받침대 핀 x {B_LO:.1f}~{B_HI:.1f}: 행정 {ks['stroke']:.2f}(크랭크 {CR:g} × 2), 방향 바뀜 {ks['turns']}곳. 빔 각 {ks['beam_lo'] - 180:+.2f}~{ks['beam_hi'] - 180:+.2f}도 "
                      f"(위아래 {AMP:.2f}도, 처음 설계는 축을 (110, 80)으로 옮겨 6.28도). 빔으로 돌릴 때의 죽은 점(빔이 멈추는 곳) 둘: {dp} — 크랭크와 지레가 일직선(0·180도)이 아니라 빔 끝이 맨 위·맨 아래인 곳"))
    # 3 막힘 없음
    ok3 = ks["dmin"] > abs(ROD - BEAM) + 20 and ks["dmax"] < ROD + BEAM - 20 and ks["lev"] < 15
    rows.append(K.row("크랭크가 한 바퀴 다 돌아도 막히지 않음", ok3,
                      f"지레 기울기 최대 {ks['lev']:.1f}도, 지레 M ~ 빔 축 거리 {ks['dmin']:.1f}~{ks['dmax']:.1f}(연결봉·빔이 일직선이 되는 {abs(ROD - BEAM):g}·{ROD + BEAM:g} 에서 20 넘게 떨어짐), "
                      f"연결봉 각 {ks['rod'][0]:.0f}~{ks['rod'][1]:.0f}도"))
    # 4 겹침(제자리)
    v1, w1, n1 = nominal_overlaps()
    rows.append(K.row("실제 입체끼리 겹침 0(제자리 한 바퀴)", v1 <= TOL_V, f"{n1}자세(10도마다) 모든 부품·꼬치·고리·뒤판·바닥판 쌍 겹침 최대 {v1:.4f} 세제곱 mm{('(' + w1 + ')') if v1 > 0 else ''}"))
    # 5 놀음
    pm, dl = play_margins()
    bl, bl_at, bl_parts = backlash()
    ok5 = all(m >= 0.0 for _, (m, *_) in pm)
    rows.append(K.row("놀음: 부품마다 따로 가장 나쁜 쪽으로 움직여도 맞닿지 않음(받치는 부품이 움직인 만큼 더함) · 헛도는 양 잼", ok5,
                      "놀음 거리(옆·앞·뒤, mm): " + ", ".join(f"{k} {v[0]:.1f}·{v[1]:.1f}·{v[2]:.1f}" for k, v in dl.items() if max(v) > 0.15) + ". 가장 빠듯한 쌍: "
                      + "; ".join(f"{a}~{b} 가장 가까운 {g:.2f}, 두 놀음 합 {nd:.2f}, 남는 {m:.2f}(크랭크 {at}도)" for (a, b), (m, g, nd, at) in pm)
                      + f". 손잡이를 꽉 잡고 빔 끝을 흔들면 헛도는 양: 위아래 {math.degrees(2 * bl):.2f}도(빔 끝 {2 * bl * BEAM:.1f} mm, 크랭크 {bl_at}도, 마디 놀음 반지름 {CLR:g} 일곱 개를 따로 가장 나쁜 쪽으로 더한 값)"))
    # 6 잠김
    lm = lock_mu()
    rows.append(K.row(f"받침대가 안내 꼬치에서 안 끼임: 잠기기 시작하는 마찰 {LOCK_NEED:.3f}(0.5 × 1.4 × 1.1 × 1.1) 이상", lm >= LOCK_NEED,
                      f"모든 접촉(핀 마찰 원 반지름 = 구멍 반지름, 홈 옆면, 받침대 바닥)에 같은 마찰을 주고 두 돌림 방향, 한 바퀴 {N_F}자세를 반복해 푼 값: {lm:.2f}. "
                      f"받침대 길이 {L_SL:.1f}, 지레가 미는 높이 {H_TIP:.1f}(받침대 뒷면에서), 안내 꼬치는 핀 줄 아래·위 {H_SK_Y:g}"))
    # 7 손 힘
    dt = drive_torque()
    t_hand = HAND * CR
    rows.append(K.row("손잡이를 손 10 N 으로 돌려 빔을 흔듦", t_hand / dt[0.5] > 5,
                      f"손 돌림힘 {t_hand:.0f} N·mm(손잡이는 축에서 {CR:g}). 빔 끝 짐 1 N 일 때 드는 돌림힘 마찰 0.3 이면 {dt[0.3]:.1f}, 0.5 면 {dt[0.5]:.1f} → 빔 끝 짐 {t_hand / dt[0.5]:.0f} N 까지(빔·연결봉·지레 무게는 1 N 도 안 돼요)"))
    # 8 응력
    h = hold_forces()
    st = stress_rows()
    pc = rod_buckle()
    ok8 = all(s <= lim for _, s, lim in st) and pc >= 3 * h["M"]
    rows.append(K.row(f"부러지지 않음: 빔을 붙잡고 손잡이를 억지로 돌리거나 손잡이를 붙잡고 빔을 {HOLD:g} N 으로 밀 때. 세로로 선 부분 {LIM_X:.2f}, 눕힌 판 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} N/mm² 아래(각각 10·15·35 를 1.1 로 나눔)", ok8,
                      f"빔 힘 {HOLD:g} N 의 근거: n125 와 같이 손가락 두 곳 × 마찰 0.5 × 집는 힘 50 N. 손잡이로 억지로 돌릴 때는 빔 힘이 min({HOLD:g}, 손 돌림힘 ÷ 빔 1 N 당 돌림힘) — 가장 작게는 {h['Qmin']:.1f} N. "
                      f"마디 힘 최댓값(마찰 0·0.3·0.5, 두 방향, 미는 쪽 둘, 360자세): 굴대 O {h['O']:.0f}, 크랭크 핀 A {h['A']:.0f}, 받침대 핀 B {h['B']:.0f}, 지레 핀 M {h['M']:.0f}, 빔 끝 E {h['E']:.0f}, 빔 굴대 P {h['P']:.0f}, 안내 꼬치 {h['N']:.0f} N. "
                      + "; ".join(f"{nm} {s:.1f}(한계 {lim:.1f})" for nm, s, lim in st) + f"; 연결봉 휘어짐 한계 {pc:.0f} N(힘의 {pc / h['M']:.1f}배)"))
    # 9 뽑힘
    pull, pw, pall = anchor_pull()
    rows.append(K.row(f"받침판을 붙잡는 꼬치({H_O}·{H_GUIDE[0]}·{H_GUIDE[1]}·{H_ANCHOR})가 안 뽑힘: 꼬치 하나에 {PEG_PULL / 1.1:.1f} N 아래(꼭 끼운 꼬치가 뽑히기 시작하는 {PEG_PULL:g} N 나누기 1.1, n133·n134 와 같은 셈)", pull <= PEG_PULL / 1.1,
                      "받침판 둘레(볼록 껍질)의 변마다 판이 들리려 할 때(판과 나란한 힘은 바깥쪽 성분 × 높이, 앞으로 당기는 힘은 변에서 거리 × 힘, 꼬치는 변에서 먼 만큼 나눠 받음) 꼬치 하나가 받는 가장 큰 힘: "
                      + ", ".join(f"{k} {v:.1f} N" for k, v in pall.items())
                      + f". 가) 는 120자세 × 마찰 셋 × 방향 둘 × 미는 쪽 둘의 실제 힘(굴대 관 높이 {(W0 + HUB_TOP) / 2:.1f}, 빔 굴대 높이 {(Z_L[0] + BHUB_TOP) / 2:.1f}), 손잡이 10 N 은 높이 {Z_HAND:.1f}. "
                      "손잡이를 앞으로 당기는 10 N 은 플라이휠, 빗장 꼬치, 굴대 관의 홈, 받침판을 차례로 거쳐 이 꼬치 넷이 나눠 받아요. 굴대 꼬치만 따로 앞으로 당기는 부품은 없어요"))
    fr, d1, d2, d3, bg = wheel_hold()
    bf, btip, bring = bar_loads()
    mv_a, sl_a = lever_slack()
    rows.append(K.row("플라이휠이 앞으로 안 빠짐: 지레·연결봉이 없어도 모양이 막음(입체를 움직여 봄), 당기는 힘은 빔 끝 고리에 안 감", fr <= TOL_V and min(d1, d2, d3) > 0.3 and bg >= 0.2 and mv_a * 1.1 < sl_a and HAND <= PEG_PULL / 1.1,
                      f"플라이휠은 앞으로 {DISC_FWD:.2f} mm 만 놀고(그때 겹침 {fr:.4f}) 더 가면 빗장 꼬치에 {d1:.1f}, 빗장은 굴대 관의 위가 좁은 홈에 앞으로 {d2:.1f}, 옆으로 {d3:.1f} 세제곱 mm 넘게 걸림(12자세). "
                      f"플라이휠이 기울고 빗장이 0.8 mm 치우쳐도 빗장 끝과 크랭크 돋을 사이 {bg:.2f} mm. 손 10 N 이 가장 나쁘게 걸려 바퀴가 기울 때 빗장이 받는 힘 {bf:.0f} N(마찰이 아니라 모양으로 받음. 구멍을 좁혀 고리로 막으면 고리가 {bring:.0f} N 을 받아 꼬치 마찰 {PEG_PULL / 1.1:.1f} N 을 넘음). "
                      f"크랭크 핀 자리는 앞으로 {mv_a:.2f} mm 까지만 가고, 지레와 연결봉을 거쳐 빔 끝 고리에 닿으려면 {sl_a:.2f} mm 가야 해서 그 고리와 마개 꼬치는 안 당겨짐. 손잡이 꼬치만 잡아당기는 힘은 10 N(한계 {PEG_PULL / 1.1:.1f})"))
    # 10 손가락
    fd, fw, ftip = finger_scan()
    rows.append(K.row(f"손가락: 손잡이 끝(지름 {FING_D:g}·길이 {FING_L:g})이 다른 것과 {FING_NEED:.1f} mm 이상(12 × 1.1), 꼬치 끝 {TIP:g} 이내", fd >= FING_NEED and ftip <= TIP,
                      f"손잡이 꼬치 끝 {ftip:.1f}(뒤판 앞면에서), 한 바퀴(30도마다) 가장 가까운 것 {fw} {fd:.1f} mm"))
    pc_ = pinch()
    bad = [p for p in pc_ if p[3] >= FING_D and p[2] < 12.0 and p[4] * 1.1 > PAIN / 4]
    txt = "; ".join(f"{a}~{b} {mn:.1f}~{mx:.1f}" + (f"(틈 12 에서 {f:.0f} N)" if f > 0 else ("(16 이 안 벌어져 손가락이 못 들어감)" if mx < FING_D else "(12 아래로 안 좁아짐)"))
                    for a, b, mn, mx, f in pc_)
    rows.append(K.row(f"손가락 끼임: 앞에서 본 두 부품 틈이 {CLOSE_NEED:.1f}(16 × 1.1) 아래로 닫히는 곳은 손가락이 못 들어가거나(16 미만), 12 아래로 안 좁아지거나, 틈 12 에서 누르는 힘이 {PAIN / 4:g} N(아파지는 {PAIN:g} N 의 4분의 1) ÷ 1.1 아래(n130 과 같은 셈)",
                      not bad, f"{PINCH_STEP}도마다 한 바퀴, 마디 둘레 {11:g} mm 는 뺌, 누르는 힘 = 손 돌림힘 {HAND * CR:.0f} N·mm ÷ 틈이 줄어드는 빠르기. 닫히는 쌍: " + (txt or "없음")))
    # 11 귀
    er = ear_report()
    ok11 = all(k0 < 0.01 and kw >= 5.0 for k0, kw in er.values())
    rows.append(K.row("귀: 끼우는 각에서는 열쇠 홈을 지나고(걸리는 넓이 0), 일하는 한 바퀴 내내 귀가 상대 판을 5 mm² 넘게 덮음", ok11,
                      "; ".join(f"{k} 끼우는 각 {a:.2f}, 일할 때 가장 작게 {b:.1f} mm²" for k, (a, b) in er.items())
                      + f". 일하는 각: 지레−받침대 ±{ks['lev']:.1f}도(끼울 때 {B_KEY - B_NOTCH:+.0f}), 연결봉−지레 {ks['rel_lr'][0]:.0f}~{ks['rel_lr'][1]:.0f}도(끼울 때 {M_KEY - M_NOTCH - 360:.0f}), 빔 {ks['beam_lo']:.0f}~{ks['beam_hi']:.0f}도(끼울 때 {P_KEY - P_NOTCH:.0f})"))
    # 12 살 두께
    wl = _walls()
    rows.append(K.row(f"살 두께 {K.MIN_WALL:g} mm 이상(모든 부품 0.5 mm 높이마다 단면)", min(wl.values()) >= K.MIN_WALL,
                      "가장 얇은 곳: " + ", ".join(f"{k.split('-', 1)[1][:-4]} {v:.2f}" for k, v in wl.items())))
    # 13 조립 길
    ap = assembly_path()
    worst = max(v for _, v, _ in ap)
    rows.append(K.row("조립 순서대로 곧게 끼우고 귀를 돌릴 때 걸리는 데 없음", worst <= TOL_V,
                      " → ".join(f"{nm}{'' if v <= TOL_V else f'({v:.3f} {at})'}" for nm, v, at in ap) + f": 겹침 최대 {worst:.4f} 세제곱 mm(1 mm 씩 내리고, 귀는 20칸으로 나눠 돌림)"))
    # 14 꼬치·고리
    tips = dict(손잡이=HB0 + SK_HAN, 관속=SK_BACK + SK_O, 안내=SK_BACK + SK_GD, 받침=SK_BACK + SK_AN, 마개=EB0 + SK_CAP)
    n_rings = len([k for k in all_solids(kin(0.0)) if "고리" in k])
    ok14 = (max(tips.values()) <= TIP and n_rings == RINGS[2] and all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS)
            and tips["관속"] <= BAR_Z - K.SKEWER_D / 2 - 0.1 and tips["관속"] >= Z_BASE + 6.0 and HEAD_TOP <= Z_L[0] - 1.0 and tips["마개"] >= RING_E + 2.0 + 0.5
            and tips["안내"] <= S1 and tips["안내"] >= S0 + 6.0 and all(s_["len"] for s_ in SKEWERS if s_["at"]) and abs(-K.BOARD_T - SK_BACK - 2.0) < 1e-9)
    rows.append(K.row("꼬치 길이 5 mm 단위·15 이상, 뒤판에 꽂는 꼬치는 뒤로 2 mm, 끝은 뒤판 앞 60 이내, 고리 수", ok14,
                      f"{CUT_TXT}; 꼬치 앞끝: " + ", ".join(f"{k} {v:.1f}" for k, v in tips.items())
                      + f". 관 속 꼬치는 빗장({BAR_Z - K.SKEWER_D / 2:.1f}~{BAR_Z + K.SKEWER_D / 2:.1f}) 뒤에서 끝나고 굴대 관 윗면 {HEAD_TOP:g} 은 지레 뒷면 {Z_L[0]:g} 아래, 안내 꼬치는 받침대 판({S0:g}~{S1:g}) 안에서 끝남. 얇은 고리 {n_rings}개"))
    # 15 출력
    msgs, ok15 = [], True
    for p in PARTS:
        m = p["make"]()
        b = m.bounding_box()
        tm = K.to_mesh(m)
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        oh = float(ar[(nz < -0.72) & (zc > 0.05)].sum())
        wt = _watertight(m)
        fit = (b[3] - b[0]) <= K.BED - 6 and (b[4] - b[1]) <= K.BED - 6 and abs(b[2]) < 1e-6
        ok15 = ok15 and wt and fit and oh < 1.0
        msgs.append(f"{p['file'].split('-', 1)[1][:-4]} {b[3] - b[0]:.0f}×{b[4] - b[1]:.0f}×{b[5]:.1f}(뜬 면 {oh:.2f} mm²)" + ("" if wt else " 물샘"))
    rows.append(K.row("출력: 물샐틈없음, 서포트 없음(45도 넘게 뜬 면 없음), 바닥 z=0, 판 안", ok15, "; ".join(msgs)))
    # 16 원본처럼 빔으로 돌리기(뺀 까닭)
    w_, ii, mass, om, om_c, ic = beam_drive()
    rps = om / (2 * math.pi)
    rows.append(K.row(f"원본처럼 빔으로 돌리기는 손으로 어려움(손잡이로 돌리게 바꾼 까닭, 학생 글의 1초에 {RPS_TXT}바퀴)", om_c / (2 * math.pi) > 3.0 and f"{RPS_TXT}바퀴" in GUIDE["simplify"][0],
                      f"빔 끝을 손 {HAND:g} N 으로 빔이 가는 쪽으로 밀 때(마찰 0.3) 빔이 미는 것만으로 모자라는 일 {w_:.0f} N·mm(두 죽은 점 둘레). "
                      f"플라이휠 관성 {ii:.0f} g·mm²(무게 {mass:.0f} g, 속 채움 {FILL:.0%}) 로 메우려면 ω ≥ {om:.0f} rad/s = 1초에 {rps:.1f}바퀴(손으로 흔들 수 있는 3바퀴 안팎보다 커요). "
                      f"100원 동전 둘({COIN_M:g} g, 축에서 {COIN_R:g})을 붙여도 관성 {ic:.0f} 이 더해질 뿐이라 1초에 {om_c / (2 * math.pi):.1f}바퀴가 필요해요. 그래서 동전 칸·빔 손잡이(덤)는 뺐어요"))
    # 17 수
    n_sk = sum(s_["count"] for s_ in SKEWERS)
    rows.append(K.row("부품·꼬치·고리 수(검토 목표: 부품 5~6, 꼬치 6~7, 고리 3 이하)", len(PARTS) <= 6 and n_sk <= 7 and RINGS[2] <= 3,
                      f"출력 {len(PARTS)}개, 꼬치 {n_sk}개, 얇은 고리 {RINGS[2]}개. 플라이휠은 한 바퀴 다 돌아 귀를 쓸 수 없어 빗장 꼬치로 막고, "
                      "두 고리(크랭크 핀 A·빔 끝 E)는 받침대·지레·연결봉 한 덩이를 끼울 때 함께 닫히는 마디라 귀를 돌릴 수 없어요"))
    return rows


# ═════════════════ 그림 ═════════════════
N_FIG = 40.0
_FP = {}


def front_proj(m, key=None):
    """앞에서 본 모양: 높이마다 자른 단면의 합"""
    k = key or id(m)
    if k in _FP:
        return _FP[k][1]
    b = m.bounding_box()
    zs = list(np.arange(b[2] + 0.3, b[5] - 0.1, 1.0)) + [b[5] - 0.15]
    g = unary_union([K.D.man_slice(m, float(z)) for z in zs])
    _FP[k] = (m, g)
    return g


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


SKC = ("#c8a165", "#6b4f2a")
RGC = ("#dbe3ec", "#64748b")


def draw_assembly():
    f = K.Fig(1200, 740)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, f"주황 빗금 = 출력 부품, 파란 이름 = 꼬치 구멍. 크랭크 각 {N_FIG:.0f}도인 모습. 점선 = 빔이 가장 높을 때·가장 낮을 때", "s", "start", px=True)
    f.at(400, 640, 3.0)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    t = kin(math.radians(N_FIG))
    d = all_solids(t)
    f.path(front_proj(d["받침판"], "base"), "#fde3c4", "#b45309", 1.0, 0.95)
    for h_ in (H_O,) + H_GUIDE + (H_ANCHOR,):
        f.skewer_end(*K.hole(h_), h_, dy=-3.0)
    f.printed(front_proj(d["받침대"]), 0.9)
    f.printed(front_proj(d["플라이휠"]), 0.9)
    f.path(front_proj(d["빗장 꼬치"], "bar"), *SKC, 0.8)
    # 빔 끝 자리(맨 위·맨 아래)
    s = sweep()
    for tt in (max(s, key=lambda q: q["E"][1]), min(s, key=lambda q: q["E"][1])):
        g = affinity.translate(affinity.rotate(K.D.man_project(beam_local()), tt["beam"] / DEG, origin=(0, 0)), *P)
        f.path(g, "none", "#64748b", 0.8, 0.9, dash="4 3")
    f.printed(front_proj(d["빔"]), 0.9)
    f.printed(front_proj(d["지레"]), 0.85)
    f.printed(front_proj(d["연결봉"]), 0.8)
    for k in ("손잡이 고리", "빔 끝 고리"):
        f.path(front_proj(d[k]), *RGC, 0.8, 0.95)
    for k in ("손잡이 꼬치", "마개 꼬치"):
        f.path(front_proj(d[k]), *SKC, 0.8)
    A, B, M, E = t["A"], t["B"], t["M"], t["E"]
    f.label(A[0], A[1], -112, 120, "손잡이 꼬치(크랭크 핀 속)", "start")
    f.label(O[0] - 30, O[1] + 28, -112, 136, "플라이휠(바퀴살 넷)", "start")
    f.label(O[0], O[1] - 9, -112, 24, "굴대 관과 빗장 꼬치", "start")
    f.label((A[0] + B[0]) / 2 + 14, (A[1] + B[1]) / 2 + 2, -6, 100, "지레(긴 판)", "start")
    f.label(M[0], M[1] - 2, -20, 30, "지레 가운데 핀(귀)", "start")
    f.label((M[0] + E[0]) / 2, (M[1] + E[1]) / 2, -6, 120, "연결봉", "start")
    f.label(B[0] + 20, B[1] - 8, 60, 24, "받침대(긴 홈 둘, 핀에 귀)", "start")
    f.label(80, 54, 84, 92, "받침판(한 몸)", "start")
    f.label(P[0], P[1], P[0] + 16, 166, "빔 굴대(귀)", "start")
    f.label(P[0] - 30, P[1] - 4, 0, 162, "빔(흔들리는 막대)", "start")
    f.label(E[0], E[1], -84, 158, "빔 끝 핀·마개 꼬치·고리", "start")
    f.arc_arrow(O[0], O[1], CR + 22, 80, 160)
    f.text(O[0] - 26, O[1] + 40, "돌려요", "s", "end")
    f.line(B_LO, O[1] - 24, B_HI, O[1] - 24, "dim", True, True)
    f.text((B_LO + B_HI) / 2, O[1] - 29, f"받침대가 오가는 길 {_KS['stroke']:.0f} mm", "s")
    f.text(2, 124, f"빔 끝: 위아래로 {AMP:.1f}도씩(점선)", "s", "start")
    # 오른쪽에서 본 모습
    f.text(800, 96, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(850, 640, 3.0)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    f.path(side_proj(d["받침판"]), "#fde3c4", "#b45309", 0.9, 0.95)
    for k in ("받침대", "플라이휠", "빔", "지레", "연결봉"):
        f.printed(side_proj(d[k]), 0.85)
    for k in ("굴대 꼬치", "안내 꼬치 1", "안내 꼬치 2", "받침 꼬치", "빗장 꼬치", "손잡이 꼬치", "마개 꼬치"):
        f.path(side_proj(d[k]), *SKC, 0.8)
    for k in ("손잡이 고리", "빔 끝 고리"):
        f.path(side_proj(d[k]), *RGC, 0.8, 0.95)
    K.notes(f, 680, [f"● 손잡이를 돌리면 지레 한 끝이 받침대를 안내 꼬치 위에서 가로로 {_KS['stroke']:.0f} mm 오가게 하고, 가운데 핀이 연결봉을 거쳐 빔을 위아래로 {AMP:.1f}도씩 흔들어요.",
                     "● 뒤에서 앞으로: 받침판, 플라이휠·받침대, 지레·빔, 연결봉. 플라이휠은 빗장 꼬치가, 손잡이와 빔 끝은 고리가, 나머지 핀은 귀가 잡아요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1180, 860)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    S = 2.0

    def put(m, cx, cy, title, lines=(), deg=0.0):
        if deg:
            m = m.rotate((0.0, 0.0, deg))
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, S)
        g.text(cx, cy - hh * S - 22, title, "t", "middle", px=True)
        sh = lambda q: affinity.translate(q, -(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2)   # noqa: E731
        g.printed(sh(K.D.man_plan(m)), 1.0)
        for z in np.arange(b[2] + 4.3, b[5] - 0.2, 2.0):                    # 위로 선 핀·돋을·귀의 윤곽(높이 2 mm 마다)
            g.path(sh(K.D.man_slice(m, float(z))), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate(lines):
            g.text(cx, cy + hh * S + 40 + 14 * i, tx, "s", "middle", px=True)

    put(base_make(), 230, 230, "받침판(굴대 관·빔 굴대 한 몸)", [f"굴대 관 지름 {2 * TUBE_R:g}, 빔 굴대 지름 {2 * SHAFT_P:g}(끝에 귀)", "관 끝에 빗장 꼬치 홈, 꼬치 구멍 넷"])
    put(wheel_make(), 610, 200, "플라이휠(뒷면이 아래)", [f"지름 {2 * R_W:g}, 크랭크 핀 지름 {2 * PIN_A:g}(축에서 {CR:g})", "핀 속에 손잡이 꼬치 구멍"])
    put(slider_make(), 930, 200, "받침대(핀이 위로)", [f"긴 홈 둘(폭 {K.TURN_D:g}), 핀 지름 {2 * PIN_B:g}과 귀"])
    put(lever_make(), 330, 530, "지레", [f"구멍 사이 {LV:g}, 가운데 핀(지름 {2 * PIN_M:g}, 귀)은 크랭크 쪽에서 {LM:g}", "크랭크 쪽 돋을 속에 고리 받침 층"])
    put(rod_make(), 760, 530, "연결봉", [f"구멍 사이 {ROD:g}, 폭 {ROD_W:g}", "아래 구멍 열쇠 홈, 위 돋을 속 고리 받침 층"])
    put(beam_make(), 760, 690, "빔(끝 핀이 위로)", [f"팔 {BEAM:g}, 꼬리 {TAIL:g}, 허브 열쇠 홈", "끝 핀 속에 마개 꼬치 구멍"])
    K.notes(g, 810, [
        f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 얇은 것(2 mm) {RINGS[2]}개.",
        "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS),
    ])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


STEP_COLS, STEP_ROWS = ("A", "U"), (1, 15)


def draw_steps():
    t = kin(PHI_ASM)
    mv, st = movers(t), statics()
    P2 = front_proj
    base, wh, bar = P2(st["받침판"], "base"), P2(mv["플라이휠"]), P2(st["빗장 꼬치"], "bar")
    sl, lv, rd, bm = P2(mv["받침대"]), P2(mv["지레"]), P2(mv["연결봉"]), P2(mv["빔"])
    bm_key = P2(_place(beam_local(), P_KEY - P_NOTCH, *P))
    hdl, rga, cap, rge = P2(mv["손잡이 꼬치"]), P2(mv["손잡이 고리"]), P2(mv["마개 꼬치"]), P2(mv["빔 끝 고리"])
    sks = [H_O] + list(H_GUIDE) + [H_ANCHOR]
    T = GUIDE["steps"]
    old1 = [base]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=[base], sk=sks),
        dict(cap=T[2], new=[wh, bar], old=old1, sk_old=sks),
        dict(cap=T[3], new=[bm_key, bm], old=old1 + [wh, bar], sk_old=sks, spin=[(P[0], P[1], 26, 90, 175)]),
        dict(cap=T[4], new=[lv, rd], old=old1 + [wh, bar, bm], sk_old=sks),
        dict(cap=T[5], new=[sl], old=old1 + [wh, bar, bm, lv, rd], sk_old=sks),
        dict(cap=T[6], new=[hdl, rga], old=old1 + [wh, bar, bm, sl, lv, rd], sk_old=sks,
             stack=[("크랭크 핀", Z_L[1] - HB0, "old"), ("지레 돋을", A_TOP - Z_L[1] + 0.2, "old"), ("고리", 2.0, "ring"), ("손잡이", HB0 + SK_HAN - RING_A - 2.0, "gap")],
             stack_title="손잡이 꼬치 옆모습(왼쪽 뒤, 오른쪽 앞)"),
        dict(cap=T[7], new=[cap, rge], old=old1 + [wh, bar, bm, sl, lv, rd, hdl, rga], sk_old=sks),
        dict(cap=T[8], old=old1 + [wh, bar, bm, sl, lv, rd, hdl, rga, cap, rge], sk_old=sks, spin=[(O[0], O[1], CR + 22, 20, 120)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=STEP_COLS, rows=STEP_ROWS, per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요.",
                              "5·6단계(책상)는 판 위에 그렸지만 판 밖에서 해요. 귀는 끼울 때의 각에서만 열쇠 홈을 지나요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T = GUIDE["steps"]
    t = kin(PHI_ASM)
    mv, st = movers(t), statics()
    return dict(
        turn=0,
        view=dict(az=-30, el=16, zoom=1.0),
        steps=[
            dict(text=T[0], add=[]),
            dict(text=T[1], add=[dict(kind="print", file="145-base.stl", solid=st["받침판"]),
                                 dict(kind="skewer", len=SK_O, at=H_O, solid=st["굴대 꼬치"])]
                 + [dict(kind="skewer", len=SK_GD, at=h, solid=st[f"안내 꼬치 {i + 1}"]) for i, h in enumerate(H_GUIDE)]
                 + [dict(kind="skewer", len=SK_AN, at=H_ANCHOR, solid=st["받침 꼬치"])]),
            dict(text=T[2], add=[dict(kind="print", file="145-wheel.stl", solid=mv["플라이휠"]), dict(kind="skewer", len=SK_BAR, at="빗장", solid=st["빗장 꼬치"])]),
            dict(text=T[3], add=[dict(kind="print", file="145-beam.stl", solid=mv["빔"])]),
            dict(text=T[4], add=[dict(kind="print", file="145-lever.stl", solid=mv["지레"]), dict(kind="print", file="145-rod.stl", solid=mv["연결봉"])]),
            dict(text=T[5], add=[dict(kind="print", file="145-slider.stl", solid=mv["받침대"])]),
            dict(text=T[6], add=[dict(kind="skewer", len=SK_HAN, at="손잡이", solid=mv["손잡이 꼬치"]), dict(kind="ring", t=2, solid=mv["손잡이 고리"])]),
            dict(text=T[7], add=[dict(kind="skewer", len=SK_CAP, at="빔 끝", solid=mv["마개 꼬치"]), dict(kind="ring", t=2, solid=mv["빔 끝 고리"])]),
            dict(text=T[8], add=[]),
        ])
