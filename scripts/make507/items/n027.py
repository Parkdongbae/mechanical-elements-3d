# 027 다중 기어 — 롤러 3개 달린 작은 삼각 판(구동)이 큰 바퀴 살 6개의 홈(지름 3줄) 속을 굴러, 큰 바퀴를 같은 방향·절반 빠르기로 고르게 돌린다.
# 설계표: docs/mm507-sheets/027.md 의 「검증 후 수정」(카르단 직선 운동): 작은 판의 축은 큰 바퀴 중심에서 롤러 원 반지름 a 만큼 떨어져 있고,
# 그러면 롤러 원이 큰 바퀴 중심을 지나 롤러 k 는 늘 큰 바퀴 각 θ/2 + k·60° 의 지름(홈) 위에 있다 → 큰 바퀴 = θ/2(같은 방향, 일정).
# 여기서는 a = 16(2칸). 롤러 = 상자의 마찰 없는 핀(작은 판 구멍에서 돌며 홈 벽을 따라 구름).
# 받침: 7×11 틀(뒤, 긴 변을 아래로 세움) 윗변 6번 = 큰 바퀴 축, 앞 11칸 빔(틀 양옆 4번째 구멍 높이에 8칸 축 두 개 + 부시로 띄움) 6번 = 작은 판 축.
# 큰 바퀴 축은 뒤에서만 들어와 바퀴 뒤층에서 끝난다(롤러가 큰 바퀴 한가운데를 지나가므로). 작은 판 축은 앞 빔이 받친다.
import math
from functools import lru_cache

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 27
NAME = "다중 기어"

A = 2 * STUD                 # 16: 두 축 사이 = 롤러 원 반지름
PIN_R = 2.4                  # 레고 핀(롤러) 반지름
SW = 5.5                     # 홈 폭(롤러 4.8 + 0.7)
SPOKE = 2.2                  # 홈 양옆 살 두께
R_SLOT = 2 * A + SW / 2      # 홈 끝(반원) 바깥 34.75
RIM = 2.5
R = R_SLOT + RIM             # 큰 바퀴 반지름 37.25
T_BACK, T_SLOT = 9.0, 7.8    # 뒤층(막힌 십자 구멍), 홈 층
HOLE_TOP = 8.0               # 십자 구멍 깊이(뒤층 바닥에서) — 위 1 mm 는 막힘
R_PLATE_TIP = A + P.PIN_D / 2 + 2.1   # 작은 판 끝 반지름
T_PLATE = 7.8

# 자리(틀 왼쪽 아래 구멍이 (0,0), 윗변 y = 48)
W_XY = (5 * STUD, 6 * STUD)          # 큰 바퀴: 윗변 6번
D_XY = (5 * STUD, 4 * STUD)          # 작은 판: 앞 빔 6번 (y = 32)
STAND = [(0.0, 4 * STUD), (10 * STUD, 4 * STUD)]   # 띄움 축: 틀 왼변·오른변 아래에서 5번째 구멍 = 앞 빔 1번·11번
BUSH_R = 3.6

# 앞뒤 자리(틀 뒷면 z = 0)
Z_WHEEL = T + 0.6                    # 큰 바퀴 뒷면 8.4
Z_PLATE = Z_WHEEL + T_BACK + T_SLOT + 0.8     # 작은 판 뒷면 26.0
Z_BEAM = T + 3 * STUD + STUD / 2     # 앞 빔 뒷면 35.8 (부시 3 + 반 부시 1)


def _pol(r, a):
    return (r * math.cos(math.radians(a)), r * math.sin(math.radians(a)))


# ── 큰 바퀴 ──────────────────────────────────────────
@lru_cache(None)
def slots():
    """지름 3줄(홈 6개), 끝은 반원"""
    return unary_union([LineString([_pol(2 * A, 60 * j), _pol(2 * A, 60 * j + 180)]).buffer(SW / 2, 32) for j in range(3)])


@lru_cache(None)
def wedges():
    """살 사이 쐐기 구멍 6개(판화처럼)"""
    out = []
    band = unary_union([LineString([_pol(R, 60 * j), _pol(R, 60 * j + 180)]).buffer(SW / 2 + SPOKE, 32) for j in range(3)])
    ann = Point(0, 0).buffer(R - RIM, 180).difference(Point(0, 0).buffer(13.0, 90))
    for j in range(6):
        sec = Polygon([(0, 0), _pol(60, 60 * j), _pol(60, 60 * j + 30), _pol(60, 60 * j + 60)])
        out.append(ann.intersection(sec).difference(band).buffer(-0.8).buffer(0.8))
    return unary_union(out)


def back_plan():
    return Point(0, 0).buffer(R, 180).difference(wedges())


def slot_plan():
    return back_plan().difference(slots())


def _wheel():
    return CM.layers([(back_plan().difference(P.cross_hole()), 0, HOLE_TOP), (back_plan(), HOLE_TOP - 0.01, T_BACK),
                      (slot_plan(), T_BACK - 0.01, T_BACK + T_SLOT)])


# ── 작은 삼각 판 ─────────────────────────────────────
@lru_cache(None)
def plate_body():
    tips = [Point(*_pol(A, 90 + 120 * k)).buffer(R_PLATE_TIP - A, 64) for k in range(3)]
    hub = Point(0, 0).buffer(7.0, 64)
    arms = [LineString([(0, 0), _pol(A, 90 + 120 * k)]).buffer(5.0, 32) for k in range(3)]
    return unary_union(tips + arms + [hub])


def plate_plan():
    holes = [P.round_hole(*_pol(A, 90 + 120 * k)) for k in range(3)]
    return plate_body().difference(unary_union(holes + [P.cross_hole()]))


PARTS = [
    dict(file="027-slot-wheel.stl", label="큰 바퀴(살 6개에 홈, 뒤층에 막힌 십자 구멍)", count=1, make=_wheel, probe=[(0, 0), (1.8, 0), (0, 1.8), (-1.8, 0), (0, -1.8)]),
    dict(file="027-roller-plate.stl", label="작은 삼각 판(롤러 핀 구멍 3개)", count=1, make=lambda: CM.prism(plate_plan(), 0, T_PLATE), probe=None),
]

GUIDE = dict(
    principle="작은 삼각 판의 세 끝에 롤러(핀)가 있고, 롤러는 큰 바퀴 살의 홈 속에 들어가 있어요. 작은 판의 축이 큰 바퀴 중심에서 롤러 원 반지름만큼 떨어져 있어서, "
              "롤러가 지나는 원이 큰 바퀴 한가운데를 지나요. 그러면 롤러는 늘 큰 바퀴의 지름(홈)을 따라 곧게 오가고, 큰 바퀴는 같은 방향으로 꼭 절반 빠르기로 고르게 돌아요. "
              "톱니 대신 구르는 롤러가 홈 벽을 밀어서 미끄럼이 적어요.",
    lego=[("frame7x11", 1, "뒤판(긴 변을 아래로 세움)"), ("beam11", 1, "앞 빔"), ("axle8", 2, "띄움 축"), ("axle3", 1, "큰 바퀴 축"), ("axle5", 1, "작은 판 축"),
          ("pin_free", 3, "롤러"), ("bush", 10), ("half_bush", 2), ("gear12", 1, "손잡이")],
    steps=[
        "작은 삼각 판의 둥근 구멍 3개에 마찰 없는 핀(연회색)을 뒤로 나오게 꽂아요. 이 핀이 롤러예요(구멍 속에서 돌아요).",
        "7×11 틀(자홍)을 긴 변이 아래로 가게 세워요. 윗변 구멍을 왼쪽부터 1~11번이라고 해요. 3칸 축(노랑)을 뒤에서 부시 → 윗변 6번 → 큰 바퀴(홈이 앞) 순으로 꽂아요. 축 끝이 바퀴 뒤층 속에서 멈춰요.",
        "띄움 축 2개: 8칸 축(검정)을 뒤에서 부시 → 틀 왼변(오른변) 아래에서 5번째 구멍 → 부시 3개 + 반 부시 1개 순으로 꽂아요.",
        "5칸 축(연회색)에 작은 판을 끼우고, 롤러 3개를 큰 바퀴의 홈 3개에 넣어요. 그 위에 11칸 빔(자홍)을 1번·11번 구멍이 띄움 축에, 6번 구멍이 5칸 축에 끼게 덮어요.",
        "띄움 축 앞 끝에 부시, 5칸 축 앞에 부시와 12이 기어 손잡이를 끼우고 돌려 봐요(작은 판 축은 큰 바퀴 축보다 2칸 아래).",
    ],
    ask=["손잡이(작은 판)를 한 바퀴 돌리면 큰 바퀴는 얼마나, 어느 방향으로 돌까요? 큰 바퀴의 빨리 도는 때와 느린 때가 있나요?",
         "롤러 하나만 따라가 봐요. 큰 바퀴 위에서 롤러는 어떤 길을 지나가나요? 한가운데를 지날 때 그 롤러는 큰 바퀴를 밀고 있을까요?"],
    note="큰 바퀴는 뒤층(막힌 십자 구멍 쪽)을 바닥에 두고 뽑아요(위가 홈 층). 십자 구멍 위 1 mm 가 막혀 있어 축이 앞으로 나오지 않아요. 작은 판은 그대로 눕혀 뽑아요. 지지대는 필요 없어요.",
    common=[],
    simplify=["설계표의 「검증 후 수정」대로, 바깥에서 무는 제네바가 아니라 롤러 셋이 늘 홈 셋에 들어가 있는 2 : 1 구동으로 만들었어요(판화의 배치).",
              "롤러는 너트 달린 핀 대신 상자의 마찰 없는 핀이에요. 판 구멍 속에서 돌아 홈 벽을 따라 굴러요.",
              "작은 판 축은 큰 바퀴 앞을 지나야 해서(뒤쪽은 도는 큰 바퀴가 막음) 앞에 11칸 빔을 띄워 받쳤어요. 책에는 받침이 그려져 있지 않아요.",
              "손잡이(12이 기어)는 책에 없는 것을 더했어요."],
)


# ── 계산 ─────────────────────────────────────────────
def rollers_world(theta):
    """작은 판 각 θ(반시계, 롤러 0 이 θ = 0 에서 위 = 큰 바퀴 중심)일 때 롤러 중심(큰 바퀴 중심 기준)"""
    dx, dy = D_XY[0] - W_XY[0], D_XY[1] - W_XY[1]
    return [(dx + A * math.cos(math.radians(theta + 90 + 120 * k)), dy + A * math.sin(math.radians(theta + 90 + 120 * k))) for k in range(3)]


def _inside(phi, theta, tol=0.0):
    """큰 바퀴 각 φ 에서 롤러 셋(반지름 PIN_R)이 모두 홈 안에 있는지, 가장 가까운 거리"""
    sl = rot(slots(), phi)
    out = sl.exterior if hasattr(sl, "exterior") else None
    dmin = 9e9
    ok = True
    for x, y in rollers_world(theta):
        c = Point(x, y)
        if not sl.buffer(1e-9).contains(c.buffer(PIN_R, 32)):
            ok = False
        dmin = min(dmin, sl.boundary.distance(c) - PIN_R)
    return ok, dmin


def play_window(theta, phi0):
    """θ 에서 큰 바퀴가 놀 수 있는 각 범위(φ0 둘레)"""
    res = []
    for s in (1, -1):
        lo, hi = 0.0, 6.0
        for _ in range(18):
            m = (lo + hi) / 2
            if _inside(phi0 + s * m, theta)[0]:
                lo = m
            else:
                hi = m
        res.append(lo)
    return res


@lru_cache(None)
def sweep(n=144):
    """작은 판 두 바퀴: [(θ, 홈 안 여부, 홈 벽까지 최소, 롤러의 큰 바퀴 중심 거리)]"""
    out = []
    for i in range(n + 1):
        th = 720.0 * i / n
        ok, d = _inside(th / 2, th)
        rr = max(math.hypot(x, y) for x, y in rollers_world(th))
        out.append((th, ok, d, rr))
    return tuple(out)


def check():
    sw = sweep()
    allin = all(r[1] for r in sw)
    dmin = min(r[2] for r in sw)
    rmax = max(r[3] for r in sw)
    # 큰 바퀴를 홈이 놓아 주는 만큼만 돌게 하면(노는 폭의 가운데를 따라감): 평균 빠르기 비
    plays = [play_window(th, th / 2) for th in np.arange(0, 360.0, 15.0)]
    pmax = max(a + b for a, b in plays)
    mid = [(th, th / 2 + (a - b) / 2) for th, (a, b) in zip(np.arange(0, 360.0, 15.0), plays)]
    dev = max(abs(m - th / 2) for th, m in mid)
    ratio = (mid[-1][1] - mid[0][1]) / (mid[-1][0] - mid[0][0])
    # 걸린 롤러 수(큰 바퀴 지름 위에 있고 중심에서 1 mm 넘게 떨어져 미는 것)
    pushing = []
    for th in np.arange(0, 360.0, 5.0):
        pushing.append(sum(1 for x, y in rollers_world(th) if math.hypot(x, y) > 1.0))
    stand_gap = min(math.hypot(x - W_XY[0], y - W_XY[1]) for x, y in STAND) - BUSH_R - R
    plate_gap = min(math.hypot(x - D_XY[0], y - D_XY[1]) for x, y in STAND) - BUSH_R - R_PLATE_TIP
    floor = T_BACK - HOLE_TOP
    pin_room = (Z_PLATE - (Z_WHEEL + T_BACK + T_SLOT)) + T_SLOT - T
    w_rim = R - R_SLOT
    w_plate = min_wall(plate_plan())
    return [
        ("작은 판 두 바퀴 내내 롤러 셋이 모두 홈 안(큰 바퀴 = θ/2)", allin, f"144 자세, 홈 벽까지 가장 가까운 {dmin:.2f} mm"),
        ("빠르기 비: 작은 판 1 바퀴에 큰 바퀴 1/2 바퀴, 같은 방향", abs(ratio - 0.5) < 0.005, f"{ratio:+.4f} (홈이 놓아 주는 각 범위의 가운데를 따라감) → 한 바퀴에 {360 * ratio:.1f}°"),
        ("고르게 돎(홈이 허락하는 노는 폭의 가운데가 θ/2 에서 벗어남)", dev < 0.3, f"최대 {dev:.2f}°, 큰 바퀴가 노는 폭 최대 {pmax:.2f}°"),
        ("롤러가 가는 길: 큰 바퀴 중심 ~ 홈 끝", rmax <= 2 * A + 1e-6 and R_SLOT - rmax - PIN_R >= 0.3, f"중심에서 0 ~ {rmax:.1f} mm(홈 끝 반원까지 {R_SLOT - rmax - PIN_R:.2f} mm 남음)"),
        ("늘 롤러 둘 이상이 밈(한가운데를 지나는 롤러 하나는 쉼)", min(pushing) >= 2, f"미는 롤러 {min(pushing)}~{max(pushing)}개"),
        ("띄움 축 부시 ~ 큰 바퀴 / 작은 판", stand_gap >= 1.0 and plate_gap >= 1.0, f"{stand_gap:.1f} / {plate_gap:.1f} mm"),
        ("큰 바퀴 축이 앞으로 안 나옴(십자 구멍 위 막힌 두께)", floor >= 0.8, f"{floor:.1f} mm, 3칸 축 끝은 바퀴 뒷면에서 {3 * STUD - STUD - T - 0.6:.1f} mm(구멍 깊이 {HOLE_TOP:.0f})"),
        ("롤러(핀) 끝 ~ 홈 바닥", pin_room >= 0.5, f"{pin_room:.1f} mm"),
        ("앞뒤 쌓기: 작은 판 앞면 ~ 앞 빔", Z_BEAM - (Z_PLATE + T_PLATE) >= 0.5, f"{Z_BEAM - (Z_PLATE + T_PLATE):.1f} mm (띄움 부시 3 + 반 부시 1 = 28 mm)"),
        ("살 두께: 홈 끝 ~ 테 / 홈 옆 살 / 작은 판", w_rim >= 2.0 and SPOKE >= 2.0 and w_plate >= 2.0, f"{w_rim:.1f} / {SPOKE:.1f} / {w_plate:.1f} mm"),
    ]


# ── 그림 ─────────────────────────────────────────────
def _scene(f, th, title):
    wx, wy = W_XY
    fr, bot, left, right, top = frame(11, 7, -wx, -wy)
    f.lego(fr, "frame7x11", 0.35, 0.9, dash="4 2")
    f.printed(rot(slot_plan(), th / 2), 0.95)
    f.path(rot(slots(), th / 2), "#ffffff", LC_STROKE, 0.8)
    dx, dy = D_XY[0] - wx, D_XY[1] - wy
    f.printed(mv(rot(plate_plan(), th), dx, dy), 0.55, "hp2", dash="3 2")
    for x, y in rollers_world(th):
        f.pin(x, y, "pin_free")
    bm, pts = beam(11, -wx, dy)
    f.lego(bm, "beam11", 0.3, 0.9, dash="4 2")
    for sx, sy in STAND:
        f.lego(Point(sx - wx, sy - wy).buffer(BUSH_R, 32), "bush", 0.9, 0.8)
        f.axle(sx - wx, sy - wy, 0, key="axle8")
    f.axle(dx, dy, th, key="axle5")
    hole_numbers(f, top, dy=5.6)
    f.arc_arrow(0, 0, R + 4, 60, 100)
    f.arc_arrow(dx, dy, 22, 200, 240)
    # 큰 바퀴 표시(홈 0 쪽 살 위)
    mx, my = _pol(R - 1.2, th / 2 + 30)
    f.path(Point(mx, my).buffer(1.4, 16), C["red"], C["red"], 0.6)
    X, _ = f.xy(0, 0)
    f.text(X, f.oy + f.s * (wy + 12), title, "t", px=True)


def draw():
    out = []
    f = Fig(860, 540)
    f.text(20, 32, f"027 다중 기어 — 큰 바퀴(홈 6개) 1개, 작은 삼각 판 1개 뽑기", "h", "start", px=True)
    f.at(220, 230, 4.0)
    f.printed(slot_plan())
    f.path(slots(), "#ffffff", LC_STROKE, 0.8)
    f.path(P.cross_hole(), "none", C["red"], 1.0, dash="2 2")
    f.dimension(-R, -R - 5, R, -R - 5, f"지름 {2 * R:.1f}", (0, 15))
    f.label(*_pol(2 * A - 4, 0), R + 6, 24, f"홈 폭 {SW}(롤러 4.8)", "start", cls="s")
    f.label(*_pol(25, 30), R + 6, 34, "쐐기 구멍", "start", cls="s")
    f.text(0, R + 6, "앞(홈 층)에서 본 모습 — 십자 구멍(점선)은 뒤층에만", "s")
    f.at(620, 230, 4.0)
    f.printed(plate_plan(), 1.0, "hp2")
    cross_mark(f, 0, 0)
    for k in range(3):
        round_mark(f, *_pol(A, 90 + 120 * k))
    f.label(*_pol(A, 90), 18, 26, "롤러 핀 구멍(반지름 16)", "start", cls="s")
    f.text(0, -26, f"작은 삼각 판(두께 {T_PLATE})", "s")
    notes(f, 455, [
        f"큰 바퀴: 뒤층 {T_BACK:.0f} mm(십자 구멍 깊이 {HOLE_TOP:.0f}, 위 1 mm 막힘) + 홈 층 {T_SLOT} mm. 홈 3줄은 한가운데에서 만나요(롤러가 지나감).",
        f"롤러 원 반지름 = 두 축 사이 = {A:.0f} mm(2칸) → 롤러는 큰 바퀴 중심에서 0 ~ {2 * A:.0f} mm 사이를 홈 따라 오가요.",
        "뽑기: 큰 바퀴는 뒤층(넓은 바닥)을 아래로, 작은 판은 그대로. 지지대 없음.",
    ])
    out.append(f.save("027-parts.svg", "027 다중 기어 부품 그림"))

    f = Fig(860, 800)
    f.text(20, 32, "027 조립 — 앞에서 본 모습(뒤 틀·앞 빔은 점선, 작은 판은 비쳐 보이게)", "h", "start", px=True)
    f.at(275, 200, 2.7)
    _scene(f, 0.0, "θ = 0°: 롤러 하나가 큰 바퀴 한가운데")
    f.label(0, 0, -34, 54, "큰 바퀴 축: 틀 윗변 6번", "middle")
    f.label(D_XY[0] - W_XY[0], D_XY[1] - W_XY[1], -62, -38, "작은 판 축: 앞 빔 6번", "middle")
    f.at(650, 200, 2.7)
    _scene(f, 80.0, "작은 판 80° → 큰 바퀴 40°(같은 방향)")
    f.label(STAND[1][0] - W_XY[0], STAND[1][1] - W_XY[1], 42, 56, "띄움 축: 틀 옆 5번째 구멍", "middle")
    y = notes(f, 405, [
        "층(뒤 → 앞): 7×11 틀 → 큰 바퀴(뒤층·홈 층) → 작은 삼각 판(롤러 핀이 뒤로 나와 홈 속) → 11칸 빔 → 부시·손잡이.",
        "띄움 축: 8칸 축 — 뒤 부시, 틀, 부시 3개 + 반 부시 1개(28 mm), 앞 빔, 앞 부시.  큰 바퀴 축: 3칸 축(뒤 부시, 틀, 바퀴 뒤층에서 끝남).",
        "작은 판 축: 5칸 축(작은 판, 앞 빔 6번, 부시, 12이 기어 손잡이). 손잡이를 반시계로 돌리면 큰 바퀴도 반시계로 절반 빠르기.",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "큰 바퀴", "1개", back_plan()), ("print", "작은 삼각 판", "1개", plate_body())])
    out.append(f.save("027-assembly.svg", "027 다중 기어 조립 그림"))
    return out


LC_STROKE = "#7c2d12"
