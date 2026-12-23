# 089 증기 기관 밸브용 편심(구멍판 방식) — 편심 원판 · 띠(스트랩) 막대 · 밸브 막대 · 덮개
# 3D 모델 src/mm507/models/m089.ts, 키트 src/mm507/kit/k089.ts, 설계표 docs/mm507-sheets/089.md. 좌표 mm = 모델 × 50.
#   x 오른쪽 +, y 위 +(책상 0), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z −6~0).
# 원리(모델과 같음): 축에 박힌 편심 원판(반지름 25, 축에서 13.5 어긋남)을 둥근 띠가 감싸요. 원판이 돌면 띠의 가운데가 축 둘레로
#   반지름 13.5 의 원을 그리고, 띠에서 뻗은 편심 막대(가운데에서 끝 구멍까지 100)는 끝 구멍이 곧은 가로줄 위에 놓이도록 ±7.76° 흔들려요.
#   막대 끝 구멍에 핀으로 이은 밸브 막대는 안내 속에서 곧게 오가요. 한 바퀴에 한 번 왕복, 왕복 거리 = 어긋난 양의 2배 = 27 mm.
# 출력으로 바꾼 곳:
#   · 띠를 둘로 가르고 볼트로 조이는 대신 띠는 한 덩어리로 두고, 원판 뒤쪽 턱(원판과 한 몸)과 앞쪽 덮개 판이 띠를 앞뒤로 막아요.
#     조립은 띠를 앞에서 씌우고 덮개를 덮는 순서(서포트 없음). 덮개 가운데 구멍은 고리보다 좁아서
#     앞 고리(바깥 지름 10)가 덮개를 막고, 덮개는 원판에서 솟은 손잡이 기둥에 꿰여 원판과 함께 돌아요(방향이 하나뿐).
#   · 판화에 없는 밸브 막대 끝·안내는 모델처럼 보충: 막대 끝 구멍에 핀으로 잇고, 안내 블록 대신 꼬치 둘이 막대의 긴 홈을 꿰어요.
#   · 손잡이는 원판과 한 몸인 기둥(덮개를 뚫고 나옴)에 세운 꼬치. 손 힘이 덮개를 거치지 않아 덮개가 들리지 않아요. 축 자리는 모델(−57.5)에서 가장 가까운 구멍(D8 = −70)으로 옮겼어요(뒤판 가장자리 안에 들이려고).
import math
from functools import lru_cache

import core as K
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

NO = 89
NAME = "증기 기관 밸브용 편심"
MODEL = "m089"

DEG = math.pi / 180

# ── 모델 값(×50) ──
E = 0.27 * 50                    # 어긋난 양(편심량) 13.5
R_D = 0.5 * 50                   # 원판 반지름 25
L = 2.0 * 50                     # 띠 가운데 ~ 막대 끝 구멍 100
SHEET_STROKE = 2 * E             # 설계표: 행정 = 편심량의 2배 = 27
SHEET_TILT = 7.76                # 설계표: 막대 흔들림 ±7.76°

# ── 구멍판 위 자리 ──
AX_H, GA_H, GB_H = "D8", "Q8", "S8"
AX, GA, GB = K.hole(AX_H), K.hole(GA_H), K.hole(GB_H)     # (−70, 90), (60, 90), (80, 90)
AY = AX[1]

# ── 원판(편심 원판) ──
GAP = 0.3                        # 원판 ~ 띠 틈(반지름 방향)
R_FL = 29.0                      # 뒤쪽 턱(원판과 한 몸)·앞 덮개 판 반지름
R_POCKET = 21.0                  # 원판 속을 비운 자리 반지름(테 4 mm)
R_HUB = 10.5                     # 축 둘레 허브 반지름
T_FL = 2.0                       # 뒤쪽 턱 두께
CLR_Z = 0.5                      # 띠 앞뒤 틈(한쪽)
T_STRAP = 6.0
CORE_TOP = T_FL + CLR_Z + T_STRAP + CLR_Z      # 9.0  원판 몸통 윗면(덮개가 얹히는 면)
T_CAP = 2.5                      # 덮개 판 두께
CAP_D = round(K.SKEWER_D + 0.8, 3)   # 덮개 가운데 구멍(꼬치에 헐겁고 고리 바깥 지름 10 보다 훨씬 좁음)

# ── 띠(스트랩) + 편심 막대 ──
R_SI = R_D + GAP                 # 띠 안쪽 반지름 25.3 (모델 25.1)
R_SO = R_SI + 4.0                # 띠 바깥 29.3
ARM_R0, ARM_R1 = 7.0, 6.0        # 막대 폭 반지름: 띠 쪽 7(폭 14) → 끝 구멍 6(폭 12)
ARM_X0 = 30.0

# ── 밸브 막대 ──
ROD_W = 12.0
T_ROD = 4.0
SLOT_MARGIN = 0.5
END_WALL = 2.5

# ── 손잡이 기둥(원판과 한 몸, 덮개를 뚫고 나옴) ──
KNOB_D = 22.0                    # 축에서 손잡이 꼬치까지(원판이 두꺼운 쪽)
KNOB_BR = 6.5                    # 손잡이 기둥 반지름
KNOB_TOP = 15.5                  # 원판 뒷면에서 기둥 윗면까지
KNOB_DEPTH = 9.0                 # 꼬치 물림
KNOB_CLR = 0.25                  # 기둥과 덮개 구멍 사이 틈
SK_KNOB = 35

# ── 앞뒤(z) 쌓기(뒤판 앞면 0) ──
Z_RING0 = 0.0                    # 뒤 고리 2 mm (0~2)
Z_SH = 2.0                       # 원판 뒷면
Z_STRAP = Z_SH + T_FL + CLR_Z    # 4.5
Z_CAP = Z_SH + CORE_TOP          # 11.0 덮개 뒷면
Z_ROD = Z_STRAP + T_STRAP + CLR_Z    # 11.0 밸브 막대 뒷면(띠 끝 구멍 위)
Z_CAP1 = Z_CAP + T_CAP           # 13.5 덮개 앞면
GAP_FRONT = 0.5                  # 안내 앞 고리와 밸브 막대 사이
GAP_CAP = 1.2                    # 앞 고리와 덮개 사이(원판이 꼬치 위에서 기울 때 앞뒤 고리에 한꺼번에 끼지 않게 넉넉히)
Z_RING_F = Z_CAP1 + GAP_CAP      # 14.7 앞 고리 2 mm (14.7~16.7)
Z_RING_G = Z_ROD + T_ROD + GAP_FRONT  # 15.5 안내 앞 고리 2 mm
SK_Z0 = -8.0                     # 꼬치 뒤끝(뒤판 뒷면 −6 보다 2 mm 뒤)
SK_LEN = 30
PIN_Z0 = Z_STRAP - 0.5           # 막대 뒷면에서 뒤로 뻗은 이음 돌기 뒤끝 4.0(띠 눈을 꿰뚫음)
PIN_LEN = Z_ROD - PIN_Z0         # 이음 돌기 길이 7.0
PIN_D = K.SKEWER_D - 0.2         # 이음 돌기 굵기(띠 끝 구멍의 도는 구멍 안에서 돎)
KNOB_Z0 = Z_SH + KNOB_TOP - KNOB_DEPTH   # 8.5 손잡이 꼬치 뒤끝
KNOB_Z1 = KNOB_Z0 + SK_KNOB

# ── 막대 움직임 범위 ──
PX_MAX = AX[0] + E + L           # 43.5 (원판 가운데가 오른쪽, 막대가 가장 오른쪽)
PX_MIN = AX[0] - E + L           # 16.5
HW = K.TURN_D / 2
S0 = (GA[0] - PX_MAX) - HW - SLOT_MARGIN        # 홈 시작(핀에서)
S1 = (GB[0] - PX_MIN) + HW + SLOT_MARGIN        # 홈 끝
ROD_END = S1 + END_WALL

# ── 무게·힘 ──
RHO = 1.24e-3                    # PLA g/mm³
FILL = 0.55                      # 채움 20 %·벽 3겹일 때 / 꽉 찬 무게
G_ACC = 9.81e-3                  # N/g
MU_LIST = (0.3, 0.5)
HAND_N = 10.0                    # 손잡이 꼬치 끝을 옆으로 미는 힘
TOL_V = 0.01                     # 겹침 허용 부피(세제곱 mm)
PEG_PULL = 15.0                  # 꼭 끼운 꼬치·고리가 미끄러지기 시작하는 힘 N(n133·n145 와 같은 값)
E_BAM = 10000.0                  # 대나무 꼬치 휨 탄성(n060 과 같은 값)
LIM_SK = 60.0 / 1.1              # 대나무 꼬치 휨 한도(n058 의 낮게 잡은 강도 60 나누기 1.1)
FINGER_D, FINGER_LEN = 16.0, 15.0  # 손가락 굵기(지름)와 꼬치 끝을 감싸 쥐는 길이

SKEWERS = [
    dict(len=SK_LEN, count=3, use=f"축 꼬치({AX_H})와 안내 꼬치 둘({GA_H}, {GB_H}) — 모두 같은 길이", at=[AX_H, GA_H, GB_H]),
    dict(len=SK_KNOB, count=1, use="손잡이(편심 원판의 기둥에 꼭 끼워요)", at=[]),
]
RINGS = {2: 4, 4: 0}
BUY = []


# ═════════════════ 모양 ═════════════════
def _sk(x, y, z0, z1):
    return K.prism(Point(x, y).buffer(K.SKEWER_D / 2, 32), z0, z1)


def _ring(t, od=K.RING_OD):
    return K.prism(Point(0, 0).buffer(od / 2, 48).difference(Point(0, 0).buffer(K.RING_D / 2, 48)), 0, t)


def knob_circle():
    return Point(KNOB_D, 0).buffer(KNOB_BR, 64)


def knob_ring():
    return knob_circle().difference(K.fit_hole(KNOB_D, 0))


def knob_rib():
    """손잡이 기둥을 축 둘레 허브와 원판 테에 잇는 갈비(기둥 굵기 그대로)"""
    return LineString([(0, 0), (E + R_POCKET + 1.0, 0)]).buffer(KNOB_BR, cap_style=2)


@lru_cache(None)
def pocket():
    p = Point(E, 0).buffer(R_POCKET, 128).difference(Point(0, 0).buffer(R_HUB, 96)).difference(knob_rib())
    return p.buffer(-1.2, 16).buffer(1.2, 16)


def flange_plan():
    return Point(E, 0).buffer(R_FL, 160).difference(K.turn_hole())


def core_plan():
    return Point(E, 0).buffer(R_D, 160).difference(pocket()).difference(K.turn_hole())


def cap_plate_plan():
    """덮개: 가운데는 고리보다 좁은 구멍, 옆은 손잡이 기둥이 지나는 구멍"""
    return Point(E, 0).buffer(R_FL, 160).difference(Point(0, 0).buffer(CAP_D / 2, 64)).difference(Point(KNOB_D, 0).buffer(KNOB_BR + KNOB_CLR, 64))


def strap_plan():
    ring_o = Point(0, 0).buffer(R_SO, 160)
    arm = unary_union([Point(ARM_X0, 0).buffer(ARM_R0, 64), Point(L, 0).buffer(ARM_R1, 64)]).convex_hull
    return unary_union([ring_o, arm]).difference(Point(0, 0).buffer(R_SI, 160)).difference(K.turn_hole(L, 0))


def rod_plan():
    body = LineString([(0, 0), (ROD_END - ROD_W / 2, 0)]).buffer(ROD_W / 2, 64)
    slot = LineString([(S0 + HW, 0), (S1 - HW, 0)]).buffer(HW, 48)
    return body.difference(slot)


# ═════════════════ 출력 부품 ═════════════════
@lru_cache(None)
def sheave_make():
    m = K.layers([(flange_plan(), 0.0, T_FL), (core_plan(), T_FL - 0.01, CORE_TOP), (knob_circle(), CORE_TOP - 0.01, KNOB_TOP)])
    return m - K.prism(K.fit_hole(KNOB_D, 0), KNOB_TOP - KNOB_DEPTH, KNOB_TOP + 1.0)


@lru_cache(None)
def cap_make():
    return K.prism(cap_plate_plan(), 0.0, T_CAP)


@lru_cache(None)
def strap_make():
    return K.prism(strap_plan(), 0.0, T_STRAP)


@lru_cache(None)
def rod_make():
    """조립 자세: 막대 판은 z 0~T_ROD, 이음 돌기는 판 뒷면에서 뒤로(z −PIN_LEN~0) 뻗어 띠 끝 구멍을 꿰뚫음"""
    return K.prism(rod_plan(), 0.0, T_ROD) + K.prism(Point(0, 0).buffer(PIN_D / 2, 48), -PIN_LEN, 0.01)


@lru_cache(None)
def rod_print():
    """뽑는 자세: 판이 바닥, 이음 돌기가 위로 섬"""
    return rod_make().rotate((180.0, 0.0, 0.0)).translate((0.0, 0.0, T_ROD))


PARTS = [
    dict(file="089-sheave.stl", label="편심 원판(뒤쪽 턱 + 속 빈 몸통 + 손잡이 기둥, 한 몸)", count=1, make=sheave_make,
         pose="뒤쪽 턱(넓은 판)이 바닥에 닿고 손잡이 기둥이 위로 서게 뽑아요"),
    dict(file="089-cap.stl", label="덮개 판(좁은 가운데 구멍 + 손잡이 기둥이 지나는 구멍)", count=1, make=cap_make,
         pose="납작하게 눕혀서 뽑아요"),
    dict(file="089-strap.stl", label="띠(스트랩) + 띠 막대(한 몸)", count=1, make=strap_make,
         pose="납작하게 눕혀서 뽑아요(막대가 판 위에서 층 결을 따라가게)"),
    dict(file="089-rod.stl", label="밸브 막대(긴 홈 + 뒤로 뻗은 이음 돌기, 한 몸)", count=1, make=rod_print,
         pose="판을 바닥에 눕히고 이음 돌기가 위로 서게 뽑아요(받침 없어요)"),
]


# ═════════════════ 움직임(입체를 실제로 놓는다) ═════════════════
def kin(theta, off=(0.0, 0.0)):
    """원판을 theta 도 돌렸을 때 띠 가운데(cx, cy), 띠 기울기(도), 막대 끝 구멍 x. off = 띠가 틈 안에서 비껴난 양"""
    th = theta * DEG
    cx = AX[0] + E * math.cos(th) + off[0]
    cy = AY + E * math.sin(th) + off[1]
    al = math.asin((AY - cy) / L)
    return cx, cy, al / DEG, cx + L * math.cos(al)


def solids(theta, off=(0.0, 0.0), sh=(0.0, 0.0), rod_dy=0.0, rod_tilt=0.0):
    """조립 좌표(뒤판 앞면 z=0)에 놓은 모든 조각. sh = 원판·덮개·손잡이가 꼬치 둘레 놀음으로 비껴난 양"""
    cx, cy, al, px = kin(theta, (off[0] + sh[0], off[1] + sh[1]))
    th = theta * DEG
    d = {}
    d["sheave"] = sheave_make().rotate((0, 0, theta)).translate((AX[0] + sh[0], AY + sh[1], Z_SH))
    d["cap"] = cap_make().rotate((0, 0, theta)).translate((AX[0] + sh[0], AY + sh[1], Z_CAP))
    d["strap"] = strap_make().rotate((0, 0, al)).translate((cx, cy, Z_STRAP))
    rod = rod_make()
    if rod_tilt:
        mid = (GA[0] + GB[0]) / 2 - px
        rod = rod.translate((-mid, 0, 0)).rotate((0, 0, rod_tilt)).translate((mid, 0, 0))
    d["rod"] = rod.translate((px, AY + rod_dy, Z_ROD))
    kx, ky = AX[0] + sh[0] + KNOB_D * math.cos(th), AY + sh[1] + KNOB_D * math.sin(th)
    d["knob"] = _sk(kx, ky, KNOB_Z0, KNOB_Z1)
    d["sk_ax"] = _sk(AX[0], AY, SK_Z0, SK_Z0 + SK_LEN)
    d["sk_ga"] = _sk(GA[0], AY, SK_Z0, SK_Z0 + SK_LEN)
    d["sk_gb"] = _sk(GB[0], AY, SK_Z0, SK_Z0 + SK_LEN)
    d["ring_r"] = _ring(2.0).translate((AX[0], AY, Z_RING0))
    d["ring_f"] = _ring(2.0).translate((AX[0], AY, Z_RING_F))
    d["ring_ga"] = _ring(2.0).translate((GA[0], AY, Z_RING_G))
    d["ring_gb"] = _ring(2.0).translate((GB[0], AY, Z_RING_G))
    return d


def _bb(m):
    return m.bounding_box()


def _hit(a, b):
    ba, bb = _bb(a), _bb(b)
    if ba[0] >= bb[3] or bb[0] >= ba[3] or ba[1] >= bb[4] or bb[1] >= ba[4] or ba[2] >= bb[5] or bb[2] >= ba[5]:
        return 0.0
    return float((a ^ b).volume())


def overlaps(d, skip=()):
    """모든 쌍의 겹침 부피 중 가장 큰 것과 그 쌍(skip 에 든 쌍은 뺀다)"""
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


# ═════════════════ 힘: 막대가 안내에서 기울어 끼는지 ═════════════════
def jam_eta(theta, mu, nu):
    """띠 막대가 밸브 막대를 밀(nu=+1)·끌(nu=-1) 때 안내(꼬치 둘)에서 마찰로 먹히는 정도.
    돌려주는 값 = 막대 끝 힘 1 당 밸브 쪽으로 실제 전해지는 힘(1 에 가까울수록 좋고, 0 이하면 끼임).
    막대는 두 꼬치에 홈 벽이 닿아 옆 힘을 받고, 닿은 곳마다 마찰 mu 곱하기 누르는 힘이 움직임을 막아요."""
    cx, cy, al, px = kin(theta)
    a = al * DEG
    x1, x2 = GA[0] - px, GB[0] - px
    fy = nu * math.sin(a)
    fx = abs(math.cos(a))
    h = K.TURN_D / 2
    # 옆 힘 a1 + a2 = fy,  모멘트: a1(-x1 + nu mu h) + a2(-x2 + nu mu h) = 0
    m = np.array([[1.0, 1.0], [-x1 + nu * mu * h, -x2 + nu * mu * h]])
    a1, a2 = np.linalg.solve(m, np.array([fy, 0.0]))
    return fx - mu * (abs(a1) + abs(a2)), abs(a1) + abs(a2)


def jam_scan():
    out = {}
    for mu in MU_LIST:
        worst, n_at, th_at = 9.0, 0.0, 0.0
        for th in np.arange(0.0, 360.0, 2.0):
            for nu in (1, -1):
                eta, nn = jam_eta(th, mu, nu)
                if eta < worst:
                    worst, n_at, th_at = eta, nn, th
        out[mu] = (worst, n_at, th_at)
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


def measure_rod_x(d):
    """밸브 막대 입체의 이음 돌기(판 뒤로 뻗은 기둥)를 잘라 그 가운데 x"""
    s = _slice(d["rod"], Z_ROD - PIN_LEN / 2)
    g = max(getattr(s, "geoms", [s]), key=lambda q: q.area)
    return g.centroid.x


def measure_strap(d):
    """띠 입체에서 안쪽 구멍 가운데와 끝 구멍 구멍 가운데를 재서 (띠 가운데, 끝 구멍, 기운 각)"""
    s = _slice(d["strap"], Z_STRAP + T_STRAP / 2)
    hs = _holes_of(s)
    big = max(hs, key=lambda t: t[2])
    small = min(hs, key=lambda t: t[2])
    ang = math.degrees(math.atan2(small[1] - big[1], small[0] - big[0]))
    return (big[0], big[1]), (small[0], small[1]), ang


def measure_ecc():
    """원판 입체에서 뒤쪽 턱의 가운데와 축 구멍 가운데의 거리(편심량)"""
    s = _slice(sheave_make(), T_FL / 2)
    hs = _holes_of(s)
    hb = min(hs, key=lambda t: t[2])
    b = s.geoms[0].exterior.bounds if hasattr(s, "geoms") else s.exterior.bounds
    ccx, ccy = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
    return math.hypot(ccx - hb[0], ccy - hb[1]), (b[2] - b[0]) / 2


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


def knob_stress():
    """손잡이 꼬치 끝(손이 닿는 곳)을 옆으로 HAND_N 밀 때, 원판 몸통 위로 솟은 기둥을 0.2 mm 마다 실제 입체에서 잘라
    굽힘 응력(층이 기둥을 가로지르므로 층 사이 응력)을 재서 가장 큰 곳. 단위 메가파스칼"""
    sh = sheave_make()
    tip = KNOB_Z1 - Z_SH
    best = None
    z = CORE_TOP + 0.05
    while z <= KNOB_TOP - 0.1:
        g = _slice(sh, z)
        sig = HAND_N * (tip - z) / _modulus(g)
        if best is None or sig > best[0]:
            best = (sig, z, g.bounds[2] - g.bounds[0])
        z += 0.2
    return best


# ═════════════════ 덮개·원판이 앞으로 빠지지 않음 ═════════════════
SHIFT = (K.TURN_D - K.SKEWER_D) / 2 + 0.01       # 꼬치 둘레에서 옆으로 비껴날 수 있는 양


@lru_cache(None)
def cap_hold():
    """입체를 실제로 앞으로 옮김(원판 12자세, 옆으로 비껴난 9자리).
    돌려줌: (놀음만큼만 갔을 때 덮개와 고리 겹침의 최댓값, 더 갈 때 덮개~고리 최솟값, 원판을 덮개보다 더 앞으로 밀 때 원판~덮개 최솟값, 띠를 앞으로 밀 때 띠~덮개 최솟값)"""
    sh = (CAP_D - K.SKEWER_D) / 2
    offs = [(0.0, 0.0)] + [(sh * math.cos(a * DEG), sh * math.sin(a * DEG)) for a in range(0, 360, 45)]
    free, stop, shv, stp = 0.0, 1e9, 1e9, 1e9
    for th in range(0, 360, 30):
        d = solids(float(th))
        for o in offs:
            free = max(free, _hit(d["cap"].translate((*o, GAP_CAP - 0.02)), d["ring_f"]))
            stop = min([stop] + [_hit(d["cap"].translate((*o, GAP_CAP + z)), d["ring_f"]) for z in (0.1, 0.3, 0.6, 1.0, 1.5, 2.0, 3.0)])
        shv = min([shv] + [_hit(d["sheave"].translate((0.0, 0.0, z)), d["cap"]) for z in (0.1, 0.5, 1.0, 2.0)])
        stp = min([stp] + [_hit(d["strap"].translate((0.0, 0.0, CLR_Z + z)), d["cap"]) for z in (0.1, 0.5, 1.0, 2.0)])
    return free, stop, shv, stp


@lru_cache(None)
def hand_pull():
    """손 10 N 으로 손잡이 꼬치 끝을 앞으로 당기거나 옆으로 밀 때 앞 고리가 받는 힘.
    손 힘은 원판 → 덮개 → 앞 고리 → 축 꼬치 → 뒤판 구멍으로 가요. 원판은 구멍 놀음만큼 기울고 꼬치도 휘어요. 그렇게 기울어 앞 고리에 닿은 채
    뒤쪽이 뒤 고리나 뒤판에 닿으면 지렛대가 되어 고리가 받는 힘이 커져요. 다 기운 입체를 24방향으로 놓아 닿는지 봐요."""
    ei = E_BAM * math.pi * K.SKEWER_D ** 4 / 64
    play = 2 * SHIFT / CORE_TOP
    bend = HAND_N * float(np.mean([math.hypot(KNOB_Z1 - z, KNOB_D) for z in np.linspace(0.0, Z_CAP, 40)])) * Z_CAP / ei
    phi = play + bend
    sh, cp = sheave_make().translate((0.0, 0.0, Z_SH)), cap_make().translate((0.0, 0.0, Z_CAP))
    front, back = _ring(2.0).translate((0.0, 0.0, Z_RING_F)), _ring(2.0).translate((0.0, 0.0, Z_RING0))
    board = K.prism(box(-60.0, -60.0, 60.0, 60.0), -K.BOARD_T, 0.0)
    hard, zm = 0.0, (Z_SH + Z_CAP) / 2
    for k in range(0, 360, 15):
        def tilt(m, dz):
            return m.translate((0.0, 0.0, -zm)).rotate((0.0, 0.0, -float(k))).rotate((0.0, -phi / DEG, 0.0)).rotate((0.0, 0.0, float(k))).translate((0.0, 0.0, zm + dz))
        lo, hi = -2.0, 2.5
        for _ in range(12):
            md = (lo + hi) / 2
            if float((tilt(cp, md) ^ front).volume()) > 1e-3:
                hi = md
            else:
                lo = md
        t = tilt(sh, lo)
        hard = max(hard, float((t ^ back).volume()), float((t ^ board).volume()))
    s_sk = HAND_N * math.hypot(KNOB_Z1, KNOB_D) / (math.pi * K.SKEWER_D ** 3 / 32)
    # 덮개: 고리(반지름 5)가 구멍 둘레를 누를 때 판이 뚫리는 전단
    s_cap = HAND_N / (math.pi * K.RING_OD * T_CAP)
    return dict(phi=phi / DEG, play=play / DEG, hard=hard, sk=s_sk, cap=s_cap)


def overhang_worst(make):
    """층마다 바로 아래 층(1 mm 둘레 넓힘) 밖으로 나온 넓이 중 가장 큰 것 — 받침 없이 뽑히는지"""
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


# ═════════════════ 조립 순서(입체 경로) ═════════════════
THETA0 = 90.0     # 조립 그림·단계 그림의 자세(원판 가운데가 위)

ORDER = [
    ("꼬치 셋", ["sk_ax", "sk_ga", "sk_gb"]),
    ("뒤 고리와 편심 원판", ["ring_r", "sheave"]),
    ("띠", ["strap"]),
    ("덮개 판과 앞 고리", ["cap", "ring_f"]),
    ("밸브 막대(이음 돌기가 띠 끝 구멍에 꽂힘)", ["rod"]),
    ("안내 앞 고리 둘", ["ring_ga", "ring_gb"]),
    ("손잡이 꼬치", ["knob"]),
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
    rows.append(K.row("꼬치 자리가 뒤판 구멍 위(축, 안내 둘은 같은 가로줄)", ok_h,
                      f"축 {AX_H}{AX}, 안내 {GA_H}{GA}·{GB_H}{GB}, 안내 사이 {GB[0] - GA[0]:.0f} mm "
                      f"(모델 축 자리 −57.5 에서 {AX[0] + 57.5:.1f} mm 왼쪽으로 옮김)"))

    # 2 입체에서 잰 편심량·왕복 거리·흔들림 각(세 바퀴, 매 5도, 앞으로·거꾸로)
    e_meas, r_meas = measure_ecc()
    pxs, angs, ccs = {}, [], []
    for th in range(-1080, 1081, 5):
        d = {k: v for k, v in solids(float(th)).items() if k in ("strap", "rod")}
        px = measure_rod_x(d)
        (bx, by), (ex, ey), ang = measure_strap(d)
        pxs[th] = px
        angs.append(ang)
        ccs.append((th, bx, by, ex, ey))
    vals = list(pxs.values())
    stroke = max(vals) - min(vals)
    tilt = max(abs(a) for a in angs)
    drift = max(abs(pxs[th] - pxs[th + 360]) for th in range(-1080, 721, 5))
    rev = max(abs(pxs[th] - pxs[-th]) for th in range(0, 1081, 5))
    rows.append(K.row("원판이 어긋난 양(입체에서 잼): 턱 가운데와 축 구멍 가운데 거리", abs(e_meas - E) < 0.02,
                      f"{e_meas:.3f} mm (모델 {E:g}), 원판 반지름 {r_meas:.2f} mm (모델 {R_D:g})"))
    rows.append(K.row("왕복 거리 = 어긋난 양의 2배(입체에서 잼, 세 바퀴를 5도 간격으로)", abs(stroke - SHEET_STROKE) < 0.1,
                      f"{stroke:.3f} mm (어긋난 양 {E:g} 의 2배 = {2 * E:g}), 막대 끝 구멍 x 는 {min(vals):.2f} ~ {max(vals):.2f}"))
    rows.append(K.row("막대 흔들림 각(띠 입체에서 잼)이 설계표 7.76도와 같음", abs(tilt - SHEET_TILT) < 0.1,
                      f"위아래 각각 최대 {tilt:.2f}도(설계표 {SHEET_TILT}도)"))
    rows.append(K.row("여러 바퀴 이어 돌려도 어긋남이 안 쌓이고, 거꾸로 돌려도 똑같음", drift < 1e-6 and rev < 1e-6,
                      f"세 바퀴 앞뒤로 매 5도에서 한 바퀴 뒤 막대 자리 차 {drift:.1e} mm, 거꾸로 돌린 자리 차 {rev:.1e} mm (되돌이 잠금 없음)"))

    # 3 겹침: 모든 쌍, 세 바퀴(앞으로 한 바퀴, 거꾸로 한 바퀴 포함) 15도 간격
    worst, who = 0.0, ""
    n = 0
    for th in range(-360, 721, 15):
        v, w = overlaps(solids(float(th)))
        n += 1
        if v > worst:
            worst, who = v, f"{w}(자세 {th}도)"
    rows.append(K.row("부품 쌍마다 겹침 0(원판·덮개·띠·밸브 막대·꼬치·고리 모두, 15도 간격 세 바퀴)", worst <= TOL_V,
                      f"자세 {n}개, 가장 큰 겹침 {worst:.4f} 세제곱 mm {who}"))

    # 4 놀음: 원판·덮개가 꼬치 둘레 놀음(구멍 틈 한쪽)만큼, 또 0.3 mm 까지 비껴나고, 띠가 틈 안에서 비껴나도
    play_h = (K.TURN_D - K.SKEWER_D) / 2 - 0.005
    w4, who4, m4 = 0.0, "", 0
    w4b, who4b = 0.0, ""
    dirs = [(math.cos(a * DEG), math.sin(a * DEG)) for a in range(0, 360, 45)]
    gaps = ((0, 0), (0.25, 0), (-0.25, 0), (0, 0.25), (0, -0.25))
    for th in range(0, 360, 90):
        for s_ in dirs:
            for g in gaps:
                v, w = overlaps(solids(float(th), off=g, sh=(play_h * s_[0], play_h * s_[1])))
                m4 += 1
                if v > w4:
                    w4, who4 = v, f"{w}(자세 {th}도)"
                v, w = overlaps(solids(float(th), off=g, sh=(0.3 * s_[0], 0.3 * s_[1])), skip=(("sheave", "sk_ax"),))
                if v > w4b:
                    w4b, who4b = v, f"{w}(자세 {th}도)"
    rows.append(K.row(f"꼬치 놀음: 원판·덮개가 구멍 틈({play_h:.2f} mm)만큼 비껴나고 띠가 틈 안에서 비껴나도 모든 쌍 겹침 0", w4 <= TOL_V,
                      f"자세 {m4}개, 가장 큰 겹침 {w4:.4f} 세제곱 mm {who4}"))
    rows.append(K.row("꼬치 놀음 0.3 mm 까지 원판·덮개·손잡이가 비껴나도 띠·덮개·밸브 막대와 겹침 0(원판~축 꼬치는 구멍 틈이 막아 줘요)", w4b <= TOL_V,
                      f"자세 {m4}개, 가장 큰 겹침 {w4b:.4f} 세제곱 mm {who4b}"))

    # 5 안내 끼임
    js = jam_scan()
    rows.append(K.row("안내에서 안 끼임: 마찰 0.3·0.5 모두 끝 힘이 밸브 쪽으로 전해짐(1 이면 손실 없음)",
                      all(js[mu][0] > 0.4 for mu in MU_LIST),
                      "; ".join(f"마찰 {mu:g}: 가장 나쁠 때 {js[mu][0]:.2f} (원판 {js[mu][2]:.0f}도, 옆 누름 합 {js[mu][1]:.2f}배)" for mu in MU_LIST)
                      + f". 안내 꼬치 둘 사이 {GB[0] - GA[0]:.0f} mm, 가장 먼 안내까지 {GB[0] - PX_MIN:.1f} mm"))
    play = (K.TURN_D - K.SKEWER_D) / (GB[0] - GA[0]) / DEG
    clear_rod = 0.0
    half = (K.TURN_D - K.SKEWER_D) / 2
    for kw in ({"rod_tilt": 0.9 * play}, {"rod_tilt": -0.9 * play}, {"rod_dy": 0.9 * half}, {"rod_dy": -0.9 * half}):
        for th in (0, 90, 180, 270):
            d = solids(float(th), **kw)
            clear_rod = max(clear_rod, _hit(d["rod"], d["sk_ga"]), _hit(d["rod"], d["sk_gb"]))
    rows.append(K.row("안내 놀음으로 막대가 기울어도(홈 폭 − 꼬치 굵기) 꼬치와 안 닿음", clear_rod <= TOL_V,
                      f"막대가 흔들 수 있는 각 약 {play:.2f}도(밸브 막대는 안내 둘 사이 {GB[0] - GA[0]:.0f} mm 로 곧게 서요), 겹침 {clear_rod:.4f} 세제곱 mm"))
    # 홈 끝 여유: 한 바퀴 내내 안내 꼬치가 홈의 양 끝에서 떨어져 있음(입체를 놓고 홈 구멍의 가로 범위를 잼)
    end_gap = 9e9
    for th in range(0, 360, 5):
        d = solids(float(th))
        rp = _slice(d["rod"], Z_ROD + T_ROD / 2)
        sl = max((Polygon(r) for p in getattr(rp, "geoms", [rp]) for r in p.interiors), key=lambda q: q.area)
        x0, _, x1, _ = sl.bounds
        for gx in (GA[0], GB[0]):
            end_gap = min(end_gap, gx - K.SKEWER_D / 2 - x0, x1 - gx - K.SKEWER_D / 2)
    wall_gap = (K.TURN_D - K.SKEWER_D) / 2
    rows.append(K.row("한 바퀴 내내 안내 꼬치가 홈 양 끝에서 0.4 mm 이상 떨어짐", end_gap >= 0.4,
                      f"가장 가까울 때 꼬치 겉~홈 끝 {end_gap:.2f} mm(옆 벽과는 한쪽 {wall_gap:.2f} mm 틈)"))

    # 6 띠가 빠지지 않는 구조
    d0 = solids(90.0)
    up = float((d0["strap"].translate((0, 0, 1.0)) ^ d0["cap"]).volume())
    dn = float((d0["strap"].translate((0, 0, -1.0)) ^ d0["sheave"]).volume())
    ov_fl = R_FL - R_SI
    sp = _slice(sheave_make(), T_FL + 3.0)
    sp_out = max(sp.geoms, key=lambda p: p.area) if hasattr(sp, "geoms") else sp
    cx_, cy_ = E, 0.0
    gap_real = R_SI - max(math.hypot(x - cx_, y - cy_) for x, y in sp_out.exterior.coords)
    rows.append(K.row("띠가 앞뒤로 빠지지 않음(앞으로 1 mm 올리면 덮개와, 뒤로 1 mm 내리면 뒤쪽 턱과 겹침)", up > 0.5 and dn > 0.5,
                      f"앞 겹침 {up:.1f}, 뒤 겹침 {dn:.1f} 세제곱 mm. 턱·덮개가 띠 안쪽을 덮는 폭 {ov_fl:.1f} mm, 앞뒤 틈 한쪽 {CLR_Z} mm"))
    fr, stp_, shv, st_ = cap_hold()
    catch = K.RING_OD / 2 - CAP_D / 2 - (CAP_D - K.SKEWER_D) / 2
    rows.append(K.row("덮개가 앞으로 안 빠짐(입체를 앞으로 옮겨 봄: 덮개는 앞 고리에, 원판과 띠는 덮개에 걸림)",
                      fr <= TOL_V and min(stp_, shv, st_) > 0.3 and catch >= 1.0,
                      f"덮개 가운데 구멍 {CAP_D:g} mm 가 고리 바깥 {K.RING_OD:g} mm 보다 좁음. 덮개는 고리까지 {GAP_CAP:g} mm 만 놀고(그때 겹침 {fr:.4f}), 0.1~3 mm 더 가면 12자세·옆으로 비껴난 9자리 모두 고리와 {stp_:.1f} 세제곱 mm 넘게 겹침. "
                      f"옆으로 다 비껴나도 고리가 구멍 둘레를 {catch:.1f} mm 물음. 원판이 앞으로 가면 덮개와 {shv:.0f}, 띠가 앞으로 가면 덮개와 {st_:.0f} 세제곱 mm 넘게 겹침"))
    hp = hand_pull()
    rows.append(K.row(f"손잡이를 10 뉴턴으로 당기거나 밀어도 앞 고리와 축 꼬치가 안 미끄러짐({PEG_PULL / 1.1:.1f} 뉴턴 아래)", hp["hard"] <= TOL_V and HAND_N <= PEG_PULL / 1.1 and hp["sk"] <= LIM_SK and hp["cap"] < 9.0,
                      f"원판은 구멍 놀음 {hp['play']:.1f}도에 꼬치 휨까지 더해 {hp['phi']:.1f}도까지 기욺. 그렇게 기울어 앞 고리에 닿은 입체를 24방향으로 놓아 보면 뒤쪽은 뒤 고리에도 뒤판에도 안 닿아서(겹침 {hp['hard']:.4f}) 지렛대가 되지 않고, "
                      f"고리는 앞으로 당기는 힘 {HAND_N:.0f} 뉴턴만 받음(기울이는 힘은 꼬치가 옆으로 받음). 손잡이는 원판과 한 몸이라 덮개를 들어 올리지 않음. 축 꼬치 뿌리 휨 {hp['sk']:.0f} 메가파스칼(한도 {LIM_SK:.0f}), 덮개 구멍 둘레 전단 {hp['cap']:.2f}"))
    rows.append(K.row("원판 ~ 띠 틈 0.3 mm 안팎(입체에서 잼)과 돌 때 마찰", 0.2 <= gap_real <= 0.45,
                      f"원판 몸통 둘레와 띠 안쪽 사이 {gap_real:.2f} mm, 돌 때는 띠 안쪽이 몸통 바깥에 미끄러져요"))

    # 7 손잡이
    ks = knob_stress()
    tip_z = KNOB_Z1
    # 손가락(지름 16 mm 원기둥)이 꼬치 끝 15 mm 를 감싸 쥠: 손잡이가 한 바퀴 도는 24자세마다 다른 부품과의 거리를 입체로 잼
    fg_min, fg_who, fk_min = 9e9, "", 9e9
    for th in range(0, 360, 15):
        d = solids(float(th))
        kx, ky = AX[0] + KNOB_D * math.cos(th * DEG), AY + KNOB_D * math.sin(th * DEG)
        finger = K.prism(Point(kx, ky).buffer(FINGER_D / 2, 48), tip_z - FINGER_LEN, tip_z)
        for k, m in d.items():
            if k == "knob":
                continue
            if k == "sheave":                       # 꼬치를 물고 있는 기둥 자신은 빼고 나머지 원판만
                m = m - K.prism(Point(kx, ky).buffer(KNOB_BR + 0.1, 48), Z_SH + CORE_TOP, 60.0)
            g = float(finger.min_gap(m, 40.0))
            if g < fg_min:
                fg_min, fg_who = g, k
        free = _sk(kx, ky, KNOB_Z0 + KNOB_DEPTH, tip_z)
        for k, m in d.items():
            if k in ("knob", "sheave"):
                continue
            fk_min = min(fk_min, float(free.min_gap(m, 40.0)))
    # 뒤판 가장자리·바닥판: 손가락 원기둥 둘레(옆으로)
    side = min(AX[0] - K.BOARD_X[0] - KNOB_D - FINGER_D / 2, AY - K.BASE_TOP - KNOB_D - FINGER_D / 2, K.BOARD_Y[1] - AY - KNOB_D - FINGER_D / 2)
    rows.append(K.row("손잡이 꼬치: 축에서 18 mm 이상, 8 mm 이상 물림, 끝은 뒤판에서 60 mm 이내",
                      KNOB_D >= 18 and KNOB_DEPTH >= 8 and tip_z <= 60,
                      f"축에서 {KNOB_D:.0f} mm, 물림 {KNOB_DEPTH:.0f} mm(기둥 속 막힌 구멍, 그 뒤로 살 {KNOB_TOP - KNOB_DEPTH:.1f} mm), 끝 높이 {tip_z:.1f} mm, 앞으로 나온 길이 {SK_KNOB - KNOB_DEPTH:.0f} mm"))
    rows.append(K.row("손가락 자리: 손가락(지름 16 mm 원기둥이 꼬치 끝 15 mm 를 감쌈)이 한 바퀴 내내 다른 부품에서 12 mm 이상, 뒤판 가장자리·바닥판에서도 12 mm 이상 떨어짐",
                      fg_min >= 12 and side >= 12 and fk_min >= 3,
                      f"손가락 굵기 원기둥(뒤판에서 {tip_z - FINGER_LEN:.1f}~{tip_z:.1f} mm 높이)은 가장 가까운 부품({fg_who})에서 {fg_min:.1f} mm 떨어짐(24자세), "
                      f"뒤판 가장자리·바닥판·위 끝까지 옆으로 {side:.0f} mm, 꼬치가 앞으로 나온 {SK_KNOB - KNOB_DEPTH:.0f} mm 전체로는 다른 부품에서 {fk_min:.1f} mm 이상"))
    rows.append(K.row("손잡이 기둥 굵기(옆으로 10 뉴턴에 12 메가파스칼 미만, 층 사이 응력)", ks is not None and ks[0] < 12.0,
                      f"가장 센 곳 {ks[0]:.1f} 메가파스칼(원판 몸통 위 {ks[1] - CORE_TOP:.1f} mm, 지름 {ks[2]:.1f} mm)"))
    # 8 무게와 마찰
    m_st, cg_st = mass_cg(strap_make())
    m_rod, _ = mass_cg(rod_make())
    m_sh, cg_sh = mass_cg(sheave_make())
    m_cap, cg_cap = mass_cg(cap_make())
    fr_core = max(MU_LIST) * m_st * G_ACC * R_D                       # 띠 무게가 원판 몸통에 눌려 미끄러지는 마찰 돌림힘
    fr_guide = max(MU_LIST) * m_rod * G_ACC * E                        # 막대 무게가 안내에 눌려 미끄러지는 마찰(힘 곱하기 거리 어림)
    hand = (fr_core + fr_guide) / KNOB_D
    ecc_torque = (m_sh * cg_sh[0] + m_cap * cg_cap[0]) * G_ACC         # 원판+덮개 무게중심이 축에서 옆으로 떨어져 만드는 돌림힘
    hub_fr = 0.5 * (m_sh + m_cap) * G_ACC * (K.TURN_D / 2)
    rows.append(K.row("손으로 돌리는 힘: 마찰이 아주 작음(마찰 0.5 로 어림)", hand < 0.5,
                      f"띠 {m_st:.0f} g·밸브 막대 {m_rod:.0f} g 의 마찰을 손잡이 자리 힘으로 바꾸면 약 {hand:.2f} 뉴턴(손가락 하나로 충분해요)"))
    rows.append(K.row("손을 놓으면 무거운 쪽이 아래로 내려앉음(원판+덮개 무게 돌림힘이 축 마찰보다 큼)", ecc_torque > hub_fr,
                      f"무게 돌림힘 {ecc_torque:.2f} 곱하기 mm 쯤, 축 마찰 돌림힘 {hub_fr:.2f}(마찰 0.5): 약 {ecc_torque / hub_fr:.1f}배. 그래서 손을 놓으면 원판이 조금 돌아 무거운 쪽이 아래로 가요"))

    # 9 조립 순서
    wp, who = assembly_paths()
    rows.append(K.row("조립 순서대로 앞쪽에서 곧게 밀어 넣어짐(60 mm 위에서 1 mm 씩, 앞서 끼운 것과 안 부딪힘)", wp <= TOL_V,
                      f"가장 큰 겹침 {wp:.4f} 세제곱 mm {who}"))

    # 10 살 두께·출력
    plans = dict(턱=flange_plan(), 몸통=core_plan(), 덮개=cap_plate_plan(),
                 손잡이_기둥=knob_ring(), 띠=strap_plan(), 밸브막대=rod_plan())
    walls = {k: K.min_wall(g) for k, g in plans.items()}
    wmin = min(v for v in walls.values() if v is not None)
    thin = max(K.D.thin_area(g) for g in plans.values())
    rows.append(K.row("살 두께 2 mm 이상(구멍·홈·속 빈 자리 둘레)과 얇은 곳 없음", wmin >= K.MIN_WALL and thin < 1.0,
                      f"가장 얇은 구멍 둘레 {wmin:.2f} mm, 2 mm 보다 얇은 넓이 {thin:.2f} 제곱 mm; "
                      + ", ".join(f"{k} {v:.1f}" for k, v in walls.items() if v is not None)))
    oh = {p["file"]: overhang_worst(p["make"]) for p in PARTS}
    rows.append(K.row("받침 없이 뽑힘(층마다 아래 층 둘레 1 mm 밖으로 나온 넓이)", all(v[0] < 1.0 for v in oh.values()),
                      ", ".join(f"{k.replace('089-', '').replace('.stl', '')} {v[0]:.2f} 제곱 mm" for k, v in oh.items())))
    wt = {p["file"]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()),
                      ", ".join(f"{k.replace('089-', '').replace('.stl', '')} {'예' if v else '아니오'}" for k, v in wt.items())))
    # 11 꼬치 길이와 높이
    sk_front = SK_Z0 + SK_LEN
    front_end = max(Z_RING_F + 2.0, Z_RING_G + 2.0)
    d_ = solids(THETA0)
    rb = d_["rod"].bounding_box()
    sb = d_["strap"].bounding_box()
    pin_ok = rb[2] <= sb[2] + 1e-6 and rb[2] <= Z_STRAP and rb[2] + PIN_LEN >= Z_STRAP + T_STRAP     # 이음 돌기가 띠 눈 두께 전부를 꿰뚫음
    knob_in_hole = KNOB_Z0 >= Z_SH + T_FL + 2.0 and Z_SH + KNOB_TOP >= Z_CAP1 + GAP_CAP + 0.5
    rows.append(K.row("꼬치 길이(5 mm 단위)·앞으로 내민 길이 40 mm 이하·고리가 꼬치 안", sk_front - 0.0 <= 40 and sk_front >= front_end + 1.0
                      and SK_LEN % 5 == 0 and SK_KNOB % 5 == 0,
                      f"축·안내 꼬치 {SK_LEN} mm(뒤 2 mm, 앞으로 {sk_front:.0f} mm), 가장 앞 고리 끝 {front_end:.1f} mm, 꼬치는 모두 4개({SK_LEN} mm 3개, {SK_KNOB} mm 1개)"))
    rows.append(K.row("앞뒤 쌓기: 원판 뒷면 2, 띠 4.5~10.5, 덮개 뒷면 11, 밸브 막대 11~15, 막대 뒷면의 이음 돌기가 띠 끝 구멍을 꿰뚫음(입체에서 잼)",
                      pin_ok and knob_in_hole and abs(Z_CAP - (Z_STRAP + T_STRAP + CLR_Z)) < 1e-9,
                      f"원판 {Z_SH:.1f}~{Z_SH + CORE_TOP:.1f}(손잡이 기둥 ~{Z_SH + KNOB_TOP:.1f}), 띠 {Z_STRAP:.1f}~{Z_STRAP + T_STRAP:.1f}, 덮개 {Z_CAP:.1f}~{Z_CAP1:.1f}, 앞 고리 {Z_RING_F:.1f}~{Z_RING_F + 2:.1f}, "
                      f"막대 판 {Z_ROD:.1f}~{Z_ROD + T_ROD:.1f}, 이음 돌기 {rb[2]:.1f}~{Z_ROD:.1f}(굵기 {PIN_D:.1f})"))
    # 12 뒤판 안
    xs_lo, xs_hi, ys_lo, ys_hi = 9e9, -9e9, 9e9, -9e9
    for th in range(0, 360, 10):
        d = solids(float(th))
        for k in ("strap", "cap", "sheave", "rod"):
            b = d[k].bounding_box()
            xs_lo, xs_hi = min(xs_lo, b[0]), max(xs_hi, b[3])
            ys_lo, ys_hi = min(ys_lo, b[1]), max(ys_hi, b[4])
    rows.append(K.row("뒤판·바닥판 안에 들어감(한 바퀴 내내 가장자리에서 2 mm 이상, 바닥판 위 4 mm 이상)",
                      xs_lo >= K.BOARD_X[0] + 2 and xs_hi <= K.BOARD_X[1] - 2 and ys_lo >= K.BASE_TOP + 4 and ys_hi <= K.BOARD_Y[1] - 2,
                      f"가로 {xs_lo:.1f}~{xs_hi:.1f}(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}), 세로 {ys_lo:.1f}~{ys_hi:.1f}(바닥판 윗면 {K.BASE_TOP:g}, 뒤판 위 끝 {K.BOARD_Y[1]:g})"))
    return rows


# ═════════════════ 안내 글 ═════════════════
CAP_TXT = (f"덮개 판의 큰 구멍을 원판의 손잡이 기둥에, 작은 가운데 구멍을 {AX_H} 꼬치에 맞춰 끼워요. 구멍 자리 때문에 방향은 하나뿐이에요. "
           f"얇은 고리(2 mm)를 {AX_H} 꼬치 앞에 끼워요. 가운데 구멍은 고리보다 좁아서, 고리가 덮개를 막고 덮개는 띠를 막아 줘요. 고리와 덮개 사이는 1 mm 조금 넘게 띄워요.")

GUIDE = dict(
    principle="편심은 가운데가 한쪽으로 어긋난 둥근 원판이에요. 원판 가운데가 축에서 13.5 mm 어긋나 있어서, 축이 돌면 원판 가운데는 작은 원(반지름 13.5 mm)을 그려요. "
              "원판을 둥근 띠(스트랩)가 감싸고 있어서 띠도 같이 작은 원을 그리며 밀려다녀요. 띠에서 뻗은 막대(띠 막대)의 끝은 밸브 막대에 꽂혀 있고, 밸브 막대는 안내 꼬치 둘에 꿰어 곧은 줄(왼쪽 오른쪽) 위에서만 움직일 수 있어서, "
              "띠 막대는 조금 흔들리면서(위아래 7.8도쯤) 끝을 왼쪽 오른쪽으로 오가게 해요. 오가는 거리는 어긋난 양의 2배인 27 mm 예요. "
              "원판이 한 바퀴 돌면 막대 끝이 한 번 왕복해요. 증기 기관(증기의 힘으로 움직이는 기계)에서는 이 막대가 밸브(증기가 드나드는 문을 여닫는 부품)를 열고 닫아요. "
              "다음 번호 90번은 이 장치를 바꾼 것으로, 둥근 띠 대신 길쭉한 홈이 파인 틀(요크)을 써서 막대가 흔들리지 않게 해요.",
    steps=[
        "꼬치 4개를 표대로 잘라요(30 mm 3개, 35 mm 1개). 끝은 사포로 매끈하게 다듬어요.",
        f"뒤판 구멍 {AX_H}(축), {GA_H}, {GB_H}(안내)에 30 mm 꼬치를 앞쪽에서 꼭 끼워요. 뒤로 2 mm, 앞으로 22 mm 나오게 해요.",
        f"얇은 고리(2 mm) 1개를 {AX_H} 꼬치에 끼워 뒤판 앞면에 붙여요. 이어서 편심 원판을 끼워요. 넓은 판(뒤쪽 턱)이 뒤로, 손잡이 기둥(꼬치를 꽂는 둥근 기둥)이 앞으로 가게 해요.",
        "띠(스트랩)를 앞에서 원판에 씌워요. 띠가 원판 몸통을 감싸고 뒤쪽 턱 위에 놓여요. 띠 막대는 오른쪽으로 뻗어요.",
        CAP_TXT,
        f"밸브 막대의 긴 홈을 {GA_H}·{GB_H} 꼬치에 끼우고, 막대 뒷면의 이음 돌기(뒤로 뻗은 동그란 기둥)를 띠 막대 끝 구멍에 꽂아요. 밸브 막대는 띠 위에 얹혀요.",
        f"얇은 고리(2 mm) 2개를 {GA_H}·{GB_H} 꼬치 앞에 하나씩 끼워 밸브 막대가 빠지지 않게 해요.",
        "35 mm 손잡이 꼬치를 원판의 손잡이 기둥 구멍에 끝까지 꽂아요.",
        "손잡이를 돌려 봐요. 반대로도 돌려 봐요. 밸브 막대가 곧게 왼쪽 오른쪽으로 오가는 거리를 자로 재 봐요(27 mm). 손을 놓으면 원판이 두꺼워 보이는 무거운 쪽이 아래로 가도록 조금 돌아요. 고장이 아니에요.",
    ],
    ask=["손잡이를 한 바퀴 돌리면 밸브 막대는 몇 번 왕복하나요? 오가는 거리를 재 보면 원판이 어긋난 양(13.5 mm)의 몇 배인가요?",
         "밸브 막대 대신 띠 막대 끝에 손을 대 보세요. 막대 끝이 곧게 가지 않고 위아래로 흔들려요. 밸브 막대는 왜 곧게 오갈 수 있을까요?"],
    simplify=[
        "원판 속을 파내고(벽 두께 4 mm), 뒤쪽 턱과 앞 덮개 판이 띠를 앞뒤로 막아 빠지지 않게 했어요. 모델은 띠를 둘로 가르고 볼트로 조였어요. "
        "출력에서는 볼트 대신 띠를 앞에서 씌우고 덮개를 덮는 방식으로 바꿨어요(서포트 없이 뽑혀요).",
        "손잡이 꼬치는 원판에서 솟은 기둥에 꽂아요. 덮개 판은 이 기둥에 꿰여 원판과 함께 돌고, 좁은 가운데 구멍이 고리에 걸려 앞으로 빠지지 않아요. 모델에는 덮개와 손잡이가 없어요.",
        f"밸브 막대 끝과 안내는 모델처럼 판화에 없는 보충이에요. 모델의 네모 안내 블록 대신 꼬치 둘({GA_H}, {GB_H})이 막대의 긴 홈을 꿰어요. 두 꼬치 사이 {GB[0] - GA[0]:.0f} mm 라서 막대가 기울어 끼지 않아요.",
        f"축 자리를 모델(가로 −57.5 mm)에서 가장 가까운 구멍 {AX_H}(가로 −70 mm, 높이 90 mm)로 옮겼어요. 왼쪽으로 12.5 mm 옮겨서 막대 끝이 뒤판 오른쪽 가장자리 안에 들어와요. 치수는 모델과 같아요(어긋난 양 13.5, 원판 25, 막대 100).",
        f"원판과 띠 사이 틈은 모델의 0.1 mm 에서 {GAP} mm 로 넓혔어요(출력이 안 끼게). 띠 두께는 3.75 mm 에서 4 mm 로 했어요. 막대 끝 구멍은 모델의 둥근 눈 모양 그대로 두었어요.",
        "모델의 밸브 막대는 포크와 핀이 달린 네모 막대예요. 출력에서는 한 판으로 만든 막대에 긴 홈을 뚫고, 핀은 막대 뒷면에서 뒤로 뻗은 이음 돌기로 만들어서 꼬치를 하나 줄였어요.",
    ],
    note="네 부품 모두 서포트(받침)가 필요 없어요. 편심 원판은 넓은 뒤쪽 턱이 바닥에 닿고 손잡이 기둥이 위로 서게 뽑아요. "
         "덮개 판과 띠와 밸브 막대는 납작하게 눕혀서 뽑아요. 채움 20% 이상, 벽 3줄 이상으로 뽑아요. 원판과 띠 사이는 0.3 mm 틈이라 뽑고 나서 끼워 보고, "
         "안 돌면 띠 안쪽을 사포로 살짝 다듬어요.",
)


# ═════════════════ 그림 ═════════════════
Fig = K.Fig
notes = K.notes
RED = "#dc2626"
COL = dict(sheave=("#fbbf77", "#b45309"), strap=("#93c5fd", "#1d4ed8"), cap=("#86efac", "#15803d"), rod=("#fca5a5", "#b91c1c"))


def _plans(theta):
    """앞에서 본 평면 모양(뒤판 좌표)"""
    cx, cy, al, px = kin(theta)
    rot_ = lambda g, a, o=(0, 0): affinity.rotate(g, a, origin=o)
    mv_ = lambda g, x, y: affinity.translate(g, x, y)
    sheave = mv_(rot_(flange_plan(), theta), AX[0], AY)
    cap_core = mv_(rot_(cap_plate_plan(), theta), AX[0], AY)
    knob = mv_(rot_(knob_circle(), theta), AX[0], AY)
    strap = mv_(rot_(strap_plan(), al), cx, cy)
    rod = mv_(rod_plan(), px, AY)
    return dict(sheave=sheave, cap=cap_core, knob=knob, strap=strap, rod=rod, c=(cx, cy), px=px, al=al,
                knob_xy=(AX[0] + KNOB_D * math.cos(theta * DEG), AY + KNOB_D * math.sin(theta * DEG)))


def _scene(f, theta, title, sub):
    f.board(rows=(3, 13))
    p = _plans(theta)
    f.path(p["sheave"], COL["sheave"][0], COL["sheave"][1], 1.2, 1.0)
    f.path(p["strap"], COL["strap"][0], COL["strap"][1], 1.2, 0.95)
    f.path(p["cap"], COL["cap"][0], COL["cap"][1], 1.4, 0.45)
    f.path(p["knob"], COL["sheave"][0], COL["sheave"][1], 1.2, 0.95)
    f.path(p["rod"], COL["rod"][0], COL["rod"][1], 1.2, 0.95)
    f.skewer_end(AX[0], AY, name="")
    f.skewer_end(GA[0], AY, name="")
    f.skewer_end(GB[0], AY, name="")
    kx, ky = p["knob_xy"]
    f.skewer_end(kx, ky, name="")
    f.skewer_end(p["px"], AY, name="")
    f.text(AX[0] + 7, AY - 9.5, AX_H, "hn", "start")
    f.text(GA[0], AY + 8.5, GA_H, "hn")
    f.text(GB[0], AY + 8.5, GB_H, "hn")
    f.text(0, 167, title, "t")
    f.text(0, 158.5, sub, "s")
    return p


def draw():
    out = []
    f = Fig(1240, 520)
    f.text(20, 28, f"089 증기 기관 밸브용 편심 조립 — 뒤판 구멍 {AX_H}(축), {GA_H}·{GB_H}(안내 꼬치)", "h", "start", px=True)
    s = 1.65
    for k, (th, t, sub) in enumerate([(0.0, "1) 막대가 가장 오른쪽", "편심 원판 가운데가 축 오른쪽에 있을 때"),
                                       (90.0, "2) 원판이 돌아 가운데가 위로 왔을 때", "막대 끝은 그대로 곧은 줄 위, 막대는 조금 기울어요"),
                                       (180.0, "3) 막대가 가장 왼쪽", "편심 원판 가운데가 축 왼쪽에 있을 때")]):
        f.at(28 + 115 * s + k * 405, 62 + 172 * s, s)
        p = _scene(f, th, t, sub)
        if k == 0:
            f.label(p["c"][0] - 21, p["c"][1] - 21, -98, 46, "편심 원판(주황) 위에 덮개 판(초록)", "start")
            f.label(p["c"][0] + 8, p["c"][1] + 29, -10, 123, "띠와 편심 막대(파랑)", "start")
            f.label(p["px"] + 30, AY - 5, 30, 64, "밸브 막대(분홍)", "start")
        if k == 1:
            f.arc_arrow(AX[0], AY, 36, 20, 70)
            f.label(p["knob_xy"][0], p["knob_xy"][1] + 6, 10, 124, "손잡이 기둥(원판과 한 몸)", "start")
    y = notes(f, 62 + 172 * s + 20, [
        f"조립: 1) 꼬치 3개를 {AX_H}·{GA_H}·{GB_H}.  2) 뒤 고리(2 mm)와 편심 원판.  3) 띠.  4) 덮개 판과 앞 고리(2 mm).  5) 밸브 막대(뒷면의 이음 돌기를 띠 끝 구멍에 꽂아요).  6) 안내 앞 고리(2 mm) 둘.  7) 손잡이 꼬치(35 mm).",
        "색: 주황 = 편심 원판(뒤쪽 턱), 파랑 = 띠와 편심 막대, 초록 = 덮개 판(투명하게 그려서 속이 보여요, 가운데 구멍이 고리보다 좁아요), 손잡이는 원판의 기둥에 꽂은 꼬치, 분홍 = 밸브 막대. 모두 출력 부품이고, 갈색 동그라미는 꼬치 끝이에요.",
        f"원판이 한 바퀴 돌면 밸브 막대는 한 번 왕복해요. 왕복 거리 {2 * E:g} mm = 어긋난 양 {E:g} mm 의 2배. 90번은 둥근 띠 대신 길쭉한 요크를 쓰는 변형이에요.",
    ])
    f.h = y + 12
    out.append(f.save("089-assembly.svg", "089 증기 기관 밸브용 편심 조립 그림(구멍 D8·Q8·S8)"))

    # ── 부품 그림 ──
    f = Fig(1060, 740)
    f.text(20, 30, "089 증기 기관 밸브용 편심 — 출력 부품 4개 (위에서 본 모양, 앞쪽이 위)", "h", "start", px=True)
    s = 3.0
    # 편심 원판
    f.at(250, 175, s)
    f.printed(flange_plan(), 1.0, "hp", 1.2)
    f.path(core_plan(), "none", "#7c2d12", 0.9, 1.0, dash="3 2")
    f.printed(knob_ring(), 1.0, "hp2", 1.4)
    f.path(Point(0, 0).buffer(K.TURN_D / 2, 32), "#ffffff", "#334155", 1.0)
    f.path(Point(E, 0).buffer(0.8, 12), "#334155", "none", 0)
    f.label(0, 0, -34, 38, "축 구멍", "end")
    f.label(KNOB_D + 4, -3.5, 46, -30, f"손잡이 기둥(꼬치 {KNOB_DEPTH:.0f} mm 물림)", "start")
    f.label(E + R_D * math.cos(2.3), R_D * math.sin(2.3), 40, 38, "속 빈 몸통(점선)", "start")
    f.dimension(E - R_FL, -R_FL - 5, E + R_FL, -R_FL - 5, f"뒤쪽 턱 지름 {2 * R_FL:.0f}", off=(0, 13))
    f.dimension(0, R_FL + 5, E, R_FL + 5, f"어긋난 양 {E:g}", off=(0, -6))
    f.text(E, -R_FL - 22, "편심 원판 (1개, 한 몸)", "t")
    # 덮개 판
    f.at(740, 175, s)
    f.printed(cap_plate_plan(), 1.0, "hp", 1.2)
    f.path(Point(0, 0).buffer(K.RING_OD / 2, 32), "none", "#7c2d12", 0.9, 1.0, dash="3 2")
    f.label(KNOB_D, KNOB_BR, 34, 36, "손잡이 기둥이 지나는 구멍", "start")
    f.label(-3.5, 3.5, -24, 20, f"가운데 구멍 지름 {CAP_D:g}", "end")
    f.text(E, -R_FL - 29, f"점선 = 멈춤 고리(지름 {K.RING_OD:g}). 가운데 구멍이 고리보다 좁아서 걸려요", "s")
    f.dimension(0, -R_FL - 5, KNOB_D, -R_FL - 5, f"구멍 사이 {KNOB_D:.0f}", off=(0, 13))
    f.text(E, -R_FL - 22, f"덮개 판 (1개, 두께 {T_CAP:g})", "t")
    # 띠 막대
    f.at(160, 500, 2.1)
    f.printed(strap_plan(), 1.0, "hp", 1.2)
    f.label(R_SI * 0.7, R_SI * 0.7, 40, 54, f"띠 안쪽 지름 {2 * R_SI:.1f}(원판 {2 * R_D:.0f} + 틈)", "start")
    f.label(L, 6, L - 12, 34, "끝 구멍(이음 돌기가 꽂히는 구멍)", "start")
    f.dimension(0, -R_SO - 7, L, -R_SO - 7, f"가운데에서 끝 구멍까지 {L:g}", off=(0, 13))
    f.text(L / 2, -R_SO - 26, "띠(스트랩) + 편심 막대 (1개, 한 몸)", "t")
    # 밸브 막대
    f.at(640, 560, 2.5)
    f.printed(rod_plan(), 1.0, "hp", 1.2)
    f.path(Point(0, 0).buffer(PIN_D / 2, 32), "#ffffff", "#7f1d1d", 1.0)
    f.label(0, 0, -6, 30, "이음 돌기(뒤로 뻗은 기둥)", "end")
    f.label((S0 + S1) / 2, 0, (S0 + S1) / 2, 26, f"긴 홈(폭 {K.TURN_D:g}, 꼬치 둘이 꿰어요)", "start")
    f.dimension(0, -9, ROD_END, -9, f"길이 {ROD_END:.0f}", off=(0, 13))
    f.text(ROD_END / 2, -24, "밸브 막대 (1개)", "t")
    y0 = 665
    f.text(20, y0, "꼬치 자르기 (지름 5 mm 대나무 꼬치)", "t", "start", px=True)
    notes(f, y0 + 18, [
        f"30 mm 3개: 축 {AX_H}, 안내 {GA_H}·{GB_H}.   35 mm 1개: 손잡이.   멈춤 고리: 얇은 것(2 mm) 4개.   살 것: 꼬치 말고 없음.",
    ])
    f.h = 710
    out.append(f.save("089-parts.svg", "089 증기 기관 밸브용 편심 부품 그림"))
    out.append(draw_steps())
    return out


def draw_steps():
    p = _plans(THETA0)
    sheave, cap, strap, rod = [p["sheave"], p["knob"]], p["cap"], p["strap"], p["rod"]
    kx, ky = p["knob_xy"]
    rings_g = [Point(x, AY).buffer(K.RING_OD / 2, 32).difference(Point(x, AY).buffer(K.RING_D / 2, 24)) for x in (GA[0], GB[0])]
    skA = [AX_H, GA_H, GB_H]
    base = [("뒤판", K.BOARD_T, "board")]
    r2 = base + [("고리2", 2, "ring")]
    steps = [
        dict(cap="무대는 똑바로 세워요. 꼬치 4개를 표대로 잘라요. 30 mm 세 개, 35 mm 한 개예요.", sk_old=[]),
        dict(cap=f"30 mm 꼬치 3개를 {AX_H}, {GA_H}, {GB_H} 에 꼭 끼워요. 뒤로 2 mm, 앞으로 22 mm 나오게 해요.", sk=skA,
             stack=base + [("꼬치 앞 22", 22, "gap")], stack_title="꼬치 옆모습(왼쪽이 뒤판, 오른쪽이 앞)"),
        dict(cap=f"얇은 고리를 {AX_H} 꼬치에 끼우고, 편심 원판을 끼워요. 넓은 턱이 뒤판 쪽이에요.", new=sheave, sk_old=skA,
             stack=r2 + [("편심 원판", CORE_TOP, "new")], stack_title="꼬치 옆모습(왼쪽이 뒤판, 오른쪽이 앞)"),
        dict(cap="띠를 앞에서 원판에 씌워요. 막대는 오른쪽으로 뻗어요.", new=[strap], old=sheave, sk_old=skA,
             stack=r2 + [("턱", T_FL, "old"), ("", CLR_Z, "gap"), ("띠", T_STRAP, "new"), ("", CLR_Z, "gap")],
             stack_title="꼬치 옆모습(왼쪽이 뒤판, 오른쪽이 앞)"),
        dict(cap="덮개 판을 손잡이 기둥과 꼬치에 꿰어 끼우고, 얇은 고리를 앞에 끼워 막아요. 고리는 1 mm 조금 넘게 띄워요.", new=[cap], old=sheave + [strap], sk_old=skA,
             stack=r2 + [("턱", T_FL, "old"), ("", CLR_Z, "gap"), ("띠", T_STRAP, "old"), ("", CLR_Z, "gap"), ("덮개", T_CAP, "new"),
                         ("", GAP_CAP, "gap"), ("고리2", 2, "ring")], stack_title="꼬치 옆모습(왼쪽이 뒤판, 오른쪽이 앞)"),
        dict(cap=f"밸브 막대의 긴 홈을 {GA_H}·{GB_H} 꼬치에 끼우고 띠 끝 구멍 위에 얹고, 막대 뒷면의 이음 돌기를 끝 구멍에 꽂아요.", new=[rod],
             old=sheave + [strap, cap], sk_old=skA),
        dict(cap=f"얇은 고리 2개를 {GA_H}·{GB_H} 꼬치 앞에 하나씩 끼워 밸브 막대를 붙들어요.", new=rings_g, old=sheave + [strap, cap, rod], sk_old=skA),
        dict(cap="35 mm 손잡이 꼬치를 원판의 손잡이 기둥 구멍에 끝까지 꽂아요.", new=[Point(kx, ky).buffer(K.SKEWER_D / 2 + 0.6, 24)],
             old=sheave + [strap, cap, rod], sk_old=skA, text=[(kx + 8, ky + 8, "손잡이")]),
        dict(cap="손잡이를 돌려요. 한 바퀴에 밸브 막대가 한 번 왕복해요. 반대로도 돌려 봐요.", old=sheave + [strap, cap, rod], sk_old=skA,
             spin=[(AX[0], AY, 40.0, 20, 75)], arrows=[(PX_MAX + 12, AY + 12, PX_MIN + 12, AY + 12)]),
    ]
    return K.step_sheet("089-steps.svg", "089 증기 기관 밸브용 편심 — 만드는 순서(앞에서 본 모양)", steps,
                        cols=("A", "U"), rows=(4, 13), turn=0, per_row=3, pw=395,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 꼬치(파란 글자 = 구멍 이름)."])


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    d = solids(THETA0)
    return dict(
        turn=0,
        view=dict(az=-30, el=24, zoom=1.15),
        steps=[
            dict(text="무대를 똑바로 세워요. 꼬치 4개를 표대로 잘라 끝을 사포로 다듬어요(30 mm 3개, 35 mm 1개).", add=[]),
            dict(text=f"30 mm 꼬치 3개를 {AX_H}, {GA_H}, {GB_H} 구멍에 앞쪽에서 꼭 끼워요. 뒤로 2 mm, 앞으로 22 mm 나오게 맞춰요.",
                 add=[dict(kind="skewer", len=SK_LEN, at=AX_H, solid=d["sk_ax"]),
                      dict(kind="skewer", len=SK_LEN, at=GA_H, solid=d["sk_ga"]),
                      dict(kind="skewer", len=SK_LEN, at=GB_H, solid=d["sk_gb"])]),
            dict(text=f"얇은 고리(2 mm)를 {AX_H} 꼬치에 끼워 뒤판 앞면에 붙여요. 그다음 편심 원판을 끼워요. 넓은 턱이 뒤판 쪽, 손잡이 기둥(꼬치를 꽂는 둥근 기둥)이 앞쪽이에요.",
                 add=[dict(kind="ring", t=2, solid=d["ring_r"]),
                      dict(kind="print", file="089-sheave.stl", solid=d["sheave"])]),
            dict(text="띠(스트랩)를 앞에서 원판에 씌워요. 띠가 원판 몸통을 감싸고 뒤쪽 턱 위에 놓여요. 띠 막대는 오른쪽으로 뻗어요.",
                 add=[dict(kind="print", file="089-strap.stl", solid=d["strap"])]),
            dict(text=CAP_TXT,
                 add=[dict(kind="print", file="089-cap.stl", solid=d["cap"]),
                      dict(kind="ring", t=2, solid=d["ring_f"])]),
            dict(text=f"밸브 막대의 긴 홈을 {GA_H}·{GB_H} 꼬치에 끼워 띠 막대 끝 구멍 위에 얹어요. 막대 뒷면의 이음 돌기(뒤로 뻗은 동그란 기둥)를 끝 구멍에 꽂아요.",
                 add=[dict(kind="print", file="089-rod.stl", solid=d["rod"])]),
            dict(text=f"얇은 고리(2 mm) 2개를 {GA_H}·{GB_H} 꼬치 앞에 하나씩 끼워 밸브 막대가 빠지지 않게 해요.",
                 add=[dict(kind="ring", t=2, solid=d["ring_ga"]),
                      dict(kind="ring", t=2, solid=d["ring_gb"])]),
            dict(text="35 mm 손잡이 꼬치를 원판의 손잡이 기둥 구멍에 끝까지 꽂아요.",
                 add=[dict(kind="skewer", len=SK_KNOB, at="손잡이", solid=d["knob"])]),
            dict(text="손잡이를 돌려 봐요. 한 바퀴에 밸브 막대가 한 번 오갔다 와요. 반대로도 돌려 봐요. "
                      "밸브 막대가 곧게 가는 동안 띠 막대는 위아래로 조금 흔들려요. 손을 놓으면 원판이 두꺼워 보이는 무거운 쪽이 아래로 가도록 조금 돌아요. 고장이 아니에요.", add=[]),
        ])
