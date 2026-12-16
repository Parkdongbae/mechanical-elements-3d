# 088 연속 회전을 간헐 회전으로(달팽이 캠과 멈춤쇠 원판) — 출력만으로 만들기(구멍판).
# 따라 만든 3D 모델: src/mm507/models/m088.ts, 키트 src/mm507/kit/k086.ts(K88·state88), 설계표 docs/mm507-sheets/088.md
#
# 원본: 멈춤쇠 C·D 둘이 마주 보고 달린 원판 B 는 캠 축에서 오른쪽으로 e(0.08 = 4 mm) 어긋난 중심에서 돈다(뒤판에 박힌 「치우친 보스」 위).
#   달팽이 캠 A(턱 하나, 턱 끝 반지름 0.70 = 35 mm, 뿌리 0.52 = 26 mm, 턱 끝에서 뒤로 200° 동안 줄어듦)를 시계로 계속 돌리면
#   턱이 가까운 쪽 멈춤쇠를 밀어 원판을 돌리고, 원판 중심이 어긋나 있어 멈춤쇠가 먼 쪽으로 가면서 턱 끝 밖으로 벗어난다(풀림).
#   원판은 쉬고, 캠이 한 바퀴를 마저 돌아 턱이 반대쪽 멈춤쇠에 닿으면 다시 민다. 캠 한 바퀴에 원판 정확히 반 바퀴(밀기 188.6°, 쉼 171.4°).
# 여기서: 치수(4 mm 어긋남, 멈춤쇠 반지름 35·한 변 7, 턱 끝 35·뿌리 26, 원판 반지름 45)는 원본 그대로.
#   두 중심이 구멍 격자(10 mm)에 안 맞으므로 원본의 치우친 보스를 「치우친 받침통」으로 뽑아, 캠 꼬치(K7)와 돌림 막이 꼬치(L7) 둘에 꿰어
#   뒤판에 붙인다. 받침통 바깥 원통(캠 축에서 오른쪽 4 mm 가운데)에 원판이 끼워져 돈다.
#   받침통의 휨 혀(가벼운 마찰 받침)가 원판 구멍을 살짝 눌러, 풀린 원판이 기세로 더 돌지 않고 쉬는 동안 그 자리에 선다.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +. 이 파일의 조립 입체는 모두 뒤판 앞면 z = 0(뒤판 z −6~0).
# 각: 캠 각 θ 는 시계로 쌓임(θ = 0 은 원본 그림 자세: 멈춤쇠 C 가 원판 중심 왼쪽 수평에서 밀리는 중). 원판 각 ψ 도 시계로 쌓임(ψ = 0 이 그 자세).
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import nearest_points, unary_union

import core as K

NO = 88
NAME = "연속 회전을 간헐 회전으로 (달팽이 캠과 멈춤쇠 원판)"
MODEL = "m088"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
HOLE_O = "K7"                     # 캠 축 꼬치 (0, 80) — 모델 캠 축 (0, 82.5)
HOLE_F = "L7"                     # 받침통 돌림 막이 꼬치 (10, 80)
OX, OY = K.hole(HOLE_O)
FX, FY = K.hole(HOLE_F)
MODEL_O = K.model_xy(0.0, 1.65)
E = 0.08 * K.UNIT                 # 원판 중심이 캠 축에서 오른쪽으로 어긋난 양 4 mm(원본 그대로)
BX, BY = OX + E, OY               # 원판 중심 (4, 80)

# ═════════════════ 캠·멈춤쇠(원본 K88 × 50) ═════════════════
RMAX = 0.70 * K.UNIT              # 턱 끝 반지름 35
RMIN = 0.52 * K.UNIT              # 턱 뿌리(가장 작은) 반지름 26
A1 = 200.0                        # 턱 끝에서 뒤로 200° 동안 반지름이 RMAX → RMIN 으로 줄어듦
CAM_EXP = 1.5                     # 줄어드는 모양: (1 − u)^1.5 (원본은 코사인. 턱 끝 바로 뒤를 조금 더 빨리 낮춤)
RHO = 0.70 * K.UNIT               # 멈춤쇠 가운데 반지름(원판 중심에서) 35
SH = 0.07 * K.UNIT                # 멈춤쇠 반 변 3.5(정사각 한 변 7)
R_DISC = 0.90 * K.UNIT            # 원판 반지름 45
NSEG = 360                        # 캠 윤곽 점 수
SLANT = 1.0                       # 멈춤쇠 안쪽 면 앞 모서리를 바깥으로 비킨 양

# ═════════════════ 받침통(치우친 보스) ═════════════════
RB = 14.5                         # 받침통 원통 반지름(원판이 도는 면). 가운데 = 원판 중심
BRG = 0.3                         # 원판 구멍과 받침통 사이 한쪽 틈(지름 29 의 큰 구멍이라 0.3)
BORE = RB + BRG                   # 원판 구멍 반지름 14.7
BS_Z1 = 9.0                       # 원통 앞 끝(= 테두리 뒷면)
LIP_R = 19.0                      # 앞 테두리 반지름(원판을 앞에서 잡음, 캠이 기대는 면)
LIP_Z1 = 11.5                     # 받침통 앞면
# 휨 혀(가벼운 마찰 받침): 원통 바깥 벽을 원호 모양으로 떼어 낸 혀. 끝의 혹이 원판 구멍을 바깥으로 민다
T_T = 2.0                         # 혀 두께(반지름 방향)
T_OUT = RB - 0.3                  # 혀 바깥 면(원통 면보다 0.3 안쪽: 원판 구멍에는 혹만 닿음)
SLOT = 1.2                        # 혀 뒤 틈
A_ROOT, A_FREE = -69.0, 90.0      # 혀 뿌리·끝 각(원판 중심에서, 반시계 +). 끝(혹)이 맨 위 → 원판을 위로 밀어 늘 아래쪽 면에 기대게
END_GAP = 1.5                     # 혀 끝과 받침통 몸 사이 틈(원호 길이)
BUMP_P = 1.05                     # 혹이 원통 면보다 바깥으로 나온 양(뽑은 모양)
BUMP_R = 1.6                      # 혹 둥근 반지름
DELTA = BUMP_P - 2 * BRG          # 조립하면 혹 자리가 안으로 휘는 양 0.45(원판이 반대쪽에 기댐)
DEL_ERR = 0.2                     # 출력 오차로 휨이 달라지는 양(±)
CREEP = 0.5                       # 늘 휜 채로 있는 PLA 가 몇 주 뒤 누르는 힘이 줄어든 비율(반으로 줄었다고 봄)
LIP_CUT = RB + BUMP_P + 0.8       # 혀 앞쪽 테두리를 따낸 반지름 16.5
DD0 = (0.0, BRG - 0.03)           # 혹이 원판을 위로 밀어 원판 중심이 받침통 중심보다 위(아래쪽 면에 기댐. 입체 검사는 0.03 띄워 잼)
DELTA_M = DELTA + 0.06            # 조립 입체에 그리는 혀 휨(혹이 원판 구멍에 0.03 못 미치게)
E_PLA = 3500.0                    # PLA 탄성 계수(뉴턴/제곱밀리미터)
SIG_OK = 15.0                     # 휨 팔 허용 응력
SK_F = 15                         # L7 꼬치: 뒤판 뒷면과 같은 높이에서 받침통 막힌 구멍 끝까지
F_DEPTH = SK_F - K.BOARD_T + 0.3  # 막힌 구멍 깊이 9.3(천장 2.2)

# ═════════════════ 원판 ═════════════════
D_Z0, D_Z1 = 0.5, 4.5             # 원판 판(뒤판과 0.5 띄움)
HUB_R = 18.5                      # 원판 허브 고리 바깥 반지름
HUB_Z1 = BS_Z1 - 0.5              # 허브 고리 앞면 8.5(테두리와 0.5)
WIN_D = (21.0, 28.0)              # 원판 창(안·바깥 반지름)
N_SPOKE_D, SPOKE_D = 6, 5.0
FL_IN, FL_OUT = 3.0, 3.0          # 멈춤쇠 밑동(굵은 받침): 멈춤쇠보다 원판 안쪽으로 3(창 바깥 반지름 28 보다 0.5 바깥), 바깥쪽으로 3 더 넓음
FL_Z1 = LIP_Z1 + 0.2 - 0.8        # 밑동 앞면 10.9(캠 뒷면보다 0.8 뒤)

# ═════════════════ 캠 ═════════════════
CAM_Z0 = LIP_Z1 + 0.2             # 캠 뒷면 11.7(받침통 앞면에 기댐)
CAM_T = 6.0
CAM_Z1 = CAM_Z0 + CAM_T           # 17.7
ST_Z1 = CAM_Z1 + 0.8              # 멈춤쇠 앞 끝 18.5
CHUB_R = 8.0                      # 캠 허브
CHUB_Z1 = 23.0                    # 캠 허브·팔 앞면
RH = 19.0                         # 손잡이 꼬치 구멍이 캠 축에서 떨어진 거리
ARM_W = 10.0
PAD_R = 6.0
PAD_Z1 = 31.0                     # 손잡이 받침 앞면
H_Z0 = 22.0                       # 손잡이 구멍 바닥(꼬치 뒤끝)
H_GRIP = PAD_Z1 - H_Z0            # 꼬치가 물리는 깊이 9
H_LEN = 35                        # 손잡이 꼬치
ARM_A = 150.0                     # 손잡이 팔 방향(캠 로컬, 턱 끝 = 0°, 반시계 +)
SPOKE_C = 5.0
RING_T = 2.0
RING_Z0 = CHUB_Z1 + 0.2           # 캠 앞 멈춤 고리 23.2~25.2
SK_O = 35                         # K7 꼬치: 뒤판 뒷면과 같은 높이 ~ 앞 29
SK_O_Z1 = SK_O - K.BOARD_T

SHIFT = 0.3                       # 꼬치·받침통 놀음 검사 거리
MU_CHECK = (0.3, 0.5)
RHO_PLA, FILL, G_ACC = 1.24e-3, 0.6, 9.81e-3   # g/세제곱밀리미터, 채움 비율, 뉴턴/그램
FAST_RPS = 2.0                    # 「빨리 돌림」 = 손잡이 1초에 2바퀴


def vol(m):
    return float(m.volume())


def circ(r, x=0.0, y=0.0, n=96):
    return Point(x, y).buffer(r, n)


def cyl(x, y, z0, z1, r, seg=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, seg).translate((x, y, z0))


def tf(m, rows):
    return m.transform([list(map(float, r)) for r in rows])


def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지"""
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


# ═════════════════ 평면 모양 ═════════════════
def cam_r(a):
    """캠 로컬 각 a(도, 턱 끝 0°, 반시계 + = 턱 뒤쪽) 의 반지름"""
    u = min(1.0, max(0.0, a / A1))
    return RMIN + (RMAX - RMIN) * (1.0 - u) ** CAM_EXP


@lru_cache(None)
def cam_outline():
    """캠 윤곽(캠 축 원점, 턱 끝 +x). 턱 끝에서 반시계로 반지름이 줄고, 360° 에서 곧은 턱 면(뿌리 → 끝)으로 닫힘"""
    pts = []
    for i in range(NSEG):
        a = 360.0 * i / NSEG
        r = cam_r(a)
        pts.append((r * math.cos(a * DEG), r * math.sin(a * DEG)))
    pts.append((RMIN, -1e-4))
    return orient(Polygon(pts).buffer(0))


def arm_plan():
    c, s = math.cos(ARM_A * DEG), math.sin(ARM_A * DEG)
    return unary_union([K.stadium((0, 0), (RH * c, RH * s), ARM_W), circ(PAD_R, RH * c, RH * s, 64), circ(CHUB_R, n=64)])


def handle_local():
    return RH * math.cos(ARM_A * DEG), RH * math.sin(ARM_A * DEG)


@lru_cache(None)
def cam_windows():
    inner = cam_outline().buffer(-4.0, 32).difference(circ(12.0)).difference(arm_plan().buffer(2.5, 32))
    spokes = unary_union([LineString([(0, 0), (50 * math.cos((ARM_A + 120 * k) * DEG), 50 * math.sin((ARM_A + 120 * k) * DEG))]).buffer(SPOKE_C / 2, cap_style=2)
                          for k in (1, 2)])
    w = inner.difference(spokes).buffer(-1.0, 16).buffer(1.0, 16)
    return unary_union([p for p in K.D.polys(w) if p.area > 25.0])


@lru_cache(None)
def cam_plate2d():
    return cam_outline().difference(cam_windows()).difference(K.turn_hole())


def _stop_d():
    """멈춤쇠 D(원판 로컬 +x). 원판은 시계로 돌아 뒤(+y 쪽)가 턱에 밀림. 안쪽 면은 앞 모서리를 바깥으로 SLANT 만큼 비스듬히(풀릴 때 턱 끝이 뒤 모서리에서 바로 빠지게)"""
    return Polygon([(RHO - SH, SH), (RHO - SH + SLANT, -SH), (RHO + SH, -SH), (RHO + SH, SH)])


STOPS_LOCAL = (affinity.rotate(_stop_d(), 180.0, origin=(0, 0)), _stop_d())   # 멈춤쇠 C(왼쪽), D(오른쪽)
# 멈춤쇠 밑동: 캠 판보다 뒤(원판 판 ~ FL_Z1)에서만 반지름 방향으로 넓힘. 거꾸로 돌려 캠 둘레가 멈춤쇠를 바깥으로 밀 때 뿌리를 받침
FLARES_LOCAL = tuple(affinity.rotate(box(RHO - SH - FL_IN, -SH, RHO + SH + FL_OUT, SH), a, origin=(0, 0)) for a in (180.0, 0.0))


@lru_cache(None)
def disc_plan():
    spokes = unary_union([LineString([(0, 0), (2 * R_DISC * math.cos((90 + 360.0 * k / N_SPOKE_D) * DEG), 2 * R_DISC * math.sin((90 + 360.0 * k / N_SPOKE_D) * DEG))]).buffer(SPOKE_D / 2, cap_style=2)
                          for k in range(N_SPOKE_D)])
    win = circ(WIN_D[1], n=128).difference(circ(WIN_D[0], n=128)).difference(spokes).buffer(-1.0, 16).buffer(1.0, 16)
    return circ(R_DISC, n=256).difference(win).difference(circ(BORE, n=128))


def hub_plan():
    return circ(HUB_R, n=128).difference(circ(BORE, n=128))


# ── 받침통 ──
def _shape(a):
    L = A_FREE - A_ROOT
    s = min(max(a - A_ROOT, 0.0), L) / L
    return s * s * (3 - s) / 2


A_BUMP = A_FREE - math.degrees(BUMP_R / RB)     # 혹 가운데 각


def _tongue_w(a, delta):
    """혀가 뿌리에서 각 a(도)만큼 간 곳의 안쪽 휨(외팔보 모양). delta = 혹 자리의 휨"""
    return delta * _shape(a) / _shape(A_BUMP)


def _bump_h(a, bump):
    """혹 때문에 혀 바깥 면이 더 나온 양(각 a, 둥근 반지름 BUMP_R 의 원호)"""
    H = BUMP_P * bump + (RB - T_OUT)
    if H <= 0:
        return 0.0
    sx = RB * (a - A_BUMP) * DEG
    if abs(sx) >= BUMP_R:
        return 0.0
    return max(0.0, math.sqrt(BUMP_R ** 2 - sx * sx) - (BUMP_R - H))


def tongue_plan(delta=0.0, bump=1.0):
    """혀와 끝의 혹(받침통 중심 원점, 한 다각형). delta = 혹 자리가 안으로 휜 양, bump = 혹이 나온 비율(뒤끝 비탈용)"""
    angs = set(round(A_ROOT - 1.0 + 2.0 * i, 4) for i in range(int((A_FREE - A_ROOT + 1.0) / 2.0) + 1))
    angs |= set(round(A_BUMP - 7.0 + 0.25 * i, 4) for i in range(57))
    angs.add(A_FREE)
    angs = sorted(x for x in angs if A_ROOT - 1.0 <= x <= A_FREE)
    outer, inner = [], []
    for a in angs:
        w = _tongue_w(a, delta)
        ro = T_OUT - w + _bump_h(a, bump)
        ri = T_OUT - T_T - w
        outer.append((ro * math.cos(a * DEG), ro * math.sin(a * DEG)))
        inner.append((ri * math.cos(a * DEG), ri * math.sin(a * DEG)))
    return Polygon(outer + inner[::-1]).buffer(0)


def _sector(r0, r1, a0, a1, n=80):
    pts = [(r1 * math.cos((a0 + (a1 - a0) * i / n) * DEG), r1 * math.sin((a0 + (a1 - a0) * i / n) * DEG)) for i in range(n + 1)]
    pts += [(r0 * math.cos((a1 - (a1 - a0) * i / n) * DEG), r0 * math.sin((a1 - (a1 - a0) * i / n) * DEG)) for i in range(n + 1)]
    return Polygon(pts).buffer(0)


def tongue_cut(r1):
    """혀 자리를 따내는 곳(혀 뒤 틈 + 혀 끝 틈 + 혀 바깥): 뿌리에서 끝 틈까지, 혀 안쪽 틈 반지름 ~ r1"""
    a_end = A_FREE + math.degrees(END_GAP / RB)
    return _sector(T_OUT - T_T - SLOT, r1, A_ROOT, a_end)


def boss_plan(z_lip, delta=0.0, bump=1.0):
    """받침통 평면(원판 중심 원점). z_lip = 테두리 높이인지"""
    body = circ(LIP_R if z_lip else RB, n=128)
    body = body.difference(tongue_cut(LIP_CUT if z_lip else RB + 3.0))
    body = unary_union([body, tongue_plan(delta, bump)])
    return body.difference(K.fit_hole(OX - BX, OY - BY))


@lru_cache(None)
def boss_local(delta=0.0):
    """받침통(원판 중심 원점, 조립 z): 원통 0~9 + 앞 테두리 9~11.5. 혹은 뒤끝(z 0~1.6)에서 두 계단으로 낮아짐(원판을 뒤에서 끼울 때 비탈)"""
    m = K.layers([(boss_plan(False, delta, 0.35), 0.0, 0.8), (boss_plan(False, delta, 0.7), 0.8, 1.6),
                  (boss_plan(False, delta, 1.0), 1.6, BS_Z1), (boss_plan(True, delta, 1.0), BS_Z1, LIP_Z1)])
    m = m - K.prism(K.fit_hole(FX - BX, FY - BY), -1.0, F_DEPTH)
    return m


def boss_asm():
    return boss_local(DELTA_M).translate((BX, BY, 0.0))


def boss_print():
    """뽑는 자세: 앞면(테두리)이 바닥, 원통과 혀가 위로 섬. 막힌 구멍은 위로 열림"""
    return tf(boss_local(0.0), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, LIP_Z1]])


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def disc_local():
    """멈춤쇠 원판(원판 중심 원점, 조립 z): 판 0.5~4.5 + 허브 고리 ~8.5 + 멈춤쇠 둘 4.5~18.5"""
    m = K.layers([(unary_union([disc_plan(), hub_plan()]), D_Z0, D_Z1), (hub_plan(), D_Z1 - 0.01, HUB_Z1)])
    for s, fl in zip(STOPS_LOCAL, FLARES_LOCAL):
        m = m + K.prism(fl, D_Z1 - 0.01, FL_Z1) + K.prism(s, FL_Z1 - 0.01, ST_Z1)
    return m


def disc_print():
    return disc_local().translate((0.0, 0.0, -D_Z0))


def disc_asm(psi, dd=DD0):
    """원판 각 psi(도, 시계 +). dd = 원판 중심이 받침통 중심에서 밀린 양(맨 위의 혹이 원판을 위로 0.2 밀어 원판은 아래쪽 면에 기댐)"""
    return disc_local().rotate((0.0, 0.0, -psi)).translate((BX + dd[0], BY + dd[1], 0.0))


@lru_cache(None)
def cam_local3d():
    """달팽이 캠 + 허브 + 손잡이 팔·받침(한 몸, 캠 축 원점, 턱 끝 +x, 조립 z)"""
    hx, hy = handle_local()
    plate = K.prism(cam_plate2d(), CAM_Z0, CAM_Z1)
    arm = K.prism(arm_plan().difference(K.turn_hole()), CAM_Z1 - 0.01, CHUB_Z1)
    pad = K.prism(circ(PAD_R, hx, hy, 64), CAM_Z1 - 0.01, PAD_Z1)
    m = plate + arm + pad
    return m - K.prism(K.fit_hole(hx, hy), H_Z0, PAD_Z1 + 1.0)


def cam_print():
    return cam_local3d().translate((0.0, 0.0, -CAM_Z0))


@lru_cache(None)
def t0():
    """θ = 0 에서 턱 끝이 놓인 각(도): 턱 면이 왼쪽 수평의 멈춤쇠 C(ψ = 0)에 막 닿는 자리(원본 그림 자세)"""
    lo, hi = 180.0, 240.0      # lo 겹침, hi 안 겹침
    st = stops2d(0.0, (0.0, 0.0))
    for _ in range(50):
        m = (lo + hi) / 2
        if affinity.translate(affinity.rotate(cam_outline(), m, origin=(0, 0)), OX, OY).intersection(st).area > 1e-9:
            lo = m
        else:
            hi = m
    return hi


def cam_angle(theta):
    """캠 로컬을 반시계로 돌리는 각(도)"""
    return t0() - theta


def cam_asm(theta, dc=(0.0, 0.0)):
    return cam_local3d().rotate((0.0, 0.0, cam_angle(theta))).translate((OX + dc[0], OY + dc[1], 0.0))


def handle_xy(theta, dc=(0.0, 0.0)):
    hx, hy = handle_local()
    a = cam_angle(theta) * DEG
    return OX + dc[0] + hx * math.cos(a) - hy * math.sin(a), OY + dc[1] + hx * math.sin(a) + hy * math.cos(a)


def handle_asm(theta):
    x, y = handle_xy(theta)
    return cyl(x, y, H_Z0, H_Z0 + H_LEN, K.SKEWER_D / 2, 32)


def sk_solid(x, y, z0, z1):
    return cyl(x, y, z0, z1, K.SKEWER_D / 2, 32)


def ring_solid(x, y, z0, t=RING_T):
    return cyl(x, y, z0, z0 + t, K.RING_OD / 2) - cyl(x, y, z0 - 1, z0 + t + 1, K.RING_D / 2)


@lru_cache(None)
def statics():
    holes = [K.hole(h) for h in (HOLE_O, HOLE_F)]
    board = mf.Manifold.cube((230.0, 170.0, K.BOARD_T)).translate((-115.0, 3.0, -K.BOARD_T))
    for x, y in holes:
        board = board - cyl(x, y, -7, 1, K.FIT_D / 2)
    return dict(board=board, base=mf.Manifold.cube((240.0, K.BASE_TOP, 96.0)).translate((-120.0, 0.0, -33.0)),
                boss=boss_asm(), skO=sk_solid(OX, OY, -K.BOARD_T, SK_O_Z1), skF=sk_solid(FX, FY, -K.BOARD_T, SK_F - K.BOARD_T),
                ring=ring_solid(OX, OY, RING_Z0))


KO = dict(board="뒤판", base="바닥판", boss="받침통", skO=f"{HOLE_O} 꼬치", skF=f"{HOLE_F} 꼬치", ring="고리", disc="원판", cam="캠", handle="손잡이 꼬치")


# ═════════════════ 움직임(평면 모양을 실제로 돌려서 풂) ═════════════════
def cam2d(theta, dc=(0.0, 0.0)):
    return affinity.translate(affinity.rotate(cam_outline(), cam_angle(theta), origin=(0, 0)), OX + dc[0], OY + dc[1])


def stops2d(psi, dd=DD0):
    return affinity.translate(affinity.rotate(unary_union(STOPS_LOCAL), -psi, origin=(0, 0)), BX + dd[0], BY + dd[1])


def _ov(theta, psi, dc, dd):
    c = cam2d(theta, dc)
    s = stops2d(psi, dd)
    return c.intersection(s).area if c.intersects(s) else 0.0


def _resolve(theta, psi, dc, dd):
    """캠이 멈춤쇠에 파고들면 원판을 시계로(앞으로) 밀어 겹침이 없어지는 가장 작은 각"""
    if _ov(theta, psi, dc, dd) <= 1e-7:
        return psi
    lo = hi = psi
    while _ov(theta, hi, dc, dd) > 1e-7 and hi < psi + 90:
        lo, hi = hi, hi + 0.5
    for _ in range(26):
        m = (lo + hi) / 2
        if _ov(theta, m, dc, dd) > 1e-7:
            lo = m
        else:
            hi = m
    return hi


@lru_cache(None)
def track(th0, th1, step, psi0, dc=(0.0, 0.0), dd=DD0):
    """캠을 th0 → th1 로 돌리며(step 도 간격) 턱이 멈춤쇠를 밀어 낸 원판 각. ((θ, ψ), ...)"""
    out, psi = [], psi0
    n = int(round((th1 - th0) / step))
    for i in range(n + 1):
        th = th0 + step * i
        psi = _resolve(th, psi, dc, dd)
        out.append((th, psi))
    return tuple(out)


def spans(tr, eps=1e-6):
    """원판이 움직인 캠 구간 [(시작 θ, 끝 θ)]"""
    out, cur = [], None
    for (t0_, p0), (t1, p1) in zip(tr, tr[1:]):
        mv = p1 - p0 > eps
        if mv and cur is None:
            cur = [t0_, t1]
        elif mv:
            cur[1] = t1
        elif cur is not None:
            out.append(tuple(cur))
            cur = None
    if cur is not None:
        out.append(tuple(cur))
    return out


@lru_cache(None)
def nominal():
    """원본 자세(θ = 0, ψ = 0)에서 출발해 캠 4바퀴(0.25° 간격)"""
    return track(0.0, 1440.0, 0.25, 0.0)


def psi_of(theta):
    t = nominal()
    th = theta % 1440.0
    i = int(round(th / 0.25))
    return t[min(i, len(t) - 1)][1]


def contact(theta, psi, dc=(0.0, 0.0), dd=DD0):
    """닿은 자세에서 맞닿는 점 P, 캠이 미는 방향 n(캠 → 멈춤쇠), 원판 중심에 대한 n 의 팔(시계 +)·미끄럼 방향 팔, 캠 축에 대한 팔, P 의 캠 축 거리"""
    c = cam2d(theta, dc)
    s = stops2d(psi + 0.01, dd)
    p, q = nearest_points(c, s)
    d = max(p.distance(q), 1e-12)
    nx, ny = (q.x - p.x) / d, (q.y - p.y) / d
    bx, by = BX + dd[0], BY + dd[1]
    rx, ry = p.x - bx, p.y - by
    arm_n = -(rx * ny - ry * nx)          # 시계로 돌리는 팔
    arm_t = abs(rx * nx + ry * ny)        # 미끄럼(n 에 수직) 힘의 팔
    ox, oy = p.x - OX - dc[0], p.y - OY - dc[1]
    cam_n = -(ox * ny - oy * nx)
    cam_t = abs(ox * nx + oy * ny)
    rO = math.hypot(ox, oy)
    radial = abs((ox * nx + oy * ny) / max(rO, 1e-9))
    return dict(P=(p.x, p.y), n=(nx, ny), arm_n=arm_n, arm_t=arm_t, cam_n=cam_n, cam_t=cam_t, rO=rO, radial=radial)


# ═════════════════ 힘 ═════════════════
@lru_cache(None)
def disc_mass():
    """원판 무게(g)·관성(kg·m² 로 바꾼 값)·무게중심이 원판 중심에서 벗어난 거리(mm) — 실제 입체에서"""
    tm = K.to_mesh(disc_local())
    m_g = float(tm.volume) * RHO_PLA * FILL
    c = tm.center_mass
    I = float(tm.moment_inertia[2][2]) + float(tm.volume) * (c[0] ** 2 + c[1] ** 2)   # 원판 중심(z 축)에 대한 값(밀도 1)
    I_kgm2 = I * RHO_PLA * FILL * 1e-3 * 1e-6
    return m_g, I_kgm2, math.hypot(float(c[0]), float(c[1]))


def tongue_force(delta=DELTA, mu=0.0):
    """혀 끝 힘(뉴턴)·가장 큰 굽힘 응력. 혀는 원호(가운데 반지름 R, 뿌리에서 혹까지 각 α)인 굽은 외팔보:
    혹을 반지름 방향으로 P 만큼 누르면 혹에서 φ 떨어진 단면의 굽힘 = P·R·sin φ (+ 도는 원판이 혹을 끄는 마찰 μP 의 몫 μP·R·(1 − cos φ)).
    휨(카스틸리아노) δ = P·R³·(α/2 − sin 2α/4)/(E·I). 곧은 보(길이 R·α)로 어림하면 힘을 4배 넘게 작게 잡으므로 굽은 보로 푼다"""
    R = T_OUT - T_T / 2
    al = (A_BUMP - A_ROOT) * DEG
    b = LIP_Z1
    I = b * T_T ** 3 / 12
    k = E_PLA * I / (R ** 3 * (al / 2 - math.sin(2 * al) / 4))
    F = k * delta
    phis = [al * i / 600 for i in range(601)]
    mfac = max(abs(math.sin(p) + s * mu * (1 - math.cos(p))) for p in phis for s in (1, -1))
    sig = 6 * F * R * mfac / (b * T_T ** 2)
    return F, sig, k, R * al


def brake_torque(mu, delta=DELTA, keep=1.0):
    """원판이 받침통에서 미끄러질 때 마찰 비틂(N·mm): 혹 쪽 + 반대쪽 기대는 곳(혹 힘) + 원판 무게. keep = 크리프 뒤 남은 힘 비율"""
    F = tongue_force(delta)[0] * keep
    m_g = disc_mass()[0]
    return mu * (2 * F + m_g * G_ACC) * BORE


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="088-cam.stl", label="달팽이 캠 + 손잡이 팔(한 몸)", count=1, make=cam_print,
         pose="캠 뒷면을 바닥에 놓고 허브와 손잡이 받침이 위로 서게 뽑아요. 서포트(허공을 받치는 가는 기둥) 필요 없음"),
    dict(file="088-disc.stl", label="멈춤쇠 원판(멈춤쇠 둘이 한 몸)", count=1, make=disc_print,
         pose="원판 뒷면을 바닥에 놓고 멈춤쇠 둘과 허브 고리가 위로 서게 뽑아요. 서포트 필요 없음"),
    dict(file="088-boss.stl", label="치우친 받침통(휨 혀가 한 몸)", count=1, make=boss_print,
         pose="앞면(넓은 테두리)을 바닥에 놓고 원통과 휨 혀가 위로 서게 뽑아요. 혀는 벽처럼 서서 층이 혀를 따라 쌓여요. 서포트 필요 없음"),
]
SKEWERS = [
    dict(len=SK_O, count=1, use=f"캠 축(뒤판 {HOLE_O} 에서 받침통, 캠, 앞 고리 순. 뒤끝은 뒤판 뒷면과 같게)", at=[HOLE_O]),
    dict(len=SK_F, count=1, use=f"받침통 돌림 막이(뒤판 {HOLE_F} 에서 받침통 막힌 구멍 끝까지)", at=[HOLE_F]),
    dict(len=H_LEN, count=1, use="손잡이(캠 손잡이 받침 구멍에 바닥까지 꽂음)", at=[]),
]
RINGS = {2: 1, 4: 0}
BUY = []


@lru_cache(None)
def cycle_span():
    """원본 자세에서 출발한 뒤 처음으로 온전히 미는 구간(걸리는 캠 각, 풀리는 캠 각). 걸림은 300~660° 사이"""
    return [s for s in spans(nominal()) if 300.0 <= s[0] < 660.0][0]


def _cycle_numbers():
    a, b = cycle_span()
    return b - a, 360.0 - (b - a)


_PUSH, _REST = _cycle_numbers()
_TB = brake_torque(0.3)

GUIDE = dict(
    principle="달팽이 캠(돌면서 다른 부품을 밀어 주는 판인데, 둘레가 달팽이 껍데기처럼 점점 작아지다가 「턱」 하나에서 뚝 끊겨요)을 손잡이로 계속 돌려요. "
              "그 앞에 있는 원판에는 멈춤쇠(턱에 걸리는 네모 돌기) 둘이 마주 보고 붙어 있어요. 원판의 중심은 캠 축에서 오른쪽으로 4 mm 어긋나 있어요. "
              "턱이 가까운 쪽 멈춤쇠를 밀면 원판이 함께 돌아요. 그런데 멈춤쇠가 먼 쪽으로 갈수록 캠 축에서 멀어져서, 어느 순간 턱 끝 밖으로 빠져 버려요. 그러면 원판은 서요(쉼). "
              f"캠이 한 바퀴를 마저 돌아 턱이 반대쪽 멈춤쇠에 닿으면 다시 밀어요. 그래서 캠은 쉬지 않고 도는데 원판은 캠 한 바퀴에 꼭 반 바퀴씩, 돌았다 쉬었다 해요(간헐 회전). "
              f"캠이 약 {_PUSH:.0f}° 도는 동안 원판이 돌고, 약 {_REST:.0f}° 동안 쉬어요.",
    steps=[
        f"꼬치를 잘라요. {SK_O} mm 2개(캠 축, 손잡이), {SK_F} mm 1개(받침통 돌림 막이). 자른 끝은 사포로 다듬어요.",
        f"받침통(뒤판에 붙어 원판을 받쳐 주는 짧은 통. 원통의 가운데가 캠 축 구멍에서 오른쪽으로 {E:g} mm 어긋나 있어요)을 넓은 테두리가 앞을 보게 들어요. "
        "원통 벽 한쪽은 얇게 떼어 낸 「휨 혀」이고, 끝에 작은 혹이 있어요.",
        "멈춤쇠 원판을 멈춤쇠가 앞을 보게 들고, 받침통의 원통 쪽(테두리 반대쪽)에서 원판 구멍을 끼워 테두리까지 밀어요. 휨 혀의 혹이 조금 눌리며 들어가요. 혀가 원판 구멍을 살짝 눌러 원판이 쉬는 동안 제자리에 서 있게 해요.",
        f"원판을 끼운 받침통을 함께 들고, 받침통 뒷면을 뒤판 앞면에 대고 두 구멍을 {HOLE_O}·{HOLE_F} 에 맞춰요. {SK_O} mm 꼬치를 뒤에서 {HOLE_O} 로 밀어 받침통을 꿰고, 뒤끝이 뒤판 뒷면과 같아질 때까지 넣어요. "
        f"{SK_F} mm 꼬치를 뒤에서 {HOLE_F} 로 끝까지 밀어 넣어요(받침통이 돌지 않게 막아요).",
        f"캠을 손잡이 받침이 앞을 보게 들고, 턱이 멈춤쇠에 닿지 않는 방향으로 돌려 {HOLE_O} 꼬치에 끼워 받침통 앞면까지 밀어요. 앞에서 2 mm 멈춤 고리를 종이 한 장만큼 띄워 끼워요.",
        f"{H_LEN} mm 꼬치를 손잡이 받침 구멍에 바닥까지 꽂아요.",
        "손잡이를 앞에서 보아 시계 방향으로 천천히 돌려요. 턱이 멈춤쇠를 밀어 원판이 반 바퀴 돌고, 멈춤쇠가 턱에서 빠지면 원판이 서요. 캠은 계속 돌아요.",
    ],
    ask=[
        "캠을 두 바퀴 돌리면 원판은 몇 바퀴 돌까요? 원판이 돌고 있는 동안과 서 있는 동안, 캠은 각각 몇 도쯤 돌까요?",
        "원판의 중심이 캠 축과 꼭 같다면 어떻게 될까요? 멈춤쇠가 턱에서 빠질 수 있을까요?",
    ],
    simplify=[
        f"캠 축을 3D 모델 자리에서 가장 가까운 구멍 {HOLE_O} 로 {math.hypot(OX - MODEL_O[0], OY - MODEL_O[1]):.1f} mm 옮겼어요(원판도 같이 옮겨 두 중심의 관계는 그대로). "
        f"원판 중심이 캠 축에서 오른쪽으로 어긋난 {E:g} mm, 멈춤쇠 자리(원판 중심에서 {RHO:g} mm, 한 변 {2 * SH:g} mm), 턱 끝 반지름 {RMAX:g} mm·뿌리 {RMIN:g} mm, 원판 반지름 {R_DISC:g} mm 는 모델과 같아요.",
        f"4 mm 어긋난 두 중심은 10 mm 구멍 격자에 맞출 수 없어요. 그래서 모델의 「치우친 보스」를 치우친 받침통으로 뽑아, 캠 꼬치({HOLE_O})와 돌림 막이 꼬치({HOLE_F}) 둘에 꿰어 뒤판에 붙였어요. "
        f"받침통의 원통(반지름 {RB:g} mm, 가운데가 캠 축에서 오른쪽 {E:g} mm)에 원판이 끼워져 돌아요. 모델의 보스(반지름 10.5)보다 굵게 한 것은 꼬치 구멍 둘과 휨 혀가 들어가야 해서예요.",
        f"휨 혀(가벼운 마찰 받침)는 모델에 없어요. 원판은 무게가 고르게 퍼져 있어 쉬는 동안 저절로 돌 힘은 없지만, 손잡이를 빨리 돌리면 풀린 원판이 기세로 더 돌아가요(혀가 없으면 1초에 2바퀴로 돌릴 때 수십 도). "
        f"그래서 받침통 원통 벽을 원호 모양 혀(두께 {T_T:g} mm)로 떼어 내고, 끝의 혹이 원판 구멍을 {DELTA:g} mm 눌러(약 {tongue_force()[0]:.0f} 뉴턴) 마찰로 잡게 했어요. 혹이 맨 위에 있어 원판은 늘 받침통 아래쪽 면에 기대어 돌아요. "
        "원판 뒷면을 뒤판에 대고 문지르는 방법은 원판을 뒤로 눌러 줄 것이 따로 있어야 해서 쓰지 않았어요.",
        f"멈춤쇠 밑동(캠 판보다 뒤쪽, 뒤판 앞면에서 {FL_Z1:g} mm 까지)을 반지름 방향으로 {FL_IN + FL_OUT + 2 * SH:g} mm 로 넓혔어요. 거꾸로 돌리면 캠 둘레가 멈춤쇠를 쐐기처럼 바깥으로 세게 밀어서, 세워 뽑힌 멈춤쇠 뿌리가 부러지지 않게 하려고요. 캠과 만나는 부분(한 변 {2 * SH:g} mm)은 모델과 같아요.",
        f"캠 둘레가 턱 끝에서 줄어드는 모양을 모델의 코사인 곡선보다 턱 끝 바로 뒤에서 조금 빨리 낮췄어요. 멈춤쇠가 턱에서 빠진 뒤 캠이 멈춤쇠 밑을 스치지 않고 바로 떨어지게 하려고요. 턱 끝·뿌리 반지름과 줄어드는 각({A1:g}°)은 같아요.",
        f"모델의 캠은 축이 같이 돌지만, 여기서는 꼬치가 뒤판과 받침통에 꼭 끼어 멈춰 있고 캠이 그 둘레를 돌아요(한쪽 0.2 mm 헐거움). 캠에는 손잡이 팔(꼬치 구멍이 축에서 {RH:g} mm)을 한 몸으로 달았어요.",
        f"모델처럼 원판 멈춤쇠는 판에 붙은 네모 돌기예요. 캠 판(두께 {CAM_T:g} mm)이 받침통 앞에 있어서, 멈춤쇠를 원판 판에서 앞으로 {ST_Z1 - D_Z1:g} mm 길게 세워 캠과 같은 높이에서 만나게 했어요. 원판과 캠은 가벼워지게 창을 뚫었어요.",
        f"멈춤쇠 안쪽 면(원판 중심 쪽)을 앞쪽 모서리에서 {SLANT:g} mm 비스듬히 깎았어요. 모델의 네모 그대로면 멈춤쇠가 풀리는 순간 턱 끝이 안쪽 면을 바깥으로 밀며 잠깐 스쳐요. 미는 면(뒤쪽 면)과 바깥쪽은 모델과 같아요.",
        "모델의 이름표·회전 화살표는 없어요.",
    ],
    note="모두 서포트 없이 뽑아요. 받침통의 휨 혀와 멈춤쇠는 벽 3겹 이상, 채움 20% 이상으로 뽑아요. 원판 구멍이 너무 빡빡해 잘 안 들어가면 혀의 혹을 사포로 조금 갈아요(원판을 손가락으로 돌려 보아 살짝 뻑뻑하면 알맞아요). "
         "손잡이는 앞에서 보아 시계 방향으로만 돌려요. 거꾸로 돌리면 캠 둘레의 오르막이 멈춤쇠 안쪽을 쐐기처럼 밀어 걸려요. 걸리면 억지로 돌리지 말고(멈춤쇠가 부러질 수 있어요) 다시 시계 방향으로 돌려요.",
)


# ═════════════════ 검사 도우미 ═════════════════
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


def _modulus(g):
    """단면의 굽힘 단면 계수 최솟값(굽히는 방향을 15° 씩 돌려 가며). 단위 세제곱밀리미터"""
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


def _offsets():
    """캠 축(꼬치 둘레)·원판(받침통 둘레)이 놀 수 있는 자리: 캠 9곳 × 원판 둘(혹이 누른 자리, 반대쪽 끝) + 원판 대각 넷"""
    s = SHIFT
    cams = [(dx, dy) for dx in (-s, 0.0, s) for dy in (-s, 0.0, s)]
    out = [(c, DD0) for c in cams]
    out += [((0.0, 0.0), (dx, dy)) for dx in (-s, s) for dy in (-s, s)]
    out += [((s, -s), (-s, s)), ((-s, s), (s, -s))]
    return out


@lru_cache(None)
def play_runs():
    """놀음 자리마다 캠 3바퀴(1° 간격)를 원본 자세에서 출발해 돌린 결과"""
    res = []
    for dc, dd in _offsets():
        psi0 = 0.0
        # 원본 자세가 그 놀음에서 겹치면 겹치지 않게 앞으로 민 뒤 출발
        psi0 = _resolve(0.0, psi0, dc, dd)
        tr = track(0.0, 1080.0, 1.0, psi0, dc, dd)
        res.append((dc, dd, tr))
    return res


def _rest_gap(tr, dc, dd, after=10.0):
    """쉬는 동안(풀린 뒤 after 도부터 다음에 걸리기 after 도 전까지) 캠과 멈춤쇠 사이 가장 가까운 거리"""
    best = 9e9
    sp = spans(tr)
    ends = [b for _, b in sp]
    for th, psi in tr[::2]:
        if th < 360.0:
            continue
        if any(a - after <= th <= b + after for a, b in sp):
            continue
        best = min(best, cam2d(th, dc).distance(stops2d(psi, dd)))
    return best, ends


def reverse_jam(theta0, psi0, dc=(0.0, 0.0), dd=DD0):
    """θ0(쉬는 자세)에서 캠을 거꾸로 돌릴 때 처음 닿는 곳: 거꾸로 돈 각, 맞닿음 정보"""
    th = theta0
    while th > theta0 - 400.0 and _ov(th, psi0, dc, dd) <= 1e-7:
        th -= 0.25
    c = cam2d(th + 0.25, dc)
    s = stops2d(psi0, dd)
    p, q = nearest_points(c, s)
    d = max(p.distance(q), 1e-12)
    nx, ny = (q.x - p.x) / d, (q.y - p.y) / d
    bx, by = BX + dd[0], BY + dd[1]
    rx, ry = p.x - bx, p.y - by
    turn = rx * ny - ry * nx                 # 반시계(거꾸로)로 돌리는 팔
    slide = abs(rx * nx + ry * ny)
    ox, oy = p.x - OX - dc[0], p.y - OY - dc[1]
    radial = abs((ox * nx + oy * ny) / math.hypot(ox, oy))
    cam_arm = abs(ox * ny - oy * nx)         # 캠 축에 대한 맞닿는 힘의 팔(작을수록 손 힘이 크게 불어남)
    return theta0 - th, turn, slide, radial, cam_arm


@lru_cache(None)
def stop_root():
    """멈춤쇠 뿌리 단면(뽑는 자세에서 잘라 잼): 밑동 위(캠 높이 부분의 뿌리)와 원판 판 바로 위(밑동 뿌리)의 굽힘 단면 계수 최솟값"""
    top = [p for p in K.D.polys(K.D.man_slice(disc_print(), FL_Z1 - D_Z0 + 0.1)) if p.area < 80.0]
    root = [p for p in K.D.polys(K.D.man_slice(disc_print(), D_Z1 - D_Z0 + 0.1)) if p.area < 150.0]
    z_top = min(_modulus(p) for p in top) if len(top) == 2 else 0.0
    z_root = min(_modulus(p) for p in root) if len(root) == 2 else 0.0
    return z_top, z_root, len(top), len(root)


# ═════════════════ 검사 ═════════════════
def check():
    rows = []
    S = statics()
    # 1 축 자리: 받침통을 잘라 원통 가운데와 캠 꼬치 구멍 가운데 사이를 잼
    sec = K.D.man_slice(boss_asm(), 5.0)
    outer = max(K.D.polys(sec), key=lambda p: p.area)
    ring_pts = np.array(outer.exterior.coords)
    rr = np.hypot(ring_pts[:, 0] - BX, ring_pts[:, 1] - BY)
    keep = ring_pts[np.abs(rr - RB) < 0.05]               # 원통 면(혀·혹 빼고)
    A = np.c_[2 * keep[:, 0], 2 * keep[:, 1], np.ones(len(keep))]
    cx, cy, _ = np.linalg.lstsq(A, (keep ** 2).sum(1), rcond=None)[0]
    holes = [Polygon(r) for r in outer.interiors]
    ho = min(holes, key=lambda h: h.distance(Point(OX, OY))).centroid
    e_meas = math.hypot(cx - ho.x, cy - ho.y)
    ok_h = K.name_of(OX, OY) == HOLE_O and K.name_of(FX, FY) == HOLE_F
    rows.append(K.row("축 자리: 캠 축은 뒤판 구멍, 원판 중심은 받침통 원통(캠 축에서 오른쪽 4 mm, 잘라서 잼)",
                      ok_h and abs(e_meas - E) < 0.05 and abs(cy - OY) < 0.05 and cx > ho.x,
                      f"캠 축 {HOLE_O}, 받침통 돌림 막이 {HOLE_F}. 받침통을 뒤판에서 5 mm 앞에서 잘라 원통 면에 원을 맞추면 가운데가 캠 꼬치 구멍 가운데에서 오른쪽으로 {e_meas:.3f} mm"
                      f"(모델 {E:g} mm), 높이 차 {abs(cy - OY):.3f} mm. 3D 모델의 캠 축 ({MODEL_O[0]:g}, {MODEL_O[1]:g}) 에서 {HOLE_O} 로 {math.hypot(OX - MODEL_O[0], OY - MODEL_O[1]):.1f} mm 옮김"))
    # 2 캠 네 바퀴: 원판 반 바퀴씩, 밀기·쉼
    t = nominal()
    at = dict(((round(th, 2), p) for th, p in t))
    adv = [at[240.0 + 360.0 * (k + 1)] - at[240.0 + 360.0 * k] for k in range(3)]
    sp = spans(t)
    per_rev = [len([s for s in sp if 240.0 + 360.0 * k <= s[0] < 240.0 + 360.0 * (k + 1)]) for k in range(3)]
    pushes = [b - a for a, b in sp if a > 1.0 and b < 1439.0]
    rows.append(K.row("캠 한 바퀴에 원판 반 바퀴(180°), 네 바퀴 이어 돌려도 어긋남이 쌓이지 않음, 밀기·쉼 각이 모델과 같음(평면 모양을 0.25° 마다 돌려서 풂)",
                      all(abs(a - 180.0) < 0.01 for a in adv) and per_rev == [1, 1, 1] and all(abs(p - 188.62) < 3.0 for p in pushes),
                      f"캠 바퀴마다 원판이 {', '.join(f'{a:.3f}' for a in adv)}° 돌았어요(어긋남이 쌓이지 않음: 풀리는 자리가 늘 같은 모양으로 정해져서). "
                      f"한 바퀴에 원판이 움직이는 구간 {per_rev[0]}번, 캠이 {', '.join(f'{p:.1f}' for p in pushes[:3])}° 도는 동안 밀고 나머지 {360 - pushes[0]:.1f}° 는 쉬어요(모델 188.6°·171.4°)"))
    # 3 놀음 ±0.3
    runs = play_runs()
    bad, advs, pushes2, gaps, catch_r = [], [], [], [], []
    for dc, dd, tr in runs:
        a2 = dict(tr)
        ad = [a2[600.0] - a2[240.0], a2[960.0] - a2[600.0]]
        advs += ad
        sp2 = [s for s in spans(tr) if 240.0 <= s[0] < 960.0]
        pushes2 += [b - a for a, b in sp2]
        g, _ = _rest_gap(tr, dc, dd)
        gaps.append(g)
        if any(abs(v - 180.0) > 0.01 for v in ad) or len(sp2) != 2:
            bad.append((dc, dd))
        for a, b in sp2:
            psi_a = a2[a + 1.0]
            ci = contact(a + 1.0, psi_a, dc, dd)
            catch_r.append(ci["rO"])
    rows.append(K.row(f"꼬치·받침통 놀음 ±{SHIFT} mm(캠 축 9곳과 원판 자리 여러 곳을 엮어 {len(runs)}가지)에서도 캠 한 바퀴에 반 바퀴, 쉬는 동안 안 닿음, 턱 면 가운데로 다시 걸림",
                      not bad and min(gaps) > 0.1 and RMIN + 0.5 <= min(catch_r) and max(catch_r) <= RMAX - 0.5,
                      f"캠 3바퀴씩 1° 간격으로 돌려 첫 밀기 뒤 두 바퀴 동안 바퀴마다 원판이 {min(advs):.3f}~{max(advs):.3f}° 돌았어요. 미는 구간 {min(pushes2):.1f}~{max(pushes2):.1f}°. "
                      f"풀린 뒤 10° 지나서부터 다음에 걸리기 10° 전까지 캠과 멈춤쇠 사이 가장 가까운 틈 {min(gaps):.2f} mm. "
                      f"턱이 다음 멈춤쇠에 처음 닿는 곳은 캠 축에서 {min(catch_r):.1f}~{max(catch_r):.1f} mm(턱 면 {RMIN:g}~{RMAX:g} mm 의 가운데 쪽): 턱 끝이 멈춤쇠 모서리를 마주 들이받지 않아요"
                      + (f". 어긋난 자리 {len(bad)}곳" if bad else "")))
    # 4 미는 방향(끼임 없음)
    worst = {mu: 9e9 for mu in MU_CHECK}
    radial_end, worst_hand, max_push = [], {mu: 0.0 for mu in MU_CHECK}, 0.0
    sp_n = cycle_span()
    for th, psi in t:
        if not (sp_n[0] < th <= sp_n[1]):
            continue
        ci = contact(th, psi)
        if ci["radial"] > 0.7:
            radial_end.append(sp_n[1] - th)
            continue
        for mu in MU_CHECK:
            net = ci["arm_n"] - mu * (ci["arm_t"] + BORE)
            worst[mu] = min(worst[mu], net)
            if net > 0:
                N = brake_torque(mu, DELTA + DEL_ERR) / net
                max_push = max(max_push, N)
                Tc = N * (abs(ci["cam_n"]) + mu * ci["cam_t"] + mu * K.TURN_D / 2)
                worst_hand[mu] = max(worst_hand[mu], Tc / RH)
    rows.append(K.row(f"턱이 멈춤쇠를 밀 때 끼지 않음, 손잡이 힘 8 뉴턴 아래(마찰 계수 {'·'.join(f'{m:g}' for m in MU_CHECK)} 모두, 실제 맞닿는 점·방향에서 잼)",
                      all(v > 5.0 for v in worst.values()) and (not radial_end or max(radial_end) <= 0.5) and max(worst_hand.values()) < 8.0,
                      "밀기 한 번을 0.25° 마다 재었어요. 턱 면이 멈춤쇠를 미는 힘이 원판을 돌리는 팔에서 마찰(맞닿는 면 + 받침통 구멍)에 쓰이는 팔을 빼고도 "
                      + ", ".join(f"마찰 계수 {m:g} 이면 {worst[m]:.1f} mm" for m in MU_CHECK) + " 남아요(0 보다 크면 밀림). "
                      + (f"턱 끝이 멈춤쇠 안쪽 면을 바깥으로만 미는 자세는 멈춤쇠가 빠지는 마지막 {max(radial_end):.2f}° 뿐이에요. " if radial_end else "턱 끝이 멈춤쇠 안쪽 면을 바깥으로만 미는(원판을 돌리지 못하는) 자세는 한 번도 없어요. 멈춤쇠 안쪽 면을 비스듬히 깎아서 턱 끝이 모서리에서 바로 빠져요. ")
                      + f"혀가 출력 오차로 {DEL_ERR:g} mm 더 휘어 마찰이 가장 클 때 손잡이에 드는 힘 " + ", ".join(f"{worst_hand[m]:.1f} 뉴턴(마찰 계수 {m:g})" for m in MU_CHECK) + ": 손으로 가볍게 돌려요",
                      ))
    # 5 쉬는 동안 잡기·기세로 넘쳐 돎
    m_g, I, c_off = disc_mass()
    t_unb = m_g * G_ACC * c_off
    F, sig, k, L = tongue_force()
    tb = {mu: brake_torque(mu) for mu in MU_CHECK}
    d_lo = DELTA - DEL_ERR
    tb_low = brake_torque(0.3, d_lo, CREEP)            # 덜 휘고 크리프로 힘이 반이 된 가장 나쁜 경우
    rel = sp_n[1]
    rate = max((psi_of(th) - psi_of(th - 1.0)) for th in np.arange(rel - 10.0, rel + 0.01, 1.0))
    w = 2 * math.pi * FAST_RPS * rate
    ke = 0.5 * I * w * w * 1000.0                     # N·mm(= 밀리줄)
    over = {mu: math.degrees(ke / brake_torque(mu, d_lo, CREEP)) for mu in MU_CHECK}
    over_free = math.degrees(ke / (0.3 * m_g * G_ACC * BORE))
    # 넘쳐 돈 원판이 다음 바퀴에 제자리를 찾는지(실제 모양으로 돌려 봄)
    p5 = dict(t)[round(rel + 5.0, 2)]
    ref = dict(track(rel + 5.0, rel + 5.0 + 730.0, 1.0, p5))
    th_end = rel + 5.0 + 720.0
    ok_os = True
    for d in (-10.0, 5.0, 15.0, 30.0):
        e2 = dict(track(rel + 5.0, rel + 5.0 + 730.0, 1.0, p5 + d))
        ok_os &= abs(e2[th_end] - ref[th_end]) < 0.01
    t_unb5 = m_g * G_ACC * max(c_off, 0.5)
    rows.append(K.row("쉬는 동안 원판이 저절로 돌지 않음, 빨리 돌려도 풀린 원판이 기세로 넘쳐 돌지 않음(휨 혀 마찰 받침)",
                      t_unb5 * 5 < tb[0.3] and max(over.values()) < 15.0 and ok_os,
                      f"원판 무게 {m_g:.1f} g, 무게중심이 원판 중심에서 {c_off:.3f} mm 라 원판을 돌리려는 무게의 힘은 거의 0 이고(출력이 고르지 않아 0.5 mm 벗어나도 원판 테두리에서 {t_unb5 / R_DISC * 1000:.1f} 밀리뉴턴), 쉬는 동안 캠은 원판·멈춤쇠에 닿지 않아요. "
                      f"휨 혀가 {DELTA:g} mm 휘어 혹이 {F:.2f} 뉴턴으로 원판 구멍을 눌러, 원판 테두리를 {tb[0.3] / R_DISC:.2f}(마찰 계수 0.3)~{tb[0.5] / R_DISC:.2f}(0.5) 뉴턴으로 밀어야 원판이 돌아요(0.5 mm 벗어난 무게의 힘의 {tb[0.3] / t_unb5:.0f}배). "
                      f"손잡이를 1초에 {FAST_RPS:g}바퀴(아주 빨리) 돌리면 풀리는 순간 원판 빠르기가 캠의 {rate:.2f}배, 원판 운동 에너지 {ke:.2f} 밀리줄. 혀가 출력 오차로 {DEL_ERR:g} mm 덜 휘고({d_lo:.2f} mm) 몇 주 뒤 크리프(늘 휜 플라스틱이 조금씩 풀림)로 누르는 힘이 반으로 줄어도 "
                      + ", ".join(f"{over[m]:.1f}°(마찰 계수 {m:g})" for m in MU_CHECK) + f" 만 더 돌고 서요(기준 15°, 혀가 없으면 약 {over_free:.0f}°). "
                      f"원판을 풀린 자리에서 10° 뒤로, 5°·15°·30° 앞으로 옮겨 놓고 캠을 두 바퀴 더 돌려 보면 {'모두 다음 걸림에서' if ok_os else '일부가 못'} 제자리(바퀴마다 반 바퀴)로 돌아와요. 앞으로 넘쳐 돈 만큼 다음 밀기가 짧아질 뿐 어긋남이 쌓이지 않아요"))
    # 6 휨 혀
    d_hi = DELTA + DEL_ERR
    s_rest_hi = tongue_force(d_hi)[1]
    s_run_hi = tongue_force(d_hi, max(MU_CHECK))[1]
    F_hi = tongue_force(d_hi)[0]
    # 혀 안쪽 틈: 가장 많이 휠 때도 혀가 받침통 몸에 안 닿음
    slot_left = SLOT - d_hi
    # 혀 마찰이 받침통을 돌리려는 힘을 L7 꼬치가 받음(K7 둘레로 도는 것을 10 mm 떨어진 L7 이 막음)
    tq_boss = brake_torque(max(MU_CHECK), d_hi)
    f_l7 = tq_boss / math.hypot(FX - OX, FY - OY)
    rows.append(K.row("휨 혀(출력 스프링, 굽은 보로 풂): 두께 2 mm, 쉴 때 응력 10 아래, 원판이 돌며 끌 때도 15 아래, 층이 혀를 따라 쌓임",
                      T_T >= 2.0 and s_rest_hi < 10.0 and s_run_hi < SIG_OK and slot_left >= 0.5 and tb_low > 5 * t_unb5,
                      f"혀는 원통 벽을 원호({A_FREE - A_ROOT:g}°, 뿌리에서 혹까지 {L:.1f} mm, 두께 {T_T:g} mm, 높이 {LIP_Z1:g} mm)로 떼어 낸 굽은 외팔보예요(뿌리 말고는 몸과 {SLOT:g} mm 틈, 끝 {END_GAP:g} mm 틈). "
                      f"혹을 1 뉴턴으로 누르면 {1 / k:.3f} mm 휘어요(곧은 보로 어림하면 4배 넘게 무르게 나와 힘을 작게 잡아요). "
                      f"조립하면 {DELTA:g} mm 휘어 {F:.1f} 뉴턴, 늘 걸려 있는 응력 {sig:.1f}. 출력 오차로 {DEL_ERR:g} mm 더 휘면 {F_hi:.1f} 뉴턴, 쉴 때 응력 {s_rest_hi:.1f}(크리프를 줄이려고 10 아래), "
                      f"원판이 돌며 혹을 끌 때(마찰 계수 {max(MU_CHECK):g}) {s_run_hi:.1f}(기준 {SIG_OK:g} 아래). 혀 안쪽 틈은 가장 많이 휠 때도 {slot_left:.2f} mm 남아요. "
                      f"덜 휘고 힘이 반으로 줄어도 원판 테두리에서 {tb_low / R_DISC:.2f} 뉴턴을 버텨요(0.5 mm 벗어난 무게의 힘의 {tb_low / t_unb5:.0f}배). "
                      f"혀 마찰이 받침통을 돌리려는 힘은 {HOLE_F} 꼬치가 {f_l7:.1f} 뉴턴으로 받아요(꼬치는 넉넉히 견뎌요). "
                      "받침통을 앞면을 바닥에 놓고 뽑으면 혀가 벽처럼 서서 출력 층이 혀를 따라 쌓이고, 혀는 층 면 안에서 휘어요"))
    # 7 거꾸로 돌리면
    rv = []
    for th0 in (sp_n[1] + 5.0, sp_n[1] + 90.0, sp_n[0] + 360.0 - 5.0):
        rv.append(reverse_jam(th0, psi_of(th0)))
    back = min(r[0] for r in rv)
    lock = max(r[1] / (r[2] + BORE) for r in rv)
    arm_rev = min(r[4] for r in rv)
    z_top, z_root, _, _ = stop_root()
    # 걸린 채 손잡이를 거꾸로 F 뉴턴으로 밀면 멈춤쇠를 F·RH/arm_rev 로 바깥으로 밂. 그 힘이 캠 판 앞끝(가장 긴 팔)에 걸린다고 봄
    lev_top, lev_root = CAM_Z1 - FL_Z1, CAM_Z1 - D_Z1
    n_lim = min(12.0 * z_top / lev_top, 12.0 * z_root / lev_root) if z_top and z_root else 0.0
    hand_lim = n_lim * arm_rev / RH
    n_lim0 = 12.0 * z_top / (CAM_Z1 - D_Z1) if z_top else 0.0      # 밑동이 없을 때(멈춤쇠가 원판 판에서 바로 섬)
    rows.append(K.row("거꾸로 돌리면: 원판은 뒤로 돌지 않고 캠이 걸려 멈춤, 걸린 채 손잡이를 5 뉴턴으로 밀어도 멈춤쇠 뿌리 층 사이 응력 12 아래(학생 글에 적음)",
                      lock < min(MU_CHECK) and back > 30.0 and hand_lim >= 5.0,
                      f"쉬는 자세 셋에서 캠을 거꾸로 돌려 보면 {back:.0f}°~{max(r[0] for r in rv):.0f}° 돈 뒤 캠 둘레의 오르막이 멈춤쇠 안쪽 면에 닿아요. 미는 방향이 거의 캠 축에서 바깥쪽이라"
                      f"(원판을 돌리는 팔 / 마찰 팔 = {lock:.2f}, 마찰 계수 0.3 보다 작음) 원판은 돌지 않고 캠이 걸려 서요. "
                      f"이 힘의 캠 축에 대한 팔이 {arm_rev:.1f} mm 뿐이라 손잡이(팔 {RH:g} mm)를 거꾸로 1 뉴턴 밀면 멈춤쇠를 {RH / arm_rev:.0f} 뉴턴으로 바깥으로 밀어요(쐐기). "
                      f"그래서 멈춤쇠 밑동(캠보다 뒤쪽)을 반지름 방향으로 넓혔어요: 손잡이를 {hand_lim:.1f} 뉴턴까지 거꾸로 밀어도 멈춤쇠 뿌리 층 사이 응력이 12 아래예요(밑동이 없으면 {n_lim0 * arm_rev / RH:.1f} 뉴턴). "
                      "그래도 세게 거꾸로 돌리면 부러질 수 있어 시계 방향으로만 돌리고, 걸리면 억지로 돌리지 말라고 적었어요"))
    # 8 멈춤쇠·캠 높이
    zs = dict(받침통=(0.0, LIP_Z1), 원판판=(D_Z0, D_Z1), 허브고리=(D_Z0, HUB_Z1), 멈춤쇠밑동=(D_Z1, FL_Z1), 멈춤쇠=(D_Z1, ST_Z1), 캠판=(CAM_Z0, CAM_Z1), 캠허브=(CAM_Z1, CHUB_Z1), 고리=(RING_Z0, RING_Z0 + RING_T))
    ok_z = (ST_Z1 >= CAM_Z1 + 0.5 and FL_Z1 <= CAM_Z0 - 0.5 and D_Z1 <= CAM_Z0 - 2.0 and HUB_Z1 < BS_Z1 and CAM_Z0 > LIP_Z1 and RING_Z0 > CHUB_Z1 and SK_O_Z1 - RING_Z0 - RING_T >= 1.0)
    rows.append(K.row("앞뒤 쌓기: 멈춤쇠가 캠 판 높이를 다 덮음, 원판은 뒤판과 받침통 테두리 사이에서 헐겁게, 캠은 받침통 앞면에 기댐", ok_z,
                      "뒤판 앞면에서 " + ", ".join(f"{k} {a:g}~{b:g}" for k, (a, b) in zs.items())
                      + f" mm. 멈춤쇠가 캠 판({CAM_Z0:g}~{CAM_Z1:g})을 다 덮고 {ST_Z1 - CAM_Z1:g} mm 더 나와요. 넓힌 밑동은 캠 판보다 {CAM_Z0 - FL_Z1:.1f} mm 뒤에서 끝나요. 원판 앞뒤 틈 {D_Z0:g}·{BS_Z1 - HUB_Z1:g} mm, {HOLE_O} 꼬치 앞끝 {SK_O_Z1:g}(고리보다 {SK_O_Z1 - RING_Z0 - RING_T:.1f} mm 더)"))
    # 9 입체 겹침(여러 자세)
    worst_v, where = 0.0, ""
    poses = [10.0 * k + 2.0 for k in range(36)] + [sp_n[0] - 360.0 + 2.0 * k for k in range(6)] + [sp_n[1] - 360.0 - 4.0 + 2.0 * k for k in range(6)]
    names_s = list(S)
    bbs = {nm: S[nm].bounding_box() for nm in names_s}

    def meet(p, q):
        return all(p[i] < q[i + 3] and q[i] < p[i + 3] for i in range(3))
    for th in poses:
        mv = dict(disc=disc_asm(psi_of(th % 360.0 + 360.0) - 180.0), cam=cam_asm(th), handle=handle_asm(th))
        nm = list(mv)
        bm = {k: v.bounding_box() for k, v in mv.items()}
        for i, a in enumerate(nm):
            for b in nm[i + 1:]:
                if meet(bm[a], bm[b]):
                    v = vol(mv[a] ^ mv[b])
                    if v > worst_v:
                        worst_v, where = v, f"{KO[a]}와 {KO[b]}, 캠 {th:g}°"
            for s_ in names_s:
                if meet(bm[a], bbs[s_]):
                    v = vol(mv[a] ^ S[s_])
                    if v > worst_v:
                        worst_v, where = v, f"{KO[a]}와 {KO[s_]}, 캠 {th:g}°"
    for i, a in enumerate(names_s):
        for b in names_s[i + 1:]:
            if a in ("board", "base") and b in ("board", "base"):
                continue
            v = vol(S[a] ^ S[b])
            if v > worst_v:
                worst_v, where = v, f"{KO[a]}와 {KO[b]}"
    rows.append(K.row(f"입체 부품 겹침 0 (캠 {len(poses)}자세, 밀기 시작·풀림 둘레 포함, 꼬치·고리·손잡이·뒤판·바닥판·받침통 따로따로)", worst_v < 0.01,
                      f"겹친 부피 가장 클 때 {worst_v:.4f} 세제곱밀리미터" + (f"({where})" if worst_v >= 0.01 else "") + f". 받침통은 혀가 휜 모양, 원판은 혹에 밀려 위로 {DD0[1]:.2f} mm 옮겨 아래쪽 면에 기댄 자리로 쟀어요"))
    # 10 조립 순서
    disc_in = disc_local().translate((BX + DD0[0], BY + DD0[1], 0.0))
    path1 = max(vol(disc_in.translate((0.0, 0.0, -float(dz))) ^ S["boss"]) for dz in (2, 5, 9, 14, 20))
    th_a = sp_n[1] - 360.0 + 60.0
    cam_a = cam_asm(th_a)
    blockers = [disc_asm(psi_of(th_a + 360.0) - 180.0), S["boss"], S["skO"], S["skF"]]
    path2 = max(vol(cam_a.translate((0.0, 0.0, float(dz))) ^ b) for dz in range(0, 41, 2) for b in blockers)
    rows.append(K.row("조립 순서: 원판을 받침통 뒤쪽에서 끼움, 받침통을 꼬치 둘로 뒤판에 붙임, 캠을 앞에서 꼬치에 끼움(걸리는 곳 없음)", path1 < 0.01 and path2 < 0.01,
                      f"원판을 받침통 원통 뒤끝 쪽에서 테두리까지 밀어 넣는 길 5곳의 겹침 {path1:.4f}(혀는 혹이 눌려 휜 모양). 캠을 쉬는 자세(턱이 멈춤쇠에 안 닿는 방향)로 들고 40 mm 앞에서 "
                      f"받침통 앞면까지 밀어 넣는 길 21곳에서 원판·멈춤쇠·받침통·꼬치와의 겹침 {path2:.4f} 세제곱밀리미터"))
    # 11 손잡이
    hx, hy = handle_local()
    low_y = OY - RH - K.SKEWER_D / 2 - K.BASE_TOP
    rows.append(K.row("손잡이(축에서 18 mm 이상, 맨 앞, 8 mm 이상 물림, 꼬치 끝 60 mm 이내, 손가락 자리 12 mm 이상)",
                      RH >= 18.0 and H_GRIP >= 8.0 and H_Z0 + H_LEN <= 60.0 and PAD_Z1 - ST_Z1 >= 12.0 and PAD_Z1 >= 12.0 and low_y >= 12.0 and H_Z0 > ST_Z1,
                      f"손잡이 꼬치 구멍이 캠 축에서 {RH:g} mm, 꼬치가 {H_GRIP:g} mm 물리고 앞으로 {H_LEN - H_GRIP:g} mm 나와요. 꼬치 앞끝 {H_Z0 + H_LEN:g} mm. "
                      f"손으로 잡는 곳(손잡이 받침 앞면 {PAD_Z1:g} mm 앞)은 뒤판과 {PAD_Z1:g} mm, 원판 멈춤쇠 앞끝({ST_Z1:g})과 {PAD_Z1 - ST_Z1:g} mm, 가장 낮을 때 바닥판과 {low_y:.0f} mm. "
                      f"손잡이 꼬치 뒤끝({H_Z0:g})도 멈춤쇠 앞끝보다 앞이라 어느 각도에서도 원판에 안 닿아요(겹침 검사에 포함)"))
    # 12 꼬치
    rows.append(K.row("꼬치 길이(5 mm 단위)·외팔 40 mm 이내, 막힌 구멍 천장 2 mm 이상", all(s["len"] % 5 == 0 for s in SKEWERS) and SK_O_Z1 <= 40.0 and LIP_Z1 - F_DEPTH >= 2.0
                      and SK_F - K.BOARD_T <= F_DEPTH,
                      f"{HOLE_O} {SK_O} mm: 뒤판 앞으로 {SK_O_Z1:g} mm(받침통 {LIP_Z1:g} mm 를 지나 캠·고리까지). {HOLE_F} {SK_F} mm: 받침통 막힌 구멍(깊이 {F_DEPTH:g}, 천장 {LIP_Z1 - F_DEPTH:.1f} mm) 속 {SK_F - K.BOARD_T:g} mm 까지. 손잡이 {H_LEN} mm"))
    # 13 멈춤쇠 뿌리 층 사이 응력
    z_top, z_root, n_top, n_root = stop_root()
    sig_top = 10.0 * (ST_Z1 - FL_Z1) / z_top if z_top else 99.0
    sig_root = 10.0 * (ST_Z1 - D_Z1) / z_root if z_root else 99.0
    push_n = max_push                                    # 앞으로 돌릴 때 턱이 멈춤쇠를 미는 힘(4번 검사에서 실제 맞닿는 팔로 푼 값)
    rows.append(K.row("멈춤쇠 뿌리: 끝을 옆으로 10 뉴턴 밀어도 층 사이 응력 12 아래(밑동 위와 원판 판 바로 위를 잘라 잼)",
                      n_top == 2 and n_root == 2 and max(sig_top, sig_root) < 12.0,
                      f"멈춤쇠는 세워 뽑혀 층이 멈춤쇠를 가로질러요. 밑동 위 단면 {n_top}개(굽힘 단면 계수 {z_top:.1f}, 끝까지 {ST_Z1 - FL_Z1:g} mm), 판 바로 위 밑동 단면 {n_root}개({z_root:.1f}, 끝까지 {ST_Z1 - D_Z1:g} mm). "
                      f"10 뉴턴이면 응력 {sig_top:.1f}·{sig_root:.1f}(층 사이 견딤 약 20). 앞으로 돌릴 때 턱이 미는 힘은 가장 클 때 {push_n:.1f} 뉴턴이에요"))
    # 13-2 손잡이 받침(세워 뽑힘)
    psl = [p for p in K.D.polys(K.D.man_slice(cam_print(), CHUB_Z1 - CAM_Z0 + 0.1)) if p.distance(Point(*handle_local())) < 4.0]
    z_pad = min(_modulus(p) for p in psl) if psl else 0.0
    lev_pad = H_Z0 + H_LEN - CHUB_Z1
    sig_pad = 10.0 * lev_pad / z_pad if z_pad else 99.0
    rows.append(K.row("손잡이 받침: 손잡이 꼬치 끝을 옆으로 10 뉴턴 밀어도 층 사이 응력 12 아래(팔 바로 위를 잘라 잼)", len(psl) == 1 and sig_pad < 12.0,
                      f"손잡이 받침은 세워 뽑혀 층이 가로질러요. 팔 앞면 바로 위 단면 굽힘 단면 계수 {z_pad:.1f}, 꼬치 끝까지 {lev_pad:g} mm 라 10 뉴턴이면 응력 {sig_pad:.1f}"))
    # 14 살 두께
    walls = dict(캠_창=K.min_wall(cam_plate2d()), 원판_창=K.min_wall(disc_plan()), 원판_허브=HUB_R - BORE,
                 받침통_구멍=K.min_wall(K.D.man_slice(boss_asm(), 4.0)), 받침통_테두리=K.min_wall(K.D.man_slice(boss_asm(), 10.5)),
                 혀=T_T, 테두리_혀앞=LIP_R - LIP_CUT, 받침통_천장=LIP_Z1 - F_DEPTH, 캠_허브=CHUB_R - K.TURN_D / 2,
                 손잡이받침=PAD_R - K.FIT_D / 2, 손잡이_구멍바닥=H_Z0 - CAM_Z1, 멈춤쇠=2 * SH)
    thin = dict(캠=K.D.thin_area(cam_plate2d(), 2.0), 원판=K.D.thin_area(disc_plan(), 2.0))
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    rows.append(K.row("살 두께 2 mm 이상(혀 포함, 예외 없음), 큰 부품은 창을 뚫음", wmin >= K.MIN_WALL - 1e-9 and max(thin.values()) < 1.0,
                      f"가장 얇은 곳 {wmin:.2f} mm({wname.replace('_', ' ')}). 2 mm 보다 얇은 넓이 캠 {thin['캠']:.2f}, 원판 {thin['원판']:.2f} 제곱밀리미터(가장자리 끝 모서리뿐). 원판은 바퀴살 {N_SPOKE_D}개 창, 캠은 바퀴살 창"))
    # 15 서포트 없이
    rep, ok_ov = [], True
    pname = {"cam": "캠", "disc": "원판", "boss": "받침통"}
    for p in PARTS:
        m = p["make"]()
        area, _ = overhang_layers(m)
        bb = m.bounding_box()
        rep.append(f"{pname[p['file'][4:-4]]} {area:.1f}")
        ok_ov &= area < 5.0 and len(m.decompose()) == 1 and abs(bb[2]) < 1e-6 and max(bb[3] - bb[0], bb[4] - bb[1]) <= K.BED - 6
    rows.append(K.row("서포트 없이 뽑음(층마다 잘라 45° 보다 더 밖으로 나간 넓이), 부품마다 한 덩어리, 바닥 z = 0, 출력판 안", ok_ov,
                      "뽑는 자세에서 그런 곳이 가장 큰 층의 넓이(제곱밀리미터): " + ", ".join(rep)))
    # 16 STL
    wt = {p["file"]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()), ", ".join(f"{pname[f[4:-4]]} {'예' if v else '아니요'}" for f, v in wt.items())))
    # 17 구멍
    sec_d = K.D.man_slice(disc_print(), 1.0)
    inner_r = min(min(math.hypot(*c) for c in r.coords) for p in K.D.polys(sec_d) for r in p.interiors if min(math.hypot(*c) for c in r.coords) < RB + 2)
    sec_b = K.D.man_slice(boss_asm(), 5.0)
    rr_b = max(math.hypot(c[0] - BX, c[1] - BY) for p in K.D.polys(sec_b) for c in p.exterior.coords if not (A_ROOT - 2 < math.degrees(math.atan2(c[1] - BY, c[0] - BX)) < A_FREE + 8))
    rows.append(K.row("구멍 크기: 캠은 도는 구멍, 받침통·손잡이는 꼭 끼는 구멍, 원판 구멍과 받침통 원통 사이 한쪽 0.3 이상(잘라서 잼)", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05 and inner_r - rr_b >= 0.3 - 1e-3,
                      f"캠 구멍 지름 {K.TURN_D:g} mm, 받침통 두 구멍·손잡이 구멍 {K.FIT_D:g} mm(꼬치 {K.SKEWER_D:g}). 원판을 잘라 잰 구멍 반지름 {inner_r:.2f}, 받침통을 잘라 잰 원통 반지름(혀 빼고) {rr_b:.2f}: 한쪽 틈 {inner_r - rr_b:.2f} mm(지름으로 {2 * (inner_r - rr_b):.2f}). 원판은 혹에 밀려 늘 아래쪽 면에 기대어 돌아요"))
    # 18 무대 안
    x0, x1 = BX - R_DISC, BX + R_DISC
    rows.append(K.row("무대 안(뒤판 안, 바닥판 위)", x0 > K.BOARD_X[0] + 5 and x1 < K.BOARD_X[1] - 5 and BY - R_DISC > K.BASE_TOP + 5 and BY + R_DISC < K.BOARD_Y[1] - 5,
                      f"원판 가로 {x0:g}~{x1:g} mm, 세로 {BY - R_DISC:g}~{BY + R_DISC:g} mm(바닥판 윗면 {K.BASE_TOP:g})"))
    return rows


# ═════════════════ 그림 ═════════════════
def _plan_cam(theta):
    g = affinity.translate(affinity.rotate(unary_union([cam_plate2d(), arm_plan()]).difference(K.fit_hole(*handle_local())).difference(K.turn_hole()), cam_angle(theta), origin=(0, 0)), OX, OY)
    return g


def _plan_disc(psi):
    return affinity.translate(affinity.rotate(unary_union([disc_plan(), hub_plan()]), -psi, origin=(0, 0)), BX + DD0[0], BY + DD0[1])


def _plan_stops(psi):
    return stops2d(psi)


def _plan_boss():
    return affinity.translate(boss_plan(True, DELTA_M, 1.0), BX, BY)


SKC = ("#d9b47a", "#6b4f2a")
RINGC = ("#dbe3ec", "#64748b")
DISCC = ("#fef3c7", "#a16207")
BOSSC = ("#dcfce7", "#15803d")
STOPC = (("#fecaca", "#b91c1c"), ("#dbeafe", "#1d4ed8"))
BOARDC = ("#e8d3b0", "#9a7b4f")


def _scene(f, theta):
    psi = psi_of(theta + 360.0) - 180.0
    f.board(cols=("E", "Q"), rows=(3, 12))
    f.path(_plan_disc(psi), *DISCC, 1.2)
    for k, st in enumerate(STOPS_LOCAL):
        g = affinity.translate(affinity.rotate(st, -psi, origin=(0, 0)), BX + DD0[0], BY + DD0[1])
        f.path(g, *STOPC[k], 1.6)
    f.path(_plan_boss(), *BOSSC, 1.2)
    f.printed(_plan_cam(theta), 0.95)
    f.path(Point(OX, OY).buffer(K.RING_OD / 2, 32).difference(Point(OX, OY).buffer(K.RING_D / 2, 32)), *RINGC, 1.0)
    f.skewer_end(OX, OY, "")
    f.skewer_end(FX, FY, "")
    hx, hy = handle_xy(theta)
    f.path(Point(hx, hy).buffer(K.SKEWER_D / 2, 32), *SKC, 1.0)
    f.arc_arrow(OX, OY, RH + 9.0, 140, 95)
    f.arc_arrow(BX, BY, R_DISC + 4, 250, 205)
    return psi


def _section_polys(theta):
    """두 중심을 지나는 높이(캠 축 높이)에서 가로로 자른 면: 부품마다 (x, −z) 평면 모양(z 는 앞으로 나온 거리)"""
    S = statics()
    psi = psi_of(theta + 360.0) - 180.0
    sol = dict(board=S["board"], boss=S["boss"], disc=disc_asm(psi), cam=cam_asm(theta), skO=S["skO"], skF=S["skF"],
               ring=S["ring"], handle=handle_asm(theta))
    rot = [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]]
    out = {}
    for k, m in sol.items():
        g = K.D.man_slice(tf(m, rot), OY + 0.05)
        if not g.is_empty:
            out[k] = g
    return out


def draw_assembly():
    sc = 2.4
    f = K.Fig(1040, 1000)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 52, "주황 빗금 = 달팽이 캠(손잡이 팔 한 몸), 연노랑 = 멈춤쇠 원판, 연두 = 치우친 받침통, 빨강·파랑 = 원판의 멈춤쇠 둘(빨강이 처음 밀리는 것), 갈색 점 = 꼬치", "s", "start", px=True)
    top_px = 120
    oy = top_px + sc * 138.0
    th1, th2 = 0.0, _REST_FIG
    # 왼쪽: 미는 중
    f.at(300, oy, sc)
    _scene(f, th1)
    f.text(300, 86, "① 턱이 빨강 멈춤쇠를 미는 중: 원판이 함께 돌아요", "t", px=True)
    tip = affinity.rotate(Point(RMAX - 1.5, 2.0), cam_angle(th1), origin=(0, 0))
    f.label(OX + tip.x, OY + tip.y, -76, 122, "턱", "end", "s")
    f.label(OX - 14, OY - 14, -76, 60, "달팽이 캠", "end", "s")
    f.label(OX, OY, -76, 35, f"캠 축({HOLE_O})", "end", "s")
    # 오른쪽: 쉬는 중
    f.at(790, oy, sc)
    psi2 = _scene(f, th2)
    f.text(790, 86, "② 멈춤쇠가 턱 끝 밖으로 빠져 원판이 쉬는 중", "t", px=True)
    hx, hy = handle_xy(th2)
    f.label(hx, hy, -80, 125, "손잡이 꼬치", "end", "s")
    f.label(BX + 16.5, BY - 6, -80, 100, "치우친 받침통", "end", "s")
    f.label(FX, FY, -80, 75, f"돌림 막이 꼬치({HOLE_F})", "end", "s")
    f.label(BX - R_DISC + 6, BY - 18, -80, 50, "멈춤쇠 원판", "end", "s")
    base = oy - sc * 32.0 + 36
    lines = [f"캠 축 {HOLE_O} 꼬치가 캠과 받침통을 함께 꿰고, 원판은 받침통 원통(캠 축에서 오른쪽으로 {E:g} mm 어긋난 가운데)에 끼워져 돌아요. {HOLE_F} 꼬치는 받침통이 돌지 않게 막아요.",
             f"캠 한 바퀴에 원판은 반 바퀴: 캠이 약 {_PUSH:.0f}° 도는 동안 원판이 돌고, 약 {_REST:.0f}° 동안 쉬어요. 다음에는 파랑 멈춤쇠가 턱에 걸려요.",
             "손잡이는 앞에서 보아 시계 방향(빨간 화살표)으로만 돌려요."]
    for i, ln in enumerate(lines):
        f.text(20, base + 20 * i, ln, "s", "start", px=True)
    # 자름면
    top = base + 84
    f.text(20, top, "위에서 내려다본 자름면 (캠 축 높이에서 가로로 자름: 위쪽이 뒤판, 아래로 갈수록 앞)", "h", "start", px=True)
    sv = 5.0
    ox2 = 30 + sv * 50.0
    oy2 = top + 30 + sv * (K.BOARD_T + 2)
    f.at(ox2, oy2, sv)
    win = box(OX - 50.0, -SK_O_Z1 - 3.0, OX + 57.0, K.BOARD_T)
    secs = {k: g.intersection(win) for k, g in _section_polys(0.0).items()}
    col = dict(board=BOARDC, boss=BOSSC, disc=DISCC, skO=SKC, skF=SKC, ring=RINGC, handle=SKC)
    for k in ("board", "disc", "boss", "skO", "skF", "ring", "handle"):
        if k in secs:
            f.path(affinity.translate(secs[k], -OX, 0), *col[k], 1.0)
    if "cam" in secs:
        f.printed(affinity.translate(secs["cam"], -OX, 0), 0.95)
    # 멈춤쇠(원판 자름면 중 판보다 앞쪽 부분)를 색으로 다시
    if "disc" in secs:
        for i, sgn in enumerate((-1, 1)):
            reg = box(BX - OX + sgn * RHO - SH - FL_OUT - 0.5, -ST_Z1 - 0.1, BX - OX + sgn * RHO + SH + FL_OUT + 0.5, -D_Z1)
            g = affinity.translate(secs["disc"], -OX, 0).intersection(reg)
            if not g.is_empty:
                f.path(g, *STOPC[i], 1.0)
    f.line(0, K.BOARD_T + 1, 0, -SK_O_Z1 - 3, "dim")
    f.line(E, K.BOARD_T + 1, E, -LIP_Z1 - 3, "dim")
    f.text(-1, K.BOARD_T + 2, "캠 축", "s", "end")
    f.text(E + 1, K.BOARD_T + 2, "원판 가운데", "s", "start")
    labs = [((-47, 3), (-47, 9), "뒤판", "start"),
            ((-39, -2.5), (-49, -36), f"원판(판 {D_Z1 - D_Z0:g} mm)", "start"),
            ((-RHO + E, -16), (-30, -41), f"멈춤쇠(앞으로 {ST_Z1 - D_Z1:g} mm, 뒤쪽 밑동은 넓게)", "start"),
            ((-24, -15), (5, -50), f"캠 판(두께 {CAM_T:g} mm)", "start"),
            ((E + 16, -10), (33, -21), f"받침통(앞으로 {LIP_Z1:g} mm)", "start"),
            ((4.0, -RING_Z0 - 1), (25, -27), "멈춤 고리 2 mm", "start"),
            ((0.8, -SK_O_Z1 + 1), (25, -32), f"{HOLE_O} 꼬치 {SK_O} mm", "start")]
    for (x, y), (tx, ty), t, an in labs:
        f.label(x, y, tx, ty, t, an, "s")
    xr = 640
    notes = ["자름면에서 보면:",
             f"받침통의 원통에 원판이 끼워져 돌고, 앞 테두리가",
             "원판이 앞으로 빠지지 않게 막아요.",
             "캠 판은 받침통 앞면에 기대어 돌아요.",
             "멈춤쇠는 원판에서 앞으로 길게 서서",
             f"캠 판과 같은 높이({CAM_Z0:g}~{CAM_Z1:g} mm)에서 턱과 만나요.",
             f"캠 축과 원판 가운데는 {E:g} mm 떨어져 있어요.",
             "받침통의 휨 혀(얇게 떼어 낸 벽)가 원판 구멍을",
             "살짝 눌러, 풀린 원판이 기세로 더 돌지 않아요."]
    for i, ln in enumerate(notes):
        f.text(xr, top + 50 + 21 * i, ln, "s", "start", px=True)
    f.h = max(oy2 + sv * 52 + 20, top + 50 + 21 * len(notes) + 10)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립")


def draw_parts():
    f = K.Fig(1040, 820)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 3개와 치수(mm)", "h", "start", px=True)
    s = 2.6
    # 캠
    f.at(180, 240, s)
    f.text(180, 70, "① 달팽이 캠 + 손잡이 팔 (1개, 앞에서)", "t", px=True)
    f.printed(unary_union([cam_plate2d(), arm_plan()]).difference(K.fit_hole(*handle_local())).difference(K.turn_hole()))
    f.path(circ(RMIN, n=96), "none", "#2563eb", 0.8, 1.0, dash="3 2")
    f.label(RMAX - 2, -4, RMAX + 6, -RMAX + 4, f"턱(끝 {RMAX:g}, 뿌리 {RMIN:g})", "start", "s")
    f.label(0, 0, 30, RMAX + 6, f"도는 구멍 지름 {K.TURN_D:g}", "start", "s")
    hx, hy = handle_local()
    f.label(hx, hy, hx - 2, hy + 26, f"손잡이 구멍(축에서 {RH:g})", "middle", "s")
    f.text(180, 240 + s * RMAX + 30, f"판 {CAM_T:g} + 허브·팔 {CHUB_Z1 - CAM_Z1:g}, 손잡이 받침 높이 {PAD_Z1 - CAM_Z0:g}", "s", px=True)
    f.text(180, 240 + s * RMAX + 48, f"점선 = 뿌리 반지름 {RMIN:g}. 턱 끝에서 반시계로 {A1:g}° 동안 반지름이 줄어요", "s", px=True)
    # 원판
    f.at(520, 240, 2.0)
    f.text(520, 70, "② 멈춤쇠 원판 (1개, 앞에서)", "t", px=True)
    f.printed(unary_union([disc_plan(), hub_plan()]))
    for k, (st, fl) in enumerate(zip(STOPS_LOCAL, FLARES_LOCAL)):
        f.path(fl, "#fff7ed" if k == 0 else "#eff6ff", "#9a3412" if k == 0 else "#1d4ed8", 1.0, 1.0, dash="3 2")
        f.path(st, "#fde7c8" if k == 0 else "#dbeafe", "#9a3412" if k == 0 else "#1d4ed8", 1.4)
    f.dimension(-R_DISC, -R_DISC - 6, R_DISC, -R_DISC - 6, f"지름 {2 * R_DISC:g}", (0, 14))
    f.label(RHO, SH, RHO - 4, R_DISC + 6, f"멈춤쇠 한 변 {2 * SH:g}, 가운데 반지름 {RHO:g}", "middle", "s")
    f.label(-BORE, 0, -R_DISC - 4, 12, f"구멍 반지름 {BORE:g}", "end", "s")
    f.text(520, 240 + 2.0 * R_DISC + 52, f"판 {D_Z1 - D_Z0:g}, 허브 고리 {HUB_Z1 - D_Z0:g}, 멈춤쇠 높이 {ST_Z1 - D_Z0:g}", "s", px=True)
    f.text(520, 240 + 2.0 * R_DISC + 70, f"점선 = 멈춤쇠 밑동(판에서 {FL_Z1 - D_Z1:g} 높이까지 넓음)", "s", px=True)
    # 받침통
    f.at(850, 220, 3.6)
    f.text(850, 70, "③ 치우친 받침통 (1개, 앞에서)", "t", px=True)
    bp0 = boss_plan(True, 0.0, 1.0)
    f.printed(bp0)
    f.path(circ(RB, n=96), "none", "#b45309", 0.7, 1.0, "2 2")
    f.label(OX - BX, OY - BY, -LIP_R - 4, -LIP_R + 2, f"캠 축 구멍({HOLE_O})", "end", "s")
    f.label(FX - BX, FY - BY, LIP_R + 2, -LIP_R - 2, f"뒤쪽 막힌 구멍({HOLE_F})", "start", "s")
    ab = A_BUMP
    f.label((RB + 0.6) * math.cos(ab * DEG), (RB + 0.6) * math.sin(ab * DEG), 12, LIP_R + 6, f"혹(바깥으로 {BUMP_P:g})", "start", "s")
    am = (A_ROOT + A_FREE) / 2
    f.label((RB - 1) * math.cos(am * DEG), (RB - 1) * math.sin(am * DEG), LIP_R + 3, 4, f"휨 혀(두께 {T_T:g})", "start", "s")
    f.text(850, 220 + 3.6 * LIP_R + 34, f"원통 반지름 {RB:g}(가운데가 캠 축 구멍에서 오른쪽 {E:g}), 테두리 반지름 {LIP_R:g}", "s", px=True)
    f.text(850, 220 + 3.6 * LIP_R + 52, f"높이 {LIP_Z1:g}(원통 {BS_Z1:g} + 테두리 {LIP_Z1 - BS_Z1:g})", "s", px=True)
    # 표
    y0 = 560
    f.text(40, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 30 + 40 * i
        f.text(48, yy, f"{sk['len']} mm {sk['count']}개" + (f"  구멍 {', '.join(sk['at'])}" if sk["at"] else "  (손잡이 받침 구멍)"), "t", "start", px=True)
        f.text(48, yy + 17, sk["use"], "s", "start", px=True)
    f.text(560, y0, "멈춤 고리·더 살 것", "h", "start", px=True)
    f.text(568, y0 + 30, f"멈춤 고리(공용) 얇은 것 2 mm: {RINGS[2]}개(캠 앞)", "t", "start", px=True)
    f.text(568, y0 + 56, "더 살 것: 없음(고무줄·끈 안 써요).", "t", "start", px=True)
    f.text(568, y0 + 82, "뽑는 것: 캠, 원판, 받침통 각 1개. 모두 서포트 없이 뽑혀요.", "s", "start", px=True)
    f.text(568, y0 + 100, "받침통 혀·원판 멈춤쇠는 벽 3겹 이상으로 뽑아요.", "s", "start", px=True)
    f.h = y0 + 160
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품")


def draw_steps():
    th = _REST_FIG
    psi = psi_of(th + 360.0) - 180.0
    disc = [_plan_disc(psi), _plan_stops(psi)]
    boss = _plan_boss()
    cam = _plan_cam(th)
    ring = Point(OX, OY).buffer(K.RING_OD / 2 - 0.2, 48)
    hc = Point(*handle_xy(th)).buffer(K.SKEWER_D / 2 + 0.3, 24)
    base = box(-107, 5.5, 107, K.BASE_TOP)
    ax = [("뒤판", K.BOARD_T, "board")]
    steps = [
        dict(cap=f"꼬치를 {SK_O} mm 2개, {SK_F} mm 1개로 잘라요. 멈춤 고리 얇은 것 1개를 준비해요.", old=[base]),
        dict(cap="원판을 멈춤쇠가 앞을 보게 들고 받침통 원통 쪽(뒤쪽)에서 끼워 테두리까지 밀어요. 혀의 혹이 조금 눌려요.",
             new=disc + [boss], old=[base]),
        dict(cap=f"받침통을 뒤판에 대고 {SK_O} mm 꼬치를 뒤에서 {HOLE_O} 로, {SK_F} mm 꼬치를 {HOLE_F} 로 끝까지 넣어요.",
             new=[], old=[base] + disc + [boss], sk=[HOLE_O, HOLE_F],
             stack=ax + [("받침통", LIP_Z1, "old"), ("", CAM_Z0 - LIP_Z1, "gap"), ("꼬치 앞으로", SK_O_Z1 - CAM_Z0, "gap")], stack_title=f"{HOLE_O} 꼬치 옆모습({SK_O} mm)"),
        dict(cap=f"캠을 턱이 멈춤쇠에 안 닿는 방향으로 {HOLE_O} 꼬치에 끼우고 앞에 2 mm 고리를 끼워요.",
             new=[cam, ring], old=[base] + disc + [boss], sk_old=[HOLE_O, HOLE_F],
             stack=ax + [("받침통", LIP_Z1, "old"), ("", CAM_Z0 - LIP_Z1, "gap"), ("캠", CHUB_Z1 - CAM_Z0, "new"), ("", 0.2, "gap"), ("고리", RING_T, "ring")],
             stack_title=f"{HOLE_O} 꼬치 옆모습({SK_O} mm)"),
        dict(cap=f"{H_LEN} mm 꼬치를 손잡이 받침 구멍에 바닥까지 꽂아요.",
             new=[hc], old=[base] + disc + [boss] + [cam, ring], sk_old=[HOLE_O, HOLE_F]),
        dict(cap="손잡이를 시계 방향으로 돌려요. 원판이 반 바퀴 돌고 쉬기를 되풀이해요.",
             old=[base] + disc + [boss] + [cam, ring, hc], sk_old=[HOLE_O, HOLE_F],
             spin=[(OX, OY, 12.5, 120, 40), (BX, BY, R_DISC + 4, 250, 200)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("E", "Q"), rows=(2, 13), turn=0, per_row=3, pw=320,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def _rest_fig():
    """그림·조립 자세: 풀린 뒤 60° 지난 쉬는 자세(캠 각, 0~360)"""
    return cycle_span()[1] - 360.0 + 60.0


_REST_FIG = _rest_fig()


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    th = _REST_FIG
    psi = psi_of(th + 360.0) - 180.0
    S = statics()
    return dict(
        turn=0,
        view=dict(az=-30, el=20, zoom=1.25),
        steps=[
            dict(text=f"무대를 세워 둬요. 꼬치를 잘라요: {SK_O} mm 2개, {SK_F} mm 1개. 이번에는 캠이 쉬지 않고 도는데, 앞의 원판은 반 바퀴씩 돌았다 쉬었다 해요.", add=[]),
            dict(text=f"받침통(뒤판에 붙어 원판을 받쳐 주는 짧은 통)을 넓은 테두리가 앞을 보게 들어요. 그림은 받침통이 놓일 자리예요. 원통의 가운데가 캠 축 구멍({HOLE_O})에서 오른쪽으로 {E:g} mm 어긋나 있고, 원통 벽 한쪽은 얇게 떼어 낸 휨 혀예요. 아직 뒤판에 붙이지 않아요.",
                 add=[dict(kind="print", file="088-boss.stl", solid=S["boss"])]),
            dict(text="멈춤쇠 원판을 멈춤쇠가 앞을 보게 들고, 받침통의 원통 쪽(뒤쪽)에서 원판 구멍을 끼워 테두리까지 밀어요. 휨 혀의 혹이 조금 눌리며 들어가요. 원판을 끼운 받침통을 함께 들고 뒤판에 대요.",
                 add=[dict(kind="print", file="088-disc.stl", solid=disc_asm(psi))]),
            dict(text=f"받침통의 두 구멍을 {HOLE_O}·{HOLE_F} 에 맞춰요. {SK_O} mm 꼬치를 뒤에서 {HOLE_O} 로 밀어 받침통을 꿰고 뒤끝이 뒤판 뒷면과 같아지게 해요. {SK_F} mm 꼬치는 뒤에서 {HOLE_F} 로 끝까지 밀어 넣어요.",
                 add=[dict(kind="skewer", len=SK_O, at=HOLE_O, solid=S["skO"]),
                      dict(kind="skewer", len=SK_F, at=HOLE_F, solid=S["skF"])]),
            dict(text=f"캠을 손잡이 받침이 앞을 보게 들고, 턱이 멈춤쇠에 닿지 않는 방향으로 돌려 {HOLE_O} 꼬치에 끼워요. 받침통 앞면까지 밀어요.",
                 add=[dict(kind="print", file="088-cam.stl", solid=cam_asm(th))]),
            dict(text=f"{HOLE_O} 꼬치 앞에 2 mm 멈춤 고리를 끼워요. 캠과 종이 한 장만큼 띄워요.",
                 add=[dict(kind="ring", t=2, solid=S["ring"])]),
            dict(text=f"{H_LEN} mm 꼬치를 손잡이 받침 구멍에 바닥까지 꽂아 손잡이로 써요.",
                 add=[dict(kind="skewer", len=H_LEN, at="손잡이", solid=handle_asm(th))]),
            dict(text="손잡이를 앞에서 보아 시계 방향으로 천천히 돌려요. 턱이 멈춤쇠를 밀면 원판이 반 바퀴 돌고, 멈춤쇠가 턱 끝 밖으로 빠지면 원판이 서요. 거꾸로는 돌리지 않아요.", add=[]),
        ])
