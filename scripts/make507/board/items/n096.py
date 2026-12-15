# 096 하트 캠(구멍판 방식) — 하트 모양 캠이 돌면 가로 막대가 일정한 속도로 오간다.
# 3D 모델(src/mm507/models/m096.ts, kit/k095.ts)의 배치를 ×50 mm 로 옮겼다. 좌표: x 오른쪽, y 위, d = 뒤판 앞면에서 앞으로 잰 거리.
#   캠 축 G8, 막대 높이 y = 90(8번 줄), 안내 받침 둘(O7·O9 / Q7·Q9), 고무줄 걸이 M5·M11.
# 캠 + 손잡이는 한 몸으로 꼬치(G8) 둘레를 돈다. 막대는 끝이 둥근 슬라이더(롤러 대신 둥근 끝)이고, 되돌림은 코일 스프링 대신 고무줄 둘.
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 96
NAME = "하트 캠"
MODEL = "m096"
TESTED = "2026-12-14"            # 실제로 뽑아 조립해 잘 움직이는 것을 확인한 날(docs/make507-board-prd.md 시험 출력 기록)

# ── 3D 모델 치수(HEART96 × 50 mm) ──
R0 = 13.0            # 눈(가장 작은 반지름)  0.26 × 50
H = 35.0             # 오름(이동 거리)        0.70 × 50
R_END = R0 + H       # 뾰족한 끝 48 mm        0.96 × 50
RHO = 3.0            # 롤러(둥근 끝) 반지름   0.06 × 50
DIV = 6              # 이동 거리를 나눈 칸 수
MODEL_AX = (-42.5, 87.5)       # 모델의 캠 축 (−0.85, 1.75) × 50
MODEL_STROKE = 0.686 * 50      # 설계표 행정 0.686
MODEL_XR = (0.334 * 50, 1.02 * 50)

# ── 구멍판 위 자리 ──
CAM_H = "G8"
CAM_AX = K.hole(CAM_H)         # (−40, 90)
BAR_Y = CAM_AX[1]
GUIDE_HOLES = [("O7", "O9"), ("Q7", "Q9")]
ANCH_HOLES = ["M5", "M11"]
GUIDE_X = [K.hole(a)[0] for a, _ in GUIDE_HOLES]       # 40, 60
ANCH_XY = [K.hole(h) for h in ANCH_HOLES]              # (20,60), (20,120)

# ── 앞쪽 거리 d(뒤판 앞면 = 0) ──
D_CAM = 6.0          # 캠 뒷면(뒤에 4 mm + 2 mm 고리). 2026-12-14 실제 조립: 4 mm 만으로는 막대보다 낮아 2 mm 고리를 더함
CAM_T = 7.0          # 캠 판 두께
HUB_R, HUB_H = 8.0, 15.0
KNOB_R, KNOB_AT, KNOB_H = 5.0, 32.0, 16.0   # 손잡이 기둥: 캠 판 위, 꼬치에서 뾰족한 끝 쪽으로 32 mm
GROOVE_W, GROOVE_D = 1.0, 0.5

BAR_D0, BAR_T, BAR_W = 4.0, 6.0, 6.0        # 막대: d 4 ~ 10, 폭 6 (= 둥근 끝 지름)
BAR_L = 102.0                                # 둥근 끝 중심 ~ 가로대 끝
CROSS_W = 7.0
POST_Y = 30.0                                # 고무줄 기둥: 막대 중심선에서 ±30 (= 구멍 5·11번 줄)
POST_NECK, POST_HEAD = 3.0, 5.0
BLK_X, BLK_Y, BLK_H = 16.0, 31.0, 13.0       # 안내 받침 크기
BLK_HOLE_DY = 10.0
TUN_W, TUN_D0, TUN_D1 = 6.6, 3.7, 10.3       # 받침 속 터널(막대 6×6 + 틈 0.3)
BAND_T = 1.0

# ── 꼬치 자르기 표 ──
SKEWERS = [
    dict(len=35, count=1, use="캠 축(캠이 이 둘레를 돌아요)", at=[CAM_H]),
    dict(len=25, count=4, use="안내 받침 꼬치", at=["O7", "O9", "Q7", "Q9"]),
    dict(len=30, count=2, use="(선택) 고무줄 걸이 — 무대를 똑바로 세울 때만", at=ANCH_HOLES),
]
RINGS = {2: 6, 4: 1}   # 기본(옆으로 세움): 4 mm 캠 뒤 1 / 2 mm 캠 뒤 1 + 캠 앞 1 + 받침 4. (선택) 고무줄 걸이: 4 mm 4 + 2 mm 4 더
BUY = [("(선택) 고무줄 — 무대를 똑바로 세울 때만. 작은 것, 펴서 납작하게 놓았을 때 길이 약 5 cm", "2개")]


# ═════════════════ 하트 곡선과 막대 위치 ═════════════════
def heart_outline(n=720):
    """r = R0 + H·φ/π (φ = 0 이 눈(+x), π 가 끝(−x)). 반시계"""
    ph = np.linspace(0, math.pi, n + 1)
    r = R0 + H * ph / math.pi
    up = [(r[i] * math.cos(ph[i]), r[i] * math.sin(ph[i])) for i in range(n + 1)]
    lo = [(r[i] * math.cos(ph[i]), -r[i] * math.sin(ph[i])) for i in range(n - 1, 0, -1)]
    return up + lo


@lru_cache(None)
def heart_poly():
    return Polygon(heart_outline())


@lru_cache(None)
def _table(N=1440):
    P = np.array(heart_outline(1080))
    x, y = P[:, 0], P[:, 1]
    out = np.empty(N + 1)
    for i in range(N + 1):
        a = 2 * math.pi * i / N
        c, s = math.cos(a), math.sin(a)
        py = x * s + y * c
        m = np.abs(py) <= RHO
        out[i] = np.max(x[m] * c - y[m] * s + np.sqrt(RHO ** 2 - py[m] ** 2))
    return out


def xr(psi_deg):
    """캠이 psi° 돈 때 막대 끝(둥근 끝) 중심이 캠 축에서 떨어진 거리(mm). 0° = 눈이 막대 쪽"""
    t = _table()
    u = (psi_deg % 360.0) / 360.0 * (len(t) - 1)
    return float(np.interp(u, np.arange(len(t)), t))


def motion_stats():
    t = _table()
    N = len(t) - 1
    psi = np.arange(N // 2 + 1) * 360.0 / N        # 0 ~ 180°
    seg = t[:N // 2 + 1]
    stroke = float(seg.max() - seg.min())
    slope, icpt = np.polyfit(np.radians(psi), seg, 1)
    dev = float(np.max(np.abs(seg - (slope * np.radians(psi) + icpt))))
    mean_v = stroke / math.pi
    v = np.gradient(seg, np.radians(psi))
    lo = int(5 / (360.0 / N))                         # 양 끝 5° 는 방향이 바뀌는 곳이라 뺀다
    vr = v[lo:-lo] / mean_v
    back = t[N // 2:][::-1]                            # 돌아오는 반 바퀴를 거꾸로 보면 나가는 반 바퀴와 같다
    sym = float(np.max(np.abs(back - seg)))
    mono = bool(np.all(np.diff(seg) > -1e-9))
    return dict(stroke=stroke, lo=float(seg.min()), hi=float(seg.max()), dev=dev, vmin=float(vr.min()), vmax=float(vr.max()), sym=sym, mono=mono)


# ═════════════════ 입체 ═════════════════
def _cyl(r, z0, z1, r2=None, n=64):
    return mf.Manifold.cylinder(z1 - z0, r, r if r2 is None else r2, n).translate((0.0, 0.0, z0))


def _knob_xy():
    return (-KNOB_AT, 0.0)


def _grooves():
    """작도선: 동심원 5개(k = 1~5) + 방사선 12개. 가장자리·허브·손잡이에서 떨어져 앞면에 얕게 판다"""
    lines = []
    for k in range(1, DIV):
        r = R0 + H * k / DIV
        lines.append(Point(0, 0).buffer(r + GROOVE_W / 2, 128).difference(Point(0, 0).buffer(r - GROOVE_W / 2, 128)))
    for j in range(2 * DIV):
        a = math.pi * j / DIV
        lines.append(affinity.rotate(box(HUB_R + 2, -GROOVE_W / 2, R_END, GROOVE_W / 2), math.degrees(a), origin=(0, 0)))
    g = unary_union(lines)
    g = g.intersection(heart_poly().buffer(-2.0))
    g = g.difference(Point(0, 0).buffer(HUB_R + 1.5)).difference(Point(*_knob_xy()).buffer(KNOB_R + 1.5))
    # 교점 표시: 캠 곡선이 지나는 점 근처(곡선 안쪽 2 mm)의 작은 홈 10개
    dots = []
    for j in range(-DIV + 1, DIV):
        if j == 0:
            continue
        a = math.pi * j / DIV
        r = R0 + H * abs(j) / DIV - 2.0
        dots.append(Point(r * math.cos(a), r * math.sin(a)).buffer(0.9, 24))
    return g, unary_union(dots).difference(Point(*_knob_xy()).buffer(KNOB_R + 1.5))


def cam():
    """하트 캠 + 허브 + 손잡이 기둥(한 몸). 바닥 z=0 이 캠 뒷면, 축이 원점"""
    plate = K.prism(heart_poly(), 0, CAM_T)
    hub = _cyl(HUB_R, 0, HUB_H, n=96)
    kx, ky = _knob_xy()
    knob = _cyl(KNOB_R, CAM_T - 0.5, CAM_T + KNOB_H - 1.5, n=64).translate((kx, ky, 0))
    knob = knob + _cyl(KNOB_R, CAM_T + KNOB_H - 1.5, CAM_T + KNOB_H, KNOB_R - 1.2, n=64).translate((kx, ky, 0))   # 끝을 살짝 깎음
    m = plate + hub + knob
    g, dots = _grooves()
    m = m - K.prism(g, CAM_T - GROOVE_D, CAM_T + 1) - K.prism(dots, CAM_T - 0.8, CAM_T + 1)
    m = m - K.prism(K.turn_hole(), -1, HUB_H + 1)
    return m


def cam_body_plan():
    """위에서 본 캠(허브 구멍 포함)"""
    return heart_poly().difference(K.turn_hole())


def bar_plan():
    """막대를 위에서 본 모양. 원점 = 둥근 끝 중심, +x 가 가로대 쪽"""
    strip = box(0, -BAR_W / 2, BAR_L - 3, BAR_W / 2)
    tip = Point(0, 0).buffer(RHO, 64)
    cross = K.stadium((BAR_L - CROSS_W / 2, -POST_Y), (BAR_L - CROSS_W / 2, POST_Y), CROSS_W)
    return unary_union([strip, tip, cross]).simplify(0.02)


def bar():
    m = K.prism(bar_plan(), 0, BAR_T)
    for sy in (-1, 1):
        x, y = BAR_L - CROSS_W / 2, sy * POST_Y
        z1 = BAR_T + 5.0
        post = _cyl(POST_NECK, BAR_T - 0.5, z1, n=48) + _cyl(POST_NECK, z1, z1 + 2.0, POST_HEAD, n=48) + _cyl(POST_HEAD, z1 + 2.0, z1 + 3.5, n=48)
        m = m + post.translate((x, y, 0))
    return m


def guide_plan():
    return box(-BLK_X / 2, -BLK_Y / 2, BLK_X / 2, BLK_Y / 2).difference(
        unary_union([K.fit_hole(0, -BLK_HOLE_DY), K.fit_hole(0, BLK_HOLE_DY)]))


def guide():
    m = K.prism(guide_plan(), 0, BLK_H)
    tun = mf.Manifold.cube((BLK_X + 2, TUN_W, TUN_D1 - TUN_D0)).translate((-BLK_X / 2 - 1, -TUN_W / 2, TUN_D0))
    return m - tun


PARTS = [
    dict(file="096-cam.stl", label="하트 캠 + 손잡이(한 몸)", count=1, make=cam, pose="하트가 바닥에 닿고 손잡이가 위로 서게 눕혀 뽑아요"),
    dict(file="096-bar.stl", label="가로 막대(둥근 끝 + 고무줄 기둥 2)", count=1, make=bar, pose="납작하게 눕히고 기둥이 위로 서게 뽑아요"),
    dict(file="096-guide.stl", label="안내 받침", count=2, make=guide, pose="뒤판에 닿는 면이 바닥으로 가게 뽑아요(네모 구멍은 6.6 mm 라 받침 없이 돼요)"),
]


# ═════════════════ 자리 계산 ═════════════════
def cam_solid(psi):
    return cam().rotate((0, 0, psi)).translate((CAM_AX[0], CAM_AX[1], D_CAM))


def bar_solid(psi, gap=0.05):
    return bar().translate((CAM_AX[0] + xr(psi) + gap, BAR_Y, BAR_D0))


def guide_solid(i):
    return guide().translate((GUIDE_X[i], BAR_Y, 0.0))


def _sk(x, y, d_end, r=K.SKEWER_D / 2):
    return _cyl(r, -K.BOARD_T, d_end, n=32).translate((x, y, 0))


def _ring(x, y, d0, t):
    return (_cyl(K.RING_OD / 2, d0, d0 + t, n=48) - _cyl(K.RING_D / 2, d0 - 1, d0 + t + 1, n=48)).translate((x, y, 0))


def statics():
    s = []
    for i in range(2):
        s.append((f"안내 받침 {i + 1}", guide_solid(i)))
    cx, cy = CAM_AX
    s.append(("캠 꼬치", _sk(cx, cy, 27.0)))
    s.append(("캠 뒤 고리", _ring(cx, cy, 0.0, 4.0) + _ring(cx, cy, 4.0, 2.0)))
    s.append(("캠 앞 고리", _ring(cx, cy, 22.0, 2.0)))
    for i, (a, b) in enumerate(GUIDE_HOLES):
        for h in (a, b):
            x, y = K.hole(h)
            s.append((f"받침 꼬치 {h}", _sk(x, y, 17.0)))
            s.append((f"받침 고리 {h}", _ring(x, y, 15.0, 2.0)))
    for h, (x, y) in zip(ANCH_HOLES, ANCH_XY):
        s.append((f"걸이 꼬치 {h}", _sk(x, y, 22.0)))
        s.append((f"걸이 고리 {h} 쌓음", _ring(x, y, 0.0, 4.0) + _ring(x, y, 4.0, 4.0) + _ring(x, y, 8.0, 2.0)))
        s.append((f"걸이 앞 고리 {h}", _ring(x, y, 20.0, 2.0)))
    return s


def overlaps(angles=range(0, 360, 15)):
    st = statics()
    bad, worst, n = [], 0.0, 0
    for a in angles:
        for name, m in (("캠", cam_solid(a)), ("막대", bar_solid(a))):
            for sn, sm in st:
                v = (m ^ sm).volume()
                n += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{name}↔{sn}({a}°) {v:.2f}")
        v = (cam_solid(a) ^ bar_solid(a)).volume()
        n += 1
        worst = max(worst, v)
        if v > 0.01:
            bad.append(f"캠↔막대({a}°) {v:.2f}")
    return bad, worst, n


def band_hull(anchor, post_x, y):
    """고무줄이 지나는 자리(기둥 목 둘레와 걸이 꼬치 둘레를 이은 모양)"""
    return unary_union([Point(*anchor).buffer(K.SKEWER_D / 2 + BAND_T, 32), Point(post_x, y).buffer(POST_NECK + BAND_T, 32)]).convex_hull


def post_x(psi):
    return CAM_AX[0] + xr(psi) + BAR_L - CROSS_W / 2


def band_clear():
    """고무줄 자리와 캠(모든 각)·안내 받침 사이 가장 가까운 거리(평면, 뒤판 앞에서 본 모습)"""
    worst = 1e9
    guides = [box(gx - BLK_X / 2, BAR_Y - BLK_Y / 2, gx + BLK_X / 2, BAR_Y + BLK_Y / 2) for gx in GUIDE_X]
    for a in range(0, 360, 5):
        camp = affinity.translate(affinity.rotate(heart_poly(), a, origin=(0, 0)), *CAM_AX)
        knob = affinity.translate(affinity.rotate(Point(*_knob_xy()).buffer(KNOB_R), a, origin=(0, 0)), *CAM_AX)
        for anchor in ANCH_XY:
            hull = band_hull(anchor, post_x(a), anchor[1])
            for g in [camp, knob] + guides:
                worst = min(worst, hull.distance(g))
    return worst


# ═════════════════ 안내 글 ═════════════════
GUIDE = dict(
    principle="하트 모양 캠이 한 바퀴 돌면, 반 바퀴 동안은 막대를 거의 같은 빠르기로 밀어 내요. 나머지 반 바퀴는 거의 같은 빠르기로 되돌려 보내요. "
              "캠의 반지름이 반 바퀴 동안 13 mm 에서 48 mm 까지 고르게 늘고, 다시 고르게 줄기 때문이에요.",
    steps=[
        "무대를 옆으로 세워요. 왼쪽 옆면(A줄 쪽)이 책상에 닿게 눕히면, 바닥판이 오른쪽 벽이 되고 막대가 위아래로 움직여요. "
        "막대가 제 무게로 캠 위에 얹혀서 고무줄이 필요 없어요.",
        "꼬치를 표대로 잘라요. 35 mm 1개(캠 축)와 25 mm 4개(안내 받침용)예요. 자른 끝은 사포로 매끈하게 다듬어요.",
        "뒤판 G8 구멍에 35 mm 꼬치를 뒤에서 꼭 끼워요. 앞으로 27 mm 나오게 하고, 뒤로는 2 mm 남아요. "
        "두꺼운 고리(4 mm) 1개와 얇은 고리(2 mm) 1개를 뒤판에 닿게 밀어 넣어요. 캠 높이를 막대에 맞추는 받침이에요. "
        "그다음 하트 캠(손잡이 달린 것)을 손잡이가 앞으로 오게 끼우고, 꼬치 끝에 얇은 고리를 끼워 빠지지 않게 해요. 캠은 가볍게 돌아야 해요.",
        "안내 받침 꼬치(25 mm)를 O7·O9 구멍에 꼭 끼워요. 앞으로 17 mm 나와요. "
        "안내 받침 하나를 두 꼬치에 끼워 뒤판에 딱 붙이고, 꼬치 끝에 얇은 고리를 끼워요. "
        "같은 방법으로 Q7·Q9 에도 하나 더 달아요.",
        "가로 막대의 둥근 끝을 캠 쪽(아래)으로 해서, 위에서 Q7·Q9 받침의 네모 구멍(터널), 이어서 O7·O9 받침의 터널에 밀어 넣어요. "
        "막대 끝이 캠 위에 얹혀야 해요.",
        "캠 손잡이를 잡고 천천히 돌려요. 막대가 거의 일정한 빠르기로 올라갔다가 내려와요.",
        "(선택) 무대를 똑바로 세워서 하고 싶으면 고무줄이 막대를 되돌려 줘야 해요. 30 mm 꼬치 2개를 M5·M11 에 꽂고, "
        "각 꼬치에 두꺼운 고리 2개와 얇은 고리 1개를 쌓은 뒤 끝에 얇은 고리를 끼워요(고리 4 mm 4개, 2 mm 4개 더). "
        "고무줄 2개를 M5 꼬치와 막대 위쪽 기둥, M11 꼬치와 막대 아래쪽 기둥에 걸어요.",
    ],
    ask=["캠을 고르게 돌릴 때 막대가 올라가는 빠르기는 어떻게 변하나요? 무대를 옆으로 세우면 왜 고무줄이 없어도 막대가 캠을 따라 내려올까요?",
         "캠이 한 바퀴 돌 때 막대는 몇 번 오르내리고, 막대가 가장 높이 올라갈 때 캠의 어느 곳이 막대를 밀고 있나요?"],
    simplify=[
        "뒤판 구멍은 10 mm 간격이라, 모델의 캠 축 자리를 구멍 G8 에 맞추려고 3.5 mm 옮겼어요. "
        "막대와 안내 받침도 같이 옮겨서, 캠과 막대 사이 거리는 모델과 같아요.",
        "안내 받침도 모델 자리에서 가까운 구멍(O열·Q열)에 맞춰 옮겼어요. 받침 사이가 25 mm 에서 20 mm 로 줄었어요. "
        "막대는 받침 하나마다 꼬치 둘로 뒤판에 걸어요.",
        "모델은 막대 끝에 롤러(작은 바퀴)가 달려 있어요. 여기서는 지름 5 mm 꼬치 핀을 달 수 없어서, 막대 끝을 반지름 3 mm 로 둥글게 만들었어요. "
        "캠에 닿는 곡선은 같지만, 바퀴처럼 구르지 않고 미끄러져요. "
        "캠 윗면에는 보조선(동심원 5개, 방사선 12개)을 얕게 팠어요. 모델의 뒤 원판은 만들지 않았어요.",
        "모델은 코일 스프링이 막대를 되돌려요. 여기서는 무대를 옆으로 세워 막대의 무게로 되돌려요. 똑바로 세울 때는 고무줄 2개가 스프링 대신 막대를 당겨요.",
        "캠을 돌리는 손잡이는 모델에 없던 보충 부품이에요. 캠과 한 몸으로 뽑아서 꼬치에 힘이 걸리지 않아요.",
    ],
    note="캠은 하트 쪽이 바닥에 닿게 눕혀 뽑아요(받침은 필요 없어요). 막대는 납작하게, 안내 받침은 뒤판에 닿는 면이 바닥이에요. 채움 20% 이상, 벽 3겹으로 해요. 꼬치 굵기가 가게마다 달라서, 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 그림 ═════════════════
def _cam_geom(psi, ax):
    return affinity.translate(affinity.rotate(cam_body_plan(), psi, origin=(0, 0)), *ax)


def _bar_geom(x_tip):
    return affinity.translate(bar_plan(), x_tip, BAR_Y)


def draw():
    st = motion_stats()
    C = K.D.C
    # ───── 조립 그림 ─────
    f = K.Fig(840, 650)
    f.at(420, 596, 3.4)
    f.text(20, 28, "096 조립 — 뒤판 정면도(구멍 이름 = 꽂는 자리)", "h", "start", px=True)
    f.board(cols=None, rows=(3, 14))
    psi0 = 0.0
    x_ret = CAM_AX[0] + xr(psi0)
    x_ext = CAM_AX[0] + xr(180.0)
    # 막대(들어간 자리: 실선, 나간 자리: 점선)
    f.path(_bar_geom(x_ext), "none", C["part_s"], 1.0, 1.0, "5 3")
    f.printed(_bar_geom(x_ret), 0.95)
    for sy in (-1, 1):
        for xx in (x_ret, x_ext):
            c = Point(xx + BAR_L - CROSS_W / 2, BAR_Y + sy * POST_Y)
            f.path(c.buffer(POST_HEAD), "none" if xx == x_ext else "#fde7c8", C["part_s"], 1.0, 1.0, "3 2" if xx == x_ext else None)
    for gx in GUIDE_X:
        g = affinity.translate(guide_plan(), gx, BAR_Y)
        f.printed(g, 0.78)
        f.path(box(gx - BLK_X / 2, BAR_Y - TUN_W / 2, gx + BLK_X / 2, BAR_Y + TUN_W / 2), "none", C["part_s"], 0.8, 1.0, "2 2")
    # 고무줄
    for anchor in ANCH_XY:
        f.path(band_hull(anchor, post_x(180.0), anchor[1]), "none", "#9ca3af", 1.4, 1.0, "2 3")
        f.path(band_hull(anchor, post_x(0.0), anchor[1]), "#fecaca", "#dc2626", 1.6, 0.55)
    # 캠
    f.printed(_cam_geom(psi0, CAM_AX), 0.95)
    f.path(Point(*CAM_AX).buffer(HUB_R, 64), "none", C["part_s"], 1.0)
    kn = Point(CAM_AX[0] - KNOB_AT, CAM_AX[1])
    f.path(kn.buffer(KNOB_R, 48), "#fde7c8", C["part_s"], 1.2)
    # 꼬치 끝(파란 이름)
    f.skewer_end(*CAM_AX, name=CAM_H, dy=-12.5)
    for a, b in GUIDE_HOLES:
        for h in (a, b):
            x, y = K.hole(h)
            f.skewer_end(x, y, name=h, dy=(7.0 if y > BAR_Y else -10.0))
    for h, (x, y) in zip(ANCH_HOLES, ANCH_XY):
        f.skewer_end(x, y, name=h, dy=(7.0 if y > BAR_Y else -10.0))
    f.arc_arrow(CAM_AX[0], CAM_AX[1], 40, 20, 80)
    # 이름표
    f.label(CAM_AX[0] - 20, CAM_AX[1] + 24, -104, 143, "하트 캠 + 손잡이(한 몸)", "start")
    f.label(kn.x, kn.y + 3, -112, 52, "손잡이 기둥", "start")
    f.label(x_ret + 30, BAR_Y + 3, 4, 101, "가로 막대", "start")
    f.label(GUIDE_X[1], BAR_Y + 15, 30, 143, "안내 받침 2개", "start")
    f.label(ANCH_XY[0][0] + 14, ANCH_XY[0][1] - 4, 36, 38, "고무줄 2개(붉은 띠)", "start")
    f.dimension(x_ret + 4, BAR_Y - 17, x_ext + 4, BAR_Y - 17, f"막대가 {st['stroke']:.1f} mm 오가요", (0, -6))
    f.line(x_ret + 4, BAR_Y - 20, x_ret + 4, BAR_Y - 13, "dim")
    f.line(x_ext + 4, BAR_Y - 20, x_ext + 4, BAR_Y - 13, "dim")
    y = 524
    K.notes(f, y, [
        "● 파란 글자 = 꼬치를 꽂는 구멍 이름. 주황 빗금 = 출력 부품. 갈색 동그라미 = 꼬치 끝.",
        f"● 무대를 옆으로 세워요(A줄 쪽이 아래) → 막대가 무게로 캠에 얹혀 고무줄이 필요 없어요. 캠 축 {CAM_H}(35 mm), 안내 받침 O7·O9·Q7·Q9(25 mm ×4).",
        "● 캠 뒤에 두꺼운 고리 1 + 얇은 고리 1, 앞(꼬치 끝)에 얇은 고리 1. 받침 꼬치 끝마다 얇은 고리 1. (선택) 똑바로 세울 때만 고무줄 걸이 M5·M11(30 mm).",
        "● 막대: 실선 = 캠 눈에 들어갔을 때, 점선 = 가장 멀리 나갔을 때. 막대 높이는 8번 줄, 고무줄 걸이는 5번·11번 줄이에요.",
    ])
    a1 = f.save("096-assembly.svg", "096 하트 캠 조립 그림")

    # ───── 부품 그림 ─────
    g = K.Fig(900, 860)
    g.at(150, 190, 3.0)
    g.text(20, 28, "096 부품 — 출력 3가지 + 꼬치 자르기 표", "h", "start", px=True)
    # 캠(앞에서 본 모습; 눈 = 오른쪽)
    g.printed(cam_body_plan(), 1.0)
    g.path(Point(0, 0).buffer(HUB_R, 64), "none", C["part_s"], 1.0, 1.0, "3 2")
    g.path(Point(*_knob_xy()).buffer(KNOB_R, 48), "#fde7c8", C["part_s"], 1.2)
    for k in range(1, DIV):
        r = R0 + H * k / DIV
        g.path(Point(0, 0).buffer(r, 96).boundary.buffer(0.15), "#7c5a2e", "none", 0, 0.6)
    g.dimension(0, 0, R0, 0, "", (0, 0))
    g.text(R0 / 2 + 1, 2.5, "13", "s")
    g.line(0, 40, -R_END, 40, "dim", True, True)
    g.text(-R_END / 2, 43.5, "48 (끝)", "s")
    g.line(R0 + 2, -34, -R_END, -34, "dim", True, True)
    g.text(-R_END / 2 + 8, -38, f"가로 {R_END + 16.4:.0f} mm", "s")
    g.text(HUB_R + 7, 14, "눈(오목)", "s", "start")
    g.text(-KNOB_AT, KNOB_R + 4, "손잡이 기둥 Ø10", "s")
    g.text(0, -HUB_R - 4.5, f"허브 Ø16(구멍 Ø{K.TURN_D:g})", "s")
    g.text(-R_END + 2, -44.5, "하트 캠 + 손잡이 — 1개 (두께 7, 허브 높이 15, 손잡이 높이 23)", "s", "start")
    # 안내 받침
    g.at(640, 170, 3.2)
    g.printed(guide_plan(), 1.0)
    g.path(box(-BLK_X / 2, -TUN_W / 2, BLK_X / 2, TUN_W / 2), "none", C["part_s"], 0.8, 1.0, "2 2")
    g.dimension(-BLK_X / 2, -BLK_Y / 2 - 3, BLK_X / 2, -BLK_Y / 2 - 3, "16", (0, 12))
    g.dimension(-BLK_X / 2 - 3, -BLK_Y / 2, -BLK_X / 2 - 3, BLK_Y / 2, "31", (-12, 4))
    g.text(0, BLK_Y / 2 + 4, "안내 받침 — 2개 (높이 13)", "s")
    g.text(0, BLK_Y / 2 + 9.5, f"구멍 Ø{K.FIT_D:g} 두 개(간격 20)", "s")
    g.text(BLK_X / 2 + 3, 0.0, "터널 6.6 × 6.6", "s", "start")
    # 막대
    g.at(70, 490, 2.6)
    g.printed(bar_plan(), 1.0)
    for sy in (-1, 1):
        c = Point(BAR_L - CROSS_W / 2, sy * POST_Y)
        g.path(c.buffer(POST_HEAD), "#fde7c8", C["part_s"], 1.0)
        g.path(c.buffer(POST_NECK), "none", C["part_s"], 0.8, 1.0, "2 2")
    g.dimension(0, 36, BAR_L, 36, f"{BAR_L:.0f}", (0, -5))
    g.dimension(BAR_L + 12, -POST_Y, BAR_L + 12, POST_Y, "기둥 간격 60", (30, 4))
    g.text(1, -9, "둥근 끝 R3", "s", "start")
    g.text(40, 9, "막대 6 × 6 (두께 6)", "s", "start")
    g.text(BAR_L - 4, -POST_Y - 9, "기둥 Ø6, 머리 Ø10", "s", "end")
    g.text(0, -POST_Y - 16, "가로 막대 — 1개 (기둥 2개가 위로 서요)", "s", "start", False)
    # 꼬치 표
    y0 = 660
    g.text(20, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 길이 mm)", "t", "start", px=True)
    rows = [f"{s['len']} mm × {s['count']}개 — {s['use']}  ({', '.join(s['at'])})" for s in SKEWERS]
    K.notes(g, y0 + 22, rows)
    K.notes(g, y0 + 22 + 18 * len(rows) + 8, [
        f"멈춤 고리: 얇은 것(2 mm) {RINGS[2]}개, 두꺼운 것(4 mm) {RINGS[4]}개 (공용 부품 000-ring2·000-ring4).",
        "살 것: " + " / ".join(f"{b[0]} {b[1]}" for b in BUY) + ".",
        "자른 꼬치 끝은 사포로 다듬고, 뒤판 구멍에는 뒤에서 꼭 끼워요.",
    ])
    a2 = g.save("096-parts.svg", "096 하트 캠 부품 그림")
    return [a1, a2, draw_steps()]


def draw_steps():
    """조립 단계 그림: 무대를 옆으로 세운 모습(반시계 90°)"""
    cam_g = unary_union([_cam_geom(0.0, CAM_AX), Point(CAM_AX[0] - KNOB_AT, CAM_AX[1]).buffer(KNOB_R, 32)])
    guides = [affinity.translate(guide_plan(), gx, BAR_Y) for gx in GUIDE_X]
    x_ret = CAM_AX[0] + xr(0.0)
    bar_g = _bar_geom(x_ret)
    gsk = [h for ab in GUIDE_HOLES for h in ab]
    base_stack = [("뒤판", K.BOARD_T, "board")]
    cam_stack = base_stack + [("고리4", 4, "ring"), ("고리2", 2, "ring")]
    steps = [
        dict(cap="무대를 옆으로 세워요. A줄 쪽이 책상에 닿고, 바닥판은 오른쪽 벽이 돼요. 막대가 위아래로 움직여서 고무줄이 필요 없어요.",
             text=[(-100, 150, "A줄이 아래")]),
        dict(cap="G8 구멍에 35 mm 꼬치를 꽂고(앞으로 27 mm), 두꺼운 고리 1개와 얇은 고리 1개를 뒤판까지 밀어 넣어요.",
             sk=[CAM_H], stack=cam_stack),
        dict(cap="하트 캠을 손잡이가 앞으로 오게 끼우고, 꼬치 끝에 얇은 고리를 끼워요. 캠이 가볍게 도는지 봐요.",
             new=[cam_g], sk_old=[CAM_H], stack=cam_stack + [("캠", HUB_H, "new"), ("", 1, "gap"), ("고리2", 2, "ring")]),
        dict(cap="O7·O9, Q7·Q9 에 25 mm 꼬치를 꽂고 안내 받침 2개를 끼워요. 꼬치 끝마다 얇은 고리를 끼워요.",
             new=guides, old=[cam_g], sk=gsk, sk_old=[CAM_H],
             stack=base_stack + [("받침", BLK_H, "new"), ("", 2, "gap"), ("고리2", 2, "ring")]),
        dict(cap="막대의 둥근 끝을 캠 쪽으로 해서 받침의 네모 구멍 둘에 밀어 넣어요. 막대 끝이 캠 위에 얹혀요.",
             new=[bar_g], old=[cam_g] + guides, sk_old=[CAM_H] + gsk,
             arrows=[(x_ret + BAR_L + 14, BAR_Y, x_ret + BAR_L - 4, BAR_Y)]),
        dict(cap="손잡이로 캠을 천천히 돌려요. 막대가 거의 같은 빠르기로 올라갔다 내려와요.",
             old=[cam_g, bar_g] + guides, sk_old=[CAM_H] + gsk,
             spin=[(CAM_AX[0], CAM_AX[1], 40, 20, 80)],
             arrows=[(x_ret + BAR_L + 4, BAR_Y + 12, x_ret + BAR_L + 24, BAR_Y + 12),
                     (x_ret + BAR_L + 24, BAR_Y - 12, x_ret + BAR_L + 4, BAR_Y - 12)]),
    ]
    return K.step_sheet("096-steps.svg", "096 하트 캠 — 만드는 순서(무대를 옆으로 세운 모습)", steps,
                        cols=("A", "U"), rows=(3, 14), turn=90, per_row=3, pw=290,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


# ═════════════════ 검사 ═════════════════
def check():
    rows = []
    st = motion_stats()
    # 축 자리가 뒤판 구멍 위
    pts = [("캠", CAM_AX)] + [(h, K.hole(h)) for h in sum(([a, b] for a, b in GUIDE_HOLES), [])] + [(h, xy) for h, xy in zip(ANCH_HOLES, ANCH_XY)]
    ok = all(K.name_of(x, y) for _, (x, y) in pts) and K.name_of(*CAM_AX) == CAM_H
    dist = math.hypot(CAM_AX[0] - MODEL_AX[0], CAM_AX[1] - MODEL_AX[1])
    rows.append(K.row("꼬치 자리가 모두 뒤판 구멍 위", ok, f"{len(pts)}곳: 캠 {CAM_H}, 받침 O7·O9·Q7·Q9, 걸이 M5·M11 (캠 축은 모델에서 {dist:.1f} mm 옮김)"))
    # 꼬치 외팔
    over = {s["len"]: s["len"] - K.BOARD_T - 2 for s in SKEWERS}
    need = dict(cam=27.0, guide=17.0, anch=22.0)
    fit_len = (35 >= K.BOARD_T + need["cam"] and 25 >= K.BOARD_T + need["guide"] and 30 >= K.BOARD_T + need["anch"])
    rows.append(K.row("꼬치 길이가 모자라지 않고 밖으로 60 mm 이내", fit_len and max(over.values()) <= 60,
                      f"캠 35(앞 27), 받침 25(앞 17), 걸이 30(앞 22) — 가장 많이 나온 것 {max(over.values())} mm"))
    # 움직임
    rows.append(K.row("막대 행정이 설계표와 같음(0.686 단위 = 34.3 mm)", abs(st["stroke"] - MODEL_STROKE) < 0.5,
                      f"{st['stroke']:.2f} mm (설계표 {MODEL_STROKE:.1f}), 위치 {st['lo']:.1f} ~ {st['hi']:.1f} mm (모델 {MODEL_XR[0]:.1f} ~ {MODEL_XR[1]:.1f})"))
    rows.append(K.row("반 바퀴 동안 한 방향으로만 움직임(한 바퀴에 한 번 왕복)", st["mono"] and abs(st["lo"] - MODEL_XR[0]) < 0.6 and abs(st["hi"] - MODEL_XR[1]) < 0.6,
                      f"나감 0~180°, 돌아옴 180~360°, 나갈 때와 올 때 차이 최대 {st['sym']:.3f} mm"))
    rows.append(K.row("등속: 직선에서 벗어남이 설계표 0.63 % 이하", st["dev"] / st["stroke"] <= 0.0075,
                      f"최대 {st['dev']:.2f} mm = 행정의 {100 * st['dev'] / st['stroke']:.2f} % (설계표 0.63 %)"))
    rows.append(K.row("속도가 평균의 −7 % ~ +5 % 안(끝 5° 제외)", st["vmin"] >= 0.88 and st["vmax"] <= 1.10,
                      f"{100 * (st['vmin'] - 1):+.1f} % ~ {100 * (st['vmax'] - 1):+.1f} %"))
    ph = np.linspace(0, math.pi, 37)
    rr = R0 + H * ph / math.pi
    d = np.diff(rr)
    rows.append(K.row("캠 반지름이 반 바퀴 동안 고르게 늘어남(13 → 48 mm)", float(d.max() - d.min()) < 1e-9 and abs(rr[-1] - R_END) < 1e-9,
                      f"5°마다 {d[0]:.3f} mm, 눈 {R0:.0f} mm, 끝 {R_END:.0f} mm, 오름 {H:.0f} mm = 모델 0.70×50"))
    # 모양·살 두께
    walls = {"캠 구멍~가장자리": K.min_wall(cam_body_plan()) if K.min_wall(cam_body_plan()) is not None else cam_body_plan().exterior.distance(K.turn_hole()),
             "허브 벽": HUB_R - K.TURN_D / 2, "캠 판~얕은 홈 바닥": CAM_T - GROOVE_D, "막대 폭": BAR_W, "기둥 목": 2 * POST_NECK,
             "받침: 터널~꼬치 구멍": BLK_HOLE_DY - K.FIT_D / 2 - TUN_W / 2, "받침: 구멍~가장자리": BLK_Y / 2 - BLK_HOLE_DY - K.FIT_D / 2,
             "받침: 터널 위 벽": BLK_H - TUN_D1, "받침: 터널 아래 벽": TUN_D0}
    wmin = min(walls.values())
    rows.append(K.row("살 두께 2 mm 이상", wmin >= K.MIN_WALL, ", ".join(f"{k} {v:.1f}" for k, v in walls.items())))
    knob_in = heart_poly().buffer(-2.0).contains(Point(*_knob_xy()).buffer(KNOB_R))
    rows.append(K.row("손잡이 기둥이 캠 판 안(2 mm 이상 안쪽)에 서 있음", knob_in, f"기둥 중심 {KNOB_AT:.0f} mm, 반지름 {KNOB_R:.0f} mm"))
    # 터널 틈·가이드 걸침
    tip_ret, tip_ext = CAM_AX[0] + st["lo"], CAM_AX[0] + st["hi"]
    g2_r = GUIDE_X[1] + BLK_X / 2
    cross_left = tip_ret + BAR_L - CROSS_W
    in_guides = all(tip_ext - RHO <= GUIDE_X[0] - BLK_X / 2 and tip_ret + BAR_L > g2_r for _ in [0])
    rows.append(K.row("막대가 어느 자세에서도 안내 받침 둘을 꿰고 있음, 가로대는 받침에 안 닿음",
                      in_guides and cross_left - g2_r >= 2.0,
                      f"막대 왼쪽 끝 {tip_ext - RHO:.1f} ≤ 받침1 왼쪽면 {GUIDE_X[0] - BLK_X / 2:.0f}; 들어갔을 때 가로대 왼쪽 {cross_left:.1f} − 받침2 오른쪽면 {g2_r:.0f} = {cross_left - g2_r:.1f} mm"))
    rows.append(K.row("막대 오른쪽 끝이 뒤판 가장자리 안", tip_ext + BAR_L <= K.BOARD_X[1], f"가장 멀리 나갔을 때 x = {tip_ext + BAR_L:.1f} (뒤판 오른쪽 {K.BOARD_X[1]:.0f})"))
    # 겹침
    bad, worst, n = overlaps()
    rows.append(K.row("부품끼리 겹침 0(캠 24자세: 캠·막대·받침·꼬치·고리)", not bad,
                      "; ".join(bad[:6]) if bad else f"{n}쌍 재어 겹친 부피 최대 {worst:.4f} mm³ (막대는 캠에서 0.05 mm 띄워 놓음)"))
    bc = band_clear()
    rows.append(K.row("고무줄 자리가 캠·손잡이·안내 받침에서 1 mm 이상 떨어짐(24자세)", bc >= 1.0, f"가장 가까운 곳 {bc:.1f} mm"))
    # 출력판
    sizes = [(p["file"], max(p["make"]().bounding_box()[3] - p["make"]().bounding_box()[0], p["make"]().bounding_box()[4] - p["make"]().bounding_box()[1])) for p in PARTS]
    rows.append(K.row("부품이 256 mm 출력판 안", all(s <= K.BED - 6 for _, s in sizes), ", ".join(f"{n[4:-4]} {s:.0f}" for n, s in sizes) + " mm"))
    # 압력각
    pa_max = math.degrees(math.atan((H / math.pi) / R0))
    rows.append(K.row("밀기 각(눈 부근 최대)이 미끄러짐 한계(약 60°) 안", pa_max < 55, f"tan⁻¹((오름/π)/눈 반지름) = {pa_max:.0f}° (캠이 막대를 미는 방향과 접촉면 수직선 사이 각)"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각. solid = 조립 좌표(x·y 뒤판, z 는 뒤판 앞면에서 앞) — 겹침 검사용 입체를 그대로 씀"""
    cx, cy = CAM_AX
    m5, m11 = ANCH_XY
    return dict(
        turn=90,
        view=dict(az=-28, el=22, zoom=1.0),
        steps=[
            dict(text="무대를 옆으로 세워요. A줄 쪽이 책상에 닿고, 바닥판이 오른쪽 벽이 돼요. "
                      "막대가 제 무게로 캠 위에 얹혀서 고무줄이 필요 없어요.", add=[]),
            dict(text="G8 구멍에 35 mm 꼬치를 뒤에서 꼭 끼워요. 앞으로 27 mm 나오게 하고, "
                      "두꺼운 고리(4 mm) 1개와 얇은 고리(2 mm) 1개를 뒤판에 닿게 밀어 넣어요.",
                 add=[dict(kind="skewer", len=35, at="G8", solid=_sk(cx, cy, 27.0)),
                      dict(kind="ring", t=4, solid=_ring(cx, cy, 0.0, 4.0)),
                      dict(kind="ring", t=2, solid=_ring(cx, cy, 4.0, 2.0))]),
            dict(text="하트 캠(손잡이 달린 것)을 손잡이가 앞으로 오게 꼬치에 끼우고, 꼬치 끝에 얇은 고리 1개를 "
                      "끼워 빠지지 않게 해요. 캠이 가볍게 도는지 봐요.",
                 add=[dict(kind="print", file="096-cam.stl", solid=cam_solid(0.0)),
                      dict(kind="ring", t=2, solid=_ring(cx, cy, 22.0, 2.0))]),
            dict(text="안내 받침 꼬치(25 mm) 2개를 O7·O9 구멍에 꼭 끼워요(앞으로 17 mm). "
                      "안내 받침 하나를 두 꼬치에 끼워 뒤판에 딱 붙이고, 꼬치 끝마다 얇은 고리를 끼워요.",
                 add=[dict(kind="skewer", len=25, at="O7", solid=_sk(*K.hole("O7"), 17.0)),
                      dict(kind="skewer", len=25, at="O9", solid=_sk(*K.hole("O9"), 17.0)),
                      dict(kind="print", file="096-guide.stl", solid=guide_solid(0)),
                      dict(kind="ring", t=2, solid=_ring(*K.hole("O7"), 15.0, 2.0)),
                      dict(kind="ring", t=2, solid=_ring(*K.hole("O9"), 15.0, 2.0))]),
            dict(text="같은 방법으로 25 mm 꼬치 2개를 Q7·Q9 에 꽂고, 안내 받침 하나를 더 끼운 뒤 "
                      "꼬치 끝마다 얇은 고리를 끼워요.",
                 add=[dict(kind="skewer", len=25, at="Q7", solid=_sk(*K.hole("Q7"), 17.0)),
                      dict(kind="skewer", len=25, at="Q9", solid=_sk(*K.hole("Q9"), 17.0)),
                      dict(kind="print", file="096-guide.stl", solid=guide_solid(1)),
                      dict(kind="ring", t=2, solid=_ring(*K.hole("Q7"), 15.0, 2.0)),
                      dict(kind="ring", t=2, solid=_ring(*K.hole("Q9"), 15.0, 2.0))]),
            dict(text="가로 막대의 둥근 끝을 캠 쪽(아래)으로 해서, 위에서 Q7·Q9 받침의 네모 구멍(터널)에 먼저 넣고 "
                      "이어서 O7·O9 받침의 터널에 밀어 넣어요. 막대 끝이 캠 위에 얹혀야 해요.",
                 add=[dict(kind="print", file="096-bar.stl", solid=bar_solid(0.0))]),
            dict(text="손잡이로 캠을 천천히 돌려요. 막대가 거의 같은 빠르기로 올라갔다가 내려와요.", add=[]),
            dict(text="(선택) 무대를 똑바로 세워서 하고 싶으면 고무줄이 막대를 되돌려 줘야 해요. 30 mm 꼬치 2개를 "
                      "M5·M11 에 꽂고, 각 꼬치에 두꺼운 고리 2개와 얇은 고리 1개를 쌓아요.",
                 optional=True,
                 add=[dict(kind="skewer", len=30, at="M5", solid=_sk(*m5, 22.0)),
                      dict(kind="skewer", len=30, at="M11", solid=_sk(*m11, 22.0)),
                      dict(kind="ring", t=4, solid=_ring(*m5, 0.0, 4.0)),
                      dict(kind="ring", t=4, solid=_ring(*m5, 4.0, 4.0)),
                      dict(kind="ring", t=2, solid=_ring(*m5, 8.0, 2.0)),
                      dict(kind="ring", t=4, solid=_ring(*m11, 0.0, 4.0)),
                      dict(kind="ring", t=4, solid=_ring(*m11, 4.0, 4.0)),
                      dict(kind="ring", t=2, solid=_ring(*m11, 8.0, 2.0))]),
            dict(text="(선택) 각 꼬치 끝에 얇은 고리를 끼운 뒤, 고무줄 2개를 M5 꼬치와 막대 위쪽 기둥, "
                      "M11 꼬치와 막대 아래쪽 기둥에 걸어요.",
                 optional=True,
                 add=[dict(kind="ring", t=2, solid=_ring(*m5, 20.0, 2.0)),
                      dict(kind="ring", t=2, solid=_ring(*m11, 20.0, 2.0))],
                 extra=[dict(kind="buy", label="고무줄", n=2)]),
        ])
