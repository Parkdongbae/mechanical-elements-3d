# 079 왕복 막대로 돌리는 래칫(구멍판 방식) — 막대가 직선으로 오가면 흔들리는 팔 둘이 번갈아 면 톱니 바퀴를 한 방향으로 돌려요.
# 3D 모델 src/mm507/models/m079.ts(kit/k077.ts 의 K79), 설계표 docs/mm507-sheets/079.md. 좌표 mm: x 오른쪽, y 위, z 앞(뒤판 앞면 z = 0, 뒤판 z −6~0).
# 원리(모델과 같음): 막대 → 이음 막대 둘 → 흔들리는 팔 둘(바퀴 축에 헐겁게) → 팔의 폴(갈고리) → 앞면에 톱니가 있는 바퀴(36개).
#   위 팔은 막대가 오른쪽으로 갈 때, 아래 팔은 왼쪽으로 갈 때 바퀴를 시계 방향으로 밀어요. 한 번 밀 때 2칸, 한 번 왕복에 4칸(40°).
# 치수는 모델 그대로(바퀴 반지름 40, 팔 47, 이음 막대 60, 톱니 높이 1.75). 모델과 다른 곳은 GUIDE.simplify 에 적었어요:
#   폴은 경첩 판 대신 팔과 한 몸인 휨 팔 + 갈고리, 막대 안내는 막대의 긴 홈 둘을 꼬치 둘에 꿴 것, 팔 끝·막대 핀은 부품과 한 몸 핀(Ø6),
#   이음 막대는 둘 다 팔 뒤(뒤판과 팔 사이에 끼여 고리가 필요 없음), 바퀴는 뒷면 전체가 뒤판에 닿아(눌려도 기울지 않게) 돌아요.
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 79
NAME = "왕복 막대로 돌리는 래칫"
MODEL = "m079"
DEG = math.pi / 180

# ── 바퀴·톱니(모델 K79 × 50) ──
NT = 36
PA = 360.0 / NT                       # 10°
R_OUT, R_IN = 40.0, 33.5              # 모델 0.8·0.67
R_M = (R_OUT + R_IN) / 2              # 36.75
H_T = 1.75                            # 톱니 높이(모델 0.035 × 50)
Z_W1 = 3.0                            # 테 앞면(톱니 밑) — 바퀴 뒷면은 z 0 에서 뒤판에 닿아요
Z_HUB1 = 5.4                          # 바퀴 허브 앞면 = 위 팔 뒷면
HUB_W = 8.0                           # 바퀴 허브 반지름
# ── 팔·이음 막대(모델 ARM 0.94, LINK 1.2) ──
ARM, LINK = 47.0, 60.0
LOST = 0.25                           # 헛걸음(칸): 모델 0.15 보다 넉넉히(꼬치 놀음)
G_MIN, G_MAX = 45.0 - (2 + LOST) * PA / 2, 45.0 + (2 + LOST) * PA / 2     # 33.75°, 56.25°(합 90° = 9칸)
T_A = 2.5                             # 팔 판 두께
Z_AU, Z_AL = Z_HUB1, Z_HUB1 + T_A     # 위 팔 5.4~7.9, 아래 팔 7.9~10.4
Z_RING = Z_AL + T_A                   # 앞 고리 10.4~12.4
HUB_A = 7.5                           # 팔 허브 반지름(허브 면이 넓어야 팔이 덜 기울어요)
BAR_W = 8.0
BOSS_R = 5.5
PIN_D = 6.0                           # 한 몸 핀 지름
PIN_HOLE = PIN_D + 0.4                # 핀을 도는 구멍(틈 한쪽 0.2)
PIN_TIP = 0.6                         # 핀 끝 z(뒤판 앞 0.6)
Z_L1 = (0.3, 2.8)                     # 위 이음 막대(뒤판 바로 앞)
Z_L2 = (3.1, 5.6)                     # 아래 이음 막대
Z_RO, Z_RF = 5.9, 9.0                 # 막대: 핀 쪽 판 5.9~9, 두꺼운 몸 0~9(뒤판 위를 미끄러져요)
Z_EB = {True: Z_L1[1] + 0.3, False: Z_L2[1] + 0.3}   # 팔 끝 돋을 뒷면(위 3.1, 아래 5.9)
# ── 폴(휨 팔 + 갈고리) ──
LEAF_T = 1.0                          # 휨 팔 두께(0.2 mm 5겹)
LEAF_B0, LEAF_B1 = 12.0, 4.0          # 휨 팔 폭(뿌리 → 끝)
Q0_R, Q0_A = 4.5, 135.0               # 휨 팔 뿌리 자리(허브 안, 팔에서 반시계 135°)
D_H, W_H = 50.0, 5.0                  # 갈고리: 미는 모서리 각(팔에서 반시계 50°)과 각 폭
H_R0, H_R1 = 35.0, 39.5               # 갈고리 반지름 범위
R_HK = (H_R0 + H_R1) / 2              # 힘을 받는 반지름 37.25
D0 = 1.2                              # 휨 팔 처음 눌림(출력 모양의 갈고리가 이만큼 더 뒤로 나와 있어요)
CLZ = 0.05                            # 그림·겹침 검사에서 갈고리와 톱니 사이 틈
E_PLA = 3500.0
SIG_OK = 15.0
MU = 0.35                             # 마찰 계수(PLA·대나무 보통 0.3~0.4)
MU_BAD = 0.5                          # 나쁜 경우
SLACK = 0.15                          # 앞 고리를 꼭 밀어도 남는 쌓기 틈(mm)
# ── 자리 ──
WH = "D7"
WX, WY = K.hole(WH)                   # (−70, 80)
GUIDE_H = ("O7", "S7")                # 막대 홈을 꿰는 꼬치(왼쪽 것이 막대 끝을 정함)
GX = [K.hole(h)[0] for h in GUIDE_H]  # 40, 80
ROD_W = 12.0
X_T = BOSS_R + 0.5                    # 막대 두꺼운 몸이 시작하는 곳(핀에서)
Z_ZR = Z_RF + 0.3                     # 안내 꼬치 고리 9.3~11.3
SK_MAIN = (20, -K.BOARD_T, 14.0)      # D7: 길이, 뒤끝 z, 앞끝 z
SK_GUIDE = (20, -K.BOARD_T - 2.0, 12.0)   # O7·S7: 뒤로 2 mm 나오게 꽂아 앞끝을 낮춤
HANDLE_LEN = 25
Z_HOLE = 1.0                          # 손잡이 구멍 바닥


def xb(g):
    g = g * DEG
    return ARM * math.cos(g) + math.sqrt(LINK ** 2 - (ARM * math.sin(g)) ** 2)


def gam(x):
    return math.degrees(math.acos((ARM ** 2 + x * x - LINK ** 2) / (2 * ARM * x)))


def dxdg(g):
    """막대 핀이 팔 각 1 rad 에 움직이는 거리(mm)"""
    g = g * DEG
    s = math.sqrt(LINK ** 2 - (ARM * math.sin(g)) ** 2)
    return ARM * math.sin(g) + ARM ** 2 * math.sin(g) * math.cos(g) / s


P_MIN, P_MAX = WX + xb(G_MAX), WX + xb(G_MIN)          # 막대 핀 x 범위
SLOT1 = (GX[0] - P_MAX + (K.TURN_D - K.SKEWER_D) / 2, GX[0] - P_MIN - (K.TURN_D - K.SKEWER_D) / 2)   # 끝이 꼬치에 닿아 행정을 정함
SLOT2 = (GX[1] - P_MAX - 0.8, GX[1] - P_MIN + 0.8)
X_HD = (SLOT1[1] + SLOT2[0]) / 2                        # 손잡이 구멍(두 홈 사이)
X_END = SLOT2[1] + K.TURN_D / 2 + 3.0


# ═════════════════ 도우미 ═════════════════
def pol(r, deg, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(deg * DEG), c[1] + r * math.sin(deg * DEG))


def circ(r, c=(0.0, 0.0), n=64):
    return Point(*c).buffer(r, n)


def sector(r0, r1, d0, d1, n=24):
    ds = np.linspace(d0, d1, n)
    return Polygon([pol(r1, d) for d in ds] + [pol(r0, d) for d in ds[::-1]])


def _cyl(r, z0, z1, x=0.0, y=0.0, n=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return _cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


def _ring(x, y, z0, t=2.0):
    return _cyl(K.RING_OD / 2, z0, z0 + t, x, y, 48) - _cyl(K.RING_D / 2, z0 - 1, z0 + t + 1, x, y, 48)


def vol(m):
    return float(m.volume())


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _place(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def _bb_hit(a, b):
    p, q = a.bounding_box(), b.bounding_box()
    return all(p[k] < q[k + 3] and q[k] < p[k + 3] for k in range(3))


# ═════════════════ 바퀴(면 톱니) ═════════════════
def ratchet_ring(zb=0.0, zt0=Z_W1, h=H_T, ns=6, r0=R_IN, r1=R_OUT):
    """테 + 면 톱니(곧은 면이 k·10°, 그 반시계 쪽이 골, 반시계로 올라 다음 곧은 면에서 h). 한 덩어리 입체"""
    M = NT * ns
    th = [m_ * PA / ns for m_ in range(M + 1)]
    V = []

    def vid(x, y, z):
        V.append((x, y, z))
        return len(V) - 1
    Bi = [vid(*pol(r0, th[m_]), zb) for m_ in range(M)]
    Bo = [vid(*pol(r1, th[m_]), zb) for m_ in range(M)]
    T0i, T0o, T1i, T1o = {}, {}, {}, {}
    for m_ in range(M):
        j = m_ % ns
        z0 = zt0 + h * j / ns
        z1 = zt0 + h * (j + 1) / ns
        if j == 0:
            T0i[m_] = vid(*pol(r0, th[m_]), z0)
            T0o[m_] = vid(*pol(r1, th[m_]), z0)
        else:
            T0i[m_], T0o[m_] = T1i[m_ - 1], T1o[m_ - 1]
        T1i[m_] = vid(*pol(r0, th[m_ + 1]), z1)
        T1o[m_] = vid(*pol(r1, th[m_ + 1]), z1)
    F = []

    def fan(poly):
        for k in range(1, len(poly) - 1):
            F.append((poly[0], poly[k], poly[k + 1]))
    for m_ in range(M):
        n_ = (m_ + 1) % M
        end = (m_ % ns) == ns - 1
        nxt0i = T0i[n_] if end else T1i[m_]
        nxt0o = T0o[n_] if end else T1o[m_]
        fan([T0i[m_], T0o[m_], T1o[m_], T1i[m_]])
        fan([Bi[m_], Bi[n_], Bo[n_], Bo[m_]])
        wo = [Bo[m_], Bo[n_]] + ([nxt0o] if end else []) + [T1o[m_], T0o[m_]]
        wi = [Bi[m_], Bi[n_]] + ([nxt0i] if end else []) + [T1i[m_], T0i[m_]]
        fan(wo)
        fan(wi[::-1])
        if end:
            fan([nxt0i, T1i[m_], T1o[m_], nxt0o])
    Va = np.array(V, dtype=np.float32)
    Fa = np.array(F, dtype=np.uint32)
    return mf.Manifold(mf.Mesh(vert_properties=Va, tri_verts=Fa))


@lru_cache(None)
def _ring_m():
    return ratchet_ring()


def wheel_plan():
    wins = [sector(13.0, 29.5, 60 * k + 6, 60 * k + 54) for k in range(6)]
    return circ(34.0, n=128).difference(unary_union(wins)).buffer(0)


@lru_cache(None)
def wheel_local():
    """바퀴(축이 원점, 조립 z): 테 + 톱니 + 바퀴살 판 + 허브. 뒷면 전체가 z 0(뒤판에 닿음)"""
    m = _ring_m() + K.prism(wheel_plan(), 0.0, Z_W1) + _cyl(HUB_W, 0.0, Z_HUB1, n=64)
    return m - K.prism(K.turn_hole(), -1.0, Z_HUB1 + 1)


def wheel_solid(w):
    """w = 시계 방향으로 돈 각(도)"""
    return wheel_local().rotate((0, 0, -w)).translate((WX, WY, 0.0))


def wheel_print():
    return _place(wheel_local())


# ═════════════════ 팔(휨 팔 + 갈고리 + 뒤로 난 한 몸 핀) ═════════════════
def arm_plan():
    """팔 본체(바퀴 축이 원점, 팔은 +x): 허브 + 막대 + 끝 덩어리"""
    g = unary_union([circ(HUB_A), K.stadium((0.0, 0.0), (ARM, 0.0), BAR_W), circ(BOSS_R, (ARM, 0.0))])
    return g.difference(K.turn_hole()).buffer(0)


def _q0():
    return np.array(pol(Q0_R, Q0_A))


def _q1():
    return np.array(pol(R_HK, D_H + W_H / 2))


def leaf_axis():
    """휨 팔 축: 뿌리 점, 단위 방향, 전체 길이, 허브 밖으로 나오는 곳(뿌리에서 거리)"""
    q0, q1 = _q0(), _q1()
    L = float(np.linalg.norm(q1 - q0))
    u = (q1 - q0) / L
    b = float(q0 @ u)
    s_out = -b + math.sqrt(b * b - (float(q0 @ q0) - HUB_A ** 2))
    return q0, u, L, s_out


def hook_sector():
    return sector(H_R0, H_R1, D_H, D_H + W_H, 16)


@lru_cache(None)
def leaf_plan():
    """휨 팔(곧은 판, 폭 12 → 4) + 끝에서 갈고리를 덮는 받침"""
    q0, u, L, _ = leaf_axis()
    n = np.array([-u[1], u[0]])
    q1 = q0 + u * L
    body = Polygon([q0 + n * LEAF_B0 / 2, q1 + n * LEAF_B1 / 2, q1 - n * LEAF_B1 / 2, q0 - n * LEAF_B0 / 2])
    pad = unary_union([LineString([q1 - n * LEAF_B1 / 2, q1 + n * LEAF_B1 / 2]).buffer(0.01), hook_sector()]).convex_hull
    return unary_union([body, pad]).buffer(0)


def leaf_free_plan():
    return leaf_plan().difference(circ(HUB_A, n=128))


def leaf_len():
    """허브 가장자리에서 갈고리(힘 받는 곳)까지 휨 팔 길이"""
    _, _, L, s_out = leaf_axis()
    return L - s_out


def leaf_b(xi):
    """뿌리(허브 가장자리)에서 xi 떨어진 곳의 휨 팔 폭"""
    _, _, L, s_out = leaf_axis()
    s = s_out + xi
    return LEAF_B0 + (LEAF_B1 - LEAF_B0) * s / L


@lru_cache(None)
def _leaf_beam():
    """끝에 힘 1 N 을 줄 때의 휨(곡률 적분): 거리 배열, 처짐, 기울기"""
    Lf = leaf_len()
    s = np.linspace(0.0, Lf, 801)
    I = leaf_b(s) * LEAF_T ** 3 / 12
    kap = (Lf - s) / (E_PLA * I)
    th = np.concatenate([[0.0], np.cumsum((kap[1:] + kap[:-1]) / 2 * np.diff(s))])
    w = np.concatenate([[0.0], np.cumsum((th[1:] + th[:-1]) / 2 * np.diff(s))])
    return s, w, th


def leaf_numbers(delta):
    """휨 팔 끝(갈고리 자리)을 delta 만큼 들 때 힘 F(N)·가장 큰 응력(N/mm²)·끝 기울기(rad)"""
    s, w, th = _leaf_beam()
    F = delta / w[-1]
    sig = float(np.max(6 * F * (s[-1] - s) / (leaf_b(s) * LEAF_T ** 2)))
    return F, sig, F * th[-1]


def _tilt(m, delta, zl, inverse=False):
    """갈고리를 휨 팔 끝 기울기만큼(휨 팔 끝 쪽이 더 높게) 기울이고 delta 만큼 앞으로 들어요. inverse 면 거꾸로"""
    _, u, _, _ = leaf_axis()
    a = math.degrees(math.atan2(u[1], u[0]))
    phi = math.degrees(leaf_numbers(max(delta, 1e-6))[2])
    q1 = _q1()

    def rot(x, ang):
        return x.translate((-q1[0], -q1[1], -zl)).rotate((0, 0, -a)).rotate((0.0, ang, 0.0)).rotate((0, 0, a)).translate((q1[0], q1[1], zl))
    if inverse:
        return rot(m.translate((0.0, 0.0, -delta)), phi)
    return rot(m, -phi).translate((0.0, 0.0, delta))


@lru_cache(None)
def hook_free(zl):
    """갈고리(팔 틀, 출력 모양). zl = 휨 팔 뒷면 z. 밑면은 톱니 비탈과 같은 기울기.
    휨 팔이 D0 만큼 눌려(기울어) 골에 앉은 자세에서 톱니 바퀴(곧은 면이 미는 모서리 바로 앞 0.05°, CLZ 띄움)로 깎은 뒤 펴진 모양으로 되돌려요.
    그래서 출력 모양은 갈고리가 D0 만큼 더 뒤로 나와 있어요"""
    pri = K.prism(hook_sector().buffer(0), 0.5, zl + 0.3)
    ring = _ring_m().rotate((0, 0, D_H - 0.05)).translate((0.0, 0.0, CLZ))
    return _tilt(_tilt(pri, D0, zl) - ring, D0, zl, inverse=True)


def _end_boss(up):
    """팔 끝 돋을(뒤로 이음 막대 앞까지) + 한 몸 핀(이음 막대를 꿰어 뒤판 앞 0.6 까지)"""
    zb = Z_AU if up else Z_AL
    m = K.prism(circ(BOSS_R - 0.5, (ARM, 0.0)), Z_EB[up], zb + 0.1)      # 옆면이 팔 끝과 겹치지 않게 0.5 가늘게
    return m + _cyl(PIN_D / 2, PIN_TIP, Z_EB[up] + 0.1, ARM, 0.0, 48)


def _hole_cut(m):
    return m - K.prism(K.turn_hole(), -1.0, 20.0)


@lru_cache(None)
def arm_body(up):
    """팔에서 휨 팔(허브 밖)과 갈고리를 뺀 몸(허브 안의 휨 팔 뿌리는 허브와 같은 두께라 이미 들어 있음)"""
    zb = Z_AU if up else Z_AL
    return _hole_cut(K.prism(arm_plan(), zb, zb + T_A) + _end_boss(up))


@lru_cache(None)
def arm_local(up):
    """팔 한 개(축이 원점, 휨 팔이 펴진 출력 모양)"""
    zb = Z_AU if up else Z_AL
    z1 = zb + T_A
    leaf = K.prism(leaf_plan(), z1 - LEAF_T, z1)
    return _hole_cut(arm_body(up) + leaf + hook_free(z1 - LEAF_T))


def arm_print(up):
    return _place(arm_local(up).rotate((180.0, 0.0, 0.0)))


@lru_cache(None)
def _leaf_bands(up):
    """휨 팔을 축에 수직인 띠로 잘라(허브 밖만), 띠마다 끝 처짐에 대한 비"""
    zb = Z_AU if up else Z_AL
    z1 = zb + T_A
    q0, u, L, s_out = leaf_axis()
    n = np.array([-u[1], u[0]])
    s, w, _ = _leaf_beam()
    fp = leaf_free_plan()
    out = []
    edges = np.linspace(0.0, leaf_len() + 6.0, 15)
    for i in range(len(edges) - 1):
        a, b = s_out + edges[i], s_out + edges[i + 1]
        strip = Polygon([q0 + u * a + n * 30, q0 + u * b + n * 30, q0 + u * b - n * 30, q0 + u * a - n * 30])
        band = fp.intersection(strip)
        if band.is_empty or band.area < 1e-6:
            continue
        xi = min((edges[i] + edges[i + 1]) / 2, s[-1])
        out.append((K.prism(band, z1 - LEAF_T, z1), float(np.interp(xi, s, w) / w[-1])))
    return out


def arm_state(up, ang, delta):
    """팔 한 개를 각 ang(도, 바퀴 중심 둘레)에 놓은 모양. delta = 갈고리가 출력 모양보다 앞으로 들린 양"""
    zb = Z_AU if up else Z_AL
    z1 = zb + T_A
    m = arm_body(up)
    for band, f in _leaf_bands(up):
        m = m + band.translate((0.0, 0.0, delta * f))
    m = m + _tilt(hook_free(z1 - LEAF_T), delta, z1 - LEAF_T)
    return m.rotate((0, 0, ang)).translate((WX, WY, 0.0))


@lru_cache(None)
def _lift_table(up):
    """비탈 위 높이 lam 마다, 갈고리가 비탈에 닿는(겹치지 않는 가장 낮은) 휨 팔 끝 들림을 입체로 재어 둔 표.
    휨 팔이 더 휘면 끝이 더 기울어 갈고리 안쪽 모서리가 먼저 닿으므로 lam 보다 조금 더 들려요"""
    ang = 45.0 if up else -45.0
    lams = np.linspace(0.0, H_T * 0.98, 8)
    need = [D0 - CLZ]                 # 골(lam 0)에서는 D0 자세로 깎은 모양이라 CLZ 만 띄워 꼭 맞아요(곧은 면 바로 옆이라 이분법을 쓰지 않음)
    for lam in lams[1:]:
        w = (lam / H_T * PA - ang - D_H) % PA
        wh = wheel_local().rotate((0, 0, -(w + 0.05))).translate((WX, WY, 0.0))
        lo, hi = D0 + lam - 0.6, D0 + lam + 1.0
        for _ in range(16):
            mid = (lo + hi) / 2
            if vol(arm_state(up, ang, mid) ^ wh) > 0.003:
                lo = mid
            else:
                hi = mid
        need.append(hi)
    return lams, np.array(need)


def lift_of(lam, up):
    """골에서 lam 만큼 올라온 비탈 위에 갈고리가 얹힐 때 휨 팔 끝이 펴진 모양보다 든 양(CLZ 만큼 띄움)"""
    lams, need = _lift_table(up)
    return float(np.interp(lam, lams, need)) + CLZ


# ═════════════════ 이음 막대·막대 ═════════════════
@lru_cache(None)
def link_plan():
    g = unary_union([K.stadium((0.0, 0.0), (LINK, 0.0), BAR_W), circ(BOSS_R), circ(BOSS_R, (LINK, 0.0))])
    return g.difference(circ(PIN_HOLE / 2)).difference(circ(PIN_HOLE / 2, (LINK, 0.0))).buffer(0)


def link_local():
    return K.prism(link_plan(), 0.0, Z_L1[1] - Z_L1[0])


def link_print():
    return _place(link_local())


def arm_end(up, g):
    return pol(ARM, g if up else -g, (WX, WY))


def link_solid(up, g, px):
    ex, ey = arm_end(up, g)
    a = math.degrees(math.atan2(WY - ey, px - ex))
    return link_local().rotate((0, 0, a)).translate((ex, ey, (Z_L1 if up else Z_L2)[0]))


def slot_plan(sl):
    return K.stadium((sl[0], 0.0), (sl[1], 0.0), K.TURN_D)


@lru_cache(None)
def rod_plan():
    """막대(핀이 원점): 핀 쪽 판 + 두꺼운 몸, 홈 둘, 손잡이 구멍"""
    g = unary_union([circ(BOSS_R), box(0.0, -ROD_W / 2, X_END, ROD_W / 2)])
    return g.difference(slot_plan(SLOT1)).difference(slot_plan(SLOT2)).difference(K.fit_hole(X_HD, 0.0)).buffer(0)


@lru_cache(None)
def rod_local():
    """막대(핀이 원점, 조립 z). 두꺼운 몸(뒤판에 닿아 미끄러짐) + 핀 쪽 얇은 판(이음 막대 앞) + 뒤로 난 한 몸 핀"""
    thin = K.prism(unary_union([circ(BOSS_R), box(0.0, -ROD_W / 2, X_T + 0.5, ROD_W / 2)]), Z_RO, Z_RF)
    thick = K.prism(box(X_T, -ROD_W / 2, X_END, ROD_W / 2), 0.0, Z_RF)
    m = thin + thick + _cyl(PIN_D / 2, PIN_TIP, Z_RO + 0.1, 0.0, 0.0, 48)
    m = m - K.prism(slot_plan(SLOT1), -1.0, Z_RF + 1) - K.prism(slot_plan(SLOT2), -1.0, Z_RF + 1)
    return m - K.prism(K.fit_hole(X_HD, 0.0), Z_HOLE, Z_RF + 1)


def rod_solid(px):
    return rod_local().translate((px, WY, 0.0))


def rod_print():
    return _place(rod_local().rotate((180.0, 0.0, 0.0)))


# ═════════════════ 움직임 흉내(톱니 한 칸 = 10°) ═════════════════
def hook_ang(g, up):
    """갈고리 미는 모서리의 각: 위 팔 γ + D_H, 아래 팔 −γ + D_H"""
    return (g if up else -g) + D_H


def simulate(cycles=4, mode="drag", n=240, dg=0.0, dpos=0.0):
    """막대를 왼쪽 끝(γ 큼)에서 오른쪽 끝(γ 작음)으로, 다시 왼쪽 끝으로 cycles 번 오가게 해 기록을 만든다.
    mode 'drag': 바퀴가 마찰 없이 헐거워 물러나는 폴에 끌려 뒤로 갈 수 있음(가장 나쁜 경우), 'hold': 바퀴가 제자리를 지킴.
    dg: 팔 각 어긋남(꼬치 놀음), dpos: 막대 끝 위치 어긋남(mm)"""
    xa, xb_ = xb(G_MAX) + dpos, xb(G_MIN) - dpos
    seq = []
    for _ in range(cycles):
        seq += [xa + (xb_ - xa) * i / n for i in range(n)] + [xb_ - (xb_ - xa) * i / n for i in range(n)]
    seq.append(xa)
    g0 = gam(xa)
    w = (-hook_ang(g0, False)) % PA                  # 아래 폴이 곧은 면에 닿은 자리에서 시작
    prev = [hook_ang(g0 + dg, True), hook_ang(g0 + dg, False)]
    rec = []

    def off(th, w_):
        o = (th + w_) % PA
        return 0.0 if o > PA - 1e-6 else o
    for k, x in enumerate(seq):
        g = gam(x) + dg
        cur = [hook_ang(g, True), hook_ang(g, False)]
        for i in (0, 1):
            oa = off(prev[i], w) + (cur[i] - prev[i])
            if oa < 0:
                w += -oa
        if mode == "drag":
            w -= min(off(cur[0], w), off(cur[1], w))
        prev = cur
        o = [off(cur[0], w), off(cur[1], w)]
        rec.append(dict(k=k, x=x, g=gam(x), w=w, off=o, lam=[H_T * o[0] / PA, H_T * o[1] / PA]))
    return rec, n


def stroke_advances(rec, n, cycles):
    """행정마다 바퀴가 돈 각(도)"""
    return [rec[(s + 1) * n - 1]["w"] - (rec[s * n - 1]["w"] if s else rec[0]["w"]) for s in range(2 * cycles)]


# ═════════════════ 자리(입체) ═════════════════
def state_solids(r, dg=0.0):
    """한 자세의 모든 움직이는 부품(이름, 입체). r = simulate() 기록 한 줄"""
    g = r["g"] + dg
    px = WX + r["x"]
    return [("바퀴", wheel_solid(r["w"] + 0.05)),
            ("위 팔", arm_state(True, g, lift_of(r["lam"][0], True))), ("아래 팔", arm_state(False, -g, lift_of(r["lam"][1], False))),
            ("위 이음 막대", link_solid(True, g, px)), ("아래 이음 막대", link_solid(False, g, px)),
            ("막대", rod_solid(px)),
            ("손잡이 꼬치", _sk(px + X_HD, WY, Z_HOLE, Z_HOLE + HANDLE_LEN))]


@lru_cache(None)
def statics():
    s = [("바퀴 꼬치", _sk(WX, WY, SK_MAIN[1], SK_MAIN[2])), ("바퀴 꼬치 앞 고리", _ring(WX, WY, Z_RING, 2.0))]
    for h in GUIDE_H:
        x, y = K.hole(h)
        s.append((f"안내 꼬치 {h}", _sk(x, y, SK_GUIDE[1], SK_GUIDE[2])))
        s.append((f"{h} 고리", _ring(x, y, Z_ZR, 2.0)))
    holes = None
    for h in (WH,) + GUIDE_H:
        c = _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
        holes = c if holes is None else holes + c
    s.append(("뒤판", mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T)) - holes))
    s.append(("바닥판", mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 60.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))))
    return s


def overlaps(recs, **kw):
    st = statics()
    bad, worst, n = [], 0.0, 0
    for r in recs:
        mv = state_solids(r, **kw)
        for i in range(len(mv)):
            for j in range(i + 1, len(mv)):
                v = vol(mv[i][1] ^ mv[j][1]) if _bb_hit(mv[i][1], mv[j][1]) else 0.0
                n += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{mv[i][0]}·{mv[j][0]} {v:.2f}")
            for sn, sm in st:
                v = vol(mv[i][1] ^ sm) if _bb_hit(mv[i][1], sm) else 0.0
                n += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{mv[i][0]}·{sn} {v:.2f}")
    return bad, worst, n


# ═════════════════ 힘 ═════════════════
ALPHA = math.degrees(math.atan(H_T / (R_M * PA * DEG)))        # 톱니 비탈 각


def climb(mu):
    """갈고리를 비탈 위로 밀 때 옆으로 드는 힘 / 누르는 힘"""
    a = ALPHA * DEG
    return (math.sin(a) + mu * math.cos(a)) / (math.cos(a) - mu * math.sin(a))


def tilt_lift(s):
    """쌓기 틈 s 가 있을 때 갈고리에 밀려 팔이 앞으로 밀리고 기울어 갈고리가 뜨는 양(mm): 위 팔·아래 팔"""
    up = s * (1 + (R_HK - HUB_A) / (HUB_A + min(HUB_A, HUB_W)))
    lo = s * (1 + (R_HK - K.RING_OD / 2) / (K.RING_OD / 2 + HUB_A))
    return up, lo


def jam(mu, e):
    """막대가 기울어 끼는지: 손이 미는 곳이 뒤판 앞 e. 밀 때(오른쪽) 왼쪽 꼬치 고리 ~ 막대 오른쪽 끝(뒤판에 눌림),
    당길 때 오른쪽 꼬치 고리 ~ 두꺼운 몸 왼쪽 끝. 두 지렛대 중 짧은 쪽으로"""
    span = min(P_MIN + X_END - GX[0], GX[1] - (P_MAX + X_T))
    return 2 * mu * e / (span + mu * Z_RF), span


def hand_force(mu):
    """손으로 미는 힘(N): 물러나는 갈고리가 비탈을 타는 힘(바퀴와 팔이 반대로 돌아 2배) + 바퀴가 뒤판에 눌려 미끄러지는 힘 +
    팔 허브끼리 눌려 미끄러지는 힘, 이음 막대 지렛대(가장 나쁜 각), 막대가 기우는 마찰로 키움"""
    Fmax = leaf_numbers(D0 + H_T)[0]
    Frest = leaf_numbers(D0)[0]
    tq_climb = Fmax * climb(mu) * R_M
    tq_wheel = mu * (Fmax + Frest) * R_M
    tq_hub = 2 * mu * Fmax * (R_HK / HUB_A) * (2 / 3 * HUB_A)
    lever = min(dxdg(g) for g in np.linspace(G_MIN, G_MAX, 31))
    f_mech = (2 * tq_climb + tq_wheel + tq_hub) / lever
    ratio, span = jam(mu, Z_HOLE + HANDLE_LEN)
    return f_mech / (1 - ratio) if ratio < 1 else float("inf"), dict(f_mech=f_mech, ratio=ratio, span=span, lever=lever,
                                                                       tq=(tq_climb, tq_wheel, tq_hub), Fmax=Fmax, Frest=Frest)


# ═════════════════ 부품 표 ═════════════════
PARTS = [
    dict(file="079-wheel.stl", label="톱니 바퀴(앞면에 톱니 36개, 한 몸)", count=1, make=wheel_print,
         pose="평평한 뒷면을 바닥에 놓고 톱니가 위로 오게 뽑아요(서포트 없음)"),
    dict(file="079-arm-up.stl", label="위 팔(휨 팔 + 갈고리 + 뒤로 난 핀, 한 몸)", count=1, make=lambda: arm_print(True),
         pose="평평한 앞면을 바닥에 놓고 갈고리와 핀이 위로 서게 뽑아요(서포트 없음)"),
    dict(file="079-arm-down.stl", label="아래 팔(갈고리와 핀이 더 길어요, 한 몸)", count=1, make=lambda: arm_print(False),
         pose="평평한 앞면을 바닥에 놓고 갈고리와 핀이 위로 서게 뽑아요(서포트 없음)"),
    dict(file="079-link.stl", label="이음 막대", count=2, make=link_print, pose="납작하게 눕혀 뽑아요"),
    dict(file="079-rod.stl", label="왕복 막대(홈 둘 + 뒤로 난 핀, 한 몸)", count=1, make=rod_print,
         pose="평평한 앞면을 바닥에 놓고 핀이 위로 서게 뽑아요(서포트 없음)"),
]
SKEWERS = [
    dict(len=20, count=3, use="바퀴 축 1개, 막대 홈을 꿰는 안내 꼬치 2개", at=[WH] + list(GUIDE_H)),
    dict(len=HANDLE_LEN, count=1, use="손잡이(막대 가운데 구멍에 꼭 끼워요)", at=[]),
]
RINGS = {2: 3}
BUY = []


def _hole_r(m, z, xy):
    sec = K.D.man_slice(m, z)
    return Point(*xy).distance(sec.boundary) if not sec.contains(Point(*xy)) else 0.0


def _pin_r(m, z, xy):
    """한 몸 핀을 잘라 잰 반지름"""
    sec = K.D.man_slice(m, z)
    near = [p for p in (sec.geoms if hasattr(sec, "geoms") else [sec]) if p.distance(Point(*xy)) < 1.0]
    return math.sqrt(sum(p.area for p in near) / math.pi)


def _needed_lift(r, up, ds=0.0, dxy=(0.0, 0.0)):
    """갈고리와 바퀴 사이에 겹침이 없는 가장 낮은 들림(mm, 출력 모양에서): 입체로 직접 이분법"""
    ang = r["g"] if up else -r["g"]
    wh = wheel_solid(r["w"] + 0.05 + ds)
    lo, hi = 0.0, 5.0
    for _ in range(14):
        mid = (lo + hi) / 2
        if vol(arm_state(up, ang, mid).translate((dxy[0], dxy[1], 0.0)) ^ wh) > 0.003:
            lo = mid
        else:
            hi = mid
    return hi


@lru_cache(None)
def _runs():
    return {mode: simulate(cycles=4, mode=mode, dpos=0.1) for mode in ("drag", "hold")}


def check():
    rows = []
    R = _runs()
    # 1. 자리
    names = [K.name_of(*K.hole(h)) for h in (WH,) + GUIDE_H]
    mx, my = K.model_xy(-0.75, 1.6)
    rows.append(K.row("꼬치 자리가 모두 뒤판 구멍 위", all(names) and K.name_of(WX, WY) == WH,
                      f"바퀴 {WH}, 안내 꼬치 {GUIDE_H[0]}·{GUIDE_H[1]}. 모델의 바퀴 중심({mx:.1f}, {my:.1f})에서 왼쪽으로 {math.hypot(WX - mx, WY - my):.1f} mm 옮겼어요(막대와 안내 꼬치 자리)"))
    # 2. 원본과 같은 구성·비
    stroke = P_MAX - P_MIN
    st_model = 0.4106 * 50
    ok2 = NT == 36 and abs(ARM - 0.94 * 50) < 1e-9 and abs(LINK - 1.2 * 50) < 1e-9 and abs(R_OUT - 0.8 * 50) < 1e-9 \
        and abs(H_T - 0.035 * 50) < 1e-9 and abs(G_MIN + G_MAX - 90) < 1e-9 and abs(stroke - st_model) < 1.5
    rows.append(K.row("원본과 같은 구성·크기: 톱니 36개(높이 1.75), 팔 47, 이음 막대 60, 바퀴 반지름 40", ok2,
                      f"팔 벌림각 {G_MIN:.2f}°~{G_MAX:.2f}°(합 90° = 9칸이라 두 폴이 번갈아 걸림, 차 {G_MAX - G_MIN:.2f}° = 톱니 {(G_MAX - G_MIN) / PA:.2f}칸; 모델 2.15칸), "
                      f"막대 핀이 오가는 거리 {stroke:.1f} mm(모델 {st_model:.1f}). 왼쪽 안내 꼬치가 막대 홈 끝에 닿아 이 거리를 정해요"))
    # 3. 한 번 왕복 4칸
    parts = []
    ok3 = True
    for mode, (rec, n) in R.items():
        adv = stroke_advances(rec, n, 4)
        steps = [a / PA for a in adv[1:]]
        cyc = [(adv[i] + adv[i + 1]) / PA for i in range(1, 7, 2)]
        ws = np.array([r_["w"] for r_ in rec])
        back = float(max(0.0, np.max(np.maximum.accumulate(ws) - ws)))
        ok3 &= all(abs(s - 2) < 0.02 for s in steps) and all(abs(c - 4) < 0.02 for c in cyc)
        parts.append(f"{'바퀴가 물러나는 폴에 끌려 뒤로 가는 가장 나쁜 경우' if mode == 'drag' else '바퀴가 제자리를 지키는 경우'}: 한 번 밀 때 {min(steps):.2f}~{max(steps):.2f}칸, 한 왕복 {min(cyc):.2f}~{max(cyc):.2f}칸(뒤로 밀려난 것 최대 {back:.1f}°)")
    rows.append(K.row("막대를 여러 번 오가게 하면 한 번 미는 데 톱니 2칸, 한 왕복에 4칸(40°), 늘 같은 쪽으로만 돔", ok3, "; ".join(parts)))
    # 4. 놀음·행정 어긋남
    worst = []
    ok4 = True
    for dg in (-0.5, 0.0, 0.5):
        for dp in (-0.5, 0.0, 0.5):
            for mode in ("drag", "hold"):
                rec, n = simulate(cycles=3, mode=mode, dg=dg, dpos=dp - 0.1)
                adv = stroke_advances(rec, n, 3)
                c = [(adv[i] + adv[i + 1]) / PA for i in (1, 3)]
                ok4 &= all(abs(x - 4) < 0.02 for x in c)
                worst.append(min(c))
    rows.append(K.row("꼬치 놀음(팔·바퀴 ±0.5°)과 막대 끝 ±0.5 mm 어긋나도 한 왕복 4칸", ok4,
                      f"팔 각 ±0.5°, 막대 끝 ±0.5 mm 18가지 모두 한 왕복 {min(worst):.2f}칸 이상(구멍 틈 0.2 mm 는 갈고리에서 약 0.3°)"))
    # 5. 갈고리 입체: 들림 이분법(물러나는 갈고리), 막는 힘(미는 갈고리)
    rec, n = R["drag"]
    pick = [rec[i] for i in range(n + 5, 2 * n, 37)][:7] + [rec[i] for i in range(2 * n + 5, 3 * n, 37)][:7]
    diffs = []
    for r in pick:
        for up in (True, False):
            k_ = 0 if up else 1
            if r["off"][k_] >= 0.5:
                diffs.append(lift_of(r["lam"][k_], up) - _needed_lift(r, up))
    eng = []
    push = [r for r in rec[n:2 * n] if min(r["off"]) < 0.01][:2] + [r for r in rec[2 * n:3 * n] if min(r["off"]) < 0.01][:2]
    for r in push:
        up = r["off"][0] < r["off"][1]
        a = arm_state(up, r["g"] if up else -r["g"], lift_of(r["lam"][0 if up else 1], up))
        eng.append(vol(a ^ wheel_solid(r["w"] + 0.05 - 0.6)))
        eng.append(vol(a ^ wheel_solid(r["w"] + 0.05)))
    ok5 = min(diffs) > -0.03 and max(diffs) < CLZ + 0.1 and eng and min(eng[0::2]) > 1.0 and max(eng[1::2]) < 0.01
    rows.append(K.row("폴(갈고리)이 입체로 톱니 비탈을 타고 넘어 골에 앉고, 곧은 면을 밀며, 거꾸로는 막음", ok5,
                      f"물러나는 갈고리 {len(diffs)}자세에서 계산한 들림(휨 팔 끝 기울기 포함)과 입체로 잰 겹치지 않는 가장 낮은 들림의 차 {min(diffs):.2f}~{max(diffs):.2f} mm(갈고리가 비탈에 얹혀 있음). "
                      f"미는 갈고리는 바퀴를 거꾸로 0.6° 돌리면 {min(eng[0::2]):.1f} 세제곱 mm 부딪혀 막히고(위·아래 팔 모두), 맞닿은 자리에서는 겹침 {max(eng[1::2]):.3f}"))
    # 5b. 꼬치 놀음 입체
    need = []
    for r in pick[:4] + pick[7:11]:
        for up in (True, False):
            if r["off"][0 if up else 1] < 0.5:
                continue
            for ds, dxy in ((0.5, (0, 0)), (-0.5, (0, 0)), (0.0, (0.2, 0.0)), (0.0, (-0.2, 0.0)), (0.0, (0.0, 0.2)), (0.0, (0.0, -0.2))):
                need.append(_needed_lift(r, up, ds, dxy))
    dmax = D0 + H_T + 0.3
    top = max(_lift_table(True)[1][-1], _lift_table(False)[1][-1])
    rows.append(K.row("꼬치 놀음(바퀴 ±0.5°, 팔 위아래·좌우 0.2 mm 어긋남)에서도 갈고리가 입체로 톱니를 타 넘음", max(max(need), top) <= dmax + 1e-6,
                      f"{len(need)}자세에서 휨 팔 끝이 펴진 모양보다 {max(need):.2f} mm, 톱니 꼭대기에서 {top:.2f} mm 까지만 들리면 넘어가요(톱니 높이 {H_T:g} + 처음 눌림 {D0:g}. 휨 팔 응력을 잰 휨 {dmax:.2f} mm 안)"))
    # 6. 휨 팔: 진짜 길이(팔 막대와 틈), 응력, 쉬는 응력
    lf = leaf_free_plan()
    slit = lf.difference(circ(HUB_A + 0.3, n=128)).distance(K.stadium((0.0, 0.0), (ARM, 0.0), BAR_W).union(circ(BOSS_R, (ARM, 0.0))))
    F0, s0, _ = leaf_numbers(D0)
    Fm, sm, _ = leaf_numbers(dmax)
    lam_end = []
    for mode in ("drag", "hold"):
        rec_, n_ = R[mode]
        for k_ in (n_ - 1, 2 * n_ - 1):
            lam_end += rec_[k_]["lam"]
    s_rest = leaf_numbers(D0 + max(lam_end))[1]
    ok6 = sm < SIG_OK and slit >= 1.0 and LEAF_T >= 1.0 - 1e-9 and F0 > 0.2
    rows.append(K.row("휨 팔: 팔 막대와 떨어진 진짜 길이로 재어도 가장 많이 휠 때 응력 15 N/mm² 아래, 쉴 때는 그 절반 아래", ok6 and s_rest < SIG_OK / 2,
                      f"두께 {LEAF_T:g}(0.2 mm 5겹, 층이 휨 팔을 따라 눕게 뽑음), 허브 가장자리에서 갈고리까지 {leaf_len():.1f} mm, 폭 {leaf_b(0):.1f} 에서 {LEAF_B1:g} 로. "
                      f"팔 막대와 휨 팔 사이 틈 최소 {slit:.1f} mm(허브 밖에서 붙은 곳 없음). 처음 눌림 {D0:g} mm 에서 누르는 힘 {F0:.2f} N·응력 {s0:.1f}, "
                      f"톱니를 넘고 놀음까지 더한 휨 {dmax:.2f} mm 에서 {Fm:.2f} N·응력 {sm:.1f}(허용 {SIG_OK:g}). "
                      f"막대를 끝까지 밀고 둔 자세(쉬는 자세)에서 쉬는 폴은 골에서 {max(lam_end):.2f} mm 들려 응력 {s_rest:.1f}"))
    # 6b. 쌓기 틈과 기울기
    lu, ll = tilt_lift(SLACK)
    left = D0 - CLZ - max(lu, ll)
    rows.append(K.row("갈고리에 밀려 팔이 앞으로 밀리고 기울어도(앞 고리 틈 0.15 mm) 휨 팔이 갈고리를 계속 눌러 줌", left >= 0.3,
                      f"팔은 허브(반지름 {HUB_A:g}) 면끼리, 앞은 고리(반지름 {K.RING_OD / 2:g})로만 받쳐져 틈만큼 밀리고 기울어요: 위 팔 갈고리 {lu:.2f} mm, 아래 팔 {ll:.2f} mm 뜸. "
                      f"처음 눌림 {D0:g} 에서 빼도 {left:.2f} mm 눌림이 남아요. 바퀴는 뒷면 전체가 뒤판에 닿아 갈고리에 눌려도 기울지 않아요"))
    # 7. 힘·끼임
    p, d = hand_force(MU)
    pb, db = hand_force(MU_BAD)
    tqc, tqw, tqh = d["tq"]
    drag_back = d["Frest"] * climb(MU) * R_M
    hold_fric = MU * (d["Frest"] + leaf_numbers(D0 + max(lam_end))[0]) * R_M
    rows.append(K.row("손으로 미는 힘 3 N 아래(마찰 0.35), 마찰 0.5 에서도 막대가 끼지 않음(끼임 비율 1 아래)", p < 3.0 and db["ratio"] < 1 and math.isfinite(pb),
                      f"물러나는 갈고리가 톱니 등을 탈 때 바퀴를 뒤로 끄는 돌림힘 최대 {tqc:.0f} N·mm, 바퀴가 뒤판에 눌려 미끄러지는 {tqw:.0f}, 팔 허브끼리 {tqh:.0f}. "
                      f"이음 막대 지렛대 가장 나쁜 곳 {d['lever']:.0f} mm, 손잡이 끝(뒤판 앞 {Z_HOLE + HANDLE_LEN:g} mm)을 밀 때 끼임 비율 {d['ratio']:.2f}(지렛대 {d['span']:.0f} mm), "
                      f"손으로 미는 힘 약 {p:.1f} N. 마찰 0.5 로 잡아도 끼임 비율 {db['ratio']:.2f}, 힘 {pb:.1f} N. "
                      f"막대를 돌려 세울 때 물러나는 폴이 바퀴를 뒤로 끄는 힘 {drag_back:.0f} N·mm 은 바퀴가 뒤판에 눌린 마찰 {hold_fric:.0f} N·mm 보다 "
                      f"{'작아 바퀴가 제자리에 있어요' if drag_back < hold_fric else '커서 바퀴가 조금 끌려가지만 다음 폴이 헛걸음 안에서 잡아요(3번 검사의 나쁜 경우)'}. 미는 폴은 곧은 면을 옆으로 밀어 들리는 힘이 없어요"))
    # 8. 안내·멈춤
    inside = SLOT1[0] - K.TURN_D / 2 > X_T + 2.0 and SLOT2[0] - K.TURN_D / 2 > SLOT1[1] + K.TURN_D / 2 + 2 * 2.0 + K.FIT_D
    st_l = (GX[0] - SLOT1[0]) + (K.TURN_D - K.SKEWER_D) / 2
    st_r = (GX[0] - SLOT1[1]) - (K.TURN_D - K.SKEWER_D) / 2
    ok8 = inside and abs(st_l - P_MAX) < 1e-6 and abs(st_r - P_MIN) < 1e-6 and SLOT2[0] < GX[1] - P_MAX and SLOT2[1] > GX[1] - P_MIN
    rows.append(K.row("막대 홈 둘이 꼬치 둘을 늘 꿰고, 왼쪽 홈 끝이 꼬치에 닿아 막대 끝 자리를 정함", ok8,
                      f"홈(폭 {K.TURN_D:.2f}) 1: 핀에서 {SLOT1[0]:.1f}~{SLOT1[1]:.1f}, 홈 2: {SLOT2[0]:.1f}~{SLOT2[1]:.1f}, 그 사이 손잡이 구멍 {X_HD:.1f}. "
                      f"왼쪽 홈 끝이 {GUIDE_H[0]} 꼬치에 닿을 때 핀이 {P_MIN:.1f}·{P_MAX:.1f}(팔 각 {G_MAX:.2f}°·{G_MIN:.2f}°), 오른쪽 홈은 양쪽 0.8 mm 남아요"))
    # 9. 겹침
    sel = []
    for mode in ("drag", "hold"):
        rec, n = R[mode]
        sel += rec[n:3 * n:12]
    sel += [rec[n], rec[2 * n - 1]]
    bad, wv, cnt = overlaps(sel)
    rows.append(K.row(f"부품 쌍마다 따로 겹침 0(막대 {len(sel)}자세)", not bad,
                      "; ".join(bad[:5]) if bad else f"{cnt}쌍을 재어 겹친 부피 최대 {wv:.4f} 세제곱 mm(바퀴·팔 둘(휨 팔은 휜 모양)·이음 막대 둘·막대·손잡이 꼬치 하나하나와 꼬치·고리·뒤판·바닥판)"))
    # 10. 꼬치·핀 구멍
    hr = {}
    hr["바퀴(도는)"] = (_hole_r(wheel_local(), 4.0, (0, 0)), K.TURN_D / 2)
    hr["위 팔(도는)"] = (_hole_r(arm_local(True), Z_AU + 1.0, (0, 0)), K.TURN_D / 2)
    hr["아래 팔(도는)"] = (_hole_r(arm_local(False), Z_AL + 1.0, (0, 0)), K.TURN_D / 2)
    hr["손잡이(꼭 낌)"] = (_hole_r(rod_local(), 5.0, (X_HD, 0)), K.FIT_D / 2)
    ok10 = all(abs(a - b) < 0.06 and a > K.SKEWER_D / 2 for a, b in hr.values())
    lh = _hole_r(link_local(), 1.0, (0, 0))
    pins = {"위 팔 핀": _pin_r(arm_local(True), 1.5, (ARM, 0)), "아래 팔 핀": _pin_r(arm_local(False), 4.0, (ARM, 0)), "막대 핀": _pin_r(rod_local(), 2.0, (0, 0))}
    slot_w = [2 * _hole_r(rod_local(), 5.0, ((SLOT1[0] + SLOT1[1]) / 2, 0)), 2 * _hole_r(rod_local(), 5.0, ((SLOT2[0] + SLOT2[1]) / 2, 0))]
    ok10 &= all(0.15 <= lh - r_ <= 0.25 for r_ in pins.values()) and all(abs(w_ - K.TURN_D) < 0.1 for w_ in slot_w)
    rows.append(K.row("꼬치·핀이 구멍에 들어감(부품을 잘라 구멍과 핀을 따로 잼)", ok10,
                      ", ".join(f"{k} Ø{2 * a:.2f}" for k, (a, b) in hr.items()) + f" — 꼬치 Ø{K.SKEWER_D:g}. 막대 홈 폭 {slot_w[0]:.2f}·{slot_w[1]:.2f}. "
                      f"이음 막대 구멍 Ø{2 * lh:.2f}, " + ", ".join(f"{k} Ø{2 * v:.2f}" for k, v in pins.items()) + "(틈 한쪽 약 0.2)"))
    # 11. z 쌓기
    zs = [("바퀴", 0.0, Z_HUB1), ("위 팔", Z_AU, Z_AU + T_A), ("아래 팔", Z_AL, Z_AL + T_A), ("앞 고리", Z_RING, Z_RING + 2)]
    okz = all(abs(zs[i + 1][1] - zs[i][2]) < 1e-9 for i in range(len(zs) - 1)) and SK_MAIN[2] - (Z_RING + 2) >= 1.0
    okz &= Z_AU - (Z_W1 + H_T) >= 0.5
    okz &= Z_L1[0] >= 0.3 - 1e-9 and Z_L2[0] - Z_L1[1] >= 0.3 - 1e-9 and Z_RO - Z_L2[1] >= 0.3 - 1e-9
    okz &= Z_EB[True] - Z_L1[1] >= 0.3 - 1e-9 and Z_EB[False] - Z_L2[1] >= 0.3 - 1e-9 and PIN_TIP <= Z_L1[0] + 0.3
    okz &= Z_ZR - Z_RF >= 0.3 - 1e-9 and SK_GUIDE[2] - (Z_ZR + 2) >= 0.5
    rows.append(K.row("앞뒤(z) 쌓기: 바퀴·위 팔·아래 팔·고리가 허브 면끼리 맞닿고, 이음 막대는 뒤판과 팔·막대 사이에 끼여 빠지지 않음", okz,
                      f"바퀴 꼬치: 바퀴 0~{Z_HUB1:g}(뒷면이 뒤판에 닿음) · 위 팔 {Z_AU:g}~{Z_AU + T_A:g} · 아래 팔 {Z_AL:g}~{Z_AL + T_A:g} · 고리 {Z_RING:g}~{Z_RING + 2:g}, 꼬치 끝 {SK_MAIN[2]:g}. "
                      f"톱니 꼭대기 {Z_W1 + H_T:g} 와 위 팔 뒷면 사이 {Z_AU - Z_W1 - H_T:.2f}. 이음 막대 위 {Z_L1[0]:g}~{Z_L1[1]:g}, 아래 {Z_L2[0]:g}~{Z_L2[1]:g}, 막대 핀 쪽 판 {Z_RO:g}~{Z_RF:g}; "
                      f"팔 끝 돋을 뒷면 위 {Z_EB[True]:g}·아래 {Z_EB[False]:g}, 한 몸 핀 끝 {PIN_TIP:g}(이음 막대가 앞으로 빠지려 하면 팔·막대에, 뒤로는 뒤판에 막힘). "
                      f"막대 0~{Z_RF:g}(뒤판 위를 미끄러짐), 안내 고리 {Z_ZR:g}~{Z_ZR + 2:g}, 안내 꼬치 끝 {SK_GUIDE[2]:g}"))
    # 12. 손잡이
    tip = Z_HOLE + HANDLE_LEN
    grip0 = tip - 12.0
    dist, below = [], []
    for px in (P_MIN, P_MAX):
        hx = px + X_HD
        gb = mf.Manifold.cube((6.0, 6.0, 12.0)).translate((hx - 3, WY - 3, grip0))
        for nm, m in statics():
            bb = m.bounding_box()
            if nm in ("뒤판", "바닥판"):
                dist.append((nm, grip0 if nm == "뒤판" else WY - 3 - K.BASE_TOP))
                continue
            if bb[5] <= grip0 - 2.0:
                below.append(nm)
                continue
            dx = max(bb[0] - (hx + 3), (hx - 3) - bb[3], 0.0)
            dy = max(bb[1] - (WY + 3), (WY - 3) - bb[4], 0.0)
            dz = max(bb[2] - tip, grip0 - bb[5], 0.0)
            dist.append((nm, math.sqrt(dx * dx + dy * dy + dz * dz)))
        for nm, m in state_solids(dict(g=gam(px - WX), x=px - WX, w=0.0, lam=[H_T, H_T])):
            if nm in ("손잡이 꼬치", "막대"):
                continue
            bb = m.bounding_box()
            if bb[5] <= grip0 - 2.0:
                below.append(nm)
                continue
            dx = max(bb[0] - (hx + 3), (hx - 3) - bb[3], 0.0)
            dy = max(bb[1] - (WY + 3), (WY - 3) - bb[4], 0.0)
            dz = max(bb[2] - tip, grip0 - bb[5], 0.0)
            dist.append((nm, math.sqrt(dx * dx + dy * dy + dz * dz)))
    dmin = min(d_ for _, d_ in dist)
    embed = Z_RF - Z_HOLE
    rows.append(K.row("손잡이: 막대에 8 mm 물린 꼬치, 끝이 뒤판 앞 60 mm 이내, 잡는 곳(맨 위 12 mm)이 뒤판·바닥판에서 12 mm 이상, 둘레에 다른 것이 없음",
                      embed >= 8 and tip <= 60 and dmin >= 12 and grip0 >= 12,
                      f"꼬치 {HANDLE_LEN} mm 중 {embed:g} mm 가 막대에 물리고 끝은 뒤판 앞 {tip:g} mm, 잡는 곳 {grip0:g}~{tip:g}. "
                      f"뒤판·바닥판·다른 부품과 최소 {dmin:.0f} mm. 안내 꼬치 끝·고리는 잡는 곳보다 {grip0 - SK_GUIDE[2]:g} mm 이상 뒤에 있어 손가락 밑으로 지나가요"))
    # 13. 꼬치 길이
    ok13 = all(s["len"] % 5 == 0 for s in SKEWERS) and abs(SK_MAIN[0] - (SK_MAIN[2] - SK_MAIN[1])) < 1e-9 \
        and abs(SK_GUIDE[0] - (SK_GUIDE[2] - SK_GUIDE[1])) < 1e-9 and SK_GUIDE[1] >= -K.BOARD_T - 2.0 and max(SK_MAIN[2], SK_GUIDE[2]) <= 40
    rows.append(K.row("꼬치 길이 5 mm 단위, 뒤판 앞으로 40 mm 이내", ok13,
                      f"바퀴 축 {SK_MAIN[0]} mm(앞으로 {SK_MAIN[2]:g}), 안내 꼬치 {SK_GUIDE[0]} mm(뒤로 2 mm 나오게, 앞으로 {SK_GUIDE[2]:g}), 손잡이 {HANDLE_LEN} mm. 한 몸 핀은 꼬치를 쓰지 않아요"))
    # 14. 살 두께
    walls = {}
    walls["바퀴(판·허브)"] = K.min_wall(K.D.man_slice(wheel_local(), 1.5))
    walls["바퀴 테"] = R_OUT - R_IN
    walls["팔 허브"] = K.min_wall(K.D.man_slice(arm_local(True), Z_AU + 0.5))
    walls["팔 막대"] = BAR_W
    walls["휨 팔 끝 폭"] = LEAF_B1
    walls["이음 막대"] = K.min_wall(link_plan())
    walls["막대(홈 옆)"] = (ROD_W - K.TURN_D) / 2
    walls["막대(손잡이 구멍 둘레)"] = K.min_wall(rod_plan())
    walls["막대 핀 쪽 판"] = Z_RF - Z_RO
    walls = {k: v for k, v in walls.items() if v is not None}
    rows.append(K.row("살 두께 2 mm 이상(휨 팔 두께 1.0 은 일부러 얇게, 6번 검사)", min(walls.values()) >= K.MIN_WALL - 1e-6, ", ".join(f"{k} {v:.1f}" for k, v in walls.items())))
    # 15. 서포트
    rep, ok15 = [], True
    for p_ in PARTS:
        tm = K.to_mesh(p_["make"]())
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        a = float(ar[(nz < -0.72) & (zc > 0.05)].sum())
        ok15 &= a < 40.0
        rep.append(f"{p_['file'][4:-4]} {a:.0f}")
    rows.append(K.row("서포트 없이 뽑힘(뽑는 자세에서 아래를 보는 가파른 면이 거의 없음)", ok15, "넓이(제곱 mm): " + ", ".join(rep)))
    wt = {p_["file"][4:-4]: _watertight(p_["make"]()) for p_ in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()), ", ".join(f"{k} {'예' if v else '아니오'}" for k, v in wt.items())))
    sz = []
    for p_ in PARTS:
        b = p_["make"]().bounding_box()
        sz.append((p_["file"][4:-4], max(b[3] - b[0], b[4] - b[1]), b[2]))
    rows.append(K.row("부품이 256 mm 출력판 안, 바닥 z = 0", all(s <= K.BED - 6 and abs(z_) < 1e-6 for _, s, z_ in sz), ", ".join(f"{n_} {s:.0f}" for n_, s, _ in sz) + " mm"))
    # 16. 무대 안
    xs0, xs1, ys0, ys1 = 1e9, -1e9, 1e9, -1e9
    for r in (R["drag"][0][0], R["drag"][0][R["drag"][1]]):
        for nm, m in state_solids(r):
            b = m.bounding_box()
            xs0, xs1, ys0, ys1 = min(xs0, b[0]), max(xs1, b[3]), min(ys0, b[1]), max(ys1, b[4])
    rows.append(K.row("무대 안(바닥판 위·뒤판 안)", ys0 > K.BASE_TOP + 5 and xs0 > K.BOARD_X[0] and xs1 < K.BOARD_X[1] and ys1 < K.BOARD_Y[1],
                      f"가로 {xs0:.0f}~{xs1:.0f}(뒤판 {K.BOARD_X[0]:.0f}~{K.BOARD_X[1]:.0f}), 세로 {ys0:.0f}~{ys1:.0f}(바닥판 위 {K.BASE_TOP:g}, 뒤판 위 {K.BOARD_Y[1]:g})"))
    # 17. 이음 막대 길이 닫힘
    gaps = []
    for g in np.linspace(G_MIN, G_MAX, 7):
        for up in (True, False):
            gaps.append(abs(math.dist(arm_end(up, g), (WX + xb(g), WY)) - LINK))
    rows.append(K.row("이음 막대 길이가 막대 어디에서도 일정(팔 끝 핀 ~ 막대 핀)", max(gaps) < 1e-6, f"어긋남 최대 {max(gaps):.1e} mm"))
    return rows


# ═════════════════ 쉬는 자세(그림·조립 단계용) ═════════════════
@lru_cache(None)
def _rest():
    rec, n = simulate(cycles=2, mode="drag")
    return min(rec[n // 2:n], key=lambda q: abs(q["g"] - 45.0))


def _arm2d(up, ang):
    g = unary_union([arm_plan(), leaf_plan()])
    return affinity.translate(affinity.rotate(g, ang, origin=(0, 0)), WX, WY)


def _leaf2d(ang):
    return affinity.translate(affinity.rotate(leaf_free_plan(), ang, origin=(0, 0)), WX, WY)


def _link2d(up, g, px):
    ex, ey = arm_end(up, g)
    a = math.degrees(math.atan2(WY - ey, px - ex))
    return affinity.translate(affinity.rotate(link_plan(), a, origin=(0, 0)), ex, ey)


def _wheel2d(w):
    g = unary_union([wheel_plan(), circ(R_OUT).difference(circ(R_IN)), circ(HUB_W)])
    return affinity.translate(affinity.rotate(g, -w, origin=(0, 0)), WX, WY)


def _rod2d(px):
    return affinity.translate(rod_plan(), px, WY)


def _tooth_ticks(f, w, key="part_s"):
    for k in range(NT):
        a = -w + PA * k
        f.polyline([pol(R_IN, a, (WX, WY)), pol(R_OUT, a, (WX, WY))], K.D.C[key], 0.6)


# ═════════════════ 안내 글 ═════════════════
GUIDE = dict(
    principle="래칫은 톱니 바퀴가 한쪽으로만 돌고 거꾸로는 못 돌게 하는 장치예요. 이 바퀴는 앞면에 톱니가 있는데, 톱니 한쪽은 비탈이고 다른 쪽은 곧은 벽이에요. "
              "폴은 톱니에 걸려 바퀴를 미는 갈고리예요. 폴은 얇게 휘는 판(휨 팔) 끝에 달려 있어서, 비탈에서는 들려 넘어가고 곧은 벽에서는 걸려서 바퀴를 밀어요. "
              "왼쪽 오른쪽으로 오가는 막대를 왕복 막대라고 해요. 왕복 막대와 팔은 이음 막대(둘을 이어 주는 막대)로 이어져 있어요. 막대를 오른쪽으로 밀면 이음 막대가 위 팔을 돌려 위 폴이 바퀴를 밀고, 막대를 왼쪽으로 당기면 아래 팔의 폴이 바퀴를 밀어요. "
              "그래서 막대를 한 번 오가면 바퀴가 늘 같은 쪽(시계 방향)으로 톱니 4칸(40도) 돌아요.",
    steps=[
        "꼬치를 잘라요. 20 mm 3개, 25 mm 1개예요. 20 mm 꼬치를 D7 구멍에 뒤에서 꼭 끼우고, O7·S7 구멍에는 뒤로 2 mm 나오게 꼭 끼워요. 톱니 바퀴를 D7 꼬치에 끼워 평평한 뒷면이 뒤판에 닿게 해요. 톱니가 앞으로 와요.",
        "위 이음 막대 한쪽 구멍을 위 팔 끝의 뒤로 난 핀에 끼워요. 그대로 위 팔을 D7 꼬치에 끼우고, 휨 팔 끝 갈고리가 톱니에 얹히게 해요. 이음 막대는 팔과 뒤판 사이에 있어요.",
        "아래 이음 막대를 아래 팔 핀에 끼우고, 아래 팔을 D7 꼬치에 끼워요. 얇은 고리(2 mm)를 끼워 아래 팔에 꼭 밀어 붙여요. 틈이 남으면 폴이 톱니를 잘 못 눌러요.",
        "두 이음 막대의 남은 끝을 겹쳐요. 위 이음 막대가 뒤판 쪽, 아래 이음 막대가 그 앞이에요. 겹친 끝을 왕복 막대의 뒤로 난 핀에 꿰어요.",
        "그와 함께 막대의 긴 홈 두 개를 O7·S7 꼬치에 꿰어 막대 뒷면이 뒤판에 닿게 해요.",
        "O7·S7 꼬치에 얇은 고리를 하나씩 끼워 막대가 앞으로 빠지지 않게 해요. 25 mm 꼬치(손잡이)를 막대 가운데 구멍에 꼭 끼워요.",
        "손잡이를 잡고 막대를 오른쪽 끝까지 밀었다가 왼쪽 끝까지 당겨요. 바퀴가 딸깍딸깍 소리를 내며 시계 방향으로만 돌아요.",
    ],
    ask=["막대를 오른쪽으로 밀 때와 왼쪽으로 당길 때, 어느 팔의 폴이 바퀴를 밀고 있나요? 그동안 다른 폴은 톱니 위를 어떻게 지나가나요?",
         "막대를 한 번 오갈 때 바퀴는 톱니 몇 칸 돌까요? 막대를 끝까지 안 밀고 조금만 오가면 바퀴가 왜 안 돌 수도 있을까요?"],
    simplify=[
        "바퀴(지름 80, 톱니 36개, 높이 1.75)·팔(47 mm)·이음 막대(60 mm)는 모델과 같은 크기예요. 막대와 안내 꼬치 자리를 만들려고 바퀴 축을 모델 자리에서 왼쪽으로 32.5 mm 옮겨 D7 에 꽂았어요.",
        "모델의 폴은 경첩으로 까딱이는 판이에요. 여기서는 팔에 얇은 휨 팔(두께 1 mm 판)을 한 몸으로 뽑고 끝에 갈고리를 달았어요. "
        "휨 팔을 길게 하려고 갈고리를 팔에서 50도 떨어진 자리에 두었어요. 휨 팔이 갈고리를 톱니 골로 눌러 주고, 비탈에서는 휘어서 넘어가요.",
        "모델의 막대 안내 블록 대신, 막대에 긴 홈 두 개를 내고 O7·S7 꼬치에 꿰었어요. 막대 뒷면은 뒤판 위를 미끄러지고, 왼쪽 홈 끝이 꼬치에 닿아 막대가 오가는 끝을 정해요. "
        "꼬치 놀음을 견디게 두 폴이 걸리기 전에 막대가 그냥 지나가는 헛걸음 거리를 모델의 톱니 0.15칸에서 0.25칸으로 늘려, 막대가 오가는 거리가 20.5 에서 21.5 mm 가 되었어요.",
        "팔 끝과 막대의 핀은 꼬치 대신 부품과 한 몸인 굵은 핀(지름 6)이에요. 이음 막대 둘은 모두 팔 뒤(모델은 아래 것이 앞)에 두어 뒤판과 팔·막대 사이에 끼이게 해서 고리 없이 빠지지 않아요.",
        "바퀴는 뒷면 전체가 뒤판에 닿아 돌아요. 폴이 테를 뒤로 눌러도 바퀴가 기울지 않게 하려는 거예요. 손잡이는 모델에 없던 보충 부품이에요.",
    ],
    note="휨 팔은 두께 1 mm 라 층 높이 0.2 mm 로 뽑아요(5겹). 팔은 평평한 앞면을 바닥에 놓아 휨 팔의 층이 판을 따라 눕게 뽑아요(세워 뽑으면 층 사이가 쉽게 갈라져요). "
         "벽 3겹 이상, 채움 30% 이상으로 해요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요. "
         "오래 두면 휨 팔이 휜 채로 굳어 누르는 힘이 줄 수 있어요. 갈고리가 톱니를 놓치면 앞 고리를 더 꼭 밀어 붙여요.",
)


# ═════════════════ 그림 ═════════════════
def _geoms(r):
    g = r["g"]
    px = WX + r["x"]
    return dict(w=r["w"], g=g, px=px, wheel=_wheel2d(r["w"]), au=_arm2d(True, g), al=_arm2d(False, -g),
                lu=_link2d(True, g, px), ll=_link2d(False, g, px), rod=_rod2d(px))


def _draw_arm_pins(f, G):
    for up in (True, False):
        ex, ey = arm_end(up, G["g"])
        f.path(circ(PIN_D / 2, (ex, ey), 24), "none", K.D.C["part_s"], 0.8, 1.0, "2 1.5")
    f.path(circ(PIN_D / 2, (G["px"], WY), 24), "none", K.D.C["part_s"], 0.8, 1.0, "2 1.5")


def draw():
    C = K.D.C
    r = _rest()
    G = _geoms(r)
    # ───── 조립 그림 ─────
    f = K.Fig(860, 680)
    f.at(440, 600, 3.3)
    f.text(20, 28, f"{NO:03d} 조립 — 뒤판 정면도(구멍 이름 = 꽂는 자리)", "h", "start", px=True)
    f.board(cols=None, rows=(2, 13))
    f.printed(G["lu"], 0.9)
    f.printed(G["ll"], 0.9)
    f.printed(G["wheel"], 0.95)
    _tooth_ticks(f, G["w"])
    f.printed(G["rod"], 0.95)
    f.printed(G["au"], 0.95)
    f.path(_leaf2d(G["g"]), "none", C["part_s"], 1.0)
    f.printed(G["al"], 0.95)
    f.path(_leaf2d(-G["g"]), "none", C["part_s"], 1.0)
    _draw_arm_pins(f, G)
    for gg in (G_MAX, G_MIN):
        f.path(_rod2d(WX + xb(gg)), "none", C["part_s"], 1.0, 1.0, "5 3")
    f.skewer_end(WX, WY, name=WH, dy=-12.5)
    for h in GUIDE_H:
        f.skewer_end(*K.hole(h), name=h, dy=-11.0)
    f.path(Point(G["px"] + X_HD, WY).buffer(2.6, 24), "#c8a165", C["part_s"], 1.0)
    f.arc_arrow(WX, WY, 46, 160, 110)
    ex, ey = arm_end(True, G["g"])
    lx, ly = arm_end(False, G["g"])
    hu = pol(R_HK, G["g"] + D_H + W_H / 2, (WX, WY))
    hl = pol(R_HK, -G["g"] + D_H + W_H / 2, (WX, WY))
    f.label(WX - 30, WY - 24, -112, 12, "톱니 바퀴(톱니 36개)", "start")
    f.label(ex + 3, ey + 4, -10, 163, "위 팔", "start")
    f.label(hu[0], hu[1], -75, 163, "위 폴(휨 팔 끝 갈고리)", "start")
    f.label(hl[0], hl[1], -45, 12, "아래 폴", "start")
    f.label(lx + 3, ly - 4, -4, 12, "아래 팔", "start")
    f.label(G["px"] + 30, WY + 4, 72, 163, "왕복 막대", "start")
    f.label((ex + G["px"]) / 2, (ey + WY) / 2 + 3, 20, 163, "이음 막대 2개(팔 뒤)", "start")
    f.label(G["px"] + X_HD, WY - 2.6, 50, 12, "손잡이 꼬치(앞으로)", "start")
    K.notes(f, 612, [
        "● 파란 글자 = 꼬치를 꽂는 구멍 이름. 주황 빗금 = 출력 부품. 점선 동그라미 = 뒤로 난 한 몸 핀. 점선 막대 = 막대가 가장 멀리 가는 두 자리.",
        f"● 바퀴 축 {WH}, 막대 안내 꼬치 {GUIDE_H[0]}·{GUIDE_H[1]}(모두 20 mm), 손잡이 25 mm. 위 팔 안의 얇은 판이 휨 팔이에요.",
        f"● 막대가 {P_MAX - P_MIN:.1f} mm 오가면 팔이 {G_MAX - G_MIN:.1f}도 흔들려요. 한 번 밀 때 톱니 2칸, 한 번 오가면 4칸(40도).",
    ])
    a1 = f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 왕복 막대로 돌리는 래칫 조립 그림")

    # ───── 부품 그림 ─────
    g = K.Fig(900, 900)
    g.text(20, 28, f"{NO:03d} 부품 — 출력 5가지(6개) + 꼬치 자르기 표", "h", "start", px=True)
    g.at(130, 160, 1.9)
    wp = unary_union([wheel_plan(), circ(R_OUT).difference(circ(R_IN)), circ(HUB_W)])
    g.printed(wp, 1.0)
    for k in range(NT):
        g.polyline([pol(R_IN, PA * k), pol(R_OUT, PA * k)], C["part_s"], 0.6)
    g.text(20, 254, "톱니 바퀴 — 1개 (지름 80, 톱니 36개, 높이 1.75)", "s", "start", px=True)
    # 팔
    g.at(450, 200, 3.2)
    g.printed(unary_union([arm_plan(), leaf_plan()]), 1.0)
    g.path(leaf_free_plan(), "none", C["part_s"], 1.2)
    g.path(circ(PIN_D / 2, (ARM, 0.0), 24), "none", C["part_s"], 0.9, 1.0, "2 1.5")
    q1 = _q1()
    mid = _q0() + leaf_axis()[1] * (leaf_axis()[2] * 0.55)
    g.label(q1[0] + 2, q1[1] + 2, 36, 40, "갈고리(뒤로 솟음)", "start")
    g.label(mid[0], mid[1], -38, 34, "휨 팔(두께 1)", "end")
    g.label(ARM, -3, ARM - 4, -16, "뒤로 난 핀(지름 6)", "start")
    g.label(0, -HUB_A, -18, -16, "꼬치 구멍", "end")
    g.text(450, 280, "위 팔·아래 팔 — 각 1개(아래 팔은 갈고리·핀이 더 길어요)", "s", "middle", px=True)
    # 이음 막대
    g.at(60, 350, 3.0)
    g.printed(link_plan(), 1.0)
    g.dimension(0, -10, LINK, -10, f"구멍 간격 {LINK:g}", (0, 13))
    g.text(LINK / 2, 9, "이음 막대 — 2개 (두께 2.5, 구멍 지름 6.4)", "s")
    # 막대
    g.at(330, 470, 4.2)
    g.printed(rod_plan(), 1.0)
    g.path(circ(PIN_D / 2, (0.0, 0.0), 24), "none", C["part_s"], 0.9, 1.0, "2 1.5")
    g.dimension(0, -10, X_END, -10, f"길이 {X_END + BOSS_R:.0f}", (0, 13))
    g.text(-2, 9.5, "뒤로 난 핀", "s", "start")
    g.text((SLOT1[0] + SLOT1[1]) / 2, 9.5, "홈(O7)", "s")
    g.text(X_HD, 9.5, "손잡이 구멍", "s")
    g.text((SLOT2[0] + SLOT2[1]) / 2, 9.5, "홈(S7)", "s")
    g.text(450, 538, "왕복 막대 — 1개 (두께 9, 핀 쪽 판은 두께 3.1 이고 뒤가 비어 이음 막대가 들어가요)", "s", "middle", px=True)
    y0 = 600
    g.text(20, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 길이 mm)", "t", "start", px=True)
    rows = [f"{s['len']} mm {s['count']}개 — {s['use']}" + (f"  ({', '.join(s['at'])})" if s["at"] else "") for s in SKEWERS]
    K.notes(g, y0 + 22, rows)
    K.notes(g, y0 + 22 + 18 * len(rows) + 8, [
        f"멈춤 고리: 얇은 것(2 mm) {RINGS[2]}개 (공용 부품 000-ring2) — D7 앞 1개, O7·S7 앞 1개씩.",
        "사 올 것은 없어요. 자른 꼬치 끝은 사포로 다듬고, 뒤판 구멍에는 뒤에서 꼭 끼워요.",
        "출력 부품 개수: 바퀴 1, 위 팔 1, 아래 팔 1, 이음 막대 2, 왕복 막대 1.",
        "휨 팔은 두께 1 mm 라 층 높이 0.2 mm 로 뽑아요. 팔은 앞면을 바닥에 놓아요.",
    ])
    a2 = g.save(f"{NO:03d}-parts.svg", f"{NO:03d} 왕복 막대로 돌리는 래칫 부품 그림")
    return [a1, a2, draw_steps()]


def draw_steps():
    r = _rest()
    G = _geoms(r)
    gsk = list(GUIDE_H)
    base = [("뒤판", K.BOARD_T, "board")]
    stt = "꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"
    steps = [
        dict(cap="D7·O7·S7 구멍에 20 mm 꼬치를 꼭 끼워요(O7·S7 은 뒤로 2 mm 나오게). 톱니 바퀴를 D7 에 끼워 평평한 뒷면을 뒤판에 닿게 해요.",
             new=[G["wheel"]], sk=[WH] + gsk, stack=base + [("바퀴", Z_HUB1, "new")], stack_title=stt),
        dict(cap="위 이음 막대를 위 팔 끝의 뒤로 난 핀에 끼우고, 위 팔을 D7 에 끼워요. 갈고리가 톱니에 얹혀요.",
             new=[G["lu"], G["au"]], old=[G["wheel"]], sk_old=[WH] + gsk,
             stack=base + [("바퀴", Z_HUB1, "old"), ("위 팔", T_A, "new")], stack_title=stt),
        dict(cap="아래 이음 막대를 아래 팔 핀에 끼우고 아래 팔을 D7 에 끼워요. 얇은 고리를 꼭 밀어 붙여요.",
             new=[G["ll"], G["al"]], old=[G["wheel"], G["lu"], G["au"]], sk_old=[WH] + gsk,
             stack=base + [("바퀴", Z_HUB1, "old"), ("위 팔", T_A, "old"), ("아래 팔", T_A, "new"), ("고리2", 2, "ring")], stack_title=stt),
        dict(cap="이음 막대 두 끝을 겹쳐 막대의 핀에 꿰고, 막대의 홈 둘을 O7·S7 꼬치에 꿰어요. 막대 뒷면이 뒤판에 닿아요.",
             new=[G["rod"]], old=[G["wheel"], G["lu"], G["ll"], G["au"], G["al"]], sk_old=[WH] + gsk,
             stack=base + [("막대", Z_RF, "new")], stack_title="O7 꼬치 옆모습"),
        dict(cap="O7·S7 꼬치에 얇은 고리를 끼우고, 25 mm 손잡이 꼬치를 막대 가운데 구멍에 꼭 끼워요.",
             old=[G["wheel"], G["lu"], G["ll"], G["rod"], G["au"], G["al"]], sk_old=[WH] + gsk,
             text=[(G["px"] + X_HD, WY + 9, "손잡이")],
             stack=base + [("막대", Z_RF, "old"), ("", 0.3, "gap"), ("고리2", 2, "ring")], stack_title="O7 꼬치 옆모습"),
        dict(cap="손잡이를 잡고 막대를 오른쪽 끝까지 밀었다가 왼쪽 끝까지 당겨요. 바퀴가 시계 방향으로만 돌아요.",
             old=[G["wheel"], G["lu"], G["ll"], G["rod"], G["au"], G["al"]], sk_old=[WH] + gsk,
             spin=[(WX, WY, 46, 160, 110)],
             arrows=[(G["px"] + X_HD - 12, WY + 13, G["px"] + X_HD + 12, WY + 13),
                     (G["px"] + X_HD + 12, WY - 13, G["px"] + X_HD - 12, WY - 13)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 왕복 막대로 돌리는 래칫 — 만드는 순서", steps,
                        cols=("A", "U"), rows=(2, 13), per_row=3, pw=290,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def steps3d():
    r = _rest()
    px = WX + r["x"]
    S = {nm: m for nm, m in state_solids(r)}
    st = {nm: m for nm, m in statics()}
    ring2 = lambda nm: dict(kind="ring", t=2, solid=st[nm])
    return dict(
        view=dict(az=-28, el=22, zoom=1.0),
        steps=[
            dict(text="꼬치를 잘라요(20 mm 3개, 25 mm 1개). 20 mm 꼬치를 D7 구멍에 뒤에서 꼭 끼우고, O7·S7 구멍에는 뒤로 2 mm 나오게 꼭 끼워요.",
                 add=[dict(kind="skewer", len=20, at=WH, solid=st["바퀴 꼬치"])] +
                     [dict(kind="skewer", len=20, at=h, solid=st[f"안내 꼬치 {h}"]) for h in GUIDE_H]),
            dict(text="톱니 바퀴를 D7 꼬치에 끼워 평평한 뒷면을 뒤판에 닿게 해요. 톱니가 앞으로 와요. 손으로 돌려서 가볍게 도는지 봐요.",
                 add=[dict(kind="print", file="079-wheel.stl", solid=S["바퀴"])]),
            dict(text="위 이음 막대 한쪽 구멍을 위 팔 끝의 뒤로 난 핀에 끼워요. 그대로 위 팔을 D7 꼬치에 끼워 휨 팔 끝 갈고리가 톱니에 얹히게 해요.",
                 add=[dict(kind="print", file="079-link.stl", solid=S["위 이음 막대"]),
                      dict(kind="print", file="079-arm-up.stl", solid=S["위 팔"])]),
            dict(text="아래 이음 막대를 아래 팔 핀에 끼우고 아래 팔을 D7 꼬치에 끼워요. 얇은 고리(2 mm)를 끼워 아래 팔에 꼭 밀어 붙여요.",
                 add=[dict(kind="print", file="079-link.stl", solid=S["아래 이음 막대"]),
                      dict(kind="print", file="079-arm-down.stl", solid=S["아래 팔"]), ring2("바퀴 꼬치 앞 고리")]),
            dict(text="두 이음 막대의 남은 끝을 겹쳐(위 이음 막대가 뒤판 쪽) 왕복 막대의 뒤로 난 핀에 꿰어요. 동시에 막대의 긴 홈 두 개를 O7·S7 꼬치에 꿰어 막대 뒷면을 뒤판에 닿게 해요.",
                 add=[dict(kind="print", file="079-rod.stl", solid=S["막대"])]),
            dict(text="O7·S7 꼬치에 얇은 고리를 하나씩 끼워 막대가 앞으로 빠지지 않게 해요.",
                 add=[ring2(f"{h} 고리") for h in GUIDE_H]),
            dict(text="25 mm 꼬치(손잡이)를 막대 가운데 구멍에 앞에서 꼭 끼워요.",
                 add=[dict(kind="skewer", len=HANDLE_LEN, at="손잡이", solid=S["손잡이 꼬치"])]),
            dict(text="손잡이를 잡고 막대를 오른쪽 끝까지 밀었다가 왼쪽 끝까지 당겨요. 바퀴가 딸깍딸깍 소리를 내며 시계 방향으로만 돌아요.", add=[]),
        ])
