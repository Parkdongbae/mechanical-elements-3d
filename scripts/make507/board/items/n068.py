# 068 한 톱니 간헐 기어 — 출력만으로 만들기(구멍판).
# 3D 모델 src/mm507/models/m068.ts(키트 k067.ts), 설계표 docs/mm507-sheets/068.md 를 따라요.
#
# 구동 바퀴(B, 왼쪽, 손으로 돌려요)는 둘레에 톱니가 단 하나. 톱니 양옆 둘레는 얕게 파여(파임) 있어요.
# 따라 도는 바퀴(C, 오른쪽)는 홈이 10개이고, 홈과 홈 사이 둘레는 구동 바퀴의 둥근 둘레와 같은 굽이로 오목해요.
#   · 쉴 때: 구동 바퀴의 둥근 둘레가 따라 도는 바퀴의 오목한 곳에 맞아 따라 도는 바퀴를 잠가요.
#   · 밀 때: 톱니가 홈에 들어가 홈 벽을 밀어 따라 도는 바퀴를 한 칸(36도) 돌리고 홈에서 나와요(그동안 홈 곁 뿔이 파임 속을 지나요).
#   · 구동 한 바퀴에 따라 도는 바퀴 36도 = 10 : 1.
# 모델과 같은 점: 바퀴 반지름 35 mm(0.7 × 50), 톱니 뿌리 5 mm·끝 3 mm 폭, 홈 10개, 오목 호, 한 바퀴에 한 칸.
# 다른 점(simplify 에 적음): 축 사이를 69 → 70 mm 로(구멍 격자), 틈과 톱니 높이를 출력에 맞게 키움.
# 따라 도는 바퀴가 구동 바퀴에 밀려 도는 각은 표가 아니라 「두 바퀴 윤곽을 실제로 맞대어 밀어 보며」 계산해요(핵심 도구: track).
#
# 층(뒤판 앞면 = z 0, 앞으로 +): 받침판 0~3 · 받침 턱 3~4 · 바퀴 4~12 · 기둥 끝 12.3 · 큰 멈춤 고리 12.3~14.8
#   · 축 꼬치 앞끝 19 · 손잡이 꼬치 5~35 · 표시 꼬치 5~25. 받침판의 Ø10 기둥 두 개가 축 사이를 정확히 70 mm 로 지키고
#   기둥 속을 꼬치가 지나 뒤판 구멍에 꽂혀요. 바퀴는 기둥 둘레를 돌아요(구멍 Ø10.4, 한쪽 틈 0.2).
import math
from functools import lru_cache

from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 68
NAME = "한 톱니 간헐 기어"
MODEL = "m068"

TAU = 2 * math.pi
DEG = 180 / math.pi

# ═════════════════ 치수 ═════════════════
MODEL_C = 1.38 * K.UNIT                        # 69 mm
MODEL_O1, MODEL_O2 = K.model_xy(-0.69, 1.75), K.model_xy(0.69, 1.75)   # (−34.5, 87.5), (34.5, 87.5)
HOLE_1, HOLE_2 = "G8", "N8"
O1, O2 = K.hole(HOLE_1), K.hole(HOLE_2)        # (−40, 90), (30, 90)
C = O2[0] - O1[0]                              # 70
RB = 0.7 * K.UNIT                              # 구동 바퀴 반지름 35
NSL = 10                                       # 홈 수
STEP_DEG = 360.0 / NSL                         # 한 칸 36도
TOOTH_A = math.radians(45.0)                   # 톱니 자리(구동 바퀴 몸 좌표, θ = 0 일 때)
TOOTH_R, TOOTH_T, TOOTH_H = 2.5, 1.5, 4.0      # 뿌리 반폭·끝 반폭·둘레 밖 높이(모델 2.5·1.5·2.5 — 출력에 맞게 키움)
REL_A = math.radians(24.0)                     # 톱니 양옆 파임의 반각
REL_D = 4.5                                    # 파임 깊이
REL_RAMP = math.radians(2.9)
SLOT_HALF = 3.4                                # 홈 반폭(톱니 뿌리 반폭 2.5 + 틈 0.9: 잠금 틈 안에서 따라 도는 바퀴가 어긋나 있어도 톱니가 들어가게)
SLOT_FLOOR = 30.0                              # 홈 바닥의 반지름
RC = 39.5                                      # 따라 도는 바퀴의 바탕 반지름(뿔이 이 안에서 만나요)
CL = 0.4                                       # 오목 호와 구동 둘레 사이 틈(축이 ±0.3 놀아도 안 닿게)
TOL = 1e-5                                     # 닿았다고 보는 겹친 넓이(mm²)

GT = 8.0                                       # 바퀴 두께
RIM = 3.0                                      # 윤곽 ~ 창 사이 살
HUB_R = 9.5
SPOKE_W = 6.0
R_H = 22.0                                     # 손잡이·표시 꼬치 구멍(축에서)
PAD_R = 5.5
HOLE_FLOOR = 1.0
DIMPLE_R, DIMPLE_D = 1.7, 1.5                  # 칸 표시 오목 점
A_HANDLE = TOOTH_A + math.pi                   # 손잡이 구멍 자리(톱니 반대쪽, 몸 좌표)
A_MARK = math.radians(STEP_DEG / 2)            # 표시 꼬치 구멍 자리(첫 홈 방향, 따라 도는 바퀴 몸 좌표)

POST_D = 10.0
BORE_CLR = 0.2
BORE_D = POST_D + 2 * BORE_CLR                 # 10.4
PL_R = 8.0
PL_T = 3.0
BOSS_T = 1.0
WASH_R = 9.0
WASH_T = 2.5

G_Z0 = PL_T + BOSS_T                           # 4
G_Z1 = G_Z0 + GT                               # 12
POST_Z1 = G_Z1 + 0.3                           # 12.3
W_Z1 = POST_Z1 + WASH_T                        # 14.8
SK_LEN = 25
SK_Z0, SK_Z1 = -K.BOARD_T, SK_LEN - K.BOARD_T  # −6, 19
HANDLE_LEN = 30
MARK_LEN = 20
HD_Z0 = G_Z0 + HOLE_FLOOR                      # 5
HD_Z1 = HD_Z0 + HANDLE_LEN                     # 35
MK_Z1 = HD_Z0 + MARK_LEN                       # 25


# ═════════════════ 바퀴 윤곽 ═════════════════
def _open(g, w=0.4):
    """가는 부스러기·뾰족한 끝 없애기(깎기만 함): 폭 2w 보다 가는 곳이 없어져요"""
    g = g.buffer(-w, 16).buffer(w, 16)
    return max(K.D.polys(g), key=lambda p: p.area)


@lru_cache(None)
def outline_b():
    """구동 바퀴 윤곽(몸 좌표, 톱니 = 45도): 원 + 톱니 하나 + 톱니 양옆 파임"""
    pts = []
    n = 720
    aw, at = TOOTH_R / RB, TOOTH_T / RB
    for i in range(n):
        a = i / n * TAU
        ad = abs(math.atan2(math.sin(a - TOOTH_A), math.cos(a - TOOTH_A)))
        r = RB
        if ad < REL_A:
            r = RB - REL_D * min(1.0, (REL_A - ad) / REL_RAMP)
        if ad < aw:
            tt = 1.0 if ad <= at else 1 - (ad - at) / (aw - at)
            r = max(r, RB - REL_D + (TOOTH_H + REL_D) * tt)
        pts.append((r * math.cos(a), r * math.sin(a)))
    return _open(Polygon(pts).buffer(0), 0.3)


@lru_cache(None)
def outline_c():
    """따라 도는 바퀴 윤곽(몸 좌표): 바탕 원에서 오목 호 10개(가운데 k·36도)와 홈 10개((k+½)·36도)를 뺀 모양"""
    g = Point(0, 0).buffer(RC, 256)
    arcs = [Point(C * math.cos(k * TAU / NSL), C * math.sin(k * TAU / NSL)).buffer(RB + CL, 256) for k in range(NSL)]
    g = g.difference(unary_union(arcs))
    sl = [affinity.rotate(box(SLOT_FLOOR, -SLOT_HALF, RC + 5, SLOT_HALF), (k + 0.5) * TAU / NSL, origin=(0, 0), use_radians=True) for k in range(NSL)]
    return _open(g.difference(unary_union(sl)).buffer(0))


@lru_cache(maxsize=6000)
def _b_rot(th):
    return affinity.rotate(outline_b(), -th, origin=(0, 0), use_radians=True)


def _c_at(phi, dx=0.0, dy=0.0):
    return affinity.translate(affinity.rotate(outline_c(), phi, origin=(0, 0), use_radians=True), C + dx, dy)


def overlap(th, phi, dx=0.0, dy=0.0):
    """구동 바퀴를 th(시계 방향으로 돈 각, 라디안), 따라 도는 바퀴를 phi(반시계로 돈 각)에 놓았을 때 두 윤곽이 겹친 넓이(mm²)"""
    return _b_rot(th).intersection(_c_at(phi, dx, dy)).area


class Jam(Exception):
    pass


def resolve(th, phi, dx=0.0, dy=0.0):
    """구동 바퀴가 th 에 오면 따라 도는 바퀴가 부딪혀서 밀리는 자리: 겹치지 않는 가장 가까운 각(앞으로든 뒤로든)"""
    if overlap(th, phi, dx, dy) <= TOL:
        return phi
    best = None
    for sg in (1, -1):
        lo, hi, k = 0.0, 0.002, 0
        while overlap(th, phi + sg * hi, dx, dy) > TOL and k < 80:
            lo, hi, k = hi, hi + 0.002, k + 1
        if k >= 80:
            continue
        for _ in range(18):
            m = (lo + hi) / 2
            if overlap(th, phi + sg * m, dx, dy) > TOL:
                lo = m
            else:
                hi = m
        if best is None or hi < abs(best):
            best = sg * hi
    if best is None:
        raise Jam(th)
    return phi + best


def track(ths, phi0, dx=0.0, dy=0.0):
    """구동 각 목록(라디안, 작은 것부터)을 따라가며 따라 도는 바퀴가 실제로 밀려 도는 각(라디안)을 구함. 못 지나가면 Jam"""
    out, p = [], phi0
    for th in ths:
        p = resolve(th, p, dx, dy)
        out.append(p)
    return out


# ═════════════════ 움직임(표시용 자세) ═════════════════
PUSH_STEP = 0.25         # 도
PUSH_MAX = 110.0         # 도


@lru_cache(None)
def push_table():
    """θ = 0 ~ 110도(0.25도 간격)에서 따라 도는 바퀴가 밀려 도는 각(도). 시작은 쉬는 자리(0)"""
    ths = [math.radians(i * PUSH_STEP) for i in range(int(PUSH_MAX / PUSH_STEP) + 1)]
    return [math.degrees(p) for p in track(ths, 0.0)]


@lru_cache(None)
def push_window():
    """(밀기 시작 θ, 밀기 끝 θ) 도: 처음 움직인 각, 마지막으로 움직인 각"""
    t = push_table()
    mv = [i * PUSH_STEP for i in range(1, len(t)) if abs(t[i] - t[i - 1]) > 1e-3]
    return mv[0] - PUSH_STEP, mv[-1]


BLEND = 10.0


def phi_disp(theta):
    """구동 각 theta(라디안, 풀어서)에서 따라 도는 바퀴 자세(라디안, 풀어서): 밀기 구간은 실제로 밀어 구한 표,
    끝난 뒤에는 잠긴 자리(36도의 배수)로 부드럽게 앉혀요(틈 안에서)"""
    q = math.floor(theta / TAU)
    t = math.degrees(theta - q * TAU)
    tab = push_table()
    x1 = push_window()[1]
    if t <= x1:
        u = t / PUSH_STEP
        i = min(int(u), len(tab) - 2)
        f = tab[i] + (tab[i + 1] - tab[i]) * (u - i)
    else:
        last = tab[int(x1 / PUSH_STEP)]
        s = min(1.0, (t - x1) / BLEND)
        s = s * s * (3 - 2 * s)
        f = last + (STEP_DEG - last) * s
    return (q * STEP_DEG + f) / DEG


def handle_pt(th):
    a = A_HANDLE - th
    return O1[0] + R_H * math.cos(a), O1[1] + R_H * math.sin(a)


def mark_pt(th):
    a = A_MARK + phi_disp(th)
    return O2[0] + R_H * math.cos(a), O2[1] + R_H * math.sin(a)


# ═════════════════ 바퀴 평면·입체 ═════════════════
def _windows(outline, spoke_angles, pad_pt):
    reg = outline.buffer(-RIM, 32).difference(Point(0, 0).buffer(HUB_R, 64))
    sp = [affinity.rotate(box(0, -SPOKE_W / 2, RB + 6, SPOKE_W / 2), a, origin=(0, 0), use_radians=True) for a in spoke_angles]
    sp.append(Point(*pad_pt).buffer(PAD_R, 48))
    w = reg.difference(unary_union(sp))
    w = w.buffer(-1.2, 16).buffer(1.2, 16)
    return unary_union([p for p in K.D.polys(w) if p.area > 12.0]) if not w.is_empty else w


def _polar(r, a):
    return r * math.cos(a), r * math.sin(a)


@lru_cache(None)
def win_b():
    sp = [TOOTH_A + k * math.pi / 2 for k in range(4)]
    return _windows(outline_b(), sp, _polar(R_H, A_HANDLE))


@lru_cache(None)
def win_c():
    sp = [(k + 0.5) * TAU / NSL for k in range(NSL)]
    return _windows(outline_c(), sp, _polar(R_H, A_MARK))


def dimples():
    """칸 표시: 표시 꼬치 자리 말고 나머지 홈 방향 9곳 바퀴살 위의 오목 점"""
    return unary_union([Point(*_polar(R_H, (k + 0.5) * TAU / NSL)).buffer(DIMPLE_R, 24) for k in range(1, NSL)])


@lru_cache(None)
def plan_b(hole=True):
    g = outline_b().difference(win_b()).difference(Point(0, 0).buffer(BORE_D / 2, 96))
    return g.difference(K.fit_hole(*_polar(R_H, A_HANDLE))) if hole else g


@lru_cache(None)
def plan_c(hole=True):
    g = outline_c().difference(win_c()).difference(Point(0, 0).buffer(BORE_D / 2, 96))
    return g.difference(K.fit_hole(*_polar(R_H, A_MARK))) if hole else g


def wheel_b_body():
    """뽑는 자세: 손잡이 구멍이 막힌 뒷면이 바닥"""
    return K.prism(plan_b(False), 0, HOLE_FLOOR + 0.01) + K.prism(plan_b(True), HOLE_FLOOR, GT)


def wheel_c_body():
    """뽑는 자세: 표시 구멍이 막힌 뒷면이 바닥, 앞면에 칸 표시 오목 점 9개"""
    return (K.prism(plan_c(False), 0, HOLE_FLOOR + 0.01) + K.prism(plan_c(True), HOLE_FLOOR, GT - DIMPLE_D)
            + K.prism(plan_c(True).difference(dimples()), GT - DIMPLE_D - 0.01, GT))


def wheel_b_at(th):
    return wheel_b_body().rotate((0, 0, -math.degrees(th))).translate((O1[0], O1[1], G_Z0))


def wheel_c_at(th):
    return wheel_c_body().rotate((0, 0, math.degrees(phi_disp(th)))).translate((O2[0], O2[1], G_Z0))


def b2d(th, hole=True):
    return affinity.translate(affinity.rotate(plan_b(hole), -th, origin=(0, 0), use_radians=True), *O1)


def c2d(th, hole=True):
    return affinity.translate(affinity.rotate(plan_c(hole), phi_disp(th), origin=(0, 0), use_radians=True), *O2)


# ═════════════════ 받침판 · 큰 멈춤 고리 ═════════════════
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
    dict(file="068-wheel-drive.stl", label="구동 바퀴(왼쪽, 손으로 돌리는 쪽, 톱니 하나·손잡이 구멍 달림)", count=1, make=wheel_b_body,
         pose="손잡이 구멍이 막힌 뒷면을 바닥에 놓고 납작하게 뽑아요. 서포트(출력할 때 허공을 받쳐 주는 가는 기둥)는 필요 없어요"),
    dict(file="068-wheel-driven.stl", label="따라 도는 바퀴(오른쪽, 홈 10개·칸 표시·표시 구멍 달림)", count=1, make=wheel_c_body,
         pose="표시 구멍이 막힌 뒷면을 바닥에 놓고 납작하게 뽑아요(오목 점이 있는 앞면이 위). 서포트 없이 뽑혀요"),
    dict(file="068-plate.stl", label="받침판(기둥 2개 달림)", count=1, make=plate_print,
         pose="판을 바닥에, 기둥이 위로 서게 뽑아요. 서포트 없이 뽑혀요"),
    dict(file="068-washer.stl", label=f"큰 멈춤 고리(지름 {2 * WASH_R:g} mm, 바퀴가 빠지지 않게 눌러 줘요)", count=2, make=washer_print, pose="납작하게 뽑아요"),
]
SKEWERS = [
    dict(len=SK_LEN, count=2, use="바퀴 축(받침판 기둥 속을 지나 뒤판에 꽂음, 뒤끝 = 뒤판 뒷면)", at=[HOLE_1, HOLE_2]),
    dict(len=HANDLE_LEN, count=1, use="손잡이(구동 바퀴 손잡이 구멍에 끝까지 꽂음)", at=[]),
    dict(len=MARK_LEN, count=1, use="표시 꼬치(따라 도는 바퀴 표시 구멍에 끝까지 꽂음, 칸을 세는 표시)", at=[]),
]
RINGS = {2: 0, 4: 0}
BUY = []

# ═════════════════ 안내 글 ═════════════════
GUIDE = dict(
    principle="왼쪽의 구동 바퀴(손으로 돌리는 바퀴)는 둘레에 톱니가 딱 하나뿐이에요. 오른쪽의 따라 도는 바퀴에는 홈이 10개 있고, 홈과 홈 사이 둘레는 구동 바퀴의 둥근 둘레와 같은 휜 정도(곡선)로 오목하게 파여 있어요. "
              "구동 바퀴를 돌리면 한 바퀴 중 대부분은 구동 바퀴의 둥근 둘레가 따라 도는 바퀴의 오목한 곳에 딱 맞게 들어가 따라 도는 바퀴를 꼼짝 못 하게 잠가 줘요. "
              "그러다 톱니가 홈에 들어가면 홈 벽을 밀어 따라 도는 바퀴를 한 칸(36도)만 돌리고 홈에서 빠져나가요. 톱니 곁의 파인 곳은 따라 도는 바퀴의 뿔(홈과 홈 사이에 뾰족하게 남은 부분)이 지나가는 자리예요. "
              "그래서 구동 바퀴를 10바퀴 돌려야 따라 도는 바퀴가 한 바퀴를 돌고, 한 바퀴 중 아주 잠깐만 움직이고 나머지 시간은 멈춰 있어요.",
    steps=[
        f"꼬치를 {SK_LEN} mm 로 2개, {HANDLE_LEN} mm 로 1개, {MARK_LEN} mm 로 1개 잘라요. 자른 끝은 사포로 다듬어요.",
        f"받침판을 기둥이 앞으로 오게 뒤판 앞면에 대고, 두 기둥을 {HOLE_1}, {HOLE_2} 구멍 자리에 맞춰요. "
        f"{SK_LEN} mm 꼬치를 앞에서 기둥 구멍에 꽂아 뒤판까지 밀어요. 꼬치 뒤끝이 뒤판 뒷면과 같아지면 멈춰요.",
        f"구동 바퀴(톱니가 하나인 것)를 손잡이 구멍이 앞으로 오게 {HOLE_1} 기둥에 끼워요. 톱니가 위쪽 오른쪽을 보게 둬요.",
        f"따라 도는 바퀴를 칸 표시(앞면의 작은 오목 점)가 앞으로 오게 {HOLE_2} 기둥에 끼워요. 표시 꼬치를 꽂을 구멍(표시 구멍)이 있는 바퀴살이 오른쪽 위를 보게 하고, 오목한 곳 하나가 구동 바퀴의 둥근 둘레를 마주 보게 놓아요. "
        "톱니는 아직 홈에 들어가기 전이에요.",
        "큰 멈춤 고리를 두 꼬치에 하나씩 끼워 기둥 끝에 닿을 때까지 밀어요. 이제 바퀴가 앞으로 빠지지 않아요.",
        f"{HANDLE_LEN} mm 꼬치를 구동 바퀴의 손잡이 구멍에, {MARK_LEN} mm 꼬치를 따라 도는 바퀴의 표시 구멍에 앞에서 끝까지 꽂아요.",
        "손잡이를 천천히 돌려요. 톱니가 홈에 들어갈 때만 따라 도는 바퀴가 한 칸 돌고, 나머지는 멈춰 있어요. 표시 꼬치가 한 바퀴 도는 데 손잡이를 몇 바퀴 돌리는지 세어 봐요.",
    ],
    ask=["손잡이를 한 바퀴 돌릴 때 따라 도는 바퀴는 몇 도 돌고, 몇 번 움직이나요? 따라 도는 바퀴가 한 바퀴 돌려면 손잡이를 몇 바퀴 돌려야 하나요?",
         "따라 도는 바퀴가 멈춰 있는 동안 손으로 살짝 돌려 봐요. 얼마나 움직이나요? 구동 바퀴의 둥근 둘레와 오목한 곳은 어떤 일을 하나요?"],
    simplify=[
        f"축 사이는 모델 {MODEL_C:g} mm 를 구멍 격자(10 mm)에 맞춰 {C:g} mm 로 했어요. 두 축은 모델 자리(가로 ±{MODEL_C / 2:g} mm, 높이 {MODEL_O1[1]:g} mm)에서 "
        f"왼쪽 축은 왼쪽으로 {MODEL_O1[0] - O1[0]:g} mm, 오른쪽 축은 왼쪽으로 {MODEL_O2[0] - O2[0]:g} mm, 위로 {O1[1] - MODEL_O1[1]:g} mm 옮겨 구멍 {HOLE_1}·{HOLE_2} 에 맞췄어요.",
        f"바퀴 반지름 {RB:g} mm, 홈 10개, 한 바퀴에 한 칸은 모델과 같아요. 출력할 때 걸리지 않게 오목한 곳과 둥근 둘레 사이에 {CL:g} mm 틈을 뒀고, "
        f"톱니는 모델보다 높게({TOOTH_H:g} mm) 하고 홈은 조금 넓게(폭 {2 * SLOT_HALF:g} mm) 했어요. 그래서 잠긴 동안 따라 도는 바퀴가 아주 조금(4° 이하) 흔들려요.",
        "모델은 미리 계산한 표로 움직여요. 여기서는 두 바퀴의 모양을 실제로 맞대어 밀어 보며 따라 도는 바퀴가 도는 각을 계산했어요. 그래서 밀기 시작·끝 각이 모델과 조금 달라요.",
        f"모델의 쇠 축 대신 받침판의 굵은 기둥(지름 {POST_D:g} mm) 둘레를 바퀴가 돌아요. 기둥 속은 꼬치가 지나 뒤판에 꽂혀요. 받침판이 두 기둥 사이를 정확히 지켜 줘요.",
        f"손잡이 꼬치와 표시 꼬치는 모델에 없어요. 손잡이는 구동 바퀴에서 톱니 반대쪽, 표시 꼬치는 따라 도는 바퀴의 첫 홈 방향 바퀴살에 축에서 {R_H:g} mm 떨어뜨려 꽂아요. "
        "바퀴 속은 바퀴살과 창으로 비웠고, 따라 도는 바퀴 앞면에는 나머지 9칸을 세도록 작은 오목 점을 팠어요. 모델에 있는 전시대(받침 단)와 화살표 판은 만들지 않았어요.",
    ],
    note="두 바퀴는 구멍이 막힌 뒷면을 바닥에, 받침판은 판을 바닥에(기둥이 위로), 큰 멈춤 고리는 납작하게 놓고 뽑아요. 서포트 없이 뽑혀요. "
         "톱니와 홈 둘레가 가늘어서 벽 3겹 이상, 속 채움 20% 를 권해요. 홈 속과 톱니를 사포로 살짝 다듬으면 더 부드럽게 돌아요. "
         "두 바퀴는 모양이 달라요: 톱니가 하나인 쪽이 구동 바퀴(손잡이), 홈이 10개인 쪽이 따라 도는 바퀴예요.",
)


# ═════════════════ 그림 ═════════════════
def _pitch_circle(cx, cy, r):
    return Point(cx, cy).buffer(r, 96)


def _scene(f, th, title, sub):
    f.board(cols=("B", "S"), rows=(3, 14))
    f.path(plate_plan(), "#eef1f5", "#94a3b8", 0.9)
    f.printed(b2d(th))
    f.printed(c2d(th), 0.85)
    for p in (O1, O2):
        f.path(washer_plan(*p), "#ffffff", "#c2410c", 1.0, 0.95)
        f.skewer_end(*p, dy=-13.0)
    f.skewer_end(*handle_pt(th), name="", dy=0)
    f.skewer_end(*mark_pt(th), name="", dy=0)
    f.arc_arrow(*O1, RB + 8, 150, 100)
    f.arc_arrow(*O2, RB + 8, 30, 80)
    X, _ = f.xy(-5, 0)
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
    f.text(20, 50, "주황 빗금 = 출력 바퀴(왼쪽 구동, 오른쪽 따라 도는 바퀴), 회색 = 받침판, 흰 고리 = 큰 멈춤 고리.", "s", "start", px=True)
    f.text(20, 68, f"갈색 원 = 꼬치 끝, 파란 글자 = 꽂는 구멍. 왼쪽은 손잡이 꼬치, 오른쪽은 칸을 세는 표시 꼬치예요(축에서 {R_H:g} mm).", "s", "start", px=True)
    sc = 2.6
    oy = 178 + sc * 150
    f.at(18 + sc * 98, oy, sc)
    _scene(f, math.radians(-8), "쉬는 때: 둥근 둘레가 오목한 곳에 맞아 잠가요", "톱니는 아직 홈에 들어가기 전이에요")
    f.at(518 + sc * 98, oy, sc)
    _scene(f, math.radians(48), "미는 때: 톱니가 홈 벽을 밀어요", "따라 도는 바퀴가 한 칸(36도) 도는 중이에요")
    # 그래프
    gy0 = oy - sc * 30 + 50
    f.text(20, gy0, "손잡이를 같은 빠르기로 한 바퀴 돌릴 때 따라 도는 바퀴가 돈 각(구동 바퀴 한 바퀴 = 360도)", "h", "start", px=True)
    gx, gw, gh = 90, 880, 190
    gtop = gy0 + 26
    hi = 40.0

    def P(deg, v):
        return gx + gw * deg / 360.0, gtop + gh * (hi - v) / hi
    f.raw(f'<rect x="{gx}" y="{gtop}" width="{gw}" height="{gh}" fill="#f8fafc" stroke="#cbd5e1"/>')
    for v in (0, 12, 24, 36):
        X0, Y = P(0, v)
        X1, _ = P(360, v)
        f.raw(f'<line x1="{X0:.1f}" y1="{Y:.1f}" x2="{X1:.1f}" y2="{Y:.1f}" stroke="#e2e8f0" stroke-width="1"/>')
        f.text(X0 - 6, Y + 4, f"{v}도", "s", "end", px=True)
    for d in range(0, 361, 45):
        X, Y = P(d, 0)
        f.text(X, Y + 16, f"{d}도", "s", px=True)
    s0, s1 = push_window()
    xa, _ = P(s0, 0)
    xb, _ = P(s1, 0)
    f.raw(f'<rect x="{xa:.1f}" y="{gtop}" width="{xb - xa:.1f}" height="{gh}" fill="#fde68a" fill-opacity="0.5"/>')
    pts = [P(i / 4, math.degrees(phi_disp(math.radians(i / 4)))) for i in range(0, 1441)]
    f.raw(f'<polyline points="{" ".join(f"{x:.1f},{y:.1f}" for x, y in pts)}" fill="none" stroke="#c2410c" stroke-width="2.4"/>')
    f.text((xa + xb) / 2, gtop + 18, f"미는 동안 {s0:.0f}~{s1:.0f}도", "s", px=True)
    f.text(P(220, 0)[0], P(0, 36)[1] - 8, "잠긴 동안(멈춰 있어요) 약 %.0f도" % (360 - (s1 - s0)), "s", px=True)
    f.text(gx + gw / 2, gtop + gh + 34, "한 바퀴 중 짧은 구간(노란 띠)에서만 36도 올라가고, 나머지는 멈춰 있어요. 10바퀴를 돌려야 360도(한 바퀴)가 돼요.", "s", px=True)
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
    for z, nme in [(-3, "뒤판 6"), ((G_Z0 + G_Z1) / 2, f"바퀴 {GT:g}"), ((POST_Z1 + W_Z1) / 2 + 1.5, "큰 고리 2.5")]:
        f.text(zx(z), ytop - 8, nme, "s", px=True)
    f.label(PL_T / 2, -PL_R + 1, -2, -hw - 4, "받침판 3", "end", "s")
    f.label(PL_T + BOSS_T / 2, -PL_R + 1, 6, -hw - 4, "턱 1", "start", "s")
    f.text(zx(SK_Z1) + 6, oy2 + 4, f"축 꼬치 {SK_LEN} mm (뒤판 앞으로 {SK_Z1:g} mm)", "s", "start", px=True)
    f.text(zx(HD_Z1) + 6, oy2 - sv * R_H + 4, f"손잡이 꼬치 {HANDLE_LEN} mm", "s", "start", px=True)
    tx = zx(HD_Z1) + 200
    for i, ln in enumerate([f"바퀴 구멍 Ø{BORE_D:g}, 기둥 Ø{POST_D:g}: 한쪽 틈 {BORE_CLR:g} mm",
                            f"기둥 속 꼬치 구멍 Ø{K.FIT_D:g}(꼭 끼움)",
                            f"바퀴 앞뒤로 놀 틈 {POST_Z1 - G_Z1:.1f} mm(턱과 큰 고리 사이)",
                            f"손잡이·표시 구멍은 막힌 구멍(바닥 {HOLE_FLOOR:g} mm)",
                            f"꼬치: {SK_LEN} mm 2개, {HANDLE_LEN} mm 1개, {MARK_LEN} mm 1개",
                            "작은 멈춤 고리는 안 써요(큰 고리를 출력)"]):
        f.text(tx, ytop + 10 + 20 * i, ln, "s", "start", px=True)
    f.h = ybot + 70
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1020, 900)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품과 치수(mm)", "h", "start", px=True)
    s1 = 3.4
    GY = 280
    for gx, plan, ttl in [(280, plan_b(True), "① 구동 바퀴 1개(톱니 하나, 손잡이 구멍)"), (760, plan_c(True), "② 따라 도는 바퀴 1개(홈 10개, 표시 구멍)")]:
        f.at(gx, GY, s1)
        f.text(gx, 62, ttl, "t", px=True)
        f.printed(plan)
    f.at(280, GY, s1)
    f.path(_pitch_circle(0, 0, RB), "none", "#dc2626", 0.8, dash="3 2")
    f.label(RB * math.cos(0.2), RB * math.sin(0.2), 38, -8, f"반지름 {RB:g}", "start")
    ta = TOOTH_A
    f.label((RB + TOOTH_H) * math.cos(ta), (RB + TOOTH_H) * math.sin(ta), 8, 46, f"톱니(높이 {TOOTH_H:g}, 뿌리 폭 {2 * TOOTH_R:g})", "start")
    f.label(*_polar(RB - 1, ta + 0.35), -26, 50, f"톱니 옆 파임(깊이 {REL_D:g})", "end")
    f.label(*_polar(R_H, A_HANDLE), -40, -32, f"손잡이 구멍 Ø{K.FIT_D:g}", "end")
    f.label(-BORE_D / 2 * 0.7, -BORE_D / 2 * 0.7, -22, -56, f"기둥 구멍 Ø{BORE_D:g}", "end")
    f.at(760, GY, s1)
    f.label(*_polar(R_H, A_MARK), 30, 46, f"표시 구멍 Ø{K.FIT_D:g}", "start")
    f.label(*_polar(SLOT_FLOOR + 2, (1.5) * TAU / NSL), -44, 47, f"홈 폭 {2 * SLOT_HALF:g}", "end")
    f.label(*_polar(R_H, 7.5 * TAU / NSL), 28, -50, "칸 표시 점(9곳)", "start")
    f.label(-C + RB + CL + 1, 0, -50, -42, f"오목한 곳(반지름 {RB + CL:g}, 틈 {CL:g})", "end")
    f.text(520, GY + s1 * 58 + 34, f"두께 {GT:g}, 칸 표시 점 깊이 {DIMPLE_D:g}, 홈 깊이 약 {RC - SLOT_FLOOR - 3:.0f}. 빨간 점선 = 구동 바퀴의 둥근 둘레(반지름 {RB:g}). 따라 도는 바퀴의 오목한 곳이 이 둘레에 맞아 잠가요.", "s", px=True)
    f.text(520, GY + s1 * 58 + 52, "홈 10개는 36도마다, 오목한 곳은 홈과 홈 사이에 있어요. 모두 256 mm 출력판 안에 들어가요.", "s", px=True)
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
    f.text(740, py - 50, "④ 큰 멈춤 고리 2개(납작하게)", "t", px=True)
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
    bx = outline_c().bounds
    f.text(x0, yy, f"작은 멈춤 고리(공용)는 쓰지 않아요. 출력한 큰 멈춤 고리 2개가 바퀴를 잡아요. 더 살 것: 없음. 따라 도는 바퀴는 가로 약 {bx[2] - bx[0]:.0f} mm, 세로 약 {bx[3] - bx[1]:.0f} mm 예요.", "s", "start", px=True)
    f.h = yy + 24
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    th = math.radians(-8)
    g1, g2 = b2d(th), c2d(th)
    pl = plate_plan()
    posts = [Point(*p).buffer(POST_D / 2, 48) for p in (O1, O2)]
    ws = [washer_plan(*p) for p in (O1, O2)]
    hd = Point(*handle_pt(th)).buffer(K.SKEWER_D / 2 + 0.4, 32)
    mk = Point(*mark_pt(th)).buffer(K.SKEWER_D / 2 + 0.4, 32)
    sk = [HOLE_1, HOLE_2]
    ax = [("뒤판", K.BOARD_T, "board"), ("판3", PL_T, "old"), ("턱1", BOSS_T, "old")]
    ST = "꼬치 옆모습(왼쪽이 뒤판, 오른쪽이 앞)"
    steps = [
        dict(cap=f"받침판을 기둥이 앞으로 오게 대고, 기둥 구멍을 {HOLE_1}·{HOLE_2} 에 맞춰요. {SK_LEN} mm 꼬치를 앞에서 꽂아 뒤판 뒷면까지 밀어요.",
             new=[pl] + posts, sk=sk, stack=[("뒤판", K.BOARD_T, "board"), ("받침판+기둥", POST_Z1, "new")], stack_title=ST),
        dict(cap=f"구동 바퀴를 손잡이 구멍이 앞으로 오게 {HOLE_1} 기둥에 끼워요. 톱니가 위쪽 오른쪽을 보게 둬요.",
             new=[g1], old=[pl] + posts, sk_old=sk, stack=ax + [(f"바퀴 {GT:g}", GT, "new")], stack_title=ST),
        dict(cap=f"따라 도는 바퀴를 칸 표시가 앞으로 오게 {HOLE_2} 기둥에 끼워요. 오목한 곳이 구동 바퀴의 둥근 둘레를 마주 보게 놓아요.",
             new=[g2], old=[pl, g1] + posts, sk_old=sk, stack=ax + [(f"바퀴 {GT:g}", GT, "new")], stack_title=ST),
        dict(cap="큰 멈춤 고리를 두 꼬치에 끼워 기둥 끝까지 밀어요. 바퀴가 빠지지 않아요.",
             new=ws, old=[pl, g1, g2], sk_old=sk, stack=ax + [("바퀴", GT, "old"), ("", POST_Z1 - G_Z1, "gap"), ("큰 고리", WASH_T, "new")], stack_title=ST),
        dict(cap=f"손잡이 꼬치({HANDLE_LEN} mm)와 표시 꼬치({MARK_LEN} mm)를 두 바퀴의 구멍에 끝까지 꽂아요.",
             new=[hd, mk], old=[pl, g1, g2] + ws, sk_old=sk,
             stack=[("구멍 바닥", HOLE_FLOOR, "old"), (f"바퀴 속 {GT - HOLE_FLOOR:g}", GT - HOLE_FLOOR, "old"), (f"앞으로 {HD_Z1 - G_Z1:g}", HD_Z1 - G_Z1, "new")],
             stack_title="손잡이 꼬치 옆모습", rod=False),
        dict(cap="손잡이를 천천히 돌려요. 톱니가 홈에 들어갈 때만 오른쪽 바퀴가 한 칸 돌아요.",
             old=[pl, g1, g2, hd, mk] + ws, sk_old=sk,
             spin=[(O1[0], O1[1], RB + 8, 150, 100), (O2[0], O2[1], RB + 8, 30, 80)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("B", "S"), rows=(3, 14), turn=0, per_row=3, pw=320,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def _thin(g, w=0.8):
    """폭 w 보다 가는 조각(부스러기·뾰족한 끝)의 가장 큰 넓이"""
    lost = g.difference(g.buffer(-w / 2, 16).buffer(w / 2, 16))
    return max([p.area for p in K.D.polys(lost)] + [0.0])


def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지"""
    import io
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


def _statics():
    st = dict(뒤판=K.prism(box(-115, 3, 115, 173), -K.BOARD_T, 0.0), 받침판=plate_solid())
    for nm, p in ((HOLE_1, O1), (HOLE_2, O2)):
        st[f"꼬치{nm}"] = sk_solid(p, SK_Z0, SK_Z1)
        st[f"와셔{nm}"] = washer_at(p)
    return st


def _free_range(th, phi_rest):
    """구동 바퀴를 th 에 세워 두고 따라 도는 바퀴를 phi_rest 에서 양쪽으로 돌려 처음 닿는 각(도): (뒤쪽, 앞쪽). 처음부터 닿으면 None"""
    if overlap(th, phi_rest) > TOL:
        return None
    out = []
    for sg in (-1, 1):
        lo, hi = 0.0, 0.002
        while overlap(th, phi_rest + sg * hi) <= TOL and hi < 0.4:
            lo, hi = hi, hi * 2
        for _ in range(20):
            m = (lo + hi) / 2
            if overlap(th, phi_rest + sg * m) > TOL:
                hi = m
            else:
                lo = m
        out.append(lo * DEG)
    return tuple(out)


def check():
    rows = []
    n1, n2 = K.name_of(*O1), K.name_of(*O2)
    rows.append(K.row("축 자리가 뒤판 구멍 위, 축 사이가 격자(10 mm)의 배수",
                      n1 == HOLE_1 and n2 == HOLE_2 and abs(C % K.PITCH) < 1e-9 and O1[1] == O2[1] and abs(C - MODEL_C) <= 1.0 + 1e-9,
                      f"두 축은 {n1}, {n2} 구멍 위, 축 사이 {C:g} mm(3D 모델 {MODEL_C:g} mm 보다 {C - MODEL_C:g} mm 늘림), 두 축 같은 높이 {O1[1]:g} mm"))
    # 구동 한 바퀴를 실제로 밀어서 여러 번 돌려 본다(따라 도는 바퀴 주기 = 36도이므로 각을 36도로 접어서 이어 붙임)
    gains, p, tabs = [], 0.0, []
    for rev in range(4):
        ths = [math.radians(i * 0.5) for i in range(0, 721)]
        res = track(ths, p)
        gains.append((res[-1] - p) * DEG)
        tabs.append([x * DEG for x in res])
        p = res[-1] - (math.radians(STEP_DEG) if res[-1] > math.radians(STEP_DEG / 2) else 0.0)
    t0 = tabs[1]
    mv = [i * 0.5 for i in range(1, 721) if abs(t0[i] - t0[i - 1]) > 1e-3]
    s0, s1 = mv[0] - 0.5, mv[-1]
    rows.append(K.row("구동 한 바퀴에 따라 도는 바퀴가 36도(한 칸) 도는지 — 두 바퀴 윤곽을 실제로 맞대어 밀어 보며, 4바퀴 이어서",
                      all(abs(g - STEP_DEG) < 0.2 for g in gains[1:]) and abs(sum(gains) - 4 * STEP_DEG) < 2.0,
                      "바퀴마다 따라 도는 바퀴가 돈 각: " + ", ".join(f"{g:.2f}도" for g in gains) + f" (첫 바퀴는 쉬는 자리 0도에서 시작해 잠금 틈만큼 모자라 끝나고, 둘째 바퀴부터 36.00도로 이어져요. 한 칸 = 360/{NSL} = {STEP_DEG:g}도, 10바퀴면 {10 * gains[1]:.0f}도 = 한 바퀴)"))
    rows.append(K.row("밀기 구간과 잠긴 구간: 한 바퀴 중 밀기는 일부(모델은 28~72도, 한 바퀴의 12%)",
                      10 <= s0 and 25 <= s1 - s0 <= 60,
                      f"밀기: 구동 {s0:.1f}도 ~ {s1:.1f}도({s1 - s0:.1f}도 동안, 한 바퀴의 {(s1 - s0) / 3.6:.0f}%), 잠김: 나머지 {360 - (s1 - s0):.1f}도. "
                      f"밀기 때 따라 도는 바퀴 가장 빠른 때 구동의 {max((t0[i] - t0[i - 1]) / 0.5 for i in range(1, 721)):.2f}배"))
    # 한 바퀴 전체(0.25도 간격) 겹침 — 표시 자세(밀기 표 + 잠금 자리로 앉히기)로
    ths = [math.radians(i * 0.25) for i in range(0, 1441)]
    ovmax = max(overlap(th, phi_disp(th)) for th in ths)
    rows.append(K.row("한 바퀴 전체(0.25도 간격 1441 곳) 두 바퀴 윤곽이 겹치지 않음(밀기 구간은 서로 닿기만 함)", ovmax < 1e-3,
                      f"겹친 넓이 최대 {ovmax:.6f} mm², 밀기 표는 0.25도 간격"))
    # 축이 놀아도: 처음 자리 어긋남 × 축 사이 어긋남 → 실제로 밀어 지나가 보기
    free = _free_range(math.radians(200), 0.0)
    play = free[0] + free[1] if free else 99.0
    worst = dict(gain=(99.0, -99.0), step=0.0, end=(99.0, -99.0), lock=0.0)
    cases = 0
    half = min(free) * 0.9 if free else 0.0
    offs = [(0.0, 0.0), (0.3, 0.0), (-0.3, 0.0), (0.0, 0.3), (0.0, -0.3), (0.3, 0.3), (-0.3, -0.3)]
    ths2 = [math.radians(i * 0.5) for i in range(0, 241)]
    ths_lock = [math.radians(a) for a in range(121, 356)]
    jam = None
    for dx, dy in offs:
        for ph0 in (-half, 0.0, half):
            cases += 1
            try:
                res = track(ths2, math.radians(ph0), dx, dy)
            except Jam as e:
                jam = (dx, dy, ph0, math.degrees(e.args[0]))
                continue
            d = [x * DEG for x in res]
            worst["end"] = (min(worst["end"][0], d[-1]), max(worst["end"][1], d[-1]))
            worst["step"] = max(worst["step"], max(abs(d[i] - d[i - 1]) for i in range(1, len(d))))
            # 잠긴 구간 내내(구동 121~355도) 따라 도는 바퀴를 그 자리에 두고 구동 바퀴만 돌려 겹침을 잼
            worst["lock"] = max(worst["lock"], max(overlap(th, res[-1], dx, dy) for th in ths_lock[::5]))
    rows.append(K.row(f"축이 ±0.3 mm 놀고(가로·세로·대각선) 따라 도는 바퀴가 틈 안에서 처음부터 어긋나 있어도 — 밀기를 지나가고({cases}가지), 잠긴 동안 겹침 0",
                      jam is None and worst["lock"] < 1e-4 and worst["end"][0] > STEP_DEG - 4.0 and worst["end"][1] < STEP_DEG + 1.0,
                      (f"막힌 경우 {jam}. " if jam else "") + f"밀기가 끝났을 때 따라 도는 바퀴의 자리 {worst['end'][0]:.2f} ~ {worst['end'][1]:.2f}도(잠긴 자리 {STEP_DEG:g}도), "
                      f"구동 0.5도 돌 때 따라 도는 바퀴가 가장 많이 도는 양 {worst['step']:.2f}도, 잠긴 구간 겹친 넓이 최대 {worst['lock']:.6f} mm²"))
    # 잠긴 동안 흔들림
    fr = [_free_range(math.radians(a), 0.0) for a in (150, 200, 250, 300, 330)]
    plays = [a + b for a, b in (x for x in fr if x)]
    rows.append(K.row("잠긴 동안 따라 도는 바퀴가 놀 수 있는 각이 작음(5곳에서 잼)", len(plays) == 5 and max(plays) <= 4.0 and min(plays) > 0.3,
                      "양쪽 합 " + ", ".join(f"{x:.2f}도" for x in plays) + f" (한 칸 {STEP_DEG:g}도의 {max(plays) / STEP_DEG * 100:.0f}% 이하). 틈 {CL:g} mm 에서 와요(모델은 틈 0.1 mm 라 1.1도)"))
    # 들어가고 나가는 순간: 처음 닿을 때·끝에 놓일 때 갑자기 튀지 않음
    d0 = [x for x in tabs[1]]
    steps_ = [d0[i] - d0[i - 1] for i in range(1, 721)]
    first = next(i for i in range(1, 721) if d0[i] - d0[i - 1] > 1e-3)
    ent = d0[first] - d0[first - 1]                     # 처음 닿는 한 걸음(구동 0.5도)에 따라 도는 바퀴가 튄 양
    lastm = max(i for i in range(1, 721) if abs(d0[i] - d0[i - 1]) > 1e-3)
    ex = d0[lastm] - d0[lastm - 1]
    rest_end = d0[-1] - STEP_DEG
    smax = max(steps_)
    rows.append(K.row("톱니가 홈에 들어갈 때와 나갈 때 부딪히지 않고 넘겨받음(처음 닿을 때·끝날 때 갑자기 튀지 않고, 끝난 자리가 오목한 곳 틈 안)",
                      ent <= 0.75 and ex <= 0.75 and smax <= 1.5 and abs(rest_end) < free[0] and jam is None,
                      f"들어가 처음 닿는 한 걸음(구동 0.5도)에 따라 도는 바퀴가 {ent:.2f}도, 나가기 직전 한 걸음 {ex:.2f}도, 가장 많이 도는 걸음 {smax:.2f}도(갑자기 튀면 이끝이 부딪힌 것). "
                      f"끝난 자리가 잠긴 자리({STEP_DEG:g}도)보다 {rest_end:+.2f}도라 오목한 곳 틈(양쪽 {free[0]:.2f}도) 안에 있어요" if free else "잠긴 자리에서 이미 겹침"))
    # 이끝·살
    tb, tc = _thin(outline_b()), _thin(outline_c())
    tip_w = 2 * TOOTH_T
    rows.append(K.row("이끝·뿔 끝이 0.8 mm 이상(톱니 끝 폭, 가는 부스러기 없음)", tb < 0.05 and tc < 0.05 and tip_w >= 0.8,
                      f"톱니 끝 폭 {tip_w:g} mm, 폭 0.8 mm 보다 가는 조각 가장 큰 넓이: 구동 {tb:.4f}, 따라 도는 바퀴 {tc:.4f} mm²(뿔 끝은 반지름 0.4 mm 로 둥글림)"))
    walls = [(K.min_wall(plan_b(True)), "구동 바퀴"), (K.min_wall(plan_c(True)), "따라 도는 바퀴")]
    one = all(len(K.D.polys(pl)) == 1 for pl in (plan_b(True), plan_c(True)))
    wmin = min(walls, key=lambda x: x[0])
    fixed = dict(허브=HUB_R - BORE_D / 2, 구멍둘레=PAD_R - K.FIT_D / 2, 기둥=(POST_D - K.FIT_D) / 2, 와셔=WASH_R - K.FIT_D / 2, 받침판=PL_R - K.FIT_D / 2,
                 바퀴살=SPOKE_W - 2 * DIMPLE_R)
    fn = min(fixed, key=fixed.get)
    rows.append(K.row("살 두께 2 mm 이상(바퀴 창·구멍 둘레, 허브, 기둥, 와셔), 바퀴는 한 덩어리, 칸 표시 점 둘레 살 0.8 mm 이상",
                      wmin[0] >= 2.0 and fixed[fn] >= 0.8 and min(v for k, v in fixed.items() if k != "바퀴살") >= 2.0 and one,
                      f"바퀴 몸 가장 얇은 곳 {wmin[0]:.2f} mm({wmin[1]}), 그 밖 {min(v for k, v in fixed.items() if k != '바퀴살'):.2f} mm, 오목 점 둘레 바퀴살 한쪽 {(SPOKE_W - 2 * DIMPLE_R) / 2:.2f} mm"))
    reach = R_H + K.SKEWER_D / 2
    rows.append(K.row("손잡이: 축에서 18 mm 이상, 바퀴·와셔보다 앞으로 나옴, 꼬치 끝이 뒤판 앞 60 mm 이내, 따라 도는 바퀴·표시 꼬치와 안 닿음",
                      R_H >= 18 and HD_Z1 <= 60 and HD_Z1 > W_Z1 + 10 and (C - reach) > RC + 5 and HD_Z0 - PL_T >= 1.0,
                      f"손잡이 구멍은 축에서 {R_H:g} mm(막힌 구멍), 꼬치는 뒤판 앞 {HD_Z0:g}~{HD_Z1:g} mm(바퀴 앞면 {G_Z1:g}, 와셔 앞면 {W_Z1:g}, 손가락 자리 {HD_Z1 - W_Z1:.0f} mm). "
                      f"손잡이가 도는 원 반지름 {reach:.1f} mm, 따라 도는 바퀴까지 {C - reach - RC:.1f} mm 떨어져요"))
    st = _statics()
    worst3, where = 0.0, ""
    poses = [TAU * (i + 0.13) / 24 for i in range(24)] + [math.radians(a) for a in (28, 35, 41, 47.5, 53, 60, 66, 72, 80)]
    for th in poses:
        mov = dict(구동=wheel_b_at(th), 따라=wheel_c_at(th),
                   손잡이=sk_solid(handle_pt(th), HD_Z0, HD_Z1), 표시=sk_solid(mark_pt(th), HD_Z0, MK_Z1))
        skip = {("손잡이", "구동"), ("구동", "손잡이"), ("표시", "따라"), ("따라", "표시")}
        for a, ma in mov.items():
            for b, mb in list(st.items()) + [(k, v) for k, v in mov.items() if k != a]:
                if (a, b) in skip:
                    continue
                v = float((ma ^ mb).volume())
                if v > worst3:
                    worst3, where = v, f"{a}와 {b}, {math.degrees(th):.0f}도 에서"
    rows.append(K.row(f"부품 겹침 0({len(poses)}곳, 밀기 구간 포함: 바퀴 2개·손잡이·표시 꼬치·받침판·와셔·꼬치·뒤판)", worst3 < 0.05,
                      f"가장 큰 겹침 {worst3:.4f} mm³ {where}".rstrip()))
    gaps = {"받침판 ~ 손잡이 꼬치 끝": HD_Z0 - PL_T, "바퀴 앞 ~ 와셔": POST_Z1 - G_Z1, "와셔 앞 ~ 축 꼬치 끝": SK_Z1 - W_Z1}
    rows.append(K.row("높이 쌓기(뒤판에서 앞으로 받침판 3, 턱 1, 바퀴 8, 틈 0.3, 와셔 2.5 순서), 두 바퀴 같은 높이",
                      gaps["바퀴 앞 ~ 와셔"] >= 0.2 and gaps["와셔 앞 ~ 축 꼬치 끝"] >= 2.0 and gaps["받침판 ~ 손잡이 꼬치 끝"] >= 1.0,
                      f"두 바퀴 모두 뒤판 앞 {G_Z0:g}~{G_Z1:g} mm, " + ", ".join(f"{k} {v:.1f}" for k, v in gaps.items()) + " mm"))
    rows.append(K.row("꼬치 길이 5 mm 단위, 외팔(뒤판 밖으로 나온 꼬치 길이) 60 mm 이내", all(s["len"] % 5 == 0 for s in SKEWERS) and SK_Z1 <= 40 and HD_Z1 <= 60 and MK_Z1 <= 60,
                      f"축 꼬치 {SK_LEN} mm: 뒤판 앞으로 {SK_Z1:g} mm(기둥 속), 손잡이 꼬치 앞끝 {HD_Z1:g} mm, 표시 꼬치 앞끝 {MK_Z1:g} mm"))
    rows.append(K.row("바퀴 구멍과 기둥 사이 한쪽 틈 0.2 mm(한 몸 굴대와 같음), 기둥·와셔는 꼬치에 꼭 끼움",
                      abs(BORE_CLR - 0.2) < 1e-9 and K.FIT_D - K.SKEWER_D < 0.2,
                      f"바퀴 구멍 지름 {BORE_D:g}, 기둥 지름 {POST_D:g}, 기둥·와셔 구멍 지름 {K.FIT_D:g}(꼬치 지름 {K.SKEWER_D:g}) mm"))
    ext_b = max(math.hypot(x, y) for x, y in outline_b().exterior.coords)
    ext_c = max(math.hypot(x, y) for x, y in outline_c().exterior.coords)
    rows.append(K.row("바퀴가 뒤판 안, 바닥판 위", O1[0] - ext_b > K.BOARD_X[0] and O2[0] + ext_c < K.BOARD_X[1] and O1[1] - max(ext_b, ext_c) > K.BASE_TOP + 10 and O1[1] + max(ext_b, ext_c) < K.BOARD_Y[1],
                      f"바퀴는 뒤판 가운데에서 왼쪽 {-(O1[0] - ext_b):.1f} mm ~ 오른쪽 {O2[0] + ext_c:.1f} mm, 바닥에서 {O1[1] - max(ext_b, ext_c):.1f} ~ {O1[1] + max(ext_b, ext_c):.1f} mm 높이에 있어요(바닥판 윗면 {K.BASE_TOP:g} mm)"))
    wt = {p["file"]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()),
                      ", ".join(f"{k.replace('068-', '').replace('.stl', '')} {'예' if v else '아니오'}" for k, v in wt.items())))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    th = math.radians(-8)
    return dict(
        turn=0,
        view=dict(az=-28, el=20, zoom=1.15),
        steps=[
            dict(text=f"무대를 세워 둬요. 꼬치를 {SK_LEN} mm 2개, {HANDLE_LEN} mm 1개, {MARK_LEN} mm 1개로 잘라요.", add=[]),
            dict(text=f"받침판을 기둥이 앞으로 오게 뒤판에 대고, 두 기둥을 {HOLE_1}·{HOLE_2} 구멍 자리에 맞춰요.",
                 add=[dict(kind="print", file="068-plate.stl", solid=plate_solid())]),
            dict(text=f"{SK_LEN} mm 꼬치를 앞에서 두 기둥 구멍에 꽂아 뒤판까지 밀어요. 꼬치 뒤끝이 뒤판 뒷면과 같아지면 멈춰요.",
                 add=[dict(kind="skewer", len=SK_LEN, at=HOLE_1, solid=sk_solid(O1, SK_Z0, SK_Z1)),
                      dict(kind="skewer", len=SK_LEN, at=HOLE_2, solid=sk_solid(O2, SK_Z0, SK_Z1))]),
            dict(text=f"구동 바퀴(톱니가 하나인 것)를 손잡이 구멍이 앞으로 오게 {HOLE_1} 기둥에 끼워요. 톱니가 위쪽 오른쪽을 보게 둬요.",
                 add=[dict(kind="print", file="068-wheel-drive.stl", solid=wheel_b_at(th))]),
            dict(text=f"따라 도는 바퀴를 칸 표시가 앞으로 오게 {HOLE_2} 기둥에 끼워요. 오목한 곳 하나가 구동 바퀴의 둥근 둘레를 마주 보게 놓아요.",
                 add=[dict(kind="print", file="068-wheel-driven.stl", solid=wheel_c_at(th))]),
            dict(text="큰 멈춤 고리를 두 꼬치에 하나씩 끼워 기둥 끝에 닿을 때까지 밀어요. 이제 바퀴가 앞으로 빠지지 않아요.",
                 add=[dict(kind="print", file="068-washer.stl", solid=washer_at(O1)),
                      dict(kind="print", file="068-washer.stl", solid=washer_at(O2))]),
            dict(text=f"{HANDLE_LEN} mm 꼬치를 구동 바퀴 손잡이 구멍에, {MARK_LEN} mm 꼬치를 따라 도는 바퀴 표시 구멍에 앞에서 끝까지 꽂아요.",
                 add=[dict(kind="skewer", len=HANDLE_LEN, at="손잡이", solid=sk_solid(handle_pt(th), HD_Z0, HD_Z1)),
                      dict(kind="skewer", len=MARK_LEN, at="표시", solid=sk_solid(mark_pt(th), HD_Z0, MK_Z1))]),
            dict(text="손잡이를 천천히 돌려요. 톱니가 홈에 들어갈 때만 오른쪽 바퀴가 한 칸 돌고, 나머지는 멈춰 있어요.", add=[]),
        ])
