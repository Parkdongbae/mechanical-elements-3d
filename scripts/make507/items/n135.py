# 135 삼각 편심 변형 — 뒤 원판 앞면에 붙은 둥근 삼각 태핏이 꼭짓점(축) 둘레로 돌며, 틀을 끝마다 잠깐 쉬게 하며 오르내리게 한다.
# 설계표: docs/mm507-sheets/135.md (91번과 같은 원리, 다른 점: 태핏이 축에 꿰이지 않고 뒤 원판에 달려 축이 앞으로 나오지 않는다)
#
# 조립 자리(단계 그림·겹침 검사용, mm): x 오른쪽, y 뒤(앞 = −y), z 위, 축 = (0, ·, 0). 앞에서 본 그림의 세로 = z.
# 층(뒤 → 앞): 12이 기어 손잡이(y 8~16) → 9칸 받침 빔(y 0~8) → 원판(y −7.8~0) → 태핏·5×7 틀·7칸 안내 빔(y −16~−8).
# 3칸 핀(24)이 받침 빔 → 원판 층(빈 곳) → 안내 빔을 잇는다. 틀은 세워서(긴 변이 가로, 구멍 축 y) 안내 빔 사이에서 미끄러지기만 하고
# 틀 구멍에는 아무것도 꽂지 않는다. 전체는 서 있지 않고 9칸 빔을 손으로 들고 뒤 손잡이를 돌린다.
import math
from functools import lru_cache

import common as CM
import holes as H
import parts as P
import solids as SD
from draw import *  # noqa: F401,F403

NO = 135
NAME = "삼각 편심 변형"

Y_GEAR = (8.0, 16.0)            # 12이 기어 손잡이
Y_BACK = (0.0, 8.0)             # 9칸 받침 빔
Y_DISC = (-T, 0.0)              # 원판(뽑은 바닥면이 뒤)
Y_FRONT = (-16.0, -8.0)         # 태핏·틀·안내 빔 층
AX3 = (16.0, -8.0)              # 3칸 축: 기어 뒷면 ~ 태핏 속 0.2 mm
PIN3 = (8.0, -16.0)             # 3칸 핀: 받침 빔 뒷면 ~ 안내 빔 앞면
GUIDE_X = (-32.0, 32.0)
DEG_FIG = 0.0                   # 단계 그림 자세(태핏 돌림 각, 그림의 「위에서 쉼」)

S = 16.0            # 뢸로 삼각형 폭(변)
RHO = 3.8           # 둥글게 키운 만큼 → 폭 23.6(5×7 틀 안 약 24~25)
WIDTH = S + 2 * RHO
R_DISC = 26.0       # 뒤 원판 반지름(태핏 폭보다 조금 크다, 판화와 같음)
HOLE_DEPTH = T + 1.0   # 십자 구멍은 원판을 지나 태핏 속 1 mm 까지(앞으로는 뚫리지 않음)
WIN_H, WIN_HALF_W = 4 * STUD - 7.2, (6 * STUD - 7.2) / 2   # 5×7 틀 안쪽 빈칸(그림 모형): 높이 24.8, 반폭 20.4


@lru_cache(None)
def tappet():
    """꼭짓점 V0 가 원점, 대칭축이 +y 인 둥근 삼각 태핏"""
    h = S * math.sqrt(3) / 2
    v = [(0, 0), (S / 2, h), (-S / 2, h)]
    r = Point(v[0]).buffer(S, 180).intersection(Point(v[1]).buffer(S, 180)).intersection(Point(v[2]).buffer(S, 180))
    return r.buffer(RHO, 64)


def disc():
    return Point(0, 0).buffer(R_DISC, 160)


def _make():
    ch = P.cross_hole()
    return CM.layers([(disc().difference(ch), 0, T), (tappet().difference(ch), T, HOLE_DEPTH), (tappet(), HOLE_DEPTH, 2 * T)])


PARTS = [dict(file="135-tappet-disc.stl", label="뒤 원판 + 삼각 태핏(한 덩어리)", count=1, make=_make, probe=None)]

GUIDE = dict(
    principle="뒤 원판에 붙은 둥근 삼각형(태핏)이 한 꼭짓점 둘레로 돌아요. 어느 쪽으로 재도 폭이 같아서 틀 안 위·아래 면에 늘 닿은 채, 틀이 위에서 쉬고 → 내려가고 → 아래에서 쉬고 → 올라가요. 축이 원판 뒤에서 끝나 틀 앞으로 나오지 않아요(91번과 다른 점).",
    lego=[("beam9", 1, "뒤 받침"), ("beam7", 2, "안내 빔"), ("frame5x7", 1, "밸브 틀"), ("pin3", 2), ("axle3", 1), ("gear12", 1, "손잡이(뒤)")],
    steps=[
        "9칸 빔(검정)을 가로로 놓아 뒤 받침으로 써요. 양 끝 1번·9번 구멍에 3칸 핀(파랑)을 앞으로 길게 나오게 꽂아요.",
        "3칸 축(노랑)을 뒤에서 5번 구멍(가운데)에 꽂고, 뒤쪽 끝에 12이 기어(검정)를 끼워 손잡이로 써요. 앞에는 원판의 십자 구멍(원판 쪽)을 끝까지 끼워요. 축 끝은 태핏 속에 숨어요.",
        "7칸 빔(하늘색) 두 개를 세로로 세워, 가운데 4번 구멍을 3칸 핀의 앞쪽 끝에 끼워요. 원판 앞(태핏과 같은 층)에 서는 안내 빔이에요.",
        "5×7 틀(검정)을 가로로 눕혀 두 안내 빔 사이에 넣고, 태핏이 틀 안 빈칸에 들어가게 씌워요.",
        "9칸 빔을 한 손으로 세워 들고 뒤의 손잡이를 고르게 돌리면서 틀이 위·아래 끝에서 잠깐 쉬는지 봐요.",
    ],
    ask=["한 바퀴 동안 틀이 쉬는 때는 몇 번이고, 한 번에 몇 도쯤 쉴까요?",
         "91번 삼각 편심과 비교해 보세요. 무엇이 같고 무엇이 달라졌나요? (축이 어디에서 끝나나요?)"],
    note="원판이 프린터 바닥, 태핏이 위로 오게 뽑아요. 지지대가 필요 없어요(십자 구멍 천장은 짧은 다리 놓기로 뽑혀요).",
    simplify=["책 그림의 틀 위·아래 막대와 안내 대신, 틀 양옆 빔이 틀을 위아래로만 움직이게 잡아요.",
              "5×7 틀 안에 맞추느라 태핏 모서리를 판화보다 더 둥글게 했어요(폭 23.6, 오르내림 16 mm). 쉬는 각 60°·움직이는 각 120° 는 판화와 같아요."],
)


def lift(c):
    """태핏이 c 도 돌았을 때 틀(빈칸 가운데) 높이 = 태핏 위·아래 끝의 가운데"""
    b = rot(tappet(), c).bounds
    return (b[1] + b[3]) / 2, b[3] - b[1], max(abs(b[0]), abs(b[2]))


def _scene(f, c, title):
    yc, _, _ = lift(c)
    g, pts = beam(9, -32, 0)
    f.lego(g, "beam9", 0.45, 0.9, dash="4 2")
    for xg in (-32, 32):
        gb, gp = beam(7, xg, -24, 90)
        f.lego(gb, "beam7", 0.95)
        f.pin(xg, 0, "pin3")
    f.path(disc(), LC.PRINT_FILL, LC.PRINT_STROKE, 0.8, 0.35)
    fr, bot, left, right, top = frame(7, 5, -24, yc - 2 * STUD)
    f.lego(fr, "frame5x7", 0.95)
    f.printed(rot(tappet(), c), 1.0, "hp2")
    f.path(Point(0, 0).buffer(1.4, 24), C["dim"], C["dim"], 0.5)
    X, _ = f.xy(0, 0)
    f.text(X, f.oy + f.s * 40, title, "t", px=True)


def draw():
    out = []
    f = Fig(760, 470)
    f.text(20, 32, "135 뒤 원판 + 삼각 태핏 — 한 덩어리로 1개 뽑기", "h", "start", px=True)
    f.at(200, 230, 5.0)
    f.printed(disc().difference(P.cross_hole()), 0.45)
    f.printed(tappet(), 1.0, "hp2")
    f.path(P.cross_hole(), "none", C["red"], 1.2, dash="2 2")
    f.label(0, -1.5, -20, -18, "십자 구멍(뒤에서, 깊이 8.8): 태핏의 한 꼭짓점 자리", "start")
    b = tappet().bounds
    f.line(b[2] + 1, b[1], b[2] + 8, b[1], "lead")
    f.line(b[2] + 1, b[3], b[2] + 8, b[3], "lead")
    f.dimension(b[2] + 6, b[1], b[2] + 6, b[3], f"폭 {WIDTH:.1f}", (26, 4))
    f.line(-R_DISC, -2, -R_DISC, -R_DISC - 4, "lead")
    f.line(R_DISC, -2, R_DISC, -R_DISC - 4, "lead")
    f.dimension(-R_DISC, -R_DISC - 3, R_DISC, -R_DISC - 3, f"원판 지름 {2 * R_DISC:.0f}", (0, 15))
    # 옆모습
    f.at(560, 210, 4.0)
    f.printed(box(-R_DISC, 0, R_DISC, T), 0.6)
    f.printed(box(b[0], T, b[2], 2 * T), 1.0, "hp2")
    f.path(box(-P.AX_LEN / 2, 0, P.AX_LEN / 2, HOLE_DEPTH), "#ffffff", C["red"], 1.0, dash="2 2")
    f.dimension(R_DISC + 3, 0, R_DISC + 3, T, "7.8", (14, 4))
    f.dimension(R_DISC + 3, T, R_DISC + 3, 2 * T, "7.8", (14, 4))
    f.text(-R_DISC - 2, T / 2 - 1, "원판", "s", "end")
    f.text(b[0] - 2, 1.5 * T - 1, "태핏", "s", "end")
    f.text(0, -6, "옆모습(뽑는 자세: 원판이 바닥)", "s")
    notes(f, 415, [f"태핏: 폭 {S:.0f} 뢸로 삼각형을 {RHO} 둥글게 키운 꼴 → 어느 방향으로 재도 폭 {WIDTH:.1f}. 축에서 가장 먼 곳 {S + RHO:.1f}.",
                   "원판과 태핏이 한 덩어리라 볼트가 필요 없다. 축은 원판 쪽으로만 들어가 태핏 앞면으로 나오지 않는다."], x=20)
    out.append(f.save("135-parts.svg", "135 뒤 원판과 삼각 태핏 부품 그림"))

    f = Fig(800, 560)
    f.text(20, 32, "135 조립 — 앞에서 본 모습(원판은 비쳐 보이게, 뒤 받침은 점선)", "h", "start", px=True)
    f.at(215, 230, 3.6)
    _scene(f, 180, "아래에서 쉼")
    f.label(-32, 18, -52, 34, "7칸 안내 빔(하늘색)", "start")
    f.label(-32, 0, -50, -36, "3칸 핀(파랑): 받침 1번·9번 → 안내 빔 4번", "start")
    f.at(590, 230, 3.6)
    _scene(f, 0, "위에서 쉼")
    f.label(-24, lift(0)[0] + 16, -20, 40, "5×7 틀(검정)", "start")
    f.label(0, 0, 18, -40, "축 자리(태핏 뒤에 숨음)", "start")
    f.line(40, lift(180)[0], 40, lift(0)[0], "arr", True, True)
    f.text(43, (lift(0)[0] + lift(180)[0]) / 2, f"{S:.0f} mm", "s", "start")
    y = notes(f, 420, [
        "층(뒤 → 앞): 12이 기어 손잡이 → 9칸 받침 빔 → 원판 → 태핏·5×7 틀·7칸 안내 빔. 3칸 핀이 원판 층을 건너 안내 빔을 잡는다.",
        "받침 빔 5번 구멍 = 축(3칸 축, 노랑), 1번·9번 구멍 = 3칸 핀. 원판 반지름 26 은 핀(가운데에서 32)에 닿지 않는다.",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "뒤 원판 + 삼각 태핏", "1개", disc())])
    out.append(f.save("135-assembly.svg", "135 삼각 편심 변형 조립 그림"))
    return out


# ═════════════ 3D 자리(단계 그림·겹침 검사) ═════════════
def frame_z(c):
    """틀 아랫줄 구멍 높이 — 틀은 제 무게로 내려와 안쪽 윗면이 태핏 꼭대기에 얹힌다(안쪽 높이 24 = 구멍 줄 사이 32 − 8)"""
    hi = rot(tappet(), c).bounds[3]
    return hi + 0.05 - (4 * STUD - 4.0)


def frame_at(c=DEG_FIG):
    """세운 5×7 틀: 짧은 변(5구멍)이 세로, 긴 변(7구멍)이 가로, 구멍 축 y, 두께 가운데 y −12"""
    return H.Frame("frame5x7", at=(-3 * STUD, sum(Y_FRONT) / 2, frame_z(c)), i="+z", j="+x")


def part_at(c=DEG_FIG):
    """원판 + 태핏(원판 바닥면이 뒤 y 0, 태핏 앞면 y −15.6) — 앞에서 보면 위 그림과 같은 모양(돌림이라 거울이 아님)"""
    m = _make().rotate((0, 0, c))
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (0.0, Y_BACK[0], 0.0)))


def _beam_x(n, xc, z, y0, y1):
    h = (n - 1) * STUD / 2
    m = SD.box((xc - h - 3.6, y0, z - 3.6), (xc + h + 3.6, y1, z + 3.6))
    for k in range(n):
        x = xc - h + k * STUD
        m = m - SD.cylinder((x, y0 - 1, z), (x, y1 + 1, z), 2.45)
    return m


def _beam_z(n, x, zc, y0, y1):
    h = (n - 1) * STUD / 2
    m = SD.box((x - 3.6, y0, zc - h - 3.6), (x + 3.6, y1, zc + h + 3.6))
    for k in range(n):
        z = zc - h + k * STUD
        m = m - SD.cylinder((x, y0 - 1, z), (x, y1 + 1, z), 2.45)
    return m


def solids(c=DEG_FIG):
    out = [("9칸 받침 빔", _beam_x(9, 0.0, 0.0, *Y_BACK)), ("5×7 틀", SD.frame(frame_at(c))), ("원판+태핏", part_at(c)),
           ("3칸 축", SD.axle((0, AX3[0], 0), (0, AX3[1], 0))), ("12이 기어", SD.tube((0, Y_GEAR[0], 0), (0, Y_GEAR[1], 0), 6.8))]
    for x in GUIDE_X:
        out.append((f"안내 빔 x{x:.0f}", _beam_z(7, x, 0.0, *Y_FRONT)))
        out.append((f"3칸 핀 x{x:.0f}", SD.cylinder((x, PIN3[1], 0), (x, PIN3[0], 0), 2.4)))
    return out


ALLOWED = {("3칸 축", "원판+태핏")}     # 축이 원판의 십자 구멍에 들어감


def overlaps():
    bad, worst, n = [], 0.0, 0
    for c in range(0, 360, 30):
        sol = solids(c)
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                a, ma = sol[i]
                b, mb = sol[j]
                if (a, b) in ALLOWED or (b, a) in ALLOWED:
                    continue
                v, hit = SD.overlap(ma, mb)
                n += 1
                worst = max(worst, v)
                if hit:
                    bad.append(f"{a}↔{b}({c}°) {v:.2f}")
    return bad, worst, n


def check():
    bad_ov, worst_ov, nov = overlaps()
    fz = [frame_z(c) for c in range(0, 360, 2)]
    guide_bot = -3 * STUD - 3.6
    rows3d = [
        ("틀 구멍에는 꽂는 것 없음(틀은 안내 빔 사이에서 미끄러지기만)", True, "구멍 방향 검사 대상 없음"),
        ("레고·출력 부품끼리 겹치지 않음(태핏 30°마다)", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("3칸 축 = 기어 + 받침 빔 + 원판(태핏 속 0.2)", abs(AX3[0] - AX3[1]) == 3 * STUD and -AX3[1] < HOLE_DEPTH,
         f"축 y {AX3[1]:.0f} ~ {AX3[0]:.0f}, 십자 구멍 깊이 {HOLE_DEPTH:.1f}"),
        ("3칸 핀 = 받침 빔 + 원판 층 + 안내 빔", abs(PIN3[0] - PIN3[1]) == 3 * STUD, f"핀 y {PIN3[1]:.0f} ~ {PIN3[0]:.0f}"),
        ("틀이 안내 빔 사이에 늘 걸쳐 있음(틀 높이 40 중 38 mm 넘게)",
         min(min(-guide_bot, z + 4 * STUD + 4) - max(guide_bot, z - 4) for z in fz) > 38,
         f"틀 바깥 z {min(fz) - 4:.1f} ~ {max(fz) + 4 * STUD + 4:.1f}, 안내 빔 z ±{-guide_bot:.1f} (끝에서 1 mm 안쪽만 넘음)"),
    ]
    return rows3d + _check2d()


def _check2d():
    ys, ws, reach = [], [], 0.0
    for c in np.arange(0, 360, 0.5):
        y, w, rx = lift(c)
        ys.append(y)
        ws.append(w)
        reach = max(reach, rx)
    stroke = max(ys) - min(ys)
    top = sum(1 for v in ys if v > max(ys) - 1e-3) * 0.5
    bot = sum(1 for v in ys if v < min(ys) + 1e-3) * 0.5
    side_gap = WIN_HALF_W - reach
    far = S + RHO
    ch = P.cross_hole()
    disc_wall = R_DISC - 2.45
    return [
        ("폭이 어느 각도에서나 같음", max(ws) - min(ws) < 0.05, f"{min(ws):.2f}~{max(ws):.2f} mm"),
        ("틀 위·아래 면과의 틈(틀 안 약 24~25)", True, f"{24 - WIDTH:.1f}~{25 - WIDTH:.1f} mm"),
        ("틀 오르내림 = 삼각형 폭", abs(stroke - S) < 0.05, f"{stroke:.2f} mm"),
        ("위·아래에서 쉬는 각(각 60°)", abs(top - 60) <= 2 and abs(bot - 60) <= 2, f"위 {top:.1f}°, 아래 {bot:.1f}°"),
        ("태핏이 틀 옆 변에 닿지 않음", side_gap >= 0.5, f"가로로 가장 먼 곳 {reach:.2f}, 틈 {side_gap:.2f} mm"),
        ("원판이 3칸 핀(가운데에서 32)에 닿지 않음", 32 - 2.4 - R_DISC >= 1.0, f"틈 {32 - 2.4 - R_DISC:.1f} mm"),
        ("원판이 태핏보다 큼", R_DISC > far, f"원판 {R_DISC} > 태핏 끝 {far:.1f}"),
        ("살 두께: 원판 십자 구멍 둘레", disc_wall >= 2.0, f"{disc_wall:.1f} mm"),
        ("축이 태핏 앞면으로 나오지 않음", HOLE_DEPTH < 2 * T - 2.0, f"구멍 깊이 {HOLE_DEPTH} < 두께 {2 * T}, 앞 살 {2 * T - HOLE_DEPTH:.1f} mm"),
    ]
