# 418 뷰캐넌·라이터의 미끄럼 밸브 — 밸브 A 는 막대 B 아래 끝에 달려 밸브 자리 위를 가로로 오간다. 막대 B 의 윗끝 핀은 세로 홈 속을,
# 막대 가운데 롤러 C 는 매단 호 홈 D 속을 미끄러진다. 호 D 는 「밸브가 늘 자리 높이에 있을 때 롤러가 지나는 자취」(가운데가 높은 타원 호)라서,
# 막대가 기울며 밸브를 좌우로 보내도 밸브 높이는 그대로이고, 밸브를 누르는 힘(증기 압력)은 호가 받아 준다.
# 설계표: docs/mm507-sheets/418.md (막대 B 길이 1.10, 윗핀 ~ 롤러 0.70 → k = 0.636, 밸브 x_v = 0.15·sin θ, 호 y = 1.482 + 0.4·√(1.21 − (x/k)²)).
# 여기서는 막대 B = 7칸 빔(윗핀 1번 · 롤러 5번 · 밸브 핀 7번 → 길이 48, k = 32/48 = 2/3), 밸브 = 3칸 빔, 밸브 자리 = 7칸 빔,
# 크랭크(2칸 빔, 반지름 8)와 3칸 빔 이음대로 밸브를 민다. 출력: 매단 호 홈 틀(세로 홈 + 호 홈 + 높이 조절 긴 구멍).
# 틀: 7×11 틀 하나를 짧은 변이 아래로 가게 세운다(틀 좌표: 왼쪽 아래 구멍 (−24, 0), 가로 −24~24, 세로 0~80).
# 층(틀 앞면에서): 0 틀 / 1 호 홈 틀·밸브 자리·밸브 / 2 막대 B / 3 이음대 / 4 크랭크.
import math
from functools import lru_cache

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 418
NAME = "뷰캐넌·라이터의 미끄럼 밸브"

Y_SEAT = 8.0                   # 밸브 자리(7칸 빔) 구멍 줄 = 왼변·오른변 2번
GAP_V = 0.3                    # 밸브 아랫면 ~ 밸브 자리 윗면(호가 받쳐 떠 있음)
Y_Q = Y_SEAT + 7.2 + GAP_V     # 밸브 가운데 구멍(막대 아래 핀) 높이 15.5
LB = 6 * STUD                  # 막대 B: 윗핀 ~ 아래 핀 48
LC_ = 4 * STUD                 # 윗핀 ~ 롤러 32
K = LC_ / LB                   # 2/3
CRANK = (24.0, 16.0)           # 크랭크 축 = 오른변 3번
E = STUD                       # 크랭크 반지름 8(2칸 빔)
LINK = 2 * STUD                # 이음대(3칸 빔) 구멍 사이 16
PIN_R = 2.4                    # 핀 반지름(4.8)
SLOT_W = 5.3                   # 홈 폭(핀 4.8 + 0.5)
ARC_X = 16.0                   # 호 홈을 그리는 가로 범위(롤러가 쓰는 곳은 ±5.3)
VS_Y = (58.0, 68.0)            # 윗핀 세로 홈 범위
MOUNT = [(-24.0, 40.0), (24.0, 40.0), (-24.0, 64.0), (24.0, 64.0)]   # 틀 왼변·오른변 6번·9번
ADJ = 2.0                      # 높이 조절 긴 구멍 ±2
PL = (-29.0, 24.0, 29.0, 74.0)   # 호 홈 틀 바깥(x0, y0, x1, y1)


def valve_x(th):
    """크랭크 각 θ(라디안, 0 = 크랭크 핀이 오른쪽) → 밸브 x(밸브 가운데 구멍)"""
    px, py = CRANK[0] + E * math.cos(th), CRANK[1] + E * math.sin(th)
    dy = py - Y_Q
    return px - STUD - math.sqrt(LINK ** 2 - dy ** 2)


def rod_pose(xv):
    """밸브 x → 윗핀 P_t, 롤러 C, 아래 핀 Q"""
    yt = Y_Q + math.sqrt(LB ** 2 - xv ** 2)
    q = (xv, Y_Q)
    pt = (0.0, yt)
    c = (pt[0] + K * (q[0] - pt[0]), pt[1] + K * (q[1] - pt[1]))
    return pt, c, q


def arc_y(x):
    """호 홈 가운데선(롤러 가운데 자취): 밸브가 늘 Y_Q 높이일 때"""
    return Y_Q + (1 - K) * math.sqrt(LB ** 2 - (x / K) ** 2)


def arc_slot(halfw=SLOT_W / 2):
    xs = np.linspace(-ARC_X, ARC_X, 161)
    line = LineString([(x, arc_y(x)) for x in xs])
    return line.buffer(halfw, 32)


def plate_plan():
    body = box(*PL).buffer(-3, join_style=1).buffer(3, join_style=1)
    vs = LineString([(0, VS_Y[0]), (0, VS_Y[1])]).buffer(SLOT_W / 2, 32)
    mounts = [LineString([(x, y - ADJ), (x, y + ADJ)]).buffer(P.PIN_D / 2, 32) for x, y in MOUNT]
    return body.difference(unary_union([arc_slot(), vs] + mounts))


@lru_cache(None)
def plate_solid():
    return CM.prism(plate_plan(), 0, T)


PARTS = [dict(file="418-hanging-arc-frame.stl", label="매단 호 홈 틀(세로 홈 + 호 홈 D)", count=1, make=plate_solid, probe=[])]

GUIDE = dict(
    principle="밸브(3칸 빔)는 막대 B(7칸 빔) 아래 끝에 매달려 밸브 자리(7칸 빔) 바로 위를 가로로 오가요. 막대 윗끝 핀은 세로 홈 속을, 막대 가운데 롤러(핀)는 매단 호 홈 속을 미끄러져요. "
              "호 홈은 「밸브가 늘 같은 높이에 있을 때 롤러가 지나가는 길」 모양이라, 크랭크가 밸브를 좌우로 밀어 막대가 기울어도 밸브 높이는 그대로예요. "
              "그래서 증기가 밸브를 누르는 힘은 호 홈 틀이 받고, 밸브는 자리에 세게 눌리지 않아 마찰이 적어요.",
    lego=[("frame7x11", 1, "뒤판(세움)"), ("beam7", 2, "밸브 자리 · 막대 B"), ("beam3_yellow", 2, "밸브 A · 이음대"), ("beam2", 1, "크랭크"),
          ("axle7", 1, "크랭크 축"), ("gear20", 1, "손잡이"), ("half_bush", 1, "틀 뒤 축 멈춤"), ("pin", 6, "밸브 자리 · 호 홈 틀"), ("pin_free", 4, "윗핀 · 롤러 · 밸브 핀 · 크랭크 핀"),
          ("pin3_free", 1, "이음대 ~ 밸브")],
    steps=[
        "7×11 틀(자홍)을 짧은 변이 아래로 가게 세워요. 왼변·오른변 구멍은 아래에서부터 1번이에요.",
        "7칸 빔(하늘색, 밸브 자리)을 가로로 대고 양 끝 구멍을 왼변 2번·오른변 2번에 핀(검정)으로 꽂아요. "
        "매단 호 홈 틀의 긴 구멍 넷을 왼변·오른변 6번·9번에 핀으로 꽂아요(위아래로 2 mm 씩 높이를 맞출 수 있어요).",
        "다른 7칸 빔(막대 B)을 호 홈 틀 앞에 세로로 대고, 1번 구멍(위)은 세로 홈에, 5번 구멍은 호 홈에 마찰 없는 핀(연회색)으로 꽂아요. "
        "7번 구멍(아래)에는 마찰 없는 핀으로 3칸 빔(노랑, 밸브)의 가운데 구멍을 뒤에 달아요. 밸브는 밸브 자리 바로 위에 떠 있어요.",
        "7칸 축(노랑)에 반 부시를 끼워 틀 뒤에서 오른변 3번 구멍으로 앞으로 꽂고, 앞쪽(4층 자리)에 2칸 빔(크랭크, 십자 구멍)과 20이 기어(손잡이)를 끼워요. "
        "3칸 빔(이음대) 한쪽 끝을 크랭크의 둥근 구멍에 마찰 없는 핀으로, 다른 끝을 밸브 오른쪽 구멍에 마찰 없는 3칸 핀(황갈색)으로 이어요.",
        "손잡이를 돌려 밸브가 오가는 거리를 재고, 막대 윗핀·롤러가 홈 속에서 어떻게 움직이는지 봐요. 밸브를 손가락으로 눌러 보면서 돌려도 봐요.",
    ],
    ask=["손잡이 한 바퀴에 밸브는 몇 mm 오가나요? 크랭크 반지름(8 mm)과 어떤 관계일까요?",
         "호 홈이 곧은 가로 홈이라면 밸브는 어떻게 움직일까요? 밸브를 눌러도 밸브가 자리를 문지르지 않는 까닭은 무엇일까요?"],
    note="호 홈 틀은 눕혀서 뽑아요(평평한 판, 지지대 없음). 롤러와 윗핀은 마찰 없는 핀이라 홈 속에서 부드럽게 미끄러져야 해요. 빡빡하면 홈 가장자리를 사포로 다듬어요.",
    common=[],
    simplify=["판화의 증기 상자·포트·실린더는 만들지 않고, 밸브 자리(7칸 빔) 위를 오가는 밸브(3칸 빔)만 보여요. 편심 대신 크랭크(반지름 8)와 이음대로 밀어요.",
              "판화의 앞뒤 두 호(D 둘)를 호 홈 틀 하나로 줄였어요. 롤러 대신 마찰 없는 핀이 홈 속을 미끄러져요.",
              "판화의 꼭대기 조절 나사 대신 틀을 꽂는 구멍을 위아래로 긴 구멍으로 해서 높이를 맞춰요.",
              f"막대 길이 비는 7칸 빔 구멍에 맞춰 2/3(판화는 0.636)으로 했어요. 호 홈은 크게(가로 ±{ARC_X:.0f}) 그렸지만 롤러가 실제로 쓰는 곳은 가운데 ±{K * E:.1f} mm 뿐이라 거의 곧아요."],
)


# ═════════════ 계산 ═════════════
def sweep(n=72):
    rows = []
    for i in range(n + 1):
        th = 2 * math.pi * i / n
        xv = valve_x(th)
        pt, c, q = rod_pose(xv)
        rows.append((th, xv, pt, c, q))
    return rows


def _scene(f, th, ghost=False):
    xv = valve_x(th)
    pt, c, q = rod_pose(xv)
    op = 0.3 if ghost else 1.0
    if not ghost:
        fr, bot, left, right, top = frame(7, 11, -24, 0)
        f.lego(fr, "frame7x11", 0.9)
        f.printed(plate_plan(), 0.95)
        g, _ = beam(7, -24, Y_SEAT)
        f.lego(g, "beam7", 1.0)
        for x in (-24.0, 24.0):
            f.pin(x, Y_SEAT)
        for x, y in MOUNT:
            f.pin(x, y)
        hole_numbers(f, left, dx=-7.5, dy=-1.0)
        hole_numbers(f, right, dx=7.5, dy=-1.0)
    gv, _ = beam(3, xv - STUD, Y_Q)
    f.lego(gv, "beam3_yellow", op)
    ang = math.degrees(math.atan2(q[1] - pt[1], q[0] - pt[0]))
    gr, _ = beam(7, pt[0], pt[1], ang)
    f.lego(gr, "beam7", op * 0.95)
    for p in (pt, c, q):
        f.pin(*p, "pin_free")
    cp = (CRANK[0] + E * math.cos(th), CRANK[1] + E * math.sin(th))
    gl, _ = beam(3, xv + STUD, Y_Q, math.degrees(math.atan2(cp[1] - Y_Q, cp[0] - xv - STUD)))
    f.lego(gl, "beam3_yellow", op * 0.9)
    gc, _ = beam(2, CRANK[0], CRANK[1], math.degrees(th))
    f.lego(gc, "beam2", op)
    f.axle(*CRANK, math.degrees(th), key="axle7")
    f.pin(*cp, "pin_free")
    f.pin(xv + STUD, Y_Q, "pin3_free")


def draw():
    out = []
    f = Fig(860, 660)
    f.text(20, 32, "418 매단 호 홈 틀 1개 — 세로 홈(막대 윗핀) · 호 홈 D(롤러) · 높이 조절 긴 구멍 넷", "h", "start", px=True)
    f.at(360, 540, 5.0)
    f.printed(plate_plan())
    xs = np.linspace(-K * E, K * E, 30)
    f.polyline([(x, arc_y(x)) for x in xs], C["red"], 2.0)
    f.polyline([(x, arc_y(x)) for x in np.linspace(-ARC_X, ARC_X, 60)], C["dim"], 0.8, dash="3 2")
    f.dimension(PL[0], PL[1] - 4, PL[2], PL[1] - 4, f"{PL[2] - PL[0]:.0f}", (0, 14))
    f.dimension(PL[2] + 4, PL[1], PL[2] + 4, PL[3], f"{PL[3] - PL[1]:.0f}", (16, 4))
    f.label(10, arc_y(10) + 2.6, 40, 38, f"호 홈 D(폭 {SLOT_W}): 가운데가 {arc_y(0) - arc_y(ARC_X):.1f} mm 높은 타원 호", "start")
    f.label(0, arc_y(0), -34, 50, f"빨강: 롤러가 쓰는 곳(±{K * E:.1f})", "end")
    f.label(0, VS_Y[1] - 2, -12, 82, "세로 홈(막대 윗핀)", "end")
    f.label(24, 64 + ADJ, 34, 82, f"긴 구멍(높이 ±{ADJ:.0f} 조절)", "start")
    notes(f, 600, [f"호 가운데선: y = {Y_Q} + (1 − {K:.3f})·√({LB:.0f}² − (x/{K:.3f})²) — 밸브가 늘 y {Y_Q} 에 있을 때 롤러(막대 5번 구멍) 자리예요.",
                   "눕혀서 뽑는 평평한 판이에요. 홈과 긴 구멍은 판을 뚫고 지나가요."], x=20)
    out.append(f.save("418-parts.svg", "418 미끄럼 밸브 부품 그림"))

    f = Fig(900, 860)
    f.text(20, 32, "418 조립 — 틀 앞에서 본 모습(진한 것 = 크랭크 0°, 흐린 것 = 180°)", "h", "start", px=True)
    f.at(330, 480, 4.6)
    _scene(f, 0.0)
    _scene(f, math.pi, ghost=True)
    pt, c, q = rod_pose(valve_x(0.0))
    f.label(*pt, 40, 88, "윗핀(세로 홈)", "start")
    f.label(*c, 40, 34, "롤러 C(호 홈 D)", "start")
    f.label(q[0] - 8, Y_Q + 2, -40, 28, "밸브 A(3칸 빔)", "end")
    f.label(-16, Y_SEAT - 3, -40, -4, "밸브 자리(7칸 빔)", "end")
    f.label(-4, 45, -40, 56, "막대 B(7칸 빔)", "end")
    f.label(30, 22, 44, 14, "크랭크(2칸 빔) · 손잡이", "start")
    f.label(14, Y_Q + 2, 44, 2, "이음대(3칸 빔)", "start")
    f.label(-24, 70, -40, 76, "매단 호 홈 틀", "end")
    x0, x1 = valve_x(math.pi), valve_x(0.0)
    f.line(x0, -10, x1, -10, "arr", True, True)
    f.text((x0 + x1) / 2, -16.5, f"밸브가 오가는 거리 {x1 - x0:.1f} mm", "s")
    y = notes(f, 600, ["층(틀 앞면에서): ① 호 홈 틀 · 밸브 자리 · 밸브 → ② 막대 B → ③ 이음대 → ④ 크랭크 → 손잡이.",
                       "윗핀·롤러·밸브 핀·크랭크 핀은 마찰 없는 핀(연회색), 이음대 ~ 밸브는 마찰 없는 3칸 핀(황갈색)이에요.",
                       f"밸브는 밸브 자리 위 {GAP_V} mm 에 떠서 오가요. 호 홈이 막대를 받쳐 주기 때문이에요."])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] + [("print", "매단 호 홈 틀", "1개", plate_plan())])
    out.append(f.save("418-assembly.svg", "418 미끄럼 밸브 조립 그림"))
    return out


def check():
    rows = sweep()
    xs = [r[1] for r in rows]
    travel = max(xs) - min(xs)
    yts = [r[2][1] for r in rows]
    dev = max(abs(r[3][1] - arc_y(r[3][0])) for r in rows)
    cxs = [r[3][0] for r in rows]
    cys = [r[3][1] for r in rows]
    slot = arc_slot()
    roller_ok = min(slot.buffer(-PIN_R).contains(Point(r[3])) or slot.buffer(-PIN_R).distance(Point(r[3])) < 1e-6 for r in rows)
    vs_ok = all(VS_Y[0] + SLOT_W / 2 <= r[2][1] <= VS_Y[1] - SLOT_W / 2 + 1e-9 for r in rows)
    # 크랭크 축 ~ 밸브·밸브 자리, 이음대 3칸 핀 ~ 막대 B(2층)
    worst_axle = 9e9
    worst_pin3 = 9e9
    for th, xv, pt, c, q in rows:
        gv, _ = beam(3, xv - STUD, Y_Q)
        worst_axle = min(worst_axle, gv.distance(Point(*CRANK).buffer(2.56, 24)))
        ang = math.degrees(math.atan2(q[1] - pt[1], q[0] - pt[0]))
        rod = mv(rot(beam_strip(7), ang, 0, 0), *pt)
        worst_pin3 = min(worst_pin3, rod.distance(Point(xv + STUD, Y_Q).buffer(PIN_R, 24)))
    seat_top = Y_SEAT + 3.6
    wall = min_wall(plate_plan())
    rod_tilt = max(abs(math.degrees(math.atan2(r[1], r[2][1] - Y_Q))) for r in rows)
    return [
        ("한 바퀴에 밸브가 오가는 거리 = 크랭크 반지름의 2배", abs(travel - 2 * E) < 0.05, f"{travel:.2f} mm(밸브 x {min(xs):+.2f} ~ {max(xs):+.2f})"),
        ("밸브 높이가 늘 같음(호 홈이 받침)", dev < 1e-9, f"롤러 자리가 호 가운데선에서 벗어남 최대 {dev:.2e} mm → 밸브 y {Y_Q} 그대로, 자리 위 {GAP_V} mm"),
        ("윗핀이 세로 홈에서 오르내리는 거리", 0.3 < max(yts) - min(yts) < 2.0, f"{max(yts) - min(yts):.2f} mm(y {min(yts):.2f} ~ {max(yts):.2f})"),
        ("롤러가 호 홈에서 움직이는 범위", max(cxs) - min(cxs) > 8, f"가로 {min(cxs):+.2f} ~ {max(cxs):+.2f}, 높이 차 {max(cys) - min(cys):.2f} mm(쓰는 곳은 거의 곧음)"),
        ("호 홈 모양: 가운데가 높은 타원 호(그린 범위 ±16)", arc_y(0) - arc_y(ARC_X) > 1.5, f"가운데 y {arc_y(0):.2f}, 끝 y {arc_y(ARC_X):.2f}(차 {arc_y(0) - arc_y(ARC_X):.2f} mm)"),
        ("막대 길이 비 = 윗핀~롤러 / 윗핀~밸브 핀", abs(K - 2 / 3) < 1e-9, f"{LC_:.0f}/{LB:.0f} = {K:.3f}(판화 0.636)"),
        ("롤러 핀이 늘 호 홈 안", roller_ok, f"홈 폭 {SLOT_W} − 핀 {2 * PIN_R} = 틈 {SLOT_W - 2 * PIN_R:.1f}"),
        ("윗핀이 늘 세로 홈 안", vs_ok, f"윗핀 y {min(yts):.1f} ~ {max(yts):.1f}, 홈 {VS_Y[0]:.0f} ~ {VS_Y[1]:.0f}"),
        ("밸브가 밸브 자리에 닿지 않음", Y_Q - 3.6 - seat_top >= GAP_V - 1e-9, f"틈 {Y_Q - 3.6 - seat_top:.2f} mm"),
        ("크랭크 축 ~ 밸브(1층) 틈", worst_axle >= 1.0, f"{worst_axle:.2f} mm"),
        ("이음대 3칸 핀 ~ 막대 B(2층) 틈", worst_pin3 >= 1.0, f"{worst_pin3:.2f} mm"),
        ("막대 B 가 기우는 각", rod_tilt < 15, f"최대 {rod_tilt:.1f}°"),
        ("살 두께: 호 홈 틀(홈·긴 구멍 둘레)", wall >= 2.0, f"{wall:.2f} mm"),
    ]
