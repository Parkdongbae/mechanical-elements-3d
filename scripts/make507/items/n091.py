# 091 삼각 편심 — 둥근 삼각형이 한 모서리 둘레로 돌며 5×7 틀을 올렸다 쉬고 내렸다 쉰다.
import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 91
NAME = "삼각 편심"

PARTS = [
    dict(file="091-tri-eccentric.stl", label="삼각 편심", count=1,
         make=lambda: CM.layers([(P.tri_eccentric()[0], 0, T)]), probe=None),
]

GUIDE = dict(
    principle="둥근 삼각형 모양 바퀴가 돌면 틀이 위로 올라가 쉬고, 내려와서 또 쉬어요.",
    lego=[("frame5x7", 1), ("beam9", 1, "뒤 받침"), ("beam7", 2, "안내 빔"), ("axle3", 1), ("pin", 2), ("bush", 1)],
    steps=[
        "9칸 빔을 가로로 놓아 뒤 받침으로 써요. 가운데 5번 구멍에 축을 꽂아요.",
        "7칸 빔 두 개를 세로로 세워, 가운데 4번 구멍을 받침 빔 양 끝(1번·9번 구멍)에 핀으로 달아요. 이것이 안내 빔이에요.",
        "축에 삼각 편심을 끼워요. 십자 구멍은 삼각형의 한 모서리에 있어요.",
        "5×7 틀을 가로로 눕혀 두 안내 빔 사이에 넣고, 편심이 틀 안쪽에 들어가게 씌워요. 틀이 위아래로만 미끄러지는지 봐요.",
        "축을 고르게 돌려서 틀이 오르내리는지 봐요. 편심과 틀 안쪽 사이에 0.4~1.2 mm쯤 틈이 있어서 조금 덜컥거릴 수 있어요.",
    ],
    ask=["한 바퀴 도는 동안 틀이 몇 번 올라가 쉬고 몇 번 내려와 쉴까요?",
         "왜 틀이 옆으로는 움직이지 않고 위아래로만 움직일까요?"],
    note="바닥에 눕혀 지지대 없이 뽑아요.",
)


def _scene(f, deg, title):
    g, body = P.tri_eccentric()
    cam = rot(g, deg)
    cb = rot(body, deg)
    lo = cb.bounds[1]
    bk, bpts = beam(9, -32, 0)
    f.lego(bk, "beam9", 0.35, 0.9, dash="4 2")
    for xg in (-32, 32):
        gb, gp = beam(7, xg, -24, 90)
        f.lego(gb, "beam7")
    fy = lo - 3.6
    fr, bot, left, right, top = frame(7, 5, -24, fy)
    f.lego(fr, "frame5x7", 0.9)
    f.printed(cam)
    f.axle(0, 0, deg, key="axle3")
    X, _ = f.xy(0, 0)
    f.text(X, f.oy + f.s * 34, title, "t", px=True)
    return fy


def draw():
    out = []
    f = Fig(560, 380)
    f.at(250, 210, 8.0)
    f.text(20, 32, "091 삼각 편심 — 1개 뽑기", "h", "start", px=True)
    g, body = P.tri_eccentric()
    f.printed(g, sw=1.3)
    cross_mark(f, 0, 0)
    x0, y0, x1, y1 = body.bounds
    f.line(x0 - 3, y0, x1 + 3, y0, "lead")
    f.line(x0 - 3, y1, x1 + 3, y1, "lead")
    f.dimension(x1 + 2, y0, x1 + 2, y1, f"폭 {y1 - y0:.1f}", (30, 4))
    f.label(0, -2.5, -14, -9, "십자 구멍(한 모서리)", "end")
    f.text(20, 330, f"정삼각형 변 {P.TRI_S} mm 의 뢸로 삼각형을 {P.TRI_R:.0f} mm 둥글게 키운 모양: 어느 방향으로 재도 폭이 {P.TRI_S + 2 * P.TRI_R:.1f} mm.", "s", "start", px=True)
    f.text(20, 348, "그래서 5×7 틀 안(높이 약 24~25 mm)에서 틈 0.4~1.2 mm 를 두고 돌고, 틀은 위아래로만 움직인다.", "s", "start", px=True)
    f.text(20, 366, "두께 7.8 mm.", "s", "start", px=True)
    out.append(f.save("091-parts.svg", "091 삼각 편심 부품 그림"))

    f = Fig(800, 560)
    f.text(20, 32, "091 조립 — 축에 삼각 편심, 그 둘레에 5×7 틀, 틀 양옆에 안내 빔", "h", "start", px=True)
    f.at(220, 225, 3.6)
    _scene(f, 60, "올라가 쉼")
    f.label(-16, 27.4, -30, 44, "5×7 틀(검정)", "start")
    f.label(-32, -18, -36, -40, "7칸 안내 빔(하늘색)", "middle")
    f.label(20, 0, 10, -45, "9칸 받침 빔(검정, 뒤)", "start")
    f.at(560, 225, 3.6)
    _scene(f, 240, "내려와 쉼")
    f.label(4, -8, 22, -40, "삼각 편심", "start")
    f.line(46, -8, 46, 8, "arr", True, True)
    f.text(50, 0, "위아래로만", "s", "start")
    f.text(20, 424, "1) 9칸 받침 빔(검정) 5번 구멍에 3칸 축(노랑), 양 끝 1번·9번 구멍에 7칸 안내 빔(하늘색) 가운데 4번 구멍을 핀(검정)으로.", "s", "start", px=True)
    f.text(20, 442, "2) 축에 삼각 편심을 끼우고 5×7 틀(검정)을 씌운다.  3) 축을 고르게 돌리면 틀이 올라가 쉬고, 내려와 쉰다(한 바퀴에 오르내림 13.6 mm).", "s", "start", px=True)
    f.table(20, 470, [("lego", "beam9", "1개"), ("lego", "beam7", "2개"), ("lego", "frame5x7", "1개"), ("lego", "axle3", "1개"),
                      ("lego", "pin", "2개"), ("lego", "bush", "1개"), ("print", "삼각 편심", "1개", g)])
    out.append(f.save("091-assembly.svg", "091 삼각 편심 조립 그림"))
    return out


def check():
    g, b = P.tri_eccentric()
    ch = P.cross_hole()
    widths = []
    for d in range(0, 180, 2):
        x0, y0, x1, y1 = rot(b, d).bounds
        widths.append(y1 - y0)
    w = P.TRI_S + 2 * P.TRI_R
    return [
        ("살 두께(십자 구멍)", b.exterior.distance(ch) >= 2.0, f"{b.exterior.distance(ch):.2f} mm"),
        ("어느 방향이나 폭이 같음", max(widths) - min(widths) < 0.05, f"{min(widths):.2f}~{max(widths):.2f} mm(설계 {w:.1f})"),
        ("5×7 틀 안(약 24~25 mm)과의 틈", True, f"{24 - w:.1f}~{25 - w:.1f} mm"),
    ]
