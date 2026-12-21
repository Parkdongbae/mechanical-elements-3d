# 141 띠톱 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m141.ts(키트 src/mm507/kit/k140.ts 의 K141·sawFrame141·sawTable141), 설계표 docs/mm507-sheets/141.md.
# 원문 「끝없는 띠톱: 풀리의 연속 회전이 톱날의 곧은 부분에 연속 직선 운동을 준다」.
#   같은 크기 풀리 둘이 같은 세로줄 위아래에 있고, 끝없는 띠(여기서는 고무줄)가 위 풀리 위쪽 반 바퀴와 아래 풀리 아래쪽 반 바퀴를 감아요.
#   손잡이로 위 풀리를 시계 방향으로 돌리면 오른쪽 곧은 가닥(톱날이 켜는 쪽)이 작업대 틈을 지나 곧게 내려가요.
#
# 원본과 같은 것: 풀리 축 x 11.5, 위 축 높이 130, 띠 가운데 반지름 약 15(모델 15.35), 두 곧은 가닥이 나란한 세로줄, 감긴 각 180도씩,
#   왼쪽으로 퍼진 C 자 주물 기둥(윤곽 21점 그대로)과 받침판, 작업대 높이 52~54.5 · 오른쪽 받침 기둥 · 1/4 호 받침.
# 바꾼 것(까닭은 GUIDE.simplify):
#   · 띠: 강철 띠 대신 고무줄(집에 있는 것). 얇은 출력 띠(PLA 0.4~0.6)는 지름 26 풀리에서 굽힘 응력이 한도를 훨씬 넘어 고르지 않았다(check 에 숫자).
#   · 풀리 홈: 앞쪽은 곧은 턱, 뒤쪽은 45도 비탈인 「모서리 홈」 — 고무줄이 비탈에 밀려 앞 턱 모서리에 박혀(쐐기) 납작 테보다 2.4배 꽉 물고, 앞뒤로 밀려도 안 빠짐.
#   · 아래 축을 2 mm 내림(34.5 에서 32.5): 홈 턱(반지름 18)이 두께 3 작업대 밑에 1 mm 띄워 들어가게. 작업대 왼쪽 끝은 왼쪽 가닥 바로 옆(틈 옆 살이 가늘어지지 않게), 틈은 앞으로 열림.
#   · 축: 뒤판 보스 대신 주물 기둥 판과 한 몸인 출력 굴대(위 지름 10 — 손잡이 힘, 아래 지름 7 — 굴대 마찰을 줄임). 기둥 판은 뒤판에 꼬치 둘로 댐.
#   · 아래 풀리: 앞 턱 앞에 45도로 깎은 덧살 4 — 굴대에 얹힌 길이를 늘려 덜 기울게(두 홈의 어긋남이 고무줄이 비탈을 넘는 양의 절반 아래).
#   · 손잡이: 판화·원문에 없고 어느 바퀴를 돌리는지도 없음(모델이 아래 바퀴로 정함). 아래 축(32.5)에 손잡이(축에서 18 이상)를 달면 아래로 왔을 때
#     손가락이 바닥판에 닿아(손가락 자리 12 가 아니라 −1.5) 위 풀리에 붙임(위 풀리가 구동). 원본대로 하려면 기계 전체를 14 mm 올리고 작업대 앞을 줄여야 함.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +. 조립 입체는 모두 뒤판 앞면 z = 0(뒤판 z −6~0).
# 풀리의 「출력 좌표」: 앞면이 바닥(z' = 0), 뒤로 갈수록 +. 조립에서는 y 축으로 180도 돌려 놓는다.
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 141
NAME = "띠톱"
MODEL = "m141"
DEG = math.pi / 180
U = K.UNIT


def mx(v):
    return U * v


def my(v):
    return K.BASE_TOP + U * (v - 0.18)            # 모델 y 0.18(받침대 바닥) = 바닥판 윗면 8


def w141(px, py):
    """판화(4배 확대본 px) 좌표 → mm (kit/k140.ts 의 w141 과 같은 식)"""
    return (mx((px - 950) * 0.0017), my(0.18 + (1650 - py) * 0.0017))


# ═════════════════ 원본(모델 곱하기 50) ═════════════════
CX = mx(0.23)                       # 두 축의 x 11.5
YU = my(2.62)                       # 위 축 130
M_YL = my(0.71)                     # 모델 아래 축 34.5
M_R = mx(0.30)                      # 모델 바퀴 반지름 15
M_RE = mx(0.307)                    # 모델 띠 가운데 반지름 15.35
M_BAND_T, M_BAND_W = mx(0.014), mx(0.07)   # 모델 톱날 띠 두께 0.7, 폭 3.5
M_TAB_Y = (my(1.06), my(1.11))      # 모델 작업대 아랫면·윗면 52, 54.5
M_TAB_X = (mx(-0.15), mx(1.38))     # 모델 작업대 가로 −7.5 ~ 69
POST_X = mx(0.69)                   # 받침 기둥 34.5
RIB_C = (mx(0.72), my(1.065))       # 1/4 호 받침 가운데 (36, 52.25)
RIB_R = (mx(0.47), mx(0.52))        # 23.5 ~ 26
FRAME_PTS = [w141(*p) for p in [(150, 1610), (330, 1400), (450, 1000), (520, 600), (640, 330), (780, 170), (880, 60), (1000, 45), (1100, 110),
                                (1150, 215), (1100, 310), (1000, 400), (900, 430), (830, 500), (800, 620), (795, 1275), (1085, 1275), (1150, 1340),
                                (1085, 1405), (800, 1405), (805, 1610)]]
BASE_X = (w141(140, 0)[0], w141(1500, 0)[0])   # 받침판 가로 −68 ~ 46.75
BASE_H = mx(0.07)                   # 받침판 높이 3.5

# ═════════════════ 자리 ═════════════════
YL = 32.5                           # 아래 축(모델 34.5 에서 2 내림 — 홈 턱이 두께 3 작업대 밑에 1 mm 띄워 들어가게)
CDIST = YU - YL                     # 축 사이 97.5
BASE_TOP = K.BASE_TOP

# ── 앞뒤(z) 쌓기 ──
T_PL = 4.0                          # 기둥 판 두께(뒤판 앞면에 댐)
GAP_T = 0.3
Z_D0 = T_PL + GAP_T                 # 풀리 뒤 돋음 끝 4.3

# ── 풀리(둘 다 같은 홈) ──
R_B = 13.0                          # 홈 바닥(앞 턱 모서리) 반지름
R_O = 18.0                          # 턱 바깥 반지름
CONE = R_O - R_B                    # 45도 비탈 길이 5
FF = 2.0                            # 위 풀리 앞 턱 두께(앞에 손잡이 판이 있음)
FF_L = 5.0                          # 아래 풀리 앞 턱 두께
HUB_F_L = 4.0                       # 아래 풀리 앞 턱 앞 덧살(앞을 45도로 깎음) — 굴대에 얹힌 길이를 늘려 덜 기울게
RIM = 1.0                           # 뒤 테 두께
BOSS = 1.0                          # 뒤 돋음
T_ARM = 10.0                        # 위 풀리 앞 손잡이 판 두께(손잡이 구멍 8 + 천장 2)
LD_U = T_ARM + FF + CONE + RIM + BOSS        # 위 풀리 길이 19
LD_L = HUB_F_L + FF_L + CONE + RIM + BOSS    # 아래 풀리 길이 16
Z_FR_U = Z_D0 + LD_U                # 위 풀리 앞면 23.3
Z_FR_L = Z_D0 + LD_L                # 아래 풀리 앞면(허브 앞면) 20.3
Z_G = Z_FR_L - HUB_F_L - FF_L       # 홈 앞 턱 뒷면(고무줄이 기대는 면) 11.3 — 두 풀리 같음
assert abs((Z_FR_U - T_ARM - FF) - Z_G) < 1e-9

PIN_RU, PIN_RL = 5.0, 3.5           # 굴대 반지름(위 지름 10 — 손잡이 힘, 아래 지름 7 — 굴대 마찰 돌림힘을 줄여 고무줄이 덜 미끄러지게)
BORE_CL = 0.2
FW_U, FW_L = 3.0, 2.0               # 굴대 구멍이 끝나는 앞 벽
R_HUB_U, R_HUB_L = 7.5, 6.5
WIN_R1 = R_B - 2.0                  # 바퀴살 창 바깥(홈 바닥에서 살 2)
SPOKE_W = 3.0
N_SPOKE = 6                         # 모델 바퀴살 6개

# ── 손잡이 ──
R_C = 24.0                          # 손잡이 구멍(축에서) — 손가락과 위 고리 사이를 넓히려고 24
ARM_W = 12.0
HOLE_DEP = 8.0
HAND_OUT = 27.0
HAND_LEN = int(HOLE_DEP + HAND_OUT)  # 35
TIP_H = Z_FR_U + HAND_OUT           # 손잡이 꼬치 끝 50.3
FINGER_D, FINGER_LEN = 16.0, 15.0
HAND_ANG = 90.0                     # 0도 자세에서 손잡이 방향(위)

# ── 굴대 끝(꼬치 굵기 가는 끝 + 얇은 고리) ──
TIP_D = round(K.SKEWER_D - 0.05, 3)
FRONT_HOLE_R = TIP_D / 2 + 0.4
AX_TIP_U = Z_FR_U - FW_U - 0.5      # 위 굴대(지름 10) 끝 19.8
AX_TIP_L = Z_FR_L - FW_L - 0.5      # 아래 굴대(지름 7) 끝 17.8
RING_U = (Z_FR_U + 0.3, Z_FR_U + 2.3)
RING_L = (Z_FR_L + 0.3, Z_FR_L + 2.3)
TIPZ_U = RING_U[1] + 2.0
TIPZ_L = RING_L[1] + 2.0

# ── 고무줄 띠 ──
BAND_D = (1.5, 2.0)                 # 고무줄 굵기(당겨진 상태, 둥근 것으로 봄) 범위
WALK = 1.6                          # 고무줄이 홈에서 뒤로 밀린다고 보는 양(두 풀리 홈의 어긋남 1.36 을 덮게 — check 에 숫자)
BAND_NAT = (220.0, 260.0)           # 사 올 고무줄 둘레(눌러 편 길이의 두 배) 범위
WALL_A = (45.0, 0.0)                # 홈 두 벽이 반지름 평면과 이루는 각: 뒤 비탈 45, 앞 턱 0


def band_seat(d):
    """둥근 고무줄(지름 d)이 앞 턱 면(z = Z_G)과 45도 비탈에 함께 닿을 때 가운데 (반지름, z)"""
    rho = d / 2
    return R_B + rho * (1 + math.sqrt(2)), Z_G - rho


RC_NOM, ZB_NOM = band_seat(sum(BAND_D) / 2)     # 15.11, 10.43
RC_RANGE = (band_seat(BAND_D[0])[0], band_seat(BAND_D[1])[0])   # 14.81 ~ 15.41
MARK_L = 5.0                        # 종이테이프 표시 폭(고무줄을 따라)
MARK_D = BAND_D[1] + 0.5            # 표시를 감은 자리의 굵기(테이프 두 겹 겹침까지)
RC_SLOT = (RC_RANGE[0] - BAND_D[1] / 2 + band_seat(MARK_D)[0] + WALK + MARK_D / 2) / 2   # 틈 가운데: 가는 고무줄 안쪽 끝 ~ 뒤로 밀린 표시 바깥 끝의 가운데

# ── 작업대(톱날이 지나는 틈) ──
TAB_T = 3.0                         # 작업대 두께(모델 2.5 — 손으로 눌러도 견디게 아래로 0.5 늘림)
TAB_Y = (M_TAB_Y[1] - TAB_T, M_TAB_Y[1])   # 51.5 ~ 54.5(윗면은 모델 그대로)
SLOT_HW = 3.5                       # 틈 반폭(가로)
SLOT_Z0 = 6.0                       # 틈 뒤 끝(앞으로 열림)
SLOT_XS = (CX - RC_SLOT, CX + RC_SLOT)
TAB_X = (SLOT_XS[0] + SLOT_HW, M_TAB_X[1])   # 왼쪽 끝 = 왼쪽 가닥 바로 옆(왼쪽 가닥은 작업대 왼쪽 끝을 스쳐 지나감)
TAB_Z1 = 25.0                       # 작업대 앞 끝(고무줄 앞으로 약 15 — 모델도 띠 앞으로 15)

# ── 기둥 판 꼬치 ──
PEGS = ["J13", "N1"]                # 위는 손잡이를 앞으로 당길 때, 아래는 아래 풀리를 앞으로 당길 때 꼬치 뽑는 힘이 작게(check 9)
PEG_XY = [K.hole(h) for h in PEGS]
R_PEGB = 5.5                        # 꼬치 구멍 둘레 돋음(살 2 넘게) — 판화 윤곽 밖으로 조금만 나오게
SK_P = (15, -8.0, 7.0)              # 꼬치 길이, 뒤 끝(뒤판 뒤로 2), 앞 끝(판 앞으로 3)

# ── 힘 ──
MU, MU_BAD = 0.3, 0.5
T_MIN, T_MAX = 0.2, 3.0             # 고무줄 한 가닥 당김 범위(뉴턴): 가늘고 덜 늘어난 것 ~ 굵고 많이 늘어난 것
PLA, FILL = 1.24, 0.55
E_PLA = 3500.0                      # PLA 탄성 계수(메가파스칼)
SIG_SPRING = 15.0                   # 출력 스프링(휨) 허용
SIG_LAYER = 10.0
SIG_SK = 35.0
HAND_N = 10.0
PEG_PULL = 15.0
ANGS = list(range(0, 360, 30))


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def cyl(r, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def rev(pts, seg=160):
    return mf.Manifold.revolve(mf.CrossSection([[tuple(map(float, p)) for p in pts]]), seg)


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _bb_hit(a, b, pad=0.0):
    p, q = a.bounding_box(), b.bounding_box()
    return all(p[k] - pad < q[k + 3] and q[k] - pad < p[k + 3] for k in range(3))


def ovl(a, b):
    return vol(a ^ b) if _bb_hit(a, b) else 0.0


def gap(a, b, lim=40.0):
    return float(a.min_gap(b, lim)) if _bb_hit(a, b, lim) else lim


def _place(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def _polys(g):
    return list(g.geoms) if hasattr(g, "geoms") else ([] if g.is_empty else [g])


def tube(pts, r, seg=12):
    ball = lambda q: mf.Manifold.sphere(r, seg).translate(tuple(float(v) for v in q))
    m = None
    for a, b in zip(pts, pts[1:]):
        cap = mf.Manifold.batch_hull([ball(a), ball(b)])
        m = cap if m is None else m + cap
    return m


def mass_g(m, fill=FILL):
    return vol(m) / 1000 * PLA * fill


# ═════════════════ 풀리 ═════════════════
def spokes2d(r_out=WIN_R1 + 1.0):
    return unary_union([LineString([(0, 0), (r_out * math.cos((HAND_ANG + 360.0 / N_SPOKE * k) * DEG), r_out * math.sin((HAND_ANG + 360.0 / N_SPOKE * k) * DEG))]).buffer(SPOKE_W / 2, cap_style=2)
                        for k in range(N_SPOKE)])


def windows2d(r_in):
    ring = Point(0, 0).buffer(WIN_R1, 96).difference(Point(0, 0).buffer(r_in, 96))
    return ring.difference(spokes2d())


def groove_profile(z_front):
    """홈 부분 단면(반지름, 출력 z'): 앞 턱 뒷면 z_front 에서 홈 바닥 R_B, 45도 비탈로 R_O 까지, 뒤 테, 돋음 없음"""
    return [(R_O, z_front), (R_B, z_front), (R_O, z_front + CONE), (R_O, z_front + CONE + RIM)]


def zf_of(upper):
    """출력 좌표에서 홈 앞 턱 뒷면 높이(위: 손잡이 판 + 턱, 아래: 앞 허브 + 턱)"""
    return (T_ARM + FF) if upper else (HUB_F_L + FF_L)


def arm2d():
    return LineString([(0, 0), (0, R_C)]).buffer(ARM_W / 2, 48)


@lru_cache(None)
def pulley_local(upper):
    """출력 좌표(앞면이 바닥 z' = 0). upper=True 면 앞에 손잡이 판(지름 36 원판 + 손잡이 팔)과 손잡이 구멍"""
    zf = zf_of(upper)
    ld = LD_U if upper else LD_L
    rh = R_HUB_U if upper else R_HUB_L
    front = [(0.0, 0.0), (R_O, 0.0)] if upper else [(0.0, 0.0), (R_O - HUB_F_L, 0.0), (R_O, HUB_F_L)]     # 아래: 앞 턱 앞을 45도로 깎은 덧살(서포트 없이)
    pts = front + groove_profile(zf) + [(rh, zf + CONE + RIM), (rh, ld), (0.0, ld)]
    m = rev(pts, 160)
    if upper:
        m += K.prism(arm2d(), 0.0, T_ARM)
        m -= K.prism(K.fit_hole(0.0, R_C), -1.0, HOLE_DEP)
    m -= K.prism(windows2d(rh + 0.5), -1.0, ld + 1.0)
    pr = (PIN_RU if upper else PIN_RL) + BORE_CL
    fw = FW_U if upper else FW_L
    m -= cyl(pr, fw, ld + 1.0, n=96) + cyl(FRONT_HOLE_R, -1.0, fw + 1.0, n=48)
    return m


def pulley_u_print():
    return _place(pulley_local(True))


def pulley_l_print():
    return _place(pulley_local(False))


@lru_cache(None)
def pulley_asm(upper, phi=0.0):
    """조립 좌표: 출력 입체를 y 축으로 180도 돌려(앞뒤 뒤집기) 축 자리에 놓고 phi 도(반시계 +)만큼 돌림"""
    y = YU if upper else YL
    zfr = Z_FR_U if upper else Z_FR_L
    return pulley_local(upper).rotate((0.0, 180.0, 0.0)).rotate((0.0, 0.0, phi)).translate((CX, y, zfr))


def hand_xy(phi):
    a = (HAND_ANG + phi) * DEG
    return CX + R_C * math.cos(a), YU + R_C * math.sin(a)


@lru_cache(None)
def hand_solid(phi=0.0):
    hx, hy = hand_xy(phi)
    return cyl(K.SKEWER_D / 2, Z_FR_U - HOLE_DEP, TIP_H, hx, hy, 32)


def ring_solid(upper):
    y = YU if upper else YL
    z0, z1 = RING_U if upper else RING_L
    return cyl(K.RING_OD / 2, z0, z1, CX, y, 48) - cyl(K.RING_D / 2, z0 - 1, z1 + 1, CX, y, 32)


# ═════════════════ 주물 기둥(판 + 굴대 둘 + 작업대, 한 몸) ═════════════════
def post2d():
    """작업대 받침 기둥(모델의 돌림 꼴 윤곽을 앞에서 본 모양)"""
    prof = [(0.12, 0.25), (0.12, 0.29), (0.085, 0.34), (0.075, 0.8), (0.1, 0.94), (0.1, 1.06)]
    right = [(POST_X + mx(r), my(y)) for r, y in prof]
    left = [(POST_X - mx(r), my(y)) for r, y in reversed(prof)]
    return Polygon(right + left).buffer(0)


def rib2d():
    """1/4 호 받침(반지름 23.5 ~ 26, 가운데 (36, 52.25), 아래에서 오른쪽으로)"""
    a = np.linspace(-90.0, 0.0, 46) * DEG
    outer = [(RIB_C[0] + RIB_R[1] * math.cos(t), RIB_C[1] + RIB_R[1] * math.sin(t)) for t in a]
    inner = [(RIB_C[0] + RIB_R[0] * math.cos(t), RIB_C[1] + RIB_R[0] * math.sin(t)) for t in a[::-1]]
    return Polygon(outer + inner).buffer(0)


def plate2d():
    col = Polygon(FRAME_PTS).buffer(0)
    base = box(BASE_X[0], BASE_TOP, BASE_X[1], BASE_TOP + BASE_H)
    tab_back = box(-14.0, TAB_Y[0] - 5.5, TAB_X[1], TAB_Y[1])           # 작업대 뒤 띠(작업대를 뒤에서 붙잡음, 기둥까지 이어짐)
    bosses = [Point(CX, YU).buffer(PIN_RU + 3.5, 64), Point(CX, YL).buffer(PIN_RL + 3.5, 64)] + [Point(x, y).buffer(R_PEGB, 48) for x, y in PEG_XY]
    g = unary_union([col, base, tab_back, post2d(), rib2d()] + bosses)
    return g.difference(unary_union([K.fit_hole(x, y) for x, y in PEG_XY]))


def table_solid():
    m = bx(TAB_X[0], TAB_X[1], TAB_Y[0], TAB_Y[1], 0.0, TAB_Z1)
    for xs in SLOT_XS:
        m -= bx(xs - SLOT_HW, xs + SLOT_HW, TAB_Y[0] - 1, TAB_Y[1] + 1, SLOT_Z0, TAB_Z1 + 1)
    return m


@lru_cache(None)
def frame_asm():
    m = K.prism(plate2d(), 0.0, T_PL)
    m += table_solid()
    m += cyl(PIN_RU, T_PL - 0.2, AX_TIP_U, CX, YU, 96) + cyl(TIP_D / 2, AX_TIP_U - 0.2, TIPZ_U, CX, YU, 48)
    m += cyl(PIN_RL, T_PL - 0.2, AX_TIP_L, CX, YL, 96) + cyl(TIP_D / 2, AX_TIP_L - 0.2, TIPZ_L, CX, YL, 48)
    return m


def frame_print():
    return _place(frame_asm())


# ═════════════════ 고무줄 띠 ═════════════════
def band_pts(rc, zb, n=48, s0=0.0):
    """띠 가운데 선(닫힌 고리, 앞에서 보아 시계 방향): 위 풀리 왼쪽 접점에서 위쪽 반원 → 오른쪽 가닥 아래로 → 아래 풀리 아래쪽 반원 → 왼쪽 가닥 위로"""
    rr = rc / math.cos(math.pi / (2 * n))           # 꺾은선의 마디 가운데가 반지름 rc 에 닿게(안으로 파고들지 않게)
    pts = [(CX + (rr if 0 < i < n else rc) * math.cos(math.pi - math.pi * i / n), YU + (rr if 0 < i < n else rc) * math.sin(math.pi - math.pi * i / n), zb) for i in range(n + 1)]
    pts += [(CX + (rr if 0 < i < n else rc) * math.cos(-math.pi * i / n), YL + (rr if 0 < i < n else rc) * math.sin(-math.pi * i / n), zb) for i in range(n + 1)]
    return pts + [pts[0]]


def path_len(pts):
    return sum(float(np.linalg.norm(np.subtract(b_, a_))) for a_, b_ in zip(pts, pts[1:]))


def band_len(rc):
    return 2 * CDIST + 2 * math.pi * rc


@lru_cache(None)
def band_solid(d=BAND_D[1], walk=0.0, n=36):
    """고무줄 입체(지름 d). walk > 0 이면 뒤로 그만큼 밀려 45도 비탈에 올라탄 자리(반지름도 그만큼 커짐)"""
    rc, zb = band_seat(d)
    return tube(band_pts(rc + walk, zb - walk, n), d / 2, 10)



def marks_solid(d=MARK_D, walk=0.0):
    """종이테이프 표시 두 개(곧은 가닥 위, 굵기 d 의 짧은 원기둥). walk 는 뒤로 밀린 양"""
    rc, zb = band_seat(d)
    out = None
    for x, y in band_dots(0.0):
        xx = CX + (rc + walk) * (1 if x > CX else -1)
        c = cyl(d / 2, -MARK_L / 2, MARK_L / 2, n=24).rotate((90.0, 0.0, 0.0)).translate((xx, y, zb - walk))
        out = c if out is None else out + c
    return out


# ═════════════════ 고정된 것·움직이는 것 ═════════════════
@lru_cache(None)
def statics():
    holes = None
    for x, y in PEG_XY:
        h = cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, x, y, 32)
        holes = h if holes is None else holes + h
    board = bx(K.BOARD_X[0], K.BOARD_X[1], K.BOARD_Y[0], K.BOARD_Y[1], -K.BOARD_T, 0.0) - holes
    base = bx(K.BOARD_X[0] - 5, K.BOARD_X[1] + 5, 0.0, BASE_TOP, -33.0, 63.0)
    out = [("기둥", frame_asm()), ("위 고리", ring_solid(True)), ("아래 고리", ring_solid(False))]
    for h, (x, y) in zip(PEGS, PEG_XY):
        out.append((f"{h} 꼬치", cyl(K.SKEWER_D / 2, SK_P[1], SK_P[2], x, y, 32)))
    out += [("뒤판", board), ("바닥판", base)]
    return out


def movers(phi):
    return [("위 풀리", pulley_asm(True, phi)), ("손잡이 꼬치", hand_solid(phi)), ("아래 풀리", pulley_asm(False, phi)), ("고무줄", band_solid())]


# ═════════════════ 힘 계산 ═════════════════
def wedge_factor(a1, a2):
    """홈 두 벽이 반지름 평면과 a1·a2 도일 때 고무줄이 벽을 누르는 힘의 합 나누기 반지름 방향 힘(쐐기 배율). a1 = a2 = a 면 1/sin a"""
    t = math.tan(a1 * DEG) + math.tan(a2 * DEG)
    if t <= 0:
        raise ValueError("벽 각")
    return (1 / math.cos(a1 * DEG) + 1 / math.cos(a2 * DEG)) / t


def slip_margin(mu_b, mu_a, t0, rc, r_axle, weight, wf):
    """아래(따라 도는) 풀리: 띠가 줄 수 있는 돌림힘(최대 당김 차 2 t0 tanh(유효 마찰 곱하기 π/2) 곱하기 rc) 나누기 굴대 마찰 돌림힘"""
    mu_e = mu_b * wf
    dT = 2 * t0 * math.tanh(mu_e * math.pi / 2)
    cap = dT * rc
    need = mu_a * (2 * t0 + weight) * r_axle
    return dict(mu_e=mu_e, dT=dT, cap=cap, need=need, ratio=cap / need)


def peg_pull_multi(poly, pegs, loads):
    """판은 뒤판에 납작이 대여 있고 꼬치만 판을 붙잡음(뽑는 힘만). loads = [((x, y, z), (Fx, Fy, Fz))] 가 함께 걸릴 때
    판 둘레(볼록 껍질)의 변 하나를 축으로 앞이 들리려 하면 꼬치가 받는 뽑는 힘(굳은 판이 도는 비례 나눔)의 최댓값과 그 변 (134번과 같은 식)"""
    pts = list(Polygon(poly).convex_hull.exterior.coords)[:-1]
    if not Polygon(pts).exterior.is_ccw:
        pts = pts[::-1]
    Fz = sum(F[2] for _, F in loads)
    best = (Fz / len(pegs) if Fz > 0 else 0.0, "앞으로 곧게")
    for k in range(len(pts)):
        a = np.array([pts[k][0], pts[k][1], 0.0])
        b = np.array([pts[(k + 1) % len(pts)][0], pts[(k + 1) % len(pts)][1], 0.0])
        e = (b - a) / np.linalg.norm(b - a)
        nrm = np.array([-e[1], e[0]])
        M = sum(float(np.dot(e, np.cross(np.array(P, float) - a, np.array(F, float)))) for P, F in loads)
        if M <= 0:
            continue
        ds = [max(float(np.dot(np.array(h) - a[:2], nrm)), 0.0) for h in pegs]
        den = sum(dd * dd for dd in ds)
        T = M * max(ds) / den if den > 0 else float("inf")
        if T > best[0]:
            best = (T, f"변 {k}")
    return best


DIRS = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1), (0.707, 0.707, 0), (-0.707, 0.707, 0), (0.707, -0.707, 0), (-0.707, -0.707, 0)]


def weights():
    g = 9.81e-3
    return [((CX, YU, Z_D0 + LD_U / 2), (0.0, -mass_g(pulley_local(True)) * g, 0.0)), ((CX, YL, Z_D0 + LD_L / 2), (0.0, -mass_g(pulley_local(False)) * g, 0.0)),
            ((-20.0, 70.0, T_PL / 2), (0.0, -mass_g(frame_asm()) * g, 0.0))]


def z_grip():
    return TIP_H - FINGER_LEN / 2


def load_cases():
    """기둥에 걸리는 힘 묶음(손 10 뉴턴): 손잡이 자리 8곳 곱하기 10 방향, 아래 풀리를 손으로 직접 밀 때 10 방향, 작업대 모서리·앞 가운데를 위에서 누를 때.
    고무줄 당김은 위·아래 굴대를 서로 끌어 기둥 안에서 지워지므로 따로 넣지 않는다(검사에서 숫자로 보임)."""
    out = []
    w = weights()
    for k in range(8):
        a = (HAND_ANG + 45.0 * k) * DEG
        gx, gy = CX + R_C * math.cos(a), YU + R_C * math.sin(a)
        for dv in DIRS:
            out.append(("손잡이", w + [((gx, gy, z_grip()), tuple(np.array(dv, float) * HAND_N))]))
    for dv in DIRS:
        out.append(("아래 풀리", w + [((CX, YL, Z_FR_L), tuple(np.array(dv, float) * HAND_N))]))
    for x in (TAB_X[0], (SLOT_XS[1] + TAB_X[1]) / 2, TAB_X[1]):
        out.append(("작업대", w + [((x, TAB_Y[1], TAB_Z1), (0.0, -HAND_N, 0.0))]))
    return out


def band_escape(d):
    """고무줄(지름 d)이 앞 턱 구석에서 비탈을 따라 뒤로 밀려 비탈에 닿은 점이 비탈 꼭대기(턱 반지름)에 이를 때까지 밀릴 수 있는 양.
    비탈은 45도라 고무줄 가운데가 밀린 만큼 닿은 점도 밀리고, 닿은 점은 가운데보다 d/2 곱하기 sin 45 만큼 뒤에 있다"""
    t = math.tan(45.0 * DEG)
    return CONE - (d / 2 + d / 2 * t / math.sqrt(1 + t * t))


def tilt_ang(upper):
    """풀리가 굴대 틈만큼 기우는 각(도): 굴대 구멍(96각) 틈 양쪽 합 나누기 얹힌 길이"""
    ld, fw = (LD_U, FW_U) if upper else (LD_L, FW_L)
    pr = PIN_RU if upper else PIN_RL
    return math.degrees(math.atan2(2 * ((pr + BORE_CL) * math.cos(math.pi / 96) - pr), ld - fw))


def misalign():
    """두 풀리 홈 앞 턱이 앞뒤로 어긋날 수 있는 양: 풀리마다 뒤 틈(기둥 판)과 앞 틈(고리) 사이를 오감 + 좌우로 기울어(굴대 틈) 곧은 가닥 자리에서 홈이 앞뒤로 밀림"""
    float_rel = max(GAP_T + RING_U[0] - Z_FR_U, GAP_T + RING_L[0] - Z_FR_L)
    yaw = RC_RANGE[1] * (math.sin(tilt_ang(True) * DEG) + math.sin(tilt_ang(False) * DEG))
    return float_rel + yaw, float_rel, yaw


def neck_stress():
    """C 자 기둥 목(작업대 위 ~ 위 굴대 돋음 아래)을 가로로 잘라, 그 위에 걸리는 힘(손 10 뉴턴: 손잡이 자리 8곳 곱하기 8 방향,
    고무줄 두 가닥 당김: 같을 때·한쪽만 두 배일 때)이 모두 목을 지난다고 보고 판 안 굽힘 + 당김 응력의 최댓값(메가파스칼)과 자리"""
    pl = plate2d()
    worst = (0.0, 0.0, 0.0)
    rc = RC_NOM
    for y in np.arange(TAB_Y[1] + 1.0, YU - PIN_RU - 3.5 - 1.0, 2.0):
        cut = pl.intersection(box(-200, y - 1e-3, 200, y + 1e-3))
        segs = [(q.bounds[0], q.bounds[2]) for q in _polys(cut)]
        A = sum(b - a for a, b in segs) * T_PL
        xn = sum((b - a) * (a + b) / 2 for a, b in segs) * T_PL / A
        I = sum(T_PL * (b - a) ** 3 / 12 + T_PL * (b - a) * ((a + b) / 2 - xn) ** 2 for a, b in segs)
        c = max(max(abs(a - xn), abs(b - xn)) for a, b in segs)
        for t1, t2 in ((T_MAX, T_MAX), (2 * T_MAX, 0.0), (0.0, 2 * T_MAX)):
            band = [((CX + rc, YU), (0.0, -t1)), ((CX - rc, YU), (0.0, -t2))]
            for k in range(8):
                a = (HAND_ANG + 45.0 * k) * DEG
                gx, gy = CX + R_C * math.cos(a), YU + R_C * math.sin(a)
                for j in range(8):
                    b_ = 45.0 * j * DEG
                    loads = band + [((gx, gy), (HAND_N * math.cos(b_), HAND_N * math.sin(b_)))]
                    M = sum((px - xn) * fy - (py - y) * fx for (px, py), (fx, fy) in loads)
                    Nf = sum(fy for _, (fx, fy) in loads)
                    sg = abs(Nf) / A + abs(M) * c / I
                    if sg > worst[0]:
                        worst = (sg, y, sum(b - a for a, b in segs))
    return worst


def peg_worst():
    worst = (0.0, "", "")
    for kind, loads in load_cases():
        T, e = peg_pull_multi(plate2d(), PEG_XY, loads)
        if T > worst[0]:
            worst = (T, e, kind)
    return worst


def sl_y(m, y):
    """조립 입체를 높이 y 에서 자른 평면 모양(가로 x, 세로 = 앞뒤 z)"""
    return K.D.man_slice(m.rotate((-90.0, 0.0, 0.0)), -y)


def table_segments():
    """작업대를 두께 가운데 높이에서 자르고, 틈이 있는 앞쪽 띠(틈 뒤 끝 1 mm 앞 ~ 앞 끝)에서 이어진 조각들의 가로 범위"""
    sec = sl_y(frame_asm(), (TAB_Y[0] + TAB_Y[1]) / 2).intersection(box(-200, SLOT_Z0 + 1.0, 200, TAB_Z1 - 0.01))
    return sorted((p_.bounds[0], p_.bounds[2]) for p_ in _polys(sec) if p_.area > 1.0)


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="141-frame.stl", label="주물 기둥(뒤판에 대는 판 + 굴대 둘 + 작업대, 한 몸)", count=1, make=frame_print,
         pose="판을 바닥에 놓고 굴대와 작업대가 위로 서게 뽑아요. 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요"),
    dict(file="141-upper.stl", label="위 풀리 + 손잡이 팔(한 몸)", count=1, make=pulley_u_print,
         pose="손잡이 팔이 붙은 앞면을 바닥에 놓고 뽑아요. 홈 뒤쪽은 45도 비탈이라 서포트 없이 뽑혀요"),
    dict(file="141-lower.stl", label="아래 풀리", count=1, make=pulley_l_print,
         pose="비스듬히 깎인 앞면을 바닥에 놓고 뽑아요. 앞쪽 깎인 면과 홈 뒤쪽은 45도 비탈이라 서포트 없이 뽑혀요"),
]
SKEWERS = [
    dict(len=HAND_LEN, count=1, use=f"손잡이(위 풀리 팔 끝 구멍에 꼭 끼움, {HOLE_DEP:g} mm 물림)", at=[]),
    dict(len=SK_P[0], count=len(PEGS), use="주물 기둥 판(뒤판 " + "·".join(PEGS) + ")", at=list(PEGS)),
]
RINGS = {2: 2, 4: 0}
BUY = [(f"고무줄(집에 있는 것): 노란 고무줄처럼 단면이 둥글고 가는 것. 굵기 {BAND_D[0]:g}~{BAND_D[1]:g} mm(꼬치 굵기 {K.SKEWER_D:g} mm 의 절반보다 가늘게), "
        f"눌러 편 길이 {BAND_NAT[0] / 20:.0f}~{BAND_NAT[1] / 20:.0f} cm(고리를 납작하게 눌러 폈을 때 한쪽 끝에서 끝까지, 자로 재요). 넓적한 고무줄은 홈에 들어가지 않아요", "1개"),
       ("종이테이프(마스킹테이프, 집에 있는 것): 고무줄에 감아 붙여 움직임을 봐요", "조금")]

CUT_TXT = ", ".join(f"{s['len']} mm {s['count']}개" for s in SKEWERS)
PEG_TXT = "·".join(PEGS)


def build_guide():
    L = band_len(RC_NOM)
    return dict(
        principle="풀리는 둘레에 홈이 있어 띠나 끈을 감아 돌리는 바퀴예요. 띠톱은 같은 크기 풀리 둘을 위아래에 두고, 끝이 없는 고리 모양 톱날을 두 풀리에 걸어요. "
                  "풀리가 계속 돌면 톱날의 곧은 부분은 같은 빠르기로 계속 한 방향으로만 곧게 가요. 그래서 톱질처럼 오가지 않고 쉬지 않고 나무를 켤 수 있어요. "
                  "여기서는 고무줄이 톱날이에요. 손잡이로 위 풀리를 시계 방향으로 돌리면 오른쪽 가닥이 작업대의 틈을 지나 곧게 내려가요. "
                  f"고무줄이 풀리 홈에서 미끄러지지 않으면, 풀리가 한 바퀴 돌 때 고무줄은 홈에 걸린 자리의 둘레(약 {2 * math.pi * RC_NOM:.0f} mm)만큼 가요.",
        steps=[
            f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 무대는 세워 둬요.",
            "주물 기둥을 뒤판 앞면에 대요. 주물 기둥은 쇳물을 부어 만든 기둥을 본뜬 판이에요. 이 판에 굴대(축 노릇을 하는 짧은 기둥) 둘과 작업대가 붙어 있어요. "
            f"판의 두 구멍을 {PEG_TXT} 구멍에 맞춰요. 굴대와 작업대가 앞을 보게 해요. "
            f"{SK_P[0]} mm 꼬치 두 개를 뒤에서 {PEG_TXT} 구멍에 꽂아 판까지 꼭 끼워요. 꼬치가 뒤로 2 mm 남게 해요.",
            "아래 풀리(손잡이 팔이 없는 것)를 아래 굴대에 끼워 끝까지 밀어요. 비스듬히 깎인 면이 앞을 봐요. "
            "굴대 끝의 가는 끝에 얇은 고리(2 mm)를 끼워요. 고리와 풀리 앞면 사이는 종이 몇 장 두께만큼 띄워요.",
            "위 풀리(손잡이 팔이 붙은 것)를 위 굴대에 끼워 끝까지 밀어요. 손잡이 팔이 아래(두 굴대 사이)를 보게 해요. 가는 끝에 얇은 고리를 똑같이 끼워요.",
            f"{HAND_LEN} mm 꼬치(손잡이)를 위 풀리 팔 끝 구멍에 앞에서 꽂아요. 구멍 바닥에 닿을 때까지, 곧 {HOLE_DEP:g} mm 깊이까지 밀어 넣어요.",
            "손잡이는 아래를 본 채로 두고 고무줄을 걸어요. 고무줄 아래쪽을 아래 풀리 아래쪽 홈에 걸어요. 오른쪽 가닥은 작업대의 틈에 앞에서 밀어 넣어요. 왼쪽 가닥은 작업대 왼쪽 끝 옆으로 올려요. "
            "손잡이가 두 가닥 사이에 오게 고무줄 위쪽을 늘여 위 풀리 위쪽 홈에 걸어요. 고무줄이 두 홈 모두 앞쪽 곧은 턱(홈의 앞쪽 벽)에 붙은 구석에 앉아야 해요. "
            "고무줄이 턱보다 높이 올라오는지 봐요. 턱보다 높이 올라오면 너무 굵은 고무줄이에요.",
            "종이테이프를 폭 5 mm쯤으로 두 조각 잘라요. 오른쪽 가닥과 왼쪽 가닥에 한 조각씩 한 바퀴 감아 납작하게 꼭 붙여요. 이 표시가 톱니 노릇을 해서 고무줄이 가는 것을 보여 줘요. "
            "표시가 깃발처럼 튀어나오게 붙으면 작업대 틈에 걸려서 고무줄이 잘 가지 않아요.",
            "손잡이를 시계 방향으로 천천히 돌려요. 오른쪽 가닥의 종이테이프 표시가 작업대 틈을 지나 곧게 내려가요. 왼쪽 가닥의 표시는 곧게 올라가요. "
            "고무줄이 홈으로 감겨 들어가는 곳에는 손가락을 대지 않아요.",
        ],
        ask=[f"손잡이를 한 바퀴 돌리면 오른쪽 가닥의 표시는 얼마나 내려갈까요? 자로 재어, 고무줄이 홈에 걸린 자리의 둘레(약 {2 * math.pi * RC_NOM:.0f} mm)와 견줘 봐요.",
             "손잡이를 거꾸로 돌리면 톱날은 어느 쪽으로 갈까요? 진짜 띠톱은 왜 한쪽으로만 돌릴까요?"],
        simplify=[
            f"진짜 띠톱의 톱날은 얇은 강철 띠예요. 여기서는 집에 있는 고무줄을 톱날로 써요. 얇은 출력 띠(두께 0.4~0.6 mm)도 생각했지만 쓰지 않았어요. 홈 바닥 지름이 {2 * R_B:g} mm 인 풀리를 돌며 "
            f"휘는 힘이 출력 재료가 견디는 한계의 {int(E_PLA * 0.4 / (2 * R_B) / SIG_SPRING)}배를 넘어서, 금방 금이 가기 때문이에요. 톱니도 만들지 않았어요. 고무줄에 감아 붙인 종이테이프 표시가 톱니처럼 움직임을 보여 줘요. "
            "판화(책에 실린 옛 그림)에도 톱니는 없어요.",
            "모델(책의 기계를 본뜬 3D 설계)의 바퀴 테(바퀴 둘레의 테두리)는 납작하지만, 여기서는 앞쪽은 곧은 턱, 뒤쪽은 비탈인 홈이에요. 고무줄이 비탈에 밀려 앞 턱 구석에 꼭 끼어서 덜 미끄러져요. 앞뒤로 밀려도 홈에서 빠지지 않아요. "
            "바퀴살(바퀴 가운데에서 테로 뻗은 살) 6개는 모델과 같아요.",
            f"아래 축을 모델보다 {M_YL - YL:g} mm 아래로 내렸어요. 그래서 두 축 사이가 모델 {YU - M_YL:g} mm 에서 {CDIST:g} mm 로 늘었어요. 홈 턱이 작업대 밑에 들어가려고요. 작업대는 아래로 0.5 mm 두껍게 했어요.",
            "모델은 뒤판에서 나온 축 둘에 바퀴를 끼워요. 여기서는 주물 기둥 판과 한 몸인 굴대에 바퀴를 끼워요. 판을 뒤판에 대고 꼬치 둘로 붙잡아요. 작업대 받침 기둥과 원의 4분의 1 모양(호) 받침은 판에 그린 모양으로 넣었어요.",
            "원본(책의 그림과 글)에는 어느 바퀴를 돌리는지 나와 있지 않아요. 모델은 아래 바퀴를 돌리게 정했어요. 하지만 아래 풀리에 손잡이를 달면 손잡이가 아래로 왔을 때 손가락이 바닥판에 닿아 돌릴 수 없어요. "
            "그래서 위 풀리에 손잡이 팔을 붙였어요. 원본 그림과 모델에는 손잡이가 없어요. 같은 크기 풀리라 어느 쪽을 돌려도 톱날의 움직임은 같아요.",
            "작업대 틈은 고무줄을 끼우기 쉽게 앞으로 열려 있어요. 왼쪽 가닥은 작업대 왼쪽 끝 바로 옆을 지나요. 모델은 왼쪽에도 구멍이 있어요. 하지만 끝에 남는 살(구멍 둘레의 얇은 벽)이 너무 가늘어 부러지기 쉬워요.",
        ],
        note="주물 기둥은 판을, 풀리 둘은 앞면을 바닥에 놓고 뽑아요. 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. 굴대에 손 힘이 걸려요. 그래서 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상으로 해요. 채움(속을 채우는 비율)은 30퍼센트 이상으로 해요. "
             "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요. 굴대 끝의 가는 끝은 꼬치 굵기로 뽑아서 고리가 꼭 끼여야 해요. "
             "고무줄이 헛돌면 조금 더 짧은(더 팽팽한) 고무줄로 바꿔요.",
    )


GUIDE = build_guide()


# ═════════════════ 검사 ═════════════════
def _sec_r(m, z):
    """출력 좌표 높이 z 에서 자른 단면 바깥 윤곽의 반지름(넓이로)"""
    sec = K.D.man_slice(m, z)
    p = max(_polys(sec), key=lambda q: q.area)
    return math.sqrt(Polygon(p.exterior).area / math.pi)


def _hole_r(m, z, xy):
    sec = K.D.man_slice(m, z)
    return Point(*xy).distance(sec.boundary) if not sec.contains(Point(*xy)) else 0.0


def _max_in_r(g):
    """평면 모양 안에 들어가는 가장 큰 원의 반지름(안으로 줄여 가며 찾음)"""
    lo, hi = 0.0, 20.0
    for _ in range(30):
        mid = (lo + hi) / 2
        if g.buffer(-mid, 32).is_empty:
            hi = mid
        else:
            lo = mid
    return lo


def groove_measure(upper):
    """풀리를 잘라 잰 홈: 앞 턱 반지름, 턱 바로 뒤 반지름(홈 바닥), 비탈 가운데 기울기(반지름 변화 나누기 높이 변화), 뒤 테 반지름"""
    m = pulley_local(upper)
    zf = zf_of(upper)
    r_lip = _sec_r(m, zf - 0.3)
    r_b = _sec_r(m, zf + 0.05) - 0.05
    r1, r2 = _sec_r(m, zf + 1.5), _sec_r(m, zf + 3.5)
    slope = (r2 - r1) / 2.0
    r_rim = _sec_r(m, zf + CONE + RIM / 2)
    return r_lip, r_b, slope, r_rim


def overlap_scan():
    st = statics()
    bad, worst, cnt = [], 0.0, 0
    for phi in ANGS:
        mv = movers(phi)
        for i, (na, ma) in enumerate(mv):
            for nb, mb in mv[i + 1:]:
                v = ovl(ma, mb)
                cnt += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{phi}도 {na}·{nb} {v:.3f}")
            for sn, sm in st:
                v = ovl(ma, sm)
                cnt += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{phi}도 {na}·{sn} {v:.3f}")
    return bad, worst, cnt


def band_margins():
    """고무줄(굵기 둘, 뒤로 밀림 0·1)과 기둥(판·작업대 틈 벽·받침)·고리·꼬치·손잡이 꼬치·위 풀리 손잡이 팔 사이 가장 짧은 틈"""
    out = (99.0, "")
    st = [(n_, m_) for n_, m_ in statics() if n_ not in ("뒤판", "바닥판")]
    for d in BAND_D:
        for w in (0.0, WALK):
            b = band_solid(d, w)
            for phi in (0, 90, 180, 270):
                arm = pulley_asm(True, phi) ^ bx(-60, 80, 0, 200, Z_FR_U - T_ARM, 60)      # 위 풀리 앞 손잡이 판
                for sn, sm in st + [("손잡이 꼬치", hand_solid(phi)), ("손잡이 판", arm)]:
                    g = gap(b, sm, 6.0)
                    if g < out[0]:
                        out = (g, f"{sn}, 굵기 {d:g}, 밀림 {w:g}")
    return out


def finger_L(phi):
    hx, hy = hand_xy(phi)
    return cyl(FINGER_D / 2, TIP_H - FINGER_LEN, TIP_H, hx, hy, 48)


def finger_scan():
    st = statics()
    dmin, where = 99.0, ""
    for phi in range(0, 360, 15):
        fg = finger_L(phi)
        for sn, sm in st + [("아래 풀리", pulley_asm(False, phi)), ("고무줄", band_solid())]:
            d = gap(fg, sm, 30.0)
            if d < dmin:
                dmin, where = d, f"{sn}({phi}도)"
    return dmin, where


def tilt_scan():
    """풀리가 굴대 틈만큼 기울며 앞뒤로 밀린 자세(뒤로는 돋음이 기둥 판에, 앞으로는 앞면이 고리에 닿을 때까지) — 기둥·고리·꼬치·고무줄과 겹침"""
    worst, where, npose, angs = 0.0, "", 0, []
    st = [(nm, m) for nm, m in statics() if nm not in ("뒤판", "바닥판")]
    for upper in (True, False):
        ld, fw = (LD_U, FW_U) if upper else (LD_L, FW_L)
        pr = (PIN_RU if upper else PIN_RL)
        ang = math.degrees(math.atan2(2 * ((pr + BORE_CL) * math.cos(math.pi / 96) - pr), ld - fw))
        angs.append(ang)
        y = YU if upper else YL
        zc = Z_D0 + (ld - fw) / 2
        rh = R_HUB_U if upper else R_HUB_L
        sa = math.sin(ang * DEG)
        ring0 = (RING_U if upper else RING_L)[0] - (Z_FR_U if upper else Z_FR_L)
        for dz in (-(GAP_T - rh * sa), ring0 - K.RING_OD / 2 * sa):
            for rx, ry in ((0, 0), (ang, 0), (-ang, 0), (0, ang), (0, -ang)):
                for phi in (0, 90, 180):
                    m = pulley_asm(upper, phi).translate((-CX, -y, -zc)).rotate((rx, ry, 0.0)).translate((CX, y, zc + dz))
                    npose += 1
                    for sn, sm in st:
                        v = ovl(m, sm)
                        if v > worst:
                            worst, where = v, sn
    return angs, worst, where, npose


def check():
    rows = []
    wf = wedge_factor(*WALL_A)
    # 1. 자리
    holes_ok = all(K.name_of(x, y) == h for h, (x, y) in zip(PEGS, PEG_XY))
    pl = plate2d()
    inside = all(pl.buffer(1e-6).contains(Point(x, y).buffer(K.FIT_D / 2 + 2.0).difference(K.fit_hole(x, y))) for x, y in PEG_XY) \
        and pl.contains(Point(CX, YU).buffer(PIN_RU + 2.0)) and pl.contains(Point(CX, YL).buffer(PIN_RL + 2.0))
    fx = [p_[0] for p_ in FRAME_PTS]
    ok1 = holes_ok and inside and abs(CX - 11.5) < 1e-9 and abs(YU - 130.0) < 1e-9 and abs(M_YL - YL - 2.0) < 1e-9
    rows.append(K.row("자리: 두 풀리 축이 모델과 같은 세로줄(x 11.5), 위 축 높이 130 그대로, 아래 축 2 mm 내림, 기둥 판 꼬치 둘이 뒤판 구멍 위", ok1,
                      f"위 축 ({CX:g}, {YU:g}), 아래 축 ({CX:g}, {YL:g}) — 모델 아래 축 {M_YL:g} 에서 {M_YL - YL:g} 내림, 축 사이 {CDIST:g}(모델 {YU - M_YL:g}). 축은 기둥 판과 한 몸인 굴대라 구멍 위가 아니어도 돼요. "
                      f"기둥 판 꼬치 {PEG_TXT}, 판 둘레에서 꼬치 구멍까지 살 2 넘음. 주물 기둥 윤곽 {len(FRAME_PTS)}점(판화 좌표) 가로 {min(fx):.1f} ~ {max(fx):.1f}"))
    # 2. 풀리 홈 치수(잘라 잼)·같은 크기
    gu, gl = groove_measure(True), groove_measure(False)
    same = all(abs(a - b) < 0.02 for a, b in zip(gu, gl))
    r_lip, r_b, slope, r_rim = gl
    ok2 = same and abs(r_lip - R_O) < 0.05 and abs(r_b - R_B) < 0.08 and abs(slope - 1.0) < 0.03 and abs(r_rim - R_O) < 0.05 and R_O - R_B >= 2.0
    rows.append(K.row("풀리 둘의 홈을 잘라 잼: 같은 크기(속도비 1), 홈 깊이 2 이상, 앞 턱은 곧고 뒤는 45도 비탈", ok2,
                      f"위·아래 같음({'예' if same else '아니오'}): 앞 턱 지름 {2 * r_lip:.2f}, 턱 바로 뒤(홈 바닥) 지름 {2 * r_b:.2f}, 비탈 기울기 {slope:.3f}(1 이면 45도), 뒤 테 지름 {2 * r_rim:.2f}. "
                      f"홈 깊이 {r_lip - r_b:.2f}. 굵기 {BAND_D[0]:g}~{BAND_D[1]:g} 고무줄 가운데 반지름 {RC_RANGE[0]:.2f}~{RC_RANGE[1]:.2f}(모델 띠 {M_RE:.2f}, 바퀴 {M_R:g})"))
    # 3. 고무줄 길이·늘어남
    Ls = [band_len(r) for r in RC_RANGE]
    Lp = path_len(band_pts(RC_NOM, ZB_NOM, 360))
    strain = [(L / n - 1) for L in Ls for n in BAND_NAT]
    ok3 = min(strain) >= 0.10 and max(strain) <= 0.40 and abs(Lp - band_len(RC_NOM)) < 0.5
    rows.append(K.row("고무줄 길이·늘어남 10~40 퍼센트(둘레 범위 끝끼리)", ok3,
                      f"띠 길이 = 곧은 가닥 둘 {2 * CDIST:g} + 풀리 한 바퀴 {2 * math.pi * RC_NOM:.1f} = {band_len(RC_NOM):.1f} mm(꺾은선으로 잰 {Lp:.1f}), 굵기에 따라 {Ls[0]:.1f}~{Ls[1]:.1f}. "
                      f"둘레 {BAND_NAT[0] / 10:g}~{BAND_NAT[1] / 10:g} cm 고무줄이면 {100 * min(strain):.0f}~{100 * max(strain):.0f} 퍼센트 늘어나 팽팽해요"))
    # 4. 미끄러지지 않음
    W_l = mass_g(pulley_local(False)) * 9.81e-3
    lines4, ok4 = [], True
    for mb, ma in ((MU, MU_BAD), (MU_BAD, MU_BAD), (MU, MU)):
        r_ = slip_margin(mb, ma, T_MIN, RC_RANGE[0], PIN_RL + BORE_CL, W_l, wf)
        ok4 &= r_["ratio"] >= 5.0
        lines4.append(f"고무줄 마찰 {mb:g}·굴대 마찰 {ma:g}: 줄 수 있는 돌림힘 {r_['cap']:.2f}, 드는 돌림힘 {r_['need']:.2f} 뉴턴 mm({r_['ratio']:.1f}배)")
    wf_meas = wedge_factor(math.degrees(math.atan(slope)), 0.0)
    ok4 &= abs(wf_meas - wf) < 0.05
    rows.append(K.row(f"고무줄이 홈에서 미끄러지지 않음(감긴 각 180도씩, 캡스턴 식): 가장 약한 당김 {T_MIN:g} 뉴턴에서 줄 수 있는 돌림힘이 아래 풀리 굴대 마찰의 5배 이상(마찰 0.3·0.5)", ok4,
                      f"모서리 홈(잘라 잰 비탈로 쐐기 배율 {wf_meas:.2f}, 납작 테면 1, 45도 브이 홈이면 1.41)이라 유효 마찰이 {wf:.2f}배. 두 가닥 당김 차는 2 곱하기 당김 곱하기 tanh(유효 마찰 곱하기 π 나누기 2)까지 버텨요. "
                      f"아래 풀리는 지름 {2 * PIN_RL:g} 굴대(구멍 반지름 {PIN_RL + BORE_CL:g})에서 두 가닥 당김과 제 무게 {W_l:.3f} 뉴턴을 받아 돌아요. " + "; ".join(lines4)
                      + ". 당김이 셀수록 줄 수 있는 힘과 드는 힘이 함께 커져 배수는 거의 그대로예요. 거꾸로 돌려도 같은 식이라 같아요"))
    # 5. 고무줄이 홈에서 안 빠짐
    tops = []
    for d in BAND_D:
        rc, zb = band_seat(d)
        tops.append((d, rc + d / 2 + WALK, zb - d / 2 - WALK))
    mis, mis_f, mis_y = misalign()
    esc = min(band_escape(d) for d in BAND_D)
    bv = max(ovl(band_solid(d, w), pulley_asm(u, 0)) for d in BAND_D for w in (0.0, WALK) for u in (True, False))
    recess = R_O - (RC_RANGE[1] + BAND_D[1] / 2)
    d_bad = 3.0
    top_bad = band_seat(d_bad)[0] + d_bad / 2
    ok5 = esc >= 2.0 * mis and WALK >= 1.1 * mis and bv <= 0.01 and recess > 0 and top_bad > R_O
    rows.append(K.row(f"고무줄이 홈에서 벗어나지 않음: 앞으로는 곧은 턱이 막고, 뒤로는 두 홈의 어긋남만큼 비탈에 올라도 비탈 꼭대기까지 2배 넘게 남음, 실제 입체로 풀리와 겹치지 않음", ok5,
                      f"두 풀리 홈의 앞뒤 어긋남은 많아야 {mis:.2f} mm(풀리가 기둥 판과 고리 사이를 오가는 {mis_f:.1f} + 굴대 틈으로 좌우로 기울어 곧은 가닥 자리에서 {mis_y:.2f}). "
                      f"고무줄이 비탈을 따라 뒤로 {esc:.2f} mm 밀려야 비탈 꼭대기를 넘어요({esc / mis:.1f}배). 틈 검사는 {WALK:g} mm 밀림으로 해요. "
                      + "; ".join(f"굵기 {d:g}: {WALK:g} 밀린 고무줄 윗면 반지름 {t:.2f}" for d, t, _ in tops) + f"(턱 {R_O:g}). "
                      f"고무줄 입체(굵기 둘, 밀림 0·{WALK:g})와 풀리 둘 겹침 최대 {bv:.4f} 세제곱 mm. 평소 고무줄 윗면은 턱보다 {recess:.2f} 안쪽. "
                      f"굵기 {d_bad:g} mm 고무줄은 윗면이 반지름 {top_bad:.2f} 로 턱 위로 솟아 안 돼요(준비물 글에 꼬치 굵기의 절반보다 가늘게)"))
    # 6. 겹침
    bad, wv, cnt = overlap_scan()
    rows.append(K.row(f"부품 쌍마다 따로 겹침 0(풀리 각 {len(ANGS)}자세: 위·아래 풀리·손잡이 꼬치·고무줄끼리, 그리고 기둥·고리·꼬치·뒤판·바닥판과)", not bad,
                      "; ".join(bad[:5]) if bad else f"{cnt}쌍, 겹친 부피 최대 {wv:.4f} 세제곱 mm"))
    # 7. 고무줄 틈
    bm = band_margins()
    segs = table_segments()
    xr = CX + RC_RANGE[1] + WALK + BAND_D[1] / 2
    thr = any(a < CX + RC_RANGE[0] - BAND_D[1] / 2 and xr < b for a, b in [(SLOT_XS[1] - SLOT_HW, SLOT_XS[1] + SLOT_HW)])
    cross = ovl(band_solid(), bx(TAB_X[0], TAB_X[1], TAB_Y[0], TAB_Y[1], 0, TAB_Z1)) > 1.0
    rows.append(K.row("고무줄이 작업대 틈·기둥·고리·꼬치·손잡이에 쓸리지 않음(굵기 둘, 뒤로 밀림까지), 오른쪽 가닥은 작업대 두께를 뚫고 지나감", bm[0] >= 0.5 and thr and cross,
                      f"가장 가까운 곳 {bm[0]:.2f} mm({bm[1]}). 오른쪽 가닥 가로 {CX + RC_RANGE[0] - BAND_D[1] / 2:.2f}~{xr:.2f} 가 틈 {SLOT_XS[1] - SLOT_HW:.2f}~{SLOT_XS[1] + SLOT_HW:.2f} 안, "
                      f"작업대 판 범위를 지나는 고무줄 {'있음' if cross else '없음'}. 작업대는 틈으로 나뉜 두 조각 " + ", ".join(f"{a:.1f}~{b:.1f}" for a, b in segs)))
    # 8. 손잡이·손가락
    dmin, wf_ = finger_scan()
    hole_r = _hole_r(pulley_local(True), 1.0, (0.0, R_C))
    rows.append(K.row("손잡이: 팔에 8 mm 물림, 축에서 18 mm 이상, 꼬치 끝은 뒤판 앞 60 mm 이내, 손가락(지름 16 원기둥, 꼬치 끝 15 mm) 둘레 12 mm 이상(24자세)",
                      HOLE_DEP >= 8 and R_C >= 18 and TIP_H <= 60 and dmin >= 12.0 and abs(hole_r - K.FIT_D / 2) < 0.06 and HAND_OUT - FINGER_LEN >= 12,
                      f"손잡이 꼬치 {HAND_LEN} mm 중 {HOLE_DEP:g} mm 가 구멍(지름 {2 * hole_r:.2f})에, 팔 앞면 밖으로 {HAND_OUT:g}(팔 앞면과 손가락 사이 {HAND_OUT - FINGER_LEN:g}), 축에서 {R_C:g}. 꼬치 끝 뒤판 앞 {TIP_H:.1f}. "
                      f"손가락 원기둥과 가장 가까운 것 {wf_} {dmin:.1f} mm(뒤판·바닥판·기둥·고리·꼬치·아래 풀리·고무줄). "
                      f"모델처럼 아래 풀리에 손잡이(축에서 18)를 달면 손잡이가 아래로 왔을 때 손가락과 바닥판 사이가 {YL - 18.0 - FINGER_D / 2 - BASE_TOP:.1f} mm 라 "
                      f"(아래 축이 {BASE_TOP + 12.0 + FINGER_D / 2 + 18.0:g} 넘게 올라가야 해요) 위 풀리에 달았어요"))
    # 9. 손 10 뉴턴: 굴대 뿌리·손잡이 꼬치·꼬치 뽑힘·작업대
    zg = z_grip()
    Wu = mass_g(pulley_local(True)) * 9.81e-3
    M_u = HAND_N * (zg - T_PL) + 2 * T_MAX * (ZB_NOM - T_PL) + Wu * (Z_D0 + LD_U / 2 - T_PL)
    s_u = M_u / (math.pi * (2 * PIN_RU) ** 3 / 32)
    M_l = HAND_N * (Z_FR_L - T_PL) + 2 * T_MAX * (ZB_NOM - T_PL) + W_l * (Z_D0 + LD_L / 2 - T_PL)
    s_l = M_l / (math.pi * (2 * PIN_RL) ** 3 / 32)
    Z_sk = math.pi * K.SKEWER_D ** 3 / 32
    s_hand = HAND_N * (zg - Z_FR_U) / Z_sk
    T_peg, e_peg, k_peg = peg_worst()
    s_peg = (HAND_N / len(PEGS)) * (T_PL / 2) / Z_sk
    lev = TAB_Z1 - T_PL
    t_eff = min(lev, min(b - a for a, b in segs))
    s_tab = 6 * HAND_N * lev / (t_eff * TAB_T ** 2)
    ok9 = s_u < SIG_LAYER / 1.1 and s_l < SIG_LAYER / 1.1 and s_hand < SIG_SK / 1.1 and T_peg < PEG_PULL / 1.1 and s_peg < SIG_SK / 1.1 and s_tab < SIG_LAYER / 1.1
    rows.append(K.row(f"손 10 뉴턴: 세워 뽑은 굴대 뿌리·작업대 층 사이 {SIG_LAYER / 1.1:.1f} 메가파스칼 아래, 기둥 판 꼬치 하나가 뽑히는 힘 {PEG_PULL / 1.1:.1f} 뉴턴 아래, 꼬치 굽힘 {SIG_SK / 1.1:.0f} 아래", ok9,
                      f"위 굴대(지름 {2 * PIN_RU:g}): 쥐는 곳(판 앞면에서 {zg - T_PL:.1f})에 10 뉴턴 + 고무줄 두 가닥 {2 * T_MAX:g} 뉴턴 + 무게를 합쳐 {M_u:.0f} 뉴턴 mm, {s_u:.1f} 메가파스칼. "
                      f"아래 굴대(지름 {2 * PIN_RL:g}): 아래 풀리 앞면을 손으로 직접 10 뉴턴 밀 때 {M_l:.0f} 뉴턴 mm, {s_l:.1f}. 손잡이 꼬치 굽힘 {s_hand:.1f}. "
                      f"기둥 판 꼬치 둘은 뽑히는 힘만 버티고, 손잡이 자리 8곳·10 방향, 아래 풀리 10 방향, 작업대 누름에서 가장 많이 받는 꼬치 {T_peg:.1f} 뉴턴({k_peg}). 꼬치 옆 힘 굽힘 {s_peg:.1f}. "
                      f"작업대 모서리를 위에서 10 뉴턴 누름(판 앞면에서 {lev:g}, 버티는 폭 {t_eff:.1f}, 두께 {TAB_T:g}): {s_tab:.1f} 메가파스칼"))
    # 10. 늘 걸리는 고무줄 당김
    loads_b = [((CX, YU, ZB_NOM), (0.0, -2 * T_MAX, 0.0)), ((CX, YL, ZB_NOM), (0.0, 2 * T_MAX, 0.0))]
    T_b, _ = peg_pull_multi(plate2d(), PEG_XY, loads_b)
    s_bu = 2 * T_MAX * (ZB_NOM - T_PL) / (math.pi * (2 * PIN_RU) ** 3 / 32)
    s_bl = 2 * T_MAX * (ZB_NOM - T_PL) / (math.pi * (2 * PIN_RL) ** 3 / 32)
    hand_need = MU_BAD * ((2 * T_MAX + Wu) * (PIN_RU + BORE_CL) + (2 * T_MAX + W_l) * (PIN_RL + BORE_CL)) / R_C
    rows.append(K.row(f"늘 걸리는 고무줄 당김(가닥마다 {T_MAX:g} 뉴턴까지): 굴대 뿌리 쉬는 응력이 {SIG_LAYER / 1.1:.1f} 메가파스칼보다 훨씬 작고, 기둥 판 꼬치는 뽑히지 않고, 손잡이가 무겁지 않음(3 뉴턴 아래)",
                      s_bu < SIG_LAYER / 1.1 and s_bl < SIG_LAYER / 1.1 and T_b < 0.01 and hand_need < 3.0,
                      f"위 굴대 {s_bu:.2f}, 아래 굴대 {s_bl:.2f} 메가파스칼(오래 두어도 처지지 않을 만큼 작아요). 고무줄은 위·아래 굴대를 서로 끌어당겨 기둥 판 안에서 힘이 지워져요: 판 둘레 어느 변으로도 꼬치 뽑는 힘 {T_b:.3f} 뉴턴. "
                      f"이때 두 굴대 마찰(마찰 {MU_BAD:g})을 이기려고 손잡이에 드는 힘은 {hand_need:.1f} 뉴턴이라 무겁지 않아요"))
    # 10-2. C 자 기둥 목
    sg_n, y_n, w_n = neck_stress()
    rows.append(K.row(f"C 자 기둥 목(판 안 굽힘): 손 10 뉴턴(손잡이 자리 8곳 곱하기 8 방향)과 고무줄 두 가닥(같을 때·한쪽만 두 배)이 모두 목을 지나도 {SIG_LAYER / 1.1:.1f} 메가파스칼 아래", sg_n < SIG_LAYER / 1.1,
                      f"작업대 위부터 위 굴대 돋음 아래까지 2 mm 마다 판을 잘라 봄: 가장 센 곳 높이 {y_n:.0f}(판 폭 {w_n:.1f}, 두께 {T_PL:g}) {sg_n:.1f} 메가파스칼. 판은 눕혀 뽑아 이 힘은 층을 따라 걸려요"))
    # 10-3. 종이테이프 표시
    mk = [band_solid(MARK_D, w) for w in (0.0, WALK)]           # 고무줄 전체를 표시 굵기로 보면 표시가 어디에 있든 덮음
    top_mark = band_seat(MARK_D)[0] + MARK_D / 2
    mk_ovl = max(ovl(m_, pulley_asm(u, 0)) for m_ in mk for u in (True, False))
    st_ = [(n_, m_) for n_, m_ in statics() if n_ not in ("뒤판", "바닥판")]
    mk_gap = min(gap(m_, sm, 6.0) for m_ in mk for _, sm in st_)
    mrc = band_seat(MARK_D)[0]
    in_slot = SLOT_XS[1] - SLOT_HW < CX + mrc - MARK_D / 2 and CX + mrc + WALK + MARK_D / 2 < SLOT_XS[1] + SLOT_HW and CX - mrc - WALK + MARK_D / 2 < TAB_X[0]
    rows.append(K.row(f"종이테이프 표시(감은 자리 굵기 {MARK_D:g})가 풀리 홈과 작업대 틈을 걸리지 않고 지나감(가닥 어디에 붙여도)", mk_ovl <= 0.01 and mk_gap >= 0.5 and in_slot and top_mark < R_O,
                      f"고무줄 전체를 표시 굵기로 놓고 잼. 표시가 홈에 앉으면 윗면 반지름 {top_mark:.2f}(턱 {R_O:g}), 풀리와 겹침 {mk_ovl:.4f}. 곧은 가닥에서 기둥·작업대·고리·꼬치와 가장 가까운 곳 {mk_gap:.2f} mm(밀림 0·{WALK:g}). "
                      f"오른쪽 가닥의 표시 가로 {CX + mrc - MARK_D / 2:.2f}~{CX + mrc + WALK + MARK_D / 2:.2f} 가 틈 {SLOT_XS[1] - SLOT_HW:.2f}~{SLOT_XS[1] + SLOT_HW:.2f} 안, 왼쪽 가닥의 표시는 작업대 왼쪽 끝 {TAB_X[0]:.2f} 보다 왼쪽"))
    # 11. 얇은 출력 띠를 고르지 않은 까닭
    sig_t = {t: E_PLA * t / (2 * R_B) for t in (0.4, 0.5, 0.6)}
    D_need = E_PLA * 0.4 / SIG_SPRING
    rows.append(K.row(f"띠 고르기: 얇은 출력 띠(PLA 두께 0.4~0.6)는 풀리에 감길 때 굽힘 응력(탄성 계수 곱하기 두께 나누기 지름)이 출력 스프링 한도 {SIG_SPRING:g} 를 넘어 고무줄로 정함",
                      min(sig_t.values()) > SIG_SPRING and D_need > 2 * (K.BOARD_Y[1] - YU),
                      ", ".join(f"두께 {t:g}: {s_:.0f} 메가파스칼" for t, s_ in sig_t.items()) + f"(지름 {2 * R_B:g} 에 감김). 두께 0.4 로도 한도 안에 들려면 풀리 지름 {D_need:.0f} mm 가 있어야 해서 뒤판에 두 개가 안 들어가요. "
                      "출력 스프링은 두께 1.2 이상이어야 하는 것도 못 지켜요. 고무줄은 늘어나며 스스로 팽팽해서 당김을 맞추는 장치도 필요 없어요"))
    # 12. 손가락 끼임
    T_tight = 2 * T_MAX * math.exp(MU_BAD * wf * math.pi) / (1 + math.exp(MU_BAD * wf * math.pi))
    sag = FINGER_D / 2 - math.sqrt((FINGER_D / 2) ** 2 - (CONE / 2) ** 2)      # 손끝(반지름 8 공)이 폭 CONE 의 홈 입구에 내려앉는 깊이
    tip_low = R_O - sag
    top_band = RC_RANGE[1] + BAND_D[1] / 2
    top_mark = band_seat(MARK_D)[0] + MARK_D / 2
    win_d = max(2 * _max_in_r(windows2d((R_HUB_U if u else R_HUB_L) + 0.5)) for u in (True, False))
    rows.append(K.row("손가락: 손끝(지름 16 공)은 홈 입구에 걸려 홈 안 고무줄·표시에 닿지 않고, 손가락이 끼어도 고무줄이 먼저 미끄러짐(조이는 힘 10 뉴턴 아래), 바퀴살 창에 손가락이 안 들어감",
                      tip_low > top_mark and tip_low > top_band and T_tight < HAND_N and win_d < 6.0,
                      f"홈 입구 폭 {CONE:g} 에 손끝이 {sag:.2f} 내려앉아 반지름 {tip_low:.2f} 까지 — 고무줄 윗면 {top_band:.2f}, 종이테이프 표시 윗면 {top_mark:.2f} 보다 바깥. "
                      f"손잡이를 세게 돌려도 팽팽한 가닥 당김은 두 가닥 합 {2 * T_MAX:g} 뉴턴을 넘지 못해 {T_tight:.1f} 뉴턴까지예요. 바퀴살 창에 들어가는 가장 큰 원 지름 {win_d:.1f}(손가락보다 훨씬 작음), 창 뒤는 평평한 기둥 판이라 살과 사이에 걸리는 것이 없어요. "
                      "학생 글에 「감겨 들어가는 곳에 손가락을 대지 않아요」를 적었어요"))
    # 13. 놀음
    angs, tw, twh, npose = tilt_scan()
    rows.append(K.row("놀음: 풀리가 굴대 틈만큼 기울며 앞뒤로 밀려도 기둥 판·작업대·고리·꼬치에 닿지 않음", tw <= 0.01,
                      f"굴대 틈 한쪽 {BORE_CL:g} mm, 얹힌 길이 위 {LD_U - FW_U:g}·아래 {LD_L - FW_L:g} 라 위 {angs[0]:.2f}도·아래 {angs[1]:.2f}도. 뒤로 돋음이 판에, 앞으로 앞면이 고리에 닿을 때까지 민 {npose}자세 겹침 {tw:.4f}{'(' + twh + ')' if twh else ''}"))
    # 14. 앞뒤 쌓기
    okz = abs(Z_D0 - T_PL - GAP_T) < 1e-9 and RING_U[0] - Z_FR_U >= 0.3 - 1e-9 and RING_L[0] - Z_FR_L >= 0.3 - 1e-9 and TIPZ_U - RING_U[1] >= 2.0 - 1e-9 \
        and AX_TIP_U < Z_FR_U - FW_U and AX_TIP_L < Z_FR_L - FW_L and SK_P[1] <= -K.BOARD_T - 2.0 + 1e-9 and SK_P[2] > T_PL and SLOT_Z0 < min(z for _, _, z in tops) - 1.0 \
        and abs((Z_FR_U - zf_of(True)) - (Z_FR_L - zf_of(False))) < 1e-9
    rows.append(K.row("앞뒤 쌓기: 기둥 판·풀리·고리, 가는 끝이 고리 밖으로 2 나옴, 두 풀리 홈이 같은 판, 작업대 틈 뒤 끝이 고무줄보다 뒤", okz,
                      f"기둥 판 0~{T_PL:g}, 풀리 뒤 돋음 {Z_D0:g}(틈 {GAP_T:g}), 홈 앞 턱 뒷면 위·아래 모두 {Z_G:g}, 고무줄 가운데 {ZB_NOM:.2f}, 위 풀리 앞면 {Z_FR_U:g}(손잡이 판 {Z_FR_U - T_ARM:g}~{Z_FR_U:g}), 아래 풀리 앞면 {Z_FR_L:g}, "
                      f"고리 위 {RING_U[0]:g}~{RING_U[1]:g}·아래 {RING_L[0]:g}~{RING_L[1]:g}, 가는 끝 위 {TIPZ_U:g}·아래 {TIPZ_L:g}. 작업대 틈 뒤 끝 {SLOT_Z0:g}, 앞 끝 {TAB_Z1:g}. 판 꼬치 {SK_P[1]:g}~{SK_P[2]:g}"))
    # 15. 꼬치
    ok15 = all(s["len"] % 5 == 0 and s["len"] >= 15 for s in SKEWERS) and abs(SK_P[0] - (SK_P[2] - SK_P[1])) < 1e-9 and sum(s["count"] for s in SKEWERS) == 3
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상", ok15, f"손잡이 {HAND_LEN}, 판 {SK_P[0]} 곱하기 {len(PEGS)} — 모두 {sum(s['count'] for s in SKEWERS)}개, 고리 {RINGS[2]}개"))
    # 16. 구멍 치수
    hr = {"위 굴대 구멍": (_hole_r(pulley_local(True), LD_U - 1.0, (0, 0)), PIN_RU + BORE_CL), "아래 굴대 구멍": (_hole_r(pulley_local(False), LD_L - 1.0, (0, 0)), PIN_RL + BORE_CL),
          "위 앞 벽 구멍": (_hole_r(pulley_local(True), 1.0, (0, 0)), FRONT_HOLE_R), "아래 앞 벽 구멍": (_hole_r(pulley_local(False), 1.0, (0, 0)), FRONT_HOLE_R), "손잡이 구멍": (hole_r, K.FIT_D / 2)}
    fr = frame_asm()

    def _pin_r(z, x, y):
        ps = [q for q in _polys(K.D.man_slice(fr, z)) if q.contains(Point(x, y))]
        return math.sqrt(Polygon(ps[0].exterior).area / math.pi) if ps else 0.0
    pins = {"위 굴대": (_pin_r((T_PL + AX_TIP_U) / 2, CX, YU), PIN_RU), "아래 굴대": (_pin_r((T_PL + AX_TIP_L) / 2, CX, YL), PIN_RL),
            "위 가는 끝": (_pin_r((RING_U[0] + TIPZ_U) / 2, CX, YU), TIP_D / 2), "아래 가는 끝": (_pin_r((RING_L[0] + TIPZ_L) / 2, CX, YL), TIP_D / 2)}
    peg_h = [_hole_r(fr, T_PL / 2, xy) for xy in PEG_XY]
    ok16 = all(abs(a - b) < 0.06 for a, b in hr.values()) and all(abs(a - b) < 0.05 for a, b in pins.values()) and all(abs(r - K.FIT_D / 2) < 0.06 for r in peg_h)
    rows.append(K.row("구멍·굴대·가는 끝 치수(부품을 잘라 잼)", ok16, ", ".join(f"{k} 지름 {2 * a:.2f}" for k, (a, b) in hr.items()) + ", "
                      + ", ".join(f"{k} 지름 {2 * a:.2f}" for k, (a, b) in pins.items()) + f"(고리 구멍 {K.RING_D:g}), 판 꼬치 구멍 " + ", ".join(f"{2 * r:.2f}" for r in peg_h)))
    # 17. 살 두께
    pu, plo = pulley_local(True), pulley_local(False)
    walls = {"위 풀리 손잡이 판(창·구멍)": K.min_wall(K.D.man_slice(pu, 5.0)), "위 풀리 앞 벽": K.min_wall(K.D.man_slice(pu, 1.5)), "위 풀리 홈": K.min_wall(K.D.man_slice(pu, T_ARM + FF + 0.5)),
             "위 풀리 뒤 테·돋음": K.min_wall(K.D.man_slice(pu, LD_U - 0.5)), "아래 풀리 앞 덧살": K.min_wall(K.D.man_slice(plo, 1.0)), "아래 풀리 앞 턱": K.min_wall(K.D.man_slice(plo, HUB_F_L + 1.0)), "아래 풀리 홈": K.min_wall(K.D.man_slice(plo, zf_of(False) + 0.5)),
             "아래 풀리 돋음": K.min_wall(K.D.man_slice(plo, LD_L - 0.5)), "기둥 판": K.min_wall(K.D.man_slice(fr, T_PL / 2)), "작업대(틈 높이)": K.min_wall(K.D.man_slice(fr, (SLOT_Z0 + TAB_Z1) / 2)),
             "작업대 두께": TAB_T}
    walls = {k: v for k, v in walls.items() if v is not None}
    rows.append(K.row("살 두께 2 mm 이상", min(walls.values()) >= K.MIN_WALL - 1e-6, ", ".join(f"{k} {v:.1f}" for k, v in walls.items())))
    # 18. 출력
    rep, ok = [], True
    for p_ in PARTS:
        tm = K.to_mesh(p_["make"]())
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        a = float(ar[(nz < -0.72) & (zc > 0.3)].sum())
        ok &= a < 40.0
        rep.append(f"{p_['file'][4:-4]} {a:.0f}")
    rows.append(K.row("서포트 없이 뽑힘(뽑는 자세에서 아래를 보는 가파른 면)", ok,
                      "넓이(제곱 mm): " + ", ".join(rep) + f". 위 풀리 손잡이 구멍 바닥(지름 {K.FIT_D:g} 다리 놓기, 약 {math.pi * (K.FIT_D / 2) ** 2:.0f})이 들어 있어요. 45도 비탈은 서포트 없이 뽑혀요"))
    wt = {p_["file"][4:-4]: _watertight(p_["make"]()) for p_ in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()), ", ".join(f"{k} {'예' if v else '아니오'}" for k, v in wt.items())))
    sz = []
    for p_ in PARTS:
        b = p_["make"]().bounding_box()
        sz.append((p_["file"][4:-4], max(b[3] - b[0], b[4] - b[1], b[5] - b[2]), b[2]))
    allb = frame_asm().bounding_box()
    inb = allb[0] >= K.BOARD_X[0] and allb[3] <= K.BOARD_X[1] and max(pulley_asm(True, 0).bounding_box()[4], hand_xy(0)[1] + K.SKEWER_D / 2) <= K.BOARD_Y[1]
    rows.append(K.row("부품이 256 mm 출력판 안, 바닥 z = 0, 모든 것이 뒤판 폭·위 끝 안", all(s <= K.BED - 6 and abs(z_) < 1e-6 for _, s, z_ in sz) and inb,
                      ", ".join(f"{n_} {s:.0f}" for n_, s, _ in sz) + f" mm. 기둥 가로 {allb[0]:.1f}~{allb[3]:.1f}(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}), 가장 높은 곳 {max(pulley_asm(True, 0).bounding_box()[4], hand_xy(0)[1] + K.SKEWER_D / 2):.1f}(뒤판 위 끝 {K.BOARD_Y[1]:g})"))
    # 19. 학생 글
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [p_["label"] + p_["pose"] for p_ in PARTS] + [s["use"] for s in SKEWERS] + [b_[0] for b_ in BUY]
    syms = ("→", "↔", "×", "÷", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "MPa")
    badc = [t_ for t_ in syms + ("뉴턴", "라디안", "메가파스칼") if any(t_ in x for x in texts)]
    cut_ok = all(f"{s['len']} mm {s['count']}개" in GUIDE["steps"][0] for s in SKEWERS) and GUIDE["steps"][0].count(" mm ") == len(SKEWERS)
    sym_rows = [t_ for t_ in syms if any(t_ in (r[2] + r[0]) for r in rows)]
    rows.append(K.row("학생 글: 기호·어려운 단위 없음, 꼬치 자르기 글이 꼬치 목록과 같음, 단계 5~9개(검사 글 기호도)", not badc and cut_ok and 5 <= len(GUIDE["steps"]) <= 9 and not sym_rows,
                      ("기호 없음" if not badc else f"있음: {badc}") + f", 자르기 글 {'일치' if cut_ok else '다름'}, 단계 {len(GUIDE['steps'])}개" + (f", 검사 글 기호 {sym_rows}" if sym_rows else "")))
    return rows


# ═════════════════ 그림 ═════════════════
BAND_COL = "#b91c1c"
DOT_COL = "#1e3a8a"
PHI_FIG = -40.0                     # 그림 속 풀리 각(시계로 40도 돈 자리)


def front_proj(m):
    return K.D.man_project(m)


def side_proj(m):
    """오른쪽에서 본 그림자: 가로 = 뒤판에서 앞으로(z), 세로 = 높이(y)"""
    return K.D.man_project(m.rotate((0.0, 90.0, 0.0)))


def band_line(rc=RC_NOM):
    return [(p[0], p[1]) for p in band_pts(rc, ZB_NOM, 72)]


def band_dots(phi=0.0, n=2):
    """고무줄에 감아 붙인 종이테이프 표시 가운데(앞에서 본 자리): 0 도에서 오른쪽·왼쪽 가닥에 하나씩. 풀리가 phi 도(반시계 +) 돌면 고무줄은 반지름 곱하기 각만큼 거꾸로(시계 방향 목록에서 앞으로) 감"""
    pts = band_line()
    L = path_len([(x, y, 0.0) for x, y in pts])
    s0 = (-phi * DEG * RC_NOM) % L + 80.0
    out = []
    for k in range(n):
        s = (s0 + k * L / n) % L
        acc = 0.0
        for a, b in zip(pts, pts[1:]):
            d = math.dist(a, b)
            if acc + d >= s:
                t = (s - acc) / d if d > 0 else 0.0
                out.append((a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])))
                break
            acc += d
    return out


def mark2d(x, y):
    """종이테이프 표시(앞에서 본 모양): 가닥을 감싼 폭 MARK_L 의 띠"""
    return box(x - MARK_D / 2 - 0.6, y - MARK_L / 2, x + MARK_D / 2 + 0.6, y + MARK_L / 2)


def _draw_band(f, phi, sw=2.0):
    f.polyline(band_line(), BAND_COL, sw, close=True)
    for x, y in band_dots(phi):
        f.path(mark2d(x, y), DOT_COL, "none", 0)


def draw_assembly():
    phi = PHI_FIG
    f = K.Fig(1120, 760)
    f.text(20, 28, f"{NO:03d} 띠톱 — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "주황 빗금 = 출력 부품, 빨간 선 = 고무줄(톱날), 파란 칸 = 고무줄에 감아 붙인 종이테이프 표시, 파란 글자 = 꼬치를 꽂는 구멍. 손잡이를 시계 방향으로 돌려요", "s", "start", px=True)
    f.at(400, 690, 3.6)
    xa, ya, xb, yb = f.board(cols=("B", "R"), rows=(1, 15))
    f.path(box(xa - 10, 0, xb + 10, BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xa + 6, 2.4, "바닥판", "s", "start")
    f.printed(front_proj(frame_asm()), 0.9)
    for h, (x, y) in zip(PEGS, PEG_XY):
        f.skewer_end(x, y, h, dy=-7.5)
    f.printed(K.D.man_plan(pulley_asm(False, phi)), 0.75)
    f.printed(K.D.man_plan(pulley_asm(True, phi)), 0.75)
    _draw_band(f, phi)
    for y in (YU, YL):
        f.path(Point(CX, y).buffer(K.RING_OD / 2).difference(Point(CX, y).buffer(TIP_D / 2)), "#dbe3ec", "#64748b", 0.8)
    hx, hy = hand_xy(phi)
    f.path(Point(hx, hy).buffer(K.SKEWER_D / 2 + 0.4), "#c8a165", "#6b4f2a", 1.0)
    f.arc_arrow(CX, YU, R_C + 9.0, 160.0, 60.0)
    xr = CX + RC_NOM
    f.line(xr + 6, 100, xr + 6, 72, "arr", False, True)
    f.line(CX - RC_NOM - 6, 72, CX - RC_NOM - 6, 100, "arr", False, True)
    f.label(hx + 2, hy + 2, 58, 166, "손잡이 꼬치", "start")
    f.label(CX + 16, YU - 10, 58, 118, "위 풀리(손잡이 팔과 한 몸)", "start")
    f.label(CX + 16, YL - 8, 58, 18, "아래 풀리", "start")
    f.label(xr + 1, 86, 58, 86, "톱날(고무줄)", "start")
    f.label(52, TAB_Y[1], 58, 64, "작업대(톱날이 지나는 틈)", "start")
    f.label(-40, 90, -96, 104, "주물 기둥(뒤판에 대는 판)", "start")
    f.label(POST_X, 30, 58, 40, "받침 기둥·4분의 1 원 받침", "start")
    # 오른쪽에서 본 모습
    f.text(760, 76, "오른쪽에서 본 모습(왼쪽이 뒤판, 오른쪽이 앞)", "t", "start", px=True)
    f.at(860, 690, 3.4)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-33, 0, 63, BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    f.printed(side_proj(frame_asm()), 0.9)
    f.printed(side_proj(pulley_asm(False, phi)), 0.75)
    f.printed(side_proj(pulley_asm(True, phi)), 0.75)
    for up in (True, False):
        f.path(side_proj(ring_solid(up)), "#dbe3ec", "#64748b", 0.8)
    f.path(side_proj(hand_solid(phi)), "#c8a165", "#6b4f2a", 0.8)
    for y in (YU, YL):
        for s in (1, -1):
            f.path(Point(ZB_NOM, y + s * RC_NOM).buffer(sum(BAND_D) / 4), BAND_COL, "none", 0)
    f.line(ZB_NOM, YU - RC_NOM, ZB_NOM, YL + RC_NOM, "dim")
    f.polyline([(ZB_NOM, YU - RC_NOM), (ZB_NOM, YL + RC_NOM)], BAND_COL, 1.6)
    f.text(-K.BOARD_T - 2, K.BOARD_Y[1] - 6, "뒤판", "s", "end")
    f.label(Z_FR_U - 4, YU + 12, 40, 160, "위 풀리", "start")
    f.label(TIP_H - 3, hand_xy(phi)[1], 40, 140, "손잡이 꼬치", "start")
    f.label(Z_FR_L - 2, YL + 6, 40, 30, "아래 풀리", "start")
    f.label(TAB_Z1 - 3, TAB_Y[1], 40, 66, "작업대", "start")
    f.label(ZB_NOM, 80, 40, 92, "고무줄", "start")
    f.label(T_PL / 2, 100, 30, 116, "기둥 판", "start")
    K.notes(f, 735, [f"● 풀리 둘은 같은 크기라 같은 빠르기로 돌아요. 손잡이를 한 바퀴 돌리면 톱날(고무줄)이 약 {2 * math.pi * RC_NOM:.0f} mm 곧게 가요. 두 곧은 가닥은 늘 반대로(오른쪽은 아래로, 왼쪽은 위로) 움직여요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 띠톱 조립 그림")


def _axial_profile(upper):
    """풀리 옆 단면(가로 = 출력 높이 z', 세로 = 반지름)"""
    zf = zf_of(upper)
    ld = LD_U if upper else LD_L
    rh = R_HUB_U if upper else R_HUB_L
    pts = ([(0, 0), (0, R_O)] if upper else [(0, 0), (0, R_O - HUB_F_L), (HUB_F_L, R_O)]) + [(zf, R_O), (zf, R_B), (zf + CONE, R_O), (zf + CONE + RIM, R_O), (zf + CONE + RIM, rh), (ld, rh), (ld, 0)]
    pr = Polygon(pts)
    pin = (PIN_RU if upper else PIN_RL) + BORE_CL
    fw = FW_U if upper else FW_L
    pr = pr.difference(box(fw, 0, ld + 1, pin)).difference(box(-1, 0, fw + 1, FRONT_HOLE_R))
    if upper:
        pr = unary_union([pr, box(0, R_O - 0.01, T_ARM, R_C + ARM_W / 2)]).difference(box(-1, R_C - K.FIT_D / 2, HOLE_DEP, R_C + K.FIT_D / 2))
    low = affinity.scale(Polygon(pts).difference(box(fw, 0, ld + 1, pin)).difference(box(-1, 0, fw + 1, FRONT_HOLE_R)), yfact=-1, origin=(0, 0))
    return unary_union([pr, low])


def draw_parts():
    g = K.Fig(1120, 1080)
    g.text(20, 28, f"{NO:03d} 띠톱 — 뽑을 부품 3가지와 치수(mm)", "h", "start", px=True)
    # 주물 기둥 앞모습
    g.text(30, 62, "주물 기둥(앞에서 본 모습, 판에 굴대 둘과 작업대가 한 몸)", "t", "start", px=True)
    g.at(330, 610, 3.4)
    g.printed(front_proj(frame_asm()), 1.0)
    for x, y in PEG_XY:
        g.path(K.fit_hole(x, y), "#ffffff", K.D.C["part_s"], 0.8)
    g.dimension(CX + 22, YL, CX + 22, YU, f"축 사이 {CDIST:g}", (20, 4))
    g.label(CX + 3, YU + 3, 40, 152, f"위 굴대(지름 {2 * PIN_RU:g})", "start")
    g.label(CX + 3, YL - 3, -30, 16, f"아래 굴대(지름 {2 * PIN_RL:g})", "end")
    g.label(PEG_XY[0][0] - 2, PEG_XY[0][1] + 2, -50, 140, f"꼬치 구멍(뒤판 {PEGS[0]})", "end")
    g.label(PEG_XY[1][0] + 2, PEG_XY[1][1] - 2, 62, 2, f"꼬치 구멍(뒤판 {PEGS[1]})", "start")
    g.dimension(TAB_X[0], TAB_Y[1] + 4, TAB_X[1], TAB_Y[1] + 4, f"작업대 {TAB_X[1] - TAB_X[0]:.0f}", (0, -8))
    g.text(-30, -4, f"판 두께 {T_PL:g}. 판화의 C 자 주물 기둥 윤곽을 그대로 따랐어요", "s")
    # 옆모습
    g.text(700, 62, "주물 기둥(오른쪽에서 본 모습)", "t", "start", px=True)
    g.at(760, 610, 3.4)
    g.printed(side_proj(frame_asm()), 1.0)
    g.dimension(0, -4, T_PL, -4, f"판 {T_PL:g}", (0, 12))
    g.dimension(0, TAB_Y[1] + 4, TAB_Z1, TAB_Y[1] + 4, f"작업대 앞으로 {TAB_Z1:g}", (8, -8))
    g.label(AX_TIP_U - 2, YU + PIN_RU, 40, 150, "위 굴대와 가는 끝", "start")
    g.label(AX_TIP_L - 2, YL + PIN_RL, 40, 20, "아래 굴대와 가는 끝", "start")
    g.text(30, 640, f"작업대 틈: 폭 {2 * SLOT_HW:g}, 앞으로 열려 있어 고무줄을 앞에서 밀어 넣어요. 굴대 끝의 가는 끝(지름 {TIP_D:.2f}, 꼬치 굵기)에 얇은 고리를 끼워요.", "s", "start", px=True)
    # 위 풀리
    g.text(30, 680, "위 풀리 + 손잡이 팔(앞에서 본 모습)", "t", "start", px=True)
    g.at(170, 850, 3.2)
    g.printed(K.D.man_plan(pulley_local(True)), 1.0)
    g.path(K.fit_hole(0, R_C), "#ffffff", K.D.C["part_s"], 0.8)
    g.label(3, R_C, 26, 36, "손잡이 구멍", "start")
    g.text(0, -R_O - 9, f"지름 {2 * R_O:g}, 손잡이 구멍은 축에서 {R_C:g}", "s")
    g.text(370, 680, "풀리 옆 단면(가운데를 잘라 본 모습, 왼쪽이 앞면)", "t", "start", px=True)
    g.at(400, 850, 3.6)
    g.printed(_axial_profile(True), 0.9)
    g.dimension(0, -(R_O + 4), LD_U, -(R_O + 4), f"위 풀리 {LD_U:g}", (0, 12))
    g.at(560, 850, 3.6)
    g.printed(_axial_profile(False), 0.9)
    g.dimension(0, -(R_O + 4), LD_L, -(R_O + 4), f"아래 풀리 {LD_L:g}", (0, 12))
    g.text(30, 990, f"홈 바닥 지름 {2 * R_B:g}, 턱 지름 {2 * R_O:g}. 굴대 구멍 위 {2 * (PIN_RU + BORE_CL):.1f}·아래 {2 * (PIN_RL + BORE_CL):.1f}, 앞 벽의 작은 구멍 {2 * FRONT_HOLE_R:.1f}(가는 끝이 지나감). 바퀴살 {N_SPOKE}개", "s", "start", px=True)
    # 홈 크게
    g.text(760, 680, "홈 크게(고무줄이 앉는 구석)", "t", "start", px=True)
    g.at(870, 940, 14.0)
    prof = Polygon([(-2.5, R_B - 2.5), (-2.5, R_O), (0, R_O), (0, R_B), (CONE, R_O), (CONE + RIM, R_O), (CONE + RIM, R_B - 2.5)])
    g.printed(affinity.translate(prof, 0, -R_B), 1.0)
    for d in BAND_D:
        rc, zb = band_seat(d)
        g.path(Point(Z_G - zb, rc - R_B).buffer(d / 2, 24), "none", BAND_COL, 1.0)
    rc, zb = band_seat(BAND_D[1])
    g.path(Point(Z_G - zb, rc - R_B).buffer(BAND_D[1] / 2, 24), "#fca5a5", BAND_COL, 1.0, 0.6)
    g.label(Z_G - zb + 0.6, rc - R_B + 0.8, 2.5, 7.2, "고무줄", "start")
    g.text(-1.25, R_O - R_B + 0.6, "앞 턱", "s")
    g.text(CONE + 1.2, 2.0, "45도 비탈", "s", "start")
    g.dimension(-3.2, 0, -3.2, R_O - R_B, f"깊이 {R_O - R_B:g}", (-14, 0))
    lines = [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 얇은 것(2 mm) {RINGS[2]}개 — 두 굴대의 가는 끝.   고무줄: 단면이 둥근 가는 것(굵기 {BAND_D[0]:g}~{BAND_D[1]:g} mm, 눌러 편 길이 {BAND_NAT[0] / 20:.0f}~{BAND_NAT[1] / 20:.0f} cm).",
             "뽑을 부품: 주물 기둥, 위 풀리(손잡이 팔), 아래 풀리 1개씩. 고무줄은 비탈에 밀려 앞 턱 구석에 꼭 끼어요. 종이테이프 조금(움직임 표시)."]
    K.notes(g, 1025, lines)
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} 띠톱 부품 그림")


def draw_steps():
    phi = 180.0                         # 손잡이가 아래(두 가닥 사이)를 보는 자세 — 단계 글과 같게
    base = box(K.BOARD_X[0] - 5, 0.0, K.BOARD_X[1] + 5, BASE_TOP)
    fr = front_proj(frame_asm())
    pl_ = K.D.man_plan(pulley_asm(False, phi))
    pu = K.D.man_plan(pulley_asm(True, phi))
    rings = [Point(CX, y).buffer(K.RING_OD / 2).difference(Point(CX, y).buffer(TIP_D / 2)) for y in (YU, YL)]
    hx, hy = hand_xy(phi)
    hand = Point(hx, hy).buffer(K.SKEWER_D / 2 + 0.6)
    band = LineString(band_line() + [band_line()[0]]).buffer(1.0)
    dots = unary_union([mark2d(x, y) for x, y in band_dots(0.0)])
    T = GUIDE["steps"]
    o0 = [base]
    steps = [
        dict(cap=T[0], old=o0),
        dict(cap=T[1], new=[fr], old=o0, sk=list(PEGS)),
        dict(cap=T[2], new=[pl_, rings[1]], old=o0 + [fr], sk_old=list(PEGS)),
        dict(cap=T[3], new=[pu, rings[0]], old=o0 + [fr, pl_, rings[1]], sk_old=list(PEGS)),
        dict(cap=T[4], new=[hand], old=o0 + [fr, pl_, pu] + rings, sk_old=list(PEGS)),
        dict(cap=T[5], new=[band], old=o0 + [fr, pl_, pu, hand] + rings, sk_old=list(PEGS)),
        dict(cap=T[6], new=[dots], old=o0 + [fr, pl_, pu, hand, band] + rings, sk_old=list(PEGS), text=[(-50, 150, "종이테이프 표시")]),
        dict(cap=T[7], old=o0 + [fr, pl_, pu, hand, band] + rings, sk_old=list(PEGS),
             arrows=[(CX + RC_NOM + 7, 100.0, CX + RC_NOM + 7, 70.0), (CX - RC_NOM - 7, 70.0, CX - RC_NOM - 7, 100.0)], spin=[(CX, YU, R_C + 9.0, 160.0, 60.0)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 띠톱 — 만드는 순서", steps, cols=("B", "R"), rows=(1, 15), per_row=3, pw=300,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 있는 것(맨 아래 띠는 바닥판), 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T = GUIDE["steps"]
    st = {nm: m for nm, m in statics()}
    phi = 180.0                         # 손잡이가 아래(두 가닥 사이)를 보는 자세 — 단계 글과 같게
    dots = marks_solid()
    return dict(
        turn=0,
        view=dict(az=-24, el=14, zoom=1.0),
        steps=[
            dict(text=T[0], add=[]),
            dict(text=T[1], add=[dict(kind="print", file="141-frame.stl", solid=st["기둥"])]
                 + [dict(kind="skewer", len=SK_P[0], at=h, solid=st[f"{h} 꼬치"]) for h in PEGS]),
            dict(text=T[2], add=[dict(kind="print", file="141-lower.stl", solid=pulley_asm(False, phi)), dict(kind="ring", t=2, solid=ring_solid(False))]),
            dict(text=T[3], add=[dict(kind="print", file="141-upper.stl", solid=pulley_asm(True, phi)), dict(kind="ring", t=2, solid=ring_solid(True))]),
            dict(text=T[4], add=[dict(kind="skewer", len=HAND_LEN, at="손잡이", solid=hand_solid(phi))]),
            dict(text=T[5], add=[dict(kind="buy", label="고무줄(톱날)", solid=band_solid(sum(BAND_D) / 2))]),
            dict(text=T[6], add=[dict(kind="buy", label="고무줄에 감아 붙인 종이테이프 표시", solid=dots)]),
            dict(text=T[7], add=[]),
        ])
