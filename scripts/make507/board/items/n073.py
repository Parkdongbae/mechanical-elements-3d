# 073 스프링 래칫 간헐 회전 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m073.ts(kit/k071.ts 의 73번 부분), 설계표 docs/mm507-sheets/073.md.
# 구동 원판(손잡이로 시계 방향으로 돌림)에 휘는 판스프링이 붙어 있고, 그 끝에 걸쇠 머리가 달려 있어요.
# 고정 받침에서 뻗어 나온 센 스프링이 원판 앞을 가로질러 와서, 끝이 래칫 바퀴(이 10개)의 이 사이에 얹혀 있어요.
# 원판이 돌다가 걸쇠 머리가 센 스프링 밑으로 들어가면, 센 스프링이 머리를 래칫 이 사이로 눌러 넣어 래칫을 한 이(36°)만큼 끌고 가요.
# 머리가 센 스프링 끝을 지나면 판스프링이 펴지며 머리가 튀어나와 래칫은 서요. 센 스프링 끝은 래칫이 거꾸로 돌지 못하게 막아요.
#   · 구동 원판 + 판스프링(휨 팔) + 걸쇠 머리 + 가운데 관이 한 몸이에요(판스프링은 원판 판에 낸 굽은 틈 속의 얇은 띠).
#   · 래칫 바퀴는 원판의 관 둘레를 헐겁게 돌아요. 손잡이 크랭크는 관 앞끝 육각에 끼워 원판과 함께 돌아요.
#     크랭크 앞쪽은 꼬치가 도는 구멍만 남기고 고깔처럼 좁혀요: 그래야 멈춤 고리(바깥 지름 10)가 육각 구멍(12.3)으로 지나가지 않고 크랭크를 막아요.
#   · 센 스프링은 고정 받침과 한 몸(출력한 휨 팔)이에요. 받침은 뒤판 구멍 둘에 꽂은 꼬치에 끼워 고정해요.
#
# 좌표(mm): x 오른쪽 +, y 위 +, z 앞 +. 이 파일의 입체는 모두 조립 좌표: 뒤판 앞면 z = 0(뒤판은 z −6~0).
# 2D 계산은 바퀴 중심(L8)을 원점으로 한 좌표(각은 도, 반시계 +)에서 해요. 원판은 시계로 θ 만큼 돌아요.
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
import trimesh
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import nearest_points, unary_union

import core as K

NO = 73
NAME = "스프링 래칫 간헐 회전"
MODEL = "m073"

DEG = math.pi / 180

# ═════════════════ 자리(구멍) ═════════════════
HOLE_O = "L8"                       # 바퀴 축(3D 모델 (15, 95) 에서 가장 가까운 구멍)
OX, OY = K.hole(HOLE_O)             # (10, 90)
M_O = (0.3 * 50, 1.9 * 50)          # 3D 모델의 바퀴 중심(mm)
POST_HOLES = ("D3", "E2")           # 고정 받침을 거는 꼬치 둘
QX, QY = -1.137 * 50, -0.78 * 50    # 센 스프링이 받침을 떠나는 자리(바퀴 중심 기준, 3D 모델과 같음) (−56.85, −39)

# ═════════════════ 래칫 바퀴(3D 모델과 같음) ═════════════════
NT = 10
PITCH = 360.0 / NT                  # 36°
R_TIP, R_ROOT = 0.69 * 50, 0.56 * 50   # 34.5, 28
FLAT = 12.0                         # 절벽 뒤 이뿌리 높이 그대로 가는 평평한 자리(도) — 쉬는 센 스프링 끝이 여기 얹혀 래칫을 뒤로 밀지 않아요
A_BORE_R = 7.2                      # 관(반지름 7) 둘레를 도는 구멍(한쪽 0.2)
A_WIN = (10.5, 22.5, 5, 6.0)        # 바퀴살 창: 반지름 10.5~22.5, 살 5개, 살 폭 6

# ═════════════════ 구동 원판·판스프링·걸쇠 머리 ═════════════════
D_R = 1.05 * 50                     # 52.5 원판 반지름(3D 모델과 같음)
CATCH0 = 186.67                     # 걸쇠 머리 앞면(시계 쪽 면)의 원판 자기 각(3D 모델과 같음)
LEAF_SPAN = 150.0                   # 판스프링이 걸쇠에서 고정 끝까지 뻗은 각(3D 모델 88° — 두께 1.2 로 하고 길게 늘여 응력을 줄였어요)
HEAD_W = 3.0                        # 머리 폭(3D 모델 2.5)
HEAD_H = 6.5                        # 머리 높이(3D 모델 10.5) — 센 스프링이 덜 휘게 낮췄어요
RB_FREE = 37.0                      # 풀렸을 때 머리 아랫면 반지름(이끝 34.5 보다 2.5 바깥)
B_R = RB_FREE + HEAD_H - 0.6        # 판스프링 가운데 반지름(풀렸을 때 둥근 띠) 42.9
B_T = 1.2                           # 판스프링 두께(휨 팔, 노즐 0.4 로 세 줄)
B_END = CATCH0 + 1.5                # 판스프링이 머리 꼭대기에 닿는 각(3D 모델과 같음)
POCKET_GAP = 0.8                    # 판스프링·머리가 움직이는 틈 둘레의 띄움
WALL_GAP = 0.3                      # 머리 뒤(반시계 쪽) 받침벽과 머리 사이 틈 — 밀 때 머리가 받는 뒤로 미는 힘을 원판 판이 받아요
WALL_W = 5.0                        # 받침벽 두께(접선 방향)
TUBE_R = 7.0                        # 원판 관 바깥 반지름
HEX_AF = 12.0                       # 관 앞끝 육각(마주 보는 변 사이)
HEX_GAP = 0.3                       # 크랭크 육각 구멍은 이만큼 커요(한쪽 0.15)
D_WIN = (11.5, 23.0, 5, 6.0)        # 원판 바퀴살 창

# ═════════════════ 센 스프링(받침과 한 몸) ═════════════════
TIP_DEG = 120.0                     # 쉴 때 센 스프링 끝의 각(3D 모델과 같음)
C_R0, C_A, C_B = 29.3, 0.2450, -0.00053  # 안쪽 가장자리 반지름 r(u) = 29.3 + 0.245u − 0.00053u² (u = 끝에서 반시계로 잰 각)
U_END = 76.0                        # 둥근 부분 끝(그 뒤로 받침까지 굽은 뿌리)
C_T0, C_T1, C_TQ = 1.2, 1.65, 2.15  # 두께: 끝, 둥근 부분 끝, 받침 뿌리
PSI_NAT = -0.062                    # 뽑은 모양(힘을 받지 않을 때)은 그림의 모양보다 이 각(라디안)만큼 안쪽 — 끝이 래칫을 살짝 눌러요

# ═════════════════ 앞뒤(z) 쌓기 ═════════════════
Z_R1 = (0.0, 2.0)                   # 원판 뒤 고리
Z_D0 = 2.5                          # 원판 뒷면
Z_PL1 = 6.5                         # 원판 판 앞면(두께 4)
Z_B1 = 5.0                          # 판스프링 앞면(판스프링 폭 2.5 — 좁혀서 머리를 미는 힘을 줄여요. 응력은 폭과 상관없어요)
Z_A = (9.0, 15.0)                   # 래칫 바퀴
Z_C = (9.0, 15.0)                   # 센 스프링(래칫과 같은 층)
Z_HEAD1 = 21.75                     # 걸쇠 머리 앞면(크랭크 홈 속까지 올라와요)
Z_TUBE1 = 16.25                     # 관 둥근 부분 끝(그 앞은 육각)
Z_K = (16.75, 21.75)                # 크랭크 허브·팔(기울어도 센 스프링을 덜 누르게 센 스프링 앞 1.75 mm)
Z_HEX1 = Z_K[1]                     # 육각 끝 = 관 앞끝
Z_PAD1 = 26.75                      # 손잡이 돋을 앞면
CONE_R0 = 7.2                       # 크랭크 속 고깔이 시작하는 반지름(육각·턱 구멍을 다 덮어요)
LIP_R, LIP_T = 6.0, 2.0             # 크랭크 앞 입술(고리가 닿는 좁은 구멍 둘레): 바깥 반지름, 두께
CONE_WALL = 2.9                     # 고깔 벽 두께(가로로 재서, 벽에 곧게는 2.05)
Z_CONE = (Z_HEX1 + 0.5, round(Z_HEX1 + 0.5 + CONE_R0 - K.TURN_D / 2, 3))   # 육각 구멍이 45도로 좁아져 꼬치가 도는 구멍이 되는 곳(받침 없이 뽑혀요)
Z_LIP1 = round(Z_CONE[1] + LIP_T, 3)    # 입술 앞면
Z_R2 = (Z_LIP1 + 0.5, Z_LIP1 + 2.5) # 크랭크 앞 첫째 고리
Z_R3 = (Z_R2[1], Z_R2[1] + 2.0)     # 그 앞에 맞대어 끼우는 둘째 고리(당기는 힘을 둘이 나눠 버텨요)
Z_POST = (0.0, 15.0)                # 고정 받침
POST_DEPTH = 12.0                   # 받침 고정 꼬치 구멍 깊이(뒤에서, 바닥 3)

# ═════════════════ 크랭크·꼬치 ═════════════════
K_HUB_R = 10.0
K_ARM_W = 10.0
R_HANDLE = 26.0                     # 손잡이 꼬치 구멍이 축에서 떨어진 거리(18 이상. 앞으로 나온 입술·고리와 손가락 사이를 띄우려고 26)
PAD_R = 6.5
HANDLE_DEPTH = 8.0                  # 손잡이 꼬치가 물리는 깊이
K_DEG = CATCH0 - 180.0              # 손잡이 팔의 원판 자기 각(걸쇠 머리 반대쪽)
SLOT_GAP = 0.3                      # 크랭크 홈과 걸쇠 머리 사이(양쪽)
SLOT_WALL = 2.5                     # 크랭크 홈 옆 살
SK_O, SK_POST, SK_H = 45, 20, 30    # 꼬치 길이: 바퀴 축, 받침 고정(2개), 손잡이
SK_BACK = 2.0

# ═════════════════ 힘 계산 값 ═════════════════
E_PLA = 3500.0                      # PLA 탄성 계수 N/mm²
SIG_OK = 20.0                       # 휨 팔 허용 응력 N/mm²
MU = 0.4                            # 출력물끼리 마찰 계수(넉넉히)
MU_SET = (0.3, 0.4, 0.5)            # 마찰에 기대는 검사는 이 셋 모두에서 재요
RHO_PLA = 1.24e-3                   # g/mm³
G_PLA = 1300.0                      # PLA 비트는 탄성 계수 N/mm²
E_BAM = 10000.0                     # 대나무 꼬치 탄성 계수 N/mm²(낮은 쪽 — 꼬치가 더 휘는 것으로 봐요)
HAND = 10.0                         # 손 힘 N
PEG_PULL = 15.0                     # 꼭 끼운 꼬치·고리가 미끄러지기 시작하는 힘 N(n133·n145 와 같은 값)
LIM_X, LIM_P = 10.0 / 1.1, 15.0 / 1.1   # 층을 가로지르는 곳, 층 안(n145 와 같은 값)
FINGER_D, FINGER_LEN = 16.0, 15.0   # 손가락 굵기와 꼬치 끝을 감싸 쥐는 길이


# ═════════════════ 도우미 ═════════════════
def pol(r, deg, cx=0.0, cy=0.0):
    return (cx + r * math.cos(deg * DEG), cy + r * math.sin(deg * DEG))


def vol(m):
    return float(m.volume())


def cyl_z(x, y, z0, z1, r, seg=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, seg).translate((x, y, z0))


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def rotz(m, deg):
    return m.rotate((0.0, 0.0, deg))


def rot2(g, deg, cx=0.0, cy=0.0):
    return affinity.rotate(g, deg, origin=(cx, cy))


def mv2(g, dx, dy):
    return affinity.translate(g, dx, dy)


def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지"""
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _overhang(m):
    """뽑는 자세에서 바닥(z=0)보다 떠 있는 아래를 보는 가파른 면 넓이(mm²)"""
    tm = K.to_mesh(m)
    sel = (tm.face_normals[:, 2] < -0.72) & (tm.triangles_center[:, 2] > 0.05)
    return float(tm.area_faces[sel].sum())


# ═════════════════ 2D 모양(바퀴 중심 기준) ═════════════════
@lru_cache(None)
def ratchet_local():
    """래칫 윤곽: 절벽 면이 자기 각 k·36° 에 반지름 방향으로 서 있고, 절벽 뒤 FLAT° 는 이뿌리 높이로 평평하다가
    등이 반시계로 갈수록 높아져 다음 절벽 꼭대기에서 끝나요"""
    pts = []
    for k in range(NT):
        for a in np.linspace(0.0, FLAT, 5)[:-1]:
            pts.append(pol(R_ROOT, k * PITCH + a))
        for a in np.linspace(FLAT, PITCH, 19):
            pts.append(pol(R_ROOT + (R_TIP - R_ROOT) * (a - FLAT) / (PITCH - FLAT), k * PITCH + a))
    return Polygon(pts).buffer(0)


def ratchet_at(a, off=(0.0, 0.0)):
    """래칫이 a(도) 돌아 있을 때(절벽 면이 a + 36k). off = 바퀴 축이 어긋난 양"""
    return mv2(rot2(ratchet_local(), a), *off)


@lru_cache(None)
def head_local():
    """걸쇠 머리(머리 좌표: x = 시계 쪽 접선, y = 반지름 바깥, 앞면 x = 0, 아랫면 y = 0). 꼭대기는 둥글어요"""
    w, h = HEAD_W, HEAD_H
    top = [(-w / 2 + w / 2 * math.cos(t), h - w / 2 + w / 2 * math.sin(t)) for t in np.linspace(0, math.pi, 13)[1:-1]]
    return Polygon([(0, 0), (0, h - w / 2)] + top + [(-w, h - w / 2), (-w, 0)])


def _head_mat(phi, rb):
    c, s = math.cos(phi * DEG), math.sin(phi * DEG)
    return [s, c, -c, s, rb * c, rb * s]


def head_at(theta, rb, off=(0.0, 0.0)):
    """원판이 시계로 theta 돌고 머리 아랫면이 반지름 rb 에 있을 때 머리(바퀴 중심 기준)"""
    return mv2(affinity.affine_transform(head_local(), _head_mat(CATCH0 - theta, rb)), *off)


def b_end_r(rb):
    return rb + HEAD_H - 0.6


def leaf_local(rb, shape="model"):
    """판스프링 띠(원판 자기 좌표). 고정 끝(반지름 B_R)에서 머리 꼭대기(반지름 rb + 머리 높이 − 0.6)까지.
    shape "model" = 3D 모델처럼 3t² − 2t³ 로 이음, "beam" = 외팔보 처짐 모양(1.5t² − 0.5t³)"""
    a0, a1 = CATCH0 - LEAF_SPAN, B_END
    r1 = b_end_r(rb)
    n = 48
    inner, outer = [], []
    for i in range(n + 1):
        t = i / n
        f = 3 * t * t - 2 * t ** 3 if shape == "model" else 1.5 * t * t - 0.5 * t ** 3
        r = B_R + (r1 - B_R) * f
        a = a0 + (a1 - a0) * t
        inner.append(pol(r - B_T / 2, a))
        outer.append(pol(r + B_T / 2, a))
    return Polygon(inner + outer[::-1]).buffer(0)


def head_dlocal(rb):
    """머리(원판 자기 좌표, theta = 0)"""
    return affinity.affine_transform(head_local(), _head_mat(CATCH0, rb))


# ── 센 스프링 ──
def c_r(u):
    return C_R0 + C_A * u + C_B * u * u


def c_t(u):
    return C_T0 + (C_T1 - C_T0) * u / U_END


def _bezier(p0, p1, p2, p3, n):
    out = []
    for i in range(n + 1):
        t = i / n
        m = 1 - t
        out.append(tuple(m ** 3 * np.array(p0) + 3 * m * m * t * np.array(p1) + 3 * m * t * t * np.array(p2) + t ** 3 * np.array(p3)))
    return out


@lru_cache(None)
def c_root_curve():
    """뿌리 가운데 선: 받침에 물린 자리 Q 에서 위로 올라가 둥근 부분 끝(u = U_END)에 이어져요. (점들, 두께들)"""
    u = U_END
    g = TIP_DEG + u
    pe = np.array(pol(c_r(u) + c_t(u) / 2, g))
    du = 0.5
    pe2 = np.array(pol(c_r(u + du) + c_t(u) / 2, g + du))
    d = (pe2 - pe) / np.linalg.norm(pe2 - pe)          # 끝에서 뿌리 쪽으로 가는 방향
    q = np.array((QX, QY))
    pts = _bezier(q, q + np.array((0.0, 12.0)), pe + d * 12.0, pe, 40)
    ts = [C_TQ + (C_T1 - C_TQ) * i / 40 for i in range(41)]
    return pts, ts


@lru_cache(None)
def c_local():
    """센 스프링 윤곽(바퀴 중심 기준, 휨 0 = 설계 자세). 둥근 부분은 안쪽 가장자리가 정확히 r(u)"""
    inner, outer = [], []
    for u in np.arange(0.0, U_END + 0.01, 1.0):
        g = TIP_DEG + u
        inner.append(pol(c_r(u), g))
        outer.append(pol(c_r(u) + c_t(u), g))
    arc = Polygon(inner + outer[::-1])
    pts, ts = c_root_curve()
    left, right = [], []
    for i, p in enumerate(pts):
        a = np.array(pts[max(i - 1, 0)])
        b = np.array(pts[min(i + 1, len(pts) - 1)])
        tg = (b - a) / np.linalg.norm(b - a)
        nr = np.array((-tg[1], tg[0]))
        left.append(tuple(np.array(p) + nr * ts[i] / 2))
        right.append(tuple(np.array(p) - nr * ts[i] / 2))
    q = np.array(pts[0])
    root = Polygon([tuple(q + np.array((-C_TQ / 2, -3.0)))] + right + left[::-1] + [tuple(q + np.array((C_TQ / 2, -3.0)))])
    # 둥근 부분과 뿌리를 조금 겹쳐 이음
    joint = Point(*pol(c_r(U_END) + c_t(U_END) / 2, TIP_DEG + U_END)).buffer(c_t(U_END) / 2 + 0.05, 32)
    return unary_union([arc, root.buffer(0), joint]).buffer(0)


def c_at(psi, off=(0.0, 0.0)):
    """센 스프링이 Q 둘레로 psi(라디안, + = 끝이 바깥으로 들림) 휜 모양. off = 바퀴 축이 어긋난 양(스프링은 반대로 옮겨 그려요)"""
    g = affinity.rotate(c_local(), psi, origin=(QX, QY), use_radians=True)
    return mv2(g, -off[0], -off[1])


# ═════════════════ 한 바퀴 풀이(2D, 실제 윤곽으로) ═════════════════
EPS_A = 1e-4                        # 겹침으로 보는 넓이(mm²) — 이보다 작으면 닿기만 한 것


def _hit(a, b):
    return a.intersection(b).area > EPS_A


def _first(f, lo, hi, n=22):
    """f(lo) 거짓, f(hi) 참일 때 처음 참이 되는 값"""
    for _ in range(n):
        m = (lo + hi) / 2
        if f(m):
            hi = m
        else:
            lo = m
    return hi


def psi_rest(a, off=(0.0, 0.0), R=None):
    """센 스프링이 래칫 위에 얹힌 각(뽑은 모양 PSI_NAT 에서 래칫에 막혀 멈춘 곳)"""
    R = ratchet_at(a) if R is None else R
    if not _hit(c_at(PSI_NAT, off), R):
        return PSI_NAT
    return _first(lambda p: not _hit(c_at(p, off), R), PSI_NAT, 0.5)


def _u_of(theta):
    return ((CATCH0 - theta - TIP_DEG + 180.0) % 360.0) - 180.0


def step(theta, a, rb, psi, off=(0.0, 0.0), give=0.0):
    """원판을 theta 까지 돌렸을 때의 (래칫 각, 머리 아랫면 반지름, 센 스프링 휨, 미는 중).
    give = 머리가 센 스프링을 밀어 올려 센 스프링이 래칫에서 떠오른 양(라디안, 센 스프링이 무르면 머리가 덜 내려가요)"""
    u = _u_of(theta)
    if not (-25.0 < u < 80.0):
        return a, RB_FREE, psi_rest(a, off), False

    def H(r):
        return head_at(theta, r, off)
    R = ratchet_at(a)
    pushed = False

    def push_to(r):
        """머리(아랫면 r)가 래칫과 겹칠 때, 래칫을 시계로 4° 안에서 가장 조금 돌려 겹침이 없어지는 각(절벽을 미는 것). 없으면 None"""
        if _hit(H(r), ratchet_at(a - 4.0)):
            return None
        prev = a
        for k in range(1, 81):
            a2 = a - 0.05 * k
            if not _hit(H(r), ratchet_at(a2)):
                return _first(lambda x: not _hit(H(r), ratchet_at(x)), prev, a2, 14)
            prev = a2
        return None
    if rb < R_TIP - 0.3 and _hit(H(rb), R):
        # 머리 앞면이 절벽에 닿으면 래칫을 밀고, 머리 아랫면이 이 바닥에 얹히면 머리가 조금 올라가요(둘이 함께일 수도 있어요)
        for dr in np.arange(0.0, 1.001, 0.02):
            r_ = rb + dr
            if not _hit(H(r_), R):
                rb = r_
                break
            a_new = push_to(r_)
            if a_new is not None:
                rb, a, pushed = r_, a_new, True
                break
        R = ratchet_at(a)
    p = psi_rest(a, off, R) + give
    C = c_at(p, off)
    # 머리는 판스프링 힘으로 바깥으로 가려 하고, 센 스프링이 위에서 막아요
    lo = max(R_ROOT - 3.0, rb - 0.8)
    while lo > R_ROOT - 8.0 and _hit(H(lo), C):
        lo -= 0.5
    r, hi = lo, None
    while r < RB_FREE:
        r2 = min(RB_FREE, r + 0.25)
        if _hit(H(r2), C):
            hi = r2
            break
        r = r2
    rbn = RB_FREE if hi is None else _first(lambda x: _hit(H(x), C), r, hi) - 1e-4
    if _hit(H(rbn), R):
        # 머리가 래칫 이 바닥에 얹혀 더 못 내려가요: 머리가 올라가며(절벽에 닿으면 래칫을 밀며) 센 스프링을 들어요
        r = rbn
        while r < RB_FREE + 2.0:
            if not _hit(H(r), ratchet_at(a)):
                break
            a_new = push_to(r) if r < R_TIP - 0.3 else None
            if a_new is not None:
                a, pushed = a_new, True
                break
            r += 0.02
        rbn = r
        if _hit(H(rbn), C):
            p = _first(lambda x: not _hit(H(rbn), c_at(x, off)), p, 0.6)
    return a, rbn, p, pushed


def simulate(turns=3.0, dth=0.5, a0=None, off=(0.0, 0.0), th0=0.0, give=0.0):
    """원판을 시계로 돌려 가며 [(theta, 래칫 각, 머리 반지름, 센 스프링 휨, 미는 중)]"""
    a = A_REST if a0 is None else a0
    rb, psi = RB_FREE, psi_rest(a, off)
    out = []
    th = th0
    while th <= th0 + 360.0 * turns + 1e-9:
        a, rb, psi, pu = step(th, a, rb, psi, off, give)
        out.append((th, a, rb, psi, pu))
        th += dth
    return out


def _settle():
    """3D 모델의 쉬는 자리(절벽이 센 스프링 끝에서 4.62° 지남)에서 한 바퀴 돌려, 이 출력 부품들의 쉬는 래칫 각을 찾아요"""
    tr = simulate(1.0, 0.5, a0=TIP_DEG - 4.62)
    a = tr[-1][1]
    return a + PITCH * round((TIP_DEG - 4.62 - a) / PITCH)


A_REST = TIP_DEG - 4.62             # 처음 자리(바로 아래에서 한 바퀴 풀어 고쳐 써요)
A_REST = _settle()
EPS_REST = TIP_DEG - (A_REST % PITCH + PITCH * math.floor((TIP_DEG - A_REST % PITCH) / PITCH))   # 쉬는 절벽이 센 스프링 끝을 지나 선 각


# ═════════════════ 휨 팔의 힘(굽은 외팔보, 가운데 선을 잘게 나눠 셈) ═════════════════
def beam(pts, ts, b, P, e, d=None):
    """뿌리 pts[0] 이 붙은 굽은 띠(두께 ts, 폭 b)의 P 점에 e 방향 힘 1 N 을 줄 때:
    (P 점이 d 방향으로 움직이는 양 mm, 띠에서 가장 큰 굽힘 응력 N/mm²)"""
    d = e if d is None else d
    pts = np.asarray(pts, float)
    c, smax = 0.0, 0.0
    for i in range(len(pts) - 1):
        x = (pts[i] + pts[i + 1]) / 2
        ds = float(np.linalg.norm(pts[i + 1] - pts[i]))
        t = (ts[i] + ts[i + 1]) / 2
        r = np.asarray(P) - x
        me = r[0] * e[1] - r[1] * e[0]
        md = r[0] * d[1] - r[1] * d[0]
        inertia = b * t ** 3 / 12.0
        c += me * md / (E_PLA * inertia) * ds
        smax = max(smax, abs(me) * 6.0 / (b * t * t))
    return c, smax


def beam_load(pts, ts, b, P, F):
    """P 점에 힘 벡터 F(N)를 줄 때 띠에서 가장 큰 굽힘 응력"""
    pts = np.asarray(pts, float)
    smax = 0.0
    for i in range(len(pts) - 1):
        x = (pts[i] + pts[i + 1]) / 2
        t = (ts[i] + ts[i + 1]) / 2
        r = np.asarray(P) - x
        m = r[0] * F[1] - r[1] * F[0]
        smax = max(smax, abs(m) * 6.0 / (b * t * t))
    return smax


B_WIDTH = Z_B1 - Z_D0               # 판스프링 폭(앞뒤) 2.5
C_WIDTH = Z_C[1] - Z_C[0]           # 센 스프링 폭 6


@lru_cache(None)
def leaf_line():
    """판스프링 가운데 선(원판 자기 좌표, 풀린 모양): 고정 끝 → 머리"""
    a0 = CATCH0 - LEAF_SPAN
    pts = [pol(B_R, a0 + (B_END - a0) * i / 120) for i in range(121)]
    return pts, [B_T] * len(pts)


def leaf_P():
    return np.array(pol(B_R, B_END))


@lru_cache(None)
def leaf_k():
    """판스프링 끝(머리)의 반지름 방향 굳기(N/mm), 접선 방향 무름(mm/N)"""
    pts, ts = leaf_line()
    P = leaf_P()
    rh = P / np.linalg.norm(P)
    th = np.array((-rh[1], rh[0]))
    crr, _ = beam(pts, ts, B_WIDTH, P, -rh)
    ctt, _ = beam(pts, ts, B_WIDTH, P, th)
    return 1.0 / crr, ctt, rh, th


@lru_cache(None)
def c_line():
    """센 스프링 가운데 선(설계 자세): 받침 Q → 뿌리 → 둥근 부분 → 끝"""
    pts, ts = c_root_curve()
    pts, ts = list(pts), list(ts)
    for u in np.arange(U_END, -0.01, -1.0):
        pts.append(pol(c_r(u) + c_t(u) / 2, TIP_DEG + u))
        ts.append(c_t(u))
    return pts, ts


def c_line_upto(u_p):
    pts, ts = c_line()
    n = len(c_root_curve()[0])
    keep = n + int(round(U_END - max(0.0, u_p))) + 1
    return pts[:keep], ts[:keep]


def c_normal(u):
    """센 스프링 안쪽 가장자리 u 자리에서 바깥(바퀴에서 먼 쪽)을 보는 법선과 접선(u 가 커지는 쪽)"""
    g = TIP_DEG + u
    tg = np.array(pol(c_r(u + 0.01), g + 0.01)) - np.array(pol(c_r(u - 0.01), g - 0.01))
    tg /= np.linalg.norm(tg)
    n = np.array((tg[1], -tg[0]))
    if np.dot(n, np.array(pol(1.0, g))) < 0:
        n = -n
    return n, tg


def c_spring_at(P, u, dpsi):
    """센 스프링이 P(안쪽 가장자리 u 자리) 에서 dpsi(뽑은 모양에서 휜 각) 만큼 들렸을 때 (누르는 힘 N, 법선, 접선, 1 N 당 응력)"""
    n, tg = c_normal(u)
    q = np.array((QX, QY))
    v = dpsi * np.array((-(P[1] - q[1]), P[0] - q[0]))
    dn = float(np.dot(v, n))
    pts, ts = c_line_upto(u)
    cnn, s1 = beam(pts, ts, C_WIDTH, P, n)
    return dn / cnn, n, tg, cnn, (pts, ts)


def _geom_u(p):
    return ((math.degrees(math.atan2(p[1], p[0])) - TIP_DEG + 180.0) % 360.0) - 180.0


@lru_cache(None)
def d_weight():
    """구동 원판 무게(N) — 실제 입체 부피로"""
    return K.to_mesh(d_local(RB_FREE)).volume * RHO_PLA * 9.81e-3


def rest_sC():
    """쉴 때(센 스프링 끝이 래칫 등에 얹혀 늘 눌린 자세) 센 스프링에서 가장 큰 굽힘 응력"""
    p0 = psi_rest(A_REST)
    Pt, nt = tip_point()
    ctip, _ = beam(*c_line_upto(0.0), C_WIDTH, Pt, nt)
    F = tip_preload_disp(p0) / ctip
    return beam_load(*c_line_upto(0.0), C_WIDTH, Pt, F * nt)


@lru_cache(None)
def a_weight():
    """래칫 바퀴 무게(N) — 실제 입체 부피로"""
    return K.to_mesh(a_solid_local()).volume * RHO_PLA * 9.81e-3


def forces(state, off=(0.0, 0.0)):
    """한 자세의 힘: dict(FB 판스프링이 미는 힘, FC 센 스프링이 머리를 누르는 힘, T 머리에 걸리는 접선 힘, sB, sC 응력 …)"""
    th, a, rb, psi, pu = state
    kB, ctt, _, _ = leaf_k()
    FB = kB * max(0.0, RB_FREE - rb)
    H = head_at(th, rb, off)
    C = c_at(psi, off)
    R = ratchet_at(a)
    out = dict(FB=FB, FC=0.0, T=0.0, sB=0.0, sC=0.0, c_on_head=False, c_on_A=False, push=pu, gamma=0.0)
    on_head = H.distance(C) < 0.03
    on_A = C.distance(R) < 0.03
    out["c_on_head"], out["c_on_A"] = on_head, on_A
    W = a_weight()
    FC_tip = 0.0
    if on_A:
        pa, pb = nearest_points(C, R)
        P = np.array((pa.x, pa.y))
        u = max(0.0, _geom_u(P))
        FC_tip, n, tg, cnn, _ = c_spring_at(P, u, psi - PSI_NAT)
        FC_tip = max(0.0, FC_tip)
    T = 0.0
    if on_head:
        pa, pb = nearest_points(C, H)
        P = np.array((pa.x, pa.y))
        u = max(0.0, _geom_u(P))
        n, tg = c_normal(u)
        if on_A or not (rb < RB_FREE - 1e-6):
            FC = FB                      # 센 스프링이 래칫에 얹혀 있으면 머리는 판스프링 힘만큼 센 스프링을 밀어요
        else:
            FC, n, tg, cnn, _ = c_spring_at(P, u, psi - PSI_NAT)
            FC = max(FC, FB)
        gam = math.atan2(abs(np.dot(n, np.array((-P[1], P[0])) / np.linalg.norm(P))), abs(np.dot(n, P / np.linalg.norm(P))))
        out["gamma"] = math.degrees(gam)
        # 머리가 시계로 움직이며 센 스프링 안쪽 가장자리에 비벼요: 마찰 + 비탈의 접선 성분
        T += FC * (math.sin(gam) + MU * math.cos(gam))
        out["FC"] = FC
        pts, ts = c_line_upto(u)
        out["sC"] = beam_load(pts, ts, C_WIDTH, P, FC * (n - MU * tg))
    if on_A:
        # 센 스프링 끝이 래칫 등을 누름(쉴 때·밀 때)
        pts, ts = c_line_upto(0.0)
        out["sC"] = max(out["sC"], beam_load(pts, ts, C_WIDTH, np.array(pol(C_R0, TIP_DEG)), FC_tip * np.array(pol(1.0, TIP_DEG))))
        out["FC_tip"] = FC_tip
    if pu:
        # 래칫을 미는 힘: 관에 걸린 래칫의 마찰 + 센 스프링 끝이 등을 누르는 힘을 이기는 것
        n_load = W + (out["FC"] if on_head else 0.0) + FC_tip
        beta = math.atan((R_TIP - R_ROOT) / ((PITCH - FLAT) * DEG * (R_TIP + R_ROOT) / 2))
        t_res = MU * n_load * TUBE_R + (FC_tip * math.tan(beta + math.atan(MU)) * C_R0 if on_A else 0.0)
        F_push = t_res / (R_ROOT + 1.0)
        T += F_push
        out["Fpush"] = F_push
    out["T"] = T
    # 머리를 뒤로 미는 힘 T 는 판스프링이 WALL_GAP 만큼 휘고 나면 받침벽이 받아요
    TB = min(T, WALL_GAP / ctt)
    out["Twall"] = T - TB
    pts, ts = leaf_line()
    P = leaf_P()
    rh = P / np.linalg.norm(P)
    th_ = np.array((-rh[1], rh[0]))
    out["sB"] = beam_load(pts, ts, B_WIDTH, P, -FB * rh + TB * th_)
    out["lag"] = TB * ctt
    return out


# ═════════════════ 입체(조립 좌표) ═════════════════
def spokes(r_out, n, w, ph=0.0):
    return unary_union([rot2(box(0, -w / 2, r_out + 2, w / 2), ph + 360.0 * k / n) for k in range(n)])


def windows(r0, r1, n, w, ph=0.0, keep=None, wall=2.5):
    g = Point(0, 0).buffer(r1, 128).difference(Point(0, 0).buffer(r0, 96)).difference(spokes(r1, n, w, ph))
    if keep is not None:
        g = g.intersection(keep.buffer(-wall, join_style=1))
    return g.buffer(-1.2, join_style=1).buffer(1.2, join_style=1)


@lru_cache(None)
def a_plan():
    """래칫 바퀴 앞모습(자기 각 0)"""
    body = ratchet_local().difference(Point(0, 0).buffer(A_BORE_R, 96))
    return body.difference(windows(*A_WIN, ph=18.0))


@lru_cache(None)
def a_solid_local():
    return K.prism(a_plan(), *Z_A)


def a_world(a, off=(0.0, 0.0)):
    return rotz(a_solid_local(), a).translate((OX + off[0], OY + off[1], 0.0))


def block_plan():
    """판스프링 고정 끝을 잡는 덩어리(원판 자기 좌표)"""
    a0 = CATCH0 - LEAF_SPAN
    ds = np.linspace(a0 - 5.0, a0 + 3.0, 16)
    return Polygon([pol(B_R + 3.5, d) for d in ds] + [pol(B_R - 3.5, d) for d in ds[::-1]])


RB_MIN = R_ROOT - 1.0               # 머리가 내려갈 수 있다고 보는 가장 안쪽(이뿌리보다 1 mm 안)


@lru_cache(None)
def pocket_plan():
    """원판 판에 낸 틈: 판스프링과 머리가 움직이는 모든 자리 + 띄움(원판 자기 좌표)"""
    sw = []
    for rb in np.linspace(RB_MIN, RB_FREE, 15):
        sw += [leaf_local(rb, "model"), leaf_local(rb, "beam"), head_dlocal(rb)]
    g = unary_union(sw).buffer(POCKET_GAP, 24)
    return g.difference(block_plan().buffer(0.1, join_style=2)).difference(wall_plan())


@lru_cache(None)
def wall_plan():
    """머리 뒤(반시계 쪽) 받침벽: 머리가 반지름 방향으로만 미끄러지게 원판 판에 남기는 띠(원판 자기 좌표)"""
    lo = -2.0
    hi = (RB_FREE + POCKET_GAP - RB_MIN) + HEAD_H + 1.5
    g = box(-HEAD_W - WALL_GAP - WALL_W, lo, -HEAD_W - WALL_GAP, hi)
    return affinity.affine_transform(g, _head_mat(CATCH0, RB_MIN))


@lru_cache(None)
def d_plate_plan():
    disc = Point(0, 0).buffer(D_R, 192)
    plate = disc.difference(pocket_plan())
    win = windows(*D_WIN, ph=-30.0, keep=plate.difference(Point(0, 0).buffer(TUBE_R + 2.0)))
    return plate.difference(win).difference(K.turn_hole())


def hex_plan(af, deg=0.0):
    return K.hex_shape(0.0, 0.0, af, deg)


KEY_W, KEY_R = 2.4, 6.9             # 육각 한 변(걸쇠 머리 쪽, 원판 자기 각 180°)에 붙인 작은 턱: 폭, 축에서 끝까지
KEY_DEG = 180.0


def key_plan(grow=0.0):
    """육각의 턱(원판 자기 좌표). 크랭크 구멍에는 이 턱 자리 홈이 하나뿐이라 크랭크가 한 방향으로만 끼워져요"""
    g = box(HEX_AF / 2 - 0.5, -KEY_W / 2 - grow, KEY_R + grow, KEY_W / 2 + grow)
    return rot2(g, KEY_DEG, 0.0, 0.0)


def hex_key_plan(grow=0.0):
    """관 앞끝 육각 + 턱. grow = 크랭크 구멍 띄움(한쪽)"""
    return hex_plan(HEX_AF + 2 * grow).union(key_plan(grow))


@lru_cache(None)
def d_static_local():
    """원판(판 + 고정 덩어리 + 관 + 육각) — 판스프링·머리 빼고"""
    m = K.prism(d_plate_plan(), Z_D0, Z_PL1)
    m = m + K.prism(block_plan(), Z_D0, Z_PL1)
    m = m + K.prism(Point(0, 0).buffer(TUBE_R, 96), Z_D0, Z_TUBE1 + 0.05)
    m = m + K.prism(hex_key_plan(), Z_TUBE1, Z_HEX1)
    return m - K.prism(K.turn_hole(), Z_D0 - 1.0, Z_HEX1 + 1.0)


@lru_cache(None)
def d_moving_local(rb, shape="model"):
    """판스프링 + 머리(원판 자기 좌표, 머리 아랫면 반지름 rb)"""
    m = K.prism(leaf_local(rb, shape), Z_D0, Z_B1)
    return m + K.prism(head_dlocal(rb), Z_D0, Z_HEAD1)


def _rbk(rb):
    return round(float(rb), 2)


@lru_cache(None)
def d_local(rb):
    return d_static_local() + d_moving_local(float(rb))


def d_world(theta, rb, off=(0.0, 0.0)):
    return rotz(d_local(float(rb)), -theta).translate((OX + off[0], OY + off[1], 0.0))


def make_disc():
    return d_local(RB_FREE).translate((0.0, 0.0, -Z_D0))


def make_ratchet():
    return a_solid_local().translate((0.0, 0.0, -Z_A[0]))


# ── 크랭크 ──
def slot_box(grow=0.0):
    """크랭크의 머리 홈(원판 자기 좌표): 머리가 반지름 방향으로 움직이는 길 + 양옆 SLOT_GAP. grow 만큼 사방으로 키운 것"""
    g = box(-HEAD_W - SLOT_GAP - grow, RB_MIN - 0.8 - grow, SLOT_GAP + grow, RB_FREE + POCKET_GAP + HEAD_H + 0.6 + grow)
    return affinity.affine_transform(g, _head_mat(CATCH0, 0.0))


@lru_cache(None)
def crank_plan():
    """크랭크 판: 가운데 허브 + 손잡이 팔 + 걸쇠 머리를 양옆에서 잡는 홈 팔"""
    hp = pol(R_HANDLE, K_DEG)
    guide = slot_box(SLOT_WALL).union(affinity.affine_transform(box(-HEAD_W - SLOT_GAP - SLOT_WALL, 0.0, SLOT_GAP + SLOT_WALL, RB_MIN), _head_mat(CATCH0, 0.0)))
    g = unary_union([Point(0, 0).buffer(K_HUB_R, 96), LineString([(0, 0), hp]).buffer(K_ARM_W / 2, 32), guide])
    return g.difference(slot_box()).difference(hex_key_plan(HEX_GAP / 2))


def crank_nose():
    """크랭크 앞 고깔과 입술(속을 파기 전)"""
    r0 = K_HUB_R + 0.1                                        # 판의 둥근 허브를 살짝 감싸요(옆면이 똑같이 겹치지 않게)
    z_a = Z_CONE[0] + CONE_R0 + CONE_WALL - r0                # 바깥이 좁아지기 시작하는 높이
    z_b = z_a + r0 - LIP_R
    prof = mf.CrossSection([[(0.0, Z_K[0]), (r0, Z_K[0]), (r0, z_a), (LIP_R, z_b), (LIP_R, Z_LIP1), (0.0, Z_LIP1)]])
    return mf.Manifold.revolve(prof, 96)


def crank_bore():
    """크랭크 가운데 구멍: 뒤는 육각(+ 턱 홈), 그 앞은 45도로 좁아지는 고깔, 맨 앞은 꼬치가 도는 구멍"""
    hx = hex_key_plan(HEX_GAP / 2)
    rt, z0, z1 = K.TURN_D / 2, Z_K[0] - 1.0, Z_LIP1 + 1.0
    prof = mf.CrossSection([[(0.0, z0), (K_HUB_R, z0), (K_HUB_R, Z_CONE[0]), (CONE_R0, Z_CONE[0]), (rt, Z_CONE[1]), (rt, z1), (0.0, z1)]])
    return K.prism(hx, z0, z1) ^ rotz(mf.Manifold.revolve(prof, 96), 1.3)      # 고깔 모서리가 육각 모서리와 똑같이 겹치지 않게 조금 돌려요


def crank_front_plan():
    """앞에서 본 크랭크(육각 구멍은 입술에 가려요)"""
    hp = pol(R_HANDLE, K_DEG)
    return unary_union([crank_plan(), Point(0, 0).buffer(K_HUB_R, 96), Point(*hp).buffer(PAD_R, 64)]).difference(K.turn_hole()).difference(K.fit_hole(*hp))


@lru_cache(None)
def crank_local():
    hp = pol(R_HANDLE, K_DEG)
    m = K.prism(crank_plan().union(Point(0, 0).buffer(K_HUB_R - 1.0, 96)), *Z_K)      # 가운데를 메워 두고 구멍은 아래에서 한 번에 파요
    m = m + K.prism(Point(*hp).buffer(PAD_R, 64), Z_K[0], Z_PAD1) + crank_nose() - crank_bore()
    return m - K.prism(K.fit_hole(*hp), Z_PAD1 - HANDLE_DEPTH, Z_PAD1 + 1.0)


def crank_world(theta, off=(0.0, 0.0)):
    return rotz(crank_local(), -theta).translate((OX + off[0], OY + off[1], 0.0))


def handle_world(theta, off=(0.0, 0.0)):
    x, y = pol(R_HANDLE, K_DEG - theta, OX + off[0], OY + off[1])
    z0 = Z_PAD1 - HANDLE_DEPTH
    return cyl_z(x, y, z0, z0 + SK_H, K.SKEWER_D / 2, 32)


def make_crank():
    return crank_local().translate((0.0, 0.0, -Z_K[0]))


# ── 고정 받침 + 센 스프링 ──
POST_X0, POST_Y0 = -76.0, 22.0


def post_plan():
    """받침 덩어리(뒤판 좌표)"""
    return box(POST_X0, POST_Y0, OX + QX + C_TQ / 2, OY + QY)


def c_world_plan(psi):
    return mv2(c_at(psi), OX, OY)


@lru_cache(None)
def post_solid(psi):
    m = K.prism(post_plan(), *Z_POST) + K.prism(c_world_plan(psi).difference(post_plan()).buffer(0).union(c_world_plan(psi).intersection(post_plan().buffer(0.5))).buffer(0), *Z_C)
    for nm in POST_HOLES:
        x, y = K.hole(nm)
        m = m - cyl_z(x, y, Z_POST[0] - 1.0, POST_DEPTH, K.FIT_D / 2)
    return m


def post_world(psi):
    return post_solid(float(psi))


def make_post():
    """앞면(센 스프링 앞면과 같은 면)을 바닥에 놓아요: 꼬치 구멍이 위로 열려요"""
    m = post_solid(PSI_NAT).rotate((180.0, 0.0, 0.0)).translate((0.0, 0.0, Z_POST[1]))
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, 0.0))


# ── 꼬치·고리·무대 ──
def ring_solid(x, y, z0, t):
    return (mf.Manifold.cylinder(t, K.RING_OD / 2, K.RING_OD / 2, 64)
            - mf.Manifold.cylinder(t + 2.0, K.RING_D / 2, K.RING_D / 2, 64).translate((0.0, 0.0, -1.0))).translate((x, y, z0))


def skewer_solid(x, y, z0, z1):
    return cyl_z(x, y, z0, z1, K.SKEWER_D / 2, 48)


def statics():
    board = bx(-115, 115, 3, 173, -K.BOARD_T, 0.0)
    for nm in (HOLE_O,) + POST_HOLES:
        x, y = K.hole(nm)
        board = board - cyl_z(x, y, -K.BOARD_T - 1.0, 1.0, K.FIT_D / 2)
    S = dict(board=board, base=bx(-120, 120, 0, K.BASE_TOP, -33, 63))   # 바닥판(무대 좌표 z −48~48 = 이 파일 −33~63)
    zb = -K.BOARD_T - SK_BACK
    S["skO"] = skewer_solid(OX, OY, zb, zb + SK_O)
    for nm in POST_HOLES:
        x, y = K.hole(nm)
        S["sk" + nm] = skewer_solid(x, y, zb, zb + SK_POST)
    S["ring1"] = ring_solid(OX, OY, Z_R1[0], Z_R1[1] - Z_R1[0])
    S["ring2"] = ring_solid(OX, OY, Z_R2[0], Z_R2[1] - Z_R2[0])
    S["ring3"] = ring_solid(OX, OY, Z_R3[0], Z_R3[1] - Z_R3[0])
    S["ring0"] = ring_solid(OX, OY, -K.BOARD_T - 2.0, 2.0)
    return S


def beam_cross(pts, ts, b, P1, e, P2, d, n1):
    """같은 굽은 띠에서 P1(가운데 선의 n1 번째 점까지 실린 자리)에 e 방향 1 N 을 줄 때 P2 가 d 방향으로 움직이는 양(mm).
    두 점 모두 뿌리에서 n1 번째 점보다 바깥에 있다고 봐요(뿌리 ~ n1 사이만 같이 휘어요)"""
    pts = np.asarray(pts, float)
    c = 0.0
    for i in range(min(n1, len(pts) - 1)):
        x = (pts[i] + pts[i + 1]) / 2
        ds = float(np.linalg.norm(pts[i + 1] - pts[i]))
        t = (ts[i] + ts[i + 1]) / 2
        r1 = np.asarray(P1) - x
        r2 = np.asarray(P2) - x
        m1 = r1[0] * e[1] - r1[1] * e[0]
        m2 = r2[0] * d[1] - r2[1] * d[0]
        c += m1 * m2 / (E_PLA * b * t ** 3 / 12.0) * ds
    return c


def tip_point(psi_ref=None):
    """센 스프링 끝이 래칫에 닿는 점(설계 자세 기준)과 끝의 법선"""
    P = np.array(pol(C_R0, TIP_DEG))
    n, _ = c_normal(0.0)
    return P, n


def lift_ratio(P, u, F):
    """머리가 센 스프링을 u 자리 P 에서 F(N) 로 밀 때 센 스프링 끝이 들리는 양(mm)"""
    pts, ts = c_line()
    nroot = len(c_root_curve()[0])
    n1 = nroot + int(round(U_END - max(0.0, u)))
    nh, _ = c_normal(u)
    Pt, nt = tip_point()
    return F * beam_cross(pts, ts, C_WIDTH, P, nh, Pt, nt, n1)


def tip_preload_disp(psi):
    """쉴 때 센 스프링 끝이 뽑은 모양에서 휜 양(mm, 끝 법선 방향)"""
    Pt, nt = tip_point()
    v = (psi - PSI_NAT) * np.array((-(Pt[1] - QY), Pt[0] - QX))
    return float(np.dot(v, nt))


PARTS = [
    dict(file="073-disc.stl", label="구동 원판(판스프링 + 걸쇠 머리 + 가운데 관 + 육각, 한 몸)", count=1, make=make_disc,
         pose="뒤판 쪽 면(판)을 바닥에 놓아요. 판스프링·머리·관이 바닥에서 바로 위로 서요. 받침 필요 없음"),
    dict(file="073-ratchet.stl", label="래칫 바퀴(이 10개)", count=1, make=make_ratchet,
         pose="납작하게 바닥에 놓아요. 받침 필요 없음"),
    dict(file="073-spring.stl", label="고정 받침 + 센 스프링(한 몸)", count=1, make=make_post,
         pose="앞면(센 스프링과 받침이 함께 평평한 면)을 바닥에 놓아요. 센 스프링이 바닥에 눕고 꼬치 구멍 둘이 위로 열려요. 받침 필요 없음"),
    dict(file="073-crank.stl", label="손잡이 크랭크(뒤쪽 육각 구멍, 앞쪽 좁은 구멍)", count=1, make=make_crank,
         pose="뒤판 쪽 납작한 면을 바닥에 놓아요(육각 구멍이 아래, 손잡이 꼬치 구멍과 좁은 구멍이 위로 와요). 받침 필요 없음"),
]
SKEWERS = [
    dict(len=SK_O, count=1, use="바퀴 축(2 mm 고리를 뒤판 뒤에 1개, 뒤판 앞에 1개, 크랭크 앞에 2개)", at=[HOLE_O]),
    dict(len=SK_POST, count=2, use="고정 받침을 거는 꼬치(뒤판 앞면에서 앞으로 12 mm 나와요)", at=list(POST_HOLES)),
    dict(len=SK_H, count=1, use="손잡이(크랭크 끝 구멍에 앞에서 꽂아요)", at=[]),
]
RINGS = {2: 4, 4: 0}
BUY = []


# ═════════════════ 움직이는 입체 ═════════════════
NM = dict(D="구동 원판", A="래칫 바퀴", C="고정 받침 + 센 스프링", K="크랭크", H="손잡이 꼬치")
SN = dict(board="뒤판", base="바닥판", skO=f"바퀴 축 꼬치({HOLE_O})", ring1="원판 뒤 고리", ring2="크랭크 앞 첫째 고리", ring3="크랭크 앞 둘째 고리", ring0="뒤판 뒤 고리")
for _h in POST_HOLES:
    SN["sk" + _h] = f"받침 꼬치({_h})"


def movers(st, off=(0.0, 0.0)):
    th, a, rb, psi = st[0], st[1], st[2], st[3]
    return dict(D=d_world(th, rb, off), A=a_world(a, off), C=post_world(psi), K=crank_world(th, off), H=handle_world(th, off))


def _bb(m):
    return m.bounding_box()


def _near(a, b, pad=0.0):
    ba, bb = _bb(a), _bb(b)
    return not (ba[3] + pad < bb[0] or bb[3] + pad < ba[0] or ba[4] + pad < bb[1] or bb[4] + pad < ba[1] or ba[5] + pad < bb[2] or bb[5] + pad < ba[2])


def _per_turn(tr):
    """바퀴마다 (래칫이 간 각, 래칫이 움직인 구간 수). 3° 보다 짧게 쉰 것은 한 구간으로 봐요"""
    out = []
    a_prev = tr[0][1]
    k = 1
    while True:
        lst = [st for st in tr if 360.0 * (k - 1) < st[0] <= 360.0 * k + 1e-9]
        if not lst or lst[-1][0] < 360.0 * k - 1.0:
            break
        moves = [lst[i][0] for i in range(1, len(lst)) if abs(lst[i][1] - lst[i - 1][1]) > 1e-6]
        nseg = 0
        for i, t in enumerate(moves):
            if i == 0 or t - moves[i - 1] > 3.0:
                nseg += 1
        out.append((a_prev - lst[-1][1], nseg))
        a_prev = lst[-1][1]
        k += 1
    return out


def _contact(A, B):
    pa, pb = nearest_points(A, B)
    return np.array((pa.x, pa.y))


def _approach(tr):
    """첫 바퀴에서 머리가 센 스프링 밑으로 들어와 래칫을 밀기 시작하기 전까지의 자세들(밀기 시작한 뒤에는 머리가 센 스프링을 일부러 들어요)"""
    out = []
    for st in tr:
        if st[4]:
            break
        if -25.0 < _u_of(st[0]) < 80.0:
            out.append(st)
    return out


def approach_lift(tr):
    """머리가 센 스프링을 미는 동안(밀기 전) 센 스프링 끝이 들리는 양의 가장 큰 값(mm)과 그때 (θ, 힘)"""
    best = (0.0, 0.0, 0.0, 0.0)
    for st in _approach(tr):
        th, a, rb, psi, pu = st
        if rb >= RB_FREE - 1e-6:
            continue
        H, C = head_at(th, rb), c_at(psi)
        if H.distance(C) > 0.03:
            continue
        P = _contact(C, H)
        u = max(0.0, _geom_u(P))
        F = leaf_k()[0] * (RB_FREE - rb)
        L = lift_ratio(P, u, F)
        pts, ts = c_line_upto(u)
        nh, _ = c_normal(u)
        chh, _ = beam(pts, ts, C_WIDTH, P, nh)
        if L > best[0]:
            best = (L, th, F, F * chh)
    return best


def give_rad(tr):
    """머리 힘에 센 스프링이 머리 자리에서 물러나는 양(mm)을 센 스프링 휨 각(라디안)으로 바꾼 가장 큰 값"""
    g = 0.0
    for st in _approach(tr):
        th, a, rb, psi, pu = st
        if rb >= RB_FREE - 1e-6:
            continue
        H, C = head_at(th, rb), c_at(psi)
        if H.distance(C) > 0.03:
            continue
        P = _contact(C, H)
        u = max(0.0, _geom_u(P))
        nh, _ = c_normal(u)
        pts, ts = c_line_upto(u)
        chh, _ = beam(pts, ts, C_WIDTH, P, nh)
        F = leaf_k()[0] * (RB_FREE - rb)
        dn = abs(float(np.dot(np.array((-(P[1] - QY), P[0] - QX)), nh)))
        g = max(g, F * chh / dn)
    return g


def reverse_jam():
    """쉬는 자리에서 손잡이를 거꾸로(반시계) 돌릴 때: 머리가 센 스프링에 막혀 더 못 가는 원판 각(도)과 그 앞까지 머리와 래칫 사이 가장 가까운 틈.
    머리는 판스프링 힘으로 바깥(풀린 자리)까지 나가려 하고, 센 스프링에 눌리면 안쪽으로, 바깥쪽에서 걸리면 원판 틈 끝(풀린 자리 + 띄움)까지만 밀려나요"""
    a = A_REST
    C = c_at(psi_rest(a))
    R = ratchet_at(a)
    rb_max = RB_FREE + POCKET_GAP - 0.05
    st0 = simulate(0.0, 0.5)[0]
    rb = st0[2]
    th = 0.0
    gmin = 99.0

    def ok(t, r):
        H = head_at(t, r)
        return not _hit(H, C) and not _hit(H, R)
    while th > -400.0:
        t = th - 0.5
        if ok(t, rb):
            # 바깥으로 나갈 수 있는 만큼(풀린 자리까지) 나가요
            while rb < RB_FREE and ok(t, min(RB_FREE, rb + 0.1)):
                rb = min(RB_FREE, rb + 0.1)
        else:
            # 센 스프링 안쪽 가장자리에 눌리면 안으로(머리가 센 스프링 밑에 있을 때), 바깥 가장자리에 걸리면 밖으로만 갈 수 있어요
            r_in = rb
            while r_in > R_TIP - 0.3 and not ok(t, r_in):
                r_in -= 0.05
            r_out = rb
            while r_out < rb_max and not ok(t, r_out):
                r_out += 0.05
            under = head_at(th, rb).distance(C) < 0.05 and _contact(C, head_at(th, rb)) is not None and \
                Point(*_contact(C, head_at(th, rb))).distance(Point(0, 0)) > rb + HEAD_H / 2
            if under and ok(t, r_in):
                rb = r_in
            elif ok(t, r_out):
                rb = r_out
            else:
                return -th, gmin
        th = t
        gmin = min(gmin, head_at(th, rb).distance(R))
    return None, gmin


def hex_play():
    """육각(마주 보는 변 {HEX_AF})이 크랭크 육각 구멍(+0.4) 안에서 돌 수 있는 각(도, 한쪽)"""
    hole = hex_key_plan(HEX_GAP / 2)
    return min(_first(lambda d: rot2(hex_key_plan(), sg * d).difference(hole).area > 1e-6, 0.0, 15.0) for sg in (-1.0, 1.0))


def key_ways():
    """크랭크를 60° 씩 돌려 끼울 때 육각 + 턱이 크랭크 구멍에 들어가는 방향의 수(실제 윤곽으로)"""
    hole = hex_key_plan(HEX_GAP / 2)
    return [k for k in range(6) if rot2(hex_key_plan(), 60.0 * k).difference(hole).area < 1e-6]


# ═════════════════ 크랭크가 앞으로 빠지지 않음 ═════════════════
SHIFT = (K.TURN_D - K.SKEWER_D) / 2 + 0.01      # 크랭크가 꼬치 둘레에서 옆으로 비껴날 수 있는 양(입술 구멍이 막아요)


@lru_cache(None)
def crank_hold():
    """입체를 실제로 앞으로 옮겨 봐요(원판 12자세, 옆으로 비껴난 9자리).
    돌려줌: (놀음만큼만 갔을 때 고리와 겹침의 최댓값, 더 앞으로 갈 때 크랭크와 고리 겹침의 최솟값, 래칫이 크랭크 쪽으로 갈 때 겹침의 최솟값)"""
    ring = statics()["ring2"]
    gap = Z_R2[0] - Z_LIP1
    offs = [(0.0, 0.0)] + [(SHIFT * math.cos(a * DEG), SHIFT * math.sin(a * DEG)) for a in range(0, 360, 45)]
    free, stop, rat = 0.0, 1e9, 1e9
    for th in range(0, 360, 30):
        kr = crank_world(float(th))
        for o in offs:
            free = max(free, vol(kr.translate((*o, gap - 0.02)) ^ ring))
            stop = min([stop] + [vol(kr.translate((*o, gap + d)) ^ ring) for d in (0.1, 0.3, 0.6, 1.0, 1.5, 2.0, 3.0)])
        rat = min([rat] + [vol(a_world(A_REST).translate((0.0, 0.0, Z_K[0] - Z_A[1] + gap + d)) ^ kr.translate((0.0, 0.0, gap))) for d in (0.3, 1.0, 2.0, 4.0)])
    return free, stop, rat


def oop_compliance(pts, ts, b, P):
    """굽은 띠의 P 점을 앞뒤(띠의 폭 방향)로 1 N 밀 때 (움직이는 양 mm, 가장 큰 응력 N/mm²): 굽힘 + 비틀림"""
    pts, ts = np.asarray(pts, float), np.asarray(ts, float)
    d = pts[1:] - pts[:-1]
    ds = np.linalg.norm(d, axis=1)
    tau = d / ds[:, None]
    r = np.asarray(P) - (pts[1:] + pts[:-1]) / 2
    t = (ts[1:] + ts[:-1]) / 2
    mb = (r * tau).sum(axis=1)
    mt = r[:, 0] * tau[:, 1] - r[:, 1] * tau[:, 0]
    jt = b * t ** 3 / 3.0 * (1.0 - 0.63 * t / b)
    sig = np.sqrt((np.abs(mb) * 6.0 / (t * b * b)) ** 2 + 3.0 * (3.0 * np.abs(mt) / (b * t * t)) ** 2)
    return float(((mb ** 2 / (E_PLA * t * b ** 3 / 12.0) + mt ** 2 / (G_PLA * jt)) * ds).sum()), float(sig.max())


@lru_cache(None)
def crank_pull():
    """손 10 N 으로 손잡이 꼬치 끝을 앞으로 당기거나 옆으로 밀 때 앞 고리가 받는 힘.
    크랭크는 입술 구멍(꼬치)과 육각(원판 관)에서 놀음만큼 기울고, 꼬치도 휘어요. 그만큼 기울어 고리에 닿은 채 뒤쪽이 단단한 것에 닿으면 지렛대가 되어
    고리가 받는 힘이 커져요. 그래서 다 기운 크랭크를 입체로 놓고 뒤에 무엇이 닿는지 봐요(원판은 뒤 고리까지, 래칫은 원판까지 물러난 채).
    센 스프링에는 닿을 수 있어요: 되미는 힘은 지렛대로 셈한 값과 스프링이 휘는 만큼의 힘 중 작은 쪽이에요."""
    tip = Z_PAD1 - HANDLE_DEPTH + SK_H
    play = (2 * SHIFT + HEX_GAP / 2) / (Z_LIP1 - Z_K[0])
    ei = E_BAM * math.pi * K.SKEWER_D ** 4 / 64
    zs = np.linspace(0.0, Z_HEX1, 60)
    bend = HAND * float(np.mean([math.hypot(tip - z, R_HANDLE) for z in zs])) * Z_HEX1 / ei
    phi = play + bend
    ring = ring_solid(0.0, 0.0, Z_R2[0], 2.0)
    z_c = Z_LIP1
    drop = (Z_D0 - Z_R1[1])
    tube = cyl_z(0, 0, Z_D0, Z_TUBE1, TUBE_R, 96).translate((0.0, 0.0, -drop))
    rat = a_solid_local().translate((0.0, 0.0, -(Z_A[0] - Z_PL1)))
    post = K.prism(mv2(post_plan(), -OX, -OY), *Z_POST)
    cpts, cts = c_line()
    keep = [0] + [i for i in range(1, len(cpts)) if math.dist(cpts[i], cpts[i - 1]) > 1e-6]     # 이은 자리의 겹친 점은 빼요
    cpts, cts = np.asarray([cpts[i] for i in keep]), [cts[i] for i in keep]
    psi = psi_rest(A_REST)
    comp = [oop_compliance(cpts[:i + 1], cts[:i + 1], C_WIDTH, cpts[i]) for i in range(2, len(cpts))]
    ca, sa = math.cos(psi), math.sin(psi)
    wp = np.array([(QX + (x - QX) * ca - (y - QY) * sa, QY + (x - QX) * sa + (y - QY) * ca) for x, y in cpts[2:]])
    hard, n_sp, s_sp, dmax, n_ring = 0.0, 0.0, 0.0, 0.0, HAND
    foot = crank_plan().union(Point(*pol(R_HANDLE, K_DEG)).buffer(PAD_R, 64)).buffer(max(C_T1, C_TQ) / 2)
    h_side = tip - Z_CONE[1]                                              # 옆으로 미는 힘은 먼저 입술 구멍(꼬치)이 받아요
    rf = K.RING_OD / 2

    def tilt(m, k, dz=0.0):
        """k 도 쪽이 앞으로 들리게 입술 가운데 둘레로 phi 만큼 기울임"""
        return m.translate((0.0, 0.0, -z_c)).rotate((0.0, 0.0, -float(k))).rotate((0.0, -phi / DEG, 0.0)).rotate((0.0, 0.0, float(k))).translate((0.0, 0.0, z_c + dz))
    lo, hi = -1.0, 1.5                                                    # 앞 고리에 닿을 때까지 앞으로(입술은 둥글어서 어느 쪽으로 기울어도 같아요)
    for _ in range(12):
        md = (lo + hi) / 2
        if vol(tilt(crank_local(), 0, md) ^ ring) > 1e-3:
            hi = md
        else:
            lo = md
    for th in range(0, 360, 15):
        kr, fp = rotz(crank_local(), -float(th)), rot2(foot, -float(th))
        ids = [i for i, w in enumerate(wp) if fp.contains(Point(*w))]
        hp = np.array(pol(R_HANDLE, K_DEG - th))
        for k in range(0, 360, 15):
            u = np.array((math.cos(k * DEG), math.sin(k * DEG)))
            if th % 30 == 0:
                m = tilt(kr, k, lo)
                hard = max(hard, vol(m ^ tube), vol(m ^ rat), vol(m ^ post))
            for i in ids:
                q, (c, s1) = wp[i], comp[i]
                back = z_c + lo - (z_c - Z_K[0]) * math.cos(phi) + float(q @ u) * math.sin(phi)      # 그 자리에서 크랭크 뒷면의 높이
                d = Z_C[1] - back
                if d <= 0:
                    continue
                # 앞으로 당기는 힘·옆으로 미는 힘, 고리(축에서 rf, u 쪽), 스프링(q)의 균형. 당기는 몫과 옆으로 미는 몫을 가장 나쁘게 섞어요
                rq = float(np.linalg.norm(q))
                e = -q / rq
                ue, up = float(u @ e), abs(float(u[0] * e[1] - u[1] * e[0]))
                A, B = (float(hp @ e) - rf * ue) / (rq + rf * ue), h_side / (rq + rf * ue)
                F = HAND                                                  # 고리가 u 쪽 옆에서 받으니, 옆 힘의 한 몫(sp)은 그 비스듬한 몫을 맞추는 데 쓰여야 균형이 돼요
                for _ in range(6):
                    lev = F * math.hypot(A, B)
                    sp = (F * abs(A) / math.hypot(A, B) + lev) * rf * up / h_side
                    F = math.sqrt(max(0.0, HAND ** 2 - sp ** 2))
                lev = F * math.hypot(A, B)
                soft = d / (c + (rq + rf) ** 2 * Z_HEX1 / ei)          # 스프링과 휘는 꼬치가 나눠 휘어요
                push = min(lev, soft)
                n_sp, s_sp, dmax = max(n_sp, push), max(s_sp, push * s1), max(dmax, d)
                n_ring = max(n_ring, min(F * math.hypot(1 + A, B), HAND + soft))
    # 단단한 길의 응력: 손잡이 팔 뿌리(층 안), 원판 관 끝 육각 뿌리(층을 가로질러)
    s_arm = HAND * math.hypot(R_HANDLE - K_HUB_R, 0.0) / (K_ARM_W * (Z_K[1] - Z_K[0]) ** 2 / 6.0)
    w_hex = (0.06014 * HEX_AF ** 4 - math.pi * K.TURN_D ** 4 / 64) / (HEX_AF / math.sqrt(3))
    s_hex = HAND * math.hypot(tip - Z_TUBE1, R_HANDLE) / w_hex
    s_lip = n_ring / (math.pi * K.RING_OD * LIP_T)
    s_sk = HAND * math.hypot(tip, R_HANDLE) / (math.pi * K.SKEWER_D ** 3 / 32)
    return dict(phi=phi, play=play, hard=hard, spring=n_sp, spring_s=s_sp, spring_d=dmax, ring=n_ring, arm=s_arm, hex=s_hex, lip=s_lip, sk=s_sk)


def eps_of(a):
    """래칫 각 a 에서 센 스프링 끝(각 TIP_DEG)이 바로 시계 쪽 절벽에서 떨어진 각"""
    return (TIP_DEG - a) % PITCH


def free_gap(off=(0.0, 0.0)):
    """밀지 않는 동안(창 밖) 풀린 머리와 센 스프링·래칫 사이 가장 가까운 틈(mm)"""
    a = A_REST
    C, R = c_at(psi_rest(a, off), off), ratchet_at(a)
    g = 99.0
    for t in np.arange(0.0, 360.0, 1.0):
        u = _u_of(t)
        if -25.0 < u < 80.0:
            continue
        H = head_at(t, RB_FREE, off)
        g = min(g, H.distance(C), H.distance(R))
    return g


@lru_cache(None)
def ins_spread():
    """받침을 끼울 때 센 스프링을 벌려야 하는 각: 래칫이 한 이 안의 어느 각에 있어도 센 스프링이 래칫에 안 닿는 휨. (래칫 각들, 휨, 쉬는 자리보다 끝을 더 벌리는 양 mm)"""
    a_list = tuple(A_REST + d for d in np.arange(0.0, PITCH, 0.5))
    p_ins = max(psi_rest(a) for a in a_list) + 0.003
    return a_list, p_ins, tip_preload_disp(p_ins) - tip_preload_disp(psi_rest(A_REST))


def check():
    rows = []
    # ── 자리 ──
    ok_pos = K.name_of(OX, OY) == HOLE_O and all(K.name_of(*K.hole(h)) == h for h in POST_HOLES)
    shift = math.hypot(OX - M_O[0], OY - M_O[1])
    rows.append(K.row("축과 받침 자리가 뒤판 구멍 위", ok_pos and shift < 8.0,
                      f"바퀴 축 {HOLE_O}({OX:.0f}, {OY:.0f}) — 3D 모델의 바퀴 중심({M_O[0]:.0f}, {M_O[1]:.0f})에서 {shift:.1f} mm 옮겼어요(가장 가까운 구멍). "
                      f"구동 원판과 래칫 바퀴는 같은 축에 있어요(래칫은 원판의 관 위에서 돌아요, 3D 모델과 같음). "
                      f"고정 받침은 {POST_HOLES[0]}·{POST_HOLES[1]} 꼬치 두 개에 걸려요. 센 스프링 뿌리 자리는 3D 모델과 같게 바퀴 중심에서 ({QX:.2f}, {QY:.2f})"))
    # ── 여러 바퀴: 한 바퀴에 한 이 ──
    tr = simulate(3.0, 0.5)
    pt = _per_turn(tr)
    ok_n = len(pt) == 3 and all(abs(g - PITCH) < 0.15 and n == 1 for g, n in pt)
    rows.append(K.row("원판 한 바퀴에 래칫 바퀴는 정확히 한 이(36°), 세 바퀴 내리", ok_n,
                      "실제 윤곽(래칫 이 10개, 걸쇠 머리, 센 스프링)을 0.5° 씩 돌려 풀었어요: 바퀴마다 래칫이 간 각 "
                      + ", ".join(f"{g:.2f}°(움직인 구간 {n}번)" for g, n in pt)
                      + f". 쉴 때는 래칫의 곧은 면(절벽)이 센 스프링 끝을 {EPS_REST:.1f}° 지나 서 있어요(3D 모델 4.6°)"))
    # ── 미는 구간 ──
    push = [st[0] for st in tr if st[4] and st[0] < 360.0]
    rb_push = min(st[2] for st in tr if st[4])
    first = next(st for st in tr if st[4])
    depth0 = R_TIP - first[2]
    rows.append(K.row("걸쇠 머리가 래칫 이 사이에 깊게 들어가 밀어요(턱이 아니라 이 하나)", push and depth0 >= 2.0 and 15.0 <= max(push) - min(push) <= 60.0,
                      f"원판 {min(push):.1f}°~{max(push):.1f}° 에서 머리가 래칫을 밀어요({max(push) - min(push):.1f}° 동안, 나머지 {360 - (max(push) - min(push)):.0f}° 는 래칫이 서 있어요). "
                      f"밀기 시작할 때 머리 아랫면이 축에서 {first[2]:.2f} mm(이끝 {R_TIP:g}, 이뿌리 {R_ROOT:g}): 이끝보다 {depth0:.2f} mm 안쪽으로 걸려요. 미는 동안 가장 깊을 때 {rb_push:.2f} mm"))
    # ── 입체 겹침(쌍마다) ──
    S = statics()
    worst = {}
    n_state = [0]

    def pairs(st, tag=""):
        mv = movers(st)
        names = list(mv)
        n_state[0] += 1
        for i, x in enumerate(names):
            for y in names[i + 1:]:
                k = f"{NM[x]}–{NM[y]}"
                if _near(mv[x], mv[y]):
                    v = vol(mv[x] ^ mv[y])
                    if v > worst.get(k, (-1.0,))[0]:
                        worst[k] = (v, st[0])
                else:
                    worst.setdefault(k, (0.0, st[0]))
            for kk, s in S.items():
                k = f"{NM[x]}–{SN[kk]}"
                if _near(mv[x], s):
                    v = vol(mv[x] ^ s)
                    if v > worst.get(k, (-1.0,))[0]:
                        worst[k] = (v, st[0])
                else:
                    worst.setdefault(k, (0.0, st[0]))
    for st in tr:
        if st[0] >= 360.0:
            break
        u = _u_of(st[0])
        if (-25.0 < u < 80.0) or int(round(st[0] * 2)) % 12 == 0:
            pairs(st)
    bad = {k: v for k, v in worst.items() if v[0] >= 1e-3}
    big = max(worst.items(), key=lambda kv: kv[1][0])
    rows.append(K.row("부품 겹침 0(실제 입체, 부품 쌍마다 따로, 한 바퀴)", not bad,
                      f"걸쇠 머리가 움직이는 원판 −80°~25° 쯤은 0.5° 마다, 나머지는 6° 마다 모두 {n_state[0]}자세에서 움직이는 다섯(원판, 래칫, 받침 + 센 스프링, 크랭크, 손잡이 꼬치)끼리 "
                      f"그리고 뒤판·바닥판·꼬치 셋·고리 넷과 {len(worst)}쌍을 따로 쟀어요. 가장 큰 겹침 {big[1][0]:.5f} mm³({big[0]}, 원판 {big[1][1]:.1f}°)"
                      + ("" if not bad else ". 겹침: " + ", ".join(f"{k} {v[0]:.4f}" for k, v in bad.items()))))
    # ── 꼬치 놀이 ±0.3 ──
    offs = [(0.3, 0.0), (-0.3, 0.0), (0.0, 0.3), (0.0, -0.3)]
    res = []
    for o in offs:
        t2 = simulate(2.0, 1.0, off=o)
        pp = _per_turn(t2)
        res.append((o, pp, free_gap(o), eps_of(t2[-1][1])))
    ok_off = all(len(pp) == 2 and abs(pp[1][0] - PITCH) < 0.3 and abs(pp[0][0] - PITCH) < 2.0 and all(n == 1 for _, n in pp) and g > 0.2 and 0.5 < e < FLAT - 0.5 for o, pp, g, e in res)
    rows.append(K.row("꼬치가 놀아 축이 ±0.3 mm 어긋나도 한 바퀴에 한 이", ok_off,
                      "원판·래칫 축을 고정 받침(센 스프링)에 대해 위아래·좌우로 0.3 mm 옮기고(머리와 래칫 사이도 같은 양 어긋나게) 두 바퀴씩 풀었어요: "
                      + "; ".join(f"({o[0]:+.1f}, {o[1]:+.1f}) 첫 바퀴 {pp[0][0]:.2f}°, 둘째 {pp[1][0]:.2f}°, 쉴 때 센 스프링 끝이 곧은 면에서 {e:.1f}°, 창 밖 틈 {g:.2f} mm" for o, pp, g, e in res)
                      + f". 쉴 때 센 스프링 끝은 늘 곧은 면 뒤 평평한 자리({FLAT:g}°) 안에 얹혀요"))
    # ── 힘: 휨 팔 ── (마찰 계수 0.3·0.4·0.5 모두에서 재요)
    kB, ctt, _, _ = leaf_k()
    lift, th_l, F_h, give_mm = approach_lift(tr)
    W = a_weight()
    W_D = d_weight()
    p0 = psi_rest(A_REST)
    d0 = tip_preload_disp(p0)
    Pt, nt = tip_point()
    ctip, _ = beam(*c_line_upto(0.0), C_WIDTH, Pt, nt)
    F_tip = d0 / ctip
    F_tip_min = (d0 - lift) / ctip
    beta = math.atan((R_TIP - R_ROOT) / (PITCH * DEG * C_R0))
    last = [st for st in tr if st[4] and st[0] < 360.0 and st[2] < RB_FREE - 0.01][-1]
    FB_rel = kB * (RB_FREE - last[2])
    sB_min = beam_load(*leaf_line(), B_WIDTH, leaf_P(), -kB * (RB_FREE - RB_MIN) * leaf_P() / np.linalg.norm(leaf_P())) + 0.0
    global MU
    mu0 = MU
    M = {}
    try:
        for mu in MU_SET:
            MU = mu
            F = [forces(st) for st in tr if -25.0 < _u_of(st[0]) < 80.0 and st[0] < 360.0]
            m = dict(sB=max(f["sB"] for f in F), sC=max(f["sC"] for f in F), Tw=max(f["Twall"] for f in F),
                     FC=max(f["FC"] for f in F), Fp=max(f.get("Fpush", 0.0) for f in F), T=max(f["T"] for f in F))
            # 머리 기둥(앞뒤로 선 기둥, 층 사이로 굽혀요): 미는 힘이 앞쪽 z 12, 받침벽이 뒤쪽 z 4.5 에서
            m["s_head"] = m["T"] * ((Z_A[0] + Z_A[1]) / 2 - (Z_D0 + Z_PL1) / 2) / (HEAD_H * HEAD_W ** 2 / 6.0)
            m["drag"] = mu * W * A_BORE_R
            m["hold"] = F_tip_min * C_R0 * math.tan(beta + math.atan(mu))
            # 놓을 때: 센 스프링이 머리를 떠난 뒤 판스프링 힘이 머리 양옆(받침벽 또는 크랭크 홈, 그리고 래칫 절벽)의 마찰을 이겨야 머리가 튀어나와요.
            # 머리 옆을 누르는 힘 = 래칫을 끄는 힘 + 원판을 끄는 힘(크랭크 홈이 머리를 밀 때)
            F_side = mu * W * A_BORE_R / R_ROOT + mu * W_D * K.TURN_D / 2 / (RB_FREE + HEAD_H / 2)
            m["need_rel"] = mu * 2.0 * F_side + 1e-9
            M[mu] = m
    finally:
        MU = mu0
    sB = max(m["sB"] for m in M.values())
    sC = max(m["sC"] for m in M.values())
    s_head = max(m["s_head"] for m in M.values())
    ok_s = sB < SIG_OK and sB_min < SIG_OK and sC < SIG_OK and s_head < 8.0
    m4 = M[0.4]
    rows.append(K.row(f"휨 팔 응력 {SIG_OK:g} N/mm² 아래(판스프링·센 스프링, 결이 팔을 따라 눕게 뽑아요, 마찰 계수 0.3~0.5)", ok_s,
                      f"판스프링 두께 {B_T:g}·폭 {B_WIDTH:g} mm, 걸쇠까지 {LEAF_SPAN:g}° 의 둥근 띠: 머리 자리 굳기 {kB:.4f} N/mm. 한 바퀴 동안 가장 큰 응력 {sB:.1f} N/mm²(머리를 바깥으로 미는 힘 + 받침벽 틈 {WALL_GAP:g} mm 를 닫는 동안의 뒤로 미는 힘), "
                      f"머리가 이뿌리보다 1 mm 안({RB_MIN:g})까지 눌려도 {sB_min:.1f}. 센 스프링(두께 {C_T0:g}~{C_TQ:g}, 폭 {C_WIDTH:g}): 머리를 누르는 힘 최대 {m4['FC']:.2f} N, 응력 최대 {sC:.1f} N/mm²"
                      f"(마찰 0.3·0.4·0.5 에서 " + "·".join(f"{M[mu]['sC']:.1f}" for mu in MU_SET) + "). "
                      f"쉴 때(늘 눌려 있는 자세) 센 스프링 응력 {rest_sC():.1f} N/mm². "
                      f"머리를 뒤로 미는 힘(래칫을 미는 힘 최대 {m4['Fp']:.2f} N + 센 스프링과의 마찰)은 원판 판의 받침벽이 받아요(최대 {m4['Tw']:.2f} N). 머리 기둥 굽힘 {s_head:.1f} N/mm²(층 사이 8 이하)"))
    # ── 힘: 누르는 힘이 마찰을 3배 넘게 ──
    ok_f = d0 >= 3.0 * lift and depth0 >= 3.0 * give_mm and all(m["hold"] >= 3.0 * m["drag"] and FB_rel >= 3.0 * m["need_rel"] for m in M.values())
    rows.append(K.row("누르는 힘이 이겨야 할 힘의 3배 이상(계산식: 굽은 외팔보 처짐, 마찰 계수 0.3·0.4·0.5 모두)", ok_f,
                      f"① 쉴 때 센 스프링 끝은 뽑은 모양보다 {d0:.2f} mm 휘어 래칫 등을 {F_tip:.2f} N 으로 눌러요. 머리가 판스프링 힘({F_h:.2f} N, 원판 {th_l:.0f}°)으로 센 스프링 가운데를 밀어 올리면 끝이 {lift:.2f} mm 들려요: "
                      f"미리 휜 양이 {d0 / max(lift, 1e-9):.1f}배라 끝은 래칫에서 떨어지지 않아요(남는 힘 {F_tip_min:.2f} N). "
                      f"② 원판 관이 래칫 구멍 속에서 돌며 래칫을 끄는 마찰(래칫 {W * 1000 / 9.81:.1f} g) — 센 스프링 끝이 이 등을 누르는 힘으로 래칫을 잡는 힘(비탈 {math.degrees(beta):.0f}° + 마찰)의 배수: "
                      + ", ".join(f"마찰 {mu:g} 에서 {M[mu]['hold']:.2f}/{M[mu]['drag']:.3f} N·mm = {M[mu]['hold'] / M[mu]['drag']:.0f}배" for mu in MU_SET) + ". "
                      f"③ 머리를 놓을 때: 판스프링이 머리를 바깥으로 미는 힘 {FB_rel:.3f} N, 머리 양옆 마찰(래칫과 원판({W_D * 1000 / 9.81:.0f} g)을 끄는 힘에서) "
                      + ", ".join(f"{M[mu]['need_rel']:.4f} N({FB_rel / M[mu]['need_rel']:.0f}배)" for mu in MU_SET) + ". "
                      f"④ 센 스프링이 머리에 밀려 물러나는 양 {give_mm:.2f} mm — 머리가 걸리는 깊이 {depth0:.2f} mm 의 1/{depth0 / max(give_mm, 1e-9):.1f}"))
    # ── 센 스프링이 무르게 뽑혀도(물러남 3배) ──
    gr = give_rad(tr)
    t3 = simulate(2.0, 1.0, give=3.0 * gr)
    p3 = _per_turn(t3)
    e3 = eps_of(t3[-1][1])
    ok_g = len(p3) == 2 and all(abs(g - PITCH) < 0.3 and n == 1 for g, n in p3[1:]) and 0.5 < e3 < FLAT - 0.5
    rows.append(K.row("센 스프링이 머리 힘에 물러나는 양의 3배만큼 들려 있어도 한 바퀴에 한 이", ok_g,
                      f"센 스프링을 {3 * gr * 1000:.1f}/1000 라디안({3 * give_mm:.2f} mm 쯤) 들어 올린 채 두 바퀴: " + ", ".join(f"{g:.2f}°" for g, _ in p3)
                      + f". 첫 바퀴는 머리가 일찍 튀어나와 쉬는 자리가 옮겨 가고(센 스프링 끝이 곧은 면에서 {e3:.1f}°, 평평한 자리 {FLAT:g}° 안), 그다음부터 36°"))
    # ── 거꾸로 ──
    jam, g_rev = reverse_jam()
    play = hex_play()
    r_head = RB_FREE + HEAD_H / 2
    d_tan = SLOT_GAP + play * DEG * r_head                       # 판스프링 끝이 접선으로 휠 수 있는 가장 큰 양(홈 틈 + 육각 놀이)
    rh_ = leaf_P() / np.linalg.norm(leaf_P())
    th_ = np.array((-rh_[1], rh_[0]))
    s_tan = max(beam_load(*leaf_line(), B_WIDTH, leaf_P(), sg * th_ * (d_tan / ctt) - kB * (RB_FREE - rr) * rh_) for sg in (-1.0, 1.0) for rr in (RB_FREE, RB_MIN))
    z_c, z_k = (Z_C[0] + Z_C[1]) / 2, (Z_K[0] + Z_K[1]) / 2
    f_lim = 8.0 * (HEAD_H * HEAD_W ** 2 / 6.0) / (z_k - z_c)    # 머리 기둥이 층 사이 8 N/mm² 에 닿는 힘(센 스프링이 z {z_c}, 크랭크 홈이 z {z_k} 에서 밀어요)
    slot_len = RB_FREE + POCKET_GAP + HEAD_H + 0.6 - (RB_MIN - 0.8)
    s_wall = f_lim * slot_len / 8.0 / ((Z_K[1] - Z_K[0]) * SLOT_WALL ** 2 / 6.0)
    hand_lim = f_lim * r_head / R_HANDLE
    ok_rev = jam is not None and g_rev > 0.3 and s_tan < SIG_OK and s_wall < 20.0 and hand_lim >= 15.0
    rows.append(K.row("거꾸로(반시계) 돌리면: 래칫은 서 있고, 원판이 한 바퀴쯤 가서 단단히 막혀요(학생 글에 적음)", ok_rev,
                      f"쉬는 자리에서 원판을 반시계로 돌리면 래칫은 센 스프링 끝이 곧은 면을 막아 움직이지 않아요. 머리는 센 스프링 바깥쪽을 따라 {jam:.0f}° 쯤 가다가(그동안 래칫과 가장 가까운 틈 {g_rev:.2f} mm) "
                      f"센 스프링 바깥 가장자리에 막혀요(머리가 원판 틈 끝까지 밀려나도 못 지나가요). 이때 머리를 미는 것은 크랭크의 홈이라(머리 양옆 틈 {SLOT_GAP:g} mm) 얇은 판스프링은 "
                      f"홈 틈과 육각·턱 놀이(±{play:.1f}°)만큼, {d_tan:.2f} mm 만 옆으로 휘어요: 머리가 가장 깊이 눌린 때와 겹쳐도 {s_tan:.1f} N/mm². 머리 기둥이 층 사이 8 N/mm² 에 닿는 힘은 {f_lim:.0f} N(손잡이에서 약 {hand_lim:.0f} N), 그때 크랭크 홈 옆 살 {s_wall:.1f} N/mm². "
                      f"학생 글에 「막히면 멈추고 시계 방향으로 돌려요」라고 적었어요"))
    # ── 살 두께 ──
    plate_rigid = d_plate_plan().union(block_plan()).union(wall_plan().intersection(Point(0, 0).buffer(D_R))).buffer(0)
    plans = dict(원판판=plate_rigid, 래칫=a_plan(), 크랭크=crank_plan(), 받침=post_plan().difference(unary_union([K.fit_hole(*K.hole(h)) for h in POST_HOLES])))
    thin = {k: K.D.thin_area(g, K.MIN_WALL) for k, g in plans.items()}
    mw = {k: K.min_wall(g) for k, g in plans.items()}
    walls = dict(머리폭=HEAD_W, 받침벽=WALL_W, 관벽=TUBE_R - K.TURN_D / 2, 래칫구멍둘레=A_WIN[0] - A_BORE_R, 래칫테=R_ROOT - A_WIN[1],
                 육각구멍둘레=K_HUB_R - (HEX_AF + HEX_GAP) / math.sqrt(3), 손잡이바닥=Z_PAD1 - Z_K[0] - HANDLE_DEPTH, 받침구멍바닥=Z_POST[1] - POST_DEPTH, 크랭크입술=LIP_T, 크랭크고깔벽=CONE_WALL * math.cos(45 * DEG),
                 손잡이구멍둘레=PAD_R - K.FIT_D / 2)
    wmin, wname = min(walls.values()), min(walls, key=walls.get)
    ok_w = wmin >= K.MIN_WALL and all(v < 2.0 for v in thin.values()) and all(v is None or v >= 2.0 for v in mw.values())
    rows.append(K.row("살 두께 2 mm 이상(휨 팔 둘은 위 응력으로 따로)", ok_w,
                      f"가장 얇은 곳 {wmin:.1f} mm({wname}). 두께 2 mm 미만 넓이: " + ", ".join(f"{k} {v:.2f} mm²" for k, v in thin.items())
                      + ". 구멍 사이 가장 가까운 곳: " + ", ".join(f"{k} {v:.1f} mm" for k, v in mw.items() if v is not None)
                      + f". 휨 팔: 판스프링 {B_T:g} mm, 센 스프링 {C_T0:g}~{C_TQ:g} mm"))
    # ── STL ──
    wt = {p["file"]: _watertight(p["make"]()) for p in PARTS}
    oh = {p["file"]: _overhang(p["make"]()) for p in PARTS}
    bed = {p["file"]: _bb(p["make"]()) for p in PARTS}
    ok_bed = all(b[2] > -1e-6 and b[3] - b[0] <= K.BED and b[4] - b[1] <= K.BED for b in bed.values())
    rows.append(K.row("STL 이 물샐틈없음(저장했다 다시 읽어 확인)", all(wt.values()), ", ".join(f"{f}: {'물샐틈없음' if v else '구멍 있음'}" for f, v in wt.items())))
    rows.append(K.row("서포트 없는 자세(뽑는 자세의 입체를 재서)", all(v < 3.0 for v in oh.values()) and ok_bed,
                      "바닥에서 떠 있는 아랫면 넓이: " + ", ".join(f"{f.replace('073-', '')} {v:.1f} mm²" for f, v in oh.items())
                      + ". 크기(가로·세로·높이): " + ", ".join(f"{f.replace('073-', '')} {b[3] - b[0]:.0f}·{b[4] - b[1]:.0f}·{b[5] - b[2]:.0f}" for f, b in bed.items())))
    # ── 손잡이 ──
    grip = HANDLE_DEPTH
    h_end = Z_PAD1 - HANDLE_DEPTH + SK_H
    hand_bad, hand_gap = 0.0, 99.0
    others = [S["board"], S["base"], S["skO"], S["ring2"], S["ring3"]] + [S["sk" + h] for h in POST_HOLES]
    for t in range(0, 360, 10):
        st = min(tr, key=lambda s: abs(s[0] - t))
        H = handle_world(float(t))
        mv = movers(st)
        for m in others + [mv["D"], mv["A"], mv["C"]]:
            if _near(H, m):
                hand_bad = max(hand_bad, vol(H ^ m))
    fg = 99.0                                                    # 손가락 원기둥(지름 16, 꼬치 끝 15 mm)에서 다른 부품까지(입체로, 15도마다)
    for t in range(0, 360, 15):
        x, y = pol(R_HANDLE, K_DEG - t, OX, OY)
        fing = cyl_z(x, y, h_end - FINGER_LEN, h_end, FINGER_D / 2, 48)
        for m in [S["board"], S["base"], S["skO"], S["ring3"], d_world(float(t), RB_FREE), rotz(crank_nose(), -float(t)).translate((OX, OY, 0.0))]:      # 꼬치를 물고 있는 돋을 자신은 빼요
            fg = min(fg, float(fing.min_gap(m, 60.0)))
    # 손가락 자리: 드러난 꼬치(z {Z_PAD1}~끝)에서 뒤판·바닥판·다른 부품까지
    exp0 = Z_PAD1
    lowest = OY - R_HANDLE - K.SKEWER_D / 2
    to_skO = R_HANDLE - K.SKEWER_D
    finger = min(exp0 - 0.0, lowest - K.BASE_TOP)
    ok_h = R_HANDLE >= 18.0 and grip >= 8.0 and h_end <= 60.0 and finger >= 12.0 and hand_bad < 1e-3 and exp0 - max(Z_PL1, Z_HEX1) >= 0.5 and to_skO >= 12.0 and fg >= 12.0
    rows.append(K.row("손잡이 규칙(물림 8 mm, 축에서 18 mm 이상, 끝이 60 mm 안, 손가락 자리 12 mm)", ok_h,
                      f"손잡이 꼬치 구멍이 축에서 {R_HANDLE:g} mm, 꼬치가 크랭크 돋을에 {grip:g} mm 물려요(막힌 구멍, 바닥 {Z_PAD1 - Z_K[0] - HANDLE_DEPTH:g} mm). "
                      f"꼬치 끝이 뒤판 앞면에서 {h_end:g} mm. 드러난 꼬치는 z {exp0:g} 부터라 뒤판에서 {exp0:g} mm, 가장 낮을 때 바닥판 윗면에서 {lowest - K.BASE_TOP:.0f} mm, 바퀴 축 꼬치 끝에서 {to_skO:.1f} mm. "
                      f"꼬치 끝 15 mm 를 감싼 지름 16 mm 손가락은 한 바퀴 내내 크랭크 가운데·고리·축 꼬치·원판·뒤판·바닥판에서 {fg:.1f} mm 넘게 떨어져요. "
                      f"36자세로 돌려 손잡이 꼬치와 다른 부품의 겹침 {hand_bad:.4f} mm³"))
    # ── 꼬치 길이·쌓기 ──
    zb = -K.BOARD_T - SK_BACK
    endO = zb + SK_O
    endP = zb + SK_POST
    ok_sk = all(x % 5 == 0 for x in (SK_O, SK_POST, SK_H)) and endO - Z_R3[1] >= 1.0 and endO <= 60.0 and endP <= POST_DEPTH + 1e-9 and POST_DEPTH - endP <= 1.0
    rows.append(K.row("꼬치 길이 5 mm 단위, 고리 앞으로 1 mm 이상", ok_sk,
                      f"바퀴 축 {SK_O} mm: 뒤판 뒤로 {SK_BACK:g}, 앞으로 {endO:g} mm(앞 고리들 앞 {endO - Z_R3[1]:g} mm). 받침 꼬치 {SK_POST} mm 둘: 뒤판 앞으로 {endP:g} mm(받침 구멍 깊이 {POST_DEPTH:g}), 손잡이 {SK_H} mm"))
    gaps = dict(고리_원판=Z_D0 - Z_R1[1], 판스프링_래칫=Z_A[0] - Z_B1, 래칫_크랭크=Z_K[0] - Z_A[1], 받침_크랭크=Z_K[0] - Z_POST[1], 크랭크_앞고리=Z_R2[0] - Z_LIP1, 육각끝_고깔=Z_CONE[0] - Z_HEX1)
    ov = dict(머리_래칫=min(Z_HEAD1, Z_A[1]) - max(Z_D0, Z_A[0]), 머리_센스프링=min(Z_HEAD1, Z_C[1]) - max(Z_D0, Z_C[0]), 센스프링_래칫=min(Z_C[1], Z_A[1]) - max(Z_C[0], Z_A[0]), 머리_크랭크홈=min(Z_HEAD1, Z_K[1]) - max(Z_D0, Z_K[0]))
    ok_z = all(v >= 0.5 - 1e-9 for v in gaps.values()) and all(v >= 5.0 for v in ov.values()) and Z_C[1] == Z_POST[1]
    rows.append(K.row("앞뒤 쌓기: 닿아 미는 곳은 같은 높이, 도는 면끼리는 0.5 mm 이상 띄움", ok_z,
                      f"원판 판 z {Z_D0:g}~{Z_PL1:g}(판스프링 ~{Z_B1:g}, 머리·관 ~{Z_HEAD1:g}, 육각 ~{Z_HEX1:g}), 래칫 z {Z_A[0]:g}~{Z_A[1]:g}, 센 스프링 z {Z_C[0]:g}~{Z_C[1]:g}, 받침 z {Z_POST[0]:g}~{Z_POST[1]:g}, 크랭크 z {Z_K[0]:g}~{Z_K[1]:g}(돋을 ~{Z_PAD1:g}, 가운데 입술 ~{Z_LIP1:g}). "
                      f"같은 높이로 겹치는 두께: 머리와 래칫 {ov['머리_래칫']:g}, 머리와 센 스프링 {ov['머리_센스프링']:g}, 센 스프링과 래칫 {ov['센스프링_래칫']:g}, 머리와 크랭크 홈 {ov['머리_크랭크홈']:g} mm. 띄움: "
                      + ", ".join(f"{k.replace('_', '와 ')} {v:g}" for k, v in gaps.items()) + " mm"))
    # ── 크랭크가 앞으로 안 빠짐 ──
    fr, stp, rat_ = crank_hold()
    cp = crank_pull()
    catch = K.RING_OD / 2 - SHIFT - K.TURN_D / 2 - (K.TURN_D - K.SKEWER_D) / 2
    rows.append(K.row("크랭크와 래칫이 앞으로 안 빠져요(입체를 앞으로 옮겨 봄: 크랭크는 고리에, 래칫은 크랭크에 걸려요)", fr <= 0.01 and stp > 0.3 and rat_ > 0.3 and catch >= 1.0,
                      f"크랭크 앞 구멍 Ø{K.TURN_D:g} 이 고리 바깥 Ø{K.RING_OD:g} 보다 작아요. 크랭크는 고리까지 {Z_R2[0] - Z_LIP1:.1f} mm 만 놀고(그때 겹침 {fr:.4f} mm³), 0.1~3 mm 더 가면 12자세·옆으로 비껴난 9자리 모두에서 "
                      f"고리와 {stp:.1f} mm³ 넘게 겹쳐요. 옆으로 다 비껴나도 고리가 입술을 {catch:.1f} mm 물어요. 래칫이 앞으로 가면 크랭크와 {rat_:.0f} mm³ 넘게 겹쳐요"))
    rows.append(K.row(f"손잡이를 {HAND:g} N 으로 당기거나 밀어도 고리와 축 꼬치가 안 미끄러져요(끼운 자리 하나에 {PEG_PULL / 1.1:.1f} N, 앞 고리 둘 · 뒤판 구멍과 뒤 고리로 {2 * PEG_PULL / 1.1:.1f} N 아래), 힘이 지나는 곳도 버텨요",
                      cp["ring"] <= 2 * PEG_PULL / 1.1 / 1.1 and cp["hard"] <= 0.01 and cp["arm"] < LIM_P and cp["hex"] < LIM_X and cp["lip"] < LIM_X and cp["spring_s"] < SIG_OK and cp["sk"] < 60.0 / 1.1,
                      f"크랭크는 입술 구멍과 육각의 놀음({cp['play'] / DEG:.1f}°)에 꼬치 휨까지 더해 {cp['phi'] / DEG:.1f}° 까지 기울어요. 그렇게 기울어 고리에 닿은 입체를 원판 12자세·24방향으로 놓아 보면 뒤쪽은 원판 관·래칫·받침에 안 닿아서"
                      f"(겹침 {cp['hard']:.4f} mm³) 단단한 지렛대가 되지 않아요. 센 스프링에는 닿아서 최대 {cp['spring']:.1f} N 으로 되밀려요(센 스프링 응력 {cp['spring_s']:.1f}). "
                      f"그래서 앞 고리들이 받는 힘은 최대 {cp['ring']:.1f} N 이고 한 개의 한도를 넘어서 고리를 둘 끼웠어요. 이 힘은 축 꼬치를 앞으로 당기니 뒤판 뒤에도 고리를 끼웠어요. 응력: 손잡이 팔 뿌리 {cp['arm']:.1f}(한도 {LIM_P:.1f}), 관 끝 육각 뿌리 {cp['hex']:.1f}, 입술 {cp['lip']:.1f}(한도 {LIM_X:.1f}) N/mm². "
                      f"축 꼬치 뿌리 휨 {cp['sk']:.0f} N/mm²(한도 {60.0 / 1.1:.0f}, n058 의 낮게 잡은 대나무 강도 60 나누기 1.1)"))
    # ── 조립: 센 스프링을 벌려 받침을 끼우기(받침은 앞에서 꼬치 둘을 따라 밀어 넣어요 — 센 스프링은 래칫·걸쇠 머리와 같은 앞뒤 높이를 지나요) ──
    a_list, p_ins, spread = ins_spread()
    C_ins = c_at(p_ins)
    H_set = head_at(TH_SET, RB_FREE)
    clr_A = min(C_ins.distance(ratchet_at(a)) for a in a_list)
    clr_H = C_ins.distance(H_set)
    Pt_, nt_ = tip_point()
    ctip_, _ = beam(*c_line_upto(0.0), C_WIDTH, Pt_, nt_)
    d_ins = tip_preload_disp(p_ins)
    s_ins = beam_load(*c_line_upto(0.0), C_WIDTH, Pt_, d_ins / ctip_ * nt_)
    # 오래 안 쓸 때 받침을 앞으로 빼 두는 자세(걸쇠 머리가 축 오른쪽): 크랭크·손잡이 꼬치가 받침 + 센 스프링 앞을 막지 않는지
    th_s = TH_SET
    k_xy = mv2(rot2(crank_plan().union(Point(*pol(R_HANDLE, K_DEG)).buffer(PAD_R, 64)), -th_s), OX, OY)
    cp_xy = c_world_plan(p_ins).union(post_plan())
    clr_K = k_xy.distance(cp_xy)
    ok_ins = clr_A > 0.0 and clr_H > 1.0 and s_ins < SIG_OK and Z_POST[0] >= -1e-9 and clr_K > 0.5
    rows.append(K.row("조립: 센 스프링 끝을 벌려 받침을 밀어 넣는 길이 막히지 않아요", ok_ins,
                      f"래칫이 어느 각(0.5° 씩 한 이 내내)에 있어도, 센 스프링 끝을 쉬는 자리보다 {spread:.1f} mm 더(뽑은 모양에서 {d_ins:.1f} mm) 벌리면 받침을 앞에서 뒤판까지 밀어 넣는 동안 "
                      f"센 스프링이 래칫 이와 {clr_A:.2f} mm, 걸쇠 머리(축 오른쪽)와 {clr_H:.1f} mm 떨어져 지나가요(모두 앞뒤로 곧은 기둥 모양이라 앞모습으로 재요). 그때 센 스프링 응력 {s_ins:.1f} N/mm². "
                      f"오래 안 쓸 때 받침을 앞으로 빼는 길: 걸쇠 머리를 축 오른쪽에 두면 크랭크(손잡이 돋을 포함)와 벌린 센 스프링·받침 사이가 앞모습으로 {clr_K:.1f} mm 떨어져 있어요"))
    ways = key_ways()
    rows.append(K.row("크랭크는 한 방향으로만 끼워져요(육각 + 작은 턱)", ways == [0],
                      f"관 앞끝 육각 한 변에 폭 {KEY_W:g} mm 턱이 있고, 크랭크 구멍에는 그 홈이 하나뿐이에요. 크랭크를 60° 씩 돌려 여섯 방향으로 대 보면 들어가는 방향 {len(ways)}개"
                      f"(크랭크 홈이 걸쇠 머리를 잡는 방향). 턱 끝은 축에서 {math.hypot(KEY_R, KEY_W / 2):.2f} mm 라 래칫 구멍(반지름 {A_BORE_R:g})을 지나 끼울 수 있어요"))
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and A_BORE_R - TUBE_R >= 0.2 - 1e-9,
                      f"원판 축 구멍 Ø{K.TURN_D}(도는 구멍), 뒤판·받침·손잡이 구멍 Ø{K.FIT_D}(꼭 끼움), 꼬치 Ø{K.SKEWER_D}. 래칫 구멍 Ø{2 * A_BORE_R:g} 이 원판 관 Ø{2 * TUBE_R:g} 둘레를 돌아요. "
                      f"크랭크 뒤쪽 육각 구멍 {HEX_AF + HEX_GAP:g}(관 끝 육각 {HEX_AF:g}), 앞쪽 구멍 Ø{K.TURN_D}(고리 바깥 Ø{K.RING_OD:g} 보다 좁음)"))
    return rows


# ═════════════════ 학생 글 ═════════════════
_REV_DEG = reverse_jam()[0] or 0.0
_REV_TXT = f"{5 * round(_REV_DEG / 5):.0f}"
_SPREAD_TXT = f"{0.5 * math.ceil(ins_spread()[2] / 0.5 + 0.5):g}"   # 받침을 끼울 때 센 스프링 끝을 벌리는 양(mm, 0.5 단위로 넉넉히)

RING_TXT = "크랭크 앞쪽 구멍은 고리보다 좁아서, 고리가 크랭크를 막아 빠지지 않아요. 첫째 고리와 크랭크 사이는 종이 다섯 장 두께만큼 띄우고, 둘째 고리는 첫째 고리에 꼭 붙여요."
AX_TXT = (f"바퀴 축: {SK_O} mm 꼬치의 한쪽 끝에 2 mm 고리 1개를 끝까지 맞춰 끼워요. 이 꼬치를 {HOLE_O} 구멍에 뒤에서 앞으로 꼭 끼워 고리가 뒤판 뒷면에 닿게 해요. "
          "고리는 손잡이를 당겨도 꼬치가 앞으로 끌려 나오지 않게 해요. 앞쪽에서 2 mm 고리 1개를 더 끼워 뒤판 앞면까지 밀어 넣어요.")

GUIDE = dict(
    principle="손잡이로 구동 원판을 시계 방향으로 계속 돌리면, 래칫 바퀴는 원판이 한 바퀴 돌 때마다 이 하나(1/10 바퀴)만큼 툭 돌고 나머지 동안은 서 있어요. "
              "이렇게 돌다 서다를 되풀이하는 것을 간헐 회전이라고 해요. "
              "원판에는 얇게 휘는 판스프링이 붙어 있고, 그 끝에 걸쇠 머리가 달려 있어요. 걸쇠 머리는 판스프링 힘으로 늘 바깥쪽으로 나가려고 해요. "
              "고정 받침에서 뻗어 나온 센 스프링이 래칫 바퀴 위를 감싸듯 지나가는데, 원판이 돌다가 걸쇠 머리가 센 스프링 밑으로 들어가면 센 스프링이 머리를 래칫 이 사이로 눌러 넣어요. "
              "그러면 머리가 이의 곧게 선 면을 밀어 래칫 바퀴를 함께 끌고 가요. 머리가 센 스프링 끝을 지나면 판스프링이 펴지며 머리가 튀어나와 래칫 바퀴는 멈춰요. "
              "센 스프링 끝은 래칫 이 사이에 얹혀 있어서 래칫 바퀴가 거꾸로 돌지 못하게 막아요. "
              "(말 풀이: 래칫 = 이가 한쪽은 곧게 서고 다른 쪽은 비스듬해서 한 방향으로만 걸리는 톱니바퀴, 판스프링 = 얇은 띠가 휘었다 펴지며 힘을 내는 용수철, "
              "걸쇠 = 걸어서 끌고 가는 갈고리, 크랭크 = 축을 돌리는 손잡이 팔, 육각 = 여섯 모난 기둥이라 끼운 부품이 헛돌지 않아요. 이 육각에는 한쪽에 작은 턱이 있어서 크랭크가 한 방향으로만 끼워져요.)",
    steps=[
        f"꼬치를 잘라요: {SK_O} mm 1개, {SK_POST} mm 2개, {SK_H} mm 1개. 자른 끝은 사포로 다듬어요. 무대는 똑바로 세워 둬요.",
        AX_TXT,
        "구동 원판을 판이 뒤판 쪽, 가운데 관이 앞으로 오게 꼬치에 끼워요. 걸쇠 머리가 축의 오른쪽에 오게 돌려 둬요.",
        "래칫 바퀴를 원판의 관에 끼워요. 앞에서 볼 때 이의 곧게 선 면이 반시계 방향 쪽을 보게 해요(그림처럼 비스듬한 등은 시계 방향 쪽으로 낮아져요).",
        f"고정 받침: {POST_HOLES[0]}·{POST_HOLES[1]} 구멍에 {SK_POST} mm 꼬치를 하나씩 뒤에서 꼭 끼워 뒤로 {SK_BACK:g} mm 나오게 해요. "
        f"고정 받침에는 꼬치 구멍이 둘 있어요.",
        f"센 스프링 끝을 손가락으로 바깥쪽(래칫에서 먼 쪽)으로 {_SPREAD_TXT} mm 쯤 벌린 채 고정 받침의 구멍 둘을 꼬치에 맞춰 뒤판까지 밀어 넣어요. 손을 놓으면 센 스프링 끝이 래칫의 이 사이 평평한 자리에 얹혀요.",
        "크랭크를 원판 관 앞끝의 육각에 끼워요. 육각 한쪽의 작은 턱이 크랭크 구멍의 홈에 맞아야 들어가서 방향은 하나뿐이에요. 그러면 크랭크의 긴 홈(크랭크를 뚫은 길쭉한 틈)에 걸쇠 머리 끝이 들어가요.",
        f"바퀴 축 꼬치 앞 끝에 2 mm 고리 2개를 차례로 밀어 넣어요. {RING_TXT}",
        f"{SK_H} mm 꼬치를 크랭크 끝 구멍에 앞에서 끝까지 꽂아 손잡이로 써요. 손잡이를 시계 방향으로 천천히 돌려요. 한 바퀴마다 걸쇠 머리가 센 스프링 밑으로 들어가 래칫 바퀴를 이 하나만큼 밀고 튀어나와요. "
        f"래칫 이 하나에 마커펜으로 점을 찍어 두면 세기 쉬워요. 처음 한 바퀴는 래칫이 자리를 잡느라 한 이가 안 맞을 수 있어요. 둘째 바퀴부터는 늘 한 이씩 가요. 거꾸로(반시계 방향) 돌리면 래칫 바퀴는 서 있고, 손잡이가 {_REV_TXT}° 쯤 가다가 걸쇠 머리가 센 스프링 바깥쪽에 걸려 막혀요. "
        "막히면 억지로 돌리지 말고 다시 시계 방향으로 돌려요.",
    ],
    ask=[
        "손잡이를 스무 바퀴 돌리면 래칫 바퀴는 몇 바퀴 돌까요? 한 바퀴 동안 래칫 바퀴가 서 있는 때와 움직이는 때 중 어느 쪽이 더 길까요?",
        "센 스프링을 손가락으로 바깥으로 들어 올린 채 손잡이를 돌려 보세요. 래칫 바퀴는 왜 움직이지 않을까요? 걸쇠 머리를 이 사이로 눌러 넣는 것은 누구일까요?",
    ],
    simplify=[
        f"바퀴 축을 3D 모델의 자리에서 가장 가까운 {HOLE_O} 구멍으로 {math.hypot(OX - M_O[0], OY - M_O[1]):.0f} mm 옮겼어요. 래칫 이 10개, 이 끝 반지름 {R_TIP:g}·이 뿌리 반지름 {R_ROOT:g}, 원판 반지름 {D_R:g}, 걸쇠 자리는 3D 모델과 같아요.",
        f"판스프링과 센 스프링을 출력한 얇은 휨 팔로 만들었어요(판스프링 두께 {B_T:g}·폭 {B_WIDTH:g} mm, 센 스프링 {C_T0:g}~{C_TQ:g} mm). "
        f"판스프링은 출력 선(노즐이 그리는 줄)이 세 줄 나란히 들어가게 {B_T:g} mm 로 하고, 대신 3D 모델(88°)보다 길게 원판 둘레 {LEAF_SPAN:g}° 를 돌아 붙여서 휠 때 덜 힘들게 했어요. 센 스프링은 처음부터 안쪽으로 조금 더 굽게 뽑아서, 끼우면 래칫을 살짝 눌러요. "
        "센 스프링 끝을 3D 모델보다 이 뿌리 가까이 내려 끝이 곧게 선 면을 깊게 막고, 받침에 물린 자리는 3D 모델과 같게 두었어요.",
        f"걸쇠 머리는 폭 {HEAD_W:g}, 높이 {HEAD_H:g} mm 로 3D 모델(폭 2.5, 높이 10.5)보다 낮게 했어요(센 스프링이 덜 휘게). 머리가 래칫을 밀 때 뒤로 밀리는 힘은 원판 판에 남긴 받침벽(머리 뒤를 받치는 작은 벽)이 받아요(3D 모델에는 없어요). 얇은 판스프링이 이 힘에 휘지 않게 하려고요.",
        f"래칫 이마다 곧게 선 면 뒤 {FLAT:g}° 를 이 뿌리 높이로 평평하게 했어요(3D 모델은 바로 비스듬해요). 쉬는 센 스프링 끝이 여기 얹혀서 래칫을 뒤로 밀지 않아, 걸쇠 머리가 걸리지 않고 깔끔하게 튀어나와요.",
        "센 스프링을 붙잡는 고정 받침, 원판을 돌리는 크랭크와 육각(한 방향으로만 끼워지게 작은 턱), 바퀴와 원판의 창은 출력해서 만들려고 더했어요. 크랭크에는 걸쇠 머리 끝을 양옆에서 잡는 긴 홈이 있어서, 손잡이 힘이 얇은 판스프링을 거치지 않고 머리에 바로 가요(거꾸로 돌려 막혀도 판스프링이 꺾이지 않아요). 크랭크 앞쪽은 고깔처럼 좁혀서 멈춤 고리에 걸리게 했어요.",
    ],
    note="네 부품 모두 받침 없이 뽑아요. 채움은 20% 이상, 벽은 3겹 이상으로 해요. 판스프링과 센 스프링은 바닥에 누운 채 뽑혀 결이 팔을 따라가요. 출력 뒤 판스프링이 원판 틈에서 걸리지 않고 움직이는지 손가락으로 눌러 봐요. "
         "래칫 등과 걸쇠 머리, 센 스프링 안쪽 면은 사포로 매끈하게 해 주세요. 래칫 바퀴는 관 위에서 가볍게 돌아야 해요. "
         "센 스프링은 끼워 두면 늘 조금 휘어 있어요. 몇 주씩 쓰지 않을 때는 걸쇠 머리가 축 오른쪽(센 스프링에서 먼 곳)에 오게 손잡이를 돌려 놓고, 센 스프링 끝을 조금 벌리며 고정 받침을 앞으로 당겨 빼 두세요. 그래야 센 스프링이 휜 채로 굳지 않아요.",
)


# ═════════════════ 그림 ═════════════════
@lru_cache(None)
def _trace():
    return simulate(1.0, 0.5)


def _state(theta):
    return min(_trace(), key=lambda s: abs(s[0] - theta))


def _world2d(st, crank=True):
    th, a, rb, psi = st[0], st[1], st[2], st[3]

    def W(g):
        return mv2(rot2(g, -th), OX, OY)
    plate = W(d_plate_plan().union(block_plan().buffer(0.1, join_style=2)))
    leaf = W(leaf_local(rb, "model"))
    head = mv2(head_at(th, rb), OX, OY)
    tube = W(Point(0, 0).buffer(TUBE_R, 64).difference(K.turn_hole()))
    hexg = W(hex_key_plan().difference(K.turn_hole()))
    A = mv2(rot2(a_plan(), a), OX, OY)
    C = c_world_plan(psi).union(post_plan()).difference(unary_union([K.fit_hole(*K.hole(h)) for h in POST_HOLES]))
    Kp = W(crank_front_plan())
    hx, hy = pol(R_HANDLE, K_DEG - th, OX, OY)
    return dict(plate=plate, leaf=leaf, head=head, tube=tube, hex=hexg, A=A, C=C, K=Kp, handle=(hx, hy))


COL = dict(plate=("#fde7d0", "#b45309"), leaf=("#f97316", "#7c2d12"), A=("#fcd34d", "#92400e"), C=("#fb923c", "#9a3412"),
           K=("#bfdbfe", "#1e40af"))


def _draw_machine(f, st, crank=True):
    w = _world2d(st)
    f.path(w["plate"], *COL["plate"], 1.0)
    f.path(w["leaf"], *COL["leaf"], 0.9)
    f.path(w["A"], *COL["A"], 1.0)
    f.path(w["head"], *COL["leaf"], 1.2)
    f.path(w["C"], *COL["C"], 1.0)
    f.path(w["tube"], "#fed7aa", "#9a3412", 1.0)
    if crank:
        f.path(w["K"], COL["K"][0], COL["K"][1], 1.0, 0.55)
        f.path(w["head"], "none", COL["leaf"][1], 1.0)
    return w


def draw_assembly():
    f = K.Fig(1020, 860)
    f.at(420, 690, 3.6)
    f.text(20, 26, f"{NO:03d} 스프링 래칫 간헐 회전: 뒤판 앞에서 본 모습(걸쇠 머리가 래칫을 밀고 있는 때)", "h", "start", px=True)
    f.text(20, 46, "연한 살구색 = 구동 원판, 진한 주황 = 판스프링과 걸쇠 머리(원판과 한 몸), 노랑 = 래칫 바퀴, 주황 = 고정 받침과 센 스프링, 파랑(비침) = 크랭크", "s", "start", px=True)
    f.text(20, 64, "모두 출력 부품이에요. 파란 이름 = 꼬치를 꽂는 구멍", "s", "start", px=True)
    f.board(cols=("B", "S"), rows=(1, 14))
    f.path(box(-102, 0, 92, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    th = 52.0
    st = _state(th)
    w = _draw_machine(f, st)
    for h in (HOLE_O,) + POST_HOLES:
        x, y = K.hole(h)
        f.skewer_end(x, y, h, dy=-9.0 if h == HOLE_O else 8.0)
    f.skewer_end(*w["handle"], None, dy=0)
    f.arc_arrow(OX, OY, D_R + 4, 50, -30)
    f.text(OX + 52, OY + 44, "시계 방향", "s", "start")
    hx, hy = w["handle"]
    hd = w["head"].centroid
    lx = 96.0
    f.label(*pol(D_R - 3, -50.0, OX, OY), lx, 30.0, "구동 원판", anchor="start")
    f.label(*pol(R_TIP - 3, -10.0, OX, OY), lx, 70.0, "래칫 바퀴(이 10개)", anchor="start")
    lc = list(w["leaf"].exterior.coords)
    f.label(*lc[len(lc) // 4], lx, 150.0, "판스프링(원판과 한 몸)", anchor="start")
    f.label(hd.x, hd.y, lx, 138.0, "걸쇠 머리", anchor="start")
    wl = mv2(rot2(wall_plan().intersection(Point(0, 0).buffer(D_R)), -th), OX, OY).centroid
    f.label(wl.x, wl.y, lx, 126.0, "머리 뒤 받침벽(원판 판)", anchor="start")
    gk = mv2(rot2(slot_box(SLOT_WALL).difference(slot_box()), -th), OX, OY).representative_point()
    f.label(gk.x, gk.y, lx, 114.0, "크랭크(홈으로 걸쇠 머리를 잡아요)", anchor="start")
    f.label(hx, hy, lx, 100.0, "손잡이 꼬치", anchor="start")
    f.label(*pol(c_r(45) + 1, TIP_DEG + 45, OX, OY), -96.0, 130.0, "센 스프링", anchor="start")
    f.label(-62.0, 46.0, -96.0, 64.0, "고정 받침", anchor="start")
    x0, y = 40, 730
    f.text(x0 - 20, y - 5, "꼬치 자르기 / 고리", "t", "start", px=True)
    for i, ln in enumerate([f"{SK_O} mm 1개 (바퀴 축, {HOLE_O})", f"{SK_POST} mm 2개 (고정 받침, {POST_HOLES[0]}·{POST_HOLES[1]})", f"{SK_H} mm 1개 (손잡이)",
                            f"2 mm 고리 {RINGS[2]}개 (뒤판 뒤, 원판 뒤, 크랭크 앞 둘)"]):
        f.text(x0 - 20, y + 16 + 18 * i, ln, "s", "start", px=True)
    x1 = 400
    f.text(x1, y - 5, "움직임", "t", "start", px=True)
    for i, ln in enumerate(["손잡이를 시계 방향으로 한 바퀴 돌리면 래칫 바퀴는 이 하나(36°)만 가요.",
                            "걸쇠 머리가 센 스프링 밑에 있는 짧은 동안에만 래칫을 밀어요.",
                            "센 스프링 끝이 이 사이에 얹혀 래칫이 거꾸로 돌지 못해요.",
                            f"거꾸로 돌리면 {_REV_TXT}° 쯤 가다가 막혀요. 억지로 돌리지 말아요."]):
        f.text(x1, y + 16 + 18 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 스프링 래칫 간헐 회전 조립")


def draw_parts():
    f = K.Fig(1020, 1060)
    f.text(20, 26, f"{NO:03d} 스프링 래칫 간헐 회전: 뽑을 부품과 치수(mm)", "h", "start", px=True)
    f.raw('<line x1="20" y1="470" x2="1000" y2="470" stroke="#cbd5e1"/><line x1="510" y1="50" x2="510" y2="900" stroke="#cbd5e1"/>')
    # 구동 원판(걸쇠 머리가 오른쪽에 오게 반 바퀴 돌려 그려요)
    s = 2.3

    def R2(g):
        return rot2(g, 180.0)
    f.at(220, 236, s)
    f.text(255, 66, "구동 원판 앞모습(판스프링·걸쇠 머리 한 몸)", "t", "middle", px=True)
    f.path(R2(d_plate_plan().union(block_plan().buffer(0.1, join_style=2))), *COL["plate"], 1.0)
    f.path(R2(leaf_local(RB_FREE)), *COL["leaf"], 0.9)
    f.path(R2(head_dlocal(RB_FREE)), *COL["leaf"], 1.0)
    f.path(Point(0, 0).buffer(TUBE_R, 64).difference(K.turn_hole()), "#fed7aa", "#9a3412", 1.0)
    f.path(hex_key_plan().difference(K.turn_hole()), "#fde68a", "#9a3412", 0.8)
    f.dimension(-D_R, -D_R - 5, D_R, -D_R - 5, f"Ø{2 * D_R:g}", off=(0, 13))
    f.label(*pol(B_R, 120.0 + 180.0), 58.0, -40.0, f"판스프링 두께 {B_T:g}", anchor="start")
    hh = R2(head_dlocal(RB_FREE)).centroid
    f.label(hh.x, hh.y, 58.0, 12.0, f"걸쇠 머리 {HEAD_W:g}·{HEAD_H:g}", anchor="start")
    wl = R2(wall_plan().intersection(Point(0, 0).buffer(D_R))).centroid
    f.label(wl.x, wl.y, 58.0, 26.0, "받침벽", anchor="start")
    f.text(0, -D_R - 30, f"판 두께 {Z_PL1 - Z_D0:g}, 판스프링 폭 {Z_B1 - Z_D0:g}, 머리 높이 {Z_HEAD1 - Z_D0:g}", "s")
    f.text(0, -D_R - 43, f"관 Ø{2 * TUBE_R:g}, 끝 육각 {HEX_AF:g}, 가운데 구멍 Ø{K.TURN_D:g}", "s")
    # 래칫
    f.at(730, 245, 2.6)
    f.text(760, 66, "래칫 바퀴 앞모습", "t", "middle", px=True)
    f.path(a_plan(), *COL["A"], 1.0)
    f.dimension(-R_TIP, -R_TIP - 6, R_TIP, -R_TIP - 6, f"이끝 Ø{2 * R_TIP:g}", off=(0, 13))
    f.label(*pol(R_ROOT + 0.3, FLAT / 2 + 36), 38.0, 34.0, f"평평한 자리 {FLAT:g}°", anchor="start")
    f.label(*pol((R_ROOT + R_TIP) / 2, 72.0), 38.0, 18.0, "곧게 선 면", anchor="start")
    f.text(0, -R_TIP - 32, f"이뿌리 반지름 {R_ROOT:g}, 두께 {Z_A[1] - Z_A[0]:g}, 구멍 Ø{2 * A_BORE_R:g}", "s")
    f.text(0, -R_TIP - 45, "앞에서 볼 때 곧게 선 면이 반시계 쪽을 보게 끼워요", "s")
    # 받침 + 센 스프링
    s2 = 2.5
    f.at(250 + 40 * s2, 690 + 71 * s2, s2)
    f.text(255, 500, "고정 받침 + 센 스프링 앞모습", "t", "middle", px=True)
    post_g = c_world_plan(PSI_NAT).union(post_plan()).difference(unary_union([K.fit_hole(*K.hole(h)) for h in POST_HOLES]))
    f.path(post_g, *COL["C"], 1.0)
    f.path(c_world_plan(psi_rest(A_REST)), "none", "#475569", 0.8, dash="4 3")
    f.label(*pol(c_r(40) + c_t(40) / 2, TIP_DEG + 40, OX, OY), 6.0, 112.0, f"센 스프링 두께 {C_T0:g}~{C_TQ:g}", anchor="start")
    x3, y3 = K.hole(POST_HOLES[0])
    f.label(x3, y3, -40.0, 30.0, f"막힌 꼬치 구멍 둘(깊이 {POST_DEPTH:g})", anchor="start")
    f.text(-40.0, 14.0, f"받침 두께 {Z_POST[1] - Z_POST[0]:g}, 센 스프링 폭 {C_WIDTH:g}", "s")
    f.text(-40.0, 6.5, "점선 = 끼운 뒤 래칫에 얹힌 모습", "s")
    # 크랭크
    s3 = 3.0
    f.at(770 + 9.5 * s3, 690, s3)
    f.text(760, 500, "크랭크 앞모습", "t", "middle", px=True)
    f.path(crank_front_plan(), *COL["K"], 1.0)
    f.path(hex_key_plan(HEX_GAP / 2), "none", COL["K"][1], 0.8, dash="3 2")
    f.path(Point(0, 0).buffer(LIP_R, 48), "none", COL["K"][1], 0.8)
    f.dimension(0, -PAD_R - 6, R_HANDLE, -PAD_R - 6, f"{R_HANDLE:g}", off=(0, 13))
    sl = slot_box().centroid
    f.label(sl.x, sl.y, -40.0, 24.0, "걸쇠 머리가 드나드는 홈", anchor="start")
    f.text(-9.5, -PAD_R - 28, f"뒤쪽 육각 구멍(점선) {HEX_AF + HEX_GAP:g}, 앞쪽 좁은 구멍 Ø{K.TURN_D:g}, 손잡이 구멍 Ø{K.FIT_D:g} 깊이 {HANDLE_DEPTH:g}", "s")
    f.text(-9.5, -PAD_R - 40, f"판 두께 {Z_K[1] - Z_K[0]:g}, 손잡이 돋을 높이 {Z_PAD1 - Z_K[0]:g}, 가운데 높이 {Z_LIP1 - Z_K[0]:g}", "s")
    y = 930
    lines = ["꼬치 자르기 (지름 5 mm 대나무 꼬치)", f"{SK_O} mm 1개: 바퀴 축,  {SK_POST} mm 2개: 고정 받침,  {SK_H} mm 1개: 손잡이", "자른 끝은 사포로 다듬어요",
             f"멈춤 고리(공용): 2 mm {RINGS[2]}개", "뽑을 부품: 구동 원판, 래칫 바퀴, 고정 받침 + 센 스프링, 크랭크 각 1개 (모두 받침 필요 없음)"]
    for i, ln in enumerate(lines):
        f.text(30, y + 18 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} 스프링 래칫 간헐 회전 부품")


TH_SET = 180.0                      # 조립할 때 원판 각(걸쇠 머리가 축 오른쪽)


def _set_state():
    a = A_REST
    return (TH_SET, a, RB_FREE, psi_rest(a), False)


def draw_steps():
    st = _set_state()
    w = _world2d(st)
    base = box(-120, 5.5, 120, K.BASE_TOP)
    D = unary_union([w["plate"], w["leaf"], w["head"], w["tube"]])
    ring = Point(OX, OY).buffer(K.RING_OD / 2, 48)
    ttl = "꼬치 옆모습(왼쪽이 뒤판, 오른쪽이 앞)"
    ax = [("고리", 2, "ring"), ("뒤판", K.BOARD_T, "board")]
    steps = [
        dict(stack_title=ttl, cap=f"{SK_O} mm 꼬치 끝에 2 mm 고리를 끼워 {HOLE_O} 에 뒤에서 꼭 끼워요. 앞에서 고리를 하나 더 뒤판까지 밀어 넣어요.", new=[ring], old=[base], sk=[HOLE_O],
             stack=[("고리", 2, "new"), ("뒤판", K.BOARD_T, "board"), ("고리", 2, "new")]),
        dict(stack_title=ttl, cap="구동 원판을 판이 뒤판 쪽으로 가게 끼워요. 걸쇠 머리를 축 오른쪽에 둬요.", new=[D], old=[base], sk_old=[HOLE_O],
             stack=ax + [("고리", 2, "ring"), ("", 0.5, "gap"), ("원판", Z_HEX1 - Z_D0, "new")]),
        dict(cap="래칫 바퀴를 관에 끼워요. 곧게 선 면이 반시계 쪽을 봐요.", new=[w["A"]], old=[base, D], sk_old=[HOLE_O]),
        dict(cap=f"{POST_HOLES[0]}·{POST_HOLES[1]} 에 {SK_POST} mm 꼬치를 꽂고, 센 스프링 끝을 {_SPREAD_TXT} mm 쯤 벌린 채 고정 받침을 밀어 넣어요.", new=[w["C"]], old=[base, D, w["A"]],
             sk=list(POST_HOLES), sk_old=[HOLE_O]),
        dict(stack_title=ttl, cap="육각의 작은 턱에 크랭크 구멍의 홈을 맞춰 끼우고(걸쇠 머리가 크랭크 긴 홈에 들어가요) 2 mm 고리 2개를 밀어 넣어 막아요.", new=[w["K"], ring], old=[base, D, w["A"], w["C"]], sk_old=[HOLE_O] + list(POST_HOLES),
             stack=ax + [("고리", 2, "ring"), ("", 0.5, "gap"), ("원판", Z_K[0] - Z_D0 - 0.5, "old"), ("", 0.5, "gap"), ("크랭크", Z_LIP1 - Z_K[0], "new"), ("", 0.5, "gap"), ("고리 둘", 4, "new")]),
        dict(cap=f"{SK_H} mm 꼬치를 크랭크 끝 구멍에 앞에서 꽂아요.", new=[Point(*w["handle"]).buffer(K.SKEWER_D / 2 + 0.4, 32)], old=[base, D, w["A"], w["C"], w["K"]],
             sk_old=[HOLE_O] + list(POST_HOLES)),
        dict(cap=f"시계 방향으로 돌려요. 한 바퀴에 래칫이 이 하나씩 가요. 거꾸로 돌리면 {_REV_TXT}° 쯤에서 막혀요.", old=[base, D, w["A"], w["C"], w["K"]],
             sk_old=[HOLE_O] + list(POST_HOLES), spin=[(OX, OY, D_R + 4, 60, -20)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 스프링 래칫 간헐 회전: 만드는 순서(앞에서 본 모습)", steps,
                        cols=("B", "S"), rows=(1, 14), turn=0, per_row=4, pw=300,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    S = statics()
    st = _set_state()
    mv = movers(st)
    return dict(
        turn=0,
        view=dict(az=-28, el=20, zoom=1.15),
        steps=[
            dict(text=f"무대를 똑바로 세워 둬요. 꼬치를 잘라 놓아요: {SK_O} mm 1개, {SK_POST} mm 2개, {SK_H} mm 1개.", add=[]),
            dict(text=AX_TXT,
                 add=[dict(kind="skewer", len=SK_O, at=HOLE_O, solid=S["skO"]), dict(kind="ring", t=2, solid=S["ring0"]), dict(kind="ring", t=2, solid=S["ring1"])]),
            dict(text="구동 원판을 판이 뒤판 쪽, 관이 앞으로 오게 끼워요. 걸쇠 머리가 축의 오른쪽에 오게 돌려 둬요.",
                 add=[dict(kind="print", file="073-disc.stl", solid=mv["D"])]),
            dict(text="래칫 바퀴를 원판의 관에 끼워요. 앞에서 볼 때 이의 곧게 선 면이 반시계 방향 쪽을 보게 해요.",
                 add=[dict(kind="print", file="073-ratchet.stl", solid=mv["A"])]),
            dict(text=f"고정 받침: {POST_HOLES[0]}·{POST_HOLES[1]} 구멍에 {SK_POST} mm 꼬치를 하나씩 뒤에서 꼭 끼워요. 센 스프링 끝을 손가락으로 바깥쪽(래칫에서 먼 쪽)으로 {_SPREAD_TXT} mm 쯤 벌린 채 고정 받침을 꼬치 둘에 맞춰 뒤판까지 밀어 넣고 손을 놓아요. 센 스프링 끝이 래칫 이 사이에 얹혀요.",
                 add=[dict(kind="skewer", len=SK_POST, at=POST_HOLES[0], solid=S["sk" + POST_HOLES[0]]),
                      dict(kind="skewer", len=SK_POST, at=POST_HOLES[1], solid=S["sk" + POST_HOLES[1]]),
                      dict(kind="print", file="073-spring.stl", solid=mv["C"])]),
            dict(text="크랭크를 원판 관 앞끝의 육각에 끼워요. 육각 한쪽의 작은 턱이 크랭크 구멍의 홈에 맞아야 들어가요(방향은 하나뿐). 그러면 크랭크의 긴 홈(크랭크를 뚫은 길쭉한 틈)에 걸쇠 머리 끝이 들어가요. 2 mm 고리 2개를 꼬치 끝에 차례로 밀어 넣어요. " + RING_TXT,
                 add=[dict(kind="print", file="073-crank.stl", solid=mv["K"]), dict(kind="ring", t=2, solid=S["ring2"]), dict(kind="ring", t=2, solid=S["ring3"])]),
            dict(text=f"{SK_H} mm 꼬치를 크랭크 끝 구멍에 앞에서 끝까지 꽂아 손잡이로 써요.",
                 add=[dict(kind="skewer", len=SK_H, at="손잡이", solid=mv["H"])]),
            dict(text=f"손잡이를 시계 방향으로 천천히 돌려요. 한 바퀴마다 래칫 바퀴가 이 하나만큼 돌고 멈춰요(처음 한 바퀴는 한 이가 안 맞을 수 있어요). 거꾸로 돌리면 {_REV_TXT}° 쯤 가다가 막히니 억지로 돌리지 말아요.", add=[]),
        ])
