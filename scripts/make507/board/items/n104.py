# 104 웜(나사)과 미끄럼대 위의 톱니바퀴 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m104.ts, 설계표 docs/mm507-sheets/104.md, kit/k104.ts 를 따라 만듦.
# 원문: 나사(웜)를 돌리면 바퀴가 돌고, 또는 바퀴를 돌리면 미끄럼대가 곧게 간다(나사 깎는 선반·미끄럼 선반).
#   웜 — 가로로 누운 한 줄 오른나사. 손잡이와 한 몸. 양 끝 굴대(지름 8)가 틀의 두 팔 반달 홈에 얹혀 제자리에서 돌고, 위에서 덮개가 덮는다.
#        오른쪽 45° 원뿔이 오른팔의 원뿔 자리에, 평평한 왼끝이 왼팔에 닿아 옆(축 방향)으로 미는 힘을 받는다(031 과 같은 방법).
#   바퀴 — 이 20개, 살 없는 민판(모델과 같음). 뒤로 난 굵은 축(한 몸)이 미끄럼대 구멍에서 돈다. 미끄럼대 위에서 꽂는 꼬치가 축 홈에 걸려 앞으로 안 빠진다.
#   미끄럼대 — 바퀴 뒤의 블록. 가로 꼬치 두 개(바퀴 축 위아래 15 mm)를 타고 옆으로 간다. 두 끝 막이(틀과 한 몸)에 닿아 멈춘다: 행정 = 나사산 2개.
#   틀 — 뒤판에 꼬치로 붙는 판 + 웜 두 팔 + 두 끝 막이(한 몸). 웜 축과 미끄럼대 길(바퀴 축)의 거리를 한 판에서 정확히 지킨다.
# 두 쓰임: ① 웜을 돌리면 바퀴가 제자리에서 돈다(20 : 1). ② 웜을 세워 두고 바퀴를 돌리면 바퀴가 나사산을 랙처럼 타고 굴러 미끄럼대가 곧게 간다.
#   물림식 하나: 바퀴 각(도) = 웜 각 ÷ 20 + (미끄럼대 x ÷ R)(라디안을 도로) — 물림 자리의 바퀴 이 속도 = 나사산이 흐르는 속도.
# 웜 나사산·바퀴 이는 031 의 방법(사다리꼴 나사를 비틀어 밀기, 칼을 돌린 자취로 이 파기)을 L 좌표(031 과 같은 왼나사)에서 만들고
#   앞뒤(z)로 거울에 비춰 오른나사로 바꾼다(064 와 같은 방법, 064 는 위아래 거울). 바퀴는 축 틈·기울어짐 만큼 앞뒤로 어긋나도 걸리지 않게
#   칼을 앞뒤로 ±DZ 옮겨 가며 판 자취를 합친다.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +. 조립 입체는 모두 뒤판 앞면 z = 0(뒤판 z −6~0).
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

NO = 104
NAME = "웜(나사)과 미끄럼대 위의 톱니바퀴"
MODEL = "m104"

DEG = math.pi / 180

# ═════════════════ 맞물림 치수 ═════════════════
MOD = 4.25                       # 모듈(모델 0.055 × 50 = 2.75 → 4.25: 바퀴 손잡이를 잡은 손가락이 웜에서 12 mm 떨어지게 두 축 사이를 넓힘)
P_AX = math.pi * MOD             # 웜 축 방향 피치 = 바퀴 이 간격 13.35
NG = 20                          # 바퀴 잇수(모델과 같음)
RG = NG * MOD / 2                # 바퀴 피치 반지름 42.5
RW = 16.0                        # 웜 피치 반지름(굴대 자리, 스스로 잠김)
CD = RG + RW                     # 두 축 사이 58.5
A_R = 45.0 * DEG                 # 나사산 옆면 각(축 단면): +x 를 보는 면(세워 뽑을 때 아래를 봄)
A_L = 20.0 * DEG                 # −x 를 보는 면
S_W = 5.6                        # 나사산 두께(피치 반지름에서, 축 방향)
ADD_W = 0.8 * MOD                # 웜 이끝 높이 3.4 → 바깥 반지름 19.4
DED_W = 1.0 * MOD                # 웜 이뿌리 깊이 4.25 → 뿌리 반지름 11.75
RW_TIP = RW + ADD_W
RW_ROOT = RW - DED_W
CLR = 0.2                        # 이 사이 틈(한쪽, 옆면에 수직) — 바퀴를 팔 때 웜을 이만큼 두껍게(틈만큼 밀린 자세는 아래 DZ·UR 로 따로 비켜 깎음)
TIP_CLR = 1.25                   # 바퀴 이끝 ↔ 웜 뿌리 틈(굴대·축 구멍·레일 틈과 기울기로 두 축이 가장 가까워져도 0.2 넘게 남게: 검사 6)
TIP_CUT = 0.25                   # 칼(웜) 이끝을 늘린 양 — 바퀴 이뿌리는 여기에 가까워지는 양(UR)만큼 더 깊게
RG_TIP = CD - RW_ROOT - TIP_CLR  # 바퀴 이끝 반지름 45.85
GW = 8.0                         # 바퀴 두께(이 폭)
LEAD = math.atan(P_AX / (2 * math.pi * RW))   # 리드각 7.6°
TRAVEL = 2 * P_AX                # 미끄럼대 행정 = 나사산 2개(모델과 같음) 26.7

# ═════════════════ 자리 ═════════════════
XW, YW = 0.0, 135.0              # 웜 축(가로)
ZW = 39.3                        # 웜 축 = 바퀴 가운데 면(뒤판 앞면에서). 웜 손잡이를 잡은 손가락이 뒤판에서 13.3 mm(기준 12 의 1.1배 넘게), 손잡이 꼬치 끝은 60 mm 안
YC = YW - CD                     # 바퀴 축 높이 76.5
XS_L, XS_R = -TRAVEL / 2, TRAVEL / 2   # 미끄럼대(바퀴 축) 가로 자리: 왼쪽 끝·오른쪽 끝

# 웜(로컬 x)
ARM_IN, ARM_OUT = 44.0, 56.0     # 틀 팔 안쪽·바깥 면 |x|
AX_GAP = 0.3
XL = -(ARM_IN - AX_GAP)          # 웜 왼끝 면 −43.7
XC = ARM_IN + RW_ROOT            # 오른쪽 45° 원뿔 꼭짓점 55.75
J_R = 4.0                        # 굴대 반지름(지름 8)
BORE_R = J_R + 0.2
X_JR0 = XC - J_R
X_LJ = -(ARM_OUT + 0.5)          # 왼 굴대 끝 −56.5

# 웜 손잡이(오른쪽 끝, 한 몸)
CR_X0 = ARM_OUT + 0.5            # 56.5
CR_X1 = CR_X0 + 10.5             # 67: 꼬치 구멍 깊이 8.5 + 바닥 2
CR_HUB_R = 8.0
CR_ARM_T = 5.0
CR_ARM_W = 12.0
KNOB_R = 18.0
PAD_R = 6.0
KNOB_FLOOR = 2.0
KNOB_LEN = 30
KNOB_X0 = CR_X0 + KNOB_FLOOR     # 58.5

# 틀(판 + 웜 팔 둘 + 레일 둘 + 고정 기둥, 한 몸)
PL_T = 6.0
PL_Y0 = 48.0
ARM_Y0 = 114.0                   # 팔 아래(바퀴가 오른쪽 끝에 갔을 때 이끝보다 위)
ARM_Z1 = ZW + 17.0               # 팔·덮개 앞면
HOLE_FIX = ("G7", "O7")          # 틀 고정 꼬치 (∓40, 80) — 판을 지나 앞으로 나와 미끄럼대를 멈추는 막이도 됨
HOLE_MID = "K11"                 # 판 가운데 고정 꼬치 (0, 120)
SK_FIX = 20                      # 뒤판 6 + 판 6 + 앞으로 8
SK_MID = 15                      # 뒤판 6 + 기둥 속 9
STOP_X = 40.0                    # 막이 꼬치 가운데 |x|
MID_BOSS_R, MID_BOSS_Z = 5.5, 14.5
Y_RAIL = (YC - 20.0, YC + 20.0)  # 레일 두 줄 높이(바퀴 축 위아래 20 mm: 멀수록 미끄럼대가 덜 굴러 바퀴 이를 덜 비켜 깎아도 돼요)
Z_RAIL = 24.5                    # 레일 머리 가운데(뒤판 앞에서)
RAIL_R = 3.0                     # 레일 머리 반지름(뒤판 쪽이 뾰족한 눈물 모양)
WEB_W = 3.0                      # 레일 머리를 판에 붙이는 목 두께
C_RAIL = 0.2                     # 레일 머리와 미끄럼대 구멍 틈(한쪽, 바퀴 축·웜 굴대와 같음)
C_WEB = 0.3                      # 레일 목과 미끄럼대 틈새 홈의 틈(한쪽)

# 덮개(한 개: 두 팔 위의 덩어리 둘 + 뒤쪽 다리)
CAP_X = 50.0
CAP_Y0, CAP_Y1 = YW, 158.0
CAP_BR_Z = 14.0                  # 뒤쪽 다리(두 덩어리를 잇는 판) 앞면 — 웜 뒤(뒤판 앞 ZW − 19.4)보다 뒤
CAP_HOLE_Y = 150.0
HOLE_CAP = ("F14", "P14")
SK_CAP = 50
CAP_HOLE_Z1 = SK_CAP - K.BOARD_T + 0.5

# 미끄럼대
CAR_L = 2 * (STOP_X - K.SKEWER_D / 2 - TRAVEL / 2)   # 막이 꼬치 두 개 사이에서 나사산 2개만큼 가게
CAR_Y0, CAR_Y1 = YC - 26.0, YC + 26.0
CAR_Z0, CAR_Z1 = 7.0, 31.0
BORE_Z0, BORE_Z1 = CAR_Z0, CAR_Z1   # 바퀴 축 구멍(길이 24). 뒤로 늘인 돋음은 미끄럼대를 레일 끝에서 끼울 때 판에 걸려서 못 둠
PL_WIN = (-27.0, YC - 10.0, 27.0, YC + 10.0)   # 판 가운데 창(재료 아낌, 두 레일 목에서 6 mm 떨어짐)
AX_R = 6.0                       # 바퀴 축 반지름(지름 12)
AX_BORE = AX_R + 0.2             # 미끄럼대 축 구멍(한쪽 0.2)
AX_Z0 = 7.5                      # 축 뒤끝
Z_PIN = 13.0                     # 멈춤 꼬치(가로, 축 아래를 스침) 높이
PIN_IN = 1.2                     # 멈춤 꼬치가 축 반지름 안으로 들어간 깊이
PIN_LEN = 30
PIN_HOLE = PIN_LEN - 1.0         # 미끄럼대 오른쪽 면에서 판 막힌 구멍 깊이(꼬치 끝이 1 mm 나옴)
AX_PLAY = 0.3                    # 바퀴가 앞뒤로 노는 양(멈춤 꼬치와 홈)

# 바퀴
G_Z0L, G_Z1L = -GW / 2, GW / 2   # 민판 앞뒤(로컬)
WK_R = 18.0                      # 바퀴 손잡이 꼬치 구멍 자리(축에서)
WK_BITE = 8.5
WK_LEN = 25
WK_BOSS_R = 6.0
WK_BOSS_Z0L = -6.5               # 뒤쪽 돋음(구멍 바닥 2 mm)
# 두 축이 가장 가까워지는 양: 웜 굴대 0.2 + 레일 위아래 틈 + 축 구멍(앞 끝 0.2, 구멍 밖 바퀴 면까지 기울기) + 미끄럼대가 구를 때 바퀴 면이 오르내림
U_NEED = 0.2 + C_RAIL + 0.2 + (ZW - BORE_Z1) * 0.4 / (BORE_Z1 - BORE_Z0) + (ZW - Z_RAIL) * 2 * C_RAIL / (Y_RAIL[1] - Y_RAIL[0])
UR_N = math.ceil(U_NEED / 0.3 - 1e-9)       # 바퀴를 팔 때 칼을 바퀴 쪽으로 U_NEED 까지 UR_N 번(0.3 mm 안쪽 간격)에 나눠 옮겨 가며 팜
UR = U_NEED
RG_ROOT = CD - RW_TIP - TIP_CUT - UR        # 바퀴 이뿌리 반지름
G_RIM_IN = RG_ROOT - 3.0
G_POCKET = (AX_R + 4.0, G_RIM_IN - 0.5)     # 바퀴 뒷면 살 빼기(앞면은 판화처럼 민판, 앞 살 2 mm)
G_RIBS = (90.0, 210.0, 330.0)               # 살 빼기 사이에 남기는 살(90도는 손잡이 쪽)
G_RIB_W = 5.0

FINGER_D, FINGER_LEN = 16.0, 15.0
PUSH_N = 10.0
SIG_MAX = 10.0


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def circ(r, n=96, x=0.0, y=0.0):
    return Point(x, y).buffer(r, n)


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def tf(m, rows):
    return m.transform([list(map(float, r)) for r in rows])


def cyl_z(x, y, z0, z1, r, seg=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, seg).translate((x, y, z0))


def x_prism(shape_yz, x0, x1):
    return tf(K.prism(shape_yz, x0, x1), [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])


def y_prism(shape_zx, y0, y1):
    """(z, x) 평면 모양을 y 방향으로 민 입체"""
    return tf(K.prism(shape_zx, y0, y1), [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0]])


def cyl_x(y, z, x0, x1, r, r1=None, seg=64):
    m = mf.Manifold.cylinder(x1 - x0, r, r if r1 is None else r1, seg)
    return tf(m, [[0, 0, 1, x0], [1, 0, 0, y], [0, 1, 0, z]])


def cyl_y(x, z, y0, y1, r, seg=32):
    m = mf.Manifold.cylinder(y1 - y0, r, r, seg)
    return tf(m, [[0, 1, 0, x], [0, 0, 1, y0], [1, 0, 0, z]])


def teardrop(cx, cy, r, deg=0.0):
    """+y 쪽이 뾰족한 눈물 모양(deg 만큼 반시계로 돌림)"""
    k = r * math.sqrt(0.5)
    g = unary_union([Point(0, 0).buffer(r, 48), Polygon([(-k, k), (0, r * math.sqrt(2)), (k, k)])])
    return affinity.translate(affinity.rotate(g, deg, origin=(0, 0)), cx, cy)


def cs(poly):
    return K.CM.cross_section(poly)


def MZ(m):
    """L 좌표(031 과 같은 왼나사) → 앞뒤 거울(오른나사)"""
    return m.mirror((0, 0, 1))


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _bb_hit(a, b, pad=0.0):
    p, q = a.bounding_box(), b.bounding_box()
    return all(p[i] - pad < q[i + 3] and q[i] - pad < p[i + 3] for i in range(3))


def _bb_lb(a, b):
    """두 입체 사이 거리의 아래 한계(상자끼리 거리)"""
    p, q = a.bounding_box(), b.bounding_box()
    return math.sqrt(sum(max(0.0, q[i] - p[i + 3], p[i] - q[i + 3]) ** 2 for i in range(3)))


def ov(a, b):
    return vol(a ^ b) if _bb_hit(a, b) else 0.0


# ═════════════════ 웜(L 좌표, 031 과 같음) ═════════════════
def thread_r(u, grow=0.0, tip=RW_TIP):
    hr = S_W / 2 + grow / math.cos(A_R)
    hl = S_W / 2 + grow / math.cos(A_L)
    u = (u + P_AX / 2) % P_AX - P_AX / 2

    def one(v):
        return min(RW + (hr - v) / math.tan(A_R), RW + (hl + v) / math.tan(A_L))
    r = max(one(u), one(u - P_AX), one(u + P_AX))
    return min(tip, max(RW_ROOT, r))


def worm_section(grow=0.0, tip=RW_TIP, x0=XL, n=240):
    pts = []
    for j in range(n):
        psi = 2 * math.pi * j / n
        r = thread_r(x0 - P_AX / 2 + P_AX * psi / (2 * math.pi), grow, tip)
        pts.append((r * math.cos(psi), r * math.sin(psi)))
    return Polygon(pts)


VIEW = [False]                   # steps3d() 가 켜는 「그림용」 표시: 나사산을 (둘레, 축 방향) 격자 한 장으로 — 빌드·검사는 늘 꺼진 채(비틀어 밀기)
VIEW_DPSI, VIEW_DX = 3.0, 0.25   # 그림용 격자 칸: 둘레 3도, 축 방향 0.25 mm


def thread_grid(grow, tip, x0, x1, sgn=1.0):
    """그림용 나선 몸: 반지름 r(둘레 각, 축 방향 t) = thread_r(x0 − p/2 + p·각/2π + sgn·t) 를 격자로 찍은 닫힌 면(비틀어 밀기와 같은 모양)"""
    n_psi = int(round(360.0 / VIEW_DPSI))
    n_x = max(2, int(math.ceil((x1 - x0) / VIEW_DX)))
    psi = np.arange(n_psi) * (2 * math.pi / n_psi)
    ts = np.linspace(0.0, x1 - x0, n_x + 1)
    verts = []
    for t in ts:
        for a in psi:
            r = thread_r(x0 - P_AX / 2 + P_AX * a / (2 * math.pi) + sgn * t, grow, tip)
            verts.append((x0 + t, r * math.cos(a), r * math.sin(a)))
    cb, ct = len(verts), len(verts) + 1
    verts.append((x0, 0.0, 0.0))
    verts.append((x1, 0.0, 0.0))
    tris = []
    for j in range(n_x):
        for i in range(n_psi):
            i2 = (i + 1) % n_psi
            a_, b_, c_, d_ = j * n_psi + i, j * n_psi + i2, (j + 1) * n_psi + i2, (j + 1) * n_psi + i
            tris += [(a_, c_, b_), (a_, d_, c_)]
    for i in range(n_psi):
        i2 = (i + 1) % n_psi
        tris.append((cb, i, i2))
        tris.append((ct, n_x * n_psi + i2, n_x * n_psi + i))
    m = mf.Manifold(mf.Mesh(vert_properties=np.array(verts, dtype=np.float32), tri_verts=np.array(tris, dtype=np.uint32)))
    if m.is_empty() or m.volume() <= 0:
        m = mf.Manifold(mf.Mesh(vert_properties=np.array(verts, dtype=np.float32), tri_verts=np.array(tris, dtype=np.uint32)[:, ::-1].copy()))
    return m


def thread_body(grow=0.0, tip=RW_TIP, x0=XL, x1=X_JR0 + 0.01, n=240, deg_per_div=6.0):
    if VIEW[0]:
        return thread_grid(grow, tip, x0, x1)
    h = x1 - x0
    twist = -360.0 * h / P_AX
    ndiv = int(math.ceil(abs(twist) / deg_per_div))
    m = mf.Manifold.extrude(cs(worm_section(grow, tip, x0, n)), h, ndiv, twist)
    return tf(m, [[0, 0, 1, x0], [1, 0, 0, 0], [0, 1, 0, 0]])


def right_cone(grow=0.0):
    x0 = XL - 1.0
    return cyl_x(0, 0, x0, XC + grow, XC + grow - x0, 0.0, 128)


@lru_cache(None)
def worm_teeth_L():
    return thread_body() ^ right_cone()


def crank_local():
    hub = cyl_x(0, 0, CR_X0, CR_X1, CR_HUB_R)
    arm = K.prism(LineString([(0, 0), (KNOB_R, 0)]).buffer(CR_ARM_W / 2, 48), 0, CR_ARM_T)
    pad = K.prism(circ(PAD_R, 64, KNOB_R, 0), 0, CR_X1 - CR_X0)
    hole = K.prism(K.fit_hole(KNOB_R, 0), -1.0, CR_X1 - CR_X0 - KNOB_FLOOR)
    return hub + tf(arm + pad - hole, [[0, 0, -1, CR_X1], [1, 0, 0, 0], [0, -1, 0, 0]])


@lru_cache(None)
def worm_local():
    """웜 + 굴대 둘 + 손잡이(한 몸, 오른나사 로컬: 원점 = 웜 가운데, x = 축)"""
    m = worm_teeth_L()
    m = m + cyl_x(0, 0, X_JR0 - 0.5, CR_X0 + 0.5, J_R)
    m = m + cyl_x(0, 0, X_LJ, XL + 0.5, J_R)
    return MZ(m + crank_local())


@lru_cache(None)
def worm_teeth():
    return MZ(worm_teeth_L())


def worm_print():
    """뽑는 자세: 손잡이 바깥 면이 바닥, 웜이 위로 섬(+x 를 보는 45° 옆면과 원뿔이 아래를 봐요)"""
    return tf(worm_local(), [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, CR_X1]])


def worm_asm(theta=0.0, dy=0.0, dz=0.0):
    """theta = 오른쪽에서 보아 반시계(손잡이가 맨 위에서 앞으로 오는 쪽)로 돈 각(도)"""
    return worm_local().rotate((theta, 0, 0)).translate((XW, YW + dy, ZW + dz))


def worm_teeth_asm(theta=0.0, dy=0.0, dz=0.0):
    return worm_teeth().rotate((theta, 0, 0)).translate((XW, YW + dy, ZW + dz))


def knob_skewer(theta=0.0):
    m = cyl_x(KNOB_R, 0, KNOB_X0, KNOB_X0 + KNOB_LEN, K.SKEWER_D / 2, seg=32)
    return m.rotate((theta, 0, 0)).translate((XW, YW, ZW))


# ═════════════════ 바퀴 이 파기(L 좌표, 031 과 같은 포락 + 앞뒤로 옮긴 칼) ═════════════════
def phi_L(theta):
    return -theta / NG


DS = 0.3                         # 칼을 앞뒤로 옮기는 간격(= 면 간격)
# 앞뒤 어긋남: 바퀴 앞뒤 놀음 + 축 구멍 틈으로 기울기 + 레일 틈으로 미끄럼대가 구름(roll) + 미끄럼대·웜 앞뒤 틈
DZ_NEED = AX_PLAY + RG_TIP * (2 * 0.2) / (BORE_Z1 - BORE_Z0) \
    + max(RG_TIP * 2 * C_RAIL / (Y_RAIL[1] - Y_RAIL[0]), C_RAIL) + 0.2
KD = int(math.ceil(DZ_NEED / DS - 1e-9))
DZ = KD * DS
HOB_DTH = 7.5
HOB_TH = 1000.0
REACH_X = 27.5
X_CUT = REACH_X + 2 * P_AX
HOB_Z = [round(DS * k, 3) for k in range(-15, 16)]     # 이 사이 면(±4.5)
HOB_T = [(k / 36) ** 1.7 for k in range(37)]
SPACE_A = 90.0
WEDGE = 11.5


@lru_cache(None)
def _long_cutter():
    return thread_body(CLR, RW_TIP + TIP_CUT, -X_CUT, X_CUT, n=360, deg_per_div=4.0)


def _wedge(a_mid, half, r=70.0):
    a0, a1 = math.radians(a_mid - half), math.radians(a_mid + half)
    return Polygon([(0, 0)] + [(r * math.cos(a0 + (a1 - a0) * k / 16), r * math.sin(a0 + (a1 - a0) * k / 16)) for k in range(17)])


@lru_cache(None)
def hob_slice(h):
    """바퀴 로컬 z = h 면에서 칼이 지나간 자리(꼭대기 이 사이 둘레만)"""
    y0 = -RW_TIP - TIP_CUT - UR - 1
    win = box(-REACH_X, y0, REACH_X, -6.0)
    sec0 = K.D.man_slice(_long_cutter(), h).intersection(box(-X_CUT, y0, X_CUT, -6.0)).simplify(0.002)
    sec = unary_union([affinity.translate(sec0, 0, -UR * k / UR_N) for k in range(UR_N + 1)])   # 칼을 바퀴 쪽으로 0 ~ UR
    wedge = _wedge(SPACE_A, WEDGE)
    n = int(round(2 * HOB_TH / HOB_DTH))
    out = []
    for i in range(n + 1):
        th = -HOB_TH + HOB_DTH * i
        w = affinity.translate(affinity.rotate(wedge, phi_L(th), origin=(0, 0)), 0, -CD).intersection(win)
        if w.is_empty:
            continue
        x0, _, x1, _ = w.bounds
        dx = P_AX * th / 360.0
        g = affinity.translate(sec.intersection(box(x0 - dx, y0, x1 - dx, -6.0)), dx, 0).intersection(w)
        if g.is_empty:
            continue
        out.append(affinity.rotate(affinity.translate(g, 0, CD), -phi_L(th), origin=(0, 0)))
    return unary_union(out)


@lru_cache(None)
def hob_cut(h):
    """앞뒤로 ±DZ 옮긴 칼 자취의 합(z = h 면)"""
    return unary_union([hob_slice(round(h + DS * k, 3)) for k in range(-KD, KD + 1)])


def _arc_at(cut, r, amid, half=10.5, n=1500, merge=0.0):
    pts = [(r * math.cos(math.radians(amid - half + 2 * half * k / n)), r * math.sin(math.radians(amid - half + 2 * half * k / n))) for k in range(n + 1)]
    seg = LineString(pts).intersection(cut)
    arcs = []
    for gl in getattr(seg, "geoms", [seg]):
        if gl.is_empty or gl.geom_type != "LineString":
            continue
        a = [math.degrees(math.atan2(y, x)) for x, y in (gl.coords[0], gl.coords[-1])]
        arcs.append((min(a), max(a)))
    if not arcs:
        return None
    arcs.sort()
    best = min(range(len(arcs)), key=lambda i: 0 if arcs[i][0] <= amid <= arcs[i][1] else min(abs(arcs[i][0] - amid), abs(arcs[i][1] - amid)))
    a0, a1 = arcs[best]
    for j in range(best + 1, len(arcs)):
        if arcs[j][0] - a1 < merge:
            a1 = arcs[j][1]
    for j in range(best - 1, -1, -1):
        if a0 - arcs[j][1] < merge:
            a0 = arcs[j][0]
    return a0, a1


@lru_cache(None)
def space_profile(h):
    cut = hob_cut(h)
    near = cut.intersection(_wedge(SPACE_A, 10.0))
    rmin = min(math.hypot(x, y) for p in K.D.polys(near) for x, y in p.exterior.coords)
    r0 = rmin + 0.03
    out = []
    for t in HOB_T:
        r = r0 + (RG_TIP + 0.05 - r0) * t
        a = _arc_at(cut, r, SPACE_A, merge=1.0 if r < rmin + 1.5 else 0.0)
        out.append((r, a[0], a[1]))
    return rmin, out


@lru_cache(None)
def space_solid():
    V, rings = [], []
    ro = RG_TIP + 1.5
    for h in HOB_Z:
        _, prof = space_profile(h)
        a0t, a1t = prof[-1][1], prof[-1][2]
        ring = [(r, a0) for r, a0, _ in prof] + [(ro, a0t - 2.0), (ro, a1t + 2.0)] + [(r, a1) for r, _, a1 in reversed(prof)]
        idx = []
        for r, a in ring:
            idx.append(len(V))
            V.append((r * math.cos(math.radians(a)), r * math.sin(math.radians(a)), h))
        rings.append(idx)
    M = len(rings[0])
    F = []
    for j in range(len(rings) - 1):
        A, B = rings[j], rings[j + 1]
        for i in range(M):
            i2 = (i + 1) % M
            F += [(A[i], A[i2], B[i2]), (A[i], B[i2], B[i])]
    rmid = (RG_ROOT + RG_TIP) / 2
    for idx, z, top in ((rings[0], HOB_Z[0] - 0.7, False), (rings[-1], HOB_Z[-1] + 0.7, True)):
        c = len(V)
        V.append((0.0, rmid, z))
        for i in range(M):
            i2 = (i + 1) % M
            F.append((idx[i], idx[i2], c) if top else (idx[i2], idx[i], c))
    V = np.array(V, dtype=np.float32)
    F = np.array(F, dtype=np.uint32)
    m = mf.Manifold(mf.Mesh(vert_properties=V, tri_verts=F))
    if m.is_empty() or m.volume() <= 0:
        m = mf.Manifold(mf.Mesh(vert_properties=V, tri_verts=F[:, ::-1].copy()))
    return m


@lru_cache(None)
def gear_cut():
    """이 사이 20개(오른나사 바퀴 로컬: 원점 = 바퀴 가운데, z = 축)"""
    step = 360.0 / NG
    return MZ(mf.Manifold.batch_boolean([space_solid().rotate((0, 0, step * k)) for k in range(NG)], mf.OpType.Add))


@lru_cache(None)
def gear_teeth():
    """이 테(맞물림 검사용)"""
    return K.prism(circ(RG_TIP, 256).difference(circ(G_RIM_IN, 128)), G_Z0L, G_Z1L) - gear_cut()


@lru_cache(None)
def gear_top():
    """이 테의 꼭대기 쪽(웜이 닿을 수 있는 곳 전부: 축에서 위로 20 mm 위)"""
    return gear_teeth() ^ bx(-RG_TIP - 1, RG_TIP + 1, 20.0, RG_TIP + 1, G_Z0L - 1, G_Z1L + 1)


# ═════════════════ 바퀴(축·손잡이 돋음 한 몸) ═════════════════
def _pin_x():
    return AX_R + K.SKEWER_D / 2 - PIN_IN


def axle_profile():
    """축 단면(반지름 r, 조립 z): 뒤끝 AX_Z0 ~ 민판 뒷면. 멈춤 꼬치 홈 — 앞벽은 곧게, 뒷벽은 45° 원뿔(세워 뽑을 때 아래를 보는 면)"""
    d = K.SKEWER_D / 2 + AX_PLAY / math.sqrt(2)          # 꼬치 중심에서 45° 벽까지(수직 틈 = 앞뒤 놀음 ÷ √2)
    fx, fz = _pin_x() - d / math.sqrt(2), Z_PIN - d / math.sqrt(2)
    c = fx + fz                                         # 45° 벽: r + z = c
    r_bot = AX_R - PIN_IN - 0.3
    z_front = Z_PIN + math.sqrt((K.SKEWER_D / 2) ** 2 - (_pin_x() - AX_R) ** 2) + AX_PLAY   # 꼬치가 축 겉면(반지름 6)을 지나는 곳에서 0.3
    zb = ZW + G_Z0L + 0.5
    pts = [(0, AX_Z0), (AX_R, AX_Z0), (AX_R, c - AX_R), (r_bot, c - r_bot), (r_bot, z_front), (AX_R, z_front), (AX_R, zb), (0, zb)]
    return Polygon(pts), dict(c=c, r_bot=r_bot, z_front=z_front, z_cone=(c - AX_R, c - r_bot))


@lru_cache(None)
def wheel_local():
    """바퀴(로컬: 원점 = 가운데 면의 축 중심). 민판 + 이 + 뒤로 난 축 + 손잡이 꼬치 구멍(앞면, 축에서 18 mm, +y 쪽)"""
    disc = K.prism(circ(RG_TIP, 256), G_Z0L, G_Z1L) - gear_cut()
    boss = cyl_z(0, WK_R, WK_BOSS_Z0L, G_Z0L + 0.01, WK_BOSS_R, 64)
    axle = mf.Manifold.revolve(cs(axle_profile()[0]), 96).translate((0, 0, -ZW))
    hole = K.prism(K.fit_hole(0, WK_R), G_Z1L - WK_BITE, G_Z1L + 1.0)
    return disc + boss + axle - hole - K.prism(pocket2d(), G_Z0L - 1.0, G_Z1L - 2.0)


def pocket2d():
    """바퀴 뒷면 살 빼기(앞에서 보면 민판): 고리 모양에서 손잡이 자리와 살 셋을 남김"""
    keep = [circ(WK_BOSS_R + 1.0, 64, 0, WK_R)] + [LineString([(0, 0), (60 * math.cos(math.radians(a)), 60 * math.sin(math.radians(a)))]).buffer(G_RIB_W / 2, 8) for a in G_RIBS]
    return circ(G_POCKET[1], 192).difference(circ(G_POCKET[0], 96)).difference(unary_union(keep))


def wheel_print():
    """뽑는 자세: 앞면이 바닥, 축이 위로"""
    return tf(wheel_local(), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, G_Z1L]])


def phi_of(theta, xs):
    """물림식: 웜 각 theta(도), 미끄럼대 x → 바퀴 각(도, 앞에서 보아 반시계 +)"""
    return theta / NG + math.degrees(xs / RG)


PIV_Z = (BORE_Z0 + BORE_Z1) / 2  # 바퀴가 축 구멍 안에서 기우는 중심


def car_move(m, dyc=0.0, dzc=0.0, roll=0.0):
    """미끄럼대째 옮김: 꼬치 길 틈만큼 위아래·앞뒤, 두 줄 가운데를 중심으로 구름(x 축 둘레, 도)"""
    if roll:
        m = m.translate((0, -YC, -Z_RAIL)).rotate((roll, 0, 0)).translate((0, YC, Z_RAIL))
    return m.translate((0, dyc, dzc))


def place_wheel(m, phi, xs, dy=0.0, dz=0.0, tilt=0.0, car=(0.0, 0.0, 0.0)):
    m = m.rotate((0, 0, phi))
    if tilt:
        zp = PIV_Z - ZW
        m = m.translate((0, 0, -zp)).rotate((tilt, 0, 0)).translate((0, 0, zp))
    return car_move(m.translate((xs, YC + dy, ZW + dz)), *car)


def wheel_asm(phi, xs, **kw):
    return place_wheel(wheel_local(), phi, xs, **kw)


def wheel_knob(phi, xs):
    z0 = ZW + G_Z1L - WK_BITE
    return cyl_z(0, WK_R, z0, z0 + WK_LEN, K.SKEWER_D / 2, 32).rotate((0, 0, phi)).translate((xs, YC, 0))


# ═════════════════ 미끄럼대 ═════════════════
def rail_head2d(y, grow=0.0):
    """레일 머리 단면((y, z) 평면): 뒤판 쪽(−z)이 뾰족한 눈물 모양 — 틀을 판을 바닥에 놓고 뽑을 때 머리 아랫면이 45도"""
    return teardrop(y, Z_RAIL, RAIL_R + grow, 180.0)


def pin_y():
    return YC - _pin_x()


@lru_cache(None)
def carriage0():
    """미끄럼대(조립 자리, x = 0). 뽑는 자세: 앞면(z = 31)이 바닥"""
    m = bx(-CAR_L / 2, CAR_L / 2, CAR_Y0, CAR_Y1, CAR_Z0, CAR_Z1)
    m = m - cyl_z(0, YC, BORE_Z0 - 1, CAR_Z1 + 1, AX_BORE / math.cos(math.pi / 96), 96)
    for y in Y_RAIL:
        hole = unary_union([rail_head2d(y, C_RAIL + 0.002), box(y - WEB_W / 2 - C_WEB, CAR_Z0 - 1, y + WEB_W / 2 + C_WEB, Z_RAIL)])   # 0.002: 다각형 둘레가 원 안쪽으로 처지는 몫
        m = m - x_prism(hole, -CAR_L / 2 - 1, CAR_L / 2 + 1)
    x1 = CAR_L / 2 + 1
    m = m - x_prism(teardrop(pin_y(), Z_PIN, K.FIT_D / 2, 180.0), CAR_L / 2 - PIN_HOLE, x1)   # 오른쪽 면에서 판 막힌 구멍(뒤쪽이 뾰족)
    # 꼬치 구멍이 축 구멍을 스치는 곳은 둘 사이 살이 칼날처럼 얇아져요: 2 mm 보다 얇은 구간(|x| < xs)을 축 구멍까지 터서 없앰(천장은 45도)
    d_ = YC - pin_y() - K.FIT_D / 2 - K.MIN_WALL
    xs = math.sqrt(max(0.0, AX_BORE ** 2 - d_ ** 2)) + 0.3
    slot = unary_union([teardrop(pin_y(), Z_PIN, K.FIT_D / 2, 180.0), teardrop(YC, Z_PIN, K.FIT_D / 2, 180.0)]).convex_hull
    return m - x_prism(slot, -xs, xs)


def carriage_asm(xs, car=(0.0, 0.0, 0.0)):
    return car_move(carriage0().translate((xs, 0, 0)), *car)


def carriage_print():
    """앞면을 바닥에: x 축 둘레로 반 바퀴"""
    return tf(carriage0(), [[1, 0, 0, 0], [0, -1, 0, YC], [0, 0, -1, CAR_Z1]])


def pin_asm(xs, dx=0.0, car=(0.0, 0.0, 0.0)):
    x1 = xs + CAR_L / 2 + 1.0 + dx
    return car_move(cyl_x(pin_y(), Z_PIN, x1 - PIN_LEN, x1, K.SKEWER_D / 2, seg=32), *car)


# ═════════════════ 틀(판 + 웜 두 팔 + 레일 둘 + 고정 기둥) ═════════════════
def seat_cone(x_face, sgn, grow=AX_GAP):
    apex = x_face + sgn * (RW_ROOT + grow)
    x0 = x_face - sgn * 0.5
    r0 = RW_ROOT + grow + 0.5
    n = 101
    if sgn > 0:
        return cyl_x(YW, ZW, x0, apex, r0, 0.0, n)
    return cyl_x(YW, ZW, apex, x0, 0.0, r0, n)


def groove():
    rr = BORE_R - 0.1
    k = rr * math.sqrt(0.5)
    roof = Polygon([(-k, k), (0, rr * math.sqrt(2)), (k, k)])
    shape = unary_union([Point(0, 0).buffer(BORE_R / math.cos(math.pi / 192), 48), roof])
    return x_prism(affinity.translate(shape, YW, ZW), -ARM_OUT - 1, ARM_OUT + 1)


def plate2d():
    return box(-ARM_OUT, PL_Y0, ARM_OUT, YW).difference(box(*PL_WIN))


def rail2d(y):
    return unary_union([rail_head2d(y), box(y - WEB_W / 2, PL_T - 0.01, y + WEB_W / 2, Z_RAIL)])


@lru_cache(None)
def frame_asm():
    m = K.prism(plate2d(), 0.0, PL_T)
    for sx in (-1, 1):
        m = m + bx(min(sx * ARM_IN, sx * ARM_OUT), max(sx * ARM_IN, sx * ARM_OUT), ARM_Y0, YW, 0.0, ARM_Z1)
    for y in Y_RAIL:
        m = m + x_prism(rail2d(y), -ARM_OUT, ARM_OUT)
    xm, ym = K.hole(HOLE_MID)
    m = m + cyl_z(xm, ym, PL_T - 0.01, MID_BOSS_Z, MID_BOSS_R, 64)
    for h in HOLE_FIX:
        x, y = K.hole(h)
        m = m - cyl_z(x, y, -1.0, PL_T + 1.0, K.FIT_D / 2)
    m = m - blind_z(xm, ym, SK_MID - K.BOARD_T + 0.5)
    m = m - groove() - seat_cone(ARM_IN, +1)
    return m


def frame_print():
    return frame_asm().translate((0.0, -(PL_Y0 + YW) / 2, 0.0))


@lru_cache(None)
def cap_asm():
    """덮개 한 개: 두 팔 위 덩어리(안쪽에 굴대 반달 홈, 오른쪽에는 원뿔 자리 반쪽) + 둘을 잇는 뒤쪽 다리(웜 뒤)"""
    w = (ARM_OUT - ARM_IN) / 2
    m = bx(-ARM_IN - 0.01, ARM_IN + 0.01, CAP_Y0, CAP_Y1, 0.0, CAP_BR_Z)
    for sx in (-1, 1):
        xc = sx * CAP_X
        m = m + bx(xc - w, xc + w, CAP_Y0, CAP_Y1, 0.0, ARM_Z1)
    m = m - cyl_x(YW, ZW, -ARM_OUT - 1, ARM_OUT + 1, BORE_R / math.cos(math.pi / 96), seg=96)
    m = m - seat_cone(ARM_IN, +1)
    for h in HOLE_CAP:
        x, y = K.hole(h)
        m = m - K.prism(teardrop(x, y, K.FIT_D / 2, 180.0), -1.0, CAP_HOLE_Z1)
    return m


def cap_print():
    return tf(cap_asm(), [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, CAP_Y1]])


# ═════════════════ 꼬치·무대 ═════════════════
def blind_z(x, y, z_top, r=None):
    """뒤에서 꽂는 막힌 꼬치 구멍(z 방향). 천장은 45도 원뿔이라 서포트 없이 뽑힘"""
    r = K.FIT_D / 2 if r is None else r
    return cyl_z(x, y, -1.0, z_top, r) + mf.Manifold.cylinder(r, r, 0.0, 48).translate((x, y, z_top - 0.01))


def skewer_z(x, y, length, dz=0.0):
    z1 = length - K.BOARD_T + dz
    return cyl_z(x, y, z1 - length, z1, K.SKEWER_D / 2, 32)


@lru_cache(None)
def statics():
    board = bx(-115, 115, 3, 173, -K.BOARD_T, 0)
    for h in HOLE_FIX + (HOLE_MID,) + HOLE_CAP:
        x, y = K.hole(h)
        board = board - cyl_z(x, y, -7, 1, K.FIT_D / 2)
    S = dict(board=board, base=bx(-120, 120, 0, K.BASE_TOP, -33, 63), frame=frame_asm(), cap=cap_asm(), skM=skewer_z(*K.hole(HOLE_MID), SK_MID))
    for i, h in enumerate(HOLE_FIX):
        S[f"skF{i}"] = skewer_z(*K.hole(h), SK_FIX)
    for i, h in enumerate(HOLE_CAP):
        S[f"skC{i}"] = skewer_z(*K.hole(h), SK_CAP)
    return S


def movers(theta, xs):
    ph = phi_of(theta, xs)
    return dict(worm=worm_asm(theta), knob=knob_skewer(theta), wheel=wheel_asm(ph, xs), wknob=wheel_knob(ph, xs),
                car=carriage_asm(xs), pin=pin_asm(xs))


KO = dict(worm="웜", knob="웜 손잡이 꼬치", wheel="바퀴", wknob="바퀴 손잡이 꼬치", car="미끄럼대", pin="멈춤 꼬치", board="뒤판", base="바닥판",
          frame="틀", cap="덮개", skM=f"{HOLE_MID} 꼬치", skF0=f"{HOLE_FIX[0]} 꼬치(왼쪽 막이)", skF1=f"{HOLE_FIX[1]} 꼬치(오른쪽 막이)",
          skC0=f"{HOLE_CAP[0]} 꼬치", skC1=f"{HOLE_CAP[1]} 꼬치")


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="104-worm.stl", label="웜 + 손잡이(한 몸, 한 줄 오른나사, 양 끝 굴대 지름 8 mm)", count=1, make=worm_print,
         pose="손잡이 바깥 면을 바닥에 놓고 웜을 똑바로 세워 뽑아요. 나사산의 아래를 보는 옆면이 45도라 서포트(출력할 때 허공을 받쳐 주는 가는 기둥) 없이 뽑혀요. 높이 124 mm 로 기니 브림(바닥에 넓게 깔리는 얇은 테두리)을 켜요"),
    dict(file="104-wheel.stl", label="바퀴(이 20개, 살 없는 민판, 뒤로 굵은 축 한 몸)", count=1, make=wheel_print,
         pose="앞면을 바닥에 놓고 축이 위로 서게 뽑아요. 축의 홈 윗벽이 45도 비탈이라 서포트 필요 없음"),
    dict(file="104-carriage.stl", label="미끄럼대(바퀴 축 구멍, 레일 구멍 둘, 멈춤 꼬치 구멍)", count=1, make=carriage_print,
         pose="앞면(넓고 평평한 면)을 바닥에 놓고 레일 홈이 위를 보게 뽑아요. 가로 구멍은 위가 뾰족한 눈물 모양이고, 멈춤 꼬치 구멍이 가운데 구멍과 만나는 곳 천장은 7 mm 짧은 다리라 서포트 필요 없음"),
    dict(file="104-frame.stl", label="틀(뒤판에 붙는 판 + 웜 팔 둘 + 레일 둘, 한 몸)", count=1, make=frame_print,
         pose="뒤판에 닿는 넓은 면을 바닥에 놓고 팔과 레일이 위로 서게 뽑아요. 레일 머리와 반달 홈은 아래가 45도로 좁아지는 모양이라 서포트 필요 없음"),
    dict(file="104-cap.stl", label="덮개(두 팔 위 덩어리 둘 + 뒤쪽 다리, 한 몸)", count=1, make=cap_print,
         pose="덮개 윗면을 바닥에 놓고 반달 홈이 위를 보게 뽑아요. 꼬치 구멍은 위가 뾰족한 눈물 모양이라 서포트 필요 없음"),
]
SKEWERS = [
    dict(len=SK_CAP, count=2, use=f"덮개 고정(뒤판의 {HOLE_CAP[0]}·{HOLE_CAP[1]} 구멍에서 덮개 속까지)", at=list(HOLE_CAP)),
    dict(len=PIN_LEN, count=1, use="멈춤 꼬치(미끄럼대 오른쪽 면 구멍에 넣어 바퀴 축 홈에 걸림)", at=[]),
    dict(len=KNOB_LEN, count=1, use="웜 손잡이 꼬치(손잡이 끝 구멍)", at=[]),
    dict(len=WK_LEN, count=1, use="바퀴 손잡이 꼬치(바퀴 앞면 구멍)", at=[]),
    dict(len=SK_FIX, count=2, use=f"틀 고정 + 미끄럼대 막이(뒤판의 {HOLE_FIX[0]}·{HOLE_FIX[1]} 구멍에서 틀 판을 지나 앞으로 {SK_FIX - 2 * K.BOARD_T:g} mm)", at=list(HOLE_FIX)),
    dict(len=SK_MID, count=1, use=f"틀 고정(뒤판의 {HOLE_MID} 구멍에서 판의 볼록한 기둥 속까지)", at=[HOLE_MID]),
]
RINGS = {}
BUY = []

GUIDE = dict(
    principle="웜은 나사처럼 생긴 기어예요. 이 장치는 맞물림 하나로 두 가지 일을 해요. "
              "첫째, 웜 손잡이를 돌리면 나사산이 옆으로 흘러 아래 바퀴(톱니, 곧 이가 20개)를 제자리에서 돌려요. 웜이 20바퀴 돌 때 바퀴는 한 바퀴 돌아요. "
              "둘째, 웜을 세워 둔 채 바퀴 손잡이를 돌리면, 바퀴가 멈춘 나사산을 톱니 막대(랙: 이가 한 줄로 곧게 난 막대)처럼 타고 굴러서 바퀴를 실은 미끄럼대가 옆으로 곧게 가요. "
              "바퀴가 톱니 1개만큼 돌면 미끄럼대는 나사산 하나 간격(약 13 mm)만큼 가요. "
              "웜은 나사산이 아주 눕게 감겨 있어서 바퀴 쪽에서 밀어도 돌지 않아요. 이것을 「스스로 잠김」이라고 해요. 그래서 둘째 일을 할 때 웜이 제자리를 지켜요. "
              "나사를 깎는 선반에서 칼을 실은 대를 옮길 때 이 원리를 써요.",
    steps=[
        f"꼬치를 잘라요. {SK_CAP} mm 2개, {PIN_LEN} mm 2개, {WK_LEN} mm 1개, {SK_FIX} mm 2개, {SK_MID} mm 1개예요. 자른 끝은 사포로 다듬어요.",
        "책상 위에서 미끄럼대를 틀의 레일(틀 판에 붙은 가로 막대 두 줄)에 끼워요. 미끄럼대의 좁은 홈 두 줄이 틀 판 쪽, 작은 꼬치 구멍이 오른쪽을 보게 들고, "
        "틀 오른쪽 끝에서 레일 머리 두 개에 구멍을 맞춰 가운데까지 밀어요.",
        f"미끄럼대가 끼워진 틀의 판을 뒤판 앞면에 대고, 판의 볼록한 기둥을 {HOLE_MID} 에, 판의 작은 구멍 둘을 {HOLE_FIX[0]}·{HOLE_FIX[1]} 에 맞춰요. "
        f"{SK_MID} mm 꼬치를 뒤에서 {HOLE_MID} 로, {SK_FIX} mm 꼬치 2개를 뒤에서 {HOLE_FIX[0]}·{HOLE_FIX[1]} 로 끝까지 밀어 넣어요. "
        f"{HOLE_FIX[0]}·{HOLE_FIX[1]} 꼬치 끝은 판 앞으로 {SK_FIX - 2 * K.BOARD_T:g} mm 나와 미끄럼대를 멈추는 막이가 돼요.",
        "바퀴 뒤의 굵은 축을 앞에서 미끄럼대 가운데 구멍에 끝까지 밀어 넣어요. 바퀴의 꼬치 구멍이 앞을 봐요.",
        f"{PIN_LEN} mm 꼬치 하나를 미끄럼대 오른쪽 면의 작은 구멍에 바닥까지 밀어 넣어요(끝이 1 mm 쯤 남아요). 이 꼬치가 바퀴 축 아래의 홈에 걸려 바퀴가 앞으로 빠지지 않아요.",
        "웜을 손잡이가 오른쪽에 오게 들고 위에서 내려, 양 끝의 굴대(웜 양 끝에 달린 가는 막대 부분)를 두 팔의 반달 홈에 얹어요. 나사산이 바퀴 톱니 사이에 들어가야 해요(안 들어가면 바퀴를 조금 돌려요).",
        f"덮개를 반달 홈이 아래를 보고 뒤쪽 다리가 웜 뒤로 가게 하여 두 팔 위에 얹어요. {SK_CAP} mm 꼬치 2개를 뒤에서 {HOLE_CAP[0]}·{HOLE_CAP[1]} 로 밀어 덮개 속 끝까지 넣어요.",
        f"남은 {KNOB_LEN} mm 꼬치를 웜 손잡이 끝 구멍에, {WK_LEN} mm 꼬치를 바퀴 앞면 구멍에 바닥까지 꽂아 손잡이로 써요.",
        "웜 손잡이를 오른쪽에서 보아 반시계 방향으로 돌리면 바퀴가 제자리에서 반시계 방향으로 돌아요. 이번에는 웜을 그대로 두고 바퀴 손잡이를 돌려 봐요. "
        "바퀴가 나사산을 타고 굴러 미끄럼대가 옆으로 가다가 막이 꼬치에 닿아 멈춰요.",
    ],
    ask=[
        "웜 손잡이를 몇 바퀴 돌려야 바퀴가 한 바퀴 돌까요? 바퀴를 톱니 2개만큼 돌리면 미끄럼대는 나사산 몇 개만큼 갈까요?",
        "바퀴를 돌려 미끄럼대를 옮길 때 웜이 따라 돌지 않는 까닭은 무엇일까요? 웜이 아주 미끄러운 재료라면 어떻게 될까요?",
    ],
    simplify=[
        f"바퀴 톱니 수(20개), 한 줄 오른나사, 미끄럼대가 가는 거리(나사산 2개)는 모델(책의 기계를 본뜬 3D 설계)과 같아요. 다만 톱니를 모델보다 크게 했어요(톱니 간격 {P_AX:.1f} mm, 모델은 8.6 mm). "
        f"웜 손잡이를 잡은 손가락이 뒤판에 닿지 않으려면 웜 축이 뒤판에서 {ZW:g} mm 앞에 있어야 하고, 바퀴 손잡이 꼬치 끝은 뒤판에서 60 mm 안이어야 해서 "
        f"바퀴 손잡이를 잡은 손가락이 웜 바로 아래를 지나가요. 이 손가락이 웜에서 12 mm 넘게 떨어지려면 두 축 사이가 넓어야 해요. 그래서 바퀴 지름이 {2 * RG_TIP:.0f} mm(모델 61 mm)로 커졌어요.",
        f"웜을 모델보다 굵게 했어요(웜 가운데에서 바퀴와 맞물리는 곳까지 6.5 mm 에서 {RW:g} mm 로). 굴대(지름 8 mm)를 달 자리가 생기고, 나사산이 더 눕게 감겨서 "
        f"(리드각 = 나사산이 옆으로 기운 각, 모델 12도에서 {math.degrees(LEAD):.1f}도로) 바퀴를 돌려 미끄럼대를 옮길 때 웜이 확실히 서 있어요. 나사 부분 길이는 약 {XC - RW_TIP - XL:.0f} mm 예요(책의 판화, 곧 옛 그림에서는 바퀴 지름의 2배쯤이에요).",
        "판화는 바퀴 축을 받치는 기둥이 바퀴 앞에 있고, 그 아래 받침 블록이 베드(긴 받침 막대)를 타고 가요. 여기서는 바퀴 앞에 아무것도 두지 않았어요(바퀴 손잡이를 잡는 손가락 자리). "
        "대신 바퀴 뒤의 블록(미끄럼대)이 바퀴 축 위아래 20 mm 에 있는 레일 두 줄을 타고 가요. 레일은 틀과 한 몸이라 곧고, 미는 힘이 두 레일 사이를 지나서 서랍처럼 비뚤어져 끼이지 않아요. "
        "틀을 뒤판에 거는 꼬치 둘이 판 앞으로 나와 미끄럼대를 나사산 2개 거리에서 멈춰요.",
        "판화에는 웜 축받이와 손잡이가 없어요. 틀에 웜을 얹는 두 팔과 덮개를 달고, 웜 오른쪽 끝에 손잡이를 한 몸으로, 바퀴 앞면에 손잡이 꼬치 구멍을 냈어요.",
        "모델은 웜을 돌리는 때와 바퀴를 돌리는 때를 번갈아 저절로 보여 주고, 웜을 돌리는 동안 미끄럼대를 한쪽 끝에 세워 둬요. 여기서는 손으로 하나씩 돌려요. 웜을 돌릴 때 미끄럼대는 있던 자리에 그대로 있어요(책의 설명도 「웜을 돌리면 바퀴가 돌고, 또는 바퀴를 돌리면 미끄럼대가 간다」예요).",
        f"웜 축과 바퀴 가운데 면을 뒤판 앞면에서 {ZW:g} mm 앞(모델은 20 mm)으로 옮겼어요. 옆에서 도는 웜 손잡이를 잡은 손가락이 뒤판에 닿지 않게 하려고요.",
        "웜 나사산의 두 옆면 기울기가 달라요(오른쪽 45도, 왼쪽 20도). 웜을 세워서 서포트(출력할 때 허공을 받쳐 주는 가는 기둥) 없이 뽑으려면 아래를 보는 오른쪽 옆면이 수평에서 45도보다 눕지 않아야 하기 때문이에요. "
        "바퀴 톱니는 이 웜으로 깎은 모양이고, 바퀴가 앞뒤로 조금 어긋나도 걸리지 않게 칼을 앞뒤로 옮기며 깎았어요.",
    ],
    note="웜은 세워서, 나머지는 넓은 면을 바닥에 놓고 모두 서포트(출력할 때 허공을 받쳐 주는 가는 기둥) 없이 뽑아요. 층 높이 0.16 mm 쯤, 벽 3겹(바깥 테두리 3줄) 이상을 권해요. "
         "바퀴와 틀은 커서 채움(속을 채우는 정도)을 낮게 해도 돼요. 웜은 높이가 124 mm 로 길어서 브림(바닥에 넓게 깔리는 얇은 테두리)을 켜요. "
         "톱니 사이에는 일부러 틈을 두었어요. 웜을 잡고 바퀴를 손으로 흔들면 2.4도쯤(바퀴 톱니 자리에서 1.8 mm 쯤) 놀아요. 축과 레일의 틈 때문에 바퀴가 조금 기울거나 밀려도 톱니가 걸리지 않게 하려고 둔 틈이에요. "
         "그래서 돌리는 방향을 바꾸면 손잡이가 한동안 헛돌아요(이것을 「헛도는 각」이라고 해요). 웜 손잡이는 50도쯤 헛돈 뒤에야 바퀴가 따라오고(바퀴가 노는 2.4도의 20배예요), 바퀴 손잡이는 2.4도쯤 헛돈 뒤에야 미끄럼대가 움직여요. "
         "뻑뻑하면 굴대와 레일에 연필심 가루를 조금 묻혀요. 손잡이는 돌리기만 하고 옆으로 밀지 않아요.",
)


# ═════════════════ 검사 도우미 ═════════════════
def mesh_overlap(theta, xs, dphi=0.0, wdy=0.0, wdz=0.0, gdy=0.0, gdz=0.0, tilt=0.0, car=(0.0, 0.0, 0.0)):
    g = place_wheel(gear_top(), phi_of(theta, xs) + dphi, xs, gdy, gdz, tilt, car)
    return vol(g ^ worm_teeth_asm(theta, wdy, wdz))


def free_side(theta, xs, sgn, lim=3.0, it=9, **kw):
    if mesh_overlap(theta, xs, sgn * lim, **kw) < 1e-4:
        return None
    lo, hi = 0.0, lim
    for _ in range(it):
        mid = (lo + hi) / 2
        if mesh_overlap(theta, xs, sgn * mid, **kw) < 1e-4:
            lo = mid
        else:
            hi = mid
    return lo


def overhang_layers(m, dz=0.3, allow=1.0):
    top = m.bounding_box()[5]
    prev = K.D.man_slice(m, dz / 2)
    worst, at = 0.0, 0.0
    z = dz / 2 + dz
    while z < top - 0.05:
        cur = K.D.man_slice(m, z)
        a = cur.difference(prev.buffer(dz * allow + 0.03, 16)).area
        if a > worst:
            worst, at = a, z
        prev = cur
        z += dz
    return worst, at


def _hole_near(sec, x, y):
    holes = [Polygon(r) for p in K.D.polys(sec) for r in p.interiors]
    h = min(holes, key=lambda g: g.distance(Point(x, y)))
    x0, y0, x1, y1 = h.bounds
    return (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0


def _bore_measure(sx=1):
    m = frame_asm() + cap_asm()
    cut = tf(m, [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, -sx * (ARM_OUT - 1.0)]])     # (y, z, x − 55): 원뿔 자리가 굴대 구멍보다 좁은 곳
    yc, zc, dy, dz = _hole_near(K.D.man_slice(cut, 0.0), YW, ZW)
    return yc, zc - (dz - dy) / 2, dy


def _count_arcs(geom, r, n=7200):
    ring = LineString([(r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n)) for k in range(n + 1)])
    seg = ring.intersection(geom)
    return len([g for g in getattr(seg, "geoms", [seg]) if not g.is_empty and g.length > 0.05])


def _tip_widths():
    gw = []
    for h in (G_Z0L + 0.2, -2.0, 0.0, 2.0, G_Z1L - 0.2):
        sec = K.D.man_slice(gear_teeth(), h)
        r = RG_TIP - 0.05
        ring = LineString([(r * math.cos(math.radians(54 + 72 * k / 3000)), r * math.sin(math.radians(54 + 72 * k / 3000))) for k in range(3001)])
        seg = ring.intersection(sec)
        gw += [g.length for g in getattr(seg, "geoms", [seg]) if not g.is_empty and 0.1 < g.length < 8]
    m = tf(worm_teeth(), [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]])
    sec = K.D.man_slice(m, 0.0)
    seg = LineString([(-30, RW_TIP - 0.05), (30, RW_TIP - 0.05)]).intersection(sec)
    ww = [g.length for g in getattr(seg, "geoms", [seg]) if not g.is_empty]
    seg = LineString([(-30, RW_ROOT + 0.05), (30, RW_ROOT + 0.05)]).difference(sec)
    land = [g.length for g in getattr(seg, "geoms", [seg]) if not g.is_empty and g.length < 8]
    return min(gw), max(gw), min(ww), min(land)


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


def shaft_stress():
    """웜 손잡이 꼬치 끝을 옆으로 10 N 밀 때 팔 바깥 면 ~ 손잡이 몸 사이 굴대(실제 단면)"""
    tip = KNOB_X0 + KNOB_LEN
    W = worm_local()
    best = None
    x = ARM_OUT
    while x <= CR_X0 - 0.05 + 1e-9:
        s = K.D.man_slice(tf(W, [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, -x]]), 0.0)
        z = _modulus(s)
        sig = PUSH_N * (tip - x) / z
        if best is None or sig > best["sigma"]:
            best = dict(sigma=sig, x=x, d=s.bounds[2] - s.bounds[0], arm=tip - x, Z=z)
        x += 0.1
    return best


def thrust_force():
    """웜 손잡이에 10 N(반지름 18) — 바퀴가 꽉 막혔다고 치고 마찰 없이 계산한 웜 축 방향 힘(가장 큰 값)"""
    return PUSH_N * KNOB_R / (RW * math.tan(LEAD))


def axle_stress():
    """바퀴 축(세워 뽑아 층이 축을 가로지름): 미끄럼대 구멍 앞 끝에서 구멍 뒤 끝까지 굽힘이 0 으로 줄어드는 받침(구멍 앞·뒤 모서리) 모형.
    경우 1: 바퀴 손잡이 꼬치 끝을 옆으로 10 N. 경우 2: 웜 손잡이 10 N 으로 바퀴 이를 밀 때(바퀴가 막힘, 가장 큰 축 방향 힘이 바퀴 이에).
    축을 0.25 mm 마다 실제 입체에서 잘라 단면 계수를 잼"""
    W = wheel_local().translate((0, 0, ZW))
    cases = [("바퀴 손잡이를 옆으로 10 N", PUSH_N, ZW + G_Z1L - WK_BITE + WK_LEN), ("웜 손잡이 10 N 으로 바퀴 이를 밂", thrust_force(), ZW)]
    b = BORE_Z1 - BORE_Z0
    best = None
    z = AX_Z0 + 0.2
    while z <= ZW + G_Z0L - 0.2:
        s = K.D.man_slice(W, z)
        s = s.intersection(circ(AX_R + 0.5, 64))
        Zm = _modulus(s)
        for nm, F, zf in cases:
            Mf = F * (zf - BORE_Z1)
            M = Mf * (z - BORE_Z0) / b if z < BORE_Z1 else F * (zf - z)
            sig = M / Zm
            if best is None or sig > best["sigma"]:
                best = dict(sigma=sig, z=z, d=2 * math.sqrt(s.area / math.pi), case=nm, M=M, F=F)
        z += 0.25
    return best


def arm_stress():
    """웜이 옆으로 미는 힘(thrust_force)이 팔을 굽힘(틀은 판을 바닥에 놓고 뽑아 층이 팔을 가로지름). 팔을 1 mm 마다 실제 입체에서 잘라 잼"""
    F = thrust_force()
    arm = frame_asm() ^ bx(ARM_IN - 0.01, ARM_OUT + 0.01, ARM_Y0 - 1, YW + 1, 0.0, ARM_Z1)
    best = None
    z = PL_T
    while z < ZW - RW_ROOT - 0.5:
        s = K.D.man_slice(arm, z)
        Zm = _modulus(s)
        sig = F * (ZW - z) / Zm
        if best is None or sig > best["sigma"]:
            best = dict(sigma=sig, z=z, Z=Zm, F=F)
        z += 1.0
    seat = (math.pi * ((RW_ROOT) ** 2 - BORE_R ** 2)) * math.sqrt(2)
    return best, F / seat


def _worm_axial(holder, lim=2.0):
    """웜을 왼쪽·오른쪽으로 밀어 틀·덮개에 닿을 때까지(실제 입체)"""
    out = []
    for sgn in (-1, 1):
        lo, hi = 0.0, lim
        for _ in range(14):
            mid = (lo + hi) / 2
            if ov(worm_asm(0.0).translate((sgn * mid, 0, 0)), holder) > 1e-4:
                hi = mid
            else:
                lo = mid
        out.append(lo)
    return out


def _wheel_unbalance():
    """바퀴(+ 손잡이 꼬치 구멍·살 빼기) 무게중심이 축에서 벗어난 거리(실제 입체)"""
    import trimesh
    tm = trimesh.Trimesh(**{k: v for k, v in zip(("vertices", "faces"), (lambda m_: (m_.vert_properties[:, :3], m_.tri_verts))(wheel_local().to_mesh()))})
    c = tm.center_mass
    return math.hypot(c[0], c[1])


def finger(x0, x1, axis, c1, c2):
    """손가락 굵기 원기둥(지름 16): axis = 'x' 이면 (y, z) = (c1, c2), 'z' 이면 (x, y) = (c1, c2)"""
    if axis == "x":
        return cyl_x(c1, c2, x0, x1, FINGER_D / 2, seg=48)
    return cyl_z(c1, c2, x0, x1, FINGER_D / 2, 48)


def stop_travel():
    """미끄럼대를 실제 입체로 좌우로 밀어 막이 꼬치(G7·O7)에 닿을 때까지의 자리(x)"""
    S = statics()
    F = S["skF0"] + S["skF1"]

    def hit(x):
        return ov(carriage_asm(x), F) > 1e-4
    out = []
    for sgn in (-1, 1):
        lo, hi = 0.0, 30.0
        for _ in range(22):
            mid = (lo + hi) / 2
            if hit(sgn * mid):
                hi = mid
            else:
                lo = mid
        out.append(sgn * lo)
    return out


def pin_play():
    """바퀴를 앞·뒤로 밀어 멈춤 꼬치에 닿을 때까지(실제 입체)"""
    P = pin_asm(0.0)
    out = []
    for sgn in (1, -1):
        lo, hi = 0.0, 4.0
        for _ in range(16):
            mid = (lo + hi) / 2
            if ov(wheel_asm(0.0, 0.0, dz=sgn * mid), P) > 1e-4:
                hi = mid
            else:
                lo = mid
        out.append(lo)
    return out


# ═════════════════ 검사 ═════════════════
MU_PLA = 0.15                    # 출력한 PLA 끼리 가장 미끄러운 마찰 계수(스스로 잠김을 볼 때)
MU_JAM = 0.5                     # 끼임을 볼 때 쓰는 큰 마찰 계수(기준: 끼이기 시작하는 마찰 계수가 이것의 1.4배 이상)


def _sec_hole(m, plane, at):
    """plane: (y, z) 단면을 x = plane 에서 자름. at = (y, z) 가까운 구멍 → (가운데 y, 가운데 z(눈물 꼭지 빼고), 지름)"""
    cut = tf(m, [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, -plane]])
    yc, zc, dy, dz = _hole_near(K.D.man_slice(cut, 0.0), *at)
    return yc, zc - (dz - dy) / 2, dy


def _rail_meas(m, x, y, void):
    """x 에서 자른 (y, z) 단면의 레일 머리(void=False) 또는 미끄럼대 레일 구멍(void=True): (가운데 y, 둥근 머리 가운데 z, 폭)"""
    cut = tf(m, [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, -x]])
    sec = K.D.man_slice(cut, 0.0)
    win = box(y - 4.5, Z_RAIL - 1.5, y + 4.5, Z_RAIL + 4.5)
    g = win.difference(sec) if void else win.intersection(sec)
    g = max(K.D.polys(g), key=lambda p_: p_.area)
    y0, _, y1, z1 = g.bounds
    return (y0 + y1) / 2, z1 - (y1 - y0) / 2, y1 - y0


def _gaps_far(a, b, lim=5.0):
    return float(a.min_gap(b, lim))


def check():
    rows = []
    S = statics()
    # 1 축 자리(잘라서 잼)
    yw, zw, dw = _bore_measure(1)
    ywl, zwl, _ = _bore_measure(-1)
    ax_x, ax_y, ax_d, _ = _hole_near(K.D.man_slice(carriage0(), PIV_Z), 0.0, YC)
    rc = [_rail_meas(carriage0(), 0.0, y, True) for y in Y_RAIL]
    rf = [_rail_meas(frame_asm(), x_, y, False) for x_ in (-50.0, 0.0, 50.0) for y in Y_RAIL]
    names = HOLE_FIX + (HOLE_MID,) + HOLE_CAP
    ok_names = all(K.name_of(*K.hole(h)) == h for h in names) and K.hole(HOLE_CAP[1]) == (CAP_X, CAP_HOLE_Y)
    rail_off = max(max(abs(a[0] - b[0]), abs(a[1] - b[1])) for a, b in zip(rc * 3, rf))
    rail_gap = min(a[2] - b[2] for a, b in zip(rc * 3, rf)) / 2
    cd_meas = yw - (ax_y + (rf[0][0] - rc[0][0]))
    rows.append(K.row("축 자리: 웜 축은 틀 팔 홈 + 덮개, 바퀴 축은 미끄럼대 구멍, 미끄럼대는 틀에 붙은 레일 두 줄(모두 잘라서 잼)",
                      ok_names and abs(yw - YW) < 0.05 and abs(zw - ZW) < 0.05 and abs(dw - 2 * BORE_R) < 0.06 and abs(ywl - yw) < 1e-6 and abs(zwl - zw) < 1e-6
                      and abs(ax_y - YC) < 0.05 and abs(ax_x) < 0.05 and abs(ax_d - 2 * AX_BORE) < 0.06 and rail_off < 0.05 and abs(rail_gap - C_RAIL) < 0.03 and abs(cd_meas - CD) < 0.05,
                      f"틀 고정 {HOLE_FIX[0]}·{HOLE_FIX[1]}·{HOLE_MID}, 덮개 {HOLE_CAP[0]}·{HOLE_CAP[1]}. 웜 굴대 구멍 가운데: 뒤판 앞 {zw:.2f} mm, 높이 {yw:.2f}, 위아래 {dw:.2f}(굴대 {2 * J_R:g} + 틈). "
                      f"미끄럼대 바퀴 축 구멍 가운데 높이 {ax_y:.2f}, 지름 {ax_d:.2f}(축 {2 * AX_R:g} + 틈). 틀 레일 머리(왼끝·가운데·오른끝)와 미끄럼대 레일 구멍 가운데가 서로 {rail_off:.3f} mm 안에서 맞음"
                      f"(높이 {rc[0][0]:.1f}·{rc[1][0]:.1f}, 뒤판 앞 {rc[0][1]:.1f}), 틈 한쪽 {rail_gap:.2f}. "
                      f"두 축 사이 {cd_meas:.2f} mm(설계 {CD:g} = 바퀴 {RG:g} + 웜 {RW:g}), 두 축은 직각"))
    # 2 웜을 돌리면 바퀴가 돎(속도 비, 방향)
    n_teeth = _count_arcs(K.D.man_slice(gear_teeth(), 0.0), RG_TIP - 0.1)
    top = K.D.man_slice(tf(_long_cutter(), [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]), 0.0)
    crossings = len([g for g in getattr(LineString([(-3 * P_AX, RW), (3 * P_AX, RW)]).intersection(top), "geoms", []) if g.length > 0.1])
    starts = round(crossings / 6)
    ths = [45.0 * k for k in range(9)]
    sides = [(free_side(t, 0.0, +1), free_side(t, 0.0, -1)) for t in ths]
    eng = all(a is not None and b is not None for a, b in sides)
    mids = [phi_of(t, 0.0) + (a - b) / 2 for t, (a, b) in zip(ths, sides)] if eng else [0.0]
    turn = mids[-1] - mids[0] if eng else 0.0
    dev = max(abs(m - phi_of(t, 0.0) - (mids[0] - phi_of(0, 0.0))) for t, m in zip(ths, mids)) if eng else 9
    rows.append(K.row("웜을 돌리면 바퀴가 제자리에서 돎: 웜 1바퀴 = 바퀴 이 1개(20 : 1), 오른쪽에서 보아 반시계로 돌리면 바퀴도 앞에서 보아 반시계",
                      n_teeth == NG and starts == 1 and eng and abs(turn - 360.0 / NG) < 0.05 and dev < 0.08,
                      f"바퀴 이 {n_teeth}개(잘라서 셈), 웜 나사산 {starts}줄(6 피치에 {crossings}번). 미끄럼대를 세워 두고 웜을 45도씩 한 바퀴(9곳) 돌리며 바퀴가 실제로 노는 범위의 가운데를 재면 "
                      f"바퀴가 앞에서 보아 반시계로 {turn:.3f}도 돌아요(이 하나 = {360 / NG:g}도){'' if turn > 0 else ' — 방향이 거꾸로'}. 곧은 비례에서 벗어난 것 최대 {dev:.3f}도"))
    # 3 웜을 세워 두고 바퀴를 돌리면 미끄럼대가 곧게 감(랙처럼), 막이 꼬치에서 멈춤
    xss = [XS_L + TRAVEL * k / 4 for k in range(5)]
    sides3 = [(free_side(0.0, x, +1), free_side(0.0, x, -1)) for x in xss]
    eng3 = all(a is not None and b is not None for a, b in sides3)
    mids3 = [phi_of(0.0, x) + (a - b) / 2 for x, (a, b) in zip(xss, sides3)] if eng3 else [0.0]
    turn3 = mids3[-1] - mids3[0] if eng3 else 0.0
    dev3 = max(abs(m - phi_of(0.0, x) - (mids3[0] - phi_of(0.0, XS_L))) for x, m in zip(xss, mids3)) if eng3 else 9
    st_l, st_r = stop_travel()
    trav = st_r - st_l
    rows.append(K.row("웜을 세워 두고 바퀴를 돌리면 미끄럼대가 곧게 감: 바퀴 36도(이 2개) = 미끄럼대 나사산 2개, 막이 꼬치에서 멈춤(입체로 밀어 잼)",
                      eng3 and abs(turn3 - math.degrees(TRAVEL / RG)) < 0.1 and dev3 < 0.08 and abs(trav - TRAVEL) < 0.05 and abs(st_l + st_r) < 0.05,
                      f"미끄럼대를 실제 입체로 밀면 왼쪽 {st_l:.2f}, 오른쪽 {st_r:.2f} 에서 막이 꼬치({HOLE_FIX[0]}·{HOLE_FIX[1]})에 닿아 {trav:.2f} mm 가요(나사산 2개 = {TRAVEL:.2f}). "
                      f"웜을 세운 채 미끄럼대를 왼끝에서 오른끝까지 5곳에 두고 바퀴가 노는 범위의 가운데를 재면 바퀴가 {turn3:.2f}도 돌아요(구르는 거리 ÷ 반지름 = {math.degrees(TRAVEL / RG):.2f}도). "
                      f"곧은 비례에서 벗어난 것 최대 {dev3:.3f}도. 5곳 모두 양쪽 이가 닿아(물림) 행정 끝에서도 나사산이 바퀴 이를 잡아요"))
    # 4 이 하나가 지나가는 동안 촘촘히(웜 쪽)
    worst4, gaps4 = 0.0, []
    for xs in (XS_L, XS_R):
        for k in range(36):
            th = 10.0 * k + 1.5
            a = place_wheel(gear_top(), phi_of(th, xs), xs)
            b = worm_teeth_asm(th)
            worst4 = max(worst4, vol(a ^ b))
            if k % 4 == 0:
                gaps4.append(a.min_gap(b, 2.0))
    plays = [a + b for a, b in sides + sides3] if eng and eng3 else [9]
    rows.append(K.row("웜을 돌리는 동안 이가 겹치지 않음: 이 하나가 지나가는 웜 1바퀴를 10도씩(36곳), 미끄럼대 왼끝·오른끝 두 자리에서",
                      worst4 <= 0.01 and min(gaps4) >= 0.15 and max(plays) <= 3.0,
                      f"실제 입체로 72곳 겹친 부피 최대 {worst4:.5f} 세제곱 mm, 그중 18곳에서 잰 이 옆면 사이 가장 가까운 틈 {min(gaps4):.3f}~{max(gaps4):.3f} mm. "
                      f"웜을 잡고 바퀴를 흔들면 {min(plays):.2f}~{max(plays):.2f}도 놀아요(바퀴 피치원에서 {math.radians(min(plays)) * RG:.2f}~{math.radians(max(plays)) * RG:.2f} mm)"))
    # 5 바퀴를 돌리는 동안 촘촘히(미끄럼대 쪽)
    worst5, gaps5 = 0.0, []
    for k in range(49):
        xs = XS_L + TRAVEL * k / 48
        a = place_wheel(gear_top(), phi_of(0.0, xs), xs)
        b = worm_teeth_asm(0.0)
        worst5 = max(worst5, vol(a ^ b))
        if k % 6 == 0:
            gaps5.append(a.min_gap(b, 2.0))
    rows.append(K.row("바퀴를 돌려 미끄럼대가 가는 동안 이가 겹치지 않음: 행정 전체(이 2개)를 0.56 mm 씩 49곳",
                      worst5 <= 0.01 and min(gaps5) >= 0.15,
                      f"웜을 세운 채 바퀴가 나사산을 타고 구르는 자리 49곳에서 겹친 부피 최대 {worst5:.5f} 세제곱 mm, 그중 9곳에서 잰 가장 가까운 틈 {min(gaps5):.3f} mm"))
    # 6 틈만큼 밀리고 기운 자세(굴대 틈, 축 구멍 틈의 앞뒤 끝, 앞뒤 놀음, 레일 두 줄의 틈을 실제로 가능한 조합으로)
    c_ = C_RAIL
    Lb = BORE_Z1 - BORE_Z0
    Lr = Y_RAIL[1] - Y_RAIL[0]

    def pp(wy=0.0, wz=0.0, yf=0.0, yb=0.0, ax=0.0, zlo=0.0, zhi=0.0, cy=0.0):
        """wy·wz 웜 굴대 틈, yf·yb 바퀴 축이 구멍 앞 끝·뒤 끝에서 위아래로 밀린 양, ax 앞뒤 놀음, zlo·zhi 레일 아래·위 줄에서 앞뒤로 밀린 양, cy 위아래"""
        s_ = (yf - yb) / Lb
        return dict(wdy=wy, wdz=wz, gdy=(yf + yb) / 2, gdz=ax, tilt=math.degrees(-math.asin(s_)),
                    car=(cy, (zlo + zhi) / 2, math.degrees(math.asin((zhi - zlo) / Lr))))
    worst6, wn6, n6 = 0.0, "", 0
    for yf, yb in ((0.2, -0.2), (-0.2, 0.2), (0.2, 0.2)):
        for zlo, zhi in ((c_, -c_), (-c_, c_), (c_, c_), (-c_, -c_)):
            for wz in (-0.2, 0.2):
                for ax in (-AX_PLAY, AX_PLAY):
                    for th0 in (0.0, 180.0):
                        th = th0 + 23.0 * (n6 % 8)
                        xs = (XS_L, 0.0, XS_R)[n6 % 3]
                        v = mesh_overlap(th, xs, **pp(-0.2, wz, yf, yb, ax, zlo, zhi, c_))
                        n6 += 1
                        if v > worst6:
                            worst6, wn6 = v, f"축 구멍 앞 {yf:+g}·뒤 {yb:+g}, 레일 {zlo:+g}·{zhi:+g}, 앞뒤 놀음 {ax:+g}"
    up = U_NEED
    farkw = pp(0.2, 0.0, -0.2, 0.2, 0.0, -c_, c_, -c_)
    far = [(free_side(t, x, +1, lim=6.0, **farkw), free_side(t, x, -1, lim=6.0, **farkw)) for t, x in ((0.0, XS_L), (90.0, 0.0), (180.0, XS_R))]
    far_ok = all(a is not None and b is not None for a, b in far)
    rows.append(K.row("틈만큼 밀리고 기운 자세에서도 겹치지 않고, 가장 멀어져도 물림(실제로 가능한 틈 조합)",
                      worst6 <= 0.01 and far_ok and up + 0.2 <= TIP_CLR + 1e-9,
                      f"웜 굴대 틈 0.2, 바퀴 축이 구멍(길이 {Lb:g}) 앞뒤 끝에서 0.2 씩 밀려 {math.degrees(0.4 / Lb):.2f}도까지 기욺, 앞뒤 놀음 {AX_PLAY:g}, 레일 두 줄(사이 {Lr:g})에서 앞뒤로 {c_:g} 씩 밀려 "
                      f"미끄럼대가 {math.degrees(2 * c_ / Lr):.2f}도까지 구름 — 두 축이 가장 가까운 쪽으로 몬 {n6}가지 자세를 실제 입체로 재어 겹친 부피 최대 {worst6:.5f} 세제곱 mm"
                      f"{(' (' + wn6 + ')') if worst6 > 0 else ''}. 두 축이 가장 가까워지는 양 {up:.2f} mm(바퀴 이끝과 웜 뿌리 틈 {TIP_CLR:g} 에서 {TIP_CLR - up:.2f} 남음, 바퀴 이는 칼을 바퀴 쪽으로 {UR:.2f} mm 까지 옮기며 깎음). "
                      + (f"반대로 가장 멀어져도 바퀴가 노는 각 {max(a + b for a, b in far):.2f}도 이하로 늘 물림" if far_ok else "멀어지면 안 물리는 자세 있음")
                      + f". 바퀴 이는 칼을 앞뒤로 {DZ:.1f} mm 씩 옮겨 깎았어요(이끝에서 앞뒤 어긋남 합 {DZ_NEED:.2f})"))
    # 7 스스로 잠김
    lam = LEAD
    an = [math.atan(math.tan(a) * math.cos(lam)) for a in (A_L, A_R)]
    mu_need = [math.tan(lam) * math.cos(a) for a in an]
    rho = [math.atan(MU_PLA / math.cos(a)) for a in an]
    eta_b = [math.tan(lam - r) / math.tan(lam) for r in rho]
    eta_f = [math.tan(lam) / math.tan(lam + r) for r in rho]
    rows.append(K.row("스스로 잠김: 바퀴를 돌려도 웜은 돌지 않아 미끄럼대만 감", lam < min(rho) and max(mu_need) < MU_PLA and max(eta_b) < 0,
                      f"리드각(나사산이 옆으로 기운 각) {math.degrees(lam):.2f}도(웜 반지름 {RW:g} mm, 한 바퀴에 {P_AX:.2f} mm). 잠기려면 마찰 계수가 {max(mu_need):.3f} 보다 크면 돼요"
                      f"(옆면 20도 {mu_need[0]:.3f}, 45도 {mu_need[1]:.3f}). PLA 끼리 0.2~0.35, 가장 미끄러운 {MU_PLA:g} 로 쳐도 마찰로 버티는 각 {math.degrees(min(rho)):.1f}도가 리드각보다 커요. "
                      f"바퀴로 웜을 돌리는 효율 {max(eta_b) * 100:.0f} 퍼센트(0 아래라서 웜은 안 돎), 웜으로 바퀴를 돌리는 효율 {min(eta_f) * 100:.0f}~{max(eta_f) * 100:.0f} 퍼센트"))
    # 8 이 모양
    gmin, gmax, wtip, land = _tip_widths()
    rows.append(K.row("이 모양: 이끝 두께 0.8 mm 이상, 이뿌리 틈", gmin >= 0.8 and wtip >= 0.8 and land > 0.5 and TIP_CLR >= 0.8,
                      f"바퀴 이끝 두께 {gmin:.2f}~{gmax:.2f} mm(앞뒤 5곳 단면), 웜 이끝 두께 {wtip:.2f} mm(축 단면), 웜 이뿌리 바닥 폭 {land:.2f}. 웜 이끝과 바퀴 이뿌리 사이 {CD - RW_TIP - RG_ROOT:.2f}, 바퀴 이끝과 웜 뿌리 사이 {TIP_CLR:g} mm"))
    # 9 부품 겹침(한 주기 여러 자세)
    worst, where = 0.0, ""
    for th in (0.0, 90.0, 180.0, 270.0):
        for xs in (XS_L, 0.0, XS_R):
            mv = movers(th, xs)
            nm_ = list(mv)
            for i, a in enumerate(nm_):
                for b in nm_[i + 1:]:
                    if {a, b} == {"wheel", "worm"}:
                        continue                      # 이끼리는 4~6 에서 이 테로 촘촘히 잼
                    v = ov(mv[a], mv[b])
                    if v > worst:
                        worst, where = v, f"{KO[a]}와 {KO[b]}, 웜 {th:g}도·미끄럼대 {xs:+.1f}"
                for nm, s in S.items():
                    v = ov(mv[a], s)
                    if v > worst:
                        worst, where = v, f"{KO[a]}와 {KO[nm]}, 웜 {th:g}도·미끄럼대 {xs:+.1f}"
    holder = S["frame"] + S["cap"]
    for dy in (-0.2, 0.2):
        for th in (0.0, 120.0, 240.0):
            v = ov(worm_asm(th, dy=dy), holder)
            if v > worst:
                worst, where = v, f"웜(위아래 {dy:+g} mm)과 틀·덮개"
    roll = math.degrees(math.asin(2 * c_ / Lr))
    for xs in (XS_L, XS_R):
        for c in ((0.0, 0.0, roll), (0.0, 0.0, -roll), (c_, 0.0, 0.0), (-c_, 0.0, 0.0), (0.0, c_, 0.0), (0.0, -c_, 0.0)):
            for nm in ("frame", "skF0", "skF1"):
                v = ov(carriage_asm(xs, c) + pin_asm(xs, car=c), S[nm])
                if v > worst:
                    worst, where = v, f"미끄럼대(틈만큼 밀림·구름)와 {KO[nm]}"
    rows.append(K.row("부품 겹침 0: 웜 4각도 × 미끄럼대 왼끝·가운데·오른끝(12자세)에서 모든 부품 짝, 웜이 굴대 틈만큼 위아래로, 미끄럼대가 레일 틈만큼 밀리고 구른 자세 포함",
                      worst <= 0.01, f"가장 큰 겹침 {worst:.4f} 세제곱 mm {where}".rstrip()))
    # 10 조립 길
    pw, pwhere = 0.0, ""

    def chk(m, others_, what):
        nonlocal pw, pwhere
        for nm, mb in others_.items():
            v = ov(m, mb)
            if v > pw:
                pw, pwhere = v, f"{what} {KO[nm]}와"
    F0 = S["frame"]
    for x0 in (0.0, 3.0, 10.0, 20.0, 35.0, 50.0, 70.0, 90.0, 110.0):
        chk(carriage_asm(x0), dict(frame=F0), f"미끄럼대를 레일 오른쪽 끝에서 끼울 때({x0:g})")
    for d in (0.5, 3.0, 6.0, 9.0, 14.0, 20.0):
        for nm, h, ln in ((f"skF0", HOLE_FIX[0], SK_FIX), ("skF1", HOLE_FIX[1], SK_FIX), ("skM", HOLE_MID, SK_MID)):
            chk(skewer_z(*K.hole(h), ln, -d), dict(frame=F0, car=carriage_asm(0.0)), f"틀 고정 꼬치를 뒤에서 넣을 때({d:g} mm 덜 들어감)")
    stops = dict(frame=F0, skF0=S["skF0"], skF1=S["skF1"], skM=S["skM"])
    ph0 = phi_of(0.0, 0.0)
    for dz in (0.05, 0.5, 2.0, 5.0, 10.0, 18.0, 26.0, 34.0):
        chk(wheel_asm(ph0, 0.0, dz=dz), dict(car=carriage_asm(0.0), **stops), f"바퀴 축을 앞에서 끼울 때({dz:g} mm 앞)")
    for dx in (0.0, 1.0, 5.0, 12.0, 20.0, 30.0, 40.0):
        chk(pin_asm(0.0, dx=dx), dict(car=carriage_asm(0.0), wheel=wheel_asm(ph0, 0.0), **stops), f"멈춤 꼬치를 오른쪽에서 넣을 때({dx:g} mm 덜 들어감)")
    fixed = dict(car=carriage_asm(0.0), wheel=wheel_asm(ph0, 0.0), pin=pin_asm(0.0), **stops)
    for dy in (0.05, 0.3, 0.8, 1.5, 2.5, 4.0, 6.0, 9.0, 14.0, 20.0, 28.0):
        chk(worm_asm(0.0, dy=dy), fixed, f"웜을 위에서 내릴 때({dy:g} mm 위)")
        chk(cap_asm().translate((0, dy, 0)), dict(worm=worm_asm(0.0), **fixed), f"덮개를 위에서 얹을 때({dy:g} mm 위)")
    for d in (0.5, 5.0, 15.0, 30.0, 45.0):
        for i, h in enumerate(HOLE_CAP):
            chk(skewer_z(*K.hole(h), SK_CAP, -d), dict(cap=S["cap"], worm=worm_asm(0.0), **fixed), f"덮개 꼬치를 뒤에서 넣을 때({d:g} mm 덜 들어감)")
    rows.append(K.row("조립 길(입체): 미끄럼대를 레일 오른쪽 끝에서 끼움, 틀 고정 꼬치를 뒤에서, 바퀴 축을 앞에서, 멈춤 꼬치를 오른쪽에서, 웜과 덮개를 위에서, 덮개 꼬치를 뒤에서",
                      pw <= 0.01, f"길마다 여러 곳에서 재어 가장 큰 겹침 {pw:.4f} 세제곱 mm {pwhere}".rstrip()))
    # 11 틈(모두 실제 입체로 잼)
    mvl, mvr = movers(0.0, XS_L), movers(0.0, XS_R)
    holder = S["frame"] + S["cap"]
    g_arm = min(mvl["wheel"].min_gap(S["frame"], 10.0), mvr["wheel"].min_gap(S["frame"], 10.0))
    g_cap = mvl["worm"].min_gap(S["cap"], 3.0)
    ax_l, ax_r = _worm_axial(holder)
    g_crank = min(crank_local().rotate((float(t), 0, 0)).translate((XW, YW, ZW)).min_gap(holder, 5.0) for t in range(0, 360, 30))
    g_crank_w = min(crank_local().rotate((float(t), 0, 0)).translate((XW, YW, ZW)).min_gap(mvr["wheel"], 15.0) for t in range(0, 360, 30))
    wb = [wheel_asm(phi_of(0.0, x), x, dz=-AX_PLAY) for x in (XS_L, XS_R)]
    g_boss = min(w.min_gap(carriage_asm(x), 5.0) for w, x in zip(wb, (XS_L, XS_R)))
    g_board = min(w.min_gap(S["board"], 5.0) for w in wb)
    g_car = min(min(carriage_asm(x).min_gap(S["frame"], 5.0), carriage_asm(x).min_gap(S["board"], 5.0)) for x in (XS_L, 0.0, XS_R))
    gaps = {"바퀴와 틀(미끄럼대 양 끝 자리)": g_arm, "웜과 덮개": g_cap, "웜을 왼쪽으로 밀 때까지": ax_l, "웜을 오른쪽으로 밀 때까지(원뿔 자리)": ax_r, "웜 손잡이와 틀·덮개": g_crank,
            "웜 손잡이와 바퀴": g_crank_w, "바퀴 뒤 돋음과 미끄럼대 앞면(뒤로 놀았을 때)": g_boss, "바퀴 축 뒤끝과 뒤판(뒤로 놀았을 때)": g_board,
            "미끄럼대와 틀·뒤판(레일 틈 포함)": g_car, "바퀴와 바닥판": YC - RG_TIP - K.BASE_TOP, "웜 뒤와 틀 판": mvl["worm"].min_gap(K.prism(plate2d(), 0.0, PL_T), 15.0)}
    rows.append(K.row("움직이는 부품과 다른 부품 사이 틈 0.2 mm 이상(실제 입체로 잼)", min(gaps.values()) >= 0.2 - 1e-6, ", ".join(f"{k} {v:.2f}" for k, v in gaps.items()) + " mm"))
    # 12 웜 손잡이(옆, 손가락)
    tip = KNOB_X0 + KNOB_LEN
    fd, fwh = 9e9, ""
    others = [(k, v) for k, v in S.items()]
    for xs in (XS_L, XS_R):
        for th in range(0, 360, 10):
            mv = movers(float(th), xs)
            yk, zk = YW + KNOB_R * math.cos(math.radians(th)), ZW + KNOB_R * math.sin(math.radians(th))
            fg = finger(tip - FINGER_LEN, tip, "x", yk, zk)
            for nm, m in [(k, v) for k, v in mv.items() if k not in ("worm", "knob")] + others:
                if _bb_lb(fg, m) >= min(fd, 30.0):
                    continue
                d_ = float(fg.min_gap(m, 30.0))
                if d_ < fd:
                    fd, fwh = d_, f"{KO[nm]}(웜 {th}도)"
    bite = CR_X1 - CR_X0 - KNOB_FLOOR
    tip_z = ZW + KNOB_R + K.SKEWER_D / 2
    rows.append(K.row("웜 손잡이: 꼬치 구멍이 축에서 18 mm 이상, 8 mm 이상 물림, 꼬치 끝 뒤판 앞 60 mm 이내, 손가락(지름 16 원기둥이 꼬치 끝 15 mm 를 감쌈)이 다른 부품·뒤판·바닥판에서 12 mm 이상(72자세)",
                      KNOB_R >= 18 and bite >= 8 and tip_z <= 60 and fd >= 12,
                      f"꼬치 구멍이 웜 축에서 {KNOB_R:g} mm, 꼬치 {KNOB_LEN} mm 중 {bite:g} mm 가 손잡이에 물리고 오른쪽으로 {KNOB_LEN - bite:g} mm 나와요. 앞으로 가장 나왔을 때 꼬치가 뒤판 앞 {tip_z:.1f} mm. "
                      f"웜 한 바퀴 36자세 × 미끄럼대 양 끝에서 손가락 원기둥이 가장 가까운 것({fwh})까지 {fd:.1f} mm"))
    # 13 바퀴 손잡이(앞, 손가락)
    wtip = ZW + G_Z1L - WK_BITE + WK_LEN
    wd, wwh = 9e9, ""
    for xs in (XS_L, 0.0, XS_R):
        for k in range(36):
            ph = 10.0 * k
            th = NG * (ph - math.degrees(xs / RG))
            a = math.radians(ph + 90.0)
            xk, yk = xs + WK_R * math.cos(a), YC + WK_R * math.sin(a)
            fg = finger(wtip - FINGER_LEN, wtip, "z", xk, yk)
            mv = dict(worm=worm_asm(th), knob=knob_skewer(th), car=carriage_asm(xs), pin=pin_asm(xs))
            for nm, m in list(mv.items()) + others:
                if _bb_lb(fg, m) >= min(wd, 30.0):
                    continue
                d_ = float(fg.min_gap(m, 30.0))
                if d_ < wd:
                    wd, wwh = d_, f"{KO[nm]}(바퀴 {ph:g}도, 미끄럼대 {xs:+.1f})"
    rows.append(K.row("바퀴 손잡이: 꼬치 구멍이 축에서 18 mm 이상 앞면에, 8 mm 물림, 꼬치 끝 뒤판 앞 60 mm 이내, 손가락이 다른 부품에서 12 mm 이상(108자세)",
                      WK_R >= 18 and WK_BITE >= 8 and wtip <= 60 and wd >= 12,
                      f"바퀴 앞면 구멍이 축에서 {WK_R:g} mm, 꼬치 {WK_LEN} mm 중 {WK_BITE:g} mm 가 물리고 앞으로 {WK_LEN - WK_BITE:g} mm 나와요(끝이 뒤판 앞 {wtip:.1f} mm). "
                      f"바퀴 한 바퀴 36자세 × 미끄럼대 왼끝·가운데·오른끝에서 손가락 원기둥이 가장 가까운 것({wwh})까지 {wd:.1f} mm. 바퀴 앞에는 아무 부품도 없어요"))
    # 14 꼬치
    stick = SK_FIX - 2 * K.BOARD_T
    ok14 = all(s["len"] % 5 == 0 and s["len"] >= 15 for s in SKEWERS) and SK_MID - K.BOARD_T < MID_BOSS_Z - 2 and SK_CAP - K.BOARD_T < ARM_Z1 - 2 \
        and PL_T + stick - CAR_Z0 >= 5 and stick <= 40 and PIN_HOLE >= PIN_LEN - 1.5 and CAR_L / 2 - PIN_HOLE < -_pin_x() / 2
    rows.append(K.row("꼬치 길이(5 mm 단위, 15 mm 이상)·매달린 곳", ok14,
                      f"{HOLE_FIX[0]}·{HOLE_FIX[1]} {SK_FIX} mm: 뒤판과 틀 판(둘 다 꼭 끼는 구멍)을 지나 앞으로 {stick:g} mm 나와 미끄럼대 끝 면에 {PL_T + stick - CAR_Z0:g} mm 걸림(외팔 {stick:g}). "
                      f"{HOLE_MID} {SK_MID} mm: 볼록한 기둥 속 {SK_MID - K.BOARD_T:g}. {HOLE_CAP[0]}·{HOLE_CAP[1]} {SK_CAP} mm: 덮개 속 {SK_CAP - K.BOARD_T:g}(덮개가 끝까지 감쌈). "
                      f"멈춤 꼬치 {PIN_LEN} mm 는 미끄럼대 속 {PIN_HOLE:g} mm(축 가운데를 {CAR_L / 2 - PIN_HOLE:+.1f} 까지 지남), 1 mm 나옴. 웜 손잡이 {KNOB_LEN}, 바퀴 손잡이 {WK_LEN}. "
                      f"길게 쓰는 꼬치가 없어 꼬치가 휘어 있어도 미끄럼대 길에는 상관없음(레일은 틀과 한 몸)"))
    # 15 앞뒤 쌓기
    rows.append(K.row("앞뒤 쌓기: 바퀴 가운데 면 = 웜 축 높이", abs(zw - ZW) < 0.05 and CAR_Z1 < ZW + WK_BOSS_Z0L and AX_Z0 > BORE_Z0 and CAR_Z0 > PL_T,
                      f"뒤판 앞면에서: 틀 판 0~{PL_T:g}, 미끄럼대 {CAR_Z0:g}~{CAR_Z1:g}(레일 머리 {Z_RAIL:g}, 멈춤 꼬치 {Z_PIN:g}), 바퀴 축 {AX_Z0:g}~{ZW + G_Z0L:g}, "
                      f"바퀴 뒤 돋음 {ZW + WK_BOSS_Z0L:g}, 바퀴 {ZW + G_Z0L:g}~{ZW + G_Z1L:g}(가운데 {ZW:g}), 바퀴 손잡이 꼬치 끝 {wtip:g}. 막이 꼬치 끝 {PL_T + stick:g}, 팔·덮개 앞면 {ARM_Z1:g}, "
                      f"덮개 뒤 다리 앞면 {CAP_BR_Z:g}(웜 뒤 {ZW - RW_TIP:.1f}). 틀·덮개 구멍에서 잰 웜 축 {zw:.2f}"))
    # 16 살 두께
    walls = {}
    for nm, m, zs in (("바퀴", wheel_local(), (G_Z0L + 0.5, 0.0, G_Z1L - 0.5, -5.0, Z_PIN - ZW, -20.0, -35.0)), ("미끄럼대", carriage0(), (9.0, Z_PIN, 18.0, Z_RAIL, 28.0)),
                      ("틀", frame_asm(), (3.0, 10.0, 15.0, 21.5, Z_RAIL, 30.0, ZW, 50.0)), ("덮개", cap_asm(), (5.0, 12.0, ZW, 20.0, 45.0))):
        for z in zs:
            mw = K.min_wall(K.D.man_slice(m, z))
            if mw is not None:
                walls[f"{nm}_{z:g}"] = mw
    for nm, m, xs_ in (("미끄럼대", carriage0(), (-CAR_L / 2 + 1.0, -5.0, 0.0, 10.0, CAR_L / 2 - 1.0)), ("틀", frame_asm(), (-50.0, -40.0, 0.0, 40.0, 50.0))):
        for x_ in xs_:
            mw = K.min_wall(K.D.man_slice(tf(m, [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, -x_]]), 0.0))
            if mw is not None:
                walls[f"{nm}_세로{x_:g}"] = mw
    walls.update(웜_이뿌리=RW_ROOT, 웜손잡이_끝=PAD_R - K.FIT_D / 2, 웜손잡이_구멍바닥=KNOB_FLOOR, 바퀴손잡이_구멍바닥=(G_Z1L - WK_BITE) - WK_BOSS_Z0L,
                 바퀴축_홈=axle_profile()[1]["r_bot"], 틀_K11천장=MID_BOSS_Z - (SK_MID - K.BOARD_T + 0.5 + K.FIT_D / 2), 미끄럼대_멈춤꼬치구멍바닥=CAR_L - PIN_HOLE,
                 덮개_구멍위=CAP_Y1 - CAP_HOLE_Y - K.FIT_D / 2, 덮개_구멍아래=CAP_HOLE_Y - K.FIT_D / 2 * math.sqrt(2) - (YW + BORE_R), 덮개_구멍끝=ARM_Z1 - CAP_HOLE_Z1)
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    rows.append(K.row("살 두께 2 mm 이상", wmin >= K.MIN_WALL - 1e-6,
                      f"가장 얇은 곳 {wmin:.2f} mm({wname.replace('_', ' ')}). 부품을 여러 높이·가로 자리에서 잘라 잼({len(walls)}곳), 바퀴 축 홈 바닥 반지름 {axle_profile()[1]['r_bot']:.1f}"))
    # 17 서포트 없이·한 덩어리
    rep, ok_ov = [], True
    pname = {"worm": "웜(손잡이 꼬치 구멍 천장)", "wheel": "바퀴", "carriage": "미끄럼대", "frame": "틀(막힌 구멍 천장)", "cap": "덮개"}
    for p in PARTS:
        m = p["make"]()
        area, at = overhang_layers(m, dz=0.4 if "worm" in p["file"] else 0.3)
        pieces = len(m.decompose())
        rep.append(f"{pname[p['file'][4:-4]]} {area:.0f} 제곱 mm")
        ok_ov &= area < 30.0 and pieces == 1
    rows.append(K.row("서포트 없이 뽑음(층마다 잘라 위층이 45도보다 더 밖으로 나간 곳은 작은 구멍 천장뿐), 부품마다 한 덩어리", ok_ov,
                      "뽑는 자세에서 그런 곳이 가장 큰 층의 넓이: " + ", ".join(rep) + ". 웜은 아래를 보는 옆면·원뿔이 45도, 가로 구멍은 위가 뾰족한 눈물 모양, 바퀴 축 홈 윗벽은 45도"))
    wt = {p["file"][4:-4]: _watertight(p["make"]()) for p in PARTS}
    sz = []
    for p in PARTS:
        b = p["make"]().bounding_box()
        sz.append((p["file"][4:-4], max(b[3] - b[0], b[4] - b[1]), b[5] - b[2], b[2]))
    rows.append(K.row("STL 이 물샐틈없음(저장했다 다시 읽음), 부품이 출력판 안·바닥 z = 0", all(wt.values()) and all(s <= K.BED - 6 and h_ <= K.BED - 6 and abs(z_) < 1e-6 for _, s, h_, z_ in sz),
                      ", ".join(f"{k} {'예' if v else '아니오'}" for k, v in wt.items()) + ". 크기(가로·높이): " + ", ".join(f"{n_} {s:.0f}·{h_:.0f}" for n_, s, h_, _ in sz) + " mm"))
    # 18 구멍 크기
    pp = axle_profile()[1]
    rows.append(K.row("구멍 크기·굴대 틈", K.FIT_D - K.SKEWER_D >= 0.05 and abs(BORE_R - J_R - 0.2) < 1e-9 and abs(AX_BORE - AX_R - 0.2) < 1e-9 and C_RAIL >= 0.2 and C_WEB >= C_RAIL,
                      f"꼬치 지름 {K.SKEWER_D:g}. 틀·덮개·손잡이·멈춤 꼬치 구멍 {K.FIT_D:g}(꼭 끼움). 레일 머리 지름 {2 * RAIL_R:g} 와 미끄럼대 구멍 {2 * (RAIL_R + C_RAIL):g}(한쪽 {C_RAIL:g}, 목 홈은 한쪽 {C_WEB:g}). 웜 굴대 지름 {2 * J_R:g} 와 홈 {2 * BORE_R:g}, "
                      f"바퀴 축 지름 {2 * AX_R:g} 와 미끄럼대 구멍 {2 * AX_BORE:g}(둘 다 한쪽 0.2, 축은 출력 부품과 한 몸). 바퀴 축 홈 바닥 지름 {2 * pp['r_bot']:.1f}"))
    # 19 무대 안
    xs0, xs1 = X_LJ, KNOB_X0 + KNOB_LEN
    ytop = max(YW + KNOB_R + PAD_R, CAP_Y1)
    rows.append(K.row("무대 안(뒤판 가로 안, 바닥판 위)", xs0 > K.BOARD_X[0] and xs1 < K.BOARD_X[1] and YC - RG_TIP > K.BASE_TOP + 10 and ytop < K.BOARD_Y[1],
                      f"뒤판 가운데에서 왼쪽 {-xs0:g} mm(웜 왼 굴대 끝) ~ 오른쪽 {xs1:g} mm(웜 손잡이 꼬치 끝), 바퀴 맨 아래가 책상에서 {YC - RG_TIP:.1f} mm, 맨 위 {ytop:g} mm(뒤판 위 끝 {K.BOARD_Y[1]:g})"))
    # 20 웜 굴대 응력
    sh = shaft_stress()
    rows.append(K.row("웜 손잡이를 옆으로 10 N 밀 때 굴대 층 사이 응력 10 N/mm² 미만(세워 뽑아 층이 굴대를 가로지름)", sh["sigma"] < SIG_MAX,
                      f"팔 바깥 면 ~ 손잡이 몸 사이 굴대를 실제 입체에서 잘라 가장 가는 곳 지름 {sh['d']:.2f} mm(단면 계수 {sh['Z']:.1f}), 손이 닿는 꼬치 끝까지 {sh['arm']:.1f} mm, 응력 {sh['sigma']:.1f} N/mm². "
                      f"돌리는 힘(10 N × 반지름 {KNOB_R:g})으로 비틀리는 응력 {16 * PUSH_N * KNOB_R / (math.pi * (2 * J_R) ** 3):.1f}"))
    # 21 바퀴 축 응력
    ax = axle_stress()
    rows.append(K.row("바퀴 축 층 사이 응력 10 N/mm² 미만(바퀴 손잡이를 옆으로 10 N, 웜 손잡이 10 N 으로 막힌 바퀴를 밀 때)", ax["sigma"] < SIG_MAX,
                      f"축을 0.25 mm 마다 실제 입체에서 잘라(멈춤 꼬치 홈 포함) 구멍 앞 모서리에서 뒤 모서리까지 굽힘이 줄어드는 받침으로 계산. 가장 큰 곳: {ax['case']}(힘 {ax['F']:.0f} N), "
                      f"뒤판 앞 {ax['z']:.1f} mm, 지름 {ax['d']:.1f}, 굽힘 {ax['M']:.0f} N·mm, 응력 {ax['sigma']:.1f} N/mm²"))
    # 22 웜 옆으로 미는 힘이 지나가는 길(원뿔 자리·팔·덮개·덮개 꼬치)
    ar, seat_p = arm_stress()
    left_face = math.pi * (RW_ROOT ** 2 - BORE_R ** 2)
    Fa = ar["F"]
    cap_load = math.hypot(Fa / 2, Fa / math.pi)            # 원뿔 자리 위 반쪽(덮개): 축 방향 절반 + 45도 비탈이 위로 미는 힘
    a_sk = math.pi * (K.SKEWER_D / 2) ** 2
    tau_sk = cap_load / (2 * a_sk)
    brg = cap_load / 2 / (K.SKEWER_D * (SK_CAP - K.BOARD_T))
    W0 = worm_asm(0.0)
    lock_cap = ov(S["cap"].translate((0, 0, 0.5)), W0) > 0.01 and ov(W0.translate((0, 0, 0.5)), S["frame"]) > 0.01
    tw = PUSH_N * KNOB_R / RW + PUSH_N
    rows.append(K.row("웜이 옆으로 미는 힘(바퀴가 막힌 가장 나쁜 경우)이 원뿔 자리 → 팔·덮개 → 덮개 꼬치로 지나가는 길, 덮개가 앞으로 밀려 빠지지 않음",
                      ar["sigma"] < SIG_MAX and seat_p < 5.0 and tau_sk < 10.0 and brg < 5.0 and lock_cap,
                      f"마찰 없이 친 축 방향 힘 {Fa:.0f} N(10 N × {KNOB_R:g} ÷ (웜 반지름 {RW:g} × 리드각 탄젠트)). 원뿔 자리 링 넓이 {left_face * math.sqrt(2):.0f} 제곱 mm, 누르는 힘 {seat_p:.2f} N/mm², "
                      f"왼끝 평평한 면 {left_face:.0f} 제곱 mm. 팔(판을 바닥에 놓고 뽑아 층이 팔을 가로지름)을 1 mm 마다 잘라 재면 뒤판 앞 {ar['z']:.0f} mm 에서 단면 계수 {ar['Z']:.0f}, 응력 {ar['sigma']:.1f} N/mm². "
                      f"덮개는 원뿔 자리 위 반쪽에서 {cap_load:.0f} N(축 방향 {Fa / 2:.0f} + 비탈이 위로 {Fa / math.pi:.0f})을 받아 꼬치 두 개({HOLE_CAP[0]}·{HOLE_CAP[1]})로 뒤판에 넘겨요: "
                      f"꼬치 자름 응력 {tau_sk:.1f} N/mm², 덮개 구멍을 누르는 힘 {brg:.2f} N/mm². 앞으로 미는 힘(웜을 돌리는 힘 {PUSH_N * KNOB_R / RW:.0f} N + 손 {PUSH_N:g} N = {tw:.0f} N)에는 "
                      f"굴대가 팔의 반달 홈 아래 반쪽에 걸려 덮개가 0.5 mm 도 앞으로 못 나와요(입체로 밀어 봄: {'걸림' if lock_cap else '안 걸림'})"))
    # 23 미끄럼대 끼임
    Lc = carriage0().bounding_box()[3] - carriage0().bounding_box()[0]
    e_y = max(abs(ax_y - y_) for y_, _, _ in rc)
    e_z = ZW - rc[0][1]
    mu_y, mu_z = Lc / (2 * e_y), Lc / (2 * e_z) / math.sqrt(2)
    tl = math.degrees(2 * C_RAIL / Lc)
    rows.append(K.row("미끄럼대가 끼이지 않음: 길 2개(틀에 붙은 레일 두 줄), 끼이기 시작하는 마찰 계수가 0.5 의 1.4배(0.7) 이상, 기울어짐",
                      min(mu_y, mu_z) >= 1.4 * MU_JAM and len(Y_RAIL) >= 2,
                      f"바퀴를 돌리면 바퀴 이가 나사산을 밀고, 그 힘은 바퀴 축(높이 {ax_y:.1f}, 뒤판 앞 {ZW:g})을 거쳐 미끄럼대를 밀어요. 미끄럼대 길이 {Lc:.1f} mm. "
                      f"서랍처럼 비뚤어져 끼이기 시작하는 마찰 계수 = 길이 ÷ (2 × 미는 선과 레일 사이). 위아래로: 미는 선이 두 레일 사이(먼 쪽까지 {e_y:.1f}) → {mu_y:.2f}, "
                      f"앞뒤로: 바퀴 가운데 면과 레일 머리 {e_z:.1f}, 레일 머리 뒤쪽 45도 비탈에 걸리면 쐐기처럼 1.41배 더 끼므로 그만큼 나눠 → {mu_z:.2f}. 둘 다 0.7 이상. "
                      f"레일은 출력한 틀과 한 몸이라 곧아요(대나무 꼬치처럼 1 mm 휘어 끼일 일이 없음). 레일 틈으로 기우는 각 {tl:.2f}도, 구르는 각 {roll:.2f}도는 6 에서 입체로 넣어 봄"))
    # 24 두 쓰임이 섞이지 않음
    rho_d = 1.24e-3
    Ww = vol(wheel_local()) * rho_d
    Wc = vol(carriage0()) * rho_d
    mk = math.pi * (K.SKEWER_D / 2) ** 2 * WK_LEN * 0.7e-3
    mu_a, mu_c = 0.5, 0.15
    r_cm = _wheel_unbalance()
    f_drag = (mu_a * (Ww + mk) * AX_R + mk * WK_R + Ww * r_cm) / (RG - mu_a * AX_R * math.sqrt(2))
    f_hold = mu_c * (Ww + Wc + mk)
    rows.append(K.row("두 쓰임이 섞이지 않음: 웜을 돌릴 때 미끄럼대가 끌려가지 않고(바퀴가 제자리에서 돎), 바퀴를 돌릴 때 웜이 돌지 않음(7)",
                      f_drag < 0.8 * f_hold and max(mu_need) < MU_PLA,
                      f"웜이 바퀴를 돌릴 때 미끄럼대를 옆으로 끄는 힘 = (축 마찰 {mu_a:g} × 바퀴 무게 × 축 반지름 {AX_R:g} + 손잡이 꼬치 무게 × {WK_R:g} + 바퀴 무게 × 무게중심이 축에서 벗어난 {r_cm:.2f}) "
                      f"÷ (바퀴 반지름 {RG:g} − 이를 미는 힘 자체가 축에 주는 마찰 몫) = {f_drag:.3f}(그램 무게), "
                      f"미끄럼대를 잡는 마찰(레일 {mu_c:g} × 미끄럼대·바퀴 무게, 이가 바퀴를 아래로 누르는 힘은 빼고 침) {f_hold:.3f} — 끄는 힘이 잡는 힘의 {f_drag / f_hold:.2f}배라 미끄럼대는 그 자리에 있어요(무게는 꽉 찬 PLA 로 쳐서 {Ww:.0f}·{Wc:.0f} 그램)"))
    # 25 바퀴가 빠지지 않음
    pf, pb = pin_play()
    rows.append(K.row("바퀴가 빠지지 않음: 멈춤 꼬치가 축 홈에 걸림(바퀴를 앞뒤로 밀어 실제 입체로 잼)", 0.15 <= pf <= 0.45 and 0.15 <= pb <= 0.45 and pb < (ZW + WK_BOSS_Z0L) - CAR_Z1,
                      f"앞으로 {pf:.2f} mm, 뒤로 {pb:.2f} mm 밀면 꼬치에 닿아요(설계 {AX_PLAY:g}). 꼬치는 축 겉에서 {PIN_IN:g} mm 안으로 들어가 홈 바닥과 0.3 mm 떨어져 있어요. "
                      f"뒤 돋음과 미끄럼대 앞면 사이 {(ZW + WK_BOSS_Z0L) - CAR_Z1:g} 는 뒤로 노는 양보다 커서 닿지 않아요"))
    # 27 막이 꼬치에 걸리는 힘(웜이 잠긴 채 바퀴 손잡이를 억지로 더 돌림)
    f_stop = PUSH_N * (RG + WK_R) / RG
    lev = PL_T + stick - CAR_Z0
    sig_sk = f_stop * (stick) / (math.pi * K.SKEWER_D ** 3 / 32)
    brg_pl = 2 * f_stop / (K.SKEWER_D * PL_T)
    face = K.D.man_slice(tf(carriage0(), [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, -(CAR_L / 2 - 0.3)]]), 0.0)
    f_tooth = PUSH_N * WK_R / RG
    rows.append(K.row("미끄럼대가 막이 꼬치에 닿은 채 바퀴 손잡이를 10 N 으로 더 돌릴 때(웜은 잠겨 있음)",
                      sig_sk < 40.0 and brg_pl < 5.0 and face.area > 300,
                      f"바퀴는 위의 나사산을 받침으로 굴러요. 손잡이가 맨 아래에서 옆으로 10 N 밀 때가 가장 커서 미끄럼대를 미는 힘 = 10 × (바퀴 반지름 {RG:g} + {WK_R:g}) ÷ {RG:g} = {f_stop:.1f} N. "
                      f"막이 꼬치가 판에서 {stick:g} mm 나와 미끄럼대 끝 면({lev:g} mm 폭, 끝 면 넓이 {face.area:.0f} 제곱 mm)에 닿아요: 꼬치 굽힘 응력 {sig_sk:.0f} N/mm²(대나무는 100 넘게 버팀), "
                      f"틀 판 구멍을 누르는 힘 {brg_pl:.2f} N/mm². 이때 나사산이 받는 힘은 {f_tooth:.1f} N 뿐이라 웜은 잠긴 채 그대로예요"))
    # 26 학생 글
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"]
    bad = [t_ for t_ in ("→", "↔", "×", "÷", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "뉴턴", "MPa") if any(t_ in x for x in texts)]
    cut_txt = GUIDE["steps"][0]
    need = {}
    for s in SKEWERS:
        need[s["len"]] = need.get(s["len"], 0) + s["count"]
    ok_cut = all(f"{ln} mm {n}개" in cut_txt for ln, n in need.items())
    rows.append(K.row("학생 글: 기호 없음, 꼬치 자르기 글이 꼬치 목록과 같음, 단계 5~9개", not bad and ok_cut and 5 <= len(GUIDE["steps"]) <= 9,
                      ("기호 없음" if not bad else f"기호 있음: {bad}") + f". 자르기: " + ", ".join(f"{ln} mm {n}개" for ln, n in sorted(need.items(), reverse=True)) + f". 단계 {len(GUIDE['steps'])}개"))
    return rows


# ═════════════════ 그림 ═════════════════
TH0 = 30.0                       # 그림의 웜 각
XS0 = XS_L                       # 그림의 미끄럼대 자리(판화처럼 왼쪽 끝)


def _front(m):
    """앞에서 본 모습(아주 가는 틈은 닫음)"""
    return K.D.man_plan(m).buffer(0.03, 4).buffer(-0.03, 4)


def _side(m):
    """왼쪽에서 본 모습(가로 = 앞뒤 z, 세로 = 높이 y)"""
    return K.D.man_project(tf(m, [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]))


@lru_cache(None)
def _views():
    S = statics()
    mv = movers(TH0, XS0)
    items = [(k, v) for k, v in list(S.items()) + list(mv.items()) if k not in ("board", "base")]
    return {k: _front(v) for k, v in items}, {k: _side(v) for k, v in items}


SKC = ("#d9b47a", "#6b4f2a")


def _draw_front(f, fr):
    f.printed(fr["frame"], 0.9)
    f.printed(fr["car"], 0.95)
    f.path(fr["pin"], *SKC, 0.8, 0.6)
    f.printed(fr["wheel"], 0.95)
    f.path(fr["wknob"], *SKC, 1.0)
    f.printed(fr["cap"], 0.95)
    f.printed(fr["worm"], 0.95, "hp2")
    f.path(fr["knob"], *SKC, 0.9)


def draw_assembly():
    fr, sd = _views()
    f = K.Fig(1100, 660)
    f.text(20, 28, f"{NO:03d} {NAME} — 조립한 모습", "h", "start", px=True)
    f.text(20, 48, "주황 빗금 = 출력 부품, 갈색 = 꼬치. 왼쪽은 앞에서, 오른쪽은 왼쪽 옆에서 본 모습이에요(미끄럼대는 왼쪽 끝).", "s", "start", px=True)
    sc = 2.6
    f.at(330, 585, sc)
    f.text(f.xy(10, 0)[0], 74, "앞에서 본 모습", "t", px=True)
    f.board(cols=("E", "T"), rows=(2, 15))
    _draw_front(f, fr)
    for h in HOLE_FIX + (HOLE_MID,):
        f.skewer_end(*K.hole(h), h, dy=-7.5)
    for h in HOLE_CAP:
        x, y = K.hole(h)
        f.text(x, CAP_Y1 + 3, h, "hn")
    f.arc_arrow(XS0, YC, RG_TIP + 4, 60, 130)
    f.line(XS0 - 8, 22, XS0 + TRAVEL + 8, 22, "arr", True, True)
    f.text(XS0 + TRAVEL / 2, 13, f"미끄럼대가 가는 거리 {TRAVEL:.1f} mm", "s")
    f.label(-20, YW + 14, -74, 168, "웜", "end", "s")
    f.label(-CAP_X, CAP_Y1 - 4, -74, 150, "덮개", "end", "s")
    f.label(-ARM_OUT + 2, ARM_Y0 + 4, -74, 118, "틀 팔", "end", "s")
    f.label(XS0 - 30, YC - 20, -74, 62, "바퀴", "end", "s")
    f.label(-ARM_OUT + 1, Y_RAIL[0], -74, 40, "레일(틀과 한 몸)", "end", "s")
    f.label(CAR_L / 2 + XS0 - 3, CAR_Y0 + 3, 101, 40, "미끄럼대", "start", "s")
    f.label(STOP_X + 2, 80, 101, 72, f"막이 꼬치({HOLE_FIX[1]})", "start", "s")
    f.label(CR_X1 + 14, YW + KNOB_R * math.cos(math.radians(TH0)), 101, 150, "웜 손잡이 꼬치", "start", "s")
    # 옆
    f.at(820, 585, sc)
    f.text(f.xy(30, 0)[0], 74, "왼쪽에서 본 모습 (왼쪽이 뒤판)", "t", px=True)
    f.path(box(-K.BOARD_T, 22, 0, 168), "#e8d3b0", "#9a7b4f", 1.2)
    f.printed(sd["frame"], 0.9)
    for k in ("skF0", "skM", "skC0"):
        f.path(sd[k], *SKC, 0.9)
    f.printed(sd["car"], 0.9)
    f.path(sd["pin"], *SKC, 0.8, 0.7)
    f.printed(sd["wheel"], 0.9)
    f.path(sd["wknob"], *SKC, 1.0)
    f.printed(sd["worm"], 0.8, "hp2")
    f.printed(sd["cap"], 0.9)
    X, Y = f.xy(ZW, YW)
    f.raw(f'<circle cx="{X:.1f}" cy="{Y:.1f}" r="3.5" fill="#2563eb"/>')
    f.line(-3, YC, 64, YC, "dim", extra=' stroke-dasharray="5 3" stroke="#2563eb"')
    f.label(ZW + 2, YW + 2, 63, 165, "웜 축(파란 점)", "start", "s")
    f.label(ZW + 4, YC + 2, 63, 70, "바퀴 축(파란 점선)", "start", "s")
    f.label(ZW + G_Z1L + 10, YC + WK_R, 63, 112, "바퀴 손잡이 꼬치", "start", "s")
    f.label(20, CAR_Y0 + 3, 63, 45, "미끄럼대", "start", "s")
    f.label(Z_RAIL + 2, Y_RAIL[0] - 2, 63, 30, "레일 머리", "start", "s")
    f.dimension(0, 24, ZW, 24, f"{ZW:g}", off=(0, -6))
    f.dimension(-12, YC, -12, YW, f"{CD:g}", off=(-18, 4))
    f.text(-3, 14, "뒤판", "s")
    lines = [f"꼬치: {SK_CAP} mm 2개({HOLE_CAP[0]}·{HOLE_CAP[1]} 덮개), {PIN_LEN} mm 2개(멈춤 꼬치·웜 손잡이), {WK_LEN} mm 1개(바퀴 손잡이), "
             f"{SK_FIX} mm 2개({HOLE_FIX[0]}·{HOLE_FIX[1]}, 틀 고정 + 미끄럼대 막이), {SK_MID} mm 1개({HOLE_MID}).",
             "웜 손잡이를 오른쪽에서 보아 반시계로 돌리면 바퀴가 제자리에서 반시계로 돌아요. 웜 20바퀴에 바퀴 한 바퀴.",
             "웜을 세워 두고 바퀴 손잡이를 돌리면 바퀴가 나사산을 타고 굴러 미끄럼대가 레일을 따라 옆으로 가요(빨간 화살표). 바퀴 36도에 나사산 2개 거리."]
    for i, ln in enumerate(lines):
        f.text(20, 600 + 20 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립")


def draw_parts():
    f = K.Fig(1000, 940)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)
    # 바퀴 앞
    f.at(150, 210, 1.9)
    title(150, 70, "바퀴 앞에서 (1개)")
    f.printed(_front(wheel_local()))
    f.path(circ(RG, 192), "none", "#2563eb", 0.8, 1.0, dash="3 2")
    f.dimension(-RG_TIP, -RG_TIP - 5, RG_TIP, -RG_TIP - 5, f"이끝 지름 {2 * RG_TIP:.1f}", off=(0, 15))
    f.text(0, RG_TIP + 4, f"이 {NG}개, 파란 점선 = 피치원 {2 * RG:g}", "s")
    f.text(0, -RG_TIP - 27, f"앞면 손잡이 꼬치 구멍 깊이 {WK_BITE:g}, 뒷면은 살 빼기", "s")
    # 바퀴 옆
    f.at(330, 215, 1.9)
    title(350, 70, "바퀴 옆 (축이 뒤로)")
    ws = K.D.man_project(tf(wheel_local(), [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]))
    f.printed(ws)
    f.dimension(-ZW + AX_Z0, -RG_TIP - 5, G_Z0L, -RG_TIP - 5, f"축 {ZW + G_Z0L - AX_Z0:g}", off=(0, 15))
    f.label(Z_PIN - ZW, AX_R - 1, 8, 30, "멈춤 꼬치 홈", "start", "s")
    f.text(-14, RG_TIP + 5, f"축 지름 {2 * AX_R:g}", "s")
    # 웜
    f.at(560, 215, 1.85)
    title(660, 70, "웜 + 손잡이 옆에서 (1개, 한 몸)")
    f.printed(_front(worm_local()))
    f.dimension(XL, -RW_TIP - 5, X_JR0, -RW_TIP - 5, f"나사 {X_JR0 - XL:.1f}", off=(0, 15))
    f.dimension(-RW_TIP - 3, -RW_TIP, -RW_TIP - 3, RW_TIP, f"{2 * RW_TIP:.1f}", off=(-20, 4))
    f.text(0, RW_TIP + 6, f"오른나사 1줄, 한 바퀴에 {P_AX:.2f} mm, 굴대 지름 {2 * J_R:g}", "s")
    f.label(CR_X1 - 1, KNOB_R, CR_X1 + 6, KNOB_R + 10, f"손잡이 꼬치 구멍(깊이 {CR_X1 - KNOB_X0:g})", "start", "s")
    # 이 확대
    title(880, 330, "맞물린 곳(가운데 면)")
    zs = 3.6
    gsec = K.D.man_slice(place_wheel(gear_teeth(), phi_of(0.0, 0.0), 0.0), ZW).intersection(box(-22, YC + 30, 22, YC + RG_TIP + 0.5))
    wsec = K.D.man_slice(worm_teeth_asm(0.0).translate((0, 0, -ZW)), 0.0).intersection(box(-22, YW - RW_TIP - 1, 22, YW - RW_ROOT + 2))
    f.at(880, 362 + zs * (YW - RW_ROOT + 3), zs)
    f.printed(wsec, 0.95, "hp2")
    f.printed(gsec, 0.95)
    f.text(0, YW - RW_ROOT + 4, "웜(축을 지나게 자름)", "s")
    f.text(0, YC + 28.5, "바퀴 이", "s")
    gmin, _, wtip, _ = _tip_widths()
    f.text(0, YC + 25.5, f"옆면 왼쪽 20도·오른쪽 45도, 틈 한쪽 {CLR:g}", "s")
    # 미끄럼대
    f.at(110, 590, 2.0)
    title(110, 380, "미끄럼대 앞에서 (1개)")
    fc = affinity.translate(_front(carriage0()), 0, -CAR_Y0)
    f.printed(fc)
    f.dimension(-CAR_L / 2, -5, CAR_L / 2, -5, f"{CAR_L:.1f}", off=(0, 14))
    f.dimension(CAR_L / 2 + 4, 0, CAR_L / 2 + 4, CAR_Y1 - CAR_Y0, f"{CAR_Y1 - CAR_Y0:g}", off=(16, 4))
    f.text(0, CAR_Y1 - CAR_Y0 + 4, f"가운데 축 구멍 {2 * AX_BORE:g}", "s")
    # 미끄럼대 옆
    f.at(262, 590, 2.0)
    title(280, 380, "미끄럼대 왼쪽 옆")
    f.printed(affinity.translate(_side(carriage0()), 0, -CAR_Y0))
    f.dimension(CAR_Z0, -5, CAR_Z1, -5, f"{CAR_Z1 - CAR_Z0:g}", off=(0, 14))
    f.text((CAR_Z0 + CAR_Z1) / 2, CAR_Y1 - CAR_Y0 + 4, "레일 구멍 2개", "s")
    # 틀
    f.at(560, 620, 1.75)
    title(560, 380, "틀 앞에서 (1개)")
    ff = affinity.translate(_front(frame_asm()), 0, -PL_Y0)
    f.printed(ff)
    f.dimension(-ARM_OUT, -5, ARM_OUT, -5, f"{2 * ARM_OUT:g}", off=(0, 14))
    f.dimension(ARM_OUT + 4, 0, ARM_OUT + 4, YW - PL_Y0, f"{YW - PL_Y0:g}", off=(18, 4))
    for h in HOLE_FIX + (HOLE_MID,):
        x, y = K.hole(h)
        f.text(x, y - PL_Y0 + 5, h, "hn")
    f.label(-ARM_OUT + 6, Y_RAIL[1] - PL_Y0, -ARM_OUT - 2, Y_RAIL[1] - PL_Y0 + 22, "레일", "end", "s")
    # 덮개
    f.at(830, 650, 2.0)
    title(850, 520, "덮개 옆 (1개, 뒤쪽 다리가 두 덩어리를 이음)")
    f.printed(affinity.translate(_side(cap_asm()), 0, -CAP_Y0))
    f.dimension(0, CAP_Y1 - CAP_Y0 + 4, ARM_Z1, CAP_Y1 - CAP_Y0 + 4, f"{ARM_Z1:g}", off=(0, -6))
    f.text(ZW, -6, "반달 홈(아래를 봐요)", "s")
    f.text(CAP_BR_Z / 2, -14, "뒤쪽 다리", "s")
    rows_ = [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {SK_CAP} mm 2개, {PIN_LEN} mm 2개, {WK_LEN} mm 1개, {SK_FIX} mm 2개, {SK_MID} mm 1개. 멈춤 고리는 쓰지 않아요. 더 살 것: 없음.",
             "뽑을 부품: 웜(손잡이 한 몸)·바퀴(축 한 몸)·미끄럼대·틀(레일 한 몸)·덮개 각 1개. 모두 서포트 없이 뽑아요(웜은 세워서, 브림을 켜요).",
             f"바퀴 이끝 두께 {math.floor(gmin * 10) / 10:.1f} mm 이상, 웜 이끝 두께 {math.floor(wtip * 10) / 10:.1f} mm 이상."]
    for i, ln in enumerate(rows_):
        f.text(30, 872 + 20 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품")


def draw_steps():
    fr, _ = _views()
    base = box(-70, 5.5, 95, K.BASE_TOP)
    fm, cr, pn, wh, wk, wm, kn, cp = fr["frame"], fr["car"], fr["pin"], fr["wheel"], fr["wknob"], fr["worm"], fr["knob"], fr["cap"]
    fix = list(HOLE_FIX) + [HOLE_MID]
    T = GUIDE["steps"]
    steps = [
        dict(cap=f"꼬치를 잘라요: {SK_CAP} mm 2개, {PIN_LEN} mm 2개, {WK_LEN} mm 1개, {SK_FIX} mm 2개, {SK_MID} mm 1개.", old=[base]),
        dict(cap="책상 위에서 미끄럼대를 틀의 레일 두 줄에 오른쪽 끝부터 끼워 가운데까지 밀어요.", new=[fm, cr], old=[base],
             arrows=[(ARM_OUT + 34, CAR_Y1 + 6, CAR_L / 2 + XS0 + 4, CAR_Y1 + 6)]),
        dict(cap=f"틀을 뒤판에 대고 {SK_MID} mm 꼬치를 {HOLE_MID} 로, {SK_FIX} mm 꼬치 2개를 {HOLE_FIX[0]}·{HOLE_FIX[1]} 로 뒤에서 넣어요.",
             old=[base, fm, cr], sk=fix,
             stack=[("뒤판", K.BOARD_T, "board"), ("틀 판", PL_T, "old"), (f"앞으로 {SK_FIX - 2 * K.BOARD_T:g} mm(막이)", SK_FIX - 2 * K.BOARD_T, "gap")],
             stack_title=f"{HOLE_FIX[0]} 꼬치 옆모습({SK_FIX} mm)"),
        dict(cap="바퀴 뒤의 굵은 축을 앞에서 미끄럼대 가운데 구멍에 끝까지 밀어 넣어요.", new=[wh], old=[base, fm, cr], sk_old=fix,
             stack=[("뒤판", K.BOARD_T, "board"), ("미끄럼대(축이 지남)", CAR_Z1, "old"), ("", ZW + G_Z0L - CAR_Z1, "gap"), ("바퀴", GW, "new")],
             stack_title="바퀴 축 옆모습", rod=False),
        dict(cap=f"{PIN_LEN} mm 꼬치를 미끄럼대 오른쪽 면 구멍에 바닥까지 밀어 넣어 바퀴 축 홈에 걸어요.", new=[pn], old=[base, fm, cr, wh], sk_old=fix,
             arrows=[(XS0 + CAR_L / 2 + 30, pin_y() - 10, XS0 + CAR_L / 2 + 4, pin_y() - 10)]),
        dict(cap="웜을 위에서 내려 양 끝 굴대를 두 팔의 반달 홈에 얹어요. 나사산이 바퀴 톱니 사이로 들어가요.", new=[wm], old=[base, fm, cr, wh, pn], sk_old=fix,
             arrows=[(-10, YW + 34, -10, YW + 22)]),
        dict(cap=f"덮개를 두 팔 위에 얹고 {SK_CAP} mm 꼬치 2개를 뒤에서 {HOLE_CAP[0]}·{HOLE_CAP[1]} 로 끝까지 넣어요.", new=[cp], old=[base, fm, cr, wh, pn, wm],
             sk=list(HOLE_CAP), sk_old=fix,
             stack=[("뒤판", K.BOARD_T, "board"), (f"덮개(꼬치는 속 {SK_CAP - K.BOARD_T:g} mm)", ARM_Z1, "new")], stack_title=f"덮개 꼬치 옆모습({SK_CAP} mm)"),
        dict(cap=f"{KNOB_LEN} mm 꼬치를 웜 손잡이에, {WK_LEN} mm 꼬치를 바퀴 앞면 구멍에 꽂아요.", new=[kn, wk], old=[base, fm, cr, wh, pn, wm, cp],
             sk_old=fix + list(HOLE_CAP)),
        dict(cap="웜을 돌리면 바퀴가 제자리에서 돌고, 웜을 세워 두고 바퀴를 돌리면 미끄럼대가 옆으로 가요.", old=[base, fm, cr, wh, pn, wm, cp, kn, wk],
             sk_old=fix + list(HOLE_CAP), spin=[(XS0, YC, RG_TIP + 4, 60, 130)], arrows=[(XS0 - 10, 24, XS0 + TRAVEL + 10, 24)]),
    ]
    assert len(steps) == len(T)
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("E", "T"), rows=(2, 15), turn=0, per_row=3, pw=300,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각. 글은 GUIDE 단계 그대로. solid = 조립 좌표(뒤판 앞면 z = 0).
    그림용으로 웜 나사산을 (둘레, 축 방향) 격자 한 장으로 만든다(VIEW): 비틀어 민 나선은 면이 칸마다 꺾여 그림 도구가 모서리 선을 빽빽이 그어 원판을 쌓은 것처럼 보였다.
    steps3d.py 는 이 함수를 부른 뒤 같은 프로세스에서 부품 그림(PARTS 의 make)도 만들어서 그 그림도 격자 웜이 된다(build 는 다른 프로세스라 영향 없음)."""
    VIEW[0] = True
    for fn in (worm_teeth_L, worm_local, worm_teeth):
        fn.cache_clear()
    S = statics()
    mv = movers(TH0, XS0)
    T = GUIDE["steps"]
    return dict(
        turn=0,
        view=dict(az=40, el=18, zoom=1.35),
        steps=[
            dict(text=T[0], add=[]),
            dict(text=T[1], add=[dict(kind="print", file="104-frame.stl", solid=S["frame"]),
                                 dict(kind="print", file="104-carriage.stl", solid=mv["car"])]),
            dict(text=T[2], add=[dict(kind="skewer", len=SK_FIX, at=HOLE_FIX[0], solid=S["skF0"]),
                                 dict(kind="skewer", len=SK_FIX, at=HOLE_FIX[1], solid=S["skF1"]),
                                 dict(kind="skewer", len=SK_MID, at=HOLE_MID, solid=S["skM"])]),
            dict(text=T[3], add=[dict(kind="print", file="104-wheel.stl", solid=mv["wheel"])]),
            dict(text=T[4], add=[dict(kind="skewer", len=PIN_LEN, solid=mv["pin"])]),
            dict(text=T[5], add=[dict(kind="print", file="104-worm.stl", solid=mv["worm"])]),
            dict(text=T[6], add=[dict(kind="print", file="104-cap.stl", solid=S["cap"]),
                                 dict(kind="skewer", len=SK_CAP, at=HOLE_CAP[0], solid=S["skC0"]),
                                 dict(kind="skewer", len=SK_CAP, at=HOLE_CAP[1], solid=S["skC1"])]),
            dict(text=T[7], add=[dict(kind="skewer", len=KNOB_LEN, solid=mv["knob"]),
                                 dict(kind="skewer", len=WK_LEN, solid=mv["wknob"])]),
            dict(text=T[8], add=[]),
        ])
