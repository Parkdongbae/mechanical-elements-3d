# 205 두 이빨 피니언 — 피니언은 실은 캠 두 장(앞·뒤, 180° 엇갈림)이고, 큰 바퀴 앞면 줄과 뒷면 줄의 이(반 칸 엇갈림)를
# 번갈아 민다. 피니언 한 바퀴에 바퀴는 한 칸(30°)만 돈다.
# 설계표: docs/mm507-sheets/205.md (캠 = 원판에서 이가 지나가는 자리를 깎아 낸 나머지, 뒤 캠 = 앞 캠을 180° 돌린 것)
# 출력: 바퀴 반쪽 2개(같은 것 — 하나를 뒤집어 겹치면 저절로 반 칸 엇갈림), 캠 2개(같은 것 — 180° 돌려 끼움).
import math
from functools import lru_cache

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 205
NAME = "두 이빨 피니언"

D = 7 * STUD        # 바퀴 축 ~ 피니언 축 56 (15칸 빔 2번·9번 구멍)
N = 12              # 한 줄의 이 수(30° 간격)
A0 = 7.5            # 이 자리(로컬 각 7.5°+30°k) → 뒤집으면 −7.5°+30°k, 두 줄이 15° 엇갈림
R_D = 34.0          # 바퀴 원판 반지름
HW = 1.9            # 이 반폭(이 폭 3.8)
R_TIP = 51.0        # 이끝(둥근 끝 포함) 반지름 → 피니언 축에서 5 mm 지나감
R_IN = R_D - 3.0    # 이 막대 안쪽 끝(원판 속)
RC = 16.7           # 캠 원판(깎기 전) 반지름
CLR = 0.3           # 캠과 이 사이 틈
DOT_R, DOT_AT, DOT_H = 1.6, 20.0, 0.6   # 바퀴 윗면 표시 점(오목, 깊이 0.6)
BUSH_R = 3.75


def teeth_local(a0=A0, flip=False):
    """바퀴 반쪽의 이 막대들(로컬, 바퀴 중심 원점). flip 이면 뒤집은 것(y → −y)"""
    out = []
    for k in range(N):
        a = a0 + 360.0 * k / N
        if flip:
            a = -a
        bar = LineString([(R_IN, 0), (R_TIP - HW, 0)]).buffer(HW, 24)
        out.append(rot(bar, a))
    return out


@lru_cache(None)
def wheel_half():
    g = unary_union([Point(0, 0).buffer(R_D, 180)] + teeth_local())
    return g.difference(P.cross_hole())


def wheel_dot():
    return Point(DOT_AT * math.cos(math.radians(A0 + 15)), DOT_AT * math.sin(math.radians(A0 + 15))).buffer(DOT_R, 32)


def _wheel_make():
    return CM.layers([(wheel_half(), 0, T - DOT_H), (wheel_half().difference(wheel_dot()), T - DOT_H, T)])


@lru_cache(None)
def _teeth_union(flip):
    return unary_union(teeth_local(flip=flip))


def wheel_world(theta, flip=False):
    """바퀴 반쪽이 theta 도(반시계) 돌았을 때, 바퀴 중심 (0, D) 에 놓인 이 모양(피니언 축이 원점).
    피니언 가까이(아래쪽 ±50°)의 이만 남겨 계산을 빠르게 한다"""
    g = rot(_teeth_union(flip), theta)
    keep = []
    for p in polys(g):
        cx, cy = p.centroid.x, p.centroid.y
        ang = math.degrees(math.atan2(cy, cx))
        if abs(((ang + 90) + 180) % 360 - 180) < 50:
            keep.append(p)
    return mv(unary_union(keep), 0, D)


@lru_cache(None)
def cam_body():
    """앞 캠: 피니언이 ψ 돌 때 바퀴가 −ψ/12 도는 동안, 앞 줄 이가 피니언 좌표에서 지나가는 자리를 원판에서 깎는다"""
    sweep = []
    for i in range(0, 1440):
        psi = 0.25 * i
        w = wheel_world(-psi / N)
        near = w.intersection(Point(0, 0).buffer(RC + 3, 64))
        if near.is_empty:
            continue
        sweep.append(rot(near, -psi))
    cut = unary_union(sweep).buffer(CLR, 16)
    g = Point(0, 0).buffer(RC, 180).difference(cut)
    part = max(polys(g), key=lambda p: p.area if p.contains(Point(0, 0)) else 0)
    return Polygon(part.exterior).simplify(0.01)


def cam_plan():
    return cam_body().difference(P.cross_hole())


PARTS = [
    dict(file="205-wheel-half.stl", label="이 달린 바퀴 반쪽", count=2, make=_wheel_make, probe=None),
    dict(file="205-cam.stl", label="피니언 캠", count=2, make=lambda: CM.layers([(cam_plan(), 0, T)]), probe=None),
]

GUIDE = dict(
    principle="피니언은 이가 두 개뿐인데, 사실은 앞뒤로 겹친 캠 두 장이에요. 앞 캠이 반 바퀴 동안 앞 줄의 이 하나를 밀고, 이어서 뒤 캠이 반 칸 엇갈린 뒷줄의 이를 받아 밀어요. 그래서 바퀴가 쉬지 않고 고르게 돌고, 피니언 한 바퀴에 바퀴는 한 칸(30°)만 돌아요.",
    lego=[("beam15", 1, "받침"), ("axle5", 1, "바퀴 축"), ("axle6", 1, "피니언 축"), ("bush", 4), ("gear12", 1, "손잡이")],
    steps=[
        "15칸 빔(검정)을 세로로 세워요. 아래부터 1번~15번 구멍이라고 해요. 2번 구멍이 피니언 축, 9번 구멍이 바퀴 축 자리예요(7칸 = 56 mm 떨어짐).",
        "5칸 축(연회색)을 9번 구멍에 뒤에서 꽂고 부시(연회색)를 끼워요. 바퀴 반쪽 하나를 점이 뒤를 보게 끼우고, 다른 하나를 점이 앞을 보게(뒤집어) 겹쳐 끼워요. 뒤집으면 두 줄의 이가 저절로 반 칸(15°) 엇갈려요. 앞에 부시를 끼워 막아요.",
        "6칸 축(빨강)을 2번 구멍에 뒤에서 꽂고 부시를 끼워요. 캠 하나(뒤 캠)를 끼우고, 다른 캠(앞 캠)은 넓은 쪽이 뒤 캠과 반대쪽을 보게(반 바퀴 돌려) 끼워요. 두 캠은 바퀴 반쪽 두 장과 같은 높이(층)에 와요.",
        "앞 캠의 좁은 쪽이 앞 줄 두 이 사이에 들어가게 바퀴를 살짝 돌려 맞춰요. 앞에 부시와 12이 기어(검정)를 끼워 손잡이로 써요.",
        "손잡이를 앞에서 볼 때 반시계로 돌려요. 바퀴는 시계 방향으로 천천히 돌아요. 앞 캠과 뒤 캠이 번갈아 미는 것을 봐요.",
    ],
    ask=["손잡이를 몇 바퀴 돌려야 바퀴가 한 바퀴 돌까요? 바퀴 이는 모두 몇 개인가요?",
         "뒤 캠을 빼고 앞 캠만 남기면 어떻게 될까요? 바퀴가 멈추는 곳이 생길까요?"],
    note="바퀴 반쪽 2개와 캠 2개 모두 넓은 면을 바닥에 눕혀 지지대 없이 뽑아요(같은 파일을 2개씩). 바퀴 반쪽의 작은 점(오목)은 윗면이에요.",
    common=[],
    simplify=["책 그림은 바퀴 한 장의 앞뒤 면에 이가 붙어 있어요. 여기서는 이 달린 반쪽 두 장을 뒤집어 겹쳐서 앞 줄·뒷줄을 만들었어요. 하는 일은 같아요.",
              "판화에서 뒷줄 이가 짧아 보이는 것은 바퀴판에 가려서예요. 두 줄 모두 같은 막대 이로 만들었어요(설계표와 같음).",
              "손잡이(12이 기어)는 책에 없는 것을 더했어요."],
)


def _teeth_pair(theta):
    """바퀴가 theta 일 때 (앞 줄, 뒷줄) 이 모양. 뒷줄 = 뒤집은 반쪽"""
    return wheel_world(theta), wheel_world(theta, flip=True)


def _cams(psi):
    c = cam_body()
    return rot(c, psi), rot(c, psi + 180.0)


@lru_cache(None)
def simulate(step=1.0, turns=2.0):
    """피니언을 반시계로 step 씩 돌리고, 캠이 이와 겹치면 바퀴를 시계 방향으로 겹치지 않을 만큼만 민다.
    [(ψ, 바퀴 각, 민 캠 '앞'/'뒤'/'', 늘 겹치지 않는가)]"""
    w = 1.5             # 처음에 바퀴를 조금 늦춰(덜 돌려) 두고 잡히는지 본다
    log, psi, jam = [], 0.0, False
    while psi <= 360.0 * turns + 1e-9:
        cf, cb = _cams(psi)
        who = ""

        def over(wa):
            tf, tb = _teeth_pair(wa)
            try:
                return cf.intersection(tf).area + cb.intersection(tb).area
            except Exception:   # 아주 얇게 닿은 자리에서 GEOS 가 실패하면 조금 다듬어 다시
                return cf.buffer(0).intersection(tf.buffer(0)).area + cb.buffer(0).intersection(tb.buffer(0)).area

        if over(w) > 1e-6:
            # 겹침은 민 거리에 따라 한결같이 줄지 않는다(밀다 보면 다른 캠의 뒷면에 닿음) → 조금씩 늘려 처음 풀리는 곳을 찾는다
            lo, hi = 0.0, None
            m = 0.0
            while m < 3.0:
                m += 0.05
                if over(w - m) <= 1e-6:
                    hi = m
                    break
                lo = m
            if hi is None:
                jam, hi = True, 0.0
            else:
                for _ in range(12):
                    mm = (lo + hi) / 2
                    if over(w - mm) > 1e-6:
                        lo = mm
                    else:
                        hi = mm
            tf, tb = _teeth_pair(w)
            who = "앞" if cf.intersection(tf).area >= cb.intersection(tb).area else "뒤"
            w -= hi
        log.append((psi, w, who))
        psi += step
    return log, jam


def _scene(f, psi, w, title):
    g, pts = beam(15, 0, -8, 90)
    f.lego(g, "beam15", 0.45, 0.9, dash="4 2")
    hole_numbers(f, pts, dx=-7.5, dy=-1.2, every=1)
    # 뒷줄(뒤집은 반쪽)은 흐리게, 앞 반쪽은 진하게
    back = mv(rot(rot(wheel_half(), 0).difference(P.cross_hole()), 0), 0, 0)
    bh = mv(rot(affinity.scale(wheel_half(), 1, -1, origin=(0, 0)), w), 0, D)
    f.printed(bh, 0.35, sw=0.8, dash="3 2")
    f.printed(mv(rot(wheel_half(), w), 0, D), 0.9)
    cf, cb = _cams(psi)
    f.printed(cb, 0.35, sw=0.8, dash="3 2")
    f.printed(cf.difference(rot(P.cross_hole(), psi)), 1.0, "hp2")
    f.lego(Point(0, 0).buffer(BUSH_R, 32), "bush", 1.0, 0.6)
    f.axle(0, 0, psi, key="axle6")
    f.axle(0, D, w, key="axle5")
    f.arc_arrow(0, 0, 21, -60, 20)
    f.arc_arrow(0, D, 56, 120, 95)
    X, _ = f.xy(0, 0)
    f.text(X, f.oy + f.s * 34, title, "t", px=True)
    del back


def draw():
    out = []
    # ── 부품 그림 ──
    f = Fig(820, 520)
    f.text(20, 32, "205 바퀴 반쪽 2개(같은 것) + 피니언 캠 2개(같은 것)", "h", "start", px=True)
    f.at(220, 225, 3.0)
    f.printed(wheel_half())
    f.path(wheel_dot(), "#ffffff", LC.PRINT_STROKE, 1.0)
    cross_mark(f, 0, 0)
    f.label(DOT_AT * math.cos(math.radians(A0 + 15)), DOT_AT * math.sin(math.radians(A0 + 15)), 22, 52, "윗면 점(오목 0.6)", "start")
    a = math.radians(A0)
    f.label(R_TIP * math.cos(a), R_TIP * math.sin(a), 56, 14, f"이끝 반지름 {R_TIP:.0f}", "start")
    f.line(0, 0, R_D * math.cos(math.radians(-120)), R_D * math.sin(math.radians(-120)), "dim", False, True)
    f.text(-12, -10, f"원판 반지름 {R_D:.0f}", "s", "end")
    f.text(0, -R_TIP - 9, f"이 12개(30° 간격), 이 폭 {2 * HW:.1f}, 두께 7.8", "s")
    f.at(610, 200, 6.0)
    f.printed(cam_plan())
    cross_mark(f, 0, 0)
    c = cam_body()
    x0, y0, x1, y1 = c.bounds
    f.label(x1, 0, x1 + 6, 16, f"좁은 쪽(축에서 {x1:.1f})", "start")
    f.label(x0, 0, x0 - 4, -18, f"넓은 쪽(축에서 {-x0:.1f})", "end")
    f.text(0, y0 - 9, "피니언 캠(두께 7.8)", "s")
    notes(f, 430, [
        "바퀴 반쪽: 이 자리가 7.5°+30°k 라서, 한 장을 뒤집어 겹치면 이 자리가 −7.5°+30°k 가 되어 두 줄이 15°(반 칸) 엇갈린다.",
        "십자 구멍은 뒤집어도 같은 모양이라, 어느 쪽으로 끼워도 엇갈림은 늘 반 칸이다(두 장 모두 같은 면이 위면 엇갈리지 않으니 주의).",
        "캠: 피니언이 ψ 돌 때 바퀴가 ψ/12 도는 동안 이가 지나가는 자리를 지름 33.4 원판에서 깎아 낸 모양(틈 0.3).",
        "두 캠은 같은 것: 넓은 쪽이 서로 반대쪽을 보게(180° 돌려) 겹쳐 끼운다.",
    ], x=20)
    f.h = 500
    out.append(f.save("205-parts.svg", "205 두 이빨 피니언 부품 그림"))

    # ── 조립 그림 ──
    log, _ = simulate()
    f = Fig(840, 640)
    f.text(20, 32, "205 조립 — 앞에서 본 모습(뒤 반쪽·뒤 캠은 점선, 받침 빔은 뒤에 있어 흐리게)", "h", "start", px=True)
    rowf = min((r for r in log if r[2] == "앞" and 380 <= r[0] < 560), key=lambda r: abs(r[0] - 450))
    rowb = min((r for r in log if r[2] == "뒤" and 560 <= r[0] < 740), key=lambda r: abs(r[0] - 630))
    f.at(210, 360, 2.4)
    _scene(f, rowf[0] % 360, rowf[1], "앞 캠이 앞 줄 이를 미는 중")
    f.label(-R_D * 0.7, D + R_D * 0.7, -82, 116, "바퀴 반쪽 2장", "start")
    f.label(-6, -4, -82, -24, "캠 2장(뒤 캠은 점선)", "start")
    f.at(610, 360, 2.4)
    _scene(f, rowb[0] % 360, rowb[1], "뒤 캠이 뒷줄 이를 미는 중")
    f.label(0, 104, 40, 112, "15칸 빔(뒤) 15번", "start")
    hole_tag(f, 0, D, "9번", dx=9, dy=-9)
    hole_tag(f, 0, 0, "2번", dx=9, dy=-9)
    y = notes(f, 480, [
        "층(뒤 → 앞): 15칸 빔 → 부시 → 뒤 반쪽(점이 뒤)·뒤 캠 → 앞 반쪽(점이 앞)·앞 캠(뒤 캠과 반 바퀴 엇갈림) → 부시 → 12이 기어 손잡이.",
        "바퀴 축: 5칸 축을 9번 구멍에, 피니언 축: 6칸 축을 2번 구멍에(두 축 사이 56 mm). 손잡이를 반시계로 돌리면 바퀴는 시계로 돈다.",
        "피니언 한 바퀴에 바퀴 30°(이 한 칸). 앞 캠이 반 바퀴, 뒤 캠이 반 바퀴씩 이어서 민다.",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "바퀴 반쪽", "2개", wheel_half()), ("print", "피니언 캠", "2개", cam_plan())])
    out.append(f.save("205-assembly.svg", "205 두 이빨 피니언 조립 그림"))
    return out


def check():
    log, jam = simulate()
    def at(p):
        return min(log, key=lambda r: abs(r[0] - p))[1]
    adv1 = at(720) - at(360)
    lag = [r[1] + r[0] / N for r in log if r[0] >= 360]
    pushes = [r for r in log if r[0] >= 360 and r[2]]
    front = sum(1 for r in pushes if r[2] == "앞")
    back = sum(1 for r in pushes if r[2] == "뒤")
    # 끊김: 1° 마다 미는 캠이 있어야 바퀴가 고르게 따라온다
    still = [r for i, r in enumerate(log) if r[0] >= 361 and abs(r[1] - log[i - 1][1]) < 1e-9]
    # 가장 가까운 거리(정확한 비 -ψ/12 일 때)
    gmin = 9e9
    for d in range(0, 360, 3):
        cf, cb = _cams(d)
        tf, tb = _teeth_pair(-d / N)
        gmin = min(gmin, cf.distance(tf), cb.distance(tb))
    c = cam_body()
    ch = P.cross_hole()
    wall_cam = c.exterior.distance(ch)
    disc_gap = D - R_D - RC
    sym = c.symmetric_difference(affinity.scale(c, 1, -1, origin=(0, 0))).area
    return [
        ("피니언 한 바퀴에 바퀴 한 칸(-30°)", abs(adv1 + 30) < 0.3, f"{adv1:.2f}°"),
        ("걸림 없음(밀 때마다 3° 안에서 풀림)", not jam, "걸림 없음" if not jam else "걸림"),
        ("두 캠이 번갈아 밂(앞·뒤 비슷한 각)", front > 120 and back > 120, f"앞 {front}°, 뒤 {back}°"),
        ("바퀴가 멈추는 곳 없음(1° 마다 늘 밀림)", len(still) == 0, f"멈춘 자리 {len(still)}곳"),
        ("바퀴 늦음의 흔들림(고르게 돎)", max(lag) - min(lag) < 1.5, f"{min(lag):.2f}~{max(lag):.2f}°"),
        ("정확한 비에서 캠~이 가장 가까운 거리", 0.2 <= gmin <= 0.35, f"{gmin:.3f} mm"),
        ("살 두께: 캠 좁은 쪽~십자 구멍", wall_cam >= 2.0, f"{wall_cam:.2f} mm"),
        ("살 두께: 이 폭", 2 * HW >= 2.0, f"{2 * HW:.1f} mm"),
        ("캠 넓은 쪽 ~ 같은 층 바퀴 원판", disc_gap >= 1.0, f"{disc_gap:.1f} mm"),
        ("이끝 ~ 피니언 축(축 모서리 2.56)", D - R_TIP - 2.56 >= 0.5, f"{D - R_TIP - 2.56:.2f} mm (캠 몸이 감쌈)"),
        ("캠이 좌우 대칭(뒤집어 끼워도 같음)", sym < 2.0, f"어긋난 넓이 {sym:.2f} mm²"),
    ]
