# 106 홈 원통 캠의 등속 왕복 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m106.ts, 설계표 docs/mm507-sheets/106.md 를 따라 만듦.
# 가로로 누운 원통(축이 뒤판과 나란함) 겉에 닫힌 홈이 있다. 홈 가운데 선은 반 바퀴 동안 곧은 나선으로 오른쪽으로 4.5 mm,
# 나머지 반 바퀴는 같은 기울기로 왼쪽으로 돌아온다(펼치면 세모 물결). 원통 맨 위의 홈에 든 핀이 막대를 좌우로 같은 빠르기로 밀고 당긴다.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +. 이 파일의 조립 입체는 모두 뒤판 앞면 z = 0(뒤판 z −6~0).
# 원통 부품은 「원통 좌표」(u, v, w)로 만든다: w = 원통 축(조립의 x), u·v = 축에 수직(원통이 ψ 돌면 u·v 가 돎).
#   조립: X = w, Y = YA + u, Z = ZA + v (ψ 만큼 축 둘레로 돌린 뒤). ψ 가 늘면 오른쪽 끝에서 보아 반시계(모델과 같음).
# 원통은 홈을 따라 두 조각으로 나눠 뽑는다: 「원통 몸」(왼쪽 벽 + 홈 바닥 + 굴대)과 「원통 고리」(오른쪽 벽).
#   두 조각 모두 홈 벽이 위를 보게 세워 뽑으므로 두 벽이 다 축에 곧게 선 면이 되고, 서포트가 필요 없다.
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import nearest_points, unary_union
from shapely.prepared import prep

import core as K

NO = 106
NAME = "홈 원통 캠의 등속 왕복"
MODEL = "m106"

DEG = math.pi / 180

# ═════════════════ 모델 값(× 50) ═════════════════
M_Z_AXIS = 0.275 * 50 + 15.0      # 모델 원통 축: 뒤판 앞면에서 28.75
M_Y_AXIS = 1.25 * 50              # 62.5
M_WIDTH = 0.45 * 50               # 원통 폭 22.5
M_PIN_R = 0.035 * 50              # 핀 반지름 1.75
M_BAR_Y = 2.0 * 50                # 막대 높이 100
M_BEAR_X = 0.6 * 50               # 축받이 ±30
M_HANG_X = (-0.58 * 50, 0.44 * 50)  # 걸이 −29, 22
M_BAR_LEN = 1.56 * 50             # 막대 길이 78

# ═════════════════ 원통과 홈 ═════════════════
R = 25.0                          # 원통 반지름(모델과 같음)
DEPTH = 3.5                       # 홈 깊이(모델과 같음)
RF = R - DEPTH                    # 홈 바닥 반지름 21.5
AMP = 4.5                         # 홈 가운데 선이 좌우로 가는 폭(모델과 같음, 행정 9)
HW = 13.0                         # 원통 반폭(모델 11.25 → 13: 홈 양옆 벽 살을 남김)
PIN_R = 3.0                       # 핀이 홈 벽(기운 각 LAM_MID)에 닿는 쪽의 「실제 반폭」(모델 1.75 → 3)
CLR = 0.3                         # 핀과 홈 벽 사이 틈(한쪽)
LAM_MID = math.atan(2 * AMP / (math.pi * (R - DEPTH / 2)))   # 홈 깊이 가운데에서 홈이 기운 각
WG = (PIN_R + CLR) / math.cos(LAM_MID)                       # 홈 가운데 선에서 벽까지(축 방향)
# 핀 단면은 둥근 원이 아니라 홈을 따라(앞뒤로) 긴 볼록 렌즈: 두 옆면이 반지름 LENS_RHO 인 원호.
#   벽에 닿는 곳의 굽은 반지름이 커서, 층 계단 모서리를 넘을 때 미는 방향이 덜 흔들림(검사 6). 앞뒤 끝은 막대 폭 안에서 자름.
LENS_RHO = 10.0
PIN_W = (PIN_R - LENS_RHO * (1 - math.cos(LAM_MID))) / math.cos(LAM_MID)   # 렌즈 가운데 반폭(기운 벽 쪽 반폭이 PIN_R 이 되게)
LENS_D = LENS_RHO - PIN_W
PIN_HL = 5.0                      # 렌즈 앞뒤 반 길이(막대 반폭 5 와 같음)
XA, YA, ZA = 0.0, M_Y_AXIS, 38.7  # 원통 축 자리(모델 z 28.75 → 38.7: 손가락 자리 12 와 꼬치 끝 60 사이 한가운데)

# 원통 몸(왼쪽 벽 + 홈 바닥 컵 + 굴대)
CUP_IN = 19.0                     # 컵 안쪽 반지름(홈 바닥 살 2.5)
DISC_T = 2.5                      # 왼쪽 끝 바퀴살 판 두께
WEB0, WEB1 = 10.5, 13.0           # 원통 고리의 오른쪽 판(컵 테 위에 얹힘)
HUB_R = 9.0                       # 가운데 허브(둥근 기둥 + 위쪽 한 곳에 돌기: 고리를 한 자리로만, 거의 놀지 않게 끼우게)
KEY_R0, KEY_R1, KEY_W = 8.0, 12.0, 4.0   # 허브 돌기(반지름 범위, 폭)
D_CLR = 0.2                       # 고리 구멍과 허브 둘레 틈
KEY_CLR = 0.1                     # 고리 홈과 허브 돌기 옆면 틈(한쪽)
BORE_R, BORE_D = 5.2, 8.0         # 왼쪽 끝 구멍(왼쪽 받침틀의 짧은 굴대가 들어감)
J_R = 6.0                         # 오른쪽 굴대 반지름(지름 12)
J_GAP = 0.2                       # 굴대 둘레 틈(한쪽)
RING_IN = RF + 0.2                # 원통 고리 안쪽 반지름
# 원통은 오른쪽 받침틀 하나가 축 방향으로 붙잡는다: 안쪽은 허브·고리 끝면이 돋을 관 끝에, 바깥쪽은 손잡이 허브가 판 바깥 면에 닿음.
AXR = 0.1                         # 허브·고리 끝면과 오른쪽 돋을 관 사이
CRG = 0.1                         # 손잡이 허브와 오른쪽 받침틀 바깥 면 사이(조립 때 종이 한 장을 끼워 맞춤)
AXL = 0.6                         # 원통 왼쪽 끝과 왼쪽 돋을 사이(축 방향 자리를 정하지 않음)

# 받침틀(뒤판에 꽂는 판: 원통 축받이 + 막대 안내 한 몸)
FR_X = 30.0                       # 판 가운데 x(모델 축받이 ±30 과 같음)
FT = 12.0                         # 판 두께
FR_X0, FR_X1 = FR_X - FT / 2, FR_X + FT / 2      # 24, 36
LBOSS_R = 10.0                    # 왼쪽 돋을 반지름
RBOSS_R = 12.0                    # 오른쪽 돋을 관 반지름
STUB_R = 5.0                      # 왼쪽 짧은 굴대 반지름(지름 10)
STUB_X1 = -HW + BORE_D - 2.5      # 짧은 굴대 끝 x
J_X1 = FR_X1                      # 둥근 굴대 끝(오른쪽 받침틀 바깥 면, 여기부터 육각)
HEX_AF = 10.0                     # 육각(마주 보는 변 사이)
HOLE_L = ("H5", "H8")             # 왼쪽 받침틀 꼬치(−30, 60)·(−30, 90)
HOLE_R = ("N5", "N8")             # 오른쪽 받침틀 꼬치(30, 60)·(30, 90)
SK_FR = 20                        # 받침틀 꼬치: 뒤로 2 + 뒤판 6 + 판 속 12
SK_BACK = 2.0
FR_HOLE_D = SK_FR - K.BOARD_T - SK_BACK + 0.5    # 판 속 막힌 구멍 깊이 12.5
FR_Y0, FR_Y1 = 48.0, 97.6

# 막대(핀 한 몸). 안내에 들어가는 두 끝은 굵게, 가운데는 밑을 파서 원통 위를 넘어감
BAR_HZ = 5.0                      # 막대 앞뒤 반폭(폭 10)
BAR_Y0, BAR_Y1 = 77.5, 94.5       # 막대 높이 범위(높이 17)
BAR_YC = (BAR_Y0 + BAR_Y1) / 2    # 86: 핀이 홈 벽을 미는 높이(84.8~87.5)의 가운데와 같게
BR_Y0 = YA + R + 0.8              # 가운데 다리 밑면(원통 꼭대기 위 0.8) 88.3
NOTCH = HW + AMP + 0.7            # 가운데 파낸 곳 반폭 18.2
BAR_HL = 35.5                     # 막대 반 길이(71)
PIN_Y0 = YA + RF + 0.8            # 핀 끝(홈 바닥 위 0.8) 84.8
TUN_CLR = 0.3                     # 막대와 네모 구멍 사이(한쪽)

# 손잡이(크랭크)
CR_X0, CR_X1 = FR_X1 + CRG, 51.0  # 손잡이 가로 범위(허브 왼쪽 끝면이 오른쪽 받침틀 바깥 면에 닿아 원통을 붙잡음)
CR_ARM_X0 = 41.0                  # 팔·끝 돋을 왼쪽 면(받침틀에서 5 mm 띄움)
CR_WALL = 2.0                     # 허브 바깥 끝 막음 판
CR_HUB_R = 8.5
HEX_CLR = 0.3                     # 손잡이 육각 구멍이 육각보다 큰 양(마주 보는 변 사이)
HEX_X1 = CR_X1 - CR_WALL - 1.0    # 굴대 오른쪽 끝(막음 판과 1 mm 띄움: 손잡이를 받침틀 쪽으로 밀어 맞출 여유)
RET_DEPTH = 14.0                  # 굴대 끝의 꼬치 구멍 깊이(손잡이를 붙잡는 꼬치)
KNOB_R = 18.0                     # 축에서 손잡이 꼬치 구멍까지
PAD_R = 6.0
KNOB_DEPTH = 8.0
KNOB_LEN = 45                     # 손잡이 꼬치(8 은 구멍 속, 37 이 밖으로)
RET_LEN = 25                      # 손잡이를 붙잡는 꼬치(굴대 끝 구멍 14 + 막음 판 쪽 3 + 고리 2 + 앞으로 6)
RING_T = 2.0
RING_X0 = CR_X1                   # 멈춤 고리는 손잡이 막음 판에 붙임(함께 도니 띄울 까닭이 없음)

MU_PAIR = (0.3, 0.5)
LOCK_NEED = 0.7                   # 잠기기 시작하는 마찰 계수가 이보다 커야 함(0.5 의 1.4배)
HAND_N = 10.0
SIGMA_MAX = 10.0
SIG_BAMBOO = 25.0                 # 대나무 꼬치 굽힘 기준(대나무는 60 넘게 견딤, 075·102 와 같음)
LAYER = 0.12                      # 원통 두 조각의 층 높이(글에 적음)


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


def cyl_y(x, z, y0, y1, r, seg=48):
    m = mf.Manifold.cylinder(y1 - y0, r, r, seg)
    return tf(m, [[1, 0, 0, x], [0, 0, 1, y0], [0, -1, 0, z]])


def x_prism(shape_yz, x0, x1):
    """(y, z) 평면 모양을 x 방향으로 민 입체"""
    return tf(K.prism(shape_yz, x0, x1), [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])


def teardrop(cx, cy, r, deg=0.0):
    """+y 쪽이 뾰족한 눈물 모양(deg 만큼 반시계로 돌림) — 옆으로 뚫는 구멍을 서포트 없이 뽑게"""
    k = r * math.sqrt(0.5)
    g = unary_union([Point(0, 0).buffer(r, 48), Polygon([(-k, k), (0, r * math.sqrt(2)), (k, k)])])
    return affinity.translate(affinity.rotate(g, deg, origin=(0, 0)), cx, cy)


def geoms(g):
    return [] if g.is_empty else list(getattr(g, "geoms", [g]))


def on_bed(m):
    b = m.bounding_box()
    return m.translate((-b[0], -b[1], -b[2]))


def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지"""
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def tri(th):
    """세모 물결: θ = 0 에서 −1, θ = π 에서 +1, 그 사이 곧은 선"""
    u = (th + math.pi) % (2 * math.pi) - math.pi
    return 2 * abs(u) / math.pi - 1


def xc(th):
    """원통 좌표 각 θ 에서 홈 가운데 선의 축 방향 자리"""
    return AMP * tri(th)


# ═════════════════ 원통 두 조각(원통 좌표) ═════════════════
def _zig_solid(profile, n=720):
    """축 둘레로 돌린 입체: θ 마다 단면 profile(θ) = [(반지름, 축 방향 자리), …](점 수는 늘 같음, 볼록할 필요 없음)"""
    V = []
    k_n = None
    for i in range(n):
        th = 2 * math.pi * i / n
        c, s = math.cos(th), math.sin(th)
        pr = profile(th)
        k_n = len(pr)
        V += [(r * c, r * s, z) for r, z in pr]
    F = []
    for i in range(n):
        j = (i + 1) % n
        for k in range(k_n):
            k2 = (k + 1) % k_n
            a0, a1, b0, b1 = k_n * i + k, k_n * i + k2, k_n * j + k, k_n * j + k2
            F += [(a0, a1, b1), (a0, b1, b0)]
    V = np.array(V, dtype=np.float64)
    F = np.array(F, dtype=np.uint64)
    m = mf.Manifold(mf.Mesh64(vert_properties=V, tri_verts=F))
    if m.is_empty() or m.volume() <= 0:
        m = mf.Manifold(mf.Mesh64(vert_properties=V, tri_verts=F[:, ::-1].copy()))
    return m


def hub2d(grow=0.0, kgrow=0.0):
    """허브: 둥근 기둥 + +v 쪽 돌기 하나(grow = 둘레·돌기 끝 틈, kgrow = 돌기 옆면 틈)"""
    return unary_union([circ(HUB_R + grow, 96), box(-KEY_W / 2 - kgrow, KEY_R0, KEY_W / 2 + kgrow, KEY_R1 + grow)])


@lru_cache(None)
def band_A():
    """원통 몸의 왼쪽 벽 띠 + 홈 바닥이 되는 컵 벽(한 번에 돌려 만듦). 띠 윗면 = 홈의 왼쪽 벽"""
    return _zig_solid(lambda t: [(CUP_IN, -HW), (R, -HW), (R, xc(t) - WG), (RF, xc(t) - WG), (RF, WEB0), (CUP_IN, WEB0)])


WEB_RIN = 17.5                    # 고리 판의 바깥 테 안쪽 반지름(창 바깥)


@lru_cache(None)
def ring_B_band():
    """원통 고리의 띠 + 고리 판 바깥 테(아랫면 = 홈의 오른쪽 벽)"""
    return _zig_solid(lambda t: [(RING_IN, xc(t) + WG), (R, xc(t) + WG), (R, WEB1), (WEB_RIN, WEB1), (WEB_RIN, WEB0), (RING_IN, WEB0)])


def disc2d():
    spokes = unary_union([LineString([(0, 0), (30 * math.cos(2 * math.pi * k / 5), 30 * math.sin(2 * math.pi * k / 5))]).buffer(2.0, 8)
                          for k in range(5)])
    win = circ(CUP_IN - 0.6, 179).difference(circ(HUB_R + 2.5, 96)).difference(spokes).buffer(-0.6, 16).buffer(0.6, 16)
    return circ(CUP_IN + 0.3, 181).difference(win)


def web2d():
    spokes = unary_union([LineString([(0, 0), (30 * math.cos(2 * math.pi * (k + 0.5) / 5), 30 * math.sin(2 * math.pi * (k + 0.5) / 5))]).buffer(1.75, 8)
                          for k in range(5)])
    win = circ(WEB_RIN, 128).difference(circ(math.hypot(KEY_W / 2 + KEY_CLR, KEY_R1 + D_CLR) + 2.2, 96)).difference(spokes).buffer(-0.6, 16).buffer(0.6, 16)
    return circ(WEB_RIN + 0.5, 127).difference(hub2d(D_CLR, KEY_CLR)).difference(win)


@lru_cache(None)
def drum_A():
    """원통 몸(원통 좌표): 왼쪽 벽 띠 + 컵 + 바퀴살 판 + 허브 + 굴대 + 육각 − 왼쪽 끝 구멍 − 굴대 끝 꼬치 구멍"""
    m = band_A() + K.prism(disc2d(), -HW, -HW + DISC_T) + K.prism(hub2d(), -HW, WEB1)
    m = m + mf.Manifold.cylinder(J_X1 - WEB1 + 0.01, J_R, J_R, 96).translate((0, 0, WEB1 - 0.01))
    m = m + K.prism(K.hex_shape(0, 0, HEX_AF), J_X1 - 0.01, HEX_X1)
    z0, z1 = -HW - 1.0, -HW + BORE_D
    bore = mf.Manifold.revolve(mf.CrossSection([[(0, z0), (BORE_R, z0), (BORE_R, z1), (0, z1 + BORE_R)]]), 96)   # 구멍 끝을 원뿔로(서포트 없이)
    m = m - bore
    m = m - K.prism(K.fit_hole(), HEX_X1 - RET_DEPTH, HEX_X1 + 1.0)
    return m


@lru_cache(None)
def ring_B():
    """원통 고리(원통 좌표): 띠 + 오른쪽 판(바퀴살 창, 허브 돌기가 드는 홈이 있는 구멍)"""
    return ring_B_band() + K.prism(web2d(), WEB0, WEB1)


def drum_print():
    return drum_A().translate((0, 0, HW))


def ring_print():
    """고리를 뒤집어(오른쪽 판이 바닥, 홈 벽이 위) 뽑는 자세"""
    return tf(ring_B(), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, WEB1]])


ASM = [[0, 0, 1, XA], [1, 0, 0, YA], [0, 1, 0, ZA]]


def to_asm(m, psi=0.0, dx=0.0, dy=0.0, dz=0.0):
    """원통 좌표 입체 → 조립 자리(ψ 도 돌림, dx 축 방향으로 밀림)"""
    out = tf(m.rotate((0, 0, psi)), ASM)
    return out.translate((dx, dy, dz)) if (dx or dy or dz) else out


def A_asm(psi=0.0, dx=0.0):
    return to_asm(drum_A(), psi, dx)


def B_asm(psi=0.0, dx=0.0, rot=0.0):
    return to_asm(ring_B(), psi + rot, dx)


# ═════════════════ 받침틀 ═════════════════
def frame2d(side):
    """받침틀 판의 옆모양((y, z) 평면). side = −1 왼쪽(짧은 굴대), +1 오른쪽(둥근 구멍)"""
    back = box(FR_Y0, 0.0, FR_Y1, 16.0)
    disc = circ(14.0, 96, YA, ZA)
    tun = box(BAR_Y0 - TUN_CLR - 2.5, ZA - BAR_HZ - TUN_CLR - 2.5, BAR_Y1 + TUN_CLR + 2.5, ZA + BAR_HZ + TUN_CLR + 2.5)
    ribs = unary_union([box(54.0, 14.0, 68.0, 30.0), box(84.0, 14.0, FR_Y1, 33.0)])
    feat = unary_union([back, disc, tun, ribs])
    hull = feat.convex_hull
    win = hull.buffer(-2.5, 16).difference(feat)
    win = unary_union([p for p in geoms(win.buffer(-0.8, 16).buffer(0.8, 16)) if p.area > 25.0])
    g = hull.difference(win)
    g = g.difference(box(BAR_Y0 - TUN_CLR, ZA - BAR_HZ - TUN_CLR, BAR_Y1 + TUN_CLR, ZA + BAR_HZ + TUN_CLR))
    return g


@lru_cache(None)
def frame_asm(side):
    x0, x1 = (-FR_X1, -FR_X0) if side < 0 else (FR_X0, FR_X1)
    m = x_prism(frame2d(side), x0, x1)
    if side < 0:
        m = m + cyl_x(YA, ZA, -FR_X0 - 0.01, -HW - AXL, LBOSS_R, seg=96)
        m = m + cyl_x(YA, ZA, -HW - AXL - 0.01, STUB_X1, STUB_R, seg=96)
    else:
        m = m + cyl_x(YA, ZA, WEB1 + AXR, FR_X0 + 0.01, RBOSS_R, seg=96)
        m = m - cyl_x(YA, ZA, WEB1, FR_X1 + 1.0, J_R + J_GAP, seg=96)
    holes = HOLE_L if side < 0 else HOLE_R
    for h in holes:
        x, y = K.hole(h)
        m = m - K.prism(teardrop(x, y, K.FIT_D / 2, -90.0 if side < 0 else 90.0), -1.0, FR_HOLE_D)
    return m


def frame_print(side):
    """판의 바깥 면을 바닥에 놓음(돋을·짧은 굴대가 위로)"""
    if side < 0:
        return on_bed(tf(frame_asm(-1), [[0, 0, -1, 0], [0, 1, 0, 0], [1, 0, 0, FR_X1]]))
    return on_bed(tf(frame_asm(1), [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, FR_X1]]))


# ═════════════════ 막대 ═════════════════
@lru_cache(None)
def lens2d():
    """핀 단면((축 방향, 앞뒤)): 두 원호(반지름 LENS_RHO)가 만든 볼록 렌즈를 앞뒤 PIN_HL 에서 자름. 가운데 (0, 0)"""
    a = Point(-LENS_D, 0).buffer(LENS_RHO, 360)
    b = Point(LENS_D, 0).buffer(LENS_RHO, 360)
    return a.intersection(b).intersection(box(-PIN_R, -PIN_HL, PIN_R, PIN_HL))


def pin_prism(xb, zc, y0, y1):
    """렌즈 단면 핀(세로 기둥, 높이 y0 ~ y1)"""
    return tf(K.prism(lens2d(), y0, y1), [[1, 0, 0, xb], [0, 0, 1, 0], [0, -1, 0, zc]])


@lru_cache(None)
def bar_local():
    """막대 + 핀(조립 자리, 막대가 가운데 있을 때)"""
    m = bx(-BAR_HL, BAR_HL, BAR_Y0, BAR_Y1, ZA - BAR_HZ, ZA + BAR_HZ)
    m = m - bx(-NOTCH, NOTCH, BAR_Y0 - 1.0, BR_Y0, ZA - BAR_HZ - 1.0, ZA + BAR_HZ + 1.0)
    return m + pin_prism(0.0, ZA, PIN_Y0, BR_Y0 + 0.5)


def bar_asm(xb=0.0, dy=0.0, dz=0.0):
    return bar_local().translate((xb, dy, dz))


def pin_asm(xb=0.0, dy=0.0, dz=0.0):
    return pin_prism(xb, ZA + dz, PIN_Y0 + dy, BR_Y0 + dy)


def bar_print():
    """막대 윗면을 바닥에 놓음(핀이 위로 섬)"""
    return on_bed(tf(bar_local(), [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, BAR_Y1]]))


# ═════════════════ 손잡이 ═════════════════
@lru_cache(None)
def crank_local():
    """손잡이(원통 좌표): 허브 + 팔 + 끝 돋을 − 육각 구멍 − 꼬치 구멍"""
    m = K.prism(circ(CR_HUB_R, 96), CR_X0, CR_X1)
    m = m + K.prism(K.stadium((0, 0), (KNOB_R - 1.0, 0), 2 * PAD_R - 1.0), CR_ARM_X0, CR_X1)
    m = m + K.prism(circ(PAD_R, 64, KNOB_R, 0), CR_ARM_X0, CR_X1)
    m = m - K.prism(K.hex_shape(0, 0, HEX_AF + HEX_CLR), CR_X0 - 1.0, CR_X1 - CR_WALL)
    m = m - K.prism(K.fit_hole(), CR_X1 - CR_WALL - 1.0, CR_X1 + 1.0)      # 함께 도는 고정 꼬치가 꼭 끼어 손잡이 바깥 끝을 잡음
    m = m - K.prism(K.fit_hole(KNOB_R, 0), CR_X1 - KNOB_DEPTH, CR_X1 + 1.0)
    return m


def crank_asm(psi=0.0, dx=0.0):
    return to_asm(crank_local(), psi, dx)


def crank_print():
    return tf(crank_local(), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, CR_X1]])


def knob_asm(psi=0.0):
    m = mf.Manifold.cylinder(KNOB_LEN, K.SKEWER_D / 2, K.SKEWER_D / 2, 32).translate((KNOB_R, 0, CR_X1 - KNOB_DEPTH))
    return to_asm(m, psi)


def knob_tip_zone(psi=0.0):
    """손가락 자리: 손잡이 꼬치 끝 15 mm 를 감싼 지름 16 원기둥"""
    m = mf.Manifold.cylinder(15.0, 8.0, 8.0, 48).translate((KNOB_R, 0, CR_X1 - KNOB_DEPTH + KNOB_LEN - 15.0))
    return to_asm(m, psi)


def ret_skewer():
    m = mf.Manifold.cylinder(RET_LEN, K.SKEWER_D / 2, K.SKEWER_D / 2, 32).translate((0, 0, HEX_X1 - RET_DEPTH))
    return to_asm(m)


def ring_asm():
    m = mf.Manifold.cylinder(RING_T, K.RING_OD / 2, K.RING_OD / 2, 48) - mf.Manifold.cylinder(RING_T + 2, K.RING_D / 2, K.RING_D / 2, 48).translate((0, 0, -1))
    return to_asm(m.translate((0, 0, RING_X0)))


# ═════════════════ 무대·꼬치 ═════════════════
def fr_skewer(h):
    x, y = K.hole(h)
    return cyl_z(x, y, -K.BOARD_T - SK_BACK, SK_FR - K.BOARD_T - SK_BACK, K.SKEWER_D / 2, 32)


@lru_cache(None)
def statics():
    board = bx(-115, 115, 3, 173, -K.BOARD_T, 0)
    for h in HOLE_L + HOLE_R:
        x, y = K.hole(h)
        board = board - cyl_z(x, y, -7, 1, K.FIT_D / 2)
    S = dict(board=board, base=bx(-120, 120, 0, K.BASE_TOP, -33, 63), frameL=frame_asm(-1), frameR=frame_asm(1),
             ret=ret_skewer(), ring=ring_asm())
    for h in HOLE_L + HOLE_R:
        S["sk" + h] = fr_skewer(h)
    return S


KO = dict(drum="원통 몸", ringB="원통 고리", bar="막대", crank="손잡이", knob="손잡이 꼬치", board="뒤판", base="바닥판",
          frameL="왼쪽 받침틀", frameR="오른쪽 받침틀", ret="손잡이 고정 꼬치", ring="멈춤 고리",
          **{"sk" + h: f"{h} 꼬치" for h in HOLE_L + HOLE_R})


# ═════════════════ 움직임: 실제 홈 입체를 잘라 핀이 갈 수 있는 자리 ═════════════════
SLICE = [[0, 0, 1, XA], [0, -1, 0, -ZA], [1, 0, 0, YA]]     # 원통 좌표 → (X, −Z, Y): 높이 Y 로 자름
LEVELS = (84.85, 85.3, 85.8, 86.3, 86.8, 87.2, 87.45)


@lru_cache(None)
def groove_solid(dxA=0.0, dxB=0.0, rotB=0.0):
    """홈을 이루는 실제 부품 조각(원통 몸의 띠·컵, 원통 고리의 띠). 축 방향으로 밀린 자리, 고리가 허브 둘레에서 논 각"""
    a = band_A().translate((0, 0, dxA))
    b = ring_B_band().rotate((0, 0, rotB)).translate((0, 0, dxB))
    return a, b


def _free(sec, x0, zc):
    """자른 면(평면, (X, −Z))에서 렌즈 핀 가운데가 z = zc 줄 위에서 갈 수 있는 x 구간(x0 가 든 것).
    실제 렌즈 단면을 옮겨 가며 벽 단면과 닿는지 보고, 닿기 시작하는 자리를 반씩 좁혀 찾음(0.00001 mm)"""
    S = sec.intersection(box(-18, -zc - 9, 18, -zc + 9))
    if S.is_empty:
        return -18.0, 18.0
    P = prep(S)
    L0 = lens2d()

    def hit(x):
        return P.intersects(affinity.translate(L0, x, -zc))
    if hit(x0):
        return None
    out = []
    for sg in (-1, 1):
        a, b = x0, None
        x = x0
        while abs(x - x0) < 12.0:
            x += sg * 0.2
            if hit(x):
                b = x
                break
            a = x
        if b is None:
            out.append(sg * 18.0)
            continue
        for _ in range(15):
            mid = (a + b) / 2
            if hit(mid):
                b = mid
            else:
                a = mid
        out.append(a)
    return out[0], out[1]


@lru_cache(None)
def interval_table(dxA=0.0, dxB=0.0, rotB=0.0, dz=0.0, dy=0.0, step=1):
    """원통 각 ψ(도, step 마다) → 핀 가운데가 갈 수 있는 막대 자리 (lo, hi). 실제 입체를 높이마다 잘라 잼"""
    a, b = groove_solid(dxA, dxB, rotB)
    out = {}
    for p in range(0, 360, step):
        sec = []
        for part in (a, b):
            sl = tf(part.rotate((0, 0, float(p))), SLICE)
            sec.append(sl)
        lo, hi = -18.0, 18.0
        x0 = AMP * tri(p * DEG)
        bad = False
        for yl in LEVELS:
            if yl < PIN_Y0 + dy + 0.03:
                continue
            g = unary_union([K.D.man_slice(s, yl) for s in sec])
            iv = _free(g, x0, ZA + dz)
            if iv is None:
                bad = True
                break
            lo, hi = max(lo, iv[0]), min(hi, iv[1])
        out[p] = (lo, hi) if not bad and lo <= hi else None
    return out


def simulate(table, direction=1, revs=3, start=0, step=1, x_init=None):
    """막대 자리를 이어 따라감: 핀은 벽이 밀 때만 움직임(막대는 마찰로 제자리)"""
    lo, hi = table[start]
    x = (lo + hi) / 2 if x_init is None else x_init
    out = []
    for k in range(0, revs * 360 // step + 1):
        p = (start + direction * k * step) % 360
        iv = table[p]
        if iv is None:
            return None
        x = min(max(x, iv[0]), iv[1])
        out.append((k * step, p, x))
    return out


def x_of(psi_deg, direction=1):
    """손잡이를 direction 쪽으로 계속 돌릴 때 원통 각 ψ 에서의 막대 자리(두 번째 바퀴)"""
    tab = interval_table()
    run = _run(direction)
    p = int(round(psi_deg)) % 360
    return run[p]


@lru_cache(None)
def _run(direction):
    sim = simulate(interval_table(), direction, revs=2)
    d = {}
    for k, p, x in sim:
        if k >= 360:
            d[p] = x
    return d


def dead_angle(table, psi0, direction=1):
    """direction 쪽으로 돌리다 ψ0 에서 거꾸로 돌릴 때, 막대가 움직이기 시작할 때까지 원통이 헛도는 각(도)"""
    sim = simulate(table, direction, revs=2, start=psi0)
    x0 = sim[-1][2]
    back = simulate(table, -direction, revs=1, start=psi0, x_init=x0)
    for k, p, x in back:
        if abs(x - x0) > 0.005:
            return k
    return 360


@lru_cache(None)
def motion_stats():
    tab = interval_table()
    f = simulate(tab, 1, 3)
    b = simulate(tab, -1, 3)
    xs = [x for k, p, x in f if k >= 360]
    rev_drift = max(abs(f[k][2] - f[k + 360][2]) for k in range(360, 720))
    xsb = [x for k, p, x in b if k >= 360]
    stroke = max(xs) - min(xs)
    stroke_b = max(xsb) - min(xsb)
    # 등속: 곧은 반 바퀴(꼭짓점에서 20° 넘게 떨어진 곳)에서 1° 마다 움직인 양
    rise = [abs(_run(1)[(p + 1) % 360] - _run(1)[p]) for p in list(range(30, 160)) + list(range(210, 340))]
    lam_r = 2 * AMP / 180
    return dict(stroke=stroke, stroke_b=stroke_b, drift=rev_drift, vmin=min(rise), vmax=max(rise), v_design=lam_r,
                xmin=min(xs), xmax=max(xs))


# ═════════════════ 힘: 압력각, 막대가 안내에서 끼는지 ═════════════════
def contact_angles(direction=1):
    """한 바퀴 동안 벽이 핀을 미는 곳의 압력각(벽이 미는 방향과 막대가 움직이는 방향 사이, 도): 자른 면에서 핀 가운데와 가장 가까운 벽 점으로 잼"""
    tab = interval_table()
    a, b = groove_solid()
    run = _run(direction)
    out = []
    for p in range(360):
        x = run[p]
        iv = tab[p]
        if not (abs(x - iv[0]) < 1e-6 or abs(x - iv[1]) < 1e-6):
            continue
        secs = [tf(part.rotate((0, 0, float(p))), SLICE) for part in (a, b)]
        best = None
        lens = affinity.translate(lens2d(), x, -ZA)
        for yl in LEVELS:
            g = unary_union([K.D.man_slice(s, yl) for s in secs]).intersection(box(-18, -ZA - 9, 18, -ZA + 9))
            if g.is_empty:
                continue
            q, pl = nearest_points(g, lens)
            d = q.distance(pl)
            if best is None or d < best[0]:
                # 닿는 곳에서 렌즈 면에 수직인 방향 = 그 옆면 원호의 가운데에서 닿는 점으로
                cx = x - LENS_D if pl.x > x else x + LENS_D
                best = (d, pl.x - cx, pl.y + ZA, yl)
        if best is None or best[0] > 0.02:
            continue
        _, nx, nz, yl = best
        out.append((p, math.degrees(math.atan2(abs(nz), abs(nx))), yl))
    return out


def bar_margin(mu, phi, yc):
    """벽이 핀을 미는 힘 1 당 막대를 움직이는 데 남는 힘(0 이하면 끼임). 같은 마찰 계수를 홈 벽과 안내에 씀.
    핀에 걸리는 힘: 벽에 수직(압력각 φ) + 벽을 따라 미끄럼 마찰. 막대는 두 안내(네모 구멍)의 안쪽 끝에서 받친다고 봄(팔이 가장 짧은 쪽).
    앞뒤로 미는 힘은 두 안내가 함께 받고, 핀이 미는 높이가 안내 가운데 높이와 다르면 생기는 돌림힘은 두 안내가 위·아래로 반대로 눌러 받음"""
    Px = math.cos(phi) - mu * math.sin(phi)
    Pz = math.sin(phi) + mu * math.cos(phi)
    a = FR_X0
    dyc = abs(BAR_YC - yc)
    Sz, Sy = abs(Pz), 0.0
    for _ in range(60):
        tot = Sz + Sy
        Sz = max(abs(Pz), (abs(Pz) * AMP + mu * tot * BAR_HZ) / a)
        Sy = dyc * (abs(Px) + mu * Sz) / a
    return Px - mu * (Sz + Sy)


def lock_mu(phi, yc_list=(PIN_Y0, (PIN_Y0 + YA + R) / 2, YA + R)):
    """잠기기 시작하는 마찰 계수(압력각 φ, 핀이 미는 높이 가운데 가장 나쁜 것)"""
    lo, hi = 0.01, 3.0
    for _ in range(50):
        mid = (lo + hi) / 2
        if min(bar_margin(mid, phi, yc) for yc in yc_list) > 0:
            lo = mid
        else:
            hi = mid
    return lo


def lam_max():
    """핀이 벽에 닿는 가장 작은 반지름(핀 끝)에서 홈이 기운 각 — 가장 큼"""
    return math.atan(2 * AMP / (math.pi * (PIN_Y0 - YA)))


def stair_phi(phi_smooth):
    """원통 두 조각을 세워 뽑으면 홈 벽(층과 거의 나란한 면이 기운 각 λ 로 오름)이 층 계단이 됨.
    계단 모서리 사이 거리 s = 층 높이 ÷ sin λ. 핀 옆면(굽은 반지름 LENS_RHO)은 늘 계단 모서리에 얹혀 구르고,
    두 모서리에 함께 얹힐 때 미는 방향이 매끈한 벽의 압력각에서 ±asin(s ÷ 2ρ) 만큼 흔들림 → 가장 나쁜 압력각"""
    lam = lam_max()
    s = LAYER / math.sin(lam)
    return max(phi_smooth * DEG, lam) + math.asin(s / (2 * LENS_RHO))


@lru_cache(None)
def force_summary():
    ang = contact_angles(1) + contact_angles(-1)
    near = [a for p, a, _ in ang if min(abs(p - 0), abs(p - 180), abs(p - 360)) <= 15]
    far = [a for p, a, _ in ang if min(abs(p - 0), abs(p - 180), abs(p - 360)) > 15]
    phi_far = max(far)
    phi_near = max(near) if near else phi_far
    ps = stair_phi(max(phi_far, phi_near))
    # 견줌: 둥근 핀(반지름 PIN_R)이었다면 같은 식으로
    ps_round = max(max(phi_far, phi_near) * DEG, lam_max()) + math.asin(LAYER / math.sin(lam_max()) / (2 * PIN_R))
    return dict(n=len(ang), phi_far=phi_far, phi_near=phi_near, mu_far=lock_mu(phi_far * DEG), mu_near=lock_mu(phi_near * DEG),
                mu_stair=lock_mu(ps), phi_stair=math.degrees(ps), mu_round=lock_mu(ps_round), phi_round=math.degrees(ps_round))


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="106-drum.stl", label="원통 몸(왼쪽 홈 벽 + 홈 바닥 + 굴대, 한 몸)", count=1, make=drum_print,
         pose="왼쪽 끝 면(바퀴살처럼 창이 뚫린 판)을 바닥에 놓고 굴대가 위로 서게 뽑아요. 홈 벽이 위를 보고 끝 구멍 천장은 원뿔이라 서포트(출력할 때 허공을 받쳐 주는 가는 기둥)가 필요 없어요"),
    dict(file="106-ring.stl", label="원통 고리(오른쪽 홈 벽)", count=1, make=ring_print,
         pose="오른쪽 판을 바닥에 놓고 지그재그 벽이 위를 보게 뽑아요. 서포트 필요 없음"),
    dict(file="106-frame-left.stl", label="왼쪽 받침틀(짧은 굴대 + 막대 안내)", count=1, make=lambda: frame_print(-1),
         pose="판의 바깥 면을 바닥에 놓고 짧은 굴대가 위로 서게 뽑아요. 꼬치 구멍은 끝이 뾰족한 눈물 모양이라 서포트 필요 없음"),
    dict(file="106-frame-right.stl", label="오른쪽 받침틀(굴대 구멍 + 막대 안내)", count=1, make=lambda: frame_print(1),
         pose="판의 바깥 면을 바닥에 놓고 돋을 관이 위로 서게 뽑아요. 서포트 필요 없음"),
    dict(file="106-bar.stl", label="막대(핀 한 몸)", count=1, make=bar_print,
         pose="막대 윗면을 바닥에 놓고 핀이 위로 서게 뽑아요. 서포트 필요 없음"),
    dict(file="106-crank.stl", label="손잡이(크랭크)", count=1, make=crank_print,
         pose="바깥 면을 바닥에 놓고 육각 구멍이 위로 열리게 뽑아요. 서포트 필요 없음"),
]
SKEWERS = [
    dict(len=SK_FR, count=4, use=f"받침틀 고정(뒤판의 {HOLE_L[0]}·{HOLE_L[1]}·{HOLE_R[0]}·{HOLE_R[1]} 에서 받침틀 속까지)", at=list(HOLE_L + HOLE_R)),
    dict(len=RET_LEN, count=1, use="손잡이 고정(굴대 끝 구멍에 꽂고 멈춤 고리)", at=[]),
    dict(len=KNOB_LEN, count=1, use="손잡이 꼬치(손잡이 끝 구멍에 꽂음)", at=[]),
]
RINGS = {2: 1, 4: 0}
BUY = []


@lru_cache(None)
def dead_numbers():
    """방향을 바꿀 때 원통이 헛도는 각: 부품이 제자리일 때와, 원통 몸이 왼쪽 끝(손잡이가 받침틀에 닿음)·고리가 오른쪽 끝(돋을 관에 닿음)까지
    밀리고 고리가 허브 둘레에서 논 가장 나쁜 때"""
    nom = interval_table()
    rb = d_play()
    wide = interval_table(-CRG, AXR, rb)
    pts = (90, 0, 180, 45, 270)
    n = max(dead_angle(nom, p, d) for p in pts for d in (1, -1))
    w = max(dead_angle(wide, p, d) for p in pts for d in (1, -1))
    return n, w


@lru_cache(None)
def d_play():
    """원통 고리가 원통 몸 둘레에서 돌 수 있는 각(도): 실제 고리 입체를 조금씩 돌려 원통 몸 입체와 닿을 때까지(양쪽 중 큰 것)"""
    A = drum_A()
    best = 0.0
    for sg in (1, -1):
        lo, hi = 0.0, 10.0
        for _ in range(24):
            mid = (lo + hi) / 2
            if vol(ring_B().rotate((0, 0, sg * mid)) ^ A) > 1e-5:
                hi = mid
            else:
                lo = mid
        best = max(best, lo)
    return best


_DEAD_N, _DEAD_W = dead_numbers()
_MS = motion_stats()

GUIDE = dict(
    principle="원통 캠은 돌면서 다른 부품을 밀어 움직이는 원통이에요. 가로로 누운 원통 겉에 홈(파인 길)이 한 바퀴 빙 돌아 닫혀 있어요. "
              f"홈은 반 바퀴 동안 비스듬히 곧게 왼쪽 끝에서 오른쪽 끝까지 {2 * AMP:g} mm 가고, 나머지 반 바퀴는 같은 기울기로 왼쪽 끝까지 돌아와요(펼치면 세모 물결). "
              "막대에 달린 핀이 원통 맨 위에서 이 홈에 들어 있어요. 손잡이로 원통을 돌리면 홈 벽이 핀을 옆으로 밀어서, 막대가 같은 빠르기로 오른쪽으로 갔다가 같은 빠르기로 돌아와요. 이것을 「등속 왕복」이라고 해요. "
              "막대는 두 받침틀(원통과 막대를 받치는 두 판)의 네모 구멍에 끼워져 좌우로만 움직여요.",
    steps=[
        f"꼬치를 잘라요. {SK_FR} mm 4개(받침틀), {RET_LEN} mm 1개(손잡이 고정), {KNOB_LEN} mm 1개(손잡이)예요. 자른 끝은 사포로 다듬어요. 무대는 똑바로 세워 둬요.",
        "원통 몸 가운데의 굵은 기둥(허브) 위쪽에 작은 돌기가 하나 있고, 원통 고리의 가운데 구멍에는 거기 맞는 홈이 있어요. "
        "홈을 돌기에 맞추고, 원통 몸의 굴대(부품과 한 몸인 굵은 축) 쪽에서 고리를 끝까지 밀어 끼워요. 두 조각 사이에 지그재그 홈이 생겨요.",
        "막대를 핀이 아래로 가게 들고, 핀을 원통 맨 위의 홈에 넣어 막대를 원통 위에 얹어요. 핀은 앞뒤로 길쭉해요. 막대 가운데의 파인 곳이 원통 위를 넘어가요.",
        "왼쪽 받침틀의 짧은 굴대를 원통 몸 왼쪽 끝의 구멍에 꽂으면서, 막대 왼쪽 끝을 받침틀의 네모 구멍에 끼워요.",
        "오른쪽 받침틀의 둥근 구멍을 원통 몸의 긴 굴대에 끼우면서, 막대 오른쪽 끝을 네모 구멍에 끼워요.",
        f"두 받침틀을 함께 잡고 뒤판 앞면에 대어, 꼬치 구멍을 {HOLE_L[0]}·{HOLE_L[1]}·{HOLE_R[0]}·{HOLE_R[1]} 구멍에 맞춰요. {SK_FR} mm 꼬치 4개를 뒤에서 받침틀 속 끝까지 밀어 넣어요. 꼬치가 뒤로 2 mm 남아요.",
        f"원통을 오른쪽으로 끝까지 밀어 둬요. 손잡이의 육각(여섯 모) 구멍을 굴대 끝의 육각에 끼우고, 손잡이와 오른쪽 받침틀 사이에 종이 한 장을 끼운 채 손잡이를 받침틀 쪽으로 밀어요. "
        f"{RET_LEN} mm 꼬치를 손잡이 가운데 구멍으로 넣어 굴대 끝 구멍 바닥까지 꽂고, 2 mm 멈춤 고리를 손잡이에 꼭 붙여 끼운 뒤 종이를 빼요. 이렇게 하면 원통이 옆으로 거의 놀지 않아요.",
        f"{KNOB_LEN} mm 꼬치를 손잡이 끝 구멍에 바닥까지 꽂아요. 8 mm 가 들어가요. 이것이 손잡이 꼬치예요.",
        f"손잡이를 천천히 돌려요. 원통이 한 바퀴 돌 때 막대가 오른쪽으로 갔다가 같은 빠르기로 돌아와요. 반대로 돌려도 똑같이 움직여요. "
        f"방향을 바꾸면 처음 {_DEAD_W:.0f}도쯤은 막대가 가만히 있어요. 핀과 홈 사이 틈 때문이에요.",
    ],
    ask=[
        "원통이 한 바퀴 돌 때 막대는 몇 번 갔다 오나요? 홈이 한 바퀴에 지그재그를 두 번 하면 어떻게 될까요?",
        "손으로 막대를 밀어서 원통을 돌릴 수 있을까요? 홈이 아주 눕게(원통 둘레를 따라 거의 옆으로) 나 있다는 것을 생각해 봐요.",
    ],
    simplify=[
        f"원통 반지름 {R:g} mm, 홈 깊이 {DEPTH:g} mm, 홈 가운데 선이 가운데에서 좌우로 {AMP:g} mm 씩 가는 것(행정, 곧 막대가 오가는 거리 {2 * AMP:g} mm)은 모델(책의 기계를 본뜬 3D 설계)과 같아요. "
        f"원통 폭은 모델 {M_WIDTH:g} mm 를 {2 * HW:g} mm 로 키워 홈 양옆 벽에 살을 남겼어요.",
        f"모델의 핀은 지름 {2 * M_PIN_R:g} mm 인 둥근 핀이에요. 여기서는 폭 {2 * PIN_W:.1f} mm, 앞뒤 길이 {2 * PIN_HL:g} mm 인 길쭉한 볼록 렌즈 모양으로 했어요. "
        "원통을 세워 뽑으면 홈 벽이 아주 얕은 층 계단이 되는데, 둥근 핀은 계단 모서리를 넘을 때마다 미는 방향이 크게 흔들려 끼기 쉬워요. 옆면이 완만하게 굽은 렌즈 핀은 덜 흔들려요. 핀이 서서 뽑히면 층 사이가 약해지기 쉬운데, 핀을 굵게 해서 튼튼해요.",
        "원통을 홈을 따라 두 조각(원통 몸, 원통 고리)으로 나눴어요. 통째로 세워 뽑으면 홈의 한쪽 벽이 허공에 뜬 천장이 되어 서포트가 필요하거나, 45도로 기울여야 해요. "
        "기운 벽은 핀을 홈 밖으로 밀어 올려 막대가 안내에서 끼기 쉬워요. 두 조각으로 나누면 두 벽 모두 위를 보게 뽑혀 축에 곧게 선 면이 돼요. 고리는 허브 돌기에 맞춰 한 자리로만 끼워지고 거의 돌지 않아요.",
        f"모델의 천장과 걸이 둘 대신 뒤판에 꽂는 받침틀 둘(모델 축받이 자리와 같은, 가운데에서 좌우로 {M_BEAR_X:g} mm 인 곳)이 원통 축받이와 막대 안내를 함께 해요. 원통 축받이는 원본 판화(나무판에 새겨 찍은 옛 그림)에 없어서 모델에서도 보충한 것이에요. "
        "원통이 옆으로 노는 만큼 방향을 바꿀 때 헛도는 각이 커져서, 오른쪽 받침틀 하나가 원통을 붙잡게 했어요(안쪽은 허브 끝, 바깥쪽은 손잡이).",
        f"원통 축을 모델보다 앞으로 옮겼어요(뒤판에서 {M_Z_AXIS:g} mm 에서 {ZA:g} mm). 손잡이 꼬치가 돌 때 뒤판과 손가락 자리(12 mm)를 남기고, 꼬치 끝이 뒤판에서 60 mm 안에 들게 하려는 거예요. 높이 {YA:g} mm 는 모델과 같아요.",
        f"모델의 막대는 원통 위 {M_BAR_Y - YA - R:g} mm 높이에 있는 가는 막대이고 팔이 내려와 핀을 들어요. 여기서는 막대를 원통 바로 위로 내리고 굵게(높이 {BAR_Y1 - BAR_Y0:g} mm, 폭 {2 * BAR_HZ:g} mm) 하고, 가운데 밑을 파서 원통을 넘게 했어요. "
        "핀이 홈 벽에 밀리는 높이와 막대가 안내에 받쳐지는 높이를 같게 해야, 원통이 핀을 앞뒤로 끄는 마찰에 막대가 비틀리거나 기울어 안내에서 끼지 않아요.",
        f"홈의 꼭짓점(방향이 바뀌는 곳)은 모델처럼 뾰족하게 두었어요. 홈이 원통 둘레를 따라 아주 눕게 나 있어서(기운 각 약 {math.degrees(LAM_MID):.0f}도) 꼭짓점의 벽은 거의 곧게 이어지고, 핀이 꼭짓점에서도 끼지 않아요. "
        "둥글리지 않았으니 꼭짓점에서 따로 쉬는 각은 없고, 쉬는 것은 핀과 홈 사이 틈 때문뿐이에요.",
        f"핀과 홈 사이에 한쪽 {CLR:g} mm(종이 세 장 두께쯤) 틈을 두었어요. 그래서 막대가 오가는 거리는 {2 * AMP:g} mm 보다 짧은 {_MS['stroke']:.1f} mm 이고(틈과 렌즈 핀의 모양 때문이에요), 방향을 바꿀 때 원통이 {_DEAD_N:.0f}~{_DEAD_W:.0f}도 헛돌아요(원통 고리가 허브에서 조금 노는 것과 원통이 옆으로 조금 밀리는 것도 더해져요). "
        f"홈이 눕게 나 있어서 작은 틈도 큰 각이 돼요(원통 둘레를 1도 돌 때 막대는 {2 * AMP / 180:.3f} mm 만 가요).",
        "모델에는 손잡이가 없어서 원통 굴대 오른쪽 끝에 손잡이(크랭크)를 육각으로 끼우고, 꼬치와 멈춤 고리로 빠지지 않게 했어요.",
    ],
    note=f"모두 받침(서포트) 없이 뽑아요. 원통 몸과 원통 고리는 홈 벽이 위를 보게 세워 뽑기 때문에 벽이 층 계단처럼 돼요. 층 높이(한 층의 두께)를 {LAYER:g} mm 로 얇게 하고 벽을 3겹 이상으로 해요. "
         "다 뽑으면 홈 벽과 핀 옆을 고운 사포로 문지르고 연필심 가루를 조금 묻히면 잘 미끄러져요. 원통 몸은 높이가 60 mm 넘게 가늘게 서니 브림(바닥에 넓게 깔리는 얇은 테두리)을 켜요. "
         "막대가 뻑뻑하면 네모 구멍 안쪽을 사포로 다듬어요. 고리가 허브에 안 들어가면 돌기 옆면을 사포로 살짝 다듬어요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 도우미 ═════════════════
def overhang_layers(m, dz=0.3, allow=1.0):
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


def _modulus(g):
    """단면의 굽힘 단면 계수 Z = I / c 의 최솟값(굽히는 방향을 15° 씩 돌려 가며). 단위 mm³"""
    g = affinity.translate(g, -g.centroid.x, -g.centroid.y)
    best = 1e9
    for a in range(0, 180, 15):
        r = affinity.rotate(g, a, origin=(0, 0))
        I = 0.0
        for p in geoms(r):
            p = orient(p)
            for ring in [p.exterior] + list(p.interiors):
                c = list(ring.coords)
                for (x0, y0), (x1, y1) in zip(c, c[1:]):
                    I += (x0 * y1 - x1 * y0) * (y0 * y0 + y0 * y1 + y1 * y1) / 12.0
        best = min(best, I / max(abs(r.bounds[1]), abs(r.bounds[3])))
    return best


def shaft_stress():
    """손잡이 꼬치 끝을 옆으로 HAND_N 밀 때: 오른쪽 받침틀 바깥 면에서 육각 끝까지 0.1 mm 마다 원통 몸을 실제로 잘라 굽힘 응력(층 사이)"""
    tip = CR_X1 - KNOB_DEPTH + KNOB_LEN
    best = None
    w = FR_X1
    while w <= HEX_X1 - 0.5:
        s = K.D.man_slice(drum_A(), w)
        z = _modulus(s)
        sig = HAND_N * (tip - w) / z
        if best is None or sig > best["sigma"]:
            best = dict(sigma=sig, w=w, Z=z, arm=tip - w)
        w += 0.1
    return best


def pin_load():
    """핀에 걸리는 가장 큰 힘(N): 막대를 붙잡고 손잡이를 10 N 으로 돌릴 때(마찰 0.3 이 가장 큰 힘), 막대를 손으로 10 N 밀 때"""
    lam = LAM_MID
    T = HAND_N * KNOB_R
    rc = R - DEPTH / 2
    n_crank = T / (rc * (math.sin(lam) + 0.3 * math.cos(lam)))
    n_push = HAND_N / math.cos(lam)
    return max(n_crank, n_push), n_crank, n_push


def pin_stress():
    N, nc, npush = pin_load()
    s = K.D.man_slice(tf(bar_local(), [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]), -(PIN_Y0 + 1.0))
    s = s.intersection(box(-PIN_R - 1, ZA - PIN_HL - 1, PIN_R + 1, ZA + PIN_HL + 1))
    z = _modulus(s)
    arm = BR_Y0 - PIN_Y0
    return dict(sigma=N * arm / z, N=N, nc=nc, npush=npush, Z=z, arm=arm, d=s.bounds[2] - s.bounds[0])


def stub_stress():
    """손잡이를 옆으로 10 N 밀 때 왼쪽 짧은 굴대(세워 뽑음)에 걸리는 힘과 응력"""
    tip = CR_X1 - KNOB_DEPTH + KNOB_LEN
    xr, xl = bearing_x()
    Rl = HAND_N * (tip - xr) / (xr - xl)
    s = K.D.man_slice(tf(frame_asm(-1), [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, -(-HW - AXL + 0.3)]]), 0.0)
    s = s.intersection(box(YA - STUB_R - 1, ZA - STUB_R - 1, YA + STUB_R + 1, ZA + STUB_R + 1))
    z = _modulus(s)
    arm = xl - (-HW - AXL)
    return dict(sigma=Rl * arm / z, R=Rl, Z=z)


def bearing_x():
    """원통 굴대를 받치는 두 곳의 가운데 x: 오른쪽(돋을 관 + 판 속 굴대), 왼쪽(짧은 굴대가 끝 구멍에 든 길이)"""
    return (WEB1 + AXR + FR_X1) / 2, (-HW + STUB_X1) / 2


def _sec(g):
    """단면 넓이·도심·도심 둘레 2차 모멘트(Ix = ∫(v−cv)², Iy = ∫(u−cu)²)·가장 먼 거리"""
    c = g.centroid
    gg = affinity.translate(g, -c.x, -c.y)
    Ix = Iy = 0.0
    for p in geoms(gg):
        p = orient(p)
        for ring in [p.exterior] + list(p.interiors):
            q = list(ring.coords)
            for (x0, y0), (x1, y1) in zip(q, q[1:]):
                cr = x0 * y1 - x1 * y0
                Ix += cr * (y0 * y0 + y0 * y1 + y1 * y1) / 12.0
                Iy += cr * (x0 * x0 + x0 * x1 + x1 * x1) / 12.0
    b = gg.bounds
    return dict(A=g.area, cu=c.x, cv=c.y, Ix=Ix, Iy=Iy, du=max(-b[0], b[2]), dv=max(-b[1], b[3]))


def frame_load():
    """손잡이 꼬치 끝을 HAND_N 으로 위아래·앞뒤·옆(축 방향)으로 밀 때 오른쪽 받침틀이 굴대 자리(x = 받침 가운데, 원통 축)에서 받는 힘(Fx, Fy, Fz) 경우들.
    원통은 단단한 막대로, 두 받침(오른쪽 판·왼쪽 짧은 굴대)이 받는다고 봄. 축 방향 힘은 오른쪽 받침틀이 다 받음(원통을 붙잡는 곳)"""
    tip = CR_X1 - KNOB_DEPTH + KNOB_LEN
    xr, xl = bearing_x()
    rr = HAND_N * (tip - xl) / (xr - xl)                 # 옆으로 밀 때 오른쪽 받침 힘
    rm = HAND_N * KNOB_R / (xr - xl)                     # 축 방향으로 밀 때 손잡이 팔 때문에 생기는 받침 힘
    cases = []
    for s in (1, -1):
        cases += [(0.0, s * rr, 0.0), (0.0, 0.0, s * rr), (s * HAND_N, s * rm, 0.0), (s * HAND_N, 0.0, s * rm), (s * HAND_N, 0.0, -s * rm)]
    return rr, rm, xr, cases


def frame_stress():
    """오른쪽 받침틀: (1) 뒤판 바로 앞(z = 0.5)에서 판을 실제로 자른 단면의 응력(누름·굽힘 두 방향·비틂),
    (2) 받침틀 꼬치 두 개: 판이 뒤판 위에서 모서리를 받침점으로 넘어지려 할 때 꼬치를 당기는 힘, 옆(축 방향)으로 넘어지려 할 때 꼬치 굽힘,
    (3) 받침틀이 굽어 원통 축이 밀리는 양(판을 뒤판에 박힌 외팔 보로)"""
    rr, rm, xb, cases = frame_load()
    g = K.D.man_slice(frame_asm(1), 0.5)                 # (x, y)
    p = _sec(g)
    (_, y0s), (_, y1s) = K.hole(HOLE_R[0]), K.hole(HOLE_R[1])
    zs = ZA - 0.5
    A_sk = math.pi * (K.SKEWER_D / 2) ** 2
    Z_sk = math.pi * K.SKEWER_D ** 3 / 32
    b0, b1 = g.bounds[2] - g.bounds[0], g.bounds[3] - g.bounds[1]
    bb, tt = max(b0, b1), min(b0, b1)
    worst = dict(sig=0.0, pull=0.0, sk_sig=0.0, tau=0.0)
    for fx, fy, fz in cases:
        mx = fy * zs - fz * (YA - p["cv"])               # x 축 둘레(위아래로 굽힘)
        my = fz * (xb - p["cu"]) - fx * zs               # y 축 둘레(옆으로 굽힘)
        tz = fx * (YA - p["cv"]) - fy * (xb - p["cu"])   # 비틂
        sig = abs(fz) / p["A"] + abs(mx) * p["dv"] / p["Ix"] + abs(my) * p["du"] / p["Iy"]
        tau = abs(tz) / ((1 / 3) * (1 - 0.63 * tt / bb) * bb * tt * tt)
        worst["sig"] = max(worst["sig"], math.sqrt(sig * sig + 3 * tau * tau))
        # 꼬치를 당기는 힘: 판이 아래 모서리(FR_Y0) 또는 위 모서리(FR_Y1)를 받침점으로 들릴 때(앞으로 당기는 힘 fz 도 더함)
        for edge, mt in ((FR_Y0, (YA - FR_Y0) * fz - ZA * fy), (FR_Y1, (FR_Y1 - YA) * fz + ZA * fy)):
            if mt <= 0:
                continue                                 # 이 모서리로는 들리지 않음(뒤판에 눌림)
            lever = [abs(y - edge) for y in (y0s, y1s)]
            worst["pull"] = max(worst["pull"], mt * max(lever) / sum(l_ * l_ for l_ in lever))
        # 옆으로 넘어지려 함(축 방향 힘): 판 두께 FT 의 모서리가 받침점 — 꼬치 둘이 굽힘으로 버팀(꼬치가 판과 뒤판 사이를 지나는 곳)
        m_side = abs(fx * ZA) + abs(fz) * FT / 2
        worst["sk_sig"] = max(worst["sk_sig"], m_side / 2 / Z_sk)
        worst["pull_side"] = max(worst.get("pull_side", 0.0), m_side / (FT / 2) / 2)
        worst["tau"] = max(worst["tau"], math.hypot(fx, fy) / 2 / A_sk + abs(tz) / (y1s - y0s) / A_sk)
    # 굽어 밀리는 양: 판(뿌리 단면)을 길이 ZA 인 외팔 보로, 끝에 옆으로 rr(가장 큰 힘), PLA 탄성 2000
    E = 2000.0
    defl = max(rr * ZA ** 3 / (3 * E * p["Ix"]), rr * ZA ** 3 / (3 * E * p["Iy"]))
    return dict(rr=rr, rm=rm, sig=worst["sig"], pull=worst["pull"], pull_side=worst["pull_side"], sk_sig=worst["sk_sig"], tau=worst["tau"],
                defl=defl, A=p["A"])


def knob_tilt():
    """손잡이 꼬치 끝이 틈 때문에 기울어 움직이는 양(mm):
    원통이 두 받침 틈(오른쪽 굴대 틈 + 왼쪽 짧은 굴대 틈)만큼 기우는 각 + 손잡이가 육각과 고정 꼬치 틈만큼 굴대 위에서 기우는 각,
    다만 손잡이 허브 끝면이 받침틀 바깥 면에 닿아 (축 방향 틈 ÷ 허브 반지름) 넘게는 못 기움. 여기에 굴대가 구멍 속에서 옆으로 밀리는 틈을 더함"""
    tip = CR_X1 - KNOB_DEPTH + KNOB_LEN
    xr, xl = bearing_x()
    a_drum = min(2 * J_GAP / (FR_X1 - WEB1 - AXR), (J_GAP + BORE_R - STUB_R) / (xr - xl))
    x_wall = CR_X1 - CR_WALL / 2
    cl = K.FIT_D - K.SKEWER_D
    ret_off = cl / 2 + cl / RET_DEPTH * (x_wall - HEX_X1)
    a_crank = min(HEX_CLR / (HEX_X1 - CR_X0), (HEX_CLR / 2 + ret_off) / (x_wall - CR_X0))
    a_face = (CRG + AXR) / CR_HUB_R
    d_free = a_drum * (tip - xr) + a_crank * (tip - CR_X0)
    d_face = a_face * (tip - CR_X0)
    disp = min(d_free, d_face) + J_GAP
    return dict(disp=disp, deg=math.degrees(min(a_drum + a_crank, a_face)), a_drum=math.degrees(a_drum), a_crank=math.degrees(a_crank),
                a_face=math.degrees(a_face), hex_len=HEX_X1 - CR_X0)


def scan_overlap_pin(step=2):
    """한 바퀴(양 방향) 실제 원통 입체와 핀의 겹친 부피(mm³) — 따라간 막대 자리에서"""
    worst, where = 0.0, ""
    for d in (1, -1):
        run = _run(d)
        for p in range(0, 360, step):
            x = run[p]
            pin = pin_asm(x)
            for nm, part in (("drum", A_asm(p)), ("ringB", B_asm(p))):
                v = vol(pin ^ part)
                if v > worst:
                    worst, where = v, f"{KO[nm]}, 원통 {p}°, {'정방향' if d > 0 else '역방향'}"
    return worst, where


def scan_gaps(step=10):
    """핀과 두 벽 사이 가장 가까운 틈(실제 입체, mm): 막대를 홈 가운데 두고 잼"""
    gs = []
    tab = interval_table()
    for p in range(0, 360, step):
        lo, hi = tab[p]
        x = (lo + hi) / 2
        pin = pin_asm(x)
        gs.append(min(pin.min_gap(A_asm(p), 2.0), pin.min_gap(B_asm(p), 2.0)))
    return min(gs), max(gs)


def all_overlap(step=15):
    S = statics()
    names_s = list(S)
    bbs = {nm: S[nm].bounding_box() for nm in names_s}

    def meet(p, q):
        return all(p[i] < q[i + 3] and q[i] < p[i + 3] for i in range(3))
    worst, where = 0.0, ""
    for p in range(0, 360, step):
        x = _run(1)[p]
        mv = dict(drum=A_asm(p), ringB=B_asm(p), bar=bar_asm(x), crank=crank_asm(p), knob=knob_asm(p))
        names = list(mv)
        bm = {k: v.bounding_box() for k, v in mv.items()}
        for i, a in enumerate(names):
            for b in names[i + 1:]:
                if not meet(bm[a], bm[b]):
                    continue
                v = vol(mv[a] ^ mv[b])
                if v > worst:
                    worst, where = v, f"{KO[a]}와 {KO[b]}, 원통 {p}°"
            for nm in names_s:
                if not meet(bm[a], bbs[nm]):
                    continue
                v = vol(mv[a] ^ S[nm])
                if v > worst:
                    worst, where = v, f"{KO[a]}와 {KO[nm]}, 원통 {p}°"
    return worst, where


def finger_gap(step=15):
    S = statics()
    worst = 99.0
    for p in range(0, 360, step):
        zone = knob_tip_zone(p)
        x = _run(1)[p]
        others = [S[k] for k in S] + [A_asm(p), B_asm(p), bar_asm(x)]
        for o in others:
            worst = min(worst, zone.min_gap(o, 13.0))
    return worst


def play_scan():
    """막대(네모 구멍 틈 0.3)와 원통(굴대 틈 0.2)이 함께 위아래·앞뒤로 비껴도 핀이 홈에서 걸리지 않음(안 끼고 홈 안에 있음)"""
    res = []
    for dz in (-0.5, 0.5):
        tab = interval_table(dz=dz, step=3)
        res.append(all(v is not None for v in tab.values()))
    for dy in (-0.5, 0.5):
        tab = interval_table(dy=dy, step=3)
        res.append(all(v is not None for v in tab.values()))
    floor = min(vol(pin_asm(_run(1)[p], dy=-0.5) ^ A_asm(p, 0)) for p in range(0, 360, 30))
    return all(res), floor


def assembly_path():
    """조립 길이 막히지 않는지(입체를 실제로 옮겨 잼)"""
    A, B = A_asm(0.0), B_asm(0.0)
    x0 = _run(1)[0]
    bar = bar_asm(x0)
    worst = 0.0
    for d in (0.5, 2.0, 5.0, 10.0, 20.0, 40.0):
        worst = max(worst, vol(B_asm(0.0, d) ^ A))                      # 고리를 굴대 쪽에서 밀어 끼움
        worst = max(worst, vol(bar_asm(x0, dy=d) ^ A), vol(bar_asm(x0, dy=d) ^ B))     # 막대를 위에서 얹음
        fl = frame_asm(-1).translate((-d, 0, 0))
        fr = frame_asm(1).translate((d, 0, 0))
        for o in (A, B, bar):
            worst = max(worst, vol(fl ^ o), vol(fr ^ o))
        worst = max(worst, vol(crank_asm(0.0, d) ^ A))
    stuck = vol(bar_asm(x0, dy=1.0) ^ frame_asm(1)) + vol(bar_asm(x0, dy=1.0) ^ frame_asm(-1))
    wrong = min(vol(K.prism(web2d(), WEB0, WEB1).rotate((0, 0, a)) ^ K.prism(hub2d(), WEB0 - 1, WEB1 + 1)) for a in (60, 90, 120, 180, 240, 300))
    return worst, stuck, wrong


# ═════════════════ 검사 ═════════════════
def check():
    rows = []
    S = statics()
    ms = motion_stats()
    fs = force_summary()
    # 1 자리
    ok_h = all(K.name_of(*K.hole(h)) == h for h in HOLE_L + HOLE_R)
    sec = K.D.man_slice(tf(frame_asm(1), [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, -FR_X]]), 0.0)
    hole = min((Polygon(r) for p in geoms(sec) for r in p.interiors), key=lambda h_: h_.centroid.distance(Point(YA, ZA)))
    hy, hz = hole.centroid.x, hole.centroid.y
    secl = K.D.man_slice(tf(frame_asm(-1), [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, -(STUB_X1 - 1.0)]]), 0.0)
    sy, sz = secl.centroid.x, secl.centroid.y
    rows.append(K.row("축 자리: 두 받침틀의 꼬치 구멍이 뒤판 구멍 위, 원통 축받이 두 곳이 한 줄(잘라서 잼)",
                      ok_h and abs(hy - YA) < 0.05 and abs(hz - ZA) < 0.05 and abs(sy - YA) < 0.05 and abs(sz - ZA) < 0.05,
                      f"받침틀 꼬치 {', '.join(HOLE_L + HOLE_R)}. 오른쪽 받침틀의 굴대 구멍 가운데 ({hy:.2f}, 뒤판에서 {hz:.2f}), 왼쪽 짧은 굴대 가운데 ({sy:.2f}, {sz:.2f}) "
                      f"= 원통 축(높이 {YA:g}, 뒤판에서 {ZA:g}). 두 축받이 사이 {FR_X0 * 2 + FT:g} mm(모델 축받이가 가운데에서 좌우로 {M_BEAR_X:g} mm 인 자리와 같음)"))
    # 2 원본과 같은 치수(실제 입체에서 잼)
    ws = []
    for t in range(0, 360, 5):
        m = tf((drum_A() + ring_B()).rotate((0, 0, -t)), [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]])
        s = K.D.man_slice(m, R - 0.5)
        seg = LineString([(-HW - 1, 0), (HW + 1, 0)]).difference(s)
        mids = [g for g in geoms(seg) if g.length > 1 and abs((g.coords[0][0] + g.coords[-1][0]) / 2) < HW - 1]
        if mids:
            g = mids[0]
            ws.append(((g.coords[0][0] + g.coords[-1][0]) / 2, abs(g.coords[-1][0] - g.coords[0][0]), t))
    cmin = min(w[0] for w in ws)
    cmax = max(w[0] for w in ws)
    wmin = min(w[1] for w in ws)
    wmax = max(w[1] for w in ws)
    rows.append(K.row("원본과 같은 홈: 반지름 25, 깊이 3.5, 홈 가운데가 좌우로 4.5 씩(행정 9), 닫힌 세모 물결(만든 입체를 원통 겉 가까이에서 잘라 잼)",
                      abs(cmin + AMP) < 0.05 and abs(cmax - AMP) < 0.05 and len(ws) == 72 and abs(RF - (R - 3.5)) < 1e-9,
                      f"원통 둘레 5도 마다 72곳에서 홈이 있고, 홈 가운데가 {cmin:.2f} ~ {cmax:+.2f} mm(모델 4.5 씩), 축 방향 홈 폭 {wmin:.2f}~{wmax:.2f} mm(핀이 벽에 닿는 쪽 폭 {2 * PIN_R:g} + 틈). "
                      f"원통 반지름 {R:g}, 홈 바닥 반지름 {RF:g}(깊이 {DEPTH:g})"))
    # 3 등속 왕복
    exp_stroke = 2 * (AMP - WG + PIN_W)        # 꼭짓점에서 안쪽 벽 끝(뾰족한 모서리)이 렌즈 핀 가운데(가장 좁은 곳)를 미는 자리
    rows.append(K.row("등속 왕복: 실제 홈을 높이마다 잘라 렌즈 핀이 갈 수 있는 자리를 구하고, 손잡이를 양 방향으로 3바퀴씩 이어 돌려 막대를 따라감",
                      abs(ms["stroke"] - exp_stroke) < 0.02 and abs(ms["stroke_b"] - ms["stroke"]) < 0.02 and ms["drift"] < 0.01
                      and ms["vmax"] - ms["vmin"] < 0.012 and abs((ms["vmax"] + ms["vmin"]) / 2 - ms["v_design"]) < 0.005,
                      f"막대가 오가는 거리 {ms['stroke']:.2f} mm(정방향), {ms['stroke_b']:.2f} mm(역방향). 모델 행정 {2 * AMP:g} 에서, 꼭짓점의 안쪽 벽 모서리가 핀 가운데(폭 {2 * PIN_W:.2f})를 미는 자리까지로 "
                      f"짐작한 {exp_stroke:.2f} 와 같아요. 둘째·셋째 바퀴 자리 차이 {ms['drift']:.4f} mm(어긋남이 쌓이지 않음). 꼭짓점에서 20도 넘게 떨어진 곧은 곳에서 원통 1도 마다 막대가 {ms['vmin']:.4f}~{ms['vmax']:.4f} mm "
                      f"(설계 {ms['v_design']:.4f}) 움직여요 = 같은 빠르기. 거꾸로 돌려도 같은 왕복"))
    # 4 헛도는 각
    rows.append(K.row("방향을 바꿀 때 헛도는 각(핀과 홈 틈, 원통이 옆으로 노는 틈, 고리가 허브 둘레에서 노는 각까지)이 학생 글과 같고 25도 이하",
                      _DEAD_W <= 25 and f"{_DEAD_W:.0f}도쯤" in GUIDE["steps"][-1],
                      f"부품이 제자리면 {_DEAD_N}도. 원통은 오른쪽 받침틀 하나가 붙잡아(안쪽 허브 끝과 돋을 관 사이 {AXR:g}, 바깥쪽 손잡이와 판 사이 {CRG:g} mm) 원통 몸이 왼쪽으로 {CRG:g}, "
                      f"고리가 오른쪽으로 {AXR:g} mm 밀리고 고리가 허브 돌기 둘레에서 {d_play():.2f}도(실제 입체를 돌려 잼) 논 가장 나쁜 때 {_DEAD_W}도. "
                      f"까닭: 홈이 둘레를 따라 눕게 나 있어서(원통 1도 에 막대 {2 * AMP / 180:.3f} mm) 틈 {2 * CLR:g} mm 를 지나는 데도 여러 도가 걸려요. 학생 글에 「{_DEAD_W:.0f}도쯤」으로 적음"))
    # 5 핀과 홈 겹침(한 바퀴 촘촘히)
    wv, wh = scan_overlap_pin(2)
    gmin, gmax = scan_gaps(10)
    rows.append(K.row("핀과 실제 홈 입체의 겹침: 양 방향 한 바퀴를 2도 마다(따라간 막대 자리), 겹친 부피 0.01 세제곱밀리미터 이하. 홈 가운데에서 핀과 벽 틈",
                      wv <= 0.01 and 0.25 <= gmin and gmax <= 0.36,
                      f"가장 큰 겹침 {wv:.4f} 세제곱밀리미터({wh}). 핀을 홈 가운데에 두면 두 벽까지 가장 가까운 틈 {gmin:.3f}~{gmax:.3f} mm(한쪽 {CLR:g} 설계)"))
    # 6 꼭짓점·안내 끼임
    mu_min = min(fs["mu_far"], fs["mu_near"], fs["mu_stair"])
    rows.append(K.row(f"안 끼임: 잠기기 시작하는 마찰 계수가 {LOCK_NEED:g}(0.5 의 1.4배) 이상 — 곧은 곳, 방향이 바뀌는 꼭짓점, 층 계단({LAYER:g} mm 층)까지",
                      mu_min >= LOCK_NEED,
                      f"자른 면에서 렌즈 핀과 벽이 닿는 곳의 압력각(벽이 미는 방향과 막대가 움직이는 방향 사이): 곧은 곳 가장 클 때 {fs['phi_far']:.1f}도, 꼭짓점 앞뒤 15도 안 {fs['phi_near']:.1f}도({fs['n']}곳). "
                      f"핀이 벽을 따라 끌리는 마찰(원통이 핀을 앞뒤로 끔)과 막대가 두 안내에 눌리는 마찰을 같은 계수로 넣고, 핀이 미는 높이({PIN_Y0:g}~{YA + R:g})와 안내 가운데 높이({BAR_YC:g})의 차이로 생기는 돌림힘까지 셈. "
                      f"층 계단: 벽 기운 각 {math.degrees(lam_max()):.1f}도 에서 계단 모서리 사이 {LAYER / math.sin(lam_max()):.2f} mm, 핀 옆면 굽은 반지름 {LENS_RHO:g} 이 두 모서리에 얹힐 때 압력각 {fs['phi_stair']:.1f}도"
                      f"(둥근 핀 반지름 {PIN_R:g} 이었다면 {fs['phi_round']:.1f}도, 잠김 {fs['mu_round']:.2f}). "
                      f"잠기기 시작하는 마찰 계수: 곧은 곳 {fs['mu_far']:.2f}, 꼭짓점 {fs['mu_near']:.2f}, 층 계단 {fs['mu_stair']:.2f} — 가장 낮은 것이 기준의 {mu_min / LOCK_NEED:.2f}배. "
                      f"꼭짓점은 홈이 거의 둘레를 따라 누워 있어(기운 각 {math.degrees(LAM_MID):.1f}도) 뾰족해도 압력각이 곧은 곳보다 커지지 않으니 둥글리지 않았어요. "
                      f"막대를 손으로 밀어 원통을 돌리려면 마찰 계수가 {math.tan(LAM_MID):.2f} 보다 작아야 해서 돌지 않아요(스스로 잠김)"))
    # 7 비껴도 걸리지 않음
    ok_p, floor = play_scan()
    rows.append(K.row("막대(네모 구멍 틈 0.3)와 원통(굴대 틈 0.2)이 함께 위아래·앞뒤로 0.5 mm 비껴도 한 바퀴 내내 핀이 홈 안에서 걸리지 않음, 핀 끝이 홈 바닥에 안 닿음",
                      ok_p and floor <= 0.01,
                      f"앞으로·뒤로 0.5, 위로·아래로 0.5 비낀 네 경우 모두 120곳에서 핀이 지날 자리가 있음. 핀이 0.5 mm 더 깊이 들어가도 홈 바닥과 겹침 {floor:.4f} 세제곱밀리미터(핀 끝과 바닥 사이 {PIN_Y0 - YA - RF:g} mm)"))
    # 8 전체 겹침
    wo, where = all_overlap(15)
    rows.append(K.row("한 바퀴 전체 입체 겹침 0 (24자세: 원통 몸·고리·막대·손잡이·손잡이 꼬치를 서로, 받침틀·꼬치·고리·뒤판·바닥판과)", wo < 0.01,
                      f"가장 큰 겹침 {wo:.4f} 세제곱밀리미터 {where}".rstrip()))
    # 9 손잡이
    tip_z = ZA + KNOB_R + K.SKEWER_D / 2
    fg = finger_gap(15)
    kt = knob_tilt()
    xmax_other = max(m.bounding_box()[3] for nm, m in list(S.items()) + [("bar", bar_asm(ms["xmax"]))] if nm not in ("base", "board", "ret", "ring"))
    rows.append(K.row("손잡이(축에서 18 mm 이상, 팔이 다른 부품보다 오른쪽, 꼬치 끝 뒤판에서 60 mm 이내, 손가락 자리 12 mm 이상, 기울어도 안 닿음)",
                      KNOB_R >= 18 and tip_z <= 60.0 and fg >= 12.0 and CR_ARM_X0 >= xmax_other + 0.5 and KNOB_DEPTH >= 8 and fg - kt["disp"] > 0.5
                      and CR_ARM_X0 - FR_X1 - kt["disp"] > 0.5,
                      f"손잡이 꼬치 구멍이 축에서 {KNOB_R:g} mm, 꼬치가 {KNOB_DEPTH:g} mm 물리고 오른쪽으로 {KNOB_LEN - KNOB_DEPTH:g} mm 나와요. 손잡이 팔은 다른 모든 부품보다 오른쪽(가장 오른쪽 {xmax_other:.1f}, 팔 {CR_ARM_X0:g}). "
                      f"가장 앞으로 왔을 때 꼬치가 뒤판에서 {tip_z:.1f} mm. 꼬치 끝 15 mm 를 감싼 지름 16 원기둥이 한 바퀴(15도 마다) 내내 뒤판·바닥판·받침틀·원통·막대·고정 꼬치·고리에서 {fg:.1f} mm 이상 떨어져요. "
                      f"축이 꼬치를 돌리는 원(반지름 18)이 뒤판 쪽 12 와 앞쪽 60 사이에 2 mm 만 남아서 그 한가운데에 두었어요. "
                      f"기울기: 원통이 굴대 틈으로 {kt['a_drum']:.2f}도, 손잡이가 육각({kt['hex_len']:.1f} mm 물림)·고정 꼬치 틈으로 {kt['a_crank']:.2f}도 기울 수 있지만 손잡이 허브 끝면이 받침틀에 닿아 "
                      f"{kt['a_face']:.2f}도 넘게는 못 기울어요. 굴대가 구멍 속에서 옆으로 밀리는 틈까지 더하면 꼬치 끝이 {kt['disp']:.1f} mm 까지 움직여도 다른 부품에 안 닿아요"))
    # 10 응력
    sh = shaft_stress()
    ps = pin_stress()
    st = stub_stress()
    rows.append(K.row(f"세워 뽑는 굴대·핀·짧은 굴대의 층 사이 응력 {SIGMA_MAX:g} 아래(손 {HAND_N:g} 뉴턴, 힘이 지나가는 길 전체, 단위는 제곱밀리미터당 뉴턴)",
                      sh["sigma"] < SIGMA_MAX and ps["sigma"] < SIGMA_MAX and st["sigma"] < SIGMA_MAX,
                      f"원통 굴대: 손잡이 꼬치 끝을 옆으로 {HAND_N:g} 뉴턴 밀면 받침틀 밖 굴대·육각(실제 입체를 0.1 mm 마다 자름)의 가장 나쁜 곳은 x {sh['w']:.1f} "
                      f"(단면 계수 {sh['Z']:.0f} 세제곱밀리미터, 팔 {sh['arm']:.1f} mm) {sh['sigma']:.1f}. 핀(폭 {ps['d']:.1f}): 막대를 붙잡고 손잡이를 {HAND_N:g} 뉴턴으로 돌리면 홈 벽이 핀을 {ps['nc']:.1f} 뉴턴, "
                      f"막대를 손으로 {HAND_N:g} 뉴턴 밀면 {ps['npush']:.1f} 뉴턴으로 눌러 가장 나쁠 때 {ps['sigma']:.1f}. 왼쪽 짧은 굴대: 손잡이를 옆으로 밀 때 {st['R']:.1f} 뉴턴을 받아 {st['sigma']:.1f}"))
    # 11 받침틀·꼬치
    fr = frame_stress()
    rows.append(K.row(f"받침틀 외팔(뒤판에서 {ZA:g} mm 앞의 축을 받침)과 받침틀 꼬치: 손 {HAND_N:g} 뉴턴을 위아래·앞뒤·옆으로 밀 때 판 응력 {SIGMA_MAX:g} 아래, 꼬치 굽힘 {SIG_BAMBOO:g} 아래",
                      fr["sig"] < SIGMA_MAX and fr["sk_sig"] < SIG_BAMBOO,
                      f"손잡이 꼬치 끝을 옆으로 밀면 오른쪽 받침틀이 {fr['rr']:.1f} 뉴턴, 축 방향으로 밀면 {HAND_N:g} 뉴턴과 팔 때문에 {fr['rm']:.1f} 뉴턴을 받아요. "
                      f"뒤판 바로 앞에서 판을 자른 단면(넓이 {fr['A']:.0f})의 누름·굽힘·비틂을 합친 응력 {fr['sig']:.2f}, 판이 굽어 축이 밀리는 양 {fr['defl']:.3f} mm. "
                      f"꼬치: 옆으로 넘어지려는 돌림힘을 꼬치 둘이 굽힘으로만 버틴다고 해도 {fr['sk_sig']:.1f}(대나무는 60 넘게 견딤), 자르는 힘 {fr['tau']:.1f}. "
                      f"판이 뒤판 모서리를 받침점으로 들리려 할 때 꼬치 하나를 뽑으려는 힘은 앞뒤로 {fr['pull']:.0f} 뉴턴, 옆으로 {fr['pull_side']:.0f} 뉴턴(꼭 끼운 꼬치의 마찰로 버팀)"))
    # 12 STL
    wt = {p["file"]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(구멍 없는 닫힌 입체)", all(wt.values()), ", ".join(f"{f[4:-4]} {'예' if v else '아니요'}" for f, v in wt.items())))
    # 13 조립
    wp, stuck, wrong = assembly_path()
    rows.append(K.row("조립 순서: 고리를 굴대 쪽에서, 막대를 위에서, 받침틀을 양옆에서, 손잡이를 오른쪽에서 끼울 때 막히지 않음. 고리는 한 자리로만 끼워짐. 막대는 안내에 막혀 안 빠짐",
                      wp < 0.01 and stuck > 1.0 and wrong > 1.0,
                      f"6곳(0.5~40 mm)에서 옮기며 잰 겹침 최대 {wp:.4f} 세제곱밀리미터. 고리를 60·90·120·180·240·300도 돌려 끼우면 허브 돌기와 {wrong:.0f} 세제곱밀리미터 이상 겹쳐 안 들어가요(홈이 어긋나지 않음). "
                      f"막대를 1 mm 들면 네모 구멍과 {stuck:.0f} 세제곱밀리미터 겹쳐 핀이 홈에서 못 빠져요"))
    # 14 앞뒤·가로 쌓기
    ok_stack = (abs(BAR_YC - (PIN_Y0 + YA + R) / 2) < 0.2 and BR_Y0 - (YA + R) >= 0.5 and BAR_Y0 - (YA + RBOSS_R) >= 2.0
                and ms["xmax"] + BAR_HL <= CR_ARM_X0 - 0.5 and -ms["xmax"] - BAR_HL < -FR_X0 and BAR_HL - AMP - FR_X0 >= 6.0
                and HEX_X1 - J_X1 >= 10.0 and CR_X1 - CR_WALL - HEX_X1 >= CRG + AXR + 0.5 and J_X1 <= CR_X0 and AXL > CRG + 0.3)
    rows.append(K.row("높이·가로 쌓기: 핀이 미는 높이 = 막대 안내 가운데, 막대가 원통·돋을 관 위를 지남, 막대 끝이 손잡이 팔과 안 닿고 안내에 6 mm 넘게 남음, 원통을 붙잡는 틈", ok_stack,
                      f"핀이 미는 높이 {PIN_Y0:g}~{YA + R:g}(가운데 {(PIN_Y0 + YA + R) / 2:.2f}), 막대 높이 {BAR_Y0:g}~{BAR_Y1:g}(가운데 {BAR_YC:g}). 가운데 다리 밑면 {BR_Y0:g} = 원통 꼭대기 + {BR_Y0 - YA - R:.1f}. "
                      f"막대 끝은 가운데에서 {BAR_HL:g} 인 곳이 좌우로 {ms['xmax']:.2f} 씩 오가요: 가장 오른쪽 {BAR_HL + ms['xmax']:.1f}(손잡이 팔 {CR_ARM_X0:g}), 안내({FR_X0:g}~{FR_X1:g}) 속에 가장 적게 {BAR_HL - AMP - FR_X0:.1f} mm 남아요. "
                      f"원통 붙잡기: 허브 끝과 오른쪽 돋을 관 {AXR:g}, 손잡이와 판 바깥 면 {CRG:g}(종이 한 장), 왼쪽 끝과 왼쪽 돋을 {AXL:g}(붙잡지 않음). "
                      f"손잡이 육각 물림 {HEX_X1 - CR_X0:.1f} mm, 육각 끝과 막음 판 사이 {CR_X1 - CR_WALL - HEX_X1:g} mm(손잡이를 받침틀 쪽으로 밀어 맞출 여유)"))
    # 15 살 두께
    walls = {}
    for z in (-HW + 1.0, -HW + 5.0, 0.0, 8.0):
        mw = K.min_wall(K.D.man_slice(drum_A(), z))
        if mw is not None:
            walls[f"원통몸_{z:g}"] = mw
    mw = K.min_wall(K.D.man_slice(ring_B(), (WEB0 + WEB1) / 2))
    if mw is not None:
        walls["원통고리_판"] = mw
    for sd_, nm_ in ((-1, "왼"), (1, "오른")):
        mw = K.min_wall(frame2d(sd_))
        if mw is not None:
            walls[f"받침틀_옆모양_{nm_}"] = mw
    mw = K.min_wall(lens2d())
    if mw is not None:
        walls["핀_단면"] = mw
    walls.update(원통몸_띠=(-AMP - WG) - (-HW), 원통고리_띠=WEB0 - (AMP + WG), 홈바닥=RF - CUP_IN, 원통고리_두께=R - RING_IN,
                 허브_구멍옆=HUB_R - BORE_R, 육각_꼬치구멍=HEX_AF / 2 - K.FIT_D / 2, 굴대_꼬치구멍=J_R - K.FIT_D / 2,
                 받침틀_꼬치구멍옆=FT / 2 - K.FIT_D / 2 * math.sqrt(2), 받침틀_꼬치구멍아래=FT / 2 - K.FIT_D / 2,
                 받침틀_돋을관=RBOSS_R - J_R - J_GAP, 손잡이_허브=CR_HUB_R - (HEX_AF + HEX_CLR) / 2 / math.cos(math.pi / 6),
                 손잡이_끝=PAD_R - K.FIT_D / 2, 손잡이_막음판=CR_WALL, 손잡이_구멍바닥=CR_X1 - CR_ARM_X0 - KNOB_DEPTH,
                 막대_다리=BAR_Y1 - BR_Y0, 고리판=WEB1 - WEB0)
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    rows.append(K.row("살 두께 2 mm 이상, 큰 부품은 창을 뚫거나 속을 비움", wmin >= K.MIN_WALL - 1e-9,
                      f"가장 얇은 곳 {wmin:.2f} mm({wname.replace('_', ' ')}). 원통 몸은 속이 빈 컵 + 바퀴살 판, 고리 판과 받침틀 판에 창"))
    # 16 서포트
    rep, ok_ov = [], True
    pname = {"drum": "원통 몸", "ring": "원통 고리", "frame-left": "왼쪽 받침틀", "frame-right": "오른쪽 받침틀", "bar": "막대", "crank": "손잡이(꼬치 구멍 천장)"}
    for p in PARTS:
        m = p["make"]()
        area, at = overhang_layers(m)
        pieces = len(m.decompose())
        bb = m.bounding_box()
        rep.append(f"{pname[p['file'][4:-4]]} {area:.0f} 제곱밀리미터")
        ok_ov &= area < 30.0 and pieces == 1 and abs(bb[2]) < 1e-6 and max(bb[3] - bb[0], bb[4] - bb[1], bb[5] - bb[2]) <= K.BED - 6
    rows.append(K.row("서포트 없이 뽑음(층마다 잘라 45도 보다 더 밖으로 나간 곳은 작은 구멍 천장뿐), 부품마다 한 덩어리, 바닥 z = 0, 출력판 안", ok_ov,
                      "뽑는 자세에서 그런 곳이 가장 큰 층의 넓이: " + ", ".join(rep)))
    # 17 꼬치·구멍
    ret_out = HEX_X1 - RET_DEPTH + RET_LEN - (RING_X0 + RING_T)
    rows.append(K.row("꼬치 길이(5 mm 단위, 15 mm 이상)·물림·고리 앞으로 나온 길이, 구멍 크기",
                      all(s["len"] % 5 == 0 and s["len"] >= 15 for s in SKEWERS) and 4.0 <= ret_out <= 8.0 and FR_HOLE_D >= SK_FR - K.BOARD_T - SK_BACK
                      and K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and FT / 2 > K.FIT_D / 2 * math.sqrt(2) + 2.0,
                      f"받침틀 {SK_FR} mm 4개: 뒤로 {SK_BACK:g} + 뒤판 {K.BOARD_T:g} + 판 속 {SK_FR - K.BOARD_T - SK_BACK:g}(막힌 구멍 {FR_HOLE_D:g}). 손잡이 고정 {RET_LEN} mm: 굴대 끝 구멍 {RET_DEPTH:g} 에 꽂히고 "
                      f"손잡이 막음 판에 꼭 끼며, 고리 앞으로 {ret_out:.1f} mm 나와요. 손잡이 꼬치 {KNOB_LEN} mm(물림 {KNOB_DEPTH:g}). 꼬치 구멍: 꼭 끼움 {K.FIT_D:g}, "
                      f"굴대 {2 * J_R:g} 와 구멍 {2 * (J_R + J_GAP):g}(한쪽 {J_GAP:g}), 짧은 굴대 {2 * STUB_R:g} 와 구멍 {2 * BORE_R:g}. 꼬치 지름 {K.SKEWER_D:g} mm"))
    # 18 무대 안
    xs = (-FR_X1, CR_X1 - KNOB_DEPTH + KNOB_LEN)
    rows.append(K.row("무대 안(뒤판 가로 안, 바닥판 위)", xs[0] > K.BOARD_X[0] and xs[1] < K.BOARD_X[1] and FR_Y0 > K.BASE_TOP and YA - KNOB_R - PAD_R > K.BASE_TOP + 12,
                      f"왼쪽 끝 {xs[0]:g} mm(왼쪽 받침틀) ~ 오른쪽 끝 {xs[1]:g} mm(손잡이 꼬치 끝), 받침틀 밑 {FR_Y0:g} mm, 손잡이 가장 낮은 곳 {YA - KNOB_R - PAD_R:g} mm(바닥판 {K.BASE_TOP:g})"))
    return rows


# ═════════════════ 그림 ═════════════════
def _front(m):
    return K.D.man_plan(m)


SIDE = [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]


def _side(m):
    """왼쪽에서 본 모습(가로 = 앞뒤 z, 세로 = 높이 y)"""
    return K.D.man_project(tf(m, SIDE))


PSI_FIG = 0.0


@lru_cache(None)
def _views():
    S = statics()
    p = PSI_FIG
    x = _run(1)[int(p)]
    mv = dict(drum=A_asm(p), ringB=B_asm(p), bar=bar_asm(x), crank=crank_asm(p), knob=knob_asm(p))
    items = [(k, v) for k, v in list(S.items()) + list(mv.items()) if k not in ("board", "base")]
    fr = {k: _front(v) for k, v in items}
    sd = {k: _side(v) for k, v in items}
    fr["bar_r"] = _front(bar_asm(_MS["xmax"]))
    return fr, sd


SKC = ("#d9b47a", "#6b4f2a")
RINGC = ("#dbe3ec", "#64748b")


def groove_lines(psi=PSI_FIG):
    """앞에서 보이는 원통 겉(앞쪽 반)의 홈 두 가장자리 선(조립 좌표 x, y)"""
    out = []
    for sgn in (-1, 1):
        pts = []
        for k in range(181):
            al = math.pi * k / 180
            th = al - psi * DEG
            pts.append((XA + xc(th) + sgn * WG, YA + R * math.cos(al)))
        out.append(pts)
    return out


def _draw_front(f, fr, ghost=True):
    f.printed(fr["frameL"], 0.85)
    f.printed(fr["frameR"], 0.85)
    f.printed(fr["drum"], 0.9)
    f.printed(fr["ringB"], 0.9, "hp2")
    for pts in groove_lines():
        f.polyline([f_ for f_ in pts], "#7c2d12", 1.4)
    f.printed(fr["crank"], 0.95)
    f.path(fr["ring"], *RINGC, 1.0)
    f.path(fr["ret"], *SKC, 0.9)
    if ghost:
        f.path(fr["bar_r"], "none", "#b45309", 0.9, 1.0, "4 3")
    f.printed(fr["bar"], 0.95)
    f.path(fr["knob"], *SKC, 0.9)


def draw_assembly():
    fr, sd = _views()
    f = K.Fig(1000, 520)
    f.text(20, 28, f"{NO:03d} {NAME} — 조립한 모습", "h", "start", px=True)
    f.text(20, 48, "주황 빗금 = 출력 부품, 갈색 = 꼬치, 회청 = 멈춤 고리, 갈색 굵은 선 = 원통 앞쪽에 보이는 홈, 주황 점선 = 막대가 가장 오른쪽에 갔을 때.", "s", "start", px=True)
    sc = 3.2
    f.at(300, 480, sc)
    f.text(f.xy(10, 0)[0], 78, "앞에서 본 모습", "t", px=True)
    f.board(cols=("E", "T"), rows=(3, 10))
    _draw_front(f, fr)
    for h in HOLE_L + HOLE_R:
        x, y = K.hole(h)
        f.skewer_end(x, y, h, dy=-8.5)
    kx = CR_X1 - KNOB_DEPTH + KNOB_LEN + 4
    f.line(kx, YA + 6, kx, YA + KNOB_R + 2, "arr", False, True)
    f.line(kx, YA - 6, kx, YA - KNOB_R - 2, "arr", False, True)
    f.text(kx - 3, YA - KNOB_R - 9, "손잡이를 돌림", "s")
    f.line(-8, BAR_Y1 + 6, 8, BAR_Y1 + 6, "arr", True, True)
    f.text(0, BAR_Y1 + 9, f"{_MS['stroke']:.1f} mm 왕복", "s")
    f.label(-6, YA - 12, -44, 40, "원통 몸", "end", "s")
    f.label(9, YA - 12, 46, 40, "원통 고리", "start", "s")
    f.label(-FR_X, FR_Y0 + 6, -62, 36, "왼쪽 받침틀", "end", "s")
    f.label(FR_X, FR_Y0 + 6, 62, 32, "오른쪽 받침틀", "start", "s")
    f.label(-24, BAR_Y1 - 2, -52, 112, "막대", "end", "s")
    f.label(0, YA + R - 1, 22, 116, "핀(홈 속)", "start", "s")
    f.label(CR_X1 + 20, YA + KNOB_R, 74, 96, "손잡이 꼬치", "start", "s")
    f.label(CR_X0 + 4, YA - 5, 74, 50, "손잡이", "start", "s")
    # 왼쪽 옆
    f.at(770, 480, sc * 0.95)
    f.text(f.xy(25, 0)[0], 78, "왼쪽에서 본 모습 (왼쪽이 뒤판)", "t", px=True)
    f.path(box(-K.BOARD_T, 30, 0, 110), "#e8d3b0", "#9a7b4f", 1.2)
    f.printed(sd["frameL"], 0.85)
    for k in ("skH5", "skH8"):
        f.path(sd[k], *SKC, 0.9)
    f.printed(sd["drum"], 0.9)
    f.printed(sd["bar"], 0.95)
    f.dimension(0, YA - R - 6, ZA, YA - R - 6, f"{ZA:g}", off=(0, 14))
    f.label(ZA, YA + R - 6, 40, 112, "막대 끝(네모 구멍 속)", "middle", "s")
    f.label(ZA + 10, YA - 16, 50, 28, "원통", "middle", "s")
    f.label(16, 70, 30, 120, "받침틀", "middle", "s")
    lines = [f"꼬치: {SK_FR} mm 4개는 {', '.join(HOLE_L + HOLE_R)}(받침틀), {RET_LEN} mm 는 굴대 끝(손잡이 고정), {KNOB_LEN} mm 는 손잡이 꼬치.",
             f"손잡이를 돌리면 원통 한 바퀴에 막대가 한 번 오른쪽으로 갔다 같은 빠르기로 돌아와요(오가는 거리 {_MS['stroke']:.1f} mm).",
             "원통은 홈을 따라 두 조각(원통 몸 + 원통 고리)으로 나눠 뽑아요. 두 조각 사이의 지그재그 틈이 홈이에요."]
    for i, ln in enumerate(lines):
        f.text(20, 440 + 22 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립")


def draw_parts():
    f = K.Fig(1000, 780)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)
    # 원통 몸 옆
    f.at(130, 250, 2.3)
    title(150, 66, "원통 몸 (1개, 뽑는 자세)")
    f.printed(K.D.man_project(tf(drum_print(), [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]])))
    htot = drum_print().bounding_box()[5]
    f.dimension(-R, -6, R, -6, f"지름 {2 * R:g}", off=(0, 14))
    f.dimension(R + 6, 0, R + 6, htot, f"{htot:.1f}", off=(18, 4))
    f.text(0, htot + 3, "육각 끝 + 꼬치 구멍", "s")
    f.label(R, HW - AMP - WG + 0.5, R + 14, 24, "왼쪽 홈 벽", "start", "s")
    # 원통 고리
    f.at(410, 250, 2.3)
    title(410, 66, "원통 고리 (1개, 뽑는 자세)")
    f.printed(K.D.man_project(tf(ring_print(), [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]])))
    f.dimension(-R, -6, R, -6, f"지름 {2 * R:g}", off=(0, 14))
    f.text(0, 22, "오른쪽 홈 벽(지그재그)", "s")
    f.at(410, 390, 1.6)
    f.printed(web2d())
    f.text(0, -R - 6, "고리 판(위쪽 작은 홈에 허브 돌기가 들어감)", "s")
    # 손잡이
    f.at(640, 200, 2.4)
    title(700, 66, "손잡이 (1개)")
    f.printed(_front(crank_print()))
    f.dimension(0, -12, KNOB_R, -12, f"{KNOB_R:g}", off=(0, 14))
    f.label(KNOB_R, 0, KNOB_R + 10, 14, f"꼬치 구멍 {K.FIT_D:g}", "start", "s")
    f.text(0, CR_HUB_R + 4, "육각 구멍", "s")
    # 막대
    f.at(560, 360, 2.6)
    title(700, 290, "막대 앞에서 (1개)")
    bp = affinity.translate(_front(bar_local()), 0, -BAR_Y0)
    f.printed(bp)
    f.dimension(-BAR_HL, -6, BAR_HL, -6, f"{2 * BAR_HL:g}", off=(0, 14))
    f.dimension(BAR_HL + 6, 0, BAR_HL + 6, BAR_Y1 - BAR_Y0, f"{BAR_Y1 - BAR_Y0:g}", off=(14, 4))
    f.label(0, PIN_Y0 - BAR_Y0 + 1, 12, -2, f"핀(앞뒤로 긴 렌즈 모양, 폭 {2 * PIN_W:.1f})", "start", "s")
    # 받침틀: 판 가운데를 잘라 옆에서 본 모습(창이 보이게)
    def frame_cut(side):
        m = tf(frame_asm(side), [[0, 0, 1, 0], [0, 1, 0, -FR_Y0], [-1, 0, 0, side * FR_X]])
        return K.D.man_slice(m, 0.0)
    f.at(70, 660, 2.4)
    title(150, 500, "왼쪽 받침틀 (1개, 판 가운데를 자른 모습)")
    f.printed(frame_cut(-1))
    fdep = frame_cut(-1).bounds[2]
    f.dimension(0, -6, fdep, -6, f"{fdep:.1f}", off=(0, 14))
    f.dimension(-6, 0, -6, FR_Y1 - FR_Y0, f"{FR_Y1 - FR_Y0:.1f}", off=(-18, 4))
    f.label(ZA, BAR_YC - FR_Y0, ZA + 22, BAR_YC - FR_Y0 + 14, "네모 구멍(막대)", "start", "s")
    f.label(6, 90 - FR_Y0, 14, 90 - FR_Y0 + 18, "꼬치 구멍", "start", "s")
    f.at(360, 660, 2.4)
    title(450, 500, "오른쪽 받침틀 (1개, 판 가운데를 자른 모습)")
    f.printed(frame_cut(1))
    f.label(ZA, YA - FR_Y0, ZA + 24, YA - FR_Y0 - 14, f"굴대 구멍 {2 * (J_R + J_GAP):g}", "start", "s")
    # 펼친 홈
    f.at(650, 620, 1.9)
    title(800, 500, "원통 겉을 펼친 홈(세로는 2.2배로 늘림)")
    circ_len = 2 * math.pi * R
    for sgn in (-1, 1):
        pts = [(circ_len * k / 360, 2.2 * (xc(k * DEG) + sgn * WG)) for k in range(361)]
        f.polyline(pts, "#7c2d12", 1.2)
    f.polyline([(0, 2.2 * HW), (circ_len, 2.2 * HW)], "#94a3b8", 0.8)
    f.polyline([(0, -2.2 * HW), (circ_len, -2.2 * HW)], "#94a3b8", 0.8)
    f.text(circ_len / 2, 2.2 * HW + 8, f"둘레 {circ_len:.0f} mm 동안 오른쪽 {2 * AMP:g} mm 갔다 돌아옴", "s")
    f.text(circ_len / 2, -2.2 * HW - 14, "가로 = 둘레, 세로 = 축 방향. 핀은 맨 위에서 이 홈 속에", "s")
    rows_ = [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {SK_FR} mm 4개({', '.join(HOLE_L + HOLE_R)}), {RET_LEN} mm 1개(손잡이 고정), {KNOB_LEN} mm 1개(손잡이 꼬치).",
             f"멈춤 고리(공용): 2 mm {RINGS[2]}개(손잡이 고정 꼬치). 더 살 것: 없음.",
             "뽑을 부품: 원통 몸·원통 고리·왼쪽 받침틀·오른쪽 받침틀·막대·손잡이 각 1개. 모두 서포트 없이 뽑아요."]
    for i, ln in enumerate(rows_):
        f.text(30, 716 + 18 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품")


def draw_steps():
    fr, _ = _views()
    base = box(-115, 3, 115, K.BASE_TOP)
    dr, rg, bar, fl, frr, cr, kn, rt, ri = (fr["drum"], fr["ringB"], fr["bar"], fr["frameL"], fr["frameR"], fr["crank"], fr["knob"], fr["ret"], fr["ring"])
    steps = [
        dict(cap="원통 고리의 구멍 홈을 허브 돌기에 맞춰 원통 몸에 끝까지 끼워요.", new=[dr, rg], old=[base]),
        dict(cap="막대의 핀을 원통 맨 위 홈에 넣어 원통 위에 얹어요.", new=[bar], old=[base, dr, rg], arrows=[(0, BAR_Y1 + 16, 0, BAR_Y1 + 3)]),
        dict(cap="왼쪽 받침틀의 짧은 굴대를 원통 왼쪽 구멍에, 막대 왼쪽 끝을 네모 구멍에 끼워요.", new=[fl], old=[base, dr, rg, bar],
             arrows=[(-70, YA, -45, YA)]),
        dict(cap="오른쪽 받침틀을 굴대와 막대 오른쪽 끝에 끼워요.", new=[frr], old=[base, dr, rg, bar, fl], arrows=[(70, YA, 45, YA)]),
        dict(cap=f"두 받침틀을 뒤판에 대고 {SK_FR} mm 꼬치 4개를 뒤에서 {', '.join(HOLE_L + HOLE_R)} 로 넣어요.", new=[], old=[base, dr, rg, bar, fl, frr],
             sk=list(HOLE_L + HOLE_R)),
        dict(cap=f"손잡이를 육각에 끼워 종이 한 장 사이를 두고 받침틀 쪽으로 밀고, {RET_LEN} mm 꼬치와 2 mm 고리로 고정한 뒤 {KNOB_LEN} mm 손잡이 꼬치를 꽂아요.", new=[cr, kn, rt, ri],
             old=[base, dr, rg, bar, fl, frr], sk_old=list(HOLE_L + HOLE_R)),
        dict(cap="손잡이를 돌리면 막대가 같은 빠르기로 오른쪽으로 갔다 돌아와요.", old=[base, dr, rg, bar, fl, frr, cr, kn, rt, ri], sk_old=list(HOLE_L + HOLE_R),
             arrows=[(-8, BAR_Y1 + 6, 8, BAR_Y1 + 6), (8, BAR_Y1 + 6, -8, BAR_Y1 + 6),
                     (CR_X1 + 20, YA + 6, CR_X1 + 20, YA + KNOB_R + 2), (CR_X1 + 20, YA - 6, CR_X1 + 20, YA - KNOB_R - 2)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("E", "T"), rows=(3, 10), turn=0, per_row=3, pw=300,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각. solid = 조립 좌표(뒤판 앞면 z = 0) — 이 파일 입체 그대로"""
    S = statics()
    p = PSI_FIG
    x = _run(1)[int(p)]
    st = GUIDE["steps"]
    return dict(
        turn=0,
        view=dict(az=-32, el=22, zoom=1.6),
        steps=[
            dict(text=st[0], add=[]),
            dict(text=st[1], add=[dict(kind="print", file="106-drum.stl", solid=A_asm(p)),
                                  dict(kind="print", file="106-ring.stl", solid=B_asm(p))]),
            dict(text=st[2], add=[dict(kind="print", file="106-bar.stl", solid=bar_asm(x))]),
            dict(text=st[3], add=[dict(kind="print", file="106-frame-left.stl", solid=S["frameL"])]),
            dict(text=st[4], add=[dict(kind="print", file="106-frame-right.stl", solid=S["frameR"])]),
            dict(text=st[5], add=[dict(kind="skewer", len=SK_FR, at=h, solid=S["sk" + h]) for h in HOLE_L + HOLE_R]),
            dict(text=st[6], add=[dict(kind="print", file="106-crank.stl", solid=crank_asm(p)),
                                  dict(kind="skewer", len=RET_LEN, solid=S["ret"]),
                                  dict(kind="ring", t=2, solid=S["ring"])]),
            dict(text=st[7], add=[dict(kind="skewer", len=KNOB_LEN, solid=knob_asm(p))]),
            dict(text=st[8], add=[]),
        ])
