# 081 결손 기어로 올리는 랙 막대(구멍판·출력만으로) — 이가 일부만 있는 평기어가 쉬지 않고 도는 동안 랙 막대가 올라갔다가,
# 이가 랙을 벗어나면 되돌아와 멈춰요. 3D 모델 src/mm507/models/m081.ts, 키트 src/mm507/kit/k080.ts(81번 부분),
# 설계표 docs/mm507-sheets/081.md 를 따라 만들었어요. 좌표 mm = 모델 × 50, 그 위에서 출력용으로 키웠어요.
#
# 원본(모델): 기어 A = 잇수 16, 이는 5개만(둘레의 5/16). 랙 막대 B = 이 6개, 안내판 둘이 막대를 꿰고, 코일 스프링 C 가 막대를 아래로 밀어요.
#   기어는 시계 방향. 왼쪽 둘레가 올라가며 이가 랙을 밀어 올리다가, 이가 끝나면 스프링이 막대를 처음 자리로 되돌려요. 올림 총량 = 모듈의 21.5배.
# 출력으로 바꾼 곳:
#   · 스프링 대신 막대의 제 무게(되돌리는 방향이 같아요: 아래). 안내판 둘 대신 막대에 긴 홈을 뚫고 꼬치 둘(K10, K6)에 꿰었어요.
#   · 모듈을 1.4 → 2.25 mm 로 키웠어요(출력으로 뽑히는 이 크기). 그래서 올림도 모델 30 mm → 약 48 mm.
#   · 첫 이를 낮춰서 이끝끼리 부딪히지 않게 했어요. 이뿌리·랙 이뿌리를 더 파서 꼬치 놀음에도 이끝이 바닥에 닿지 않게 했어요.
#
# 좌표(mm): x 오른쪽 +, y 위 +, z 앞 +(뒤판 앞면 z = 0, 뒤판은 z −6~0). 기어 자리 N8 (30, 90).
# 기어 자기 좌표: 원점 = 축, 이 번호 k 의 가운데 각 = (k + 0.5) × 22.5도, 이는 10~14번만. 기어 각 θ 는 시계 방향으로 잰 값(rotation = −θ).
# 랙 막대는 기어 왼쪽에서 이가 오른쪽(기어 쪽)을 보고, 막대 가운데 긴 홈이 K10·K6 꼬치에 꿰여요.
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

NO = 81
NAME = "결손 기어로 올리는 랙 막대"
MODEL = "m081"

DEG = math.pi / 180

# ── 3D 모델 값(k080.ts K81, ROD81 × 50) ──
M_MOD = 0.028 * K.UNIT                  # 1.4 모듈
M_GEAR_C = (0.2 * K.UNIT, 1.62 * K.UNIT)  # (10, 81)
M_LIFT = 0.6023 * K.UNIT                # 30.1 올림 총량
M_RESTY = -0.085 * K.UNIT               # -4.25 (모델: 맨 위 랙 이 가운데가 기어 축보다 낮은 양)
M_ROD_X = -0.134 * K.UNIT               # -6.7
M_GUIDE = (2.4548 * K.UNIT, 0.9577 * K.UNIT)   # 위·아래 안내판 높이(122.7, 47.9)
M_RELEASE = 187.0                       # 모델에서 이가 랙을 놓는 기어 각
M_FIRST = 25.5                          # 모델에서 첫 이가 닿는 기어 각

# ═════════════════ 기어·랙 치수 ═════════════════
Z_T = 16                                # 잇수(원본과 같음)
K0, CNT = 10, 5                         # 남은 이: 10~14번 5개(원본과 같음)
N_RACK = 6                              # 랙 이 6개(원본과 같음)
M = 2.25                                # 모듈
RP = Z_T * M / 2                        # 18 피치 반지름
RA = RP + M                             # 20.25
RF0 = RP - 1.25 * M
RFX = 0.6                               # 이뿌리를 더 판 양(꼬치 놀음에도 랙 이끝이 이뿌리 바닥에 안 닿게)
RF = RF0 - RFX                          # 14.59
BL = 0.2                                # 기어 이 두께에서 뺀 틈
R_BLANK = RF + 0.15                     # 이 없는 둘레의 반지름(랙 이끝과 1.0 mm 띄움)
R_FIRST = 18.5                          # 첫 이(10번)를 낮춘 이끝 반지름(원래 20.25)
PC = math.pi * M                        # 랙 이 간격 7.07
T_FRAC = 0.42                           # 랙 이 두께(피치선) = 간격의 0.42(모델 0.40 보다 조금 두껍게: 이끝 두께 1.2 mm 이상)
RKX = 0.8                               # 랙 이뿌리를 더 판 양
XR = -(1.25 * M + RKX)                  # 랙 이뿌리(피치선에서, 기어 반대쪽이 −)
REST_Y = -6.4                           # 쉬는 자리에서 맨 위 랙 이 가운데가 기어 축보다 낮은 양(모델 −4.25 를 모듈 비로 키우면 −6.8, 시험으로 −6.4)

GT = 8.0                                # 기어·랙 두께(같은 높이에서 물려요)
HUB_R = 6.0                             # 손잡이 팔 허브 반지름
HR = 19.0                               # 손잡이 꼬치 구멍이 축에서(18 mm 이상)
ARM_W = 8.0
PAD_R = 4.8
ARM_DEG = 90.0                          # 기어 각 0(쉼)에서 손잡이 팔이 위를 봄
Z_SEAT = 7.6                            # 팔을 기어에 겹쳐 앉히는 높이(기어 두께 안쪽)
Z_ARM_TOP = 13.0                        # 허브·팔 윗면
Z_PAD_TOP = 29.0                        # 손잡이 돋을 윗면
Z_HOLE = 19.0                           # 손잡이 구멍 바닥(꼬치 뒤끝). 비탈 아래 살이 2 mm 이상 남게

# ═════════════════ 구멍판 자리 ═════════════════
H_GEAR, H_UP, H_DOWN = "N8", "K10", "K6"
GP = K.hole(H_GEAR)                     # (30, 90)
GX, GY = GP
UP = K.hole(H_UP)                       # 위 안내 꼬치 (0, 110)
DN = K.hole(H_DOWN)                     # 아래 안내 꼬치 (0, 70)
SX = UP[0]
Y_T, Y_B = UP[1], DN[1]
S_GUIDE = Y_T - Y_B                     # 40

SLOT_HW = K.TURN_D / 2
REST_C = (K.TURN_D - K.SKEWER_D) / 2    # 꼬치가 홈 끝 둥근 곳 안에서 앉는 오차 0.2
WALL = 3.0                              # 막대 가장자리·홈 끝 바깥 살
LIFT_DESIGN = 50.5                      # 홈이 허락하는 올림(시험에서 가장 크게 나온 49.5 보다 넉넉히)
Y_SLOT_TOP = Y_T - REST_C               # 쉴 때 홈 위 끝 둥근 곳의 가운데
SLOT_LEN = S_GUIDE + LIFT_DESIGN + 0.4  # 홈 양 끝 둥근 곳 가운데 사이
Y_SLOT_BOT = Y_SLOT_TOP - SLOT_LEN
ROD_TOP = Y_SLOT_TOP + SLOT_HW + WALL
ROD_BOT = Y_SLOT_BOT - SLOT_HW - 2.5
ROD_XL = SX - SLOT_HW - WALL            # -5.8
ROD_XR = GX - RP + XR                   # 8.39 (랙 이뿌리 면)
PITCH_X = GX - RP                       # 12 랙 피치선
TOP_TOOTH_Y = GY + REST_Y               # 83.6 쉴 때 맨 위 랙 이 가운데

RING_T = 2.0
Z_GRING = (13.5, 15.5)                  # 기어 앞 고리
Z_ROD = (0.0, GT)
Z_RRING = (8.5, 10.5)                   # 안내 꼬치 앞 고리
SK_GEAR = (25, -8.0, 17.0)              # 기어 축
SK_GUIDE = (20, -8.0, 12.0)             # 안내 꼬치 둘
SK_HANDLE = (40, Z_HOLE, Z_HOLE + 40.0)
SKEWERS = [
    dict(len=25, count=1, use="기어 축(앞에 얇은 고리 1개)", at=[H_GEAR]),
    dict(len=20, count=2, use="막대 안내 꼬치(막대의 긴 홈을 꿰어요, 앞에 얇은 고리 1개씩)", at=[H_UP, H_DOWN]),
    dict(len=40, count=1, use="손잡이(기어 손잡이 돋을 구멍에 꼭 끼워요)", at=[]),
]
RINGS = {2: 3, 4: 0}
BUY = []

G_ACC = 9.81e-3                         # 뉴턴 / 그램
RHO_PLA = 1.24e-3                       # 그램 / 세제곱 mm
FILL = 0.55                             # 채움 20 퍼센트·벽 3겹 실제 무게 / 꽉 찬 무게(어림)
EPS = 1e-4                              # 평면 겹침 허용(제곱 mm)


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def _cyl(r, z0, z1, x=0.0, y=0.0, n=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return _cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


def _ring(x, y, z0, t=RING_T):
    return _cyl(K.RING_OD / 2, z0, z0 + t, x, y, 48) - _cyl(K.RING_D / 2, z0 - 1, z0 + t + 1, x, y, 48)


def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지(048 방식)"""
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _place(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def _wedge(a0, a1, r=60.0, n=40):
    return Polygon([(0.0, 0.0)] + [(r * math.cos((a0 + (a1 - a0) * i / n) * DEG), r * math.sin((a0 + (a1 - a0) * i / n) * DEG)) for i in range(n + 1)])


# ═════════════════ 결손 기어 ═════════════════
@lru_cache(None)
def gear_outline(first_r=R_FIRST):
    """이 16칸 중 10~14번 5개만 남은 평기어 바깥 윤곽(구멍 없음). 이 없는 둘레는 반지름 R_BLANK 의 민 원"""
    full = K.CM.involute_gear(Z_T, M, s=math.pi * M / 2 - BL, rf=RF)
    full = affinity.rotate(full, 180.0 / Z_T, origin=(0, 0))
    step = 360.0 / Z_T
    teeth = full.intersection(_wedge(K0 * step, (K0 + CNT) * step))
    if first_r:
        c = (K0 + 0.5) * step
        w = _wedge(c - step / 2, c + step / 2, n=12)
        part = teeth.intersection(w).intersection(Point(0, 0).buffer(first_r, 128))
        teeth = teeth.difference(w).union(part)
    return unary_union([Point(0, 0).buffer(R_BLANK, 128), teeth]).buffer(0)


def gear_plan(first_r=R_FIRST):
    return gear_outline(first_r).difference(K.turn_hole())


@lru_cache(None)
def arm_asm():
    """손잡이 팔(기어 앞에 한 몸): 허브 + 팔 + 손잡이 돋을. 돋을 아래는 기어 가장자리에서 45도로 올라가는 비탈(서포트 없이 뽑고,
    기어 둘레 위에서 랙에 안 닿게). 기어 각 0 에서 팔은 ARM_DEG 쪽."""
    bar = K.stadium((0.0, 0.0), (HR, 0.0), ARM_W)
    hub = Point(0, 0).buffer(HUB_R, 64)
    pad = Point(HR, 0).buffer(PAD_R, 64)
    low = K.prism(unary_union([bar, hub]).buffer(0), Z_SEAT, Z_ARM_TOP) + K.prism(pad, Z_SEAT, Z_PAD_TOP)
    r_seat = R_BLANK - 0.5 - (GT - Z_SEAT)                       # 비탈은 기어 윗면(z 8)에서 반지름 R_BLANK − 0.5(기어 둘레 안쪽)에서 시작
    cone = mf.Manifold.cylinder(40.0, r_seat, r_seat + 40.0, 128).translate((0, 0, Z_SEAT))
    m = low ^ cone
    m = m - K.prism(K.turn_hole(), Z_SEAT - 1, Z_PAD_TOP + 1) - K.prism(K.fit_hole(HR, 0.0), Z_HOLE, Z_PAD_TOP + 1)
    return m.rotate((0.0, 0.0, ARM_DEG))


@lru_cache(None)
def gear_asm():
    """기어 자기 좌표(원점 = 축, z 는 뒤판 앞면에서 앞으로), 기어 각 0"""
    return K.prism(gear_plan(), 0.0, GT) + arm_asm()


def gear_print():
    return gear_asm()


def gear_solid(theta):
    """조립 자리의 기어 + 손잡이 팔(기어 각 theta 도, 시계 방향)"""
    return gear_asm().rotate((0.0, 0.0, -theta)).translate((GX, GY, 0.0))


def handle_xy(theta):
    a = (ARM_DEG - theta) * DEG
    return (GX + HR * math.cos(a), GY + HR * math.sin(a))


def handle_solid(theta):
    return _sk(*handle_xy(theta), SK_HANDLE[1], SK_HANDLE[2])


# ═════════════════ 랙 막대 ═════════════════
def _half(x):
    return T_FRAC * PC / 2 - x * math.tan(20 * DEG)


def tooth_y(k, Y=0.0):
    return TOP_TOOTH_Y - k * PC + Y


@lru_cache(None)
def rod_plan():
    """쉬는 자리의 막대 평면(조립 좌표): 몸통 + 이 6개 − 긴 홈. 이는 오른쪽(기어 쪽)을 봐요"""
    body = box(ROD_XL, ROD_BOT, ROD_XR + 0.5, ROD_TOP)
    teeth = []
    for k in range(N_RACK):
        yc = tooth_y(k)
        teeth.append(Polygon([(PITCH_X + XR - 0.2, yc - _half(XR) - 0.0), (PITCH_X + XR, yc - _half(XR)), (PITCH_X + M, yc - _half(M)),
                              (PITCH_X + M, yc + _half(M)), (PITCH_X + XR, yc + _half(XR)), (PITCH_X + XR - 0.2, yc + _half(XR))]))
    slot = K.stadium((SX, Y_SLOT_TOP), (SX, Y_SLOT_BOT), K.TURN_D)
    return unary_union([body] + teeth).difference(slot).buffer(0)


@lru_cache(None)
def rod_asm():
    return K.prism(rod_plan(), *Z_ROD)


def rod_solid(Y=0.0, dx=0.0):
    return rod_asm().translate((dx, Y, 0.0))


def rod_print():
    return _place(rod_asm())


PARTS = [
    dict(file="081-gear.stl", label=f"결손 기어(이 {CNT}개만) + 손잡이 팔(한 몸)", count=1, make=gear_print,
         pose="기어 뒷면(평평한 면)을 바닥에 놓고 손잡이 돋을이 위로 서게 뽑아요(서포트 없음, 돋을 아래는 45도 비탈)"),
    dict(file="081-rod.stl", label=f"랙 막대(이 {N_RACK}개 + 긴 홈)", count=1, make=rod_print, pose="납작하게 눕혀 뽑아요(서포트 없음)"),
]


# ═════════════════ 움직임 흉내(실제 윤곽을 움직여 봄) ═════════════════
@lru_cache(None)
def rack_zone():
    """기어 중심이 원점이 되게 옮긴 랙 이 구간(쉬는 자리, 이 구간 위아래 6 mm 만)"""
    y0 = TOP_TOOTH_Y - (N_RACK - 1) * PC - 6.0 - GY
    y1 = TOP_TOOTH_Y + 6.0 - GY
    g = rod_plan().intersection(box(ROD_XR - 3.0, y0 + GY, GX, y1 + GY))
    return orient(affinity.translate(g, -GX, -GY).buffer(0))


@lru_cache(None)
def _gear_rot(first_r, th10):
    return affinity.rotate(gear_outline(first_r), -th10 / 10.0, origin=(0, 0))


class Sim:
    """기어 각 θ(시계 방향, 도)에서 막대의 올림 Y 를 구해요: 기어가 밀면 막대는 올라가고(겹치지 않는 가장 가까운 자리), 기어가 물러나면
    막대는 제 무게로 겹치기 직전까지(멈춤 자리 0 까지) 내려와요. dx = 막대가 기어 쪽(+)으로 옮겨 앉은 양(꼬치·홈 놀음), rest = 멈춤 자리 오차(+ = 막대가 높게 쉼)."""

    def __init__(self, dx=0.0, rest=0.0, first_r=R_FIRST):
        self.dx, self.rest, self.first_r = dx, rest, first_r
        self.Y = 0.0
        self.rack = rack_zone()

    def rack_at(self, Y):
        return affinity.translate(self.rack, self.dx, self.rest + Y)

    def gear_at(self, th):
        return _gear_rot(self.first_r, int(round(th * 10)))

    def ov(self, th, Y, rack_only=False):
        return self.gear_at(th).intersection(self.rack_at(Y)).area

    def step(self, th):
        Y = self.Y
        if self.ov(th, Y) > EPS:
            y, ok = Y, False
            while y < Y + 3 * PC:
                y += 0.05
                if self.ov(th, y) <= EPS:
                    ok = True
                    break
            if not ok:
                return None
            lo, hi = y - 0.05, y
            for _ in range(12):
                mid = (lo + hi) / 2
                if self.ov(th, mid) <= EPS:
                    hi = mid
                else:
                    lo = mid
            self.Y = hi
        else:
            y = Y
            while y > 0.0 and self.ov(th, max(0.0, y - 0.25)) <= EPS:
                y = max(0.0, y - 0.25)
            if y > 0.0:
                lo, hi = max(0.0, y - 0.25), y
                for _ in range(12):
                    mid = (lo + hi) / 2
                    if self.ov(th, mid) <= EPS:
                        hi = mid
                    else:
                        lo = mid
                y = hi
            self.Y = y
        return self.Y

    def run(self, revs=1.0, dth=0.5, th0=0.0):
        out = []
        for i in range(int(round(360.0 * revs / dth)) + 1):
            th = th0 + i * dth
            y = self.step(th)
            out.append((th, y))
            if y is None:
                break
        return out


def stats(rec, dth=0.5):
    """올림 곡선에서: 가장 높이, 첫 닿는 각, 놓는 각, 한 걸음에 오른 가장 큰 양, 막으로 막힘 각"""
    top, up, first, rel, prev, jam = 0.0, 0.0, None, None, 0.0, None
    for th, y in rec:
        if y is None:
            jam = th
            break
        if y > 0.05 and first is None:
            first = th
        if prev > 5.0 and y < 0.5 and rel is None:
            rel = th
        up = max(up, y - prev)
        top = max(top, y)
        prev = y
    return dict(top=top, up=up, first=first, rel=rel, jam=jam)


@lru_cache(None)
def main_run():
    return Sim().run(1.0, 0.5)


@lru_cache(None)
def multi_run():
    """3 바퀴를 이어서(막대가 매번 처음 자리로 돌아오는지)"""
    return Sim().run(3.0, 1.0)


PLAY_DX = (-0.65, -0.3, 0.0, 0.3, 0.65)
PLAY_REST = (-0.6, 0.0, 0.6)


@lru_cache(None)
def play_runs():
    out = []
    for r in PLAY_REST:
        for dx in PLAY_DX:
            rec = Sim(dx=dx, rest=r).run(1.1, 1.0)
            out.append((dx, r, stats(rec)))
    return out


@lru_cache(None)
def plain_first_runs():
    """첫 이를 안 낮췄을 때(비교용): 멈춤 자리 오차에 따라 이끝끼리 부딪혀 한꺼번에 튀어 오르는지"""
    out = []
    for r in PLAY_REST:
        rec = Sim(rest=r, first_r=None).run(1.1, 1.0)
        out.append((r, stats(rec)))
    return out


def pose_Y(theta, dx=0.0):
    """기어 각 theta 에서 막대 올림(처음부터 같은 방향으로 돌려 구함)"""
    s = Sim(dx=dx)
    y = 0.0
    for th in np.arange(0.0, theta + 0.01, 1.0):
        y = s.step(float(th))
    return y


@lru_cache(None)
def _ys():
    """0.5도 간격 기록에서 정수 각의 올림(그림·겹침·조립 단계용)"""
    return {int(round(th)): y for th, y in main_run() if abs(th - round(th)) < 1e-6 and y is not None}


def Y_at(theta):
    d = _ys()
    return d[int(round(theta)) % 360] if (int(round(theta)) % 360) in d else 0.0


# ═════════════════ 힘 계산 ═════════════════
def jam_force(T, u, G, Y, mu, fr_sign):
    """막대 무게 1 을 올리는 데 필요한 기어 힘(방향 u, 닿는 점 T). 막대는 두 꼬치(위 UP, 아래 DN)에 홈 벽이 닿아 옆 힘을 받고,
    닿은 곳마다 마찰 mu × 옆 힘 이 아래로 걸려요. 풀이가 없으면 끼임(무한대). fr_sign = 이 면 마찰이 힘 방향을 기울이는 쪽(±1)"""
    rs = K.SKEWER_D / 2
    ang = fr_sign * math.atan(mu)
    ux = u[0] * math.cos(ang) - u[1] * math.sin(ang)
    uy = u[0] * math.sin(ang) + u[1] * math.cos(ang)
    best = math.inf
    for s1 in (1, -1):
        for s2 in (1, -1):
            A = np.array([[ux, s1, s2],
                          [uy, -mu, -mu],
                          [(T[0] - SX) * uy - (T[1] - Y_T) * ux, -mu * s1 * rs, -mu * s2 * rs + (Y_T - Y_B) * s2]])
            b = np.array([0.0, 1.0, (G[0] - SX) * 1.0])
            try:
                F, N1, N2 = np.linalg.solve(A, b)
            except np.linalg.LinAlgError:
                continue
            if F > 0 and N1 >= -1e-9 and N2 >= -1e-9:
                best = min(best, F)
    return best


def flank_dir(rack, T):
    """닿는 점 T 에 가장 가까운 랙 윤곽 변의 안쪽 방향(기어가 랙을 미는 방향, 단위 벡터)"""
    best, bu = 1e9, (0.0, 1.0)
    c = list(rack.exterior.coords)
    for (x0, y0), (x1, y1) in zip(c, c[1:]):
        L = math.hypot(x1 - x0, y1 - y0)
        if L < 1e-9:
            continue
        d = LineString([(x0, y0), (x1, y1)]).distance(Point(*T))
        if d < best:
            best, bu = d, (-(y1 - y0) / L, (x1 - x0) / L)       # 반시계 윤곽의 바깥 법선 (dy, −dx) 의 반대
    return bu


@lru_cache(None)
def rod_mass_cg():
    import trimesh
    tm = K.to_mesh(rod_asm())
    c = tm.center_mass
    return float(tm.volume) * RHO_PLA * FILL, (float(c[0]), float(c[1]))


@lru_cache(None)
def lift_forces(dx=0.0, rest=0.0):
    """올리는 걸음마다(실제 닿는 점·랙 면 방향) 막대 무게 1 당 필요한 기어 힘: 마찰 0.3·0.5 에서 가장 나쁜 값. 손으로 드는 힘도.
    dx·rest = 꼬치 놀음으로 막대가 옆으로 옮겨 앉은 양·멈춤 높이 오차"""
    m_, (cx, cy) = rod_mass_cg()
    W = m_ * G_ACC
    s = Sim(dx=dx, rest=rest)
    out = {0.3: 0.0, 0.5: 0.0}
    n, hand = 0, 0.0
    for i in range(int(360 / 0.5) + 1):
        th = i * 0.5
        y0 = s.Y
        y = s.step(th)
        if y is None:
            break
        if y - y0 <= 1e-4:
            continue
        g = s.gear_at(th)
        rk = orient(s.rack_at(y))
        touch = rk.intersection(g.buffer(0.08))
        if touch.is_empty:
            continue
        n += 1
        for part in getattr(touch, "geoms", [touch]):           # 이가 두 곳에서 닿으면 곳마다 따로(힘을 혼자 받는다고 보고) 풀어요
            if part.area < 1e-4:
                continue
            T0 = (part.centroid.x, part.centroid.y)
            u = flank_dir(rk, T0)
            T = (T0[0] + GX, T0[1] + GY)
            G = (cx + s.dx, cy + y)
            fs = {}
            for mu in (0.3, 0.5):
                fs[mu] = max(jam_force(T, u, G, y, mu, 1), jam_force(T, u, G, y, mu, -1))
                out[mu] = max(out[mu], fs[mu])
            # 손잡이에 드는 힘: 기어가 받는 돌림힘 = 힘 × 팔(축에서 닿는 점까지 수직 거리) ÷ 손잡이 반지름
            arm = abs(T0[0] * u[1] - T0[1] * u[0])
            if math.isfinite(fs[0.5]):
                hand = max(hand, fs[0.5] * W * arm / HR)
    return dict(worst=out, n=n, hand_n=hand, W=W, mass=m_)


def fall_time(L, a_frac=0.5):
    """막대가 L mm 떨어지는 시간(초): 마찰 등으로 중력의 a_frac 만 가속한다고 어림"""
    return math.sqrt(2 * L / (a_frac * 9810.0))


@lru_cache(None)
def fall_test():
    """놓는 각에서 막대가 떨어지는 동안(중력의 절반으로 어림) 기어가 계속 돌아도 안 부딪히는 가장 빠른 손 속도(초당 바퀴)"""
    rec = main_run()
    st = stats(rec)
    rel, top = st["rel"], st["top"]
    out = {}
    for rps in (1.0, 2.0, 3.0, 4.0):
        s = Sim()
        bad = False
        T = fall_time(top)
        n = 60
        for i in range(n + 1):
            t = T * i / n
            Y = max(0.0, top - 0.5 * 0.5 * 9810.0 * t * t)
            th = rel - 0.5 + 360.0 * rps * t
            if s.ov(th, Y) > EPS:
                bad = True
                break
        out[rps] = (not bad, T)
    return out


@lru_cache(None)
def reverse_test():
    """거꾸로(반시계) 돌리면: 막대는 멈춤 자리에 있어 더 내려갈 수 없어요. 처음으로 막히는 각과 겹치는 깊이"""
    s = Sim()
    blocked = None
    for i in range(1, int(360 / 0.5)):
        th = -i * 0.5
        if s.ov(th, 0.0) > EPS:
            blocked = th
            break
    if blocked is None:
        return None
    # 이가 랙을 아래로 누르는 깊이: 막대를 아래로 얼마나 내려야 비켜 설 수 있는지
    need = None
    for k in range(1, 80):
        if s.ov(blocked, -0.1 * k) <= EPS:
            need = 0.1 * k
            break
    return dict(angle=blocked, down=need)


HAND_PUSH = 20.0                        # 손잡이를 억지로 미는 힘(뉴턴, 힘센 손, 약 2 킬로그램 무게)


@lru_cache(None)
def reverse_load():
    """거꾸로 억지로 돌려 걸렸을 때: 손잡이 힘 HAND_PUSH 가 마지막 이(이끝 가까이)에 거는 힘과 이뿌리 굽힘 응력(N/mm²),
    그 힘이 막대를 아래 멈춤(꼬치)으로 누르는 정도"""
    F = HAND_PUSH * HR / RA
    ring = Point(0, 0).buffer(RF + 0.3, 256).exterior
    g_in = gear_outline().intersection(ring.buffer(0.01))
    root_t = max(p.length for p in getattr(g_in, "geoms", [g_in])) / 2 if not g_in.is_empty else 0.0
    h = RA - RF
    sig = 6 * F * h / (GT * root_t ** 2)
    return dict(F=F, sig=sig, root_t=root_t, h=h)


# ═════════════════ 자리(입체) ═════════════════
def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in (H_GEAR, H_UP, H_DOWN):
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


def base_solid():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 60.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))


def statics():
    return [("기어 축 꼬치", _sk(*GP, SK_GEAR[1], SK_GEAR[2])),
            ("위 안내 꼬치", _sk(*UP, SK_GUIDE[1], SK_GUIDE[2])),
            ("아래 안내 꼬치", _sk(*DN, SK_GUIDE[1], SK_GUIDE[2])),
            ("기어 앞 고리", _ring(*GP, Z_GRING[0])),
            ("위 고리", _ring(*UP, Z_RRING[0])),
            ("아래 고리", _ring(*DN, Z_RRING[0])),
            ("뒤판", board_solid()), ("바닥판", base_solid())]


def movers(theta, Y, dx=0.0):
    return [("기어", gear_solid(theta)), ("막대", rod_solid(Y, dx)), ("손잡이 꼬치", handle_solid(theta))]


def sample_thetas():
    return [0, 20, 30, 45, 60, 90, 120, 150, 170, 180, 186, 190, 195, 200, 240, 300, 340]


@lru_cache(None)
def overlaps():
    st = statics()
    worst, bad, n = 0.0, [], 0
    for th in sample_thetas():
        for dx in (0.0, 0.15, -0.15):
            Y = pose_Y(th, dx) if th <= 190 else 0.0
            if dx != 0.0 and th not in (30, 90, 180):
                continue
            mv = movers(th, Y, dx)
            for i in range(len(mv)):
                for j in range(i + 1, len(mv)):
                    v = vol(mv[i][1] ^ mv[j][1])
                    n += 1
                    worst = max(worst, v)
                    if v > 0.01:
                        bad.append(f"{mv[i][0]} · {mv[j][0]}(기어 각 {th}도, 옮김 {dx:g}) {v:.3f}")
                for sn, sm in st:
                    if mv[i][0] == "손잡이 꼬치" and sn in ("뒤판", "바닥판") and th % 2 == 1:
                        continue
                    v = vol(mv[i][1] ^ sm)
                    n += 1
                    worst = max(worst, v)
                    if v > 0.01:
                        bad.append(f"{mv[i][0]} · {sn}(기어 각 {th}도, 옮김 {dx:g}) {v:.3f}")
    return bad, worst, n


# ═════════════════ 안내 글 ═════════════════
GUIDE = dict(
    principle="이가 일부만 있는 기어(결손 기어)가 돌아요. 이가 있는 둘레가 랙(곧은 막대에 이를 낸 톱니 막대)과 물려 있는 동안은 막대를 밀어 올려요. "
              "이가 끝나 이 없는 매끈한 둘레가 마주 보면 기어가 막대를 놓아요. 그러면 막대는 제 무게로 뚝 떨어져 처음 자리에 멈춰요. "
              "기어는 쉬지 않고 한 방향으로 도는데, 막대는 올라가고 떨어지고 쉬는 왕복을 해요. 기어 한 바퀴에 막대는 한 번 왕복해요(기어에는 이가 들어갈 자리 16개 중 5개에만 이가 있어요).",
    steps=[
        "꼬치를 표대로 잘라요. 25 mm 1개, 20 mm 2개, 40 mm 1개예요. 자른 끝은 사포로 매끈하게 다듬어요. 무대는 똑바로 세워요.",
        f"뒤판 뒤에서 {H_GEAR} 구멍에 25 mm 꼬치를, {H_UP} 과 {H_DOWN} 구멍에 20 mm 꼬치를 꼭 끼워요. 꼬치 뒤끝은 뒤판 뒷면에서 2 mm 나와요.",
        f"랙 막대의 긴 홈을 {H_UP}·{H_DOWN} 꼬치에 함께 끼워 뒤판에 닿게 밀어요(이가 오른쪽을 봐요). 막대가 제 무게로 내려와 긴 홈의 맨 위 끝이 {H_UP} 꼬치에 얹혀 멈춰요.",
        f"{H_UP}·{H_DOWN} 꼬치 끝에 얇은 고리(2 mm)를 1개씩 끼워 막대가 빠지지 않게 해요. 막대가 위아래로 가볍게 미끄러져야 해요.",
        f"결손 기어를 {H_GEAR} 꼬치에 끼워요. 이 없는 매끈한 둘레가 랙 막대 쪽(왼쪽)을 보게 하고 뒤판에 닿을 때까지 밀어요. 손잡이 팔은 위를 봐요.",
        f"{H_GEAR} 꼬치 끝에 얇은 고리를 끼워요. 기어가 가볍게 돌아야 해요.",
        "손잡이 팔 끝의 볼록한 곳(돋을)에 난 구멍에 40 mm 꼬치를 구멍 끝까지 꼭 끼워 손잡이로 써요.",
        "손잡이를 시계 방향으로 쉬지 않고 천천히 돌려요. 한 바퀴에 반 초 넘게(초당 2바퀴 이하) 돌려요. 너무 빠르면 떨어지는 막대에 다음 이가 부딪혀요. 기어 이가 랙에 닿으면 막대가 올라가고, 이가 끝나면 막대가 툭 떨어져요. 거꾸로는 돌리지 않아요.",
    ],
    ask=["기어를 한 바퀴 돌릴 때 막대는 몇 번 오르내릴까요? 기어에 이가 5개 대신 6개 있으면 막대는 더 높이 올라갈까요?",
         "막대가 떨어질 때 무엇이 막대를 아래로 끌까요? 책의 장치에서는 그 일을 무엇이 할까요?"],
    simplify=[],      # 아래에서 숫자를 넣어 채움
    note="기어는 뒷면을 바닥에, 막대는 납작하게 눕혀 뽑아요(서포트 없음). 이가 가늘어서 채움 20퍼센트 이상, 벽 3겹 이상을 권해요. "
         "막대 이와 기어 이가 빡빡하면 이 옆면을 사포로 살짝 문질러요. "
         "막대는 가벼워서 홈과 꼬치가 뻑뻑하면 다시 내려오지 않아요. 홈 안쪽을 사포로 다듬어 가볍게 움직이게 해요. "
         f"막대가 떨어질 때마다 위 안내 꼬치({H_UP})에 홈 위 끝이 부딪혀요. 꼬치가 휘거나 금이 가면 새 꼬치로 바꿔 끼워요.",
)


# ═════════════════ 숫자가 들어가는 안내 글 ═════════════════
def _fill_guide():
    st = stats(main_run())
    GUIDE["simplify"] = [
        f"책의 장치는 코일 스프링이 막대를 아래로 밀어 되돌려요. 여기서는 스프링 대신 막대의 제 무게로 되돌려요(되돌리는 방향은 같은 아래). "
        f"무대를 똑바로 세워 두면 막대(약 {rod_mass_cg()[0]:.0f} 그램)가 이가 놓이는 순간 뚝 떨어져 위 안내 꼬치({H_UP})에 홈 위 끝이 얹혀 멈춰요. 이 얹힘이 책에는 없던 멈춤 자리예요.",
        f"책의 안내판 둘(막대를 꿰는 가로 판)과 받침 팔은 빼고, 막대에 긴 홈을 뚫어 꼬치 둘({H_UP}, {H_DOWN}, 서로 {S_GUIDE:g} mm)에 꿰었어요. "
        "홈의 두 벽이 꼬치에 닿아 막대가 곧게 위아래로만 미끄러지고, 이가 미는 자리가 두 꼬치 사이라서 기울어 끼지 않아요.",
        f"모듈(이의 크기)을 {M_MOD:g} mm 에서 {M:g} mm 로 키웠어요. 가는 이는 뽑히지 않아서예요. 잇수(이의 개수) {Z_T}, 결손 기어의 이 {CNT}개, 랙 이 {N_RACK}개는 책과 같아요. "
        f"그래서 막대가 올라가는 높이도 {M_LIFT:.0f} mm 에서 약 {st['top']:.0f} mm 로 커졌어요(둘 다 모듈의 21.5배쯤).",
        f"기어 축은 구멍 격자({H_GEAR})에 맞추려고 책의 자리에서 {math.dist(GP, M_GEAR_C):.0f} mm 옮겼고, 랙 막대의 홈 가운데는 {H_UP}·{H_DOWN} 구멍 줄(기어에서 왼쪽으로 {GX - SX:g} mm)에 뒀어요. "
        "책은 기어 축이 랙 이 구간 가운데 높이에 오도록 했는데 여기서도 같아요.",
        f"첫 이(10번)를 낮췄어요(이끝 반지름 {RA:g} 에서 {R_FIRST:g} mm). 쉬던 막대에 이가 다시 물릴 때 이끝끼리 정면으로 부딪히면 막대가 한꺼번에 튀어 올라요. "
        f"낮추면 막대 높이가 0.6 mm 달라도 비탈을 타고 부드럽게 들어가요. 이뿌리와 랙 이뿌리도 책보다 {RFX:g}·{RKX:g} mm 더 깊게 파서 꼬치 놀음에도 이끝이 바닥에 안 닿아요. "
        "랙 이는 책처럼 가늘게(피치선 두께가 간격의 0.42배) 했어요.",
        "책의 기어는 꽉 찬 판인데, 여기서는 손잡이 팔을 한 몸으로 앞에 얹었어요(책에는 없어요). 이 없는 둘레는 이뿌리보다 조금 큰 매끈한 원이에요. "
        "손잡이 돋을 아래는 45도 비탈로 깎아 서포트 없이 뽑고, 팔이 랙 위를 지나가도 닿지 않아요.",
        "책의 회전 화살표·이름표는 그림으로만 두었어요. 막대 윗부분의 깃(스프링 받이)과 안내판 받침은 스프링을 뺐으니 만들지 않았어요.",
        "책의 기어는 시계 방향으로만 돌아요. 거꾸로 돌리면 이 있는 쪽이 랙 위에서 내려와 걸려 멈춰요(출력으로도 같아요). 억지로 돌리지 말아요.",
    ]


_fill_guide()


# ═════════════════ 그림 ═════════════════
TH_SHOW = 100                           # 그림에서 기어를 돌려 둔 각(막대가 한가운데쯤 올라간 모습)


def _gear_draw(theta):
    return affinity.translate(affinity.rotate(gear_plan(), -theta, origin=(0, 0)), GX, GY)


def _arm_draw(theta):
    return affinity.translate(affinity.rotate(K.D.man_plan(arm_asm()), -theta, origin=(0, 0)), GX, GY)


def _rod_draw(Y=0.0, dx=0.0):
    return affinity.translate(rod_plan(), dx, Y)


def _circ(c, r, n=48):
    return Point(*c).buffer(r, n)


def draw_assembly():
    C_ = K.D.C
    th = TH_SHOW
    Y = Y_at(th)
    top = stats(main_run())["top"]
    f = K.Fig(1180, 960)
    f.at(480, 905, 5.0)
    f.text(20, 28, f"{NO:03d} {NAME} 조립 — 뒤판 정면도(구멍 이름 = 꽂는 자리)", "h", "start", px=True)
    f.board(cols=("I", "R"), rows=(1, 15))
    f.path(_rod_draw(0.0), "none", C_["part_s"], 1.0, 1.0, "5 3")                 # 쉴 때 막대(점선)
    f.path(_rod_draw(top), "none", C_["part_s"], 1.0, 1.0, "2 3")                 # 가장 높이 올랐을 때(점선)
    f.printed(_rod_draw(Y), 0.9)
    f.printed(_gear_draw(th), 0.9)
    f.printed(_arm_draw(th), 0.95, "hp2")
    for p in (UP, DN, GP):
        f.path(_circ(p, K.RING_OD / 2 - 0.3), "#dbe3ec", "#64748b", 0.9, 0.9)
    f.skewer_end(*UP, name=H_UP, dy=8)
    f.skewer_end(*DN, name=H_DOWN, dy=-12)
    f.skewer_end(*GP, name=H_GEAR, dy=-12)
    hx = handle_xy(th)
    f.skewer_end(*hx, name="")
    f.arc_arrow(GX, GY, RA + 7, 55, -35)                                           # 시계 방향
    f.line(-14, 40, -14, 70, "arr", False, True)
    f.text(-15, 36, "막대가 올라가요", "s", "end")
    f.label(hx[0] + 2, hx[1], 62, 130, "손잡이 꼬치(팔 끝의 볼록한 곳에 꽂아요)", "start")
    f.label(GX - 3.0, GY + 9.0, 62, 150, "결손 기어(이가 5개만 있어요)", "start")
    f.label(GX + 6.0, GY - 10.5, 62, 70, "이 없는 매끈한 둘레(랙을 안 밀어요)", "start")
    f.label(ROD_XL + 1.5, ROD_TOP + Y - 8.0, -34, 150, "랙 막대(이 6개 + 긴 홈)", "end")
    f.label(ROD_XL, ROD_BOT + 5.0, -34, 22, "점선 = 쉴 때와 가장 높이 올랐을 때", "end")
    f.label(UP[0] - 4.0, UP[1], -34, 126, "쉴 때 홈 위 끝이 꼬치에 얹혀 멈춰요", "end")
    f.label(DN[0] - 5.0, DN[1], -34, 105, "안내 꼬치(홈을 꿰어요)", "end")
    K.notes(f, 925, [
        "주황 빗금 = 출력 부품(막대와 기어, 기어 앞 팔은 진한 빗금), 갈색 원 = 꼬치 끝, 연한 원 = 얇은 고리, 파란 글자 = 꽂는 구멍 이름.",
        f"기어를 시계 방향으로 돌려요. 이가 있는 구간(기어 한 바퀴의 약 {100 * CNT / Z_T:.0f} 퍼센트)에서 막대가 최대 {top:.0f} mm 올라가고, 이가 끝나면 막대가 제 무게로 떨어져요.",
    ])
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    C_ = K.D.C
    g = K.Fig(1100, 960)
    g.text(20, 28, f"{NO:03d} 부품 — 출력 2가지 + 꼬치 자르기 표", "h", "start", px=True)
    # 기어
    g.at(340, 340, 5.4)
    g.text(340, 62, "① 결손 기어 + 손잡이 팔(한 몸) 1개", "t", px=True)
    g.printed(gear_plan(), 0.95)
    g.printed(K.D.man_plan(arm_asm()), 1.0, "hp2")
    g.path(_circ((0, 0), RP, 128), "none", "#c2410c", 0.7, 1.0, "2 2")
    g.dimension(-RA, -RA - 5, RA, -RA - 5, f"이끝 지름 {2 * RA:.1f}", (0, 14))
    g.label(0, 0, -30, 30, f"축 구멍 지름 {K.TURN_D:g}", "end")
    hxy = (HR * math.cos(ARM_DEG * DEG), HR * math.sin(ARM_DEG * DEG))
    g.label(hxy[0], hxy[1], 28, 33, f"손잡이 구멍 지름 {K.FIT_D:g}(축에서 {HR:g})", "start")
    g.text(340, 340 + 5.4 * (RA + 5) + 40, f"기어 두께 {GT:g}, 팔·허브 {Z_ARM_TOP - GT:g}, 손잡이 돋을 높이 {Z_PAD_TOP - GT:g}(구멍 깊이 {Z_PAD_TOP - Z_HOLE:g})", "s", px=True)
    g.text(340, 340 + 5.4 * (RA + 5) + 58, f"이는 16칸 중 10~14번 5개, 모듈 {M:g}, 이 없는 둘레 반지름 {R_BLANK:.1f}, 첫 이 이끝 반지름 {R_FIRST:g}", "s", px=True)
    # 막대
    g.at(760, 880, 4.2)
    g.text(760, 62, "② 랙 막대 1개", "t", px=True)
    g.printed(rod_plan(), 0.95)
    g.dimension(ROD_XL - 4, ROD_BOT, ROD_XL - 4, ROD_TOP, f"길이 {ROD_TOP - ROD_BOT:.0f}", (-16, 0))
    g.dimension(ROD_XL, ROD_BOT - 4, ROD_XR, ROD_BOT - 4, f"{ROD_XR - ROD_XL:.1f}", (0, 14))
    g.dimension(SX + SLOT_HW + 3, Y_SLOT_BOT, SX + SLOT_HW + 3, Y_SLOT_TOP, f"긴 홈 {Y_SLOT_TOP - Y_SLOT_BOT + K.TURN_D:.0f}", (38, -150))
    g.text(GX - RP + 18, tooth_y(2) + 3, f"이 간격 {PC:.2f}", "s", "start")
    g.text(GX - RP + 18, tooth_y(2) - 2, f"이 {N_RACK}개, 두께 {GT:g}", "s", "start")
    g.text(GX - RP + 18, tooth_y(2) - 7, f"홈 폭 {K.TURN_D:g}", "s", "start")
    # 꼬치 표
    y0 = 600
    g.text(20, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 길이 mm)", "t", "start", px=True)
    rows = [f"{s['len']} mm {s['count']}개 — {s['use']}" + (f"  ({', '.join(s['at'])})" if s["at"] else "") for s in SKEWERS]
    K.notes(g, y0 + 22, rows)
    K.notes(g, y0 + 22 + 18 * len(rows) + 6, [f"멈춤 고리: 얇은 것(2 mm) {RINGS[2]}개(기어 앞 1개, 안내 꼬치 앞 1개씩 2개). 더 살 것은 없어요(고무줄·끈·동전 안 써요)."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    base = [("뒤판", K.BOARD_T, "board")]
    th0 = 0
    rod0 = _rod_draw(0.0)
    gear0, arm0 = _gear_draw(th0), _arm_draw(th0)
    rings_g = [_circ(UP, K.RING_OD / 2 - 0.3), _circ(DN, K.RING_OD / 2 - 0.3)]
    ring_gear = _circ(GP, K.RING_OD / 2 - 0.3)
    hc = _circ(handle_xy(th0), K.SKEWER_D / 2 + 0.4)
    sk_all = [H_GEAR, H_UP, H_DOWN]
    steps = [
        dict(cap="꼬치를 잘라요: 25 mm 1개, 20 mm 2개, 40 mm 1개. 무대는 똑바로 세워요."),
        dict(cap=f"{H_GEAR} 에 25 mm 꼬치, {H_UP}·{H_DOWN} 에 20 mm 꼬치를 뒤에서 꼭 끼워요. 뒤끝은 뒤판 뒷면에서 2 mm 나와요.",
             sk=sk_all, stack=base + [("앞으로 12~17", 15, "gap")], stack_title="꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap=f"랙 막대의 긴 홈을 {H_UP}·{H_DOWN} 꼬치에 함께 끼워 뒤판에 닿게 밀어요. 이는 오른쪽, 긴 홈의 맨 위 끝이 {H_UP} 꼬치에 얹혀요.",
             new=[rod0], sk_old=sk_all, stack=base + [("막대", GT, "new")], stack_title=f"{H_UP} 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap=f"{H_UP}·{H_DOWN} 꼬치 끝에 얇은 고리(2 mm)를 1개씩 끼워요. 막대와 0.5 mm 띄워요.",
             new=rings_g, old=[rod0], sk_old=sk_all,
             stack=base + [("막대", GT, "old"), ("", 0.5, "gap"), ("고리 2", RING_T, "new")], stack_title=f"{H_UP} 꼬치 옆모습"),
        dict(cap=f"결손 기어를 {H_GEAR} 꼬치에 끼워요. 이 없는 매끈한 둘레가 랙 막대 쪽(왼쪽)을 보게 하고, 팔은 위로 두어요.",
             new=[gear0, arm0], old=[rod0] + rings_g, sk_old=sk_all,
             stack=base + [("기어", GT, "new"), ("팔", Z_ARM_TOP - GT, "new")], stack_title=f"{H_GEAR} 꼬치 옆모습"),
        dict(cap=f"{H_GEAR} 꼬치 끝에 얇은 고리를 끼워요. 기어와 0.5 mm 띄워 기어가 가볍게 돌아야 해요.",
             new=[ring_gear], old=[rod0, gear0, arm0] + rings_g, sk_old=sk_all,
             stack=base + [("기어", GT, "old"), ("팔", Z_ARM_TOP - GT, "old"), ("", 0.5, "gap"), ("고리 2", RING_T, "new")], stack_title=f"{H_GEAR} 꼬치 옆모습"),
        dict(cap="팔 끝의 돋을 구멍에 40 mm 꼬치를 구멍 끝까지 꼭 끼워 손잡이로 써요.",
             new=[hc], old=[rod0, gear0, arm0, ring_gear] + rings_g, sk_old=sk_all,
             stack=[("기어+팔", Z_ARM_TOP, "old"), (f"돋을 {Z_PAD_TOP - Z_ARM_TOP:g}", Z_PAD_TOP - Z_ARM_TOP, "old"), (f"손잡이 꼬치 {SK_HANDLE[0]} mm", 25, "new")],
             stack_title="손잡이 꼬치 옆모습", rod=False),
        dict(cap="손잡이를 시계 방향으로 천천히(초당 2바퀴 이하) 돌려요. 이가 막대를 올리고, 이가 끝나면 막대가 툭 떨어져요. 거꾸로는 돌리지 않아요.",
             old=[rod0, gear0, arm0, ring_gear, hc] + rings_g, sk_old=sk_all,
             spin=[(GX, GY, RA + 7, 55, -35)], arrows=[(-14, 40, -14, 62)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("I", "R"), rows=(1, 15), per_row=4, pw=280,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def _hole_r(m, z, xy):
    sec = K.D.man_slice(m, z)
    return Point(*xy).distance(sec.boundary) if sec.contains(Point(*xy)) is False else 0.0


def check():
    rows = []
    rec = main_run()
    st = stats(rec)
    m_, (cx, cy) = rod_mass_cg()
    W = m_ * G_ACC
    # 1 자리
    names = [K.name_of(*p) for p in (GP, UP, DN)]
    rows.append(K.row("꼬치 자리가 모두 뒤판 구멍 위", names == [H_GEAR, H_UP, H_DOWN] and abs(UP[0] - DN[0]) < 1e-9,
                      f"기어 축 {H_GEAR}, 막대 안내 꼬치 {H_UP}·{H_DOWN}(서로 {S_GUIDE:g} mm). 기어 축은 책의 자리에서 {math.dist(GP, M_GEAR_C):.1f} mm 옮겼어요"))
    # 2 원본과 같은 구성
    ratio = st["top"] / M
    ok2 = Z_T == 16 and CNT == 5 and N_RACK == 6 and abs(ratio - M_LIFT / M_MOD) < 1.0
    rows.append(K.row("원본과 같은 구성: 잇수 16, 이는 5개만, 랙 이 6개, 올림 높이가 모듈의 21.5배쯤", ok2,
                      f"잇수 {Z_T}, 남은 이 {CNT}개(10~14번), 랙 이 {N_RACK}개, 올림 {st['top']:.1f} mm 는 모듈 {M:g} 의 {ratio:.1f}배(책 {M_LIFT:.1f} mm 는 모듈 {M_MOD:g} 의 {M_LIFT / M_MOD:.1f}배)"))
    # 3 올림 곡선
    ys = [(th, y) for th, y in rec if 40 <= th <= 160]
    th_c = sum(th - y / (RP * DEG) for th, y in ys) / len(ys)
    dev = max(abs(y - RP * DEG * (th - th_c)) for th, y in ys)
    ok3 = (st["jam"] is None and abs(st["first"] - M_FIRST) <= 3.0 and abs(st["rel"] - M_RELEASE) <= 3.0 and dev < 0.3
           and st["up"] < 0.25 and rec[-1][1] == 0.0)
    rows.append(K.row("기어를 한 바퀴 돌릴 때(기어·막대 실제 윤곽을 0.5도씩 움직여 봄) 막대가 책처럼 올라갔다 놓임", ok3,
                      f"첫 이가 닿는 각 {st['first']:.1f}도(책 {M_FIRST:g}), 가장 높이 {st['top']:.1f} mm, 놓는 각 {st['rel']:.1f}도(책 {M_RELEASE:g}). 40~160도는 굴림식 "
                      f"(올림 = 피치 반지름 {RP:g} 곱하기 돈 각)과 {dev:.2f} mm 안에서 같고, 0.5도마다 오른 양은 가장 클 때 {st['up']:.2f} mm(굴림 {RP * DEG * 0.5:.2f}). 끼는 자세 없음"))
    # 4 여러 바퀴
    mr = multi_run()
    tops = [max(y for th, y in mr if 360 * k <= th < 360 * (k + 1)) for k in range(3)]
    rests = [min(y for th, y in mr if 360 * k + 250 <= th <= 360 * k + 340) for k in range(3)]
    rows.append(K.row("세 바퀴 이어 돌려도 어긋남이 쌓이지 않음: 바퀴마다 같은 높이까지 오르고 매번 멈춤 자리로 돌아옴", max(tops) - min(tops) < 1e-6 and max(rests) < 1e-6,
                      f"바퀴마다 가장 높이 {', '.join(f'{t:.2f}' for t in tops)} mm, 이가 없는 구간(250~340도)의 막대 높이 {', '.join(f'{r:.2f}' for r in rests)} mm"))
    # 5 첫 이 낮춤
    pr = play_runs()
    plain = plain_first_runs()
    up_low = max(s_["up"] for _, _, s_ in pr)
    up_plain = max(s_["up"] for _, s_ in plain)
    rows.append(K.row("쉬던 막대에 이가 다시 물릴 때 이끝끼리 부딪히지 않고 비탈을 타고 들어감(첫 이를 낮춤)", up_low <= 0.45 and up_plain >= 0.9,
                      f"막대 멈춤 높이가 0.6 mm 낮거나 높아도, 막대가 옆으로 0.65 mm 옮겨 앉아도(15가지) 한 걸음(1도)에 오르는 양이 가장 클 때 {up_low:.2f} mm(굴림 {RP * DEG:.2f}). "
                      f"첫 이를 안 낮추면 막대가 0.6 mm 높게 쉬는 경우 한꺼번에 {up_plain:.2f} mm 튀어 올라요(이끝끼리 부딪힘)"))
    # 6 꼬치 놀음
    tops_p = [s_["top"] for _, _, s_ in pr]
    rels = [s_["rel"] for _, _, s_ in pr]
    ok6 = all(s_["jam"] is None for _, _, s_ in pr) and max(tops_p) <= LIFT_DESIGN - 0.9 and min(tops_p) > 45 and min(rels) >= 183 and max(rels) <= 191
    rows.append(K.row("꼬치 놀음에도 걸리지 않음: 막대가 옆으로 0.3·0.65 mm 옮겨 앉고(양쪽), 멈춤 높이가 0.6 mm 달라도(위아래) 한 바퀴 내내 돌아감", ok6,
                      f"15가지 모두 끼임 없음. 가장 높이 {min(tops_p):.1f}~{max(tops_p):.1f} mm(홈이 허락하는 {LIFT_DESIGN:g} mm 안), 놓는 각 {min(rels):.0f}~{max(rels):.0f}도. "
                      f"이끝과 랙 이뿌리 사이는 막대가 기어 쪽으로 0.65 mm 와도 닿지 않아요(이뿌리를 {RFX:g}·{RKX:g} mm 더 팠어요)"))
    # 7 되돌림 힘(무게)
    d = cx - SX
    e = abs(d) + K.SKEWER_D / 2 + 0.3 + REST_C                       # 무게중심 어긋남 + 꼬치 반지름 + 꼬치 놀음 + 홈 놀음(가장 나쁜 쐐기 자세)
    wr = {mu: S_GUIDE / (2 * mu * e) for mu in (0.3, 0.5)}
    rows.append(K.row("막대가 제 무게로 떨어짐(쐐기 끼임 한계): 두 꼬치 사이가 마찰의 2배 곱하기 어긋남보다 5배 이상 넓음(마찰 0.3·0.5 모두)", min(wr.values()) >= 5.0,
                      f"막대 약 {m_:.1f} 그램(실제 입체 부피, 채움 20퍼센트·벽 3겹 어림), 무게 중심이 꼬치 줄에서 오른쪽으로 {abs(d):.1f} mm. 꼬치와 홈 놀음까지 더한 가장 나쁜 어긋남 {e:.1f} mm. "
                      f"꼬치 둘이 {S_GUIDE:g} mm 떨어져 있어서 막대가 기울어 끼려면 어긋남이 {S_GUIDE / (2 * 0.3):.0f} mm(마찰 0.3)·{S_GUIDE / (2 * 0.5):.0f} mm(마찰 0.5)는 되어야 해요. "
                      f"끼임 한계는 실제 어긋남의 {wr[0.3]:.0f}배(마찰 0.3)·{wr[0.5]:.0f}배(마찰 0.5)로 멀어요. "
                      f"그때 홈 벽 마찰은 무게의 {abs(d) / S_GUIDE * 2 * 0.5:.2f}배 이하라서 가벼운 막대도 떨어져요(100원 동전 주머니는 달지 않아도 돼요)"))
    # 8 떨어지는 동안
    ft = fall_test()
    rows.append(K.row("떨어지는 동안 기어가 계속 돌아도 안 부딪힘(손으로 초당 2바퀴까지)", ft[1.0][0] and ft[2.0][0],
                      f"막대가 {st['top']:.0f} mm 떨어지는 데 중력의 절반으로 어림해도 {ft[1.0][1]:.2f} 초. 그동안 기어를 초당 1·2·3·4바퀴로 돌려 실제 윤곽을 겹쳐 보니 "
                      + "·".join(f"{int(r)}바퀴 {'안 부딪힘' if ok else '부딪힘'}" for r, (ok, _) in sorted(ft.items())) + ". 다음 이가 닿을 때까지는 기어가 반 바퀴 넘게 더 돌아야 해요"))
    # 9 멈춤 턱과 충격
    v = math.sqrt(2 * 9810.0 * st["top"]) / 1000.0                  # m/s
    k_c = 500.0e3                                                    # N/m (500 N/mm)
    F_imp = v * math.sqrt(k_c * m_ / 1000.0)
    lever = Z_ROD[1] / 2 + 2.0
    Zs = math.pi * K.SKEWER_D ** 3 / 32
    sig = F_imp * lever / Zs
    sk_up = _circ(UP, K.SKEWER_D / 2, 64)
    gap_top = sk_up.distance(rod_plan())
    gap_bot_clear = (Y_B - REST_C) - (Y_SLOT_BOT + max(tops_p))
    sig5 = sig * math.sqrt(5.0)
    rows.append(K.row("멈춤 턱(홈 위 끝이 위 안내 꼬치에 얹힘)과 떨어질 때의 충격이 견딜 만함", gap_top < 1e-6 and gap_bot_clear >= 0.9 and sig < 35.0,
                      f"쉴 때 홈 위 끝이 꼬치에 닿아 멈춰요(틈 {gap_top:.3f} mm). 홈 끝은 꼬치 둘레를 감싸는 둥근 모양이라 한 점에 몰리지 않고, 위 끝 살은 {WALL:g} mm 예요. "
                      f"가장 높이 올라도 아래 꼬치와 홈 아래 끝 사이가 {gap_bot_clear:.1f} mm 남아 막대가 빠지지 않아요. "
                      f"{st['top']:.0f} mm 떨어지면 속도는 초당 {v:.2f} 미터. 닿는 곳이 1 mm 눌릴 때 약 50 킬로그램 무게의 힘이 드는 굳기라고 어림하면 멈출 때 부딪히는 힘은 약 {F_imp / 9.81:.1f} 킬로그램 무게예요. "
                      f"꼬치가 뒤판 면에서 {lever:.0f} mm 지점에서 이 힘을 받아 휘는 부담은 꼬치가 견디는 한도로 잡은 값의 {100 * sig / 35.0:.0f}퍼센트예요(굳기를 5배로 크게 어림하면 그 {100 * sig5 / 35.0:.0f}퍼센트라서 오래 쓰면 위 안내 꼬치가 휠 수 있어요). "
                      f"막대 홈 옆 살(3 mm와 5.6 mm 폭)이 받는 부담은 한도의 {100 * F_imp / ((WALL + (ROD_XR - SX - SLOT_HW)) * GT) / 35.0:.0f}퍼센트라 충분해요"))
    # 10 끼임(올리는 동안)
    lf = lift_forces()
    wf = lf["worst"]
    pf = [lift_forces(dx, 0.0)["worst"] for dx in (-0.65, 0.65)]
    pw3 = max(w[0.3] for w in pf + [wf])
    pw5 = max(w[0.5] for w in pf + [wf])
    rows.append(K.row("막대가 두 안내 꼬치 사이에서 기울어 끼지 않음: 기어가 올리는 걸음마다 필요한 힘이 막대 무게의 5배 이하(마찰 0.3·0.5 모두, 꼬치 놀음으로 막대가 옆으로 0.65 mm 옮겨 앉아도)",
                      all(math.isfinite(x) and x <= 5.0 for x in (pw3, pw5)) and lf["n"] > 100,
                      f"올리는 {lf['n']} 걸음마다 실제 닿는 점과 랙 이 옆면 방향(위로 비스듬히 20도)으로 힘의 평형을 풀었어요. 이가 미는 자리는 늘 두 꼬치({H_DOWN}, {H_UP}) 사이예요. "
                      f"마찰 0.3 일 때 가장 나쁜 걸음에 막대 무게의 {wf[0.3]:.2f}배, 0.5 일 때 {wf[0.5]:.2f}배(끼이면 무한대). 막대가 옆으로 0.65 mm 옮겨 앉은 두 경우까지 모두 합쳐 가장 나쁜 값은 {pw3:.2f}배·{pw5:.2f}배. "
                      "가장 나쁜 걸음은 마지막 이의 끝이 랙 이 옆면을 밀 때예요. 첫 이를 낮춘 뒤 한 걸음에 0.4 mm 까지 튀어 오르는 걸음도 이 계산에 들어 있고, 막히지 않고 넘어가요. "
                      "이 면 마찰이 힘 방향을 기울이는 쪽도 양쪽 모두 풀었어요"))
    rows.append(K.row("손잡이를 돌리는 힘이 작음(손으로 충분히 돌림)", lf["hand_n"] < 1.0,
                      f"막대 무게({m_:.1f} 그램)를 올리는 가장 나쁜 걸음에서 손잡이 꼬치에 드는 힘은 약 {lf['hand_n'] / G_ACC:.0f} 그램 무게(손가락 하나로 충분). 기어와 뒤판·고리 마찰은 따로 있어요"))
    # 11 거꾸로
    rv = reverse_test()
    rl = reverse_load()
    rows.append(K.row("거꾸로 돌리면 이가 랙 위에 걸려 멈추고, 억지로 돌려도 이가 안 부러짐(억지로 돌리지 않게 글에 적음)", rv is not None and rv["angle"] < -90 and rl["sig"] < 20.0,
                      (f"막대는 멈춤 자리라 더 내려갈 수 없어요. 거꾸로 {-rv['angle']:.0f}도 돌면 마지막 이가 위에서 랙 이에 닿아 막혀요(비켜 서려면 막대가 {rv['down']:.1f} mm 더 내려가야 해요). "
                       f"손잡이를 힘센 손으로 억지로 밀어(약 {HAND_PUSH / 9.81:.0f} 킬로그램 무게) 이 이끝에 걸리는 힘은 약 {rl['F'] / 9.81:.1f} 킬로그램 무게이고, 이뿌리가 받는 부담은 출력 재료가 견디는 한도로 잡은 값의 {100 * rl['sig'] / 20.0:.0f}퍼센트예요. "
                       "앞으로 돌리면 곧 풀려요" if rv else "걸리지 않음(원본과 달라요)")))
    # 12 겹침
    bad, worst, n = overlaps()
    rows.append(K.row(f"입체로 움직여 겹침 0(기어 {len(sample_thetas())}가지 각도, 막대 옆 놀음 0.15 mm 포함), 부품 쌍마다 따로", not bad,
                      "; ".join(bad[:4]) if bad else f"{n}쌍을 재어 겹친 부피가 가장 클 때 {worst:.4f} 세제곱 mm(기어·막대·손잡이 꼬치·세 꼬치·고리 셋·뒤판·바닥판)"))
    # 13 팔이 랙 위를 지나감
    arm_gap = 9e9
    for th in (0, 30, 60, 90, 100, 120, 150, 180, 190, 240, 300):
        arm = arm_asm().rotate((0.0, 0.0, -th)).translate((GX, GY, 0.0))
        arm_gap = min(arm_gap, arm.min_gap(rod_solid(Y_at(th)), 6.0))
        for r_ in (statics()[4][1], statics()[5][1]):
            arm_gap = min(arm_gap, arm.min_gap(r_, 6.0))
    rows.append(K.row("손잡이 팔(기어 앞)이 랙 막대·고리 위를 지나가도 0.5 mm 이상 떨어짐", arm_gap >= 0.5,
                      f"팔 아랫면은 기어 둘레 안쪽에서 45도로 올라가요. 11가지 각도에서 팔과 막대·고리 사이가 가장 가까울 때 {arm_gap:.2f} mm"))
    # 14 손잡이
    hz0, hz1 = SK_HANDLE[1], SK_HANDLE[2]
    y_low = GY - HR - K.SKEWER_D / 2
    hg = 9e9
    others = [m for nm, m in statics() if nm not in ("뒤판", "바닥판")] + [rod_solid(0.0)]
    for th in range(0, 360, 30):
        h = handle_solid(th)
        for o in others + [rod_solid(Y_at(th))]:
            hg = min(hg, h.min_gap(o, 12.0))
    ok14 = HR >= 18 and Z_PAD_TOP - Z_HOLE >= 8 and hz0 >= 12 and hz1 <= 60 and y_low - K.BASE_TOP >= 12 and hg >= 0.5
    rows.append(K.row("손잡이: 축에서 18 mm 이상, 꼬치 8 mm 이상 물림, 끝이 뒤판 앞 60 mm 이내, 뒤판·바닥판과 손가락 자리 12 mm 이상, 다른 부품과 0.5 mm 이상", ok14,
                      f"손잡이 꼬치 구멍이 축에서 {HR:g} mm, 돋을에 {Z_PAD_TOP - Z_HOLE:g} mm 물림, 뒤판 앞 {hz0:g}~{hz1:g} mm(뒤판과 손가락 사이 {hz0:g}), "
                      f"가장 낮을 때 바닥판 위 {y_low - K.BASE_TOP:.0f} mm, 12가지 각도에서 막대·고리·꼬치와 가장 가까울 때 {hg:.1f} mm"))
    # 15 꼬치 길이
    lens = [SK_GEAR, SK_GUIDE, SK_HANDLE]
    ok15 = all(s_["len"] % 5 == 0 for s_ in SKEWERS) and all(abs((z1 - z0) - Ln) < 1e-9 for Ln, z0, z1 in lens) and max(z1 for _, _, z1 in lens) <= 60 \
        and max(SK_GEAR[2], SK_GUIDE[2]) <= 40
    rows.append(K.row("꼬치 길이 5 mm 단위, 뒤판 앞으로 60 mm 이내(뒤판에 꽂는 꼬치는 40 mm 이내)", ok15,
                      f"기어 축 25 mm(앞으로 {SK_GEAR[2]:g}), 안내 꼬치 20 mm 둘(앞으로 {SK_GUIDE[2]:g}), 손잡이 40 mm(뒤판 앞 {hz0:g}~{hz1:g})"))
    # 16 앞뒤 쌓기
    ok16 = (Z_GRING[0] - Z_ARM_TOP >= 0.3 and Z_RRING[0] - Z_ROD[1] >= 0.3 and SK_GEAR[2] - Z_GRING[1] >= 1.0 and SK_GUIDE[2] - Z_RRING[1] >= 1.0
            and Z_ROD == (0.0, GT) and Z_HOLE - Z_ARM_TOP > 0 and Z_PAD_TOP > Z_HOLE + 8)
    rows.append(K.row("앞뒤(z) 쌓기: 기어와 막대는 같은 높이에서 물리고, 고리는 0.3 mm 이상 띄우고, 꼬치는 고리 앞으로 나옴", ok16,
                      f"기어 0~{GT:g}(팔 {GT:g}~{Z_ARM_TOP:g}) · 막대 {Z_ROD[0]:g}~{Z_ROD[1]:g}(같은 높이). 기어 고리 {Z_GRING[0]:g}~{Z_GRING[1]:g}(꼬치 끝 {SK_GEAR[2]:g}), "
                      f"막대 고리 {Z_RRING[0]:g}~{Z_RRING[1]:g}(꼬치 끝 {SK_GUIDE[2]:g}), 손잡이 구멍 바닥 {Z_HOLE:g}"))
    # 17 구멍 크기
    gs = gear_asm()
    hr = {"기어 축 구멍(도는)": (_hole_r(gs, 4.0, (0.0, 0.0)), K.TURN_D / 2),
          "손잡이 구멍(꼭 낌)": (_hole_r(gs, 24.0, (HR * math.cos(ARM_DEG * DEG), HR * math.sin(ARM_DEG * DEG))), K.FIT_D / 2),
          "막대 홈(미끄럼)": (_hole_r(rod_asm(), 4.0, (SX, (Y_SLOT_TOP + Y_SLOT_BOT) / 2)), K.TURN_D / 2)}
    ok17 = all(abs(a - b) < 0.06 and a > K.SKEWER_D / 2 for a, b in hr.values())
    hb = _hole_r(gs, 15.0, (HR * math.cos(ARM_DEG * DEG), HR * math.sin(ARM_DEG * DEG)))
    rows.append(K.row("꼬치가 구멍에 들어감(부품을 잘라 구멍 크기를 잼), 손잡이 구멍은 바닥이 막힘", ok17 and hb == 0.0,
                      ", ".join(f"{k} 지름 {2 * a:.2f}" for k, (a, b) in hr.items()) + f" — 꼬치 지름 {K.SKEWER_D:g}; 손잡이 구멍 바닥(z {Z_HOLE:g}) 아래는 막힘"))
    # 18 이 모양
    tip_g = K.CM.tip_thickness(Z_T, M, s=math.pi * M / 2 - BL)
    tip_r = T_FRAC * PC - 2 * M * math.tan(20 * DEG)
    ring = Point(GX * 0, 0).buffer(RF + 0.3, 256).exterior
    g_in = gear_outline().intersection(ring.buffer(0.01))
    root_t = max(p.length for p in getattr(g_in, "geoms", [g_in])) / 2 if not g_in.is_empty else 0
    rows.append(K.row("이 모양: 이끝 두께 1.2 mm 이상(기어·랙 모두), 이뿌리 두께, 이 사이 틈", min(tip_g, tip_r) >= 1.2 and root_t >= 3.0,
                      f"기어 이끝 {tip_g:.2f} mm, 랙 이끝 {tip_r:.2f} mm, 기어 이 한 개의 이뿌리 쪽 두께 약 {root_t:.1f} mm. 첫 이는 이끝을 {RA - R_FIRST:.2f} mm 낮췄어요. "
                      f"기어 이는 피치원에서 {BL} mm 얇게, 랙 이는 간격의 {T_FRAC} 배로 깎아 이 사이 틈이 약 {PC * (0.5 - T_FRAC) + BL:.2f} mm 예요"))
    # 19 살 두께
    walls = {"막대 홈 둘레": K.min_wall(rod_plan()),
             "기어 축 구멍 둘레": K.min_wall(K.D.man_slice(gs, 4.0)),
             "손잡이 구멍 둘레": PAD_R - K.FIT_D / 2,
             "손잡이 구멍 바닥 아래 비탈": (Z_HOLE - (GT + (HR + K.FIT_D / 2 - (R_BLANK - 0.5)))) / math.sqrt(2),
             "손잡이 팔 폭": ARM_W, "랙 이끝": tip_r, "기어 이끝": tip_g, "허브·팔 높이": Z_ARM_TOP - GT}
    wmin = min(v for v in walls.values() if v is not None)
    rows.append(K.row("살 두께 2 mm 이상(이끝 1.2 mm 이상은 위 이 모양 검사에서)", wmin >= 1.2 and all(v >= K.MIN_WALL - 1e-6 for k_, v in walls.items() if "이끝" not in k_ and v is not None),
                      ", ".join(f"{k_} {v:.1f}" for k_, v in walls.items() if v is not None)))
    # 20 서포트
    rep, ok_ov = [], True
    for p in PARTS:
        tm = K.to_mesh(p["make"]())
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        badf = (nz < -0.72) & (zc > 0.05)
        a = float(ar[badf].sum())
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
    # 22 무대 안
    top_pt = ROD_TOP + max(tops_p)
    rows.append(K.row("무대 안(바닥판 위·뒤판 안)", ROD_BOT - K.BASE_TOP >= 5 and top_pt <= K.BOARD_Y[1] - 3 and GX + HR + PAD_R < K.BOARD_X[1],
                      f"막대 아래 끝이 바닥판 위 {ROD_BOT - K.BASE_TOP:.1f} mm, 가장 높이 올랐을 때 막대 위 끝 {top_pt:.1f}(뒤판 위 끝 {K.BOARD_Y[1]:g}), 기어·팔 오른쪽 끝 {GX + HR + PAD_R:.0f}"))
    # 23 조립 순서
    pw, pwhere = 0.0, ""
    guide_sk = [_sk(*UP, SK_GUIDE[1], SK_GUIDE[2]), _sk(*DN, SK_GUIDE[1], SK_GUIDE[2])]
    axle = _sk(*GP, SK_GEAR[1], SK_GEAR[2])
    bd = board_solid()
    for dz in (30.0, 20.0, 12.0, 6.0, 2.0, 0.05):                       # 막대를 앞에서 안내 꼬치에 꿰어 뒤판까지
        mt = rod_solid(0.0).translate((0.0, 0.0, dz))
        for nm, o in [("안내 꼬치", guide_sk[0]), ("안내 꼬치", guide_sk[1]), ("기어 축 꼬치", axle), ("뒤판", bd)]:
            v = vol(mt ^ o)
            if v > pw:
                pw, pwhere = v, f"막대가 {nm} 와 {dz:g} mm 앞에서"
    base_fixed = guide_sk + [axle, bd, rod_solid(0.0)]
    for dz in (20.0, 10.0, 4.0, 1.0, 0.0):                                # 얇은 고리를 앞에서 밀어 넣기
        for c, r_ in ((UP, "위"), (DN, "아래")):
            mt = _ring(*c, Z_RRING[0]).translate((0.0, 0.0, dz))
            for o in base_fixed:
                v = vol(mt ^ o)
                if v > pw:
                    pw, pwhere = v, f"{r_} 고리가 {dz:g} mm 앞에서"
    rings_on = [_ring(*UP, Z_RRING[0]), _ring(*DN, Z_RRING[0])]
    for dz in (30.0, 20.0, 12.0, 6.0, 2.0, 0.05):                         # 기어를 앞에서 기어 축에 꿰어 뒤판까지(기어 각 0 으로)
        mt = gear_solid(0).translate((0.0, 0.0, dz))
        for o in base_fixed + rings_on:
            v = vol(mt ^ o)
            if v > pw:
                pw, pwhere = v, f"기어가 {dz:g} mm 앞에서"
    placed = base_fixed + rings_on + [gear_solid(0)]
    for dz in (20.0, 10.0, 4.0, 1.0, 0.0):                                # 기어 고리
        mt = _ring(*GP, Z_GRING[0]).translate((0.0, 0.0, dz))
        for o in placed:
            v = vol(mt ^ o)
            if v > pw:
                pw, pwhere = v, f"기어 고리가 {dz:g} mm 앞에서"
    placed += [_ring(*GP, Z_GRING[0])]
    for dz in (30.0, 12.0, 4.0, 1.0, 0.0):                                # 손잡이 꼬치를 앞에서 구멍에
        mt = handle_solid(0).translate((0.0, 0.0, dz))
        for o in placed:
            v = vol(mt ^ o)
            if v > pw:
                pw, pwhere = v, f"손잡이 꼬치가 {dz:g} mm 앞에서"
    rows.append(K.row("조립 순서: 꼬치, 막대(앞에서 꿰어 뒤판까지), 막대 고리, 기어(기어 각 0, 이 없는 둘레가 막대 쪽), 기어 고리, 손잡이 꼬치가 차례로 앞에서 막힘 없이 들어감", pw < 1e-3,
                      f"제자리까지 5~6 자리로 나눠 넣어 볼 때 가장 큰 겹침 {pw:.4f} 세제곱 mm {pwhere if pw >= 1e-4 else ''}. 기어를 끼운 자리에서 이는 랙과 맞닿지 않아요(이 없는 둘레와 랙 이끝 사이 "
                      f"{RP - M - R_BLANK:.2f} mm)".strip()))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    th = 0
    return dict(
        turn=0,
        view=dict(az=-24, el=14, zoom=1.0),
        steps=[
            dict(text="꼬치를 표대로 잘라요(25 mm 1개, 20 mm 2개, 40 mm 1개). 무대는 똑바로 세워요.", add=[]),
            dict(text=f"{H_GEAR} 구멍에 25 mm 꼬치를, {H_UP} 과 {H_DOWN} 구멍에 20 mm 꼬치를 뒤에서 꼭 끼워요. 뒤끝이 뒤판 뒷면에서 2 mm 나오게 꾹 눌러요.",
                 add=[dict(kind="skewer", len=SK_GEAR[0], at=H_GEAR, solid=_sk(*GP, SK_GEAR[1], SK_GEAR[2])),
                      dict(kind="skewer", len=SK_GUIDE[0], at=H_UP, solid=_sk(*UP, SK_GUIDE[1], SK_GUIDE[2])),
                      dict(kind="skewer", len=SK_GUIDE[0], at=H_DOWN, solid=_sk(*DN, SK_GUIDE[1], SK_GUIDE[2]))]),
            dict(text=f"랙 막대의 긴 홈을 {H_UP}·{H_DOWN} 꼬치에 함께 끼워 뒤판에 닿게 밀어요. 이가 오른쪽을 봐요. 막대가 내려와 긴 홈의 맨 위 끝이 {H_UP} 꼬치에 얹혀 멈춰요.",
                 add=[dict(kind="print", file="081-rod.stl", solid=rod_solid(0.0))]),
            dict(text=f"{H_UP}·{H_DOWN} 꼬치 끝에 얇은 고리를 1개씩 끼워요. 막대가 빠지지 않고, 위아래로 가볍게 미끄러져야 해요.",
                 add=[dict(kind="ring", t=2, solid=_ring(*UP, Z_RRING[0])), dict(kind="ring", t=2, solid=_ring(*DN, Z_RRING[0]))]),
            dict(text=f"결손 기어를 {H_GEAR} 꼬치에 끼워 뒤판에 닿게 밀어요. 이 없는 매끈한 둘레가 랙 막대 쪽(왼쪽)을 보고, 손잡이 팔은 위를 봐요.",
                 add=[dict(kind="print", file="081-gear.stl", solid=gear_solid(th))]),
            dict(text=f"{H_GEAR} 꼬치 끝에 얇은 고리를 끼워요. 기어가 가볍게 돌아야 해요.",
                 add=[dict(kind="ring", t=2, solid=_ring(*GP, Z_GRING[0]))]),
            dict(text="손잡이 팔 끝의 돋을 구멍에 40 mm 꼬치를 구멍 끝까지 꼭 끼워 손잡이로 써요.",
                 add=[dict(kind="skewer", len=SK_HANDLE[0], at="손잡이", solid=handle_solid(th))]),
            dict(text="손잡이를 시계 방향으로 쉬지 않고 천천히(초당 2바퀴 이하) 돌려요. 이가 있는 동안 막대가 올라가고, 이가 끝나면 막대가 툭 떨어져요. 거꾸로는 돌리지 않아요.", add=[]),
        ])
