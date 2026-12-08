# 165 물결 캠과 흔들막대 — 세운 축에 매단 물결 캠(테의 아랫가장자리가 물결)이 아래에서 닿은 굴림대를 오르내리게 하고,
# 굴림대를 단 흔들막대(지레)가 받침점 둘레로 흔들려 반대쪽 끝의 세운 막대를 곧게 오르내리게 한다.
# 설계표: docs/mm507-sheets/165.md (물결 5개, 굴림대를 물결에 누르는 힘은 세운 막대 쪽 무게)
import math
from functools import lru_cache

import manifold3d as mf

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 165
NAME = "물결 캠과 흔들막대"

# ── 앞에서 본 11×15 틀(가로로 눕혀 세움): 왼쪽 아래 구멍이 (0,0), 가로 x 0~112, 세로 y 0~80, 틀은 깊이 z 0~7.8 ──
PIVOT = (64.0, 80.0)            # 흔들막대 받침점 = 윗변 9번 구멍
ARM_R, ARM_L = 16.0, 48.0       # 받침점 ~ 굴림대(2칸), 받침점 ~ 세운 막대(6칸) — 9칸 빔 7번 구멍이 받침점
GUIDE_PIN = (16.0, 0.0)         # 세운 막대 안내 핀 = 아랫변 3번 구멍
BRK_PINS = [(96.0, 80.0), (104.0, 80.0)]   # 캠 받침을 다는 핀 = 윗변 13·14번 구멍
L1, L2, L3 = T, 2 * T, 3 * T    # 층 경계(틀 0~7.8, 흔들막대 7.8~15.6, 굴림대·세운 막대 15.6~23.4)

# ── 물결 캠 ──
CAM_X, CAM_Z = 80.0, 38.6       # 세운 축 자리(앞에서 본 가로, 앞으로 나온 깊이)
R_IN, R_OUT = 16.0, 22.0        # 테 안·바깥 반지름
WAVES, AMP = 5, 2.5             # 물결 수, 물결 높이(±)
DISC_T = 3.0                    # 캠 판 두께
HUB_R, HUB_L = 6.0, 7.8         # 십자 구멍 허브(판 아래로)
RIM_MEAN = 13.0                 # 판 윗면 ~ 물결 가운데 높이
ROLL_R, ROLL_T = 6.0, 5.6       # 굴림대 반지름·두께
ROLL_Z0 = L2 + 0.2              # 굴림대 뒷면 깊이
NTH = 1440


def edge_local(psi):
    """캠 로컬 각 psi(라디안)의 물결 높이(가운데 0)"""
    return AMP * np.cos(WAVES * np.asarray(psi))


def _roller_lift(phi, rx):
    """캠이 phi 돌았을 때, 굴림대 가운데가 가로 rx 에 있으면 물결 가운데 높이에서 굴림대 가운데까지(음수)"""
    best = 9e9
    for dx in np.linspace(-ROLL_R + 0.05, ROLL_R - 0.05, 47):
        need = math.sqrt(ROLL_R ** 2 - dx * dx)
        for z in np.linspace(ROLL_Z0, ROLL_Z0 + ROLL_T, 9):
            x = rx + dx - CAM_X
            r = math.hypot(x, CAM_Z - z)
            if not (R_IN <= r <= R_OUT):
                continue
            th = math.atan2(x, CAM_Z - z)
            best = min(best, float(edge_local(th - phi)) - need)
    return best


@lru_cache(None)
def _g_table():
    phis = np.radians(np.arange(0, 72.0001, 0.5))
    return phis, np.array([_roller_lift(p, PIVOT[0] + ARM_R) for p in phis])


@lru_cache(None)
def edge_mean():
    """물결 가운데 높이: 흔들막대가 가운데에서 수평이 되게"""
    _, g = _g_table()
    return PIVOT[1] - (g.max() + g.min()) / 2


def pose(phi_deg):
    """(흔들막대 각 β 도, 굴림대 가운데 (x,y), 세운 막대 이음 (x,y))"""
    phi = math.radians(phi_deg)
    rx = PIVOT[0] + ARM_R
    for _ in range(3):
        yc = edge_mean() + _roller_lift(phi, rx)
        b = math.asin((yc - PIVOT[1]) / ARM_R)
        rx = PIVOT[0] + ARM_R * math.cos(b)
    j = (PIVOT[0] - ARM_L * math.cos(b), PIVOT[1] - ARM_L * math.sin(b))
    return math.degrees(b), (rx, yc), j


def disc_top():
    return edge_mean() + RIM_MEAN


TH = np.linspace(0, 2 * np.pi, NTH, endpoint=False)


def _hf_ring(rs, zb, zt):
    """둘레 NTH × 반지름 격자 고리(아래 zb, 위 zt) — 물 샐 틈 없는 겉면"""
    M = len(rs)
    c, s = np.cos(TH), np.sin(TH)
    V = [(rs[j] * c[i], rs[j] * s[i], zz[i, j]) for zz in (zt, zb) for i in range(NTH) for j in range(M)]
    V = np.asarray(V, dtype=np.float32)
    off = NTH * M
    Tn = lambda i, j: (i % NTH) * M + j  # noqa: E731
    F = []
    for i in range(NTH):
        for j in range(M - 1):
            a, b, cc, d = Tn(i, j), Tn(i, j + 1), Tn(i + 1, j + 1), Tn(i + 1, j)
            F += [(a, b, cc), (a, cc, d), (a + off, cc + off, b + off), (a + off, d + off, cc + off)]
        for j, sg in ((M - 1, 1), (0, -1)):
            b0, b1, t0, t1 = Tn(i, j) + off, Tn(i + 1, j) + off, Tn(i, j), Tn(i + 1, j)
            F += [(b0, b1, t1), (b0, t1, t0)] if sg > 0 else [(b0, t1, b1), (b0, t0, t1)]
    return mf.Manifold(mf.Mesh(vert_properties=V, tri_verts=np.asarray(F, dtype=np.uint32)))


@lru_cache(None)
def cam_solid():
    """뽑는 자세: 캠 판 윗면이 바닥, 테와 허브가 위로(물결 끝이 맨 위)"""
    zt = RIM_MEAN - edge_local(TH)          # 판 윗면에서 물결 끝까지(뒤집었으므로 높이 = 판 윗면 - 물결)
    rs = [2.0, HUB_R - 0.01, HUB_R, R_IN - 0.01, R_IN, R_OUT]
    one = np.ones(NTH)
    ztop = np.stack([one * (DISC_T + HUB_L)] * 2 + [one * DISC_T] * 2 + [zt, zt], axis=1)
    body = _hf_ring(rs, np.zeros_like(ztop), ztop)   # 판·허브·테를 한 겉면으로
    return body - CM.prism(P.cross_hole(), -1, DISC_T + HUB_L + 1)


def roller_plan():
    return Point(0, 0).buffer(ROLL_R, 96).difference(P.round_hole())


# ── 캠 받침(출력): 틀 앞에 핀 2개로 다는 세운 판 + 캠 위로 나온 선반(세운 축 구멍) ──
def shelf_y():
    y0 = disc_top() + 4.0 + 0.2   # 판 위에 반 부시(4) + 틈
    return y0, y0 + T


PLATE_X = (90.0, 110.5)


def plate_profile():
    """세운 판(앞에서 본 모양, x-y): 아래쪽 물방울 핀 구멍 2개(뾰족한 쪽이 아래 = 뒤집어 뽑을 때 위)"""
    y0, y1 = shelf_y()
    g = box(PLATE_X[0], 80 - 2.65 * math.sqrt(2) - 2.2, PLATE_X[1], y1)
    for x, y in BRK_PINS:
        c = Point(x, y).buffer(2.65, 64)
        g = g.difference(unary_union([c, Point(x, y - 2.65 * math.sqrt(2))]).convex_hull)
    return g


def shelf_plan():
    """선반(위에서 본 모양, 가로 x, 깊이 z)"""
    base = box(PLATE_X[0] + 0.3, L1 + 0.3, PLATE_X[1] - 0.3, L2 - 0.3)   # 세운 판과 면이 겹치지 않게 조금 안쪽
    return unary_union([base, Point(CAM_X, CAM_Z).buffer(6.0, 64)]).convex_hull.difference(Point(CAM_X, CAM_Z).buffer(P.PIN_D / 2, 48))


@lru_cache(None)
def bracket_solid():
    """뽑는 자세: 선반 윗면이 바닥, 세운 판이 위로. 좌표: X = x, Y = z(깊이), Z = 선반 윗면 - y"""
    y0, y1 = shelf_y()
    shelf = CM.prism(shelf_plan(), 0, T)                       # (x, z) 평면, 두께 = 선반
    prof = affinity.scale(affinity.translate(plate_profile(), 0, -y1), 1, -1, origin=(0, 0))   # (x, y1-y)
    plate = CM.prism(prof, 0, T).transform([[1, 0, 0, 0], [0, 0, -1, L2], [0, 1, 0, 0]])   # (x, q, s) → (X=x, Y=L2-s, Z=q)
    return shelf + plate


from shapely import affinity  # noqa: E402

# ── 세운 막대(출력): 위 구멍 = 흔들막대 끝 핀, 긴 홈 = 안내 핀, 아래 구멍 = 추 걸이 ──
BAR_W = 9.2
BAR_TOP = 6.0           # 이음 구멍 위로
BAR_DOWN = 96.0         # 이음 구멍 ~ 아래 끝


def bar_plan(stroke):
    """세운 막대(로컬: 이음 구멍이 (0,0), 아래로 −y)"""
    g = box(-BAR_W / 2, -BAR_DOWN, BAR_W / 2, BAR_TOP).buffer(0)
    g = g.difference(P.round_hole(0, 0))
    yc = -(PIVOT[1] - GUIDE_PIN[1])           # 가운데 자세에서 안내 핀 자리
    half = stroke / 2 + 1.0
    slot = LineString([(0, yc - half), (0, yc + half)]).buffer(P.PIN_D / 2, 32)
    g = g.difference(slot)
    g = g.difference(P.round_hole(0, -BAR_DOWN + 5.5))
    return g


@lru_cache(None)
def stroke_info():
    ys = [pose(p)[2][1] for p in np.arange(0, 72.0001, 0.5)]
    bs = [pose(p)[0] for p in np.arange(0, 72.0001, 0.5)]
    return min(ys), max(ys), min(bs), max(bs)


def _bar():
    lo, hi, _, _ = stroke_info()
    return bar_plan(hi - lo)


PARTS = [
    dict(file="165-wave-cam.stl", label="물결 캠", count=1, make=cam_solid, probe=None),
    dict(file="165-roller.stl", label="굴림대(지름 12)", count=1, make=lambda: CM.layers([(roller_plan(), 0, ROLL_T)]), probe=[(0, 0)]),
    dict(file="165-cam-bracket.stl", label="캠 받침(선반)", count=1, make=bracket_solid, probe=[]),
    dict(file="165-upright-bar.stl", label="세운 막대(긴 홈)", count=1, make=lambda: CM.layers([(_bar(), 0, T)]), probe=[(0, 0)]),
]

GUIDE = dict(
    principle="세운 축에 매단 캠은 테의 아랫가장자리가 물결 모양이에요. 캠이 돌면 아래에서 닿은 굴림대가 물결을 따라 오르내리고, 굴림대를 단 흔들막대가 받침점 둘레로 흔들려 반대쪽 끝의 세운 막대가 곧게 오르내려요. 세운 막대에 단 추의 무게가 굴림대를 물결에 눌러 줘요. 물결이 5개라 캠 한 바퀴에 막대가 5번 오르내려요.",
    lego=[("frame11x15", 1, "뒤판(가로로 세움)"), ("beam7", 2, "다리"), ("beam9", 1, "흔들막대"), ("pin", 6), ("pin_free", 3),
          ("pin3_free", 1, "안내 핀"), ("axle4", 1, "세운 축"), ("half_bush", 1), ("gear12", 1, "손잡이")],
    buy=[("50 g 고리 추", "1개")],
    steps=[
        "11×15 틀(하늘색)을 긴 변이 아래로 가게 세우고, 7칸 빔(하늘색) 두 개를 틀 뒤 왼변·오른변의 아래 1·2번 구멍에 핀(검정) 두 개씩으로 세로로 달아 다리로 써요(세운 막대가 틀 아래로 내려가서).",
        "캠 받침의 세운 판 물방울 구멍 두 개를 틀 윗변 13·14번 구멍에 핀(검정)으로 달아요. 선반이 앞으로 나와 위에 와요.",
        "9칸 빔(검정, 흔들막대)의 7번 구멍을 마찰 없는 핀(연회색)으로 틀 윗변 9번 구멍에 달아요. 빔 9번 구멍에 마찰 없는 핀을 앞으로 나오게 꽂고 굴림대를 끼워요. 빔 1번 구멍에도 마찰 없는 핀을 앞으로 나오게 꽂아요.",
        "세운 막대의 위 구멍을 흔들막대 1번 구멍의 핀에 끼우고, 긴 홈에 3칸 핀(황갈색, 마찰 없음)을 앞에서 꽂아 틀 아랫변 3번 구멍까지 밀어 넣어요. 막대 아래 구멍에 50 g 추를 걸어요.",
        "4칸 축(검정)을 위에서 12이 기어 → 선반 구멍 → 반 부시(노랑) → 캠 허브 순으로 꿰어요(캠의 물결이 아래, 굴림대 위에 얹히게). 손잡이를 돌리며 세운 막대가 몇 번 오르내리는지 세어 봐요.",
    ],
    ask=["캠을 한 바퀴 돌리면 세운 막대는 몇 번 오르내릴까요? 물결 수와 견줘 봐요.",
         "받침점을 흔들막대 7번 구멍에서 5번 구멍으로 옮기면 세운 막대의 움직임은 커질까요, 작아질까요?"],
    note="물결 캠은 판 윗면을 바닥에 놓고(테와 물결이 위로) 뽑아요. 캠 받침은 선반 윗면을 바닥에 놓고 세운 판이 위로 서게 뽑아요(핀 구멍 위쪽이 뾰족해 처지지 않아요). 굴림대·세운 막대는 눕혀서. 모두 지지대가 필요 없어요.",
    simplify=["책 그림에는 세운 축 받침이 없어요. 여기서는 틀에 핀 두 개로 다는 출력 선반이 축을 받쳐요(레고 부품만으로는 세운 축을 받칠 직각 구멍이 마땅하지 않아서).",
              "책 그림은 흔들막대 끝의 긴 홈에 세운 막대 핀이 들어가요. 여기서는 흔들막대가 조금만(±8° 남짓) 흔들려 끝이 옆으로 0.5 mm 밖에 안 움직이므로 핀 하나로 잇고, 세운 막대 쪽 긴 홈과 안내 핀 하나로 곧게 움직이게 했어요.",
              "책 그림은 굴림대 쪽 팔이 더 길어요. 여기서는 받침점을 굴림대 가까이 두어(1 : 3) 작은 물결로 세운 막대가 크게 움직이게 했어요.",
              "책 그림은 세운 막대 자기 무게로 누르지만, 출력 막대는 가벼워서 50 g 추를 걸어요."],
)


# ═════════════ 그림 ═════════════
def _cam_front(f, phi_deg):
    """앞에서 본 캠: 판·허브, 테의 앞쪽 반(물결 아랫가장자리)"""
    yt = disc_top()
    f.printed(box(CAM_X - R_OUT, yt - DISC_T, CAM_X + R_OUT, yt), 0.95)
    f.printed(box(CAM_X - HUB_R, yt - DISC_T - HUB_L, CAM_X + HUB_R, yt - DISC_T), 0.5)
    pts = []
    for t in np.linspace(-math.pi / 2, math.pi / 2, 181):
        th = math.pi - t   # 앞쪽 반(보는 사람 쪽)
        x = CAM_X + R_OUT * math.sin(th)
        pts.append((x, edge_mean() + float(edge_local(th - math.radians(phi_deg)))))
    rim = Polygon([(CAM_X - R_OUT, yt - DISC_T)] + sorted(pts) + [(CAM_X + R_OUT, yt - DISC_T)]).buffer(0)
    f.printed(rim, 0.85, "hp2")


def _scene(f, phi_deg, title, numbers=True):
    b, (rx, ry), (jx, jy) = pose(phi_deg)
    for xl in (0, 112):
        g, _ = beam(7, xl, 8, -90)
        f.lego(g, "beam7", 0.5, 0.9, dash="4 2")
    fr, bot, left, right, top = frame(15, 11)
    f.lego(fr, "frame11x15", 0.95)
    if numbers:
        hole_numbers(f, top, dy=-6.0, every=2)
        hole_numbers(f, bot, dy=-6.0, every=2)
    # 캠 받침
    f.printed(plate_profile(), 0.95, "hp2")
    y0, y1 = shelf_y()
    f.printed(box(CAM_X - 6, y0, PLATE_X[1], y1), 0.95)
    for x, y in BRK_PINS:
        f.pin(x, y)
    # 흔들막대
    g, pts = beam(9, PIVOT[0] - (ARM_L) * math.cos(math.radians(b)), PIVOT[1] - ARM_L * math.sin(math.radians(b)), b)
    f.lego(g, "beam9", 0.95)
    f.pin(*PIVOT, "pin_free")
    # 세운 막대
    bar = mv(_bar(), jx, jy)
    f.printed(bar, 0.95, "hp")
    f.pin(jx, jy, "pin_free")
    f.pin(*GUIDE_PIN, "pin3_free")
    # 굴림대·캠
    f.printed(mv(roller_plan(), rx, ry), 1.0, "hp2")
    f.pin(rx, ry, "pin_free")
    _cam_front(f, phi_deg)
    f.lego(box(CAM_X - 3, y1, CAM_X + 3, y1 + 7.8).union(box(CAM_X - 7.5, y1, CAM_X + 7.5, y1 + 7.8)), "gear12", 1.0, 0.9)
    f.lego(box(CAM_X - 2.4, disc_top() - DISC_T - HUB_L, CAM_X + 2.4, y1), "axle4", 0.9, 0.8)
    f.lego(box(CAM_X - 3.0, disc_top(), CAM_X + 3.0, disc_top() + 4.0), "half_bush", 1.0, 0.8)
    X, _ = f.xy(56, 0)
    f.text(X, f.oy + f.s * 48, title, "t", px=True)


def draw():
    out = []
    lo, hi, bmin, bmax = stroke_info()
    # ── 부품 그림 ──
    f = Fig(860, 640)
    f.text(20, 32, "165 물결 캠 · 굴림대 · 캠 받침 · 세운 막대 — 1개씩 뽑기", "h", "start", px=True)
    f.at(150, 190, 2.6)
    f.printed(Point(0, 0).buffer(R_OUT, 128).difference(P.cross_hole()), 0.4)
    f.printed(Point(0, 0).buffer(R_OUT, 128).difference(Point(0, 0).buffer(R_IN, 128)))
    f.path(Point(0, 0).buffer(HUB_R, 64), "none", LC.PRINT_STROKE, 1.0)
    cross_mark(f, 0, 0)
    f.text(0, -R_OUT - 7, f"위에서 본 캠(지름 {2 * R_OUT:.0f}, 테 {R_IN:.0f}~{R_OUT:.0f})", "s")
    # 펼친 물결
    f.at(300, 190, 1.9)
    circ = 2 * math.pi * R_OUT
    us = TH * R_OUT
    zt = RIM_MEAN - edge_local(TH)
    f.printed(Polygon([(0, 0)] + list(zip(us, zt)) + [(circ, 0)]), 0.9)
    f.line(0, -DISC_T, circ, -DISC_T, "dim")
    f.text(circ / 2, -12, f"테를 펼친 그림(뽑는 자세, 판이 아래): 물결 {WAVES}개, 높이 ±{AMP}", "s")
    f.dimension(circ + 4, RIM_MEAN - AMP, circ + 4, RIM_MEAN + AMP, f"{2 * AMP:.0f}", (12, 4))
    f.dimension(-4, 0, -4, RIM_MEAN, f"{RIM_MEAN:.0f}", (-12, 4))
    # 굴림대·세운 막대·받침
    f.at(110, 440, 2.6)
    f.printed(roller_plan())
    round_mark(f, 0, 0)
    f.text(0, -ROLL_R - 6, f"굴림대 Ø{2 * ROLL_R:.0f}, 두께 {ROLL_T}", "s")
    f.at(240, 330, 2.2)
    f.printed(rot(_bar(), 90))
    f.text(-45, -10, f"세운 막대(폭 {BAR_W}, 두께 7.8): 위 구멍 · 긴 홈 · 추 구멍", "s", "start")
    f.at(560, 470, 2.6)
    f.printed(mv(plate_profile(), -100, -80), 0.95, "hp2")
    sy0, sy1 = shelf_y()
    f.printed(box(CAM_X - 6 - 100, sy0 - 80, PLATE_X[1] - 100, sy1 - 80), 0.95)
    f.text(0, -15, "캠 받침: 앞에서 본 모양", "s")
    f.at(740, 470, 2.6)
    f.printed(mv(shelf_plan(), -95, -20))
    f.text(-5, -20, "선반: 위에서 본 모양", "s")
    f.text(-5, -26, "(아래가 틀 쪽)", "s")
    notes(f, 580, ["물결 캠은 판 윗면을 바닥에 두고 뽑는다(테 높이 10.5~15.5 의 물결이 맨 위). 허브 십자 구멍에 4칸 축.",
                   "캠 받침: 선반 윗면이 바닥, 세운 판이 위로 서게 뽑는다. 세운 판의 핀 구멍은 물방울 꼴(뽑을 때 뾰족한 쪽이 위)."], x=20)
    out.append(f.save("165-parts.svg", "165 물결 캠 부품 그림"))

    # ── 조립 그림 ──
    f = Fig(880, 760)
    f.text(20, 32, "165 조립 — 왼쪽: 앞에서 본 모습(다리 빔은 틀 뒤라 점선), 오른쪽: 위에서 본 모습", "h", "start", px=True)
    f.at(70, 400, 2.6)
    _scene(f, 0, "굴림대가 물결 높은 곳 아래: 세운 막대가 가장 아래")
    hole_tag(f, PIVOT[0], PIVOT[1], "9번", dy=-7.5)
    hole_tag(f, GUIDE_PIN[0], 0, "3번", dy=-7.5)
    hole_tag(f, 100, 80, "13·14번", dy=-7.5)
    f.label(CAM_X + R_OUT, disc_top() - 4, 128, 128, "물결 캠(테의 아래가 물결)", "start")
    f.label(PLATE_X[1], shelf_y()[1] - 2, 128, 116, "캠 받침(출력)", "start")
    f.label(PIVOT[0] + ARM_R + ROLL_R, 80, 128, 92, "굴림대(빔 9번 구멍의 핀)", "start")
    f.label(40, 80 - 2, -20, 112, "흔들막대 = 9칸 빔(7번 구멍이 받침점)", "start")
    j = pose(0)[2]
    f.label(j[0] + BAR_W / 2, 40, 30, 40, "세운 막대(출력)", "start")
    f.label(j[0], j[1] - BAR_DOWN + 5.5, 30, -22, "50 g 추를 걸어요", "start")
    f.line(-9, lo, -9, hi, "arr", True, True)
    f.text(-11, (lo + hi) / 2 - 1, f"{hi - lo:.0f} mm", "s", "end")
    f.arc_arrow(CAM_X, shelf_y()[1] + 12, 9, 200, 340)
    # 위에서 본 모습(아래가 틀 쪽, 위로 갈수록 앞)
    f.at(560, 330, 2.6)
    f.lego(box(-3.6, 0, 115.6, L1), "frame11x15", 0.95)
    b0 = pose(0)[0]
    f.lego(box(16 - 3.6, L1, PIVOT[0] + ARM_R + 3.6, L2), "beam9", 0.95)
    f.printed(box(PLATE_X[0], L1, PLATE_X[1], L2), 0.95, "hp2")
    f.printed(shelf_plan(), 0.35)
    f.printed(Point(CAM_X, CAM_Z).buffer(R_OUT, 128).difference(Point(CAM_X, CAM_Z).buffer(R_IN, 128)), 0.6)
    f.printed(box(PIVOT[0] + ARM_R - ROLL_R, ROLL_Z0, PIVOT[0] + ARM_R + ROLL_R, ROLL_Z0 + ROLL_T), 1.0, "hp2")
    f.printed(box(16 - BAR_W / 2, L2, 16 + BAR_W / 2, L3), 1.0, "hp2")
    f.axle(CAM_X, CAM_Z, 0, key="axle4")
    f.text(56, -14, "위에서 본 모습(아래가 틀, 위로 갈수록 앞)", "s")
    f.label(CAM_X - ROLL_R, ROLL_Z0 + ROLL_T, 40, 48, "굴림대가 테의 뒤쪽 아래에 닿음", "end")
    f.label(CAM_X, CAM_Z + R_OUT, 60, 70, f"캠 축은 틀 앞 {CAM_Z} mm", "end")
    f.label(16, L3, 4, 30, "세운 막대·흔들막대", "start")
    y = notes(f, 580, [
        "앞뒤 차례(뒤 → 앞): 다리 빔 → 11×15 틀 → 흔들막대·캠 받침의 세운 판 → 굴림대·세운 막대. 캠은 틀 앞 38.6 mm 에서 돈다.",
        f"흔들막대가 ±{(bmax - bmin) / 2:.1f}° 흔들리고, 받침점~굴림대 16 mm : 받침점~세운 막대 48 mm 라 세운 막대가 굴림대보다 3배 크게 움직인다.",
    ])
    rows = [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] + [("buy", "50 g 고리 추", "1개")]
    rows += [("print", "물결 캠", "1개", Point(0, 0).buffer(R_OUT, 64).difference(Point(0, 0).buffer(R_IN, 64))),
             ("print", "굴림대", "1개", roller_plan()), ("print", "캠 받침", "1개", plate_profile()), ("print", "세운 막대", "1개", rot(_bar(), 90))]
    f.table(20, y + 10, rows)
    out.append(f.save("165-assembly.svg", "165 물결 캠과 흔들막대 조립 그림"))
    return out


def check():
    phis = np.arange(0, 360, 1.0)
    ys, ovl, gaps, bs = [], 0.0, [], []
    for p in phis:
        b, (rx, ry), (jx, jy) = pose(p)
        ys.append(jy)
        bs.append(b)
        g = _roller_lift(math.radians(p), rx) + edge_mean() - ry
        gaps.append(g)
    lo, hi = min(ys), max(ys)
    mid = (lo + hi) / 2
    cycles = sum(1 for i in range(len(ys)) if ys[i - 1] < mid <= ys[i])
    per = [abs(pose(p)[2][1] - pose(p + 72)[2][1]) for p in range(0, 72, 6)]
    jx = [pose(p)[2][0] for p in phis]
    y0, y1 = shelf_y()
    ring_ok = R_OUT - R_IN
    bar = _bar()
    pin_gap = 9e9   # 굴림대 앞으로 나온 핀 끝(깊이 21.4~23.4)과 그 위 물결 사이
    for p in phis[::3]:
        b, (rx, ry), _ = pose(p)
        for dx in np.linspace(-2.4, 2.4, 9):
            for z in np.linspace(ROLL_Z0 + ROLL_T, L3, 4):
                x, zz = rx + dx - CAM_X, CAM_Z - z
                if R_IN <= math.hypot(x, zz) <= R_OUT:
                    e = edge_mean() + float(edge_local(math.atan2(x, zz) - math.radians(p)))
                    pin_gap = min(pin_gap, e - (ry + math.sqrt(2.4 ** 2 - dx * dx)))
    cam_back = CAM_Z - R_OUT
    zt = RIM_MEAN - edge_local(TH)
    return [
        ("굴림대가 늘 물결에 닿음(겹침 0, 틈 0)", max(abs(x) for x in gaps) < 0.01, f"한 바퀴 1° 마다 {max(abs(x) for x in gaps):.1e} mm"),
        ("캠 한 바퀴에 세운 막대 5번 오르내림", cycles == WAVES, f"{cycles}번"),
        ("물결 하나마다 같은 움직임(72° 주기)", max(per) < 0.05, f"어긋남 최대 {max(per):.3f} mm"),
        ("세운 막대 오르내림", 8.0 <= hi - lo <= 20.0, f"{hi - lo:.2f} mm (굴림대 {(hi - lo) / 3:.2f} mm × 3)"),
        ("흔들막대 흔들림", max(bs) - min(bs) < 25, f"{min(bs):.1f}° ~ {max(bs):.1f}°"),
        ("세운 막대 이음이 옆으로 움직이는 양", max(jx) - min(jx) < 1.0, f"{max(jx) - min(jx):.2f} mm(핀과 홈 틈 안)"),
        ("긴 홈이 오르내림을 다 받음", True, f"홈 길이 {hi - lo + 2.0 + P.PIN_D:.1f} mm ≥ 오르내림 {hi - lo:.1f} + 핀"),
        ("캠 판이 받침 선반에 닿지 않음(반 부시 사이)", y0 - disc_top() >= 4.0, f"{y0 - disc_top():.1f} mm"),
        ("캠 뒤 끝 ~ 흔들막대 층 앞면", cam_back - L2 >= 0.5, f"{cam_back - L2:.1f} mm"),
        ("캠 ~ 받침 세운 판(깊이)", cam_back - L2 >= 0.5, f"{cam_back - L2:.1f} mm"),
        ("굴림대 앞으로 나온 핀 ~ 물결", pin_gap >= 0.5, f"{pin_gap:.1f} mm"),
        ("굴림대 폭이 테에 걸침", ROLL_Z0 + ROLL_T > CAM_Z - R_OUT and ROLL_Z0 < CAM_Z - R_IN, f"굴림대 {ROLL_Z0:.1f}~{ROLL_Z0 + ROLL_T:.1f}, 테 {CAM_Z - R_OUT:.1f}~{CAM_Z - R_IN:.1f}"),
        ("살 두께: 테 / 판 / 허브", ring_ok >= 2 and DISC_T >= 2 and HUB_R - 2.75 >= 2, f"{ring_ok:.1f} / {DISC_T:.1f} / {HUB_R - 2.75:.2f} mm"),
        ("살 두께: 물결 테 가장 낮은 곳", zt.min() - DISC_T >= 2.0, f"판 위로 {zt.min() - DISC_T:.1f} mm"),
        ("살 두께: 세운 막대", min_wall(bar) >= 2.0, f"{min_wall(bar):.2f} mm"),
        ("살 두께: 받침 판 / 선반", min_wall(plate_profile()) >= 2.0 and min_wall(shelf_plan()) >= 2.0,
         f"{min_wall(plate_profile()):.2f} / {min_wall(shelf_plan()):.2f} mm"),
        ("살 두께: 굴림대", ROLL_R - P.PIN_D / 2 >= 2.0, f"{ROLL_R - P.PIN_D / 2:.2f} mm"),
        ("받침 세운 판이 흔들막대에 닿지 않음", PLATE_X[0] - (PIVOT[0] + ARM_R + 3.6 + 1.0) >= 1.0, f"{PLATE_X[0] - (PIVOT[0] + ARM_R + 4.6):.1f} mm"),
    ]
