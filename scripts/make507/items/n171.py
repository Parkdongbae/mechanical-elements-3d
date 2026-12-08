# 171 진동식 선박 기관의 밸브 장치 — 실린더가 트러니언(받침 축) 둘레로 흔들려도 밸브가 흔들리지 않게 하는 굽은 슬라이드.
# 슬라이드의 굽은 홈은 트러니언 중심을 가운데로 한 원호다. 밸브를 움직이는 로커 팔은 실린더에 붙은 로커 축에 달려 있고,
# 팔 끝 핀이 이 홈 속에 있다. 실린더가 트러니언 둘레로 돌면 로커 축과 핀도 함께 트러니언 둘레로 돌아 핀이 홈을 따라 미끄러질 뿐이라
# 팔이 실린더에 대해 기울지 않는다(밸브가 그대로). 슬라이드가 위아래로 움직일 때만 핀이 밀려 팔이 돈다(밸브가 열고 닫힘).
# 설계표: docs/mm507-sheets/171.md (홈 반지름 0.46, 가운데 자세에서 트러니언 중심 원호, 실린더 흔들림 ±0.07 rad)
# 여기서는 책의 역전 장치(편심 둘 + 홈 링크)를 줄이고 편심 하나가 막대로 슬라이드를 직접 오르내리게 했다.
# 레고: 7×11 틀을 짧은 변이 아래로 세움(왼쪽 아래 구멍 (0,0), x 0 … 48, y 0 … 80). 주축 = 윗변 4번 (24, 80), 트러니언 = 아랫변 4번 (24, 0).
# 슬라이드는 오른변 3·5번 (48, 16)·(48, 32) 의 핀 두 개에 세로 홈으로 걸려 위아래로만 간다. 층(틀 앞면에서): 1층 슬라이드, 2층 편심·막대·실린더 빔, 3층 로커 팔.
import math
from functools import lru_cache

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 171
NAME = "진동식 선박 기관의 밸브 장치"

CS = (3 * STUD, 10 * STUD)         # 주축
TR = (3 * STUD, 0.0)               # 트러니언
E = 6.0                            # 편심
R_SH = 10.6                        # 편심 원판 반지름
STRAP_IN, STRAP_OUT = R_SH + 0.3, R_SH + 3.4
L_ROD = 5 * STUD                   # 편심 막대(편심 가운데 ~ 슬라이드 핀) 40
RS = 3 * STUD                      # 굽은 홈 반지름 24(트러니언에서)
SLOT_W = 5.2
GUIDE_PINS = [(6 * STUD, 2 * STUD), (6 * STUD, 4 * STUD)]
TH_C = math.degrees(math.asin(0.3))   # 실린더 빔이 왼쪽 위로 기운 각 17.46° → 로커 팔 40 mm 가 홈 꼭대기에 닿음
ARM_C = 5 * STUD                   # 트러니언 ~ 로커 축(실린더 빔 1번 → 6번)
ARM_R = 5 * STUD                   # 로커 축 ~ 홈 속 핀(로커 팔 1번 → 6번)
EPS = 8.0                          # 손으로 흔드는 실린더 각(±)


def y_pin(phi):
    """주축 각 phi(°)일 때 슬라이드 핀 높이(편심 가운데 아래 L_ROD, 핀은 x = 24 세로선 위)"""
    ex = E * math.cos(math.radians(phi))
    ey = CS[1] + E * math.sin(math.radians(phi))
    return ey - math.sqrt(L_ROD ** 2 - ex ** 2)


Y_MID = (y_pin(90) + y_pin(270)) / 2
SLIDE_OFF = Y_MID - TR[1]          # 슬라이드 핀 ~ 홈 중심(아래로)


def arc_center(yp):
    return (TR[0], yp - SLIDE_OFF)


def rocker_axle(eps):
    a = math.radians(180.0 - TH_C + eps)
    return (TR[0] + ARM_C * math.cos(a), TR[1] + ARM_C * math.sin(a))


def pin_P(yp, eps):
    """로커 팔 끝 핀: 원(로커 축, 40) ∩ 원(홈 중심, 24)의 위쪽 해"""
    R = np.array(rocker_axle(eps))
    S = np.array(arc_center(yp))
    d = np.linalg.norm(S - R)
    a = (ARM_R ** 2 - RS ** 2 + d * d) / (2 * d)
    h = math.sqrt(max(ARM_R ** 2 - a * a, 0.0))
    u = (S - R) / d
    p0 = R + a * u
    c1 = p0 + h * np.array([-u[1], u[0]])
    c2 = p0 - h * np.array([-u[1], u[0]])
    return c1 if c1[1] > c2[1] else c2


def valve_angle(yp, eps):
    """로커 팔이 실린더 빔에 대해 기운 각(°) = 밸브 자리"""
    R = np.array(rocker_axle(eps))
    p = pin_P(yp, eps)
    arm = math.degrees(math.atan2(p[1] - R[1], p[0] - R[0]))
    return arm - eps


def valve_angle_straight(yp, eps):
    """견줌: 홈이 원호가 아니라 곧은 가로 홈(높이 = 홈 꼭대기)이라면"""
    R = np.array(rocker_axle(eps))
    yh = arc_center(yp)[1] + RS
    dy = yh - R[1]
    x = R[0] + math.sqrt(ARM_R ** 2 - dy * dy)
    return math.degrees(math.atan2(dy, x - R[0])) - eps


# ═════════════ 모양 ═════════════
@lru_cache(None)
def sheave_plan():
    """편심 원판: 원판 가운데에서 E 떨어진 곳에 십자 구멍"""
    return Point(0, 0).buffer(R_SH, 96).difference(P.cross_hole(-E, 0))


@lru_cache(None)
def rod_plan():
    """편심 막대: 띠(편심 원판을 감쌈) + 막대 + 아래 핀 구멍(띠 가운데에서 L_ROD)"""
    strap = Point(0, 0).buffer(STRAP_OUT, 96)
    bar = LineString([(0, -STRAP_OUT + 2), (0, -L_ROD)]).buffer(4.6, 32)
    eye = Point(0, -L_ROD).buffer(5.6, 48)
    return unary_union([strap, bar, eye]).difference(unary_union([Point(0, 0).buffer(STRAP_IN, 96), P.round_hole(0, -L_ROD)]))


def _arc_band(r, w, a0, a1, n=80):
    outer = [(r + w / 2) * np.array([math.cos(math.radians(a)), math.sin(math.radians(a))]) for a in np.linspace(a0, a1, n)]
    inner = [(r - w / 2) * np.array([math.cos(math.radians(a)), math.sin(math.radians(a))]) for a in np.linspace(a1, a0, n)]
    band = Polygon([tuple(p) for p in outer + inner])
    caps = [Point(r * math.cos(math.radians(a)), r * math.sin(math.radians(a))).buffer(w / 2, 32) for a in (a0, a1)]
    return unary_union([band] + caps)


def slot_range():
    """핀이 홈 속에서 가는 각(홈 중심에서 잰 각, °) — 슬라이드 위아래 끝 × 실린더 ±EPS"""
    angs = []
    for phi in range(0, 360, 10):
        yp = y_pin(phi)
        for e in np.linspace(-EPS, EPS, 9):
            p = pin_P(yp, e)
            c = arc_center(yp)
            angs.append(math.degrees(math.atan2(p[1] - c[1], p[0] - c[0])))
    return min(angs), max(angs)


@lru_cache(None)
def slide_plan():
    """슬라이드(제 좌표: 위 핀 구멍이 (0,0), 홈 중심이 (0, −SLIDE_OFF)). 오른쪽에 세로 홈(안내 핀 두 개)"""
    a0, a1 = slot_range()
    a0, a1 = a0 - 6, a1 + 6
    oc = (0.0, -SLIDE_OFF)
    arc = mv(_arc_band(RS, SLOT_W, a0, a1), *oc)
    arc_body = mv(_arc_band(RS, SLOT_W + 8.0, a0 - 4, a1 + 4), *oc)
    travel = y_pin(90) - y_pin(270)
    gx = GUIDE_PINS[0][0] - CS[0]
    gy0 = GUIDE_PINS[0][1] - Y_MID
    gy1 = GUIDE_PINS[1][1] - Y_MID
    gslot = unary_union([box(gx - SLOT_W / 2, gy0 - travel / 2 - 0.4, gx + SLOT_W / 2, gy1 + travel / 2 + 0.4),
                         Point(gx, gy0 - travel / 2 - 0.4).buffer(SLOT_W / 2, 32), Point(gx, gy1 + travel / 2 + 0.4).buffer(SLOT_W / 2, 32)])
    gbody = gslot.buffer(4.0, 32)
    stem = unary_union([LineString([(0, 0), (0, -SLIDE_OFF + RS - 2)]).buffer(5.6, 32), Point(0, 0).buffer(5.6, 48)])
    web = LineString([(0, -SLIDE_OFF + RS), (gx, (gy0 + gy1) / 2)]).buffer(5.0, 32)
    body = unary_union([arc_body, gbody, stem, web])
    return body.difference(unary_union([arc, gslot, P.round_hole(0, 0)]))


def slide_world(yp):
    return mv(slide_plan(), CS[0], yp)


def cylinder_poly(eps):
    a = 180.0 - TH_C + eps
    g, pts = beam(7, *TR, a)
    return g, pts


def rocker_poly(yp, eps):
    R = rocker_axle(eps)
    p = pin_P(yp, eps)
    a = math.degrees(math.atan2(p[1] - R[1], p[0] - R[0]))
    return beam(7, *R, a)


def rod_world(phi):
    c = (CS[0] + E * math.cos(math.radians(phi)), CS[1] + E * math.sin(math.radians(phi)))
    yp = y_pin(phi)
    a = math.degrees(math.atan2(yp - c[1], CS[0] - c[0])) + 90.0
    return mv(rot(rod_plan(), a, 0, 0), *c)


def sheave_world(phi):
    """십자 구멍이 주축에, 원판 가운데가 편심 자리"""
    return mv(rot(mv(sheave_plan(), E, 0), phi, 0, 0), *CS)


PARTS = [
    dict(file="171-sheave.stl", label="편심 원판(십자 구멍이 6 mm 비켜 있음)", count=1, make=lambda: CM.prism(sheave_plan(), 0, T), probe=[(-E, 0)]),
    dict(file="171-ecc-rod.stl", label="편심 막대(띠 + 막대)", count=1, make=lambda: CM.prism(rod_plan(), 0, T), probe=[(0, -L_ROD)]),
    dict(file="171-curved-slide.stl", label="굽은 슬라이드(트러니언 둘레 원호 홈)", count=1, make=lambda: CM.prism(slide_plan(), 0, T), probe=[(0, 0)]),
]

GUIDE = dict(
    principle="실린더는 아래 트러니언(받침 축) 둘레로 흔들려요. 밸브를 움직이는 로커 팔은 실린더에 붙어 있고, 팔 끝 핀이 굽은 슬라이드의 홈 속에 있어요. "
              "그 홈은 트러니언을 가운데로 한 원호라서, 실린더가 흔들리면 핀은 홈을 따라 미끄러질 뿐이고 팔은 실린더에 대해 기울지 않아요. "
              "주축의 편심이 슬라이드를 위아래로 움직일 때만 핀이 밀려 팔이 돌아요(밸브가 열고 닫혀요).",
    lego=[("frame7x11", 1, "짧은 변을 아래로 세움"), ("axle5", 1, "주축"), ("bush", 2), ("gear12", 1, "손잡이"), ("pin", 2, "슬라이드 안내"),
          ("pin_free", 2, "막대 끝 · 로커 축"), ("pin3_free", 2, "트러니언 · 홈 속 핀"), ("beam7", 2, "실린더 · 로커 팔")],
    steps=[
        "7×11 틀(자홍)을 짧은 변이 아래로 가게 세워요. 아랫변·윗변 구멍을 왼쪽부터 1~7번, 오른변 구멍을 아래부터 1~11번이라고 해요.",
        "오른변 3번·5번에 검정 핀을 앞으로 꽂고, 슬라이드의 세로 홈을 두 핀에 걸어요(슬라이드가 맨 앞 1층).",
        "5칸 축(연회색)을 뒤에서 부시 → 윗변 4번 → 부시 → 편심 원판(2층) → 12이 기어(손잡이) 순으로 꿰어요. 편심 막대의 띠를 편심 원판에 씌우고, 막대 끝을 회색 핀으로 슬라이드 위 구멍에 달아요.",
        "7칸 빔(하늘색, 실린더)의 1번 구멍을 황갈색 3칸 핀으로 아랫변 4번에 달아요(2층, 슬라이드 뒤가 아니라 그 아래로 왼쪽 위를 향해). "
        "다른 7칸 빔(로커 팔, 3층)의 1번 구멍을 실린더 빔 6번 구멍에 회색 핀으로 달고, 로커 팔 6번 구멍에 황갈색 3칸 핀을 뒤로 꽂아 슬라이드의 굽은 홈에 넣어요.",
        "손잡이를 돌려 로커 팔이 오르내리는 것을 보고, 손잡이를 멈춘 채 실린더 빔 끝을 위아래로 흔들어 로커 팔이 실린더와 함께 움직일 뿐 기울지 않는 것을 봐요.",
    ],
    ask=["슬라이드의 홈이 원호가 아니라 곧은 가로 홈이라면, 실린더를 흔들 때 로커 팔은 어떻게 될까요?",
         "홈의 원호 중심이 트러니언과 정확히 겹치는 때는 슬라이드가 어디에 있을 때일까요?"],
    note="세 부품 모두 넓은 면을 바닥에 눕혀 뽑아요. 지지대가 필요 없어요.",
    common=[],
    simplify=["책은 편심 두 개와 홈 링크(기관차의 링크 운동)로 역전까지 하지만, 여기서는 그 부분을 줄이고 편심 하나가 막대로 슬라이드를 직접 오르내리게 했어요. 이 번호의 핵심인 트러니언 둘레 원호 홈은 책과 같아요.",
              "책의 실린더는 기관의 크랭크가 흔들지만, 여기서는 실린더 빔(7칸 빔)을 손으로 흔들어 봐요.",
              "슬라이드는 책의 양옆 안내봉 대신 오른쪽 세로 홈이 틀의 핀 두 개에 걸려 위아래로만 가요.",
              "밸브와 로커 축 대신 로커 팔(7칸 빔)이 실린더 빔에 대해 기우는 각을 밸브 자리로 봐요."],
)


# ═════════════ 계산 ═════════════
def check():
    ys = [y_pin(p) for p in range(0, 360, 5)]
    travel = max(ys) - min(ys)
    va = [valve_angle(y, 0.0) for y in ys]
    vrange = max(va) - min(va)
    # 실린더를 ±EPS 흔들 때 밸브 각 변화(슬라이드 가운데·위 끝·아래 끝)
    dev = []
    for yp in (Y_MID, max(ys), min(ys)):
        v0 = valve_angle(yp, 0.0)
        dev.append(max(abs(valve_angle(yp, e) - v0) for e in np.linspace(-EPS, EPS, 17)))
    dev_s = []
    for yp in (Y_MID, max(ys), min(ys)):
        v0 = valve_angle_straight(yp, 0.0)
        dev_s.append(max(abs(valve_angle_straight(yp, e) - v0) for e in np.linspace(-EPS, EPS, 17)))
    # 층마다 겹침(평면): 1층 슬라이드 ~ 트러니언 핀·주축 부시, 2층 막대·원판 ~ 실린더 빔, 3층 로커 팔 ~ 손잡이 기어
    g1, g2, g3, gp = [], [], [], []
    for phi in range(0, 360, 15):
        yp = y_pin(phi)
        sl = slide_world(yp)
        g1.append(min(sl.distance(Point(*TR).buffer(2.4)), sl.distance(Point(*CS).buffer(3.6))))
        for e in (-EPS, 0.0, EPS):
            cyl, _ = cylinder_poly(e)
            g2.append(min(cyl.distance(rod_world(phi)), cyl.distance(sheave_world(phi))))
            rk, _ = rocker_poly(yp, e)
            g3.append(rk.distance(Point(*CS).buffer(7.5)))
            gp.append(cyl.distance(Point(*pin_P(yp, e)).buffer(2.4)))
    # 홈 속 핀이 홈 끝에 닿지 않음
    a0, a1 = slot_range()
    wall_s = min_wall(slide_plan())
    wall_r = min(STRAP_OUT - STRAP_IN, min_wall(rod_plan()))
    wall_sh = R_SH - (E + P.AX_LEN / 2)
    low = min(rocker_axle(-EPS)[1], rocker_axle(EPS)[1]) - 3.6
    cyl_low = min(min(y for x, y in cylinder_poly(e)[1]) for e in (-EPS, EPS)) - 3.6
    return [
        ("슬라이드 행정(편심 6 × 2)", abs(travel - 2 * E) < 0.3, f"{travel:.2f} mm"),
        ("주축 한 바퀴에 로커 팔(밸브)이 도는 폭", vrange > 10, f"{vrange:.1f}° (실린더 가만히)"),
        ("실린더를 ±8° 흔들 때 밸브 각 변화 — 원호 홈(슬라이드 가운데 / 위 끝 / 아래 끝)", dev[0] < 1e-6 and max(dev) < 0.25 * vrange,
         " / ".join(f"{d:.2f}°" for d in dev) + "(가운데에서는 원호 중심 = 트러니언이라 꼭 0)"),
        ("견줌: 홈이 곧은 가로 홈이라면 밸브 각 변화(원호보다 큼)", all(ds > d for ds, d in zip(dev_s, dev)), " / ".join(f"{d:.2f}°" for d in dev_s) + f" (밸브 폭 {vrange:.0f}° 의 {max(dev_s) / vrange * 100:.0f}% ↔ 원호 {max(dev) / vrange * 100:.1f}%)"),
        ("겹침(층마다): 1층 슬라이드 ~ 트러니언 핀·주축 부시", min(g1) >= 1.0, f"{min(g1):.1f} mm"),
        ("겹침: 2층 실린더 빔 ~ 편심 막대·원판 / 홈 속 핀(2층을 지나감)", min(g2) >= 1.0 and min(gp) >= 0.5, f"{min(g2):.1f} / {min(gp):.1f} mm"),
        ("겹침: 3층 로커 팔 ~ 주축 손잡이(12이 기어)", min(g3) >= 1.0, f"{min(g3):.1f} mm"),
        ("홈 속 핀이 가는 각(홈 중심에서) — 홈은 그보다 6° 씩 길게", a1 - a0 < 60, f"{a0:.1f}° ~ {a1:.1f}°"),
        ("실린더 빔이 책상에 닿지 않음(±8°)", cyl_low > -3.7, f"가장 낮은 곳 y {cyl_low:.1f} (틀 아랫면 −3.6)"),
        ("살 두께: 슬라이드 / 편심 막대 띠 / 편심 원판(십자 구멍 ~ 테)", min(wall_s, wall_r, wall_sh) >= 2.0, f"{wall_s:.2f} / {wall_r:.2f} / {wall_sh:.2f} mm"),
    ]


# ═════════════ 그림 ═════════════
def _scene(f, phi, eps, title, tags=False):
    fr, bot, left, right, top = frame(7, 11, 0, 0)
    f.lego(fr, "frame7x11", 0.45, 0.9, dash="4 2")
    yp = y_pin(phi)
    cyl, cpts = cylinder_poly(eps)
    f.lego(cyl, "beam7", 0.95)
    f.printed(slide_world(yp), 0.9)
    f.printed(sheave_world(phi), 0.95, "hp2")
    f.printed(rod_world(phi), 0.95, "hp2")
    rk, rpts = rocker_poly(yp, eps)
    f.lego(rk, "beam7", 0.95)
    for p in GUIDE_PINS:
        f.pin(*p)
    f.pin(*TR, "pin3_free")
    f.pin(*rocker_axle(eps), "pin_free")
    f.pin(*pin_P(yp, eps), "pin3_free")
    f.pin(CS[0], yp, "pin_free")
    f.axle(*CS, phi, key="axle5")
    c = arc_center(yp)
    f.path(Point(*c).buffer(0.9), C["red"], C["red"], 0.5)
    if tags:
        hole_tag(f, *TR, "4번", dy=-9)
        hole_tag(f, *CS, "4번", dy=8)
        for i in (2, 4):
            hole_tag(f, *right[i], f"{i + 1}번", dx=10, dy=-1.5)
    f.text(f.xy(24, 0)[0], f.oy + 30, title, "s", px=True)


def draw():
    out = []
    f = Fig(900, 560)
    f.text(20, 32, "171 진동식 선박 기관의 밸브 장치 — 굽은 슬라이드, 편심 원판, 편심 막대", "h", "start", px=True)
    f.at(200, 250, 3.6)
    f.printed(slide_plan())
    oc = (0, -SLIDE_OFF)
    f.path(Point(*oc).buffer(1.0), C["red"], C["red"], 0.5)
    f.line(oc[0], oc[1], oc[0] + RS * math.cos(math.radians(80)), oc[1] + RS * math.sin(math.radians(80)), "lead")
    f.label(0, -SLIDE_OFF, 8, -SLIDE_OFF - 7, "원호 중심(= 트러니언, 가운데 자세)", "start", cls="s")
    f.label(-RS * 0.3, -SLIDE_OFF + RS * 0.95, -22, 6, f"굽은 홈(반지름 {RS:.0f})", "middle", cls="s")
    f.label(GUIDE_PINS[0][0] - CS[0] + 2, GUIDE_PINS[1][1] - Y_MID, 34, 2, "세로 홈(안내 핀 2개)", "start", cls="s")
    f.label(0, 0, 14, 8, "막대 핀 구멍", "start", cls="s")
    f.text(4, 14, "굽은 슬라이드", "t")
    f.at(560, 200, 4.0)
    f.printed(sheave_plan(), 1.0, "hp2")
    cross_mark(f, -E, 0)
    f.text(0, -R_SH - 7, f"편심 원판(십자 구멍이 {E:.0f} mm 비킴)", "s")
    f.at(760, 270, 3.0)
    f.printed(rod_plan(), 1.0, "hp2")
    f.text(0, STRAP_OUT + 5, f"편심 막대({L_ROD:.0f})", "s")
    notes(f, 470, [
        "굽은 홈은 슬라이드가 가운데 자세일 때 트러니언(아래 받침 축)을 가운데로 하는 원호예요. 실린더가 트러니언 둘레로 돌면 홈 속 핀도 같은 원을 따라 움직여요.",
        "편심 원판은 주축과 함께 돌고, 편심 막대의 띠가 그 둘레를 감싸 미끄러져요(책의 편심과 띠).",
    ])
    out.append(f.save("171-parts.svg", "171 진동식 선박 기관의 밸브 장치 부품 그림"))

    f = Fig(900, 980)
    f.text(20, 32, "171 조립 — 7×11 틀(세움) 윗변 4번 = 주축, 아랫변 4번 = 트러니언, 오른변 3·5번 = 슬라이드 안내 핀", "h", "start", px=True)
    f.at(160, 520, 4.2)
    _scene(f, 90.0, 0.0, "슬라이드가 위 끝: 로커 팔이 위로 기움", tags=True)
    f.label(*rocker_axle(0.0), -16, 40, "로커 축(실린더 빔 6번)", "middle", cls="s")
    f.label(-8, 6, 0, -14, "실린더 빔(트러니언 둘레로 흔듦)", "start", cls="s")
    f.at(560, 520, 4.2)
    _scene(f, 90.0, EPS, f"실린더를 {EPS:.0f}° 흔들어도 팔은 실린더와 함께 돌 뿐")
    f.arc_arrow(*TR, ARM_C + 10, 180 - TH_C - 4, 180 - TH_C + EPS + 4)
    y = notes(f, 605, [
        "층(틀 앞면에서): 1층 슬라이드(오른변 핀 2개에 걸림) · 2층 편심 원판 + 편심 막대, 실린더 빔(아랫변 4번에 3칸 핀) · 3층 로커 팔(실린더 빔 6번에 핀).",
        "로커 팔 6번 구멍의 3칸 핀이 2층을 지나 1층 슬라이드의 굽은 홈에 들어가요. 편심 막대 끝은 회색 핀으로 슬라이드 위 구멍에.",
        f"손잡이 한 바퀴에 슬라이드가 {2 * E:.0f} mm 오르내리고 로커 팔이 약 {max(valve_angle(y_pin(p), 0) for p in range(0, 360, 5)) - min(valve_angle(y_pin(p), 0) for p in range(0, 360, 5)):.0f}° 흔들려요.",
        "빨간 점 = 굽은 홈의 원호 중심. 슬라이드가 가운데일 때 트러니언과 겹쳐요.",
    ])
    f.table(20, y + 8, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "굽은 슬라이드", "1개", slide_plan()), ("print", "편심 원판", "1개", sheave_plan()), ("print", "편심 막대", "1개", rod_plan())])
    out.append(f.save("171-assembly.svg", "171 진동식 선박 기관의 밸브 장치 조립 그림"))
    return out
