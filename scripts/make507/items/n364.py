# 364 직각 축 간헐 회전 — 가로 축에 달린 작은 바퀴가 쉬지 않고 돌면, 바퀴 둘레에 반지름 방향으로 꽂힌 롤러(레고 핀 8개)가
# 세로 축 큰 바퀴(드럼) 둘레의 홈 12줄에 차례로 들어간다. 홈의 비스듬한 가운데를 지나는 동안 드럼이 한 칸(30°) 돌고,
# 곧은 위·아래 부분에 있는 동안은 롤러가 홈 양 벽 사이에 끼어 드럼이 쉰다(잠김).  설계표: docs/mm507-sheets/364.md
# 크기: 롤러 = 레고 핀(반지름 2.4) → 설계표 비 × 68.6 mm. 드럼 돌기 끝 반지름 32.7, 홈 바닥 28.6, 높이 36, 홈 12, 칸 30°.
#   작은 바퀴 반지름 21, 롤러 끝 28.8, 두 축 사이 K = 28.8·cos30° + 2.4·sin30° + 32.7 = 58.84.
#   롤러 축선이 드럼 축에서 반지름 ρ 를 지나는 높이 = z0 − (K − ρ)·tan β(β = 바퀴가 드럼을 향한 자리에서 돈 각, 아래로 +).
#   β 가 −15° ~ +15° 인 동안 드럼 각 = 30°·S(u), u = (tan β / tan 15° + 1)/2, S = 3u² − 2u³ (시작·끝 빠르기 0).
# 레고: 7×11 틀을 눕힘(짧은 변 구멍 x = 0 … 48 이 y = 0 줄, 긴 변 구멍 y = 0 … 80 이 x = 0 줄). 드럼 축 = 짧은 변 3번 (16, 0) 세움.
#   작은 바퀴 축은 x 방향, 왼쪽 긴 변 7·9번 (0, 48)·(0, 64)에 핀으로 세운 출력 받침의 구멍(높이 34)에 걸친다.
# 틀 구멍(Studio 자료 39794 로 확인): 7×11 틀은 네 변 홀수 번만 위아래로 뚫린 구멍, 짝수 번은 옆 구멍이다.
#   전에는 받침 핀이 왼변 8번(옆으로 뚫린 구멍)에 세로로 꽂혀 있어 받침 핀 구멍을 7·9번(16 mm 사이)으로 옮겼다.
# 좌표: 책상 z 0, 틀 윗면 z 8(레고 틀 두께 holes.THICK), 출력 부품 두께만 7.8(T).
# 뽑기: 드럼은 세워서(홈 천장 쪽 벽은 비스듬한 곳에서 바깥으로 눕혀 45° 안쪽), 작은 바퀴는 눕혀서(핀 구멍은 물방울 꼴).
import math
from functools import lru_cache

import manifold3d as mf

import common as CM
import holes as HOL
import parts as P
from draw import *  # noqa: F401,F403

NO = 364
NAME = "직각 축 간헐 회전"

NG = 12
PS = 360.0 / NG           # 30°
T15 = math.tan(math.radians(15.0))
RR = 2.4                  # 롤러(핀) 반지름
RW = 21.0                 # 작은 바퀴 반지름
RTIP = RW + 7.8           # 롤러 끝
NROL = 8
R_RIB = 32.7
R_CORE = R_RIB - 4.1
K = RTIP * math.cos(math.radians(30)) + RR * math.sin(math.radians(30)) + R_RIB
HB = 36.0                 # 드럼 높이(홈이 위아래로 뚫림)
HG = RR + 0.2             # 홈 반폭
D = (2 * STUD, 0.0)       # 드럼 축(틀 좌표) = 짧은 변(아랫변) 3번
FT = HOL.THICK            # 레고 틀 두께 8
FRAME = HOL.Frame("frame7x11", at=(0.0, 0.0, FT / 2))   # 눕힌 7×11 틀: 책상 z 0, 윗면 z 8
Z_DRUM = FT + STUD        # 부시 위 16
Z0 = Z_DRUM + HB / 2      # 작은 바퀴 축 높이 34
W = (D[0], D[1] + K)      # 작은 바퀴 가운데(x, y)
WT = 12.0                 # 작은 바퀴 두께
WX0 = 10.0                # 작은 바퀴 판 x 10 ~ 22
BR_T = 10.0
BR_PINS_Y = (6 * STUD, 8 * STUD)     # 받침 핀: 왼변 7·9번(위아래로 뚫린 구멍)
AX7_Z = (0.0, 7 * STUD)              # 드럼 축 7칸: 책상 ~ 위 반 부시 윗면
BUSH_Z = (FT, FT + STUD)             # 드럼 아래 부시(틀 위)
HBT_Z = (Z_DRUM + HB, Z_DRUM + HB + 4.0)   # 드럼 위 반 부시
GEAR_X = (-BR_T / 2 - 8.5, -BR_T / 2 - 0.5)   # 12이 기어 손잡이(받침 바깥)
HB1_X = (WX0 - 4.0, WX0)             # 작은 바퀴 앞뒤 반 부시
HB2_X = (WX0 + WT, WX0 + WT + 4.0)
AX5_X = (GEAR_X[0], GEAR_X[0] + 5 * STUD)   # 작은 바퀴 축 5칸
NE, NH = 1080, 181
RHO_LV = np.linspace(R_CORE, R_RIB, 9)


def S(u):
    return 3 * u * u - 2 * u ** 3


def dS(u):
    return 6 * u - 6 * u * u


LAM = 1.0                 # 아래를 보는 홈 벽을 바깥으로 눕히는 정도: 반지름이 1 mm 커질 때 그 벽의 곡선을 1 mm 위로 옮김


def _centre(rho, hs):
    """반지름 rho, 높이 hs(드럼 바닥에서)에서 홈 0 가운데 각(°)과 비탈 m = dw/dh"""
    tb = (Z0 - (Z_DRUM + hs)) / (K - rho)
    u = np.clip((tb / T15 + 1) / 2, 0.0, 1.0)
    dudh = np.where((u > 0) & (u < 1), -1.0 / (2 * T15 * (K - rho)), 0.0)
    m = rho * np.radians(-PS * dS(u) * dudh)
    return 90.0 - PS * S(u), m


# ═════════════ 드럼(홈 높이 지도) ═════════════
@lru_cache(None)
def rho_map():
    """드럼 겉면 반지름 ρ_s(η, h): 바깥에서 보아 처음 홈이 되는 반지름(돌기면 R_RIB)"""
    eta = np.linspace(0.0, 360.0, NE, endpoint=False)
    hs = np.linspace(0.0, HB, NH)
    out = np.full((NH, NE), R_RIB)
    found = np.zeros((NH, NE), bool)
    for rho in RHO_LV:
        ec_lo, m_lo = _centre(rho, hs)                                # 미는 벽(아래쪽) — 반지름 방향 그대로
        ec_up, m_up = _centre(rho, hs - LAM * (rho - R_CORE))         # 아래를 보는 벽 — 바깥일수록 위로 옮긴 곡선
        ing = np.zeros((NH, NE), bool)
        for k in range(NG):
            dl = (eta[None, :] - (ec_lo - k * PS)[:, None] + 180.0) % 360.0 - 180.0
            du = (eta[None, :] - (ec_up - k * PS)[:, None] + 180.0) % 360.0 - 180.0
            sd_lo = rho * np.radians(dl) / np.sqrt(1 + m_lo[:, None] ** 2)
            sd_up = rho * np.radians(du) / np.sqrt(1 + m_up[:, None] ** 2)
            ing |= (sd_lo <= HG) & (sd_up >= -HG)
        new = ing & ~found
        out[new] = rho
        found |= ing
    return eta, hs, out


@lru_cache(None)
def drum():
    eta, hs, rs = rho_map()
    V, F = [], []
    for i in range(NH):
        for j in range(NE):
            a = math.radians(eta[j])
            V.append((rs[i, j] * math.cos(a), rs[i, j] * math.sin(a), hs[i]))
    nb = len(V)
    V += [(0.0, 0.0, 0.0), (0.0, 0.0, HB)]
    idx = lambda i, j: i * NE + (j % NE)   # noqa: E731
    for i in range(NH - 1):
        for j in range(NE):
            a, b, c, d = idx(i, j), idx(i, j + 1), idx(i + 1, j + 1), idx(i + 1, j)
            F += [(a, b, c), (a, c, d)]
    for j in range(NE):
        F.append((nb, idx(0, j + 1), idx(0, j)))
        F.append((nb + 1, idx(NH - 1, j), idx(NH - 1, j + 1)))
    m = mf.Manifold(mf.Mesh(vert_properties=np.asarray(V, np.float32), tri_verts=np.asarray(F, np.uint32)))
    holes = unary_union([P.cross_hole()] + [Point(17 * math.cos(math.radians(60 * k)), 17 * math.sin(math.radians(60 * k))).buffer(5.0, 32) for k in range(6)])
    mark = P.round_hole(0, 22.0, 3.0)
    m = m - CM.prism(unary_union([holes, mark]), -1, HB + 1)
    return m.simplify(0.01)


def rho_s(eta, h):
    """겉면 반지름(쌍선형 보간)"""
    e, hs, rs = rho_map()
    fe = (np.asarray(eta) % 360.0) / (360.0 / NE)
    fh = np.clip(np.asarray(h) / (HB / (NH - 1)), 0, NH - 1 - 1e-9)
    j0 = np.floor(fe).astype(int) % NE
    j1 = (j0 + 1) % NE
    i0 = np.floor(fh).astype(int)
    i1 = np.minimum(i0 + 1, NH - 1)
    te, th = fe - np.floor(fe), fh - i0
    return (rs[i0, j0] * (1 - te) * (1 - th) + rs[i0, j1] * te * (1 - th) + rs[i1, j0] * (1 - te) * th + rs[i1, j1] * te * th)


# ═════════════ 롤러 · 시늉 ═════════════
def roller_pts(beta):
    """β(아래로 +)에 있는 롤러 겉면 점들(세상 좌표). 롤러 = 바퀴 겉(RW)에서 끝(RTIP)까지의 원기둥"""
    b = math.radians(beta)
    d = np.array([0.0, -math.cos(b), -math.sin(b)])
    e1 = np.array([1.0, 0.0, 0.0])
    e2 = np.cross(d, e1)
    c0 = np.array([W[0], W[1], Z0])
    pts = []
    for t in np.linspace(RW + 2.0, RTIP, 7):
        for f in np.linspace(0, 2 * math.pi, 20, endpoint=False):
            pts.append(c0 + t * d + RR * (math.cos(f) * e1 + math.sin(f) * e2))
    for rr in (0.0, 1.2):
        for f in np.linspace(0, 2 * math.pi, 10, endpoint=False):
            pts.append(c0 + RTIP * d + rr * (math.cos(f) * e1 + math.sin(f) * e2))
    return np.asarray(pts)


def pen(theta, psi):
    """작은 바퀴 θ, 드럼 ψ 일 때 롤러가 드럼 살 속으로 들어간 깊이(+면 겹침)"""
    worst = -9.0
    for j in range(NROL):
        beta = (theta + 45.0 * j + 180.0) % 360.0 - 180.0
        if abs(beta) > 36:
            continue
        p = roller_pts(beta)
        dx, dy = p[:, 0] - D[0], p[:, 1] - D[1]
        rho = np.hypot(dx, dy)
        eta = np.degrees(np.arctan2(dy, dx)) - psi
        h = p[:, 2] - Z_DRUM
        ok = (h >= 0) & (h <= HB) & (rho < R_RIB + 0.01)
        if ok.any():
            worst = max(worst, float(np.max(rho_s(eta[ok], h[ok]) - rho[ok])))
    return worst


@lru_cache(None)
def simulate(step=0.5, span=135.0):
    """작은 바퀴를 θ 만큼 돌리며 드럼이 밀려 도는 각(밀리지 않으면 그대로)"""
    psi = 0.0
    out = []
    th = -22.5
    while th <= span + 1e-9:
        if pen(th, psi) > 0:
            lo, hi = psi, psi + 0.05
            while pen(th, hi) > 0 and hi < psi + 8:
                hi += 0.05
            for _ in range(14):
                mid = (lo + hi) / 2
                if pen(th, mid) > 0:
                    lo = mid
                else:
                    hi = mid
            psi = hi
        out.append((th, psi))
        th += step
    return tuple(out)


def play(theta, psi):
    res = []
    for sg in (1, -1):
        lo, hi = 0.0, 3.0
        if pen(theta, psi + sg * hi) <= 0:
            res.append(hi)
            continue
        for _ in range(16):
            mid = (lo + hi) / 2
            if pen(theta, psi + sg * mid) > 0:
                hi = mid
            else:
                lo = mid
        res.append(lo)
    return res


# ═════════════ 작은 바퀴 · 받침 ═════════════
def _teardrop_up(cx, cz, r):
    s = r / math.sqrt(2)
    return unary_union([Point(cx, cz).buffer(r, 48), Polygon([(cx - s, cz + s), (cx, cz + r * math.sqrt(2)), (cx + s, cz + s), (cx, cz)])])


@lru_cache(None)
def small_wheel():
    """뽑는 자세: 판이 바닥(z 0 ~ WT), 축 = z. 반지름 방향 핀 구멍 8개(깊이 8.3, 물방울 꼴)"""
    disc = CM.prism(Point(0, 0).buffer(RW, 128).difference(P.cross_hole()), 0, WT)
    L = 8.3
    hole2d = _teardrop_up(0.0, WT / 2, P.PIN_D / 2)
    h = CM.cross_section(hole2d).extrude(L + 1).transform(CM.mat([[1, 0, 0], [0, 0, 1], [0, 1, 0]]))   # (x, z, 길이) → 길이 = y
    for k in range(NROL):
        disc = disc - h.translate((0, RW - L, 0)).rotate((0, 0, 45.0 * k))
    return disc


@lru_cache(None)
def bracket_plan():
    foot = box(BR_PINS_Y[0] - 5.5, FT, BR_PINS_Y[1] + 5.5, FT + 12.0)
    top = Point(W[1], Z0).buffer(7.0, 64)
    return unary_union([foot, top]).convex_hull.difference(P.round_hole(W[1], Z0))


def _teardrop_x(cy, r):
    s = r / math.sqrt(2)
    return unary_union([Point(0, cy).buffer(r, 48), Polygon([(s, cy - s), (r * math.sqrt(2), cy), (s, cy + s), (0, cy)])])


@lru_cache(None)
def bracket_use():
    m = CM.cross_section(bracket_plan()).extrude(BR_T).translate((0, 0, -BR_T / 2))
    m = m.transform(CM.mat([[0, 0, 1], [1, 0, 0], [0, 1, 0]]))
    for py in BR_PINS_Y:
        m = m - CM.cross_section(_teardrop_x(py, P.PIN_D / 2)).extrude(8.3).translate((0, 0, FT - 0.01))
    return m


# ── 조립 자리(틀 좌표: 책상 z 0, 틀 윗면 z 8) — 겹침 검사·단계 그림이 같이 씀 ──
def drum_at(psi=0.0, m=None):
    """드럼(뽑는 자세 = 조립 자세, 바닥이 아래)을 ψ 돌려 드럼 축 위 부시 위에"""
    return (drum() if m is None else m).rotate((0, 0, psi)).translate((D[0], D[1], Z_DRUM))


def wheel_rot(theta):
    """작은 바퀴 제 좌표(판 z, 핀 구멍 k 는 +y 를 45k° 돌린 쪽) → 틀 좌표 돌림(행). 롤러 j 가 β = θ + 45j 쪽 (0, −cos β, −sin β)"""
    t = math.radians(theta)
    return [[0, 0, 1], [-math.sin(t), -math.cos(t), 0], [math.cos(t), -math.sin(t), 0]]


def wheel_at(theta=0.0, m=None):
    return (small_wheel() if m is None else m).transform(CM.mat(wheel_rot(theta), (WX0, W[1], Z0)))


def roller_dir(theta, j):
    b = math.radians(theta + 45.0 * j)
    return np.array([0.0, -math.cos(b), -math.sin(b)])


def roller_center(theta, j):
    """롤러 핀 가운데(반은 바퀴 속, 반은 밖) — 바퀴 겉 RW 자리"""
    return np.array([W[0], W[1], Z0]) + RW * roller_dir(theta, j)


def bracket_at():
    return bracket_use()          # 이미 조립 자리(x −5 ~ 5, 바닥 = 틀 윗면)


def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향)"""
    return [("드럼 7칸 축", ("아랫변", 3), "z"), ("받침 핀 앞", ("왼변", 7), "z"), ("받침 핀 뒤", ("왼변", 9), "z")]


THETA_SHOW = 0.0              # 그림·겹침 검사 자세: 롤러 하나가 드럼 쪽을 똑바로 봄(홈 비스듬한 가운데)


def psi_show():
    return dict(simulate())[THETA_SHOW]


def solids_list(theta=THETA_SHOW, psi=None):
    import solids as SD
    psi = psi_show() if psi is None else psi
    x0 = W[1]
    out = [("틀", SD.frame(FRAME)),
           ("7칸 축", SD.axle((D[0], D[1], AX7_Z[0]), (D[0], D[1], AX7_Z[1]))),
           ("부시", SD.tube((D[0], D[1], BUSH_Z[0]), (D[0], D[1], BUSH_Z[1]), 3.6)),
           ("드럼", drum_at(psi)),
           ("위 반 부시", SD.tube((D[0], D[1], HBT_Z[0]), (D[0], D[1], HBT_Z[1]), 3.6)),
           ("받침", bracket_at())]
    out += [(f"받침 핀 y{y:.0f}", SD.cylinder((0, y, 0.0), (0, y, 2 * T), 2.4)) for y in BR_PINS_Y]
    out += [("5칸 축", SD.axle((AX5_X[0], x0, Z0), (AX5_X[1], x0, Z0))),
            ("12이 기어", SD.tube((GEAR_X[0], x0, Z0), (GEAR_X[1], x0, Z0), 4.75)),
            ("반 부시 1", SD.tube((HB1_X[0], x0, Z0), (HB1_X[1], x0, Z0), 3.6)),
            ("작은 바퀴", wheel_at(theta)),
            ("반 부시 2", SD.tube((HB2_X[0], x0, Z0), (HB2_X[1], x0, Z0), 3.6))]
    for j in range(NROL):
        c, d = roller_center(theta, j), roller_dir(theta, j)
        out.append((f"롤러 {j}", SD.cylinder(c - d * T, c + d * T, 2.4)))
    return out


# 축이 십자 구멍(둥근 원기둥으로 어림한 축 ↔ 십자 구멍 모서리)을 지나는 짝
ALLOWED = {("7칸 축", "드럼"), ("5칸 축", "작은 바퀴")}


def overlaps(theta=THETA_SHOW):
    import solids as SD
    sol = solids_list(theta)
    bad, worst = [], 0.0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            a, b = sol[i][0], sol[j][0]
            if (a, b) in ALLOWED or (b, a) in ALLOWED:
                continue
            v, hit = SD.overlap(sol[i][1], sol[j][1])
            worst = max(worst, v)
            if hit:
                bad.append(f"{a}↔{b} {v:.2f}")
    return bad, worst, len(sol)


PARTS = [
    dict(file="364-drum.stl", label="비스듬한 홈 큰 바퀴(드럼, 홈 12)", count=1, make=drum, probe=None),
    dict(file="364-small-wheel.stl", label="작은 바퀴(핀 구멍 8개)", count=1, make=small_wheel, probe=None),
    dict(file="364-bracket.stl", label="작은 바퀴 축 받침", count=1,
         make=lambda: bracket_use().translate((BR_T / 2, -BR_PINS_Y[0], -FT)).rotate((0, -90, 0)), probe=[]),
]

GUIDE = dict(
    principle="작은 바퀴의 롤러(핀)가 드럼 둘레의 홈에 차례로 들어가요. 홈 가운데는 비스듬해서 롤러가 내려가며 홈 벽을 옆으로 밀어 드럼을 한 칸 돌려요. "
              "홈의 위·아래 부분은 곧아서 롤러가 그 속에 있는 동안은 양 벽 사이에 끼어 드럼이 꼼짝 못 하고 쉬어요. "
              "작은 바퀴가 1/8 바퀴(45°) 도는 동안 드럼은 30° 돌고(30° 동안) 쉬어요(15° 동안).",
    lego=[("frame7x11", 1, "받침(눕힘)"), ("axle7", 1, "드럼 축"), ("bush", 1), ("half_bush", 3), ("axle5", 1, "작은 바퀴 축"),
          ("pin", 10, "롤러 8 + 받침 2"), ("gear12", 1, "손잡이")],
    steps=[
        "7×11 틀(자홍)을 눕혀요. 짧은 변(앞) 구멍을 왼쪽부터 1~7번, 왼쪽 긴 변 구멍을 앞쪽부터 1~11번이라고 해요. 홀수 번만 위아래로 뚫린 구멍이에요.",
        "7칸 축(노랑)을 짧은 변 3번(위아래로 뚫린 구멍)에 꽂아 아래 끝이 책상에 닿게 하고, 부시 → 드럼(표시 구멍이 위) → 반 부시 순으로 끼워요.",
        "작은 바퀴의 핀 구멍 8개에 검정 핀을 깃까지 꽂아 롤러를 만들어요.",
        "왼쪽 긴 변 7번·9번(위아래로 뚫린 구멍)에 검정 핀 2개를 아래에서 꽂고 받침을 끼워 세워요. 5칸 축(연회색)을 틀 밖에서 12이 기어(손잡이) → 받침 → 반 부시 → 작은 바퀴 → 반 부시 순으로 꿰어요.",
        "손잡이를 롤러가 드럼 쪽에서 아래로 내려가는 방향으로 돌리며, 드럼이 한 칸 돌고 쉬는 것을 봐요.",
    ],
    ask=["작은 바퀴를 한 바퀴 돌리면 드럼은 몇 칸(몇 도) 돌까요? 드럼이 한 바퀴 돌려면 작은 바퀴는 몇 바퀴 돌아야 할까요?",
         "드럼이 쉬는 동안 드럼을 손으로 돌려 보면 어떻게 되나요? 왜 그럴까요?"],
    note="드럼은 바닥면을 아래로 세워서 뽑아요(홈의 아래를 보는 벽은 비스듬한 곳에서 바깥으로 눕혀 45° 안쪽이에요). 작은 바퀴는 눕혀서 — 핀 구멍이 물방울 꼴이라 지지대가 필요 없어요. 받침은 넓은 면을 바닥에.",
    common=[],
    simplify=["책의 롤러는 스터드 끝에서 도는 바퀴지만, 여기서는 레고 핀(지름 4.8)을 꽂아 롤러로 써요(설계표처럼 롤러는 돌지 않아요).",
              "홈 모양은 설계표대로 곧은 위 · 비스듬한 가운데(시작·끝이 매끄러운 S 곡선) · 곧은 아래로 나눠, 곧은 부분에서 드럼이 잠겨 쉬게 했어요.",
              "드럼을 세워서 지지대 없이 뽑으려고, 비스듬한 곳에서 아래를 보는 홈 벽(롤러가 밀지 않는 쪽)을 바깥으로 갈수록 위로 비켜 눕혔어요(바깥 1 mm 에 1 mm). 롤러가 미는 벽과 잠그는 곧은 벽은 반지름 방향 그대로라 움직임은 같아요.",
              "롤러가 드럼 쪽에서 아래로 내려가는 방향으로 돌려야 해요(밀리는 벽이 아래쪽 벽). 받침과 손잡이는 책에 없는 것을 더했어요."],
)


# ═════════════ 계산 ═════════════
def wall_angles(n_h=91):
    """홈 위쪽 벽(아래를 보는 벽)의 실제 기울기(세운 벽에서 잰 각) — 벽 식 η_up(ρ, h) 의 법선으로. (최대, 깎지 않았을 때 최대)"""
    def eta_up(rho, h, cham=True):
        hh = h - (LAM * (rho - R_CORE) if cham else 0.0)
        ec, m = _centre(rho, np.array([hh]))
        return math.radians(float(ec[0])) - HG * math.sqrt(1 + float(m[0]) ** 2) / rho

    def X(rho, h, cham):
        e = eta_up(rho, h, cham)
        return np.array([rho * math.cos(e), rho * math.sin(e), h])

    out = []
    for cham in (True, False):
        worst = 0.0
        for h in np.linspace(1.0, HB - 1.0, n_h):
            for rho in np.linspace(R_CORE + 0.2, R_RIB - 0.2, 6):
                dr = (X(rho + 0.1, h, cham) - X(rho - 0.1, h, cham)) / 0.2
                dh = (X(rho, h + 0.05, cham) - X(rho, h - 0.05, cham)) / 0.1
                nrm = np.cross(dr, dh)
                nrm /= np.linalg.norm(nrm)
                e = eta_up(rho, h, cham)
                if nrm @ np.array([-math.sin(e), math.cos(e), 0.0]) < 0:   # 홈 쪽(η 가 커지는 쪽)을 보게
                    nrm = -nrm
                if nrm[2] < 0:
                    worst = max(worst, math.degrees(math.asin(-nrm[2])))
        out.append(worst)
    return out


def check():
    sim = simulate()
    psi = dict(sim)
    adv = [psi[45.0 * (k + 1)] - psi[45.0 * k] for k in range(3)]
    still = []
    for k in range(3):
        seg = [(t, p) for t, p in sim if 45.0 * k - 1e-9 <= t <= 45.0 * (k + 1) + 1e-9]
        still.append(sum(0.5 for (t, p), (t0, p0) in zip(seg[1:], seg[:-1]) if abs(p - p0) < 1e-3))
    # 쉬는 동안(롤러가 곧은 부분) 드럼 헐거움
    rest = [t for t, p in sim if 0 <= t <= 90 and abs(((t + 22.5) % 45.0) - 22.5 - 0.0) >= 15.0 + 1.0]
    plays = [sum(play(t, psi[t])) for t in rest[::6]]
    ov_ang, ov_raw = wall_angles()
    th_w = (WT / 2 - P.PIN_D / 2 * math.sqrt(2))
    wall_sw = min(th_w, (WT - P.PIN_D) / 2)
    gap_hub = (K - R_RIB) - RW
    tip_depth = RTIP - (K - R_RIB)
    gdepth = R_RIB - R_CORE
    # 롤러가 틀 윗면보다 내려가는 동안 틀 안 빈칸(x 4~44, y 4~76) 안에 있나
    low_ok, low_y = True, []
    for b in np.linspace(-180, 180, 721):
        pts = roller_pts(b)                      # 롤러 겉면 점들(β 는 아래로 +)
        lo = pts[pts[:, 2] < FT]
        if len(lo):
            low_y += [float(lo[:, 1].min()), float(lo[:, 1].max())]
            low_ok &= bool((lo[:, 1] > 4.0).all() and (lo[:, 1] < 76.0).all() and (lo[:, 0] > 4.0).all() and (lo[:, 0] < 44.0).all())
    wall_br = min(BR_T / 2 - P.PIN_D / 2, min_wall(bracket_plan()))
    hub_wall = min(17 - 5.0 - 2.75, R_CORE - 17 - 5.0)
    bad_ov, worst_ov, nsol = overlaps()
    ax5_need = (HB2_X[1] - GEAR_X[0], GEAR_X[1] <= -BR_T / 2, HB1_X[0] >= BR_T / 2)
    return [
        FRAME.check_row(inserts()),     # 세로로 꽂는 축·핀은 위아래로 뚫린 구멍에만(holes.py)
        ("레고·출력 부품끼리 겹치지 않음(입체)", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"입체 {nsol}개 짝마다 겹친 부피 최대 {worst_ov:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼, 롤러 하나는 홈 속)"),
        ("7칸 축: 틀 + 부시 + 드럼 + 반 부시", abs(AX7_Z[1] - AX7_Z[0] - 7 * STUD) < 1e-9 and abs(HBT_Z[1] - AX7_Z[1]) < 1e-9 and AX7_Z[0] >= 0,
         f"축 z {AX7_Z[0]:.0f}(책상) ~ {AX7_Z[1]:.0f} = 틀 {FT:.0f} + 부시 {STUD:.0f} + 드럼 {HB:.0f} + 반 부시 4"),
        ("5칸 축: 12이 기어 + 받침 + 반 부시 + 작은 바퀴 + 반 부시", ax5_need[0] <= 5 * STUD and ax5_need[1] and ax5_need[2],
         f"기어 바깥 ~ 반 부시 끝 {ax5_need[0]:.1f} ≤ 40 mm, 받침(x ±{BR_T / 2:.0f}) 양쪽에 기어·반 부시"),
        ("받침 핀 2칸 = 틀 8 + 받침 바닥 구멍(깊이 8.3)", 2 * STUD - FT <= 8.3, f"핀 16 mm, 받침 속 {2 * STUD - FT:.0f} mm"),
        ("손잡이(12이 기어)가 틀·책상에 안 닿음", GEAR_X[1] < -4.0 and Z0 - 7.0 > FT,
         f"기어 x {GEAR_X[0]:.1f}~{GEAR_X[1]:.1f}(틀 바깥 x −4), 기어 아래 끝 z {Z0 - 7.0:.0f}"),
        ("작은 바퀴 45°(롤러 한 개) 마다 드럼이 도는 각", all(abs(a - PS) < 0.4 for a in adv), " / ".join(f"{a:.2f}°" for a in adv) + f" (한 칸 {PS:.0f}°, 작은 바퀴 1바퀴에 드럼 {8 * PS:.0f}°)"),
        ("쉬는 구간(작은 바퀴 각으로)", all(12.0 <= s <= 18.0 for s in still), " / ".join(f"{s:.1f}°" for s in still) + " (설계표: 30° 밀고 15° 쉼)"),
        ("쉬는 동안 드럼이 잠김(양쪽으로 돌릴 수 있는 각의 합, 한 칸 30° 에 견줘)", max(plays) < 2.5, f"{min(plays):.2f} ~ {max(plays):.2f}°(롤러와 홈 벽 틈 {HG - RR:.2f} mm)"),
        ("롤러가 드럼에 들어가는 깊이 < 홈 깊이", tip_depth < gdepth - 0.5, f"{tip_depth:.2f} < {gdepth:.1f} mm (β = 0 에서), β = ±30° 에서 롤러 끝 모서리가 돌기 끝에 닿음"),
        ("작은 바퀴 판 ~ 드럼 돌기", gap_hub >= 2.0, f"{gap_hub:.1f} mm"),
        ("드럼 지지대 없이 뽑힘: 아래를 보는 홈 벽의 가장 큰 기울기(세운 벽에서)", ov_ang <= 45.0, f"{ov_ang:.1f}° (눕히지 않으면 {ov_raw:.1f}°)"),
        ("롤러가 틀·책상에 닿지 않음", Z0 - RTIP > 0.5 and low_ok,
         f"가장 낮은 롤러 끝 높이 {Z0 - RTIP:.1f} mm, 틀 윗면 아래로 내려가는 동안 y {min(low_y):.1f}~{max(low_y):.1f}(틀 안 빈칸 4~76)"),
        ("살 두께: 작은 바퀴 핀 구멍 둘레 / 받침 / 드럼 가운데", min(wall_sw, wall_br, hub_wall) >= 2.0, f"{wall_sw:.2f} / {wall_br:.2f} / {hub_wall:.2f} mm"),
        ("두 축은 직각, 같은 높이에서 엇갈림(K = 축 사이)", True, f"K = {K:.2f} mm, 드럼 가운데 높이 {Z0:.1f} = 작은 바퀴 축 높이"),
    ]


# ═════════════ 그림 ═════════════
def _unrolled(rho):
    """반지름 rho 에서 홈 자리를 펼친 그림(가로 = 둘레 길이, 세로 = 높이)"""
    eta, hs, rs = rho_map()
    dh = HB / (NH - 1)
    de = rho * math.pi / NE * 2 / 2
    groove = []
    for i in range(NH):
        inside = rs[i] < rho - 1e-6
        j = 0
        while j < NE:
            if inside[j]:
                j0 = j
                while j < NE and inside[j]:
                    j += 1
                groove.append(box(math.radians(eta[j0]) * rho - de / 2, max(0, hs[i] - dh / 2), math.radians(eta[j - 1]) * rho + de / 2, min(HB, hs[i] + dh / 2)))
            j += 1
    return unary_union(groove).buffer(0.05).buffer(-0.05)


def _side(f, theta, psi):
    """틀 밖(−x)에서 본 모습: 가로 = y, 세로 = 높이"""
    f.lego(box(-3.6, 0, 83.6, FT), "frame7x11", 0.6, 0.8)
    f.lego(box(-3.6, FT, 3.6, FT + STUD), "bush", 0.9, 0.8)
    f.printed(box(-R_RIB, Z_DRUM, R_RIB, Z_DRUM + HB), 0.55)
    f.path(box(-R_CORE, Z_DRUM, R_CORE, Z_DRUM + HB), "none", LC.PRINT_STROKE, 0.8, dash="3 2")
    f.lego(box(-2.4, 0, 2.4, 7 * STUD), "axle7", 0.9, 0.8)
    f.printed(bracket_plan(), 0.5, "hp2")
    f.printed(Point(W[1], Z0).buffer(RW, 96), 0.95)
    for j in range(NROL):
        b = math.radians(theta + 45.0 * j)
        d = (-math.cos(b), -math.sin(b))
        f.lego(LineString([(W[1] + RW * d[0], Z0 + RW * d[1]), (W[1] + RTIP * d[0], Z0 + RTIP * d[1])]).buffer(RR, cap_style=2), "pin", 0.95)
    f.axle(W[1], Z0, theta, key="axle5")
    f.arc_arrow(W[1], Z0, RTIP + 5, 150, 205)


def draw():
    out = []
    f = Fig(900, 640)
    f.text(20, 32, "364 직각 축 간헐 회전 — 드럼 1, 작은 바퀴 1, 받침 1 (롤러 = 레고 핀 8개)", "h", "start", px=True)
    f.at(60, 230, 3.3)
    circ = 2 * math.pi * R_RIB
    f.printed(box(0, 0, circ * 0.5, HB), 0.9)
    g = _unrolled(R_RIB - 0.3).intersection(box(0, 0, circ * 0.5, HB))
    f.path(g, "#ffffff", LC.PRINT_STROKE, 0.8)
    f.text(0, HB + 7, f"드럼 겉면을 펼친 그림(반 바퀴, 돌기 끝 반지름 {R_RIB}) — 흰 띠 = 홈(12줄 중 6줄)", "s", "start")
    f.text(0, -10, "롤러는 위에서 들어와 곧은 부분(잠김) → 비스듬한 가운데(드럼을 30° 밂) → 곧은 아래(잠김) → 아래로 나가요", "s", "start")
    f.at(150, 470, 2.2)
    f.printed(man_slice(drum(), HB / 2))
    f.text(0, -R_RIB - 10, "드럼(가운데 높이에서 자른 모습)", "s")
    f.at(420, 470, 2.6)
    f.printed(man_slice(small_wheel(), WT / 2))
    for k in range(NROL):
        a = math.radians(45.0 * k + 90)
        f.lego(LineString([(RW * math.cos(a), RW * math.sin(a)), (RTIP * math.cos(a), RTIP * math.sin(a))]).buffer(RR, cap_style=2), "pin", 0.9)
    f.text(0, -RTIP - 9, "작은 바퀴 + 롤러(핀) 8개", "s")
    f.at(640, 560, 2.4)
    f.printed(bracket_plan())
    f.text(W[1], T - 9, "받침(옆)", "s")
    notes(f, 600, [f"롤러 = 레고 핀(지름 4.8). 홈 폭 {2 * HG:.1f}, 홈 깊이 {R_RIB - R_CORE:.1f}. 작은 바퀴 축 ~ 드럼 축 {K:.2f} mm, 같은 높이."], x=20)
    out.append(f.save("364-parts.svg", "364 직각 축 간헐 회전 부품 그림"))

    sim = simulate()
    psi = dict(sim)
    f = Fig(900, 1000)
    f.text(20, 32, "364 조립 — 7×11 틀(눕힘) 짧은 변 3번 = 드럼 축, 왼쪽 긴 변 7·9번 = 받침(작은 바퀴 축)", "h", "start", px=True)
    f.at(150, 440, 3.3)
    fr, bot, left, right, top = frame(7, 11, 0, 0)
    f.lego(fr, "frame7x11", 0.5, 0.9, dash="4 2")
    f.printed(mv(Point(0, 0).buffer(R_RIB, 128).difference(P.cross_hole()), *D), 0.8)
    f.printed(box(-BR_T / 2, BR_PINS_Y[0] - 5.5, BR_T / 2, BR_PINS_Y[1] + 5.5), 0.9)
    f.printed(box(WX0, W[1] - RW, WX0 + WT, W[1] + RW), 0.95, "hp2")
    f.lego(box(D[0] - RR, W[1] - RTIP, D[0] + RR, W[1] - RW), "pin", 0.95)
    f.lego(box(D[0] - RR, W[1] + RW, D[0] + RR, W[1] + RTIP), "pin", 0.95)
    f.lego(box(AX5_X[0], W[1] - 2.4, AX5_X[1], W[1] + 2.4), "axle5", 0.9, 0.8)
    f.lego(box(GEAR_X[0], W[1] - 7, GEAR_X[1], W[1] + 7), "gear12", 0.9)
    f.axle(*D, 0, key="axle7")
    hole_numbers(f, bot, dy=-6.5)
    for i in (6, 8):
        hole_tag(f, *left[i], f"{i + 1}번", dx=-11, dy=-1.5)
    f.label(D[0] + R_RIB * 0.7, R_RIB * 0.7, 54, 40, "드럼(홈 12)", "start", cls="s")
    f.label(WX0 + WT, W[1] + 10, 54, 74, "작은 바퀴 + 롤러 8", "start", cls="s")
    f.label(-12, W[1] + 6, -14, 92, "12이 기어 손잡이", "middle", cls="s")
    f.text(f.xy(24, 0)[0], f.xy(0, -42)[1], "위에서 본 모습", "t", px=True)
    th = 5.0
    f.at(520, 420, 3.2)
    _side(f, th, psi.get(th, 0.0))
    f.label(R_RIB - 1, Z_DRUM + HB - 4, 26, Z_DRUM + HB + 16, "드럼", "start", cls="s")
    f.label(W[1] - RTIP * math.cos(math.radians(th)) + 2, Z0 - RTIP * math.sin(math.radians(th)), 20, 8, "드럼 홈 속 롤러", "start", cls="s")
    f.text(f.xy(40, 0)[0], f.xy(0, -12)[1], "틀 밖(왼쪽)에서 본 모습 — 롤러가 드럼 쪽에서 아래로", "s", px=True)
    y = notes(f, 630, [
        "1) 7×11 틀을 눕혀요.  2) 짧은 변 3번에 7칸 축 → 부시 → 드럼 → 반 부시.",
        "3) 작은 바퀴 핀 구멍 8개에 검정 핀(롤러).  4) 받침을 왼쪽 긴 변 7·9번에 핀 2개로 세워요.",
        "5) 5칸 축: 틀 밖 12이 기어 손잡이 → 받침 → 반 부시 → 작은 바퀴 → 반 부시. 롤러가 드럼 쪽에서 아래로 가게 돌려요.",
        "작은 바퀴 45°(롤러 하나) 동안 드럼은 30° 돌고 쉬어요 — 작은 바퀴 1바퀴에 드럼 240°(2/3 바퀴).",
    ])
    f.table(20, y + 8, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "드럼", "1개", Point(0, 0).buffer(R_RIB, 64)), ("print", "작은 바퀴", "1개", man_slice(small_wheel(), WT / 2)),
             ("print", "받침", "1개", bracket_plan())])
    out.append(f.save("364-assembly.svg", "364 직각 축 간헐 회전 조립 그림"))
    return out


import lego_colors as LC  # noqa: E402
