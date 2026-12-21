# 135 삼각 편심 변형(구멍판 방식) — 뒤쪽 둥근 원판이 삼각 태핏(폭이 일정한 둥근 세모)을 달고 돌며, 태핏이 네모 틀 안에서
# 밸브 막대(틀 + 위·아래 막대)를 위아래로 왕복시키고 한 바퀴에 두 번(맨 위·맨 아래) 60도씩 쉬게 한다.
# 3D 모델 src/mm507/models/m135.ts, 키트 src/mm507/kit/k134.ts(K135·tappetLift135·tappetOutline135·tappetDisc135·valveYoke135), 설계표 docs/mm507-sheets/135.md.
# 좌표(mm) = 모델 × 50. x 오른쪽 +, y 위 +, d = 뒤판 앞면에서 앞으로 잰 거리(뒤판은 d −6~0).
#
# 원본과 같은 것: 뢸로 폭 25(모델 0.5) = 행정, 원판 중심 = 삼각형 꼭짓점 = 축, 태핏은 뒤 원판에 한 몸으로 달려 돌고(축은 앞으로 안 나옴),
#   틀 창의 위·아래 곧은 면 사이 간격 = 태핏 폭 + 틈, 위·아래 막대 하나씩, 틀과 막대는 태핏과 같은 층(앞뒤 같은 높이),
#   한 바퀴 = 위에서 멈춤 60도, 내려감 120도, 아래에서 멈춤 60도, 올라감 120도, 반시계 회전. 태핏 한가운데의 네모 머리 볼트는 축이 아니라서 만들지 않았다.
# 출력으로 바꾼 곳(자세한 까닭은 GUIDE.simplify):
#   · 모서리 둥글림 1.5 → RHO(8.5). 지름 12 굴대 구멍 둘레 살을 2 mm 넘게 하려고. 폭이 일정한 꼴을 고르게 부풀린 것이라 폭 일정·행정·쉬는 각은 그대로다.
#   · 원판 + 태핏은 한 몸(볼트 없음). 축은 받침과 한 몸인 출력 굴대(세워 뽑음). 받침 판은 꼬치 셋(K13·K8·K3)으로 뒤판에 붙는다.
#   · 틀 창 틈 0.2 → 0.4(한쪽 0.2), 막대 지름 5 → 폭 16·두께 8 납작 막대.
#   · (검토에서 바꿈) 모델의 안내 두 개(133·42 자리) 대신, 뒤판 K13·K3 에 세운 꼬치를 위 막대의 긴 구멍과 아래 막대의 갈래 홈이 감싸고 미끄러진다.
#     꼬치는 움직이지 않고 받침도 붙잡으며, 꼬치 앞 고리가 틀이 앞으로 빠지지 않게 잡는다(처음 설계의 안내 홈 뚜껑 둘·꼬치 둘·고리 둘이 없어짐).
#     아래 막대는 끝을 막으면 바닥판에 2 mm 안으로 다가가서 끝이 열린 갈래로 했다. 손잡이는 모델에 없어서 태핏 앞면에 꼬치 구멍을 냈다.
import io
import itertools
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 135
NAME = "삼각 편심 변형"
MODEL = "m135"

# ═════════════════ 모델 값 → 치수 ═════════════════
M_AX = (0.0, 87.5)                 # 모델 축 (0, 1.75) × 50
W = 0.5 * K.UNIT                   # 뢸로 폭 25 = 행정
RHO_M = 0.03 * K.UNIT              # 모델 모서리 둥글림 1.5
SH_D = 12.0                        # 출력 굴대 지름(속에 5 mm 꼬치가 지나감)
BORE_D = SH_D + 0.4                # 원판·태핏의 굴대 구멍(한쪽 0.2)
RHO = 8.5                          # 출력 모서리 둥글림(굴대 구멍 둘레 살 = RHO − 구멍 반지름 = 2.3)
GAP_M = 0.004 * K.UNIT             # 모델 틈(양쪽 합) 0.2
GAP = 0.4                          # 출력 틈(양쪽 합, 한쪽 0.2)
HG = (W + 2 * RHO + GAP) / 2       # 틀 창 반높이(위·아래 곧은 면 사이 반간격)
HWIN = W + RHO + 2.5               # 틀 창 반폭(태핏이 축에서 가장 먼 곳 W + RHO + 여유 2.5)
HWIN_M = 0.585 * K.UNIT            # 모델 29.25
BAR = 8.5                          # 위·아래 가로대 높이(모델 5, 손으로 억지로 돌릴 때 휨을 견디게 키움)
SIDE = 4.0                         # 옆 테(모델 3.5)
BOW = 0.06 * K.UNIT                # 옆변 볼록 3
HO = HG + BAR                      # 틀 바깥 반높이
ROD_W, ROD_T = 16.0, 8.0           # 막대 폭(가로)·두께(앞뒤 = 틀 두께)

AX_H = "K8"
AX = K.hole(AX_H)                  # (0, 90)
PIN_H = ("K13", "K3")              # 위·아래 안내 꼬치(틀 막대의 긴 구멍·갈래 홈을 지나 받침을 뒤판에 붙임)
PIN_Y = [K.hole(h)[1] for h in PIN_H]             # 140, 40
M_GUIDE_Y = (2.66 * K.UNIT, 0.84 * K.UNIT)        # 모델 안내 자리 133, 42
SAG = (BORE_D - SH_D) / 2          # 원판이 굴대 위에서 노는 양 0.2
F_HI = W / 2 - GAP / 2 + SAG       # 틀 가운데가 축보다 가장 높이 가는 양(무게로 얹힘 + 놀음)
F_LO = -W / 2 - GAP / 2 - SAG      # 가장 낮이
SLOT_R = K.SKEWER_D / 2 + 0.4      # 긴 구멍·갈래 홈 반폭(꼬치보다 한쪽 0.4 넓게 — 휜 꼬치도 지나가게)
SLOT_M = 0.5                       # 맨 끝 자리에서 홈 끝과 꼬치 사이
TOP_WALL = 2.5                     # 위 긴 구멍 끝 벽
FORK_OVER = 0.5                    # 아래 갈래가 꼬치 아래 끝을 넘어 더 내려간 양(틀이 가장 높이 + 0.3 일 때)
TOP_SLOT = ((PIN_Y[0] - AX[1] - F_HI) - SLOT_R - SLOT_M, (PIN_Y[0] - AX[1] - F_LO) + SLOT_R + SLOT_M)   # 위 긴 구멍(틀 좌표)
TOP_END = TOP_SLOT[1] + TOP_WALL
FORK_TOP = (PIN_Y[1] - AX[1] - F_LO) + SLOT_R + SLOT_M                     # 아래 갈래 홈의 막힌 끝(틀 좌표)
BOT_END = (PIN_Y[1] - AX[1] - F_HI - SLOT_M) - SLOT_R - FORK_OVER           # 아래 막대 끝(갈래가 열린 끝)

# ── 앞뒤(d) 쌓기 ──
PT = 4.0                           # 받침 판 두께(d 0~4)
DB = PT + 0.3                      # 원판 뒷면
DT = 2.5                           # 원판 두께
DF = DB + DT                       # 원판 앞면 = 태핏 뒷면
TT = 9.0                           # 태핏 두께(모델 7.5 에서 틀 두께를 8 로 키워 같이 키움)
TF = DF + TT                       # 태핏 앞면(틀 앞면보다 0.4 앞)
LIP_T = 2.0                        # 태핏 앞쪽 막음(고리가 누름)
SH_TIP = TF - LIP_T - 0.3          # 굴대 끝
F0 = DF + 0.6                      # 틀 뒷면
F1 = F0 + ROD_T                    # 틀 앞면(두께 8)
LIP_HOLE = K.SKEWER_D + 1.0        # 막음의 꼬치 구멍
R_DISC = W + RHO + 2.0             # 원판 반지름(모델 30)
HR = 18.0                          # 손잡이 구멍이 축에서 떨어진 거리(태핏 대칭축 위)
H_FLOOR = 2.0
HBOT = DB + H_FLOOR                # 손잡이 구멍 바닥
HANDLE_SK = 45
HANDLE_DEPTH = TF - HBOT
HANDLE_FREE = HANDLE_SK - HANDLE_DEPTH
RING_T = 2.0
RING_GAP = 0.4
AX_SK = 30                         # 축 꼬치와 안내 꼬치(GSK_LEN) 길이가 같음
SK_BACK = K.BOARD_T + 2.0
AX_FRONT = AX_SK - SK_BACK
AX_RING_D0 = TF + RING_GAP

# ── 안내 꼬치·받침 돋을 ──
PAD_D1 = F0 - 0.3                  # 막대 뒤를 받치는 받침 돋을 앞면(틀 뒷면과 0.3)
PAD_HW, PAD_HH = ROD_W / 2 + 1.0, 11.0
G_RING_D0 = F1 + 0.3               # 안내 꼬치 고리(틀 막대 앞 0.3)
GSK_LEN = 30
GSK_FRONT = GSK_LEN - SK_BACK
FINGER_D, FINGER_LEN = 16.0, 15.0
R_BOW = GSK_LEN ** 2 / 8.0         # 30 mm 꼬치가 가운데에서 1 mm 휜 굽음 반지름(112.5 mm)

SKEWERS = [
    dict(len=AX_SK, count=3, use="K8 은 원판 축(굴대 속을 지나 뒤판에 꽂고 앞 고리를 받쳐요), K13·K3 은 안내 꼬치(받침을 뒤판에 붙이고, 틀 막대의 긴 구멍과 갈래 홈이 이 꼬치를 타고 미끄러져요)",
         at=[AX_H] + list(PIN_H)),
    dict(len=HANDLE_SK, count=1, use="손잡이(태핏 앞면의 작은 구멍에 꽂음)", at=[]),
]
RINGS = {2: 3, 4: 0}
BUY = []

MU_LIST = (0.3, 0.5)
HAND_N = 10.0
TH_FIG = 55.0                      # 그림 자세(모델 t = 1.6 장면)


# ═════════════════ 기본 도구 ═════════════════
def circ(r, n=128, x=0.0, y=0.0):
    return Point(x, y).buffer(r, n // 4)


def tri_outline(w=W, rho=RHO, n=120):
    """부풀린 뢸로 삼각형(키트 triCamOutline 과 같은 식). 원점 = 축이 있는 꼭짓점, 대칭축 +y(큰 호가 위)"""
    v = [(0.0, 0.0), (w * math.cos(math.radians(120)), w * math.sin(math.radians(120))),
         (w * math.cos(math.radians(60)), w * math.sin(math.radians(60)))]
    seg = [(0, rho, 240, 300), (1, w + rho, 300, 360), (2, rho, 0, 60), (0, w + rho, 60, 120), (1, rho, 120, 180), (2, w + rho, 180, 240)]
    pts = []
    for k, r, a0, a1 in seg:
        c = v[k]
        for i in range(n):
            a = math.radians(a0 + (a1 - a0) * i / n)
            pts.append((c[0] + r * math.cos(a), c[1] + r * math.sin(a)))
    return Polygon(pts)


def model_lift(th_deg):
    """원본 키트 tappetLift135(= triCamLift) 그대로: 대칭축이 위일 때 th = 0. 축에서 위 닿는 면까지 높이 − ρ (0 ~ w)"""
    d = ((th_deg % 360.0) + 540.0) % 360.0
    psi = abs(d - 180.0)
    if psi <= 30:
        return W
    if psi <= 90:
        return W * math.cos(math.radians(psi - 30))
    if psi <= 150:
        return W * math.cos(math.radians(psi + 30)) + W
    return 0.0


def bowed(hx, hy, bow, n=24):
    """네모(반폭 hx, 반높이 hy), 옆변만 바깥으로 bow 볼록"""
    p = [(hx + bow * (1 - (-hy + 2 * hy * i / n) ** 2 / hy ** 2), -hy + 2 * hy * i / n) for i in range(n + 1)]
    p += [(-hx - bow * (1 - (hy - 2 * hy * i / n) ** 2 / hy ** 2), hy - 2 * hy * i / n) for i in range(n + 1)]
    return Polygon(p)


def _slices(g):
    return list(g.geoms) if hasattr(g, "geoms") else [g]


def _box3(x0, x1, y0, y1, d0, d1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, d1 - d0)).translate((x0, y0, d0))


def _sk(x, y, d0, d1, r=None):
    r = K.SKEWER_D / 2 if r is None else r
    return mf.Manifold.cylinder(d1 - d0, r, r, 32).translate((x, y, d0))


def _ring(x, y, d0, t=RING_T):
    g = circ(K.RING_OD / 2, 64, x, y).difference(circ(K.RING_D / 2, 48, x, y))
    return K.prism(g, d0, d0 + t)


def _vol(a, b):
    ba, bb = a.bounding_box(), b.bounding_box()
    if any(ba[j] >= bb[j + 3] - 1e-9 or bb[j] >= ba[j + 3] - 1e-9 for j in range(3)):
        return 0.0
    return float((a ^ b).volume())


def analytic_extent(theta_deg, w=W, rho=RHO, n=3600):
    """윤곽 여섯 호의 식만으로 따로 계산: 꼭짓점을 원점으로 theta 도 돌린 모양의 가장 높은 y·가장 낮은 y(입체를 안 쓰고 입체 값과 맞춰 보려는 것)"""
    verts = np.array([[0.0, 0.0], [w * math.cos(math.radians(120.0)), w * math.sin(math.radians(120.0))],
                      [w * math.cos(math.radians(60.0)), w * math.sin(math.radians(60.0))]])
    arcs = [(0, rho, 240.0, 300.0), (1, w + rho, 300.0, 360.0), (2, rho, 0.0, 60.0),
            (0, w + rho, 60.0, 120.0), (1, rho, 120.0, 180.0), (2, w + rho, 180.0, 240.0)]
    per = max(1, n // 6)
    xs, ys = [], []
    for c, r, a0, a1 in arcs:
        t_ = np.deg2rad(np.linspace(a0, a1, per, endpoint=False))
        xs.append(verts[c, 0] + r * np.cos(t_))
        ys.append(verts[c, 1] + r * np.sin(t_))
    x, y = np.concatenate(xs), np.concatenate(ys)
    t = math.radians(theta_deg)
    yr = x * math.sin(t) + y * math.cos(t)
    return float(yr.max()), float(yr.min())


# ═════════════════ 틀(원점 = 창 가운데) ═════════════════
def window_plan():
    return bowed(HWIN, HG, BOW)


def frame_ring_plan():
    return bowed(HWIN + SIDE, HO, BOW).difference(window_plan())


def slot_cut_plan():
    """위 막대의 긴 구멍(양끝 막힘)과 아래 막대의 갈래 홈(아래 끝이 열림)"""
    top = LineString([(0.0, TOP_SLOT[0]), (0.0, TOP_SLOT[1])]).buffer(SLOT_R, 32)
    fork = LineString([(0.0, BOT_END - 5.0), (0.0, FORK_TOP)]).buffer(SLOT_R, 32)
    return unary_union([top, fork])


def frame_plan():
    rods = unary_union([box(-ROD_W / 2, HO - 1.0, ROD_W / 2, TOP_END), box(-ROD_W / 2, BOT_END, ROD_W / 2, -HO + 1.0)])
    return unary_union([frame_ring_plan(), rods]).difference(slot_cut_plan())


@lru_cache(None)
def frame_local():
    return K.prism(frame_plan(), F0, F1)


def frame_solid(f=0.0, dx=0.0, dd=0.0):
    """f = 틀 창 가운데가 축보다 높은 양"""
    return frame_local().translate((AX[0] + dx, AX[1] + f, dd))


def frame_print():
    return frame_local().translate((0.0, 0.0, -F0))


# ═════════════════ 원판 + 삼각 태핏(원점 = 축, 대칭축 +y, 한 몸) ═════════════════
def disc_windows():
    """(검토에서 바꿈) 원판에 창을 뚫지 않음: 창이 있으면 틀 가로대(원판 앞 0.6 mm)와 도는 창 가장자리 사이에 손끝이 끼일 수 있음.
    두께 2.5 mm 판이라 창 없이도 가벼움. 빈 모양을 돌려줌"""
    return Polygon()


@lru_cache(None)
def cam_local():
    disc = K.prism(circ(R_DISC, 128).difference(disc_windows()), DB, DF + 0.01)
    tap = K.prism(tri_outline(), DF, TF)
    m = disc + tap
    m = m - K.prism(circ(BORE_D / 2, 128), DB - 1.0, TF - LIP_T)
    m = m - K.prism(circ(LIP_HOLE / 2, 64), DB - 1.0, TF + 1.0)
    m = m - K.prism(K.fit_hole(0.0, HR), HBOT, TF + 1.0)
    return m


def cam_solid(theta, ox=0.0, oy=0.0):
    return cam_local().rotate((0, 0, theta)).translate((AX[0] + ox, AX[1] + oy, 0.0))


def cam_print():
    """원판 뒷면이 바닥, 태핏이 위(받침 없음)"""
    return cam_local().translate((0.0, 0.0, -DB))


def handle_local():
    return mf.Manifold.cylinder(HANDLE_SK, K.SKEWER_D / 2, K.SKEWER_D / 2, 32).translate((0.0, HR, HBOT))


def handle_solid(theta, ox=0.0, oy=0.0):
    return handle_local().rotate((0, 0, theta)).translate((AX[0] + ox, AX[1] + oy, 0.0))


def handle_pos(theta):
    t = math.radians(theta)
    return (AX[0] - HR * math.sin(t), AX[1] + HR * math.cos(t))


# ═════════════════ 받침(판 + 굴대 + 막대 뒤 돋을, 한 몸) ═════════════════
ARM_HW, ARM_HH = 26.0, 12.0        # 굴대 뿌리 둘레를 넓히는 팔(원판 뒤에 가려짐)
STRIP_HW = 10.0                    # 세로 띠 반폭


def pin_holes_plan():
    return unary_union([K.fit_hole(*K.hole(h)) for h in PIN_H])


def strip_plan():
    arm = box(-ARM_HW, AX[1] - ARM_HH, ARM_HW, AX[1] + ARM_HH)
    strip = box(-STRIP_HW, PIN_Y[1] - PAD_HH, STRIP_HW, PIN_Y[0] + PAD_HH)
    return unary_union([strip, arm]).difference(pin_holes_plan())


def pad_plan(i):
    x, y = K.hole(PIN_H[i])
    return box(x - PAD_HW, y - PAD_HH, x + PAD_HW, y + PAD_HH).difference(K.fit_hole(x, y))


@lru_cache(None)
def base_local():
    m = K.prism(strip_plan(), 0.0, PT)
    for i in range(2):
        m = m + K.prism(pad_plan(i), PT - 0.01, PAD_D1)
    m = m + K.prism(circ(SH_D / 2, 128, *AX), PT - 0.01, SH_TIP)
    return m - K.prism(K.fit_hole(*AX), -1.0, SH_TIP + 1.0)


def base_print():
    return base_local()


PARTS = [
    dict(file="135-base.stl", label="받침(판 + 출력 굴대 + 막대 뒤 돋을 둘, 한 몸)", count=1, make=base_print,
         pose="뒤판에 닿는 면을 바닥에 놓고 굴대가 위로 서게 뽑아요(서포트(허공에 뜬 곳을 받치는 기둥) 없어요)"),
    dict(file="135-disc.stl", label="원판 + 삼각 태핏 + 손잡이 구멍(한 몸)", count=1, make=cam_print,
         pose="원판 뒷면(넓고 평평한 면)을 바닥에 놓고 태핏이 위로 오게 뽑아요(서포트 없어요)"),
    dict(file="135-frame.stl", label="네모 틀(위아래 가로대 + 긴 구멍 난 위 막대 + 갈래 진 아래 막대, 한 몸)", count=1, make=frame_print,
         pose="납작하게 눕혀 뽑아요(서포트 없어요)"),
]


# ═════════════════ 무대·꼬치·고리(조립 좌표) ═════════════════
def axis_skewer(ox=0.0, oy=0.0):
    return _sk(AX[0] + ox, AX[1] + oy, -SK_BACK, AX_FRONT)


def axis_ring():
    return _ring(AX[0], AX[1], AX_RING_D0)


def guide_skewers():
    return [_sk(*K.hole(h), -SK_BACK, GSK_FRONT) for h in PIN_H]


def guide_rings():
    return [_ring(*K.hole(h), G_RING_D0) for h in PIN_H]


def bent_skewer(h, dir_deg):
    """휜 안내 꼬치: 뒤판·받침 구멍 속(받침 돋을 앞면까지)은 구멍대로 곧고, 그 앞은 굽음 반지름 R_BOW 로 dir_deg 쪽으로 휨"""
    x, y = K.hole(h)
    r = K.SKEWER_D / 2
    c, sn = math.cos(math.radians(dir_deg)), math.sin(math.radians(dir_deg))
    ds = np.linspace(PAD_D1, GSK_FRONT, 9)
    pts = [(x + c * (d - PAD_D1) ** 2 / (2 * R_BOW), y + sn * (d - PAD_D1) ** 2 / (2 * R_BOW), d) for d in ds]
    m = _sk(x, y, -SK_BACK, PAD_D1)
    for p0, p1 in zip(pts, pts[1:]):
        m = m + mf.Manifold.hull(mf.Manifold.sphere(r, 32).translate(p0) + mf.Manifold.sphere(r, 32).translate(p1))
    return m ^ _box3(x - 20, x + 20, y - 20, y + 20, -SK_BACK, GSK_FRONT)


def board_slab():
    return _box3(K.BOARD_X[0], K.BOARD_X[1], K.BOARD_Y[0], K.BOARD_Y[1], -K.BOARD_T, 0.0)


def base_slab():
    return _box3(-120.0, 120.0, 0.0, K.BASE_TOP, -33.0, 63.0)


def statics():
    st = {"뒤판": board_slab(), "바닥판": base_slab(), "받침": base_local(), "축 꼬치": axis_skewer(), "앞 고리": axis_ring()}
    for nm, s_, r_ in zip(("위", "아래"), guide_skewers(), guide_rings()):
        st[f"{nm} 안내 꼬치"] = s_
        st[f"{nm} 안내 고리"] = r_
    return st


# ═════════════════ 움직임(실제 태핏 단면을 돌려 잼) ═════════════════
@lru_cache(None)
def cam_section():
    """만든 원판+태핏 입체를 틀 두께 가운데에서 잘라 얻은 바깥 윤곽 점(축 기준)"""
    sl = K.D.man_slice(cam_local(), (F0 + F1) / 2)
    g = max(_slices(sl), key=lambda p: p.area)
    return np.asarray(g.exterior.coords)


@lru_cache(None)
def window_half():
    """만든 틀 입체를 잘라 잰 창의 반높이·반폭(가운데 세로줄에서 가로대 사이, 가운데 가로줄에서 옆벽 사이)"""
    sl = K.D.man_slice(frame_local(), (F0 + F1) / 2)
    ring = max((r_ for g in _slices(sl) for r_ in g.interiors), key=lambda r_: Polygon(r_).area)
    wp = Polygon(ring)
    v = wp.intersection(LineString([(0.0, -90.0), (0.0, 90.0)])).bounds
    h = wp.intersection(LineString([(-90.0, 0.0), (90.0, 0.0)])).bounds
    return (v[3] - v[1]) / 2, (h[2] - h[0]) / 2


def cam_extent(theta, ox=0.0, oy=0.0):
    """태핏을 theta 도 돌렸을 때 축 기준 (가장 아래 y, 가장 위 y, 가장 왼쪽 x, 가장 오른쪽 x, 가장 위 점 x, 가장 아래 점 x)"""
    p = cam_section()
    t = math.radians(theta)
    c, s = math.cos(t), math.sin(t)
    x = p[:, 0] * c - p[:, 1] * s + ox
    y = p[:, 0] * s + p[:, 1] * c + oy
    it, ib = int(np.argmax(y)), int(np.argmin(y))
    return float(y[ib]), float(y[it]), float(x.min()), float(x.max()), float(x[it]), float(x[ib])


def grav_f(theta, ox=0.0, oy=0.0):
    """세운 무대: 틀이 제 무게로 내려와 위 가로대가 태핏 꼭대기에 얹힌 자리(틀 가운데의 높이, 축 기준)"""
    hg, _ = window_half()
    return cam_extent(theta, ox, oy)[1] - hg


def push_f(prev, theta):
    """무게 없이(틀이 안내에 걸려 서 있을 때): 태핏이 위 가로대나 아래 가로대를 밀 때만 움직임"""
    hg, _ = window_half()
    lo_y, hi_y = cam_extent(theta)[:2]
    return min(max(prev, hi_y - hg), lo_y + hg)


@lru_cache(None)
def simulate(direction=1, revs=3, step=0.25, mode="grav"):
    n = int(round(360.0 * revs / step))
    out, f = [], 0.0
    for k in range(n + 1):
        th = direction * step * k
        f = grav_f(th) if mode == "grav" else push_f(f, th)
        out.append((th, f))
    return tuple(out)


def _runs(vals, cond):
    """한 바퀴(원형)에서 cond 가 참인 이어진 구간 길이(걸음 수) 목록"""
    n = len(vals)
    flags = [cond(v) for v in vals]
    if all(flags):
        return [n]
    k0 = flags.index(False)
    runs, run = [], 0
    for i in range(1, n + 1):
        if flags[(k0 + i) % n]:
            run += 1
        elif run:
            runs.append(run)
            run = 0
    if run:
        runs.append(run)
    return runs


TOL = 0.005


def motion_stats():
    step = 0.25
    per = int(round(360.0 / step))
    out = {}
    for mode in ("grav", "push"):
        for dr in (1, -1):
            seq = simulate(dr, 3, step, mode)
            fs = [f for _, f in seq[per:2 * per]]
            hi, lo = max(fs), min(fs)
            top = _runs(fs, lambda v: v >= hi - TOL)
            bot = _runs(fs, lambda v: v <= lo + TOL)
            drift = max(abs(seq[per * r + j][1] - seq[per + j][1]) for r in (1, 2) for j in range(0, per, 40))
            out[(mode, dr)] = dict(hi=hi, lo=lo, stroke=hi - lo, top=[r * step for r in top], bot=[r * step for r in bot], drift=drift)
    dev = []
    for k in range(0, 1440):
        th = 0.25 * k
        dev.append(grav_f(th) - (model_lift(th) - W / 2))
    out["model_dev"] = max(dev) - min(dev)
    out["model_off"] = (max(dev) + min(dev)) / 2
    return out


# ═════════════════ 끼임(틀이 안내 꼬치 사이에서 기울어 걸림 — 서랍 끼임) ═════════════════
def pin_y_rel(f):
    """틀 가운데 기준 위·아래 안내 꼬치 높이"""
    return PIN_Y[0] - (AX[1] + f), PIN_Y[1] - (AX[1] + f)


def pin_jam_ratio(xc, yc, nd, v, s, mu, y1, y2, r):
    """틀(위아래로만 미끄러짐)의 가로 힘·돌림힘 균형. 태핏이 틀 가운데 기준 (xc, yc)에서 세로로 nd·1, 가로로 s·mu·1 을 줌.
    안내 꼬치 둘(x = 0, 높이 y1·y2)은 홈 벽을 가로로만 밀고(반력 R, 닿는 곳은 꼬치 옆 x = sign(R)·r), 닿는 곳마다 세로 마찰 mu·|R| 이
    틀이 움직이는 쪽 v 의 반대로 걸림. 틀이 홈 틈만큼 비틀려 두 꼬치에 서로 반대쪽 벽으로 닿는 자세(서랍 끼임)까지 네 가지 닿는 짝을 다 풀어
    맞는 것 가운데 가장 작은 「막는 마찰 ÷ 미는 힘」을 돌려줌(1 이상이면 안 움직임)"""
    b = np.array([-s * mu, yc * s * mu - xc * nd])
    best = float("inf")
    for g1 in (1.0, -1.0):
        for g2 in (1.0, -1.0):
            a = np.array([[1.0, 1.0], [-v * mu * r - y1, -v * mu * r - y2]])
            try:
                r1, r2 = np.linalg.solve(a, b)
            except np.linalg.LinAlgError:
                continue
            if (abs(r1) < 1e-12 or np.sign(r1) == g1) and (abs(r2) < 1e-12 or np.sign(r2) == g2):
                best = min(best, mu * (abs(r1) + abs(r2)))
    return best


def lock_scan(mu, step=1.0):
    """한 바퀴 step 도마다, 틀이 무게로 얹힌 자리와 무게 없이 밀려 다니는 맨 끝 자리(틀 높이 ± 틈 절반)에서,
    태핏이 위 가로대를 밀어 올릴 때·아래 가로대를 밀어 내릴 때, 태핏 마찰 방향 두 가지(앞으로·거꾸로 돌림)로 가장 큰 「막는 마찰 ÷ 미는 힘」"""
    hg, _ = window_half()
    best, at, xs = 0.0, None, 0.0
    for k in range(int(round(360.0 / step))):
        th = step * k
        if abs(slope_mm(th)) < 1e-3:           # 쉬는 동안은 틀을 밀지 않음
            continue
        f0 = grav_f(th)
        _, _, _, _, xt, xb = cam_extent(th)
        xs = max(xs, abs(xt), abs(xb))
        for f in (f0 - GAP / 2, f0, f0 + GAP / 2):
            y1, y2 = pin_y_rel(f)
            for s_ in (1, -1):
                for (xc, yc, nd, v, tag) in ((xt, hg, 1, 1, "올림"), (xb, -hg, -1, -1, "내림")):
                    q = pin_jam_ratio(xc, yc, nd, v, s_, mu, y1, y2, SLOT_R)
                    if q > best:
                        best, at = q, (th, tag, xc)
    return best, at, xs


def lock_mu(step=1.0):
    """모든 접촉(태핏과 가로대, 안내 꼬치 둘)이 같은 마찰일 때 틀이 잠기기 시작하는 마찰 계수(이분법)"""
    lo, hi = 0.05, 4.0
    if lock_scan(hi, step)[0] < 1.0:
        return hi, None
    for _ in range(16):
        mid = (lo + hi) / 2
        if lock_scan(mid, step)[0] >= 1.0:
            hi = mid
        else:
            lo = mid
    return hi, lock_scan(hi, step)[1]


def pin_reactions_held(n, mu, th, top):
    """틀을 손으로 잡고 억지로 돌릴 때 태핏 힘 n 이 위(top) 또는 아래 가로대에 걸리면, 가로 힘(태핏 마찰 mu·n)과 돌림힘을 두 안내 꼬치가 받는 가로 반력(크기)"""
    hg, _ = window_half()
    f = grav_f(th)
    y1, y2 = pin_y_rel(f)
    _, _, _, _, xt, xb = cam_extent(th)
    xc, yc, nd = (xt, hg, 1) if top else (xb, -hg, -1)
    out = 0.0
    for s_ in (1, -1):
        a = np.array([[1.0, 1.0], [-y1, -y2]])
        b = np.array([-s_ * mu * n, (yc * s_ * mu - xc * nd) * n])
        r1, r2 = np.linalg.solve(a, b)
        out = max(out, abs(r1), abs(r2))
    return out


# ═════════════════ 힘이 지나가는 길(손 10 뉴턴으로 틀을 붙잡고 억지로 돌릴 때) ═════════════════
def slope_mm(th):
    """틀이 오르는 빠르기(mm 당 라디안): 원본 식을 태핏 각으로 미분. 곧은 면이라 접점이 축에서 옆으로 비킨 거리와 같음"""
    return (model_lift(th + 0.05) - model_lift(th - 0.05)) / math.radians(0.1)


def force_held(mu_c):
    """틀을 꽉 잡아 못 움직이게 한 채 손잡이를 손 10 뉴턴으로 앞으로도 거꾸로도 돌릴 때(한 바퀴 0.5도마다, 틀이 조금이라도 움직이는 모든 자리),
    태핏이 위 가로대 하나(올림) 또는 아래 가로대 하나(내림)를 미는 가장 큰 힘. 손 돌림힘 = 힘 × (접점이 축에서 옆으로 비킨 거리 + 마찰 계수 × 접점이 축에서 위아래로 떨어진 거리)"""
    T = HAND_N * HR
    best = (0.0, None)
    for k in range(720):
        th = 0.5 * k
        if abs(slope_mm(th)) < 1e-3:
            continue
        lo_y, hi_y, _, _, xt, xb = cam_extent(th)
        for (x, y, tag) in ((xt, hi_y, "위"), (xb, lo_y, "아래")):
            n = T / (abs(x) + mu_c * abs(y))
            if n > best[0]:
                best = (n, (th, tag, abs(x), abs(y)))
    return best


def hand_d():
    """손가락이 꼬치를 미는 자리(손잡이 꼬치 끝 15 mm 의 가운데)"""
    return HBOT + HANDLE_SK - FINGER_LEN / 2


def contact_z():
    """태핏이 틀 가로대에 닿는 높이(틀 두께 가운데)"""
    return (F0 + F1) / 2


E_BAMBOO, E_PLA = 15000.0, 2000.0
SK_LIMIT = 35.0


# ═════════════════ 검사 보조 ═════════════════
def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


def _dist(a, b, search=30.0):
    return float(a.min_gap(b, search))


def _modulus(g):
    """평면 모양 g 의 단면계수(가장 불리한 방향, 15도마다)"""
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


def bridge_span(make, dz=0.4, tol=0.45):
    m = make()
    zt = m.bounding_box()[5]
    worst, at = 0.0, 0.0
    prev = None
    z = dz / 2
    while z < zt:
        sl = K.D.man_slice(m, z)
        if prev is not None:
            u = sl.difference(prev.buffer(tol))
            u = u.buffer(-0.05)
            if not u.is_empty and u.area > 0.3:
                lo, hi = 0.0, 40.0
                for _ in range(14):
                    mid = (lo + hi) / 2
                    if u.buffer(-mid).is_empty:
                        hi = mid
                    else:
                        lo = mid
                span = 2 * lo + 2 * tol
                if span > worst:
                    worst, at = span, z
        prev = sl
        z += dz
    return worst, at


def _tilt(m, cx, cy, cd, ax_deg, th_deg):
    """입체 m 을 점 (cx, cy, cd) 를 지나고 xy 평면에서 ax_deg 방향인 축 둘레로 th_deg 만큼 기울임"""
    t = m.translate((-cx, -cy, -cd)).rotate((0, 0, -ax_deg)).rotate((th_deg, 0, 0)).rotate((0, 0, ax_deg))
    return t.translate((cx, cy, cd))


# ═════════════════ 검사 ═════════════════
def check():
    rows = []
    ms = motion_stats()
    hg, hw = window_half()
    g1, g2 = ms[("grav", 1)], ms[("grav", -1)]
    p1, p2 = ms[("push", 1)], ms[("push", -1)]
    st0 = statics()
    # 1 자리
    pts = [AX] + [K.hole(h) for h in PIN_H]
    names = [K.name_of(*p) for p in pts]
    rows.append(K.row("꼬치 자리가 모두 뒤판 구멍 위(원판 축 K8, 위·아래 안내 꼬치 K13·K3 — 축과 한 세로줄, 축에서 위아래로 50 mm). 굴대와 받침 돋을은 받침 한 몸이라 서로 어긋나지 않음",
                      all(names) and names[0] == AX_H and all(abs(K.hole(h)[0] - AX[0]) < 1e-9 for h in PIN_H),
                      f"{', '.join(str(n) for n in names)} (축은 모델에서 {math.hypot(AX[0] - M_AX[0], AX[1] - M_AX[1]):.1f} mm 위, "
                      f"안내는 모델 높이 {M_GUIDE_Y[0]:g}·{M_GUIDE_Y[1]:g} 대신 {PIN_Y[0]:g}·{PIN_Y[1]:g})"))
    # 2 원본 치수(입체를 잘라 잼)
    p = cam_section()
    rad = np.hypot(p[:, 0], p[:, 1])
    widths = [cam_extent(float(k))[1] - cam_extent(float(k))[0] for k in range(0, 360, 3)]
    vrt = math.hypot(W * math.cos(math.radians(60)), W * math.sin(math.radians(60)))
    ok2 = (abs(rad.max() - (W + RHO)) < 0.02 and max(widths) - min(widths) < 0.02 and abs(np.mean(widths) - (W + 2 * RHO)) < 0.02
           and abs(2 * hg - (W + 2 * RHO + GAP)) < 0.02 and abs(hw - (HWIN + BOW)) < 0.02 and abs(vrt - W) < 1e-9)
    rows.append(K.row(f"원본과 같은 둥근 세모: 축(꼭짓점)에서 가장 먼 곳 = 폭 25 + 둥글림, 어느 방향으로 재도 폭이 같음(3도마다 120방향), 틀 창 위아래 면 사이 = 그 폭 + 틈 {GAP:g} (만든 입체를 잘라 잼)", ok2,
                      f"축에서 가장 먼 곳 {rad.max():.2f}(= {W:g} + {RHO:g}), 폭 {min(widths):.3f}~{max(widths):.3f}(= {W:g} + 둥글림 둘 {2 * RHO:g}), "
                      f"창 위아래 사이 {2 * hg:.2f}(틈 {2 * hg - np.mean(widths):.2f}), 창 가운데 가로줄 반폭 {hw:.2f}(모서리 {HWIN:g} + 볼록 {BOW:g}), 꼭짓점 사이 {vrt:g}"))
    # 2-2 입체 대 해석
    dmax = 0.0
    for k in range(0, 360, 5):
        hi_a, lo_a = analytic_extent(float(k))
        e_ = cam_extent(float(k))
        dmax = max(dmax, abs(hi_a - e_[1]), abs(lo_a - e_[0]), abs(hi_a - (model_lift(k) + RHO)))
    rows.append(K.row("만든 입체에서 잰 태핏의 가장 높은·낮은 점이, 윤곽 여섯 호의 식만으로 따로 계산한 값, 원본 식 + 둥글림과 같음(5도마다 72자세)",
                      dmax < 0.05, f"가장 크게 어긋난 곳 {dmax:.4f} mm"))
    # 3 움직임 = 원본
    rows.append(K.row("세운 무대에서 틀 높이가 원본 식(키트 tappetLift135)과 같음: 태핏을 0.25도마다 한 바퀴 돌려 실제 윤곽의 꼭대기에 틀을 얹어 잼",
                      ms["model_dev"] < 0.02 and abs(g1["stroke"] - W) < 0.02,
                      f"틀 높이 − 원본 높이가 늘 {ms['model_off']:+.2f} mm(어긋남 폭 {ms['model_dev']:.4f}), 오간 거리 {g1['stroke']:.3f} mm(= 폭 {W:g})"))
    exp_dw = 60.0 + 2 * math.degrees(math.acos(1 - TOL / W))
    dw = g1["top"] + g1["bot"] + g2["top"] + g2["bot"]
    rows.append(K.row(f"쉬는 각이 원본과 같음: 맨 위·맨 아래에서 틀이 {TOL:g} mm 안에 서 있는 태핏 각이 각각 60도(+ 잴 때 허용으로 생기는 양쪽 {exp_dw / 2 - 30:.1f}도)",
                      len(g1["top"]) == 1 and len(g1["bot"]) == 1 and all(abs(v - exp_dw) < 1.0 for v in dw),
                      f"반시계 위 {g1['top'][0]:.2f}도·아래 {g1['bot'][0]:.2f}도, 시계 위 {g2['top'][0]:.2f}도·아래 {g2['bot'][0]:.2f}도(기대 {exp_dw:.2f}). "
                      f"그래서 한 바퀴의 3분의 1은 쉬고 3분의 2는 움직여요"))
    rows.append(K.row("거꾸로 돌려도, 이어 돌려도 같음: 시계 방향 오간 거리·자리가 같고 세 바퀴째까지 같은 각에서 틀 자리가 같음",
                      abs(g2["stroke"] - g1["stroke"]) < 0.01 and abs(g2["hi"] - g1["hi"]) < 0.01 and max(g1["drift"], g2["drift"], p1["drift"], p2["drift"]) < 0.01,
                      f"시계 {g2['lo']:+.2f}~{g2['hi']:+.2f}, 반시계 {g1['lo']:+.2f}~{g1['hi']:+.2f}, 바퀴마다 어긋남 가장 큼 {max(g1['drift'], g2['drift'], p1['drift'], p2['drift']):.4f} mm"))
    a_tol = math.degrees(math.acos(1 - TOL / W))
    lost = [v + a_tol for v in ((p1["top"][0] - g1["top"][0]), (p1["bot"][0] - g1["bot"][0]), (p2["top"][0] - g2["top"][0]), (p2["bot"][0] - g2["bot"][0]))]
    exp_lost = math.degrees(math.acos(1 - (GAP + TOL) / W))
    rows.append(K.row(f"무게에 기대지 않음: 틀이 안내에 걸려 스스로 안 내려와도 태핏이 위·아래 가로대를 번갈아 밀어 계속 움직임. 틈 {GAP:g} mm(한쪽 {GAP / 2:g}) 때문에 도는 방향이 바뀌는 곳마다 약 {IDLE_DEG:.0f}도 더 헛돎(무게 없이 밀릴 때만 따라가게 해 앞으로·거꾸로 세 바퀴 잼)",
                      all(abs(v - exp_lost) < 0.5 for v in lost) and abs(p1["stroke"] - (W - GAP)) < 0.02 and abs(exp_lost - IDLE_DEG) < 0.2,
                      f"틀이 서 있는 각이 늘어난 양으로 잰 헛도는 각 {min(lost):.2f}~{max(lost):.2f}도(계산 {IDLE_DEG:.2f}), 쉬는 각 {p1['top'][0]:.2f}도, 오간 거리 {p1['stroke']:.3f} mm(= {W:g} − 틈 {GAP:g})"))
    # 4 부품 겹침
    worst, where, npair = 0.0, "", 0
    sk_axis = st0["축 꼬치"]
    for k in range(0, 24):
        th = 15.0 * k
        f = grav_f(th) + 0.01
        dyn = {"틀": frame_solid(f), "원판": cam_solid(th), "손잡이 꼬치": handle_solid(th)}
        dn = list(dyn)
        for i_, a_ in enumerate(dn):
            others = [(b_, dyn[b_]) for b_ in dn[i_ + 1:] if not (a_ == "원판" and b_ == "손잡이 꼬치")] + [x for x in st0.items() if not (a_ == "원판" and x[0] == "축 꼬치")]
            for b_, m_ in others:
                v = _vol(dyn[a_], m_)
                npair += 1
                if v > worst:
                    worst, where = v, f"{a_}와 {b_}({th:.0f}도)"
    cam_sk = max(_vol(cam_solid(15.0 * k), sk_axis) for k in range(0, 24, 4))
    hd_cam = max(_vol(handle_solid(15.0 * k), cam_solid(15.0 * k)) for k in range(0, 24, 4))
    # 맨 끝 자리(무게로 얹힌 가장 높은·낮은 자리 + 원판 놀음)에서 틀 홈과 안내 꼬치
    ext = max(_vol(frame_solid(fe), s_) for fe in (F_HI, F_LO) for s_ in guide_skewers())
    rows.append(K.row(f"부품끼리 겹침 0: 틀·원판+태핏·손잡이 꼬치와 받침·꼬치·고리·뒤판·바닥판, 쌍마다 따로({npair}쌍, 한 바퀴 24자세, 틀은 무게로 얹힌 자리). "
                      "틀이 원판 놀음까지 더해 가장 높이·낮이 간 자리에서도 긴 구멍·갈래 홈이 안내 꼬치에 안 닿음",
                      worst < 0.01 and cam_sk < 0.01 and hd_cam < 0.01 and ext < 0.01,
                      f"가장 큰 겹침 {worst:.4f} 세제곱 mm {where}, 원판 구멍과 축 꼬치 {cam_sk:.4f}, 손잡이 꼬치와 원판 구멍 {hd_cam:.4f}, 맨 끝 자리 홈과 안내 꼬치 {ext:.4f}".rstrip()))
    # 4-2 고정 부품끼리 겹침
    sn = [k_ for k_ in st0]
    sworst, swhere, snp = 0.0, "", 0
    for i_, a_ in enumerate(sn):
        for b_ in sn[i_ + 1:]:
            if "뒤판" in (a_, b_) and "꼬치" in a_ + b_:
                continue
            if {a_, b_} == {"뒤판", "바닥판"}:        # 뒤판 아래 5 mm 는 바닥판 홈 속에 들어감
                continue
            v = _vol(st0[a_], st0[b_])
            snp += 1
            if v > sworst:
                sworst, swhere = v, f"{a_}와 {b_}"
    rows.append(K.row("고정 부품끼리 겹침 0: 받침·꼬치·고리·뒤판·바닥판 쌍마다 따로(꼬치가 뒤판 구멍에 박히는 곳과 뒤판이 바닥판 홈에 들어가는 곳은 빼고)", sworst < 0.01,
                      f"{snp}쌍 재어 가장 큰 겹침 {sworst:.4f} 세제곱 mm {swhere}".rstrip()))
    # 5 놀음
    PL = 0.3
    PLX = SLOT_R - K.SKEWER_D / 2
    worst_p, where_p, npp, side_min = 0.0, "", 0, 9e9
    sides = frame_ring_plan().intersection(unary_union([box(-99, -HG + 0.01, -HWIN + 0.01, HG - 0.01), box(HWIN - 0.01, -HG + 0.01, 99, HG - 0.01)]))
    for ox, oy in ((SAG, SAG), (-SAG, SAG), (SAG, -SAG), (-SAG, -SAG)):
        for fx in (PLX, -PLX, 0.0):
            for dd in (PL, -PL, 0.0):
                for k in range(0, 24, 2):
                    th = 15.0 * k
                    f = grav_f(th, ox, oy) + 0.01
                    fr = frame_solid(f, fx, dd)
                    for nm_, m_ in [("원판", cam_solid(th, ox, oy)), ("받침", st0["받침"]), ("축 꼬치", sk_axis), ("앞 고리", st0["앞 고리"])] + \
                            [(f"안내 꼬치", s_) for s_ in guide_skewers()] + [(f"안내 고리", r_) for r_ in guide_rings()]:
                        v = _vol(fr, m_)
                        npp += 1
                        if v > worst_p:
                            worst_p, where_p = v, f"틀과 {nm_}"
                    cp = affinity.translate(affinity.rotate(tri_outline(), th, origin=(0, 0)), ox, oy)
                    side_min = min(side_min, cp.distance(affinity.translate(sides, fx, f)))
    rows.append(K.row(f"놀음이 있어도 걸리지 않음: 원판이 굴대 위에서 한쪽 {SAG:g} mm, 틀이 안내 꼬치 둘레에서 옆으로 {PLX:.1f} mm·앞뒤로 {PL:g} mm 어긋난 모든 짝(한 바퀴 12자세)",
                      worst_p < 0.01 and side_min >= 0.5,
                      f"{npp}쌍 재어 겹친 부피 가장 큼 {worst_p:.4f} 세제곱 mm {where_p}, 태핏과 틀 옆벽 사이 가장 가까이 {side_min:.2f} mm"))
    # 5-2 틀이 기울 때: 무엇에 먼저 닿는가(세 축 둘레로 조금씩 기울여 처음 닿는 각을 찾음)
    stops = {"받침 돋을": st0["받침"], "안내 고리": guide_rings()[0] + guide_rings()[1], "안내 꼬치": guide_skewers()[0] + guide_skewers()[1]}
    tilt_rep, tilt_ok = [], True
    for th in (0.0, 90.0, 180.0, 270.0):
        f = grav_f(th) + GAP / 4
        cm_ = cam_solid(th)
        for axn, rot in (("세로줄", (0.0, 1.0, 0.0)), ("가로줄", (1.0, 0.0, 0.0)), ("앞뒤줄", (0.0, 0.0, 1.0))):
            def tilted(a, rot=rot, f=f):
                m = frame_solid(f).translate((-AX[0], -(AX[1] + f), -(F0 + F1) / 2))
                m = m.rotate((rot[0] * a, rot[1] * a, rot[2] * a))
                return m.translate((AX[0], AX[1] + f, (F0 + F1) / 2))
            lo_, hi_ = 0.0, 6.0
            for _ in range(14):
                mid = (lo_ + hi_) / 2
                fr_ = tilted(mid)
                if max(_vol(fr_, m_) for m_ in stops.values()) > 0.01:
                    hi_ = mid
                else:
                    lo_ = mid
            fr_ = tilted(lo_)
            # 그 각에서 손잡이 꼬치·앞 고리·축 꼬치에는 안 닿고, 태핏은 가로대와 앞뒤로 6 mm 넘게 겹쳐 있어야 함
            bad = max(_vol(fr_, handle_solid(th)), _vol(fr_, st0["앞 고리"]), _vol(fr_, sk_axis))
            disc_v = _vol(fr_, cm_ - K.prism(circ(R_DISC + 5, 64), DF, TF + 5).translate((AX[0], AX[1], 0)))
            tilt_ok = tilt_ok and bad < 0.01
            tilt_rep.append((axn, lo_, disc_v))
    worst_ang = {a: max(t[1] for t in tilt_rep if t[0] == a) for a in ("세로줄", "가로줄", "앞뒤줄")}
    disc_touch = max(t[2] for t in tilt_rep)
    rows.append(K.row("틀이 놀음 안에서 기울어도(세로줄·가로줄·앞뒤줄 둘레, 4자세) 받침 돋을·안내 고리·안내 꼬치에 먼저 막히고, 그때 손잡이 꼬치·앞 고리·축 꼬치에 안 닿음",
                      tilt_ok,
                      f"막히는 각 가장 큼: 세로줄 둘레 {worst_ang['세로줄']:.2f}도, 가로줄 둘레 {worst_ang['가로줄']:.2f}도, 앞뒤줄 둘레 {worst_ang['앞뒤줄']:.2f}도. "
                      f"세로줄 둘레로 기울면 틀 옆이 원판 앞면에 면으로 닿을 수 있음(겹친 부피 {disc_touch:.2f}, 틀 뒷면과 원판 앞면 사이 {F0 - DF:.1f} mm) — 태핏 힘은 틀 두께 가운데로 걸려 틀을 기울이지 않아요"))
    # 6 안 잠김(모든 접촉 같은 마찰)
    lk, lk_at = lock_mu()
    sc = {mu: lock_scan(mu)[0] for mu in (0.3, 0.5, 0.77)}
    xs = lock_scan(0.5)[2]
    # 가장 비스듬히 미는 자세(접점이 옆으로 가장 먼 곳)에서만 따로
    th_ob = max((float(k) for k in range(360)), key=lambda t: abs(cam_extent(t)[4]))
    xt_ob = cam_extent(th_ob)[4]
    ob = max(pin_jam_ratio(xt_ob, hg, 1, 1, s_, 0.5, *pin_y_rel(grav_f(th_ob)), SLOT_R) for s_ in (1, -1))
    rows.append(K.row("안 잠김(서랍 끼임 포함): 태핏과 가로대, 안내 꼬치 둘 모든 접촉이 같은 마찰일 때 틀이 잠기기 시작하는 마찰 계수가 0.5 의 1.4배에 1.1배 여유(0.77) 이상. "
                      "틀이 움직이는 한 바퀴 1도마다, 틀이 무게로 얹힌 자리와 틈 절반만큼 위·아래, 가로대를 밀어 올릴 때·내릴 때, 앞으로·거꾸로 돌릴 때의 태핏 마찰 방향, "
                      "틀이 홈 틈만큼 비틀려 두 꼬치에 같은 쪽·반대쪽 벽으로 닿는 네 짝을 모두 힘·돌림힘 균형으로 풂. 접점이 축에서 옆으로 가장 먼 자리(가로대를 비스듬히 미는 자세)도 포함",
                      lk >= 0.77 and all(v < 1.0 for v in sc.values()),
                      f"잠기기 시작하는 마찰 계수 {lk:.2f}" + (f"(태핏 {lk_at[0]:.0f}도, {lk_at[1]}, 접점이 틀 가운데에서 옆으로 {abs(lk_at[2]):.1f} mm)" if lk_at else "") +
                      f". 막는 마찰을 미는 힘으로 나눈 값: 마찰 0.3 이면 {sc[0.3]:.2f}, 0.5 이면 {sc[0.5]:.2f}, 0.77 이면 {sc[0.77]:.2f}(1 이상이면 잠김). "
                      f"가장 나쁜 곳은 쉬는 곳 바로 끝(접점이 축 바로 위·아래)으로, 태핏 마찰이 틀을 옆으로 미는 힘(미는 힘의 마찰 계수 배)을 안내 꼬치가 받으면서 다시 마찰 계수 배의 세로 마찰이 생겨 "
                      f"값이 마찰 계수의 제곱이 되고, 그래서 어떤 안내를 써도 잠기는 계수는 1 을 넘을 수 없어요. 가장 비스듬히 미는 자세(태핏 {th_ob:.0f}도, 접점이 옆으로 {abs(xt_ob):.1f} mm)에서는 마찰 0.5 일 때 {ob:.2f}. "
                      f"두 안내 꼬치 사이 {PIN_Y[0] - PIN_Y[1]:g} mm. 굴대 마찰은 손이 돌리는 힘만 늘리고 틀을 잠그지 않아요. 틀 무게는 셈에 넣지 않았어요(무게에 기대지 않음)"))
    # 7 틀이 가는 범위: 위 긴 구멍 끝이 꼬치에 안 닿고, 꼬치는 늘 아래 갈래 안, 고리가 막대를 덮음, 막대 끝은 뒤판 안·바닥판 위
    fs = [f for _, f in simulate(1, 3, 0.25, "grav")]
    fmax, fmin = max(fs) + SAG, min(fs) - SAG
    y1a, _ = pin_y_rel(fmax)
    y1b, _ = pin_y_rel(fmin)
    _, y2a = pin_y_rel(fmax)
    _, y2b = pin_y_rel(fmin)
    gap_top = min(y1a - SLOT_R - TOP_SLOT[0], TOP_SLOT[1] - (y1b + SLOT_R))
    gap_fork = FORK_TOP - (y2b + SLOT_R)
    over_fork = (y2a - SLOT_R) - BOT_END - SLOT_M          # 틀이 0.3 더 올라가도 갈래가 꼬치 아래 끝을 넘어 내려간 양
    top_in = AX[1] + fmax + TOP_END
    base_gap = AX[1] + fmin + BOT_END - K.BASE_TOP
    cover = 9e9
    for fe in (fmax + SLOT_M, fmin, 0.0):
        fp = affinity.translate(frame_plan(), AX[0], AX[1] + fe)
        for h in PIN_H:
            cover = min(cover, fp.intersection(ring2d(*K.hole(h))).area)
    rows.append(K.row(f"틀이 가는 범위(무게로 얹힌 자리 + 원판 놀음): 위 긴 구멍 끝은 안내 꼬치에서 {SLOT_M:g} mm 넘게 떨어지고, 아래 꼬치는 늘 갈래 홈 안(틀이 {SLOT_M:g} 더 올라가도), "
                      "안내 고리가 늘 막대 앞면을 20 제곱 mm 넘게 덮음, 위 막대 끝은 뒤판 위 끝 안, 아래 막대 끝은 바닥판에서 2 mm 넘게 위",
                      gap_top >= SLOT_M - 1e-3 and gap_fork >= SLOT_M - 1e-3 and over_fork >= FORK_OVER - 1e-3 and cover >= 20.0 and top_in <= K.BOARD_Y[1] and base_gap >= 2.0,
                      f"틀 가운데가 축에서 {fmin:+.1f}~{fmax:+.1f} mm. 긴 구멍 끝과 꼬치 {gap_top:.2f}, 갈래 막힌 끝과 꼬치 {gap_fork:.2f}, 갈래가 꼬치 아래로 넘친 양 {over_fork:.2f} mm, "
                      f"고리가 막대 앞면을 덮는 넓이 가장 작을 때 {cover:.0f} 제곱 mm, 위 막대 끝 가장 높이 {top_in:.1f}(뒤판 위 끝 {K.BOARD_Y[1]:g}), 아래 막대 끝과 바닥판 {base_gap:.1f} mm"))
    # 8 틀이 앞뒤로 안 빠짐
    f0 = grav_f(30.0)
    fr_f, fr_b = frame_solid(f0, 0.0, 1.0), frame_solid(f0, 0.0, -1.0)
    blocked_f = min(_vol(fr_f, r_) for r_ in guide_rings()) > 1.0
    blocked_b = _vol(fr_b, st0["받침"]) > 1.0
    free_ok = all(_vol(frame_solid(f0 + 0.01, 0.0, dd), m_) < 0.01 for dd in (-0.29, 0.29) for m_ in [cam_solid(30.0), st0["받침"]] + guide_rings())
    rows.append(K.row("틀이 앞뒤로 빠지지 않음: 앞으로 1 mm 밀면 두 안내 고리에, 뒤로 1 mm 밀면 받침 돋을에 막힘. 앞뒤로 0.3 mm 안쪽으로는 걸리지 않고 놀 수 있음",
                      blocked_f and blocked_b and free_ok,
                      f"틀 {F0:g}~{F1:g}, 받침 돋을 앞면 {PAD_D1:g}, 원판 앞면 {DF:g}, 안내 고리 {G_RING_D0:g}~{G_RING_D0 + RING_T:g}"))
    # 9 앞뒤 쌓기
    cb = cam_solid(0.0).bounding_box()
    rg = axis_ring().bounding_box()
    rows.append(K.row("앞뒤 쌓기: 뒤에서 앞으로 받침 판, 원판, 태핏과 틀(같은 높이대), 고리. 원판은 받침 판에서 0.3 mm 띄우고, 굴대 끝은 태핏 막음 뒤 0.3 mm, "
                      "앞 고리는 태핏 앞면에서 0.4 mm, 안내 고리는 틀 앞면에서 0.3 mm 띄우고, 꼬치는 고리 앞으로 3.5 mm 넘게 나옴",
                      abs(cb[2] - DB) < 1e-6 and DB - PT >= 0.3 - 1e-9 and abs((TF - LIP_T) - SH_TIP - 0.3) < 1e-9 and F0 > DF and F1 <= TF
                      and abs(rg[2] - cb[5] - RING_GAP) < 1e-6 and AX_FRONT - rg[5] >= 3.5 and GSK_FRONT - (G_RING_D0 + RING_T) >= 3.5,
                      f"받침 판 0~{PT:g}, 원판 {DB:g}~{DF:g}(판 사이 {DB - PT:.1f}), 태핏 {DF:g}~{TF:g}, 틀 {F0:g}~{F1:g}, 굴대 끝 {SH_TIP:g}(막음 뒤 {TF - LIP_T:g}), "
                      f"앞 고리 {rg[2]:g}~{rg[5]:g}(축 꼬치 앞끝 {AX_FRONT:g}, {AX_FRONT - rg[5]:.1f} 나옴), 안내 고리 {G_RING_D0:g}~{G_RING_D0 + RING_T:g}(꼬치 앞끝 {GSK_FRONT:g}, {GSK_FRONT - G_RING_D0 - RING_T:.1f} 나옴)"))
    # 10 기울어도 닿지 않음
    L_b = SH_TIP - DB
    tilt_deg = math.degrees((BORE_D - SH_D) / L_b)
    cl = cam_local()
    worst_t, plate_a = 0.0, 9e9
    bs = base_local()
    fr_t = frame_solid(grav_f(30.0) + GAP / 2)
    for ax_ in (0.0, 45.0, 90.0, 135.0):
        lo_, hi_ = 0.0, tilt_deg
        for _ in range(12):
            mid = (lo_ + hi_) / 2
            tc = _tilt(cl, 0.0, 0.0, DB + L_b / 2, ax_, mid).translate((AX[0], AX[1], 0.0))
            if _vol(tc, bs) > 0.01:
                hi_ = mid
            else:
                lo_ = mid
        plate_a = min(plate_a, lo_)
        for sgn in (1, -1):
            tc = _tilt(cl, 0.0, 0.0, DB + L_b / 2, ax_, sgn * min(tilt_deg, lo_ + 0.05)).translate((AX[0], AX[1], 0.0))
            worst_t = max(worst_t, _vol(tc, fr_t))
    rows.append(K.row(f"기울어도 안 빠지고 틀에 안 닿음: 원판이 굴대 위에서 구멍 틈 {BORE_D - SH_D:g} mm 를 받침 길이 {L_b:.1f} mm 로 나눈 만큼(최대 {tilt_deg:.1f}도) 기울 수 있지만 받침 판에 먼저 닿아 {plate_a:.2f}도에서 멈추고, "
                      "그때(네 방향) 원판이 틀 뒷면에 닿지 않음. 막음 구멍이 고리보다 작아 기울어도 고리에서 안 빠짐",
                      worst_t < 0.01 and LIP_HOLE < K.RING_OD - 2.0,
                      f"받침 판에 닿을 때까지 기울인 원판과 틀의 겹침 {worst_t:.4f} 세제곱 mm, 원판 앞면 {DF:g}과 틀 뒷면 {F0:g} 사이 {F0 - DF:.1f} mm, 막음 구멍 {LIP_HOLE:.1f} < 고리 바깥 {K.RING_OD:g}"))
    # 10-2 휜 안내 꼬치
    worst_b, where_b, nb = 0.0, "", 0
    dirs = (0.0, 90.0, 180.0, 270.0)
    bents = {(h, a_): bent_skewer(h, a_) for h in PIN_H for a_ in dirs}
    dev = (F1 - PAD_D1) ** 2 / (2 * R_BOW)
    poses_b = [grav_f(30.0 * k) for k in range(12)] + [F_HI, F_LO]
    for a1 in dirs:
        for a2 in dirs:
            for f in poses_b:
                fr = frame_solid(f)
                for h, a_ in ((PIN_H[0], a1), (PIN_H[1], a2)):
                    v = _vol(fr, bents[(h, a_)])
                    nb += 1
                    if v > worst_b:
                        worst_b, where_b = v, f"{h} 꼬치를 {a_:.0f}도 쪽으로 휨, 틀 {f:+.1f}"
    rows.append(K.row(f"안내 꼬치가 휘어도 걸리지 않음(입체): {GSK_LEN} mm 꼬치가 가운데에서 1 mm 휜 만큼(굽음 반지름 {R_BOW:.1f} mm) 받침 돋을 앞에서부터 위·아래·왼쪽·오른쪽으로 휜 꼬치를 "
                      "두 안내 자리에 따로따로 꽂아 16짝, 틀 14자리(맨 끝 둘 포함)에서 틀과 겹치는지 잼. 꼬치는 움직이지 않고 홈이 늘 꼬치의 같은 높이를 스쳐 휨이 오가는 동안 바뀌지 않음",
                      worst_b < 0.01, f"{nb}쌍 재어 겹친 부피 가장 큼 {worst_b:.4f} 세제곱 mm {where_b}. 틀 앞면 높이에서 꼬치가 휜 거리 {dev:.2f} mm, 홈 틈 한쪽 {PLX:.2f} mm"))
    # 11 손잡이
    hg_, hf_, hb_ = 9e9, 9e9, 9e9
    tip = HBOT + HANDLE_SK
    others = [st0["뒤판"], st0["바닥판"], st0["앞 고리"], st0["축 꼬치"], st0["받침"]] + guide_rings() + guide_skewers()
    for k in range(0, 36):
        th = 10.0 * k
        hx, hy = handle_pos(th)
        finger = mf.Manifold.cylinder(FINGER_LEN, FINGER_D / 2, FINGER_D / 2, 48).translate((hx, hy, tip - FINGER_LEN))
        free = _sk(hx, hy, TF, tip)
        fr = frame_solid(grav_f(th))
        for o in [fr] + others:
            hg_ = min(hg_, _dist(finger, o, 30.0))
            hf_ = min(hf_, _dist(free, o, 30.0))
        hb_ = min(hb_, hy - K.BASE_TOP)
    rows.append(K.row("손잡이: 축에서 18 mm 이상, 구멍 깊이 8 mm 이상(막힌 끝 2 mm 이상), 꼬치 끝은 뒤판에서 60 mm 이내, 손가락(지름 16 mm 원기둥이 꼬치 끝 15 mm 를 감쌈)이 틀·고리·꼬치·받침·뒤판·바닥판에서 13.2 mm 이상(36자세)",
                      HR >= 18.0 and HANDLE_DEPTH >= 8.0 and HBOT - DB >= 2.0 and tip <= 60.0 and hg_ >= 13.2 and hf_ >= 3.0 and hb_ >= 12.0,
                      f"구멍이 축에서 {HR:g} mm, 깊이 {HANDLE_DEPTH:g}(막힌 끝 {HBOT - DB:.1f}), 꼬치 끝 뒤판에서 {tip:g} mm, 손가락 원기둥은 가장 가까운 부품에서 {hg_:.1f} mm, "
                      f"앞으로 나온 꼬치 전체는 {hf_:.1f} mm 이상 떨어짐, 바닥판 위 {hb_:.0f} mm"))
    # 12 힘이 지나가는 길
    T = HAND_N * HR
    nh = {mc_: force_held(mc_) for mc_ in MU_LIST}
    (nmax, nat) = max(nh.values(), key=lambda v: v[0])
    zc, hd_ = contact_z(), hand_d()
    sl_boss = [q for q in _slices(K.D.man_slice(base_local(), PT + 0.3)) if q.distance(Point(*AX)) < SH_D]
    w_boss = _modulus(sl_boss[0])
    m_hand = HAND_N * (hd_ - PT) + HAND_N * HR            # 손이 손잡이를 옆으로 미는 것 + 원판 쪽(뒤로) 누르는 것을 같은 쪽으로 더함
    m_boss = nmax * (zc - PT) + m_hand
    boss_sig = m_boss / w_boss
    w_sk = math.pi * K.SKEWER_D ** 3 / 32.0
    hsk_sig = HAND_N * (hd_ - TF) / w_sk
    i_sk = math.pi * K.SKEWER_D ** 4 / 64.0
    i_boss = math.pi * (SH_D ** 4 - K.FIT_D ** 4) / 64.0
    share = E_BAMBOO * i_sk / (E_BAMBOO * i_sk + E_PLA * i_boss)
    ax_sig = share * m_boss / w_sk
    plan_f = strip_plan()
    wl = []
    for ln in (LineString([(-200, AX[1]), (200, AX[1])]), LineString([(AX[0], -50), (AX[0], 250)])):
        wl.append(plan_f.intersection(ln).length * PT ** 2 / 6.0)
    plate_sig = m_boss / min(wl)
    dep = TF - HBOT
    m_h = HAND_N * (hd_ - TF)
    hole_p = 6.0 * m_h / (K.FIT_D * dep ** 2) + HAND_N / (K.FIT_D * dep)
    # 틀 가로대(눕혀 뽑아 층을 따라 휨): 힘이 가운데에 걸리고 옆 테가 양 끝을 받침(끝이 고정일 때와 그냥 얹혔을 때 중 큰 쪽)
    yp = frame_plan()
    Lb = 2 * HWIN + SIDE
    cb_sig, cb_at = 0.0, 0.0
    for k in range(0, 61):
        x_ = (HWIN - 0.01) * k / 60.0
        h_ = yp.intersection(LineString([(x_, HG), (x_, HO + 0.5)])).length
        if abs(x_) < ROD_W / 2:
            h_ = yp.intersection(LineString([(x_, HG), (x_, TOP_SLOT[0] - 0.01)])).length
        a_ = Lb / 2 - x_
        m_ = max(nmax * a_ / 2, abs(nmax * a_ / 2 - nmax * Lb / 8))
        sg_ = m_ / ((F1 - F0) * h_ ** 2 / 6.0)
        if sg_ > cb_sig:
            cb_sig, cb_at = sg_, x_
    sb_sig = (nmax / 2) / (SIDE * (F1 - F0))
    # 안내 꼬치가 받는 가로 반력(틀을 잡고 억지로 돌릴 때, 태핏 마찰 0.3·0.5) → 아래 갈래 한쪽 가지, 위 긴 구멍 옆벽 둘
    rmax = 0.0
    for mc_ in MU_LIST:
        for k in range(0, 360, 2):
            th = float(k)
            if abs(slope_mm(th)) < 1e-3:
                continue
            lo_y, hi_y, _, _, xt, xb = cam_extent(th)
            for top, x, y in ((True, xt, hi_y), (False, xb, lo_y)):
                n_ = T / (abs(x) + mc_ * abs(y))
                rmax = max(rmax, pin_reactions_held(n_, mc_, th, top))
    prong_w = ROD_W / 2 - SLOT_R
    prong_arm = FORK_TOP - (PIN_Y[1] - AX[1] - F_HI)      # 갈래가 갈라지는 곳(막힌 끝 둥근 곳의 가운데)에서 꼬치가 가장 멀리 간 곳까지
    prong_sig = rmax * prong_arm / ((F1 - F0) * prong_w ** 2 / 6.0)
    wall_sig = rmax * (TOP_SLOT[1] - TOP_SLOT[0]) / 8.0 / (2 * (F1 - F0) * prong_w ** 2 / 6.0)   # 양끝이 막힌 두 옆벽(가운데 힘, 양끝 고정)
    ok12 = boss_sig < 10.0 / 1.1 and hsk_sig < SK_LIMIT / 1.1 and ax_sig < SK_LIMIT / 1.1 and plate_sig < 10.0 / 1.1 and hole_p < 10.0 / 1.1 \
        and cb_sig < 15.0 / 1.1 and sb_sig < 15.0 / 1.1 and prong_sig < 15.0 / 1.1 and wall_sig < 15.0 / 1.1
    rows.append(K.row(f"손 10 뉴턴(1 킬로그램짜리 물건 무게쯤)으로 틀을 꽉 잡아 둔 채 억지로 돌려도(앞으로·거꾸로, 쉬는 곳 끝의 거의 평평한 비탈까지 한 바퀴 0.5도마다, 위·아래 가로대 어느 쪽이든, 마찰 0.3·0.5) "
                      "힘이 지나가는 길 전체가 버팀: 출력 굴대(세워 뽑아 층을 가로지름)·받침 판(10 미만), 틀 가로대·옆 테·아래 갈래·위 긴 구멍 옆벽(눕혀 뽑아 층을 따라감, 15 미만), 손잡이 꼬치·축 꼬치(대나무 한도 "
                      f"{SK_LIMIT:g} 미만), 모두 한도의 1.1분의 1 아래. 굴대에는 태핏 힘의 굽힘에 손이 손잡이를 옆으로 미는 굽힘과 원판 쪽으로 누르는 굽힘을 모두 같은 쪽으로 더함",
                      ok12,
                      f"태핏이 가로대 하나를 미는 힘 가장 커서 {nmax:.0f} 뉴턴(손 돌림힘 {T:g} 뉴턴밀리미터, 태핏 {nat[0]:.1f}도, {nat[1]} 가로대, 접점이 축에서 옆으로 {nat[2]:.1f}·위아래로 {nat[3]:.1f} mm, 마찰 0.3 일 때). "
                      f"굴대 뿌리 {boss_sig:.1f}(지름 {SH_D:g}, 속 {K.FIT_D:g}, 태핏 힘 {nmax * (zc - PT):.0f} + 손 {m_hand:.0f} 뉴턴밀리미터), 받침 판 {plate_sig:.1f}, "
                      f"틀 가로대 {cb_sig:.1f}(받침 사이 {Lb:g} mm, 가운데에서 {cb_at:.1f} mm 자리), 옆 테 당김 {sb_sig:.1f}, 안내 꼬치 가로 반력 가장 커서 {rmax:.1f} 뉴턴 — 아래 갈래 한 가지 {prong_sig:.1f}(폭 {prong_w:g}, 팔 {prong_arm:.1f}), 위 긴 구멍 옆벽 {wall_sig:.1f}, "
                      f"손잡이 꼬치 {hsk_sig:.1f}(태핏 앞면에서 {hd_ - TF:.1f} mm, 가장 가는 {K.SKEWER_D:g} mm 꼬치로), 축 꼬치 {ax_sig:.1f}(굴대 속에서 함께 휘어 굽힘의 {share * 100:.0f} 퍼센트만 받음), "
                      f"손잡이 구멍 벽 누름 {hole_p:.1f} — 모두 1 제곱밀리미터당 뉴턴"))
    # 13 살 두께
    body_h = unary_union([tri_outline().difference(unary_union([K.fit_hole(0.0, HR), circ(LIP_HOLE / 2, 64)])).difference(circ(BORE_D / 2, 64))])
    disc_pl = circ(R_DISC, 128).difference(disc_windows()).difference(circ(BORE_D / 2, 64))
    walls = {"틀(테·가로대·막대·홈 옆벽·갈래)": K.min_wall(frame_plan()), "틀 두께": F1 - F0, "갈래 한 가지 폭": prong_w, "긴 구멍 끝 벽": TOP_WALL,
             "태핏(구멍 둘레)": K.min_wall(body_h), "굴대 구멍~태핏 가장자리": RHO - BORE_D / 2, "손잡이 구멍~가장자리": K.min_wall(tri_outline().difference(K.fit_hole(0.0, HR))),
             "손잡이 구멍 막힌 끝": HBOT - DB, "원판 두께": DT, "원판(굴대 구멍 둘레)": K.min_wall(disc_pl), "태핏 앞 막음": LIP_T,
             "굴대 벽": (SH_D - K.FIT_D) / 2, "받침 판": PT, "받침(판·돋을, 꼬치 구멍 둘레)": min(K.min_wall(strip_plan()), K.min_wall(pad_plan(0)))}
    rows.append(K.row("살 두께 2 mm 이상(틀·태핏·원판·굴대·받침 판·돋을·꼬치 구멍 둘레·손잡이 구멍 끝)", min(walls.values()) >= 2.0 - 1e-9,
                      ", ".join(f"{k} {v:.1f}" for k, v in walls.items()) + " mm"))
    # 14 STL·출력판·받침
    wt = {p_["file"]: _watertight(p_["make"]()) for p_ in PARTS}
    sizes = {}
    for p_ in PARTS:
        bb = p_["make"]().bounding_box()
        sizes[p_["file"]] = (max(bb[3] - bb[0], bb[4] - bb[1]), bb[2])
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄), 256 mm 출력판 안, 바닥 높이 0", all(wt.values()) and all(v[0] <= K.BED - 6 and abs(v[1]) < 1e-6 for v in sizes.values()),
                      ", ".join(f"{k.replace('135-', '').replace('.stl', '')} {'예' if v else '아니오'}({sizes[k][0]:.0f} mm)" for k, v in wt.items())))
    br = {p_["file"]: bridge_span(p_["make"]) for p_ in PARTS}
    rows.append(K.row("받침 없이 뽑힘: 층마다 아래 층 밖으로 나온 부분(공중에 걸친 다리)의 가장 넓은 폭이 10 mm 이하(입체를 0.4 mm 마다 잘라 잼)",
                      all(v[0] <= 10.0 for v in br.values()),
                      ", ".join(f"{k.replace('135-', '').replace('.stl', '')} {v[0]:.1f} mm(뽑는 높이 {v[1]:.1f})" for k, v in br.items())
                      + " — 태핏 앞 막음 고리와 손잡이 구멍 막힌 끝이 다리예요"))
    # 15 꼬치
    lens_ok = all(s_["len"] % 5 == 0 for s_ in SKEWERS)
    rows.append(K.row("꼬치 길이 5 mm 단위, 뒤판에서 앞으로 내민 길이 60 mm 이내, 꼬치가 고리 앞으로 3.5 mm 넘게 나옴, 자르기 표의 개수가 쓰는 곳 수와 같음",
                      lens_ok and max(AX_FRONT, GSK_FRONT, tip) <= 60.0 and AX_SK >= K.BOARD_T + AX_FRONT and GSK_LEN >= K.BOARD_T + GSK_FRONT
                      and all(len(s_["at"]) in (0, s_["count"]) for s_ in SKEWERS),
                      f"축 꼬치 {AX_SK} mm(앞 {AX_FRONT:g}, 고리 앞면 {AX_RING_D0 + RING_T:g}), 안내 꼬치 {GSK_LEN} mm 둘(앞 {GSK_FRONT:g}, 고리 앞면 {G_RING_D0 + RING_T:g}), 손잡이 {HANDLE_SK} mm(구멍 속 {HANDLE_DEPTH:g}, 앞으로 {HANDLE_FREE:g}, 끝 {tip:g})"))
    # 16 조립 경로
    th_a = 0.0
    f_a = grav_f(th_a) + 0.01
    ca, fa = cam_solid(th_a), frame_solid(f_a)
    sk_ax = axis_skewer()
    gsk = guide_skewers()
    q1 = max(max(_vol(ca.translate((0, 0, dz)), m_) for m_ in [st0["받침"], sk_ax] + gsk) for dz in (30.0, 20.0, 10.0, 5.0, 0.0))
    q2 = max(max(_vol(axis_ring().translate((0, 0, dz)), m_) for m_ in (sk_ax, ca, st0["받침"])) for dz in (30.0, 15.0, 0.0))
    q3 = 0.0
    for dz in (60.0, 45.0, 30.0, 20.0, 15.0, 10.0, 5.0, 2.0, 0.0):
        fz = fa.translate((0, 0, dz))
        for m_ in [ca, st0["받침"], sk_ax, axis_ring()] + gsk:
            q3 = max(q3, _vol(fz, m_))
    q5 = max(_vol(r_.translate((0, 0, dz)), m_) for dz in (30.0, 15.0, 0.0) for r_ in guide_rings() for m_ in gsk + [fa])
    q6 = max(_vol(handle_solid(th_a).translate((0, 0, dz)), m_) for dz in (30.0, 20.0, 10.0, 0.0) for m_ in [ca, fa, axis_ring(), sk_ax] + guide_rings())
    qmax = max(q1, q2, q3, q5, q6)
    rows.append(K.row("조립 순서가 입체 경로로 됨: ① 받침과 안내 꼬치 둘을 뒤판에 ② 축 꼬치 ③ 원판+태핏을 굴대에 앞에서 끼움 ④ 앞 고리 ⑤ 틀을 앞에서 태핏 둘레로 씌우며 긴 구멍·갈래 홈에 안내 꼬치를 넣음 ⑥ 안내 고리 ⑦ 손잡이",
                      qmax < 0.01,
                      f"경로를 따라 겹친 부피 가장 큼 {qmax:.4f} 세제곱 mm (원판 끼우기 {q1:.3f}, 앞 고리 {q2:.3f}, 틀 씌우기 {q3:.3f}, 안내 고리 {q5:.3f}, 손잡이 {q6:.3f})"))
    # 17 글
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"]
    bad = [s_ for s_ in ("→", "↔", "×", "÷", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm³") if any(s_ in t for t in texts)]
    rows.append(K.row("학생 글에 화살표·곱셈·지름 기호·세제곱·퍼센트 같은 기호가 없음", not bad, "없음" if not bad else f"있음: {bad}"))
    return rows


# ═════════════════ 안내 글 ═════════════════
IDLE_DEG = math.degrees(math.acos(1 - GAP / W))   # 틀이 무게로 안 내려올 때 방향을 바꾸며 헛도는 각(계산)
_MS = motion_stats()
_A_TOL = 2 * math.degrees(math.acos(1 - TOL / W))
_DWELL = _MS[("grav", 1)]["top"][0] - _A_TOL       # 실제 입체로 잰 쉬는 각(재는 허용을 뺌): 틀이 태핏에 얹혀 있을 때
_STROKE = _MS[("grav", 1)]["stroke"]
_DWELL_P = _MS[("push", 1)]["top"][0] - _A_TOL / 2  # 틀이 무게로 안 내려오고 태핏에 밀릴 때만 움직일 때(다시 밀기 시작하는 쪽은 비탈이 서 있어 재는 허용이 거의 안 생김)
_STROKE_P = _MS[("push", 1)]["stroke"]

_ST = [
    f"꼬치를 표대로 잘라요. {AX_SK} mm 3개, {HANDLE_SK} mm 1개예요. 자른 끝은 사포로 매끈하게 다듬어요. 무대는 세워 놓아요.",
    f"받침(판 위에 굴대, 곧 원판이 끼워져 도는 기둥이 선 부품)을 뒤판에 맞대요. 받침의 위·아래 돋을(도톰하게 솟은 곳)에 구멍이 있어요. "
    f"{GSK_LEN} mm 꼬치 둘을 그 구멍과 뒤판 {PIN_H[0]}·{PIN_H[1]} 구멍에 함께 꼭 끼워 붙여요. 이 둘이 안내 꼬치예요.",
    f"남은 {AX_SK} mm 꼬치를 굴대 속에 넣어 뒤판 {AX_H} 구멍까지 꼭 끼워요. 뒤판 앞면에서 앞으로 {AX_FRONT:g} mm 나오고, 뒤판 뒤로 2 mm 남아요.",
    "원판(뒤쪽 둥근 판에 삼각 태핏이 붙은 부품)을 앞에서 굴대에 끼워 끝까지 밀어요. 태핏은 둥근 세모 모양으로 튀어나온 부분이에요. 원판은 받침 판에서 살짝 떠서 가볍게 돌아야 해요.",
    f"가운데 꼬치({AX_H}) 앞끝에 얇은 고리 1개를 끼워 원판이 빠지지 않게 해요. 고리는 태핏 앞면에서 종이 서너 장 두께({RING_GAP:g} mm) 띄워요.",
    f"원판을 돌려, 굴대 구멍이 있는 뾰족한 모서리가 아래로 오고 둥근 큰 쪽이 위로 오게 해요. 네모 틀의 창이 태핏을 감싸게 틀을 앞에서 씌워요. "
    f"위 막대의 긴 구멍에는 위 안내 꼬치({PIN_H[0]})를, 아래 막대의 갈래 홈(끝이 두 가닥으로 갈라진 홈)에는 아래 안내 꼬치({PIN_H[1]})를 넣어요.",
    f"안내 꼬치 두 개({PIN_H[0]}·{PIN_H[1]})의 앞끝에 얇은 고리를 하나씩 끼워 틀이 앞으로 빠지지 않게 해요. 고리는 틀 앞면에서 종이 두세 장 두께(0.3 mm) 띄워요.",
    f"{HANDLE_SK} mm 꼬치를 태핏 앞면의 작은 구멍에 바닥에 닿을 때까지 꽂아요({HANDLE_DEPTH:g} mm 가 들어가요). 이것이 손잡이예요. 틀 앞면보다 앞으로 나와서 손가락으로 잡기 좋아요.",
    "손잡이를 잡고 천천히 돌려요. 틀이 올라가고, 쉬고, 내려가고, 쉬어요. 반대 방향으로도 돌려 봐요.",
]

GUIDE = dict(
    principle="삼각 편심은 세 변이 모두 바깥으로 볼록한 둥근 세모 모양의 밀대예요(뢸로 삼각형이라고 해요). 편심은 축이 한가운데가 아닌 곳에 있다는 뜻이에요. "
              "이 변형은 둥근 세모를 뒤쪽의 둥근 원판 앞면에 붙였어요. 이 세모를 태핏(밀어 주는 작은 덩어리)이라고 불러요. 원판이 돌면 태핏도 함께 돌아요. 축은 세모의 한 꼭짓점 자리이고 앞으로 튀어나오지 않아요. "
              "태핏은 네모 틀의 창(틀 가운데에 뚫린 네모 구멍) 안에서 돌아요. 이 모양은 어느 쪽으로 재도 폭이 같아요(뢸로 삼각형의 성질이에요). 그래서 창의 위·아래 곧은 면 사이에 꼭 맞은 채로 돌아요. "
              "태핏이 위 면을 밀어 올리고 아래 면을 밀어 내려요. 그래서 틀과 위·아래 막대가 틀 무게에 기대지 않고 위아래로 오가요. 막대는 증기가 드나드는 문(밸브)을 여닫는 막대예요. "
              "축을 중심으로 하는 둥근 면이 곧은 면에 닿는 동안은 틀이 움직이지 않아요. 그래서 한 바퀴에 맨 위에서 60도, 맨 아래에서 60도씩 쉬어요. 이렇게 쉬었다 움직이는 것을 간헐 운동이라고 해요. "
              "옛날 파리 조폐국(돈을 만드는 곳)의 증기 기관은 밸브가 한 번 움직일 때마다 잠깐 쉬었다가 재빨리 다음 끝으로 가도록 이런 장치를 썼어요. "
              f"이 부품의 입체를 컴퓨터에서 돌려 가며 재 보았어요. 틀이 태핏에 얹혀 내려오면, 맨 위와 맨 아래에서 {_DWELL:.0f}도씩 쉬고 {_STROKE:.0f} mm 를 오가요. "
              f"틀이 안내 꼬치에 걸려 스스로 안 내려와도 태핏이 밀어서 움직여요. 그때는 {_DWELL_P:.0f}도씩 쉬고 {_STROKE_P:.1f} mm 를 오가요(틈 때문에 오가는 거리가 조금 줄어요).",
    steps=_ST,
    ask=["손잡이를 한 바퀴 돌리는 동안 틀은 몇 번 쉬나요? 쉬는 동안 태핏의 어느 부분이 위 면과 아래 면에 닿아 있나요?",
         "책 그림에서 태핏 가운데에 네모 머리 볼트가 있는 그림을 본 적 있나요? 그 볼트 자리를 축이라고 생각하고 돌리면 틀이 어떻게 움직일지 생각해 봐요."],
    simplify=[
        f"모델(책의 기계를 본뜬 3D 설계)과 같은 것이 많아요. 둥근 세모 폭 {W:g} mm(틀이 오가는 거리와 같아요)가 같아요. 원판 중심이 세모의 꼭짓점이고 축인 것도 같아요. "
        "태핏이 뒤 원판에 달려 축이 앞으로 안 나오는 것, 한 바퀴에 60도씩 두 번 쉬는 것, 위·아래 막대 하나씩, 틀과 태핏이 앞뒤로 같은 높이대인 것도 모델과 같아요.",
        f"모서리를 둥글게 깎은 반지름은 모델 {RHO_M:g} mm 를 {RHO:g} mm 로 키웠어요. 지름 {SH_D:g} mm 굴대가 들어가는 구멍 둘레 벽을 2 mm 넘게 하려는 거예요. "
        f"둥근 세모의 둘레를 바깥으로 고르게 {RHO - RHO_M:g} mm 씩 부풀린 꼴이라, 어느 쪽으로 재도 폭이 같은 것, 오가는 거리, 쉬는 각은 그대로예요(만든 입체를 컴퓨터에서 잘라 재 보았어요). "
        "그 대신 태핏과 틀이 모델보다 커졌고 세모가 더 둥글어 보여요.",
        "원판과 태핏은 모델에서 볼트로 붙이지만, 여기서는 한 몸으로 뽑아요. 태핏 가운데의 네모 머리 볼트는 축이 아니고 태핏을 원판에 조이는 부품이라서 만들지 않았어요. "
        "축은 받침과 한 몸인 출력 굴대(기둥)예요. 굴대 속에 5 mm 꼬치가 들어가 앞 고리를 받쳐요.",
        f"태핏과 틀 창 사이 틈(위쪽과 아래쪽을 합친 것)은 모델 {GAP_M:g} mm 를 {GAP:g} mm(한쪽 {GAP / 2:g} mm)로 키웠어요. 출력이 조금 틀려도 돌아가게 하려는 거예요. "
        f"그래서 틀이 스스로 안 내려올 때 도는 방향이 바뀌는 곳에서는, 태핏이 약 {IDLE_DEG:.0f}도 제자리에서 헛돈 뒤에 반대쪽 면을 밀어요. 그때는 쉬는 각이 60도보다 그만큼 길어지고, 오가는 거리가 틈만큼 줄어요.",
        f"틀 가로대는 모델 5 mm 를 {BAR:g} mm, 틀 두께는 6 mm 를 {F1 - F0:g} mm 로 굵게 했어요. 손으로 억지로 돌려도 휘지 않게 하려는 거예요. "
        f"막대는 지름 5 mm 둥근 막대 대신 폭 {ROD_W:g} mm 납작 막대예요. 창의 가로 반폭(가운데에서 한쪽 끝까지)은 모델 {HWIN_M:g} mm 를 {HWIN:g} mm 로 넓혔어요.",
        f"모델의 안내는 높이 133 mm·42 mm 의 작은 받침이에요. 여기서는 축과 한 세로줄에 있는 뒤판 {PIN_H[0]}·{PIN_H[1]} 구멍(높이 140 mm·40 mm)에 꼬치를 세웠어요. "
        "위 막대의 긴 구멍과 아래 막대의 갈래 홈이 그 꼬치를 타고 미끄러져요. "
        "두 꼬치가 100 mm 떨어져 있어서 태핏이 가로대를 비스듬히 밀어도 틀이 기울어 끼지 않아요. 이 꼬치 둘이 받침도 뒤판에 붙이고, 앞 고리가 틀이 앞으로 빠지지 않게 잡아요. "
        f"아래 막대 끝을 막으면 바닥판에 너무 가까워져서 끝이 열린 갈래로 했어요. 축 {AX_H} 는 모델보다 2.5 mm 위(모델 87.5 mm, 여기 90 mm)예요.",
        f"손잡이는 모델에 없어요. 태핏 앞면에 꼬치를 꽂는 구멍을 축에서 {HR:g} mm 떨어진 곳(세모의 대칭선 위)에 냈어요. "
        "원판은 얇은 판(2.5 mm)이라 창을 뚫지 않았어요. 창이 있으면 돌 때 창 가장자리와 틀 가로대 사이에 손끝이 끼일 수 있어서예요.",
    ],
    note="받침은 뒤판에 닿는 면을 바닥에 놓고 굴대가 위로 서게, 원판은 원판 뒷면을 바닥에 놓고, 틀은 납작하게 눕혀서 뽑아요. 모두 서포트 없이 뽑혀요. "
         "굴대는 세워서 뽑아요. 3D 프린터는 층을 쌓아 만들어서, 굴대에 걸리는 힘이 층과 층 사이로 지나가면 약해요. 그래서 벽을 두껍게 해요. "
         "채움(속을 채우는 비율) 30퍼센트 이상, 벽 4겹(바깥 테두리를 네 번 찍는 두께)으로 해요. "
         f"태핏과 틀 창 사이 틈은 위아래 합해 {GAP:g} mm 예요. 그래도 태핏이 어느 자리에서 꽉 끼면 태핏 가장자리를 사포로 살짝 다듬어요. "
         "틀이 뻑뻑하게 오르내리면 긴 구멍과 갈래 홈 속을 사포로 매끄럽게 해요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 그림 ═════════════════
C_CAM = ("#cfe5ff", "#1d4ed8")
C_BASE = ("#d3f0da", "#15803d")
C_SK = ("#d9b47a", "#6b4f2a")
C_RING = ("#dbe3ec", "#64748b")


def cam2d(theta, disc=True):
    g = tri_outline()
    if disc:
        g = unary_union([circ(R_DISC, 128).difference(disc_windows()), g])
    return affinity.translate(affinity.rotate(g, theta, origin=(0, 0)), *AX)


def tap2d(theta):
    return affinity.translate(affinity.rotate(tri_outline(), theta, origin=(0, 0)), *AX)


def frame2d(f):
    return affinity.translate(frame_plan(), AX[0], AX[1] + f)


def base2d():
    return unary_union([strip_plan(), pad_plan(0), pad_plan(1)]).difference(pin_holes_plan())


def ring2d(x, y):
    return circ(K.RING_OD / 2, 48, x, y).difference(circ(K.RING_D / 2, 32, x, y))


def side_sec(m):
    """x = 0(가운데 세로줄)에서 자른 모습: 가로 = 앞뒤 d(오른쪽이 앞), 세로 = y"""
    return K.D.man_slice(m.rotate((0.0, 90.0, 0.0)), 0.0)


def draw():
    out = []
    f = K.Fig(1000, 1060)
    sc = 3.1
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 가운데를 세로로 자른 모습(오른쪽)", "h", "start", px=True)
    oy = 60 + 178.0 * sc
    f.at(410, oy, sc)
    f.board(cols=("D", "R"), rows=(1, 15))
    ff = grav_f(TH_FIG)
    for fe in (grav_f(0.0), grav_f(180.0)):
        f.path(affinity.translate(bowed(HWIN + SIDE, HO, BOW), AX[0], AX[1] + fe), "none", "#d97706", 1.0, 1.0, "5 3")
    f.path(base2d(), C_BASE[0], C_BASE[1], 1.2, 0.8)
    f.path(cam2d(TH_FIG), C_CAM[0], C_CAM[1], 1.0, 0.8)
    f.path(tap2d(TH_FIG), "#9cc4f5", C_CAM[1], 1.0, 1.0)
    f.path(circ(SH_D / 2, 64, *AX), "#ffffff", C_CAM[1], 0.8, 0.9)
    f.printed(frame2d(ff), 0.93)
    f.path(circ(HR, 128, *AX), "none", "#94a3b8", 0.8, 1.0, "2 3")
    hx, hy = handle_pos(TH_FIG)
    f.path(circ(K.SKEWER_D / 2 + 0.3, 32, hx, hy), C_SK[0], C_SK[1], 1.2)
    f.path(ring2d(*AX), C_RING[0], C_RING[1], 1.0)
    for h in PIN_H:
        f.path(ring2d(*K.hole(h)), C_RING[0], C_RING[1], 1.0)
    f.skewer_end(*AX, name=AX_H, dy=-11.0)
    for h in PIN_H:
        p = K.hole(h)
        f.skewer_end(p[0], p[1], name=h, dy=(-9.0 if p[1] > AX[1] else 9.0))
    f.arc_arrow(AX[0], AX[1], 12.0, -60, 200)
    f.label(-R_DISC + 2, AX[1] - 14.0, -98, 40, "뒤 원판", "end")
    f.label(tap2d(TH_FIG).centroid.x - 6, tap2d(TH_FIG).centroid.y + 4, -98, 110, "삼각 태핏", "end")
    f.label(hx, hy, -98, 128, "손잡이 꼬치", "end")
    f.label(-HWIN - SIDE / 2 - 1, AX[1] + ff + 22.0, -98, 78, "네모 틀", "end")
    f.label(-ROD_W / 2, PIN_Y[0] + 4.0, -98, 150, "위 긴 구멍", "end")
    f.label(-ROD_W / 2 + 1, PIN_Y[1] - 4.0, -98, 22, "아래 갈래 홈", "end")
    f.label(ROD_W / 2, PIN_Y[0] + 8.0, 70, 165, "안내 꼬치와 고리", "start")
    f.label(STRIP_HW, PIN_Y[1] + PAD_HH - 3, 70, 22, "받침 돋을", "start")
    ytop = AX[1] + grav_f(0.0) + HO
    ybot = AX[1] + grav_f(180.0) + HO
    f.line(90, ybot, 90, ytop, "dim", True, True)
    f.text(92, (ytop + ybot) / 2 + 2, f"{W:g} mm", "s", "start")
    f.text(92, (ytop + ybot) / 2 - 3, "오가요", "s", "start")
    # 옆 자름면
    s2 = 3.1
    f.at(790, oy, s2)
    d0 = -K.BOARD_T
    f.text(735, 60, "가운데 세로줄에서 자른 모습", "t", "start", px=True)
    f.text(735, 78, "(왼쪽이 뒤판, 오른쪽이 앞)", "s", "start", px=True)
    f.path(box(d0, 15.0, 0.0, 172.0), "#e8d3b0", "#9a7b4f", 1.0)
    th0 = 0.0
    f0 = grav_f(th0)
    for g_ in _slices(side_sec(base_local())):
        f.path(g_, C_BASE[0], C_BASE[1], 1.0, 0.95)
    for g_ in _slices(side_sec(cam_solid(th0))):
        f.path(g_, C_CAM[0], C_CAM[1], 1.0, 0.95)
    for g_ in _slices(side_sec(frame_solid(f0))):
        f.printed(g_, 0.95)
    f.path(side_sec(handle_solid(th0)), C_SK[0], C_SK[1], 1.0)
    f.path(box(-SK_BACK, AX[1] - K.SKEWER_D / 2, AX_FRONT, AX[1] + K.SKEWER_D / 2), C_SK[0], C_SK[1], 1.0)
    f.path(side_sec(axis_ring()), C_RING[0], C_RING[1], 1.0)
    for h in PIN_H:
        hy_ = K.hole(h)[1]
        f.path(box(-SK_BACK, hy_ - K.SKEWER_D / 2, GSK_FRONT, hy_ + K.SKEWER_D / 2), C_SK[0], C_SK[1], 1.0)
    for r_ in guide_rings():
        f.path(side_sec(r_), C_RING[0], C_RING[1], 1.0)
    f.label(-3.0, 20.0, 15, 12, "뒤판", "start", "s")
    f.label(PT / 2, 32.0, 22, 23, "받침 판", "start", "s")
    f.label(DB + DT / 2, AX[1] - 33.0, 24, 48, "원판", "start", "s")
    f.label(SH_TIP - 1, AX[1] + 3.0, 34, 100, "굴대", "start", "s")
    f.label(TF - 1, AX[1] + HR + 8, 30, 140, "태핏(손잡이 구멍)", "start", "s")
    f.label((F0 + F1) / 2, AX[1] + f0 + HG + 4, 30, 125, "틀 위 가로대", "start", "s")
    f.label(GSK_FRONT - 1, PIN_Y[0], 34, 160, "안내 꼬치·고리", "start", "s")
    f.label(PAD_D1 - 1, PIN_Y[1] + 6, 34, 40, "받침 돋을", "start", "s")
    f.label(HBOT + HANDLE_SK - 5, AX[1] + HR, 36, 118, "손잡이 꼬치", "start", "s")
    f.label((F0 + F1) / 2, AX[1] + f0 - HG - 4, 30, 62, "틀 아래 가로대", "start", "s")
    y_note = oy + 20
    K.notes(f, y_note, [
        "주황 빗금 = 네모 틀(위·아래 막대 포함), 파랑 = 원판과 삼각 태핏(진한 파랑이 태핏), 초록 = 받침, 회색 동그라미 = 멈춤 고리, 갈색 = 꼬치.",
        f"갈색 동그라미 = 꼬치 끝(파란 글자 = 꽂는 구멍): 원판 축 {AX_H}({AX_SK} mm), 안내 꼬치 {PIN_H[0]}·{PIN_H[1]}({GSK_LEN} mm 둘), 손잡이 꼬치({HANDLE_SK} mm, 태핏 앞면의 구멍).",
        f"점선 주황 = 틀이 맨 위·맨 아래에 간 자리. 점선 동그라미 = 손잡이가 도는 길(축에서 {HR:g} mm). 그림은 태핏이 55도 돌아 틀이 내려가는 중이에요.",
        "한 바퀴: 맨 위에서 60도 쉬고, 120도 동안 내려가고, 맨 아래에서 60도 쉬고, 120도 동안 올라가요. 태핏이 위·아래 가로대를 번갈아 밀어요.",
    ], x=20)
    f.h = y_note + 4 * 18 + 20
    out.append(f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림"))
    out.append(draw_parts())
    out.append(draw_steps())
    return out


def _wrap(t, n):
    out, cur = [], ""
    for w_ in t.split(" "):
        if cur and len(cur) + 1 + len(w_) > n:
            out.append(cur)
            cur = w_
        else:
            cur = (cur + " " + w_).strip()
    return out + ([cur] if cur else [])


def draw_parts():
    f = K.Fig(940, 1060)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(모두 {sum(p['count'] for p in PARTS)}개)와 꼬치 자르기 표", "h", "start", px=True)
    # ① 받침(조립 좌표 그대로, 원점을 축으로 옮겨 그림)
    s1 = 2.4
    b0, t1 = PIN_Y[1] - PAD_HH, PIN_Y[0] + PAD_HH
    f.text(20, 58, "① 받침 1개 (뒤판에 닿는 면이 바닥, 굴대가 위로 서요)", "t", "start", px=True)
    f.at(200, 90 + s1 * (t1 - AX[1]), s1)
    mv = lambda g: affinity.translate(g, -AX[0], -AX[1])
    f.path(mv(strip_plan()), C_BASE[0], C_BASE[1], 1.2)
    for i in range(2):
        f.path(mv(pad_plan(i)), "#a7e3b6", C_BASE[1], 1.0)
    f.path(circ(SH_D / 2, 64), "#a7e3b6", C_BASE[1], 1.0)
    f.path(circ(K.FIT_D / 2, 48), "#ffffff", C_BASE[1], 1.0)
    f.dimension(-STRIP_HW, t1 - AX[1] + 4, STRIP_HW, t1 - AX[1] + 4, f"{2 * STRIP_HW:g}", (0, -5))
    f.line(-ARM_HW - 6, b0 - AX[1], -ARM_HW - 6, t1 - AX[1], "dim", True, True)
    f.text(-ARM_HW - 8, 20.0, f"{t1 - b0:g}", "s", "end")
    f.label(SH_D / 2 * 0.7, SH_D / 2 * 0.7, 36, 14.0, f"굴대 지름 {SH_D:g}, 속 구멍 {K.FIT_D:g}", "start", "s")
    f.label(ARM_HW, -ARM_HH * 0.5, 36, -8.0, f"팔 폭 {2 * ARM_HW:g}", "start", "s")
    f.label(PAD_HW, PIN_Y[0] - AX[1] + 4, 36, PIN_Y[0] - AX[1] + 8, f"돋을(높이 {PAD_D1:g}, 꼬치 구멍)", "start", "s")
    f.label(PAD_HW, PIN_Y[1] - AX[1] - 4, 36, PIN_Y[1] - AX[1] - 8, "돋을(꼬치 구멍)", "start", "s")
    f.text(200, 90 + s1 * (t1 - b0) + 34, f"판 두께 {PT:g}, 굴대 높이 {SH_TIP:g}, 돋을 높이 {PAD_D1:g}", "s", px=True)
    # ② 원판 + 태핏
    s2 = 3.0
    f.text(450, 58, "② 원판 + 삼각 태핏 1개 (원판 뒷면이 바닥)", "t", "start", px=True)
    f.at(680, 110 + s2 * R_DISC, s2)
    f.path(circ(R_DISC, 128), C_CAM[0], C_CAM[1], 1.2)
    f.path(tri_outline(), "#9cc4f5", C_CAM[1], 1.2)
    f.path(circ(BORE_D / 2, 64), "#ffffff", C_CAM[1], 1.0)
    f.path(circ(K.FIT_D / 2, 48, 0.0, HR), "#ffffff", C_CAM[1], 1.0)
    f.dimension(-R_DISC, -R_DISC - 4, R_DISC, -R_DISC - 4, f"원판 지름 {2 * R_DISC:g}", (0, -5))
    f.line(R_DISC + 4, -RHO, R_DISC + 4, W + RHO, "dim", True, True)
    f.text(R_DISC + 5.5, W / 2 - 2, f"세모 폭 {W + 2 * RHO:g}", "s", "start")
    f.label(0.0, -BORE_D / 2, 24, -R_DISC + 8, f"굴대 구멍 {BORE_D:g}(꼭짓점)", "start", "s")
    f.label(0.0, HR + K.FIT_D / 2, 26, HR + 14, f"손잡이 구멍(축에서 {HR:g})", "start", "s")
    f.label(-W / 2, W * 0.4, -R_DISC + 2, W + 6, "삼각 태핏", "end", "s")
    f.text(680, 110 + 2 * s2 * R_DISC + 24, f"높이 {TF - DB:g} = 원판 {DT:g} + 태핏 {TT:g}. 태핏 앞 {LIP_T:g} mm 는 막음(구멍 {LIP_HOLE:.1f})", "s", px=True)
    # ③ 틀
    s3 = 2.3
    y3 = 470
    f.text(450, y3, "③ 네모 틀 1개 (납작하게 눕혀 뽑아요)", "t", "start", px=True)
    f.at(660, y3 + 30 + s3 * TOP_END, s3)
    f.printed(frame_plan(), 0.95)
    f.dimension(-HWIN, 0.0, HWIN, 0.0, f"창 폭 {2 * HWIN:g}", (0, -5))
    f.line(HWIN + SIDE + BOW + 6, -HG, HWIN + SIDE + BOW + 6, HG, "dim", True, True)
    f.text(HWIN + SIDE + BOW + 8, -1.0, f"{2 * HG:.1f}", "s", "start")
    f.line(-HWIN - SIDE - BOW - 6, BOT_END, -HWIN - SIDE - BOW - 6, TOP_END, "dim", True, True)
    f.text(-HWIN - SIDE - BOW - 8, -1.0, f"전체 {TOP_END - BOT_END:.1f}", "s", "end")
    f.label(ROD_W / 2, (TOP_SLOT[0] + TOP_SLOT[1]) / 2, 26, (TOP_SLOT[0] + TOP_SLOT[1]) / 2, f"긴 구멍 {TOP_SLOT[1] - TOP_SLOT[0] + 2 * SLOT_R:.1f}", "start", "s")
    f.label(ROD_W / 2, BOT_END + 8, 26, BOT_END + 8, f"갈래 홈(폭 {2 * SLOT_R:.1f})", "start", "s")
    f.label(ROD_W / 2, HO + 2, 26, HO + 8, f"막대 폭 {ROD_W:g}", "start", "s")
    f.label(0.0, HG + BAR / 2, -30, HG + BAR + 10, f"가로대 높이 {BAR:g}", "end", "s")
    f.text(660, y3 + 30 + s3 * (TOP_END - BOT_END) + 26, f"두께 {F1 - F0:g} mm. 창은 앞뒤로 뚫려 있어요", "s", px=True)
    # 꼬치 표
    x0, y0 = 30, 700
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    yy = y0 + 30
    for sk in SKEWERS:
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개" + (f": {', '.join(sk['at'])} 구멍" if sk["at"] else ": 태핏 앞면의 작은 구멍"), "t", "start", px=True)
        lines = _wrap(sk["use"], 40)
        for j, ln in enumerate(lines):
            f.text(x0 + 8, yy + 17 + 15 * j, ln, "s", "start", px=True)
        yy += 30 + 15 * len(lines)
    y5 = max(yy + 10, y3 + 30 + s3 * (TOP_END - BOT_END) + 60)
    f.text(x0, y5, f"멈춤 고리(공용) 얇은 것 2 mm: {RINGS[2]}개(축 앞 1, 안내 꼬치 끝 2). 두꺼운 것 4 mm: {RINGS[4]}개. 더 살 것: 없음.", "t", "start", px=True)
    f.text(x0, y5 + 22, f"모두 256 mm 출력판 안에 들어가요(가장 긴 틀 {TOP_END - BOT_END:.0f} mm).", "s", "start", px=True)
    f.h = y5 + 50
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    ff = grav_f(TH_FIG)
    fr = frame2d(ff)
    disc = cam2d(TH_FIG)
    tap = tap2d(TH_FIG)
    ring_g = ring2d(*AX)
    hx, hy = handle_pos(TH_FIG)
    hd = circ(K.SKEWER_D / 2 + 0.6, 32, hx, hy)
    b2 = base2d()
    gsk = list(PIN_H)
    rgs = [ring2d(*K.hole(h)) for h in gsk]
    st_title = "꼬치 옆모습(왼쪽이 뒤판, 오른쪽이 앞)"
    base_stack = [("뒤판", K.BOARD_T, "board")]
    steps = [
        dict(cap=f"꼬치를 표대로 잘라요({AX_SK} mm 3개, {HANDLE_SK} mm 1개). 무대를 세워 놓아요.", text=[(0.0, 100.0, "뒤판이 앞을 봐요")]),
        dict(cap=f"받침을 뒤판에 맞대고 {GSK_LEN} mm 안내 꼬치 둘을 {', '.join(gsk)} 에 꼭 끼워요.", new=[b2], sk=gsk,
             stack=base_stack + [("돋을", PAD_D1, "new"), ("꼬치 앞으로", GSK_FRONT - PAD_D1, "gap")], stack_title=st_title),
        dict(cap=f"{AX_SK} mm 꼬치를 굴대 속으로 {AX_H} 구멍까지 꽂아요.", old=[b2], sk=[AX_H], sk_old=gsk,
             stack=base_stack + [("받침 판", PT, "old"), ("꼬치 앞으로", AX_FRONT - PT, "gap")], stack_title=st_title),
        dict(cap="원판을 앞에서 굴대에 끼워 끝까지 밀어요.", new=[disc], old=[b2], sk_old=[AX_H] + gsk,
             text=[(-26, AX[1] - 40, "원판"), (tap.centroid.x - 6, tap.centroid.y, "태핏")],
             stack=base_stack + [("받침 판", PT, "old"), ("", DB - PT, "gap"), ("원판", TF - DB, "new")], stack_title=st_title),
        dict(cap="가운데 꼬치 앞끝에 얇은 고리 1개를 끼워 원판이 빠지지 않게 해요.", new=[ring_g], old=[b2, disc], sk_old=[AX_H] + gsk,
             stack=base_stack + [("원판", TF, "old"), ("", RING_GAP, "gap"), ("고리2", RING_T, "ring")], stack_title=st_title),
        dict(cap="틀을 앞에서 태핏에 씌우며 긴 구멍·갈래 홈에 안내 꼬치를 넣어요.", new=[fr], old=[b2, disc, ring_g], sk_old=[AX_H] + gsk,
             text=[(-30, AX[1] + ff + HG + 4, "틀")],
             stack=base_stack + [("돋을", PAD_D1, "old"), ("", F0 - PAD_D1, "gap"), ("틀", F1 - F0, "new")], stack_title=st_title),
        dict(cap="안내 꼬치 앞끝마다 얇은 고리를 끼워 틀이 앞으로 빠지지 않게 해요.", new=rgs, old=[b2, disc, fr, ring_g], sk_old=[AX_H] + gsk,
             stack=base_stack + [("틀", F1, "old"), ("", G_RING_D0 - F1, "gap"), ("고리2", RING_T, "ring")], stack_title=st_title),
        dict(cap=f"{HANDLE_SK} mm 꼬치를 태핏 앞면의 작은 구멍에 바닥까지 꽂아요. 손잡이예요.", new=[hd],
             old=[b2, disc, fr, ring_g] + rgs, sk_old=[AX_H] + gsk),
        dict(cap="손잡이를 돌려요. 틀이 오르내리다 맨 위·맨 아래에서 쉬어요. 반대로도 돌려 봐요.",
             old=[b2, disc, fr, ring_g, hd] + rgs, sk_old=[AX_H] + gsk,
             spin=[(AX[0], AX[1], 42.0, 120, 200)], arrows=[(50, AX[1] - 12, 50, AX[1] + 12), (58, AX[1] + 12, 58, AX[1] - 12)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("D", "R"), rows=(1, 15), turn=0, per_row=3, pw=300,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


# ═════════════════ 입체 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    th3 = 0.0
    ff = grav_f(th3)
    sk = lambda h: dict(kind="skewer", len=GSK_LEN, at=h, solid=_sk(*K.hole(h), -SK_BACK, GSK_FRONT))
    rg = lambda h: dict(kind="ring", t=2, solid=_ring(*K.hole(h), G_RING_D0))
    S = GUIDE["steps"]
    return dict(
        turn=0,
        view=dict(az=-32, el=16, zoom=1.15),
        steps=[
            dict(text=S[0], add=[]),
            dict(text=S[1], add=[dict(kind="print", file="135-base.stl", solid=base_local())] + [sk(h) for h in PIN_H]),
            dict(text=S[2], add=[dict(kind="skewer", len=AX_SK, at=AX_H, solid=axis_skewer())]),
            dict(text=S[3], add=[dict(kind="print", file="135-disc.stl", solid=cam_solid(th3))]),
            dict(text=S[4], add=[dict(kind="ring", t=2, solid=axis_ring())]),
            dict(text=S[5], add=[dict(kind="print", file="135-frame.stl", solid=frame_solid(ff))]),
            dict(text=S[6], add=[rg(h) for h in PIN_H]),
            dict(text=S[7], add=[dict(kind="skewer", len=HANDLE_SK, solid=handle_solid(th3))]),
            dict(text=S[8], add=[]),
        ])
