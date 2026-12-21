# 122 두 기어로 만드는 가변 왕복(구멍판·출력만으로) — 잇수가 조금 다른 두 기어(이 30개·25개)에 크랭크 핀이 하나씩 있고, 두 핀에서 나온
# 연결 막대 둘이 뜬 지레(가운데 구멍이 있는 막대)의 두 끝을 잡아요. 지레 가운데 점은 두 크랭크 운동을 더한 만큼 움직여, 그 점에 단
# 가로 막대가 왕복하는데 왕복 거리(행정)가 커졌다 작아졌다 해요. 큰 기어 5바퀴(작은 기어 6바퀴)마다 같은 모양이 되풀이돼요.
# 3D 모델 src/mm507/models/m122.ts, 키트 src/mm507/kit/k122.ts(K122·linkage122), 설계표 docs/mm507-sheets/122.md. 좌표 mm = 모델 × 50.
#
# 원본(모델): 이 30·25개(모듈 0.05 → 2.5 mm), 두 축 사이 68.75, 작은 기어 축 → 큰 기어 축 방향 102.2도, 크랭크 반지름 18·16.5,
#   연결 막대 72·61, 지레 80(가운데 핀이 한가운데), 막대는 큰 기어 축 높이에서 수평으로 미끄러져요. 큰 기어가 반시계로 돌려요.
#   핀 각: 큰 기어 101도 + d, 작은 기어 101.5도 − 1.2 d (d = 큰 기어가 돈 각). 층: 기어 → 연결 막대 → 지레 → 가로 막대.
# 출력으로 바꾼 곳(GUIDE simplify 에 학생 말로):
#   · 두 기어는 받침틀과 한 몸으로 선 굴대(지름 12)에 꿰어 돌아요. 축 사이 68.75 와 방향은 원본 그대로(구멍 격자와 상관없음).
#     전체를 위로 5.3 mm 옮겨 가로 막대 줄이 11번 줄(높이 120)에 오게 했어요.
#   · 크랭크 핀: 기어와 한 몸인 출력 기둥(지름 9.6, ~20.1). 기둥 속 꼭 끼는 구멍에 꼬치를 꽂아요(큰 기어 꼬치는 손잡이를 겸함).
#     연결 막대 작은 구멍은 뒤 2.5 mm 가 기둥에, 앞 1.5 mm 가 꼬치에 돌고, 고리(지름 10)가 앞의 작은 구멍을 막아요.
#   · 지레 두 끝에는 앞으로 선 핀(지름 8)이 한 몸이라 연결 막대 끝 구멍에 꽂혀요(연결 막대가 지레 앞).
#   · 안내틀(굴림통이 구르는 홈)은 따로 납작하게 뽑아(서포트 없음, 홈 벽이 층이 고른 세로 면) 받침틀 Q11 기둥 위의 긴 돌기(52 × 20)에
#     꼭 끼워요. 왼쪽으로 뻗은 부분 아래는 지레·연결 막대가 지나가서 받침틀에서 받칠 수 없어요(그래서 한 몸으로는 서포트가 필요했음).
#     받침틀의 낮은 등뼈(높이 13.6)가 지레를 뒤에서 받쳐요.
#   · 가로 막대 눈에 굵은 핀(지름 9)이 한 몸으로 뒤로 서서 굴림통과 지레 가운데 구멍을 꿰어요. 막대 오른쪽 긴 홈은 Q11 꼬치에 걸려 돌지 않게만 해요.
#   · 누름판(A11 꼬치에 육각으로 끼움, 꼭 끼는 구멍이라 고리 노릇도 함)이 두 기어 왼쪽 가장자리를 앞에서 막아요.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z −6~0).
# 앞뒤(z): 받침틀 판 0~3(A11 기둥 ~12, 등뼈 ~13.6, Q11 기둥 ~23, 돌기 ~26, 굴대 ~11) · 기어 3.5~11.5(핀 굽 ~17.6, 핀 기둥 ~20.1)
#   · 누름판 12~17 · 지레 14~17.6(가운데 통 ~22.7, 핀이 앞으로 29 까지) · 연결 막대 18~22 · 핀 고리 22.2~24.2 · 안내틀 23~26.6 · 굴림통 23~26.5
#   · 가로 막대 27~30(핀이 뒤로 14 까지)
#   · Q11 고리 30.4~32.4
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

NO = 122
NAME = "두 기어로 만드는 가변 왕복"
MODEL = "m122"

DEG = math.pi / 180

# ═════════════════ 3D 모델 값(K122, × 50 mm) ═════════════════
Z1, Z2 = 30, 25
M = 0.05 * K.UNIT                      # 모듈 2.5
AXIS = 102.2                           # 작은 기어 → 큰 기어 방향(도)
CD = (Z1 + Z2) * M / 2                 # 두 축 사이 68.75
R1, R2 = 0.36 * K.UNIT, 0.33 * K.UNIT  # 크랭크 반지름 18, 16.5
L1, L2 = 1.44 * K.UNIT, 1.22 * K.UNIT  # 연결 막대 72, 61
LEV = 1.6 * K.UNIT                     # 지레 80
HL = LEV / 2
POSE1, POSE2 = 101.0, 101.5            # 판화 자세의 핀 각(도)
TH0 = 1.6                              # 판화 자세의 구동각(라디안)
PERIOD = 10 * math.pi                  # 한 주기 = 큰 기어 5바퀴
O2_M = (-0.7 * K.UNIT, 0.95 * K.UNIT)
O1_M = (O2_M[0] + CD * math.cos(AXIS * DEG), O2_M[1] + CD * math.sin(AXIS * DEG))
BAR_Y = 120.0                          # 가로 막대 줄(11번 줄)
SHIFT = BAR_Y - O1_M[1]                # 위로 옮긴 양 5.30
O1 = (O1_M[0], BAR_Y)
O2 = (O2_M[0], O2_M[1] + SHIFT)

# ═════════════════ 기어 ═════════════════
RP1, RP2 = Z1 * M / 2, Z2 * M / 2      # 37.5, 31.25
BL = 0.30                              # 이 두께에서 뺀 틈(기어마다, 피치원 위)
RA1, RA2 = RP1 + 0.9 * M, RP2 + 0.9 * M
RF1, RF2 = RP1 - 1.35 * M, RP2 - 1.35 * M
TPH1 = (AXIS + 180 - POSE1) % (360 / Z1)                 # 큰 기어 이 하나가 작은 기어 쪽을 보게
TPH2 = (AXIS - POSE2 + 180 / Z2) % (360 / Z2)            # 작은 기어는 이 사이가 큰 기어 쪽
POST_D = 12.0
BORE_D = POST_D + 0.4
Z_G = (3.5, 11.5)                      # 기어
FLOOR_T = 1.2
Z_HH = Z_G[0] + FLOOR_T                # 꼬치 구멍 바닥 4.7
COLLAR_R = 6.0                         # 크랭크 핀 굽(연결 막대 밑받침)
Z_COLLAR = 17.6
CPIN_D = 9.6                           # 크랭크 핀 기둥(기어와 한 몸)
Z_CPIN = 20.1                          # 핀 기둥 윗면: 연결 막대 뒤쪽 2.5 mm 는 기둥에, 앞쪽 1.5 mm 는 꼬치에 돎
WIN1 = (24.5, 4.0)                     # 큰 기어 창(가운데 반지름, 창 반지름)
WIN2 = (20.5, 4.0)
MARK_D = 0.6                           # 맞춤 표시 홈 깊이

# ═════════════════ 받침틀(안내틀 한 몸)·누름판 ═════════════════
H_S = "A11"
H_Q = "Q11"
PS = K.hole(H_S)                       # (−100, 120)
PQ = K.hole(H_Q)                       # (60, 120)
Z_FR = (0.0, 3.0)
POST_TOP = 11.0
POST_CH = 1.0
Z_COL_S = 12.0                         # A11 기둥 윗면(육각 열쇠 12~13.5)
HEX_A, HEX_H = 8.0, 1.5                # 육각 열쇠 맞변·높이(홈은 +0.4, +0.3)
COL_R = 6.5
DISC1, DISC2 = 32.0, 26.0              # 기어 뒤 받침 판 반지름
RIDGE = (-8.0, 46.0, 4.0, 13.6)        # 지레 뒤 등뼈: x 범위, 반폭, 윗면 z
BLOCK = (46.0, 102.0)                  # Q11 둘레 기둥(안내틀 받침) x 범위
BOSS = (48.0, 100.0, 10.0, 26.0)       # 기둥 위 돌기: x 범위, 반폭, 윗면 z — 안내틀 구멍에 꼭 끼어 비틀림을 받음
KEY_C = 0.1                            # 돌기 ↔ 안내틀 구멍 틈(지름 쪽 합, 꼭 끼움)
RAIL_X1 = BOSS[1] + 3.0
Z_RET = (12.0, 17.0)                   # 누름판
PAD1 = ((O1[0] - 34.5, O1[1]), 6.0)    # 큰 기어 왼쪽 가장자리 누름
PAD2 = ((O2[0] - 30.0, O2[1]), 4.5)    # 작은 기어 왼쪽 가장자리 누름

Z_LEV = (14.0, 17.6)
LPIN_D = 8.0
LPIN_Z1 = 29.0                         # 지레 핀 끝(앞)
Z_SLEEVE = 22.7                        # 지레 가운데 통(앞으로 굴림통 바로 뒤까지)
LHOLE_D = LPIN_D + 0.4
Z_ROD = (18.0, 22.0)
NHOLE_D = CPIN_D + 0.4                 # 연결 막대 작은 구멍(핀 기둥에 돎)
Z_RING = (22.2, 24.2)                  # 핀 고리(연결 막대 앞면에 닿게 민 뒤 살짝 뗌)
NSTEP = 2.5                            # 연결 막대 작은 구멍: 뒤쪽 2.5 mm 는 지름 NHOLE_D(핀 기둥), 앞쪽은 꼬치 구멍
Z_RAIL = (23.0, 26.6)
Z_ROLL = (23.0, 26.5)
R_ROLL = 9.0
ROLL_GAP = 0.20                        # 홈 벽과 굴림통 틈 한쪽
MPIN_D = 9.0                           # 가로 막대 가운데 핀(막대와 한 몸)
MHOLE_D = MPIN_D + 0.4
Z_BAR = (27.0, 30.0)
MPIN_Z0 = Z_LEV[0]                     # 가운데 핀 끝(뒤) = 지레 뒷면
Z_QRING = (30.4, 32.4)

SK_S = (30, -8.0, 22.0)
SK_Q = (45, -8.0, 37.0)
SK_HAN = (50, Z_HH, Z_HH + 50.0)
SK_P2 = (25, Z_HH, Z_HH + 25.0)
SKEWERS = [
    dict(len=50, count=1, use="손잡이(큰 기어 핀 기둥 구멍에 끝까지, 긴 연결 막대 앞에 고리)", at=[]),
    dict(len=45, count=1, use="Q11 꼬치(받침틀 Q11 구멍을 지나 뒤판에, 뒤로 2 mm. 가로 막대 긴 홈을 걸고 고리)", at=[H_Q]),
    dict(len=30, count=1, use="A11 꼬치(받침틀 A11 기둥을 지나 뒤판에, 뒤로 2 mm. 누름판을 끼움)", at=[H_S]),
    dict(len=25, count=1, use="작은 기어 핀(작은 기어 핀 기둥 구멍에 끝까지, 짧은 연결 막대 앞에 고리)", at=[]),
]
RINGS = {2: 3, 4: 0}
BUY = []

HAND = 10.0
HOLD = 30.0                            # 가로 막대를 세게 붙잡는 손(뉴턴) — 손잡이 손의 3배
E_PLA = 3500.0
RHO_PLA = 1.24e-3
FILL = 0.55


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return _cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


def _ring(x, y, z0, t=2.0):
    return _cyl(K.RING_OD / 2, z0, z0 + t, x, y, 48) - _cyl(K.RING_D / 2, z0 - 1, z0 + t + 1, x, y, 48)


def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지(048 방식)"""
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _place(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def _pose(m, deg, x, y, dz=0.0):
    return m.rotate((0.0, 0.0, deg)).translate((x, y, dz))


def _hexp(x, y, a):
    return K.hex_shape(x, y, a)


# ═════════════════ 기구 풀이(정확) ═════════════════
def pins(th):
    d = th - TH0
    a1 = POSE1 * DEG + d
    a2 = POSE2 * DEG - (Z1 / Z2) * d
    p1 = (O1[0] + R1 * math.cos(a1), O1[1] + R1 * math.sin(a1))
    p2 = (O2[0] + R2 * math.cos(a2), O2[1] + R2 * math.sin(a2))
    return a1, a2, p1, p2


def solve(p1, p2, x, phi, l1=L1, l2=L2, ha=HL, hb=HL, yb=BAR_Y):
    """두 연결 막대 길이 조건(뉴턴): |A − p1| = l1, |B − p2| = l2, A = M + ha(cos, sin), B = M − hb(cos, sin), M = (x, BAR_Y)"""
    det = 0.0
    for _ in range(60):
        c, s = math.cos(phi), math.sin(phi)
        ax, ay = x + ha * c - p1[0], yb + ha * s - p1[1]
        bx, by = x - hb * c - p2[0], yb - hb * s - p2[1]
        f1, f2 = ax * ax + ay * ay - l1 * l1, bx * bx + by * by - l2 * l2
        j11, j12 = 2 * ax, 2 * (-ax * ha * s + ay * ha * c)
        j21, j22 = 2 * bx, 2 * (bx * hb * s - by * hb * c)
        det = j11 * j22 - j12 * j21
        dx = (f1 * j22 - f2 * j12) / det
        dp = (j11 * f2 - j21 * f1) / det
        x -= dx
        phi -= dp
        if abs(dx) + abs(dp) < 1e-12:
            break
    return x, phi, det


N_KIN = 9000


@lru_cache(None)
def kin_table():
    """한 주기(큰 기어 5바퀴)를 N_KIN 칸으로 촘촘히 풂. 열: th, a1, a2, p1x, p1y, p2x, p2y, x, phi, Ax, Ay, Bx, By, det"""
    x, phi = 0.372 * K.UNIT, 94.4 * DEG
    out = []
    for i in range(N_KIN + 1):
        th = TH0 + PERIOD * i / N_KIN
        a1, a2, p1, p2 = pins(th)
        x, phi, det = solve(p1, p2, x, phi)
        c, s = math.cos(phi), math.sin(phi)
        out.append((th, a1, a2, p1[0], p1[1], p2[0], p2[1], x, phi, x + HL * c, BAR_Y + HL * s, x - HL * c, BAR_Y - HL * s, det))
    return np.array(out)


def state(th):
    """구동각 th 의 자세(표에서 가장 가까운 칸으로 출발해 다시 풂)"""
    T = kin_table()
    t = TH0 + ((th - TH0) % PERIOD)
    i = int(round((t - TH0) / PERIOD * N_KIN))
    a1, a2, p1, p2 = pins(t)
    x, phi, _ = solve(p1, p2, T[i, 7], T[i, 8])
    c, s = math.cos(phi), math.sin(phi)
    return dict(th=t, a1=a1, a2=a2, p1=p1, p2=p2, x=x, phi=phi, A=(x + HL * c, BAR_Y + HL * s), B=(x - HL * c, BAR_Y - HL * s))


@lru_cache(None)
def strokes():
    """막대 자리의 끝점(되돌아가는 곳)과 끝점 사이 거리(한 번 움직이는 거리)"""
    T = kin_table()
    xs = T[:, 7]
    ext = []
    for i in range(1, len(xs) - 1):
        if (xs[i] - xs[i - 1]) * (xs[i + 1] - xs[i]) < 0:
            ext.append((float(T[i, 0]), float(xs[i])))
    st = [abs(ext[k + 1][1] - ext[k][1]) for k in range(len(ext) - 1)]
    st.append(abs(ext[0][1] - ext[-1][1]))      # 주기 끝에서 처음으로 이어지는 한 번
    return ext, st


# ═════════════════ 기어 입체 ═════════════════
@lru_cache(None)
def gear_outline(z):
    if z == Z1:
        g = K.CM.involute_gear(Z1, M, s=math.pi * M / 2 - BL, ra=RA1, rf=RF1)
        return affinity.rotate(g, TPH1, origin=(0, 0))
    g = K.CM.involute_gear(Z2, M, s=math.pi * M / 2 - BL, ra=RA2, rf=RF2)
    return affinity.rotate(g, TPH2, origin=(0, 0))


def _gear_par(z):
    return (R1, WIN1) if z == Z1 else (R2, WIN2)


@lru_cache(None)
def gear_plan(z):
    r, (wc, wr) = _gear_par(z)
    wins = unary_union([circ(wr, (wc * math.cos((36 + 72 * k) * DEG), wc * math.sin((36 + 72 * k) * DEG)), 48) for k in range(5)])
    return gear_outline(z).difference(wins).buffer(0)


def _mark(z):
    """맞춤 표시(앞면의 얕은 세모 홈): 큰 기어는 작은 기어 쪽을 보는 이, 작은 기어는 큰 기어 쪽을 보는 이 사이(판화 자세에서)"""
    if z == Z1:
        a, rr = (AXIS + 180 - POSE1) * DEG, RF1 - 0.8
    else:
        a, rr = (AXIS - POSE2) * DEG, RF2 - 0.8
    c, s = math.cos(a), math.sin(a)
    t = (-s, c)
    tip = (rr * c, rr * s)
    b0 = ((rr - 3.0) * c + 1.6 * t[0], (rr - 3.0) * s + 1.6 * t[1])
    b1 = ((rr - 3.0) * c - 1.6 * t[0], (rr - 3.0) * s - 1.6 * t[1])
    return Polygon([tip, b0, b1])


@lru_cache(None)
def gear_body(z):
    """기어 + 크랭크 핀 굽·기둥(한 몸), 가운데 굴대 구멍(뒤쪽 1 mm 모따기), 맞춤 표시 — 꼬치 구멍은 뺀 것"""
    r, _ = _gear_par(z)
    body = (K.prism(gear_plan(z), *Z_G) + _cyl(COLLAR_R, Z_G[1] - 0.5, Z_COLLAR, r, 0.0, 64)
            + _cyl(CPIN_D / 2, Z_COLLAR - 0.1, Z_CPIN, r, 0.0, 64))
    bore = _cyl(BORE_D / 2, Z_G[0] - 1, Z_G[1] + 1, 0, 0, 96)
    cham = mf.Manifold.cylinder(1.1, BORE_D / 2 + 1.1, BORE_D / 2, 96).translate((0, 0, Z_G[0] - 0.1))
    mark = K.prism(_mark(z), Z_G[1] - MARK_D, Z_G[1] + 1)
    return body - bore - cham - mark


@lru_cache(None)
def gear_asm(z):
    """핀 기둥 속 꼬치 구멍(꼭 낌, 바닥 1.2 mm 막힘). 원점 = 축, 핀은 자기 각 0"""
    r, _ = _gear_par(z)
    return gear_body(z) - _cyl(K.FIT_D / 2, Z_HH, Z_CPIN + 1, r, 0.0, 48)


def gear_solid(z, ang_rad, dz=0.0):
    o = O1 if z == Z1 else O2
    return _pose(gear_asm(z), ang_rad / DEG, o[0], o[1], dz)


def gear_print(z):
    return _place(gear_asm(z))


# ═════════════════ 받침틀(굴대 둘·기둥·등뼈·안내틀 한 몸) ═════════════════
@lru_cache(None)
def x_range():
    T = kin_table()
    return float(T[:, 7].min()), float(T[:, 7].max())


CH_MARGIN = 0.6
CH_HW = R_ROLL + ROLL_GAP
RAIL_W0, RAIL_W1 = 4.0, 13.0           # 안내틀: 왼쪽 끝 이음 두께, 위·아래 벽 폭
BLOCK_HW = 14.5                        # Q11 기둥(안내틀 뿌리) 반폭(지레가 지나는 곳을 피함)


def ch_ends():
    lo, hi = x_range()
    return lo - CH_MARGIN, hi + CH_MARGIN


def block_plan():
    return box(BLOCK[0], BAR_Y - BLOCK_HW, BLOCK[1], BAR_Y + BLOCK_HW)


@lru_cache(None)
def rail_plan():
    x0, x1 = ch_ends()
    outer = box(x0 - CH_HW - RAIL_W0, BAR_Y - CH_HW - RAIL_W1, RAIL_X1, BAR_Y + CH_HW + RAIL_W1)
    ch = K.stadium((x0, BAR_Y), (x1, BAR_Y), 2 * CH_HW)
    return outer.difference(ch).difference(boss_plan(KEY_C / 2)).buffer(0)


def boss_plan(c=0.0):
    return box(BOSS[0] - c, BAR_Y - BOSS[2] - c, BOSS[1] + c, BAR_Y + BOSS[2] + c)


@lru_cache(None)
def rail_asm():
    return K.prism(rail_plan(), *Z_RAIL)


def rail_print():
    """납작하게(홈 벽이 세로로 서서 층이 고른 면, 서포트 없음)"""
    return _place(rail_asm())


@lru_cache(None)
def frame_plan():
    g = unary_union([circ(DISC1, O1), circ(DISC2, O2), circ(COL_R + 2.0, PS), block_plan(),
                     LineString([PS, O1]).buffer(5.0, 32), LineString([O1, O2]).buffer(6.0, 32),
                     LineString([(O1[0] + DISC1 - 5, BAR_Y), (BLOCK[0] + 1, BAR_Y)]).buffer(6.0, 32)])
    lw = unary_union([circ(7.0, (O1[0] + 20 * math.cos((45 + 90 * k) * DEG), O1[1] + 20 * math.sin((45 + 90 * k) * DEG))) for k in range(4)]
                     + [circ(5.5, (O2[0] + 16 * math.cos((45 + 90 * k) * DEG), O2[1] + 16 * math.sin((45 + 90 * k) * DEG))) for k in range(4)])
    return g.difference(lw).buffer(0)


def ridge_plan():
    return box(RIDGE[0], BAR_Y - RIDGE[2], RIDGE[1] + 1.0, BAR_Y + RIDGE[2])


def _post(o):
    r = POST_D / 2
    ch = mf.Manifold.cylinder(POST_CH + 0.1, r + POST_CH + 0.1, r, 96).translate((o[0], o[1], Z_FR[1] - 0.1))
    return _cyl(r, Z_FR[1] - 0.1, POST_TOP, o[0], o[1], 96) + ch


@lru_cache(None)
def frame_asm():
    body = K.prism(frame_plan(), *Z_FR) + _post(O1) + _post(O2)
    body = body + _cyl(COL_R, 0.0, Z_COL_S, *PS, 64) + K.prism(_hexp(*PS, HEX_A), Z_COL_S - 0.1, Z_COL_S + HEX_H)
    body = body + K.prism(ridge_plan(), Z_FR[1] - 0.1, RIDGE[3])
    body = body + K.prism(block_plan(), Z_FR[1] - 0.1, Z_RAIL[0]) + K.prism(boss_plan(), Z_RAIL[0] - 0.1, BOSS[3])
    return body - _cyl(K.FIT_D / 2, -1, 40, *PS, 32) - _cyl(K.FIT_D / 2, -1, 40, *PQ, 32)


def frame_print():
    return _place(frame_asm())


# ═════════════════ 누름판(꼭 끼는 구멍이라 A11 고리 노릇도 함) ═════════════════
@lru_cache(None)
def ret_plan():
    g = unary_union([circ(7.0, PS), circ(PAD1[1], PAD1[0]), circ(PAD2[1], PAD2[0]),
                     LineString([PS, PAD1[0]]).buffer(4.5, 32), LineString([PS, PAD2[0]]).buffer(4.5, 32)])
    return g.difference(K.fit_hole(*PS)).buffer(0)


@lru_cache(None)
def ret_asm():
    recess = K.prism(_hexp(*PS, HEX_A + 0.4), Z_RET[0] - 1, Z_RET[0] + HEX_H + 0.3)
    return K.prism(ret_plan(), *Z_RET) - recess


def ret_print():
    """앞면을 바닥에(육각 홈이 위로 열려 서포트 없음)"""
    return _place(ret_asm().rotate((180.0, 0.0, 0.0)))


# ═════════════════ 연결 막대 둘 ═════════════════
ROD_W = 9.0
NEAR_R, FAR_R = 7.2, 7.0


@lru_cache(None)
def rod_plan(L):
    g = unary_union([circ(NEAR_R), circ(FAR_R, (L, 0)), box(0, -ROD_W / 2, L, ROD_W / 2)])
    return g.difference(circ(NHOLE_D / 2, n=64)).difference(circ(LHOLE_D / 2, (L, 0), 64)).buffer(0)


@lru_cache(None)
def rod_asm(L):
    g = unary_union([circ(NEAR_R), circ(FAR_R, (L, 0)), box(0, -ROD_W / 2, L, ROD_W / 2)])
    g = g.difference(K.turn_hole(0.0, 0.0)).difference(circ(LHOLE_D / 2, (L, 0), 64)).buffer(0)
    return K.prism(g, *Z_ROD) - _cyl(NHOLE_D / 2, Z_ROD[0] - 1, Z_ROD[0] + NSTEP, 0.0, 0.0, 64)


def rod_solid(L, p, q, dz=0.0):
    return _pose(rod_asm(L), math.degrees(math.atan2(q[1] - p[1], q[0] - p[0])), p[0], p[1], dz)


# ═════════════════ 뜬 지레(앞으로 선 핀 둘·가운데 통 한 몸) ═════════════════
LEV_W = 10.0
LEV_ER = 7.0
LEV_MR = 7.0


@lru_cache(None)
def lever_plan():
    g = unary_union([circ(LEV_ER, (HL, 0)), circ(LEV_ER, (-HL, 0)), circ(LEV_MR), box(-HL, -LEV_W / 2, HL, LEV_W / 2)])
    return g.difference(circ(MHOLE_D / 2, n=64)).buffer(0)


@lru_cache(None)
def lever_asm():
    sleeve = K.prism(circ(LEV_MR).difference(circ(MHOLE_D / 2, n=64)), Z_LEV[1] - 0.1, Z_SLEEVE)
    return (K.prism(lever_plan(), *Z_LEV) + sleeve + _cyl(LPIN_D / 2, Z_LEV[1] - 0.1, LPIN_Z1, HL, 0.0, 64)
            + _cyl(LPIN_D / 2, Z_LEV[1] - 0.1, LPIN_Z1, -HL, 0.0, 64))


def lever_solid(st, dz=0.0, dx=0.0, dy=0.0):
    return _pose(lever_asm(), st["phi"] / DEG, st["x"] + dx, BAR_Y + dy, dz)


def lever_print():
    """뒷면을 바닥에, 핀 둘이 위로 서게(서포트 없음)"""
    return _place(lever_asm())


# ═════════════════ 굴림통·가로 막대(가운데 핀 한 몸) ═════════════════
@lru_cache(None)
def roller_asm():
    return _cyl(R_ROLL, *Z_ROLL, 0, 0, 96) - _cyl(MHOLE_D / 2, Z_ROLL[0] - 1, Z_ROLL[1] + 1, 0, 0, 64)


def roller_solid(st, dy=0.0, dz=0.0):
    return roller_asm().translate((st["x"], BAR_Y + dy, dz))


def roller_print():
    return _place(roller_asm())


BAR_W = 11.0
BAR_ER = 6.5


def slot_local():
    x0, x1 = ch_ends()
    return PQ[0] - x1 - 1.0, PQ[0] - x0 + 1.0


SLOT_W = K.TURN_D + 0.4


@lru_cache(None)
def bar_plan():
    s0, s1 = slot_local()
    end = s1 + SLOT_W / 2 + 3.0
    g = unary_union([circ(BAR_ER), box(0, -BAR_W / 2, end, BAR_W / 2)])
    return g.difference(K.stadium((s0, 0), (s1, 0), SLOT_W)).buffer(0)


@lru_cache(None)
def bar_asm():
    return K.prism(bar_plan(), *Z_BAR) + _cyl(MPIN_D / 2, MPIN_Z0, Z_BAR[0] + 0.1, 0, 0, 64)


def bar_solid(st, dz=0.0):
    return bar_asm().translate((st["x"], BAR_Y, dz))


def bar_print():
    """앞면을 바닥에, 핀이 위로 서게(서포트 없음)"""
    return _place(bar_asm().rotate((180.0, 0.0, 0.0)))


def rod1_print():
    """앞면을 바닥에(큰 구멍 턱이 위를 봐 서포트 없음)"""
    return _place(rod_asm(L1).rotate((180.0, 0.0, 0.0)))


def rod2_print():
    return _place(rod_asm(L2).rotate((180.0, 0.0, 0.0)))


PARTS = [
    dict(file="122-frame.stl", label="받침틀(굴대 둘·기둥 한 몸)", count=1, make=frame_print,
         pose="판을 바닥에 놓고 굴대·기둥이 위로 서게(서포트(허공에 뜬 곳을 받치는 기둥) 없음)"),
    dict(file="122-rail.stl", label="안내틀(굴림통이 구르는 홈)", count=1, make=rail_print, pose="납작하게 눕혀(서포트 없음)"),
    dict(file="122-gear-big.stl", label="큰 기어(이 30개, 핀 기둥 한 몸)", count=1, make=lambda: gear_print(Z1), pose="뒷면을 바닥에, 핀 기둥이 위로(서포트 없음)"),
    dict(file="122-gear-small.stl", label="작은 기어(이 25개, 핀 기둥 한 몸)", count=1, make=lambda: gear_print(Z2), pose="뒷면을 바닥에, 핀 기둥이 위로(서포트 없음)"),
    dict(file="122-retainer.stl", label="누름판(두 기어 앞을 막음)", count=1, make=ret_print, pose="앞면을 바닥에, 육각 홈이 위로(서포트 없음)"),
    dict(file="122-rod-long.stl", label="긴 연결 막대(72 mm)", count=1, make=rod1_print, pose="납작하게 눕혀(서포트 없음)"),
    dict(file="122-rod-short.stl", label="짧은 연결 막대(61 mm)", count=1, make=rod2_print, pose="납작하게 눕혀(서포트 없음)"),
    dict(file="122-lever.stl", label="뜬 지레(앞으로 선 핀 둘 한 몸)", count=1, make=lever_print, pose="뒷면을 바닥에, 핀 둘이 위로 서게(서포트 없음)"),
    dict(file="122-roller.stl", label="굴림통", count=1, make=roller_print, pose="세워 뽑아요(서포트 없음)"),
    dict(file="122-bar.stl", label="가로 막대(가운데 핀 한 몸 + 긴 홈)", count=1, make=bar_print, pose="앞면을 바닥에, 핀이 위로 서게(서포트 없음)"),
]


# ═════════════════ 자리(입체) ═════════════════
def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in (H_S, H_Q):
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


def base_solid():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 60.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))


def statics():
    return [("받침틀", frame_asm()), ("안내틀", rail_asm()), ("누름판", ret_asm()),
            (f"{H_S} 꼬치", _sk(*PS, SK_S[1], SK_S[2])),
            (f"{H_Q} 꼬치", _sk(*PQ, SK_Q[1], SK_Q[2])), (f"{H_Q} 고리", _ring(*PQ, Z_QRING[0])),
            ("뒤판", board_solid()), ("바닥판", base_solid())]


def movers(st, dzg=0.0, dzr=0.0, dzl=0.0, dzb=0.0, dzo=None):
    """움직이는 것 하나하나 따로(꼬치·고리도 따로 재요). dzg 기어(꼬치·고리·연결 막대가 함께), dzr 연결 막대만 더, dzl 지레, dzb 가로 막대, dzo 굴림통(없으면 dzb)"""
    dzo = dzb if dzo is None else dzo
    p1, p2 = st["p1"], st["p2"]
    return [("큰 기어", gear_solid(Z1, st["a1"], dzg)), ("손잡이 꼬치", _sk(*p1, SK_HAN[1] + dzg, SK_HAN[2] + dzg)),
            ("손잡이 고리", _ring(*p1, Z_RING[0] + dzg)),
            ("작은 기어", gear_solid(Z2, st["a2"], dzg)), ("작은 기어 핀 꼬치", _sk(*p2, SK_P2[1] + dzg, SK_P2[2] + dzg)),
            ("작은 기어 핀 고리", _ring(*p2, Z_RING[0] + dzg)),
            ("긴 연결 막대", rod_solid(L1, p1, st["A"], dzg + dzr)), ("짧은 연결 막대", rod_solid(L2, p2, st["B"], dzg + dzr)),
            ("뜬 지레", lever_solid(st, dzl)), ("굴림통", roller_solid(st, 0.0, dzo)), ("가로 막대(가운데 핀 한 몸)", bar_solid(st, dzb))]


def _bb_hit(a, b, gap=0.0):
    A, B = a.bounding_box(), b.bounding_box()
    return all(A[i] - gap <= B[i + 3] and B[i] - gap <= A[i + 3] for i in range(3))


N_STATES = 400
# 앞뒤 놀음 끝 자세(기어, 연결 막대(기어에 더), 지레, 가로 막대, 굴림통). 서로 밀어 막는 부품끼리는 실제로 갈 수 있는 끝까지만:
# 연결 막대는 핀 굽(17.6)·지레 앞면과 고리 사이, 지레는 등뼈(13.6)와 연결 막대 사이, 굴림통은 지레 가운데 통과 가로 막대 사이, 가로 막대는 안내틀과 Q11 고리 사이
PLAY_Z = ((-0.45, -0.28, -0.35, -0.35, -0.63),      # 모두 뒤로
          (0.45, 0.18, 0.90, 0.38, 0.85),           # 모두 앞으로
          (-0.45, 0.18, 0.10, 0.0, 0.0),            # 기어는 뒤, 지레는 앞
          (0.45, -0.38, -0.35, 0.38, -0.60))        # 기어는 앞, 지레는 뒤, 가로 막대 앞, 굴림통 뒤


def sample_states():
    sts = [dict(th=TH0 + PERIOD * i / N_STATES, tag="한 주기") for i in range(N_STATES)]
    for i in range(0, N_STATES, 50):
        th = TH0 + PERIOD * i / N_STATES + 0.013
        for dz in PLAY_Z:
            sts.append(dict(th=th, dzg=dz[0], dzr=dz[1], dzl=dz[2], dzb=dz[3], dzo=dz[4], tag="앞뒤 놀음 끝"))
    return sts


@lru_cache(None)
def overlaps():
    stt = statics()
    worst, bad, n = 0.0, [], 0
    sts = sample_states()
    for s in sts:
        st = state(s["th"])
        mv = movers(st, s.get("dzg", 0.0), s.get("dzr", 0.0), s.get("dzl", 0.0), s.get("dzb", 0.0), s.get("dzo"))
        lab = f"{s['tag']}, 큰 기어 {math.degrees(s['th'] - TH0):.0f}도"
        for i in range(len(mv)):
            others = [mv[j] for j in range(i + 1, len(mv))] + stt
            for nm, m in others:
                if not _bb_hit(mv[i][1], m):
                    continue
                v = vol(mv[i][1] ^ m)
                n += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{mv[i][0]} · {nm}({lab}) {v:.3f}")
    return bad, worst, n, len(sts)


# ═════════════════ 맞물림(평면 윤곽) ═════════════════
def gear_at(z, ang_rad, dx=0.0, dy=0.0):
    o = O1 if z == Z1 else O2
    return affinity.translate(affinity.rotate(gear_outline(z), ang_rad / DEG, origin=(0, 0)), o[0] + dx, o[1] + dy)


@lru_cache(None)
def mesh_free():
    """작은 기어를 원본 자리에 두고 큰 기어만 돌려 안 겹치는 각 범위(도) — 이 사이 틈. 큰 기어 한 이(12도) 동안 13곳, 축 사이 ±0.3"""
    out = {}
    for dd in (-0.3, 0.0, 0.3):
        ws = []
        for k in range(13):
            d = k * (12.0 / 12) * DEG
            a1 = POSE1 * DEG + d
            a2 = POSE2 * DEG - 1.2 * d
            g2 = gear_at(Z2, a2, 0.0, 0.0)
            ux, uy = math.cos(AXIS * DEG), math.sin(AXIS * DEG)

            def ov(e):
                return gear_at(Z1, a1 + e * DEG, dd * ux, dd * uy).intersection(g2).area

            lim = []
            for sg in (-1, 1):
                lo, hi = 0.0, 6.0
                if ov(0.0) > 1e-4:
                    lim.append(None)
                    continue
                while hi - lo > 0.01:
                    mid = (lo + hi) / 2
                    if ov(sg * mid) > 1e-4:
                        hi = mid
                    else:
                        lo = mid
                lim.append(lo)
            ws.append(None if None in lim else lim[0] + lim[1])
        out[dd] = ws
    return out


# ═════════════════ 힘(마찰 원 풀이, 모든 자세를 한꺼번에) ═════════════════
R_POST_F = BORE_D / 2                  # 기어 ↔ 굴대
R_P = NHOLE_D / 2                      # 연결 막대 작은 구멍 ↔ 핀 기둥
R_AB = LHOLE_D / 2                     # 연결 막대 큰 구멍 ↔ 지레 핀
R_MH = MHOLE_D / 2                     # 지레 가운데 구멍 ↔ 가로 막대 핀
R_RB = MHOLE_D / 2                     # 굴림통 구멍 ↔ 가로 막대 핀
N_FORCE = 1800                         # 한 주기를 1800 곳(큰 기어 1도마다)


def roll_drag(mu):
    k = mu * R_RB / R_ROLL
    return k / math.sqrt(max(1e-9, 1 - k * k))


@lru_cache(None)
def force_geom(n=N_FORCE):
    """한 주기에서 n 곳의 자세·빠르기(구동각에 대한 미분)"""
    T = kin_table()
    idx = np.linspace(0, N_KIN, n, endpoint=False).astype(int)
    h = PERIOD / N_KIN
    rows = []
    for i in idx:
        j0, j1 = (i - 1) % N_KIN, (i + 1) % N_KIN
        r, r0, r1 = T[i], T[j0], T[j1]

        def ang(rr, a, b):
            return math.atan2(rr[b + 1] - rr[a + 1], rr[b] - rr[a])
        w_r1 = (ang(r1, 3, 9) - ang(r0, 3, 9) + math.pi) % (2 * math.pi) - math.pi
        w_r2 = (ang(r1, 5, 11) - ang(r0, 5, 11) + math.pi) % (2 * math.pi) - math.pi
        rows.append(dict(p1=(r[3], r[4]), p2=(r[5], r[6]), x=r[7], phi=r[8], A=(r[9], r[10]), B=(r[11], r[12]),
                         v=(r1[7] - r0[7]) / (2 * h), wL=(r1[8] - r0[8]) / (2 * h), wr1=w_r1 / (2 * h), wr2=w_r2 / (2 * h)))
    return rows


def _cr(a, b):
    return a[0] * b[1] - a[1] * b[0]


def _system(g, dirn, ts):
    """평형 식(18개)의 계수. 미지수: 0 T, 1-2 굴대1, 3-4 굴대2, 5-6 F1(기어1→막대1), 7-8 F2, 9-10 G1(막대1→지레), 11-12 G2, 13-14 H(지레→미끄럼),
    15 Ng(이 힘, 기어1→기어2), 16 Nr(안내 → 굴림통, +y), 17 Ns(Q11 홈 → 막대, +y). dirn = +1(손잡이 반시계)·−1, ts = 이 옆면 마찰 방향(±1)"""
    e = ((O2[0] - O1[0]) / CD, (O2[1] - O1[1]) / CD)
    t = (-e[1], e[0])
    nvec = (dirn * math.cos(20 * DEG) * t[0] + math.sin(20 * DEG) * e[0], dirn * math.cos(20 * DEG) * t[1] + math.sin(20 * DEG) * e[1])
    tau = (-nvec[1], nvec[0])
    P = (O1[0] + RP1 * e[0], O1[1] + RP1 * e[1])
    M_ = (g["x"], BAR_Y)
    A = np.zeros((18, 18))
    # 기어1: R1 − F1 − Ng(n + μ ts τ) = 0 (마찰 성분은 오른쪽으로), 돌림: T + (p1−O1)×(−F1) + (P−O1)×(−Ng n) = 마찰
    A[0, 1], A[0, 5], A[0, 15] = 1, -1, -nvec[0]
    A[1, 2], A[1, 6], A[1, 15] = 1, -1, -nvec[1]
    d1 = (g["p1"][0] - O1[0], g["p1"][1] - O1[1])
    dP = (P[0] - O1[0], P[1] - O1[1])
    A[2, 0] = 1
    A[2, 5], A[2, 6] = d1[1], -d1[0]                  # (d × (−F)) = −(dx Fy − dy Fx)
    A[2, 15] = -_cr(dP, nvec)
    # 기어2
    A[3, 3], A[3, 7], A[3, 15] = 1, -1, nvec[0]
    A[4, 4], A[4, 8], A[4, 15] = 1, -1, nvec[1]
    d2 = (g["p2"][0] - O2[0], g["p2"][1] - O2[1])
    dP2 = (P[0] - O2[0], P[1] - O2[1])
    A[5, 7], A[5, 8] = d2[1], -d2[0]
    A[5, 15] = _cr(dP2, nvec)
    # 막대1: F1 − G1 = 0, 돌림(p1 둘레): (A−p1)×(−G1)
    A[6, 5], A[6, 9] = 1, -1
    A[7, 6], A[7, 10] = 1, -1
    a1v = (g["A"][0] - g["p1"][0], g["A"][1] - g["p1"][1])
    A[8, 9], A[8, 10] = a1v[1], -a1v[0]
    # 막대2
    A[9, 7], A[9, 11] = 1, -1
    A[10, 8], A[10, 12] = 1, -1
    b2v = (g["B"][0] - g["p2"][0], g["B"][1] - g["p2"][1])
    A[11, 11], A[11, 12] = b2v[1], -b2v[0]
    # 지레: G1 + G2 − H = 0, 돌림(M 둘레)
    A[12, 9], A[12, 11], A[12, 13] = 1, 1, -1
    A[13, 10], A[13, 12], A[13, 14] = 1, 1, -1
    am = (g["A"][0] - M_[0], g["A"][1] - M_[1])
    bm = (g["B"][0] - M_[0], g["B"][1] - M_[1])
    A[14, 9], A[14, 10] = -am[1], am[0]
    A[14, 11], A[14, 12] = -bm[1], bm[0]
    # 미끄럼(가로 막대 + 가운데 핀 + 굴림통): x: Hx − (끌림·부하) = 0, y: Hy + Nr + Ns = 0, 돌림(M 둘레): Ns (xQ − x) = 마찰 돌림
    A[15, 13] = 1
    A[16, 14], A[16, 16], A[16, 17] = 1, 1, 1
    A[17, 17] = PQ[0] - M_[0]
    return A, nvec, tau, dP, dP2


def _sgn(v):
    return 1.0 if v > 0 else (-1.0 if v < 0 else 0.0)


@lru_cache(None)
def _systems(dirn, ts):
    out = []
    for g in force_geom():
        A, nvec, tau, dP, dP2 = _system(g, dirn, ts)
        out.append((g, np.linalg.inv(A), nvec, tau, dP, dP2))
    return out


def solve_forces(mu, Q, dirn=1, ts=1, slide=False, iters=400):
    """모든 자세에서(한꺼번에) 마찰 μ(모든 접촉 같은 값), 가로 막대에 움직임 반대로 부하 Q 일 때 평형을 되풀이해 풂. 돌려주는 값: (u[n,18], 수렴[n], 자세 목록)"""
    sy = _systems(dirn, ts)
    G = [s_[0] for s_ in sy]
    Ai = np.array([s_[1] for s_ in sy])
    tau = np.array([s_[3] for s_ in sy])
    cP = np.array([_cr(s_[4], s_[3]) for s_ in sy])
    cP2 = np.array([_cr(s_[5], s_[3]) for s_ in sy])
    w1, w2 = dirn * 1.0, -dirn * Z1 / Z2
    wr1 = dirn * np.array([g["wr1"] for g in G])
    wr2 = dirn * np.array([g["wr2"] for g in G])
    wL = dirn * np.array([g["wL"] for g in G])
    sv = np.sign(dirn * np.array([g["v"] for g in G]))
    n = len(G)
    u = np.zeros((n, 18))
    done = np.zeros(n, bool)
    dead = np.zeros(n, bool)
    sg = np.sign
    for _ in range(iters):
        hyp = lambda i: np.hypot(u[:, i], u[:, i + 1])  # noqa: E731
        F1, F2, G1, G2, H = hyp(5), hyp(7), hyp(9), hyp(11), hyp(13)
        Rp1, Rp2 = hyp(1), hyp(3)
        Ng, Nr, Ns = np.abs(u[:, 15]), np.abs(u[:, 16]), np.abs(u[:, 17])
        b = np.zeros((n, 18))
        fr = mu * ts * Ng
        b[:, 0], b[:, 1] = fr * tau[:, 0], fr * tau[:, 1]
        b[:, 2] = fr * cP + mu * R_POST_F * Rp1 * sg(w1) + mu * R_P * F1 * sg(w1 - wr1)
        b[:, 3], b[:, 4] = -fr * tau[:, 0], -fr * tau[:, 1]
        b[:, 5] = -fr * cP2 + mu * R_POST_F * Rp2 * sg(w2) + mu * R_P * F2 * sg(w2 - wr2)
        b[:, 8] = mu * R_P * F1 * sg(wr1 - w1) + mu * R_AB * G1 * sg(wr1 - wL)
        b[:, 11] = mu * R_P * F2 * sg(wr2 - w2) + mu * R_AB * G2 * sg(wr2 - wL)
        b[:, 14] = mu * R_AB * G1 * sg(wL - wr1) + mu * R_AB * G2 * sg(wL - wr2) + mu * R_MH * H * sg(wL)
        drag = (mu if slide else roll_drag(mu)) * Nr
        b[:, 15] = (Q + drag + mu * Ns) * sv
        b[:, 17] = mu * R_MH * H * sg(-wL) + (0.0 if slide else 1.0) * drag * R_ROLL * sv
        un = np.einsum("nij,nj->ni", Ai, b)
        big = ~np.all(np.isfinite(un), axis=1) | (np.abs(un).max(axis=1) > 1e7)
        dead |= big
        un[dead] = 0.0
        conv = np.abs(un - u).max(axis=1) < 1e-7 * (1 + np.abs(un).max(axis=1))
        done |= conv & ~dead
        u = un
        if np.all(done | dead):
            break
    return u, done & ~dead, G


def _locked(mu, slide=False):
    for dirn in (1, -1):
        for ts in (1, -1):
            u, ok, _ = solve_forces(mu, 1.0, dirn, ts, slide, iters=300)
            if not np.all(ok) or np.any(u[:, 0] * dirn < -1e-9):
                return True
    return False


@lru_cache(None)
def lock_mu(slide=False):
    """잠기기 시작하는 마찰 계수(모든 접촉 같은 값): 0.1 씩 올리다 처음 잠기는 칸을 반씩 나눠 0.005 까지"""
    mu, prev = 0.0, 0.0
    while mu < 2.0:
        mu += 0.1
        if _locked(mu, slide):
            lo, hi = prev, mu
            while hi - lo > 0.005:
                mid = (lo + hi) / 2
                if _locked(mid, slide):
                    hi = mid
                else:
                    lo = mid
            return lo
        prev = mu
    return 2.0


@lru_cache(None)
def hold_forces():
    """가로 막대를 손으로 세게 붙잡고(HOLD 30 N 까지) 손잡이를 손 10 N 으로 억지로 돌릴 때, 모든 자세에서 힘의 최댓값.
    마찰 0 과 0.3 둘 다, 두 방향. 힘은 막대 부하에 비례하므로 막대 부하 1 로 풀어 min(HOLD, 손 돌림힘 / 막대 부하 1 일 때 돌림힘) 배 해요.
    (되돌아가는 곳 가까이에서는 손 돌림힘만으로 막대에 큰 힘이 나지만, 붙잡는 손이 30 N 을 넘기면 막대가 밀려 나가요)"""
    T_hand = HAND * R1
    keys = dict(T=0, rod1=0, rod2=0, pinA=0, pinB=0, M=0, Nr=0, Ng=0, post1=0, post2=0, Q=0)
    for mu in (0.0, 0.3):
        for dirn in (1, -1):
            for ts in ((1,) if mu == 0 else (1, -1)):
                U, OK, _ = solve_forces(mu, 1.0, dirn, ts)
                for u, ok in zip(U, OK):
                    if not ok:
                        continue
                    sc = min(HOLD, T_hand / max(abs(u[0]), 1e-9))
                    vals = dict(T=abs(u[0]) * sc, rod1=math.hypot(u[5], u[6]) * sc, rod2=math.hypot(u[7], u[8]) * sc,
                                pinA=math.hypot(u[9], u[10]) * sc, pinB=math.hypot(u[11], u[12]) * sc, M=math.hypot(u[13], u[14]) * sc,
                                Nr=abs(u[16]) * sc, Ng=abs(u[15]) * sc, post1=math.hypot(u[1], u[2]) * sc, post2=math.hypot(u[3], u[4]) * sc, Q=sc)
                    for k_, v_ in vals.items():
                        keys[k_] = max(keys[k_], v_)
    return keys


@lru_cache(None)
def guide_ratio():
    """마찰 없이 지레가 가운데 점을 미는 힘의 가로 : 세로 비 |Fx/Fy| 의 최솟값(막대에 부하 1)"""
    best = 9.0
    U, OK, _ = solve_forces(0.0, 1.0, 1, 1)
    for u in U:
        if abs(u[14]) > 1e-9:
            best = min(best, abs(u[13] / u[14]))
    return best


# ═════════════════ 응력 ═════════════════
Z_HAND = SK_HAN[2] - 7.5


@lru_cache(None)
def _modulus(g):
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


def rail_widths(s):
    """안내틀 평면을 x = s 에서 세로로 자른 위·아래 벽의 폭"""
    cut = rail_plan().intersection(LineString([(s, 0), (s, 200)]))
    segs = [g for g in getattr(cut, "geoms", [cut]) if not g.is_empty]
    up = [g.length for g in segs if g.centroid.y > BAR_Y]
    dn = [g.length for g in segs if g.centroid.y < BAR_Y]
    return (min(up) if up else 0.0), (min(dn) if dn else 0.0)


def tied_rail(P, a, L, width_fn, t, n=300):
    """두 벽이 뿌리(s = 0)에 붙고 끝(s = L)에서 이어진 홈 벽. 한 벽의 s = a 를 P 로 누를 때 이음 힘 R(두 벽 끝 처짐이 같음, 모르 적분),
    누른 곳 처짐·가장 큰 굽힘 응력(단면 계수 = 두께 × 폭² / 6). 시험 스크립트 scratch/glm/122_rail_defl.py 와 같은 식(고르게 굵은 벽에서 맞춰 봄)"""
    s = np.linspace(0.0, L, n + 1)
    w = np.array([width_fn(v) for v in s])
    EI = E_PLA * t * w ** 3 / 12.0
    la = np.maximum(a - s, 0.0)
    tr = lambda y: float(0.5 * np.sum((y[1:] + y[:-1]) * np.diff(s)))  # noqa: E731
    R = P * tr(la * (L - s) / EI) / (2.0 * tr((L - s) ** 2 / EI))
    M1 = P * la - R * (L - s)
    M2 = R * (L - s)
    sig = np.maximum(np.abs(M1), np.abs(M2)) / (t * w * w / 6.0)
    return R, tr(M1 * la / EI), float(sig.max()), float(s[int(sig.argmax())])


def rail_widths(xs):
    """안내틀 평면을 x = xs 에서 세로로 자른 위·아래 벽 가운데 좁은 쪽 폭"""
    cut = rail_plan().intersection(LineString([(xs, 0), (xs, 200)]))
    segs = [g for g in getattr(cut, "geoms", [cut]) if not g.is_empty and g.length > 1e-6]
    up = [g.length for g in segs if g.bounds[1] > BAR_Y]
    dn = [g.length for g in segs if g.bounds[3] < BAR_Y]
    return min(up + dn) if up and dn else 30.0


@lru_cache(None)
def rail_mech(P):
    """굴림통이 홈 벽 하나를 P 로 누를 때(굴림통 자리 21곳): 가장 큰 응력, 그 자리, 누른 곳 처짐(mm). 뿌리 = Q11 기둥 왼쪽 면"""
    x0, _ = ch_ends()
    root = BOSS[0]
    L = root - x0
    t = Z_RAIL[1] - Z_RAIL[0]
    wf = lambda sv: rail_widths(root - sv)  # noqa: E731
    best, defl, where = 0.0, 0.0, None
    lo, hi = x_range()
    for xa in np.linspace(lo, hi, 21):
        R, d, sg, sm = tied_rail(P, root - xa, L, wf, t)
        defl = max(defl, d)
        if sg > best:
            best, where = sg, (float(xa), float(root - sm), wf(sm))
    return best, where, defl


def tooth_root(z):
    rf = RF1 if z == Z1 else RF2
    ring = circ(rf + 0.3, n=360).exterior
    g_in = gear_outline(z).intersection(ring.buffer(0.01))
    return max(p.length for p in getattr(g_in, "geoms", [g_in])) / 2


def _sec(m, z, c, r):
    """입체 m 을 높이 z 에서 잘라 (c 둘레 반지름 r 안) 단면의 가장 작은 단면 계수"""
    sec = K.D.man_slice(m, float(z)).intersection(circ(r, c))
    return None if sec.is_empty else _modulus(sec)


@lru_cache(None)
def stress_path():
    """세워 뽑아 층이 가로지르는 곳(한계 10)·눕혀 뽑은 곳(15)·꼬치(35). 힘은 hold_forces(막대를 30 N 까지 붙잡고 손 10 N 으로 억지로 돌림)의
    최댓값을 모두 같은 쪽으로 더해요(유리한 가정 없음). 단면은 실제 입체를 잘라 재요"""
    f = hold_forces()
    zs = math.pi * K.SKEWER_D ** 3 / 32
    zrod = (Z_ROD[0] + Z_ROD[1]) / 2
    zc = (Z_G[0] + Z_G[1]) / 2
    out, where = {}, {}
    out["손잡이 꼬치 휨(핀 기둥 위)"] = ((HAND * (Z_HAND - Z_CPIN) + f["rod1"] * (Z_ROD[1] - Z_CPIN)) / zs, 35.0)
    out["작은 기어 핀 꼬치 휨"] = (f["rod2"] * (Z_ROD[1] - Z_CPIN) / zs, 35.0)
    for z_, nm, F, hand in ((Z1, "큰", f["rod1"], HAND), (Z2, "작은", f["rod2"], 0.0)):
        r = R1 if z_ == Z1 else R2
        best = 0.0
        for zz in np.arange(Z_G[1] + 0.1, Z_CPIN - 0.2, 0.3):
            S_ = _sec(gear_asm(z_), zz, (r, 0.0), COLLAR_R + 0.3)
            Mb = hand * (Z_HAND - zz) + F * max(zrod - zz, 0.0)
            if S_:
                best = max(best, Mb / S_)
        out[f"{nm} 기어 핀 기둥(층 사이)"] = (best, 10.0)
    zl = _sec(lever_asm(), Z_LEV[1] + 0.3, (HL, 0.0), LPIN_D / 2 + 0.5)
    out["지레 핀 휨(층 사이)"] = (max(f["pinA"], f["pinB"]) * (zrod - Z_LEV[1] - 0.3) / zl, 10.0)
    zm = _sec(bar_asm(), Z_BAR[0] - 0.3, (0.0, 0.0), MPIN_D / 2 + 0.5)
    out["가로 막대 핀 휨(층 사이)"] = (f["M"] * (Z_BAR[0] - 0.3 - (Z_LEV[0] + Z_LEV[1]) / 2) / zm, 10.0)
    best, wz = 0.0, None
    for zz in np.arange(Z_FR[1] + 0.05, Z_G[0] + 2.0, 0.25):
        S_ = _sec(frame_asm(), zz, O1, POST_D / 2 + POST_CH + 0.2)
        Mb = HAND * (Z_HAND - zz) + f["rod1"] * (zrod - zz) + f["Ng"] * max(zc - zz, 0.0)
        if S_ and Mb / S_ > best:
            best, wz = Mb / S_, float(zz)
    out["큰 기어 굴대 뿌리(층 사이)"] = (best, 10.0)
    rs, rw, rd = rail_mech(f["Nr"])
    out["안내틀 벽 휨"] = (rs, 15.0)
    zb = _sec(frame_asm(), Z_FR[1] + 0.5, ((BLOCK[0] + BLOCK[1]) / 2, BAR_Y), 40.0)
    mk = f["Nr"] * ((BOSS[0] + BOSS[1]) / 2 - x_range()[0])
    out["안내틀 돌기 옆면 눌림"] = (6 * mk / ((BOSS[3] - Z_RAIL[0]) * (BOSS[1] - BOSS[0]) ** 2), 10.0)
    out["안내틀 뿌리 기둥(층 사이)"] = (f["Nr"] * ((Z_RAIL[0] + Z_RAIL[1]) / 2 - Z_FR[1] - 0.5) / zb, 10.0)
    b = Z_G[1] - Z_G[0]
    for z_, nm in ((Z1, "큰"), (Z2, "작은")):
        ra, rf = (RA1, RF1) if z_ == Z1 else (RA2, RF2)
        out[f"{nm} 기어 이뿌리"] = (6 * f["Ng"] * (ra - rf) / (b * tooth_root(z_) ** 2), 15.0)
    where.update(post=wz, rail=rw, rail_defl=rd)
    return out, f, where


# ═════════════════ 헛도는 양(구멍 놀음이 쌓임) ═════════════════
PLAY = dict(p1=NHOLE_D - CPIN_D, A=LHOLE_D - LPIN_D, B=LHOLE_D - LPIN_D, p2=NHOLE_D - CPIN_D,
            M=MHOLE_D - MPIN_D, My=MHOLE_D - MPIN_D + 2 * ROLL_GAP, post1=BORE_D - POST_D, post2=BORE_D - POST_D, gear=2 * BL, key=KEY_C)


@lru_cache(None)
def lost_motion(with_y=True):
    """방향을 바꿀 때 가로 막대가 늦게 따라오는 양(mm): 놀음마다 막대 자리의 민감도 × 놀음(구멍 지름 차)을 모두 같은 쪽으로 더함(가장 나쁨).
    연결 막대 구멍 놀음 = 막대 길이가 그만큼 변한 것, 굴대 놀음 = 크랭크 반지름 변화, 이 사이 틈 = 작은 기어 각 놀음,
    지레 가운데 구멍 ↔ 가로 막대 핀 = 힘 쪽으로 놀음만큼 밀림(가로 1, 세로 민감도 — 어느 쪽이든 √(1 + 민감도²) 배를 넘지 않음),
    굴림통 구멍 ↔ 핀, 굴림통 ↔ 홈 벽 = 세로로만 밀림(홈 벽이 미는 힘은 세로). 한 주기 600곳 — 크랭크와 연결 막대가 일직선인
    죽은 점 가까이에서 크랭크 반지름 놀음의 민감도가 가장 커져요(그 자리가 최댓값). 돌려주는 값: 최소, 가운데, 최대, 최대인 큰 기어 각(도)"""
    T = kin_table()
    out = []
    e = 1e-4
    for i in range(0, N_KIN, 15):
        th = T[i, 0]
        x0, ph0 = T[i, 7], T[i, 8]
        d = th - TH0
        a1 = POSE1 * DEG + d
        a2 = POSE2 * DEG - 1.2 * d

        def X(dl1=0, dl2=0, dr1=0, dr2=0, da2=0, dy=0):
            p1 = (O1[0] + (R1 + dr1) * math.cos(a1), O1[1] + (R1 + dr1) * math.sin(a1))
            p2 = (O2[0] + (R2 + dr2) * math.cos(a2 + da2), O2[1] + (R2 + dr2) * math.sin(a2 + da2))
            return solve(p1, p2, x0, ph0, L1 + dl1, L2 + dl2, yb=BAR_Y + dy)[0]
        base = X()
        sens = dict(L1=abs(X(dl1=e) - base) / e, L2=abs(X(dl2=e) - base) / e, r1=abs(X(dr1=e) - base) / e, r2=abs(X(dr2=e) - base) / e,
                    a2=abs(X(da2=e) - base) / e, y=abs(X(dy=e) - base) / e)
        lm = (sens["L1"] * (PLAY["p1"] + PLAY["A"]) + sens["L2"] * (PLAY["p2"] + PLAY["B"]) + sens["r1"] * PLAY["post1"]
              + sens["r2"] * PLAY["post2"] + sens["a2"] * PLAY["gear"] / RP2)
        tk = (x0 - BOSS[0]) / (BOSS[1] - BOSS[0])              # 안내틀이 돌기 안에서 놀 때 굴림통 자리의 세로 놀음 = 틈 × (1 − 2t)
        lm += (sens["y"] * (PLAY["My"] + PLAY["key"] * (1 - 2 * tk)) + PLAY["M"] * math.hypot(1.0, sens["y"])) if with_y else PLAY["M"]
        out.append((lm, math.degrees(d)))
    v = np.array([o[0] for o in out])
    return float(v.min()), float(np.median(v)), float(v.max()), out[int(v.argmax())][1]


# ═════════════════ 손가락 자리 ═════════════════
FING_D, FING_L, FING_NEED = 16.0, 15.0, 12.0


@lru_cache(None)
def finger_gap():
    best, where = 1e9, None
    stt = statics()
    for i in range(0, 180):
        th = TH0 + PERIOD * i / 180
        st = state(th)
        f = _cyl(FING_D / 2, SK_HAN[2] - FING_L, SK_HAN[2], *st["p1"], 48)
        others = [(nm, m) for nm, m in movers(st) if nm != "손잡이 꼬치"] + stt      # 손잡이 꼬치는 손가락 원통 속이라 뺌
        for nm, m in others:
            if not _bb_hit(f, m, FING_NEED * 1.2):
                continue
            d = f.min_gap(m, 30.0)
            if d < best:
                best, where = d, (nm, math.degrees(th - TH0))
    return best, where


# ═════════════════ 조립 경로 ═════════════════
def assembly_seq():
    """(이름, 입체들) — 모두 앞에서 뒤로 60 mm 밀어 넣음"""
    st = state(TH0)
    p1, p2 = st["p1"], st["p2"]
    return [
        ("받침틀", [frame_asm()]),
        (f"{H_Q} 꼬치", [_sk(*PQ, SK_Q[1], SK_Q[2])]),
        ("작은 기어", [gear_solid(Z2, st["a2"])]),
        ("큰 기어(맞물리며)", [gear_solid(Z1, st["a1"])]),
        (f"{H_S} 꼬치", [_sk(*PS, SK_S[1], SK_S[2])]),
        ("누름판", [ret_asm()]),
        ("뜬 지레", [lever_solid(st)]),
        ("안내틀(돌기에 꼭 끼움)", [rail_asm()]),
        ("가로 막대 + 굴림통(핀이 굴림통·지레 가운데를 꿰고, 긴 홈이 Q11 꼬치에)", [bar_solid(st), roller_solid(st)]),
        (f"{H_Q} 고리", [_ring(*PQ, Z_QRING[0])]),
        ("짧은 연결 막대(핀 기둥과 지레 아래 핀에)", [rod_solid(L2, p2, st["B"])]),
        ("작은 기어 핀 꼬치", [_sk(*p2, SK_P2[1], SK_P2[2])]),
        ("작은 기어 핀 고리", [_ring(*p2, Z_RING[0])]),
        ("긴 연결 막대(핀 기둥과 지레 위 핀에)", [rod_solid(L1, p1, st["A"])]),
        ("손잡이 꼬치", [_sk(*p1, SK_HAN[1], SK_HAN[2])]),
        ("손잡이 고리", [_ring(*p1, Z_RING[0])]),
    ]


@lru_cache(None)
def assembly_paths():
    placed = [board_solid(), base_solid()]
    out = []
    for name, sols in assembly_seq():
        worst = 0.0
        for d in [(0.0, 0.0, float(k)) for k in range(0, 61)]:
            for s_ in sols:
                m = s_.translate(d)
                for p in placed:
                    if _bb_hit(m, p):
                        worst = max(worst, vol(m ^ p))
        out.append((name, worst))
        placed += sols
    return out


# ═════════════════ 안내 글 ═════════════════
def _guide():
    ext, st = strokes()
    smax, smin = max(st), min(st)
    lm = lost_motion()
    return dict(
        principle="큰 기어(이 30개)와 작은 기어(이 25개)가 맞물려 돌아요. 두 기어에는 가운데에서 떨어진 곳에 핀(크랭크 핀)이 하나씩 있어서, 기어가 돌면 핀이 동그라미를 그려요. "
                  "두 핀에서 나온 연결 막대 둘이 뜬 지레(받침점 없이 가운데에 구멍만 있는 막대)의 위 끝과 아래 끝을 잡아요. 지레 가운데에 꽂힌 가로 막대는 옆으로만 움직이게 안내틀이 잡아 줘요. "
                  "지레 가운데는 두 핀이 움직인 거리를 더해 반으로 나눈 만큼(평균만큼) 움직여요. 두 핀이 같은 쪽으로 움직일 때는 크게, 서로 반대로 움직일 때는 거의 안 움직여요. "
                  "맞물린 두 기어는 이가 같은 수만큼 지나가요. 그래서 이가 더 적은 작은 기어가 큰 기어보다 조금 빨리 돌아요. "
                  "큰 기어가 1바퀴 돌 때 작은 기어는 1바퀴와 5분의 1바퀴(1.2바퀴) 돌아요. 그래서 두 핀이 같이 움직이는 때와 엇갈리는 때가 천천히 번갈아 와요. "
                  f"이가 150개 지나가는 동안 큰 기어는 5바퀴, 작은 기어는 꼭 6바퀴 돌아서 두 핀이 처음 자리로 함께 돌아와요. 그 동안 가로 막대는 {len(st) // 2}번 왔다 갔다 해요. "
                  f"한 번 가는 거리는 가장 길 때 약 {smax:.0f} mm, 가장 짧을 때 약 {smin:.0f} mm 예요. 그다음부터는 같은 모양이 되풀이돼요. "
                  "가로 막대의 핀에는 굴림통(핀에 꿰어 도는 작은 원통)이 있어서 안내틀 홈 속을 굴러가요. 홈 벽에 바로 문질러지면 지레가 막대를 비스듬히 밀어 벽에 세게 눌려서 뻑뻑해져요. 굴러가면 훨씬 가벼워요. "
                  f"구멍과 핀 사이에는 종이 몇 장 두께의 틈이 있어요. 그래서 움직이는 방향이 바뀔 때마다 가로 막대가 조금 늦게 따라와요. "
                  f"늦는 양은 가장 작을 때 약 {lm[0]:.1f} mm, 가장 클 때 약 {lm[2]:.1f} mm 예요. 그래서 가장 짧은 왕복(약 {smin:.0f} mm)은 거의 안 보여요. 고장이 아니에요.",
        steps=[
            f"꼬치를 표대로 잘라요(50 mm 1개, 45 mm 1개, 30 mm 1개, 25 mm 1개). 자른 끝은 사포로 다듬어요. 받침틀을 뒤판에 대고 {H_Q} 구멍 자리에 맞춰요. "
            "그다음 45 mm 꼬치를 앞에서 받침틀 오른쪽 기둥 구멍으로 꽂아 뒤판 뒤로 2 mm 나오게 해요.",
            "작은 기어를 아래 굴대에, 큰 기어를 위 굴대에 끼워요. 두 기어 앞면의 세모 표시가 서로 마주 보게 맞물리고, 두 핀 기둥은 모두 위(살짝 왼쪽)를 봐요.",
            f"30 mm 꼬치를 받침틀 왼쪽 기둥 구멍으로 {H_S} 에 꽂아 뒤판 뒤로 2 mm 나오게 해요. 누름판의 육각 홈을 그 기둥에 맞춰 끝까지 밀어 넣어요. 누름판 두 끝이 두 기어 왼쪽 가장자리를 덮어요.",
            "뜬 지레를 핀 둘이 앞을 보게 들어요. 가운데 통이 받침틀 가운데 등뼈(지레를 받치는 길쭉한 부분) 위에 오게 얹어요. 그대로 손으로 잡고 있어요.",
            "안내틀의 네모 구멍을 받침틀 오른쪽 기둥 위의 네모 돌기에 맞춰 끝까지 눌러 끼워요. 지레 가운데 통이 안내틀 홈 속에 보여요.",
            f"굴림통을 가로 막대의 핀에 끼워요. 그 핀을 안내틀 홈으로 넣어 지레 가운데 구멍까지 꽂아요. 막대 오른쪽 긴 홈은 {H_Q} 꼬치에 걸어요. {H_Q} 꼬치 끝에 고리를 끼워요.",
            "짧은 연결 막대를 작은 구멍의 넓은 쪽이 뒤로 가게 들어요. 작은 구멍을 작은 기어 핀 기둥에, 큰 구멍을 지레 아래 핀에 끼워요. "
            "25 mm 꼬치를 막대의 작은 구멍으로 넣어 핀 기둥 구멍에 끝까지 꽂아요. 꼬치 끝에 고리를 끼워 막대에 닿게 민 뒤, 종이 한 장 두께만큼 띄워요.",
            "긴 연결 막대도 작은 구멍의 넓은 쪽이 뒤로 가게 들어요. 작은 구멍을 큰 기어 핀 기둥에, 큰 구멍을 지레 위 핀에 끼워요. "
            "50 mm 꼬치(손잡이)를 막대의 작은 구멍으로 넣어 핀 기둥 구멍에 끝까지 꽂아요. 꼬치 끝에 고리를 끼워 막대에 닿게 민 뒤, 종이 한 장 두께만큼 띄워요.",
            "손잡이 꼬치의 끝 15 mm 부분을 잡고 반시계 방향으로 천천히 돌려요. 가로 막대가 가장 크게 움직일 때와 가장 작게 움직일 때가 번갈아 와요. 큰 기어 5바퀴마다 되풀이돼요.",
        ],
        ask=["가로 막대가 가장 크게 움직일 때 두 핀은 어떻게 움직이고 있나요? 가장 작게 움직일 때는요?",
             "작은 기어의 이를 30개로 바꾸면 가로 막대는 어떻게 움직일까요? 큰 기어 몇 바퀴마다 같은 모양이 되풀이되는지 이 수로 셈해 봐요."],
        simplify=[],
        note="모두 서포트 없이 뽑아요. 뽑는 자세는 이래요. 받침틀은 판을 바닥에 놓고 굴대·기둥이 위로 서게 해요. 기어 둘과 지레는 뒷면을 바닥에 놓아요. "
             "누름판·가로 막대·연결 막대는 앞면을 바닥에 놓아요. 안내틀은 납작하게 눕혀요. 굴림통은 구멍이 위로 뚫리게 세워 뽑아요. "
             "채움(속을 채우는 비율) 20퍼센트 이상, 벽 3겹(바깥 테두리를 세 번 찍는 두께)으로 해요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요. "
             "기어는 굴대 위에서, 굴림통은 핀 위에서 손가락으로 돌려 봐서 가볍게 돌아야 하고, 안내틀은 돌기에 꼭 끼어 흔들리지 않아야 해요. 너무 빡빡하면 돌기 옆면을 사포로 살짝 다듬어요.",
    )


GUIDE = _guide()
GUIDE["simplify"] = [
    f"두 기어의 이 수({Z1}·{Z2}), 이 크기(모듈 {M:g} mm), 두 축 사이 {CD:g} mm 와 방향, 크랭크 반지름(핀이 기어 가운데에서 떨어진 거리) {R1:g}·{R2:g} mm, 연결 막대 {L1:g}·{L2:g} mm, 지레 {LEV:g} mm 는 모델(책의 기계를 본뜬 3D 설계) 그대로예요. "
    f"전체를 위로 {SHIFT:.1f} mm 옮겨 가로 막대 줄이 뒤판 구멍의 {H_Q[1:]}번 가로줄에 오게 했어요.",
    "모델은 뒤판에서 나온 쇠 축에 기어가 돌아요. 여기서는 받침틀과 한 몸으로 선 굴대(지름 12 mm)에 기어를 꿰고, 앞을 누름판이 막아요.",
    "모델의 가로 막대는 고리 하나를 지나 미끄러져요. 여기서는 가로 막대의 핀에 굴림통을 꿰어, 안내틀 홈 속을 구르게 했어요. 홈 벽에 바로 문질러지면 지레가 막대를 비스듬히 밀어 잘 잠겨서예요. "
    f"가로 막대 오른쪽의 긴 홈은 {H_Q} 꼬치에 걸려 막대가 돌아가지 않게만 해요.",
    "모델과 달리 연결 막대가 지레 앞에 있어요(지레 핀이 앞으로 서요). 안내틀은 따로 뽑아 받침틀 오른쪽 기둥의 긴 네모 돌기에 꼭 끼워요. "
    "안내틀 왼쪽 아래로는 지레와 연결 막대가 지나가서 받침틀에서 받쳐 올릴 수 없고, 한 몸으로 뽑으면 그 아래에 서포트가 필요해서예요.",
    "크랭크 핀은 기어와 한 몸인 출력 기둥(지름 9.6 mm)이고, 그 가운데 꽂은 꼬치가 손잡이를 겸해요(모델에는 손잡이가 없어요). 연결 막대 작은 구멍은 뒤쪽이 기둥에, 앞쪽이 꼬치에 돌아요. "
    "기둥에 맞는 구멍(지름 10 mm)은 고리(바깥지름 10 mm)로 막을 수 없어서, 고리가 앞쪽의 작은 구멍을 막게 했어요. 지레 두 끝 핀과 가로 막대 핀도 한 몸이에요.",
    f"이가 끼지 않게 이의 두께를 {BL:g} mm 씩 깎고, 구멍마다 틈을 두었어요. 그래서 방향을 바꿀 때 가로 막대가 조금 늦게 따라와요.",
]


# ═════════════════ 그림 ═════════════════
def plan_at(g, deg, x, y):
    return affinity.translate(affinity.rotate(g, deg, origin=(0, 0)), x, y)


def plans(st):
    p1, p2 = st["p1"], st["p2"]
    r1d = math.degrees(math.atan2(st["A"][1] - p1[1], st["A"][0] - p1[0]))
    r2d = math.degrees(math.atan2(st["B"][1] - p2[1], st["B"][0] - p2[0]))
    return dict(g1=plan_at(gear_plan(Z1), st["a1"] / DEG, *O1), g2=plan_at(gear_plan(Z2), st["a2"] / DEG, *O2),
                c1=circ(CPIN_D / 2, p1), c2=circ(CPIN_D / 2, p2),
                r1=plan_at(rod_plan(L1), r1d, *p1), r2=plan_at(rod_plan(L2), r2d, *p2),
                lev=plan_at(lever_plan(), st["phi"] / DEG, st["x"], BAR_Y), bar=plan_at(bar_plan(), 0, st["x"], BAR_Y),
                lp=unary_union([circ(LPIN_D / 2, st["A"]), circ(LPIN_D / 2, st["B"])]),
                roll=circ(R_ROLL, (st["x"], BAR_Y)), mpin=circ(MPIN_D / 2, (st["x"], BAR_Y)),
                rail=rail_plan(), ret=ret_plan(), frame=frame_plan())


RET_FILL, RET_LINE = "#bfdbfe", "#1d4ed8"
RAIL_FILL, RAIL_LINE = "#d1fae5", "#047857"


def stroke_inset(f, x0, y0, wpx, hpx, title):
    """한 주기 동안 가로 막대 자리 작은 그래프(그림 안의 칸, 픽셀 좌표). scratch/glm/122_inset.py 를 줄여 옮김"""
    T = kin_table()
    th, xs = T[::10, 0], T[::10, 7]
    lo, hi = float(xs.min()), float(xs.max())
    f.raw(f'<rect x="{x0 - 46:.1f}" y="{y0 - hpx - 24:.1f}" width="{wpx + 58:.1f}" height="{hpx + 46:.1f}" fill="#ffffff" stroke="#94a3b8"/>')
    pts = " ".join(f"{x0 + (t - TH0) / PERIOD * wpx:.1f},{y0 - (v - lo) / (hi - lo) * hpx:.1f}" for t, v in zip(th, xs))
    f.raw(f'<polyline points="{pts}" fill="none" stroke="#c2410c" stroke-width="1.8"/>')
    f.raw(f'<line x1="{x0}" y1="{y0}" x2="{x0 + wpx}" y2="{y0}" class="dim"/>')
    f.raw(f'<line x1="{x0}" y1="{y0}" x2="{x0}" y2="{y0 - hpx}" class="dim"/>')
    for k in range(6):
        f.text(x0 + k * wpx / 5, y0 + 13, f"{k}바퀴", "s", "middle", px=True)
    f.text(x0 - 5, y0, "0", "s", "end", px=True)
    f.text(x0 - 5, y0 - hpx + 4, f"{hi - lo:.0f} mm", "s", "end", px=True)
    f.text(x0 - 40, y0 - hpx - 9, title, "s", "start", px=True)


def draw():
    st = state(TH0 + 0.9)
    P = plans(st)
    f = K.Fig(1400, 880)
    f.at(700, 690, 3.4)
    f.text(20, 28, f"{NO:03d} 두 기어로 만드는 가변 왕복 조립 — 뒤판 정면도(파란 글자 = 꼬치를 꽂는 구멍)", "h", "start", px=True)
    f.board()
    f.path(P["frame"], "none", "#7c2d12", 1.0, 1.0, "4 3")
    f.printed(P["g1"], 0.95)
    f.printed(P["g2"], 0.95)
    f.path(P["ret"], RET_FILL, RET_LINE, 1.2, 0.7)
    f.printed(P["lev"], 0.95)
    f.printed(P["r1"], 0.95, hatch="hp2")
    f.printed(P["r2"], 0.95, hatch="hp2")
    f.path(P["c1"], "#fdba74", "#9a3412", 1.0)
    f.path(P["c2"], "#fdba74", "#9a3412", 1.0)
    f.path(P["lp"], "#fdba74", "#9a3412", 1.0)
    f.path(P["rail"], RAIL_FILL, RAIL_LINE, 1.2, 0.65)
    f.path(P["roll"], "#e2e8f0", "#475569", 1.0)
    f.printed(P["bar"], 0.95, hatch="hp2")
    f.path(P["mpin"], "#fdba74", "#9a3412", 1.0)
    for h, p in ((H_S, PS), (H_Q, PQ)):
        f.skewer_end(*p, name=h, dy=-12)
    f.skewer_end(*st["p1"], name="")
    f.skewer_end(*st["p2"], name="")
    lo, hi = x_range()
    f.line(lo, BAR_Y + 24, hi, BAR_Y + 24, "dim", True, True)
    f.text((lo + hi) / 2, BAR_Y + 26, f"가로 막대 핀이 가는 곳 전체 {hi - lo:.0f} mm", "s")
    f.arc_arrow(*O1, 44.0, 120, 170)
    xr = 120.0
    f.label(st["p1"][0], st["p1"][1], -127, 150, "손잡이 꼬치(큰 기어 핀 기둥에)", "end")
    f.label(O1[0] - 30, O1[1] + 20, -127, 166, "큰 기어(이 30개)", "end")
    f.label(O2[0] - 20, O2[1] - 15, -127, 40, "작은 기어(이 25개)", "end")
    f.label(PAD1[0][0], PAD1[0][1], -127, 120, "누름판(파랑)", "end")
    f.label(st["p2"][0], st["p2"][1], -127, 70, "작은 기어 핀 꼬치", "end")
    f.label((st["p1"][0] + st["A"][0]) / 2, (st["p1"][1] + st["A"][1]) / 2, xr, 166, "긴 연결 막대", "start")
    f.label(st["A"][0], st["A"][1], xr, 150, "뜬 지레(연결 막대 뒤, 핀 둘 한 몸)", "start")
    f.label(30, BAR_Y + 12, xr, 135, "안내틀(초록, 받침틀 돌기에 끼움)", "start")
    f.label(st["x"], BAR_Y + R_ROLL - 1, xr, 104, "굴림통 + 가로 막대 핀", "start")
    f.label(st["x"] + 50, BAR_Y - 4, xr, 88, "가로 막대", "start")
    f.label((st["p2"][0] + st["B"][0]) / 2, (st["p2"][1] + st["B"][1]) / 2, xr, 60, "짧은 연결 막대", "start")
    ext, sts = strokes()
    lm = lost_motion()
    K.notes(f, 730, [
        "● 주황 빗금 = 출력 부품, 파랑 = 누름판, 초록 = 안내틀, 회색 원 = 굴림통, 갈색 점선 = 뒤에 가려진 받침틀.",
        f"● 큰 기어 5바퀴(작은 기어 6바퀴)마다 되풀이. 그 동안 가로 막대는 {len(sts) // 2}번 왕복하고,",
        f"   한 번 가는 거리는 약 {min(sts):.0f} mm 에서 {max(sts):.0f} mm 까지 바뀌어요(오른쪽 그래프).",
        "● 손잡이를 반시계로 돌려요(반대로 돌려도 돼요). 손잡이 꼬치 끝 15 mm 쪽을 잡아요.",
        f"● 방향을 바꿀 때 가로 막대가 약 {lm[0]:.1f}~{lm[2]:.1f} mm 늦게 따라와요(구멍 틈). 가장 짧은 왕복은 거의 안 보여요.",
    ])
    stroke_inset(f, 900, 840, 450, 100, "가로 막대 자리 — 큰 기어 5바퀴(한 주기) 동안")
    a1 = f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 두 기어로 만드는 가변 왕복 조립 그림")
    return [a1, draw_parts(), draw_steps()]


def draw_parts():
    g = K.Fig(1300, 960)
    g.text(20, 28, f"{NO:03d} 부품 — 출력 10가지(10개) + 꼬치 자르기 표", "h", "start", px=True)

    def put(geom, ox, oy, s, title, sub=""):
        g.at(ox, oy, s)
        g.printed(geom, 1.0)
        b = geom.bounds
        g.text((b[0] + b[2]) / 2, b[3] + 5 / s * 3.0, title, "s")
        if sub:
            g.text((b[0] + b[2]) / 2, b[1] - 9 / s * 1.6, sub, "s")

    put(gear_plan(Z1).difference(circ(BORE_D / 2)).union(circ(COLLAR_R, (R1, 0))), 190, 250, 2.6, f"큰 기어 1개: 이 {Z1}개",
        f"핀 기둥(지름 {CPIN_D:g})은 가운데에서 {R1:g} mm")
    g.path(circ(CPIN_D / 2, (R1, 0)), "#fdba74", "#9a3412", 1.2)
    put(gear_plan(Z2).difference(circ(BORE_D / 2)).union(circ(COLLAR_R, (R2, 0))), 450, 250, 2.6, f"작은 기어 1개: 이 {Z2}개",
        f"핀 기둥은 가운데에서 {R2:g} mm")
    g.path(circ(CPIN_D / 2, (R2, 0)), "#fdba74", "#9a3412", 1.2)
    fp = affinity.translate(unary_union([frame_plan(), boss_plan()]), -O1[0] + 10, -O1[1])
    put(fp, 800, 260, 1.45, "받침틀 1개(굴대 둘·기둥·등뼈·네모 돌기 한 몸)")
    put(affinity.translate(rail_plan(), -40, -BAR_Y), 1090, 440, 1.5, "안내틀 1개", "네모 구멍을 받침틀 돌기에 꼭 끼움")
    rp = affinity.translate(ret_plan(), -PS[0], -PS[1])
    put(rp, 110, 600, 2.0, "누름판 1개")
    put(rod_plan(L1), 300, 520, 2.6, f"긴 연결 막대 1개({L1:g} mm)")
    put(rod_plan(L2), 300, 600, 2.6, f"짧은 연결 막대 1개({L2:g} mm)")
    put(lever_plan(), 760, 560, 2.6, f"뜬 지레 1개({LEV:g} mm, 두 끝에 핀 지름 {LPIN_D:g} mm)", "가운데 통과 두 핀이 앞으로 서요")
    put(circ(R_ROLL).difference(circ(MHOLE_D / 2)), 1150, 560, 3.0, f"굴림통 1개(지름 {2 * R_ROLL:g} mm)")
    put(bar_plan().union(circ(MPIN_D / 2)), 560, 700, 2.6, "가로 막대 1개", f"눈의 핀(지름 {MPIN_D:g} mm)이 뒤로 서요")
    g.path(circ(MPIN_D / 2), "#fdba74", "#9a3412", 1.2)
    y0 = 800
    g.text(20, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 길이 mm)", "t", "start", px=True)
    rows = [f"{s['len']} mm {s['count']}개 — {s['use']}" + (f"  ({', '.join(s['at'])})" if s["at"] else "") for s in SKEWERS]
    K.notes(g, y0 + 22, rows)
    K.notes(g, y0 + 22 + 18 * len(rows) + 6, [f"멈춤 고리: 얇은 것(2 mm) {RINGS[2]}개 (공용 부품 000-ring2). {H_S} 에는 고리 대신 누름판이 꼭 끼어요."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} 두 기어로 만드는 가변 왕복 부품 그림")


def draw_steps():
    st = state(TH0)
    P = plans(st)
    fr, rl, g1, g2, ret = unary_union([P["frame"], boss_plan()]), P["rail"], P["g1"], P["g2"], P["ret"]
    r1, r2, lev, roll, bar = P["r1"], P["r2"], P["lev"], P["roll"], P["bar"]
    base = [("뒤판", K.BOARD_T, "board")]
    q_stack = [("받침틀 기둥", Z_RAIL[0], "old"), ("안내틀", Z_RAIL[1] - Z_RAIL[0], "old"), ("", Z_BAR[0] - Z_RAIL[1], "gap"),
               ("가로 막대", Z_BAR[1] - Z_BAR[0], "new"), ("", Z_QRING[0] - Z_BAR[1], "gap")]
    gb = [fr, g1, g2, ret]
    steps = [
        dict(cap=f"꼬치를 잘라요(50·45·30·25 mm). 받침틀을 대고 {H_Q} 에 45 mm 꼬치(뒤로 2 mm).", new=[fr], sk=[H_Q]),
        dict(cap="작은 기어·큰 기어를 굴대에. 세모 표시가 마주 보게, 핀 기둥은 위.", new=[g1, g2], old=[fr], sk_old=[H_Q]),
        dict(cap=f"{H_S} 에 30 mm 꼬치, 누름판을 기둥 육각에 끝까지.", new=[ret], old=[fr, g1, g2], sk=[H_S], sk_old=[H_Q]),
        dict(cap="지레를 핀이 앞을 보게 등뼈 위에 얹고 잡고 있어요.", new=[lev], old=gb, sk_old=[H_S, H_Q]),
        dict(cap="안내틀 네모 구멍을 받침틀 돌기에 끝까지 눌러 끼워요.", new=[rl], old=gb + [lev], sk_old=[H_S, H_Q]),
        dict(cap=f"굴림통을 끼운 가로 막대 핀을 지레 가운데까지, 긴 홈은 {H_Q} 에. 고리.", new=[roll, bar], old=gb + [lev, rl], sk_old=[H_S, H_Q],
             stack=base + q_stack + [("고리", 2, "ring")], stack_title=f"{H_Q} 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap="짧은 연결 막대를 작은 기어 핀 기둥과 지레 아래 핀에. 25 mm 꼬치, 고리.", new=[r2], old=gb + [lev, rl, roll, bar], sk_old=[H_S, H_Q]),
        dict(cap="긴 연결 막대를 큰 기어 핀 기둥과 지레 위 핀에. 50 mm 손잡이, 고리.", new=[r1], old=gb + [lev, rl, roll, bar, r2], sk_old=[H_S, H_Q]),
        dict(cap="손잡이를 반시계로 돌려요. 막대가 크게, 작게 번갈아 왕복해요.", old=gb + [lev, r1, r2, rl, roll, bar], sk_old=[H_S, H_Q],
             spin=[(O1[0], O1[1], 44.0, 120, 170)], arrows=[(st["x"] + 30, BAR_Y + 20, st["x"] + 55, BAR_Y + 20)]),
    ]
    assert len(steps) == len(GUIDE["steps"])
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 두 기어로 만드는 가변 왕복 — 만드는 순서", steps, per_row=3, pw=380,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


# ═════════════════ 검사 ═════════════════
def _hole_r(m, z, xy):
    sec = K.D.man_slice(m, z)
    return Point(*xy).distance(sec.boundary) if sec.contains(Point(*xy)) is False else 0.0


def seg_point_dist(px, py, ax, ay, bx, by):
    """점과 선분 사이 가장 짧은 거리(배열). scratch/glm/122_segdist.py 를 줄여 옮김(끝 넘어선 점·가운데 옆 점·길이 0 선분으로 시험)"""
    dx, dy = bx - ax, by - ay
    L2_ = dx * dx + dy * dy
    t = np.clip(np.where(L2_ > 0, ((px - ax) * dx + (py - ay) * dy) / np.where(L2_ > 0, L2_, 1.0), 0.0), 0.0, 1.0)
    return np.hypot(px - ax - t * dx, py - ay - t * dy)


def lock_where(mu):
    """마찰 mu 에서 잠기는(풀리지 않거나 손잡이 돌림힘이 거꾸로) 자세의 큰 기어 각(도) 목록"""
    out = set()
    for dirn in (1, -1):
        for ts in (1, -1):
            u, ok, _ = solve_forces(mu, 1.0, dirn, ts, False, iters=300)
            bad = (~ok) | (u[:, 0] * dirn < -1e-9)
            for i in np.nonzero(bad)[0]:
                out.add(round(360.0 * 5 * i / N_FORCE))
    return sorted(out)


def check():
    rows = []
    T = kin_table()
    # 1 원본 값
    cd = math.hypot(O1[0] - O2[0], O1[1] - O2[1])
    ang = math.degrees(math.atan2(O1[1] - O2[1], O1[0] - O2[0]))
    st0 = state(TH0)
    pa1 = math.degrees(math.atan2(st0["p1"][1] - O1[1], st0["p1"][0] - O1[0]))
    pa2 = math.degrees(math.atan2(st0["p2"][1] - O2[1], st0["p2"][0] - O2[0]))
    ok1 = (abs(cd - CD) < 1e-6 and abs(ang - AXIS) < 1e-6 and K.name_of(*PS) == H_S and K.name_of(*PQ) == H_Q and abs(O1[1] - BAR_Y) < 1e-9
           and abs(pa1 - POSE1) < 1e-6 and abs(pa2 - POSE2) < 1e-6 and abs(math.hypot(*np.subtract(st0["A"], st0["p1"])) - L1) < 1e-6
           and abs(math.hypot(*np.subtract(st0["B"], st0["p2"])) - L2) < 1e-6)
    rows.append(K.row("원본 그대로: 이 30·25개, 모듈 2.5, 축 사이 68.75·방향 102.2도, 크랭크 18·16.5, 연결 막대 72·61, 지레 80, 판화 자세 핀 각 101·101.5도, 막대 줄 = 큰 기어 축 높이", ok1,
                      f"큰 기어 축 ({O1[0]:.2f}, {O1[1]:.2f}), 작은 기어 축 ({O2[0]:.2f}, {O2[1]:.2f}) — 모델 자리에서 위로 {SHIFT:.2f}. 축 사이 {cd:.3f}, 방향 {ang:.2f}도, "
                      f"판화 자세 핀 각 {pa1:.1f}·{pa2:.1f}도, 꼬치 자리 {H_S}{PS}·{H_Q}{PQ}"))
    # 2 주기·행정
    ext, st = strokes()
    lo, hi = x_range()
    endgap = abs(T[-1, 7] - T[0, 7]) + abs(T[-1, 8] - T[0, 8])
    detmin = float(np.abs(T[:, 13]).min())
    ok2 = (endgap < 1e-6 and detmin > 1.0 and len(st) == 12 and max(st) > 30 and min(st) < 10
           and f"{len(st) // 2}번" in GUIDE["principle"] and f"{max(st):.0f} mm" in GUIDE["principle"] and f"{min(st):.0f} mm" in GUIDE["principle"])
    rows.append(K.row("한 주기·가로 막대 행정(정확한 기구 풀이, 한 주기 9000칸), 학생 글의 숫자와 같음", ok2,
                      f"큰 기어 5바퀴(작은 기어 6바퀴)마다 처음 자세로 돌아옴(끝과 처음 차 {endgap:.1e}). 되돌아가는 곳 {len(ext)}곳 = {len(st) // 2}번 왕복. "
                      f"한 번 가는 거리: " + ", ".join(f"{v:.1f}" for v in st) + f" mm (가장 긴 {max(st):.1f}, 가장 짧은 {min(st):.1f}). 가운데 점 x {lo:.2f} ~ {hi:.2f}. "
                      f"풀이 판별값 최소 {detmin:.0f}(0 이면 막힘 — 한 번도 가까이 안 감)"))
    # 3 이 모양
    tips = [K.CM.tip_thickness(z, M, s=math.pi * M / 2 - BL, ra=ra) for z, ra in ((Z1, RA1), (Z2, RA2))]
    roots = [tooth_root(Z1), tooth_root(Z2)]
    rows.append(K.row("이 모양: 이끝 두께 1.2 mm 이상, 이뿌리 3 mm 이상", min(tips) >= 1.2 and min(roots) >= 3.0,
                      f"이끝 큰 {tips[0]:.2f}·작은 {tips[1]:.2f}, 이뿌리 큰 {roots[0]:.2f}·작은 {roots[1]:.2f}, 이 두께에서 기어마다 {BL:g} 깎음"))
    # 4 맞물림 틈
    mf_ = mesh_free()
    allw = [w for v in mf_.values() for w in v]
    ok4 = None not in allw and min(allw) * DEG * RP1 >= 0.3 and max(allw) <= 4.0
    rows.append(K.row("맞물림: 작은 기어를 원본 자리에 두고 큰 기어를 돌려 안 겹치는 각(이 사이 틈)이 피치원 위 0.3 mm 이상, 4도 이하(축 사이 ±0.3 도)", ok4,
                      "; ".join(f"축 사이 {dd:+g}: " + (f"{min(v):.2f}~{max(v):.2f}도" if None not in v else "겹침") for dd, v in mf_.items())
                      + (f" — 가장 좁을 때 피치원 위 {min(allw) * DEG * RP1:.2f} mm" if None not in allw else "")))
    # 5 잠김
    lk, lks = lock_mu(), lock_mu(True)
    gr = guide_ratio()
    lw = lock_where(lk + 0.005)
    rows.append(K.row("스스로 잠기지 않음: 모든 접촉(이 옆면·굴대 둘·연결 막대 구멍 넷·지레 가운데 구멍·굴림통 구멍·Q11 홈)에 같은 마찰을 쓸 때 "
                      "잠기기 시작하는 계수가 0.7 의 1.1배(0.77) 이상, 한 주기 모든 자세(큰 기어 1도마다 1800곳)에서 가장 나쁜 값",
                      lk >= 0.77,
                      f"1800곳 × 돌리는 방향 둘 × 이 마찰 방향 둘에서, 마찰 원(구멍 반지름 × 마찰)으로 18개 평형 식을 되풀이해 풀어 손잡이 돌림힘이 끝없이 커지거나 거꾸로 되는 마찰을 찾았어요. "
                      f"잠기기 시작하는 계수 {lk:.3f} — 처음 잠기는 자세는 큰 기어 {', '.join(f'{v}도' for v in lw[:6])}(가로 막대가 되돌아가는 곳 가까이). "
                      f"굴림통 없이 핀이 홈 벽에 바로 미끄러지면 {lks:.3f}(0.77 아래라 굴림통을 달았어요). 마찰이 없을 때 지레가 가운데를 미는 힘의 가로 : 세로 가장 나쁜 비 {gr:.2f}"))
    # 6 응력
    sp, f, wh = stress_path()
    ok6 = all(v * 1.1 <= lim for v, lim in sp.values())
    rows.append(K.row(f"응력이 한계의 1.1배 여유 아래(N/제곱 mm): 손잡이 끝 10 N 으로 억지로 돌리고 가로 막대는 {HOLD:g} N 까지 붙잡음, 마찰 0·0.3, 두 방향, 한 주기 1800곳에서 가장 큰 힘을 같은 쪽으로 더함", ok6,
                      ", ".join(f"{k} {v:.1f}(한계 {lim:g})" for k, (v, lim) in sp.items())
                      + f". 최대 힘(N): 긴 막대 {f['rod1']:.1f}, 짧은 막대 {f['rod2']:.1f}, 지레 핀 {max(f['pinA'], f['pinB']):.1f}, 가로 막대 핀 {f['M']:.1f}, 굴림통 → 안내틀 {f['Nr']:.1f}, "
                      f"이 {f['Ng']:.1f}, 큰 기어 굴대 {f['post1']:.1f}, 막대 부하 {f['Q']:.0f}, 손잡이 돌림힘 {f['T']:.0f} N·mm(손 한계 {HAND * R1:.0f}). "
                      f"안내틀 가장 나쁜 곳: 굴림통 x {wh['rail'][0]:.1f}, 단면 x {wh['rail'][1]:.1f}, 벽 폭 {wh['rail'][2]:.1f}, 누른 곳 처짐 {wh['rail_defl']:.2f} mm(굴림통 틈 {ROLL_GAP:g} 와 따로, 홈 전체가 휨)"))
    # 7 헛도는 양
    lm = lost_motion()
    rows.append(K.row("구멍 놀음이 쌓여 헛도는 양(방향을 바꿀 때 가로 막대가 늦는 양)이 가장 긴 왕복의 10% 이하, 학생 글에 까닭과 함께 적음",
                      lm[2] <= 0.1 * max(strokes()[1]) and f"약 {lm[0]:.1f} mm" in GUIDE["principle"] and f"약 {lm[2]:.1f} mm" in GUIDE["principle"] and "거의 안 보여요" in GUIDE["principle"],
                      f"놀음(지름 차): 크랭크 핀 {PLAY['p1']:.2f}, 지레 핀 {PLAY['A']:.2f}, 지레 가운데 구멍 {PLAY['M']:.2f}, 굴림통 구멍 + 홈 틈(세로) {PLAY['My']:.2f}, 안내틀 ↔ 돌기 {PLAY['key']:.2f}(굴림통 자리에서는 돌기에서 먼 만큼 커짐), 굴대 {PLAY['post1']:.2f}, 이 사이 {PLAY['gear']:.2f}. "
                      f"원래 설계 검사(기준 3 mm)는 지레 가운데의 세로 놀음을 빼고 쟀어요(빼면 가장 큰 {lost_motion(False)[2]:.2f}). 넣으면 그 몫만 {lm[2] - lost_motion(False)[2] + PLAY['M']:.2f} 라서 "
                      f"구멍 틈을 보통(0.4)으로 두는 한 3 mm 아래가 될 수 없어, 기준을 가장 긴 왕복의 10%({0.1 * max(strokes()[1]):.1f} mm)로 했어요. "
                      f"한 주기 600곳에서 민감도 × 놀음을 같은 쪽으로 모두 더해 가장 작은 {lm[0]:.2f}, 가운데 {lm[1]:.2f}, 가장 큰 {lm[2]:.2f} mm(큰 기어 {lm[3]:.0f}도, 크랭크와 연결 막대가 거의 일직선인 곳)"))
    # 8 입체 겹침
    bad, wv, n, ns = overlaps()
    rows.append(K.row(f"입체로 움직여 겹침 0({ns} 자세: 한 주기 {N_STATES}곳 + 앞뒤 놀음 끝), 부품·꼬치·고리 하나하나 쌍마다 0.01 세제곱 mm 이하", not bad,
                      "; ".join(bad[:5]) if bad else f"{n}쌍 재어 최대 {wv:.4f}(기어 둘·꼬치 둘·고리 둘·연결 막대 둘·지레·굴림통·가로 막대 × 받침틀·누름판·꼬치·고리·뒤판·바닥판)"))
    # 9 조립 경로
    ap = assembly_paths()
    rows.append(K.row("조립 순서대로 앞에서 밀어 넣을 때 막히지 않음(입체 경로: 1 mm 씩)", all(v <= 0.01 for _, v in ap), "; ".join(f"{nm} {v:.3f}" for nm, v in ap)))
    # 10 손가락
    fg, fw = finger_gap()
    engage = Z_CPIN - Z_HH
    ok10 = R1 >= 18 and engage >= 8 and SK_HAN[2] <= 60 and fg >= FING_NEED * 1.1
    rows.append(K.row(f"손가락 자리: 손잡이 꼬치 끝 {FING_L:g} mm 둘레 지름 {FING_D:g} 원통이 다른 모든 것에서 {FING_NEED:g} mm 이상(한 주기 180곳), 손잡이 18 mm 이상·물림 8 mm 이상·끝 60 이내", ok10,
                      f"손잡이가 축에서 {R1:g}, 핀 기둥 구멍 물림 {engage:.1f}, 꼬치 {SK_HAN[1]:g}~{SK_HAN[2]:g}. 가장 가까운 {fg:.1f} mm({fw[0]}, 큰 기어 {fw[1]:.0f}도), 기준 1.1배 {FING_NEED * 1.1:.1f}"))
    # 11 앞뒤 쌓기·빠지지 않음·기움
    sa, sb = state(TH0 + 0.3), state(TH0 + 7.0)
    g_fwd = min(vol(gear_solid(z_, sa["a1"] if z_ == Z1 else sa["a2"], Z_RET[0] - Z_G[1] + 0.3) ^ ret_asm()) for z_ in (Z1, Z2))
    rods_a = rod_solid(L1, sa["p1"], sa["A"]) + rod_solid(L2, sa["p2"], sa["B"])
    l_fwd = vol(lever_solid(sa, Z_ROD[0] - Z_LEV[1] + 0.3) ^ rods_a)
    l_back = min(vol(lever_solid(s_, -(Z_LEV[0] - RIDGE[3] + 0.3)) ^ frame_asm()) for s_ in (state(TH0 + float(T[int(np.argmin(T[:, 7])), 0] - TH0)),
                                                                                         state(TH0 + float(T[int(np.argmax(T[:, 7])), 0] - TH0))))
    b_fwd = vol(bar_solid(sa, Z_QRING[0] - Z_BAR[1] + 0.3) ^ _ring(*PQ, Z_QRING[0]))
    r_back = vol(roller_solid(sb, 0.0, -(Z_ROLL[0] - Z_SLEEVE + 0.3)) ^ lever_solid(sb))
    rod_fwd = vol(rod_solid(L1, sa["p1"], sa["A"], Z_RING[0] - Z_ROD[1] + 0.3) ^ _ring(*sa["p1"], Z_RING[0]))
    rail_fwd = vol(rail_asm().translate((0, 0, Z_BAR[0] - Z_RAIL[1] + 0.3)) ^ bar_solid(sa))
    rail_eng = (BOSS[3] - Z_RAIL[0]) - (Z_BAR[0] - Z_RAIL[1]) - (Z_QRING[0] - Z_BAR[1])
    rod_tilt = (NHOLE_D - CPIN_D) / (Z_ROD[1] - Z_ROD[0])
    drop = rod_tilt * L1
    pin_eng = LPIN_Z1 - (Z_ROD[0] + drop)
    gtilt = (Z_G[0] - Z_FR[1] + Z_RET[0] - Z_G[1]) / DISC2
    rim = gtilt * RA1
    ahead = dict(Q11=SK_Q[2] - Z_QRING[1], A11=SK_S[2] - Z_RET[1], p2=SK_P2[2] - Z_RING[1])
    ok11 = (Z_G[0] - Z_FR[1] >= 0.4 and Z_RET[0] - Z_G[1] >= 0.4 and Z_ROD[0] - Z_COLLAR >= 0.3 and Z_ROD[0] - Z_LEV[1] >= 0.3
            and Z_LEV[0] - RIDGE[3] >= 0.3 and Z_LEV[0] - (Z_COL_S + HEX_H) >= 0.3 and Z_RAIL[0] - Z_SLEEVE >= 0.3 and Z_RAIL[0] - Z_ROD[1] - 0.45 - 0.2 >= 0.3
            and Z_BAR[0] - Z_RAIL[1] >= 0.3 and g_fwd > 1 and l_fwd > 1 and l_back > 1 and b_fwd > 1 and r_back > 1 and rod_fwd > 1 and rail_fwd > 1 and rail_eng >= 2.0 and BOSS[3] <= Z_BAR[0] - 0.3
            and pin_eng >= 2.0 and rim < Z_ROD[0] - Z_G[1] and POST_TOP <= Z_G[1] - 0.3 and MPIN_Z0 <= Z_LEV[0] + 1e-9
            and all(v >= 4.5 for v in ahead.values()))
    rows.append(K.row("앞뒤(z) 쌓기·빠지지 않음·기움: 층 사이 틈, 기어는 누름판이, 지레는 앞을 연결 막대가 뒤를 받침틀 등뼈가, 가로 막대는 Q11 고리가, 안내틀은 가로 막대가(돌기에 2 mm 이상 물린 채), 굴림통은 지레 가운데 통이 막음, "
                      "연결 막대가 기울어도 지레 핀에 걸림, 꼬치가 고리(누름판) 앞으로 4.5 mm 이상", ok11,
                      f"받침틀 {Z_FR[1]:g}(등뼈 {RIDGE[3]:g}) · 기어 {Z_G[0]:g}~{Z_G[1]:g}(핀 굽 ~{Z_COLLAR:g}, 핀 기둥 ~{Z_CPIN:g}) · 누름판 {Z_RET[0]:g}~{Z_RET[1]:g} · 지레 {Z_LEV[0]:g}~{Z_LEV[1]:g}(가운데 통 ~{Z_SLEEVE:g}, 핀 ~{LPIN_Z1:g}) · "
                      f"연결 막대 {Z_ROD[0]:g}~{Z_ROD[1]:g} · 고리 {Z_RING[0]:g}~{Z_RING[1]:g} · 안내틀 {Z_RAIL[0]:g}~{Z_RAIL[1]:g} · 가로 막대 {Z_BAR[0]:g}~{Z_BAR[1]:g}(핀 ~{MPIN_Z0:g}) · {H_Q} 고리 {Z_QRING[0]:g}~{Z_QRING[1]:g}. "
                      f"틈만큼 + 0.3 밀었을 때 겹침(세제곱 mm): 기어 → 누름판 {g_fwd:.1f}, 지레 → 연결 막대 {l_fwd:.1f}, 지레 → 등뼈 {l_back:.1f}(가운데 점 양 끝 자리), 가로 막대 → 고리 {b_fwd:.1f}, "
                      f"굴림통 → 지레 통 {r_back:.1f}, 연결 막대 → 핀 고리 {rod_fwd:.1f}, 안내틀 → 가로 막대 {rail_fwd:.1f}(그때도 돌기에 {rail_eng:.1f} mm 물림). 연결 막대가 핀 기둥 위에서 가장 기울면(틈 {NHOLE_D - CPIN_D:.2f} ÷ 두께 {Z_ROD[1] - Z_ROD[0]:g}) "
                      f"긴 막대 끝이 {drop:.1f} mm 앞으로 들려도 지레 핀에 {pin_eng:.1f} mm 걸려요. 기어 기움은 이끝 {rim:.2f} mm. "
                      f"고리 앞 꼬치: {H_Q} {ahead['Q11']:.1f}, {H_S}(누름판 앞) {ahead['A11']:.1f}, 작은 기어 핀 {ahead['p2']:.1f}"))
    # 12 꼬치·고리
    ok12 = (all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and all(abs(a[2] - a[1] - a[0]) < 1e-9 for a in (SK_S, SK_Q, SK_HAN, SK_P2))
            and SK_S[2] <= 40 and SK_Q[2] <= 40 and [s_["len"] for s_ in SKEWERS] == [SK_HAN[0], SK_Q[0], SK_S[0], SK_P2[0]]
            and sum(RINGS.values()) == 3 and all(f"{s_['len']} mm" in GUIDE["steps"][0] for s_ in SKEWERS) and len(SKEWERS) == 4)
    rows.append(K.row("꼬치 4개 길이 5 mm 단위·15 mm 이상, 뒤판 꼬치 앞으로 40 이내, 꼬치 자르기 글과 표가 같음, 고리 3개", ok12,
                      ", ".join(f"{s_['len']} mm" for s_ in SKEWERS) + f"; 고리 {RINGS[2]}개(Q11·두 핀 꼬치 끝), {H_S} 는 누름판이 꼭 끼어 고리 노릇"))
    # 13 구멍 크기
    hr = {"큰 기어 굴대 구멍": (_hole_r(gear_asm(Z1), 8.0, (0, 0)), BORE_D / 2), "작은 기어 굴대 구멍": (_hole_r(gear_asm(Z2), 8.0, (0, 0)), BORE_D / 2),
          "큰 기어 핀 기둥 꼬치 구멍(꼭 낌)": (_hole_r(gear_asm(Z1), 19.0, (R1, 0)), K.FIT_D / 2), "작은 기어 핀 기둥 꼬치 구멍(꼭 낌)": (_hole_r(gear_asm(Z2), 19.0, (R2, 0)), K.FIT_D / 2),
          "연결 막대 작은 구멍 뒤쪽(핀 기둥)": (_hole_r(rod_asm(L1), 19.0, (0, 0)), NHOLE_D / 2), "연결 막대 작은 구멍 앞쪽(꼬치)": (_hole_r(rod_asm(L1), 21.0, (0, 0)), K.TURN_D / 2), "연결 막대 큰 구멍": (_hole_r(rod_asm(L1), 20.0, (L1, 0)), LHOLE_D / 2),
          "지레 가운데 구멍": (_hole_r(lever_asm(), 16.0, (0, 0)), MHOLE_D / 2), "굴림통 구멍": (_hole_r(roller_asm(), 25.0, (0, 0)), MHOLE_D / 2),
          "받침틀 A11 구멍(꼭 낌)": (_hole_r(frame_asm(), 1.5, PS), K.FIT_D / 2), "받침틀 Q11 구멍(꼭 낌)": (_hole_r(frame_asm(), 12.0, PQ), K.FIT_D / 2),
          "안내틀 네모 구멍 높이(돌기 20 + 틈)": (_hole_r(rail_asm(), 25.0, ((BOSS[0] + BOSS[1]) / 2, BAR_Y)), BOSS[2] + KEY_C / 2),
          "누름판 구멍(꼭 낌)": (_hole_r(ret_asm(), 16.0, PS), K.FIT_D / 2)}
    blind = _hole_r(gear_asm(Z1), Z_HH - 0.3, (R1, 0)) == 0.0 and _hole_r(gear_asm(Z2), Z_HH - 0.3, (R2, 0)) == 0.0
    pins = {"핀 기둥": (K.D.man_slice(gear_asm(Z1), 19.0).intersection(circ(CPIN_D, (R1, 0))).bounds, CPIN_D),
            "지레 핀": (K.D.man_slice(lever_asm(), 25.0).intersection(circ(LPIN_D, (HL, 0))).bounds, LPIN_D),
            "가로 막대 핀": (K.D.man_slice(bar_asm(), 20.0).bounds, MPIN_D)}
    pin_ok = all(abs((b[2] - b[0]) - d) < 0.06 for b, d in pins.values())
    ok13 = all(abs(a - b) < 0.06 for a, b in hr.values()) and blind and pin_ok
    rows.append(K.row("구멍·핀 크기(부품을 잘라 잼), 핀 기둥 꼬치 구멍 바닥 막힘, 도는 곳 틈 지름 0.4", ok13,
                      ", ".join(f"{k} {2 * a:.2f}" for k, (a, b) in hr.items()) + "; " + ", ".join(f"{k} {b[2] - b[0]:.2f}" for k, (b, d) in pins.items())
                      + f"; 꼬치 {K.SKEWER_D:g}, 구멍 바닥 {FLOOR_T:g} mm"))
    # 14 살 두께
    walls = {"받침틀 판": K.min_wall(K.D.man_slice(frame_asm(), 1.5)), "안내틀": K.min_wall(K.D.man_slice(rail_asm(), 25.0)), "받침틀 돌기": K.min_wall(K.D.man_slice(frame_asm(), 25.0)),
             "등뼈·Q11 기둥": K.min_wall(K.D.man_slice(frame_asm(), 12.5).intersection(box(RIDGE[0] - 1, 90, 80, 150))),
             "큰 기어(창·구멍)": K.min_wall(K.D.man_slice(gear_asm(Z1), 6.0).intersection(circ(RF1, n=360))),
             "작은 기어(창·구멍)": K.min_wall(K.D.man_slice(gear_asm(Z2), 6.0).intersection(circ(RF2, n=360))),
             "핀 기둥(꼬치 둘레)": K.min_wall(K.D.man_slice(gear_asm(Z1), 19.0).intersection(circ(CPIN_D, (R1, 0)))),
             "누름판": K.min_wall(K.D.man_slice(ret_asm(), 16.0)), "연결 막대 뒤쪽": K.min_wall(K.D.man_slice(rod_asm(L1), 19.0)), "연결 막대 앞쪽": K.min_wall(K.D.man_slice(rod_asm(L1), 21.0)),
             "지레": K.min_wall(K.D.man_slice(lever_asm(), 16.0)), "지레 가운데 통": K.min_wall(K.D.man_slice(lever_asm(), 20.0).intersection(circ(LEV_MR + 1))),
             "굴림통": R_ROLL - MHOLE_D / 2, "가로 막대": K.min_wall(K.D.man_slice(bar_asm(), 28.5)),
             "A11 기둥(꼬치 둘레)": COL_R - K.FIT_D / 2, "육각 열쇠 둘레 누름판": 7.0 - (HEX_A + 0.4) / math.sqrt(3)}
    rows.append(K.row("살 두께 2 mm 이상", all(v is not None and v >= K.MIN_WALL - 1e-6 for v in walls.values()), ", ".join(f"{k} {v:.1f}" for k, v in walls.items() if v is not None)))
    # 15 서포트·STL·크기
    rep, ok_ov = [], True
    for p in PARTS:
        tm = K.to_mesh(p["make"]())
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        down = (nz < -0.72) & (zc > 0.05)
        a = float(ar[down].sum())
        ok_ov &= a < 1.0
        rep.append(f"{p['file'][4:-4]} {a:.1f}")
    rows.append(K.row("서포트 없음: 모든 부품에 바닥이 아닌 곳에 45도보다 눕는 아래 면 없음(안내틀은 납작하게 뽑아 홈 벽이 층이 고른 세로 면)", ok_ov,
                      "넓이(제곱 mm): " + ", ".join(rep)))
    wt = {p["file"][4:-4]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()), ", ".join(f"{k} {'예' if v else '아니오'}" for k, v in wt.items())))
    sizes = []
    for p in PARTS:
        b = p["make"]().bounding_box()
        sizes.append((p["file"][4:-4], max(b[3] - b[0], b[4] - b[1]), b[2]))
    rows.append(K.row("부품이 256 mm 출력판 안, 바닥 z = 0", all(s_ <= K.BED - 6 and abs(z) < 1e-6 for _, s_, z in sizes), ", ".join(f"{n_} {s_:.0f}" for n_, s_, z in sizes) + " mm"))
    # 16 무대 안
    s0, s1 = slot_local()
    bar_right = hi + s1 + SLOT_W / 2 + 3.0
    top = max(float(T[:, 10].max()) + LEV_ER, O1[1] + RA1)
    bottom = min(O2[1] - RA2, frame_plan().bounds[1])
    ok16 = bar_right <= K.BOARD_X[1] and lo - BAR_ER >= K.BOARD_X[0] and top <= K.BOARD_Y[1] and bottom - K.BASE_TOP >= 5 and Z_QRING[1] < 60
    rows.append(K.row("무대 안: 가로 막대가 가장 멀리 가도 뒤판 폭(−115~115) 안, 위·아래 끝이 뒤판 안·바닥판 위, 앞으로 바닥판 안", ok16,
                      f"가로 막대 오른쪽 끝 최대 {bar_right:.1f}, 왼쪽 끝 최소 {lo - BAR_ER:.1f}, 위 끝 {top:.1f}(뒤판 {K.BOARD_Y[1]:g}), 아래 끝 바닥판 위 {bottom - K.BASE_TOP:.1f}, 앞 끝 {Z_QRING[1]:g}"))
    # 17 연결 막대 층을 지나는 가운데 통·핀
    d1 = seg_point_dist(T[:, 7], np.full(len(T), BAR_Y), T[:, 3], T[:, 4], T[:, 9], T[:, 10])
    d2 = seg_point_dist(T[:, 7], np.full(len(T), BAR_Y), T[:, 5], T[:, 6], T[:, 11], T[:, 12])
    need = LEV_MR + ROD_W / 2 + 2.0
    rows.append(K.row("지레 가운데 통·가로 막대 핀이 연결 막대 층을 지나도 두 연결 막대에서 떨어짐(한 주기 9000칸, 통 반지름 + 막대 반폭 + 2 mm 이상)",
                      min(d1.min(), d2.min()) >= need,
                      f"가운데 점과 긴 연결 막대 사이 가장 가까운 {d1.min():.1f} mm, 짧은 연결 막대 {d2.min():.1f} mm, 기준 {need:.1f}"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계 ═════════════════
def steps3d():
    g = GUIDE["steps"]
    st = state(TH0)
    p1, p2 = st["p1"], st["p2"]
    return dict(
        turn=0,
        view=dict(az=-30, el=18, zoom=1.0),
        steps=[
            dict(text=g[0], add=[dict(kind="print", file="122-frame.stl", solid=frame_asm()),
                                 dict(kind="skewer", len=SK_Q[0], at=H_Q, solid=_sk(*PQ, SK_Q[1], SK_Q[2]))]),
            dict(text=g[1], add=[dict(kind="print", file="122-gear-small.stl", solid=gear_solid(Z2, st["a2"])),
                                 dict(kind="print", file="122-gear-big.stl", solid=gear_solid(Z1, st["a1"]))]),
            dict(text=g[2], add=[dict(kind="skewer", len=SK_S[0], at=H_S, solid=_sk(*PS, SK_S[1], SK_S[2])),
                                 dict(kind="print", file="122-retainer.stl", solid=ret_asm())]),
            dict(text=g[3], add=[dict(kind="print", file="122-lever.stl", solid=lever_solid(st))]),
            dict(text=g[4], add=[dict(kind="print", file="122-rail.stl", solid=rail_asm())]),
            dict(text=g[5], add=[dict(kind="print", file="122-roller.stl", solid=roller_solid(st)),
                                 dict(kind="print", file="122-bar.stl", solid=bar_solid(st)),
                                 dict(kind="ring", t=2, solid=_ring(*PQ, Z_QRING[0]))]),
            dict(text=g[6], add=[dict(kind="print", file="122-rod-short.stl", solid=rod_solid(L2, p2, st["B"])),
                                 dict(kind="skewer", len=SK_P2[0], at="작은 기어 핀", solid=_sk(*p2, SK_P2[1], SK_P2[2])),
                                 dict(kind="ring", t=2, solid=_ring(*p2, Z_RING[0]))]),
            dict(text=g[7], add=[dict(kind="print", file="122-rod-long.stl", solid=rod_solid(L1, p1, st["A"])),
                                 dict(kind="skewer", len=SK_HAN[0], at="손잡이", solid=_sk(*p1, SK_HAN[1], SK_HAN[2])),
                                 dict(kind="ring", t=2, solid=_ring(*p1, Z_RING[0]))]),
            dict(text=g[8], add=[]),
        ])
