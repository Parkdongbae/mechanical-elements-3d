# 092 보통의 크랭크 운동(구멍판 방식) — 크랭크 바퀴 · 연결봉 · 미끄럼 블록(한 몸 핀) · 꼬치 안내
# 3D 모델 src/mm507/models/m092.ts, 키트 src/mm507/kit/k092.ts, 설계표 docs/mm507-sheets/092.md. 좌표 mm = 모델 × 50 이 원칙이지만 이 번호는 줄여 만들었어요.
#   x 오른쪽 +, y 위 +(책상 0), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z −6~0).
# 원리(모델과 같음): 바퀴의 크랭크 핀(축에서 20 mm)과 미끄럼 블록의 핀을 곧은 연결봉(핀 사이 68 mm = 크랭크의 3.4배)이 이어요.
#   바퀴가 한 바퀴 돌면 블록이 곧은 줄을 따라 한 번 왕복하고, 왕복 거리는 크랭크 반지름의 2배(40 mm)예요. 블록 줄은 축과 같은 높이(치우침 없음).
# 출력으로 바꾼 곳:
#   · 모델의 ㄷ자 안내틀(위아래 가로대) 대신, 블록이 긴 홈으로 꼬치 둘(M8·Q8)에 꿰어 곧게 미끄러져요(089 의 밸브 막대와 같은 방식).
#     블록은 바퀴와 같은 높이 층에, 연결봉은 그 앞 층에 있어요(모델과 같은 앞뒤 순서).
#   · 블록의 핀은 블록과 한 몸(꼬치·고리 없이 연결봉 눈이 끼워지고 고리만 얹어요). 바퀴의 크랭크 핀은 손잡이 꼬치 하나가 겸해요(바퀴 돋을에 꼭 끼움).
#   · 크기: 모델(크랭크 25.5, 연결봉 87, 바퀴 반지름 42.5)을 뒤판 폭(230 mm)에 맞게 줄였어요(크랭크 20, 연결봉 68, 바퀴 30. 비율 3.4 는 그대로).
import math
from functools import lru_cache

import core as K
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

NO = 92
NAME = "보통의 크랭크 운동"
MODEL = "m092"

DEG = math.pi / 180

# ── 모델 값(×50)과 설계표 ──
MODEL_CRANK, MODEL_ROD, MODEL_R = 0.51 * 50, 1.74 * 50, 0.85 * 50     # 25.5, 87, 42.5
SHEET_TILT = 17.0                  # 설계표: 연결봉 기울기 최대 17도
SHEET_RATIO = 3.4                  # 설계표: 연결봉 길이 = 크랭크의 3.4배

# ── 줄인 치수 ──
E = 20.0                           # 크랭크 반지름(축 ~ 크랭크 핀)
L = 68.0                           # 연결봉 핀 사이 길이(= 3.4 × E)
R_W = 30.0                         # 바퀴 바깥 반지름

# ── 구멍판 위 자리 ──
AX_H, GA_H, GB_H = "C8", "M8", "Q8"
AX, GA, GB = K.hole(AX_H), K.hole(GA_H), K.hole(GB_H)     # (−80, 90), (20, 90), (60, 90)
AY = AX[1]

# ── 바퀴 ──
T_W = 4.0                          # 바퀴 판 두께
T_B = 6.0                          # 블록 판 두께(연결봉이 앞에서 미는 높이를 줄이려 두껍게)
R_RI = 25.0                        # 테 안쪽 반지름
R_HUB = 9.0                        # 판 속 허브 살 반지름
HUB_R = 5.5                        # 앞으로 솟은 허브(꼬치를 감싸는 통) 바깥 반지름
SPOKE_W = 6.0                      # 살 폭(살 6개)
R_BOSS = 5.5                       # 크랭크 돋을 반지름(손잡이 꼬치 구멍 둘레)
H_BOSS = 8.5                       # 바퀴 돋을이 판 위로 솟은 높이(연결봉이 그 위에 얹혀요)
H_BOSS_B = 7.5                     # 블록 돋을이 판 위로 솟은 높이(윗면이 바퀴 돋을 윗면과 같아 연결봉이 반듯이 누워요)
FLOOR_T = 1.2                      # 손잡이 꼬치 구멍의 막힌 바닥 두께(꼬치가 더 못 들어가게. 바닥이 없으면 꼬치 끝이 뒤판 구멍에 빠져요)

# ── 미끄럼 블록 ──
BW = 8.0                           # 블록 반폭(폭 16)
R_BB = 4.5                         # 핀 받침 돋을 반지름
SLOT_MARGIN = 1.5                  # 홈 끝 ~ 꼬치 겉 여유(제일 가까울 때)
END_WALL = 2.5                     # 홈 끝 ~ 블록 끝
PIN_H = 7.0                        # 핀이 돋을 위로 솟은 높이
PIN_D = K.SKEWER_D                 # 블록 한 몸 핀 지름(꼬치와 같음: 고리가 꼬치에 끼는 것과 똑같이 끼어요. 고리 구멍은 꼬치+0.15)

# ── 연결봉 ──
ROD_HW = 7.0                       # 연결봉 반폭(폭 14)
T_ROD = 4.0

# ── 앞뒤(z) 쌓기(뒤판 앞면 0) ──
Z_PL = 0.5                         # 블록 판 뒷면(뒤판과 0.5 mm 띄움)
Z_PW = 1.5                         # 바퀴 뒷면(뒤판과 1.5 mm 띄움: 바퀴가 꼬치 둘레 기울어도 테가 뒤판에 안 닿게)
HUB_TOP = 11.5                     # 허브 앞끝(꼬치를 감싸는 길이 = 앞끝 - 바퀴 뒷면 = 10 mm)
assert abs((Z_PL + T_B + H_BOSS_B) - (Z_PW + T_W + H_BOSS)) < 1e-9     # 블록·바퀴 돋을 윗면이 같음
Z_BOSS_TOP = Z_PW + T_W + H_BOSS   # 14.0 돋을 윗면(바퀴·블록 같음)
Z_RING_AX = HUB_TOP + 0.5          # 12.0 바퀴 축 고리 뒷면
Z_RING_A = Z_PL + T_B + 0.5        # 7.0 안내 고리 뒷면
Z_ROD = Z_BOSS_TOP + 0.5           # 14.5 연결봉 뒷면
Z_ROD_TOP = Z_ROD + T_ROD          # 18.5
Z_RING_T = Z_ROD_TOP + 0.5         # 19.0 위 고리 뒷면(손잡이 꼬치·블록 핀)
Z_PIN_TOP = Z_BOSS_TOP + PIN_H     # 21.0 블록 핀 끝
SK_Z0 = -6.0                       # 꼬치 뒤끝(뒤판 뒷면과 나란히)
SK_LEN = 15                        # 안내 꼬치(앞 끝 9)
SK_AX_LEN = 20                     # 축 꼬치(앞 끝 14)
KNOB_Z0 = Z_PW + FLOOR_T           # 2.7 손잡이 꼬치 뒤끝(돋을 구멍 바닥에 닿음)
SK_KNOB = 50
KNOB_Z1 = KNOB_Z0 + SK_KNOB        # 52.7

# ── 블록 움직임 범위 ──
PX_MAX = AX[0] + E + L             # 8   (블록 핀이 가장 오른쪽)
PX_MIN = AX[0] - E + L             # −32 (가장 왼쪽)
HW = K.TURN_D / 2
S0 = (GA[0] - PX_MAX) - HW - SLOT_MARGIN       # 홈 시작(핀에서)
S1 = (GB[0] - PX_MIN) + HW + SLOT_MARGIN       # 홈 끝
BLK_END = S1 + END_WALL

# ── 무게·힘 ──
RHO = 1.24e-3                      # PLA g/mm³
FILL = 0.55
G_ACC = 9.81e-3                    # N/g
MU_LIST = (0.3, 0.5)
HAND_N = 10.0                      # 손잡이 꼬치 끝을 옆으로 미는 힘
TOL_V = 0.01
FINGER_D, FINGER_LEN = 16.0, 15.0
DZ_PITCH = (Z_ROD + T_ROD / 2) - (Z_PL + T_B / 2)   # 연결봉 힘이 블록 가운데 층에서 떠 있는 높이 13

LOCK_MU_MIN = 0.7                  # 끼임: 잠김 한계 마찰 계수가 이 값(마찰 0.5 의 1.4배) 이상이어야 함
SKEWERS = [
    dict(len=SK_AX_LEN, count=1, use=f"바퀴 축({AX_H}) — 바퀴 가운데 허브(꼬치를 감싸는 10 mm 통) 앞까지 닿아야 해서 더 길어요", at=[AX_H]),
    dict(len=SK_LEN, count=2, use=f"안내 꼬치 둘({GA_H}, {GB_H})", at=[GA_H, GB_H]),
    dict(len=SK_KNOB, count=1, use="손잡이이자 크랭크 핀(바퀴 돋을 구멍 바닥까지 꼭 끼워요)", at=[]),
]
RINGS = {2: 5, 4: 0}
BUY = [("(고리가 핀에서 헐렁할 때만) 종이테이프 또는 마스킹테이프", "조금")]


# ═════════════════ 모양 ═════════════════
def _sk(x, y, z0, z1):
    return K.prism(Point(x, y).buffer(K.SKEWER_D / 2, 32), z0, z1)


def _ring(t, od=K.RING_OD):
    return K.prism(Point(0, 0).buffer(od / 2, 48).difference(Point(0, 0).buffer(K.RING_D / 2, 48)), 0, t)


@lru_cache(None)
def wheel_plan_solid_g():
    """손잡이 꼬치 구멍이 없는 모양(구멍 바닥 층)"""
    rim = Point(0, 0).buffer(R_W, 192).difference(Point(0, 0).buffer(R_RI, 192))
    parts = [rim, Point(0, 0).buffer(R_HUB, 96), Point(E, 0).buffer(R_BOSS + 0.5, 96)]
    for k in range(6):
        parts.append(affinity.rotate(box(0, -SPOKE_W / 2, R_RI + 1.0, SPOKE_W / 2), 60 * k, origin=(0, 0)))
    g = unary_union(parts).buffer(1.5, 24).buffer(-1.5, 24)
    return g.difference(K.turn_hole())


@lru_cache(None)
def wheel_plan_g():
    """손잡이 꼬치 구멍까지 뚫은 모양(바닥 위쪽 층)"""
    return wheel_plan_solid_g().difference(K.fit_hole(E, 0))


def hub_ring_plan():
    return Point(0, 0).buffer(HUB_R, 96).difference(K.turn_hole())


def boss_ring_plan():
    return Point(E, 0).buffer(R_BOSS, 96).difference(K.fit_hole(E, 0))


@lru_cache(None)
def block_plan_g():
    body = LineString([(0, 0), (BLK_END - BW, 0)]).buffer(BW, 64)
    slot = LineString([(S0 + HW, 0), (S1 - HW, 0)]).buffer(HW, 48)
    return body.difference(slot)


def rod_plan_g():
    body = LineString([(0, 0), (L, 0)]).buffer(ROD_HW, 64)
    # 블록 핀 쪽 눈은 핀(꼬치와 같은 굵기) 둘레 틈이 0.21 이 되게 0.02 만 더 키움
    return body.difference(K.turn_hole(0, 0)).difference(Point(L, 0).buffer((K.TURN_D + 0.02) / 2, 64))


# ═════════════════ 출력 부품(뽑는 자세, 바닥 z=0) ═════════════════
@lru_cache(None)
def wheel_make():
    return K.layers([(wheel_plan_solid_g(), 0.0, FLOOR_T), (wheel_plan_g(), FLOOR_T - 0.01, T_W), (boss_ring_plan(), T_W - 0.01, T_W + H_BOSS),
                     (hub_ring_plan(), T_W - 0.01, HUB_TOP - Z_PW)])


@lru_cache(None)
def block_make():
    return K.layers([(block_plan_g(), 0.0, T_B), (Point(0, 0).buffer(R_BB, 64), T_B - 0.01, T_B + H_BOSS_B),
                     (Point(0, 0).buffer(PIN_D / 2, 48), T_B + H_BOSS_B - 0.01, T_B + H_BOSS_B + PIN_H)])


@lru_cache(None)
def rod_make():
    return K.prism(rod_plan_g(), 0.0, T_ROD)


PARTS = [
    dict(file="092-wheel.stl", label="크랭크 바퀴(살 6개 + 꼬치를 길게 감싸는 허브 + 손잡이 꼬치를 꽂는 돋을, 한 몸)", count=1, make=wheel_make,
         pose="판을 바닥에 눕히고 허브와 돋을이 위로 서게 뽑아요(받침 없어요)"),
    dict(file="092-rod.stl", label="연결봉(양 끝에 눈)", count=1, make=rod_make,
         pose="납작하게 눕혀서 뽑아요"),
    dict(file="092-block.stl", label="미끄럼 블록(긴 홈 + 한 몸 핀)", count=1, make=block_make,
         pose="판을 바닥에 눕히고 핀이 위로 서게 뽑아요(받침 없어요)"),
]


# ═════════════════ 움직임(입체를 실제로 놓는다) ═════════════════
def kin(theta, sh=(0.0, 0.0), blk_dy=0.0):
    """바퀴를 theta 도 돌렸을 때 크랭크 핀 자리 C, 블록 핀 자리 Q, 연결봉이 가로줄과 이루는 각(도). sh = 바퀴가 꼬치 둘레 놀음으로 비껴난 양"""
    a = theta * DEG
    cx, cy = AX[0] + sh[0] + E * math.cos(a), AY + sh[1] + E * math.sin(a)
    qy = AY + blk_dy
    qx = cx + math.sqrt(L * L - (cy - qy) ** 2)
    return (cx, cy), (qx, qy), math.degrees(math.atan2(qy - cy, qx - cx))


def solids(theta, sh=(0.0, 0.0), blk_dy=0.0, blk_tilt=0.0, rod_off=(0.0, 0.0), rod_rot=0.0):
    """조립 좌표(뒤판 앞면 z=0)에 놓은 모든 조각. sh = 바퀴·손잡이 꼬치가 비껴난 양, blk_dy·blk_tilt = 블록이 홈 놀음으로 비껴난 양,
    rod_off·rod_rot = 연결봉이 두 눈의 놀음으로 비껴난 양"""
    (cx, cy), (qx, qy), beta = kin(theta, sh, blk_dy)
    d = {}
    d["wheel"] = wheel_make().rotate((0, 0, theta)).translate((AX[0] + sh[0], AY + sh[1], Z_PW))
    d["block"] = block_make().rotate((0, 0, blk_tilt)).translate((qx, qy, Z_PL))
    d["rod"] = rod_make().rotate((0, 0, beta + rod_rot)).translate((cx + rod_off[0], cy + rod_off[1], Z_ROD))
    d["knob"] = _sk(cx, cy, KNOB_Z0, KNOB_Z1)
    d["sk_ax"] = _sk(AX[0], AY, SK_Z0, SK_Z0 + SK_AX_LEN)
    d["sk_a"] = _sk(GA[0], AY, SK_Z0, SK_Z0 + SK_LEN)
    d["sk_b"] = _sk(GB[0], AY, SK_Z0, SK_Z0 + SK_LEN)
    d["ring_ax"] = _ring(2.0).translate((AX[0], AY, Z_RING_AX))
    d["ring_a"] = _ring(2.0).translate((GA[0], AY, Z_RING_A))
    d["ring_b"] = _ring(2.0).translate((GB[0], AY, Z_RING_A))
    d["ring_w"] = _ring(2.0).translate((qx, qy, Z_RING_T))
    d["ring_h"] = _ring(2.0).translate((cx, cy, Z_RING_T))
    return d


def _bb(m):
    return m.bounding_box()


def _hit(a, b):
    ba, bb = _bb(a), _bb(b)
    if ba[0] >= bb[3] or bb[0] >= ba[3] or ba[1] >= bb[4] or bb[1] >= ba[4] or ba[2] >= bb[5] or bb[2] >= ba[5]:
        return 0.0
    return float((a ^ b).volume())


def overlaps(d, skip=()):
    keys = list(d)
    worst, who = 0.0, ""
    for i in range(len(keys)):
        for j in range(i + 1, len(keys)):
            if (keys[i], keys[j]) in skip or (keys[j], keys[i]) in skip:
                continue
            v = _hit(d[keys[i]], d[keys[j]])
            if v > worst:
                worst, who = v, f"{keys[i]}~{keys[j]}"
    return worst, who


# ═════════════════ 힘: 연결봉이 비스듬히 밀 때 블록이 안내에서 끼는지 ═════════════════
def jam_eta(theta, mu, nu):
    """연결봉이 블록을 밀(nu=+1)·끌(nu=-1) 때, 연결봉 힘 1 당 블록이 밖으로 내주는 힘(1 에 가까울수록 좋고, 0 이하면 끼임).
    (1) 길이 방향 옆 힘: 연결봉 힘의 곧은줄 밖 성분을 홈 벽이 꼬치 둘에서 받음. 힘의 균형(옆 힘 합)과 블록 핀 둘레 모멘트 균형에서 꼬치마다 받는 힘 n1, n2 를 풂.
        닿은 벽 쪽(위/아래)이 받는 힘의 부호와 같아서, 마찰(mu 곱하기 누르는 힘, 블록이 가는 쪽 반대로)의 모멘트는 n 에 비례해 (x + nu*mu*벽 반폭) 꼴이 됨.
    (2) 앞뒤 기울임: 연결봉이 블록 층보다 DZ_PITCH 앞에서 밀어서, 핀 쪽 블록 끝이 앞으로 들리려 하고(반대쪽 끝은 뒤판 쪽으로 눌림)
        블록 앞면에서 0.5 mm 앞에 있는 안내 고리가 막음. 고리가 누르는 힘 = 연결봉 힘의 곧은줄 성분 곱하기 DZ_PITCH 나누기 (뒤판에 눌린 끝 ~ 고리 가까운 가장자리)(가장 센 쪽으로 어림).
        고리 누름과 뒤판 누름이 같아서 마찰은 2 곱하기 mu 곱하기 그 힘."""
    (cx, cy), (qx, qy), beta = kin(theta)
    b = beta * DEG
    ux, uy = math.cos(b), math.sin(b)
    x1, x2 = GA[0] - qx, GB[0] - qx
    c = HW * nu * mu
    m = np.array([[1.0, 1.0], [x1 + c, x2 + c]])
    n1, n2 = np.linalg.solve(m, np.array([-nu * uy, 0.0]))
    in_plane = mu * (abs(n1) + abs(n2))
    if nu > 0:
        lever = (BLK_END - 0.0) - (x1 + K.RING_OD / 2)       # 오른쪽 끝(뒤판에 눌림) ~ 첫 고리 가장 가까운 가장자리
    else:
        lever = (x2 - K.RING_OD / 2) + BW                    # 왼쪽 끝(뒤판에 눌림) ~ 둘째 고리 가장 가까운 가장자리
    r_z = DZ_PITCH * abs(ux) / lever
    eta = abs(ux) - in_plane - 2.0 * mu * r_z
    return eta, abs(n1) + abs(n2), r_z


MU_GRID = np.arange(0.01, 3.0, 0.005)


def jam_lock_mu(theta, nu):
    """이 자세에서 연결봉이 블록을 밀거나 끌 때, 마찰 계수가 이 값 이상이면 블록이 스스로 잠기는(내주는 힘 0 이하) 한계 마찰 계수"""
    for mu in MU_GRID:
        if jam_eta(theta, float(mu), nu)[0] <= 0.0:
            return float(mu)
    return 9.0


def jam_scan():
    """마찰 0.3·0.5 에서 가장 나쁜 자세와 모든 자세(1도마다, 미는·끄는 때)에서 가장 낮은 잠김 한계 마찰 계수"""
    out = {}
    for mu in MU_LIST:
        worst, n_at, th_at, nu_at = 9.0, 0.0, 0.0, 1
        for th in np.arange(0.0, 360.0, 2.0):
            for nu in (1, -1):
                eta, nn, _ = jam_eta(th, mu, nu)
                if eta < worst:
                    worst, n_at, th_at, nu_at = eta, nn, th, nu
        out[mu] = (worst, n_at, th_at, nu_at)
    lock, l_th, l_nu = 9.0, 0.0, 1
    for th in np.arange(0.0, 360.0, 1.0):
        for nu in (1, -1):
            v = jam_lock_mu(float(th), nu)
            if v < lock:
                lock, l_th, l_nu = v, float(th), nu
    out["lock"] = (lock, l_th, l_nu)
    return out


# ═════════════════ 측정 도우미 ═════════════════
def _slice(m, z):
    return K.D.man_slice(m, z)


def _holes_of(g):
    out = []
    for p in getattr(g, "geoms", [g]):
        for r in p.interiors:
            q = Polygon(r)
            out.append((q.centroid.x, q.centroid.y, q.area))
    return out


def measure_wheel(wheel_solid):
    """바퀴 입체의 판을 잘라 작은 구멍 둘(큰 쪽이 축 구멍, 작은 쪽이 손잡이 꼬치 구멍)의 가운데와 두 구멍 사이 거리"""
    s = _slice(wheel_solid, Z_PW + T_W / 2)
    hs = sorted([h for h in _holes_of(s) if h[2] < 60.0], key=lambda t: -t[2])
    ax, kn = hs[0], hs[-1]
    return (ax[0], ax[1]), (kn[0], kn[1]), math.hypot(ax[0] - kn[0], ax[1] - kn[1])


def measure_rod(rod_solid):
    """연결봉 입체를 잘라 두 눈 구멍의 가운데(왼쪽 눈이 크랭크 쪽)와 눈 사이 거리, 가로줄과 이루는 각(도)"""
    s = _slice(rod_solid, Z_ROD + T_ROD / 2)
    hs = _holes_of(s)
    a, b = hs[0], hs[1]
    return (a[0], a[1]), (b[0], b[1]), math.hypot(a[0] - b[0], a[1] - b[1])


def measure_pin(block_solid):
    """블록 입체의 핀(돋을 위로 솟은 기둥)을 잘라 그 가운데"""
    s = _slice(block_solid, Z_BOSS_TOP + PIN_H / 2)
    g = max(getattr(s, "geoms", [s]), key=lambda q: q.area)
    return (g.centroid.x, g.centroid.y), g.bounds[2] - g.bounds[0]


def _modulus(g):
    """단면(shapely)의 굽힘 단면 계수의 최솟값(굽히는 방향을 15 도씩 돌려 가며). mm 세제곱"""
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


def boss_stress():
    """손잡이 꼬치 끝을 옆으로 HAND_N 밀 때, 꼬치가 돋을 구멍(깊이 Z_BOSS_TOP - KNOB_Z0)에서 위·아래 두 곳으로 누르는 힘을 받아
    돋을(판 위로 솟은 둘레)을 0.2 mm 마다 실제 입체에서 잘라 굽힘 응력(층이 돋을을 가로지르므로 층 사이 응력)을 재서 가장 큰 곳. 단위 메가파스칼"""
    w = wheel_make()
    depth = Z_BOSS_TOP - KNOB_Z0
    push = HAND_N * (KNOB_Z1 - KNOB_Z0) / depth            # 구멍 위쪽 가장자리가 받는 옆 힘
    best = None
    z = T_W + 0.05
    while z <= T_W + H_BOSS - 0.05:
        s = _slice(w, z)
        comp = [p for p in getattr(s, "geoms", [s]) if Polygon(p.exterior).contains(Point(E, 0))]
        g = max(comp, key=lambda q: q.area)
        sig = push * (T_W + H_BOSS - z + 0.0) / _modulus(g)
        if best is None or sig > best[0]:
            best = (sig, z, g.bounds[2] - g.bounds[0])
        z += 0.2
    return best


def pin_stress():
    """블록 한 몸 핀: 연결봉 한가운데 높이에 HAND_N 의 옆 힘이 걸릴 때 핀 뿌리(돋을 윗면)에서의 굽힘 응력"""
    s = _slice(block_make(), T_B + H_BOSS_B + 0.5)
    g = max(getattr(s, "geoms", [s]), key=lambda q: q.area)
    arm = (Z_ROD + T_ROD / 2) - Z_BOSS_TOP
    return HAND_N * arm / _modulus(g), arm


def overhang_worst(make):
    m = make()
    zt = m.bounding_box()[5]
    worst, at = 0.0, 0.0
    prev = None
    z = 0.2
    while z < zt - 0.05:
        s = _slice(m, z)
        if prev is not None:
            a = s.difference(prev.buffer(1.0)).area
            if a > worst:
                worst, at = a, z
        prev = s
        z += 0.4
    return worst, at


def mass_cg(solid):
    tm = K.to_mesh(solid)
    return float(tm.volume) * RHO * FILL, tm.center_mass


def _watertight(m):
    import io
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


def wheel_tilt():
    """바퀴를 꼬치(축 꼬치) 둘레로 기울여 본다. 허브 구멍(길이 = 바퀴 뒷면~허브 앞끝) 안에서 꼬치에 닿을 때까지 이분법으로 최대 기울기를 잰 뒤,
    그 기울기로(여덟 방향) 바퀴 입체가 뒤판·축 고리와 겹치는지, 가장 가까운 틈이 얼마인지 잼. 마찰은 허브 구멍 두 끝이 꼬치를 누르는 힘(= 손 힘 x 손 높이 / 구멍 길이)
    곱하기 마찰 계수 곱하기 꼬치 반지름 곱하기 2 를 손이 돌리는 토크(손 힘 x 크랭크 반지름)와 비교."""
    l_b = HUB_TOP - Z_PW
    zc = Z_PW + l_b / 2
    sk = _sk(0.0, 0.0, SK_Z0, SK_Z0 + SK_AX_LEN)
    w = wheel_make().translate((0.0, 0.0, Z_PW - zc))

    def put(phi, az, dz=0.0):
        a = math.radians(az)
        return w.rotate((phi * math.cos(a), phi * math.sin(a), 0.0)).translate((0.0, 0.0, zc + dz))
    lo, hi = 0.0, 8.0
    for _ in range(14):
        mid = (lo + hi) / 2
        if _hit(put(mid, 0.0), sk) <= TOL_V:
            lo = mid
        else:
            hi = mid
    phi = lo
    board_m = K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), -K.BOARD_T, 0.0).translate((-AX[0], -AY, 0.0))
    ring = _ring(2.0).translate((0.0, 0.0, Z_RING_AX))
    touch, gap_b, gap_r = 0.0, 9e9, 9e9
    for az in range(0, 360, 45):
        m = put(phi, az)             # 꼬치를 따라 앞뒤로 미는 힘은 손잡이를 옆으로 밀어서는 안 생기므로 바퀴는 뒤판·고리 가운데 자리
        touch = max(touch, _hit(m, board_m), _hit(m, ring))
        gap_b = min(gap_b, float(m.min_gap(board_m, 10.0)))
        gap_r = min(gap_r, float(m.min_gap(ring, 10.0)))
    arm = (KNOB_Z1 - FINGER_LEN / 2) - zc
    ratio = {mu: 2 * mu * (K.SKEWER_D / 2) * arm / (l_b * E) for mu in MU_LIST}
    old = 2 * 0.5 * (K.SKEWER_D / 2) * ((KNOB_Z1 - FINGER_LEN / 2) - (Z_PW + T_W / 2)) / (T_W * E)
    return dict(l_b=l_b, phi_deg=phi, touch=touch, gap_board=gap_b, gap_ring=gap_r, arm=arm, ratio=ratio, ratio_old=old)


# ═════════════════ 조립 순서(입체 경로) ═════════════════
THETA0 = 60.0     # 조립 그림·단계 그림의 자세(크랭크 핀이 오른쪽 위)

ORDER = [
    ("꼬치 셋", ["sk_ax", "sk_a", "sk_b"]),
    ("바퀴와 축 고리", ["wheel", "ring_ax"]),
    ("미끄럼 블록과 안내 고리 둘", ["block", "ring_a", "ring_b"]),
    ("연결봉(두 눈이 블록 핀과 바퀴 돋을 위)과 핀 고리", ["rod", "ring_w"]),
    ("손잡이 꼬치와 고리", ["knob", "ring_h"]),
]


def assembly_paths():
    """조각을 차례로 끼울 때, 앞에서 끼운 것 사이로 앞쪽에서 곧게 밀어 넣어지는지(1 mm 마다, 60 mm 위에서부터)"""
    d = solids(THETA0)
    placed = None
    worst, who = 0.0, ""
    for name, keys in ORDER:
        for k in keys:
            if placed is not None and not k.startswith("sk_"):
                m = d[k]
                for dz in range(0, 61):
                    v = float((m.translate((0, 0, float(dz))) ^ placed).volume())
                    if v > worst:
                        worst, who = v, f"{k}(앞 {dz} mm)"
        for k in keys:
            placed = d[k] if placed is None else placed + d[k]
    return worst, who


# ═════════════════ 검사 ═════════════════
def check():
    rows = []
    # 1 자리
    ok_h = (K.name_of(*AX) == AX_H and K.name_of(*GA) == GA_H and K.name_of(*GB) == GB_H and AX[1] == GA[1] == GB[1]
            and abs((GB[0] - GA[0]) % K.PITCH) < 1e-9)
    rows.append(K.row("꼬치 자리가 뒤판 구멍 위(축과 안내 둘은 같은 가로줄: 블록이 달리는 줄이 축 높이와 같음)", ok_h,
                      f"축 {AX_H}{AX}, 안내 {GA_H}{GA}·{GB_H}{GB}, 안내 사이 {GB[0] - GA[0]:.0f} mm "
                      f"(모델 축 자리 가로 −54, 높이 85 에서 왼쪽으로 {abs(AX[0] + 54):.0f} mm, 위로 {AY - 85:.0f} mm 옮김)"))

    # 2 입체에서 잰 크랭크 반지름·연결봉 길이·왕복 거리·기울기(세 바퀴, 매 5도, 앞으로·거꾸로)
    w0 = wheel_make().translate((AX[0], AY, Z_PW))
    (axx, axy), (knx, kny), e_meas = measure_wheel(w0)
    rod0 = rod_make().translate((0, 0, Z_ROD))
    _, _, l_meas = measure_rod(rod0)
    pxs, tilts, bad_join, lever = {}, [], 0.0, {}
    for th in range(-1080, 1081, 5):
        d = {k: v for k, v in solids(float(th)).items() if k in ("wheel", "block", "rod")}
        (qx, qy), pin_d = measure_pin(d["block"])
        pxs[th] = qx
        (w_ax, w_kn, _) = measure_wheel(d["wheel"])
        (ea, eb, rl) = measure_rod(d["rod"])
        ra, rb = (ea, eb) if math.hypot(ea[0] - w_kn[0], ea[1] - w_kn[1]) <= math.hypot(eb[0] - w_kn[0], eb[1] - w_kn[1]) else (eb, ea)
        tilts.append(math.degrees(math.atan2(rb[1] - ra[1], rb[0] - ra[0])))
        bad_join = max(bad_join, math.hypot(ra[0] - w_kn[0], ra[1] - w_kn[1]), math.hypot(rb[0] - qx, rb[1] - qy), abs(rl - l_meas))
        if -360 <= th <= 360:
            lever[th] = abs((rb[0] - ra[0]) * (w_ax[1] - ra[1]) - (rb[1] - ra[1]) * (w_ax[0] - ra[0])) / rl
    vals = list(pxs.values())
    stroke = max(vals) - min(vals)
    tilt = max(abs(a) for a in tilts)
    drift = max(abs(pxs[th] - pxs[th + 360]) for th in range(-1080, 721, 5))
    rev = max(abs(pxs[th] - pxs[-th]) for th in range(0, 1081, 5))
    rows.append(K.row("크랭크 반지름(입체에서 잼): 바퀴의 축 구멍 가운데 ~ 손잡이 꼬치 구멍 가운데", abs(e_meas - E) < 0.02,
                      f"{e_meas:.3f} mm(설계 {E:g}, 모델 {MODEL_CRANK:g} 을 줄임), 바퀴 바깥 반지름 {R_W:g}(모델 {MODEL_R:g}), 살 6개"))
    rows.append(K.row("연결봉 길이(입체에서 잼): 두 눈 구멍 가운데 사이가 크랭크의 3.4배", abs(l_meas - L) < 0.02 and abs(l_meas / e_meas - SHEET_RATIO) < 0.01,
                      f"{l_meas:.3f} mm = 크랭크 {e_meas:.2f} mm 의 {l_meas / e_meas:.3f}배(설계표 {SHEET_RATIO}배)"))
    rows.append(K.row("왕복 거리 = 크랭크 반지름의 2배(입체에서 잼: 블록 핀 가운데, 세 바퀴를 5도 간격으로)", abs(stroke - 2 * E) < 0.5,
                      f"{stroke:.3f} mm(크랭크 {E:g} 의 2배 = {2 * E:g}; 연결봉이 길이가 있어 정확한 2배보다 {stroke - 2 * E:+.3f} mm), 핀 가운데 x 는 {min(vals):.2f} ~ {max(vals):.2f}"))
    rows.append(K.row("연결봉 기울기 최대(입체에서 잼)가 설계표 17도와 같음", abs(tilt - SHEET_TILT) < 0.2,
                      f"위아래 각각 최대 {tilt:.2f}도(설계표 {SHEET_TILT:g}도)"))
    rows.append(K.row("바퀴·연결봉·블록 핀이 이어져 있음: 연결봉 두 눈 가운데가 손잡이 꼬치 구멍과 블록 핀 가운데에 한 바퀴 내내 맞음", bad_join < 0.01,
                      f"세 바퀴 5도 간격 433자세에서 눈~핀 어긋남 최대 {bad_join:.6f} mm"))
    rows.append(K.row("여러 바퀴 이어 돌려도 어긋남이 안 쌓이고, 거꾸로 돌려도 똑같음", drift < 1e-6 and rev < 1e-6,
                      f"세 바퀴 앞뒤로 매 5도에서 한 바퀴 뒤 블록 자리 차 {drift:.6f} mm, 거꾸로 돌린 자리 차 {rev:.6f} mm (되돌이 잠금 없음)"))

    # 3 사점(맨 끝) 입체에서 잼
    p0, p180 = pxs[0], pxs[180]
    lv90 = lever[90]
    exp90 = E * math.sqrt(L * L - E * E) / L          # 90도에서 연결봉 줄 ~ 축 거리(직각삼각형)
    stall = {}
    for mu in MU_LIST:
        thr = mu * K.SKEWER_D / 2
        z0 = max((abs(a) for a, lv in lever.items() if abs(a) <= 90 and lv < thr), default=0)
        z1 = max((abs(a - 180) for a, lv in lever.items() if 90 <= a <= 270 and lv < thr), default=0)
        stall[mu] = max(z0, z1)
    rows.append(K.row("사점: 크랭크와 연결봉이 한 줄이 되는 두 자리에서 블록이 끝에 오고, 그때 연결봉 힘이 축을 비껴가는 거리가 0",
                      abs(p0 - max(vals)) < 1e-6 and abs(p180 - min(vals)) < 1e-6 and max(lever[0], lever[180], lever[-180]) < 1e-6 and abs(lv90 - exp90) < 0.05,
                      f"바퀴 0도에서 블록이 가장 오른쪽({p0:.2f}), 180도에서 가장 왼쪽({p180:.2f}). 연결봉 줄에서 축까지 거리: 0도 {lever[0]:.6f} mm, 180도 {lever[180]:.6f} mm, 90도 {lv90:.2f} mm"
                      f". 그래서 블록을 밀어서는 사점 앞뒤 {stall[0.3]}도 안(마찰 0.3), {stall[0.5]}도 안(마찰 0.5)에서 축 꼬치 마찰이 이겨 바퀴를 못 돌려요"))

    # 4 겹침: 모든 쌍, 세 바퀴(앞으로 한 바퀴, 거꾸로 한 바퀴 포함) 15도 간격
    worst, who = 0.0, ""
    n = 0
    for th in range(-360, 721, 15):
        v, w = overlaps(solids(float(th)))
        n += 1
        if v > worst:
            worst, who = v, f"{w}(자세 {th}도)"
    rows.append(K.row("부품 쌍마다 겹침 0(바퀴·블록·연결봉·꼬치·고리 모두, 15도 간격 세 바퀴)", worst <= TOL_V,
                      f"자세 {n}개, 가장 큰 겹침 {worst:.4f} 세제곱 mm {who}"))

    # 5 놀음
    play_h = (K.TURN_D - K.SKEWER_D) / 2 - 0.005
    rot_ok = 0.9 * (K.TURN_D - K.SKEWER_D) / 2 / L / DEG       # 연결봉이 한쪽 눈은 그대로 두고 다른 쪽 눈이 놀음만큼 돌 수 있는 각(도)
    w5, who5, m5 = 0.0, "", 0
    w5b, who5b = 0.0, ""
    dirs = [(math.cos(a * DEG), math.sin(a * DEG)) for a in range(0, 360, 45)]
    for th in range(0, 360, 60):
        for s_ in dirs:
            for kw in ({}, {"rod_off": (0.15 * s_[0], 0.15 * s_[1])}, {"rod_rot": rot_ok}, {"rod_rot": -rot_ok}):
                v, w = overlaps(solids(float(th), sh=(play_h * s_[0], play_h * s_[1]), **kw))
                m5 += 1
                if v > w5:
                    w5, who5 = v, f"{w}(자세 {th}도)"
            v, w = overlaps(solids(float(th), sh=(0.3 * s_[0], 0.3 * s_[1])), skip=(("wheel", "sk_ax"),))
            if v > w5b:
                w5b, who5b = v, f"{w}(자세 {th}도)"
    dl = 0.9 * (K.TURN_D - K.SKEWER_D) / 2
    for th in range(0, 360, 60):
        x1 = GA[0] - kin(float(th))[1][0]
        x2 = GB[0] - kin(float(th))[1][0]
        for ya, yb in ((dl, dl), (dl, -dl), (-dl, dl), (-dl, -dl)):
            phi = (yb - ya) / (x2 - x1)               # 블록이 두 꼬치 사이 놀음으로 기울 수 있는 각(라디안)
            v, w = overlaps(solids(float(th), blk_dy=ya - x1 * phi, blk_tilt=phi / DEG))
            m5 += 1
            if v > w5:
                w5, who5 = v, f"{w}(자세 {th}도)"
    rows.append(K.row(f"놀음: 바퀴가 꼬치 둘레 구멍 틈({play_h:.2f} mm)만큼 비껴나고, 연결봉 눈이 핀 둘레 놀고, 블록이 홈 안에서 비껴나고 기울어도 모든 쌍 겹침 0",
                      w5 <= TOL_V, f"자세 {m5}개, 가장 큰 겹침 {w5:.4f} 세제곱 mm {who5}"))
    rows.append(K.row("꼬치 놀음 0.3 mm 까지 바퀴·손잡이 꼬치가 비껴나도 연결봉·블록과 겹침 0(바퀴~축 꼬치는 구멍 틈이 막아 줘요)", w5b <= TOL_V,
                      f"가장 큰 겹침 {w5b:.4f} 세제곱 mm {who5b}"))

    # 6 안내 끼임
    js = jam_scan()
    ring_gap = Z_RING_A - (Z_PL + T_B)
    rows.append(K.row(f"안내에서 안 끼임: 연결봉이 비스듬히 밀고 끌 때, 마찰이 얼마일 때 블록이 스스로 잠기는가(잠김 한계 마찰 계수)가 마찰 0.5 의 1.4배({LOCK_MU_MIN:g}) 이상",
                      js["lock"][0] >= LOCK_MU_MIN and all(js[mu][0] > 0 for mu in MU_LIST),
                      f"잠김 한계 마찰 계수 {js['lock'][0]:.2f}(바퀴 {js['lock'][1]:.0f}도, {'미는' if js['lock'][2] > 0 else '끄는'} 때가 가장 나쁨) = 마찰 0.5 의 {js['lock'][0] / 0.5:.2f}배 여유. "
                      + "; ".join(f"마찰 {mu:g} 에서 연결봉 힘 1 당 블록이 내주는 힘 가장 나쁠 때 {js[mu][0]:.2f}(바퀴 {js[mu][2]:.0f}도, 홈 벽이 받는 옆 힘 합 {js[mu][1]:.2f}배)" for mu in MU_LIST)
                      + f". 연결봉이 블록 층 가운데보다 {DZ_PITCH:g} mm 앞에서 밀어 블록 핀 쪽이 앞으로 들리려 하는 것은, 안내 꼬치 위 고리(꼬치 {GA_H}·{GB_H}, 블록 앞면에서 {ring_gap:g} mm 앞)와 뒤판이 막고 그 마찰도 셈에 넣음."
                      + f" 블록 길이 {BLK_END + BW:.0f} mm, 안내 꼬치 사이 {GB[0] - GA[0]:.0f} mm, 연결봉 기울기 최대 {tilt:.1f}도, 홈 폭 {K.TURN_D:g} mm(꼬치 {K.SKEWER_D:g} + 틈)"))
    # 홈 끝 여유: 한 바퀴 내내(연결봉 눈 놀음까지 더해) 안내 꼬치가 홈의 양 끝에서 떨어져 있음
    end_gap = 9e9
    for th in range(0, 360, 5):
        d = solids(float(th))
        sl = _slice(d["block"], Z_PL + T_B / 2)
        hole = max((Polygon(r) for p in getattr(sl, "geoms", [sl]) for r in p.interiors), key=lambda q: q.area)
        x0, _, x1, _ = hole.bounds
        for gx in (GA[0], GB[0]):
            end_gap = min(end_gap, gx - K.SKEWER_D / 2 - x0, x1 - gx - K.SKEWER_D / 2)
    rod_play = 2 * (K.TURN_D - K.SKEWER_D) / 2
    rows.append(K.row("한 바퀴 내내 안내 꼬치가 홈 양 끝에서 떨어져 있음(눈 둘의 놀음까지 더해도 0.4 mm 이상)", end_gap - rod_play >= 0.4,
                      f"가장 가까울 때 꼬치 겉~홈 끝 {end_gap:.2f} mm, 연결봉 눈 두 개의 놀음 합 {rod_play:.2f} mm 를 빼도 {end_gap - rod_play:.2f} mm"))

    # 7 앞뒤 쌓기
    d_ = solids(THETA0)
    bb = {k: d_[k].bounding_box() for k in d_}
    gp = lambda a, b: float(d_[a].min_gap(d_[b], 8.0))
    gaps_z = {"축 고리~바퀴": gp("ring_ax", "wheel"), "안내 고리~블록": min(gp("ring_a", "block"), gp("ring_b", "block")), "연결봉~바퀴": gp("rod", "wheel"),
              "연결봉~블록": gp("rod", "block"), "위 고리~연결봉": min(gp("ring_w", "rod"), gp("ring_h", "rod")), "연결봉~축 고리": gp("rod", "ring_ax"),
              "연결봉~축 꼬치": gp("rod", "sk_ax"), "바퀴~뒤판": bb["wheel"][2], "블록~뒤판": bb["block"][2]}
    ok_z = (all(v >= 0.2 for v in gaps_z.values())
            and abs(bb["block"][5] - bb["ring_w"][5]) < 1e-6 and bb["sk_ax"][5] < bb["rod"][2])
    deep = Z_BOSS_TOP - KNOB_Z0
    over = KNOB_Z1 - (Z_RING_T + 2.0)
    rows.append(K.row(f"앞뒤 쌓기: 바퀴 판 {Z_PW:g}~{Z_PW + T_W:g}(허브 앞끝 {HUB_TOP:g}), 블록 판 {Z_PL:g}~{Z_PL + T_B:g}, 돋을 윗면 {Z_BOSS_TOP:g}, 연결봉 {Z_ROD:g}~{Z_ROD_TOP:g}, 위 고리 {Z_RING_T:g}~{Z_RING_T + 2:g}(핀 끝과 같은 높이), 축 꼬치 끝은 연결봉 밑(입체에서 잼)", ok_z,
                      f"바퀴 {bb['wheel'][2]:.1f}~{bb['wheel'][5]:.1f}(돋을 끝), 블록 {bb['block'][2]:.1f}~{bb['block'][5]:.1f}(핀 끝), 연결봉 {bb['rod'][2]:.1f}~{bb['rod'][5]:.1f}, "
                      f"위 고리 {bb['ring_w'][2]:.1f}~{bb['ring_w'][5]:.1f}, 축 고리 {bb['ring_ax'][2]:.1f}~{bb['ring_ax'][5]:.1f}, 축 꼬치 끝 {bb['sk_ax'][5]:.1f}, 안내 고리 {Z_RING_A:g}~{Z_RING_A + 2:g}. "
                      f"맞닿을 곳 사이 틈 가장 작은 것(연결봉~블록은 핀과 눈 틈) {min(gaps_z.values()):.2f} mm(" + ", ".join(f"{k} {v:.2f}" for k, v in gaps_z.items()) + ")"))

    # 8 손잡이
    ks = boss_stress()
    ps = pin_stress()
    tip_z = KNOB_Z1
    fg_min, fg_who = 9e9, ""
    board_m = K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), -K.BOARD_T, 0.0)
    base_m = K.prism(box(K.BOARD_X[0] - 5, 0.0, K.BOARD_X[1] + 5, K.BASE_T), -K.BOARD_T - 5.0, 63.0)
    fg_board = 9e9
    for th in range(0, 360, 15):
        d = solids(float(th))
        (cx, cy), _, _ = kin(float(th))
        finger = K.prism(Point(cx, cy).buffer(FINGER_D / 2, 48), tip_z - FINGER_LEN, tip_z)
        for k, m in d.items():
            if k in ("knob", "ring_h"):
                continue
            g = float(finger.min_gap(m, 60.0))
            if g < fg_min:
                fg_min, fg_who = g, k
        fg_board = min(fg_board, float(finger.min_gap(board_m, 80.0)), float(finger.min_gap(base_m, 80.0)))
    rows.append(K.row("손잡이 꼬치: 축에서 18 mm 이상, 8 mm 이상 물림(구멍 바닥이 막혀 더 못 들어감), 끝은 뒤판에서 60 mm 이내, 꼬치 외팔 40 mm 이하",
                      E >= 18 and deep >= 8 and tip_z <= 60 and over <= 40,
                      f"축에서 {E:.0f} mm, 돋을 구멍에 {deep:.1f} mm 물림(돋을 윗면 {Z_BOSS_TOP:.1f} ~ 구멍 바닥 {KNOB_Z0:.1f}, 바닥이 막혀 있어 꼬치 뒤끝은 뒤판 앞면에서 {KNOB_Z0:.1f} mm 앞에 멈춤), 끝 높이 {tip_z:.0f} mm, 위 고리 앞으로 나온 길이 {over:.1f} mm"))
    rows.append(K.row("손가락 자리: 손가락(지름 16 mm 원기둥이 꼬치 끝 15 mm 를 감쌈)이 한 바퀴 내내 다른 부품에서 12 mm 이상, 뒤판·바닥판에서도 12 mm 이상",
                      fg_min >= 12 and fg_board >= 12,
                      f"손가락 굵기 원기둥(뒤판에서 {tip_z - FINGER_LEN:.0f}~{tip_z:.0f} mm 높이)은 가장 가까운 부품({fg_who})에서 {fg_min:.1f} mm, 뒤판·바닥판에서 {fg_board:.1f} mm 떨어짐(24자세)"))
    rows.append(K.row("손잡이 돋을 굵기(옆으로 10 뉴턴에 12 메가파스칼 미만, 층 사이 응력)와 한 몸 핀 굵기", ks[0] < 12.0 and ps[0] < 12.0,
                      f"돋을 가장 센 곳 {ks[0]:.1f} 메가파스칼(판 위 {ks[1] - T_W:.1f} mm, 지름 {ks[2]:.1f} mm), "
                      f"블록 한 몸 핀 뿌리 {ps[0]:.1f} 메가파스칼(연결봉 가운데 높이 {ps[1]:.1f} mm 에서 10 뉴턴)"))

    # 8b 손잡이를 옆으로 밀 때 바퀴가 꼬치 둘레로 기우는 것(실제 입체를 기울여 잼)
    tl = wheel_tilt()
    rows.append(K.row("손잡이를 옆으로 밀어 바퀴가 가장 많이 기울어도 바퀴 테·허브가 뒤판·고리에 안 닿고, 구멍 안 마찰이 손 힘의 절반(0.6) 아래",
                      tl["touch"] <= TOL_V and tl["gap_board"] >= 0.1 and tl["gap_ring"] >= 0.1 and tl["ratio"][0.5] <= 0.6 and tl["ratio"][0.3] <= 0.6,
                      f"허브 구멍 길이 {tl['l_b']:.1f} mm 에 구멍 틈 {K.TURN_D - K.SKEWER_D:.2f} mm: 바퀴 입체를 꼬치에 닿을 때까지 기울여 잰 최대 기울기 {tl['phi_deg']:.2f}도(여덟 방향). "
                      f"그때 바퀴 뒷면 테~뒤판 가장 가까운 틈 {tl['gap_board']:.2f} mm, 허브 앞끝~축 고리 {tl['gap_ring']:.2f} mm(닿는 겹침 {tl['touch']:.4f} 세제곱 mm). "
                      f"손잡이를 옆으로 미는 손 힘이 만드는 꺾는 힘(손 높이 {tl['arm']:.1f} mm)을 허브 구멍 두 끝이 받을 때 꼬치와의 마찰 토크는 손이 돌리는 토크의 "
                      f"마찰 0.3 일 때 {tl['ratio'][0.3]:.2f}배, 0.5 일 때 {tl['ratio'][0.5]:.2f}배(1 이면 손으로 못 돌림). 허브가 없던 때(구멍 길이 {T_W:g} mm)는 같은 식으로 0.5 일 때 {tl['ratio_old']:.2f}배"))

    # 9 손으로 돌리는 힘
    m_b, _ = mass_cg(block_make())
    m_r, _ = mass_cg(rod_make())
    m_w, _ = mass_cg(wheel_make())
    fh_max, fh_dead = 0.0, 0.0
    for th in range(0, 360, 5):
        dpx = (pxs[th + 5] - pxs[th - 5]) / (10 * DEG)               # 블록 자리의 각도에 대한 변화(mm 당 라디안)
        eta = min(jam_eta(float(th), 0.5, 1)[0], jam_eta(float(th), 0.5, -1)[0])
        f_blk = 0.5 * (m_b + m_r * 0.5) * G_ACC                       # 블록(과 연결봉 무게 절반)이 안내에서 미끄러지는 마찰
        f_hand = (f_blk / max(eta, 0.05)) * abs(dpx) / E + 0.5 * m_w * G_ACC * (K.SKEWER_D / 2) / E
        if f_hand > fh_max:
            fh_max = f_hand
        if th in (0, 180):
            fh_dead = max(fh_dead, f_hand)
    rows.append(K.row("손잡이로 돌리는 힘이 아주 작고 사점에서도 막힘 없이 넘어감(마찰 0.5 로 어림)", fh_max < 0.3,
                      f"블록 {m_b:.0f} g·연결봉 {m_r:.0f} g·바퀴 {m_w:.0f} g 의 마찰을 손잡이 자리 힘으로 바꾸면 가장 클 때 {fh_max:.2f} 뉴턴, 사점에서 {fh_dead:.2f} 뉴턴"
                      f"(손잡이를 돌릴 땐 블록이 사점에서 멈추는 순간 속도가 0 이라 힘이 더 작아요). 반대로 블록을 손으로 밀 땐 사점 둘레에서 못 넘어요"))

    # 10 조립 순서
    wp, who = assembly_paths()
    rows.append(K.row("조립 순서대로 앞쪽에서 곧게 밀어 넣어짐(60 mm 위에서 1 mm 씩, 앞서 끼운 것과 안 부딪힘)", wp <= TOL_V,
                      f"가장 큰 겹침 {wp:.4f} 세제곱 mm {who}"))

    # 11 살 두께·출력
    plans = dict(바퀴=wheel_plan_g(), 돋을=boss_ring_plan(), 블록=block_plan_g(), 연결봉=rod_plan_g())
    walls = {k: K.min_wall(g) for k, g in plans.items()}
    wmin = min(v for v in walls.values() if v is not None)
    thin = max(K.D.thin_area(g) for g in plans.values())
    pin_wall = (R_BB * 2 - PIN_D) / 2
    rows.append(K.row("살 두께 2 mm 이상(구멍·홈·살 사이 창 둘레)과 얇은 곳 없음", wmin >= K.MIN_WALL and thin < 1.0,
                      f"가장 얇은 구멍 둘레 {wmin:.2f} mm, 2 mm 보다 얇은 넓이 {thin:.2f} 제곱 mm; "
                      + ", ".join(f"{k} {v:.1f}" for k, v in walls.items() if v is not None)
                      + f"; 홈 끝~블록 끝 {END_WALL} mm, 홈 시작~핀 돋을 {S0 - R_BB:.1f} mm"))
    oh = {p["file"]: overhang_worst(p["make"]) for p in PARTS}
    rows.append(K.row("받침 없이 뽑힘(층마다 아래 층 둘레 1 mm 밖으로 나온 넓이)", all(v[0] < 1.0 for v in oh.values()),
                      ", ".join(f"{k.replace('092-', '').replace('.stl', '')} {v[0]:.2f} 제곱 mm" for k, v in oh.items())))
    wt = {p["file"]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()),
                      ", ".join(f"{k.replace('092-', '').replace('.stl', '')} {'예' if v else '아니오'}" for k, v in wt.items())))
    # 12 꼬치 길이
    sk_front = SK_Z0 + SK_LEN
    ax_front = SK_Z0 + SK_AX_LEN
    rows.append(K.row("꼬치 길이(5 mm 단위)·꼬치 끝이 고리 안·축 꼬치 끝이 연결봉 밑·꼬치 뒤끝이 뒤판 뒷면과 나란함",
                      SK_LEN % 5 == 0 and SK_AX_LEN % 5 == 0 and SK_KNOB % 5 == 0 and sk_front >= Z_RING_A + 2.0 - 1e-6 and ax_front >= Z_RING_AX + 2.0 - 1e-6
                      and sk_front < Z_ROD and ax_front < Z_ROD and KNOB_Z1 > Z_RING_T + 2.0 and Z_PIN_TOP >= Z_RING_T + 2.0 - 1e-6
                      and abs(SK_Z0 - K.BOARD_BACK + K.BOARD_FRONT) < 1e-9,
                      f"안내 꼬치 {SK_LEN} mm 둘(앞 끝 높이 {sk_front:.0f} mm, 고리 {Z_RING_A:.0f}~{Z_RING_A + 2:.0f}), 축 꼬치 {SK_AX_LEN} mm 하나(앞 끝 높이 {ax_front:.0f} mm, 고리 {Z_RING_AX:.0f}~{Z_RING_AX + 2:.0f}), "
                      f"모두 뒤끝이 뒤판 뒷면과 나란함, 연결봉 뒷면 {Z_ROD:g}, 손잡이 꼬치 {SK_KNOB} mm 하나"))
    # 13 뒤판 안
    xs_lo, xs_hi, ys_lo, ys_hi = 9e9, -9e9, 9e9, -9e9
    for th in range(0, 360, 10):
        d = solids(float(th))
        for k in ("wheel", "block", "rod"):
            b = d[k].bounding_box()
            xs_lo, xs_hi = min(xs_lo, b[0]), max(xs_hi, b[3])
            ys_lo, ys_hi = min(ys_lo, b[1]), max(ys_hi, b[4])
    rows.append(K.row("뒤판·바닥판 안에 들어감(한 바퀴 내내 가장자리에서 2 mm 이상, 바닥판 위 4 mm 이상)",
                      xs_lo >= K.BOARD_X[0] + 2 and xs_hi <= K.BOARD_X[1] - 2 and ys_lo >= K.BASE_TOP + 4 and ys_hi <= K.BOARD_Y[1] - 2,
                      f"가로 {xs_lo:.1f}~{xs_hi:.1f}(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}), 세로 {ys_lo:.1f}~{ys_hi:.1f}(바닥판 윗면 {K.BASE_TOP:g}, 뒤판 위 끝 {K.BOARD_Y[1]:g})"))
    return rows


# ═════════════════ 안내 글 ═════════════════
GUIDE = dict(
    principle="크랭크는 바퀴에 박은 핀으로, 바퀴가 돌면 핀이 축 둘레로 원을 그려요. 이 핀과 미끄럼 블록을 곧은 막대(연결봉)가 이어 주면, "
              "바퀴의 돎(회전운동)이 블록의 곧게 오가는 움직임(왕복운동)으로 바뀌어요. 블록은 곧은 안내를 따라 달리고, 한 바퀴에 한 번 왕복해요. "
              "오가는 거리는 크랭크 반지름(축에서 핀까지 20 mm)의 2배인 40 mm 예요. 연결봉은 크랭크의 3.4배(68 mm)로 길어서, 비스듬히 밀어도 블록이 안내를 잘 타요. "
              "블록이 맨 끝에 올 때(크랭크와 연결봉이 한 줄이 되는 자리를 사점이라고 해요), 블록을 밀어서는 바퀴를 못 넘겨요. 그 자리는 바퀴를 손잡이로 돌려서 넘겨요.",
    steps=[
        f"지름 5 mm 꼬치 4개를 표대로 잘라요({SK_AX_LEN} mm 1개, {SK_LEN} mm 2개, {SK_KNOB} mm 1개). 끝은 사포로 매끈하게 다듬어요.",
        f"뒤판 구멍 {AX_H}(바퀴 축)에 {SK_AX_LEN} mm 꼬치를, {GA_H}·{GB_H}(안내)에 {SK_LEN} mm 꼬치를 앞쪽에서 꼭 끼워요. 꼬치 뒤끝을 뒤판 뒷면과 나란하게 맞추면 {AX_H} 꼬치는 앞으로 {SK_Z0 + SK_AX_LEN:g} mm, 안내 꼬치는 {SK_Z0 + SK_LEN:g} mm 나와요.",
        f"크랭크 바퀴를 {AX_H} 꼬치에 끼워요. 가운데 허브(꼬치를 길게 감싸는 통)와 손잡이 꼬치를 꽂는 높은 돋을(볼록하게 솟은 자리)이 앞쪽이에요. 얇은 고리(2 mm)를 꼬치 끝에 끼워 바퀴를 막아 줘요. 고리와 바퀴 사이에 종이 몇 장 두께(0.5 mm)쯤 틈을 남겨요.",
        f"미끄럼 블록의 긴 홈을 {GA_H}·{GB_H} 꼬치에 끼워요. 핀이 달린 쪽이 왼쪽(바퀴 쪽)이에요. 얇은 고리(2 mm) 2개를 두 꼬치 끝에 끼워 블록을 막아 줘요.",
        "연결봉의 한쪽 눈(구멍)을 블록 핀에 끼워요. 다른 눈은 바퀴의 높은 돋을 위에 얹어요(바퀴를 돌려 맞춰요).",
        "얇은 고리(2 mm)를 블록 핀 끝에 끼워요.",
        "50 mm 손잡이 꼬치를 연결봉의 눈을 지나 바퀴 돋을 구멍에 꽂아요. 구멍 바닥에 닿을 때까지 밀어요.",
        "얇은 고리(2 mm)를 손잡이 꼬치 끝에 끼워요. 연결봉이 헐렁하게 돌도록 연결봉과 고리 사이에 0.5 mm(종이 몇 장 두께)쯤 틈을 남겨요.",
        "손잡이를 돌려 봐요. 바퀴가 한 바퀴 돌 때 블록이 한 번 왕복해요. 반대로도 돌려 봐요. 블록을 손으로 밀어 바퀴를 돌려 보면, 맨 끝(사점)에서 걸리는 것도 느껴 봐요.",
    ],
    ask=["손잡이를 한 바퀴 돌리면 블록은 몇 번 왕복하나요? 블록이 오가는 거리를 재 보면 크랭크 반지름(20 mm)의 몇 배인가요?",
         "블록을 손으로 밀어서 바퀴를 돌려 보세요. 블록이 맨 끝에 있을 때는 왜 바퀴가 안 돌아갈까요? 그때 크랭크와 연결봉은 어떤 모양인가요?"],
    simplify=[
        "모델(크랭크 25.5, 연결봉 87, 바퀴 반지름 42.5)을 뒤판 폭(230 mm)에 맞게 줄였어요: 크랭크 20, 연결봉 68, 바퀴 반지름 30. 연결봉이 크랭크의 3.4배인 비율과 기울기 최대 17도는 모델과 같아요. 오가는 거리는 25.5 의 2배인 51 에서 40 mm 로 줄었어요. "
        "모델 크기 그대로는 안 돼요: 바퀴(지름 85)를 뒤판 왼쪽 끝 안에 두려면 축이 왼쪽에서 넷째 줄(구멍 D8)이어야 하고, 그러면 블록 긴 홈의 안내 꼬치가 Q8·R8 보다 오른쪽이라 블록 오른쪽 끝이 뒤판 오른쪽 끝을 13 mm 넘어요. "
        "크랭크 22 까지는 들어가지만 바퀴 왼쪽이 뒤판 끝에서 2 mm, 블록 끝이 4 mm 로 빠듯하고 안내 꼬치 사이가 30 mm 로 줄어 블록이 안내에 걸려 끼기 쉬워요. 20 이면 40 mm 라 훨씬 덜 끼어요.",
        f"모델의 ㄷ자 안내틀(위아래 가로대) 대신, 블록의 긴 홈에 꼬치 둘({GA_H}, {GB_H})을 꿰어 곧게 미끄러지게 했어요. 블록이 모델(24 mm)보다 길어졌어요({BLK_END + BW:.0f} mm). 모델의 앞 덮개판(앞을 가리는 판)은 없어요.",
        "크랭크 핀은 손잡이 꼬치가 겸해요(바퀴 돋을에 꼭 끼운 꼬치에 연결봉 눈이 끼워져 돌아요). 블록 쪽 핀은 블록과 한 몸으로 뽑아 꼬치·고리를 줄였어요. 연결봉은 모델처럼 바퀴·블록보다 앞쪽 판에 있어요.",
        f"축 자리를 모델의 자리에서 가장 가까우면서 바퀴가 뒤판 안에 들어오는 구멍 {AX_H} 로 옮겼어요. 안내 꼬치 자리({GA_H}·{GB_H})는 원래 그림에 없는 보충이에요(블록이 달리는 줄이 축과 같은 높이).",
        "바퀴 살(축에서 테로 뻗은 막대) 6개와 테(바퀴 둘레)·허브는 모델처럼 두고(가운데 허브는 앞으로 10 mm 솟아 꼬치를 길게 감싸요. 손잡이를 눌러도 바퀴가 안 기울게요), 모델의 살 가운데 보강하는 줄(리브)과 받침 기둥은 뺐어요. 바퀴 속 창은 살 사이에 그대로 있어요. 모델의 쇠 핀 대신 손잡이 꼬치가 크랭크 핀이라 돋을 구멍 바닥을 막아 두었어요(꼬치가 뒤판 구멍에 빠지지 않게).",
    ],
    note="세 부품 모두 서포트(받침)가 필요 없어요. 바퀴와 블록은 판을 바닥에 눕히고 돋을·핀이 위로 서게, 연결봉은 납작하게 눕혀서 뽑아요. "
         "채움 20% 이상, 벽 3겹 이상으로 뽑아요. 블록의 한 몸 핀은 꼬치와 같은 굵기라 고리가 꼬치에 끼듯 끼어요. 고리가 안 들어가면 핀을 사포로 살짝 다듬고, 헐렁하면 핀에 종이테이프를 한 겹 감고 끼워요. 손잡이 꼬치는 바퀴 돋을 구멍에 꼭 끼워야 하니, 헐거우면 새 꼬치를 써요. 바퀴 가운데 허브가 꼬치를 길게 감싸서, 손잡이를 옆으로 눌러도 바퀴가 거의 안 기울어요.",
)


# ═════════════════ 그림 ═════════════════
Fig = K.Fig
notes = K.notes
COL = dict(wheel=("#fbbf77", "#b45309"), block=("#93c5fd", "#1d4ed8"), rod=("#fca5a5", "#b91c1c"))


def _plans(theta):
    """앞에서 본 평면 모양(뒤판 좌표)"""
    (cx, cy), (qx, qy), beta = kin(theta)
    wheel = affinity.translate(affinity.rotate(wheel_plan_g(), theta, origin=(0, 0)), AX[0], AY)
    block = affinity.translate(block_plan_g(), qx, qy)
    rod = affinity.translate(affinity.rotate(rod_plan_g(), beta, origin=(0, 0)), cx, cy)
    return dict(wheel=wheel, block=block, rod=rod, c=(cx, cy), q=(qx, qy), beta=beta)


def _scene(f, theta, title, sub):
    f.board(rows=(4, 11))
    p = _plans(theta)
    f.path(p["wheel"], COL["wheel"][0], COL["wheel"][1], 1.2, 1.0)
    f.path(p["block"], COL["block"][0], COL["block"][1], 1.2, 1.0)
    f.path(p["rod"], COL["rod"][0], COL["rod"][1], 1.2, 0.8)
    f.path(Point(*p["q"]).buffer(PIN_D / 2, 24), "#fde68a", "#92400e", 1.0)
    f.skewer_end(AX[0], AY, name="")
    f.skewer_end(GA[0], AY, name="")
    f.skewer_end(GB[0], AY, name="")
    f.skewer_end(p["c"][0], p["c"][1], name="")
    f.text(AX[0] + 7, AY - 9.5, AX_H, "hn", "start")
    f.text(GA[0], AY + 8.5, GA_H, "hn")
    f.text(GB[0], AY + 8.5, GB_H, "hn")
    f.text(0, 150, title, "t")
    f.text(0, 141, sub, "s")
    return p


def draw():
    out = []
    f = Fig(1240, 760)
    f.text(20, 28, f"092 보통의 크랭크 운동 조립 — 뒤판 구멍 {AX_H}(바퀴 축), {GA_H}·{GB_H}(안내 꼬치)", "h", "start", px=True)
    s = 2.5
    cases = [(0.0, "1) 바퀴 0도: 블록이 가장 오른쪽(사점)", "크랭크와 연결봉이 한 줄로 쭉 펴졌어요"),
             (90.0, "2) 바퀴 90도: 연결봉이 가장 기울어요", "블록은 가운데쯤, 연결봉은 위로 비스듬히"),
             (180.0, "3) 바퀴 180도: 블록이 가장 왼쪽(사점)", "크랭크와 연결봉이 한 줄로 겹쳐 접혔어요"),
             (270.0, "4) 바퀴 270도: 다시 가운데쯤으로", "블록은 오른쪽으로 되돌아가요")]
    for k, (th, t, sub) in enumerate(cases):
        col, row = k % 2, k // 2
        f.at(36 + 115 * s + col * 610, 50 + 154 * s + row * 310, s)
        p = _scene(f, th, t, sub)
        if k == 0:
            f.label(AX[0], AY - 24, -98, 50, "크랭크 바퀴(주황)", "start")
            f.label(p["c"][0] + 30, p["c"][1] + 4, -30, 112, "연결봉(분홍)", "start")
            f.label(p["q"][0] + 62, p["q"][1] - 4, 50, 66, "미끄럼 블록(파랑)", "start")
        if k == 1:
            f.arc_arrow(AX[0], AY, 36, 290, 345)
            f.label(p["c"][0], p["c"][1], -62, 118, "손잡이 꼬치 = 크랭크 핀", "start")
    y = notes(f, 50 + 112 * s + 310 + 40, [
        f"조립: 1) {SK_AX_LEN} mm 꼬치를 {AX_H}, {SK_LEN} mm 꼬치 2개를 {GA_H}·{GB_H}.  2) 바퀴와 고리(2 mm).  3) 미끄럼 블록과 안내 고리(2 mm) 둘.  4) 연결봉과 핀 고리(2 mm).  5) 50 mm 손잡이 꼬치와 고리(2 mm).",
        "색: 주황 = 크랭크 바퀴, 파랑 = 미끄럼 블록(한 몸 핀은 연한 노랑 동그라미), 분홍 = 연결봉(투명하게 그려서 아래가 보여요). 모두 출력 부품이고, 갈색 동그라미는 꼬치 끝이에요.",
        f"바퀴가 한 바퀴 돌면 블록은 한 번 왕복해요. 왕복 거리 {2 * E:g} mm = 크랭크 반지름 {E:g} mm 의 2배. 1)과 3)이 블록이 멈추는 맨 끝(사점)이에요.",
    ])
    f.h = y + 12
    out.append(f.save("092-assembly.svg", "092 보통의 크랭크 운동 조립 그림(구멍 C8·M8·Q8)"))

    # ── 부품 그림 ──
    f = Fig(1160, 720)
    f.text(20, 30, "092 보통의 크랭크 운동 — 출력 부품 3개 (위에서 본 모양, 앞쪽이 위)", "h", "start", px=True)
    f.at(210, 260, 3.0)
    f.printed(wheel_plan_g(), 1.0, "hp", 1.2)
    f.printed(boss_ring_plan(), 1.0, "hp2", 1.2)
    f.printed(hub_ring_plan(), 1.0, "hp2", 1.2)
    f.path(Point(E, 0).buffer(K.FIT_D / 2, 24), "#ffffff", "#334155", 1.0)
    f.label(0, 0, -33, 40, "축 구멍", "end")
    f.label(E, 0, 25, 46, f"손잡이 꼬치 구멍(꼬치 {Z_BOSS_TOP - KNOB_Z0:.1f} mm 물림)", "start")
    f.label(-R_W * 0.72, R_W * 0.45, -45, 8, "살 6개", "end")
    f.dimension(-R_W, -R_W - 14, R_W, -R_W - 14, f"바퀴 지름 {2 * R_W:g}", off=(0, 13))
    f.text(0, -R_W - 30, "크랭크 바퀴 (1개, 한 몸)", "t")
    f.text(0, -R_W - 38, f"축에서 손잡이 꼬치 구멍까지 {E:g}. 축 구멍 둘레의 작은 띠가 앞으로 솟은 허브", "s")
    # 연결봉
    f.at(600, 150, 3.0)
    f.printed(rod_plan_g(), 1.0, "hp", 1.2)
    f.label(L, 0, L - 10, 20, "블록 핀에 끼우는 눈", "start")
    f.label(0, 0, 0, 20, "손잡이 꼬치에 끼우는 눈", "start")
    f.dimension(0, -ROD_HW - 6, L, -ROD_HW - 6, f"눈 사이 {L:g}", off=(0, 13))
    f.text(L / 2, -ROD_HW - 22, "연결봉 (1개)", "t")
    # 블록
    f.at(160, 560, 2.4)
    f.printed(block_plan_g(), 1.0, "hp", 1.2)
    f.path(Point(0, 0).buffer(R_BB, 32), "none", "#7c2d12", 0.9, 1.0, dash="3 2")
    f.path(Point(0, 0).buffer(PIN_D / 2, 32), "#fde68a", "#92400e", 1.0)
    f.label(0, 0, -8, 20, "한 몸 핀", "end")
    f.label((S0 + S1) / 2, 0, (S0 + S1) / 2, 20, f"긴 홈(폭 {K.TURN_D:g}, 꼬치 둘이 꿰어요)", "start")
    f.dimension(-BW, -BW - 7, BLK_END, -BW - 7, f"길이 {BLK_END + BW:.0f}", off=(0, 13))
    f.text((BLK_END - BW) / 2, -BW - 24, "미끄럼 블록 (1개, 핀과 한 몸)", "t")
    y0 = 672
    f.text(20, y0, "꼬치 자르기 (지름 5 mm 대나무 꼬치)", "t", "start", px=True)
    notes(f, y0 + 18, [
        f"{SK_AX_LEN} mm 1개: 바퀴 축 {AX_H}.   {SK_LEN} mm 2개: 안내 {GA_H}·{GB_H}.   {SK_KNOB} mm 1개: 손잡이이자 크랭크 핀.   멈춤 고리: 얇은 것(2 mm) 5개.   살 것: 꼬치 말고 없음.",
    ])
    f.h = 720
    out.append(f.save("092-parts.svg", "092 보통의 크랭크 운동 부품 그림"))
    out.append(draw_steps())
    return out


def draw_steps():
    p = _plans(THETA0)
    wheel, block, rod = p["wheel"], p["block"], p["rod"]
    cx, cy = p["c"]
    qx, qy = p["q"]
    ring = lambda x, y: Point(x, y).buffer(K.RING_OD / 2, 32).difference(Point(x, y).buffer(K.RING_D / 2, 24))
    skA = [AX_H, GA_H, GB_H]
    base = [("뒤판", K.BOARD_T, "board")]
    st_t = "꼬치 옆모습(왼쪽이 뒤판, 오른쪽이 앞)"
    steps = [
        dict(cap=f"무대는 똑바로 세워요. 꼬치 4개를 표대로 잘라요. {SK_AX_LEN} mm 한 개, {SK_LEN} mm 두 개, {SK_KNOB} mm 한 개예요.", sk_old=[]),
        dict(cap=f"{SK_AX_LEN} mm 꼬치를 {AX_H} 에, {SK_LEN} mm 꼬치를 {GA_H}·{GB_H} 에 꼭 끼워요. 뒤끝을 뒤판 뒷면과 나란히 맞춰요.", sk=skA,
             stack=base + [(f"{AX_H} 꼬치 앞 {SK_Z0 + SK_AX_LEN:g}", SK_Z0 + SK_AX_LEN, "gap")], stack_title=st_t),
        dict(cap=f"크랭크 바퀴를 {AX_H} 꼬치에 끼우고 얇은 고리를 끼워 막아요. 높은 돋을(볼록한 자리)이 앞쪽이에요.", new=[wheel, ring(AX[0], AY)], sk_old=skA,
             stack=base + [("", Z_PW, "gap"), ("바퀴·허브", HUB_TOP - Z_PW, "new"), ("", 0.5, "gap"), ("고리2", 2, "ring")], stack_title=st_t),
        dict(cap=f"미끄럼 블록의 긴 홈을 {GA_H}·{GB_H} 꼬치에 끼우고, 얇은 고리 2개로 막아요. 핀이 달린 쪽이 왼쪽이에요.",
             new=[block, ring(GA[0], AY), ring(GB[0], AY)], old=[wheel, ring(AX[0], AY)], sk_old=skA),
        dict(cap="연결봉의 눈 하나를 블록 핀에 끼우고, 다른 눈은 바퀴 돋을 위에 얹어요. 얇은 고리를 블록 핀 끝에 끼워요.",
             new=[rod, ring(qx, qy)], old=[wheel, block, ring(AX[0], AY), ring(GA[0], AY), ring(GB[0], AY)], sk_old=skA),
        dict(cap="50 mm 손잡이 꼬치를 연결봉 눈을 지나 바퀴 돋을 구멍 바닥에 닿게 꽂고, 얇은 고리를 끼워요.",
             new=[Point(cx, cy).buffer(K.SKEWER_D / 2 + 0.6, 24), ring(cx, cy)], old=[wheel, block, rod, ring(AX[0], AY), ring(GA[0], AY), ring(GB[0], AY), ring(qx, qy)],
             sk_old=skA, text=[(cx - 4, cy + 8, "손잡이")]),
        dict(cap="손잡이를 돌려요. 한 바퀴에 블록이 한 번 왕복해요. 반대로도 돌려 봐요.", old=[wheel, block, rod], sk_old=skA,
             spin=[(AX[0], AY, 38.0, 20, 75)], arrows=[(PX_MIN + 10, AY - 16, PX_MAX + 10, AY - 16)]),
    ]
    return K.step_sheet("092-steps.svg", "092 보통의 크랭크 운동 — 만드는 순서(앞에서 본 모양)", steps,
                        cols=("A", "U"), rows=(4, 12), turn=0, per_row=3, pw=395,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 꼬치(파란 글자 = 구멍 이름).",
                              f"그림은 뒤판의 가운데 부분만 그렸어요. 실제 뒤판은 바퀴 왼쪽 끝에서 {AX[0] - R_W - K.BOARD_X[0]:g} mm, 블록 오른쪽 끝에서 {K.BOARD_X[1] - (PX_MAX + BLK_END):.0f} mm 더 이어져요."])


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    d = solids(THETA0)
    return dict(
        turn=0,
        view=dict(az=-28, el=24, zoom=1.35),
        steps=[
            dict(text=f"무대를 똑바로 세워요. 꼬치 4개를 표대로 잘라 끝을 사포로 다듬어요({SK_AX_LEN} mm 1개, {SK_LEN} mm 2개, {SK_KNOB} mm 1개).", add=[]),
            dict(text=f"{SK_AX_LEN} mm 꼬치를 {AX_H} 에, {SK_LEN} mm 꼬치를 {GA_H}·{GB_H} 구멍에 앞쪽에서 꼭 끼워요. 뒤끝을 뒤판 뒷면과 나란하게 맞춰요(앞으로 {AX_H} 는 {SK_Z0 + SK_AX_LEN:g} mm, 나머지는 {SK_Z0 + SK_LEN:g} mm 나와요).",
                 add=[dict(kind="skewer", len=SK_AX_LEN, at=AX_H, solid=d["sk_ax"]),
                      dict(kind="skewer", len=SK_LEN, at=GA_H, solid=d["sk_a"]),
                      dict(kind="skewer", len=SK_LEN, at=GB_H, solid=d["sk_b"])]),
            dict(text=f"크랭크 바퀴를 {AX_H} 꼬치에 끼워요. 가운데 허브(꼬치를 길게 감싸는 통)와 높은 돋을(볼록하게 솟은 자리, 손잡이 꼬치 구멍)이 앞쪽이에요. 얇은 고리(2 mm)를 꼬치 끝에 끼워 바퀴를 막아 줘요. 바퀴와 고리 사이에 0.5 mm(종이 몇 장 두께) 틈을 남겨요.",
                 add=[dict(kind="print", file="092-wheel.stl", solid=d["wheel"]),
                      dict(kind="ring", t=2, solid=d["ring_ax"])]),
            dict(text=f"미끄럼 블록의 긴 홈을 {GA_H}·{GB_H} 꼬치에 끼워요. 핀이 달린 쪽이 왼쪽이에요. 얇은 고리(2 mm) 2개를 꼬치 끝에 끼워 블록을 막아 줘요.",
                 add=[dict(kind="print", file="092-block.stl", solid=d["block"]),
                      dict(kind="ring", t=2, solid=d["ring_a"]),
                      dict(kind="ring", t=2, solid=d["ring_b"])]),
            dict(text="연결봉의 눈 하나를 블록 핀에 끼우고, 다른 눈은 바퀴의 높은 돋을 위에 얹어요. 얇은 고리(2 mm)를 블록 핀 끝에 끼워요.",
                 add=[dict(kind="print", file="092-rod.stl", solid=d["rod"]),
                      dict(kind="ring", t=2, solid=d["ring_w"])]),
            dict(text="50 mm 손잡이 꼬치를 연결봉의 눈을 지나 바퀴 돋을 구멍에 바닥에 닿을 때까지 꽂아요. 얇은 고리(2 mm)를 연결봉 위에 끼워요. 연결봉과 고리 사이에 0.5 mm(종이 몇 장 두께) 틈을 남겨요.",
                 add=[dict(kind="skewer", len=SK_KNOB, at="손잡이", solid=d["knob"]),
                      dict(kind="ring", t=2, solid=d["ring_h"])]),
            dict(text="손잡이를 돌려 봐요. 바퀴가 한 바퀴 돌 때 블록이 한 번 오갔다 와요. 반대로도 돌려 봐요. "
                      "블록을 손으로 밀어서는 맨 끝(사점)에서 바퀴를 못 넘겨요. 그럴 땐 손잡이를 돌려 넘겨요.", add=[]),
        ])
