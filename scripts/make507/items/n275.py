# 275 웜과 랙 — 공용 903 웜이 제자리에서 돌면, 웜 축과 나란히 놓인 랙(새로 뽑음)의 이를 나사산이 밀어 랙이 웜 축을 따라 곧게 간다.
# 웜 한 바퀴에 랙은 나사 한 칸(π = 3.14 mm). 랙은 양 팔이 안내 축(레일) 두 개에 꿰여 돌지 못하고 미끄러지기만 한다.
# 설계표: docs/mm507-sheets/275.md (책: 세로 웜 옆에 세로 랙, 랙 이가 웜 나선 기울기만큼 비스듬, 웜 한 바퀴에 나사 한 칸)
# 상자 톱니 막대(모듈 1)를 먼저 따져 봄: 피치는 π 로 903 웜과 같고, 곧은 이라 웜 나선 기울기(4.76°)만큼 어긋나 이 틈이 0.08 mm 밖에 안 남는다(계산은 check).
#   게다가 톱니 막대의 피치선 높이와 막대를 곧게 안내할 자리를 레고 구멍에 맞출 수 없어, 903 웜에 꼭 맞는 랙을 뽑는다(이 = 웜 나선을 따라 비스듬, 반쯤 너트 같은 모양).
# 새로 뽑는 부품: 랙 1개(양 팔에 안내 구멍). 웜은 공용 903.
# 틀: 5×7 틀 두 개를 짧은 변이 아래로 가게 세워 56 mm 떨어지게 마주 놓는다(틀 좌표: 왼쪽 아래 구멍 (0,0), 가로 x 0~32, 세로 y 0~48).
#     웜 축 = 윗변 3번 (16,48), 안내 축 = 윗변 1·5번 (0,48)·(32,48). 축 방향 z: 앞 틀(손잡이 쪽) 안쪽 면이 0.
import math
from functools import lru_cache

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 275
NAME = "웜과 랙"

WORM = (16.0, 48.0)
GUIDES = [(0.0, 48.0), (32.0, 48.0)]
BUSH, HB = 8.0, 4.0
GAP = CM.SC_LEN + 2 * HB                 # 두 틀 안쪽 면 사이 56
WZ = (GAP - CM.WM_LEN) / 2               # 웜 앞면 20.2
RL = 32.0                                # 랙 길이
TRAVEL = GAP - RL                        # 랙이 갈 수 있는 길 24
TOP = WORM[1] - (CM.WM_RP - CM.WM_M)     # 랙 이끝 평면(웜 축에서 5 mm 아래) y 43
BAR_BOT = TOP - 5.0                      # 랙 바닥 y 38
ARM = P.PIN_D / 2 + 2.0                  # 팔 반폭(안내 구멍 둘레 살 2) 4.55
ARM_TOP = WORM[1] + P.PIN_D / 2 * math.sqrt(2) + 2.0
MU = 0.3


def _teardrop(cx, cy, r):
    s = r / math.sqrt(2)
    return unary_union([Point(cx, cy).buffer(r, 48), Polygon([(cx - s, cy + s), (cx, cy + r * math.sqrt(2)), (cx + s, cy + s), (cx, cy)])])


def rack_section():
    """랙 단면(틀 좌표 x, y): 바닥 막대 + 양 팔(안내 구멍)"""
    bar = box(GUIDES[0][0] - ARM, BAR_BOT, GUIDES[1][0] + ARM, TOP)
    arms = [box(gx - ARM, BAR_BOT, gx + ARM, ARM_TOP) for gx, _ in GUIDES]
    holes = [_teardrop(gx, gy, P.PIN_D / 2) for gx, gy in GUIDES]
    return unary_union([bar] + arms).difference(unary_union(holes))


def _to_frame(m):
    """뽑는 좌표(X = x, Y = 랙 길이, Z = 높이) → 틀 좌표(x, y, z) 로: Y→z, Z→y"""
    return m.transform(CM.mat([[1, 0, 0], [0, 0, 1], [0, 1, 0]], (0, 0, 0)))


def rack_frame():
    """틀 좌표의 랙(z 0~RL, 랙 처음 자리): 막대 − 웜 칼(이를 조금 크게 한 903 웜, 길게)"""
    body = CM.prism(rack_section(), 0, RL)                    # (x, y) 평면 → z 로 늘림
    hob = CM.worm_full(RL + 16, hob=True, with_hole=False).translate((WORM[0], WORM[1], -8.0))
    return body - hob


def rack_print():
    """뽑는 자세: 바닥(y 38)을 판에, 길이 방향을 Y 로"""
    m = rack_frame().transform(CM.mat([[1, 0, 0], [0, 0, 1], [0, 1, 0]]))   # (x,y,z) → (x, z, y)
    b = m.bounding_box()
    return m.translate((0, -b[1], -b[2]))


def worm_at(alpha, s=0.0):
    """랙을 s 만큼 뒤(+z)로 밀었을 때 웜(돌림각 alpha)을 랙 좌표에서: 웜을 −s 만큼 옮긴 것과 같다"""
    w = CM.worm_full(CM.WM_LEN).rotate((0, 0, alpha))
    return w.translate((WORM[0], WORM[1], WZ - s))


@lru_cache(None)
def alpha0():
    """랙 처음 자리에서 웜이 맞물리는 돌림각: 겹침이 없는 각의 범위를 찾아 그 가운데(양쪽 이 틈이 같게)"""
    r = rack_frame()
    ov = lambda a: (r ^ worm_at(a)).volume()
    best = min((ov(360.0 * k / 72), 360.0 * k / 72) for k in range(72))[1]

    def edge(lo_ok, hi_bad):
        for _ in range(14):
            mid = (lo_ok + hi_bad) / 2
            if ov(mid) < 1e-4:
                lo_ok = mid
            else:
                hi_bad = mid
        return lo_ok
    return (edge(best, best + 30.0) + edge(best, best - 30.0)) / 2


def lock_numbers():
    lead = math.radians(CM.WM_LEAD_DEG)
    phi = math.atan(MU / math.cos(math.radians(20)))
    return math.degrees(lead), math.degrees(phi)


def box_rack_play(width=7.6, bl=0.1):
    """상자 톱니 막대(곧은 이, 모듈 1, 압력각 20°, 이 두께 틈 bl)를 피치선 6 에 대었을 때 겹침 없이 움직일 수 있는 틈(mm)"""
    from shapely.geometry import Polygon as Pg
    w = CM.worm_full(CM.WM_LEN)
    p = CM.WM_P
    a = math.tan(math.radians(20))

    def straight(s):
        pts = []
        for k in range(-12, 12):
            c, th = k * p + s, p / 2 - bl
            pts += [(c - th / 2 - 1.25 * a, 7.25), (c - th / 2 + a, 5.0), (c + th / 2 - a, 5.0), (c + th / 2 + 1.25 * a, 7.25)]
        m = CM.cross_section(Pg([(pts[0][0], 10)] + pts + [(pts[-1][0], 10)])).extrude(width).translate((0, 0, -width / 2))
        return m.transform(CM.mat([[0, 0, 1], [0, 1, 0], [1, 0, 0]]))
    n = 120
    free = sum((w ^ straight(p * i / n)).volume() < 1e-3 for i in range(n))
    return free / n * p


PARTS = [dict(file="275-rack.stl", label="랙(903 웜에 맞춘 비스듬한 이, 양 팔 안내 구멍)", count=1, make=rack_print, probe=[])]

GUIDE = dict(
    principle="웜은 두 틀 사이에서 제자리로 돌기만 해요. 웜 아래의 랙은 웜 축과 나란히 놓였고, 양 팔이 안내 축에 꿰여 돌지 못해요. "
              "웜이 한 바퀴 돌면 나사산이 랙의 이를 한 칸(3.14 mm) 밀어, 랙이 웜 축을 따라 곧게 가요. 랙과 피니언과 달리 웜 축과 랙이 나란해요.",
    lego=[("frame5x7", 2, "앞·뒤 틀"), ("axle12", 1, "웜 축"), ("axle11", 2, "안내 축(레일)"), ("half_bush", 6), ("bush", 4), ("gear12", 1, "손잡이")],
    steps=[
        "5×7 틀(검정) 두 개를 짧은 변이 아래로 가게 세워 56 mm(7칸) 떨어지게 마주 놓아요. 윗변 구멍은 왼쪽부터 1~5번이에요.",
        "11칸 축(노랑) 두 개를 앞 틀 윗변 1번·5번 → 랙의 두 팔 구멍 → 뒤 틀 윗변 1번·5번으로 꿰고, 축 끝마다 틀 바깥에 반 부시(노랑)를 끼워요. 랙은 이가 위로 와요.",
        "12칸 축(빨강)에 12이 기어(검정) 손잡이를 끼우고, 앞 틀 윗변 3번 → 반 부시 → 부시 → 부시 → 903 웜 → 부시 → 부시 → 반 부시 → 뒤 틀 윗변 3번 → 반 부시 순으로 꿰어요. 웜이 랙의 이에 내려앉게 랙을 조금 밀어 맞춰요.",
        "손잡이를 앞에서 볼 때 시계로 돌리면 랙이 한쪽으로, 반시계로 돌리면 반대쪽으로 가요. 한 바퀴에 3.14 mm 예요.",
    ],
    ask=["손잡이를 10바퀴 돌리면 랙은 몇 mm 갈까요? 웜이 두 줄 나사라면 어떻게 될까요?",
         "랙을 손으로 밀어 웜을 돌릴 수 있나요? 왜 그럴까요?"],
    note="랙은 바닥을 판에 대고 뽑아요(이가 위, 팔의 안내 구멍은 물방울 모양이라 지지대가 필요 없어요). 웜은 공용 903 한 벌(반쪽 두 조각을 붙임)이에요.",
    common=["903"],
    simplify=["책은 웜과 랙이 세로로 서 있지만, 여기서는 두 틀 사이에 눕혀 웜이 랙 위에 놓였어요.",
              "책의 랙 안내 고리 둘과 웜 받침 둘 대신, 랙의 두 팔이 안내 축 두 개에 꿰이고 두 틀이 웜 축을 받쳐요.",
              "상자의 톱니 막대(모듈 1)는 피치가 같지만 이가 곧아서 웜 나선 기울기만큼 빡빡하고, 피치선 높이·안내 자리를 레고 구멍에 맞출 수 없어 903 웜에 맞춘 랙을 새로 뽑았어요."],
)


# ═════════════ 그림 ═════════════
@lru_cache(None)
def rack_side():
    """옆에서 본 단면(가로 = z, 세로 = y): 랙 가운데(x 16) 를 자른 모습"""
    m = rack_frame().transform(CM.mat([[0, 0, 1], [0, 1, 0], [-1, 0, 0]], (0, 0, WORM[0])))   # x → -z 자리: x=16 면이 z=0
    return man_slice(m, 0.0)


def worm_side(alpha):
    return man_project(worm_at(alpha).transform(CM.mat([[0, 0, 1], [0, 1, 0], [-1, 0, 0]], (0, 0, 0))))


def _side(f, s, ghost=False):
    """옆에서 본 모습(가로 = 축 방향 z, 세로 = y)"""
    op = 0.35 if ghost else 1.0
    if not ghost:
        for z0 in (-T, GAP):
            f.lego(box(z0, -3.6, z0 + T, 48 + 3.6), "frame5x7", 0.95)
        f.lego(box(-T - 2 * T, WORM[1] - 2.4, GAP + T + HB, WORM[1] + 2.4), "axle12", 1.0, 0.8)
        f.lego(box(-T - T - 0.2, WORM[1] - 7.5, -T - 0.2, WORM[1] + 7.5), "gear12", 1.0, 0.9)
        for z0, z1, k in ((0, HB, "half_bush"), (HB, HB + BUSH, "bush"), (HB + BUSH, HB + 2 * BUSH, "bush"),
                          (GAP - HB - 2 * BUSH, GAP - HB - BUSH, "bush"), (GAP - HB - BUSH, GAP - HB, "bush"), (GAP - HB, GAP, "half_bush"),
                          (GAP + T, GAP + T + HB, "half_bush")):
            f.lego(box(z0, WORM[1] - 3.6, z1, WORM[1] + 3.6), k, 1.0, 0.8)
        side = man_project(CM.worm_full().rotate((0, 90, 0)))
        x0, y0, x1, y1 = side.bounds
        f.printed(mv(side, WZ - x0, WORM[1] - (y0 + y1) / 2), 1.0, "hp2")
    f.printed(mv(rack_side(), s, 0), op)


def draw():
    out = []
    play = box_rack_play()
    f = Fig(860, 560)
    f.text(20, 32, "275 뽑을 부품 — 랙 1개 (공용 903 웜 한 벌과 함께)", "h", "start", px=True)
    f.at(90, 250, 6.0)
    f.printed(mv(rack_section(), 0, -BAR_BOT))
    f.dimension(GUIDES[0][0], ARM_TOP - BAR_BOT + 3, GUIDES[1][0], ARM_TOP - BAR_BOT + 3, "안내 구멍 사이 32 = 4칸", (0, -8))
    f.text(16, -4, "끝에서 본 모습(가운데 위에 웜 자리)", "s")
    f.path(Point(WORM[0], WORM[1] - BAR_BOT).buffer(CM.WM_RP + CM.WM_M, 48), "none", LC.PRINT_STROKE, 1.0, dash="3 2")
    f.at(380, 260, 5.0)
    f.printed(mv(rack_side(), 0, -BAR_BOT))
    f.dimension(0, -3, RL, -3, f"길이 {RL:.0f}", (0, 15))
    f.text(RL / 2, 9, "가운데를 자른 옆모습: 웜 나사산이 들어갈 홈", "s")
    notes(f, 380, [f"이 간격 = 웜 피치 π = {CM.WM_P:.2f} mm, 이는 웜 나선 기울기 {CM.WM_LEAD_DEG:.2f}° 만큼 비스듬해요(웜 모양 칼로 깎음, 이 두께 틈 0.1).",
                   f"상자 톱니 막대(곧은 이)를 쓰면 이 틈이 {play:.2f} mm 만 남아 빡빡하고, 피치선 높이를 구멍에 맞출 수 없어 새로 뽑았어요.",
                   "뽑는 자세: 바닥을 판에, 이를 위로(안내 구멍은 물방울 모양).",
                   f"랙 길이 {RL:.0f} mm, 두 틀 사이 {GAP:.0f} mm → 랙이 갈 수 있는 길 {TRAVEL:.0f} mm = 웜 {TRAVEL / CM.WM_P:.1f}바퀴."], x=20)
    out.append(f.save("275-parts.svg", "275 웜과 랙 부품 그림"))

    f = Fig(900, 820)
    f.text(20, 32, "275 조립 — 위: 옆에서 본 모습(진한 랙 = 처음, 흐린 것 = 웜 7바퀴 뒤), 아래: 앞 틀을 손잡이 쪽에서 본 모습", "h", "start", px=True)
    f.at(260, 400, 4.6)
    _side(f, 7 * CM.WM_P, ghost=True)
    _side(f, 0)
    f.line(RL / 2, BAR_BOT - 6, RL / 2 + 7 * CM.WM_P, BAR_BOT - 6, "arr", False, True)
    f.text(RL / 2 + 3.5 * CM.WM_P, BAR_BOT - 11, f"7바퀴에 {7 * CM.WM_P:.0f} mm", "s")
    f.label(-T - T / 2, WORM[1] + 7.5, -30, 62, "12이 기어 손잡이", "end")
    f.label(WZ + 8, WORM[1] + 7, 28, 62, "903 웜(제자리에서 돎)", "start")
    f.label(4, BAR_BOT + 1, -12, 26, "랙(웜 축과 나란히 미끄러짐)", "end")
    f.label(GAP + T / 2, 10, GAP + 20, 6, "뒤 틀(세움)", "start")
    f.text(20, 470, "아래: 앞 틀을 바깥(손잡이 쪽)에서 본 모습 — 구멍 번호대로 꽂아요", "t", "start", px=True)
    f.at(130, 720, 3.6)
    fr, bot, left, right, top = frame(5, 7, 0, 0)
    f.lego(fr, "frame5x7", 0.95)
    f.printed(rack_section(), 0.6)
    f.lego(Point(*WORM).buffer(7.5, 32), "gear12", 0.9)
    for gx, gy in GUIDES:
        f.axle(gx, gy, 0, key="axle11")
    f.axle(*WORM, 0, key="axle12")
    hole_numbers(f, top, dy=6.0)
    f.label(16, 48 + 7.5, 46, 64, "웜 축 = 윗변 3번(12칸 축)", "start")
    f.label(32, 48, 46, 48, "안내 축 = 윗변 1·5번(11칸 축)", "start")
    f.label(26, 40, 46, 32, "랙(뒤쪽, 팔이 안내 축에 꿰임)", "start")
    y = notes(f, 760, ["웜 축 차례(손잡이부터): 12이 기어 → 앞 틀 → 반 부시 → 부시 → 부시 → 903 웜 → 부시 → 부시 → 반 부시 → 뒤 틀 → 반 부시.",
                       "안내 축 두 개: 반 부시 → 앞 틀 → 랙 팔 → 뒤 틀 → 반 부시."])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "903 웜 반쪽", "한 벌(공용)", man_project(CM.worm_halves())), ("print", "랙", "1개(새로 뽑음)", rack_section())])
    out.append(f.save("275-assembly.svg", "275 웜과 랙 조립 그림"))
    return out


def check():
    r = rack_frame()
    a0 = alpha0()
    ov = 0.0
    for k in range(8):
        s = k * TRAVEL / 7
        a = a0 - 360.0 * s / CM.WM_P          # 랙이 s 만큼 가려면 웜이 s/p 바퀴(오른나사)
        if WZ - s + CM.WM_LEN < 0.5 or WZ - s > RL - 0.5:
            continue
        ov = max(ov, (r ^ worm_at(a, s)).volume())
    wrong = (r ^ worm_at(a0 + 360.0 * 1.0 / CM.WM_P, 1.0)).volume()
    gap_min = min(r.min_gap(worm_at(a0 - 360.0 * s / CM.WM_P, s), 1.0) for s in (0.0, 5.0, 12.0))
    lead, phi = lock_numbers()
    play = box_rack_play()
    bush_clear = (WORM[1] - 3.6) - TOP
    arm_worm = (WORM[0] - (CM.WM_RP + CM.WM_M)) - (GUIDES[0][0] + ARM)
    rp = rack_print()
    pieces = len(rp.decompose())
    tooth_wall = TOP - (WORM[1] - (CM.WM_RP + 1.25 * CM.WM_M)) - 0      # 홈 바닥까지(바닥에서) 살
    groove_floor = (WORM[1] - CM.WM_RP - 1.25 * CM.WM_M - 0.1) - BAR_BOT
    axle12 = T + T + GAP + T + HB + 0.2
    axle11 = HB + T + GAP + T + HB
    return [
        ("웜 한 바퀴에 랙이 가는 거리 = 웜 피치", True, f"π × 모듈 1 = {CM.WM_P:.3f} mm"),
        ("상자 톱니 막대(곧은 이) 따져 보기", play < 0.2, f"피치 같음(π), 곧은 이라 남는 틈 {play:.3f} mm → 빡빡하고 피치선·안내 자리를 구멍에 못 맞춤 → 랙을 뽑음"),
        ("903 웜 ↔ 랙 겹침 0(랙 처음 ~ 끝, 웜이 맞게 돌 때)", ov < 0.05, f"최대 {ov:.3f} mm³ (웜 처음 각 {a0:.0f}°)"),
        ("맞물려 있음(가장 가까운 거리)", gap_min < 0.4, f"{gap_min:.3f} mm"),
        ("웜을 반대로 돌리며 밀면 파고듦(나사산이 랙을 미는 것이 맞음)", wrong > 1, f"{wrong:.1f} mm³"),
        ("랙을 밀어 웜을 돌릴 수 없음", lead < phi, f"리드각 {lead:.2f}° < 마찰각 {phi:.1f}°"),
        ("랙이 갈 수 있는 길", TRAVEL >= 20, f"{TRAVEL:.0f} mm = 웜 {TRAVEL / CM.WM_P:.1f}바퀴"),
        ("랙이 웜 축 부시 밑을 지남", bush_clear >= 1.0, f"{bush_clear:.1f} mm"),
        ("랙 팔 ↔ 웜 틈", arm_worm >= 3, f"{arm_worm:.1f} mm"),
        ("홈 바닥 아래 살 두께", groove_floor >= 2, f"{groove_floor:.1f} mm"),
        ("안내 구멍 둘레 살", ARM - P.PIN_D / 2 >= 2 - 1e-9 and ARM_TOP - WORM[1] - P.PIN_D / 2 * math.sqrt(2) >= 2 - 1e-9,
         f"옆 {ARM - P.PIN_D / 2:.2f} / 위(물방울 꼭대기) {ARM_TOP - WORM[1] - P.PIN_D / 2 * math.sqrt(2):.2f} mm"),
        ("랙 한 덩어리·물 샐 틈 없음", pieces == 1, f"부피 {rp.volume():.0f} mm³"),
        ("안내 구멍 = 윗변 1·5번(웜 축에서 ±16)", all(abs(abs(gx - WORM[0]) - 16) < 1e-9 for gx, _ in GUIDES), "32 mm = 4칸"),
        ("12칸·11칸 축 길이", axle12 <= 12 * STUD and axle11 <= 11 * STUD, f"{axle12:.1f} ≤ 96, {axle11:.1f} ≤ 88 mm"),
    ]
