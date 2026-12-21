# 140 펀칭 기계의 토글 조인트 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m140.ts(키트 kit/k140.ts), 설계표 docs/mm507-sheets/140.md 를 따라 만듦.
# 손잡이 지레(ㄱ자 레버)가 가로 연결 링크(막대)로 토글(무릎 이음)의 꺾인 곳을 밀어 펴면, 아래 토글 링크 끝의 램(펀치 슬라이드)이 내려가며 힘이 크게 불어나요.
#   원본과 같은 것: 위·아래 토글 링크 0.74 둘(같음), 가로 링크 0.690, 레버 짧은 팔 0.224(왼쪽 위 143.6도), 손잡이 1.265(올림 +22.5도, 내림 −52.5도, 흔들림 75도),
#     위 고정 핀 A(−0.58, 2.66)·레버 받침 핀 O(−0.1, 1.9)의 자리, 램이 A 의 세로선 위를 미끄러짐, 펀치 끝 = 램 핀에서 0.675 아래, 무릎 치우침 0.390 → 0.104(끝에서 일직선에 8도 못 미침).
#   길이는 모델 × 60(= 모델 × 50 mm × 1.2). 까닭: 50 배면 레버 짧은 팔 11.2 mm 안에 받침 핀과 짧은 팔 핀 구멍을 살 2 mm 와 함께 넣을 수 없음(scale_reason, 검사 줄).
#   출력으로 바꾼 곳(자세한 까닭은 GUIDE.simplify): 한 몸 핀 다섯(위 받침 A·무릎·램·짧은 팔·레버 받침), 위 받침 핀 끝의 귀(위 링크를 열쇠처럼 잡아 고리·꼬치 하나 줄임),
#     핀을 굵게, 램 안내 레일(램 위는 막지 않음), 손잡이 위·아래 멈춤 기둥, 다이(판화에 흐리게 있음 — 펀치가 들어가는 홈, 앞은 지붕으로 막음), 틀 판의 창.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 0, 뒤판 z −6~0). 조립 입체는 모두 이 좌표.
# 레버 각 φ(도): 손잡이 방향각(반시계 +). 올림 +22.5° → 내림 −52.5°.
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 140
NAME = "펀칭 기계의 토글 조인트"
MODEL = "m140"

DEG = math.pi / 180
SC = 1.2
U = K.UNIT * SC                                  # 모델 1 단위 = 60 mm


def mx(v):
    return U * v


def my(v):
    return K.BASE_TOP + U * (v - 0.18)           # 모델 y 0.18 = 바닥판 윗면 8


# ═════════════════ 치수(모델 × 60) ═════════════════
A = (mx(-0.58), my(2.66))                        # 위 고정 핀 A
O = (mx(-0.10), my(1.90))                        # 레버 받침 핀 O
LK = 0.74 * U                                    # 위·아래 토글 링크 44.4
ARM = 0.224 * U                                  # 짧은 팔 13.44
HANDLE = 1.265 * U                               # 손잡이 75.9
BETA0, PHI0, SWING = 143.6, 22.5, 75.0           # 짧은 팔 방향각(올림), 손잡이 올림 각, 흔들림
PHI1 = PHI0 - SWING                              # 내림 −52.5
OFF0 = 0.39 * U                                  # 무릎 치우침(올림) 23.4


def toggle_pose(phi_deg, A, O, L, ARM, BAR, BETA0_DEG=BETA0, PHI0_DEG=PHI0):
    """토글 자세(순수 계산식): 손잡이 각 phi → 짧은 팔 핀 P, 무릎 K(A 둘레 L 과 P 둘레 BAR 의 왼쪽 교점), 램 핀 S(A 의 세로선 위)"""
    b = math.radians(BETA0_DEG + (phi_deg - PHI0_DEG))
    ax, ay = A
    px, py = O[0] + ARM * math.cos(b), O[1] + ARM * math.sin(b)
    dx, dy = px - ax, py - ay
    d = math.hypot(dx, dy)
    tol = 1e-9 * max(1.0, L, BAR)
    if d <= 0.0 or d > L + BAR + tol or d < abs(L - BAR) - tol:
        raise ValueError("교점 없음")
    a = (L * L - BAR * BAR + d * d) / (2.0 * d)
    h = math.sqrt(max(0.0, L * L - a * a))
    ux, uy = dx / d, dy / d
    k1 = (ax + a * ux - h * uy, ay + a * uy + h * ux)
    k2 = (ax + a * ux + h * uy, ay + a * uy - h * ux)
    Kn = k1 if k1[0] < k2[0] else k2
    off = ax - Kn[0]
    S = (ax, Kn[1] - math.sqrt(max(0.0, L * L - off * off)))
    return {"P": (px, py), "K": Kn, "S": S, "off": off,
            "up_deg": math.degrees(math.atan2(Kn[1] - ay, Kn[0] - ax)),
            "low_deg": math.degrees(math.atan2(S[1] - Kn[1], S[0] - Kn[0])),
            "bar_deg": math.degrees(math.atan2(py - Kn[1], px - Kn[0]))}


def _bar_len():
    """가로 링크 길이: 올림 자세(무릎 치우침 0.39)에서 무릎과 짧은 팔 핀 사이(키트 barLen140 과 같은 식)"""
    kx, ky = A[0] - OFF0, A[1] - math.sqrt(LK * LK - OFF0 * OFF0)
    b = math.radians(BETA0)
    return math.hypot(kx - (O[0] + ARM * math.cos(b)), ky - (O[1] + ARM * math.sin(b)))


BAR = _bar_len()                                 # 41.38(모델 0.6897)


def pose(phi):
    return toggle_pose(phi, A, O, LK, ARM, BAR)


# ═════════════════ 앞뒤(z) 쌓기 ═════════════════
TF = 9.0                                         # 틀 판 두께(뒤판 6 + 판 7 속에서 끝나는 15 mm 꼬치, 앞쪽 2 mm 는 막힘)
GAP = 0.6                                        # 층 사이 틈
T = 4.0                                          # 링크·램 두께
Z2 = (TF + GAP, TF + GAP + T)                    # 2층 9.6~13.6: 위 링크, 램
Z3 = (Z2[1] + GAP, Z2[1] + GAP + T)              # 3층 12.2~16.2: 아래 링크
ZV = (Z3[0], Z3[0] + 5.0)                        # 레버 판 12.2~17.2(5 mm)
Z4 = (ZV[1] + GAP, ZV[1] + GAP + T)              # 4층 17.8~21.8: 가로 링크
ZC = (Z4[1] + 0.2, Z4[1] + 2.2)                  # 머리 고리 22.0~24.0
HUB_Z0 = Z2[0]                                   # 레버 허브가 뒤로 7.6 까지
ROOT_F = GAP                                     # 핀 뿌리 둥글림(층 틈 안)

# ── 핀·구멍(지름) ──
CLR = 0.2                                        # 도는 구멍 한쪽 틈(0.25 에서 줄여 헛도는 각을 줄임)
D_A, D_K, D_S, D_P, D_O = 12.0, 14.0, 12.0, 9.0, 13.0
WALL_EYE = 4.4                                   # 링크 눈 둘레 살(구멍 놀음이 겹쳐 일직선에 더 가까워질 때의 힘까지 견디게)
WALL_A = 6.2                                     # 위 링크 위 눈(바깥 끝에 열쇠 홈을 판 쪽) 살: 홈을 빼고도 4.4 mm 남게
WALL_P = 2.2                                     # 가로 링크·레버 짧은 팔 눈 살(힘이 작아요)
# 위 받침 핀의 귀(열쇠 구멍 눈): 핀 끝에서 옆으로 나온 작은 돌기. 위 링크 눈의 홈이 귀와 맞는 각(왼쪽으로 눕힌 자세)에서만 끼워지고,
# 쓰는 각(아래로 늘어진 자세)에서는 귀가 링크를 앞에서 막아요 — 머리 고리·꼬치 하나를 줄임
LUG_R, LUG_W, LUG_ANG = 1.6, 5.0, 0.0            # 귀가 핀 밖으로 나온 길이, 폭, 방향(틀 기준, 오른쪽 0도)
LUG_Z0 = None                                    # 아래에서 정함(위 링크 앞면 + 0.3)
NOTCH_EXTRA = 0.35                               # 홈이 귀보다 넓고 깊은 양


def hole_d(d):
    return d + 2 * CLR


def eye_r(d, wall=WALL_EYE):
    return hole_d(d) / 2 + wall


LUG_Z0 = Z2[1] + 0.3                             # 귀 아랫면(45도 비탈)이 시작하는 높이
LUG_TOP = LUG_Z0 + LUG_R + 0.8                   # 귀 윗면
Z_A_TIP = LUG_TOP                                # 위 받침 핀 끝 = 귀 윗면(머리 고리·꼬치 없음)
Z_S_TIP = Z3[1] + 8.5                            # 램 핀 끝(아래 링크가 앞으로 기울어 벗겨지지 않게 길게)
Z_K_TIP = Z4[1]                                  # 무릎 핀 끝 21.8(가로 링크 앞면과 같은 높이)
Z_O_TIP = Z4[1]                                  # 받침 핀 끝 21.8
Z_P_TIP = ZV[0] - 1.0                            # 짧은 팔 핀 끝(레버 뒤로 1 mm)
HOLE_DEPTH = 8.0                                 # 핀 끝의 꼬치 구멍 깊이
CAP_OD = 20.0

# ── 램·다이·레일 ──
RAM_W, RAM_TOP, RAM_BODY = 15.0, 12.5, 44.0      # 램 폭, 램 핀에서 위쪽 몸통까지, 몸통 높이(폭을 줄이고 핀 위로 늘여 끼임을 줄임)
PUNCH_W = 12.0
PUNCH_TIP = 0.675 * U                            # 램 핀에서 펀치 끝까지 40.5(몸통 밑으로 9 mm — 맨 위에서도 펀치 밑 틈이 6 mm 아래)
RAIL_W = 5.0
RAIL_IN = RAM_W / 2 + 0.3                        # 레일 안쪽 면(한쪽 0.3)
RAIL_Z1 = Z2[1] + 0.2
SLOT_W = PUNCH_W + 1.6                           # 다이 홈(한쪽 0.8 — 램이 레일 틈만큼 기울어도 펀치가 홈 벽에 안 닿음)
SLOT_UNDER = 2.0                                 # 맨 아래에서 펀치 끝 아래 남는 홈 깊이
PAD_HW = 10.0                                    # 다이 받침 반폭
PAD_ROOF = 15.6                                  # 다이 받침 옆벽 위끝(그 위는 45도 지붕, 앞을 막아 홈 속에 손가락이 못 들어감)
BASE_TOP = 26.0                                  # 틀 바닥 띠 윗면(모델 21.7: 맨 아래 꼬치 구멍 줄 y 20 을 넣으려 올림)
PHI_TOP = PHI0 + 1.5                             # 손잡이가 위 멈춤 기둥에 닿는 각(모델 올림 22.5 도보다 조금 더)

# ── 레버 ──
HAND_R = 64.0                                    # 손잡이 꼬치 구멍이 O 에서 떨어진 거리(≥ 18)
HAND_DEPTH, HAND_LEN = 8.0, 25
BOSS_R = 5.0
HUB_R = hole_d(D_O) / 2 + 2.3
LV_ARM_W = 10.5
FINGER_R, FINGER_L = 8.0, 15.0

# ── 힘·재료 ──
MU_LOCK_MIN = 1.4 * 0.55                         # 0.77
MU_LOCK_GOAL = 1.1 * MU_LOCK_MIN                 # 0.847: 기준의 1.1배 여유
PUSH_N = 10.0
SIG_PIN = 10.0 / 1.1                             # 세워 뽑은 핀·기둥(층이 가로지름)
SIG_PLANE = 15.0 / 1.1                           # 층 방향(눈·지레 굽힘)
KT = 2.0                                         # 핀 뿌리 응력 몰림(뿌리 둥글림 0.6 mm 로 넉넉히)
SKEWER_BEND = 35.0
STOP_PIN_N = 15.0 / 1.1                          # 꼬치 뽑는 힘 기준 13.6 뉴턴(15 뉴턴을 1.1 로 나눔)
PINCH_LIM = 140.0                                # 손가락이 아파지기 시작하는 힘(뉴턴) — 끼는 힘은 이것의 4분의 1 아래

FR_SK = ["H13", "O1"]                            # 틀 고정 꼬치 구멍(뒤판 쪽에서 막힌 구멍) — 셋에서 둘로(뽑는 힘은 check 에서 잼)
SK_FRAME, SK_CAP, SK_HAND = 15, 15, 25


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def cyl_z(x, y, z0, z1, r, seg=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, seg).translate((x, y, z0))


def cone_z(x, y, z0, z1, r0, r1, seg=48):
    return mf.Manifold.cylinder(z1 - z0, r0, r1, seg).translate((x, y, z0))


def pz(shape, z0, z1):
    return K.prism(shape, z0, z1)


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def place(m, ang_deg, pos):
    return m.rotate((0, 0, ang_deg)).translate((pos[0], pos[1], 0.0))


def hull_link(p0, p1, r0, r1, n=48):
    return unary_union([Point(p0).buffer(r0, n), Point(p1).buffer(r1, n)]).convex_hull


def strip_link(p0, p1, r0, r1, half_w, n=48):
    return unary_union([Point(p0).buffer(r0, n), Point(p1).buffer(r1, n), LineString([p0, p1]).buffer(half_w, n, cap_style=2)])


def pin_up(x, y, z0, z1, d, root_up=True, hole=0.0):
    """뿌리(z0)에서 끝(z1)까지 서는 핀. 뿌리에 0.6 mm 둥글림(45° 원뿔). 끝 모서리 0.5 깎음. hole>0 이면 끝에서 HOLE_DEPTH 깊이 꼬치 구멍"""
    r = d / 2
    body = cyl_z(x, y, z0 + ROOT_F - 0.01, z1 - 0.5, r) + cone_z(x, y, z1 - 0.5, z1, r, r - 0.5)
    body = body + cone_z(x, y, z0 - 0.1, z0 + ROOT_F, r + ROOT_F + 0.1, r)
    if hole:
        body = body - cyl_z(x, y, z1 - HOLE_DEPTH, z1 + 1.0, hole / 2)
    return body


def pin_down(x, y, z_root, z_tip, d):
    """뿌리(z_root, 앞쪽)에서 뒤쪽 끝(z_tip < z_root)으로 내려가는 핀(가로 링크의 짧은 팔 핀)"""
    r = d / 2
    body = cyl_z(x, y, z_tip + 0.5, z_root - ROOT_F + 0.01, r) + cone_z(x, y, z_tip, z_tip + 0.5, r - 0.5, r)
    body = body + cone_z(x, y, z_root - ROOT_F, z_root + 0.1, r, r + ROOT_F + 0.1)
    return body


# ═════════════════ 틀 ═════════════════
_S_TOP = pose(PHI_TOP)["S"]                       # 램 핀 맨 위 자리(위 멈춤 기둥에 닿았을 때)
_S_BOT = pose(PHI1)["S"]                          # 램 핀 맨 아래 자리
TIP_BOT = _S_BOT[1] - PUNCH_TIP                   # 펀치 끝 맨 아래
BODY_BOT = _S_BOT[1] - (RAM_BODY - RAM_TOP)       # 맨 아래에서 램 몸통 아랫면
GAP_DIE = 0.3                                     # 맨 아래에서 몸통 아랫면과 다이 윗면 사이(손가락이 맨 위에서도 못 들어가게 아주 작게)
DIE_TOP = BODY_BOT - GAP_DIE                      # 다이 윗면
PEN = DIE_TOP - TIP_BOT                           # 맨 아래에서 펀치가 다이 홈 속으로 들어가는 깊이
RAIL_Y0 = DIE_TOP                                 # 레일은 다이 윗면에서 시작
SLOT_FLOOR = TIP_BOT - SLOT_UNDER
RAIL_TOP = _S_TOP[1] + RAM_TOP + 1.0              # 오른쪽 레일 위끝: 맨 위 램 몸통보다 1 mm 위(램 위를 막는 다리가 없어 램 위에 닫히는 틈이 없음)
RAIL_TOP_L = _S_TOP[1] + 11.0                     # 왼쪽 레일 위끝: 맨 아래에서 무릎이 바로 위에 오므로 12 mm 넘게 떨어지게 낮춤
UP_KNEE_R = D_K / 2 + 1.0                         # 위 링크 무릎 쪽 끝 반지름(한 몸 무릎 핀의 밑동만 감쌈)
STOP_RS2 = 40.0                                   # 위 멈춤 기둥이 레버 가장자리에 닿는 자리(O 에서 거리) — 짧은 팔에서 멀리
STOP_RS = 30.0                                    # 손잡이 멈춤 기둥이 레버 가장자리에 닿는 자리(O 에서 거리)
POST_R = 4.0


def lever_plan_local():
    """레버 판(받침 구멍이 원점, 손잡이가 +x). 구멍은 따로 뚫음"""
    h = unary_union([Point(0, 0).buffer(6.5, 48), Point(HANDLE - 5.0, 0).buffer(5.0, 48)]).convex_hull
    b0 = math.radians(BETA0 - PHI0)
    p = (ARM * math.cos(b0), ARM * math.sin(b0))
    arm = LineString([(0, 0), p]).buffer(LV_ARM_W / 2, 48, cap_style=1)
    return unary_union([h, arm, Point(0, 0).buffer(HUB_R, 64), Point(*p).buffer(eye_r(D_P, WALL_P), 48)]), p


def post_center(top=False):
    """멈춤 기둥 가운데: 아래 기둥은 내림 자세(PHI1)에서 손잡이 시계쪽 가장자리가 반지름 STOP_RS, 위 기둥은 올림 끝(PHI_TOP)에서 반시계쪽 가장자리가 반지름 STOP_RS2 에서 닿음"""
    ph = (PHI_TOP if top else PHI1) * DEG
    rs = STOP_RS2 if top else STOP_RS
    d = (math.cos(ph), math.sin(ph))
    sg = -1.0 if top else 1.0
    ncw = (sg * math.sin(ph), -sg * math.cos(ph))
    wr = 6.5 + (5.0 - 6.5) * (rs / (HANDLE - 5.0))
    return (O[0] + rs * d[0] + (wr + POST_R) * ncw[0], O[1] + rs * d[1] + (wr + POST_R) * ncw[1])


def frame_plan():
    base = box(-68.4, K.BASE_TOP, 45.6, BASE_TOP)
    spine = box(-50.0, BASE_TOP - 1.0, -10.3, 130.0)
    lobe = box(-50.0, 129.0, -21.0, 168.7)
    boss = Point(*O).buffer(HUB_R + 0.2, 64)
    ped = box(A[0] - PAD_HW, BASE_TOP - 1.0, A[0] + PAD_HW, DIE_TOP)
    px, py = post_center()
    tab = box(-12.0, py - POST_R - 1.0, px + POST_R + 1.0, py + POST_R + 1.0)
    qx, qy = post_center(True)
    tab2 = box(-22.0, qy - POST_R - 1.0, qx + POST_R + 1.0, qy + POST_R + 1.0)
    plan = unary_union([base, spine, lobe, boss, ped, tab, tab2])
    return plan


@lru_cache(None)
def frame_solid():
    m = pz(frame_plan(), 0.0, TF)
    for n in FR_SK:                                  # 막힌 꼬치 구멍: 뒤판 쪽에서 7 mm(앞 2 mm 는 막힘)
        x, y = K.hole(n)
        m = m - cyl_z(x, y, -1.0, TF - 2.0, K.FIT_D / 2) - cone_z(x, y, TF - 2.0 - 0.01, TF - 2.0 + K.FIT_D / 2, K.FIT_D / 2, 0.05)   # 뾰족 지붕(받침 없이)
    # 다이: 펀치가 들어가는 홈이 있는 받침. 홈 앞은 45도 지붕으로 막힘(손가락이 홈 속에 못 들어감, 받침 없이 뽑힘)
    m = m + die_solid()
    # 레일 둘(위를 막는 다리 없음 — 위 멈춤은 손잡이 위 멈춤 기둥)
    xl, xr = A[0] - RAIL_IN, A[0] + RAIL_IN
    m = m + bx(xl - RAIL_W, xl, RAIL_Y0, RAIL_TOP_L, TF - 0.01, RAIL_Z1) + bx(xr, xr + RAIL_W, RAIL_Y0, RAIL_TOP, TF - 0.01, RAIL_Z1)
    # 핀: 위 받침 A(끝에 귀), 레버 받침 O(끝에 꼬치 구멍)
    m = m + pin_up(A[0], A[1], TF, Z_A_TIP, D_A) + lug_solid()
    m = m + pin_o()
    # 손잡이 멈춤 기둥 둘(아래·위)
    for top in (False, True):
        px, py = post_center(top)
        m = m + cyl_z(px, py, TF - 0.01, ZV[1], POST_R, 32)
    # 창(무게·출력 시간 줄이기): 움직이는 부품이 지나가지 않는 곳만 뚫음
    w = frame_windows()
    if not w.is_empty:
        m = m - pz(w, -1.0, TF + 1.0)
    return m


D_O2 = 11.0                                       # 레버 받침 핀의 레버 앞쪽(가로 링크 층을 지나는 곳) 지름 — 가로 링크 끝 눈이 스치지 않게 가늘게


def pin_o():
    """레버 받침 핀: 레버 허브 높이까지 지름 D_O, 그 앞(가로 링크 층·머리 고리)은 D_O2, 끝에 꼬치 구멍"""
    z_step = ZV[1] + 0.3
    m = pin_up(O[0], O[1], TF, z_step, D_O) + cyl_z(O[0], O[1], z_step - 0.6, Z_O_TIP - 0.5, D_O2 / 2) + cone_z(O[0], O[1], Z_O_TIP - 0.5, Z_O_TIP, D_O2 / 2, D_O2 / 2 - 0.5)
    return m - cyl_z(O[0], O[1], Z_O_TIP - HOLE_DEPTH, Z_O_TIP + 1.0, K.FIT_D / 2)


def _prism_y(shape_xz, y0, y1):
    """(x, z) 평면 모양을 y0~y1 로 밀어낸 입체"""
    return K.prism(shape_xz, -y1, -y0).rotate((90.0, 0.0, 0.0))


def die_solid():
    """다이 받침(가운데 x = 램 줄): 바깥 옆벽 반폭 PAD_HW, 위는 45도 지붕. 속 홈 폭 SLOT_W, 홈 위도 45도 지붕(홈 앞이 막힘)"""
    h, w = PAD_HW, SLOT_W / 2
    outer = Polygon([(-h, TF - 0.01), (h, TF - 0.01), (h, PAD_ROOF), (1.6, PAD_ROOF + h - 1.6), (-1.6, PAD_ROOF + h - 1.6), (-h, PAD_ROOF)])   # 지붕 꼭대기는 3.2 mm 평평(얇은 끝이 없게)
    zi = Z2[1] + 0.4
    inner = Polygon([(-w, TF - 1.0), (w, TF - 1.0), (w, zi), (0.0, zi + w), (-w, zi)])
    m = _prism_y(outer, SLOT_FLOOR - 2.5, DIE_TOP) - _prism_y(inner, SLOT_FLOOR, DIE_TOP + 1.0)
    return m.translate((A[0], 0.0, 0.0))


def lug_solid():
    """위 받침 핀 끝의 귀: 핀 밖으로 LUG_R, 폭 LUG_W, 아랫면 45도 비탈(받침 없이 뽑힘)"""
    r = D_A / 2
    blk = bx(0.0, r + LUG_R, -LUG_W / 2, LUG_W / 2, LUG_Z0, LUG_TOP)
    cone = cone_z(0.0, 0.0, LUG_Z0 - 0.5, LUG_TOP, r - 0.5, r + (LUG_TOP - LUG_Z0), 96)
    return (blk ^ cone).rotate((0, 0, LUG_ANG)).translate((A[0], A[1], 0.0))


def notch_local():
    """위 링크 위 눈의 열쇠 홈(링크 좌표, 링크 바깥 끝 = 180도 쪽): 귀보다 NOTCH_EXTRA 넓고 깊게"""
    r = D_A / 2 + LUG_R + NOTCH_EXTRA
    return box(-r, -(LUG_W / 2 + NOTCH_EXTRA), 0.0, LUG_W / 2 + NOTCH_EXTRA)


UP_INSERT = LUG_ANG + 180.0                       # 위 링크를 끼우는 각(홈이 귀와 맞음): 180 = 왼쪽으로 눕힘


@lru_cache(None)
def swept_plan():
    """올림 끝부터 멈춤까지 움직이는 부품 전부가 지나가는 자리(앞에서 본 모습)"""
    out = []
    for k in range(32):
        ph = PHI0 - (PHI0 - PHI1 + 1.0) * k / 31
        for nm, mm in movers(ph).items():
            out.append(K.D.man_plan(mm))
    return unary_union(out)


@lru_cache(None)
def frame_windows():
    """틀 판의 창: 틀 가장자리에서 3 mm, 움직이는 부품 자리에서 4 mm, 꼬치 구멍·다이 받침·멈춤 기둥에서 떨어진 곳을 가로 20 mm 칸(살 3 mm)으로 나눠 뚫음"""
    fp = frame_plan()
    keep = [swept_plan().buffer(4.0, 16), box(A[0] - PAD_HW - 3, K.BASE_TOP, A[0] + PAD_HW + 3, DIE_TOP + 3), Point(*post_center()).buffer(POST_R + 3.0, 24),
            Point(*post_center(True)).buffer(POST_R + 3.0, 24),
            Point(*O).buffer(HUB_R + 4.0, 32), Point(*A).buffer(D_A / 2 + LUG_R + 5.0, 32),
            box(A[0] - RAIL_IN - RAIL_W - 3.0, RAIL_Y0 - 3.0, A[0] + RAIL_IN + RAIL_W + 3.0, RAIL_TOP + 3.0)]     # 레일 밑은 막힌 판(레일이 허공에 뜨지 않게)
    keep += [Point(*K.hole(n)).buffer(K.FIT_D / 2 + 3.5, 24) for n in FR_SK]
    free = fp.buffer(-3.0, 16).difference(unary_union(keep))
    cells = unary_union([box(x0, -10, x0 + 20.0, 200) for x0 in np.arange(-80.0, 60.0, 23.0)])
    win = free.intersection(cells).buffer(-1.0, 16).buffer(1.0, 16)
    parts = [g for g in getattr(win, "geoms", [win]) if g.area > 40.0 and g.buffer(-2.5).area > 0]
    return unary_union(parts) if parts else Polygon()


# ═════════════════ 램 ═════════════════
@lru_cache(None)
def ram_local():
    """램(원점 = 램 핀 S): 몸통 폭 17, 아래로 펀치(폭 12), 앞(z 11.6)에서 선 핀"""
    body = box(-RAM_W / 2, -RAM_BODY + RAM_TOP, RAM_W / 2, RAM_TOP)
    punch = box(-PUNCH_W / 2, -PUNCH_TIP, PUNCH_W / 2, -RAM_BODY + RAM_TOP + 0.5)
    m = pz(unary_union([body, punch]), Z2[0], Z2[1])
    return m + pin_up(0.0, 0.0, Z2[1], Z_S_TIP, D_S)


def ram_at(phi):
    s = pose(phi)["S"]
    return ram_local().translate((s[0], s[1], 0.0))


# ═════════════════ 링크 ═════════════════
@lru_cache(None)
def up_local():
    """위 링크(원점 = A, +x 가 무릎 쪽): A 쪽 눈 구멍(바깥 끝에 귀가 지나가는 열쇠 홈), 무릎 쪽 끝에 한 몸 핀(앞으로 선 핀, 끝에 꼬치 구멍)"""
    shape = hull_link((0.0, 0.0), (LK, 0.0), eye_r(D_A, WALL_A), UP_KNEE_R)
    shape = shape.difference(Point(0.0, 0.0).buffer(hole_d(D_A) / 2, 64)).difference(notch_local())
    return pz(shape, Z2[0], Z2[1]) + pin_up(LK, 0.0, Z2[1], Z_K_TIP, D_K, hole=K.FIT_D)


@lru_cache(None)
def low_local():
    """아래 링크(원점 = 무릎 K, +x 가 램 핀 S 쪽): 눈 구멍 둘"""
    shape = hull_link((0.0, 0.0), (LK, 0.0), eye_r(D_K), eye_r(D_S))
    shape = shape.difference(Point(0.0, 0.0).buffer(hole_d(D_K) / 2, 64)).difference(Point(LK, 0.0).buffer(hole_d(D_S) / 2, 64))
    return pz(shape, Z3[0], Z3[1])


@lru_cache(None)
def bar_local():
    """가로 링크(원점 = 무릎 K, +x 가 짧은 팔 핀 P 쪽): 무릎 눈 구멍, P 쪽 끝에서 뒤로 서는 한 몸 핀"""
    shape = strip_link((0.0, 0.0), (BAR, 0.0), eye_r(D_K), eye_r(D_P, WALL_P), 3.5)
    shape = shape.difference(Point(0.0, 0.0).buffer(hole_d(D_K) / 2, 64))
    return pz(shape, Z4[0], Z4[1]) + pin_down(BAR, 0.0, Z4[0], Z_P_TIP, D_P)


# ═════════════════ 레버 ═════════════════
@lru_cache(None)
def lever_local():
    """레버(받침 구멍이 원점, 손잡이 +x): 판 z 12.2~17.2, 허브(뒤로 z 7.6), 손잡이 구멍 둘레 뒤 돋을(z 6.2~)"""
    plan, p = lever_plan_local()
    m = pz(plan, ZV[0], ZV[1])
    m = m + cyl_z(0.0, 0.0, HUB_Z0, ZV[0] + 1.0, HUB_R - 0.05, 64)
    hz0 = ZV[1] - HAND_DEPTH - K.FIT_D / 2 - 3.0                         # 손잡이 구멍 뾰족 지붕 끝 뒤로 3 mm 살
    m = m + cyl_z(HAND_R, 0.0, hz0, ZV[0] + 1.0, BOSS_R, 48)
    m = m - cyl_z(0.0, 0.0, HUB_Z0 - 1.0, ZV[1] + 1.0, hole_d(D_O) / 2, 64)
    m = m - cyl_z(p[0], p[1], ZV[0] - 1.0, ZV[1] + 1.0, hole_d(D_P) / 2, 48)
    hb = ZV[1] - HAND_DEPTH
    cone = mf.Manifold.cylinder(K.FIT_D / 2, 0.05, K.FIT_D / 2, 48).translate((HAND_R, 0.0, hb - K.FIT_D / 2))     # 막힌 끝 45° 뾰족 지붕(뒤쪽으로)
    m = m - cyl_z(HAND_R, 0.0, hb - 0.01, ZV[1] + 1.0, K.FIT_D / 2, 48) - cone
    return m


def lever_at(phi):
    return lever_local().rotate((0, 0, phi)).translate((O[0], O[1], 0.0))


# ═════════════════ 고리(머리 고리)·꼬치 ═════════════════
def cap_solid(x, y, z0=None):
    z0 = ZC[0] if z0 is None else z0
    return cyl_z(x, y, z0, z0 + 2.0, CAP_OD / 2, 64) - cyl_z(x, y, z0 - 1.0, z0 + 3.0, K.RING_D / 2, 48)


def cap_print():
    return cyl_z(0.0, 0.0, 0.0, 2.0, CAP_OD / 2, 64) - cyl_z(0.0, 0.0, -1.0, 3.0, K.RING_D / 2, 48)


def sk_cap(x, y, z_tip=None):
    """핀 끝의 꼬치: 핀 속 8 mm + 앞으로 7 mm(머리 고리 0.2 띄움 + 2 + 5 쯤)"""
    z_tip = Z_K_TIP if z_tip is None else z_tip
    return cyl_z(x, y, z_tip - HOLE_DEPTH, z_tip + 7.0, K.SKEWER_D / 2, 32)


def hand_xy(phi):
    return (O[0] + HAND_R * math.cos(phi * DEG), O[1] + HAND_R * math.sin(phi * DEG))


HAND_TIP = ZV[1] - HAND_DEPTH + HAND_LEN                    # 손잡이 꼬치 끝 z


def sk_hand(phi):
    x, y = hand_xy(phi)
    return cyl_z(x, y, ZV[1] - HAND_DEPTH, HAND_TIP, K.SKEWER_D / 2, 32)


def finger_at(phi):
    x, y = hand_xy(phi)
    return cyl_z(x, y, HAND_TIP - FINGER_L, HAND_TIP, FINGER_R, 48)


def sk_frame(name):
    x, y = K.hole(name)
    return cyl_z(x, y, -8.0, TF - 2.0, K.SKEWER_D / 2, 32)


@lru_cache(None)
def board_solid():
    m = bx(-115, 115, 3, 173, -K.BOARD_T, 0)
    for n in FR_SK:
        x, y = K.hole(n)
        m = m - cyl_z(x, y, -7, 1, K.FIT_D / 2)
    return m


def stage_base():
    return bx(-120, 120, 0, K.BASE_TOP, -33, 63)


def statics():
    out = dict(board=board_solid(), stage=stage_base(), frame=frame_solid(), capO=cap_solid(*O), skO=sk_cap(*O))
    for n in FR_SK:
        out["sk" + n] = sk_frame(n)
    return out


def movers(phi):
    p = pose(phi)
    kx, ky = p["K"]
    return dict(
        ram=ram_at(phi),
        up=place(up_local(), p["up_deg"], A),
        low=place(low_local(), p["low_deg"], p["K"]),
        bar=place(bar_local(), p["bar_deg"], p["K"]),
        lever=lever_at(phi),
        capK=cap_solid(kx, ky),
        skK=sk_cap(kx, ky),
        hand=sk_hand(phi),
    )


KO = dict(board="뒤판", stage="바닥판", frame="틀", capO="받침 머리 고리", skO="받침 핀 꼬치", ram="램", up="위 링크", low="아래 링크", bar="가로 링크",
          lever="레버", capK="무릎 머리 고리", skK="무릎 핀 꼬치", hand="손잡이 꼬치", **{"sk" + n: f"{n} 꼬치" for n in FR_SK})


# ═════════════════ 재기·겹침 도우미 ═════════════════
def bisect_free(f, lo, hi, it=16, tol=1e-4):
    """f(t) = 겹침 부피. lo 에서 안 겹치고 hi 에서 겹칠 때 닿기 직전 t"""
    if f(hi) < tol:
        return None
    for _ in range(it):
        mid = (lo + hi) / 2
        if f(mid) < tol:
            lo = mid
        else:
            hi = mid
    return lo


def _bb_hit(a, b, pad=0.05):
    x, y = a.bounding_box(), b.bounding_box()
    return all(x[i] <= y[i + 3] + pad and y[i] <= x[i + 3] + pad for i in range(3))


def pair_overlaps(objs):
    """쌍마다 겹친 부피의 가장 큰 것: (부피, 이름 쌍)"""
    names = list(objs)
    worst, where = 0.0, ""
    for i, a in enumerate(names):
        for b in names[i + 1:]:
            if a in ("board", "stage") and b in ("board", "stage"):
                continue
            if not _bb_hit(objs[a], objs[b]):
                continue
            v = vol(objs[a] ^ objs[b])
            if v > worst:
                worst, where = v, f"{KO[a]}와 {KO[b]}"
    return worst, where


def stop_low():
    """손잡이가 멈춤 기둥에 닿는 각(실제 입체로 잼)"""
    F = frame_solid()
    return bisect_free(lambda p: vol(lever_at(p) ^ F), -50.0, -58.0)


def stop_top():
    """손잡이가 위 멈춤 기둥에 닿는 각(실제 입체로 잼)"""
    F = frame_solid()
    return bisect_free(lambda p: vol(lever_at(p) ^ F), PHI0, 40.0)


def dphi_dS(phi, d=0.02):
    """램 핀 높이가 손잡이 각 1 라디안에 변하는 양(mm) — 계산식과 실제 입체 둘 다"""
    a = (pose(phi + d)["S"][1] - pose(phi - d)["S"][1]) / (2 * d * DEG)
    ra, rb = ram_at(phi + d).bounding_box(), ram_at(phi - d).bounding_box()
    b = (ra[1] - rb[1]) / (2 * d * DEG)                      # 펀치 끝(램 입체 맨 아래)의 높이 변화
    return a, b


def gain(phi, hand_r=HAND_R):
    """손으로 손잡이 꼬치 자리를 밀 때 램이 누르는 힘 ÷ 손 힘(가상 일)"""
    a, _ = dphi_dS(phi)
    return hand_r / abs(a)


# ═════════════════ 힘이 지나가는 길 ═════════════════
def _unit(a, b):
    d = math.hypot(b[0] - a[0], b[1] - a[1])
    return ((b[0] - a[0]) / d, (b[1] - a[1]) / d)


def gain_play(phi, play=2 * CLR):
    """구멍 놀음(링크 길이 ±play, 받침 핀 ±CLR)이 가장 불리하게 겹쳐 토글이 일직선에 더 가까워졌을 때의 배력(가장 큰 값)"""
    best = 0.0
    for du in (-play, 0.0, play):
        for dl in (-play, 0.0, play):
            for db in (-play, 0.0, play):
                for do in ((0.0, 0.0), (CLR, 0.0), (-CLR, 0.0), (0.0, CLR), (0.0, -CLR)):
                    f = lambda q: pose_gen(q, LK + du, LK + dl, BAR + db, do)
                    ds = (f(phi + 0.01) - f(phi - 0.01)) / (0.02 * DEG)
                    best = max(best, HAND_R / abs(ds))
    return best


def force_state(phi, hand=PUSH_N, g=None):
    """손 hand 뉴턴(손잡이 꼬치 자리, 내리는 쪽)이 램을 누르는 힘으로 불어난 것이 길을 따라 가는 힘. 램이 막혀 있다고 봄.
    가상 일로 램 힘, 아래 링크 힘 → 무릎 점의 힘 평형으로 위 링크 힘과 가로 링크 힘 → 레버 모멘트 평형으로 되확인 → 받침 핀 반작용"""
    p = pose(phi)
    Kp, Sp, Pp = p["K"], p["S"], p["P"]
    f_p = hand * (gain(phi) if g is None else g)
    drop = Kp[1] - Sp[1]
    f_low = f_p * LK / drop                                        # 아래 링크(압축)
    a = _unit(Kp, A)
    s = _unit(Kp, Sp)
    q = _unit(Kp, Pp)
    # −f_up·a − f_low·s + t·q = 0  (무릎 점에 가해지는 힘)
    mat = np.array([[-a[0], q[0]], [-a[1], q[1]]])
    rhs = np.array([f_low * s[0], f_low * s[1]])
    f_up, t = np.linalg.solve(mat, rhs)
    fb = (-t * q[0], -t * q[1])                                    # 가로 링크가 레버 P 에 거는 힘
    tau_bar = (Pp[0] - O[0]) * fb[1] - (Pp[1] - O[1]) * fb[0]
    ph = phi * DEG
    fh = (hand * math.sin(ph), -hand * math.cos(ph))               # 손이 손잡이 꼬치를 미는 힘(시계쪽)
    xh, yh = hand_xy(phi)
    tau_hand = (xh - O[0]) * fh[1] - (yh - O[1]) * fh[0]
    ro = (-(fb[0] + fh[0]), -(fb[1] + fh[1]))                      # 받침 핀이 레버에 거는 힘
    return dict(f_p=f_p, f_low=f_low, f_up=float(f_up), t=float(t), ro=ro, fb=fb, fh=fh, ro_mag=math.hypot(*ro), balance=tau_bar + tau_hand,
                a=a, s=s, q=q, theta=math.degrees(math.asin(p["off"] / LK)))


def pin_moments(st):
    """무릎 핀(위 링크 한 몸)이 뿌리에서 받는 굽힘 모멘트: 아래 링크는 뿌리에서 아래 링크 층 가운데까지, 가로 링크는 가로 링크 층 가운데까지의 팔"""
    za = (Z3[0] + Z3[1]) / 2 - Z2[1]
    zb = (Z4[0] + Z4[1]) / 2 - Z2[1]
    fl = (-st["f_low"] * st["s"][0], -st["f_low"] * st["s"][1])
    fb = (st["t"] * st["q"][0], st["t"] * st["q"][1])
    mxv = -(za * fl[1] + zb * fb[1])
    myv = za * fl[0] + zb * fb[0]
    return math.hypot(mxv, myv)


def zsec(d, di=0.0):
    return math.pi * (d ** 4 - di ** 4) / (32.0 * d)


def force_table(step=3.0):
    """손잡이 각마다 힘·응력(끝까지). 가장 나쁜 값을 돌려줌"""
    rows = []
    phi = PHI0
    while phi >= PHI1 - 1e-9:
        st = force_state(phi)
        za = (Z2[0] + Z2[1]) / 2 - TF                              # 위 받침 핀 뿌리에서 위 링크 가운데
        zs = (Z3[0] + Z3[1]) / 2 - Z2[1]
        zp = Z4[0] - (ZV[0] + ZV[1]) / 2
        zo = (ZV[0] + ZV[1]) / 2 - TF
        sg = dict(
            pinA=KT * st["f_up"] * za / zsec(D_A),
            pinS=KT * st["f_low"] * zs / zsec(D_S),
            pinK=KT * pin_moments(st) / zsec(D_K),
            pinP=KT * abs(st["t"]) * zp / zsec(D_P),
            pinO=KT * st["ro_mag"] * zo / zsec(D_O),
            eyeA=st["f_up"] / (2 * WALL_EYE * T),
            eyeK=max(st["f_low"], st["f_up"]) / (2 * WALL_EYE * T),
            eyeS=st["f_low"] / (2 * WALL_EYE * T),
            eyeBar=abs(st["t"]) / (2 * WALL_P * T),
            eyeLv=abs(st["t"]) / (2 * WALL_P * (ZV[1] - ZV[0])),
        )
        rows.append((phi, st, sg))
        phi -= step
    st = force_state(PHI1)
    za = (Z2[0] + Z2[1]) / 2 - TF
    return rows


def lever_stress(st):
    """레버 굽힘(판에 누운 층 방향): 손잡이 뿌리 단면(폭 13, 두께 5)에 손 힘, 짧은 팔 허브 곁 단면(폭 10.5)에 가로 링크 힘"""
    th = ZV[1] - ZV[0]
    s_h = PUSH_N * (HAND_R - HUB_R) / (th * 13.0 ** 2 / 6)
    s_a = abs(st["t"]) * (ARM - HUB_R) / (th * LV_ARM_W ** 2 / 6)
    return max(s_h, s_a)


# ═════════════════ 램이 레일에서 끼이는 한계(잠김) ═════════════════
# 램(몸통 폭 RAM_W)은 레일 사이에서 네 모서리(위·아래 × 왼·오른)로만 레일에 닿을 수 있어요. 아래 링크는 두 핀(무릎·램)에만 힘을 받는 막대라
# 힘의 줄은 두 핀의 마찰 원(반지름 = 마찰 계수 × 핀 반지름)에 닿는 줄 — 그래서 핀 마찰이 램을 미는 힘의 방향과 자리를 바꿔요.
# 위 받침·레버 받침·짧은 팔 핀의 마찰은 손 힘이 얼마나 들지(효율)만 바꾸고 램 쪽 힘의 방향은 바꾸지 않아요.
def _ram_corners(phi):
    """램이 레일에 닿을 수 있는 네 곳(램 핀 기준): 위쪽은 몸통 위 모서리, 다만 왼쪽 레일이 그보다 낮게 끝나면 레일 위끝"""
    h, low = RAM_W / 2, RAM_BODY - RAM_TOP
    sy = pose(phi)["S"][1]
    return [(-h, min(RAM_TOP, RAIL_TOP_L - sy), 1.0), (h, min(RAM_TOP, RAIL_TOP - sy), -1.0), (-h, -low, 1.0), (h, -low, -1.0)]   # (x, y, 벽이 미는 x 방향)


def _ram_pairs(phi):
    """동시에 닿을 수 있는 두 곳: 같은 벽 둘, 또는 양쪽 벽인데 높이 차가 램이 틈만큼 기울어야 닿는 만큼(몸통 폭과 레일 사이로 정해짐) 이상"""
    cs = _ram_corners(phi)
    smin = math.sqrt((2 * RAIL_IN) ** 2 - RAM_W ** 2)
    return [(cs[i], cs[j]) for i in range(4) for j in range(i + 1, 4) if not (cs[i][2] != cs[j][2] and abs(cs[i][1] - cs[j][1]) < smin)]


def _link_lines(phi, mu, push):
    """아래 링크 힘의 줄들(램 핀 기준 좌표): 마찰 원 두 개에 닿는 9가지(0 포함). 돌려주는 값 [(작용점, 단위 방향)]"""
    p = pose(phi)
    kx, ky = p["K"][0] - p["S"][0], p["K"][1] - p["S"][1]
    L = math.hypot(kx, ky)
    u = (-kx / L, -ky / L)
    nr = (-u[1], u[0])
    out = []
    for es in (-1, 0, 1):
        for ek in (-1, 0, 1):
            s2 = (es * mu * D_S / 2 * nr[0], es * mu * D_S / 2 * nr[1])
            k2 = (kx + ek * mu * D_K / 2 * nr[0], ky + ek * mu * D_K / 2 * nr[1])
            dx, dy = s2[0] - k2[0], s2[1] - k2[1]
            ln = math.hypot(dx, dy)
            sg = 1.0 if push else -1.0
            out.append((s2, (sg * dx / ln, sg * dy / ln)))
    return out


def _col(c, fs, mu):
    x, y, nx = c
    return np.array([nx, fs * mu, x * fs * mu - y * nx])


def ram_jam_a(phi, push, mu_max=3.0, step=0.0025):
    """방법 1(두 접촉의 평형): 마찰이 한계인 두 접촉만으로 링크 힘이 버텨지는(램이 안 움직이는) 가장 작은 마찰 계수"""
    fs = 1.0 if push else -1.0                                       # 아래로 밀 때 마찰은 위로
    for mu in np.arange(step, mu_max, step):
        for p0, d in _link_lines(phi, mu, push):
            app = np.array([d[0], d[1], p0[0] * d[1] - p0[1] * d[0]])
            for c1, c2 in _ram_pairs(phi):
                M = np.column_stack([_col(c1, fs, mu), _col(c2, fs, mu)])
                n, *_ = np.linalg.lstsq(M, -app, rcond=None)
                if n.min() >= -1e-9 and np.linalg.norm(M @ n + app) < 2e-3:
                    return float(mu)
    return mu_max


def ram_out(phi, mu, push):
    """방법 2(내주는 힘): 링크 힘 1 이 레일 마찰을 이기고 램을 움직이는 방향으로 남기는 힘(펀치 끝에 걸린 짐 R). 가능한 접촉 모양 가운데 가장 작은 R 과 그때 레일 힘"""
    fs = 1.0 if push else -1.0
    best = (None, 0.0)
    for p0, d in _link_lines(phi, mu, push):
        app = np.array([d[0], d[1], p0[0] * d[1] - p0[1] * d[0]])
        for c1, c2 in _ram_pairs(phi):
            M = np.column_stack([_col(c1, fs, mu), _col(c2, fs, mu), np.array([0.0, fs, 0.0])])
            try:
                n1, n2, r = np.linalg.solve(M, -app)
            except np.linalg.LinAlgError:
                continue
            if n1 >= -1e-9 and n2 >= -1e-9 and (best[0] is None or r < best[0]):
                best = (float(r), float(max(n1, n2)))
    return best


def ram_jam_b(phi, push, mu_max=3.0):
    """방법 2 로 구한 끼기 시작하는 마찰 계수(내주는 힘이 0 이 되는 곳을 반 나누기로)"""
    lo, hi = 0.0, mu_max
    if ram_out(phi, hi, push)[0] > 0:
        return mu_max
    for _ in range(30):
        mid = (lo + hi) / 2
        r = ram_out(phi, mid, push)[0]
        if r is not None and r > 0:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


def ram_contacts(phi, mu=0.5):
    """마찰 mu 에서 램이 레일을 누르는 힘(아래 링크 힘 1 당)의 가장 큰 것(밀 때·당길 때)"""
    return max(ram_out(phi, mu, True)[1], ram_out(phi, mu, False)[1])


# ═════════════════ 놀음·꼬치 뽑힘 ═════════════════
def pose_gen(phi, lu, ll, bar, do=(0.0, 0.0)):
    """링크 길이가 틈 때문에 달라진 토글(위 링크 lu, 아래 링크 ll, 가로 링크 bar, 받침 핀 O 가 do 만큼 놀음)의 램 핀 높이"""
    o = (O[0] + do[0], O[1] + do[1])
    b = math.radians(BETA0 + (phi - PHI0))
    px, py = o[0] + ARM * math.cos(b), o[1] + ARM * math.sin(b)
    dx, dy = px - A[0], py - A[1]
    d = math.hypot(dx, dy)
    a = (lu * lu - bar * bar + d * d) / (2 * d)
    hh = math.sqrt(max(0.0, lu * lu - a * a))
    k1 = (A[0] + a * dx / d - hh * dy / d, A[1] + a * dy / d + hh * dx / d)
    k2 = (A[0] + a * dx / d + hh * dy / d, A[1] + a * dy / d - hh * dx / d)
    kn = k1 if k1[0] < k2[0] else k2
    off = A[0] - kn[0]
    return kn[1] - math.sqrt(max(0.0, ll * ll - off * off))


def backlash(phi_c, play=2 * CLR):
    """램 높이를 붙들어 두고 구멍 놀음만으로 손잡이가 얼마나 헛움직이나(도): 링크 길이 ±play, 받침 핀 ±CLR 의 모든 조합"""
    target = pose(phi_c)["S"][1]
    phis = []
    for du in (-play, play):
        for dl in (-play, play):
            for db in (-play, play):
                for do in ((CLR, 0.0), (-CLR, 0.0), (0.0, CLR), (0.0, -CLR)):
                    lo, hi = phi_c - 8.0, phi_c + 8.0
                    flo = pose_gen(lo, LK + du, LK + dl, BAR + db, do) - target
                    fhi = pose_gen(hi, LK + du, LK + dl, BAR + db, do) - target
                    if flo * fhi > 0:
                        continue
                    for _ in range(40):
                        mid = (lo + hi) / 2
                        fm = pose_gen(mid, LK + du, LK + dl, BAR + db, do) - target
                        if fm * flo > 0:
                            lo, flo = mid, fm
                        else:
                            hi = mid
                    phis.append((lo + hi) / 2)
    return max(phis) - min(phis)


def pullout(skewers, plate_pts, force_n, z_height, n_dir=72):
    """판이 뒤판에 얹혀 꼬치로 걸려 있고 판 안쪽 방향 힘이 높이 z 에 걸릴 때, 꼬치 하나가 받는 뽑는 힘의 가장 큰 값(방향 36 가지, 판 가장자리를 축으로 넘어진다고 봄)"""
    best = (0.0, None, None)
    for k in range(n_dir):
        a = 2 * math.pi * k / n_dir
        d = (math.cos(a), math.sin(a))
        mp = max(px * d[0] + py * d[1] for px, py in plate_pts)
        ss = [max(0.0, mp - (sx * d[0] + sy * d[1])) for sx, sy in skewers]
        den = sum(v * v for v in ss)
        if den <= 0:
            continue
        for i, v in enumerate(ss):
            tt = force_n * z_height * v / den
            if tt > best[0]:
                best = (tt, math.degrees(a), i)
    return best


def overhang_layers(m, dz=0.3, allow=1.0):
    """뽑는 자세 입체를 층마다 잘라, 위층이 아래층(45도 비탈 허용)보다 밖으로 나간 넓이: (가장 큰 층의 넓이, 높이)"""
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


def thin_report(m, zs):
    """층마다 잘라 두께 2 mm 보다 얇은 곳의 넓이(제곱밀리미터)가 가장 큰 층: (넓이, 높이)"""
    worst, at = 0.0, 0.0
    for z in zs:
        a = K.D.thin_area(K.D.man_slice(m, z), K.MIN_WALL)
        if a > worst:
            worst, at = a, z
    return worst, at


# ═════════════════ 뽑는 자세 ═════════════════
def to_bed(m, flip=False):
    """바닥(z=0)에 놓기. flip 이면 앞뒤를 뒤집어(앞면이 바닥) 놓음"""
    if flip:
        m = m.rotate((180.0, 0.0, 0.0))
    z0 = m.bounding_box()[2]
    return m.translate((0.0, 0.0, -z0))


def frame_print():
    return frame_solid()


def ram_print():
    return to_bed(ram_local())


def up_print():
    return to_bed(up_local())


def low_print():
    return to_bed(low_local())


def bar_print():
    return to_bed(bar_local(), flip=True)


def lever_print():
    return to_bed(lever_local(), flip=True)


PARTS = [
    dict(file="140-frame.stl", label="틀(바닥 띠 + 기둥 + 귀 달린 위 받침 핀 + 레버 받침 핀 + 램 레일과 위 멈춤 + 다이(펀치 받침) + 손잡이 멈춤 기둥, 한 몸)", count=1, make=frame_print,
         pose="뒤판에 닿는 뒷면을 바닥에 놓고 핀·레일·기둥이 위로 서게(조립한 모습 그대로) 뽑아요. 뒷면의 꼬치 구멍 둘은 위가 뾰족해요. 위 받침 핀의 귀는 아랫면이 비스듬해요. 그래서 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요"),
    dict(file="140-ram.stl", label="램(펀치 달린 미끄럼 블록 + 램 핀, 한 몸)", count=1, make=ram_print,
         pose="납작하게 눕히고 램 핀이 위로 서게 뽑아요. 서포트 없이 뽑혀요"),
    dict(file="140-up.stl", label="위 링크(한쪽 눈 구멍 + 반대쪽 끝에 무릎 핀, 한 몸)", count=1, make=up_print,
         pose="납작하게 눕히고 무릎 핀이 위로 서게 뽑아요. 서포트 없이 뽑혀요"),
    dict(file="140-low.stl", label="아래 링크(눈 구멍 둘)", count=1, make=low_print, pose="납작하게 눕혀 뽑아요. 서포트 없이 뽑혀요"),
    dict(file="140-bar.stl", label="가로 링크(무릎 쪽 눈 구멍 + 반대쪽 끝에 뒤로 서는 작은 핀, 한 몸)", count=1, make=bar_print,
         pose="앞면(작은 핀의 반대면)을 바닥에 놓고 작은 핀이 위로 서게 뽑아요. 서포트 없이 뽑혀요"),
    dict(file="140-lever.stl", label="레버(받침 구멍 + 짧은 팔 구멍 + 손잡이 꼬치 구멍, 뒤로 튀어나온 둥근 받침)", count=1, make=lever_print,
         pose="앞면(꼬치가 들어오는 면)을 바닥에 놓고 둥근 받침이 위로 서게 뽑아요. 손잡이 꼬치 구멍은 바닥 쪽에서 뚫려 있고 안쪽 끝이 막힌 구멍이에요. 끝이 뾰족해서 서포트가 필요 없어요"),
    dict(file="140-cap.stl", label="머리 고리(지름 20 mm 의 큰 고리, 꼬치가 가운데 구멍으로 꽉 끼게 들어가요)", count=2, make=cap_print,
         pose="납작하게 눕혀 뽑아요. 서포트 없이 뽑혀요"),
]
SKEWERS = [
    dict(len=SK_FRAME, count=2, use=f"틀 고정 꼬치(뒤판 {FR_SK[0]}·{FR_SK[1]} 구멍에서 틀의 막힌 구멍 끝까지)", at=list(FR_SK)),
    dict(len=SK_CAP, count=2, use="머리 고리 꼬치(무릎 핀·레버 받침 핀 끝의 구멍에 꽂아 머리 고리를 잡음)", at=[]),
    dict(len=SK_HAND, count=1, use="손잡이 꼬치(레버 끝 구멍에 꽂아 손으로 밀고 당김)", at=[]),
]
RINGS = {2: 0, 4: 0}
BUY = []


# ═════════════════ 검사 ═════════════════
def _secs(m, z):
    g = K.D.man_slice(m, z)
    return list(getattr(g, "geoms", [g]))


def _holes(m, z):
    """단면의 구멍 가운데(구멍에 들어가는 가장 큰 원의 가운데 — 열쇠 홈이 붙어도 둥근 구멍의 가운데)"""
    from shapely.ops import polylabel
    return [polylabel(Polygon(r), tolerance=0.005) for p in _secs(m, z) for r in p.interiors]


def _dist(a, b):
    return math.hypot(a.x - b.x, a.y - b.y)


def _pin_at(m, z, d):
    """z 높이 단면에서 지름 d 인 둥근 핀 자리(바깥 윤곽 넓이로 고름)"""
    out = []
    for p in _secs(m, z):
        if abs(Polygon(p.exterior).area - math.pi * d * d / 4) < 0.04 * math.pi * d * d / 4:
            out.append(Polygon(p.exterior).centroid)
    return out


def measured_dims():
    """실제 입체를 잘라 잰 길이들(mm)"""
    out = {}
    up, low, bar, lv, fr, rm = up_local(), low_local(), bar_local(), lever_local(), frame_solid(), ram_local()
    ha = _holes(up, (Z2[0] + Z2[1]) / 2)
    pk = _pin_at(up, Z2[1] + 2.0, D_K)
    out["up"] = _dist(ha[0], pk[0])
    hl = sorted(_holes(low, (Z3[0] + Z3[1]) / 2), key=lambda c: c.x)
    out["low"] = _dist(hl[0], hl[1])
    hb = _holes(bar, (Z4[0] + Z4[1]) / 2)
    pp = _pin_at(bar, Z_P_TIP + 1.0, D_P)
    out["bar"] = _dist(hb[0], pp[0])
    hh = sorted(_holes(lv, (ZV[0] + ZV[1]) / 2), key=lambda c: math.hypot(c.x, c.y))
    out["arm"] = _dist(hh[0], hh[1])
    out["hand"] = _dist(hh[0], hh[2])
    a, o = _pin_at(fr, TF + 2.0, D_A)[0], _pin_at(fr, TF + 2.0, D_O)[0]          # 위 받침 핀(지름 D_A), 레버 받침 핀(지름 D_O)
    out["AO"] = _dist(a, o)
    out["AO_x"] = o.x - a.x
    out["AO_y"] = o.y - a.y
    ps = _pin_at(rm, Z2[1] + 2.0, D_S)
    out["tip"] = ps[0].y - rm.bounding_box()[1]
    out["ram_w"] = rm.bounding_box()[3] - rm.bounding_box()[0]
    return out


ORIG = dict(link=0.74, arm=0.224, handle=1.265, AO=math.hypot(0.48, 0.76), tip=0.675)


def rows_dims():
    d = measured_dims()
    exp = dict(up=LK, low=LK, bar=BAR, arm=ARM, hand=HAND_R, AO=ORIG["AO"] * U, tip=PUNCH_TIP)
    d["AO_x"], d["AO_y"] = abs(d["AO_x"]), abs(d["AO_y"])
    bad = [k for k, v in exp.items() if abs(d[k] - v) > 0.12]
    ok = not bad and abs(d["AO_x"] - 0.48 * U) < 0.12 and abs(d["AO_y"] - 0.76 * U) < 0.12
    txt = (f"위 링크 {d['up']:.2f}, 아래 링크 {d['low']:.2f}(모델 {ORIG['link']:g} 의 60배 = {ORIG['link'] * U:.2f}), 가로 링크 {d['bar']:.2f}(모델 {BAR / U:.4f}), "
           f"레버 짧은 팔 {d['arm']:.2f}(모델 {ORIG['arm']:g} → {ORIG['arm'] * U:.2f}), 손잡이 꼬치 구멍 {d['hand']:.1f}(손잡이 전체 {HANDLE:.1f} = 모델 {ORIG['handle']:g}), "
           f"위 받침 핀에서 레버 받침 핀까지 가로 {d['AO_x']:.2f}·세로 {d['AO_y']:.2f}(모델 0.48·0.76), 램 핀에서 펀치 끝 {d['tip']:.2f}(모델 {ORIG['tip']:g}). 모두 실제 입체를 잘라 쟀어요")
    txt = txt.replace("→", "는")
    arm50, wall50, (r50, do50, dp50) = scale_reason()
    sok = r50 >= 1.1 and f"한도의 {r50:.1f}배" in GUIDE["simplify"][0]
    return [K.row("원본 치수 유지: 링크·팔·손잡이·받침 사이 거리·펀치 길이를 실제 입체를 잘라 재어 모델의 60배와 비교(0.12 mm 이내)", ok, txt if ok else f"어긋남 {bad}: " + txt),
            K.row("60배로 키운 까닭: 50배이면 레버 짧은 팔 안에 두 핀 구멍과 그 사이 살 2 mm 를 넣을 때, 핀 지름을 어떻게 나눠도 지금 힘에서 핀 응력이 한도의 1.1배를 넘음(학생 글에 같은 숫자)", sok,
                  f"50배 짧은 팔 {arm50:.1f} mm, 지금 핀 지름 그대로면 구멍 사이 살 {wall50:.1f} mm. 살 2 mm 를 남기는 가장 좋은 나눔 {do50:.1f}·{dp50:.1f} mm 에서도 한도의 {r50:.2f}배")]


def off_play(phi, extra=2 * CLR):
    """레버를 phi 에 붙들어 두고 구멍 놀음(링크 길이 ±extra, 받침 핀 ±CLR)이 다 불리하게 겹칠 때 무릎 치우침의 가장 작은 값"""
    best = 1e9
    b = math.radians(BETA0 + (phi - PHI0))
    for do in ((0.0, 0.0), (CLR, 0.0), (-CLR, 0.0), (0.0, CLR), (0.0, -CLR)):
        px, py = O[0] + do[0] + ARM * math.cos(b), O[1] + do[1] + ARM * math.sin(b)
        dx, dy = px - A[0], py - A[1]
        d = math.hypot(dx, dy)
        for du in (-extra, extra):
            for db in (-extra, extra):
                lu, bb = LK + du, BAR + db
                a = (lu * lu - bb * bb + d * d) / (2 * d)
                h = math.sqrt(max(0.0, lu * lu - a * a))
                for sg in (1, -1):
                    kx = A[0] + a * dx / d - sg * h * dy / d
                    if kx < A[0]:
                        best = min(best, A[0] - kx)
    return best


@lru_cache(None)
def stop_angle():
    return stop_low()


END_PHI = PHI1
END_GAIN = gain(PHI1)                                     # 끝에서 몇 배(손잡이 꼬치 자리 기준)


def model_gain(u, hand_model=1.265):
    """모델 단위로 키트 식(toggle140)과 같은 순서로 계산한 배력: 손잡이 끝(모델 손잡이 길이)을 밀 때 램 힘 나누기 손 힘. u = 0(판화 자세) ~ 1(다 내림)"""
    phi = PHI0 - SWING * u
    def sy(ph):
        return toggle_pose(ph, (-0.58, 2.66), (-0.1, 1.9), 0.74, 0.224, BAR / U)["S"][1]
    d = 0.01
    return hand_model / abs((sy(phi + d) - sy(phi - d)) / (2 * d * DEG))


def rows_stop_gain():
    rows = []
    st = stop_angle()
    top = stop_top()
    p = pose(st)
    th = math.degrees(math.asin(p["off"] / LK))
    op = off_play(st)
    thp = math.degrees(math.asin(op / LK))
    ok = abs(st - PHI1) < 0.15 and p["off"] > 5.0 and thp > 3.0 and top is not None and top > PHI0 + 1.0
    rows.append(K.row("멈춤 모양: 손잡이 내림 끝에서 레버가 아래 멈춤 기둥에 닿아(실제 입체로 잼) 토글이 일직선에 조금 못 미쳐 멈추고, 올림 끝은 위 멈춤 기둥(모델 22.5 도보다 조금 위)",
                      ok, f"손잡이가 닿는 각 {st:.2f} 도(모델 {PHI1:g} 도), 그때 무릎 핀 가운데가 위 받침 핀과 램 핀을 잇는 세로줄에서 {p['off']:.2f} mm 비껴 있어 링크가 일직선에서 {th:.1f} 도 못 미쳐요. "
                          f"구멍 놀음(링크 길이 {2 * CLR:g} mm, 받침 핀 {CLR:g} mm)이 모두 일직선 쪽으로 겹쳐도 그 거리가 {op:.2f} mm({thp:.1f} 도) 남아 일직선을 넘지 않아요. 위 멈춤에 닿는 각 {top:.1f} 도"))
    ga, gb = dphi_dS(st)
    f = force_state(st)
    g0 = gain(PHI0)
    mid = gain(0.0)
    m5, m99 = model_gain(0.5), model_gain(0.99)
    g5, g99 = gain(PHI0 - SWING * 0.5, HANDLE), gain(PHI0 - SWING * 0.99, HANDLE)
    ok = abs(ga - gb) / abs(ga) < 0.01 and abs(f["balance"]) < 0.5 and 12.0 < END_GAIN < 40 and abs(gain(st) - END_GAIN) < 0.3 and abs(m5 - g5) < 0.05 and abs(m99 - g99) < 0.1
    rows.append(K.row("힘이 불어나는 정도: 끝에서 몇 배인지를 계산식(가상 일)과 실제 입체(펀치 끝이 내려가는 양)로 따로 구해 서로 맞고, 힘의 균형(무릎·레버)까지 맞고, 모델 단위로 따로 셈한 배력과도 맞음",
                      ok, f"끝에서 {END_GAIN:.1f}배: 손잡이 꼬치 자리(받침에서 {HAND_R:g} mm)를 10 뉴턴으로 밀면 펀치가 {f['f_p']:.0f} 뉴턴으로 눌러요. "
                          f"올림 끝 {g0:.1f}배, 손잡이 수평 {mid:.1f}배(가장 작음), 끝 {END_GAIN:.1f}배. 램이 가는 거리는 손잡이 꼬치가 가는 거리의 {1 / END_GAIN:.3f}배(끝). "
                          f"입체로 잰 값과 계산식의 차이 {abs(ga - gb) / abs(ga) * 100:.2f} 퍼센트, 레버 토크 균형 어긋남 {abs(f['balance']):.4f}(뉴턴 mm). 손잡이 끝(모델 손잡이 길이) 기준으로는 "
                          f"흔들림 절반에서 {g5:.1f}배·99 퍼센트에서 {g99:.1f}배 — 모델 단위로 따로 셈해도 {m5:.1f}·{m99:.1f}배(설계표의 「약 7배·약 22배」). 링크에 걸리는 힘 위 {f['f_up']:.0f}·아래 {f['f_low']:.0f}·가로 링크 {abs(f['t']):.0f} 뉴턴, 받침 핀 {f['ro_mag']:.0f} 뉴턴"))
    return rows


PLAY_T = 0.15                                             # 구멍 틈(0.2)보다 조금 작게 밀어 봐요(면을 깎은 다각형이라 딱 0.2 는 닿음으로 나와요)
POSES = (PHI_TOP - 0.05, PHI0, 15.0, 5.0, -5.0, -15.0, -25.0, -35.0, -45.0)


def rows_overlap():
    S = statics()
    worst, where, cnt = 0.0, "", 0
    phis = list(POSES) + [stop_angle() + 0.03]
    for ph in phis:
        objs = dict(S)
        objs.update(movers(ph))
        v, w = pair_overlaps(objs)
        cnt += 1
        if v > worst:
            worst, where = v, f"{w}, 레버 {ph:.1f} 도"
    wl, wwhere = 0.0, ""
    for ph in (PHI0, -20.0, -45.0):
        mv = movers(ph)
        for nm, m in mv.items():
            if nm in ("capK", "skK", "hand"):
                continue
            for dx, dy in ((PLAY_T, 0), (-PLAY_T, 0), (0, PLAY_T), (0, -PLAY_T)):
                ms = m.translate((dx, dy, 0))
                for k, o in list(S.items()) + [(k, v) for k, v in mv.items() if k != nm]:
                    if k in ("board", "stage") or not _bb_hit(ms, o) or (nm == "up" and k in ("skK", "capK")) or (nm == "lever" and k == "hand"):    # 꼬치는 핀·레버 속에서 같이 움직여요
                        continue
                    v = vol(ms ^ o)
                    if v > wl:
                        wl, wwhere = v, f"{KO[nm]}를 {dx:+.2f}·{dy:+.2f} 옮겼을 때 {KO[k]}, 레버 {ph:.1f} 도"
    bd = 0.0
    for ph in phis:
        for nm, m in movers(ph).items():
            for k in ("board", "stage"):
                if _bb_hit(m, S[k]):
                    bd = max(bd, vol(m ^ S[k]))
    ok = worst <= 0.01 and wl <= 0.01 and bd <= 0.01
    return [K.row("부품 겹침 0: 레버 9자세(올림 끝부터 멈춤 직전까지)에서 모든 쌍을 따로 잼, 부품이 구멍 틈 가까이(0.2 mm) 옆으로 밀려도 겹치지 않음, 뒤판·바닥판과도 겹치지 않음",
                  ok, f"{cnt} 자세에서 가장 큰 겹침 {worst:.5f} 세제곱밀리미터 {where}. 한 부품씩 구멍 틈에 가깝게({PLAY_T:g} mm) 밀었을 때 {wl:.5f} {wwhere}. 뒤판·바닥판과 {bd:.5f}")]


ORDER = ("ram", "up", "low", "lever", "bar", "capK", "capO", "hand")


def _hits(m, placed, skip=()):
    w, who = 0.0, ""
    for k, o in placed.items():
        if k in ("board", "stage") or k in skip or not _bb_hit(m, o):
            continue
        v = vol(m ^ o)
        if v > w:
            w, who = v, k
    return w, who


def assembly_path():
    """조립 순서대로 앞에서 곧게(뒤로 −z 방향) 내려 끼울 때 이미 낀 것과 닿는 가장 큰 부피.
    위 링크는 홈이 귀와 맞는 각(왼쪽으로 눕힘)에서 끼운 뒤, 쓰는 각까지 돌려 내리는 길도 잼"""
    S = statics()
    mv = movers(PHI0)
    solids = dict(mv)
    placed = {k: v for k, v in S.items() if not (k.startswith("cap") or k == "skO")}
    solids["capK"], solids["capO"] = mv["capK"], S["capO"]
    worst, where = 0.0, ""
    for nm in ORDER:
        m = solids[nm]
        path = [m.translate((0, 0, dz)) for dz in (0.3, 1.0, 3.0, 6.0, 10.0, 16.0, 24.0)]
        if nm == "up":
            a1 = pose(PHI0)["up_deg"] % 360.0
            ins = place(up_local(), UP_INSERT, A)
            path = [ins.translate((0, 0, dz)) for dz in (0.3, 1.0, 3.0, 6.0, 10.0, 16.0, 24.0)]
            path += [place(up_local(), UP_INSERT + (a1 - UP_INSERT) * k / 12, A) for k in range(13)]
        for ms in path:
            v, k = _hits(ms, placed)
            if v > worst:
                worst, where = v, f"{KO[nm]}를 끼울 때 {KO[k]}"
        placed[nm] = m
        if nm == "bar":
            placed["skK"], placed["skO"] = mv["skK"], S["skO"]
    return worst, where


def lug_hold():
    """귀가 위 링크를 잡는지: 위 링크를 앞으로 당길 때 귀에 닿기까지 움직이는 거리(실제 입체로 잼). 끼우는 각(왼쪽으로 눕힘)에서는 3 mm 넘게 빠지고,
    조립 뒤 닿을 수 있는 모든 각(가로 링크를 끼우기 전 무릎이 반대로 꺾이는 각까지)에서는 1 mm 안에서 걸림. 돌려주는 값: (끼우는 각에서의 거리, 쓰는 각들 가운데 가장 긴 거리, 그 각)"""
    F = frame_solid()
    def travel(ang):
        m = place(up_local(), ang, A)
        r = bisect_free(lambda dz: vol(m.translate((0, 0, dz)) ^ F), 0.0, 4.0, it=14, tol=0.01)
        return 4.0 if r is None else r
    free = travel(UP_INSERT)
    worst = (None, 0.0)
    span = math.degrees(math.asin(OFF0 / LK)) + 2.0
    for k in range(0, 25):
        ang = -90.0 - span + 2 * span * k / 24
        t = travel(ang)
        if t > worst[1]:
            worst = (ang, t)
    return free, worst[1], worst[0]


def rows_assembly():
    w, where = assembly_path()
    free, hold, at = lug_hold()
    return [K.row("조립 순서대로 한 부품씩 앞에서 곧게 내려 끼우면 이미 낀 부품과 걸리지 않음(틀, 램, 위 링크는 왼쪽으로 눕혀 끼운 뒤 돌려 내림, 아래 링크, 레버, 가로 링크, 고리 둘, 손잡이 꼬치)",
                  w <= 0.01, f"끼우는 길(앞 0.3~24 mm 에서 제자리까지, 위 링크는 돌려 내리는 길까지) 모든 단계에서 가장 큰 겹침 {w:.5f} 세제곱밀리미터 {where}"),
            K.row("위 받침 핀의 귀가 위 링크를 잡음(실제 입체로 잼): 끼우는 각에서는 귀가 홈을 지나 빠지고, 조립 뒤 위 링크가 닿을 수 있는 모든 각에서는 앞으로 1 mm 당기면 귀에 걸림",
                  free >= 3.0 and hold <= 1.0,
                  f"끼우는 각(왼쪽으로 눕힘)에서는 앞으로 {free:.1f} mm 넘게 걸림 없이 빠지고, 쓰는 각과 무릎이 반대로 꺾이는 각까지(아래로 늘어진 자세 양쪽 {math.degrees(math.asin(OFF0 / LK)) + 2:.0f} 도) "
                  f"앞으로 가장 많이 움직여도 {hold:.2f} mm 에서 귀에 걸려요({at:.0f} 도)")]


# ═════════════════ 힘이 지나가는 길 검사 ═════════════════
KT_EYE = 1.5                                             # 눈 둘레 응력 몰림
E_PLA = 3000.0


def stress_peaks():
    """손 10 뉴턴으로 누를 때 올림 끝부터 멈춤까지 모든 자세의 부분별 가장 큰 응력. 링크 쪽 힘은 구멍 놀음이 가장 불리하게 겹쳐 토글이 일직선에 더 가까워진
    배력(gain_play)으로 — 펀치가 다이 바닥·물건에 막힌 채 손잡이가 멈춤 기둥에 닿는 끝 자세가 가장 나빠요. 손을 떼지 않고 더 눌러도 그 힘은 멈춤 기둥으로 가요."""
    pk = {}
    phs = [PHI_TOP] + [PHI0 - 2.5 * k for k in range(int((PHI0 - PHI1) / 2.5) + 1)] + [PHI1, stop_angle()]
    for ph in phs:
        st = force_state(ph, g=gain_play(ph))
        za = (Z2[0] + Z2[1]) / 2 - TF
        zs = (Z3[0] + Z3[1]) / 2 - Z2[1]
        zp = Z4[0] - (ZV[0] + ZV[1]) / 2
        z_hand = HAND_TIP - FINGER_L / 2 - TF
        z_pb = (ZV[0] + ZV[1]) / 2 - TF                                                                           # 가로 링크 핀이 레버를 미는 높이
        m_o = math.hypot(z_hand * st["fh"][0] + z_pb * st["fb"][0], z_hand * st["fh"][1] + z_pb * st["fb"][1])    # 받침 핀 뿌리 모멘트(벡터 합)
        sg = dict(
            pinA=KT * st["f_up"] * za / zsec(D_A),
            pinS=KT * st["f_low"] * zs / zsec(D_S),
            pinK=KT * pin_moments(st) / zsec(D_K),
            pinP=KT * abs(st["t"]) * zp / zsec(D_P),
            pinO=KT * m_o / zsec(D_O),
            rail=0.0,
            eyeA=KT_EYE * st["f_up"] / (2 * WALL_A * T),
            eyeK=KT_EYE * max(st["f_low"], st["f_up"]) / (2 * WALL_EYE * T),
            eyeS=KT_EYE * st["f_low"] / (2 * WALL_EYE * T),
            eyeBar=KT_EYE * abs(st["t"]) / (2 * WALL_P * T),
            eyeLv=KT_EYE * abs(st["t"]) / (2 * WALL_P * (ZV[1] - ZV[0])),
            lever=lever_stress(st))
        n = max(ram_contacts(ph, 0.5), 0.0) * st["f_low"]
        sg["rail"] = 6.0 * n * ((Z2[0] + Z2[1]) / 2 - TF) / (9.6 * RAIL_W ** 2)
        for k, v in sg.items():
            pk[k] = max(pk.get(k, (0.0, 0.0))[0], v), ph if v >= pk.get(k, (0.0, 0.0))[0] else pk[k][1]
    st_ = stop_angle()
    fpull = force_state(st_, g=gain_play(st_))["f_up"]               # 펀치가 물건에 박혀 안 빠질 때 끝 자세에서 손잡이를 10 뉴턴으로 올림: 링크가 같은 크기로 당겨짐
    pk["eyeA_pull"] = (KT_EYE * fpull / (2 * (eye_r(D_A, WALL_A) - (D_A / 2 + LUG_R + NOTCH_EXTRA)) * T), st_)   # 위 눈 바깥 끝(홈 판 곳)이 당겨짐
    return pk


def lever_side_loads():
    """손잡이 꼬치를 앞뒤(뒤판 쪽·앞쪽)로 10 뉴턴: 레버가 받침 핀 위에서 기울려는 짝힘을 받침 핀이 받고, 앞으로 당기면 레버가 가로 링크를 밀어
    받침 머리 고리 꼬치를 당김. 옆(손잡이 방향)으로 10 뉴턴은 받침 핀에 옆힘. 멈춤 기둥에 닿은 채 더 누를 때 기둥이 받는 힘과 뿌리 응력."""
    b0 = math.radians(BETA0 - PHI0)
    px, py = ARM * math.cos(b0), ARM * math.sin(b0)                    # 손잡이 방향 기준 짧은 팔 핀 자리
    m_z = math.hypot(PUSH_N * py, PUSH_N * HAND_R + PUSH_N * (-px))   # 앞으로 당길 때(가로 링크가 짧은 팔 쪽을 잡음) — 뒤로 밀 때보다 큼
    s_oz = KT * m_z / zsec(D_O)
    z_hand = HAND_TIP - FINGER_L / 2 - TF
    s_or = KT * PUSH_N * z_hand / zsec(D_O)
    f_post = PUSH_N * HAND_R / STOP_RS
    z_post = (ZV[0] + ZV[1]) / 2 - TF
    s_post = KT * f_post * z_post / zsec(2 * POST_R)
    return dict(m_z=m_z, s_oz=s_oz, s_or=s_or, cap_pull=PUSH_N, f_post=f_post, s_post=s_post)


PIN_KEYS = ("pinA", "pinS", "pinK", "pinP", "pinO", "rail")
PLANE_KEYS = ("eyeA", "eyeK", "eyeS", "eyeBar", "eyeLv", "lever", "eyeA_pull")
NM = dict(pinA="위 받침 핀", pinS="램 핀", pinK="무릎 핀", pinP="짧은 팔 핀", pinO="레버 받침 핀", rail="램 레일", eyeA="위 링크 눈", eyeK="무릎 눈",
          eyeS="램 쪽 눈", eyeBar="가로 링크 눈", eyeLv="레버 짧은 팔 눈", lever="레버 굽힘", eyeA_pull="당길 때 위 눈 홈 쪽")


def tear_out():
    """위 받침 핀 위 가장자리 전단: 힘이 핀 위의 판 가장자리를 밀어 떼어내려는 응력(두 면)"""
    edge = 168.7 - (A[1] + D_A / 2)
    f = max(force_state(p, g=gain_play(p))["f_up"] for p in (PHI0, -25.0, PHI1, stop_angle()))
    return f / (2 * edge * TF), edge


def frame_tension(sk_names=None, nd=144):
    """뒤판 꼬치가 받는 가장 큰 뽑는 힘(뉴턴): 기계 전체에 밖에서 걸리는 힘은 손 10 뉴턴뿐(링크 힘은 안쪽 힘). 손 힘이 어느 방향(앞뒤·위아래·옆)이든
    손잡이 꼬치 자리에서 틀을 넘어뜨리려는 모멘트를, 틀 가장자리를 축으로 꼬치들이 거리에 비례해 나눠 받는다고 봄. 손잡이 모든 자세"""
    plan = frame_plan()
    pts = list(plan.convex_hull.exterior.coords)
    sk = [K.hole(n) for n in (sk_names or FR_SK)]
    zh = HAND_TIP - FINGER_L / 2
    best = 0.0
    for ph in [PHI0 - 5.0 * k for k in range(16)] + [stop_angle()]:
        hx, hy = hand_xy(ph)
        for k in range(nd):
            a = 2 * math.pi * k / nd
            d = (math.cos(a), math.sin(a))
            mp = max(x * d[0] + y * d[1] for x, y in pts)
            h = max(0.0, mp - (hx * d[0] + hy * d[1]))
            ss = [max(0.0, mp - (x * d[0] + y * d[1])) for x, y in sk]
            den = sum(v * v for v in ss)
            if den <= 0:
                continue
            best = max(best, PUSH_N * math.hypot(h, zh) * max(ss) / den)
    return best


def spine_width():
    """틀이 위 받침 핀에서 다이까지 힘을 나르는 몸통의 가장 좁은 가로 폭(창을 뺀 실제 판을 가로로 잘라 잼)"""
    pl = frame_plan().difference(frame_windows())
    w = 1e9
    for y in np.arange(DIE_TOP + 1.0, A[1] - D_A, 2.0):
        w = min(w, pl.intersection(LineString([(-200, y), (200, y)])).length)
    return w


def pullout_check():
    """뒤판 꼬치 뽑는 힘과, 틀 윗부분이 위 받침 핀 힘(판 가운데 면에서 앞으로 치우침)으로 휘는 응력·휨"""
    t = frame_tension()
    ecc = max(force_state(p, g=gain_play(p))["f_up"] for p in (PHI0, stop_angle())) * (((Z2[0] + Z2[1]) / 2) - TF / 2)
    spine_b, spine_h = spine_width(), TF
    zmod = spine_b * spine_h ** 2 / 6
    imom = spine_b * spine_h ** 3 / 12
    length = A[1] - BASE_TOP
    sig = ecc / zmod
    bow = ecc * length ** 2 / (8 * E_PLA * imom)
    return t, sig, bow, spine_b


def worst_ratio(pk):
    k = max(PIN_KEYS + PLANE_KEYS, key=lambda q: pk[q][0] / (SIG_PIN if q in PIN_KEYS else SIG_PLANE))
    return k, pk[k][0] / (SIG_PIN if k in PIN_KEYS else SIG_PLANE)


def handle_skewer_stress():
    """손잡이 꼬치(대나무)가 레버 앞면에서 튀어나온 길이 끝쪽에 손가락 힘 10 뉴턴(밀 때·당길 때 같음)을 받을 때 뿌리 굽힘"""
    arm = HAND_TIP - FINGER_L / 2 - ZV[1]
    return PUSH_N * arm / (math.pi * K.SKEWER_D ** 3 / 32), arm


def rows_stress():
    pk = stress_peaks()
    bad_pin = [k for k in PIN_KEYS if pk[k][0] > SIG_PIN]
    bad_pl = [k for k in PLANE_KEYS if pk[k][0] > SIG_PLANE]
    tear, edge = tear_out()
    t, sig, bow, spb = pullout_check()
    hs, harm = handle_skewer_stress()
    wk, wr = worst_ratio(pk)
    sl = lever_side_loads()
    st = stop_angle()
    gp = gain_play(st)
    txt = ("핀·레일 " + ", ".join(f"{NM[k]} {pk[k][0]:.1f}" for k in PIN_KEYS) + ". 층 방향 " + ", ".join(f"{NM[k]} {pk[k][0]:.1f}" for k in PLANE_KEYS)
           + f". 한도에 가장 가까운 곳은 {NM[wk]}(한도의 {wr * 100:.0f} 퍼센트, 레버 {pk[wk][1]:.0f} 도). 핀은 뿌리 둥글림 0.6 mm 로 응력 몰림 {KT:g} 배, 눈은 {KT_EYE:g} 배를 곱했어요. "
           f"가로 링크·레버 받침 쪽 힘은 레버 팔 길이로만 정해져 놀음과 상관없어요")
    rows = [K.row(f"힘이 지나가는 길의 응력(손 10 뉴턴, 펀치가 막힌 채 끝 자세까지 — 링크 쪽은 구멍 놀음이 불리하게 겹쳐 일직선에 더 가까워진 배력 {gp:.1f}배, 명목은 {END_GAIN:.1f}배. "
                  f"펀치가 물건에 박힌 채 끝에서 손잡이를 올려 링크가 당겨지는 경우까지): 세워 뽑은 핀·레일은 한도 {SIG_PIN:.1f}, 층 방향 눈·레버는 한도 {SIG_PLANE:.1f}(제곱밀리미터당 뉴턴), 모두 한도의 1.1배 안쪽 여유",
                  not bad_pin and not bad_pl and wr <= 1 / 1.1 + 1e-9, txt)]
    rows.append(K.row("손잡이를 앞뒤·옆으로 10 뉴턴, 멈춤 기둥에 닿은 채 더 누름: 레버 받침 핀이 기우는 짝힘·옆힘을 견디고(한도의 1.1배 안쪽), 받침 머리 고리 꼬치가 13.6 뉴턴보다 작게 당겨지고, 멈춤 기둥 뿌리가 견딤",
                      max(sl["s_oz"], sl["s_or"], sl["s_post"]) <= SIG_PIN / 1.1 and sl["cap_pull"] < STOP_PIN_N,
                      f"앞으로 당길 때 받침 핀 뿌리 모멘트 {sl['m_z']:.0f}(뉴턴 mm), 응력 {sl['s_oz']:.1f}. 옆으로 밀 때 {sl['s_or']:.1f}. 앞으로 당기면 레버가 가로 링크 끝을 밀고, 가로 링크 끝이 받침 머리 고리에 걸려 그 꼬치가 {sl['cap_pull']:.0f} 뉴턴으로 당겨져요. "
                      f"멈춤 기둥은 손 10 뉴턴의 토크를 기둥 자리로 나눈 {sl['f_post']:.0f} 뉴턴을 받아 뿌리 응력 {sl['s_post']:.1f}(펀치가 막혀 있으면 그만큼 기둥 힘이 줄어요)"))
    rows.append(K.row("위 받침(틀의 위 핀 둘레): 판 가장자리 전단과 위 링크에 눌리는 몸통 굽힘이 한도 안, 뒤판 꼬치 둘이 받는 뽑는 힘이 13.6 뉴턴(15 뉴턴을 1.1 로 나눔) 아래",
                      tear < SIG_PIN and sig < SIG_PIN and t < STOP_PIN_N,
                      f"핀 위 가장자리 {edge:.1f} mm 의 전단 {tear:.1f}, 틀 몸통(창을 뺀 가장 좁은 폭 {spb:.0f} mm)이 위 핀 쪽 힘에 휠 때 굽힘 응력 {sig:.1f}, 휨 {bow:.2f} mm. "
                      f"손 10 뉴턴을 어느 방향으로 걸어도(앞으로 당기는 것까지) 틀을 넘어뜨리려는 모멘트를 꼬치 {FR_SK[0]}·{FR_SK[1]} 가 나눠 받아 가장 큰 뽑는 힘 {t:.1f} 뉴턴"))
    rows.append(K.row("손잡이 꼬치 굽힘(손가락 힘 10 뉴턴이 레버 앞면에서 튀어나온 부분 가운데에 걸릴 때, 밀 때와 당길 때 같음)이 대나무 기준 35 아래", hs < SKEWER_BEND,
                      f"튀어나온 {harm:.1f} mm 의 가운데에 걸린 10 뉴턴의 뿌리 굽힘 {hs:.1f}(제곱밀리미터당 뉴턴)"))
    return rows


# ═════════════════ 램 안내·되돌림·놀음 ═════════════════
def lost_motion():
    """손잡이를 되돌릴 때 구멍 놀음만큼 헛도는 각(도): 몇 자세의 놀음 모든 조합 중 가장 큰 값"""
    return max(backlash(p) for p in (20.0, 0.0, -30.0, -50.0))


JAM_PHIS = tuple(PHI_TOP - (PHI_TOP - PHI1) * k / 10 for k in range(11))


@lru_cache(None)
def jam_table():
    """한 왕복(올림 끝에서 멈춤까지 11 자세) 두 방향(내릴 때 링크가 밀고, 올릴 때 링크가 당김), 두 방법"""
    return [(p, ram_jam_a(p, True), ram_jam_a(p, False), ram_jam_b(p, True), ram_jam_b(p, False)) for p in JAM_PHIS]


def rows_guide():
    rows = []
    tb = jam_table()
    mu_a = min(min(r[1], r[2]) for r in tb)
    mu_b = min(min(r[3], r[4]) for r in tb)
    w = min(tb, key=lambda r: min(r[1:]))
    agree = max(abs(r[1] - r[3]) + abs(r[2] - r[4]) for r in tb)
    rows.append(K.row(f"램 안내 끼임 없음: 레일 네 모서리 접촉과 무릎 핀·램 핀 둘레가 모두 같은 마찰일 때, 한 왕복 전체(11 자세) 내릴 때와 올릴 때 끼이기 시작하는 마찰 계수가 "
                      f"기준 {MU_LOCK_MIN:.2f} 의 1.1배({MU_LOCK_GOAL:.3f}) 이상. 두 가지 다른 방법(두 접촉 평형으로 바로 찾기, 램이 내주는 힘이 0 이 되는 곳 찾기)이 서로 맞음",
                      min(mu_a, mu_b) >= MU_LOCK_GOAL and agree < 0.02,
                      f"가장 작은 값 {min(mu_a, mu_b):.3f}(레버 {w[0]:.0f} 도, " + ("올릴 때" if min(w[2], w[4]) < min(w[1], w[3]) else "내릴 때") + f"). 두 방법 차이 가장 커서 {agree:.3f}. "
                      + ", ".join(f"{r[0]:.0f}도 내림 {min(r[1], r[3]):.2f}·올림 {min(r[2], r[4]):.2f}" for r in tb[::2])
                      + f". 램 몸통을 램 핀 위로 {RAM_TOP:g} mm 까지 늘려(몸통 {RAM_BODY:g} mm) 당길 때 덜 끼게 했어요. 내릴 때 값은 링크 기울기와 핀 마찰 원이 정해서 몸통 길이와 상관없어요"))
    ds = [dphi_dS(p)[0] for p in (PHI_TOP, PHI0, 15.0, 5.0, -5.0, -15.0, -25.0, -35.0, -45.0, PHI1)]
    tp = stop_top()
    sl, sh = pose(PHI1)["S"][1], pose(tp)["S"][1]
    ok = all(v > 0 for v in ds) and tp is not None and tp > PHI0 and abs(tp - PHI_TOP) < 0.3 and sh + RAM_TOP < RAIL_TOP
    rows.append(K.row("되돌림·위 멈춤: 손잡이를 올리면 램이 무게가 아니라 아래 링크에 끌려 올라감(손잡이 각이 커질수록 램 핀이 늘 높아짐), 손잡이가 위 멈춤 기둥에 닿아 멈추고(실제 입체로 잼, 모델 올림 22.5 도보다 조금 위), 램 위에는 닫히는 벽이 없음",
                      ok, f"모든 자세에서 손잡이가 1 라디안 올라갈 때 램 핀이 {min(ds):.1f} mm 이상 올라가요(가장 느린 곳은 끝 자세). 손잡이가 위 멈춤 기둥에 닿는 각 {tp:.1f} 도. "
                          f"램 핀은 {sl:.1f} 에서 {sh:.1f} 까지 {sh - sl:.1f} mm 오가고, 맨 위에서도 램 몸통 위끝이 레일 위끝보다 {RAIL_TOP - sh - RAM_TOP:.1f} mm 아래예요. 올릴 때 램이 끼지 않는 것은 위의 끼임 검사(올릴 때)로 확인"))
    lm = lost_motion()
    rows.append(K.row(f"놀음(헛도는 양)을 재고 학생 글에 까닭과 같은 숫자를 적음: 핀과 구멍 사이 한쪽 {CLR:g} mm 틈 때문에 방향을 바꿀 때 손잡이가 조금 헛돎",
                      "헛도" in " ".join(GUIDE["steps"] + GUIDE["simplify"] + [GUIDE["note"]]) and f"{LOST_MAX:.0f} 도" in " ".join(GUIDE["simplify"]),
                      f"램 높이를 붙들어 두고 링크 셋 길이가 {2 * CLR:g} mm 씩 길거나 짧아지고 받침 핀이 {CLR:g} mm 옆으로 놀 때의 모든 조합을 겹쳤을 때 손잡이가 헛도는 가장 큰 각 {lm:.0f} 도(틈 0.25 였을 때는 16 도). 학생 글에 까닭이 있어요"))
    return rows


# ═════════════════ 손가락 ═════════════════
def die_gap():
    """맨 위에서 램 몸통·펀치와 다이 사이, 앞에서 손가락이 들어갈 수 있는 가장 큰 원(지름 mm): 레일 사이, 다이 윗면부터 몸통 아랫면까지(다이 홈 속은 지붕이 앞을 막음)"""
    ram = ram_local().translate((_S_TOP[0], _S_TOP[1], 0.0))
    ram_pl = K.D.man_plan(ram)
    xl, xr = A[0] - RAIL_IN, A[0] + RAIL_IN
    reg = box(xl, DIE_TOP, xr, _S_TOP[1] - (RAM_BODY - RAM_TOP) + 2.0).difference(ram_pl)
    lo, hi = 0.0, 30.0
    for _ in range(18):
        mid = (lo + hi) / 2
        if not reg.buffer(-mid / 2, 8).is_empty:
            lo = mid
        else:
            hi = mid
    return lo


def die_front_closed():
    """다이 홈 앞이 막혔는지: 홈 가운데 높이에서 앞(z 큰 쪽)으로 그은 줄이 틀 입체를 지나는 길이"""
    F = frame_solid()
    y = (SLOT_FLOOR + DIE_TOP) / 2
    probe = bx(A[0] - 0.5, A[0] + 0.5, y - 0.5, y + 0.5, Z2[1] + 0.5, 40.0)
    return vol(probe ^ F) / 1.0


def pinch_objects():
    """끼임을 따질 고정된 것: 틀에서 앞으로 솟은 것들을 따로 나눔(핀은 늘 붙어 있는 짝이 있어서)"""
    xl, xr = A[0] - RAIL_IN, A[0] + RAIL_IN
    out = dict(pinA=pin_up(A[0], A[1], TF, Z_A_TIP, D_A) + lug_solid(), pinO=pin_o(),
               rails=bx(xl - RAIL_W, xl, RAIL_Y0, RAIL_TOP_L, TF, RAIL_Z1) + bx(xr, xr + RAIL_W, RAIL_Y0, RAIL_TOP, TF, RAIL_Z1), die=die_solid(),
               post=cyl_z(*post_center(), TF, ZV[1], POST_R, 32), post2=cyl_z(*post_center(True), TF, ZV[1], POST_R, 32))
    S = statics()
    out["capO"], out["skO"] = S["capO"], S["skO"]
    return out


PNAME = dict(pinA="위 받침 핀", pinO="레버 받침 핀", rails="레일", die="다이", post="아래 멈춤 기둥", post2="위 멈춤 기둥", capO="받침 머리 고리", skO="받침 핀 꼬치")


def band_gap(ma, mb, min_band=0.5):
    """두 입체가 같이 있는 앞뒤(z) 구간만 잘라 앞에서 본 모양 사이 거리(mm). 같은 구간이 min_band 보다 얇으면 None(층이 달라 손가락이 사이에 못 낌)"""
    a, b = ma.bounding_box(), mb.bounding_box()
    z0, z1 = max(a[2], b[2]), min(a[5], b[5])
    if z1 - z0 < min_band:
        return None
    if max(a[0] - b[3], b[0] - a[3], a[1] - b[4], b[1] - a[4]) > 20.0:
        return 99.0
    cut = bx(min(a[0], b[0]) - 1, max(a[3], b[3]) + 1, min(a[1], b[1]) - 1, max(a[4], b[4]) + 1, z0, z1)
    pa, pb = ma ^ cut, mb ^ cut
    if pa.volume() <= 0 or pb.volume() <= 0:
        return None
    return float(K.D.man_plan(pa).distance(K.D.man_plan(pb)))


@lru_cache(None)
def pinch_scan():
    """움직이는 부품과 다른 것 사이, 같은 앞뒤 높이에 있는 틈이 손잡이를 움직일 때 닫히는 곳: 틈이 5~12 mm 일 때(손가락 끝이 들어가 눌리는 크기)
    손 10 뉴턴이 그 틈을 닫는 힘 = 10 곱하기 손잡이 꼬치가 가는 거리 나누기 틈이 줄어드는 양(가상 일). 손잡이를 든 레버·손잡이 꼬치 짝은 뺌"""
    phs = [PHI_TOP - (PHI_TOP - stop_angle()) * k / 30 for k in range(31)]
    fixed = pinch_objects()
    mvs = [movers(ph) for ph in phs]
    names = list(mvs[0])
    pairs = [(a, b, True) for i, a in enumerate(names) for b in names[i + 1:]] + [(a, b, False) for a in names for b in fixed]
    worst = (0.0, "", None, None)
    seen = []
    for a, b, both in pairs:
        if {a, b} == {"lever", "hand"}:
            continue
        g = []
        for k, ph in enumerate(phs):
            v = band_gap(mvs[k][a], mvs[k][b] if both else fixed[b])
            g.append(v)
        if any(v is None for v in g) or max(g) < 5.0:
            continue
        if min(g) < 20.0:
            seen.append((a, b, min(g), max(g)))
        for k in range(len(phs) - 1):
            g0, g1 = g[k], g[k + 1]
            if abs(g1 - g0) < 1e-6 or min(g0, g1) > 12.0 or max(g0, g1) < 5.0:
                continue
            f = PUSH_N * HAND_R * abs(phs[k + 1] - phs[k]) * DEG / abs(g1 - g0)
            if f > worst[0]:
                worst = (f, f"{KO[a]}와 " + (KO[b] if both else PNAME[b]), (g0 + g1) / 2, (phs[k] + phs[k + 1]) / 2)
    return worst, seen


def finger_report():
    S = statics()
    worst, who, wb = 1e9, "", 1e9
    for ph in (PHI_TOP, PHI0, 15.0, 5.0, -5.0, -15.0, -25.0, -35.0, -45.0, stop_angle() + 0.03):
        fg = finger_at(ph)
        objs = dict(S)
        objs.update(movers(ph))
        objs.pop("lever")
        objs.pop("hand")
        for nm, st in objs.items():
            g = float(fg.min_gap(st, 40.0))
            if nm in ("board", "stage"):
                wb = min(wb, g)
            if g < worst:
                worst, who = g, KO[nm]
    return worst, who, wb


def handle_box():
    """손잡이 꼬치(끝 포함)와 손가락 원기둥이 모든 자세에서 뒤판 가로 안쪽·위 가장자리 아래에 있는 여유(mm)"""
    xmin, xmax, ymax, ymin = 1e9, -1e9, -1e9, 1e9
    for ph in [PHI_TOP - k * 5.0 for k in range(0, 16)] + [stop_angle() + 0.03]:
        for m in (sk_hand(ph), finger_at(ph)):
            b = m.bounding_box()
            xmin, xmax, ymax, ymin = min(xmin, b[0]), max(xmax, b[3]), max(ymax, b[4]), min(ymin, b[1])
    return xmin + 115.0, 115.0 - xmax, 173.0 - ymax, ymin - K.BASE_TOP


def all_box():
    """모든 부품(움직이는 것은 모든 자세)이 뒤판 가로 폭(왼·오른 115)·위끝(173) 안에 있는 여유와 가장 긴 출력 부품"""
    bb = [frame_solid().bounding_box(), statics()["capO"].bounding_box()]
    for ph in [PHI_TOP - k * 5.0 for k in range(0, 16)] + [stop_angle() + 0.03]:
        bb += [m.bounding_box() for m in movers(ph).values()]
    xmin, xmax, ymax = min(b[0] for b in bb), max(b[3] for b in bb), max(b[4] for b in bb)
    longest = max(max(p_["make"]().bounding_box()[3] - p_["make"]().bounding_box()[0], p_["make"]().bounding_box()[4] - p_["make"]().bounding_box()[1]) for p_ in PARTS)
    return xmin + 115.0, 115.0 - xmax, 173.0 - ymax, longest


def rows_finger():
    rows = []
    dg = die_gap()
    closed = die_front_closed()
    (pf, pwho, pgap, pph), seen = pinch_scan()
    fw, who, wb = finger_report()
    bx_l, bx_r, by_t, by_b = handle_box()
    tip_gap = _S_TOP[1] - PUNCH_TIP - DIE_TOP
    side = RAIL_IN - PUNCH_W / 2
    rows.append(K.row("손가락 끼임(펀치 아래): 맨 위 자세에서 램·펀치와 다이 사이에 앞에서 들어가는 가장 큰 원이 6 mm 아래이고, 다이 홈 앞은 지붕으로 막힘(홈 속에 손가락이 못 들어감)",
                      dg < 6.0 and closed > 1.0,
                      f"가장 큰 원 지름 {dg:.1f} mm: 펀치가 몸통 밑으로 {PUNCH_TIP - (RAM_BODY - RAM_TOP):.0f} mm 나와 있어 맨 위에서도 펀치 끝과 다이 윗면 사이 {tip_gap:.1f} mm, 펀치 옆 틈 {side:.1f} mm. "
                      f"몸통 아랫면은 맨 아래에서 다이 윗면과 {GAP_DIE:g} mm 까지 닫히지만 그 틈에는 손가락이 처음부터 못 들어가요. 다이 홈 앞을 막은 지붕을 앞으로 그은 줄이 지나는 길이 {closed:.0f} mm"))
    rows.append(K.row(f"손가락 끼임(나머지 모든 곳): 움직이는 부품과 다른 부품·멈춤 기둥·핀 사이에서 같은 높이에 있는 틈이 5~12 mm 일 때 손 10 뉴턴이 그 틈을 닫는 힘이 {PINCH_LIM:g} 뉴턴(손가락이 아파지기 시작하는 힘)의 4분의 1 아래(가상 일, 손잡이를 내릴 때·올릴 때)",
                      pf < PINCH_LIM / 4.0,
                      (f"가장 큰 힘 {pf:.0f} 뉴턴({pwho}, 틈 {pgap:.1f} mm, 레버 {pph:.0f} 도). " if pwho else "닫히는 틈 없음. ")
                      + f"20 mm 보다 가까워지는 짝 {len(seen)}개(가장 좁을 때~가장 넓을 때 mm): " + ", ".join(f"{KO[a]}·{KO.get(b, PNAME.get(b, b))} {lo:.0f}~{hi:.0f}" for a, b, lo, hi in seen[:14])
                      + ". 멈춤 기둥에서는 손 토크를 기둥 자리 30 mm 로 나눈 만큼(약 21 뉴턴)"))
    rows.append(K.row("손가락 위치(손잡이 꼬치 끝 15 mm 를 감싼 지름 16 mm 원기둥): 움직이는 내내 다른 부품·뒤판·바닥판에서 12 mm 이상 떨어짐(손잡이를 든 레버는 뺌)", fw >= 12.0 and wb >= 12.0,
                      f"다른 부품과 가장 가까울 때 {fw:.1f} mm({who}), 뒤판과 {wb:.1f} mm(바닥판은 더 멀어요)"))
    rows.append(K.row("손잡이 꼬치와 손가락이 모든 자세에서 뒤판 가로 폭 안쪽·위 가장자리 아래에 있고 꼬치 끝이 앞으로 60 mm 이내", min(bx_l, bx_r, by_t, by_b) >= 8.0 and HAND_TIP <= 60.0,
                      f"왼쪽 여유 {bx_l:.0f}, 오른쪽 여유 {bx_r:.0f}, 위 여유 {by_t:.0f}, 바닥판 위 {by_b:.0f} mm, 꼬치 끝은 뒤판 앞면에서 앞으로 {HAND_TIP:.1f} mm"))
    al, ar, at, lg = all_box()
    rows.append(K.row("모든 부품이 모든 자세에서 뒤판 가로 폭(양쪽 115 mm)·위끝(173 mm) 안, 가장 긴 출력 부품 180 mm 이하(60배로 키워도)", min(al, ar, at) >= 0.0 and lg <= 180.0,
                      f"왼쪽 여유 {al:.0f}, 오른쪽 여유 {ar:.0f}, 위 여유 {at:.0f} mm, 가장 긴 부품 {lg:.1f} mm"))
    warn = "손가락" in GUIDE["note"] and "손가락" in GUIDE["steps"][-1]
    rows.append(K.row("학생 글에 손가락 경고(펀치·멈춤 기둥 곁에 손가락을 넣지 않아요)가 마지막 단계와 주의 글에 있음", warn, "있음" if warn else "빠짐"))
    return rows


# ═════════════════ 뽑기·치수·글 ═════════════════
def tilt_row():
    hub = ZV[0] + 0.0 - HUB_Z0 + (ZV[1] - ZV[0])
    t_lever = math.degrees(2 * CLR / hub)
    t_link = math.degrees(2 * CLR / T)
    return t_lever, t_link, hub


def _rot_axis(m, p, u, deg):
    """점 p(x, y, z)를 지나는 방향 u(가로 평면 안) 축으로 deg 도 돌림"""
    ux, uy, uz = u
    n = math.sqrt(ux * ux + uy * uy + uz * uz)
    ux, uy, uz = ux / n, uy / n, uz / n
    c, s_ = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    R = np.array([[c + ux * ux * (1 - c), ux * uy * (1 - c) - uz * s_, ux * uz * (1 - c) + uy * s_],
                  [uy * ux * (1 - c) + uz * s_, c + uy * uy * (1 - c), uy * uz * (1 - c) - ux * s_],
                  [uz * ux * (1 - c) - uy * s_, uz * uy * (1 - c) + ux * s_, c + uz * uz * (1 - c)]])
    pv = np.array(p)
    t = pv - R @ pv
    return m.transform([[R[0, 0], R[0, 1], R[0, 2], t[0]], [R[1, 0], R[1, 1], R[1, 2], t[1]], [R[2, 0], R[2, 1], R[2, 2], t[2]]])


TILT_PARTS = ("up", "low", "bar", "lever")


def tilt_cases(ph):
    """부품마다 기울 수 있는 가장 큰 각(구멍 틈 두 배 나누기 받침 길이)과 축(핀 가운데를 지나는, 링크를 따라가는 축과 그에 수직인 축)"""
    p = pose(ph)
    a, kk, ss, pp = A, p["K"], p["S"], p["P"]
    tl = math.degrees(2 * CLR / T)
    hub = ZV[1] - HUB_Z0
    def ax(q0, q1):
        return (q1[0] - q0[0], q1[1] - q0[1], 0.0)
    def perp(q0, q1):
        return (-(q1[1] - q0[1]), q1[0] - q0[0], 0.0)
    zm = lambda z: (z[0] + z[1]) / 2
    return {
        "up": [((a[0], a[1], zm(Z2)), ax(a, kk), tl), ((a[0], a[1], zm(Z2)), perp(a, kk), tl)],
        "low": [((kk[0], kk[1], zm(Z3)), ax(kk, ss), tl)],
        "bar": [((kk[0], kk[1], zm(Z4)), ax(kk, pp), tl)],
        "lever": [((O[0], O[1], zm(ZV)), (math.cos(ph * DEG), math.sin(ph * DEG), 0.0), math.degrees(2 * CLR / hub)),
                  ((O[0], O[1], zm(ZV)), (-math.sin(ph * DEG), math.cos(ph * DEG), 0.0), math.degrees(2 * CLR / hub))],
    }


def tilt_pins(ph):
    """부품마다 자기 눈 구멍을 지나는 핀 자리(앞에서 본 모습): 그 핀과 닿는 것은 기울기를 정하는 짝이라 따로 셈"""
    p = pose(ph)
    return {"up": [(A, D_A), (p["K"], D_K)], "low": [(p["K"], D_K), (p["S"], D_S)], "bar": [(p["K"], D_K), (p["P"], D_P)], "lever": [(O, D_O), (p["P"], D_P)]}


def tilt_drop(m, o, ov):
    """기운 부품 m 이 상대 o 의 면에 처음 닿았을 때(닿은 곳 ov), 그 면의 높이보다 아래로 상대 모양 가장자리 너머까지 내려가 있는 깊이(mm).
    0 이면 면 위에서 미끄러질 뿐이고, 0 보다 크면 움직이다가 그 가장자리(옆벽)에 걸릴 수 있음"""
    b = ov.bounding_box()
    mb = m.bounding_box()
    up = (mb[2] + mb[5]) / 2 > (b[2] + b[5]) / 2           # 부품이 닿은 곳보다 위에 있음(상대 위에 앉음); 아니면 상대 아래에서 위로 닿음
    zf = b[2] if up else b[5]
    pl = K.D.man_slice(o, zf - 0.05 if up else zf + 0.05)
    if pl.is_empty:
        return 0.0
    ring = pl.buffer(6.0, 8).difference(pl.buffer(0.01))
    slab = pz(ring, zf - 6.0, zf - 0.01) if up else pz(ring, zf + 0.01, zf + 6.0)
    c = m ^ slab
    if c.volume() < 1e-4:
        return 0.0
    cb = c.bounding_box()
    return (zf - cb[2]) if up else (cb[5] - zf)


@lru_cache(None)
def tilt_scan():
    """부품 하나씩 핀 위에서 기울여(양쪽, 두 축, 구멍 틈이 허락하는 각까지) 자기 핀 밖에서 처음 닿는 곳을 찾음(실제 입체, 각을 반씩 나눠 좁힘).
    처음 닿는 곳이 상대 부품의 넓은 면(판 윗면·옆 층 면) 안쪽이면 기울기를 그 면이 받쳐 줄 뿐이고, 상대 모양의 가장자리(모서리)이면 움직일 때 걸릴 수 있음.
    돌려주는 값: (모서리에 처음 닿는 경우 수, 그 예, 면에 받쳐지는 경우 수, 그 가운데 가장 작은 각과 곳)"""
    S = statics()
    edges, faces = [], []
    for ph in [PHI_TOP - 0.5 - (PHI_TOP - PHI1 - 1.0) * k / 6 for k in range(7)]:      # 멈춤 기둥에 기대 있는 두 끝 자세는 0.5 도 띄움(기둥은 원래 닿는 짝)
        mv = movers(ph)
        cases = tilt_cases(ph)
        objs = {k: v for k, v in list(S.items()) + list(mv.items()) if k not in ("board", "stage")}
        pins = tilt_pins(ph)
        for nm in TILT_PARTS:
            cut = None
            for q, d in pins[nm]:
                c = cyl_z(q[0], q[1], 0.0, 40.0, d / 2 + CLR + 1.5)
                cut = c if cut is None else cut + c
            for pv, u, deg in cases[nm]:
                for sg in (1, -1):
                    full = _rot_axis(mv[nm], pv, u, sg * deg) - cut
                    hits = []
                    for k, o in objs.items():
                        if k == nm or (nm == "lever" and k == "hand") or not _bb_hit(full, o) or vol(full ^ o) < 0.005:
                            continue
                        f = lambda t, o=o: vol((_rot_axis(mv[nm], pv, u, sg * t) - cut) ^ o)
                        t0 = bisect_free(f, 0.0, deg, it=10, tol=0.005)
                        hits.append((t0 if t0 is not None else deg, k, o))
                    if not hits:
                        continue
                    t_first = min(h[0] for h in hits)
                    for t0, k, o in hits:
                        if t0 > t_first + 0.15:
                            continue                                       # 먼저 닿은 곳이 받쳐서 이 곳까지는 못 기울어요
                        ov = (_rot_axis(mv[nm], pv, u, sg * min(deg, t0 + 0.15)) - cut) ^ o
                        if ov.volume() < 1e-6:
                            continue
                        dep = tilt_drop(_rot_axis(mv[nm], pv, u, sg * min(deg, t0 + 0.15)) - cut, o, ov)
                        tag = f"{KO[nm]}가 {t0:.1f} 도 기울 때 {KO[k]}, 레버 {ph:.0f} 도" + (f", 가장자리 너머로 {dep:.2f} mm 내려감" if dep > 0 else "")
                        (edges if dep > 0.05 else faces).append((t0, tag))
    faces.sort()
    return len(edges), (edges[0][1] if edges else ""), len(faces), (faces[0][1] if faces else "")


def rows_print():
    rows = []
    wt, ov, th, big = {}, {}, {}, {}
    for p in PARTS:
        m = p["make"]()
        wt[p["file"]] = _watertight(m)
        ov[p["file"]] = overhang_layers(m)
        zs = [0.3 + 0.8 * i for i in range(int(m.bounding_box()[5] / 0.8))]
        th[p["file"]] = thin_report(m, zs)
        big[p["file"]] = vol(m) / 1000.0
    rows.append(K.row("출력 부품 모두 물샐틈없고(틈 없는 입체), 가장 큰 부품이 80 세제곱센티미터 이하", all(wt.values()) and max(big.values()) <= 80.0,
                      ", ".join(f"{k.replace('140-', '').replace('.stl', '')} {v:.1f}" for k, v in big.items()) + "(세제곱센티미터)"))
    rows.append(K.row("받침 없이 뽑힘: 뽑는 자세에서 층마다 아래 층 밖으로 나간 넓이가 가장 큰 층이 6 제곱밀리미터 이하(45도 비탈과 뾰족 지붕은 허용)", all(v[0] <= 6.0 for v in ov.values()),
                      ", ".join(f"{k.replace('140-', '').replace('.stl', '')} {v[0]:.1f}(높이 {v[1]:.1f})" for k, v in ov.items())))
    rows.append(K.row(f"얇은 곳 없음: 층마다 두께 {K.MIN_WALL:g} mm 보다 얇은 곳의 넓이가 가장 큰 층이 8 제곱밀리미터 이하", all(v[0] <= 8.0 for v in th.values()),
                      ", ".join(f"{k.replace('140-', '').replace('.stl', '')} {v[0]:.1f}" for k, v in th.items())))
    t_lv, t_lk, hub = tilt_row()
    ne, ew, nf, fw_ = tilt_scan()
    rows.append(K.row("부품이 핀 위에서 기울 때(구멍 틈 두 배 나누기 받침 길이까지, 링크 셋과 레버를 하나씩 양쪽·두 축으로, 7 자세): 실제 입체로 기울여 자기 핀 밖에서 처음 닿는 곳이 다른 부품의 모서리가 아니라 넓은 면(받쳐 줄 뿐)",
                      ne == 0,
                      f"링크는 두께 {T:g} mm 에 앉아 {t_lk:.1f} 도, 레버는 받침 핀 위 {hub:.1f} mm 에 앉아 {t_lv:.1f} 도까지 기울 수 있어요. 처음 닿는 곳이 모서리인 경우 " + (f"{ne}번({ew})" if ne else "없음")
                      + f". 넓은 면에 받쳐지는 경우 {nf}번" + (f"(가장 먼저: {fw_})" if nf else "") + ". 나머지는 자기 핀에만 닿아 그 각까지 기울어도 아무것도 안 건드려요"))
    cut = GUIDE["steps"][0]
    lens_ok = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS)
    prot = (Z_K_TIP + 7.0) - ZC[1]
    tip_ok = 4.5 <= prot <= 5.5 and abs(Z_O_TIP - Z_K_TIP) < 1e-9
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상, 꼬치 자르기 글의 길이·개수가 표와 같음, 고리 앞으로 5 mm 쯤 나옴, 뒤판 뒤로 2 mm 나옴",
                      lens_ok and all(f"{s_['len']} mm {s_['count']}개" in cut for s_ in SKEWERS) and sum(s_["count"] for s_ in SKEWERS) == 5 and tip_ok and abs((-8.0) + K.BOARD_T + 2.0) < 1e-9
                      and abs(HAND_TIP - (ZV[1] - HAND_DEPTH) - SK_HAND) < 1e-9 and RINGS == {2: 0, 4: 0},
                      f"틀 고정 {SK_FRAME} mm 둘(뒤판 뒤 2 mm + 뒤판 6 + 판 속 7), 머리 고리 꼬치 {SK_CAP} mm 둘(핀 속 {HOLE_DEPTH:g} mm + 앞 7 mm 가운데 고리 두께 2 와 띄움 0.2 를 빼고 고리 앞으로 {prot:.1f} mm 나옴), 손잡이 {SK_HAND} mm(레버 속 {HAND_DEPTH:g} mm, 앞 {HAND_LEN - HAND_DEPTH:g} mm)"))
    rows.append(K.row(f"꼬치 구멍 자리가 뒤판 격자에 맞음({FR_SK[0]}·{FR_SK[1]}), 틀 고정 꼬치 구멍이 가장자리·다른 모양에서 2 mm 넘게 떨어짐", grid_ok(), grid_txt()))
    return rows


def grid_ok():
    fr = frame_plan().difference(frame_windows())
    if fr.geom_type != "Polygon":
        return False                                     # 틀이 한 덩어리
    for n in FR_SK:
        x, y = K.hole(n)
        if not fr.contains(Point(x, y).buffer(K.FIT_D / 2 + K.MIN_WALL)):
            return False
    return True


def grid_txt():
    fr = frame_plan().difference(frame_windows())
    ds = [fr.boundary.distance(Point(*K.hole(n))) - K.FIT_D / 2 for n in FR_SK]
    return "구멍 가장자리에서 틀 가장자리까지 " + ", ".join(f"{n} {d:.1f}" for n, d in zip(FR_SK, ds)) + " mm"


def rows_text(prev=()):
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [r_[0] + " " + r_[2] for r_ in prev]
    bad = [s_ for s_ in ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "e-", "MPa") if any(s_ in t for t in texts)]
    end_txt = f"끝에서 {END_GAIN:.0f}배" in GUIDE["principle"]
    n_steps = len(GUIDE["steps"])
    return [K.row("학생 글에 기호가 없고(화살표·곱셈·나눗셈·지름 기호·퍼센트 등) 「끝에서 ○배」가 들어 있고 단계가 5~9개", not bad and end_txt and 5 <= n_steps <= 9,
                  f"단계 {n_steps}개, 끝에서 {END_GAIN:.0f}배 {'있음' if end_txt else '없음'}, 기호 {'없음' if not bad else bad}")]


def check():
    rows = []
    for fn in (rows_dims, rows_stop_gain, rows_overlap, rows_assembly, rows_stress, rows_guide, rows_finger, rows_print):
        rows += fn()
    return rows + rows_text(rows)


# ═════════════════ 학생 글 ═════════════════
SKC = ("#d9b47a", "#6b4f2a")
STROKE = _S_TOP[1] - _S_BOT[1]
LOST_MAX = max(backlash(p) for p in (20.0, 0.0, -30.0, -50.0))
END_F = PUSH_N * END_GAIN

def scale_reason():
    """50배(모델 1 단위 = 50 mm)로 하면: 짧은 팔 길이, 두 구멍 사이 살 2 mm 를 남기는 가장 굵은 두 핀으로 했을 때 핀 응력이 한도의 몇 배인지(지금 60배의 힘·높이 그대로)"""
    arm50 = 0.224 * K.UNIT
    pk = stress_peaks()
    so = max(pk["pinO"][0], lever_side_loads()["s_oz"])
    sp = pk["pinP"][0]
    best = (1e9, 0, 0)
    tot = 2 * (arm50 - K.MIN_WALL - 2 * CLR)
    for k in range(1, 200):
        do = tot * k / 200
        dp = tot - do
        r = max(so * (D_O / do) ** 3, sp * (D_P / dp) ** 3) / SIG_PIN
        if r < best[0]:
            best = (r, do, dp)
    wall_now = arm50 - (D_O / 2 + CLR) - (D_P / 2 + CLR)
    return arm50, wall_now, best


GUIDE = dict(
    principle="토글 조인트는 무릎처럼 접히는 두 막대(링크)예요. 두 링크가 무릎 핀에서 만나고, 위 끝은 틀에 걸려 움직이지 않고 아래 끝은 램(펀치가 달려 미끄러지는 블록)을 밀어요. "
              "무릎이 많이 꺾였을 때는 램이 빨리 내려오고 힘은 약해요. 무릎이 펴져 두 링크가 거의 일직선이 되면 램은 천천히 내려오지만 힘이 아주 크게 불어나요. "
              "손잡이를 아래로 밀면 레버(받침을 중심으로 도는 막대)의 짧은 팔이 움직여요. 짧은 팔은 가로 링크로 무릎을 옆으로 당겨서 토글을 펴요. "
              f"이 모형에서 손잡이 꼬치 자리를 10 뉴턴으로 밀면 끝에서 펀치가 약 {END_F:.0f} 뉴턴으로 눌러요. 뉴턴은 힘의 단위이고, 작은 사과 하나의 무게가 약 1 뉴턴이에요. 끝에서 {END_GAIN:.0f}배예요. "
              f"대신 램이 가는 거리는 손잡이 꼬치가 가는 거리의 {1 / END_GAIN:.2f}배밖에 안 돼요. 펀칭 기계, 바위 깨는 기계, 문 걸쇠가 이 원리를 써요. 힘이 크니 펀치 밑에는 손가락을 넣지 않아요.",
    steps=[
        f"꼬치를 잘라요. {SK_FRAME} mm 2개(틀 고정), {SK_CAP} mm 2개(머리 고리 고정), {SK_HAND} mm 1개(손잡이). 자른 끝은 사포로 다듬어요. 머리 고리 2개는 따로 출력한 큰 고리를 써요.",
        f"틀을 뒤판 앞면에 대요. 틀 뒤의 막힌 꼬치 구멍 둘을 {FR_SK[0]}·{FR_SK[1]} 구멍에 맞춰요. {SK_FRAME} mm 꼬치 둘을 뒤판 뒤에서 밀어 틀 속 끝까지 넣어요. 꼬치가 뒤판 뒤로 2 mm 나와요.",
        "램을 앞에서 틀의 두 레일(램이 미끄러지는 두 줄의 벽) 사이에 끼워요. 펀치가 아래로 가고 램 핀(둥근 기둥)이 앞으로 서게 해요. 램을 맨 위까지 밀어 올려요.",
        "위 링크를 왼쪽으로 눕혀 들어요. 무릎 핀이 왼쪽에서 앞을 봐요. 눈 구멍(링크 끝의 둥근 구멍) 가장자리의 홈을 위 받침 핀 끝의 귀(옆으로 나온 작은 돌기)에 맞춰 끼워요. "
        "그다음 링크를 아래로 돌려 왼쪽 아래로 늘어지게 해요. 이제 귀가 링크를 앞에서 막아서 링크가 빠지지 않아요.",
        "아래 링크의 눈 구멍 둘을 무릎 핀과 램 핀에 끼워요. 한쪽을 먼저 끼우고 나머지를 맞춰요. 무릎에서 두 링크가 꺾여 만나요.",
        "레버를 앞에서 틀의 레버 받침 핀(굵은 기둥)에 끼워요. 손잡이가 오른쪽 위로 올라가 위 멈춤 기둥(틀에 붙은 작은 기둥) 밑에 오게 해요. 레버 뒤의 둥근 받침이 레버 받침 핀에 앉아요.",
        "가로 링크를 무릎 핀에 끼워요. 이어서 반대쪽 끝의 작은 기둥을 레버 짧은 팔의 구멍에 꽂아요. 가로 링크가 무릎과 레버를 이어요.",
        f"머리 고리 2개를 {SK_CAP} mm 꼬치 2개에 하나씩 끼워요. 고리 앞으로 꼬치가 5 mm 쯤 나오게 해요. 꼬치 뒤쪽을 무릎 핀과 레버 받침 핀 끝의 구멍에 끝까지 꽂아요. 고리가 가로 링크와 레버를 잡아 줘서 앞으로 빠지지 않아요.",
        f"{SK_HAND} mm 꼬치를 레버 끝의 구멍에 바닥까지 꽂아 손잡이로 써요. 손잡이를 아래로 천천히 밀어 봐요. 손잡이가 아래 멈춤 기둥에 닿으면 멈춰요. 램이 내려가다가 끝에서 힘이 크게 불어나요. 손잡이를 올리면 램이 올라와요. "
        "방향을 바꿀 때 손잡이가 조금 헛돌아요. 펀치와 다이 사이, 손잡이와 멈춤 기둥 사이에는 손가락을 넣지 않아요.",
    ],
    ask=[
        f"손잡이를 아래로 밀 때 램은 처음에 빨리 내려와요. 끝에서는 어떻게 될까요? 손잡이 꼬치가 가는 거리와 램이 가는 거리를 자로 재어 비교해 봐요. 힘은 끝에서 {END_GAIN:.0f}배라고 했는데, 거리는 몇 분의 1일까요?",
        "아래 링크가 일직선이 되는 곳을 넘어서 더 밀면 어떻게 될까요? 이 모형은 일직선보다 조금 못 미쳐 멈추게 했어요. 그래서 손잡이를 올리면 램이 아래 링크에 끌려 도로 올라와요. 일직선을 넘으면 어떤 장점과 위험이 있을까요?",
    ],
    simplify=[],
    note="틀은 뒤판에 닿는 뒷면을 바닥에 놓고 뽑아요. 핀과 레일이 위로 서요. 핀은 세워 뽑지만 굵고 밑동이 둥글게 두꺼워져 있어요. 그래서 손으로 세게 밀어도 출력 층 사이가 견뎌요. "
         "링크와 램은 납작하게 눕혀 뽑고, 가로 링크와 레버는 앞면을 바닥에 놓고 뽑아요. 모두 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 핀이 뻑뻑하면 사포를 연필에 감아 구멍 안쪽을 살살 문질러요. "
         "끼우는 순서는 틀, 램, 위 링크, 아래 링크, 레버, 가로 링크, 머리 고리, 손잡이 순서예요. 펀치와 다이 사이, 손잡이와 멈춤 기둥 사이에는 손가락을 넣지 않아요. 손잡이가 멈춤 기둥에 닿으면 억지로 더 밀지 말아요.",
)


def _simplify():
    arm50, wall50, (r50, do50, dp50) = scale_reason()
    mu = min(min(r[1:]) for r in jam_table())
    return [
        f"크기를 모델(책의 기계를 본뜬 3D 설계)보다 키웠어요. 모델은 1 단위가 50 mm 인데 여기서는 {U:g} mm 로 했어요. 1 단위를 50 mm 로 하면 레버 짧은 팔이 {arm50:.1f} mm 밖에 안 돼요. 그 안에 레버 받침 핀(지름 {D_O:g} mm)과 짧은 팔 핀(지름 {D_P:g} mm)의 구멍 둘을 넣으면 "
        + (f"두 구멍 사이 살이 {wall50:.1f} mm 밖에 안 남아요. " if wall50 > 0 else "두 구멍이 서로 겹쳐요. ") + f"살(구멍 사이에 남는 얇은 벽)을 2 mm 남기려고 핀을 가늘게 하면(가장 좋게 나눴을 때도 지름 {do50:.1f}·{dp50:.1f} mm) 손 힘에 핀이 견디는 한도의 {r50:.1f}배가 걸려요. 그래서 1 단위를 {U:g} mm 로 했어요. "
        f"링크 길이 {LK:.1f} mm, 가로 링크 {BAR:.1f} mm, 짧은 팔 {ARM:.1f} mm, 손잡이 {HANDLE:.1f} mm 는 모델과 같은 비율이에요. 키워도 모든 부품이 뒤판 안에 들어가요. 손잡이는 올린 자세에서 내린 자세까지 {SWING:g} 도쯤 움직여요.",
        f"끝에서 {END_GAIN:.0f}배가 되는 일직선 가까운 자세는 링크가 일직선에서 8도쯤 못 미친 자세예요(모델과 같아요). 이때 손잡이가 아래 멈춤 기둥에 닿아 멈춰요. 그 자세에서 무릎 핀은 램 줄(램이 움직이는 직선)에서 {pose(PHI1)['off']:.1f} mm 비껴 있어요. 그래서 구멍 틈이 겹쳐도 일직선을 넘지 못해요.",
        "원본은 각 연결을 따로 만든 핀으로 이어요. 여기서는 핀마다 한 부품에 붙여 뽑았어요. 위 받침 핀과 레버 받침 핀은 틀에, 무릎 핀은 위 링크에, 램 핀은 램에, 짧은 팔 핀은 가로 링크에 붙어 있어요. "
        "위 받침 핀 끝에는 작은 귀가 있어요. 그래서 위 링크는 왼쪽으로 눕혔을 때만 끼워지고, 쓰는 자세에서는 빠지지 않아요. 열쇠와 열쇠 구멍처럼요. "
        "머리 고리와 꼬치는 무릎 핀과 레버 받침 핀 두 곳에만 써요. 꼬치는 힘을 받지 않고 머리 고리를 잡는 일만 해요.",
        f"판화(책에 실린 옛 그림)에는 펀치 아래 받침(다이)이 있지만 그림이 흐려 모양을 알 수 없어요. 모델은 다이를 만들지 않았어요. 여기서는 펀치가 {PEN:.1f} mm 들어가는 홈이 있는 받침을 틀에 붙여 펀치가 멈출 곳을 만들었어요. "
        "홈 앞은 비스듬한 지붕으로 막았어요. 펀치가 램 몸통 밑으로 길게 나와 있어서, 맨 위에서도 펀치 밑 틈이 손가락보다 훨씬 좁아요.",
        f"램 몸통을 램 핀 위로도 길게 하고 레일 두 줄로 안내했어요. 그래서 아래 링크가 비스듬히 밀어도 램이 끼지 않아요. 레일과 핀의 마찰이 모두 같다고 해도, 마찰 계수(미끄러지기 어려운 정도를 나타내는 수)가 {mu:.2f} 이상이어야 끼이기 시작해요. 내릴 때와 올릴 때 모두 그래요.",
        "되돌림: 손잡이를 올리면 레버가 가로 링크를 당기고, 링크가 램을 끌어올려요. 용수철(되튀는 스프링)이나 램의 무게에 기대지 않아요. 손잡이는 위 멈춤 기둥에 닿아 멈춰요. 램 위를 막는 벽을 두지 않아서 램 위에 손가락이 끼지 않아요.",
        f"헛도는 곳: 핀과 구멍 사이에 종이 두 장 두께({CLR:g} mm)의 틈을 줬어요. 그래서 손잡이를 밀다가 되돌릴 때 처음 몇 도는 램이 가만히 있어요. 틈이 가장 나쁘게 겹치면 헛도는 각도가 {LOST_MAX:.0f} 도쯤이에요. 틈이 있어야 핀이 구멍 안에서 잘 돌아요.",
        "틀 판에는 움직이는 부품이 지나가지 않는 곳에 창을 뚫어 출력 시간을 줄였어요.",
    ]


GUIDE["simplify"] = _simplify()


# ═════════════════ 그림 ═════════════════
def tf(m, rows):
    return m.transform([list(map(float, r)) for r in rows])


def _front(m):
    return K.D.man_plan(m)


def _side(m):
    return K.D.man_project(tf(m, [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]))


GROUPS = dict(frame=("frame",), ram=("ram",), up=("up",), low=("low",), bar=("bar",), lever=("lever",), caps=("capK", "capO"), sks=("skK", "skO") + tuple("sk" + n for n in FR_SK),
              hand=("hand",))


@lru_cache(None)
def _views(phi):
    S = statics()
    mv = movers(phi)
    allm = dict(S)
    allm.update(mv)
    return {k: _front(v) for k, v in allm.items() if k not in ("board", "stage")}, {k: _side(v) for k, v in allm.items() if k not in ("board", "stage")}


def _draw_pose(f, phi, ox, oy, sc, title):
    fr, _ = _views(phi)
    f.at(ox, oy, sc)
    f.text(ox + sc * 5, 72, title, "t", px=True)
    f.board(cols=("D", "S"), rows=(1, 15))
    for k in ("frame", "ram"):
        f.printed(fr[k], 0.95)
    for k in ("low", "bar", "up"):
        f.printed(fr[k], 0.92, "hp2")
    f.printed(fr["lever"], 0.95)
    for k in ("capK", "capO"):
        f.path(fr[k], "#dbe3ec", "#64748b", 0.9, 0.85)
    for k in ("skK", "skO", "hand"):
        f.path(fr[k], *SKC, 0.9)
    for n in FR_SK:
        f.path(fr["sk" + n], *SKC, 0.8, 0.5)
    return fr


def draw_assembly():
    sc = 2.15
    f = K.Fig(1000, 590)
    f.text(20, 28, f"{NO:03d} {NAME} — 조립한 모습", "h", "start", px=True)
    f.text(20, 48, "주황 빗금 = 출력 부품, 갈색 = 꼬치, 회색 = 머리 고리. 왼쪽은 손잡이를 올린 처음, 가운데는 끝(토글이 거의 일직선), 오른쪽은 왼쪽 옆에서 본 모습이에요.", "s", "start", px=True)
    oy = 480
    fr = _draw_pose(f, PHI0, 20 + 75 * sc, oy, sc, "손잡이를 올렸을 때(램이 위)")
    f.at(20 + 75 * sc, oy, sc)
    p0 = pose(PHI0)
    f.label(A[0], A[1], -66, 166, "위 받침 핀", "start", "s")
    f.label(p0["K"][0], p0["K"][1], -68, 126, "무릎", "start", "s")
    f.label(O[0], O[1], 16, 112, "레버 받침 핀", "start", "s")
    f.label(p0["S"][0], p0["S"][1], -66, 66, "램 핀", "start", "s")
    f.label(hand_xy(PHI0)[0], hand_xy(PHI0)[1], 40, 150, "손잡이 꼬치", "start", "s")
    f.arc_arrow(O[0], O[1], 24, 20, -50)
    st = stop_angle() + 0.03
    _draw_pose(f, st, 380 + 75 * sc, oy, sc, f"손잡이를 내렸을 때(끝, 끝에서 {END_GAIN:.0f}배)")
    f.at(380 + 75 * sc, oy, sc)
    f.label(post_center()[0], post_center()[1], 22, 92, "아래 멈춤 기둥", "start", "s")
    f.label(post_center(True)[0], post_center(True)[1], 26, 150, "위 멈춤 기둥", "start", "s")
    f.label(A[0] + 0.0, TIP_BOT, -66, 24, "펀치와 받침(다이)", "start", "s")
    # 옆
    _, sd = _views(PHI0)
    f.at(800, 560, 2.6)
    f.text(f.xy(14, 0)[0], 72, "왼쪽 옆(왼쪽이 뒤판)", "t", px=True)
    f.path(box(-K.BOARD_T, 8, 0, 173), "#e8d3b0", "#9a7b4f", 1.2)
    for k in ("frame", "ram"):
        f.printed(sd[k], 0.9)
    for k in ("low", "bar", "up"):
        f.printed(sd[k], 0.85, "hp2")
    f.printed(sd["lever"], 0.9)
    for k in ("capK", "capO"):
        f.path(sd[k], "#dbe3ec", "#64748b", 0.9, 0.7)
    f.path(sd["hand"], *SKC, 0.9)
    f.text(-K.BOARD_T / 2, 100, "뒤판", "s")
    f.dimension(0, 14, HAND_TIP, 14, f"앞으로 {HAND_TIP:.0f}", off=(0, 12))
    lines = [f"꼬치: {SK_FRAME} mm 2개는 틀 고정({FR_SK[0]}·{FR_SK[1]}), {SK_CAP} mm 2개는 머리 고리 고정, {SK_HAND} mm 1개는 손잡이. 머리 고리 2개는 출력해요. 위 받침 핀은 귀가 위 링크를 잡아요. 더 살 것은 없어요.",
             f"손잡이 꼬치 자리를 10 뉴턴으로 밀면 끝에서 펀치가 약 {END_F:.0f} 뉴턴으로 눌러요(끝에서 {END_GAIN:.0f}배). 램은 위아래로 {STROKE:.1f} mm 가요.",
             f"방향을 바꿀 때 손잡이가 처음 몇 도 헛돌아요(핀과 구멍 사이 틈 때문이에요). 링크가 일직선에 조금 못 미친 곳에서 아래 멈춤 기둥이 막아요.",
             "펀치와 다이 사이, 손잡이와 멈춤 기둥 사이에는 손가락을 넣지 않아요."]
    for i, ln in enumerate(lines):
        f.text(20, 515 + 18 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립")


def _part_box(f, m, x, y, sc, label):
    """부품 하나를 (x, y) 픽셀 왼쪽 아래에 놓고 아래에 크기를 적음(위에서 본 뽑는 모습). 돌려주는 값은 가로 폭(픽셀)"""
    b = m.bounding_box()
    f.at(x - sc * b[0], y + sc * b[1], sc)
    f.printed(K.D.man_plan(m), 0.95)
    w, h = b[3] - b[0], b[4] - b[1]
    if label:
        f.text(x, y + 14, f"{label}: {w:.1f} 곱하기 {h:.1f}, 높이 {b[5]:.1f}", "s", "start", px=True)
    return sc * w


def draw_parts():
    f = K.Fig(1000, 600)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품과 치수(mm)", "h", "start", px=True)
    f.text(20, 48, "모두 뽑는 자세 그대로 위에서 본 모습이에요(핀은 위로 서요). 부품 아래 글자는 가로 곱하기 세로, 높이예요.", "s", "start", px=True)
    sc = 1.7
    _part_box(f, frame_print(), 20, 430, sc, "틀(1개)")
    _part_box(f, lever_print(), 280, 150, sc, "레버(1개)")
    _part_box(f, up_print(), 580, 150, sc, "위 링크(1개)")
    _part_box(f, low_print(), 280, 250, sc, "아래 링크(1개)")
    _part_box(f, bar_print(), 580, 250, sc, "가로 링크(1개)")
    _part_box(f, ram_print(), 280, 410, sc, "램(1개)")
    x = 440
    for k in range(2):
        x += _part_box(f, cap_print(), x, 330, sc, "머리 고리(2개)" if k == 0 else "") + 12
    f.text(440, 372, f"큰 고리 가운데 구멍 지름 {K.RING_D:g}(꼬치가 꽉 끼게 들어가요)", "s", "start", px=True)
    notes = [f"핀 지름: 위 받침 {D_A:g}, 램 {D_S:g}, 무릎 {D_K:g}, 레버 받침 {D_O:g}, 짧은 팔 {D_P:g}. 링크·레버 구멍은 핀보다 지름이 {2 * CLR:g} 더 커서 잘 돌아요. 링크 두께 {T:g}, 레버 {ZV[1] - ZV[0]:g}.",
             f"꼬치 자르기(지름 5 mm 대나무 꼬치): {SK_FRAME} mm 2개(틀 고정), {SK_CAP} mm 2개(머리 고리), {SK_HAND} mm 1개(손잡이). 자른 끝은 사포로 다듬어요. 더 살 것은 없어요.",
             "위 받침 핀 끝의 작은 귀와 위 링크 눈 구멍의 홈이 열쇠처럼 맞아요. 위 링크를 왼쪽으로 눕혔을 때만 끼워지고 빠져요.",
             "모두 서포트 없이 뽑아요. 틀은 뒷면, 링크와 램은 납작하게, 가로 링크와 레버는 앞면을 바닥에 놓아요."]
    for i, ln in enumerate(notes):
        f.text(20, 500 + 20 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품")


def draw_steps():
    fr, _ = _views(PHI0)
    frm, ram, up, low, lev, bar, hand = (fr[k] for k in ("frame", "ram", "up", "low", "lever", "bar", "hand"))
    caps = unary_union([fr["capK"], fr["capO"]])
    pins = unary_union([fr["skK"], fr["skO"]])
    sk = list(FR_SK)
    stack_f = [("뒤판", K.BOARD_T, "board"), (f"틀 판(꼬치는 속 {TF - 2:g} mm 까지)", TF, "new")]
    steps = [
        dict(cap=f"틀을 뒤판에 대고 {SK_FRAME} mm 꼬치 둘을 뒤에서 {sk[0]}·{sk[1]} 로 틀 속 끝까지 밀어 넣어요.", new=[frm], sk=sk, stack=stack_f, stack_title=f"틀 꼬치 옆모습({SK_FRAME} mm)"),
        dict(cap="램을 앞에서 두 레일 사이에 끼우고 맨 위까지 올려요.", new=[ram], old=[frm], sk_old=sk),
        dict(cap="위 링크를 왼쪽으로 눕혀 눈 구멍의 홈을 위 받침 핀의 귀에 맞춰 끼우고, 아래로 돌려 늘어뜨려요.", new=[up], old=[frm, ram], sk_old=sk),
        dict(cap="아래 링크의 구멍 둘을 무릎 핀과 램 핀에 끼워요.", new=[low], old=[frm, ram, up], sk_old=sk),
        dict(cap="레버를 받침 핀에 끼워요. 손잡이가 오른쪽 위로 올라간 모습이에요.", new=[lev], old=[frm, ram, up, low], sk_old=sk),
        dict(cap="가로 링크를 무릎 핀에 끼우고 작은 기둥을 레버 짧은 팔 구멍에 꽂아요.", new=[bar], old=[frm, ram, up, low, lev], sk_old=sk),
        dict(cap=f"머리 고리를 끼운 {SK_CAP} mm 꼬치 둘을 무릎 핀과 레버 받침 핀 끝 구멍에 끝까지 꽂아요(고리 앞으로 5 mm 쯤 나와요).", new=[caps], old=[frm, ram, up, low, lev, bar], sk_old=sk),
        dict(cap=f"{SK_HAND} mm 꼬치를 레버 끝 구멍에 바닥까지 꽂고 손잡이를 아래로 밀어 봐요. 펀치 밑에 손가락을 넣지 않아요.", new=[hand], old=[frm, ram, up, low, lev, bar, caps, pins], sk_old=sk,
             spin=[(O[0], O[1], 26, 15, -55)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("D", "S"), rows=(1, 15), turn=0, per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 꼬치 자르기는 맨 처음 한 번이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    g = GUIDE["steps"]
    mv = movers(PHI0)
    S = statics()
    return dict(
        turn=0,
        view=dict(az=-28, el=22, zoom=1.15),
        steps=[
            dict(text=g[0], add=[]),
            dict(text=g[1], add=[dict(kind="print", file="140-frame.stl", solid=S["frame"])]
                 + [dict(kind="skewer", len=SK_FRAME, at=h, solid=S["sk" + h]) for h in FR_SK]),
            dict(text=g[2], add=[dict(kind="print", file="140-ram.stl", solid=mv["ram"])]),
            dict(text=g[3], add=[dict(kind="print", file="140-up.stl", solid=mv["up"])]),
            dict(text=g[4], add=[dict(kind="print", file="140-low.stl", solid=mv["low"])]),
            dict(text=g[5], add=[dict(kind="print", file="140-lever.stl", solid=mv["lever"])]),
            dict(text=g[6], add=[dict(kind="print", file="140-bar.stl", solid=mv["bar"])]),
            dict(text=g[7], add=[dict(kind="skewer", len=SK_CAP, solid=mv["skK"]), dict(kind="print", file="140-cap.stl", solid=mv["capK"]),
                                 dict(kind="skewer", len=SK_CAP, solid=S["skO"]), dict(kind="print", file="140-cap.stl", solid=S["capO"])]),
            dict(text=g[8], add=[dict(kind="skewer", len=SK_HAND, solid=mv["hand"])]),
        ])
