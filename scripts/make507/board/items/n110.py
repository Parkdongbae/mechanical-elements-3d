# 110 양쪽 나사 안내 롤러 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m110.ts, 키트 src/mm507/kit/k110.ts, 설계표 docs/mm507-sheets/110.md 를 따라 만듦.
# 실 감는 기계에서 실을 실패 위로 고르게 이끄는 장치: 한쪽으로 고르게 도는 롤러가 막대를 고르게 좌우로 민다.
#   롤러 — 왼쪽 반은 왼나사, 오른쪽 반은 오른나사(두 줄 나사, 한 바퀴에 12 mm). 손잡이와 한 몸, 양 끝 굴대(지름 8)가 두 옆판에 걸린다.
#   흔들 막대 — 롤러 아래 나란한 막대(원문의 rod). 팔 두 개가 반너트(안쪽에 나사가 난 반쪽 너트)를 든다: 앞 너트는 왼나사 앞에, 뒤 너트는 오른나사 뒤에.
#     막대가 옆판 구멍에서 좌우로 미끄러지고 제 축 둘레로 조금(±7°) 기운다. 레버를 뒤로 밀면 앞 너트가, 앞으로 당기면 뒤 너트가 물린다.
#     두 너트가 롤러의 서로 반대편에 있어서 한쪽이 물리면 다른 쪽은 반드시 떨어진다. 같은 쪽으로 도는 롤러가 왼나사로는 막대를 오른쪽으로,
#     오른나사로는 왼쪽으로 민다 — 108(한 홈에 두 나선이 엇갈린 롤러, 따라가는 혀가 끝에서 저절로 넘어감)과 달리 여기서는 사람이 레버로 고른다.
#   옆판 둘 — 뒤판에 꼬치로 붙는다. 왼 옆판은 위가 열린 반달 홈 + 덮개(손잡이가 있어 굴대를 옆으로 끼울 수 없음), 오른 옆판은 둘레가 막힌 동그란 구멍.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +. 조립 입체는 모두 뒤판 앞면 z = 0.
# 롤러 로컬: 원점 = 롤러 가운데(RX, YR, ZR), x = 축(u), 각 ψ 는 +y 에서 +z 쪽으로(= x 축 둘레 오른손 회전).
# 막대 로컬: 원점 = 막대 축(롤러 가운데와 같은 x, YS, ZR), 같은 방향. 자세 (dx, φ): x 로 dx 옮기고 x 축 둘레로 φ 기움.
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 110
NAME = "양쪽 나사 안내 롤러"
MODEL = "m110"

DEG = math.pi / 180
TOL_V = 0.01                     # 겹침 기준(mm³)

# ═════════════════ 자리(모델 × 50) ═════════════════
RX = -15.0                       # 롤러 가운데 x (모델 −0.35 × 50 = −17.5 에서 2.5 mm: 두 옆판 꼬치가 구멍 줄에 오게)
YR = 111.0                       # 롤러 축 높이(모델 2.22)
D_AX = 45.0                      # 막대 축 ~ 롤러 축(모델 0.9)
YS = YR - D_AX                   # 막대 축 높이 66 (모델 1.32)
ZR = 38.5                        # 두 축의 앞뒤 자리(뒤판 앞면에서). 손잡이 손가락 자리와 꼬치 끝 60 mm 사이에서 정함

# ═════════════════ 나사 ═════════════════
PITCH = 6.0                      # 이웃 나사산 사이(축 방향)
STARTS = 2
LEAD = PITCH * STARTS            # 한 바퀴에 12 mm (모델 0.24 × 50 = 12 와 같음)
R_ROOT = 8.0                     # 골 반지름
R_OUT = 9.6                      # 산 반지름(산 높이 1.6)
CREST = 1.2                      # 산 꼭대기 폭
FLANK = 45.0                     # 두 옆면이 축에 수직인 면과 이루는 각 — 세워 뽑을 때 아래를 보는 옆면이 45°
C_FLANK = 0.38                   # 너트 이 ↔ 롤러 산 옆면 틈(한쪽, 면에 수직)
C_CREST = 0.10                   # 롤러 산 꼭대기 ↔ 너트 골 바닥(설계 자세). 손으로 누르면 여기가 닿아 멈춤
C_TIP = 0.40                     # 너트 이 끝 ↔ 롤러 골
R_TIP = R_ROOT + C_TIP           # 너트 이 끝 반지름 8.4
R_GROOVE = R_OUT + C_CREST       # 너트 골 바닥 9.7
SHELL_T = 3.0                    # 너트 껍질 두께(골 바닥 뒤)
R_SHELL = R_GROOVE + SHELL_T     # 12.7
NUT_W = 12.0                     # 너트 폭(두 피치)
ARM_EXTRA = 0.2                  # 팔이 너트 양 끝보다 넓은 양
NUT_HALF = 36.0                  # 너트가 롤러를 감싼 반각(도) — 눕혀 뽑을 때 안쪽 면이 45° 보다 눕지 않게
HAND = {"A": -1, "B": 1}         # 앞(왼쪽) = 왼나사, 뒤(오른쪽) = 오른나사

# 롤러 길이(롤러 가운데 기준 u)
PL_IN = 47.5                     # 옆판 안쪽 면 |u| (모델 0.97 × 50 = 48.5)
PL_T = 15.0                      # 옆판 두께(모델 0.3)
PL_OUT = PL_IN + PL_T            # 62.5
J_R = 4.0                        # 굴대 반지름(지름 8)
BORE_R = J_R + 0.2               # 옆판 구멍(한쪽 0.2)
MID = 4.0                        # 가운데 민 부분 반폭
R_MID = R_ROOT - 0.3             # 가운데 민 부분 반지름(나사 골보다 조금 가늘게 — 면이 겹치지 않게)
AX_GAP = 0.15                    # 축 방향 틈(왼 옆판 원뿔 자리, 손잡이 허브 각각)
U_L0 = -(PL_IN + 2.5)            # 왼나사 왼끝 −50: 굴대 지름에서 45° 로 벌어지는 원뿔이 왼 옆판 안쪽 면의 원뿔 자리에 들어가 앉음(왼쪽으로 밀리는 힘을 받음)
U_R1 = PL_IN - 0.5               # 몸 오른끝 47.0 (오른 옆판과 0.5 — 닿지 않음)
U_J1 = PL_OUT + 1.0              # 오른 굴대 끝 63.5
CR_IN = -(PL_OUT + AX_GAP)       # 손잡이 허브 안쪽 면 −62.65 (턱: 왼 옆판 바깥 면과 0.15 — 오른쪽으로 밀리는 힘을 받음)
CR_ARM_IN = CR_IN - 0.5          # 손잡이 팔 안쪽 면(옆판·덮개와 0.65 띄움)
CR_T = 10.5
CR_OUT = CR_IN - CR_T            # 손잡이 바깥 면 −73.15 (뽑을 때 바닥)
CR_HUB_R = 8.0
KNOB_R = 18.0                    # 손잡이 꼬치 구멍 ~ 롤러 축
PAD_R = 6.0
ARM_W = 12.0
KNOB_DEPTH = 8.0
KNOB_LEN = 30

# 흔들 막대(막대 로컬, x 는 dx = 0 일 때 롤러 가운데 기준)
U_NUT = 23.5                     # 너트 가운데 |u| — 앞 너트 −23.5, 뒤 너트 +23.5
DELTA = 7.0                      # 기우는 각(도) — 모델 7°
SH_R = 4.0                       # 막대 굴대 반지름(지름 8)
FLAT = 3.2                       # 뽑을 때 바닥 평면(축에서 아래로 3.2: 둥근 바닥이 처지지 않게)
HUB_R = 7.0
HUB_X = 35.0                     # 허브 끝 |u| → 옆판까지 12.5 = 막대가 갈 수 있는 끝(멈춤 턱)
STROKE = PL_IN - HUB_X           # 12.5
SH_X = PL_OUT + STROKE + 1.0     # 막대 굴대 끝 |u| 76: 끝까지 가도 옆판 구멍을 다 채움
TAB_OUT = 10.0                   # 누름판(레버)이 앞 너트 껍질 밖으로 나온 길이
TAB_DN, TAB_UP = 2.0, 6.0        # 누름판 앞면의 아래·위 끝(롤러 축 높이 기준)

# 옆판·덮개(조립 좌표)
X_PL = (RX - PL_OUT, RX - PL_IN, RX + PL_IN, RX + PL_OUT)     # −77.5, −62.5, 32.5, 47.5
XC_L, XC_R = RX - PL_IN - PL_T / 2, RX + PL_IN + PL_T / 2     # −70, 40
PL_Y0, PL_Y1 = YS - 11.0, YR + 11.0                           # 55, 122
PL_Z1 = ZR + 11.0                                             # 49.5
CAP_Y1 = 136.0
HOLE_PL = {"L": ("D7", "D9"), "R": ("O7", "O9")}
HOLE_CAP = "D12"
SK_PL = 20                       # 옆판 꼬치: 뒤판 6 + 옆판 속 14
SK_CAP = 30                      # 덮개 꼬치: 뒤판 6 + 덮개 속 24
PL_HOLE_Z1 = SK_PL - K.BOARD_T + 0.5
CAP_HOLE_Z1 = SK_CAP - K.BOARD_T + 0.5
G_ACC = 9.81e-3                  # g → N (질량 g 에 곱하면 무게 N)
RHO = 1.24e-3                    # PLA g/mm³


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


def cyl_x(y, z, x0, x1, r, r1=None, seg=64):
    m = mf.Manifold.cylinder(x1 - x0, r, r if r1 is None else r1, seg)
    return tf(m, [[0, 0, 1, x0], [1, 0, 0, y], [0, 1, 0, z]])


def x_prism(shape_yz, x0, x1):
    """(y, z) 평면 모양을 x 방향으로 민 입체"""
    return tf(K.prism(shape_yz, x0, x1), [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])


def cs(poly):
    return K.CM.cross_section(poly)


def teardrop(cx, cy, r, deg=0.0):
    """+y 쪽이 뾰족한 눈물 모양(deg 만큼 반시계로 돌림) — 옆으로 뚫는 구멍을 받침 없이 뽑게"""
    k = r * math.sqrt(0.5)
    g = unary_union([Point(0, 0).buffer(r, 48), Polygon([(-k, k), (0, r * math.sqrt(2)), (k, k)])])
    return affinity.translate(affinity.rotate(g, deg, origin=(0, 0)), cx, cy)


def roller_place(m, theta):
    """롤러 로컬 → 조립 자리(θ = x 축 둘레 각, 도)"""
    return m.rotate((theta, 0, 0)).translate((RX, YR, ZR))


def rocker_place(m, dx, phi):
    return m.rotate((phi, 0, 0)).translate((RX + dx, YS, ZR))


# ═════════════════ 나사 면 ═════════════════
TANF = math.tan(FLANK * DEG)


def prof(s, grow=0.0, tip=R_OUT, floor=R_ROOT):
    """축 단면 나사산 모양: 피치 안 자리 s(산 가운데 = P/2) → 반지름. grow = 옆면을 수직으로 키운 양(너트 칼)"""
    s = np.mod(s, PITCH)
    r = R_OUT + (CREST / 2 + grow / math.cos(FLANK * DEG) - np.abs(s - PITCH / 2)) / TANF
    return np.clip(r, floor, tip)


def thread_s(u, psi, hand):
    """자리 (u, ψ) 의 나사산 위상(롤러 로컬, θ = 0)"""
    return u - hand * LEAD * psi / (2 * math.pi)


def section(u, hand, n=360, **kw):
    psi = np.arange(n) * 2 * math.pi / n
    r = prof(thread_s(u, psi, hand), **kw)
    return Polygon(np.c_[r * np.cos(psi), r * np.sin(psi)])


def thread_body(u0, u1, hand, n=360, dpd=5.0, **kw):
    """나사 몸(롤러 로컬, u0 ~ u1): 단면을 비틀어 밀어 만듦. 비틂 = 리드마다 360°/손"""
    h = u1 - u0
    tw = 360.0 * h / (hand * LEAD)
    nd = int(math.ceil(abs(tw) / dpd))
    m = mf.Manifold.extrude(cs(section(u0, hand, n, **kw)), h, nd, tw)
    return tf(m, [[0, 0, 1, u0], [1, 0, 0, 0], [0, 1, 0, 0]])


# ═════════════════ 롤러(+ 손잡이, 한 몸) ═════════════════
A_U0 = U_L0                      # 왼나사 −47.0 ~ −4
A_U1 = -MID
B_U0 = MID                       # 오른나사 4 ~ 47.35
B_U1 = U_R1


@lru_cache(None)
def roller_threads():
    """두 나사부 + 가운데(롤러 로컬). 아래(뽑을 때)를 보는 끝은 45° 원뿔로 깎음"""
    a = thread_body(A_U0, A_U1, HAND["A"])
    c0 = J_R - 0.3                                         # 원뿔은 굴대 속에서 시작(굴대 면과 겹치지 않게)
    a = a ^ cyl_x(0, 0, A_U0 - 0.3, A_U1 + 0.01, c0, c0 + (A_U1 + 0.31 - A_U0), 192)       # 왼끝: 굴대에서 45°로 벌어지는 원뿔
    b = thread_body(B_U0, B_U1, HAND["B"])
    b = b ^ cyl_x(0, 0, B_U0 - 0.01, B_U1, R_MID, R_MID + (B_U1 - B_U0 + 0.01), 192)   # 아래 끝: 가운데 굵기에서 45°
    mid = cyl_x(0, 0, A_U1 - 0.05, B_U0 + 0.05, R_MID, seg=192)
    return a + b + mid


def crank_local():
    """손잡이(롤러 로컬, 왼끝). θ = 0 일 때 손잡이 꼬치 구멍은 +y(위)"""
    hub = cyl_x(0, 0, CR_OUT, CR_IN, CR_HUB_R)
    arm = unary_union([LineString([(0, 0), (KNOB_R, 0)]).buffer(ARM_W / 2, 48), circ(PAD_R, 64, KNOB_R, 0)])
    m = x_prism(arm, CR_OUT, CR_ARM_IN)
    hole = x_prism(K.fit_hole(KNOB_R, 0), CR_OUT - 1.0, CR_OUT + KNOB_DEPTH)
    return hub + m - hole


@lru_cache(None)
def roller_local():
    m = roller_threads()
    m = m + cyl_x(0, 0, CR_IN - 0.5, U_L0 + 0.5, J_R)          # 왼 굴대(원뿔 속까지)
    m = m + cyl_x(0, 0, U_R1 - 0.5, U_J1, J_R)                 # 오른 굴대
    return m + crank_local()


@lru_cache(None)
def roller_env_local():
    """옆(축 방향)에서 본 그림자만 쓰는 롤러: 나사부를 산 원기둥으로 바꿈. 나사가 한 리드(12 mm)보다 길어 축 방향 그림자는 산 원과 똑같음.
    실제 나사 입체를 축 방향으로 비추면 1분 넘게 걸려서 그림에만 씀(검사에는 안 씀)"""
    m = cyl_x(0, 0, A_U0, B_U1, R_OUT, seg=192)
    m = m + cyl_x(0, 0, CR_IN - 0.5, U_L0 + 0.5, J_R) + cyl_x(0, 0, U_R1 - 0.5, U_J1, J_R)
    return m + crank_local()


def roller_print():
    """뽑는 자세: 손잡이 바깥 면이 바닥, 롤러가 위로 섬(아래를 보는 나사산 옆면·원뿔은 45°)"""
    return tf(roller_local(), [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, -CR_OUT]])


def roller_asm(theta=0.0, du=0.0):
    return roller_place(roller_local(), theta).translate((du, 0, 0))


def knob_skewer_local():
    return cyl_x(KNOB_R, 0, CR_OUT + KNOB_DEPTH - KNOB_LEN, CR_OUT + KNOB_DEPTH, K.SKEWER_D / 2, seg=32)


def knob_skewer(theta=0.0):
    return roller_place(knob_skewer_local(), theta)


def knob_xyz(theta):
    """손잡이 꼬치 가운데 줄의 (y, z) 와 바깥 끝 x"""
    t = theta * DEG
    return YR + KNOB_R * math.cos(t), ZR + KNOB_R * math.sin(t), RX + CR_OUT + KNOB_DEPTH - KNOB_LEN


# ═════════════════ 반너트(롤러 로컬에서 동심으로 만든 뒤 막대 로컬로) ═════════════════
def sector2d(r0, r1, a_mid, half, n=72):
    a0, a1 = math.radians(a_mid - half), math.radians(a_mid + half)
    outer = [(r1 * math.cos(a0 + (a1 - a0) * k / n), r1 * math.sin(a0 + (a1 - a0) * k / n)) for k in range(n + 1)]
    inner = [(r0 * math.cos(a1 - (a1 - a0) * k / n), r0 * math.sin(a1 - (a1 - a0) * k / n)) for k in range(n + 1)]
    return Polygon(outer + inner)


NUT_MID = {"A": 90.0, "B": 270.0}           # 앞 너트는 +z(앞), 뒤 너트는 −z(뒤)
NUT_U = {"A": -U_NUT, "B": U_NUT}
PHI_ENG = {"A": -DELTA, "B": DELTA}         # 그 너트가 물리는 막대 기울기(도)


@lru_cache(None)
def nut_roller(which):
    """반너트(롤러 로컬 = 물렸을 때 동심, θ = 0·dx = 0 에서 롤러 나사와 맞물림)"""
    u = NUT_U[which]
    shell = x_prism(sector2d(R_TIP, R_SHELL, NUT_MID[which], NUT_HALF), u - NUT_W / 2, u + NUT_W / 2)
    cutter = thread_body(u - NUT_W / 2 - 4.0, u + NUT_W / 2 + 4.0, HAND[which], grow=C_FLANK, tip=R_GROOVE, floor=R_ROOT - 1.0)
    return shell - cutter


def roller_to_rocker(m, which):
    """롤러 로컬 입체를 막대 로컬로: 그 너트가 물린 자세(φ = PHI_ENG)에서 동심이 되게"""
    return m.translate((0, D_AX, 0)).rotate((-PHI_ENG[which], 0, 0))


def rot2(p, deg):
    c, s = math.cos(deg * DEG), math.sin(deg * DEG)
    return (p[0] * c - p[1] * s, p[0] * s + p[1] * c)


def roller_axis_local(phi):
    """막대가 φ 기울었을 때 롤러 축이 막대 로컬 (y, z) 어디에 오는지"""
    return rot2((D_AX, 0.0), -phi)


@lru_cache(None)
def clearance2d():
    """막대가 기울 수 있는 범위(±(7°+1°)) 동안 롤러 산 원 + 0.6 이 지나간 자리(막대 로컬 y-z) — 팔이 롤러에 안 닿게"""
    cs_ = []
    for k in range(33):
        phi = -DELTA - 1.0 + (2 * DELTA + 2.0) * k / 32
        cy, cz = roller_axis_local(phi)
        cs_.append(circ(R_OUT + 0.6, 96, cy, cz))
    return unary_union(cs_)


def nut_outer2d(which):
    """너트 껍질 바깥 부분(막대 로컬 y-z)"""
    s = sector2d(R_GROOVE + 0.3, R_SHELL - 0.3, NUT_MID[which], NUT_HALF - 2.0)     # 너트 껍질 속에 들어가게(면이 겹치지 않게)
    s = affinity.translate(s, D_AX, 0)
    return affinity.rotate(s, -PHI_ENG[which], origin=(0, 0))


def tab2d():
    """누름판(원문의 레버): 앞 너트 바로 앞, 롤러 축 높이(막대 로컬 y-z). 손이 너트 높이에서 앞뒤로 밀고 당겨
    너트가 롤러를 누르는 힘과 손 힘이 거의 같은 줄에 놓임 → 막대 굴대 구멍을 누르는 힘이 거의 없어 막대가 가볍게 미끄러짐"""
    cy, cz = roller_axis_local(PHI_ENG["A"])
    zf = cz + R_SHELL + TAB_OUT
    return Polygon([(cy - TAB_DN, zf), (cy + TAB_UP, zf), (cy + TAB_UP, cz + R_SHELL - 3.0), (cy - TAB_DN, cz + R_SHELL - 3.0)])


@lru_cache(None)
def arm2d(which):
    hub = circ(HUB_R - 0.5, 96)                 # 허브 원기둥 속에서 시작(면이 겹치지 않게)
    parts = [hub, nut_outer2d(which)] + ([tab2d()] if which == "A" else [])
    shape = unary_union(parts).convex_hull
    shape = shape.difference(clearance2d())
    return max(K.D.polys(shape), key=lambda p: p.area)


@lru_cache(None)
def rocker_body_local():
    """흔들 막대에서 반너트 나사 부분만 뺀 몸(굴대 + 허브 + 팔 둘 + 누름판) — 롤러와의 틈 검사용"""
    shaft = cyl_x(0, 0, -SH_X, SH_X, SH_R, seg=64)
    hub = cyl_x(0, 0, -HUB_X, HUB_X, HUB_R, seg=96)
    m = shaft + hub
    for w in ("A", "B"):
        u = NUT_U[w]
        m = m + x_prism(arm2d(w), u - NUT_W / 2 - ARM_EXTRA, u + NUT_W / 2 + ARM_EXTRA)   # 너트 끝면과 같은 면이 되지 않게 조금 넓게
    return m ^ bx(-SH_X - 1, SH_X + 1, -FLAT, 200, -100, 100)


@lru_cache(None)
def rocker_local():
    """흔들 막대 한 몸(막대 로컬): 굴대 + 허브 + 팔 둘(누름판은 앞 팔 앞) + 반너트 둘. 바닥(y = −3.2)을 평평하게"""
    m = rocker_body_local()
    for w in ("A", "B"):
        m = m + roller_to_rocker(nut_roller(w), w)
    return m ^ bx(-SH_X - 1, SH_X + 1, -FLAT, 200, -100, 100)


def rocker_print():
    """뽑는 자세: 평평한 바닥(y = −3.2)을 출력판에 놓음. 팔·레버가 위로 서고 두 너트는 옆을 봄"""
    return tf(rocker_local(), [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, FLAT]])     # 돌림(거울 아님 — 거울이면 나사 손이 바뀜)


def rocker_asm(dx=0.0, phi=0.0):
    return rocker_place(rocker_local(), dx, phi)


def nut_asm(which, dx, phi):
    return rocker_place(roller_to_rocker(nut_roller(which), which), dx, phi)


# ═════════════════ 옆판 둘 + 덮개 ═════════════════
def seat_cone():
    """왼 옆판 안쪽 면의 45° 원뿔 자리(롤러 왼끝 원뿔이 축 방향 0.15 mm 띄워 앉음): 롤러 원뿔을 왼쪽으로 AX_GAP 옮긴 모양"""
    x_face = RX - PL_IN
    r_face = J_R + (-PL_IN - (U_L0 - AX_GAP))               # 안쪽 면에서 자리 반지름
    x_tip = x_face - (r_face - (BORE_R - 0.3))
    return cyl_x(YR, ZR, x_tip, x_face + 0.5, BORE_R - 0.3, r_face + 0.5, 101)


def plate_window():
    """옆판 속 창(옆으로 뚫음, 뽑을 때 위아래로 뚫린 구멍): 두 굴대 구멍과 꼬치 구멍을 피해"""
    return Polygon([(YS + 9.0, 19.0), (YR - 9.0, 19.0), (YR - 9.0, PL_Z1 - 3.0), (YS + 9.0, PL_Z1 - 3.0)])


def plate_skewer_holes(side, z1):
    """옆판 꼬치 구멍(막힘). 뽑을 때 위(왼판 +x, 오른판 −x)가 뾰족한 눈물 모양"""
    m = None
    for h in HOLE_PL[side]:
        x, y = K.hole(h)
        c = K.prism(teardrop(x, y, K.FIT_D / 2, -90.0 if side == "L" else 90.0), -1.0, z1)
        m = c if m is None else m + c
    return m


@lru_cache(None)
def plate_asm(side):
    """옆판(조립 자리). 왼쪽(L): 롤러 굴대는 위가 열린 반달 홈(위 끝 = 롤러 축 높이) / 오른쪽(R): 둘레가 막힌 동그란 구멍"""
    x0, x1 = (X_PL[0], X_PL[1]) if side == "L" else (X_PL[2], X_PL[3])
    y1 = YR if side == "L" else PL_Y1
    m = bx(x0, x1, PL_Y0, y1, 0.0, PL_Z1)
    m = m - x_prism(plate_window(), x0 - 1, x1 + 1)
    m = m - cyl_x(YS, ZR, x0 - 1, x1 + 1, BORE_R, seg=96)
    m = m - cyl_x(YR, ZR, x0 - 1, x1 + 1, BORE_R, seg=96)
    if side == "L":
        m = m - seat_cone()
    m = m - plate_skewer_holes(side, PL_HOLE_Z1)
    return m


@lru_cache(None)
def cap_asm():
    """덮개(왼 옆판 위, 롤러 굴대 반달 홈을 덮음). 뒤판 D11 에서 나온 꼬치가 덮개 속까지 들어가 잡음"""
    x0, x1 = X_PL[0], X_PL[1]
    m = bx(x0, x1, YR, CAP_Y1, 0.0, PL_Z1)
    m = m - cyl_x(YR, ZR, x0 - 1, x1 + 1, BORE_R, seg=96) - seat_cone()
    cx, cy = K.hole(HOLE_CAP)
    m = m - K.prism(teardrop(cx, cy, K.FIT_D / 2, 180.0), -1.0, CAP_HOLE_Z1)
    return m - bx(x0 + CAP_POCKET[0], x1 - CAP_POCKET[0], YR - 1.0, CAP_POCKET[2], CAP_POCKET[0], CAP_POCKET[1])


# 덮개 속 비우기: 아랫면(왼 옆판 윗면에 얹히는 면)에서 판 주머니. 뽑을 때는 위를 봐서 서포트 필요 없음
#   (벽 두께, 주머니 앞쪽 끝 z, 주머니 위 끝 y) — 앞쪽 끝은 원뿔 자리에서, 위 끝은 D12 꼬치 구멍 뾰족한 끝에서 2 mm 넘게 떨어지게
CAP_POCKET = (2.5, 29.0, 123.0)


def plate_print(side):
    """뽑는 자세: 바깥 면이 바닥(구멍·창이 위아래로 뚫림)"""
    m = plate_asm(side)
    if side == "L":     # 바깥 면 x = −77.5 → 바닥
        return tf(m, [[0, 1, 0, -PL_Y0], [0, 0, 1, 0], [1, 0, 0, -X_PL[0]]])
    return tf(m, [[0, 1, 0, -PL_Y0], [0, 0, -1, PL_Z1], [-1, 0, 0, X_PL[3]]])


def plate_r_print():
    return plate_print("R")


def plate_l_print():
    return plate_print("L")


def cap_print():
    """뽑는 자세: 덮개 윗면이 바닥, 반달 홈이 위를 봄"""
    return tf(cap_asm(), [[1, 0, 0, -X_PL[0]], [0, 0, 1, 0], [0, -1, 0, CAP_Y1]])


# ═════════════════ 꼬치·무대 ═════════════════
def skewer_z(name, length):
    x, y = K.hole(name)
    z1 = length - K.BOARD_T
    return cyl_z(x, y, z1 - length, z1, K.SKEWER_D / 2, 32)


@lru_cache(None)
def statics():
    holes = list(HOLE_PL["L"]) + list(HOLE_PL["R"]) + [HOLE_CAP]
    board = bx(-115, 115, 3, 173, -K.BOARD_T, 0)
    for h in holes:
        x, y = K.hole(h)
        board = board - cyl_z(x, y, -7, 1, K.FIT_D / 2)
    d = dict(board=board, base=bx(-120, 120, 0, K.BASE_TOP, -33, 63), plateL=plate_asm("L"), plateR=plate_asm("R"), cap=cap_asm())
    for h in holes:
        d["sk_" + h] = skewer_z(h, SK_CAP if h == HOLE_CAP else SK_PL)
    return d


KO = dict(board="뒤판", base="바닥판", plateL="왼 옆판", plateR="오른 옆판", cap="덮개", roller="롤러", rocker="흔들 막대", knob="손잡이 꼬치",
          **{"sk_" + h: f"{h} 꼬치" for h in ("D7", "D9", "O7", "O9", "D12")})


# ═════════════════ 움직임(롤러 각 → 막대 자리) ═════════════════
# 나사 무늬: 롤러가 θ 돌면 그 무늬가 축 방향으로 −HAND·LEAD·θ/360 만큼 옮겨 감(실제 입체로 확인: 검사 「나사 따라가기」).
# 돌리는 쪽 = θ 가 느는 쪽(롤러 윗면이 앞으로 넘어옴, 손잡이를 앞으로 당겨 내림). 그때 앞 너트(왼나사)는 막대를 오른쪽으로,
# 뒤 너트(오른나사)는 왼쪽으로 민다.
def dx_follow(which, theta, dx0=0.0, theta0=0.0):
    return dx0 - HAND[which] * LEAD * (theta - theta0) / 360.0


def mesh_dx(which, theta, near):
    """그 너트가 θ 에서 틈 한가운데로 맞물리는 막대 자리 중 near 에 가장 가까운 것"""
    base = dx_follow(which, theta)
    return base + PITCH * round((near - base) / PITCH)


def cycle_poses(step=10.0, sweep=STROKE - 1.0):
    """앞으로 돌리며 한 번 왕복: 앞 너트로 막대를 −sweep 쪽에서 +sweep 까지, 레버를 넘겨 뒤 너트로 다시 −sweep 까지.
    → [(θ, dx, φ, 물린 너트)]. 물린 너트는 틈 한가운데 자리(실제로는 미는 옆면에 닿아 0.5 mm 안쪽 — 틈 검사에서 따로 잼)"""
    out = []
    th = 0.0
    dx = mesh_dx("A", th, -sweep)
    while dx < -sweep:
        th += step
        dx = dx_follow("A", th, dx, th - step)
    while dx <= sweep:
        out.append((th, dx, PHI_ENG["A"], "A"))
        th += step
        dx = dx_follow("A", th, dx, th - step)
    th += 90.0                                    # 레버를 넘기는 동안 롤러가 더 돎(막대는 멈춤)
    dx = mesh_dx("B", th, out[-1][1])
    while dx >= -sweep:
        out.append((th, dx, PHI_ENG["B"], "B"))
        th += step
        dx = dx_follow("B", th, dx, th - step)
    return out


# ═════════════════ 맞닿음 계산(입체를 흉내 낸 수식 — 검사에서 실제 입체와 대조함) ═════════════════
# 너트 안쪽 면(이 옆면·이 끝·골 바닥)을 촘촘한 점으로 찍어 막대 자세 (dx, φ)·롤러 각 θ 로 옮긴 뒤, 그 점이 롤러 속으로 들어간 깊이를 잰다.
_PS = np.radians(np.linspace(-NUT_HALF, NUT_HALF, 25))
_US = np.linspace(-NUT_W / 2, NUT_W / 2, 121)


@lru_cache(None)
def _nut_pts(which):
    psi = np.radians(NUT_MID[which]) + _PS[:, None] + 0 * _US[None, :]
    u = NUT_U[which] + _US[None, :] + 0 * _PS[:, None]
    rb = np.maximum(prof(thread_s(u, psi, HAND[which]), grow=C_FLANK, tip=R_GROOVE, floor=R_ROOT - 1.0), R_TIP)
    return u.ravel(), (rb * np.cos(psi)).ravel(), (rb * np.sin(psi)).ravel()


def roller_r(u, psi, theta):
    """롤러 겉면 반지름(롤러 가운데 기준 u, 조립 각 ψ, 롤러 각 θ 도)"""
    loc = psi - theta * DEG
    ra = prof(thread_s(u, loc, HAND["A"]))
    rb = prof(thread_s(u, loc, HAND["B"]))
    ra = np.minimum(ra, J_R + np.maximum(u - A_U0, 0.0))          # 왼끝 원뿔
    rb = np.minimum(rb, R_MID + np.maximum(u - B_U0, 0.0))        # 오른 나사 아래 끝 원뿔
    r = np.where(u < A_U1, ra, np.where(u > B_U0, rb, R_MID))
    return np.where((u < A_U0) | (u > B_U1), J_R, r)


def roller_r_own(which, u, psi, theta):
    """roller_r 와 같되 그 너트 쪽 나사부만 계산(너트는 막대가 끝까지 가도 제 쪽 나사부와 가운데 민 부분 안에만 있음 — 검사 「끝 멈춤」)"""
    loc = psi - theta * DEG
    r = prof(thread_s(u, loc, HAND[which]))
    if which == "A":
        r = np.minimum(r, J_R + np.maximum(u - A_U0, 0.0))
        return np.where(u > A_U1, R_MID, r)
    r = np.minimum(r, R_MID + np.maximum(u - B_U0, 0.0))
    return np.where(u < B_U0, R_MID, r)


def pen_many(which, theta, dxs, phi):
    """너트 점이 롤러 속으로 들어간 가장 큰 깊이(mm, 0 이하면 안 닿음)를 막대 자리 여러 개(dxs)에 대해 한꺼번에"""
    u, y, z = _nut_pts(which)
    a = (phi - PHI_ENG[which]) * DEG
    c, s_ = math.cos(a), math.sin(a)
    yy = y + D_AX
    yw = yy * c - z * s_ - D_AX
    zw = yy * s_ + z * c
    rho = np.hypot(yw, zw)
    psi = np.arctan2(zw, yw)
    uw = u[None, :] + np.asarray(dxs, float)[:, None]
    return np.max(roller_r_own(which, uw, psi[None, :], theta) - rho[None, :], axis=1)


def pen(which, theta, dx, phi):
    return float(pen_many(which, theta, [dx], phi)[0])


def free_dx(which, theta, phi, near, lim=PITCH / 2, step=0.02):
    """near 가까이에서 그 너트가 롤러에 안 닿는 막대 자리 구간 (lo, hi). near 가 닿는 자리면 가장 가까운 빈 자리를 찾아 그 구간"""
    def ok(x):
        return pen(which, theta, x, phi) <= 0.0
    x0 = near
    if not ok(x0):
        found = None
        for k in range(1, int(lim / step) + 1):
            for sg in (1, -1):
                if ok(near + sg * k * step):
                    found = near + sg * k * step
                    break
            if found is not None:
                break
        if found is None:
            return None
        x0 = found
    lo = hi = x0
    while ok(lo - step) and lo - x0 > -PITCH:
        lo -= step
    while ok(hi + step) and hi - x0 < PITCH:
        hi += step
    return lo, hi


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="110-roller.stl", label="롤러 + 손잡이(한 몸: 왼쪽 반 왼나사, 오른쪽 반 오른나사, 양 끝 굴대 지름 8 mm)", count=1, make=roller_print,
         pose="손잡이 바깥 면을 바닥에 놓고 롤러를 똑바로 세워 뽑아요. 나사산의 아래를 보는 옆면과 나사 끝 원뿔이 모두 45° 라서 서포트(출력할 때 허공을 받쳐 주는 가는 기둥) 없이 뽑혀요. 높이가 137 mm 로 가늘고 기니 브림(바닥에 넓게 깔리는 얇은 테두리)을 켜요"),
    dict(file="110-rocker.stl", label="흔들 막대(한 몸: 굴대 지름 8 mm + 팔 둘 + 반너트 둘 + 누름판)", count=1, make=rocker_print,
         pose="굴대 아래의 평평한 면을 바닥에 놓고 두 팔과 누름판이 위로 서게 뽑아요. 반너트 안쪽 나사 면은 옆을 봐서 서포트 필요 없음"),
    dict(file="110-plate-l.stl", label="왼 옆판(위가 열린 반달 홈 + 아래 동그란 구멍)", count=1, make=plate_l_print,
         pose="바깥 면을 바닥에 놓고 뽑아요. 굴대 구멍과 창은 위아래로 뚫리고, 꼬치 구멍은 위가 뾰족한 눈물 모양이라 서포트 필요 없음"),
    dict(file="110-plate-r.stl", label="오른 옆판(동그란 구멍 둘)", count=1, make=plate_r_print,
         pose="바깥 면을 바닥에 놓고 뽑아요. 서포트 필요 없음"),
    dict(file="110-cap.stl", label="덮개(왼 옆판 위, 롤러 굴대를 위에서 덮음)", count=1, make=cap_print,
         pose="덮개 윗면을 바닥에 놓고 반달 홈과 속을 비운 주머니가 위를 보게 뽑아요. 꼬치 구멍은 위가 뾰족한 눈물 모양이라 서포트 필요 없음"),
]
SKEWERS = [
    dict(len=SK_PL, count=4, use=f"옆판 고정(뒤판의 {HOLE_PL['L'][0]}·{HOLE_PL['L'][1]}·{HOLE_PL['R'][0]}·{HOLE_PL['R'][1]} 구멍에서 옆판 속까지)",
         at=list(HOLE_PL["L"]) + list(HOLE_PL["R"])),
    dict(len=SK_CAP, count=1, use=f"덮개 고정(뒤판의 {HOLE_CAP} 구멍에서 덮개 속까지)", at=[HOLE_CAP]),
    dict(len=KNOB_LEN, count=1, use="손잡이 꼬치(손잡이 끝 구멍에 꽂음)", at=[]),
]
RINGS = {2: 0, 4: 0}
BUY = []

GUIDE = dict(
    principle="실을 감는 기계에서는 실패(실을 감는 통)가 돌 때 실을 실패 위로 고르게 왔다 갔다 이끌어야 실이 한곳에 몰리지 않아요. 이 장치는 한쪽으로 고르게 도는 롤러로 막대를 고르게 밀어요. "
              "롤러의 왼쪽 반에는 왼나사(왼쪽으로 감긴 나사), 오른쪽 반에는 오른나사(오른쪽으로 감긴 나사)가 나 있어요. 롤러 아래 나란한 흔들 막대에 반너트(안쪽에 나사가 난 반쪽짜리 너트) 두 개가 달려 있어요. "
              "앞 반너트는 왼나사 앞에, 뒤 반너트는 오른나사 뒤에 있어요. 앞 반너트 바로 앞에 붙은 누름판(손으로 미는 작은 레버)으로 막대를 조금 기울이면 한쪽만 물리고 다른 쪽은 반드시 떨어져요. "
              "롤러가 한 바퀴 돌면 물린 반너트가 나사 한 바퀴만큼(12 mm) 밀려요. 같은 쪽으로 도는데 왼나사가 물리면 막대가 오른쪽으로, 오른나사가 물리면 왼쪽으로 가요. "
              "108은 홈 하나에 두 나선이 엇갈린 롤러를 따라가는 혀(홈 속을 따라 움직이는 작은 걸쇠)가 끝에서 저절로 다른 나선으로 넘어가지만, 이 장치는 나사 두 개가 따로 있고 어느 쪽을 물릴지 사람이 누름판으로 골라요. 책의 기계에서도 사람이 막대 끝의 레버를 넘겨요(여기서는 누름판이 그 일을 해요).",
    steps=[
        f"꼬치를 잘라요. {SK_PL} mm 4개, {SK_CAP} mm 2개(하나는 덮개, 하나는 손잡이). 자른 끝은 사포로 다듬어요." if SK_CAP == KNOB_LEN else
        f"꼬치를 잘라요. {SK_PL} mm 4개, {SK_CAP} mm 1개, {KNOB_LEN} mm 1개. 자른 끝은 사포로 다듬어요.",
        "왼 옆판(위가 열린 반달 홈이 있는 판)의 아래 구멍에 흔들 막대의 왼쪽 굴대(가는 막대 끝)를 끼워요. 두 팔이 위로 서고 누름판이 앞을 보게 들어요.",
        "누름판을 똑바로 세워 두 반너트를 롤러 자리에서 벌려 두고, 손잡이가 왼쪽에 오게 롤러를 위에서 내려요. 롤러가 두 반너트 사이로 들어가고 왼쪽 굴대가 왼 옆판의 반달 홈에 얹혀요.",
        "오른 옆판의 두 구멍을 롤러 오른쪽 굴대와 흔들 막대 오른쪽 굴대에 함께 맞추고 오른쪽에서 밀어 끼워요.",
        f"두 옆판을 뒤판 앞면에 대고 판의 꼬치 구멍을 {HOLE_PL['L'][0]}·{HOLE_PL['L'][1]}(왼쪽), {HOLE_PL['R'][0]}·{HOLE_PL['R'][1]}(오른쪽)에 맞춰요. "
        f"{SK_PL} mm 꼬치 4개를 뒤에서 밀어 옆판 속 끝까지 넣어요. 뒤끝은 뒤판 뒷면과 같게 해요.",
        f"덮개를 반달 홈이 아래를 보게 왼 옆판 위에 얹어 롤러 굴대를 덮고, {SK_CAP} mm 꼬치를 뒤에서 {HOLE_CAP} 로 밀어 덮개 속 끝까지 넣어요.",
        f"{KNOB_LEN} mm 꼬치를 손잡이 끝 구멍에 바닥까지 꽂아 손잡이로 써요.",
        "한 손으로 누름판을 뒤판 쪽으로 가볍게 밀고 있으면서, 다른 손으로 손잡이를 왼쪽에서 보아 시계 방향(맨 위가 앞으로 넘어오는 쪽)으로 고르게 돌려요. 막대가 오른쪽으로 고르게 가요. "
        "막대 허브(굴대의 굵은 부분) 끝과 오른 옆판 사이가 연필 굵기쯤 남으면 누름판을 앞으로 당겨 넘기고 그대로 잡고 있어요. 손잡이는 같은 쪽으로 계속 돌리는데 막대가 왼쪽으로 가요. "
        "왼쪽 끝에서도 허브와 왼 옆판 사이가 연필 굵기쯤 남으면 누름판을 다시 뒤로 밀어요.",
    ],
    ask=[
        "손잡이를 같은 쪽으로 돌리는데 막대가 어떻게 반대로 갈 수 있을까요? 누름판을 가운데에 세우면 막대는 어떻게 될까요?",
        "손잡이를 한 바퀴 돌리면 막대가 몇 mm 갈까요? 자로 재어 보고, 나사 한 줄이 한 바퀴 감기는 동안 옆으로 가는 거리와 견주어 봐요.",
        "108의 엇갈린 홈 롤러와 이 장치는 무엇이 다를까요? 어느 쪽이 실을 감는 폭을 바꾸기 쉬울까요?",
    ],
    simplify=[
        f"나사는 모델처럼 한 바퀴에 {LEAD:g} mm 나아가지만, 모델의 세 줄 대신 두 줄(산과 산 사이 {PITCH:g} mm)로 감았어요. 나사산을 받침(서포트) 없이 뽑으려면 두 옆면이 45° 여야 하는데, "
        f"세 줄이면 산과 산 사이가 {LEAD / 3:g} mm 뿐이라 너트 나사산 끝을 {0.8:g} mm 넘게 남기고 틈을 두면 너트의 산이 롤러 산에 "
        f"{(LEAD / 3 - CREST - 2 * C_FLANK / math.cos(FLANK * DEG) - 0.8) / 2:.1f} mm 밖에 걸리지 않아요(두 줄은 {R_OUT - R_TIP:.1f} mm).",
        f"그래서 산이 높아져 롤러를 모델보다 굵게 했어요(지름 15.5 mm 에서 {2 * R_OUT:g} mm). 굵으면 산 높이에 견주어 심(나사의 가운데 몸통)이 굵고, 같은 한 바퀴 {LEAD:g} mm 라도 나사가 덜 기울어요.",
        f"반너트는 롤러를 {2 * NUT_HALF:g}° 만큼만 감싸요(모델 100°). 눕혀 뽑을 때 너트 안쪽 면이 45° 보다 눕지 않게 하려고요. 반너트 폭은 {NUT_W:g} mm(모델 14.5 mm)로 줄여, 막대가 끝까지 가도 나사 안에 머물게 했어요.",
        f"모델의 레버는 막대 오른쪽 끝에 있지만, 여기서는 앞 반너트 바로 앞에 누름판으로 달았어요. 막대 끝은 옆판 구멍을 지나 미끄러져야 해서 레버를 달 수 없어요. 또 너트 높이에서 밀어야 막대가 구멍에서 덜 비틀려요. "
        f"누름판을 밀고 당기는 것은 모델처럼 손으로 해요.",
        f"모델의 롤러에는 손잡이가 없어서 왼쪽 끝에 손잡이를 한 몸으로 달았어요. 롤러를 위에서 넣을 수 있게 왼 옆판의 롤러 구멍은 위가 열린 반달 홈으로 하고 덮개로 덮었어요.",
        f"막대가 가는 거리를 한쪽 {STROKE:g} mm 로 했어요(모델 9 mm). 막대 허브 끝이 옆판에 닿는 곳이 끝이에요.",
        f"롤러 가운데를 모델 자리에서 오른쪽으로 2.5 mm 옮겼어요. 두 옆판의 꼬치가 구멍 줄에 오게 하려고요. 두 축은 뒤판 앞면에서 {ZR:g} mm 앞이에요(손잡이 손가락 자리와 꼬치 끝 60 mm 사이에서 정함).",
    ],
    note=f"반너트와 롤러 나사 사이에는 한쪽 {C_FLANK:g} mm(종이 네 장 두께쯤)의 틈이 있어요. 그래서 누름판을 넘긴 뒤 손잡이를 "
         f"{2 * C_FLANK / math.cos(FLANK * DEG) / LEAD * 360:.0f}° 쯤(한 바퀴의 {LEAD / (2 * C_FLANK / math.cos(FLANK * DEG)):.0f}분의 1쯤) 돌리는 동안은 막대가 멈춰 있다가 따라 움직여요. "
         f"막대 자리로 치면 {2 * C_FLANK / math.cos(FLANK * DEG):.1f} mm 쯤 늦어요(이렇게 노는 틈을 백래시라고 해요). 그 대신 출력이 조금 거칠어도 끼지 않아요. "
         "누름판은 돌리는 내내 가볍게 눌러 두어요. 돌리다가 손을 떼면 앞 반너트는 밀려서 빠져요. 그러면 막대가 제 무게로 앞으로 기울어 뒤 반너트가 걸렸다 빠졌다 해요. 그래서 막대가 어디로 갈지 정해지지 않아요. "
         "막대를 세우려면 손잡이를 멈춰요. 누름판을 넘기지 않고 계속 돌리면 허브가 옆판에 닿고, 반너트가 밀려 나와 딸깍거리며 헛돌아요. 그 소리가 나면 누름판을 넘겨요. "
         "롤러는 층 높이(한 층의 두께) 0.16 mm 이하로 천천히 뽑으면 나사산이 깨끗해요. 뻑뻑하면 나사와 굴대에 연필심 가루를 조금 묻혀요.",
)


# ═════════════════ 검사 도우미 ═════════════════
def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지"""
    import io
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


def overhang_layers(m, dz=0.3, allow=1.0):
    """뽑는 자세 입체를 층마다 잘라, 위층이 아래층(층 높이 × allow 만큼 45° 비탈 허용)보다 밖으로 나간 넓이(mm²): (가장 큰 층, 높이)"""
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


def _modulus(g, angles=range(0, 180, 15)):
    """단면(shapely)의 굽힘 단면 계수 Z = I / c 의 최솟값(굽히는 방향을 15° 씩 돌려 가며). 단위 mm³.
    angles = (90,) 이면 응력이 x 를 따라 바뀌는 굽힘(x 방향 힘)만"""
    g = affinity.translate(g, -g.centroid.x, -g.centroid.y)
    best = 1e9
    for a in angles:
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


@lru_cache(None)
def roller_chunk(which, u0, u1):
    """롤러의 한 나사부를 u0 ~ u1 만 떼어 낸 입체(롤러 로컬) — 촘촘한 겹침 검사를 빠르게"""
    a0, a1 = (A_U0, A_U1) if which == "A" else (B_U0, B_U1)
    lo, hi = max(u0, a0), min(u1, a1)
    return roller_threads() ^ cyl_x(0, 0, lo, hi, R_OUT + 1.0, seg=32)


def nut_chunk_overlap(which, theta, dx, phi, other=None):
    """너트(which) 와 그 둘레 롤러 나사 조각의 겹친 부피(실제 입체). other = 조각을 뗄 나사부(기본: 같은 쪽)"""
    u = NUT_U[which] + dx
    ch = roller_chunk(other or which, round(u - NUT_W / 2 - 3.0, 1), round(u + NUT_W / 2 + 3.0, 1))
    return vol(roller_place(ch, theta) ^ nut_asm(which, dx, phi))


def solid_free(which, theta, phi, dx0, sgn, lim=1.2, it=10):
    """실제 입체에서: 막대를 dx0 에서 sgn 쪽으로 옮겨 너트가 롤러 나사에 닿기까지 거리(mm)"""
    if nut_chunk_overlap(which, theta, dx0 + sgn * lim, phi) < 1e-4:
        return None
    lo, hi = 0.0, lim
    for _ in range(it):
        mid = (lo + hi) / 2
        if nut_chunk_overlap(which, theta, dx0 + sgn * mid, phi) < 1e-4:
            lo = mid
        else:
            hi = mid
    return lo


def tip_gap(which, phi):
    """막대가 φ 기울었을 때 그 너트 이 끝이 롤러 산 바깥 원에서 떨어진 거리(음수면 물림)"""
    u, y, z = _nut_pts(which)
    a = (phi - PHI_ENG[which]) * DEG
    c, s_ = math.cos(a), math.sin(a)
    yy = y + D_AX
    yw = yy * c - z * s_ - D_AX
    zw = yy * s_ + z * c
    return float(np.min(np.hypot(yw, zw)) - R_OUT)


@lru_cache(None)
def _near_limit(which):
    """그 너트 이 끝이 롤러 산 바깥 원에서 0.3 mm 안으로 들어오기 시작하는 막대 기울기(도) — 이것보다 덜 기울면 맞닿음 계산을 건너뜀"""
    lo, hi = PHI_ENG[which], 0.0                 # lo: 물림(가까움), hi: 가운데(멂)
    for _ in range(40):
        mid = (lo + hi) / 2
        if tip_gap(which, mid) < 0.3:
            lo = mid
        else:
            hi = mid
    return hi


def _near(which, phi):
    lim = _near_limit(which)
    return phi < lim if PHI_ENG[which] < 0 else phi > lim


def _pen_all(theta, dx, phi):
    p = -9.0
    for w in ("A", "B"):
        if _near(w, phi):
            p = max(p, pen(w, theta, dx, phi))
    return p


def _pen_vec(theta, cand, phi):
    p = np.full(len(cand), -9.0)
    for w in ("A", "B"):
        if _near(w, phi):
            p = np.maximum(p, pen_many(w, theta, cand, phi))
    return p


def _nearest_free(theta, dx, phi, lim, step=0.05, tol=0.005):
    """dx 에서 가장 가까운 겹치지 않는 막대 자리(lim 안). 0.05 mm 간격으로 찾은 뒤 dx 쪽으로 반씩 좁혀 0.005 mm 까지. 없으면 None"""
    if _pen_vec(theta, [dx], phi)[0] <= 0.0:
        return dx
    if lim <= 0.0:
        return None
    ks = np.arange(1, int(round(lim / step)) + 1)
    cand = dx + np.ravel(np.c_[ks, -ks]) * step          # +1, −1, +2, −2 … 순서
    hit = np.nonzero(_pen_vec(theta, cand, phi) <= 0.0)[0]
    if not len(hit):
        return None
    good = float(cand[hit[0]])
    bad = good - math.copysign(step, good - dx)
    while abs(good - bad) > tol:
        mid = (good + bad) / 2
        if _pen_vec(theta, [mid], phi)[0] <= 0.0:
            good = mid
        else:
            bad = mid
    return good


def _resolve_dx(theta, dx, phi, lim=2.0):
    """롤러가 돌아 너트를 밀면 막대가 밀려 남: 겹치지 않는 가장 가까운 dx. 없으면 None"""
    for r in (0.0, 0.2, 0.6, lim):
        x = _nearest_free(theta, dx, phi, r)
        if x is not None:
            return x
    return None


def handover(first, omega, t_flip, th0, dx_start=8.0):
    """레버 넘기기를 시간에 따라 흉내(입체를 본뜬 맞닿음 계산): 물린 너트 first 로 막대가 끝 쪽으로 가는 중에, 손이 누름판을 t_flip 초 동안
    고른 빠르기로 반대쪽 끝까지 밀고, 롤러는 내내 omega 바퀴/초로 돎. 롤러가 너트를 밀면 막대가 밀려 나고, 들어가던 너트가 롤러 산 옆면에 얹히면
    손 힘으로 옆면을 타고 미끄러져 내려가며 막대를 옆으로 민다(그 힘이 되는지는 hand_forces 의 wedge 로 따로 확인).
    → dict(ok, wait(손이 끝까지 민 뒤 물림이 끝날 때까지 롤러 각, 도), dx_max, pushed(너트가 밀려 나옴), follow(넘긴 뒤 한 바퀴 동안 막대가 간 거리))"""
    second = "B" if first == "A" else "A"
    p0, p1 = PHI_ENG[first], PHI_ENG[second]
    sgn = 1.0 if p1 > p0 else -1.0
    near = dx_start if first == "A" else -dx_start
    lo, hi = free_dx(first, th0, p0, mesh_dx(first, th0, near))
    dx = lo + 0.01 if first == "A" else hi - 0.01        # 미는 옆면에 닿은 자리
    phi = p0
    dt = min(2.0 / (omega * 360.0), t_flip / 200.0)
    t, t_end = 0.0, t_flip + 2.0 / omega
    dx_max, pushed, th = abs(dx), False, th0
    while t < t_end and abs(phi - p1) > 1e-6:
        t += dt
        th = th0 + omega * 360.0 * t
        cmd = p0 + (p1 - p0) * min(t / t_flip, 1.0)
        x = _resolve_dx(th, dx, phi)
        while x is None:                      # 막대를 어디로 밀어도 겹침 → 너트가 손을 이기고 밀려 나옴(실패로 셈)
            pushed = True
            phi -= sgn * 0.05
            x = _resolve_dx(th, dx, phi)
        dx = x
        while (cmd - phi) * sgn > 1e-9:       # 손이 누름판을 cmd 쪽으로 밂: 겹치지 않는 데까지(옆면을 타고 막대를 밀며)
            nxt = phi + sgn * min(0.05, abs(cmd - phi))
            y = _nearest_free(th, dx, nxt, 0.0)
            y = y if y is not None else _nearest_free(th, dx, nxt, 0.2)
            y = y if y is not None else _nearest_free(th, dx, nxt, 0.6)
            if y is None:
                break
            dx, phi = y, nxt
        dx_max = max(dx_max, abs(dx))
    if abs(phi - p1) > 1e-6:
        return dict(ok=False, wait=None, dx_max=dx_max, pushed=pushed, follow=0.0, lag=0.0)
    wait = max(0.0, (t - t_flip) * omega * 360.0)
    marks = [dx]
    for k in range(1, 73):                    # 넘긴 뒤 두 바퀴: 첫 바퀴에 틈(백래시)을 먹고, 둘째 바퀴에 리드만큼 따라가는지
        x = _resolve_dx(th + 10.0 * k, dx, phi)
        if x is None:
            return dict(ok=False, wait=wait, dx_max=dx_max, pushed=True, follow=0.0, lag=0.0)
        dx = x
        if k % 36 == 0:
            marks.append(dx)
    follow = marks[2] - marks[1]
    lag = abs(-HAND[second] * LEAD - (marks[1] - marks[0]))
    dx_max = max(dx_max, abs(marks[0]))
    want = -HAND[second] * LEAD
    return dict(ok=abs(follow - want) < 0.02 and not pushed and dx_max < STROKE, wait=wait, dx_max=dx_max, pushed=pushed, follow=follow, lag=lag)


# ── 힘 ──
HAND_MAX = 5.0                   # 레버를 누르는 손 힘 한도(N) — 가볍게 미는 정도
PUSH_N = 10.0                    # 손잡이·레버 끝을 옆으로 미는 힘(N)
SIGMA_MAX = 10.0                 # 세워 뽑은 축·팔의 층 사이 응력 한도(N/mm²)


@lru_cache(None)
def rocker_mass():
    """흔들 막대 질량(g)과 무게 중심(막대 로컬)"""
    import trimesh
    tm = K.to_mesh(rocker_local())
    tm = trimesh.Trimesh(tm.vertices, tm.faces) if not isinstance(tm, trimesh.Trimesh) else tm
    return tm.volume * RHO, tuple(tm.center_mass)


def lever_arm():
    """누름판 앞면 가운데(손이 미는 곳)의 막대 로컬 (y, z). 앞뒤로 미는 힘의 돌림 팔 = y"""
    g = tab2d()
    return (g.bounds[0] + g.bounds[2]) / 2, g.bounds[3]


def guide_jam():
    """막대가 두 옆판 구멍에서 끼는지: 너트가 받는 축 방향 힘은 막대 축에서 e 만큼 떨어진 곳에 걸려, 두 구멍에 비트는 힘을 만듦.
    두 구멍 안쪽 끝 사이 거리 span(보수적으로 짧게)으로 잠기기 시작하는 마찰 계수 μ* = span / (2 e)"""
    e = math.hypot(D_AX, R_OUT)
    span = (RX + PL_IN) - (RX - PL_IN)
    return span / (2 * e), e, span


def hand_forces(mu):
    """레버 끝에 필요한 손 힘(N): hold = 물린 채 돌릴 때 너트가 밀려 나오지 않게, wedge = 넘길 때 들어가던 너트가 옆면을 타고 막대를 옆으로 밀게.
    막대의 미끄럼 저항 F = μ·(구멍 받침 힘) / (1 − μ·2e/span), 받침 힘 = 막대 무게 + 손 힘과 너트 힘의 차. 나사 옆면 45°.
    롤러가 너트를 둘레 방향으로 끄는 마찰(팔 길이 = 롤러 반지름)과 무게 중심이 만드는 돌림힘(나쁜 쪽)을 더함."""
    m_g, cg = rocker_mass()
    W = m_g * G_ACC
    ly, lz = lever_arm()
    mu_j, e, span = guide_jam()
    amp = 1.0 / (1.0 - mu * 2 * e / span)
    tg = max(abs(W * (cg[1] * math.sin(p * DEG) + cg[2] * math.cos(p * DEG))) for p in (-DELTA, DELTA))
    fh = 0.5
    for _ in range(60):                           # hold: 손 힘 ↔ 받침 힘이 서로 얽혀 있어 되풀이해 맞춤
        fr = fh * ly / D_AX
        F = mu * (W + abs(fr - fh)) * amp
        torque = F * D_AX + mu * math.sqrt(2) * F * R_OUT + tg
        fh = torque / ly
    hold, F_hold = fh, F
    fh = 0.5
    for _ in range(60):                           # wedge: 너트 반지름 방향 힘 fr 의 (1−μ)/(1+μ) 가 F 를 이겨야
        F = mu * (W + abs(fh * ly / D_AX - fh)) * amp
        fr = F * (1 + mu) / (1 - mu)
        fh = (fr * D_AX + tg) / ly
    return dict(hold=hold, wedge=fh, F=F_hold, W=W, tg=tg, ly=ly, amp=amp)


R_MEAN = (R_OUT + R_ROOT) / 2    # 나사 가운데 반지름
LEAD_ANG = math.atan(LEAD / (2 * math.pi * R_MEAN))     # 나사 기울기(나선각)


def end_thrust(mu):
    """막대가 끝(허브가 옆판에 닿음)에 닿은 뒤에도 손잡이를 억지로 돌릴 때 물린 너트가 받는 축 방향 힘(N).
    knob = 손잡이 꼬치 끝을 PUSH_N 으로 돌려 나사가 낼 수 있는 힘(45° 옆면 나사, 마찰 μ: T = F·r·(tanλ + μ/cos45)/(1 − μ·tanλ/cos45))
    pop  = 누름판을 PUSH_N 으로 누르고 있어도 너트가 밀려 나오는 힘: 옆면이 너트를 밖으로 미는 힘 = 축 힘·(1−μ)/(1+μ)"""
    sec = 1.0 / math.cos(FLANK * DEG)
    tl = math.tan(LEAD_ANG)
    knob = PUSH_N * KNOB_R * (1 - mu * sec * tl) / (R_MEAN * (tl + mu * sec))
    ly, _ = lever_arm()
    pop = PUSH_N * ly / D_AX * (1 + mu) / (1 - mu)
    return dict(knob=knob, pop=pop, F=min(knob, pop))


def release_torques(mu):
    """돌리는 중에 누름판에서 손을 떼면(Nmm, + 는 막대 위가 앞으로 기우는 쪽 = 뒤 너트 쪽).
    push = 물린 앞 너트를 옆면이 밖으로 미는 돌림힘(막대를 미는 힘 F·(1−μ)/(1+μ), 팔 D_AX), grav = 무게 중심 돌림힘(기울기 φ 에서),
    pivot = 막대 굴대가 옆판 구멍에서 도는 마찰(무게만 받을 때)"""
    m_g, cg = rocker_mass()
    W = m_g * G_ACC
    amp = 1.0 / (1.0 - mu * 2 * guide_jam()[1] / guide_jam()[2])
    F = mu * W * amp
    push = F * (1 - mu) / (1 + mu) * D_AX

    def grav(p):
        return W * (cg[1] * math.sin(p * DEG) + cg[2] * math.cos(p * DEG))
    return dict(push=push, grav=grav, pivot=mu * W * SH_R, W=W, cg=cg, F=F)


def arm_stress(F):
    """물린 너트가 축 방향 힘 F 를 받을 때 그 팔(눕혀 뽑아 팔이 섬 — 층이 팔을 가로지름)의 굽힘 응력(N/mm²): 뽑는 자세 입체를
    허브 꼭대기부터 너트 가운데 높이까지 0.5 mm 마다 잘라 그 팔 부분만, 힘은 너트 가운데(롤러 축 높이)에 걸림. 두 팔 중 큰 쪽"""
    P = rocker_print()
    best = None
    for w in ("A", "B"):
        u = NUT_U[w]
        keep = box(u - NUT_W / 2 - ARM_EXTRA - 0.5, -100, u + NUT_W / 2 + ARM_EXTRA + 0.5, 100)
        h = FLAT + HUB_R + 0.5
        while h < D_AX + FLAT - 1.0:
            s = K.D.man_slice(P, h).intersection(keep)
            if not s.is_empty:
                sig = F * (D_AX + FLAT - h) / _modulus(s, (90,))          # 힘이 x(축) 방향이라 x 를 따라 응력이 바뀜
                if best is None or sig > best["sigma"]:
                    best = dict(sigma=sig, h=h - FLAT, w=w)
            h += 0.5
    return best


def journal_stress():
    """손잡이 꼬치 끝을 옆으로 PUSH_N 밀 때 왼 굴대(세워 뽑아 층이 굴대를 가로지름)의 굽힘 응력: 손잡이 허브 안쪽 면부터 옆판 구멍 속 2 mm 까지
    0.1 mm 마다 실제 입체에서 잘라 잼. 단위 N/mm²"""
    tip = CR_OUT + KNOB_DEPTH - KNOB_LEN
    R = roller_local()
    best = None
    u = CR_IN
    while u <= -PL_OUT + 2.0 + 1e-9:
        s = K.D.man_slice(tf(R, [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, -u]]), 0.0)
        z = _modulus(s)
        sig = PUSH_N * (u - tip) / z
        if best is None or sig > best["sigma"]:
            best = dict(sigma=sig, u=u, d=s.bounds[2] - s.bounds[0], arm=u - tip, Z=z)
        u += 0.1
    return best


def lever_stress():
    """누름판을 앞뒤로 PUSH_N 밀 때 앞 팔(눕혀 뽑아 팔이 위로 섬 — 층이 팔을 가로지름)의 굽힘 응력.
    뽑는 자세 입체를 굴대 위 허브 꼭대기부터 누름판 높이까지 0.5 mm 마다 잘라 앞 팔 부분만 잼"""
    P = rocker_print()
    ly, _ = lever_arm()
    top = ly + FLAT
    u = NUT_U["A"]
    keep = box(u - NUT_W / 2 - ARM_EXTRA - 0.5, -100, u + NUT_W / 2 + ARM_EXTRA + 0.5, 100)
    best = None
    h = FLAT + HUB_R + 0.5
    while h < top - 1.0:
        s = K.D.man_slice(P, h).intersection(keep)
        if not s.is_empty:
            z = _modulus(s)
            sig = PUSH_N * (top - h) / z
            if best is None or sig > best["sigma"]:
                best = dict(sigma=sig, h=h - FLAT, Z=z, arm=top - h)
        h += 0.5
    return best


def finger_check():
    """손잡이 꼬치 바깥 15 mm 둘레 지름 16 mm 원기둥(손가락)이 한 바퀴 내내 다른 부품·뒤판·바닥판에서 12 mm 이상"""
    S = statics()
    tip_x = RX + CR_OUT + KNOB_DEPTH - KNOB_LEN
    others = [S["plateL"], S["plateR"], S["cap"], S["board"], S["base"], rocker_asm(-STROKE, 0.0), rocker_asm(STROKE, 0.0),
              rocker_asm(-STROKE, -DELTA), rocker_asm(-STROKE, DELTA)]
    others += [S[k] for k in S if k.startswith("sk_")]
    worst = 99.0
    for k in range(24):
        th = 15.0 * k
        y, z, _ = knob_xyz(th)
        fing = x_prism(Point(y, z).buffer(8.0, 32), tip_x, tip_x + 15.0)
        for o in others:
            worst = min(worst, fing.min_gap(o, 13.0))
    return worst


# ═════════════════ 검사 ═════════════════
MU_LIST = (0.3, 0.5)
HO_CASES = [(om, tf_) for om, tf_ in ((0.5, 1.0), (2.0, 0.1), (1.0, 0.3))]
HO_PHASES = (0.0, 45.0, 90.0, 135.0)


def check():
    rows = []
    S = statics()
    # 1 축 자리
    holes = list(HOLE_PL["L"]) + list(HOLE_PL["R"]) + [HOLE_CAP]
    ok_h = all(K.name_of(*K.hole(h)) == h for h in holes) and K.hole(HOLE_PL["L"][0])[0] == XC_L and K.hole(HOLE_PL["R"][0])[0] == XC_R
    rows.append(K.row("축 자리: 두 축이 나란하고 옆판 구멍이 같은 줄", ok_h and abs(YR - YS - D_AX) < 1e-9,
                      f"롤러 축 높이 {YR:g} mm, 흔들 막대 축 {YS:g} mm(사이 {D_AX:g} = 모델 0.9 × 50), 둘 다 뒤판 앞면에서 {ZR:g} mm 앞, 옆으로 나란해요. "
                      f"왼 옆판 {HOLE_PL['L'][0]}·{HOLE_PL['L'][1]}, 오른 옆판 {HOLE_PL['R'][0]}·{HOLE_PL['R'][1]}, 덮개 {HOLE_CAP}"))
    # 2 나사 따라가기(실제 입체): 고른 회전 → 고른 직선
    ths = [60.0 * k for k in range(6)]
    mids, halves, cross = [], [], 0.0
    for w in ("A", "B"):
        for th in ths:
            d0 = dx_follow(w, th)
            a = solid_free(w, th, PHI_ENG[w], d0, +1, it=8)
            b = solid_free(w, th, PHI_ENG[w], d0, -1, it=8)
            if a is None or b is None:
                mids.append(9.0)
                continue
            mids.append((a - b) / 2)
            halves.append((a + b) / 2)
            lo, hi = free_dx(w, th, PHI_ENG[w], d0, step=0.005)
            cross = max(cross, abs((d0 + a) - hi), abs((d0 - b) - lo))
    dev = max(abs(m) for m in mids)
    cl_n = [h * math.cos(FLANK * DEG) for h in halves]
    ok2 = dev < 0.03 and len(halves) == 12 and cross < 0.03
    rows.append(K.row("고른 회전이 고른 직선 운동으로: 롤러 한 바퀴 = 막대 12 mm(실제 입체에서 잼)", ok2,
                      f"롤러를 60° 씩 한 바퀴(6곳) 돌리며, 물린 너트가 실제 입체에서 노는 범위의 가운데를 재면 계산한 자리(한 바퀴에 {LEAD:g} mm 고르게)에서 벗어난 것 최대 {dev:.3f} mm. "
                      f"앞 너트(왼나사)는 손잡이를 돌리는 쪽으로 막대를 오른쪽으로, 뒤 너트(오른나사)는 왼쪽으로 밀어요. "
                      f"입체를 본뜬 맞닿음 계산과 실제 입체가 어긋난 것 최대 {cross:.3f} mm"))
    rows.append(K.row("나사 틈 한쪽 0.3~0.4 mm(옆면에 수직으로), 서포트 없는 45° 옆면", 0.3 <= min(cl_n) and max(cl_n) <= 0.4 and FLANK >= 45.0,
                      f"실제 입체에서 잰 축 방향 놀이 한쪽 {min(halves):.3f}~{max(halves):.3f} mm = 옆면에 수직으로 {min(cl_n):.3f}~{max(cl_n):.3f} mm(설계 {C_FLANK:g}). "
                      f"그래서 방향을 바꾸면 막대가 {2 * min(halves):.2f} mm 쯤 늦게 따라와요(백래시). 나사산 두 옆면은 축에 수직인 면에서 {FLANK:g}°, 산 꼭대기 폭 {CREST:g} mm"))
    # 3 왕복 전체 겹침(실제 입체, 10° 마다)
    half = min(halves) if halves else 0.5
    poses = cycle_poses(10.0)
    worst_e, worst_o, wpos = 0.0, 0.0, ""
    for th, dx, phi, w in poses:
        dxc = dx - half + 0.02 if w == "A" else dx + half - 0.02     # 미는 옆면에 닿은 자리
        v = nut_chunk_overlap(w, th, dxc, phi)
        if v > worst_e:
            worst_e, wpos = v, f"{w} 너트 물림, 롤러 {th:g}°"
        o = "B" if w == "A" else "A"
        v2 = nut_chunk_overlap(o, th, dxc, phi)
        worst_o = max(worst_o, v2)
    body_gap = 99.0
    env = cyl_x(YR, ZR, RX + A_U0, RX + B_U1, R_OUT, seg=96)
    for dx in (-STROKE, 0.0, STROKE):
        for phi in (-DELTA - 0.15, 0.0, DELTA + 0.15):
            body_gap = min(body_gap, rocker_place(rocker_body_local(), dx, phi).min_gap(env, 2.0))
    left_gap = min(tip_gap(o, PHI_ENG[w]) for w, o in (("A", "B"), ("B", "A")))
    rows.append(K.row("왕복 전체에서 롤러 나사와 반너트가 겹치지 않음(실제 입체, 롤러 10° 마다)", max(worst_e, worst_o) <= TOL_V and body_gap >= 0.5 and left_gap > 3.0,
                      f"한 번 왕복({len(poses)}곳: 앞 너트로 오른쪽 끝까지, 누름판을 넘겨 뒤 너트로 왼쪽 끝까지) 물린 너트를 미는 옆면에 닿게 두고 재면 겹친 부피 최대 {worst_e:.4f} mm³{(' (' + wpos + ')') if worst_e > 0 else ''}, "
                      f"떨어진 너트 {worst_o:.4f} mm³. 떨어진 너트 이 끝은 롤러 산에서 {left_gap:.1f} mm. 팔·허브·누름판은 롤러 산 바깥 원에서 {body_gap:.2f} mm 이상(끝·가운데, 기울기 셋)"))
    # 4 방향이 바뀌는 곳: 물림이 넘어가는 동작(시간에 따라)
    res = []
    for first in ("A", "B"):
        for om, tf_ in HO_CASES:
            for th0 in HO_PHASES:
                res.append((first, om, tf_, th0, handover(first, om, tf_, th0)))
    ok4 = all(r["ok"] for *_, r in res)
    waits = [r["wait"] for *_, r in res if r["wait"] is not None]
    lags = [r["lag"] for *_, r in res]
    dxm = max(r["dx_max"] for *_, r in res)
    hf = {mu: hand_forces(mu) for mu in MU_LIST}
    ok_w = all(hf[mu]["wedge"] <= HAND_MAX and hf[mu]["hold"] <= HAND_MAX for mu in MU_LIST)
    rows.append(K.row("방향이 바뀌는 곳: 누름판을 넘기면 물림이 넘어가고 막대가 거꾸로 감(속도·마찰을 넣어 시간에 따라 흉내)", ok4 and ok_w,
                      f"롤러 빠르기 초당 0.5·1·2 바퀴, 누름판을 넘기는 데 0.1·0.3·1 초, 롤러 자리 4곳, 두 방향 = {len(res)} 경우. 모두 넘어가요: 떨어지는 너트가 먼저 빠지고(너트 둘이 함께 물리는 기울기 없음), "
                      f"들어가는 너트가 산에 얹히면 손 힘으로 옆면을 타고 미끄러져 들어가거나 롤러가 돌아 홈이 올 때까지 기다려요(가장 오래 {max(waits):.0f}° = 한 바퀴의 {max(waits) / 360 * 100:.0f}%). "
                      f"넘긴 뒤 첫 바퀴에 틈을 먹느라 {max(lags):.2f} mm 늦고, 둘째 바퀴부터는 바퀴마다 정확히 {LEAD:g} mm 거꾸로 가요. 막대가 간 끝 {dxm:.1f} mm(멈춤 턱 {STROKE:g} 안). "
                      f"너트가 무게로 들어가는 게 아니라 손이 누름판을 밀어 넣어요: 옆면을 타고 막대를 밀어 들어가는 데 손 힘 " +
                      ", ".join(f"마찰 {mu:g} 에서 {hf[mu]['wedge']:.2f}" for mu in MU_LIST) + f" N, 물린 채 돌릴 때 너트가 밀려 나오지 않게 누르는 힘 " +
                      ", ".join(f"{hf[mu]['hold']:.2f}" for mu in MU_LIST) + f" N(한도 {HAND_MAX:g} N, 막대 무게 {hf[0.5]['W']:.2f} N·무게 중심이 만드는 돌림힘 포함)"))
    # 4-2 손을 떼면: 학생 글(「돌리는 내내 누름판을 눌러 두어요」)의 까닭
    rl = {mu: release_torques(mu) for mu in MU_LIST}
    pop_r = min((r_["push"] + r_["grav"](PHI_ENG["A"])) / r_["pivot"] for r_ in rl.values())
    tip_r = [r_["grav"](0.0) / r_["pivot"] for r_ in rl.values()]
    hold_b = max(r_["grav"](PHI_ENG["B"]) / r_["push"] for r_ in rl.values())
    key_r = min(5 * mu * D_AX * (1 - mu) / (1 + mu) for mu in MU_LIST)
    cy_need = min(5 * r_["push"] / (r_["W"] * math.sin(DELTA * DEG)) for r_ in rl.values())
    rows.append(K.row("돌리는 중에 누름판에서 손을 떼면: 앞 너트는 빠지고, 어느 너트도 혼자 물려 있지 못함(그래서 내내 눌러 둠)", pop_r >= 5.0 and hold_b < 1.0,
                      f"물린 앞 너트를 나사 옆면이 밀어내는 돌림힘과 무게 돌림힘이 막대 굴대 마찰의 {pop_r:.1f} 배 이상이라 앞 너트는 반드시 빠져요. "
                      f"막대 무게 중심이 축보다 {rl[0.5]['cg'][2]:.1f} mm 앞에 있어 가운데에서 앞으로 기우는 돌림힘이 굴대 마찰의 " + "·".join(f"{t:.1f}" for t in tip_r) +
                      f" 배(마찰 {' · '.join(f'{mu:g}' for mu in MU_LIST)})라 뒤 너트 쪽으로 기울기 쉽지만, 물린 뒤에는 무게가 옆면이 밀어내는 힘의 {hold_b:.2f} 배뿐이라 뒤 너트도 걸렸다 빠졌다 해요. "
                      f"손을 떼도 한쪽에 머물게 하는 멈춤(무게나 딸깍 홈)은 넣지 않았어요: 무게로 5배를 내려면 무게 중심이 축 위 {cy_need:.0f} mm 여야 하고, "
                      f"미끄러지는 막대를 붙잡는 딸깍 홈은 그 마찰이 다시 너트를 밀어내어 홈이 막대 축에서 {key_r:.0f} mm 넘게 떨어져야 해서요"))
    # 5 안내 끼임
    mu_j, e, span = guide_jam()
    rows.append(K.row("막대 안내가 끼지 않음(잠기기 시작하는 마찰 계수 0.7 이상)", mu_j >= 1.4 * 0.5,
                      f"너트가 받는 힘은 막대 축에서 {e:.1f} mm 떨어진 곳에 걸려 두 옆판 구멍(안쪽 끝 사이 {span:g} mm)을 비틀어요. 구멍 둘이 받치므로 마찰 계수가 {mu_j:.2f} 를 넘어야 끼어요(기준 0.7). "
                      f"마찰 0.5 에서 막대를 미는 힘은 아무 비틂이 없을 때의 {hf[0.5]['amp']:.2f} 배({hf[0.5]['F']:.2f} N). 누름판을 너트 높이에 두어 손 힘이 구멍을 거의 누르지 않아요"))
    # 6 끝 멈춤
    a_in = all(A_U0 <= NUT_U["A"] + d - NUT_W / 2 and NUT_U["A"] + d + NUT_W / 2 <= A_U1 for d in (-STROKE, STROKE))
    b_in = all(B_U0 <= NUT_U["B"] + d - NUT_W / 2 and NUT_U["B"] + d + NUT_W / 2 <= B_U1 for d in (-STROKE, STROKE))
    stop_gap = [vol(rocker_asm(sg * (STROKE - 0.05), 0.0) ^ (S["plateL"] + S["plateR"])) for sg in (-1, 1)]
    stop_hit = [vol(rocker_asm(sg * (STROKE + 0.3), 0.0) ^ (S["plateL"] + S["plateR"])) for sg in (-1, 1)]
    et = {mu: end_thrust(mu) for mu in MU_LIST}
    f_stop = max(e_["F"] for e_ in et.values())
    rows.append(K.row("끝 멈춤: 막대 허브가 옆판에 닿는 곳이 끝, 그때도 너트는 나사 안", a_in and b_in and max(stop_gap) <= TOL_V and min(stop_hit) > 0.01,
                      f"허브 끝이 옆판 안쪽 면에서 {STROKE:g} mm(막대가 양쪽으로 {STROKE:g} mm 감). 끝 0.05 mm 앞 겹침 {max(stop_gap):.4f} mm³, 0.3 mm 더 가면 닿음. 끝까지 가도 앞 너트는 왼나사, 뒤 너트는 오른나사 안에 있어요. "
                      f"누름판을 늦게 넘기면 허브가 옆판에 닿고 나사 옆면(45°)이 너트를 밖으로 밀어내요. 누름판을 {PUSH_N:g} N 으로 누르고 있으면 축 방향 힘 " +
                      ", ".join(f"{e_['pop']:.0f}" for e_ in et.values()) + f" N(마찰 {' · '.join(f'{mu:g}' for mu in MU_LIST)})에서 너트가 빠져 헛돌고, 손잡이 꼬치 끝을 {PUSH_N:g} N 으로 돌려 낼 수 있는 힘은 " +
                      ", ".join(f"{e_['knob']:.0f}" for e_ in et.values()) + f" N 이라 둘 중 작은 쪽, 많아야 {f_stop:.0f} N 이 걸려요(응력은 아래 검사). 가볍게 누르면 더 일찍 빠져요"))
    # 7 축 방향 힘을 받는 턱
    pl = S["plateL"] + S["plateR"] + S["cap"]
    th_free = [vol(roller_asm(0.0, du) ^ pl) for du in (-0.12, 0.12)]
    th_hit = [vol(roller_asm(0.0, du) ^ pl) for du in (-0.25, 0.25)]
    left_face = all(vol(roller_asm(0.0, du) ^ S["plateL"]) > 0.01 for du in (-0.25, 0.25))
    right_free = all(vol(roller_asm(0.0, du) ^ S["plateR"]) <= TOL_V for du in (-0.25, 0.25))
    rows.append(K.row("축 방향 힘을 받는 턱(롤러)", max(th_free) <= TOL_V and min(th_hit) > 0.01 and left_face and right_free,
                      f"앞 너트가 막대를 오른쪽으로 밀면 롤러는 왼쪽으로 밀려 왼나사 왼끝의 45° 원뿔이 왼 옆판 안쪽 면의 원뿔 자리에, 뒤 너트일 때는 손잡이 허브 안쪽 면이 왼 옆판 바깥 면에 닿아요(틈 각 {AX_GAP:g} mm). "
                      f"두 턱이 모두 왼 옆판(+ 덮개)에 있어 오른 옆판은 축 방향 힘을 받지 않아요(롤러 오른끝과 {PL_IN - U_R1:g} mm). "
                      f"0.12 mm 밀어도 겹침 {max(th_free):.4f} mm³, 0.25 mm 밀면 그 면에 닿음. 받는 힘은 막대가 끝에 닿은 뒤 억지로 돌려도 많아야 약 {f_stop:.0f} N"))
    # 8 굴대·팔 응력
    js = journal_stress()
    ls = lever_stress()
    as_ = arm_stress(f_stop)
    tq = PUSH_N * KNOB_R
    tau = 16 * tq / (math.pi * js["d"] ** 3)
    sig_ax = f_stop / (math.pi * js["d"] ** 2 / 4)
    s_comb = js["sigma"] / 2 + math.sqrt(js["sigma"] ** 2 / 4 + tau ** 2) + sig_ax
    tooth_area = (NUT_W / PITCH) * (PITCH - CREST - 2 * C_FLANK / math.cos(FLANK * DEG)) * R_GROOVE * 2 * NUT_HALF * DEG
    rows.append(K.row(f"끝에 닿은 뒤 억지로 돌릴 때(손잡이 {PUSH_N:g} N, 누름판 {PUSH_N:g} N) 힘이 지나가는 길의 응력 {SIGMA_MAX:g} N/mm² 미만",
                      as_["sigma"] < SIGMA_MAX and s_comb < SIGMA_MAX,
                      f"너트가 받는 축 방향 힘 {f_stop:.0f} N 이 팔을 옆으로 굽혀요: 눕혀 뽑아 선 팔을 0.5 mm 마다 잘라 재면 가장 큰 곳 {as_['sigma']:.1f} N/mm²({'앞' if as_['w'] == 'A' else '뒤'} 팔, 굴대 위 {as_['h']:.1f} mm). "
                      f"롤러 왼 굴대(세워 뽑음)는 손잡이 꼬치를 미는 굽힘 {js['sigma']:.1f}, 비틂 {tau:.1f}, 당김 {sig_ax:.1f}, 세 가지를 합쳐 {s_comb:.1f} N/mm². "
                      f"반너트 이 뿌리는 이 {NUT_W / PITCH:g}개가 {2 * NUT_HALF:g}° 둘레로 받아 밀림 응력 {f_stop / tooth_area:.2f} N/mm². 힘이 이보다 커지기 전에 너트가 밀려 나오거나 손잡이가 멈춰요"))
    rows.append(K.row(f"손잡이 꼬치 끝·누름판을 {PUSH_N:g} N 으로 밀 때 세워 뽑은 굴대·팔 층 사이 응력 {SIGMA_MAX:g} N/mm² 미만", js["sigma"] < SIGMA_MAX and ls["sigma"] < SIGMA_MAX,
                      f"롤러는 세워 뽑아 층이 굴대를 가로질러요. 손잡이 허브에서 옆판 구멍 속 2 mm 까지 0.1 mm 마다 잘라 재면 가장 큰 곳 지름 {js['d']:.1f} mm, 손이 닿는 꼬치 끝까지 {js['arm']:.1f} mm → {js['sigma']:.1f} N/mm². "
                      f"흔들 막대는 눕혀 뽑아 팔이 서요. 앞 팔을 0.5 mm 마다 잘라 재면 굴대 위 {ls['h']:.1f} mm 에서 {ls['sigma']:.1f} N/mm²(누름판까지 {ls['arm']:.1f} mm). 막대 굴대는 누워 뽑혀 층을 따라 굽어요"))
    # 9 손잡이
    tip_z = ZR + KNOB_R + K.SKEWER_D / 2
    fg = finger_check()
    rows.append(K.row("손잡이(축에서 18 mm 이상, 꼬치 끝 60 mm 이내, 손가락 자리 12 mm 이상)", KNOB_R >= 18.0 and tip_z <= 60.0 and fg >= 12.0 - 1e-6,
                      f"손잡이 꼬치 구멍이 롤러 축에서 {KNOB_R:g} mm, 왼 옆판 바깥에서 돌아요. 앞으로 가장 나왔을 때 꼬치가 뒤판 앞면에서 {tip_z:.1f} mm. "
                      f"꼬치 바깥 {15:g} mm 둘레 지름 16 mm 원기둥(손가락)을 15° 씩 한 바퀴 돌려 보면 옆판·덮개·꼬치·흔들 막대(끝·기울기 넷)·뒤판·바닥판에서 가장 가까운 곳 {fg:.1f} mm"))
    # 10 부품 겹침(정지 부품과)
    worst, where = 0.0, ""
    for k in range(12):
        th = 30.0 * k
        r, kn = roller_asm(th), knob_skewer(th)
        for nm, sm in S.items():
            for lab, m in (("roller", r), ("knob", kn)):
                v = vol(m ^ sm)
                if v > worst:
                    worst, where = v, f"{KO[lab]}와 {KO[nm]}, 롤러 {th:g}°"
    for th, dx, phi, w in poses[::6] + [(0.0, -STROKE, -DELTA, "A"), (0.0, STROKE, DELTA, "B"), (0.0, STROKE, -DELTA, "A"), (0.0, -STROKE, DELTA, "B")]:
        rk = rocker_asm(dx, phi)
        for nm, sm in S.items():
            v = vol(rk ^ sm)
            if v > worst:
                worst, where = v, f"흔들 막대와 {KO[nm]}, 막대 {dx:+.1f} mm"
        v = vol(rk ^ knob_skewer(th))
        if v > worst:
            worst, where = v, "흔들 막대와 손잡이 꼬치"
    rows.append(K.row("부품 겹침 0(롤러·손잡이 꼬치 12곳, 흔들 막대 왕복 자리와 양 끝·기울기, 옆판·덮개·꼬치·뒤판·바닥판)", worst <= TOL_V, f"가장 큰 겹침 {worst:.4f} mm³ {where}".rstrip()))
    # 11 조립 순서
    pw, pwhere = 0.0, ""
    rk0 = rocker_asm(0.0, 0.0)
    for dy in (0.3, 1.0, 2.5, 4.0, 6.0, 8.0, 10.0, 13.0, 17.0, 22.0, 30.0):
        r = roller_asm(0.0).translate((0, dy, 0))
        for nm, m in (("rocker", rk0), ("plateL", S["plateL"])):
            v = vol(r ^ m)
            if v > pw:
                pw, pwhere = v, f"롤러를 {dy:g} mm 위에서 내릴 때 {KO[nm]}"
        v = vol(S["cap"].translate((0, dy, 0)) ^ (S["plateL"] + roller_asm(0.0)))
        if v > pw:
            pw, pwhere = v, f"덮개를 {dy:g} mm 위에서 얹을 때"
    for dxp in (0.5, 2.0, 5.0, 9.0, 14.0, 20.0):
        v = vol(S["plateR"].translate((dxp, 0, 0)) ^ (roller_asm(0.0) + rk0))
        if v > pw:
            pw, pwhere = v, f"오른 옆판을 오른쪽 {dxp:g} mm 에서 밀어 끼울 때"
    rows.append(K.row("조립 순서: 누름판을 세우고 롤러를 위에서 내림, 오른 옆판을 옆에서 끼움, 덮개를 위에서 얹음", pw <= TOL_V,
                      f"롤러를 30 mm 위에서 제자리까지 11곳, 오른 옆판을 20 mm 옆에서 6곳, 덮개를 위에서 11곳 재어 가장 큰 겹침 {pw:.4f} mm³ {pwhere}".rstrip() +
                      ". 누름판을 세우면(막대 기울기 0) 두 반너트 이 끝이 롤러 산에서 " + f"{tip_gap('A', 0.0):.1f} mm 벌어져 롤러가 사이로 들어가요"))
    # 12 맞닿음 계산 대조(실제 입체)
    rng = np.random.default_rng(110)
    agree, n_cmp, worst_mis = 0, 0, ""
    for _ in range(40):
        w = "A" if rng.random() < 0.5 else "B"
        th = float(rng.uniform(0, 360))
        phi = PHI_ENG[w] * float(rng.uniform(0.7, 1.0))
        dx = mesh_dx(w, th, 0.0) + float(rng.uniform(-1.2, 1.2))
        p = pen(w, th, dx, phi)
        if abs(p) < 0.04:
            continue
        v = nut_chunk_overlap(w, th, dx, phi)
        n_cmp += 1
        if (p > 0) == (v > TOL_V):
            agree += 1
        elif not worst_mis:
            worst_mis = f"(어긋남: {w} 롤러 {th:.0f}° 막대 {dx:.2f} 기울기 {phi:.2f} → 계산 {p:.3f} mm, 입체 {v:.3f} mm³)"
        if n_cmp >= 20:
            break
    rows.append(K.row("시간 흉내에 쓴 맞닿음 계산이 실제 입체와 같음", n_cmp >= 15 and agree == n_cmp,
                      f"막대 자리·기울기·롤러 각을 섞은 {n_cmp}곳(닿을락 말락 0.04 mm 안은 뺌)에서 계산과 실제 입체의 겹침이 {agree}곳 같아요 {worst_mis}".rstrip()))
    # 13 꼬치
    rows.append(K.row("꼬치 길이(5 mm 단위, 15 mm 이상)·외팔", all(sk["len"] % 5 == 0 and sk["len"] >= 15 for sk in SKEWERS)
                      and SK_PL - K.BOARD_T < PL_Z1 - 2 and SK_CAP - K.BOARD_T < PL_Z1 - 2 and KNOB_DEPTH >= 8,
                      f"옆판 {SK_PL} mm 4개: 뒤판 6 + 옆판 속 {SK_PL - K.BOARD_T:g} mm(옆판 두께 {PL_Z1:g}, 막힌 구멍 깊이 {PL_HOLE_Z1:g}). 덮개 {SK_CAP} mm: 덮개 속 {SK_CAP - K.BOARD_T:g} mm. "
                      f"모두 부품이 끝까지 감싸서 매달린 곳 없음. 손잡이 {KNOB_LEN} mm: 구멍 속 {KNOB_DEPTH:g}, {KNOB_LEN - KNOB_DEPTH:g} mm 나와요"))
    # 14 앞뒤 쌓기
    nut_front = ZR + max(roller_axis_local(PHI_ENG["A"])[1] + R_SHELL, 0) + TAB_OUT
    rows.append(K.row("앞뒤 쌓기: 축이 옆판 두께 안, 손잡이는 뒤판에 안 닿음", ZR + BORE_R + 3 <= PL_Z1 and ZR - KNOB_R - PAD_R > 1.0,
                      f"옆판 0~{PL_Z1:g} mm, 두 축 {ZR:g}(구멍 앞 살 {PL_Z1 - ZR - BORE_R:.1f}), 롤러 산 {ZR - R_OUT:.1f}~{ZR + R_OUT:.1f}, 손잡이 끝 {ZR - KNOB_R - PAD_R:g}~{ZR + KNOB_R + PAD_R:g}, "
                      f"누름판 앞면 약 {nut_front:.0f}"))
    # 15 살 두께
    walls = dict(옆판_막대구멍아래=YS - BORE_R - PL_Y0, 옆판_창=min(YS + 9.0 - YS - BORE_R, YR - BORE_R - (YR - 9.0)), 옆판_구멍앞=PL_Z1 - ZR - BORE_R,
                 옆판_꼬치구멍끝=PL_Z1 - PL_HOLE_Z1, 옆판_창앞=3.0, 옆판_꼬치와창=19.0 - PL_HOLE_Z1,
                 덮개_홈위=K.hole(HOLE_CAP)[1] - K.FIT_D / 2 * math.sqrt(2) - (YR + BORE_R), 덮개_구멍위=CAP_Y1 - K.hole(HOLE_CAP)[1] - K.FIT_D / 2,
                 덮개_구멍끝=PL_Z1 - CAP_HOLE_Z1, 너트_껍질=SHELL_T, 손잡이_끝=PAD_R - K.FIT_D / 2, 손잡이_허브=CR_HUB_R - J_R,
                 덮개_주머니와꼬치구멍=K.hole(HOLE_CAP)[1] - K.FIT_D / 2 * math.sqrt(2) - CAP_POCKET[2],
                 덮개_주머니와홈=ZR - BORE_R - CAP_POCKET[1])
    cpp = cap_print()
    for yy in (YR + 6.0, YR + 12.0):                       # 주머니를 지나는 층(뽑는 자세 높이 = 덮개 윗면에서 잰 깊이)
        mw = K.min_wall(K.D.man_slice(cpp, CAP_Y1 - yy))
        if mw is not None:
            walls[f"덮개_{yy - YR:g}"] = mw
    for h in (FLAT + 2.0, D_AX * 0.5 + FLAT, D_AX + FLAT):
        mw = K.min_wall(K.D.man_slice(rocker_print(), h))
        if mw is not None:
            walls[f"흔들막대_{h - FLAT:g}"] = mw
    for nm, m in (("왼옆판", plate_l_print()), ("오른옆판", plate_r_print())):
        mw = K.min_wall(K.D.man_slice(m, PL_T / 2))
        if mw is not None:
            walls[nm] = mw
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    tip_w = (PITCH - CREST - 2 * (R_OUT - R_TIP) * TANF) - 2 * C_FLANK / math.cos(FLANK * DEG)
    rows.append(K.row("살 두께 2 mm 이상, 나사산 꼭대기·너트 이 끝 0.8 mm 이상", wmin >= K.MIN_WALL - 1e-9 and CREST >= 0.8 and tip_w >= 0.8,
                      f"가장 얇은 곳 {wmin:.2f} mm({wname.replace('_', ' ')}). 롤러 나사산 꼭대기 폭 {CREST:g}, 반너트 이 끝 폭 {tip_w:.2f} mm, 롤러 심 반지름 {R_ROOT:g}(속이 찬 막대)"))
    # 16 서포트 없이 뽑음·한 덩어리·물샐틈·출력판
    rep, ok_ov = [], True
    pname = {"roller": "롤러(손잡이 꼬치 구멍 천장)", "rocker": "흔들 막대", "plate-l": "왼 옆판", "plate-r": "오른 옆판", "cap": "덮개"}
    for pp in PARTS:
        m = pp["make"]()
        area, _ = overhang_layers(m)
        bb = m.bounding_box()
        fits = abs(bb[2]) < 1e-6 and max(bb[3] - bb[0], bb[4] - bb[1], bb[5]) <= K.BED
        wt = _watertight(m)
        rep.append(f"{pname[pp['file'][4:-4]]} {area:.0f} mm²{'' if wt else ' 구멍 있음'}")
        ok_ov &= area < 30.0 and len(m.decompose()) == 1 and wt and fits
    rows.append(K.row("서포트 없이 뽑음(층마다 잘라 45° 보다 더 나간 곳은 작은 구멍 천장뿐), 부품마다 한 덩어리·물샐틈없음·출력판 안", ok_ov,
                      "뽑는 자세에서 그런 곳이 가장 큰 층의 넓이: " + ", ".join(rep) + ". 롤러 나사 아래 옆면·원뿔 45°, 반너트 안쪽 면은 옆을 봄, 꼬치 구멍은 위가 뾰족한 눈물 모양"))
    # 17 구멍 크기
    rows.append(K.row("구멍 크기·굴대 틈", K.FIT_D - K.SKEWER_D >= 0.05 and abs(BORE_R - J_R - 0.2) < 1e-9,
                      f"옆판·덮개·손잡이 꼬치 구멍 지름 {K.FIT_D:g} mm(꼭 끼움, 꼬치 {K.SKEWER_D:g}), 롤러·흔들 막대 굴대 지름 {2 * J_R:g} mm 와 옆판 구멍 {2 * BORE_R:g} mm(한쪽 0.2 mm). "
                      f"막대는 이 구멍에서 돌기도(기울기) 하고 미끄러지기도 해요"))
    # 18 무대 안
    xs = (RX + CR_OUT + KNOB_DEPTH - KNOB_LEN, RX + SH_X + STROKE)
    ytop = max(CAP_Y1, YR + KNOB_R + PAD_R)
    rows.append(K.row("무대 안(뒤판 가로 안, 바닥판 위)", xs[0] > K.BOARD_X[0] and xs[1] < K.BOARD_X[1] and PL_Y0 > K.BASE_TOP and ytop < K.BOARD_Y[1],
                      f"왼쪽 {-xs[0]:.1f} mm(손잡이 꼬치 끝) ~ 오른쪽 {xs[1]:.1f} mm(막대 끝이 가장 오른쪽일 때), 옆판 아래 {PL_Y0:g} mm(바닥판 윗면 {K.BASE_TOP:g}), 맨 위 {ytop:g} mm"))
    return rows


# ═════════════════ 그림 ═════════════════
TH0 = 30.0                       # 그림에 쓰는 롤러 각
DX0, PHI0 = 0.0, PHI_ENG["A"]    # 그림에 쓰는 막대 자리(앞 너트 물림)
SKC = ("#d9b47a", "#6b4f2a")


def _front(m):
    """앞에서 본 모습(x, y)"""
    return K.D.man_plan(m)


def _side(m):
    """왼쪽에서 본 모습(가로 = 앞뒤 z, 세로 = 높이 y)"""
    return K.D.man_project(tf(m, [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]))


@lru_cache(None)
def _views():
    S = statics()
    items = [(k, v) for k, v in S.items() if k not in ("board", "base")]
    items += [("roller", roller_asm(TH0)), ("rocker", rocker_asm(DX0, PHI0)), ("knob", knob_skewer(TH0))]
    fr = {k: _front(v) for k, v in items}
    sd = {k: _side(v) for k, v in items if k != "roller"}
    sd["roller"] = _side(roller_place(roller_env_local(), TH0))       # 축 방향 그림자는 산 원기둥과 같음(빠르게)
    return fr, sd


def draw_assembly():
    fr, sd = _views()
    f = K.Fig(1000, 700)
    f.text(20, 28, f"{NO:03d} {NAME} — 조립한 모습", "h", "start", px=True)
    f.text(20, 48, "주황 빗금 = 출력 부품, 갈색 = 꼬치. 왼쪽은 앞에서, 오른쪽은 왼쪽 옆에서 본 모습이에요. 그림은 앞 반너트가 물린 때예요.", "s", "start", px=True)
    sc = 2.9
    f.at(375, 615, sc)
    f.text(f.xy(-15, 0)[0], 74, "앞에서 본 모습", "t", px=True)
    f.board(cols=("A", "Q"), rows=(4, 14))
    for k in ("plateL", "plateR", "cap"):
        f.printed(fr[k], 0.9)
    f.printed(fr["rocker"], 0.95, "hp2")
    f.printed(fr["roller"], 0.95)
    f.path(fr["knob"], *SKC, 0.9)
    for h in list(HOLE_PL["L"]) + list(HOLE_PL["R"]) + [HOLE_CAP]:
        x, y = K.hole(h)
        f.text(x + (9 if h[0] == "O" else -9), y - 1, h, "hn")
    f.line(RX - 30, YS - 15, RX + 30, YS - 15, "arr", True, True)
    f.text(RX, YS - 22, f"막대가 좌우로 {STROKE:g} mm 씩", "s")
    f.label(RX - 30, YR + 8, -55, 172, "왼나사(왼쪽 반)", "start", "s")
    f.label(RX + 30, YR + 8, 25, 172, "오른나사(오른쪽 반)", "start", "s")
    f.label(RX + NUT_U["A"] + 3, YR - 9, -60, 40, "앞 반너트 + 누름판", "end", "s")
    f.label(RX + NUT_U["B"], YR - 11, 30, 40, "뒤 반너트(롤러 뒤)", "start", "s")
    f.label(RX + 25, YS + 4, 52, 58, "흔들 막대", "start", "s")
    f.label(X_PL[0] + 3, CAP_Y1 - 3, -105, 172, "덮개", "start", "s")
    f.label(RX + CR_OUT + 5, YR + 12, -112, 22, "손잡이(왼쪽 끝)", "start", "s")
    # 옆
    f.at(700, 615, sc)
    f.text(f.xy(35, 0)[0], 74, "왼쪽에서 본 모습 (왼쪽이 뒤판)", "t", px=True)
    f.path(box(-K.BOARD_T, 45, 0, 150), "#e8d3b0", "#9a7b4f", 1.2)
    f.printed(sd["plateL"], 0.5)
    for k in ("sk_D7", "sk_D9", "sk_D12"):
        f.path(sd[k], *SKC, 0.9)
    f.printed(sd["rocker"], 0.9, "hp2")
    f.printed(sd["roller"], 0.9)
    f.printed(sd["cap"], 0.6)
    f.path(sd["knob"], *SKC, 0.9)
    for y in (YR, YS):
        X, Y = f.xy(ZR, y)
        f.raw(f'<circle cx="{X:.1f}" cy="{Y:.1f}" r="3.5" fill="#2563eb"/>')
    f.dimension(-12, YS, -12, YR, f"{D_AX:g}", off=(-16, 4))
    f.dimension(0, 50, ZR, 50, f"{ZR:g}", off=(0, -6))
    ly, lz = lever_arm()
    py_, pz_ = rot2((ly, lz), PHI0)
    f.line(ZR + pz_ + 12, YS + py_, ZR + pz_ + 2, YS + py_, "arr", False, True)
    f.label(ZR + pz_ + 1, YS + py_ - 3, ZR + 22, YS + py_ - 30, "누름판: 뒤로 밀면", "start", "s")
    f.text(ZR + 22, YS + py_ - 36, "앞 너트, 앞으로 당기면", "s", "start")
    f.text(ZR + 22, YS + py_ - 42, "뒤 너트가 물려요", "s", "start")
    f.text(-3, 40, "뒤판", "s")
    lines = [f"꼬치: {SK_PL} mm 4개는 {'·'.join(HOLE_PL['L'] + HOLE_PL['R'])}(옆판), {SK_CAP} mm 는 {HOLE_CAP}(덮개), {KNOB_LEN} mm 는 손잡이.",
             f"손잡이를 같은 쪽으로 한 바퀴 돌리면 막대가 {LEAD:g} mm 가요. 누름판을 뒤로 밀면 오른쪽, 앞으로 당기면 왼쪽으로 가요.",
             "두 반너트는 롤러의 앞과 뒤에 있어서 한쪽이 물리면 다른 쪽은 반드시 떨어져요."]
    for i, ln in enumerate(lines):
        f.text(20, 640 + 20 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립")


def draw_parts():
    f = K.Fig(1000, 880)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)
    # 롤러
    title(330, 66, "롤러 + 손잡이 (1개, 한 몸) 앞에서")
    f.at(330 + 2.6 * 5, 175, 2.6)
    f.printed(_front(roller_local()))
    f.dimension(A_U0, -R_OUT - 5, A_U1, -R_OUT - 5, f"왼나사 {A_U1 - A_U0:g}", off=(0, 14))
    f.dimension(B_U0, -R_OUT - 5, B_U1, -R_OUT - 5, f"오른나사 {B_U1 - B_U0:g}", off=(0, 14))
    f.dimension(-R_OUT - 2 + U_J1 + 12, -R_OUT, -R_OUT - 2 + U_J1 + 12, R_OUT, f"지름 {2 * R_OUT:g}", off=(22, 4))
    f.text(0, R_OUT + 6, f"두 줄 나사, 한 바퀴에 {LEAD:g} mm, 옆면 45°", "s")
    f.label(CR_OUT + 2, KNOB_R, CR_OUT - 4, KNOB_R + 8, "손잡이 꼬치 구멍(깊이 8)", "end", "s")
    f.label(U_L0 + 1, -4.5, U_L0 - 8, -22, "45° 원뿔(왼 옆판 자리에 앉음)", "end", "s")
    # 확대: 맞물림 단면
    title(840, 66, "맞물린 곳 확대(축을 지나게 자름)")
    zs = 9.0
    f.at(840 - zs * NUT_U["A"], 250, zs)
    cut = [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]
    rsec = K.D.man_slice(tf(roller_place(roller_chunk("A", -34.0, -13.0), 0.0).translate((-RX, -YR, -ZR)), cut), 0.0)
    nsec = K.D.man_slice(tf(nut_asm("A", 0.0, PHI_ENG["A"]).translate((-RX, -YR, -ZR)), cut), 0.0)
    win = box(NUT_U["A"] - 9, 4, NUT_U["A"] + 9, 14.5)
    f.printed(rsec.intersection(win), 0.95)
    f.printed(nsec.intersection(win), 0.95, "hp2")
    f.text(NUT_U["A"], 3.0, "롤러 나사(왼나사)", "s")
    f.text(NUT_U["A"], 15.5, f"앞 반너트: 옆면 틈 한쪽 {C_FLANK:g}", "s")
    # 흔들 막대
    title(270, 330, "흔들 막대 (1개, 한 몸) 앞에서")
    f.at(270, 470, 1.9)
    f.printed(_front(rocker_local()))
    f.dimension(-SH_X, -9, SH_X, -9, f"{2 * SH_X:g}", off=(0, 14))
    f.label(NUT_U["A"], D_AX + 6, NUT_U["A"] - 22, D_AX + 22, "앞 반너트 + 누름판", "end", "s")
    f.label(NUT_U["B"], D_AX + 6, NUT_U["B"] + 22, D_AX + 22, "뒤 반너트", "start", "s")
    f.text(0, -27, f"굴대 지름 {2 * SH_R:g}, 허브 지름 {2 * HUB_R:g}(끝이 옆판에 닿는 곳이 끝)", "s")
    title(760, 330, "흔들 막대 왼쪽 옆 (뽑을 때 아래 평평한 면이 바닥)")
    f.at(760, 470, 1.9)
    f.printed(K.D.man_project(tf(rocker_local(), [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]])))
    f.dimension(-28, -FLAT, -28, D_AX, f"{D_AX:g}", off=(-16, 4))
    f.text(0, -12, "왼쪽이 뒤판 쪽, 오른쪽이 앞(누름판)", "s")
    # 옆판·덮개: 가운데를 옆으로 자른 모습(가로 = 앞뒤, 왼쪽이 뒤판)
    def cut_x(m, xc):
        return K.D.man_slice(tf(m, [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, xc]]), 0.0)
    for cx, nm, m, xc in ((150, "왼 옆판", plate_asm("L"), XC_L), (430, "오른 옆판", plate_asm("R"), XC_R)):
        title(cx + 55, 560, f"{nm} (1개, 두께 {PL_T:g}) 자른 모습")
        f.at(cx, 805, 2.2)
        f.printed(affinity.translate(cut_x(m, xc), 0, -PL_Y0))
        f.dimension(0, -6, PL_Z1, -6, f"{PL_Z1:g}", off=(0, 14))
        f.label(ZR + BORE_R, YR - PL_Y0, PL_Z1 + 4, YR - PL_Y0 + 8, "롤러 굴대" + (" 반달 홈" if nm == "왼 옆판" else ""), "start", "s")
        f.label(ZR + BORE_R, YS - PL_Y0, PL_Z1 + 4, YS - PL_Y0 - 8, "막대 굴대", "start", "s")
        f.text(7, 25 - PL_Y0 + 80 - 55 + 40, "꼬치", "s")
    title(780, 560, f"덮개 (1개) 가운데를 자른 모습")
    f.at(730, 760, 2.2)
    f.printed(affinity.translate(cut_x(cap_asm(), XC_L), 0, -YR))
    f.dimension(0, CAP_Y1 - YR + 4, PL_Z1, CAP_Y1 - YR + 4, f"{PL_Z1:g}", off=(0, -6))
    f.dimension(PL_Z1 + 4, 0, PL_Z1 + 4, CAP_Y1 - YR, f"{CAP_Y1 - YR:g}", off=(18, 4))
    f.text(ZR, -6, "반달 홈(아래를 봐요)", "s")
    f.text(20, -14, f"{HOLE_CAP} 꼬치 구멍: 뒤에서 깊이 {CAP_HOLE_Z1:g}", "s")
    rows_ = [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {SK_PL} mm 4개(옆판), {SK_CAP} mm 1개({HOLE_CAP} 덮개), {KNOB_LEN} mm 1개(손잡이). 멈춤 고리·더 살 것: 없음.",
             "뽑을 부품: 롤러(손잡이 한 몸)·흔들 막대·왼 옆판·오른 옆판·덮개 각 1개. 모두 서포트 없이 뽑아요(롤러는 세워서 브림을 켜요)."]
    for i, ln in enumerate(rows_):
        f.text(30, 846 + 18 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품")


def draw_steps():
    fr, _ = _views()
    base = box(-115, 5.5, 60, K.BASE_TOP)
    pl, pr, cp, ro, rk, kn = fr["plateL"], fr["plateR"], fr["cap"], fr["roller"], fr["rocker"], fr["knob"]
    pl_stack = [("뒤판", K.BOARD_T, "board"), (f"옆판(꼬치는 속 {SK_PL - K.BOARD_T:g} mm 까지)", PL_Z1, "new")]
    steps = [
        dict(cap="왼 옆판의 아래 구멍에 흔들 막대의 왼쪽 굴대를 끼워요. 누름판이 앞을 보게 들어요.", new=[pl, rk], old=[base],
             arrows=[(X_PL[0] - 25, YS, X_PL[0] - 5, YS)]),
        dict(cap="막대를 세워 두 반너트를 벌리고, 손잡이가 왼쪽에 오게 롤러를 위에서 내려 반달 홈에 얹어요.", new=[ro], old=[base, pl, rk],
             arrows=[(RX, YR + 40, RX, YR + 16)]),
        dict(cap="오른 옆판을 롤러 오른 굴대와 막대 오른 굴대에 함께 맞춰 오른쪽에서 밀어 끼워요.", new=[pr], old=[base, pl, rk, ro],
             arrows=[(X_PL[3] + 25, YR - 20, X_PL[3] + 5, YR - 20)]),
        dict(cap=f"두 옆판을 뒤판에 대고 {SK_PL} mm 꼬치 4개를 뒤에서 {'·'.join(HOLE_PL['L'] + HOLE_PL['R'])} 로 밀어 넣어요.", old=[base, pl, rk, ro, pr],
             sk=list(HOLE_PL["L"]) + list(HOLE_PL["R"]), stack=pl_stack, stack_title=f"옆판 꼬치 옆모습({SK_PL} mm)"),
        dict(cap=f"덮개를 왼 옆판 위에 얹고 {SK_CAP} mm 꼬치를 뒤에서 {HOLE_CAP} 로 밀어 넣어요.", new=[cp], old=[base, pl, rk, ro, pr],
             sk=[HOLE_CAP], sk_old=list(HOLE_PL["L"]) + list(HOLE_PL["R"]),
             stack=[("뒤판", K.BOARD_T, "board"), (f"덮개(꼬치는 속 {SK_CAP - K.BOARD_T:g} mm 까지)", PL_Z1, "new")], stack_title=f"덮개 꼬치 옆모습({SK_CAP} mm)"),
        dict(cap=f"{KNOB_LEN} mm 꼬치를 손잡이 끝 구멍에 바닥까지 꽂아요.", new=[kn], old=[base, pl, rk, ro, pr, cp],
             sk_old=list(HOLE_PL["L"]) + list(HOLE_PL["R"]) + [HOLE_CAP]),
        dict(cap="누름판을 뒤로 밀며 손잡이를 돌리면 막대가 오른쪽으로, 앞으로 당기면 같은 쪽으로 돌려도 왼쪽으로 가요.", old=[base, pl, rk, ro, pr, cp, kn],
             sk_old=list(HOLE_PL["L"]) + list(HOLE_PL["R"]) + [HOLE_CAP], arrows=[(RX - 25, YS - 14, RX + 25, YS - 14), (RX + 25, YS - 14, RX - 25, YS - 14)],
             spin=[(RX + CR_OUT, YR, KNOB_R + 9, 150, 60)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("A", "Q"), rows=(4, 14), turn=0, per_row=3, pw=296,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각. solid = 조립 좌표(뒤판 앞면 z = 0) — 이 파일 입체 그대로. 글은 GUIDE["steps"] 와 같음"""
    g = GUIDE["steps"]
    S = statics()
    return dict(
        turn=0,
        view=dict(az=-35, el=22, zoom=1.5),
        steps=[
            dict(text=g[0], add=[]),
            dict(text=g[1], add=[dict(kind="print", file="110-plate-l.stl", solid=S["plateL"]),
                                 dict(kind="print", file="110-rocker.stl", solid=rocker_asm(0.0, 0.0))]),
            dict(text=g[2], add=[dict(kind="print", file="110-roller.stl", solid=roller_asm(TH0))]),
            dict(text=g[3], add=[dict(kind="print", file="110-plate-r.stl", solid=S["plateR"])]),
            dict(text=g[4], add=[dict(kind="skewer", len=SK_PL, at=h, solid=S["sk_" + h]) for h in list(HOLE_PL["L"]) + list(HOLE_PL["R"])]),
            dict(text=g[5], add=[dict(kind="print", file="110-cap.stl", solid=S["cap"]),
                                 dict(kind="skewer", len=SK_CAP, at=HOLE_CAP, solid=S["sk_" + HOLE_CAP])]),
            dict(text=g[6], add=[dict(kind="skewer", len=KNOB_LEN, solid=knob_skewer(TH0))]),
            dict(text=g[7], add=[]),
        ])
