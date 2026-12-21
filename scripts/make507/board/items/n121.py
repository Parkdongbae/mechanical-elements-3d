# 121 디스크 휠과 클릭(구멍판 방식) — 막대 · 디스크(흔들 원판) · 걸쇠(클릭) · 톱니바퀴(코그휠) · 브레이크 덮개
# 3D 모델 src/mm507/models/m121.ts(키트 kit/k119.ts 의 K121·feed121), 설계표 docs/mm507-sheets/121.md. 좌표 mm = 모델 × 50.
#   x 오른쪽 +, y 위 +(책상 0), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z −6~0).
# 원리(모델과 같음): 막대를 내리면 디스크가 시계 방향으로 30° 돌고, 디스크에 달린 걸쇠가 톱니바퀴(이 26개)의 이를 밀어 이 2개만큼 돌려요.
#   막대를 올리면 디스크만 되돌아가고 걸쇠는 이 2개를 타 넘어요. 걸쇠를 빼서 돌려 꽂으면(뒤집으면) 톱니바퀴가 반대로 돌아요.
# 출력으로 바꾼 곳(자세히는 GUIDE.simplify):
#   · 걸쇠는 무게가 아니라 디스크 판에 깎아 낸 휘는 팔(용수철)이 걸쇠 뒤 돌기를 눌러 이에 붙여요. 휘는 팔은 걸쇠 못 양쪽에 하나씩(거울 모양)이라 걸쇠를 어느 쪽으로 꽂아도 돼요.
#   · 되돌아갈 때 걸쇠가 톱니바퀴를 끌고 가지 않게, 모델의 「이송 나사 마찰」 대신 브레이크 덮개의 휘는 팔 둘이 톱니바퀴 컵 안쪽을 눌러요.
#   · 모델의 미끄럼 블록·세로 안내틀 대신, 디스크의 긴 홈에 꽂힌 멈춤 꼬치(G3)가 디스크 흔들림을 30° 로 정해요. 막대 위 끝은 손잡이 꼬치를 손으로 잡고 오르내려요.
import io
import math
import random
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import nearest_points, unary_union

import core as K

NO = 121
NAME = "디스크 휠과 클릭"
MODEL = "m121"

DEG = math.pi / 180

# ═════════════════ 3D 모델 값(K121 × 50) ═════════════════
M_AX = (-0.3 * K.UNIT, 1.3 * K.UNIT)       # 축 (−15, 65)
M_CLICK_R = 0.755 * K.UNIT                 # 걸쇠 못 반지름 37.75
M_SEAT_GAP = 0.03 * K.UNIT                 # 걸쇠 코와 이뿌리 사이 1.5
N_T = 26                                   # 코그휠 이 수(원본 그대로)
PITCH = 360.0 / N_T                        # 13.846°
R_TIP, R_ROOT = 0.652 * K.UNIT, 0.53 * K.UNIT     # 이끝 32.6 · 이뿌리 26.5
R_DISK = 1.0 * K.UNIT                      # 디스크 반지름 50
M_SWING = 30.0                             # 원본 디스크 흔들림
SWING = 31.0                               # 디스크가 한 번 흔들리는 각(= 이 2개 + 헛걸음). 원본 30° 에 꼬치 틈 몫 1° 를 더함(idle_margin)
STEP_N = 2                                 # 한 번 오갈 때 가는 이 수
PIN_R, PIN_A = 0.768 * K.UNIT, 15.0        # 막대 못(디스크 기준, 각 0 = 막대가 맨 위)
ROD_L = 1.25 * K.UNIT                      # 막대 핀 사이 62.5
GUIDE_X = 0.775 * K.UNIT                   # 막대 위 끝이 다니는 세로선(축에서 38.75)

# ═════════════════ 자리 ═════════════════
AX_H = "J6"
AX = K.hole(AX_H)                          # (−10, 70) 축(디스크·톱니바퀴가 이 꼬치 둘레를 돎)
STOP_H = "G3"
STOP = K.hole(STOP_H)                      # (−40, 40) 디스크 긴 홈에 꽂혀 흔들림 끝을 정하는 꼬치(브레이크 덮개도 붙잡음)
STOP_L = (STOP[0] - AX[0], STOP[1] - AX[1])
R_STOP = math.hypot(*STOP_L)               # 42.43
A_STOP = math.degrees(math.atan2(STOP_L[1], STOP_L[0])) % 360.0    # 225°

# ═════════════════ 걸쇠(클릭) ═════════════════
R_P, A_P = 39.0, 130.0                     # 걸쇠 못: 디스크 기준(모델 37.75 → 39, 허브가 이끝에 안 닿게)
H_E = 3.0                                  # 걸쇠 손가락이 이 사이로 들어간 깊이(이끝에서)
BETA = 45.0                                # 손가락 등(타 넘는 면)의 기울기(반지름 선에서)
PHI_F = 96.0                               # 손가락 앞면(미는 면)의 디스크 기준 각(곧은 반지름 선)
W_T = 1.6                                  # 손가락 끝 폭(둥글린 끝)
R_TOP = 38.5                               # 손가락이 팔과 만나는 반지름
ARM_W = 5.0                                # 걸쇠 팔 폭
HUB_R = 5.0                                # 걸쇠 허브 반지름(구멍 둘레 살 2.2)
F_RND = 0.5                                # 손가락 모서리 둥글리기
PEG_D, PEG_R = 8.0, 2.0                    # 걸쇠 뒤 돌기: 못에서 8 mm(대칭선 위), 반지름 2
PEG_CH = 1.0                               # 돌기 끝 비탈(꽂을 때 용수철 혹을 밀어냄)
LIFT_MAX_WIN = 14.0                        # 돌기 창이 허락하는 가장 큰 들림(°)
WIN_CL = 0.4                               # 돌기 창 옆 틈

# ═════════════════ 디스크 용수철(휘는 팔, 디스크와 한 몸) ═════════════════
SPR_T = 1.3                                # 팔 두께
SPR_SPAN = 58.0                            # 팔이 감기는 각
SPR_PAD = 1.5                              # 팔 끝 누름 혹 반지름
SPR_PRE = 1.2                              # 걸쇠가 앉았을 때 혹이 휜 양(뽑은 모양에서 혹이 돌기 자리를 이만큼 파고듦)
SPR_GI, SPR_GO = 0.7, 3.4                  # 팔 안쪽·바깥쪽 틈(바깥은 휘는 자리)
SPR_CH = 1.2                               # 혹 앞 모서리 비탈

# ═════════════════ 톱니바퀴 컵·브레이크 ═════════════════
CUP_RI, CUP_RO = 23.0, 26.3                # 컵 테두리(브레이크가 안쪽 면을 누름)
CUP_CH = 1.3                               # 컵 안쪽 앞 모서리 비탈(브레이크 혹이 미끄러져 들어감)
COG_HUB = 5.0                              # 톱니바퀴 관 반지름
BRK_RC = 19.4                              # 브레이크 팔 가운데 반지름
BRK_T = 2.2                                # 팔 두께(굵고 길게, 덜 휘게 해서 늘 눌린 채 쉬는 응력을 낮춤)
BRK_SPAN = 125.0                           # 팔이 감기는 각
BRK_PAD = 1.4                              # 누름 혹 반지름
BRK_PRE = 0.85                             # 컵이 없을 때 혹이 컵 안쪽 면 너머로 나온 양
BRK_ROOTS = (240.0, 60.0)                  # 팔 뿌리 각(뿌리에서 반시계로 감김)
BRK_GAP = 0.8
BRK_PCH = 1.0                              # 누름 혹 뒤끝 비탈
BRK_TOL = 0.2                              # 누름 깊이의 출력 오차(덜 눌림)
CAP_R = 16.0                               # 덮개 판 반지름(팔 뿌리 기둥을 이음)

# ═════════════════ 막대 ═════════════════
PIN_R2 = 40.0                              # 막대 못 반지름(모델 38.4 → 40, 막대 눈이 이끝과 2.4 mm 떨어지게)
ROD_X = PIN_R2 * GUIDE_X / PIN_R           # 막대 위 끝이 다니는 세로선(축에서)
ROD_W = 9.0
ROD_EYE = 5.0

# ═════════════════ 앞뒤(z) 쌓기 ═════════════════
Z_D = (0.0, 8.0)                           # 디스크 판(뒷면이 뒤판에 닿아 미끄러짐). 앞면을 바닥에 놓고 뽑음(앞면이 평평)
Z_ARM = (0.8, 8.0)                         # 디스크 용수철 팔(뒷면을 0.8 mm 깎아 뒤판에 닿지 않음)
Z_SP = (8.3, 10.3)                         # J6 고리(디스크와 톱니바퀴 사이 받침, 디스크 앞면과 종이 두께 틈)
Z_C = (11.0, 18.0)                         # 톱니바퀴 이 판
Z_CH = (11.0, 26.6)                        # 톱니바퀴 관
Z_CUP = (18.0, 24.0)                       # 컵 테두리
Z_K = (9.5, 19.0)                          # 걸쇠 판(이 판보다 1.5·1 mm 넓어 기울어도 이와 겹침)
Z_KB = (8.3, 9.5)                         # 걸쇠 뒤 돋을(디스크 앞면에 닿음)
KB_R = 5.0
Z_PEG = (1.0, 9.5)                        # 걸쇠 뒤 돌기(디스크 창 속)
Z_KR = (19.3, 21.3)                        # 걸쇠 못 고리
Z_R = (14.5, 23.5)                         # 막대 판
Z_RT = (8.3, 14.5)                         # 막대 못 눈 관(뒤로)
Z_RR = (23.8, 25.8)                        # 막대 못 고리
Z_BA = (19.5, 34.9)                        # 브레이크 팔
Z_BC = (30.9, 34.9)                        # 덮개 판·막대
Z_BB = (26.9, 30.9)                        # 축·G3 둘레 돋을(덮개 뒤)
BB_R = 6.5

# ═════════════════ 꼬치(길이, 뒤끝 z, 앞끝 z) ═════════════════
SK_AX = (45, -8.0, 37.0)                   # J6: 뒤판에 꼭, 디스크·톱니바퀴는 돌고 덮개에 꼭
SK_STOP = (45, -8.0, 37.0)                 # G3: 뒤판에 꼭, 디스크 긴 홈을 지나 덮개 막대 끝에 꼭
SK_KP = (30, 0.0, 30.0)                    # 걸쇠 못: 디스크에 꼭(뒷면과 같게), 걸쇠가 둘레를 돎
SK_RP = (35, 0.0, 35.0)                    # 막대 못: 디스크에 꼭(뒷면과 같게), 막대가 둘레를 돎
SK_HAN = (35, Z_R[0], Z_R[0] + 35.0)       # 손잡이: 막대 위 구멍에 꼭(막대 뒷면과 같게)
FINGER_D, FINGER_LEN = 16.0, 15.0

# ═════════════════ 재료·힘 ═════════════════
E_PLA = 3500.0
RHO_PLA = 1.24e-3
FILL = 0.6
G_ACC = 9.81e-3
MUS = (0.3, 0.5)
TOL = 1e-4
PUSH_N = 10.0
SAFE = 1.1                                  # 공통 여유
BAMBOO_MAX = 35.0 / SAFE                    # 대나무 꼬치 굽힘
PLATE_MAX = 15.0 / SAFE                     # 층과 나란한 굽힘(눕혀 뽑은 판)
LAYER_MAX = 10.0 / SAFE                     # 세워 뽑은 굴대·핀·층 사이
FLEX_MAX = 15.0 / SAFE                      # 휘는 팔이 가장 크게 휠 때
REST_MAX = 10.0 / SAFE                      # 늘 휜 채 두는 팔의 쉬는 응력(n088)
RING_OUT = 5.0                              # 꼬치가 고리 앞으로 나오는 길이


# ═════════════════ 도우미 ═════════════════
def pol(r, a, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG))


def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n)


def annulus(r0, r1, c=(0.0, 0.0), n=128):
    return circ(r1, c, n).difference(circ(r0, c, n))


def sector(r0, r1, a0, a1, n=48):
    out = [pol(r1, a0 + (a1 - a0) * i / n) for i in range(n + 1)]
    inn = [pol(r0, a1 - (a1 - a0) * i / n) for i in range(n + 1)]
    return Polygon(out + inn).buffer(0)


def rotg(g, deg, c=(0.0, 0.0)):
    return affinity.rotate(g, deg, origin=c)


def trg(g, dx, dy):
    return affinity.translate(g, dx, dy)


def mirror_line(g, a_deg):
    """원점을 지나는 각 a_deg 의 선에 대해 거울"""
    g = affinity.rotate(g, -a_deg, origin=(0, 0))
    g = affinity.scale(g, 1.0, -1.0, origin=(0, 0))
    return affinity.rotate(g, a_deg, origin=(0, 0))


def mirror_pt(p, a_deg):
    q = mirror_line(Point(*p), a_deg)
    return (q.x, q.y)


def cross(a, b):
    return a[0] * b[1] - a[1] * b[0]


def unit(v):
    n = math.hypot(*v)
    return (v[0] / n, v[1] / n)


def rot90(v):
    return (-v[1], v[0])


def _cyl(r, z0, z1, x=0.0, y=0.0, n=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return _cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


def _ring(x, y, z0, t=2.0):
    return _cyl(K.RING_OD / 2, z0, z0 + t, x, y, 48) - _cyl(K.RING_D / 2, z0 - 1, z0 + t + 1, x, y, 48)


def vol(m):
    return float(m.volume())


def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지(048 방식)"""
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _place(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def _mirror_z(m):
    """앞뒤 뒤집기(면 방향 유지): y 축 둘레 180° 돌림"""
    return m.rotate((0.0, 180.0, 0.0))


def _round_corners(pts, radii, n=4):
    out = []
    N = len(pts)
    for i in range(N):
        v, a, b = pts[i], pts[i - 1], pts[(i + 1) % N]
        r = radii[i % len(radii)]
        la = math.hypot(a[0] - v[0], a[1] - v[1])
        lb = math.hypot(b[0] - v[0], b[1] - v[1])
        d = min(r, la * 0.45, lb * 0.45)
        p0 = (v[0] + (a[0] - v[0]) * d / la, v[1] + (a[1] - v[1]) * d / la)
        p1 = (v[0] + (b[0] - v[0]) * d / lb, v[1] + (b[1] - v[1]) * d / lb)
        for k in range(n + 1):
            s = k / n
            u = 1 - s
            out.append((u * u * p0[0] + 2 * u * s * v[0] + s * s * p1[0], u * u * p0[1] + 2 * u * s * v[1] + s * s * p1[1]))
    return out


def _tf(axis, deg, pivot):
    """pivot 을 지나는 axis 둘레로 deg 돌리는 3x4 변환"""
    a = np.array(axis, float)
    a /= np.linalg.norm(a)
    th = deg * DEG
    Kx = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    R = np.eye(3) + math.sin(th) * Kx + (1 - math.cos(th)) * (Kx @ Kx)
    p = np.array(pivot, float)
    return np.hstack([R, (p - R @ p).reshape(3, 1)])


# ═════════════════ 톱니바퀴(코그휠) 평면 ═════════════════
@lru_cache(None)
def cog_outline():
    """이 26개, 좌우 대칭 네모꼴 이(키트 cogOutline121 그대로 × 50). 이 k 의 가운데 = k·피치(톱니바퀴 기준 각)"""
    raw = []
    for i in range(N_T):
        c = i * PITCH
        raw += [pol(R_ROOT, c - 0.2 * PITCH), pol(R_TIP, c - 0.16 * PITCH), pol(R_TIP, c + 0.16 * PITCH), pol(R_ROOT, c + 0.2 * PITCH)]
    return Polygon(_round_corners(raw, [0.014 * K.UNIT, 0.018 * K.UNIT, 0.018 * K.UNIT, 0.014 * K.UNIT])).buffer(0)


COG_WIN = (8.5, 20.0, 5, 44.0)             # 톱니바퀴 바퀴살 창: 반지름, 개수, 각


@lru_cache(None)
def cog_plan():
    wins = [sector(COG_WIN[0], COG_WIN[1], 72 * k - COG_WIN[3] / 2, 72 * k + COG_WIN[3] / 2) for k in range(COG_WIN[2])]
    return cog_outline().difference(unary_union(wins)).difference(K.turn_hole()).buffer(0)


# ═════════════════ 걸쇠 평면(디스크 기준, 앉은 자세 A = 시계 방향으로 미는 자세) ═════════════════
P_A = pol(R_P, A_P)
R_S = R_TIP - H_E                          # 손가락 끝 반지름 29.6


@lru_cache(None)
def finger_in():
    """안쪽 손가락(이 사이로 들어감): 앞면 = 각 PHI_F 의 반지름 선, 등 = 끝에서 BETA 만큼 기운 면"""
    a = pol(R_S, PHI_F)
    b = pol(R_TOP + 1.0, PHI_F)
    c0 = pol(R_S, PHI_F + math.degrees(W_T / R_S))
    ang = math.degrees(math.atan2(c0[1], c0[0])) + BETA
    L = (R_TOP + 1.0 - R_S) / math.cos(BETA * DEG) * 1.3
    c1 = (c0[0] + L * math.cos(ang * DEG), c0[1] + L * math.sin(ang * DEG))
    g = Polygon([a, b, c1, c0]).buffer(0).intersection(circ(R_TOP + 1.0, n=256))
    return g.buffer(-F_RND, join_style=1).buffer(F_RND, join_style=1)


@lru_cache(None)
def sym_end():
    """걸쇠 대칭선의 끝점(손가락 위쪽 가운데): 대칭선 = 못 → 이 점"""
    c = finger_in().centroid
    return pol(R_TOP - 1.0, math.degrees(math.atan2(c.y, c.x)))


def sym_angle():
    m = sym_end()
    return math.degrees(math.atan2(m[1] - P_A[1], m[0] - P_A[0]))


def mirror_about_axis(g):
    """걸쇠 대칭선(못을 지나는 선)에 대해 거울"""
    a = sym_angle()
    g = trg(g, -P_A[0], -P_A[1])
    g = mirror_line(g, a)
    return trg(g, *P_A)


@lru_cache(None)
def click_seat():
    """걸쇠 바깥 윤곽(구멍 없음, 앉은 자세 A). 안쪽 손가락 + 대칭선에 거울로 둔 바깥 손가락 + 팔 + 허브"""
    fi = finger_in()
    fo = mirror_about_axis(fi)
    arm = LineString([P_A, sym_end()]).buffer(ARM_W / 2, 32)
    return unary_union([fi, fo, arm, circ(HUB_R, P_A, 64)]).buffer(0)


@lru_cache(None)
def click_plan():
    return click_seat().difference(K.turn_hole(*P_A)).buffer(0)


def peg_seat():
    """돌기가 창 끝에 닿아 걸쇠가 더 앉지 못하는 들림(°): 창 밖으로 나가는 돌기 넓이가 0.001 을 넘기 시작하는 곳(실제 평면)"""
    win = peg_window()
    out = lambda psi: Point(*peg_at(psi)).buffer(PEG_R, 64).difference(win).area > 1e-3
    lo, hi = -10.0, 5.0
    if not out(lo) or out(hi):
        return -99.0
    for _ in range(40):
        m = (lo + hi) / 2
        if out(m):
            lo = m
        else:
            hi = m
    return hi


def peg_at(psi=0.0):
    """걸쇠 뒤 돌기 가운데(디스크 기준, 자세 A, 들림 psi°)"""
    u = unit((sym_end()[0] - P_A[0], sym_end()[1] - P_A[1]))
    p = (P_A[0] + PEG_D * u[0], P_A[1] + PEG_D * u[1])
    q = rotg(Point(*p), psi, P_A)
    return (q.x, q.y)


def click_pose(psi=0.0, side="A"):
    """디스크 기준 걸쇠 평면(구멍 포함). side B = 디스크의 못 선(130°)에 대해 거울(걸쇠를 돌려 꽂은 자세)"""
    g = rotg(click_plan(), psi, P_A)
    return g if side == "A" else mirror_line(g, A_P)


def cog_rel(gam):
    """디스크 기준에서 본 톱니바퀴 윤곽(톱니바퀴 각 − 디스크 각 = gam)"""
    return rotg(cog_outline(), gam)


def _pen(psi, gam):
    return cog_rel(gam).intersection(rotg(click_seat(), psi, P_A)).area


@lru_cache(None)
def gam_engage():
    """걸쇠가 앉은 채 앞면이 이의 옆면에 막 닿는 톱니바퀴 상대 각(디스크를 시계로 밀면 여기서 이를 밂)과 이 사이 놀이 각"""
    gs = np.linspace(PHI_F - PITCH, PHI_F + PITCH, 801)
    segs, cur = [], []
    for g in gs:
        if _pen(0.0, g) <= TOL:
            cur.append(g)
        elif cur:
            segs.append(cur)
            cur = []
    seg = max(segs, key=len)
    lo, hi = seg[-1], seg[-1] + (gs[1] - gs[0])
    for _ in range(40):
        m = (lo + hi) / 2
        if _pen(0.0, m) > TOL:
            hi = m
        else:
            lo = m
    g_e = lo
    lo, hi = seg[0] - (gs[1] - gs[0]), seg[0]
    for _ in range(40):
        m = (lo + hi) / 2
        if _pen(0.0, m) > TOL:
            lo = m
        else:
            hi = m
    return g_e, g_e - hi


def lift_need(u, hi=40.0):
    """상대 각 u(= 앉은 자리에서 디스크가 톱니바퀴보다 반시계로 더 간 각)에서 걸쇠가 이에 안 겹치는 가장 작은 들림(°)"""
    g = gam_engage()[0] - u
    if _pen(0.0, g) <= TOL:
        return 0.0
    a, b = 0.0, 1.0
    while _pen(b, g) > TOL:
        a = b
        b += 1.0
        if b > hi:
            return None
    for _ in range(22):
        m = (a + b) / 2
        if _pen(m, g) > TOL:
            a = m
        else:
            b = m
    return b


LIFT_N = 180


@lru_cache(None)
def lift_table():
    """u = 0 … 피치를 LIFT_N 칸으로(마지막 칸은 다음 이 사이로 떨어지기 바로 앞)"""
    return [lift_need(PITCH * i / LIFT_N - (1e-4 if i == LIFT_N else 0.0)) for i in range(LIFT_N + 1)]


def lift_h(u):
    t = lift_table()
    f = (u % PITCH) / PITCH * LIFT_N
    i = min(LIFT_N - 1, int(f))
    return t[i] + (t[i + 1] - t[i]) * (f - i)


def lift_slope(u):
    t = lift_table()
    f = (u % PITCH) / PITCH * LIFT_N
    i = min(LIFT_N - 1, int(f))
    return (t[i + 1] - t[i]) / (PITCH / LIFT_N)


@lru_cache(None)
def catch_lift():
    """디스크를 시계로 밀어 앞면이 이 옆면 자리를 지날 때, 이 들림보다 높이 들려 있으면 이를 건너뛰어요(u = −0.3° 에서 안 겹치는 들림)"""
    return lift_need(-0.3)


def face_corner(psi=0.0):
    """손가락 앞면 끝 모서리(미는 곳) 근처 점(디스크 기준)"""
    p = pol(R_S + F_RND, PHI_F)
    q = rotg(Point(*p), psi, P_A)
    return (q.x, q.y)


def catch_depth(psi):
    """들림 psi 에서 이를 밀 때 물림 깊이(앞면 끝 모서리가 이끝 아래로 들어간 깊이, mm)"""
    c = face_corner(psi)
    return R_TIP - (math.hypot(*c) - F_RND)


# ═════════════════ 휘는 팔(곡선 외팔보) 계산 ═════════════════
def _beam(cl, Fpt, Fdir, b, t):
    """뿌리 → 끝 가운데 선 cl 에 단위 힘(Fdir, 점 Fpt)이 걸릴 때: 힘 방향 처짐(mm/N), 가장 큰 굽힘 모멘트(N·mm/N)"""
    I = b * t ** 3 / 12.0
    c, mmax = 0.0, 0.0
    for (x0, y0), (x1, y1) in zip(cl, cl[1:]):
        xm, ym = (x0 + x1) / 2, (y0 + y1) / 2
        ds = math.hypot(x1 - x0, y1 - y0)
        M = cross((Fpt[0] - xm, Fpt[1] - ym), Fdir)
        c += M * M * ds / (E_PLA * I)
        mmax = max(mmax, abs(M))
    return c, mmax


def _arc(r, a0, a1, n=120):
    return [pol(r, a0 + (a1 - a0) * i / n) for i in range(n + 1)]


# 디스크 용수철(자세 A): 혹이 돌기를 바깥쪽(들림 방향)에서 눌러 걸쇠를 이 사이로 돌려보냄
@lru_cache(None)
def spr_geom():
    pg0 = peg_at(0.0)
    pg1 = peg_at(0.5)
    m = unit((pg1[0] - pg0[0], pg1[1] - pg0[1]))          # 돌기가 들릴 때 가는 방향
    dd = PEG_R + SPR_PAD - SPR_PRE
    bc = (pg0[0] + dd * m[0], pg0[1] + dd * m[1])           # 뽑은 모양(휘지 않음)의 혹 가운데
    a_t = math.degrees(math.atan2(bc[1], bc[0]))
    r_c = math.hypot(*bc) + SPR_T / 2                        # 혹 가운데를 팔 안쪽 가장자리에 둠
    a_r = a_t - SPR_SPAN
    cl = _arc(r_c, a_r, a_t)
    n0 = unit((bc[0] - pg0[0], bc[1] - pg0[1]))              # 혹이 밀려 가는 방향
    C, Mu = _beam(cl, bc, n0, Z_ARM[1] - Z_ARM[0], SPR_T)
    return dict(bc=bc, n0=n0, a_t=a_t, a_r=a_r, r_c=r_c, cl=cl, C=C, Mu=Mu)


def spr_d(psi):
    """걸쇠가 psi° 들렸을 때 혹이 휜 양(mm)"""
    g = spr_geom()
    pg = peg_at(psi)
    w = (g["bc"][0] - pg[0], g["bc"][1] - pg[1])
    R = PEG_R + SPR_PAD
    wn = w[0] * g["n0"][0] + w[1] * g["n0"][1]
    disc = wn * wn - (w[0] ** 2 + w[1] ** 2) + R * R
    if disc <= 0:
        return 0.0
    return max(0.0, -wn + math.sqrt(disc))


def spr_force(psi):
    d = spr_d(psi)
    return d / spr_geom()["C"], d


def spr_stress(psi):
    F, d = spr_force(psi)
    return F * spr_geom()["Mu"] / ((Z_ARM[1] - Z_ARM[0]) * SPR_T ** 2 / 6.0)


def spr_torque(psi):
    """용수철이 걸쇠를 앉히는 비틀림(N·mm, +가 앉힘)"""
    g = spr_geom()
    F, d = spr_force(psi)
    pg = peg_at(psi)
    bc = (g["bc"][0] + d * g["n0"][0], g["bc"][1] + d * g["n0"][1])
    u = unit((pg[0] - bc[0], pg[1] - bc[1]))
    return -cross((pg[0] - P_A[0], pg[1] - P_A[1]), (F * u[0], F * u[1]))


def spr_arm_plan(d=0.0):
    """디스크 용수철 팔(자세 A), 혹이 d 만큼 휜 모양(외팔보 처짐 꼴)"""
    g = spr_geom()
    cl = g["cl"]
    L = len(cl) - 1
    pts = []
    for i, p in enumerate(cl):
        s = i / L
        w = d * (3 * s * s - s ** 3) / 2.0
        pts.append((p[0] + w * g["n0"][0], p[1] + w * g["n0"][1]))
    body = LineString(pts).buffer(SPR_T / 2, cap_style=2)
    bc = (g["bc"][0] + d * g["n0"][0], g["bc"][1] + d * g["n0"][1])
    root = sector(g["r_c"] - SPR_T / 2 - SPR_GI - 0.2, g["r_c"] + SPR_T / 2 + SPR_GO + 0.2, g["a_r"] - 4.0, g["a_r"] + 0.3)
    return unary_union([body, circ(SPR_PAD, bc, 48), LineString([pts[-1], bc]).buffer(SPR_T / 2), root]).buffer(0)


@lru_cache(None)
def spr_slot_plan():
    """용수철 팔 둘레를 비운 곳(자세 A)"""
    g = spr_geom()
    band = sector(g["r_c"] - SPR_T / 2 - SPR_GI, g["r_c"] + SPR_T / 2 + SPR_GO, g["a_r"], g["a_t"] + 4.0)
    return band


@lru_cache(None)
def peg_window():
    """돌기 창(자세 A): 돌기가 0 ~ LIFT_MAX_WIN 들림으로 쓸고 가는 곳 + 옆 틈. 앉음 쪽 끝 원은 들림 +WIN_CL 자리에 두어,
    돌기가 들림 0 에서 창 끝에 닿아 걸쇠가 앉는 자리를 정함(용수철은 걸쇠를 더 깊이 밀지만 창 끝이 막음)"""
    psi0 = math.degrees(WIN_CL / PEG_D)
    return unary_union([circ(PEG_R + WIN_CL, peg_at(psi0 + (LIFT_MAX_WIN - psi0) * i / 40), 48) for i in range(41)]).buffer(0)


# ═════════════════ 디스크 ═════════════════
PIN_P = pol(PIN_R2, PIN_A)
SLOT_C = 0.3                               # 긴 홈과 멈춤 꼬치 사이 한쪽 틈


def slot_span():
    """멈춤 꼬치 가운데가 긴 홈에서 갈 수 있는 각(디스크 기준): 끝에서 끝까지 SWING"""
    e = math.degrees(SLOT_C / R_STOP)
    return A_STOP + e, A_STOP + SWING - e


@lru_cache(None)
def stop_slot():
    a0, a1 = slot_span()
    rr = K.SKEWER_D / 2 + SLOT_C
    return unary_union([circ(rr, pol(R_STOP, a0 + (a1 - a0) * i / 60), 32) for i in range(61)]).buffer(0)


@lru_cache(None)
def disk_plan_base():
    g = circ(R_DISK, n=256)
    g = g.difference(K.turn_hole()).difference(K.fit_hole(*P_A)).difference(K.fit_hole(*PIN_P)).difference(stop_slot())
    cut = unary_union([spr_slot_plan(), peg_window()])
    cut = unary_union([cut, mirror_line(cut, A_P)])
    return g.difference(cut).buffer(0)


def disk_arms(dA=0.0, dB=0.0):
    return unary_union([spr_arm_plan(dA), mirror_line(spr_arm_plan(dB), A_P)]).buffer(0)


def disk_plan(dA=0.0, dB=0.0):
    return unary_union([disk_plan_base(), disk_arms(dA, dB)]).buffer(0)


def _bump_chamfer(d, side):
    """혹 앞 모서리(돌기 쪽)를 45° 비탈로 깎아 낼 쐐기(자세 A 를 d 만큼 휜 혹)"""
    g = spr_geom()
    bc = (g["bc"][0] + d * g["n0"][0], g["bc"][1] + d * g["n0"][1])
    pg = peg_at(0.0)
    u = unit((pg[0] - bc[0], pg[1] - bc[1]))
    v = rot90(u)
    h = SPR_CH
    z0, z1 = Z_D[1] - h, Z_D[1] + 1.0
    pts = []
    for x, z in ((SPR_PAD - h - 1.0, z1), (SPR_PAD + 2.0, z1), (SPR_PAD + 2.0, z0 - 2.0)):    # 45° 한 면만(평평한 천장 없음, 앞면을 바닥에 놓고 뽑아도 됨)
        for y in (-3.0, 3.0):
            p = (bc[0] + x * u[0] + y * v[0], bc[1] + x * u[1] + y * v[1])
            if side == "B":
                p = mirror_pt(p, A_P)
            pts.append((p[0], p[1], z))
    return mf.Manifold.hull_points(pts)


@lru_cache(None)
def disk_local(dA=0.0, dB=0.0):
    m = K.prism(disk_plan_base(), *Z_D) + K.prism(disk_arms(dA, dB), *Z_ARM)
    m = m - _bump_chamfer(dA, "A") - _bump_chamfer(dB, "B")
    return m


def disk_print():
    return _place(_mirror_z(disk_local(0.0, 0.0)))


def disk_arms_solid(phi, d_on, side="A"):
    """디스크 용수철 팔만(뒤판과의 틈을 잼)"""
    d = round(d_on, 2)
    g = disk_arms(d, 0.0) if side == "A" else disk_arms(0.0, d)
    return _to_world(K.prism(g.difference(disk_plan_base()).buffer(-0.01), *Z_ARM), phi, "A")


# ═════════════════ 톱니바퀴 ═════════════════
def _cup_solid():
    """컵 테두리(안쪽 앞 모서리 비탈 CUP_CH)"""
    n = 6
    m = K.prism(annulus(CUP_RI, CUP_RO), Z_CUP[0], Z_CUP[1] - CUP_CH)
    for k in range(n):
        z0 = Z_CUP[1] - CUP_CH + CUP_CH * k / n
        z1 = Z_CUP[1] - CUP_CH + CUP_CH * (k + 1) / n
        m = m + K.prism(annulus(CUP_RI + CUP_CH * (k + 1) / n, CUP_RO), z0, z1)
    return m


def cup_ri(z):
    """컵 안쪽 반지름(높이 z). 컵이 없으면 None"""
    if z < Z_CUP[0] or z > Z_CUP[1]:
        return None
    return CUP_RI + max(0.0, z - (Z_CUP[1] - CUP_CH))


@lru_cache(None)
def cog_local():
    return (K.prism(cog_plan(), *Z_C) + K.prism(circ(COG_HUB).difference(K.turn_hole()), *Z_CH) + _cup_solid())


def cog_print():
    return _place(cog_local())


# ═════════════════ 걸쇠 입체 ═════════════════
@lru_cache(None)
def click_local():
    """디스크 기준 앉은 자세 A 의 걸쇠 입체"""
    m = K.prism(click_plan(), *Z_K) + K.prism(circ(KB_R, P_A).difference(K.turn_hole(*P_A)), *Z_KB)
    pg = peg_at(0.0)
    m = m + _cyl(PEG_R, Z_PEG[0] + PEG_CH, Z_PEG[1], *pg, 40)
    m = m + mf.Manifold.cylinder(PEG_CH, PEG_R - PEG_CH, PEG_R, 40).translate((pg[0], pg[1], Z_PEG[0]))
    return m


def click_print():
    return _place(_mirror_z(click_local()))


def click_mass():
    import trimesh
    tm = K.to_mesh(click_local())
    tm.density = RHO_PLA
    c = tm.center_mass
    I = tm.moment_inertia[2, 2] + tm.mass * ((c[0] - P_A[0]) ** 2 + (c[1] - P_A[1]) ** 2)
    del trimesh
    return tm.mass, math.hypot(c[0] - P_A[0], c[1] - P_A[1]), I * 1e-9


@lru_cache(None)
def masses():
    mk, rk, Ik = click_mass()
    tm = K.to_mesh(cog_local())
    tm.density = RHO_PLA
    J = tm.moment_inertia[2, 2]
    return dict(m_k=mk, r_k=rk, I_k=Ik, J=J * 1e-9, m_c=tm.mass)


# ═════════════════ 막대 ═════════════════
def rod_pose(phi):
    """디스크 각 phi 에서 막대 못(세계)과 위 끝(세계)"""
    p = pol(PIN_R2, PIN_A + phi, AX)
    x = AX[0] + ROD_X
    y = p[1] + math.sqrt(ROD_L ** 2 - (x - p[0]) ** 2)
    return p, (x, y)


@lru_cache(None)
def rod_plan_local():
    """막대(못 = 원점, 위 끝 = (0, ROD_L))"""
    g = unary_union([LineString([(0, 0), (0, ROD_L)]).buffer(ROD_W / 2, 48), circ(ROD_EYE + 0.5, (0, 0)), circ(ROD_EYE + 0.5, (0, ROD_L))])
    return g.difference(K.turn_hole()).difference(K.fit_hole(0, ROD_L)).buffer(0)


@lru_cache(None)
def rod_local():
    return K.prism(rod_plan_local(), *Z_R) + K.prism(circ(ROD_EYE).difference(K.turn_hole()), *Z_RT)


def rod_print():
    return _place(_mirror_z(rod_local()))


def _rod_ang(phi):
    p, t = rod_pose(phi)
    return math.degrees(math.atan2(t[1] - p[1], t[0] - p[0])) - 90.0, p


def rod_solid(phi):
    a, p = _rod_ang(phi)
    return rod_local().rotate((0, 0, a)).translate((p[0], p[1], 0))


def rod_plan_w(phi):
    a, p = _rod_ang(phi)
    return trg(rotg(rod_plan_local(), a), *p)


def handle_xy(phi):
    return rod_pose(phi)[1]


def handle_skewer(phi):
    return _sk(*handle_xy(phi), SK_HAN[1], SK_HAN[2])


# ═════════════════ 브레이크 덮개 ═════════════════
def _brk_arm_cl(k, n=100):
    a0 = BRK_ROOTS[k]
    return _arc(BRK_RC, a0, a0 + BRK_SPAN, n)


def _pad_c(k):
    a = BRK_ROOTS[k] + BRK_SPAN
    return pol(CUP_RI + BRK_PRE - BRK_PAD, a), a


@lru_cache(None)
def brk_beam():
    pc, a = _pad_c(0)
    tip = pol(CUP_RI + BRK_PRE, a)
    d = unit(pol(1.0, a + 180.0))                          # 컵이 혹을 안쪽으로 미는 방향
    C, Mu = _beam(_brk_arm_cl(0), tip, d, Z_BA[1] - Z_BA[0], BRK_T)
    return C, Mu


def brk_force(dd):
    """혹 한 개가 dd 만큼 눌릴 때 힘(N)"""
    return dd / brk_beam()[0]


def brk_stress(dd):
    return brk_force(dd) * brk_beam()[1] / ((Z_BA[1] - Z_BA[0]) * BRK_T ** 2 / 6.0)


def brake_play():
    """컵이 놀음만큼 한쪽으로 쏠렸을 때 가장 많이·적게 눌리는 양(마주 본 두 혹의 합은 늘 2 × BRK_PRE)"""
    e = (K.TURN_D - K.SKEWER_D) / 2 + (K.FIT_D - K.SKEWER_D) / 2
    return BRK_PRE - e, BRK_PRE + e


def brake_torque(mu, dd=BRK_PRE):
    """두 혹이 다 닿을 때 붙잡는 비틀림(N·mm): mu × (두 힘의 합) × 컵 안 반지름"""
    return mu * 2 * brk_force(dd) * CUP_RI


def brk_arm_plan(k, dy=0.0):
    """팔 k(혹이 dy 만큼 안쪽으로 휜 모양)"""
    cl = _brk_arm_cl(k)
    L = len(cl) - 1
    pts = []
    for i, p in enumerate(cl):
        s = i / L
        w = dy * (3 * s * s - s ** 3) / 2.0
        r = math.hypot(*p) - w
        a = math.degrees(math.atan2(p[1], p[0]))
        pts.append(pol(r, a))
    pc, a = _pad_c(k)
    pc = pol(math.hypot(*pc) - dy, a)
    body = LineString(pts).buffer(BRK_T / 2, cap_style=2)
    pad = unary_union([circ(BRK_PAD, pc, 48), LineString([pts[-1], pts[-12]]).buffer(BRK_T / 2)]).convex_hull
    return unary_union([body, pad]).buffer(0)


@lru_cache(None)
def brk_fixed_plan():
    """팔 뿌리 기둥(덮개 판과 이어짐)"""
    gs = []
    for a0 in BRK_ROOTS:
        gs.append(sector(CAP_R - 2.5, BRK_RC + BRK_T / 2, a0 - 9.0, a0 + 0.5))
    return unary_union(gs).buffer(0)


@lru_cache(None)
def brk_cap_plan():
    bar = LineString([(0, 0), STOP_L]).buffer(5.0, 32)
    g = unary_union([circ(CAP_R), bar, circ(BB_R, STOP_L)])
    return g.buffer(0)


def _pad_chamfer(k, dy):
    """혹 뒤끝 바깥 모서리 비탈(뽑는 자세 위쪽)"""
    pc, a = _pad_c(k)
    n = 6
    out = None
    for i in range(n):
        x0 = BRK_PCH * i / n
        z1 = Z_BA[0] + BRK_PCH - x0
        r_cut = CUP_RI + BRK_PRE - BRK_PCH + x0 - dy
        ring = annulus(r_cut, r_cut + 6.0).intersection(sector(0, 40, a - 25, a + 25))
        m = K.prism(ring, Z_BA[0] - 1.0, z1)
        out = m if out is None else out + m
    return out


@lru_cache(None)
def brake_local(dy=0.0):
    arms = unary_union([brk_arm_plan(k, round(dy, 3)) for k in range(2)])
    m = K.prism(unary_union([arms, brk_fixed_plan()]), *Z_BA)
    m = m - _pad_chamfer(0, dy) - _pad_chamfer(1, dy)
    m = m + K.prism(brk_cap_plan(), *Z_BC) + K.prism(unary_union([circ(BB_R), circ(BB_R, STOP_L)]), *Z_BB)
    m = m - _cyl(K.FIT_D / 2, Z_BB[0] - 1, Z_BC[1] + 1, 0, 0, 48) - _cyl(K.FIT_D / 2, Z_BB[0] - 1, Z_BC[1] + 1, *STOP_L, 48)
    return m


def brake_solid(dy=BRK_PRE + 0.02):
    return brake_local(round(dy, 3)).translate((AX[0], AX[1], 0))


def brake_print():
    return _place(_mirror_z(brake_local(0.0)))


def brake_dy_need(z_back):
    """혹 뒤끝이 높이 z_back 에 있을 때 컵에 안 닿게 휘어야 하는 양"""
    need = 0.0
    for z in np.linspace(z_back, z_back + 8.0, 33):
        ri = cup_ri(float(z))
        if ri is None:
            continue
        rp = CUP_RI + BRK_PRE - max(0.0, BRK_PCH - (z - z_back))
        need = max(need, rp - ri)
    return need


# ═════════════════ 닿는 곳(실제 윤곽): 타 넘을 때 끄는 비틀림, 밀 때 걸쇠가 앉는 쪽인지 ═════════════════
def _contact(psi, gam, eps=0.05):
    """걸쇠(들림 psi)와 톱니바퀴(상대 각 gam)가 살짝 겹칠 때 닿는 점 C 와 톱니바퀴가 걸쇠를 미는 방향 n(디스크 기준)"""
    cl = rotg(click_seat(), psi, P_A)
    it = cog_rel(gam).intersection(rotg(click_seat(), psi - eps, P_A))
    if it.is_empty:
        return None
    c = it.centroid
    ring = cl.exterior
    pt = nearest_points(ring, c)[0]
    d0 = ring.project(pt)
    a = ring.interpolate(d0 - 0.3)
    b = ring.interpolate(d0 + 0.3)
    t = unit((b.x - a.x, b.y - a.y))
    nn = (t[1], -t[0])
    if cl.contains(Point(pt.x + nn[0] * 0.2, pt.y + nn[1] * 0.2)):
        nn = (-nn[0], -nn[1])
    return (pt.x, pt.y), (-nn[0], -nn[1])


@lru_cache(None)
def ride_table():
    """u 마다(들림이 바뀌는 곳): 닿는 점·방향, 들림 기울기. 마찰 mu, 미끄럼 방향 s(+1 = 디스크가 톱니바퀴보다 반시계로 감)에서
    걸쇠 비틀림 a = cross(C − P, F), 톱니바퀴 비틀림 b = −cross(C, F) (F = 단위 누름 + 마찰)"""
    out = []
    du = PITCH / LIFT_N
    tb = lift_table()
    g_e = gam_engage()[0]
    for i in range(LIFT_N):
        u = i * du
        L0, L1 = tb[i], tb[i + 1]
        if L0 <= 1e-6 or L1 <= 1e-6:
            out.append(None)
            continue
        r = _contact(L0, g_e - u)
        if r is None:
            out.append(None)
            continue
        C, n = r
        sl = (L1 - L0) / du
        out.append((C, n, sl))
    return out


def ride_ab(i, mu, s):
    r = ride_table()[i]
    if r is None:
        return None
    C, n, sl = r
    v = rot90(C)
    w = rot90((C[0] - P_A[0], C[1] - P_A[1]))
    vr = unit((v[0] + sl * w[0], v[1] + sl * w[1]))
    F = (n[0] - s * mu * vr[0], n[1] - s * mu * vr[1])
    CP = (C[0] - P_A[0], C[1] - P_A[1])
    return cross(CP, F), -cross(C, F)


@lru_cache(None)
def ride_arrays():
    """시간 흉내용 표: (mu, s) → [(a, b) 또는 None]"""
    return {(mu, s): [ride_ab(i, mu, s) for i in range(LIFT_N)] for mu in MUS for s in (1, -1)}


@lru_cache(None)
def lock_mu():
    """걸쇠가 이 등을 타 넘을 때 끼기 시작하는 마찰 계수(걸쇠를 들어 올리는 비틀림이 0 이 되는 값, 실제 윤곽)"""
    best = 9.0
    for r in ride_table():
        if r is None or r[2] <= 1e-3:
            continue
        C, n, sl = r
        v = rot90(C)
        w = rot90((C[0] - P_A[0], C[1] - P_A[1]))
        vr = unit((v[0] + sl * w[0], v[1] + sl * w[1]))
        CP = (C[0] - P_A[0], C[1] - P_A[1])
        a0, a1 = cross(CP, n), cross(CP, vr)
        if a1 > 0:
            best = min(best, a0 / a1)
    return best


@lru_cache(None)
def push_arm(psi=0.0):
    """밀 때 이가 걸쇠를 누르는 힘의 걸쇠 못 둘레 팔(mm): 음수 = 걸쇠를 이 사이로 더 들이밂(스스로 앉음)"""
    g_e = gam_engage()[0]
    lo, hi = g_e - 0.5, g_e + 3.0
    if _pen(psi, lo) > TOL:
        return None
    for _ in range(40):
        m = (lo + hi) / 2
        if _pen(psi, m) > TOL:
            hi = m
        else:
            lo = m
    r = _contact(psi, hi + 0.05, 0.0)
    if r is None:
        return None
    C, n = r
    return cross((C[0] - P_A[0], C[1] - P_A[1]), n), C


# ═════════════════ 시간 흉내(손 → 디스크 각 → 걸쇠(용수철·무게·관성) → 톱니바퀴(관성·브레이크)) ═════════════════
def _profile(kind, seed=0):
    rnd = random.Random(seed)
    lo, hi = -SWING, 0.0
    mid, amp = -SWING / 2, SWING / 2

    def clip(x):
        return max(lo, min(hi, x))
    if kind == "slow":
        T, n = 1.6, 2
        return (lambda t: clip(mid + 1.25 * amp * math.sin(2 * math.pi * t / T))), T * n, 1e-4
    if kind == "fast":
        T, n = 0.24, 4
        return (lambda t: clip(mid + 1.25 * amp * math.sin(2 * math.pi * t / T))), T * n, 5e-5
    pts = [(0.0, mid)]
    t, x = 0.0, mid
    for _ in range(12):
        if kind == "short":
            nx = clip(x + rnd.choice((-1, 1)) * rnd.uniform(4.0, 20.0))
            spd = rnd.uniform(60.0, 400.0)
        else:
            nx = rnd.uniform(lo - 8, hi + 8)
            spd = rnd.uniform(60.0, 450.0)
        t += abs(nx - x) / spd + rnd.uniform(0.0, 0.06)
        pts.append((t, nx))
        x = nx

    def f(tt):
        for (t0, x0), (t1, x1) in zip(pts, pts[1:]):
            if tt <= t1:
                a = 0.0 if t1 <= t0 else (tt - t0) / (t1 - t0)
                return clip(x0 + (x1 - x0) * (1 - math.cos(math.pi * a)) / 2)
        return clip(pts[-1][1])
    return f, pts[-1][0] + 0.08, 5e-5


def simulate(kind, mu, u0=0.5, seed=0, side="A", mu_b=None, brake_d=None, brake=True, Jx=1.0, e_seat=None, dt_x=1.0):
    """걸쇠 자세 A(막대를 내릴 때 밂)로 풀고, B 는 디스크 움직임을 거울로 뒤집어 풂.
    돌려주는 것: skip 건너뜀, back 톱니바퀴가 거꾸로 간 가장 큰 각, depth 걸릴 때 가장 얕은 물림(mm), teeth 끝까지 민 행정마다 간 이 수,
    idle 헛걸음(방향을 바꾼 뒤 밀기 시작할 때까지 디스크가 간 각), over 밀기를 멈춘 뒤 톱니바퀴가 더 간 각, maxdrag 끄는 비틀림 봉우리(N·mm), psi_e 걸릴 때 들림"""
    f0, T_end, dt = _profile(kind, seed)
    dt *= dt_x
    e_seat = E_SEAT if e_seat is None else e_seat
    fprof = (lambda t: -SWING - f0(t)) if side == "B" else f0
    ms = masses()
    I_k = ms["I_k"]
    J = ms["J"] * Jx
    tau_g = ms["m_k"] * G_ACC * ms["r_k"]                    # 무게가 걸쇠를 드는 쪽으로 가장 나쁘게(N·mm)
    k_t = (spr_torque(8.0) - spr_torque(0.0)) / (8.0 * DEG) * 1e-3
    c_d = 2 * 0.05 * math.sqrt(max(k_t, 1e-9) * I_k)
    Tb = brake_torque(mu if mu_b is None else mu_b, BRK_PRE if brake_d is None else brake_d) if brake else 0.0
    g_e = gam_engage()[0]
    catch = catch_lift()
    tb = lift_table()
    du_t = PITCH / LIFT_N
    arr = {s: ride_arrays()[(mu, s)] for s in (1, -1)}
    phi = fprof(0.0)
    nwr = 0
    c = g_e + phi - u0
    cv = 0.0
    u = u0
    psi = lift_h(u0)
    pv = 0.0
    out = dict(skip=0, back=0.0, depth=9.0, teeth=[], idle=[], over=0.0, maxdrag=0.0, psi_e=0.0, strokes=0)
    c_min = c
    t = 0.0
    dirn = 0
    rev_phi = None
    pushing = False
    push_c0 = None
    end_c = None
    c_at_top = None
    phi_prev = phi
    while t < T_end:
        t += dt
        phi = fprof(t)
        dphi = phi - phi_prev
        if abs(dphi) > 1e-9:
            nd = 1 if dphi > 0 else -1
            if nd != dirn:
                if dirn != 0:
                    out["strokes"] += 1
                rev_phi = phi_prev
                if nd == -1 and phi_prev >= -0.05:
                    if c_at_top is not None:
                        out["teeth"].append((c_at_top - c) / PITCH)
                    c_at_top = c
                dirn = nd
        phi_prev = phi
        # 걸쇠
        tau_s = spr_torque(max(0.0, psi))
        tau = -(tau_s - tau_g) * 1e-3 - c_d * pv * DEG
        pv_f = pv + dt * tau / I_k / DEG
        psi_f = psi + pv_f * dt
        # 상대 각
        u = g_e - c + phi - nwr * PITCH
        engaged_now = False
        if u < 0.0:
            if psi_f >= catch:
                out["skip"] += 1
                nwr -= 1
                u += PITCH
            else:
                if not pushing:
                    out["depth"] = min(out["depth"], catch_depth(max(0.0, psi_f)))
                    out["psi_e"] = max(out["psi_e"], psi_f)
                    if rev_phi is not None:
                        out["idle"].append(abs(phi - rev_phi))
                        rev_phi = None
                c_new = g_e + phi - nwr * PITCH
                cv = (c_new - c) / dt
                c = c_new
                u = 0.0
                engaged_now = True
        elif u >= PITCH:
            nwr += 1
            u -= PITCH
        pushing = engaged_now
        need = lift_h(u) if u > 1e-9 else 0.0
        drag = 0.0
        if psi_f < need:
            pv_n = (need - psi) / dt
            tau_c = I_k * (pv_n - pv_f) * DEG / dt * 1e3       # N·mm
            psi, pv = need, pv_n
            i = min(LIFT_N - 1, int(u / du_t))
            s = 1 if (dphi - cv * dt) > 0 else -1
            ab = arr[s][i]
            if ab is not None and ab[0] > 1e-6 and tau_c > 0:
                drag = tau_c / ab[0] * ab[1]
        else:
            psi, pv = psi_f, pv_f
        if psi < 0.0:                                         # 돌기가 창 끝에 부딪힘: 되튐 e_seat(딱딱하게 멈춘다고 보지 않음)
            psi, pv = 0.0, (-e_seat * pv if pv < 0 else 0.0)
        out["maxdrag"] = max(out["maxdrag"], abs(drag))
        if not engaged_now:
            if cv == 0.0 and abs(drag) <= Tb:
                pass
            else:
                sg = (1 if cv > 0 else -1) if cv != 0.0 else (1 if drag > 0 else -1)
                acc = (drag - sg * Tb) * 1e-3 / J / DEG
                cv_n = cv + acc * dt
                if cv != 0.0 and cv_n * cv < 0:
                    cv_n = 0.0
                cv = cv_n
                c += cv * dt
            if end_c is not None:
                out["over"] = max(out["over"], end_c - c)
        else:
            end_c = c
        if c < c_min:
            c_min = c
        if c - c_min > out["back"]:
            out["back"] = c - c_min
            out["t_back"] = t
        if abs(drag) >= out["maxdrag"] - 1e-9 and abs(drag) > 0:
            out["t_drag"] = (t, u, psi, phi)
    return out


E_SEAT = 0.5                               # 걸쇠가 앉을 때 되튀는 정도(PLA 끼리 부딪힘, 0 = 딱 멈춤)
SIM_CASES = (("slow", "끝까지 느리게(한 번 내리는 데 0.8초)"), ("fast", "끝까지 빠르게(한 번 내리는 데 0.12초)"),
             ("short", "짧게 오가기(4~20°)"), ("random", "제멋대로(초당 450° 까지)"))
SIM_STARTS = (0.5, 6.0, 11.0, 13.5)


@lru_cache(None)
def sim_stats():
    rows = []
    for kind, _ in SIM_CASES:
        for mu in MUS:
            for j, u0 in enumerate(SIM_STARTS):
                side = "A" if j % 2 == 0 else "B"
                r = simulate(kind, mu, u0, seed=j + 1, side=side)
                rows.append(dict(kind=kind, mu=mu, u0=u0, side=side, **r))
    return rows


@lru_cache(None)
def sim_bad_pair():
    """나쁜 짝: 브레이크 마찰 0.3, 걸쇠 마찰 0.5, 브레이크가 출력 오차만큼 덜 눌림, 톱니바퀴 무게 60%(채움)"""
    out = []
    for kind, _ in SIM_CASES:
        for j, u0 in enumerate(SIM_STARTS[:2]):
            out.append(simulate(kind, 0.5, u0, seed=j + 1, side="AB"[j % 2], mu_b=0.3, brake_d=BRK_PRE - BRK_TOL, Jx=FILL))
    return out


@lru_cache(None)
def sim_nobrake():
    return [simulate("slow", mu, 6.0, seed=1, brake=False) for mu in MUS]


@lru_cache(None)
def static_drag():
    """걸쇠가 이 등을 천천히 타 넘을 때 톱니바퀴를 끄는 비틀림 봉우리(N·mm): 용수철(+ 무게) 비틀림 ÷ a × b, 실제 윤곽"""
    ms = masses()
    tau_g = ms["m_k"] * G_ACC * ms["r_k"]
    out = {}
    tb = lift_table()
    for mu in MUS:
        best = 0.0
        for i in range(LIFT_N):
            ab = ride_ab(i, mu, 1)
            if ab is None or ab[0] <= 1e-6:
                continue
            best = max(best, (spr_torque(tb[i]) + tau_g) / ab[0] * ab[1])
        out[mu] = best
    return out


# ═════════════════ 자리(입체) ═════════════════
def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for p in (AX, STOP):
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *p, 32)
    return b


def base_solid():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 60.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))


def statics(brake_dy=None):
    return [("J6 꼬치", _sk(*AX, SK_AX[1], SK_AX[2])), ("G3 꼬치", _sk(*STOP, SK_STOP[1], SK_STOP[2])), ("J6 고리", _ring(*AX, Z_SP[0])),
            ("브레이크 덮개", brake_solid(BRK_PRE + 0.02 if brake_dy is None else brake_dy)),
            ("뒤판", board_solid()), ("바닥판", base_solid())]


_NRM_B = (-math.sin(A_P * DEG), math.cos(A_P * DEG), 0.0)


def _to_world(m, phi, side="A"):
    if side == "B":
        m = m.mirror(_NRM_B)
    return m.rotate((0, 0, phi)).translate((AX[0], AX[1], 0))


def _rot_about(m, deg, c):
    return m.translate((-c[0], -c[1], 0)).rotate((0, 0, deg)).translate((c[0], c[1], 0))


def cog_angle(phi, u, side="A"):
    g_e = gam_engage()[0]
    gam = g_e - u
    if side == "B":
        gam = 2 * A_P - gam
    return phi + gam


def cog_solid(c):
    return cog_local().rotate((0, 0, c)).translate((AX[0], AX[1], 0))


def click_solid(phi, psi, side="A"):
    return _to_world(_rot_about(click_local(), psi, P_A), phi, side)


def disk_solid(phi, d_on, side="A"):
    d = round(d_on, 2)
    return _to_world(disk_local(d, 0.0), phi, "A") if side == "A" else _to_world(disk_local(0.0, d), phi, "A")


def disk_parts(phi, side="A"):
    """디스크에 꼭 낀 꼬치 둘과 고리 둘(디스크와 함께 돎)"""
    kp = pol(R_P, A_P)
    return [("걸쇠 못 꼬치", _to_world(_sk(*kp, SK_KP[1], SK_KP[2]), phi)), ("막대 못 꼬치", _to_world(_sk(*PIN_P, SK_RP[1], SK_RP[2]), phi)),
            ("걸쇠 못 고리", _to_world(_ring(*kp, Z_KR[0]), phi)), ("막대 못 고리", _to_world(_ring(*PIN_P, Z_RR[0]), phi))]


def movers(phi, u, side="A"):
    psi = lift_h(u) if u > 1e-9 else 0.0
    d = spr_d(psi) + 0.02
    return [("디스크", disk_solid(phi, d, side)), ("걸쇠", click_solid(phi, psi, side)), ("톱니바퀴", cog_solid(cog_angle(phi, u, side))),
            ("막대", rod_solid(phi)), ("손잡이 꼬치", handle_skewer(phi))] + disk_parts(phi, side)


def sample_states():
    out = []
    for side in "AB":
        for phi in (0.0, -SWING / 4, -SWING / 2, -SWING * 3 / 4, -SWING):
            for u in (0.05, 3.0, 7.0, 11.0, 13.6):
                if side == "B" and u in (3.0, 11.0):
                    continue
                out.append((phi, u, side))
    return out


def _bb_hit(a, b, pad=0.0):
    A, B = a.bounding_box(), b.bounding_box()
    return all(A[i] - pad <= B[i + 3] and B[i] - pad <= A[i + 3] for i in range(3))


@lru_cache(None)
def overlaps():
    st = statics()
    worst, bad, n = 0.0, [], 0
    for phi, u, side in sample_states():
        mv = movers(phi, u, side)
        pairs = [(mv[i], mv[j]) for i in range(len(mv)) for j in range(i + 1, len(mv))] + [(a, b) for a in mv for b in st]
        for (na, ma), (nb, mb) in pairs:
            if not _bb_hit(ma, mb):
                continue
            v = vol(ma ^ mb)
            n += 1
            worst = max(worst, v)
            if v > 0.01:
                bad.append(f"{na} · {nb}(디스크 {phi:+.1f}°, 걸쇠 {side}, u {u:.1f}) {v:.2f}")
    return bad, worst, n, len(sample_states())


# ═════════════════ 조립 순서(입체 경로) ═════════════════
PHI_ASM = -15.0
U_ASM = 1.0


def peg_cam_need(d):
    """걸쇠를 d 만큼 앞에 둔 채 밀어 넣을 때 혹이 휘어야 하는 양(돌기 끝 비탈과 혹 앞 모서리 비탈, 높이마다)"""
    need = 0.0
    z_tip = Z_PEG[0] + d
    for z in np.linspace(max(Z_D[0], z_tip), Z_D[1], 41):
        if z > Z_D[1] or z < z_tip:
            continue
        rp = PEG_R - max(0.0, z_tip + PEG_CH - z)
        xb = SPR_PAD - max(0.0, z - (Z_D[1] - SPR_CH))
        need = max(need, rp + xb - (PEG_R + SPR_PAD - SPR_PRE))
    return max(0.0, need)


def assembly_seq():
    """(이름, 이번에 넣는 입체(앞으로 d 만큼 떨어진 채), 미는 길이, 밀 때 바뀌는 놓인 부품, 다 넣은 뒤 놓인 부품)"""
    phi = PHI_ASM
    c = cog_angle(phi, U_ASM)
    d_seat = spr_d(0.0) + 0.02
    dsk = lambda: [_to_world(disk_local(0.0, 0.0), phi)] + [x for _, x in disk_parts(phi)[:2]]
    return [
        ("꼬치 둘(J6·G3)", lambda d: [_sk(*AX, SK_AX[1] + d, SK_AX[2] + d), _sk(*STOP, SK_STOP[1] + d, SK_STOP[2] + d)], 45.0, None, None),
        ("디스크(꼬치 둘 꽂음)", lambda d: [m.translate((0, 0, d)) for m in dsk()], 45.0, None, None),
        ("J6 고리", lambda d: [_ring(*AX, Z_SP[0] + d)], 30.0, None, None),
        ("톱니바퀴", lambda d: [cog_solid(c).translate((0, 0, d))], 45.0, None, None),
        ("걸쇠(돌기 끝이 혹을 밀어냄)", lambda d: [click_solid(phi, 0.0).translate((0, 0, d))], 30.0,
         lambda d: {"m1-0": _to_world(disk_local(round(peg_cam_need(d) + 0.03, 2), 0.0), phi)},
         lambda: {"m1-0": _to_world(disk_local(round(d_seat, 2), 0.0), phi)}),
        ("막대(손잡이 꼬치 꽂음)", lambda d: [rod_solid(phi).translate((0, 0, d)), handle_skewer(phi).translate((0, 0, d))], 45.0, None, None),
        ("고리 둘", lambda d: [m.translate((0, 0, d)) for _, m in disk_parts(phi)[2:]], 30.0, None, None),
        ("브레이크 덮개(혹이 컵 비탈을 타고 오므라듦)", lambda d: [brake_solid(brake_dy_need(Z_BA[0] + d) + 0.02).translate((0, 0, d))], 40.0, None, None),
    ], d_seat


@lru_cache(None)
def assembly_paths():
    seq, d_seat = assembly_seq()
    placed = {"board": board_solid(), "base": base_solid()}
    out = []
    for k, (name, fn, dist, swap, after) in enumerate(seq):
        worst = 0.0
        d = dist
        while d >= -1e-9:
            cur = dict(placed)
            if swap:
                cur.update(swap(d))
            for m in fn(d):
                for p in cur.values():
                    if _bb_hit(m, p):
                        worst = max(worst, vol(m ^ p))
            d -= 0.5 if d < 12 else 1.5
        out.append((name, worst))
        for j, m in enumerate(fn(0.0)):
            placed[f"m{k}-{j}"] = m
        if after:
            placed.update(after())
    return out


def cam_slope():
    ds = np.arange(0.0, 10.0, 0.05)
    hs = [peg_cam_need(float(d)) for d in ds]
    s1 = max(abs(hs[i + 1] - hs[i]) / 0.05 for i in range(len(hs) - 1))
    zs = np.arange(Z_CUP[1] + 0.5, Z_CUP[1] - CUP_CH - 3.0, -0.05)
    dys = [brake_dy_need(float(z)) for z in zs]
    s2 = max(abs(dys[i + 1] - dys[i]) / 0.05 for i in range(len(dys) - 1))
    return s1, s2, max(hs), max(dys)


# ═════════════════ 힘 길(손 10 N, 손 힘과 물림 힘이 같은 쪽) ═════════════════
def _section_w(g, r, a_dir):
    """평면 g 를 원점에서 반지름 r 의 원호로 잘랐을 때 각 방향 폭(mm)"""
    ring = annulus(r - 0.01, r + 0.01, n=720)
    it = g.intersection(ring)
    return it.area / 0.02


@lru_cache(None)
def hand_lever():
    best = 0.0
    for phi in np.linspace(-SWING, 0.0, 13):
        p, t = rod_pose(float(phi))
        d = unit((t[0] - p[0], t[1] - p[1]))
        best = max(best, abs(cross((p[0] - AX[0], p[1] - AX[1]), d)))
    return best


def _root_sigma(loads, d=4.8):
    """뒤판에 꽂힌 꼬치(z = 0 에서 물림)에 옆 힘 (Fx, Fy, z) 들이 걸릴 때 뿌리 굽힘 응력(모멘트를 벡터로 합침)"""
    mx = sum(-fy * z for fx, fy, z in loads)
    my = sum(fx * z for fx, fy, z in loads)
    return 32.0 * math.hypot(mx, my) / (math.pi * d ** 3)


@lru_cache(None)
def shaft_cases():
    """J6·G3 꼬치 굽힘(손 10 N, 걸쇠 두 자세, 디스크 일곱 각). 두 가지 가장 나쁜 경우:
    (가) 톱니바퀴를 손으로 꽉 잡은 채(손은 비틀림만 줌) 막대를 밂 — 디스크 힘(막대 + 걸쇠) 과 톱니바퀴 힘(이)이 J6 에,
    (나) 디스크가 긴 홈 끝(G3)에 닿은 채 더 밂 — 디스크 힘(막대 + 멈춤)이 J6 에, 멈춤 힘이 G3 에.
    뒤판에 꽂힌 자리는 뒤판 두께 절반만큼 더 깊이 물린다고 봄(덮개가 J6·G3 를 이어 주는 몫은 셈하지 않음)"""
    _, C0 = push_arm(0.0)
    r0 = _contact(0.0, push_arm_gam(), 0.0)
    n0 = r0[1]
    zb = K.BOARD_T / 2
    zd, zc = (Z_D[0] + Z_D[1]) / 2 + zb, (Z_C[0] + Z_C[1]) / 2 + zb
    out = {}
    for side in "AB":
        for phi in np.linspace(-SWING, 0.0, 7):
            phi = float(phi)
            p, t = rod_pose(phi)
            p = (p[0] - AX[0], p[1] - AX[1])
            d = unit((t[0] - AX[0] - p[0], t[1] - AX[1] - p[1]))
            sg = -1.0 if side == "A" else 1.0                     # A: 막대를 내려 밂, B: 올려 밂
            Fr = (sg * PUSH_N * d[0], sg * PUSH_N * d[1])
            T = cross(p, Fr)
            C, n = C0, n0
            if side == "B":
                C, n = mirror_pt(C0, A_P), mirror_line_vec(n0, A_P)
            C = pol(math.hypot(*C), math.degrees(math.atan2(C[1], C[0])) + phi)
            n = pol(1.0, math.degrees(math.atan2(n[1], n[0])) + phi)
            Ft = -T / cross(C, n)
            j6a = [(Fr[0] + Ft * n[0], Fr[1] + Ft * n[1], zd), (-Ft * n[0], -Ft * n[1], zc)]
            tc = (-math.sin(A_STOP * DEG), math.cos(A_STOP * DEG))
            f = -T / R_STOP
            Fs = (f * tc[0], f * tc[1])
            j6b = [(Fr[0] + Fs[0], Fr[1] + Fs[1], zd)]
            g3 = [(-Fs[0], -Fs[1], zd)]
            out[(side, round(phi, 1))] = (max(_root_sigma(j6a), _root_sigma(j6b)), _root_sigma(g3), Ft)
    return out


def mirror_line_vec(v, a_deg):
    """방향(벡터)을 각 a_deg 선에 거울"""
    q = mirror_pt(v, a_deg)
    return unit(q)


def push_arm_gam():
    """push_arm(0) 이 닿는 톱니바퀴 상대 각"""
    g_e = gam_engage()[0]
    lo, hi = g_e - 0.5, g_e + 3.0
    for _ in range(40):
        m = (lo + hi) / 2
        if _pen(0.0, m) > TOL:
            hi = m
        else:
            lo = m
    return hi + 0.05


@lru_cache(None)
def force_path():
    out = {}
    T = PUSH_N * hand_lever()                     # 손이 막대를 10 N 으로 밀 때 디스크 비틀림
    arm0, C0 = push_arm(0.0)
    rc = math.hypot(*C0)
    Ft = T / rc                                   # 톱니바퀴를 손으로 꽉 잡아도 손 힘이 다 걸쇠·이로 감
    olap = z_overlap()                            # 걸쇠와 이가 앞뒤로 겹치는 가장 짧은 길이(기울기·밀림을 한쪽으로 몲)
    w_root = 2 * R_ROOT * math.sin(0.2 * PITCH * DEG)
    out["이뿌리 굽힘(판 방향)"] = Ft * (rc - R_ROOT) / (olap * w_root ** 2 / 6.0)
    sig_f = 0.0
    g = click_plan()
    for r in np.linspace(rc + 1.0, R_TOP, 8):
        w = _section_w(g.intersection(sector(0, 60, PHI_F - 10, PHI_F + 25)), float(r), PHI_F)
        if w > 0.5:
            sig_f = max(sig_f, Ft * (r - rc) / ((Z_K[1] - Z_K[0]) * w ** 2 / 6.0))
    out["걸쇠 손가락 굽힘(판 방향)"] = sig_f
    out["걸쇠 팔 누름(판 방향)"] = Ft / (ARM_W * (Z_K[1] - Z_K[0]))
    Fp = Ft * max(0.0, -arm0) / PEG_D + spr_force(0.0)[0]
    lev = Z_KB[0] - (Z_PEG[0] + PEG_CH + Z_D[1]) / 2
    out["걸쇠 돌기 굽힘(세워 뽑음, 층 사이)"] = 32 * Fp * lev / (math.pi * (2 * PEG_R) ** 3)
    ds = 4.8
    out["걸쇠 못 꼬치 굽힘(대나무)"] = 32 * Ft * ((Z_K[0] + Z_K[1]) / 2 - Z_D[1] + 2.0) / (math.pi * ds ** 3)
    out["막대 못 꼬치 굽힘(대나무)"] = 32 * PUSH_N * ((Z_RT[0] + Z_R[1]) / 2 - Z_D[1] + 2.0) / (math.pi * ds ** 3)
    Fs = T / R_STOP
    sh = shaft_cases()
    out["J6 축 꼬치 굽힘(디스크·톱니바퀴 힘을 합친 굽힘, 대나무)"] = max(v_[0] for v_ in sh.values())
    out["G3 꼬치 굽힘(디스크가 끝에 닿을 때, 대나무)"] = max(v_[1] for v_ in sh.values())
    out["손잡이 꼬치 굽힘(대나무)"] = 32 * PUSH_N * (SK_HAN[2] - FINGER_LEN / 2 - Z_R[1]) / (math.pi * ds ** 3)
    tube = annulus(K.TURN_D / 2, ROD_EYE)
    Zt = math.pi * ((2 * ROD_EYE) ** 4 - K.TURN_D ** 4) / (32 * 2 * ROD_EYE)
    out["막대 눈 관 굽힘(세워 뽑음, 층 사이)"] = PUSH_N * (Z_RT[1] - Z_RT[0]) / Zt
    del tube
    out["톱니바퀴 관 누름(층 사이)"] = Ft / (K.TURN_D * (Z_CH[1] - Z_CH[0]))
    sl_w = 2 * (K.SKEWER_D / 2 + SLOT_C)
    out["긴 홈 끝 누름(판 방향)"] = Fs / (K.SKEWER_D * (Z_D[1] - Z_D[0]))
    del sl_w
    return out, T, Ft, arm0


@lru_cache(None)
def idle_margin():
    """「정확히 이 2개」: 막대를 끝까지 올렸을 때 걸쇠가 둘째 이를 넘어 떨어져 있어야 해요(헛걸음이 남아야 함).
    꼬치 틈 때문에 걸쇠 끝이 톱니바퀴에 대해 덜 가는 각을 가장 나쁘게 쌓음(미는 끝과 돌아온 끝에서 힘이 거꾸로라 틈이 다 뒤집힌다고 봄):
    디스크 가운데(도는 구멍 지름 틈이 멈춤 자리 G3 에서 각이 됨), G3 꼬치(뒤판 구멍 지름 틈), 걸쇠 못(도는 구멍 지름 틈이 걸쇠 끝에서), 톱니바퀴(도는 구멍 지름 틈이 이에서).
    거꾸로 3개가 되려면 디스크가 이 3개(41.5°) 넘게 흔들려야 해서 일어나지 않아요"""
    c_t = K.TURN_D - K.SKEWER_D
    c_f = K.FIT_D - K.SKEWER_D
    rf = math.hypot(*push_arm(0.0)[1])
    parts = {"디스크 가운데": math.degrees(c_t / R_STOP), "G3 꼬치": math.degrees(c_f / R_STOP),
             "걸쇠 못": math.degrees(c_t / rf), "톱니바퀴": math.degrees(c_t / rf)}
    return parts, sum(parts.values())


# ═════════════════ 부품 목록 ═════════════════
PARTS = [
    dict(file="121-disk.stl", label="디스크(흔들 원판, 용수철 팔 둘 한 몸)", count=1, make=disk_print,
         pose="앞면(평평한 면)을 바닥에 놓고 뽑아요. 위로 오는 뒷면에서 용수철 팔이 0.8 mm 낮아요(서포트(허공에 뜬 곳을 받치는 기둥) 없음)"),
    dict(file="121-cog.stl", label="톱니바퀴(이 26개 + 컵 + 관(가운데가 빈 기둥))", count=1, make=cog_print,
         pose="뒷면(평평한 면)을 바닥에 놓고 컵과 관이 위로 오게 뽑아요(서포트 없음)"),
    dict(file="121-click.stl", label="걸쇠(클릭, 뒤 돌기)", count=1, make=click_print,
         pose="앞면(평평한 면)을 바닥에 놓고 돌기가 위로 서게 뽑아요(서포트 없음)"),
    dict(file="121-rod.stl", label="막대(아래 눈 관 + 위 손잡이 구멍)", count=1, make=rod_print,
         pose="앞면(평평한 면)을 바닥에 놓고 아래 눈의 관이 위로 서게 뽑아요(서포트 없음)"),
    dict(file="121-brake.stl", label="브레이크 덮개(휘는 팔 둘)", count=1, make=brake_print,
         pose="앞면(평평한 면)을 바닥에 놓고 팔이 위로 서게 뽑아요(서포트 없음)"),
]

SKEWERS = [
    dict(len=SK_AX[0], count=2, use="축 꼬치(디스크·톱니바퀴가 이 둘레를 돌아요)와 멈춤 꼬치(디스크 긴 홈 속에 꽂고, 브레이크 덮개도 붙잡아요). 둘 다 뒤판 뒤로 2 mm 나오게 꽂아요", at=[AX_H, STOP_H]),
    dict(len=SK_RP[0], count=2, use="막대 못(디스크 바깥쪽 구멍에 뒷면과 같게)과 손잡이(막대 위 구멍에 뒷면과 같게)", at=[]),
    dict(len=SK_KP[0], count=1, use="걸쇠 못(디스크의 창 두 개 사이 구멍에 뒷면과 같게)", at=[]),
]
RINGS = {2: 3, 4: 0}                     # 걸쇠 못 하나, 막대 못 하나, J6(디스크와 톱니바퀴 사이) 하나
BUY = []
IDLE = SWING - STEP_N * PITCH
GUIDE = dict(
    principle="디스크 휠(축 둘레로 흔들리는 둥근 판)과 클릭으로 톱니바퀴를 한 방향으로 한 칸씩 돌리는 장치예요. 클릭은 걸쇠라고도 하는데, 톱니바퀴의 이 사이에 걸리는 작은 손가락이 달린 부품이에요. "
              f"막대를 내리면 디스크가 시계 방향으로 {SWING:.0f}도쯤 돌다가, 디스크의 긴 홈 끝이 멈춤 꼬치({STOP_H})에 닿아 멈춰요. "
              f"디스크에 달린 걸쇠의 손가락이 톱니바퀴(이 {N_T}개)의 이를 밀어서 톱니바퀴도 시계 방향으로 이 {STEP_N}개만큼({STEP_N * PITCH:.1f}도) 돌아요. "
              f"막대를 올리면 디스크만 되돌아가요. 이때 걸쇠는 이의 비스듬한 등(뒤쪽 비탈)을 타고 올라갔다가 다음 이 사이로 떨어져요. 이 {STEP_N}개를 그렇게 넘어가요(딸깍 두 번). "
              "걸쇠를 이 사이로 돌려보내는 것은 디스크 판에 깎아 낸 휘는 팔(용수철)이에요. 팔 끝의 혹(볼록 나온 부분)이 걸쇠 뒤 돌기를 눌러요. "
              "브레이크 덮개의 휘는 팔 두 개는 톱니바퀴 앞의 컵(속이 빈 둥근 통 부분) 안쪽을 늘 살짝 눌러요. 그래서 걸쇠가 이를 타 넘을 때 톱니바퀴가 거꾸로 끌려가지 않아요. "
              f"디스크는 {SWING:.0f}도쯤 흔들리는데 톱니바퀴는 {STEP_N * PITCH:.1f}도만 가요. 남는 {IDLE:.1f}도는 막대를 내리기 시작해서 걸쇠가 이에 닿기까지 디스크만 가는 헛걸음이에요(톱니바퀴는 가만히 있어요). "
              "이 헛걸음이 있어서 꼬치와 구멍 사이 틈이 있어도 막대를 끝까지 올렸을 때 걸쇠가 다음 이 사이에 확실히 떨어져 있어요. 그래서 언제나 이 2개씩 가요. "
              "걸쇠를 빼서 뒤집어, 반대쪽 창(디스크에 뚫린 구멍)에 꽂을 수도 있어요. 그러면 손가락이 이의 반대쪽 면을 밀어서, 이번에는 막대를 올릴 때 톱니바퀴가 반시계 방향으로 돌아요.",
    steps=[
        f"꼬치를 표대로 잘라요(45 mm 2개, 35 mm 2개, 30 mm 1개). {AX_H} 과 {STOP_H} 구멍에 45 mm 꼬치를 앞에서 꽂아 뒤로 2 mm 나오게 해요.",
        "디스크를 뒷면(용수철 팔이 살짝 들어간 면)이 책상에 닿게 눕혀요. 창 두 개 사이 구멍에 30 mm 꼬치를, 바깥쪽 구멍에 35 mm 꼬치를 꽂고 책상에 닿을 때까지 밀어요. "
        f"디스크를 세워 가운데 구멍을 {AX_H} 꼬치에, 긴 홈을 {STOP_H} 꼬치에 끼워 뒤판까지 밀어요. 디스크가 긴 홈 끝까지 흔들리는지 봐요.",
        f"{AX_H} 꼬치에 고리 하나를 끼워 디스크까지 밀었다가 종이 한두 장 두께만큼 띄워요. 이 고리가 톱니바퀴를 디스크에서 떼어 받쳐요.",
        f"톱니바퀴를 컵이 앞으로 오게 {AX_H} 꼬치에 끼워 고리까지 밀어요.",
        "걸쇠를 뒤쪽 돌기가 뒤판 쪽으로 가게 들고 30 mm 꼬치에 끼워요. 돌기를 오른쪽 창에 넣으며 밀어요. 그러면 돌기 끝이 창 속 혹을 밀어내며 들어가요. 손가락이 이 사이에 들어가게 톱니바퀴를 살짝 돌려 맞춰요.",
        "막대 위 끝을 책상에 눕히고 위 구멍에 남은 35 mm 꼬치(손잡이)를 책상에 닿을 때까지 밀어요. 막대를 손잡이가 위로 가게 들어요. 아래 눈(막대 끝의 둥근 고리 부분)의 관을 막대 못 꼬치에 끼워 디스크까지 밀어요.",
        "걸쇠 못 꼬치와 막대 못 꼬치 끝에 고리를 1개씩 끼워요. 고리와 부품 사이에는 종이 한두 장 두께의 틈을 남겨요.",
        f"브레이크 덮개를 팔이 뒤로 가게 들어요. 가운데 구멍을 {AX_H} 꼬치에, 덮개에서 뻗은 막대 끝 구멍을 {STOP_H} 꼬치에 맞춰 밀어요. 팔 끝의 혹이 컵 안쪽 비탈을 타고 저절로 안쪽으로 모이며 들어가요. 꼬치 끝이 덮개 앞으로 2 mm 쯤 나오면 멈춰요.",
        f"손잡이를 잡고 막대를 끝까지 내렸다 올려요. 한 번 오갈 때마다 톱니바퀴가 시계 방향으로 이 {STEP_N}개씩 가요. 걸쇠를 빼서 왼쪽 창에 꽂으면 톱니바퀴가 반시계 방향으로 돌아요.",
    ],
    ask=[f"막대를 끝까지 한 번 내렸다 올리면 톱니바퀴는 이 몇 개만큼 갈까요? 톱니바퀴가 한 바퀴(이 {N_T}개) 돌려면 몇 번 오가야 할까요?",
         "디스크가 흔들리는 각과 톱니바퀴가 가는 각을 비교해 보세요. 왜 같지 않을까요? 막대를 내리기 시작할 때 톱니바퀴가 언제부터 움직이는지 지켜봐요.",
         "브레이크 덮개를 빼고 막대를 빠르게 오가 보세요. 막대를 올릴 때 톱니바퀴가 어떻게 되나요? 왜 그럴까요?"],
    simplify=[],
    note="뽑는 자세는 이래요. 디스크·걸쇠·막대·브레이크 덮개는 앞면을 바닥에 놓아요. 톱니바퀴는 뒷면을 바닥에 놓아요. 모두 서포트 없이 뽑혀요. 채움(속을 채우는 비율) 20퍼센트 이상, 벽 3겹(바깥 테두리를 세 번 찍는 두께)으로 해요. "
         "디스크와 브레이크 덮개의 휘는 팔은 가늘어서 잘 휘어야 해요. 꼬치 굵기가 가게마다 달라서, 먼저 시험 조각으로 구멍을 골라요. "
         "걸쇠가 이 사이로 잘 돌아오지 않으면 걸쇠 구멍 안쪽을 사포로 다듬어요. 톱니바퀴가 너무 뻑뻑하면 컵 안쪽을 사포로 살짝 다듬어요.",
)
GUIDE["simplify"] = [
    f"원본 그대로: 톱니바퀴 이 {N_T}개와 이 모양, 디스크 반지름 {R_DISK:g} mm, 막대 길이 {ROD_L:g} mm, 한 번 오갈 때 이 {STEP_N}개.",
    f"원본의 흔들림은 {M_SWING:g}도(이 {STEP_N}개 + 헛걸음 {M_SWING - STEP_N * PITCH:.1f}도)예요. 꼬치와 구멍 사이 틈이 모두 나쁜 쪽으로 쌓이면 걸쇠 끝이 2도 넘게 덜 가서, "
    f"긴 홈을 {SWING - M_SWING:g}도 길게 해 {SWING:g}도(헛걸음 {IDLE:.1f}도)로 했어요. 톱니바퀴가 가는 각은 그대로 이 {STEP_N}개예요.",
    "원본의 걸쇠는 무엇이 이 사이로 돌려보내는지 정해져 있지 않아요. 무게나 운에 맡기지 않게, 디스크 판에 깎은 휘는 팔(용수철)이 걸쇠 뒤 돌기를 눌러요. "
    "팔은 걸쇠 못 양쪽에 하나씩(거울 모양) 있어서 걸쇠를 어느 쪽 창에 꽂아도 돼요. 팔은 뒷면을 0.8 mm 깎아 뒤판에 닿지 않아요(디스크를 뒤판 쪽으로 눌러도 팔이 끌리지 않음).",
    f"걸쇠는 원본처럼 두 손가락이 거울 모양이라 돌려 꽂으면 방향이 바뀌어요. 출력하기 좋게 굵게 했고(팔 폭 {ARM_W:g} mm, 손가락 끝 폭 {W_T:g} mm, 등 기울기 {BETA:g}도), "
    f"걸쇠 못 자리를 축에서 {M_CLICK_R:.2f} mm 떨어진 곳에서 {R_P:g} mm 떨어진 곳으로 옮겨, 걸쇠 허브(걸쇠 가운데의 두툼한 부분, 살 두께 2 mm 를 지키는 반지름 {HUB_R:g} mm)가 이끝(이의 맨 끝)에 닿지 않게 했어요.",
    "원본은 톱니바퀴 축에 달린 나사(이송 나사)의 마찰이 톱니바퀴를 붙잡아요. 출력판에는 나사가 없어서 브레이크 덮개의 휘는 팔 두 개가 컵 안쪽을 눌러요(양쪽 방향 다 붙잡아서 걸쇠를 뒤집어도 돼요). "
    "브레이크가 없으면 막대를 올릴 때 톱니바퀴가 걸쇠에 끌려 거꾸로 돌아요(흉내로 확인).",
    f"모델(책의 기계를 본뜬 3D 설계)의 미끄럼 블록과 세로 안내틀 대신, 디스크 긴 홈에 꽂힌 멈춤 꼬치({STOP_H})가 흔들림 끝을 정하고, 막대 위 끝은 손잡이 꼬치를 손으로 잡고 오르내려요.",
    f"축을 모델 자리({M_AX[0]:g}, {M_AX[1]:g})에서 구멍 {AX_H}({AX[0]:g}, {AX[1]:g})로 옮겼어요. 막대 못은 축에서 {PIN_R:g} mm 떨어진 곳에서 {PIN_R2:g} mm 떨어진 곳으로 옮겨 막대 눈(살 두께 2 mm)이 이끝에서 떨어지게 했어요.",
    f"디스크 앞 가운데 돋을 대신 {AX_H} 꼬치의 고리가 톱니바퀴를 디스크에서 떼어 받쳐요. 그래서 디스크 앞면이 평평해 앞면을 바닥에 놓고 뽑을 수 있고, 뒷면의 용수철 팔을 깎아 띄울 수 있어요.",
]


# ═════════════════ 그림 ═════════════════
PHI_DRAW, U_DRAW = -12.0, 2.0


def _w(g, phi):
    return trg(rotg(g, phi), *AX)


def _plan_disk(phi, psi=0.0, side="A"):
    d = spr_d(psi)
    g = disk_plan(d, 0.0) if side == "A" else disk_plan(0.0, d)
    return _w(g, phi)


def _plan_click(phi, psi, side="A"):
    return _w(click_pose(psi, side), phi)


def _plan_cog(c):
    return _w(cog_plan(), c)


def _plan_brake():
    g = unary_union([brk_arm_plan(0, BRK_PRE), brk_arm_plan(1, BRK_PRE), brk_fixed_plan(), brk_cap_plan()])
    g = g.difference(K.fit_hole()).difference(K.fit_hole(*STOP_L))
    return trg(g, *AX)


def _plan_cup():
    return trg(annulus(CUP_RI, CUP_RO), *AX)


def draw():
    C_ = K.D.C
    phi, u = PHI_DRAW, U_DRAW
    psi = lift_h(u)
    c = cog_angle(phi, u)
    f = K.Fig(1300, 940)
    f.at(700, 850, 4.4)
    f.text(20, 28, f"{NO:03d} 디스크 휠과 클릭 조립 — 뒤판 정면도(구멍 이름 = 꽂는 자리)", "h", "start", px=True)
    f.board(cols=("B", "O"), rows=(1, 15))
    f.printed(_plan_disk(phi, psi), 0.8)
    f.printed(_plan_cog(c), 0.95, hatch="hp2")
    f.printed(_plan_cup(), 0.9)
    f.printed(_plan_click(phi, psi), 1.0)
    f.path(_plan_click(phi, 0.0, "B"), "none", C_["part_s"], 1.0, 1.0, "4 3")
    f.path(rod_plan_w(0.0), "none", C_["part_s"], 1.0, 1.0, "5 3")
    f.printed(rod_plan_w(phi), 0.9)
    f.printed(_plan_brake(), 0.85, hatch="hp2")
    f.skewer_end(*AX, name="")
    f.skewer_end(*STOP, name=STOP_H, dy=-9)
    f.skewer_end(*pol(R_P, A_P + phi, AX), name="")
    f.skewer_end(*pol(PIN_R2, PIN_A + phi, AX), name="")
    f.skewer_end(*handle_xy(phi), name="")
    f.text(AX[0] - 4, AX[1] - 10, AX_H, "hn", "end")
    hx = handle_xy(phi)
    f.line(hx[0] + 12, hx[1] + 8, hx[0] + 12, hx[1] - 12, "arr", True, True)
    f.text(hx[0] + 15, hx[1] - 1, "막대를 내렸다 올려요", "s", "start")
    f.arc_arrow(AX[0], AX[1], 36, 200, 168)
    kp = pol(R_P, A_P + phi, AX)
    pgA = _w(Point(*peg_at(psi)), phi)
    f.label(kp[0] - 3, kp[1] + 4, -108, 128, "걸쇠(점선 = 뒤집어 꽂은 자리)", "end")
    f.label(pgA.x, pgA.y, -108, 140, "걸쇠 뒤 돌기와 용수철 혹(창 속)", "end")
    f.label(AX[0] - 30, AX[1] - 8, -108, 92, "톱니바퀴(이 26개)", "end")
    f.label(AX[0] - 48, AX[1] - 18, -108, 60, "디스크(흔들 원판)", "end")
    f.label(STOP[0] + 6, STOP[1] + 6, -108, 30, "긴 홈 끝이 G3 꼬치에 닿아 멈춤", "end")
    f.label(AX[0] + 12, AX[1] - 14, 64, 40, "브레이크 덮개(휘는 팔이 컵 안쪽을 누름)", "start")
    f.label(hx[0] - 3, hx[1] - 20, 64, 110, "막대(점선 = 맨 위)", "start")
    K.notes(f, 868, [
        f"● 막대를 내리면 디스크가 시계 방향으로 {SWING:g}° 흔들리고 걸쇠가 톱니바퀴를 이 {STEP_N}개({STEP_N * PITCH:.1f}°) 밀어요. 올리면 걸쇠가 이 {STEP_N}개를 타 넘어요(톱니바퀴는 가만히).",
        f"● 남는 {IDLE:.1f}° 는 헛걸음(걸쇠가 이에 닿기까지 디스크만 감)이에요. 브레이크 덮개가 컵을 눌러 톱니바퀴가 거꾸로 끌려가지 않아요.",
        "● 주황 = 출력 부품, 파란 글자 = 꼬치를 꽂는 구멍. 걸쇠를 빼서 점선 자리(왼쪽 창)에 꽂으면 반대로 돌아요.",
    ])
    a1 = f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 디스크 휠과 클릭 조립 그림")

    g = K.Fig(1200, 900)
    g.text(20, 28, f"{NO:03d} 부품 — 출력 5가지(5개) + 꼬치 자르기 표", "h", "start", px=True)
    g.at(250, 330, 2.6)
    g.printed(disk_plan(0.0, 0.0), 1.0)
    g.text(0, -R_DISK - 12, f"디스크 1개(지름 {2 * R_DISK:g}, 두께 {Z_D[1] - Z_D[0]:g})", "s")
    g.text(0, R_DISK + 4, "창 둘 = 걸쇠 돌기 자리, 옆 가는 팔 = 용수철", "s")
    g.at(590, 330, 3.2)
    g.printed(cog_plan(), 1.0, hatch="hp2")
    g.path(annulus(CUP_RI, CUP_RO), "none", C_["part_s"], 1.0, 1.0, "3 2")
    g.text(0, -R_TIP - 9, f"톱니바퀴 1개(이 {N_T}개, 점선 = 앞 컵)", "s")
    g.at(830, 300, 4.0)
    g.printed(trg(click_plan(), -P_A[0], -P_A[1]), 1.0)
    pg = peg_at(0.0)
    g.path(circ(PEG_R, (pg[0] - P_A[0], pg[1] - P_A[1])), "none", C_["part_s"], 1.0, 1.0, "3 2")
    g.text(8, -12, "걸쇠 1개(점선 = 뒤 돌기)", "s")
    g.at(1060, 380, 2.6)
    g.printed(rod_plan_local(), 1.0)
    g.text(0, -10, "막대 1개", "s")
    g.at(830, 560, 3.0)
    g.printed(unary_union([brk_arm_plan(0), brk_arm_plan(1), brk_fixed_plan(), brk_cap_plan()]).difference(K.fit_hole()).difference(K.fit_hole(*STOP_L)), 1.0, hatch="hp2")
    g.text(0, 30, "브레이크 덮개 1개(휘는 팔 둘)", "s")
    y0 = 720
    g.text(20, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 길이 mm)", "t", "start", px=True)
    rows = [f"{s['len']} mm {s['count']}개 — {s['use']}" + (f"  ({', '.join(s['at'])})" if s["at"] else "") for s in SKEWERS]
    K.notes(g, y0 + 22, rows)
    K.notes(g, y0 + 22 + 18 * len(rows) + 6, [f"멈춤 고리: 얇은 것(2 mm) {RINGS[2]}개 (공용 부품 000-ring2). 사서 쓸 것은 꼬치뿐이에요."])
    a2 = g.save(f"{NO:03d}-parts.svg", f"{NO:03d} 디스크 휠과 클릭 부품 그림")
    return [a1, a2, draw_steps()]


def draw_steps():
    phi = PHI_ASM
    c = cog_angle(phi, U_ASM)
    base = [("뒤판", K.BOARD_T, "board")]
    dk = _plan_disk(phi)
    cg = unary_union([_plan_cog(c), _plan_cup()])
    ck = _plan_click(phi, 0.0)
    rd = rod_plan_w(phi)
    br = _plan_brake()
    rg = circ(K.RING_OD / 2, AX).difference(circ(K.RING_D / 2, AX))
    sk2 = [AX_H, STOP_H]
    st = GUIDE["steps"]
    steps = [
        dict(cap=st[0], sk=sk2),
        dict(cap=st[1], new=[dk], sk_old=sk2, stack=base + [("디스크", Z_D[1], "new")], stack_title=f"{AX_H} 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap=st[2], new=[rg], old=[dk], sk_old=sk2,
             stack=base + [("디스크", Z_D[1], "old"), ("", Z_SP[0] - Z_D[1], "gap"), ("고리", Z_SP[1] - Z_SP[0], "ring")], stack_title=f"{AX_H} 꼬치 옆모습"),
        dict(cap=st[3], new=[cg], old=[dk, rg], sk_old=sk2,
             stack=base + [("디스크", Z_D[1], "old"), ("", Z_SP[0] - Z_D[1], "gap"), ("고리", Z_SP[1] - Z_SP[0], "ring"), ("", Z_C[0] - Z_SP[1], "gap"),
                           ("톱니바퀴", Z_CH[1] - Z_C[0], "new")], stack_title=f"{AX_H} 꼬치 옆모습"),
        dict(cap=st[4], new=[ck], old=[dk, cg], sk_old=sk2),
        dict(cap=st[5], new=[rd], old=[dk, cg, ck], sk_old=sk2),
        dict(cap=st[6], old=[dk, cg, ck, rd], sk_old=sk2,
             stack=[("디스크", Z_D[1], "old"), ("", Z_KB[0] - Z_D[1], "gap"), ("걸쇠", Z_K[1] - Z_KB[0], "old"), ("", Z_KR[0] - Z_K[1], "gap"), ("고리", 2, "ring")],
             stack_title="걸쇠 꼬치 옆모습(왼쪽이 디스크)"),
        dict(cap=st[7], new=[br], old=[dk, cg, ck, rd], sk_old=sk2),
        dict(cap=st[8], old=[dk, cg, ck, rd, br], sk_old=sk2,
             arrows=[(handle_xy(phi)[0] + 12, handle_xy(phi)[1] + 10, handle_xy(phi)[0] + 12, handle_xy(phi)[1] - 12)],
             spin=[(AX[0], AX[1], 30, 200, 160)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 디스크 휠과 클릭 — 만드는 순서", steps,
                        cols=("B", "O"), rows=(1, 15), per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


# ═════════════════ 검사 ═════════════════
def _hole_r(m, z, xy):
    sec = K.D.man_slice(m, z)
    return Point(*xy).distance(sec.boundary) if sec.contains(Point(*xy)) is False else 0.0


SP_TOL = 0.2                               # 학생이 J6 고리를 놓는 자리의 어긋남(종이 두께 틈을 넘는 몫)


def disk_play():
    """디스크 앞뒤 놀음: 뒤판과 J6 고리 사이"""
    return Z_SP[0] - Z_D[1] + SP_TOL


def tilts():
    """꼬치 위에서 기우는 각(라디안). 디스크는 뒷면이 뒤판에, 앞 가운데가 J6 고리에 막혀 구멍 틈보다 덜 기울어요"""
    cl = K.TURN_D - K.SKEWER_D
    disk = min(cl / (Z_D[1] - Z_D[0]), disk_play() / (R_DISK - K.RING_OD / 2))
    return dict(disk=disk, cog=cl / (Z_CH[1] - Z_CH[0]), click=cl / (Z_K[1] - Z_KB[0]), rod=cl / (Z_R[1] - Z_RT[0]))


def cog_play_back():
    """톱니바퀴가 뒤(디스크 쪽)로 밀릴 수 있는 길이: J6 고리까지 + 고리 자리 어긋남"""
    return (Z_C[0] - Z_SP[1]) + SP_TOL


def cog_play_front():
    """톱니바퀴가 앞(덮개 쪽)으로 밀릴 수 있는 길이: 덮개 뒤 돋을까지"""
    return Z_BB[0] - Z_CH[1]


def cog_axial_play():
    return cog_play_back() + cog_play_front()


def z_overlap():
    """걸쇠와 이가 앞뒤로 겹치는 가장 짧은 길이: 두 부품의 앞뒤 놀음과 기울기(이끝·손가락 끝 자리)를 모두 한쪽으로 몰았을 때"""
    tl = tilts()
    ax_sl = cog_axial_play()
    shift = (Z_KR[0] - Z_K[1]) + (Z_KB[0] - Z_D[1]) + ax_sl + (tl["cog"] + tl["disk"]) * R_TIP + tl["click"] * 21.0
    margin = min(Z_C[0] - Z_K[0], Z_K[1] - Z_C[1])
    return (Z_C[1] - Z_C[0]) - max(0.0, shift - margin)


def check():
    rows = []
    srows = sim_stats()
    # 1 자리
    names = [K.name_of(*K.hole(h)) for h in (AX_H, STOP_H)]
    rows.append(K.row("꼬치 자리가 모두 뒤판 구멍 위", all(names),
                      f"축 {AX_H}(모델 축 ({M_AX[0]:g}, {M_AX[1]:g}) 에서 {math.hypot(AX[0] - M_AX[0], AX[1] - M_AX[1]):.1f} mm), 멈춤 꼬치 {STOP_H}(축에서 {R_STOP:.1f} mm)"))
    # 2 원본 요지
    full = [x for r in srows if r["kind"] in ("slow", "fast") for x in r["teeth"][1:]]
    ok2 = N_T == 26 and 0.0 <= SWING - M_SWING <= 1.0 and full and all(abs(x - STEP_N) < 0.02 for x in full) and 0 < IDLE < PITCH / 2
    rows.append(K.row(f"원본 요지: 톱니바퀴 이 {N_T}개, 디스크가 {M_SWING:g}° 쯤({SWING:g}°, 꼬치 틈 몫 {SWING - M_SWING:g}° 더함) 흔들려 한 번 오갈 때 이 {STEP_N}개, 걸쇠를 돌려 꽂으면 방향이 바뀜", ok2,
                      f"흉내에서 끝까지 오간 {len(full)}번의 톱니바퀴 이동이 이 {min(full):.3f}~{max(full):.3f}개(첫 번은 처음 자리에 따라 달라 뺌). "
                      f"한 칸 {PITCH:.2f}° × {STEP_N} = {STEP_N * PITCH:.2f}°, 헛걸음 {IDLE:.2f}°. 걸쇠 자세 B 는 자세 A 를 걸쇠 못 선({A_P:g}°)에 거울로 비춘 것(톱니바퀴 이 모양도 거울 대칭)이라 흉내도 거울로 풂"))
    # 3 걸쇠와 이(실제 윤곽)
    tb = lift_table()
    g_e, free = gam_engage()
    arm0, _ = push_arm(0.0)
    psi_e = max(r["psi_e"] for r in srows)
    arm_e = push_arm(max(psi_e, 0.5))
    lk = lock_mu()
    seat = peg_seat()
    ok3 = abs(seat) <= 0.3 and all(x is not None for x in tb) and max(tb) < LIFT_MAX_WIN - 3 and free >= 0.5 and arm0 < -0.5 and catch_depth(0.0) >= 2.0 and lk >= 1.4 * max(MUS) \
        and arm_e is not None and arm_e[0] < 0
    rows.append(K.row(f"걸쇠와 이(실제 윤곽): 이 사이에서 놀 틈이 있고, 밀 때 이가 걸쇠를 이 사이로 더 들이밀며(스스로 앉음), 이 등을 타 넘을 때 끼지 않음(잠기기 시작하는 마찰 계수 {1.4 * max(MUS):g} 이상)", ok3,
                      f"걸쇠가 겹치지 않는 가장 낮은 들림을 피치마다 {LIFT_N} 자리에서 잼: 가장 높이 {max(tb):.2f}°(돌기 창 한도 {LIFT_MAX_WIN:g}°). 이 사이 놀 틈 {free:.2f}°. "
                      f"밀 때 누르는 힘이 걸쇠 못을 지나는 팔 {arm0:.2f} mm(음수 = 앉는 쪽, 흉내에서 걸릴 때 가장 높은 들림 {psi_e:.2f}° 에서 {arm_e[0] if arm_e else 0:.2f} mm). "
                      f"물림 깊이 {catch_depth(0.0):.2f} mm. 타 넘을 때 잠기기 시작하는 마찰 계수 {lk:.2f}. "
                      f"용수철이 걸쇠를 더 깊이 밀어도 돌기가 창 끝에 닿아 들림 {seat:+.2f}° 에서 멈춤(흉내·겹침 검사가 쓰는 앉은 자세 0° 와 같음)"))
    # 4 용수철
    s0, s1 = spr_stress(0.0), spr_stress(max(tb))
    t0, t1 = spr_torque(0.0), spr_torque(max(tb))
    ms = masses()
    tg = ms["m_k"] * G_ACC * ms["r_k"]
    s_top = spr_stress(LIFT_MAX_WIN)
    ok4 = s_top < FLEX_MAX and s0 < REST_MAX and SPR_T >= 1.2 and t0 > 4 * tg
    rows.append(K.row(f"디스크 용수철: 무게·운에 맡기지 않고 걸쇠를 이 사이로 돌려보냄, 늘 휜 채 쉬는 응력 {REST_MAX:.2f} 아래, 돌기 창 끝까지 들려도 {FLEX_MAX:.1f} 아래, 팔 두께 1.2 이상", ok4,
                      f"곡선 외팔보(길이 {math.radians(SPR_SPAN) * spr_geom()['r_c']:.0f} mm, 두께 {SPR_T:g}, 높이 {Z_ARM[1] - Z_ARM[0]:g}) 를 잘게 나눠 처짐을 셈: 혹 1 mm 에 {1 / spr_geom()['C']:.2f} N. "
                      f"쉬는 자세 휨 {spr_d(0.0):.2f} mm, 응력 {s0:.1f}, 앉히는 비틀림 {t0:.2f} N·mm; 가장 높이 들림 휨 {spr_d(max(tb)):.2f} mm, 응력 {s1:.1f}, 비틀림 {t1:.2f}; 돌기 창 끝({LIFT_MAX_WIN:g}°) {s_top:.1f}. "
                      f"걸쇠 무게({ms['m_k']:.1f} g)가 가장 나쁘게 드는 비틀림 {tg:.2f} 의 {t0 / tg:.0f}배. 굽힘 변형률 쉼 {s0 / E_PLA * 100:.2f}%, 가장 {s1 / E_PLA * 100:.2f}%"))
    # 5 시간 흉내
    skip = sum(r["skip"] for r in srows)
    back = max(r["back"] for r in srows)
    depth = min(r["depth"] for r in srows)
    nob = sim_nobrake()
    ok5 = skip == 0 and back <= 0.1 and depth >= 1.5 and min(r["back"] for r in nob) > 5.0
    rows.append(K.row("시간 흉내(빠르기·마찰·처음 자리·걸쇠 두 자세): 이 건너뜀 0, 톱니바퀴가 거꾸로 0.1° 넘게 안 감, 걸릴 때 물림 1.5 mm 이상", ok5,
                      f"손이 정한 디스크 각 → 걸쇠(실제 윤곽 들림 표, 용수철, 무게, 관성 {ms['I_k'] * 1e9:.0f} g·mm²) → 톱니바퀴(입체에서 잰 관성 {ms['J'] * 1e9:.0f} g·mm², 브레이크)을 "
                      f"0.05~0.1 밀리초 걸음으로 풀었어요. 걸쇠가 이 등을 타기 시작할 때 걸쇠를 갑자기 들어 올리는 충격도 넣었어요. {len(srows)}번(" + ", ".join(nm for _, nm in SIM_CASES)
                      + f" × 마찰 0.3·0.5 × 처음 자리 4): 건너뜀 {skip}, 거꾸로 가장 크게 {back:.3f}°, 가장 얕은 물림 {depth:.2f} mm. "
                      f"브레이크를 빼면 막대를 올릴 때 톱니바퀴가 {min(r['back'] for r in nob):.1f}° 거꾸로 끌려가요(그래서 브레이크를 둠)"))
    # 6 브레이크
    sd = static_drag()
    lo_d, hi_d = brake_play()
    Tb_bad = brake_torque(0.3, BRK_PRE - BRK_TOL)
    combos = {(mb, mp): brake_torque(mb, BRK_PRE - BRK_TOL) / sd[mp] for mb in MUS for mp in MUS}
    bad = sim_bad_pair()
    back_bad = max(r["back"] for r in bad)
    skip_bad = sum(r["skip"] for r in bad)
    sig_rest = brk_stress(BRK_PRE + max(hi_d - BRK_PRE, BRK_TOL))      # 늘 눌린 채 쉬는 자세(쏠림·출력 오차 중 큰 쪽만큼 더 눌림)
    sig_peak = brk_stress(hi_d + BRK_TOL)                              # 쏠림과 출력 오차가 겹친 가장 큰 휨(끼울 때 휨 {BRK_PRE} 보다 큼)
    creep = min(combos.values()) / 2.0
    ok6 = min(combos.values()) >= 1.4 and creep >= 1.4 and back_bad <= 0.1 and skip_bad == 0 and sig_rest < REST_MAX and sig_peak < FLEX_MAX \
        and lo_d - BRK_TOL > 0.0 and BRK_T >= 1.2
    rows.append(K.row(f"브레이크: 브레이크·걸쇠 마찰이 나쁜 짝(0.3·0.5)이고 누름이 출력 오차만큼 덜 되어도 끄는 비틀림의 1.4배 넘게 붙잡고, 크리프로 누르는 힘이 절반이 되어도 1.4배, "
                      f"그 짝으로 흉내해도 거꾸로 0.1° 넘게 안 감. 늘 눌린 팔이라 쉬는 응력 {REST_MAX:.2f} 아래, 가장 크게 휠 때 {FLEX_MAX:.1f} 아래", ok6,
                      f"마주 본 혹 둘이 컵 안쪽을 {BRK_PRE:g} mm 씩 눌러요(컵이 꼬치 틈만큼 쏠리면 한쪽 {lo_d:.2f}, 다른 쪽 {hi_d:.2f} mm, 합은 같음, 덜 눌린 쪽도 출력 오차를 빼고 {lo_d - BRK_TOL:.2f} mm 닿음). "
                      f"오차 {BRK_TOL:g} mm 를 빼면 혹 하나 {brk_force(BRK_PRE - BRK_TOL):.2f} N, "
                      f"붙잡는 비틀림(마찰 0.3) {Tb_bad:.1f} N·mm. 끄는 비틀림(실제 윤곽, 용수철 + 무게) 마찰 0.3: {sd[0.3]:.1f}, 0.5: {sd[0.5]:.1f} N·mm. "
                      + ", ".join(f"브레이크 {mb:g}·걸쇠 {mp:g}: {v_:.2f}배" for (mb, mp), v_ in combos.items())
                      + f"; 힘이 절반이면 가장 나쁜 짝 {creep:.2f}배. 나쁜 짝 + 톱니바퀴 채움 60% 로 {len(bad)}번 흉내: 거꾸로 {back_bad:.3f}°, 건너뜀 {skip_bad}. "
                        f"팔(두께 {BRK_T:g}, 길이 {math.radians(BRK_SPAN) * BRK_RC:.0f}) 쉬는 응력 {sig_rest:.1f}, 가장 크게 휠 때 {sig_peak:.1f}"))
    # 7 겹침
    bad7, worst, n, ns = overlaps()
    rows.append(K.row(f"입체로 움직여 겹침 0({ns} 자세: 디스크 다섯 각 × 톱니바퀴 자리, 걸쇠 두 자세, 걸쇠·용수철은 실제 들림·휨)", not bad7,
                      "; ".join(bad7[:5]) if bad7 else f"{n}쌍 재어 겹친 부피 최대 {worst:.4f} 세제곱 mm(디스크·걸쇠·톱니바퀴·막대·꼬치·고리·브레이크 덮개·뒤판·바닥판)"))
    # 7-2 용수철 팔·걸쇠와 뒤판
    bd = board_solid()
    g_arm, g_peg = 9.0, 9.0
    for phi_, u_, side_ in sample_states():
        psi_ = lift_h(u_) if u_ > 1e-9 else 0.0
        g_arm = min(g_arm, disk_arms_solid(phi_, spr_d(psi_) + 0.02, side_).min_gap(bd, 5.0))
        g_peg = min(g_peg, click_solid(phi_, psi_, side_).min_gap(bd, 5.0))
    rows.append(K.row("디스크를 뒤판 쪽으로 눌러도 용수철 팔·걸쇠 돌기가 뒤판에 닿지 않음(실제 입체로 틈을 잼, 디스크 뒷면만 뒤판에 닿아 미끄러짐)",
                      g_arm >= Z_ARM[0] - 0.05 and g_peg >= 0.5,
                      f"{len(sample_states())} 자세에서 용수철 팔과 뒤판 사이 가장 좁은 틈 {g_arm:.2f} mm(팔 뒷면을 {Z_ARM[0]:g} mm 깎음), 걸쇠 돌기 끝과 뒤판 {g_peg:.2f} mm"))
    # 8 조립
    ap = assembly_paths()
    s1_, s2_, mx1, mx2 = cam_slope()
    ok8 = all(v_ <= 0.01 for _, v_ in ap) and s1_ <= 1.3 and s2_ <= 1.3 and mx1 <= SPR_PRE + 0.05 and mx2 <= BRK_PRE + 0.05
    rows.append(K.row("조립 순서대로 앞에서 밀어 넣을 때 막히지 않음(입체 경로). 용수철 혹·브레이크 혹은 비탈을 타고 저절로 비킴", ok8,
                      "; ".join(f"{nm} {v_:.3f}" for nm, v_ in ap)
                      + f". 걸쇠 돌기 끝 비탈({PEG_CH:g} mm)과 혹 앞 비탈({SPR_CH:g} mm)로 혹이 가장 크게 {mx1:.2f} mm 비킴(1 mm 밀 때 {s1_:.2f} mm), "
                        f"컵 비탈({CUP_CH:g} mm)과 혹 뒤 비탈({BRK_PCH:g} mm)로 브레이크 혹이 {mx2:.2f} mm 오므라듦(1 mm 에 {s2_:.2f} mm)"))
    # 9 손잡이
    gap = 14.0
    tip = SK_HAN[2]
    for phi in np.linspace(-SWING, 0.0, 5):
        phi = float(phi)
        hx, hy = handle_xy(phi)
        finger = mf.Manifold.cylinder(FINGER_LEN, FINGER_D / 2, FINGER_D / 2, 48).translate((hx, hy, tip - FINGER_LEN))
        others = [m for _, m in statics()] + [m for nm, m in movers(phi, 3.0) if nm not in ("손잡이 꼬치", "막대")]
        for o in others:
            if _bb_hit(finger, o, 14.0):
                gap = min(gap, finger.min_gap(o, 14.0))
    hand_F = max(brake_torque(mu) for mu in MUS) / min(abs(cross((rod_pose(p)[0][0] - AX[0], rod_pose(p)[0][1] - AX[1]), unit((rod_pose(p)[1][0] - rod_pose(p)[0][0], rod_pose(p)[1][1] - rod_pose(p)[0][1])))) for p in np.linspace(-SWING, 0, 7))
    ok9 = tip <= 60 and gap >= 12 and Z_R[1] - Z_R[0] >= 8 and hand_F < 10
    rows.append(K.row("손잡이: 꼬치가 막대에 8 mm 넘게 물림, 끝이 뒤판 앞 60 mm 이내, 손가락(지름 16 mm 원기둥이 꼬치 끝 15 mm 를 감쌈)이 다른 부품과 12 mm 넘게 떨어짐, 미는 힘 10 N 아래", ok9,
                      f"손잡이 꼬치 {SK_HAN[1]:g}~{tip:g}(막대에 {Z_R[1] - Z_R[0]:g} mm 물림), 디스크 다섯 각에서 손가락과 가장 가까운 것 {gap:.1f} mm{'(14 mm 안에 아무것도 없음)' if gap >= 14 else ''}. "
                      f"막대 위 끝이 {rod_pose(-SWING)[1][1]:.0f}~{rod_pose(0.0)[1][1]:.0f} 높이를 오르내림. 톱니바퀴를 미는 데 드는 힘(브레이크 마찰 0.5) 약 {hand_F:.1f} N"))
    # 10 앞뒤 쌓기·기울기
    tl = tilts()
    ax_sl = cog_axial_play()
    needs = {"톱니바퀴-디스크": 1.1 * ((tl["disk"] + tl["cog"]) * R_TIP + cog_play_back() + disk_play()),
             "톱니바퀴-브레이크 팔": 1.1 * (tl["cog"] * (CUP_RI + BRK_PRE) + cog_play_front()),
             "걸쇠-디스크 앞면": 1.1 * (tl["click"] * 23.0)}
    gaps = {"톱니바퀴-디스크": Z_C[0] - Z_D[1], "톱니바퀴-브레이크 팔": Z_BA[0] - Z_C[1], "걸쇠-디스크 앞면": Z_K[0] - Z_D[1]}
    olap = z_overlap()
    ok10 = all(gaps[k_] >= needs[k_] for k_ in needs) and olap >= 3.0 and SK_KP[2] - Z_KR[1] >= RING_OUT and SK_RP[2] - Z_RR[1] >= RING_OUT and SK_AX[2] - Z_SP[1] > 0 \
        and Z_RT[0] > Z_D[1] and Z_KB[0] > Z_D[1] and SK_AX[2] - Z_BC[1] >= 1.5 and SK_STOP[2] - Z_BC[1] >= 1.5
    rows.append(K.row(f"앞뒤(z) 쌓기: 꼬치 위 부품이 구멍 틈만큼 기울고 앞뒤로 밀려도 도는 부품끼리 닿지 않음(받침 길이 10 mm 안팎), 걸쇠와 이가 3 mm 넘게 겹침, 꼬치가 고리 앞으로 {RING_OUT:g} mm 넘게 나옴", ok10,
                      ", ".join(f"{k_} {gaps[k_]:.2f}(필요 {needs[k_]:.2f})" for k_ in needs)
                      + f". 기울기(구멍 틈 {K.TURN_D - K.SKEWER_D:.2f} ÷ 받침 길이) 디스크 {math.degrees(tl['disk']):.1f}°(뒤판과 J6 고리 사이 놀음 {disk_play():.1f} mm 로 막힘), 톱니바퀴 {math.degrees(tl['cog']):.1f}°({Z_CH[1] - Z_CH[0]:g}), "
                        f"걸쇠 {math.degrees(tl['click']):.1f}°({Z_K[1] - Z_KB[0]:g}), 막대 {math.degrees(tl['rod']):.1f}°({Z_R[1] - Z_RT[0]:g}); 톱니바퀴 앞뒤 놀음 뒤로 {cog_play_back():.1f}·앞으로 {cog_play_front():.1f}, 디스크 {disk_play():.1f}. "
                        f"걸쇠와 이가 가장 나쁠 때 겹치는 길이 {olap:.1f} mm. 디스크는 뒷면이 뒤판에, 톱니바퀴 관은 J6 고리에, 걸쇠·막대는 뒤 돋을·관 끝이 디스크 앞면에 닿아 받쳐요. "
                        f"꼬치가 고리 앞으로 걸쇠 못 {SK_KP[2] - Z_KR[1]:.1f}, 막대 못 {SK_RP[2] - Z_RR[1]:.1f}, 덮개 앞으로 {SK_AX[2] - Z_BC[1]:.1f} mm"))
    # 11 꼬치 길이
    ok11 = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and all(abs((z1 - z0) - Ln) < 1e-9 for Ln, z0, z1 in (SK_AX, SK_STOP, SK_KP, SK_RP, SK_HAN)) \
        and SK_AX[1] < -K.BOARD_T and SK_STOP[1] < -K.BOARD_T and max(SK_AX[2], SK_STOP[2]) <= 40 and SK_KP[1] == Z_D[0] and SK_RP[1] == Z_D[0] and SK_HAN[1] == Z_R[0]
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상, 뒤판 꼬치는 뒤로 나오고 앞으로 40 mm 이내, 디스크·막대에 꽂는 꼬치는 뒷면과 같게(뒤판을 긁지 않음)", ok11,
                      ", ".join(f"{nm} {s_[0]}({s_[1]:g}~{s_[2]:g})" for nm, s_ in (("J6", SK_AX), ("G3", SK_STOP), ("걸쇠 못", SK_KP), ("막대 못", SK_RP), ("손잡이", SK_HAN)))))
    # 12 구멍
    hr = {}
    dl = disk_local(0.0, 0.0)
    hr["디스크 가운데(도는)"] = (_hole_r(dl, 4.0, (0.0, 0.0)), K.TURN_D / 2)
    hr["디스크 걸쇠 못(꼭 낌)"] = (_hole_r(dl, 4.0, P_A), K.FIT_D / 2)
    hr["디스크 막대 못(꼭 낌)"] = (_hole_r(dl, 4.0, PIN_P), K.FIT_D / 2)
    hr["톱니바퀴 관(도는)"] = (_hole_r(cog_local(), 20.0, (0.0, 0.0)), K.TURN_D / 2)
    hr["걸쇠(도는)"] = (_hole_r(click_local(), 14.0, P_A), K.TURN_D / 2)
    hr["막대 눈(도는)"] = (_hole_r(rod_local(), 11.0, (0.0, 0.0)), K.TURN_D / 2)
    hr["손잡이 구멍(꼭 낌)"] = (_hole_r(rod_local(), 20.0, (0.0, ROD_L)), K.FIT_D / 2)
    hr["덮개 가운데(꼭 낌)"] = (_hole_r(brake_local(0.0), 32.0, (0.0, 0.0)), K.FIT_D / 2)
    hr["덮개 막대 끝(꼭 낌)"] = (_hole_r(brake_local(0.0), 28.0, STOP_L), K.FIT_D / 2)
    ok12 = all(abs(a - b) < 0.06 and a > K.SKEWER_D / 2 for a, b in hr.values())
    sl = stop_slot()
    sl_w = 2 * Point(*pol(R_STOP, A_STOP + SWING / 2)).distance(sl.exterior)
    rows.append(K.row("꼬치가 구멍에 들어감(부품을 잘라 잼), 긴 홈 폭 = 꼬치 + 0.6(한쪽 0.3)", ok12 and abs(sl_w - (K.SKEWER_D + 2 * SLOT_C)) < 0.06,
                      ", ".join(f"{k_} 지름 {2 * a:.2f}" for k_, (a, b) in hr.items()) + f", 긴 홈 폭 {sl_w:.2f} — 꼬치 {K.SKEWER_D:g}"))
    # 13 살 두께
    walls = {}
    walls["디스크(구멍·창 사이)"] = K.min_wall(disk_plan_base())
    walls["톱니바퀴 관"] = COG_HUB - K.TURN_D / 2
    walls["톱니바퀴 판(바퀴살 창)"] = K.min_wall(cog_plan())
    walls["컵 테두리(비탈 위 끝)"] = CUP_RO - CUP_RI - CUP_CH
    walls["걸쇠 허브"] = K.min_wall(click_plan())
    walls["걸쇠 뒤 돋을"] = KB_R - K.TURN_D / 2
    walls["막대"] = K.min_wall(rod_plan_local())
    walls["막대 눈 관"] = ROD_EYE - K.TURN_D / 2
    walls["브레이크 덮개"] = K.min_wall(brk_cap_plan().difference(K.fit_hole()).difference(K.fit_hole(*STOP_L)))
    rc = math.hypot(*push_arm(0.0)[1])
    walls["걸쇠 손가락(이에 닿는 높이 위 1 mm)"] = _section_w(click_plan().intersection(sector(0, 60, PHI_F - 10, PHI_F + 25)), rc + 1.0, PHI_F)
    wmin = min(walls.values())
    flex = {"디스크 용수철 팔": SPR_T, "브레이크 팔": BRK_T}
    rows.append(K.row("살 두께 2 mm 이상(부품 평면을 잼), 용수철로 휘는 팔만 1.2 이상", wmin >= K.MIN_WALL - 1e-6 and min(flex.values()) >= 1.2,
                      ", ".join(f"{k_} {v_:.1f}" for k_, v_ in walls.items()) + "; 휘는 팔 " + ", ".join(f"{k_} {v_:g}" for k_, v_ in flex.items())))
    # 14 힘 길
    fp_, T, Ft, arm0_ = force_path()
    lay = {k_: v_ for k_, v_ in fp_.items() if "층 사이" in k_}
    pl_ = {k_: v_ for k_, v_ in fp_.items() if "판 방향" in k_}
    bam = {k_: v_ for k_, v_ in fp_.items() if "대나무" in k_}
    ok14 = all(v_ < LAYER_MAX for v_ in lay.values()) and all(v_ < PLATE_MAX for v_ in pl_.values()) and all(v_ < BAMBOO_MAX for v_ in bam.values())
    rows.append(K.row(f"손 10 N 이 지나가는 길(가장 나쁜 경우: 톱니바퀴를 꽉 잡은 채 막대를 밂, 디스크가 끝에 닿은 채 더 밂, 걸쇠 두 자세): "
                      f"층 사이 {LAYER_MAX:.2f} 아래, 층과 나란한 굽힘 {PLATE_MAX:.1f} 아래, 대나무 꼬치 {BAMBOO_MAX:.1f} 아래(꼬치 4.8 로, 모두 1.1배 여유)", ok14,
                      f"막대 10 N 은 디스크에 비틀림 {T:.0f} N·mm(팔 {hand_lever():.1f} mm), 이 모두가 걸쇠 손가락 하나로 이를 미는 힘 {Ft:.1f} N 이 된다고 봄(걸쇠와 이가 겹치는 가장 짧은 길이 {z_overlap():.1f} mm 로): "
                      + ", ".join(f"{k_} {v_:.1f}" for k_, v_ in fp_.items())))
    # 15 서포트·물샐틈·크기
    rep, ok_ov = [], True
    for p in PARTS:
        tm = K.to_mesh(p["make"]())
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        badf = (nz < -0.72) & (zc > 0.05)
        a = float(ar[badf].sum())
        ok_ov &= a < 1.0
        rep.append(f"{p['file'][4:-4]} {a:.1f}")
    rows.append(K.row("서포트 없이 뽑힘(뽑는 자세에서 바닥이 아닌 곳에 아래를 보는 면이 없음)", ok_ov, "넓이(제곱 mm): " + ", ".join(rep)))
    wt = {p["file"][4:-4]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()), ", ".join(f"{k_} {'예' if v_ else '아니오'}" for k_, v_ in wt.items())))
    sizes = []
    for p in PARTS:
        b = p["make"]().bounding_box()
        sizes.append((p["file"][4:-4], max(b[3] - b[0], b[4] - b[1]), b[2]))
    rows.append(K.row("부품이 256 mm 출력판 안, 바닥 z = 0", all(s_ <= K.BED - 6 and abs(z) < 1e-6 for _, s_, z in sizes), ", ".join(f"{n_} {s_:.0f}" for n_, s_, _ in sizes) + " mm"))
    # 16 무대 안
    top = rod_pose(0.0)[1][1] + ROD_EYE + 0.5
    low = AX[1] - R_DISK - K.BASE_TOP
    side_ = min(AX[0] - R_DISK, STOP[0] - BB_R), max(AX[0] + R_DISK, AX[0] + ROD_X + ROD_EYE + 0.5)
    ok16 = low >= 5 and top <= K.BOARD_Y[1] and side_[0] >= K.BOARD_X[0] and side_[1] <= K.BOARD_X[1]
    rows.append(K.row("무대 안(뒤판 안·바닥판 위)", ok16, f"디스크 아래 끝이 바닥판 위 {low:.0f} mm, 막대 위 끝 높이 {top:.0f}(뒤판 {K.BOARD_Y[1]:g}), 가로 {side_[0]:.0f}~{side_[1]:.0f}"))
    # 17 헛걸음
    idl = [x for r in srows if r["kind"] in ("slow", "fast") for x in r["idle"][1:]]
    im, im_sum = idle_margin()
    ok17 = idl and all(abs(x - IDLE) < 0.3 for x in idl) and IDLE >= SAFE * im_sum and SWING < (STEP_N + 1) * PITCH
    rows.append(K.row("헛걸음: 끝에서 끝까지 오갈 때 막대를 내리기 시작해 걸쇠가 이를 밀기까지 디스크가 가는 각이 늘 같고(흉내), "
                      "꼬치 틈이 모두 나쁜 쪽으로 쌓여도 1.1배 넘게 남아 언제나 정확히 이 2개(1개·3개가 되지 않음)", ok17,
                      f"흉내 {len(idl)}번: {min(idl):.2f}~{max(idl):.2f}°(식 {SWING:g} − {STEP_N} × {PITCH:.2f} = {IDLE:.2f}°). 막대 위 끝으로 약 {math.radians(IDLE) * hand_lever():.1f} mm. "
                      f"틈이 걸쇠 끝을 덜 가게 하는 각 " + ", ".join(f"{k_} {v_:.2f}°" for k_, v_ in im.items()) + f", 합 {im_sum:.2f}° → 헛걸음이 {IDLE / im_sum:.2f}배. "
                      f"이 3개가 되려면 {(STEP_N + 1) * PITCH:.1f}° 흔들려야 함. 학생 글에 헛걸음과 그 까닭(꼬치 틈이 있어도 걸쇠가 다음 이 사이에 떨어짐)을 적음"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    phi = PHI_ASM
    c = cog_angle(phi, U_ASM)
    st = GUIDE["steps"]
    dp = disk_parts(phi)
    return dict(
        turn=0,
        view=dict(az=-24, el=16, zoom=1.0),
        steps=[
            dict(text=st[0], add=[dict(kind="skewer", len=SK_AX[0], at=AX_H, solid=_sk(*AX, SK_AX[1], SK_AX[2])),
                                  dict(kind="skewer", len=SK_STOP[0], at=STOP_H, solid=_sk(*STOP, SK_STOP[1], SK_STOP[2]))]),
            dict(text=st[1], add=[dict(kind="print", file="121-disk.stl", solid=_to_world(disk_local(round(spr_d(0.0) + 0.02, 2), 0.0), phi)),
                                  dict(kind="skewer", len=SK_KP[0], at="걸쇠 못", solid=dp[0][1]),
                                  dict(kind="skewer", len=SK_RP[0], at="막대 못", solid=dp[1][1])]),
            dict(text=st[2], add=[dict(kind="ring", t=2, solid=_ring(*AX, Z_SP[0]))]),
            dict(text=st[3], add=[dict(kind="print", file="121-cog.stl", solid=cog_solid(c))]),
            dict(text=st[4], add=[dict(kind="print", file="121-click.stl", solid=click_solid(phi, 0.0))]),
            dict(text=st[5], add=[dict(kind="print", file="121-rod.stl", solid=rod_solid(phi)),
                                  dict(kind="skewer", len=SK_HAN[0], at="손잡이", solid=handle_skewer(phi))]),
            dict(text=st[6], add=[dict(kind="ring", t=2, solid=dp[2][1]), dict(kind="ring", t=2, solid=dp[3][1])]),
            dict(text=st[7], add=[dict(kind="print", file="121-brake.stl", solid=brake_solid())]),
            dict(text=st[8], add=[]),
        ])
