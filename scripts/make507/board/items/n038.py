# 038 일정·변속 기어(처음 이름: 부분 이 기어 변속) — 출력만으로 만들기(구멍판).
# 3D 모델 src/mm507/models/m038.ts, 설계표 docs/mm507-sheets/038.md 「사용자 지적 후 다시 만듦」을 따라요.
#
# 두 기어 모두 둘레가 세 구간이에요(구동 바퀴에서 잰 각):
#   ① 원호 이(맞닿는 반지름 30 = 축 사이 60 의 절반) 약 234.8° — 상대의 원호 이와 물려 1 : 1
#   ② 긴 부채꼴(반지름 45) 약 31.3° — 상대의 짧은 이(반지름 15)와 물려 피동이 3배 빠름
#   ③ 짧은 이(반지름 15) 약 93.9° — 상대의 긴 부채꼴과 물려 피동이 1/3 로 느림
#   45 + 15 = 30 + 30 = 60(축 사이). 세 구간의 이 간격(호 길이)이 같아 한 바퀴에 정확히 한 바퀴.
# 축 사이 60 mm = 모델(1.2 × 50)과 같고 구멍 H8·N8 에 딱 맞아요(위로 2.5 mm 만 옮김).
#
# 구간이 바뀌는 곳: 구동 기어(왼쪽)는 구간마다 인벌류트 이를 놓고, 피동 기어(오른쪽)의 이는 구동 기어를
#   한 바퀴 내내 「실제 움직임대로」 굴려 지나간 자리를 파내 만들었어요(포락으로 깎기, 0.1° 간격).
#   그래서 구간이 바뀌는 순간에도 두 기어가 겹치지 않고, 피동 기어의 이 홈이 구동 기어의 이를 양쪽에서 감싸
#   늘 물려 있어요(check 에서 한 바퀴 + 구간 경계마다 0.25° 간격으로 노는 거리를 잼).
#
# 층(뒤판 앞면 = z 0, 앞으로 +): 받침판 0~3 · 받침 턱 3~4 · 기어 4~12 · 기둥 끝 12.3 · 누름 와셔 12.3~14.8
#   · 축 꼬치 앞끝 19 · 손잡이 꼬치 5~35 · 표시 꼬치 5~25. 받침판의 Ø10 기둥 두 개가 축 사이를 정확히 60 mm 로 지키고,
#   기둥 속을 꼬치가 지나 뒤판 구멍에 꽂혀요. 기어는 기둥 둘레를 돌아요(구멍 Ø10.4, 한쪽 틈 0.2).
import math
from functools import lru_cache

import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 38
NAME = "일정·변속 기어"
MODEL = "m038"

TAU = 2 * math.pi

# ═════════════════ 치수 ═════════════════
MODEL_C = 1.2 * K.UNIT                     # 60 mm
MODEL_O1, MODEL_O2 = K.model_xy(-0.6, 1.75), K.model_xy(0.6, 1.75)    # (−30, 87.5), (30, 87.5)
HOLE_1, HOLE_2 = "H8", "N8"
O1, O2 = K.hole(HOLE_1), K.hole(HOLE_2)    # (−30, 90), (30, 90)
C = O2[0] - O1[0]                          # 60
R0 = C / 2                                 # 원호 구간 반지름 30
RB = 0.9 * K.UNIT                          # 긴 부채꼴 반지름 45 (모델 0.9)
RS = C - RB                                # 짧은 이 반지름 15
N0, NS = 20, 4                             # 원호 구간 이 간격 수 · 긴/짧은 구간 이 간격 수(모델과 같음)
AB = (R0 * TAU) / N0 / (RB / NS + (4 * R0) / N0)    # 긴 부채꼴 각 31.30°
AS = AB * RB / RS                          # 짧은 이 각 93.91°
A0 = TAU - AB - AS                         # 원호 구간 각 234.78°
PITCH = R0 * A0 / N0                       # 이 간격(호 길이) 6.147
M = PITCH / math.pi                        # 모듈 1.957
ADD, DED = M, 1.25 * M
PA = math.radians(20.0)                    # 압력각
BL = 0.10                                  # 구동 기어 이 두께에서 뺀 양
CUT = 0.12                                 # 피동 기어를 깎을 때 구동 기어를 부풀린 양(틈)
CUT_DC = (0.0, 0.2)                       # 깎을 때 축 사이를 이만큼 늘려 가며도 굴림(이가 미는 힘에 두 기어가 벌어져도 안 걸리게)
TIP_X = 0.3                               # 깎는 구동 기어의 이끝을 이만큼 늘림(피동 이뿌리 틈, 축 사이가 줄어도 안 닿게)
# 구간마다 첫 이 자리(이 간격의 몇 분의 몇). 층마다 하나: 뒤층 · 앞층
LAYER_F = [(0.25, 0.5, 0.75)]

GT = 8.0                                   # 기어 두께
RIM = 3.0                                  # 이뿌리 ~ 창 사이 살
HUB_R = 9.5
SPOKE_W = 6.0
R_H = 20.0                                 # 손잡이·표시 꼬치 구멍(축에서)
PAD_R = 5.5
HOLE_FLOOR = 1.0
A_HANDLE = AS + A0 / 2                     # 구동 기어 손잡이 자리(원호 구간 가운데, 몸 좌표)
B_MARK = math.pi + AS + A0 / 2             # 피동 기어 표시 구멍 자리(원호 구간 가운데)

POST_D = 10.0
BORE_CLR = 0.2
BORE_D = POST_D + 2 * BORE_CLR             # 10.4
PL_R = 8.0
PL_T = 3.0
BOSS_T = 1.0
WASH_R = 9.0
WASH_T = 2.5

G_Z0 = PL_T + BOSS_T                       # 4
G_Z1 = G_Z0 + GT                           # 12
POST_Z1 = G_Z1 + 0.3                       # 12.3
W_Z1 = POST_Z1 + WASH_T                    # 14.8
SK_LEN = 25
SK_Z0, SK_Z1 = -K.BOARD_T, SK_LEN - K.BOARD_T     # −6, 19
HANDLE_LEN = 30
MARK_LEN = 20
HD_Z0 = G_Z0 + HOLE_FLOOR                  # 5
HD_Z1 = HD_Z0 + HANDLE_LEN                 # 35
MK_Z1 = HD_Z0 + MARK_LEN                   # 25


# ═════════════════ 움직임 ═════════════════
def drive_k(th):
    """구동 각 th(라디안, 풀어서) → 피동이 돈 각(풀어서, 시계 방향을 +). 구간별 속도비 3 → 1 → 1/3"""
    q = math.floor(th / TAU)
    t = th - q * TAU
    if t < AB:
        k = 3 * t
    elif t < AB + A0:
        k = AS + (t - AB)
    else:
        k = AS + A0 + (t - AB - A0) / 3
    return q * TAU + k


def ratio_at(th):
    t = th % TAU
    return 3.0 if t < AB else (1.0 if t < AB + A0 else 1.0 / 3.0)


def r_drv(th):
    """구동 기어가 지금 미는 반지름"""
    t = th % TAU
    return RB if t < AB else (R0 if t < AB + A0 else RS)


def rot2(th):
    """피동 기어 자세(라디안, 반시계 +)"""
    return -drive_k(th)


# ═════════════════ 기어 모양 ═════════════════
# 구동 기어 몸 좌표에서 구간(반지름, 시작각, 끝각, 이 간격 수). 맞닿는 곳은 몸 좌표 −θ.
SEC_A = [(RB, -AB, 0.0, NS), (RS, 0.0, AS, NS), (R0, AS, TAU - AB, N0)]
NL = len(LAYER_F)
LT = GT / NL                               # 층 두께
# 피동 기어 몸 좌표에서 구간(맞닿는 곳은 몸 좌표 π + K)
SEC_B = [(RS, math.pi, math.pi + AS), (R0, math.pi + AS, math.pi + AS + A0), (RB, math.pi + AS + A0, 3 * math.pi)]


def _inv(a):
    return math.tan(a) - a


@lru_cache(None)
def tooth(r, s, x=0.0):
    """반지름 r 위 인벌류트 이 하나(가운데가 +x). s = 맞닿는 원 위 이 두께, x = 이끝을 더 늘림"""
    rb = r * math.cos(PA)
    ra, rf = r + ADD + x, r - DED

    def psi(rr):
        rr = max(rr, rb)
        return s / (2 * r) + _inv(PA) - _inv(math.acos(min(1.0, rb / rr)))
    lo = max(rf, rb)
    rs = [rf - 1.0] + [lo + (ra - lo) * i / 16 for i in range(17)]
    pts = [(q * math.cos(-psi(q)), q * math.sin(-psi(q))) for q in rs]
    pts += [(q * math.cos(psi(q)), q * math.sin(psi(q))) for q in rs[::-1]]
    return Polygon(pts).buffer(0)


def polar(secs, off, step=0.004):
    """구간마다 반지름 r + off 인 원호를 이어 붙인 닫힌 모양(구간 사이는 반지름 선)"""
    pts = []
    for r, a0, a1 in secs:
        n = max(2, int((a1 - a0) / step))
        pts += [((r + off) * math.cos(a0 + (a1 - a0) * i / n), (r + off) * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]
    return Polygon(pts).buffer(0)


def pitch_line(secs, n=None):
    """맞닿는 선(구간 원호 + 경계 반지름 선) — 그림용"""
    return polar(secs, 0.0, 0.02).exterior


@lru_cache(None)
def outline_a(L=0, x=0.0):
    """구동 기어 바깥 윤곽(이 포함), L 번째 층. x = 이끝을 더 늘린 깎는 칼 모양"""
    body = polar([(r, a0, a1) for r, a0, a1, _ in SEC_A], -DED)
    teeth = []
    for (r, a0, a1, n), f in zip(SEC_A, LAYER_F[L]):
        pa = (a1 - a0) / n
        t = tooth(r, PITCH / 2 - BL, x)
        teeth += [affinity.rotate(t, a0 + (k + f) * pa, origin=(0, 0), use_radians=True) for k in range(n)]
    return unary_union([body] + teeth).buffer(0)


def _gen_angles(step=0.1):
    """포락으로 깎을 구동 각: 구동·피동 둘 다 step(°) 이하로 움직이게"""
    out, th = [], 0.0
    while th < TAU:
        out.append(th)
        th += math.radians(step) / max(1.0, ratio_at(th))
    return out


@lru_cache(None)
def outline_b(L=0):
    """피동 기어 바깥 윤곽(L 층): 바깥 테두리(구간 반지름 + 이끝)에서, 같은 층 구동 기어(CUT 만큼 부풀림)가 한 바퀴 지나간 자리를 파냄"""
    a = outline_a(L, TIP_X).buffer(CUT, 16)
    win = Point(C, 0).buffer(RB + ADD + 0.5, 128)
    cuts, done = [], []
    for dc in CUT_DC:
        for th in _gen_angles(0.1 if dc == 0 else 0.2):
            aw = affinity.rotate(a, th, origin=(0, 0), use_radians=True).intersection(win)
            if aw.is_empty:
                continue
            cuts.append(affinity.rotate(affinity.translate(aw, -C - dc, 0), drive_k(th), origin=(0, 0), use_radians=True))
        if len(cuts) >= 150:
            done.append(unary_union(cuts))
            cuts = []
    cut = unary_union(done + cuts)
    g = polar(SEC_B, ADD).difference(cut).buffer(0)
    g = g.buffer(-0.4, 16).buffer(0.4, 16)              # 0.8 mm 보다 가는 부스러기 없애기(깎기만 함)
    g = max(K.D.polys(g), key=lambda p: p.area)
    return g.simplify(0.003).buffer(0)


def _windows(outline, spoke_angles, pad_ang):
    reg = outline.buffer(-RIM, 32).difference(Point(0, 0).buffer(HUB_R, 64))
    sp = [affinity.rotate(box(0, -SPOKE_W / 2, RB + 5, SPOKE_W / 2), a, origin=(0, 0), use_radians=True) for a in spoke_angles]
    sp.append(Point(R_H * math.cos(pad_ang), R_H * math.sin(pad_ang)).buffer(PAD_R, 48))
    w = reg.difference(unary_union(sp))
    w = w.buffer(-1.2, 16).buffer(1.2, 16)
    return unary_union([p for p in K.D.polys(w) if p.area > 12.0]) if not w.is_empty else w


@lru_cache(None)
def win_a():
    i = outline_a(0)
    for L in range(1, NL):
        i = i.intersection(outline_a(L))
    return _windows(i, (A_HANDLE - 1.35, A_HANDLE, A_HANDLE + 1.35), A_HANDLE)


@lru_cache(None)
def win_b():
    i = outline_b(0)
    for L in range(1, NL):
        i = i.intersection(outline_b(L))
    return _windows(i, (B_MARK - 1.35, B_MARK, B_MARK + 1.35, math.pi - AB / 2), B_MARK)


@lru_cache(None)
def plan_a(hole=True, L=NL - 1):
    """구동 기어 평면(L 층, 기본 = 맨 앞층)"""
    g = outline_a(L).difference(win_a()).difference(Point(0, 0).buffer(BORE_D / 2, 96))
    return g.difference(K.fit_hole(R_H * math.cos(A_HANDLE), R_H * math.sin(A_HANDLE))) if hole else g


@lru_cache(None)
def plan_b(hole=True, L=NL - 1):
    g = outline_b(L).difference(win_b()).difference(Point(0, 0).buffer(BORE_D / 2, 96))
    return g.difference(K.fit_hole(R_H * math.cos(B_MARK), R_H * math.sin(B_MARK))) if hole else g


def _layered(plan):
    """층을 쌓아 한 몸으로(층 사이 0.01 겹침). 막힌 구멍 바닥 HOLE_FLOOR 는 뒤층에"""
    m = K.prism(plan(False, 0), 0, HOLE_FLOOR + 0.01)
    for L in range(NL):
        m = m + K.prism(plan(True, L), max(HOLE_FLOOR, L * LT - 0.01), (L + 1) * LT)
    return m


def gear_a_body():
    """뽑는 자세: 뒷면(손잡이 구멍 막힌 쪽)이 바닥"""
    return _layered(plan_a)


def gear_b_body():
    return _layered(plan_b)


def gear_a_at(th):
    return gear_a_body().rotate((0, 0, math.degrees(th))).translate((O1[0], O1[1], G_Z0))


def gear_b_at(th):
    return gear_b_body().rotate((0, 0, math.degrees(rot2(th)))).translate((O2[0], O2[1], G_Z0))


def a2d(th, hole=True):
    return affinity.translate(affinity.rotate(plan_a(hole), th, origin=(0, 0), use_radians=True), *O1)


def b2d(th, hole=True):
    return affinity.translate(affinity.rotate(plan_b(hole), rot2(th), origin=(0, 0), use_radians=True), *O2)


def handle_pt(th):
    return O1[0] + R_H * math.cos(th + A_HANDLE), O1[1] + R_H * math.sin(th + A_HANDLE)


def mark_pt(th):
    a = rot2(th) + B_MARK
    return O2[0] + R_H * math.cos(a), O2[1] + R_H * math.sin(a)


# ═════════════════ 받침판 · 누름 와셔 ═════════════════
def plate_plan():
    return LineString([O1, O2]).buffer(PL_R, 64).difference(K.fit_hole(*O1)).difference(K.fit_hole(*O2))


def plate_solid():
    m = K.prism(plate_plan(), 0, PL_T)
    for p in (O1, O2):
        m = m + K.prism(Point(*p).buffer(PL_R, 64).difference(K.fit_hole(*p)), PL_T - 0.01, G_Z0)
        m = m + K.prism(Point(*p).buffer(POST_D / 2, 64).difference(K.fit_hole(*p)), G_Z0 - 0.01, POST_Z1)
    return m


def plate_print():
    return plate_solid().translate((-(O1[0] + O2[0]) / 2, -O1[1], 0.0))


def washer_plan(x=0.0, y=0.0):
    return Point(x, y).buffer(WASH_R, 64).difference(K.fit_hole(x, y))


def washer_print():
    return K.prism(washer_plan(), 0, WASH_T)


def washer_at(p):
    return K.prism(washer_plan(*p), POST_Z1, W_Z1)


def sk_solid(p, z0, z1):
    return K.prism(Point(*p).buffer(K.SKEWER_D / 2, 32), z0, z1)


PARTS = [
    dict(file="038-gear-drive.stl", label="구동 기어(왼쪽, 손으로 돌리는 쪽, 손잡이 구멍 달림)", count=1, make=gear_a_body,
         pose="손잡이 구멍이 막힌 뒷면을 바닥에 놓고 납작하게 뽑아요. 서포트(출력할 때 허공을 받쳐 주는 가는 기둥)는 필요 없어요"),
    dict(file="038-gear-driven.stl", label="피동 기어(오른쪽, 끌려서 도는 쪽, 표시 구멍 달림)", count=1, make=gear_b_body,
         pose="표시 구멍이 막힌 뒷면을 바닥에 놓고 납작하게 뽑아요. 서포트 없이 뽑혀요"),
    dict(file="038-plate.stl", label="받침판(기둥 2개 달림)", count=1, make=plate_print,
         pose="판을 바닥에, 기둥이 위로 서게 뽑아요. 서포트 없이 뽑혀요"),
    dict(file="038-washer.stl", label=f"누름 와셔(지름 {2 * WASH_R:g} mm)", count=2, make=washer_print, pose="납작하게 뽑아요"),
]
SKEWERS = [
    dict(len=SK_LEN, count=2, use="기어 축(받침판 기둥 속을 지나 뒤판에 꽂음, 뒤끝 = 뒤판 뒷면)", at=[HOLE_1, HOLE_2]),
    dict(len=HANDLE_LEN, count=1, use="손잡이(구동 기어 손잡이 구멍에 끝까지 꽂음)", at=[]),
    dict(len=MARK_LEN, count=1, use="표시 꼬치(피동 기어 표시 구멍에 끝까지 꽂음, 빠르기를 보는 눈금)", at=[]),
]
RINGS = {2: 0, 4: 0}
BUY = []

DEG = 180 / math.pi

# ═════════════════ 안내 글 ═════════════════
GUIDE = dict(
    principle="왼쪽 기어(구동 기어, 손으로 돌리는 쪽)와 오른쪽 기어(피동 기어, 끌려서 도는 쪽)의 둘레가 세 구간으로 나뉘어 있어요. 기어 중심에서 맞물리는 곳까지의 거리(반지름)가 구간마다 달라요. "
              f"넓은 구간(약 {A0 * DEG:.0f}°)은 두 기어 모두 반지름이 {R0:g} mm 라서 같은 빠르기(1 : 1)로 돌아요. "
              f"왼쪽 기어의 긴 부채꼴(바깥으로 길게 뻗은 부채 모양 구간, 반지름 {RB:g} mm)이 오른쪽 기어의 짧은 이(톱니, 반지름 {RS:g} mm)를 밀 때는 오른쪽 기어가 3배 빨리 돌고, "
              f"반대로 왼쪽의 짧은 이가 오른쪽의 긴 부채꼴을 밀 때는 1/3 로 느려져요. 두 반지름을 더하면 언제나 축 사이 {C:g} mm 예요. "
              "그래서 왼쪽을 같은 빠르기로 한 바퀴 돌리면, 오른쪽은 한 바퀴 중 대부분은 일정하게, 잠깐은 빨리, 잠깐은 천천히 돌아 똑같이 한 바퀴를 돌아요.",
    steps=[
        f"꼬치를 {SK_LEN} mm 로 2개, {HANDLE_LEN} mm 로 1개, {MARK_LEN} mm 로 1개 잘라요. 자른 끝은 사포로 다듬어요.",
        f"받침판을 기둥이 앞으로 오게 뒤판 앞면에 대고, 두 기둥을 {HOLE_1}, {HOLE_2} 구멍 자리에 맞춰요(조립 그림에 적힌 구멍 이름). "
        f"{SK_LEN} mm 꼬치를 앞에서 기둥 구멍에 꽂아 뒤판까지 밀어요. 꼬치 뒤끝이 뒤판 뒷면과 같아지면 멈춰요.",
        f"구동 기어(손잡이 구멍이 있는 것)를 구멍이 앞으로 오게 {HOLE_1} 기둥에 끼워요. 긴 부채꼴이 오른쪽을 보게 둬요.",
        f"피동 기어를 {HOLE_2} 기둥에 끼워요. 피동 기어의 짧은 이가 모여 안쪽으로 들어간 구간이 왼쪽 기어의 긴 부채꼴 쪽을 마주 보게 놓고, 이가 맞물리게 살짝 돌려 가며 밀어 넣어요.",
        "누름 와셔를 두 꼬치에 하나씩 끼워 기둥 끝에 닿을 때까지 밀어요. 이제 기어가 앞으로 빠지지 않아요.",
        f"{HANDLE_LEN} mm 꼬치를 구동 기어의 손잡이 구멍에, {MARK_LEN} mm 꼬치를 피동 기어의 표시 구멍에 앞에서 끝까지 꽂아요.",
        "손잡이를 같은 빠르기로 천천히 돌려요. 표시 꼬치가 일정하게 돌다가, 잠깐 빨라지고, 잠깐 느려지는 걸 봐요.",
    ],
    ask=["오른쪽 기어가 가장 빨리 돌 때, 왼쪽 기어의 어느 구간이 밀고 있나요? 두 반지름(45 mm 와 15 mm)으로 까닭을 말해 봐요.",
         "왼쪽 기어를 한 바퀴 돌리면 오른쪽 기어는 몇 바퀴 도나요? 빨라진 만큼 어디에서 느려져서 맞춰지나요?"],
    simplify=[
        f"축 사이 {C:g} mm 는 3D 모델과 같아요. 두 축을 모델 자리에서 위로 {O1[1] - MODEL_O1[1]:g} mm 옮겨 구멍 {HOLE_1}·{HOLE_2} 에 맞췄어요.",
        f"구간의 반지름({R0:g}·{RB:g}·{RS:g} mm)과 각(약 {A0 * DEG:.1f}°·{AB * DEG:.1f}°·{AS * DEG:.1f}°), 이 간격(이와 이 사이의 거리 {PITCH:.2f} mm)은 모델과 같아요.",
        "모델은 구간 끝의 이를 덜어 내어 부딪침을 피해요. 그러면 구간이 바뀌는 순간 이가 잠깐 풀려요. 여기서는 왼쪽 기어는 구간마다 이를 다 두고, "
        "오른쪽 기어의 이는 왼쪽 기어를 실제 움직임대로 한 바퀴 굴려 지나간 자리를 파내 만들었어요. 그래서 두 기어의 이 모양이 조금 달라요.",
        "출력 오차가 있어도 걸리지 않게 이 사이에 틈을 줬어요(한쪽 약 0.1~0.2 mm). 구간이 바뀌는 곳 앞뒤 몇 도 동안은 틈이 1~2 mm 까지 넓어졌다가 "
        "다시 꼭 물려요. 그래서 오른쪽 기어가 구간이 바뀔 때 아주 살짝 멈칫할 수 있어요(풀려서 헛돌지는 않아요).",
        f"모델의 쇠 축 대신 받침판의 굵은 기둥(지름 {POST_D:g} mm) 둘레를 기어가 돌아요. 기둥 속은 꼬치가 지나 뒤판에 꽂혀요. "
        "받침판(기어 뒤에 있어요)이 두 기둥 사이를 정확히 지켜 줘서, 두 축을 잇는 연결대 일을 해요.",
        f"손잡이와 표시 꼬치는 모델에 없어요. 원호 구간 가운데에 축에서 {R_H:g} mm 떨어진 구멍을 냈어요. 기어 속은 바퀴살 창으로 비웠어요. 전시대와 화살표는 없어요.",
    ],
    note="두 기어는 구멍이 막힌 뒷면을 바닥에, 받침판은 판을 바닥에(기둥이 위로), 와셔는 납작하게 놓고 뽑아요. 서포트 없이 뽑혀요. "
         "톱니가 가늘어서 벽 3겹 이상(바깥 테두리를 3줄 이상), 속 채움 20% 를 권해요. 출력 첫 층이 옆으로 퍼져서 톱니 끝이 거칠면 칼이나 사포로 살짝 다듬어요. "
         "두 기어는 모양이 달라요: 손잡이 구멍이 있는 쪽이 왼쪽(구동)이에요.",
)


# ═════════════════ 맞물림 재기 ═════════════════
_WIN = box(C / 2 - 32, -34, C / 2 + 32, 34)


def _pair(th, L, dc=0.0, d=0.0):
    a = affinity.rotate(outline_a(L), th, origin=(0, 0), use_radians=True).intersection(_WIN)
    b = affinity.translate(affinity.rotate(outline_b(L), rot2(th) + d, origin=(0, 0), use_radians=True), C + dc, 0).intersection(_WIN)
    return a, b


def free_play(th, dc=0.0):
    """구동 기어를 th 에 잡고 피동 기어를 양쪽으로 돌려 닿을 때까지 돈 각(라디안) (+쪽, −쪽). 모든 층 중 먼저 닿는 것"""
    a_s = [affinity.rotate(outline_a(L), th, origin=(0, 0), use_radians=True).intersection(_WIN) for L in range(NL)]

    def hit(d):
        for L in range(NL):
            b = affinity.translate(affinity.rotate(outline_b(L), rot2(th) + d, origin=(0, 0), use_radians=True), C + dc, 0).intersection(_WIN)
            if a_s[L].intersection(b).area > 1e-5:
                return True
        return False
    if hit(0.0):
        return None
    out = []
    for sg in (1, -1):
        lo, hi = 0.0, 0.002
        while not hit(sg * hi) and hi < 0.3:
            lo, hi = hi, hi * 2
        if hi >= 0.3:
            out.append(9.9)
            continue
        for _ in range(18):
            mid = (lo + hi) / 2
            if hit(sg * mid):
                hi = mid
            else:
                lo = mid
        out.append(lo)
    return tuple(out)


def r_drv2(th):
    """피동 기어가 지금 맞닿는 반지름"""
    return C - r_drv(th)


TRANS = [(0.0, "짧은 이 → 긴 부채꼴"), (AB, "긴 부채꼴 → 원호"), (AB + A0, "원호 → 짧은 이")]


@lru_cache(None)
def play_table():
    """한 바퀴 120 자세 + 구간 경계마다 −4° ~ +8° 0.25° 간격: (구동 각, +쪽 mm, −쪽 mm) — 피동 기어 맞닿는 반지름 위 호 길이"""
    ths = [TAU * (i + 0.5) / 120 for i in range(120)]
    for T, _ in TRANS:
        ths += [T + math.radians(d / 4) for d in range(-16, 33)]
    out = []
    for th in sorted(ths):
        fp = free_play(th)
        r2 = r_drv2(th)
        out.append((th, None if fp is None else (fp[0] * r2, fp[1] * r2), fp))
    return out


# ═════════════════ 그림 ═════════════════
def _sec_lines(secs, ox, oy, rot, r_in=6.0):
    """구간 경계 반지름 선(그림용)"""
    out = []
    for r, a0, a1, *_ in secs:
        a = a0 + rot
        out.append(((ox + r_in * math.cos(a), oy + r_in * math.sin(a)), (ox + (RB + 3) * math.cos(a), oy + (RB + 3) * math.sin(a))))
    return out


def _scene(f, th, title, sub):
    f.board(cols=("C", "S"), rows=(3, 14))
    f.path(plate_plan(), "#eef1f5", "#94a3b8", 0.9)
    f.printed(a2d(th))
    f.printed(b2d(th), 0.85)
    pa = affinity.translate(affinity.rotate(Polygon(pitch_line([(r, a0, a1) for r, a0, a1, _ in SEC_A])), th, origin=(0, 0), use_radians=True), *O1)
    pb = affinity.translate(affinity.rotate(Polygon(pitch_line(SEC_B)), rot2(th), origin=(0, 0), use_radians=True), *O2)
    f.path(pa, "none", "#dc2626", 0.8, dash="3 2")
    f.path(pb, "none", "#dc2626", 0.8, dash="3 2")
    for p in (O1, O2):
        f.path(washer_plan(*p), "#ffffff", "#c2410c", 1.0, 0.95)
        f.skewer_end(*p, dy=-13.0)
    f.skewer_end(*handle_pt(th), name="", dy=0)
    f.skewer_end(*mark_pt(th), name="", dy=0)
    f.arc_arrow(*O1, RB + 6, 100, 150)
    f.arc_arrow(*O2, RB + 6, 80, 30)
    X, _ = f.xy(0, 0)
    f.text(X, f.xy(0, 160)[1] - 40, title, "t", px=True)
    f.text(X, f.xy(0, 160)[1] - 22, sub, "s", px=True)


def _side_view(f, ox, oy, sc):
    f.at(ox, oy, sc)
    hw = 26.0
    f.path(box(-K.BOARD_T, -hw, 0, hw), "#e8d3b0", "#9a7b4f", 1.2)
    f.printed(box(0, -PL_R, PL_T, PL_R), 0.5)
    f.printed(box(PL_T, -PL_R, G_Z0, PL_R), 0.5)
    for sg in (-1, 1):
        f.printed(box(G_Z0, sg * K.FIT_D / 2, POST_Z1, sg * POST_D / 2), 0.5)
        f.printed(box(G_Z0, sg * BORE_D / 2, G_Z1, sg * hw), 0.95)
        f.printed(box(POST_Z1, sg * K.FIT_D / 2, W_Z1, sg * WASH_R), 0.7)
    f.path(box(SK_Z0, -K.SKEWER_D / 2, SK_Z1, K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    f.path(box(HD_Z0, R_H - K.SKEWER_D / 2, HD_Z1, R_H + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    return hw


def draw_assembly():
    f = K.Fig(1020, 1200)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습(구멍판)", "h", "start", px=True)
    f.text(20, 50, "주황 빗금 = 출력 기어(왼쪽 구동, 오른쪽 피동), 회색 = 받침판, 흰 고리 = 누름 와셔, 빨간 점선 = 맞닿는 선(구간마다 반지름이 달라요).", "s", "start", px=True)
    f.text(20, 68, f"갈색 원 = 꼬치 끝, 파란 글자 = 꽂는 구멍. 왼쪽은 손잡이 꼬치(축에서 {R_H:g} mm), 오른쪽은 빠르기를 보는 표시 꼬치예요.", "s", "start", px=True)
    sc = 2.6
    oy = 178 + sc * 150
    f.at(18 + sc * 88, oy, sc)
    _scene(f, math.radians(15), "왼쪽 긴 부채꼴이 오른쪽 짧은 이를 밀어요", "반지름 45 : 15, 그래서 오른쪽이 3배 빨라요")
    f.at(518 + sc * 88, oy, sc)
    _scene(f, math.radians(310), "왼쪽 짧은 이가 오른쪽 긴 부채꼴을 밀어요", "반지름 15 : 45, 그래서 오른쪽이 1/3 로 느려요")
    # 속도비 그래프
    gy0 = oy - sc * 30 + 50
    f.text(20, gy0, "왼쪽 기어를 같은 빠르기로 한 바퀴 돌릴 때 오른쪽 기어의 빠르기(왼쪽의 몇 배)", "h", "start", px=True)
    gx, gw, gh = 90, 880, 190
    gtop = gy0 + 26
    lo, hi = 0.0, 3.3

    def P(deg, v):
        return gx + gw * deg / 360.0, gtop + gh * (hi - v) / (hi - lo)
    f.raw(f'<rect x="{gx}" y="{gtop}" width="{gw}" height="{gh}" fill="#f8fafc" stroke="#cbd5e1"/>')
    for v, lab in ((1 / 3, "1/3"), (1.0, "1"), (2.0, "2"), (3.0, "3")):
        X0, Y = P(0, v)
        X1, _ = P(360, v)
        f.raw(f'<line x1="{X0:.1f}" y1="{Y:.1f}" x2="{X1:.1f}" y2="{Y:.1f}" stroke="#e2e8f0" stroke-width="1"/>')
        f.text(X0 - 6, Y + 4, lab, "s", "end", px=True)
    for d in range(0, 361, 45):
        X, Y = P(d, lo)
        f.text(X, Y + 16, f"{d}°", "s", px=True)
    pts = []
    for i in range(0, 3601):
        d = i / 10
        pts.append(P(d, ratio_at(math.radians(d) + 1e-9)))
    f.raw(f'<polyline points="{" ".join(f"{x:.1f},{y:.1f}" for x, y in pts)}" fill="none" stroke="#c2410c" stroke-width="2.2"/>')
    f.text(P(AB * DEG / 2, 3)[0], P(0, 3)[1] - 6, f"3배 ({AB * DEG:.0f}°)", "s", px=True)
    f.text(P(AB * DEG + A0 * DEG / 2, 1)[0], P(0, 1)[1] - 6, f"1배 일정 ({A0 * DEG:.0f}°)", "s", px=True)
    f.text(P(360 - AS * DEG / 2, 1 / 3)[0], P(0, 1 / 3)[1] - 6, f"1/3배 ({AS * DEG:.0f}°)", "s", px=True)
    f.text(gx + gw / 2, gtop + gh + 34, f"왼쪽 기어가 돈 각도 — 빨라진 각({AB * DEG:.1f}° 의 3배)과 느려진 각({AS * DEG:.1f}° 의 1/3)이 합쳐서, 오른쪽도 꼭 한 바퀴를 돌아요.", "s", px=True)
    # 옆모습
    top = gtop + gh + 72
    f.text(20, top, f"옆모습: {HOLE_1} 축을 세로로 자른 모습 (왼쪽 = 뒤판, 오른쪽 = 앞, 숫자는 두께 mm)", "h", "start", px=True)
    sv = 7.0
    oy2 = top + 40 + sv * 26
    ox = 60 + sv * K.BOARD_T
    hw = _side_view(f, ox, oy2, sv)

    def zx(z):
        return ox + sv * z
    ytop, ybot = oy2 - sv * hw, oy2 + sv * hw
    for z, nme in [(-3, "뒤판 6"), ((G_Z0 + G_Z1) / 2, f"기어 {GT:g}"), ((POST_Z1 + W_Z1) / 2 + 1.5, "와셔 2.5")]:
        f.text(zx(z), ytop - 8, nme, "s", px=True)
    f.label(PL_T / 2, -PL_R + 1, -2, -hw - 4, "받침판 3", "end", "s")
    f.label(PL_T + BOSS_T / 2, -PL_R + 1, 6, -hw - 4, "턱 1", "start", "s")
    f.text(zx(SK_Z1) + 6, oy2 + 4, f"축 꼬치 {SK_LEN} mm (뒤판 앞으로 {SK_Z1:g} mm)", "s", "start", px=True)
    f.text(zx(HD_Z1) + 6, oy2 - sv * R_H + 4, f"손잡이 꼬치 {HANDLE_LEN} mm", "s", "start", px=True)
    tx = zx(HD_Z1) + 200
    for i, ln in enumerate([f"기어 구멍 Ø{BORE_D:g}, 기둥 Ø{POST_D:g}: 한쪽 틈 {BORE_CLR:g} mm",
                            f"기둥 속 꼬치 구멍 Ø{K.FIT_D:g}(꼭 끼움)",
                            f"기어 앞뒤로 놀 틈 {POST_Z1 - G_Z1:.1f} mm(턱과 와셔 사이)",
                            f"손잡이·표시 구멍은 막힌 구멍(바닥 {HOLE_FLOOR:g} mm)",
                            f"꼬치: {SK_LEN} mm 2개, {HANDLE_LEN} mm 1개, {MARK_LEN} mm 1개",
                            "멈춤 고리는 안 써요(누름 와셔를 출력)"]):
        f.text(tx, ytop + 10 + 20 * i, ln, "s", "start", px=True)
    f.h = ybot + 70
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1020, 900)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품과 치수(mm)", "h", "start", px=True)
    s1 = 3.4
    GY = 280
    for gx, plan, secs, ttl in [(300, plan_a(True), [(r, a0, a1) for r, a0, a1, _ in SEC_A], "① 구동 기어 1개(손잡이 구멍)"),
                                (760, plan_b(True), SEC_B, "② 피동 기어 1개(표시 구멍)")]:
        f.at(gx, GY, s1)
        f.text(gx, 62, ttl, "t", px=True)
        f.printed(plan)
        f.path(Polygon(pitch_line(secs)), "none", "#dc2626", 0.8, dash="3 2")
    f.at(300, GY, s1)
    a_r = AS + A0 * 0.3
    f.label(R0 * math.cos(a_r), R0 * math.sin(a_r), -52, 38, f"원호 구간 반지름 {R0:g}", "end")
    f.label(R_H * math.cos(A_HANDLE), R_H * math.sin(A_HANDLE), -52, -30, f"손잡이 구멍 Ø{K.FIT_D:g}", "end")
    f.label(-BORE_D / 2 * 0.7, -BORE_D / 2 * 0.7, -22, -56, f"기둥 구멍 Ø{BORE_D:g}", "end")
    f.label(RS * math.cos(AS / 2), RS * math.sin(AS / 2), 22, 54, f"짧은 이 반지름 {RS:g}", "start")
    f.label(RB * math.cos(-AB / 2), RB * math.sin(-AB / 2), 36, -56, f"긴 부채꼴 반지름 {RB:g}", "start")
    f.at(760, GY, s1)
    f.label(R_H * math.cos(B_MARK), R_H * math.sin(B_MARK), 40, 50, f"표시 구멍 Ø{K.FIT_D:g}", "start")
    f.label(-RB * math.cos(AB / 2), RB * math.sin(AB / 2), -52, 40, f"긴 부채꼴 반지름 {RB:g}", "end")
    f.label(-RS * math.cos(0.8), -RS * math.sin(0.8), -40, -44, f"짧은 이 반지름 {RS:g}", "end")
    f.text(510, GY + s1 * 58 + 34, f"두께 {GT:g}. 이 간격(맞닿는 선 위에서 이와 이 사이 거리) {PITCH:.2f}. 빨간 점선 = 맞닿는 선, 구간이 바뀌는 곳은 반지름 선으로 꺾여요.", "s", px=True)
    f.text(510, GY + s1 * 58 + 52, "피동 기어의 이는 구동 기어를 한 바퀴 굴려 지나간 자리를 파낸 모양이라 구동 기어와 조금 달라요.", "s", px=True)
    # 받침판
    s2 = 2.6
    px, py = 250, 620
    f.text(px, py - 50, "③ 받침판 1개(판이 아래, 기둥이 위)", "t", px=True)
    f.at(px - s2 * (O1[0] + O2[0]) / 2, py, s2)
    pp = affinity.translate(plate_plan(), 0, -O1[1])
    f.printed(pp)
    for p in (O1, O2):
        f.printed(Point(p[0], 0).buffer(POST_D / 2, 48).difference(K.fit_hole(p[0], 0)), 0.9, "hp2", 1.2)
    f.dimension(O1[0], -PL_R - 4, O2[0], -PL_R - 4, f"기둥 사이 {C:g}", (0, 16))
    f.text(px, py + 62, f"판 {PL_T:g} + 턱 {BOSS_T:g} + 기둥 {POST_Z1 - G_Z0:g} = 높이 {POST_Z1:g}, 기둥 Ø{POST_D:g}(속 Ø{K.FIT_D:g})", "s", px=True)
    # 와셔
    s3 = 4.0
    wx, wy = 690, 620
    f.text(740, py - 50, "④ 누름 와셔 2개(납작하게)", "t", px=True)
    f.at(wx, wy, s3)
    f.printed(washer_plan())
    f.dimension(-WASH_R, -WASH_R - 3, WASH_R, -WASH_R - 3, f"Ø{2 * WASH_R:g}", (0, 16))
    f.text(wx + s3 * (WASH_R + 4), wy + 4, f"두께 {WASH_T:g}, 구멍 Ø{K.FIT_D:g}(꼭 끼움)", "s", "start", px=True)
    # 표
    x0, y0 = 40, 740
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 26 + 34 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개" + (f"  구멍 {', '.join(sk['at'])}" if sk["at"] else ""), "t", "start", px=True)
        f.text(x0 + 8, yy + 16, sk["use"], "s", "start", px=True)
    yy = y0 + 26 + 34 * len(SKEWERS) + 6
    bx = outline_a(0).bounds
    f.text(x0, yy, f"멈춤 고리(공용)는 쓰지 않아요. 누름 와셔 2개가 기어를 잡아요. 더 살 것: 없음. 모두 256 mm 출력판 안에 들어가요(기어는 가로 약 {bx[2] - bx[0]:.0f} mm, 세로 약 {bx[3] - bx[1]:.0f} mm).", "s", "start", px=True)
    f.h = yy + 24
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    th = math.radians(15)
    g1, g2 = a2d(th), b2d(th)
    pl = plate_plan()
    posts = [Point(*p).buffer(POST_D / 2, 48) for p in (O1, O2)]
    ws = [washer_plan(*p) for p in (O1, O2)]
    hd = Point(*handle_pt(th)).buffer(K.SKEWER_D / 2 + 0.4, 32)
    mk = Point(*mark_pt(th)).buffer(K.SKEWER_D / 2 + 0.4, 32)
    sk = [HOLE_1, HOLE_2]
    ax = [("뒤판", K.BOARD_T, "board"), ("판3", PL_T, "old"), ("턱1", BOSS_T, "old")]
    steps = [
        dict(cap=f"받침판을 기둥이 앞으로 오게 대고, 기둥 구멍을 {HOLE_1}·{HOLE_2} 에 맞춰요. {SK_LEN} mm 꼬치를 앞에서 꽂아 뒤판 뒷면까지 밀어요.",
             new=[pl] + posts, sk=sk, stack=[("뒤판", K.BOARD_T, "board"), ("받침판+기둥", POST_Z1, "new")]),
        dict(cap=f"구동 기어를 손잡이 구멍이 앞으로 오게 {HOLE_1} 기둥에 끼워요. 긴 부채꼴이 오른쪽을 보게 둬요.",
             new=[g1], old=[pl] + posts, sk_old=sk, stack=ax + [(f"기어 {GT:g}", GT, "new")]),
        dict(cap=f"피동 기어를 {HOLE_2} 기둥에 끼워요. 안쪽으로 들어간 짧은 이 구간이 긴 부채꼴과 맞물리게 해요.",
             new=[g2], old=[pl, g1] + posts, sk_old=sk, stack=ax + [(f"기어 {GT:g}", GT, "new")]),
        dict(cap="누름 와셔를 두 꼬치에 끼워 기둥 끝까지 밀어요. 기어가 빠지지 않아요.",
             new=ws, old=[pl, g1, g2], sk_old=sk, stack=ax + [("기어", GT, "old"), ("", POST_Z1 - G_Z1, "gap"), ("와셔", WASH_T, "new")]),
        dict(cap=f"손잡이 꼬치({HANDLE_LEN} mm)와 표시 꼬치({MARK_LEN} mm)를 두 기어의 구멍에 끝까지 꽂아요.",
             new=[hd, mk], old=[pl, g1, g2] + ws, sk_old=sk,
             stack=[("구멍 바닥", HOLE_FLOOR, "old"), (f"기어 속 {GT - HOLE_FLOOR:g}", GT - HOLE_FLOOR, "old"), (f"앞으로 {HD_Z1 - G_Z1:g}", HD_Z1 - G_Z1, "new")],
             stack_title="손잡이 꼬치 옆모습", rod=False),
        dict(cap="손잡이를 같은 빠르기로 돌려요. 오른쪽은 일정하게 돌다 잠깐 빨라지고, 잠깐 느려져요.",
             old=[pl, g1, g2, hd, mk] + ws, sk_old=sk,
             spin=[(O1[0], O1[1], RB + 6, 100, 150), (O2[0], O2[1], RB + 6, 80, 30)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("C", "S"), rows=(3, 14), turn=0, per_row=3, pw=320,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def _scan(dc=0.0, n=720):
    """한 바퀴(n 자세 + 구간 경계마다 ±3° 0.1° 간격) 두 기어 단면(층마다) 겹친 넓이 최대 · 가장 가까운 거리"""
    ths = [TAU * (i + 0.37) / n for i in range(n)]
    for T, _ in TRANS:
        ths += [T + math.radians(d / 10) for d in range(-30, 31)]
    ov, gap = 0.0, 9e9
    for th in ths:
        for L in range(NL):
            a, b = _pair(th, L, dc)
            ov = max(ov, a.intersection(b).area)
            gap = min(gap, a.distance(b))
    return ov, gap


def _statics():
    st = dict(뒤판=K.prism(box(-115, 3, 115, 173), -K.BOARD_T, 0.0), 받침판=plate_solid())
    for nm, p in ((HOLE_1, O1), (HOLE_2, O2)):
        st[f"꼬치{nm}"] = sk_solid(p, SK_Z0, SK_Z1)
        st[f"와셔{nm}"] = washer_at(p)
    return st


def _thin(g, w=1.0):
    """폭 w 보다 가는 조각(부스러기·뾰족한 끝)의 가장 큰 넓이"""
    lost = g.difference(g.buffer(-w / 2, 16).buffer(w / 2, 16))
    return max([p.area for p in K.D.polys(lost)] + [0.0])


def check():
    rows = []
    n1, n2 = K.name_of(*O1), K.name_of(*O2)
    rows.append(K.row("축 자리가 뒤판 구멍 위, 축 사이가 격자(10 mm)의 배수이고 모델과 같음",
                      n1 == HOLE_1 and n2 == HOLE_2 and abs(C % K.PITCH) < 1e-9 and abs(C - MODEL_C) < 1e-9,
                      f"두 축은 {n1}, {n2} 구멍 위에 있고 축 사이는 {C:g} mm 예요(3D 모델도 {MODEL_C:g} mm, 두 축을 위로 {O1[1] - MODEL_O1[1]:g} mm 옮겼어요)"))
    turn2 = 3 * AB + A0 + AS / 3
    arcs = (R0 * A0 / N0, RB * AB / NS, RS * AS / NS)
    rows.append(K.row("구간 설계: 두 반지름 합 = 축 사이, 이 간격 같음, 구동 한 바퀴에 피동 한 바퀴",
                      abs(RB + RS - C) < 1e-9 and abs(2 * R0 - C) < 1e-9 and max(arcs) - min(arcs) < 1e-9 and abs(turn2 - TAU) < 1e-9
                      and abs(drive_k(TAU) - TAU) < 1e-9,
                      f"45 + 15 = 30 + 30 = {C:g} mm, 세 구간의 이 간격(이와 이 사이 거리) {arcs[0]:.4f}, {arcs[1]:.4f}, {arcs[2]:.4f} mm, "
                      f"각 {AB * DEG:.2f}° + {A0 * DEG:.2f}° + {AS * DEG:.2f}° = 360°, 피동은 {AB * DEG:.2f}° 의 3배 + {A0 * DEG:.2f}° + {AS * DEG:.2f}° 의 1/3 = {turn2 * DEG:.2f}°"))
    # 구간별 속도비(맞물린 채 잼: 피동 기어가 노는 범위의 가운데)
    tbl = play_table()

    def centre(th):
        fp = free_play(th)
        return rot2(th) + (fp[0] - fp[1]) / 2
    meas = []
    for (a, b), want in (((AB * 0.2, AB * 0.8), 3.0), ((AB + A0 * 0.1, AB + A0 * 0.9), 1.0), ((AB + A0 + AS * 0.15, AB + A0 + AS * 0.85), 1 / 3)):
        meas.append((-(centre(b) - centre(a)) / (b - a), want))
    rows.append(K.row("구간별 속도비(피동/구동, 맞물린 채 잼) = 3 · 1 · 1/3, 방향 반대",
                      all(abs(m / w - 1) < 0.01 for m, w in meas),
                      f"긴 부채꼴 구간 {meas[0][0]:.4f}(3), 원호 구간 {meas[1][0]:.4f}(1), 짧은 이 구간 {meas[2][0]:.4f}(0.3333). "
                      f"구동 기어가 {AB * DEG:.1f}°, {A0 * DEG:.1f}°, {AS * DEG:.1f}° 도는 동안 각각 쟀어요"))
    ov, gap = _scan()
    rows.append(K.row("한 바퀴(720곳 + 구간 경계 앞뒤 3° 를 0.1° 간격으로) 두 기어 단면이 겹치지 않음",
                      ov < 1e-4 and gap >= 0.08, f"겹친 넓이 최대 {ov:.5f} mm², 가장 가까운 거리 {gap:.3f} mm"))
    ov3, _ = _scan(-0.1, 180)
    ov4, _ = _scan(0.3, 180)
    rows.append(K.row("기둥 틈으로 축 사이가 바뀌어도 걸리지 않음(0.1 mm 줄거나 0.3 mm 늘어도)", ov3 < 1e-4 and ov4 < 1e-4,
                      f"축 사이가 0.1 mm 줄 때 겹침 {ov3:.5f} mm², 0.3 mm 늘 때 겹침 {ov4:.5f} mm². 기어 구멍은 설계보다 0.15~0.2 mm 작게 뽑혀 기둥 틈이 한쪽 0.05 mm 안팎이고, "
                      "이가 미는 힘은 두 기어를 벌리는 쪽이라 늘어나는 쪽을 더 봤어요(피동 기어를 깎을 때 축 사이를 0.2 mm 늘려서도 굴림)"))
    okp = all(fp is not None for _, fp, _r in tbl)
    sides = [v for _, fp, _r in tbl if fp for v in fp]
    steady = [v for th, fp, _r in tbl if fp and all(abs(((th - T + math.pi) % TAU) - math.pi) > math.radians(10) for T, _ in TRANS) for v in fp]
    per = []
    for T, nm in TRANS:
        near = [max(fp) for th, fp, _r in tbl if fp and abs(((th - T + math.pi) % TAU) - math.pi) <= math.radians(8.1)]
        per.append(f"{nm} 최대 {max(near):.2f}")
    lag = [fp[0] for _, fp, _r in tbl if fp]
    rows.append(K.row("늘 물려 있음(풀리지 않음): 한 바퀴 내내, 구간이 바뀌는 곳(−4° 에서 +8° 까지 0.25° 간격)에서도 피동 기어가 양쪽에서 막힘, "
                      "노는 거리가 이 간격의 1/3 이하, 앞으로 미는 쪽은 1.5 mm 이하",
                      okp and min(sides) > 0.02 and max(sides) <= PITCH / 3 and max(lag) <= 1.5,
                      f"맞닿는 선 위 한쪽 틈 {min(sides):.2f} ~ {max(sides):.2f} mm(이 간격 {PITCH:.2f} mm), 구간 안 {min(steady):.2f} ~ {max(steady):.2f}, "
                      f"미는 쪽 최대 {max(lag):.2f} mm. 구간이 바뀌는 곳마다 최대: " + ", ".join(per) + " mm. 경계를 넘을 때 잠깐 헐거워졌다가 다시 꼭 물려요"))
    # 넘겨받기: 구간 경계 앞뒤(0.25° 간격)에서 피동 기어를 미는 쪽 막힘이 갑자기 다가오면 이끝이 부딪혀 걸려요.
    # 앞으로 돌릴 때는 +쪽 틈, 뒤로 돌릴 때는 −쪽 틈이 한 걸음에 줄어드는 양을 봐요(구동이 0.25° 돌 때 맞닿는 선은 약 0.06~0.2 mm 움직임).
    jump = []
    for T, nm in TRANS:
        seq = sorted((th, fp) for th, _x, fp in tbl if fp and -math.radians(4.01) <= ((th - T + math.pi) % TAU) - math.pi <= math.radians(8.01))
        jf = max((f0[0] - f1[0]) * r_drv2(t1) for (t0, f0), (t1, f1) in zip(seq, seq[1:]))
        jb = max((f1[1] - f0[1]) * r_drv2(t0) for (t0, f0), (t1, f1) in zip(seq, seq[1:]))
        jump.append((nm, jf, jb))
    jmax = max(max(j[1], j[2]) for j in jump)
    rows.append(K.row("구간이 바뀔 때 넘겨받기가 부드러움(앞으로·뒤로 돌릴 때 모두): 0.25° 마다 미는 쪽 틈이 갑자기 줄지 않음(이끝, 곧 이의 맨 바깥끼리 부딪히지 않음)",
                      jmax <= 0.5,
                      "0.25° 돌 때마다 틈이 가장 많이 준 양(앞으로 돌릴 때 / 뒤로 돌릴 때): " + ", ".join(f"{nm} {jf:.2f} / {jb:.2f}" for nm, jf, jb in jump)
                      + " mm. 헐거워진 동안 피동 기어가 멈춰 있어도 다음 이가 옆면으로 부드럽게 다시 밀어요"))
    # 이 모양
    thin_a = max(_thin(outline_a(L)) for L in range(NL))
    thin_b = max(_thin(outline_b(L)) for L in range(NL))
    rows.append(K.row("뾰족한 이끝·부스러기 없음(폭이 1 mm 보다 가는 조각이 아주 작음)", thin_a < 0.3 and thin_b < 0.3,
                      f"가는 조각 가장 큰 넓이: 구동 {thin_a:.3f}, 피동 {thin_b:.3f} mm²"))
    walls = []
    one = True
    for nm, pl in (("구동", plan_a), ("피동", plan_b)):
        for L in range(NL):
            walls.append((K.min_wall(pl(True, L)), nm))       # 창·구멍과 이뿌리(바깥 윤곽), 창과 창
            one = one and len(K.D.polys(pl(True, L))) == 1
    wmin = min(walls)
    fixed = dict(허브=HUB_R - BORE_D / 2, 구멍둘레=PAD_R - K.FIT_D / 2, 기둥=(POST_D - K.FIT_D) / 2, 와셔=WASH_R - K.FIT_D / 2, 받침판=PL_R - K.FIT_D / 2)
    fn = min(fixed, key=fixed.get)
    rows.append(K.row("살 두께 2 mm 이상(기어 창·구멍 둘레, 허브(기어 가운데 굵은 부분), 기둥, 와셔), 기어는 한 덩어리", wmin[0] >= 2.0 and fixed[fn] >= 2.0 and one,
                      f"기어 몸 가장 얇은 곳 {wmin[0]:.2f} mm({wmin[1]}), 그 밖 가장 얇은 곳 {fixed[fn]:.2f} mm({fn}), 이뿌리(이의 맨 아래)에서 창까지 {RIM:g} mm"))
    # 손잡이
    reach = R_H + K.SKEWER_D / 2
    rows.append(K.row("손잡이: 축에서 18 mm 이상, 기어·와셔보다 앞으로 나옴, 꼬치 끝이 뒤판 앞 60 mm 이내, 표시 꼬치와 안 닿음",
                      R_H >= 18 and HD_Z1 <= 60 and R_H - K.SKEWER_D / 2 > WASH_R + 2 and 2 * reach < C - 5,
                      f"손잡이 구멍은 축에서 {R_H:g} mm(막힌 구멍), 꼬치는 뒤판 앞 {HD_Z0:g}~{HD_Z1:g} mm(기어 앞면 {G_Z1:g}, 와셔 앞면 {W_Z1:g}). "
                      f"손잡이·표시 꼬치가 도는 원의 반지름은 구멍 거리 {R_H:g} mm 에 꼬치 굵기의 절반을 더한 {reach:.1f} mm 이고, 두 원 사이는 {C - 2 * reach:.1f} mm 떨어져요"))
    st = _statics()
    worst, where = 0.0, ""
    poses = [TAU * (i + 0.13) / 20 for i in range(20)] + [T + d for T, _ in TRANS for d in (-0.01, 0.01)]
    for th in poses:
        mov = dict(구동=gear_a_at(th), 피동=gear_b_at(th),
                   손잡이=sk_solid(handle_pt(th), HD_Z0, HD_Z1), 표시=sk_solid(mark_pt(th), HD_Z0, MK_Z1))
        skip = {("손잡이", "구동"), ("구동", "손잡이"), ("표시", "피동"), ("피동", "표시")}
        for a, ma in mov.items():
            for b, mb in list(st.items()) + [(k, v) for k, v in mov.items() if k != a]:
                if (a, b) in skip:
                    continue
                v = float((ma ^ mb).volume())
                if v > worst:
                    worst, where = v, f"{a}와 {b}, {th * DEG:.0f}° 에서"
    rows.append(K.row(f"부품 겹침 0({len(poses)}곳, 구간 경계 앞뒤 포함: 기어 2개·손잡이·표시 꼬치·받침판·와셔·꼬치·뒤판)", worst < 0.05,
                      f"가장 큰 겹침 {worst:.4f} mm³ {where}".rstrip()))
    gaps = {"받침판 ~ 손잡이 꼬치 끝": HD_Z0 - PL_T, "기어 앞 ~ 와셔": POST_Z1 - G_Z1, "와셔 앞 ~ 축 꼬치 끝": SK_Z1 - W_Z1}
    rows.append(K.row("높이 쌓기(뒤판에서 앞으로 받침판 3, 턱 1, 기어 8, 틈 0.3, 와셔 2.5 순서), 두 기어 같은 높이",
                      gaps["기어 앞 ~ 와셔"] >= 0.2 and gaps["와셔 앞 ~ 축 꼬치 끝"] >= 2.0 and gaps["받침판 ~ 손잡이 꼬치 끝"] >= 1.0,
                      f"기어는 뒤판 앞 {G_Z0:g}~{G_Z1:g} mm(두 기어 같음), " + ", ".join(f"{k} {v:.1f}" for k, v in gaps.items()) + " mm"))
    rows.append(K.row("꼬치 길이 5 mm 단위, 외팔(뒤판 밖으로 나온 꼬치 길이) 60 mm 이내", all(s["len"] % 5 == 0 for s in SKEWERS) and SK_Z1 <= 40 and HD_Z1 <= 60 and MK_Z1 <= 60,
                      f"축 꼬치 {SK_LEN} mm: 뒤판 앞으로 {SK_Z1:g} mm(기둥 속), 손잡이 꼬치 앞끝 {HD_Z1:g} mm, 표시 꼬치 앞끝 {MK_Z1:g} mm"))
    rows.append(K.row("기어 구멍과 기둥 사이 한쪽 틈 0.2 mm(한 몸 굴대와 같음), 기둥·와셔는 꼬치에 꼭 끼움",
                      abs(BORE_CLR - 0.2) < 1e-9 and K.FIT_D - K.SKEWER_D < 0.2,
                      f"기어 구멍 지름 {BORE_D:g}, 기둥 지름 {POST_D:g}, 기둥·와셔 구멍 지름 {K.FIT_D:g}(꼬치 지름 {K.SKEWER_D:g}) mm"))
    ext = max(math.hypot(x, y) for L in range(NL) for g in (outline_a(L), outline_b(L)) for x, y in g.exterior.coords)
    rows.append(K.row("기어가 뒤판 안, 바닥판 위", O1[0] - ext > K.BOARD_X[0] and O2[0] + ext < K.BOARD_X[1] and O1[1] - ext > K.BASE_TOP + 10 and O1[1] + ext < K.BOARD_Y[1],
                      f"기어는 뒤판 가운데에서 왼쪽 {-(O1[0] - ext):.1f} mm ~ 오른쪽 {O2[0] + ext:.1f} mm, 바닥에서 {O1[1] - ext:.1f} ~ {O1[1] + ext:.1f} mm 높이에 있어요(바닥판 윗면 {K.BASE_TOP:g} mm)"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    th = math.radians(15)
    return dict(
        turn=0,
        view=dict(az=-28, el=20, zoom=1.15),
        steps=[
            dict(text=f"무대를 세워 둬요. 꼬치를 {SK_LEN} mm 2개, {HANDLE_LEN} mm 1개, {MARK_LEN} mm 1개로 잘라요.", add=[]),
            dict(text=f"받침판을 기둥이 앞으로 오게 뒤판에 대고, 두 기둥을 {HOLE_1}·{HOLE_2} 구멍 자리에 맞춰요.",
                 add=[dict(kind="print", file="038-plate.stl", solid=plate_solid())]),
            dict(text=f"{SK_LEN} mm 꼬치를 앞에서 두 기둥 구멍에 꽂아 뒤판까지 밀어요. 꼬치 뒤끝이 뒤판 뒷면과 같아지면 멈춰요.",
                 add=[dict(kind="skewer", len=SK_LEN, at=HOLE_1, solid=sk_solid(O1, SK_Z0, SK_Z1)),
                      dict(kind="skewer", len=SK_LEN, at=HOLE_2, solid=sk_solid(O2, SK_Z0, SK_Z1))]),
            dict(text=f"구동 기어(손잡이 구멍이 있는 것)를 구멍이 앞으로 오게 {HOLE_1} 기둥에 끼워요. 긴 부채꼴이 오른쪽을 보게 둬요.",
                 add=[dict(kind="print", file="038-gear-drive.stl", solid=gear_a_at(th))]),
            dict(text=f"피동 기어를 {HOLE_2} 기둥에 끼워요. 피동 기어의 짧은 이가 모여 안쪽으로 들어간 구간이 왼쪽 기어의 긴 부채꼴 쪽을 향하게 놓고, 이가 맞물리게 살짝 돌려 가며 밀어요.",
                 add=[dict(kind="print", file="038-gear-driven.stl", solid=gear_b_at(th))]),
            dict(text="누름 와셔를 두 꼬치에 하나씩 끼워 기둥 끝에 닿을 때까지 밀어요. 이제 기어가 앞으로 빠지지 않아요.",
                 add=[dict(kind="print", file="038-washer.stl", solid=washer_at(O1)),
                      dict(kind="print", file="038-washer.stl", solid=washer_at(O2))]),
            dict(text=f"{HANDLE_LEN} mm 꼬치를 구동 기어 손잡이 구멍에, {MARK_LEN} mm 꼬치를 피동 기어 표시 구멍에 앞에서 끝까지 꽂아요.",
                 add=[dict(kind="skewer", len=HANDLE_LEN, at="손잡이", solid=sk_solid(handle_pt(th), HD_Z0, HD_Z1)),
                      dict(kind="skewer", len=MARK_LEN, at="표시", solid=sk_solid(mark_pt(th), HD_Z0, MK_Z1))]),
            dict(text="손잡이를 같은 빠르기로 천천히 돌려요. 표시 꼬치가 일정하게 돌다가 잠깐 3배 빨라지고, 잠깐 1/3 로 느려져요.", add=[]),
        ])
