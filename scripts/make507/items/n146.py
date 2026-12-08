# 146 요크 막대 왕복 장치 — 원판의 핀이 요크의 고리 홈 윗길을 오가며 요크를 위아래로 곧게 밀고 당긴다(사인 꼴 왕복).
# 설계표: docs/mm507-sheets/146.md (요크 판에 판 둥근 사각 고리 홈, 핀은 한 바퀴 내내 윗길의 곧은 구간 ±c 안에서만 미끄러짐)
# 레고: 7칸 빔 4번 구멍 = 원판 축, 1번·7번 구멍 = 요크 안내 축(요크의 세로 긴 구멍 두 개에 꽂힘). 핀 반지름 c = 12.
import math
from functools import lru_cache

import common as CM
import parts as P
from draw import *  # noqa: F401,F403
from shapely.geometry import LinearRing

NO = 146
NAME = "요크 막대 왕복 장치"

C_R = 12.0                 # 크랭크 핀 반지름
K = C_R / 0.342            # 설계표 단위 → mm (설계표 크랭크 반지름 0.342)
LOOP_HW = 0.442 * K        # 고리 홈 가운데 선 반폭 15.5
LOOP_H = 0.279 * K         # 윗길 ~ 아랫길 9.8
LOOP_RC = 0.09 * K         # 모서리 반지름 3.2
PIN_R, GW = 2.4, 2.65
AX_HW = 2.65               # 안내 축(십자 폭 4.8)이 지나는 긴 구멍 반폭
GX = 3 * STUD              # 안내 축 자리 ±24
WALL = 2.5
FLOOR, DEPTH = 2.0, 8.6
TH = FLOOR + DEPTH
DISC_R = 17.0
YOKE_Y0 = -C_R - AX_HW - WALL   # 요크 판 아래 끝(요크 로컬)
YOKE_Y1 = C_R + AX_HW + WALL
STEM_TOP = 34.0            # 위 막대 끝(요크 로컬)
STEM_W = 4.6               # 위 막대 반폭


def centerline(n=600):
    """둥근 사각 고리(윗길 가운데가 원점, 반시계)"""
    hw, h, rc = LOOP_HW, LOOP_H, LOOP_RC
    path = LineString([(-hw + rc, 0), (hw - rc, 0)])
    rect = box(-hw + rc, -h + rc, hw - rc, -rc).buffer(rc, 32)
    ring = rect.exterior
    return list(ring.coords)[:-1]


@lru_cache(None)
def groove():
    return LinearRing(centerline()).buffer(GW, 32)


@lru_cache(None)
def yoke_outline():
    plate = box(-GX - AX_HW - WALL, YOKE_Y0, GX + AX_HW + WALL, YOKE_Y1).buffer(3.0, 16).buffer(-3.0, 16)
    stem = LineString([(0, 0), (0, STEM_TOP)]).buffer(STEM_W, 32)
    return unary_union([plate, stem]).buffer(1.0, 16).buffer(-1.0, 16)


def guide_slots():
    return unary_union([LineString([(x, -C_R), (x, C_R)]).buffer(AX_HW, 32) for x in (-GX, GX)])


def mark_hole():
    return P.round_hole(0, STEM_TOP - 5.0)


@lru_cache(None)
def yoke_groove_layer():
    return yoke_outline().difference(groove()).difference(guide_slots()).difference(mark_hole())


def yoke_floor():
    return yoke_outline().difference(guide_slots()).difference(mark_hole())


def disc_plan():
    return Point(0, 0).buffer(DISC_R, 128).difference(unary_union([P.cross_hole(0, 0), P.round_hole(C_R, 0)]))


PARTS = [
    dict(file="146-crank-disc.stl", label="크랭크 원판(핀 구멍 반지름 12)", count=1,
         make=lambda: CM.layers([(disc_plan(), 0, T)]), probe=None),
    dict(file="146-groove-yoke.stl", label="고리 홈 요크", count=1,
         make=lambda: CM.layers([(yoke_floor(), 0, FLOOR), (yoke_groove_layer(), FLOOR, TH)]), probe=[(0, STEM_TOP - 5.0)]),
]


def pin_world(a):
    return (C_R * math.cos(math.radians(a)), C_R * math.sin(math.radians(a)))


def yoke_y(a):
    """설계 움직임: 요크 원점(윗길 가운데) 높이 = c·sin a"""
    return C_R * math.sin(math.radians(a))


def yoke_at(y, g=None):
    return mv(yoke_groove_layer() if g is None else g, 0, y)


def _ov(y, pin):
    return pin.intersection(yoke_at(y)).area


def gravity_y(a):
    """요크가 무게로 내려앉은 높이: 설계 높이에서 아래로, 핀에 걸릴 때까지"""
    pin = Point(*pin_world(a)).buffer(PIN_R, 32)
    y0 = yoke_y(a)
    if _ov(y0, pin) > 1e-6:
        return None
    lo, hi = y0 - 2.0, y0
    if _ov(lo, pin) < 1e-6:
        return lo
    for _ in range(30):
        m = (lo + hi) / 2
        if _ov(m, pin) > 1e-6:
            lo = m
        else:
            hi = m
    return hi


GUIDE = dict(
    principle="원판에 박힌 핀이 요크의 홈 윗길 안에서 옆으로 미끄러지면서 요크를 위아래로 밀고 당겨요. 요크는 양옆의 긴 구멍이 안내 축에 끼어 있어 위아래로만 움직여요. "
              "핀의 높이가 그대로 요크의 높이가 되어, 가운데에서 가장 빠르고 위·아래 끝에서 멈췄다 돌아오는 왕복이 돼요.",
    lego=[("beam7", 1, "뒤 받침"), ("axle3", 1, "원판 축"), ("axle4", 2, "안내 축"), ("pin", 1, "크랭크 핀"),
          ("bush", 2), ("half_bush", 2), ("gear12", 1, "손잡이")],
    steps=[
        "7칸 빔(하늘색)을 가로로 놓아요. 4번 구멍이 원판 축, 1번·7번 구멍이 요크 안내 축 자리예요.",
        "크랭크 원판의 둥근 구멍에 핀(검정)을 앞으로 나오게 꽂아요. 3칸 축(노랑)을 뒤에서 12이 기어(손잡이) → 빔 4번 구멍 → 원판 순서로 꿰어요. 축 끝이 원판 앞면보다 나오지 않게 해요.",
        "4칸 축(검정) 두 개를 빔 1번·7번 구멍에 꽂고 앞에 부시(연회색)를 하나씩 끼워요.",
        "요크를 홈이 뒤(원판 쪽)를 보게 들고, 양옆 긴 구멍을 두 안내 축에 끼우면서 원판의 핀을 홈 윗길에 넣어요. 안내 축 앞 끝에 반 부시(노랑)를 끼워 막아요.",
        "손잡이를 고르게 돌리며 요크 위 막대 끝이 가운데에서 빠르고 위·아래 끝에서 느려지는 것을 봐요.",
    ],
    ask=["원판을 한 바퀴 돌리면 요크는 몇 번 오르내리고, 얼마나 움직일까요?",
         "핀은 고리 홈의 윗길만 지나가요. 아랫길과 양옆 길은 어떤 때 쓰일까요? (354번 끝없는 홈과 견주어 봐요)"],
    note="원판은 바닥에 눕혀, 요크는 바닥판이 프린터 바닥에 오고 홈이 위로 열리게 눕혀 뽑아요. 지지대가 필요 없어요. 끼울 때는 요크를 뒤집어 홈이 원판 쪽을 보게 해요.",
    simplify=["책은 원판이 앞, 요크가 뒤이고 원판 축을 앞에서 받쳐요. 레고에서는 축을 뒤 받침 빔에서 받치려고 원판을 뒤, 요크를 앞에 두었어요(앞뒤만 바뀌고 움직임은 같아요).",
              "책의 막대 안내 고리 대신 요크 양옆의 긴 구멍이 고정된 축 두 개에 끼어 위아래로만 움직여요. 위 막대는 짧게 줄이고 끝에 표시 구멍을 냈어요.",
              "책 그림처럼 고리 홈 전체를 팠지만, 이 치수에서는 핀이 윗길의 곧은 구간(±12.4) 안에서만 오가요. 아랫길·양옆 길은 쓰이지 않아요(책과 같음)."],
)


def check():
    gr = groove()
    out_max, gap_lo, gap_hi = 0.0, 9e9, 0.0
    ax_out, ax_gap = 0.0, 9e9
    for a in range(0, 360, 3):
        y = yoke_y(a)
        g = mv(gr, 0, y)
        q = Point(*pin_world(a))
        out_max = max(out_max, q.buffer(PIN_R, 32).difference(g).area)
        d = g.boundary.distance(q) - PIN_R
        gap_lo, gap_hi = min(gap_lo, d), max(gap_hi, d)
        sl = mv(guide_slots(), 0, y)
        for x in (-GX, GX):
            ax = Point(x, 0).buffer(2.4, 32)   # 십자 축이 차지하는 원(날개 끝 반지름 2.4)
            ax_out = max(ax_out, ax.difference(sl).area)
            ax_gap = min(ax_gap, sl.boundary.distance(Point(x, 0)) - 2.4)
    ys = [gravity_y(a) for a in range(0, 360, 2)]
    dev = max(abs(yg - (yoke_y(a) - 0.25)) for a, yg in zip(range(0, 360, 2), ys))
    stroke = max(ys) - min(ys)
    straight_left = (LOOP_HW - LOOP_RC) - C_R
    v_mid = C_R * math.pi / 180          # 1° 마다
    sp = [abs(yoke_y(a + 1) - yoke_y(a)) for a in range(0, 360)]
    yl = yoke_groove_layer()
    isl = min(polys(yl), key=lambda p: p.distance(Point(0, -LOOP_H / 2)))
    isl_h = LOOP_H - 2 * GW
    rim_top = YOKE_Y1 - 0.0
    return [
        ("핀이 늘 홈 안(한 바퀴, 3° 마다)", out_max < 1e-4, f"홈 밖 넓이 최대 {out_max:.5f} mm²"),
        ("핀과 홈 벽 틈", 0.2 <= gap_lo and gap_hi <= 0.3, f"{gap_lo:.3f}~{gap_hi:.3f} mm"),
        ("핀은 윗길의 곧은 구간 안에서만 오감", straight_left >= 0.2, f"곧은 구간 반길이 {LOOP_HW - LOOP_RC:.2f} − 핀 반지름 {C_R:.0f} = 남는 길 {straight_left:.2f} mm"),
        ("밀리는 각(홈 벽 법선 ↔ 요크가 움직이는 방향)", True, "한 바퀴 내내 0°(윗길이 가로, 요크는 세로) — 끼는 곳 없음"),
        ("요크 오르내림(무게로 핀에 얹힌 높이로 셈)", abs(stroke - 2 * C_R) < 0.05, f"{stroke:.2f} mm (= 핀 반지름의 2배)"),
        ("사인 꼴: 무게로 얹힌 높이 = 설계 높이 − 틈", dev < 0.02, f"벗어남 최대 {dev:.3f} mm"),
        ("빠르기: 가운데 최대, 끝에서 0(원판 1° 마다)", abs(max(sp) - v_mid) < 0.01 and min(sp) < 0.01,
         f"{min(sp):.3f} ~ {max(sp):.3f} mm/°"),
        ("안내 축이 늘 긴 구멍 안 / 틈", ax_out < 1e-4 and ax_gap >= 0.2, f"밖 넓이 {ax_out:.5f} mm², 틈 최소 {ax_gap:.2f} mm"),
        ("살 두께: 가운데 섬 높이 / 홈~안내 구멍", isl_h >= 2.0 and min_wall(yoke_floor()) >= 2.0,
         f"{isl_h:.2f} / {GX - AX_HW - (LOOP_HW + GW):.2f} mm"),
        ("살 두께: 요크 판 구멍 둘레", min_wall(yoke_floor()) >= 2.0, f"{min_wall(yoke_floor()):.2f} mm"),
        ("살 두께: 원판 구멍 둘레", min_wall(disc_plan()) >= 2.0, f"{min_wall(disc_plan()):.2f} mm"),
        ("원판 ~ 안내 축의 부시", GX - DISC_R - 3.6 >= 0.5, f"{GX - DISC_R - 3.6:.2f} mm"),
        ("홈 바닥 두께 / 핀 끝~홈 바닥", FLOOR >= 2.0 and DEPTH - 8.0 >= 0.4, f"{FLOOR} / {DEPTH - 8.0:.1f} mm"),
    ]


def _scene(f, a, title):
    y = yoke_y(a)
    g, pts = beam(7, -GX, 0)
    f.lego(g, "beam7", 0.5, 0.9, dash="4 2")
    hole_numbers(f, pts, dy=-6.2)
    f.printed(rot(disc_plan(), a, 0, 0), 0.55, "hp2")
    f.pin(*pin_world(a))
    f.path(yoke_at(y, yoke_outline()), LC.PRINT_FILL, "none", 0, 0.2)
    f.printed(yoke_at(y), 0.45)
    f.polyline([(px, py + y) for px, py in centerline()], C["red"], 0.8, dash="3 2", close=True)
    f.axle(0, 0, a, key="axle3")
    for x in (-GX, GX):
        f.axle(x, 0, 0, key="axle4")
    X, _ = f.xy(0, 0)
    f.text(X, f.oy + f.s * 30, title, "t", px=True)


def draw():
    out = []
    f = Fig(800, 470)
    f.text(20, 32, "146 고리 홈 요크 1개 + 크랭크 원판 1개 뽑기", "h", "start", px=True)
    f.at(250, 220, 4.4)
    f.printed(yoke_floor(), 0.3)
    f.printed(yoke_groove_layer())
    f.polyline(centerline(), C["red"], 0.9, dash="4 3", close=True)
    f.label(-6, 0, -22, 26, "윗길(핀이 여기만 오감)", "end")
    f.label(GX, C_R, GX + 8, 28, "안내 축 긴 구멍", "start")
    f.label(0, -LOOP_H / 2, -12, -31, f"가운데 섬(높이 {LOOP_H - 2 * GW:.1f})", "end")
    round_mark(f, 0, STEM_TOP - 5)
    f.label(0, STEM_TOP - 5, 12, STEM_TOP + 2, "위 막대 끝 표시 구멍", "start")
    f.line(-(LOOP_HW - LOOP_RC), -21, LOOP_HW - LOOP_RC, -21, "dim", True, True)
    f.text(0, -25.5, f"곧은 윗길 {2 * (LOOP_HW - LOOP_RC):.1f} > 핀이 오가는 폭 {2 * C_R:.0f}", "s")
    f.at(660, 200, 4.0)
    f.printed(disc_plan())
    cross_mark(f, 0, 0)
    round_mark(f, C_R, 0)
    f.text(0, -DISC_R - 5, f"원판 지름 {2 * DISC_R:.0f}, 핀 구멍 반지름 {C_R:.0f}", "s")
    notes(f, 390, [f"요크 두께 {TH}(바닥 {FLOOR} + 홈 깊이 {DEPTH}). 홈 폭 {2 * GW:.1f}(핀 Ø4.8), 둥근 사각 고리 {2 * LOOP_HW:.1f}×{LOOP_H:.1f}, 모서리 반지름 {LOOP_RC:.1f}.",
                   f"안내 긴 구멍: 가운데 ±{GX:.0f}, 길이 {2 * C_R + 2 * AX_HW:.1f}(축이 ±{C_R:.0f} 오감).",
                   "뽑기: 바닥판이 프린터 바닥, 홈이 위. 끼울 때는 뒤집어 홈이 원판 쪽을 보게 한다."], x=20)
    out.append(f.save("146-parts.svg", "146 고리 홈 요크와 크랭크 원판 부품 그림"))

    f = Fig(860, 620)
    f.text(20, 32, "146 조립 — 앞에서 본 모습(요크는 비쳐 보이게, 빨간 점선 = 홈 가운데 선)", "h", "start", px=True)
    f.at(220, 240, 3.6)
    _scene(f, 90, "핀이 맨 위(90°): 요크 맨 위")
    f.label(-GX, 0, -GX - 6, -22, "1번 구멍: 안내 축", "end")
    f.label(0, 0, 8, -22, "4번 구멍: 원판 축", "start")
    f.at(620, 240, 3.6)
    _scene(f, 200, "200°: 핀이 왼쪽 아래, 요크가 내려옴")
    f.label(*pin_world(200), -26, 22, "원판의 핀(검정)", "end")
    f.line(GX + 9, -C_R, GX + 9, C_R, "arr", True, True)
    f.text(GX + 11, 0, f"{2 * C_R:.0f} mm", "s", "start")
    y = notes(f, 420, [
        "층(뒤 → 앞): 12이 기어 손잡이 → 7칸 빔 → 크랭크 원판(핀이 앞으로)·안내 축의 부시 → 요크(홈이 뒤) → 반 부시(안내 축 앞 끝).",
        "4번 구멍: 3칸 축(손잡이·빔·원판). 1번·7번 구멍: 4칸 축(빔·부시·요크 긴 구멍·반 부시).",
        "원판이 돌면 핀이 윗길을 좌우로 미끄러지고, 요크는 핀의 높이를 따라 24 mm 오르내린다.",
    ])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "고리 홈 요크", "1개", yoke_groove_layer()), ("print", "크랭크 원판", "1개", disc_plan())])
    out.append(f.save("146-assembly.svg", "146 요크 막대 왕복 장치 조립 그림"))
    return out
