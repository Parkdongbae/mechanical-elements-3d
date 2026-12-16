# 099 나선 안내 홈(드릴 이송)(구멍판 방식) — 원판 앞면에 여러 바퀴 감긴 나선 홈. 원판을 돌리면 홈에 든 핀이 달린 막대가
# 원판 한 바퀴에 나선 한 칸(8 mm)씩 곧게 내려간다(드릴링 기계의 이송).
# 3D 모델 src/mm507/models/m099.ts, 키트 src/mm507/kit/k098.ts(SPIRAL099·spiralGuideDisk·spiralFollower·feedGuide), 설계표 docs/mm507-sheets/099.md.
# 좌표(mm) = 모델 × 50. x 오른쪽 +, y 위 +, z = 뒤판 앞면에서 앞으로 잰 거리(뒤판은 z −6~0).
#
# 원본과 같은 것: 원판 반지름 50(모델 1.0), 나선 한 칸 8(0.16), 아르키메데스 나선(반지름이 각에 비례해 늘어남), 감김 방향
#   (반시계로 돌리면 핀이 바깥 = 아래로), 핀은 원판 축 바로 아래 한 세로선 위에서만 오르내림, 막대는 아래로 뻗어 고정 안내를 지남.
# 출력으로 바꾼 곳:
#   · 원본은 원판 면에 붙인 얇은 나선 턱(두께 1.5)이고 그 사이 골에 따름쇠의 핀이 든다. 여기서는 높이 4 mm 층에 너비 5.3 mm 나선 홈을 파서
#     홈 사이 살(턱)이 2.67 mm 가 되게 했다(핀 4.7, 홈과 틈 한쪽 0.3 — 구멍·홈이 작게 나오는 프린터에서도 돌게). 홈은 4바퀴(원본 턱 4.5바퀴 —
#     두 턱 사이 골로 핀이 갈 수 있는 길은 3.5바퀴). 홈 양 끝은 둥글게 막혀 핀이 끝에 닿으면 원판이 멈춘다(멈춤 힘은 원판 둘레 방향이라 나선이 키우지 않음).
#   · 축 자리 K11(모델 y 112.5 → 120, 7.5 mm 위). 핀이 32 mm 오르내리는 동안 막대가 원판 아래 꼬치를 늘 꿰고, 바닥판에 닿지 않게 하려고 올렸다.
#   · 안내: 원본은 받침 위 기둥 둘 + 가로대 구멍. 여기서는 따름쇠 위쪽의 긴 구멍이 원판 축 기둥을 감싸 위 안내가 되고,
#     막대의 긴 홈이 K5 꼬치를 감싸 아래 안내가 된다. 핀이 두 안내 사이에 있어 막대가 기울어 끼지 않는다.
#   · 손잡이는 모델에 없다. 원판 축 기둥 끝의 육각에 크랭크를 끼우고, 크랭크 끝(축에서 22 mm)에 꼬치 손잡이를 꽂는다(따름쇠보다 앞).
#   · 원판 뒤를 평평하게 해야 나선이 위로 받침 없이 뽑혀서, 원판 뒤에 얇은 고리 1개를 끼워 뒤판과 띄운다.
#   · 세로줄 난 칼라는 정체를 알 수 없어(설계표) 빼고, 막대는 네모 막대로 했다.
import io
import itertools
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 99
NAME = "나선 안내 홈(드릴 이송)"
MODEL = "m099"

# ═════════════════ 모델 값 → 치수 ═════════════════
M_AX = (0.0, 2.25 * K.UNIT)        # 모델 원판 중심 (0, 112.5)
R = 1.0 * K.UNIT                   # 원판 반지름 50
P = 0.16 * K.UNIT                  # 나선 한 칸 8
M_TURNS = 4.5                      # 모델 턱 바퀴 수
NT = 4                             # 홈 바퀴 수
RA = 12.0                          # 홈 가운데선 안쪽 끝 반지름
RB = RA + P * NT                   # 바깥 끝 44
GW = 5.3                           # 홈 너비(가운데선에서 수직으로 잰 너비)
PIN_D = 4.7                        # 핀 지름(홈과 틈 한쪽 0.3). 핀 층 사이 응력 10 아래와 홈 사이 살 밑동 응력 12 아래를 둘 다 만족하는 값
PIN_R = PIN_D / 2
PHI0 = -90.0                       # 홈 안쪽 끝의 원판 각(원판이 0도일 때 바로 아래, 모델의 턱 안쪽 끝과 같은 자리)

AX_H = "K11"
AX = K.hole(AX_H)                  # (0, 120)
LOW_H = "K5"                       # 아래 안내 꼬치(막대의 긴 홈이 감쌈)
LOW = K.hole(LOW_H)                # (0, 60)
GY = LOW[1]                        # 60

# ── 앞뒤(z) 쌓기 ──
RING_T = 2.0
RING_GAP = 0.4
DK0 = RING_T                       # 원판 뒷면(뒤 고리 위) 2
DK1 = DK0 + 2.5                    # 판 앞면 = 홈 바닥 4.5
DL1 = DK1 + 4.0                    # 홈 층 앞면 8.5
PIN0 = DK1 + 0.5                   # 핀 끝(홈 바닥에서 0.5 띄움) 5.0
F0 = DL1 + 0.5                     # 따름쇠 뒷면 9.0
F1 = F0 + 5.0                      # 따름쇠 앞면 14.0
COL_R = 5.8                        # 원판 축 기둥(둥근 부분) 반지름
HEX_A = 10.0                       # 육각 마주 보는 변 사이
CR0 = F1 + 0.6                     # 크랭크 뒷면 = 육각 시작 14.6
HEX1 = CR0 + 4.0                   # 육각 앞끝 18.6
POCKET1 = HEX1 + 0.2               # 크랭크 육각 구멍 바닥 18.8
ARM0 = HEX1                        # 크랭크 팔 뒷면 18.6
CR1 = ARM0 + 6.0                   # 크랭크 앞면 24.6
HUB_R = 8.5                        # 크랭크 가운데 통 반지름
HANDLE_R = 22.0                    # 손잡이 구멍이 축에서 떨어진 거리
BOSS_R = 5.5
HANDLE_SK = 40
HANDLE_DEPTH = 8.0
HANDLE_BOT = CR1 - HANDLE_DEPTH    # 16.6
HANDLE_FREE = HANDLE_SK - HANDLE_DEPTH
ARM_W = 11.0
AX_SK = 40
SK_BACK = K.BOARD_T + 2.0
SK_FRONT = AX_SK - SK_BACK         # 32
FRONT_RING0 = CR1 + RING_GAP       # 25.0

# ── 따름쇠(로컬: 원점 = 핀 가운데, y 위) ──
SLOT_HW = COL_R + 0.3              # 긴 구멍 반폭 6.1(기둥과 틈 한쪽 0.3)
FW = SLOT_HW + 3.0                 # 넓은 부분 반폭 9.1
SLOT_LO = RA - SLOT_HW - 0.5       # 긴 구멍 아래 끝 5.4
SLOT_HI = RB + SLOT_HW + 0.5       # 위 끝 50.6
F_TOP = SLOT_HI + 3.0              # 53.6
F_WIDE_LO = -6.0                   # 넓은 부분 아래 끝
ROD_HW = 5.5                       # 막대 반폭(너비 11)
# 막대의 긴 홈(아래 안내): K5 꼬치가 핀에서 (rho − 60) 아래. 핀이 홈 끝에 닿기 전에 꼬치가 긴 홈 끝에 닿지 않게 양 끝 0.8 더
LSLOT_HW = K.SKEWER_D / 2 + 0.3    # 꼬치와 틈 한쪽 0.3
LSLOT_A = RA - 0.8 - (AX[1] - GY)  # 긴 홈 가운데선 아래 끝(핀 기준) −48.8
LSLOT_B = RB + 0.8 - (AX[1] - GY)  # 위 끝 −15.2
ROD_L = 54.5                       # 핀에서 막대 아래 끝까지
LOW_SK = 30
LOW_SK_FRONT = LOW_SK - SK_BACK    # 17
LOW_RING0 = F1 + RING_GAP          # 막대 앞 고리 14.4

SKEWERS = [
    dict(len=AX_SK, count=1, use="원판 축(원판과 크랭크가 이 둘레를 돌아요)", at=[AX_H]),
    dict(len=LOW_SK, count=1, use="아래 안내(막대의 긴 홈이 이 꼬치를 감싸요)", at=[LOW_H]),
    dict(len=HANDLE_SK, count=1, use="손잡이(크랭크 끝의 작은 구멍에 꽂음)", at=[]),
]
RINGS = {2: 3, 4: 0}
BUY = []

MU_LIST = (0.3, 0.5)
HAND_TURN = 3.0                    # 손잡이를 돌리는 힘(뉴턴)
HAND_N = 10.0                      # 세게 밀 때(멈춤에서 더 돌리려 할 때·옆으로 밀 때)
FINGER_D, FINGER_LEN = 16.0, 15.0


# ═════════════════ 기본 도구 ═════════════════
def circ(r, n=128, x=0.0, y=0.0):
    return Point(x, y).buffer(r, n // 4)


def cyl(r, z0, z1, x=0.0, y=0.0, n=48):
    return K.prism(circ(r, n, x, y), z0, z1)


def _box3(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def _sk(x, y, z0, z1, r=None):
    r = K.SKEWER_D / 2 if r is None else r
    return mf.Manifold.cylinder(z1 - z0, r, r, 32).translate((x, y, z0))


def _ring(x, y, z0, t=RING_T):
    g = circ(K.RING_OD / 2, 64, x, y).difference(circ(K.RING_D / 2, 48, x, y))
    return K.prism(g, z0, z0 + t)


def _slices(g):
    return list(g.geoms) if hasattr(g, "geoms") else [g]


# ═════════════════ 나선 홈 ═════════════════
def center_pt(beta):
    """홈 가운데선(원판 로컬). beta = 안쪽 끝에서 감아 나간 각(라디안)"""
    r = RA + P * beta / (2 * math.pi)
    a = math.radians(PHI0) - beta
    return (r * math.cos(a), r * math.sin(a))


@lru_cache(None)
def groove_plan():
    n = int(NT * 360 / 1.5)
    line = LineString([center_pt(2 * math.pi * NT * i / n) for i in range(n + 1)])
    return line.buffer(GW / 2, 24)


@lru_cache(None)
def layer_plan():
    return circ(R, 256).difference(groove_plan()).difference(K.turn_hole(0.0, 0.0))


# ═════════════════ 나선 원판(로컬: 원점 = 축) ═════════════════
@lru_cache(None)
def disk_local():
    th = K.turn_hole(0.0, 0.0)
    plate = K.prism(circ(R, 256).difference(th), DK0, DK1 + 0.01)
    layer = K.prism(layer_plan(), DK1, DL1)
    col = K.prism(circ(COL_R, 96).difference(th), DL1 - 0.01, CR0)
    hexp = K.prism(K.hex_shape(0.0, 0.0, HEX_A, 0.0).difference(th), CR0 - 0.01, HEX1)
    return plate + layer + col + hexp


def disk_solid(psi_deg, ox=0.0, oy=0.0):
    return disk_local().rotate((0, 0, psi_deg)).translate((AX[0] + ox, AX[1] + oy, 0.0))


def disk_print():
    return disk_local().translate((0.0, 0.0, -DK0))


# ═════════════════ 크랭크(로컬: 원점 = 축, 팔은 원판 0도 방향) ═════════════════
def crank_arm_plan():
    return unary_union([K.stadium((0.0, 0.0), (HANDLE_R, 0.0), ARM_W), circ(HUB_R, 96), circ(BOSS_R, 64, HANDLE_R, 0.0)])


@lru_cache(None)
def crank_local():
    arm = K.prism(crank_arm_plan(), ARM0, CR1)
    hub = cyl(HUB_R, CR0, ARM0 + 0.01, n=96)
    boss = cyl(BOSS_R, CR0, ARM0 + 0.01, HANDLE_R, 0.0, 64)
    m = arm + hub + boss
    m = m - K.prism(K.hex_shape(0.0, 0.0, HEX_A + 0.3, 0.0), CR0 - 1.0, POCKET1)
    m = m - K.prism(K.turn_hole(0.0, 0.0), CR0 - 1.0, CR1 + 1.0)
    m = m - K.prism(K.fit_hole(HANDLE_R, 0.0), HANDLE_BOT, CR1 + 1.0)
    return m


def crank_solid(psi_deg, ox=0.0, oy=0.0):
    return crank_local().rotate((0, 0, psi_deg)).translate((AX[0] + ox, AX[1] + oy, 0.0))


def crank_print():
    """앞면을 바닥에: 팔이 먼저 깔리고 통·손잡이 기둥이 위로. 육각 구멍은 위로 열림"""
    return crank_local().rotate((180.0, 0.0, 0.0)).translate((0.0, 0.0, CR1))


def handle_pos(psi_deg):
    a = math.radians(psi_deg)
    return (AX[0] + HANDLE_R * math.cos(a), AX[1] + HANDLE_R * math.sin(a))


def handle_solid(psi_deg):
    hx, hy = handle_pos(psi_deg)
    return _sk(hx, hy, HANDLE_BOT, HANDLE_BOT + HANDLE_SK)


# ═════════════════ 따름쇠(핀 + 긴 구멍 틀 + 막대, 한 몸) ═════════════════
def slot_plan():
    return LineString([(0.0, SLOT_LO + SLOT_HW), (0.0, SLOT_HI - SLOT_HW)]).buffer(SLOT_HW, 32)


def low_slot_plan():
    return LineString([(0.0, LSLOT_A), (0.0, LSLOT_B)]).buffer(LSLOT_HW, 32)


def follower_plan():
    wide = box(-FW, F_WIDE_LO, FW, F_TOP)
    rod = box(-ROD_HW, -ROD_L, ROD_HW, F_WIDE_LO + 0.5)
    return unary_union([wide, rod]).difference(slot_plan()).difference(low_slot_plan())


@lru_cache(None)
def follower_local():
    body = K.prism(follower_plan(), F0, F1)
    pin = cyl(PIN_R, PIN0, F0 + 0.01, n=64)
    return body + pin


def follower_solid(rho, ox=0.0, dz=0.0, tilt=0.0):
    """핀 가운데가 원판 축에서 아래로 rho 인 자리(tilt = 핀 둘레로 반시계로 기운 각, 도)"""
    m = follower_local()
    if tilt:
        m = m.rotate((0.0, 0.0, tilt))
    return m.translate((AX[0] + ox, AX[1] - rho, dz))


def follower_print():
    """앞면을 바닥에, 핀이 위로"""
    return follower_local().rotate((180.0, 0.0, 0.0)).translate((0.0, 0.0, F1))


# ═════════════════ 부품 표 ═════════════════
PARTS = [
    dict(file="099-disk.stl", label="나선 홈 원판(원판 + 나선 홈 + 축 기둥 + 육각, 한 몸)", count=1, make=disk_print,
         pose="평평한 뒷면을 바닥에 놓아 나선 홈과 기둥이 위로 오게 뽑아요(받침 없어요)"),
    dict(file="099-follower.stl", label="따름쇠(핀 + 긴 구멍 틀 + 긴 홈 난 막대, 한 몸)", count=1, make=follower_print,
         pose="앞면을 바닥에 놓아 핀이 위로 서게 뽑아요(받침 없어요)"),
    dict(file="099-crank.stl", label="크랭크(육각 구멍 + 손잡이 구멍)", count=1, make=crank_print,
         pose="앞면(팔의 넓은 면)을 바닥에 놓아 육각 구멍이 위로 열리게 뽑아요(받침 없어요)"),
]


# ═════════════════ 무대·꼬치·고리(조립 좌표) ═════════════════
def board_slab():
    return _box3(-115.0, 115.0, 3.0, 173.0, -K.BOARD_T, 0.0)


def base_slab():
    return _box3(-120.0, 120.0, 0.0, K.BASE_TOP, -33.0, 63.0)


def axis_skewer(ox=0.0, oy=0.0):
    return _sk(AX[0] + ox, AX[1] + oy, -SK_BACK, SK_FRONT)


def back_ring():
    return _ring(AX[0], AX[1], 0.0)


def front_ring():
    return _ring(AX[0], AX[1], FRONT_RING0)


def low_skewer(dx=0.0, dy=0.0):
    return _sk(LOW[0] + dx, LOW[1] + dy, -SK_BACK, LOW_SK_FRONT)


def low_ring(dx=0.0, dy=0.0):
    return _ring(LOW[0] + dx, LOW[1] + dy, LOW_RING0)


def statics():
    return {"뒤판": board_slab(), "바닥판": base_slab(), "축 꼬치": axis_skewer(), "뒤 고리": back_ring(), "앞 고리": front_ring(),
            "아래 꼬치": low_skewer(), "아래 고리": low_ring()}


def _vol(a, b):
    ba, bb = a.bounding_box(), b.bounding_box()
    if any(ba[j] >= bb[j + 3] - 1e-9 or bb[j] >= ba[j + 3] - 1e-9 for j in range(3)):
        return 0.0
    return float((a ^ b).volume())


def _dist(a, b, search=30.0):
    return float(a.min_gap(b, search))


# ═════════════════ 움직임(실제 윤곽: 홈 층을 잘라 낸 평면 모양 안에서 핀을 밀려 가게 함) ═════════════════
@lru_cache(None)
def wall_section():
    """홈 층 가운데 높이에서 원판 입체를 자른 모양(홈 사이 살·축 통·테두리)"""
    return K.D.man_slice(disk_local(), (DK1 + DL1) / 2)


def _feasible(psi_deg, rhos, ox):
    """원판이 psi 도일 때, 핀 가운데가 축에서 (ox, −rho) 에 있으면 홈 살에서 핀 반지름 이상 떨어지는지(배열)"""
    a = -math.radians(psi_deg)
    ca, sa = math.cos(a), math.sin(a)
    xs = ox * ca + rhos * sa
    ys = ox * sa - rhos * ca
    pts = shapely.points(xs, ys)
    d = shapely.distance(wall_section(), pts)
    return d >= PIN_R - 1e-6


def follow(psi_deg, rho_prev, ox=0.0, reach=3.0):
    """핀이 홈 벽에 밀려 가는 자리. 앞 자리에서 그대로 있을 수 있으면 그대로, 아니면 가장 가까운 들어갈 수 있는 자리(경계까지 이분).
    둘레 reach mm 안에 들어갈 자리가 없으면 None(핀이 홈 끝에 걸려 원판이 더 못 돎)"""
    if _feasible(psi_deg, np.array([rho_prev]), ox)[0]:
        return rho_prev
    rs = rho_prev + np.linspace(-reach, reach, 301)
    ok = _feasible(psi_deg, rs, ox)
    if not ok.any():
        return None
    idx = np.nonzero(ok)[0]
    k = idx[np.argmin(np.abs(rs[idx] - rho_prev))]
    if k == 0 or k == len(rs) - 1:
        return float(rs[k])
    good, bad = rs[k], rs[k - 1] if rs[k] > rho_prev else rs[k + 1]
    for _ in range(30):
        m = (good + bad) / 2
        if _feasible(psi_deg, np.array([m]), ox)[0]:
            good = m
        else:
            bad = m
    return float(good)


@lru_cache(None)
def simulate(ox=0.0, step=3.0):
    """원판을 안쪽 끝 근처에서 시작해 시계로 멈출 때까지(안쪽 끝), 반시계로 멈출 때까지(바깥 끝), 다시 시계로 안쪽 끝까지 돌림.
    돌려주는 값: dict(back0, fwd, back) — 각 [(원판 각 도, 핀 반지름)]"""
    psi = 30.0
    rho = RA + P * psi / 360.0
    rho = follow(psi, rho, ox)

    def run(psi, rho, dirn):
        out = [(psi, rho)]
        while True:
            nxt = psi + dirn * step
            r = follow(nxt, rho, ox)
            if r is None:                         # 걸림: 작은 걸음으로 멈춘 각을 찾음
                lo, hi = 0.0, step
                for _ in range(16):
                    md = (lo + hi) / 2
                    rr = follow(psi + dirn * md, rho, ox)
                    if rr is None:
                        hi = md
                    else:
                        lo = md
                psi = psi + dirn * lo
                rho = follow(psi, rho, ox)
                out.append((psi, rho))
                return out
            psi, rho = nxt, r
            out.append((psi, rho))
            if len(out) > 2000:
                return out
    b0 = run(psi, rho, -1)
    fw = run(b0[-1][0], b0[-1][1], +1)
    bk = run(fw[-1][0], fw[-1][1], -1)
    return dict(back0=tuple(b0), fwd=tuple(fw), back=tuple(bk))


def motion_stats(ox=0.0):
    sm = simulate(ox)
    fw, bk = sm["fwd"], sm["back"]
    st = dict(psi_in=fw[0][0], psi_out=fw[-1][0], rho_in=fw[0][1], rho_out=fw[-1][1],
              psi_in2=bk[-1][0], rho_in2=bk[-1][1])
    st["turns"] = (st["psi_out"] - st["psi_in"]) / 360.0
    st["travel"] = st["rho_out"] - st["rho_in"]
    # 한 바퀴마다 나아간 거리: 같은 각에서 한 바퀴 뒤 반지름 차(앞으로 돌릴 때, 3도마다)
    f = dict((round(p, 6), r) for p, r in fw)
    ps = [p for p, _ in fw]
    rs = [r for _, r in fw]
    adv = []
    for p, r in fw:
        q = p + 360.0
        if p >= ps[0] + 20.0 and q <= ps[-1] - 20.0:
            adv.append(float(np.interp(q, ps, rs)) - r)
    st["adv_min"], st["adv_max"] = min(adv), max(adv)
    # 여러 바퀴 뒤 쌓인 어긋남: 같은 자리(맨 첫 바퀴 시작 + k바퀴)에서 k·8 과의 차.
    # 시작 자리는 안쪽 끝에서 헛도는 각(핀이 홈 틈을 건너는 동안)을 지난 뒤로 잡음
    p0 = ps[0] + IDLE_DEG + 15.0
    r0 = float(np.interp(p0, ps, rs))
    st["drift"] = max(abs(float(np.interp(p0 + 360.0 * k, ps, rs)) - r0 - P * k) for k in range(1, NT) if p0 + 360.0 * k <= ps[-2])
    # 되돌릴 때: 같은 각에서 앞으로 돌 때와의 반지름 차(홈 틈만큼), 헛도는 각
    pb = [p for p, _ in bk][::-1]
    rb = [r for _, r in bk][::-1]
    lag = [abs(r - float(np.interp(p, pb, rb))) for p, r in fw if pb[0] + 30 < p < pb[-1] - 30]
    st["lag_min"], st["lag_max"] = min(lag), max(lag)
    # 가운데쯤에서 방향을 바꾼 뒤 핀이 움직이기 시작할 때까지 원판이 돈 각(1도씩)
    pm, rm = fw[len(fw) // 2]
    idle, q = None, pm
    for k in range(1, 60):
        r = follow(pm - k, rm, ox)
        if r is not None and abs(r - rm) > 1e-3:
            idle = k - 1
            break
    st["idle"] = idle if idle is not None else 99
    return st


# ═════════════════ 힘: 압력각·미는 힘·스스로 잠김 ═════════════════
def lead(r):
    """반지름 r 에서 나선 벽이 원둘레 방향에서 기운 각(라디안) = 핀을 미는 압력각"""
    return math.atan(P / (2 * math.pi * r))


def push_force(torque, r, mu):
    """원판을 torque(뉴턴·mm)로 돌릴 때 핀을 반지름 방향으로 미는 힘(홈 벽 마찰 mu)"""
    return torque / (r * math.tan(lead(r) + math.atan(mu)))


def back_eff(r, mu):
    """막대 쪽에서 원판을 돌리는 효율(0 이하면 아무리 밀어도 원판이 안 돎)"""
    lam = lead(r)
    return math.tan(lam - math.atan(mu)) / math.tan(lam)


# ═════════════════ 끼임(기울어 끼임) ═════════════════
C_COL = SLOT_HW - COL_R           # 위 안내(기둥과 긴 구멍) 틈 한쪽 0.3
C_LOW = LSLOT_HW - K.SKEWER_D / 2  # 아래 안내(꼬치와 막대 긴 홈) 틈 한쪽 0.3


def jam_ratio(rho, mu_g, mu_w):
    """핀이 축에서 rho 아래에 있을 때, 홈 벽이 핀을 미는 힘 A(막대 방향)와 옆힘 Q(벽 마찰 mu_w + 압력각) 를 받는 따름쇠가
    위 안내(기둥, 핀에서 rho 위)·아래 안내(K5 꼬치) 두 곳에 닿아 버티는 자세를 모두 놓아 보고, 힘·돌림힘 균형으로 닿는 힘을 풀어
    (안내 마찰이 막는 몫) / A 의 가장 큰 값. 1 미만이면 막대가 끼지 않음.
    기둥은 원판과 함께 돌아서 겉면이 막대보다 훨씬 빨리(위나 아래로) 미끄러지므로, 기둥 마찰은 막대 움직임과 상관없이
    위·아래 두 방향을 모두 놓아 봄(옆으로 끄는 몫은 없음: 닿는 점에서 기둥 겉면은 막대 방향으로만 움직임)"""
    yp = AX[1] - rho
    cts = [("col", rho, C_COL, COL_R), ("low", GY - yp, C_LOW, K.SKEWER_D / 2)]
    lam = lead(rho)
    best = 0.0
    (n1, y1, c1, w1), (n2, y2, c2, w2) = cts
    for s1, s2 in itertools.product((1, -1), repeat=2):
        # 따름쇠 가운데선 어긋남 u(y) = a + phi·y, 닿는 곳에서 u = s·c (기둥·꼬치 모두 따름쇠 구멍 안에 있어 닿는 점은 −s 쪽)
        pts = [(-s * ww, yy, -s) for (_, yy, _, ww), s in ((cts[0], s1), (cts[1], s2))]
        for mv in (1, -1):                                  # 막대가 움직이는 방향
            for cs in (1, -1):                              # 기둥 마찰 방향(막대 움직임을 막으면 1)
                sig = (-mv * cs, -mv)                       # 마찰의 세로 방향(따름쇠가 받는 힘)
                for qs in (1, -1):
                    A = math.cos(lam) - mu_w * math.sin(lam)
                    Q = qs * (math.sin(lam) + mu_w * math.cos(lam))
                    # Fx: d1 n1 + d2 n2 + Q = 0 ; M(핀 둘레): Σ x·(sig mu_g n) − y·(d n) = 0
                    Mtx = np.array([[pts[0][2], pts[1][2]],
                                    [pts[i][0] * sig[i] * mu_g - pts[i][1] * pts[i][2] for i in range(2)]])
                    try:
                        n = np.linalg.solve(Mtx, np.array([-Q, 0.0]))
                    except np.linalg.LinAlgError:
                        continue
                    if (n < -1e-9).any():
                        continue
                    resist = -mv * mu_g * (sig[0] * n[0] + sig[1] * n[1])
                    best = max(best, resist / A)
    return best


# ═════════════════ 안내 글 ═════════════════
LAM_IN, LAM_OUT = math.degrees(lead(RA)), math.degrees(lead(RB))
TQ = HAND_TURN * HANDLE_R
F_IN = push_force(TQ, RA, 0.3)
F_OUT = push_force(TQ, RB, 0.5)
IDEAL = 2 * math.pi * HANDLE_R / P
CLR = GW - PIN_D                   # 핀과 홈 틈(양쪽 합) 0.6
IDLE_DEG = CLR / P * 360.0         # 방향을 바꿀 때 원판이 헛도는 각(계산) 27도

GUIDE = dict(
    principle="원판 앞면에 나선 홈이 4바퀴 감겨 있어요. 나선은 한 바퀴 돌 때마다 가운데에서 8 mm 씩 멀어지는 소용돌이 줄이에요. "
              "홈에는 따름쇠(홈을 따라 움직이는 부품)의 핀이 들어 있고, 따름쇠는 위아래 두 곳에서 잡혀 위아래로만 움직여요. "
              "원판 가운데 기둥에는 크랭크(손잡이를 단 짧은 팔)를 끼워 돌려요. "
              "원판을 시계 반대 방향으로 한 바퀴 돌리면 핀이 든 홈이 바깥으로 한 칸 밀려 나가서, 막대가 꼭 8 mm 곧게 내려가요. 거꾸로 돌리면 8 mm 올라와요. "
              "구멍을 뚫는 기계가 날(드릴)을 조금씩 내려 보내는 방법(이송)과 같아요. 손잡이 끝은 한 바퀴에 140 mm 쯤 움직이는데 막대는 8 mm 만 가니까, 손잡이를 천천히 돌리면 막대가 큰 힘으로 눌러 내려가요. "
              "거꾸로 막대를 손으로 밀어 올려도 원판은 돌지 않아요. 나선이 아주 눕게 감겨 있어서, 원판이 혼자 돌지 못하게 막는 마찰이 크기 때문이에요(스스로 잠김이라고 해요).",
    steps=[
        f"꼬치를 표대로 잘라요. 40 mm 2개, {LOW_SK} mm 1개예요. 자른 끝은 사포로 매끈하게 다듬어요. 무대는 세워 놓아요.",
        f"뒤판 {AX_H} 구멍에 40 mm 꼬치를 뒤에서 꼭 끼워요. 앞으로 32 mm 나와요. 꼬치에 얇은 고리 1개를 뒤판까지 밀어 넣어요(원판이 뒤판에 닿지 않게 띄워요).",
        "나선 홈 원판을 홈이 앞으로 오게 꼬치에 끼워 고리까지 밀어요. 원판이 가볍게 돌아야 해요.",
        f"뒤판 {LOW_H} 구멍에 {LOW_SK} mm 꼬치를 뒤에서 꼭 끼워요. 앞으로 {LOW_SK_FRONT:g} mm 나와요. 원판 바로 아래예요.",
        f"따름쇠를 앞에서 씌워요. 위쪽 긴 구멍은 원판 가운데 기둥에, 막대의 긴 홈은 {LOW_H} 꼬치에 끼워요.",
        "핀은 기둥 바로 아래 홈에 넣어요. 핀이 홈에 안 맞으면 원판을 조금 돌려 맞춰요.",
        f"따름쇠가 원판 앞면에 납작하게 붙으면 {LOW_H} 꼬치 앞끝에 얇은 고리를 끼워요.",
        f"크랭크의 육각(여섯 모) 구멍을 기둥 끝 육각에 맞춰 끼워요. 크랭크가 따름쇠 앞을 덮어서 핀이 홈에서 빠지지 않아요.",
        f"가운데 {AX_H} 꼬치 앞끝에 얇은 고리 1개를 끼워요.",
        "40 mm 꼬치를 크랭크 끝의 작은 구멍에 바닥에 닿을 때까지 꽂아요(8 mm 가 들어가요). 손잡이예요.",
        "손잡이를 시계 반대 방향으로 천천히 돌려요. 한 바퀴에 막대가 8 mm 내려가요. 4바퀴쯤 돌리면 핀이 홈의 바깥 끝에 닿아 원판이 멈춰요. "
        "그때는 억지로 돌리지 말고 거꾸로(시계 방향) 돌려 막대를 되돌려요. 위로 올라가다 안쪽 끝에 닿아도 멈춰요. "
        f"방향을 바꾸면 처음 {IDLE_DEG:.0f}도쯤은 원판만 돌고 막대는 서 있어요. 핀과 홈 사이에 틈({CLR:g} mm)이 있어서 핀이 반대쪽 벽에 닿을 때까지 헛도는 거예요. "
        f"원판이 한 바퀴(360도) 돌면 홈이 8 mm 가니까, 틈 {CLR:g} mm 를 건너려면 {IDLE_DEG:.0f}도쯤 돌아야 해요.",
    ],
    ask=["원판을 두 바퀴 반 돌리면 막대는 몇 mm 내려갈까요? 자로 재어 맞혀 봐요.",
         "막대를 손가락으로 밀어 올려 보세요. 원판이 돌지 않아요. 손잡이로는 막대를 쉽게 움직이는데, 막대로는 왜 원판을 못 돌릴까요?"],
    simplify=[
        f"원판 반지름 50 mm, 나선 한 칸 8 mm, 감기는 방향은 모델과 같아요. 모델도 원판 면에 붙인 얇은 나선 턱(두께 1.5 mm) 두 줄 사이 골(두 턱 사이의 빈 길)에 "
        f"따름쇠의 핀이 들어요. 턱은 출력하면 너무 얇아서, 여기서는 높이 4 mm 층에 너비 {GW:g} mm 나선 홈을 파서 홈 사이 벽(턱)을 약 {P - GW:.1f} mm 로 했어요. "
        f"핀 지름은 {PIN_D:g} mm 로 홈과 한쪽 {CLR / 2:g} mm 틈이에요(구멍과 홈은 조금 좁게 뽑히기 때문이에요).",
        f"모델의 턱은 4.5바퀴(두 턱 사이 골로 핀이 다닐 수 있는 길은 3.5바퀴)인데, 여기 홈은 4바퀴예요. 4.5바퀴로 하면 홈 안쪽 끝이 가운데 기둥에 너무 가까워서 "
        "따름쇠의 핀과 기둥을 감싸는 구멍 사이 벽이 2 mm 가 안 돼요. 홈 양 끝은 둥글게 막혀 있어서 핀이 끝에 닿으면 원판이 멈춰요"
        "(모델은 2.25바퀴 가고 되돌아와요). 한 바퀴에 한 칸씩 천천히 보내는 것은 같아요.",
        f"원판 축 {AX_H} 는 모델보다 7.5 mm 위예요(모델 112.5 mm, 여기 120 mm). 막대가 32 mm 오르내리는 동안 아래 꼬치를 늘 꿰고 바닥판에 닿지 않게 하려고 올렸어요.",
        f"모델의 안내(기둥 둘과 가로대)는 따름쇠 위쪽의 긴 구멍이 원판 가운데 기둥을 감싸는 위 안내와, 막대의 긴 홈이 {LOW_H} 꼬치를 감싸는 아래 안내로 바꿨어요. "
        "핀이 두 안내 사이에 있어서 막대가 기울어 끼지 않아요. 모델의 따름쇠 머리 둥근 고리(턱 앞을 덮는 고리)와 칼라(세로줄이 난 둥근 테)는 뺐어요. 핀이 빠지지 않게 앞을 덮는 일은 크랭크가 해요.",
        f"손잡이는 모델에 없어요. 기둥 끝 육각에 크랭크를 끼우고, 축에서 {HANDLE_R:g} mm 떨어진 크랭크 끝에 꼬치 손잡이를 꽂았어요. 크랭크는 따름쇠보다 앞에서 돌아요.",
        "원판 뒤를 평평하게 해야 나선 홈을 위로 놓고 받침 없이 뽑을 수 있어서, 뒤판과 원판 사이에 얇은 고리 1개를 끼워 띄웠어요.",
    ],
    note="원판은 평평한 뒷면을, 따름쇠는 앞면(핀이 위로)을, 크랭크는 팔의 앞면을 바닥에 놓아 뽑아요. 모두 받침(서포트) 없이 뽑혀요. "
         "핀이 홈에서 빡빡하면 핀 옆을 사포로 살짝 다듬어요. 채움 20퍼센트 이상, 벽 3겹으로 해요. "
         "막대를 손으로 꽉 잡은 채 손잡이를 세게 돌리지 마세요. 손잡이 끝이 140 mm 움직일 때 막대는 8 mm 만 가서 나선이 손 힘을 열 배 넘게 키우기 때문에, 핀이나 홈 사이 벽이 부러질 수 있어요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


def _modulus(g):
    """단면(shapely)의 굽힘 단면 계수의 최솟값(굽히는 방향을 15도씩 돌려 가며). mm 세제곱"""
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


def section_stress(m, z_list, region, moment_at):
    """입체 m 을 z 마다 잘라 region 안 단면의 단면 계수로 moment_at(z) 를 나눈 가장 큰 값(메가파스칼). 서서 뽑힌 기둥·핀의 층 사이 응력"""
    best = None
    for z in z_list:
        sl = K.D.man_slice(m, z).intersection(region)
        comp = [q for q in _slices(sl) if q.area > 1.0]
        if not comp:
            continue
        q = unary_union(comp)
        sig = moment_at(z) / _modulus(q)
        if best is None or sig > best[0]:
            best = (sig, z, q.area)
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
            u = sl.difference(prev.buffer(tol)).buffer(-0.05)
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


def wall_thickness():
    """홈 사이 살 두께: 홈 층을 실제로 자른 모양에서, 두 홈 바퀴 사이 살의 가운데선 위 점마다 살 경계까지 거리의 2배(가장 얇은 곳)"""
    sec = wall_section()
    bnd = sec.boundary
    out = 9e9
    n = 720
    for i in range(n + 1):
        b = 2 * math.pi * (NT - 1) * i / n + 0.05
        r = RA + P * b / (2 * math.pi) + P / 2
        a = math.radians(PHI0) - b
        q = Point(r * math.cos(a), r * math.sin(a))
        if sec.contains(q):
            out = min(out, 2 * bnd.distance(q))
    # 축 통(축 구멍~홈 안쪽 끝), 테두리(홈 바깥 끝~원판 가장자리)
    hub = groove_plan().distance(Point(0, 0)) - K.TURN_D / 2
    rim = R - max(math.hypot(x, y) for x, y in groove_plan().exterior.coords)
    return out, hub, rim


def end_stop(ms):
    """핀이 홈 두 끝에 닿아 멈춘 자세에서 (1) 홈 끝 둥근 벽이 핀을 미는 방향(홈 끝 가운데 → 핀 가운데)이 가로에서 기운 각,
    (2) 홈 끝 너머로 미는 방향을 따라 이어진 살의 길이(홈 층을 잘라 잼)"""
    sec = wall_section()
    ang, back = [], []
    for psi, rho, beta in ((ms["psi_in"], ms["rho_in"], 0.0), (ms["psi_out"], ms["rho_out"], 2 * math.pi * NT)):
        a = math.radians(psi)
        cx, cy = center_pt(beta)
        ex, ey = cx * math.cos(a) - cy * math.sin(a), cx * math.sin(a) + cy * math.cos(a)     # 홈 끝 가운데(축 기준, 원판을 돌린 뒤)
        nx, ny = 0.0 - ex, -rho - ey
        ang.append(math.degrees(math.atan2(abs(ny), abs(nx))))
        # 원판 로컬에서: 홈 끝 가운데에서 핀 가운데 쪽으로, 핀이 닿는 홈 끝 벽 너머까지 반직선
        lx, ly = nx * math.cos(-a) - ny * math.sin(-a), nx * math.sin(-a) + ny * math.cos(-a)
        L = math.hypot(lx, ly)
        ux, uy = lx / L, ly / L                                # 핀이 닿는 쪽(홈 끝 벽) 너머
        p0 = (cx + ux * (GW / 2 + 0.05), cy + uy * (GW / 2 + 0.05))
        ray = LineString([p0, (p0[0] + ux * 40.0, p0[1] + uy * 40.0)])
        seg = sec.intersection(ray)
        first = min(_slices(seg), key=lambda g: g.distance(Point(p0))) if not seg.is_empty else None
        back.append(first.length if first is not None and first.distance(Point(p0)) < 0.1 else 0.0)
    return dict(ang=ang, back=back)


def wall_root_stress(force, t):
    """홈 사이 살 밑동의 굽힘(층 사이) 응력. 살은 길게 이어진 외팔 판이라, 높이 a 에서 누르는 힘은 밑동에서 원주율 곱하기 a 너비로 퍼진다고 어림:
    응력 = 6 · 힘 · a / (원주율 · a · t²) = 6 · 힘 / (원주율 · t²)"""
    return 6.0 * force / (math.pi * t * t)


def check():
    rows = []
    ms = motion_stats()
    sm = simulate()
    fw, bk = sm["fwd"], sm["back"]
    # 1 자리
    names = [K.name_of(*AX), K.name_of(*LOW)]
    sh = math.hypot(AX[0] - M_AX[0], AX[1] - M_AX[1])
    rows.append(K.row("꼬치 자리가 모두 뒤판 구멍 위(원판 축 K11, 아래 안내 K5), 핀과 아래 꼬치는 원판 축 바로 아래 세로선 위",
                      names == [AX_H, LOW_H] and abs(LOW[0] - AX[0]) < 1e-9,
                      f"{', '.join(str(n) for n in names)} (축은 모델에서 {sh:.1f} mm 위로 옮김)"))
    # 2 원본 치수(입체를 잘라 잼)
    sec = wall_section()
    rmax = max(math.hypot(x, y) for g in _slices(sec) for x, y in g.exterior.coords)
    # 홈 가운데선 위 점이 살에서 떨어진 거리 = 홈 반너비, 바퀴 사이 거리 = 나선 한 칸
    half = []
    for i in range(200):
        b = 2 * math.pi * NT * (i + 0.5) / 200
        half.append(sec.distance(Point(*center_pt(b))))
    rows.append(K.row(f"원본 치수: 원판 반지름 50, 감김 방향(반시계로 돌리면 핀이 바깥으로, 아래 움직임 검사에서 잼). 홈 너비 {GW:g}, 홈 {NT}바퀴 (만든 입체를 잘라서 잼)",
                      abs(rmax - R) < 0.05 and min(half) > GW / 2 - 0.02 and max(half) < GW / 2 + 0.02 and ms["travel"] > 0,
                      f"원판 반지름 {rmax:.2f}, 홈 가운데선에서 살까지 {min(half):.2f}~{max(half):.2f}(홈 너비의 반), 모델 턱 {M_TURNS:g}바퀴, 여기 홈 {NT}바퀴"))
    # 3 움직임
    rows.append(K.row("원판 한 바퀴에 막대가 정확히 한 칸(8 mm): 핀을 실제 홈 윤곽 안에서 밀려 가게 하며 원판을 안쪽 끝에서 바깥 끝까지 3도씩 돌려, 같은 각에서 한 바퀴 뒤 핀 자리 차를 잼",
                      abs(ms["adv_min"] - P) < 0.03 and abs(ms["adv_max"] - P) < 0.03,
                      f"한 바퀴에 {ms['adv_min']:.3f}~{ms['adv_max']:.3f} mm 내려감({len(fw)}자리)"))
    rows.append(K.row("여러 바퀴 이어 돌려도 어긋남이 쌓이지 않음: 1·2·3바퀴 뒤 핀 자리가 바퀴 수 곱하기 8 과 같음", ms["drift"] < 0.03,
                      f"바퀴 수 곱하기 8 과의 차 가장 큼 {ms['drift']:.4f} mm"))
    rows.append(K.row(f"홈 양 끝에서 걸려 멈춤: 안쪽 끝에서 반시계로 {NT}바퀴 돌리면 핀이 바깥 끝에 닿아 원판이 더 안 돎, 거꾸로 돌리면 안쪽 끝에서 멈춤",
                      abs(ms["turns"] - NT) < 0.05 and abs(ms["travel"] - P * NT) < 0.4 and abs(ms["rho_in"] - RA) < 0.3 and abs(ms["rho_out"] - RB) < 0.3
                      and abs(ms["psi_in2"] - ms["psi_in"]) < 1.0,
                      f"원판이 돌 수 있는 각 {ms['psi_in']:.1f}~{ms['psi_out']:.1f}도({ms['turns']:.3f}바퀴), 핀 반지름 {ms['rho_in']:.2f}~{ms['rho_out']:.2f}(막대가 오가는 거리 {ms['travel']:.2f} mm). "
                      f"되돌려 안쪽 끝에서 다시 멈춘 각 {ms['psi_in2']:.1f}도"))
    rows.append(K.row(f"거꾸로 돌리면 곧 되돌아옴: 방향을 바꾸면 핀이 홈 틈({CLR:g} mm)만큼 건너가는 동안만 원판이 헛돌고(계산 {CLR:g} 나누기 8 곱하기 360 = {IDLE_DEG:.0f}도, 학생 글에 적음), 그 뒤로는 같은 각에서 앞으로 돌 때와 틈만큼만 다름",
                      abs(ms["lag_min"] - CLR) < 0.05 and abs(ms["lag_max"] - CLR) < 0.05 and abs(ms["idle"] - IDLE_DEG) <= 2.0,
                      f"같은 각에서 앞으로·뒤로 돌 때 핀 자리 차 {ms['lag_min']:.2f}~{ms['lag_max']:.2f} mm, 방향을 바꾼 뒤 핀이 움직이기 시작할 때까지 원판이 돈 각 {ms['idle']:.0f}도"))
    # 4 꼬치 놀음 ±0.3 (핀이 원판 축에서 옆으로 어긋남)
    pl = []
    for ox in (-0.3, 0.3):
        m2 = motion_stats(ox)
        pl.append((ox, m2))
    ok4 = all(abs(m2["adv_min"] - P) < 0.05 and abs(m2["adv_max"] - P) < 0.05 and abs(m2["turns"] - NT) < 0.1 for _, m2 in pl)
    rows.append(K.row("핀이 원판 축 세로선에서 옆으로 0.3 mm 어긋나도(꼬치·안내 놀음) 막히지 않고 한 바퀴에 8 mm", ok4,
                      ", ".join(f"옆으로 {ox:+.1f}: 한 바퀴 {m2['adv_min']:.3f}~{m2['adv_max']:.3f} mm, {m2['turns']:.3f}바퀴" for ox, m2 in pl)))
    # 5 부품 겹침(여러 자세, 쌍마다 따로)
    st0 = statics()
    worst, where, npair = 0.0, "", 0
    poses = [fw[i] for i in range(0, len(fw), max(1, len(fw) // 24))] + [fw[-1], bk[-1]]
    for psi, rho in poses:
        dyn = {"원판": disk_solid(psi), "따름쇠": follower_solid(rho), "크랭크": crank_solid(psi), "손잡이 꼬치": handle_solid(psi)}
        dn = list(dyn)
        for i_, a_ in enumerate(dn):
            others = [(b_, dyn[b_]) for b_ in dn[i_ + 1:]] + list(st0.items())
            for b_, m_ in others:
                if (a_, b_) == ("크랭크", "손잡이 꼬치"):
                    continue
                v = _vol(dyn[a_], m_)
                npair += 1
                if v > worst:
                    worst, where = v, f"{a_}와 {b_}({psi:.0f}도)"
    hs_ov = max(_vol(crank_solid(p), handle_solid(p)) for p, _ in poses[:6])
    rows.append(K.row(f"부품끼리 겹침 0: 원판·따름쇠·크랭크·손잡이와 꼬치·고리·뒤판·바닥판, 쌍마다 따로({npair}쌍, 원판 {len(poses)}자세)",
                      worst < 0.01 and hs_ov < 0.01,
                      f"가장 큰 겹침 {worst:.4f} 세제곱 mm {where}, 손잡이 꼬치와 크랭크 구멍 {hs_ov:.4f}".rstrip()))
    # 6 꼬치 놀음과 겹침: 원판 축이 (ox, oy) 어긋나고 아래 꼬치는 반대로 어긋나면, 따름쇠는 기둥 가운데와 아래 꼬치를 잇는 선을 따라 기움
    worst_p, where_p, npp, tl_max = 0.0, "", 0, 0.0
    for ox, oy in ((0.3, 0.3), (-0.3, -0.3), (0.3, -0.3), (-0.3, 0.3)):
        gx, gy = -ox, -oy
        cy = AX[1] + oy
        tl = math.degrees(math.atan2(ox - gx, cy - (GY + gy)))
        tl_max = max(tl_max, abs(tl))
        for psi, rho in [q for q in poses if fw[0][0] + 10.0 < q[0] < fw[-1][0] - 10.0][::3]:
            y_p = cy - rho
            x_p = gx + (ox - gx) * (y_p - (GY + gy)) / (cy - (GY + gy))
            rho2 = follow(psi, rho, x_p - ox)
            if rho2 is None:
                worst_p, where_p = 99.0, "핀이 홈에 못 들어감"
                continue
            y_p = cy - rho2
            x_p = gx + (ox - gx) * (y_p - (GY + gy)) / (cy - (GY + gy))
            f_ = follower_local().rotate((0.0, 0.0, -tl)).translate((AX[0] + x_p, y_p, 0.0))
            d_ = disk_solid(psi, ox, oy)
            c_ = crank_solid(psi, ox, oy)
            for nm_, a_, b_ in (("따름쇠와 원판", f_, d_), ("따름쇠와 크랭크", f_, c_), ("따름쇠와 아래 꼬치", f_, low_skewer(gx, gy)),
                                ("따름쇠와 아래 고리", f_, low_ring(gx, gy)), ("따름쇠와 축 꼬치", f_, axis_skewer(ox, oy))):
                v = _vol(a_, b_)
                npp += 1
                if v > worst_p:
                    worst_p, where_p = v, nm_
    rows.append(K.row("원판 축이 0.3 mm 씩 어긋나고 아래 꼬치가 반대로 어긋나도(네 방향) 따름쇠가 조금 기울 뿐 겹치지 않고 핀이 홈에 듦", worst_p < 0.01,
                      f"{npp}쌍, 겹친 부피 가장 큼 {worst_p:.4f} 세제곱 mm {where_p}, 따름쇠가 기운 각 가장 큼 {tl_max:.2f}도".rstrip()))
    # 7 압력각·미는 힘·스스로 잠김
    eb = {(r, mu): back_eff(r, mu) for r in (RA, RB) for mu in MU_LIST + (0.15,)}
    pf = {(r, mu): push_force(TQ, r, mu) for r in (RA, RB) for mu in MU_LIST}
    vol_f = follower_local().volume() / 1000.0
    w_f = vol_f * 1.24 * 1e-3 * 9.8
    rows.append(K.row("압력각과 미는 힘: 핀을 미는 홈 벽이 막대 방향에서 기운 각이 작아, 손잡이를 3 뉴턴으로 돌리면 막대를 따름쇠 무게보다 훨씬 큰 힘으로 밂(벽 마찰 0.3·0.5)",
                      min(pf.values()) > 10 * w_f,
                      f"압력각(벽이 기운 각) 안쪽 끝 {LAM_IN:.1f}도, 바깥 끝 {LAM_OUT:.1f}도. 손잡이 3 뉴턴(축에서 {HANDLE_R:g} mm)일 때 막대를 미는 힘 "
                      + ", ".join(f"반지름 {r:g}·마찰 {mu:g}: {v:.1f}" for (r, mu), v in pf.items())
                      + f" 뉴턴(마찰이 없으면 {IDEAL:.0f}배인 {HAND_TURN * IDEAL:.0f} 뉴턴). 따름쇠 무게 {w_f:.2f} 뉴턴"))
    rows.append(K.row("스스로 잠김: 막대를 손으로 밀어도 원판이 안 돎 — 마찰 0.3·0.5 (가장 미끄러운 0.15 로 쳐도) 거꾸로 효율이 0 이하",
                      all(v < 0 for v in eb.values()),
                      "막대 쪽에서 원판을 돌리는 효율 " + ", ".join(f"반지름 {r:g}·마찰 {mu:g}: {v * 100:.0f}퍼센트" for (r, mu), v in eb.items())
                      + f". 벽이 기운 각 {LAM_IN:.1f}도의 기울기 {math.tan(math.radians(LAM_IN)):.3f} 가 마찰 계수 0.15 보다 작아서, 막대를 미는 힘이 벽을 옆으로 미는 몫이 마찰을 못 이겨요"))
    # 8 막대 끼임
    caps = {}
    for mg in MU_LIST:
        for mw in MU_LIST:
            caps[(mg, mw)] = max(jam_ratio(rho, mg, mw) for rho in np.linspace(RA, RB, 17))
    rows.append(K.row(f"막대가 기울어 끼지 않음: 위 안내(기둥) 틈 {C_COL:.1f}, 아래 안내(꼬치) 틈 {C_LOW:.1f} 안에서 두 곳이 닿는 자세를 모두 놓아 보고 힘·돌림힘 균형으로 푼 안내 마찰이 미는 힘보다 작음(0.6 미만). "
                      "도는 기둥의 마찰은 위·아래 두 방향을 모두 놓아 봄",
                      max(caps.values()) < 0.6,
                      "안내 마찰 / 미는 힘 = " + ", ".join(f"안내 {a:g}·홈 벽 {b:g}: {v:.2f}" for (a, b), v in caps.items())
                      + f" (핀이 두 안내 사이에 있어 옆힘이 두 곳에 나뉘어요. 위 안내는 핀에서 {RA:g}~{RB:g} mm 위, 아래 꼬치는 핀에서 {AX[1] - RB - GY:g}~{AX[1] - RA - GY:g} mm 아래)"))
    # 9 핀이 앞으로 빠지지 않음
    psi_t, rho_t = fw[len(fw) // 2]
    f_fwd = follower_solid(rho_t, 0.0, 1.0)
    blocked = _vol(f_fwd, crank_solid(psi_t)) > 0.5 and _vol(f_fwd, low_ring()) > 0.5
    play_f = min(CR0 - F1, LOW_RING0 - F1)
    play_b = F0 - DL1
    free_ = all(_vol(follower_solid(rho_t, 0.0, dz), m_) < 0.01 for dz in (play_f - 0.05, -play_b + 0.05) for m_ in (crank_solid(psi_t), low_ring(), disk_solid(psi_t)))
    hub_cover = min(Polygon(circ(HUB_R, 96)).intersection(affinity.translate(follower_plan(), 0, -rr)).area for rr in np.linspace(RA, RB, 9))
    ring_cover = min(ring2d(*LOW).intersection(affinity.translate(follower_plan(), AX[0], AX[1] - rr)).area for rr in np.linspace(ms["rho_in"], ms["rho_out"], 9))
    engage = DL1 - (PIN0 + play_f)
    rows.append(K.row("핀이 홈에서 앞으로 빠지지 않음: 크랭크 통이 따름쇠 위쪽 틀을, 아래 고리가 막대를 앞에서 막음(앞으로 1 mm 밀면 둘 다에 막힘). 앞으로 가장 많이 놀아도 핀이 홈에 3 mm 가까이 들어 있음",
                      blocked and free_ and hub_cover > 30.0 and ring_cover > 15.0 and engage >= 2.5,
                      f"따름쇠 앞 놀음 {play_f:.1f}(아래 고리)·뒤 놀음 {play_b:.1f}(홈 층) mm, 크랭크까지 {CR0 - F1:.1f}, 크랭크 통이 따름쇠 틀을 덮는 넓이 {hub_cover:.0f} 제곱 mm 이상, "
                      f"아래 고리가 막대를 덮는 넓이 {ring_cover:.0f} 제곱 mm 이상(모든 높이), 핀이 홈 층에 든 깊이 {DL1 - PIN0:.1f} mm(앞으로 가장 놀 때 {engage:.1f})"))
    # 10 앞뒤 쌓기
    bbd = disk_solid(0).bounding_box()
    rows.append(K.row("앞뒤 쌓기: 원판은 뒤 고리 위(2 mm), 핀 끝은 홈 바닥에서 0.5 띄움, 따름쇠는 홈 층 앞 0.5, 크랭크는 따름쇠 앞 0.6, 앞 고리는 크랭크 앞 0.4, 아래 고리는 따름쇠 앞 0.4, 고리 앞으로 꼬치가 0.5 이상 나옴",
                      abs(bbd[2] - RING_T) < 1e-6 and PIN0 - DK1 >= 0.4 and F0 - DL1 >= 0.4 and CR0 - F1 >= 0.5 and LOW_RING0 - F1 >= 0.3
                      and FRONT_RING0 + RING_T <= SK_FRONT - 0.5 and LOW_RING0 + RING_T <= LOW_SK_FRONT - 0.5,
                      f"뒤 고리 0~2, 원판 {bbd[2]:g}~{HEX1:g}(홈 바닥 {DK1:g}, 홈 층 앞 {DL1:g}), 핀 {PIN0:g}~{F0:g}, 따름쇠 {F0:g}~{F1:g}, 크랭크 {CR0:g}~{CR1:g}, "
                      f"앞 고리 {FRONT_RING0:g}~{FRONT_RING0 + RING_T:g}(꼬치 앞끝 {SK_FRONT:g}), 아래 고리 {LOW_RING0:g}~{LOW_RING0 + RING_T:g}(꼬치 앞끝 {LOW_SK_FRONT:g})"))
    # 11 막대·아래 꼬치·뒤판 안
    y_hi, y_lo = AX[1] - ms["rho_in"], AX[1] - ms["rho_out"]
    rod_bot_hi, rod_bot_lo = y_hi - ROD_L, y_lo - ROD_L
    # 핀이 두 끝에 닿았을 때 아래 꼬치와 막대 긴 홈 끝 사이(긴 홈 끝이 먼저 닿으면 나선이 키운 힘이 홈 사이 살에 걸림)
    r_sk = K.SKEWER_D / 2
    g_end = []
    for yp_ in (y_hi, y_lo):
        sl = affinity.translate(low_slot_plan(), AX[0], yp_)
        b_ = sl.bounds
        g_end.append(min(b_[3] - (LOW[1] + r_sk), (LOW[1] - r_sk) - b_[1]))
    rows.append(K.row("막대의 긴 홈은 늘 아래 꼬치를 감싸고, 핀이 홈 끝에 닿아 멈출 때도 꼬치는 긴 홈 끝에 안 닿음(멈추는 곳은 늘 나선 홈 끝), 맨 아래에서도 막대가 바닥판에 안 닿고, 따름쇠 꼭대기는 원판 안",
                      min(g_end) >= 0.5 and rod_bot_lo >= K.BASE_TOP + 2.0 and y_hi + F_TOP <= AX[1] + R and AX[1] + R <= K.BOARD_Y[1],
                      f"핀이 위 끝·아래 끝에서 멈출 때 꼬치와 긴 홈 끝 사이 {g_end[0]:.2f}·{g_end[1]:.2f} mm, 막대 아래 끝 {rod_bot_lo:.1f}~{rod_bot_hi:.1f} mm 높이(바닥판 윗면 {K.BASE_TOP:g}), "
                      f"따름쇠 꼭대기 가장 높게 {y_hi + F_TOP:.1f}(원판 위 끝 {AX[1] + R:g})"))
    # 12 손잡이
    hg, hb = 9e9, 9e9
    tip = HANDLE_BOT + HANDLE_SK
    objs = [axis_skewer(), front_ring(), board_slab(), base_slab(), low_skewer(), low_ring()]
    for k in range(0, 360, 15):
        hx, hy = handle_pos(k)
        finger = mf.Manifold.cylinder(FINGER_LEN, FINGER_D / 2, FINGER_D / 2, 48).translate((hx, hy, tip - FINGER_LEN))
        rho_k = fw[min(len(fw) - 1, k // 3)][1]
        for o in objs + [follower_solid(rho_k)]:
            hg = min(hg, _dist(finger, o, 30.0))
        hb = min(hb, hy - K.BASE_TOP)
    arm_gap = CR0 - F1
    rows.append(K.row("손잡이: 축에서 18 mm 이상, 구멍 깊이 8 mm(막힌 끝 2 mm), 꼬치 끝은 뒤판에서 60 mm 이내, 손가락(지름 16 mm 원기둥이 꼬치 끝 15 mm 를 감쌈)이 다른 부품·뒤판·바닥판에서 12 mm 이상(24자세), 크랭크가 따름쇠보다 앞(0.5 mm 이상 띄움)",
                      HANDLE_R >= 18.0 and HANDLE_DEPTH >= 8.0 and HANDLE_BOT - CR0 >= 2.0 and tip <= 60.0 and hg >= 12.0 and hb >= 12.0 and arm_gap >= 0.5,
                      f"손잡이 구멍이 축에서 {HANDLE_R:g} mm, 깊이 {HANDLE_DEPTH:g}(막힌 끝 {HANDLE_BOT - CR0:g}), 꼬치 끝 뒤판에서 {tip:.1f} mm, 손가락 원기둥과 가장 가까운 것 {hg:.1f} mm, "
                      f"바닥판 위 {hb:.0f} mm, 크랭크 뒷면과 따름쇠 앞면 사이 {arm_gap:.1f} mm"))
    # 13 층 사이 응력: 핀(따름쇠를 핀이 위로 뽑음), 원판 기둥(서서 뽑힘), 크랭크 손잡이 기둥
    f_pin = max(push_force(HAND_N * HANDLE_R, RA, 0.3), HAND_N * HANDLE_R / RA)
    z_c = (PIN0 + DL1 - play_f) / 2              # 핀이 앞으로 가장 놀 때 홈에 닿는 곳 가운데(따름쇠 좌표로)
    pin_st = section_stress(follower_local(), [F0 - 0.2 - 0.4 * i for i in range(int((F0 - z_c) / 0.4))], circ(PIN_R + 0.05, 64),
                            lambda z: f_pin * max(z - z_c, 0.0))
    col_st = section_stress(disk_local(), [DL1 + 0.3 + 0.5 * i for i in range(int((HEX1 - DL1) / 0.5))], circ(COL_R + 0.05, 96),
                            lambda z: HAND_N * (tip - z))
    reac = HAND_N * HANDLE_FREE / HANDLE_DEPTH
    boss_st = section_stress(crank_local(), [HANDLE_BOT + 0.3 + 0.4 * i for i in range(int((ARM0 - HANDLE_BOT) / 0.4))],
                             circ(BOSS_R + 0.05, 64, HANDLE_R, 0.0), lambda z: reac * (z - HANDLE_BOT))
    rows.append(K.row("층 사이 응력 12 메가파스칼 미만: 핀(손잡이를 10 뉴턴으로 세게 돌릴 때 미는 힘), 원판 기둥·크랭크 손잡이 기둥(손잡이 끝을 옆으로 10 뉴턴)",
                      pin_st[0] < 12.0 and col_st[0] < 12.0 and boss_st[0] < 12.0,
                      f"핀: 미는 힘 {f_pin:.0f} 뉴턴, 가장 센 곳 {pin_st[0]:.1f}, 원판 기둥 {col_st[0]:.1f}, 크랭크 손잡이 기둥 {boss_st[0]:.1f} 메가파스칼(입체를 잘라 잰 단면)"))
    # 13b 끝에서 억지로 돌릴 때(손잡이 10 뉴턴): 홈 끝이 핀을 원판 둘레 방향(가로)으로 밀어 멈춤 — 나선이 힘을 키우지 않음
    t10 = HAND_N * HANDLE_R
    es = end_stop(ms)
    f_end = t10 / min(ms["rho_in"], ms["rho_out"])
    pin_end = section_stress(follower_local(), [F0 - 0.2 - 0.4 * i for i in range(int((F0 - z_c) / 0.4))], circ(PIN_R + 0.05, 64),
                             lambda z: f_end * max(z - z_c, 0.0))
    # 육각: 돌림힘을 모서리 셋이 육각 구멍 벽에 맞대어 받는다고 어림(모서리에서 면 가운데까지 팔), 기둥·육각 비틀림(층 사이 미끄럼)
    arm_h = HEX_A / 2 * math.tan(math.pi / 6)
    f_hex = t10 / (3 * arm_h)
    r_o, r_i = HEX_A / 2, K.TURN_D / 2
    tau_hex = t10 * r_o / (math.pi / 2 * (r_o ** 4 - r_i ** 4))
    rows.append(K.row(f"끝에서 억지로 돌릴 때(손잡이 {HAND_N:g} 뉴턴): 홈 끝이 핀을 원판 둘레 방향으로 밀어 멈추므로(멈출 때 미는 방향이 가로에서 몇 도인지 잼) 나선이 힘을 키우지 않음. "
                      "핀 층 사이 응력, 홈 끝 뒤 살 두께, 육각 비틀림이 넉넉함",
                      max(es["ang"]) < 15.0 and pin_end[0] < 12.0 and min(es["back"]) >= 5.0 and tau_hex < 12.0 and f_hex / (HEX1 - CR0) < 20.0,
                      f"멈출 때 홈 끝이 핀을 미는 방향이 가로에서 안쪽 끝 {es['ang'][0]:.1f}도·바깥 끝 {es['ang'][1]:.1f}도, 핀을 옆으로 미는 힘 가장 큼 {f_end:.0f} 뉴턴"
                      f"(돌림힘 {t10:.0f} 뉴턴밀리미터 나누기 반지름 {min(ms['rho_in'], ms['rho_out']):.1f}), 핀 가장 센 곳 {pin_end[0]:.1f} 메가파스칼, "
                      f"홈 끝 뒤로 이어진 살(미는 방향으로 잰 길이) 안쪽 {es['back'][0]:.1f}·바깥 {es['back'][1]:.1f} mm, "
                      f"육각 모서리 하나가 받는 힘 {f_hex:.0f} 뉴턴(맞댄 길이 {HEX1 - CR0:g} mm, 1 mm 마다 {f_hex / (HEX1 - CR0):.0f}), 육각 비틀림 {tau_hex:.1f} 메가파스칼"))
    # 13c 막대를 잡은 채 돌릴 때: 나선이 키운 힘이 홈 사이 살과 핀에 걸림 — 둘 다 견디고, 상한다면 싼 핀이 먼저
    t_w = wall_thickness()[0]
    rows_w = {}
    for hn in (HAND_TURN, HAND_N):
        for mu in MU_LIST:
            pf_ = push_force(hn * HANDLE_R, RA, mu)
            pst = section_stress(follower_local(), [F0 - 0.2 - 0.4 * i for i in range(int((F0 - z_c) / 0.4))], circ(PIN_R + 0.05, 64),
                                 lambda z, pf_=pf_: pf_ * max(z - z_c, 0.0))[0]
            rows_w[(hn, mu)] = (pf_, wall_root_stress(pf_, t_w), pst)
    f0_ = HAND_N * IDEAL
    rows.append(K.row(f"막대를 잡은 채 손잡이를 돌릴 때(마찰 0.3·0.5, 손 3·10 뉴턴): 나선이 키운 힘을 홈 사이 살(두께 {t_w:.2f}, 밑동이 층 사이)이 견디고(12 메가파스칼 미만), "
                      "세워 뽑은 핀은 10 메가파스칼 아래로 여유를 둠",
                      max(v[1] for v in rows_w.values()) < 12.0 and max(v[2] for v in rows_w.values()) < 10.0,
                      ", ".join(f"손 {hn:g}·마찰 {mu:g}: 미는 힘 {v[0]:.0f} 뉴턴, 살 밑동 {v[1]:.1f}, 핀 {v[2]:.1f}" for (hn, mu), v in rows_w.items())
                      + f" 메가파스칼. 살 밑동은 핀 힘이 핀 높이의 원주율배 너비로 퍼진다고 어림(긴 외팔 판). 마찰이 전혀 없으면 손 10 뉴턴이 {f0_:.0f} 뉴턴이 되어 못 견뎌서 학생 글에 막대를 잡고 세게 돌리지 말라고 적음"))
    # 14 조립 경로
    sk_ax = axis_skewer()
    psi0, rho0 = fw[0]
    d0 = disk_solid(psi0)
    f0 = follower_solid(rho0)
    p1 = max(_vol(disk_solid(psi0).translate((0, 0, dz)), sk_ax) for dz in (40.0, 25.0, 10.0, 0.0))
    sk_lo = low_skewer()
    p3 = max(_vol(sk_lo.translate((0, 0, -dz)), d0) for dz in (30.0, 15.0, 5.0, 0.0))      # 아래 꼬치를 뒤에서 꽂음
    p2 = 0.0
    for dz in (40.0, 30.0, 20.0, 12.0, 8.0, 4.0, 2.0, 1.0, 0.0):
        fz = f0.translate((0, 0, dz))
        p2 = max(p2, _vol(fz, d0), _vol(fz, sk_ax), _vol(fz, sk_lo))
    p2 = max([p2] + [_vol(low_ring().translate((0, 0, dz)), m_) for dz in (10.0, 3.0, 0.0) for m_ in (f0, sk_lo)])
    p4 = 0.0
    for dz in (30.0, 15.0, 5.0, 0.0):
        cz = crank_solid(psi0).translate((0, 0, dz))
        p4 = max(p4, _vol(cz, d0), _vol(cz, f0), _vol(cz, sk_ax))
    p5 = max(_vol(handle_solid(psi0).translate((0, 0, dz)), m_) for dz in (30.0, 10.0, 0.0) for m_ in (crank_solid(psi0), f0, d0, front_ring()))
    # 핀이 홈에 들어가는 자리: 핀을 기둥 아래 홈 가운데에 놓으면 들어감
    seat = _feasible(psi0, np.array([rho0]), 0.0)[0]
    pmax = max(p1, p2, p3, p4, p5)
    rows.append(K.row("조립 순서가 입체 경로로 됨: ① 원판을 꼬치에 ② 아래 꼬치를 뒤에서 ③ 따름쇠를 앞에서 기둥과 아래 꼬치에 씌우며 핀을 홈에, 아래 고리 ④ 크랭크 ⑤ 손잡이",
                      pmax < 0.01 and seat,
                      f"경로를 따라 겹친 부피 가장 큼 {pmax:.4f} 세제곱 mm (원판 {p1:.3f}, 아래 꼬치 {p3:.3f}, 따름쇠와 아래 고리 {p2:.3f}, 크랭크 {p4:.3f}, 손잡이 {p5:.3f})"))
    # 15 살 두께
    wt_, hub_, rim_ = wall_thickness()
    walls = {"홈 사이 살": wt_, "축 통": hub_, "테두리": rim_, "원판 판": DK1 - DK0, "원판 기둥": COL_R - K.TURN_D / 2,
             "육각": HEX_A / 2 - K.TURN_D / 2, "따름쇠 틀 옆": FW - SLOT_HW, "핀과 긴 구멍 사이": SLOT_LO - PIN_R, "긴 구멍 위": F_TOP - SLOT_HI,
             "따름쇠 두께": F1 - F0, "막대 긴 홈 옆": ROD_HW - LSLOT_HW, "막대 긴 홈 아래 끝": ROD_L + LSLOT_A - LSLOT_HW,
             "크랭크 통": HUB_R - (HEX_A + 0.3) / 2 / math.cos(math.pi / 6), "크랭크 손잡이 기둥": BOSS_R - K.FIT_D / 2,
             "손잡이 구멍 막힌 끝": HANDLE_BOT - CR0, "크랭크 육각 구멍 위": CR1 - POCKET1}
    rows.append(K.row("살 두께 2 mm 이상(홈 사이 살은 홈 층을 잘라 잰 값)", min(walls.values()) >= 2.0 - 1e-9,
                      ", ".join(f"{k} {v:.2f}" for k, v in walls.items()) + " mm"))
    # 16 STL·출력
    wt = {p["file"]: _watertight(p["make"]()) for p in PARTS}
    sizes = {}
    for p in PARTS:
        bb = p["make"]().bounding_box()
        sizes[p["file"]] = max(bb[3] - bb[0], bb[4] - bb[1])
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄), 256 mm 출력판 안", all(wt.values()) and all(v <= K.BED - 6 for v in sizes.values()),
                      ", ".join(f"{k.replace('099-', '').replace('.stl', '')} {'예' if v else '아니오'}({sizes[k]:.0f} mm)" for k, v in wt.items())))
    br = {p["file"]: bridge_span(p["make"]) for p in PARTS}
    rows.append(K.row("받침 없이 뽑힘: 층마다 아래 층 밖으로 나온 부분(공중에 걸친 다리)의 가장 넓은 폭이 10 mm 이하(입체를 0.4 mm 마다 잘라 잼)",
                      all(v[0] <= 10.0 for v in br.values()),
                      ", ".join(f"{k.replace('099-', '').replace('.stl', '')} {v[0]:.1f} mm(높이 {v[1]:.1f})" for k, v in br.items())
                      + " — 크랭크 손잡이 구멍 막힌 끝이 다리예요"))
    # 17 꼬치
    lens_ok = all(s_["len"] % 5 == 0 for s_ in SKEWERS)
    over = max(SK_FRONT, LOW_SK_FRONT, tip)
    rows.append(K.row("꼬치 길이 5 mm 단위, 뒤판에서 앞으로 내민 길이 60 mm 이내(힘 받는 꼬치는 40 이내)", lens_ok and over <= 60.0 and SK_FRONT <= 40.0 and LOW_SK_FRONT <= 40.0,
                      f"축 꼬치 {AX_SK} mm(앞 {SK_FRONT:g}), 아래 꼬치 {LOW_SK} mm(앞 {LOW_SK_FRONT:g}), 손잡이 {HANDLE_SK} mm(구멍 속 {HANDLE_DEPTH:g}, 끝이 뒤판에서 {tip:g})"))
    # 18 학생 글
    bad = [s for s in ("→", "↔", "×", "÷", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤") if any(s in t for t in [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"])]
    rows.append(K.row("학생 글에 화살표·곱셈·지름 기호·세제곱·퍼센트 같은 기호가 없음", not bad, "없음" if not bad else f"있음: {bad}"))
    return rows


# ═════════════════ 그림 ═════════════════
C_DISC = ("#cfe5ff", "#1d4ed8")      # 원판: 파랑
C_GROOVE = ("#ffffff", "#1d4ed8")
C_CRANK = ("#e9d5ff", "#7e22ce")     # 크랭크: 보라
C_SK = ("#d9b47a", "#6b4f2a")
C_RING = ("#dbe3ec", "#64748b")
PSI_FIG = 520.0                       # 그림 자세: 원판 1.44바퀴(모델 t = 1 장면 근처, 이송 중)


def fig_pose():
    fw = simulate()["fwd"]
    ps = [p for p, _ in fw]
    rs = [r for _, r in fw]
    return PSI_FIG, float(np.interp(PSI_FIG, ps, rs))


def disk2d(psi):
    return affinity.translate(affinity.rotate(circ(R, 256), psi, origin=(0, 0)), *AX)


def groove2d(psi):
    return affinity.translate(affinity.rotate(groove_plan(), psi, origin=(0, 0)), *AX)


def crank2d(psi):
    g = crank_arm_plan().difference(K.turn_hole(0, 0)).difference(K.fit_hole(HANDLE_R, 0))
    return affinity.translate(affinity.rotate(g, psi, origin=(0, 0)), *AX)


def follower2d(rho):
    return affinity.translate(follower_plan(), AX[0], AX[1] - rho)


def ring2d(x, y):
    return circ(K.RING_OD / 2, 48, x, y).difference(circ(K.RING_D / 2, 32, x, y))


def side_sec(m):
    """x = 0 세로면으로 자른 모습: 가로 = 앞뒤 z(오른쪽이 앞), 세로 = y"""
    return K.D.man_slice(m.rotate((0.0, 90.0, 0.0)), 0.0)


def _front_view(f, psi, rho, label=True):
    f.path(disk2d(psi), C_DISC[0], C_DISC[1], 1.2, 0.9)
    f.path(groove2d(psi), C_GROOVE[0], C_GROOVE[1], 0.6, 1.0)
    f.path(circ(COL_R, 64, *AX), "#bcd7fb", C_DISC[1], 0.9)
    f.printed(follower2d(rho), 0.85)
    f.path(circ(PIN_R, 48, AX[0], AX[1] - rho), "#f59e0b", "#b45309", 1.0, 1.0, "2 1.5")
    f.path(crank2d(psi), C_CRANK[0], C_CRANK[1], 1.2, 0.9)
    hx, hy = handle_pos(psi)
    f.path(circ(K.SKEWER_D / 2 + 0.3, 32, hx, hy), C_SK[0], C_SK[1], 1.2)
    f.path(ring2d(*AX), C_RING[0], C_RING[1], 1.0)
    f.path(ring2d(*LOW), C_RING[0], C_RING[1], 1.0)


def draw():
    out = []
    psi, rho = fig_pose()
    # ───────── 조립 그림 ─────────
    f = K.Fig(960, 1120)
    sc = 4.0
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 가운데를 세로로 자른 모습(오른쪽)", "h", "start", px=True)
    ox_, oy_ = 310, 70 + 198 * sc
    f.at(ox_, oy_, sc)
    f.board(cols=("E", "Q"), rows=(1, 15))
    _front_view(f, psi, rho)
    f.skewer_end(*AX, name=AX_H, dy=-12.0)
    f.skewer_end(*LOW, name=LOW_H, dy=-9.0)
    f.arc_arrow(AX[0], AX[1], 56.0, 200, 250)
    f.text(AX[0] - 50, AX[1] - 52, "돌리는 쪽", "s", "end")
    f.line(AX[0] + 22, AX[1] - rho - 30, AX[0] + 22, AX[1] - rho - 46, "arr", False, True)
    f.text(AX[0] + 25, AX[1] - rho - 40, "한 바퀴에 8 mm", "s", "start")
    f.label(AX[0] - 30, AX[1] + 30, -66, 192, "나선 홈 원판(파랑)", "start")
    f.label(AX[0] - FW + 1.5, AX[1] - rho + (SLOT_LO + SLOT_HI) / 2, -66, 184, "따름쇠(주황 빗금): 긴 구멍이 가운데 기둥을 감싸요", "start")
    f.label(handle_pos(psi)[0], handle_pos(psi)[1], 20, 192, "크랭크(보라)와 손잡이 꼬치", "start")
    f.label(AX[0], AX[1] - rho, 40, 98, "핀(홈 안에 들어 있어요)", "start")
    f.label(-ROD_HW, GY - 8.0, -66, 36, f"아래 안내(막대 긴 홈 + {LOW_H} 꼬치)", "start")
    # 옆 자름면
    s2 = sc
    x0 = 650
    f.text(x0 - 30, 70, "가운데 세로 자름면(오른쪽이 앞)", "t", "start", px=True)
    f.at(x0, oy_, s2)

    def sec(m):
        return side_sec(m)
    f.path(box(-K.BOARD_T, 10.0, 0.0, 172.0), "#e8d3b0", "#9a7b4f", 1.0)
    for g_ in _slices(sec(disk_solid(psi))):
        f.path(g_, C_DISC[0], C_DISC[1], 1.0)
    for g_ in _slices(sec(follower_solid(rho))):
        f.printed(g_, 0.95)
    for g_ in _slices(sec(crank_solid(90.0))):
        f.path(g_, C_CRANK[0], C_CRANK[1], 1.0)
    f.path(sec(axis_skewer()), C_SK[0], C_SK[1], 0.8)
    f.path(sec(low_skewer()), C_SK[0], C_SK[1], 0.8)
    f.path(sec(handle_solid(90.0)), C_SK[0], C_SK[1], 0.8)
    for g_ in _slices(sec(back_ring())) + _slices(sec(front_ring())) + _slices(sec(low_ring())):
        f.path(g_, C_RING[0], C_RING[1], 0.8)
    f.label(-3.0, 150.0, -4, 188, "뒤판", "start", "s")
    f.label((DK0 + DK1) / 2, 165.0, 8, 182, "원판", "start", "s")
    f.label((DK1 + DL1) / 2, 158.0, 16, 175, "홈 층", "start", "s")
    f.label((CR0 + CR1) / 2, 132.0, 40, 152, "크랭크", "start", "s")
    f.label(44.0, AX[1] + HANDLE_R, 46, 166, "손잡이 꼬치", "start", "s")
    f.label((FRONT_RING0 + FRONT_RING0 + RING_T) / 2, AX[1] - 4.0, 40, 126, "앞 고리", "start", "s")
    f.label((PIN0 + F0) / 2, AX[1] - rho, 40, 86, "핀이 홈에", "start", "s")
    f.label((F0 + F1) / 2, AX[1] - rho - 25, 40, 70, "따름쇠", "start", "s")
    f.label(LOW_RING0 + RING_T / 2, GY + 4.0, 36, 54, f"아래 고리({LOW_H} 꼬치)", "start", "s")
    y_note = oy_ - 3 * sc + 56
    K.notes(f, y_note, [
        "파랑 = 나선 홈 원판(하얀 소용돌이 = 홈), 주황 빗금 = 따름쇠(핀·긴 구멍 틀·긴 홈 난 막대 한 몸), 보라 = 크랭크, 회색 동그라미 = 멈춤 고리, 갈색 = 꼬치.",
        f"갈색 동그라미 = 꼬치 끝(파란 글자 = 꽂는 구멍): 원판 축 {AX_H}(40 mm), 아래 안내 {LOW_H}({LOW_SK} mm), 손잡이(40 mm, 크랭크 끝).",
        "원판을 시계 반대 방향으로 한 바퀴 돌리면 핀이 든 홈이 8 mm 바깥으로 밀려 막대가 8 mm 내려가요. 4바퀴면 32 mm, 홈 끝에 닿으면 멈춰요.",
        f"따름쇠는 위(가운데 기둥)와 아래({LOW_H} 꼬치) 두 곳에서 잡혀 위아래로만 움직여요. 크랭크와 아래 고리가 따름쇠 앞을 덮어 핀이 빠지지 않아요.",
    ], x=20)
    f.h = y_note + 4 * 18 + 24
    out.append(f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림"))
    out.append(draw_parts())
    out.append(draw_steps())
    return out


def draw_parts():
    f = K.Fig(960, 1040)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(모두 {sum(p['count'] for p in PARTS)}개)와 꼬치 자르기 표", "h", "start", px=True)
    # ① 원판
    s1 = 3.3
    f.text(20, 58, "① 나선 홈 원판 1개 (뒷면이 바닥, 홈이 위로)", "t", "start", px=True)
    f.at(200, 90 + s1 * R + 40, s1)
    f.path(circ(R, 256), C_DISC[0], C_DISC[1], 1.2)
    f.path(groove_plan(), C_GROOVE[0], C_GROOVE[1], 0.7)
    f.path(K.hex_shape(0, 0, HEX_A, 0), "#bcd7fb", C_DISC[1], 1.0)
    f.path(circ(K.TURN_D / 2, 48), "#ffffff", C_DISC[1], 0.9)
    f.dimension(-R, -R - 5, R, -R - 5, f"지름 {2 * R:g}", (0, 13))
    p_ = center_pt(2 * math.pi * 1.25)
    q_ = center_pt(2 * math.pi * 2.25)
    f.line(p_[0], p_[1], q_[0], q_[1], "dim", True, True)
    f.label(q_[0], q_[1], 40, 58, f"나선 한 칸 {P:g}", "start", "s")
    f.label(*center_pt(2 * math.pi * 3.6), 44, 48, f"홈 너비 {GW:g}, 살 {P - GW:.1f}", "start", "s")
    f.label(*center_pt(0.0), -48, 62, "홈 안쪽 끝(막혀 있어요)", "start", "s")
    f.label(*center_pt(2 * math.pi * NT), 53, -38, "홈 바깥 끝(막혀 있어요)", "start", "s")
    f.text(200, 90 + 2 * s1 * R + 92, f"높이 {HEX1 - DK0:g}: 판 {DK1 - DK0:g} + 홈 층 {DL1 - DK1:g} + 기둥 {CR0 - DL1:.1f} + 육각 {HEX1 - CR0:g}(마주 보는 변 {HEX_A:g})", "s", px=True)
    # ② 따름쇠
    s2 = 2.7
    f.text(560, 58, "② 따름쇠 1개 (앞면이 바닥, 핀이 위로)", "t", "start", px=True)
    f.at(680, 90 + s2 * F_TOP + 10, s2)
    f.printed(follower_plan(), 0.95)
    f.path(circ(PIN_R, 48), "#f59e0b", "#b45309", 1.0)
    f.dimension(-FW, F_TOP + 4, FW, F_TOP + 4, f"{2 * FW:g}", (0, -5))
    f.dimension(FW + 5, 0.0, FW + 5, -ROD_L, "", (0, 0))
    f.text(FW + 7, -30, f"핀에서 막대 끝 {ROD_L:g}", "s", "start")
    f.label(0.0, (SLOT_LO + SLOT_HI) / 2, FW + 8, 34, f"긴 구멍 폭 {2 * SLOT_HW:g}(기둥 {2 * COL_R:g})", "start", "s")
    f.label(0.0, 0.0, -FW - 8, -6, f"핀 지름 {PIN_D:g}, 높이 {F0 - PIN0:g}", "end", "s")
    f.label(0.0, (LSLOT_A + LSLOT_B) / 2 - 8, -FW - 8, -34, f"막대 긴 홈 폭 {2 * LSLOT_HW:.1f}", "end", "s")
    f.label(-ROD_HW, -50, -FW - 8, -50, f"막대 너비 {2 * ROD_HW:g}", "end", "s")
    f.text(680, 90 + s2 * (F_TOP + ROD_L) + 40, f"두께 {F1 - F0:g} mm", "s", px=True)
    # ③ 크랭크
    s3 = 3.2
    y3 = 600
    f.text(20, y3, "③ 크랭크 1개 (앞면이 바닥)", "t", "start", px=True)
    f.at(110, y3 + 70, s3)
    f.path(crank_arm_plan(), C_CRANK[0], C_CRANK[1], 1.2)
    f.path(K.hex_shape(0, 0, HEX_A + 0.3, 0), "#ffffff", C_CRANK[1], 0.9, 1.0, "3 2")
    f.path(circ(K.TURN_D / 2, 48), "#ffffff", C_CRANK[1], 0.9)
    f.path(circ(K.FIT_D / 2, 48, HANDLE_R, 0), "#ffffff", C_CRANK[1], 0.9)
    f.dimension(0, -HUB_R - 4, HANDLE_R, -HUB_R - 4, f"축에서 손잡이 구멍 {HANDLE_R:g}", (0, 13))
    f.text(110, y3 + 150, f"두께 팔 {CR1 - ARM0:g}, 가운데·손잡이 기둥 {CR1 - CR0:g}. 육각 구멍 깊이 {POCKET1 - CR0:.1f}, 손잡이 구멍 깊이 {HANDLE_DEPTH:g}", "s", "start", px=True)
    # 꼬치 표
    x0, y0 = 30, 830
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 30 + 40 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개" + (f": {', '.join(sk['at'])} 구멍" if sk["at"] else ": 크랭크 끝의 작은 구멍"), "t", "start", px=True)
        f.text(x0 + 8, yy + 17, sk["use"], "s", "start", px=True)
    x1 = 520
    f.text(x1, y0 + 30, f"멈춤 고리(공용) 얇은 것 2 mm: {RINGS[2]}개(원판 뒤 1, 크랭크 앞 1, {LOW_H} 꼬치 끝 1)", "t", "start", px=True)
    f.text(x1, y0 + 52, f"두꺼운 것 4 mm: {RINGS[4]}개. 더 살 것: 없음.", "t", "start", px=True)
    f.text(x1, y0 + 74, f"모두 256 mm 출력판 안에 들어가요(가장 긴 따름쇠 {F_TOP + ROD_L:g} mm).", "s", "start", px=True)
    f.h = y0 + 30 + 40 * len(SKEWERS) + 24
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    psi, rho = fig_pose()
    dk = disk2d(psi).difference(groove2d(psi))
    fl = follower2d(rho)
    ck = crank2d(psi)
    hx, hy = handle_pos(psi)
    hd = circ(K.SKEWER_D / 2 + 0.6, 32, hx, hy)
    rg = ring2d(*AX)
    lr = ring2d(*LOW)
    st_title = "꼬치 옆모습(왼쪽이 뒤판, 오른쪽이 앞)"
    base = [("뒤판", K.BOARD_T, "board")]
    steps = [
        dict(cap=f"꼬치를 표대로 잘라요(40 mm 2개, {LOW_SK} mm 1개). 무대를 세워 놓아요.", text=[(0.0, 100.0, "뒤판이 앞을 봐요")]),
        dict(cap=f"{AX_H} 구멍에 40 mm 꼬치를 꽂고(앞으로 32 mm), 얇은 고리 1개를 뒤판까지 밀어요.", sk=[AX_H], new=[rg],
             stack=base + [("고리2", RING_T, "ring")], stack_title=st_title),
        dict(cap="나선 홈 원판을 홈이 앞으로 오게 꼬치에 끼워 고리까지 밀어요.", new=[dk], old=[rg], sk_old=[AX_H],
             stack=base + [("고리2", RING_T, "ring"), ("원판", HEX1 - DK0, "new")], stack_title=st_title),
        dict(cap=f"원판 바로 아래 {LOW_H} 구멍에 {LOW_SK} mm 꼬치를 뒤에서 꽂아요(앞으로 {LOW_SK_FRONT:g} mm).", old=[dk], sk=[LOW_H], sk_old=[AX_H]),
        dict(cap=f"따름쇠를 기둥과 {LOW_H} 꼬치에 씌우며 핀을 홈에 넣고, {LOW_H} 꼬치 앞끝에 얇은 고리를 끼워요.", new=[fl, lr], old=[dk], sk_old=[AX_H, LOW_H],
             text=[(AX[0] + 12, AX[1] - rho - 4, "핀")],
             stack=base + [("", F0, "gap"), ("따름쇠", F1 - F0, "new"), ("", RING_GAP, "gap"), ("고리2", RING_T, "ring")],
             stack_title=f"{LOW_H} 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap="크랭크를 기둥 끝 육각에 끼우고 꼬치 앞끝에 얇은 고리를 끼워요.", new=[ck, rg], old=[dk, fl, lr], sk_old=[AX_H, LOW_H],
             stack=base + [("고리2", RING_T, "ring"), ("원판", HEX1 - DK0, "old"), ("크랭크", CR1 - HEX1, "new"), ("", RING_GAP, "gap"), ("고리2", RING_T, "ring")],
             stack_title=f"{AX_H} 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap="40 mm 꼬치를 크랭크 끝 구멍에 바닥에 닿을 때까지 꽂아요. 손잡이예요.", new=[hd], old=[dk, fl, ck, lr, rg], sk_old=[AX_H, LOW_H]),
        dict(cap="시계 반대로 돌리면 한 바퀴에 8 mm 내려가요. 끝에서 멈추면 거꾸로 돌려요.", old=[dk, fl, ck, hd, lr, rg], sk_old=[AX_H, LOW_H],
             spin=[(AX[0], AX[1], 56.0, 200, 250)], arrows=[(AX[0] + 26, AX[1] - rho - 20, AX[0] + 26, AX[1] - rho - 36)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("E", "Q"), rows=(1, 15), turn=0, per_row=4, pw=260,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    psi, rho = fig_pose()
    return dict(
        turn=0,
        view=dict(az=-32, el=16, zoom=1.15),
        steps=[
            dict(text=f"무대는 세워서 써요. 뒤판이 앞을 보고 바닥판이 아래에 깔려 있어요. 꼬치를 표대로 잘라요: 40 mm 2개, {LOW_SK} mm 1개예요.", add=[]),
            dict(text=f"40 mm 꼬치를 뒤에서 {AX_H} 구멍에 꼭 끼워요. 앞으로 32 mm 나와요. 얇은 고리 1개를 꼬치에 끼워 뒤판까지 밀어요.",
                 add=[dict(kind="skewer", len=AX_SK, at=AX_H, solid=axis_skewer()), dict(kind="ring", t=2, solid=back_ring())]),
            dict(text="나선 홈 원판을 홈이 앞으로 오게 꼬치에 끼워 고리까지 밀어요. 원판이 가볍게 돌아야 해요.",
                 add=[dict(kind="print", file="099-disk.stl", solid=disk_solid(psi))]),
            dict(text=f"{LOW_SK} mm 꼬치를 뒤에서 {LOW_H} 구멍에 꼭 끼워요. 원판 바로 아래이고, 앞으로 {LOW_SK_FRONT:g} mm 나와요.",
                 add=[dict(kind="skewer", len=LOW_SK, at=LOW_H, solid=low_skewer())]),
            dict(text=f"따름쇠를 앞에서 씌워요. 위쪽 긴 구멍은 가운데 기둥에, 막대의 긴 홈은 {LOW_H} 꼬치에 끼우고 핀을 기둥 아래 홈에 넣어요. "
                      f"핀이 안 맞으면 원판을 조금 돌려요. {LOW_H} 꼬치 앞끝에 얇은 고리를 끼워요.",
                 add=[dict(kind="print", file="099-follower.stl", solid=follower_solid(rho)), dict(kind="ring", t=2, solid=low_ring())]),
            dict(text="크랭크(손잡이를 단 짧은 팔)의 육각 구멍을 기둥 끝 육각에 끼워요. 크랭크가 따름쇠 앞을 덮어 핀이 빠지지 않아요. 꼬치 앞끝에 얇은 고리를 끼워요(가운데 꼬치).",
                 add=[dict(kind="print", file="099-crank.stl", solid=crank_solid(psi)), dict(kind="ring", t=2, solid=front_ring())]),
            dict(text="40 mm 꼬치를 크랭크 끝의 작은 구멍에 바닥에 닿을 때까지 꽂아요. 손잡이예요.",
                 add=[dict(kind="skewer", len=HANDLE_SK, solid=handle_solid(psi))]),
            dict(text=f"손잡이를 시계 반대 방향으로 돌리면 한 바퀴에 막대가 8 mm 내려가요. 4바퀴쯤에서 홈 끝에 닿아 멈추면 거꾸로 돌려 되돌려요. "
                      f"방향을 바꾸면 처음 {IDLE_DEG:.0f}도쯤은 핀이 홈 틈을 건너느라 막대가 서 있어요.", add=[]),
        ])
