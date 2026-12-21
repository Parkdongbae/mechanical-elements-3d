# 147 공기 날개 조속기 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m147.ts(키트 src/mm507/kit/k146.ts 의 K147·governor147), 설계표 docs/mm507-sheets/147.md.
# 세로축에 단단히 붙은 둥근 경사면(한 바퀴에 오르막 둘)이 십자머리를 끌고 돌아요. 십자머리는 축에 헐겁게 끼워져 있고 날개 둘과 마찰 롤러 둘을 달았어요.
# 날개가 붙잡혀 십자머리가 뒤처지면 롤러가 경사면을 타고 올라 십자머리가 오르고, 목의 턱에 얹힌 레버 끝이 따라 올라가요(밸브를 조이는 쪽).
#
# ★ 힘으로 따진 결론(check 「공기 저항」 줄): 손으로 1초에 3바퀴 돌려도 출력한 날개가 받는 공기 저항 돌림힘은 롤러를 경사면에 올리는 데 드는 돌림힘의
#   수백분의 일이에요. 그래서 이 모형은 「손가락으로 날개 끝을 살짝 붙잡아 공기 노릇을 하게」 만들었어요(같은 구조·같은 움직임, 힘의 근원만 손).
#   놓으면 십자머리는 제 무게로 경사면을 따라 내려와요(원본도 무게로 내려와요 — 무대가 서 있어서 세로축이 서고 무게 방향이 원본과 같아요).
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판 z −6~0). 이 파일의 조립 입체는 모두 이 좌표.
# 「축 좌표」(로컬): 세로축 = 로컬 z(위 +), 로컬 x = 조립 x, 로컬 y = 뒤판 쪽(조립 z 가 줄어드는 쪽). 조립 = (x, y0 + z, ZC − y).
#   로컬 z 축 둘레로 + 돌리면 위에서 보아 반시계(모델 rotation.y 와 같은 방향)예요.
# 구성: 받침틀(뒤판에 대는 기둥 + 아래·위 선반, 한 몸) / 경사면 통(통 + 둥근 경사면 테 + 육각 홈 허브) / 굴대 + 손잡이 팔(한 몸) /
#       십자머리(소매 + 팔 둘 + 볼 둘 + 날개 둘 + 공 + 턱, 한 몸) / 마찰 롤러 둘 / 밸브 레버(갈래 끝, 한 몸).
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

NO = 147
NAME = "공기 날개 조속기"
MODEL = "m147"
DEG = math.pi / 180
U = K.UNIT

# ═════════════════ 원본(모델 × 50 mm) ═════════════════
M_R, M_RIN, M_H = 0.275 * U, 0.235 * U, 0.125 * U          # 통 반지름 13.75, 테 안 11.75, 경사면 높이 6.25
M_RR, M_RW, M_RAT = 0.058 * U, 0.036 * U, 0.255 * U        # 롤러 반지름 2.9, 폭 1.8, 롤러 자리 12.75
M_FAN_IN, M_FAN_OUT, M_FAN_H = 0.34 * U, 0.52 * U, 0.42 * U
M_ZC = (0.275 + 0.30) * U                                  # 세로축이 뒤판 앞면에서 28.75
M_Y0 = 1.2 * U                                             # 경사면 낮은 곳 높이 60
M_LEVER_L, M_TAIL = 0.72 * U, 0.3 * U                      # 레버 36·꼬리 15
M_YP = 1.7675 * U                                          # 레버 받침 핀 높이 88.4
M_DMAX = 60.0                                              # 가장 빠를 때 뒤처진 각
M_LIFT60 = 0.0990 * U                                      # 그때 올라간 높이 4.95(설계표)
M_LEVER_DEG = 3.94                                         # 레버 기울기(한쪽)

# ═════════════════ 자리 ═════════════════
ZC = 39.2                                   # 세로축이 뒤판 앞면에서 떨어진 거리(손잡이 손가락 자리 13.2 + 손가락 반지름 8 + 손잡이 반지름 18)
X_AX = 0.0                                  # 세로축 x(K 세로줄)
PIV_HOLE = "O6"                             # 레버 받침 꼬치 구멍
XP, YP = K.hole(PIV_HOLE)                   # (40, 70)
PEG_HOLES = ("I2", "M9")                    # 받침틀을 거는 꼬치 구멍(왼쪽 아래·오른쪽 위로 벌려 손 힘에 뽑히지 않게)
PEG_XY = [K.hole(h) for h in PEG_HOLES]

# ═════════════════ 굴대(세로축) ═════════════════
SH_D = 8.0                                  # 위 받침 구멍 속 굴대 지름(손잡이 쪽)
SH_D2 = 7.2                                 # 십자머리 소매 속 굴대 지름
BORE_R = SH_D2 / 2 + 0.2                    # 소매 구멍 반지름(한쪽 틈 0.2)
TOP_BORE_R = SH_D / 2 + 0.2                 # 위 선반 구멍 반지름
HEX_AF = 6.0                                # 통에 끼우는 육각(마주 보는 변 사이)
HEX_SOCK = HEX_AF + 0.3
PIV_D = 5.6                                 # 굴대 아래 끝(아래 선반 구멍에 서요, 육각 안지름 6 보다 가늘게)
PIV_BORE_R = PIV_D / 2 + 0.2
PIV_DEPTH = 6.0
FLAT_C = SH_D2 / 2 * math.sqrt(0.5)         # 굴대를 눕혀 뽑으려고 한쪽을 평평하게 깎는 자리(축에서 2.55 — 소매 속 둥근 곳이 45도까지만 처져요)

# ═════════════════ 십자머리(로컬 z = 팔 밑면 0) ═════════════════
SL_R = BORE_R + 2.0                         # 소매 바깥 반지름 5.8
ARM_HW = K.FIT_D / 2 + 2.0                  # 팔 반폭(꼬치 구멍 둘레 살 2)
ARM_H = 2 * ARM_HW                          # 팔 높이(구멍이 한가운데)
HOLE_Z = ARM_HW                             # 롤러 굴대 꼬치 높이
STUB = 15                                   # 롤러 굴대 꼬치 길이
RW = 6.0                                    # 롤러 폭
RG = 0.3                                    # 롤러 옆 틈
CHEEK_T = 2.5                               # 롤러 바깥 볼 두께
HOLE_DEPTH = STUB - 2 * RG - RW - CHEEK_T   # 팔 막힌 구멍 깊이 5.9
ARM_END = SL_R + HOLE_DEPTH                 # 팔 끝 11.7
R0 = ARM_END + RG                           # 롤러 안쪽 면 12.0
R1 = R0 + RW                                # 롤러 바깥쪽 면 18.0
RC = (R0 + R1) / 2                          # 롤러 가운데 15.0
C0 = R1 + RG                                # 볼 안쪽 면 18.3
C1 = C0 + CHEEK_T                           # 볼 바깥면 = 꼬치 끝 20.8
RR = 9.0                                    # 롤러 반지름(크게 해서 꼬치 마찰 팔을 줄여요 — 무게로 내려오게. 7.5 면 마찰 0.77 에서 끝 멈춤 자리에서 안 내려와요)
FAN_T = 2.4                                 # 날개 판 두께
FAN_OUT = C1                                # 날개 바깥 끝 20.8
FAN_CLR = 0.8                               # 날개 45도 밑변과 롤러 안쪽 위 모서리 사이 틈
FAN_R0 = ARM_H - 0.2 + (RC - RW / 2) - HOLE_Z - RR - FAN_CLR   # 날개 밑변이 45도로 오르기 시작하는 반지름(롤러를 틈 0.8 로 비켜요)
BULB_R = 9.3                                # 공 반지름
Z_G = 32.0                                  # 턱 윗면(레버 갈래가 얹혀요)
FL_R, FL_T = 9.5, 2.0                       # 턱 반지름·두께
FORK_T = 3.0                                # 레버 갈래 두께
PAD, PAD_R, PAD_Z = 1.2, 1.5, 8.0           # 갈래 밑 돋을(턱의 뒤쪽 한 점에만 얹혀 레버가 축 위에서 들려요)
TUBE_EXTRA = 2.5                            # 쉴 때도 꼭대기가 위 선반 아래 움푹한 곳에 2.5 mm 들어가 있어요
GAP_SAFE = 13.5                             # 갈래 윗면과 위 선반 밑면 사이(손가락 자리 13.2 이상 — 십자머리가 올라가도)
# 십자머리 꼭대기(끝 멈춤 면)는 _z_top() 이 정해요(끝 멈춤 높이에 따라)
FAN_TOP = Z_G + PAD - 1.5                   # 날개 윗변(갈래 밑과 1.5 mm — 손가락이 못 들어가는 좁은 틈)

# ═════════════════ 경사면 통(로컬 z = 통 바닥 0) ═════════════════
RIM_IN, RIM_OUT = R0 + 1.0, R1 - 1.0        # 경사면 테 13.0 ~ 17.0(롤러 폭 안)
H = M_H / M_RAT * RC                        # 경사면 높낮이 7.35(원본 비 H : 롤러 자리 = 0.49)
DRUM_B = 13.5                               # 낮은 곳이 통 바닥 위 13.5(롤러 밑과 아래 선반 사이가 손가락 자리 13.2 이상)
DRUM_FLOOR = 2.5
BOSS_R = HEX_SOCK / math.sqrt(3) + 2.2      # 육각 홈 허브 반지름

# ═════════════════ 레버 ═════════════════
LV_Z0, LV_Z1 = 0.4, 5.0                     # 레버 판 앞뒤(뒤판에서 0.4 띄움 — 기울어도 뒤판에 막혀요)
LV_HW = 5.6                                 # 레버 판 반폭(받침 꼬치 높이가 가운데, 눈물 꼴 구멍 둘레 살 2 이상)
LV_X0 = 11.5                                # 레버 판 왼끝(받침틀 판 오른끝과 1.5 mm — 레버가 기울어도 1 mm 넘게)
LV_TAIL = M_TAIL / M_LEVER_L * (XP - X_AX)  # 꼬리 길이(원본 비)
FORK_IN = SL_R + 1.2                        # 갈래 홈 반폭(소매와 틈 1.2)
FORK_OUT = FL_R + 0.2
FORK_FRONT = 8.2
RING_T = 2.0
TAIL_X0 = XP + 6.0                          # 꼬리 추 시작(고리 바깥)
TAIL_Z1 = 10.0                              # 꼬리 추 앞면(레버가 제 무게로 따라 내려오는 힘과 턱 마찰 사이를 맞춤)
PIV_SK = 20                                 # 레버 받침 꼬치 길이

# ═════════════════ 받침틀 ═════════════════
FR_HW = 9.0                                 # 선반 반폭(x)
COL_Z = 5.0                                 # 뒤판에 대는 판의 앞면(날개와 13.4 떨어져요)
PL_X0 = 26.0                                # 뒤판에 대는 판의 왼끝(−26)·오른쪽 발과 위 귀의 오른끝(+26) — 꼬치 둘을 좌우로 40 mm 벌려 비틀려 뽑히지 않게
COL_XR = 10.0                               # 판 오른끝(레버 자리 높이에서) — 레버 왼끝(LV_X0)과 1 mm 넘게
COL_Z2 = 10.0                               # 날개·롤러가 지나지 않는 위아래 판 두께
PBOSS_R, PBOSS_T = 6.0, 9.0                  # 걸이 꼬치 둘레 돋을(꼬치가 7 mm 물리고 앞끝은 돋을 앞면보다 2 mm 안)
TS_T = 10.0                                 # 위 선반 두께
SHELF_FRONT = ZC + 8.5
SH_CH = 3.5                                 # 선반 앞끝 평평한 반폭
PEG = 15                                    # 기둥 꼬치 길이
SK_BACK = K.BOARD_T + 2.0                   # 꼬치가 뒤판 뒤로 2 mm 나와요

# ═════════════════ 손잡이 ═════════════════
HR = 18.0                                   # 손잡이 구멍이 축에서 떨어진 거리
HA_T = 10.0                                 # 손잡이 팔 두께
H_DEPTH = 8.0                               # 손잡이 꼬치 구멍 깊이
HANDLE_SK = 30
HUB_R = 7.0
HBOSS_R = K.FIT_D / 2 + 2.6
FINGER_D, FINGER_LEN = 16.0, 15.0
PINCH = 13.2                                # 손가락 자리: 12 mm(손가락이 4분의 1 눌림)의 1.1배

PLA, FILL = 1.24, 0.6                       # g/cm³, 채움을 고려한 보통 비율
FILL_HEAVY = 1.0                            # 마찰을 만드는 레버 무게는 가장 무겁게(꽉 참) 봐요. 무게로 내려오는 쪽은 mass_light_g(가장 가볍게)
MU_LIST = (0.3, 0.5)
MU_LOCK = 0.77                              # 잠김·무게 되돌림 기준 마찰(0.7 의 1.1배). 이 값의 1.1배 넘게 남아야 함
RET_TOL = 0.5                               # 무게로 내려와야 하는 높이(이보다 낮은 곳은 경사면 바닥이 평평해 멈춰도 돼요 — 학생 글에 적어요)
HAND_N = 10.0


# ═════════════════ 도우미 ═════════════════
def circ(r, x=0.0, y=0.0, n=96):
    return Point(x, y).buffer(r, max(8, n // 4))


def cyl(r, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def rev(pts, seg=128):
    return mf.Manifold.revolve(mf.CrossSection([[tuple(map(float, p)) for p in pts]]), seg)


def teardrop(cx, cy, r, up=(0.0, 1.0)):
    """구멍 단면(원 + 끝이 뽑는 위쪽으로 45도 뾰족) — 눕혀 뽑는 구멍이 받침 없이 뽑히게"""
    ux, uy = up
    k = r * math.sqrt(0.5)
    px, py = -uy, ux
    tip = (cx + ux * r * math.sqrt(2), cy + uy * r * math.sqrt(2))
    return unary_union([circ(r, cx, cy, 64), Polygon([(cx + ux * k + px * k, cy + uy * k + py * k), tip, (cx + ux * k - px * k, cy + uy * k - py * k)])])


def xcyl(r, x0, x1, z, n=48):
    """로컬 x 방향 원기둥(y = 0, 높이 z)"""
    return mf.Manifold.cylinder(x1 - x0, r, r, n).rotate((0, 90, 0)).translate((x0, 0.0, z))


def _bb_hit(a, b, pad=0.0):
    p, q = a.bounding_box(), b.bounding_box()
    return all(p[k] - pad < q[k + 3] and q[k] - pad < p[k + 3] for k in range(3))


def ovl(a, b):
    return float((a ^ b).volume()) if _bb_hit(a, b) else 0.0


def gap(a, b, lim=40.0):
    return float(a.min_gap(b, lim)) if _bb_hit(a, b, lim) else lim


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _place(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def mass_g(m, fill=FILL):
    return float(m.volume()) / 1000 * PLA * fill


SKIN, INFILL_MIN = 0.8, 0.15                # 가장 가볍게 뽑을 때: 바깥 벽 두 겹(0.8 mm) + 속 채움 15 퍼센트(흔한 기본값보다 낮게)


def mass_light_g(m):
    """가장 가볍게 뽑았을 때 무게(g): 겉넓이 × 벽 두께만큼은 꽉 차고 나머지 속은 15 퍼센트"""
    tm = K.to_mesh(m)
    v = abs(float(tm.volume))
    skin = min(v, float(tm.area) * SKIN)
    return (skin + INFILL_MIN * (v - skin)) / 1000 * PLA


def to_asm(m, y0, ang=0.0):
    """축 좌표 입체 → 조립: 축 둘레로 ang 도 돌리고 로컬 z = 0 을 높이 y0 에"""
    if ang:
        m = m.rotate((0, 0, ang))
    return m.transform(np.array([[1.0, 0, 0, X_AX], [0, 0, 1.0, y0], [0, -1.0, 0, ZC]]))


def cam_ring(r_in, r_out, z_bot, h, n=720):
    """둥근 경사면 테(glm 147_camring 을 줄임): r_in ~ r_out 고리, 바닥 z_bot, 윗면 z = h(φ). 각마다 네 꼭짓점을 이어 바로 그물을 만든다"""
    verts, tris = [], []
    for i in range(n):
        p = 2 * math.pi * i / n
        c, s, zt = math.cos(p), math.sin(p), float(h(p))
        verts += [(r_in * c, r_in * s, z_bot), (r_out * c, r_out * s, z_bot), (r_out * c, r_out * s, zt), (r_in * c, r_in * s, zt)]
    for i in range(n):
        j = (i + 1) % n
        a, b, c, d = 4 * i, 4 * i + 1, 4 * i + 2, 4 * i + 3
        e, f, g, k = 4 * j, 4 * j + 1, 4 * j + 2, 4 * j + 3
        tris += [(a, e, b), (e, f, b), (b, f, c), (f, g, c), (d, c, k), (c, g, k), (a, d, e), (d, k, e)]
    m = mf.Manifold(mf.Mesh(vert_properties=np.array(verts, dtype=np.float32), tri_verts=np.array(tris, dtype=np.uint32)))
    assert m.status() == mf.Error.NoError and m.volume() > 0
    return m


# ═════════════════ 경사면과 올라가는 높이 ═════════════════
def cam_h(p):
    """경사면 높이(낮은 곳 0, 로컬 각 p — 낮은 곳 0·180도)"""
    return H * math.sin(p) ** 2


@lru_cache(None)
def lift_of(delta_deg, rr=RR, rin=RIM_IN, rout=RIM_OUT, hh=None, n=1200):
    """롤러(원통, 굴대 = 반지름 방향)가 낮은 곳에서 delta 도 뒤처졌을 때 롤러 가운데가 오른 높이.
    테의 안·바깥 모서리를 따라 포락선으로 구한다(키트 rollerLift147 과 같은 식). 테 윗면의 가운데는 안 모서리보다 늘 낮게 닿아 안 모서리가 정한다"""
    d = delta_deg * DEG
    hf = (lambda p: (hh if hh is not None else H) * math.sin(p) ** 2)
    best = -1.0
    for rho in (rin, rout):
        w = math.asin(min(1.0, rr / rho))
        lo, hi = -d - w, -d + w
        for _ in range(3):
            step = (hi - lo) / n
            bv, bi = -1.0, 0
            for i in range(n + 1):
                p = lo + step * i
                t = rho * math.sin(p + d)
                v = hf(p) + math.sqrt(max(0.0, rr * rr - t * t))
                if v > bv:
                    bv, bi = v, i
            c = lo + step * bi
            lo, hi = c - 2 * step, c + 2 * step
            best = max(best, bv)
    return best - rr


def model_lift(delta_deg):
    """원본 모델(키트 치수 × 50)의 같은 식"""
    return lift_of(delta_deg, M_RR, M_RIN, M_R, M_H)


@lru_cache(None)
def LS():
    """끝 멈춤 높이 = 모델이 60도에서 오르는 높이와 같은 비(롤러 자리에 견준 높이). 모델 4.95 ÷ 12.75 × 롤러 자리"""
    return model_lift(M_DMAX) / M_RAT * RC


@lru_cache(None)
def D_STOP():
    """끝 멈춤에서 뒤처진 각(도): lift_of(각) = LS() 인 각(이분법)"""
    lo, hi = 0.0, 89.0
    for _ in range(40):
        mid = (lo + hi) / 2
        if lift_of(mid) < LS():
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


@lru_cache(None)
def slope_tan(delta_deg, e=0.25):
    """올라가는 높이를 롤러 자리 둘레로 잰 비탈의 기울기(탄젠트)"""
    return (lift_of(delta_deg + e) - lift_of(max(0.0, delta_deg - e))) / ((delta_deg + e - max(0.0, delta_deg - e)) * DEG) / RC


# ═════════════════ 높이 쌓기(조립 y) ═════════════════
Y_GM = YP + LV_HW - FORK_T - PAD            # 레버가 수평일 때(올라간 높이의 절반) 턱 윗면 = 돋을 밑


@lru_cache(None)
def _z_top():
    return Z_G + PAD + FORK_T + (LS() + TUBE_EXTRA) + GAP_SAFE


def _heights():
    ls = LS()
    yc0 = Y_GM - Z_G - ls / 2               # 쉴 때 십자머리 로컬 0 의 높이
    yl = yc0 + HOLE_Z - RR                  # 경사면 낮은 곳
    ydb = yl - DRUM_B                       # 통 바닥 = 아래 선반 윗면
    yts = yc0 + ls + _z_top() + 0.05        # 위 선반 움푹한 곳 천장(끝 멈춤 면)
    return yc0, yl, ydb, yts


Y_C0, Y_L, Y_DB, Y_TS = _heights()
Z_TOP = _z_top()
TUBE_L = LS() + TUBE_EXTRA                  # 위 선반 밑의 움푹한 곳 깊이
TUBE_R = SL_R + 0.5
Y_TSB = Y_TS - TUBE_L                       # 위 선반 밑면
Y_TS1 = Y_TS + TS_T
Y_PL1 = max(Y_TS1, PEG_XY[1][1] + PBOSS_R)    # 뒤판에 대는 판 위끝
Y_BAND0, Y_BAND1 = Y_DB + 2.0, Y_TSB            # 롤러·볼·날개가 도는 높이(이 사이는 판이 얇아요 — 날개 끝과 13.4)
Y_SH0 = Y_DB - PIV_DEPTH                    # 굴대 아래 끝
Y_HA0 = Y_TS1 + 0.5                         # 손잡이 팔 밑면
Y_HA1 = Y_HA0 + HA_T
H_BOT = Y_HA1 - H_DEPTH                     # 손잡이 꼬치 구멍 바닥
H_TIP = H_BOT + HANDLE_SK                   # 손잡이 꼬치 위끝


# ═════════════════ 부품(로컬) ═════════════════
def drum_local():
    """경사면 통: 바닥(z = 0)을 출력판에 놓은 자세 그대로. 테 윗면 = DRUM_B + 경사면 높이"""
    ring = cam_ring(RIM_IN, RIM_OUT, 0.6, lambda p: DRUM_B + cam_h(p))           # 바닥 판과 면이 겹치지 않게 0.6 위에서 시작
    floor = cyl(RIM_OUT - 0.3, 0.0, DRUM_FLOOR, n=128)
    boss = cyl(BOSS_R, 0.0, DRUM_B - 0.5, n=64)
    sock = K.prism(K.hex_shape(0, 0, HEX_SOCK), -1.0, DRUM_B + 1.0)
    return (ring + floor + boss) - sock


def drum_print():
    return drum_local()


def shaft_local():
    """굴대 + 손잡이 팔(한 몸). 로컬 z = 굴대 아래 끝 0. 손잡이 구멍은 로컬 +x"""
    z_hex0 = PIV_DEPTH + 0.5
    z_hex1 = Y_L - 0.2 - Y_SH0
    z_wide = Y_TS + 1.0 - Y_SH0
    za0, za1 = Y_HA0 - Y_SH0, Y_HA1 - Y_SH0
    m = cyl(PIV_D / 2, 0.0, z_hex0 + 0.2, n=48)
    m += K.prism(K.hex_shape(0, 0, HEX_AF), z_hex0, z_hex1)
    m += cyl(SH_D2 / 2, z_hex1 - 0.2, z_wide + 0.2, n=64)
    m += cyl(SH_D / 2, z_wide, za0 + 0.2, n=64)
    arm = unary_union([circ(HUB_R), LineString([(0, 0), (HR, 0)]).buffer(HBOSS_R, 32)])
    m += K.prism(arm, za0, za1)
    m -= K.prism(teardrop(HR, 0.0, K.FIT_D / 2, up=(1.0, 0.0)), za1 - H_DEPTH, za1 + 1.0)   # 눕혀 뽑을 때 위(로컬 +x)가 뾰족
    m -= bx(-50.0, -FLAT_C, -50.0, 50.0, -1.0, za1 + 1.0)                                       # 손잡이 반대쪽을 평평하게(출력판에 닿는 면)
    return m


def shaft_print():
    """평평한 면(로컬 x = −FLAT_C)을 바닥에, 손잡이 팔이 위로 서게 눕혀요: 출력 (X, Y, Z) = (로컬 z, 로컬 y, 로컬 x)"""
    m = shaft_local().transform(np.array([[0, 0, 1.0, 0], [0, 1.0, 0, 0], [1.0, 0, 0, 0]]))
    return _place(m)


def handle_local():
    """손잡이 꼬치(굴대 로컬)"""
    return cyl(K.SKEWER_D / 2, H_BOT - Y_SH0, H_TIP - Y_SH0, HR, 0.0, 32)


def fan_profile():
    """날개 판의 옆모양(반지름 r, 높이 z): 팔 위에서 45도로 올라가 롤러·볼을 비키고, 바깥 끝은 둥글게(손가락)"""
    zb = ARM_H + (FAN_OUT - FAN_R0)
    p = Polygon([(SL_R - 0.5, ARM_H - 0.2), (FAN_R0, ARM_H - 0.2), (FAN_OUT, zb), (FAN_OUT, FAN_TOP), (SL_R - 0.5, FAN_TOP)])
    return p.buffer(-3.0, 32).buffer(3.0, 32).union(box(SL_R - 0.5, ARM_H - 0.2, FAN_R0, FAN_TOP))


def _fan(sign):
    pr = fan_profile()
    m = K.prism(pr, -FAN_T / 2, FAN_T / 2).rotate((90, 0, 0))     # (r, z, w) → (x = r, y = −w, z)
    return m if sign > 0 else m.rotate((0, 0, 180))


def _cheek(sign):
    """롤러 바깥 볼: 바닥(z = 0)에서 날개 밑까지 서는 판. 롤러 굴대 꼬치가 이 볼을 지나 팔의 막힌 구멍에 들어가요"""
    zb = ARM_H + (C1 - FAN_R0)
    m = bx(C0, C1 + 1.0, -ARM_HW, ARM_HW, 0.0, zb + 1.0) ^ cyl(C1, -1.0, zb + 2.0, n=192)   # 바깥면은 날개 끝과 같은 반지름의 둥근 면(모서리가 튀어나오지 않게)
    return m if sign > 0 else m.rotate((0, 0, 180))


def crosshead_local():
    """십자머리(로컬 z = 팔 밑면 0, 팔 = 로컬 ±x)"""
    sleeve = cyl(SL_R, 0.0, Z_TOP, n=64)
    arm_pl = box(-ARM_END - 1, ARM_END + 1, -ARM_HW, ARM_HW).intersection(circ(ARM_END, n=128))
    arms = K.prism(arm_pl, 0.0, ARM_H)
    zc_b = ARM_H + (BULB_R - SL_R)
    pts = [(0.0, ARM_H - 0.1), (SL_R - 0.3, ARM_H - 0.1), (BULB_R, zc_b + 0.3)]
    for k in range(1, 13):
        a = k * math.pi / 2 / 12
        pts.append((BULB_R * math.cos(a), zc_b + BULB_R * math.sin(a)))
    bulb = rev(pts + [(0.0, zc_b + BULB_R)])
    flange = rev([(0.0, Z_G - FL_T - (FL_R - SL_R) - 0.3), (SL_R - 0.3, Z_G - FL_T - (FL_R - SL_R) - 0.3), (FL_R, Z_G - FL_T), (FL_R, Z_G), (0.0, Z_G)])
    m = sleeve + arms + bulb + flange
    for s in (1, -1):
        m += _fan(s) + _cheek(s)
    m -= cyl(BORE_R, -1.0, Z_TOP + 1.0, n=64)
    for s in (1, -1):
        m -= _xhole(ARM_END - HOLE_DEPTH, C1 + 1.0, s)
    return m


def _xhole(r0, r1, sign):
    """로컬 x 방향 꼬치 구멍(팔 막힌 구멍 + 볼 뚫린 구멍) — 단면은 위가 45도로 뾰족(받침 없이 뽑힘)"""
    td = teardrop(0.0, HOLE_Z, K.FIT_D / 2)               # (y, z) 평면
    prof = K.prism(td, r0, r1)                             # 돌출 방향 = 로컬 z → 아래에서 x 로 돌림
    # (y, z, x) → (x, y, z): prism 좌표 (a, b, c) 를 (c, a, b) 로
    m = prof.transform(np.array([[0, 0, 1.0, 0], [1.0, 0, 0, 0], [0, 1.0, 0, 0]]))
    return m if sign > 0 else m.rotate((0, 0, 180))


def crosshead_print():
    return crosshead_local()


def roller_print():
    return K.prism(circ(RR, n=128).difference(K.turn_hole()), 0.0, RW)


def roller_local(sign):
    m = roller_print().translate((0, 0, -RW / 2)).rotate((0, 90, 0)).translate((RC, 0, HOLE_Z))
    return m if sign > 0 else m.rotate((0, 0, 180))


def stub_local(sign):
    m = xcyl(K.SKEWER_D / 2, ARM_END - HOLE_DEPTH, ARM_END - HOLE_DEPTH + STUB, HOLE_Z, 32)
    return m if sign > 0 else m.rotate((0, 0, 180))


# ═════════════════ 받침틀(조립 좌표, 한 몸) ═════════════════
def frame_plan_shelf():
    """선반의 평면(x, z): 기둥에서 세로축까지, 앞끝은 둥글게"""
    c = SHELF_FRONT - ZC - (FR_HW - SH_CH)   # 45도로 깎은 앞 모서리(옆으로 뉘어 뽑을 때 아래쪽이 받침 없이 뽑혀요)
    return unary_union([box(-FR_HW, 0.0, FR_HW, ZC),
                        Polygon([(-FR_HW, ZC), (FR_HW, ZC), (FR_HW, ZC + c), (SH_CH, SHELF_FRONT), (-SH_CH, SHELF_FRONT), (-FR_HW, ZC + c)])])


def _yprism(poly_xz, y0, y1):
    """(x, z) 평면 모양을 y 방향으로 세움"""
    m = K.prism(poly_xz, y0, y1)                         # (x, z, y)
    return m.transform(np.array([[1.0, 0, 0, 0], [0, 0, 1.0, 0], [0, 1.0, 0, 0]]))


def frame_back_plan():
    """뒤판에 대는 판(앞에서 본 모양 x·y): 왼쪽은 넓게, 오른쪽은 레버 자리를 비워 아래 발과 위 귀만"""
    return unary_union([box(-PL_X0, K.BASE_TOP, COL_XR, Y_PL1),
                        box(COL_XR - 1.0, K.BASE_TOP, PL_X0, Y_DB),
                        box(COL_XR - 1.0, PEG_XY[1][1] - PBOSS_R, PL_X0, Y_PL1)])


def frame_solid():
    sh = frame_plan_shelf()
    bp = frame_back_plan()
    m = K.prism(bp, 0.0, COL_Z)
    thick = bp.difference(box(-100.0, Y_BAND0, 100.0, Y_BAND1))
    m += K.prism(thick, 0.0, COL_Z2)
    for x, y in PEG_XY:
        m += cyl(PBOSS_R, 0.0, PBOSS_T, x, y, 64)
    m += _yprism(sh, K.BASE_TOP, Y_DB)
    m += _yprism(sh, Y_TSB, Y_TS1)
    m -= _yprism(teardrop(X_AX, ZC, PIV_BORE_R, up=(0.0, 1.0)), Y_DB - PIV_DEPTH, Y_DB + 1.0)
    m -= _yprism(teardrop(X_AX, ZC, TOP_BORE_R, up=(0.0, 1.0)), Y_TS - 1.0, Y_TS1 + 1.0)
    m -= _yprism(teardrop(X_AX, ZC, TUBE_R, up=(0.0, 1.0)), Y_TSB - 1.0, Y_TS)
    for x, y in PEG_XY:
        m -= cyl(K.FIT_D / 2, -1.0, max(PBOSS_T, COL_Z2) + 1.0, x, y, 48)    # 뚫린 구멍(꼬치 앞끝은 판 앞면보다 안)
    return m


def frame_print():
    """뒤판에 대는 면(z = 0)을 바닥에: 선반은 위로 서요. 선반 구멍은 앞(위)이 뾰족한 눈물 꼴"""
    return _place(frame_solid())


def pegs():
    return [cyl(K.SKEWER_D / 2, -SK_BACK, -SK_BACK + PEG, x, y, 32) for x, y in PEG_XY]


# ═════════════════ 레버(조립 좌표, 수평일 때) ═════════════════
def lever_plan():
    """레버 판(앞에서 본 모양, x·y): 갈래 쪽 끝에서 받침 꼬치를 지나 꼬리 눈까지"""
    p = box(LV_X0, YP - LV_HW, XP + LV_TAIL + LV_HW, YP + LV_HW)      # 네모(뒤집어 뽑을 때 둥근 끝 아래가 받침 없이 뽑히게)
    p = p.difference(td_flat(XP, YP, K.TURN_D / 2)).difference(td_flat(XP + LV_TAIL, YP, 1.6))
    return p


def LV_CAP(r):
    return r + 0.6


def td_flat(cx, cy, r):
    """레버 구멍: 뒤집어 뽑을 때 위(조립 아래쪽)가 뾰족한 눈물 꼴, 끝은 r + 0.6 에서 평평하게 잘라요(짧은 다리)"""
    t = teardrop(cx, cy, r, up=(0.0, -1.0))
    p = t.intersection(box(cx - r - 1, cy - LV_CAP(r), cx + r + 1, cy + r + 1))
    return p


def fork_plan():
    """갈래 판(위에서 본 모양, x·z): 목 둘레를 뒤가 열린 U 꼴로 감싸고(레버를 앞에서 꼬치에 끼우며 뒤로 밀면 목이 열린 쪽으로 들어와요),
    오른쪽 막대로 레버 판에 이어져요"""
    outer = unary_union([box(-FORK_OUT, ZC - FORK_FRONT, LV_X0 + 4.0, ZC + FORK_OUT), box(LV_X0, LV_Z0, LV_X0 + 4.0, ZC + FORK_OUT)])
    slot = unary_union([circ(FORK_IN, X_AX, ZC, 96), box(-FORK_IN, ZC - 30, FORK_IN, ZC)])
    return outer.difference(slot).buffer(-1.0, 16).buffer(1.0, 16)


def lever_solid(ang=0.0):
    """ang 도(앞에서 보아 반시계 +)로 받침 꼬치 둘레를 돈 레버. 갈래 밑면 = 레버가 수평일 때 Y_GM"""
    m = K.prism(lever_plan(), LV_Z0, LV_Z1)
    m += K.prism(lever_plan().intersection(box(TAIL_X0, -1e3, 1e3, 1e3)), LV_Z1 - 0.1, TAIL_Z1)   # 꼬리 추(돋을이 턱을 누르는 힘을 줄여요)
    m += _yprism(fork_plan(), Y_GM + PAD, Y_GM + PAD + FORK_T)
    m += _yprism(circ(PAD_R, X_AX, ZC + PAD_Z, 32), Y_GM, Y_GM + PAD + 0.2)
    if ang:
        m = m.translate((-XP, -YP, 0)).rotate((0, 0, ang)).translate((XP, YP, 0))
    return m


def lever_print():
    """갈래 판 윗면을 바닥에(뒤집어): 조립 (x, y, z) → 출력 (x, z, 위끝 − y)"""
    ytop = Y_GM + PAD + FORK_T
    return _place(lever_solid().transform(np.array([[1.0, 0, 0, 0], [0, 0, 1.0, 0], [0, -1.0, 0, ytop]])))


def piv_skewer():
    return cyl(K.SKEWER_D / 2, -SK_BACK, -SK_BACK + PIV_SK, XP, YP, 32)


def piv_ring():
    return K.prism(circ(K.RING_OD / 2, XP, YP, 64).difference(circ(K.RING_D / 2, XP, YP, 48)), LV_Z1 + 0.3, LV_Z1 + 0.3 + RING_T)


def lever_angle(lift):
    """올라간 높이 lift 에서 레버 각(도): 갈래 밑 돋을(x = ±돋을 반지름)의 낮은 점이 턱 윗면에 닿는 각"""
    yg = Y_C0 + lift + Z_G

    def low(a):
        t = a * DEG
        return min(YP + (Y_GM - YP) / math.cos(t) + (x - XP) * math.tan(t) for x in (X_AX - PAD_R, X_AX + PAD_R))

    lo, hi = -12.0, 12.0                      # low() 는 a 가 클수록 낮아요(왼끝이 내려감)
    for _ in range(60):
        mid = (lo + hi) / 2
        if low(mid) > yg:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


# ═════════════════ 움직임: 한 자세의 입체 ═════════════════
def pose(theta, delta, dl=0.02):
    """theta = 굴대·통 각(도), delta = 십자머리가 뒤처진 각(도). 움직이는 부품 입체 dict(조립 좌표)"""
    L = lift_of(delta) + dl
    yc = Y_C0 + L
    a = theta - delta
    d = {"경사면 통": to_asm(drum_local(), Y_DB, theta),
         "굴대·손잡이 팔": to_asm(shaft_local(), Y_SH0, theta),
         "손잡이 꼬치": to_asm(handle_local(), Y_SH0, theta),
         "십자머리": to_asm(crosshead_local(), yc, a),
         "레버": lever_solid(lever_angle(L + 0.03))}
    for s, nm in ((1, "오른"), (-1, "왼")):
        d[f"{nm} 롤러"] = to_asm(roller_local(s), yc, a)
        d[f"{nm} 롤러 꼬치"] = to_asm(stub_local(s), yc, a)
    return d


def board_slab():
    return bx(K.BOARD_X[0], K.BOARD_X[1], K.BOARD_Y[0], K.BOARD_Y[1], -K.BOARD_T, 0.0)


def base_slab():
    return bx(-120.0, 120.0, 0.0, K.BASE_TOP, -33.0, 63.0)


@lru_cache(None)
def statics():
    st = {"뒤판": board_slab(), "바닥판": base_slab(), "받침틀": frame_solid(), "레버 받침 꼬치": piv_skewer(), "레버 고리": piv_ring()}
    for i, p in enumerate(pegs()):
        st[f"기둥 꼬치 {i + 1}"] = p
    return st


PARTS = [
    dict(file="147-frame.stl", label="받침틀(뒤판에 대는 기둥 + 아래 선반 + 위 선반, 한 몸)", count=1, make=frame_print,
         pose="뒤판에 대는 판 뒷면을 출력판에 놓고 선반이 위로 서게 뽑아요(서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 굴대 구멍은 위가 뾰족한 눈물 꼴(물방울 모양)이라 그대로 뽑혀요)"),
    dict(file="147-drum.stl", label="둥근 경사면 통(오르막 둘이 있는 테 + 육각 홈 허브)", count=1, make=drum_print,
         pose="바닥을 출력판에 놓고 경사면 테가 위로 오게 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="147-shaft.stl", label="굴대 + 손잡이 팔(한 몸, 아래쪽 육각)", count=1, make=shaft_print,
         pose="굴대 한쪽의 평평한 면을 출력판에 놓고 눕혀 뽑아요. 손잡이 팔은 위로 서요(서포트 없이 뽑혀요. 세워 뽑으면 층 사이가 비틀림에 약해서 눕혔어요)"),
    dict(file="147-head.stl", label="십자머리(소매 + 팔 둘 + 날개 둘 + 공 + 턱, 한 몸)", count=1, make=crosshead_print,
         pose="팔 밑면을 출력판에 놓고 턱이 위로 오게 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="147-roller.stl", label="마찰 롤러(구멍 난 작은 바퀴)", count=2, make=roller_print,
         pose="납작하게 눕혀 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="147-lever.stl", label="밸브 레버(갈래 끝 + 받침 구멍 + 꼬리 눈, 한 몸)", count=1, make=lever_print,
         pose="갈래 판 윗면을 출력판에 놓고(뒤집어) 레버 판이 위로 서게 뽑아요(서포트 없이 뽑혀요)"),
]

SKEWERS = [
    dict(len=PEG, count=2, use="받침틀 판을 뒤판에 거는 꼬치(좌우·위아래로 벌려 손으로 비틀어도 안 뽑혀요)", at=list(PEG_HOLES)),
    dict(len=PIV_SK, count=1, use="레버 받침 꼬치(레버가 이 꼬치 둘레로 기울어요)", at=[PIV_HOLE]),
    dict(len=STUB, count=2, use="롤러 굴대(십자머리 볼 구멍으로 밀어 넣어 롤러를 지나 팔 구멍에 꽂아요)", at=[]),
    dict(len=HANDLE_SK, count=1, use="손잡이(손잡이 팔 끝 구멍에 위로 꽂아요)", at=[]),
]
RINGS = {2: 1, 4: 0}
BUY = []


# ═════════════════ 힘: 무게·마찰·공기 ═════════════════
G = 9.81
RHO_AIR, CD = 1.2, 1.2                      # 공기 밀도(kg/m³), 평판 저항 계수
BAMBOO = 0.7                                # 대나무 밀도(g/cm³)
K_ROLL = (K.TURN_D / 2) / RR                # 롤러: 테와는 구르고, 꼬치와는 「구멍 반지름 ÷ 롤러 반지름」 팔로 미끄러져요
R_FING = FAN_OUT - 4.0                      # 손가락이 날개를 붙잡는 반지름(날개 끝 둥근 곳 안쪽)


@lru_cache(None)
def weights():
    """N: 십자머리 + 롤러 둘 + 롤러 꼬치 둘(오르내리는 것), 레버가 턱을 누르는 힘(레버 무게중심으로 계산)"""
    sk_g = math.pi * (K.SKEWER_D / 2) ** 2 * STUB / 1000 * BAMBOO
    w = (mass_light_g(crosshead_local()) + 2 * mass_light_g(roller_print()) + 2 * sk_g) * G / 1000
    tm = K.to_mesh(lever_solid())
    cx = float(tm.center_mass[0])
    wl = mass_g(lever_solid(), FILL_HEAVY) * G / 1000
    f_pad = wl * (XP - cx) / (XP - X_AX)
    return w, f_pad, wl, cx


def drag_torque(rps):
    """N·mm: 날개 판·팔·볼의 도는 방향 앞면이 받는 공기 저항 돌림힘(둘 합). 넓이를 0.5 mm 칸으로 나눠 r 마다 ½ρC v² r 을 더해요"""
    w = 2 * math.pi * rps
    face = unary_union([fan_profile(), box(SL_R, 0.0, ARM_END, ARM_H), box(C0, 0.0, C1, ARM_H + (C1 - FAN_R0))])
    tot = 0.0
    step = 0.5
    x0, z0, x1, z1 = face.bounds
    x = x0 + step / 2
    while x < x1:
        col = face.intersection(box(x - step / 2, z0, x + step / 2, z1)).area / 1e6      # m²
        r = x / 1000
        tot += 0.5 * RHO_AIR * CD * (w * r) ** 2 * col * r
        x += step
    return 2 * tot * 1000


def hold_torque(delta, mu):
    """N·mm: 십자머리를 delta 도 뒤처지게 붙들고 굴대를 앞으로 돌릴 때 손가락이 버텨야 할 돌림힘(롤러가 비탈을 오르는 중)"""
    w, fp, _, _ = weights()
    ta = slope_tan(delta) if delta > 0.3 else 0.0
    me = mu * K_ROLL
    load = w + fp
    t_cam = load * RC * (ta + me) / max(1e-6, 1 - me * ta)
    return t_cam + mu * fp * PAD_Z


def return_balance(delta, mu):
    """굴대를 멈춘 채 손가락을 놓았을 때, 십자머리가 비탈을 따라 조금(각 dφ) 내려갈 때 무게가 하는 일 − 마찰이 먹는 일(dφ 당, N·mm).
    0 보다 크면 스스로 내려와요. 비탈에 수직인 힘 = 무게 × cos(비탈각), 롤러가 구르는 거리 = RC dφ ÷ cos 라서 롤러 마찰 일 = μk × 무게 × RC.
    레버 돋을 마찰(반지름 PAD_Z)과, 돋을이 한쪽을 눌러 생기는 소매 옆 힘(위·아래 끝 둘)의 마찰(소매가 돌고 내려가는 길)도 더해요"""
    w, fp, _, _ = weights()
    ta = slope_tan(delta)
    me = mu * K_ROLL
    load = w + fp
    drive = load * RC * ta
    side = 2 * fp * PAD_Z / Z_TOP
    resist = load * RC * me + mu * fp * PAD_Z + mu * side * math.hypot(BORE_R, RC * ta)
    return drive - resist


def stall_mu(delta):
    lo, hi = 0.0, 3.0
    for _ in range(50):
        m = (lo + hi) / 2
        if return_balance(delta, m) > 0:
            lo = m
        else:
            hi = m
    return lo


def rest_delta(mu):
    """놓았을 때 무게로 내려오다 멈추는 뒤처진 각(도)"""
    d = D_STOP()
    while d > 0.5 and return_balance(d, mu) > 0:
        d -= 0.25
    return d


@lru_cache(None)
def slope_signed(delta_deg, e=0.25):
    """뒤처진 각이 음수(거꾸로 돌릴 때)도 되는 비탈 기울기: 높이 변화 ÷ (롤러 자리 둘레로 간 거리)의 크기"""
    return abs(lift_of(delta_deg + e) - lift_of(delta_deg - e)) / (2 * e * DEG) / RC


def lock_margin(mu, tan_a, me, r_f):
    """손가락 힘 F = 1 로 날개(반지름 r_f)를 붙잡고 굴대를 돌릴 때, 경사면이 십자머리를 밀어 올리는 힘 − 그것을 막는 소매 마찰(무게는 F 가 클 때 무시).
    롤러 둘이 받는 힘 N(합): 비탈 수직 + 롤러 마찰(me, 굴림이면 마찰 × 구멍 반지름 ÷ 롤러 반지름, 미끄러지면 마찰 그대로).
    돌림: N (sin a + me cos a) RC + 소매 마찰이 십자머리를 앞으로 끄는 몫(mu × F × 소매 구멍 반지름) = F r_f — 소매 몫을 빼 N 을 작게(불리하게).
    올림: N (cos a − me sin a) − 소매 옆 힘 F 의 마찰을 모두 위아래로(mu F) — 불리하게. 0 이하면 아무리 세게 잡아도 안 올라가요(잠김)"""
    a = math.atan(tan_a)
    n = (r_f - mu * BORE_R) / (RC * (math.sin(a) + me * math.cos(a)))
    return n * (math.cos(a) - me * math.sin(a)) - mu


def lock_scan(mu, sliding=False, r_f=None):
    """뒤처진 각 −끝 멈춤 ~ +끝 멈춤(양 방향) 0.5도마다 가장 나쁜 lock_margin"""
    r_f = R_FING if r_f is None else r_f
    me = mu if sliding else mu * K_ROLL
    worst = (9e9, 0.0, 0.0)
    n = int(D_STOP() * 2)
    for k in range(-n, n + 1):
        d = k * 0.5
        if abs(d) < 0.5:
            continue
        t = slope_signed(d)
        v = lock_margin(mu, t, me, r_f)
        if v < worst[0]:
            worst = (v, d, t)
    return worst


@lru_cache(None)
def lock_mu(sliding=False, r_f=None):
    """잠기기 시작하는 마찰 계수(이분법)와 그 자리(뒤처진 각, 기울기)"""
    lo, hi = 0.0, 3.0
    for _ in range(40):
        m = (lo + hi) / 2
        if lock_scan(m, sliding, r_f)[0] > 0:
            lo = m
        else:
            hi = m
    v, d, t = lock_scan(lo, sliding, r_f)
    return lo, d, t


# ═════════════════ 응력(손 10 N 으로 억지로) ═════════════════
def _sec_mod(g):
    """평면 모양의 단면계수(가장 불리한 방향, 15도마다)"""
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


def _torsion(poly, T, h=0.05):
    """(glm 147_torsion) 비틀림: 프란틀 응력 함수(∇²φ = −2, 테두리 0)를 격자 SOR 로 풀어 가장 큰 전단 응력(N/mm²)과 비틀림 상수.
    원(지름 6)으로 대조하면 계단 테두리 탓에 정확한 값보다 약 10 퍼센트 크게 나와요(불리한 쪽)"""
    minx, miny, maxx, maxy = poly.bounds
    X, Y = np.meshgrid(np.arange(minx - h, maxx + 2 * h, h), np.arange(miny - h, maxy + 2 * h, h))
    import shapely
    inside = shapely.contains_xy(poly, X, Y)
    phi = np.zeros(X.shape)
    ii, jj = np.indices(X.shape)
    cols = (inside & ((ii + jj) % 2 == 0), inside & ((ii + jj) % 2 == 1))
    for _ in range(20000):
        prev = phi.copy()
        for c in cols:
            nb = np.roll(phi, 1, 0) + np.roll(phi, -1, 0) + np.roll(phi, 1, 1) + np.roll(phi, -1, 1)
            phi[c] = -0.9 * phi[c] + 1.9 * (0.25 * (nb + 2 * h * h))[c]
        if np.max(np.abs(phi - prev)) < 1e-7:
            break
    j = 2.0 * float(phi[inside].sum()) * h * h
    gy, gx = np.gradient(phi, h)
    return T * float(np.max(np.hypot(gx, gy))) / j, j


def shaft_sections():
    """굴대 단면(로컬 x·y, 평평한 면 x = −FLAT_C 포함): 위 받침 둥근 곳, 소매 속 둥근 곳, 육각, 아래 끝"""
    half = box(-FLAT_C, -20.0, 20.0, 20.0)
    return {"위 받침(지름 8)": circ(SH_D / 2, n=256).intersection(half), "소매 속(지름 7.2)": circ(SH_D2 / 2, n=256).intersection(half),
            "육각(마주 보는 변 6)": K.hex_shape(0, 0, HEX_AF).intersection(half), "아래 끝(지름 5.6)": circ(PIV_D / 2, n=256).intersection(half)}


def end_stop_force(mu):
    """날개를 붙잡고 손잡이를 손 10 N 으로 돌려 끝 멈춤에 닿았을 때: 롤러 하나의 앞 힘, 위 힘, 끝 멈춤을 미는 힘(합)"""
    f_t = HAND_N * HR / (2 * RC)
    ta = slope_tan(D_STOP())
    me = mu * K_ROLL
    n_v = f_t * (1 - me * ta) / (ta + me)
    return f_t, n_v, 2 * n_v


@lru_cache(None)
def stresses():
    """손이 손잡이 꼬치(손가락 가운데)를 10 N 으로 돌리는 쪽으로 밀고 다른 손은 날개를 꽉 쥔 채 끝 멈춤까지 간 경우(앞으로·거꾸로 같음).
    힘이 지나는 길: 손잡이 꼬치 → 손잡이 팔 → 굴대(위 선반 구멍 위끝에서 받침, 아래 끝은 아래 선반) → 육각 → 통 → 경사면 → 롤러 → 꼬치 → 팔·볼 → 날개 → 손가락.
    경사면이 롤러를 밀어 올리는 힘은 끝 멈춤(위 선반 천장)이 받고, 통은 아래 선반을 눌러 받침틀 안에서 힘이 돌아요.
    (이름, 응력 N/mm², 층을 가로지르나). 기준: 층을 따라 15, 가로질러 10, 모두 1.1 로 나눈 값 아래"""
    T = HAND_N * HR
    out = []
    y_f = H_TIP - FINGER_LEN / 2
    y_b = Y_DB - PIV_DEPTH / 2
    m_top = HAND_N * (y_f - Y_TS1)
    sec = shaft_sections()
    at = {"위 받침(지름 8)": (m_top, T), "소매 속(지름 7.2)": (m_top * (Y_TS + 1.0 - y_b) / (Y_TS1 - y_b), T),
          "육각(마주 보는 변 6)": (m_top * (Y_L - y_b) / (Y_TS1 - y_b), T), "아래 끝(지름 5.6)": (m_top / (Y_TS1 - y_b) * PIV_DEPTH / 2, 0.0)}
    for nm, (mb, tq) in at.items():
        tau = _torsion(sec[nm], tq)[0] if tq else 0.0
        out.append((f"굴대 {nm}, 눕혀 뽑아 층을 따라(굽힘 {mb:.0f}, 비틀림 {tq:.0f} 뉴턴밀리미터)", math.sqrt((mb / _sec_mod(sec[nm])) ** 2 + 3 * tau ** 2), False))
    out.append(("손잡이 팔 뿌리(눕혀 뽑으면 팔이 서서 층을 가로지름)", HAND_N * (HR - HUB_R) / (HA_T * (2 * HBOSS_R) ** 2 / 6), True))
    f_t, n_v, up = end_stop_force(min(MU_LIST))
    arm_sec = box(-ARM_HW, 0.0, ARM_HW, ARM_H).difference(teardrop(0.0, HOLE_Z, K.FIT_D / 2))
    m_arm = math.hypot(n_v, f_t) * (RC - SL_R)
    out.append(("십자머리 팔 뿌리(꼬치 구멍 자리, 팔은 출력판과 나란해 층을 따라)", m_arm / _sec_mod(arm_sec), False))
    zb = ARM_H + (C1 - FAN_R0)
    cheek = box(C0, -ARM_HW, C1, ARM_HW)
    out.append(("볼(롤러 꼬치 몫의 절반을 날개까지 매달아 나름, 층을 가로지름)", n_v / 2 / cheek.area + f_t / 2 * (zb - HOLE_Z) / _sec_mod(cheek), True))
    f_f = T / R_FING
    zr = ARM_H + (BULB_R - FAN_R0)
    h_root = FAN_TOP - zr
    out.append(("날개 판 뿌리(공 옆, 층을 따라)", f_f * (R_FING - BULB_R) / (h_root * FAN_T ** 2 / 6), False))
    arm_sh = ZC - COL_Z
    r_top = HAND_N * (y_f - y_b) / (Y_TS1 - y_b)
    shelf = box(-FR_HW, 0.0, FR_HW, TS_T)
    out.append(("받침틀 위 선반 뿌리(판을 바닥에 놓고 뽑아 층을 가로지름: 끝 멈춤 힘 + 손 옆 힘)",
                up * arm_sh / (2 * FR_HW * TS_T ** 2 / 6) + r_top * arm_sh / (TS_T * (2 * FR_HW) ** 2 / 6), True))
    band_w = PL_X0 + COL_XR
    m_band = up * (ZC - COL_Z / 2) + HAND_N * (y_f - PEG_XY[1][1])
    out.append((f"받침틀 판 가운데 얇은 곳(폭 {band_w:g}, 두께 {COL_Z:g}, 층을 따라: 끝 멈춤 고리 + 손 힘)", m_band / (band_w * COL_Z ** 2 / 6) + up / (band_w * COL_Z), False))
    return out, up, f_f


# ═════════════════ 검사 도우미 ═════════════════
def _static_pair(a, b):
    s = {a, b}
    if "뒤판" in s and any("꼬치" in x for x in s):
        return True
    return s == {"뒤판", "바닥판"} or s == {"받침틀", "바닥판"} or s == {"받침틀", "뒤판"}


def overlap_scan(thetas, deltas):
    st = statics()
    worst, where, npair = 0.0, "없음", 0
    for th in thetas:
        for de in deltas:
            d = pose(th, de)
            names = list(d)
            for i, n1 in enumerate(names):
                for n2 in names[i + 1:]:
                    v = ovl(d[n1], d[n2])
                    npair += 1
                    if v > worst:
                        worst, where = v, f"{n1}와 {n2}({th:.0f}도, 뒤처짐 {de:.0f}도)"
                for n2, m2 in st.items():
                    v = ovl(d[n1], m2)
                    npair += 1
                    if v > worst:
                        worst, where = v, f"{n1}와 {n2}({th:.0f}도, 뒤처짐 {de:.0f}도)"
    names = list(st)
    for i, n1 in enumerate(names):
        for n2 in names[i + 1:]:
            if _static_pair(n1, n2):
                continue
            v = ovl(st[n1], st[n2])
            npair += 1
            if v > worst:
                worst, where = v, f"{n1}와 {n2}"
    return worst, where, npair


def solid_lift(delta):
    """롤러 입체를 경사면 통 입체 위에서 내려 보아 닿는 높이(겹침 0.0005 세제곱 mm 이하가 되는 가장 낮은 높이, 이분법)"""
    drum = drum_local()
    lo, hi = -0.5, H + 1.0
    for _ in range(26):
        mid = (lo + hi) / 2
        yc = Y_C0 + mid
        v = 0.0
        for s in (1, -1):
            r = roller_local(s).rotate((0, 0, -delta)).translate((0, 0, yc - Y_DB))
            v += ovl(r, drum)
        if v > 5e-4:
            lo = mid
        else:
            hi = mid
    return hi


def solid_stop():
    """십자머리 입체를 올려 위 선반(받침틀) 입체에 닿는 높이"""
    fr = frame_solid()
    ch = crosshead_local()
    lo, hi = 0.0, LS() + 2.0
    for _ in range(26):
        mid = (lo + hi) / 2
        if ovl(to_asm(ch, Y_C0 + mid, 0.0), fr) > 5e-4:
            hi = mid
        else:
            lo = mid
    return lo


def solid_lever(lift):
    """레버 입체를 받침 꼬치 둘레로 내려 턱에 닿는 각(도)"""
    ch = to_asm(crosshead_local(), Y_C0 + lift, 0.0)
    lo, hi = -10.0, 10.0
    for _ in range(26):
        mid = (lo + hi) / 2
        if ovl(lever_solid(mid), ch) > 5e-4:
            hi = mid
        else:
            lo = mid
    return lo


# ═════════════════ 조립 길(실제 입체를 옮겨 봄) ═════════════════
def head_group(yc, ang=0.0):
    """십자머리 + 롤러 둘 + 롤러 꼬치 둘(조립 좌표)"""
    m = crosshead_local()
    for s_ in (1, -1):
        m = m + roller_local(s_) + stub_local(s_)
    return to_asm(m, yc, ang)


def _path_worst(moving, fixed, moves):
    """moving 을 moves(옮김 벡터 목록)로 옮기며 fixed 들과 겹친 부피의 최댓값과 그때"""
    worst = (0.0, "")
    for t in moves:
        mm = moving.translate(t)
        for nm, f in fixed.items():
            v = ovl(mm, f)
            if v > worst[0]:
                worst = (v, f"{nm}, 옮김 ({t[0]:.0f}, {t[1]:.1f}, {t[2]:.0f})")
    return worst


@lru_cache(None)
def assembly_path():
    """단계 순서대로: ① 롤러 단 십자머리를 앞에서 위 선반 밑으로 밀어 넣고 ② 꼭대기를 움푹한 곳으로 끝까지 밀어 올린 채
    ③ 경사면 통(낮은 곳이 좌우)을 앞에서 아래 선반 위로 밀어 넣고 ④ 십자머리를 내려 롤러를 낮은 곳에 앉히고
    ⑤ 굴대를 위에서 꽂고 ⑥ 레버를 앞에서 받침 꼬치에 끼워 뒤로 밀어요. 단계마다 그때 있는 부품과 겹친 부피(세제곱 mm)"""
    st = statics()
    base = {k: v for k, v in st.items() if k in ("뒤판", "바닥판", "받침틀") or k.startswith("기둥 꼬치")}
    out = {}
    y_in = Y_TSB - 0.3 - Z_TOP                             # 꼭대기가 위 선반 밑 0.3 mm 아래
    hg = head_group(y_in)
    out["십자머리를 앞에서 밀어 넣기"] = _path_worst(hg, base, [(0.0, 0.0, float(dz)) for dz in range(80, -1, -2)])
    y_up = Y_C0 + LS() - 0.1
    out["꼭대기를 움푹한 곳으로 밀어 올리기"] = _path_worst(hg, base, [(0.0, (y_up - y_in) * k / 20, 0.0) for k in range(21)])
    hg_up = head_group(y_up)
    drum = to_asm(drum_local(), Y_DB, 0.0)
    out["경사면 통을 그 밑으로 밀어 넣기"] = _path_worst(drum, dict(base, 십자머리=hg_up), [(0.0, 0.0, float(dz)) for dz in range(80, -1, -2)])
    fx = dict(base, 경사면통=drum)
    out["십자머리를 내려 앉히기"] = _path_worst(hg_up, fx, [(0.0, -(LS() - 0.12) * k / 20, 0.0) for k in range(21)])
    fx["십자머리"] = head_group(Y_C0 + 0.02)
    sh = to_asm(shaft_local(), Y_SH0, 0.0)
    out["굴대를 위에서 꽂기"] = _path_worst(sh, fx, [(0.0, float(dy), 0.0) for dy in range(130, -1, -2)])
    fx["굴대"] = sh
    fx["레버 받침 꼬치"] = st["레버 받침 꼬치"]
    lv = lever_solid(lever_angle(0.05))
    out["레버를 앞에서 끼워 뒤로 밀기"] = _path_worst(lv, fx, [(0.0, 0.0, float(dz)) for dz in range(int(PIV_SK - SK_BACK), -1, -1)])
    return out


# ═════════════════ 손가락이 끼는 틈 ═════════════════
PINCH_LIM = 140.0 / 4.0                     # 손가락이 4분의 1 눌린 자리(틈 12)에서 이 힘(뉴턴) 아래(n130 과 같은 기준)


def _clip_r(m_local, r0):
    """십자머리 로컬 입체에서 축으로부터 r0 바깥만"""
    return m_local - cyl(r0, -50.0, 100.0, n=96)


@lru_cache(None)
def pinch_scan(step=15):
    """돌아가는 십자머리(날개·볼·롤러·꼬치, 꼭대기 소매는 따로)와 고정 부품 사이: 쉴 때·끝 멈춤에서 step 도마다 잰 틈의 가장 작은·큰 값,
    그 틈을 만드는 곳의 반지름(그 바깥만 잘라도 틈이 같은 가장 큰 반지름 — 손가락을 미는 힘 = 손 돌림힘 ÷ 반지름).
    돌려주는 것: {이름: (가장 작은 틈, 가장 큰 틈, 반지름, 위아래로 닫히는 틈(쉴 때 − 끝 멈춤의 최댓값))}"""
    st = statics()
    low = crosshead_local() - cyl(SL_R + 0.6, FAN_TOP + 0.5, 200.0, n=64)        # 날개 윗변보다 위의 소매는 뺌(움푹한 곳 속)
    for s_ in (1, -1):
        low = low + roller_local(s_) + stub_local(s_)
    out = {}
    for nm, o in st.items():
        gs, rest_by_ang = [], {}
        for lift in (0.02, LS() - 0.1):
            for a in range(0, 360, step):
                g = gap(to_asm(low, Y_C0 + lift, a), o, 20.0)
                gs.append(g)
                if lift < 0.1:
                    rest_by_ang[a] = g
                else:
                    rest_by_ang[a] = rest_by_ang[a] - g
        lo_, hi_ = min(gs), max(gs)
        r_c = 0.0
        if lo_ < FINGER_D * 1.1:
            a_lo = [a for a in range(0, 360, step)]
            for r0 in (18.0, 15.0, 12.0, 9.0, 6.0):
                g_r = min(gap(to_asm(_clip_r(low, r0), Y_C0 + lift, a), o, 20.0) for lift in (0.02, LS() - 0.1) for a in a_lo)
                if g_r <= lo_ + 0.05:
                    r_c = r0
                    break
        out[nm] = (lo_, hi_, r_c, max(rest_by_ang.values()))
    return out


# ═════════════════ 받침틀 걸이 꼬치가 뽑히는 힘(n134 방식) ═════════════════
PEG_PULL = 15.0                             # 꼭 끼운 꼬치 하나가 뽑히기 시작하는 힘(뉴턴, n134 와 같은 값)


def peg_pull_multi(poly, pegs, loads):
    """받침틀은 뒤판에 납작이 대여 있고 꼬치만 붙잡아요(뽑는 힘만). 뒤판에 닿는 모양(볼록 껍질)의 변 하나를 축으로 앞이 들리려 할 때
    꼬치가 받는 뽑는 힘(굳은 판이 도는 비례 나눔)의 최댓값. 아래 변(바닥판 높이)은 아래 선반이 바닥판에 얹혀 있어 그 둘레로는 못 돌아요"""
    pts = list(Polygon(poly).convex_hull.exterior.coords)[:-1]
    if not Polygon(pts).exterior.is_ccw:
        pts = pts[::-1]
    fz = sum(F[2] for _, F in loads)
    best = (fz / len(pegs) if fz > 0 else 0.0, "앞으로 곧게")
    for k in range(len(pts)):
        a = np.array([pts[k][0], pts[k][1], 0.0])
        b = np.array([pts[(k + 1) % len(pts)][0], pts[(k + 1) % len(pts)][1], 0.0])
        if abs(a[1] - K.BASE_TOP) < 1e-6 and abs(b[1] - K.BASE_TOP) < 1e-6:
            continue
        e = (b - a) / np.linalg.norm(b - a)
        nrm = np.array([-e[1], e[0]])
        mo = sum(float(np.dot(e, np.cross(np.array(P, float) - a, np.array(F, float)))) for P, F in loads)
        if mo <= 0:
            continue
        ds = [max(float(np.dot(np.array(h) - a[:2], nrm)), 0.0) for h in pegs]
        den = sum(dd * dd for dd in ds)
        t = mo * max(ds) / den if den > 0 else float("inf")
        if t > best[0]:
            best = (t, f"({a[0]:.0f}, {a[1]:.0f})~({b[0]:.0f}, {b[1]:.0f}) 변")
    return best


@lru_cache(None)
def peg_worst():
    """손 10 N 을 12 방향으로(손잡이가 받는 힘은 굴대를 지나 받침틀 위·아래 구멍으로 와요 — 굴대 축 위 손 높이에 건 것과 같음) + 움직이는 부품 무게.
    날개를 붙잡고 돌릴 때의 돌림힘은 손가락이, 끝 멈춤 힘은 받침틀 안에서 서로 지워져요"""
    y_f = H_TIP - FINGER_LEN / 2
    dirs = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1), (0.707, 0.707, 0), (-0.707, 0.707, 0),
            (0.707, -0.707, 0), (-0.707, -0.707, 0), (0.707, 0, 0.707), (-0.707, 0, 0.707)]
    wt = (mass_g(drum_local(), 1.0) + mass_g(shaft_local(), 1.0) + mass_g(crosshead_local(), 1.0)) * G / 1000
    best = (0.0, None, "")
    for dv in dirs:
        loads = [((X_AX, y_f, ZC), tuple(HAND_N * np.array(dv, float))), ((X_AX, (Y_DB + Y_TS1) / 2, ZC), (0.0, -wt, 0.0))]
        t, e = peg_pull_multi(frame_back_plan(), PEG_XY, loads)
        if t > best[0]:
            best = (t, dv, e)
    return best


def _min_thick(g, hi=8.0):
    lo = 0.0
    for _ in range(12):
        mid = (lo + hi) / 2
        if K.D.thin_area(g, mid) < 0.05:
            lo = mid
        else:
            hi = mid
    return lo


def _support_area(m, skip=0.25):
    """뽑는 자세에서 아래를 보는 가파른 면(45도보다 눕은) 넓이(제곱 mm) — 바닥 첫 층은 빼요"""
    tm = K.to_mesh(m)
    nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
    return float(ar[(nz < -0.72) & (zc > skip)].sum())


def _texts():
    return [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"]


def tilt_head():
    """십자머리가 굴대 위에서 기울 수 있는 각(도): 소매 구멍과 굴대 둥근 곳의 틈 ÷ 소매 길이"""
    return math.degrees(math.atan(2 * (BORE_R - SH_D2 / 2) / Z_TOP))


@lru_cache(None)
def lever_fan_gap(step=5):
    """레버 갈래와 날개 둘 사이 틈(갈래 밑 돋을은 턱에 얹혀 닿아 있으니 빼요): 뒤처짐 0·가운데·끝 멈춤, step 도마다, 십자머리가 앞뒤·좌우로 끝까지 기운 자세(소매 가운데 둘레)까지"""
    gs = []
    t = tilt_head()
    zc_mid = Z_TOP / 2
    for de in (0.0, D_STOP() / 2, D_STOP() - 0.2):
        lift = lift_of(de)
        lv = lever_solid(lever_angle(lift + 0.03))
        for tx, tz in ((0, 0), (t, 0), (-t, 0), (0, t), (0, -t)):
            ch = (_fan(1) + _fan(-1)).translate((0, 0, -zc_mid)).rotate((tx, tz, 0)).translate((0, 0, zc_mid))
            for a in range(0, 360, step):
                gs.append(gap(to_asm(ch, Y_C0 + lift, a), lv, 10.0))
    return min(gs), max(gs)


def check():
    rows = []
    w, fp, wl, cx = weights()
    ds = D_STOP()
    # 1 자리
    rows.append(K.row(f"꼬치 자리가 모두 뒤판 구멍 위: 받침틀 걸이 꼬치 {PEG_HOLES[0]}·{PEG_HOLES[1]}, 레버 받침 꼬치 {PIV_HOLE}. 세로축은 받침틀 아래·위 선반 구멍에 서는 출력 굴대라 뒤판 구멍이 필요 없음",
                      all(K.name_of(*p) == h for p, h in zip(PEG_XY, PEG_HOLES)) and K.name_of(XP, YP) == PIV_HOLE and abs(X_AX) < 1e-9,
                      f"세로축 x {X_AX:g}(K 세로줄), 뒤판 앞 {ZC:g}(모델 {M_ZC:.2f}), 레버 받침 ({XP:g}, {YP:g})(모델 ({M_LEVER_L:g}, {M_YP:.1f}))"))
    # 2 공기 저항으로는 안 됨 → 손가락 모형
    t0 = hold_torque(0.0, min(MU_LIST))
    t60 = hold_torque(ds, max(MU_LIST))
    dr = drag_torque(3.0)
    f_hold = t60 / R_FING
    rows.append(K.row("공기 저항 따지기: 손으로 1초에 3바퀴 돌려도 날개 공기 저항 돌림힘이 롤러를 비탈에 올리기 시작하는 돌림힘(마찰 0.3, 가장 쉬운 때)보다 작아 공기만으로는 안 오름 — 그래서 손가락으로 날개를 살짝 붙잡는 모형. 그때 손가락 힘은 0.5 뉴턴 이하(살짝)",
                      dr < t0 and f_hold <= 0.5,
                      f"공기 저항 {dr:.5f} 뉴턴밀리미터(1초 3바퀴, 날개 끝 빠르기 초속 {2 * math.pi * 3 * FAN_OUT / 1000:.2f} m), 오르기 시작 {t0:.3f} 뉴턴밀리미터(공기의 {t0 / dr:.0f}배), "
                      f"끝 멈춤까지 붙들기 {t60:.3f} 뉴턴밀리미터(마찰 0.5) = 날개(반지름 {R_FING:g})에 손가락 {f_hold:.3f} 뉴턴(약 {f_hold / G * 1000:.1f} g 무게). 오르내리는 무게 {w:.3f} 뉴턴(가장 가볍게 뽑았을 때), 레버가 턱을 누르는 힘 {fp:.4f} 뉴턴(레버 꽉 참)"))
    # 3 올라가는 높이: 입체로 잰 값과 계산, 모델
    rep, ok = [], True
    for d in (0, 15, 30, 45, round(ds, 1)):
        a, s_ = lift_of(d), solid_lift(d)
        ok &= abs(a - s_) <= 0.06
        rep.append(f"{d:g}도 {s_:.2f}(계산 {a:.2f}, 모델 비 {model_lift(d) / M_RAT * RC:.2f})")
    rows.append(K.row("올라가는 높이: 롤러 입체를 경사면 통 입체에 얹어 잰 값이 포락선 계산과 0.06 mm 안. 경사면은 원본 비(높낮이 = 롤러 자리의 0.49배, 높이가 각의 사인 제곱, 한 바퀴에 오르막 둘)",
                      ok and abs(H / RC - M_H / M_RAT) < 1e-9, ", ".join(rep) + f" mm(모델 비 = 모델 높이를 롤러 자리 비로 늘린 값, 롤러가 커서 조금 빨리 올라요)"))
    # 4 끝 멈춤
    st_l = solid_stop()
    d_stop = next((d / 20 for d in range(0, 1801) if lift_of(d / 20) >= st_l), 90.0)
    rows.append(K.row("끝 멈춤: 십자머리 꼭대기가 위 선반 움푹한 곳 천장에 닿는 높이가 모델이 60도(가장 빠를 때)에서 오르는 높이와 같은 비(롤러 자리에 견줘) — 롤러가 경사면 꼭대기를 못 넘음. 쉴 때도 꼭대기는 움푹한 곳 속(손가락이 못 들어가요)",
                      abs(st_l - LS()) < 0.15 and st_l < H - 0.5 and TUBE_EXTRA > 0,
                      f"닿는 높이 입체로 {st_l:.2f} mm(뒤처짐 {d_stop:.1f}도), 모델 60도 높이 {model_lift(M_DMAX):.2f} mm 를 롤러 자리 비({RC:g} 나누기 {M_RAT:.2f})로 {LS():.2f} mm, "
                      f"경사면 꼭대기 {H:.2f}, 쉴 때 꼭대기가 움푹한 곳에 {TUBE_EXTRA:g} mm 들어가 있음"))
    # 5 레버
    a0, a1 = solid_lever(0.0), solid_lever(st_l)
    a0c, a1c = lever_angle(0.0), lever_angle(st_l)
    tip = (XP - X_AX) * (math.sin(a0 * DEG) - math.sin(a1 * DEG))
    tail = LV_TAIL * (math.sin(a0 * DEG) - math.sin(a1 * DEG))
    m_ang = math.degrees(math.asin(model_lift(M_DMAX) / 2 / M_LEVER_L))
    rows.append(K.row("레버 움직임: 레버 입체를 턱에 얹어 잰 각이 계산과 0.1도 안, 쉴 때 왼끝이 내려가고 끝 멈춤에서 올라감. 모델(한쪽 3.94도)보다 조금 큰 까닭은 받침 꼬치 구멍 자리(받침에서 세로축까지 40 mm — 모델을 롤러 자리 비로 늘리면 42.4)와 갈래 밑 돋을 반지름",
                      abs(a0 - a0c) < 0.1 and abs(a1 - a1c) < 0.1 and 3.0 <= a0 <= 5.0 and -5.0 <= a1 <= -3.0,
                      f"쉴 때 {a0:+.2f}도(계산 {a0c:+.2f}), 끝 멈춤 {a1:+.2f}도(계산 {a1c:+.2f}), 모델 식으로 {m_ang:.2f}도, 갈래 끝 {tip:.1f} mm·꼬리 끝 {tail:.1f} mm 움직임(모델 레버 비 {M_LEVER_L:g} 대 {M_TAIL:g})"))
    # 6 겹침
    worst, where, npair = overlap_scan(range(0, 360, 30), (0.0, 20.0, 40.0, ds - 0.2))
    rows.append(K.row("부품끼리 겹침 0.01 세제곱 mm 이하(굴대 12각, 뒤처짐 0·20·40도와 끝 멈춤, 움직이는 부품 쌍과 고정 부품 모두, 롤러·레버는 닿은 자리에서 0.02~0.03 mm 띄워 잼)",
                      worst <= 0.01, f"가장 큰 겹침 {worst:.4f}({where}), {npair}쌍"))
    lo_l, hi_l = lever_fan_gap()
    rows.append(K.row(f"레버 갈래와 날개 윗변 사이 틈: 5도마다, 십자머리가 굴대 위에서 끝까지({tilt_head():.2f}도) 앞뒤·좌우로 기운 자세까지 닿지 않고 2 mm 아래(손가락이 못 들어가요)",
                      0.1 <= lo_l and hi_l < 2.0, f"{lo_l:.2f} ~ {hi_l:.2f} mm"))
    # 7 무게로 돌아옴
    stall = [(dd / 2, stall_mu(dd / 2)) for dd in range(1, int(ds * 2) + 1) if lift_of(dd / 2) >= RET_TOL]
    stall.append((ds, stall_mu(ds)))
    d_w, smin = min(stall, key=lambda p_: p_[1])
    rd = {mu: rest_delta(mu) for mu in MU_LIST + (MU_LOCK,)}
    fol = {mu: fp * (XP - X_AX) / (mu * wl * K.TURN_D / 2) for mu in MU_LIST + (MU_LOCK,)}
    rows.append(K.row(f"원본처럼 손가락을 놓으면 제 무게로 내려옴: 높이 {RET_TOL:g} mm 이상인 모든 자리(끝 멈춤까지)에서 내려오다 멈추기 시작하는 마찰 계수가 {MU_LOCK:g} 의 1.1배 이상"
                      "(오르내리는 부품은 가장 가볍게 — 벽 두 겹과 속 15 퍼센트, 마찰을 만드는 레버는 꽉 찬 무게로. 롤러는 구르니 꼬치 마찰이 구멍 반지름 나누기 롤러 반지름 배). "
                      f"레버도 제 무게로 따라 내려옴: 무게 돌림힘이 받침 꼬치 마찰의 마찰 0.5 에서 5배, {MU_LOCK:g} 에서 1.1배 이상. 경사면 맨 아래는 평평해서 조금 남고 멈출 수 있어요(학생 글에 적음)",
                      smin >= MU_LOCK * 1.1 and fol[0.5] >= 5.0 and fol[MU_LOCK] >= 1.1,
                      f"멈추기 시작하는 마찰 계수 가장 작은 곳 {smin:.3f}(뒤처짐 {d_w:.1f}도, 기준 {MU_LOCK * 1.1:.3f}), 끝 멈춤에서 {stall_mu(ds):.3f}(비탈 기울기 {slope_tan(ds):.2f}, 롤러 팔 비 {K_ROLL:.2f}). "
                      + "놓았을 때 멈추는 자리: " + ", ".join(f"마찰 {mu:g} 에서 {rd[mu]:.1f}도(높이 {lift_of(rd[mu]):.2f} mm)" for mu in rd)
                      + f". 레버: 꽉 찬 무게 {wl:.3f} 뉴턴, 무게중심이 받침에서 {XP - cx:.1f} mm(꼬리 추), 턱을 누르는 힘 {fp:.4f} 뉴턴, 따라 내려오는 여유 "
                      + ", ".join(f"마찰 {mu:g} 에서 {v:.1f}배" for mu, v in fol.items())))
    # 8 소매 잠김
    lr = lock_mu(False)
    ls_ = lock_mu(True)
    lt_ = lock_mu(False, FAN_OUT - 8.0)
    rows.append(K.row(f"날개를 붙잡고 손잡이를 돌릴 때 십자머리가 오름(소매가 굴대에 안 끼임): 모든 닿는 곳 같은 마찰(롤러 굴림·롤러 꼬치, 소매 옆 힘은 손가락 힘만큼 — 그 마찰을 모두 위아래로, 소매가 앞으로 끄는 몫은 빼 불리하게), "
                      f"뒤처짐 양쪽(앞으로·거꾸로) 0.5도마다 끝 멈춤까지, 손가락이 날개 반지름 {R_FING:g} 을 잡을 때 잠기기 시작하는 마찰 계수가 {MU_LOCK:g} 의 1.1배 이상",
                      lr[0] >= MU_LOCK * 1.1,
                      f"잠기기 시작 {lr[0]:.3f}(뒤처짐 {lr[1]:+.1f}도, 기울기 {lr[2]:.2f}). 참고: 롤러가 구르지 않고 미끄러지면 {ls_[0]:.2f}(마찰 0.5 보다는 큼), "
                      f"손가락이 날개 안쪽(반지름 {FAN_OUT - 8.0:g})을 잡으면 {lt_[0]:.2f} — 학생 글에 날개 바깥 둥근 끝을 잡으라고 적음"))
    # 9 기울어 놀음
    tilt_ch = tilt_head()
    tilt_rl = math.degrees(math.atan((K.TURN_D - K.SKEWER_D) / RW)) / 2
    face_shift = RR * math.sin(tilt_rl * DEG)
    lv_tilt = math.degrees(math.atan((LV_Z0 + 0.3) / (XP - LV_X0)))
    sway = (XP - X_AX) * math.tan(lv_tilt * DEG)
    rows.append(K.row("기울어 놀음: 십자머리가 굴대 위에서, 롤러가 꼬치 위에서, 레버가 받침 꼬치 위에서 기울어도 닿거나 빠지지 않음(롤러 옆면 밀림 < 옆 틈, 레버 갈래 흔들림 < 목과의 틈)",
                      face_shift < RG and sway < FORK_IN - SL_R and tilt_ch < 1.0,
                      f"십자머리 {tilt_ch:.2f}도(날개 끝 {FAN_OUT * math.tan(tilt_ch * DEG):.2f} mm), 롤러 {tilt_rl:.1f}도(옆면 {face_shift:.2f} mm, 틈 {RG:g}), "
                      f"레버는 뒤판·고리에 막혀 {lv_tilt:.1f}도(갈래 {sway:.2f} mm, 틈 {FORK_IN - SL_R:.1f})"))
    # 10 손잡이와 손가락
    st = statics()
    hg, hb, hw = 9e9, 9e9, ""
    zmax = 0.0
    for th in range(0, 360, 10):
        hx, hz = HR * math.cos(th * DEG), ZC - HR * math.sin(th * DEG)
        finger = mf.Manifold.cylinder(FINGER_LEN, FINGER_D / 2, FINGER_D / 2, 48).rotate((-90, 0, 0)).translate((hx, H_TIP - FINGER_LEN, hz))
        zmax = max(zmax, hz + K.SKEWER_D / 2)
        d = pose(th, 0.0)
        others = dict(st)
        others.update({k: v for k, v in d.items() if k not in ("손잡이 꼬치", "굴대·손잡이 팔")})
        for nm, o in others.items():
            g_ = gap(finger, o, 30.0)
            if g_ < hg:
                hg, hw = g_, nm
        hb = min(hb, gap(finger, st["뒤판"], 30.0))
    rows.append(K.row("손잡이: 축에서 18 mm 이상, 구멍 깊이 8 mm(막힌 끝 2 mm), 꼬치 끝(위에서 도는 꼬치의 가장 앞)은 뒤판 앞 60 mm 이내, 손가락(지름 16 mm 원기둥이 꼬치 위끝 15 mm 를 감쌈)이 한 바퀴 내내(10도마다) 뒤판·받침틀·다른 부품에서 12 mm 의 1.1배 이상",
                      HR >= 18.0 and H_DEPTH >= 8.0 and HA_T - H_DEPTH >= 2.0 and zmax <= 60.0 and hg >= PINCH - 1e-6,
                      f"구멍 축에서 {HR:g}, 깊이 {H_DEPTH:g}(막힌 끝 {HA_T - H_DEPTH:g}), 꼬치 가장 앞 {zmax:.1f}, 손가락 원기둥과 가장 가까운 것 {hw} {hg:.2f} mm(뒤판 {hb:.2f}), 꼬치 위끝 높이 {H_TIP:.0f}(뒤판 위끝 {K.BOARD_Y[1]:g}). "
                      f"세로축 자리 {ZC:g} 는 손가락 자리(뒤판에서 {PINCH:g})와 꼬치 끝 60 mm 사이에 딱 맞춘 값"))
    # 11 날개·닫히는 틈(손가락 끼임)
    ps = pinch_scan()
    srows, up, f_f = stresses()
    T_h = HAND_N * HR
    bad, rep = [], []
    for nm, (lo_, hi_, r_c, dv) in ps.items():
        if lo_ < 40.0 - 1e-6:
            rep.append(f"{nm} {lo_:.1f}~{hi_:.1f}" + (f"(반지름 {r_c:g} 바깥, 미는 힘 {T_h / r_c:.0f} 뉴턴)" if r_c else ""))
        closes = hi_ >= FINGER_D and lo_ < FINGER_D
        if lo_ < 0.05 or (closes and (lo_ < PINCH - 1e-6 or r_c <= 0 or T_h / r_c > PINCH_LIM / 1.1)):
            bad.append(nm)
    fan_top_gap = Y_TSB - (Y_C0 + LS() + FAN_TOP)
    zfan = max(to_asm(head_group(Y_C0), a).bounding_box()[5] for a in range(0, 360, 5))
    rows.append(K.row(f"손가락이 끼는 틈: 돌아가는 십자머리(날개·볼·롤러·꼬치)와 고정 부품 사이 틈(쉴 때·끝 멈춤, 15도마다)이 손가락(16 mm)이 들어갈 만큼 열렸다가 닫히는 곳은 "
                      f"가장 좁을 때도 12 의 1.1배 이상(손가락이 4분의 1 넘게 안 눌림)이고 미는 힘(손 돌림힘 나누기 그 자리 반지름)이 {PINCH_LIM:g} 뉴턴의 1.1분의 1 아래. "
                      f"날개 윗변과 위 선반 밑(위아래로 닫힘)은 끝 멈춤에서도 16 mm 넘게. 도는 부품의 가장 앞은 바닥판 앞끝(63) 안",
                      not bad and fan_top_gap > FINGER_D and zfan < 63.0,
                      "가장 가까운·먼 거리: " + ", ".join(rep) + f". 날개 윗변과 위 선반 밑 끝 멈춤에서 {fan_top_gap:.1f} mm, 끝 멈춤을 미는 힘 {up:.1f} 뉴턴. 도는 부품 가장 앞 뒤판에서 {zfan:.1f} mm"
                      + (f". 끼는 곳: {bad}" if bad else "")))
    # 12 응력
    ok = all(v < (10.0 if across else 15.0) / 1.1 for _, v, across in srows)
    rows.append(K.row("손 10 뉴턴으로 억지로(날개를 꽉 쥐고 끝 멈춤에서 앞으로·거꾸로) 돌릴 때 힘이 지나가는 길의 응력(제곱밀리미터당 뉴턴): 층을 가로지르는 곳 10, 층을 따라가는 곳 15 를 각각 1.1 로 나눈 값 아래. 비틀림은 단면을 격자로 풀어 잼",
                      ok, ", ".join(f"{n} {v:.1f}" for n, v, _ in srows) + f". 끝 멈춤을 미는 힘 {up:.1f} 뉴턴은 받침틀 안에서 돌고, 날개를 쥔 손가락에 {f_f:.1f} 뉴턴"))
    pw = peg_worst()
    rows.append(K.row(f"받침틀 걸이 꼬치가 안 뽑힘(n134 방식): 손 10 뉴턴 12 방향을 굴대 축 위 손 높이에 걸고, 뒤판에 닿는 모양의 어느 변으로 들려도 꼬치 하나가 받는 뽑는 힘이 {PEG_PULL:g} 뉴턴의 1.1분의 1 아래",
                      pw[0] < PEG_PULL / 1.1, f"가장 큰 {pw[0]:.1f} 뉴턴(손 방향 {pw[1]}, {pw[2]}). 걸이 꼬치 둘은 좌우로 {PEG_XY[1][0] - PEG_XY[0][0]:g} mm, 위아래로 {PEG_XY[1][1] - PEG_XY[0][1]:g} mm 벌림"))
    # 13 살 두께
    walls = {
        "통 테": RIM_OUT - RIM_IN, "통 허브": BOSS_R - HEX_SOCK / math.sqrt(3),
        "십자머리 소매": SL_R - BORE_R, "팔 구멍 둘레": ARM_HW - K.FIT_D / 2,
        "팔 구멍 바닥": ARM_END - HOLE_DEPTH - BORE_R, "볼": CHEEK_T, "날개": FAN_T,
        "롤러": RR - K.TURN_D / 2, "손잡이 구멍 둘레": HBOSS_R - K.FIT_D / 2,
        "받침틀 움푹한 곳 둘레": min(FR_HW, (FR_HW + SHELF_FRONT - ZC - (FR_HW - SH_CH)) / math.sqrt(2), SHELF_FRONT - ZC) - TUBE_R,
        "레버 받침 구멍(눈물 끝)": LV_HW - LV_CAP(K.TURN_D / 2), "레버 갈래": FORK_OUT - FORK_IN, "레버 판": LV_Z1 - LV_Z0,
        "받침틀 판": COL_Z, "받침틀 걸이 구멍": PBOSS_R - K.FIT_D / 2, "굴대 평평한 면 쪽 아래 끝": FLAT_C,
    }
    rows.append(K.row("살 두께 2 mm 이상", min(walls.values()) >= K.MIN_WALL - 1e-6, ", ".join(f"{k} {v:.1f}" for k, v in walls.items())))
    # 14 출력
    rep, ok = [], True
    for p_ in PARTS:
        a = _support_area(p_["make"]())
        ok &= a < 40.0
        rep.append(f"{p_['file'][4:-4]} {a:.0f}")
    rows.append(K.row("서포트 없이 뽑힘(뽑는 자세에서 아래를 보는 45도보다 눕은 면이 40 제곱 mm 아래 — 눕힌 구멍은 위가 뾰족한 눈물 꼴, 굴대는 한쪽을 평평하게 깎아 눕혀 뽑음)", ok, "넓이(제곱 mm): " + ", ".join(rep)))
    wt = {p_["file"][4:-4]: _watertight(p_["make"]()) for p_ in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()), ", ".join(f"{k} {'예' if v else '아니오'}" for k, v in wt.items())))
    sz = []
    for p_ in PARTS:
        b = p_["make"]().bounding_box()
        sz.append((p_["file"][4:-4], max(b[3] - b[0], b[4] - b[1], b[5] - b[2]), b[2]))
    rows.append(K.row("부품이 256 mm 출력판 안, 바닥 z = 0", all(s_ <= K.BED - 6 and abs(z_) < 1e-6 for _, s_, z_ in sz), ", ".join(f"{n_} {s_:.0f}" for n_, s_, _ in sz) + " mm"))
    # 15 꼬치
    sk_rep = [f"걸이 꼬치 뒤판 앞 {PEG - SK_BACK:g}(판 앞면보다 {max(PBOSS_T, COL_Z2) - (PEG - SK_BACK):g} 안)", f"레버 꼬치 뒤판 앞 {PIV_SK - SK_BACK:g}(고리 앞으로 {PIV_SK - SK_BACK - LV_Z1 - 0.3 - RING_T:.1f})",
              f"롤러 꼬치 물림 팔 {HOLE_DEPTH:.1f} + 볼 {CHEEK_T:g}", f"손잡이 꼬치 물림 {H_DEPTH:g}"]
    ok = PEG - SK_BACK <= 40 and PIV_SK - SK_BACK <= 40 and PIV_SK - SK_BACK - LV_Z1 - 0.3 - RING_T >= 4.0 and HOLE_DEPTH + CHEEK_T >= 8.0 \
        and PEG - SK_BACK <= max(PBOSS_T, COL_Z2) and all(s_["len"] >= 15 and s_["len"] % 5 == 0 for s_ in SKEWERS)
    rows.append(K.row("꼬치: 뒤판 앞 외팔 40 mm 이하, 고리 앞으로 4 mm 이상, 물림 8 mm 이상, 길이 15 mm 이상 5 mm 단위", ok, ", ".join(sk_rep)))
    # 16 조립 길
    ap = assembly_path()
    rows.append(K.row("조립 순서가 실제로 됨(입체를 단계 순서대로 옮겨 그때 있는 부품과 겹침 0.01 세제곱 mm 이하): " + ", ".join(ap),
                      all(v[0] <= 0.01 for v in ap.values()), ", ".join(f"{k} {v[0]:.3f}" for k, v in ap.items())
                      + f". 십자머리를 통 뒤에 얹으면 꼭대기({Y_C0 + Z_TOP:.1f})가 위 선반 밑({Y_TSB:.1f})보다 높아 못 들어가서 십자머리를 먼저 넣어요"))
    # 17 학생 글
    texts = _texts()
    badc = [t_ for t_ in ("→", "↔", "×", "÷", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "MPa", "뉴턴") if any(t_ in x for x in texts)]
    cut_ok = all(f"{s_['len']} mm {s_['count']}개" in GUIDE["steps"][0] for s_ in SKEWERS) and GUIDE["steps"][0].count(" mm ") == len(SKEWERS)
    warn = all(k in " ".join(texts) for k in ("세워", "멈출 수 있어요", "손가락을 넣지 않아요"))
    rows.append(K.row("학생 글: 기호·어려운 단위 없음, 꼬치 자르기 글이 꼬치 목록과 같음, 단계 5~9개, 경고(세워서 써요·조금 위에서 멈출 수 있어요·틈에 손가락을 넣지 않아요)가 있음",
                      not badc and cut_ok and 5 <= len(GUIDE["steps"]) <= 9 and warn,
                      ("기호 없음" if not badc else f"있음: {badc}") + f", 자르기 글 {'일치' if cut_ok else '다름'}, 단계 {len(GUIDE['steps'])}개, 경고 {'있음' if warn else '빠짐'}"))
    return rows


# ═════════════════ 안내 글 ═════════════════
_W = weights()
_T0 = hold_torque(0.0, 0.3)
_DR = drag_torque(3.0)
_RATIO = _T0 / _DR
_F60 = hold_torque(D_STOP(), 0.5) / R_FING
_A0, _A1 = lever_angle(0.0), lever_angle(LS())
_TIP = (XP - X_AX) * (math.sin(_A0 * DEG) - math.sin(_A1 * DEG))
_RD3, _RD5 = rest_delta(0.3), rest_delta(0.5)

_ST = [
    f"꼬치 자르기 표대로 잘라요. {PEG} mm 2개(받침틀 걸이), {PIV_SK} mm 1개(레버 받침), {STUB} mm 2개(롤러 굴대), {HANDLE_SK} mm 1개(손잡이)예요. 자른 끝은 사포로 매끈하게 다듬어요. 무대는 세워 놓고 써요(눕히면 십자머리가 무게로 내려오지 않아요).",
    f"{PEG} mm 꼬치 둘을 뒤판 {PEG_HOLES[0]}·{PEG_HOLES[1]} 구멍에 끝까지 꼭 끼워요. 받침틀(뒤판에 대는 넓은 판 아래위에 선반이 달린 부품)을 앞에서 가져가요. "
    "받침틀 판의 구멍 둘을 이 꼬치에 끼워요. 판이 뒤판에 닿고 아래 선반이 바닥판에 닿게 밀어요.",
    f"책상 위에서 롤러 둘을 십자머리에 달아요. 롤러를 팔 끝과 볼(팔 끝 바깥에 선 작은 판) 사이에 넣어요. {STUB} mm 꼬치를 볼 바깥 구멍으로 밀어요. "
    "꼬치가 롤러 구멍을 지나 팔 구멍 바닥까지 가게 꼭 넣어요. 롤러가 잘 도는지 돌려 봐요.",
    "십자머리를 앞에서 위 선반 밑으로 밀어 넣어요. 꼭대기 소매가 위 선반 밑 움푹한 곳에 들어가게 끝까지 밀어 올리고, 한 손으로 잡고 있어요. "
    "다른 손으로 경사면 통을 그 밑으로 밀어 넣어 아래 선반 위에 올려요. 비탈진 테가 위를 보게 해요. 테의 가장 낮은 곳 둘이 롤러 아래(왼쪽·오른쪽)에 오게 해요. "
    "가운데 육각 구멍이 아래 선반 구멍 위에 오게 맞춰요. 그다음 십자머리를 내려 롤러를 낮은 곳에 앉혀요.",
    "굴대를 위에서 꽂아요. 육각이 있는 끝을 아래로 해서 위 선반 구멍, 십자머리 소매, 통의 육각 구멍을 차례로 지나게 해요. 아래 선반 구멍 바닥까지 내려요. "
    "육각이 통 구멍에 맞게 살살 돌리며 넣어요. 손잡이 팔이 위 선반 위에 와요.",
    f"{PIV_SK} mm 꼬치를 뒤판 {PIV_HOLE} 구멍에 끝까지 꼭 끼워요. 밸브 레버의 받침 구멍을 앞에서 그 꼬치에 끼우고 뒤판 쪽으로 밀어요. "
    "레버 끝 갈래(두 갈래로 갈라진 끝)가 뒤로 열려 있어서 십자머리 목을 감싸며 턱 위에 얹혀요. "
    "꼬치 앞끝에 멈춤 고리(꼬치에 끼워 부품이 빠지지 않게 막는 얇은 고리)를 끼워 레버가 빠지지 않게 해요.",
    f"손잡이 팔 끝 구멍에 {HANDLE_SK} mm 꼬치를 위로 바닥까지 꽂아요({H_DEPTH:g} mm 가 들어가요). 손잡이예요.",
    "손잡이를 위에서 보아 시계 반대 방향으로 천천히 돌려요. 십자머리가 경사면에 끌려 함께 돌아요. "
    "이제 다른 손 손가락으로 날개 바깥 둥근 끝을 잡아요(공기가 날개를 붙잡는 흉내예요). 날개를 꽉 쥐지 말고 가볍게 잡아요. "
    "그러면 십자머리가 뒤처지며 롤러가 비탈을 올라가고, 레버 왼끝이 올라가요. 꼭대기가 위 선반에 닿으면 끝 멈춤이에요. 끝 멈춤에서 더 돌리지 않아요. "
    "날개를 놓아요. 그러면 십자머리가 제 무게로 내려와요. 맨 아래에서 조금(종이 한두 장 두께) 위에 멈출 수 있어요. 손잡이를 계속 돌리면 흔들려 내려와요. "
    "거꾸로 돌려도 똑같아요. 도는 날개와 받침틀·뒤판 사이 틈에는 손가락을 넣지 않아요.",
]

GUIDE = dict(
    principle="공기 날개 조속기는 증기 기관이 너무 빨리 돌지 않게 하는 장치예요(조속기는 빠르기를 고르게 맞추는 장치예요). 가운데 세로축에 둥근 경사면(통의 윗테가 한 바퀴에 두 번 오르내리는 비탈)이 단단히 붙어 있어요. "
              "그 위에 십자머리가 얹혀 있어요. 십자머리는 축에 헐겁게 끼운 소매에 팔 둘·날개 둘·공이 달린 부품이에요. 팔 끝의 마찰 롤러(구르는 작은 바퀴) 둘이 경사면의 가장 낮은 곳에 앉아 있어요. "
              "축이 돌면 경사면이 롤러를 밀어 십자머리를 끌고 돌아요. "
              "진짜 기계는 빨리 돌 때 공기가 날개를 붙잡아요. 그러면 십자머리가 축보다 늦게 따라 돌고, 롤러가 경사면을 타고 올라가 십자머리가 올라가요. "
              "십자머리 꼭대기의 목(가는 부분)에는 턱(둘레로 튀어나온 테)이 있어요. 이 턱에 밸브 레버(받침 꼬치 둘레로 기우는 막대)가 얹혀 있어요. 십자머리가 오르면 레버가 따라 기울어 증기 밸브를 조여요. "
              f"이 모형은 가벼워서 손가락이 공기 노릇을 해요. 계산해 보니 손으로 1초에 3바퀴 돌려도 날개가 받는 공기의 힘은 롤러를 올리기 시작하는 데 드는 힘의 {_RATIO:.0f}분의 1밖에 안 돼요. "
              f"그래서 손잡이를 천천히 돌리면서 다른 손 손가락으로 날개 끝을 가볍게 붙잡아요. 동전 한 개 무게(약 {_F60 / G * 1000:.0f}그램)쯤의 작은 힘이면 충분해요. "
              f"{D_STOP():.0f}도쯤 뒤처지면 십자머리가 {LS():.1f} mm 올라가 꼭대기가 위 선반에 닿고 더 못 올라가요(끝 멈춤). 이때 레버 왼끝도 {_TIP:.1f} mm 올라가요. 레버 왼끝이 십자머리의 턱에 얹혀 있어서 같이 올라가요. "
              "손가락을 놓으면 십자머리는 제 무게로 경사면을 따라 내려와 다시 낮은 곳에 앉아요. 원본도 십자머리 무게로 내려와요(원본 설명: 무겁게 만들거나 추를 얹어요). "
              "롤러가 구르기 때문에 미끄러질 때보다 마찰이 훨씬 작아서 내려올 수 있어요. "
              "다만 비탈이 끝나는 맨 아래는 거의 평평해서, 끝까지 다 내려오지 못하고 종이 한두 장 두께만큼 위에 멈출 때가 있어요. 무게로 내려오니 무대는 세워서만 써요.",
    steps=_ST,
    ask=["진짜 증기 기관에서 축이 빨라지면 날개가 받는 공기의 힘은 어떻게 될까요? 그러면 십자머리와 레버는 어떻게 움직이고, 밸브를 조이면 기관의 빠르기는 어떻게 될까요?",
         "날개를 놓았을 때 십자머리가 끝까지 내려오지 않고 조금 위에서 멈출 때가 있어요. 왜 그럴까요? 롤러 대신 미끄러지는 발이 달려 있다면 어떻게 될까요?",
         "무대를 눕히면 십자머리가 내려오지 않아요. 무엇이 십자머리를 내려오게 했을까요?"],
    simplify=[
        f"힘의 근원: 원본은 빨리 돌 때 날개가 받는 공기의 힘으로 십자머리가 뒤처져요. 출력한 날개로 1초에 3바퀴 돌리면, 공기가 날개를 막는 돌림힘(물체를 돌리려는 힘의 세기)은 {_DR:.4f} 이에요. "
        f"롤러를 올리기 시작하는 데는 {_T0:.2f} 가 들어요(마찰을 작은 0.3 으로 잡아도 그래요). 두 값은 같은 단위로 잰 거예요. 그래서 {_RATIO:.0f}배 모자라요. "
        "날개를 수십 배 넓혀도 따라잡지 못해요. 공기의 힘은 넓이에 비례하고, 빠르기를 두 번 곱한 값에도 비례하기 때문이에요. "
        "그래서 손가락으로 날개를 붙잡아 공기 노릇을 하게 했어요. 구조와 움직임(뒤처짐, 롤러가 오름, 레버가 기욺, 무게로 내려옴)은 원본과 같아요.",
        f"크기: 모델 크기 그대로면 롤러가 지름 {2 * M_RR:.1f} mm, 폭 {M_RW:.1f} mm 라서 뽑을 수도, 꼬치에 끼울 수도 없어요. 그래서 롤러를 지름 {2 * RR:g} mm, 폭 {RW:g} mm(꼬치 굴대)로 키웠어요. "
        f"롤러 자리(롤러 가운데가 축에서 떨어진 거리)도 {M_RAT:.2f} mm 에서 {RC:g} mm 로 키웠어요. "
        f"경사면 높낮이(가장 낮은 곳과 가장 높은 곳의 높이 차)는 원본 비를 지켜 {H:.2f} mm 로 했어요. 롤러 자리의 {M_H / M_RAT:.2f}배예요. "
        "경사면 높이는 각의 사인 제곱(부드럽게 올랐다 내려가는 곡선)으로 변해요. 그래서 한 바퀴에 오르막이 둘이에요. 이 모양은 원본과 같아요. "
        f"십자머리가 끝 멈춤까지 오르는 높이({LS():.1f} mm)는 이 높낮이보다 작아요. 자세한 것은 아래 끝 멈춤에서 설명해요. "
        f"롤러를 지름 {2 * RR:g} mm 로 크게 한 까닭은 롤러가 클수록 꼬치에서 생기는 마찰이 줄기 때문이에요. 그래서 십자머리가 제 무게로 잘 내려와요. "
        "비탈을 더 가파르게 하면 원본 비가 바뀌어서 안 했어요. 롤러가 크면 같은 뒤처짐에서 조금 더 빨리 올라요.",
        f"날개: 원본은 롤러 바깥(반지름 {M_FAN_IN:g} 에서 {M_FAN_OUT:g} 까지)에 팔 높이로 달렸어요. 여기서는 롤러를 키워 그 자리가 없어요. "
        f"날개 끝은 뒤판 앞 60 mm 안에 와야 해요. 세로축이 뒤판 앞 {ZC:g} mm 에 있어서, 날개 바깥 반지름을 {FAN_OUT:g} mm 로 하고 롤러 위로 올렸어요. "
        "날개 밑변은 45도로 올라가 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 바깥 끝은 둥글게 해서 손가락이 다치지 않아요. 롤러 굴대 꼬치를 받치는 볼(작은 판)이 날개 아래에 붙어 있어요.",
        f"세로축 자리: 모델은 뒤판 앞 {M_ZC:.1f} mm 지만, 여기서는 {ZC:g} mm 로 옮겼어요. 위에서 돌리는 손잡이 꼬치(축에서 {HR:g} mm)를 잡은 손가락이 뒤판에서 {PINCH} mm 떨어지게 하려는 거예요. "
        f"손가락 두께({FINGER_D:g} mm 쯤)가 4분의 1 눌려 12 mm 가 되는 틈보다 1.1배 넓게 비워 둔 거예요. "
        f"{ZC:g} mm 는 {PINCH} mm 에 손가락 반지름({FINGER_D / 2:g} mm)과 손잡이 꼬치가 축에서 떨어진 거리({HR:g} mm)를 더한 값이에요. "
        f"그래서 손잡이 꼬치 끝과 날개 끝이 뒤판 앞 60 mm 에 거의 닿아요. 높이는 레버 받침 꼬치 구멍({PIV_HOLE})에 맞춰 경사면 낮은 곳을 모델 {M_Y0:g} mm 에서 {Y_L:.0f} mm 로 내렸어요.",
        f"받침: 모델의 발 받침 컵·가운데 축받이(굴대를 받치는 부품)·레버 기둥 대신 받침틀 하나(뒤판에 대는 넓은 판 + 아래 선반 + 위 선반)로 했어요. 아래 선반은 통을 받치고 굴대 아래 끝을 잡아요. 위 선반은 굴대 위쪽을 잡아요. "
        f"받침틀을 거는 꼬치 둘은 좌우·위아래로 멀리({PEG_HOLES[0]}·{PEG_HOLES[1]}) 벌리고 판을 넓혔어요. 손잡이를 옆으로 밀거나 비틀어도 꼬치가 뽑히지 않게 하려는 거예요. "
        "날개가 지나가는 높이만 판을 얇게 해서, 날개와 손가락 하나 넘게 떨어져요. "
        "손잡이는 모델에 없어서 굴대 위끝에 손잡이 팔을 한 몸으로 달았어요. 굴대는 위 선반을 지나야 해서 통과 따로 뽑고 육각으로 물렸어요. 굴대는 눕혀 뽑으려고 한쪽을 조금 평평하게 깎았어요.",
        f"끝 멈춤: 모델은 60도까지만 뒤처지게 정해 두었어요. 모델이 60도에서 오르는 높이는 {model_lift(M_DMAX):.2f} mm 예요. 이 높이를 롤러 자리 비로 늘리면 {LS():.2f} mm 가 돼요. "
        "여기서는 십자머리가 그만큼 올라가면 꼭대기가 위 선반 밑 움푹한 곳 천장에 닿아 멈춰요. "
        f"이 높이는 경사면 높낮이({H:.2f} mm)보다 작아요. 경사면 맨 위까지 가기 전에 멈추는 거예요. "
        f"롤러가 커서 그 높이에 {D_STOP():.0f}도에서 닿아요. 그래서 롤러가 경사면 꼭대기를 넘지 않아요. "
        "끝 멈춤에서 손잡이를 세게 돌리면 그 힘이 날개를 쥔 손가락으로 가요. 그래서 끝 멈춤에서 더 돌리지 않아요.",
        f"목 고리와 레버: 원본은 돌지 않는 목 고리(십자머리 목에 끼우는 고리)의 핀이 레버 끝 긴 구멍에 들어요. 여기서는 레버 끝 갈래가 목을 감싸요. 갈래 밑 작은 돋을이 턱 위에 얹혀요(레버 무게로 눌려 있어요). "
        "고리를 목에 끼우려면 위쪽을 넘어야 해서 바꿨어요. "
        f"레버 받침은 모델의 기둥 대신 뒤판 꼬치({PIV_HOLE})예요. 받침과 갈래 사이는 {XP - X_AX:g} mm 예요(모델은 {M_LEVER_L:g} mm 인데, 롤러 자리 비로 늘리면 더 길어요). 꼬리는 {LV_TAIL:.1f} mm 예요(같은 비). "
        f"레버는 모델(한쪽으로 3.9도씩)보다 조금 더 기울어요. 쉴 때 {_A0:+.1f}도, 끝 멈춤에서 {_A1:+.1f}도예요(기울어진 방향이 반대로 바뀌어요). "
        "받침 꼬치 구멍 자리가 정해져 있어서 원본 치수를 먼저 지켰어요. 레버 날개 쪽 끝은 날개 윗변과 2 mm 안쪽으로 붙어 손가락이 못 들어가요.",
        "공(추, 무게를 주는 부품): 원본의 둥근 공은 아래 반쪽이 서포트 없이 안 뽑혀서 아래를 45도 원뿔로 바꿨어요. 원본은 무겁게 해서 빠르기를 정해요. 이 모형은 손가락으로 붙잡아서 무게가 크게 중요하지 않아요.",
    ],
    note="받침틀은 판 뒷면을 바닥에 놓고 뽑아요. 경사면 통은 바닥을 아래로 놓고 뽑아요. 굴대는 평평한 면을 바닥에 놓고 눕혀서 뽑아요. "
         "십자머리는 팔 밑면을 바닥에 놓고 뽑아요. 롤러는 눕혀서 뽑아요. 레버는 갈래 판을 바닥에 놓고(뒤집어) 뽑아요. 모두 서포트 없이 뽑혀요. "
         "롤러 굴대 꼬치는 볼과 팔 구멍에 꼭 끼고, 롤러는 그 둘레를 잘 돌아야 해요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요. "
         "무대는 세워서만 써요. 날개를 붙잡을 때는 손잡이를 천천히 돌려요. 날개를 꽉 쥐지 말고 바깥 둥근 끝을 잡아요. 끝 멈춤에서 더 돌리지 않아요. 도는 날개와 받침틀 사이에는 손가락을 넣지 않아요.",
)


# ═════════════════ 그림 ═════════════════
C_FR = ("#d3f0da", "#15803d")
C_DR = ("#cfe5ff", "#1d4ed8")
C_SH = ("#e9d5ff", "#7e22ce")
C_RL = ("#fde68a", "#a16207")
C_LV = ("#ccfbf1", "#0f766e")
C_SK = ("#d9b47a", "#6b4f2a")
C_RING = ("#dbe3ec", "#64748b")
FIG_T, FIG_D = 0.0, 0.0                     # 그림 자세: 굴대 0도, 뒤처짐 0도(팔이 좌우로 — 판화와 같은 방향)


def front(m):
    """앞에서 본 그림자(x, y)"""
    return K.D.man_project(m)


def side_cut(m):
    """가운데(x = 0)를 세로로 자른 단면(가로 = 뒤판에서 앞으로 z, 세로 = y)"""
    r = m.transform(np.array([[0, 0, 1.0, 0], [0, 1.0, 0, 0], [-1.0, 0, 0, 0]]))
    return K.D.man_slice(r, 0.0)


def _parts_at(theta, delta):
    d = pose(theta, delta)
    st = statics()
    return d, st


def _polys(g):
    return list(g.geoms) if hasattr(g, "geoms") else [g]


def draw():
    out = []
    f = K.Fig(1000, 1060)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 세로축 가운데를 세로로 자른 모습(오른쪽)", "h", "start", px=True)
    d, st = _parts_at(FIG_T, 30.0)
    sc = 3.4
    oy = 92 + 158 * sc
    f.at(330, oy, sc)
    f.board(cols=("H", "R"), rows=(1, 14))
    for (x, y), h in zip(PEG_XY, PEG_HOLES):
        f.skewer_end(x, y, name=h, dy=-9.0)
    f.skewer_end(XP, YP, name=PIV_HOLE, dy=-9.0)
    f.path(front(st["받침틀"]), C_FR[0], C_FR[1], 1.0, 0.75)
    f.path(front(d["레버"]), C_LV[0], C_LV[1], 1.0, 0.9)
    f.path(front(st["레버 고리"]), C_RING[0], C_RING[1], 1.0)
    f.path(front(d["경사면 통"]), C_DR[0], C_DR[1], 1.0, 0.95)
    f.path(front(d["굴대·손잡이 팔"]), C_SH[0], C_SH[1], 1.0, 0.95)
    f.printed(front(d["십자머리"]), 0.95)
    for s in ("오른", "왼"):
        f.path(front(d[f"{s} 롤러"]), C_RL[0], C_RL[1], 1.0, 0.95)
    f.path(front(d["손잡이 꼬치"]), C_SK[0], C_SK[1], 1.0)
    yc = Y_C0 + lift_of(30.0)
    f.arc_arrow(X_AX, Y_TS1 + 30, 22.0, 200, 340)
    f.label(-FAN_OUT + 3, yc + FAN_TOP - 4, -46, yc + FAN_TOP + 8, "날개(손가락으로 살짝)", "end")
    f.label(-RC, Y_L + 2, -46, Y_L - 8, "마찰 롤러", "end")
    f.label(-RIM_OUT + 1, Y_DB + 6, -46, Y_DB - 2, "둥근 경사면 통", "end")
    f.label(PL_X0 - 2, Y_TSB - 3, 46, Y_TSB + 10, "받침틀 판", "start")
    f.label(0.0, yc + Z_G + 8, -46, yc + Z_G + 24, "십자머리 목·턱", "end")
    f.label(XP + LV_TAIL, YP, 50, YP + 18, "밸브 레버", "start")
    f.label(HR, H_TIP - 6, 40, H_TIP + 2, "손잡이 꼬치", "start")
    f.label(-FR_HW, Y_TS1 - 3, -46, Y_TS1 + 12, "위 선반(끝 멈춤)", "end")
    # 단면
    s2 = 3.4
    ox = 660
    f.at(ox, oy, s2)
    f.text(ox - 40, 52, "세로축 가운데를 자른 모습(뒤처짐 30도)", "t", "start", px=True)
    f.path(box(-K.BOARD_T, K.BASE_TOP, 0.0, 150.0), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0.0, 75.0, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    for g_ in _polys(side_cut(st["받침틀"])):
        f.path(g_, C_FR[0], C_FR[1], 1.0, 0.95)
    for g_ in _polys(side_cut(d["경사면 통"])):
        f.path(g_, C_DR[0], C_DR[1], 1.0, 0.95)
    for g_ in _polys(side_cut(d["굴대·손잡이 팔"])):
        f.path(g_, C_SH[0], C_SH[1], 1.0, 0.95)
    for g_ in _polys(side_cut(d["십자머리"])):
        f.printed(g_, 0.95)
    for g_ in _polys(side_cut(d["레버"])):
        f.path(g_, C_LV[0], C_LV[1], 1.0, 0.95)
    f.label(ZC, Y_TS1 - 2, 62, Y_TS1 + 8, "위 선반", "start", "s")
    f.label(ZC + SL_R, Y_TS - 3, 62, Y_TS - 6, "끝 멈춤 천장", "start", "s")
    f.label(ZC + FL_R, yc + Z_G - 1, 62, yc + Z_G - 14, "턱과 레버 갈래", "start", "s")
    f.label(ZC + 6, yc + 16, 62, yc + 6, "소매·공", "start", "s")
    f.label(ZC + RIM_OUT - 1, Y_L + 2, 62, Y_L - 12, "경사면 통", "start", "s")
    f.label(ZC + 2, Y_DB - 3, 62, K.BASE_TOP + 3, "아래 선반", "start", "s")
    f.label(-3.0, 130, 8, 140, "뒤판", "start", "s")
    # 올라가는 높이 곡선
    gx, gy, gw, gh = 560, oy + 40, 380, 150
    f.raw(f'<rect x="{gx}" y="{gy}" width="{gw}" height="{gh}" fill="#ffffff" stroke="#94a3b8"/>')
    f.text(gx, gy - 8, "뒤처진 각(가로 0~90도)과 올라간 높이(세로 0~8 mm)", "s", "start", px=True)
    pts = [(gx + gw * dd / 90.0, gy + gh - gh * lift_of(dd) / 8.0) for dd in range(0, 91, 3)]
    f.raw('<polyline fill="none" stroke="#1d4ed8" stroke-width="2.2" points="' + " ".join(f"{x:.1f},{y:.1f}" for x, y in pts) + '"/>')
    pm = [(gx + gw * dd / 90.0, gy + gh - gh * model_lift(dd) / M_RAT * RC / 8.0) for dd in range(0, 91, 3)]
    f.raw('<polyline fill="none" stroke="#d97706" stroke-width="1.4" stroke-dasharray="5 3" points="' + " ".join(f"{x:.1f},{y:.1f}" for x, y in pm) + '"/>')
    xs = gx + gw * D_STOP() / 90.0
    f.raw(f'<line x1="{xs:.1f}" y1="{gy}" x2="{xs:.1f}" y2="{gy + gh}" stroke="#dc2626" stroke-dasharray="3 3"/>')
    f.text(xs - 4, gy + 14, f"끝 멈춤 {D_STOP():.0f}도", "s", "end", px=True)
    y_note = gy + gh + 40
    K.notes(f, y_note, [
        "주황 빗금 = 십자머리(소매·팔·볼·날개·공·턱, 한 몸), 노랑 = 마찰 롤러, 파랑 = 둥근 경사면 통, 보라 = 굴대와 손잡이 팔, 초록 = 받침틀, 청록 = 밸브 레버, 갈색 = 꼬치.",
        f"갈색 동그라미 = 뒤판에 꽂는 꼬치(파란 글자 = 구멍): 받침틀 걸이 {PEG_HOLES[0]}·{PEG_HOLES[1]}({PEG} mm), 레버 받침 {PIV_HOLE}({PIV_SK} mm). 세로축은 받침틀 선반 구멍에 서는 출력 굴대예요.",
        f"곡선: 굵은 파랑 = 만든 경사면에서 롤러가 오르는 높이, 점선 주황 = 모델(롤러 자리 비로 늘림). {D_STOP():.0f}도에서 {LS():.2f} mm(모델 60도 높이와 같은 비) 올라 위 선반에 닿아요. 레버 왼끝은 {_TIP:.1f} mm 움직여요.",
        f"공기 저항은 1초에 3바퀴에도 오르기 시작하는 힘의 {_RATIO:.0f}분의 1 — 손가락으로 날개 끝을 살짝(약 {_F60 / G * 1000:.0f} g 무게) 붙잡아 공기 노릇을 해요. 놓으면 제 무게로 내려와요(무대는 세워서만).",
    ], x=20)
    f.h = y_note + 4 * 18 + 20
    out.append(f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림"))
    out.append(draw_parts())
    out.append(draw_steps())
    return out


def draw_parts() -> str:
    """Render the printable-parts sheet and bamboo-skewer cutting table.

    Builds a 980 px wide SVG figure containing six 310x330 px cells
    (3-column grid starting at y=50). Each cell shows one printed part
    (top view for frame/roller/lever, side view for drum/shaft/crosshead),
    scaled and centred, with its bounding size underneath. Below the grid
    the skewer cutting table and the stopper-ring note are written.

    Returns:
        str: Filename returned by f.save() for the written SVG.

    Raises:
        KeyError: If PARTS/SKEWERS entries are missing required keys.
        RuntimeError: If the underlying figure backend fails while drawing
            or saving.
    """

    def side(m):
        """Project the side view of a solid lying on z=0."""
        return K.D.man_project(m.rotate((-90, 0, 0)))

    print_funcs = (frame_print, drum_print, shaft_print,
                   crosshead_print, roller_print, lever_print)
    # drum, shaft and crosshead are shown from the side; the rest from top
    use_side = (False, True, True, True, False, False)

    total = sum(p['count'] for p in PARTS)
    f = K.Fig(980, 760)
    f.text(
        20, 28,
        f'{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(모두 {total}개)와 꼬치 자르기 표',
        'h', 'start', px=True)

    for i in range(min(6, len(PARTS))):
        part = PARTS[i]
        cx = 20 + (i % 3) * 310
        cy = 50 + (i // 3) * 330
        num = chr(0x2460 + i)
        f.text(cx, cy + 18, f'{num} {part["label"].split("(")[0]} {part["count"]}개',
               't', 'start', px=True)

        solid = print_funcs[i]()
        poly = side(solid) if use_side[i] else K.D.man_plan(solid)
        minx, miny, maxx, maxy = poly.bounds
        ext = max(maxx - minx, maxy - miny)
        # Cap scale at 2.6 so small parts are not drawn oversized
        scale = min(2.6, 250 / ext) if ext > 0 else 2.6

        ccx = cx + 155
        ccy = cy + 165
        # Shift the mm origin so the polygon centre maps to the cell centre
        f.at(ccx - (minx + maxx) / 2 * scale,
             ccy + (miny + maxy) / 2 * scale,
             scale)
        f.printed(poly, 0.95)

        b = solid.bounding_box()
        f.text(ccx, cy + 312,
               f'{b[3] - b[0]:.0f} 곱하기 {b[4] - b[1]:.0f} 곱하기 {b[5] - b[2]:.0f} mm',
               's', 'middle', px=True)

    y = 50 + 2 * 330 + 20
    f.text(20, y, '꼬치 자르기 표 (지름 5 mm 대나무 꼬치)', 'h', 'start', px=True)
    y += 30
    for sk in SKEWERS:
        at_txt = f": {', '.join(sk['at'])} 구멍" if sk['at'] else ''
        f.text(20, y, f"{sk['len']} mm {sk['count']}개{at_txt} — {sk['use']}",
               't', 'start', px=True)
        y += 22
    f.text(
        20, y,
        f'멈춤 고리 얇은 것 2 mm: {RINGS[2]}개, 두꺼운 것 4 mm: {RINGS[4]}개. 더 살 것: 없어요.',
        't', 'start', px=True)
    y += 22

    f.h = y + 30
    return f.save(f'{NO:03d}-parts.svg', f'{NO:03d} {NAME} 부품 그림')


def _sk_y(x, z, y0, y1):
    """세로로 선 꼬치(앞에서 본 모양은 막대)"""
    return box(x - K.SKEWER_D / 2, y0, x + K.SKEWER_D / 2, y1)


def draw_steps():
    th, de = FIG_T, 0.0
    d, st = _parts_at(th, de)
    fr = front(st["받침틀"])
    pg = [circ(K.SKEWER_D / 2, x, y, 32) for x, y in PEG_XY]
    dr = front(d["경사면 통"])
    ch = front(d["십자머리"])
    rl = [front(d["왼 롤러"]), front(d["오른 롤러"])]
    sk_r = [front(d["왼 롤러 꼬치"]), front(d["오른 롤러 꼬치"])]
    sh = front(d["굴대·손잡이 팔"])
    lv = front(d["레버"])
    rg = front(st["레버 고리"])
    hd = front(d["손잡이 꼬치"])
    up = LS() - 0.1
    ch_up = front(to_asm(crosshead_local(), Y_C0 + up, th))
    rl_up = [front(to_asm(roller_local(s_), Y_C0 + up, th)) for s_ in (1, -1)]
    sk_up = [front(to_asm(stub_local(s_), Y_C0 + up, th)) for s_ in (1, -1)]
    st_title = "꼬치 옆모습(왼쪽이 뒤판, 오른쪽이 앞)"
    bs = [("뒤판", K.BOARD_T, "board")]
    S = GUIDE["steps"]
    steps = [
        dict(cap="꼬치 자르기 표대로 잘라요(" + ", ".join(f"{k['len']} mm {k['count']}개" for k in SKEWERS) + ").", text=[(0.0, 120.0, "뒤판이 앞을 봐요")]),
        dict(cap=f"{PEG} mm 꼬치 둘을 {PEG_HOLES[0]}·{PEG_HOLES[1]} 에 꽂고 받침틀 판을 끼워요.", new=[fr], sk=list(PEG_HOLES),
             stack=bs + [("판", PEG - SK_BACK, "new"), ("꼬치 끝은 판 속", max(PBOSS_T, COL_Z2) - (PEG - SK_BACK), "gap")], stack_title=st_title),
        dict(cap=f"책상 위에서 롤러 둘을 팔 끝에 넣고 {STUB} mm 꼬치로 꿰어요.", new=[ch_up] + rl_up + sk_up, old=[fr], sk_old=list(PEG_HOLES),
             text=[(-34.0, Y_C0 + LS() + 26, "십자머리")]),
        dict(cap="십자머리를 위 선반 밑으로 밀어 올려 잡고, 경사면 통을 밑으로 넣어 낮은 곳을 롤러 아래에 맞춘 뒤 십자머리를 내려 앉혀요.",
             new=[dr, ch] + rl, old=[fr], sk_old=list(PEG_HOLES), arrows=[(-34.0, Y_C0 + LS() + 8, -34.0, Y_C0 + 2)]),
        dict(cap="굴대를 위에서 위 선반 구멍, 소매, 통 육각 구멍으로 꽂아 아래 선반 구멍 바닥까지 내려요.", new=[sh], old=[fr, dr, ch] + rl + sk_r, sk_old=list(PEG_HOLES),
             arrows=[(X_AX + 26, Y_TS1 + 30, X_AX + 26, Y_TS1 + 6)]),
        dict(cap=f"{PIV_SK} mm 꼬치를 {PIV_HOLE} 에 꽂고 레버를 앞에서 끼워 갈래를 턱에 얹은 뒤 멈춤 고리를 끼워요.", new=[lv, rg], old=[fr, dr, ch, sh] + rl,
             sk=[PIV_HOLE], sk_old=list(PEG_HOLES),
             stack=bs + [("", LV_Z0, "gap"), ("레버", LV_Z1 - LV_Z0, "new"), ("", 0.3, "gap"), ("고리2", RING_T, "ring")], stack_title=st_title),
        dict(cap=f"손잡이 팔 끝 구멍에 {HANDLE_SK} mm 꼬치를 위로 바닥까지 꽂아요.", new=[hd], old=[fr, dr, ch, sh, lv, rg] + rl,
             sk_old=list(PEG_HOLES) + [PIV_HOLE]),
        dict(cap="손잡이를 천천히 돌리며 날개 끝을 손가락으로 가볍게 붙잡아요. 십자머리가 올라가고 레버 왼끝이 올라가요. 끝 멈춤에서 더 돌리지 않고 날개를 놓으면 내려와요.",
             old=[fr, dr, ch, sh, lv, rg, hd] + rl, sk_old=list(PEG_HOLES) + [PIV_HOLE],
             spin=[(X_AX, Y_TS1 + 28, 22.0, 200, 340)], arrows=[(-30.0, Y_C0 + 20, -30.0, Y_C0 + 32), (XP - 2, YP + 14, XP - 2, YP + 22)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("F", "S"), rows=(1, 14), turn=0, per_row=3, pw=300,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


# ═════════════════ 입체 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    th = 0.0
    d, st = _parts_at(th, 0.0)
    S = GUIDE["steps"]
    pg = pegs()
    return dict(
        turn=0,
        view=dict(az=-35, el=22, zoom=1.0),
        steps=[
            dict(text=S[0], add=[]),
            dict(text=S[1], add=[dict(kind="skewer", len=PEG, at=h, solid=p) for p, h in zip(pg, PEG_HOLES)]
                 + [dict(kind="print", file="147-frame.stl", solid=st["받침틀"])]),
            dict(text=S[2], add=[dict(kind="print", file="147-head.stl", solid=d["십자머리"]),
                                 dict(kind="print", file="147-roller.stl", solid=d["왼 롤러"]),
                                 dict(kind="print", file="147-roller.stl", solid=d["오른 롤러"]),
                                 dict(kind="skewer", len=STUB, solid=d["왼 롤러 꼬치"]),
                                 dict(kind="skewer", len=STUB, solid=d["오른 롤러 꼬치"])]),
            dict(text=S[3], add=[dict(kind="print", file="147-drum.stl", solid=d["경사면 통"])]),
            dict(text=S[4], add=[dict(kind="print", file="147-shaft.stl", solid=d["굴대·손잡이 팔"])]),
            dict(text=S[5], add=[dict(kind="skewer", len=PIV_SK, at=PIV_HOLE, solid=st["레버 받침 꼬치"]),
                                 dict(kind="print", file="147-lever.stl", solid=d["레버"]),
                                 dict(kind="ring", t=2, solid=st["레버 고리"])]),
            dict(text=S[6], add=[dict(kind="skewer", len=HANDLE_SK, solid=d["손잡이 꼬치"])]),
            dict(text=S[7], add=[]),
        ])
