# 115 두 바퀴로 움직이는 이중 랙(구멍판·출력만으로) — 같은 톱니바퀴 두 개가 이중 랙 틀(안쪽 윗변·아랫변에 이가 마주 보고 난 틀)을
# 위아래에서 물고 반대로 돌아, 틀을 곧게 왼쪽 오른쪽으로 밀어요. 두 바퀴는 크기가 같아서 틀의 위·아래 랙이 같은 방향, 같은 빠르기로 가요.
# 따라 만든 3D 모델: src/mm507/models/m115.ts, 키트 src/mm507/kit/k113.ts(K115·k115State·rackFrame113), 설계표: docs/mm507-sheets/115.md.
# 좌표 mm = 모델 × 50.  x 오른쪽 +, y 위 +(책상 0), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z −6~0).
#
# 원본(모델): 위 바퀴(구동) 이 14개, 모듈 2 mm(피치 반지름 14 mm). 같은 바퀴가 아래에 하나 더. 두 축 사이 28 mm(두 피치원이 맞닿음).
#   고리 틀: 안쪽 길이 100(끝은 반지름 50 의 납작한 호), 안쪽 높이 61, 띠 두께 4.5. 안쪽 윗변에 위 랙(이 8개), 안쪽 아랫변에 아래 랙(이 9개), 피치 6.28.
#   위 바퀴는 위 랙에 아래에서, 아래 바퀴는 아래 랙에 위에서 물리고, 두 바퀴는 서로 물려 반대로 돌아요. 위 바퀴가 반시계로 돌면 위 바퀴의 꼭대기와
#   아래 바퀴(시계)의 밑바닥이 모두 왼쪽으로 가서 두 랙을 같은 방향으로 밀어요(틀 이동 = 피치 반지름 14 곱하기 위 바퀴 각, 가장 멀리 ±15 mm, ±61.4도).
#   틀은 한 방향으로 계속 가지 않고 왕복해요(랙 길이가 정해져 있어 양 끝에서 되돌림). 양 끝에는 납작한 막대가 이어져 좌우 안내에 끼여요.
#   이 자리: 위 바퀴 각 0 에서 위 바퀴는 꼭대기·밑바닥에 이(14개라 마주 봄), 위 랙은 가운데가 빈 자리(이 8개가 ±0.5·…·±3.5 피치),
#   아래 바퀴는 꼭대기·밑바닥이 빈 자리(반 피치 돌림), 아래 랙은 가운데에 이(이 9개가 0·±1·…·±4 피치) — 세 물림 모두 틈이 양쪽으로 똑같아요(검사 3·4).
# 출력으로 바꾼 곳(GUIDE simplify 에 학생 말로):
#   · 두 바퀴의 축 사이 28 mm 는 10 mm 구멍 격자에 안 맞아요 → 받침판에 굴대(지름 9) 두 개를 28 mm 간격으로 한 몸으로 세웠어요. 받침판은 두 안내 꼬치에 끼워요.
#   · 양 끝 막대의 좌우 안내는 막대의 긴 홈에 안내 꼬치를 꿰는 것으로(홈 끝이 양 끝 멈춤). 안내 꼬치가 받침판·틀·누름 막대를 모두 꿰요.
#   · 누름 막대(두 안내 꼬치에 걸친 막대)가 두 바퀴의 맞닿는 가장자리와 틀 막대 앞을 막아 바퀴·틀이 앞으로 빠지지 않아요. 고리는 안내 꼬치 끝 두 개뿐.
#   · 이 두께에서 0.3 mm 씩 깎아(이 사이 틈) 놀음에도 안 끼고, 바퀴 이끝 반지름을 16 에서 15.7 로 낮춰 이끝 두께를 1.2 mm 이상으로.
#   · 위 바퀴에 손잡이 팔 + 손잡이 기둥(지름 8)을 한 몸으로 앞에 얹었어요(책에는 없음).
#
# 앞뒤(z)(뒤판 앞면 = 0): 받침판 0~6(굴대 ~22.2·~20.6) · 바퀴·틀 6.6~14.6(같은 층에서 물려요) · 누름 막대 15.2~20.2 · 안내 고리 20.6~22.6 · 안내 꼬치 −8~27
#   위 바퀴: 허브 ~22.6, 팔(45도 비탈 아래), 손잡이 기둥 끝 44 / 아래 바퀴: 돋움 ~21
import math
import io
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 115
NAME = "두 바퀴로 움직이는 이중 랙"
MODEL = "m115"

DEG = math.pi / 180

# ═════════════════ 3D 모델 값(K115, 모델 × 50 mm) ═════════════════
M_MOD = 0.04 * K.UNIT                   # 2 모듈
M_CY = 1.75 * K.UNIT                    # 87.5 두 바퀴가 물리는 높이
M_YA, M_YB = 2.03 * K.UNIT, 1.47 * K.UNIT   # 101.5, 73.5
M_WIN_L, M_WIN_H = 1.0 * K.UNIT, 0.61 * K.UNIT   # 안쪽 반길이 50, 반높이 30.5
M_BAND = 0.09 * K.UNIT                  # 띠 두께 4.5
M_STROKE = 0.3 * K.UNIT                 # 틀 ±15
M_PHI = 1.0714                          # 위 바퀴 흔들림 ±61.4도(라디안)

# ═════════════════ 바퀴·랙 치수 ═════════════════
Z_T = 14                                # 잇수(원본과 같음, 두 바퀴 모두)
M = 2.0                                 # 모듈(원본과 같음)
RP = Z_T * M / 2                        # 14 피치 반지름
RA = 15.7                               # 이끝 반지름(원본 16 에서 0.3 낮춤: 이끝 두께 1.2 mm 이상)
RF = RP - 1.25 * M                      # 11.5 이뿌리 반지름
PC = math.pi * M                        # 6.283 이 간격
BLG = 0.3                               # 바퀴 이 두께에서 뺀 틈
BLR = 0.3                               # 랙 이 두께에서 뺀 틈(한 물림의 이 사이 틈 0.6 mm)
CD = 2 * RP                             # 28 두 축 사이
AR = 1.6                                # 랙 이끝 높이(피치선에서, 모듈의 0.8배)
DR = 2.5                                # 랙 이뿌리 깊이(피치선에서, 모듈의 1.25배)
STROKE = 15.0                           # 틀이 가장 멀리 가는 양(원본과 같음)
PHI_MAX = STROKE / RP / DEG             # 61.4도
N_UP, N_LO = 8, 9                       # 위 랙 이 8개, 아래 랙 이 9개(원본과 같음)
WIN_R, WIN_H = 50.0, 30.5               # 창: 반지름 50 인 원 ∩ 높이 ±30.5
OUT_R, OUT_H = 54.5, 35.0               # 바깥: 반지름 54.5 인 원 ∩ 높이 ±35
GT = 8.0                                # 바퀴·틀 두께

# ── 굴대(받침판과 한 몸) ──
PIN_D = 9.0                             # 굴대 지름
BORE_D = PIN_D + 0.4                    # 바퀴 구멍(틈 한쪽 0.2)
PIN_CH = 0.6                            # 굴대 끝 모따기

# ── 두께(앞뒤 z) ──
Z_PL = (0.0, 6.0)                       # 받침판
Z_G = (6.6, 14.6)                       # 바퀴·틀 층
Z_BR = (15.2, 20.2)                     # 누름 막대
Z_RG = (20.6, 22.6)                     # 안내 꼬치 고리
Z_AH = 22.6                             # 위 바퀴 허브 윗면
Z_BB = 21.0                             # 아래 바퀴 돋움 윗면(굴대에 걸친 길이를 늘려 덜 기울게)
PIN_TOP_A = Z_AH - 0.4                  # 위 굴대 끝(허브 안)
PIN_TOP_B = Z_BB - 0.4                  # 아래 굴대 끝(돋움 안)

# ── 손잡이 ──
HR = 25.0                               # 손잡이 기둥이 축에서
ARM_W = 10.0                            # 팔 폭
COL_R = 4.0                             # 손잡이 기둥 반지름(지름 8)
COL_TOP = 44.0                          # 기둥 윗면
HUB_R = 8.0                             # 위 바퀴 허브 반지름
R_SEAT = 10.5                           # 팔 아래 45도 비탈이 시작하는 반지름
T_ARM = 5.0                             # 팔 위아래 두께(비탈에 나란히)
BOSS_R = 7.5                            # 아래 바퀴 돋움 반지름

# ═════════════════ 구멍판 자리 ═════════════════
CY = 90.0                               # 틀 가운데선(원본 87.5 에서 2.5 올림)
YA, YB = CY + RP, CY - RP               # 위·아래 바퀴 축 높이 104, 76
H_GUIDE = ("D8", "R8")                  # 안내 꼬치(받침판·틀 긴 홈·누름 막대를 꿰어요)
GUIDE_P = [K.hole(h) for h in H_GUIDE]  # (-70, 90), (70, 90)
AXA, AXB = (0.0, YA), (0.0, YB)         # 바퀴 굴대
GX = GUIDE_P[1][0]                      # 70
PL_HX = GX + 6.0                        # 받침판 반폭 76
PL_HY = 38.0                            # 받침판 반높이(틀 위·아래 띠를 뒤에서 받쳐요)
PL_WIN = (14.0, CY - 28.0, GX - 7.0, CY + 28.0)   # 받침판 창(좌우 대칭) x 14~63, y 62~118
BR_HW = 5.0                             # 누름 막대 반폭(y 85~95)
BR_PAD = 6.0                            # 누름 막대 꼬치 구멍 둘레 반지름

# ── 틀 막대·홈 ──
BAR_H = 12.0                            # 막대 높이(홈 둘레 살 3.2)
LC = STROKE - (K.TURN_D - K.SKEWER_D) / 2   # 홈 양 끝 둥근 곳 가운데가 가운데에서 14.8(꼬치가 끝에 닿으면 틀이 정확히 15 mm 간 것)
SLOT_END_WALL = 2.0                     # 막대 끝 살
BAR_X0 = 53.0                           # 막대가 틀 띠에 붙는 자리
BAR_END = GX + LC + K.TURN_D / 2 + SLOT_END_WALL   # 막대 끝(틀 가운데에서)

# ── 꼬치(길이, 뒤판 앞면 기준 z) ──
SK_G = (35, -K.BOARD_T - 2.0, 35 - K.BOARD_T - 2.0)    # 안내 꼬치 −8~27
SKEWERS = [
    dict(len=35, count=2, use="안내 꼬치(뒤판 구멍에 뒤에서 꽂아 뒤로 2 mm 나오게, 앞 끝에 얇은 고리)", at=list(H_GUIDE)),
]
RINGS = {2: 2, 4: 0}                    # 안내 꼬치 앞 끝에 얇은 고리 1개씩
BUY = []

PUSH_N = 10.0                           # 손으로 미는 힘(뉴턴, 약 1 킬로그램 무게)
EPS = 1e-4                              # 평면 겹침 허용(제곱 mm)
TOL = 0.3                               # 고정된 어긋남(받침판 구멍 놀음·출력 오차)으로 어림하는 비킴(mm)


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return _cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


def _ring(x, y, z0, t=2.0):
    return _cyl(K.RING_OD / 2, z0, z0 + t, x, y, 48) - _cyl(K.RING_D / 2, z0 - 1, z0 + t + 1, x, y, 48)


def vol(m):
    return float(m.volume())


def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지(048 방식)"""
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _place(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def rbox(x0, y0, x1, y1, r):
    return box(x0, y0, x1, y1).buffer(-r, join_style=2).buffer(r, 32)


def _cone(z0, r0, h=60.0):
    """z0 에서 위로 45도로 벌어지는 원뿔 입체(비탈 위쪽 영역)"""
    return mf.Manifold.cylinder(h, r0, r0 + h, 128).translate((0.0, 0.0, z0))


def bore():
    return circ(BORE_D / 2)


# ═════════════════ 바퀴 ═════════════════
@lru_cache(None)
def gear_outline():
    """바퀴 바깥 윤곽(인벌류트 압력각 20도, 0번 이가 +x). 이 두께 = 피치원에서 πm/2 − BLG, 이끝 반지름 RA"""
    return K.CM.involute_gear(Z_T, M, s=math.pi * M / 2 - BLG, ra=RA)


@lru_cache(None)
def gear_a_plan():
    """위 바퀴(자기 좌표, 위 바퀴 각 0: 이 하나가 꼭대기(+y)를 봐요)"""
    return affinity.rotate(gear_outline(), 90.0, origin=(0, 0)).difference(bore())


@lru_cache(None)
def gear_b_plan():
    """아래 바퀴(자기 좌표, 아래 바퀴 각 0: 꼭대기에 이 사이 골이 와서 위 바퀴의 밑바닥 이를 받아요)"""
    return affinity.rotate(gear_outline(), 90.0 + 180.0 / Z_T, origin=(0, 0)).difference(bore())


@lru_cache(None)
def gear_a_asm():
    """위 바퀴 + 허브 + 손잡이 팔 + 손잡이 기둥(한 몸, 위 바퀴 각 0, 축이 원점, z 는 뒤판 앞면 기준)"""
    body = K.prism(gear_a_plan(), *Z_G)
    hub = K.prism(circ(HUB_R).difference(bore()), Z_G[1] - 0.1, Z_AH)
    arm = K.stadium((0.0, 0.0), (0.0, HR), ARM_W)
    zg = Z_G[1]
    strut = (K.prism(arm, zg - 0.05, zg + 60.0) ^ _cone(zg, R_SEAT)) - _cone(zg + T_ARM, R_SEAT)
    col = _cyl(COL_R, zg - 0.05, COL_TOP, 0.0, HR, 64) ^ _cone(zg, R_SEAT)
    m = body + hub + strut + col
    return m - K.prism(bore(), Z_G[0] - 1, Z_AH + 1)


@lru_cache(None)
def gear_b_asm():
    body = K.prism(gear_b_plan(), *Z_G)
    boss = K.prism(circ(BOSS_R).difference(bore()), Z_G[1] - 0.1, Z_BB)
    return body + boss


def a_solid(phi, dx=0.0, dy=0.0):
    """조립 자리의 위 바퀴(위 바퀴 각 phi 도, 반시계 +)"""
    return gear_a_asm().rotate((0.0, 0.0, phi)).translate((AXA[0] + dx, AXA[1] + dy, 0.0))


def b_solid(phi, dx=0.0, dy=0.0):
    """아래 바퀴(위 바퀴가 phi 도 돌 때 반대로 phi 도)"""
    return gear_b_asm().rotate((0.0, 0.0, -phi)).translate((AXB[0] + dx, AXB[1] + dy, 0.0))


def a_plan(phi, dx=0.0, dy=0.0):
    return affinity.translate(affinity.rotate(gear_a_plan(), phi, origin=(0, 0)), AXA[0] + dx, AXA[1] + dy)


def b_plan(phi, dx=0.0, dy=0.0):
    return affinity.translate(affinity.rotate(gear_b_plan(), -phi, origin=(0, 0)), AXB[0] + dx, AXB[1] + dy)


def handle_xy(phi):
    """손잡이 기둥 가운데(조립 좌표). 위 바퀴가 반시계로 phi 도 돌면 팔이 왼쪽으로"""
    a = (90.0 + phi) * DEG
    return (AXA[0] + HR * math.cos(a), AXA[1] + HR * math.sin(a))


def x_of(phi):
    """위 바퀴 각 phi(도, 반시계 +) 일 때 틀 가운데의 자리: 위 바퀴 꼭대기가 왼쪽으로 가므로 틀도 왼쪽(−)"""
    return -RP * phi * DEG


# ═════════════════ 이중 랙 틀 ═════════════════
TP = PC / 2 - BLR                       # 랙 이의 피치선 두께 2.84
TAN20 = math.tan(20 * DEG)


def _rack_tooth(xc, pitch_y, toward):
    """랙 이 하나: 피치선(pitch_y)에서 바퀴 쪽(toward=−1 이면 −y)으로 AR, 뿌리 쪽으로 DR(+0.5 는 띠 속에 묻힘)"""
    def w(s):                           # s = 바퀴 쪽으로 잰 거리
        return TP / 2 - s * TAN20
    ss = [-(DR + 0.5), -(DR + 0.5), AR, AR]
    xs = [xc - w(ss[0]), xc + w(ss[1]), xc + w(ss[2]), xc - w(ss[3])]
    return Polygon([(x, pitch_y + toward * s) for x, s in zip(xs, ss)])


@lru_cache(None)
def racks():
    """위 랙: 이 8개가 ±0.5, ±1.5, …, ±3.5 피치(가운데는 빈 자리). 아래 랙: 이 9개가 0, ±1, …, ±4 피치(가운데에 이)"""
    up = unary_union([_rack_tooth((k + 0.5) * PC, CD, -1) for k in range(-N_UP // 2, N_UP // 2)])
    lo = unary_union([_rack_tooth(k * PC, -CD, +1) for k in range(-(N_LO // 2), N_LO // 2 + 1)])
    return up, lo


def slot_plan(sx):
    """틀 가운데 기준 막대 긴 홈(sx = ±1): 안내 꼬치가 틀 가운데에서 sx·GX 에 있을 때 가운데"""
    return K.stadium((sx * (GX - LC), 0.0), (sx * (GX + LC), 0.0), K.TURN_D)


@lru_cache(None)
def frame_plan():
    """틀(가운데 = 원점, 막대 포함): 바깥 − 창 + 위·아래 랙 이 + 양 끝 막대 − 긴 홈"""
    outer = circ(OUT_R, n=256).intersection(box(-OUT_R - 1, -OUT_H, OUT_R + 1, OUT_H))
    win = circ(WIN_R, n=256).intersection(box(-WIN_R - 1, -WIN_H, WIN_R + 1, WIN_H))
    up, lo = racks()
    g = unary_union([outer.difference(win), up, lo])
    for s in (-1, 1):
        bar = rbox(min(s * BAR_X0, s * BAR_END), -BAR_H / 2, max(s * BAR_X0, s * BAR_END), BAR_H / 2, 2.0)
        g = unary_union([g, bar]).difference(slot_plan(s))
    return g.buffer(0)


@lru_cache(None)
def frame_asm():
    """틀(가운데 = 원점, z 는 뒤판 앞면 기준)"""
    return K.prism(frame_plan(), *Z_G)


def f_solid(x, dy=0.0):
    return frame_asm().translate((x, CY + dy, 0.0))


def f_plan(x, dy=0.0):
    return affinity.translate(frame_plan(), x, CY + dy)


def up_rack(x, dy=0.0):
    return affinity.translate(racks()[0], x, CY + dy)


def lo_rack(x, dy=0.0):
    return affinity.translate(racks()[1], x, CY + dy)


# ═════════════════ 받침판(굴대 둘과 한 몸)·누름 막대 ═════════════════
@lru_cache(None)
def plate_plan():
    """받침판: 바깥 네모 − 좌우 창 둘 − 안내 꼬치 구멍 둘. 위·아래 띠가 틀의 위·아래 띠를, 가운데 기둥이 굴대를, 양 끝이 꼬치 구멍을 받쳐요"""
    g = rbox(-PL_HX, CY - PL_HY, PL_HX, CY + PL_HY, 5.0)
    x0, y0, x1, y1 = PL_WIN
    for s in (-1, 1):
        g = g.difference(rbox(min(s * x0, s * x1), y0, max(s * x0, s * x1), y1, 4.0))
    for p in GUIDE_P:
        g = g.difference(K.fit_hole(*p))
    return g.buffer(0)


def _pin(c, top):
    r = PIN_D / 2
    body = _cyl(r, Z_PL[1] - 0.1, top - PIN_CH, c[0], c[1], 72)
    tip = mf.Manifold.cylinder(PIN_CH + 0.01, r, r - PIN_CH, 72).translate((c[0], c[1], top - PIN_CH - 0.01))
    return body + tip


@lru_cache(None)
def plate_slab():
    return K.prism(plate_plan(), *Z_PL)


@lru_cache(None)
def plate_asm():
    return plate_slab() + _pin(AXA, PIN_TOP_A) + _pin(AXB, PIN_TOP_B)


@lru_cache(None)
def bridge_plan():
    """누름 막대: 두 안내 꼬치에 걸친 납작한 막대(y 85~95). 두 바퀴가 맞닿는 가장자리와 틀 막대 앞을 막아요"""
    g = unary_union([rbox(-PL_HX, CY - BR_HW, PL_HX, CY + BR_HW, 3.0)] + [circ(BR_PAD, p) for p in GUIDE_P])
    for p in GUIDE_P:
        g = g.difference(K.fit_hole(*p))
    return g.buffer(0)


@lru_cache(None)
def bridge_asm():
    return K.prism(bridge_plan(), *Z_BR)


# ═════════════════ 출력 부품 ═════════════════
def gear_a_print():
    return _place(gear_a_asm())


def gear_b_print():
    return _place(gear_b_asm())


def frame_print():
    return _place(frame_asm())


def plate_print():
    return _place(plate_asm())


def bridge_print():
    return _place(bridge_asm())


PARTS = [
    dict(file="115-gearA.stl", label="위 바퀴(이 14개) + 가운데 돋움(조금 솟은 부분) + 손잡이 팔 + 손잡이 기둥(한 몸)", count=1, make=gear_a_print,
         pose="바퀴 뒷면(평평한 면)을 바닥에 놓고 손잡이 기둥이 위로 서게 뽑아요(팔 아래는 45도 비탈이라 받침(서포트, 허공을 받쳐 주는 가는 기둥)이 필요 없어요)"),
    dict(file="115-gearB.stl", label="아래 바퀴(이 14개, 앞에 작은 돋움)", count=1, make=gear_b_print,
         pose="바퀴 뒷면을 바닥에 놓고 돋움이 위로 서게 뽑아요(받침 없음)"),
    dict(file="115-frame.stl", label="이중 랙 틀(위 랙 이 8개 + 아래 랙 이 9개 + 양 끝 막대와 긴 홈)", count=1, make=frame_print,
         pose="납작하게 눕혀 뽑아요(받침 없음)"),
    dict(file="115-plate.stl", label="받침판(굴대 두 개와 한 몸 + 안내 꼬치 구멍 두 개)", count=1, make=plate_print,
         pose="뒷면을 바닥에 놓고 굴대가 위로 서게 뽑아요(받침 없음)"),
    dict(file="115-bridge.stl", label="누름 막대(두 안내 꼬치에 걸쳐요)", count=1, make=bridge_print,
         pose="납작하게 눕혀 뽑아요(받침 없음)"),
]


# ═════════════════ 움직임 흉내(바퀴 층 평면에서 실제 윤곽을 돌리고 밀어 봄) ═════════════════
@lru_cache(maxsize=4096)
def _ga(key):
    """위 바퀴 윤곽(자기 좌표를 key/20 도 돌림, 축이 위 바퀴 자리)"""
    return affinity.translate(affinity.rotate(gear_a_plan(), key / 20.0, origin=(0, 0)), *AXA)


@lru_cache(maxsize=8192)
def _gb(key):
    """아래 바퀴 윤곽(아래 바퀴가 위 바퀴 기준에서 key/20 도 돌아 있음: 반시계 +)"""
    return affinity.translate(affinity.rotate(gear_b_plan(), key / 20.0, origin=(0, 0)), *AXB)


def ga(phi, dx=0.0, dy=0.0):
    g = _ga(int(round(phi * 20)))
    return affinity.translate(g, dx, dy) if dx or dy else g


def gb(phib, dx=0.0, dy=0.0):
    """phib = 아래 바퀴가 반시계로 돈 각(도). 위 바퀴가 phi 도 돌면 이상 자세는 phib = −phi"""
    g = _gb(int(round(phib * 20)))
    return affinity.translate(g, dx, dy) if dx or dy else g


def ov(a, b):
    return a.intersection(b).area if a.intersects(b) else 0.0


def mesh_overlaps(phi, dBx=0.0, dBy=0.0, dFy=0.0, dFx=0.0, dphib=0.0):
    """세 물림의 겹침(제곱 mm): 위 바퀴·위 랙, 위·아래 바퀴, 아래 바퀴·아래 랙. 틀 = 위 바퀴 각에서 계산한 자리 + dFx, 아래 바퀴 = −phi + dphib"""
    x = x_of(phi) + dFx
    return (ov(ga(phi), up_rack(x, dFy)), ov(ga(phi), gb(-phi + dphib, dBx, dBy)), ov(gb(-phi + dphib, dBx, dBy), lo_rack(x, dFy)))


def ideal_scan(step=1.0):
    worst, n, bad = 0.0, 0, []
    for phi in np.arange(-PHI_MAX, PHI_MAX + 1e-9, step):
        for k, a in enumerate(mesh_overlaps(float(phi))):
            n += 1
            worst = max(worst, a)
            if a > EPS:
                bad.append((round(float(phi), 1), k, a))
    return worst, n, bad


def _first_touch(f, sg, lim=6.0, st=0.05):
    """f(d) = d 도 돌렸을 때 겹침. 0 도에서 안 겹쳐 있어야 해요. sg 방향으로 닿기 직전 각"""
    if f(0.0) > EPS:
        return None
    a = 0.0
    while a < lim:
        if f(sg * (a + st)) > EPS:
            lo, hi = a, a + st
            for _ in range(10):
                mid = (lo + hi) / 2
                if f(sg * mid) > EPS:
                    hi = mid
                else:
                    lo = mid
            return lo
        a += st
    return lim


def free_play(phi):
    """바퀴 하나를 잡은 채 다른 쪽이 닿지 않고 흔들릴 수 있는 각(도)을 양쪽으로 따로: (위 바퀴·위 랙, 위·아래 바퀴, 아래 바퀴·아래 랙) 각각 (+쪽, −쪽).
    위 바퀴·위 랙은 위 바퀴를 돌려 보고(랙은 그 자리), 아래 바퀴·아래 랙은 아래 바퀴를 돌려 봐요. 양쪽이 같으면 이 자리(위상)가 틈 한가운데예요"""
    x = x_of(phi)
    U, L = up_rack(x), lo_rack(x)
    B0 = gb(-phi)
    ra = tuple(_first_touch(lambda d: ov(ga(phi + d), U), sg) for sg in (1, -1))
    rb = tuple(_first_touch(lambda d: ov(ga(phi + d), B0), sg) for sg in (1, -1))
    rc = tuple(_first_touch(lambda d: ov(gb(-phi + d), L), sg) for sg in (1, -1))
    return ra, rb, rc


@lru_cache(None)
def play_table():
    """17자세: 물림마다 (틈 합의 최소, 최대, 양쪽 틈 차이의 최대), 못 잰 수"""
    rows = [free_play(float(p)) for p in np.arange(-60.0, 60.1, 7.5)]
    out, nan = [], 0
    for k in range(3):
        sums, diffs = [], []
        for r in rows:
            a, b = r[k]
            if a is None or b is None:
                nan += 1
                continue
            sums.append(a + b)
            diffs.append(abs(a - b))
        out.append((min(sums), max(sums), max(diffs)))
    return out, nan


def _settle_search(phi, dB, dFy, xr=0.6, pr=1.5):
    """위 바퀴를 phi 에 두고, 틀의 가로 자리(긴 홈이라 가로로는 이만 틀을 잡아요)와 아래 바퀴 각(굴대 위에서 자유로이 돌아요)을
    조금씩(틀 ±0.6 mm, 아래 바퀴 ±1.5도: 한 물림의 틈 0.6 mm·2.4도 보다 작게) 바꿔 세 물림이 모두 안 겹치는 자세를 찾아요.
    틀을 덜 움직이는 것부터. 돌려주는 값: (틀 비킴, 아래 바퀴 비킴) 또는 None"""
    A = ga(phi)
    x0 = x_of(phi)
    xs = sorted(np.arange(-xr, xr + 1e-9, 0.05), key=abs)
    ps = sorted(np.arange(-pr, pr + 1e-9, 0.1), key=abs)
    X_ok = [dx for dx in xs if ov(A, up_rack(x0 + dx, dFy)) <= EPS]
    P_ok = [dp for dp in ps if ov(A, gb(-phi + dp, *dB)) <= EPS]
    for dx in X_ok:
        L = lo_rack(x0 + dx, dFy)
        for dp in P_ok:
            if ov(gb(-phi + dp, *dB), L) <= EPS:
                return float(dx), float(dp)
    return None


def tol_offsets(off=TOL):
    return [((dBx, dBy), dFy) for dBy in (-off, 0.0, off) for dBx in (-off, 0.0, off) for dFy in (-off, 0.0, off)]


@lru_cache(None)
def tol_scan(off=TOL, step=4.0):
    """아래 바퀴 굴대가 옆·아래위로, 틀이 아래위로 off(mm) 어긋나 고정되어 있을 때(27가지, 굴대·긴 홈의 놀음은 쓰지 않고 그대로 둠),
    위 바퀴 각마다 틀 가로 자리·아래 바퀴 각만 바꿔 안 겹치는 자세가 있는가. 돌려주는 값: 자세 수, 이상 자세 그대로 된 수, 못 찾은 자세, 가장 큰 틀 비킴, 가장 큰 아래 바퀴 비킴"""
    n, ok0, bad, mdx, mdp = 0, 0, [], 0.0, 0.0
    for dB, dFy in tol_offsets(off):
        for phi in np.arange(-PHI_MAX, PHI_MAX + 1e-9, step):
            phi = float(phi)
            n += 1
            if max(mesh_overlaps(phi, dB[0], dB[1], dFy)) <= EPS:
                ok0 += 1
                continue
            r = _settle_search(phi, dB, dFy)
            if r is None:
                bad.append((dB, dFy, round(phi, 1)))
            else:
                mdx, mdp = max(mdx, abs(r[0])), max(mdp, abs(r[1]))
    return n, ok0, bad, mdx, mdp


def _step(phi, sgn, x, pb, dB, dFy, xlim=1.5, plim=6.0):
    """위 바퀴를 phi 로 돌렸을 때 겹침이 없어질 때까지 미는 쪽으로 밀어 줘요: 위 바퀴는 틀(위 랙)과 아래 바퀴를 밀고,
    아래 바퀴와 아래 랙은 둘 중 겹침을 줄이는 쪽이 밀려요(아래 바퀴가 틀을 밀거나 틀이 아래 바퀴를 밂). 늘 도는 쪽(sgn)으로만 밀어요.
    (x, pb, 상태) 상태: ok·멈춤(홈 끝)·끼임"""
    A = ga(phi)
    x_s, p_s = x, pb
    sx, sp = 0.1, 0.25                   # 거칠게 밀어 겹침이 없어지면 반씩 되돌려 0.003 mm·0.008도까지 좁혀요

    def push(f, v, s):
        if f(v) <= EPS:
            return v
        hi = v
        for _ in range(int(max(xlim / sx, plim / sp)) + 2):
            hi += sgn * s
            if f(hi) <= EPS:
                lo = hi - sgn * s
                for _ in range(5):
                    mid = (lo + hi) / 2
                    if f(mid) <= EPS:
                        hi = mid
                    else:
                        lo = mid
                return hi
        return None

    for _ in range(40):
        o1 = ov(A, up_rack(x, dFy))
        o2 = ov(A, gb(pb, *dB))
        o3 = ov(gb(pb, *dB), lo_rack(x, dFy))
        if max(o1, o2, o3) <= EPS:
            break
        if not sgn:
            return x, pb, ("끼임", "처음 자리")
        what = "위 바퀴·위 랙" if o1 > EPS else ("위·아래 바퀴" if o2 > EPS else "아래 바퀴·아래 랙")
        if o1 > EPS:
            nv = push(lambda v: ov(A, up_rack(v, dFy)), x, sx)
            if nv is not None:
                x = nv
        elif o2 > EPS:
            nv = push(lambda v: ov(A, gb(v, *dB)), pb, sp)
            if nv is not None:
                pb = nv
        else:
            a = ov(gb(pb, *dB), lo_rack(x + sgn * sx, dFy))
            b = ov(gb(pb + sgn * sp, *dB), lo_rack(x, dFy))
            if a <= b:
                nv = push(lambda v: ov(gb(pb, *dB), lo_rack(v, dFy)), x, sx)
                if nv is not None:
                    x = nv
            else:
                nv = push(lambda v: ov(gb(v, *dB), lo_rack(x, dFy)), pb, sp)
                if nv is not None:
                    pb = nv
        if abs(x) > STROKE + 1e-6:
            return x, pb, ("멈춤", "")
        if nv is None or abs(x - x_s) > xlim or abs(pb - p_s) > plim:
            return x, pb, ("끼임", what)
    else:
        return x, pb, ("끼임", "되풀이")
    if abs(x) > STROKE + 1e-6:
        return x, pb, ("멈춤", "")
    return x, pb, ("ok", "")


def contact_run(path, dB=(0.0, 0.0), dFy=0.0, x0=None, pb0=None):
    """손잡이(위 바퀴)를 path(도 목록) 순서로 돌릴 때 틀 자리 x 와 아래 바퀴 각을, 겹치면 밀리는 쪽으로 밀어 따라가 봐요.
    처음 자리는 어긋남이 있으면 겹치지 않는 가장 가까운 자세로 놓아요. 틀이 양 끝 멈춤(홈 끝, ±15 mm)을 넘게 밀리면 손잡이가 막히는 가장 먼 각까지만 가요.
    돌려주는 값: [(위 바퀴 각, 틀 자리, 아래 바퀴 각, 막힘 여부)], 끼임 설명"""
    if x0 is None:
        r = _settle_search(path[0], dB, dFy) if max(mesh_overlaps(path[0], dB[0], dB[1], dFy)) > EPS else (0.0, 0.0)
        if r is None:
            return [], ("처음 자리", path[0])
        x0, pb0 = x_of(path[0]) + r[0], -path[0] + r[1]
    x, pb = x0, pb0
    out, jam = [], None
    phi_now = path[0]
    for phi in path:
        dphi = phi - phi_now
        sgn = -1 if dphi > 0 else (1 if dphi < 0 else 0)   # 위 바퀴가 반시계(+)로 돌면 틀은 왼쪽(−), 아래 바퀴는 시계(−)
        nx, npb, st = _step(phi, sgn, x, pb, dB, dFy)
        if st[0] == "끼임":
            jam = (st[1], phi)
            break
        if st[0] == "멈춤":
            lo, hi = phi_now, phi          # 멈춤에 닿는 가장 먼 각을 찾아요
            bx, bpb = x, pb
            for _ in range(9):
                mid = (lo + hi) / 2
                tx, tpb, tst = _step(mid, sgn, x, pb, dB, dFy)
                if tst[0] == "ok":
                    lo, bx, bpb = mid, tx, tpb
                elif tst[0] == "끼임":
                    jam = (tst[1], mid)
                    break
                else:
                    hi = mid
            if jam:
                break
            phi_now, x, pb = lo, bx, bpb
            out.append((phi_now, x, pb, True))
            continue
        phi_now, x, pb = phi, nx, npb
        out.append((phi_now, x, pb, False))
    return out, jam


def _seg(a, b, dth):
    n = max(1, int(math.ceil(abs(b - a) / dth)))
    return [a + (b - a) * i / n for i in range(1, n + 1)]


@lru_cache(None)
def stop_angle():
    """손잡이를 반시계로 계속 돌릴 때 틀이 왼쪽 끝 멈춤에 닿아 막히는 위 바퀴 각(도)"""
    path = [0.0] + _seg(0.0, 75.0, 1.0)
    rec, jam = contact_run(path)
    return rec[-1][0], rec[-1][1], jam


@lru_cache(None)
def multi_cycle():
    """세 번 왕복(0 에서 +끝 멈춤, −끝 멈춤, 0)을 이어 돌려요(2도 걸음). 끝은 손잡이가 막히는 자리까지"""
    ps = stop_angle()[0]
    path, cur = [0.0], 0.0
    for _ in range(3):
        for tgt in (ps + 3.0, -ps - 3.0, 0.0):
            path += _seg(cur, tgt, 2.0)
            cur = tgt
    return contact_run(path)


@lru_cache(None)
def tol_runs(off=TOL):
    """어긋남 8가지(아래 바퀴 굴대 옆·아래위, 틀 아래위를 ±off 로 고정한 모서리)에서 한 번 왕복(3도 걸음)해 끼지 않는지"""
    ps = stop_angle()[0]
    path = [0.0] + _seg(0.0, ps + 3, 3.0) + _seg(ps + 3, -ps - 3, 3.0) + _seg(-ps - 3, 0.0, 3.0)
    res = []
    for dBx in (-off, off):
        for dBy in (-off, off):
            for dFy in (-off, off):
                rec, jam = contact_run(path, (dBx, dBy), dFy)
                ends = (min(r[1] for r in rec), max(r[1] for r in rec)) if rec else (0.0, 0.0)
                res.append(((dBx, dBy, dFy), jam, ends))
    return res


@lru_cache(None)
def reversal_run():
    """+끝 멈춤에 막힌 채 방향을 바꿔 돌릴 때(0.25도 걸음) 틀이 움직이기 시작할 때까지 손잡이가 헛도는 각"""
    ps = stop_angle()[0]
    path = [0.0] + _seg(0.0, ps + 3.0, 1.0)
    rec, jam = contact_run(path)
    st = rec[-1]
    path2 = [st[0]] + _seg(st[0], st[0] - 12.0, 0.25)
    rec2, jam2 = contact_run(path2, x0=st[1], pb0=st[2])
    start = st[0]
    free = None
    for p, x, b, bl in rec2:
        if abs(x - st[1]) > 0.02:
            free = start - p
            break
    return start, free


# ═════════════════ 자리(입체) ═════════════════
def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for p in GUIDE_P:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *p, 32)
    return b


def base_solid():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 60.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))


def statics(with_stage=True):
    s = [("받침판(굴대 포함)", plate_asm()), ("누름 막대", bridge_asm())]
    for h, p in zip(H_GUIDE, GUIDE_P):
        s += [(f"{h} 안내 꼬치", _sk(*p, SK_G[1], SK_G[2])), (f"{h} 고리", _ring(*p, Z_RG[0]))]
    if with_stage:
        s += [("뒤판", board_solid()), ("바닥판", base_solid())]
    return s


def movers(phi):
    return [("위 바퀴", a_solid(phi)), ("아래 바퀴", b_solid(phi)), ("틀", f_solid(x_of(phi)))]


def sample_phis():
    return [-PHI_MAX, -50.0, -30.0, -10.0, 0.0, 10.0, 30.0, 50.0, PHI_MAX]


@lru_cache(None)
def overlaps():
    st = statics()
    worst, bad, n = 0.0, [], 0
    for phi in sample_phis():
        mv = movers(phi)
        for i in range(len(mv)):
            for j in range(i + 1, len(mv)):
                v = vol(mv[i][1] ^ mv[j][1])
                n += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{mv[i][0]} · {mv[j][0]}(위 바퀴 {phi:.0f}도) {v:.3f}")
            for sn, sm in st:
                v = vol(mv[i][1] ^ sm)
                n += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{mv[i][0]} · {sn}(위 바퀴 {phi:.0f}도) {v:.3f}")
    return bad, worst, n


# ═════════════════ 힘·응력 ═════════════════
def _modulus(g):
    """단면(shapely)의 굽힘 단면 계수 Z = I / c 의 최솟값(15도씩 돌려 가며). 세제곱 mm"""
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


def handle_layer_stress():
    """세워 뽑은 위 바퀴의 바퀴 앞쪽(허브·팔·기둥): 손잡이 기둥 끝을 옆으로 PUSH_N 밀 때, 실제 입체를 바퀴 앞면부터 기둥 끝까지 0.5 mm 마다
    가로로 잘라(층과 나란한 자름면) 그 단면 계수로 굽힘 응력(층 사이 응력)을 재요. 힘은 기둥 끝에 걸린다고 봐요(가장 나쁨)"""
    A = gear_a_asm()
    best = dict(sigma=0.0, z=0.0)
    z = Z_G[1] + 0.25
    while z < COL_TOP - 0.3:
        s = K.D.man_slice(A, z)
        if s.area > 1.0:
            sg = PUSH_N * (COL_TOP - z) / _modulus(s)
            if sg > best["sigma"]:
                best = dict(sigma=sg, z=z)
        z += 0.5
    return best


def arm_stress():
    """손잡이 팔(층 방향): 기둥에서 옆으로 PUSH_N 이 팔 가운데 선에 수직으로 걸릴 때 팔의 단면(반지름 방향으로 0.5 mm 마다)에서 굽힘 응력"""
    A = gear_a_asm().rotate((90.0, 0.0, 0.0))           # y → z, 팔 방향을 높이로
    best = dict(sigma=0.0, r=0.0)
    r = HUB_R + 0.5
    while r < HR - COL_R - 0.5:
        s = K.D.man_slice(A, r)
        s = s.intersection(box(-ARM_W / 2 - 0.1, -80, ARM_W / 2 + 0.1, 80))
        if s.area > 1.0:
            sg = PUSH_N * (HR - r) / _modulus(s)
            if sg > best["sigma"]:
                best = dict(sigma=sg, r=r)
        r += 0.5
    return best


def tooth_root_t():
    ring = Point(0, 0).buffer(RF + 0.3, 256).exterior
    g_in = gear_outline().intersection(ring.buffer(0.01))
    return max(p.length for p in getattr(g_in, "geoms", [g_in])) / 2


def pin_section(c, z):
    """받침판을 z 에서 잘라 굴대 c 의 단면(실제 입체)"""
    return K.D.man_slice(plate_asm(), z).intersection(circ(PIN_D / 2 + 0.3, c))


def loads():
    """손잡이를 옆으로 PUSH_N 밀어 틀이 멈춤에 닿아 더 안 갈 때 힘이 가는 길: 손잡이 → 위 바퀴 → (위 랙 또는 아래 바퀴 → 아래 랙) → 틀 → 안내 꼬치 → 뒤판.
    위 바퀴 굴대는 손 힘과 이 힘을 함께 받아요(둘이 같은 쪽을 향하는 가장 나쁜 경우: 이 힘을 아래 바퀴가 받을 때)"""
    T = PUSH_N * HR
    Ft = T / RP                                  # 이가 미는 접선 힘(뉴턴)
    Fn = Ft / math.cos(20 * DEG)
    out = dict(T=T, Ft=Ft, Fn=Fn)
    t = tooth_root_t()
    h = RA - RF
    out["tooth_g"] = 6 * Fn * h / (GT * t * t)
    tb = TP + 2 * DR * TAN20                     # 랙 이뿌리 두께
    out["tooth_r"] = 6 * Fn * (AR + DR) / (GT * tb * tb)
    sk_z = math.pi * K.SKEWER_D ** 3 / 32
    zc = Z_G[0] + GT / 2                          # 바퀴·틀 가운데 높이
    out["guide_sk"] = Ft * (zc - 0.0) / sk_z      # 안내 꼬치 하나가 멈춤 힘 전부를, 뒤판 앞면에서 받는다고 봄(받침판이 0.6 mm 떠 있어도)
    zr = Z_PL[1] + 0.3                            # 굴대 뿌리(받침판 앞면 바로 위)
    Ma = PUSH_N * (COL_TOP - zr) + Ft * (zc - zr)  # 손 힘(기둥 끝)과 이 힘이 같은 쪽: 가장 나쁨
    Ma = math.hypot(Ma, Ft * TAN20 * (zc - zr))
    out["Ma"] = Ma
    out["pin_a"] = Ma / _modulus(pin_section(AXA, zr))
    Mb = 2 * Fn * (zc - zr)                       # 아래 바퀴: 위 바퀴와 아래 랙이 양쪽에서 같은 쪽으로 미는 가장 나쁜 경우
    out["pin_b"] = Mb / _modulus(pin_section(AXB, zr))
    # 받침판이 굴대 굽힘으로 들리려는 힘: 아래 끝을 받침으로 위 굴대 모멘트를 받침판 높이로 나눔 → 틀을 지나 누름 막대 가운데에 걸린다고 봄
    F_lift = Ma / (YA - (CY - PL_HY))
    span = 2 * GX
    out["F_lift"] = F_lift
    out["bridge"] = F_lift * span / 4 / (2 * BR_HW * (Z_BR[1] - Z_BR[0]) ** 2 / 6)
    return out


# ═════════════════ 틀이 두 안내 꼬치 위에서 끼는지(잠기기 시작하는 마찰 계수) ═════════════════
def _lock_margin(mu, xf, push_y):
    """틀 가운데가 xf 일 때 위(push_y=+28) 또는 아래(−28) 랙에 이가 접선 힘 1 을 틀 가는 방향(−x)으로 걸고(반지름 쪽 힘 tan20 은 랙에서 바퀴 반대쪽),
    두 안내 꼬치가 홈 벽에서 받는 옆 힘 Nl·Nr 과 그 마찰(움직임 반대)을 풀어 1 − 마찰 합 을 돌려줘요. 0 이하면 아무리 밀어도 안 가는 끼임"""
    xl, xr = -GX - xf, GX - xf
    xc = -xf
    rad = math.tan(20 * DEG) * (1.0 if push_y > 0 else -1.0)      # 윗랙은 위로, 아랫랙은 아래로 밀림
    h = K.TURN_D / 2
    best = None
    for sl in (1, -1):
        for sr in (1, -1):
            A = np.array([[sl, sr], [xl * sl - h * sl * mu, xr * sr - h * sr * mu]])
            b = np.array([-rad, -(xc * rad + push_y)])
            try:
                a, bb = np.linalg.solve(A, b)
            except np.linalg.LinAlgError:
                continue
            if a >= -1e-9 and bb >= -1e-9:
                m = 1.0 - mu * (a + bb)
                best = m if best is None else min(best, m)
    return best


def lock_mu():
    """모든 자세(틀 자리 −15·−7.5·0·7.5·15, 위 랙만·아래 랙만 미는 경우)에서 틀이 끼기 시작하는 마찰 계수(가장 작은 값)"""
    worst = (9.0, None)
    for xf in (-STROKE, -7.5, 0.0, 7.5, STROKE):
        for py in (CD, -CD):
            lo, hi = 0.0, 8.0
            m = _lock_margin(hi, xf, py)
            if m is None or m > 0:
                continue
            for _ in range(40):
                mid = (lo + hi) / 2
                m = _lock_margin(mid, xf, py)
                if m is None or m <= 0:
                    hi = mid
                else:
                    lo = mid
            if hi < worst[0]:
                worst = (hi, (xf, py))
    return worst


def lock_demand(mu):
    """마찰 mu 에서 틀을 미는 데 드는 접선 힘이 이상(마찰 없음)의 몇 배인지 중 가장 나쁜 값 = 1 / (1 − 마찰 합)"""
    w = 0.0
    for xf in (-STROKE, 0.0, STROKE):
        for py in (CD, -CD):
            m = _lock_margin(mu, xf, py)
            if m is None or m <= 0:
                return math.inf
            w = max(w, 1.0 / m)
    return w


# ═════════════════ 손가락·기울기·걸림 ═════════════════
def finger_solid(phi):
    c = handle_xy(phi)
    return _cyl(8.0, COL_TOP - 15.0, COL_TOP + 3.0, c[0], c[1], 48)


@lru_cache(None)
def finger_gap():
    """지름 16 mm 원기둥이 손잡이 기둥 끝 15 mm 를 감싼 입체와 다른 모든 부품(틀·아래 바퀴·받침판과 굴대·누름 막대·꼬치·고리·뒤판·바닥판) 사이 가장 짧은 거리"""
    best = (9e9, "")
    for phi in (-PHI_MAX - 1.2, -PHI_MAX, -45.0, -30.0, -15.0, 0.0, 15.0, 30.0, 45.0, PHI_MAX, PHI_MAX + 1.2):
        fs = finger_solid(phi)
        for nm, m in [("틀", f_solid(x_of(phi))), ("아래 바퀴", b_solid(phi))] + statics():
            d = fs.min_gap(m, 20.0)
            if d < best[0]:
                best = (d, f"{nm}(위 바퀴 {phi:.0f}도)")
    return best


@lru_cache(None)
def arm_gap():
    """손잡이 팔·기둥(허브 바깥)과 다른 부품 사이 가장 짧은 거리(굴대와 허브 구멍의 틈은 빼고 잼)"""
    part = gear_a_asm() ^ (mf.Manifold.cube((120.0, 120.0, 60.0), True).translate((0, 0, Z_G[1] + 30.0 + 0.05))
                           - _cyl(HUB_R + 0.3, Z_G[1] - 1, COL_TOP + 1, 0.0, 0.0, 96))
    best = (9e9, "")
    for phi in (-PHI_MAX - 1.2, -45.0, 0.0, 45.0, PHI_MAX + 1.2):
        p = part.rotate((0.0, 0.0, phi)).translate((AXA[0], AXA[1], 0.0))
        for nm, m in [("틀", f_solid(x_of(phi))), ("아래 바퀴", b_solid(phi))] + statics():
            d = p.min_gap(m, 12.0)
            if d < best[0]:
                best = (d, f"{nm}(위 바퀴 {phi:.0f}도)")
    return best


GAP_G = Z_G[0] - Z_PL[1]                       # 바퀴·틀 뒤와 받침판 사이 0.6


def _tilt(m, c, zc, th, ang):
    return m.translate((-c[0], -c[1], -zc)).rotate((0.0, 0.0, -ang)).rotate((th, 0.0, 0.0)).rotate((0.0, 0.0, ang)).translate((c[0], c[1], zc))


@lru_cache(None)
def tilt_checks():
    """바퀴가 굴대 위에서 기울 때(구멍 틈 0.4 ÷ 굴대에 걸친 길이)와 틀이 앞뒤로 기울 때: 겹침 부피와 기울기 각"""
    out = {}
    lenA = PIN_TOP_A - Z_G[0]
    lenB = PIN_TOP_B - Z_G[0]
    st = [(n, m) for n, m in statics(False) if "받침판" not in n] + [("받침판 판", plate_slab())]
    worst = 0.0
    for nm, ln, solid_fn, axis_p in (("위 바퀴", lenA, a_solid, AXA), ("아래 바퀴", lenB, b_solid, AXB)):
        th = math.degrees(math.atan((BORE_D - PIN_D) / ln))
        zc = Z_G[0] + ln / 2
        for phi in (0.0, 30.0, -30.0):
            for ang in range(0, 360, 45):
                g = _tilt(solid_fn(phi), axis_p, zc, th, ang)
                for sn, sm in st:
                    worst = max(worst, vol(g ^ sm))
                other = b_solid(phi) if nm == "위 바퀴" else a_solid(phi)
                for om in (f_solid(x_of(phi)), other):
                    worst = max(worst, vol(g ^ om))
        out[nm] = (th, ln, RA * math.sin(th * DEG))
    out["겹침"] = worst

    # 틀이 앞뒤로 기욺(가운데 선 둘레): 처음 닿는 고정 부품(안내 꼬치·받침판·누름 막대)까지가 한계. 그때 바퀴와 안 겹치고 이가 얼마나 남는지
    zc = (Z_G[0] + Z_G[1]) / 2

    def fl(th, phi, sg):
        return f_solid(x_of(phi)).translate((0, -CY, -zc)).rotate((sg * th, 0.0, 0.0)).translate((0, CY, zc))

    stall = [m for _, m in statics(False)]
    lo, hi = 0.0, 4.0
    for _ in range(14):
        mid = (lo + hi) / 2
        if max(vol(fl(mid, phi, sg) ^ g) for phi in (-PHI_MAX, 0.0, PHI_MAX) for sg in (1, -1) for g in stall) <= 0.01:
            lo = mid
        else:
            hi = mid
    thF = hi
    wf = 0.0
    for phi in (-PHI_MAX, -30.0, 0.0, 30.0, PHI_MAX):
        for sg in (1, -1):
            fs = fl(thF, phi, sg)
            wf = max(wf, vol(fs ^ a_solid(phi)), vol(fs ^ b_solid(phi)))
    out["틀"] = (thF, wf, CD * math.sin(thF * DEG))
    return out


@lru_cache(None)
def hold_checks():
    """앞으로 당겨도 빠지지 않나: 각 부품을 앞 틈 + 0.3 mm 앞으로 옮겼을 때 앞을 막는 부품과의 겹침(걸림 부피, 가장 작은 자세)"""
    out = {}
    br = bridge_asm()
    d = Z_BR[0] - Z_G[1] + 0.3
    play = (BORE_D - PIN_D) / 2
    out["위 바퀴"] = (d - 0.3, min(vol(a_solid(a).translate((play * math.cos(a * DEG), play * math.sin(a * DEG), d)) ^ br) for a in range(0, 360, 60)))
    out["아래 바퀴"] = (d - 0.3, min(vol(b_solid(a).translate((play * math.cos(a * DEG), play * math.sin(a * DEG), d)) ^ br) for a in range(0, 360, 60)))
    out["틀"] = (d - 0.3, min(vol(f_solid(x).translate((0.0, 0.0, d)) ^ br) for x in (-STROKE, 0.0, STROKE)))
    dB = Z_RG[0] - Z_BR[1] + 0.3
    rg = [_ring(*p, Z_RG[0]) for p in GUIDE_P]
    out["누름 막대"] = (dB - 0.3, sum(vol(br.translate((0.0, 0.0, dB)) ^ r) for r in rg))
    dP = Z_G[0] - Z_PL[1] + 0.3
    out["받침판"] = (dP - 0.3, min(vol(plate_slab().translate((0.0, 0.0, dP)) ^ f_solid(x)) for x in (-STROKE, 0.0, STROKE)))
    return out


# ═════════════════ 안내 글 ═════════════════
GUIDE = dict(
    principle="랙은 곧은 막대에 톱니(이)를 낸 것이고, 이중 랙은 네모 고리 모양 틀의 안쪽 윗변과 아랫변 양쪽에 이를 낸 것이에요. 톱니바퀴(둘레에 이가 난 바퀴) 두 개가 틀 안에 들어가 있어요. "
              "위 바퀴는 윗변 이에, 아래 바퀴는 아랫변 이에 물려 있고, 두 바퀴끼리도 서로 물려 있어요(이가 맞물린다고 해요). "
              "그래서 위 바퀴를 왼쪽으로(시계 반대 방향) 돌리면 아래 바퀴는 반대로 오른쪽(시계 방향)으로 돌아요. 위 바퀴의 꼭대기 쪽 이는 왼쪽으로 가고, 아래 바퀴의 바닥 쪽 이도 왼쪽으로 가요. "
              "그러면 틀의 윗변과 아랫변이 같은 쪽으로 밀려서 틀이 비틀리지 않고 곧게 왼쪽으로 가요. 위 바퀴를 오른쪽으로 돌리면 틀은 오른쪽으로 가요. "
              "두 바퀴 크기가 같아서 틀의 위쪽과 아래쪽이 같은 빠르기로, 같은 힘으로 밀려요. 바퀴를 한 바퀴 돌리면 틀은 바퀴 이 14개만큼(약 88 mm) 가겠지만, 랙의 길이가 정해져 있어서 "
              "틀은 가운데에서 양쪽으로 15 mm 씩만 오가요(바퀴는 양쪽으로 약 61도씩). 손잡이를 이쪽저쪽으로 번갈아 돌리면 틀이 왔다 갔다 해요.",
    steps=[
        "무대를 똑바로 세워요. 꼬치를 표대로 잘라요. 35 mm 2개예요. 자른 끝은 사포로 매끈하게 다듬어요.",
        f"뒤판 뒤에서 {H_GUIDE[0]}·{H_GUIDE[1]} 구멍에 35 mm 꼬치를 꼭 끼워요. 꼬치 뒤끝이 뒤판 뒷면에서 2 mm 나오게 해요. 이 두 꼬치가 안내 꼬치예요.",
        "받침판의 양 끝 구멍을 두 안내 꼬치에 끼워 뒤판에 닿게 밀어요. 굴대(바퀴가 끼워져 도는 짧은 기둥) 두 개가 앞을 보고, 위아래로 줄지어 서요.",
        "이중 랙 틀 양 끝 막대의 긴 홈을 두 안내 꼬치에 끼워 받침판 쪽으로 밀어요. 두 꼬치가 두 홈의 한가운데에 오게 놓아요. 틀이 좌우로 가볍게 미끄러지는지 봐요.",
        "아래 바퀴를 아래쪽 굴대에 끼워 뒤쪽으로 밀어요. 바퀴 이 사이(골)가 맨 아래 가운데를 보게 하면 아래 랙의 가운데 이가 그 골에 들어가 물려요.",
        "위 바퀴를 위쪽 굴대에 끼워 뒤쪽으로 밀어요. 손잡이 팔이 똑바로 위를 보게 하면 맨 위의 이는 윗변 랙의 가운데 빈 자리로, 맨 아래의 이는 아래 바퀴의 골로 들어가요.",
        "누름 막대의 양 끝 구멍을 두 안내 꼬치에 끼워 바퀴 쪽으로 밀어요. 누름 막대가 두 바퀴가 맞닿는 곳과 틀 양 끝 막대의 앞을 가로질러 바퀴와 틀이 앞으로 빠지지 않게 해요.",
        "두 안내 꼬치 끝에 얇은 고리(2 mm)를 1개씩 끼워요. 누름 막대가 앞으로 빠지지 않아요. 꼬치 끝은 고리 앞으로 조금 나와요.",
        "손잡이 기둥을 엄지와 검지로 쥐고 천천히 왼쪽(시계 반대 방향)으로 돌려요. 틀이 왼쪽으로 가고 아래 바퀴가 반대로 돌아요. 오른쪽으로도 돌려 봐요. "
        "방향을 바꿀 때 처음 조금 헛도는 건 이 사이 틈 때문이에요. 양쪽 끝에서 틀이 멈추면 더 돌리지 말아요.",
    ],
    ask=["위 바퀴를 왼쪽으로 돌리면 아래 바퀴는 어느 쪽으로 돌까요? 틀은 어느 쪽으로 갈까요? 위 바퀴만 틀을 밀고 아래 바퀴가 없다면 어떻게 달라질까요?",
         "틀이 왼쪽 끝에 닿은 뒤 방향을 바꿔 돌리면 손잡이가 틀을 움직이기 전에 조금 헛돌아요. 왜 그럴까요? 이 사이가 아주 꽉 맞으면 헛도는 각이 어떻게 될까요?"],
    simplify=[],
    note="바퀴·틀·누름 막대는 납작하게, 위 바퀴는 손잡이 기둥이, 받침판은 굴대가 위로 서게 뽑아요(모두 받침 없음). 이가 가늘어서 채움 20퍼센트 이상, 벽 3겹 이상을 권해요. "
         "틀의 긴 홈과 바퀴 구멍은 안쪽을 사포로 살짝 다듬어 가볍게 움직이게 해요. 틀의 긴 홈 옆면이 빡빡하면 사포로 살짝 문질러요. "
         "손잡이 기둥은 한 손가락이 아니라 엄지와 검지로 가볍게 쥐고 돌려요. 틀이 양쪽 끝에 닿으면 더 돌리지 말아요(억지로 돌리면 굴대가 휘어요).",
)


def _fill_guide():
    GUIDE["simplify"] = [
        f"책의 장치는 네모 고리 모양 틀(이중 랙)이 양 끝 막대로 좌우 안내에 끼여 움직여요. 여기서는 틀의 양 끝 막대에 긴 홈을 뚫어 뒤판 {H_GUIDE[0]}·{H_GUIDE[1]} 꼬치로 안내하고, 홈 끝이 양 끝 멈춤이에요.",
        f"두 바퀴 축 사이 거리는 28 mm 라 뒤판 구멍 간격(10 mm)에 맞지 않아요. 그래서 받침판에 굴대 두 개를 28 mm 간격으로 한 몸으로 세웠어요. "
        f"받침판도 틀과 같은 두 안내 꼬치에 끼워서 바퀴와 틀의 높이가 잘 맞아요. 책보다 축 높이를 2.5 mm 올려 구멍 줄({H_GUIDE[0][1]}번째 줄)에 맞췄어요.",
        "책에는 없는 누름 막대를 두 안내 꼬치에 걸쳐 바퀴와 틀이 앞으로 빠지지 않게 했어요. 그래서 고리는 안내 꼬치 끝의 두 개만 써요. 두 바퀴가 맞닿는 곳은 누름 막대에 조금 가려져요.",
        f"잇수(이의 개수)는 14, 모듈(이의 크기)은 {M:g} mm 예요. 위 랙은 이가 {N_UP}개, 아래 랙은 이가 {N_LO}개예요. 틀은 양쪽으로 {STROKE:g} mm 씩 움직여요. "
        "위 바퀴가 손잡이로 돌리는 바퀴이고 두 바퀴가 반대로 도는 것도 책과 같아요.",
        f"이를 {BLG:g} mm 씩 얇게 깎아 이 사이에 틈을 만들었어요(바퀴 이와 랙 이 모두). 이끝(이의 맨 끝)이 닿는 바퀴 반지름은 책의 16 mm 에서 {RA:g} mm 로 조금 낮췄어요. 이의 끝을 살짝 잘라 이끝이 두꺼워져요. "
        "굴대 구멍의 헐거움과 출력 오차 때문에 축 사이가 조금 어긋나도 이가 끼지 않도록 하려는 거예요.",
        f"바퀴와 틀 두께를 책의 5 mm 에서 {GT:g} mm 로 늘려 이가 쉽게 안 부러지게 했어요. 틀 모양은 책과 같은 안쪽 길이 100 mm, 높이 61 mm 로 하되, 끝만 단순한 호로 했어요.",
        f"책에 없던 손잡이를 위 바퀴에 한 몸으로 붙였어요: 팔과 지름 {2 * COL_R:g} mm 기둥으로 되어 있어요. 팔 아래는 45도 비탈이라 받침 없이 뽑혀요. 손잡이는 축에서 {HR:g} mm 에 있고 팔이 틀 위를 지나가도 닿지 않아요.",
    ]


_fill_guide()


# ═════════════════ 그림 ═════════════════
def arm_part():
    return gear_a_asm() ^ mf.Manifold.cube((80.0, 80.0, 60.0), True).translate((0, 0, Z_G[1] + 30.0 + 0.05))


def _arm_plan():
    return K.D.man_plan(arm_part())


def _a_draw(phi):
    return affinity.translate(affinity.rotate(gear_a_plan(), phi, origin=(0, 0)), *AXA)


def _arm_draw(phi):
    return affinity.translate(affinity.rotate(_arm_plan(), phi, origin=(0, 0)), *AXA)


def _circ(c, r, n=48):
    return Point(*c).buffer(r, n)


def _pins_draw():
    return [_circ(AXA, PIN_D / 2), _circ(AXB, PIN_D / 2)]


PHI_SHOW = 25.0


def draw_assembly():
    C_ = K.D.C
    phi = PHI_SHOW
    x = x_of(phi)
    f = K.Fig(1240, 790)
    f.at(620, 880, 5.0)
    f.text(20, 28, f"{NO:03d} {NAME} 조립 — 뒤판 정면도(구멍 이름 = 꽂는 자리)", "h", "start", px=True)
    f.board(cols=("A", "U"), rows=(4, 14))
    f.path(f_plan(0.0), "none", C_["part_s"], 1.0, 1.0, "5 3")                          # 가운데 자리 틀(점선)
    f.path(plate_plan(), "#cbd5e1", "#475569", 1.0, 0.95)                              # 받침판(회청색: 틀과 겹쳐 보여 색을 달리)
    for c in _pins_draw():
        f.path(c, "#94a3b8", "#475569", 1.0, 1.0)
    f.printed(f_plan(x), 0.9)
    f.printed(b_plan(phi), 0.9)
    f.printed(a_plan(phi), 0.9)
    f.printed(_arm_draw(phi), 0.95, "hp2")
    f.printed(bridge_plan(), 0.45, "hp2", 1.2, "4 2")
    for p in GUIDE_P:
        f.path(_circ(p, K.RING_OD / 2 - 0.3), "#dbe3ec", "#64748b", 0.9, 0.9)
    f.skewer_end(*GUIDE_P[0], name=H_GUIDE[0], dy=-12)
    f.skewer_end(*GUIDE_P[1], name=H_GUIDE[1], dy=-12)
    hx = handle_xy(phi)
    f.skewer_end(*hx, name="")
    f.arc_arrow(AXA[0], AXA[1], RA + 6, 118, 160)                                       # 위 바퀴 반시계
    f.arc_arrow(AXB[0], AXB[1], RA + 6, -20, -62)                                        # 아래 바퀴 시계
    f.line(-68, CY + 44, -82, CY + 44, "arr", False, True)
    f.text(-65, CY + 47, "틀이 왼쪽으로 가요", "s", "start")
    f.label(hx[0] - 1.0, hx[1] + 2.0, -24, 147, "손잡이 기둥(지름 8)", "end")
    f.label(AXA[0] + 12.0, AXA[1] + 8.0, 40, 136, "위 바퀴(손잡이가 있는 쪽)", "start")
    f.label(AXB[0] + 12.0, AXB[1] - 8.0, 40, 40, "아래 바퀴(반대로 돌아요)", "start")
    f.label(x + 52.0, CY + 33.0, 62, 152, "이중 랙 틀(위 랙 이 8개, 아래 랙 이 9개)", "start")
    f.label(-PL_HX + 4.0, CY - PL_HY + 3.0, -80, 46, "받침판(굴대 두 개, 사이 28 mm)", "end")
    f.label(30.0, CY + BR_HW - 1.0, 86, 128, "누름 막대(점선, 맨 앞)", "start")
    f.label(GUIDE_P[0][0] + 1.0, GUIDE_P[0][1] + 2.0, -88, 132, "안내 꼬치(홈 끝 = 양 끝 멈춤)", "end")
    K.notes(f, 710, [
        "주황 빗금 = 출력 부품(위 바퀴 앞의 팔과 기둥은 진한 빗금), 회청색 = 맨 뒤의 받침판과 굴대, 점선 틀 = 가운데 자리의 틀, 점선 빗금 = 맨 앞의 누름 막대, 갈색 원 = 꼬치 끝, 연한 원 = 얇은 고리, 파란 글자 = 꽂는 구멍 이름.",
        f"그림은 위 바퀴를 왼쪽으로 {phi:.0f}도 돌린 모습(틀이 왼쪽으로 {abs(x):.1f} mm). 양쪽으로 {PHI_MAX:.0f}도(틀 {STROKE:g} mm)까지 가면 안내 꼬치가 홈 끝에 닿아 멈춰요.",
    ])
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1100, 1060)
    g.text(20, 28, f"{NO:03d} 부품 — 출력 5가지 + 꼬치 자르기 표", "h", "start", px=True)
    # 위 바퀴
    g.at(200, 215, 4.6)
    g.text(200, 52, "① 위 바퀴 + 손잡이(한 몸) 1개", "t", px=True)
    g.printed(gear_a_plan(), 0.95)
    g.printed(_arm_plan(), 1.0, "hp2")
    g.path(_circ((0, 0), RP, 128), "none", "#c2410c", 0.7, 1.0, "2 2")
    g.dimension(-RA, -RA - 3, RA, -RA - 3, f"이끝 지름 {2 * RA:.1f}", (0, 14))
    g.label(0, 0, -10, 24, f"구멍 지름 {BORE_D:g}", "end")
    g.label(0, HR, 8, 22, f"손잡이 기둥 지름 {2 * COL_R:g}(축에서 {HR:g})", "start")
    g.text(200, 215 + 4.6 * (RA + 3) + 40, f"바퀴 두께 {GT:g}, 이 14개, 모듈 {M:g}. 팔·기둥은 바퀴 앞 {COL_TOP - Z_G[1]:.0f} mm 까지", "s", px=True)
    # 아래 바퀴
    g.at(560, 215, 4.6)
    g.text(560, 52, "② 아래 바퀴 1개", "t", px=True)
    g.printed(gear_b_plan(), 0.95)
    g.path(_circ((0, 0), RP, 128), "none", "#c2410c", 0.7, 1.0, "2 2")
    g.dimension(-RA, -RA - 3, RA, -RA - 3, f"이끝 지름 {2 * RA:.1f}", (0, 14))
    g.label(0, 0, 8, 22, f"구멍 지름 {BORE_D:g}", "start")
    g.text(560, 215 + 4.6 * (RA + 3) + 40, f"바퀴 두께 {GT:g}, 앞 돋움 {Z_BB - Z_G[1]:.1f}", "s", px=True)
    # 누름 막대
    g.at(900, 450, 1.8)
    g.text(900, 410, "⑤ 누름 막대 1개", "t", px=True)
    g.printed(affinity.translate(bridge_plan(), 0, -CY), 0.95)
    g.dimension(-PL_HX, -BR_PAD - 3, PL_HX, -BR_PAD - 3, f"길이 {2 * PL_HX:g}", (0, 14))
    g.text(900, 450 + 1.8 * (BR_PAD + 3) + 40, f"두께 {Z_BR[1] - Z_BR[0]:g}, 폭 {2 * BR_HW:g}, 구멍 사이 {2 * GX:g}", "s", px=True)
    # 받침판
    g.at(900, 190, 1.8)
    g.text(900, 52, "④ 받침판(굴대 두 개와 한 몸) 1개", "t", px=True)
    g.printed(affinity.translate(plate_plan(), 0, -CY), 0.95)
    for c in _pins_draw():
        g.printed(affinity.translate(c, 0, -CY), 1.0, "hp2")
    g.dimension(-PL_HX, -PL_HY - 3, PL_HX, -PL_HY - 3, f"{2 * PL_HX:g}", (0, 14))
    g.text(900, 190 + 1.8 * (PL_HY + 3) + 36, f"두께 {Z_PL[1]:g}. 굴대 지름 {PIN_D:g}, 사이 {CD:g}", "s", px=True)
    g.text(900, 190 + 1.8 * (PL_HY + 3) + 52, "양 끝 구멍은 안내 꼬치용(꼭 맞는 구멍)", "s", px=True)
    # 틀
    g.at(470, 660, 4.4)
    g.text(470, 470, "③ 이중 랙 틀 1개(이 8개 + 이 9개 + 양 끝 막대와 긴 홈)", "t", px=True)
    g.printed(frame_plan(), 0.95)
    g.dimension(-OUT_R - 4, -OUT_H, -OUT_R - 4, OUT_H, f"높이 {2 * OUT_H:g}", (-30, -90))
    g.dimension(-BAR_END, -OUT_H - 4, BAR_END, -OUT_H - 4, f"길이 {2 * BAR_END:.1f}", (0, 14))
    g.dimension(GX - LC - K.TURN_D / 2, BAR_H / 2 + 3, GX + LC + K.TURN_D / 2, BAR_H / 2 + 3, f"긴 홈 {2 * LC + K.TURN_D:.1f}", (0, -12))
    g.text(470, 660 + 4.4 * (OUT_H + 4) + 44, f"두께 {GT:g}. 이 간격 {PC:.2f}, 홈 폭 {K.TURN_D:g}, 창 안쪽 높이 {2 * WIN_H:g}", "s", px=True)
    y0 = 940
    g.text(20, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 길이 mm)", "t", "start", px=True)
    rows = [f"{s['len']} mm {s['count']}개 — {s['use']}" + (f"  ({', '.join(s['at'])})" if s["at"] else "") for s in SKEWERS]
    K.notes(g, y0 + 22, rows)
    K.notes(g, y0 + 22 + 18 * len(rows) + 6, [f"멈춤 고리: 얇은 것(2 mm) {RINGS[2]}개(안내 꼬치 앞 끝에 1개씩). 더 살 것은 없어요."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    base = [("뒤판", K.BOARD_T, "board")]
    plate0 = plate_plan()
    pins0 = _pins_draw()
    frame0 = f_plan(0.0)
    gb0 = b_plan(0.0)
    ga0, arm0 = _a_draw(0.0), _arm_draw(0.0)
    br0 = bridge_plan()
    rg = [_circ(p, K.RING_OD / 2 - 0.3) for p in GUIDE_P]
    sk_a = list(H_GUIDE)
    S = GUIDE["steps"]
    cap = [
        "무대를 세우고 꼬치를 잘라요: 35 mm 2개.",
        f"{H_GUIDE[0]}·{H_GUIDE[1]} 에 35 mm 꼬치를 뒤에서 꼭 끼워요. 뒤끝은 뒤판 뒷면에서 2 mm 나와요.",
        "받침판을 두 꼬치에 끼워 뒤판에 닿게 밀어요. 굴대 두 개가 앞을 봐요.",
        "틀의 긴 홈을 두 꼬치에 끼워 받침판 쪽으로 밀어요. 꼬치가 홈 가운데에 와요.",
        "아래 바퀴를 아래 굴대에 끼워 아래 랙과 물려요.",
        "위 바퀴를 위 굴대에 끼워요. 팔은 똑바로 위로, 이가 위 랙과 아래 바퀴에 물려요.",
        "누름 막대를 두 꼬치에 끼워 바퀴 쪽으로 밀어요.",
        "두 꼬치 끝에 얇은 고리를 1개씩 끼워요.",
        "손잡이를 쥐고 천천히 왼쪽으로 돌려요. 틀이 왼쪽으로 가요. 양쪽 끝에서 멈추면 더 돌리지 말아요.",
    ]
    assert len(cap) == len(S)
    old_all = [plate0, frame0, gb0, ga0, arm0, br0] + pins0 + rg
    steps = [
        dict(cap=cap[0]),
        dict(cap=cap[1], sk=sk_a, stack=base + [("앞으로 27", 15, "gap")], stack_title="꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap=cap[2], new=[plate0] + pins0, sk_old=sk_a,
             stack=base + [("받침판", Z_PL[1], "new")], stack_title=f"{H_GUIDE[0]} 꼬치 옆모습"),
        dict(cap=cap[3], new=[frame0], old=[plate0] + pins0, sk_old=sk_a,
             stack=base + [("받침판", Z_PL[1], "old"), ("", GAP_G, "gap"), ("틀", GT, "new")], stack_title=f"{H_GUIDE[0]} 꼬치 옆모습"),
        dict(cap=cap[4], new=[gb0], old=[plate0, frame0] + pins0, sk_old=sk_a,
             stack=base + [("받침판", Z_PL[1], "old"), ("", GAP_G, "gap"), ("바퀴", GT, "new"), ("돋움", Z_BB - Z_G[1], "new")], rod=False,
             stack_title="아래 굴대 옆모습"),
        dict(cap=cap[5], new=[ga0, arm0], old=[plate0, frame0, gb0] + pins0, sk_old=sk_a,
             stack=base + [("받침판", Z_PL[1], "old"), ("", GAP_G, "gap"), ("바퀴", GT, "new"), ("돋움", Z_AH - Z_G[1], "new")], rod=False,
             stack_title="위 굴대 옆모습"),
        dict(cap=cap[6], new=[br0], old=[plate0, frame0, gb0, ga0, arm0] + pins0, sk_old=sk_a,
             stack=base + [("받침판", Z_PL[1], "old"), ("", GAP_G, "gap"), ("틀", GT, "old"), ("", Z_BR[0] - Z_G[1], "gap"), ("누름 막대", Z_BR[1] - Z_BR[0], "new")],
             stack_title=f"{H_GUIDE[0]} 꼬치 옆모습"),
        dict(cap=cap[7], new=rg, old=[plate0, frame0, gb0, ga0, arm0, br0] + pins0, sk_old=sk_a,
             stack=base + [("받침판", Z_PL[1], "old"), ("", GAP_G, "gap"), ("틀", GT, "old"), ("", Z_BR[0] - Z_G[1], "gap"), ("누름 막대", Z_BR[1] - Z_BR[0], "old"),
                           ("", Z_RG[0] - Z_BR[1], "gap"), ("고리 2", 2.0, "new")],
             stack_title=f"{H_GUIDE[0]} 꼬치 옆모습"),
        dict(cap=cap[8], old=old_all, sk_old=sk_a,
             spin=[(AXA[0], AXA[1], RA + 7, 118, 160)], arrows=[(-8, CY + 44, -24, CY + 44)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("A", "U"), rows=(3, 14), per_row=3, pw=380,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def _hole_r(m, z, xy):
    sec = K.D.man_slice(m, z)
    return Point(*xy).distance(sec.boundary) if sec.contains(Point(*xy)) is False else 0.0


def assembly_path():
    """조립 순서대로 앞에서 −z 쪽으로 차례로 넣어 보며 겹침을 잼"""
    pw, where = 0.0, ""
    bd = board_solid()
    guide = [_sk(*p, SK_G[1], SK_G[2]) for p in GUIDE_P]
    placed = [bd] + guide

    def drop(name, m, others, dzs):
        nonlocal pw, where
        for dz in dzs:
            mt = m.translate((0.0, 0.0, dz))
            for o in others:
                v = vol(mt ^ o)
                if v > pw:
                    pw, where = v, f"{name}가 {dz:g} mm 앞에서"

    drop("받침판", plate_asm(), placed, (30.0, 18.0, 8.0, 3.0, 1.0, 0.0))
    placed += [plate_asm()]
    drop("틀", f_solid(0.0), placed, (30.0, 20.0, 12.0, 6.0, 2.0, 0.0))
    placed += [f_solid(0.0)]
    drop("아래 바퀴", b_solid(0.0), placed, (30.0, 18.0, 10.0, 6.0, 3.0, 1.0, 0.0))
    placed += [b_solid(0.0)]
    drop("위 바퀴", a_solid(0.0), placed, (35.0, 25.0, 14.0, 8.0, 4.0, 1.0, 0.0))
    placed += [a_solid(0.0)]
    drop("누름 막대", bridge_asm(), placed, (25.0, 15.0, 8.0, 3.0, 1.0, 0.0))
    placed += [bridge_asm()]
    for p in GUIDE_P:
        drop("고리", _ring(*p, Z_RG[0]), placed, (6.0, 3.0, 1.0, 0.0))
    return pw, where


def check():
    rows = []
    # 1 자리
    names = [K.name_of(*p) for p in GUIDE_P]
    ok1 = names == list(H_GUIDE) and abs(AXA[1] - AXB[1] - CD) < 1e-9 and abs(GUIDE_P[0][1] - CY) < 1e-9
    rows.append(K.row("꼬치 자리: 안내 꼬치가 뒤판 구멍 위(틀 가운데 높이), 두 바퀴 굴대는 받침판과 한 몸(28 mm 간격)", ok1,
                      f"안내 꼬치 {H_GUIDE[0]}·{H_GUIDE[1]}(틀 가운데 높이 {CY:g}). 받침판·틀·누름 막대를 모두 이 두 꼬치가 꿰어요. 두 굴대는 높이 {YB:g}·{YA:g}(책은 {M_YB:g}·{M_YA:g}, 2.5 mm 올림)"))
    # 2 원본 구성
    ok2 = Z_T == 14 and abs(M - M_MOD) < 1e-9 and N_UP == 8 and N_LO == 9 and abs(CD - (M_YA - M_YB)) < 1e-9 and abs(STROKE - M_STROKE) < 1e-9 \
        and abs(PHI_MAX - math.degrees(M_PHI)) < 0.2 and abs(WIN_R - M_WIN_L) < 1e-9 and abs(WIN_H - M_WIN_H) < 1e-9 and abs(OUT_H - (M_WIN_H + M_BAND)) < 0.6
    rows.append(K.row("원본과 같은 구성: 잇수 14 둘, 모듈 2, 랙 이 8·9개, 두 축 사이 28, 위 바퀴 구동·반대로 돎, 틀이 양쪽으로 15 mm 씩 왕복(바퀴 양쪽으로 61.4도)", ok2,
                      f"잇수 {Z_T}, 모듈 {M:g}, 위 랙 {N_UP}개·아래 랙 {N_LO}개, 축 사이 {CD:g}(책 {M_YA - M_YB:g}), 움직임 양쪽 {STROKE:g} mm = 바퀴 양쪽 {PHI_MAX:.1f}도(책 {math.degrees(M_PHI):.1f}도), "
                      f"틀 안쪽 반길이 {WIN_R:g}·반높이 {WIN_H:g}(책 {M_WIN_L:g}·{M_WIN_H:g}), 바깥 반높이 {OUT_H:g}(책 {M_WIN_H + M_BAND:g}). 도는 방향과 틀이 가는 쪽은 다음 검사에서 윤곽으로 확인"))
    # 3 이상 움직임
    worst, n3, bad3 = ideal_scan(1.0)
    # 방향 확인: 위 바퀴가 반시계로 10·30도 돌 때 틀을 반대쪽(오른쪽)으로 옮겨 놓으면 이가 겹쳐야 해요(왼쪽이 맞는 쪽)
    wrong = min(ov(ga(p_), up_rack(-x_of(p_))) + ov(gb(-p_), lo_rack(-x_of(p_))) for p_ in (10.0, 30.0))
    rows.append(K.row("실제 윤곽으로 한 번 돌려 봄(1도씩 양쪽 61.4도까지): 위 바퀴·위 랙, 위·아래 바퀴, 아래 바퀴·아래 랙 겹침 0, 위 바퀴 반시계면 틀은 왼쪽", not bad3 and wrong > 1.0,
                      (f"{n3}자세에서 겹침이 가장 클 때 {worst:.5f} 제곱 mm. 틀을 반대쪽(오른쪽)으로 옮긴 자세는 이가 {wrong:.1f} 제곱 mm 이상 겹쳐 안 돼요 — 위 바퀴를 반시계로 돌리면 틀은 왼쪽, 아래 바퀴는 시계"
                       if not bad3 else f"겹침 {bad3[:3]}")))
    # 4 이 자리(위상)와 헛도는 각
    pt, pnan = play_table()
    rv = reversal_run()
    ok4 = pnan == 0 and all(lo >= 1.0 and hi <= 5.0 and d <= 0.2 for lo, hi, d in pt)
    nm4 = ("위 바퀴·위 랙", "위·아래 바퀴", "아래 바퀴·아래 랙")
    rows.append(K.row("이 자리가 맞음: 세 물림 모두 틈이 양쪽으로 같고(위 랙 8개·아래 랙 9개의 이 자리가 두 바퀴와 맞음) 끼는 자세가 없음", ok4,
                      ", ".join(f"{nm4[k]} 틈 {pt[k][0]:.2f}~{pt[k][1]:.2f}도(양쪽 차이 {pt[k][2]:.2f}도 이하)" for k in range(3)) +
                      f"(17자세, 한쪽씩 닿을 때까지 돌려 잼). 끝에서 방향을 바꿔 돌릴 때 손잡이가 틀을 움직이기 전까지 헛도는 각은 약 {rv[1]:.1f}도(손잡이에서 약 {HR * rv[1] * DEG:.1f} mm)"))
    # 5 어긋남(고정)에서 자세가 있는가 + 그 어긋남으로 왕복
    n5, ok5, bad5, mdx, mdp = tol_scan()
    tr = tol_runs()
    jams = [r for r in tr if r[1] is not None]
    ends_ok = all(e[0] <= -STROKE + 0.05 and e[1] >= STROKE - 0.05 for _, j, e in tr if j is None)
    rows.append(K.row(f"굴대·틀 높이가 {TOL:g} mm 어긋나 고정돼도 이가 끼지 않음(받침판 구멍 놀음 0.08 과 출력 오차의 어림보다 큼)", not bad5 and not jams and ends_ok,
                      f"아래 바퀴 굴대 옆·아래위, 틀 아래위를 한쪽·그대로·다른 쪽으로 비켜 27가지, 위 바퀴 4도마다 모두 {n5}자세. 굴대 구멍(한쪽 0.2)·긴 홈(한쪽 0.2)의 놀음은 쓰지 않고, "
                      f"긴 홈이라 가로로는 이만이 잡는 틀 자리와 굴대 위에서 자유로 도는 아래 바퀴 각만 바꿔 봄: 이상 자세 그대로 {ok5}, 나머지는 틀이 {mdx:.2f} mm, 아래 바퀴가 {mdp:.1f}도 안에서 "
                      f"비키면 안 겹쳐요(한 물림의 틈 0.6 mm·2.4도 안). 못 찾은 자세 {len(bad5)}. 모서리 어긋남 8가지로 한 번씩 왕복해 밀어 봐도 끼임 {len(jams)}" +
                      (f" {jams[0][0]} {jams[0][1]}" if jams else ", 모두 양 끝 멈춤까지 가요")))
    # 6 여러 번 왕복
    rec, jam = multi_cycle()
    nbl = sum(1 for r in rec if r[3])
    dev = max(abs(x - x_of(p)) for p, x, b, bl in rec if not bl)
    sa, sx, sj = stop_angle()
    ok6 = jam is None and dev < 0.45 and nbl > 0 and abs(sx) >= STROKE - 0.05
    rows.append(K.row("세 번 왕복(2도 걸음, 양 끝 멈춤까지)해도 끼지 않고 어긋남이 쌓이지 않으며 끝에서 막힘", ok6,
                      f"{len(rec)}걸음, 끼임 없음. 틀 자리가 굴림식(피치 반지름 {RP:g} 곱하기 돈 각)과 가장 크게 다른 곳 {dev:.2f} mm(이 사이 틈 안). "
                      f"왼쪽 끝 멈춤에서 위 바퀴 {sa:.1f}도, 틀 {abs(sx):.2f} mm 에서 막혀요(막힌 걸음 {nbl}번)" if ok6 else f"끼임 {jam}, 어긋남 {dev:.2f}"))
    # 7 끼임 마찰 계수
    mu_l, at = lock_mu()
    dem = lock_demand(0.5)
    rows.append(K.row("틀이 두 안내 꼬치 위에서 끼지 않음: 끼기 시작하는 마찰 계수가 마찰 0.5 의 1.4배(0.7) 이상", mu_l >= 0.7 and math.isfinite(dem),
                      f"틀 자리 {-STROKE:g}·{-7.5:g}·0·7.5·{STROKE:g} mm, 위 랙·아래 랙 어느 쪽 이가 미는 경우를 모두 풀어(홈 벽의 옆 힘과 마찰, 힘의 반지름 방향 성분 포함) 끼기 시작하는 마찰 계수가 가장 나쁜 자세에서 {mu_l:.2f}. "
                      f"마찰 0.5 일 때 틀을 미는 힘은 마찰 없을 때의 {dem:.2f}배"))
    # 8 겹침
    bad8, w8, n8 = overlaps()
    rows.append(K.row(f"입체로 움직여 겹침 0.01 세제곱 mm 이하(위 바퀴 {len(sample_phis())}가지 각도, 부품 쌍마다 따로)", not bad8,
                      "; ".join(bad8[:4]) if bad8 else f"{n8}쌍을 재어 겹친 부피가 가장 클 때 {w8:.4f} 세제곱 mm(위·아래 바퀴·틀 하나하나를 서로, 그리고 받침판과 굴대·누름 막대·두 꼬치·두 고리·뒤판·바닥판과)"))
    # 9 기울기
    tc = tilt_checks()
    ok9 = tc["겹침"] < 0.01 and tc["틀"][1] < 0.01 and tc["틀"][2] < 2.0 and tc["위 바퀴"][2] < GAP_G and tc["아래 바퀴"][2] < GAP_G
    rows.append(K.row("틀과 바퀴가 앞뒤로 기울어도 걸리거나 이가 빠지지 않음", ok9,
                      f"위 바퀴가 굴대 위에서 기울 수 있는 각 {tc['위 바퀴'][0]:.1f}도(굴대에 걸친 길이 {tc['위 바퀴'][1]:.1f} mm), 가장자리가 {tc['위 바퀴'][2]:.2f} mm 흔들려도 받침판과 {GAP_G:.1f} mm 띄움 안. "
                      f"아래 바퀴 {tc['아래 바퀴'][0]:.1f}도({tc['아래 바퀴'][1]:.1f} mm) 가장자리 {tc['아래 바퀴'][2]:.2f} mm. 두 바퀴를 8방향으로 가장 나쁘게 기울여도 다른 부품과 겹침 {tc['겹침']:.5f} 세제곱 mm. "
                      f"틀은 받침판·안내 꼬치·누름 막대에 처음 닿는 {tc['틀'][0]:.2f}도까지 기울 수 있고, 그때 바퀴와 겹침 {tc['틀'][1]:.5f} 세제곱 mm, 랙이 앞뒤로 {tc['틀'][2]:.2f} mm 비켜도 이 두께 {GT:g} mm 가 거의 다 물려요"))
    hc = hold_checks()
    ok9b = all(v[0] >= 0.3 and v[1] > 1.0 for v in hc.values())
    rows.append(K.row("앞으로 당겨도 빠지지 않음: 두 바퀴·틀은 누름 막대에, 누름 막대는 고리에, 받침판은 틀에 막힘(틈 0.3 mm 이상)", ok9b,
                      "앞 틈과 막히는 겹침(세제곱 mm): " + ", ".join(f"{k_} {v[0]:.1f} mm·{v[1]:.0f}" for k_, v in hc.items())))
    # 10 멈춤과 응력
    L = loads()
    hs = handle_layer_stress()
    as_ = arm_stress()
    sk_lim, layer_lim, flat_lim = 35.0, 10.0, 20.0
    wall_sh = L["Ft"] / (2 * SLOT_END_WALL * GT)
    vals = dict(손잡이층=hs["sigma"] / layer_lim, 팔=as_["sigma"] / flat_lim, 바퀴이=L["tooth_g"] / flat_lim, 랙이=L["tooth_r"] / flat_lim, 홈끝=wall_sh / flat_lim,
                안내꼬치=L["guide_sk"] / sk_lim, 위굴대=L["pin_a"] / layer_lim, 아래굴대=L["pin_b"] / layer_lim, 누름막대=L["bridge"] / flat_lim)
    ok10 = all(v < 1 / 1.1 for v in vals.values())
    rows.append(K.row(f"끝 멈춤에서 억지로 돌려도(손으로 약 {PUSH_N / 9.81:.0f} 킬로그램 무게로 손잡이를 밂) 힘이 지나가는 길 전체가 한도의 91퍼센트 아래", ok10,
                      f"이가 미는 힘 약 {L['Ft'] / 9.81:.1f} 킬로그램 무게(손잡이 {HR:g} mm 지렛대, 피치 반지름 {RP:g} mm). 한도 대비: "
                      f"손잡이 쪽을 층과 나란히 자른 단면(가운데 돋움·팔·기둥, 바퀴 앞면부터 기둥 끝까지 0.5 mm 마다, 층 사이 한도 10) {100 * vals['손잡이층']:.0f}퍼센트(높이 {hs['z']:.1f}), "
                      f"팔(층 방향, 한도 20) {100 * vals['팔']:.0f}퍼센트, 바퀴 이뿌리 {100 * vals['바퀴이']:.0f}퍼센트, 랙 이뿌리 {100 * vals['랙이']:.0f}퍼센트, 홈 끝 살 {100 * vals['홈끝']:.0f}퍼센트, "
                      f"안내 꼬치(대나무 한도 35) {100 * vals['안내꼬치']:.0f}퍼센트, 위 굴대(지름 {PIN_D:g}, 세워 뽑아 층 사이 한도 10, 손 힘과 이 힘이 같은 쪽인 가장 나쁜 경우) {100 * vals['위굴대']:.0f}퍼센트, "
                      f"아래 굴대 {100 * vals['아래굴대']:.0f}퍼센트, 누름 막대(받침판이 들리려는 힘 약 {L['F_lift'] / 9.81 * 1000:.0f} 그램 무게를 가운데에 받는다고 봄) {100 * vals['누름막대']:.0f}퍼센트"))
    # 11 손잡이·손가락
    fg = finger_gap()
    ag = arm_gap()
    ok11 = HR >= 18 and COL_R * 2 == 8 and COL_TOP <= 60 and fg[0] >= 12.0 * 1.1 and ag[0] >= 0.5 * 1.1
    rows.append(K.row("손잡이: 기둥 지름 8, 축에서 18 mm 이상, 끝이 뒤판 앞 60 mm 이내, 기둥 끝 15 mm 를 감싼 손가락(지름 16)과 다른 부품·뒤판 사이 12 mm 의 1.1배 이상, 팔·기둥과 다른 부품 0.55 mm 이상", ok11,
                      f"기둥 지름 {2 * COL_R:g}, 축에서 {HR:g} mm, 끝 높이 {COL_TOP:g}(뒤판 앞), 손가락 자리가 가장 가까운 곳은 {fg[1]}에서 {fg[0]:.1f} mm(양 끝 멈춤 너머 1.2도까지 11자세). "
                      f"팔·기둥(가운데 돋움 바깥)과 다른 부품이 가장 가까울 때 {ag[1]}에서 {ag[0]:.1f} mm"))
    # 12 꼬치 길이
    ok12 = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and abs((SK_G[2] - SK_G[1]) - SK_G[0]) < 1e-9 \
        and sum(s_["count"] for s_ in SKEWERS) == 2 and SKEWERS[0]["len"] == SK_G[0] and SK_G[2] <= 40 and "35 mm 2개" in GUIDE["steps"][0]
    rows.append(K.row("꼬치 길이 5 mm 단위, 뒤판 앞으로 40 mm 이내, 자르기 표·단계 글과 맞음(35 mm 2개)", ok12,
                      f"안내 꼬치 {SK_G[0]} mm 둘(뒤 {SK_G[1]:g}~앞 {SK_G[2]:g}). 바퀴 굴대는 받침판과 한 몸이라 꼬치가 아니에요"))
    # 13 앞뒤 쌓기
    ok13 = (Z_G[0] - Z_PL[1] >= 0.5 and Z_BR[0] - Z_G[1] >= 0.3 and Z_RG[0] - Z_BR[1] >= 0.3 and SK_G[2] - Z_RG[1] >= 4.0
            and PIN_TOP_A <= Z_AH - 0.3 and PIN_TOP_B <= Z_BB - 0.3 and PIN_TOP_B - Z_G[0] >= 10.0)
    rows.append(K.row("앞뒤(z) 쌓기: 바퀴와 틀은 같은 층에서 물리고, 앞을 막는 부품은 0.3 mm 이상 띄우고, 꼬치는 고리 앞으로 4 mm 이상 나옴, 굴대 끝은 바퀴 구멍 안", ok13,
                      f"받침판 {Z_PL[0]:g}~{Z_PL[1]:g}, 바퀴·틀 {Z_G[0]:g}~{Z_G[1]:g}(받침판과 {GAP_G:.1f} 띄움), 누름 막대 {Z_BR[0]:g}~{Z_BR[1]:g}, 안내 고리 {Z_RG[0]:g}~{Z_RG[1]:g}·꼬치 끝 {SK_G[2]:g}. "
                      f"위 굴대 끝 {PIN_TOP_A:g}(가운데 돋움 윗면 {Z_AH:g}), 아래 굴대 끝 {PIN_TOP_B:g}(돋움 윗면 {Z_BB:g})"))
    # 14 구멍 크기
    ga_, gb_, fr_, pl_, br_ = gear_a_asm(), gear_b_asm(), frame_asm(), plate_slab(), bridge_asm()
    pin_d = 2 * math.sqrt(pin_section(AXA, 10.0).area / math.pi)
    hr = {"위 바퀴 구멍": (_hole_r(ga_, 10.0, (0.0, 0.0)), BORE_D / 2),
          "아래 바퀴 구멍": (_hole_r(gb_, 10.0, (0.0, 0.0)), BORE_D / 2),
          "틀 긴 홈(미끄럼)": (_hole_r(fr_, 10.0, (GX, 0.0)), K.TURN_D / 2),
          "받침판 꼬치 구멍(꼭 낌)": (_hole_r(pl_, 3.0, GUIDE_P[0]), K.FIT_D / 2),
          "누름 막대 꼬치 구멍(꼭 낌)": (_hole_r(br_, 17.0, GUIDE_P[1]), K.FIT_D / 2)}
    ok14 = all(abs(a - b) < 0.06 for a, b in hr.values()) and hr["틀 긴 홈(미끄럼)"][0] > K.SKEWER_D / 2 and abs(pin_d - PIN_D) < 0.1 \
        and BORE_D - pin_d >= 0.3
    rows.append(K.row("꼬치·굴대가 구멍에 들어감(부품을 잘라 구멍 크기를 잼)", ok14,
                      ", ".join(f"{k_} 지름 {2 * a:.2f}" for k_, (a, b) in hr.items()) + f" — 꼬치 지름 {K.SKEWER_D:g}, 굴대 지름(잘라 잰 넓이로) {pin_d:.2f}"))
    # 15 이 모양
    tip_g = K.CM.tip_thickness(Z_T, M, s=math.pi * M / 2 - BLG, ra=RA)
    tip_r = TP - 2 * AR * TAN20
    root_t = tooth_root_t()
    rows.append(K.row("이 모양: 이끝 두께 1.2 mm 이상(바퀴·랙 모두), 이뿌리 두께, 이 사이 틈", min(tip_g, tip_r) >= 1.2 and root_t >= 2.5,
                      f"바퀴 이끝 두께(이끝 반지름 {RA:g}) {tip_g:.2f}, 랙 이끝 {tip_r:.2f} mm, 바퀴 이 한 개의 이뿌리 쪽 두께 약 {root_t:.1f} mm. "
                      f"바퀴 이·랙 이를 피치 둘레에서 {BLG:g} mm 씩 깎아 이 사이 틈이 한 물림에 약 {BLG + BLR:g} mm"))
    # 16 살 두께
    walls = {"바퀴 구멍 둘레": min(K.min_wall(K.D.man_slice(ga_, 10.0)), K.min_wall(K.D.man_slice(gb_, 10.0)), K.min_wall(K.D.man_slice(gb_, 16.0)), K.min_wall(K.D.man_slice(ga_, 20.0))),
             "틀(홈 둘레·띠)": K.min_wall(K.D.man_slice(fr_, 10.0)),
             "받침판": K.min_wall(K.D.man_slice(pl_, 3.0)), "누름 막대": K.min_wall(K.D.man_slice(br_, 17.0)),
             "손잡이 팔 폭": ARM_W, "손잡이 기둥 지름": 2 * COL_R, "굴대 지름": PIN_D}
    ok16 = all(v >= K.MIN_WALL - 1e-6 for v in walls.values())
    rows.append(K.row("살 두께 2 mm 이상(실제 입체를 잘라 잼, 이끝 1.2 mm 이상은 위 이 모양 검사에서)", ok16, ", ".join(f"{k_} {v:.1f}" for k_, v in walls.items())))
    # 17 서포트
    rep, ok_ov = [], True
    for p in PARTS:
        tm = K.to_mesh(p["make"]())
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        a = float(ar[(nz < -0.72) & (zc > 0.05)].sum())
        ok_ov &= a < 1.0
        rep.append(f"{p['file'][4:-4]} {a:.1f}")
    rows.append(K.row("서포트 없이 뽑힘(뽑는 자세에서 바닥이 아닌 곳에 45도보다 눕는 아래 면이 없음)", ok_ov, "넓이(제곱 mm): " + ", ".join(rep)))
    wt = {p["file"][4:-4]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()), ", ".join(f"{k_} {'예' if v else '아니오'}" for k_, v in wt.items())))
    sizes = []
    for p in PARTS:
        b = p["make"]().bounding_box()
        sizes.append((p["file"][4:-4], max(b[3] - b[0], b[4] - b[1]), b[2]))
    rows.append(K.row("부품이 256 mm 출력판 안, 바닥 z = 0", all(s_ <= K.BED - 6 and abs(z) < 1e-6 for _, s_, z in sizes), ", ".join(f"{n_} {s_:.0f}" for n_, s_, _ in sizes) + " mm"))
    # 18 무대 안
    xmax = BAR_END + STROKE
    ymax = CY + OUT_H
    ok18 = K.BOARD_X[1] - xmax >= 5.0 and ymax <= K.BOARD_Y[1] - 3 and CY - PL_HY - K.BASE_TOP >= 5
    rows.append(K.row("무대 안(뒤판 안, 바닥판 위): 틀이 끝까지 가도 뒤판 가장자리에서 5 mm 이상 안쪽", ok18,
                      f"틀 막대 끝이 가장 멀 때 {xmax:.1f}(뒤판 {K.BOARD_X[1]:g}, 여유 {K.BOARD_X[1] - xmax:.1f}), 틀 위 끝 {ymax:g}, 받침판 아래 끝이 바닥판 위 {CY - PL_HY - K.BASE_TOP:.0f} mm"))
    # 19 조립 순서
    pw, pwhere = assembly_path()
    rows.append(K.row("조립 순서: 안내 꼬치, 받침판, 틀, 아래 바퀴, 위 바퀴, 누름 막대, 고리가 차례로 앞에서 막힘 없이 들어감", pw < 1e-3,
                      f"여러 자리로 나눠 넣어 볼 때 가장 큰 겹침 {pw:.4f} 세제곱 mm {pwhere if pw >= 1e-4 else ''}. 바퀴를 끼운 자리의 이는 랙·다른 바퀴와 맞닿지 않고 맞물려요".replace("  ", " ")))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    sg = [dict(kind="skewer", len=SK_G[0], at=h, solid=_sk(*p, SK_G[1], SK_G[2])) for h, p in zip(H_GUIDE, GUIDE_P)]
    S = GUIDE["steps"]
    return dict(
        turn=0,
        view=dict(az=-24, el=14, zoom=1.0),
        steps=[
            dict(text=S[0], add=[]),
            dict(text=S[1], add=sg),
            dict(text=S[2], add=[dict(kind="print", file="115-plate.stl", solid=plate_asm())]),
            dict(text=S[3], add=[dict(kind="print", file="115-frame.stl", solid=f_solid(0.0))]),
            dict(text=S[4], add=[dict(kind="print", file="115-gearB.stl", solid=b_solid(0.0))]),
            dict(text=S[5], add=[dict(kind="print", file="115-gearA.stl", solid=a_solid(0.0))]),
            dict(text=S[6], add=[dict(kind="print", file="115-bridge.stl", solid=bridge_asm())]),
            dict(text=S[7], add=[dict(kind="ring", t=2, solid=_ring(*p, Z_RG[0])) for p in GUIDE_P]),
            dict(text=S[8], add=[]),
        ])
