# 354 끝없는 홈 십자머리 — 십자머리에 판 끝없는(닫힌) 홈을 크랭크 핀이 한 바퀴 돌며, 십자머리를 같은 빠르기로 오르내리게 한다.
# 설계표: docs/mm507-sheets/354.md (십자머리 높이 Y(θ) = 세모꼴 + 끝 ±10° 포물선 둥글림, 홈 가운데 선 G(θ) = (c·cosθ, c·sinθ − Y(θ)))
# 책 그림은 두 고리가 가운데에서 맞닿는 8자인데, 맞닿는 곳에서 두 길이 겹쳐 핀이 어느 길로 갈지 정해지지 않는다(check 에서 숫자로 보임).
# 그래서 십자머리 오르내림을 2c 보다 조금 줄여(맨 위·아래에서 핀이 홈 원점보다 h 만큼 더 감) 두 고리 사이에 벽을 남긴다 → 길이 하나뿐인 땅콩 모양 고리.
# 레고: 9칸 빔 5번 구멍 = 원판 축, 1번·9번 구멍 = 안내 축(십자머리의 세로 긴 구멍). 핀 반지름 c = 20.
import math
from functools import lru_cache

import common as CM
import parts as P
from draw import *  # noqa: F401,F403
from shapely.geometry import LinearRing

NO = 354
NAME = "끝없는 홈 십자머리"

C_R = 20.0                  # 크랭크 핀 반지름
H_GAP = 4.0                 # 맨 위·아래에서 핀이 홈 가운데보다 더 가는 거리(두 고리 사이 벽을 남김)
YMAX = C_R - H_GAP          # 십자머리 반 행정 16
DELTA = math.radians(10.0)  # 끝 둥글림 각
SLOPE = YMAX / (math.pi / 2 - DELTA / 2)   # 같은 빠르기 구간의 기울기(mm/rad)
KQ = SLOPE / (2 * DELTA)
PIN_R, GW = 2.4, 2.65
AX_HW = 2.65
GX = 4 * STUD               # 안내 축 ±32
WALL = 2.5
FLOOR, DEPTH = 2.0, 8.6
TH = FLOOR + DEPTH
DISC_R = 25.0


def Y_of(th):
    """원판 각 th(라디안) → 십자머리 높이"""
    p = (th + math.pi / 2) % (2 * math.pi) - math.pi / 2
    if p > math.pi / 2:
        p = math.pi - p
    if p > math.pi / 2 - DELTA:
        return -KQ * (p - math.pi / 2) ** 2 + YMAX
    if p < -math.pi / 2 + DELTA:
        return KQ * (p + math.pi / 2) ** 2 - YMAX
    return SLOPE * p


def G_of(th, ymax_scale=1.0):
    return (C_R * math.cos(th), C_R * math.sin(th) - Y_of(th) * ymax_scale)


def centerline(n=1440, scale=1.0):
    return [G_of(2 * math.pi * i / n, scale) for i in range(n)]


@lru_cache(None)
def groove():
    return LinearRing(centerline()).buffer(GW, 32)


@lru_cache(None)
def _cl_ymax():
    return max(abs(y) for _, y in centerline())


@lru_cache(None)
def head_outline():
    yb = max(_cl_ymax() + GW + WALL, YMAX + AX_HW + WALL)
    plate = box(-GX - AX_HW - WALL, -yb, GX + AX_HW + WALL, yb).buffer(3.0, 16).buffer(-3.0, 16)
    stem = LineString([(0, 0), (0, yb + 14)]).buffer(4.6, 32)
    return unary_union([plate, stem]).buffer(1.0, 16).buffer(-1.0, 16)


def guide_slots():
    return unary_union([LineString([(x, -YMAX), (x, YMAX)]).buffer(AX_HW, 32) for x in (-GX, GX)])


def _mark_y():
    return head_outline().bounds[3] - 5.0


@lru_cache(None)
def head_groove_layer():
    return head_outline().difference(groove()).difference(guide_slots()).difference(P.round_hole(0, _mark_y()))


def head_floor():
    return head_outline().difference(guide_slots()).difference(P.round_hole(0, _mark_y()))


def disc_plan():
    return Point(0, 0).buffer(DISC_R, 128).difference(unary_union([P.cross_hole(0, 0), P.round_hole(C_R, 0)]))


PARTS = [
    dict(file="354-crank-disc.stl", label="크랭크 원판(핀 구멍 반지름 20)", count=1,
         make=lambda: CM.layers([(disc_plan(), 0, T)]), probe=None),
    dict(file="354-endless-groove-crosshead.stl", label="끝없는 홈 십자머리", count=1,
         make=lambda: CM.layers([(head_floor(), 0, FLOOR), (head_groove_layer(), FLOOR, TH)]), probe=[(0, _mark_y())]),
]


def pin_world(th):
    return (C_R * math.cos(th), C_R * math.sin(th))


def head_at(y, g=None):
    return mv(head_groove_layer() if g is None else g, 0, y)


def _ov(y, pin):
    return pin.intersection(head_at(y)).area


def _limit(th, sgn, span=6.0):
    """설계 높이에서 sgn 쪽으로 핀에 걸릴 때까지 갈 수 있는 거리(헐거움)"""
    pin = Point(*pin_world(th)).buffer(PIN_R, 32)
    y0 = Y_of(th)
    if _ov(y0, pin) > 1e-6:
        return None
    # 조금씩 밀어 처음 닿는 곳을 찾는다(멀리 떨어진 다른 길로 건너뛰지 않게)
    lo, hi, step = 0.0, None, 0.05
    while lo < span:
        if _ov(y0 + sgn * (lo + step), pin) > 1e-6:
            hi = lo + step
            break
        lo += step
    if hi is None:
        return span
    for _ in range(16):
        m = (lo + hi) / 2
        if _ov(y0 + sgn * m, pin) > 1e-6:
            hi = m
        else:
            lo = m
    return lo


def _pressure(th, d=1e-4):
    """밀리는 각: 홈 법선과 십자머리가 움직이는 방향(세로) 사이"""
    x0, y0 = G_of(th - d)
    x1, y1 = G_of(th + d)
    tx, ty = x1 - x0, y1 - y0
    tl = math.hypot(tx, ty)
    nx, ny = -ty / tl, tx / tl
    return math.degrees(math.acos(min(1.0, abs(ny))))


def touching_merge():
    """책 그림대로 맞닿는 8자(오르내림 2c)일 때: (섬이 가장 넓은 곳 폭, 두 길이 아예 겹치는 가운데 가로 반폭)"""
    ymax_b = C_R
    slope = ymax_b / (math.pi / 2 - DELTA / 2)
    kq = slope / (2 * DELTA)
    best, merged = 0.0, 0.0
    for i in range(1, 900):
        e = math.radians(i * 0.1)
        th = math.pi / 2 - e
        Y = (-kq * e ** 2 + ymax_b) if e < DELTA else slope * th
        y = C_R * math.sin(th) - Y          # 위 길 높이(아래 길은 거울) → 같은 x 에서 두 길 사이 2y
        best = max(best, 2 * y - 2 * GW)
        if 2 * y < 2 * GW and merged >= 0 and C_R * math.cos(th) < C_R / 2:
            merged = C_R * math.cos(th)       # 가운데에서 바깥으로: 두 길이 처음 갈라질 때까지
        elif merged > 0:
            merged = -merged
    merged = abs(merged)
    return best, merged


GUIDE = dict(
    principle="십자머리에 판 끝없는 홈을 크랭크 핀이 한 바퀴 돌아요. 홈은 핀이 지나는 자리마다 십자머리를 알맞은 높이로 밀도록 굽혀 놓아서, "
              "십자머리가 오르는 동안·내리는 동안 같은 빠르기로 움직여요(맨 위·아래에서만 잠깐 돌아섬). 곧은 홈(146번)이면 가운데에서 빠르고 끝에서 느려요.",
    lego=[("beam9", 1, "뒤 받침"), ("axle3", 1, "원판 축"), ("axle4", 2, "안내 축"), ("pin", 1, "크랭크 핀"),
          ("bush", 2), ("half_bush", 2), ("gear12", 1, "손잡이")],
    steps=[
        "9칸 빔(검정)을 가로로 놓아요. 5번 구멍이 원판 축, 1번·9번 구멍이 안내 축 자리예요.",
        "크랭크 원판의 둥근 구멍에 핀(검정)을 앞으로 나오게 꽂아요. 3칸 축(노랑)을 뒤에서 12이 기어(손잡이) → 빔 5번 구멍 → 원판 순서로 꿰어요. 축 끝이 원판 앞면보다 나오지 않게 해요.",
        "4칸 축(검정) 두 개를 빔 1번·9번 구멍에 꽂고 앞에 부시(연회색)를 하나씩 끼워요.",
        "십자머리를 홈이 뒤(원판 쪽)를 보게 들고, 양옆 긴 구멍을 두 안내 축에 끼우면서 원판의 핀을 홈에 넣어요. 안내 축 앞 끝에 반 부시(노랑)로 막아요.",
        "빔을 세워 십자머리가 위아래로 움직이게 하고, 손잡이를 고르게 돌리며 위 막대 끝이 같은 빠르기로 오르내리는지 봐요.",
    ],
    ask=["핀이 홈의 오른쪽 고리를 지날 때와 왼쪽 고리를 지날 때 십자머리는 각각 어느 쪽으로 움직일까요?",
         "146번(곧은 홈 요크)과 견주어, 원판을 30° 씩 돌릴 때마다 막대가 움직이는 거리는 어떻게 다를까요?"],
    note="원판은 바닥에 눕혀, 십자머리는 바닥판이 프린터 바닥에 오고 홈이 위로 열리게 눕혀 뽑아요. 지지대가 필요 없어요. 가운데 두 섬이 가늘어서 바닥판과 잘 붙었는지 봐요. 핀이 고리 끝(행정 한가운데)을 지날 때는 홈 벽이 십자머리가 가는 방향과 거의 나란해 잘 밀지 못해서, 십자머리가 2~3 mm 쯤 늦었다가 따라잡을 수 있어요.",
    simplify=[f"책 그림은 두 고리가 가운데에서 맞닿는 8자예요. 레고 핀 굵기로 그대로 만들면 가운데 가로 ±{touching_merge()[1]:.0f} mm 에서 두 길이 겹쳐 핀이 엉뚱한 길로 들어갈 수 있고, 섬도 {touching_merge()[0]:.1f} mm 로 너무 가늘어요. "
              f"그래서 오르내림을 {2 * C_R:.0f} 대신 {2 * YMAX:.0f} mm 로 줄여 두 고리 사이에 벽을 남겼어요(길이 하나뿐인 땅콩 모양 고리).",
              "책은 원판이 앞, 십자머리가 뒤이고 원판 축을 앞 기둥이 받쳐요. 레고에서는 원판을 뒤, 십자머리를 앞에 두고 축을 뒤 받침 빔이 받쳐요.",
              "책의 위·아래 막대 안내 대신 십자머리 양옆 긴 구멍이 고정 축 두 개에 끼어 위아래로만 움직여요. 막대는 짧은 위 막대로 줄였어요.",
              "맨 위·아래 ±10° 는 책(설계표)처럼 둥글게 돌아서요. 뾰족하게 꺾으면 핀이 홈 벽에서 떨어져요."],
)


def check():
    gr = groove()
    out_max, gap_lo = 0.0, 9e9
    ax_out = 0.0
    for i in range(0, 360, 2):
        th = math.radians(i)
        y = Y_of(th)
        g = mv(gr, 0, y)
        q = Point(*pin_world(th))
        out_max = max(out_max, q.buffer(PIN_R, 32).difference(g).area)
        gap_lo = min(gap_lo, g.boundary.distance(q) - PIN_R)
        sl = mv(guide_slots(), 0, y)
        for x in (-GX, GX):
            ax_out = max(ax_out, Point(x, 0).buffer(2.4, 32).difference(sl).area)
    # 같은 빠르기: 둥글림 밖 구간에서 1° 마다 움직인 거리
    mid = [abs(Y_of(math.radians(i + 1)) - Y_of(math.radians(i))) for i in range(-80, 80)]
    sine = [abs(YMAX * (math.sin(math.radians(i + 1)) - math.sin(math.radians(i)))) for i in range(-80, 80)]
    # 무게로 얹힌 높이(세로로 세움): 설계 높이에서 아래로 핀에 걸릴 때까지
    downs = [(i, _limit(math.radians(i), -1)) for i in range(0, 360, 2)]
    yg = [Y_of(math.radians(i)) - d for i, d in downs]
    sag_big = [i for i, d in downs if d > 0.6]
    sag_far = max([min(abs((i + 180) % 360 - 180), abs(i % 360 - 180)) for i in sag_big] or [0])
    g15 = [Y_of(math.radians(a)) - _limit(math.radians(a), -1) for a in range(-75, 76, 15)]
    st = [g15[k + 1] - g15[k] for k in range(len(g15) - 1)]
    nom = SLOPE * math.radians(15)
    s15 = [YMAX * (math.sin(math.radians(a + 15)) - math.sin(math.radians(a))) for a in range(-75, 75, 15)]
    good = sum(1 for v in st if abs(v - nom) <= 0.1 * nom)
    pres = [(i, _pressure(math.radians(i))) for i in range(0, 360, 1)]
    big = [i for i, a in pres if a > 60]
    tip_far = max([min(abs((i + 180) % 360 - 180), abs((i % 360) - 180)) for i in big] or [0])
    waist = 2 * H_GAP - 2 * GW
    gl = head_groove_layer()
    isl = [p for p in polys(gl) if p.distance(Point(0, 0)) < 1.0 or p.contains(Point(C_R * 0.6, 0)) or p.contains(Point(-C_R * 0.6, 0))]
    isl_thin = sum(thin_area(p) for p in isl)
    isl_w = min(2 * (C_R * math.sin(math.radians(a)) - Y_of(math.radians(a))) - 2 * GW for a in range(25, 70))
    mx, mdeg = touching_merge()
    return [
        ("핀이 늘 홈 안(한 바퀴, 2° 마다) / 틈", out_max < 1e-4 and gap_lo >= 0.2, f"홈 밖 넓이 {out_max:.5f} mm², 틈 최소 {gap_lo:.3f} mm"),
        ("같은 빠르기(둥글림 밖, 원판 1° 마다)", max(mid) - min(mid) < 1e-6, f"{min(mid):.4f}~{max(mid):.4f} mm/° (곧은 홈이면 {min(sine):.3f}~{max(sine):.3f})"),
        ("오르내림", abs(2 * YMAX - (max(yg) - min(yg))) < 0.6, f"설계 {2 * YMAX:.1f} mm, 무게로 얹혀 {max(yg) - min(yg):.2f} mm"),
        ("세워 두면(무게로 핀에 얹힘) 원판 15° 마다 오른 거리", good >= 7 and max(st) - min(st) < max(s15) - min(s15),
         f"{' · '.join(f'{v:.2f}' for v in st)} mm — 설계 {nom:.2f}, 곧은 홈이면 {min(s15):.2f}~{max(s15):.2f}"),
        ("행정 가운데에서 처짐(핀이 고리 끝: 홈 벽이 세로라 거의 못 밂)", sag_far <= 15,
         f"최대 {max(d for _, d in downs):.2f} mm, 0.6 mm 넘는 곳은 고리 끝에서 원판 {sag_far}° 안뿐"),
        ("갈림길 없음: 두 고리 사이 가운데 벽", waist >= 2.0, f"벽 폭 {waist:.2f} mm — 홈이 한 줄짜리 고리"),
        ("(비교) 책대로 맞닿는 8자(오르내림 40)였다면", True, f"섬이 가장 넓은 곳도 {mx:.2f} mm(2 mm 미만), 가운데 가로 ±{mdeg:.1f} mm 는 두 길이 겹쳐 갈림길이 생김"),
        ("밀리는 각 60° 넘는 곳(고리 끝 = 행정 가운데)", tip_far <= 30, f"원판 각 {len(big)}° 동안(고리 끝에서 {tip_far}° 안, 최대 {max(a for _, a in pres):.0f}°)"),
        ("살 두께: 섬 가장 넓은 곳 / 2 mm 보다 얇은 넓이", isl_w >= 2.0, f"{isl_w:.2f} mm / {isl_thin:.1f} mm²(섬 끝 뾰족한 곳)"),
        ("안내 축이 늘 긴 구멍 안", ax_out < 1e-4, f"밖 넓이 {ax_out:.5f} mm²"),
        ("살 두께: 십자머리 구멍 둘레 / 원판", min_wall(head_floor()) >= 2.0 and min_wall(disc_plan()) >= 2.0,
         f"{min_wall(head_floor()):.2f} / {min_wall(disc_plan()):.2f} mm"),
        ("홈 ~ 안내 긴 구멍 사이 벽", GX - AX_HW - (C_R + GW) >= 2.0, f"{GX - AX_HW - (C_R + GW):.2f} mm"),
        ("원판 ~ 안내 축의 부시", GX - DISC_R - 3.6 >= 0.5, f"{GX - DISC_R - 3.6:.2f} mm"),
    ]


def _scene(f, deg, title):
    th = math.radians(deg)
    y = Y_of(th)
    g, pts = beam(9, -GX, 0)
    f.lego(g, "beam9", 0.5, 0.9, dash="4 2")
    hole_numbers(f, pts, dy=-6.2)
    f.printed(rot(disc_plan(), deg, 0, 0), 0.5, "hp2")
    f.pin(*pin_world(th))
    f.path(head_at(y, head_outline()), LC.PRINT_FILL, "none", 0, 0.2)
    f.printed(head_at(y), 0.45)
    f.polyline([(px, py + y) for px, py in centerline(720)], C["red"], 0.8, dash="3 2", close=True)
    f.axle(0, 0, deg, key="axle3")
    for x in (-GX, GX):
        f.axle(x, 0, 0, key="axle4")
    X, _ = f.xy(0, 0)
    f.text(X, f.oy + f.s * 34, title, "t", px=True)


def draw():
    out = []
    f = Fig(820, 500)
    f.text(20, 32, "354 끝없는 홈 십자머리 1개 + 크랭크 원판 1개 뽑기", "h", "start", px=True)
    f.at(250, 230, 4.0)
    f.printed(head_floor(), 0.3)
    f.printed(head_groove_layer())
    f.polyline(centerline(720), C["red"], 0.9, dash="4 3", close=True)
    f.label(C_R * 0.55, 0, 16, 34, "오를 때 지나는 고리", "start")
    f.label(-C_R * 0.55, 0, -16, 34, "내릴 때 지나는 고리", "end")
    f.label(0, H_GAP - GW - 0.5, 4, -30, f"가운데 벽(폭 {2 * H_GAP - 2 * GW:.1f}) — 두 고리가 갈리지 않음", "start")
    f.label(GX, 6, GX + 9, 12, "안내 축 긴 구멍", "start")
    f.at(670, 200, 3.4)
    f.printed(disc_plan())
    cross_mark(f, 0, 0)
    round_mark(f, C_R, 0)
    f.text(0, -DISC_R - 5, f"원판 지름 {2 * DISC_R:.0f}, 핀 구멍 반지름 {C_R:.0f}", "s")
    notes(f, 410, [f"십자머리 두께 {TH}(바닥 {FLOOR} + 홈 깊이 {DEPTH}). 홈 폭 {2 * GW:.1f}. 홈 가운데 선 = 핀 자리 − 그때의 십자머리 높이(빨간 점선).",
                   f"십자머리 높이는 원판 각에 고르게 비례(1° 에 {SLOPE * math.pi / 180:.3f} mm), 맨 위·아래 ±10° 만 둥글게. 오르내림 {2 * YMAX:.0f} mm.",
                   "책의 8자는 가운데에서 두 길이 맞닿아 핀이 길을 잘못 들 수 있어, 가운데에 벽을 남겼다(오르내림을 40 → 32 mm).",
                   "뽑기: 바닥판이 프린터 바닥, 홈이 위. 끼울 때는 뒤집어 홈이 원판 쪽을 보게 한다."], x=20)
    out.append(f.save("354-parts.svg", "354 끝없는 홈 십자머리와 크랭크 원판 부품 그림"))

    f = Fig(880, 640)
    f.text(20, 32, "354 조립 — 앞에서 본 모습(십자머리는 비쳐 보이게, 빨간 점선 = 홈 가운데 선)", "h", "start", px=True)
    f.at(225, 250, 3.0)
    _scene(f, 45, "원판 45°: 오르는 중(오른쪽 고리)")
    f.label(-GX, 0, -GX - 4, -24, "1번 구멍: 안내 축", "end")
    f.label(0, 0, 10, -24, "5번 구멍: 원판 축", "start")
    f.at(645, 250, 3.0)
    _scene(f, 200, "원판 200°: 내리는 중(왼쪽 고리)")
    f.label(*pin_world(math.radians(200)), -30, 30, "원판의 핀(검정)", "end")
    f.line(GX + 10, -YMAX, GX + 10, YMAX, "arr", True, True)
    f.text(GX + 12, 0, f"{2 * YMAX:.0f} mm", "s", "start")
    y = notes(f, 430, [
        "층(뒤 → 앞): 12이 기어 손잡이 → 9칸 빔 → 크랭크 원판(핀이 앞으로)·안내 축의 부시 → 십자머리(홈이 뒤) → 반 부시.",
        "5번 구멍: 3칸 축(손잡이·빔·원판). 1번·9번 구멍: 4칸 축(빔·부시·십자머리 긴 구멍·반 부시). 빔을 세워 십자머리가 위아래로 가게 한다.",
        f"원판을 고르게 돌리면 십자머리는 오를 때·내릴 때 모두 1° 에 {SLOPE * math.pi / 180:.3f} mm 씩 같은 빠르기로 움직인다.",
    ])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "끝없는 홈 십자머리", "1개", head_groove_layer()), ("print", "크랭크 원판", "1개", disc_plan())])
    out.append(f.save("354-assembly.svg", "354 끝없는 홈 십자머리 조립 그림"))
    return out
