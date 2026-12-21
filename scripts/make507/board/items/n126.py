# 126 벨 크랭크 레버 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m126.ts(키트 K126), 설계표 docs/mm507-sheets/126.md 를 따라 만듦.
# ㄱ자 레버가 한 점(받침 꼬치)에서 돌며, 위아래로 가는 입력 막대의 밀고 당김을 좌우로 가는 출력 막대의 밀고 당김으로 바꿔요.
#   레버 — 가로 팔 45.5 mm, 세로 팔 38 mm(모델 0.91 : 0.76 그대로, 두 팔 사이 90°). 팔 끝마다 아래로 선 핀(지름 8)이 막대의 긴 구멍에 들어가요.
#   틀 — 뒤판에 붙는 바닥판 + 막대마다 터널 둘(막대를 곧게 이끄는 네모 구멍) + 레버 받침 기둥 + 꼬치 자리 둘. 터널 안쪽 면이 레버 끝을 막아 양 끝 멈춤이 돼요.
#   입력 막대 — 틀 왼쪽에 세로로 놓여요. 가운데 긴 구멍에 가로 팔 끝 핀, 위쪽 끝에 손잡이 꼬치 구멍.
#   출력 막대 — 틀 아래쪽에 가로로 놓여요. 가운데 긴 구멍에 세로 팔 끝 핀.
# 원본(줄 + 풀리 + 되돌림 스프링)과 다른 점은 GUIDE['simplify'] 에 적었어요(줄은 밀지 못해서 막대로 바꿈).
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +. 조립 입체는 모두 뒤판 앞면 z = 0(뒤판 z −6~0).
# 레버 각 φ(도) = 반시계가 +. 가로 팔 끝(왼쪽)은 φ>0 에서 아래로, 세로 팔 끝(아래쪽)은 오른쪽으로 가요.
import io
import math
from functools import lru_cache

import manifold3d as mf
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 126
NAME = "벨 크랭크 레버"
MODEL = "m126"

DEG = math.pi / 180

# ═════════════════ 레버·배치 ═════════════════
ARM_A = 0.91 * K.UNIT            # 가로 팔 45.5(모델 0.91)
ARM_B = 0.76 * K.UNIT            # 세로 팔 38(모델 0.76)
PX, PY = 40.0, 80.0              # 받침 꼬치 = 구멍 O7
AX = PX - ARM_A                  # 입력 막대 쪽 핀 자리(레버 각 0 일 때) −5.5
BY = PY - ARM_B                  # 출력 막대 쪽 핀 자리 42
S_IN = 12.0                      # 입력 막대가 가운데에서 위아래로 갈 수 있는 거리(터널 면이 막음)
PHI_MAX = math.degrees(math.asin(S_IN / ARM_A))      # 레버가 가운데에서 한쪽으로 도는 각 15.29°(모델 ±15°)
S_OUT = ARM_B * math.sin(PHI_MAX * DEG)              # 그때 출력 막대가 가는 거리 10.02
SH_A = ARM_A * (1 - math.cos(PHI_MAX * DEG)) / 2     # 핀이 호를 그리며 막대 옆으로 밀리는 양(한쪽)의 반
SH_B = ARM_B * (1 - math.cos(PHI_MAX * DEG)) / 2
XI = AX + SH_A                   # 입력 막대 가운데선(핀이 긴 구멍 가운데로 오가게 SH_A 만큼 옮김)
YO = BY + SH_B                   # 출력 막대 가운데선

# 앞뒤(z)
PL_T = 4.0                       # 틀 바닥판 두께
ROD_Z0, ROD_T = PL_T, 10.0       # 막대는 바닥판 위에 얹혀 z 4~14
ROD_Z1 = ROD_Z0 + ROD_T
HOLE_Z1 = ROD_Z1 + 0.5           # 터널 구멍 높이(막대 위 틈 0.5)
LV_Z0, LV_T = 17.5, 5.0          # 레버 판 z 17.5~22.5
LV_Z1 = LV_Z0 + LV_T
PIN_Z0 = 7.5                     # 핀 끝
HUB_L = 10.0                     # 레버 받침(허브) 길이 — 레버가 꼬치 위에서 기울지 않게
HUB_Z1 = LV_Z1
HUB_Z0 = HUB_Z1 - HUB_L          # 12.5
BOSS_Z1 = HUB_Z0                 # 틀의 받침 기둥 윗면이 허브 아래에 닿아요
BOSS_R = 8.0
HUB_R = 8.0
RING_T = 2
BOARD_Z0 = -K.BOARD_T

# 레버 모양
ARM_W = 13.0                     # 팔 폭
PIN_D = 8.0                      # 핀 지름
PIN_BOSS_R = 6.5                 # 팔 끝 둥근 머리 반지름(핀 둘레 살 2.5)
PIN_FIL = 1.0                    # 핀 뿌리 둥글림(45° 턱, 판 아랫면에서 1 mm — 층 사이 응력이 뿌리 모서리에 몰리지 않게)
PIN_LEN = LV_Z0 - PIN_Z0         # 10

# 막대
WR = 17.0                        # 막대 폭
HOLE_W = WR + 0.6                # 터널 구멍 폭(한쪽 0.3)
WALL = 2.5                       # 터널 벽
BLOCK_W = HOLE_W + 2 * WALL
LT = 6.0                         # 터널 길이(막대 방향)
BLOCK_Z1 = HOLE_Z1 + (WR + 0.6) / 2 + WALL   # 터널 높이 25.8(안쪽 면이 레버 끝(z 17.5~22.5)을 막아요)
SLOT_W = PIN_D + 0.6             # 긴 구멍 폭(막대 방향, 핀 둘레 틈 한쪽 0.3)
SLOT_C = 1.3                     # 긴 구멍 안쪽 가운데 둘 사이 반 거리(핀이 호를 그리며 옆으로 밀리는 양보다 넉넉히)
SLOT_L = 2 * SLOT_C + SLOT_W     # 긴 구멍 길이 11.2
I_IN = S_IN + PIN_BOSS_R         # 입력 터널 안쪽 면(받침에서 18.5) — 레버 끝 머리가 닿아 멈춰요
I_OUT = S_OUT + PIN_BOSS_R + 0.8 # 출력 터널 안쪽 면 17.3(레버가 입력 터널에서 먼저 멈추게)
T_IN, H_IN = 33.0, 72.0          # 입력 막대 꼬리·머리 길이(긴 구멍 가운데에서)
T_OUT, H_OUT = 30.0, 40.0
S_HAND = 64.0                    # 입력 막대 손잡이 구멍 자리(긴 구멍 가운데에서 머리 쪽)
HANDLE_DEPTH = 8.0               # 손잡이 꼬치가 막대 속으로 들어가는 깊이
HANDLE_PAD, PAD_R = 1.0, 6.5     # 손잡이 구멍 둘레만 막대 앞면을 1 mm 돋움(막힌 끝 3 mm 로 넉넉히)
HANDLE_Z1 = ROD_Z1 + HANDLE_PAD  # 손잡이 구멍 입구 높이 15
HANDLE_LEN = 25
HANDLE_TIP = HANDLE_Z1 - HANDLE_DEPTH + HANDLE_LEN   # 손잡이 꼬치 끝 z 32
FINGER_R, FINGER_L = 8.0, 15.0   # 손가락 원기둥(지름 16, 꼬치 끝 15 mm)

# 꼬치
HOLE_PIVOT = "O7"
HOLE_LUG = ("H6", "Q1")
SK_PIVOT = 35                    # 뒤판 6 + 틀 + 허브 + 고리 2 + 앞으로 4.5
SK_LUG = 15
LUG_R = 7.0
LUG_Z1 = 15.0                    # 꼬치 자리 윗면(막힌 구멍 지붕 위 살 2.8)
LUG_HOLE_Z1 = SK_LUG - K.BOARD_T + 0.5      # 막힌 구멍 끝 9.5
SK_PIVOT_TIP = SK_PIVOT - K.BOARD_T         # 29

# 힘·재료
RHO_PLA = 1.24e-3
MU_OK = 0.5
MU_LOCK_MIN = 1.4 * 0.55         # 0.77: 모든 접촉이 같은 마찰일 때 잠기기 시작하는 마찰 계수가 이보다 커야 해요
PUSH_N = 10.0
SIGMA_MAX = 10.0                 # 세워 뽑은 곳·층을 가로지르는 곳의 응력 한도(제곱밀리미터당 뉴턴, 견딤 약 20 의 절반)
SKEWER_BEND = 35.0               # 대나무 꼬치 굽힘 기준


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def tf(m, rows):
    return m.transform([list(map(float, r)) for r in rows])


def cyl_z(x, y, z0, z1, r, seg=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, seg).translate((x, y, z0))


def x_prism(shape_yz, x0, x1):
    """(y, z) 평면 모양을 x 방향으로 민 입체"""
    return tf(K.prism(shape_yz, x0, x1), [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])


def y_prism(shape_xz, y0, y1):
    """(x, z) 평면 모양을 y 방향으로 민 입체"""
    return tf(K.prism(shape_xz, y0, y1), [[1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0]])


def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지"""
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _modulus(g, axis="x"):
    """단면(shapely)의 굽힘 단면 계수 Z = I / c (axis='x': y 방향으로 굽힐 때, 'y': x 방향으로 굽힐 때, 'min': 15° 씩 돌려 가장 작은 것)"""
    g = affinity.translate(g, -g.centroid.x, -g.centroid.y)
    angs = {"x": [0], "y": [90], "min": list(range(0, 180, 15))}[axis]
    best = 1e9
    for a in angs:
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


# ═════════════════ 레버 ═════════════════
def lever_plan():
    """레버 판(위에서 본 모양, 받침 구멍이 원점). 가로 팔은 −x 로, 세로 팔은 −y 로"""
    a = LineString([(0, 0), (-ARM_A, 0)]).buffer(ARM_W / 2, 48, cap_style=1)
    b = LineString([(0, 0), (0, -ARM_B)]).buffer(ARM_W / 2, 48, cap_style=1)
    ea = Point(-ARM_A, 0).buffer(PIN_BOSS_R, 48)
    eb = Point(0, -ARM_B).buffer(PIN_BOSS_R, 48)
    return unary_union([a, b, ea, eb])


def pin_cyl(x, y):
    """핀(아래로 선 원기둥, 끝 모서리를 1 mm 깎음)"""
    body = cyl_z(x, y, PIN_Z0 + 1.0, LV_Z0 + 0.2, PIN_D / 2, 48)
    tip = mf.Manifold.cylinder(1.0, PIN_D / 2 - 1.0, PIN_D / 2, 48).translate((x, y, PIN_Z0))
    fil = mf.Manifold.cylinder(PIN_FIL + 0.2, PIN_D / 2, PIN_D / 2 + PIN_FIL + 0.2, 48).translate((x, y, LV_Z0 - PIN_FIL))
    return body + tip + fil


@lru_cache(None)
def lever_local():
    """레버(받침 구멍이 원점, φ = 0): 판 z 17.5~22.5 + 허브(z 12.5~22.5) + 핀 둘(z 7.5~17.5)"""
    plate = K.prism(lever_plan(), LV_Z0, LV_Z1)
    hub = cyl_z(0, 0, HUB_Z0, LV_Z1, HUB_R, 64)
    m = plate + hub + pin_cyl(-ARM_A, 0) + pin_cyl(0, -ARM_B)
    return m - cyl_z(0, 0, HUB_Z0 - 1, LV_Z1 + 1, K.TURN_D / 2, 64)


def lever_at(phi=0.0, dz=0.0, tilt=None):
    """레버를 φ(도) 돌려 받침 꼬치 자리에 둔 입체. tilt = (ax_deg, ay_deg) 로 허브 아랫면 가운데(받침 기둥 윗면) 둘레에서 기울임"""
    m = lever_local()
    if tilt:
        m = m.translate((0, 0, -HUB_Z0)).rotate((tilt[0], tilt[1], 0)).translate((0, 0, HUB_Z0))
    return m.rotate((0, 0, phi)).translate((PX, PY, dz))


def lever_print():
    """뽑는 자세: 판 앞면(z 22.5)을 바닥에 놓고 핀이 위로 서게 — 앞뒤를 뒤집음(x 축 둘레 180°)"""
    m = lever_local().rotate((180.0, 0, 0))
    return m.translate((0, 0, -m.bounding_box()[2]))


# ═════════════════ 막대 ═════════════════
@lru_cache(None)
def rod_local(kind):
    """막대(로컬: s = 막대 방향 +머리, u = 가로, z). 긴 구멍 가운데가 원점. z 4~14"""
    t, h = (T_IN, H_IN) if kind == "in" else (T_OUT, H_OUT)
    body = box(-t, -WR / 2, h, WR / 2)
    slot = LineString([(0, -SLOT_C), (0, SLOT_C)]).buffer(SLOT_W / 2, 48, cap_style=1)
    m = K.prism(body.difference(slot), ROD_Z0, ROD_Z1)
    if kind == "in":
        m = m + cyl_z(S_HAND, 0, ROD_Z1 - 0.1, HANDLE_Z1, PAD_R, 48)
        m = m - cyl_z(S_HAND, 0, HANDLE_Z1 - HANDLE_DEPTH, HANDLE_Z1 + 1, K.FIT_D / 2, 48)
    return m


def rod_at(kind, d=0.0):
    """막대를 조립 좌표에. d = 막대가 머리 쪽으로 간 거리(입력: 위가 +, 출력: 오른쪽이 +)"""
    m = rod_local(kind)
    if kind == "in":
        return m.rotate((0, 0, 90)).translate((XI, PY + d, 0))
    return m.translate((PX + d, YO, 0))


def rod_print(kind):
    m = rod_local(kind)
    bb = m.bounding_box()
    return m.translate((-bb[0], -bb[1], -bb[2]))


# ═════════════════ 틀 ═════════════════
def hole_xy(name):
    return K.hole(name)


def _tunnel_profiles():
    """터널 구멍과 바깥 모양(가로, z): 구멍은 네모 + 뾰족 지붕(양옆 45° — 받침 없이 뽑게). 바깥은 네모"""
    hw = HOLE_W / 2
    hole = Polygon([(-hw, PL_T), (hw, PL_T), (hw, HOLE_Z1), (0.0, HOLE_Z1 + hw), (-hw, HOLE_Z1)])
    outer = box(-BLOCK_W / 2, PL_T - 0.01, BLOCK_W / 2, HOLE_Z1 + hw + WALL)
    return hole, outer


def tunnel_blocks():
    """터널 넷: 입력(세로) 둘, 출력(가로) 둘"""
    hole, outer = _tunnel_profiles()
    blocks = []
    for sg in (-1, 1):
        y0, y1 = (PY + sg * I_IN, PY + sg * (I_IN + LT))
        y0, y1 = min(y0, y1), max(y0, y1)
        sh = affinity.translate(outer, XI, 0)
        ho = affinity.translate(hole, XI, 0)
        blocks.append(y_prism(sh, y0, y1) - y_prism(ho, y0 - 1, y1 + 1))
        x0, x1 = (PX + sg * I_OUT, PX + sg * (I_OUT + LT))
        x0, x1 = min(x0, x1), max(x0, x1)
        sh = affinity.translate(outer, YO, 0)
        ho = affinity.translate(hole, YO, 0)
        blocks.append(x_prism(sh, x0, x1) - x_prism(ho, x0 - 1, x1 + 1))
    return blocks


def base_plan():
    """바닥판(위에서 본 모양): 터널을 잇는 두 띠 + 받침 기둥으로 가는 두 띠 + 꼬치 자리 둘"""
    bw = BLOCK_W + 1.0                # 터널 아래 바닥판은 터널보다 한쪽 0.5 mm 넓고 길게(옆면이 정확히 겹치지 않게)
    e = LT + 0.5
    in_bar = box(XI - bw / 2, PY - I_IN - e, XI + bw / 2, PY + I_IN + e)
    out_bar = box(PX - I_OUT - e, YO - bw / 2, PX + I_OUT + e, YO + bw / 2)
    link_h = box(XI, PY - 8, PX, PY + 8)
    link_v = box(PX - 8, YO, PX + 8, PY)
    lugs, links = [], []
    for h in HOLE_LUG:
        x, y = hole_xy(h)
        # 꼬치 자리와 가장 가까운 띠를 잇는 띠(폭 14)
        if x < XI:
            links.append(box(x, y - 7, XI, y + 7))
        else:
            links.append(box(x - 7, y, x + 7, YO))
    return unary_union([in_bar, out_bar, link_h, link_v] + links)


@lru_cache(None)
def base_asm():
    m = K.prism(base_plan(), 0.0, PL_T)
    m = m + cyl_z(PX, PY, 0.0, BOSS_Z1, BOSS_R, 64)
    for h in HOLE_LUG:
        x, y = hole_xy(h)
        m = m + cyl_z(x, y, 0.0, LUG_Z1, LUG_R, 64)
    for b in tunnel_blocks():
        m = m + b
    x, y = hole_xy(HOLE_PIVOT)
    m = m - cyl_z(x, y, -1.0, BOSS_Z1 + 1.0, K.FIT_D / 2, 48)
    r = K.FIT_D / 2
    for h in HOLE_LUG:
        x, y = hole_xy(h)
        cone = mf.Manifold.cylinder(r, r, 0.05, 48).translate((x, y, LUG_HOLE_Z1))      # 막힌 끝은 45° 뾰족 지붕(받침 없이 뽑게)
        m = m - cyl_z(x, y, -1.0, LUG_HOLE_Z1 + 0.01, r, 48) - cone
    return m


def base_print():
    return base_asm()


# ═════════════════ 꼬치·무대 ═════════════════
def skewer_at(x, y, length, tip_z):
    return cyl_z(x, y, tip_z - length + 0.0, tip_z, K.SKEWER_D / 2, 32)


def sk_pivot():
    return skewer_at(*hole_xy(HOLE_PIVOT), SK_PIVOT, SK_PIVOT_TIP)


def sk_lug(h):
    return skewer_at(*hole_xy(h), SK_LUG, SK_LUG - K.BOARD_T)


def sk_handle(d=0.0):
    return cyl_z(XI, PY + S_HAND + d, HANDLE_Z1 - HANDLE_DEPTH, HANDLE_TIP, K.SKEWER_D / 2, 32)


def ring_solid():
    x, y = hole_xy(HOLE_PIVOT)
    return cyl_z(x, y, LV_Z1, LV_Z1 + RING_T, K.RING_OD / 2, 48) - cyl_z(x, y, LV_Z1 - 1, LV_Z1 + RING_T + 1, K.RING_D / 2, 48)


@lru_cache(None)
def board_solid():
    board = bx(-115, 115, 3, 173, -K.BOARD_T, 0)
    for h in (HOLE_PIVOT,) + HOLE_LUG:
        x, y = hole_xy(h)
        board = board - cyl_z(x, y, -7, 1, K.FIT_D / 2)
    return board


def stage_base():
    return bx(-120, 120, 0, K.BASE_TOP, -33, 63)


# ═════════════════ 재기 ═════════════════
def bisect_free(f, lim, it=12):
    """f(t) = 겹침 부피. 0 에서 안 겹치고 lim 에서 겹칠 때 닿기 직전 t"""
    if f(lim) < 1e-4:
        return None
    lo, hi = 0.0, lim
    for _ in range(it):
        mid = (lo + hi) / 2
        if f(mid) < 1e-4:
            lo = mid
        else:
            hi = mid
    return lo


def d_center(kind, phi):
    """레버 각 φ 에서 핀이 가는 막대 자리(곧은 계산식 — 실제 입체를 재는 쪽의 출발점으로만 써요)"""
    return -ARM_A * math.sin(phi * DEG) if kind == "in" else ARM_B * math.sin(phi * DEG)


def free_range(kind, phi, lim=2.0, lever=None):
    """레버를 φ 에 두고 막대를 밀어 보아 핀이 긴 구멍 벽에 닿는 양쪽 자리(실제 입체): (아래/왼쪽 끝, 위/오른쪽 끝)"""
    lev = lever if lever is not None else lever_at(phi)
    d0 = d_center(kind, phi)

    def f(t):
        return vol(rod_at(kind, d0 + t) ^ lev)
    hi = bisect_free(f, lim)
    lo = bisect_free(lambda t: f(-t), lim)
    if hi is None or lo is None or f(0.0) > 1e-3:
        return None
    return d0 - lo, d0 + hi


# ═════════════════ 막대가 터널에서 끼이는 한계(잠김) ═════════════════
# 막대는 터널 둘에 꿰여 있어요. 막대를 밀면 레버 핀의 마찰(긴 구멍을 따라 옆으로 미끄러지며 막대를 옆으로 밀어요)과 힘이 닿는 높이·옆 자리 때문에
# 막대가 살짝 기울어 터널 모서리 두 곳에 끼고, 그 마찰이 미는 힘을 거슬러요. 힘 1 을 줄 때 막대가 내줄 수 있는 힘(내줌)이 0 이 되는 마찰 계수가
# 「잠기기 시작하는 마찰 계수」예요. 모든 접촉(핀·터널 벽·천장·바닥)이 같은 마찰 계수 마찰 계수 를 가진다고 보고 푼다.
SQRT2 = math.sqrt(2.0)


def _tunnel_edges(kind):
    """터널 모서리 자리(막대 방향, 받침 기준): 꼬리 쪽 터널의 (바깥, 안쪽), 머리 쪽 터널의 (안쪽, 바깥)"""
    i = I_IN if kind == "in" else I_OUT
    return (-(i + LT), -i), (i, i + LT)


def _lock_one(mu, sg, g1, g2, drive, load, side, ceil_wedge):
    """한 가지 경우의 내줌(힘 1 을 줄 때 얻는 힘). 좌표 (s: 막대 방향, q: 옆 또는 앞뒤). 막대는 +s 쪽으로 가는 중.
    drive·load = (s, q) 힘이 닿는 곳. side = (s, q, 계수, 'drive'|'load') 핀 마찰이 막대를 옆으로 미는 힘 sg·계수·(핀이 미는 힘), 없으면 None.
    g1, g2 = (s, 막대 가운데에서 면까지, 종류): 터널 모서리가 막대를 받치는 곳. 종류 'wall'(옆벽, 양쪽 어느 쪽이든) / 'floor'(바닥) / 'ceil'(지붕 — 45° 비탈이라 마찰이 √2 배).
    풀이가 없으면 None"""
    import numpy as np
    choices = []
    for g in (g1, g2):
        choices.append((+1, -1) if g[2] == "wall" else ((+1,) if g[2] == "floor" else (-1,)))
    best = None
    for s1 in choices[0]:
        for s2 in choices[1]:
            sig = (s1, s2)                                   # 접촉 힘 N_i 의 방향(+q 로 밀면 +1)
            fr = [mu * (ceil_wedge if g[2] == "ceil" else 1.0) for g in (g1, g2)]
            qpos = [-sig[0] * g1[1], -sig[1] * g2[1]]        # N_i 가 +q 로 밀면 막대는 −q 쪽 면으로 닿아요
            # 미지수 (N1, N2, 얻는 힘 F)
            # 축:  1 − F − Σ fr_i·σ_i·N_i = 0
            # 옆:  N1 + N2 + S = 0
            # 모멘트(원점 둘레, 토크 = s·F_q − q·F_s):  Σ N_i·g_i + Σ qpos_i·fr_i·σ_i·N_i − q_drive + q_load·F + S·s_side = 0
            A = np.array([[fr[0] * sig[0], fr[1] * sig[1], 1.0],
                          [1.0, 1.0, 0.0],
                          [g1[0] + qpos[0] * fr[0] * sig[0], g2[0] + qpos[1] * fr[1] * sig[1], load[1]]])
            b = np.array([1.0, 0.0, drive[1]])
            if side is not None:
                sp, _, coef, who = side
                if who == "drive":                           # S = sg·coef·1
                    b[1] -= sg * coef
                    b[2] -= sg * coef * sp
                else:                                        # S = sg·coef·F
                    A[1][2] += sg * coef
                    A[2][2] += sg * coef * sp
            try:
                n1, n2, fl = np.linalg.solve(A, b)
            except np.linalg.LinAlgError:
                continue
            if sig[0] * n1 >= -1e-9 and sig[1] * n2 >= -1e-9:
                best = fl if best is None else min(best, fl)
    return best


def lock_mu(kind, plane, scenario, e=None):
    """잠기기 시작하는 마찰 계수(가장 작은 값). plane = 'in'(막대면 안에서 옆으로) / 'pitch'(앞뒤로 기울 때)
    scenario: 'hand_in'(손이 입력 막대 손잡이를 밂), 'pin_in'(레버가 입력 막대를 밂), 'pin_out'(레버가 출력 막대를 밂), 'hand_out'(손이 출력 막대 끝을 밂)"""
    inp = kind == "in"
    rng = S_IN if inp else S_OUT
    (t_out, t_in), (h_in, h_out) = _tunnel_edges(kind)
    e_pin = SH_A if inp else SH_B                         # 핀이 막대 가운데선에서 옆으로 벗어나는 양
    half_w = WR / 2
    z_mid = (ROD_Z0 + ROD_Z1) / 2
    z_pin = (PIN_Z0 + ROD_Z1) / 2 - z_mid                 # 핀이 긴 구멍 벽을 미는 높이(막대 가운데에서)
    z_hand = (HANDLE_TIP - FINGER_L / 2) - z_mid          # 손가락이 손잡이 꼬치를 미는 높이
    worst = 9.0
    for dirn in (+1, -1):
        for d in (-rng, 0.0, rng):
            sp = d                                         # 핀 자리(막대 방향)
            sh = (S_HAND + d) if inp else (H_OUT + d)      # 손이 미는 자리(입력: 손잡이, 출력: 끝)
            s_load_end = (S_HAND + d) if inp else (H_OUT + d)
            if scenario == "hand_in":
                drive_s, load_s, pin_role = sh, sp, "load"
            elif scenario == "pin_in":
                drive_s, load_s, pin_role = sp, s_load_end, "drive"
            elif scenario == "pin_out":
                drive_s, load_s, pin_role = sp, s_load_end, "drive"
            else:
                drive_s, load_s, pin_role = sh, sp, "load"
            for e_sign in (+1, -1):
                for sg in (+1, -1):
                    if plane == "in":
                        q_d = e_sign * e_pin if pin_role == "drive" else 0.0
                        q_l = e_sign * e_pin if pin_role == "load" else 0.0
                        face = half_w
                        gk = ("wall", "wall")
                        qside = e_sign * e_pin
                    else:
                        q_d = z_pin if pin_role == "drive" else (z_hand if inp else 0.0)
                        q_l = z_pin if pin_role == "load" else (z_hand if inp else 0.0)
                        face = ROD_T / 2
                        gk = ("floor", "ceil")
                        qside = None
                    for a_edge in (t_out, t_in):
                        for b_edge in (h_in, h_out):
                            combos = [(a_edge, b_edge, gk)]
                            if plane == "pitch":
                                combos.append((a_edge, b_edge, ("ceil", "floor")))
                            for ea, eb, kk in combos:
                                f = (lambda x: x * dirn)
                                g1 = (f(ea), face, kk[0])
                                g2 = (f(eb), face, kk[1])
                                dr = (f(drive_s), q_d)
                                ld = (f(load_s), q_l)
                                side = None if plane == "pitch" else (f(sp), qside, 1.0, pin_role)
                                # 마찰 계수 를 올려 가며 내줌이 0 이하가 되는 첫 μ
                                prev = None
                                mu_hit = None
                                for k in range(1, 301):
                                    mu = 0.01 * k
                                    fl = _lock_one(mu, sg, g1, g2, dr, ld, side if side is None else (side[0], side[1], mu, side[3]), SQRT2)
                                    if fl is None:
                                        continue
                                    if fl <= 1e-9:
                                        mu_hit = mu
                                        break
                                if mu_hit is not None:
                                    worst = min(worst, mu_hit)
    return worst


# ═════════════════ 움직임·겹침 도우미 ═════════════════
def blocks_named():
    b = tunnel_blocks()
    return {"in_tail": b[0], "out_left": b[1], "in_head": b[2], "out_right": b[3]}


def stop_angles():
    """레버를 돌려 가로 팔 끝 머리가 터널 안쪽 면(위·아래)에 닿는 각(실제 입체)"""
    B = base_asm()
    res = {}
    for sg in (+1, -1):
        res[sg] = bisect_free(lambda t: vol(lever_at(sg * t) ^ B), 25.0, 16)
    return res


def rods_at(phi, dI=0.0, dO=0.0):
    return rod_at("in", d_center("in", phi) + dI), rod_at("out", d_center("out", phi) + dO)


def statics():
    out = dict(board=board_solid(), stage=stage_base(), base=base_asm(), pivot=sk_pivot(), ring=ring_solid())
    for h in HOLE_LUG:
        out["lug" + h] = sk_lug(h)
    return out


KO = dict(board="뒤판", stage="바닥판", base="틀", pivot="받침 꼬치", ring="고리", lever="레버", rin="입력 막대", rout="출력 막대", handle="손잡이 꼬치",
          **{"lug" + h: f"{h} 꼬치" for h in HOLE_LUG})


def movers(phi, dI=0.0, dO=0.0):
    ri, ro = rods_at(phi, dI, dO)
    return dict(lever=lever_at(phi), rin=ri, rout=ro, handle=sk_handle(d_center("in", phi) + dI))


def _bb_hit(a, b, pad=0.05):
    x, y = a.bounding_box(), b.bounding_box()
    return all(x[i] <= y[i + 3] + pad and y[i] <= x[i + 3] + pad for i in range(3))


def pair_overlaps(objs, skip=()):
    """objs: {이름: 입체}. 쌍마다 겹친 부피의 가장 큰 것: (부피, 이름 쌍)"""
    names = list(objs)
    worst, where = 0.0, ""
    for i, a in enumerate(names):
        for b in names[i + 1:]:
            if (a, b) in skip or (b, a) in skip:
                continue
            if not _bb_hit(objs[a], objs[b]):
                continue
            v = vol(objs[a] ^ objs[b])
            if v > worst:
                worst, where = v, f"{KO[a]}와 {KO[b]}"
    return worst, where


def finger_at(d):
    return cyl_z(XI, PY + S_HAND + d, HANDLE_TIP - FINGER_L, HANDLE_TIP, FINGER_R, 48)


TILT = (K.TURN_D - K.SKEWER_D) / HUB_L + (K.FIT_D - K.SKEWER_D) / (K.BOARD_T + BOSS_Z1)    # 레버가 꼬치 위에서 기울 수 있는 각(라디안)


def tilted_lever(phi, az_deg, tilt=None):
    """레버를 꼬치 위에서 기울임(방위 az_deg 쪽 팔이 내려가게). 허브 아랫면이 받침 기둥 윗면에 닿은 채 한쪽이 들려요(그만큼 위로 올림)"""
    th = (TILT if tilt is None else tilt) / DEG
    t = (th * math.sin(az_deg * DEG), -th * math.cos(az_deg * DEG))
    B = base_asm()
    lift = bisect_free(lambda dz: -vol(lever_at(phi, -dz, t) ^ B) + 1.0, 3.0, 8) if False else None
    # 허브 바깥 가장자리가 기둥 윗면에서 1 mm 안쪽으로 들어가지 않게 올림 양을 찾음
    lo, hi = 0.0, 2.0
    for _ in range(14):
        mid = (lo + hi) / 2
        if vol(lever_at(phi, mid, t) ^ B) > 1e-4:
            lo = mid
        else:
            hi = mid
    return lever_at(phi, hi, t)


# ═════════════════ 힘·응력 도우미 ═════════════════
def section_modulus_tower(F, z_load, axis="x", z0=PL_T + 0.2, z1=HOLE_Z1 + 1.0, step=0.5):
    """터널 기둥(세워 뽑아 층이 눕힌 면)을 높이마다 수평으로 잘라, 안쪽 면 높이 z_load 에 힘 F 가 걸릴 때 층 사이 굽힘 응력의 가장 큰 값: (응력, 높이, 단면 넓이)"""
    blk = blocks_named()["in_head"]
    best = (0.0, z0, 0.0)
    z = z0
    while z <= z1 + 1e-9:
        sec = K.D.man_slice(blk, z)
        if not sec.is_empty and sec.area > 0.5:
            s = F * max(0.0, z_load - z) / _modulus(sec, axis)
            if s > best[0]:
                best = (s, z, sec.area)
        z += step
    return best


def skewer_section_modulus():
    return math.pi * K.SKEWER_D ** 3 / 32


def force_combos():
    """손 10 뉴턴으로 억지로 밀 때 레버 핀에 걸리는 힘 (가로 팔 끝 핀, 세로 팔 끝 핀) — 모멘트 균형: 가로 팔 × 힘 = 세로 팔 × 힘.
    손이 입력 막대를 밀고 출력 쪽이 막혔을 때, 손이 출력 막대를 밀고 입력 쪽이 막혔을 때(두 막힘 모두 터널 안쪽 면이 막거나 손으로 잡은 경우)"""
    return {
        "손이 입력 막대를 밀고 출력이 막힘": (PUSH_N, PUSH_N * ARM_A / ARM_B),
        "손이 출력 막대를 밀고 입력이 막힘": (PUSH_N * ARM_B / ARM_A, PUSH_N),
    }


def pivot_moment(fa, fb, z_pin):
    """받침 꼬치가 허브에서 받는 굽힘 모멘트(뒤판에서 허브 아랫면까지는 받침 기둥이 받쳐요). 두 핀 힘(서로 수직)이 z_pin 높이에 걸림 → 허브 아랫면 높이 기준 모멘트"""
    f = math.hypot(fa, fb)
    return f, f * abs(HUB_Z0 - z_pin)


def pin_stress(F):
    """레버 핀(세워 뽑아 층이 핀을 가로지름): 힘이 핀 맨 끝에서 걸린다고 넉넉히 보고(실제로는 막대 두께 안, 끝에서 1~6.5 mm) 뿌리 둥글림 바로 아래 단면의 굽힘 응력에
    뿌리 모서리에 몰리는 몫 1.5배(둥글림 반지름 ÷ 핀 지름 = 1 ÷ 8 일 때)를 곱함"""
    return 1.5 * F * (LV_Z0 - PIN_FIL - PIN_Z0) / (math.pi * PIN_D ** 3 / 32)


def lever_arm_stress(F, arm):
    """레버 팔(판에 누운 층을 따라 굽음): 허브 가까이 팔 단면, 팔 끝에 힘 F"""
    return F * arm / (LV_T * ARM_W ** 2 / 6)


def boss_stress(R):
    """받침 기둥(세워 뽑음): 허브 아랫면이 기둥 윗면 가장자리를 누르는 힘 R, 기둥 뿌리(z = PL_T + 1)에서 굽힘"""
    sec = K.D.man_slice(base_asm(), PL_T + 1.0).intersection(Point(PX, PY).buffer(BOSS_R + 0.5))
    return R * (BOSS_Z1 - PL_T - 1.0) / _modulus(sec, "min"), sec.area


def finger_report():
    """손가락 원기둥(지름 16, 손잡이 꼬치 끝 15 mm)이 입력 막대가 오가는 내내 다른 부품에서 얼마나 떨어지나(입력 막대 자신은 뺌)"""
    S = statics()
    worst, who = 1e9, ""
    wb = 1e9
    for d in (-S_IN, -6.0, 0.0, 6.0, S_IN):
        phi = -math.degrees(math.asin(d / ARM_A))
        fg = finger_at(d)
        others = dict(S)
        others.update(lever=lever_at(phi), rout=rod_at("out", d_center("out", phi)))
        for nm, st in others.items():
            g = float(fg.min_gap(st, 40.0))
            if nm in ("board", "stage"):
                wb = min(wb, g)
            if g < worst:
                worst, who = g, KO[nm]
    return worst, who, wb


# ═════════════════ 뽑는 자세 검사 도우미 ═════════════════
def overhang_layers(m, dz=0.3, allow=1.0):
    """뽑는 자세 입체를 층마다 잘라, 위층이 아래층(45° 비탈 허용)보다 밖으로 나간 넓이: (가장 큰 층의 넓이, 높이)"""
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


PRINTS = {"base": ("틀", base_print), "lever": ("레버", lever_print), "rin": ("입력 막대", lambda: rod_print("in")), "rout": ("출력 막대", lambda: rod_print("out"))}


def thin_report(m, zs):
    """층마다 잘라 두께 2 mm 보다 얇은 곳의 넓이(제곱밀리미터)가 가장 큰 층: (넓이, 높이)"""
    worst, at = 0.0, 0.0
    for z in zs:
        a = K.D.thin_area(K.D.man_slice(m, z), K.MIN_WALL)
        if a > worst:
            worst, at = a, z
    return worst, at


def _fmt(v, n=2):
    return f"{v:.{n}f}"


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="126-frame.stl", label="틀(바닥판 + 막대 터널 4개 + 받침 기둥 + 꼬치 자리 2개, 한 몸)", count=1, make=base_print,
         pose="뒤판에 닿는 바닥판 뒷면을 바닥에 놓고 터널이 위로 서게(조립한 모습 그대로) 뽑아요. 터널 지붕은 뾰족해서 받침(서포트, 허공을 받치는 가는 기둥)이 필요 없어요"),
    dict(file="126-lever.stl", label="ㄱ자 레버(벨 크랭크) — 받침 구멍 + 핀 2개, 한 몸", count=1, make=lever_print,
         pose="앞면(꼬치가 들어오는 쪽)을 바닥에 놓고 핀 두 개가 위로 서게 뽑아요. 받침 필요 없어요. 핀 뿌리는 둥글게 굵어져 있어 층 사이가 잘 버텨요"),
    dict(file="126-rod-in.stl", label="입력 막대(긴 구멍 + 손잡이 꼬치 구멍)", count=1, make=lambda: rod_print("in"),
         pose="납작하게 눕혀 뽑아요(손잡이 꼬치 구멍이 위로 열리게). 받침 필요 없어요"),
    dict(file="126-rod-out.stl", label="출력 막대(긴 구멍)", count=1, make=lambda: rod_print("out"),
         pose="납작하게 눕혀 뽑아요. 받침 필요 없어요"),
]
SKEWERS = [
    dict(len=SK_PIVOT, count=1, use=f"받침 꼬치(레버가 도는 축, 뒤판 {HOLE_PIVOT} 구멍에서 틀의 받침 기둥과 레버를 꿰어 고리까지)", at=[HOLE_PIVOT]),
    dict(len=SK_LUG, count=2, use=f"틀 고정 꼬치(뒤판 {HOLE_LUG[0]}·{HOLE_LUG[1]} 구멍에서 틀의 막힌 구멍 끝까지)", at=list(HOLE_LUG)),
    dict(len=HANDLE_LEN, count=1, use="손잡이 꼬치(입력 막대 끝 구멍에 꽂아 손으로 밀고 당김)", at=[]),
]
RINGS = {2: 1, 4: 0}
BUY = []


# ═════════════════ 검사 ═════════════════
def _mids(phis, lever_fn=lambda p: lever_at(p)):
    out = []
    for p in phis:
        lv = lever_fn(p)
        ri, ro = free_range("in", p, lever=lv), free_range("out", p, lever=lv)
        out.append((ri, ro))
    return out


def check():
    rows = []
    S = statics()
    S_dyn = {k: v for k, v in S.items() if k not in ("board", "stage")}        # 틀·꼬치(뒤판·바닥판은 따로 잼)
    # 1 레버 치수(실제 입체를 잘라 잼)
    pin_sec = K.D.man_slice(lever_local(), PIN_Z0 + 4.0)
    pins = sorted(getattr(pin_sec, "geoms", [pin_sec]), key=lambda g: g.centroid.x)
    hub_sec = K.D.man_slice(lever_local(), HUB_Z0 + 1.0)
    hub_p = max(getattr(hub_sec, "geoms", [hub_sec]), key=lambda g: g.area)
    hole_c = Polygon(hub_p.interiors[0]).centroid                           # 받침 구멍 가운데
    hx, hy = hole_c.x, hole_c.y
    pa, pb = pins[0].centroid, pins[1].centroid
    la, lb = math.hypot(pa.x - hx, pa.y - hy), math.hypot(pb.x - hx, pb.y - hy)
    ang = abs(math.degrees(math.atan2(pa.y - hy, pa.x - hx) - math.atan2(pb.y - hy, pb.x - hx)))
    ang = min(ang, 360 - ang)
    dpin = min(p.bounds[2] - p.bounds[0] for p in pins)
    rows.append(K.row(f"레버 팔 길이 비가 설계표(가로 팔 0.91 : 세로 팔 0.76)와 같음, 두 팔 사이 90 도(레버 입체를 잘라 핀 가운데를 잼)",
                      len(pins) == 2 and abs(la - ARM_A) < 0.05 and abs(lb - ARM_B) < 0.05 and abs(ang - 90.0) < 0.2 and abs(dpin - PIN_D) < 0.1 and abs(la / lb - 0.91 / 0.76) < 0.003,
                      f"받침 구멍 가운데에서 가로 팔 끝 핀까지 {la:.2f} mm, 세로 팔 끝 핀까지 {lb:.2f} mm(모델 0.91 과 0.76 에 50 을 곱한 45.5 와 38), 비 {la / lb:.3f}(설계표 {0.91 / 0.76:.3f}). "
                      f"두 팔 사이 {ang:.1f} 도. 핀 지름 {dpin:.2f} mm, 팔 폭 {ARM_W:g} mm, 판 두께 {LV_T:g} mm"))
    # 2 입력 얼마에 출력 얼마(실제 입체)
    phis = [-PHI_MAX + 0.05, -8.0, 8.0, PHI_MAX - 0.05]
    mm = _mids(phis)
    okm = all(a is not None and b is not None for a, b in mm)
    ratios, ins, outs = [], [], []
    if okm:
        for (ri, ro) in mm:
            mi, mo = (ri[0] + ri[1]) / 2, (ro[0] + ro[1]) / 2
            ins.append(mi)
            outs.append(mo)
            ratios.append(-mo / mi)
    dev = max(abs(r - ARM_B / ARM_A) for r in ratios) if okm else 9.0
    pos_in = max(abs(v) for v in ins) if okm else 0.0
    rows.append(K.row("입력 얼마에 출력 얼마: 입력 막대와 출력 막대가 가는 거리의 비 = 세로 팔 ÷ 가로 팔 (막대를 실제로 밀어 긴 구멍 벽에 닿는 양쪽 끝의 가운데를 잼)".replace("÷", "나누기"),
                      okm and dev < 0.004 and all(i * o < 0 for i, o in zip(ins, outs)),
                      f"레버를 네 자세(왼쪽 아래 끝 가까이·가운데 위·가운데 아래·반대쪽 끝 가까이)에 두고 실제 입체끼리 재면 출력 막대 거리가 입력 막대 거리의 {min(ratios):.4f}~{max(ratios):.4f} 배"
                      f"(팔 길이 비 {ARM_B / ARM_A:.4f}). 그래서 입력 막대를 10 mm 아래로 밀면 출력 막대는 {10 * ARM_B / ARM_A:.1f} mm 오른쪽으로 가고, 힘은 반대로 {ARM_A / ARM_B:.2f}배가 돼요"
                      f"(출력 쪽 힘이 더 작음). 입력 {pos_in:.1f} mm 까지 재어 봄, 위로 밀면 출력은 왼쪽으로 가요(두 막대의 방향이 반대로 재어짐)" if okm else "막대가 닿지 않아요"))
    # 3 양 끝 멈춤
    st = stop_angles()
    out_towers = [blocks_named()["out_left"], blocks_named()["out_right"]]
    gap_out = min(float(lever_at(sg * (PHI_MAX - 0.05)).min_gap(t_, 30.0)) for sg in (+1, -1) for t_ in out_towers)
    bi_tail, bi_head = blocks_named()["in_tail"], blocks_named()["in_head"]
    d_stop = S_IN
    eng = []
    for d_ in (S_IN + 0.3, -(S_IN + 0.3)):
        rb = rod_at("in", d_).bounding_box()
        eng.append((bi_tail.bounding_box()[4] - rb[1]) if d_ > 0 else (rb[4] - bi_head.bounding_box()[1]))     # 막대 끝이 터널 안쪽 면에서 터널 속으로 들어간 길이
    eng_o = []
    for d_ in (S_OUT + 0.3, -(S_OUT + 0.3)):
        rb = rod_at("out", d_).bounding_box()
        bo = blocks_named()
        eng_o.append((bo["out_left"].bounding_box()[3] - rb[0]) if d_ > 0 else (rb[3] - bo["out_right"].bounding_box()[0]))
    rows.append(K.row("양 끝 멈춤: 레버 가로 팔 끝 머리가 터널 안쪽 면에 닿아 서요(레버를 돌려 입체로 잼). 입력 막대는 가운데에서 위아래로 12 mm, 모델 15도에 가까운 각",
                      all(st[sg] is not None and abs(st[sg] - PHI_MAX) < 0.15 for sg in (+1, -1)) and gap_out >= 0.4 and min(eng) >= 2.0 and min(eng_o) >= 2.0,
                      f"레버가 가운데에서 위쪽으로 {st[-1]:.2f} 도, 아래쪽으로 {st[1]:.2f} 도 돌면 멈춰요(계산 {PHI_MAX:.2f} 도, 모델 15 도). 그때 입력 막대는 {S_IN:g} mm, 출력 막대는 {S_OUT:.2f} mm 가요. "
                      f"멈춘 자세에서 세로 팔 끝 머리와 출력 터널 안쪽 면 사이 {gap_out:.2f} mm 남아 입력 쪽에서 먼저 멈춰요. 막대가 끝까지 물러나도 입력 막대 끝은 터널 속으로 {min(eng):.1f} mm, "
                      f"출력 막대 끝은 {min(eng_o):.1f} mm 들어 있어 터널에서 빠지지 않아요"))
    # 4 터널 안 놀음
    B = base_asm()
    lat = bisect_free(lambda t: vol(rod_at("in").translate((t, 0, 0)) ^ B), 2.0, 14)
    lat2 = bisect_free(lambda t: vol(rod_at("in").translate((-t, 0, 0)) ^ B), 2.0, 14)
    up = bisect_free(lambda t: vol(rod_at("in").translate((0, 0, t)) ^ B), 3.0, 14)
    latb = bisect_free(lambda t: vol(rod_at("out").translate((0, t, 0)) ^ B), 2.0, 14)
    lat_o = (lat + lat2) / 2 if lat is not None and lat2 is not None else None
    sp_in = (I_IN + LT) * 2
    rows.append(K.row("막대를 곧게 이끎: 막대는 터널 둘에 꿰여 옆으로 한쪽 0.3 mm 만 놀고, 앞으로 들리는 양도 작아요(막대를 옆·앞으로 밀어 터널에 닿는 양을 잼)",
                      lat is not None and lat2 is not None and up is not None and latb is not None and 0.2 <= lat <= 0.4 and 0.2 <= lat2 <= 0.4 and 0.2 <= latb <= 0.4 and up <= 1.0,
                      f"입력 막대는 옆으로 {lat:.2f} mm·{lat2:.2f} mm, 출력 막대는 {latb:.2f} mm 놀아요. 입력 막대가 앞으로 들리는 양 {up:.2f} mm(터널 천장 비탈에 막대 윗모서리가 닿음). "
                      f"터널 둘의 안쪽 면 사이 {2 * I_IN:g} mm(입력), {2 * I_OUT:g} mm(출력). 막대가 가장 기울 수 있는 각은 옆 틈 0.6 mm 를 터널 둘 사이로 나눈 {math.degrees(0.6 / (2 * I_IN)):.2f} 도쯤" if None not in (lat, lat2, up, latb) else "터널에 안 닿아요"))
    # 5 끼임(잠김) 한계
    sc = [("in", "hand_in", "손이 입력 막대 손잡이를 밂"), ("in", "pin_in", "레버가 입력 막대를 밂(출력 쪽을 밀 때)"),
          ("out", "pin_out", "레버가 출력 막대를 밂"), ("out", "hand_out", "손이 출력 막대 끝을 밂(거꾸로)")]
    lk = {(k, sc_, pl): lock_mu(k, pl, sc_) for k, sc_, _ in sc for pl in ("in", "pitch")}
    for kind, nm in (("in", "입력"), ("out", "출력")):
        vals = {k: v for k, v in lk.items() if k[0] == kind}
        mn = min(vals.values())
        det = "; ".join(f"{lab}: 막대면 안 {min(9.0, lk[(kind, s_, 'in')]):.2f}, 앞뒤 기울기 {('끼임 없음' if lk[(kind, s_, 'pitch')] >= 9 else format(lk[(kind, s_, 'pitch')], '.2f'))}"
                        for k_, s_, lab in sc if k_ == kind)
        rows.append(K.row(f"{nm} 막대 끼임: 모든 접촉(핀·터널 벽·바닥·천장)이 같은 마찰일 때 잠기기 시작하는 마찰 계수가 {MU_LOCK_MIN:.2f}(기준 {MU_OK:g} 의 1.4배보다 큼) 이상",
                          mn >= MU_LOCK_MIN,
                          f"가장 나쁜 경우 {mn:.2f}. 레버 끝은 호를 그려 핀이 긴 구멍 속에서 옆으로 미끄러지므로 핀 마찰이 막대를 옆으로 미는 힘(핀이 미는 힘의 마찰 계수 배)을 만들고, "
                          f"그 힘과 힘이 닿는 높이·옆 자리 때문에 막대가 터널 모서리 두 곳에 끼는 마찰을 넣어 풀었어요(터널 안쪽·바깥쪽 모서리 네 조합, 막대 가운데·양끝 자리, 두 방향, 천장 비탈 마찰 1.41배). {det}"))
    # 레버 받침 끼임(허브)
    f_res = math.hypot(PUSH_N, PUSH_N * ARM_A / ARM_B)
    mu_piv = PUSH_N * ARM_A / (f_res * K.SKEWER_D / 2 * 1.0)
    rows.append(K.row("레버 받침 끼임: 받침 꼬치와 허브 사이 마찰이 레버를 못 돌릴 만큼 크지 않음(어떤 마찰이든 잠기려면 필요한 마찰 계수가 아주 큼)", mu_piv > 3.0 * MU_LOCK_MIN,
                      f"손 10 뉴턴이 가로 팔 끝에 걸리면 레버를 돌리는 토크 {PUSH_N * ARM_A:.0f}(뉴턴 mm), 허브가 꼬치를 누르는 힘 최대 {f_res:.1f} 뉴턴이고, 마찰이 거스르는 토크는 마찰 계수 곱하기 {f_res * K.SKEWER_D / 2:.0f}. "
                      f"그래서 마찰 계수가 {mu_piv:.1f} 를 넘어야 잠겨요(실제 마찰 0.2~0.8)"))
    # 6 부품 겹침(여러 자세, 놀음 포함)
    worst, where = 0.0, ""
    cnt = 0
    for ph in (-PHI_MAX + 0.7, -8.0, 0.0, 8.0, PHI_MAX - 0.7):
        for dI, dO in ((0.0, 0.0), (0.27, -0.27), (-0.27, 0.27)):
            objs = dict(S_dyn)
            objs.update(movers(ph, dI, dO))
            v, w = pair_overlaps(objs)
            for nm_ in ("board", "stage"):
                for k_, m_ in movers(ph, dI, dO).items():
                    if _bb_hit(m_, S[nm_]):
                        vv = vol(m_ ^ S[nm_])
                        if vv > v:
                            v, w = vv, f"{KO[k_]}와 {KO[nm_]}"
            cnt += 1
            if v > worst:
                worst, where = v, f"{w}, 레버 {ph:.1f} 도, 막대 놀음 {dI:+.2f}·{dO:+.2f}"
    # 레버가 받침 꼬치 위에서 옆으로 놀 때(꼬치 구멍 틈)
    lev_play = (K.TURN_D - K.SKEWER_D) / 2
    wl = 0.0
    for ph in (-8.0, 0.0, 8.0):
        for dx, dy in ((lev_play, 0), (-lev_play, 0), (0, lev_play), (0, -lev_play)):
            lv = lever_at(ph).translate((dx, dy, 0))
            wl = max(wl, vol(lv ^ base_asm()))
            ri, ro = rods_at(ph)
            ok_free = free_range("in", ph, lever=lv) is not None and free_range("out", ph, lever=lv) is not None
            if not ok_free:
                wl = max(wl, 1.0)
    rows.append(K.row("부품 겹침 0 (레버·입력 막대·출력 막대·손잡이 꼬치를 레버 5자세 × 막대 놀음 3가지로, 틀·꼬치·고리·뒤판·바닥판 포함, 쌍마다 따로 잼)", worst <= 0.01 and wl <= 0.01,
                      f"{cnt} 자세에서 가장 큰 겹침 {worst:.5f} 세제곱밀리미터 {where}. 레버가 받침 꼬치 위에서 옆으로 {lev_play:.2f} mm 놀아도(구멍 틈) 틀과의 겹침 {wl:.5f}, 막대가 들어갈 긴 구멍 틈은 남아요"
                      f"(레버 끝 머리가 터널 안쪽 면에 닿는 멈춤 자세 바로 앞 {0.7:g} 도까지 잼)"))
    # 7 레버가 꼬치 위에서 기울 때
    tmin, tmax_up, ovb = 99.0, -99.0, 0.0
    free_ok = True
    for ph in (-PHI_MAX + 0.9, 0.0, PHI_MAX - 0.9):
        for az in range(0, 360, 45):
            lv = tilted_lever(ph, az)
            ovb = max(ovb, vol(lv ^ base_asm()))
            ax_, ay_ = PX - ARM_A * math.cos(ph * DEG), PY - ARM_A * math.sin(ph * DEG)
            bx_, by_ = PX + ARM_B * math.sin(ph * DEG), PY - ARM_B * math.cos(ph * DEG)
            tips = []
            for (cx, cy) in ((ax_, ay_), (bx_, by_)):
                col = lv ^ cyl_z(cx, cy, 0.0, LV_Z0 - 1.0, PIN_D / 2 + 1.5, 48)
                tips.append(col.bounding_box()[2])
            tmin, tmax_up = min(tmin, min(tips)), max(tmax_up, max(tips))
            ri, ro = free_range("in", ph, lever=lv), free_range("out", ph, lever=lv)
            if ri is None or ro is None:
                free_ok = False
    rows.append(K.row(f"레버가 꼬치 위에서 기울어도 닿거나 빠지지 않음: 받침(허브) 길이 {HUB_L:g} mm, 틈 ÷ 받침 길이로 기우는 각 {math.degrees(TILT):.2f} 도(레버를 8방향으로 기울여 입체로 잼)".replace("÷", "나누기"),
                      ovb <= 0.01 and free_ok and tmin >= PL_T + 0.5 and ROD_Z1 - tmax_up >= 2.0 and HUB_L >= 10.0 - 1e-9,
                      f"꼬치 구멍 틈 {K.TURN_D - K.SKEWER_D:.2f} mm 를 허브 {HUB_L:g} mm 로 나누고 뒤판 구멍·받침 기둥 구멍 틈 {K.FIT_D - K.SKEWER_D:.2f} mm 를 {K.BOARD_T + BOSS_Z1:g} mm 로 나눈 것을 더해 {math.degrees(TILT):.2f} 도. "
                      f"기운 레버와 틀의 겹침 {ovb:.4f}, 막대가 들어갈 틈은 남아요. 핀 끝이 가장 낮을 때 바닥판 위 {tmin - PL_T:.1f} mm(0.5 이상), 가장 높을 때 막대 윗면 아래 {ROD_Z1 - tmax_up:.1f} mm(2 이상) 라 핀이 긴 구멍에서 빠지지 않아요. "
                      f"레버 판 아랫면과 막대 윗면 사이 {LV_Z0 - ROD_Z1:g} mm"))
    rows += check_more(S, S_dyn)
    return rows


def check_more(S, S_dyn):
    rows = []
    # 8 멈춤과 억지로 밀 때 힘이 지나가는 길
    fc = force_combos()
    fa_max = max(v[0] for v in fc.values())
    fb_max = max(v[1] for v in fc.values())
    s_pinA, s_pinB = pin_stress(fa_max), pin_stress(fb_max)
    s_armA, s_armB = lever_arm_stress(fa_max, ARM_A), lever_arm_stress(fb_max, ARM_B)
    z_t = (LV_Z0 + LV_Z1) / 2
    tw_x = section_modulus_tower(fa_max, z_t, "x")
    f_piv, m_piv = max((pivot_moment(a, b, (PIN_Z0 + ROD_Z1) / 2) for a, b in fc.values()), key=lambda r: r[1])
    sk_sig = m_piv / skewer_section_modulus()
    # 허브 아랫면(받침 기둥 윗면)이 받는 힘과 받침 기둥 뿌리 응력
    r_t = m_piv / HUB_L
    r_b = f_piv + r_t
    bs, b_area = boss_stress(r_b)
    # 손잡이 꼬치(손 10 뉴턴, 옆으로)
    z_f = HANDLE_TIP - FINGER_L / 2
    sig_h = PUSH_N * (z_f - ROD_Z1) / skewer_section_modulus()
    # 막대 몸: 긴 구멍 옆 두 살이 막대 방향 힘을 받음, 핀이 긴 구멍 벽을 누르는 압력
    strip = (WR - SLOT_L) / 2 * ROD_T
    sig_rod = fb_max / (2 * strip)
    press = fb_max / (PIN_D * (ROD_Z1 - PIN_Z0))
    sig_hand = PUSH_N / ((WR - K.FIT_D) * ROD_T)
    pla = dict(핀=max(s_pinA, s_pinB), 레버팔=max(s_armA, s_armB), 터널기둥=tw_x[0], 받침기둥=bs, 막대살=sig_rod, 막대몸=sig_hand)
    wpla = max(pla.values())
    rows.append(K.row(f"양 끝 멈춤과 억지로 밀 때(손 {PUSH_N:g} 뉴턴, 입력·출력 어느 쪽을 밀고 반대쪽이 막힌 가장 나쁜 조합): 힘이 지나가는 길의 응력이 출력 부품은 {SIGMA_MAX:g}, 꼬치는 {SKEWER_BEND:g}(제곱밀리미터당 뉴턴) 아래",
                      wpla < SIGMA_MAX and sk_sig < SKEWER_BEND and sig_h < SKEWER_BEND,
                      f"손이 입력 막대를 밀고 출력 쪽이 막히면 핀에 걸리는 힘은 가로 팔 끝 {fc['손이 입력 막대를 밀고 출력이 막힘'][0]:.1f}, 세로 팔 끝 {fc['손이 입력 막대를 밀고 출력이 막힘'][1]:.1f} 뉴턴(모멘트 균형), "
                      f"반대로 출력 막대를 밀고 입력이 막히면 {fc['손이 출력 막대를 밀고 입력이 막힘'][0]:.1f}, {fc['손이 출력 막대를 밀고 입력이 막힘'][1]:.1f} 뉴턴. 가로 팔 끝 머리가 터널 안쪽 면에 닿아 멈추면 그 힘이 머리에서 터널 기둥으로 가요. "
                      f"세워 뽑아 층이 가로지르는 곳: 레버 핀 뿌리(핀 맨 끝에 힘이 걸리고 뿌리 모서리에 1.5배 몰린다고 넉넉히 셈, 뿌리는 1 mm 둥글림) {pla['핀']:.2f}, 터널 기둥(높이 {tw_x[1]:.1f} 에서 잘라 층 사이 굽힘) {tw_x[0]:.2f}, 받침 기둥 뿌리 {bs:.2f}. "
                      f"층 방향으로 힘을 받는 곳: 레버 팔 {pla['레버팔']:.2f}, 막대 긴 구멍 옆 살 {sig_rod:.2f}(핀이 구멍 벽을 누르는 압력 {press:.2f}), 막대 몸 {sig_hand:.2f}. "
                      f"받침 꼬치 굽힘 {sk_sig:.1f}(허브에 걸리는 힘 {f_piv:.1f} 뉴턴, 허브 아랫면 위 {HUB_L:g} mm 의 짧은 팔), 손잡이 꼬치(손가락 가운데가 막대 앞면에서 {z_f - ROD_Z1:.1f} mm) 굽힘 {sig_h:.1f}. 대나무 굽힘 기준 {SKEWER_BEND:g}"))
    # 9 손잡이·손가락
    fg, who, fb = finger_report()
    rows.append(K.row("손잡이: 꼬치가 막대 속에 8 mm 물림(막힌 끝 3 mm), 꼬치 끝은 뒤판 앞 60 mm 이내, 손가락(지름 16 mm 원기둥이 꼬치 끝 15 mm 를 감쌈)이 입력 막대가 오가는 내내 뒤판·바닥판·다른 부품에서 12 mm 이상",
                      HANDLE_DEPTH >= 8.0 and K.FIT_D / 2 < WR / 2 - 2 and ROD_T + HANDLE_PAD - HANDLE_DEPTH >= 2.0 and HANDLE_TIP <= 60.0 and fg >= 12.0 and fb >= 12.0 and S_HAND - FINGER_R - (I_IN + LT) >= 12.0 + S_IN - 0.01,
                      f"손잡이 꼬치 {HANDLE_LEN} mm 가 막대 앞면(구멍 둘레만 {HANDLE_PAD:g} mm 돋움) 아래 {HANDLE_DEPTH:g} mm 구멍(막힌 끝 {ROD_T + HANDLE_PAD - HANDLE_DEPTH:g})에 들어가고 {HANDLE_LEN - HANDLE_DEPTH:g} mm 나와요. 꼬치 끝은 뒤판 앞면에서 {HANDLE_TIP:g} mm. "
                      f"손가락 원기둥(막대 위 5자세)은 입력 막대 자신을 뺀 부품 중 가장 가까운 것({who})에서 {fg:.1f} mm, 뒤판·바닥판에서 {fb:.1f} mm 떨어져요. 손잡이 구멍은 긴 구멍 가운데에서 {S_HAND:g} mm 머리 쪽이라 막대가 아래로 {S_IN:g} mm 내려와도 위쪽 터널 바깥 면에서 {S_HAND - S_IN - (I_IN + LT):.0f} mm 위에 있어요"
                      f"(손가락 반지름 {FINGER_R:g} 을 빼도 {S_HAND - S_IN - (I_IN + LT) - FINGER_R:.0f} mm). 출력 막대는 오른쪽 끝을 손가락 끝으로 밀고 당겨도 돼요"))
    # 10 무대 안
    xmin, xmax, ymin, ymax = 9e9, -9e9, 9e9, -9e9
    for ph in (-PHI_MAX + 0.3, 0.0, PHI_MAX - 0.3):
        for k_, m_ in {**movers(ph), "finger": finger_at(d_center("in", ph))}.items():
            bb = m_.bounding_box()
            xmin, xmax, ymin, ymax = min(xmin, bb[0]), max(xmax, bb[3]), min(ymin, bb[1]), max(ymax, bb[4])
    bbb = base_asm().bounding_box()
    xmin, xmax, ymin, ymax = min(xmin, bbb[0]), max(xmax, bbb[3]), min(ymin, bbb[1]), max(ymax, bbb[4])
    rows.append(K.row("모든 자세에서 뒤판 폭 안(가로 마이너스 115에서 115 mm), 위는 뒤판 위 끝 아래, 아래는 바닥판 위", xmin > K.BOARD_X[0] + 2 and xmax < K.BOARD_X[1] - 2 and ymax < K.BOARD_Y[1] and ymin > K.BASE_TOP + 4.0,
                      f"틀·레버·막대·손가락 원기둥을 레버 세 자세(양 끝 가까이·가운데)에서 합쳐 가로 {xmin:.1f}~{xmax:.1f} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}), 세로 {ymin:.1f}~{ymax:.1f} mm(바닥판 윗면 {K.BASE_TOP:g}, 뒤판 위 끝 {K.BOARD_Y[1]:g})"))
    # 11 헛도는 양
    r0 = free_range("in", 0.0)
    q0 = free_range("out", 0.0)
    w_in, w_out = r0[1] - r0[0], q0[1] - q0[0]
    lost_in = w_in + w_out * ARM_A / ARM_B
    lost_out = w_out + w_in * ARM_B / ARM_A
    lost_deg = math.degrees(w_in / ARM_A + w_out / ARM_B)
    rows.append(K.row("구멍 놀음으로 헛도는 양을 잼: 핀과 긴 구멍 틈 한쪽 0.3 mm(막대를 실제로 밀어 양쪽 끝을 잼). 방향을 바꿀 때 입력이 얼마나 헛움직이는지 글에 적음", 0.5 <= w_in <= 0.7 and 0.5 <= w_out <= 0.7,
                      f"레버를 가운데에 두고 막대를 밀어 보니 입력 막대는 핀에 대해 {w_in:.2f} mm, 출력 막대는 {w_out:.2f} mm 놀아요(핀 지름 {PIN_D:g}, 긴 구멍 폭 {SLOT_W:g}). "
                      f"그래서 손이 방향을 바꾸면 입력 막대를 {lost_in:.1f} mm 쯤(레버 {lost_deg:.1f} 도) 움직여야 출력 막대가 따라 움직이기 시작해요(출력 막대로는 {lost_out:.1f} mm). 레버가 받침 꼬치 위에서 놀아 생기는 양은 {K.TURN_D - K.SKEWER_D:.1f} mm 이하라 더하지 않았어요"))
    # 12 살 두께
    walls = {}
    for nm, sec in (("레버_받침구멍", K.D.man_slice(lever_local(), LV_Z0 + 2.0)), ("레버_허브", K.D.man_slice(lever_local(), HUB_Z0 + 1.0)),
                    ("입력막대_손잡이구멍", K.D.man_slice(rod_local("in"), ROD_Z0 + HANDLE_DEPTH - 0.5 + 0.0 + 1.5)), ("입력막대_긴구멍", K.D.man_slice(rod_local("in"), ROD_Z0 + 5.0)),
                    ("출력막대_긴구멍", K.D.man_slice(rod_local("out"), ROD_Z0 + 5.0)), ("틀_받침기둥", K.D.man_slice(base_asm(), PL_T + 2.0)), ("틀_꼬치자리", K.D.man_slice(base_asm(), 6.0))):
        mw = K.min_wall(sec)
        if mw is not None:
            walls[nm] = mw
    walls.update(터널_벽=WALL, 터널_지붕=WALL, 레버_핀둘레=PIN_BOSS_R - PIN_D / 2, 막대_긴구멍끝=(WR - SLOT_L) / 2, 막대_손잡이구멍바닥=ROD_T + HANDLE_PAD - HANDLE_DEPTH,
                 꼬치자리_위=LUG_Z1 - LUG_HOLE_Z1 - K.FIT_D / 2, 꼬치자리_옆=LUG_R - K.FIT_D / 2, 틀_바닥판=PL_T, 레버_판=LV_T, 받침기둥_옆=BOSS_R - K.FIT_D / 2)
    ths = {}
    for nm, (lab, fn) in PRINTS.items():
        m_ = fn()
        zs = [0.5 + 1.0 * k for k in range(int((m_.bounding_box()[5] - 0.5) // 1.0) + 1)]
        ths[nm] = thin_report(m_, zs)[0]
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    rows.append(K.row("살 두께 2 mm 이상(구멍 둘레는 잘라서 재고, 나머지는 설계 치수. 층마다 잘라 2 mm 보다 얇은 곳의 넓이도 잼)", wmin >= K.MIN_WALL - 1e-9 and max(ths.values()) < 1.0,
                      f"가장 얇은 곳 {wmin:.2f} mm({wname.replace('_', ' ')}). " + ", ".join(f"{k.replace('_', ' ')} {v:.2f}" for k, v in sorted(walls.items(), key=lambda kv: kv[1])[:8])
                      + f". 층마다 잘라 2 mm 보다 얇은 곳의 넓이(제곱밀리미터): 틀 {ths['base']:.2f}, 레버 {ths['lever']:.2f}, 입력 막대 {ths['rin']:.2f}, 출력 막대 {ths['rout']:.2f}"))
    # 13 서포트 없이·한 덩어리·물샐틈없음
    rep, ok_ov, ok_wt, bad_wt = [], True, True, []
    for nm, (lab, fn) in PRINTS.items():
        m_ = fn()
        area, at = overhang_layers(m_)
        pieces = len(m_.decompose())
        wt = _watertight(m_)
        bb = m_.bounding_box()
        rep.append(f"{lab} {area:.1f}")
        ok_ov &= area < 1.0 and pieces == 1 and abs(bb[2]) < 1e-6
        ok_wt &= wt
        if not wt:
            bad_wt.append(lab)
    rows.append(K.row("서포트 없이 뽑음(층마다 잘라 위층이 45도 보다 밖으로 나간 넓이가 0), 부품마다 한 덩어리, 바닥이 출력판에", ok_ov,
                      "뽑는 자세에서 가장 큰 층의 넓이(제곱밀리미터): " + ", ".join(rep) + ". 터널 지붕과 꼬치 자리 막힌 끝은 45도 뾰족 지붕이고, 레버는 핀이 위로 서게 뒤집어 뽑아요"))
    rows.append(K.row("STL 이 물샐틈없음(저장했다 다시 읽어 확인)", ok_wt, "부품 4가지 모두 물샐틈없어요" if ok_wt else "구멍 있음: " + ", ".join(bad_wt)))
    # 14 조립 순서(입체 경로)
    pw, pwhere = 0.0, ""
    base = base_asm()
    for dd in [140.0, 100.0, 70.0, 50.0, 40.0, 30.0, 20.0, 10.0, 4.0, 1.0, 0.0]:                  # 입력 막대를 위에서 꼬리부터 밀어 넣음
        v = vol(rod_at("in", dd) ^ base)
        if v > pw:
            pw, pwhere = v, f"입력 막대를 {dd:g} mm 남기고 넣을 때"
    for dd in [140.0, 100.0, 70.0, 50.0, 40.0, 30.0, 20.0, 10.0, 4.0, 1.0, 0.0]:                  # 출력 막대를 오른쪽에서 꼬리(왼쪽)부터 밀어 넣음
        v = vol(rod_at("out", dd) ^ base) + vol(rod_at("out", dd) ^ rod_at("in"))
        if v > pw:
            pw, pwhere = v, f"출력 막대를 {dd:g} mm 남기고 넣을 때"
    for dz in [60.0, 40.0, 20.0, 10.0, 5.0, 2.0, 0.5, 0.0]:                                       # 레버를 앞에서 곧게 내림(핀이 긴 구멍으로)
        lv = lever_at(0.0, dz)
        v = vol(lv ^ base) + vol(lv ^ rod_at("in")) + vol(lv ^ rod_at("out")) + vol(lv ^ sk_pivot())
        if v > pw:
            pw, pwhere = v, f"레버를 {dz:g} mm 위에서 내릴 때"
    for dz in [30.0, 15.0, 5.0, 0.0]:                                                              # 손잡이 꼬치를 앞에서 꽂음
        sk = sk_handle().translate((0, 0, dz))
        v = vol(sk ^ rod_at("in")) + vol(sk ^ lever_at(0.0)) + vol(sk ^ base)
        if v > pw:
            pw, pwhere = v, f"손잡이 꼬치를 {dz:g} mm 남기고 꽂을 때"
    for dz in [30.0, 10.0, 0.0]:                                                                   # 고리를 앞에서 밀어 넣음
        rg = ring_solid().translate((0, 0, dz))
        v = vol(rg ^ sk_pivot()) + vol(rg ^ lever_at(0.0))
        if v > pw:
            pw, pwhere = v, f"고리를 {dz:g} mm 남기고 끼울 때"
    rows.append(K.row("조립 순서(입체 경로): 틀 → 입력 막대(위에서 꼬리부터) → 출력 막대(오른쪽에서 꼬리부터) → 레버(앞에서 곧게) → 고리 → 손잡이 꼬치에서 걸리는 곳 없음".replace("→", "다음"), pw <= 0.01,
                      f"가장 큰 겹침 {pw:.4f} 세제곱밀리미터 {pwhere}".rstrip() + ". 막대는 꼬리가 앞서고 막대 몸 폭·두께가 터널 구멍보다 작아 터널 둘을 곧게 지나가요. 레버는 막대가 가운데 자리에 있을 때 핀이 긴 구멍 위로 내려가야 해서 막대를 먼저 가운데에 두어요"))
    # 15 꼬치
    lens_ok = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS)
    sk_all = dict(piv=sk_pivot(), h=sk_handle(), l1=sk_lug(HOLE_LUG[0]), l2=sk_lug(HOLE_LUG[1]))
    ov = 0.0
    for k_, sk in sk_all.items():
        for m_ in (lever_at(0.0), base_asm(), rod_at("in"), rod_at("out"), ring_solid()):
            ov = max(ov, vol(sk ^ m_))
        ov = max(ov, vol(sk ^ board_solid()))
    tip_beyond = SK_PIVOT_TIP - (LV_Z1 + RING_T)
    rows.append(K.row("꼬치: 길이 5 mm 단위·15 mm 이상, 꼬치 끝이 고리 앞으로 5 mm 쯤, 꼬치와 구멍이 겹치지 않음(실제 지름으로 잼), 꼬치 외팔 60 mm 이내, 막힌 구멍 속 꼬치",
                      lens_ok and ov <= 0.01 and 4.0 <= tip_beyond <= 6.0 and HANDLE_TIP <= 60.0 and SK_PIVOT_TIP <= 60.0 and LUG_HOLE_Z1 - (SK_LUG - K.BOARD_T) >= 0.3 and LUG_Z1 - LUG_HOLE_Z1 - K.FIT_D / 2 >= 2.0,
                      f"받침 꼬치 {SK_PIVOT} mm(뒤판 {K.BOARD_T:g}, 틀 바닥판 {PL_T:g}과 받침 기둥, 허브 {HUB_L:g}, 고리 {RING_T:g}을 지나 앞으로 {tip_beyond:.1f}), 꼬치 끝은 뒤판 앞 {SK_PIVOT_TIP:g} mm. "
                      f"틀 고정 꼬치 {SK_LUG} mm 둘은 뒤판을 지나 틀 막힌 구멍 속 {SK_LUG - K.BOARD_T:g} mm 까지(구멍 끝 {LUG_HOLE_Z1:g}), 뒤로 나오지 않아요. 손잡이 꼬치 {HANDLE_LEN} mm. "
                      f"실제 꼬치 지름 {K.SKEWER_D:g} 로 잰 꼬치와 부품 겹침 {ov:.5f}. 고리는 {RING_T:g} mm 한 개"))
    # 16 구멍 자리
    ok_h = all(K.name_of(*K.hole(h)) == h for h in (HOLE_PIVOT,) + HOLE_LUG) and abs(K.hole(HOLE_PIVOT)[0] - PX) < 1e-9 and abs(K.hole(HOLE_PIVOT)[1] - PY) < 1e-9
    rows.append(K.row("꼬치 자리가 뒤판 구멍 위(받침 꼬치 O7, 틀 고정 H6·Q1), 구멍 격자에 없는 막대 자리는 틀 안에서 재어 놓음", ok_h and K.FIT_D - K.SKEWER_D >= 0.05 and K.TURN_D > K.FIT_D,
                      f"받침 꼬치 {HOLE_PIVOT} {K.hole(HOLE_PIVOT)}, 틀 고정 꼬치 {HOLE_LUG[0]} {K.hole(HOLE_LUG[0])}, {HOLE_LUG[1]} {K.hole(HOLE_LUG[1])}. 입력 막대 가운데선 x = {XI:.2f}, 출력 막대 가운데선 y = {YO:.2f}(레버 핀 자리 {AX:g}·{BY:g} 에서 핀이 호를 그리며 옆으로 밀리는 양의 반만큼 옮겨 긴 구멍 가운데로 오가게 함). "
                      f"받침 기둥·틀 꼬치 구멍 지름 {K.FIT_D:g}(꼭 끼움, 꼬치 {K.SKEWER_D:g}), 레버 구멍 {K.TURN_D:g}(도는 구멍)"))
    # 17 큰 부품
    fv = vol(base_asm()) / 1000
    rows.append(K.row("큰 부품 속 비우기·무게: 틀 부피 80 세제곱센티미터 아래(띠 모양 바닥판이라 속이 꽉 찬 덩어리가 아님)", fv < 80.0,
                      f"틀 {fv:.1f} 세제곱센티미터(약 {fv * 1.24:.0f} g), 레버 {vol(lever_local()) / 1000:.1f}, 입력 막대 {vol(rod_local('in')) / 1000:.1f}, 출력 막대 {vol(rod_local('out')) / 1000:.1f}. 바닥판 두께 {PL_T:g} mm 의 띠(폭 {BLOCK_W + 1:g} mm 와 16 mm)라 가운데가 뚫려 있어요"))
    return rows


# ═════════════════ 글 ═════════════════
RATIO = ARM_B / ARM_A
_RI, _RO = free_range("in", 0.0), free_range("out", 0.0)
LOST_IN = (_RI[1] - _RI[0]) + (_RO[1] - _RO[0]) * ARM_A / ARM_B          # 입력 막대 쪽에서 본 헛도는 양
LOST_DEG = math.degrees((_RI[1] - _RI[0]) / ARM_A + (_RO[1] - _RO[0]) / ARM_B)
SKC = ("#d9b47a", "#6b4f2a")

GUIDE = dict(
    principle="벨 크랭크 레버는 ㄱ자 모양의 레버(지레)예요. 한 점(받침 꼬치)을 중심으로 돌고, 두 팔 사이가 직각이에요. 한 팔 끝을 위아래로 밀면 다른 팔 끝은 좌우로 움직여요. "
              "그래서 밀고 당기는 방향을 직각으로 꺾어 줘요. 자전거 브레이크 줄이 방향을 바꾸거나 낡은 기계가 힘의 방향을 바꿀 때 써요. "
              f"가로 팔은 {ARM_A:g} mm, 세로 팔은 {ARM_B:g} mm 라서 입력 막대를 10 mm 밀면 출력 막대는 {10 * RATIO:.1f} mm 가요. 팔 길이의 비가 곧 움직이는 거리의 비예요. "
              f"대신 힘은 반대예요. 짧게 움직이는 출력 막대의 힘이 입력 막대 힘의 {1 / RATIO:.2f}배가 돼요(짧은 팔 쪽이 힘이 더 세요). "
              "막대는 터널(네모 구멍) 둘을 꿰어 곧게만 가요. 레버 끝의 핀(작은 기둥)은 막대의 긴 구멍 속에서 살짝 미끄러져요. 그래서 레버의 호 모양 움직임이 곧은 움직임으로 바뀌어요.",
    steps=[
        f"꼬치를 잘라요. {SK_PIVOT} mm 1개(레버 받침), {SK_LUG} mm 2개(틀 고정), {HANDLE_LEN} mm 1개(손잡이). 자른 끝은 사포로 다듬어요. 고리는 {RING_T} mm 짜리 1개를 써요.",
        f"틀을 뒤판 앞면에 대고, 틀 뒤의 꼬치 구멍 두 개를 그림의 {HOLE_LUG[0]}·{HOLE_LUG[1]} 구멍에 맞춰요. {SK_LUG} mm 꼬치 두 개를 뒤판 뒤에서 밀어 틀 속 끝까지 넣어요.",
        "입력 막대를 틀 위쪽에서 꼬리(짧은 쪽 끝)부터 터널 둘에 꿰어 아래로 밀어 넣어요. 긴 구멍이 레버 받침 기둥 옆에 오고, 손잡이 구멍은 위로 나오게 해요.",
        "출력 막대를 틀 오른쪽에서 꼬리(짧은 쪽 끝)부터 터널 둘에 꿰어 왼쪽으로 밀어 넣어요. 두 막대의 긴 구멍이 받침 기둥 둘레에 서로 십자로 만나게 해요. 막대를 가운데에 두어요.",
        "레버를 앞에서 곧게 내려요. 가로 팔 끝의 핀은 입력 막대의 긴 구멍에, 세로 팔 끝의 핀은 출력 막대의 긴 구멍에 들어가고, 레버 가운데의 굵은 부분(허브)이 받침 기둥 위에 얹혀요.",
        f"{SK_PIVOT} mm 꼬치를 앞에서 레버 가운데 구멍에 꽂아 받침 기둥과 뒤판 {HOLE_PIVOT} 구멍 끝까지 밀어요. 레버가 이 꼬치 둘레로 돌아요.",
        f"꼬치 앞 끝에 {RING_T} mm 고리를 끼워 레버가 앞으로 빠지지 않게 잡아요. 꼬치 앞 끝은 고리 앞으로 5 mm 쯤 나와요.",
        f"{HANDLE_LEN} mm 꼬치를 입력 막대 위쪽 끝의 구멍에 구멍 바닥까지 꽂아 손잡이로 써요.",
        f"손잡이를 위아래로 밀어 봐요. 입력 막대가 {S_IN:g} mm 내려오면 출력 막대는 오른쪽으로 {S_OUT:.0f} mm 가고, 올리면 왼쪽으로 가요. 레버가 터널에 닿는 곳에서 멈춰요. "
        f"방향을 바꿀 때 처음 {LOST_IN:.1f} mm 쯤은 출력 막대가 가만히 있어요. 핀과 긴 구멍 사이에 잘 움직이게 남긴 틈 때문이에요. 자를 대고 입력과 출력이 얼마씩 가는지 재 봐요.",
    ],
    ask=[
        f"입력 막대를 10 mm 밀면 출력 막대는 몇 mm 갈까요? 만약 두 팔의 길이를 서로 바꿔 가로 팔을 {ARM_B:g} mm, 세로 팔을 {ARM_A:g} mm 로 하면 어떻게 될까요?",
        "입력 막대를 손으로 밀 때와 출력 막대를 손으로 밀 때, 어느 쪽이 더 힘들까요? 레버는 힘을 키울까요, 줄일까요?",
    ],
    simplify=[
        "책의 그림은 초인종 줄 장치예요. 손잡이 줄을 아래로 당기면 줄이 도르래(줄이 걸려 도는 바퀴)를 넘어 가로 팔 끝을 끌어올려요. 그러면 레버가 돌아 세로 팔 끝에 맨 옆으로 가는 줄을 당겨요. "
        "줄은 당기기만 하니까 손을 놓으면 옆으로 가는 줄 끝의 되돌림 스프링이 레버를 되돌려요. 여기서는 줄·도르래·스프링 대신 곧은 막대 두 개를 핀과 긴 구멍으로 레버에 이었어요.",
        f"막대로 바꾼 까닭: 스프링을 출력한 휘는 팔로 만들면 출력 막대가 {2 * S_OUT:.0f} mm 움직이게 하려면 부러지지 않는 팔이 120 mm 넘게 길어야 해요. 되돌리는 힘도 아주 약해서 "
        "줄·도르래의 마찰(문질러 버티는 힘)을 이기지 못하기 쉬워요. 막대는 끈 길이를 맞출 일 없이 바로 움직이고, 두 막대가 가는 거리를 자로 재어 팔 길이의 비와 견줄 수 있어요.",
        "원본과 다른 점: 줄은 당기기만 전하지만 막대는 밀기와 당기기를 둘 다 전해요. 그래서 되돌림 스프링이 없어도 손잡이를 올리면 레버가 되돌아가요. "
        "또 도르래는 레버와 따로인 부분이라 뺐어요. 그래서 여기서는 손이 막대를 아래로 밀면 가로 팔 끝도 아래로 가요.",
        f"팔 길이는 모델과 같은 비율(가로 {ARM_A:g} mm, 세로 {ARM_B:g} mm, 두 팔 사이 직각)이에요. 입력 막대가 가운데에서 위아래로 {S_IN:g} mm 가면 레버가 양쪽으로 {PHI_MAX:.1f} 도 돌아요(모델은 15도).",
        "막대를 곧게 이끄는 터널 4개를 틀에 한 몸으로 붙였고, 터널 안쪽 면이 레버 끝을 막아서 양 끝 멈춤이 돼요. 터널 지붕은 받침 없이 뽑게 뾰족해요.",
        f"레버 끝은 호를 그려 핀이 막대의 긴 구멍 속에서 옆으로 살짝 미끄러져요. 긴 구멍을 {SLOT_L:g} mm 길이로 뚫어 호가 그리는 옆 움직임이 막대를 끼우지 않게 했어요.",
        f"레버는 받침 꼬치 위에서 허브(굵은 부분) 길이 {HUB_L:g} mm 로 앉아 기울지 않아요. 꼬치 끝에 {RING_T} mm 고리 한 개로 레버를 잡아요.",
        "틀을 뒤판에 거는 꼬치 두 개는 틀의 막힌 구멍 속에서 끝나요(뒤로 나오지 않아요).",
    ],
    note="틀은 뒤판에 닿는 면을 바닥에 놓고, 레버는 앞면을 바닥에 놓고 핀이 위로 서게, 막대는 눕혀서 모두 받침 없이 뽑아요. 핀은 세워 뽑지만 굵고(지름 8 mm) 밑동이 둥글게 굵어져 있어요. 그래서 멈춤에 닿아 손으로 세게 밀어도 층 사이가 견뎌요. "
         "막대가 터널에서 뻑뻑하면 터널 안쪽을 칼등(날이 없는 쪽)으로 살짝 다듬어요. 칼은 어른과 함께 써요. 끼우는 순서는 틀, 입력 막대, 출력 막대, 레버, 꼬치, 고리, 손잡이 순서예요. 막대나 레버가 멈춤에 닿으면 억지로 더 밀지 말아요.",
)


# ═════════════════ 그림 ═════════════════
def _front(m):
    return K.D.man_plan(m)


def _side(m):
    return K.D.man_project(tf(m, [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]))


@lru_cache(None)
def _views():
    S = statics()
    mv = movers(0.0)
    items = dict(base=S["base"], lever=mv["lever"], rin=mv["rin"], rout=mv["rout"], pivot=S["pivot"], ring=S["ring"], handle=mv["handle"],
                 **{"lug" + h: S["lug" + h] for h in HOLE_LUG})
    return {k: _front(v) for k, v in items.items()}, {k: _side(v) for k, v in items.items()}


def draw_assembly():
    fr, sd = _views()
    f = K.Fig(1000, 700)
    f.text(20, 28, f"{NO:03d} {NAME} — 조립한 모습", "h", "start", px=True)
    f.text(20, 48, "주황 빗금 = 출력 부품, 갈색 = 꼬치. 왼쪽은 앞에서, 오른쪽은 왼쪽 옆에서 본 모습이에요.", "s", "start", px=True)
    sc = 3.2
    f.at(300, 640, sc)
    f.text(f.xy(25, 0)[0], 72, "앞에서 본 모습", "t", px=True)
    f.board(cols=("F", "U"), rows=(1, 15))
    f.printed(fr["base"], 0.95)
    f.printed(fr["rin"], 0.95, "hp2")
    f.printed(fr["rout"], 0.95, "hp2")
    f.printed(fr["lever"], 0.95)
    for h in HOLE_LUG:
        f.path(fr["lug" + h], *SKC, 0.8, 0.45)
    f.path(fr["pivot"], *SKC, 0.9)
    f.path(fr["handle"], *SKC, 0.9)
    f.path(fr["ring"], "#dbe3ec", "#64748b", 0.9)
    f.text(PX, PY - 10, HOLE_PIVOT, "hn")
    for h in HOLE_LUG:
        x, y = K.hole(h)
        f.text(x, y - 8.5, h, "hn")
    f.label(AX - 3, PY + 4, -50, 118, f"입력 막대(위아래로 {2 * S_IN:g} mm)", "start", "s")
    f.label(XI + 7, PY + S_HAND + 4, 20, 163, "손잡이 꼬치", "start", "s")
    f.label(PX - 20, PY + 4, 5, 125, f"레버: 가로 팔 {ARM_A:g}, 세로 팔 {ARM_B:g} mm", "start", "s")
    f.label(PX + 25, YO + 6, 75, 55, f"출력 막대(좌우로 {2 * S_OUT:.0f} mm)", "start", "s")
    f.label(-30, 14, -48, 40, "틀(터널 4개)", "start", "s")
    f.arc_arrow(PX, PY, 17, 205, 330)
    f.line(XI - 14, PY + S_HAND - 18, XI - 14, PY + S_HAND + 10, "arr", True, True)
    f.line(PX + 12, YO - 12, PX + 38, YO - 12, "arr", True, True)
    # ── 옆 ──
    f.at(790, 640, sc)
    f.text(f.xy(10, 0)[0], 72, "왼쪽에서 본 모습 (왼쪽이 뒤판)", "t", px=True)
    f.path(box(-K.BOARD_T, 12, 0, 160), "#e8d3b0", "#9a7b4f", 1.2)
    f.printed(sd["base"], 0.9)
    f.printed(sd["rin"], 0.9, "hp2")
    f.printed(sd["rout"], 0.9, "hp2")
    f.printed(sd["lever"], 0.95)
    f.path(sd["pivot"], *SKC, 0.9)
    f.path(sd["ring"], "#dbe3ec", "#64748b", 0.9)
    f.path(sd["handle"], *SKC, 0.9)
    f.text(-3, 8, "뒤판", "s")
    f.dimension(0, 14, LV_Z1 + RING_T, 14, f"{LV_Z1 + RING_T:g}", off=(0, 12))
    lines = [f"꼬치: {SK_PIVOT} mm 1개는 받침(O7), {SK_LUG} mm 2개는 틀 고정({HOLE_LUG[0]}·{HOLE_LUG[1]}), {HANDLE_LEN} mm 1개는 손잡이. 고리 {RING_T} mm 1개. 더 살 것은 없어요.",
             f"입력 막대를 10 mm 밀면 출력 막대는 {10 * RATIO:.1f} mm 가요(팔 길이의 비 {ARM_B:g} 나누기 {ARM_A:g}). 입력과 출력은 서로 반대쪽으로 가요.",
             f"방향을 바꿀 때 처음 {LOST_IN:.1f} mm 쯤은 출력 막대가 가만히 있어요(핀과 긴 구멍 사이의 틈)."]
    for i, ln in enumerate(lines):
        f.text(20, 650 + 18 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립")


def draw_parts():
    f = K.Fig(1000, 900)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)
    # ── 레버(뽑는 모습 = 앞면이 바닥, 위에서 본 모습) ──
    title(240, 64, "레버 (1개) — 핀이 앞으로 선 모습")
    lv = K.D.man_plan(lever_local())
    f.at(240 + 3.0 * 24, 200, 3.0)
    f.printed(lv, 0.95)
    f.path(Point(0, 0).buffer(K.TURN_D / 2, 32), "#ffffff", "#334155", 0.9)
    f.dimension(-ARM_A, 12, 0, 12, f"가로 팔 {ARM_A:g}", off=(0, -18)) if False else None
    f.dimension(-ARM_A, -10.5, 0, -10.5, f"가로 팔 {ARM_A:g}", off=(0, 14))
    f.dimension(12.0, -ARM_B, 12.0, 0, f"세로 팔 {ARM_B:g}", off=(26, 4))
    f.text(-ARM_A, 12, f"핀 지름 {PIN_D:g}", "s")
    f.text(0, 11.5, f"허브 지름 {2 * HUB_R:g}", "s")
    f.text(-20, -53, f"두 팔 사이 90도, 판 두께 {LV_T:g}, 허브 길이 {HUB_L:g}", "s", "middle")
    # ── 레버 옆 ──
    title(560, 64, "레버 옆에서 (1개)")
    f.at(560 - 2.2 * 7.5, 90 + 2.2 * 44.5, 2.2)
    side = K.D.man_project(tf(lever_print(), [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]))
    f.printed(side, 0.95)
    f.text(7.5, -14, f"높이 {lever_print().bounding_box()[5]:g}(핀 {PIN_LEN:g}, 판 {LV_T:g})", "s")
    # ── 입력 막대 ──
    title(850, 64, "입력 막대 (1개) 눕혀 뽑은 모습")
    ri = K.D.man_plan(rod_print("in"))
    L_IN = rod_print("in").bounding_box()[3]
    f.at(850 - 1.3 * L_IN / 2, 150, 1.3)
    f.printed(ri, 0.95)
    f.text(L_IN / 2, -9, f"길이 {L_IN:g}, 폭 {WR:g}, 두께 {ROD_T:g}", "s")
    # ── 출력 막대 ──
    title(850, 215, "출력 막대 (1개)")
    ro = K.D.man_plan(rod_print("out"))
    L_OUT = rod_print("out").bounding_box()[3]
    f.at(850 - 1.3 * L_OUT / 2, 300, 1.3)
    f.printed(ro, 0.95)
    f.text(L_OUT / 2, -9, f"길이 {L_OUT:g}, 폭 {WR:g}, 두께 {ROD_T:g}, 가운데 긴 구멍 {SLOT_W:g} × {SLOT_L:g}".replace(" × ", " 곱하기 "), "s")
    # ── 틀 ──
    title(300, 420, "틀 (1개) 앞에서 본 모습(뒤판에 닿는 면이 바닥)")
    fb = K.D.man_plan(base_print())
    bbx = base_print().bounding_box()
    f.at(300 - 2.6 * (bbx[0] + bbx[3]) / 2, 450 + 2.6 * bbx[4], 2.6)
    f.printed(fb, 0.95)
    for h in HOLE_LUG:
        x, y = K.hole(h)
        f.path(K.fit_hole(x, y), "none", "#9a3412", 1.0, dash="2 2")
        f.text(x, y - 7, f"{h}(막힘)", "s")
    x, y = K.hole(HOLE_PIVOT)
    f.path(Point(x, y).buffer(K.FIT_D / 2, 24), "none", "#9a3412", 1.0, dash="2 2")
    f.text(x, y - 7, HOLE_PIVOT, "s")
    f.dimension(bbx[0], bbx[1] - 5, bbx[3], bbx[1] - 5, f"{bbx[3] - bbx[0]:g}", off=(0, 15))
    f.dimension(bbx[3] + 4, bbx[1], bbx[3] + 4, bbx[4], f"{bbx[4] - bbx[1]:g}", off=(22, 4))
    # ── 틀 옆 ──
    title(740, 420, "틀 왼쪽 옆")
    f.at(660, 770, 2.6)
    f.printed(K.D.man_project(tf(base_print(), [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]])), 0.95)
    f.text(10, bbx[1] - 6, f"전체 높이 {bbx[5]:g}", "s")
    rows_ = [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {SK_PIVOT} mm 1개(레버 받침), {SK_LUG} mm 2개(틀 고정 {HOLE_LUG[0]}·{HOLE_LUG[1]}), {HANDLE_LEN} mm 1개(손잡이). 고리 {RING_T} mm 1개.",
             "더 살 것: 없음.",
             "뽑을 부품: 틀 1개, 레버 1개, 입력 막대 1개, 출력 막대 1개. 모두 서포트 없이 뽑아요(레버는 핀이 위로 서게)."]
    for i, ln in enumerate(rows_):
        f.text(30, 842 + 20 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품")


def draw_steps():
    fr, _ = _views()
    base = box(-110, 5.5, 100, K.BASE_TOP)
    ring_pl = fr["ring"]
    handle = fr["handle"]
    frm, lev, rin, rout, piv = fr["base"], fr["lever"], fr["rin"], fr["rout"], fr["pivot"]
    lugs = list(HOLE_LUG)
    stack_f = [("뒤판", K.BOARD_T, "board"), (f"틀(꼬치는 속 {SK_LUG - K.BOARD_T:g} mm 까지)", LUG_HOLE_Z1, "new")]
    stack_p = [("뒤판", K.BOARD_T, "board"), ("틀 바닥판과 기둥", BOSS_Z1, "old"), (f"레버 허브 {HUB_L:g}", HUB_L, "old"), (f"고리 {RING_T:g}", RING_T, "new")]
    steps = [
        dict(cap=f"틀을 뒤판에 대고 {SK_LUG} mm 꼬치 두 개를 뒤에서 {HOLE_LUG[0]}·{HOLE_LUG[1]} 로 틀 속 끝까지 밀어 넣어요.",
             new=[frm], old=[base], sk=lugs, stack=stack_f, stack_title=f"틀 꼬치 옆모습({SK_LUG} mm)"),
        dict(cap="입력 막대를 위에서 꼬리부터 터널 둘에 꿰어 아래로 밀어 넣어요.", new=[rin], old=[base, frm], sk_old=lugs,
             arrows=[(XI, PY + 70, XI, PY + 50)]),
        dict(cap="출력 막대를 오른쪽에서 꼬리부터 터널 둘에 꿰어 왼쪽으로 밀어 넣어요.", new=[rout], old=[base, frm, rin], sk_old=lugs,
             arrows=[(PX + 62, YO, PX + 42, YO)]),
        dict(cap="레버를 앞에서 곧게 내려요. 핀 두 개가 막대의 긴 구멍에 들어가요.", new=[lev], old=[base, frm, rin, rout], sk_old=lugs),
        dict(cap=f"{SK_PIVOT} mm 꼬치를 앞에서 레버 가운데 구멍에 꽂아 {HOLE_PIVOT} 구멍 끝까지 밀어요.", new=[piv], old=[base, frm, rin, rout, lev], sk_old=lugs,
             sk=[HOLE_PIVOT], stack=stack_p[:3], stack_title=f"받침 꼬치 옆모습({SK_PIVOT} mm)"),
        dict(cap=f"꼬치 끝에 {RING_T} mm 고리를 끼워요(꼬치가 고리 앞으로 5 mm 쯤 나와요).", new=[ring_pl], old=[base, frm, rin, rout, lev, piv], sk_old=lugs,
             stack=stack_p, stack_title="받침 꼬치 + 고리 옆모습"),
        dict(cap=f"{HANDLE_LEN} mm 꼬치를 입력 막대 위쪽 끝 구멍에 바닥까지 꽂아요.", new=[handle], old=[base, frm, rin, rout, lev, piv, ring_pl], sk_old=lugs),
        dict(cap=f"손잡이를 위아래로 밀어 봐요. 입력 막대가 가는 거리의 {RATIO:.2f} 배만큼 출력 막대가 반대쪽으로 가요.", old=[base, frm, rin, rout, lev, piv, ring_pl, handle], sk_old=lugs,
             arrows=[(XI - 14, PY + S_HAND - 10, XI - 14, PY + S_HAND - 24), (PX + 14, YO + 14, PX + 26, YO + 14)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("F", "U"), rows=(1, 15), turn=0, per_row=3, pw=296,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    g = GUIDE["steps"]
    mv = movers(0.0)
    S = statics()
    return dict(
        turn=0,
        view=dict(az=-28, el=22, zoom=1.2),
        steps=[
            dict(text=g[0], add=[]),
            dict(text=g[1], add=[dict(kind="print", file="126-frame.stl", solid=S["base"])]
                 + [dict(kind="skewer", len=SK_LUG, at=h, solid=S["lug" + h]) for h in HOLE_LUG]),
            dict(text=g[2], add=[dict(kind="print", file="126-rod-in.stl", solid=mv["rin"])]),
            dict(text=g[3], add=[dict(kind="print", file="126-rod-out.stl", solid=mv["rout"])]),
            dict(text=g[4], add=[dict(kind="print", file="126-lever.stl", solid=mv["lever"])]),
            dict(text=g[5], add=[dict(kind="skewer", len=SK_PIVOT, at=HOLE_PIVOT, solid=S["pivot"])]),
            dict(text=g[6], add=[dict(kind="ring", t=RING_T, at=HOLE_PIVOT, solid=S["ring"])]),
            dict(text=g[7], add=[dict(kind="skewer", len=HANDLE_LEN, solid=mv["handle"])]),
            dict(text=g[8], add=[]),
        ])
