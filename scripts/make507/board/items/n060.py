# 060 벨트 두 단 속도 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m060.ts, 설계표 docs/mm507-sheets/060.md 를 참고.
# 위 축의 「돌림 통」(큰 통 + 작은 통, 손잡이 팔 달림)을 돌리면, 고무줄 두 줄(큰 통 고무줄·작은 통 고무줄)이 아래 축을 돌려요.
# 아래 축에는 같은 크기 풀리 넷이 있어요(뒤판 쪽부터 1~4칸). 1칸과 4칸은 「출력 풀리」로, 긴 대롱으로 이어져 한 몸으로 돌아요.
# 2칸과 3칸은 「헐거운 풀리」로, 그 대롱 위에서 따로 돌아요(고무줄이 걸려도 출력 축에 힘을 안 줘요).
# 돌림 통의 큰 통 홈은 1·2칸, 작은 통 홈은 3·4칸 자리예요. 고무줄 둘을 함께 한 칸 옮기면 속도가 바뀌어요.
#   느린 자리: 큰 통 고무줄은 2칸(헐거운 풀리, 헛돎), 작은 통 고무줄은 4칸(출력 풀리) → 출력은 돌림 통의 약 0.57배.
#   빠른 자리: 큰 통 고무줄은 1칸(출력 풀리), 작은 통 고무줄은 3칸(헐거운 풀리, 헛돎) → 출력은 돌림 통과 같은 1배.
# 꼬치는 돌지 않아서, 함께 돌아야 하는 것은 한 몸(돌림 통, 출력 풀리 뒤쪽 + 긴 대롱)으로 뽑고 육각 돌기로 앞쪽 부품(손잡이 팔, 출력 풀리 앞쪽)을 물려요.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z = 뒤판 앞면에서 앞으로 잰 거리(앞면 = 0, 뒤판은 −6~0).
import math

import manifold3d as mf
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 60
NAME = "벨트 두 단 속도"
MODEL = "m060"

# ═════════════════ 자리 ═════════════════
H_U, H_L = "K12", "K4"                         # 위 축(돌림 통)·아래 축(출력)
XU, YU = K.hole(H_U)                           # (0, 130) ← 모델 y 142.5
XL, YL = K.hole(H_L)                           # (0, 50)  ← 모델 y 65
DIST = YU - YL                                 # 80 (3D 모델 77.5)
MODEL_DIST = 77.5

# ═════════════════ 풀리·홈(둥근 고무줄, 45° 옆면이라 받침 없이 뽑힘) ═════════════════
BAND_D = 2.0                                   # 둥근 고무줄 굵기(1.5~2.0 mm 가능)
BAND_D_RANGE = (1.5, 2.0)
GW = 1.0                                       # 홈 바닥 폭
DEPTH = 2.2                                    # 홈 깊이
FL_T = 2.0                                     # 홈 양옆 날 두께
INLET = GW + 2 * DEPTH                         # 홈 입구 5.4
W = INLET + 2 * FL_T                           # 풀리 두께 9.4
GAP = 0.5                                      # 풀리 사이 틈
PITCH = W + GAP                                # 한 칸 = 9.9 mm
R_BIG = 21.0                                   # 아래 풀리 넷·큰 통 바깥 반지름(3D 모델 21)
R_SMALL = 12.6                                 # 작은 통 바깥 반지름(3D 모델 12)
Z_BACK = 0.5                                   # 맨 뒤 부품 뒷면(뒤판에서 0.5 띄움)
Z_FRONT = Z_BACK + 4 * W + 3 * GAP             # 39.6: 풀리 줄 맨 앞 면
ZG = [Z_BACK + W / 2 + k * PITCH for k in range(4)]   # 1~4칸 홈 가운데 면: 5.2, 15.1, 25.0, 34.9
K_OUT = (0, 3)                                 # 출력 풀리 칸(0 = 1칸, 3 = 4칸)
K_LOOSE = (1, 2)                               # 헐거운 풀리 칸
K_BIG = (0, 1)                                 # 큰 통 홈 칸
K_SMALL = (2, 3)                               # 작은 통 홈 칸
SLOW = dict(big=1, small=3)                    # 느린 자리: 큰 통 고무줄 2칸, 작은 통 고무줄 4칸
FAST = dict(big=0, small=2)                    # 빠른 자리: 큰 통 고무줄 1칸, 작은 통 고무줄 3칸
SPOKE_W = 3.0
WIN_OUT = R_BIG - DEPTH - 2.5                  # 바퀴살 창 바깥 반지름 16.3(홈 바닥 밑 살 2.5)


def seat(ro, d=BAND_D):
    """V 홈에 얹힌 둥근 고무줄 가운데 반지름"""
    return ro - DEPTH - GW / 2 + d / 2 * math.sqrt(2)


RHO_B, RHO_S = seat(R_BIG), seat(R_SMALL)
RATIO_SLOW = RHO_S / RHO_B                     # 지름 비(작은 통 : 큰 풀리)
RATIO_FAST = 1.0

# ═════════════════ 대롱·육각 ═════════════════
SLV_D = 11.6                                   # 출력 대롱 바깥 지름(헐거운 풀리가 도는 곳)
BORE_D = 12.4                                  # 헐거운 풀리 가운데 구멍(대롱보다 한쪽 0.4 mm 헐겁게)
HEX_T = 10.0                                   # 육각 돌기(마주 보는 변 사이)
HEX_S = 10.4                                   # 육각 구멍
HEX_R_T = HEX_T / 2 / math.cos(math.pi / 6)    # 육각 돌기 꼭짓점 반지름(5.77)
HEX_R_S = HEX_S / 2 / math.cos(math.pi / 6)
ARM_R, ARM_W, ARM_T = 19.0, 10.0, 5.0          # 손잡이 팔: 축에서 꼬치 구멍까지 19 mm
ARM_HUB = 8.5
HANDLE_LEN = 20
ARM_Z0, ARM_Z1 = Z_FRONT, Z_FRONT + ARM_T      # 39.6 ~ 44.6
KNOB_Z0, KNOB_Z1 = ARM_Z0, ARM_Z0 + HANDLE_LEN # 손잡이 꼬치 뒤끝 = 팔 뒷면, 앞끝 59.6
RING_T = 2.0
RING_L_Z = Z_FRONT + 0.5                       # 아래 축 앞 고리
RING_U_Z = ARM_Z1 + 0.5                        # 위 축 앞 고리
SK_BACK = -K.BOARD_T
SK_L_LEN, SK_U_LEN = 50, 55                    # 아래·위 축 꼬치
POCKET_IN, POCKET_Z = 7.5, 15.6                # 큰 통 뒤쪽 속 파기(가운데 대롱 바깥 반지름, 깊이)
NOTCH_W, NOTCH_Z = 3.0, 1.8                    # 출력 풀리 앞쪽 표시 홈 폭·깊이

# ═════════════════ 고무줄·힘(짐작) ═════════════════
BAND_NAT = dict(big=250.0, small=230.0)        # 사 오는 고무줄 둘레(편 길이 × 2): 큰 통 쪽 약 25 cm, 작은 통 쪽 약 23 cm
EA_BAND = 5.0                                  # 둥근 고무줄 Ø2 가 100% 늘어날 때의 힘 N(10% 늘어나면 0.5 N 쯤)
MU_B = 0.4                                     # 고무줄 ↔ 풀리 마찰계수(낮게)
MU_J = 0.35                                    # 꼬치 ↔ 출력 구멍 마찰계수
E_BAMBOO = 10000.0                             # 대나무 꼬치 휨 탄성(N/mm²) 짐작
S_BAMBOO = 40.0                                # 꼬치가 부러지기 시작하는 휨 힘(N/mm²) 짐작
EXTRA_HOP = 1.25                               # 고무줄을 옮길 때 잠깐 더 늘어나는 정도(짐작)
BASE_TOP = K.BASE_TOP
DEG = math.pi / 180


# ═════════════════ 도우미 ═════════════════
def rev(pts, seg=160):
    return mf.Manifold.revolve(mf.CrossSection([[tuple(p) for p in pts]]), seg)


def vol(m):
    return float(m.volume())


def rod(x, y, z0, z1, d=None, seg=48):
    return mf.Manifold.cylinder(z1 - z0, (d or K.SKEWER_D) / 2, circular_segments=seg).translate((x, y, z0))


def ring_m(x, y, z0, t):
    return (mf.Manifold.cylinder(t, K.RING_OD / 2, circular_segments=48)
            - mf.Manifold.cylinder(t + 2.0, K.RING_D / 2, circular_segments=48).translate((0, 0, -1.0))).translate((x, y, z0))


def hull_line(pts, r, seg=12):
    """점 목록을 지나는 굵기 2r 인 관(공 이어 붙이기)"""
    m = None
    balls = [mf.Manifold.sphere(r, seg).translate(tuple(p)) for p in pts]
    for a, b in zip(balls, balls[1:]):
        c = mf.Manifold.batch_hull([a, b])
        m = c if m is None else m + c
    return m


def groove(pts, ro, zc):
    """풀리 테두리 한 칸: 날 → 45° 홈 → 바닥 → 45° 홈 → 날(홈 가운데 면 zc)"""
    pts += [(ro, zc - INLET / 2), (ro - DEPTH, zc - GW / 2), (ro - DEPTH, zc + GW / 2), (ro, zc + INLET / 2)]


# ═════════════════ 고무줄 경로 ═════════════════
def belt_geo(r_up, r_lo):
    """열린 벨트: (곧은 줄 기울기 각, 둘레, 위 풀리 감긴 각, 아래 풀리 감긴 각) — 위 풀리가 작거나 같다"""
    a = math.asin((r_lo - r_up) / DIST)
    L = 2 * math.sqrt(DIST ** 2 - (r_lo - r_up) ** 2) + r_up * (math.pi - 2 * a) + r_lo * (math.pi + 2 * a)
    return a, L, math.pi - 2 * a, math.pi + 2 * a


BELTS = dict(big=belt_geo(RHO_B, RHO_B), small=belt_geo(RHO_S, RHO_B))
RADII = dict(big=(RHO_B, RHO_B), small=(RHO_S, RHO_B))


def band_pts(which, z, n=36):
    """고무줄 가운데 선(닫힌 고리): 위 풀리 위쪽 호 → 왼쪽 곧은 줄 → 아래 풀리 아래쪽 호 → 오른쪽 곧은 줄"""
    r_up, r_lo = RADII[which]
    a = BELTS[which][0]
    pts = []
    for i in range(n + 1):
        t = a + (math.pi - 2 * a) * i / n
        pts.append((XU + r_up * math.cos(t), YU + r_up * math.sin(t), z))
    for i in range(n + 1):
        t = (math.pi - a) + (math.pi + 2 * a) * i / n
        pts.append((XL + r_lo * math.cos(t), YL + r_lo * math.sin(t), z))
    return pts + [pts[0]]


def band_xy(which):
    return [(x, y) for x, y, _ in band_pts(which, 0.0)]


def tension(which):
    return EA_BAND * stretch(which)


def stretch(which):
    return BELTS[which][1] / BAND_NAT[which] - 1.0


# ═════════════════ 모양 ═════════════════
def face(ro, win_in, spokes, deg0, hole):
    """풀리 앞모습(바퀴 + 바퀴살 창), 가운데 = 원점"""
    disc = Point(0, 0).buffer(ro, 96)
    sp = unary_union([affinity.rotate(box(0, -SPOKE_W / 2, WIN_OUT + 1, SPOKE_W / 2), deg0 + 360.0 * k / spokes, (0, 0)) for k in range(spokes)])
    ring = Point(0, 0).buffer(WIN_OUT, 96).difference(Point(0, 0).buffer(win_in, 96))
    return disc.difference(ring.difference(sp)).difference(hole)


def windows(win_in, spokes, deg0):
    sp = unary_union([affinity.rotate(box(0, -SPOKE_W / 2, WIN_OUT + 1, SPOKE_W / 2), deg0 + 360.0 * k / spokes, (0, 0)) for k in range(spokes)])
    return Point(0, 0).buffer(WIN_OUT, 96).difference(Point(0, 0).buffer(win_in, 96)).difference(sp)


WIN_IN_OUT_BACK, WIN_IN_LOOSE, WIN_IN_OUT_FRONT = 7.5, 8.8, 8.7
DEG_OUT, DEG_LOOSE = 90.0, 45.0
SP_OUT, SP_LOOSE = 3, 4


def pulley_body(ro):
    """홈 하나인 풀리 몸통(뒷면이 바닥 z=0)"""
    zc = W / 2
    pts = [(0, 0), (ro, 0), (ro, FL_T), (ro - DEPTH, zc - GW / 2), (ro - DEPTH, zc + GW / 2), (ro, W - FL_T), (ro, W), (0, W)]
    return rev(pts)


def out_back():
    """출력 풀리 뒤쪽(1칸) + 긴 대롱 + 앞 끝 육각 돌기(한 몸). 뒷면이 바닥"""
    m = pulley_body(R_BIG) - K.prism(windows(WIN_IN_OUT_BACK, SP_OUT, DEG_OUT), -1, W + 1)
    z_hex = 3 * PITCH
    m = m + K.prism(Point(0, 0).buffer(SLV_D / 2, 64), W - 0.01, z_hex)
    m = m + K.prism(K.hex_shape(0, 0, HEX_T), z_hex - 0.5, z_hex + W)
    return m - K.prism(K.turn_hole(), -1, z_hex + W + 1)


def out_front():
    """출력 풀리 앞쪽(4칸): 육각 구멍 + 표시 홈(앞 날 위쪽)"""
    m = pulley_body(R_BIG) - K.prism(windows(WIN_IN_OUT_FRONT, SP_OUT, DEG_OUT), -1, W + 1)
    m = m - K.prism(K.hex_shape(0, 0, HEX_S), -1, W + 1)
    return m - K.prism(box(-NOTCH_W / 2, R_BIG - 2.0, NOTCH_W / 2, R_BIG + 2.0), W - NOTCH_Z, W + 1)


def loose():
    """헐거운 풀리(2·3칸): 대롱 위에서 헐겁게 도는 풀리"""
    m = pulley_body(R_BIG) - K.prism(windows(WIN_IN_LOOSE, SP_LOOSE, DEG_LOOSE), -1, W + 1)
    return m - K.prism(Point(0, 0).buffer(BORE_D / 2, 64), -1, W + 1)


Z_BIG_END = 2 * W + GAP                        # 돌림 통 큰 통 구간 끝(뒷면에서 19.3)
Z_DRUM = 4 * W + 3 * GAP                       # 돌림 통 몸통 길이 39.1


def drum_profile():
    pts = [(0, 0), (R_BIG, 0)]
    for k in K_BIG:
        groove(pts, R_BIG, W / 2 + k * PITCH)
    pts += [(R_BIG, Z_BIG_END), (R_SMALL, Z_BIG_END)]
    for k in K_SMALL:
        groove(pts, R_SMALL, W / 2 + k * PITCH)
    pts += [(R_SMALL, Z_DRUM), (0, Z_DRUM)]
    return pts


def drum():
    """돌림 통(큰 통 + 작은 통 한 몸) + 앞 끝 육각 돌기. 뒷면이 바닥, 큰 통 뒤쪽은 속을 파요"""
    m = rev(drum_profile())
    ribs = unary_union([affinity.rotate(box(0, -SPOKE_W / 2, WIN_OUT + 1, SPOKE_W / 2), 90.0 + 120.0 * k, (0, 0)) for k in range(3)])
    pocket = Point(0, 0).buffer(WIN_OUT, 96).difference(Point(0, 0).buffer(POCKET_IN, 96)).difference(ribs)
    m = m - K.prism(pocket, -1, POCKET_Z)
    m = m + K.prism(K.hex_shape(0, 0, HEX_T), Z_DRUM - 0.01, Z_DRUM + ARM_T)
    return m - K.prism(K.turn_hole(), -1, Z_DRUM + ARM_T + 1)


def arm_plan():
    bar = LineString([(0, 0), (0, ARM_R)]).buffer(ARM_W / 2, 48)
    return unary_union([Point(0, 0).buffer(ARM_HUB, 64), bar]).difference(K.hex_shape(0, 0, HEX_S)).difference(K.fit_hole(0, ARM_R))


def arm():
    """손잡이 팔(눕혀 뽑는 판 5 mm)"""
    return K.prism(arm_plan(), 0, ARM_T)


# 옆모습 그림용 겉모양
def out_back_profile():
    zc = W / 2
    pts = [(0, 0), (R_BIG, 0)]
    groove(pts, R_BIG, zc)
    pts += [(R_BIG, W), (SLV_D / 2, W), (SLV_D / 2, 3 * PITCH), (HEX_T / 2, 3 * PITCH), (HEX_T / 2, 3 * PITCH + W), (0, 3 * PITCH + W)]
    return pts


def pulley_profile(ro=R_BIG):
    pts = [(0, 0), (ro, 0)]
    groove(pts, ro, W / 2)
    pts += [(ro, W), (0, W)]
    return pts


def side_poly(pts, z0=0.0, dz=0.0):
    """(반지름, z) 겉모양 → 옆에서 본 모양(가로 z, 세로 반지름, 위아래 대칭)"""
    p = Polygon([(z + z0, r) for r, z in pts])
    return unary_union([p, affinity.scale(p, 1, -1, origin=(0, 0))])


# ═════════════════ 부품·꼬치·고리 ═════════════════
PARTS = [
    dict(file="060-drum.stl", label="돌림 통(큰 통 + 작은 통 한 몸, 앞 끝 육각 돌기)", count=1, make=drum,
         pose="뒷면(큰 통 쪽)을 바닥에 놓고 서서 뽑아요. 받침 필요 없음(홈이 45°)"),
    dict(file="060-arm.stl", label="손잡이 팔(육각 구멍 + 꼬치 구멍)", count=1, make=arm, pose="판을 눕혀서 뽑아요"),
    dict(file="060-out-back.stl", label="출력 풀리 뒤쪽(긴 대롱 + 육각 돌기 한 몸)", count=1, make=out_back,
         pose="풀리 뒷면을 바닥에 놓고 대롱이 위로 서게 뽑아요. 받침 필요 없음(홈이 45°)"),
    dict(file="060-out-front.stl", label="출력 풀리 앞쪽(육각 구멍, 표시 홈 달림)", count=1, make=out_front, pose="뒷면을 바닥에 놓고 뽑아요. 받침 필요 없음"),
    dict(file="060-loose.stl", label="헐거운 풀리(같은 모양 2개)", count=2, make=loose, pose="뒷면을 바닥에 놓고 뽑아요. 받침 필요 없음"),
]
SKEWERS = [
    dict(len=SK_L_LEN, count=1, use="아래 축(뒤판 구멍에 꼭 끼움): 출력 풀리·헐거운 풀리를 끼워요", at=[H_L]),
    dict(len=SK_U_LEN, count=1, use="위 축(뒤판 구멍에 꼭 끼움): 돌림 통을 끼워요", at=[H_U]),
    dict(len=HANDLE_LEN, count=1, use="손잡이(팔 끝 구멍에 꽂음)", at=[]),
]
RINGS = {2: 2, 4: 0}
BUY = [("둥근 고무줄(굵기 1.5~2 mm): 큰 통 쪽 — 한 바퀴 둘레 약 25 cm(늘이지 않고 납작하게 놓으면 길이 약 12.5 cm)", "1개"),
       ("둥근 고무줄(굵기 1.5~2 mm): 작은 통 쪽 — 한 바퀴 둘레 약 23 cm(늘이지 않고 납작하게 놓으면 길이 약 11.5 cm)", "1개")]

GUIDE = dict(
    principle="위 축의 돌림 통은 큰 통과 작은 통이 한 몸이에요. 아래 축에는 같은 크기 풀리 넷이 나란히 있어요. 바깥 둘(출력 풀리)은 긴 대롱(속이 빈 긴 기둥)으로 이어져 한 몸으로 돌고, "
              "안쪽 둘(헐거운 풀리)은 그 대롱 위에서 따로 헐겁게 돌아서 고무줄이 걸려도 출력에 힘을 안 줘요. "
              "고무줄 두 줄을 함께 한 칸씩 옮기면 속도가 바뀌어요. 느린 자리에서는 큰 통 고무줄이 헐거운 풀리 위에서 헛돌고, 작은 통 고무줄이 출력 풀리를 돌려요. "
              f"작은 통은 출력 풀리보다 지름이 작아서, 돌림 통이 한 바퀴 돌 때 출력 풀리는 약 {RATIO_SLOW:.2f}바퀴만 돌아 느려져요. 빠른 자리에서는 큰 통 고무줄이 출력 풀리를 돌려요. 큰 통과 풀리는 지름이 같아서 돌림 통이 한 바퀴 돌 때 출력 풀리도 1바퀴 돌아요. "
              f"그래서 빠른 자리가 느린 자리보다 약 {RATIO_FAST / RATIO_SLOW:.2f}배 빨라요.",
    steps=[
        f"꼬치를 {SK_L_LEN} mm 1개, {SK_U_LEN} mm 1개, {HANDLE_LEN} mm 1개로 잘라요. 자른 끝은 사포로 다듬어요.",
        f"아래 축: {H_L} 구멍에 {SK_L_LEN} mm 꼬치를 뒤판 뒷면과 끝이 같게 꼭 끼워요. 출력 풀리 뒤쪽(긴 대롱이 달린 것)을 대롱이 앞으로 오게 끼워 뒤판 쪽에 붙여요. "
        "그 위에 헐거운 풀리 둘을 차례로 끼워요. 손으로 돌려서 헐거운 풀리가 대롱 위에서 따로 도는지 봐요.",
        "출력 풀리 앞쪽(표시 홈이 달린 것)을 표시 홈이 위로 오게 대롱 끝의 육각 돌기(여섯 모가 난 짧은 기둥)에 끝까지 눌러 끼워요. 그 앞에서 2 mm 고리를 꼬치에 눌러 끼워요. "
        "이제 앞뒤 출력 풀리가 함께 돌고, 헐거운 풀리 둘은 따로 돌아요.",
        f"위 축: {H_U} 구멍에 {SK_U_LEN} mm 꼬치를 뒤판 뒷면과 끝이 같게 꼭 끼워요. 돌림 통을 큰 통이 뒤판 쪽으로 오게 끼워요. "
        "육각 돌기가 앞으로 나와요.",
        f"손잡이 팔을 돌림 통 앞 끝 육각 돌기에 끝까지 눌러 끼우고, 그 앞에서 2 mm 고리를 눌러 끼워요. 팔 끝 구멍에 {HANDLE_LEN} mm 꼬치를 앞에서 꽂아 뒤끝이 팔 뒷면과 같아지게 해요.",
        "느린 자리로 고무줄을 걸어요. 고무줄은 늘려서 손잡이 팔 위로 넘긴 다음 뒤판 쪽으로 밀어 내려요. 풀리 줄은 뒤판에서 앞으로 1칸·2칸·3칸·4칸이라고 불러요. "
        "큰 통 고무줄(둘레가 긴 쪽)은 돌림 통의 2칸 홈과 아래 축의 2칸 풀리(헐거운 풀리) 홈에 걸어요. "
        "작은 통 고무줄은 돌림 통의 4칸 홈(맨 앞)과 아래 축의 4칸 풀리(출력 풀리 앞쪽) 홈에 걸어요. 두 줄이 꼬이지 않게 해요.",
        "손잡이를 돌려 봐요. 출력 풀리 앞쪽의 표시 홈이 천천히 돌아요. 다음에 손잡이를 멈추고 고무줄 두 줄을 한 칸씩 뒤판 쪽으로 옮겨요. "
        "큰 통 고무줄은 2칸에서 1칸으로, 작은 통 고무줄은 4칸에서 3칸으로 가요. 한 줄씩 차례로, 먼저 위(돌림 통) 쪽을 손가락으로 홈 사이 마루 위로 들어 옮기고, 이어서 아래 풀리 쪽도 같은 칸으로 옮겨요. "
        "두 줄이 모두 한 칸 뒤로 가면 표시 홈이 더 빨리 돌아요. 다시 앞으로 한 칸씩 옮기면 느린 자리로 돌아와요.",
    ],
    ask=[
        "느린 자리에서 큰 통 고무줄은 왜 헐거운 풀리만 돌리고 출력 축은 못 돌릴까요? 큰 통 고무줄이 건 헐거운 풀리는 돌림 통과 같은 빠르기로 도는데, 출력 풀리는 왜 더 느리게 돌까요?",
        f"작은 통에서 고무줄이 앉는 자리의 지름이 큰 풀리의 약 {RATIO_SLOW:.2f}배라면, 돌림 통을 10바퀴 돌릴 때 출력 풀리는 느린 자리에서 몇 바퀴, 빠른 자리에서 몇 바퀴 돌까요?",
    ],
    simplify=[
        "3D 모델은 축이 뒤판과 나란한 가로이고 고무줄이 세로로 서 있어요. 여기서는 꼬치가 뒤판에서 앞으로 나오니까 축이 앞뒤 방향이고, 고무줄은 앞에서 본 면 위에 서 있어요. 원리는 같아요.",
        "3D 모델은 고무줄 두 줄이 저절로 옆으로 한 칸 옮겨 가요. 여기서는 손으로 두 줄을 한 칸씩 옮겨요(한 칸 = 9.9 mm).",
        "3D 모델은 아래 축의 안쪽 둘이 고정, 바깥 둘이 헐거워요. 여기서는 바깥 둘(1칸·4칸)이 출력 풀리, 안쪽 둘(2칸·3칸)이 헐거운 풀리예요. "
        "출력 풀리의 표시 홈이 앞에서 보이게 하고, 출력 풀리 둘을 긴 대롱 하나로 이으려고 순서를 바꿨어요. 칸마다 같은 크기라서 속도는 같아요.",
        f"축 높이를 구멍 격자에 맞췄어요. 위 축은 12.5 mm 내린 {H_U}, 아래 축은 15 mm 내린 {H_L}이고, 두 축 사이는 {MODEL_DIST:g} mm 에서 {DIST:g} mm 가 됐어요.",
        f"작은 통 반지름을 12 mm 에서 {R_SMALL:g} mm 로 조금 키웠어요. 둥근 고무줄이 앉는 반지름의 비가 책의 약 0.57 이 되게 맞춘 거예요(고무줄 앉는 반지름 {RHO_S:.1f} 대 {RHO_B:.1f} mm).",
        "평벨트 대신 둥근 고무줄이라서 풀리마다 홈을 팠어요(깊이 2.2 mm, 옆면 45°). 풀리 폭과 통 사이 틈은 꼬치 길이를 줄이려고 줄였어요(풀리 9.4 mm). 3D 모델의 받침 블록은 뒤판 구멍과 꼬치로 바꿨어요.",
    ],
    note="풀리는 모두 뒷면을 바닥에 놓고 서서 뽑아요(홈이 45°라 받침이 필요 없어요). 채움은 20% 이상, 벽은 3겹 이상. 육각 돌기와 구멍이 너무 꽉 끼면 구멍 안쪽을 사포로 살짝 문질러요. "
         "고무줄이 헛돌면 풀리 홈 바닥을 사포로 문질러요. 출력 풀리 앞쪽의 표시 홈에 마커로 색을 칠해 두면 도는 빠르기가 잘 보여요.",
)


# ═════════════════ 조립 상태(겹침 검사·입체 그림용) ═════════════════
def state(arm_deg=0.0):
    """모든 조각(이름 → 입체)"""
    s = {}
    s["아래꼬치"] = rod(XL, YL, SK_BACK, SK_BACK + SK_L_LEN)
    s["위꼬치"] = rod(XU, YU, SK_BACK, SK_BACK + SK_U_LEN)
    s["출력뒤"] = out_back().translate((XL, YL, Z_BACK))
    s["헐거운1"] = loose().translate((XL, YL, Z_BACK + PITCH))
    s["헐거운2"] = loose().translate((XL, YL, Z_BACK + 2 * PITCH))
    s["출력앞"] = out_front().translate((XL, YL, Z_BACK + 3 * PITCH))
    s["아래고리"] = ring_m(XL, YL, RING_L_Z, RING_T)
    s["돌림통"] = drum().rotate((0, 0, arm_deg)).translate((XU, YU, Z_BACK))
    s["팔"] = arm().rotate((0, 0, arm_deg)).translate((XU, YU, ARM_Z0))
    a = math.radians(arm_deg + 90)
    s["손잡이꼬치"] = rod(XU + ARM_R * math.cos(a), YU + ARM_R * math.sin(a), KNOB_Z0, KNOB_Z1)
    s["위고리"] = ring_m(XU, YU, RING_U_Z, RING_T)
    return s


def band_solid(which, k, r=BAND_D / 2):
    return hull_line(band_pts(which, ZG[k]), r, 12)


# ═════════════════ 그림용 앞모습 ═════════════════
def f_out_back():
    return affinity.translate(face(R_BIG, WIN_IN_OUT_BACK, SP_OUT, DEG_OUT, K.turn_hole()), XL, YL)


def f_loose():
    return affinity.translate(face(R_BIG, WIN_IN_LOOSE, SP_LOOSE, DEG_LOOSE, Point(0, 0).buffer(BORE_D / 2, 64)), XL, YL)


def f_out_front():
    g = face(R_BIG, WIN_IN_OUT_FRONT, SP_OUT, DEG_OUT, K.hex_shape(0, 0, HEX_S))
    return affinity.translate(g, XL, YL)


def f_notch():
    return affinity.translate(box(-NOTCH_W / 2, R_BIG - 2.0, NOTCH_W / 2, R_BIG), XL, YL)


def f_drum_big():
    return affinity.translate(Point(0, 0).buffer(R_BIG, 96), XU, YU)


def f_drum_small():
    return affinity.translate(Point(0, 0).buffer(R_SMALL, 96).difference(K.turn_hole()), XU, YU)


def f_arm(deg=60.0):
    g = affinity.rotate(arm_plan(), deg - 90.0, origin=(0, 0))
    return affinity.translate(g, XU, YU)


def knob_xy(deg=60.0):
    return XU + ARM_R * math.cos(math.radians(deg)), YU + ARM_R * math.sin(math.radians(deg))


def band_geom(which, w=1.0):
    return LineString(band_xy(which)).buffer(w, 12)


# ═════════════════ 그림 ═════════════════
C_BIG, C_SMALL = "#b91c1c", "#15803d"
ARM_DEG = 55.0


def draw_assembly():
    f = K.Fig(1020, 1500)
    f.at(430, 820, 4.0)
    f.text(20, 26, f"{NO:03d} {NAME} — 뒤판 앞에서 본 모습(느린 자리)", "h", "start", px=True)
    f.text(20, 46, "주황 빗금 = 출력 부품, 빨간 선 = 큰 통 고무줄, 초록 선 = 작은 통 고무줄, 파란 이름 = 꼬치를 꽂는 구멍.", "s", "start", px=True)
    f.text(20, 62, "아래 풀리 넷은 같은 크기라서 앞에서는 한 개로 보여요(점선은 풀리 홈 바닥).", "s", "start", px=True)
    xa, ya, xb, yb = f.board(cols=("D", "R"), rows=(1, 15))
    f.path(box(xa, 0, xb, BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xa + 6, 2.4, "바닥판", "s", "start")
    # 돌림 통
    f.printed(f_drum_big(), 0.85)
    f.path(affinity.translate(Point(0, 0).buffer(R_BIG - DEPTH, 96), XU, YU), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.printed(f_drum_small(), 0.95)
    f.path(affinity.translate(Point(0, 0).buffer(R_SMALL - DEPTH, 96), XU, YU), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.printed(f_arm(ARM_DEG))
    # 아래 풀리 넷
    f.path(affinity.translate(Point(0, 0).buffer(R_BIG - DEPTH, 96), XL, YL), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.printed(f_out_front())
    f.path(f_notch(), "#fde68a", "#92400e", 1.0)
    # 고무줄(느린 자리)
    f.polyline(band_xy("big"), C_BIG, 2.2)
    f.polyline(band_xy("small"), C_SMALL, 2.2)
    # 꼬치 끝
    f.skewer_end(XU, YU, H_U, dy=-9.0)
    f.skewer_end(XL, YL, H_L, dy=-9.0)
    kx, ky = knob_xy(ARM_DEG)
    f.skewer_end(kx, ky, None, dy=0)
    # 움직임
    f.arc_arrow(XU, YU, R_BIG + 4.5, 160, 20)
    f.text(XU + 30, YU + 3, "손잡이를 시계 방향으로 돌려요", "s", "start")
    f.arc_arrow(XL, YL, R_BIG + 4.5, 160, 20)
    f.text(XL + 29, YL + 14, "출력 풀리도 같은 방향으로 돌아요", "s", "start")
    # 이름표
    f.label(XU - R_BIG * 0.72, YU + R_BIG * 0.72, -92, 150, "돌림 통(큰 통 + 작은 통 한 몸)", anchor="start")
    f.label(kx, ky, 46, 152, "손잡이 팔 + 꼬치 손잡이", anchor="start")
    f.label(XL + R_BIG * 0.7, YL - R_BIG * 0.7, 40, 18, "출력 풀리 앞쪽(따라 도는 쪽)", anchor="start")
    f.label(XL, YL + R_BIG - 1.0, -40, 75, "표시 홈", anchor="end")
    f.label(XU - RHO_B, 95, -90, 100, "큰 통 고무줄", anchor="start")
    f.label(XU + RHO_S + (RHO_B - RHO_S) * 0.45, 95, 40, 107, "작은 통 고무줄", anchor="start")
    f.text(XU + 38, 100.5, "(위는 좁고 아래는 넓어요)", "s", "start")
    # 옆모습
    sc = 5.6
    f.text(20, 905, "옆에서 본 모습(왼쪽이 뒤판, 가로 = 앞뒤, 세로 = 위아래). 고무줄 단면: 큰 통 고무줄 = 빨강, 작은 통 고무줄 = 초록", "t", "start", px=True)
    for side, (ox, title) in enumerate(((60, "위 축: 돌림 통 + 손잡이 팔"), (545, "아래 축: 출력 풀리 · 헐거운 풀리"))):
        f.at(ox + 6 * sc, 1120, sc)
        f.text(-6, 31.5, title, "s", "start")
        f.path(box(-K.BOARD_T, -27, 0, 27), "#e8d3b0", "#9a7b4f", 1.2)
        f.text(-3, -30.5, "뒤판", "s")
        if side == 0:
            hole_cut = box(0, -2.6, 60, 2.6)
            f.printed(side_poly(drum_profile(), Z_BACK).difference(hole_cut))
            f.printed(box(Z_BACK + Z_DRUM, -HEX_T / 2, ARM_Z1, HEX_T / 2).difference(hole_cut))
            f.printed(box(ARM_Z0, -ARM_HUB, ARM_Z1, ARM_R + ARM_W / 2).difference(hole_cut))
            f.path(box(KNOB_Z0, ARM_R - K.SKEWER_D / 2, KNOB_Z1, ARM_R + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
            f.printed(box(RING_U_Z, -5, RING_U_Z + RING_T, 5), 1.0, sw=0.9)
            f.path(box(SK_BACK, -2.6, SK_BACK + SK_U_LEN, 2.6), "#d9b47a", "#6b4f2a", 0.9, 0.55)
            f.text(Z_BACK + Z_BIG_END / 2, -R_BIG - 4, "큰 통(홈 2개)", "s")
            f.text(Z_BACK + Z_BIG_END + (Z_DRUM - Z_BIG_END) / 2 + 2, -R_BIG - 4, "작은 통(홈 2개)", "s")
            f.text(ARM_Z1 + 2, ARM_R + 9.0, f"손잡이 꼬치 {HANDLE_LEN}", "s", "start")
            f.text(ARM_Z0 + ARM_T / 2 + 4, -ARM_HUB - 4.2, "팔 5", "s")
            f.text(RING_U_Z + 1, -9, "고리 2", "s", "start")
            f.text(SK_BACK + SK_U_LEN - 3, 6.5, f"꼬치 {SK_U_LEN}", "s", "end")
            for which, kk, col in (("big", SLOW["big"], C_BIG), ("small", SLOW["small"], C_SMALL)):
                r_up = RADII[which][0]
                for sg in (1, -1):
                    f.path(Point(ZG[kk], sg * r_up).buffer(BAND_D / 2, 24), col, "#450a0a", 0.6)
            f.text(Z_BACK + 1.5, R_BIG + 4.4, "큰 통 고무줄", "s", "start", color=C_BIG)
            f.text(Z_BACK + Z_BIG_END + 1.0, R_SMALL + 5.0, "작은 통 고무줄", "s", "start", color=C_SMALL)
        else:
            zs = [Z_BACK + k * PITCH for k in range(4)]
            hole_cut = box(0, -2.6, 60, 2.6)
            f.printed(side_poly(out_back_profile(), Z_BACK).difference(hole_cut))
            for k in K_LOOSE:
                f.printed(side_poly(pulley_profile(), zs[k]).difference(box(zs[k] - 1, -BORE_D / 2, zs[k] + W + 1, BORE_D / 2)))
            f.printed(side_poly(pulley_profile(), zs[3]).difference(box(zs[3] - 1, -HEX_S / 2, zs[3] + W + 1, HEX_S / 2)))
            f.path(box(zs[3] + W - NOTCH_Z, R_BIG - 2.0, zs[3] + W, R_BIG), "#fde68a", "#92400e", 0.8)
            f.printed(box(RING_L_Z, -5, RING_L_Z + RING_T, 5), 1.0, sw=0.9)
            f.path(box(SK_BACK, -2.6, SK_BACK + SK_L_LEN, 2.6), "#d9b47a", "#6b4f2a", 0.9, 0.55)
            for k, nm in enumerate(("1칸 출력", "2칸 헐거움", "3칸 헐거움", "4칸 출력")):
                f.text(zs[k] + W / 2, -R_BIG - 4 - (4.2 if k % 2 else 0), nm, "s")
            for which, kk, col in (("big", SLOW["big"], C_BIG), ("small", SLOW["small"], C_SMALL)):
                for sg in (1, -1):
                    f.path(Point(ZG[kk], sg * RHO_B).buffer(BAND_D / 2, 24), col, "#450a0a", 0.6)
            for which, kk, col in (("big", FAST["big"], C_BIG), ("small", FAST["small"], C_SMALL)):
                f.path(Point(ZG[kk], RHO_B).buffer(BAND_D / 2, 24), "#ffffff", col, 1.2, 1.0, dash="1.5 1.5")
            f.text(RING_L_Z + 1, -9, "고리 2", "s", "start")
            f.text(SK_BACK + SK_L_LEN - 3, 6.5, f"꼬치 {SK_L_LEN}", "s", "end")
            f.text(Z_BACK, R_BIG + 4.4, "점선 동그라미 = 빠른 자리(한 칸 뒤로)", "s", "start")
            f.text(zs[3] + W / 2 + 4, R_BIG + 9.0, "표시 홈", "s")
    # 범례
    y = 1330
    for ln in ["꼬치 자르기", f"{SK_L_LEN} mm 1개 ({H_L}: 아래 축), {SK_U_LEN} mm 1개 ({H_U}: 위 축), {HANDLE_LEN} mm 1개 (손잡이)",
               "멈춤 고리 2 mm 2개(아래 축 앞, 위 축 앞)", "사서 쓰는 것: 둥근 고무줄 2개(굵기 1.5~2 mm, 한 바퀴 둘레 약 25 cm 1개·약 23 cm 1개)",
               f"느린 자리: 큰 통 고무줄 2칸(헐거운 풀리), 작은 통 고무줄 4칸(출력 풀리), 출력은 돌림 통의 약 {RATIO_SLOW:.2f}배",
               f"빠른 자리: 두 줄을 한 칸씩 뒤판 쪽으로 옮겨 큰 통 고무줄 1칸(출력 풀리), 작은 통 고무줄 3칸(헐거운 풀리), 출력은 1배"]:
        f.text(20, y, ln, "s", "start", px=True)
        y += 17
    f.h = 1450
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립")


def draw_parts():
    f = K.Fig(1020, 1100)
    f.text(20, 26, f"{NO:03d} {NAME} — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)

    # 풀리 테두리 단면
    f.at(160, 215, 14.0)
    title(160, 70, "풀리 테두리 단면(홈)")
    prof = Polygon([(-W / 2, -1.0), (W / 2, -1.0), (W / 2, DEPTH), (W / 2 - FL_T, DEPTH), (GW / 2, 0), (-GW / 2, 0), (-W / 2 + FL_T, DEPTH), (-W / 2, DEPTH)])
    f.printed(prof)
    f.path(Point(0, seat(0.0) + DEPTH).buffer(BAND_D / 2, 32), "#b91c1c", "#7f1d1d", 0.8)
    f.dimension(-W / 2, -2.3, W / 2, -2.3, f"두께 {W:g}", off=(0, 12))
    f.dimension(-W / 2 - 0.7, 0, -W / 2 - 0.7, DEPTH, f"깊이 {DEPTH:g}", off=(-22, 0))
    f.text(0, 4.6, f"홈 입구 {INLET:g}, 바닥 {GW:g}, 날 {FL_T:g}", "s")
    f.text(0, -5.4, "옆면 45° 라 받침 없이 뽑혀요(빨간 동그라미 = 고무줄)", "s")
    # 돌림 통 옆모습
    f.at(470, 250, 7.4)
    title(660, 70, "돌림 통(1개) — 옆모습, 뒷면이 바닥")
    cut = box(-1, -K.TURN_D / 2, Z_DRUM + ARM_T + 1, K.TURN_D / 2)
    f.printed(side_poly(drum_profile()).difference(cut))
    f.printed(box(Z_DRUM, -HEX_T / 2, Z_DRUM + ARM_T, HEX_T / 2).difference(cut))
    f.path(box(0, POCKET_IN, POCKET_Z, WIN_OUT), "#ffffff", "#c2410c", 0.9, 1.0, dash="2 2")
    f.path(box(0, -WIN_OUT, POCKET_Z, -POCKET_IN), "#ffffff", "#c2410c", 0.9, 1.0, dash="2 2")
    f.dimension(0, -R_BIG - 3.2, Z_DRUM + ARM_T, -R_BIG - 3.2, f"길이 {Z_DRUM + ARM_T:.1f}", off=(0, 12))
    f.dimension(-2.2, -R_BIG, -2.2, R_BIG, f"큰 통 Ø{2 * R_BIG:g}", off=(-22, 0))
    f.dimension(Z_DRUM + ARM_T + 2.2, -R_SMALL, Z_DRUM + ARM_T + 2.2, R_SMALL, f"작은 통 Ø{2 * R_SMALL:g}", off=(38, 0))
    f.text(30, 345, "큰 통 뒤쪽의 점선 네모 = 뒷면에서 판 속(둘레 살 2.5 mm,", "s", "start", px=True)
    f.text(30, 362, "가운데 대롱과 바퀴살 셋은 남겨요)", "s", "start", px=True)
    f.label(Z_DRUM + 2.5, HEX_T / 2, Z_DRUM + 0.5, R_SMALL + 7.5, f"육각 돌기 {HEX_T:g}", anchor="start")
    # 풀리 앞모습 넷
    oy = 560
    f.at(130, oy, 3.5)
    title(130, 420, "출력 풀리 뒤쪽(1개)")
    f.printed(face(R_BIG, WIN_IN_OUT_BACK, SP_OUT, DEG_OUT, K.turn_hole()))
    f.path(Point(0, 0).buffer(SLV_D / 2, 64), "#fdba74", "#9a3412", 1.0)
    f.path(Point(0, 0).buffer(K.TURN_D / 2, 48), "#ffffff", "#9a3412", 1.0)
    f.dimension(-R_BIG, -R_BIG - 3.5, R_BIG, -R_BIG - 3.5, f"Ø{2 * R_BIG:g}", off=(0, 12))
    f.label(SLV_D * 0.4, -SLV_D * 0.4, 10, -14, f"대롱 Ø{SLV_D:g}", anchor="start")
    f.at(390, oy, 3.5)
    title(390, 420, "출력 풀리 앞쪽(1개)")
    f.printed(face(R_BIG, WIN_IN_OUT_FRONT, SP_OUT, DEG_OUT, K.hex_shape(0, 0, HEX_S)))
    f.path(box(-NOTCH_W / 2, R_BIG - 2.0, NOTCH_W / 2, R_BIG), "#fde68a", "#92400e", 1.0)
    f.label(NOTCH_W / 2, R_BIG - 1.0, 8, R_BIG + 5, f"표시 홈 폭 {NOTCH_W:g}, 깊이 {NOTCH_Z:g}", anchor="start")
    f.label(HEX_S * 0.3, -HEX_S * 0.3, 11, -14, f"육각 구멍 {HEX_S:g}", anchor="start")
    f.dimension(-R_BIG, -R_BIG - 3.5, R_BIG, -R_BIG - 3.5, f"Ø{2 * R_BIG:g}", off=(0, 12))
    f.at(650, oy, 3.5)
    title(650, 420, "헐거운 풀리(2개)")
    f.printed(face(R_BIG, WIN_IN_LOOSE, SP_LOOSE, DEG_LOOSE, Point(0, 0).buffer(BORE_D / 2, 64)))
    f.dimension(-R_BIG, -R_BIG - 3.5, R_BIG, -R_BIG - 3.5, f"Ø{2 * R_BIG:g}", off=(0, 12))
    f.label(BORE_D * 0.35, BORE_D * 0.35, 12, 17, f"가운데 구멍 Ø{BORE_D:g}", anchor="start")
    f.at(900, oy + 10, 4.2)
    title(900, 420, "손잡이 팔(1개)")
    f.printed(arm_plan())
    f.path(Point(0, ARM_R).buffer(K.FIT_D / 2, 32), "#ffffff", "#9a3412", 1.0)
    f.dimension(7.5, 0, 7.5, ARM_R, f"{ARM_R:g}", off=(14, 0))
    f.label(0, ARM_R, -8, ARM_R + 3.2, f"손잡이 꼬치 구멍 Ø{K.FIT_D:g}", anchor="end")
    f.text(0, -ARM_HUB - 4.2, f"두께 {ARM_T:g}, 육각 구멍 {HEX_S:g}", "s")
    # 출력 풀리 한 몸 옆모습
    f.at(60, 915, 6.0)
    title(190, 735, "출력 풀리 뒤쪽 + 대롱 옆모습(뒷면이 바닥)")
    cut2 = box(-1, -K.TURN_D / 2, 3 * PITCH + W + 1, K.TURN_D / 2)
    f.printed(side_poly(out_back_profile()).difference(cut2))
    f.dimension(0, -R_BIG - 3.2, 3 * PITCH + W, -R_BIG - 3.2, f"길이 {3 * PITCH + W:.1f}", off=(0, 12))
    f.label(20, SLV_D / 2, 14, R_BIG + 4.5, f"대롱 {3 * PITCH - W:.1f}(헐거운 풀리 둘이 끼어요)", anchor="start")
    f.label(3 * PITCH + W * 0.6, HEX_T / 2, 3 * PITCH + W * 0.6, SLV_D / 2 + 9.0, f"육각 돌기 {W:g}", anchor="end")
    # 표
    cols = [
        (440, 790, ["꼬치 자르기 (지름 5 mm 대나무 꼬치)", f"{SK_L_LEN} mm 1개  아래 축({H_L})", f"{SK_U_LEN} mm 1개  위 축({H_U})", f"{HANDLE_LEN} mm 1개  손잡이",
                    "자른 끝은 사포로 다듬어요", "", "멈춤 고리(공용): 2 mm 2개", "",
                    "사서 쓰는 것", "둥근 고무줄 2개: 굵기 1.5~2 mm", "한 바퀴 둘레 약 25 cm(큰 통 쪽)·약 23 cm(작은 통 쪽)"]),
        (440, 990, ["뽑을 부품 6개", "돌림 통 1, 손잡이 팔 1, 출력 풀리 뒤쪽 1, 출력 풀리 앞쪽 1, 헐거운 풀리 2", "",
                    f"풀리 두께 {W:g}, 한 칸 간격 {PITCH:g}, 홈 깊이 {DEPTH:g}", f"큰 통·풀리 Ø{2 * R_BIG:g}, 작은 통 Ø{2 * R_SMALL:g}"]),
    ]
    for x, y0, lines in cols:
        for i, ln in enumerate(lines):
            f.text(x, y0 + 17 * i, ln, "s", "start", px=True)
    f.h = 1090
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품")


def draw_steps():
    base = box(-107, 5.5, 107, BASE_TOP)
    ring = lambda x, y: Point(x, y).buffer(K.RING_OD / 2, 48)
    ob, lo, of = f_out_back(), f_loose(), f_out_front()
    drum_f = unary_union([f_drum_big(), f_drum_small()])
    arm_f = f_arm(ARM_DEG)
    kx, ky = knob_xy(ARM_DEG)
    knob = Point(kx, ky).buffer(K.SKEWER_D / 2 + 0.4, 32)
    bb, bs = band_geom("big"), band_geom("small")
    st_lo = [("뒤판", K.BOARD_T, "board"), ("틈", Z_BACK, "gap"), ("출력 9.4", W, "new"), ("틈", GAP, "gap"), ("헐거움", W, "new"), ("틈", GAP, "gap"),
             ("헐거움", W, "new")]
    steps = [
        dict(cap=f"아래 축: {H_L} 에 {SK_L_LEN} mm 꼬치를 꼭 끼우고, 출력 풀리 뒤쪽(긴 대롱)을 대롱이 앞으로 오게 끼워요. 이어서 헐거운 풀리 둘을 대롱에 끼워요.",
             new=[ob, lo], old=[base], sk=[H_L],
             stack=[("뒤판", K.BOARD_T, "board"), ("틈", Z_BACK, "gap"), ("출력 9.4", W, "new"), ("틈", GAP, "gap"), ("헐거움", W, "new"), ("틈", GAP, "gap"), ("헐거움", W, "new")],
             stack_title="아래 축 옆모습(왼쪽이 뒤판, 오른쪽이 앞)"),
        dict(cap="출력 풀리 앞쪽을 표시 홈이 위로 오게 육각 돌기에 눌러 끼우고, 앞에서 2 mm 고리를 눌러 끼워요.",
             new=[of, f_notch()], old=[base, ob, lo], sk_old=[H_L],
             stack=[("뒤판", K.BOARD_T, "board"), ("틈", Z_BACK, "gap"), ("출력", W, "old"), ("", GAP, "gap"), ("헐거움", W, "old"), ("", GAP, "gap"),
                    ("헐거움", W, "old"), ("", GAP, "gap"), ("출력 앞", W, "new"), ("틈", GAP, "gap"), ("고리2", RING_T, "ring")],
             stack_title="아래 축 옆모습"),
        dict(cap=f"위 축: {H_U} 에 {SK_U_LEN} mm 꼬치를 꼭 끼우고, 돌림 통을 큰 통이 뒤판 쪽으로 오게 끼워요.",
             new=[drum_f], old=[base, of, ob, lo], sk=[H_U], sk_old=[H_L],
             stack=[("뒤판", K.BOARD_T, "board"), ("틈", Z_BACK, "gap"), ("큰 통", Z_BIG_END, "new"), ("작은 통", Z_DRUM - Z_BIG_END, "new")],
             stack_title="위 축 옆모습"),
        dict(cap=f"손잡이 팔을 돌림 통 앞 끝 육각 돌기에 눌러 끼우고 2 mm 고리를 끼워요. 팔 끝 구멍에 {HANDLE_LEN} mm 꼬치를 앞에서 꽂아요(뒤끝 = 팔 뒷면).",
             new=[arm_f, knob], old=[base, of, ob, lo, drum_f], sk_old=[H_L, H_U],
             stack=[("뒤판", K.BOARD_T, "board"), ("틈", Z_BACK, "gap"), ("돌림 통", Z_DRUM, "old"), ("팔 5", ARM_T, "new"), ("틈", GAP, "gap"), ("고리2", RING_T, "ring")],
             stack_title="위 축 옆모습", text=[(kx + 14, ky, "손잡이")]),
        dict(cap="고무줄 둘을 늘려서 팔 위로 넘겨 느린 자리에 걸어요. 큰 통 고무줄은 2칸(헐거운 풀리), 작은 통 고무줄은 4칸(출력 풀리) 홈이에요.",
             new=[bb, bs], old=[base, of, ob, lo, drum_f, arm_f], sk_old=[H_L, H_U],
             stack=[("1칸 출력", PITCH, "old"), ("2칸 큰 통줄", PITCH, "new"), ("3칸 헐거움", PITCH, "old"), ("4칸 작은 통줄", PITCH, "new")],
             stack_title="고무줄이 걸린 칸(느린 자리)"),
        dict(cap="손잡이를 돌려요. 출력 풀리 앞쪽의 표시 홈이 돌림 통보다 천천히 돌아요.", old=[base, of, ob, lo, drum_f, arm_f, bb, bs], sk_old=[H_L, H_U],
             spin=[(XU, YU, R_BIG + 4.5, 160, 20), (XL, YL, R_BIG + 4.5, 160, 20)]),
        dict(cap="손잡이를 멈추고 두 줄을 한 칸씩 뒤판 쪽으로 옮겨요(위 쪽을 먼저, 이어서 아래 쪽). 큰 통 고무줄은 1칸(출력 풀리), 작은 통 고무줄은 3칸(헐거운 풀리)이 돼요.",
             new=[bb, bs], old=[base, of, ob, lo, drum_f, arm_f], sk_old=[H_L, H_U],
             stack=[("1칸 큰 통줄", PITCH, "new"), ("2칸 헐거움", PITCH, "old"), ("3칸 작은 통줄", PITCH, "new"), ("4칸 출력", PITCH, "old")],
             stack_title="고무줄이 걸린 칸(빠른 자리)"),
        dict(cap=f"다시 돌려 봐요. 표시 홈이 돌림 통과 같은 빠르기로 돌아요(느린 자리의 약 {RATIO_FAST / RATIO_SLOW:.2f}배).",
             old=[base, of, ob, lo, drum_f, arm_f, bb, bs], sk_old=[H_L, H_U],
             spin=[(XU, YU, R_BIG + 4.5, 160, 20), (XL, YL, R_BIG + 4.5, 160, 20)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps,
                        cols=("D", "R"), rows=(1, 15), turn=0, per_row=3, pw=324,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 띠 모양 = 고무줄, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def check():
    rows = []
    a_big, L_big, wu_big, wl_big = BELTS["big"]
    a_sm, L_sm, wu_sm, wl_sm = BELTS["small"]
    # 1. 자리
    ok_hole = K.name_of(XU, YU) == H_U and K.name_of(XL, YL) == H_L
    rows.append(K.row("꼬치 자리가 뒤판 구멍 위", ok_hole,
                      f"위 축은 {H_U}, 아래 축은 {H_L} 구멍에 꼭 끼워요. 두 축 사이 {DIST:g} mm(3D 모델 {MODEL_DIST:g} mm)."))
    # 2. 속도 비(지름 비)
    ok_ratio = abs(RATIO_SLOW - 0.5714) < 0.01 and abs(R_BIG / R_SMALL - 21.0 / 12.0) < 0.1
    rows.append(K.row("두 단 속도 비(지름 비)가 3D 모델과 같음", ok_ratio,
                      f"느린 자리: 작은 통 고무줄 앉는 지름 {2 * RHO_S:.1f} mm 대 아래 풀리 {2 * RHO_B:.1f} mm = {RATIO_SLOW:.3f}배(3D 모델 0.571배). "
                      f"빠른 자리: 큰 통 {2 * RHO_B:.1f} mm 대 아래 풀리 {2 * RHO_B:.1f} mm = 1배. 빠른 자리가 느린 자리보다 {RATIO_FAST / RATIO_SLOW:.2f}배 빨라요(3D 모델 1.75배)"))
    # 3. 칸 맞춤과 어느 풀리가 일하는가
    out_slow = [k for k in (SLOW["big"], SLOW["small"]) if k in K_OUT]
    out_fast = [k for k in (FAST["big"], FAST["small"]) if k in K_OUT]
    shift_ok = SLOW["big"] - FAST["big"] == 1 and SLOW["small"] - FAST["small"] == 1
    pos_ok = SLOW["big"] in K_BIG and FAST["big"] in K_BIG and SLOW["small"] in K_SMALL and FAST["small"] in K_SMALL
    one_drive = len(out_slow) == 1 and len(out_fast) == 1 and out_slow[0] in K_SMALL and out_fast[0] in K_BIG
    rows.append(K.row("고무줄 두 줄을 한 칸씩 함께 옮기면 일하는 풀리가 바뀜", shift_ok and pos_ok and one_drive,
                      f"느린 자리: 큰 통 고무줄 {SLOW['big'] + 1}칸(헐거운 풀리, 헛돎), 작은 통 고무줄 {SLOW['small'] + 1}칸(출력 풀리). "
                      f"빠른 자리: 큰 통 고무줄 {FAST['big'] + 1}칸(출력 풀리), 작은 통 고무줄 {FAST['small'] + 1}칸(헐거운 풀리, 헛돎). 두 줄 모두 한 칸({PITCH:g} mm) 뒤로 옮겨요. "
                      f"출력 풀리는 1칸·4칸, 헐거운 풀리는 2칸·3칸이라서 한 자리에서 출력을 돌리는 줄은 늘 한 줄뿐이에요"))
    # 돌림 통 홈과 아래 풀리 홈이 같은 높이(앞뒤)인가
    zdrum = [Z_BACK + W / 2 + k * PITCH for k in range(4)]
    zlow = [Z_BACK + k * PITCH + W / 2 for k in range(4)]
    land = PITCH - INLET
    rows.append(K.row("돌림 통 홈 4개와 아래 풀리 홈 4개가 같은 칸 위에 있음", all(abs(a - b) < 1e-9 for a, b in zip(zdrum, zlow)) and land >= 3.0,
                      f"뒤판 앞면에서 잰 홈 가운데 면 {', '.join(f'{z:.1f}' for z in zdrum)} mm 가 위·아래 같아서 고무줄이 비스듬히 안 서요. "
                      f"홈과 홈 사이 마루 {land:.1f} mm, 높이 {DEPTH:g} mm 라서 손가락으로 고무줄을 한 칸 넘길 수 있어요"))
    # 4. 고무줄 둘레·늘어난 비율·감긴 각
    ok_len = all(0.05 <= stretch(w) <= 0.25 for w in ("big", "small"))
    rows.append(K.row("고무줄 둘레와 늘어난 비율(두 줄 모두)", ok_len,
                      f"큰 통 고무줄: 걸었을 때 둘레 {L_big:.0f} mm, 한 바퀴 둘레 25 cm 짜리가 {100 * stretch('big'):.0f}% 늘어나요(당기는 힘 약 {tension('big'):.2f} N, N 은 힘의 단위 뉴턴). "
                      f"작은 통 고무줄: 둘레 {L_sm:.0f} mm, 한 바퀴 둘레 23 cm 짜리가 {100 * stretch('small'):.0f}% 늘어나요(당기는 힘 약 {tension('small'):.2f} N). "
                      f"풀리 위로 넘길 때는 잠깐 더 늘어나요(25 cm 와 23 cm 가 알맞아요)"))
    ok_wrap = min(wu_big, wl_big, wu_sm, wl_sm) >= 150 * DEG
    rows.append(K.row("고무줄이 풀리에 반바퀴쯤 감김", ok_wrap,
                      f"큰 통 고무줄: 돌림 통 {wu_big / DEG:.0f}°, 아래 풀리 {wl_big / DEG:.0f}°. 작은 통 고무줄: 작은 통 {wu_sm / DEG:.0f}°, 아래 풀리 {wl_sm / DEG:.0f}°"))
    # 4-2. 손잡이 팔 위로 넘겨 걸 때 늘어나는 비율
    r_arm = ARM_R + ARM_W / 2 + BAND_D / 2
    r_out = R_BIG + BAND_D / 2
    ph = math.asin((r_out - r_arm) / DIST) if r_out >= r_arm else -math.asin((r_arm - r_out) / DIST)
    l_inst = 2 * DIST * math.cos(ph) + r_arm * (math.pi + 2 * ph) + r_out * (math.pi - 2 * ph)
    st_big, st_small = l_inst / BAND_NAT["big"] - 1.0, l_inst / BAND_NAT["small"] - 1.0
    rows.append(K.row("고무줄을 손잡이 팔 위로 늘려 넘겨 걸 수 있음(걸 때만 잠깐 더 늘어나요)", max(st_big, st_small) < 0.6,
                      f"걸 때는 팔 끝(반지름 {ARM_R + ARM_W / 2:g} mm)과 아래 풀리를 한 번 감싸서 길이가 {l_inst:.0f} mm 가 돼요. 큰 통 고무줄은 {100 * st_big:.0f}%, 작은 통 고무줄은 {100 * st_small:.0f}% 늘어나요. "
                      f"둥근 고무줄은 이 정도는 쉽게 늘어나고, 풀리 홈에 앉으면 {100 * stretch('big'):.0f}%·{100 * stretch('small'):.0f}% 로 줄어요"))
    # 5. 헛돌지 않는 여유
    f_tot = 2 * tension("big") + 2 * tension("small") * math.cos(a_sm)             # 두 줄이 아래 축을 위로 끄는 힘
    leak = {}
    margins = []
    txt = []
    for state_name, drv, idle in (("느린 자리", "small", "big"), ("빠른 자리", "big", "small")):
        th = min(wu_sm, wl_sm) if drv == "small" else min(wu_big, wl_big)
        cap = tension(drv) * (math.exp(MU_B * th) - 1.0)                              # 헛돌기 전까지 끌어 줄 수 있는 힘
        torque = MU_J * f_tot * K.TURN_D / 2 + MU_J * 2 * tension(idle) * SLV_D / 2   # 출력이 이겨야 하는 돌림 힘(N·mm): 꼬치와의 마찰 + 헐거운 풀리가 끄는 마찰
        need = torque / RHO_B
        margins.append(cap / need)
        txt.append(f"{state_name}: {drv == 'small' and '작은' or '큰'} 통 고무줄이 끌어 줄 수 있는 힘 {cap:.2f} N, 필요한 힘 {need:.2f} N, {cap / need:.1f}배 여유")
    rows.append(K.row("고무줄이 헛돌지 않음(3배 이상 여유)", min(margins) >= 3.0,
                      "마찰이 얼마나 센지 나타내는 수(마찰계수)를 낮게 0.4 로 잡고도 " + "; ".join(txt) + ". 헐거운 풀리가 대롱과 마찰로 출력을 조금 끌어도 이 값에 넣었어요"))
    # 6. 홈이 고무줄을 잡음
    ok_g = True
    tops = []
    for nm, ro in (("큰 통·아래 풀리", R_BIG), ("작은 통", R_SMALL)):
        worst = max(seat(ro, d) + d / 2 for d in BAND_D_RANGE)
        ok_g &= worst <= ro - 0.25
        tops.append(f"{nm} {worst:.2f} / {ro:g}")
    rows.append(K.row("홈이 고무줄을 잡고 받침 없이 뽑힘", ok_g and DEPTH >= 2.0 and FL_T >= 2.0,
                      f"홈 깊이 {DEPTH:g} mm, 날 두께 {FL_T:g} mm, 홈 옆면 45°. 가장 굵은 고무줄({BAND_D_RANGE[1]:g} mm)의 윗면 높이 / 풀리 바깥 반지름(mm): " + ", ".join(tops)))
    # 7. 앞뒤(z) 쌓기
    stack = [("출력 뒤", Z_BACK, Z_BACK + W), ("헐거운1", Z_BACK + PITCH, Z_BACK + PITCH + W), ("헐거운2", Z_BACK + 2 * PITCH, Z_BACK + 2 * PITCH + W),
             ("출력 앞", Z_BACK + 3 * PITCH, Z_BACK + 3 * PITCH + W), ("고리", RING_L_Z, RING_L_Z + RING_T)]
    ordered = all(b[1] >= a[2] + 0.4 for a, b in zip(stack, stack[1:]))
    tip_l, tip_u = SK_BACK + SK_L_LEN, SK_BACK + SK_U_LEN
    z_ok = (abs(ARM_Z0 - Z_FRONT) < 1e-9 and RING_L_Z + RING_T + 1.0 <= tip_l and RING_U_Z + RING_T + 1.0 <= tip_u
            and abs(Z_DRUM + Z_BACK - Z_FRONT) < 1e-9 and abs(3 * PITCH + W - Z_DRUM) < 1e-9)
    rows.append(K.row("앞뒤 쌓기(뒤판 앞면에서 잰 거리)", ordered and z_ok,
                      f"아래 축: 출력 뒤 {stack[0][1]:g}~{stack[0][2]:g}, 헐거운 풀리 {stack[1][1]:g}~{stack[1][2]:g}·{stack[2][1]:g}~{stack[2][2]:g}, 출력 앞 {stack[3][1]:g}~{stack[3][2]:g}, 고리 {RING_L_Z:g}~{RING_L_Z + RING_T:g}(풀리 사이 틈 {GAP:g} mm). "
                      f"위 축: 돌림 통 {Z_BACK:g}~{Z_FRONT:g}, 팔 {ARM_Z0:g}~{ARM_Z1:g}, 고리 {RING_U_Z:g}~{RING_U_Z + RING_T:g}. 꼬치 앞끝은 아래 {tip_l:g}, 위 {tip_u:g} mm 라서 고리 앞으로 1 mm 넘게 나와요"))
    # 8. 육각·대롱·구멍
    hex_ok = HEX_R_T < BORE_D / 2 - 0.15 and HEX_S - HEX_T >= 0.3 and W >= 8.0 and ARM_T >= 4.0
    wall_hex = HEX_T / 2 - K.TURN_D / 2
    rows.append(K.row("육각 돌기와 구멍·대롱 맞춤", hex_ok and wall_hex >= 2.0 and (BORE_D - SLV_D) / 2 >= 0.3,
                      f"육각 돌기 {HEX_T:g}(꼭짓점 반지름 {HEX_R_T:.2f}), 육각 구멍 {HEX_S:g}, 헐거운 풀리 구멍 반지름 {BORE_D / 2:g} 라서 헐거운 풀리가 육각 돌기를 지나 대롱에 끼워져요. "
                      f"대롱 지름 {SLV_D:g} 와 구멍 지름 {BORE_D:g} 은 한쪽 {(BORE_D - SLV_D) / 2:.1f} mm 헐겁고, 육각 돌기는 앞쪽 풀리에 {W:g} mm 물려요. 돌기 살 {wall_hex:.2f} mm"))
    # 9. 손잡이
    swing = ARM_R + K.SKEWER_D / 2
    others_front = max(Z_FRONT, RING_U_Z + RING_T, tip_l, tip_u)
    gap_k = (ARM_R - K.SKEWER_D / 2) - R_SMALL
    rows.append(K.row("손잡이가 맨 앞에 있고 안 부딪힘", ARM_R >= 18 and KNOB_Z1 <= 60 and KNOB_Z1 > others_front and ARM_Z0 >= Z_FRONT - 1e-9,
                      f"손잡이 꼬치가 축에서 {ARM_R:g} mm 떨어져 있고, 팔({ARM_Z0:g} mm 부터)은 풀리·고무줄보다 앞에 있어요. 손잡이 꼬치 앞끝은 뒤판 앞면에서 {KNOB_Z1:.1f} mm(60 mm 이내, 다른 꼬치 끝 {max(tip_l, tip_u):g} mm 보다 앞). "
                      f"손잡이 끝이 도는 원의 반지름 {swing:.1f} mm, 고무줄({Z_FRONT:g} mm 까지)과는 앞뒤로 떨어져 있어요. 돌림 통 앞에서 손잡이 꼬치와 작은 통 사이 {gap_k:.1f} mm"))
    # 10. 꼬치 길이·외팔·고무줄 당김
    ok_len5 = all(l % 5 == 0 for l in (SK_L_LEN, SK_U_LEN, HANDLE_LEN))
    I = math.pi * K.SKEWER_D ** 4 / 64.0
    c = K.SKEWER_D / 2
    loads = []
    for nm, sets in (("아래 축", ((tension("big") * 2, ZG[SLOW["big"]]), (tension("small") * 2 * math.cos(a_sm), ZG[SLOW["small"]]))),
                     ("아래 축", ((tension("big") * 2, ZG[FAST["big"]]), (tension("small") * 2 * math.cos(a_sm), ZG[FAST["small"]]))),
                     ("위 축", ((tension("big") * 2, ZG[SLOW["big"]]), (tension("small") * 2 * math.cos(a_sm), ZG[SLOW["small"]]))),
                     ("위 축", ((tension("big") * 2, ZG[FAST["big"]]), (tension("small") * 2 * math.cos(a_sm), ZG[FAST["small"]])))):
        M = sum(F * z for F, z in sets) * EXTRA_HOP
        Ftot = sum(F for F, _ in sets) * EXTRA_HOP
        tip = tip_l if nm == "아래 축" else tip_u
        defl = sum(F * EXTRA_HOP * z ** 2 * (3 * tip - z) / (6 * E_BAMBOO * I) for F, z in sets)
        loads.append((nm, M, Ftot, M * c / I, defl))
    worst = max(loads, key=lambda t: t[3])
    safety = S_BAMBOO / worst[3]
    max_defl = max(t[4] for t in loads)
    rows.append(K.row("꼬치 길이 5 mm 단위, 고무줄 당김을 꼬치 외팔이 버팀", ok_len5 and max(tip_l, tip_u, KNOB_Z1) <= 60 and safety >= 5.0 and max_defl <= 0.5,
                      f"뒤판 밖으로 나온 길이(외팔) 아래 {tip_l:g}, 위 {tip_u:g} mm 로 60 mm 이내예요. 두 줄이 축을 당기는 힘은 최대 {worst[2]:.1f} N(고무줄을 옮기며 잠깐 {int(round((EXTRA_HOP - 1) * 100))}% 더 당겨도), "
                      f"이 힘이 꼬치 밑동을 휘게 해도 꼬치가 부러지는 힘의 {1 / safety:.2f} 배밖에 안 돼서({safety:.0f}배 여유, 대나무 값은 짐작이에요) 괜찮고, 꼬치 앞끝이 휘는 거리는 {max_defl:.2f} mm 예요"))
    # 11. 살 두께
    plan_ob = face(R_BIG, WIN_IN_OUT_BACK, SP_OUT, DEG_OUT, K.turn_hole())
    plan_of = face(R_BIG, WIN_IN_OUT_FRONT, SP_OUT, DEG_OUT, K.hex_shape(0, 0, HEX_S))
    plan_lo = face(R_BIG, WIN_IN_LOOSE, SP_LOOSE, DEG_LOOSE, Point(0, 0).buffer(BORE_D / 2, 64))
    plan_arm = arm_plan()
    mw = [K.min_wall(g) for g in (plan_ob, plan_of, plan_lo, plan_arm)]
    mw = [m for m in mw if m is not None]
    walls = dict(홈날=FL_T, 홈바닥밑=R_BIG - DEPTH - WIN_OUT, 작은통홈바닥밑=R_SMALL - DEPTH - K.TURN_D / 2, 바퀴살=SPOKE_W,
                 풀리가운데굵은부분=WIN_IN_LOOSE - BORE_D / 2, 출력앞굵은부분=WIN_IN_OUT_FRONT - HEX_R_S, 대롱=(SLV_D - K.TURN_D) / 2,
                 육각돌기=HEX_T / 2 - K.TURN_D / 2, 표시홈밑=(R_BIG - 2.0) - WIN_OUT,
                 큰통속파기벽=(R_BIG - DEPTH) - WIN_OUT, 큰통가운데=POCKET_IN - K.TURN_D / 2, 큰통지붕=Z_BIG_END - POCKET_Z,
                 팔두께=ARM_T, 팔끝둘레=ARM_W / 2 - K.FIT_D / 2, 팔가운데=ARM_HUB - HEX_R_S)
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    rows.append(K.row("살 두께 2 mm 이상", wmin >= K.MIN_WALL - 1e-9 and min(mw) >= 2.0,
                      f"가장 얇은 곳 {wmin:.2f} mm({wname}). 풀리 평면에서 창·구멍 사이 가장 얇은 곳 {min(mw):.2f} mm, 바퀴살 {SPOKE_W:g} mm, 홈 날 {FL_T:g} mm, 홈 바닥 밑 {R_BIG - DEPTH - WIN_OUT:.1f} mm"))
    # 12. 서포트 없는 모양: 홈 45°, 속 파기 지붕 다리 길이
    roof_span = WIN_OUT - POCKET_IN
    rows.append(K.row("서포트 없이 뽑힘", DEPTH >= 2.0 and roof_span <= 12.0,
                      f"풀리 홈 옆면이 45° 라서 받침이 필요 없어요. 돌림 통 큰 통 뒤쪽을 판 속의 천장은 바퀴살 셋이 받쳐 줘서 빈 곳 폭이 {roof_span:.1f} mm 이하라 받침 없이 뽑혀요. 손잡이 팔은 눕혀 뽑아요"))
    # 13. 겹침(여러 팔 각도)
    worst_v, where = 0.0, ""
    for d in (0, 90, 180, 270, 45):
        s = state(d)
        names = list(s)
        bbs = {k: s[k].bounding_box() for k in names}
        for i, a in enumerate(names):
            for b in names[i + 1:]:
                ba, bb_ = bbs[a], bbs[b]
                if any(ba[j] >= bb_[j + 3] - 1e-9 or bb_[j] >= ba[j + 3] - 1e-9 for j in range(3)):
                    continue
                v = vol(s[a] ^ s[b])
                if v > worst_v:
                    worst_v, where = v, f"{a}과 {b}, 팔 {d}° 일 때"
    rows.append(K.row("부품 겹침 0 (팔 5가지 각도)", worst_v < 0.5, f"겹침 크기 최대 {worst_v:.3f}(0 이면 하나도 안 겹쳐요)" + (f" {where}" if worst_v >= 0.5 else "")))
    # 14. 고무줄이 다른 부품에 안 닿음(느린·빠른 자리)
    worst_b, where_b = 0.0, ""
    s0 = state(0)
    for pos_name, pos in (("느린 자리", SLOW), ("빠른 자리", FAST)):
        for which in ("big", "small"):
            st = band_solid(which, pos[which], BAND_D / 2 - 0.12)
            for k, m in s0.items():
                v = vol(st ^ m)
                if v > worst_b:
                    worst_b, where_b = v, f"{pos_name}의 {'큰' if which == 'big' else '작은'} 통 고무줄과 {k}"
    rows.append(K.row("고무줄이 홈 밖의 다른 부품에 안 닿음(느린·빠른 자리, 두 줄)", worst_b < 0.5,
                      f"홈에 앉은 고무줄(굵기 {BAND_D:g} mm)이 풀리 날·대롱·고리·팔·꼬치에 닿는 겹침 크기 {worst_b:.3f}(0 이면 안 닿아요)" + (f" {where_b}" if worst_b >= 0.5 else "")
                      + ". 두 줄은 앞뒤로 두 칸 이상 떨어져 서로도 안 닿아요"))
    # 15. 출력 풀리 표시
    notch_wall = R_BIG - NOTCH_Z
    rows.append(K.row("따라 도는 쪽(출력 풀리 앞쪽)에 표시 홈", NOTCH_W >= 2.0 and (R_BIG - 2.0) - WIN_OUT >= 2.0,
                      f"출력 풀리 앞쪽 바깥 날에 폭 {NOTCH_W:g} mm, 깊이 {NOTCH_Z:g} mm 표시 홈이 있어요. 앞에서 보이고 마커로 색을 칠할 수 있어요. 표시 홈 밑 살 {(R_BIG - 2.0) - WIN_OUT:.1f} mm"))
    # 16. 구멍 크기·개수
    rows.append(K.row("구멍 크기·고리 개수", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05 and RINGS[2] == 2,
                      f"도는 구멍 Ø{K.TURN_D}, 꼭 끼는 구멍 Ø{K.FIT_D}, 꼬치 Ø{K.SKEWER_D}. 2 mm 고리 2개(아래 축 앞, 위 축 앞)"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """조립 좌표(뒤판 앞면 z = 0)가 이 파일의 입체 좌표와 같아서 그대로 쓴다."""
    s = state(ARM_DEG - 90.0)
    ring2 = lambda key: dict(kind="ring", t=2, solid=s[key])
    skw = lambda ln, at, key: dict(kind="skewer", len=ln, at=at, solid=s[key])
    prt = lambda file, key: dict(kind="print", file=file, solid=s[key])
    return dict(
        turn=0,
        view=dict(az=-28, el=18, zoom=1.0),
        steps=[
            dict(text="무대를 그대로 세워 둬요. 뒤판이 똑바로 서고 바닥판이 바닥에 깔려요. 풀리와 고무줄이 보이는 앞쪽에서 만들어요.", add=[]),
            dict(text=f"아래 축: {H_L} 구멍에 {SK_L_LEN} mm 꼬치를 뒤에서 꼭 끼워요. 출력 풀리 뒤쪽(긴 대롱이 달린 것)을 대롱이 앞으로 오게 끼워 뒤판 쪽에 붙여요.",
                 add=[skw(SK_L_LEN, H_L, "아래꼬치"), prt("060-out-back.stl", "출력뒤")]),
            dict(text="헐거운 풀리 둘을 대롱에 차례로 끼워요. 손으로 돌려서 헐거운 풀리가 대롱 위에서 따로 도는지 봐요.",
                 add=[prt("060-loose.stl", "헐거운1"), prt("060-loose.stl", "헐거운2")]),
            dict(text="출력 풀리 앞쪽을 표시 홈이 위로 오게 대롱 끝 육각 돌기에 끝까지 눌러 끼우고, 앞에서 2 mm 고리를 눌러 끼워요. 앞뒤 출력 풀리가 한 몸으로 돌아요.",
                 add=[prt("060-out-front.stl", "출력앞"), ring2("아래고리")]),
            dict(text=f"위 축: {H_U} 구멍에 {SK_U_LEN} mm 꼬치를 뒤에서 꼭 끼우고, 돌림 통을 큰 통이 뒤판 쪽으로 오게 끼워요.",
                 add=[skw(SK_U_LEN, H_U, "위꼬치"), prt("060-drum.stl", "돌림통")]),
            dict(text=f"손잡이 팔을 돌림 통 앞 끝 육각 돌기에 눌러 끼우고 2 mm 고리를 끼워요. 팔 끝 구멍에 {HANDLE_LEN} mm 손잡이 꼬치를 앞에서 꽂아요.",
                 add=[prt("060-arm.stl", "팔"), ring2("위고리"), skw(HANDLE_LEN, "손잡이", "손잡이꼬치")]),
            dict(text="고무줄 둘을 늘려서 손잡이 팔 위로 넘겨 느린 자리에 걸어요. 큰 통 고무줄은 2칸(헐거운 풀리), 작은 통 고무줄은 4칸(출력 풀리) 홈에 걸어요. 꼬이지 않게 해요.",
                 add=[dict(kind="buy", label="둥근 고무줄(큰 통 쪽, 한 바퀴 둘레 약 25 cm)", solid=band_solid("big", SLOW["big"])),
                      dict(kind="buy", label="둥근 고무줄(작은 통 쪽, 한 바퀴 둘레 약 23 cm)", solid=band_solid("small", SLOW["small"]))]),
            dict(text="손잡이를 돌려요. 출력 풀리 앞쪽의 표시 홈이 천천히 돌아요. 두 줄을 한 칸씩 뒤판 쪽으로 옮기면 표시 홈이 더 빨리 돌아요.", add=[]),
        ])
