# 344 요동 기관(구멍판 방식) — 실린더가 가운데 트러니언(옆 축)으로 흔들리고, 피스톤 막대가 크랭크 핀에 바로 걸린다(안내 없음, 증기 없이 움직임만).
# 3D 모델(src/mm507/models/m344.ts, kit/k344.ts, 설계표 docs/mm507-sheets/344.md)의 배치를 ×50 mm 로 옮겼다.
#   모델: 트러니언 O (0, 1.12), 크랭크 축 C (0, 2.72), 크랭크 반지름 0.40, 피스톤 막대 1.62 → O (0, 56), C (0, 136), R 20, L 81 mm.
#   구멍판: O → K5 (0, 60), C → K13 (0, 140). 둘 다 4 mm 위로 옮겨 축 사이 거리 80 mm·크랭크 반지름 20 mm 는 그대로다.
# 좌표: x 오른쪽, y 위, z 앞(뒤판 앞면 z = −15). 모든 출력 부품은 z 방향으로 쌓은 판(프리즘)이라, 검사는 z 층마다 평면 모양으로 한다.
#
# z 층(뒤 → 앞, mm):
#   뒤판 −21~−15 | 받침 막대 둘 −15~−9 (+ 크랭크 받침 와셔 −9~−8, 베어링 둔덕 −9~−1.9)
#   크랭크 팔 판 −7.5~−3, 통 −3~1, 핀 둔덕 −3~4.5 | 멈춤 고리 1.5~3.5 | 꼬치 K5·K13 앞 끝 4.0
#   실린더 바닥 −1.4~4.6, 벽 4.6~15.4, 덮개 15.4~19.0 | 피스톤 5~15, 막대·눈 5~13 | 손잡이 13.5~27.5
import math
from functools import lru_cache

from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 344
NAME = "요동 기관"
MODEL = "m344"
TESTED = "2026-12-15"            # 실제로 뽑아 조립해 잘 움직이는 것을 확인한 날(docs/make507-board-prd.md 시험 출력 기록)

# ── 3D 모델 치수(× 50 mm) ──
MODEL_O = (0.0, 1.12 * 50)          # (0, 56)
MODEL_C = (0.0, 2.72 * 50)          # (0, 136)
R = 0.40 * 50                       # 크랭크 반지름 20
ROD_L = 1.62 * 50                   # 크랭크 핀 ↔ 피스톤 가운데 81
TH0 = 4.06141                       # 설계표 t 0 의 크랭크 각(rad)
SHEET = [  # 설계표 동작 표: (θ°, γ°, 피스톤 가운데 ×50 mm)
    (232.7, 10.71, -0.3155 * 50), (292.7, -7.15, -0.3794 * 50), (328.7, -13.79, -0.1865 * 50),
    (22.7, -11.88, 0.1728 * 50), (82.7, -1.46, 0.3774 * 50), (142.7, 9.80, 0.2497 * 50), (196.7, 14.47, -0.0863 * 50),
]

# ── 구멍판 위 자리 ──
H_O, H_C = "K5", "K13"
O = K.hole(H_O)                     # (0, 60) 트러니언 꼬치
C = K.hole(H_C)                     # (0, 140) 크랭크 축 꼬치
DIST = C[1] - O[1]                  # 80
H_BB = ("G5", "O5")                 # 베어링 막대 고정 꼬치
H_CB = ("G12", "O12")               # 크랭크 받침 막대 고정 꼬치

# ── z 층 ──
Z_BOARD = (K.BOARD_BACK, K.BOARD_FRONT)          # −21 ~ −15
Z_BEAM = (-15.0, -9.0)
Z_CB_WASH = (-9.0, -8.0)
Z_BB_BOSS = (-9.0, -1.9)
Z_ARM = (-7.5, -3.0)
Z_HUB = (-3.0, 1.0)
Z_PINBOSS = (-3.0, 4.5)
Z_RING = (1.5, 3.5)
Z_CYL_BACK, Z_FLOOR, Z_CYL_FRONT = -1.4, 4.6, 15.4
Z_COVER = (15.4, 19.0)
Z_PISTON = (5.0, 15.0)
Z_ROD = (5.0, 13.0)
Z_KNOB = (13.5, 27.5)

# ── 꼬치(길이 mm, z 범위) ──
SK_AXLE = (K.BOARD_BACK, K.BOARD_BACK + 25.0)    # K5·K13: 뒤 끝을 뒤판 뒷면에 맞춤 → 앞 끝 z 4.0
SK_PEG = (K.BOARD_BACK, K.BOARD_BACK + 15.0)     # 받침 막대 고정: 앞 끝 z −6
SK_PIN = (Z_ARM[0], Z_ARM[0] + 35.0)             # 크랭크 핀: 팔 뒷면 ~ 손잡이 앞면 27.5
SK_DOWEL = (Z_CYL_BACK + 0.2, Z_CYL_BACK + 20.2)  # 덮개 못: −1.2 ~ 18.8

SKEWERS = [
    dict(len=25, count=2, use="트러니언 축(K5)·크랭크 축(K13) — 실린더와 크랭크가 이 둘레를 돌아요", at=[H_O, H_C]),
    dict(len=15, count=4, use="받침 막대 고정 꼬치", at=[*H_BB, *H_CB]),
    dict(len=35, count=1, use="크랭크 핀(크랭크 팔에 꼭 끼움, 앞 끝에 손잡이)", at=[]),
    dict(len=20, count=3, use="실린더 덮개 못", at=[]),
]
RINGS = {2: 1, 4: 0}
BUY = []

# ── 부품 치수 ──
BEAM_X = 53.5                       # 받침 막대 반길이(모델 1.07 × 50)
BEAM_H = 12.0                       # 막대 높이(모델 9 → 구멍 둘레 살 때문에 12)
BB_BOSS_R = 6.0                     # 둔덕(막대 높이 12 안에 들어가야 받침 없이 뽑힘)
CB_PED_R = 8.0                      # 크랭크 받침 둥근 머리(모델 0.16 × 50)
CB_WASH_R = 6.0
ARM_W = 14.0                        # 크랭크 팔 폭
HUB_R = 7.0
PINBOSS_R = 6.5
EYE_R = 6.5
KNOB_R = 7.0
GAP = 0.4                           # 미끄러지는 곳 틈(한쪽)
PIST_W, PIST_LEN = 24.0, 8.0        # 피스톤 폭(실린더 가로), 길이(축 방향). 두께 = Z_PISTON
ROD_W = 6.0                         # 피스톤 막대 폭. 두께 = Z_ROD
BORE_W = PIST_W + 2 * GAP           # 24.8
CYL_WALL = 3.0
CYL_HW = BORE_W / 2 + CYL_WALL      # 바깥 반폭 15.4
BORE_V = (-27.0, 25.0)              # 실린더 속(트러니언에서 축 방향)
CAP = 10.0
CYL_V = (BORE_V[0] - CAP, BORE_V[1] + CAP)        # −37 ~ 35
NOTCH_HW = ROD_W / 2 + GAP          # 막대 틈 반폭 3.4
DOWELS = [(0.0, CYL_V[0] + CAP / 2), (-9.6, CYL_V[1] - CAP / 2), (9.6, CYL_V[1] - CAP / 2)]
WIN_HW = 8.0                        # 덮개 창 반폭(피스톤 반폭 12 보다 좁아 피스톤이 앞으로 빠지지 않음)
WIN_V = (BORE_V[0] + 4.0, BORE_V[1] - 4.0)
KNOB_L = Z_KNOB[1] - Z_KNOB[0]


def _rounded(g, r):
    return g.buffer(-r, join_style=2).buffer(r, 32)


# ═════════════════ 부품 평면 모양(각 부품 자기 좌표) ═════════════════
def bearing_beam_plan():
    """베어링 막대(뒤판 정면 좌표 그대로)"""
    bar = _rounded(box(-BEAM_X, O[1] - BEAM_H / 2, BEAM_X, O[1] + BEAM_H / 2), 2.0)
    holes = unary_union([K.fit_hole(*O)] + [K.fit_hole(*K.hole(h)) for h in H_BB])
    return bar.difference(holes), Point(*O).buffer(BB_BOSS_R, 64).difference(K.fit_hole(*O))


def crank_beam_plan():
    y = K.hole(H_CB[0])[1]
    bar = _rounded(box(-BEAM_X, y - BEAM_H / 2, BEAM_X, y + BEAM_H / 2), 2.0)
    ped = unary_union([box(-CB_PED_R, y, CB_PED_R, C[1]), Point(*C).buffer(CB_PED_R, 64)])
    holes = unary_union([K.fit_hole(*C)] + [K.fit_hole(*K.hole(h)) for h in H_CB])
    return unary_union([bar, ped]).difference(holes), Point(*C).buffer(CB_WASH_R, 64).difference(K.fit_hole(*C))


def arm_plan():
    """크랭크 팔(축 = 원점, 핀 = (R, 0)): 판, 통, 핀 둔덕"""
    plate = K.stadium((0, 0), (R, 0), ARM_W).difference(unary_union([K.turn_hole(0, 0), K.fit_hole(R, 0)]))
    hub = Point(0, 0).buffer(HUB_R, 64).difference(K.turn_hole(0, 0))
    boss = Point(R, 0).buffer(PINBOSS_R, 64).difference(K.fit_hole(R, 0))
    return plate, hub, boss


def knob_plan():
    return Point(0, 0).buffer(KNOB_R, 64).difference(K.fit_hole(0, 0))


def cylinder_plan():
    """실린더(트러니언 = 원점, +v = 크랭크 쪽): 바닥, 벽(속·막대 틈을 뺌), 덮개(창)"""
    outer = _rounded(box(-CYL_HW, CYL_V[0], CYL_HW, CYL_V[1]), 3.0)
    dh = unary_union([K.fit_hole(u, v) for u, v in DOWELS])
    floor = outer.difference(unary_union([K.turn_hole(0, 0), dh]))
    bore = box(-BORE_W / 2, BORE_V[0], BORE_W / 2, BORE_V[1])
    notch = box(-NOTCH_HW, BORE_V[1] - 1.0, NOTCH_HW, CYL_V[1] + 1.0)
    wall = outer.difference(unary_union([bore, notch, dh]))
    cover = outer.difference(unary_union([_rounded(box(-WIN_HW, WIN_V[0], WIN_HW, WIN_V[1]), 2.0), dh]))
    return floor, wall, cover


def piston_plan():
    """피스톤 + 막대 + 눈(눈 = 원점, −w = 피스톤 쪽): (피스톤, 막대+눈)"""
    piston = box(-PIST_W / 2, -ROD_L - PIST_LEN / 2, PIST_W / 2, -ROD_L + PIST_LEN / 2)
    rod = box(-ROD_W / 2, -ROD_L, ROD_W / 2, -EYE_R + 1.0)
    eye = Point(0, 0).buffer(EYE_R, 64)
    rod_eye = unary_union([rod, eye]).difference(K.turn_hole(0, 0))
    return piston, rod_eye


# ═════════════════ 출력 입체(받침 없이: 위층이 늘 아래층 안) ═════════════════
def print_layers(name):
    """부품별 [(평면 모양, z0, z1)] — 출력 자세(바닥 z 0)"""
    if name == "bearing":
        bar, boss = bearing_beam_plan()
        t = Z_BEAM[1] - Z_BEAM[0]
        return [(bar, 0, t), (boss, t, t + Z_BB_BOSS[1] - Z_BB_BOSS[0])]
    if name == "crankbeam":
        bar, wash = crank_beam_plan()
        t = Z_BEAM[1] - Z_BEAM[0]
        return [(bar, 0, t), (wash, t, t + Z_CB_WASH[1] - Z_CB_WASH[0])]
    if name == "arm":
        plate, hub, boss = arm_plan()
        a = Z_ARM[1] - Z_ARM[0]
        return [(plate, 0, a), (hub, a, a + Z_HUB[1] - Z_HUB[0]), (boss, a, a + Z_PINBOSS[1] - Z_PINBOSS[0])]
    if name == "knob":
        return [(knob_plan(), 0, KNOB_L)]
    if name == "cylinder":
        floor, wall, _ = cylinder_plan()
        f = Z_FLOOR - Z_CYL_BACK
        return [(floor, 0, f), (wall, f, Z_CYL_FRONT - Z_CYL_BACK)]
    if name == "cover":
        return [(cylinder_plan()[2], 0, Z_COVER[1] - Z_COVER[0])]
    if name == "piston":
        piston, rod_eye = piston_plan()
        return [(piston, 0, Z_PISTON[1] - Z_PISTON[0]), (rod_eye, 0, Z_ROD[1] - Z_ROD[0])]
    raise KeyError(name)


def make(name):
    return K.layers(print_layers(name))


PARTS = [
    dict(file="344-cylinder.stl", label="실린더 몸통(앞이 트인 통)", count=1, make=lambda: make("cylinder"),
         pose="바닥(뒷면)을 출력판에 대고 뽑아요"),
    dict(file="344-cover.stl", label="실린더 덮개(창이 난 판)", count=1, make=lambda: make("cover"), pose="납작하게 뽑아요"),
    dict(file="344-piston.stl", label="피스톤 + 피스톤 막대 + 눈(한 몸)", count=1, make=lambda: make("piston"), pose="납작하게 뽑아요"),
    dict(file="344-crank.stl", label="크랭크 팔(통·핀 둔덕 붙음)", count=1, make=lambda: make("arm"), pose="판을 아래로, 통·둔덕이 위로 서게 뽑아요"),
    dict(file="344-knob.stl", label="손잡이", count=1, make=lambda: make("knob"), pose="세워서 뽑아요"),
    dict(file="344-bearing.stl", label="베어링 막대(실린더 받침, 둔덕 붙음)", count=1, make=lambda: make("bearing"),
         pose="둔덕이 위로 서게 뽑아요"),
    dict(file="344-crankbeam.stl", label="크랭크 받침 막대", count=1, make=lambda: make("crankbeam"), pose="둥근 턱(와셔)이 위로 서게 뽑아요"),
]


# ═════════════════ 움직임(닫힌 식) ═════════════════
def state(th):
    """크랭크 각 th(rad) → 크랭크 핀 P, s = |OP|, 실린더 기울기 γ(rad), 피스톤 가운데(실린더 축 위, O 기준)"""
    P = (C[0] + R * math.cos(th), C[1] + R * math.sin(th))
    dx, dy = P[0] - O[0], P[1] - O[1]
    s = math.hypot(dx, dy)
    g = math.atan2(dy, dx) - math.pi / 2
    return P, s, g, s - ROD_L


def _place(geom, deg, at):
    return affinity.translate(affinity.rotate(geom, deg, origin=(0, 0)), at[0], at[1])


def _ring(x, y, z):
    return (Point(x, y).buffer(K.RING_OD / 2, 48).difference(Point(x, y).buffer(K.RING_D / 2, 48)), *z)


def _skewer(x, y, z):
    return (Point(x, y).buffer(K.SKEWER_D / 2, 32), *z)


def static_bodies():
    """움직이지 않는 것: [(이름, [(모양, z0, z1), ...])]"""
    hb = unary_union([K.fit_hole(x, y) for x, y in K.all_holes()])
    board = box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(hb)
    bar, boss = bearing_beam_plan()
    cbar, wash = crank_beam_plan()
    out = [
        ("뒤판", [(board, *Z_BOARD)]),
        ("바닥판", [(box(-120, 0, 120, K.BASE_TOP), -48.0, 48.0)]),
        ("베어링 막대", [(bar, *Z_BEAM), (boss, *Z_BB_BOSS)]),
        ("크랭크 받침 막대", [(cbar, *Z_BEAM), (wash, *Z_CB_WASH)]),
        ("꼬치 K5", [_skewer(*O, SK_AXLE)]),
        ("꼬치 K13", [_skewer(*C, SK_AXLE)]),
        ("멈춤 고리", [_ring(*C, Z_RING)]),
    ]
    for h in (*H_BB, *H_CB):
        out.append((f"꼬치 {h}", [_skewer(*K.hole(h), SK_PEG)]))
    return out


def moving_bodies(th):
    P, s, g, pl = state(th)
    gd, td = math.degrees(g), math.degrees(th)
    plate, hub, pboss = arm_plan()
    floor, wall, cover = cylinder_plan()
    piston, rod_eye = piston_plan()
    out = [
        ("크랭크 팔", [(_place(plate, td, C), *Z_ARM), (_place(hub, td, C), *Z_HUB), (_place(pboss, td, C), *Z_PINBOSS)]),
        ("크랭크 핀 꼬치", [_skewer(*P, SK_PIN)]),
        ("손잡이", [(_place(knob_plan(), 0, P), *Z_KNOB)]),
        ("실린더 몸통", [(_place(floor, gd, O), Z_CYL_BACK, Z_FLOOR), (_place(wall, gd, O), Z_FLOOR, Z_CYL_FRONT)]),
        ("실린더 덮개", [(_place(cover, gd, O), *Z_COVER)]),
        ("피스톤·막대", [(_place(piston, gd, P), *Z_PISTON), (_place(rod_eye, gd, P), *Z_ROD)]),
    ]
    for i, (u, v) in enumerate(DOWELS):
        x, y = _place(Point(u, v), gd, O).coords[0]
        out.append((f"덮개 못 {i + 1}", [_skewer(x, y, SK_DOWEL)]))
    return out


# 일부러 꼭 끼우거나 붙여 둔 짝(겹침 검사에서 뺌): 고리 ↔ 꼬치(빡빡하게 끼움), 한 덩어리로 묶인 실린더·덮개·못,
# 뒤판 ↔ 바닥판(홈에 끼움), 뒤판 ↔ 받침 막대 둘(앞면에 붙여 꼬치로 고정)
FIXED_PAIRS = {frozenset(p) for p in [("멈춤 고리", "꼬치 K13"), ("실린더 몸통", "실린더 덮개"),
                                       ("뒤판", "바닥판"), ("뒤판", "베어링 막대"), ("뒤판", "크랭크 받침 막대")]}
CYL_GROUP = {"실린더 몸통", "실린더 덮개", "덮개 못 1", "덮개 못 2", "덮개 못 3"}
ZGAP_MIN = 0.3      # 앞뒤로 겹쳐 보이는 두 부품 사이 z 틈 최소


def _pair_skip(a, b):
    if frozenset((a, b)) in FIXED_PAIRS:
        return True
    if a in CYL_GROUP and b in CYL_GROUP:
        return True
    return False


def _pair_eval(A, B):
    """두 부품의 층마다: (부딪힘 넓이, 앞뒤로 겹쳐 보일 때 가장 작은 z 틈, 같은 깊이일 때 가장 가까운 평면 거리)"""
    hit, zmin, dmin = 0.0, math.inf, math.inf
    for ga, a0, a1 in A:
        for gb, b0, b1 in B:
            zgap = max(a0 - b1, b0 - a1)
            ba, bb = ga.bounds, gb.bounds
            far = ba[0] > bb[2] + 30 or bb[0] > ba[2] + 30 or ba[1] > bb[3] + 30 or bb[1] > ba[3] + 30
            if far:
                continue
            if zgap < 1e-9:
                area = ga.intersection(gb).area
                if area > 1e-6:
                    hit += area
                else:
                    dmin = min(dmin, ga.distance(gb))
            else:
                if ga.intersection(gb).area > 1e-6:
                    zmin = min(zmin, zgap)
    return hit, zmin, dmin


@lru_cache(None)
def sweep(step_deg=5):
    """크랭크 한 바퀴(step 마다) 모든 짝 검사"""
    st = static_bodies()
    bad, zmin, near = [], math.inf, {}
    n = 0
    for i in range(len(st)):
        for j in range(i + 1, len(st)):
            a, b = st[i], st[j]
            if _pair_skip(a[0], b[0]):
                continue
            h, z, d = _pair_eval(a[1], b[1])
            n += 1
            if h > 0 or z < ZGAP_MIN:
                bad.append(f"{a[0]}↔{b[0]} 넓이 {h:.2f}, z틈 {z:.2f}")
            zmin = min(zmin, z)
    for k in range(0, 360, step_deg):
        th = TH0 + math.radians(k)
        mv_ = moving_bodies(th)
        pairs = [(m, q) for m in mv_ for q in st] + [(mv_[i], mv_[j]) for i in range(len(mv_)) for j in range(i + 1, len(mv_))]
        for a, b in pairs:
            if _pair_skip(a[0], b[0]):
                continue
            h, z, d = _pair_eval(a[1], b[1])
            n += 1
            if h > 0 or z < ZGAP_MIN:
                bad.append(f"{a[0]}↔{b[0]}({k}°) 넓이 {h:.2f}, z틈 {z:.2f}")
            zmin = min(zmin, z)
            key = tuple(sorted((a[0], b[0])))
            near[key] = min(near.get(key, math.inf), d)
    return bad, zmin, near, n


@lru_cache(None)
def motion():
    gam, pos, eng_lo, eng_hi, ys, ytop = [], [], [], [], [], []
    for k in range(0, 3600):
        th = math.radians(k / 10)
        P, s, g, pl = state(th)
        gam.append(math.degrees(g))
        pos.append(pl)
        eng_lo.append((pl - PIST_LEN / 2) - BORE_V[0])
        eng_hi.append(BORE_V[1] - (pl + PIST_LEN / 2))
    return dict(gmin=min(gam), gmax=max(gam), pmin=min(pos), pmax=max(pos), eng=min(min(eng_lo), min(eng_hi)),
                eng_lo=min(eng_lo), eng_hi=min(eng_hi))


def _overhang(lst):
    """위층이 아래층 밖으로 나간 넓이(받침이 필요한 곳)"""
    worst = 0.0
    lst = sorted(lst, key=lambda t: t[1])
    for i, (g, z0, z1) in enumerate(lst):
        if z0 <= 1e-9:
            continue
        below = unary_union([h for h, a0, a1 in lst[:i] if abs(a1 - z0) < 1e-9 or (a0 < z0 < a1)])
        worst = max(worst, g.difference(below).area)
    return worst


# ═════════════════ 안내 글 ═════════════════
GUIDE = dict(
    principle="피스톤 막대 끝이 크랭크 핀에 바로 걸려 있어요. 크랭크가 돌면 실린더가 가운데의 흔들리는 축(트러니언)을 중심으로 시계추처럼 흔들려요. "
              "실린더는 막대 쪽으로 기울어 따라가요. 그래서 막대를 곧게 잡아 주는 안내가 없어도 피스톤이 실린더 속을 오르내려요.",
    steps=[
        "꼬치를 잘라요. 25 mm 2개, 15 mm 4개, 35 mm 1개, 20 mm 3개예요. 자른 끝은 사포로 다듬어요.",
        "베어링 막대(작은 둔덕이 앞)를 뒤판 앞에 대고 구멍을 G5·K5·O5 에 맞춰요. "
        "뒤판 뒤에서 15 mm 꼬치를 G5·O5 에, 25 mm 꼬치를 K5 에 밀어 넣어요. 꼬치 뒤 끝이 뒤판 뒷면과 같아질 때까지 넣어요.",
        "크랭크 받침 막대(둥근 턱(와셔)이 앞)도 같은 방법으로 걸어요. G12·O12 에는 15 mm 꼬치, K13 에는 25 mm 꼬치예요.",
        "피스톤을 실린더 몸통 속에 넣고 막대를 위쪽 틈으로 빼요. 덮개를 앞에 얹어요. 20 mm 꼬치 3개를 못처럼 꽂아 몸통과 덮개를 묶어요.",
        "실린더 뒷면의 구멍을 K5 꼬치에 끼워요. 덮개 창이 앞, 막대가 위로 가게 해요. 실린더가 K5 둘레를 가볍게 흔들리는지 봐요.",
        "35 mm 꼬치(크랭크 핀)를 크랭크 팔의 작은 둔덕 구멍에 뒤에서 꽂아요. 꼬치 끝이 팔 뒷면과 같아지게 맞춰요. "
        "팔의 통 구멍을 K13 꼬치에 끼워요. 얇은 멈춤 고리(2 mm)를 K13 꼬치에 밀어 넣어 팔이 빠지지 않게 해요. "
        "K13 꼬치 끝은 고리 앞으로 0.5 mm 쯤 나와요. 팔은 가볍게 돌아야 해요.",
        "피스톤 막대 끝의 동그란 구멍을 크랭크 핀에 끼워요. 손잡이를 핀 끝과 같아질 때까지 밀어 넣어요. 손잡이를 잡고 크랭크를 천천히 돌려 봐요.",
    ],
    ask=["크랭크를 한 바퀴 돌리는 동안 실린더는 몇 번 왼쪽·오른쪽으로 기울까요? 가장 많이 기울 때 크랭크 핀은 어디에 있나요?",
         "피스톤이 가장 위·가장 아래에 올 때 실린더는 곧게 서 있을까요? 그때 크랭크 핀은 어디에 있나요?"],
    simplify=[
        "실린더의 흔들리는 축(K5)과 크랭크 축(K13)을 3D 모델보다 4 mm 위로 옮겼어요. 뒤판 구멍에 맞추려는 거예요. "
        "두 축 사이 80 mm, 크랭크 반지름 20 mm, 피스톤 막대 81 mm 는 모델과 같아요. 그래서 실린더가 기우는 각도와 피스톤이 오르내리는 거리도 같아요.",
        "모델의 기둥 둘은 뒤판이 대신해요. 가로 막대 둘(베어링 막대, 크랭크 받침 막대)은 출력해서 뒤판에 걸어요. 막대는 꼬치를 받치고 앞뒤 간격도 맞춰 줘요. "
        "막대 높이는 모델보다 조금 키웠어요(9 mm 에서 12 mm).",
        "둥근 실린더 대신 앞이 트인 네모 통을 쓰고, 창이 난 덮개를 꽂았어요. 모델의 투명한 벽 대신 창으로 피스톤이 보여요. "
        "모델의 위 끝 뚜껑은 없고, 막대는 위 덮개의 틈으로 지나요. 피스톤도 네모예요.",
        "피스톤 막대는 가는 둥근 막대 대신 납작한 막대예요. 크랭크 팔도 모델보다 굵어요. 크랭크 핀 끝의 너트 대신 손잡이가 붙어요.",
        "모델은 실린더 가운데가 뒤판에서 27.5 mm 앞이지만, 여기서는 약 22 mm 앞이에요. 막대와 고리 두께에 맞췄어요.",
    ],
    note="모든 부품을 받침(서포트) 없이 뽑아요. 실린더 몸통은 바닥을, 크랭크 팔과 받침 막대는 넓은 판을 출력판에 대요. 손잡이는 세워서 뽑아요. "
         "피스톤과 실린더 사이는 한쪽 0.4 mm 틈이에요. 빡빡하면 피스톤 옆을 사포로 조금 갈아요. 채움 20 % 면 충분해요.",
)


# ═════════════════ 그림 ═════════════════
def _world(th):
    return {n: L for n, L in moving_bodies(th)}


def draw():
    Cc = K.D.C
    th0 = TH0
    P, s, g, pl = state(th0)
    gd = math.degrees(g)
    floor, wall, cover = cylinder_plan()
    piston, rod_eye = piston_plan()
    plate, hub, pboss = arm_plan()
    bar, boss = bearing_beam_plan()
    cbar, wash = crank_beam_plan()
    gmax = math.degrees(math.asin(R / DIST))

    # ───── 조립 그림 ─────
    f = K.Fig(900, 720)
    f.at(470, 595, 3.0)
    f.text(20, 30, "344 요동 기관 조립 — 뒤판 정면도(파란 글자 = 꼬치를 꽂는 구멍)", "h", "start", px=True)
    f.board(cols=("D", "R"), rows=(1, 15))
    # 받침 막대(뒤)
    f.printed(unary_union([bar, boss]), 0.85, "hp2")
    f.printed(unary_union([cbar, wash]), 0.85, "hp2")
    for h in (*H_BB, *H_CB):
        f.skewer_end(*K.hole(h), name=h, dy=-11.5)
    # 실린더가 가장 기울 때(점선)
    for sg in (-1, 1):
        f.path(_place(floor, sg * gmax, O), "none", Cc["part_s"], 1.0, 1.0, "5 3")
    # 크랭크 팔
    f.printed(_place(unary_union([plate, hub, pboss]), math.degrees(th0), C), 0.95)
    f.path(Point(*C).buffer(K.RING_OD / 2, 48).difference(Point(*C).buffer(K.RING_D / 2, 48)), "#e5e7eb", "#475569", 1.0)
    f.skewer_end(*C, name=H_C, dy=9.5)
    # 실린더 + 피스톤 + 덮개
    f.printed(_place(floor, gd, O), 0.95)
    f.printed(_place(unary_union([piston, rod_eye]), gd, P), 0.95, "hp2")
    f.printed(_place(cover, gd, O), 0.3)
    for u, v in DOWELS:
        x, y = _place(Point(u, v), gd, O).coords[0]
        f.path(Point(x, y).buffer(K.SKEWER_D / 2, 24), "#c8a165", "#6b4f2a", 0.8)
    # 트러니언 꼬치(실린더 뒤에 숨음)
    f.path(Point(*O).buffer(K.SKEWER_D / 2, 32), "none", "#1d4ed8", 1.4, 1.0, "2 2")
    f.text(O[0] + 5.0, O[1] - 1.2, H_O, "hn", "start")
    # 손잡이 + 크랭크 핀
    f.path(Point(*P).buffer(KNOB_R, 48), "#fde7c8", Cc["part_s"], 1.3)
    f.path(Point(*P).buffer(K.SKEWER_D / 2, 24), "#c8a165", "#6b4f2a", 0.9)
    # 움직임 화살표
    f.arc_arrow(C[0], C[1], 30, 200, 300)
    f.arc_arrow(O[0], O[1], 47, 255, 279)
    f.arc_arrow(O[0], O[1], 47, 285, 261)
    ax = (-math.sin(g), math.cos(g))
    nx = (math.cos(g), math.sin(g))
    a0 = (O[0] + ax[0] * (pl - 14) + nx[0] * -22, O[1] + ax[1] * (pl - 14) + nx[1] * -22)
    a1 = (O[0] + ax[0] * (pl + 14) + nx[0] * -22, O[1] + ax[1] * (pl + 14) + nx[1] * -22)
    f.line(*a0, *a1, "arr", True, True)
    # 이름표
    f.label(-12, 112, -82, 118, "피스톤 막대(눈이 크랭크 핀에)", "end")
    f.label(P[0] - 4, P[1] + 5, -82, 150, "손잡이(크랭크 핀 끝)", "end")
    f.label(6, 147, 70, 168, "크랭크 팔 · 멈춤 고리(K13)", "start")
    f.label(30, 134, 70, 150, "크랭크 받침 막대", "start")
    pc = _place(Point(0, -10), gd, O).coords[0]
    f.label(pc[0] + 4, pc[1], 70, 92, "피스톤(덮개 창으로 보여요)", "start")
    f.label(_place(Point(CYL_HW, -30), gd, O).coords[0][0], _place(Point(CYL_HW, -30), gd, O).coords[0][1], 70, 30,
            "실린더(몸통 + 덮개)", "start")
    f.label(45, 62, 70, 70, "베어링 막대(트러니언 받침)", "start")
    f.label(-14, 80, -82, 92, f"실린더가 ±{gmax:.1f}° 흔들려요(점선)", "end")
    f.text((a0[0] + a1[0]) / 2 - 3, (a0[1] + a1[1]) / 2, "피스톤이 40 mm 오르내려요", "s", "end")
    y = 618
    K.notes(f, y, [
        "● 주황 빗금 = 출력 부품, 갈색 동그라미 = 꼬치 끝, 파란 점선 동그라미 = 실린더 뒤에 숨은 트러니언 꼬치(K5).",
        "● 꼬치: K5·K13 은 25 mm(트러니언·크랭크 축), G5·O5·G12·O12 는 15 mm(받침 막대 고정). 모두 뒤 끝을 뒤판 뒷면에 맞춰요.",
        "● 크랭크 핀 35 mm 는 크랭크 팔에 꼭 끼우고, 실린더 덮개는 20 mm 꼬치 3개로 몸통에 묶어요. 멈춤 고리(2 mm)는 K13 에 1개.",
        "● 앞뒤 순서(뒤 → 앞): 뒤판 → 받침 막대 → 크랭크 팔·실린더 바닥 → 멈춤 고리 → 피스톤·막대·눈 → 덮개·손잡이.",
        "● 그림은 설계표 t = 0 자세(크랭크 핀이 왼쪽 아래, 실린더 위가 왼쪽으로 10.7°)예요.",
    ])
    a = f.save("344-assembly.svg", "344 요동 기관 조립 그림")

    # ───── 부품 그림 ─────
    p = K.Fig(940, 740)
    p.text(20, 30, "344 요동 기관 — 뽑을 부품 7가지(모두 1개씩, 받침 없이)", "h", "start", px=True)
    S = 3.0
    # 실린더 몸통
    p.at(90, 300, S)
    p.printed(unary_union([floor]), 0.35)
    p.printed(wall, 0.95)
    p.text(0, CYL_V[1] + 8, "실린더 몸통", "t")
    p.dimension(-CYL_HW, CYL_V[0] - 5, CYL_HW, CYL_V[0] - 5, f"{2 * CYL_HW:.1f}", (0, 14))
    p.dimension(CYL_HW + 5, CYL_V[0], CYL_HW + 5, CYL_V[1], f"{CYL_V[1] - CYL_V[0]:.0f}", (16, 0))
    p.text(0, CYL_V[0] - 15, f"속 {BORE_W:.1f} × {BORE_V[1] - BORE_V[0]:.0f}", "s")
    p.text(0, CYL_V[0] - 20, f"높이 {Z_CYL_FRONT - Z_CYL_BACK:.1f} (바닥 {Z_FLOOR - Z_CYL_BACK:.0f})", "s")
    p.text(0, CYL_V[0] - 25, f"가운데 구멍 = 트러니언 Ø{K.TURN_D:g}", "s")
    # 덮개
    p.at(235, 300, S)
    p.printed(cover, 0.95)
    p.text(0, CYL_V[1] + 8, "실린더 덮개", "t")
    p.dimension(-WIN_HW, 0, WIN_HW, 0, f"창 {2 * WIN_HW:.0f}", (0, -6))
    p.text(0, CYL_V[0] - 6, f"두께 {Z_COVER[1] - Z_COVER[0]:.1f}", "s")
    p.text(0, CYL_V[0] - 11, f"못 구멍 Ø{K.FIT_D:g} ×3", "s")
    # 피스톤
    p.at(380, 85, S)
    pr = affinity.rotate(unary_union([piston, rod_eye]), 0, origin=(0, 0))
    p.printed(pr, 0.95, "hp2")
    p.text(0, -ROD_L - 24, "피스톤 + 막대 + 눈", "t")
    p.dimension(-PIST_W / 2, -ROD_L - PIST_LEN / 2 - 4, PIST_W / 2, -ROD_L - PIST_LEN / 2 - 4, f"{PIST_W:.0f}", (0, 14))
    p.dimension(PIST_W / 2 + 4, -ROD_L, PIST_W / 2 + 4, 0, f"{ROD_L:.0f}", (16, 0))
    p.text(-PIST_W / 2 - 3, -ROD_L, f"길이 {PIST_LEN:.0f}", "s", "end")
    p.text(-PIST_W / 2 - 3, -ROD_L - 5, f"두께 {Z_PISTON[1] - Z_PISTON[0]:.0f}", "s", "end")
    p.text(-ROD_W / 2 - 3, -40, f"막대 {ROD_W:.0f} × {Z_ROD[1] - Z_ROD[0]:.0f}", "s", "end")
    p.text(-EYE_R - 3, -2, f"눈 Ø{K.TURN_D:g}", "s", "end")
    # 크랭크 팔 + 손잡이
    p.at(540, 120, S)
    p.printed(unary_union([plate, hub, pboss]), 0.95)
    p.text(R / 2, 14, "크랭크 팔", "t")
    p.dimension(0, -11, R, -11, f"{R:.0f}", (0, 14))
    p.text(R / 2, -22, f"축 구멍 Ø{K.TURN_D:g} · 핀 구멍 Ø{K.FIT_D:g}", "s")
    p.text(R / 2, -27, f"판 {Z_ARM[1] - Z_ARM[0]:.1f} · 통까지 {Z_HUB[1] - Z_ARM[0]:.1f} · 둔덕까지 {Z_PINBOSS[1] - Z_ARM[0]:.1f}", "s")
    p.at(760, 120, S)
    p.printed(knob_plan(), 0.95)
    p.text(0, 12, "손잡이", "t")
    p.text(0, -12, f"Ø{2 * KNOB_R:.0f} × {KNOB_L:.0f}", "s")
    p.text(0, -17, f"구멍 Ø{K.FIT_D:g}", "s")
    # 받침 막대 둘
    p.at(650, 290 + O[1] * S, S)
    p.printed(unary_union([bar, boss]), 0.95)
    p.text(0, O[1] + 11, "베어링 막대", "t")
    p.dimension(-BEAM_X, O[1] - 10, BEAM_X, O[1] - 10, f"{2 * BEAM_X:.0f}", (0, 14))
    p.text(0, O[1] - 21, f"두께 {Z_BEAM[1] - Z_BEAM[0]:.0f}, 둔덕 Ø{2 * BB_BOSS_R:.0f} 높이 {Z_BB_BOSS[1] - Z_BB_BOSS[0]:.1f}", "s")
    p.at(650, 450 + K.hole(H_CB[0])[1] * S, S)
    p.printed(unary_union([cbar, wash]), 0.95)
    p.text(0, C[1] + 12, "크랭크 받침 막대", "t")
    p.text(0, K.hole(H_CB[0])[1] - 13, f"두께 {Z_BEAM[1] - Z_BEAM[0]:.0f}, 와셔 Ø{2 * CB_WASH_R:.0f} 높이 1", "s")
    p.text(0, K.hole(H_CB[0])[1] - 18, f"구멍 셋 모두 Ø{K.FIT_D:g}(꼬치가 꼭 끼어요)", "s")
    K.notes(p, 560, [
        "꼬치 자르기 표(지름 5 mm 대나무 꼬치, 모두 205 mm — 꼬치 1개면 돼요)",
        f"  · 25 mm × 2 — 트러니언 축 {H_O}, 크랭크 축 {H_C}",
        f"  · 15 mm × 4 — 받침 막대 고정 {', '.join((*H_BB, *H_CB))}",
        "  · 35 mm × 1 — 크랭크 핀(팔 뒷면 ~ 손잡이 앞면)",
        "  · 20 mm × 3 — 실린더 덮개 못",
        "멈춤 고리: 얇은 것(2 mm) 1개 — K13 꼬치 끝(크랭크 팔이 빠지지 않게). 더 살 것: 없음.",
        f"틈: 피스톤 ↔ 실린더 속 한쪽 {GAP:.1f} mm(옆·앞뒤), 막대 ↔ 위 틈 한쪽 {GAP:.1f} mm.",
        f"Ø{K.TURN_D:g} = 꼬치 둘레를 도는 구멍, Ø{K.FIT_D:g} = 꼬치가 꼭 끼는 구멍(시험 조각으로 고른 크기로 바꿔 뽑아도 돼요).",
        "흐린 주황 = 실린더 바닥(뒤쪽 6 mm), 진한 주황 = 그 위 벽. 그림 단위 mm.",
    ])
    b = p.save("344-parts.svg", "344 요동 기관 부품 그림")
    return [a, b, draw_steps()]


def draw_steps():
    """조립 단계 그림(정면 뒤판 좌표, 마지막 칸은 돌리기)"""
    P, s_, g, pl = state(TH0)
    gd, td = math.degrees(g), math.degrees(TH0)
    floor, wall, cover = cylinder_plan()
    piston, rod_eye = piston_plan()
    plate, hub, pboss = arm_plan()
    bar, boss = bearing_beam_plan()
    cbar, wash = crank_beam_plan()
    eye = Point(0, 0).buffer(EYE_R, 64).difference(K.turn_hole(0, 0))
    rod_only = rod_eye.difference(Point(0, 0).buffer(EYE_R, 64))
    beam1 = unary_union([bar, boss])
    beam2 = unary_union([cbar, wash])
    arm_g = _place(unary_union([plate, hub, pboss]), td, C)
    ring_g = Point(*C).buffer(K.RING_OD / 2, 48).difference(Point(*C).buffer(K.RING_D / 2, 48))
    pin_g = Point(*P).buffer(K.SKEWER_D / 2 + 0.4, 24)

    def cyl(angle, at):
        return unary_union([_place(floor, angle, at), _place(wall, angle, at), _place(cover, angle, at)])

    def dowels(angle, at):
        return [_place(Point(u, v), angle, at).buffer(K.SKEWER_D / 2 + 0.4, 24) for u, v in DOWELS]

    def pist(angle, at_o):
        # 피스톤 + 막대(눈 빼고), 눈 자리 = 크랭크 핀 P 일 때만 정확하므로 P 기준
        return _place(unary_union([piston, rod_only]), angle, P)

    cyl_g = cyl(gd, O)
    pist_g = pist(gd, O)
    cyl_up = cyl(0.0, O)
    pist_up = _place(unary_union([piston, rod_only]), 0.0, (O[0], O[1] + pl + ROD_L))
    base = [("뒤판", K.BOARD_T, "board")]
    steps = [
        dict(cap="베어링 막대를 뒤판 앞에 대고, 15 mm 꼬치를 G5·O5 에, 25 mm 꼬치를 K5 에 꽂아요.",
             new=[beam1], sk=[H_O, *H_BB],
             stack=base + [("막대", 6, "new"), ("둔덕", 7.1, "new")]),
        dict(cap="크랭크 받침 막대도 걸어요. 15 mm 꼬치는 G12·O12 에, 25 mm 꼬치는 K13 에 꽂아요.",
             new=[beam2], old=[beam1], sk=[H_C, *H_CB], sk_old=[H_O, *H_BB],
             stack=base + [("막대", 6, "new"), ("와셔", 1, "new")]),
        dict(cap="피스톤을 실린더 몸통에 넣고 막대를 위로 빼요. 덮개를 얹고 20 mm 꼬치 3개로 묶어요.",
             new=[cyl_up, pist_up] + dowels(0.0, O),
             stack=[("몸통", Z_FLOOR - Z_CYL_BACK + (Z_CYL_FRONT - Z_FLOOR), "new"), ("덮개", Z_COVER[1] - Z_COVER[0], "new")]),
        dict(cap="실린더 뒷면 구멍을 K5 꼬치에 끼워요. 덮개 창이 앞, 막대가 위예요. 가볍게 흔들려야 해요.",
             new=[cyl_g, pist_g] + dowels(gd, O), old=[beam1, beam2], sk_old=[H_O, *H_BB, H_C, *H_CB],
             stack=base + [("막대", 6, "old"), ("둔덕", 7.1, "old"), ("틈", 0.5, "gap"), ("실린더 바닥", 6, "new")]),
        dict(cap="35 mm 꼬치(크랭크 핀)를 팔 둔덕 구멍에 뒤에서 꽂아요. 팔을 K13 에 끼우고 2 mm 고리로 막아요.",
             new=[arm_g, ring_g, pin_g], old=[beam1, beam2, cyl_g, pist_g], sk_old=[H_O, *H_BB, H_C, *H_CB],
             stack=base + [("막대", 6, "old"), ("와셔", 1, "old"), ("틈", 0.5, "gap"), ("크랭크 팔", 8.5, "new"),
                           ("틈", 0.5, "gap"), ("고리2", 2, "ring")]),
        dict(cap="막대 끝 구멍을 크랭크 핀에 끼우고 손잡이를 꽂아요. 손잡이를 잡고 천천히 돌려 봐요.",
             new=[_place(eye, gd, P), _place(knob_plan(), 0, P)],
             old=[beam1, beam2, cyl_g, pist_g, arm_g, ring_g], sk_old=[H_O, *H_BB, H_C, *H_CB],
             spin=[(C[0], C[1], 30, 200, 300)],
             stack=[("팔", 12, "old"), ("틈", 0.5, "gap"), ("눈", 8, "new"), ("틈", 0.5, "gap"), ("손잡이", 14, "new")]),
    ]
    return K.step_sheet("344-steps.svg", "344 요동 기관 — 만드는 순서", steps,
                        cols=("D", "R"), rows=(1, 15), turn=0, per_row=3, pw=290,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름).",
                              "먼저 꼬치를 잘라요: 25 mm 2개, 15 mm 4개, 35 mm 1개, 20 mm 3개."])


# ═════════════════ 검사 ═════════════════
def check():
    rows = []
    # 축 자리
    names = {h: K.name_of(*K.hole(h)) for h in (H_O, H_C, *H_BB, *H_CB)}
    moved = (math.dist(O, MODEL_O), math.dist(C, MODEL_C))
    rows.append(K.row("축 자리가 뒤판 구멍 위", all(names[h] == h for h in names),
                      f"트러니언 {H_O}, 크랭크 축 {H_C}, 받침 막대 {'·'.join((*H_BB, *H_CB))} (모델에서 {moved[0]:.1f}·{moved[1]:.1f} mm 위로)"))
    rows.append(K.row("축 사이 거리·크랭크 반지름이 모델과 같음", abs(DIST - 1.60 * 50) < 1e-9 and abs(R - 20) < 1e-9,
                      f"O↔C {DIST:.0f} mm(모델 1.60 × 50), 크랭크 {R:.0f} mm, 막대 {ROD_L:.0f} mm"))
    # 움직임
    m = motion()
    gmax = math.degrees(math.asin(R / DIST))
    rows.append(K.row("실린더 기울기 = asin(R/D)", abs(m["gmax"] - gmax) < 0.05 and abs(-m["gmin"] - gmax) < 0.05,
                      f"한 바퀴 {m['gmin']:.2f}° ~ {m['gmax']:.2f}°, 닫힌 식 ±{gmax:.2f}°(설계표 ±14.48°)"))
    rows.append(K.row("피스톤 오르내림 = 크랭크 지름", abs((m["pmax"] - m["pmin"]) - 2 * R) < 0.01,
                      f"피스톤 가운데 {m['pmin']:.2f} ~ {m['pmax']:.2f} mm → {m['pmax'] - m['pmin']:.2f} mm(설계표 −21 ~ 19, 0.80 × 50)"))
    err_g = err_p = 0.0
    for thd, gs, ps in SHEET:
        _, _, g, pl = state(math.radians(thd))
        err_g = max(err_g, abs(math.degrees(g) - gs))
        err_p = max(err_p, abs(pl - ps))
    rows.append(K.row("설계표 동작 표 7자세와 같음", err_g < 0.06 and err_p < 0.06,
                      f"γ 차이 최대 {err_g:.3f}°, 피스톤 차이 최대 {err_p:.3f} mm"))
    # 피스톤이 실린더 안
    rows.append(K.row("피스톤이 늘 실린더 속(끝까지 여유 ≥ 2 mm)", m["eng"] >= 2.0,
                      f"아래 끝 여유 {m['eng_lo']:.1f} mm, 위 끝 여유 {m['eng_hi']:.1f} mm(실린더 속 {BORE_V[0]:.0f} ~ {BORE_V[1]:.0f}, 피스톤 길이 {PIST_LEN:.0f})"))
    cov = PIST_W / 2 - WIN_HW
    rows.append(K.row("피스톤이 덮개 창으로 빠지지 않음", cov >= 2.0 and WIN_V[0] > BORE_V[0] and WIN_V[1] < BORE_V[1],
                      f"창 반폭 {WIN_HW:.0f} < 피스톤 반폭 {PIST_W / 2:.0f}(걸림 {cov:.0f} mm)"))
    rod_lo = m["pmax"] + PIST_LEN / 2
    rows.append(K.row("막대가 늘 위 덮개 틈을 지남", rod_lo < BORE_V[1] and DIST - R - EYE_R > CYL_V[1],
                      f"피스톤 위 면 최대 {rod_lo:.1f} < 틈 시작 {BORE_V[1]:.0f}, 눈 아래 끝 최소 {DIST - R - EYE_R:.1f} > 실린더 위 끝 {CYL_V[1]:.0f}"))
    zc = Z_CYL_FRONT - Z_FLOOR
    rows.append(K.row("미끄럼 틈(한쪽)", abs((BORE_W - PIST_W) / 2 - GAP) < 1e-9 and abs(Z_PISTON[0] - Z_FLOOR - GAP) < 1e-9
                      and abs(Z_CYL_FRONT - Z_PISTON[1] - GAP) < 1e-9 and NOTCH_HW - ROD_W / 2 >= GAP - 1e-9,
                      f"옆 {(BORE_W - PIST_W) / 2:.2f}, 바닥 {Z_PISTON[0] - Z_FLOOR:.2f}, 덮개 {Z_CYL_FRONT - Z_PISTON[1]:.2f}, 막대 틈 {NOTCH_HW - ROD_W / 2:.2f} mm (속 깊이 {zc:.1f})"))
    # 겹침(층마다)
    bad, zmin, near, n = sweep()
    rows.append(K.row("부딪힘 없음(크랭크 72자세 × 모든 짝, z 층마다)", not bad,
                      "; ".join(bad[:5]) if bad else f"짝 {n}번 재어 겹침 0, 앞뒤로 겹쳐 보이는 곳 z 틈 최소 {zmin:.2f} mm"))
    keys = [("실린더 몸통", "크랭크 팔"), ("손잡이", "실린더 덮개"), ("실린더 몸통", "바닥판"), ("크랭크 팔", "꼬치 G12"),
            ("피스톤·막대", "실린더 몸통")]
    txt = ", ".join(f"{a}↔{b} {near.get(tuple(sorted((a, b))), math.inf):.1f}" for a, b in keys)
    rows.append(K.row("같은 깊이 부품 사이 가장 가까운 거리", all(near.get(tuple(sorted(k)), math.inf) >= GAP - 1e-6 for k in keys), txt + " mm"))
    # 위·아래 끝
    ytop = C[1] + R + max(PINBOSS_R, KNOB_R, EYE_R)
    ybot = O[1] - math.hypot(CYL_HW, -CYL_V[0])
    rows.append(K.row("뒤판 안에서 움직임", ytop < K.BOARD_Y[1] and ybot > K.BASE_TOP + 5,
                      f"맨 위 {ytop:.1f} < 뒤판 위 {K.BOARD_Y[1]:.0f}, 실린더 모서리 최저 ≥ {ybot:.1f} > 바닥판 {K.BASE_TOP:.0f}"))
    # 살 두께·받침 없이
    walls, over, thin = [], 0.0, 0.0
    for nm in ("cylinder", "cover", "piston", "arm", "knob", "bearing", "crankbeam"):
        L = print_layers(nm)
        for g, _, _ in L:
            w = K.min_wall(g)
            if w is not None:
                walls.append((w, nm))
            thin = max(thin, K.D.thin_area(g, K.MIN_WALL))
        over = max(over, _overhang(L))
    wmin = min(walls)
    rows.append(K.row("살 두께 ≥ 2 mm", wmin[0] >= K.MIN_WALL and thin < 0.5,
                      f"구멍 둘레 가장 얇은 곳 {wmin[0]:.2f} mm({wmin[1]}), 2 mm 보다 얇은 넓이 최대 {thin:.2f} mm²"))
    rows.append(K.row("받침 없이 뽑힘(위층이 아래층 밖으로 안 나감)", over < 1e-3, f"밖으로 나간 넓이 최대 {over:.4f} mm²"))
    # z 쌓기·꼬치
    fr = K.BOARD_FRONT
    out_ax = SK_AXLE[1] - fr
    stack_c = [("뒤판", *Z_BOARD), ("받침 막대", *Z_BEAM), ("와셔", *Z_CB_WASH), ("크랭크 팔", Z_ARM[0], Z_HUB[1]), ("고리", *Z_RING)]
    stack_o = [("뒤판", *Z_BOARD), ("받침 막대", *Z_BEAM), ("둔덕", *Z_BB_BOSS), ("실린더 바닥", Z_CYL_BACK, Z_FLOOR)]
    ok_c = all(SK_AXLE[0] <= a + 1e-9 for _, a, _ in stack_c) and Z_RING[1] <= SK_AXLE[1] and SK_AXLE[1] <= Z_ROD[0] - 0.5
    ok_o = SK_AXLE[1] <= Z_FLOOR - 0.5 and SK_AXLE[1] - Z_CYL_BACK >= 5.0
    rows.append(K.row("K13 쌓기: 뒤판 6 + 막대 6 + 와셔 1 + 틈 0.5 + 팔 8.5 + 틈 0.5 + 고리 2, 꼬치 25 mm", ok_c,
                      f"꼬치 z {SK_AXLE[0]:.1f} ~ {SK_AXLE[1]:.1f}, 고리 {Z_RING[0]:.1f} ~ {Z_RING[1]:.1f}, 꼬치 끝 ↔ 막대 뒷면 {Z_ROD[0] - SK_AXLE[1]:.1f} mm"))
    rows.append(K.row("K5 쌓기: 꼬치 끝이 실린더 바닥 속(피스톤 길을 막지 않음)", ok_o,
                      f"꼬치 끝 {SK_AXLE[1]:.1f} < 바닥 앞면 {Z_FLOOR:.1f}, 실린더가 꼬치에 걸린 길이 {SK_AXLE[1] - Z_CYL_BACK:.1f} mm, 꼭 끼는 길이 {Z_BB_BOSS[1] - SK_AXLE[0]:.1f} mm"))
    ok_pin = SK_PIN[0] >= Z_ARM[0] - 1e-9 and abs(SK_PIN[1] - Z_KNOB[1]) < 1e-9 and Z_KNOB[0] - Z_ROD[1] >= 0.5 and Z_ROD[0] - Z_PINBOSS[1] >= 0.5
    rows.append(K.row("크랭크 핀 쌓기: 팔 12.5 + 틈 0.5 + 눈 8 + 틈 0.5 + 손잡이 14 = 35 mm", ok_pin,
                      f"핀 z {SK_PIN[0]:.1f} ~ {SK_PIN[1]:.1f}, 눈 앞뒤 틈 {Z_ROD[0] - Z_PINBOSS[1]:.1f}·{Z_KNOB[0] - Z_ROD[1]:.1f} mm"))
    ok_dw = SK_DOWEL[0] >= Z_CYL_BACK and SK_DOWEL[1] <= Z_COVER[1]
    rows.append(K.row("덮개 못 20 mm 가 몸통·덮개 속", ok_dw, f"못 z {SK_DOWEL[0]:.1f} ~ {SK_DOWEL[1]:.1f}, 몸통+덮개 {Z_CYL_BACK:.1f} ~ {Z_COVER[1]:.1f}"))
    rows.append(K.row("꼬치 외팔 ≤ 60 mm", max(out_ax, SK_PEG[1] - fr) <= 60 and SK_PIN[1] - Z_PINBOSS[1] <= 60,
                      f"K5·K13 앞으로 {out_ax:.0f} mm, 받침 꼬치 {SK_PEG[1] - fr:.0f} mm, 크랭크 핀(팔 둔덕 앞) {SK_PIN[1] - Z_PINBOSS[1]:.0f} mm"))
    lens = [s["len"] for s in SKEWERS]
    rows.append(K.row("꼬치 길이 5 mm 단위", all(l % 5 == 0 for l in lens) and abs(SK_AXLE[1] - SK_AXLE[0] - 25) < 1e-9
                      and abs(SK_PEG[1] - SK_PEG[0] - 15) < 1e-9 and abs(SK_PIN[1] - SK_PIN[0] - 35) < 1e-9 and abs(SK_DOWEL[1] - SK_DOWEL[0] - 20) < 1e-9,
                      " · ".join(f"{s['len']}×{s['count']}" for s in SKEWERS) + f" = {sum(s['len'] * s['count'] for s in SKEWERS)} mm"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각. 이 파일의 입체는 모델 z(뒤판 앞면 = K.BOARD_FRONT = −15)라
    −BOARD_FRONT(+15) 만큼 옮겨 조립 좌표(뒤판 앞면 = 0, 뒤판은 z −6~0)로 준다 — 확인: 꼬치 입체가
    뒤판 뒷면(−6)부터 시작해 앞으로 9(받침)·19(축)·33.8(못)·42.5(핀) 까지 나옴."""
    DZ = -K.BOARD_FRONT                      # 15.0: 모델 z → 조립 z

    def _sol(lst):
        return K.layers(lst).translate((0.0, 0.0, DZ))

    def sk(xy, zr):
        return _sol([_skewer(*xy, zr)])

    P, s_, g, pl = state(TH0)
    gd, td = math.degrees(g), math.degrees(TH0)
    floor, wall, cover = cylinder_plan()
    piston, rod_eye = piston_plan()
    plate, hub, pboss = arm_plan()
    bar, boss = bearing_beam_plan()
    cbar, wash = crank_beam_plan()
    bearing_s = _sol([(bar, *Z_BEAM), (boss, *Z_BB_BOSS)])
    crankbeam_s = _sol([(cbar, *Z_BEAM), (wash, *Z_CB_WASH)])
    cyl_s = _sol([(_place(floor, gd, O), Z_CYL_BACK, Z_FLOOR), (_place(wall, gd, O), Z_FLOOR, Z_CYL_FRONT)])
    cover_s = _sol([(_place(cover, gd, O), *Z_COVER)])
    piston_s = _sol([(_place(piston, gd, P), *Z_PISTON), (_place(rod_eye, gd, P), *Z_ROD)])
    arm_s = _sol([(_place(plate, td, C), *Z_ARM), (_place(hub, td, C), *Z_HUB), (_place(pboss, td, C), *Z_PINBOSS)])
    knob_s = _sol([(_place(knob_plan(), 0, P), *Z_KNOB)])
    dw = [_place(Point(u, v), gd, O).coords[0] for u, v in DOWELS]

    return dict(
        turn=0,
        view=dict(az=-28, el=22, zoom=1.0),
        steps=[
            dict(text="무대를 준비해요. 뒤판이 서 있고 바닥판이 앞에 평평하게 놓여 있어요. "
                      "꼬치를 표대로 잘라요: 25 mm 2개, 15 mm 4개, 35 mm 1개, 20 mm 3개예요.", add=[]),
            dict(text="베어링 막대(작은 둔덕이 앞)를 뒤판 앞에 대고 구멍을 G5·K5·O5 에 맞춰요. "
                      "뒤에서 15 mm 꼬치를 G5·O5 에, 25 mm 꼬치를 K5 에 밀어 넣어 꾹 고정해요.",
                 add=[dict(kind="print", file="344-bearing.stl", solid=bearing_s),
                      dict(kind="skewer", len=15, at=H_BB[0], solid=sk(K.hole(H_BB[0]), SK_PEG)),
                      dict(kind="skewer", len=15, at=H_BB[1], solid=sk(K.hole(H_BB[1]), SK_PEG)),
                      dict(kind="skewer", len=25, at=H_O, solid=sk(O, SK_AXLE))]),
            dict(text="크랭크 받침 막대(둥근 턱이 앞)도 같은 방법으로 걸어요. "
                      "15 mm 꼬치를 G12·O12 에, 25 mm 꼬치를 K13 에 밀어 넣어 고정해요.",
                 add=[dict(kind="print", file="344-crankbeam.stl", solid=crankbeam_s),
                      dict(kind="skewer", len=15, at=H_CB[0], solid=sk(K.hole(H_CB[0]), SK_PEG)),
                      dict(kind="skewer", len=15, at=H_CB[1], solid=sk(K.hole(H_CB[1]), SK_PEG)),
                      dict(kind="skewer", len=25, at=H_C, solid=sk(C, SK_AXLE))]),
            dict(text="책상 위에서 먼저 해요. 실린더 몸통을 눕히고 피스톤을 속에 밀어 넣어요. "
                      "피스톤 막대가 위로 향하게 위쪽 틈으로 빼요.",
                 add=[dict(kind="print", file="344-cylinder.stl", solid=cyl_s),
                      dict(kind="print", file="344-piston.stl", solid=piston_s)]),
            dict(text="이것도 책상 위에서 해요. 덮개를 실린더 앞에 얹고 20 mm 꼬치 3개를 못처럼 꽂아 묶어요. "
                      "그다음 덮개 창이 앞, 막대가 위로 가게 뒷면 구멍을 K5 꼬치에 끼워요.",
                 add=[dict(kind="print", file="344-cover.stl", solid=cover_s),
                      dict(kind="skewer", len=20, solid=sk(dw[0], SK_DOWEL)),
                      dict(kind="skewer", len=20, solid=sk(dw[1], SK_DOWEL)),
                      dict(kind="skewer", len=20, solid=sk(dw[2], SK_DOWEL))]),
            dict(text="35 mm 꼬치(크랭크 핀)를 크랭크 팔의 둔덕 구멍에 뒤에서 꽂아요. "
                      "팔의 통 구멍을 K13 꼬치에 끼우고, 얇은 고리(2 mm)를 K13 꼬치에 밀어 넣어 팔을 막아요.",
                 add=[dict(kind="print", file="344-crank.stl", solid=arm_s),
                      dict(kind="skewer", len=35, solid=sk(P, SK_PIN)),
                      dict(kind="ring", t=2, solid=_sol([_ring(*C, Z_RING)]))]),
            dict(text="막대 끝의 눈이 크랭크 핀에 걸렸는지 봐요. 손잡이를 35 mm 핀 끝과 같아질 때까지 꽂아요.",
                 add=[dict(kind="print", file="344-knob.stl", solid=knob_s)]),
            dict(text="손잡이를 잡고 크랭크를 천천히 한 바퀴 돌려 봐요. "
                      "실린더가 K5 둘레로 좌우로 기울고, 피스톤이 오르내려요.", add=[]),
        ])
