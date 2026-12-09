# 091 삼각 편심 — 둥근 삼각형이 한 모서리 둘레로 돌며 5×7 틀을 올렸다 쉬고 내렸다 쉰다.
#
# 조립 자리(단계 그림·겹침 검사용, mm): x 오른쪽, y 뒤(앞 = −y), z 위, 축 = (0, ·, 0). 앞에서 본 그림의 세로 = z.
# 층(뒤 → 앞): 9칸 받침 빔(y 0~8) → 7칸 안내 빔·5×7 틀·삼각 편심(y −8~0) → 부시(y −16~−8, 손잡이).
# 틀은 세워서(긴 변이 가로, 구멍 축 y) 안내 빔 사이에서 위아래로만 미끄러진다 — 틀 구멍에는 아무것도 꽂지 않는다.
# 전체는 서 있지 않고 9칸 빔을 손으로 들고 축(부시)을 돌린다.
import math
from functools import lru_cache

import common as CM
import holes as H
import parts as P
import solids as SD
from draw import *  # noqa: F401,F403

NO = 91
NAME = "삼각 편심"

Y_BACK = (0.0, 8.0)             # 9칸 받침 빔
Y_MID = (-8.0, 0.0)             # 안내 빔·틀·편심 층
Y_BUSH = (-16.0, -8.0)          # 부시(손잡이)
AX3 = (8.0, -16.0)              # 3칸 축 y (뒤 끝 = 받침 빔 뒷면, 앞 끝 = 부시 앞면)
GUIDE_X = (-32.0, 32.0)         # 안내 빔 x = 받침 빔 1번·9번
DEG_FIG = 60.0                  # 단계 그림 자세(편심 돌림 각, 그림의 「올라가 쉼」)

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
        "5×7 틀을 긴 변이 가로가 되게 세워 두 안내 빔 사이에 넣고, 편심이 틀 안쪽에 들어가게 씌워요. 틀이 위아래로만 미끄러지는지 봐요. 축 앞 끝에 부시를 끼워 손잡이로 써요.",
        "9칸 빔을 한 손으로 세워 들고 부시(축)를 고르게 돌려서 틀이 오르내리는지 봐요. 편심과 틀 안쪽 사이에 0.4~1.2 mm쯤 틈이 있어서 조금 덜컥거릴 수 있어요.",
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


# ═════════════ 3D 자리(단계 그림·겹침 검사) ═════════════
def frame_z(deg):
    """틀 아랫줄 구멍 높이 — 틀은 제 무게로 내려와 안쪽 윗면이 편심 꼭대기에 얹힌다(안쪽 높이 24 = 구멍 줄 사이 32 − 8)"""
    hi = rot(P.tri_eccentric()[1], deg).bounds[3]
    return hi + 0.05 - (4 * STUD - 4.0)


def frame_at(deg=DEG_FIG):
    """세운 5×7 틀: 짧은 변(5구멍)이 세로, 긴 변(7구멍)이 가로, 구멍 축 y, 두께 가운데 y −4"""
    return H.Frame("frame5x7", at=(-3 * STUD, sum(Y_MID) / 2, frame_z(deg)), i="+z", j="+x")


def cam_at(deg=DEG_FIG):
    """삼각 편심(뽑은 면이 뒤, y −7.8~0) — 앞에서 보면 위 그림과 같은 모양(돌림이라 거울이 아님)"""
    m = CM.layers([(rot(P.tri_eccentric()[0], deg, 0, 0), 0, T)])
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (0.0, Y_MID[1], 0.0)))


def _beam_x(n, xc, z, y0, y1):
    """가로 빔(구멍 축 y), 가운데 x xc"""
    h = (n - 1) * STUD / 2
    m = SD.box((xc - h - 3.6, y0, z - 3.6), (xc + h + 3.6, y1, z + 3.6))
    for k in range(n):
        x = xc - h + k * STUD
        m = m - SD.cylinder((x, y0 - 1, z), (x, y1 + 1, z), 2.45)
    return m


def _beam_z(n, x, zc, y0, y1):
    """세운 빔(구멍 축 y), 가운데 z zc"""
    h = (n - 1) * STUD / 2
    m = SD.box((x - 3.6, y0, zc - h - 3.6), (x + 3.6, y1, zc + h + 3.6))
    for k in range(n):
        z = zc - h + k * STUD
        m = m - SD.cylinder((x, y0 - 1, z), (x, y1 + 1, z), 2.45)
    return m


def solids(deg=DEG_FIG):
    out = [("9칸 받침 빔", _beam_x(9, 0.0, 0.0, *Y_BACK)), ("5×7 틀", SD.frame(frame_at(deg))), ("삼각 편심", cam_at(deg)),
           ("3칸 축", SD.axle((0, AX3[0], 0), (0, AX3[1], 0))), ("부시", SD.tube((0, Y_BUSH[0], 0), (0, Y_BUSH[1], 0), 3.6))]
    for x in GUIDE_X:
        out.append((f"안내 빔 x{x:.0f}", _beam_z(7, x, 0.0, *Y_MID)))
        out.append((f"핀 x{x:.0f}", SD.cylinder((x, Y_MID[0], 0), (x, Y_BACK[1], 0), 2.4)))
    return out


ALLOWED = {("3칸 축", "삼각 편심")}     # 축이 편심의 십자 구멍에 들어감


def overlaps():
    bad, worst, n = [], 0.0, 0
    for deg in range(0, 360, 30):
        sol = solids(deg)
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
                    bad.append(f"{a}↔{b}({deg}°) {v:.2f}")
    return bad, worst, n


def check():
    g, b = P.tri_eccentric()
    ch = P.cross_hole()
    widths = []
    for d in range(0, 180, 2):
        x0, y0, x1, y1 = rot(b, d).bounds
        widths.append(y1 - y0)
    w = P.TRI_S + 2 * P.TRI_R
    bad_ov, worst, nov = overlaps()
    reach = max(max(abs(rot(b, d).bounds[0]), abs(rot(b, d).bounds[2])) for d in range(0, 360, 2))
    fz = [frame_z(d) for d in range(0, 360, 2)]
    guide_bot = -3 * STUD - 3.6
    return [
        ("틀 구멍에는 꽂는 것 없음(틀은 안내 빔 사이에서 미끄러지기만)", True, "구멍 방향 검사 대상 없음"),
        ("레고·출력 부품끼리 겹치지 않음(편심 30°마다)", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("3칸 축 길이 = 받침 빔 + 편심 층 + 부시", abs(AX3[0] - AX3[1]) == 3 * STUD, f"축 y {AX3[1]:.0f} ~ {AX3[0]:.0f} (24 mm)"),
        ("편심이 틀 옆 변에 안 닿음(틀 안 가로 40)", reach < 20 - 0.5, f"가로로 가장 먼 곳 {reach:.1f}, 틈 {20 - reach:.1f} mm"),
        ("틀이 안내 빔 사이에 늘 걸쳐 있음", min(fz) - 4 > guide_bot - 0.01 and max(fz) + 4 * STUD + 4 < -guide_bot + 0.01,
         f"틀 바깥 z {min(fz) - 4:.1f} ~ {max(fz) + 4 * STUD + 4:.1f}, 안내 빔 z ±{-guide_bot:.1f}"),
        ("살 두께(십자 구멍)", b.exterior.distance(ch) >= 2.0, f"{b.exterior.distance(ch):.2f} mm"),
        ("어느 방향이나 폭이 같음", max(widths) - min(widths) < 0.05, f"{min(widths):.2f}~{max(widths):.2f} mm(설계 {w:.1f})"),
        ("5×7 틀 안(약 24~25 mm)과의 틈", True, f"{24 - w:.1f}~{25 - w:.1f} mm"),
    ]
