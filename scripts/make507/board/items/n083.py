# 083 톱니 부채꼴 두 개로 돌리기 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m083.ts(kit/k083.ts), 설계표 docs/mm507-sheets/083.md 를 따라 만듦.
# 한 흔들 축(뒤판 K6 꼬치)에 함께 도는 「흔들 몸」에 톱니 부채꼴 둘이 매달려, 윗면에 톱니가 솟은 면 래칫 바퀴(세로축)를
# 바퀴 축의 뒤(뒤판 쪽)와 앞에서 하나씩 민다. 레버 끝을 왼쪽으로 밀면(부채꼴 톱니는 오른쪽으로 감) 앞 부채꼴이, 오른쪽으로 밀면 뒤 부채꼴이 밀어서
# 어느 쪽으로 흔들어도 바퀴는 위에서 보아 시계 반대 방향으로만 돈다. 쉬는 부채꼴은 톱니 비탈을 타고 들렸다가 제 무게로 내려앉는다.
#   · 원본은 부채꼴이 키를 따라 축 방향으로 미끄러져 들리고 스프링이 누른다. 출력·마찰로는 미끄럼이 끼므로(검사 참고),
#     여기서는 부채꼴을 흔들 몸의 꼬치 핀(옆쪽 30 mm)에 매달아 조금 돌아 들리게 하고, 스프링 대신 제 무게로 내려앉게 했다.
#   · 받침 하나가 직각인 두 축을 함께 잡는다: 받침 발이 바닥판(바닥 K2·K4)에 꽂혀 바퀴 세로 꼬치를 세우고, 앞 기둥이 흔들 꼬치 앞끝을 받친다.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +. 이 파일의 입체는 모두 조립 좌표: 뒤판 앞면 z = 0(뒤판은 z −6~0).
# 「흔들 좌표」 = 흔들 축 B 를 원점으로 한 정면(x, y), 흔들 각 φ = 0(레버가 곧게 선) 자세.
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, MultiPoint, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 83
NAME = "톱니 부채꼴 두 개로 돌리기"
MODEL = "m083"

DEG = math.pi / 180
TAU = 2 * math.pi

# ═════════════════ 치수(3D 모델 × 50) ═════════════════
N_W = 30                         # 바퀴 톱니 수
ZR = 20.0                        # 부채꼴 판 가운데 ↔ 바퀴 축(앞뒤)
T_ARC = 4.0                      # 부채꼴 판 두께(모델 2.5 → 살 두께 때문에 4)
H = 2.25                         # 톱니 높이
RISE = 0.06                      # 가파른 면이 차지하는 피치 비율(모델 0.15 → 미는 부채꼴이 들리지 않게 더 가파르게)
RIDGE_W = 1.4                    # 부채꼴 톱니는 판 두께 4 mm 가운데 흔들 몸 쪽 1.4 mm 띠(능선)에만 — 나머지 두께는 톱니 뿌리 안쪽으로 물려 깎음
ZRP = ZR - T_ARC / 2 + RIDGE_W / 2  # 18.7 톱니 띠 가운데 ↔ 바퀴 축(맞물리는 깊이)
RP = 31.0 * ZRP / ZR             # 부채꼴 피치 반지름 28.99 — 모델(31 : 20)과 같은 비율이라 흔드는 각·한 번에 4칸이 그대로
STEP = 4                         # 한 번 흔들 때 바퀴가 가는 톱니 수
ARC_TEETH = 9
CLEAR = 0.2                      # 창성 틈
RIDE = 0.1                       # 넘어갈 때 남기는 틈
RING_IN, RING_OUT = 17.0, 23.0   # 바퀴 톱니 고리
PP = TAU / N_W                   # 바퀴 톱니 각 피치
PHI = STEP * ZRP * PP / (2 * RP)  # 흔들림 반각(15.48°)
PA = ZRP * PP / RP               # 부채꼴 톱니 각 피치
Y_ROOT_B = -RP - H / 2           # 바퀴 톱니 뿌리 평면(흔들 좌표)
ZB0, ZB1 = ZR - T_ARC / 2, ZR - T_ARC / 2 + RIDGE_W   # 톱니 띠의 깊이(바퀴 축 기준 18 ~ 19.4)
ZS = tuple(ZB0 + RIDGE_W * j / 4 for j in range(5))   # 톱니 띠 안 깊이 다섯 곳 — 여기에 점마다 고리 가장자리·톱니 꼭대기 깊이를 더 봄(_depths)
REACH = math.sqrt(RING_OUT ** 2 - (ZR - T_ARC / 2) ** 2) + 1.0   # 이보다 가로로 먼 톱니 점은 바퀴 톱니 고리 밖
R_CUT = RP - H / 2 - 0.4         # 톱니 띠 밖의 판 두께는 이 반지름 안으로만(바퀴 톱니 꼭대기에 닿지 않게)

# ── 자리 ──
HOLE_B = "K6"                    # 흔들 축(뒤판)
BX, BY = K.hole(HOLE_B)          # (0, 70) — 모델 (−27.5, 89) 를 옮김
HOLE_W = "바닥 K2"               # 바퀴 세로 축(바닥판)
HOLE_FIX = "바닥 K4"             # 받침 발 고정
Z_ST2ASM = -K.BOARD_FRONT        # 바닥판 구멍 z → 조립 z : +15
ZC = K.hole(HOLE_W)[1] + Z_ST2ASM          # 바퀴 축 앞뒤 자리 25
Z_FIX = K.hole(HOLE_FIX)[1] + Z_ST2ASM     # 45
Z_FRONT, Z_BACK = ZC + ZR, ZC - ZR         # 45, 5
Y_ROOT = BY + Y_ROOT_B           # 37.875 바퀴 톱니 뿌리 평면

# ── 부채꼴 매다는 핀(흔들 좌표). 앞 부채꼴은 왼쪽, 뒤 부채꼴은 오른쪽(거울) ──
PIV = (-30.0, 10.0)
AXD = (K.TURN_D - K.SKEWER_D) / 2 - 0.02   # 도는 구멍이 꼬치에 얹혀 내려앉는 양(0.02 틈을 남김)
ARC_R_HUB = 8.0                  # 부채꼴의 B 둘레 살
ARC_R_PIV = 6.5                  # 부채꼴의 핀 둘레 살
ARC_RING_H = 2.5                 # 부채꼴 바깥면의 핀 둘레 돋을 높이 — 뒤 부채꼴이 뒤판 쪽으로 밀려나지 않게(뒤판과 0.5 mm)
ARC_RING_R = 5.5

# ── 바퀴 ──
W_DISC = 4.0
W_HUB_R = 7.0
W_HUB_TOP = 60.0
Y_DISC0 = Y_ROOT - W_DISC        # 33.875 — 받침 기둥 윗면에 얹힘

# ── 흔들 몸(판 + 허브 관 + 핀 기둥 + 레버) ──
RK_Z0 = Z_BACK + T_ARC / 2 + 0.5           # 7.5 판 뒷면
RK_PL = 4.0                                # 판 두께
RK_Z1 = Z_FRONT - T_ARC / 2 - 0.5          # 42.5 허브 관·앞 핀 기둥 앞끝
RK_HUB_R = 6.5
RK_BOSS_R = 5.5
RK_BOSS_H = 10.0                           # 뒤 핀·손잡이 돋을 높이(판 뒷면에서)
LEVER = 25.0                               # 손잡이 꼬치 구멍이 축에서(18 이상)
KNOB_R = 6.0

# ── 받침(옆으로 눕혀 뽑는 판, 폭 12) ──
BR_W = 12.0
BR_FOOT = (19.0, 55.5, K.BASE_TOP, 16.0)   # (z0, z1, y0, y1)
BR_PIL = (19.0, 31.0, K.BASE_TOP, Y_DISC0) # 바퀴를 얹는 기둥
BR_UP = (49.5, 55.5, K.BASE_TOP, BY + 8.0) # 앞 기둥
BR_BOSS = (Z_FRONT + T_ARC / 2 + 0.5, 49.6, BY - 7.0, BY + 7.0)   # 앞 부채꼴을 막는 돋을(47.5 ~)

# ── 꼬치 ──
SK_B = 70                        # 흔들 꼬치: 뒤판 뒤 −6 ~ 64(받침 앞 기둥 앞으로 8.5 mm 나와 다시 뽑을 수 있게)
SK_W = 55                        # 바퀴 꼬치: 바닥판 밑 0 ~ 55
SK_FIX = 15
SK_PIN = 15                      # 부채꼴 핀 둘
SK_KNOB = 35                     # 손잡이
PIN_B_Z = (Z_BACK - T_ARC / 2 - 0.5, Z_BACK - T_ARC / 2 - 0.5 + SK_PIN)      # 뒤 핀 2.5 ~ 17.5
PIN_F_Z = (Z_FRONT + T_ARC / 2 + 2.5 - SK_PIN, Z_FRONT + T_ARC / 2 + 2.5)   # 앞 핀 34.5 ~ 49.5
KNOB_Z = (RK_Z0 + 0.5, RK_Z0 + 0.5 + SK_KNOB)                               # 손잡이 8 ~ 43

# 재료·힘
RHO_PLA = 1.24e-3                # g/mm³
FILL = 0.6                       # 작은 부품의 채움·벽 평균
G = 9.81
MU_S = (0.3, 0.5)                # 따져 보는 마찰계수 두 가지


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


def cyl_y(x, z, y0, y1, r, seg=48):
    return tf(mf.Manifold.cylinder(y1 - y0, r, r, seg), [[1, 0, 0, x], [0, 0, 1, y0], [0, -1, 0, z]])


def rot2(p, a, c=(0.0, 0.0)):
    """점 p 를 c 둘레로 a(라디안, 반시계) 돌림"""
    ca, sa = math.cos(a), math.sin(a)
    x, y = p[0] - c[0], p[1] - c[1]
    return (c[0] + ca * x - sa * y, c[1] + sa * x + ca * y)


def teardrop(cx, cy, r):
    """+y 쪽(뽑을 때 위)이 45° 로 좁아져 뾰족하게 끝나는 구멍 — 받침 없이 뽑히고, 꼬치는 아래쪽 둥근 면에 꼭 끼어요"""
    k = r * math.sqrt(0.5)
    tri = Polygon([(cx - k, cy + k), (cx, cy + r * math.sqrt(2)), (cx + k, cy + k)])
    return unary_union([Point(cx, cy).buffer(r, 48), tri])


def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지"""
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


# ═════════════════ 톱니 계산(모델 k083.ts 를 옮김) ═════════════════
def saw(u):
    f = u - np.floor(u)
    return np.where(f < RISE, f / RISE, 1 - (f - RISE) / (1 - RISE))


def wheel_top(x, z, psi, steep=True):
    """바퀴 축에서 앞뒤로 z 떨어진 평면, 가로 x 자리의 바퀴 윗면 높이(흔들 좌표). 고리 밖은 −무한, 고리 안쪽(원판)은 뿌리 평면.
    steep=False 면 가파른 면 자리를 빼고 본다(부채꼴이 비탈·꼭대기에 얹히는지만 볼 때)"""
    x = np.asarray(x, float)
    r = np.hypot(x, z)
    u = (np.arctan2(x, z) - psi) / PP
    top = Y_ROOT_B + H * saw(u)
    if not steep:
        top = np.where(u - np.floor(u) < RISE * 1.5, -1e9, top)
    top = np.where(r < RING_IN, Y_ROOT_B, top)
    return np.where(r > RING_OUT, -1e9, top)


def _depths(x, side=1, dz=0.0, psi=None):
    """부채꼴 판 두께 안에서 볼 깊이들(바퀴 축에서 잰 앞뒤 자리, 부호 포함, x 와 같은 모양의 배열 목록).
    톱니 띠 안 고른 다섯 곳에 더해, 점마다 바퀴 톱니 고리의 바깥·안 가장자리를 지나는 깊이와 (psi 를 주면) 가까운 톱니 꼭대기 모서리가 지나는 깊이를 넣는다
    — 모서리가 고른 깊이 사이로 빠지지 않게"""
    x = np.asarray(x, float)
    out = [np.full(x.shape, side * z + dz) for z in ZS]
    lo, hi = ZB0, ZB1

    def put(zz):
        z = np.clip(side * (zz - dz), lo, hi)
        out.append(side * z + dz)
    for R, e in ((RING_OUT, -1e-4), (RING_IN, 1e-4)):
        put(side * (np.sqrt(np.maximum(R * R - x * x, 0.0)) + e))
    if psi is not None:
        u0 = np.floor((np.arctan2(x, side * ZRP + dz) - psi) / PP)
        with np.errstate(divide="ignore", invalid="ignore"):
            for k in (-1, 0, 1):
                ang = psi + (u0 + k + RISE) * PP
                zz = np.nan_to_num(x / np.tan(ang), nan=side * ZR, posinf=side * 1e3, neginf=-side * 1e3)
                put(zz)
    return out


def wheel_slope(x, z, psi, e=1e-3):
    return (wheel_top(x + e, z, psi) - wheel_top(x - e, z, psi)) / (2 * e)


EDGE_X, EDGE_CLR = 6.0, 0.3       # 가운데에서 가로 6 mm 밖 톱니 자리는 틈을 0.3 더(2 mm 에 걸쳐) — 미는 일은 늘 가운데 톱니가 온 면으로 하게(고리 끝 모서리로 밀지 않게)
BINS = 120                       # 부채꼴 톱니 하나를 나눈 점 수


def _gen_radius(alpha):
    """부채꼴의 각 α 자리 반지름: 미는 동안(φ = −Φ ~ +Φ, ψ = (RP/ZRP)·φ) 바퀴 톱니가 굴러 지나가며 깎아 낸(창성) 윤곽.
    모델은 가운데 톱니 하나를 계산해 되풀이했지만, 여기는 톱니마다 따로 계산한다(가장자리 톱니가 바퀴 고리 끝에서 달라져서)"""
    alpha = np.asarray(alpha, float)[:, None]
    phis = np.arange(-PHI - 0.03, PHI + 0.03 + 1e-9, 0.0004)[None, :]
    betas = alpha + phis
    psi = (RP / ZRP) * phis

    def ok(r):
        x, y = r * np.sin(betas), -r * np.cos(betas)
        good = np.ones(betas.shape, bool)
        clr = CLEAR + EDGE_CLR * np.clip((np.abs(x) - EDGE_X) / 2.0, 0.0, 1.0)
        for zz in _depths(x, psi=psi):
            good &= y >= wheel_top(x, zz, psi) + clr
        return good
    rmax = RP + H
    hi_ok = ok(np.full(betas.shape, rmax))
    lo = np.full(betas.shape, RP - 1.5 * H)
    hi = np.full(betas.shape, rmax)
    for _ in range(20):
        mid = (lo + hi) / 2
        g = ok(mid)
        lo = np.where(g, mid, lo)
        hi = np.where(g, hi, mid)
    return np.where(hi_ok, rmax, lo).min(axis=1)


@lru_cache(None)
def arc_teeth():
    """앞 부채꼴의 톱니 가장자리 점열(흔들 좌표, −x 끝 → +x 끝). α 는 아래(−y)에서 +x 쪽으로 잰 각"""
    half = ARC_TEETH / 2 * PA
    n = ARC_TEETH * BINS
    al = np.array([-half + (j + 0.5) / n * 2 * half for j in range(n)])
    rs = np.concatenate([_gen_radius(al[i:i + 60]) for i in range(0, n, 60)])
    # 톱니 옆면처럼 이웃한 두 각 사이에서 반지름이 확 바뀌는 곳은 그 사이 각을 더 잘게 나눠 다시 깎아 본다(여섯 번까지)
    al, rs = list(al), list(rs)
    for _ in range(6):
        mids = [(al[i] + al[i + 1]) / 2 for i in range(len(al) - 1) if abs(rs[i + 1] - rs[i]) > 0.05]
        if not mids:
            break
        rm = np.concatenate([_gen_radius(np.array(mids[i:i + 60])) for i in range(0, len(mids), 60)])
        pairs = sorted(list(zip(al, rs)) + list(zip(mids, rm)))
        al, rs = [p[0] for p in pairs], [p[1] for p in pairs]
    # 그래도 남은 계단은 반지름이 작은 쪽(살이 적은 쪽)으로 꺾어 잇는다 — 곧은 선으로 이으면 깎인 모양보다 살이 붙어 바퀴에 걸림
    pts = []
    for i in range(len(al)):
        if i and abs(rs[i] - rs[i - 1]) > 0.05:
            a_c = al[i - 1] if rs[i] < rs[i - 1] else al[i]
            r_c = min(rs[i], rs[i - 1])
            pts.append((float(r_c * math.sin(a_c)), float(-r_c * math.cos(a_c))))
        pts.append((float(rs[i] * math.sin(al[i])), float(-rs[i] * math.cos(al[i]))))
    # 점 사이가 벌어진 곳은 곧은 선(STL 이 그 선)을 따라 0.03 mm 마다 점을 채워, 움직임 흉내가 그 선도 보게 함
    out = [pts[0]]
    for p, q in zip(pts, pts[1:]):
        m = int(math.hypot(q[0] - p[0], q[1] - p[1]) / 0.03)
        out += [(p[0] + (q[0] - p[0]) * k / (m + 1), p[1] + (q[1] - p[1]) * k / (m + 1)) for k in range(1, m + 1)]
        out.append(q)
    return tuple(out)


@lru_cache(None)
def _teeth_arr():
    return np.array(arc_teeth())


def phase(theta):
    """구동각 theta → 흔들 각 φ(앞에서 보아 반시계 +), 바퀴 누적각 ψ(위에서 보아 반시계), 몇 번째 흔들기"""
    k = math.floor(theta / math.pi)
    w = theta - k * math.pi
    travel = PHI * (2 * k + 1 - math.cos(w))
    return -PHI * math.cos(theta), (RP / ZRP) * (travel - PHI), k


def arc_pts_world(side, phi, delta, pts=None, dx=0.0, dy=0.0):
    """부채꼴 톱니 점(흔들 좌표) → φ 만큼 흔들고, 핀 둘레로 δ 만큼 들린 자리. side = +1 앞, −1 뒤(거울)"""
    P = _teeth_arr() if pts is None else np.array(pts)
    if side < 0:
        P = P * np.array([-1.0, 1.0])
    px, py = PIV[0] * side, PIV[1]
    a = delta * side                       # 앞: 반시계로 들림, 뒤: 시계로 들림
    ca, sa = math.cos(a), math.sin(a)
    x, y = P[:, 0] - px, P[:, 1] - py
    x, y = px + ca * x - sa * y, py + sa * x + ca * y
    cp, sp = math.cos(phi), math.sin(phi)
    return cp * x - sp * y + dx, sp * x + cp * y + dy


def arc_gap(side, phi, delta, psi, dx=0.0, dy=0.0, dz=0.0, steep=True):
    """부채꼴 톱니와 바퀴 윗면 사이 가장 작은 틈(음수 = 파고듦). dx·dy·dz = 바퀴에 대한 흔들 몸의 어긋남"""
    x, y = arc_pts_world(side, phi, delta, dx=dx, dy=dy)
    k_ = (np.abs(x) <= REACH) & (y <= Y_ROOT_B + H + 1.0)     # 고리 밖이나 바퀴 톱니 꼭대기보다 1 mm 넘게 위인 점은 볼 필요 없음
    x, y = x[k_], y[k_]
    if x.size == 0:
        return 1.0
    m = 1e9
    for zz in _depths(x, side, dz, psi):
        m = min(m, float(np.min(y - wheel_top(x, zz, psi, steep))))
    return m


def lift_needed(side, phi, psi, ride=RIDE, **kw):
    """쉬는 부채꼴이 바퀴 톱니를 넘으려면 핀 둘레로 돌아 들려야 하는 각 δ(라디안)"""
    if arc_gap(side, phi, 0.0, psi, **kw) >= ride:
        return 0.0
    lo, hi = 0.0, 0.3
    for _ in range(24):
        mid = (lo + hi) / 2
        if arc_gap(side, phi, mid, psi, **kw) >= ride:
            hi = mid
        else:
            lo = mid
    return hi


def state(theta):
    phi, psi, k = phase(theta)
    drv = 1 if k % 2 == 0 else -1
    return dict(phi=phi, psi=psi, k=k, driving=drv,
                dF=lift_needed(1, phi, psi), dB=lift_needed(-1, phi, psi))


# ═════════════════ 부채꼴(앞·뒤, 같은 모양을 뒤집어 씀) ═════════════════
@lru_cache(None)
def lift_max():
    """쉬는 부채꼴이 넘어가며 가장 크게 들리는 각(한 번 흔드는 동안 촘촘히 잼)"""
    best = 0.0
    for i in range(241):
        th = math.pi * i / 240
        phi, psi, _ = phase(th)
        best = max(best, lift_needed(-1, phi, psi))
    return best


D_SLOT = 0.10                    # 긴 구멍이 허락하는 들림 각(라디안, 5.7°) — 필요한 들림보다 넉넉히


def _skewer_in_arc(delta, c=(0.0, 0.0)):
    """부채꼴이 핀 둘레로 δ 들렸을 때, 흔들 좌표의 점 c 가 부채꼴 좌표(들리기 전 자리)에서 보이는 자리"""
    return rot2(c, -delta, PIV)


@lru_cache(None)
def arc_outline_front():
    """앞 부채꼴 판(흔들 좌표, 들리기 전). 구멍: B 둘레 긴 구멍(들림 길), 핀 구멍, 무게를 던 창 둘"""
    pts = list(arc_teeth())
    fan = Polygon(pts + [(0.0, 0.0)]).buffer(0)
    ring = [(ARC_R_HUB * math.cos(a), ARC_R_HUB * math.sin(a)) for a in np.linspace(0, TAU, 48, endpoint=False)]
    ringp = [(PIV[0] + ARC_R_PIV * math.cos(a), PIV[1] + ARC_R_PIV * math.sin(a)) for a in np.linspace(0, TAU, 48, endpoint=False)]
    # 몸통(볼록 껍질)은 양 끝 톱니 점이 아니라 톱니 뿌리보다 안쪽 점으로 잡는다 — 끝 톱니 골을 메우지 않게
    ends = [(p[0] * (RP - 1.5 * H) / math.hypot(*p), p[1] * (RP - 1.5 * H) / math.hypot(*p)) for p in (pts[0], pts[-1])]
    hull = MultiPoint(ends + ring + ringp).convex_hull
    body = unary_union([fan, hull]).buffer(0)
    # B 둘레 긴 구멍: 들림 0 ~ D_SLOT 동안 꼬치가 지나는 자리(쉴 때 구멍 윗변이 꼬치 위에 얹힘)
    discs = [Point(*_skewer_in_arc(d, (0.0, -AXD))).buffer(K.TURN_D / 2, 64) for d in np.linspace(-0.004, D_SLOT, 26)]
    slot = unary_union([unary_union([a, b]).convex_hull for a, b in zip(discs, discs[1:])])
    piv = Point(PIV[0], PIV[1] - AXD).buffer(K.TURN_D / 2, 64)
    wins = []
    half = ARC_TEETH / 2 * PA
    for s in (-1, 1):
        a0, a1 = 6 * DEG, half - 9 * DEG
        outer = [(s * 24.0 * math.sin(a), -24.0 * math.cos(a)) for a in np.linspace(a0, a1, 16)]
        inner = [(s * 12.0 * math.sin(a), -12.0 * math.cos(a)) for a in np.linspace(a1, a0, 8)]
        wins.append(Polygon(outer + inner))
    inner_body = body.buffer(-3.0, 32)
    wins = unary_union(wins).intersection(inner_body).difference(slot.buffer(3.0)).difference(piv.buffer(3.0))
    return body.difference(slot).difference(piv).difference(wins)


def arc_outline(side):
    g = arc_outline_front()
    return g if side > 0 else affinity.scale(g, -1.0, 1.0, origin=(0, 0))


def arc_z(side):
    zc = Z_FRONT if side > 0 else Z_BACK
    return zc - T_ARC / 2, zc + T_ARC / 2


def arc_ring_front():
    """앞 부채꼴 바깥면(앞)의 핀 둘레 돋을(흔들 좌표, 들리기 전). 뒤집어 끼운 뒤 부채꼴에서는 뒤판 쪽을 향해요"""
    return circ(ARC_RING_R, 64, *PIV).difference(Point(PIV[0], PIV[1] - AXD).buffer(K.TURN_D / 2, 64))


def _arc_place2d(g, side, phi, delta):
    if side < 0:
        g = affinity.scale(g, -1.0, 1.0, origin=(0, 0))
    g = affinity.rotate(g, side * delta, origin=(PIV[0] * side, PIV[1]), use_radians=True)
    g = affinity.rotate(g, phi, origin=(0, 0), use_radians=True)
    return affinity.translate(g, BX, BY)


def arc_world2d(side, phi=0.0, delta=0.0):
    """부채꼴을 φ 흔들고 δ 들린 자리(정면, 뒤판 좌표 mm)"""
    return _arc_place2d(arc_outline_front(), side, phi, delta)


@lru_cache(None)
def arc_plate_front():
    """톱니 띠 밖의 판 두께: 톱니가 난 자리(양 끝 톱니보다 3° 더)만 톱니 뿌리보다 안쪽(반지름 R_CUT)으로 물려 깎은 윤곽"""
    half = ARC_TEETH / 2 * PA + 3 * DEG
    fan = Polygon([(0.0, 0.0)] + [(60 * math.sin(a), -60 * math.cos(a)) for a in np.linspace(-half, half, 90)])
    return arc_outline_front().difference(fan.difference(circ(R_CUT, 720)))


def arc_asm(side, phi=0.0, delta=0.0):
    """톱니 띠(흔들 몸 쪽 면, 두께 RIDGE_W) + 물려 깎은 판(온 두께) + 바깥면 핀 둘레 돋을"""
    z0, z1 = arc_z(side)
    ring = _arc_place2d(arc_ring_front(), side, phi, delta)
    rz = (z1 - 0.1, z1 + ARC_RING_H) if side > 0 else (z0 - ARC_RING_H, z0 + 0.1)
    bz = (z0, z0 + RIDGE_W) if side > 0 else (z1 - RIDGE_W, z1)
    return (K.prism(arc_world2d(side, phi, delta), *bz) + K.prism(_arc_place2d(arc_plate_front(), side, phi, delta), z0, z1)
            + K.prism(ring, *rz))


def arc_print():
    """판을 바닥에 눕혀 뽑아요(앞·뒤 부채꼴은 같은 부품 — 뒤 부채꼴은 뒤집어 끼움). 톱니 띠가 바닥 쪽, 핀 둘레 돋을이 위로"""
    return (K.prism(arc_outline_front(), 0.0, RIDGE_W) + K.prism(arc_plate_front(), RIDGE_W - 0.1, T_ARC)   # 두 판을 위아래로 겹쳐 쌓음(옆면이 겹치지 않게)
            + K.prism(arc_ring_front(), T_ARC - 0.1, T_ARC + ARC_RING_H))


# ═════════════════ 흔들 몸(판 + 허브 관 + 핀 기둥 + 레버, 한 몸) ═════════════════
PIV_B = (-PIV[0], PIV[1])        # 뒤 부채꼴 핀(오른쪽)
PIV_F = PIV                      # 앞 부채꼴 핀(왼쪽)
KNOB = (0.0, LEVER)


def rocker_plate2d():
    return unary_union([K.stadium(PIV_F, PIV_B, 12.0), circ(8.0), K.stadium((0.0, 0.0), KNOB, 10.0), circ(KNOB_R, 64, *KNOB)])


def rocker_local():
    """흔들 좌표(x, y) + 조립 z. 판 뒷면 z = RK_Z0"""
    z0 = RK_Z0
    m = K.prism(rocker_plate2d(), z0, z0 + RK_PL)
    m = m + K.prism(circ(RK_HUB_R, 64), z0, RK_Z1)
    m = m + K.prism(circ(RK_BOSS_R, 64, *PIV_B), z0, z0 + RK_BOSS_H)
    m = m + K.prism(circ(RK_BOSS_R, 64, *PIV_F), z0, RK_Z1)
    m = m + K.prism(circ(KNOB_R, 64, *KNOB), z0, z0 + RK_BOSS_H)
    m = m - K.prism(K.turn_hole(0.0, -AXD), z0 - 1, RK_Z1 + 1)
    for c in (PIV_B, PIV_F, KNOB):
        m = m - K.prism(K.fit_hole(*c), z0 - 1, RK_Z1 + 1)
    return m


def _place_rock(m, phi):
    return m.rotate((0.0, 0.0, phi / DEG)).translate((BX, BY, 0.0))


def rocker_asm(phi=0.0):
    return _place_rock(rocker_local(), phi)


def rocker_print():
    """판 뒷면을 바닥에 놓고, 허브 관·핀 기둥·돋을이 위로 서게 뽑아요"""
    return rocker_local().translate((0.0, 0.0, -RK_Z0))


def pin_skewers(phi=0.0):
    """부채꼴 핀 꼬치 둘(뒤, 앞)과 손잡이 꼬치 — 흔들 몸과 함께 움직임"""
    r = K.SKEWER_D / 2
    return (_place_rock(cyl_z(*PIV_B, *PIN_B_Z, r), phi), _place_rock(cyl_z(*PIV_F, *PIN_F_Z, r), phi),
            _place_rock(cyl_z(*KNOB, *KNOB_Z, r), phi))


# ═════════════════ 면 래칫 바퀴(윗면 톱니 30개) ═════════════════
def _teeth_ring(m_sub=10, n_r=8):
    """톱니 고리(바퀴 좌표: 축 = y, 뿌리 평면 y = 0, 각 a = atan2(x, z)). 뿌리 평면 아래 0.5 까지 채워 원판과 겹침.
    윗면은 반지름 방향으로도 n_r 칸으로 나눠, 가파른 면의 삼각형이 계산식(톱니 높이는 각에만 따름)보다 부풀지 않게 해요"""
    us = []
    for k in range(N_W):
        us += [k, k + RISE / 2]
        us += [k + RISE + (1 - RISE) * j / m_sub for j in range(m_sub)]
    us = np.array(us, float)
    hs = H * saw(us)
    hs[0::(m_sub + 2)] = 0.0
    n = len(us)
    rs = np.linspace(RING_IN, RING_OUT, n_r + 1)
    S_ = n_r + 3                                        # 한 각마다: 윗면 n_r+1 개, 밑 안·밖
    V = []
    for u, h in zip(us, hs):
        a = u * PP
        s, c = math.sin(a), math.cos(a)
        V += [(r * s, h, r * c) for r in rs]
        V += [(RING_IN * s, -0.5, RING_IN * c), (RING_OUT * s, -0.5, RING_OUT * c)]
    F = []
    for i in range(n):
        j = (i + 1) % n
        bi, bo, bj, boj = S_ * i + n_r + 1, S_ * i + n_r + 2, S_ * j + n_r + 1, S_ * j + n_r + 2
        for q in range(n_r):                            # 윗면
            a0, a1, b0, b1 = S_ * i + q, S_ * i + q + 1, S_ * j + q, S_ * j + q + 1
            F += [(a0, b0, b1), (a0, b1, a1)]
        ti, to, tj, toj = S_ * i, S_ * i + n_r, S_ * j, S_ * j + n_r
        F += [(bi, boj, bj), (bi, bo, boj)]            # 밑면
        F += [(to, toj, boj), (to, boj, bo)]           # 바깥벽
        F += [(ti, bj, tj), (ti, bi, bj)]              # 안벽
    V = np.array(V, np.float32)
    F = np.array(F, np.uint32)
    m = mf.Manifold(mf.Mesh(vert_properties=V, tri_verts=F))
    if m.is_empty() or m.volume() <= 0:
        m = mf.Manifold(mf.Mesh(vert_properties=V, tri_verts=F[:, ::-1].copy()))
    return m


@lru_cache(None)
def wheel_local():
    """바퀴 좌표(축 = y, 뿌리 평면 y = 0). 원판 + 톱니 고리 + 위로 선 허브, 꼬치 구멍은 위아래로 뚫림"""
    disc = mf.Manifold.cylinder(W_DISC, RING_OUT + 0.05, RING_OUT + 0.05, 256).rotate((-90, 0, 0)).translate((0, -W_DISC, 0))
    hub = mf.Manifold.cylinder(W_HUB_TOP - Y_ROOT + 0.01, W_HUB_R, W_HUB_R, 64).rotate((-90, 0, 0)).translate((0, -0.01, 0))
    bore = mf.Manifold.cylinder(80.0, K.TURN_D / 2, K.TURN_D / 2, 64).rotate((-90, 0, 0)).translate((0, -W_DISC - 10, 0))
    mark = mf.Manifold.cube((2.0, 2.0, RING_IN - W_HUB_R - 2.0)).translate((-1.0, -1.0, W_HUB_R + 1.0))   # 도는 것이 보이는 홈(원판 윗면)
    return disc + _teeth_ring() + hub - bore - mark


def wheel_asm(psi=0.0, dx=0.0, dy=0.0, dz=0.0):
    """ψ = 위에서 보아 반시계로 돈 각(라디안) — 앞면이 오른쪽으로"""
    return wheel_local().rotate((0.0, psi / DEG, 0.0)).translate((BX + dx, Y_ROOT + dy, ZC + dz))


def wheel_print():
    """원판 밑면을 바닥에 놓고, 톱니·허브가 위로 서게 뽑아요"""
    return wheel_local().translate((0.0, W_DISC, 0.0)).rotate((90, 0, 0))


# ═════════════════ 받침(바퀴 축 + 흔들 축을 함께 잡는 한 몸) ═════════════════
def _br_profile():
    """옆모습(u = 조립 z, v = 조립 y)"""
    return unary_union([box(BR_FOOT[0], BR_FOOT[2], BR_FOOT[1], BR_FOOT[3]), box(BR_PIL[0], BR_PIL[2], BR_PIL[1], BR_PIL[3]),
                        box(BR_UP[0], BR_UP[2], BR_UP[1], BR_UP[3]), box(BR_BOSS[0], BR_BOSS[2], BR_BOSS[1] + 0.01, BR_BOSS[3])])


def bracket_printcoords():
    """뽑는 좌표(u = 조립 z, v = 조립 y, w = −조립 x). w 가 위"""
    m = K.prism(_br_profile(), -BR_W / 2, BR_W / 2)
    td = teardrop(0.0, 0.0, K.FIT_D / 2)        # (가로, 위) — 위 = +w
    for u, v0, v1 in ((ZC, BR_FOOT[2] - 1, BR_PIL[3] + 1), (Z_FIX, BR_FOOT[2] - 1, BR_FOOT[3] + 1)):
        rod = K.prism(td, 0.0, v1 - v0)              # (a, b, c): a = u 방향, b = w 방향, c = v 방향
        m = m - tf(rod, [[-1, 0, 0, u], [0, 0, 1, v0], [0, 1, 0, 0]])
    rod = K.prism(td, 0.0, BR_UP[1] - BR_BOSS[0] + 2)     # 흔들 꼬치(조립 z 방향): a = v 방향, b = w, c = u
    m = m - tf(rod, [[0, 0, 1, BR_BOSS[0] - 1], [1, 0, 0, BY], [0, 1, 0, 0]])
    return m


def bracket_asm():
    return tf(bracket_printcoords(), [[0, 0, -1, BX], [0, 1, 0, 0], [1, 0, 0, 0]])


def bracket_print():
    return bracket_printcoords().translate((-BR_FOOT[0], -BR_FOOT[2], BR_W / 2))


# ═════════════════ 꼬치·무대 ═════════════════
def skewer_B():
    return cyl_z(BX, BY, -K.BOARD_T, SK_B - K.BOARD_T, K.SKEWER_D / 2)


def skewer_W():
    return cyl_y(BX, ZC, 0.0, float(SK_W), K.SKEWER_D / 2)


def skewer_fix():
    return cyl_y(BX, Z_FIX, 0.0, float(SK_FIX), K.SKEWER_D / 2)


def statics():
    board = bx(-115, 115, 3, 173, -K.BOARD_T, 0) - cyl_z(BX, BY, -7, 1, K.FIT_D / 2)
    base = bx(-120, 120, 0, K.BASE_TOP, -33, 63) - cyl_y(BX, ZC, -1, 9, K.FIT_D / 2) - cyl_y(BX, Z_FIX, -1, 9, K.FIT_D / 2)
    return dict(board=board, base=base, bracket=bracket_asm(), skB=skewer_B(), skW=skewer_W(), skF=skewer_fix())


def movers(theta):
    st = state(theta)
    phi, psi = st["phi"], st["psi"]
    pb, pf, kn = pin_skewers(phi)
    return st, dict(wheel=wheel_asm(psi), rocker=rocker_asm(phi), arcF=arc_asm(1, phi, st["dF"]), arcB=arc_asm(-1, phi, st["dB"]),
                    pinB=pb, pinF=pf, knob=kn)


def movers_at(t):
    """움직임 흉내(simulate)의 한 걸음: 바퀴 각과 미는 부채꼴 들림은 흉내 값, 쉬는 부채꼴은 넘어가는 데 필요한 만큼 들림"""
    phi, psi, drv = t["phi"], t["psi"], t["drv"]
    d = {drv: t["d_drv"], -drv: lift_needed(-drv, phi, psi)}
    pb, pf, kn = pin_skewers(phi)
    st = dict(phi=phi, psi=psi, driving=drv, dF=d[1], dB=d[-1])
    return st, dict(wheel=wheel_asm(psi), rocker=rocker_asm(phi), arcF=arc_asm(1, phi, d[1]), arcB=arc_asm(-1, phi, d[-1]),
                    pinB=pb, pinF=pf, knob=kn)


# ═════════════════ 움직임 흉내(실제 톱니 윤곽으로 밀고 넘기기) ═════════════════
def arc_contact(side, phi, delta, psi, dx=0.0, dy=0.0, dz=0.0):
    """가장 깊이 파고든 톱니 점. 돌려줌: (깊이 — 음수면 파고듦, 아니면 위로 잰 틈, 닿은 면 'steep'|'gentle', x, y, 앞뒤 z).
    파고든 깊이는 그 자리 톱니 단면(가파른 면·비탈 두 선분)까지 가장 가까운 거리로 잰다 — 꼭대기 모서리 근처에서도 어느 면을 미는지 바로 나온다"""
    x, y = arc_pts_world(side, phi, delta, dx=dx, dy=dy)
    k_ = (np.abs(x) <= REACH) & (y <= Y_ROOT_B + H + 1.0)     # 고리 밖이나 바퀴 톱니 꼭대기보다 1 mm 넘게 위인 점은 틈이 1 mm 넘음
    x, y = x[k_], y[k_]
    if x.size < 3:
        return (1.0, "gentle", 0.0, 0.0, 0.0)
    zz = np.stack(_depths(x, side, dz, psi))
    X = np.broadcast_to(x[None, :], zz.shape)
    Y = np.broadcast_to(y[None, :], X.shape)
    top = wheel_top(X, zz, psi)
    gap = Y - top
    u = (np.arctan2(X, zz) - psi) / PP
    f = u - np.floor(u)
    L = PP * (X ** 2 + zz ** 2) / np.abs(zz)                   # 이 자리에서 한 피치의 가로 길이
    sgn = np.sign(zz)                                           # 앞(+): u 가 x 와 같이 늘어남, 뒤(−): 반대
    s_ = f * L
    h = Y - Y_ROOT_B

    def seg_d(ax, ay, bx_, by_):
        vx, vy = bx_ - ax, by_ - ay
        t = np.clip(((s_ - ax) * vx + (h - ay) * vy) / (vx * vx + vy * vy), 0, 1)
        return np.hypot(s_ - ax - t * vx, h - ay - t * vy)
    d_st = seg_d(0.0, 0.0, RISE * L, H)
    d_ge = seg_d(RISE * L, H, L, 0.0)
    inside = (gap < 0) & (np.hypot(X, zz) <= RING_OUT) & (np.hypot(X, zz) >= RING_IN)
    depth = np.where(inside, -np.minimum(d_st, d_ge), np.maximum(gap, 0.0))
    i, j = np.unravel_index(int(np.argmin(depth)), depth.shape)
    kind = "steep" if d_st[i, j] <= d_ge[i, j] else "gentle"
    # 바퀴 톱니 꼭대기 모서리가 부채꼴 톱니 옆면에 닿을 때는 미는 방향이 부채꼴 옆면에 수직이에요:
    # 옆면이 서 있으면(세로에 가까우면) 바퀴를 옆으로 밀고, 누워 있으면 부채꼴이 들려요
    if math.hypot(s_[i, j] - RISE * L[i, j], h[i, j] - H) < 0.08:
        tx, ty = np.gradient(x)[j], np.gradient(y)[j]
        kind = "steep" if abs(ty) >= abs(tx) else "gentle"
    del sgn
    return (float(depth[i, j]), kind, float(x[j]), float(y[j]), float(zz[i, j]))


SIM_GAP = 0.02                   # 흉내에서 미는 부채꼴과 바퀴 사이에 남기는 맞닿음 틈(점과 점 사이로 모서리가 빠지지 않게)


def simulate(cycles=4, n=150, dx=0.0, dy=0.0, dz=0.0):
    """레버를 cycles 번 왕복(한 번 흔들기 n 걸음). 바퀴는 마찰로 제자리에 있다가 미는 부채꼴에 밀린 만큼만 앞으로 간다.
    걸음마다 미는 부채꼴은 제 무게로 내려앉으려 하고(들림 0 까지), 바퀴에 파고들면 가장 깊은 닿는 곳을 본다:
    가파른 면이면 바퀴를 조금 밀고, 비탈·꼭대기면 부채꼴이 조금 들린다. 파고듦이 없어질 때까지 되풀이한 뒤,
    바퀴가 감긴 자리에서 부채꼴을 파고들지 않는 데까지 다시 내려앉힌다(제 무게).
    쉬는 부채꼴은 넘어가는 데 필요한 만큼 들린다(다섯 걸음마다 잼).
    돌려주는 값: 왕복마다 간 톱니 수, 미는 부채꼴이 들린 가장 큰 각, 쉬는 쪽 최대 들림, 원본 식과의 가장 큰 차(톱니), 미는 곳·쉬는 자세 표본"""
    _, psi, _ = phase(0.0)
    kw = dict(dx=dx, dy=dy, dz=dz)
    psi0 = psi
    per, dmax, lmax, start, lag = [], 0.0, 0.0, psi, 0.0
    pushes, idles, traj = [], [], []
    for i in range(2 * cycles * n + 1):
        th = math.pi * i / n
        phi, psn, k = phase(th)
        drv = 1 if k % 2 == 0 else -1
        if i % n == 0 and i > 0:
            drv = 1 if (k - 1) % 2 == 0 else -1          # 흔들기 끝 걸음은 앞 흔들기의 미는 쪽
        d_drv = 0.0
        last = None
        for _ in range(4000):
            c = arc_contact(drv, phi, d_drv, psi, **kw)
            if c[0] >= SIM_GAP:
                break
            last = c
            if c[1] == "steep":                          # 가파른 면을 밀어 바퀴가 파고든 만큼 감
                psi += max(0.0002, 0.6 * (SIM_GAP - c[0]) / abs(c[4]))
            else:                                        # 비탈·꼭대기에 얹혀 파고든 만큼 들림(핀에서 톱니까지 약 45 mm)
                d_drv += max(0.0002, 0.5 * (SIM_GAP - c[0]) / 45.0)
        # 무게로 다시 내려앉기: 바퀴가 감긴 뒤, 파고들지 않는 데까지 미는 부채꼴을 내린다(들린 채로 떠 있지 않음)
        if d_drv > 0.0:
            if arc_contact(drv, phi, 0.0, psi, **kw)[0] >= SIM_GAP:
                d_drv = 0.0
            else:
                lo_, hi_ = 0.0, d_drv                    # lo_: 파고듦, hi_: 괜찮음
                for _ in range(8):
                    mid = (lo_ + hi_) / 2
                    if arc_contact(drv, phi, mid, psi, **kw)[0] >= SIM_GAP:
                        hi_ = mid
                    else:
                        lo_ = mid
                d_drv = hi_
        dmax = max(dmax, d_drv)
        traj.append(dict(theta=th, phi=phi, psi=psi, drv=drv, d_drv=d_drv))
        if last is not None and last[1] == "steep" and i % 3 == 0:
            pushes.append(dict(side=drv, phi=phi, delta=d_drv, psi=psi, x=last[2], y=last[3], z=last[4]))
        if i % 5 == 0:
            li = lift_needed(-drv, phi, psi, ride=0.0, **kw)
            lmax = max(lmax, li)
            if li > 0.005:
                idles.append(dict(side=-drv, phi=phi, delta=li, psi=psi))
        lag = max(lag, abs(psi - psn) / PP)
        if i % (2 * n) == 0 and i > 0:
            per.append((psi - start) / PP)
            start = psi
    return dict(per=per, total=(psi - psi0) / PP, drv_lift=dmax, lift=lmax, lag=lag, psi=psi, pushes=pushes, idles=idles, traj=traj)


# ═════════════════ 힘 계산 도우미 ═════════════════
R_PIN = K.SKEWER_D / 2           # 핀 꼬치 반지름(핀 마찰 팔)
R_FR = 5.0                       # 바퀴 밑면이 받침 기둥 위에서 미끄러지는 평균 반지름
T_STROKE = 0.3                   # 아주 빨리 흔들 때 한 번 흔드는 데 걸리는 시간(초)


@lru_cache(None)
def arc_mass():
    """부채꼴 하나의 무게(g)와 무게중심(흔들 좌표, 앞 부채꼴, 들리기 전)"""
    g = arc_outline_front()
    c = g.centroid
    return vol(arc_print()) * RHO_PLA * FILL, (c.x, c.y)


def _world(side, phi, delta, p):
    q = (p[0] * side, p[1])
    q = rot2(q, side * delta, (PIV[0] * side, PIV[1]))
    return rot2(q, phi)


def grav_press(side, phi, delta):
    """부채꼴 무게가 멈춤 쪽(들림 0 쪽)으로 누르는 돌림힘(N·mm, 핀 둘레)"""
    m, c = arc_mass()
    cw = _world(side, phi, delta, c)
    pw = rot2((PIV[0] * side, PIV[1]), phi)
    return side * (cw[0] - pw[0]) * m * 1e-3 * G


def surface_slope(x, zz, kind):
    L = PP * (x * x + zz * zz) / abs(zz)
    sg = 1.0 if zz > 0 else -1.0
    return sg * H / (RISE * L) if kind == "steep" else -sg * H / ((1 - RISE) * L)


def lift_moment(side, phi, x, y, zz, kind, fsign, mu):
    """닿는 곳에서 바퀴가 부채꼴을 미는 힘(크기 1 N: 면에 수직 + 마찰 fsign·μ 면 방향)이 부채꼴을 들어 올리는 쪽 돌림힘과 그 힘"""
    m = surface_slope(x, zz, kind)
    k = math.hypot(1.0, m)
    n = (-m / k, 1 / k)
    t = (1 / k, m / k)
    F = (n[0] + fsign * mu * t[0], n[1] + fsign * mu * t[1])
    pw = rot2((PIV[0] * side, PIV[1]), phi)
    r = (x - pw[0], y - pw[1])
    return side * (r[0] * F[1] - r[1] * F[0]), F


def wheel_mass():
    return vol(wheel_local()) * RHO_PLA * FILL


def overhang_area(m):
    """뽑는 자세에서 바닥(z=0)이 아닌 곳의 아래로 향한 면 중 45° 보다 누운 면의 넓이(mm²)"""
    tm = K.to_mesh(m)
    n = tm.face_normals
    c = tm.triangles_center
    a = tm.area_faces
    bad = (n[:, 2] < -math.cos(math.radians(44.0))) & (c[:, 2] > 0.05)
    return float(a[bad].sum())


def _modulus(g):
    """단면(shapely)의 굽힘 단면 계수 Z = I / c 의 최솟값(굽히는 방향을 15° 씩 돌려 가며). 단위 mm³ (066 과 같음)"""
    from shapely.geometry.polygon import orient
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


def boss_stress(center, z_from, z_to, tip, push):
    """흔들 몸(뽑는 자세, 층이 z 로 쌓임)에서 center 둘레 돋을·기둥을 z_from ~ z_to 사이 0.25 mm 마다 실제로 잘라,
    꼬치 끝(tip)을 옆으로 push N 밀 때 층 사이 굽힘 응력(N/mm²)의 가장 큰 값"""
    m = rocker_print()
    best = (0.0, 0.0)
    z = z_from
    while z <= z_to + 1e-9:
        sec = K.D.man_slice(m, z).intersection(circ(RK_HUB_R + 1.0, 64, *center))
        sig = push * (tip - z) / _modulus(sec)
        if sig > best[0]:
            best = (sig, z)
        z += 0.25
    return best


# ═════════════════ 검사 ═════════════════
def _hole_center_dist(poly, c):
    """잘린 단면에서 점 c 를 둘러싼 구멍 테두리까지 가장 가까운 거리"""
    best = None
    for p in getattr(poly, "geoms", [poly]):
        for ring in p.interiors:
            q = Polygon(ring)
            if q.contains(Point(c)):
                best = q.exterior.distance(Point(c))
    return best


def check():
    rows = []
    S = statics()
    # 1. 축 자리
    sl = K.D.man_slice(tf(S["bracket"], [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, -52.0]]), 0.0)     # 앞 기둥을 z = 52 에서 자름(x, y)
    dB = _hole_center_dist(sl, (BX, BY))
    sl2 = K.D.man_slice(tf(S["bracket"], [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 20.0]]), 0.0)    # 받침 기둥을 y = 20 에서 자름(x, z)
    dW = _hole_center_dist(sl2, (BX, ZC))
    dF = _hole_center_dist(K.D.man_slice(tf(S["bracket"], [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 12.0]]), 0.0), (BX, Z_FIX))
    ok = (K.name_of(BX, BY) == HOLE_B and K.hole(HOLE_W) == (BX, ZC - Z_ST2ASM) and K.hole(HOLE_FIX) == (BX, Z_FIX - Z_ST2ASM)
          and all(d is not None and abs(d - K.FIT_D / 2) < 0.03 for d in (dB, dW, dF)))
    rows.append(K.row("축 자리: 흔들 축은 뒤판 K6 + 받침 앞 기둥, 바퀴 축은 바닥 K2 + 받침 기둥(받침을 잘라서 잼)", ok,
                      f"흔들 축 = 뒤판 {HOLE_B}(모델 축 자리에서 가로 27.5, 높이 19 mm 옮김). 받침 앞 기둥 구멍이 그 축에서 {dB:.2f} mm(꼬치 반지름 + 틈 {K.FIT_D / 2:.3f}), "
                      f"바퀴 축 = {HOLE_W}(뒤판 앞 {ZC:g} mm), 받침 기둥 구멍 {dW:.2f}, 받침 고정 {HOLE_FIX} {dF:.2f} mm. 받침 하나가 직각인 두 축을 함께 잡아요"))
    # 2. 원본과 같은 움직임(실제 톱니 윤곽으로 여러 번 왕복)
    sim = simulate(4, 150)
    per = sim["per"]
    ok = abs(per[-1] - 2 * STEP) < 0.01 and abs(per[-2] - 2 * STEP) < 0.01 and sim["lag"] < 0.25 and abs(PHI / DEG - 15.484) < 0.01
    rows.append(K.row("한 번 왕복에 바퀴가 톱니 8개(원본과 같음), 이어 돌려도 어긋남이 쌓이지 않음", ok,
                      f"레버를 양쪽으로 {PHI / DEG:.2f}° 씩 4번 왕복시키며 실제 부채꼴 톱니 윤곽이 바퀴 톱니를 미는 대로 바퀴를 움직였어요(바퀴는 마찰로 서 있다가 밀린 만큼만 감). "
                      f"왕복마다 간 톱니: {', '.join(f'{p:.3f}' for p in per)}(원본: 한 번 흔들 때 4개, 왕복 8개). 첫 왕복은 처음 자리 틈만큼 다르고, 그 뒤로는 똑같아요. "
                      f"원본 식으로 계산한 자리와의 차이는 가장 커도 톱니 {sim['lag']:.3f}개예요"))
    # 3. 쉬는 부채꼴 들림, 미는 부채꼴은 거의 안 들림
    lm = lift_max()
    teeth_lift = max(_world(1, 0, lm, (p[0], p[1]))[1] - p[1] for p in arc_teeth()[::40])
    ok = sim["lift"] < D_SLOT - 0.02 and lm < D_SLOT - 0.02 and sim["drv_lift"] < 0.25 * lm
    rows.append(K.row("쉬는 부채꼴은 들려 넘어가고, 미는 부채꼴은 내려앉아 있음", ok,
                      f"쉬는 부채꼴이 넘어가려면 핀 둘레로 가장 크게 {lm / DEG:.2f}° 들려야 해요(톱니 끝이 위로 {teeth_lift:.1f} mm 쯤). 긴 구멍은 {D_SLOT / DEG:.1f}° 까지 허락해요. "
                      f"미는 부채꼴은 왕복 내내 가장 많이 {sim['drv_lift'] / DEG:.2f}° 만 들렸어요(바퀴 톱니 비탈이나 꼭대기가 부채꼴 톱니를 스칠 때). 흔들기 끝에서는 두 부채꼴이 다 내려앉아 있어요"))
    # 4. 힘: 무게로 내려앉음, 쉬는 쪽은 끼지 않음, 미는 쪽은 들리지 않음, 넘쳐 돌지 않음
    m_a, com = arc_mass()
    W_a = m_a * 1e-3 * G
    press0 = grav_press(1, 0.0, 0.0)
    press_min = min(grav_press(s_, -PHI + 2 * PHI * j / 20, dl) for s_ in (1, -1) for j in range(21) for dl in (0.0, lm, D_SLOT))
    pin_fr = max(MU_S) * R_PIN * W_a
    t_idle, fy_idle, lock_min = 0.0, 0.0, 1e9
    for mu in MU_S:
        for st in sim["idles"]:
            side = st["side"]
            c = arc_contact(side, st["phi"], st["delta"] - 0.002, st["psi"])
            lmom, F = lift_moment(side, st["phi"], c[2], c[3], c[4], "gentle", side, mu)
            lock_min = min(lock_min, lmom - mu * R_PIN * math.hypot(*F))
            need = (grav_press(side, st["phi"], st["delta"]) + mu * R_PIN * W_a) / max(lmom - mu * R_PIN * math.hypot(*F), 1e-6)
            t_idle = max(t_idle, abs(c[4]) * need * abs(F[0]))
            fy_idle = max(fy_idle, need * F[1])
    W_w = wheel_mass() * 1e-3 * G
    hold_min, fd_max = 1e9, 0.0
    for mu in MU_S:
        t_hub = mu * (W_w + fy_idle) * R_FR
        for p in sim["pushes"]:
            side = p["side"]
            mm = surface_slope(p["x"], p["z"], "steep")
            k = math.hypot(1, mm)
            fx = abs(mm) / k - mu / k
            Fd = (t_idle + t_hub) / (abs(p["z"]) * fx)
            worst = max(lift_moment(side, p["phi"], p["x"], p["y"], p["z"], "steep", s_, mu)[0] for s_ in (-1, 1)) * Fd
            press = grav_press(side, p["phi"], p["delta"])
            hold_min = min(hold_min, press / max(worst, 1e-9))
            fd_max = max(fd_max, Fd)
    I_w = 0.5 * wheel_mass() * 1e-3 * (RING_OUT * 1e-3) ** 2
    om = (RP / ZRP) * PHI * math.pi / T_STROKE
    ke = 0.5 * I_w * om ** 2 * 1e3                                   # mJ
    e_lift = press0 * lm                                              # 미는 부채꼴을 한 톱니만큼 들어 올리는 일(뉴턴밀리미터 = mJ)
    e_fric = min(MU_S) * W_w * R_FR * (1 - RISE) * PP                  # 그동안 바퀴 밑면 마찰이 먹는 일
    e_over = e_lift + e_fric
    ok = (press_min / pin_fr >= 5 and lock_min > 0 and hold_min >= 2.0 and e_over >= 3 * ke)
    hold_txt = ("가파른 면이 미는 힘은 마찰이 어느 쪽으로 걸려도 부채꼴을 멈춤 쪽으로 눌러서 들리지 않아요" if hold_min > 1e6 else
                f"가파른 면의 마찰이 어느 쪽으로 걸려도 무게가 누르는 힘이 들어 올리려는 힘의 {hold_min:.1f}배 이상(2배 이상)이라 미끄러져 넘지 않아요")
    rows.append(K.row("힘: 무게로 내려앉고, 쉬는 쪽은 끼지 않고, 미는 쪽은 들리지 않고, 바퀴가 넘쳐 돌지 않음(마찰계수 0.3·0.5)", ok,
                      f"부채꼴 하나 {m_a:.1f} g, 무게중심이 핀에서 가로로 {com[0] - PIV[0]:.0f} mm 라 멈춤 쪽으로 누르는 돌림힘이 {press0:.2f} 뉴턴밀리미터(흔드는 끝·들린 자세에서 가장 작아도 {press_min:.2f})로, 핀 마찰(마찰계수 0.5) {pin_fr:.3f} 뉴턴밀리미터 의 {press_min / pin_fr:.0f}배 이상이에요. "
                      f"쉬는 부채꼴: 비탈이 미는 힘은 늘 부채꼴을 들어 올리는 쪽이라 끼지 않아요(1 N 당 들어 올리는 돌림힘 가장 작아도 {lock_min:.1f} 뉴턴밀리미터). 그 대신 바퀴를 뒤로 끄는 돌림힘은 많아야 {t_idle:.2f} 뉴턴밀리미터. "
                      f"미는 부채꼴: 바퀴를 돌리는 데 드는 힘은 많아야 {fd_max * 1e3 / G:.0f} g 무게쯤이고, {hold_txt}. "
                      f"레버를 {T_STROKE} 초에 한 번 흔들 만큼 빨라도 바퀴가 가진 움직임 에너지는 {ke * 1000:.0f} 마이크로줄로, 미는 부채꼴을 들어 올려 넘고 바퀴 밑 마찰을 이기는 데 드는 일 "
                      f"{e_over * 1000:.0f} 마이크로줄의 {ke / e_over:.2f}배뿐이라(3분의 1 이하) 넘쳐 돌지 않아요"))
    # 5. 거꾸로: 바퀴를 거꾸로 돌리려 하면 미는 부채꼴이 막음
    worst_back = 0.0
    for i in range(1, 24):
        th = math.pi * (i + 0.02) / 6
        phi, psi, k = phase(th)
        drv = 1 if k % 2 == 0 else -1
        dps = 0.0
        while arc_contact(drv, phi, 0.0, psi - dps)[0] >= 0 and dps < 0.1:
            dps += 0.0002
        worst_back = max(worst_back, dps * RING_OUT)
    rows.append(K.row("거꾸로: 물러나는 부채꼴이 끌거나 손으로 바퀴를 거꾸로 돌려도 막힘", worst_back < 0.3,
                      f"흔들기 어느 자리에서든 바퀴를 거꾸로 돌리면 미는 부채꼴(내려앉아 있음)의 톱니가 바퀴의 가파른 면에 걸려요. 걸리기까지 바퀴 가장자리가 가는 길은 많아야 {worst_back:.2f} mm 예요. "
                      "흔들기 끝에서 방향을 바꿀 때도 새로 미는 부채꼴이 이미 내려앉아 있어 바퀴가 뒤로 가지 않아요. 레버를 어느 쪽으로 흔들어도 바퀴는 위에서 보아 시계 반대 방향으로만 돌아요"))
    # 6. 겹침 0 (실제 입체. 움직임 흉내가 정한 바퀴 각·미는 부채꼴 들림 그대로 48 자리) + 흉내가 정한 자리에서 정말 닿아 있는지 입체로 대조
    worst, where = 0.0, ""
    LBL = dict(board="뒤판", base="바닥판", bracket="받침", skB="흔들 꼬치", skW="바퀴 꼬치", skF="받침 고정 꼬치", wheel="바퀴", rocker="흔들 몸",
               arcF="앞 부채꼴", arcB="뒤 부채꼴", pinB="뒤 핀 꼬치", pinF="앞 핀 꼬치", knob="손잡이 꼬치")
    traj = sim["traj"]
    touch_n, touch_ok = 0, 0
    for i in range(48):
        t_ = traj[(25 * i + 7) % len(traj)]
        st, M = movers_at(t_)
        names = list(M)
        w_ = (t_["theta"] % math.pi) / math.pi
        if 0.15 < w_ < 0.85:              # 흔들기 가운데: 바퀴를 0.3 mm 만 뒤로 돌려도 미는 부채꼴과 입체가 겹쳐야 정말 닿아 있는 것
            touch_n += 1
            arc_d = M["arcF"] if t_["drv"] > 0 else M["arcB"]
            if vol(wheel_asm(t_["psi"] - 0.3 / RING_OUT) ^ arc_d) > 0.01:
                touch_ok += 1
        for a_i, a in enumerate(names):
            for b, sb in list(S.items()) + [(n, M[n]) for n in names[a_i + 1:]]:
                v = vol(M[a] ^ sb)
                if v > worst:
                    worst, where = v, f"{LBL[a]}와 {LBL[b]}, 구동각 {th:.2f}"
    rows.append(K.row("부품 겹침 0 (움직임 흉내 4번 왕복 중 48 자리, 부품 쌍마다 따로, 기준 0.01 세제곱밀리미터) + 흉내와 입체 대조", worst <= 0.01 and touch_n >= 10 and touch_ok == touch_n,
                      f"가장 큰 겹침 {worst:.4f} 세제곱밀리미터" + (f"({where})" if worst > 0.01 else "") + ". 바퀴 각과 미는 부채꼴 들림은 움직임 흉내가 정한 값 그대로, 쉬는 부채꼴은 넘어가는 데 필요한 만큼 들려 있어요. "
                      f"흉내는 부채꼴 톱니 띠 안 다섯 깊이와 바퀴 톱니 고리 가장자리·톱니 꼭대기 모서리가 지나는 깊이를 점으로 보지만, 실제 입체로도 겹치지 않고, 흔들기 가운데 {touch_n} 자리 중 {touch_ok} 자리에서 바퀴를 가장자리로 0.3 mm 만 뒤로 돌려도 "
                      "미는 부채꼴과 입체가 겹쳐요(흉내가 정한 자리에서 정말 맞닿아 밀고 있어요)"))
    # 7. 꼬치 놀음 ±0.3 mm
    res = []
    for d in ((0.3, 0.3, 0.3), (-0.3, -0.3, -0.3), (0.3, -0.3, -0.3), (-0.3, 0.3, 0.3), (0.0, 0.0, 1.5), (0.0, 0.0, -1.5)):
        r = simulate(2, 150, *d)
        res.append((d, r))
    ok = all(abs(r["per"][0] - 2 * STEP) < 0.3 and abs(r["per"][1] - 2 * STEP) < 0.01 and r["lift"] < D_SLOT - 0.01 and r["drv_lift"] < lm for _, r in res)
    rows.append(K.row("꼬치 놀음: 바퀴가 흔들 몸에 대해 가로·위아래·앞뒤로 0.3 mm(앞뒤는 1.5 mm 까지) 어긋나도 됨", ok,
                      "여섯 가지로 어긋나게 해 두 번 왕복(톱니 수는 첫째/둘째 왕복): " + "; ".join(f"톱니 {r['per'][0]:.2f}/{r['per'][1]:.3f}개, 쉬는 쪽 들림 {r['lift'] / DEG:.1f}°, 미는 쪽 들림 {r['drv_lift'] / DEG:.2f}°" for _, r in res)
                      + ". 첫 왕복만 처음 틈만큼 다르고 둘째부터는 8개라 어긋남이 쌓이지 않고, 7칸이나 9칸이 되는 일이 없어요"
                      + f". 바퀴 구멍이 꼬치보다 {K.TURN_D - K.SKEWER_D:.1f} mm 커서 바퀴가 기울 수 있는 폭은 가장자리에서 {RING_OUT * (K.TURN_D - K.SKEWER_D) / (W_HUB_TOP - Y_DISC0):.2f} mm 예요(허브가 길어서)"))
    # 8. 손잡이
    grip_z0 = RK_Z0 + RK_PL + 12.0
    gmin, gwhere = 1e9, ""
    for i in range(9):
        th = math.pi * i / 8
        st, M = movers(th)
        grip = _place_rock(cyl_z(*KNOB, grip_z0, KNOB_Z[1], K.SKEWER_D / 2), st["phi"])
        others = dict(S)
        others.update({k_: v for k_, v in M.items() if k_ not in ("knob",)})
        for nm, sm in others.items():
            if nm == "rocker":
                sm = sm - _place_rock(K.prism(circ(KNOB_R + 0.5, 64, *KNOB), RK_Z0 - 1, RK_Z0 + RK_BOSS_H + 0.01), st["phi"])
            g = grip.min_gap(sm, 30.0)
            if g < gmin:
                gmin, gwhere = g, LBL[nm]
    # 손가락: 지름 16 mm 원기둥이 꼬치 끝 15 mm 를 감싸고 끝에서 5 mm 더 나간 자리 — 흔드는 내내 어느 부품과도 겹치지 않아야
    finger_hit = 0.0
    for i in range(9):
        th = math.pi * i / 8
        st, M = movers(th)
        fing = _place_rock(cyl_z(*KNOB, KNOB_Z[1] - 15.0, KNOB_Z[1] + 5.0, 8.0, 64), st["phi"])
        for nm, sm in list(S.items()) + [(k_, v) for k_, v in M.items() if k_ != "knob"]:
            finger_hit = max(finger_hit, vol(fing ^ sm))
    grip_in = RK_BOSS_H - 0.5
    ok = LEVER >= 18 and KNOB_Z[1] <= 60 and grip_in >= 8 and gmin >= 12.0 and grip_z0 >= 12 and finger_hit <= 0.01
    rows.append(K.row("손잡이: 레버 끝 꼬치", ok,
                      f"손잡이 꼬치 {SK_KNOB} mm 가 흔들 축에서 {LEVER:g} mm(18 이상) 위 돋을에 {grip_in:g} mm 물려요(8 이상). 끝은 뒤판 앞 {KNOB_Z[1]:g} mm(60 이하). "
                      f"손가락으로 쥐는 곳(뒤판 앞 {grip_z0:g} ~ {KNOB_Z[1]:g} mm)은 흔드는 내내 다른 부품·뒤판·바닥판과 {gmin:.1f} mm 이상 떨어져요(가장 가까운 것: {gwhere}). "
                      f"지름 16 mm 손가락이 꼬치 끝 15 mm 를 감싸고 끝에서 5 mm 더 나가도 어느 부품과도 겹치지 않아요(겹침 {finger_hit:.3f} 세제곱밀리미터)"))
    # 9. 꼬치 길이·외팔
    sk_ok = all(L % 5 == 0 and L >= 15 for L in (SK_B, SK_W, SK_FIX, SK_PIN, SK_KNOB))
    cant_w = SK_W - BR_PIL[3]
    out_b = (SK_B - K.BOARD_T) - BR_UP[1]
    ok = sk_ok and 5.0 <= out_b <= 15.0 and cant_w <= 40 and PIN_B_Z[0] >= 1.0 and (RK_Z1 - PIN_F_Z[0]) >= 8 and (PIN_B_Z[1] - RK_Z0) >= 8
    rows.append(K.row("꼬치 길이·외팔", ok,
                      f"흔들 꼬치 {SK_B} mm 는 뒤판(K6)과 받침 앞 기둥 두 곳에 꽂혀 양 끝이 받쳐요. 앞끝은 받침 앞 기둥 앞으로 {out_b:g} mm 나와서 잡고 뽑을 수 있어요.바퀴 꼬치 {SK_W} mm 는 받침 기둥 위로 {cant_w:.0f} mm 만 나와 바퀴 허브 속에 들어가요. "
                      f"핀 꼬치 {SK_PIN} mm 둘은 흔들 몸에 {PIN_B_Z[1] - RK_Z0:g}·{RK_Z1 - PIN_F_Z[0]:g} mm 꼭 끼고, 뒤 핀 끝은 뒤판에서 {PIN_B_Z[0]:g} mm 떨어져요. 모든 꼬치가 5 mm 단위, 15 mm 이상"))
    # 10. 앞뒤 쌓기
    ring_b = arc_z(-1)[0] - ARC_RING_H          # 뒤 부채꼴 핀 둘레 돋을 뒤끝
    gaps = [ring_b - 0.0, RK_Z0 - arc_z(-1)[1], arc_z(1)[0] - RK_Z1, BR_BOSS[0] - arc_z(1)[1]]
    in_ring = all(RING_IN <= abs(z) <= RING_OUT for z in ZS)
    hub_gap = (BY - RK_HUB_R) - W_HUB_TOP
    wheel_up = BR_UP[0] - (ZC + RING_OUT)
    play = sum(gaps)
    # 실제 입체로: 뒤 부채꼴을 뒤판 쪽으로 틈만큼 밀면 뒤판에 닿는지(돋을이 막는지)
    _, M0_ = movers(math.pi / 2)
    stop_b = vol(M0_["arcB"].translate((0, 0, -(gaps[0] + 0.3))) ^ S["board"]) > 0.01
    ok = all(g >= 0.5 - 1e-9 for g in gaps) and max(gaps) <= 0.5 + 1e-9 and play <= 2.0 + 1e-9 and stop_b and in_ring and hub_gap >= 2 and wheel_up >= 1
    rows.append(K.row("앞뒤(z) 쌓기", ok,
                      f"뒤판 앞면 0, 뒤 부채꼴 핀 둘레 돋을 {ring_b:g}~, 뒤 부채꼴 {arc_z(-1)[0]:g}~{arc_z(-1)[1]:g}, 흔들 몸 {RK_Z0:g}~{RK_Z1:g}, 앞 부채꼴 {arc_z(1)[0]:g}~{arc_z(1)[1]:g}, 받침 돋을 {BR_BOSS[0]:g}~. "
                      f"사이 틈 {', '.join(f'{g:g}' for g in gaps)} mm 라 부채꼴 하나가 앞뒤로 갈 수 있는 길은 틈을 다 더해도 {play:g} mm 예요"
                      f"(뒤 부채꼴은 바깥면의 핀 둘레 돋을이 뒤판에 닿아 멈춰요 — 입체로 밀어 봄. 그만큼 어긋나도 돌아가는 것은 꼬치 놀음 검사에서 봐요). 부채꼴 톱니 띠(바퀴 축에서 {ZS[0]:g}~{ZS[-1]:g} mm)는 바퀴 톱니 고리({RING_IN:g}~{RING_OUT:g}) 위에 있어요. "
                      f"바퀴 허브 위끝과 흔들 몸 허브 사이 {hub_gap:.1f} mm, 바퀴 가장자리와 받침 앞 기둥 사이 {wheel_up:.1f} mm"))
    # 11. 살 두께
    walls = {}
    walls["부채꼴 판"] = K.min_wall(arc_outline_front())
    for nm, z in (("흔들 몸 판", RK_Z0 + 2.0), ("흔들 몸 허브·기둥", 30.0), ("흔들 몸 돋을", RK_Z0 + 7.0)):
        walls[nm] = K.min_wall(K.D.man_slice(rocker_asm(0.0), z))
    walls["바퀴 허브"] = K.min_wall(K.D.man_slice(wheel_print(), 20.0))
    walls["받침(가운데로 자름)"] = K.min_wall(K.D.man_slice(bracket_printcoords().translate((0, 0, -0.0)), 0.0))
    walls["받침 앞 기둥(z 52)"] = K.min_wall(sl)
    walls["받침 기둥(y 20)"] = K.min_wall(sl2)
    walls = {k_: v for k_, v in walls.items() if v is not None}
    wn = min(walls, key=walls.get)
    tw = {}
    for r_ in (RP - 1.0, RP):
        cut = arc_outline_front().intersection(Point(0, 0).buffer(r_ + 0.01, 1440).difference(Point(0, 0).buffer(r_ - 0.01, 1440)))
        tw[r_] = float(np.median([g.length / 2 for g in getattr(cut, "geoms", [cut]) if 0.3 < g.length / 2 < 4.0]))
    ok = walls[wn] >= K.MIN_WALL - 1e-9
    rows.append(K.row("살 두께 2 mm 이상", ok,
                      f"가장 얇은 곳 {walls[wn]:.2f} mm({wn}). " + ", ".join(f"{k_} {v:.2f}" for k_, v in walls.items())
                      + f". 톱니는 끝으로 갈수록 좁아지는 모양이라 살 두께에 넣지 않았어요(부채꼴 톱니 폭: 뿌리 쪽 {tw[RP - 1.0]:.1f} mm, 가운데 높이 {tw[RP]:.1f} mm. 바퀴 톱니는 밑변 {PP * RING_IN:.1f} ~ {PP * RING_OUT:.1f} mm)"))
    # 12. 받침 없이 뽑음(아래로 향한 누운 면을 실제로 셈) + 물샐틈없음 + 출력판
    over = {p["file"]: overhang_area(p["make"]()) for p in PARTS}
    water = {p["file"]: _watertight(p["make"]()) for p in PARTS}
    ok = all(v < 0.5 for v in over.values())
    rows.append(K.row("받침(서포트) 없이 뽑음", ok,
                      "뽑는 자세에서 바닥이 아닌 곳에 45° 보다 누운 아랫면 넓이: " + ", ".join(f"{k_.split('-')[1].split('.')[0]} {v:.2f} 제곱밀리미터" for k_, v in over.items())
                      + ". 받침의 가로 구멍은 위가 45° 로 뾰족해지는 물방울 모양이에요"))
    rows.append(K.row("STL 이 물샐틈없음", all(water.values()), ", ".join(f"{k_} {'예' if v else '아니오'}" for k_, v in water.items())))
    # 13. 세워 뽑는 굴대의 층 사이 응력
    sig_k, z_k = boss_stress(KNOB, 0.25, RK_BOSS_H - 0.25, KNOB_Z[1] - RK_Z0, 10.0)
    sig_c, z_c = boss_stress(PIV_F, RK_PL + 0.25, RK_Z1 - RK_Z0 - 0.25, PIN_F_Z[1] - RK_Z0, 5.0)
    ok = sig_k < 12.0 and sig_c < 12.0
    rows.append(K.row("세워 뽑는 돋을·기둥의 층 사이 굽힘(실제로 잘라 잼)", ok,
                      f"손잡이 꼬치 끝을 옆으로 10 N 밀 때 손잡이 돋을 층 사이 응력 가장 커도 {sig_k:.1f}(바닥에서 {z_k:.1f} mm 층), "
                      f"앞 핀 꼬치 끝을 옆으로 5 N 밀 때 앞 핀 기둥 {sig_c:.1f}(바닥에서 {z_c:.1f} mm 층). 단위는 제곱밀리미터당 뉴턴, 기준 12 미만"))
    # 14. 조립 순서(실제 입체를 움직여 길을 잼)
    st0, M0 = movers(math.pi / 2)
    unit = S["bracket"] + S["skF"]
    path1 = max([vol(unit.translate((0, t, 0)) ^ S[o]) for o in ("base", "board") for t in (2.0, 5.0, 8.5, 20.0)]
                + [vol(M0["wheel"].translate((t, 0, 0)) ^ S[o]) for o in ("bracket", "board", "base", "skF") for t in (-60.0, -40.0, -25.0, -12.0, -5.0, -1.0)]
                + [vol(S["skW"].translate((0, t, 0)) ^ o) for o in (S["bracket"], S["base"], S["skF"], M0["wheel"]) for t in (3.0, 10.0, 25.0, 50.0)])
    rset = [M0["rocker"], M0["arcF"], M0["arcB"], M0["pinB"], M0["pinF"], M0["knob"]]
    fixed = [S["board"], S["base"], S["bracket"], S["skW"], S["skF"], M0["wheel"]]
    path2 = max(vol(p_.translate((0, t, 0)) ^ f_) for p_ in rset for f_ in fixed for t in (1.0, 3.0, 6.0, 10.0, 20.0, 40.0))
    path3 = max(vol(S["skB"].translate((0, 0, s_)) ^ o) for s_ in (5.0, 20.0, 40.0, 60.0) for o in [S["bracket"], S["board"]] + rset)
    ok = path1 <= 0.01 and path2 <= 0.01 and path3 <= 0.01
    rows.append(K.row("조립 순서가 실제로 됨(입체를 옮겨 가며 잼)", ok,
                      f"① 고정 꼬치를 발 밑에서 끼운 받침을 바닥판에 내려놓고, 바퀴를 옆에서 받침 기둥 위로 밀어 넣은 뒤 바퀴 꼬치를 위에서 꽂는 길: 겹침 {path1:.3f}. "
                      f"바퀴를 위에서 내리면 톱니 고리가 받침 앞 기둥의 돋을에 걸려서 이 순서로 해요. "
                      f"② 부채꼴 둘을 매단 흔들 몸을 위에서 제자리로 내리는 길(바퀴·받침·꼬치를 지남): 겹침 {path2:.3f}. "
                      f"③ 흔들 꼬치를 앞에서 받침 앞 기둥, 앞 부채꼴, 흔들 몸, 뒤 부채꼴을 차례로 지나 뒤판 K6 까지 밀어 넣는 길: 겹침 {path3:.3f} (세제곱밀리미터)"))
    return rows


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="083-wheel.stl", label="면 래칫 바퀴(윗면 톱니 30개와 허브, 지름 46 mm)", count=1, make=wheel_print,
         pose="원판 밑면을 바닥에 놓고 톱니와 허브가 위로 서게 뽑아요. 받침 필요 없음"),
    dict(file="083-arc.stl", label="톱니 부채꼴(같은 것 2개, 하나는 뒤집어 뒤쪽에)", count=2, make=arc_print,
         pose="판을 바닥에 눕혀 뽑아요. 받침 필요 없음. 톱니 쪽 가장자리가 깔끔하게 나오게 첫 층을 천천히"),
    dict(file="083-rocker.stl", label="흔들 몸(허브 관, 레버, 부채꼴 핀 자리가 한 몸)", count=1, make=rocker_print,
         pose="넓은 판(뒤판 쪽 면)을 바닥에 놓고 허브 관·기둥·돋을이 위로 서게 뽑아요. 받침 필요 없음"),
    dict(file="083-bracket.stl", label="받침(바퀴 축과 흔들 축을 함께 잡음)", count=1, make=bracket_print,
         pose="옆면을 바닥에 눕혀 뽑아요(옆에서 본 모양이 위로 보이게). 가로 구멍은 위가 뾰족한 물방울 모양이라 받침 필요 없음"),
]
SKEWERS = [
    dict(len=SK_B, count=1, use="흔들 축(받침 앞 기둥, 앞 부채꼴, 흔들 몸, 뒤 부채꼴을 지나 뒤판까지)", at=[HOLE_B]),
    dict(len=SK_W, count=1, use="바퀴 축(받침 기둥을 지나 바닥판에 세움)", at=[HOLE_W]),
    dict(len=SK_FIX, count=1, use="받침 발 고정", at=[HOLE_FIX]),
    dict(len=SK_PIN, count=2, use="부채꼴을 매다는 핀(흔들 몸에 꼭 끼움)", at=[]),
    dict(len=SK_KNOB, count=1, use="레버 손잡이(흔들 몸 위 돋을에 꼭 끼움)", at=[]),
]
RINGS = {2: 0, 4: 0}
BUY = []

GUIDE = dict(
    principle="레버를 손으로 왼쪽 오른쪽으로 흔들면, 레버와 한 몸인 흔들 몸에 매달린 톱니 부채꼴 두 개가 함께 흔들려요. "
              "부채꼴(부채처럼 생긴 조각)의 아래 둥근 가장자리에는 톱니가 나 있고, 그 아래에는 윗면에 톱니가 솟은 바퀴가 바닥판에 세운 꼬치 둘레를 돌아요. "
              "이렇게 한쪽으로만 걸리는 비스듬한 톱니를 래칫이라고 하고, 톱니가 바퀴 둘레가 아니라 윗면에 솟은 것을 면 래칫 바퀴라고 해요. 한 부채꼴은 바퀴 축의 앞쪽, 다른 하나는 뒤쪽 톱니 위에 얹혀 있어요. "
              "흔들 축이 레버와 부채꼴 사이에 있어서, 레버 끝을 왼쪽으로 밀면 아래쪽 부채꼴 톱니는 오른쪽으로 가요. "
              "이때 앞 부채꼴이 바퀴 톱니의 가파른 면을 밀어 바퀴를 돌리고, 그동안 뒤 부채꼴은 톱니의 완만한 비탈을 타고 조금 들렸다 내려앉기를 되풀이해요(딸깍딸깍). "
              "레버 끝을 오른쪽으로 밀 때는 거꾸로 뒤 부채꼴이 밀고 앞 부채꼴이 넘어가요. 바퀴의 앞쪽과 뒤쪽은 서로 반대 방향으로 움직이니까, 어느 쪽으로 흔들어도 바퀴는 위에서 보아 시계 반대 방향으로만 돌아요. "
              "한 번 흔들 때 톱니 4개, 한 번 왕복하면 톱니 8개만큼 가요. 바퀴를 손으로 거꾸로 돌리려 하면 내려앉아 있는 부채꼴의 톱니가 걸려서 막혀요.",
    steps=[
        f"꼬치를 잘라요. {SK_B} mm 1개, {SK_W} mm 1개, {SK_KNOB} mm 1개, {SK_FIX} mm 3개. 자른 끝은 사포로 다듬어요.",
        f"받침: 받침 발 앞쪽 구멍에 {SK_FIX} mm 꼬치를 밑에서 끼워 아래로 8 mm 쯤 나오게 해요. 받침을 바닥판 가운데 앞쪽에 세우며(높은 앞 기둥이 앞쪽) 그 꼬치를 {HOLE_FIX} 구멍에 꽂아요.",
        f"바퀴: 톱니가 위로 오게 들고 옆에서 받침 낮은 기둥 위로 밀어 넣어요(위에서 내리면 앞 기둥에 걸려요). 바퀴 허브 구멍 위에서 {SK_W} mm 꼬치를 꽂아 받침 기둥을 지나 {HOLE_W} 구멍 끝까지 밀어 넣어요. "
        "손가락으로 돌려 술술 도는지 보아요.",
        f"흔들 몸: 흔들 몸의 두 핀 자리 구멍에 {SK_FIX} mm 꼬치를 하나씩 꼭 끼워요. 앞으로 긴 기둥 쪽 핀은 기둥 앞끝에서 7 mm 나오게, "
        "짧은 돋을 쪽 핀은 꼬치 끝이 돋을 위끝과 맞게 밀어 넣어 판 뒤로 5 mm 나오게 해요(더 나오면 뒤판에 닿아요). "
        f"레버 끝 돋을에는 {SK_KNOB} mm 손잡이 꼬치를 끝까지 꼭 끼워요.",
        "부채꼴: 같은 부채꼴 두 개 중 하나는 그대로, 하나는 뒤집어서 핀에 걸어요. 앞 부채꼴은 왼쪽 핀(긴 기둥 쪽)에, 뒤 부채꼴은 오른쪽 핀(짧은 돋을 쪽)에 걸고, "
        "부채꼴의 긴 구멍이 흔들 몸 허브 구멍과 겹치게 맞춰요. 톱니가 아래로 오고, 핀 둘레의 작은 돋을은 바깥쪽(앞 부채꼴은 앞, 뒤 부채꼴은 뒤판 쪽)을 봐요. 그러면 톱니가 선 얇은 쪽은 흔들 몸 쪽을 봐요.",
        f"흔들 몸과 부채꼴을 함께 잡고 바퀴 위로 내려 톱니가 바퀴 톱니에 얹히게 해요. {SK_B} mm 꼬치를 앞에서 받침 앞 기둥 구멍, 앞 부채꼴, 흔들 몸, 뒤 부채꼴을 차례로 꿰어 "
        f"뒤판 {HOLE_B} 구멍 끝까지 밀어 넣어요. 꼬치 앞끝이 받침 앞 기둥 앞으로 8 mm 쯤 나와서, 다시 뺄 때 잡고 뽑을 수 있어요.",
        "돌려 보기: 손잡이를 잡고 레버를 왼쪽 오른쪽으로 천천히 흔들어요. 바퀴가 한 방향으로만 도는지, 쉬는 부채꼴이 톱니를 타고 딸깍딸깍 넘어가는지 보아요.",
    ],
    ask=[
        "레버를 오른쪽으로 밀 때 바퀴를 미는 것은 앞 부채꼴일까요, 뒤 부채꼴일까요? 왼쪽으로 밀 때는요?",
        "두 부채꼴은 같은 쪽으로 움직이는데, 왜 바퀴는 한 방향으로만 돌까요? 바퀴의 앞쪽과 뒤쪽 톱니가 어느 쪽으로 움직이는지 생각해 보아요.",
        "레버를 한 번 왕복하면 바퀴 톱니가 8개 지나가요. 바퀴가 한 바퀴 돌려면 몇 번 왕복해야 할까요?",
    ],
    simplify=[
        "3D 모델을 50배로 키운 크기예요. 바퀴 톱니 30개, 부채꼴 톱니 9개, 한 번 흔들 때 톱니 4개, 흔드는 각(양쪽으로 15.5°)은 3D 모델과 같아요.",
        "3D 모델은 부채꼴이 흔들 축의 네모난 키를 따라 미끄러져 들리고 스프링이 눌러 줘요. 출력한 조각으로 그렇게 하면 미끄러지는 곳의 마찰이 커서 끼기 쉬워요. "
        "그래서 부채꼴을 흔들 몸 옆쪽(축에서 가로로 30 mm)의 꼬치 핀에 매달아, 비탈에 밀리면 핀 둘레로 조금 돌아 들리고 제 무게로 다시 내려앉게 했어요. "
        "흔들 축이 지나는 부채꼴 구멍은 들리는 만큼 길게 냈어요. 스프링은 없어요.",
        "바퀴 톱니의 가파른 면을 3D 모델보다 더 가파르게 했어요(한 피치에서 가파른 면 몫 0.15 를 0.06 으로). 미는 부채꼴이 가파른 면을 밀 때 위로 밀려 들리지 않게 하려고요.",
        "부채꼴 판 두께를 2.5 mm 에서 4 mm 로 늘렸어요(살 두께 2 mm 이상). 다만 톱니는 판 두께 전체가 아니라 흔들 몸 쪽 1.4 mm 띠에만 세우고, 나머지 두께는 톱니 뿌리보다 안쪽으로 물려 깎았어요. "
        "바퀴 톱니는 축에서 멀수록 사이가 넓어서, 두꺼운 판이 통째로 닿으면 판의 앞쪽과 뒤쪽이 서로 다른 톱니 사이에 맞춰야 해서 미는 부채꼴이 들리거든요. "
        "그래서 부채꼴 톱니 반지름도 3D 모델과 같은 비율(31 : 20)로 그 띠에 맞췄어요.",
        "부채꼴 양 끝 쪽 톱니는 바퀴 톱니와의 틈을 0.3 mm 더 두었어요. 바퀴를 미는 일은 늘 가운데 톱니들이 가파른 면 전체로 하고, 바퀴 톱니 고리 끝 모서리로 밀지 않게요.",
        "3D 모델은 막대를 밀고 당겨 흔들 축을 흔들고, 막대 끝은 안내 기둥 사이를 미끄러지는 미끄럼 토막이 잡아요. 여기서는 그 막대·미끄럼 토막·안내 기둥 대신 레버 끝의 손잡이 꼬치를 손으로 흔들어요.",
        "3D 모델의 바퀴 아래 축받이와 흔들 축을 받치는 뒤판 돋을 대신, 받침 하나가 바퀴 세로 꼬치와 흔들 꼬치 앞끝을 함께 잡아요. 흔들 축 자리는 뒤판 K6 구멍으로 옮겼어요.",
    ],
    note="부품은 모두 받침(서포트) 없이 뽑아요. 채움 20% 이상, 벽 3겹 이상. 바퀴와 부채꼴의 톱니 끝은 뾰족해서 첫 층을 천천히, 톱니는 0.2 mm 층으로 뽑으면 잘 맞아요. "
         "부채꼴이 핀에서 빡빡하면 핀 구멍을 사포 봉으로 살짝 다듬어 부채꼴이 제 무게로 툭 떨어지게 해요. 쉬는 부채꼴이 내려앉지 않고 들린 채로 있으면 바퀴가 덜 돌아요. "
         "바퀴가 미는 부채꼴 없이 혼자 더 돌아가면 바퀴 밑과 받침 기둥 윗면 사이를 마른 천으로 닦아요.",
)


# ═════════════════ 그림 ═════════════════
def proj(m, view="front"):
    """입체를 앞(z 방향)에서 보거나(→ x, y) 위에서 본(→ x, −z) 그림자 모양"""
    if view == "top":
        m = tf(m, [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]])
    polys = m.project().to_polygons()
    g = Polygon()
    for p in polys:
        if len(p) >= 3:
            g = g.symmetric_difference(Polygon(p).buffer(0))
    return g


COL = dict(arcF=("#bbf7d0", "#15803d"), arcB=("#e9d5ff", "#7e22ce"), rocker=("#bfdbfe", "#1d4ed8"),
           bracket=("#e7e5e4", "#57534e"), sk=("#d9b47a", "#6b4f2a"))


def _draw_view(f, view, theta):
    S = statics()
    st, M = movers(theta)
    if view == "front":
        f.path(box(-48, K.BASE_TOP, 48, 108), "#efe3c9", "none", 0, 0.8)
        f.path(box(-48, 0, 48, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
        order = [("arcB", M["arcB"]), ("pinB", M["pinB"]), ("bracket", S["bracket"]), ("wheel", M["wheel"]), ("skW", S["skW"]),
                 ("rocker", M["rocker"]), ("knob", M["knob"]), ("arcF", M["arcF"]), ("pinF", M["pinF"]), ("skB", S["skB"])]
    else:
        f.path(top_box(-48, -6, 48, 0), "#e8d3b0", "#9a7b4f", 1.0)
        f.path(top_box(-48, 0, 48, 58), "#efe3c9", "#9a7b4f", 1.0)
        order = [("bracket", S["bracket"]), ("wheel", M["wheel"]), ("skW", S["skW"]), ("arcB", M["arcB"]), ("arcF", M["arcF"]),
                 ("rocker", M["rocker"]), ("pinB", M["pinB"]), ("pinF", M["pinF"]), ("knob", M["knob"]), ("skB", S["skB"])]
    for nm, m in order:
        g = proj(m, view)
        if nm == "wheel":
            f.printed(g, 0.9)
        elif nm in COL:
            f.path(g, COL[nm][0], COL[nm][1], 1.0, 0.85)
        else:
            f.path(g, *COL["sk"], 0.9)
    return st


def top_box(x0, z0, x1, z1):
    return box(x0, -z1, x1, -z0)


def draw_assembly():
    f = K.Fig(1060, 1220)
    f.text(20, 26, "083 톱니 부채꼴 두 개로 돌리기 — 앞에서 본 모습과 위에서 본 모습", "h", "start", px=True)
    f.text(20, 46, "주황 빗금 = 바퀴, 초록 = 앞 부채꼴, 보라 = 뒤 부채꼴, 파랑 = 흔들 몸, 회색 = 받침, 갈색 = 꼬치.", "s", "start", px=True)
    f.text(20, 62, "레버 끝이 왼쪽으로 가는 중이에요(부채꼴 톱니는 오른쪽으로 가요. 앞 부채꼴이 밀고, 뒤 부채꼴은 들려 넘어가요).", "s", "start", px=True)
    f.text(30, 92, "앞에서 본 모습", "t", "start", px=True)
    f.at(250, 590, 4.4)
    th = 1.3
    st = _draw_view(f, "front", th)
    phi = st["phi"]

    def w(p):
        q = rot2(p, phi)
        return (BX + q[0], BY + q[1])
    f.arc_arrow(BX, BY, 38, 75, 105)
    f.text(BX - 16, BY + 40, "레버를 흔들어요", "s", "end")
    lab = [(w((KNOB[0] + 3, KNOB[1] + 3)), (58, 104), "손잡이 꼬치(레버 끝)"),
           ((BX + 2, BY + 1), (58, 92), f"흔들 꼬치({HOLE_B}, 흔들 축)"),
           (w((26.0, -18.0)), (58, 80), "뒤 부채꼴(레버 끝이 오른쪽으로 갈 때 밀어요)"),
           (w((10.0, -24.0)), (58, 64), "앞 부채꼴(레버 끝이 왼쪽으로 갈 때 밀어요)"),
           ((BX + 1.5, 30), (58, 50), f"바퀴 꼬치({HOLE_W})"),
           ((RING_OUT - 2, Y_ROOT - 1), (58, 36), "면 래칫 바퀴(윗면 톱니 30개)"),
           ((BR_W / 2 - 1, 20), (58, 22), "받침(두 축을 함께 잡아요)")]
    for (x, y), (tx, ty), s_ in lab:
        f.label(x, y, tx, ty, s_, anchor="start")
    f.text(30, 650, "위에서 본 모습(뒤판이 위, 앞이 아래)", "t", "start", px=True)
    f.at(250, 690, 4.4)
    _draw_view(f, "top", th)
    f.arc_arrow(BX, -ZC, RING_OUT + 6, -150, -105)
    f.text(-46, 1.5, "뒤판", "s", "start")
    lab = [((24.0, -Z_BACK), (58, -4), "뒤 부채꼴(바퀴 축 뒤 20 mm)"),
           ((-28.0, -Z_FRONT), (58, -58), "앞 부채꼴(바퀴 축 앞 20 mm)"),
           ((RING_OUT * 0.7, -ZC - RING_OUT * 0.7), (58, -50), "바퀴(위에서 보아 시계 반대 방향으로 돌아요)"),
           ((2.0, -53.0), (58, -64), "받침 앞 기둥"),
           ((-34.0, -26.0), (58, -28), "흔들 몸(허브 관과 핀 기둥)")]
    for (x, y), (tx, ty), s_ in lab:
        f.label(x, y, tx, ty, s_, anchor="start")
    x0 = 40
    lines = ["움직임",
             "레버 끝을 왼쪽으로 밀면 앞 부채꼴이 밀어서 바퀴 톱니 4개만큼 돌아요.",
             "레버 끝을 오른쪽으로 밀면 뒤 부채꼴이 밀어서 또 톱니 4개만큼 돌아요.",
             "쉬는 부채꼴은 핀 둘레로 조금(가장 많이 3.4°) 들렸다가 제 무게로 내려앉아요(딸깍딸깍).",
             "어느 쪽으로 흔들어도 바퀴는 위에서 보아 시계 반대 방향으로만 돌아요.",
             "바퀴를 손으로 거꾸로 돌리면 내려앉은 부채꼴에 걸려 막혀요."]
    for i, ln in enumerate(lines):
        f.text(x0, 1000 + 20 * i, ln, "t" if i == 0 else "s", "start", px=True)
    x1 = 620
    lines = ["꼬치 자르기",
             f"{SK_B} mm 1개: 흔들 축({HOLE_B})",
             f"{SK_W} mm 1개: 바퀴 축({HOLE_W})",
             f"{SK_FIX} mm 3개: 받침 고정({HOLE_FIX}), 부채꼴 핀 둘",
             f"{SK_KNOB} mm 1개: 손잡이",
             "멈춤 고리는 쓰지 않아요.",
             "뽑을 부품: 바퀴 1, 부채꼴 2(같은 것), 흔들 몸 1, 받침 1"]
    for i, ln in enumerate(lines):
        f.text(x1, 1000 + 20 * i, ln, "t" if i == 0 else "s", "start", px=True)
    return f.save("083-assembly.svg", "083 톱니 부채꼴 두 개로 돌리기 조립")


def draw_parts():
    f = K.Fig(1060, 1060)
    f.text(20, 26, "083 톱니 부채꼴 두 개로 돌리기 — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)

    # ── 부채꼴 ──
    title(280, 60, "톱니 부채꼴 (2개, 판을 눕혀 뽑아요, 두께 4, 톱니는 바닥 쪽 1.4)")
    f.at(370, 200, 4.6)
    g = arc_outline_front()
    f.printed(g)
    f.path(circ(K.SKEWER_D / 2, 32, PIV[0], PIV[1] - AXD), *COL["sk"], 0.8)
    a0 = math.atan2(-1, 0)
    f.polyline([(RP * math.cos(a0 + t), RP * math.sin(a0 + t)) for t in np.linspace(-0.75, 0.75, 60)], "#2563eb", 1.2, dash="4 3")
    f.path(arc_ring_front(), "none", "#7c2d12", 0.9, 1.0, dash="3 2")
    hb = ARC_TEETH / 2 * PA
    f.polyline([(R_CUT * math.sin(t), -R_CUT * math.cos(t)) for t in np.linspace(-hb, hb, 60)], "#7c2d12", 1.0, dash="3 2")
    f.text(-40, -38.5, f"갈색 점선 밖(톱니 쪽)은 두께 {RIDGE_W:g}만", "s", "end")
    f.label(PIV[0] - 1, PIV[1] - AXD + 2, -46, 25, f"핀 구멍(핀에 매달려요). 둘레 점선 = 돋을 높이 {ARC_RING_H:g}", anchor="start")
    f.label(0, 2.5, 8, 21, "흔들 꼬치가 지나는 긴 구멍", anchor="start")
    f.label(5, -RP - 1, 24, -34, f"톱니 9개(파란 점선: 축에서 반지름 {RP:.1f})", anchor="start")
    f.text(-50, -30, "뒤 부채꼴은 같은 것을", "s", "end")
    f.text(-50, -34.5, "뒤집어서 써요", "s", "end")
    # ── 흔들 몸 ──
    title(780, 60, "흔들 몸 (1개, 넓은 판을 바닥에 놓고 뽑아요)")
    f.at(780, 210, 4.2)
    pl = rocker_plate2d().difference(unary_union([K.turn_hole(0.0, -AXD)] + [K.fit_hole(*c) for c in (PIV_B, PIV_F, KNOB)]))
    f.path(pl, *COL["rocker"], 1.0)
    for c, r in ((PIV_B, RK_BOSS_R), (PIV_F, RK_BOSS_R), (KNOB, KNOB_R), ((0, 0), RK_HUB_R)):
        f.path(circ(r, 64, *c), "none", "#1e3a8a", 0.9, 1.0, dash="3 2")
    f.dimension(PIV_F[0], PIV_F[1] - 10, PIV_B[0], PIV_B[1] - 10, f"핀 사이 {PIV_B[0] - PIV_F[0]:g}", off=(-70, 14))
    f.dimension(-12, 0, -12, LEVER, f"{LEVER:g}", off=(-14, 4))
    f.text(PIV_F[0], PIV_F[1] + 9, "앞 핀 기둥(높이 35)", "s")
    f.text(PIV_B[0], PIV_B[1] + 9, "뒤 핀 돋을(높이 10)", "s")
    f.text(8, LEVER + 2, "손잡이 돋을(높이 10)", "s", "start")
    f.text(0, -16, "가운데 허브 관(높이 35): 흔들 꼬치가 도는 구멍", "s")
    # ── 바퀴 ──
    title(260, 440, "면 래칫 바퀴 (1개, 위에서 본 모습, 원판을 바닥에 놓고 뽑아요)")
    f.at(260, 600, 3.6)
    f.printed(circ(RING_OUT, 180).difference(circ(K.TURN_D / 2, 48)), 0.8)
    for k in range(N_W):
        a = k * PP
        f.polyline([(RING_IN * math.sin(a), RING_IN * math.cos(a)), (RING_OUT * math.sin(a), RING_OUT * math.cos(a))], "#7c2d12", 1.0)
    f.path(circ(RING_IN, 120), "none", "#7c2d12", 0.9)
    f.path(circ(W_HUB_R, 64), "#fdba74", "#9a3412", 1.0)
    f.path(circ(K.TURN_D / 2, 48), "#ffffff", "#9a3412", 1.0)
    f.dimension(-RING_OUT, -RING_OUT - 4, RING_OUT, -RING_OUT - 4, f"지름 {2 * RING_OUT:g}", off=(0, 14))
    f.text(0, RING_OUT + 5, f"톱니 고리 반지름 {RING_IN:g} ~ {RING_OUT:g}, 톱니 높이 {H:g}", "s")
    # 바퀴 옆 단면
    title(780, 440, "바퀴 옆모습(톱니가 위)")
    f.at(780, 640, 3.6)
    side = unary_union([box(-RING_OUT, 0, RING_OUT, W_DISC), box(-W_HUB_R, 0, W_HUB_R, W_HUB_TOP - Y_DISC0)])
    f.printed(side.difference(box(-K.TURN_D / 2, -1, K.TURN_D / 2, 40)))
    for sg in (-1, 1):
        xs = np.linspace(RING_IN, RING_OUT, 41) * sg
        f.polyline([(x, W_DISC + H * saw(np.array([x / (PP * RING_OUT)]))[0]) for x in xs], "#9a3412", 1.0)
    f.dimension(RING_OUT + 3, 0, RING_OUT + 3, W_DISC, f"원판 {W_DISC:g}", off=(26, 4))
    f.dimension(-W_HUB_R - 3, 0, -W_HUB_R - 3, W_HUB_TOP - Y_DISC0, f"{W_HUB_TOP - Y_DISC0:.1f}", off=(-18, 0))
    f.text(W_HUB_R + 2, 20, "허브(꼬치 둘레를 돌아요)", "s", "start")
    # ── 받침 ──
    title(260, 760, "받침 (1개, 옆모습, 옆면을 바닥에 눕혀 뽑아요, 폭 12)")
    f.at(120 - 19 * 3.0, 1010, 3.0)
    prof = _br_profile()
    f.path(prof, *COL["bracket"], 1.0)
    for u, v in ((ZC, (BR_FOOT[2] + BR_PIL[3]) / 2), (Z_FIX, (BR_FOOT[2] + BR_FOOT[3]) / 2)):
        f.path(box(u - K.FIT_D / 2, BR_FOOT[2], u + K.FIT_D / 2, BR_PIL[3] if u == ZC else BR_FOOT[3]), "#ffffff", "#57534e", 0.8, 1.0, dash="2 2")
    f.path(circ(K.FIT_D / 2, 32, (BR_BOSS[0] + BR_UP[1]) / 2, BY), "#ffffff", "#57534e", 0.9)
    f.label((BR_BOSS[0] + BR_UP[1]) / 2 + 2, BY + 2, BR_UP[1] + 22, BY + 4, "흔들 꼬치 구멍", anchor="start")
    f.label(BR_BOSS[0], BY - 6, BR_UP[1] + 22, BY - 10, "앞 부채꼴을 막는 돋을", anchor="start")
    f.label(ZC + 4, BR_PIL[3] - 1, BR_UP[1] + 22, 40, "바퀴가 얹히는 기둥(바퀴 꼬치 구멍)", anchor="start")
    f.label(Z_FIX, BR_FOOT[3] - 1, BR_UP[1] + 22, 24, "고정 꼬치 구멍", anchor="start")
    f.text(BR_FOOT[0], -6, "뒤", "s", "middle")
    f.text(BR_FOOT[1], -6, "앞", "s", "middle")
    f.dimension(BR_FOOT[0], 0 - 2, BR_FOOT[1], -2, f"{BR_FOOT[1] - BR_FOOT[0]:g}", off=(0, 14))
    f.dimension(BR_FOOT[0] - 4, 0, BR_FOOT[0] - 4, BR_UP[3], f"높이 {BR_UP[3]:g}", off=(-26, 0))
    # ── 표 ──
    lines = ["꼬치 자르기 (지름 5 mm 대나무 꼬치)",
             f"{SK_B} mm 1개: 흔들 축({HOLE_B})", f"{SK_W} mm 1개: 바퀴 축({HOLE_W})", f"{SK_FIX} mm 3개: 받침 고정({HOLE_FIX}), 부채꼴 핀 둘",
             f"{SK_KNOB} mm 1개: 손잡이", "", "멈춤 고리: 없음", "사서 쓰는 것: 없음",
             "뽑을 부품: 바퀴 1, 부채꼴 2, 흔들 몸 1, 받침 1"]
    for i, ln in enumerate(lines):
        f.text(560, 800 + 20 * i, ln, "t" if i == 0 else "s", "start", px=True)
    return f.save("083-parts.svg", "083 톱니 부채꼴 두 개로 돌리기 부품")


def draw_steps():
    S = statics()
    st, M = movers(math.pi / 2)
    P = {k: proj(v) for k, v in M.items()}
    br, skw, skb = proj(S["bracket"]), proj(S["skW"]), proj(S["skB"])
    rock_set = [P["rocker"], P["pinB"], P["pinF"], P["knob"]]
    steps = [
        dict(cap="무대를 그대로 세워 둬요. 이번에는 뒤판 K6 구멍과 바닥판 앞쪽 구멍(바닥 K2, 바닥 K4)을 써요.", new=[], old=[], sk=[HOLE_B]),
        dict(cap=f"받침 발 구멍에 {SK_FIX} mm 꼬치를 밑에서 끼우고, 받침을 바닥판에 세우며 그 꼬치를 {HOLE_FIX} 에 꽂아요.",
             new=[br], old=[]),
        dict(cap=f"바퀴를 옆에서 받침 기둥 위로 밀어 넣고, {SK_W} mm 꼬치를 위에서 바퀴와 기둥에 꿰어 {HOLE_W} 까지 꽂아요.", new=[P["wheel"], skw], old=[br],
             arrows=[(-60, 46, -30, 46)]),
        dict(cap=f"흔들 몸의 두 핀 구멍에 {SK_FIX} mm 꼬치, 레버 끝 돋을에 {SK_KNOB} mm 손잡이 꼬치를 꼭 끼워요(책상 위에서).",
             new=rock_set, old=[br, skw, P["wheel"]]),
        dict(cap="부채꼴 하나는 그대로 왼쪽 핀에(앞), 하나는 뒤집어 오른쪽 핀에(뒤) 걸어요. 톱니가 아래로 와요.",
             new=[P["arcF"], P["arcB"]], old=[br, skw, P["wheel"]] + rock_set),
        dict(cap=f"전체를 바퀴 위로 내려 톱니를 얹고, {SK_B} mm 꼬치를 앞에서 받침 앞 기둥부터 꿰어 뒤판 {HOLE_B} 까지 밀어 넣어요.",
             new=[skb], old=[br, skw, P["wheel"], P["arcF"], P["arcB"]] + rock_set,
             stack=[("뒤판", K.BOARD_T, "board"), ("", 0.5, "gap"), ("뒤 부채꼴", T_ARC + ARC_RING_H, "old"), ("", 0.5, "gap"), ("흔들 몸", RK_Z1 - RK_Z0, "old"),
                    ("", 0.5, "gap"), ("앞 부채꼴", T_ARC, "old"), ("", 0.5, "gap"), ("받침", BR_UP[1] - BR_BOSS[0], "old")],
             stack_title="흔들 꼬치 옆모습(왼쪽이 뒤판, 오른쪽이 앞)"),
        dict(cap="손잡이를 잡고 레버를 왼쪽 오른쪽으로 흔들어요. 바퀴는 위에서 보아 시계 반대 방향으로만 돌아요.",
             new=[], old=[br, skw, P["wheel"], P["arcF"], P["arcB"], skb] + rock_set, spin=[(BX, BY, 34, 105, 75)]),
    ]
    return K.step_sheet("083-steps.svg", "083 톱니 부채꼴 두 개로 돌리기 — 만드는 순서(앞에서 본 모습)", steps, cols=("F", "P"), rows=(1, 10), per_row=4, pw=250)


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각. solid = 조립 좌표(뒤판 앞면 z = 0)."""
    S = statics()
    st, M = movers(math.pi / 2)
    return dict(
        turn=0,
        view=dict(az=-30, el=28, zoom=1.5),
        steps=[
            dict(text=f"무대를 그대로 세워 둬요. 뒤판 {HOLE_B} 구멍과 바닥판 앞쪽의 {HOLE_W}·{HOLE_FIX} 구멍을 써요.", add=[]),
            dict(text=f"받침 발 앞쪽 구멍에 {SK_FIX} mm 꼬치를 밑에서 끼워요. 받침을 바닥판 가운데 앞쪽에 세우며(높은 기둥이 앞) 그 꼬치를 {HOLE_FIX} 구멍에 꽂아요.",
                 add=[dict(kind="print", file="083-bracket.stl", solid=S["bracket"]),
                      dict(kind="skewer", len=SK_FIX, at=HOLE_FIX, solid=S["skF"])]),
            dict(text=f"바퀴를 톱니가 위로 오게 들고 옆에서 받침 낮은 기둥 위로 밀어 넣어요. {SK_W} mm 꼬치를 위에서 바퀴 허브와 기둥에 꿰어 {HOLE_W} 끝까지 꽂아요. 손가락으로 돌려 술술 도는지 보아요.",
                 add=[dict(kind="print", file="083-wheel.stl", solid=M["wheel"]),
                      dict(kind="skewer", len=SK_W, at=HOLE_W, solid=S["skW"])]),
            dict(text=f"책상 위에서 흔들 몸의 두 핀 구멍에 {SK_FIX} mm 꼬치를 하나씩 꼭 끼워요. 긴 기둥 쪽 핀은 앞으로 7 mm, 짧은 돋을 쪽 핀은 뒤로 5 mm 나오게 해요. "
                      f"레버 끝 돋을에는 {SK_KNOB} mm 손잡이 꼬치를 끝까지 꼭 끼워요.",
                 add=[dict(kind="print", file="083-rocker.stl", solid=M["rocker"]),
                      dict(kind="skewer", len=SK_FIX, solid=M["pinB"]),
                      dict(kind="skewer", len=SK_FIX, solid=M["pinF"]),
                      dict(kind="skewer", len=SK_KNOB, solid=M["knob"])]),
            dict(text="부채꼴 하나는 그대로 앞쪽 왼쪽 핀에, 하나는 뒤집어서 뒤쪽 오른쪽 핀에 걸어요. 톱니가 아래로 오고, 긴 구멍이 흔들 몸 허브 구멍과 겹쳐요. 핀 둘레의 작은 돋을은 바깥쪽을 봐요.",
                 add=[dict(kind="print", file="083-arc.stl", solid=M["arcF"]),
                      dict(kind="print", file="083-arc.stl", solid=M["arcB"])]),
            dict(text=f"흔들 몸을 부채꼴과 함께 바퀴 위로 내려 톱니를 얹어요. {SK_B} mm 꼬치를 앞에서 받침 앞 기둥, 앞 부채꼴, 흔들 몸, 뒤 부채꼴을 차례로 꿰어 뒤판 {HOLE_B} 끝까지 밀어 넣어요. 꼬치 앞끝은 받침 앞 기둥 앞으로 8 mm 쯤 나와요.",
                 add=[dict(kind="skewer", len=SK_B, at=HOLE_B, solid=S["skB"])]),
            dict(text="손잡이를 잡고 레버를 왼쪽 오른쪽으로 흔들어요. 레버 끝이 왼쪽으로 갈 때는 앞 부채꼴이, 오른쪽으로 갈 때는 뒤 부채꼴이 바퀴를 밀어 바퀴가 한 방향으로만 돌아요.",
                 add=[]),
        ])
