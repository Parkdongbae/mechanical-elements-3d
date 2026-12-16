# 095 경사 원판 캠 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m095.ts(kit/k095.ts), 설계표 docs/mm507-sheets/095.md 를 따라 만듦.
# 세로 축 꼭대기의 기울어진 원판(14°)이 돌면, 그 윗면에 얹힌 세로 막대가 한 바퀴에 한 번 오르내린다(경사판 캠).
#   · 받침   = 뒤판에 꼬치 둘(I2·K2)로 붙는 선반. 선반 앞 끝에 세로 꼬치(축, 돌지 않음)를 꼭 끼워 세운다(판화의 「벽에 붙은 축 받침」).
#   · 경사 원판 = 기운 원판 + 허브(세로 축 꼬치 둘레를 돎) + 원판 테 밑 손잡이 돋을(한 몸). 허브 아랫면이 선반 윗면에 얹혀 돈다.
#              원판 윗면(캠 면)을 출력판에 대고 뽑아 매끈하다. 손잡이 꼬치는 원판 테(높은 쪽) 밑에 아래로 늘어진다.
#   · 막대 안내 = 뒤판에 꼬치 둘(K10·M10)로 붙는 받침, 세로 구멍 40 mm 가 막대를 세로로만 움직이게 잡는다.
#   · 막대   = 둥근 끝(반구) + 둥근 막대 + 머리(100원 동전 2개를 세워 넣는 틈, 안내 위에 걸려 빠지지 않음).
#     막대는 제 무게로 원판 윗면에 얹혀 있다(원문 "resting upon its surface"). 행정 = 2 × 20 × tan 14° = 9.97 mm.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +. 이 파일의 입체는 모두 조립 좌표: 뒤판 앞면 z = 0(뒤판은 z −6~0).
# 경사 원판 로컬 좌표(u, y, w): 축이 원점(가로), y 는 조립 높이 그대로, 높은 쪽 = +u. 조립 = 축 둘레로 θ 돌린 뒤 (XS, 0, ZA) 로 옮김.
# θ 가 늘면 위에서 보아 반시계(모델 rotation.y 와 같음). θ = 0 이 판화 자세(높은 쪽이 막대 쪽, 막대 맨 위).
import io
import itertools
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 95
NAME = "경사 원판 캠"
MODEL = "m095"

DEG = math.pi / 180

# ═════════════════ 모델 치수(× 50) ═════════════════
ALPHA = 14.0                     # 원판 기울기(도) — 모델 SWASH.alpha
TA = math.tan(ALPHA * DEG)
CA, SA = math.cos(ALPHA * DEG), math.sin(ALPHA * DEG)
RC = 20.0                        # 막대가 얹히는 반지름(모델 rc 0.4)
MODEL_STROKE = 0.1995 * 50       # 설계표의 행정 9.975
XS = K.hole("J1")[0]             # 세로 축 x = −10(모델 −7.5 를 2.5 옮김)
XR = XS + RC                     # 막대 x = 10(구멍 줄 L)
ZA = 36.0                        # 축·막대의 앞뒤 자리(모델 29 → 손잡이 손가락 자리 때문에 7 앞으로)
MODEL_YP = 2.0 * 50             # 모델의 원판 윗면 가운데 높이 100
YP = 80.0                        # 원판 윗면 가운데 높이(모델보다 20 내려 막대 머리까지 뒤판 안에 들게)
RD = 27.0                        # 원판 반지름(모델 25 → 손잡이 돋을이 원판 테 안에 들어가게 2 키움)
TD = 4.0                         # 원판 두께(모델 2.5)

# ═════════════════ 받침(선반) ═════════════════
SH_HOLES = ("I2", "K2")          # 받침 고정 꼬치
SH_Y0, SH_Y1 = 24.0, 38.0        # 선반 아랫면·윗면
SH_X0, SH_X1 = -26.0, 6.0        # 넓은 뒤쪽(고정 꼬치가 들어가는 곳)
SK_SH = 25
SH_FIX = SK_SH - K.BOARD_T       # 고정 꼬치 앞 끝 z = 19
SH_WZ = SH_FIX + 0.5 + 2.5       # 넓은 뒤쪽 앞면 z = 22(막힌 구멍 끝 살 2.5)
NOSE_HW = 7.0                    # 앞 끝(코) 반폭
NOSE_Z1 = ZA + 7.0               # 코 앞면 z = 43
SK_AX = 50                       # 세로 축 꼬치(선반 아랫면 ~ 허브 속)
AX_TOP = SH_Y0 + SK_AX           # 축 꼬치 윗끝 94

# ═════════════════ 경사 원판(허브·손잡이 돋을) ═════════════════
HUB_R = 6.0
HUB_Y0 = SH_Y1                   # 허브 아랫면이 선반 윗면에 얹힘
BORE_TOP = round(YP - TD / CA - (K.TURN_D / 2) * TA - 0.1, 2)   # 허브 구멍 막힌 끝(원판 밑면 아래)
R_K = 21.0                       # 손잡이 꼬치 구멍이 축에서(18 이상, 허브와 손가락 자리 12 이상)
BOSS_R = K.FIT_D / 2 + 2.2
KNOB_LEN = 30
GRIP_K = 10.0                    # 손잡이 꼬치가 물리는 길이(10 mm 이상 꼭 끼움이라 풀 없이 버텨요)
FINGER_R, FINGER_L = 8.0, 15.0   # 손가락(지름 16 mm 원기둥)이 손잡이 꼬치 끝 15 mm 를 감싸 쥘 때


def _hk_top():
    """손잡이 구멍 막힌 끝 높이: 구멍 가장 낮은 쪽 가장자리 위로 원판 살이 수직으로 2 mm 남게"""
    u = R_K - K.FIT_D / 2
    return math.floor((YP + u * TA - 2.0 / CA) * 100) / 100


HK_TOP = _hk_top()
BOSS_Y0 = HK_TOP - GRIP_K        # 손잡이 돋을 아랫면
KNOB_LOW = HK_TOP - KNOB_LEN     # 손잡이 꼬치 아래 끝

# ═════════════════ 막대 안내 ═════════════════
GD_HOLES = ("K10", "M10")
GY0, GY1 = 89.0, 129.0           # 안내 아랫면·윗면(세로 구멍 길이 40)
SK_GD = 20
G_FIX = SK_GD - K.BOARD_T        # 고정 꼬치 앞 끝 z = 14
G_PL_Z = G_FIX + 0.5 + 2.5       # 판 앞면 z = 17
G_PL_X0, G_PL_X1 = XR - 16.0, XR + 16.0
ROD_D = 8.0
ROD_CLR = 0.3                    # 막대와 안내 구멍 틈(한쪽)
BORE_G = ROD_D + 2 * ROD_CLR
STEM_HW = 7.0
STEM_Z1 = ZA + BORE_G / 2 + 2.7  # 기둥 앞면 43
CH_X0, CH_X1 = XR - 4.6, XR + 4.6                 # 안내 속을 비운 세로 창(고정 구멍 사이, 기둥 속)
CH_Z0, CH_Z1 = 2.4, ZA - BORE_G / 2 - 2.4

# ═════════════════ 막대 ═════════════════
RT = ROD_D / 2                   # 둥근 끝 반지름(막대 반지름과 같은 반구)
ROD_L = 53.0                     # 둥근 끝 가운데 ~ 머리 아랫면
HEAD_HW, HEAD_T = 15.0, 8.5      # 머리 반폭(가로), 두께(앞뒤)
COIN_D, COIN_T, COIN_G = 24.0, 1.75, 5.42   # 100원 동전
N_COIN = 2
SLIT_W = N_COIN * COIN_T + 0.6   # 동전 틈 폭 4.1
SLIT_L = COIN_D + 1.0
SLIT_D = 19.0                    # 틈 깊이(동전 5 mm 가 위로 나와 집기 쉬움)
V_ANG = 55.0                     # 틈 바닥 V 기울기(뒤집어 뽑을 때 서포트 없이)
V_DEP = SLIT_W / 2 * math.tan(V_ANG * DEG)
HEAD_FLOOR = 3.0
HEAD_H = HEAD_FLOOR + V_DEP + SLIT_D
Y_VAPEX = ROD_L + HEAD_FLOOR     # 막대 로컬: V 꼭짓점 높이
Y_VTOP = Y_VAPEX + V_DEP

# ═════════════════ 힘 ═════════════════
RHO_PLA, FILL = 1.24e-3, 0.55    # g/mm³, 채움 20 %·벽 3겹일 때 실제 무게 / 꽉 찬 무게(어림)
G_ACC = 9.81e-3                  # N/g
G_MM = 9810.0                    # mm/s²
MU_LIST = (0.3, 0.5)
PLAY = 0.3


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


def cyl_y(x, z, y0, y1, r, seg=64):
    return tf(mf.Manifold.cylinder(y1 - y0, r, r, seg), [[1, 0, 0, x], [0, 0, 1, y0], [0, -1, 0, z]])


def prism_y(shape_xz, y0, y1):
    """(x, z) 평면 모양을 세로(y)로 밀어 낸 기둥"""
    s = affinity.scale(shape_xz, 1, -1, origin=(0, 0))
    return tf(K.prism(s, y0, y1), [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]])


def teardrop_flat(cx, cy, r):
    """+y 쪽(뽑을 때 위)이 45° 로 좁아지다 원 꼭대기 높이에서 평평하게 끝나는 구멍(074 와 같음)"""
    k = r * math.sqrt(0.5)
    tri = Polygon([(cx - k, cy + k), (cx, cy + r * math.sqrt(2)), (cx + k, cy + k)])
    return unary_union([Point(cx, cy).buffer(r, 48), tri.intersection(box(cx - r, cy, cx + r, cy + r))])


def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지"""
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


# ═════════════════ 경사 원판(로컬) ═════════════════
PLANE_ROWS = [[CA, 0, -SA, 0], [SA, 0, CA, YP], [0, -1, 0, 0]]   # 원판 틀(a, b, 두께) → 로컬(u, y, w): 윗면이 높은 쪽 +u 로 14° 기움


def plane_y(u):
    """로컬에서 원판 윗면(캠 면) 높이"""
    return YP + u * TA


@lru_cache(None)
def below_plane():
    return tf(K.prism(box(-90, -90, 90, 90), -200.0, 0.0), PLANE_ROWS)


@lru_cache(None)
def disk_local():
    plate = tf(K.prism(circ(RD, 160), -TD, 0.0), PLANE_ROWS)
    hub = cyl_y(0.0, 0.0, HUB_Y0, YP + 10.0, HUB_R, 96) ^ below_plane()
    boss = cyl_y(R_K, 0.0, BOSS_Y0, YP + 12.0, BOSS_R, 64) ^ below_plane()
    m = plate + hub + boss
    m = m - cyl_y(0.0, 0.0, HUB_Y0 - 1.0, BORE_TOP, K.TURN_D / 2, 48)
    m = m - cyl_y(R_K, 0.0, BOSS_Y0 - 1.0, HK_TOP, K.FIT_D / 2, 48)
    return m


PRINT_ROWS = [[CA, SA, 0, -SA * YP], [0, 0, 1, 0], [SA, -CA, 0, CA * YP]]   # 캠 면을 출력판(z = 0)에 대고 뒤집음


def disk_print():
    return tf(disk_local(), PRINT_ROWS)


def place(m, th, dx=0.0, dz=0.0):
    """로컬 → 조립(축 둘레로 θ, 위에서 보아 반시계)"""
    return m.rotate((0.0, th, 0.0)).translate((XS + dx, 0.0, ZA + dz))


def disk_asm(th, dx=0.0, dz=0.0):
    return place(disk_local(), th, dx, dz)


def knob_local():
    return cyl_y(R_K, 0.0, KNOB_LOW, HK_TOP, K.SKEWER_D / 2, 32)


def knob_asm(th, dx=0.0, dz=0.0):
    return place(knob_local(), th, dx, dz)


def knob_xz(th):
    a = th * DEG
    return XS + R_K * math.cos(a), ZA - R_K * math.sin(a)


# ═════════════════ 받침(선반) ═════════════════
@lru_cache(None)
def shelf_asm():
    m = bx(SH_X0, SH_X1, SH_Y0, SH_Y1, 0.0, SH_WZ)
    m = m + bx(XS - NOSE_HW, XS + NOSE_HW, SH_Y0, SH_Y1, SH_WZ - 0.5, NOSE_Z1)
    for nm in SH_HOLES:
        hx, hy = K.hole(nm)
        m = m - cyl_z(hx, hy, -1.0, SH_FIX + 0.5, K.FIT_D / 2)
    m = m - prism_y(teardrop_flat(XS, ZA, K.FIT_D / 2), SH_Y0 - 1.0, SH_Y1 + 1.0)   # 세로 축 구멍(꼭 끼움, 뽑을 때 위가 좁아지는 모양)
    return m


def shelf_print():
    """뽑는 자세: 뒤판에 닿는 면(z = 0)이 바닥, 선반이 위로 서요"""
    return shelf_asm().translate((-XS, -SH_Y0, 0.0))


# ═════════════════ 막대 안내 ═════════════════
@lru_cache(None)
def guide_asm():
    sec = unary_union([box(G_PL_X0, 0.0, G_PL_X1, G_PL_Z), box(XR - STEM_HW, G_PL_Z - 0.5, XR + STEM_HW, STEM_Z1)])
    sec = sec.difference(circ(BORE_G / 2, 96, XR, ZA)).difference(box(CH_X0, CH_Z0, CH_X1, CH_Z1))
    m = prism_y(sec, GY0, GY1)
    for nm in GD_HOLES:
        hx, hy = K.hole(nm)
        m = m - K.prism(teardrop_flat(hx, hy, K.FIT_D / 2), -1.0, G_FIX + 0.5)   # 막힌 고정 구멍(뽑을 때 가로, 위가 좁아지는 모양)
    return m


def guide_print():
    """뽑는 자세: 아랫면이 바닥, 세로 구멍이 곧게 서요"""
    return tf(guide_asm(), [[1, 0, 0, -XR], [0, 0, -1, ZA], [0, 1, 0, -GY0]])


# ═════════════════ 막대(로컬: 둥근 끝 가운데 원점) ═════════════════
@lru_cache(None)
def rod_local():
    m = mf.Manifold.sphere(RT, 96) + cyl_y(0.0, 0.0, 0.0, ROD_L + 0.5, RT, 96)
    m = m + bx(-HEAD_HW, HEAD_HW, ROD_L, ROD_L + HEAD_H, -HEAD_T / 2, HEAD_T / 2)
    m = m - bx(-SLIT_L / 2, SLIT_L / 2, Y_VTOP, ROD_L + HEAD_H + 1.0, -SLIT_W / 2, SLIT_W / 2)
    tri = Polygon([(-SLIT_W / 2, Y_VTOP + 0.02), (SLIT_W / 2, Y_VTOP + 0.02), (0.0, Y_VAPEX)])
    m = m - tf(K.prism(tri, -SLIT_L / 2, SLIT_L / 2), [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]])
    return m


ROD_TOP = ROD_L + HEAD_H


def rod_print():
    """뽑는 자세: 머리 윗면(동전 틈 입구)이 바닥, 막대가 위로 서고 둥근 끝이 맨 위"""
    return tf(rod_local(), [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, ROD_TOP]])


def coins_local():
    yc = Y_VAPEX + (SLIT_W / 2 - 0.05) * math.tan(V_ANG * DEG) + COIN_D / 2 + 0.05
    z0 = -SLIT_W / 2 + 0.05
    a = cyl_z(0.0, yc, z0, z0 + COIN_T, COIN_D / 2, 96)
    b = cyl_z(0.0, yc, SLIT_W / 2 - 0.05 - COIN_T, SLIT_W / 2 - 0.05, COIN_D / 2, 96)
    return a + b, yc


def rod_asm(c, dx=0.0, dz=0.0):
    return rod_local().translate((XR + dx, c, ZA + dz))


def coins_asm(c, dx=0.0, dz=0.0):
    return coins_local()[0].translate((XR + dx, c, ZA + dz))


# ═════════════════ 무대·꼬치 ═════════════════
def skewer_z(nm, length, z0=-K.BOARD_T):
    hx, hy = K.hole(nm)
    return cyl_z(hx, hy, z0, z0 + length, K.SKEWER_D / 2, 32)


def axis_skewer():
    return cyl_y(XS, ZA, SH_Y0, AX_TOP, K.SKEWER_D / 2, 32)


@lru_cache(None)
def statics():
    board = bx(-115, 115, 3, 173, -K.BOARD_T, 0)
    for nm in SH_HOLES + GD_HOLES:
        hx, hy = K.hole(nm)
        board = board - cyl_z(hx, hy, -7, 1, K.FIT_D / 2)
    d = dict(board=board, base=bx(-120, 120, 0, K.BASE_TOP, -33, 63), shelf=shelf_asm(), guide=guide_asm(), skAx=axis_skewer())
    for nm in SH_HOLES:
        d["sk" + nm] = skewer_z(nm, SK_SH)
    for nm in GD_HOLES:
        d["sk" + nm] = skewer_z(nm, SK_GD)
    return d


# ═════════════════ 움직임: 실제 원판 입체의 캠 면으로 막대 높이 ═════════════════
@lru_cache(None)
def cam_plane(th, dx=0.0, dz=0.0):
    """돌린 원판 입체(메쉬)에서 위를 보는 면(캠 면)을 골라 평면(점, 위쪽 수직 방향)을 구해요"""
    tm = K.to_mesh(disk_asm(th, dx, dz))
    nrm = tm.face_normals
    sel = nrm[:, 1] > 0.9
    ar = tm.area_faces[sel]
    n = (nrm[sel] * ar[:, None]).sum(0)
    n = n / np.linalg.norm(n)
    p0 = (tm.triangles_center[sel] * ar[:, None]).sum(0) / ar.sum()
    return p0, n, float(ar.sum())


def contact(th, dx=0.0, dz=0.0, rdx=0.0, rdz=0.0):
    """막대 둥근 끝이 캠 면에 얹힐 때: 둥근 끝 가운데 높이 c, 캠 면 수직 방향 n, 닿는 점 p"""
    p0, n, _ = cam_plane(round(th % 360.0, 6), dx, dz)
    x, z = XR + rdx, ZA + rdz
    c = p0[1] + (RT - n[0] * (x - p0[0]) - n[2] * (z - p0[2])) / n[1]
    ctr = np.array([x, c, z])
    return c, n, ctr - RT * n


def lift_table(step=2.0, **kw):
    return [(k * step, contact(k * step, **kw)[0]) for k in range(int(round(360 / step)))]


def contact_bool(th, c, eps):
    """입체 확인: 막대를 c − eps 에 두면 원판과 겹치고, c + eps 에 두면 안 겹치는지"""
    d = disk_asm(th)
    return vol(rod_asm(c - eps) ^ d), vol(rod_asm(c + eps) ^ d)


# ═════════════════ 힘: 막대를 옆으로 미는 힘과 안내의 끼임 ═════════════════
@lru_cache(None)
def masses():
    import trimesh
    out = {}
    for k, m in (("rod", rod_local()), ("disk", disk_local())):
        tm = K.to_mesh(m)
        tm = trimesh.Trimesh(vertices=tm.vertices, faces=tm.faces, process=True)
        out[k] = dict(g=float(tm.volume) * RHO_PLA * FILL, g_solid=float(tm.volume) * RHO_PLA, com=[float(v) for v in tm.center_mass])
    out["coins"] = N_COIN * COIN_G
    return out


def rod_force(th, mu_c, mu_g, wdir=1.0, dx=0.0, dz=0.0, rdx=0.0, rdz=0.0):
    """원판이 θ 에서 wdir 방향(+1 = 위에서 보아 반시계)으로 돌 때 막대의 힘 균형(무게 1).
    캠 면이 막대를 미는 힘 = N(n − mu_c·t)(t = 막대가 캠 면에 대해 미끄러지는 방향), 안내 구멍 아래·위 끝이 옆으로 R1·R2 로 받치고
    그 마찰 mu_g·|R| 가 막대가 움직이는 반대쪽으로 걸려요. 돌려주는 것: N/무게(올라갈 때 끼면 inf), 옆 힘/N, 움직이는 방향, 끼임 여유"""
    h = 0.25
    c, n, p = contact(th, dx, dz, rdx, rdz)
    dc = (contact(th + h, dx, dz, rdx, rdz)[0] - contact(th - h, dx, dz, rdx, rdz)[0]) / (2 * h * DEG)   # mm / 라디안
    om = wdir
    v_rod = np.array([0.0, dc * om, 0.0])
    ax = np.array([XS + dx, 0.0, ZA + dz])
    r = p - ax
    v_plate = om * np.array([r[2], 0.0, -r[0]])
    vr = v_rod - v_plate
    vt = vr - vr.dot(n) * n
    t = vt / np.linalg.norm(vt)
    f = n - mu_c * t
    s = 1.0 if v_rod[1] > 1e-9 else (-1.0 if v_rod[1] < -1e-9 else 0.0)
    x0, z0 = XR + rdx, ZA + rdz
    ex, ez = p[0] - x0, p[2] - z0
    h1, h2 = GY0 - p[1], GY1 - p[1]
    rr = ROD_D / 2
    mcx, mcz = -ez * f[1], ex * f[1]
    # x 쪽: a1 + a2 = −fx,  −(h1 − s·mu·r)a1 − (h2 − s·mu·r)a2 + mcz = 0
    A = np.array([[1.0, 1.0], [-(h1 - s * mu_g * rr), -(h2 - s * mu_g * rr)]])
    a1, a2 = np.linalg.solve(A, [-f[0], -mcz])
    B = np.array([[1.0, 1.0], [(h1 - s * mu_g * rr), (h2 - s * mu_g * rr)]])
    b1, b2 = np.linalg.solve(B, [-f[2], -mcx])
    fr = mu_g * (math.hypot(a1, b1) + math.hypot(a2, b2))
    den = f[1] - s * fr
    lat = math.hypot(f[0], f[2])
    nw = (1.0 / den) if den > 0 else math.inf
    margin = (f[1] / fr) if s > 0 and fr > 0 else math.inf
    # 원판을 돌리는 데 드는 돌림힘(무게 1 당, mm): 막대가 원판을 미는 힘 −N·f 의 축 둘레 돌림힘
    F_on = -f
    tq = -(r[2] * F_on[0] - r[0] * F_on[2]) * om
    return dict(c=c, n=n, p=p, nw=nw, lat=lat, s=s, margin=margin, tq_per_n=tq, fy=f[1], fr=fr, a=h1)


def force_scan(mu_c, mu_g, wdir=1.0, step=3.0, **kw):
    out = []
    for k in range(int(round(360 / step))):
        th = k * step + 1.5
        out.append((th, rod_force(th, mu_c, mu_g, wdir, **kw)))
    return out


def lock_mu(wdir=1.0, step=3.0, **kw):
    """캠 면 마찰과 안내 마찰이 같은 값 mu 일 때, 올라가는 막대를 어떤 힘으로도 못 올리게 되는(잠기는) 가장 작은 mu(이분법)"""
    def locked(mu):
        return any(d["s"] > 0 and not math.isfinite(d["nw"]) for _, d in force_scan(mu, mu, wdir, step, **kw))
    lo, hi = 0.3, 2.0
    if locked(lo):
        return lo
    if not locked(hi):
        return math.inf
    for _ in range(14):
        mid = (lo + hi) / 2
        if locked(mid):
            hi = mid
        else:
            lo = mid
    return hi


def tilt_hub(m, phi, eps):
    """원판(또는 손잡이)을 허브 아랫면의 가장자리(기울어 쪽)를 받침점으로 phi 방향(가로 x 에서 앞 z 쪽으로 잰 각, 도)으로 eps(라디안) 기울여요: 꼭대기가 그쪽으로 움직여요"""
    d = np.array([math.cos(phi * DEG), 0.0, math.sin(phi * DEG)])
    k = np.cross([0.0, 1.0, 0.0], d)
    c, s_ = math.cos(eps), math.sin(eps)
    kx = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
    R = np.eye(3) * c + (1 - c) * np.outer(k, k) + s_ * kx
    pv = np.array([XS, HUB_Y0, ZA]) + HUB_R * d
    t = pv - R @ pv
    return m.transform([[*R[0], t[0]], [*R[1], t[1]], [*R[2], t[2]]])


def tilt_contact(m_disk, p_ref=None):
    """기운 원판 입체(메쉬)의 캠 면 위에 둥근 끝이 얹힐 때 둥근 끝 가운데 높이"""
    tm = K.to_mesh(m_disk)
    sel = tm.face_normals[:, 1] > 0.9
    ar = tm.area_faces[sel]
    n = (tm.face_normals[sel] * ar[:, None]).sum(0)
    n = n / np.linalg.norm(n)
    p0 = (tm.triangles_center[sel] * ar[:, None]).sum(0) / ar.sum()
    return float(p0[1] + (RT - n[0] * (XR - p0[0]) - n[2] * (ZA - p0[2])) / n[1])


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="095-disk.stl", label="경사 원판(기울어진 원판 + 허브(가운데 통) + 손잡이 돋을(꼬치를 끼우는 볼록한 곳), 한 몸)", count=1, make=disk_print,
         pose="캠 면(막대가 얹히는 매끈한 윗면)을 출력판에 대고 뽑아요. 허브와 손잡이 돋을이 조금 기울어 위로 서요. 서포트 없이 뽑혀요"),
    dict(file="095-shelf.stl", label="축 받침(뒤판에 붙는 선반)", count=1, make=shelf_print,
         pose="뒤판에 닿는 넓은 면을 바닥에 놓고 선반이 위로 서게 뽑아요. 세로 축 구멍은 위가 좁아지는 모양이라 서포트 없이 뽑혀요"),
    dict(file="095-guide.stl", label="막대 안내(세로 구멍 40 mm)", count=1, make=guide_print,
         pose="아랫면을 바닥에 놓고 세로 구멍이 곧게 서게 뽑아요(구멍이 둥글고 매끈해요). 고정 구멍은 위가 좁아지는 모양이라 서포트 없이 뽑혀요"),
    dict(file="095-rod.stl", label="막대(둥근 끝 + 머리의 동전 틈, 한 몸)", count=1, make=rod_print,
         pose="머리 윗면(동전 틈 입구)을 바닥에 놓고 막대가 위로, 둥근 끝이 맨 위에 오게 세워 뽑아요. 동전 틈의 안쪽 끝면은 55도로 기울어 있어서 서포트 없이 뽑혀요"),
]
SKEWERS = [
    dict(len=SK_SH, count=2, use="축 받침 고정(뒤판 뒤에서 받침 속까지)", at=list(SH_HOLES)),
    dict(len=SK_AX, count=1, use="세로 축(받침 선반 구멍에 위에서 꽂아 세움, 경사 원판이 이 둘레를 돌아요)", at=[]),
    dict(len=KNOB_LEN, count=1, use="손잡이(원판 테 밑 돋을(볼록한 곳)에 아래에서 밀어 넣음)", at=[]),
    dict(len=SK_GD, count=2, use="막대 안내 고정(뒤판 뒤에서 안내 속까지)", at=list(GD_HOLES)),
]
RINGS = {2: 0, 4: 0}
BUY = [("100원 동전(막대 머리 틈에 세워 넣는 무게)", f"{N_COIN}개"),
       ("(손잡이 꼬치가 헐거울 때만) 종이테이프 또는 마스킹테이프", "조금")]

STROKE_TXT = f"{2 * RC * TA:.1f}"

GUIDE = dict(
    principle="경사 원판 캠은 세로 축 꼭대기에 기울어진 원판을 단 캠이에요(경사는 기울어졌다는 뜻이고, 캠은 돌면서 다른 부품을 밀어 움직이는 모양 있는 부품이에요). "
              f"원판은 {ALPHA:g}도 기울어 있고, 막대는 축에서 {RC:g} mm 떨어진 곳에서 원판 윗면에 제 무게로 얹혀 있어요. "
              "손잡이로 원판을 돌리면 막대 밑으로 원판의 높은 쪽과 낮은 쪽이 번갈아 지나가서, 막대가 한 바퀴에 한 번 올라갔다 내려와요. "
              f"막대가 오르내리는 거리(행정이라고 불러요)는 약 {STROKE_TXT} mm 예요. 얹힌 자리가 축에서 {RC:g} mm 떨어져 있으니 그 두 배 {2 * RC:g} mm 에 원판이 기울어진 정도를 곱한 값이에요. {ALPHA:g}도 기울어진 면은 가로로 4 mm 가면 약 1 mm 올라가요. "
              "원판의 높은 쪽이 막대 밑에 올 때 막대가 가장 높아요. 손잡이는 원판의 높은 쪽 테 밑에 달려 있어서, 손잡이가 막대 밑을 지날 때가 바로 그때예요.",
    steps=[
        f"꼬치를 잘라요. {SK_SH} mm 2개, {SK_AX} mm 1개, {KNOB_LEN} mm 1개, {SK_GD} mm 2개. 자른 끝은 사포로 다듬어요.",
        f"축 받침의 넓은 면을 뒤판 앞면에 대고 고정 구멍을 {SH_HOLES[0]}·{SH_HOLES[1]} 에 맞춰요. {SK_SH} mm 꼬치 두 개를 뒤판 뒤에서 받침 속까지 밀어 넣어요.",
        f"{SK_AX} mm 꼬치를 받침 선반 앞 끝의 세로 구멍에 위에서 꽂아 꼬치 아래 끝이 선반 아랫면과 맞을 때까지 밀어요. 이것이 세로 축이에요(돌지 않아요).",
        "경사 원판의 허브(가운데 통) 구멍을 세로 축 꼬치에 맞춰 위에서 내려 끼워요. 허브 아랫면이 선반 위에 얹혀요.",
        "손잡이 돋을(꼬치를 끼우는 볼록한 곳)이 앞으로 오게 원판을 돌려요. 다른 손으로 원판을 위에서 눌러 잡아요.",
        f"{KNOB_LEN} mm 꼬치를 돋을 구멍에 아래에서 {GRIP_K:g} mm 가 꼭 끼일 때까지 밀어 넣어요. 접착제 없이도 빠지지 않고, 나머지 {KNOB_LEN - GRIP_K:g} mm 가 아래로 늘어져요.",
        f"막대 안내를 뒤판에 대고 고정 구멍을 {GD_HOLES[0]}·{GD_HOLES[1]} 에 맞춰요. {SK_GD} mm 꼬치 두 개를 뒤판 뒤에서 안내 속까지 밀어 넣어요. 안내는 원판 위로 조금 떠 있어요.",
        f"막대를 둥근 끝이 아래로 가게 들고 안내의 세로 구멍에 위에서 넣어 원판 윗면에 얹어요. 머리의 틈에 100원 동전 {N_COIN}개를 나란히 세워 넣어요.",
        "손잡이를 잡고 원판을 돌려요. 막대가 한 바퀴에 한 번 올라갔다 내려와요. 거꾸로 돌려도 똑같이 오르내려요. 자로 막대 머리의 가장 높은 곳과 가장 낮은 곳을 재어 봐요.",
    ],
    ask=["원판을 더 많이 기울이면(예를 들어 20도) 막대가 오르내리는 거리는 어떻게 될까요? 막대를 축에 더 가까이 얹으면요?",
         "막대가 올라가는 동안과 내려오는 동안 손잡이를 돌리는 힘이 같을까요? 막대 끝이 원판의 기울어진 면을 따라 미는 방향이 어느 쪽인지 생각해 봐요."],
    simplify=[
        f"모델의 축은 뒤판 앞 29 mm 에 있어요. 여기서는 손잡이 꼬치가 한 바퀴 내내 뒤판과 손가락이 들어갈 틈 12 mm 이상, 뒤판 앞 60 mm 이내에 있도록 {ZA:g} mm 로 7 mm 앞으로 옮겼어요. "
        f"모델의 원판 윗면 가운데는 높이 {MODEL_YP:g} mm 예요. 여기서는 동전을 넣은 막대 머리까지 뒤판 높이 안에 들도록 {MODEL_YP - YP:g} mm 내려 {YP:g} mm 에 두었어요. "
        "축은 왼쪽으로 2.5 mm 옮겨 구멍 줄 J 위에, 막대는 오른쪽으로 2.5 mm 옮겨 L 줄 위에 두었어요. "
        f"축과 막대 사이 {RC:g} mm 는 모델과 같아요.",
        f"모델은 벽에 붙은 받침이 돌아가는 축을 잡아요. 여기서는 받침 선반에 꼬치를 세워 축으로 쓰고(꼬치는 돌지 않아요), 경사 원판이 허브로 그 둘레를 돌아요. "
        "모델의 축 아래 고리와 바닥에 대는 받침 다리는 필요 없어서 뺐어요. 원판은 제 무게와 막대 무게로 선반 위에 얹혀 있어요(고리가 없으니 손잡이를 위로 들어 올리면 원판이 빠져요. 옆으로만 돌려요).",
        f"모델의 원판은 반지름 25 mm, 두께 2.5 mm 예요. 여기서는 손잡이 돋을이 원판 밑에 들어가도록 반지름 {RD:g} mm, 튼튼하게 두께 {TD:g} mm 로 했어요. 기울기 {ALPHA:g}도는 같아요.",
        "모델의 막대 끝에는 갈래 끝에 물린 작은 바퀴(롤러)가 있어요. 여기서는 출력하기 쉬운 둥근 끝(공을 반으로 자른 모양, 반구)으로 바꿨어요. 원판 위를 굴러가지 않고 미끄러지므로 마찰이 더 커요(검사에서는 마찰이 큰 경우도 따져 봤어요). "
        "둥근 끝도 기울어진 면에 한 점으로 닿아서 막대 높이는 모델처럼 부드러운 물결처럼 오르내리는 곡선(코사인 곡선)으로 오르내려요.",
        "모델에는 손잡이가 없어요(원판을 돌리는 장치는 그림 밖). 원판의 높은 쪽 테 밑에 꼬치 손잡이를 달았어요.",
        f"막대 머리에 100원 동전 {N_COIN}개를 세워 넣는 틈을 더했어요(모델에 없어요). 동전 없이도 계산은 같지만, 출력한 구멍 속이 조금 거칠어도 막대가 제 무게로 원판을 확실히 따라 내려오게 하는 무게예요. 그러니 동전 {N_COIN}개를 꼭 넣어요. 머리는 막대가 안내 아래로 빠지지 않게 걸리는 턱도 돼요.",
        "모델의 막대 안내(벽 위 기둥과 팔과 짧은 통)는 원래 그림에도 없는 보충 부품이에요. 여기서는 뒤판에 붙는 안내 하나에 40 mm 길이의 세로 구멍을 뚫었어요.",
    ],
    note="경사 원판은 캠 면을 출력판에 대고 뽑아서 막대가 얹히는 면이 매끈해요. 막대는 세워 뽑으니 0.4 mm 노즐, 층 0.2 mm, 벽 3겹 이상, 채움 20퍼센트 쯤으로 뽑아요. "
         "막대가 안내 구멍에서 뻑뻑하면 막대를 사포로 살짝 문질러요. 둥근 끝도 사포로 매끈하게 다듬어요. "
         f"손잡이 꼬치는 막힌 구멍에 아래에서 {GRIP_K:g} mm 꽉 끼워요. 헐거워 빠지면 꼬치 끝 {GRIP_K:g} mm 에 종이테이프를 한 겹 감아 지름을 키워 끼워요. "
         "원판은 고리 없이 얹혀 있으니, 손잡이는 위로 당기지 말고 옆으로 밀어 돌려요.",
)


# ═════════════════ 검사 ═════════════════
def _modulus(g):
    """단면(shapely)의 굽힘 단면 계수 Z = I / c 의 최솟값(굽히는 방향을 15° 씩 돌려 가며, 066 과 같음). 단위 mm³"""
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


NM = dict(disk="경사 원판", knob="손잡이 꼬치", rod="막대", coins="동전", board="뒤판", base="바닥판", shelf="축 받침", guide="막대 안내",
          skAx="세로 축 꼬치", **{"sk" + n: f"{n} 꼬치" for n in SH_HOLES + GD_HOLES})


def movers(th, dx=0.0, dz=0.0, rdx=0.0, rdz=0.0):
    c = contact(th, dx, dz, rdx, rdz)[0] + 0.02
    return dict(disk=disk_asm(th, dx, dz), knob=knob_asm(th, dx, dz), rod=rod_asm(c, rdx, rdz), coins=coins_asm(c, rdx, rdz))


def _worst(pcs, skip=(("board", "base"),)):
    worst, who = 0.0, ""
    for a, b in itertools.combinations(list(pcs), 2):
        if (a, b) in skip or (b, a) in skip:
            continue
        A, B = pcs[a], pcs[b]
        ba, bb = A.bounding_box(), B.bounding_box()
        if any(ba[i] > bb[i + 3] or bb[i] > ba[i + 3] for i in range(3)):
            continue
        v = vol(A ^ B)
        if v > worst:
            worst, who = v, f"{NM.get(a, a)}와 {NM.get(b, b)}"
    return worst, who


def _hole_center(m, rows, near):
    sec = K.D.man_slice(tf(m, rows), 0.0)
    holes = [Polygon(r) for p in K.D.polys(sec) for r in p.interiors]
    h = min(holes, key=lambda g: g.distance(Point(*near)))
    x0, y0, x1, y1 = h.bounds
    return (x0 + x1) / 2, y0 + (x1 - x0) / 2, x1 - x0


def check():
    rows = []
    S = statics()
    # 1. 축 자리
    cs = _hole_center(S["shelf"], [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, (SH_Y0 + SH_Y1) / 2]], (XS, ZA))       # 선반을 가로로 잘라 (x, z)
    cg = [_hole_center(S["guide"], [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, y]], (XR, ZA)) for y in (GY0 + 1.0, GY1 - 1.0)]
    names = [K.name_of(*K.hole(n)) for n in SH_HOLES + GD_HOLES]
    ok1 = (abs(cs[0] - XS) < 0.05 and abs(cs[1] - ZA) < 0.05 and abs(cs[2] - K.FIT_D) < 0.05 and all(names)
           and all(abs(c[0] - XR) < 0.05 and abs(c[1] - ZA) < 0.05 and abs(c[2] - BORE_G) < 0.05 for c in cg))
    rows.append(K.row("축 자리: 세로 축 꼬치는 받침 선반 구멍, 막대는 안내 세로 구멍(받침·안내를 잘라 재어 봄)", ok1,
                      f"선반을 잘라 잰 세로 축 구멍은 J 줄 위에서 {abs(cs[0] - XS):.2f} mm 어긋나고, 뒤판 앞 {cs[1]:.2f} mm, 지름 {cs[2]:.2f}(꼭 끼움). "
                      f"안내 아래·위 끝에서 잰 막대 구멍은 L 줄 위에서 {abs(cg[0][0] - XR):.2f}·{abs(cg[1][0] - XR):.2f} mm 어긋나고, 뒤판 앞 {cg[0][1]:.2f}·{cg[1][1]:.2f} mm, 지름 {cg[0][2]:.2f}(막대 {ROD_D:g}). "
                      f"축과 막대 사이 {cg[0][0] - cs[0]:.2f} mm(모델 {RC:g}). 고정 구멍 {', '.join(SH_HOLES + GD_HOLES)}"))
    # 2. 쌓기(높이)
    dl = disk_local()
    hub_bottom = dl.bounding_box()[1]
    sec_sh = K.D.man_slice(S["shelf"].translate((0.0, 0.0, -(ZA + 5.0))), 0.0)   # 세로 축 구멍 앞(z = ZA + 5)을 잘라 (x, y)
    sh_top = max(y for p_ in K.D.polys(sec_sh) for x, y in p_.exterior.coords if abs(x - XS) < NOSE_HW - 0.5)
    hub_poly = K.D.man_slice(dl, 0.0)                                                    # 축을 지나는 세로면 (u, y)
    bore_top = max(y for p_ in K.D.polys(hub_poly) for r in [p_.exterior] + list(p_.interiors) for x, y in r.coords
                   if abs(x) <= K.TURN_D / 2 + 0.01 and HUB_Y0 + 1.0 < y < YP - 2.0)
    gap_ax = bore_top - AX_TOP
    stroke_lo = min(contact(t)[0] for t in range(0, 360, 2))
    stroke_hi = max(contact(t)[0] for t in range(0, 360, 2))
    disk_top = max(disk_asm(t).bounding_box()[4] for t in (0, 45, 90, 135, 180, 225, 270, 315))
    g_guide = GY0 - disk_top
    g_head = stroke_lo + ROD_L - GY1
    ok2 = abs(hub_bottom - sh_top) < 0.01 and 0.5 <= gap_ax <= 2.0 and g_guide >= 2.0 and g_head >= 2.0
    rows.append(K.row("높이 쌓기: 허브가 선반에 얹힘, 축 꼬치 끝이 허브 구멍 속, 안내가 원판 위로 뜸, 막대 머리가 안내 위로 뜸", ok2,
                      f"잘라 잰 선반 윗면 {sh_top:.2f}, 허브 아랫면 {hub_bottom:.2f}. 세로 축 꼬치 윗끝 {AX_TOP:g}, 허브 구멍 막힌 끝 {bore_top:.2f}(틈 {gap_ax:.2f}). "
                      f"원판이 한 바퀴 도는 동안 가장 높은 곳 {disk_top:.2f}, 안내 아랫면 {GY0:g}(틈 {g_guide:.2f}). "
                      f"막대가 가장 낮을 때 머리 아랫면과 안내 윗면 사이 {g_head:.2f} mm"))
    # 3. 움직임(실제 원판 입체의 캠 면에서 막대 높이)
    tb = lift_table(1.0)
    cvals = np.array([c for _, c in tb])
    ths = np.array([t for t, _ in tb]) * DEG
    stroke = float(cvals.max() - cvals.min())
    th_max = tb[int(np.argmax(cvals))][0]
    th_min = tb[int(np.argmin(cvals))][0]
    A_ = np.vstack([np.ones_like(ths), np.cos(ths), np.sin(ths)]).T
    coef, *_ = np.linalg.lstsq(A_, cvals, rcond=None)
    dev = float(np.abs(A_ @ coef - cvals).max())
    peaks = sum(1 for i in range(len(cvals)) if cvals[i] > cvals[i - 1] and cvals[i] >= cvals[(i + 1) % len(cvals)])
    rep = max(abs(contact(t + 720.0)[0] - contact(t)[0]) for t in (13.0, 101.0, 237.0))
    bchk = [contact_bool(t, contact(t)[0], 0.03) for t in (0.0, 90.0, 180.0, 270.0)]
    b_ok = all(a > 1e-4 and b <= 1e-6 for a, b in bchk)
    pr = max(math.hypot(contact(t)[2][0] - XS, contact(t)[2][2] - ZA) for t in range(0, 360, 10))
    ok3 = abs(stroke - 2 * RC * TA) < 0.05 and abs(stroke - MODEL_STROKE) < 0.05 and dev < 0.01 and peaks == 1 and rep < 1e-6 and b_ok and pr < RD - 3.0 and abs(th_max) < 1.01 and abs(th_min - 180) < 1.01
    rows.append(K.row("움직임: 한 바퀴에 한 번 오르내림, 행정(오르내리는 거리)은 얹힌 자리 20 mm 의 두 배에 14° 비탈의 가파른 정도(약 0.25)를 곱한 값(돌린 원판 입체의 캠 면에서 1° 마다 잼)", ok3,
                      f"막대가 가장 높을 때 원판 각 {th_max:.0f}°(높은 쪽이 막대 밑), 가장 낮을 때 {th_min:.0f}°. 행정 {stroke:.3f} mm(계산 {2 * RC * TA:.3f}, 설계표 {MODEL_STROKE:.3f}). "
                      f"부드러운 물결 곡선(코사인 곡선)과 어긋남 {dev:.4f} mm, 한 바퀴의 꼭대기 {peaks}번. 두 바퀴 더 돌린 자세와 차이 {rep:.1e}(쌓이는 어긋남 없음). "
                      f"막대를 구한 높이보다 0.03 mm 낮추면 원판과 겹치고 높이면 안 겹쳐요(4 자세 입체로 확인: {'맞음' if b_ok else '틀림'}). "
                      f"닿는 점은 축에서 {pr:.2f} mm 이내(원판 반지름 {RD:g}). 거꾸로 돌려도 같은 각에서 같은 높이예요"))
    # 4. 힘: 옆으로 미는 힘과 끼임
    txt, ok4, worst_nw, min_margin, lat_max = [], True, 0.0, math.inf, 0.0
    mu_lock = min(lock_mu(1.0), lock_mu(-1.0))                       # 잠김 한계 마찰 계수(두 방향 중 작은 쪽)
    r_dn = {}
    for mu in MU_LIST:
        for wdir, wn in ((1.0, "반시계"), (-1.0, "시계")):
            sc = force_scan(mu, mu, wdir)
            up = [d for _, d in sc if d["s"] > 0]
            dn = [d for _, d in sc if d["s"] < 0]
            nw_up = max(d["nw"] for d in up)
            mg = min(d["margin"] for d in up)
            nw_dn = min(d["nw"] for d in dn)
            lat = max(d["lat"] for _, d in sc)
            ok4 &= math.isfinite(nw_up) and nw_dn > 0.3
            worst_nw, min_margin, lat_max = max(worst_nw, nw_up), min(min_margin, mg), max(lat_max, lat)
            r_dn[mu] = min((d["fy"] + d["fr"]) / d["fr"] for d in dn if d["fr"] > 0)
            if wdir > 0:
                txt.append(f"마찰 {mu:g}: 올라갈 때 원판이 막대 무게의 {nw_up:.2f}배까지 밀어요, 내려올 때도 무게의 {nw_dn:.2f}배 이상으로 원판을 눌러 떨어지지 않고 따라와요")
    a_rng = [rod_force(t, 0.5, 0.5)["a"] for t in (1.5, 181.5)]
    ok4 &= mu_lock >= 0.6
    rows.append(K.row("힘: 막대를 옆으로 미는 힘과 안내의 기울어 끼임(마찰 0.3·0.5, 두 방향으로 돌려 3° 마다, 잠김 한계 마찰 0.6 이상)", ok4,
                      f"닿는 점이 축 밖에 있고 면이 {ALPHA:g}° 기울어, 캠 면은 막대를 옆으로도 밀어요(미끄럼 마찰 포함 옆 힘은 미는 힘의 {lat_max:.2f}배까지). "
                      f"안내 구멍 아래 끝은 닿는 점 위 {min(a_rng):.1f}~{max(a_rng):.1f} mm, 구멍 길이 {GY1 - GY0:g} mm 라 옆 힘이 만드는 안내 마찰이 작아요. "
                      + ". ".join(txt) + f". 두 방향, 두 마찰에서 가장 크게 {worst_nw:.2f}배. "
                      f"끼임(잠김)은 둥근 끝과 안내의 마찰 계수가 같은 값일 때 그 값이 {mu_lock:.2f} 를 넘으면 생겨요. 그때는 막대가 기울어 안내 구멍 아래·위 끝에 끼어, 원판이 아무리 밀어도 막대를 못 올려요(잠김 한계 마찰 계수 {mu_lock:.2f}, 0.6 이상이어야 해요). "
                      f"옆 힘은 비탈이 막대 둥근 끝을 옆으로 미는 힘({ALPHA:g}° 비탈이면 미는 힘의 {math.sin(ALPHA * DEG):.2f}배)과 둘레 방향 미끄럼 마찰(마찰 계수만큼)을 더한 것이에요"))
    # 5. 따라 내려오기(빠르기)
    ms = masses()
    w_rod = ms["rod"]["g"] + ms["coins"]
    com_off = math.hypot(ms["rod"]["com"][0], ms["rod"]["com"][2])
    rev = 2.0
    om = 2 * math.pi * rev
    acc = []
    for k in range(360):
        t = float(k)
        acc.append((contact(t + 1.0)[0] - 2 * contact(t)[0] + contact(t - 1.0)[0]) / (1.0 * DEG) ** 2 * om ** 2)
    a_need = -min(acc)
    ok5 = G_MM / a_need >= 5.0 and com_off < 0.05
    rows.append(K.row("제 무게로 원판을 따라 내려옴: 손잡이를 1초에 2바퀴 돌려도 내려오는 빠르기가 중력의 5분의 1 아래, 무게 중심이 막대 가운데", ok5,
                      f"막대 무게 {ms['rod']['g']:.1f} g(채움 20 % 어림) + 동전 {ms['coins']:.1f} g = {w_rod:.1f} g, 무게 중심이 막대 가운데선에서 {com_off:.3f} mm 라 혼자서는 안내를 옆으로 밀지 않아요(쐐기 끼임 없음). "
                      f"1초에 {rev:g}바퀴 돌릴 때 원판 면이 막대 밑에서 내려가는 빠르기가 가장 크게 바뀌어도 그 바뀌는 정도가 중력(떨어지는 빠르기가 바뀌는 정도)의 {a_need / G_MM * 100:.1f} % 예요(중력이 {G_MM / a_need:.0f}배). "
                      "막대가 잠깐 떠도 그때는 옆 힘이 없어 안내 마찰 없이 떨어지므로 곧 다시 얹혀요. "
                      f"원판 면에 얹혀 내려오는 동안 막대 무게가 안내 마찰의 몇 배인지는 마찰 0.3 에서 {r_dn[0.3]:.1f}배, 0.5 에서 {r_dn[0.5]:.1f}배예요(0.5 에서는 5배에 못 미쳐요. 다만 마찰은 원판이 막대를 옆으로 미는 동안에만 생기고, 면이 멀어지면 사라져 막대는 늘 따라 내려와요). "
                      "동전이 없어도 이 비율은 같지만(힘이 모두 무게에 비례해요) 거친 출력 구멍에서는 가벼운 막대가 더디니 동전을 넣어요"))
    # 6. 손잡이 힘
    hub_mu = 0.5
    tq_max = 0.0
    for mu in MU_LIST:
        for wdir in (1.0, -1.0):
            for th, d in force_scan(mu, mu, wdir):
                n_g = d["nw"] * w_rod if math.isfinite(d["nw"]) else 1e9
                t_rod = d["tq_per_n"] * n_g * G_ACC
                t_hub = hub_mu * (ms["disk"]["g_solid"] + n_g) * G_ACC * (HUB_R + K.TURN_D / 2) / 2 + hub_mu * d["lat"] * n_g * G_ACC * K.TURN_D / 2
                tq_max = max(tq_max, t_rod + t_hub)
    hand = tq_max / R_K
    rows.append(K.row("손잡이를 돌리는 힘(마찰 0.5, 원판 꽉 찬 무게로)", hand < 0.5,
                      f"막대를 미는 돌림힘과 허브 마찰을 더해 가장 클 때 {tq_max:.1f} 뉴턴밀리미터, 손잡이(축에서 {R_K:g} mm)에서 {hand * 1000 / 9.81:.0f} g 무게만큼의 힘이면 돌아가요"))
    # 7. 손잡이 자리
    g_other, g_board, g_tip = [], [], []
    fing, fwho = 0.0, ""
    for k in range(24):
        th = 15.0 * k
        kn = place(cyl_y(R_K, 0.0, KNOB_LOW, BOSS_Y0, K.SKEWER_D / 2, 32), th)      # 돋을 밖으로 드러난 손잡이 꼬치
        for key in ("shelf", "skAx", "guide", "board", "base"):
            g = kn.min_gap(S[key], 20.0)
            (g_board if key in ("board", "base") else g_other).append(g)
        g_tip.append(kn.bounding_box()[5])                  # 잰 입체에서 꼬치가 뒤판 앞면에서 가장 먼 곳
        for key in ("shelf", "skAx", "guide", "board", "base"):                # 손가락(지름 16 mm 원기둥)이 꼬치 끝 15 mm 를 감싸 쥐었을 때
            fv = vol(place(cyl_y(R_K, 0.0, KNOB_LOW, KNOB_LOW + FINGER_L, FINGER_R, 48), th) ^ S[key])
            if fv > fing:
                fing, fwho = fv, f"{NM[key]}, 원판 {th:.0f}°"
        fv = vol(place(cyl_y(R_K, 0.0, KNOB_LOW, KNOB_LOW + FINGER_L, FINGER_R, 48), th) ^ disk_asm(th))
        if fv > fing:
            fing, fwho = fv, f"경사 원판, 원판 {th:.0f}°"
    hub_part = disk_local() ^ bx(-40, 40, HUB_Y0 - 1.0, BOSS_Y0 - 0.1, -40, 40)       # 손잡이 돋을 아래의 허브(같은 몸)
    hub_gap = cyl_y(R_K, 0.0, KNOB_LOW, BOSS_Y0, K.SKEWER_D / 2, 32).min_gap(hub_part, 20.0)
    z_back = ZA - R_K - K.SKEWER_D / 2
    ok7 = R_K >= 18 and GRIP_K >= 8 and max(g_tip) <= 60 and z_back >= 12 and min(g_board) >= 12 and hub_gap >= 12 and min(g_other) >= 12 and fing <= 1e-6 and BOSS_Y0 > KNOB_LOW + FINGER_L
    rows.append(K.row("손잡이(축에서 18 mm 이상, 8 mm 이상 물림, 꼬치는 뒤판 앞 60 mm 이내, 뒤판·바닥판·다른 부품과 손가락 자리 12 mm 이상)", ok7,
                      f"손잡이 꼬치 구멍이 축에서 {R_K:g} mm(원판 높은 쪽 테 밑), 꼬치가 {GRIP_K:g} mm 물려요. 15° 마다 한 바퀴 돌려 보니 꼬치가 뒤판 앞면에서 가장 멀 때 {max(g_tip):.1f} mm, "
                      f"뒤판·바닥판까지 가장 가깝게 {min(g_board):.1f} mm(뒤로 갔을 때 계산 {z_back:.1f}), 받침·세로 축·안내까지 가장 가깝게 {min(g_other):.1f} mm, 허브와 {hub_gap:.1f} mm. "
                      f"꼬치 아래 끝은 높이 {KNOB_LOW:.1f}, 선반 윗면 {SH_Y1:g} 보다 {KNOB_LOW - SH_Y1:.1f} mm 위라 손잡이가 선반 위를 지나가요. "
                      f"지름 {2 * FINGER_R:g} mm 손가락 원기둥이 꼬치 끝 {FINGER_L:g} mm 를 감싸 쥔 채 한 바퀴(24 자세) 돌려도 원판·받침·세로 축·안내·뒤판·바닥판과 겹침 {fing:.4f} 세제곱밀리미터 {fwho}, "
                      f"원판 돋을 아랫면은 손가락 윗면보다 {BOSS_Y0 - KNOB_LOW - FINGER_L:.1f} mm 위"))
    # 8. 부품 겹침
    worst, where, n = 0.0, "", 0
    for th in (0.0, 30.0, 75.0, 90.0, 140.0, 180.0, 215.0, 270.0, 300.0, 333.0):
        pcs = dict(S)
        pcs.update(movers(th))
        v, w = _worst(pcs)
        n += 1
        if v > worst:
            worst, where = v, f"{w}, 원판 {th:.0f}°"
    rows.append(K.row(f"부품 겹침 0 (원판을 {n} 각도로 돌려 보며 원판·손잡이·막대·동전·받침·안내·꼬치·뒤판·바닥판 쌍마다)", worst <= 0.01,
                      f"가장 큰 겹침 {worst:.4f} 세제곱밀리미터 {where if worst >= 1e-4 else ''}".strip()))
    # 9. 놀음
    pw, pwhere, dst = 0.0, "", 0.0
    for dx, dz in ((PLAY, 0.0), (-PLAY, 0.0), (0.0, PLAY), (0.0, -PLAY)):
        for rdx, rdz in ((ROD_CLR, 0.0), (-ROD_CLR, 0.0), (0.0, ROD_CLR), (0.0, -ROD_CLR)):
            st = [contact(t, dx, dz, rdx, rdz)[0] for t in range(0, 360, 6)]
            dst = max(dst, abs((max(st) - min(st)) - 2 * RC * TA))
            for th in (0.0, 90.0, 180.0, 270.0):
                pcs = dict(disk=disk_asm(th, dx, dz), knob=knob_asm(th, dx, dz))
                c = contact(th, dx, dz, rdx, rdz)[0] + 0.02
                pcs.update(rod=rod_asm(c, rdx, rdz), shelf=S["shelf"], guide=S["guide"], board=S["board"])
                v, w = _worst(pcs)
                if v > pw:
                    pw, pwhere = v, w
    jam_play = max(d["nw"] for mu in MU_LIST for _, d in force_scan(mu, mu, 1.0, 6.0, dx=PLAY, dz=-PLAY, rdx=-ROD_CLR, rdz=ROD_CLR) if d["s"] > 0)
    ok9 = pw <= 0.01 and dst < 0.6 and math.isfinite(jam_play)
    rows.append(K.row(f"놀음: 원판 축이 {PLAY:g} mm, 막대가 구멍 틈 {ROD_CLR:g} mm 만큼 어느 쪽으로 밀려도(16가지) 겹침 없고 행정이 거의 같음", ok9,
                      f"가장 큰 겹침 {pw:.4f} 세제곱밀리미터 {pwhere if pw >= 1e-4 else ''}, 행정 차이 가장 크게 {dst:.2f} mm(닿는 반지름이 바뀐 만큼). 가장 나쁜 쪽으로 밀린 채 올라갈 때 원판이 막대 무게의 {jam_play:.2f}배로 밀어요(끼지 않음)"))
    # 9b. 기울어짐: 허브 구멍이 꼬치보다 헐겁고 꼬치도 받침 구멍에서 조금 눕는다. 막대가 한쪽(반지름 20 mm)만 눌러 늘 그쪽으로 기운다
    eps_s = (K.FIT_D - K.SKEWER_D) / (SH_Y1 - SH_Y0)                      # 꼬치가 받침 구멍 속에서 눕는 각
    eps_d = (K.TURN_D - K.SKEWER_D) / (AX_TOP - HUB_Y0)                   # 허브 구멍이 꼬치에서 눕는 각(꼬치 위 끝과 구멍 입구 두 곳에서 닿음)
    eps = eps_s + eps_d
    tv, twho, st_lo, st_hi, dsh = 0.0, "", math.inf, 0.0, 0.0
    for phi in (0.0, 90.0, 180.0, 270.0):                                  # 0 = 막대 쪽(그쪽이 눌려 내려가요)
        cs_ = []
        for th in range(0, 360, 15):
            d_t = tilt_hub(disk_asm(float(th)), phi, eps)
            c_t = tilt_contact(d_t)
            cs_.append(c_t)
            if th % 90 == 0:
                pcs = dict(disk=d_t, knob=tilt_hub(knob_asm(float(th)), phi, eps), rod=rod_asm(c_t + 0.02), coins=coins_asm(c_t + 0.02),
                           shelf=S["shelf"], guide=S["guide"], board=S["board"])
                v, w = _worst(pcs)
                if v > tv:
                    tv, twho = v, f"{w}, 기운 방향 {phi:.0f}°, 원판 {th}°"
                dsh = max(dsh, abs(c_t - (contact(float(th))[0])))
        sk = max(cs_) - min(cs_)
        st_lo, st_hi = min(st_lo, sk), max(st_hi, sk)
    top_t = max(tilt_hub(disk_asm(float(t)), float(ph), eps).bounding_box()[4] for t in (0, 90, 180, 270) for ph in (0, 90, 180, 270))
    ok9b = tv <= 0.01 and st_lo > 0.8 * 2 * RC * TA and st_hi < 1.2 * 2 * RC * TA and GY0 - top_t >= 1.0
    rows.append(K.row("기울어짐: 허브 구멍 틈과 꼬치 놀음으로 원판이 막대 쪽으로 기울어도(4 방향) 막대가 오르내리고 원판 테가 다른 부품에 안 닿음", ok9b,
                      f"허브 구멍 틈으로 {math.degrees(eps_d):.2f}°, 꼬치가 받침 구멍에서 눕는 {math.degrees(eps_s):.2f}° 를 더해 {math.degrees(eps):.2f}° 까지 허브 아랫면 가장자리를 받침점으로 기울여 봤어요. "
                      f"막대 높이는 기울기에 따라 최대 {dsh:.2f} mm 달라지고, 한 바퀴 행정은 {st_lo:.2f}~{st_hi:.2f} mm 예요(막대 쪽으로 기울면 얹힌 반지름이 줄어 조금 덜 올라가요). "
                      f"가장 큰 겹침 {tv:.4f} 세제곱밀리미터 {twho if tv >= 1e-4 else ''}, 원판 가장 높은 테와 안내 아랫면 사이 {GY0 - top_t:.2f} mm"))
    # 10. 조립 순서
    aw, awhere = 0.0, ""
    base_set = {k: S[k] for k in ("board", "base")}

    def path(moving, fixed, nm, moves):
        nonlocal aw, awhere
        for d in moves:
            mt = moving.translate(d)
            for b_, mb in fixed.items():
                v = vol(mt ^ mb)
                if v > aw:
                    aw, awhere = v, f"{nm}와 {NM.get(b_, b_)} ({d[0]:g}, {d[1]:g}, {d[2]:g}) 만큼 덜 들어갔을 때"
    for nm in SH_HOLES:
        path(S["sk" + nm], dict(base_set, shelf=S["shelf"]), f"{nm} 꼬치", [(0, 0, -d) for d in (0.5, 5.0, 12.0, 18.0)])
    f1 = dict(base_set, shelf=S["shelf"], **{"sk" + n: S["sk" + n] for n in SH_HOLES})
    path(S["skAx"], f1, "세로 축 꼬치", [(0, d, 0) for d in (0.5, 5.0, 10.0, 13.0, 20.0, 40.0)])
    f2 = dict(f1, skAx=S["skAx"])
    TH_A = -90.0                                                         # 손잡이 돋을이 앞으로 온 자세
    path(disk_asm(TH_A), f2, "경사 원판", [(0, d, 0) for d in (0.5, 5.0, 15.0, 30.0, 37.0, 45.0)])
    f3 = dict(f2, disk=disk_asm(TH_A))
    path(knob_asm(TH_A), f3, "손잡이 꼬치", [(0, -d, 0) for d in (0.5, 3.0, 6.0, 9.5, 15.0, 25.0)])
    f4 = dict(f3, knob=knob_asm(TH_A))
    for th in (TH_A, 0.0, 180.0):
        path(S["guide"], dict(f4, disk=disk_asm(th), knob=knob_asm(th)), "막대 안내", [(0, 0, d) for d in (0.5, 5.0, 15.0, 30.0, 45.0, 60.0)])
    f5 = dict(f4, guide=S["guide"])
    for nm in GD_HOLES:
        path(S["sk" + nm], f5, f"{nm} 꼬치", [(0, 0, -d) for d in (0.5, 5.0, 12.0)])
    f6 = dict(f5, **{"sk" + n: S["sk" + n] for n in GD_HOLES})
    c_a = contact(TH_A)[0] + 0.02
    path(rod_asm(c_a), f6, "막대", [(0, d, 0) for d in (0.5, 5.0, 20.0, 40.0, 60.0)])
    path(coins_asm(c_a), dict(f6, rod=rod_asm(c_a)), "동전", [(0, d, 0) for d in (0.5, 5.0, 15.0, 30.0)])
    rows.append(K.row("조립 순서: 받침 꼬치는 뒤에서, 세로 축·경사 원판은 위에서, 손잡이 꼬치는 아래에서, 안내는 앞에서, 막대·동전은 위에서", aw < 1e-3,
                      f"제자리까지 4~6 자리로 나눠 넣어 볼 때 가장 큰 겹침 {aw:.4f} 세제곱밀리미터 {awhere if aw >= 1e-4 else ''}".strip()
                      + ". 막대 안내는 원판이 어느 각도에 있어도 앞에서 밀어 넣을 수 있어요(원판보다 높아요)"))
    # 11. 세워(기울여) 뽑는 돋을·허브 굽힘(066 shaft_stress 와 같은 방법): 손잡이 꼬치 아래 끝을 옆으로 10 N 밀 때
    PUSH_N, SIG_MAX = 10.0, 12.0
    dp = disk_print()
    P = np.array(PRINT_ROWS, dtype=float)

    def to_print(v):
        return P[:, :3] @ np.asarray(v, float) + P[:, 3]
    tip = to_print([R_K, KNOB_LOW, 0.0])
    bA, bB = to_print([R_K, BOSS_Y0, 0.0]), to_print([R_K, HK_TOP, 0.0])
    hA, hB = to_print([0.0, HUB_Y0, 0.0]), to_print([0.0, YP, 0.0])
    sig_b, sig_h, hb, hh = 0.0, 0.0, None, None
    pz = TD + 0.2
    zmax = dp.bounding_box()[5]
    while pz < zmax - 0.2:
        polys = K.D.polys(K.D.man_slice(dp, pz))
        for (A0, A1, kind) in ((bA, bB, "b"), (hA, hB, "h")):
            if not (min(A0[2], A1[2]) <= pz <= max(A0[2], A1[2])):
                continue
            tpar = (pz - A0[2]) / (A1[2] - A0[2])
            q = A0 + tpar * (A1 - A0)
            gs = [g for g in polys if Polygon(g.exterior).buffer(0.01).contains(Point(q[0], q[1]))]
            if not gs:
                continue
            Z = _modulus(gs[0])
            if kind == "b":
                sig = PUSH_N * float(np.linalg.norm(q - tip)) / Z
                if sig > sig_b:
                    sig_b, hb = sig, pz
            else:
                yq =(P[:, :3].T @ (q - P[:, 3]))[1]
                sig = PUSH_N * abs(yq - KNOB_LOW) / Z
                if sig > sig_h:
                    sig_h, hh = sig, yq
        pz += 0.2
    # 받침 선반 코: 뽑을 때 층이 코를 가로질러요(코가 뒤판 쪽에서 앞으로 뻗음)
    shp = S["shelf"]
    sig_s = 0.0
    zz = SH_WZ + 0.2
    while zz < ZA - K.FIT_D / 2 - 0.3:
        g = K.D.man_slice(shp, zz)
        Z = _modulus(g)
        sig_s = max(sig_s, PUSH_N * max(ZA - zz, KNOB_LOW - (SH_Y0 + SH_Y1) / 2) / Z + PUSH_N / g.area)
        zz += 0.5
    # 세로 축 꼬치(대나무)가 휘는 정도: 손잡이 꼬치 끝을 10 N 으로 밀면 허브 구멍 입구와 꼬치 윗끝 두 곳에서 받쳐요
    y_ent, y_top = HUB_Y0, AX_TOP
    r_top = PUSH_N * (KNOB_LOW - y_ent) / (y_top - y_ent)
    sig_ax = r_top * (y_top - SH_Y1) / (math.pi * K.SKEWER_D ** 3 / 32)
    ok11 = max(sig_b, sig_h, sig_s) < SIG_MAX and sig_ax < 40.0
    rows.append(K.row(f"층 사이 굽힘: 손잡이 꼬치 끝을 옆으로 {PUSH_N:g} 뉴턴으로 밀어도 층을 가로지르는 곳의 응력이 제곱밀리미터에 {SIG_MAX:g} 뉴턴 아래(066 과 같은 방법)", ok11,
                      f"경사 원판은 캠 면을 바닥에 두고 뽑아 층이 손잡이 돋을과 허브를 가로질러요. 층마다 0.2 mm 씩 잘라 보니 제곱밀리미터에 걸리는 힘이 손잡이 돋을 {sig_b:.1f}, 허브 {sig_h:.1f} 뉴턴. "
                      f"받침 선반 앞 끝(뽑을 때 층이 가로지름)은 {sig_s:.1f} 뉴턴. 모두 {SIG_MAX:g} 미만. "
                      f"세로 축 꼬치는 받침 구멍에 {SH_Y1 - SH_Y0:g} mm 꼭 끼고 위로 {AX_TOP - SH_Y1:g} mm 서 있는 외팔이에요. 손잡이 끝을 10 뉴턴으로 밀면 허브 구멍 윗쪽에서 {r_top:.1f} 뉴턴이 꼬치를 옆으로 밀어 "
                      f"꼬치 밑동에 제곱밀리미터당 {sig_ax:.1f} 뉴턴이 걸려요(대나무는 훨씬 세요, 40 미만으로 따졌어요). 막대가 누르는 무게(약 0.15 뉴턴)는 이보다 수십 배 작아요"))
    # 12. 꼬치
    ok12 = (all(s["len"] % 5 == 0 and s["len"] >= 15 for s in SKEWERS) and AX_TOP - SH_Y1 <= 40 and SH_FIX <= SH_WZ - 2.5 and G_FIX <= G_PL_Z - 2.5
            and SH_Y1 - SH_Y0 >= 8)
    rows.append(K.row("꼬치 길이(5 mm 단위, 15 mm 이상)·외팔", ok12,
                      f"세로 축 꼬치 {SK_AX} mm 는 선반에 {SH_Y1 - SH_Y0:g} mm 꼭 끼고 위로 {AX_TOP - SH_Y1:g} mm 외팔(40 이하)로 허브 속에 들어가요. "
                      f"받침 고정 {SK_SH} mm 는 뒤판 {K.BOARD_T:g} mm 와 받침 속 {SH_FIX:g} mm, 안내 고정 {SK_GD} mm 는 뒤판 {K.BOARD_T:g} mm 와 안내 속 {G_FIX:g} mm 까지 들어가 앞으로 나오지 않아요. "
                      f"고리 없이 꼭 끼움 마찰로만 붙어요(074 의 뒤판에 꽂는 받침과 같은 방식, 받침·안내 뒷면이 뒤판 앞면에 닿아 뒤로는 밀려 들어가지 않아요). 손잡이 {KNOB_LEN} mm({GRIP_K:g} mm 물림)"))
    # 13. 살 두께
    from draw import thin_area
    walls = {"허브 구멍 둘레": HUB_R - K.TURN_D / 2, "손잡이 돋을 구멍 둘레": BOSS_R - K.FIT_D / 2,
             "받침 고정 구멍 옆": min(K.hole(SH_HOLES[0])[0] - K.FIT_D / 2 - SH_X0, SH_X1 - K.hole(SH_HOLES[1])[0] - K.FIT_D / 2),
             "받침 고정 구멍 아래": K.hole(SH_HOLES[0])[1] - K.FIT_D / 2 - SH_Y0, "받침 고정 구멍 끝": SH_WZ - SH_FIX - 0.5,
             "선반 앞 끝 앞": NOSE_Z1 - ZA - K.FIT_D / 2, "선반 앞 끝 옆": NOSE_HW - K.FIT_D / 2,
             "안내 구멍 옆": STEM_HW - BORE_G / 2, "안내 속 창 옆": min(CH_X0 - (XR - STEM_HW), K.hole(GD_HOLES[1])[0] - K.FIT_D / 2 - CH_X1, CH_X0 - K.hole(GD_HOLES[0])[0] - K.FIT_D / 2),
             "안내 속 창 뒤·앞": min(CH_Z0, ZA - BORE_G / 2 - CH_Z1), "안내 구멍 앞": STEM_Z1 - ZA - BORE_G / 2, "안내 고정 구멍 끝": G_PL_Z - G_FIX - 0.5,
             "안내 고정 구멍 옆": min(K.hole(GD_HOLES[0])[0] - K.FIT_D / 2 - G_PL_X0, G_PL_X1 - K.hole(GD_HOLES[1])[0] - K.FIT_D / 2),
             "동전 틈 옆벽": (HEAD_T - SLIT_W) / 2, "동전 틈 끝벽": HEAD_HW - SLIT_L / 2,
             "원판 두께": TD}
    thin = {}
    for zz in (0.5, 2.0, 3.5, 6.0, 9.0, 14.0, 20.0, 30.0, 38.0):
        thin[f"경사 원판(바닥에서 {zz:g} mm)"] = thin_area(K.D.man_slice(dp, zz))
    for zz in (1.0, 10.0, 20.0, 25.0, 35.0, 42.0):
        thin[f"받침(바닥에서 {zz:g} mm)"] = thin_area(K.D.man_slice(shelf_print(), zz))
    for zz in (1.0, 20.0, 39.0):
        thin[f"안내(바닥에서 {zz:g} mm)"] = thin_area(K.D.man_slice(guide_print(), zz))
    rp = rod_print()
    for zz in (1.0, 10.0, 19.5, 21.0, 23.0, 30.0, 60.0):
        thin[f"막대(바닥에서 {zz:g} mm)"] = thin_area(K.D.man_slice(rp, zz))
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    tmax = max(thin.values())
    tname = max(thin, key=thin.get)
    rows.append(K.row("살 두께 2 mm 이상(어디도 예외 없음)", wmin >= K.MIN_WALL - 1e-9 and tmax < 0.5,
                      f"가장 얇은 곳 {wmin:.2f} mm({wname}). 잘라 본 면에서 2 mm 보다 얇은 넓이 가장 큰 곳 {tmax:.2f} 제곱밀리미터({tname})"))
    # 14. 서포트
    rep, ok_ov = [], True
    for p in PARTS:
        tm = K.to_mesh(p["make"]())
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        xy = tm.triangles_center[:, :2]
        bad = (nz < -0.72) & (zc > 0.05)
        if p["file"] == "095-shelf.stl":
            ceil = np.zeros(len(bad), bool)
            for nm in SH_HOLES:
                cx, cy = K.hole(nm)
                ceil |= np.hypot(xy[:, 0] - (cx - XS), xy[:, 1] - (cy - SH_Y0)) < K.FIT_D / 2 + 0.05
            flat = (nz < -0.99) & (np.abs(zc - (ZA + K.FIT_D / 2)) < 0.05)
            rest = float(ar[bad & ~ceil & ~flat].sum())
            ok_ov &= rest < 1.0
            rep.append(f"받침 {rest:.1f}(막힌 고정 구멍 천장 {float(ar[bad & ceil].sum()):.0f}·지름 {K.FIT_D:g} 다리, 세로 축 구멍 꼭대기 {float(ar[bad & flat].sum()):.0f}·폭 {K.FIT_D * (math.sqrt(2) - 1):.1f} 다리)")
        elif p["file"] == "095-guide.stl":
            flat = (nz < -0.99) & (np.abs(zc - (K.hole(GD_HOLES[0])[1] - GY0 + K.FIT_D / 2)) < 0.05)
            rest = float(ar[bad & ~flat].sum())
            ok_ov &= rest < 1.0
            rep.append(f"안내 {rest:.1f}(고정 구멍 꼭대기 {float(ar[bad & flat].sum()):.0f}·폭 {K.FIT_D * (math.sqrt(2) - 1):.1f} 다리)")
        else:
            area = float(ar[bad].sum())
            ok_ov &= area < 1.0
            rep.append(f"{'경사 원판' if 'disk' in p['file'] else '막대'} {area:.1f}")
    rows.append(K.row("서포트 없이 뽑힘(45° 보다 눕어 아래를 보는 면 없음, 구멍 꼭대기의 좁은 다리만)", ok_ov, "넓이(제곱밀리미터): " + ", ".join(rep)))
    # 15. 구멍
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.1 and abs(BORE_G - ROD_D - 2 * ROD_CLR) < 1e-9,
                      f"허브 구멍 지름 {K.TURN_D}(도는 구멍), 받침·안내·손잡이 구멍 지름 {K.FIT_D}(꼭 끼움, 꼬치 {K.SKEWER_D}). 막대 {ROD_D:g} 와 안내 구멍 {BORE_G:g}(한쪽 {ROD_CLR:g})"))
    # 16. STL
    wt = {p["file"]: _watertight(p["make"]()) for p in PARTS}
    nmf = {"095-disk.stl": "경사 원판", "095-shelf.stl": "받침", "095-guide.stl": "안내", "095-rod.stl": "막대"}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()), ", ".join(f"{nmf[k]} {'예' if v else '아니요'}" for k, v in wt.items())))
    # 17. 무대 안
    top = stroke_hi + ROD_TOP
    coin_top = stroke_hi + coins_local()[1] + COIN_D / 2
    rows.append(K.row("무대 안", SH_X0 > K.BOARD_X[0] + 20 and ZA + RD < 70 and KNOB_LOW > K.BASE_TOP + 20 and coin_top <= K.BOARD_Y[1] - 0.5,
                      f"원판 앞 끝이 뒤판 앞 {ZA + RD:g} mm, 막대 머리 맨 위(가장 높을 때) {top:.0f} mm, 동전 맨 위 {coin_top:.1f} mm(뒤판 위 끝 {K.BOARD_Y[1]:g} mm), 손잡이 꼬치 아래 끝이 바닥판보다 {KNOB_LOW - K.BASE_TOP:.0f} mm 위"))
    return rows


# ═════════════════ 그림 ═════════════════
COL = dict(shelf=("#e2e8f0", "#475569"), guide=("#e2e8f0", "#475569"), disk=("#fdba74", "#c2410c"), rod=("#bbf7d0", "#15803d"))
SKC = ("#d9b47a", "#6b4f2a")
COINC = ("#d6d3d1", "#57534e")
TH_FIG = 0.0                      # 판화 자세(막대 맨 위)


def _front(m):
    return K.D.man_plan(m)


def _side(m):
    """왼쪽에서 본 모습(가로 = 앞뒤 z, 왼쪽이 뒤판)"""
    return K.D.man_plan(tf(m, [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]))


def _top(m):
    """위에서 본 모습(가로 = x, 세로 = 앞뒤: 위쪽이 뒤판)"""
    return K.D.man_plan(tf(m, [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]]))


def _part(f, g, key, op=1.0, sw=1.1):
    fill, line = COL[key]
    f.path(g, fill, "none", 0, op)
    f.path(g, "url(#hp)", "none", 0, 0.35 * op)
    f.path(g, "none", line, sw, 1.0)


@lru_cache(None)
def _scene(th=TH_FIG):
    return statics(), movers(th)


def _draw(f, S, mv, proj, order):
    for k in order:
        if k in ("shelf", "guide"):
            _part(f, proj(S[k]), k)
        elif k == "disk":
            _part(f, proj(mv["disk"]), "disk")
        elif k == "rod":
            _part(f, proj(mv["rod"]), "rod")
        elif k == "coins":
            f.path(proj(mv["coins"]), *COINC, 0.8)
        elif k == "knob":
            f.path(proj(mv["knob"]), *SKC, 0.9)
        elif k in S:
            f.path(proj(S[k]), *SKC, 0.7, 0.8)


def draw_assembly():
    f = K.Fig(1040, 800)
    f.text(20, 28, f"{NO:03d} 경사 원판 캠 — 조립한 모습", "h", "start", px=True)
    f.text(20, 48, "빗금 = 출력 부품, 갈색 = 꼬치, 회색 원 = 100원 동전. 지금은 원판의 높은 쪽이 막대 밑이라 막대가 가장 높아요(초록 점선 = 반 바퀴 돌려 가장 낮을 때).", "s", "start", px=True)
    lx = 20
    for key, nm in (("shelf", "축 받침·막대 안내"), ("disk", "경사 원판"), ("rod", "막대")):
        fill, line = COL[key]
        f.raw(f'<rect x="{lx}" y="62" width="14" height="11" fill="{fill}" stroke="{line}" stroke-width="1"/>')
        f.text(lx + 19, 71, nm, "s", "start", px=True)
        lx += 40 + 11 * len(nm)
    S, mv = _scene(TH_FIG)
    low = rod_asm(stroke_ends()[0])
    # ── 앞에서 ──
    f.at(440, 640, 3.0)
    f.text(440, 102, "앞에서 본 모습", "t", px=True)
    f.board(cols=("D", "Q"), rows=(1, 15))
    _draw(f, S, mv, _front, ["shelf", "skAx", "disk", "knob", "rod", "coins"])
    fill, line = COL["guide"]
    gfr = _front(S["guide"])
    f.path(gfr, fill, "none", 0, 0.8)
    f.path(gfr, "none", line, 1.1)
    f.path(_front(low), "none", "#15803d", 1.0, dash="4 3")
    for nm in SH_HOLES + GD_HOLES:
        hx, hy = K.hole(nm)
        f.skewer_end(hx, hy, nm, dy=-9.5)
    yr = (GY1 + GY0) / 2
    f.label(-32, YP - 6.5, -85, YP + 25, "경사 원판(14° 기움)", "end", "s")
    f.label(XS - 4, (HUB_Y0 + YP) / 2 - 8, -85, YP - 15, "허브(축 꼬치 둘레를 돌아요)", "end", "s")
    f.label(XS - 12, SH_Y1 - 3, -85, SH_Y0 + 1, "축 받침(선반)", "end", "s")
    f.label(XR + 3, KNOB_LOW + 6, 64, KNOB_LOW - 2, "손잡이 꼬치(아래로 늘어져요)", "start", "s")
    f.label(XR + 3, stroke_ends()[1] - 2, 64, YP + 8, "막대 둥근 끝", "start", "s")
    f.label(G_PL_X1 - 1, GY1 - 6, 64, GY1 - 6, "막대 안내", "start", "s")
    f.label(XR + 6, GY1 + 33, 64, GY1 + 25, f"100원 동전 {N_COIN}개", "start", "s")
    xa = XR + 21
    f.line(xa, stroke_ends()[0] - RT, xa, stroke_ends()[1] - RT, "arr", True, True)
    f.text(xa + 3, (stroke_ends()[0] + stroke_ends()[1]) / 2 - RT - 1.5, f"{STROKE_TXT} mm", "s", "start")
    # ── 왼쪽에서 ──
    f.at(800, 640, 3.0)
    f.text(860, 102, "왼쪽에서 본 모습 (왼쪽이 뒤판)", "t", px=True)
    f.path(box(-K.BOARD_T, K.BASE_TOP, 0.0, 173.0), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0.0, 66.0, K.BASE_TOP), "#e8d3b0", "#9a7b4f", 1.0)
    _draw(f, S, mv, _side, ["skAx", "shelf", "knob", "disk", "rod", "coins"])
    gs = _side(S["guide"])
    f.path(gs, fill, "none", 0, 0.8)
    f.path(gs, "none", line, 1.1)
    f.text(-3, -7, "뒤판", "s")
    f.label(ZA + 22, YP + 3, 52, YP + 15, "경사 원판", "start", "s")
    f.label(ZA + 4, (HUB_Y0 + YP) / 2, 52, (HUB_Y0 + YP) / 2 - 4, "허브", "start", "s")
    f.label(NOSE_Z1 - 2, (SH_Y0 + SH_Y1) / 2, 52, SH_Y0 - 4, "축 받침", "start", "s")
    f.label(STEM_Z1 - 1, yr, 52, GY1 + 6, "막대 안내", "start", "s")
    f.dimension(0, 2, ZA, 2, f"{ZA:g}", off=(0, -6))
    lines = [f"꼬치: {SK_SH} mm 2개는 {SH_HOLES[0]}·{SH_HOLES[1]}(축 받침 고정), {SK_AX} mm 는 세로 축(받침 선반에 세움), {KNOB_LEN} mm 는 손잡이, {SK_GD} mm 2개는 {GD_HOLES[0]}·{GD_HOLES[1]}(막대 안내 고정). 멈춤 고리는 안 써요.",
             f"손잡이로 원판을 돌리면 원판의 높은 쪽과 낮은 쪽이 막대 밑을 번갈아 지나가 막대가 한 바퀴에 한 번 {STROKE_TXT} mm 오르내려요(빨간 화살표).",
             "원판은 위에서 보아 어느 쪽으로 돌려도 돼요. 원판의 높은 쪽(손잡이 쪽)이 막대 밑에 올 때 막대가 가장 높아요. 옆에서 보면 기울어진 원판이 납작한 둥근 꼴로 보여요."]
    for i, ln in enumerate(lines):
        f.text(20, 730 + 19 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 경사 원판 캠 조립")


@lru_cache(None)
def stroke_ends():
    v = [contact(t)[0] for t in range(0, 360, 2)]
    return min(v), max(v)


def draw_parts():
    f = K.Fig(1000, 800)
    f.text(20, 28, f"{NO:03d} 경사 원판 캠 — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)
    side = lambda m: K.D.man_project(tf(m, [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]))
    # ── 경사 원판 ──
    dp = disk_print()
    bb = dp.bounding_box()
    cx_, cy_ = (bb[0] + bb[3]) / 2, (bb[1] + bb[4]) / 2
    dpc = dp.translate((-cx_, -cy_, 0))
    f.at(150, 250, 3.3)
    title(150, 80, "경사 원판: 뽑는 자세 위에서")
    f.printed(K.D.man_plan(dpc))
    sec = K.D.man_slice(dpc, TD + 4.0)
    f.path(sec, "#fed7aa", "#9a3412", 1.0)
    f.dimension(-RD, -RD - 5, RD, -RD - 5, f"지름 {2 * RD:g}", off=(0, 14))
    f.text(0, RD + 4, "허브(가운데)·손잡이 돋을(오른쪽) 단면", "s")
    f.at(430, 250, 3.3)
    title(430, 80, "옆모습 (캠 면이 바닥)")
    f.printed(side(dpc))
    f.dimension(-RD - 4, 0, -RD - 4, bb[5], f"{bb[5]:.1f}", off=(-20, 4))
    f.text(0, -6, f"캠 면(막대가 얹혀요), 두께 {TD:g}", "s")
    f.label(-3, bb[5] * 0.75, 14, bb[5] + 2, "허브", "start", "s")
    # ── 막대 ──
    rp = rod_print()
    rb = rp.bounding_box()
    f.at(680, 350, 2.9)
    title(690, 80, "막대: 옆모습 (머리가 바닥)")
    f.printed(side(rp))
    f.dimension(HEAD_HW + 4, 0, HEAD_HW + 4, rb[5], f"{rb[5]:.0f}", off=(20, 4))
    f.dimension(-HEAD_HW, -4, HEAD_HW, -4, f"{2 * HEAD_HW:g}", off=(0, 14))
    f.text(-HEAD_HW - 3, HEAD_H / 2, "동전 틈(바닥 쪽)", "s", "end")
    f.text(-7, rb[5] - 3, f"둥근 끝(지름 {ROD_D:g})", "s", "end")
    # ── 받침 ──
    shp = shelf_print()
    f.at(880, 330, 3.0)
    title(890, 80, "축 받침: 위에서")
    f.printed(K.D.man_plan(tf(shp, [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]])))
    f.dimension(SH_X0 - XS, -3, SH_X1 - XS, -3, f"{SH_X1 - SH_X0:g}", off=(0, 14))
    f.dimension(SH_X1 - XS + 3, 0, SH_X1 - XS + 3, NOSE_Z1, f"{NOSE_Z1:g}", off=(18, 4))
    f.label(0, ZA, 6, NOSE_Z1 + 8, "세로 축 구멍", "middle", "s")
    f.text(0, -16, "아래가 뒤판에 닿는 면", "s")
    # ── 안내 ──
    gp = guide_print()
    f.at(250, 640, 3.2)
    title(250, 450, "막대 안내: 위에서 (뽑는 자세)")
    f.printed(K.D.man_plan(gp))
    f.dimension(G_PL_X0 - XR, ZA + 3, G_PL_X1 - XR, ZA + 3, f"{G_PL_X1 - G_PL_X0:g}", off=(0, -10))
    f.text(0, ZA - STEM_Z1 - 7, f"막대 구멍 지름 {BORE_G:g}, 길이 {GY1 - GY0:g}", "s")
    f.label(CH_X1 - XR - 1, ZA - (CH_Z0 + CH_Z1) / 2, 26, 8, "속을 비운 창", "start", "s")
    f.at(680, 650, 3.2)
    title(680, 450, "막대 안내: 앞모습")
    fr = affinity.translate(_front(guide_asm()), -XR, -GY0)
    f.printed(fr)
    for nm in GD_HOLES:
        hx, hy = K.hole(nm)
        f.path(K.fit_hole(hx - XR, hy - GY0), "none", "#9a3412", 1.0, dash="2 2")
        f.text(hx - XR, hy - GY0 + 5.5, nm, "hn")
    f.dimension(G_PL_X1 - XR + 4, 0, G_PL_X1 - XR + 4, GY1 - GY0, f"{GY1 - GY0:g}", off=(20, 4))
    rows_ = [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {SK_SH} mm 2개({SH_HOLES[0]}·{SH_HOLES[1]}), {SK_AX} mm 1개(세로 축), {KNOB_LEN} mm 1개(손잡이), {SK_GD} mm 2개({GD_HOLES[0]}·{GD_HOLES[1]})",
             f"멈춤 고리: 안 써요. 더 살 것: 100원 동전 {N_COIN}개(막대 머리 틈에 세워 넣어요).",
             "뽑을 부품: 경사 원판, 축 받침, 막대 안내, 막대 각 1개. 모두 서포트 없이 뽑혀요."]
    for i, ln in enumerate(rows_):
        f.text(30, 730 + 19 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} 경사 원판 캠 부품")


TH_STEP = 180.0                   # 조립 단계 그림 자세(막대가 가장 낮아 머리가 뒤판 안에 들어요)


def draw_steps():
    S, mv = _scene(TH_STEP)
    fr = {k: _front(v) for k, v in list(S.items()) + list(mv.items()) if k not in ("board", "base")}
    base = box(-77, 5.5, 57, K.BASE_TOP)
    o1 = [base, fr["shelf"]]
    o2 = o1 + [fr["skAx"]]
    o3 = o2 + [fr["disk"], fr["knob"]]
    o4 = o3 + [fr["guide"]]
    o5 = o4 + [fr["rod"], fr["coins"]]
    xa = XR + 22
    steps = [
        dict(cap=f"축 받침을 뒤판에 대고 {SK_SH} mm 꼬치 두 개를 뒤에서 {SH_HOLES[0]}·{SH_HOLES[1]} 로 받침 속까지 밀어 넣어요.",
             new=[fr["shelf"]], old=[base], sk=list(SH_HOLES)),
        dict(cap=f"{SK_AX} mm 꼬치를 선반 앞 끝 세로 구멍에 위에서 꽂아 아래 끝을 선반 아랫면에 맞춰요(세로 축).",
             new=[fr["skAx"]], old=o1, sk_old=list(SH_HOLES), arrows=[(XS + 12, AX_TOP + 25, XS + 12, AX_TOP + 5)]),
        dict(cap=f"경사 원판을 세로 축에 위에서 내려 끼우고, 원판을 눌러 잡은 채 {KNOB_LEN} mm 손잡이 꼬치를 돋을 구멍에 아래에서 {GRIP_K:g} mm 꼭 끼일 때까지 밀어 넣어요.",
             new=[fr["disk"], fr["knob"]], old=o2, sk_old=list(SH_HOLES), arrows=[(XS, YP + 32, XS, YP + 10)]),
        dict(cap=f"막대 안내를 뒤판에 대고 {SK_GD} mm 꼬치 두 개를 뒤에서 {GD_HOLES[0]}·{GD_HOLES[1]} 로 밀어 넣어요.",
             new=[fr["guide"]], old=o3, sk=list(GD_HOLES), sk_old=list(SH_HOLES)),
        dict(cap=f"막대를 둥근 끝이 아래로 가게 안내 구멍에 위에서 넣어 원판에 얹고, 머리 틈에 100원 동전 {N_COIN}개를 세워 넣어요.",
             new=[fr["rod"], fr["coins"]], old=o4, sk_old=list(SH_HOLES + GD_HOLES), arrows=[(xa, GY1 + 30, xa, GY1 + 12)]),
        dict(cap=f"손잡이로 원판을 돌려요. 막대가 한 바퀴에 한 번 {STROKE_TXT} mm 오르내려요.",
             old=o5, sk_old=list(SH_HOLES + GD_HOLES), arrows=[(xa, YP + 12, xa, YP + 26), (xa, YP + 26, xa, YP + 12)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 경사 원판 캠 — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("D", "P"), rows=(1, 15), turn=0, per_row=3, pw=300,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 막대가 가장 낮은 자세로 그렸어요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각(조립 좌표, 그림 자세 = 원판의 높은 쪽이 막대 밑)."""
    S, mv = _scene(TH_FIG)
    return dict(
        turn=0,
        view=dict(az=-30, el=22, zoom=1.5),
        steps=[
            dict(text=f"무대를 세워 둬요. 꼬치를 잘라요: {SK_SH} mm 2개, {SK_AX} mm 1개, {KNOB_LEN} mm 1개, {SK_GD} mm 2개. "
                      "이번에는 세로 축 위의 기울어진 원판이 돌면서, 그 위에 얹힌 막대를 오르내리게 해요(경사 원판 캠).", add=[]),
            dict(text=f"축 받침의 넓은 면을 뒤판 앞면에 대고 고정 구멍을 {SH_HOLES[0]}·{SH_HOLES[1]} 에 맞춰요. {SK_SH} mm 꼬치 두 개를 뒤판 뒤에서 받침 속까지 밀어 넣어요.",
                 add=[dict(kind="print", file="095-shelf.stl", solid=S["shelf"])]
                 + [dict(kind="skewer", len=SK_SH, at=nm, solid=S["sk" + nm]) for nm in SH_HOLES]),
            dict(text=f"{SK_AX} mm 꼬치를 받침 선반 앞 끝의 세로 구멍에 위에서 꽂아, 꼬치 아래 끝이 선반 아랫면과 맞을 때까지 밀어요. 이 꼬치가 세로 축이에요(돌지 않아요).",
                 add=[dict(kind="skewer", len=SK_AX, solid=S["skAx"])]),
            dict(text="경사 원판의 허브(가운데 통)를 세로 축 꼬치에 맞춰 위에서 내려 끼워요. 허브 아랫면이 선반 위에 얹혀요.",
                 add=[dict(kind="print", file="095-disk.stl", solid=mv["disk"])]),
            dict(text=f"다른 손으로 원판을 눌러 잡고, 원판 테 밑 돋을(볼록한 곳)에 {KNOB_LEN} mm 꼬치를 아래에서 {GRIP_K:g} mm 가 꼭 끼일 때까지 밀어 넣어 손잡이를 만들어요. 접착제는 필요 없어요.",
                 add=[dict(kind="skewer", len=KNOB_LEN, solid=mv["knob"])]),
            dict(text=f"막대 안내를 뒤판에 대고 고정 구멍을 {GD_HOLES[0]}·{GD_HOLES[1]} 에 맞춰요. {SK_GD} mm 꼬치 두 개를 뒤판 뒤에서 안내 속까지 밀어 넣어요. 안내는 원판 위로 조금 떠 있어요.",
                 add=[dict(kind="print", file="095-guide.stl", solid=S["guide"])]
                 + [dict(kind="skewer", len=SK_GD, at=nm, solid=S["sk" + nm]) for nm in GD_HOLES]),
            dict(text=f"막대를 둥근 끝이 아래로 가게 들고 안내의 세로 구멍에 위에서 넣어 원판 윗면에 얹어요. 머리의 틈에 100원 동전 {N_COIN}개를 나란히 세워 넣어요.",
                 add=[dict(kind="print", file="095-rod.stl", solid=mv["rod"])],
                 extra=[dict(kind="buy", label="100원 동전", n=N_COIN)]),
            dict(text=f"손잡이를 잡고 원판을 돌려요. 원판의 높은 쪽이 막대 밑에 오면 막대가 가장 높고, 반 바퀴 더 돌리면 {STROKE_TXT} mm 내려와요. 거꾸로 돌려도 똑같이 오르내려요.", add=[]),
        ],
    )
