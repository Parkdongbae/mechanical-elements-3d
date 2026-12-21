# 118 행정을 두 배로 늘리기(구멍판 방식) — 고정 랙 · 굴러가는 피니언 · 움직이는 윗랙 · 피니언 굴대를 단 막대(손잡이)
# 3D 모델 src/mm507/models/m118.ts, 키트 src/mm507/kit/k116.ts(K118·state118·fixedRackBed118·slidingRack118·rollingPinion118 …),
# 설계표 docs/mm507-sheets/118.md. 좌표 mm = 모델 × 50.
#   x 오른쪽 +, y 위 +(책상 0), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z −6~0).
# 원리(모델과 같음): 피니언(이 14개, 모듈 2.5)이 아래의 고정 랙(이 10개, 이가 위)과 위의 움직이는 랙(이 10개, 이가 아래) 사이에 동시에 물려요.
#   피니언 굴대를 s 만큼 밀면 피니언은 고정 랙 위를 굴러 s 를 가는 동안 −s/피치 반지름 만큼 돌고, 꼭대기(윗랙과 물린 곳)는 2s 를 가요.
#   그래서 윗랙은 막대의 두 배를 가요(모델: 피니언 행정 25, 윗랙 행정 50).
# 출력으로 바꾼 곳(GUIDE simplify 에 학생 말로):
#   · 모델의 크랭크·연결봉(판화에 없는 구동 보충) 대신, 피니언 굴대를 한 몸으로 단 곧은 막대(피스톤 막대)를 손잡이로 밀고 당겨요.
#     연결봉은 한 바퀴 도는 동안 크랭크 축 둘레를 모두 쓸고 지나가서, 연결봉 층을 뚫고 앞으로 나올 수 있는 손잡이 자리는 크랭크 핀뿐(반지름 12.5 < 18).
#   · 스핀들 뒤 레일·블록 대신 막대의 긴 홈이 꼬치 둘(C6·I6)을 따라 곧게 가요. 홈 양 끝이 멈춤(행정 25).
#   · 윗랙 위 안내봉·걸이 대신 윗랙에 가로 홈을 내어 꼬치 둘(L9·P9)에 꿰었어요(홈 끝은 1.5 mm 여유). 윗랙은 피니언 앞 테가 앞에서 덮어 고리 없이 잡혀요.
#   · 두 랙의 피치선 사이를 피니언 피치 지름 + 한쪽 0.7(꼬치·구멍 놀음으로 피니언이 위아래로 비켜도 끼지 않게). 랙 이끝 높이는 모델대로 2.5,
#     피니언은 랙 모양 칼로 굴려 깎은 모양(이뿌리 오목함 포함)이라 긁지 않아요.
#   · 자리: 피니언 행정 가운데 (25, 67.5) → (30, 70) — 막대를 구멍 줄 6 에, 윗랙이 뒤판 안에 들게.
# 앞뒤(z) 쌓기: 받침대(고정 랙) 0~15.5(막대를 덮는 팔은 7~15.5) · 막대 0.5~6.5(손잡이 돋을 ~16, 굴대 ~18.8, 고리 목 ~22)
#   · 피니언 이 7.5~16.5 · 앞 테 16.5~18.5 · 굴대 고리 18.8~20.8 · 윗랙 0.5~15.5 · C6 고리 7~9 · 손잡이 꼬치 2~42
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

NO = 118
NAME = "행정을 두 배로 늘리기"
MODEL = "m118"

DEG = math.pi / 180

# ═════════════════ 3D 모델 값(K118, × 50 mm) ═════════════════
M_PX, M_YP = 0.5 * K.UNIT, 1.35 * K.UNIT      # 피니언 행정 가운데 (25, 67.5)
M_MOD = 0.05 * K.UNIT                         # 모듈 2.5
M_ZP, M_ZR = 14, 10                           # 피니언 잇수, 랙 잇수
M_CRANK = 0.25 * K.UNIT                       # 크랭크 반지름 12.5 → 피니언 행정 25
M_ROD = 1.7 * K.UNIT                          # 연결봉 85
M_STROKE_P = 2 * M_CRANK                      # 25
M_STROKE_R = 2 * M_STROKE_P                   # 50

# ═════════════════ 기어·랙 치수 ═════════════════
MOD = M_MOD
ZP = M_ZP
NR = M_ZR
RP = MOD * ZP / 2                             # 피치 반지름 17.5
RA = RP + MOD                                 # 이끝 20
RF = RP - 3.4                                 # 이뿌리 14.1(= RP − CUT_H)
PITCH = math.pi * MOD                         # 7.854
ALPHA = 20.0
TA = math.tan(ALPHA * DEG)
BL_P = 0.25                                   # 피니언 이 두께에서 뺀 틈
BL_R = 0.10                                   # 랙 이 두께에서 뺀 틈
HA_R = 2.8                                    # 랙 이끝 높이(모델 2.5 보다 0.3 높게: 피니언이 멀리 비켜도 물림률 1.1 이상). 피니언을 랙 모양 칼로
                                              # 깎아(아래 pinion_outline) 이뿌리가 오목해서 가까이 비켜도 긁지 않음
HF_R = 1.25 * MOD                             # 랙 이뿌리 깊이 3.125
CUT_H = 3.4                                   # 피니언을 깎는 칼의 이 높이(피니언 이뿌리 반지름 = 17.5 − 3.4)
GAP = 0.7                                     # 피치선마다 더 띄운 틈(축 사이 틈): 피니언이 가까이 비켜도 끼지 않고, 멀리 비켜도 물림률 1 이상

# ═════════════════ 자리 ═════════════════
PX, PY = 30.0, 70.0                           # 피니언 행정 가운데(모델에서 오른쪽 5, 위 2.5)
S = M_CRANK                                   # 막대(피니언) 한쪽 행정 12.5
Y_FX = PY - RP - GAP                          # 고정 랙 피치선 52
Y_UP = PY + RP + GAP                          # 윗랙 피치선 88
GUIDE_H = ("C6", "I6")                        # 막대 안내 꼬치(I6 은 받침대 팔도 고정)
GUIDE_P = [K.hole(h) for h in GUIDE_H]        # (−80, 70), (−20, 70)
BED_H = "P3"                                  # 받침대 고정 꼬치
BED_P = K.hole(BED_H)                         # (50, 40)
RACK_H = ("L9", "P9")                         # 윗랙 안내 꼬치
RACK_P = [K.hole(h) for h in RACK_H]          # (10, 100), (50, 100)
Y_RSLOT = RACK_P[0][1]                        # 윗랙 홈 높이 100

CL = (K.TURN_D - K.SKEWER_D) / 2              # 홈·구멍 한쪽 틈 0.2
SLOT_R = K.TURN_D / 2

# ── 막대(피스톤 막대): 자기 좌표는 굴대가 원점, y 0 = PY ──
BAR_HW = 6.0                                  # 막대 반높이
SP_R = 4.0                                    # 굴대 반지름(지름 8)
HOLE_P = SP_R + 0.2                           # 피니언 구멍 반지름
END_R = 6.6                                   # 굴대 둘레 막대 끝 반지름(굴대 둘레 살 2.6)
HANDLE_X = -85.0                              # 손잡이 자리(굴대에서): 두 안내 꼬치 사이, 받침대 팔에서 손가락 자리가 멀게 왼쪽으로
BOSS_R = 5.5


def _slot_span(xs):
    """안내 꼬치 x 가 막대 자기 좌표에서 지나는 범위 → 홈 가운데 선(양 끝에서 꼬치가 홈 끝에 닿으면 막대 행정 끝)"""
    a, b = xs - PX - S, xs - PX + S
    return (a + CL, b - CL)


SLOT_C = _slot_span(GUIDE_P[0][0])            # (−122.3, −97.7)
SLOT_I = _slot_span(GUIDE_P[1][0])            # (−62.3, −37.7)
BAR_X0 = SLOT_C[0] - SLOT_R - 3.0             # 막대 왼쪽 끝 −128.1
BAR_X1 = END_R                                # 오른쪽 끝(굴대 둘레 원)

# ── 윗랙: 자기 좌표 x 0 = 랙 가운데(= PX + 2s), y 는 뒤판 좌표 ──
R_MARGIN = 1.5                                # 윗랙 홈 끝 여유(막대 멈춤이 먼저 닿게)
RS_SPAN = (RACK_P[0][0] - (PX + 2 * S), RACK_P[1][0] - (PX - 2 * S))   # (−45, 45)
RS_C = (RS_SPAN[0] - R_MARGIN + CL, RS_SPAN[1] + R_MARGIN - CL)
R_HL = RS_C[1] + SLOT_R + 3.0                 # 윗랙 반길이
R_TOP = 107.5
MARK_X = -5.0                                 # 윗랙 맞춤 홈 표시(막대 왼쪽 끝일 때 K 줄 위)
TAB = (MARK_X - 6.0, R_TOP - 1.0, MARK_X + 6.0, R_TOP + 6.0)   # 윗랙 위의 미는 혹(손으로 윗랙을 밀 곳, 꼭대기에 맞춤 홈)
TAB_TOP = TAB[3]

# ── 받침대(고정 랙) ──
BED_Y0 = 31.0
BED_X0, BED_X1 = -10.5, 72.0
WEB_X0 = -25.5
WEB_TOP = PY - BAR_HW - 1.5                   # 62.5: 막대 아래와 1.5 띄움
ARM = (-25.5, WEB_TOP - 0.5, -14.5, 78.0)     # 막대를 앞에서 덮는 팔(x0, y0, x1, y1, 앞 층 7~15.5)
WINDOWS = ((-6.0, 12.0), (16.0, 40.0), (58.0, 69.0))

# ── 앞뒤(z) ──
Z_BED = (0.0, 15.5)
Z_ARM = (7.0, 15.5)
Z_BAR = (0.5, 6.5)
Z_SP = (6.4, 18.8)                            # 굴대(어깨 18.8)
Z_NECK = (18.75, 22.0)                        # 고리를 끼우는 목(꼬치 굵기)
Z_PIN = (7.5, 16.5)                           # 피니언 이(두 랙 앞면 15.5 보다 1 앞까지)
Z_FL = (16.5, 18.5)                           # 피니언 앞 테(두 랙 앞을 덮어 윗랙을 잡음, 받침 길이 7.5~18.5 = 11)
FL_R = 23.0                                   # 앞 테 반지름(윗랙 이뿌리 21.3 보다 큼)
Z_RACK = (0.5, 15.5)
Z_BOSS = (6.4, 16.0)                          # 손잡이 돋을
Z_HH = 2.0                                    # 손잡이 구멍 바닥
Z_RING_C = (7.0, 9.0)                         # C6 고리
Z_RING_S = (Z_SP[1], Z_SP[1] + 2.0)           # 굴대 고리(어깨에 닿음)

# ── 꼬치(길이, z 뒤끝, z 앞끝) ──
SK_C = (20, -7.0, 13.0)
SK_I = (25, -8.0, 17.0)
SK_B = (25, -8.0, 17.0)
SK_R = (25, -8.0, 17.0)
SK_HAN = (40, Z_HH, Z_HH + 40)
SKEWERS = [
    dict(len=20, count=1, use="막대 안내(막대의 긴 홈을 꿰어요, 앞에 고리)", at=[GUIDE_H[0]]),
    dict(len=25, count=4, use="받침대 고정 둘(I6 은 받침대 팔과 막대 홈을 함께 꿰어요), 윗랙 안내 둘(윗랙의 가로 홈을 꿰어요)",
         at=[GUIDE_H[1], BED_H] + list(RACK_H)),
    dict(len=40, count=1, use="손잡이(막대 손잡이 구멍에 끝까지 꽂아요)", at=[]),
]
RINGS = {2: 2, 4: 0}                          # C6·피니언 굴대 끝(윗랙은 피니언 앞 테가 잡아 고리가 없어요)
BUY = []

G_ACC = 9.81e-3                               # N/g
RHO_PLA = 1.24e-3
FILL = 0.55
MUS = (0.3, 0.5)
LOCK_MIN = 0.7                                # 잠기기 시작하는 마찰 계수가 0.5 의 1.4배 이상
TOL = 1e-4
PUSH_N = 10.0
FINGER_R, FINGER_L = 8.0, 15.0
HAND_TILT = 30.0                              # 손 힘이 막대에서 기울 수 있는 각(도)


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=64):
    return Point(*c).buffer(r, n)


def rbox(x0, y0, x1, y1, r):
    return box(x0, y0, x1, y1).buffer(-r, join_style=2).buffer(r, 32)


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


# ═════════════════ 피니언 ═════════════════
@lru_cache(None)
def pinion_outline():
    """이 14개(압력각 20도). 랙 모양 칼(이 높이 HF_R, 이 두께 반 피치 + BL_P)을 굴려 깎은 모양(포락) — 이 수가 적어 생기는
    이뿌리 오목함(언더컷)까지 그대로 나와, 표준 높이(2.5)의 랙 이끝이 피니언 이뿌리를 긁지 않는다. 이 하나가 위(+y)와 아래를 봄"""
    th = PITCH / 2 + BL_P
    xc = PITCH / 2                                # 아래쪽 이 바로 옆 골을 깎는 칼 이
    cutter = Polygon([(xc - th / 2 - 4.0 * TA, -RP - 4.0), (xc - th / 2 + CUT_H * TA, -RP + CUT_H),
                      (xc + th / 2 - CUT_H * TA, -RP + CUT_H), (xc + th / 2 + 4.0 * TA, -RP - 4.0)])
    cuts = []
    for k in range(-80, 81):
        t = k * 0.5 * DEG
        cuts.append(affinity.rotate(affinity.translate(cutter, RP * t, 0.0), -t, origin=(0, 0), use_radians=True))
    gap = unary_union(cuts)
    gaps = unary_union([affinity.rotate(gap, 360.0 / ZP * i, origin=(0, 0)) for i in range(ZP)])
    return orient(circ(RA, n=360).difference(gaps).buffer(0).simplify(0.01))


@lru_cache(None)
def pinion_wins():
    return unary_union([circ(2.3, (9.5 * math.cos((45 + 90 * k) * DEG), 9.5 * math.sin((45 + 90 * k) * DEG)), 32) for k in range(4)])


@lru_cache(None)
def pinion_plan():
    return pinion_outline().difference(circ(HOLE_P, n=96)).difference(pinion_wins()).buffer(0)


@lru_cache(None)
def flange_plan():
    return circ(FL_R, n=180).difference(circ(HOLE_P, n=96)).difference(pinion_wins()).buffer(0)


@lru_cache(None)
def pinion_asm():
    return K.prism(pinion_plan(), Z_PIN[0], Z_PIN[1] + 0.05) + K.prism(flange_plan(), *Z_FL)


def phi_of(s):
    """막대가 s 일 때 피니언이 도는 각(도, 반시계 +): 고정 랙 위를 미끄럼 없이 구름"""
    return -s / RP / DEG


def pinion_at(s, dphi=0.0, dy=0.0):
    return affinity.translate(affinity.rotate(pinion_outline(), phi_of(s) + dphi, origin=(0, 0)), PX + s, PY + dy)


def pinion_solid(s, dphi=0.0, dy=0.0):
    return pinion_asm().rotate((0.0, 0.0, phi_of(s) + dphi)).translate((PX + s, PY + dy, 0.0))


def pinion_print():
    return _place(pinion_asm().rotate((180.0, 0.0, 0.0)))      # 앞 테가 바닥


# ═════════════════ 랙 이 ═════════════════
def rack_tooth(xc, y0, d):
    """피치선 y0 에서 d(+1 위, −1 아래) 쪽으로 난 이 하나(뿌리 쪽은 0.3 살 속으로)"""
    th = PITCH / 2 - BL_R
    yr, yt = y0 - d * (HF_R + 0.3), y0 + d * HA_R
    xr = th / 2 + (HF_R + 0.3) * TA
    xt = th / 2 - HA_R * TA
    return Polygon([(xc - xr, yr), (xc - xt, yt), (xc + xt, yt), (xc + xr, yr)])


def tooth_xs():
    return [(k - (NR - 1) / 2) * PITCH for k in range(NR)]   # 가운데가 이 사이(골)


# ═════════════════ 받침대(고정 랙 + 막대를 덮는 팔) ═════════════════
@lru_cache(None)
def bed_back_plan():
    root = Y_FX - HF_R
    body = unary_union([box(BED_X0, BED_Y0, BED_X1, root), box(WEB_X0, BED_Y0, BED_X0 + 0.5, WEB_TOP)])
    body = body.buffer(2.0, join_style=1).buffer(-4.0, join_style=1).buffer(2.0, join_style=1)
    body = unary_union([body] + [rack_tooth(PX + x, Y_FX, 1) for x in tooth_xs()])
    for x0, x1 in WINDOWS:
        body = body.difference(rbox(x0, BED_Y0 + 3.0, x1, root - 3.0, 4.0))
    body = body.difference(K.fit_hole(*BED_P))
    return body.buffer(0)


@lru_cache(None)
def arm_plan():
    return rbox(*ARM, 2.0).difference(K.fit_hole(*GUIDE_P[1])).buffer(0)


@lru_cache(None)
def bed_front_plan():
    return unary_union([bed_back_plan(), arm_plan()]).difference(K.fit_hole(*GUIDE_P[1])).buffer(0)


@lru_cache(None)
def bed_asm():
    return K.prism(bed_back_plan(), Z_BED[0], Z_ARM[0] + 0.05) + K.prism(bed_front_plan(), Z_ARM[0], Z_BED[1])


def bed_print():
    return _place(bed_asm().rotate((180.0, 0.0, 0.0)))


# ═════════════════ 막대(피스톤 막대 + 피니언 굴대 + 손잡이 돋을) ═════════════════
@lru_cache(None)
def bar_plan():
    g = rbox(BAR_X0, -BAR_HW, 0.0, BAR_HW, 2.0).union(circ(END_R, n=96)).union(box(-10, -BAR_HW, 0, BAR_HW))
    for a, b in (SLOT_C, SLOT_I):
        g = g.difference(K.stadium((a, 0.0), (b, 0.0), K.TURN_D))
    return g.buffer(0)


@lru_cache(None)
def bar_asm():
    m = K.prism(bar_plan(), *Z_BAR)
    m = m + _cyl(BOSS_R, Z_BOSS[0], Z_BOSS[1], HANDLE_X, 0.0, 64)
    m = m + _cyl(SP_R, Z_SP[0], Z_SP[1], 0.0, 0.0, 96)
    m = m + _cyl(K.SKEWER_D / 2, Z_NECK[0], Z_NECK[1], 0.0, 0.0, 64)
    m = m - K.prism(K.fit_hole(HANDLE_X, 0.0), Z_HH, Z_BOSS[1] + 1)
    return m


def bar_solid(s, dy=0.0):
    return bar_asm().translate((PX + s, PY + dy, 0.0))


def bar_print():
    return _place(bar_asm())


def bar_plan_at(s):
    g = unary_union([bar_plan(), circ(BOSS_R, (HANDLE_X, 0.0))]).difference(K.fit_hole(HANDLE_X, 0.0))
    return affinity.translate(g, PX + s, PY)


def handle_xy(s):
    return (PX + s + HANDLE_X, PY)


def handle_skewer(s):
    return _sk(*handle_xy(s), SK_HAN[1], SK_HAN[2])


def spindle_ring(s):
    return _ring(PX + s, PY, Z_RING_S[0])


# ═════════════════ 윗랙 ═════════════════
@lru_cache(None)
def rack_plan():
    root = Y_UP + HF_R
    body = rbox(-R_HL, root - 0.3, R_HL, R_TOP, 2.5).union(rbox(*TAB, 1.5))
    g = unary_union([body] + [rack_tooth(x, Y_UP, -1) for x in tooth_xs()])
    g = g.difference(K.stadium((RS_C[0], Y_RSLOT), (RS_C[1], Y_RSLOT), K.TURN_D))
    g = g.difference(Polygon([(MARK_X - 2.0, TAB_TOP + 1), (MARK_X + 2.0, TAB_TOP + 1), (MARK_X, TAB_TOP - 2.5)]))
    return g.buffer(0)


@lru_cache(None)
def rack_asm():
    return K.prism(rack_plan(), *Z_RACK)


def rack_x(s):
    return PX + 2 * s


def rack_at(s, dx=0.0, dy=0.0):
    return affinity.translate(rack_plan(), rack_x(s) + dx, dy)


def rack_solid(s, dx=0.0, dy=0.0):
    return rack_asm().translate((rack_x(s) + dx, dy, 0.0))


def rack_print():
    return _place(rack_asm())


PARTS = [
    dict(file="118-bed.stl", label="받침대(고정 랙 이 10개 + 창 3개 + 막대를 덮는 팔)", count=1, make=bed_print,
         pose="앞면(이가 난 넓은 면)을 바닥에 놓고 뽑아요. 팔이 바닥에 닿아 받침(서포트, 허공을 받쳐 주는 가는 기둥)이 필요 없어요"),
    dict(file="118-bar.stl", label="막대(피니언 굴대 + 손잡이 돋을 + 긴 홈)", count=1, make=bar_print,
         pose="뒷면을 바닥에 놓고 굴대와 손잡이 돋을이 위로 서게 뽑아요(받침 없음)"),
    dict(file="118-pinion.stl", label="피니언(이 14개 + 앞 테)", count=1, make=pinion_print,
         pose="넓은 앞 테를 바닥에 놓고 이가 위로 서게 뽑아요(받침 없음)"),
    dict(file="118-rack.stl", label="윗랙(이 10개 + 가로 홈 + 미는 혹과 맞춤 홈)", count=1, make=rack_print,
         pose="납작하게 눕혀 뽑아요(받침 없음)"),
]


# ═════════════════ 무대·꼬치(입체) ═════════════════
def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in GUIDE_H + (BED_H,) + RACK_H:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


def base_solid():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 60.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))


def statics():
    s = [("받침대", bed_asm()),
         ("C6 꼬치", _sk(*GUIDE_P[0], SK_C[1], SK_C[2])), ("C6 고리", _ring(*GUIDE_P[0], Z_RING_C[0])),
         ("I6 꼬치", _sk(*GUIDE_P[1], SK_I[1], SK_I[2])), ("P3 꼬치", _sk(*BED_P, SK_B[1], SK_B[2]))]
    for h, p in zip(RACK_H, RACK_P):
        s.append((f"{h} 꼬치", _sk(*p, SK_R[1], SK_R[2])))
    s.append(("뒤판", board_solid()))
    s.append(("바닥판", base_solid()))
    return s


def movers(s, dphi=0.0, dyp=0.0, dxr=0.0, dyr=0.0):
    return [("막대", bar_solid(s)), ("피니언", pinion_solid(s, dphi, dyp)), ("굴대 고리", spindle_ring(s)),
            ("윗랙", rack_solid(s, dxr, dyr)), ("손잡이 꼬치", handle_skewer(s))]


# ═════════════════ 맞물림 흉내(피니언 층 평면에서 실제 윤곽을 움직여 봄) ═════════════════
_BED_TEETH = None


def _bed_teeth():
    global _BED_TEETH
    if _BED_TEETH is None:
        _BED_TEETH = bed_back_plan()
    return _BED_TEETH


def _local(g, s):
    return g.intersection(box(PX + s - 30, PY - 30, PX + s + 30, PY + 30))


def free_arc(s, dyp):
    """피니언 가운데 (PX+s, PY+dyp)에서 고정 랙에 닿지 않고 돌 수 있는 각 (아래, 위)(도, 이론 자세 기준). 처음부터 겹치면 None"""
    fx = _local(_bed_teeth(), s)

    def ov(d):
        return pinion_at(s, d, dyp).intersection(fx).area

    if ov(0.0) > TOL:
        return None
    out = []
    for sg in (-1, 1):
        a, b = 0.0, None
        while a < 20.0:
            if ov(sg * (a + 0.25)) > TOL:
                b = a + 0.25
                break
            a += 0.25
        if b is None:
            return None
        for _ in range(16):
            m = (a + b) / 2
            if ov(sg * m) > TOL:
                b = m
            else:
                a = m
        out.append(sg * a)
    return out[0], out[1]


def rack_range(s, dphi, dyp, dyr):
    """피니언 자세를 붙잡고 윗랙을 좌우로 흔들어 닿기 전까지 갈 수 있는 x 범위(이론 자리 2s 기준, mm). 처음 자리가 겹치면 None"""
    p = pinion_at(s, dphi, dyp)
    x0 = -RP * dphi * DEG                     # 피니언이 더 돈 만큼 꼭대기가 비킨 자리
    rk = affinity.translate(rack_plan(), rack_x(s), dyr)
    rk = rk.intersection(box(PX + s - 30, PY - 30, PX + s + 30, PY + 40))

    def ov(dx):
        return p.intersection(affinity.translate(rk, dx, 0.0)).area

    if ov(x0) > TOL:
        return None
    out = []
    for sg in (-1, 1):
        a, b = 0.0, None
        while a < 4.0:
            if ov(x0 + sg * (a + 0.05)) > TOL:
                b = a + 0.05
                break
            a += 0.05
        if b is None:
            return None
        for _ in range(14):
            m = (a + b) / 2
            if ov(x0 + sg * m) > TOL:
                b = m
            else:
                a = m
        out.append(x0 + sg * a)
    return out[0], out[1]


def pin_dy_max():
    """막대가 두 안내 꼬치 홈 틈 안에서 기울고, 피니언이 굴대 둘레 틈만큼 비킬 때 피니언 가운데가 위아래로 비키는 가장 큰 양"""
    span = GUIDE_P[1][0] - GUIDE_P[0][0]
    far = max(abs(PX + s - GUIDE_P[1][0]) for s in (-S, S))
    return CL + far * (2 * CL) / span + (HOLE_P - SP_R)


P_DY = pin_dy_max()
PLAY = (("놀음 없음", 0.0, 0.0),
        ("피니언 위로·윗랙 아래로(윗랙 쪽이 가장 가까움)", P_DY, -CL),
        ("피니언 아래로(고정 랙 쪽이 가장 가까움)", -P_DY, 0.0),
        ("피니언 아래로·윗랙 위로(윗랙과 가장 멂)", -P_DY, CL),
        ("피니언 위로·윗랙 위로", P_DY, CL))
S_GRID = [-S + k * 1.0 for k in range(int(round(2 * S)) + 1)]


@lru_cache(None)
def mesh_runs():
    """놀음마다 막대 자리 s 를 1 mm 씩: 피니언이 고정 랙에서 노는 각, 윗랙이 갈 수 있는 범위(가운데·폭)"""
    out = {}
    for name, dyp, dyr in PLAY:
        rec = []
        for s in S_GRID:
            arc = free_arc(s, dyp)
            if arc is None or arc[1] - arc[0] <= 1e-3:
                rec.append(dict(s=s, jam="피니언이 고정 랙에 끼임"))
                continue
            lo, hi = 9e9, -9e9
            ok = True
            for d in (arc[0] * 0.98, 0.0, arc[1] * 0.98):
                r = rack_range(s, d, dyp, dyr)
                if r is None or r[1] - r[0] <= 1e-3:
                    ok = False
                    break
                lo, hi = min(lo, r[0]), max(hi, r[1])
            if not ok:
                rec.append(dict(s=s, jam="윗랙이 피니언에 끼임"))
                continue
            rec.append(dict(s=s, arc=arc, lo=lo, hi=hi, mid=(lo + hi) / 2))
        out[name] = rec
    return out


def ratio_stats():
    """막대 행정 끝에서 끝까지 윗랙 가운데 자리가 간 거리 ÷ 막대가 간 거리(놀음 없음), 자리마다 2s 와 어긋남"""
    rec = mesh_runs()["놀음 없음"]
    a, b = rec[0], rec[-1]
    ratio = ((rack_x(b["s"]) + b["mid"]) - (rack_x(a["s"]) + a["mid"])) / (b["s"] - a["s"])
    dev = max(abs(r["mid"]) for r in rec)
    return ratio, dev, (rack_x(b["s"]) + b["mid"]) - (rack_x(a["s"]) + a["mid"])


def rack_range_3d(s):
    """입체로: 피니언(이론 자세)을 붙잡고 윗랙 입체를 좌우로 밀어 겹침이 0.01 세제곱 mm 를 넘기 직전까지(이론 자리 기준)"""
    p = pinion_solid(s)
    out = []
    for sg in (-1, 1):
        a, b = 0.0, 3.0
        for _ in range(16):
            m = (a + b) / 2
            if vol(p ^ rack_solid(s, sg * m)) > 0.01:
                b = m
            else:
                a = m
        out.append(sg * a)
    return out[0], out[1]


@lru_cache(None)
def te_runs():
    """놀음마다 막대 자리 s 를 0.5 mm 씩: 막대를 오른쪽으로 밀 때(피니언이 고정 랙에 반시계 쪽으로 닿고 윗랙은 피니언에 왼쪽에서 밀림)와
    왼쪽으로 당길 때 윗랙 자리(이론 2s 기준). 이 자리가 행정 내내 고르면 이가 이어서 고르게 물려 있음(물림이 끊기면 계단이 생김)"""
    out = {}
    for name, dyp, dyr in PLAY:
        rr, ll, bad = [], [], []
        for k in range(int(round(4 * S)) + 1):
            s = -S + 0.5 * k
            arc = free_arc(s, dyp)
            r1 = rack_range(s, arc[1], dyp, dyr) if arc else None
            r0 = rack_range(s, arc[0], dyp, dyr) if arc else None
            if r1 is None or r0 is None:
                bad.append(s)
                continue
            rr.append(r1[0])
            ll.append(r0[1])
        out[name] = dict(right=rr, left=ll, bad=bad)
    return out


def contact_ratio(dyp, dyr):
    """물림률(이 한 쌍이 맞물려 지나가는 길이 ÷ 이 사이 간격, 1 보다 크면 늘 한 쌍 이상 물림): 고정 랙 쪽, 윗랙 쪽.
    잰 값: 피니언 이끝 반지름(윤곽), 두 랙 이끝 선(윤곽), 피니언 가운데·윗랙이 비킨 양. 랙 이끝이 이뿌리 오목한 곳까지 들어가면 거기까지만 셈"""
    ra = max(math.hypot(*c) for c in pinion_outline().exterior.coords)
    fx = bed_back_plan().intersection(box(PX - 30, Y_FX - 1, PX + 30, Y_FX + 5)).bounds[3]
    up = rack_plan().intersection(box(-40, Y_UP - 5, 40, Y_UP + 1)).bounds[1]
    sa, ca = math.sin(ALPHA * DEG), math.cos(ALPHA * DEG)
    rb = RP * ca
    recess = math.sqrt(ra * ra - rb * rb) - RP * sa
    pb = PITCH * ca
    out = []
    for eff in (fx - (PY + dyp - RP), (PY + dyp + RP) - (up + dyr)):
        out.append((min(eff / sa, RP * sa) + recess) / pb)
    return out


# ═════════════════ 멈춤(입체) ═════════════════
def bar_stop(sg):
    """막대를 행정 끝 너머로 밀어 홈 끝이 꼬치에 닿는 자리(입체를 0.02 mm 씩): 닿기 시작하는 s"""
    sks = [_sk(*p, SK_C[1], SK_C[2]) for p in GUIDE_P]
    s = sg * (S - 1.0)
    while abs(s) < S + 2.0:
        if max(vol(bar_solid(s) ^ k) for k in sks) > 0.01:
            return s
        s += sg * 0.02
    return None


def rack_stop(sg):
    sks = [_sk(*p, SK_R[1], SK_R[2]) for p in RACK_P]
    x = 2 * S - 1.0
    while x < 2 * S + R_MARGIN + 2.0:
        if max(vol(rack_solid(0.0, sg * x) ^ k) for k in sks) > 0.01:
            return x
        x += 0.02
    return None


# ═════════════════ 끼임(힘의 평형) ═════════════════
def push_need(F_pt, u, contacts, loads, mdir, mu):
    """평면 강체: 힘 F(방향 u, 점 F_pt)로 mdir(움직이는 방향 단위 벡터)으로 밀 때 필요한 F.
    contacts: 닿을 수 있는 곳 [(점, 안쪽 법선)] 중 둘씩 골라 풀어 봄(법선 힘 ≥ 0, 마찰 = mu × 법선 힘, 움직임 반대).
    loads: [(점, 힘 벡터)]. 풀이가 하나도 없으면 무한대(잠김)"""
    best = math.inf
    tx, ty = mdir

    def mom(p, f):
        return p[0] * f[1] - p[1] * f[0]

    fx0 = sum(f[0] for _, f in loads)
    fy0 = sum(f[1] for _, f in loads)
    m0 = sum(mom(p, f) for p, f in loads)
    for i in range(len(contacts)):
        for j in range(i + 1, len(contacts)):
            cols = [[u[0], u[1], mom(F_pt, u)]]
            for p, nrm in (contacts[i], contacts[j]):
                f = (nrm[0] - mu * tx, nrm[1] - mu * ty)
                cols.append([f[0], f[1], mom(p, f)])
            A = np.array(cols).T
            try:
                x = np.linalg.solve(A, np.array([-fx0, -fy0, -m0]))
            except np.linalg.LinAlgError:
                continue
            if x[0] > 0 and x[1] >= -1e-9 and x[2] >= -1e-9:
                best = min(best, x[0])
    return best


def lock_mu(fn, hi=1.5):
    """fn(mu) 가 무한대(풀이 없음)가 되기 시작하는 마찰 계수. hi 까지 안 잠기면 hi"""
    if not math.isfinite(fn(0.01)):
        return 0.0
    mu = 0.01
    while mu < hi:
        nxt = min(hi, mu + 0.05)
        if not math.isfinite(fn(nxt)):
            a, b = mu, nxt
            while b - a > 0.005:
                c = (a + b) / 2
                if math.isfinite(fn(c)):
                    a = c
                else:
                    b = c
            return a
        mu = nxt
    return hi


@lru_cache(None)
def masses():
    return dict(bar=vol(bar_asm()) * RHO_PLA * FILL, pinion=vol(pinion_asm()) * RHO_PLA * FILL,
                rack=vol(rack_asm()) * RHO_PLA * FILL, bed=vol(bed_asm()) * RHO_PLA * FILL)


@lru_cache(None)
def bar_jam_xy():
    """막대를 손잡이로 밀 때(손 힘이 막대에서 ±30도까지 기울어도) 두 안내 꼬치 홈에서 잠기기 시작하는 마찰 계수(가장 나쁜 것)"""
    W = (masses()["bar"] + masses()["pinion"]) * G_ACC
    r = K.SKEWER_D / 2
    worst = (9.0, None)
    for s in (-S, 0.0, S):
        cx = [p[0] for p in GUIDE_P]
        contacts = []
        for x in cx:
            contacts += [((x, PY + r), (0.0, 1.0)), ((x, PY - r), (0.0, -1.0))]
        cg = (PX + s - 55.0, PY)
        for m in (1, -1):
            R = 0.3 * W                           # 피니언·윗랙이 버티는 힘(작게 잡음, 잠김 한계에는 영향 없음)
            loads = [(cg, (0.0, -W)), ((PX + s, PY), (-m * R, 0.0))]
            for th in range(-int(HAND_TILT), int(HAND_TILT) + 1, 5):
                u = (m * math.cos(th * DEG), math.sin(th * DEG))
                lm = lock_mu(lambda mu: push_need(handle_xy(s), u, contacts, loads, (m, 0.0), mu))
                if lm < worst[0]:
                    worst = (lm, (s, m, th))
    return worst


@lru_cache(None)
def bar_jam_xz():
    """손잡이 꼬치 끝(앞 42 mm)을 밀 때(손 힘이 앞뒤로 30도까지 기울어도) 막대가 앞뒤로 기울어 잠기는지:
    뒤판(뒷면)과 앞 막음(C6 고리·받침대 팔)에 닿는 평면(x, z)"""
    zb, zf = Z_BAR
    worst = (9.0, None)
    for s in (-S, -S / 2, 0.0, S / 2, S):
        x_left, x_right = PX + s + BAR_X0, PX + s + BAR_X1
        c6 = GUIDE_P[0][0]
        contacts = [((x_left, zb), (0.0, 1.0)), ((x_right, zb), (0.0, 1.0)),
                    ((c6 - 5.0, zf), (0.0, -1.0)), ((c6 + 5.0, zf), (0.0, -1.0)),
                    ((ARM[0], zf), (0.0, -1.0)), ((ARM[2], zf), (0.0, -1.0))]
        hx = handle_xy(s)[0]
        for m in (1, -1):
            loads = [((PX + s, (Z_PIN[0] + Z_PIN[1]) / 2), (-m * 0.2, 0.0))]
            for th in range(-int(HAND_TILT), int(HAND_TILT) + 1, 5):
                u = (m * math.cos(th * DEG), math.sin(th * DEG))
                lm = lock_mu(lambda mu: push_need((hx, SK_HAN[2]), u, contacts, loads, (m, 0.0), mu))
                if lm < worst[0]:
                    worst = (lm, (s, m, th))
    return worst


@lru_cache(None)
def rack_jam():
    """피니언이 윗랙 이를 밀 때(힘은 이 면에 수직: 옆으로 + 위로 20도) 두 안내 꼬치 홈에서 잠기기 시작하는 마찰 계수"""
    W = masses()["rack"] * G_ACC
    r = K.SKEWER_D / 2
    worst = (9.0, None)
    for s in (-S, 0.0, S):
        contacts = []
        for p in RACK_P:
            contacts += [((p[0], p[1] + r), (0.0, 1.0)), ((p[0], p[1] - r), (0.0, -1.0))]
        cgx = rack_x(s) + rack_plan().centroid.x
        cg = (cgx, rack_plan().centroid.y)
        for m in (1, -1):
            u = (m * math.cos(ALPHA * DEG), math.sin(ALPHA * DEG))
            lm = lock_mu(lambda mu: push_need((PX + s, Y_UP), u, contacts, [(cg, (0.0, -W))], (m, 0.0), mu))
            if lm < worst[0]:
                worst = (lm, (s, m))
    return worst


@lru_cache(None)
def rack_hand_jam(where):
    """윗랙을 손으로 직접 밀 때(손 힘이 ±30도까지 기울어도) L9·P9 홈에서 잠기기 시작하는 마찰 계수.
    where = "혹": 위쪽 미는 혹의 양 옆면(높이 아래·가운데·위), "끝": 윗랙 끝면(높이 이뿌리·홈·윗면).
    윗랙이 피니언을 거꾸로 돌려 막대를 끄는 버팀은 이 물린 곳에 이 면 방향(20도)으로 0.05 N(실제 버팀인 막대 무게 × 마찰처럼 작게)"""
    W = masses()["rack"] * G_ACC
    r = K.SKEWER_D / 2
    worst = (9.0, None)
    for s in (-S, -S / 2, 0.0, S / 2, S):
        contacts = []
        for p in RACK_P:
            contacts += [((p[0], p[1] + r), (0.0, 1.0)), ((p[0], p[1] - r), (0.0, -1.0))]
        cg = (rack_x(s) + rack_plan().centroid.x, rack_plan().centroid.y)
        for m in (1, -1):
            R = 0.05
            loads = [(cg, (0.0, -W)), ((PX + s, Y_UP), (-m * R * math.cos(ALPHA * DEG), R * math.sin(ALPHA * DEG)))]
            if where == "혹":
                x = rack_x(s) + (TAB[0] if m > 0 else TAB[2])
                ys = (R_TOP, (R_TOP + TAB_TOP) / 2, TAB_TOP - 1.0)
            else:
                x = rack_x(s) + (-R_HL if m > 0 else R_HL)
                ys = (Y_UP + HF_R, Y_RSLOT, R_TOP)
            for y in ys:
                for th in range(-int(HAND_TILT), int(HAND_TILT) + 1, 5):
                    u = (m * math.cos(th * DEG), math.sin(th * DEG))
                    lm = lock_mu(lambda mu: push_need((x, y), u, contacts, loads, (m, 0.0), mu))
                    if lm < worst[0]:
                        worst = (lm, (s, m, th, y))
    return worst


def end_push_angle():
    """윗랙 끝면을 밀 때, 마찰 0.5 에서 잠기지 않으려면 손 힘이 몇 도 안으로 곧아야 하나"""
    W = masses()["rack"] * G_ACC
    r = K.SKEWER_D / 2
    best = 90.0
    for s in (-S, S):
        contacts = []
        for p in RACK_P:
            contacts += [((p[0], p[1] + r), (0.0, 1.0)), ((p[0], p[1] - r), (0.0, -1.0))]
        cg = (rack_x(s) + rack_plan().centroid.x, rack_plan().centroid.y)
        for m in (1, -1):
            x = rack_x(s) + (-R_HL if m > 0 else R_HL)
            for y in (Y_UP + HF_R, Y_RSLOT, R_TOP):
                for th10 in range(0, 450, 5):
                    th = th10 / 10
                    ok = all(math.isfinite(push_need((x, y), (m * math.cos(t * DEG), math.sin(t * DEG)), contacts, [(cg, (0.0, -W))], (m, 0.0), 0.5))
                             for t in (th, -th))
                    if not ok:
                        best = min(best, th)
                        break
    return best


# ═════════════════ 응력 ═════════════════
@lru_cache(None)
def _modulus(g):
    """단면(shapely)의 굽힘 단면 계수 Z = I / c 의 최솟값(15도 씩 돌려 가며, 066 방식)"""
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


def layer_stress():
    """세워 뽑는 굴대·돋을을 실제 입체에서 0.25 mm 마다 잘라 굽힘 응력(N/제곱 mm)"""
    out = {}
    # 손잡이 돋을: 손잡이 꼬치 끝을 10 N 으로 밀 때(멈춤에서 억지로 밀어도 같은 길)
    best = 0.0
    z = Z_BAR[1] + 0.05
    while z < Z_BOSS[1] - 0.1:
        sec = K.D.man_slice(bar_asm(), z).intersection(circ(BOSS_R + 0.5, (HANDLE_X, 0.0)))
        best = max(best, PUSH_N * (SK_HAN[2] - z) / _modulus(sec))
        z += 0.25
    out["손잡이 돋을(손잡이 끝 10)"] = best
    # 피니언 굴대: 윗랙을 손으로 10 N 밀면 피니언 가운데에 20 N(꼭대기 10 + 바닥에서 받치는 10). 힘은 피니언 구멍 가운데 높이에
    best = 0.0
    zl = (Z_PIN[0] + Z_FL[1]) / 2
    z = Z_BAR[1] + 0.05
    while z < zl:
        sec = K.D.man_slice(bar_asm(), z).intersection(circ(SP_R + 0.5))
        best = max(best, 2 * PUSH_N * (zl - z) / _modulus(sec))
        z += 0.25
    out["피니언 굴대(윗랙 10 이면 20)"] = best
    # 멈춤에서 억지로 밀 때: 막대 왼쪽 끝 살(홈 끝, 꼬치가 가운데를 누르는 들보) — 실제 평면에서 두께를 잼
    sec = bar_plan().intersection(box(BAR_X0 - 1, -0.01, SLOT_C[0], 0.01))
    t_end = sec.bounds[2] - sec.bounds[0] if not sec.is_empty else 0.0
    span = K.TURN_D
    out["막대 홈 끝 살(10 을 한 꼬치가 받음)"] = (PUSH_N * span / 4) / ((Z_BAR[1] - Z_BAR[0]) * t_end * t_end / 6)
    out["안내 꼬치 굽힘(뒤판 앞에서 막대 가운데까지)"] = PUSH_N * (Z_BAR[0] + Z_BAR[1]) / 2 / (math.pi * K.SKEWER_D ** 3 / 32)
    out["_홈 끝 살 두께"] = t_end
    return out


def tooth_stress():
    """이 하나에 10 N 이 이끝에 걸릴 때 이뿌리 굽힘 응력(실제 윤곽을 잘라 이뿌리 두께를 잼)"""
    out = {}
    g = pinion_outline()
    # 위를 보는 이(가운데 x = 0): 이뿌리 위 0.3 부터 피치원까지 0.1 mm 마다 두께를 재어(오목하게 깎인 목 포함) 가장 큰 응력
    b = min(Z_PIN[1], Z_RACK[1]) - Z_PIN[0]       # 랙과 맞닿는 이 폭
    best, tw = 0.0, 9.0
    yr = RF + 0.3
    while yr < RP:
        t = g.intersection(box(-PITCH / 2, yr - 0.005, PITCH / 2, yr + 0.005)).bounds
        w = t[2] - t[0]
        sg = 6 * PUSH_N * (RA - yr) / (b * w * w)
        if sg > best:
            best, tw = sg, w
        yr += 0.1
    out["피니언 이"] = best
    rk = rack_plan()
    yr2 = Y_UP + HF_R - 0.6
    t = rk.intersection(box(PITCH / 2 - PITCH / 2, yr2 - 0.01, PITCH / 2 + PITCH / 2, yr2 + 0.01))
    tw2 = max(gg.bounds[2] - gg.bounds[0] for gg in getattr(t, "geoms", [t]))
    h2 = yr2 - (Y_UP - HA_R)
    out["랙 이"] = 6 * PUSH_N * h2 / ((Z_RACK[1] - Z_RACK[0]) * tw2 * tw2)
    return out, tw, tw2


# ═════════════════ 겹침(입체) ═════════════════
def sample_states():
    sts = [dict(s=s) for s in np.linspace(-S, S, 11)]
    for s in (-S, 0.0, S):
        sts.append(dict(s=s, dyp=P_DY, dyr=-CL, only=("피니언", "윗랙")))
        sts.append(dict(s=s, dyp=-P_DY, only=("피니언", "받침대")))
    return sts


@lru_cache(None)
def overlaps():
    st = statics()
    worst, bad, n = 0.0, [], 0
    states = sample_states()
    for sd in states:
        mv = movers(sd["s"], 0.0, sd.get("dyp", 0.0), 0.0, sd.get("dyr", 0.0))
        only = sd.get("only")
        pairs = []
        for i in range(len(mv)):
            for j in range(i + 1, len(mv)):
                pairs.append((mv[i], mv[j]))
            for sp in st:
                pairs.append((mv[i], sp))
        for (an, am), (bn, bm) in pairs:
            if only and not (an in only and bn in only):
                continue
            v = vol(am ^ bm)
            n += 1
            worst = max(worst, v)
            if v > 0.01:
                bad.append(f"{an} · {bn}(막대 {sd['s']:+.1f}) {v:.3f}")
    return bad, worst, n, len(states)


def rack_hold(flo):
    """피니언 앞 테(평면)와 윗랙(평면)이 겹치는 넓이·가로 폭(막대 자리마다, 윗랙이 노는 양 끝),
    그리고 윗랙이 뒤판(뒤 틈)과 앞 테(앞 틈) 사이에서 앞뒤로 비틀릴 때 먼 끝이 앞으로 나오는 가장 큰 양"""
    gb, gf = Z_RACK[0], Z_FL[0] - Z_RACK[1]
    out = dict(s=[], min_area=9e9, min_w=9e9, lift=0.0)
    for s in np.linspace(-S, S, 11):
        out["s"].append(s)
        fl = circ(FL_R, (PX + s, PY), 180)
        for dx in (-flo / 2, flo / 2):
            rk = rack_at(s, dx)
            ov = fl.intersection(rk)
            out["min_area"] = min(out["min_area"], ov.area)
            xa, xb = ov.bounds[0], ov.bounds[2]
            out["min_w"] = min(out["min_w"], xb - xa)
            r0, r1 = rk.bounds[0], rk.bounds[2]
            out["lift"] = max(out["lift"], gf + (gf + gb) * (xa - r0) / (r1 - xa), gf + (gf + gb) * (r1 - xb) / (xb - r0))
    return out


# ═════════════════ 조립 순서(입체 경로) ═════════════════
def assembly_seq():
    s0 = -S
    return [
        ("막대를 뒤판에 댐", [bar_solid(s0)], (0, 0, 1), 40.0),
        ("C6 꼬치", [_sk(*GUIDE_P[0], SK_C[1], SK_C[2])], (0, 0, 1), 40.0),
        ("C6 고리", [_ring(*GUIDE_P[0], Z_RING_C[0])], (0, 0, 1), 30.0),
        ("받침대", [bed_asm()], (0, 0, 1), 40.0),
        ("I6·P3 꼬치", [_sk(*GUIDE_P[1], SK_I[1], SK_I[2]), _sk(*BED_P, SK_B[1], SK_B[2])], (0, 0, 1), 40.0),
        ("L9·P9 꼬치", [_sk(*p, SK_R[1], SK_R[2]) for p in RACK_P], (0, 0, 1), 40.0),
        ("윗랙", [rack_solid(s0)], (0, 0, 1), 40.0),
        ("피니언", [pinion_solid(s0)], (0, 0, 1), 40.0),
        ("굴대 고리", [spindle_ring(s0)], (0, 0, 1), 30.0),
        ("손잡이 꼬치", [handle_skewer(s0)], (0, 0, 1), 55.0),
    ]


@lru_cache(None)
def assembly_paths():
    placed = [board_solid(), base_solid()]
    out = []
    for name, sols, d, dist in assembly_seq():
        worst = 0.0
        k = 0.0
        while k <= dist + 1e-9:
            for s_ in sols:
                m = s_.translate((d[0] * k, d[1] * k, d[2] * k))
                for p in placed:
                    worst = max(worst, vol(m ^ p))
            k += 1.0
        out.append((name, worst))
        placed += sols
    return out


def lost_motion():
    """놀음 없을 때 막대를 밀다가 당기면 윗랙이 늦게 따라오는 거리(밀 때와 당길 때 윗랙 자리의 차, 행정 평균)"""
    t = te_runs()["놀음 없음"]
    return sum(b - a for a, b in zip(t["right"], t["left"])) / len(t["right"])


LOST = lost_motion()


# ═════════════════ 안내 글 ═════════════════
GUIDE = dict(
    principle="랙은 곧은 막대에 톱니가 줄지어 난 것이고, 피니언은 랙과 맞물리는 작은 톱니바퀴예요. "
              "피니언이 아래의 고정 랙(움직이지 않는 랙)과 위의 윗랙 사이에 끼어 두 랙에 함께 물려 있어요. "
              "피니언 가운데의 굴대는 막대(엔진 속 피스톤에 달린 막대처럼 곧게 오가는 막대)에 붙어 있어요. "
              "막대를 밀면 피니언은 고정 랙 위를 바퀴처럼 굴러가요. 구르는 바퀴의 꼭대기는 가운데보다 두 배 빨리 가니까, "
              "꼭대기에 물린 윗랙은 막대가 간 거리의 두 배를 가요. 막대의 행정(한 번 오가는 거리) 25 mm 가 윗랙에서는 50 mm 가 돼요.",
    steps=[
        "꼬치를 표대로 잘라요. 20 mm 1개, 25 mm 4개, 40 mm 1개예요. 자른 끝은 사포로 매끈하게 다듬어요. 무대는 똑바로 세워요.",
        "막대를 굴대가 앞으로, 굴대가 오른쪽에 오게 들고 뒤판에 대요. 막대의 긴 홈이 C6 과 I6 구멍 위를 지나게 맞춰요. "
        "C6 구멍에 20 mm 꼬치를 막대 홈을 지나 앞에서 꽂고, 앞 끝에 얇은 고리를 끼워요.",
        "받침대(이가 난 고정 랙)를 이가 위로 오게 들고, 위쪽 팔이 막대 앞을 덮게 뒤판에 대요. 팔 구멍과 막대 홈을 지나 I6 에 25 mm 꼬치를 꽂고, "
        "받침대 오른쪽 아래 구멍으로 P3 에 25 mm 꼬치를 꽂아요. 받침대는 움직이지 않아요.",
        "L9 와 P9 구멍에 25 mm 꼬치를 앞에서 꽂아요. 윗랙을 꿸 꼬치예요.",
        "막대를 왼쪽 끝까지 밀어 두어요. 윗랙을 이가 아래로, 미는 혹(손으로 미는 작은 돌기)이 위로 오게 들고 가로 홈을 L9·P9 꼬치에 끼워 뒤판까지 밀어요. "
        "그다음 윗랙을 왼쪽 끝까지(홈 끝이 꼬치에 닿을 때까지) 밀어 두어요. 혹 꼭대기의 맞춤 홈이 K 줄(K 글자가 붙은 세로 구멍 줄)보다 조금 왼쪽에 와요.",
        "피니언을 넓은 앞 테가 앞으로 오게 굴대에 끼워요. 피니언을 조금씩 돌리며 아래 받침대의 이와 위 윗랙의 이에 함께 맞물리게 밀어 넣어요. "
        "잘 안 들어가면 윗랙을 오른쪽으로 아주 조금(이 한 칸 간격의 절반보다 적게) 밀어요. 다 들어가면 맞춤 홈이 K 줄 바로 위에 와요. 굴대 끝에 얇은 고리를 끝까지 밀어 끼워요.",
        "막대의 손잡이 구멍에 40 mm 꼬치를 끝까지 꽂아요. 이것이 손잡이예요.",
        "손잡이를 잡고 막대를 오른쪽 끝까지 밀었다가 왼쪽 끝까지 당겨 봐요. 막대는 25 mm, 윗랙은 50 mm 를 가요. "
        f"방향을 바꾸는 순간 윗랙이 {LOST:.1f} mm 쯤 늦게 따라와요(이와 이 사이 틈 때문이에요). 윗랙을 손으로 밀 때는 위쪽 혹을 밀어요. "
        "끝을 비스듬히 밀면 홈이 꼬치에 걸려 멈출 수 있어요.",
    ],
    ask=["손잡이를 10 mm 밀면 윗랙은 몇 mm 갈까요? 피니언의 가운데, 꼭대기, 바닥(고정 랙에 닿은 곳)은 각각 얼마나 빨리 갈까요?",
         "아래 랙이 고정되어 있지 않고 함께 움직일 수 있다면 윗랙은 얼마나 갈까요? 고정 랙이 하는 일은 무엇일까요?"],
    simplify=[],
    note="받침대는 이가 난 앞면을, 피니언은 넓은 앞 테를, 막대는 뒷면을, 윗랙은 넓은 면을 바닥에 놓고 뽑아요(모두 받침 없음). "
         "채움(속을 채우는 정도) 20퍼센트 이상, 바깥 벽 3겹으로 해요. 꼬치 굵기가 가게마다 달라서, 먼저 시험 조각으로 구멍을 골라요. "
         "막대와 윗랙은 꼬치를 따라 가볍게 미끄러져야 해요. 뻑뻑하면 홈 안쪽을 사포로 다듬어요.",
)
GUIDE["simplify"] = [
    "모델은 왼쪽의 크랭크(축에 붙어 도는 팔)가 연결봉(두 부품을 잇는 막대)으로 피니언 굴대를 밀어요. 책 그림(판화)에는 크랭크가 없고 연결봉 왼쪽 끝을 끊어 그렸어요. "
    "여기서는 원문이 말하는 「피스톤 막대」를 그대로 만들어, 피니언 굴대를 단 곧은 막대를 손잡이로 밀고 당겨요. "
    "크랭크를 살리려면 손잡이 꼬치가 연결봉 앞으로 나와야 하는데, 연결봉은 크랭크가 한 바퀴 도는 동안 크랭크 축 둘레를 빙 둘러 쓸고 지나가요. "
    f"그래서 연결봉에 부딪치지 않는 손잡이 자리는 크랭크 핀(크랭크 끝에 박힌 핀) 위뿐이고, 손잡이가 축에서 {M_CRANK:g} mm 라 필요한 18 mm 에 모자라요. "
    f"크랭크를 18 mm 로 키우면 막대 행정이 36 mm, 윗랙이 72 mm 로 모델({M_STROKE_P:g}·{M_STROKE_R:g} mm)과 달라져요. "
    "게다가 크랭크 원판과 연결봉 2개, 꼬치 1개, 고리 1개 이상이 더 필요해서 뺐어요. 막대의 행정은 모델과 같은 25 mm 예요(홈 양 끝이 멈춤).",
    "모델은 피니언 굴대 뒤의 블록(미끄러져 가는 작은 덩이)이 뒤판 레일 홈(길을 잡아 주는 홈)을 따라가게 해요. 여기서는 굴대가 막대와 한 몸이고, 막대의 긴 홈이 C6·I6 꼬치를 따라 곧게 가요.",
    "모델의 윗랙은 위의 안내봉에 걸이 둘로 매달려요. 여기서는 윗랙 몸에 가로 홈을 내어 L9·P9 꼬치에 꿰고, 피니언의 넓은 앞 테가 윗랙 앞을 덮어 "
    "빠지지 않게 해요(윗랙에는 고리가 필요 없어요). 손으로 밀 수 있게 위쪽에 작은 혹을 달고, 혹 꼭대기에 맞춤 홈을 냈어요.",
    f"피니언 행정의 가운데를 모델 자리(가로 {M_PX:g} mm, 높이 {M_YP:g} mm)에서 오른쪽으로 {PX - M_PX:g} mm, 위로 {PY - M_YP:g} mm 옮겼어요. "
    "막대를 구멍 줄 6 에 맞추고, 윗랙이 어디로 가도 뒤판 안에 들게 하려고요.",
    f"두 랙 사이를 피니언 지름보다 {2 * GAP:g} mm(한쪽 {GAP:g} mm) 넓게 했어요. 꼬치와 홈의 틈, 막대 기울기, 굴대와 피니언 구멍의 틈 때문에 "
    f"피니언이 위아래로 {P_DY:.1f} mm 쯤 비켜도 이가 끼지 않게 하려고요(이를 조금 얇게 깎아 두어서 한쪽 틈보다 조금 더 비켜도 괜찮아요). "
    f"그래서 방향을 바꿀 때 윗랙이 {LOST:.1f} mm 쯤 늦게 따라와요. 이 늦음은 입체를 움직여 잰 값이라 두 랙 사이 틈과는 다른 값이에요.",
    f"랙 이의 높이(이가 맞물리는 기준선인 피치선에서 이끝까지)를 모델의 {MOD:g} mm 보다 조금 높은 {HA_R:g} mm 로 했어요. "
    "피니언이 위아래로 비켜도 언제나 이 한 쌍 이상이 물려 있게 하려고요. 이가 14개뿐인 작은 피니언은 이뿌리(이가 시작되는 오목한 밑부분)가 오목하게 깎여야 랙 이끝이 긁지 않아요. "
    "그래서 피니언은 랙 모양 공구로 굴려 깎은 것과 같은 모양 그대로 만들었어요.",
    "모델의 받침대는 바닥에 서지만, 여기서는 꼬치 둘로 뒤판에 붙이고 위쪽 팔이 막대를 앞에서 덮어 빠지지 않게 해요. 판화처럼 무게를 줄이려고 구멍(창) 3개를 냈어요.",
]


# ═════════════════ 그림 ═════════════════
def draw():
    C_ = K.D.C
    s_v = 0.4 * S
    f = K.Fig(1500, 900)
    f.at(750, 700, 3.8)
    f.text(20, 28, f"{NO:03d} 행정을 두 배로 늘리기 조립 — 뒤판 정면도(막대를 조금 오른쪽으로 민 자세)", "h", "start", px=True)
    f.board(cols=("A", "U"), rows=(1, 12))
    f.path(rack_at(-S), "none", C_["part_s"], 1.0, 1.0, "5 3")
    f.path(rack_at(S), "none", C_["part_s"], 1.0, 1.0, "2 3")
    f.printed(bar_plan_at(s_v), 0.85, hatch="hp2")
    f.printed(bed_front_plan(), 0.9)
    f.printed(rack_at(s_v), 0.9)
    f.printed(affinity.translate(affinity.rotate(pinion_plan(), phi_of(s_v), origin=(0, 0)), PX + s_v, PY), 0.95, hatch="hp2")
    f.path(circ(FL_R, (PX + s_v, PY)), "none", C_["part_s"], 1.0, 1.0, "4 2")
    for h, p in zip(GUIDE_H, GUIDE_P):
        f.skewer_end(*p, name=h, dy=-11)
    f.skewer_end(*BED_P, name=BED_H, dy=-11)
    for h, p in zip(RACK_H, RACK_P):
        f.skewer_end(*p, name=h, dy=10)
    f.skewer_end(*handle_xy(s_v), name="")
    f.path(circ(SP_R, (PX + s_v, PY)), "#fde68a", C_["part_s"], 1.0)
    # 움직임 화살표: 막대 25, 윗랙 50
    f.line(PX - S, 22, PX + S, 22, "arr", True, True)
    f.text(PX, 13.5, "피니언 가운데(막대) 25 mm", "s")
    f.line(PX - 2 * S, 119, PX + 2 * S, 119, "arr", True, True)
    f.text(PX, 123, "윗랙 50 mm", "s")
    hx = handle_xy(s_v)
    LX, RX = -124.0, 124.0
    f.label(hx[0] - 2.5, hx[1] + 1.5, LX, 100, "손잡이 꼬치(밀고 당겨요)", "end")
    f.label(-70.0, PY - 4.5, LX, 52, "막대(피니언 굴대와 한 몸)", "end")
    f.label(rack_x(-S) - R_HL + 2, 104, LX, 128, "점선 = 윗랙의 양 끝 자리", "end")
    f.label(-20, ARM[3] - 1, LX, 76, "받침대 팔(막대를 앞에서 덮음)", "end")
    f.label(PX + s_v + 14, PY - 10, RX, 66, "피니언(이 14개)", "start")
    f.label(PX + s_v + FL_R * 0.8, PY + FL_R * 0.6, RX, 84, "점선 원 = 피니언 앞 테(윗랙 앞을 덮음)", "start")
    f.label(rack_x(s_v) + 35, R_TOP - 2, RX, 104, "윗랙(이 10개)", "start")
    f.label(rack_x(s_v) + TAB[2] - 1, TAB_TOP - 1, RX, 128, "미는 혹(꼭대기에 맞춤 홈)", "start")
    f.label(66, Y_FX - 10, RX, 36, "받침대(고정 랙 이 10개)", "start")
    K.notes(f, 740, [
        "● 파란 글자 = 꼬치를 꽂는 구멍. 주황 빗금 = 출력 부품(막대는 뒤판 쪽, 받침대 팔은 막대 앞, 피니언·윗랙은 받침대 이와 같은 층).",
        f"● 막대를 끝에서 끝까지 {2 * S:g} mm 밀면 피니언이 고정 랙 위를 굴러 윗랙이 {4 * S:g} mm 를 가요(정확히 두 배).",
        "● 막대의 긴 홈이 C6·I6 꼬치를 따라 곧게 가고, 홈 양 끝이 꼬치에 닿는 곳이 멈춤이에요. 윗랙 홈은 L9·P9 를 따라가요(끝에 1.5 mm 여유).",
        "● 조립할 때는 막대와 윗랙을 둘 다 왼쪽 끝까지 밀어 두고 피니언을 끼워요. 그러면 윗랙이 맞는 이에 물리고, 혹의 맞춤 홈이 K 줄 위에 와요.",
        "● 윗랙은 고리 없이 피니언의 넓은 앞 테가 앞에서 덮어 잡아요. 고리는 C6 과 피니언 굴대 끝에만 끼워요.",
    ])
    a1 = f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 행정을 두 배로 늘리기 조립 그림")

    # ───── 부품 그림 ─────
    g = K.Fig(1100, 900)
    g.text(20, 28, f"{NO:03d} 부품 — 출력 4가지 + 꼬치 자르기 표", "h", "start", px=True)
    # 받침대
    g.at(330, 230, 3.0)
    bp = affinity.translate(bed_front_plan(), -PX, -Y_FX)
    g.printed(bp, 1.0)
    bb = bp.bounds
    g.dimension(bb[0], bb[1] - 6, bb[2], bb[1] - 6, f"{bb[2] - bb[0]:.0f}", (0, 15))
    g.text((bb[0] + bb[2]) / 2, bb[3] + 5, f"받침대 1개(두께 {Z_BED[1] - Z_BED[0]:g}, 이 {NR}개, 이 사이 간격 {PITCH:.2f})", "s")
    # 윗랙
    g.at(330, 450, 3.0)
    rp_ = affinity.translate(rack_plan(), 0.0, -Y_UP)
    g.printed(rp_, 1.0)
    rb = rp_.bounds
    g.dimension(rb[0], rb[3] + 5, rb[2], rb[3] + 5, f"{rb[2] - rb[0]:.0f}", (0, -8))
    g.text(0, rb[1] - 9, f"윗랙 1개(두께 {Z_RACK[1] - Z_RACK[0]:g}, 이 {NR}개, 미는 혹과 맞춤 홈은 가운데에서 왼쪽으로 {-MARK_X:g})", "s")
    # 막대
    g.at(560, 630, 3.0)
    bpl = unary_union([bar_plan(), circ(BOSS_R, (HANDLE_X, 0.0))]).difference(K.fit_hole(HANDLE_X, 0.0))
    g.printed(bpl, 1.0, hatch="hp2")
    g.path(circ(SP_R), "#fde68a", C_["part_s"], 1.2)
    g.dimension(BAR_X0, -11, BAR_X1, -11, f"{BAR_X1 - BAR_X0:.0f}", (0, 15))
    g.text(-60, 11, f"막대 1개(두께 {Z_BAR[1] - Z_BAR[0]:g}, 굴대 지름 {2 * SP_R:g} 높이 {Z_SP[1] - Z_BAR[1]:.1f}, 손잡이 돋을)", "s")
    # 피니언
    g.at(880, 300, 4.5)
    g.printed(flange_plan(), 0.5)
    g.printed(pinion_plan(), 1.0, hatch="hp2")
    g.path(circ(RP), "none", C_["dim"], 0.8, 1.0, "3 3")
    g.dimension(-FL_R, -FL_R - 4, FL_R, -FL_R - 4, f"앞 테 {2 * FL_R:g}", (0, 15))
    g.text(0, FL_R + 7.5, f"피니언 1개(이 {ZP}개, 이 두께 {Z_PIN[1] - Z_PIN[0]:g} + 앞 테 {Z_FL[1] - Z_FL[0]:g})", "s")
    g.text(0, FL_R + 3, f"점선 = 피치원 지름 {2 * RP:g}, 이끝 지름 {2 * RA:g}", "s")
    y0 = 740
    g.text(20, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 길이 mm)", "t", "start", px=True)
    rows = [f"{s['len']} mm {s['count']}개 — {s['use']}" + (f"  ({', '.join(s['at'])})" if s["at"] else "") for s in SKEWERS]
    K.notes(g, y0 + 22, rows)
    K.notes(g, y0 + 22 + 18 * len(rows) + 6, [f"멈춤 고리: 얇은 것(2 mm) {RINGS[2]}개 (공용 부품 000-ring2). C6 과 피니언 굴대 끝에 하나씩."])
    a2 = g.save(f"{NO:03d}-parts.svg", f"{NO:03d} 행정을 두 배로 늘리기 부품 그림")
    return [a1, a2, draw_steps()]


def _pin_plan(s):
    return affinity.translate(affinity.rotate(pinion_plan(), phi_of(s), origin=(0, 0)), PX + s, PY)


def draw_steps():
    s0 = -S
    bar0, bed0, pin0, rk0 = bar_plan_at(s0), bed_front_plan(), _pin_plan(s0), rack_at(s0)
    rk_l = rack_at(s0, -R_MARGIN)                        # 왼쪽 끝까지 민 윗랙(홈 끝이 꼬치에 닿음)
    base = [("뒤판", K.BOARD_T, "board")]
    steps = [
        dict(cap="꼬치를 잘라요: 20 mm 1개, 25 mm 4개, 40 mm 1개. 무대는 똑바로 세워요."),
        dict(cap="막대를 굴대가 오른쪽 앞에 오게 뒤판에 대고, C6 에 20 mm 꼬치와 고리.", sk=[GUIDE_H[0]], new=[bar0],
             stack=base + [("막대", Z_BAR[1], "new"), ("", Z_RING_C[0] - Z_BAR[1], "gap"), ("고리", 2, "ring")], stack_title="C6 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap="받침대의 팔이 막대를 덮게 대고, I6·P3 에 25 mm 꼬치.", sk=[GUIDE_H[1], BED_H], new=[bed0], old=[bar0], sk_old=[GUIDE_H[0]],
             stack=base + [("막대", Z_BAR[1], "old"), ("", Z_ARM[0] - Z_BAR[1], "gap"), ("팔", Z_BED[1] - Z_ARM[0], "new")], stack_title="I6 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap="L9·P9 에 25 mm 꼬치.", sk=list(RACK_H), old=[bar0, bed0], sk_old=[GUIDE_H[0], GUIDE_H[1], BED_H]),
        dict(cap="막대를 왼쪽 끝에 두고, 윗랙을 L9·P9 에 끼워 왼쪽 끝까지 밀어 두어요.", new=[rk_l], old=[bar0, bed0],
             sk_old=[GUIDE_H[0], GUIDE_H[1], BED_H] + list(RACK_H)),
        dict(cap="피니언을 앞 테가 앞으로 오게 끼워 두 랙에 맞물리고, 굴대 끝에 고리. 맞춤 홈이 K 줄 위.", new=[pin0], old=[bar0, bed0, rk0],
             sk_old=[GUIDE_H[0], GUIDE_H[1], BED_H] + list(RACK_H), text=[(0.0, TAB_TOP + 4.5, "K 줄")]),
        dict(cap="손잡이 구멍에 40 mm 꼬치를 끝까지 꽂아요.", old=[bar0, bed0, pin0, rk0],
             sk_old=[GUIDE_H[0], GUIDE_H[1], BED_H] + list(RACK_H), text=[(handle_xy(s0)[0], PY + 9, "손잡이")]),
        dict(cap="막대를 25 mm 밀면 윗랙이 50 mm 가요.", old=[bar_plan_at(S), bed0, _pin_plan(S), rack_at(S)],
             sk_old=[GUIDE_H[0], GUIDE_H[1], BED_H] + list(RACK_H), arrows=[(PX - S, 26, PX + S, 26), (PX - 2 * S, 119, PX + 2 * S, 119)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 행정을 두 배로 늘리기 — 만드는 순서", steps,
                        cols=("A", "U"), rows=(1, 12), per_row=4, pw=280,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


# ═════════════════ 검사 ═════════════════
def _hole_r(m, z, xy):
    sec = K.D.man_slice(m, z)
    return Point(*xy).distance(sec.boundary) if sec.contains(Point(*xy)) is False else 0.0


def _count(g):
    return len(getattr(g, "geoms", [g])) if not g.is_empty else 0


def check():
    rows = []
    # 1 자리
    names = [K.name_of(*K.hole(h)) for h in GUIDE_H + (BED_H,) + RACK_H]
    rows.append(K.row("꼬치 자리가 모두 뒤판 구멍 위, 막대 안내 꼬치 둘이 피니언 굴대와 같은 높이", all(names) and all(abs(p[1] - PY) < 1e-9 for p in GUIDE_P),
                      f"막대 안내 {GUIDE_H[0]}·{GUIDE_H[1]}(높이 {PY:g}, {GUIDE_P[1][0] - GUIDE_P[0][0]:g} mm 떨어짐), 받침대 {GUIDE_H[1]}·{BED_H}, 윗랙 안내 {RACK_H[0]}·{RACK_H[1]}"
                      f"({RACK_P[1][0] - RACK_P[0][0]:g} mm 떨어짐). 피니언 행정 가운데는 모델 자리에서 {math.dist((PX, PY), (M_PX, M_YP)):.1f} mm 옮김"))
    # 2 잇수·모듈(실제 윤곽을 세어 봄)
    n_p = _count(pinion_plan().intersection(circ(RA + 1, n=256).difference(circ(RP + 0.3, n=256))))
    n_f = _count(bed_back_plan().intersection(box(PX - NR / 2 * PITCH, Y_FX + 0.3, PX + NR / 2 * PITCH, Y_FX + HA_R + 1)))
    n_u = _count(rack_plan().intersection(box(-200, Y_UP - HA_R - 1, 200, Y_UP - 0.3)))
    tips = sorted(Point(0, 0).distance(Point(c)) for c in pinion_outline().exterior.coords)
    rows.append(K.row("잇수·모듈이 원본과 같음(피니언 14, 두 랙 10, 모듈 2.5)", n_p == M_ZP and n_f == M_ZR and n_u == M_ZR and abs(MOD - M_MOD) < 1e-9,
                      f"윤곽을 잘라 센 이: 피니언 {n_p}, 고정 랙 {n_f}, 윗랙 {n_u}. 피니언 이끝 지름 {2 * tips[-1]:.2f}(모듈 {MOD:g} 이면 {2 * RA:g}), 랙 이 간격 {PITCH:.3f}"))
    # 3 정확히 두 배
    ratio, dev, run = ratio_stats()
    r3 = [rack_range_3d(s) for s in (-S, 0.0, S)]
    mids3 = [(a + b) / 2 for a, b in r3]
    rec0 = mesh_runs()["놀음 없음"]
    mids2 = [rec0[0]["mid"], rec0[len(rec0) // 2]["mid"], rec0[-1]["mid"]]
    ratio3 = ((rack_x(S) + mids3[2]) - (rack_x(-S) + mids3[0])) / (2 * S)
    ok3 = abs(ratio - 2.0) < 0.005 and abs(ratio3 - 2.0) < 0.01 and dev < 0.05 and max(abs(a - b) for a, b in zip(mids2, mids3)) < 0.05
    rows.append(K.row("정확히 두 배: 막대를 끝에서 끝까지 밀 때 윗랙이 간 거리 ÷ 막대가 간 거리 = 2(실제 윤곽·입체로 잼)", ok3,
                      f"막대 자리마다(1 mm 씩) 피니언을 고정 랙에서 노는 각 안에서 돌려 보고, 윗랙이 피니언에 닿지 않고 갈 수 있는 범위의 가운데를 잼. "
                      f"막대 {2 * S:g} mm 에 윗랙 {run:.3f} mm, 비 {ratio:.4f}(평면 윤곽). 이론 자리 2s 와 가장 크게 어긋남 {dev:.3f} mm. "
                      f"입체로 다시 잰 윗랙 가운데(막대 왼쪽 끝·가운데·오른쪽 끝) {', '.join(f'{m:+.3f}' for m in mids3)}, 비 {ratio3:.4f}"))
    # 4 축 사이 틈: 놀음 포함 행정 전체에서 끼지 않음
    mr = mesh_runs()
    jams = [f"{nm} 막대 {r['s']:+.1f}: {r['jam']}" for nm, rec in mr.items() for r in rec if "jam" in r]
    arcs = [r["arc"][1] - r["arc"][0] for rec in mr.values() for r in rec if "arc" in r]
    floats = {nm: max(r["hi"] - r["lo"] for r in rec if "lo" in r) for nm, rec in mr.items() if any("lo" in r for r in rec)}
    fmin = {nm: min(r["hi"] - r["lo"] for r in rec if "lo" in r) for nm, rec in mr.items() if any("lo" in r for r in rec)}
    rows.append(K.row(f"피니언이 두 랙 사이에서 끼지 않음: 피니언 가운데가 위아래로 {P_DY:.2f} mm, 윗랙이 {CL:g} mm 비켜도 행정 전체(1 mm 씩)에서 돌 틈이 있음", not jams and min(arcs) > 0.2,
                      ("; ".join(jams[:4]) + ". ") if jams else
                      f"두 랙 피치선 사이 {Y_UP - Y_FX:g}(피니언 피치 지름 {2 * RP:g} + 한쪽 {GAP:g}), 피니언 이 두께에서 {BL_P:g}, 랙 이에서 {BL_R:g} 뺌. "
                      f"놀음 {len(PLAY)}가지(막대가 홈 틈 안에서 기울고 피니언이 굴대 둘레 틈만큼 비킴 {P_DY:.2f}: 홈 한쪽 {CL:g} + 막대 기울기 + 구멍 {HOLE_P - SP_R:g}) × 막대 {len(S_GRID)}자리: "
                      f"피니언이 고정 랙에서 노는 각 가장 작을 때 {min(arcs):.2f}도, 윗랙이 노는 폭 "
                      + ", ".join(f"{nm.split('(')[0]} {fmin[nm]:.2f}~{floats[nm]:.2f} mm" for nm in floats)))
    # 4b 물림률·고르게 물림
    crs = {nm: contact_ratio(dyp, dyr) for nm, dyp, dyr in PLAY}
    crmin = min(min(v) for v in crs.values())
    te = te_runs()
    te_bad = [nm for nm, t in te.items() if t["bad"]]
    te_pp = max(max(max(t[k]) - min(t[k]) for k in ("right", "left")) for t in te.values() if not t["bad"])
    lost = [sum(b - a for a, b in zip(t["right"], t["left"])) / len(t["right"]) for t in te.values() if not t["bad"]]
    ok4b = crmin >= 1.1 and not te_bad and te_pp < 0.05
    rows.append(K.row("늘 이 한 쌍 이상 물림: 물림률 1.1 이상(놀음 다섯 가지 모두), 막대를 밀 때·당길 때 윗랙이 행정 내내 고르게 따라옴(실제 윤곽)", ok4b,
                      "물림률(고정 랙 쪽, 윗랙 쪽): " + "; ".join(f"{nm.split('(')[0]} {a:.2f}, {b:.2f}" for nm, (a, b) in crs.items())
                      + f". 피니언 이끝 반지름·두 랙 이끝 선을 윤곽에서 재고, 랙 이끝이 이뿌리 오목한 곳까지 들어가면 거기까지만 셈. "
                      + (f"끼어서 못 잰 놀음: {', '.join(te_bad)}. " if te_bad else "")
                      + f"막대 자리 0.5 mm 씩 피니언을 고정 랙에 붙이고 윗랙을 피니언에 붙여 잰 윗랙 자리(이론 두 배 자리 기준)의 오르내림 가장 큰 것 {te_pp:.3f} mm "
                      f"(물림이 끊기면 이 사이 간격만큼 계단이 생겨요). 밀다가 당길 때 윗랙이 늦는 거리 {min(lost):.2f}~{max(lost):.2f} mm"))
    # 5 겹침
    bad, worst, n, ns = overlaps()
    rows.append(K.row(f"입체로 움직여 겹침 0({ns} 자세: 행정 11곳 + 놀음 자세), 부품 쌍마다 따로", not bad,
                      "; ".join(bad[:5]) if bad else f"{n}쌍 재어 겹친 부피 최대 {worst:.4f} 세제곱 mm(막대·피니언(앞 테 포함)·굴대 고리·윗랙·손잡이 꼬치 대 받침대·꼬치 다섯·C6 고리·뒤판·바닥판, 놀음 자세는 피니언과 두 랙)"))
    # 6 멈춤
    b_lo, b_hi = bar_stop(-1), bar_stop(1)
    r_hi, r_lo = rack_stop(1), rack_stop(-1)
    flo = max(floats.values())
    ok6 = b_lo is not None and b_hi is not None and abs(b_hi - S) < 0.1 and abs(-b_lo - S) < 0.1 and r_hi is not None and r_lo is not None \
        and r_hi - 2 * S > flo / 2 + 0.5 and r_lo - 2 * S > flo / 2 + 0.5
    rows.append(K.row("양 끝 멈춤: 막대 홈 끝이 C6·I6 꼬치에 닿아 막대 행정이 25, 윗랙 홈 끝은 그보다 넉넉히 바깥(입체를 밀어 봄)", ok6,
                      f"막대를 끝 너머로 0.02 mm 씩 밀면 {b_lo:+.2f} 와 {b_hi:+.2f} 에서 꼬치에 닿음(행정 {b_hi - b_lo:.2f}, 모델 {M_STROKE_P:g}). "
                      f"윗랙만 밀면 가운데에서 {-r_lo:.2f}·{r_hi:.2f} mm 에서 닿음 — 막대 멈춤 때 윗랙 자리 {2 * S:g} 보다 {min(r_hi, r_lo) - 2 * S:.2f} mm 바깥이라 "
                      f"이 사이 틈으로 노는 폭(반 {flo / 2:.2f})이 있어도 윗랙 홈은 닿지 않아요"))
    # 7 뒤판 안·길이
    ext = []
    for xr in (rack_x(-S) - (r_lo - 2 * S), rack_x(S) + (r_hi - 2 * S)):
        bb = affinity.translate(rack_plan(), xr, 0.0).bounds
        ext += [bb[0], bb[2]]
    bx = [bar_plan_at(-S).bounds[0], bar_plan_at(S).bounds[2]]
    lens = {}
    for p in PARTS:
        b = p["make"]().bounding_box()
        lens[p["file"][4:-4]] = max(b[3] - b[0], b[4] - b[1])
    ok7 = min(ext + bx) >= K.BOARD_X[0] and max(ext + bx) <= K.BOARD_X[1] and max(lens.values()) <= 180 and TAB_TOP <= K.BOARD_Y[1] and BED_Y0 - K.BASE_TOP >= 5
    rows.append(K.row("뒤판 안: 윗랙이 홈 끝까지 가도(모든 자세) 뒤판 폭 안, 출력 부품 길이 180 mm 이하", ok7,
                      f"윗랙 왼쪽 끝 가장 멀리 {min(ext):.1f}, 오른쪽 끝 {max(ext):.1f}; 막대 {min(bx):.1f}~{max(bx):.1f}(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}). "
                      f"부품 길이 " + ", ".join(f"{k} {v:.0f}" for k, v in lens.items()) + f" mm. 받침대 아래 끝은 바닥판 위 {BED_Y0 - K.BASE_TOP:g} mm"))
    # 8 끼임(안내)
    jx, wx = bar_jam_xy()
    jz, wz = bar_jam_xz()
    jr, wr = rack_jam()
    jt, wt_ = rack_hand_jam("혹")
    je, we = rack_hand_jam("끝")
    ang = end_push_angle()
    ok8 = jx >= LOCK_MIN and jz >= LOCK_MIN and jr >= LOCK_MIN and jt >= LOCK_MIN
    rows.append(K.row(f"막대·윗랙이 안내에서 기울어 끼지 않음: 잠기기 시작하는 마찰 계수가 {LOCK_MIN:g}(마찰 0.5 의 1.4배) 이상", ok8,
                      f"힘의 평형을 풀어 풀이가 없어지는 마찰 계수를 찾았어요(1.5 까지 안 잠기면 1.5). "
                      f"막대 앞에서 본 평면: 손잡이 힘이 막대에서 {HAND_TILT:g}도까지 기울어도(손잡이가 두 안내 꼬치 사이) {jx:.2f}; "
                      f"막대 옆에서 본 평면: 손잡이 꼬치 끝(뒤판 앞 {SK_HAN[2]:g})을 앞뒤로 {HAND_TILT:g}도까지 기울여 밀어 막대가 뒤판과 앞 막음(C6 고리·받침대 팔) 사이에서 기울 때 {jz:.2f}"
                      f"(막대 {wz[0]:+.1f}, {'오른쪽' if wz[1] > 0 else '왼쪽'}으로 밀 때); "
                      f"윗랙: 피니언이 이 면에 수직으로(옆 + 위로 {ALPHA:g}도) 밀 때 L9·P9 홈에서 {jr:.2f}; "
                      f"윗랙을 손으로 위쪽 미는 혹에서 {HAND_TILT:g}도까지 기울여 밀 때(혹 높이 세 곳, 막대 다섯 자리) {jt:.2f}. "
                      f"참고: 윗랙 끝면을 {HAND_TILT:g}도 기울여 밀면 {je:.2f} 에서 잠겨요(혹과 달리 꼬치 둘 바깥으로 멀리 나와서). "
                      f"마찰 0.5 에서 끝면을 밀어도 안 잠기려면 손 힘이 {ang:.1f}도 안으로 곧아야 해서, 학생 글에 혹을 밀라고 적었어요"))
    # 9 응력
    ls = layer_stress()
    ts, tw, tw2 = tooth_stress()
    t_end = ls.pop("_홈 끝 살 두께")
    ok9 = all(v < 10.0 for v in ls.values()) and all(v < 10.0 for v in ts.values())
    rows.append(K.row("억지로 밀 때 힘이 지나가는 길: 세워 뽑은 굴대·돋을과 이뿌리 응력이 10 아래(단위 N/제곱 mm)", ok9,
                      ", ".join(f"{k} {v:.1f}" for k, v in ls.items()) + ", "
                      + ", ".join(f"{k}(10 을 이끝에) {v:.1f}" for k, v in ts.items())
                      + f". 길: 손잡이 꼬치, 손잡이 돋을, 막대, 홈 끝, C6·I6 꼬치 / 윗랙, 윗랙 이, 피니언 이, 피니언 굴대(꼭대기 힘의 두 배), 막대, 홈 끝, 꼬치. "
                        f"굴대는 지름 {2 * SP_R:g}, 실제 입체를 0.25 mm 마다 잘라 셈. 이뿌리 두께(윤곽을 잘라 잼) 피니언 {tw:.2f}, 랙 {tw2:.2f}. "
                        f"홈 끝이 꼬치를 누르는 넓이 {K.SKEWER_D * (Z_BAR[1] - Z_BAR[0]):.0f} 제곱 mm 라 10 이면 {PUSH_N / (K.SKEWER_D * (Z_BAR[1] - Z_BAR[0])):.2f}. "
                        f"멈춤에서 억지로 10 을 밀 때 가장 얇은 홈 끝 살(막대 왼쪽 끝) 두께 {t_end:.1f} 를 홈 너비 {K.TURN_D:g} 들보로 셈. "
                        f"윗랙을 한 이 어긋나게 끼워 윗랙 홈 끝이 먼저 닿아도 힘은 같은 이·굴대 길로 가요"))
    # 10 손잡이·손가락 자리
    gap = 9e9
    for s in (-S, -S / 2, 0.0, S / 2, S):
        hx, hy = handle_xy(s)
        fing = _cyl(FINGER_R, SK_HAN[2] - FINGER_L, SK_HAN[2], hx, hy, 48)
        others = [m for nm, m in movers(s) if nm not in ("막대", "손잡이 꼬치")] + [m for nm, m in statics()]
        for o in others:
            gap = min(gap, fing.min_gap(o, 20.0))
    engage = Z_BOSS[1] - Z_HH
    floor = Z_HH - Z_BAR[0]
    ok10 = gap >= 12 and engage >= 8 and SK_HAN[2] <= 60 and floor >= 1.0
    rows.append(K.row("손잡이: 손가락 자리(지름 16 원기둥이 꼬치 앞 15 mm 를 감쌈)가 다른 부품·뒤판·바닥판에서 12 mm 이상, 꼬치 8 mm 이상 물림, 끝이 뒤판 앞 60 이내", ok10,
                      f"막대 다섯 자리에서 손가락 원기둥과 가장 가까운 것까지 {gap:.1f} mm. 손잡이 꼬치는 돋을에 {engage:g} mm 물림, 뒤판 앞 {SK_HAN[1]:g}~{SK_HAN[2]:g} mm, "
                      f"구멍 바닥 살 {floor:g} mm(꼬치가 뒤판 구멍에 빠지지 않음). 손잡이는 두 안내 꼬치 사이"))
    # 11 앞뒤 쌓기
    mesh_w = min(Z_PIN[1], Z_RACK[1], Z_BED[1]) - Z_PIN[0]
    ok11 = (Z_PIN[0] - Z_BAR[1] >= 0.5 and Z_ARM[0] - Z_BAR[1] >= 0.5 and Z_RING_C[0] - Z_BAR[1] >= 0.5 and mesh_w >= 7.5
            and Z_FL[0] - max(Z_RACK[1], Z_BED[1]) >= 0.5 and Z_RING_S[0] - Z_FL[1] >= 0.3 and Z_NECK[1] - Z_RING_S[1] >= 1.0
            and SK_R[2] - Z_RACK[1] >= 1.0 and SK_R[2] < Z_FL[0] + 2.0 and SK_C[2] - Z_RING_C[1] >= 3 and SK_I[2] >= Z_BED[1] and SK_B[2] >= Z_BED[1])
    rows.append(K.row("앞뒤(z) 쌓기: 피니언 이와 두 랙 이가 같은 층, 피니언 앞 테는 두 랙 앞, 막대는 뒤 층에서 받침대 팔·C6 고리에 막힘, 꼬치가 고리·부품 앞으로 나옴", ok11,
                      f"막대 {Z_BAR[0]:g}~{Z_BAR[1]:g} · 받침대 팔 {Z_ARM[0]:g}~{Z_ARM[1]:g} · C6 고리 {Z_RING_C[0]:g}~{Z_RING_C[1]:g}(꼬치 끝 {SK_C[2]:g}) · "
                      f"피니언 이 {Z_PIN[0]:g}~{Z_PIN[1]:g}, 두 랙 {Z_RACK[0]:g}~{Z_RACK[1]:g}·{Z_BED[0]:g}~{Z_BED[1]:g}(물리는 폭 {mesh_w:g}) · "
                      f"앞 테 {Z_FL[0]:g}~{Z_FL[1]:g}(두 랙 앞면과 {Z_FL[0] - Z_RACK[1]:g}) · 굴대 어깨 {Z_SP[1]:g}, 고리 {Z_RING_S[0]:g}~{Z_RING_S[1]:g}, 목 끝 {Z_NECK[1]:g} · "
                      f"L9·P9 꼬치 끝 {SK_R[2]:g}(윗랙 앞면보다 {SK_R[2] - Z_RACK[1]:g} 앞, 앞 테와는 위아래로 떨어짐)"))
    # 11b 윗랙을 고리 없이 잡음
    hold = rack_hold(flo)
    ok11b = hold["min_area"] >= 20.0 and hold["lift"] < Z_RACK[1] - Z_RACK[0] - 4.0 and SK_R[2] - (Z_RACK[0] + hold["lift"]) >= 8.0
    rows.append(K.row("윗랙이 고리 없이 빠지지 않음: 피니언 앞 테가 행정 내내 윗랙 앞면을 덮고, 윗랙이 뒤판과 앞 테 사이에서 비틀려도 꼬치에서 안 빠짐(평면을 잘라 잼)", ok11b,
                      f"막대 {len(hold['s'])}자리 × 윗랙이 노는 양 끝: 앞 테와 윗랙이 앞뒤로 겹치는 넓이 가장 작을 때 {hold['min_area']:.0f} 제곱 mm, 가로 {hold['min_w']:.1f} mm. "
                      f"윗랙 뒤 틈 {Z_RACK[0]:g}, 앞 테 틈 {Z_FL[0] - Z_RACK[1]:g} 안에서 비틀리면 먼 끝이 가장 많이 {hold['lift']:.1f} mm 앞으로 나와도 "
                      f"홈이 L9·P9 꼬치에 {SK_R[2] - (Z_RACK[0] + hold['lift']):.1f} mm 걸려 있어요"))
    # 12 꼬치 길이
    lens_ok = sorted([SK_C[0], SK_I[0], SK_B[0], SK_R[0], SK_R[0], SK_HAN[0]]) == sorted(sum([[s_["len"]] * s_["count"] for s_ in SKEWERS], []))
    ok12 = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and all(abs((z1 - z0) - Ln) < 1e-9 for Ln, z0, z1 in (SK_C, SK_I, SK_B, SK_R, SK_HAN)) \
        and max(SK_C[2], SK_I[2], SK_B[2], SK_R[2]) <= 40 and lens_ok
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상, 뒤판에 꽂는 꼬치는 앞으로 40 mm 이내, 자르기 표와 쓰는 곳이 같음", ok12,
                      f"C6 {SK_C[0]}(앞 {SK_C[2]:g}), I6·P3 {SK_I[0]}(앞 {SK_I[2]:g}), L9·P9 {SK_R[0]}(앞 {SK_R[2]:g}), 손잡이 {SK_HAN[0]}. 모두 {sum(s_['count'] for s_ in SKEWERS)}개"))
    # 13 구멍 크기
    hr = {}
    hr["막대 홈(미끄럼)"] = (_hole_r(bar_asm(), 3.0, (SLOT_C[0] + 1.0, 0.0)), K.TURN_D / 2)
    hr["손잡이 구멍(꼭 낌)"] = (_hole_r(bar_asm(), 10.0, (HANDLE_X, 0.0)), K.FIT_D / 2)
    hr["받침대 I6(꼭 낌)"] = (_hole_r(bed_asm(), 10.0, GUIDE_P[1]), K.FIT_D / 2)
    hr["받침대 P3(꼭 낌)"] = (_hole_r(bed_asm(), 5.0, BED_P), K.FIT_D / 2)
    hr["윗랙 홈(미끄럼)"] = (_hole_r(rack_asm(), 5.0, (0.0, Y_RSLOT)), K.TURN_D / 2)
    ok13 = all(abs(a - b) < 0.06 and a > K.SKEWER_D / 2 for a, b in hr.values())
    sp_d = 2 * (K.D.man_slice(bar_asm(), 12.0).intersection(circ(6.0)).area / math.pi) ** 0.5
    nk_d = 2 * (K.D.man_slice(bar_asm(), 19.0).area / math.pi) ** 0.5
    ph = _hole_r(pinion_asm(), 10.0, (0.0, 0.0))
    hb = _hole_r(bar_asm(), Z_HH - 0.5, (HANDLE_X, 0.0))
    ok13b = abs(ph - SP_R - 0.2) < 0.06 and abs(sp_d - 2 * SP_R) < 0.06 and abs(nk_d - K.SKEWER_D) < 0.06 and K.RING_D > nk_d and hb == 0.0
    rows.append(K.row("꼬치·굴대가 구멍에 들어감(부품을 잘라 잼), 피니언과 굴대 틈 한쪽 0.2, 굴대 끝 목에 고리가 끼움, 손잡이 구멍은 바닥이 막힘", ok13 and ok13b,
                      ", ".join(f"{k} 지름 {2 * a:.2f}" for k, (a, b) in hr.items()) + f" — 꼬치 {K.SKEWER_D:g}; "
                      f"굴대 지름 {sp_d:.2f}, 피니언 구멍 {2 * ph:.2f}, 굴대 목 {nk_d:.2f}(고리 구멍 {K.RING_D:g}), 손잡이 구멍 바닥 막힘 {'예' if hb == 0.0 else '아니오'}"))
    # 14 기울기
    tilt = 2 * (HOLE_P - SP_R) / (Z_FL[1] - Z_PIN[0])
    rim_dz = RA * tilt
    fl_dz = FL_R * tilt
    tilt_r = 2 * CL / (Z_RACK[1] - Z_RACK[0])
    tooth_dz = (Y_RSLOT - (Y_UP - HA_R)) * tilt_r
    tilt_b = 2 * CL / (Z_BAR[1] - Z_BAR[0])
    ok14 = rim_dz < Z_PIN[0] - Z_BAR[1] and fl_dz < Z_FL[0] - Z_RACK[1] and tooth_dz < 1.0 \
        and mesh_w - tooth_dz > 5
    rows.append(K.row("부품이 굴대·꼬치 위에서 틈만큼 기울어도 닿거나 빠지지 않음(구멍 틈 ÷ 받침 길이)", ok14,
                      f"피니언: 받침 길이 {Z_FL[1] - Z_PIN[0]:g}, 기울기 {tilt / DEG:.2f}도 — 이끝이 앞뒤로 {rim_dz:.2f} mm 움직여도 막대와 틈 {Z_PIN[0] - Z_BAR[1]:g} 안, "
                      f"앞 테 가장자리가 {fl_dz:.2f} mm 움직여도 두 랙 앞면과 틈 {Z_FL[0] - Z_RACK[1]:g} 안. "
                      f"윗랙: 홈 틈 ÷ 두께 {tilt_r / DEG:.2f}도 — 이끝이 앞뒤로 {tooth_dz:.2f} mm, 피니언과 물리는 두께는 그대로 {mesh_w - tooth_dz:.1f} 이상. "
                      f"막대: 꼬치 둘에 꿰어 있어 옆으로는 못 기울고, 앞뒤로 {tilt_b / DEG:.1f}도 기울어도 뒤판과 앞 막음(틈 0.5) 사이에 있어요"))
    # 15 살 두께
    walls = {}
    walls["받침대(창·구멍)"] = K.min_wall(bed_back_plan())
    walls["받침대 팔"] = K.min_wall(bed_front_plan())
    walls["막대(홈)"] = K.min_wall(K.D.man_slice(bar_asm(), 3.0))
    walls["손잡이 돋을"] = K.min_wall(K.D.man_slice(bar_asm(), 12.0).intersection(circ(BOSS_R + 0.5, (HANDLE_X, 0.0))))
    walls["피니언(창·구멍)"] = K.min_wall(K.D.man_slice(pinion_asm(), 10.0))
    walls["피니언 앞 테(창·구멍)"] = K.min_wall(K.D.man_slice(pinion_asm(), (Z_FL[0] + Z_FL[1]) / 2))
    walls["윗랙(홈)"] = K.min_wall(rack_plan())
    walls["윗랙 홈 위(맞춤 홈 밑)"] = (TAB_TOP - 2.5) - (Y_RSLOT + SLOT_R)
    walls["막대 굴대 뿌리 둘레"] = END_R - SP_R
    wmin = min(v for v in walls.values() if v is not None)
    rows.append(K.row("살 두께 2 mm 이상(부품을 잘라 잼)", wmin >= K.MIN_WALL - 1e-6, ", ".join(f"{k} {v:.1f}" for k, v in walls.items() if v is not None)))
    # 16 조립 경로
    ap = assembly_paths()
    rows.append(K.row("조립 순서대로 부품을 앞에서 밀어 넣을 때 이미 끼운 것에 막히지 않음(입체 경로)", all(v_ <= 0.01 for _, v_ in ap),
                      "; ".join(f"{nm} {v_:.3f}" for nm, v_ in ap)))
    # 17 맞춤 표시
    mark = rack_x(-S) + MARK_X
    off0 = -(r_lo - 2 * S)                        # 윗랙을 왼쪽 끝까지 민 자리 − 맞는 자리
    early = (2 * S + PITCH - r_hi) / 2            # 한 이 어긋나면 막대가 일찍 멈추는 거리
    ok17 = abs(mark - K.hole("K1")[0]) < 1e-9 and K.name_of(mark, 100.0) == "K9" and abs(off0) < PITCH / 2 / 1.1 and abs(off0) > flo / 2
    rows.append(K.row("조립 맞춤(모양으로): 막대와 윗랙을 왼쪽 끝까지 밀어 두고 피니언을 끼우면 맞는 이 하나에만 물리고, 혹의 맞춤 홈이 K 줄 바로 위", ok17,
                      f"윗랙을 왼쪽 끝까지 밀면 맞는 자리보다 {-off0:.2f} mm 왼쪽(이 반 칸 {PITCH / 2:.2f} 보다 작아서 피니언을 끼우면 오른쪽으로 {-off0:.2f} mm 밀려 맞는 이에 들어가요. "
                      f"한 칸 왼쪽 자리는 홈 끝 너머라 갈 수 없어요). 맞는 자리에서 막대 왼쪽 끝(피니언 가운데 {PX - S:g})일 때 윗랙 가운데 {rack_x(-S):g}, 맞춤 홈 {mark:g}(K 줄). "
                      f"그래도 한 칸 오른쪽에 끼우면 윗랙 홈 끝이 먼저 닿아 막대가 {early:.1f} mm 일찍 멈추지만, 힘은 이·굴대로 가서 부서지지 않아요(응력 검사의 길)"))
    # 18 출력
    rep, ok_ov = [], True
    for p in PARTS:
        tm = K.to_mesh(p["make"]())
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        badf = (nz < -0.72) & (zc > 0.05)
        a = float(ar[badf].sum())
        ok_ov &= a < 1.0
        rep.append(f"{p['file'][4:-4]} {a:.1f}")
    rows.append(K.row("서포트 없이 뽑힘(뽑는 자세에서 바닥이 아닌 곳에 아래를 보는 면이 없음)", ok_ov, "넓이(제곱 mm): " + ", ".join(rep)))
    wt = {p["file"][4:-4]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()), ", ".join(f"{k} {'예' if v else '아니오'}" for k, v in wt.items())))
    sizes = []
    for p in PARTS:
        b = p["make"]().bounding_box()
        sizes.append((p["file"][4:-4], max(b[3] - b[0], b[4] - b[1]), b[2]))
    rows.append(K.row("부품이 256 mm 출력판 안, 바닥 z = 0", all(s_ <= K.BED - 6 and abs(z) < 1e-6 for _, s_, z in sizes), ", ".join(f"{n_} {s_:.0f}" for n_, s_, _ in sizes) + " mm"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    s0 = -S
    st = GUIDE["steps"]
    return dict(
        turn=0,
        view=dict(az=-24, el=14, zoom=0.92),
        steps=[
            dict(text=st[0], add=[]),
            dict(text=st[1],
                 add=[dict(kind="print", file="118-bar.stl", solid=bar_solid(s0)),
                      dict(kind="skewer", len=SK_C[0], at=GUIDE_H[0], solid=_sk(*GUIDE_P[0], SK_C[1], SK_C[2])),
                      dict(kind="ring", t=2, solid=_ring(*GUIDE_P[0], Z_RING_C[0]))]),
            dict(text=st[2],
                 add=[dict(kind="print", file="118-bed.stl", solid=bed_asm()),
                      dict(kind="skewer", len=SK_I[0], at=GUIDE_H[1], solid=_sk(*GUIDE_P[1], SK_I[1], SK_I[2])),
                      dict(kind="skewer", len=SK_B[0], at=BED_H, solid=_sk(*BED_P, SK_B[1], SK_B[2]))]),
            dict(text=st[3],
                 add=[dict(kind="skewer", len=SK_R[0], at=h, solid=_sk(*p, SK_R[1], SK_R[2])) for h, p in zip(RACK_H, RACK_P)]),
            dict(text=st[4],
                 add=[dict(kind="print", file="118-rack.stl", solid=rack_solid(s0))]),
            dict(text=st[5],
                 add=[dict(kind="print", file="118-pinion.stl", solid=pinion_solid(s0)),
                      dict(kind="ring", t=2, solid=spindle_ring(s0))]),
            dict(text=st[6],
                 add=[dict(kind="skewer", len=SK_HAN[0], at="손잡이", solid=handle_skewer(s0))]),
            dict(text=st[7], add=[]),
        ])
