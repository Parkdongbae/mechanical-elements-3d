# 132 프레스의 비스듬한 막대 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m132.ts(kit/k131.ts 의 K132·twist132), 설계표 docs/mm507-sheets/132.md 를 따라 만듦.
# 세로축 둘레를 도는 윗 원판(머리)과 돌지 않고 위아래로만 움직이는 아래 원판(누름판) 사이에 막대 둘이 비스듬히 끼어 있다.
# 막대 두 끝은 공이고, 공은 원판 면의 오목한 자리(공 자리)에 모델처럼 반쯤 묻혀 공 이음처럼 어느 쪽으로든 기울 수 있다.
# 두 원판 가운데의 작은 고무줄이 누름판을 머리 쪽으로 늘 당겨, 막대는 언제나 두 공 자리 사이에 눌려 끼어 있다(헛도는 틈이 없다).
# 지레로 머리를 돌리면(위에서 보아 시계 방향) 두 원판이 덜 비틀리면서 막대가 곧게 서고, 머리는 못 올라가므로 누름판이 내려간다.
# 막대가 설수록 같은 지레 움직임에 누름판이 조금 내려가 힘이 커진다(토글). 되돌리면 고무줄이 누름판을 끌어 올린다.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0). 이 파일의 입체는 모두 이 조립 좌표.
# 축은 세로(y): x = X_AX, z = ZA. 세로축 부품은 「로컬」(축 = z, 원점 = 축)으로 만들고 _up() 으로 세운다: 로컬 (x, y, z) → 조립 (X_AX + x, z + y0, ZA − y).
# 방위 b(도): 로컬 (r cos b, r sin b) = 조립 (r cos b, ·, ZA − r sin b) — 위에서 보아 반시계가 +(모델 rotation.y 와 같음).
# 머리 각 ψ(도): +40 = 쉬는 자세(막대 43° 기울어짐), −40 = 눌린 자세(막대 12°). 비틀림 φ = 70 + ψ.
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 132
NAME = "프레스의 비스듬한 막대"
MODEL = "m132"
DEG = math.pi / 180

# ═════════════════ 3D 모델 치수(× 50 mm) ═════════════════
M_RB = 0.3 * K.UNIT              # 공 자리 원 반지름 15
M_L = 0.72 * K.UNIT              # 막대 길이(공 가운데 사이) 36
M_BALL_R = 0.045 * K.UNIT        # 공 반지름 2.25
M_BAR_R = 0.022 * K.UNIT         # 막대 반지름 1.1
M_DISC_R = 0.45 * K.UNIT         # 원판 반지름 22.5
M_DISC_T = 0.14 * K.UNIT         # 윗 원판 두께 7
M_LEVER = 0.72 * K.UNIT          # 지레 길이 36
M_ZC = (0.28 + 0.30) * K.UNIT    # 축 z(뒤판 앞면에서) 29
M_POST_X = 1.05 * K.UNIT         # 모델 기둥 x ±52.5
M_PSI, M_PHI_MID, M_ALPHA = 40.0, 70.0, 35.0

# ═════════════════ 운동 ═════════════════
X_AX = 0.0
ZA = 30.0                        # 축 z: 바닥판 구멍 줄(앞 25·35)이 축 앞뒤로 같은 거리가 되게(모델 29 에서 1 mm 앞)
RB, L = M_RB, M_L                # 모델 그대로
PSI_AMP, PHI_MID, ALPHA = M_PSI, M_PHI_MID, M_ALPHA
TOP0 = ALPHA + PHI_MID           # 머리의 공 자리 A 방위 = 105 + ψ
LEV_LOCAL = -139.0               # 손잡이 방위(머리 로컬) → 조립 방위 ψ − 34: 쉼 +6°(오른쪽 조금 뒤), 눌림 −74°(앞 조금 오른쪽)
LEVER_R = 22.0                   # 손잡이 꼬치 구멍(축에서). 80도 흔들 때 꼬치가 앞뒤로 2 × 22 × sin 40 = 28 mm 움직여요 —
                                 # 뒤쪽 끝은 손가락이 틀 뒤판에서 13.2 mm, 앞쪽 끝은 꼬치가 뒤판 앞 54.5 mm(60 의 1.1배 안쪽)라 이보다 길 수 없어요
PSI_LIST = [40.0 - 10.0 * k for k in range(9)]   # 40 ~ −40

# ═════════════════ 공·막대 ═════════════════
R_BALL = 4.5                     # 공 반지름(모델 2.25 — 프린터로 뽑고 누르는 힘을 받게 두 배)
R_SEAT = 4.7                     # 공 자리(오목한 구면) 반지름 — 틈 0.2
SEAT_G = R_SEAT - R_BALL
CUP_D = 0.5                      # 공 자리 구면 가운데가 원판 면보다 안쪽으로 들어간 깊이(입구 반지름 4.67 — 공 4.5 가 곧게 들어가고, 막대가 기운 채 0.15 비켜도 들어감)
L_BAR = L + 2 * SEAT_G           # 공 가운데 사이 36.4: 고무줄에 눌려 두 공이 늘 자리 바깥 끝에 닿아 공 자리 가운데 사이가 모델 36 이 됨
BAR_RC = 2.4                     # 막대 몸 팔각 외접 반지름(마주 보는 변 사이 4.43)
BAR_FLAT = -min(BAR_RC * math.sin((22.5 + 45 * k) * DEG) for k in range(8))   # 팔각 아랫변(눕혀 뽑는 바닥) 2.22 — 팔각 꼭짓점과 같은 수
NECK_R = BAR_RC + 0.4            # 막대 몸이 흔들리는 자리(공 자리 입구 둘레를 깎는 반지름)

# ═════════════════ 원판 ═════════════════
R_D = 22.5                       # 두 원판 반지름(모델과 같음 — 뒤판과 1.5 mm 띄움)
C_H = CUP_D                      # 머리 아랫면 ~ 공 자리 가운데
T_H = 21.0                       # 머리 두께: 아래 고무줄 홈 7.3 + 살 2.3 + 축 구멍 원뿔 끝 2.6 + 축 꼬치 물림 8.8
AX_FLAT = T_H - 8.8              # 축 꼬치 구멍 바닥(머리 아랫면에서) — 8.8 mm 물림(8 의 1.1배)
PAD_R, PAD_Z0 = 5.5, 0.0         # 손잡이 자리(원판 가장자리에서 튀어나온 둥근 덩이, 머리 두께 전체)
KNOB_FLAT = 11.0                 # 손잡이 꼬치 구멍 바닥(머리 아랫면에서) — 10 mm 물림
SK_KNOB = 50
T_P = 9.5                        # 누름판 두께: 고무줄 홈 7.3 + 바닥 살 2.2
C_P = CUP_D                      # 누름판 윗면 ~ 공 자리 가운데
P_SEAT = T_P - C_P               # 누름판 아랫면 ~ 공 자리 가운데 8.5
BALL_TOP = R_BALL - math.sqrt(R_BALL ** 2 - 1.6 ** 2)   # 0.29: 공 꼭대기 납작한 곳 지름 3.2 mm(막대 옆쪽이라 공 자리에 닿지 않음)
N_RIM = 128                      # 원판 둘레를 나누는 수

# ═════════════════ 고무줄과 갈고리 ═════════════════
# 두 원판 면 가운데의 둥근 홈 속에 갈고리가 있어요: 홈 벽에서 45도로 올라오는 이빨 둘 사이의 좁은 틈(아래에서 위로) 끝에 눈(둥근 구멍).
# 고무줄을 이빨 밑으로 넣어 틈으로 끌어 올리면 눈에 걸리고, 당기는 힘은 눈 꼭대기로 밀 뿐이라 틈으로 다시 내려오지 않아요.
HOOK_RP = 4.5                    # 홈 반지름
HOOK_DEP = 7.3                   # 홈 깊이
HOOK_T = 3.0                     # 갈고리 판 두께
HOOK_EYE = 1.0                   # 눈 반지름(고무줄 굵기 1.5)
HOOK_APEX = 2.5                  # 눈 꼭대기가 면보다 안쪽인 깊이(눈 위 살 2.2 — 판 윗면은 면보다 0.3 안쪽)
HOOK_SLIT = 1.7                  # 이빨 사이 틈 폭
BAND_C = (40.0, 45.0)            # 고무줄 늘이지 않은 둘레(mm): 고무줄 공예용 작은 고무줄(안지름 13~14 mm 쯤)
BAND_D = 1.5                     # 고무줄 굵기
BAND_E = (1.0, 2.0)              # 고무 굳기 범위(뉴턴 / 제곱밀리미터) — 무른 고무와 단단한 고무 둘 다로 셈

# ═════════════════ 틀·기둥 ═════════════════
COL_HOLES = ("바닥 N2", "바닥 H3")       # 안내 기둥(꼬치)이 꽂히는 바닥판 구멍: 축을 사이에 두고 마주 봄
FOOT_Y1 = 15.0                   # 틀 발 윗면
ANVIL_Y1 = 17.0                  # 모루(누름판이 멈추는 받침) 윗면
ANVIL_R = 20.0
EAR_R = 5.6                      # 누름판 귀(기둥을 감싸는 고리) 반지름
EAR_UP = 13.0                    # 귀가 누름판 윗면 위로 솟은 높이(안내 길이를 늘림 — 귀 구멍 길이 22)
SK_COL = 45
T_B = 6.0                        # 뒤판에 붙는 판 두께
RIB = (16.0, 22.0, 12.0, 50.0)   # 옆 갈비(|x| 범위, 앞 끝 z, 윗 끝 y)
TONGUE_HW, TONGUE_T, TONGUE_R = 6.2, 11.0, 6.2    # 혀: 끝이 반원인 막대(폭 12.4 — 구멍 꼭지 앞 살 2.24, 손잡이를 쥔 손가락과 옆으로 7.8 mm)
PIN_HOLES = ("G6", "O6")
BACK_HW = 46.0                   # 뒤판에 닿는 판 반폭
FOOT_FRONT = ZA + ANVIL_R        # 발(모루 포함) 앞 끝 z
PEG_PULL = 15.0                  # 꼭 끼운 꼬치 하나가 뽑히기 시작하는 힘(뉴턴, n134 와 같음)
SK_PIN = 20
PIN_Z1 = SK_PIN - K.BOARD_T - 2.0        # 12
SK_AXLE = 30
RING_T = 4.0                     # 두꺼운 멈춤 고리(머리·막대·누름판 무게와 손잡이를 아래로 누르는 힘을 받아요)
BASE_FRONT = 48.0 - K.BOARD_FRONT        # 63

# ═════════════════ 높이(누른 자세에서 정함) ═════════════════
def _H(psi, l=L):
    phi = (PHI_MID + psi) * DEG
    return math.sqrt(l * l - (2 * RB * math.sin(phi / 2)) ** 2)


Y_SEAT_P_DN = ANVIL_Y1 + P_SEAT          # 눌린 자세의 누름판 공 자리 높이 25.8
Y_SEAT_H = math.ceil((Y_SEAT_P_DN + _H(-PSI_AMP)) * 100) / 100   # 머리 공 자리 높이(고정) 60.96 — 0.01 mm 로 올림(눌린 자세에서 누름판이 모루 위 0.01 이내)
Y_HB = Y_SEAT_H - C_H                    # 머리 아랫면 54.75
Y_HT = Y_HB + T_H                        # 머리 윗면 76.75
HEAD_GAP = 0.2                           # 머리 윗면 ~ 혀(위 팔) 아랫면(누르면 머리가 0.2 올라가 혀에 닿음)
Y_TG0 = Y_HT + HEAD_GAP
Y_TG1 = Y_TG0 + TONGUE_T                 # 혀 윗면 90.95
STOP_Y = (Y_HB + PAD_Z0, Y_HT)           # 지레 멈춤 턱 높이

HAND_N = 10.0
LAYER_OK = 10.0
INLAYER_OK = 15.0
MU_LIST = (0.3, 0.5)
E_PLA = 3000.0


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def tf(m, rows):
    return m.transform([list(map(float, r)) for r in rows])


def cyl(r, z0, z1, r2=None, n=64):
    return mf.Manifold.cylinder(z1 - z0, r, r if r2 is None else r2, n).translate((0.0, 0.0, z0))


def bb_apart(a, b, pad=0.0):
    ba, bb = a.bounding_box(), b.bounding_box()
    return any(ba[i] > bb[i + 3] + pad or bb[i] > ba[i + 3] + pad for i in range(3))


def ovl(a, b):
    return 0.0 if bb_apart(a, b) else vol(a ^ b)


def _up(m, y0=0.0):
    """세로축 로컬(축 = z) → 조립(축 = 세로 y, 자리 X_AX·ZA, 로컬 z = 0 이 높이 y0)"""
    return tf(m, [[1, 0, 0, X_AX], [0, 0, 1, y0], [0, -1, 0, ZA]])


def _vert(g_xz, y0, y1):
    """조립 평면 (x, z) 모양을 세로(y)로 y0 ~ y1 만큼 세운 기둥"""
    gl = affinity.affine_transform(g_xz, [1, 0, 0, -1, -X_AX, ZA])      # (x, z) → 로컬 (x − X_AX, ZA − z)
    return _up(K.prism(gl, 0.0, y1 - y0), y0)


def _along(g, d0, d1, ang):
    """로컬: (가로 u, 높이 h) 모양을 수평 방향 ang(도)으로 d0 ~ d1 만큼 민 것. 결과 로컬 좌표(축 = z)"""
    m = K.prism(g, d0, d1)                         # (u, h, s)
    m = tf(m, [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])    # s → x, u → y, h → z (행렬식 +1)
    return m.rotate((0.0, 0.0, ang))


def teardrop(r, cx=0.0, cy=0.0, up=1.0, n=64):
    """둥근 구멍 + 한쪽(up 방향)이 45° 로 뾰족해지는 꼭지(뽑을 때 위가 되는 쪽) — 서포트 없이 뚫려요"""
    k = r * math.sqrt(0.5)
    tri = Polygon([(cx - k, cy + up * k), (cx, cy + up * r * math.sqrt(2)), (cx + k, cy + up * k)])
    return unary_union([Point(cx, cy).buffer(r, n), tri])


def tear_ball(r, up, n=128):
    """공 모양 방 + 한쪽(up = +1 위, −1 아래)이 45° 원뿔로 뾰족(뽑을 때 위쪽이 되는 쪽)"""
    s = mf.Manifold.sphere(r, n)
    k = r / math.sqrt(2)
    cone = mf.Manifold.cylinder(r * math.sqrt(2) - k, k, 0.0, n)       # 밑 반지름 k(구에 접함) → 꼭지
    if up > 0:
        cone = cone.translate((0, 0, k))
    else:
        cone = cone.mirror((0, 0, 1)).translate((0, 0, -k))
    return s + cone


def angle_of(x, y):
    return math.degrees(math.atan2(y, x))


def polar(r, a):
    return (r * math.cos(a * DEG), r * math.sin(a * DEG))


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


def overhang_layers(m, dz=0.3, allow=1.0):
    """뽑는 자세 입체를 층마다 잘라, 위층이 아래층(층 높이 × allow 만큼 45° 비탈 허용)보다 밖으로 나간 넓이(제곱밀리미터)"""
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


def thin_spots(m, dz=0.4, r=K.MIN_WALL / 2 - 0.03):
    """뽑는 자세 입체를 층마다 잘라, 지름 2 mm 원이 못 지나가는 가는 살의 가장 큰 조각 넓이와 높이(1 제곱밀리미터 넘는 조각만)"""
    top = m.bounding_box()[5]
    worst, at = 0.0, 0.0
    z = dz / 2
    while z < top:
        g = K.D.man_slice(m, z)
        if not g.is_empty:
            thin = g.difference(g.buffer(-r, 16).buffer(r, 16))
            for p in getattr(thin, "geoms", [thin]):
                if p.area > 1.0 and p.area > worst:
                    worst, at = p.area, z
        z += dz
    return worst, at


def _props(g):
    """단면(shapely, (u, v))의 넓이·도심·도심축 둘레 2차 모멘트·도심에서 가장 먼 거리"""
    A = g.area
    c = g.centroid
    gg = affinity.translate(g, -c.x, -c.y)
    Iu = Iv = 0.0
    for p in getattr(gg, "geoms", [gg]):
        p = orient(p)
        for ring in [p.exterior] + list(p.interiors):
            q = list(ring.coords)
            for (x0, y0), (x1, y1) in zip(q, q[1:]):
                cr = x0 * y1 - x1 * y0
                Iu += cr * (y0 * y0 + y0 * y1 + y1 * y1) / 12.0
                Iv += cr * (x0 * x0 + x0 * x1 + x1 * x1) / 12.0
    b = gg.bounds
    return dict(A=A, cu=c.x, cv=c.y, Iu=Iu, Iv=Iv, du=max(-b[0], b[2]), dv=max(-b[1], b[3]))


def _modulus(g):
    """굽힘 단면 계수의 최솟값(굽히는 방향을 15° 씩 돌려 가며)"""
    best = 1e9
    c = g.centroid
    g = affinity.translate(g, -c.x, -c.y)
    for a in range(0, 180, 15):
        r = affinity.rotate(g, a, origin=(0, 0))
        p = _props(r)
        best = min(best, p["Iu"] / max(abs(r.bounds[1]), abs(r.bounds[3])))
    return best


def _imin(g):
    """도심을 지나는 축 둘레 2차 모멘트의 최솟값"""
    c = g.centroid
    g = affinity.translate(g, -c.x, -c.y)
    return min(_props(affinity.rotate(g, a, origin=(0, 0)))["Iu"] for a in range(0, 180, 15))


def slice_y(m, y):
    """수평면 y 로 자른 단면 → (x, z)"""
    return K.D.man_slice(tf(m, [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]), -y)


def slice_x(m, x):
    """세로면 x 로 자른 단면 → (y, z)"""
    return K.D.man_slice(tf(m, [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0]]), x)


def slice_z(m, z):
    """세로면 z 로 자른 단면 → (x, y)"""
    return K.D.man_slice(m, z)


# ═════════════════ 운동(닫힌 식) ═════════════════
def twist(psi, l=L):
    """머리 각 ψ 에서 비틀림·높이·공 자리 자리(조립 좌표, 공 자리 가운데)"""
    phi = PHI_MID + psi
    H = _H(psi, l)
    top = []
    bot = []
    for k in range(2):
        bt = ALPHA + 180.0 * k + phi
        bb = ALPHA + 180.0 * k
        top.append(np.array([X_AX + RB * math.cos(bt * DEG), Y_SEAT_H, ZA - RB * math.sin(bt * DEG)]))
        bot.append(np.array([X_AX + RB * math.cos(bb * DEG), Y_SEAT_H - H, ZA - RB * math.sin(bb * DEG)]))
    tilt = math.degrees(math.asin(2 * RB * math.sin(phi * DEG / 2) / l))
    return dict(psi=psi, phi=phi, H=H, drop=H - _H(PSI_AMP, l), top=top, bot=bot, tilt=tilt)


def dH_dphi(psi):
    """누름판이 내려가는 빠르기(mm / 머리 1 라디안)"""
    phi = (PHI_MID + psi) * DEG
    return RB * RB * math.sin(phi) / _H(psi)


def y_platen(psi):
    """누름판 아랫면 높이(누를 때 — 공이 공 자리 끝에 닿은 자세)"""
    return Y_SEAT_H - _H(psi) - P_SEAT


# ═════════════════ 막대 ═════════════════
def _octagon(rc):
    return Polygon([polar(rc, 22.5 + 45 * k) for k in range(8)])


@lru_cache(None)
def bar_local():
    """눕힌 막대: 공 가운데 (0,0,0)·(L_BAR,0,0), 팔각 몸, 공은 아래(z < −BAR_FLAT)를 깎아 바닥판에 눕힘"""
    oct_ = _octagon(BAR_RC)                         # (y, z) 단면, 아랫변 z = −BAR_FLAT
    body = tf(K.prism(oct_, 0.0, L_BAR), [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])   # (y, z, x) → x 방향
    m = body
    for x in (0.0, L_BAR):
        m = m + mf.Manifold.sphere(R_BALL, 64).translate((x, 0, 0))
    # 아래: 팔각 아랫변보다 0.01 위에서 잘라 같은 면이 겹치지 않게. 위: 공 꼭대기를 BALL_TOP 만큼 납작하게(꼭대기 몇 층이 지름 2 mm 보다 작은 점이 되지 않게)
    return m ^ bx(-10, L_BAR + 10, -10, 10, -BAR_FLAT + 0.01, R_BALL - BALL_TOP)


def bar_print():
    return bar_local().translate((R_BALL, 0, BAR_FLAT - 0.01))


def _frame_of(p0, u, spin=0.0):
    """막대 로컬 x → u, 로컬 y → 수평(u × 위), 로컬 z(눕혀 뽑은 납작한 면의 바깥) → 셋째 방향. spin 만큼 막대 축 둘레로 돌림"""
    u = np.asarray(u, float)
    u = u / np.linalg.norm(u)
    up = np.array([0.0, 1.0, 0.0])
    e2 = np.cross(up, u)
    e2 = e2 / np.linalg.norm(e2)
    e3 = np.cross(u, e2)
    c, s = math.cos(spin * DEG), math.sin(spin * DEG)
    e2, e3 = c * e2 + s * e3, -s * e2 + c * e3
    R = np.column_stack([u, e2, e3])
    return [[R[i, 0], R[i, 1], R[i, 2], p0[i]] for i in range(3)]


def bar_asm(psi, k, spin=0.0, mode="press"):
    """막대 k 의 조립 입체. press: 누를 때(공이 공 자리 바깥 끝에 닿음) — 공 가운데가 공 자리 가운데에서 막대 방향으로 0.2 씩 바깥"""
    t = twist(psi)
    top, bot = t["top"][k], t["bot"][k]
    u = (top - bot) / np.linalg.norm(top - bot)
    p0 = bot - SEAT_G * u if mode == "press" else bot
    return tf(bar_local(), _frame_of(p0, u, spin))


# ═════════════════ 머리(윗 원판 + 지레) ═════════════════
def _bar_dir_local(psi, k, disc):
    """막대 방향(아래 → 위 단위 벡터)을 원판 로컬(돌리기 전, 공 자리 A 가 방위 0)로"""
    t = twist(psi)
    w = t["top"][k] - t["bot"][k]
    w = w / np.linalg.norm(w)
    v = np.array([w[0], -w[2], w[1]])               # 조립 → 로컬(축 = z)
    rot = (TOP0 + psi) if disc == "head" else ALPHA
    a = -rot * DEG
    c, s = math.cos(a), math.sin(a)
    return np.array([c * v[0] - s * v[1], s * v[0] + c * v[1], v[2]])


def _neck_sweep(disc, k):
    """막대 몸이 지나가는 자리(원판 로컬): 모든 자세의 막대 몸 원기둥(반지름 NECK_R)을 공 자리 가운데에서 상대 원판 쪽으로"""
    sx = RB if k == 0 else -RB
    zc = C_H if disc == "head" else P_SEAT
    out = None
    for psi in [40.0 + 2.0] + [40.0 - 5.0 * i for i in range(17)]:
        u = _bar_dir_local(psi, k, disc)
        d = -u if disc == "head" else u
        c = cyl(NECK_R, -1.0, 16.0, n=32)          # 공 자리 가운데보다 1 mm 안쪽부터(방 속) — 홈 윗면과 같은 자리에서 시작하지 않게
        # 로컬 z → d
        z = d / np.linalg.norm(d)
        x = np.cross([0.0, 0.0, 1.0], z)
        x = x / np.linalg.norm(x) if np.linalg.norm(x) > 1e-9 else np.array([1.0, 0.0, 0.0])
        y = np.cross(z, x)
        m = tf(c, [[x[0], y[0], z[0], sx], [x[1], y[1], z[1], 0.0], [x[2], y[2], z[2], zc]])
        out = m if out is None else out + m
    return out


def _cup_cut(disc, k):
    """공 자리 k(로컬 (±RB, 0)): 원판 면에서 CUP_D 안쪽에 가운데를 둔 구면(반지름 R_SEAT) + 막대 몸이 흔들리는 자리.
    머리는 윗면을 바닥에 놓고 뒤집어 뽑고 누름판은 그대로 뽑아, 둘 다 공 자리가 위로 열린 그릇이 되어 받침이 필요 없어요"""
    sx = RB if k == 0 else -RB
    zc = C_H if disc == "head" else P_SEAT
    ball = mf.Manifold.sphere(R_SEAT, 96).translate((sx, 0.0, zc))
    return ball + _neck_sweep(disc, k)


def hook_profile():
    """(glm 이 짠 윤곽을 다듬어 씀) 고무줄 갈고리 판의 옆모습 (x, d): d = 원판 면에서 안쪽으로 잰 깊이의 음수(면 0, 홈 바닥 −HOOK_DEP).
    홈 벽(|x| = HOOK_RP)에서 45도로 올라오는 이빨 둘, 그 사이 틈(폭 HOOK_SLIT), 틈 끝의 눈(꼭대기가 45도 뾰족)"""
    rp, er, sw = HOOK_RP, HOOK_EYE, HOOK_SLIT
    zc = -HOOK_APEX - er * math.sqrt(2)
    fin = box(-rp - 0.5, -HOOK_DEP - 0.5, rp + 0.5, -0.3)
    eye = teardrop(er, 0.0, zc, up=1.0, n=48)
    slit = box(-sw / 2, -HOOK_DEP - 1.0, sw / 2, zc)
    zt = zc - er - 0.4
    under = Polygon([(-rp - 1, zt - (rp + 1 - sw / 2)), (-sw / 2, zt), (sw / 2, zt), (rp + 1, zt - (rp + 1 - sw / 2)),
                     (rp + 1, -HOOK_DEP - 5), (-rp - 1, -HOOK_DEP - 5)])
    g = fin.difference(unary_union([eye, slit, under])).buffer(0)
    if g.geom_type != "Polygon":
        g = max(g.geoms, key=lambda q: q.area)
    return g


def _hook_parts(z_face):
    """로컬(축 = z): 원판 면 z_face 에서 안쪽(−z)으로 판 둥근 홈과, 그 속에 남길 갈고리 판(옆모습을 y 로 HOOK_T 만큼 밀어 냄)"""
    pocket = cyl(HOOK_RP, z_face - HOOK_DEP, z_face + 1.0, n=64)
    g = hook_profile()
    fin = tf(K.prism(g, -HOOK_T / 2, HOOK_T / 2), [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, z_face]])   # (x, d, s) → (x, −s, z_face + d)
    fin = fin ^ cyl(HOOK_RP + 0.01, z_face - HOOK_DEP - 0.01, z_face, n=64)
    return pocket, fin


@lru_cache(None)
def head_local():
    """머리 로컬(축 = z, 아랫면 z = 0, 공 자리 A 가 방위 0, 손잡이 자리가 LEV_LOCAL)"""
    disc = cyl(R_D, 0.0, T_H, n=N_RIM)
    lx, ly = polar(LEVER_R, LEV_LOCAL)
    pad = cyl(PAD_R, PAD_Z0, T_H, n=64).translate((lx, ly, 0))
    neck = K.prism(LineString([(0, 0), (lx, ly)]).buffer(PAD_R - 0.5, cap_style=2), PAD_Z0, T_H)   # 끝은 손잡이 자리 원 속(같은 원을 겹치면 STL 에 틈)
    m = disc + pad + neck
    for k in range(2):
        m = m - _cup_cut("head", k)
    pocket, fin = _hook_parts(0.0)
    fin = tf(fin, [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, -1, 0]])            # 면 0 에서 위(머리 속, +z)로 판 홈 — 뒤집음
    pocket = tf(pocket, [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, -1, 0]])
    m = m - pocket + fin
    # 축 꼬치 구멍(위에서 막힌 구멍, 바닥은 45° 원뿔 — 뒤집어 뽑을 때 천장)
    r = K.FIT_D / 2
    m = m - (cyl(r, AX_FLAT, T_H + 1, n=48) + cyl(0.1, AX_FLAT - r + 0.1, AX_FLAT, r, n=48))
    m = m - (cyl(r, KNOB_FLAT, T_H + 1, n=48) + cyl(0.1, KNOB_FLAT - r + 0.1, KNOB_FLAT, r, n=48)).translate((lx, ly, 0))
    return m


def head_asm(psi):
    return _up(head_local().rotate((0.0, 0.0, TOP0 + psi)), Y_HB)


def head_print():
    """뽑는 자세: 머리 윗면(혀에 닿는 넓은 면)을 바닥에 — 로컬을 x 축 둘레로 180° 뒤집음"""
    return tf(head_local(), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, T_H]])


# ═════════════════ 누름판(아래 원판 + 귀) ═════════════════
COL_XZ = [(K.hole(h)[0], K.hole(h)[1] - K.BOARD_FRONT) for h in COL_HOLES]     # 조립 (x, z)
COL_LOCAL = [(x - X_AX, ZA - z) for x, z in COL_XZ]                              # 축 로컬 (x, y)
R_G = math.hypot(*COL_LOCAL[0])                                                  # 기둥 ~ 축 30.4
EAR_LOCAL = [angle_of(*c) - ALPHA for c in COL_LOCAL]                            # 누름판 로컬 방위


@lru_cache(None)
def platen_local():
    """누름판 로컬(축 = z, 아랫면 z = 0, 공 자리 A 가 방위 0 = 조립 방위 35°)"""
    disc = cyl(R_D, 0.0, T_P, n=N_RIM)
    m = disc
    for a in EAR_LOCAL:
        ex, ey = polar(R_G, a)
        m = m + K.prism(LineString([(0, 0), (ex, ey)]).buffer(EAR_R, 48), 0.0, T_P)
        m = m + cyl(EAR_R, 0.0, T_P + EAR_UP, n=64).translate((ex, ey, 0))
    for k in range(2):
        m = m - _cup_cut("platen", k)
    pocket, fin = _hook_parts(T_P)
    m = m - pocket + fin
    for a in EAR_LOCAL:
        ex, ey = polar(R_G, a)
        m = m - cyl(K.TURN_D / 2, -1.0, T_P + EAR_UP + 1.0, n=48).translate((ex, ey, 0))
    return m


def platen_asm(psi, dy=0.0):
    return _up(platen_local().rotate((0.0, 0.0, ALPHA)), y_platen(psi) + dy)


def platen_print():
    return platen_local()


# ═════════════════ 꼬치·고리 ═════════════════
BAND_R = HOOK_T / 2 + BAND_D + 0.2    # 고무줄 두 가닥이 갈고리 판 양옆을 지나 차지하는 반지름 3.2


def band_asm(psi, dy=0.0):
    """고무줄이 차지하는 자리(두 원판 면 사이, 축 둘레 반지름 BAND_R 원기둥 — 막대와 닿는지 볼 때만 씀)"""
    y0 = y_platen(psi) + dy + T_P
    y1 = Y_HB
    return _up(cyl(BAND_R, 0.0, y1 - y0, n=32), y0)


BAND_SIDE = HOOK_T / 2 + BAND_D / 2 + 0.05      # 갈고리 판 양옆을 지나는 고무줄 가닥 가운데(판 면에서 0.05 띄움)
BAND_SIT = HOOK_APEX + BAND_D / 2 * math.sqrt(2) + 0.05   # 눈 꼭대기(45도 뾰족)에 걸린 가닥 가운데의 면에서 깊이


def band_show(psi, dy=0.0):
    """고무줄 고리 입체(지름 BAND_D 관): 누름판 눈을 꿴 가닥 → 갈고리 판 양옆으로 홈 입구까지 → 두 원판 사이(비틀린 채 곧게) → 머리 홈 입구 → 머리 눈을 꿴 가닥"""
    yp = y_platen(psi) + dy

    def at(local, rot, y0):
        x, y, z = local
        c, s_ = math.cos(rot * DEG), math.sin(rot * DEG)
        return (X_AX + c * x - s_ * y, y0 + z, ZA - (s_ * x + c * y))
    pts = []
    for sd in (1.0, -1.0):
        pts.append([at((0.0, sd * BAND_SIDE, T_P - BAND_SIT), ALPHA, yp), at((0.0, sd * BAND_SIDE, T_P + 0.2), ALPHA, yp),
                    at((0.0, sd * BAND_SIDE, -0.2), TOP0 + psi, Y_HB), at((0.0, sd * BAND_SIDE, BAND_SIT), TOP0 + psi, Y_HB)])
    loop = pts[0] + pts[1][::-1]
    r = BAND_D / 2
    sph = [mf.Manifold.sphere(r, 12).translate(tuple(q)) for q in loop]
    hulls = [mf.Manifold.batch_hull([sph[i], sph[(i + 1) % len(sph)]]) for i in range(len(sph))]
    return mf.Manifold.batch_boolean(hulls, mf.OpType.Add)


def band_len(psi):
    """고무줄 고리를 두 눈에 건 길이의 절반(늘이지 않은 둘레의 절반과 견줌): 두 눈 꼭대기 사이 + 눈을 꿰는 판 두께"""
    d = (Y_HB + HOOK_APEX) - (y_platen(psi) + T_P - HOOK_APEX)
    return d + HOOK_T


def band_force(psi, c_nat, e):
    """고무줄 두 가닥의 당김(뉴턴): 고무는 늘인 비 λ 에서 응력 E/3 (λ − 1/λ²)(신-후크 고무)"""
    lam = band_len(psi) / (c_nat / 2)
    if lam <= 1.0:
        return 0.0, lam
    a = math.pi * (BAND_D / 2) ** 2
    return 2 * a * e / 3 * (lam - 1 / lam ** 2), lam


def axle_asm(psi=0.0):
    y0 = Y_HB + AX_FLAT
    return _up(cyl(K.SKEWER_D / 2, 0.0, SK_AXLE, n=32), y0)


def ring_asm():
    return _vert(Point(X_AX, ZA).buffer(K.RING_OD / 2, 48).difference(Point(X_AX, ZA).buffer(K.RING_D / 2, 48)), Y_TG1, Y_TG1 + RING_T)


def knob_xz(psi):
    a = TOP0 + psi + LEV_LOCAL
    lx, ly = polar(LEVER_R, a)
    return X_AX + lx, ZA - ly


def knob_asm(psi):
    x, z = knob_xz(psi)
    y0 = Y_HB + KNOB_FLAT
    return _vert(Point(x, z).buffer(K.SKEWER_D / 2, 32), y0, y0 + SK_KNOB)


def knob_tip_y():
    return Y_HB + KNOB_FLAT + SK_KNOB


def column(i):
    x, z = COL_XZ[i]
    return _vert(Point(x, z).buffer(K.SKEWER_D / 2, 32), 0.0, SK_COL)


def pin_skewer(h):
    hx, hy = K.hole(h)
    return K.prism(Point(hx, hy).buffer(K.SKEWER_D / 2, 32), -K.BOARD_T - 2.0, PIN_Z1)


# ═════════════════ 틀(뒤판에 붙는 C 자 틀) ═════════════════
STOP_X = (22.0, 27.0)                            # 지레 멈춤 턱 x 범위: 머리 원판(반지름 22.5)이 지나가지 않는 곳까지 — 손잡이 자리 덩이의 튀어나온 곳만 닿아요


def _pad_back_z(psi, x0=STOP_X[0] + 1.0):
    """손잡이 자리 덩이(반지름 PAD_R)가 x ≥ x0 에서 가장 뒤로 오는 z"""
    x, z = knob_xz(psi)
    dx = max(0.0, x0 - x)
    return z - math.sqrt(max(PAD_R ** 2 - dx * dx, 0.0))


STOP_ZF = _pad_back_z(PSI_AMP + 1.6)             # 지레 멈춤 턱 앞면: 쉬는 자세에서 1도 남짓 더 돌면 닿음(실제 입체로 잰 값은 검사에)


def frame_parts():
    """틀 조각: (이름, 입체) — 조립 좌표"""
    out = []
    pin_y = max(K.hole(h)[1] for h in PIN_HOLES)
    back = unary_union([box(-BACK_HW, K.BASE_TOP, BACK_HW, pin_y + 7.0), box(-22.0, K.BASE_TOP, 22.0, Y_TG1 - 1.0)])   # 혀 윗면과 같은 높이로 두면 STL 에 겹친 면
    out.append(("back", K.prism(back, 0.0, T_B)))
    for s in (-1, 1):
        x0, x1 = sorted((s * RIB[0], s * RIB[1]))
        out.append(("rib", bx(x0, x1, FOOT_Y1 - 0.01, RIB[3], 0.0, RIB[2])))
    for h in PIN_HOLES:
        hx, hy = K.hole(h)
        out.append(("pinboss", K.prism(Point(hx, hy).buffer(6.0, 64), 0.0, PIN_Z1 + 3.0)))
    tongue = unary_union([box(-TONGUE_HW, 0.0, TONGUE_HW, ZA), Point(X_AX, ZA).buffer(TONGUE_R, 64)])
    out.append(("tongue", _vert(tongue, Y_TG0, Y_TG1)))
    foot = unary_union([box(-46.0, 0.0, 46.0, T_B), Point(X_AX, ZA).buffer(ANVIL_R, 96)]
                       + [Point(x, z).buffer(6.5, 64) for x, z in COL_XZ]).convex_hull
    out.append(("foot", _vert(foot, K.BASE_TOP, FOOT_Y1)))
    anv = teardrop(ANVIL_R, X_AX, ZA, up=-1.0, n=128).intersection(box(-60, 0.0, 60, 80))
    out.append(("anvil", _vert(anv, FOOT_Y1 - 0.01, ANVIL_Y1)))
    stop = box(STOP_X[0] - 0.01, 0.0, STOP_X[1], STOP_ZF)
    out.append(("stop", _vert(stop, STOP_Y[0] + 1.0, STOP_Y[1] - 1.0)))
    return out


@lru_cache(None)
def frame_asm():
    m = None
    for _, p in frame_parts():
        m = p if m is None else m + p
    # 축 꼬치 구멍(혀): 뽑을 때 앞(+z)이 위 → 앞쪽 뾰족
    m = m - _vert(teardrop(K.TURN_D / 2, X_AX, ZA, up=1.0), Y_TG0 - 1.0, Y_TG1 + 1.0)
    # 기둥 꼬치 구멍(발, 꼭 끼움)
    for x, z in COL_XZ:
        m = m - _vert(teardrop(K.FIT_D / 2, x, z, up=1.0), K.BASE_TOP - 1.0, ANVIL_Y1 + 1.0)
    # 고정 꼬치 구멍(뒤에서, 막힌 끝은 45° 원뿔)
    for h in PIN_HOLES:
        hx, hy = K.hole(h)
        rh, zt = K.FIT_D / 2, PIN_Z1 + 0.5
        m = m - (cyl(rh, -1.0, zt, n=48) + cyl(rh, zt, zt + rh - 0.1, 0.1, n=48)).translate((hx, hy, 0))
    return m


def frame_print():
    """뽑는 자세: 뒤판에 닿는 면(z = 0)이 바닥 — 조립 좌표 그대로"""
    return frame_asm()


# ═════════════════ 무대 ═════════════════
@lru_cache(None)
def statics():
    board = bx(-115, 115, K.BASE_TOP, 173, -K.BOARD_T, 0)
    for h in PIN_HOLES:
        hx, hy = K.hole(h)
        board = board - K.prism(K.fit_hole(hx, hy), -K.BOARD_T - 1, 1)
    base = bx(-120, 120, 0, K.BASE_TOP, -33, BASE_FRONT)
    for x, z in COL_XZ:
        base = base - _vert(K.fit_hole(x, z), -1.0, K.BASE_TOP + 1.0)
    return dict(board=board, base=base, frame=frame_asm(), pin0=pin_skewer(PIN_HOLES[0]), pin1=pin_skewer(PIN_HOLES[1]),
                col0=column(0), col1=column(1))


NM = dict(board="뒤판", base="바닥판", frame="틀", pin0="고정 꼬치 " + PIN_HOLES[0], pin1="고정 꼬치 " + PIN_HOLES[1],
          col0="기둥 " + COL_HOLES[0], col1="기둥 " + COL_HOLES[1], head="머리", platen="누름판", bar0="막대 A", bar1="막대 B",
          band="고무줄", axle="축 꼬치", ring="멈춤 고리", knob="손잡이 꼬치")


def movers(psi, spin=0.0):
    return dict(head=head_asm(psi), platen=platen_asm(psi), bar0=bar_asm(psi, 0, spin), bar1=bar_asm(psi, 1, spin),
                band=band_show(psi), axle=axle_asm(psi), ring=ring_asm(), knob=knob_asm(psi))


# ═════════════════ 실제 입체로 재기 ═════════════════
def measure_drop(psi_list, place, overlap, dy_lo=-3.0, dy_hi=3.0, it=22, eps=1e-3):
    """(glm 이 짠 반 가르기를 줄여 씀) 자세마다 누름판을 dy 만큼 올렸을 때 막대와 겹침이 eps 이하인 가장 큰 dy"""
    out = []
    for psi in psi_list:
        def tot(dy):
            bars, plate = place(psi, dy)
            return sum(overlap(b, plate) for b in bars)
        if tot(dy_hi) <= eps:
            out.append((psi, dy_hi))
            continue
        if tot(dy_lo) > eps:
            out.append((psi, dy_lo))
            continue
        lo, hi = dy_lo, dy_hi
        for _ in range(it):
            mid = 0.5 * (lo + hi)
            if tot(mid) <= eps:
                lo = mid
            else:
                hi = mid
        out.append((psi, lo))
    return out


def _bars_for(psi, dy, spin=0.0, mode="press"):
    """누름판이 dy 만큼 비킨 자리에서 머리 공 자리와 누름판 공 자리를 잇는 막대(press: 두 공이 방 바깥 끝, hang: 두 공이 방 안쪽 끝 쪽)"""
    t = twist(psi)
    out = []
    for k in range(2):
        top = t["top"][k]
        bot = t["bot"][k] + np.array([0.0, dy, 0.0])
        u = (top - bot) / np.linalg.norm(top - bot)
        if mode == "press":
            p0 = top + SEAT_G * u - L_BAR * u          # 위 공이 머리 방 바깥 끝(위)에 닿게
        else:
            p0 = top - SEAT_G * u - L_BAR * u          # 위 공이 매달림 쪽(아래)으로 0.2 내려앉음
        out.append(tf(bar_local(), _frame_of(p0, u, spin)))
    return out


@lru_cache(None)
def press_curve():
    """누를 때: 실제 머리·막대·누름판 입체로, 누름판을 올려 막대 아래 공이 방 바닥에 닿는 높이 → 누름판 아랫면 높이"""
    res = measure_drop(PSI_LIST, lambda psi, dy: (_bars_for(psi, dy), platen_asm(psi, dy)), ovl, dy_lo=-0.25, dy_hi=0.5, it=16)
    return [(psi, y_platen(psi) + dy) for psi, dy in res]


def r_thrust():
    """머리 윗면이 혀 아랫면에 닿는 넓이의 축에서 평균 거리(마찰 돌림힘 팔)"""
    tg = unary_union([box(-TONGUE_HW, 0.0, TONGUE_HW, ZA), Point(X_AX, ZA).buffer(TONGUE_R, 64)])
    g = tg.intersection(Point(X_AX, ZA).buffer(R_D, 128)).difference(Point(X_AX, ZA).buffer(K.TURN_D / 2, 32))
    xs = np.linspace(g.bounds[0], g.bounds[2], 120)
    zs = np.linspace(g.bounds[1], g.bounds[3], 120)
    from shapely import vectorized
    X, Z = np.meshgrid(xs, zs)
    inside = vectorized.contains(g, X, Z)
    return float(np.hypot(X[inside] - X_AX, Z[inside] - ZA).mean())


def _rates(psi, d=0.05):
    """막대 방향이 머리·누름판에 대해 도는 빠르기(라디안 / 머리 1 라디안) — glm 이 짠 유한 차분과 같은 셈"""
    def u(p, disc):
        return _bar_dir_local(p, 0, disc)
    out = []
    for disc in ("head", "platen"):
        a, b = u(psi + d, disc), u(psi - d, disc)
        out.append(math.acos(max(-1.0, min(1.0, float(a @ b)))) / (2 * d * DEG))
    return out


def press_force(psi, mu, hand=HAND_N):
    """손 힘으로 누르는 힘. 일의 셈: 손 돌림힘 = 누름판 힘 × 내려가는 빠르기 + 마찰(혀 아랫면, 공 이음 넷, 안내 기둥 둘)"""
    t = twist(psi)
    tilt = t["tilt"] * DEG
    phi = t["phi"] * DEG
    tau = hand * LEVER_R
    wt, wb = _rates(psi)
    Hp = dH_dphi(psi)
    Pb = tau / (Hp + mu * (r_thrust() + R_BALL * (wt + wb) / math.cos(tilt)))
    guide = mu * math.tan(tilt) * RB * math.cos(phi / 2) / R_G
    return dict(Pb=Pb, Pout=Pb * (1.0 - guide), F_bar=Pb / (2 * math.cos(tilt)), T=Pb * math.tan(tilt) * RB * math.cos(phi / 2), tilt=t["tilt"])


def bore_len():
    """누름판 귀의 기둥 구멍 길이(실제 누름판 입체를 기둥 자리 세로로 잘라 잼)"""
    m = platen_asm(0.0)
    x, z = COL_XZ[0]
    zz = z + K.TURN_D / 2 + 0.5                                           # 구멍 벽 속
    g = slice_x(m, x).intersection(box(-10, zz - 0.2, 200, zz + 0.2))     # (y, z) 얇은 띠
    ys = [p.bounds for p in getattr(g, "geoms", [g]) if not p.is_empty]
    return max(b[2] for b in ys) - min(b[0] for b in ys)


def mu_jam(psi, e=0.0):
    """누름판이 기둥에 끼기 시작하는 마찰 계수: 막대가 누름판을 비트는 돌림힘을 두 기둥이 받는 힘, 누르는 힘이 e 만큼 비켜 걸려 귀가 기울어 받는 힘"""
    t = twist(psi)
    k_t = math.tan(t["tilt"] * DEG) * RB * math.cos(t["phi"] * DEG / 2) / R_G
    k_e = 2.0 * e / bore_len()
    return 1.0 / (k_t + k_e)


def bar_section():
    """막대 몸을 가운데에서 자른 실제 단면"""
    return K.D.man_slice(tf(bar_local(), [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0]]), L_BAR / 2)


def hertz(F, r1=R_BALL, r2=R_SEAT, E=E_PLA, nu=0.35):
    """(glm 이 짠 식) 공이 오목한 공 자리에 눌릴 때 닿는 원 반지름·가장 큰 누름"""
    R = 1.0 / (1.0 / r1 - 1.0 / r2)
    Es = E / (2 * (1 - nu * nu))
    a = (3 * F * R / (4 * Es)) ** (1 / 3)
    return dict(a=a, p0=3 * F / (2 * math.pi * a * a), pm=F / (math.pi * a * a))


def frame_stress(P):
    """머리가 혀를 P 로 밀어 올리고 누름판이 모루를 P 로 누를 때(둘 다 축 위) C 자 틀의 단면 응력(실제 틀을 잘라 봄)"""
    m = frame_asm()
    out = []
    # 혀 뿌리: 뒤판 앞면 조금 앞에서 세로로 자름 → (x, y), 혀 부분
    g = slice_z(m, T_B + 0.3).intersection(box(-30, Y_TG0 - 0.5, 30, Y_TG1 + 1))
    p = _props(g)
    M = P * (ZA - (T_B + 0.3))
    out.append(("혀 뿌리", M * p["dv"] / p["Iu"], "층 사이", LAYER_OK))
    # 발 뿌리
    g = slice_z(m, T_B + 0.3).intersection(box(-60, K.BASE_TOP - 1, 60, FOOT_Y1 + 0.5))
    p = _props(g)
    out.append(("발 뿌리", P * (ZA - (T_B + 0.3)) * p["dv"] / p["Iu"], "층 사이", LAYER_OK))
    # 뒤판(가로로 자름): 당김 + 굽힘
    for y in (30.0, 54.0, 66.0):
        g = slice_y(m, y).intersection(box(-60, -1, 60, 40))
        p = _props(g)
        M = P * (ZA - p["cv"])
        out.append((f"뒤판 높이 {y:g}", P / p["A"] + M * p["dv"] / p["Iu"], "층을 따라감", INLAYER_OK))
    return out


def head_bend(F):
    """눌린 자세에서 혀 끝보다 앞에 오는 공 자리 B 의 힘 F 를 머리가 굽혀 혀 쪽으로 넘길 때(혀 끝 z 에서 세로로 자른 실제 머리)"""
    t = twist(-PSI_AMP)
    zb = max(p[2] for p in t["top"])
    zt = ZA + TONGUE_R
    g = slice_z(head_asm(-PSI_AMP), zt)
    p = _props(g)
    return dict(d=zb - zt, sigma=F * max(0.0, zb - zt) * p["dv"] / p["Iu"], zb=zb)


def frame_pin_pull(G, F):
    """(glm 이 짠 것과 대조함) 틀이 바닥판 위에 서서 뒤판에 기대 있고 고정 꼬치 둘만 틀을 뒤판 쪽으로 붙잡을 때(꼬치는 뽑히는 힘만),
    힘 F(뉴턴)가 점 G 에 걸려 틀이 (1) 발 앞 모서리를 축으로 앞으로 넘어지거나 (2) 뒤판에 닿는 판의 옆 모서리를 축으로 비틀려 떨어지려 할 때
    꼬치 하나가 받는 가장 큰 뽑는 힘(굳은 틀이 돌며 축에서 먼 꼬치일수록 많이 받는 비례 나눔) — n134 의 셈과 같은 방법"""
    pins = [K.hole(h) for h in PIN_HOLES]
    best = (0.0, "")
    zf = FOOT_FRONT
    v = np.array([0.0, -(G[2] - zf), G[1] - K.BASE_TOP])
    M = float(np.dot(F, v))
    if M > 0:
        vz = [py - K.BASE_TOP for px, py in pins]
        best = max(best, (M * max(vz) / sum(q * q for q in vz), "발 앞 모서리로 넘어짐"))
    for xe in (-BACK_HW, BACK_HW):
        sg = 1.0 if xe > 0 else -1.0
        v = np.array([G[2], 0.0, sg * (xe - G[0])])
        M = float(np.dot(F, v))
        if M > 0:
            vz = [max(sg * (xe - px), 0.0) for px, py in pins]
            best = max(best, (M * max(vz) / sum(q * q for q in vz), "판 옆 모서리로 비틀림"))
    return best


def pin_pull_worst():
    """손 10 뉴턴을 손잡이 쥐는 곳(꼬치 끝에서 7.5 mm 아래)에 14 방향으로, 머리 각 9 자세에서. 손으로 돌리는 돌림힘이 멈춤 턱·모루로 틀에 돌아오는 몫은
    두 꼬치가 짝힘으로 받아요(돌림힘 ÷ 두 꼬치 사이)"""
    dirs = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]
    dirs += [(a / math.sqrt(2), 0, b / math.sqrt(2)) for a in (1, -1) for b in (1, -1)]
    dirs += [(0, a / math.sqrt(2), b / math.sqrt(2)) for a in (1, -1) for b in (1, -1)]
    worst = (0.0, "", 0.0)
    (x0, _), (x1, _) = K.hole(PIN_HOLES[0]), K.hole(PIN_HOLES[1])
    couple = HAND_N * LEVER_R / abs(x1 - x0)
    for psi in PSI_LIST:
        x, z = knob_xz(psi)
        G = np.array([x, knob_tip_y() - 7.5, z])
        for d in dirs:
            f, mode = frame_pin_pull(G, HAND_N * np.array(d, float))
            if f + couple > worst[0]:
                worst = (f + couple, mode, psi)
    return worst


# ═════════════════ 검사 도우미 ═════════════════
def _overlap_all(psi, spin=0.0):
    S = statics()
    M = movers(psi, spin)
    pcs = {**S, **M}
    worst, where = 0.0, ""
    keys = list(pcs)
    for i, ka in enumerate(keys):
        for kb in keys[i + 1:]:
            if ka in S and kb in S:
                continue
            v = ovl(pcs[ka], pcs[kb])
            if v > worst:
                worst, where = v, f"{NM.get(ka, ka)}·{NM.get(kb, kb)}"
    return worst, where


def _static_overlap():
    S = statics()
    worst, where = 0.0, ""
    keys = list(S)
    for i, ka in enumerate(keys):
        for kb in keys[i + 1:]:
            v = ovl(S[ka], S[kb])
            if v > worst:
                worst, where = v, f"{NM[ka]}·{NM[kb]}"
    return worst, where


def _ball(psi, k, end):
    """막대 k 의 공 하나(end = 'top' / 'bot')만 — 고무줄에 눌려 공 자리 바깥 끝에 닿은 자리, 그리고 막대가 공을 미는 방향(바깥쪽)"""
    t = twist(psi)
    top, bot = t["top"][k], t["bot"][k]
    u = (top - bot) / np.linalg.norm(top - bot)
    c = top + SEAT_G * u if end == "top" else bot - SEAT_G * u
    s = mf.Manifold.sphere(R_BALL, 48)
    return s.translate(tuple(c)), (u if end == "top" else -u)


def cup_hold_test(step=1.0):
    """공이 오목한 자리에서 빠지지 않나: 막대 힘은 늘 공을 자리 바깥쪽 u 로 밀어요(고무줄 + 누르는 힘). 공만(지름 9 구)을 u 와 90도 안쪽의
    여러 방향(u 쪽 반구, 26 방향)으로 1 mm 옮겨 원판과 겹치면 막힘 — 힘을 거슬러 되돌아가지 않고는 못 빠져요. 세 자세 × 공 넷"""
    free, n = [], 0
    for psi in (PSI_AMP + 1.0, 0.0, -PSI_AMP):
        hd, pl = head_asm(psi), platen_asm(psi)
        for k in range(2):
            for end, disc in (("top", hd), ("bot", pl)):
                b, u = _ball(psi, k, end)
                e1 = np.cross(u, [0.31, 0.83, 0.47])
                e1 /= np.linalg.norm(e1)
                e2 = np.cross(u, e1)
                for el in (0.0, 30.0, 60.0, 90.0):
                    for az in (range(0, 360, 45) if el < 90 else (0,)):
                        w = math.cos(el * DEG) * (math.cos(az * DEG) * e1 + math.sin(az * DEG) * e2) + math.sin(el * DEG) * u
                        n += 1
                        if ovl(b.translate(tuple(step * w)), disc) < 1e-3:
                            free.append((psi, k, end, el, az))
    return n, free


def cup_rim_margin():
    """공을 미는 방향이 공 자리 테두리(구면이 원판 면을 만나는 원)에서 몇 도 안쪽인가(가장 작은 값)"""
    rim = math.degrees(math.asin(CUP_D / R_SEAT))
    worst = 90.0
    for psi in np.linspace(-PSI_AMP, PSI_AMP + 1.0, 17):
        t = twist(psi)
        worst = min(worst, 90.0 - t["tilt"] + rim)
    return worst, rim


def band_hook_test():
    """갈고리: 고무줄 한 가닥(지름 BAND_D, 판을 꿰는 방향 y)이 눈 꼭대기에 걸린 자리에서, 원판 면 쪽(고무줄이 당기는 쪽)이나 옆으로
    1 mm 옮기면 갈고리 판에 막히는지(누름판 로컬). 빠지는 길은 틈을 따라 면에서 멀어지는 쪽 하나뿐"""
    pl = platen_local()
    zc = T_P - BAND_SIT
    strand = tf(cyl(BAND_D / 2, -HOOK_T / 2 - 1.0, HOOK_T / 2 + 1.0, n=24), [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, zc]])
    here = ovl(strand, pl)
    blocked = []
    for a in range(0, 181, 15):                      # 0 = +x, 90 = 면 쪽(+z), 180 = −x
        w = (math.cos(a * DEG), 0.0, math.sin(a * DEG))
        blocked.append(ovl(strand.translate(tuple(1.0 * np.array(w))), pl) > 1e-3)
    down = ovl(strand.translate((0.0, 0.0, -2.0)), pl)  # 틈으로 내려가는 길
    zt = -HOOK_APEX - HOOK_EYE * math.sqrt(2) - HOOK_EYE - 0.4
    return dict(here=here, blocked=all(blocked), down=down, slit=HOOK_SLIT, under=zt + HOOK_DEP)


def mass_g(m, fill=1.0):
    return vol(m) / 1000.0 * 1.24 * fill


def band_need():
    """누름판을 끌어 올리는 데 드는 힘: 누름판 + 막대 둘 무게(속이 꽉 찬 것으로 셈) + 막대 비틂이 기둥에 거는 마찰(마찰 0.5)"""
    w = (mass_g(platen_local()) + 2 * mass_g(bar_local())) * 9.81e-3
    return w


def _finger(psi):
    """손가락(지름 16 mm 원기둥이 손잡이 꼬치 끝 15 mm 를 감싸고 끝에서 5 mm 더 나간 자리)"""
    x, z = knob_xz(psi)
    yt = knob_tip_y()
    return _vert(Point(x, z).buffer(8.0, 48), yt - 15.0, yt + 5.0)


def _rest_stop():
    """지레를 쉬는 자세보다 더 돌려(위에서 보아 시계 반대) 손잡이 자리 덩이가 멈춤 턱에 닿는 머리 각"""
    fr = frame_asm()
    lo, hi = PSI_AMP, PSI_AMP + 6.0
    for _ in range(16):
        mid = (lo + hi) / 2
        if ovl(head_asm(mid), fr) > 1e-3:
            hi = mid
        else:
            lo = mid
    return lo


def _anvil_stop():
    """눌린 자세 근처에서 누름판이 모루에 닿는 머리 각(누름판 입체를 그 각의 자리에 두고 모루와 겹치기 시작하는 각)"""
    fr = frame_asm()
    lo, hi = -PSI_AMP + 2.0, -PSI_AMP - 3.0
    for _ in range(16):
        mid = (lo + hi) / 2
        if ovl(platen_asm(mid, 0.0045), fr) > 1e-3:
            hi = mid
        else:
            lo = mid
    return lo


def _bar_gap(psi):
    return bar_asm(psi, 0).min_gap(bar_asm(psi, 1), 20.0)


def _assembly_row():
    """조립 순서를 실제 입체로: (1) 막대 둘의 아래 공을 누름판 공 자리에 위에서 (2) 머리를 위에서 내려 위 공을 머리 공 자리에
    (3) 덩어리(머리·막대·누름판·고무줄)를 앞에서 혀 밑으로 (4) 축 꼬치를 위에서 (5) 멈춤 고리 (6) 기둥 꼬치를 위에서 귀·발·바닥판까지 (7) 손잡이 꼬치. 겹침이 가장 큰 곳"""
    S = statics()
    worst = [0.0, ""]

    def test(label, m, placed):
        for kk, mb in placed.items():
            v = ovl(m, mb)
            if v > worst[0]:
                worst[0], worst[1] = v, f"{label}·{NM.get(kk, kk)}"

    psi = PSI_AMP
    M = movers(psi)
    # (1) 막대를 누름판 공 자리에 위에서(막대는 쉬는 자세의 기울기 그대로)
    for k in range(2):
        for dy in (12.0, 6.0, 3.0, 1.5, 0.5, 0.0):
            test(f"막대 {'AB'[k]}(누름판 위 {dy:g} mm)", M[f"bar{k}"].translate((0, dy, 0)), {"platen": M["platen"]})
    # (2) 머리를 위에서 내림(막대 둘이 서 있는 채)
    for dy in (12.0, 6.0, 3.0, 1.5, 0.5, 0.0):
        test(f"머리({dy:g} mm 위)", M["head"].translate((0, dy, 0)), {"bar0": M["bar0"], "bar1": M["bar1"], "platen": M["platen"]})
    # (3) 덩어리를 앞에서
    placed = {k: S[k] for k in ("board", "base", "frame", "pin0", "pin1")}
    grp = ["head", "platen", "bar0", "bar1", "band"]
    for dz in (70.0, 50.0, 30.0, 15.0, 8.0, 3.0, 0.0):
        for g in grp:
            test(f"{NM[g]}(덩어리 {dz:g} mm 앞)", M[g].translate((0, 0, dz)), placed)
    placed.update({g: M[g] for g in grp})
    for dy in (40.0, 20.0, 8.0, 0.0):
        test(f"축 꼬치({dy:g} mm 위)", M["axle"].translate((0, dy, 0)), placed)
    placed["axle"] = M["axle"]
    for dy in (20.0, 8.0, 0.0):
        test(f"멈춤 고리({dy:g} mm 위)", M["ring"].translate((0, dy, 0)), placed)
    placed["ring"] = M["ring"]
    for i in range(2):
        for dy in (60.0, 40.0, 25.0, 10.0, 0.0):
            test(f"기둥 {COL_HOLES[i]}({dy:g} mm 위)", S[f"col{i}"].translate((0, dy, 0)), placed)
        placed[f"col{i}"] = S[f"col{i}"]
    for dy in (30.0, 10.0, 0.0):
        test(f"손잡이 꼬치({dy:g} mm 위)", M["knob"].translate((0, dy, 0)), placed)
    return worst


# ═════════════════ 안내 글 ═════════════════
def _drop_table():
    """실제 입체로 잰 누름판 높이 → 지레를 쉬는 자세에서 돌린 각마다 내려간 거리"""
    pc = press_curve()
    y0 = pc[0][1]
    return [(PSI_AMP - psi, y0 - y) for psi, y in pc]


def _fmt1(v):
    return f"{v:.1f}"


def _cut_counts():
    cnt = {}
    for s_ in SKEWERS:
        cnt[s_["len"]] = cnt.get(s_["len"], 0) + s_["count"]
    return cnt


def _cut_text():
    return ", ".join(f"{l_} mm {n_}개" for l_, n_ in sorted(_cut_counts().items()))


def _step_text():
    dt = _drop_table()
    first, last = dt[1][1] - dt[0][1], dt[-1][1] - dt[-2][1]
    total = dt[-1][1]
    return [
        f"무대는 그대로 세워 둬요. 꼬치를 표대로 잘라요: {_cut_text()}예요. 자른 끝은 사포로 다듬어요.",
        f"틀(ㄷ 자 모양이에요. 위쪽 팔은 혀, 아래쪽 받침은 발이에요)을 바닥판 위에 세우고 뒤판에 딱 붙여요. "
        f"뒤판 뒤에서 {PIN_HOLES[0]}·{PIN_HOLES[1]} 구멍에 {SK_PIN} mm 꼬치를 하나씩 꽂아요. 꼬치를 틀 속까지 밀어 넣어요.",
        "누름판(아래 원판)을 귀(옆으로 튀어나온 꼬치 구멍 자리)가 위로 솟은 쪽이 위로 오게 책상에 놓아요. "
        "고무줄 한쪽 끝을 누름판 가운데 둥근 홈 속 갈고리의 이빨 밑으로 밀어 넣고 위로 당겨요. "
        "그러면 고무줄이 이빨 사이 좁은 틈을 지나 위쪽의 작은 둥근 구멍에 걸려요. "
        "그다음 막대 두 개의 공(막대 끝의 둥근 알) 한쪽을 누름판의 오목한 공 자리 둘에 하나씩 올려놓아요.",
        "머리(윗 원판, 손잡이 자리가 튀어나온 것)를 아랫면이 누름판을 보게 들어요. "
        "고무줄의 다른 끝을 머리 아랫면 가운데 홈 속 갈고리에, 앞 단계처럼 이빨 밑으로 밀어 넣어 걸어요. "
        "두 막대가 위에서 보아 같은 쪽으로 비스듬히 기울어 앞에서 X 자로 보이게 세워요. "
        "머리를 내려 위쪽 공이 머리의 공 자리에 들어가게 해요. 손을 놓으면 고무줄이 두 원판을 당겨 막대가 두 공 자리 사이에 끼어요.",
        "손잡이 자리가 오른쪽을 보게 하고, 머리·막대·누름판을 한 덩어리로 들어 틀 앞에서 넣어요. "
        "머리는 틀 위쪽 팔(혀) 밑으로, 누름판은 모루(누름판이 내려와 멈추는 둥근 받침) 위로 밀어 넣어요. "
        "머리 가운데 구멍이 혀의 구멍 바로 밑에 오게 맞춰요.",
        f"{SK_AXLE} mm 꼬치를 혀 위에서 혀의 구멍에 넣고, 그 밑 머리 가운데 구멍 끝까지 꽉 밀어 넣어요. "
        f"혀 위로 나온 꼬치에 두꺼운 멈춤 고리({RING_T:g} mm 두께)를 끼워 혀에 닿게 해요. 머리는 이 고리에 매달려 혀 밑에서 돌아요.",
        f"{SK_COL} mm 꼬치 두 개를 누름판 귀의 구멍에 위에서 꽂아요. 틀 발을 지나 바닥판 구멍({COL_HOLES[0].replace('바닥 ', '')}·{COL_HOLES[1].replace('바닥 ', '')})까지 밀어 넣어요. "
        "이 두 기둥이 누름판을 돌지 못하게 잡아서, 누름판은 위아래로만 움직여요.",
        f"{SK_KNOB} mm 꼬치를 손잡이 자리의 구멍에 위에서 끝까지 꽂아요. 이것이 손잡이예요.",
        f"손잡이를 위에서 보아 시계 방향으로 80도 돌려 앞으로 당겨요. 막대가 곧게 서면서 누름판이 모두 {total:.1f} mm 내려가 모루에 닿아요. "
        f"처음 10도 동안에는 {first:.1f} mm 내려가고, 마지막 10도 동안에는 {last:.1f} mm 만 내려가요. 마지막에는 힘이 가장 커서 아주 세게 눌려요. "
        "되돌리면 고무줄이 누름판을 끌어 올리고 막대가 다시 비스듬해져요. 고무줄이 막대를 늘 두 공 자리 사이에 눌러 두어서, 방향을 바꿔도 손잡이가 헛돌지 않아요. "
        "누름판을 손으로 잡아당기면 막대 끝 공이 공 자리에서 빠지니 잡아당기지 않아요. 누름판과 모루 사이에는 손가락을 넣지 않아요.",
    ]


STEP_TEXT = None    # GUIDE 를 만들 때 채움


def _guide():
    dt = _drop_table()
    st = _step_text()
    gain0 = LEVER_R / dH_dphi(PSI_AMP)
    gain1 = LEVER_R / dH_dphi(-PSI_AMP)
    m0, m1 = M_LEVER / dH_dphi(PSI_AMP), M_LEVER / dH_dphi(-PSI_AMP)
    f1 = press_force(-PSI_AMP, 0.0)
    tab = ", ".join(f"{a:.0f}도 {d:.1f} mm" for a, d in dt[::2])
    return dict(
        principle=f"막대는 길이가 변하지 않아요. 머리(윗 원판)를 돌리면 비스듬하던 막대가 곧게 서요. 막대가 서면 두 원판 사이가 벌어져요. "
                  f"머리는 틀에 붙들려 못 올라가니, 누름판(아래 원판)이 내려가요. 실제 부품으로 잰 값은 이래요. 손잡이를 돌린 각과 누름판이 내려간 거리는 {tab}예요. "
                  f"막대가 비스듬할 때는 조금만 돌려도 많이 내려가고, 곧게 설수록 조금씩 내려가요. 손은 길게 움직이고 누름판은 짧게 움직여서, 그만큼 힘이 커져요. "
                  f"처음에는 손으로 미는 힘의 {gain0:.1f}배쯤, 끝에서는 {gain1:.1f}배쯤으로 눌러요(마찰이 없다고 쳤을 때). 이런 짜임을 토글(곧게 펴질수록 힘이 커지는 짜임)이라고 해요. "
                  "두 원판 가운데의 작은 고무줄은 누름판을 늘 머리 쪽(위)으로 당겨요. 그래서 되돌리면 누름판이 따라 올라와요.",
        steps=st,
        ask=["손잡이를 처음 10도 돌릴 때와 마지막 10도 돌릴 때, 누름판이 내려가는 거리를 재어 비교해 보세요. 어느 쪽에서 힘이 더 세게 날까요?",
             "막대가 완전히 곧게 서는 데까지 돌리면 누름판은 더 내려갈 수 있을까요? 그때 누르는 힘은 어떻게 될까요?",
             "막대를 더 길게 만들면 같은 각을 돌릴 때 누름판이 내려가는 거리는 어떻게 바뀔까요?"],
        simplify=[
            f"모델(책의 기계를 본뜬 3D 설계)의 막대 끝 공은 지름 {2 * M_BALL_R:g} mm, 막대는 지름 {2 * M_BAR_R:g} mm 라서 프린터로 뽑으면 너무 가늘어 부러져요. "
            f"그래서 공을 지름 {2 * R_BALL:g} mm 로, 막대 몸을 마주 보는 변 사이 {2 * BAR_FLAT:.1f} mm 인 팔각형(변이 여덟 개인 모양)으로 키웠어요. "
            f"끝에서 막대 하나가 받는 힘은 손 힘의 {f1['F_bar'] / HAND_N:.1f}배쯤이에요. 이 힘에도 휘어 꺾이지 않고 공 자리가 눌려 들어가지 않는 굵기예요. "
            "공 자리 원 반지름, 막대 길이(공 가운데 사이), 머리를 돌리는 각은 모델과 같아요.",
            "모델처럼 막대 끝 공이 원판의 오목한 공 자리에 반쯤 묻혀 있어요. 모델에는 되돌릴 때 누름판을 끌어 올리는 것이 없어요. "
            "그래서 두 원판 가운데의 홈 속 갈고리에 작은 고무줄을 걸어 누름판을 늘 머리 쪽으로 당기게 했어요. "
            "그래서 막대는 언제나 두 공 자리 사이에 눌려 끼어 있고(헛도는 틈이 없어요), 되돌리면 누름판이 따라 올라와요.",
            f"머리는 두께가 {T_H:g} mm 로 모델({M_DISC_T:g} mm)보다 두꺼워요. 아랫면 가운데에 고무줄 갈고리 홈(깊이 {HOOK_DEP:g} mm)을 파야 하기 때문이에요. "
            f"윗면 가운데에도 축 꼬치가 {T_H - AX_FLAT:.1f} mm 들어가는 막힌 구멍(한쪽만 뚫린 구멍)을 겹쳐 파야 해요. "
            "모델의 원뿔 목과 굵은 허브(가운데 두툼한 부분)는 뺐어요. 대신 머리 윗면 전체가 틀의 혀 밑면에 닿아 누르는 힘을 받아요.",
            f"모델의 지레(손잡이 막대)는 축에서 {M_LEVER:g} mm 이고, 오른쪽 뒤 40도에서 오른쪽 앞 40도까지 흔들려요. "
            f"여기서는 손잡이가 축에서 {LEVER_R:g} mm 이고, 오른쪽에서 조금(6도) 뒤로 간 자리에서 앞에서 조금 오른쪽으로 간 자리까지 80도 흔들려요. "
            f"80도를 흔들면 손잡이가 앞뒤로 축 거리의 1.3배쯤 움직여요. 뒤쪽 끝에서 손가락이 틀에 부딪히지 않고, 앞쪽 끝에서 손잡이가 무대 앞쪽으로 너무 나가지 않으려면 {LEVER_R:g} mm 가 가장 길어요. "
            f"그래서 힘이 커지는 비율은 모델의 {m0:.1f}~{m1:.1f}배보다 작은 {gain0:.1f}~{gain1:.1f}배예요. 돌리는 각 80도는 모델과 같아요.",
            f"모델의 틀은 축에서 좌우로 {M_POST_X:g} mm 떨어진 기둥 둘과 윗보(위에 걸친 가로 막대)로 된 문틀이고, 누름판 양 끝이 기둥을 감싸요. "
            f"여기서는 뒤판에 붙는 ㄷ 자 모양 틀(혀가 윗보 몫)로 하고, 누름판 귀가 축에서 {R_G:.0f} mm 떨어진 꼬치 둘(안내 기둥)을 감싸요. "
            f"기둥 자리는 바닥판 구멍 줄에 맞추려고 축을 모델보다 {ZA - M_ZC:g} mm 앞으로 옮겼어요.",
            "모델에 없는 것이 둘 있어요. 하나는 모루예요. 눌린 자세에서 누름판 아랫면이 닿는 받침이에요. "
            "다른 하나는 멈춤 턱이에요. 지레가 쉬는 자세보다 더 돌아가면 막대 둘이 서로 부딪혀요. "
            "그래서 쉬는 자세에서 1도 더 돌면 손잡이 자리가 닿아 멈추는 턱을 틀에 붙였어요.",
        ],
        note="틀은 뒤판에 닿는 면을, 머리는 윗면(혀에 닿는 넓은 면)을, 누름판은 아랫면(모루에 닿는 넓은 면)을 바닥에 놓고 뽑아요. "
             "막대는 눕혀서 뽑아요. 공 아래쪽이 조금 납작해지지만, 공 자리에 닿는 부분은 둥글게 남아요. 모두 서포트 없이 뽑혀요. "
             "채움(속을 채우는 비율) 20퍼센트 이상, 벽 3겹(바깥 테두리를 세 번 찍는 두께)으로 해요. "
             f"고무줄은 늘이지 않은 둘레가 {BAND_C[0] / 10:g}~{BAND_C[1] / 10:g} cm 인 작은 고무줄(고무줄 공예용)이 알맞아요.",
    )


GUIDE = None

PARTS = [
    dict(file="132-frame.stl", label="틀(뒤판에 붙는 ㄷ 자 틀. 혀·발·모루·멈춤 턱이 한 몸)", count=1, make=frame_print,
         pose="뒤판에 닿는 넓은 면을 바닥에 놓고 뽑아요(서포트(허공에 뜬 곳을 받치는 기둥) 없음)"),
    dict(file="132-head.stl", label="머리(윗 원판 + 손잡이 자리, 공 자리 둘, 고무줄 갈고리)", count=1, make=head_print,
         pose="윗면(혀에 닿는 넓은 면)을 바닥에 놓고 뒤집어 뽑아요(서포트 없음)"),
    dict(file="132-platen.stl", label="누름판(아래 원판 + 기둥 귀 둘, 공 자리 둘, 고무줄 갈고리)", count=1, make=platen_print,
         pose="아랫면(모루에 닿는 넓은 면)을 바닥에 놓고 귀가 위로 솟게 뽑아요(서포트 없음)"),
    dict(file="132-bar.stl", label="비스듬한 막대(두 끝이 공)", count=2, make=bar_print,
         pose="눕혀서 뽑아요. 공 아래쪽이 조금 납작해요(서포트 없음)"),
]
SKEWERS = [
    dict(len=SK_PIN, count=2, use="틀 고정(뒤판 뒤에서 틀 속까지)", at=list(PIN_HOLES)),
    dict(len=SK_AXLE, count=1, use="머리 축(혀 위에서 꽂아 머리 가운데에 꽉 끼워요, 위에 두꺼운 멈춤 고리)", at=[]),
    dict(len=SK_COL, count=2, use="안내 기둥(누름판 귀와 틀 발을 지나 바닥판 구멍까지)", at=list(COL_HOLES)),
    dict(len=SK_KNOB, count=1, use="손잡이(손잡이 자리 구멍에 위에서 꽂아요)", at=[]),
]
RINGS = {2: 0, 4: 1}
BUY = [(f"작은 고무줄(고무줄 공예용, 늘이지 않고 한 바퀴 잰 둘레 {BAND_C[0] / 10:g}~{BAND_C[1] / 10:g} cm, 굵기 {BAND_D:g} mm 안팎)", "1개(여분 1개)")]
GUIDE = _guide()
STEP_TEXT = GUIDE["steps"]


# ═════════════════ 검사 ═════════════════
def psi_at_drop(dh):
    """쉬는 자세에서 누름판이 dh 만큼 내려간 머리 각(닫힌 식을 반 가르기로)"""
    lo, hi = -PSI_AMP - 15.0, PSI_AMP
    h0 = _H(PSI_AMP)
    for _ in range(50):
        mid = (lo + hi) / 2
        if _H(mid) - h0 > dh:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


TOL_H = 0.3          # 출력 치수가 어긋나 모루에 닿는 높이가 달라질 수 있는 양(막대 길이·원판 두께, mm)
PINCH_LIM = 140.0    # 손가락이 아파지기 시작하는 힘(뉴턴, n130 과 같음) — 그 4분의 1 아래
FINGER_IN = 6.0      # 이보다 좁은 틈에는 손가락 끝이 못 들어감


def check():
    rows = []
    S = statics()
    fr = S["frame"]
    # 1. 자리
    ok_pin = all(K.name_of(*K.hole(h)) == h for h in PIN_HOLES)
    pin_in = all(ovl(S[f"pin{i}"], fr) < 1e-3 and fr.min_gap(S[f"pin{i}"], 2.0) < 0.2 for i in range(2))
    col_ok = all(abs(K.hole(h)[1] - K.BOARD_FRONT - z) < 1e-9 for h, (x, z) in zip(COL_HOLES, COL_XZ))
    mid = ((COL_XZ[0][0] + COL_XZ[1][0]) / 2, (COL_XZ[0][1] + COL_XZ[1][1]) / 2)
    rows.append(K.row("자리: 틀 고정 꼬치는 뒤판 구멍, 안내 기둥은 바닥판 구멍, 두 기둥 가운데가 축", ok_pin and pin_in and col_ok and abs(mid[0] - X_AX) < 1e-9 and abs(mid[1] - ZA) < 1e-9,
                      f"틀 고정 {PIN_HOLES[0]}·{PIN_HOLES[1]}(틀 속 {PIN_Z1:g} mm), 기둥 {COL_HOLES[0]}·{COL_HOLES[1]} = 조립 (x, z) {COL_XZ[0]}·{COL_XZ[1]}, 축 (x {X_AX:g}, z {ZA:g}) — "
                      f"모델 축 z {M_ZC:g} 에서 {ZA - M_ZC:g} mm 앞. 기둥은 축에서 {R_G:.2f} mm, 서로 마주 봄"))
    # 2. 운동 치수(모델과 같음) — 실제 막대 입체에서 공 가운데 사이를 잼
    bl = bar_local()
    bb = bl.bounding_box()
    l_meas = (bb[3] - bb[0]) - 2 * R_BALL
    t0, t1 = twist(PSI_AMP), twist(-PSI_AMP)
    ok = abs(l_meas - L_BAR) < 0.02 and abs(L_BAR - 2 * SEAT_G - M_L) < 1e-9 and RB == M_RB and abs(t0["phi"] - 110) < 1e-9 and abs(t1["phi"] - 30) < 1e-9
    rows.append(K.row("운동 치수가 모델과 같음: 공 자리 원 반지름, 막대 길이(공 자리 가운데 사이), 비틀림 110도 ~ 30도", ok,
                      f"실제 막대 입체 길이에서 잰 공 가운데 사이 {l_meas:.2f} mm = {L_BAR:g}, 고무줄에 눌려 두 공이 늘 자리 바깥 끝에 닿아(틈 {SEAT_G:g} 씩) 공 자리 가운데 사이 {L_BAR - 2 * SEAT_G:g} = 모델 {M_L:g}. "
                      f"공 자리 원 반지름 {RB:g}(모델 {M_RB:g}). 막대 기울기 {t0['tilt']:.1f}도에서 {t1['tilt']:.1f}도로, 두 원판 공 자리 사이 높이 {t0['H']:.2f} mm 에서 {t1['H']:.2f} mm 로, 누름판 행정 {t1['drop']:.2f} mm(모델 {0.177 * K.UNIT:.2f})"))
    # 3. 누르는 길이 곡선(실제 입체)
    pc = press_curve()
    dt = _drop_table()
    err = max(abs(y - y_platen(p)) for p, y in pc)
    steps_ = [dt[i + 1][1] - dt[i][1] for i in range(len(dt) - 1)]
    mono = all(steps_[i] > steps_[i + 1] for i in range(len(steps_) - 1))
    gap_anv = pc[-1][1] - ANVIL_Y1
    a_stop = _anvil_stop()
    ok = err < 0.05 and mono and 0.0 <= gap_anv < 0.05 and -41.0 < a_stop < -40.0
    rows.append(K.row("누르는 길이를 실제 입체로 잼: 처음엔 빠르게, 끝에선 천천히(세게) 내려가고, 눌린 자세에서 모루에 닿음", ok,
                      "머리·막대·누름판 실제 입체를 놓고, 자세마다 누름판을 올려 막대 아래 공이 공 자리에 닿는 높이를 반 가르기로 찾음 — 손잡이 각: 내려간 거리 "
                      + ", ".join(f"{a:.0f}도 {d:.2f}" for a, d in dt)
                      + " mm. 10도마다 내려간 거리 " + ", ".join(f"{s_:.2f}" for s_ in steps_)
                      + f" (줄어들기만 함). 모델 식과 차이 {err:.3f} mm. 눌린 자세에서 누름판 아랫면은 모루 위 {gap_anv:.3f} mm, 머리 각 {a_stop:.2f}도에서 모루에 닿아 멈춰요"))
    # 4. 겹침
    worst, where = 0.0, ""
    for psi in PSI_LIST + [PSI_AMP + 1.0]:
        for spin in (0.0, 90.0):
            w, wh = _overlap_all(psi, spin)
            if w > worst:
                worst, where = w, f"{wh} {psi:g}도"
    ws, whs = _static_overlap()
    rows.append(K.row(f"부품 겹침 0(머리 {len(PSI_LIST) + 1} 자세(쉬는 자세 너머 멈춤 턱까지 1도 포함)마다 막대가 제 축으로 0·90도 돈 2 가지, 공이 자리 끝에 닿은 자세 그대로, 고무줄 자리 포함)", worst <= 0.01 and ws <= 0.01,
                      f"움직이는 것 가장 큰 겹침 {worst:.4f}{' (' + where + ')' if worst > 1e-4 else ''}, 고정된 것끼리 {ws:.4f}{' (' + whs + ')' if ws > 1e-4 else ''} 세제곱밀리미터. "
                      f"공은 공 자리(반지름 {R_SEAT:g})에서 막대 방향 바깥 끝에 맞닿아요(겹침 0)"))
    # 5. 공이 빠지지 않음
    n_cap, free = cup_hold_test()
    marg, rim = cup_rim_margin()
    gmin = min(_bar_gap(p) for p in PSI_LIST + [PSI_AMP + 1.0])
    ok = not free and marg >= 30.0 and gmin >= 1.0
    rows.append(K.row("공이 자리에서 빠지지 않음: 막대가 공을 미는 쪽(과 그 옆 90도까지) 어디로 옮겨도 공 자리 벽에 막힘, 막대 둘은 서로 안 닿음", ok,
                      f"공(지름 {2 * R_BALL:g})만 떼어 세 자세, 공 넷, 미는 쪽 반구 {n_cap // 12} 방향으로 1 mm 옮겨 보니 {n_cap} 번 모두 원판에 걸려요{'' if not free else ' — 빠지는 곳 ' + str(free[:3])}. "
                      f"공 자리 구면은 원판 면보다 {CUP_D:g} mm 깊어 테두리가 공 가운데보다 {rim:.0f}도 아래에 있고, 막대가 공을 미는 방향은 이 테두리보다 가장 적어도 {marg:.0f}도 안쪽이에요"
                      f"(막대가 가장 비스듬할 때 {t0['tilt']:.0f}도). 막대 둘 사이 가장 가까울 때 {gmin:.1f} mm"))
    # 6. 고무줄
    need = band_need()
    fmin = band_force(PSI_AMP + 1.0, BAND_C[1], BAND_E[0])[0]
    fmax, lam_max = band_force(-PSI_AMP, BAND_C[0], BAND_E[1])
    _, lam_min = band_force(PSI_AMP, BAND_C[1], BAND_E[0])
    kt_max = max(math.tan(twist(p)["tilt"] * DEG) * RB * math.cos(twist(p)["phi"] * DEG / 2) / R_G for p in PSI_LIST)
    lift = fmin * (1.0 - 0.5 * kt_max)
    hk = band_hook_test()
    gband = min(band_asm(p).min_gap(bar_asm(p, k), 10.0) for p in PSI_LIST for k in range(2))
    tau_band = max(band_force(p, BAND_C[0], BAND_E[1])[0] * dH_dphi(p) for p in np.linspace(-PSI_AMP, PSI_AMP, 17))
    ok = (lift >= 3.0 * need and lam_max <= 2.5 and hk["here"] < 1e-3 and hk["blocked"] and hk["down"] < 1e-3
          and hk["slit"] >= BAND_D + 0.1 and hk["under"] >= BAND_D + 0.3 and gband >= 1.0 and tau_band < 0.2 * HAND_N * LEVER_R)
    rows.append(K.row("고무줄: 누름판을 늘 머리 쪽으로 당겨 막대가 언제나 두 공 자리 사이에 눌림(헛도는 틈 0), 갈고리에서 안 빠짐, 막대와 안 닿음", ok,
                      f"두 눈 꼭대기 사이에 건 고무줄 고리 길이(둘레의 절반)는 쉬는 자세 {band_len(PSI_AMP):.1f} mm, 눌린 자세 {band_len(-PSI_AMP):.1f} mm. 늘이지 않은 둘레 {BAND_C[0]:g}~{BAND_C[1]:g} mm, "
                      f"고무 굳기 {BAND_E[0]:g}~{BAND_E[1]:g} 로 셈: 늘인 비 {lam_min:.2f}~{lam_max:.2f}배, 당기는 힘 가장 약할 때 {fmin:.2f} 뉴턴(쉬는 자세 너머 멈춤 턱), 가장 셀 때 {fmax:.2f} 뉴턴. "
                      f"끌어 올려야 하는 누름판 + 막대 둘 무게(속이 꽉 찬 것으로 셈) {need:.2f} 뉴턴 — 막대 비틂이 기둥에 거는 마찰(마찰 0.5)을 빼고도 {lift / need:.1f}배라 "
                      "되돌릴 때도 공이 자리 바깥 끝에서 안 떨어져 손잡이가 헛돌지 않아요(누를 때와 되돌릴 때 같은 곳이 닿음). "
                      f"갈고리(실제 누름판 입체): 눈 꼭대기에 걸린 고무줄 한 가닥을 면 쪽이나 옆으로 1 mm 옮기면 모두 막히고, 빠지는 길은 틈(폭 {hk['slit']:g})으로 면에서 멀어지는 쪽뿐 — 고무줄이 당기는 반대쪽이에요. "
                      f"이빨 밑 틈 높이 {hk['under']:.1f} mm. 고무줄이 차지하는 자리(반지름 {BAND_R:.1f})와 막대 사이 가장 가까울 때 {gband:.1f} mm. 고무줄이 손잡이를 되돌리는 돌림힘 가장 클 때 {tau_band:.0f} 뉴턴·mm(손 10 뉴턴 돌림힘의 {tau_band / (HAND_N * LEVER_R) * 100:.0f}퍼센트, 5분의 1 아래)"))
    # 7. 끼임
    mj = min(mu_jam(p) for p in PSI_LIST)
    mje = min(mu_jam(p, 3.0) for p in PSI_LIST)
    fo = {mu: press_force(-PSI_AMP, mu)["Pout"] - fmax for mu in (0.0,) + MU_LIST}
    fr0 = {mu: press_force(PSI_AMP, mu)["Pout"] - fmax for mu in (0.0,) + MU_LIST}
    ok = mj >= 1.1 * 0.7 and mje >= 1.1 * 0.7 and min(fo.values()) > 0 and min(fr0.values()) > 0
    rows.append(K.row("누름판이 기둥에 끼지 않음: 끼기 시작하는 마찰 계수 0.77 이상(모든 닿는 곳 같은 마찰)", ok,
                      f"막대가 누름판을 비트는 돌림힘을 축에서 {R_G:.1f} mm 떨어진 기둥 둘이 받아요. 끼기 시작하는 마찰 계수: 막대 힘이 축 위에 걸릴 때 {mj:.2f}, "
                      f"막대 하나가 더 받아(6:4) 누르는 힘이 3 mm 비켜 걸려 귀(구멍 길이 {bore_len():.1f})가 기울 때 {mje:.2f}. "
                      f"모든 닿는 곳(혀 밑면, 공 이음 넷, 기둥 둘)에 같은 마찰을 주고 고무줄 힘을 빼면 손 {HAND_N:g} 뉴턴으로 누르는 힘: 끝에서 마찰 0 {fo[0.0]:.0f}, 0.3 {fo[0.3]:.0f}, 0.5 {fo[0.5]:.0f} 뉴턴, "
                      f"쉬는 자세에서 {fr0[0.0]:.0f}·{fr0[0.3]:.0f}·{fr0[0.5]:.0f} 뉴턴 — 0.5 에서도 멈추지 않아요(혀 밑면 마찰 팔 {r_thrust():.1f} mm 가 가장 큼)"))
    # 8. 힘이 커짐, 토글 끝
    g0, g1 = LEVER_R / dH_dphi(PSI_AMP), LEVER_R / dH_dphi(-PSI_AMP)
    m0, m1 = M_LEVER / dH_dphi(PSI_AMP), M_LEVER / dH_dphi(-PSI_AMP)
    psi_tol = psi_at_drop(t1["drop"] + TOL_H)
    g_tol = LEVER_R / dH_dphi(psi_tol)
    rows.append(K.row("힘이 커지는 비율(손잡이가 움직인 길 ÷ 누름판이 움직인 길): 쉬는 자세보다 끝에서 크고, 끝은 막대가 곧게 서기 전에 모루가 막음", g1 > 2 * g0 and PHI_MID - PSI_AMP >= 20.0,
                      f"쉬는 자세 {g0:.1f}배, 끝 {g1:.1f}배(모델은 지레 {M_LEVER:g} mm 라 {m0:.1f}·{m1:.1f}배). 막대가 곧게 서면(비틀림 0도) 비율이 끝없이 커지지만, 모루가 비틀림 {PHI_MID - PSI_AMP:g}도에서 막아 "
                      f"곧게 서기 {PHI_MID - PSI_AMP:g}도 전에 멈춰요 — 그때 비율이 {g1:.1f}배예요. 출력 치수가 {TOL_H:g} mm 어긋나 모루에 늦게 닿으면 머리 각 {psi_tol:.1f}도(비틀림 {PHI_MID + psi_tol:.0f}도)에서 {g_tol:.1f}배 — "
                      f"아래 응력 검사는 이 값으로 해요. 누름판이 내려가는 빠르기 {dH_dphi(PSI_AMP):.2f}에서 {dH_dphi(-PSI_AMP):.2f} mm / 라디안으로 줄어요"))
    # 9. 끝에서 가장 센 힘(손 10, 마찰 0, 치수 어긋남): 막대·공 자리
    f1 = press_force(psi_tol, 0.0)
    P, Fb = f1["Pb"], f1["F_bar"]
    sec = bar_section()
    A_bar = sec.area
    I_bar = _imin(sec)
    Pcr = math.pi ** 2 * 2500.0 * I_bar / L_BAR ** 2
    hz = hertz(Fb)
    p_allow = 1.6 * LAYER_OK
    ok = Fb / A_bar < INLAYER_OK / 1.1 and Pcr > 3 * Fb and hz["p0"] < p_allow / 1.1
    rows.append(K.row("끝에서 손 10 뉴턴이 가장 크게 커질 때(마찰 0, 출력 치수 어긋남까지): 막대 눌림·휘어 꺾임, 공과 공 자리가 닿는 곳", ok,
                      f"누르는 힘 {P:.0f} 뉴턴, 막대 하나 {Fb:.1f} 뉴턴(기울기 {f1['tilt']:.1f}도). 막대 몸 실제 단면 넓이 {A_bar:.1f} 제곱밀리미터라 눌림 {Fb / A_bar:.1f}(눕혀 뽑아 층을 따라감, 한계 {INLAYER_OK:g} 나누기 1.1). "
                      f"휘어 꺾이는 힘(두 끝 공 이음, 굳기 2500) {Pcr:.0f} 뉴턴 = 막대 힘의 {Pcr / Fb:.0f}배. "
                      f"공(반지름 {R_BALL:g})이 공 자리(반지름 {R_SEAT:g})에 눌리는 곳: 닿는 원 반지름 {hz['a']:.2f} mm, 가장 큰 누름 {hz['p0']:.1f}. 닿는 곳의 누름은 사방에서 눌리는 힘이라 "
                      f"굽힘 한계와 바로 견주지 않아요 — 재료가 처음 물러지는 것은 겉 바로 밑의 가장 큰 미끄럼 응력(가장 큰 누름의 0.31배)이 당김 한계의 절반이 될 때, 곧 가장 큰 누름이 당김 한계의 1.6배일 때예요. "
                      f"층 사이 한계 {LAYER_OK:g} 로 셈해 {p_allow:.0f} 나누기 1.1 = {p_allow / 1.1:.1f} 아래"))
    # 10. 원판·혀·틀
    hb = head_bend(Fb)
    fs = frame_stress(P)
    pl_wall = P_SEAT - R_SEAT
    hd_wall = T_H - (C_H + R_SEAT)
    ok = hb["sigma"] < INLAYER_OK / 1.1 and all(s_ < lim / 1.1 for _, s_, _, lim in fs) and pl_wall >= K.MIN_WALL and hd_wall >= K.MIN_WALL and ANVIL_R >= RB + R_SEAT
    rows.append(K.row("끝에서 힘이 닫히는 길: 공 자리, 원판, 혀, 뒤판, 발, 모루(실제 틀·머리를 잘라 잰 응력, 한계 나누기 1.1)", ok,
                      f"누름판 공 자리는 모루(반지름 {ANVIL_R:g}) 바로 위라 바닥 살 {pl_wall:.1f} mm 가 눌리기만 해요. 머리 공 자리 위 살 {hd_wall:.1f} mm, 머리 윗면 전체가 혀에 닿아요. "
                      f"공 자리 B 는 혀 끝보다 {hb['d']:.1f} mm 앞이라 머리가 굽혀 넘겨요: 응력 {hb['sigma']:.2f}(층을 따라감). 틀: "
                      + ", ".join(f"{a_} {b_:.1f}({c_}, 한계 {d_:g})" for a_, b_, c_, d_ in fs)
                      + ". 누르는 힘은 머리와 누름판이 축 위에서 서로 반대로 밀어 틀 속에서 닫혀 고정 꼬치·기둥에는 가지 않아요"))
    # 11. 기둥·축·손잡이·꼬치
    N_col = f1["T"] / (2 * R_G)
    arm_col = (y_platen(-PSI_AMP) + (T_P + EAR_UP) / 2) - FOOT_Y1
    Zs = math.pi * K.SKEWER_D ** 3 / 32
    s_col = N_col * arm_col / Zs
    pp, pmode, ppsi = pin_pull_worst()
    eng_k = T_H - KNOB_FLAT
    arm_k = knob_tip_y() - Y_HT
    s_knob = HAND_N * (knob_tip_y() - 7.5 - Y_HT) / Zs
    f_top = HAND_N * (arm_k + eng_k) / eng_k
    bear_k = f_top / (K.SKEWER_D * eng_k / 3)
    pad_wall = PAD_R - K.FIT_D / 2
    ax_pull = HAND_N + (mass_g(head_local()) + mass_g(platen_local()) + 2 * mass_g(bar_local())) * 9.81e-3
    ok = s_col < 30 and pp < PEG_PULL / 1.1 and bear_k < LAYER_OK / 1.1 and s_knob < 30 and pad_wall >= K.MIN_WALL and ax_pull < PEG_PULL / 1.1
    rows.append(K.row("기둥·고정 꼬치 뽑힘·손잡이·축 꼬치(손 10 뉴턴)", ok,
                      f"막대가 누름판을 비트는 돌림힘 {f1['T']:.0f} 뉴턴·mm 를 기둥 둘이 {N_col:.1f} 뉴턴씩 받아요 — 틀 발에서 귀 가운데까지 {arm_col:.0f} mm 외팔, 꼬치 굽힘 {s_col:.1f}(대나무). "
                      f"고정 꼬치 {PIN_HOLES[0]}·{PIN_HOLES[1]} 는 뽑히는 힘만 버텨요: 손 10 뉴턴을 손잡이 쥐는 곳에 14 방향, 9 자세로 걸고, 틀이 발 앞 모서리나 판 옆 모서리를 축으로 떨어지려 할 때 "
                      f"(기둥 꼬치의 도움은 빼고) 꼬치 하나가 가장 많이 {pp:.1f} 뉴턴({pmode}, 머리 {ppsi:g}도, 손 돌림힘 몫 포함) — 꽉 낀 꼬치가 뽑히기 시작하는 힘 {PEG_PULL:g} 뉴턴 나누기 1.1 아래. "
                      f"손잡이 꼬치는 {eng_k:g} mm 물려 머리 윗면 위로 {arm_k:.0f} mm, 쥐는 곳 굽힘 {s_knob:.1f}(대나무), 구멍 벽 누름 {bear_k:.1f}, 구멍 둘레 살 {pad_wall:.2f} mm. "
                      f"손잡이를 아래로 누르면 축 꼬치(머리에 {T_H - AX_FLAT:.1f} mm 물림)와 두꺼운 멈춤 고리가 머리·막대·누름판 무게와 함께 {ax_pull:.1f} 뉴턴을 받아요(뽑히기 시작하는 힘 {PEG_PULL:g} 나누기 1.1 아래)"))
    # 12. 거꾸로·억지로
    rs = _rest_stop()
    ok = PSI_AMP < rs <= PSI_AMP + 1.5
    rows.append(K.row("거꾸로·억지로 돌릴 때: 쉬는 자세 너머는 멈춤 턱, 눌린 끝 너머는 모루", ok,
                      f"손잡이를 쉬는 자세보다 더 돌리면 머리 각 {rs:.2f}도에서 손잡이 자리 덩이가 틀의 멈춤 턱에 닿아요(실제 입체) — 막대 둘이 부딪히기 훨씬 전. 눌린 끝 너머는 모루가 받아요(위 검사). "
                      "누름판을 손으로 붙잡고 되돌리면 막대가 공 자리에서 빠질 뿐 부서지는 곳은 없어요(공은 반쯤 묻혀 있을 뿐 걸려 있지 않아요) — 학생 글에 잡아당기지 말라고 적었어요"))
    # 13. 손잡이·손가락
    zs = [knob_xz(p)[1] for p in np.linspace(-PSI_AMP, PSI_AMP + 1.0, 33)]
    zmax = max(zs) + K.SKEWER_D / 2
    gmin, gwh, gco, fhit = 1e9, "", 1e9, 0.0
    for psi in np.linspace(-PSI_AMP, PSI_AMP + 1.0, 17):
        M = movers(psi)
        fg = _finger(psi)
        oth = {**S, **{k: v for k, v in M.items() if k not in ("head", "knob", "axle", "ring")}}
        for k_, m_ in oth.items():
            g_ = fg.min_gap(m_, 30.0)
            if g_ < gmin:
                gmin, gwh = g_, NM.get(k_, k_)
        for k_ in ("axle", "ring"):
            gco = min(gco, fg.min_gap(M[k_], 30.0))
        fhit = max(fhit, ovl(fg, M["head"]))
    eng = T_H - KNOB_FLAT
    ok = LEVER_R >= 18 and zmax <= 60 / 1.1 and gmin >= 12.0 * 1.1 and gco >= 5.0 and fhit <= 0.01 and eng >= 8
    rows.append(K.row("손잡이: 축에서 18 mm 이상, 8 mm 이상 물림, 꼬치는 뒤판 앞 60 mm 의 1.1배 안쪽(54.5), 손가락(지름 16 원기둥이 꼬치 끝 15 mm 를 감쌈)이 내내 다른 부품·뒤판·바닥판에서 13.2 mm 이상", ok,
                      f"손잡이 꼬치 구멍이 축에서 {LEVER_R:g} mm, {eng:g} mm 물려요. 쉼에서 눌림까지 꼬치 앞 끝은 뒤판 앞 {zmax:.1f} mm 까지 와요. "
                      f"손가락 원기둥(끝에서 5 mm 더 나간 데까지)은 17 자세에서 다른 부품·뒤판·바닥판과 {gmin:.1f} mm 이상 떨어지고(가장 가까운 것: {gwh}), "
                      f"손잡이와 함께 도는 축 꼬치·멈춤 고리와도 {gco:.1f} mm(함께 돌아 끼이지 않음), 머리와 겹치지 않아요(겹침 {fhit:.3f})"))
    # 14. 손가락 끼임(누름판과 모루 사이)
    gap_rest = y_platen(PSI_AMP) - ANVIL_Y1
    pinch, at = 0.0, None
    for f_ in np.arange(FINGER_IN, gap_rest + 1e-9, 0.25):
        g_ = 0.75 * f_
        ps_ = psi_at_drop(gap_rest - g_)
        fp = press_force(ps_, 0.0)["Pb"]
        if fp > pinch:
            pinch, at = fp, (f_, g_, PSI_AMP - ps_)
    ok = pinch < PINCH_LIM / 4.0 / 1.1 or gap_rest < FINGER_IN
    rows.append(K.row("손가락 끼임(누름판과 모루 사이, 손 10 뉴턴, 마찰 0): 손가락이 들어가는 틈에서 4분의 1 눌린 자리의 누르는 힘이 아파지기 시작하는 힘(약 140 뉴턴)의 4분의 1 나누기 1.1 아래", ok,
                      f"쉬는 자세의 틈 {gap_rest:.1f} mm 는 손가락 끝이 들어갈 수 있는 {FINGER_IN:g} mm 보다 넓어요. 굵기 {FINGER_IN:g}~{gap_rest:.1f} mm 손가락이 4분의 1 눌린 자리에서 누르는 힘 가장 커서 "
                      f"{pinch:.0f} 뉴턴(굵기 {at[0]:.1f} mm, 틈 {at[1]:.1f} mm, 손잡이 {at[2]:.0f}도) — 기준 {PINCH_LIM / 4:.0f} 나누기 1.1 = {PINCH_LIM / 4 / 1.1:.0f}. "
                      f"그보다 더 돌리면 틈이 손가락 굵기의 4분의 3 아래라 손가락이 먼저 빠져나와요. 끝의 큰 힘({press_force(-PSI_AMP, 0.0)['Pb']:.0f} 뉴턴)은 틈이 거의 없을 때뿐이에요"))
    # 15. 조립 순서
    wa = _assembly_row()
    rows.append(K.row("조립 순서(실제 입체로): 막대를 누름판 공 자리에 위에서, 머리를 위에서 내림, 덩어리를 앞에서 혀 밑으로, 축 꼬치·고리, 기둥 꼬치(위에서), 손잡이", wa[0] < 1e-3,
                      f"부품마다 넣는 쪽으로 물려 둔 자리에서 이미 있는 부품과 가장 큰 겹침 {wa[0]:.4f} 세제곱밀리미터" + (f" ({wa[1]})" if wa[0] >= 1e-4 else "")
                      + ". 막대는 쉬는 자세 기울기 그대로 위에서 공 자리에 들어가고, 머리도 그 막대 위로 곧게 내려와요. 기둥 꼬치는 지레가 쉬는 자세일 때 위에서 꽂혀요"))
    # 16. 높이·쌓기
    col_top = SK_COL
    ear_top_rest = y_platen(PSI_AMP) + T_P + EAR_UP
    ear_top_dn = y_platen(-PSI_AMP) + T_P + EAR_UP
    ax_out = (Y_HB + AX_FLAT + SK_AXLE) - (Y_TG1 + RING_T)
    plat_top_rest = y_platen(PSI_AMP) + T_P
    ok = (col_top <= ear_top_rest - 0.5 and col_top < Y_HB - 3 and 3.5 <= ax_out <= 7.0 and y_platen(-PSI_AMP) - FOOT_Y1 >= 1.5
          and Y_HB - ear_top_rest >= 5)
    rows.append(K.row("높이 쌓기: 머리와 혀 사이, 축 꼬치가 고리 위로 나옴, 기둥 꼭대기, 누름판과 발·머리 사이", ok,
                      f"머리 윗면과 혀 밑면 사이 {HEAD_GAP:g} mm(누르면 머리가 이만큼 올라가 혀에 닿음), 축 꼬치는 고리 위로 {ax_out:.1f} mm. 기둥 꼭대기 {col_top:g}: 쉬는 자세의 귀 꼭대기({ear_top_rest:.1f})보다 낮아 "
                      f"내내 귀 구멍에 꽂혀 있고(눌린 자세 귀 꼭대기 {ear_top_dn:.1f}), 머리 아랫면({Y_HB:.1f})보다 {Y_HB - col_top:.1f} mm 낮아 손잡이 자리와 안 만나요. 눌린 자세에서 누름판 아랫면은 발 위 {y_platen(-PSI_AMP) - FOOT_Y1:.1f} mm(모루만 닿음), "
                      f"쉬는 자세에서 귀 꼭대기와 머리 아랫면 사이 {Y_HB - ear_top_rest:.1f} mm, 누름판 윗면과 머리 아랫면 사이 {Y_HB - plat_top_rest:.1f} mm"))
    # 17. 기울어도
    tilt_p = (K.TURN_D - K.SKEWER_D) / bore_len()
    tilt_h = (K.TURN_D - K.SKEWER_D) / TONGUE_T
    rows.append(K.row("기울어도: 누름판은 긴 귀 구멍, 머리는 넓은 윗면이 혀에 눌려 똑바로", tilt_p < 0.03 and tilt_h < 0.04,
                      f"누름판은 기둥 구멍 틈 {K.TURN_D - K.SKEWER_D:.2f} 나누기 구멍 길이 {bore_len():.1f} 만큼({math.degrees(tilt_p):.1f}도)만 기울어 공 자리 높이가 {RB * tilt_p:.2f} mm 안에서 달라져요. "
                      f"머리는 혀 구멍({TONGUE_T:g} mm) 틈으로 {math.degrees(tilt_h):.1f}도까지 기울 수 있지만, 누를 때는 윗면이 혀 밑면에 눌려 똑바로 서요"))
    # 18. 꼬치
    lens_ok = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS)
    cnt = _cut_counts()
    txt_ok = all(f"{l_} mm {n_}개" in STEP_TEXT[0] for l_, n_ in cnt.items()) and str(SK_KNOB) in STEP_TEXT[7] and str(SK_COL) in STEP_TEXT[6] and str(SK_AXLE) in STEP_TEXT[5] and str(SK_PIN) in STEP_TEXT[1]
    cant = max(SK_COL - FOOT_Y1, knob_tip_y() - Y_HT)
    ok = lens_ok and txt_ok and cant <= 40
    rows.append(K.row("꼬치 길이(5 mm 단위, 15 mm 이상)·외팔 길이, 학생 글과 표가 같음", ok,
                      "꼬치 " + _cut_text() + f" — 모두 {sum(cnt.values())}개, 학생 글 첫 단계와 단계마다 쓰는 길이가 같아요. 가장 긴 외팔 {cant:.0f} mm(기둥: 발 위 {SK_COL - FOOT_Y1:.0f}, 손잡이: 머리 위 {knob_tip_y() - Y_HT:.0f}). "
                      f"기둥은 틀 발 {FOOT_Y1 - K.BASE_TOP:g} + 바닥판 {K.BASE_TOP:g} mm 에 꽉 끼어요"))
    # 19. 살 두께
    walls = {}
    walls["머리 공 자리 위"] = hd_wall
    walls["누름판 공 자리 아래"] = pl_wall
    walls["축 구멍 원뿔 끝 ~ 고무줄 홈"] = (AX_FLAT - K.FIT_D / 2) - HOOK_DEP
    walls["누름판 고무줄 홈 아래"] = T_P - HOOK_DEP
    walls["갈고리 눈 위"] = HOOK_APEX - 0.3
    walls["공 자리 ~ 고무줄 홈"] = RB - R_SEAT - HOOK_RP
    walls["손잡이 자리 둘레"] = pad_wall
    walls["손잡이 구멍 원뿔 끝 ~ 머리 아랫면"] = (KNOB_FLAT - K.FIT_D / 2) - PAD_Z0
    walls["귀 둘레"] = EAR_R - K.TURN_D / 2
    walls["혀 구멍 꼭지 ~ 혀 끝"] = (ZA + TONGUE_R) - (ZA + K.TURN_D / 2 * math.sqrt(2))
    wmin = min(walls.values())
    thin = {p["label"].split("(")[0]: thin_spots(p["make"]()) for p in PARTS}
    t_worst = max(v[0] for v in thin.values())
    rows.append(K.row("살 두께 2 mm 이상(치수로 셈 + 실제 출력 입체를 0.4 mm 층마다 잘라 지름 2 mm 원이 못 지나가는 곳 찾기)", wmin >= K.MIN_WALL and t_worst <= 1e-9,
                      ", ".join(f"{k} {v:.2f}" for k, v in walls.items())
                      + ". 층마다 자른 단면에서 2 mm 보다 가는 살: " + ", ".join(f"{k} {v[0]:.1f} 제곱밀리미터" for k, v in thin.items())))
    # 20. 출력
    rep, ok_ov, ok_wt = [], True, True
    for p in PARTS:
        m = p["make"]()
        area, at_ = overhang_layers(m)
        wt = _watertight(m)
        pieces = len(m.decompose())
        bbx = m.bounding_box()
        rep.append(f"{p['label'].split('(')[0]} 공중 {area:.1f} 제곱밀리미터, {'물샐틈없음' if wt else '구멍 있음'}, 높이 {bbx[5] - bbx[2]:.0f}")
        ok_ov &= area < 3.0 and pieces == 1 and abs(bbx[2]) < 1e-6
        ok_wt &= wt
    rows.append(K.row("출력: 서포트 없이 뽑힘(층마다 아래층보다 45도 넘게 나간 곳 없음), STL 이 물샐틈없음", ok_ov and ok_wt, "; ".join(rep)))
    return rows


# ═════════════════ 그림 ═════════════════
COL = dict(frame=("#e2e8f0", "#475569"), head=("#fdba74", "#c2410c"), platen=("#bfdbfe", "#1d4ed8"),
           bar0=("#fde68a", "#a16207"), bar1=("#fde68a", "#a16207"), band=("#fca5a5", "#b91c1c"))
SKC = ("#d9b47a", "#6b4f2a")


def _front(m):
    return K.D.man_plan(m)


def _side(m):
    """오른쪽에서 본 모습: (z, y)"""
    return K.D.man_plan(tf(m, [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]))


def _scene(psi):
    S = statics()
    M = movers(psi)
    return {**{k: S[k] for k in ("frame", "pin0", "pin1", "col0", "col1")}, **M}


ORDER_F = ["frame", "col0", "col1", "platen", "band", "bar1", "bar0", "head", "axle", "ring", "knob"]
ORDER_S = ["frame", "col1", "col0", "platen", "band", "bar0", "bar1", "head", "axle", "ring", "knob", "pin0", "pin1"]


def _draw_view(f, sc, view, keys=None, dash=None, op=0.92):
    fn = _front if view == "front" else _side
    for k in (ORDER_F if view == "front" else ORDER_S):
        if k not in sc or (keys and k not in keys):
            continue
        g = fn(sc[k])
        if k in COL:
            f.path(g, COL[k][0], COL[k][1], 1.1, op, dash)
        else:
            f.path(g, SKC[0], SKC[1], 0.9, 1.0, dash)


def _draw_curve(f, ox, oy, xs, ys, w, h, xlab, ylab, xticks, yticks, color="#c2410c"):
    """(glm 이 짠 작은 꺾은선 그림을 줄여 씀) 왼쪽 아래 모서리가 픽셀 (ox, oy), 1 mm = 4 픽셀"""
    x0, x1, y0, y1 = min(xticks), max(xticks), min(yticks), max(yticks)

    def mx(v):
        return (v - x0) / (x1 - x0) * w

    def my(v):
        return (v - y0) / (y1 - y0) * h
    f.at(ox, oy, 4.0)
    for t in xticks:
        f.line(mx(t), 0, mx(t), h, "dim")
        f.text(mx(t), -3.5, f"{t:g}", "s")
    for t in yticks:
        f.line(0, my(t), w, my(t), "dim")
        f.text(-1.5, my(t) - 1.0, f"{t:g}", "s", "end")
    f.text(w / 2, -8.0, xlab, "s")
    f.text(0, h + 3.0, ylab, "s", "start")
    f.polyline([(mx(a), my(b)) for a, b in zip(xs, ys)], color, 2.0)
    for a, b in zip(xs, ys):
        X, Y = f.xy(mx(a), my(b))
        f.raw(f'<circle cx="{X:.1f}" cy="{Y:.1f}" r="2.4" fill="{color}"/>')


def draw_assembly():
    f = K.Fig(960, 830)
    f.text(20, 28, f"{NO:03d} 프레스의 비스듬한 막대 조립 — 앞에서 본 모습(쉬는 자세·눌린 자세)과 오른쪽 옆에서 본 모습", "h", "start", px=True)
    dt = _drop_table()
    total = dt[-1][1]
    S_ = 2.2
    OY = 400
    for ox, psi, ttl in ((265, PSI_AMP, "쉬는 자세(지레 오른쪽)"), (545, -PSI_AMP, "눌린 자세(지레를 80도 돌림)")):
        f.at(ox, OY, S_)
        f.board(cols=("F", "P"), rows=(1, 12))
        sc = _scene(psi)
        _draw_view(f, sc, "front")
        for h in PIN_HOLES:
            x, y = K.hole(h)
            f.skewer_end(x, y, name=h, dy=-11.0)
        f.text(0, -12, ttl, "t")
    # 쉬는 자세 이름표(왼쪽 바깥)
    f.at(265, OY, S_)
    t0 = twist(PSI_AMP)
    LX = -62
    kx, kz = knob_xz(PSI_AMP)
    f.label(kx, knob_tip_y() - 4, LX, 122, f"손잡이 꼬치 {SK_KNOB} mm", "end")
    f.label(-14, Y_TG0 + 8, LX, 106, "혀(틀 위팔)", "end")
    f.label(-16, Y_HB + 10, LX, 90, "머리", "end")
    mid0 = (t0["top"][1] + t0["bot"][1]) / 2
    f.label(mid0[0], mid0[1], LX, 70, "비스듬한 막대", "end")
    f.label(-18, y_platen(PSI_AMP) + 6, LX, 52, "누름판", "end")
    f.label(COL_XZ[1][0], 30, LX, 36, "안내 기둥", "end")
    f.label(-12, ANVIL_Y1 - 1, LX, 20, "모루", "end")
    f.label(X_AX + 1.0, (y_platen(PSI_AMP) + T_P + Y_HB) / 2, 62, 78, "고무줄", "start")
    f.label(-40, 40, LX, 4, "틀", "end")
    # 눌린 자세: 내려간 거리
    f.at(545, OY, S_)
    yb = y_platen(-PSI_AMP)
    f.polyline([(-R_D - 4, y_platen(PSI_AMP)), (R_D + 10, y_platen(PSI_AMP))], "#1d4ed8", 1.0, "4 3")
    f.dimension(R_D + 8, yb, R_D + 8, yb + total, "", (0, 0))
    f.text(R_D + 10, yb + total / 2 - 1, f"{total:.1f} mm", "s", "start")
    # 옆모습(쉬는 자세)
    f.at(790, OY, S_)
    f.path(box(-K.BOARD_T, 3, 0, 137), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-20, 0, 66, K.BASE_TOP), "#e8d3b0", "#9a7b4f", 1.0)
    _draw_view(f, _scene(PSI_AMP), "side")
    f.line(60, 0, 60, 130, "dim", extra=' stroke-dasharray="4 3"')
    f.text(60, 132, "뒤판 앞 60 mm", "s")
    f.text(25, -12, "옆모습: 왼쪽 = 뒤판, 오른쪽 = 앞", "s")
    # 그래프
    _draw_curve(f, 130, 640, [a for a, _ in dt], [d for _, d in dt], 90.0, 40.0,
                "지레를 돌린 각(도)", "누름판이 내려간 거리(mm) — 실제 부품으로 잰 값", (0, 20, 40, 60, 80), (0, 2, 4, 6, 8, 10))
    steps_ = [dt[i + 1][1] - dt[i][1] for i in range(len(dt) - 1)]
    f.text(560, 500, f"10도마다 내려가는 거리(mm)", "t", "start", px=True)
    for i, d in enumerate(steps_):
        f.text(560 + (i % 4) * 95, 528 + (i // 4) * 22, f"{dt[i][0]:.0f}~{dt[i + 1][0]:.0f}도: {d:.2f}", "s", "start", px=True)
    f.text(560, 590, "처음에는 많이, 끝에서는 조금 내려가요. 그래서 끝에서 힘이 커요", "s", "start", px=True)
    K.notes(f, 700, [
        "● 회색 = 틀, 주황 = 머리(손잡이 자리와 한 몸), 노랑 = 비스듬한 막대, 파랑 = 누름판, 빨강 = 고무줄, 갈색 = 꼬치. 파란 글자 = 꼬치를 꽂는 구멍.",
        f"● 손잡이를 위에서 보아 시계 방향으로 80도 돌리면 막대가 곧게 서면서 누름판이 {total:.1f} mm 내려가 모루에 닿아요. 머리는 혀에 막혀 못 올라가요.",
        f"● 안내 기둥 두 개({COL_HOLES[0]}·{COL_HOLES[1]})가 누름판 귀를 꿰어, 누름판은 돌지 않고 위아래로만 움직여요.",
        "● 되돌리면 두 원판 가운데의 고무줄이 누름판을 끌어 올려요(파란 점선 = 쉬는 자세의 누름판 아랫면). 막대 끝 공은 원판의 오목한 공 자리에 반쯤 묻혀 있어요.",
    ])
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 프레스의 비스듬한 막대 조립 그림")


def draw_parts():
    g = K.Fig(960, 900)
    g.text(20, 28, f"{NO:03d} 부품 — 출력 4가지 + 꼬치 자르기 표", "h", "start", px=True)
    # 틀(앞모습)
    g.at(170, 380, 2.8)
    fr = _front(frame_asm())
    g.printed(fr, 1.0)
    bb = fr.bounds
    g.dimension(bb[0], bb[1] - 6, bb[2], bb[1] - 6, f"{bb[2] - bb[0]:.0f}", (0, 14))
    g.dimension(bb[2] + 6, bb[1], bb[2] + 6, bb[3], f"{bb[3] - bb[1]:.0f}", (16, 4))
    g.text(0, bb[3] + 6, f"틀 — 1개 (앞에서 본 모습, 두께 {frame_asm().bounding_box()[5]:.0f})", "s")
    g.text(0, Y_TG0 + 5, "혀", "s")
    g.text(0, 10.5, "발·모루", "s")
    # 머리(위에서 본 모습 — 뽑는 자세와 반대로 아랫면 쪽에서 봄)
    g.at(470, 230, 3.0)
    hp = K.D.man_plan(head_local())
    g.printed(hp, 1.0)
    g.text(0, R_D + 14, f"머리 — 1개 (위에서 본 모습, 두께 {T_H:g}, 손잡이 구멍은 축에서 {LEVER_R:g} mm)", "s")
    g.dimension(-R_D, -R_D - 4, R_D, -R_D - 4, f"지름 {2 * R_D:g}", (0, 14))
    # 누름판(위에서)
    g.at(780, 230, 3.0)
    pp = K.D.man_plan(platen_local())
    g.printed(pp, 1.0)
    g.text(0, R_D + 14, f"누름판 — 1개 (위에서 본 모습, 두께 {T_P:g})", "s")
    g.text(0, -R_D - 10, "귀 두 개에 안내 기둥이 지나가요", "s")
    # 머리 아랫면(공 자리 둘 + 고무줄 갈고리)
    g.at(470, 480, 3.0)
    hb = K.D.man_plan(tf(head_local(), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, T_H]]))
    g.printed(hb, 1.0)
    for k in range(2):
        cx, cy = polar(RB, 180.0 * k)
        g.path(Point(cx, -cy).buffer(R_SEAT, 48), "#fff7ed", "#c2410c", 0.9, 0.9)
        g.text(cx, -cy + R_SEAT + 2.5, f"공 자리 {'AB'[k]}", "s")
    g.path(Point(0, 0).buffer(HOOK_RP, 48), "#fff7ed", "#c2410c", 0.9, 0.9)
    g.path(box(-HOOK_RP, -HOOK_T / 2, HOOK_RP, HOOK_T / 2), "#fdba74", "#c2410c", 0.9, 1.0)
    g.text(0, -R_D - 8, "머리 아랫면(누름판을 보는 쪽): 오목한 공 자리 둘, 가운데 홈 속 갈고리", "s")
    # 갈고리 옆모습(크게)
    g.at(790, 600, 10.0)
    hp2 = hook_profile().intersection(box(-HOOK_RP, -HOOK_DEP, HOOK_RP, 0.0))
    wall = box(-HOOK_RP - 3, -HOOK_DEP - 2.5, HOOK_RP + 3, 0.0).difference(box(-HOOK_RP, -HOOK_DEP, HOOK_RP, 0.5))
    g.path(wall, "#e5e7eb", "#6b7280", 0.8, 1.0)
    g.path(hp2, "#fdba74", "#c2410c", 0.9, 1.0)
    g.path(Point(0, -BAND_SIT).buffer(BAND_D / 2, 24), "#fca5a5", "#b91c1c", 0.8, 1.0)
    g.label(0.0, -BAND_SIT, -HOOK_RP - 4.0, -BAND_SIT + 1.5, "눈에 걸린 고무줄", "end")
    g.text(0, -HOOK_DEP - 4.5, "고무줄을 이빨 밑으로 넣어 가운데 틈으로 끌어 올려요", "s")
    g.text(0, 1.8, "가운데 갈고리를 자른 모습(누름판, 크게)", "s")
    # 막대(옆에서)
    g.at(700, 470, 3.0)
    bp = K.D.man_plan(tf(bar_print(), [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]))
    g.printed(bp, 1.0)
    g.dimension(R_BALL, -5, R_BALL + L_BAR, -5, f"공 가운데 사이 {L_BAR:g}", (0, 14))
    g.text(L_BAR / 2 + R_BALL, 14, f"비스듬한 막대 — 2개 (옆에서 본 모습, 공 지름 {2 * R_BALL:g})", "s")
    y0 = 720
    g.text(20, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 길이 mm)", "t", "start", px=True)
    rows = [f"{s_['len']} mm 꼬치 {s_['count']}개 — {s_['use']}" + (f"  ({', '.join(s_['at'])})" if s_["at"] else "") for s_ in SKEWERS]
    K.notes(g, y0 + 22, rows)
    K.notes(g, y0 + 22 + 18 * len(rows) + 8, [
        f"멈춤 고리는 {RING_T:g} mm 하나를 축 꼬치 위에 끼워요. 살 것: 작은 고무줄 하나(늘이지 않은 둘레 {BAND_C[0] / 10:g}~{BAND_C[1] / 10:g} cm, 고무줄 공예용).",
        "자른 꼬치 끝은 사포로 다듬어요. 축 꼬치와 손잡이 꼬치는 구멍에 꼭 끼워요.",
    ])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} 프레스의 비스듬한 막대 부품 그림")


def draw_steps():
    psi = PSI_AMP
    sc = _scene(psi)
    fr = {k: _front(v) for k, v in sc.items()}
    base = box(-60, 5.5, 60, K.BASE_TOP)
    sub = ["platen", "band", "bar0", "bar1", "head"]
    DZ = 0.0
    o1 = [base, fr["frame"]]
    o5 = o1 + [fr[k] for k in sub]
    o6 = o5 + [fr["axle"], fr["ring"]]
    o7 = o6 + [fr["col0"], fr["col1"]]
    fr9 = {k: _front(v) for k, v in _scene(-PSI_AMP).items()}
    o9 = [base] + [fr9[k] for k in ORDER_F if k in fr9]
    dt = _drop_table()
    kx, kz = knob_xz(PSI_AMP)
    steps = [
        dict(cap=f"무대를 그대로 세워요. 꼬치를 {_cut_text()}로 잘라요.", old=[base]),
        dict(cap=f"틀을 뒤판에 붙이고 뒤에서 {PIN_HOLES[0]}·{PIN_HOLES[1]} 에 {SK_PIN} mm 꼬치를 밀어 넣어요.", new=[fr["frame"]], old=[base], sk=list(PIN_HOLES)),
        dict(cap="누름판 가운데 갈고리에 고무줄을 걸고, 막대 두 개의 한쪽 공을 누름판의 오목한 공 자리에 얹어요.", new=[fr["platen"], fr["band"], fr["bar0"], fr["bar1"]], old=o1,
             sk_old=list(PIN_HOLES)),
        dict(cap="고무줄 다른 끝을 머리 아랫면 갈고리에 걸고, 머리를 내려 위쪽 공을 머리의 공 자리에 넣어요.", new=[fr["head"]], old=o1 + [fr[k] for k in ("platen", "band", "bar0", "bar1")],
             sk_old=list(PIN_HOLES)),
        dict(cap="손잡이 자리를 오른쪽으로 두고, 덩어리째 틀 앞에서 넣어 머리는 혀 밑, 누름판은 모루 위로 밀어 넣어요.", old=o5, sk_old=list(PIN_HOLES),
             text=[(0, Y_HB - 6, "앞에서 밀어 넣음")]),
        dict(cap=f"{SK_AXLE} mm 축 꼬치를 혀 위에서 머리 가운데까지 꽂고, 멈춤 고리를 끼워요.", new=[fr["axle"], fr["ring"]], old=o5, sk_old=list(PIN_HOLES),
             arrows=[(X_AX + 10, Y_TG1 + 22, X_AX + 3, Y_TG1 + 6)]),
        dict(cap=f"{SK_COL} mm 꼬치 두 개를 누름판 귀에 위에서 꽂아 바닥판 구멍까지 밀어 넣어요.", new=[fr["col0"], fr["col1"]], old=o6, sk_old=list(PIN_HOLES),
             arrows=[(COL_XZ[0][0], SK_COL + 18, COL_XZ[0][0], SK_COL + 4), (COL_XZ[1][0], SK_COL + 18, COL_XZ[1][0], SK_COL + 4)]),
        dict(cap=f"{SK_KNOB} mm 손잡이 꼬치를 손잡이 자리 구멍에 위에서 꽂아요.", new=[fr["knob"]], old=o7, sk_old=list(PIN_HOLES),
             arrows=[(kx, knob_tip_y() + 14, kx, knob_tip_y() + 2)]),
        dict(cap=f"손잡이를 위에서 보아 시계 방향으로 80도 돌리면 누름판이 {dt[-1][1]:.1f} mm 내려가요. 되돌리면 고무줄이 누름판을 끌어 올려요.", old=o9, sk_old=list(PIN_HOLES),
             arrows=[(R_D + 6, y_platen(PSI_AMP) + 2, R_D + 6, y_platen(-PSI_AMP) + 2)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 프레스의 비스듬한 막대 — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("F", "P"), rows=(1, 12), turn=0, per_row=3, pw=300,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


def steps3d():
    S = statics()
    psi = PSI_AMP
    M = movers(psi)
    return dict(
        turn=0,
        view=dict(az=-32, el=18, zoom=1.5),
        steps=[
            dict(text=STEP_TEXT[0], add=[]),
            dict(text=STEP_TEXT[1],
                 add=[dict(kind="print", file="132-frame.stl", solid=S["frame"]),
                      dict(kind="skewer", len=SK_PIN, at=PIN_HOLES[0], solid=S["pin0"]),
                      dict(kind="skewer", len=SK_PIN, at=PIN_HOLES[1], solid=S["pin1"])]),
            dict(text=STEP_TEXT[2],
                 add=[dict(kind="print", file="132-platen.stl", solid=M["platen"]),
                      dict(kind="print", file="132-bar.stl", solid=M["bar0"]),
                      dict(kind="print", file="132-bar.stl", solid=M["bar1"]),
                      dict(kind="buy", label=BUY[0][0].split("(")[0], solid=M["band"])]),
            dict(text=STEP_TEXT[3],
                 add=[dict(kind="print", file="132-head.stl", solid=M["head"])]),
            dict(text=STEP_TEXT[4], add=[]),
            dict(text=STEP_TEXT[5],
                 add=[dict(kind="skewer", len=SK_AXLE, solid=M["axle"]),
                      dict(kind="ring", t=RING_T, solid=M["ring"])]),
            dict(text=STEP_TEXT[6],
                 add=[dict(kind="skewer", len=SK_COL, at=COL_HOLES[0], solid=S["col0"]),
                      dict(kind="skewer", len=SK_COL, at=COL_HOLES[1], solid=S["col1"])]),
            dict(text=STEP_TEXT[7], add=[dict(kind="skewer", len=SK_KNOB, solid=M["knob"])]),
            dict(text=STEP_TEXT[8], add=[]),
        ])
