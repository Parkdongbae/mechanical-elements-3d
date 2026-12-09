# 418 뷰캐넌·라이터의 미끄럼 밸브 — 밸브 A 는 막대 B 아래 끝에 달려 밸브 자리 위를 가로로 오간다. 막대 B 의 윗끝 핀은 세로 홈 속을,
# 막대 가운데 롤러 C 는 매단 호 홈 D 속을 미끄러진다. 호 D 는 「밸브가 늘 자리 높이에 있을 때 롤러가 지나는 자취」(가운데가 높은 타원 호)라서,
# 막대가 기울며 밸브를 좌우로 보내도 밸브 높이는 그대로이고, 밸브를 누르는 힘(증기 압력)은 호가 받아 준다.
# 설계표: docs/mm507-sheets/418.md (막대 B 길이 1.10, 윗핀 ~ 롤러 0.70 → k = 0.636, 밸브 x_v = 0.15·sin θ, 호 y = 1.482 + 0.4·√(1.21 − (x/k)²)).
# 여기서는 막대 B = 7칸 빔(윗핀 1번 · 롤러 5번 · 밸브 핀 7번 → 길이 48, k = 32/48 = 2/3), 밸브 = 3칸 빔, 밸브 자리 = 5칸 빔,
# 크랭크(2칸 빔, 반지름 8)와 이음대(L 빔 2×4 의 긴 팔, 구멍 사이 24)로 밸브를 민다. 출력: 매단 호 홈 틀(세로 홈 + 호 홈 + 높이 조절 긴 구멍).
#
# 틀 구멍(Studio 부품 자료 39794 로 확인): 세운 7×11 틀은 네 변의 홀수 번만 틀 면에 수직(앞뒤)으로 뚫리고, 짝수 번은 옆 구멍이다.
#   그래서 밸브 자리(5칸 빔)는 아랫변 3·5번, 크랭크 축 받침(3칸 빔, 세로)은 오른변 1·3번, 호 홈 틀은 왼변·오른변 5·7번에 단다.
#   크랭크 축은 받침 3칸 빔의 가운데 구멍(오른변 2번 앞, 높이 8) — 밸브 높이 7.5 와 거의 같아 이음대가 거의 눕고 행정이 2·E 로 대칭.
#   이음대가 크랭크 축을 가로지르지 않게 층을 「받침 → 크랭크 → 이음대」 차례로 두고, 손잡이는 크랭크 핀(3칸 핀)의 앞으로 나온 끝이다.
#   세운 틀이 두께 8 모서리로만 서면 넘어지므로 아랫변 2·6번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂아 7칸 빔 두 개를 앞뒤로 눕혀 발로 쓴다.
# 틀(그림) 좌표: 왼쪽 아래 구멍 (−24, 0), 가로 −24~24, 세로 0~80. 입체 좌표: x 같음, 그림 세로 = z, 틀은 y 0~8(뒤), 앞 = −y.
# 층(틀 앞면에서): 1 호 홈 틀·밸브 자리·밸브·크랭크 받침 / 2 막대 B·크랭크 / 3 이음대 / (4 크랭크 핀 끝 = 손잡이).
import math
from functools import lru_cache

import common as CM
import holes as H
import parts as P
from draw import *  # noqa: F401,F403

NO = 418
NAME = "뷰캐넌·라이터의 미끄럼 밸브"

Y_SEAT = 0.0                   # 밸브 자리(5칸 빔) 구멍 줄 = 아랫변(3·5번에 핀)
SEAT_X = (-16.0, 16.0)         # 5칸 빔 끝 구멍
SEAT_PINS = (-8.0, 8.0)        # 아랫변 3·5번
GAP_V = 0.3                    # 밸브 아랫면 ~ 밸브 자리 윗면(호가 받쳐 떠 있음)
Y_Q = Y_SEAT + 7.2 + GAP_V     # 밸브 가운데 구멍(막대 아래 핀) 높이 7.5
LB = 6 * STUD                  # 막대 B: 윗핀 ~ 아래 핀 48
LC_ = 4 * STUD                 # 윗핀 ~ 롤러 32
K = LC_ / LB                   # 2/3
CRANK = (24.0, 8.0)            # 크랭크 축 = 받침 3칸 빔 가운데 구멍
SUP = ((24.0, 0.0), (24.0, 16.0))   # 받침 3칸 빔 끝 구멍 = 오른변 1·3번
E = STUD                       # 크랭크 반지름 8(2칸 빔)
LINK = 3 * STUD                # 이음대(L 빔 2×4 긴 팔) 구멍 사이 24 — 밸브 가운데 구멍 ~ 크랭크 핀
PIN_R = 2.4                    # 핀 반지름(4.8)
SLOT_W = 5.3                   # 홈 폭(핀 4.8 + 0.5)
ARC_X = 14.0                   # 호 홈을 그리는 가로 범위(롤러가 쓰는 곳은 ±5.3)
VS_Y = (50.0, 60.0)            # 윗핀 세로 홈 범위
MOUNT = [(-24.0, 32.0), (24.0, 32.0), (-24.0, 48.0), (24.0, 48.0)]   # 틀 왼변·오른변 5번·7번
ADJ = 2.0                      # 높이 조절 긴 구멍 ±2
PL = (-29.0, 16.0, 29.0, 66.0)   # 호 홈 틀 바깥(x0, y0, x1, y1)
NOTCH = (20.0, 20.0)           # 호 홈 틀 아래 두 모서리를 x ±20 바깥, 높이 20 아래로 따냄(크랭크 받침 3칸 빔 자리)

# ── 입체(3D) 자리: 틀 y 0~8, 층 k 는 y −8k ~ −8(k − 1) ──
FR_T = H.THICK
FRAME = H.Frame("frame7x11", at=(-24.0, FR_T / 2, 0.0), i="+x", j="+z")   # 세운 7×11 틀(구멍 축 y), 왼쪽 아래 구멍 (−24, ·, 0)
FRAME_BOT = -4.0               # 틀 아랫면
L1, L2, L3 = (-8.0, 0.0), (-16.0, -8.0), (-24.0, -16.0)
Y_PLATE = (-T, 0.0)            # 호 홈 틀(7.8)
FOOT_N = (2, 6)                # 발 핀: 아랫변 2·6번(위아래로 뚫린 옆 구멍)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)
FOOT_YC = FR_T / 2
FOOT_Y = (FOOT_YC - 5 * STUD, FOOT_YC + STUD)     # 7칸 빔 끝 구멍 y −36 ~ 12 (앞으로 다섯 칸)
FOOT_TOP = FRAME_BOT
FOOT_Z = FOOT_TOP - 4.0
FOOT_PIN = (FOOT_TOP - STUD, FRAME_BOT + STUD)    # 2칸 핀: 발 빔 8 + 틀 아랫변 8
FLOOR = FOOT_TOP - STUD


def valve_x(th):
    """크랭크 각 θ(라디안, 0 = 크랭크 핀이 오른쪽) → 밸브 x(밸브 가운데 구멍)"""
    px, py = crank_pin(th)
    dy = py - Y_Q
    return px - math.sqrt(LINK ** 2 - dy ** 2)


def crank_pin(th):
    return CRANK[0] + E * math.cos(th), CRANK[1] + E * math.sin(th)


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
    nx, ny = NOTCH
    body = body.difference(box(nx, PL[1] - 1, PL[2] + 1, ny)).difference(box(PL[0] - 1, PL[1] - 1, -nx, ny))
    body = body.buffer(-1.0, join_style=1).buffer(1.0, join_style=1)
    vs = LineString([(0, VS_Y[0]), (0, VS_Y[1])]).buffer(SLOT_W / 2, 32)
    mounts = [LineString([(x, y - ADJ), (x, y + ADJ)]).buffer(P.PIN_D / 2, 32) for x, y in MOUNT]
    return body.difference(unary_union([arc_slot(), vs] + mounts))


@lru_cache(None)
def plate_solid():
    return CM.prism(plate_plan(), 0, T)


PARTS = [dict(file="418-hanging-arc-frame.stl", label="매단 호 홈 틀(세로 홈 + 호 홈 D)", count=1, make=plate_solid, probe=[])]

GUIDE = dict(
    principle="밸브(3칸 빔)는 막대 B(7칸 빔) 아래 끝에 매달려 밸브 자리(5칸 빔) 바로 위를 가로로 오가요. 막대 윗끝 핀은 세로 홈 속을, 막대 가운데 롤러(핀)는 매단 호 홈 속을 미끄러져요. "
              "호 홈은 「밸브가 늘 같은 높이에 있을 때 롤러가 지나가는 길」 모양이라, 크랭크가 밸브를 좌우로 밀어 막대가 기울어도 밸브 높이는 그대로예요. "
              "그래서 증기가 밸브를 누르는 힘은 호 홈 틀이 받고, 밸브는 자리에 세게 눌리지 않아 마찰이 적어요.",
    lego=[("frame7x11", 1, "뒤판(세움)"), ("beam5", 1, "밸브 자리"), ("beam7", 3, "막대 B · 발 2"), ("beam3_yellow", 2, "밸브 A · 크랭크 받침"),
          ("lbeam_yellow", 1, "이음대"), ("beam2", 1, "크랭크"), ("axle2", 1, "크랭크 축"),
          ("pin", 10, "밸브 자리 · 크랭크 받침 · 호 홈 틀 · 발"), ("pin_free", 2, "윗핀 · 롤러"),
          ("pin3_free", 2, "밸브 핀 · 크랭크 핀(손잡이)")],
    steps=[
        "7×11 틀(자홍)을 짧은 변이 아래로 가게 세워요. 아랫변 구멍은 왼쪽부터, 왼변·오른변 구멍은 아래부터 1번이에요(홀수 번만 앞뒤로 뚫림). "
        "아랫변 2·6번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂고 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 끼워 발로 써요.",
        "5칸 빔(자홍, 밸브 자리)을 아랫변 앞에 가로로 대고 2번·4번 구멍을 아랫변 3·5번에 핀으로 꽂아요. 3칸 빔(노랑, 크랭크 받침)을 오른변 앞에 세로로 대고 "
        "양 끝을 오른변 1·3번에 핀으로 꽂아요. 매단 호 홈 틀의 긴 구멍 넷을 왼변·오른변 5·7번에 핀으로 꽂아요(위아래로 2 mm 씩 높이를 맞출 수 있어요).",
        "다른 7칸 빔(막대 B)을 호 홈 틀 앞에 세로로 대고, 1번 구멍(위)은 세로 홈에, 5번 구멍은 호 홈에 마찰 없는 핀(연회색)으로 꽂아요. "
        "3칸 빔(노랑, 밸브)을 밸브 자리 바로 위에 대고, 마찰 없는 3칸 핀(황갈색)을 밸브 가운데 구멍 → 막대 7번 구멍으로 꽂아 앞으로 한 칸 나오게 해요.",
        "2칸 축(빨강)을 크랭크 받침 가운데 구멍에 꽂고 2칸 빔(크랭크)의 십자 구멍을 그 앞에 끼워요. L 빔(노랑, 이음대)의 긴 팔 끝 구멍을 밸브 핀에, "
        "모서리 구멍을 크랭크의 둥근 구멍에 대고 마찰 없는 3칸 핀을 앞에서 꽂아요(짧은 팔은 위로). 앞으로 나온 3칸 핀 끝이 손잡이예요.",
        "손잡이(크랭크 핀)를 돌려 밸브가 오가는 거리를 재고, 막대 윗핀·롤러가 홈 속에서 어떻게 움직이는지 봐요. 밸브를 손가락으로 눌러 보면서 돌려도 봐요.",
    ],
    ask=["손잡이 한 바퀴에 밸브는 몇 mm 오가나요? 크랭크 반지름(8 mm)과 어떤 관계일까요?",
         "호 홈이 곧은 가로 홈이라면 밸브는 어떻게 움직일까요? 밸브를 눌러도 밸브가 자리를 문지르지 않는 까닭은 무엇일까요?"],
    note="호 홈 틀은 눕혀서 뽑아요(평평한 판, 지지대 없음). 롤러와 윗핀은 마찰 없는 핀이라 홈 속에서 부드럽게 미끄러져야 해요. 빡빡하면 홈 가장자리를 사포로 다듬어요.",
    common=[],
    simplify=["판화의 증기 상자·포트·실린더는 만들지 않고, 밸브 자리(5칸 빔) 위를 오가는 밸브(3칸 빔)만 보여요. 편심 대신 크랭크(반지름 8)와 이음대로 밀어요.",
              "판화의 앞뒤 두 호(D 둘)를 호 홈 틀 하나로 줄였어요. 롤러 대신 마찰 없는 핀이 홈 속을 미끄러져요.",
              "판화의 꼭대기 조절 나사 대신 틀을 꽂는 구멍을 위아래로 긴 구멍으로 해서 높이를 맞춰요.",
              f"막대 길이 비는 7칸 빔 구멍에 맞춰 2/3(판화는 0.636)으로 했어요. 호 홈은 크게(가로 ±{ARC_X:.0f}) 그렸지만 롤러가 실제로 쓰는 곳은 가운데 ±{K * E:.1f} mm 뿐이라 거의 곧아요.",
              "손잡이는 따로 없이 크랭크 핀(3칸 핀)의 앞으로 나온 끝을 잡고 돌려요(이음대가 크랭크 축 앞을 지나가므로 축 끝에 손잡이를 달 수 없어요)."],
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


def link_plan(th):
    """이음대(L 빔 2×4): 긴 팔 = 밸브 가운데 구멍 → 크랭크 핀(24), 짧은 팔 = 크랭크 핀에서 위로(긴 팔에 직각) 8"""
    xv = valve_x(th)
    a = (xv, Y_Q)
    b = crank_pin(th)
    ux, uy = (b[0] - a[0]) / LINK, (b[1] - a[1]) / LINK
    c = (b[0] - uy * STUD, b[1] + ux * STUD)           # 긴 팔에 직각, 위쪽
    g = unary_union([LineString([a, b]).buffer(3.6, 32), LineString([b, c]).buffer(3.6, 32)])
    holes = [Point(a[0] + ux * STUD * k, a[1] + uy * STUD * k).buffer(2.45, 24) for k in range(4)] + [Point(*c).buffer(2.45, 24)]
    return g.difference(unary_union(holes)), c


def crank_plan(th):
    p = crank_pin(th)
    g = LineString([CRANK, p]).buffer(3.6, 32)
    return g.difference(unary_union([Point(*CRANK).buffer(2.45, 24), Point(*p).buffer(2.45, 24)]))


def rod_plan(xv):
    pt, c, q = rod_pose(xv)
    ang = math.degrees(math.atan2(q[1] - pt[1], q[0] - pt[0]))
    g, _ = beam(7, pt[0], pt[1], ang)
    return g


def _scene(f, th, ghost=False):
    xv = valve_x(th)
    pt, c, q = rod_pose(xv)
    op = 0.3 if ghost else 1.0
    if not ghost:
        fr, bot, left, right, top = frame(7, 11, -24, 0)
        f.lego(fr, "frame7x11", 0.9)
        f.printed(plate_plan(), 0.95)
        g, _ = beam(5, SEAT_X[0], Y_SEAT)
        f.lego(g, "beam5", 1.0)
        g, _ = beam(3, SUP[0][0], SUP[0][1], 90)
        f.lego(g, "beam3_yellow", 1.0)
        for x in SEAT_PINS:
            f.pin(x, Y_SEAT)
        for p in SUP:
            f.pin(*p)
        for x, y in MOUNT:
            f.pin(x, y)
        hole_numbers(f, left, dx=-7.5, dy=-1.0)
        hole_numbers(f, right, dx=7.5, dy=-1.0)
        hole_numbers(f, bot, dy=-7.0)
    gv, _ = beam(3, xv - STUD, Y_Q)
    f.lego(gv, "beam3_yellow", op)
    f.lego(rod_plan(xv), "beam7", op * 0.95)
    for p in (pt, c):
        f.pin(*p, "pin_free")
    f.lego(crank_plan(th), "beam2", op)
    f.axle(*CRANK, math.degrees(th), key="axle2")
    lk, _ = link_plan(th)
    f.lego(lk, "lbeam_yellow", op * 0.9)
    f.pin(*q, "pin3_free")
    f.pin(*crank_pin(th), "pin3_free")


def draw():
    out = []
    f = Fig(860, 660)
    f.text(20, 32, "418 매단 호 홈 틀 1개 — 세로 홈(막대 윗핀) · 호 홈 D(롤러) · 높이 조절 긴 구멍 넷", "h", "start", px=True)
    f.at(360, 500, 5.0)
    f.printed(plate_plan())
    xs = np.linspace(-K * E, K * E, 30)
    f.polyline([(x, arc_y(x)) for x in xs], C["red"], 2.0)
    f.polyline([(x, arc_y(x)) for x in np.linspace(-ARC_X, ARC_X, 60)], C["dim"], 0.8, dash="3 2")
    f.dimension(PL[0], PL[1] - 4, PL[2], PL[1] - 4, f"{PL[2] - PL[0]:.0f}", (0, 14))
    f.dimension(PL[2] + 4, PL[1], PL[2] + 4, PL[3], f"{PL[3] - PL[1]:.0f}", (16, 4))
    f.label(10, arc_y(10) + 2.6, 40, 30, f"호 홈 D(폭 {SLOT_W}): 가운데가 {arc_y(0) - arc_y(ARC_X):.1f} mm 높은 타원 호", "start")
    f.label(0, arc_y(0), -34, 42, f"빨강: 롤러가 쓰는 곳(±{K * E:.1f})", "end")
    f.label(0, VS_Y[1] - 2, -12, 74, "세로 홈(막대 윗핀)", "end")
    f.label(24, 48 + ADJ, 34, 74, f"긴 구멍(높이 ±{ADJ:.0f} 조절)", "start")
    f.label(NOTCH[0] + 4, NOTCH[1] - 2, 40, 14, "따낸 모서리(크랭크 받침 자리)", "start")
    notes(f, 600, [f"호 가운데선: y = {Y_Q} + (1 − {K:.3f})·√({LB:.0f}² − (x/{K:.3f})²) — 밸브가 늘 y {Y_Q} 에 있을 때 롤러(막대 5번 구멍) 자리예요.",
                   "눕혀서 뽑는 평평한 판이에요. 홈과 긴 구멍은 판을 뚫고 지나가요. 긴 구멍 넷은 틀 왼변·오른변 5·7번 자리예요."], x=20)
    out.append(f.save("418-parts.svg", "418 미끄럼 밸브 부품 그림"))

    f = Fig(900, 880)
    f.text(20, 32, "418 조립 — 틀 앞에서 본 모습(진한 것 = 크랭크 0°, 흐린 것 = 180°)", "h", "start", px=True)
    f.at(330, 450, 4.6)
    _scene(f, 0.0)
    _scene(f, math.pi, ghost=True)
    pt, c, q = rod_pose(valve_x(0.0))
    f.label(*pt, 40, 80, "윗핀(세로 홈)", "start")
    f.label(*c, 40, 26, "롤러 C(호 홈 D)", "start")
    f.label(q[0] - 8, Y_Q + 2, -40, 20, "밸브 A(3칸 빔)", "end")
    f.label(-12, Y_SEAT - 3, -40, -12, "밸브 자리(5칸 빔)", "end")
    f.label(-4, 38, -40, 48, "막대 B(7칸 빔)", "end")
    f.label(28, 4, 44, -6, "크랭크 받침(3칸 빔) · 크랭크(2칸 빔)", "start")
    f.label(18, 12, 44, 30, "이음대(L 빔) · 크랭크 핀 = 손잡이", "start")
    f.label(-24, 62, -40, 68, "매단 호 홈 틀", "end")
    x0, x1 = min(r[1] for r in sweep()), max(r[1] for r in sweep())
    f.line(x0, -16, x1, -16, "arr", True, True)
    f.text((x0 + x1) / 2, -22.5, f"밸브가 오가는 거리 {x1 - x0:.1f} mm", "s")
    y = notes(f, 640, ["층(틀 앞면에서): ① 호 홈 틀 · 밸브 자리 · 밸브 · 크랭크 받침 → ② 막대 B · 크랭크 → ③ 이음대 → 크랭크 핀 끝(손잡이).",
                       "윗핀·롤러는 마찰 없는 핀(연회색), 밸브 핀(밸브 → 막대 → 이음대)과 크랭크 핀(크랭크 → 이음대 → 손잡이)은 마찰 없는 3칸 핀(황갈색)이에요.",
                       f"밸브는 밸브 자리 위 {GAP_V} mm 에 떠서 오가요. 호 홈이 막대를 받쳐 주기 때문이에요. 발: 아랫변 2·6번 아래 7칸 빔 둘(앞으로 다섯 칸)."])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] + [("print", "매단 호 홈 틀", "1개", plate_plan())])
    out.append(f.save("418-assembly.svg", "418 미끄럼 밸브 조립 그림"))
    return out


# ═════════════ 입체(3D) — 틀 구멍 방향·겹침 검사 ═════════════
def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향)"""
    out = [(f"밸브 자리 핀 {n}번", ("아랫변", n), "y") for n in (3, 5)]
    out += [(f"크랭크 받침 핀 {n}번", ("오른변", n), "y") for n in (1, 3)]
    out += [(f"호 홈 틀 핀 {s} {n}번", (s, n), "y") for s in ("왼변", "오른변") for n in (5, 7)]
    out += [(f"발 핀 {n}번", ("아랫변", n), "z") for n in FOOT_N]
    return out


def _xz(g, y0, y1):
    """그림 평면(x, z) 모양을 y0 ~ y1 두께로 — 제 (u, v, w) → (u, y1 − w, v) (돌림이라 거울 아님)"""
    return CM.prism(g, 0, y1 - y0).transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (0.0, y1, 0.0)))


def plate_at():
    return _xz(plate_plan(), *Y_PLATE)


def _strip(pts, holes_):
    g = LineString(pts).buffer(3.6, 32)
    return g.difference(unary_union([Point(*p).buffer(2.45, 24) for p in holes_]))


def static_solids():
    import solids as SD
    out = [("틀", SD.frame(FRAME)),
           ("밸브 자리 5칸 빔", _xz(_strip([(SEAT_X[0], Y_SEAT), (SEAT_X[1], Y_SEAT)], [(SEAT_X[0] + STUD * k, Y_SEAT) for k in range(5)]), *L1)),
           ("크랭크 받침 3칸 빔", _xz(_strip(list(SUP), [(24.0, 8.0 * k) for k in range(3)]), *L1)),
           ("호 홈 틀", plate_at())]
    for x in SEAT_PINS:
        out.append((f"자리 핀 x{x:.0f}", SD.cylinder((x, FR_T, Y_SEAT), (x, -STUD, Y_SEAT), 2.4)))
    for p in SUP:
        out.append((f"받침 핀 z{p[1]:.0f}", SD.cylinder((p[0], FR_T, p[1]), (p[0], -STUD, p[1]), 2.4)))
    for x, z in MOUNT:
        out.append((f"호 홈 틀 핀 ({x:.0f},{z:.0f})", SD.cylinder((x, FR_T, z), (x, -STUD, z), 2.4)))
    out.append(("크랭크 축(2칸)", SD.cylinder((CRANK[0], 0.0, CRANK[1]), (CRANK[0], -2 * STUD, CRANK[1]), 2.4)))
    for x in FOOT_X:
        out.append((f"발 핀 x{x:.0f}", SD.cylinder((x, FOOT_YC, FOOT_PIN[0]), (x, FOOT_YC, FOOT_PIN[1]), 2.4)))
        bm = SD.box((x - 3.6, FOOT_Y[0] - 3.6, FOOT_TOP - STUD), (x + 3.6, FOOT_Y[1] + 3.6, FOOT_TOP))
        for k in range(7):
            y = FOOT_Y[0] + STUD * k
            bm = bm - SD.cylinder((x, y, FOOT_TOP - STUD - 1), (x, y, FOOT_TOP + 1), 2.45)
        out.append((f"발 7칸 빔 x{x:.0f}", bm))
    return out


def moving_solids(th):
    import solids as SD
    xv = valve_x(th)
    pt, c, q = rod_pose(xv)
    cp = crank_pin(th)
    lk, _ = link_plan(th)
    return [("밸브 3칸 빔", _xz(_strip([(xv - STUD, Y_Q), (xv + STUD, Y_Q)], [(xv + STUD * k, Y_Q) for k in (-1, 0, 1)]), *L1)),
            ("막대 B", _xz(rod_plan(xv), *L2)),
            ("크랭크", _xz(crank_plan(th), *L2)),
            ("이음대", _xz(lk, *L3)),
            ("윗핀", SD.cylinder((pt[0], 0.0, pt[1]), (pt[0], -2 * STUD, pt[1]), 2.4)),
            ("롤러 핀", SD.cylinder((c[0], 0.0, c[1]), (c[0], -2 * STUD, c[1]), 2.4)),
            ("밸브 3칸 핀", SD.cylinder((q[0], 0.0, q[1]), (q[0], -3 * STUD, q[1]), 2.4)),
            ("크랭크 3칸 핀", SD.cylinder((cp[0], -STUD, cp[1]), (cp[0], -4 * STUD, cp[1]), 2.4))]


def overlaps(n=12):
    import solids as SD
    st = static_solids()
    bad, worst = [], 0.0
    for i in range(len(st)):
        for j in range(i + 1, len(st)):
            v, hit = SD.overlap(st[i][1], st[j][1])
            worst = max(worst, v)
            if hit:
                bad.append(f"{st[i][0]}↔{st[j][0]} {v:.2f}")
    for k in range(n):
        th = 2 * math.pi * (k + 0.25) / n
        mv_ = moving_solids(th)
        for i, (a, ma) in enumerate(mv_):
            for b, mb in st + mv_[i + 1:]:
                v, hit = SD.overlap(ma, mb)
                worst = max(worst, v)
                if hit:
                    bad.append(f"{a}↔{b} {v:.2f} (θ {math.degrees(th):.0f}°)")
    return bad, worst, len(st) + len(moving_solids(0.0))


def check():
    rows = sweep(360)
    xs = [r[1] for r in rows]
    travel = max(xs) - min(xs)
    yts = [r[2][1] for r in rows]
    dev = max(abs(r[3][1] - arc_y(r[3][0])) for r in rows)
    cxs = [r[3][0] for r in rows]
    cys = [r[3][1] for r in rows]
    slot = arc_slot()
    roller_ok = min(slot.buffer(-PIN_R).contains(Point(r[3])) or slot.buffer(-PIN_R).distance(Point(r[3])) < 1e-6 for r in rows)
    vs_ok = all(VS_Y[0] + SLOT_W / 2 <= r[2][1] <= VS_Y[1] - SLOT_W / 2 + 1e-9 for r in rows)
    sup_strip = LineString(list(SUP)).buffer(3.6, 32)
    worst_sup = min(beam(3, xv - STUD, Y_Q)[0].distance(sup_strip) for xv in xs)
    worst_crank = min(crank_plan(r[0]).distance(rod_plan(r[1])) for r in rows[::4])
    link_angle = max(abs(math.degrees(math.asin((crank_pin(r[0])[1] - Y_Q) / LINK))) for r in rows)
    seat_top = Y_SEAT + 3.6
    wall = min_wall(plate_plan())
    rod_tilt = max(abs(math.degrees(math.atan2(r[1], r[2][1] - Y_Q))) for r in rows)
    bad_ov, worst_ov, nsol = overlaps()
    low = min(CRANK[1] - E - 3.6, min(link_plan(r[0])[0].bounds[1] for r in rows[::6]))
    plate_gap = PL[1] - (Y_Q + 3.6)
    f0 = FOOT_Y[0] - 3.6
    return [
        FRAME.check_row(inserts()),     # 앞뒤로 꽂는 핀은 앞뒤로 뚫린 구멍에만, 발 핀은 위아래로 뚫린 옆 구멍에(holes.py)
        ("틀·빔·핀·축·호 홈 틀·발끼리 겹치지 않음(입체, 크랭크 12 자세)", not bad_ov,
         ("; ".join(bad_ov[:6])) if bad_ov else f"입체 {nsol}개 짝마다 겹친 부피 최대 {worst_ov:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("한 바퀴에 밸브가 오가는 거리 = 크랭크 반지름의 2배", abs(travel - 2 * E) < 0.05, f"{travel:.2f} mm(밸브 x {min(xs):+.2f} ~ {max(xs):+.2f})"),
        ("이음대가 거의 누움(크랭크 축 높이 ≈ 밸브 높이)", link_angle < 25, f"이음대 기울기 최대 {link_angle:.1f}°(크랭크 축 높이 {CRANK[1]:.0f}, 밸브 {Y_Q})"),
        ("밸브 높이가 늘 같음(호 홈이 받침)", dev < 1e-9, f"롤러 자리가 호 가운데선에서 벗어남 최대 {dev:.2e} mm → 밸브 y {Y_Q} 그대로, 자리 위 {GAP_V} mm"),
        ("윗핀이 세로 홈에서 오르내리는 거리", 0.3 < max(yts) - min(yts) < 2.0, f"{max(yts) - min(yts):.2f} mm(y {min(yts):.2f} ~ {max(yts):.2f})"),
        ("롤러가 호 홈에서 움직이는 범위", max(cxs) - min(cxs) > 8, f"가로 {min(cxs):+.2f} ~ {max(cxs):+.2f}, 높이 차 {max(cys) - min(cys):.2f} mm(쓰는 곳은 거의 곧음)"),
        ("호 홈 모양: 가운데가 높은 타원 호", arc_y(0) - arc_y(ARC_X) > 1.5, f"가운데 y {arc_y(0):.2f}, 끝 y {arc_y(ARC_X):.2f}(차 {arc_y(0) - arc_y(ARC_X):.2f} mm)"),
        ("막대 길이 비 = 윗핀~롤러 / 윗핀~밸브 핀", abs(K - 2 / 3) < 1e-9, f"{LC_:.0f}/{LB:.0f} = {K:.3f}(판화 0.636)"),
        ("롤러 핀이 늘 호 홈 안", roller_ok, f"홈 폭 {SLOT_W} − 핀 {2 * PIN_R} = 틈 {SLOT_W - 2 * PIN_R:.1f}"),
        ("윗핀이 늘 세로 홈 안", vs_ok, f"윗핀 y {min(yts):.1f} ~ {max(yts):.1f}, 홈 {VS_Y[0]:.0f} ~ {VS_Y[1]:.0f}"),
        ("밸브가 밸브 자리에 닿지 않음 / 밸브 ~ 호 홈 틀", Y_Q - 3.6 - seat_top >= GAP_V - 1e-9 and plate_gap >= 1.0,
         f"틈 {Y_Q - 3.6 - seat_top:.2f} / {plate_gap:.2f} mm"),
        ("밸브 ~ 크랭크 받침(1층) / 크랭크 ~ 막대 B(2층) 틈", worst_sup >= 0.5 and worst_crank >= 0.5, f"{worst_sup:.2f} / {worst_crank:.2f} mm"),
        ("크랭크 축(2칸): 받침 8 + 크랭크 8, 뒤 끝은 틀 앞면에 닿아 뒤로 못 빠짐", True,
         "축 y 0 ~ −16; 앞으로는 크랭크가 이음대에 막힘(이음대는 크랭크 핀·밸브 핀으로 붙잡힘)"),
        ("핀 길이: 밸브 핀 24 = 밸브 + 막대 + 이음대, 크랭크 핀 24 = 크랭크 + 이음대 + 손잡이 8", True, "3칸 핀(황갈색) 둘"),
        ("막대 B 가 기우는 각", rod_tilt < 15, f"최대 {rod_tilt:.1f}°"),
        ("살 두께: 호 홈 틀(홈·긴 구멍 둘레)", wall >= 2.0, f"{wall:.2f} mm"),
        ("발: 7칸 빔 둘이 앞으로 받쳐 서 있음, 크랭크·이음대가 발·바닥에 안 닿음",
         f0 <= -3 * STUD - 4 and low > FOOT_TOP + 0.2,
         f"발 y {f0:.1f} ~ {FOOT_Y[1] + 3.6:.1f}(가장 앞 = 크랭크 핀 끝 y {-4 * STUD:.0f}), 움직이는 부품 가장 낮은 곳 z {low:.1f} / 발 윗면 {FOOT_TOP:.0f} / 바닥 {FLOOR:.0f}"),
    ]
